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
  const anonKey = process.env.SUPABASE_ANON_KEY || key;
  return url && key ? { url, key, anonKey } : null;
}

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function handleFavorites(req, res) {
  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Favorites service is not configured on the server." });

  try {
    const authorization = String(req.headers.authorization || "");
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!accessToken) return sendJson(res, 401, { error: "Please sign in to manage favorites." });

    const authResponse = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + accessToken, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!authResponse.ok) return sendJson(res, 401, { error: "Your session is invalid or expired. Please sign in again." });
    const user = await authResponse.json();

    const headers = {
      apikey: config.key,
      Authorization: "Bearer " + config.key,
      Accept: "application/json"
    };

    if (req.method === "GET") {
      const query = new URLSearchParams({
        select: "merchant_id,created_at,merchant:merchants(id,public_id,name,slug,description,phone,email,city,province,logo_url,is_verified,category:service_categories(name,slug))",
        customer_id: "eq." + user.id,
        order: "created_at.desc"
      });
      const r = await fetch(config.url + "/rest/v1/customer_favorites?" + query, {
        headers,
        signal: AbortSignal.timeout(12000)
      });
      if (!r.ok) {
        const r2 = await fetch(config.url + "/rest/v1/customer_favorites?customer_id=eq." + user.id + "&order=created_at.desc", {
          headers,
          signal: AbortSignal.timeout(12000)
        });
        if (!r2.ok) throw new Error("Could not load favorites");
        const rows = await r2.json();
        return sendJson(res, 200, { favorites: rows });
      }
      const rows = await r.json();
      const favorites = rows.map(row => ({
        id: row.merchant?.id || row.merchant_id,
        name: row.merchant?.name || "Service Provider",
        category: row.merchant?.category?.name || "Local Service",
        city: row.merchant?.city || "",
        province: row.merchant?.province || "",
        phone: row.merchant?.phone || "",
        email: row.merchant?.email || "",
        verified: !!row.merchant?.is_verified,
        publicId: row.merchant?.public_id || "",
        created_at: row.created_at
      }));
      return sendJson(res, 200, { favorites });
    }

    const body = req.body && typeof req.body === "object"
      ? req.body
      : JSON.parse(typeof req.body === "string" ? req.body : "{}");
    const merchantId = text(body.merchantId || new URL(req.url, "http://localhost").searchParams.get("merchantId"), 36);

    if (req.method === "POST") {
      if (!validUuid(merchantId)) return sendJson(res, 400, { error: "Invalid merchant ID." });
      const record = { customer_id: user.id, merchant_id: merchantId };
      const r = await fetch(config.url + "/rest/v1/customer_favorites", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(10000)
      });
      if (!r.ok) return sendJson(res, 502, { error: "Could not add favorite." });
      return sendJson(res, 201, { success: true, favorite: { merchantId } });
    }

    if (req.method === "DELETE") {
      if (!validUuid(merchantId)) return sendJson(res, 400, { error: "Invalid merchant ID." });
      const deleteParams = new URLSearchParams({
        customer_id: "eq." + user.id,
        merchant_id: "eq." + merchantId
      });
      const r = await fetch(config.url + "/rest/v1/customer_favorites?" + deleteParams, {
        method: "DELETE",
        headers,
        signal: AbortSignal.timeout(10000)
      });
      if (!r.ok) return sendJson(res, 502, { error: "Could not remove favorite." });
      return sendJson(res, 200, { success: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error("Favorites API error:", error);
    return sendJson(res, 500, { error: "Could not process favorites request." });
  }
}
