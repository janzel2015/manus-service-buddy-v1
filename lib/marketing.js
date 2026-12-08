import { InferenceClient } from "@huggingface/inference";


const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;

const META_RESPONSES_ENDPOINT = "https://api.meta.ai/v1/responses";

const PROVIDER_TIMEOUT = 55000;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

/* -------------------------------------------------------
   META API CONFIGURATION
------------------------------------------------------- */

function getMetaApiKey() {
  return (
    process.env.MODEL_API_KEY ||
    process.env.MODAL_API_KEY ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "");
}

function requireMetaApiKey(feature) {
  const key = getMetaApiKey();

  if (!key) {
    throw new ApiError(
      503,
      `${feature} is not configured. Set MODEL_API_KEY in Vercel Environment Variables and redeploy.`
    );
  }

  return key;
}

/* -------------------------------------------------------
   HTTP / RESPONSE HELPERS
------------------------------------------------------- */

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });

  res.end(JSON.stringify(payload));
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;

  if (!origin) {
    return req.headers["sec-fetch-site"] !== "cross-site";
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();

    const forwardedHost = String(
      req.headers["x-forwarded-host"] || ""
    )
      .split(",")[0]
      .trim();

    const requestHost = (
      forwardedHost ||
      req.headers.host ||
      ""
    ).toLowerCase();

    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
}

async function readJson(req) {
  if (
    req.body &&
    typeof req.body === "object" &&
    !Buffer.isBuffer(req.body)
  ) {
    return req.body;
  }

  const contentLength = Number(
    req.headers["content-length"] || 0
  );

  if (contentLength > MAX_JSON_BYTES) {
    throw new ApiError(413, "Request body is too large.");
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;

    if (totalBytes > MAX_JSON_BYTES) {
      throw new ApiError(413, "Request body is too large.");
    }

    chunks.push(chunk);
  }

  try {
    return JSON.parse(
      Buffer.concat(chunks).toString("utf8")
    );
  } catch {
    throw new ApiError(400, "Invalid JSON request.");
  }
}

function requiredText(
  value,
  label,
  maxLength = MAX_PROMPT_LENGTH
) {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} is required.`);
  }

  const text = value.trim();

  if (!text || text.length > maxLength) {
    throw new ApiError(
      400,
      `${label} must contain 1-${maxLength} characters.`
    );
  }

  return text;
}

function toImageBuffer(dataUrl) {
  if (typeof dataUrl !== "string") {
    throw new ApiError(400, "Poster image is required.");
  }

  const match = dataUrl.match(
    /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) {
    throw new ApiError(
      400,
      "Poster must be PNG, JPEG, or WebP."
    );
  }

  const image = Buffer.from(match[1], "base64");

  if (!image.length || image.length > MAX_IMAGE_BYTES) {
    throw new ApiError(
      413,
      "Poster image must be 4MB or smaller."
    );
  }

  return image;
}

/* -------------------------------------------------------
   META ERROR HANDLING
------------------------------------------------------- */

async function readProviderError(response) {
  let details = "";

  try {
    const body = await response.clone().text();

    details = body
      .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
      .slice(0, 500);
  } catch {
    // Ignore provider response parsing errors.
  }

  return (
    `Meta API ${response.status}: ` +
    (details || "Provider request failed.")
  );
}

function getMetaFailureMessage(data) {
  const message =
    data?.error?.message ||
    data?.message ||
    data?.incomplete_details?.reason ||
    "";

  return typeof message === "string"
    ? message.slice(0, 400)
    : "";
}

/* -------------------------------------------------------
   META TEXT RESPONSE EXTRACTION
------------------------------------------------------- */

function extractMetaText(data) {
  if (typeof data?.output_text === "string") {
    return data.output_text.trim();
  }

  const parts = [];

  if (!Array.isArray(data?.output)) {
    return "";
  }

  for (const item of data.output) {
    if (!item || item.type !== "message") {
      continue;
    }

    if (!Array.isArray(item.content)) {
      continue;
    }

    for (const part of item.content) {
      if (
        part?.type === "output_text" &&
        typeof part.text === "string"
      ) {
        parts.push(part.text);
      }
    }
  }

  return parts.join("\n").trim();
}

/* -------------------------------------------------------
   META TEXT GENERATION
------------------------------------------------------- */

async function callMetaResponses({
  apiKey,
  model,
  instructions,
  input,
  maxTokens = 500,
  temperature = 0.7
}) {
  let response;

  try {
    response = await fetch(META_RESPONSES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      // The configured Muse Responses endpoint rejects max_output_tokens.
      // Keep the request to the supported core fields so caption and suggestion
      // requests are not rejected before generation starts.
      body: JSON.stringify({
        model,
        instructions,
        input
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
    });
  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new ApiError(
        504,
        "Meta AI request timed out. Please try again."
      );
    }

    throw new ApiError(
      502,
      "Could not connect to Meta AI."
    );
  }

  if (!response.ok) {
    throw new ApiError(
      response.status >= 500 ? 502 : 400,
      await readProviderError(response)
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      502,
      "Meta AI returned an invalid response."
    );
  }

  if (data?.status === "failed") {
    throw new ApiError(
      502,
      getMetaFailureMessage(data) ||
        "Meta AI generation failed."
    );
  }

  if (data?.status === "incomplete") {
    throw new ApiError(
      502,
      getMetaFailureMessage(data) ||
        "Meta AI could not complete the generation."
    );
  }

  if (
    data?.status &&
    data.status !== "completed"
  ) {
    throw new ApiError(
      502,
      `Meta AI returned an unexpected status: ${data.status}.`
    );
  }

  const text = extractMetaText(data);

  return {
    data,
    text
  };
}

/* -------------------------------------------------------
   META IMAGE GENERATION
------------------------------------------------------- */

async function callMetaResponsesImage({
  apiKey,
  prompt
}) {
  let response;

  try {
    // Muse Image's one-shot image API is separate from the Responses API.
    response = await fetch("https://api.meta.ai/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "muse-image-1.0",
        prompt,
        output_format: "png",
        tool_enablement: {
          enable_image_search: false,
          enable_shell: false,
          enable_web_search: false
        }
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
    });
  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new ApiError(
        504,
        "Meta image generation timed out. Please try again."
      );
    }

    throw new ApiError(
      502,
      "Could not connect to Meta image generation."
    );
  }

  if (!response.ok) {
    throw new ApiError(
      response.status >= 500 ? 502 : 400,
      await readProviderError(response)
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      502,
      "Meta returned an invalid image response."
    );
  }

  // The Images API returns data[].b64_json (not Responses API output[].result).
  const b64 = Array.isArray(data?.data)
    ? data.data[0]?.b64_json
    : null;

  if (typeof b64 !== "string" || !b64.length) {
    throw new ApiError(
      502,
      getMetaFailureMessage(data) ||
        "Meta returned no base64 poster image."
    );
  }

  return {
    data,
    b64
  };
}

/* -------------------------------------------------------
   CAPTION GENERATION
------------------------------------------------------- */

async function generateMetaCaption({
  service,
  prompt
}) {
  const apiKey = requireMetaApiKey(
    "Caption generation"
  );

  const { text } = await callMetaResponses({
    apiKey,
    model: "muse-spark-1.3",

    instructions: [
      "You are a professional social media marketing copywriter.",
      "Write engaging promotional captions for local service businesses.",
      "Use the exact service name supplied by the user.",
      "Make the caption friendly, persuasive, and professional.",
      "Include a clear call to action.",
      "Include a small number of relevant hashtags.",
      "Do not invent phone numbers, addresses, prices, or guarantees.",
      "Return only the finished caption.",
      "Do not include explanations or markdown code fences."
    ].join(" "),

    input: [
      `Service: ${service}`,
      `Campaign instructions: ${prompt}`,
      "Write one ready-to-publish social media caption."
    ].join("\n"),

    // Muse Spark reasoning tokens share this budget with visible output.
    maxTokens: 4000,
    temperature: 0.75
  });

  if (!text) {
    throw new ApiError(
      502,
      "Meta returned an empty caption."
    );
  }

  return {
    caption: text
  };
}

/* -------------------------------------------------------
   POSTER GENERATION
------------------------------------------------------- */

async function generateMetaPoster({
  service,
  prompt
}) {
  const apiKey = requireMetaApiKey(
    "Poster generation"
  );

  // Pick a fresh visual direction for every generation; Muse creates the artwork.
  const visualStyles = [{"id":"bold-red","label":"Bold Red & Gold","mood":"high-impact red, warm yellow and cream tradesman advertising, energetic diagonal shapes, strong commercial poster art"},{"id":"navy-gold","label":"Navy & Gold Luxury","mood":"premium deep navy, brushed gold and ivory, elegant luxury craftsmanship campaign, refined editorial lighting"},{"id":"electric-blue","label":"Electric Blue","mood":"modern cobalt blue, cyan and white, crisp geometric shapes, energetic contemporary service advertising"},{"id":"rustic","label":"Rustic Workshop","mood":"warm timber brown, burnt orange and parchment, authentic artisan workshop aesthetic, tactile woodgrain details"},{"id":"forest","label":"Forest Green","mood":"deep forest green, lime accents and warm white, dependable local service brand"}];
  const artStyle = visualStyles[Math.floor(Math.random() * visualStyles.length)];
  const artPrompt = [
    "ROLE: Award-winning commercial advertising art director and photographer.",
    "DELIVERABLE: A photorealistic vertical 9:16 advertising poster background for a local service business.",
    "SERVICE CATEGORY: " + service + ".",
    "CAMPAIGN CONTEXT: " + prompt + ".",
    "RANDOM ART DIRECTION: " + artStyle.mood + ".",
    "Create a bold, instantly eye-catching local-business advertisement inspired by professional trade-service flyers: authentic worker or craftsperson when appropriate, tools and materials, strong hero photography, dynamic graphic composition, premium lighting, dramatic contrast, clear focal point.",
    "Make the scene specifically relevant to the service, not a generic stock photo. Use a believable real workshop, job site, home interior or service environment.",
    "Compose for portrait 9:16 mobile social media. Leave intentional clean space near the top for a large headline and near the bottom for contact and call-to-action copy. Keep the main person or object visible in the central area.",
    "No text, letters, numbers, logos, watermarks, badges, labels, pseudo-text or typography. The application adds all readable advertising copy afterward.",
    "No fake discounts, prices, certifications, awards, phone numbers or guarantees. No unsafe work practices.",
    "FINAL LOOK: polished commercial campaign artwork, vivid and memorable, professionally art-directed, high resolution."
  ].join("\n");

  const result = await callMetaResponsesImage({
    apiKey,
    prompt: artPrompt
  });

  if (
    typeof result.b64 !== "string" ||
    result.b64.length < 100
  ) {
    throw new ApiError(
      502,
      "Meta did not return a usable poster image."
    );
  }

  const image = Buffer.from(result.b64, "base64");

  if (
    !image.length ||
    image.length > MAX_IMAGE_BYTES
  ) {
    throw new ApiError(
      502,
      "Generated poster image is empty or exceeds the 4MB limit."
    );
  }

  return {
    imageDataUrl: `data:image/png;base64,${result.b64}`,
    artStyle: artStyle.id,
    artStyleLabel: artStyle.label
  };
}

/* -------------------------------------------------------
   SUGGESTION GENERATION
------------------------------------------------------- */

async function generateMetaSuggestions({
  service,
  business,
  count = 4,
  maxLen = 160
}) {
  const apiKey = requireMetaApiKey(
    "AI suggestions"
  );

  const businessName =
    (business && String(business).trim()) ||
    "Kap Carpentry";

  const numberOfSuggestions = Math.min(
    Math.max(Number(count) || 4, 2),
    6
  );

  const maxLength = Math.min(
    Math.max(Number(maxLen) || 160, 60),
    200
  );

  const { text } = await callMetaResponses({
    apiKey,
    model: "muse-spark-1.3",

    instructions: [
      "You write short promotional ad prompts for local service businesses.",
      "Return ONLY a valid JSON array.",
      'Each object must contain "label" and "prompt".',
      "Every prompt MUST include the exact service name and business name.",
      `Each prompt must be under ${maxLength} characters.`,
      "Tone: friendly, clear, and action-oriented.",
      "No hashtags.",
      "No markdown fences."
    ].join(" "),

    input: [
      `Business: ${businessName}`,
      `Service: ${service}`,
      `Write ${numberOfSuggestions} different advertising prompts.`,
      `Every prompt must mention "${service}" and "${businessName}".`
    ].join("\n"),

    // Keep enough budget for reasoning plus the JSON suggestions.
    maxTokens: 4000,
    temperature: 0.8
  });

  if (!text) {
    throw new ApiError(
      502,
      "Meta returned an empty suggestions response."
    );
  }

  const suggestions = parseSuggestionList(
    text,
    service,
    businessName,
    maxLength
  ).slice(0, numberOfSuggestions);

  if (!suggestions.length) {
    throw new ApiError(
      502,
      "Meta returned text, but it could not be converted into usable suggestions."
    );
  }

  return {
    suggestions,
    source: "muse"
  };
}

/* -------------------------------------------------------
   SUGGESTION RESPONSE PARSER
------------------------------------------------------- */

function parseSuggestionList(
  content,
  service,
  business,
  maxLength
) {
  const output = [];
  const trimmed = String(content || "").trim();

  function addSuggestion(item) {
    let prompt = "";
    let label = "";

    if (typeof item === "string") {
      prompt = item.trim();
      label = prompt;
    } else if (
      item &&
      typeof item === "object"
    ) {
      prompt = String(
        item.prompt || item.text || ""
      ).trim();

      label = String(
        item.label || prompt
      ).trim();
    }

    if (!prompt) return;

    if (
      !prompt.toLowerCase().includes(
        service.toLowerCase()
      )
    ) {
      prompt = `${service}: ${prompt}`;
    }

    if (
      !prompt.toLowerCase().includes(
        business.toLowerCase()
      )
    ) {
      prompt = `${business} — ${prompt}`;
    }

    prompt = prompt.slice(0, maxLength);

    label = (label || prompt).slice(0, 48);

    output.push({
      label,
      prompt
    });
  }

  // First attempt: parse a JSON array.

  try {
    const start = trimmed.indexOf("[");
    const end = trimmed.lastIndexOf("]");

    if (start >= 0 && end > start) {
      const array = JSON.parse(
        trimmed.slice(start, end + 1)
      );

      if (Array.isArray(array)) {
        for (const item of array) {
          addSuggestion(item);
        }
      }
    }
  } catch {
    // Try JSON object or line parsing below.
  }

  if (output.length) {
    return output;
  }

  // Second attempt: parse a single JSON object.

  try {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");

    if (start >= 0 && end > start) {
      const object = JSON.parse(
        trimmed.slice(start, end + 1)
      );

      if (Array.isArray(object.suggestions)) {
        for (const item of object.suggestions) {
          addSuggestion(item);
        }
      } else if (Array.isArray(object.prompts)) {
        for (const item of object.prompts) {
          addSuggestion(item);
        }
      } else {
        addSuggestion(object);
      }
    }
  } catch {
    // Try line parsing below.
  }

  if (output.length) {
    return output;
  }

  // Third attempt: plain text lines.

  for (const line of trimmed.split(/\n+/)) {
    let text = line
      .replace(/^[\d\-*\.]+\s*/, "")
      .replace(/^["']|["']$/g, "")
      .trim();

    if (text.length < 20) continue;

    if (
      !text.toLowerCase().includes(
        service.toLowerCase()
      )
    ) {
      text = `${service}: ${text}`;
    }

    if (
      !text.toLowerCase().includes(
        business.toLowerCase()
      )
    ) {
      text = `${business} — ${text}`;
    }

    output.push({
      label:
        text.slice(0, 42) +
        (text.length > 42 ? "…" : ""),
      prompt: text.slice(0, maxLength)
    });
  }

  return output;
}

/* -------------------------------------------------------
   LOCAL SUGGESTION FALLBACK
------------------------------------------------------- */

function localSuggestionFallback(
  service,
  business,
  count = 4
) {
  const businessName =
    business || "Kap Carpentry";

  const suggestions = [
    {
      label: `${service} · free estimate`,
      prompt: `${businessName} — expert ${service.toLowerCase()}. Free estimates. Message us today!`
    },
    {
      label: `Quality ${service}`,
      prompt: `Quality ${service.toLowerCase()} by ${businessName}. On time, fair prices. Book a free consult.`
    },
    {
      label: "Transform your space",
      prompt: `${businessName} ${service}: transform your space this week. Message for a quote.`
    },
    {
      label: `Book ${businessName}`,
      prompt: `Need ${service.toLowerCase()}? Book ${businessName} today — free on-site estimate.`
    }
  ];

  return suggestions.slice(0, count);
}

/* -------------------------------------------------------
   VIDEO PROVIDER
------------------------------------------------------- */

const VIDEO_MODEL = "Lightricks/LTX-2";

async function generateHuggingFaceVideo({ imageDataUrl, service, prompt }) {
  const token = (process.env.HF_TOKEN || "").trim();

  if (!token) {
    throw new ApiError(
      503,
      "Video generation is not configured. Set HF_TOKEN in Vercel Environment Variables and redeploy."
    );
  }

  const image = toImageBuffer(imageDataUrl);
  const client = new InferenceClient(token);

  try {
    const result = await client.imageToVideo({
      inputs: new Blob([image], { type: "image/png" }),
      model: VIDEO_MODEL,
      provider: "auto",
      parameters: {
        prompt: [
          prompt,
          `Create a tasteful short advertisement for ${service}.`,
          "Use subtle camera motion and natural movement.",
          "Preserve the main subject and do not add new text or logos."
        ].join(" ")
      }
    }, { signal: AbortSignal.timeout(PROVIDER_TIMEOUT) });

    const video = Buffer.from(await result.arrayBuffer());
    if (!video.length) throw new ApiError(502, "Hugging Face returned an empty video.");
    return video;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Video generation took too long. Please try again.");
    }
    const status = error?.httpRequest?.status || error?.response?.status;
    const providerMessage = String(error?.message || "");
    if (status === 401 || status === 403) {
      throw new ApiError(502, "Hugging Face rejected HF_TOKEN or the token lacks Inference Providers permission.");
    }
    if (status === 402 || /pre-paid credits|exhausted balance|purchase.*credits/i.test(providerMessage)) {
      throw new ApiError(503, "Video generation is paused because the Hugging Face account has no inference credits. Add credits to Hugging Face, then try again.");
    }
    console.error("Hugging Face video request failed:", status || providerMessage || "unknown error");
    throw new ApiError(502, "Hugging Face could not generate this video. Please try again.");
  }
}

/* -------------------------------------------------------
   DEFAULT PROVIDERS
------------------------------------------------------- */

const defaultProviders = {
  caption: generateMetaCaption,
  poster: generateMetaPoster,
  video: generateHuggingFaceVideo,
  suggest: generateMetaSuggestions
};

/* -------------------------------------------------------
   MAIN MARKETING API HANDLER
------------------------------------------------------- */

export async function handleMarketingRequest(
  req,
  res,
  action,
  providers = defaultProviders
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return sendJson(res, 405, {
      error: "Use POST"
    });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, {
      error: "Cross-site requests are not allowed."
    });
  }

  try {
    const body = await readJson(req);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new ApiError(
        400,
        "Invalid request body."
      );
    }

    const service = requiredText(
      body.service,
      "Service name",
      80
    );

    /* AI SUGGESTIONS */

    if (action === "suggest") {
      const business =
        typeof body.business === "string" &&
        body.business.trim()
          ? body.business.trim().slice(0, 80)
          : "Kap Carpentry";

      const result = await providers.suggest({
        service,
        business,
        count: body.count,
        maxLen: body.maxLen
      });

      return sendJson(res, 200, result);
    }

    /* CAMPAIGN PROMPT */

    const prompt = requiredText(
      body.prompt,
      "Campaign prompt",
      MAX_PROMPT_LENGTH
    );

    /* CAPTION */

    if (action === "caption") {
      const result = await providers.caption({
        service,
        prompt
      });

      return sendJson(res, 200, result);
    }

    /* POSTER */

    if (action === "poster") {
      const result = await providers.poster({
        service,
        prompt
      });

      return sendJson(res, 200, result);
    }

    /* VIDEO */

    if (action === "video") {
      const imageDataUrl = body.imageDataUrl;

      toImageBuffer(imageDataUrl);

      const video = await providers.video({
        imageDataUrl,
        service,
        prompt
      });

      if (!Buffer.isBuffer(video)) {
        throw new ApiError(
          502,
          "Video provider did not return a valid MP4 buffer."
        );
      }

      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": String(video.length),
        "Cache-Control": "no-store",
        "Content-Disposition":
          "inline; filename=service-buddy-video.mp4"
      });

      return res.end(video);
    }

    return sendJson(res, 404, {
      error: "Marketing endpoint not found."
    });

  } catch (error) {
    const status =
      error instanceof ApiError
        ? error.status
        : 500;

    const message =
      error instanceof ApiError
        ? error.message
        : "Request failed. Please try again.";

    console.error("Marketing error:", error);

    return sendJson(res, status, {
      error: message
    });
  }
}
