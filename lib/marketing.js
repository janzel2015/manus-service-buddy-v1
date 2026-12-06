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
