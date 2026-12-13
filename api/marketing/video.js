import { handleMarketingRequest } from "../../lib/marketing.js";

// Give xAI's asynchronous video renderer time to finish and return a small hosted-URL response.
export const config = { maxDuration: 110 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "video");
}
