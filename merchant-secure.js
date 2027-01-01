(function () {
  var realFetch = window.fetch.bind(window);

  async function accessToken() {
    if (!customerSupabase) return "";
    var result = await customerSupabase.auth.getSession();
    if (!result.data.session) {
      try { await ensureMerchantSupabaseSession(); } catch (e) { return ""; }
      result = await customerSupabase.auth.getSession();
    }
    return result.data.session ? result.data.session.access_token : "";
  }

  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input : "";
    if (url.indexOf("/api/marketing/") === 0 || url.indexOf("/api/ai-suggest") === 0) {
      var token = await accessToken();
      var headers = new Headers((init && init.headers) || {});
      if (token) headers.set("Authorization", "Bearer " + token);
      init = Object.assign({}, init, { headers: headers });
    }
    return realFetch(input, init);
  };

  window.loadMerchantBookings = async function () {
    var box = document.querySelector("#merchantBookings");
    if (!box) return;
    var safe = function (v) {
      var d = document.createElement("div");
      d.textContent = v == null ? "" : String(v);
      return d.innerHTML;
    };
    try {
      var response = await realFetch("/api/bookings", { headers: { Authorization: "Bearer " + (await accessToken()) } });
      var data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load bookings.");
      if (!data.bookings.length) {
        box.innerHTML = '<div class="workspace-empty"><strong>No bookings yet</strong><span>New customer requests will appear here.</span></div>';
        return;
      }
      box.innerHTML = data.bookings.map(function (b) {
        var status = String(b.status || "pending").toLowerCase();
        var actions = status === "pending"
          ? '<button type="button" data-booking-status="confirmed" data-booking-id="' + safe(b.id) + '">Confirm</button><button type="button" data-booking-status="declined" data-booking-id="' + safe(b.id) + '">Decline</button>'
          : status === "confirmed"
            ? '<button type="button" data-booking-status="completed" data-booking-id="' + safe(b.id) + '">Mark completed</button><button type="button" data-booking-status="cancelled" data-booking-id="' + safe(b.id) + '">Cancel</button>'
            : "";
        return '<article class="customer-favorite-row"><div><strong>' + safe(b.service_name) + " - " + safe(status) + "</strong><p>" +
          safe(b.customer_name) + " | " + safe(b.customer_phone) + (b.customer_email ? " | " + safe(b.customer_email) : "") + "</p><p>" +
          safe(b.preferred_date) + " " + safe(b.preferred_time) + " | " + safe(b.reference) + "</p>" +
          (b.notes ? "<p>" + safe(b.notes) + "</p>" : "") + (actions ? '<div class="merchant-booking-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' + actions + '</div>' : "") +
          "</div></article>";
      }).join("");
      box.onclick = async function (event) {
        var button = event.target.closest("[data-booking-status]");
        if (!button || button.disabled) return;
        var nextStatus = button.getAttribute("data-booking-status");
        var bookingId = button.getAttribute("data-booking-id");
        if (!window.confirm("Change this booking to " + nextStatus + "?")) return;
        button.disabled = true;
        var previousText = button.textContent;
        button.textContent = "Saving...";
        try {
          var token = await accessToken();
          var update = await realFetch("/api/bookings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token, "Accept": "application/json" },
            body: JSON.stringify({ action: "update-status", bookingId: bookingId, status: nextStatus })
          });
          var result = await update.json();
          if (!update.ok) throw new Error(result.error || "Could not update booking.");
          window.loadMerchantBookings();
        } catch (error) {
          window.alert(error.message || "Could not update booking.");
          button.disabled = false;
          button.textContent = previousText;
        }
      };
    } catch (error) {
      box.innerHTML = '<div class="workspace-empty"><strong>Bookings unavailable</strong><span>' + safe(error.message) + "</span></div>";
    }
  };
})();
