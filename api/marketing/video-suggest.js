import { requireMerchant } from "../../lib/require-merchant.js";
import { handleMarketingRequest } from "../../lib/marketing.js";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (!(await requireMerchant(req, res))) return;
  return handleMarketingRequest(req, res, "video-suggest");
}