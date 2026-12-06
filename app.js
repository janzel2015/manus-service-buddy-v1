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
      loadMerchantsForCategory(name);\n      loadMerchantsForCategory(name);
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

const categorySlugMap = {
  "Appliance Repair":"appliance-repair", "Gardening / Gardener":"home-repair",
  "Laundry":"cleaning", "Nail Technician":"beauty-wellness", "Makeup Artist":"beauty-wellness",
  "Driver":"automotive", "Laundry Services":"cleaning", "Cook / Chef":"catering",
  "Carpenter":"home-repair", "Plumber":"plumbing", "Electrician":"electrical", "Painter":"home-repair",
  "House Cleaning":"cleaning", "AC Repair":"air-conditioning", "Hair Stylist":"beauty-wellness",
  "Barber":"beauty-wellness", "Mason":"home-repair", "Welder":"home-repair", "Roofer":"home-repair",
  "Pest Control":"pest-control", "Moving Service":"home-repair", "Car Wash":"automotive",
  "Phone Repair":"it-computer", "Computer Repair":"it-computer", "Tutor":"it-computer",
  "Photographer":"events", "Event Planner":"events", "Tailor":"beauty-wellness",
  "Pet Groomer":"beauty-wellness", "Babysitter":"beauty-wellness", "Massage Therapist":"beauty-wellness",
  "Fitness Trainer":"beauty-wellness", "Locksmith":"home-repair", "Handyman":"home-repair",
  "Flooring":"home-repair", "Window Cleaning":"cleaning", "Pool Service":"home-repair",
  "Car Mechanic":"automotive", "Delivery":"automotive", "Dry Cleaning":"cleaning",
  "Interior Design":"home-repair", "Plastering":"home-repair", "Gardener":"home-repair",
  "Floor Repair":"home-repair", "Roof Repair":"home-repair", "Appliance Install":"appliance-repair",
  "Shoe Repair":"home-repair", "Catering":"catering", "Elder Care":"beauty-wellness",
  "Other Services":""
};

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
      (phone ? '<a href="tel:' + escapeDirectoryText(phone) + '">Call provider</a>' : '') +
      (email ? '<a class="secondary" href="mailto:' + escapeDirectoryText(email) + '">Email</a>' : '') +
      '</div></article>';
  }).join("");
}

async function loadMerchantsForCategory(categoryName) {
  if (!directory || !directoryStatus || !directoryList) return;
  directory.hidden = false;
  directoryTitle.textContent = categoryName ? categoryName + " providers" : "Local service providers";
  directoryStatus.textContent = "Loading providers from Supabase…";
  directoryList.innerHTML = "";
  directory.scrollIntoView({ behavior: "smooth", block: "start" });
  const slug = categorySlugMap[categoryName] || "";
  const query = new URLSearchParams({ limit: "50" });
  if (slug) query.set("category", slug);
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


const menuButton = document.querySelector(".menu-button");
const menu = document.querySelector("#menuDrawer");
const homeView = document.querySelector(".dashboard");
const marketingView = document.querySelector("#marketingView");
const drawerBackdrop = document.querySelector(".drawer-backdrop");
const closeButton = document.querySelector(".drawer-close");

function setDrawerOpen(open) {
  console.log("setDrawerOpen called, open=", open);
  if (!menu || !drawerBackdrop || !menuButton) return;
  if (!open && menu.contains(document.activeElement)) document.activeElement.blur();
  
  menu.classList.toggle("open", open);
  menu.setAttribute("aria-hidden", String(!open));
  // Fix inert handling - use attribute properly
  if (open) {
    menu.removeAttribute("inert");
  } else {
    menu.setAttribute("inert", "");
  }
  menuButton.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("drawer-open", open);
  
  if (open) {
    drawerBackdrop.hidden = false;
    // force reflow then animate
    void drawerBackdrop.offsetWidth;
    requestAnimationFrame(() => drawerBackdrop.classList.add("visible"));
    closeButton?.focus();
  } else {
    drawerBackdrop.classList.remove("visible");
    // hide after animation finishes
    setTimeout(() => {
      if (!menu.classList.contains("open")) {
        drawerBackdrop.hidden = true;
      }
    }, 280);
    if (menuButton.offsetParent !== null) menuButton.focus();
  }
}

if (menuButton && menu) {
  menuButton.addEventListener("click", () => {
    console.log("menuButton clicked, current open=", menu.classList.contains("open"));
    setDrawerOpen(!menu.classList.contains("open"));
  });
} else {
  console.error("menuButton or menuDrawer not found!");
}

closeButton?.addEventListener("click", () => setDrawerOpen(false));
drawerBackdrop?.addEventListener("click", () => setDrawerOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.classList.contains("open")) setDrawerOpen(false);
});
menu?.querySelectorAll(".drawer-link").forEach((item) => item.addEventListener("click", () => {
  menu.querySelector(".drawer-link.selected")?.classList.remove("selected");
  item.classList.add("selected");
  const tab = document.querySelector(`.nav-item[data-tab="${item.dataset.drawerItem}"]`);
  if (tab) {
    document.querySelector(".nav-item.active")?.classList.remove("active");
    tab.classList.add("active");
  }
  homeView.hidden = item.dataset.drawerItem === "AI Marketing";
  marketingView.hidden = item.dataset.drawerItem !== "AI Marketing";
  setDrawerOpen(false);
  if (item.dataset.drawerItem !== "Home" && item.dataset.drawerItem !== "AI Marketing") showToast(`${item.dataset.drawerItem} selected`);
}));
document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => {
  document.querySelector(".nav-item.active")?.classList.remove("active");
  item.classList.add("active");
  homeView.hidden = false;
  marketingView.hidden = true;
  if (item.dataset.tab !== "Home") showToast(`${item.dataset.tab} is ready`);
}));
document.querySelector(".see-all")?.addEventListener("click", () => showToast("No bookings to show yet"));

const marketingStatus = document.querySelector("#marketingStatus");
const captionButton = document.querySelector(".caption-button");
const posterButton = document.querySelector(".create-poster");
const videoButton = document.querySelector(".create-video");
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
    setMarketingStatus(error.message || "Caption generation failed. Please try again.", "error");
  } finally {
    setBusy(captionButton, false, "Writing caption…");
  }
});

posterButton?.addEventListener("click", async () => {
  setBusy(posterButton, true, "Creating poster…");
  videoButton.disabled = true;
  if(captionOutput) captionOutput.hidden = true;
  if (posterDownload) posterDownload.hidden = true;
  setMarketingStatus("Creating your poster with Meta AI…");
  try {
    const result = await requestJson("/api/marketing/poster", getCampaignPayload());
    if (!result.imageDataUrl || !result.imageDataUrl.startsWith("data:image/")) throw new Error("Meta returned an unsupported image format.");
    posterDataUrl = result.imageDataUrl;
    generatedPoster.src = posterDataUrl;
    generatedPoster.hidden = false;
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
    const response = await fetch("/api/marketing/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...getCampaignPayload(), imageDataUrl: posterDataUrl })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Video request failed (${response.status}).`);
    }
    const blob = await response.blob();
    if (!blob.size) throw new Error("Hugging Face returned an empty video.");
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    videoObjectUrl = URL.createObjectURL(blob);
    generatedVideo.src = videoObjectUrl;
    generatedVideo.hidden = false;
    generatedPoster.hidden = true;
    videoDownload.href = videoObjectUrl;
    videoDownload.hidden = false;
    generatedVideo.play().catch(() => {});
    setMarketingStatus("Your video ad is ready to preview or download.", "success");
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
