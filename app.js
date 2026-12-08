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
    Subscription: workspaceCard("Subscription & credits", "The current screen displays demo credit balances. Billing and plan purchases are not connected yet.", '<div class="workspace-stats"><div><strong>8</strong><span>Poster credits</span></div><div><strong>4</strong><span>Video credits</span></div></div><button type="button" data-action="go-marketing">Create a marketing ad</button>'),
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
const captionButton = document.querySelector(".caption-button");
const posterButton = document.querySelector(".create-poster");
const videoButton = document.querySelector("#createVideoAction");
const serviceSelect = document.querySelector("#serviceSelect");
const promptField = document.querySelector("#posterPrompt");
const generatedPoster = document.querySelector("#generatedPoster");
const generatedVideo = document.querySelector("#generatedVideo");
const captionOutput = document.querySelector("#captionOutput");
const videoDownload = document.querySelector("#videoDownload");
const posterDownload = document.querySelector("#posterDownload");
let posterDataUrl = "";
let posterBlobUrl = "";
function dataUrlToBlobUrl(dataUrl) {
  const comma = dataUrl.indexOf(",");
  const metaData = dataUrl.slice(5, comma);
  const mime = metaData.split(";")[0] || "image/webp";
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}
let videoObjectUrl = "";

async function createBrowserAnimatedVideo(posterDataUrl) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("This browser cannot create a video fallback. Please use an updated Chrome browser.");
  }
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the generated poster for animation."));
    img.src = posterDataUrl;
  });
  const maxWidth = 720;
  const maxHeight = 1280;
  const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const width = Math.max(2, Math.round(image.naturalWidth * scale / 2) * 2);
  const height = Math.max(2, Math.round(image.naturalHeight * scale / 2) * 2);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Could not initialize the video canvas.");
  const stream = canvas.captureStream(24);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm;codecs=vp8";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2500000 });
  const chunks = [];
  recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
  const stopped = new Promise((resolve, reject) => {
    recorder.onstop = resolve;
    recorder.onerror = () => reject(new Error("Browser video recording failed."));
  });
  const duration = 6000;
  let startedAt = 0;
  const draw = (now) => {
    if (!startedAt) startedAt = now;
    const progress = Math.min(1, (now - startedAt) / duration);
    const zoom = 1 + 0.07 * progress;
    const drawWidth = width * zoom;
    const drawHeight = height * zoom;
    context.fillStyle = "#101827";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    if (progress < 1) requestAnimationFrame(draw);
    else recorder.stop();
  };
  recorder.start(200);
  requestAnimationFrame(draw);
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  const blob = new Blob(chunks, { type: "video/webm" });
  if (!blob.size) throw new Error("The browser produced an empty video.");
  return blob;
}

function setMarketingStatus(message, state = "info") {
  if(!marketingStatus) return;
  marketingStatus.textContent = message;
  marketingStatus.dataset.state = state;
  marketingStatus.hidden = !message;
}

function setBusy(button, busy, label) {
  if(!button) return;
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
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

function getCampaignPayload() {
  const prompt = promptField?.value.trim() || "";
  if (!prompt) throw new Error("Add a short campaign brief first.");
  return { service: serviceSelect?.value || "", prompt };
}


/* Reference-style preset prompt chips and campaign cards */
suggestionsWrap?.addEventListener("click", (event) => {
  const chip = event.target.closest("[data-prompt]");
  if (!chip || !promptField) return;
  promptField.value = String(chip.dataset.prompt || "").slice(0, 200);
  updatePromptCount();
  promptField.focus();
});
document.querySelectorAll(".mk-showcase-card [data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    if (promptField) {
      promptField.value = String(button.dataset.prompt || "").slice(0, 200);
      updatePromptCount();
      promptField.focus();
      showToast("Ad idea added to your campaign");
    }
  });
});

/* AI prompt suggestions and live character counter */
const aiSuggestButton = document.querySelector("#aiSuggestBtn");
const suggestionsWrap = document.querySelector("#promptSuggestions");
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
    suggestionsStatus.textContent = "Generating ideas with Meta AI…";
    suggestionsStatus.classList.remove("is-error");
  }
  suggestionsWrap?.querySelectorAll(".mk-chip").forEach((chip) => chip.remove());
  try {
    const result = await requestJson("/api/marketing/suggest", {
      service: serviceSelect?.value || "General Services",
      business: localStorage.getItem("sb-profile-name") || "Kap Carpentry",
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
    if (suggestionsStatus) suggestionsStatus.textContent = "Choose an idea to use it in your ad.";
  } catch (error) {
    const service = serviceSelect?.value || "General Services";
    const business = localStorage.getItem("sb-profile-name") || "Your Business";
    const ideas = [
      { label: service + " · free estimate", prompt: business + " — professional " + service.toLowerCase() + ". Ask us for a free estimate today!" },
      { label: "Quality service", prompt: "Choose " + business + " for reliable " + service.toLowerCase() + ". Message us to get started." },
      { label: "Transform your space", prompt: business + " can help with your " + service.toLowerCase() + " project. Contact us today!" },
      { label: "Book a consultation", prompt: "Need " + service.toLowerCase() + "? Talk to " + business + " and discuss your project today." }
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
      suggestionsStatus.textContent = "AI suggestions are temporarily unavailable. Showing ready-to-use ideas instead.";
      suggestionsStatus.classList.add("is-error");
    }
  } finally {
    setBusy(aiSuggestButton, false, "Thinking…");
  }
});

captionButton?.addEventListener("click", async () => {
  setBusy(captionButton, true, "Writing caption…");
  if(captionOutput) captionOutput.hidden = true;
  if (posterDownload) posterDownload.hidden = true;
  setMarketingStatus("Generating your caption and hashtags…");
  try {
    const result = await requestJson("/api/marketing/caption", getCampaignPayload());
    if(captionOutput) captionOutput.textContent = result.caption;
    if(captionOutput) captionOutput.hidden = false;
    setMarketingStatus("Caption and hashtags are ready.", "success");
  } catch (error) {
    const service = serviceSelect?.value || "local services";
    const business = localStorage.getItem("sb-profile-name") || "Your Business";
    const brief = promptField?.value.trim() || "Quality service and dependable results.";
    const hashtag = service.replace(/[^a-z0-9]/gi, "");
    if (captionOutput) {
      captionOutput.textContent = business + " is ready to help with " + service.toLowerCase() + "! " + brief + " Message us today to discuss your project. #" + hashtag + " #LocalServices #ContactUs";
      captionOutput.hidden = false;
    }
    setMarketingStatus("AI caption service is unavailable right now. A ready-to-edit caption draft is shown instead.", "error");
  } finally {
    setBusy(captionButton, false, "Writing caption…");
  }
});

posterButton?.addEventListener("click", async () => {
  setBusy(posterButton, true, "Creating poster…");
  const posterLoading = document.querySelector("#posterLoading");
  if (posterLoading) posterLoading.hidden = false;
  const promoPreview = document.querySelector("#promoPreview");
  if (promoPreview) promoPreview.hidden = true;
  videoButton.disabled = true;
  if(captionOutput) captionOutput.hidden = true;
  if (posterDownload) posterDownload.hidden = true;
  setMarketingStatus("Creating your poster with Meta AI…");
  try {
    const result = await requestJson("/api/marketing/poster", getCampaignPayload());
    if (!result.imageDataUrl || !result.imageDataUrl.startsWith("data:image/")) throw new Error("Meta returned an unsupported image format.");
    posterDataUrl = result.imageDataUrl;
    const promoPreview = document.querySelector("#promoPreview");
    const posterLoading = document.querySelector("#posterLoading");
    const videoCard = document.querySelector("#videoCard");
    const bottomActions = document.querySelector("#bottomActions");
    if (posterLoading) posterLoading.hidden = true;
    if (promoPreview) promoPreview.hidden = false;
    if (videoCard) videoCard.hidden = false;
    if (bottomActions) bottomActions.hidden = false;
    generatedPoster.src = posterDataUrl;
    generatedPoster.hidden = false;
    const fallback = document.querySelector("#promoFallback");
    if (fallback) fallback.hidden = true;
    generatedVideo?.pause();
    generatedVideo.hidden = true;
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = "";
    videoDownload.hidden = true;
    if (posterBlobUrl) URL.revokeObjectURL(posterBlobUrl);
    posterBlobUrl = dataUrlToBlobUrl(posterDataUrl);
    posterDownload.href = posterBlobUrl;
    posterDownload.hidden = false;
    videoButton.disabled = false;
    setMarketingStatus("Poster is ready. You can now animate it into a video.", "success");
  } catch (error) {
    const posterLoading = document.querySelector("#posterLoading");
    if (posterLoading) posterLoading.hidden = true;
    setMarketingStatus(error.message || "Poster generation failed. Please try again.", "error");
  } finally {
    setBusy(posterButton, false, "Creating poster…");
  }
});

videoButton?.addEventListener("click", async () => {
  if (!posterDataUrl) {
    setMarketingStatus("Create a poster before generating a video.", "error");
    return;
  }
  setBusy(videoButton, true, "Creating video…");
  setMarketingStatus("Animating your poster with Hugging Face. This can take a little while…");
  try {
    let blob;
    let usedBrowserFallback = false;
    try {
      const response = await fetch("/api/marketing/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...getCampaignPayload(), imageDataUrl: posterDataUrl })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Video request failed (${response.status}).`);
      }
      blob = await response.blob();
      if (!blob.size) throw new Error("The video provider returned an empty video.");
    } catch (providerError) {
      usedBrowserFallback = true;
      setMarketingStatus("AI video provider is unavailable or out of credits. Creating a simple animated video in your browser…", "info");
      blob = await createBrowserAnimatedVideo(posterDataUrl);
    }
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = URL.createObjectURL(blob);
    const promoPreview = document.querySelector("#promoPreview");
    if (promoPreview) promoPreview.hidden = false;
    generatedVideo.src = videoObjectUrl;
    generatedVideo.hidden = false;
    generatedPoster.hidden = true;
    videoDownload.href = videoObjectUrl;
    videoDownload.hidden = false;
    generatedVideo.play().catch(() => {});
    videoDownload.download = blob.type.includes("webm") ? "service-buddy-promo.webm" : "service-buddy-promo.mp4";
    setMarketingStatus(
      usedBrowserFallback
        ? "Your poster has been turned into a simple animated video in your browser. (AI motion generation is unavailable.)"
        : "Your AI-generated video ad is ready to preview or download.",
      "success"
    );
  } catch (error) {
    setMarketingStatus(error.message || "Video generation failed. Please try again.", "error");
  } finally {
    setBusy(videoButton, false, "Creating video…");
  }
});

generatedVideo?.addEventListener("ended", () => {
  generatedVideo.hidden = true;
  generatedPoster.hidden = false;
});
document.querySelector(".marketing-add")?.addEventListener("click", () => showToast("Use the campaign brief and service selector to customize your ad"));

posterDownload?.addEventListener("click", (e) => { if (!posterDownload.href) return; if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) { e.preventDefault(); window.open(posterDownload.href, "_blank"); } });
