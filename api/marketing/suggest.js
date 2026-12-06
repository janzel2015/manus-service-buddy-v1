import { handleMarketingRequest } from "../../lib/marketing.js";

export const config = { maxDuration: 30 };

export default function handler(req, res) {
  return handleMarketingRequest(req, res, "suggest");
}
