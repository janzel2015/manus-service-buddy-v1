
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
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
  const key = (
    process.env.MODEL_API_KEY ||
    process.env.MODAL_API_KEY ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "");

  return key || "";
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
  // Vercel may already have parsed the request body.
  if (
    req.body &&
    typeof req.body === "object" &&
    !Buffer.isBuffer(req.body)
  ) {
    return req.body;
  }

  const contentLength = Number(req.headers["content-length"] || 0);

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
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "Invalid JSON request.");
  }
}

function requiredText(value, label, maxLength = MAX_PROMPT_LENGTH) {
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
    /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/
  );

  if (!match) {
    throw new ApiError(
      400,
      "Poster must be PNG, JPEG, or WebP."
    );
  }

  const image = Buffer.from(match[2], "base64");

  if (!image.length || image.length > MAX_IMAGE_BYTES) {
    throw new ApiError(413, "Poster image must be 3MB or smaller.");
  }

  return {
    image,
    mimeType: match[1],
    dataUrl
  };
}

/* -------------------------------------------------------
   META ERROR HANDLING
------------------------------------------------------- */

async function readProviderError(response) {
  let details = "";

  try {
    details = (await response.clone().text()).slice(0, 500);
  } catch {
    // Ignore provider response parsing errors.
  }

  return `Meta API ${response.status}: ${details || "Provider request failed."}`;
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
      body: JSON.stringify({
        model,
        instructions,
        input,
        max_output_tokens: maxTokens,
        temperature
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ApiError(504, "Meta AI request timed out. Please try again.");
    }

    throw new ApiError(502, "Could not connect to Meta AI.");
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
    throw new ApiError(502, "Meta AI returned an invalid response.");
  }

  let outputText = "";

  if (typeof data?.output_text === "string") {
    outputText = data.output_text;
  } else if (Array.isArray(data?.output)) {
    for (const item of data.output) {
      const parts = item?.content || item?.output || [];

      if (Array.isArray(parts)) {
        for (const part of parts) {
          if (typeof part?.text === "string") {
            outputText += part.text;
          }
        }
      } else if (typeof item?.text === "string") {
        outputText += item.text;
      }
    }
  }

  return {
    data,
    text: outputText.trim()
  };
}

/* -------------------------------------------------------
   META IMAGE GENERATION
------------------------------------------------------- */

async function callMetaResponsesImage({ apiKey, prompt }) {
  let response;

  try {
    response = await fetch(META_RESPONSES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "muse-image-1.0",
        input: prompt
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ApiError(504, "Meta image generation timed out.");
    }

    throw new ApiError(502, "Could not connect to Meta image generation.");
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
    throw new ApiError(502, "Meta returned an invalid image response.");
  }

  const b64 =
    data?.data?.[0]?.b64_json ||
    data?.output?.[0]?.content?.[0]?.image?.b64_json ||
    null;

  return {
    data,
    b64
  };
}

/* -------------------------------------------------------
   CAPTION GENERATION
------------------------------------------------------- */

async function generateMetaCaption({ service, prompt }) {
  const apiKey = requireMetaApiKey("Caption generation");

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

    maxTokens: 450,
    temperature: 0.75
  });

  if (!text) {
    throw new ApiError(502, "Meta returned an empty caption.");
  }

  return {
    caption: text
  };
}

/* -------------------------------------------------------
   POSTER GENERATION
------------------------------------------------------- */

async function generateMetaPoster({ service, prompt }) {
  const apiKey = requireMetaApiKey("Poster generation");

  const result = await callMetaResponsesImage({
    apiKey,
    prompt: [
      `Create a polished vertical social media advertising poster background for ${service}.`,
      prompt,
      "Show an inviting, realistic scene that communicates quality and trust.",
      "Use a professional commercial advertising photography style.",
      "Leave clean negative space for text overlays.",
      "Do not include text, letters, logos, prices, or watermarks."
    ].join(" ")
  });

  if (
    typeof result.b64 === "string" &&
    result.b64.length > 100
  ) {
    return {
      imageDataUrl: `data:image/png;base64,${result.b64}`
    };
  }

  throw new ApiError(
    502,
    "Meta did not return a usable poster image."
  );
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
  const apiKey = requireMetaApiKey("AI suggestions");

  const businessName =
    (business && String(business).trim()) || "Kap Carpentry";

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

    maxTokens: 500,
    temperature: 0.8
  });

  const suggestions = parseSuggestionList(
    text,
    service,
    businessName,
    maxLength
  ).slice(0, numberOfSuggestions);

  if (!suggestions.length) {
    throw new ApiError(502, "Meta returned no usable suggestions.");
  }

  return {
    suggestions,
    source: "muse"
  };
}

/* -------------------------------------------------------
   SUGGESTION RESPONSE PARSER
------------------------------------------------------- */

function parseSuggestionList(content, service, business, maxLength) {
  const output = [];
  const trimmed = String(content || "").trim();

  try {
    const start = trimmed.indexOf("[");
    const end = trimmed.lastIndexOf("]");

    if (start >= 0 && end > start) {
      const array = JSON.parse(
        trimmed.slice(start, end + 1)
      );

      if (Array.isArray(array)) {
        for (const item of array) {
          let prompt = "";
          let label = "";

          if (typeof item === "string") {
            prompt = item.trim();
            label = prompt;
          } else if (item && typeof item === "object") {
            prompt = String(
              item.prompt || item.text || ""
            ).trim();

            label = String(
              item.label || prompt
            ).trim();
          }

          if (!prompt) continue;

          if (
            !prompt.toLowerCase().includes(service.toLowerCase())
          ) {
            prompt = `${service}: ${prompt}`;
          }

          if (
            !prompt.toLowerCase().includes(business.toLowerCase())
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
      }
    }
  } catch {
    // Try line-by-line parsing below.
  }

  if (!output.length) {
    for (const line of trimmed.split(/\n+/)) {
      let text = line
        .replace(/^[\d\-*\.]+\s*/, "")
        .replace(/^["']|["']$/g, "")
        .trim();

      if (text.length < 20) continue;

      if (!text.toLowerCase().includes(service.toLowerCase())) {
        text = `${service}: ${text}`;
      }

      if (!text.toLowerCase().includes(business.toLowerCase())) {
        text = `${business} — ${text}`;
      }

      output.push({
        label:
          text.slice(0, 42) +
          (text.length > 42 ? "…" : ""),
        prompt: text.slice(0, maxLength)
      });
    }
  }

  return output;
}

/* -------------------------------------------------------
   LOCAL SUGGESTION FALLBACK
   Available for future use if offline fallback is desired.
------------------------------------------------------- */

function localSuggestionFallback(service, business, count = 4) {
  const businessName = business || "Kap Carpentry";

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

// This placeholder deliberately prevents a module-loading crash.
// Connect a real Hugging Face video provider before enabling
// production video generation.

async function generateFalVideo() {
  throw new ApiError(
    501,
    "Video generation is not configured yet. Caption, suggestions, and poster generation are available."
  );
}

/* -------------------------------------------------------
   DEFAULT PROVIDERS
------------------------------------------------------- */

// Every provider referenced here is now defined.
// This prevents ReferenceError during Vercel module loading.

const defaultProviders = {
  caption: generateMetaCaption,
  poster: generateMetaPoster,
  video: generateFalVideo,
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

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new ApiError(400, "Invalid request body.");
    }

    const service = requiredText(
      body.service,
      "Service name",
      80
    );

    /* AI SUGGESTIONS */

    if (action === "suggest") {
      const business =
        typeof body.business === "string" && body.business.trim()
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
        "Content-Disposition": "inline; filename=service-buddy-video.mp4"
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
