import { requireMerchant } from "../../lib/require-merchant.js";
import { handleMarketingRequest } from "../../lib/marketing.js";

// Starting a Grok render should return quickly; the browser polls video-status.
export const config = { maxDuration: 20 };

export default async function handler(req, res) {
  if (!(await requireMerchant(req, res))) return;
  return handleMarketingRequest(req, res, "video-start");
}
