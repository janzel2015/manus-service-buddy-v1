import { handleMarketingRequest } from "../../lib/marketing.js";

export const config = { maxDuration: 60 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "video-suggest");
}