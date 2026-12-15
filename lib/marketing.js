// Grok video is called through xAI's HTTP API; no extra SDK dependency is required.

/* -------------------------------------------------------
   LIMITS & CONSTANTS
------------------------------------------------------- */

const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);

// 3 MB decoded ≈ 4 MB base64. That keeps a poster under both the
// 4.4 MB JSON request limit (when sent back for video) and Vercel's
// ~4.5 MB serverless response cap (when returned from /poster).
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

// Raw MP4 responses are also subject to Vercel's ~4.5 MB response cap.
const MAX_VIDEO_BYTES = Math.floor(4.4 * 1024 * 1024);

const MAX_PROMPT_LENGTH = 2400;
const DEFAULT_BUSINESS = "Kap Carpentry";

const XAI_IMAGES_ENDPOINT = "https://api.x.ai/v1/images/generations";
const XAI_TEXT_ENDPOINT = "https://api.x.ai/v1/chat/completions";
const XAI_LANGUAGE_MODELS_ENDPOINT = "https://api.x.ai/v1/language-models";
let xaiTextModelCache = null;
let xaiTextModelCacheUntil = 0;
const PROVIDER_TIMEOUT = 55000;

const XAI_VIDEO_ENDPOINT = "https://api.x.ai/v1/videos";

class ApiError extends Error {
  constructor(status, message, { retryAfter } = {}) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
    this.name = "ApiError";
  }
}

/* -------------------------------------------------------
   RATE LIMITING (best effort, per server instance)
   Each paid call costs credits, so cap usage per IP.
   For a durable limit across instances, move this to
   Upstash Redis / Vercel KV.
------------------------------------------------------- */

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMITS = { suggest: 30, caption: 20, poster: 8, video: 3, "video-start": 3, "video-status": 120 };
const rateBuckets = new Map();

function getClientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  return forwarded || req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(req, action) {
  const limit = RATE_LIMITS[action];
  if (!limit) return;

  const now = Date.now();
  const key = `${action}:${getClientIp(req)}`;
  const bucket = rateBuckets.get(key);

  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count: 1 });

    if (rateBuckets.size > 5000) {
      for (const [k, b] of rateBuckets) {
        if (now - b.start > RATE_WINDOW_MS) rateBuckets.delete(k);
      }
    }
    return;
  }

  if (bucket.count >= limit) {
    const retryAfter = Math.ceil((bucket.start + RATE_WINDOW_MS - now) / 1000);
    throw new ApiError(
      429,
      `Too many ${action} requests. Please try again in ${Math.ceil(retryAfter / 60)} min.`,
      { retryAfter }
    );
  }

  bucket.count += 1;
}

function getXaiApiKey(feature = "Grok AI") {
  const key = (process.env.XAI_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!key) {
    throw new ApiError(
      503,
      `${feature} is not configured. Set XAI_API_KEY in Vercel Environment Variables and redeploy.`
    );
  }
  return key;
}

/* -------------------------------------------------------
   HTTP / REQUEST HELPERS
------------------------------------------------------- */

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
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
    const forwardedHost = String(req.headers["x-forwarded-host"] || "")
      .split(",")[0]
      .trim();
    const requestHost = (forwardedHost || req.headers.host || "").toLowerCase();

    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
}

function parseJsonText(text) {
  if (Buffer.byteLength(text, "utf8") > MAX_JSON_BYTES) {
    throw new ApiError(413, "Request body is too large.");
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON request.");
  }
}

async function readJson(req) {
  // Body already parsed by the platform.
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }

  // Body pre-read as a string or buffer (e.g. unusual content types):
  // the stream is already consumed, so parse what we were given.
  if (typeof req.body === "string") return parseJsonText(req.body);
  if (Buffer.isBuffer(req.body)) return parseJsonText(req.body.toString("utf8"));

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

  return parseJsonText(Buffer.concat(chunks).toString("utf8"));
}

function requiredText(value, label, maxLength = MAX_PROMPT_LENGTH) {
  if (typeof value !== "string") {
    throw new ApiError(400, `${label} is required.`);
  }

  const text = value.trim();

  if (!text || text.length > maxLength) {
    throw new ApiError(400, `${label} must contain 1-${maxLength} characters.`);
  }

  return text;
}

function getBusiness(body) {
  return typeof body.business === "string" && body.business.trim()
    ? body.business.trim().slice(0, 80)
    : DEFAULT_BUSINESS;
}

/* -------------------------------------------------------
   IMAGE HELPERS
------------------------------------------------------- */

function detectImageMime(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG") {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

// Returns { buffer, mime } so the real format is preserved downstream.
function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") {
    throw new ApiError(400, "Poster image is required.");
  }

  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);

  if (!match) {
    throw new ApiError(400, "Poster must be PNG, JPEG, or WebP.");
  }

  const buffer = Buffer.from(match[2], "base64");

  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(413, `Poster image must be ${MAX_IMAGE_BYTES / 1024 / 1024}MB or smaller.`);
  }

  // Trust the bytes over the declared type.
  return { buffer, mime: detectImageMime(buffer) || match[1] };
}

/* -------------------------------------------------------
   PROVIDER ERROR HANDLING
   Raw provider bodies are logged server-side only and
   never sent to the browser.
------------------------------------------------------- */

async function getAvailableXaiTextModels(apiKey) {
  if (Array.isArray(xaiTextModelCache) && Date.now() < xaiTextModelCacheUntil) {
    return xaiTextModelCache;
  }

  try {
    const response = await fetch(XAI_LANGUAGE_MODELS_ENDPOINT, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) return [];

    const data = await response.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const available = new Set();

    for (const model of models) {
      const input = Array.isArray(model?.input_modalities) ? model.input_modalities : [];
      const output = Array.isArray(model?.output_modalities) ? model.output_modalities : [];
      if (!input.includes("text") || !output.includes("text")) continue;

      for (const name of [model.id, ...(Array.isArray(model.aliases) ? model.aliases : [])]) {
        if (typeof name === "string" && /^grok-/i.test(name)) available.add(name);
      }
    }

    const preference = [
      "grok-4.7",
      "grok-4.3",
      "grok-4.6",
      "grok-4.5",
      "grok-4.3-latest"
    ];
    const ranked = [
      ...preference.filter(name => available.has(name)),
      ...[...available].filter(name => !preference.includes(name))
    ];

    xaiTextModelCache = ranked;
    xaiTextModelCacheUntil = Date.now() + 5 * 60 * 1000;
    return ranked;
  } catch (error) {
    console.warn("Could not list Grok text models; trying known model IDs:", error?.message);
    return [];
  }
}

async function callXaiText({ instructions, input, timeoutMs = 22000, maxTokens = 1200, json = false }) {
  const apiKey = getXaiApiKey("Grok AI text generation");
  // Ask xAI which language models this exact API key can access. This avoids
  // hard-coding a model that exists globally but is not enabled for this team.
  const availableModels = await getAvailableXaiTextModels(apiKey);
  // Prefer the exact model confirmed by the user. Do not let a failed or
  // incomplete model-catalog lookup silently skip Grok 4.7.
  const models = [...new Set([
    "grok-4.7",
    "grok-4.3",
    process.env.XAI_TEXT_MODEL,
    ...availableModels,
    "grok-4.6",
    "grok-4.5"
  ].map(value => String(value || "").trim()).filter(Boolean))];

  let lastModelError = null;
  let timedOut = false;
  const deadline = Date.now() + timeoutMs;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex++) {
    const model = models[modelIndex];
    const remainingMs = deadline - Date.now();
    if (remainingMs < 2500) break;

    // Keep the flagship attempt short so the API can fall back to Grok 4.3
    // or another model confirmed by this API key before the Vercel request ends.
    const attemptTimeoutMs = Math.min(
      remainingMs - 1000,
      modelIndex === 0 ? Math.min(14000, Math.floor(timeoutMs * 0.3)) : remainingMs - 1000
    );
    let response;
    try {
      response = await fetch(XAI_TEXT_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: instructions },
            { role: "user", content: input }
          ],
          max_tokens: maxTokens,
          temperature: 0.7,
          ...(json ? { response_format: { type: "json_object" } } : {})
        }),
        signal: AbortSignal.timeout(attemptTimeoutMs)
      });
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        timedOut = true;
        console.warn(`Grok text model ${model} timed out after ${attemptTimeoutMs}ms.`);
        continue;
      }
      throw new ApiError(502, "Could not connect to Grok text generation.");
    }

    if (response.status === 404) {
      let detail = "";
      try { detail = (await response.text()).slice(0, 300); } catch {}
      console.warn(`Grok text model ${model} is unavailable:`, detail);
      lastModelError = detail;
      continue;
    }

    if (!response.ok) {
      let detail = "";
      try { detail = (await response.text()).slice(0, 350); } catch {}
      console.error(`xAI text API error (${model}):`, response.status, detail);
      if (response.status === 402) {
        throw new ApiError(402, "Grok API billing is not active. Check billing for the xAI team that owns XAI_API_KEY.");
      }
      if (response.status === 401 || response.status === 403) {
        throw new ApiError(502, "Grok rejected the API credentials or this team lacks permission. Check XAI_API_KEY and model access.");
      }
      if (response.status === 429) {
        throw new ApiError(429, "Grok text service is busy. Please try again shortly.");
      }
      throw new ApiError(502, "Grok could not generate this text. Please try again.");
    }

    let data;
    try { data = await response.json(); }
    catch { throw new ApiError(502, "Grok returned an invalid text response."); }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) return content.trim();
    if (Array.isArray(content)) {
      const joined = content.map(part => part?.text || "").filter(Boolean).join("\\n").trim();
      if (joined) return joined;
    }
    throw new ApiError(502, `Grok model ${model} returned an empty text response.`);
  }

  if (timedOut) {
    throw new ApiError(504, "Grok text generation timed out on the available models. Please try again.");
  }
  console.error("No Grok text model was available to this API key:", lastModelError || "no model access");
  throw new ApiError(502, "Your xAI API key has no accessible Grok text model. Check the Models page in your xAI Console.");
}

async function callXaiImage({ prompt, timeoutMs = PROVIDER_TIMEOUT }) {
  const apiKey = getXaiApiKey("Grok text-to-image");
  let response;
  try {
    response = await fetch(XAI_IMAGES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "grok-imagine-image-2.0",
        prompt,
        n: 1,
        aspect_ratio: "9:16",
        resolution: "1k",
        response_format: "b64_json"
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Grok poster generation timed out. Please try again.");
    }
    throw new ApiError(502, "Could not connect to Grok for poster generation.");
  }

  if (!response.ok) {
    let detail = "";
    try { detail = (await response.text()).slice(0, 400); } catch {}
    console.error("xAI image API error:", response.status, detail);
    if (response.status === 402) {
      throw new ApiError(402, "Grok API billing is not active. Check billing for the xAI team that owns XAI_API_KEY.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(502, "Grok rejected the server credentials. Check XAI_API_KEY and image-model access in Vercel/xAI.");
    }
    if (response.status === 429) {
      throw new ApiError(429, "Grok image generation is busy. Please try again shortly.");
    }
    if (response.status >= 500) {
      throw new ApiError(502, "Grok image generation is temporarily unavailable.");
    }
    throw new ApiError(400, "Grok could not process this poster prompt. Please revise the prompt and try again.");
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, "Grok returned an invalid poster response.");
  }

  const item = Array.isArray(data?.data) ? data.data[0] : null;
  const revisedPrompt = typeof item?.revised_prompt === "string"
    ? item.revised_prompt.slice(0, 500)
    : undefined;

  if (typeof item?.b64_json === "string" && item.b64_json.length > 100) {
    return { b64: item.b64_json, revisedPrompt };
  }

  if (typeof item?.url === "string" && item.url.startsWith("https://")) {
    let imageResponse;
    try {
      imageResponse = await fetch(item.url, { signal: AbortSignal.timeout(15000) });
    } catch {
      throw new ApiError(502, "Could not download the Grok poster. Please try again.");
    }
    if (!imageResponse.ok) {
      throw new ApiError(502, "Could not download the Grok poster. Please try again.");
    }
    const buffer = Buffer.from(await imageResponse.arrayBuffer());
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
      throw new ApiError(502, "The Grok poster is too large. Please simplify the prompt and try again.");
    }
    return { b64: buffer.toString("base64"), revisedPrompt };
  }

  console.error("xAI image response had no usable image:", JSON.stringify(data).slice(0, 300));
  throw new ApiError(502, "Grok did not return a usable poster image.");
}

/* -------------------------------------------------------
   JSON EXTRACTION
------------------------------------------------------- */

function extractJson(text, open, close) {
  const trimmed = String(text || "").trim();
  const start = trimmed.indexOf(open);
  const end = trimmed.lastIndexOf(close);

  if (start < 0 || end <= start) return null;

  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}

/* -------------------------------------------------------
   CAPTION GENERATION
------------------------------------------------------- */

async function generateGrokCaption({ service, prompt }) {
  const text = await callXaiText({
    instructions: [
      "You are a professional social media marketing copywriter for local service businesses in the Philippines.",
      "Write a ready-to-publish, persuasive Facebook and Instagram caption for Filipino customers (homeowners, families, and small business owners).",
      "Use natural Filipino English or light, authentic Taglish only when it sounds conversational and native — never forced.",
      "Focus on trust, quality workmanship, sulit value, convenience, and clear customer benefit.",
      "Lead with a strong benefit, explain the service clearly, and finish with a direct call to action (Message us, Book now, Chat now, etc.).",
      "Use a few relevant hashtags that real Filipinos actually search or use.",
      "Do not invent phone numbers, addresses, prices, discounts, certifications, guarantees or claims.",
      "Return only the finished caption, with no explanations or markdown fences."
    ].join(" "),
    input: [
      `Service: ${service}`,
      `Campaign instructions: ${prompt}`,
      "Audience: Filipino customers in the Philippines."
    ].join("\n"),
    maxTokens: 900
  });

  if (!text) throw new ApiError(502, "Grok returned an empty caption.");
  return { caption: text, source: "grok" };
}

/* -------------------------------------------------------
   POSTER ADS
   Render complete merchant-gallery-inspired poster artwork:
   bold brand typography, realistic local hero photography,
   navy/orange graphic panels and clear CTA hierarchy.
------------------------------------------------------- */

const POSTER_SERVICE_SCENES = {
  "Carpenter": "a skilled Filipino carpenter measuring and assembling custom woodwork in a tidy local workshop with plywood, power tools, and natural light",
  "Plumber": "a professional Filipino plumber inspecting clean modern pipework under a sink in a typical Philippine home bathroom",
  "Electrician": "a licensed Filipino electrician carefully checking a neat electrical panel or outlet installation in a residential setting",
  "Barber": "a Filipino barber giving a clean, modern haircut in a well-kept local barbershop",
  "Massage Therapist": "a Filipino massage therapist preparing a clean, calm treatment room with a professional massage bed",
  "House Cleaning": "a Filipino cleaner refreshing a bright, organized modern Philippine home with tiled floors and practical furniture",
  "Aircon Technician": "a Filipino aircon technician servicing a wall-mounted unit common in Philippine homes and small offices",
  "Painter": "a Filipino painter applying a smooth fresh coat of paint to an interior concrete wall in a residential house",
  "Appliance Repair": "a Filipino technician carefully repairing a common household appliance at a neat workbench",
  "Gardening / Gardener": "a Filipino gardener maintaining a lush, well-kept residential garden with tropical plants typical in the Philippines",
  "Nail Technician": "a Filipino nail technician providing a neat manicure in a clean, modest beauty studio",
  "Makeup Artist": "a Filipino makeup artist applying a polished natural look in a professional local studio",
  "Laundry Services": "fresh folded laundry and neatly arranged clean garments in a tidy Philippine home setting",
  "Motorcycle Mechanic": "a Filipino motorcycle mechanic inspecting a motorcycle in an organized neighborhood repair shop",
  "Pest Control": "a Filipino pest-control professional inspecting a clean, protected Philippine home",
  "Roofer": "a Filipino roofing professional inspecting and installing durable roof materials on a residential house",
  "Welder": "a skilled Filipino welder working at a professional, organized metal fabrication shop",
  "Mason / Concrete Worker": "a Filipino mason finishing a neat concrete and masonry project at a residential site",
  "Tile Installer": "a Filipino tile installer precisely laying elegant floor tiles in a Philippine home",
  "Glass and Aluminum Installer": "a Filipino installer fitting clean modern glass and aluminum frames in a residential setting",
  "Locksmith": "a Filipino locksmith working carefully with a modern door lock in a typical home",
  "Furniture Maker": "a Filipino craftsperson building refined custom furniture in a local woodshop",
  "Handyman": "a professional Filipino handyman completing a home maintenance task in a Philippine residence",
  "CCTV Installer": "a Filipino technician installing a modern security camera system in a residential compound",
  "Solar Panel Installer": "Filipino technicians installing solar panels on a residential rooftop under Philippine sunlight",
  "Hair Stylist": "a Filipino hairstylist creating a polished hairstyle in a contemporary local salon",
  "Facial / Skin Care Therapist": "a Filipino skincare therapist preparing a calm professional facial treatment",
  "Eyelash Technician": "a Filipino eyelash technician performing a precise lash treatment in a clean studio",
  "Eyebrow / Microblading Artist": "a Filipino brow artist carefully shaping and mapping eyebrows",
  "Personal Trainer": "a Filipino personal trainer coaching a client in a bright modern gym",
  "Yoga Instructor": "a Filipino yoga instructor guiding a calm session in a serene local studio",
  "Home Caregiver": "a compassionate Filipino caregiver assisting an older adult at home",
  "Private Tutor": "a Filipino private tutor helping a student learn at a bright study desk",
  "Music Teacher": "a Filipino music teacher guiding a student during a piano lesson",
  "Language Tutor": "a Filipino language tutor teaching a student in a welcoming learning space",
  "Computer Technician": "a Filipino computer technician diagnosing a desktop computer at a clean repair bench",
  "Graphic Designer": "a Filipino graphic designer creating visual artwork at a modern workstation",
  "Video Editor": "a Filipino video editor working on a professional editing timeline at a workstation",
  "Photographer": "a Filipino photographer taking a portrait with professional camera equipment",
  "Virtual Assistant": "a Filipino virtual assistant organizing digital work at a tidy home office",
  "Private Driver": "a professional Filipino private driver beside a clean comfortable vehicle",
  "Delivery / Errand Service": "a Filipino delivery professional preparing a parcel for a customer",
  "Pet Groomer": "a Filipino pet groomer gently grooming a clean, happy dog",
  "Pet Sitter": "a caring Filipino pet sitter spending time with a relaxed pet at home",
  "Dog Trainer": "a Filipino dog trainer positively coaching a dog in a safe training area",
  "Event Planner": "a Filipino event planner arranging an elegant, organized celebration",
  "Caterer": "a Filipino caterer preparing an attractive spread of freshly prepared food",
  "Home Baker": "a Filipino home baker decorating fresh pastries in a clean kitchen",
  "Tailor / Dressmaker": "a Filipino tailor carefully sewing a garment at a professional sewing station",
  "Shoe and Bag Repair": "a Filipino craftsperson restoring leather shoes and bags at a repair bench"
};

const POSTER_STYLES = {
  brand:
    "bold Filipino local-service advertising design inspired by the Service Buddy AI merchant gallery: deep navy blue, vivid Service Buddy orange, clean white typography, confident high-contrast graphic panels, premium but approachable",
  modern:
    "clean modern Service Buddy AI campaign design, deep navy and vivid orange brand accents, bright natural daylight, crisp white typography",
  warm:
    "warm local-business campaign design with deep navy framing, vivid orange highlights, natural warm photography and clean white typography",
  luxury:
    "premium black and brushed-gold advertising design, dramatic directional lighting, refined gold rules and badges, elegant high-contrast typography",
  bold:
    "high-impact navy and orange commercial poster design, oversized condensed headline typography, dynamic diagonal graphic panels and punchy contrast",
  minimal:
    "minimal but bold navy-and-white advertising layout with orange accent bars, generous negative space and strong typographic hierarchy"
};

const POSTER_FORMATS = {
  portrait: { size: "9:16", label: "vertical 9:16 social media story poster", defaultZone: "top" }
};

const TEXT_ZONES = {
  top: { space: "the upper third of the frame", subject: "the lower two thirds" },
  bottom: { space: "the lower third of the frame", subject: "the upper two thirds" },
  left: { space: "the left third of the frame", subject: "the right two thirds" },
  right: { space: "the right third of the frame", subject: "the left two thirds" }
};

function pickKey(value, map, fallback) {
  const key = typeof value === "string" ? value.trim().toLowerCase() : "";
  return Object.hasOwn(map, key) ? key : fallback;
}

function quoteSafe(text) {
  return String(text || "").replace(/["“”']/g, "'").trim();
}

const POSTER_SHOTS = [
  "wide shot showing the finished result in its real setting, with the professional proudly reviewing the work",
  "medium shot of the professional actively working, focused and confident",
  "close-up detail shot of skilled hands, tools and materials mid-task",
  "over-the-shoulder view of the professional explaining the work to a happy customer",
  "lifestyle shot of a satisfied customer enjoying the finished result, the professional in the background",
  "hero product-style shot of the finished work as the centerpiece, people out of focus or absent"
];
const POSTER_ANGLES = [
  "eye-level camera, 35mm lens",
  "slightly low camera angle, 24mm wide lens, adding a sense of scale",
  "slightly high three-quarter angle, 50mm lens",
  "straight-on symmetrical framing, 35mm lens",
  "shallow side angle with strong depth, 85mm lens"
];
const POSTER_LIGHTING = [
  "soft early-morning light",
  "bright midday daylight through large windows",
  "warm golden-hour sunlight",
  "soft diffused overcast light",
  "warm cozy evening interior lighting with practical lamps"
];
const POSTER_PALETTES = [
  "Service Buddy brand palette: deep navy blue, vivid orange, bright white and restrained pale blue",
  "deep navy blue background panels, vivid orange headline accents, white text and a small amount of light blue",
  "premium black, warm metallic gold and ivory, with crisp gold divider lines",
  "navy blue, orange and white with a warm realistic photographic center"
];
function pickRandom(list) { return list[Math.floor(Math.random() * list.length)]; }
function randomKey(map) { return pickRandom(Object.keys(map)); }
function pickPosterVariation() {
  return {
    shot: pickRandom(POSTER_SHOTS),
    angle: pickRandom(POSTER_ANGLES),
    lighting: pickRandom(POSTER_LIGHTING),
    palette: pickRandom(POSTER_PALETTES)
  };
}

function buildPosterImagePrompt({ service, prompt, styleKey, formatKey, zoneKey, bakedCopy, variation }) {
  const format = POSTER_FORMATS[formatKey];
  const zone = TEXT_ZONES[zoneKey];
  const scene =
    POSTER_SERVICE_SCENES[service] ||
    \`a skilled Filipino local \${service} professional delivering excellent service to a customer in the Philippines\`;

  const lines = [
    \`Create a finished, professionally designed advertising poster for the Filipino service business \${service}, in a vertical \${format.label} layout.\`,
    "MATCH THE VISUAL STYLE OF THE POSTER ADS IN THE SERVICE BUDDY AI MERCHANT GALLERY. This is a designed advertisement, not a plain photograph with a small caption.",
    "Use the gallery's recognizable visual system: deep navy blue graphic panels, vivid orange headline and CTA accents, clean white bold sans-serif typography, strong contrast, confident geometric bars and diagonal shapes, clear section dividers, and a polished commercial layout. For premium grooming or beauty services, a black-and-metallic-gold variation is acceptable, while keeping the same bold poster structure.",
    \`Main photographic hero: \${scene}.\`,
    \`Campaign brief: \${/[.!?]$/.test(prompt) ? prompt : \`\${prompt}.\`}\`,
    "Authentic contemporary Philippines setting: real Filipino adults with natural Filipino features and realistic proportions. Show believable local homes, workshops, studios, shops or neighborhood businesses, with locally common tools, workwear and materials. The service must be instantly recognizable.",
    "Portrait adaptation of the merchant-gallery poster layout: oversized uppercase service headline across the top; a short supporting line directly below; a large, vivid, photorealistic hero scene occupying the middle; a structured deep-navy footer panel with the business/Service Buddy AI brand line, one concise benefit or service detail, and a large vivid-orange call-to-action block. Use a small badge only when the supplied campaign copy supports it.",
    "Keep the text blocks aligned to a strong grid with generous safe margins. Use large condensed bold display lettering for the main headline, clean heavy sans-serif for supporting copy, and consistent spacing. Make every word readable on a phone. Do not scatter text around the image.",
    \`Style: \${POSTER_STYLES[styleKey]}. Lighting: \${variation.lighting}. Color palette: \${variation.palette}.\`,
    \`Photography: \${variation.shot}; \${variation.angle}; crisp professional detail, accurate Filipino skin tones, realistic local materials, natural faces and premium commercial retouching.\`,
    "Make it look like a real agency-designed Filipino service advertisement from the merchant gallery: bold, polished, colorful, direct-response focused and visually rich, while keeping the service and business as the hero. Adapt the design to the vertical canvas without shrinking the typography."
  ];

  if (bakedCopy) {
    lines.push(
      \`Render the exact headline prominently in large, perfectly legible, bold modern sans-serif typography: "\${quoteSafe(bakedCopy.headline)}".\`,
      \`Add the supporting line exactly as written: "\${quoteSafe(bakedCopy.subheadline)}".\`,
      \`Add a high-contrast, polished orange CTA panel with this exact wording: "\${quoteSafe(bakedCopy.cta)}".\`,
      ...(bakedCopy.badge ? [\`Add a small premium offer/trust badge reading exactly: "\${quoteSafe(bakedCopy.badge)}".\`] : []),
      "Include the exact brand text 'Service Buddy AI Philippines' as a small footer lockup, but do not invent or approximate a logo. Typography must be correctly spelled, crisp, aligned, balanced and readable on a phone. Use only the supplied copy. Do not invent prices, discounts, contact numbers, addresses, guarantees, credentials or extra text. No fake logos or watermarks."
    );
  } else {
    lines.push(
      "Background image only: absolutely no text, letters, numbers, signage, logos, badges, prices, contact details, borders or watermarks."
    );
  }

  lines.push(
    "Avoid stereotypes, costumes, caricatures, exaggerated skin retouching, unrelated trades, incorrect tools, unsafe work practices, fictional certifications, distorted hands or faces, duplicated people, cluttered backgrounds, cartoon or CGI look."
  );

  return lines.join(" ");
}
const COPY_LIMITS = { headline: 40, subheadline: 90, cta: 24, badge: 22 };

function cleanCopyField(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim().slice(0, max);
}

function localPosterCopy(service, business) {
  return {
    headline: `Galing sa ${service}`.slice(0, COPY_LIMITS.headline),
    subheadline: `Maayos na serbisyo mula sa ${business} para sa inyong tahanan.`.slice(0, COPY_LIMITS.subheadline),
    cta: "Message Us Today",
    badge: "Quality Local Service"
  };
}

async function generatePosterCopy({ service, business, prompt, timeoutMs }) {
  const text = await callXaiText({
    instructions: [
      "You are a senior Filipino advertising copywriter creating persuasive poster copy for a legitimate local Philippine service business.",
      "Return ONLY a valid JSON object with keys headline, subheadline, cta, badge.",
      `headline: bold, memorable, benefit-led and natural Filipino-English (Taglish only when it sounds natural), max ${COPY_LIMITS.headline} characters, no ending period.`,
      `subheadline: one persuasive supporting sentence that mentions the exact business name, max ${COPY_LIMITS.subheadline} characters.`,
      `cta: a direct action phrase suitable for Filipino customers, max ${COPY_LIMITS.cta} characters.`,
      `badge: a short truthful trust/offer tag, max ${COPY_LIMITS.badge} characters, or empty string.`,
      "Make the copy specific to the service and customer benefit, emotionally engaging but not exaggerated. Focus on trust, quality workmanship, sulit value, and family/home relevance.",
      "Never invent prices, discounts, phone numbers, addresses, certifications, guarantees, years of experience or claims not supplied by the user.",
      "No hashtags, no emojis, no markdown fences."
    ].join(" "),
    input: [
      `Business: ${business}`,
      `Service: ${service}`,
      `Campaign instructions: ${prompt}`,
      "Target audience: Filipino homeowners, families and local customers in the Philippines."
    ].join("\n"),
    timeoutMs,
    maxTokens: 500,
    json: true
  });

  const parsed = extractJson(text, "{", "}");
  const fallback = localPosterCopy(service, business);

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Poster copy was not valid JSON.");
  }

  return {
    headline: cleanCopyField(parsed.headline, COPY_LIMITS.headline) || fallback.headline,
    subheadline: cleanCopyField(parsed.subheadline, COPY_LIMITS.subheadline) || fallback.subheadline,
    cta: cleanCopyField(parsed.cta, COPY_LIMITS.cta) || fallback.cta,
    badge: cleanCopyField(parsed.badge, COPY_LIMITS.badge)
  };
}

async function generateGrokPoster({
  service,
  business = DEFAULT_BUSINESS,
  prompt,
  style,
  format,
  textZone,
  bakeText = false
}) {
  // Marketing posters are always vertical 9:16 so the same image can
  // be animated into a matching vertical Grok video.
  const formatKey = "portrait";
  const styleKey = pickKey(style, POSTER_STYLES, randomKey(POSTER_STYLES));
  const zoneFallback = "top";
  const zoneKey = pickKey(textZone, TEXT_ZONES, zoneFallback);
  const variation = pickPosterVariation();
  let copy;
  let copySource = "local";
  let imageResult;

  const makeCopy = async (timeoutMs) => generatePosterCopy({ service, business, prompt, timeoutMs });

  if (bakeText) {
    try {
      copy = await makeCopy(15000);
      copySource = "grok";
    } catch (error) {
      console.error("Poster copy failed, using local copy:", error?.message);
      copy = localPosterCopy(service, business);
    }

    imageResult = await callXaiImage({
      timeoutMs: 40000,
      prompt: buildPosterImagePrompt({
        service, prompt, styleKey, formatKey, zoneKey, bakedCopy: copy, variation
      })
    });
  } else {
    const [imageSettled, copySettled] = await Promise.allSettled([
      callXaiImage({
        prompt: buildPosterImagePrompt({ service, prompt, styleKey, formatKey, zoneKey, variation })
      }),
      makeCopy()
    ]);

    if (imageSettled.status === "rejected") throw imageSettled.reason;
    imageResult = imageSettled.value;

    if (copySettled.status === "fulfilled") {
      copy = copySettled.value;
      copySource = "grok";
    } else {
      console.error("Poster copy failed, using local copy:", copySettled.reason?.message);
      copy = localPosterCopy(service, business);
      copySource = "local";
    }
  }

  const b64 = imageResult?.b64;
  if (typeof b64 !== "string" || b64.length < 100) {
    throw new ApiError(502, "Grok did not return a usable poster image.");
  }

  const image = Buffer.from(b64, "base64");
  if (!image.length || image.length > MAX_IMAGE_BYTES) {
    throw new ApiError(
      502,
      `Generated poster is empty or larger than ${MAX_IMAGE_BYTES / 1024 / 1024}MB. Please try again.`
    );
  }

  const mimeType = detectImageMime(image) || "image/jpeg";
  return {
    imageDataUrl: `data:${mimeType};base64,${b64}`,
    mimeType,
    revisedPrompt: imageResult.revisedPrompt,
    copy,
    copySource,
    imageProvider: "grok-imagine-image-2.0",
    textInImage: Boolean(bakeText),
    layout: {
      format: formatKey,
      aspectRatio: "9:16",
      style: styleKey,
      textZone: zoneKey,
      variation
    }
  };
}

/* -------------------------------------------------------
   SUGGESTION GENERATION
------------------------------------------------------- */

function clampCount(count) {
  return Math.min(Math.max(Number(count) || 4, 2), 6);
}

async function generateGrokSuggestions({ service, business, count = 4, maxLen = 160, format = "poster" }) {
  const isVideo = format === "video";
  const businessName = (business && String(business).trim()) || DEFAULT_BUSINESS;
  const numberOfSuggestions = clampCount(count);
  const maxLength = Math.min(Math.max(Number(maxLen) || 160, 60), 200);

  const text = await callXaiText({
    instructions: [
      "You are an award-winning Filipino digital marketing strategist for small and medium businesses in the Philippines.",
      isVideo
        ? "Create vivid, production-ready text-to-video prompts for a 10-second vertical Grok Imagine video ad. The video is generated directly from text; do not refer to a poster or source image."
        : "Create short, scroll-stopping campaign concepts that can be pasted directly into an AI poster generator.",
      "Return ONLY a valid JSON object with a key named suggestions containing an array of objects with label and prompt.",
      `Return exactly ${numberOfSuggestions} different suggestions. Each prompt must be no longer than ${maxLength} characters.`,
      "Every prompt must include the exact service name and exact business name.",
      "Use natural Filipino English or light Taglish where appropriate; avoid awkward translations and generic filler.",
      "Think like a local Pinoy customer: trust, sulit value, quality workmanship, convenience, family/home improvement, reliability and clear benefits.",
      isVideo
        ? "For video prompts, describe a specific Filipino setting, visible service action, subject movement, camera movement, lighting, mood and satisfying finished result. Make each concept visually distinct and suitable for 9:16 portrait."
        : "Make every idea visually specific: describe the Filipino customer or setting, service action, finished result, mood and advertising hook.",
      "Vary the creative angle across ideas: premium transformation, before-and-after result, trust/proof, seasonal or community relevance, and strong direct-response offer.",
      "Do not invent prices, discounts, phone numbers, addresses, guarantees, credentials or claims. No hashtags, emojis or markdown."
    ].join(" "),
    input: [
      `Business: ${businessName}`,
      `Exact service: ${service}`,
      "Audience: Filipino customers in the Philippines.",
      isVideo
        ? `Generate ${numberOfSuggestions} distinct text-to-video ad prompts for a 10-second vertical Grok video.`
        : `Generate ${numberOfSuggestions} distinct, high-impact Pinoy advertising poster prompts.`,
      `Every prompt must mention "${service}" and "${businessName}".`
    ].join("\n"),
    timeoutMs: 48000,
    maxTokens: 600,
    json: true
  });

  if (!text || !text.trim()) {
    throw new ApiError(502, "Grok returned empty suggestions.");
  }

  const parsed = extractJson(text, "{", "}");
  const raw = Array.isArray(parsed?.suggestions) ? parsed.suggestions : parsed;
  const suggestions = parseSuggestionList(JSON.stringify(raw), service, businessName, maxLength).slice(0, numberOfSuggestions);
  if (!suggestions.length) {
    throw new ApiError(502, "Grok returned suggestions that could not be converted into usable prompts.");
  }
  return { suggestions, source: "grok" };
}

function parseSuggestionList(content, service, business, maxLength) {
  const output = [];
  const trimmed = String(content || "").trim();

  function ensureNames(text) {
    // Keep the exact brand and service at the start so truncation can never
    // remove either required name from a generated suggestion.
    const prefix = `${business} | ${service}: `;
    const maxOutputLength = Math.max(maxLength, prefix.length + 30);
    return (prefix + String(text || "").trim()).slice(0, maxOutputLength);
  }

  function addSuggestion(item) {
    let prompt = "";
    let label = "";

    if (typeof item === "string") {
      prompt = item.trim();
    } else if (item && typeof item === "object") {
      prompt = String(item.prompt || item.text || "").trim();
      label = String(item.label || "").trim();
    }

    if (!prompt) return;

    prompt = ensureNames(prompt);
    output.push({ label: (label || prompt).slice(0, 48), prompt });
  }

  // 1. JSON array.
  const array = extractJson(trimmed, "[", "]");
  if (Array.isArray(array)) array.forEach(addSuggestion);
  if (output.length) return output;

  // 2. JSON object wrapping a list, or a single suggestion.
  const object = extractJson(trimmed, "{", "}");
  if (object && typeof object === "object") {
    const list = Array.isArray(object.suggestions)
      ? object.suggestions
      : Array.isArray(object.prompts)
        ? object.prompts
        : [object];
    list.forEach(addSuggestion);
  }
  if (output.length) return output;

  // 3. Plain text lines (skip JSON/markdown debris).
  for (const line of trimmed.split(/\n+/)) {
    if (/^\s*([[\]{}]|```)/.test(line)) continue;

    const text = line
      .replace(/^[\d\-*.)]+\s*/, "")
      .replace(/^["']|["']$/g, "")
      .trim();

    if (text.length < 20) continue;

    const prompt = ensureNames(text);
    output.push({
      label: prompt.slice(0, 42) + (prompt.length > 42 ? "…" : ""),
      prompt
    });
  }

  return output;
}

function localSuggestionFallback(service, business, count = 4) {
  const businessName = business || DEFAULT_BUSINESS;
  const lower = service.toLowerCase();

  const suggestions = [
    {
      label: `${service} · Pinoy home upgrade`,
      prompt: `${businessName}: maayos na ${lower} para sa Pinoy home. Clean work, sulit ang serbisyo, message us!`
    },
    {
      label: `Quality ${service}`,
      prompt: `Quality ${lower} by ${businessName}. Filipino family-friendly service, neat finish, message for details.`
    },
    {
      label: "Before & after transformation",
      prompt: `${businessName} ${service}: show a realistic Filipino home makeover, from old to fresh and beautiful.`
    },
    {
      label: `Book ${businessName}`,
      prompt: `Need ${lower}? Choose ${businessName} for dependable local service. Message us today!`
    }
  ];

  return suggestions.slice(0, count);
}

/* -------------------------------------------------------
   VIDEO PROVIDER
------------------------------------------------------- */

async function generateGrokVideo({ image = null, service, prompt, business = DEFAULT_BUSINESS }) {
  const apiKey = getXaiApiKey("Grok text-to-video");
  const hasSourceImage = Boolean(image?.mime && image?.buffer);
  const campaignPrompt = [
    `Create a polished, realistic promotional video advertisement for ${business}, a local ${service} business in the Philippines.`,
    `Creative brief: ${prompt}`,
    "Create the scene directly from this text brief. Do not require or invent a source poster. Show the service being performed, the tools and materials appropriate to the trade, the Filipino customer or setting where relevant, and a clear visual result.",
    "Use natural, believable motion and a professional commercial camera language: smooth push-in, gentle tracking, a few purposeful close-up details, then a clean wide reveal of the completed work. Keep the subject and important action clearly visible.",
    "Style: photorealistic local-business advertising, authentic Philippine environment, natural daylight, realistic faces and hands, crisp details, premium but approachable production.",
    "Do not add gibberish, fake logos, watermarks, subtitles, captions, prices, phone numbers, certification badges or extra written text. Do not change the requested service or show unrelated trades.",
    "Avoid distorted hands or faces, flicker, morphing objects, abrupt cuts, unsafe work practices, exaggerated effects, cartoon rendering and CGI appearance.",
    "Technical: exactly 10 seconds, 24fps, 480p, vertical 9:16 portrait video."
  ].join(" ");

  // Grok video rendering is asynchronous and often needs more than 45 seconds.
  // The route is configured for 110 seconds; reserve time to fetch the MP4.
  const deadline = Date.now() + 100000;
  const remaining = () => Math.max(1000, deadline - Date.now());
  const request = async (url, options = {}, timeoutCap = 15000) => {
    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...options.headers
        },
        signal: AbortSignal.timeout(Math.min(timeoutCap, remaining()))
      });
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        throw new ApiError(504, "Grok video generation timed out. Please try again.");
      }
      throw new ApiError(502, "Could not connect to Grok video generation.");
    }
    if (!response.ok) {
      let detail = "";
      try { detail = (await response.text()).slice(0, 300); } catch {}
      console.error("xAI video API error:", response.status, detail);
      if (response.status === 429) throw new ApiError(429, "Grok video service is busy. Please try again shortly.");
      if (response.status === 401 || response.status === 403) throw new ApiError(502, "Grok rejected the server credentials. Check XAI_API_KEY in Vercel.");
      if (response.status >= 500) throw new ApiError(502, "Grok video service is temporarily unavailable.");
      throw new ApiError(400, "Grok could not process this video request. Please try again.");
    }
    try { return await response.json(); }
    catch { throw new ApiError(502, "Grok returned an invalid video response."); }
  };

  const serviceSlug = service.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "service";
  const generationBody = {
    model: "grok-imagine-video-1.5",
    prompt: campaignPrompt,
    duration: 10,
    aspect_ratio: "9:16",
    resolution: "480p",
    // Ask xAI to keep a hosted copy so the app never has to return the MP4
    // through Vercel's serverless response (which has a small payload limit).
    storage_options: {
      filename: `service-buddy-${serviceSlug}-${Date.now()}.mp4`,
      expires_after: 2592000,
      public_url: true
    }
  };
  // Keep backward compatibility for callers that still submit a source image,
  // while the new AI Suggestion Text to Video flow sends prompt-only requests.
  if (hasSourceImage) {
    generationBody.image = {
      url: `data:${image.mime};base64,${image.buffer.toString("base64")}`
    };
  }

  const started = await request(`${XAI_VIDEO_ENDPOINT}/generations`, {
    method: "POST",
    body: JSON.stringify(generationBody)
  });
  const requestId = started?.request_id;
  if (typeof requestId !== "string" || !requestId) {
    console.error("xAI video response missing request_id:", JSON.stringify(started).slice(0, 300));
    throw new ApiError(502, "Grok did not return a video request ID.");
  }

  let videoUrl = "";
  let hosted = false;
  let expiresAt = null;
  // Allow up to 100 seconds for asynchronous rendering. xAI stores the MP4
  // and returns a small public URL; the browser loads the video directly.
  while (Date.now() < deadline - 18000) {
    const waitMs = Math.min(4000, Math.max(500, remaining() - 18000));
    await new Promise(resolve => setTimeout(resolve, waitMs));
    const status = await request(
      `${XAI_VIDEO_ENDPOINT}/${encodeURIComponent(requestId)}`,
      { method: "GET" },
      10000
    );
    if (status?.status === "done") {
      const fileOutput = status?.video?.file_output || {};
      const publicUrl = fileOutput.public_url;
      const temporaryUrl = status?.video?.url;
      videoUrl = typeof publicUrl === "string" && publicUrl.startsWith("https://")
        ? publicUrl
        : (typeof temporaryUrl === "string" && temporaryUrl.startsWith("https://") ? temporaryUrl : "");
      hosted = Boolean(publicUrl && videoUrl === publicUrl);
      expiresAt = fileOutput.public_url_expires_at || fileOutput.expires_at || null;
      if (videoUrl) break;
      console.error("xAI video completed without a usable URL:", JSON.stringify(status?.video || {}).slice(0, 500));
      throw new ApiError(502, "Grok finished the video but did not return a usable video link.");
    }
    if (["failed", "expired"].includes(status?.status)) {
      console.error("xAI video generation ended:", status.status, status?.error || "");
      throw new ApiError(502, "Grok could not finish this video. Please try again.");
    }
  }
  if (!videoUrl) throw new ApiError(504, "Grok video generation is taking too long for this server request. Please try again.");

  // Return metadata only. Never download or proxy the MP4 through Vercel.
  return { videoUrl, hosted, expiresAt };
}

/* -------------------------------------------------------
   ASYNC VIDEO JOBS
   Start rendering quickly, then let the browser poll status.
   This keeps long Grok renders out of a single Vercel invocation.
------------------------------------------------------- */

async function startGrokVideo({ image = null, service, prompt, business = DEFAULT_BUSINESS }) {
  const apiKey = getXaiApiKey("Grok text-to-video");
  const hasSourceImage = Boolean(image?.mime && image?.buffer);
  const campaignPrompt = [
    `Create a polished, photorealistic 10-second vertical promotional video advertisement for ${business}, a local ${service} business in the Philippines.`,
    `Creative brief: ${prompt}`,
    "Animate the supplied branded opening frame into a coherent, premium local-business commercial. Preserve the supplied business logo, exact business name and service label; keep the branding clean, readable and visually consistent. Do not invent or alter logos, spelling, phone numbers or contact details.",
    "Show the service being performed with realistic tools and materials, a clear subject action, natural human motion and a satisfying finished result. Use a smooth camera push-in or gentle tracking move, with subtle close-up detail and a clean final reveal.",
    "Authentic Philippine environment, natural daylight, realistic faces and hands, professional commercial color grading, stable geometry, smooth motion, no flicker, no morphing, no abrupt cuts, no unsafe work.",
    "Do not add extra text, subtitles, captions, watermarks, fake badges or unrelated trades. Keep important content inside portrait-safe margins.",
    "Technical output: exactly 10 seconds, 24fps, 480p, vertical 9:16 portrait video."
  ].join(" ");

  const requestBody = {
    model: "grok-imagine-video-1.5",
    prompt: campaignPrompt,
    duration: 10,
    aspect_ratio: "9:16",
    resolution: "480p",
    storage_options: {
      filename: `service-buddy-${service.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "service"}-${Date.now()}.mp4`,
      expires_after: 2592000,
      public_url: true
    }
  };
  if (hasSourceImage) {
    requestBody.image = { url: `data:${image.mime};base64,${image.buffer.toString("base64")}` };
  }

  let response;
  try {
    response = await fetch(`${XAI_VIDEO_ENDPOINT}/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(14000)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Grok video job could not be started before the request timed out. Please retry.");
    }
    throw new ApiError(502, "Could not connect to Grok video generation.");
  }
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.text()).slice(0, 300); } catch {}
    console.error("xAI video start error:", response.status, detail);
    if (response.status === 429) throw new ApiError(429, "Grok video service is busy. Please try again shortly.");
    if (response.status === 401 || response.status === 403) throw new ApiError(502, "Grok rejected the server credentials. Check XAI_API_KEY and video-model access.");
    if (response.status === 402) throw new ApiError(402, "Grok API billing is not active. Check the xAI team billing.");
    throw new ApiError(response.status >= 500 ? 502 : 400, "Grok could not start this video. Please try again.");
  }
  let started;
  try { started = await response.json(); }
  catch { throw new ApiError(502, "Grok returned an invalid video job response."); }
  const requestId = started?.request_id;
  if (typeof requestId !== "string" || !requestId) {
    console.error("xAI video response missing request_id:", JSON.stringify(started).slice(0, 300));
    throw new ApiError(502, "Grok did not return a video request ID.");
  }
  return { requestId, status: "pending", duration: 10, aspectRatio: "9:16", resolution: "480p" };
}

async function getGrokVideoStatus({ requestId }) {
  const apiKey = getXaiApiKey("Grok video status");
  const id = requiredText(requestId, "Video request ID", 200);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new ApiError(400, "Invalid video request ID.");
  let response;
  try {
    response = await fetch(`${XAI_VIDEO_ENDPOINT}/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(9000)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Could not check video progress. Please retry the status check.");
    }
    throw new ApiError(502, "Could not connect to Grok video status.");
  }
  if (!response.ok) {
    let detail = "";
    try { detail = (await response.text()).slice(0, 250); } catch {}
    console.error("xAI video status error:", response.status, detail);
    if (response.status === 404) throw new ApiError(404, "Grok could not find this video job. Start a new video.");
    if (response.status === 429) throw new ApiError(429, "Grok status checks are busy. Please retry shortly.");
    throw new ApiError(response.status >= 500 ? 502 : 400, "Could not retrieve the Grok video status.");
  }
  let data;
  try { data = await response.json(); }
  catch { throw new ApiError(502, "Grok returned an invalid video status response."); }

  if (data?.status === "done") {
    const output = data?.video?.file_output || {};
    const publicUrl = output.public_url;
    const temporaryUrl = data?.video?.url;
    const videoUrl = typeof publicUrl === "string" && publicUrl.startsWith("https://")
      ? publicUrl
      : (typeof temporaryUrl === "string" && temporaryUrl.startsWith("https://") ? temporaryUrl : "");
    if (!videoUrl) throw new ApiError(502, "Grok finished the video but did not return a usable video link.");
    return {
      status: "done",
      videoUrl,
      hosted: Boolean(publicUrl && videoUrl === publicUrl),
      expiresAt: output.public_url_expires_at || output.expires_at || null
    };
  }
  if (["failed", "expired"].includes(data?.status)) {
    console.error("xAI video generation ended:", data.status, data?.error || "");
    return { status: data.status, error: "Grok could not finish this video. Please try a new prompt." };
  }
  return { status: "pending", providerStatus: String(data?.status || "processing") };
}

/* -------------------------------------------------------
   DEFAULT PROVIDERS
------------------------------------------------------- */

const defaultProviders = {
  caption: generateGrokCaption,
  poster: generateGrokPoster,
  video: generateGrokVideo,
  suggest: generateGrokSuggestions,
  videoStart: startGrokVideo,
  videoStatus: getGrokVideoStatus
};

/* -------------------------------------------------------
   MAIN MARKETING API HANDLER
------------------------------------------------------- */

export async function handleMarketingRequest(req, res, action, providers = defaultProviders) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Use POST" });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, { error: "Cross-site requests are not allowed." });
  }

  try {
    checkRateLimit(req, action);

    const body = await readJson(req);

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new ApiError(400, "Invalid request body.");
    }

    if (action === "video-status") {
      const requestId = requiredText(body.requestId, "Video request ID", 200);
      return sendJson(res, 200, await providers.videoStatus({ requestId }));
    }

    const service = requiredText(body.service, "Service name", 80);
    const business = getBusiness(body);

    /* AI SUGGESTIONS (falls back to local suggestions on failure) */

    if (action === "suggest" || action === "video-suggest") {
      try {
        const result = await providers.suggest({
          service,
          business,
          count: body.count,
          maxLen: body.maxLen,
          format: action === "video-suggest" || body.format === "video" ? "video" : "poster"
        });
        return sendJson(res, 200, result);
      } catch (error) {
        // Keep suggestions usable if Grok is unconfigured, rate-limited, or temporarily unavailable.
        console.error("Grok suggestions failed, using local fallback:", error?.message);

        return sendJson(res, 200, {
          suggestions: localSuggestionFallback(service, business, Math.min(clampCount(body.count), 4)),
          source: "local",
          warning: error?.message || "Grok AI suggestions failed. Check the xAI API key and Grok 4.7 access."
        });
      }
    }

    const prompt = requiredText(body.prompt, "Campaign prompt", MAX_PROMPT_LENGTH);

    /* CAPTION */

    if (action === "caption") {
      return sendJson(res, 200, await providers.caption({ service, prompt }));
    }

    /* POSTER (optional: style, format, textZone) */

    if (action === "poster") {
      return sendJson(
        res,
        200,
        await providers.poster({
          service,
          business,
          prompt,
          style: body.style,
          format: body.format,
          textZone: body.textZone,
          bakeText: body.bakeText === true
        })
      );
    }

    /* ASYNC VIDEO START */

    if (action === "video-start") {
      const image = body.imageDataUrl ? parseImageDataUrl(body.imageDataUrl) : null;
      const job = await providers.videoStart({ image, service, prompt, business });
      if (!job || typeof job.requestId !== "string") throw new ApiError(502, "Video provider did not return a valid job ID.");
      return sendJson(res, 202, job);
    }

    /* VIDEO */

    if (action === "video") {
      // imageDataUrl is optional: new text-to-video requests use Grok directly
      // from the selected AI suggestion or the user's own prompt.
      const image = body.imageDataUrl ? parseImageDataUrl(body.imageDataUrl) : null;
      const videoResult = await providers.video({ image, service, prompt, business });

      // Keep compatibility with any legacy/custom provider that still returns
      // a small MP4 buffer, but the Grok provider now returns a hosted URL.
      if (Buffer.isBuffer(videoResult)) {
        if (videoResult.length > MAX_VIDEO_BYTES) {
          throw new ApiError(502, "The generated video is too large for a direct response. Please try again.");
        }
        res.writeHead(200, {
          "Content-Type": "video/mp4",
          "Content-Length": String(videoResult.length),
          "Cache-Control": "no-store",
          "Content-Disposition": "inline; filename=service-buddy-video.mp4"
        });
        return res.end(videoResult);
      }

      const videoUrl = typeof videoResult?.videoUrl === "string" ? videoResult.videoUrl : "";
      if (!videoUrl.startsWith("https://")) {
        throw new ApiError(502, "Video provider did not return a valid hosted video URL.");
      }

      return sendJson(res, 200, {
        videoUrl,
        hosted: videoResult.hosted === true,
        expiresAt: videoResult.expiresAt || null
      });
    }

    return sendJson(res, 404, { error: "Marketing endpoint not found." });
  } catch (error) {
    const isApiError = error instanceof ApiError || Number.isInteger(error?.status);
    const status = isApiError ? error.status : 500;
    const message = isApiError ? error.message : "Request failed. Please try again.";

    console.error("Marketing error:", error);

    const headers = isApiError && error.retryAfter ? { "Retry-After": String(error.retryAfter) } : {};

    return sendJson(res, status, { error: message }, headers);
  }
}