// Favicon: use logo.png so browser stops 404ing on /favicon.ico
(function(){ if(!document.querySelector('link[rel~="icon"]')){ var l=document.createElement('link'); l.rel='icon'; l.type='image/png'; l.href='/assets/logo.png'; document.head.appendChild(l); } })();
const categories = [
  ["Appliance Repair", "🔌", "#71839e"], ["Gardening / Gardener", "🌿", "#19c861"], ["Laundry", "👕", "#b497f7"], ["Nail Technician", "💅", "#eb69b2"],
  ["Makeup Artist", "💄", "#dc2074"], ["Driver", "🚗", "#ef86bf"], ["Laundry Services", "👕", "#377deb"], ["Cook / Chef", "🍳", "#ffca48"],
  ["Carpenter", "🪚", "#ed9b46"], ["Plumber", "🔧", "#48b9db"], ["Electrician", "💡", "#f4c644"], ["Painter", "🖌️", "#e9785b"],
  ["House Cleaning", "🧹", "#47c4b4"], ["AC Repair", "❄️", "#68a8eb"], ["Hair Stylist", "💇", "#da79bf"], ["Barber", "💈", "#6f87d8"],
  ["Mason", "🧱", "#d77c51"], ["Welder", "🧑‍🏭", "#6484a1"], ["Roofer", "🏠", "#dc8152"], ["Pest Control", "🐜", "#83bd61"],
  ["Moving Service", "📦", "#d7a845"], ["Car Wash", "🚿", "#43b6e4"], ["Phone Repair", "📱", "#8e83dc"], ["Computer Repair", "💻", "#6888d6"],
  ["Tutor", "📚", "#e4b34d"], ["Photographer", "📷", "#8a9ab3"], ["Event Planner", "🎉", "#dd77a6"], ["Tailor", "🧵", "#a87acb"],
  ["Pet Groomer", "🐩", "#d59660"], ["Babysitter", "🧸", "#eb8a9b"], ["Massage Therapist", "💆", "#84bd96"], ["Fitness Trainer", "🏋️", "#e67363"],
  ["Locksmith", "🔐", "#9a9eac"], ["Handyman", "🛠️", "#d99041"], ["Flooring", "🪵", "#bb905d"], ["Window Cleaning", "🪟", "#64c4d2"],
  ["Pool Service", "🏊", "#43acd1"], ["Car Mechanic", "🚘", "#d4755c"], ["Delivery", "🛵", "#e5ad53"], ["Dry Cleaning", "🧥", "#9a86d5"],
  ["Interior Design", "🛋️", "#da9f73"], ["Plastering", "🧱", "#ab927e"], ["Gardener", "🪴", "#73bd61"], ["Floor Repair", "🪚", "#d99a55"],
  ["Roof Repair", "🪜", "#d87b57"], ["Appliance Install", "🔌", "#7a91b5"], ["Shoe Repair", "👞", "#a98562"], ["Catering", "🥘", "#e47b52"],
  ["Elder Care", "🤝", "#79b6a3"], ["Other Services", "＋", "#7681ba"]
];

const track = document.querySelector("#categoryTrack");
const viewport = document.querySelector(".category-viewport");
const pagination = document.querySelector("#pagination");
const perPage = 8;
const pageCount = Math.ceil(categories.length / perPage);
let currentPage = 0;
let toastTimer;

function showToast(message) {
  const toast = document.querySelector(".toast");
  if(!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
}

function setCurrentPage(index, shouldScroll = false) {
  currentPage = Math.max(0, Math.min(pageCount - 1, index));
  if(!pagination) return;
  [...pagination.children].forEach((dot, i) => {
    const active = i === currentPage;
    dot.classList.toggle("active", active);
    dot.setAttribute("aria-current", active ? "page" : "false");
  });
  if (shouldScroll) viewport.scrollTo({ left: currentPage * viewport.clientWidth, behavior: "smooth" });
}

if (track && viewport && pagination) {
for (let page = 0; page < pageCount; page += 1) {
  const pageElement = document.createElement("div");
  pageElement.className = "category-page";
  pageElement.setAttribute("role", "group");
  pageElement.setAttribute("aria-label", `Category page ${page + 1} of ${pageCount}`);
  categories.slice(page * perPage, (page + 1) * perPage).forEach(([name, emoji, color]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "category-card";
    card.style.backgroundColor = color;
    card.setAttribute("aria-label", name);
    card.innerHTML = `<span class="category-emoji" aria-hidden="true">${emoji}</span><span class="category-name">${name}</span>`;
    card.addEventListener("click", () => {
      document.querySelectorAll(".category-card.selected").forEach((selected) => selected.classList.remove("selected"));
      card.classList.add("selected");
      showToast(`${name} selected`);
      loadMerchantsForCategory(name);
    });
    pageElement.append(card);
  });
  track.append(pageElement);
  const dot = document.createElement("button");
  dot.type = "button";
  dot.className = "page-dot";
  dot.setAttribute("aria-label", `Go to category page ${page + 1}`);
  dot.addEventListener("click", () => setCurrentPage(page, true));
  pagination.append(dot);
}

viewport.addEventListener("scroll", () => {
  const nextPage = Math.round(viewport.scrollLeft / viewport.clientWidth);
  if (nextPage !== currentPage) setCurrentPage(nextPage);
}, { passive: true });
window.addEventListener("resize", () => setCurrentPage(Math.round(viewport.scrollLeft / viewport.clientWidth)));
setCurrentPage(0);
}


/* Supabase-backed merchant directory */
const directory = document.querySelector("#merchantDirectory");
const directoryTitle = document.querySelector("#directoryTitle");
const directoryStatus = document.querySelector("#directoryStatus");
const directoryList = document.querySelector("#directoryList");
const clearCategoryFilter = document.querySelector("#clearCategoryFilter");



function escapeDirectoryText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

function renderMerchantCards(merchants) {
  if (!directoryList) return;
  if (!merchants.length) {
    directoryList.innerHTML = "";
    directoryStatus.textContent = "No providers found in this category yet. Try another category.";
    return;
  }
  directoryStatus.textContent = merchants.length + " provider" + (merchants.length === 1 ? "" : "s") + " found";
  directoryList.innerHTML = merchants.map((merchant) => {
    const services = Array.isArray(merchant.services) ? merchant.services : [];
    const serviceNames = services.slice(0, 3).map((service) => escapeDirectoryText(service.name)).join(" · ");
    const location = [merchant.city, merchant.province].filter(Boolean).map(escapeDirectoryText).join(", ");
    const phone = String(merchant.phone || "").replace(/[^+0-9]/g, "");
    const email = String(merchant.email || "");
    return '<article class="directory-card">' +
      '<h3>' + escapeDirectoryText(merchant.name) + '</h3>' +
      '<p>' + escapeDirectoryText(merchant.description || "Local service provider") + '</p>' +
      '<div class="directory-meta"><span class="directory-chip">' + escapeDirectoryText(merchant.category?.name || "Local service") + '</span>' +
      (location ? '<span class="directory-chip">' + location + '</span>' : '') +
      (merchant.is_verified ? '<span class="directory-chip">Verified</span>' : '') + '</div>' +
      (serviceNames ? '<p><strong>Services:</strong> ' + serviceNames + '</p>' : '') +
      '<div class="directory-actions">' +
      '<button type="button" class="book-merchant-btn" data-book-merchant="' + escapeDirectoryText(merchant.id) + '" data-merchant-name="' + escapeDirectoryText(merchant.name) + '" data-services="' + escapeDirectoryText(JSON.stringify(services.map((item) => item.name))) + '">Book Now</button>' +
      (phone ? '<a href="tel:' + escapeDirectoryText(phone) + '">Call provider</a>' : '') +
      (email ? '<a class="secondary" href="mailto:' + escapeDirectoryText(email) + '">Email</a>' : '') +
      '</div></article>';
  }).join("");
}


/* Customer booking flow for every merchant card */
function closeBookingDialog() {
  document.querySelector("#bookingDialog")?.remove();
}
function openBookingDialog(button) {
  closeBookingDialog();
  const merchantId = button.dataset.bookMerchant || "";
  const merchantName = button.dataset.merchantName || "Service provider";
  let services = [];
  try { services = JSON.parse(button.dataset.services || "[]"); } catch {}
  if (!services.length) services = ["General Service"];
  const dialog = document.createElement("div");
  dialog.id = "bookingDialog";
  dialog.className = "booking-overlay";
  const options = services.map((name) => '<option value="' + escapeDirectoryText(name) + '">' + escapeDirectoryText(name) + '</option>').join("");
  const today = new Date();
  const minDate = today.getFullYear() + "-" + String(today.getMonth()+1).padStart(2,"0") + "-" + String(today.getDate()).padStart(2,"0");
  dialog.innerHTML = '<section class="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="bookingTitle">' +
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">SERVICE REQUEST</span><h2 id="bookingTitle">Book ' + escapeDirectoryText(merchantName) + '</h2></div><button type="button" class="booking-close" aria-label="Close booking">×</button></div>' +
    '<p class="booking-intro">Send a booking request directly to this service provider.</p>' +
    '<form id="merchantBookingForm" class="booking-form">' +
    '<input type="hidden" name="merchantId" value="' + escapeDirectoryText(merchantId) + '">' +
    '<label>Service<select name="serviceName" required>' + options + '</select></label>' +
    '<label>Your name<input name="customerName" required maxlength="100" autocomplete="name" placeholder="Full name"></label>' +
    '<label>Mobile number<input name="customerPhone" required maxlength="30" type="tel" autocomplete="tel" placeholder="09XX XXX XXXX"></label>' +
    '<label>Email (optional)<input name="customerEmail" maxlength="160" type="email" autocomplete="email" placeholder="you@example.com"></label>' +
    '<div class="booking-date-row"><label>Preferred date<input name="preferredDate" type="date" min="' + minDate + '" required></label><label>Preferred time<input name="preferredTime" type="time" required></label></div>' +
    '<label>Notes (optional)<textarea name="notes" maxlength="1000" rows="3" placeholder="Describe what you need…"></textarea></label>' +
    '<p class="booking-feedback" id="bookingFeedback" role="status" hidden></p>' +
    '<button class="booking-submit" type="submit">Send booking request</button>' +
    '</form></section>';
  dialog.addEventListener("click", (event) => { if (event.target === dialog || event.target.closest(".booking-close")) closeBookingDialog(); });
  dialog.addEventListener("submit", async (event) => {
    if (event.target.id !== "merchantBookingForm") return;
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector(".booking-submit");
    const feedback = form.querySelector("#bookingFeedback");
    const payload = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    submit.textContent = "Sending request…";
    feedback.hidden = false;
    feedback.className = "booking-feedback";
    feedback.textContent = "Saving your booking request…";
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not submit booking.");
      feedback.className = "booking-feedback is-success";
      feedback.textContent = "Booking request sent! Reference: " + result.booking.reference + ". The provider can now review your request.";
      submit.textContent = "Request sent";
      form.querySelectorAll("input,select,textarea").forEach((field) => { field.disabled = true; });
    } catch (error) {
      feedback.className = "booking-feedback is-error";
      feedback.textContent = error.message || "Booking failed. Please try again.";
      submit.disabled = false;
      submit.textContent = "Try again";
    }
  });
  document.body.append(dialog);
  dialog.querySelector("input[name='customerName']")?.focus();
}
directoryList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-book-merchant]");
  if (button) openBookingDialog(button);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeBookingDialog();
});

async function loadMerchantsForCategory(categoryName) {
  if (!directory || !directoryStatus || !directoryList) return;
  directory.hidden = false;
  directoryTitle.textContent = categoryName ? categoryName + " providers" : "Local service providers";
  directoryStatus.textContent = "Loading providers from Supabase…";
  directoryList.innerHTML = "";
  directory.scrollIntoView({ behavior: "smooth", block: "start" });
  const query = new URLSearchParams({ limit: "50" });
  if (categoryName) query.set("service", categoryName);
  try {
    const response = await fetch("/api/merchants?" + query.toString(), {
      headers: { "Accept": "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load service providers.");
    renderMerchantCards(Array.isArray(data.merchants) ? data.merchants : []);
  } catch (error) {
    directoryList.innerHTML = "";
    directoryStatus.textContent = error.message || "Unable to connect to the merchant directory.";
  }
}

clearCategoryFilter?.addEventListener("click", () => {
  document.querySelectorAll(".category-card.selected").forEach((card) => card.classList.remove("selected"));
  loadMerchantsForCategory("");
});


const menu = document.querySelector("#menuDrawer");
const homeView = document.querySelector(".dashboard");
const marketingView = document.querySelector("#marketingView");
const drawerBackdrop = document.querySelector(".drawer-backdrop");
const closeButton = document.querySelector(".drawer-close");
const menuButtons = [...document.querySelectorAll(".menu-button")];
let lastMenuButton = menuButtons[0] || null;

// Keep the drawer outside the dashboard/marketing stacking contexts.
// This prevents the marketing page's glass effects and overflow from
// covering the backdrop or making the hamburger appear unresponsive.
if (menu && drawerBackdrop && menu.parentElement !== document.body) {
  document.body.append(drawerBackdrop, menu);
}
menuButtons.forEach((button) => {
  button.setAttribute("aria-controls", "menuDrawer");
  button.setAttribute("aria-haspopup", "dialog");
});

const workspaceView = document.createElement("main");
workspaceView.id = "workspaceView";
workspaceView.className = "workspace-view";
workspaceView.hidden = true;
homeView?.insertAdjacentElement("afterend", workspaceView);

function setDrawerOpen(open, trigger = lastMenuButton) {
  if (!menu || !drawerBackdrop) return;
  if (open && trigger) lastMenuButton = trigger;
  menu.classList.toggle("open", open);
  menu.setAttribute("aria-hidden", String(!open));
  if (open) menu.removeAttribute("inert");
  else menu.setAttribute("inert", "");
  menuButtons.forEach((button) => button.setAttribute("aria-expanded", String(open)));
  document.body.classList.toggle("drawer-open", open);
  if (open) {
    drawerBackdrop.hidden = false;
    menu.style.visibility = "visible";
    void drawerBackdrop.offsetWidth;
    requestAnimationFrame(() => {
      drawerBackdrop.classList.add("visible");
      menu.classList.add("open");
    });
    closeButton?.focus();
  } else {
    drawerBackdrop.classList.remove("visible");
    setTimeout(() => {
      if (!menu.classList.contains("open")) {
        drawerBackdrop.hidden = true;
        menu.style.visibility = "hidden";
      }
    }, 280);
    if (lastMenuButton?.isConnected) lastMenuButton.focus();
  }
}

menuButtons.forEach((button) => button.addEventListener("click", () => {
  setDrawerOpen(!menu?.classList.contains("open"), button);
}));
closeButton?.addEventListener("click", () => setDrawerOpen(false));
drawerBackdrop?.addEventListener("click", () => setDrawerOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.classList.contains("open")) setDrawerOpen(false);
});

function workspaceCard(title, description, content = "") {
  return '<section class="workspace-card"><h2>' + title + '</h2><p>' + description + '</p>' + content + '</section>';
}

function renderWorkspace(page) {
  const profileName = localStorage.getItem("sb-profile-name") || "Kap Carpentry";
  const profilePhone = localStorage.getItem("sb-profile-phone") || "";
  const profileEmail = localStorage.getItem("sb-profile-email") || "";
  const pages = {
    Inbox: workspaceCard("Inbox", "Customer messages will appear here when messaging is connected.", '<div class="workspace-empty">💬<strong>No messages yet</strong><span>Your customer conversations will show up here.</span></div><button type="button" data-action="go-marketing">Open AI Marketing</button>'),
    Profile: workspaceCard("Merchant profile", "Update the public contact details shown for your business.", '<form id="profileForm" class="workspace-form"><label>Business name<input name="name" maxlength="80" required value="' + escapeDirectoryText(profileName) + '"></label><label>Phone number<input name="phone" type="tel" maxlength="30" value="' + escapeDirectoryText(profilePhone) + '"></label><label>Email address<input name="email" type="email" maxlength="120" value="' + escapeDirectoryText(profileEmail) + '"></label><button type="submit">Save profile</button></form>'),
    Reviews: workspaceCard("Customer reviews", "Reviews will appear here after customers complete a booking.", '<div class="workspace-empty">⭐<strong>No reviews yet</strong><span>There are no customer reviews to display.</span></div>'),
    Subscription: workspaceCard("Subscription & credits", "The current screen displays demo poster credits. Billing and plan purchases are not connected yet.", '<div class="workspace-stats"><div><strong>8</strong><span>Poster credits</span></div></div><button type="button" data-action="go-marketing">Create a marketing poster</button>'),
    Settings: workspaceCard("Settings", "Choose how this dashboard behaves on this device.", '<form id="settingsForm" class="workspace-form"><label class="workspace-check"><input type="checkbox" name="reduceMotion"> Reduce animations</label><label class="workspace-check"><input type="checkbox" name="compactCards"> Compact merchant cards</label><button type="submit">Save settings</button></form>'),
    "Contact Admin": workspaceCard("Contact admin", "There is no support email or live admin inbox configured in this project yet. You can copy a support request and send it through your usual channel.", '<textarea id="supportMessage" rows="4">Hello Service Buddy admin, I need help with my merchant account (Merchant ID: 1007).</textarea><button type="button" data-action="copy-support">Copy support request</button>')
  };
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span></div>' + (pages[page] || workspaceCard(page, "This section is ready for setup.")) + '<p class="workspace-note">Demo dashboard — bookings, messages, reviews and billing require their respective backend modules.</p>';
  workspaceView.hidden = false;
  homeView.hidden = true;
  marketingView.hidden = true;
  const settings = JSON.parse(localStorage.getItem("sb-settings") || "{}");
  const reduce = workspaceView.querySelector('[name="reduceMotion"]');
  const compact = workspaceView.querySelector('[name="compactCards"]');
  if (reduce) reduce.checked = Boolean(settings.reduceMotion);
  if (compact) compact.checked = Boolean(settings.compactCards);
  document.documentElement.classList.toggle("sb-reduce-motion", Boolean(settings.reduceMotion));
  document.documentElement.classList.toggle("sb-compact-cards", Boolean(settings.compactCards));
}

function navigateTo(destination) {
  const bottomNav = document.querySelectorAll(".nav-item");
  bottomNav.forEach((item) => item.classList.toggle("active", item.dataset.tab === destination));
  menu?.querySelectorAll(".drawer-link").forEach((item) => item.classList.toggle("selected", item.dataset.drawerItem === destination));
  if (destination === "Home") {
    workspaceView.hidden = true;
    marketingView.hidden = true;
    homeView.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (destination === "AI Marketing") {
    workspaceView.hidden = true;
    homeView.hidden = true;
    marketingView.hidden = false;
    marketingView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Bookings" || destination === "Services") {
    workspaceView.hidden = true;
    marketingView.hidden = true;
    homeView.hidden = false;
    const target = destination === "Bookings" ? document.querySelector(".bookings-section") : document.querySelector(".categories-section");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    renderWorkspace(destination);
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

menu?.querySelectorAll(".drawer-link").forEach((item) => item.addEventListener("click", () => {
  navigateTo(item.dataset.drawerItem);
  setDrawerOpen(false);
}));
document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => navigateTo(item.dataset.tab)));
document.querySelector(".see-all")?.addEventListener("click", () => navigateTo("Bookings"));

workspaceView.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "go-home") navigateTo("Home");
  if (action === "go-marketing") navigateTo("AI Marketing");
  if (action === "copy-support") {
    const message = workspaceView.querySelector("#supportMessage")?.value || "";
    try {
      await navigator.clipboard.writeText(message);
      showToast("Support request copied");
    } catch {
      const field = workspaceView.querySelector("#supportMessage");
      field?.select();
      showToast("Select and copy the support request");
    }
  }
});
workspaceView.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id === "profileForm") {
    const data = new FormData(event.target);
    const name = String(data.get("name") || "").trim();
    if (!name) return showToast("Business name is required");
    localStorage.setItem("sb-profile-name", name);
    localStorage.setItem("sb-profile-phone", String(data.get("phone") || "").trim());
    localStorage.setItem("sb-profile-email", String(data.get("email") || "").trim());
    const heading = document.querySelector(".welcome-copy h1");
    if (heading) heading.textContent = name + "!";
    document.querySelectorAll(".mk-merchant-name").forEach((el) => el.textContent = name);
    showToast("Profile saved on this device");
  }
  if (event.target.id === "settingsForm") {
    const data = new FormData(event.target);
    const settings = { reduceMotion: data.has("reduceMotion"), compactCards: data.has("compactCards") };
    localStorage.setItem("sb-settings", JSON.stringify(settings));
    document.documentElement.classList.toggle("sb-reduce-motion", settings.reduceMotion);
    document.documentElement.classList.toggle("sb-compact-cards", settings.compactCards);
    showToast("Settings saved on this device");
  }
});

const marketingStatus = document.querySelector("#marketingStatus");
const posterButton = document.querySelector(".create-poster");
const serviceSelect = document.querySelector("#serviceSelect");
const promptField = document.querySelector("#posterPrompt");
const suggestionsWrap = document.querySelector("#promptSuggestions");
const generatedPoster = document.querySelector("#generatedPoster");
const posterDownload = document.querySelector("#posterDownload");
let posterBlobUrl = "";

function setMarketingStatus(message, state = "info") {
  if (!marketingStatus) return;
  marketingStatus.textContent = message;
  marketingStatus.dataset.state = state;
  marketingStatus.hidden = !message;
}
function setBusy(button, busy, label) {
  if (!button) return;
  button.disabled = busy;
  button.dataset.originalLabel ||= button.textContent;
  button.textContent = busy ? label : button.dataset.originalLabel;
}
async function requestJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Request failed (" + response.status + "): " + (data.error || "Please try again."));
  return data;
}
function getCampaignPayload() {
  const prompt = promptField?.value.trim() || "";
  if (!prompt) throw new Error("Describe what you want customers to know first.");
  return { service: serviceSelect?.value || "", prompt };
}
function loadPosterImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The generated artwork could not be loaded."));
    image.src = dataUrl;
  });
}
function wrapPosterText(context, text, maxWidth, maxLines = 3) {
  const words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let line = "";
  let wordIndex = 0;
  for (; wordIndex < words.length; wordIndex++) {
    const word = words[wordIndex];
    if (!word) continue;
    const test = line ? line + " " + word : word;
    if (context.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (wordIndex < words.length - 1 && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && context.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = last.replace(/[.,;:\s]+$/, "") + "…";
  }
  return lines;
}
function roundedPosterRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

// Keep poster history in IndexedDB so several full-resolution portraits fit safely.
const POSTER_HISTORY_DB = "service-buddy-poster-history";
const POSTER_HISTORY_STORE = "posters";
function openPosterHistoryDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("Poster history storage is unavailable."));
    const request = indexedDB.open(POSTER_HISTORY_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(POSTER_HISTORY_STORE)) {
        const store = db.createObjectStore(POSTER_HISTORY_STORE, { keyPath: "id", autoIncrement: true });
        store.createIndex("createdAt", "createdAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function savePosterToHistory(dataUrl, service) {
  const db = await openPosterHistoryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(POSTER_HISTORY_STORE, "readwrite");
    const store = tx.objectStore(POSTER_HISTORY_STORE);
    store.add({ dataUrl, service: String(service || "Marketing poster").slice(0, 60), createdAt: Date.now() });
    tx.oncomplete = () => {
      const trim = db.transaction(POSTER_HISTORY_STORE, "readwrite");
      const request = trim.objectStore(POSTER_HISTORY_STORE).getAll();
      request.onsuccess = () => {
        const oldItems = request.result.sort((x, y) => y.createdAt - x.createdAt).slice(12);
        oldItems.forEach((item) => trim.objectStore(POSTER_HISTORY_STORE).delete(item.id));
      };
      trim.oncomplete = () => { db.close(); resolve(); };
      trim.onerror = () => { db.close(); reject(trim.error); };
    };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
async function renderPosterHistory() {
  const rail = document.getElementById("posterHistoryRail");
  if (!rail) return;
  try {
    const db = await openPosterHistoryDb();
    const items = await new Promise((resolve, reject) => {
      const tx = db.transaction(POSTER_HISTORY_STORE, "readonly");
      const request = tx.objectStore(POSTER_HISTORY_STORE).getAll();
      request.onsuccess = () => resolve(request.result.sort((x, y) => y.createdAt - x.createdAt));
      request.onerror = () => reject(request.error);
    });
    db.close();
    rail.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "poster-history-empty";
      empty.textContent = "Your finished posters will appear here.";
      rail.append(empty);
      return;
    }
    items.forEach((item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "poster-history-item";
      card.setAttribute("aria-label", "Open saved " + item.service + " poster");
      const img = document.createElement("img");
      img.src = item.dataUrl;
      img.alt = item.service + " poster";
      img.loading = "lazy";
      const label = document.createElement("span");
      label.textContent = item.service;
      card.append(img, label);
      card.addEventListener("click", () => {
        const link = document.createElement("a");
        link.href = item.dataUrl;
        link.download = "service-buddy-" + item.service.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".jpg";
        document.body.append(link);
        link.click();
        link.remove();
      });
      rail.append(card);
    });
  } catch (error) {
    console.warn("Poster history could not be loaded:", error);
  }
}
\nasync function composeMarketingPoster(imageDataUrl, service, brief, businessName, phone, artStyle) {
  const image = await loadPosterImage(imageDataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1820;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not prepare the poster.");
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.drawImage(image, (canvas.width - drawWidth) / 2, (canvas.height - drawHeight) / 2, drawWidth, drawHeight);

  const topShade = ctx.createLinearGradient(0, 0, 0, 940);
  topShade.addColorStop(0, "rgba(5, 13, 23, .91)");
  topShade.addColorStop(.56, "rgba(5, 13, 23, .62)");
  topShade.addColorStop(1, "rgba(5, 13, 23, 0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 1024, 940);
  const bottomShade = ctx.createLinearGradient(0, 1120, 0, 1820);
  bottomShade.addColorStop(0, "rgba(5, 13, 23, 0)");
  bottomShade.addColorStop(.38, "rgba(5, 13, 23, .55)");
  bottomShade.addColorStop(1, "rgba(5, 13, 23, .96)");
  ctx.fillStyle = bottomShade;
  ctx.fillRect(0, 1120, 1024, 700);

  const palettes = {
    "bold-red": { accent: "#FFD33D", ink: "#9D1D18", label: "BOLD LOCAL SERVICE" },
    "navy-gold": { accent: "#E9C77B", ink: "#14233A", label: "CRAFTED WITH CARE" },
    "electric-blue": { accent: "#48D8FF", ink: "#063D79", label: "PROFESSIONAL SERVICE" },
    "rustic": { accent: "#E9A45B", ink: "#60351F", label: "MADE WITH SKILL" },
    "forest": { accent: "#C5EA75", ink: "#194B37", label: "LOCAL EXPERT SERVICE" }
  };
  const palette = palettes[artStyle] || palettes["navy-gold"];
  const accent = palette.accent;
  const safeBusiness = String(businessName || "Your Local Business").trim().slice(0, 48);
  const safeService = String(service || "Local Services").trim();
  const normalized = safeService.toLowerCase();
  const headlines = [
    [/carpentry|cabinet|woodwork/, "CRAFTED WITH CARE.\nBUILT FOR YOUR HOME."],
    [/clean/, "A FRESHER SPACE.\nA BETTER FEEL."],
    [/garden|landscap/, "GROW A SPACE\nYOU'LL LOVE."],
    [/appliance|repair/, "BACK TO WORK.\nBACK TO NORMAL."],
    [/paint/, "GIVE YOUR SPACE\nA FRESH NEW LOOK."]
  ];
  const headlineMatch = headlines.find((entry) => entry[0].test(normalized));
  const headline = headlineMatch ? headlineMatch[1] : safeService.toUpperCase() + "\nDONE WITH CARE.";

  ctx.fillStyle = "rgba(255,255,255,.14)";
  roundedPosterRect(ctx, 72, 76, 500, 66, 33);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = "700 25px Arial, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(palette.label + "  •  PERSONAL ATTENTION", 100, 109);
  ctx.fillStyle = accent;
  ctx.font = "900 38px Arial Black, Arial, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(safeBusiness.toUpperCase(), 76, 218, 870);
  ctx.fillStyle = accent;
  ctx.font = "900 38px Arial Black, Arial, sans-serif";
  ctx.fillText(safeService.toUpperCase(), 76, 320, 870);
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(0,0,0,.32)";
  ctx.shadowBlur = 18;
  ctx.font = "900 82px Impact, Arial Black, sans-serif";
  headline.split("\n").forEach((line, index) => ctx.fillText(line, 72, 430 + index * 102, 880));
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.fillRect(76, 650, 116, 8);
  ctx.fillStyle = "rgba(255,255,255,.96)";
  ctx.font = "500 36px Arial, sans-serif";
  wrapPosterText(ctx, brief, 820, 3).forEach((line, index) => ctx.fillText(line, 76, 738 + index * 52));

  ctx.fillStyle = palette.ink;
  roundedPosterRect(ctx, 64, 1150, 896, 250, 28);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 31px Arial, sans-serif";
  ctx.fillText("SERVICES OFFERED", 100, 1205);
  const serviceLines = /carpentry|cabinet|woodwork/i.test(safeService)
    ? ["Custom furniture & cabinets", "Interior repairs & framing", "Doors, shelving & installation", "Project planning & finishing"]
    : /clean/i.test(safeService)
      ? ["Home & office cleaning", "Deep cleaning services", "Kitchen & bathroom care", "Reliable scheduled visits"]
      : /garden|landscap/i.test(safeService)
        ? ["Garden maintenance", "Planting & landscaping", "Lawn and yard care", "Outdoor space improvement"]
        : /repair|appliance/i.test(safeService)
          ? ["Troubleshooting & repair", "Maintenance services", "Parts and installation", "Friendly local support"]
          : ["Professional service", "Quality workmanship", "Reliable local support", "Contact us for a quote"];
  ctx.fillStyle = accent;
  ctx.font = "600 29px Arial, sans-serif";
  serviceLines.forEach((line, index) => ctx.fillText("•  " + line, 104, 1260 + index * 38));
  ctx.fillStyle = accent;
  roundedPosterRect(ctx, 76, 1480, 520, 100, 50);
  ctx.fill();
  ctx.fillStyle = "#14202B";
  ctx.font = "900 34px Arial, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("MESSAGE US TODAY  →", 116, 1532);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 34px Arial, sans-serif";
  ctx.fillText(safeBusiness, 76, 1690, 850);
  ctx.fillStyle = "rgba(255,255,255,.86)";
  ctx.font = "500 27px Arial, sans-serif";
  ctx.fillText(phone ? String(phone).slice(0, 38) : "CONTACT US TO GET STARTED", 76, 1742, 850);
  return canvas.toDataURL("image/jpeg", 0.93);
}

/* Campaign idea chips */
suggestionsWrap?.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-prompt]");
  if (!chip || !promptField) return;
  promptField.value = String(chip.dataset.prompt || "").slice(0, 200);
  updatePromptCount();
  promptField.focus();
});
document.querySelectorAll(".mk-showcase-card [data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!promptField) return;
    promptField.value = String(button.dataset.prompt || "").slice(0, 200);
    updatePromptCount();
    promptField.focus();
    showToast("Ad idea added to your poster");
  });
});
const aiSuggestButton = document.querySelector("#aiSuggestBtn");
const suggestionsStatus = document.querySelector("#suggestStatus");
const charCount = document.querySelector("#posterCharCount");
function updatePromptCount() {
  if (charCount && promptField) charCount.textContent = promptField.value.length + "/200";
}
promptField?.addEventListener("input", updatePromptCount);
updatePromptCount();

aiSuggestButton?.addEventListener("click", async () => {
  setBusy(aiSuggestButton, true, "Thinking…");
  if (suggestionsStatus) {
    suggestionsStatus.hidden = false;
    suggestionsStatus.textContent = "Creating campaign ideas…";
    suggestionsStatus.classList.remove("is-error");
  }
  suggestionsWrap?.querySelectorAll(".mk-chip").forEach((chip) => chip.remove());
  try {
    const result = await requestJson("/api/marketing/suggest", {
      service: serviceSelect?.value || "General Services",
      business: localStorage.getItem("sb-profile-name") || "Your Business",
      count: 4,
      maxLen: 180
    });
    const suggestions = Array.isArray(result.suggestions) ? result.suggestions : [];
    if (!suggestions.length) throw new Error("No suggestions were returned.");
    suggestions.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "mk-chip is-ai";
      chip.textContent = item.label || item.prompt || "Use suggestion";
      chip.dataset.prompt = String(item.prompt || item.label || "").slice(0, 200);
      suggestionsWrap?.append(chip);
    });
    if (suggestionsStatus) suggestionsStatus.textContent = "Choose a message to place on your poster.";
  } catch (error) {
    const service = serviceSelect?.value || "General Services";
    const business = localStorage.getItem("sb-profile-name") || "Your Business";
    const ideas = [
      { label: "Free estimate", prompt: business + " — professional " + service.toLowerCase() + ". Message us for a free estimate today!" },
      { label: "Quality service", prompt: "Choose " + business + " for reliable " + service.toLowerCase() + ". Message us to get started." },
      { label: "Transform your space", prompt: business + " can help with your " + service.toLowerCase() + " project. Contact us today!" },
      { label: "Book a consultation", prompt: "Need " + service.toLowerCase() + "? Talk to " + business + " about your project today." }
    ];
    ideas.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "mk-chip";
      chip.textContent = item.label;
      chip.dataset.prompt = item.prompt.slice(0, 200);
      suggestionsWrap?.append(chip);
    });
    if (suggestionsStatus) {
      suggestionsStatus.textContent = "AI ideas are unavailable. Showing ready-to-use messages.";
      suggestionsStatus.classList.add("is-error");
    }
  } finally {
    setBusy(aiSuggestButton, false, "Thinking…");
  }
});

posterButton?.addEventListener("click", async () => {
  setBusy(posterButton, true, "Designing poster…");
  const posterLoading = document.querySelector("#posterLoading");
  const promoPreview = document.querySelector("#promoPreview");
  const bottomActions = document.querySelector("#bottomActions");
  if (posterLoading) {
    posterLoading.hidden = false;
    posterLoading.classList.add("is-active");
    posterLoading.setAttribute("aria-busy", "true");
  }
  if (promoPreview) promoPreview.hidden = true;
  if (bottomActions) bottomActions.hidden = true;
  if (posterDownload) posterDownload.hidden = true;
  setMarketingStatus("Creating your artwork and designing the marketing layout…");
  try {
    const campaign = getCampaignPayload();
    const result = await requestJson("/api/marketing/poster", campaign);
    if (!result.imageDataUrl || !result.imageDataUrl.startsWith("data:image/")) {
      throw new Error("The image service returned an unsupported format.");
    }
    const business = localStorage.getItem("sb-profile-name") || "Your Business";
    const phone = localStorage.getItem("sb-profile-phone") || "";
    const finalPoster = await composeMarketingPoster(result.imageDataUrl, campaign.service, campaign.prompt, business, phone, result.artStyle);\n    await savePosterToHistory(finalPoster, campaign.service);\n    renderPosterHistory();
    if (posterBlobUrl) URL.revokeObjectURL(posterBlobUrl);
    const comma = finalPoster.indexOf(",");
    const binary = atob(finalPoster.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    posterBlobUrl = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    generatedPoster.src = posterBlobUrl;
    generatedPoster.hidden = false;
    if (promoPreview) promoPreview.hidden = false;
    if (bottomActions) bottomActions.hidden = false;
    if (posterDownload) {
      posterDownload.href = posterBlobUrl;
      posterDownload.download = "service-buddy-" + campaign.service.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-poster.jpg";
      posterDownload.hidden = false;
    }
    setMarketingStatus("Your finished poster is ready — with a bold headline, your message, business name and call to action.", "success");
  } catch (error) {
    setMarketingStatus(error.message || "Poster generation failed. Please try again.", "error");
  } finally {
    if (posterLoading) {
      posterLoading.classList.remove("is-active");
      posterLoading.hidden = true;
      posterLoading.setAttribute("aria-busy", "false");
    }
    setBusy(posterButton, false, "Designing poster…");
  }
});

posterDownload?.addEventListener("click", (event) => {
  if (!posterDownload.href) return;
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    event.preventDefault();
    window.open(posterDownload.href, "_blank");
  }
});
\nrenderPosterHistory();\n