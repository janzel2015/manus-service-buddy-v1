function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(payload));
}
function getConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  return url && serviceKey && anonKey ? { url, serviceKey, anonKey } : null;
}
async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  return new Promise(resolve => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; });
    req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
    req.on("error", () => resolve({}));
  });
}
async function rest(config, path, options = {}) {
  const response = await fetch(config.url + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: config.serviceKey, Authorization: "Bearer " + config.serviceKey, Accept: "application/json", ...(options.headers || {}) },
    signal: AbortSignal.timeout(12000)
  });
  const raw = await response.text();
  if (!response.ok) throw new Error("Merchant database request failed (" + response.status + "): " + raw.slice(0, 240));
  return raw ? JSON.parse(raw) : [];
}
export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return sendJson(res, 405, { error: "Method not allowed" }); }
  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Merchant profile service is not configured." });
  try {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!token) return sendJson(res, 401, { error: "Sign in to manage your merchant profile." });
    const authResponse = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!authResponse.ok) return sendJson(res, 401, { error: "Your session expired. Please sign in again." });
    const user = await authResponse.json();
    const role = String(user.user_metadata?.account_type || user.user_metadata?.role || user.app_metadata?.role || "").toLowerCase();
    if (role !== "merchant") return sendJson(res, 403, { error: "A merchant account is required." });
    const body = await readBody(req);
    let rows = await rest(config, "merchants?select=id,name,auth_user_id,is_active&auth_user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
    let merchant = rows[0] || null;
    if (!merchant && user.email) {
      rows = await rest(config, "merchants?select=id,name,auth_user_id,is_active&email=ilike." + encodeURIComponent(user.email) + "&auth_user_id=is.null&limit=1");
      merchant = rows[0] || null;
    }
    if (body.action === "profile") {
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
      const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
      const avatarUrl = typeof body.avatarUrl === "string" ? body.avatarUrl.trim().slice(0, 2000) : "";
      if (!name || !email) return sendJson(res, 400, { error: "Business name and email are required." });
      const values = { auth_user_id: user.id, name, phone, email, logo_url: avatarUrl || null };
      if (merchant) {
        const updated = await rest(config, "merchants?id=eq." + merchant.id, {
          method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(values)
        });
        merchant = updated[0] || { ...merchant, ...values };
      } else {
        const slugBase = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "merchant";
        const inserted = await rest(config, "merchants", {
          method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=representation" },
          body: JSON.stringify({ ...values, slug: slugBase + "-" + user.id.slice(0, 8), city: "Not set", province: "Philippines", is_active: false })
        });
        merchant = inserted[0] || null;
      }
      if (!merchant?.id) throw new Error("Supabase did not return the merchant directory record.");
      return sendJson(res, 200, { merchant, pendingDirectorySetup: !merchant.is_active });
    }
    if (body.action === "services") {
      if (!merchant?.id) return sendJson(res, 409, { error: "Save your merchant profile before saving services." });
      if (!Array.isArray(body.services) || body.services.length > 40) return sendJson(res, 400, { error: "Invalid service selection." });
      const services = [...new Set(body.services.map(value => typeof value === "string" ? value.trim().slice(0, 80) : "").filter(Boolean))];
      if (services.length) {
        await rest(config, "merchant_services?on_conflict=merchant_id,name", {
          method: "POST",
          headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(services.map(name => ({ merchant_id: merchant.id, name, is_active: true })))
        });
        const keep = services.map(name => '"' + name.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"').join(",");
        await rest(config, "merchant_services?merchant_id=eq." + merchant.id + "&name=not.in.(" + encodeURIComponent(keep) + ")", {
          method: "DELETE", headers: { Prefer: "return=minimal" }
        });
      } else {
        await rest(config, "merchant_services?merchant_id=eq." + merchant.id, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      }
      return sendJson(res, 200, { merchantId: merchant.id, saved: services.length });
    }
    return sendJson(res, 400, { error: "Unknown merchant profile action." });
  } catch (error) {
    console.error("Merchant profile API error:", error);
    return sendJson(res, 500, { error: error.message || "Could not update merchant profile." });
  }
}
