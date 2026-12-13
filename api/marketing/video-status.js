import { handleMarketingRequest } from "../../lib/marketing.js";

// Each status check is a short independent request, avoiding a long serverless hold.
export const config = { maxDuration: 10 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "video-status");
}
