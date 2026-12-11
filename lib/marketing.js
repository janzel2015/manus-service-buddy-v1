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

const META_RESPONSES_ENDPOINT = "https://api.meta.ai/v1/responses";
const XAI_IMAGES_ENDPOINT = "https://api.x.ai/v1/images/generations";
const XAI_TEXT_ENDPOINT = "https://api.x.ai/v1/chat/completions";
const PROVIDER_TIMEOUT = 55000;

const TEXT_MODEL = "muse-spark-1.3";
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
const RATE_LIMITS = { suggest: 30, caption: 20, poster: 8, video: 3 };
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

/* -------------------------------------------------------
   META API CONFIGURATION
------------------------------------------------------- */

function getMetaApiKey() {
  return (process.env.MODEL_API_KEY || process.env.MODAL_API_KEY || "")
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

async function providerError(response, provider) {
  let details = "";
  let providerMessage = "";
  let providerCode = "";

  try {
    details = (await response.text())
      .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
      .slice(0, 500);
    const parsed = JSON.parse(details);
    providerMessage = String(parsed?.error?.message || parsed?.message || "").trim();
    providerCode = String(parsed?.error?.code || parsed?.error?.type || "").trim();
  } catch {
    // Keep provider details server-side if the response is not JSON.
  }

  console.error(`${provider} ${response.status}:`, details || "(no body)");

  const status = response.status;

  if (status === 402) {
    return new ApiError(402, "Meta AI billing verification failed. Resolve the billing issue in your Meta Model API account, then try again.");
  }
  if (status === 429) {
    return new ApiError(429, `${provider} is busy right now. Please try again shortly.`);
  }
  if (status === 401) {
    return new ApiError(502, "Meta AI rejected the API key. Check MODEL_API_KEY in Vercel and confirm the key is valid.");
  }
  if (status === 403) {
    return new ApiError(403, "Your Meta API key does not have permission to use this model or feature. Check model access in Meta Model API.");
  }
  if (status === 404) {
    return new ApiError(502, "The requested Meta AI model or endpoint was not found. Check Muse model availability.");
  }
  if (status >= 500) {
    return new ApiError(502, `${provider} is having problems. Please try again.`);
  }
  if (status === 400 && providerCode === "content_policy_violation") {
    return new ApiError(400, "Meta AI blocked this prompt under its content policy. Please revise the prompt and try again.");
  }
  if (status === 400 && providerMessage) {
    return new ApiError(400, `${provider} rejected the request: ${providerMessage.slice(0, 220)}`);
  }
  return new ApiError(400, `${provider} could not process this request. Please check the request and try again.`);
}

function getMetaFailureMessage(data) {
  const message =
    data?.error?.message || data?.message || data?.incomplete_details?.reason || "";
  return typeof message === "string" ? message.slice(0, 400) : "";
}

/* -------------------------------------------------------
   META RESPONSES API (shared by text and image)
------------------------------------------------------- */

async function postMeta(apiKey, body, label, timeoutMs = PROVIDER_TIMEOUT) {
  let response;

  try {
    response = await fetch(META_RESPONSES_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ApiError(504, `${label} timed out. Please try again.`);
    }
    throw new ApiError(502, `Could not connect to Meta AI for ${label.toLowerCase()}.`);
  }

  if (!response.ok) {
    throw await providerError(response, "Meta AI");
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, `Meta AI returned an invalid response for ${label.toLowerCase()}.`);
  }

  if (data?.status && data.status !== "completed") {
    console.error(`${label} status ${data.status}:`, getMetaFailureMessage(data));

    throw new ApiError(
      502,
      data.status === "incomplete"
        ? `${label} could not be completed. Please try again.`
        : `${label} failed. Please try again.`
    );
  }

  return data;
}

function extractMetaText(data) {
  if (typeof data?.output_text === "string") {
    return data.output_text.trim();
  }

  if (!Array.isArray(data?.output)) return "";

  const parts = [];

  for (const item of data.output) {
    if (item?.type !== "message" || !Array.isArray(item.content)) continue;

    for (const part of item.content) {
      if (part?.type === "output_text" && typeof part.text === "string") {
        parts.push(part.text);
      }
    }
  }

  return parts.join("\n").trim();
}

async function callMetaText({ apiKey, label, instructions, input, maxTokens = 4000, temperature = 0.7, timeoutMs }) {
  const data = await postMeta(
    apiKey,
    {
      model: TEXT_MODEL,
      instructions,
      input,
      // Muse Spark reasoning tokens share this budget with visible output.
      max_output_tokens: maxTokens,
      temperature
    },
    label,
    timeoutMs
  );

  return extractMetaText(data);
}

async function callXaiText({ instructions, input, timeoutMs = 18000, maxTokens = 1200, json = false }) {
  const apiKey = getXaiApiKey("Grok AI suggestions");
  let response;
  try {
    response = await fetch(XAI_TEXT_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "grok-4.7",
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: input }
        ],
        max_completion_tokens: maxTokens,
        temperature: 0.85,
        ...(json ? { response_format: { type: "json_object" } } : {})
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Grok text generation timed out. Please try again.");
    }
    throw new ApiError(502, "Could not connect to Grok text generation.");
  }

  if (!response.ok) {
    let detail = "";
    try { detail = (await response.text()).slice(0, 350); } catch {}
    console.error("xAI text API error:", response.status, detail);
    if (response.status === 402) {
      throw new ApiError(402, "Grok API billing is not active. Check billing for the xAI team that owns XAI_API_KEY.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(502, "Grok rejected the text API credentials. Check XAI_API_KEY and model access in Vercel/xAI.");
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
    const joined = content.map(part => part?.text || "").filter(Boolean).join("\n").trim();
    if (joined) return joined;
  }
  throw new ApiError(502, "Grok returned an empty text response.");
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

async function generateMetaCaption({ service, prompt }) {
  const apiKey = requireMetaApiKey("Caption generation");

  const text = await callMetaText({
    apiKey,
    label: "Caption generation",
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
    temperature: 0.75
  });

  if (!text) {
    throw new ApiError(502, "Meta returned an empty caption.");
  }

  return { caption: text };
}

/* -------------------------------------------------------
   POSTER ADS (ENHANCED)
   Each poster returns:
   - a background photo composed with a clear text zone
   - overlay ad copy (headline, subheadline, CTA, badge)
   - layout hints so the client can place the copy
------------------------------------------------------- */

const POSTER_SERVICE_SCENES = {
  "Carpenter": "a skilled carpenter measuring and crafting custom woodwork in a tidy workshop",
  "Plumber": "a professional plumber inspecting clean modern pipework beneath a sink",
  "Electrician": "a licensed electrician safely inspecting a neat electrical installation",
  "Barber": "a barber carefully giving a client a fresh haircut in a modern barbershop",
  "Massage Therapist": "a peaceful wellness treatment room prepared for a professional massage",
  "House Cleaning": "a cleaner refreshing a bright, spotless modern home",
  "Aircon Technician": "an air-conditioning technician servicing a wall-mounted indoor unit",
  "Painter": "a painter applying a smooth fresh coat of paint to an interior wall",
  "Appliance Repair": "a technician carefully repairing a household appliance at a clean workbench",
  "Gardening / Gardener": "a gardener maintaining a lush, beautifully landscaped home garden",
  "Nail Technician": "a nail technician providing a neat manicure in a clean beauty studio",
  "Makeup Artist": "a makeup artist applying a polished natural look in a professional studio",
  "Laundry Services": "fresh folded laundry and neatly arranged clean garments",
  "Motorcycle Mechanic": "a motorcycle mechanic inspecting a motorcycle in an organized repair shop",
  "Pest Control": "a pest-control professional inspecting a clean, protected home",
  "Roofer": "a roofing professional inspecting and installing durable roof materials",
  "Welder": "a skilled welder working at a professional, organized metal fabrication shop",
  "Mason / Concrete Worker": "a mason finishing a neat concrete and masonry project",
  "Tile Installer": "a tile installer precisely laying elegant floor tiles",
  "Glass and Aluminum Installer": "an installer fitting clean modern glass and aluminum frames",
  "Locksmith": "a locksmith working carefully with a modern door lock",
  "Furniture Maker": "a craftsperson building refined custom furniture in a woodshop",
  "Handyman": "a professional handyman completing a home maintenance task",
  "CCTV Installer": "a technician installing a modern security camera system",
  "Solar Panel Installer": "technicians installing solar panels on a residential rooftop",
  "Hair Stylist": "a hairstylist creating a polished hairstyle in a contemporary salon",
  "Facial / Skin Care Therapist": "a skincare therapist preparing a calm professional facial treatment",
  "Eyelash Technician": "an eyelash technician performing a precise lash treatment in a clean studio",
  "Eyebrow / Microblading Artist": "a brow artist carefully shaping and mapping eyebrows",
  "Personal Trainer": "a personal trainer coaching a client in a bright modern gym",
  "Yoga Instructor": "a yoga instructor guiding a calm session in a serene studio",
  "Home Caregiver": "a compassionate caregiver assisting an older adult at home",
  "Private Tutor": "a private tutor helping a student learn at a bright study desk",
  "Music Teacher": "a music teacher guiding a student during a piano lesson",
  "Language Tutor": "a language tutor teaching a student in a welcoming learning space",
  "Computer Technician": "a computer technician diagnosing a desktop computer at a clean repair bench",
  "Graphic Designer": "a graphic designer creating visual artwork at a modern workstation",
  "Video Editor": "a video editor working on a professional editing timeline at a workstation",
  "Photographer": "a photographer taking a portrait with professional camera equipment",
  "Virtual Assistant": "a virtual assistant organizing digital work at a tidy home office",
  "Private Driver": "a professional private driver beside a clean comfortable vehicle",
  "Delivery / Errand Service": "a delivery professional preparing a parcel for a customer",
  "Pet Groomer": "a pet groomer gently grooming a clean, happy dog",
  "Pet Sitter": "a caring pet sitter spending time with a relaxed pet at home",
  "Dog Trainer": "a dog trainer positively coaching a dog in a safe training area",
  "Event Planner": "an event planner arranging an elegant, organized celebration",
  "Caterer": "a caterer preparing an attractive spread of freshly prepared food",
  "Home Baker": "a home baker decorating fresh pastries in a clean kitchen",
  "Tailor / Dressmaker": "a tailor carefully sewing a garment at a professional sewing station",
  "Shoe and Bag Repair": "a craftsperson restoring leather shoes and bags at a repair bench"
};

const POSTER_STYLES = {
  modern:
    "clean modern aesthetic, bright natural daylight, crisp neutral palette with one confident accent color",
  warm:
    "warm and inviting atmosphere, golden-hour sunlight, natural wood and earth tones, cozy lived-in feel",
  luxury:
    "premium high-end look, soft directional lighting, rich deep tones, refined materials, editorial interior photography",
  bold:
    "high-contrast energetic look, saturated colors, dynamic low camera angle, punchy commercial feel",
  minimal:
    "minimalist composition, generous empty space, soft diffuse light, muted calm palette"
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
  return String(text || "").replace(/["“”]/g, "'").trim();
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
  "warm wood, cream and deep green accents",
  "clean white, light grey and navy blue accents",
  "terracotta, sand and olive tones",
  "charcoal, warm oak and brass accents",
  "soft pastel sky blue and warm beige",
  "rich teal, walnut brown and off-white"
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
    `a skilled Filipino local ${service} professional delivering excellent service to a customer in the Philippines`;

  const lines = [
    `Premium, high-conversion commercial advertising poster for a trusted Filipino small business offering ${service}, designed as a ${format.label}.`,
    `Main visual: ${scene}.`,
    `Campaign brief: ${/[.!?]$/.test(prompt) ? prompt : `${prompt}.`}`,
    "Authentic Philippines / Pinoy setting: believable Filipino adults with natural, varied Filipino features and realistic proportions; contemporary Philippine homes, shops, neighborhoods or work sites appropriate to this exact service. Use locally believable architecture, materials, climate, tools, workwear and everyday details.",
    "Show a real customer benefit and a clear service moment: confident Filipino professional at work, a satisfied Filipino customer, excellent finished result, clean workmanship and genuine human expressions. The service must be instantly understandable at a glance.",
    "Visual direction: premium Philippine brand campaign, polished editorial advertising photography, bold visual hierarchy, aspirational but approachable, warm and trustworthy, not generic international stock imagery.",
    `Shot: ${variation.shot}.`,
    `Style: ${POSTER_STYLES[styleKey]}. Lighting: ${variation.lighting}. Color palette: ${variation.palette}.`,
    `Composition: place the main subject in ${zone.subject}. Keep ${zone.space} calm, uncluttered and evenly toned so text reads with strong contrast there. Create a strong focal point, clean negative space and clear foreground/background separation.`,
    `Photography: full-frame commercial camera, ${variation.angle}, crisp professional detail, natural skin texture, accurate Filipino skin tones, realistic materials, premium retouching without plastic-looking faces.`,
    "Design for Facebook, Instagram and mobile viewing: striking at thumbnail size, uncluttered, balanced margins, strong contrast, professional color grading and a clear visual path from headline to offer to call-to-action.",
    "Make this a fresh, memorable, original composition rather than a template or typical stock photo. Keep the business and service as the hero."
  ];

  if (bakedCopy) {
    lines.push(
      `Render the exact headline prominently in large, perfectly legible, bold modern sans-serif typography: "${quoteSafe(bakedCopy.headline)}".`,
      `Add the supporting line exactly as written: "${quoteSafe(bakedCopy.subheadline)}".`,
      `Add a high-contrast, polished rounded CTA button with this exact wording: "${quoteSafe(bakedCopy.cta)}".`,
      ...(bakedCopy.badge ? [`Add a small premium offer/trust badge reading exactly: "${quoteSafe(bakedCopy.badge)}".`] : []),
      "Typography must be correctly spelled, crisp, aligned, balanced and readable on a phone. Use only the supplied copy. Do not invent prices, discounts, contact numbers, addresses, guarantees, credentials or extra text. No fake logos or watermarks."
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
      "Make the copy specific to the service and customer benefit, emotionally engaging but not exaggerated.",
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

async function generateGrokSuggestions({ service, business, count = 4, maxLen = 160 }) {
  const businessName = (business && String(business).trim()) || DEFAULT_BUSINESS;
  const numberOfSuggestions = clampCount(count);
  const maxLength = Math.min(Math.max(Number(maxLen) || 160, 60), 200);

  const text = await callXaiText({
    instructions: [
      "You are an award-winning Filipino digital marketing strategist for small and medium businesses in the Philippines.",
      "Create short, scroll-stopping campaign concepts that can be pasted directly into an AI poster generator.",
      "Return ONLY a valid JSON object with a key named suggestions containing an array of objects with label and prompt.",
      `Return exactly ${numberOfSuggestions} different suggestions. Each prompt must be no longer than ${maxLength} characters.`,
      "Every prompt must include the exact service name and exact business name.",
      "Use natural Filipino English or light Taglish where appropriate; avoid awkward translations and generic filler.",
      "Think like a local Pinoy customer: trust, sulit value, quality workmanship, convenience, family/home improvement, reliability and clear benefits.",
      "Make every idea visually specific: describe the Filipino customer or setting, service action, finished result, mood and advertising hook.",
      "Vary the creative angle across ideas: premium transformation, before-and-after result, trust/proof, seasonal or community relevance, and strong direct-response offer.",
      "Do not invent prices, discounts, phone numbers, addresses, guarantees, credentials or claims. No hashtags, emojis or markdown."
    ].join(" "),
    input: [
      `Business: ${businessName}`,
      `Exact service: ${service}`,
      "Audience: Filipino customers in the Philippines.",
      `Generate ${numberOfSuggestions} distinct, high-impact Pinoy advertising poster prompts.`,
      `Every prompt must mention "${service}" and "${businessName}".`
    ].join("\n"),
    maxTokens: 1100,
    json: true
  });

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
    let result = text;
    if (!result.toLowerCase().includes(service.toLowerCase())) {
      result = `${service}: ${result}`;
    }
    if (!result.toLowerCase().includes(business.toLowerCase())) {
      result = `${business} — ${result}`;
    }
    return result;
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

    prompt = ensureNames(prompt).slice(0, maxLength);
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
      prompt: prompt.slice(0, maxLength)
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

async function generateGrokVideo({ image, service, prompt, business = DEFAULT_BUSINESS }) {
  const apiKey = getXaiApiKey("Grok poster-to-video");

  // Reuse the exact Grok poster. Never regenerate or redraw it for video.
  const posterImage = `data:${image.mime};base64,${image.buffer.toString("base64")}`;
  const campaignPrompt = [
    `Animate this exact poster ad generated by Grok for ${business}, a local ${service} business.`,
    `Campaign: ${prompt}`,
    "Image-to-video: use ONLY the supplied Grok poster as the source. Preserve the exact poster composition, people, tools, materials, colors, headline, subheadline, CTA button, badge, and all text spelling. Do not redraw, redesign, replace, or add any text, numbers, prices, phone numbers, logos, or watermarks.",
    "Motion (exactly 10 seconds): 0-3s: Very slow, smooth push-in on the poster, subtle parallax, gentle light sweep across the text zone. 3-6s: Slow lateral drift, subject stays sharp, background gains soft natural motion only — light dust, leaves, steam, or workshop ambience appropriate to this exact service, never distracting. 6-10s: Slow pull-back to the full original poster composition and hold steady on the final frame with the CTA clearly readable.",
    "Style: Clean commercial local-service ad, bright natural daylight, realistic materials, sharp focus, accurate colors, photorealistic, not cartoon, not CGI.",
    "Mood: Friendly, trustworthy, professional, easy to book.",
    "Avoid: distorted hands or faces, morphing text, flickering, fast cuts, zoom blur, new people, unrelated trades, incorrect tools, unsafe work practices, fictional certifications, cluttered backgrounds.",
    "Technical: exactly 10 seconds duration, 24fps, 480p output, vertical 9:16 portrait framing. Preserve the source poster's full composition without cropping."
  ].join(" ");

  // Vercel's current video route is limited to 60 seconds. Keep a safety
  // margin for downloading the finished MP4 after xAI completes generation.
  const deadline = Date.now() + 47000;
  const remaining = () => Math.max(1000, deadline - Date.now());
  const request = async (url, options = {}) => {
    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...options.headers
        },
        signal: AbortSignal.timeout(Math.min(15000, remaining()))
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
    try {
      return await response.json();
    } catch {
      throw new ApiError(502, "Grok returned an invalid video response.");
    }
  };

  const started = await request(`${XAI_VIDEO_ENDPOINT}/generations`, {
    method: "POST",
    body: JSON.stringify({
      model: "grok-imagine-video-1.5",
      prompt: campaignPrompt,
      image: { url: posterImage },
      duration: 10,
      aspect_ratio: "9:16",
      resolution: "480p"
    })
  });

  const requestId = started?.request_id;
  if (typeof requestId !== "string" || !requestId) {
    console.error("xAI video response missing request_id:", JSON.stringify(started).slice(0, 300));
    throw new ApiError(502, "Grok did not return a video request ID.");
  }

  let videoUrl = "";
  while (Date.now() < deadline - 12000) {
    await new Promise(resolve => setTimeout(resolve, Math.min(4000, remaining())));
    const status = await request(`${XAI_VIDEO_ENDPOINT}/${encodeURIComponent(requestId)}`, { method: "GET" });
    if (status?.status === "done" && typeof status?.video?.url === "string") {
      videoUrl = status.video.url;
      break;
    }
    if (["failed", "expired"].includes(status?.status)) {
      console.error("xAI video generation ended:", status.status, status?.error || "");
      throw new ApiError(502, "Grok could not finish this video. Please try again.");
    }
  }

  if (!videoUrl) {
    throw new ApiError(504, "Grok video generation is taking too long for this server request. Please try again.");
  }

  let videoResponse;
  try {
    videoResponse = await fetch(videoUrl, { signal: AbortSignal.timeout(Math.min(10000, remaining())) });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new ApiError(504, "Downloading the generated video timed out. Please try again.");
    }
    throw new ApiError(502, "Could not download the generated Grok video.");
  }
  if (!videoResponse.ok) throw new ApiError(502, "Could not download the generated Grok video.");

  const video = Buffer.from(await videoResponse.arrayBuffer());
  if (!video.length) throw new ApiError(502, "Grok returned an empty video.");
  if (video.length > MAX_VIDEO_BYTES) {
    throw new ApiError(502, "The generated video is too large to return. Please try a shorter or simpler prompt.");
  }
  return video;
}

/* -------------------------------------------------------
   DEFAULT PROVIDERS
------------------------------------------------------- */

const defaultProviders = {
  caption: generateMetaCaption,
  poster: generateGrokPoster,
  video: generateGrokVideo,
  suggest: generateGrokSuggestions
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

    const service = requiredText(body.service, "Service name", 80);
    const business = getBusiness(body);

    /* AI SUGGESTIONS (falls back to local suggestions on failure) */

    if (action === "suggest") {
      try {
        const result = await providers.suggest({
          service,
          business,
          count: body.count,
          maxLen: body.maxLen
        });
        return sendJson(res, 200, result);
      } catch (error) {
        // Keep suggestions usable if Grok is unconfigured, rate-limited, or temporarily unavailable.
        console.error("Grok suggestions failed, using local fallback:", error?.message);

        return sendJson(res, 200, {
          suggestions: localSuggestionFallback(service, business, Math.min(clampCount(body.count), 4)),
          source: "local"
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

    /* VIDEO */

    if (action === "video") {
      const image = parseImageDataUrl(body.imageDataUrl);
      const video = await providers.video({ image, service, prompt, business });

      if (!Buffer.isBuffer(video)) {
        throw new ApiError(502, "Video provider did not return a valid MP4 buffer.");
      }

      if (video.length > MAX_VIDEO_BYTES) {
        throw new ApiError(
          502,
          "The generated video is too large to return. Please try a shorter or simpler prompt."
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