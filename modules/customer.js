/* Customer module: favorites, bookings, profile, dialogs */

export async function getCustomerAccessToken() {
  try {
    const session = JSON.parse(localStorage.getItem("sb-auth-session") || "{}");
    if (session.access_token) return session.access_token;
    if (window.customerSupabase) {
      const { data } = await window.customerSupabase.auth.getSession();
      return data?.session?.access_token || null;
    }
  } catch {}
  return null;
}

export async function fetchServerFavorites() {
  const token = await getCustomerAccessToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/favorites", {
      headers: { "Authorization": "Bearer " + token, "Accept": "application/json" },
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.favorites) ? data.favorites : null;
  } catch {
    return null;
  }
}

let serverFavoritesCache = null;

export async function getCustomerFavorites() {
  const serverFavs = await fetchServerFavorites();
  if (serverFavs !== null) {
    serverFavoritesCache = serverFavs;
    localStorage.setItem("sb-customer-favorites", JSON.stringify(serverFavs));
    return serverFavs;
  }
  try { const value = JSON.parse(localStorage.getItem("sb-customer-favorites") || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}

export function isMerchantFavorite(id) {
  const favs = serverFavoritesCache || getCustomerFavorites();
  return Array.isArray(favs) && favs.some((item) => String(item.id) === String(id));
}

export async function toggleMerchantFavorite(profile, directoryList, escapeDirectoryText, showToast) {
  const token = await getCustomerAccessToken();
  const currentlyFav = isMerchantFavorite(profile.id);

  if (token) {
    try {
      const method = currentlyFav ? "DELETE" : "POST";
      const url = "/api/favorites" + (currentlyFav ? "?merchantId=" + encodeURIComponent(profile.id) : "");
      const options = {
        method,
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: currentlyFav ? undefined : JSON.stringify({ merchantId: profile.id })
      };
      const res = await fetch(url, options);
      if (!res.ok) throw new Error("Could not update favorites");
    } catch (error) {
      showToast(error.message || "Failed to update server favorites");
      return;
    }
  }

  const favorites = getCustomerFavorites();
  const index = favorites.findIndex((item) => String(item.id) === String(profile.id));
  if (index >= 0) favorites.splice(index, 1);
  else favorites.push({ id:String(profile.id), name:String(profile.name || "Service provider"), category:String(profile.category || "Local service"), city:String(profile.city || ""), province:String(profile.province || ""), savedAt:new Date().toISOString() });
  serverFavoritesCache = favorites;
  localStorage.setItem("sb-customer-favorites", JSON.stringify(favorites));

  const activeButton = directoryList?.querySelector('[data-favorite-merchant="' + CSS.escape(String(profile.id)) + '"]');
  if (activeButton) {
    const saved = index < 0;
    activeButton.setAttribute("aria-pressed", String(saved));
    activeButton.setAttribute("aria-label", (saved ? "Remove " : "Save ") + profile.name + " " + (saved ? "from" : "to") + " favorites");
    activeButton.textContent = saved ? "♥" : "♡";
  }
  showToast(index >= 0 ? "Removed from favorites" : "Added to favorites");
}

export async function renderCustomerFavorites(workspaceView, escapeDirectoryText) {
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
    '<section class="workspace-card" role="region" aria-label="My Favorites"><h2>My Favorites</h2><p>Your saved service providers synced across your account and devices.</p>' +
    '<div id="customerFavoritesList"><div class="skeleton-card" style="margin-bottom:12px;"></div><div class="skeleton-card"></div></div>' +
    '</section>';
  workspaceView.hidden = false;

  const favorites = await getCustomerFavorites();
  const container = workspaceView.querySelector("#customerFavoritesList");
  if (!container) return;

  if (!favorites.length) {
    container.innerHTML = '<div class="workspace-empty"><strong>No favorites saved yet</strong><span>Browse service providers and tap the heart to save them across your account.</span></div>';
    return;
  }

  container.innerHTML = '<div class="customer-favorites-list" role="list">' + favorites.map((item) => '<article class="customer-favorite-row" role="listitem"><div><strong>' + escapeDirectoryText(item.name) + '</strong><small>' + escapeDirectoryText(item.category) + (item.city ? ' · ' + escapeDirectoryText(item.city) : '') + '</small></div><button type="button" data-remove-favorite="' + escapeDirectoryText(item.id) + '" aria-label="Remove ' + escapeDirectoryText(item.name) + ' from favorites">Remove</button></article>').join("") + '</div>';
}

export async function renderCustomerBookings(workspaceView, customerHasSession, showCustomerLogin, escapeDirectoryText, openBookingDialog) {
  const allowed = await customerHasSession();
  if (!allowed) {
    workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
      '<section class="workspace-card" role="region" aria-label="My Bookings"><h2>My Bookings</h2><p>Sign in with Google to view your booking history, track job statuses, and manage your requests.</p>' +
      '<div style="display:flex;justify-content:center;padding:20px 0;"><button type="button" class="booking-submit customer-google-signin-btn" style="width:auto;padding:14px 24px;">Sign in with Google to View Bookings</button></div>' +
      '</section>';
    workspaceView.hidden = false;
    workspaceView.querySelector(".customer-google-signin-btn")?.addEventListener("click", () => showCustomerLogin({ type: "bookings" }));
    return;
  }

  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
    '<section class="workspace-card customer-bookings-card" role="region" aria-label="My Bookings"><h2>My Bookings</h2><p>Track your pending, confirmed, completed, and cancelled service appointments.</p>' +
    '<div class="bookings-filter-tabs" role="tablist" style="display:flex;gap:8px;margin-bottom:16px;overflow-x:auto;padding-bottom:4px">' +
    '<button type="button" class="booking-filter-tab active" role="tab" aria-selected="true" data-filter="all">All</button>' +
    '<button type="button" class="booking-filter-tab" role="tab" aria-selected="false" data-filter="pending">Pending</button>' +
    '<button type="button" class="booking-filter-tab" role="tab" aria-selected="false" data-filter="confirmed">Confirmed</button>' +
    '<button type="button" class="booking-filter-tab" role="tab" aria-selected="false" data-filter="completed">Completed</button>' +
    '<button type="button" class="booking-filter-tab" role="tab" aria-selected="false" data-filter="cancelled">Cancelled</button>' +
    '</div>' +
    '<div id="customerBookingsList" class="customer-bookings-list"><div class="skeleton-card" style="margin-bottom:12px;"></div><div class="skeleton-card"></div></div>' +
    '</section>';
  workspaceView.hidden = false;

  try {
    const token = await getCustomerAccessToken();
    if (!token) throw new Error("Please sign in again.");
    const response = await fetch("/api/bookings", {
      headers: { "Authorization": "Bearer " + token, "Accept": "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load bookings.");
    const bookings = Array.isArray(data.bookings) ? data.bookings : [];
    window._customerBookingsCache = bookings;
    displayCustomerBookings(bookings, "all", workspaceView, escapeDirectoryText);
  } catch (error) {
    const container = workspaceView.querySelector("#customerBookingsList");
    if (container) {
      container.innerHTML = '<div class="workspace-empty"><strong>Bookings unavailable</strong><span>' + escapeDirectoryText(error.message || "Could not connect to the booking service.") + '</span><button type="button" data-bookings-retry style="margin-top:10px;padding:8px 14px;border:0;background:#078879;color:#fff;border-radius:8px;cursor:pointer;">Try again</button></div>';
      container.querySelector("[data-bookings-retry]")?.addEventListener("click", () => renderCustomerBookings(workspaceView, customerHasSession, showCustomerLogin, escapeDirectoryText, openBookingDialog));
    }
  }

  workspaceView.querySelector(".bookings-filter-tabs")?.addEventListener("click", (event) => {
    const tab = event.target.closest(".booking-filter-tab");
    if (!tab) return;
    workspaceView.querySelectorAll(".booking-filter-tab").forEach(t => { t.classList.remove("active"); t.setAttribute("aria-selected", "false"); });
    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");
    const filter = tab.dataset.filter || "all";
    displayCustomerBookings(window._customerBookingsCache || [], filter, workspaceView, escapeDirectoryText);
  });
}

function displayCustomerBookings(bookings, filter, workspaceView, escapeDirectoryText) {
  const container = workspaceView.querySelector("#customerBookingsList");
  if (!container) return;
  const filtered = bookings.filter(b => {
    if (filter === "all") return true;
    return String(b.status || "pending").toLowerCase() === filter;
  });

  if (!filtered.length) {
    container.innerHTML = '<div class="workspace-empty"><strong>No ' + (filter === "all" ? "" : filter + " ") + 'bookings found</strong><span>' + (filter === "all" ? 'When you request services from providers, your bookings will appear here with live statuses.' : 'You have no bookings with status "' + filter + '".') + '</span></div>';
    return;
  }

  container.innerHTML = '<div class="customer-bookings-grid" role="list" style="display:grid;gap:14px;">' + filtered.map(b => {
    const status = String(b.status || "pending").toLowerCase();
    const statusBadgeClass = "booking-status-badge status-" + status;
    const merchant = b.merchant || {};
    const merchantName = merchant.name || "Service Provider";
    const merchantCategory = merchant.category?.name || merchant.category || "Local Service";
    const merchantCity = merchant.city || "";
    const merchantPhone = merchant.phone || "";
    const dateFormatted = b.preferred_date ? new Date(b.preferred_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
    const timeFormatted = b.preferred_time || "";
    const ref = b.reference || b.id?.slice(0, 8).toUpperCase() || "SB-BOOKING";
    const canCancel = ["pending", "confirmed"].includes(status);
    const canRebook = ["completed", "cancelled", "declined"].includes(status) || status === "pending";

    return '<article class="customer-booking-item" role="listitem" style="padding:16px;border:1px solid rgba(255,255,255,.12);border-radius:14px;background:#141b3d;display:grid;gap:10px;">' +
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">' +
      '<div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;"><span style="font-size:11px;color:#94a3b8;font-weight:700;">Ref: ' + escapeDirectoryText(ref) + '</span><span class="' + statusBadgeClass + '" style="font-size:11px;padding:2px 8px;border-radius:6px;font-weight:700;text-transform:uppercase;">' + escapeDirectoryText(status) + '</span></div>' +
      '<h3 style="margin:0;font-size:16px;color:#fff;font-weight:700;">' + escapeDirectoryText(b.service_name || "Service Appointment") + '</h3>' +
      '<p style="margin:4px 0 0;font-size:13px;color:#cbd5e1;"><strong>' + escapeDirectoryText(merchantName) + '</strong> <small style="color:#94a3b8;">(' + escapeDirectoryText(merchantCategory) + (merchantCity ? ' · ' + escapeDirectoryText(merchantCity) : '') + ')</small></p>' +
      '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;font-size:12px;color:#94a3b8;padding:8px 0;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08);">' +
      '<div>📅 <strong>' + escapeDirectoryText(dateFormatted) + ' ' + escapeDirectoryText(timeFormatted) + '</strong></div>' +
      (merchantPhone ? '<div>📞 <strong>' + escapeDirectoryText(merchantPhone) + '</strong></div>' : '') +
      '</div>' +
      (b.notes ? '<p style="margin:0;font-size:12px;color:#cbd5e1;background:#0d1231;padding:8px;border-radius:8px;"><em>Notes: ' + escapeDirectoryText(b.notes) + '</em></p>' : '') +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">' +
      (canCancel ? '<button type="button" data-cancel-booking="' + escapeDirectoryText(b.id || "") + '" aria-label="Cancel booking ' + escapeDirectoryText(ref) + '" style="padding:8px 14px;border:1px solid rgba(239,68,68,.4);background:rgba(239,68,68,.15);color:#fca5a5;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Cancel Booking</button>' : '') +
      (canRebook ? '<button type="button" data-rebook-merchant="' + escapeDirectoryText(b.merchant_id || "") + '" data-merchant-name="' + escapeDirectoryText(merchantName) + '" data-service-name="' + escapeDirectoryText(b.service_name || "General Service") + '" aria-label="Rebook ' + escapeDirectoryText(b.service_name || "service") + '" style="padding:8px 14px;border:0;background:linear-gradient(100deg,#078879,#0b9c8d);color:#fff;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Rebook Service</button>' : '') +
      '</div>' +
      '</article>';
  }).join("") + '</div>';
}
