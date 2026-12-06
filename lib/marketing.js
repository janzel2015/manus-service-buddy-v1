import { InferenceClient } from "@huggingface/inference";


const MAX_JSON_BYTES = Math.floor(4.4 * 1024 * 1024);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_PROMPT_LENGTH = 2400;

const META_RESPONSES_ENDPOINT = "https://api.meta.ai/v1/responses";
const META_IMAGE_ENDPOINT = "https://api.meta.ai/v1/images/generations";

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
