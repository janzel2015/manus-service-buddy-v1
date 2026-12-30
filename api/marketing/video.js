import { requireMerchant } from "../../lib/require-merchant.js";
import { handleMarketingRequest } from "../../lib/marketing.js";

// Give xAI's asynchronous video renderer time to finish and return a small hosted-URL response.
export const config = { maxDuration: 110 };

export default async function handler(req, res) {
  if (!(await requireMerchant(req, res))) return;
  return handleMarketingRequest(req, res, "video");
}
