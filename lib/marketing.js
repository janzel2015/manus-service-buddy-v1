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
