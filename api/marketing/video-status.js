import { requireMerchant } from "../../lib/require-merchant.js";
import { handleMarketingRequest } from "../../lib/marketing.js";

// Each status check is a short independent request, avoiding a long serverless hold.
export const config = { maxDuration: 10 };

export default async function handler(req, res) {
  if (!(await requireMerchant(req, res))) return;
  return handleMarketingRequest(req, res, "video-status");
}
