
const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";
const META_CHAT_ENDPOINT = "https://api.meta.ai/v1/chat/completions";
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

// NEW: Direct fal.ai implementation - FREE $10 credits, no HF billing
async function generateFalVideo({ imageDataUrl, service, prompt }) {
  const falKey = (process.env.FAL_KEY || "").trim().replace(/"/g, "");
  if (!falKey) throw new ApiError(503, "FAL_KEY not configured. Add your fal.ai API key in Vercel env vars as FAL_KEY.");
  
  console.log("Using fal.ai direct, key length:", falKey.length);
  
  const { image, mimeType } = toImageBuffer(imageDataUrl);
  
  try {
    // Step 1: Upload image to fal storage
    // fal storage upload endpoint
    const uploadForm = new FormData();
    const blob = new Blob([image], { type: mimeType });
    uploadForm.append("file", blob, `poster.${mimeType.split("/")[1] || "png"}`);
    
    console.log("Uploading image to fal storage...");
    const uploadRes = await fetch("https://rest.alpha.fal.ai/storage/v1/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Key ${falKey}`,
      },
      body: uploadForm,
      signal: AbortSignal.timeout(30000)
    });
    
    if (!uploadRes.ok) {
      const txt = await uploadRes.text().catch(() => "");
      throw new Error(`Fal storage upload failed ${uploadRes.status}: ${txt.slice(0,300)}`);
    }
    
    const uploadData = await uploadRes.json();
    const imageUrl = uploadData.url || uploadData.file_url;
    if (!imageUrl) throw new Error("Fal upload did not return URL: " + JSON.stringify(uploadData).slice(0,300));
    
    console.log("Image uploaded to fal:", imageUrl);
    
    // Step 2: Submit image-to-video job to fal-ai/wan-2.2-i2v (or wan-i2v)
    // Try wan-2.2-i2v first, fallback to wan-i2v
    const modelsToTry = ["fal-ai/wan-2.2-i2v", "fal-ai/wan-i2v", "fal-ai/wan-2.1-i2v-14b"];
    let lastError = null;
    
    for (const modelId of modelsToTry) {
      try {
        console.log(`Trying fal model: ${modelId}`);
        const submitRes = await fetch(`https://queue.fal.run/${modelId}`, {
          method: "POST",
          headers: {
            Authorization: `Key ${falKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            image_url: imageUrl,
            prompt: `${prompt}. Advertisement for ${service}, subtle camera motion, professional local business commercial, polished`,
            negative_prompt: "text, logo, watermark, distorted",
            num_frames: 81,
            resolution: "720p",
            enable_safety_checker: false
          }),
          signal: AbortSignal.timeout(PROVIDER_TIMEOUT)
        });
        
        if (!submitRes.ok) {
          const txt = await submitRes.text().catch(() => "");
          console.warn(`${modelId} submit failed ${submitRes.status}: ${txt.slice(0,400)}`);
          lastError = new Error(`${modelId} failed ${submitRes.status}: ${txt.slice(0,400)}`);
          continue;
        }
        
        const submitData = await submitRes.json();
        console.log("Fal submit response:", JSON.stringify(submitData).slice(0,500));
        
        // Handle immediate result or queued
        let videoUrl = submitData.video?.url || submitData.video_url || submitData.output?.video?.url;
        
        if (submitData.request_id) {
          // Queued - poll for result
          const requestId = submitData.request_id;
          const statusUrl = submitData.status_url || `https://queue.fal.run/${modelId}/requests/${requestId}/status`;
          const resultUrl = submitData.response_url || `https://queue.fal.run/${modelId}/requests/${requestId}`;
          
          console.log("Polling fal queue:", statusUrl);
          // Poll for up to 50 seconds
          for (let i = 0; i < 15; i++) {
            await new Promise(r => setTimeout(r, 3000));
            const statusRes = await fetch(resultUrl, {
              headers: { Authorization: `Key ${falKey}` },
              signal: AbortSignal.timeout(15000)
            });
            
            if (!statusRes.ok) {
              if (statusRes.status === 202) continue; // still processing
              const t = await statusRes.text().catch(() => "");
              console.log(`Poll ${i} status ${statusRes.status}: ${t.slice(0,300)}`);
              if (statusRes.status === 200) {
                const data = JSON.parse(t);
                videoUrl = data.video?.url || data.output?.video?.url || videoUrl;
                if (videoUrl) break;
              }
              continue;
            }
            
            const resultData = await statusRes.json();
            videoUrl = resultData.video?.url || resultData.output?.video?.url || resultData.video_url;
            console.log("Poll result:", JSON.stringify(resultData).slice(0,500));
            if (videoUrl) break;
            if (resultData.status === "COMPLETED" || resultData.status === "FAILED") break;
          }
        }
        
        if (!videoUrl) {
          // Try direct response url
          const directRes = await fetch(submitData.response_url || `https://queue.fal.run/${modelId}/requests/${submitData.request_id}`, {
            headers: { Authorization: `Key ${falKey}` },
            signal: AbortSignal.timeout(15000)
          });
          if (directRes.ok) {
            const d = await directRes.json();
            videoUrl = d.video?.url || d.output?.video?.url || d.video_url;
          }
        }
        
        if (!videoUrl) throw new Error(`No video URL from ${modelId}, last response: ${JSON.stringify(submitData).slice(0,400)}`);
        
        console.log("Downloading video from:", videoUrl);
        const videoRes = await fetch(videoUrl, { signal: AbortSignal.timeout(30000) });
        if (!videoRes.ok) throw new Error(`Failed to download video ${videoRes.status}`);
        
        const videoBuffer = Buffer.from(await videoRes.arrayBuffer());
        if (!videoBuffer.length) throw new Error("Empty video downloaded");
        
        console.log("Video downloaded, size:", videoBuffer.length);
        return videoBuffer;
        
      } catch (modelError) {
        console.warn(`Model ${modelId} error:`, modelError.message);
        lastError = modelError;
        continue;
      }
    }
    
    throw lastError || new Error("All fal models failed");
    
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("Fal video error:", error);
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ApiError(504, "Fal.ai video generation timed out, try again (first run can take 60s).");
    }
    throw new ApiError(502, `Fal video failed: ${error.message.slice(0,800)}`);
  }
}

const defaultProviders = {
  caption: generateMetaCaption,
  poster: generateMetaPoster,
  video: generateFalVideo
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
        "Content-Disposition": "inline; filename=service-buddy-video.mp4"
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
