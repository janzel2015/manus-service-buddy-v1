import { signMerchantGalleryRows } from "../lib/merchant-gallery-storage.js";
const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
function send(res, status, data) { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...noStore }); res.end(JSON.stringify(data)); }
function config() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
  const anon = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return url && key && anon ? { url, key, anon } : null;
}
async function rest(cfg, path, options = {}) {
  const response = await fetch(cfg.url + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: cfg.key, Authorization: "Bearer " + cfg.key, Accept: "application/json", ...(options.headers || {}) },
    signal: AbortSignal.timeout(12000)
  });
  const body = await response.text();
  let data = null; try { data = body ? JSON.parse(body) : null; } catch { data = body; }
  if (!response.ok) throw Object.assign(new Error(data?.message || data?.hint || "Supabase request failed"), { status: response.status, details: data });
  return { data, headers: response.headers };
}
async function count(cfg, table) {
  try { const r = await rest(cfg, table + "?select=id", { method: "HEAD", headers: { Prefer: "count=exact" } }); return Number((r.headers.get("content-range") || "").split("/")[1]) || 0; }
  catch { return null; }
}
async function requireAdmin(req, cfg) {
  const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw Object.assign(new Error("Sign in to continue."), { status: 401 });
  const auth = await fetch(cfg.url + "/auth/v1/user", { headers: { apikey: cfg.anon, Authorization: "Bearer " + token }, signal: AbortSignal.timeout(10000) });
  if (!auth.ok) throw Object.assign(new Error("Your session is invalid or expired. Sign in again."), { status: 401 });
  const user = await auth.json();
  const membership = await rest(cfg, "platform_admins?select=auth_user_id,role,is_active,display_name,permissions&auth_user_id=eq." + encodeURIComponent(user.id) + "&is_active=eq.true&limit=1");
  if (!membership.data?.length) throw Object.assign(new Error("This account is not authorized to access the Super Admin dashboard."), { status: 403 });
  return { user, admin: membership.data[0] };
}
function hasAreaPermission(admin, area) {
  const role = String(admin?.role || "").toLowerCase();
  if (role === "super_admin") return true;
  if (!["admin", "moderator", "support"].includes(role)) return false;
  const permissions = admin?.permissions && typeof admin.permissions === "object" ? admin.permissions : {};
  if (permissions.all === true) return true;
  const aliases = {
    merchants: ["merchants", "merchant_management", "merchant_status", "manage_merchants"],
    bookings: ["bookings", "booking_management", "booking_status", "manage_bookings"],
    customers: ["customers", "customer_management", "manage_customers"],
    categories: ["categories", "service_categories", "view_categories"]
  };
  const keys = aliases[area] || [area];
  return keys.some((key) => permissions[key] === true ||
    permissions["view_" + key] === true ||
    permissions["read_" + key] === true ||
    permissions[key + "_view"] === true ||
    permissions[key + "_read"] === true);
}
function canManage(admin, area) {
  const role = String(admin?.role || "").toLowerCase();
  if (role === "super_admin") return true;
  if (!["admin", "moderator"].includes(role)) return false;
  const permissions = admin?.permissions && typeof admin.permissions === "object" ? admin.permissions : {};
  if (permissions.all === true) return true;
  // Read access (for example, permissions.merchants === true) must never
  // grant mutation rights. Only explicit management/status permissions do.
  const keys = area === "merchants"
    ? ["merchant_management", "merchant_status", "manage_merchants"]
    : ["booking_management", "booking_status", "manage_bookings"];
  return keys.some((key) => permissions[key] === true);
}
async function audit(cfg, actor, action, targetType, targetId, details = {}) {
  try {
    await rest(cfg, "platform_admin_audit_logs", { method: "POST", headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ actor_user_id: actor, action, target_type: targetType, target_id: targetId || null, details }) });
    return true;
  } catch (error) { console.error("Admin audit write failed:", error.message); return false; }
}
export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return send(res, 405, { error: "Method not allowed" }); }
  const cfg = config();
  if (!cfg) return send(res, 503, { error: "Super Admin is not configured. Set the Supabase URL, anon key, and service-role key in Vercel environment variables." });
  try {
    const { user, admin } = await requireAdmin(req, cfg);
    if (req.method === "GET") {
      const url = new URL(req.url, "https://service-buddy.invalid");
      const section = url.searchParams.get("section") || "overview";
      if (section === "overview") {
        const [merchants, bookings, services, gallery] = await Promise.all([
          count(cfg, "merchants"), count(cfg, "bookings"), count(cfg, "merchant_services"), count(cfg, "merchant_ai_gallery")
        ]);
        // Pending count is optional: older merchant schemas may not have is_active yet.
        // Do not block the entire dashboard when this optional metric is unavailable.
        let pendingMerchants = null;
        try {
          const pending = await rest(cfg, "merchants?select=id&is_active=eq.false");
          pendingMerchants = pending.data?.length ?? null;
        } catch (error) {
          console.warn("Super Admin pending merchant count unavailable:", error.message);
        }
        return send(res, 200, { admin, overview: { merchants, bookings, services, gallery, pendingMerchants } });
      }
      if (section === "categories") {
        if (!hasAreaPermission(admin, "categories")) return send(res, 403, { error: "Your administrator role does not have permission to view service categories." });
        const result = await rest(cfg, "service_categories?select=id,name,slug,description,created_at&order=name.asc&limit=500");
        return send(res, 200, { admin, items: result.data || [] });
      }
      if (section === "gallery") {
        if (String(admin.role || "").toLowerCase() !== "super_admin") return send(res, 403, { error: "Only a Super Admin can review gallery images." });
        const result = await rest(cfg, "merchant_gallery?select=id,merchant_id,image_url,caption,sort_order,is_approved,moderation_note,reviewed_at,created_at,merchant:merchants(name,city,province)&order=created_at.desc&limit=300");
        const items = await signMerchantGalleryRows(cfg, result.data || []);
        return send(res, 200, { admin, items });
      }
      if (section === "merchants") {
        if (!hasAreaPermission(admin, "merchants")) return send(res, 403, { error: "Your administrator role does not have permission to view merchant records." });
        const result = await rest(cfg, "merchants?select=id,name,email,phone,city,province,is_active,is_verified,created_at&order=created_at.desc&limit=200");
        return send(res, 200, { admin, items: result.data || [] });
      }
      if (section === "bookings") {
        if (!hasAreaPermission(admin, "bookings")) return send(res, 403, { error: "Your administrator role does not have permission to view booking records." });
        const result = await rest(cfg, "bookings?select=*&order=created_at.desc&limit=200");
        return send(res, 200, { admin, items: result.data || [] });
      }
      if (section === "audit") {
        if (String(admin.role || "").toLowerCase() !== "super_admin") return send(res, 403, { error: "Only a Super Admin can view audit logs." });
        const result = await rest(cfg, "platform_admin_audit_logs?select=id,actor_user_id,action,target_type,target_id,details,created_at&order=created_at.desc&limit=200");
        return send(res, 200, { admin, items: result.data || [] });
      }
      if (section === "admins") {
        if (String(admin.role || "").toLowerCase() !== "super_admin") {
          return send(res, 403, { error: "Only a Super Admin can view administrator memberships." });
        }
        const result = await rest(cfg, "platform_admins?select=auth_user_id,role,is_active,display_name,permissions&order=role.asc&limit=200");
        return send(res, 200, { admin, items: result.data || [] });
      }
      if (section === "customers") {
        if (!hasAreaPermission(admin, "customers")) return send(res, 403, { error: "Your administrator role does not have permission to view customer accounts." });
        const response = await fetch(cfg.url + "/auth/v1/admin/users?page=1&per_page=200", { headers: { apikey: cfg.key, Authorization: "Bearer " + cfg.key }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error("Could not load customer accounts from Supabase Auth.");
        const data = await response.json();
        const users = (data.users || []).filter(u => {
          const role = String(u.user_metadata?.account_type || u.user_metadata?.role || u.app_metadata?.role || "").toLowerCase();
          return role !== "merchant";
        }).map(u => ({ id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at, banned_until: u.banned_until, provider: u.app_metadata?.provider || "" }));
        return send(res, 200, { admin, items: users });
      }
      return send(res, 400, { error: "Unknown dashboard section." });
    }
    const body = typeof req.body === "object" && req.body ? req.body : JSON.parse(typeof req.body === "string" ? req.body : "{}");
    const action = String(body.action || "");
    if (action === "gallery-moderation") {
      if (String(admin.role || "").toLowerCase() !== "super_admin") return send(res, 403, { error: "Only a Super Admin can moderate gallery images." });
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: "Invalid gallery image ID." });
      if (typeof body.is_approved !== "boolean") return send(res, 400, { error: "Choose approve or reject." });
      const note = typeof body.moderation_note === "string" ? body.moderation_note.trim().slice(0, 300) : "";
      const patch = { is_approved: body.is_approved, moderation_note: note || null, reviewed_by: user.id, reviewed_at: new Date().toISOString() };
      const updated = await rest(cfg, "merchant_gallery?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(patch) });
      if (!updated.data?.length) return send(res, 404, { error: "Gallery image not found." });
      const auditLogged = await audit(cfg, user.id, body.is_approved ? "gallery.approve" : "gallery.reject", "merchant_gallery", id, { moderation_note: note });
      return send(res, 200, { success: true, auditLogged });
    }
    if (action === "merchant-status") {
      if (!canManage(admin, "merchants")) return send(res, 403, { error: "Your administrator role does not have permission to manage merchants." });
      const id = String(body.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: "Invalid merchant ID." });
      const patch = {};
      if (typeof body.is_active === "boolean") patch.is_active = body.is_active;
      if (typeof body.is_verified === "boolean") {
        if (String(admin.role || "").toLowerCase() !== "super_admin") {
          return send(res, 403, { error: "Only a Super Admin can change merchant verification." });
        }
        patch.is_verified = body.is_verified;
      }
      if (!Object.keys(patch).length) return send(res, 400, { error: "No merchant changes supplied." });
      const updated = await rest(cfg, "merchants?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(patch) });
      if (!updated.data?.length) return send(res, 404, { error: "Merchant not found." });
      const auditLogged = await audit(cfg, user.id, "merchant.update", "merchant", id, patch);
      return send(res, 200, { success: true, auditLogged });
    }
    if (action === "booking-status") {
      if (!canManage(admin, "bookings")) return send(res, 403, { error: "Your administrator role does not have permission to manage bookings." });
      const id = String(body.id || "");
      const status = String(body.status || "");
      if (!/^[0-9a-f-]{36}$/i.test(id) || !["pending", "confirmed", "completed", "cancelled", "declined"].includes(status)) return send(res, 400, { error: "Invalid booking status." });
      const updated = await rest(cfg, "bookings?id=eq." + encodeURIComponent(id), { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status }) });
      if (!updated.data?.length) return send(res, 404, { error: "Booking not found." });
      const auditLogged = await audit(cfg, user.id, "booking.status", "booking", id, { status });
      return send(res, 200, { success: true, auditLogged });
    }
    return send(res, 400, { error: "Unknown admin action." });
  } catch (error) {
    console.error("Super Admin API:", error.message, error.details || "");
    return send(res, error.status || 500, { error: error.status ? error.message : "The Super Admin request failed. Check the server logs and database setup." });
  }
}
