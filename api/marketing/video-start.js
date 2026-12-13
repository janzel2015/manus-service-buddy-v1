import { handleMarketingRequest } from "../../lib/marketing.js";

// Starting a Grok render should return quickly; the browser polls video-status.
export const config = { maxDuration: 20 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "video-start");
}
