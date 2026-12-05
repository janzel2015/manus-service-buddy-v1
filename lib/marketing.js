import { InferenceClient } from "@huggingface/inference";

const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
const VIDEO_MODEL = "Wan-AI/Wan2.2-I2V-5B"; // Changed from LTX-2 (gated) to Wan 2.2 (open, apache-2.0)
const PROVIDER_TIMEOUT = process.env.VERCEL ? 55_000 : 105_000;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return req.headers["sec-fetch-site"] !== "cross-site";
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = String(req.headers["x-forwarded-host"] || "").split(",")[0].trim();
    const requestHost = (forwardedHost || req.headers.host || "").toLowerCase();
    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
}

async function readJson(req) {
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "Send this request as JSON.");
  }
  if (req.body && typeof req.body === "object") {
    const size = Buffer.byteLength(JSON.stringify(req.body));
    if (size > MAX_JSON_BYTES) throw new ApiError(413, "The request is too large. Use a smaller poster image.");
    return req.body;
  }

  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > MAX_JSON_BYTES) throw new ApiError(413, "The request is too large. Use a smaller poster image.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) throw new ApiError(413, "The request is too large. Use a smaller poster image.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "The request body is not valid JSON.");
  }
}

function requiredText(value, label, maxLength = MAX_PROMPT_LENGTH) {
  if (typeof value !== "string") throw new ApiError(400, `${label} is required.`);
  const text = value.trim();
  if (!text || text.length > maxLength) throw new ApiError(400, `${label} must be between 1 and ${maxLength} characters.`);
  return text;
}

function toImageBuffer(dataUrl) {
  if (typeof dataUrl !== "string") throw new ApiError(400, "Create a poster before generating a video.");
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new ApiError(400, "The poster must be a PNG, JPEG, or WebP image.");
  const image = Buffer.from(match[2], "base64");
  if (!image.length || image.length > MAX_IMAGE_BYTES) throw new ApiError(413, "The poster image must be 3 MB or smaller.");
  return { image, mimeType: match[1] };
}

async function readProviderError(response) {
  let detail = "";
  try { detail = (await response.clone().text()).slice(0, 500); } catch {}
  console.error("Provider error", response.status, detail);
  if (response.status === 401 || response.status === 403) return "Meta rejected MODEL_API_KEY (401/403). Check key + permissions. Detail: " + detail;
  if (response.status === 429) return "Meta rate-limiting (429). Try again shortly.";
  if (response.status === 413) return "Meta rejected image too large (413).";
  return "Meta returned " + response.status + ": " + (detail || "no detail");
}

async function generateMetaPoster({ service, prompt }) {
  const apiKey = process.env.MODEL_API_KEY;
  if (!apiKey) throw new ApiError(503, "Poster generation is not configured on the server yet.");

  const response = await fetch(META_IMAGE_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "muse-image-1.0",
      prompt: `Create a polished vertical social media advertising poster background for ${service}. ${prompt}. Show an inviting, realistic scene that communicates quality and trust. Leave clean negative space for text overlays. Do not include text, letters, logos, prices, or watermarks.`,
      
      
      output_format: "png",
      tool_enablement: { enable_image_search: false, enable_shell: false, enable_web_search: false }
    }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
  });

  if (!response.ok) throw new ApiError(response.status >= 500 ? 502 : 400, await readProviderError(response));
  const providerData = await response.json();
  const image = providerData?.data?.[0];
  if (typeof image?.b64_json === "string" && image.b64_json.length <= Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) {
    const mimeType = image.mime_type === "image/jpeg" || image.mime_type === "image/webp" ? image.mime_type : "image/png";
    return { imageDataUrl: `data:${mimeType};base64,${image.b64_json}`, revisedPrompt: typeof image.revised_prompt === "string" ? image.revised_prompt.slice(0, 500) : undefined };
  }
  throw new ApiError(502, "Meta did not return an inline poster image. Please try again.");
}

async function generateMetaCaption({ service, prompt }) {
  const apiKey = process.env.MODEL_API_KEY;
  if (!apiKey) throw new ApiError(503, "Caption generation is not configured on the server yet.");

  const response = await fetch(META_CHAT_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "muse-spark-1.3",
      messages: [
        { role: "developer", content: "Write one concise, friendly social-media advertisement caption for a local service business, followed by 4 to 6 relevant hashtags. Do not invent contact details, prices, guarantees, or offers that were not supplied. Return only the caption and hashtags." },
        { role: "user", content: `Service: ${service}\nCampaign brief: ${prompt}` }
      ],
      max_tokens: 180,
      temperature: 0.7
    }),
    signal: AbortSignal.timeout(Math.min(PROVIDER_TIMEOUT, 45_000))
  });

  if (!response.ok) throw new ApiError(response.status >= 500 ? 502 : 400, await readProviderError(response));
  const providerData = await response.json();
  const caption = providerData?.choices?.[0]?.message?.content;
  if (typeof caption !== "string" || !caption.trim()) throw new ApiError(502, "Meta returned an empty caption. Please try again.");
  return { caption: caption.trim().slice(0, 1600) };
}

async function generateHuggingFaceVideo({ imageDataUrl, service, prompt }) {
  const token = process.env.HF_TOKEN;
  if (!token) throw new ApiError(503, "Video generation is not configured on the server yet.");
  const { image, mimeType } = toImageBuffer(imageDataUrl);
  const client = new InferenceClient(token);
  try {
    const result = await client.imageToVideo({
      image: new Blob([image], { type: mimeType }),
      model: VIDEO_MODEL,
      provider: "auto",
      prompt: `${prompt}. Create a tasteful short advertisement for ${service}; subtle camera motion, natural movement, polished local-business commercial style. Preserve the main subject and do not add new text or logos.`
    }, { signal: AbortSignal.timeout(PROVIDER_TIMEOUT) });
    const video = Buffer.from(await result.arrayBuffer());
    if (!video.length) throw new ApiError(502, "Hugging Face returned an empty video.");
    return video;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new ApiError(504, "Video generation took too long. Try again later.");
    // Log full error for debugging
    console.error("HF video error full:", error);
    console.error("HF error details:", error?.message, error?.httpRequest, error?.httpResponse);
    const status = error?.httpRequest?.status || error?.status || 502;
    let detail = error?.message || "";
    try {
      // Try to get response body
      if (error?.httpResponse) {
        detail += " | Response: " + JSON.stringify(error.httpResponse).slice(0,500);
      }
    } catch {}
    if (status === 401 || status === 403) {
      throw new ApiError(status, `HF token rejected (401/403). Your token has correct permissions, but check: 1) Vercel env has NEW token 2) Billing enabled at hf.co/settings/billing 3) Model ${VIDEO_MODEL} access. Detail: ${detail.slice(0,400)}`);
    }
    throw new ApiError(502, `HF video failed (${status}): ${detail.slice(0,600)} - Check Vercel logs`);
  }
}

const defaultProviders = {
  caption: generateMetaCaption,
  poster: generateMetaPoster,
  video: generateHuggingFaceVideo
};

export async function handleMarketingRequest(req, res, action, providers = defaultProviders) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Use POST for this API." });
  }
  if (!isAllowedOrigin(req)) return sendJson(res, 403, { error: "Cross-site requests are not allowed." });

  try {
    const body = await readJson(req);
    const service = requiredText(body.service, "Service name", 80);
    const prompt = requiredText(body.prompt, "Campaign prompt", MAX_PROMPT_LENGTH);

    if (action === "caption") {
      const result = await providers.caption({ service, prompt });
      return sendJson(res, 200, result);
    }
    if (action === "poster") {
      const result = await providers.poster({ service, prompt });
      return sendJson(res, 200, result);
    }
    if (action === "video") {
      const imageDataUrl = body.imageDataUrl;
      toImageBuffer(imageDataUrl);
      const video = await providers.video({ imageDataUrl, service, prompt });
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": String(video.length),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline; filename=kap-marketing-video.mp4"
      });
      return res.end(video);
    }
    return sendJson(res, 404, { error: "Marketing endpoint not found." });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof ApiError ? error.message : "The marketing request failed. Please try again.";
    if (!(error instanceof ApiError)) console.error("Marketing provider request failed.");
    return sendJson(res, status, { error: message });
  }
}
