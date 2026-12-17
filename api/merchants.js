const MAX_LIMIT = 100;

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(payload));
}

function getConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  if (!url || !key) return null;
  return { url, key };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Merchant directory is not configured on the server." });

  try {
    const params = new URL(req.url || "/", "http://localhost").searchParams;
    const search = (params.get("search") || "").trim().slice(0, 100);
    const city = (params.get("city") || "").trim().slice(0, 80);
    const service = (params.get("service") || "").trim().slice(0, 80);
    const limit = Math.min(Math.max(Number.parseInt(params.get("limit") || "30", 10) || 30, 1), MAX_LIMIT);

    const query = new URLSearchParams({
      select: "id,public_id,name,slug,description,email,phone,address,city,province,logo_url,cover_image_url,is_verified,category:service_categories(name,slug),services:merchant_services!inner(id,name,description,price,price_unit)",
      is_active: "eq.true",
      order: "name.asc",
      limit: String(limit)
    });
    if (search) query.set("or", `(name.ilike.*${search.replace(/[(),.*]/g, " ")}*,description.ilike.*${search.replace(/[(),.*]/g, " ")}*)`);
    if (city) query.set("city", `ilike.*${city.replace(/[(),.*]/g, " ")}*`);
    if (service) {
      query.set("services.name", `eq.${service}`);
      query.set("services.is_active", "eq.true");
    } else {
      query.set("select", "id,name,slug,description,email,phone,address,city,province,logo_url,cover_image_url,is_verified,category:service_categories(name,slug),services:merchant_services(id,name,description,price,price_unit)");
    }

    const response = await fetch(`${config.url}/rest/v1/merchants?${query}`, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      console.error("Supabase merchant query failed:", response.status, detail);
      return sendJson(res, 502, { error: "Could not load merchants." });
    }
    const merchants = await response.json();

    // Fetch gallery rows separately. The directory must remain available even
    // when a Supabase project has not exposed the merchant_gallery FK relation
    // to PostgREST yet (PGRST200).
    for (const merchant of merchants) merchant.gallery = [];
    const merchantIds = merchants.map((merchant) => merchant.id).filter(Boolean);
    if (merchantIds.length) {
      try {
        const galleryQuery = new URLSearchParams({
          select: "id,merchant_id,image_url,caption,sort_order",
          merchant_id: "in.(" + merchantIds.join(",") + ")",
          order: "sort_order.asc,created_at.asc"
        });
        const galleryResponse = await fetch(`${config.url}/rest/v1/merchant_gallery?${galleryQuery}`, {
          headers: {
            apikey: config.key,
            Authorization: `Bearer ${config.key}`,
            Accept: "application/json"
          },
          signal: AbortSignal.timeout(8000)
        });
        if (galleryResponse.ok) {
          const galleryRows = await galleryResponse.json();
          const galleriesByMerchant = new Map();
          for (const row of galleryRows) {
            if (!galleriesByMerchant.has(row.merchant_id)) galleriesByMerchant.set(row.merchant_id, []);
            galleriesByMerchant.get(row.merchant_id).push(row);
          }
          for (const merchant of merchants) {
            merchant.gallery = galleriesByMerchant.get(merchant.id) || [];
          }
        } else {
          console.warn("Merchant gallery query skipped:", galleryResponse.status, (await galleryResponse.text()).slice(0, 240));
        }
      } catch (galleryError) {
        console.warn("Merchant gallery query skipped:", galleryError.message || galleryError);
      }
    }

    return sendJson(res, 200, { merchants, count: merchants.length });
  } catch (error) {
    console.error("Merchant API error:", error);
    return sendJson(res, 500, { error: "Unexpected merchant directory error." });
  }
}
