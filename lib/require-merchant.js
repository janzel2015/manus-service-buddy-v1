function reject(res, status, error) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify({ error }));
  return false;
}

export async function requireMerchant(req, res) {
  if (req.method !== "POST") return true;
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  const anon = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || key;
  if (!url || !key) return reject(res, 503, "AI tools are not configured on the server.");
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return reject(res, 401, "Sign in as a merchant to use AI tools.");
  try {
    const auth = await fetch(url + "/auth/v1/user", {
      headers: { apikey: anon, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(10000)
    });
    if (!auth.ok) return reject(res, 401, "Your session expired. Please sign in again.");
    const user = await auth.json();
    const found = async (query) => {
      const r = await fetch(url + "/rest/v1/" + query, {
        headers: { apikey: key, Authorization: "Bearer " + key },
        signal: AbortSignal.timeout(10000)
      });
      return r.ok && (await r.json()).length > 0;
    };
    const id = encodeURIComponent(user.id);
    if (await found("merchants?select=id&limit=1&auth_user_id=eq." + id)) return true;
    if (await found("platform_admins?select=auth_user_id&limit=1&is_active=eq.true&auth_user_id=eq." + id)) return true;
    return reject(res, 403, "Link your merchant profile before using AI tools.");
  } catch (error) {
    console.error("Merchant check failed:", error.message);
    return reject(res, 503, "Could not verify your account. Please try again.");
  }
}
