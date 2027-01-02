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
  const config = getConfig();
  if (!config) return sendJson(res, 503, { error: "Booking service is not configured on the server." });

  try {
    const authorization = String(req.headers.authorization || "");
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!accessToken) return sendJson(res, 401, { error: "Please sign in to access bookings." });

    const authResponse = await fetch(config.url + "/auth/v1/user", {
      headers: { apikey: config.anonKey, Authorization: "Bearer " + accessToken, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!authResponse.ok) return sendJson(res, 401, { error: "Your session is invalid or expired. Please sign in again." });
    const authenticatedUser = await authResponse.json();

    // Check if user is linked to a merchant directory record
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
      console.error("Merchant account lookup failed:", merchantCheckResponse.status);
      return sendJson(res, 502, { error: "Could not verify your account permissions. Please try again." });
    }
    const linkedMerchantRows = await merchantCheckResponse.json();
    const isMerchant = linkedMerchantRows.length > 0;
    const accountRole = String(
      authenticatedUser?.user_metadata?.account_type ||
      authenticatedUser?.user_metadata?.role ||
      authenticatedUser?.app_metadata?.role ||
      ""
    ).toLowerCase();
    const merchantAccount = isMerchant || accountRole === "merchant";

    if (merchantAccount && !isMerchant) {
      return sendJson(res, 403, { error: "Your merchant profile is not linked yet. Save your merchant profile before managing bookings." });
    }

    if (req.method === "GET") {
      if (isMerchant) return listMerchantBookings(req, res, config, linkedMerchantRows[0].id);
      return listCustomerBookings(req, res, config, authenticatedUser);
    }

    const body = req.body && typeof req.body === "object"
      ? req.body
      : JSON.parse(typeof req.body === "string" && req.body.trim() ? req.body : "{}");

    if (req.method === "PATCH" || (req.method === "POST" && ["cancel", "update-status"].includes(body.action))) {
      return updateBookingStatus(req, res, config, authenticatedUser, isMerchant, linkedMerchantRows[0]?.id || null, body);
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST, PATCH");
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    if (isMerchant || String(authenticatedUser?.user_metadata?.account_type || "").toLowerCase() === "merchant") {
      return sendJson(res, 403, { error: "Merchant accounts cannot submit customer bookings. Please sign in with a customer account." });
    }

    const authProvider = String(authenticatedUser?.app_metadata?.provider || "").toLowerCase();
    const authProviders = Array.isArray(authenticatedUser?.app_metadata?.providers)
      ? authenticatedUser.app_metadata.providers.map((p) => String(p).toLowerCase())
      : [];
    if (authProvider !== "google" && !authProviders.includes("google")) {
      return sendJson(res, 403, { error: "Only signed-in customer accounts using Google can submit bookings." });
    }

    const merchantId = text(body.merchantId, 36);
    const serviceName = text(body.serviceName, 80);
    const customerName = text(body.customerName, 100);
    const customerPhone = text(body.customerPhone, 30);
    const customerEmail = text(body.customerEmail || authenticatedUser.email || "", 160);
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
      console.error("Booking service lookup failed:", serviceResponse.status);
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
      customer_email: customerEmail || authenticatedUser.email || null,
      customer_auth_user_id: authenticatedUser.id,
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
      console.error("Booking insert failed:", insertResponse.status);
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

async function listMerchantBookings(req, res, config, merchantId) {
  try {
    const r = await fetch(config.url + "/rest/v1/bookings?select=reference,service_name,customer_name,customer_phone,customer_email,preferred_date,preferred_time,notes,status,created_at,id&order=created_at.desc&limit=100&merchant_id=eq." + merchantId, {
      headers: { apikey: config.key, Authorization: "Bearer " + config.key, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) throw new Error("Database request failed: " + r.status);
    const bookings = await r.json();
    return sendJson(res, 200, { bookings });
  } catch (error) {
    console.error("Merchant booking list error:", error);
    return sendJson(res, 500, { error: "Could not load bookings." });
  }
}

async function listCustomerBookings(req, res, config, user) {
  try {
    const email = user.email || "";
    const ownerFilter = email
      ? "or=(customer_auth_user_id.eq." + encodeURIComponent(user.id) + ",and(customer_auth_user_id.is.null,customer_email.eq." + encodeURIComponent(email) + "))"
      : "customer_auth_user_id=eq." + encodeURIComponent(user.id);

    const r = await fetch(config.url + "/rest/v1/bookings?select=id,reference,service_name,customer_name,customer_phone,customer_email,preferred_date,preferred_time,notes,status,created_at,merchant_id,merchant:merchants(id,name,category,phone,logo_url,city,public_id)&" + ownerFilter + "&order=created_at.desc&limit=100", {
      headers: { apikey: config.key, Authorization: "Bearer " + config.key, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) {
      const r2 = await fetch(config.url + "/rest/v1/bookings?select=id,reference,service_name,customer_name,customer_phone,customer_email,preferred_date,preferred_time,notes,status,created_at,merchant_id&" + ownerFilter + "&order=created_at.desc&limit=100", {
        headers: { apikey: config.key, Authorization: "Bearer " + config.key, Accept: "application/json" },
        signal: AbortSignal.timeout(12000)
      });
      if (!r2.ok) throw new Error("Database request failed: " + r2.status);
      const bookings = await r2.json();
      return sendJson(res, 200, { bookings });
    }
    const bookings = await r.json();
    return sendJson(res, 200, { bookings });
  } catch (error) {
    console.error("Customer booking list error:", error);
    return sendJson(res, 500, { error: "Could not load your bookings." });
  }
}

async function updateBookingStatus(req, res, config, user, isMerchant, linkedMerchantId, body) {
  try {
    const bookingId = text(body.bookingId || body.id, 36);
    if (!validUuid(bookingId)) return sendJson(res, 400, { error: "Invalid booking ID." });

    const r = await fetch(config.url + "/rest/v1/bookings?select=id,customer_email,customer_auth_user_id,status,merchant_id&id=eq." + bookingId + "&limit=1", {
      headers: { apikey: config.key, Authorization: "Bearer " + config.key, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) return sendJson(res, 404, { error: "Booking not found." });
    const rows = await r.json();
    const booking = rows[0];
    if (!booking) return sendJson(res, 404, { error: "Booking not found." });

    const current = String(booking.status || "").toLowerCase();
    let next = "";
    if (isMerchant) {
      if (!linkedMerchantId || linkedMerchantId !== booking.merchant_id) {
        return sendJson(res, 403, { error: "You are not authorized to manage this booking." });
      }
      next = text(body.status, 20).toLowerCase();
      const allowed = {
        pending: ["confirmed", "declined", "cancelled"],
        confirmed: ["completed", "cancelled"]
      };
      if (!allowed[current]?.includes(next)) {
        return sendJson(res, 400, { error: "That booking status change is not allowed." });
      }
    } else {
      if (body.action !== "cancel" && text(body.status, 20).toLowerCase() !== "cancelled") {
        return sendJson(res, 403, { error: "Customers can only cancel their own bookings." });
      }
      const ownedByUser = booking.customer_auth_user_id
        ? booking.customer_auth_user_id === user.id
        : Boolean(user.email && booking.customer_email?.toLowerCase() === user.email.toLowerCase());
      if (!ownedByUser) {
        return sendJson(res, 403, { error: "You are not authorized to cancel this booking." });
      }
      if (!["pending", "confirmed"].includes(current)) {
        return sendJson(res, 400, { error: "Only pending or confirmed bookings can be cancelled." });
      }
      next = "cancelled";
    }

    const updateParams = new URLSearchParams({
      id: "eq." + bookingId,
      status: "eq." + current
    });
    if (isMerchant) {
      updateParams.set("merchant_id", "eq." + linkedMerchantId);
    } else if (booking.customer_auth_user_id) {
      updateParams.set("customer_auth_user_id", "eq." + user.id);
    } else {
      updateParams.set("customer_email", "eq." + (user.email || ""));
    }
    const updateRes = await fetch(config.url + "/rest/v1/bookings?" + updateParams, {
      method: "PATCH",
      headers: { apikey: config.key, Authorization: "Bearer " + config.key, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ status: next, updated_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(10000)
    });
    if (!updateRes.ok) return sendJson(res, 502, { error: "Could not update booking status." });
    const updated = await updateRes.json();
    if (!updated.length) return sendJson(res, 409, { error: "This booking was already updated. Refresh the booking list and try again." });
    return sendJson(res, 200, { booking: updated[0] });
  } catch (error) {
    console.error("Booking status update error:", error);
    return sendJson(res, 500, { error: "Could not update booking status." });
  }
}
