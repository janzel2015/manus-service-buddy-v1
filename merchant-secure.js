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
        return '<article class="customer-favorite-row"><div><strong>' + safe(b.service_name) + " - " + safe(b.status) + "</strong><p>" +
          safe(b.customer_name) + " | " + safe(b.customer_phone) + (b.customer_email ? " | " + safe(b.customer_email) : "") + "</p><p>" +
          safe(b.preferred_date) + " " + safe(b.preferred_time) + " | " + safe(b.reference) + "</p>" +
          (b.notes ? "<p>" + safe(b.notes) + "</p>" : "") + "</div></article>";
      }).join("");
    } catch (error) {
      box.innerHTML = '<div class="workspace-empty"><strong>Bookings unavailable</strong><span>' + safe(error.message) + "</span></div>";
    }
  };
})();
