import { handleMarketingRequest } from "../../lib/marketing.js";

// Give xAI's asynchronous video renderer enough time to finish and return the MP4.
export const config = { maxDuration: 110 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "video");
}
