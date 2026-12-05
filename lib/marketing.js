
import { InferenceClient } from "@huggingface/inference";

const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
// FIX: Use open model that works with fal-ai, not gated LTX-2
const VIDEO_MODEL = "Wan-AI/Wan2.2-TI2V-5B"; // Text-to-Video, works with fal
const VIDEO_MODEL_I2V = "Wan-AI/Wan2.2-I2V-5B"; // Image-to-Video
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
  // FIX: Trim token to remove hidden spaces/newlines that cause 401
  const rawToken = process.env.HF_TOKEN || "";
  const token = rawToken.trim().replace(/\n/g, "").replace(/\r/g, "").replace(/"/g, "");
  if (!token) throw new ApiError(503, "Video generation is not configured - HF_TOKEN missing. Set it in Vercel env vars.");
  
  console.log("HF_TOKEN length:", token.length, "starts with:", token.slice(0,6));
  
  const { image, mimeType } = toImageBuffer(imageDataUrl);
  
  // Try with fal-ai provider explicitly, not auto (auto causes mapping 401 bug)
  const client = new InferenceClient(token);
  
  try {
    // Use imageToVideo with explicit fal-ai provider
    // If I2V fails, fallback to T2V
    let result;
    try {
      console.log("Trying I2V model:", VIDEO_MODEL_I2V, "with provider fal-ai");
      result = await client.imageToVideo({
        image: new Blob([image], { type: mimeType }),
        model: VIDEO_MODEL_I2V,
        provider: "fal-ai", // FIX: was "auto" which causes mapping fetch 401
        prompt: `${prompt}. Create a tasteful short advertisement for ${service}; subtle camera motion, natural movement, polished local-business commercial style. Preserve the main subject and do not add new text or logos.`
      }, { signal: AbortSignal.timeout(PROVIDER_TIMEOUT) });
    } catch (i2vError) {
      console.warn("I2V failed, trying T2V fallback:", i2vError.message);
      // Fallback to text-to-video if image-to-video not supported
      result = await client.textToVideo({
        model: VIDEO_MODEL,
        provider: "fal-ai",
        prompt: `${prompt}. Advertisement for ${service}, professional, welcoming, local business style`
      }, { signal: AbortSignal.timeout(PROVIDER_TIMEOUT) });
    }
    
    const video = Buffer.from(await result.arrayBuffer());
    if (!video.length) throw new ApiError(502, "Hugging Face returned an empty video.");
    return video;
    
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("HF video error full:", error);
    console.error("Error name:", error.name, "message:", error.message);
    if (error?.cause) console.error("Cause:", error.cause);
    
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Video generation took too long. Try again later.");
    }
    
    // Extract real HF error
    let detail = error.message || "";
    if (error.httpRequest) detail += ` Status:${error.httpRequest.status}`;
    if (error.httpResponse) {
      try { detail += ` Body:${JSON.stringify(error.httpResponse).slice(0,500)}`; } catch {}
    }
    
    if (detail.includes("Invalid username") || detail.includes("401") || detail.includes("403")) {
      throw new ApiError(401, `HF token rejected (401). Fix: 1) In Vercel, delete HF_TOKEN and re-add - make sure NO spaces/quotes 2) Token must start with hf_ 3) Billing enabled at hf.co/settings/billing. Token length you sent: ${token.length}. Detail: ${detail.slice(0,500)}`);
    }
    
    throw new ApiError(502, `HF video failed: ${detail.slice(0,800)}`);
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
    if (!(error instanceof ApiError)) console.error("Marketing provider request failed.", error);
    return sendJson(res, status, { error: message });
  }
}
