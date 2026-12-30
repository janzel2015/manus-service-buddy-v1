const MAX_NOTES = 1000;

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

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default async function handler(req, res) {
  if (req.method === "GET") return listMerchantBookings(req, res);
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Booking service is not configured on the server." });

  try {
    const authorization = String(req.headers.authorization || "");
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!accessToken) return sendJson(res, 401, { error: "Please sign in with Google before sending a booking request." });
    const authResponse = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + accessToken, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!authResponse.ok) return sendJson(res, 401, { error: "Your customer session is invalid or expired. Please sign in again." });
    const authenticatedUser = await authResponse.json();
    const accountType = String(
      authenticatedUser?.user_metadata?.account_type ||
      authenticatedUser?.user_metadata?.role ||
      authenticatedUser?.app_metadata?.role ||
      ""
    ).trim().toLowerCase();
    if (accountType === "merchant") {
      return sendJson(res, 403, { error: "Merchant accounts cannot submit customer bookings. Please sign in with a customer account." });
    }

    // Customer sign-in is Google-only. Do not treat an arbitrary valid
    // Supabase session (including one with missing role metadata) as a customer.
    const authProviders = Array.isArray(authenticatedUser?.app_metadata?.providers)
      ? authenticatedUser.app_metadata.providers.map((provider) => String(provider).toLowerCase())
      : [];
    const authProvider = String(authenticatedUser?.app_metadata?.provider || "").toLowerCase();
    if (authProvider !== "google" && !authProviders.includes("google")) {
      return sendJson(res, 403, { error: "Only signed-in customer accounts using Google can submit bookings." });
    }

    // Also reject any user already linked to a merchant directory record,
    // even if their Auth metadata or provider information is incomplete.
    const merchantCheckParams = new URLSearchParams({
      select: "id",
      auth_user_id: "eq." + authenticatedUser.id,
      limit: "1"
    });
    const merchantCheckResponse = await fetch(config.url + "/rest/v1/merchants?" + merchantCheckParams, {
      headers: {
        apikey: config.key,
        Authorization: "Bearer " + config.key,
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!merchantCheckResponse.ok) {
      console.error("Booking merchant-role lookup failed:", merchantCheckResponse.status);
      return sendJson(res, 503, { error: "We could not verify your customer account. Please try again later." });
    }
    const linkedMerchantRows = await merchantCheckResponse.json();
    if (linkedMerchantRows.length) {
      return sendJson(res, 403, { error: "Merchant accounts cannot submit customer bookings. Please sign in with a customer account." });
    }

    const body = req.body && typeof req.body === "object"
      ? req.body
      : JSON.parse(typeof req.body === "string" ? req.body : "{}");

    const merchantId = text(body.merchantId, 36);
    const serviceName = text(body.serviceName, 80);
    const customerName = text(body.customerName, 100);
    const customerPhone = text(body.customerPhone, 30);
    const customerEmail = text(body.customerEmail, 160);
    const preferredDate = text(body.preferredDate, 10);
    const preferredTime = text(body.preferredTime, 5);
    const notes = text(body.notes, MAX_NOTES);

    if (!validUuid(merchantId)) return sendJson(res, 400, { error: "Invalid merchant." });
    if (!serviceName || !customerName || !customerPhone || !preferredDate || !preferredTime) {
      return sendJson(res, 400, { error: "Please complete all required booking fields." });
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return sendJson(res, 400, { error: "Enter a valid email address." });
    }
    if (!validDate(preferredDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(preferredTime)) {
      return sendJson(res, 400, { error: "Choose a valid preferred date and time." });
    }
    // Booking dates/times are entered in Philippine local time (UTC+8).
    const nowPhilippines = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const currentPhilippinesMinute = nowPhilippines.toISOString().slice(0, 16);
    if (preferredDate + "T" + preferredTime < currentPhilippinesMinute) {
      return sendJson(res, 400, { error: "Please choose a future date and time." });
    }

    const headers = {
      apikey: config.key,
      Authorization: "Bearer " + config.key,
      Accept: "application/json"
    };
    const serviceParams = new URLSearchParams({
      select: "id,name,merchant:merchants!inner(id,name,is_active)",
      merchant_id: "eq." + merchantId,
      name: "eq." + serviceName,
      is_active: "eq.true",
      "merchant.is_active": "eq.true",
      limit: "1"
    });
    const serviceResponse = await fetch(config.url + "/rest/v1/merchant_services?" + serviceParams, {
      headers,
      signal: AbortSignal.timeout(12000)
    });
    if (!serviceResponse.ok) {
      console.error("Booking service lookup failed:", serviceResponse.status, (await serviceResponse.text()).slice(0, 300));
      return sendJson(res, 502, { error: "Could not verify this merchant service." });
    }
    const services = await serviceResponse.json();
    if (!services.length) return sendJson(res, 404, { error: "This service is no longer available from this merchant." });

    const reference = "SB-" + globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const record = {
      reference,
      merchant_id: merchantId,
      merchant_service_id: services[0].id,
      service_name: services[0].name,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || null,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      notes: notes || null,
      status: "pending"
    };
    const insertResponse = await fetch(config.url + "/rest/v1/bookings", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(12000)
    });
    if (!insertResponse.ok) {
      console.error("Booking insert failed:", insertResponse.status, (await insertResponse.text()).slice(0, 300));
      return sendJson(res, 502, { error: "Could not save your booking. Please try again." });
    }
    const inserted = await insertResponse.json();
    return sendJson(res, 201, {
      booking: {
        id: inserted[0]?.id,
        reference,
        status: "pending",
        merchantName: services[0].merchant?.name || "",
        serviceName: services[0].name
      }
    });
  } catch (error) {
    console.error("Booking API error:", error);
    return sendJson(res, 400, { error: "Invalid booking request. Please check your details and try again." });
  }
}

async function listMerchantBookings(req, res) {
  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Booking service is not configured on the server." });
  try {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!token) return sendJson(res, 401, { error: "Sign in to see your bookings." });
    const auth = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(10000)
    });
    if (!auth.ok) return sendJson(res, 401, { error: "Your session expired. Please sign in again." });
    const user = await auth.json();
    const get = async (query) => {
      const r = await fetch(config.url + "/rest/v1/" + query, {
        headers: { apikey: config.key, Authorization: "Bearer " + config.key },
        signal: AbortSignal.timeout(12000)
      });
      if (!r.ok) throw new Error("Database request failed: " + r.status);
      return r.json();
    };
    const merchants = await get("merchants?select=id&limit=1&auth_user_id=eq." + encodeURIComponent(user.id));
    if (!merchants.length) return sendJson(res, 403, { error: "No merchant profile is linked to this account." });
    const bookings = await get("bookings?select=reference,service_name,customer_name,customer_phone,customer_email,preferred_date,preferred_time,notes,status,created_at&order=created_at.desc&limit=100&merchant_id=eq." + merchants[0].id);
    return sendJson(res, 200, { bookings });
  } catch (error) {
    console.error("Booking list error:", error);
    return sendJson(res, 500, { error: "Could not load bookings." });
  }
}
