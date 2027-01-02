// Favicon: use logo.png so browser stops 404ing on /favicon.ico
(function(){ if(!document.querySelector('link[rel~="icon"]')){ var l=document.createElement('link'); l.rel='icon'; l.type='image/png'; l.href='/assets/logo.png'; document.head.appendChild(l); } })();
const categories = [
  ["Carpenter", "/public/icons/50_carpenter_256.webp", "#ed9b46"],
  ["Plumber", "/public/icons/01_plumbing_256.webp", "#48b9db"],
  ["Electrician", "/public/icons/02_electrician_256.webp", "#f4c644"],
  ["Barber", "/public/icons/03_barber_256.webp", "#6f87d8"],
  ["Massage Therapist", "/public/icons/04_massage_256.webp", "#84bd96"],
  ["House Cleaning", "/public/icons/05_cleaning_256.webp", "#47c4b4"],
  ["Aircon Technician", "/public/icons/06_air_conditioning_256.webp", "#68a8eb"],
  ["Painter", "/public/icons/07_painting_256.webp", "#e9785b"],
  ["Appliance Repair", "/public/icons/08_appliance_repair_256.webp", "#71839e"],
  ["Gardening / Gardener", "/public/icons/09_gardening_256.webp", "#19c861"],
  ["Nail Technician", "/public/icons/10_nail_technician_256.webp", "#eb69b2"],
  ["Makeup Artist", "/public/icons/11_makeup_artist_256.webp", "#dc2074"],
  ["Laundry Services", "/public/icons/12_laundry_256.webp", "#377deb"],
  ["Motorcycle Mechanic", "/public/icons/13_motorcycle_repair_256.webp", "#d4755c"],
  ["Pest Control", "/public/icons/14_pest_control_256.webp", "#83bd61"],
  ["Roofer", "/public/icons/15_roofing_256.webp", "#c58b42"],
  ["Welder", "/public/icons/16_welding_256.webp", "#d68d35"],
  ["Mason / Concrete Worker", "/public/icons/17_masonry_256.webp", "#a98b70"],
  ["Tile Installer", "/public/icons/18_tile_installation_256.webp", "#b99a6b"],
  ["Glass and Aluminum Installer", "/public/icons/19_glass_and_aluminum_installation_256.webp", "#79b9d6"],
  ["Locksmith", "/public/icons/20_locksmith_256.webp", "#c7a34c"],
  ["Furniture Maker", "/public/icons/21_furniture_making_256.webp", "#bd8a52"],
  ["Handyman", "/public/icons/22_handyman_256.webp", "#d39b45"],
  ["CCTV Installer", "/public/icons/23_cctv_installation_256.webp", "#6d9cce"],
  ["Solar Panel Installer", "/public/icons/24_solar_panel_installation_256.webp", "#e2b64e"],
  ["Hair Stylist", "/public/icons/26_hair_styling_256.webp", "#d88aab"],
  ["Facial / Skin Care Therapist", "/public/icons/27_facial_and_skincare_256.webp", "#c991b6"],
  ["Eyelash Technician", "/public/icons/28_eyelash_extension_256.webp", "#b88acb"],
  ["Eyebrow / Microblading Artist", "/public/icons/29_eyebrow_and_microblading_256.webp", "#c69a77"],
  ["Personal Trainer", "/public/icons/25_personal_training_256.webp", "#d18b43"],
  ["Yoga Instructor", "/public/icons/30_yoga_256.webp", "#83bd96"],
  ["Home Caregiver", "/public/icons/31_home_caregiving_256.webp", "#d6ae72"],
  ["Private Tutor", "/public/icons/32_private_tutoring_256.webp", "#6e9bd2"],
  ["Music Teacher", "/public/icons/33_music_lessons_256.webp", "#a78bd1"],
  ["Language Tutor", "/public/icons/34_language_tutoring_256.webp", "#76b8bd"],
  ["Computer Technician", "/public/icons/35_computer_repair_256.webp", "#6f9fca"],
  ["Graphic Designer", "/public/icons/36_graphic_design_256.webp", "#cf8ab5"],
  ["Video Editor", "/public/icons/37_video_editing_256.webp", "#b58bd1"],
  ["Photographer", "/public/icons/38_photography_256.webp", "#c6a15d"],
  ["Virtual Assistant", "/public/icons/39_virtual_assistant_256.webp", "#72a6bc"],
  ["Private Driver", "/public/icons/40_private_driving_256.webp", "#7fa3cb"],
  ["Delivery / Errand Service", "/public/icons/41_delivery_and_errands_256.webp", "#d49b4b"],
  ["Pet Groomer", "/public/icons/42_pet_grooming_256.webp", "#c58b68"],
  ["Pet Sitter", "/public/icons/43_pet_sitting_256.webp", "#c58b68"],
  ["Dog Trainer", "/public/icons/44_dog_training_256.webp", "#c58b68"],
  ["Event Planner", "/public/icons/45_event_planning_256.webp", "#d58aaf"],
  ["Caterer", "/public/icons/46_catering_256.webp", "#c99a5a"],
  ["Home Baker", "/public/icons/47_home_baking_256.webp", "#d99eaf"],
  ["Tailor / Dressmaker", "/public/icons/48_tailoring_and_dressmaking_256.webp", "#a98bd0"],
  ["Shoe and Bag Repair", "/public/icons/49_shoe_and_bag_repair_256.webp", "#bd8b58"]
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
  // Construct carousel nodes off-DOM and attach each collection once.
  // This avoids repeated live-tree layout/style recalculation during startup.
  const pagesFragment = document.createDocumentFragment();
  const dotsFragment = document.createDocumentFragment();
  for (let page = 0; page < pageCount; page += 1) {
    const pageElement = document.createElement("div");
    pageElement.className = "category-page";
    pageElement.setAttribute("role", "group");
    pageElement.setAttribute("aria-label", `Category page ${page + 1} of ${pageCount}`);
    categories.slice(page * perPage, (page + 1) * perPage).forEach(([name, iconUrl]) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "category-card";
      card.setAttribute("aria-label", `${name} category`);
      card.setAttribute("data-merchant-category", name);
      card.innerHTML = `<img class="category-icon" src="${iconUrl}" alt="" aria-hidden="true" loading="lazy">`;
      card.addEventListener("click", () => {
        track.querySelector(".category-card.selected")?.classList.remove("selected");
        card.classList.add("selected");
        showToast(`${name} selected`);
        loadMerchantsForCategory(name);
      });
      pageElement.append(card);
    });
    pagesFragment.append(pageElement);
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "page-dot";
    dot.setAttribute("aria-label", `Go to category page ${page + 1}`);
    dot.addEventListener("click", () => setCurrentPage(page, true));
    dotsFragment.append(dot);
  }
  track.append(pagesFragment);
  pagination.append(dotsFragment);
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

const demoServiceGallery = [
{url:"/merchant-galler/carpenter/carpenter-1.jpg",caption:"Carpentry sample project"},
{url:"/merchant-galler/carpenter/carpenter-2.jpg",caption:"Carpentry finish example"},
{url:"/merchant-galler/carpenter/carpenter-3.jpg",caption:"Carpentry portfolio sample"}
];
const merchantGalleryFolders = new Set([
  "aircon-technician","appliance-repair","barber","carpenter","caterer","cctv-installer",
  "computer-technician","delivery-errand-service","dog-trainer","electrician","event-planner",
  "eyebrow-microblading-artist","eyelash-technician","facial-skin-care-therapist",
  "furniture-maker","gardening-gardener","glass-and-aluminum-installer","graphic-designer",
  "hair-stylist","handyman","home-baker","home-caregiver","house-cleaning","language-tutor",
  "laundry-services","locksmith","makeup-artist","mason-concrete-worker","massage-therapist",
  "motorcycle-mechanic","music-teacher","nail-technician","painter","personal-trainer",
  "pest-control","pet-groomer","pet-sitter","photographer","plumber","private-driver",
  "private-tutor","roofer","shoe-and-bag-repair","solar-panel-installer","tailor-dressmaker",
  "tile-installer","video-editor","virtual-assistant","welder","yoga-instructor"
]);
const merchantGalleryFolderOverrides = {
  "gardening / gardener":"gardening-gardener",
  "facial / skin care therapist":"facial-skin-care-therapist",
  "eyebrow / microblading artist":"eyebrow-microblading-artist",
  "delivery / errand service":"delivery-errand-service",
  "mason / concrete worker":"mason-concrete-worker",
  "tailor / dressmaker":"tailor-dressmaker"
};
function normalizeMerchantGalleryFolder(value) {
  return String(value || "").trim().toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
function getMerchantGalleryFolder(merchantOrCategory) {
  const merchant = merchantOrCategory || {};
  const category = merchant.category || merchant;
  const categorySlug = normalizeMerchantGalleryFolder(category.slug || "");
  if (merchantGalleryFolders.has(categorySlug)) return categorySlug;
  const categoryName = String(category.name || merchant.name || "").trim().toLowerCase();
  const mappedCategory = merchantGalleryFolderOverrides[categoryName] || normalizeMerchantGalleryFolder(categoryName);
  if (merchantGalleryFolders.has(mappedCategory)) return mappedCategory;
  // Broad directory categories such as "Home Repair" may contain several
  // service types. Use the merchant's actual service name for its portfolio.
  for (const service of (Array.isArray(merchant.services) ? merchant.services : [])) {
    const serviceName = typeof service === "string" ? service : service?.name;
    const serviceFolder = normalizeMerchantGalleryFolder(serviceName);
    if (merchantGalleryFolders.has(serviceFolder)) return serviceFolder;
  }
  return "";
}
function getMerchantDemoGallery(merchantOrCategory) {
  const folder = getMerchantGalleryFolder(merchantOrCategory) || "carpenter";
  const category = merchantOrCategory?.category || merchantOrCategory || {};
  const label = String(category.name || merchantOrCategory?.name || "Service").trim();
  return [1,2,3].map((number) => ({
    url: "/merchant-galler/" + encodeURIComponent(folder) + "/" + encodeURIComponent(folder) + "-" + number + ".jpg",
    caption: label + " sample portfolio " + number,
    is_demo: true
  }));
}
function renderMerchantCards(merchants) {
 if (!directoryList) return;
 if (!merchants.length) { directoryList.innerHTML=""; directoryStatus.textContent="No providers found in this category yet. Try another category."; return; }
 directoryStatus.textContent=merchants.length+" provider"+(merchants.length===1?"":"s")+" found";
 directoryList.innerHTML=merchants.map((merchant)=>{
  const services=Array.isArray(merchant.services)?merchant.services:[];
  const demoGallery=getMerchantDemoGallery(merchant);
  const gallery=Array.isArray(merchant.gallery)&&merchant.gallery.length?merchant.gallery:demoGallery;
  const serviceNames=services.slice(0,3).map((service)=>escapeDirectoryText(service.name)).join(" · ");
  const location=[merchant.city,merchant.province].filter(Boolean).map(escapeDirectoryText).join(", ");
  const phone=String(merchant.phone||"").replace(/[^+0-9]/g,"");
  const email=String(merchant.email||"");
  // Prefer the merchant's saved logo URL; otherwise match the uploaded PNG by slug.
  const savedPhoto=String(merchant.logo_url||"").trim();
  const slug=String(merchant.slug||"").trim().toLowerCase();
  const profilePath=savedPhoto || (slug ? "/profile/"+encodeURIComponent(slug)+".png" : "");
  const isAbsolutePhoto=profilePath.startsWith("http://") || profilePath.startsWith("https://") || profilePath.startsWith("//") || profilePath.startsWith("data:");
  const photo=isAbsolutePhoto ? profilePath : (profilePath ? "/"+profilePath.split("/").filter(Boolean).join("/") : "");
  const initials=String(merchant.name||"Pro").trim().split(" ").slice(0,2).map((part)=>part.charAt(0)).join("").toUpperCase();
  const fullName=String(merchant.name||"Service Pro").trim();
  const nameParts=fullName.split(" ").filter(Boolean);
  const shortName=nameParts.length>1?nameParts[0]+" "+nameParts[nameParts.length-1].charAt(0)+".":fullName;
  const priceService=services.find((service)=>service.price!==null&&service.price!==undefined&&service.price!=="");
  const price=priceService?'<span class="pro-price">₱'+Number(priceService.price).toLocaleString("en-PH")+(priceService.price_unit?'/'+escapeDirectoryText(priceService.price_unit):"")+'</span>':"";
  const profile=photo?'<img class="pro-avatar" loading="lazy" src="'+escapeDirectoryText(photo)+'" alt="'+escapeDirectoryText(merchant.name)+' profile photo" onerror="this.hidden=true;this.nextElementSibling.hidden=false">':"";
  const avatar='<div class="pro-avatar-wrap">'+profile+'<span class="pro-avatar-fallback" '+(photo?'hidden':"")+'>'+escapeDirectoryText(initials||"P")+'</span>'+(merchant.is_verified?'<span class="pro-verified" aria-label="Verified provider">✓</span>':"")+'</div>';
  const profileData={id:merchant.id,publicId:merchant.public_id||"",name:fullName,category:merchant.category?.name||"Service provider",description:merchant.description||serviceNames||"Professional local service",city:merchant.city||"",province:merchant.province||"",phone,verified:!!merchant.is_verified,services:services.map((item)=>({name:item.name||"Service",price:item.price??null,price_unit:item.price_unit||""})),gallery};
  const profileJson=escapeDirectoryText(JSON.stringify(profileData));
  const profileButton='<button type="button" class="pro-profile-trigger" aria-label="View '+escapeDirectoryText(fullName)+' profile" data-merchant-profile="'+profileJson+'">'+avatar+'<span class="pro-profile-hint">View profile</span></button>';
  const galleryButton='<button type="button" class="pro-gallery-btn" aria-label="View '+escapeDirectoryText(merchant.name)+' gallery" data-merchant-profile="'+profileJson+'"><span aria-hidden="true">▫</span><small>GALLERY</small></button>';
  return '<article class="directory-card pro-card">'+profileButton+'<div class="pro-details"><h3 title="'+escapeDirectoryText(fullName)+'"><button type="button" class="pro-name-trigger" aria-label="View '+escapeDirectoryText(fullName)+' profile" data-merchant-profile="'+profileJson+'"><span class="pro-short-name">'+escapeDirectoryText(shortName)+'</span><span class="pro-category"> · '+escapeDirectoryText(merchant.category?.name||"Service provider")+'</span></button></h3><p class="pro-subtitle">'+escapeDirectoryText(merchant.description||serviceNames||"Professional local service")+'</p>'+(location?'<p class="pro-location">• '+location+'</p>':"")+'<div class="pro-actions"><button type="button" class="book-merchant-btn" data-book-merchant="'+escapeDirectoryText(merchant.id)+'" data-merchant-name="'+escapeDirectoryText(merchant.name)+'" data-services="'+escapeDirectoryText(JSON.stringify(services.map((item)=>item.name)))+'" data-gallery="'+escapeDirectoryText(JSON.stringify(gallery))+'">Book Now</button>'+(phone?'<button type="button" class="pro-call-btn" data-call-phone="'+escapeDirectoryText(phone)+'">Call provider</button>':"")+(price||"")+'</div></div>'+galleryButton+'</article>';
 }).join("");
}


async function getCustomerAccessToken() {
  try {
    if (customerSupabase) {
      const { data } = await customerSupabase.auth.getSession();
      const live = data?.session;
      if (live?.access_token) {
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem("sb-auth-session") || "{}"); } catch {}
        localStorage.setItem("sb-auth-session", JSON.stringify({
          ...saved,
          access_token: live.access_token,
          refresh_token: live.refresh_token || saved.refresh_token || null,
          token_type: live.token_type || "bearer",
          expires_at: live.expires_at || null,
          user: live.user || saved.user,
          account_type: saved.account_type || "customer"
        }));
        return live.access_token;
      }
    }
    const saved = JSON.parse(localStorage.getItem("sb-auth-session") || "{}");
    return saved.access_token || null;
  } catch {
    return null;
  }
}

async function fetchServerFavorites() {
  const token = await getCustomerAccessToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/merchants?resource=favorites", {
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

async function getCustomerFavorites() {
  const serverFavs = await fetchServerFavorites();
  if (serverFavs !== null) {
    serverFavoritesCache = serverFavs;
    localStorage.setItem("sb-customer-favorites", JSON.stringify(serverFavs));
    return serverFavs;
  }
  try { const value = JSON.parse(localStorage.getItem("sb-customer-favorites") || "[]"); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function getLocalFavorites() {
  if (Array.isArray(serverFavoritesCache)) return serverFavoritesCache;
  try { const v = JSON.parse(localStorage.getItem("sb-customer-favorites") || "[]"); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function isMerchantFavorite(id) {
  const favs = getLocalFavorites();
  return Array.isArray(favs) && favs.some((item) => String(item.id) === String(id));
}
async function toggleMerchantFavorite(profile) {
  const token = await getCustomerAccessToken();
  const currentlyFav = isMerchantFavorite(profile.id);

  if (token) {
    try {
      const method = currentlyFav ? "DELETE" : "POST";
      const url = "/api/merchants?resource=favorites" + (currentlyFav ? "&merchantId=" + encodeURIComponent(profile.id) : "");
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

  const favorites = [...getLocalFavorites()];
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
function renderCustomerProfile() {
  let user = {};
  try { user = JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user || {}; } catch {}
  const metadata = user.user_metadata || {};
  const name = metadata.full_name || metadata.name || user.email?.split("@")[0] || "Customer";
  const email = user.email || "";
  const avatar = metadata.avatar_url || metadata.picture || metadata.photo_url || "";
  const initials = String(name).trim().split(/\s+/).slice(0,2).map(part => part[0] || "").join("").toUpperCase() || "C";
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
    '<section class="workspace-card customer-profile-card"><div class="customer-profile-heading"><span class="customer-profile-eyebrow">CUSTOMER ACCOUNT</span><h2>My Profile</h2><p>Your Google account details.</p></div><div class="customer-profile-identity">' +
    (avatar ? '<img class="customer-profile-avatar" src="' + escapeDirectoryText(avatar) + '" alt="Your Google profile photo">' : '<div class="customer-profile-avatar customer-profile-initials" aria-hidden="true">' + escapeDirectoryText(initials) + '</div>') +
    '<div class="customer-profile-details"><strong>' + escapeDirectoryText(name) + '</strong><span>' + escapeDirectoryText(email) + '</span><small><span class="customer-profile-google-mark">G</span> Signed in with Google</small></div></div>' +
    '<section class="customer-theme-settings" aria-labelledby="customerThemeTitle"><h3 id="customerThemeTitle">Dashboard Theme</h3><p>Choose a color style. Your selection stays saved on this device.</p><div class="customer-theme-list" role="radiogroup" aria-label="Customer dashboard theme">' +
    [['original','Original (Default)','original'],['navy-gold','Premium Navy & Gold','navy-gold'],['royal-purple-gold','Royal Purple & Gold','royal-purple-gold'],['emerald-luxury','Emerald Luxury','emerald-luxury'],['midnight-gold','Midnight Black & Gold','midnight-gold'],['burgundy-rose-gold','Burgundy & Rose Gold','burgundy-rose-gold'],['sapphire-silver','Sapphire & Silver','sapphire-silver'],['teal-premium','Teal Premium','teal-premium']].map(([value,label,dot]) => '<label class="customer-theme-option"><input type="radio" name="customerTheme" value="' + value + '"' + (getCustomerTheme() === value ? ' checked' : '') + '><span class="customer-theme-dot ' + dot + '" aria-hidden="true"></span><span>' + label + '</span><span class="customer-theme-check" aria-hidden="true">✓</span></label>').join('') +
    '</div></section>' +
    '<div class="customer-profile-actions"><button type="button" data-action="go-home">Browse services</button><button type="button" class="customer-profile-signout" data-action="customer-signout">Sign out</button></div></section>' +
    (!isMerchantDashboard() ? getMerchantRecruitCardHtml() : "");
  workspaceView.hidden = false; homeView.hidden = true; marketingView.hidden = true;
}
async function renderCustomerFavorites() {
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
    '<section class="workspace-card"><h2>My Favorites</h2><p>Your saved service providers synced across your account and devices.</p>' +
    '<div id="customerFavoritesList"><div class="workspace-empty"><strong>Loading favorites…</strong><span>Please wait while we retrieve your saved providers.</span></div></div>' +
    '</section>';
  workspaceView.hidden = false; homeView.hidden = true; marketingView.hidden = true;

  const favorites = await getCustomerFavorites();
  const container = workspaceView.querySelector("#customerFavoritesList");
  if (!container) return;

  if (!favorites.length) {
    container.innerHTML = '<div class="workspace-empty"><strong>No favorites saved yet</strong><span>Browse service providers and tap the heart to save them across your account.</span></div>';
    return;
  }

  container.innerHTML = '<div class="customer-favorites-list">' + favorites.map((item) => '<article class="customer-favorite-row"><div><strong>' + escapeDirectoryText(item.name) + '</strong><small>' + escapeDirectoryText(item.category) + (item.city ? ' · ' + escapeDirectoryText(item.city) : '') + '</small></div><button type="button" data-remove-favorite="' + escapeDirectoryText(item.id) + '">Remove</button></article>').join("") + '</div>';
}

async function renderCustomerBookings() {
  const allowed = await customerHasSession();
  if (!allowed) {
    workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
      '<section class="workspace-card"><h2>My Bookings</h2><p>Sign in with Google to view your booking history, track job statuses, and manage your requests.</p>' +
      '<div style="display:flex;justify-content:center;padding:20px 0;"><button type="button" class="booking-submit customer-google-signin-btn" style="width:auto;padding:14px 24px;">Sign in with Google to View Bookings</button></div>' +
      '</section>';
    workspaceView.hidden = false; homeView.hidden = true; marketingView.hidden = true;
    workspaceView.querySelector(".customer-google-signin-btn")?.addEventListener("click", () => showCustomerLogin({ type: "bookings" }));
    return;
  }

  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Home</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' +
    '<section class="workspace-card customer-bookings-card"><h2>My Bookings</h2><p>Track your pending, confirmed, completed, and cancelled service appointments.</p>' +
    '<div class="bookings-filter-tabs" style="display:flex;gap:8px;margin-bottom:16px;overflow-x:auto;padding-bottom:4px">' +
    '<button type="button" class="booking-filter-tab active" data-filter="all">All</button>' +
    '<button type="button" class="booking-filter-tab" data-filter="pending">Pending</button>' +
    '<button type="button" class="booking-filter-tab" data-filter="confirmed">Confirmed</button>' +
    '<button type="button" class="booking-filter-tab" data-filter="completed">Completed</button>' +
    '<button type="button" class="booking-filter-tab" data-filter="cancelled">Cancelled</button>' +
    '</div>' +
    '<div id="customerBookingsList" class="customer-bookings-list"><div class="workspace-empty"><strong>Loading your bookings…</strong><span>Please wait while we retrieve your job history.</span></div></div>' +
    '</section>';
  workspaceView.hidden = false; homeView.hidden = true; marketingView.hidden = true;

  try {
    const accessToken = await getCustomerAccessToken();
    if (!accessToken) throw new Error("Please sign in again.");
    const response = await fetch("/api/bookings", {
      headers: { "Authorization": "Bearer " + accessToken, "Accept": "application/json" },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load bookings.");
    const bookings = Array.isArray(data.bookings) ? data.bookings : [];
    window._customerBookingsCache = bookings;
    displayCustomerBookings(bookings, "all");
  } catch (error) {
    const container = workspaceView.querySelector("#customerBookingsList");
    if (container) {
      container.innerHTML = '<div class="workspace-empty"><strong>Bookings unavailable</strong><span>' + escapeDirectoryText(error.message || "Could not load bookings.") + '</span></div>';
    }
  }

  workspaceView.querySelector(".bookings-filter-tabs")?.addEventListener("click", (event) => {
    const tab = event.target.closest(".booking-filter-tab");
    if (!tab) return;
    workspaceView.querySelectorAll(".booking-filter-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const filter = tab.dataset.filter || "all";
    displayCustomerBookings(window._customerBookingsCache || [], filter);
  });

  workspaceView.querySelector("#customerBookingsList")?.addEventListener("click", async (event) => {
    const cancelBtn = event.target.closest("[data-cancel-booking]");
    if (cancelBtn) {
      const bookingId = cancelBtn.dataset.cancelBooking;
      if (!confirm("Are you sure you want to cancel this booking?")) return;
      cancelBtn.disabled = true;
      cancelBtn.textContent = "Cancelling…";
      try {
        const accessToken = await getCustomerAccessToken();
        if (!accessToken) throw new Error("Please sign in again.");
        const res = await fetch("/api/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + accessToken },
          body: JSON.stringify({ bookingId, action: "cancel" })
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(resData.error || "Could not cancel booking.");
        showToast("Booking cancelled successfully");
        renderCustomerBookings();
      } catch (err) {
        showToast(err.message || "Failed to cancel booking.");
        cancelBtn.disabled = false;
        cancelBtn.textContent = "Cancel Booking";
      }
      return;
    }

    const rebookBtn = event.target.closest("[data-rebook-merchant]");
    if (rebookBtn) {
      const merchantId = rebookBtn.dataset.rebookMerchant;
      const merchantName = rebookBtn.dataset.merchantName || "Service provider";
      const serviceName = rebookBtn.dataset.serviceName || "General Service";
      const tempBtn = document.createElement("button");
      tempBtn.dataset.bookMerchant = merchantId;
      tempBtn.dataset.merchantName = merchantName;
      tempBtn.dataset.services = JSON.stringify([serviceName]);
      openBookingDialog(tempBtn);
    }
  });
}

function displayCustomerBookings(bookings, filter) {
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

  container.innerHTML = '<div class="customer-bookings-grid" style="display:grid;gap:14px;">' + filtered.map(b => {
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

    return '<article class="customer-booking-item" style="padding:16px;border:1px solid rgba(255,255,255,.12);border-radius:14px;background:#141b3d;display:grid;gap:10px;">' +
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
      (canCancel ? '<button type="button" data-cancel-booking="' + escapeDirectoryText(b.id || "") + '" style="padding:8px 14px;border:1px solid rgba(239,68,68,.4);background:rgba(239,68,68,.15);color:#fca5a5;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Cancel Booking</button>' : '') +
      (canRebook ? '<button type="button" data-rebook-merchant="' + escapeDirectoryText(b.merchant_id || "") + '" data-merchant-name="' + escapeDirectoryText(merchantName) + '" data-service-name="' + escapeDirectoryText(b.service_name || "General Service") + '" style="padding:8px 14px;border:0;background:linear-gradient(100deg,#078879,#0b9c8d);color:#fff;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Rebook Service</button>' : '') +
      '</div>' +
      '</article>';
  }).join("") + '</div>';
}


/* Customer Google login gate for booking and calling */
let customerSupabase = null;
let customerAuthReady = false;
let pendingCustomerAction = null;
let customerLoginPopup = null;

function initCustomerAuth() {
  const cfg = window.SB_CONFIG || {};
  if (!window.supabase?.createClient || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;
  try {
    customerSupabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    customerSupabase.auth.getSession().then(() => { customerAuthReady = true; }).catch(() => { customerAuthReady = true; });
    customerSupabase.auth.onAuthStateChange((event, session) => {
      if (session?.user && event === "INITIAL_SESSION") {
        try {
          const savedType = JSON.parse(localStorage.getItem("sb-auth-session") || "{}").account_type;
          if (savedType === "merchant") {
            saveMerchantGoogleSession(session);
            navigateTo("Home");
          } else if (savedType === "customer" && isGoogleCustomerSession(session)) {
            saveCustomerGoogleSession(session);
          }
        } catch {}
      }
      if (session?.user && localStorage.getItem("sb-merchant-google-login") === "pending" && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        localStorage.removeItem("sb-merchant-google-login");
        saveMerchantGoogleSession(session);
        navigateTo("Home");
        showToast("Merchant signed in with Google");
      }
      if (session?.user && pendingCustomerAction) {
        if (isGoogleCustomerSession(session)) {
          saveCustomerGoogleSession(session);
          const action = pendingCustomerAction;
          pendingCustomerAction = null;
          document.querySelector("#customerLoginDialog")?.remove();
          if (customerLoginPopup && !customerLoginPopup.closed) customerLoginPopup.close();
          customerLoginPopup = null;
          continueCustomerAction(action);
        } else {
          const note = document.querySelector(".customer-login-note");
          if (note) note.textContent = "Please sign in with a Google customer account to continue. Merchant accounts cannot call or book.";
        }
      }
    });
  } catch (error) {
    console.error("Customer authentication could not initialize:", error);
  }
}
initCustomerAuth();

async function saveMerchantGoogleSession(session) {
  if (!session?.access_token || !session?.user || !customerSupabase) return;
  try {
    // Google OAuth does not automatically add the merchant role. Persist the
    // selected merchant account type in Supabase user metadata so the
    // authenticated merchant profile API can verify this registration path.
    const { error } = await customerSupabase.auth.updateUser({
      data: { account_type: "merchant", role: "merchant" }
    });
    if (error) throw error;
    const { data } = await customerSupabase.auth.getSession();
    const current = data?.session || session;
    const user = current.user || session.user;
    const googleName = user.user_metadata?.full_name || user.user_metadata?.name || "";
    if (googleName && !localStorage.getItem("sb-profile-name")) localStorage.setItem("sb-profile-name", googleName);
    if (user.email && !localStorage.getItem("sb-profile-email")) localStorage.setItem("sb-profile-email", user.email);
    localStorage.setItem("sb-auth-session", JSON.stringify({
      access_token: current.access_token,
      refresh_token: current.refresh_token || null,
      token_type: current.token_type || "bearer",
      expires_at: current.expires_at || null,
      user,
      account_type: "merchant"
    }));
  } catch (error) {
    console.error("Could not save merchant Google account role:", error);
    showToast("Merchant sign-in succeeded, but account setup could not be completed. Please sign in again.");
  }
}

async function startMerchantGoogleLogin(button) {
  const config = window.SB_CONFIG || {};
  if (!customerSupabase || !config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
    showToast("Supabase login configuration is missing. Please check the Vercel environment variables.");
    return;
  }
  if (button) {
    button.disabled = true;
    button.dataset.originalText = button.textContent;
    button.textContent = "Connecting to Google…";
  }
  try {
    localStorage.setItem("sb-merchant-google-login", "pending");
    const { error } = await customerSupabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        scopes: "openid email profile"
      }
    });
    if (error) throw error;
  } catch (error) {
    localStorage.removeItem("sb-merchant-google-login");
    if (button) {
      button.disabled = false;
      button.textContent = button.dataset.originalText || "Continue with Google";
    }
    showToast(error.message || "Google sign-in could not start.");
  }
}

function showCustomerLogin(action) {
  pendingCustomerAction = action;
  document.querySelector("#customerLoginDialog")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "customerLoginDialog";
  overlay.className = "customer-login-overlay";
  overlay.innerHTML = '<section class="customer-login-card" role="dialog" aria-modal="true" aria-labelledby="customerLoginTitle">' +
    '<button type="button" class="customer-login-close" aria-label="Close">×</button>' +
    '<div class="customer-login-mark">🔐</div><h2 id="customerLoginTitle">Login to continue</h2>' +
    '<p>Sign in securely with Google to book this service or contact the provider.</p>' +
    '<button type="button" class="customer-google-btn"><span aria-hidden="true">G</span> Continue with Google</button>' +
    '<p class="customer-login-note" role="status">Your account is protected by Supabase authentication.</p><p class="auth-legal-links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></p></section>';
  overlay.addEventListener("click", event => {
    if (event.target === overlay || event.target.closest(".customer-login-close")) {
      pendingCustomerAction = null;
      if (customerLoginPopup && !customerLoginPopup.closed) customerLoginPopup.close();
      customerLoginPopup = null;
      overlay.remove();
    }
  });
  overlay.querySelector(".customer-google-btn").addEventListener("click", startCustomerGoogleLogin);
  document.body.append(overlay);
}
async function startCustomerGoogleLogin() {
  const button = document.querySelector(".customer-google-btn");
  const note = document.querySelector(".customer-login-note");
  if (!customerSupabase) {
    note.textContent = "Google login is not configured. Check the Supabase URL and anon key in Vercel environment variables.";
    return;
  }
  // Open the popup immediately from the click gesture so browsers do not block it.
  customerLoginPopup = window.open("about:blank", "customerGoogleLogin", "popup=yes,width=520,height=680");
  if (!customerLoginPopup) {
    note.textContent = "Your browser blocked the login pop-up. Allow pop-ups for this website and try again.";
    return;
  }
  button.disabled = true;
  button.textContent = "Connecting to Google…";
  note.textContent = "Waiting for Google authentication…";
  try {
    const { data, error } = await customerSupabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        skipBrowserRedirect: true,
        scopes: "openid email profile"
      }
    });
    if (error) throw error;
    if (!data?.url) throw new Error("Supabase did not return a Google login URL.");
    customerLoginPopup.location.href = data.url;
    const started = Date.now();
    const poll = window.setInterval(async () => {
      if (!pendingCustomerAction) { window.clearInterval(poll); return; }
      if (customerLoginPopup?.closed) {
        window.clearInterval(poll);
        button.disabled = false;
        button.innerHTML = '<span aria-hidden="true">G</span> Continue with Google';
        note.textContent = "Login window closed. You can try again.";
        return;
      }
      try {
        const { data: sessionData } = await customerSupabase.auth.getSession();
        if (isGoogleCustomerSession(sessionData?.session)) {
          window.clearInterval(poll);
          saveCustomerGoogleSession(sessionData?.session);
          const action = pendingCustomerAction;
          pendingCustomerAction = null;
          document.querySelector("#customerLoginDialog")?.remove();
          if (customerLoginPopup && !customerLoginPopup.closed) customerLoginPopup.close();
          customerLoginPopup = null;
          continueCustomerAction(action);
        }
      } catch {}
      if (Date.now() - started > 120000) {
        window.clearInterval(poll);
        note.textContent = "Login timed out. Please try again.";
        button.disabled = false;
        button.innerHTML = '<span aria-hidden="true">G</span> Continue with Google';
      }
    }, 700);
  } catch (error) {
    if (customerLoginPopup && !customerLoginPopup.closed) customerLoginPopup.close();
    customerLoginPopup = null;
    button.disabled = false;
    button.innerHTML = '<span aria-hidden="true">G</span> Continue with Google';
    note.textContent = error.message || "Google login could not start.";
  }
}
function continueCustomerAction(action) {
  if (!action) return;
  if (action.type === "profile") { updateCustomerDrawer(); navigateTo("Profile"); return; }
  if (action.type === "bookings") { updateCustomerDrawer(); navigateTo("Bookings"); return; }
  if (action.type === "message" && action.merchantId) { openPrivateInbox({ merchantId:String(action.merchantId) }); return; }
  if (action.type === "book") {
    if (action.merchantId && Array.isArray(action.serviceNames)) {
      const button = document.createElement("button");
      button.dataset.bookMerchant = String(action.merchantId);
      button.dataset.merchantName = String(action.merchantName || "Service provider");
      button.dataset.services = JSON.stringify(action.serviceNames);
      button.dataset.gallery = JSON.stringify(Array.isArray(action.gallery) ? action.gallery : []);
      openBookingDialog(button);
      return;
    }
    const button = directoryList?.querySelector('[data-book-merchant="' + CSS.escape(action.merchantId) + '"].book-merchant-btn');
    if (button) openBookingDialog(button);
    else showToast("Provider listing refreshed. Please tap Book Now again.");
  } else if (action.type === "call" && action.href) {
    window.location.href = action.href;
  }
}
const CUSTOMER_THEMES = ["original","navy-gold","royal-purple-gold","emerald-luxury","midnight-gold","burgundy-rose-gold","sapphire-silver","teal-premium"];
function getCustomerTheme() {
  try {
    const saved = localStorage.getItem("sb-theme");
    return CUSTOMER_THEMES.includes(saved) ? saved : "original";
  } catch { return "original"; }
}
function applyCustomerTheme(themeName) {
  const theme = CUSTOMER_THEMES.includes(themeName) ? themeName : "original";
  document.documentElement.setAttribute("data-theme", theme);
  try { localStorage.setItem("sb-theme", theme); } catch {}
  return theme;
}
applyCustomerTheme(getCustomerTheme());

function updateCustomerHomeHeader() {
  applyCustomerTheme(getCustomerTheme());
  const dashboard = document.querySelector(".customer-dashboard");
  if (!dashboard) return;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("sb-auth-session") || "{}"); } catch {}
  const isSignedInCustomer = saved.account_type === "customer" && Boolean(saved.access_token && saved.user);
  dashboard.classList.toggle("is-signed-in", isSignedInCustomer);
  const guestHeader = dashboard.querySelector(".guest-home-header");
  const customerHeader = dashboard.querySelector(".customer-home-header");
  if (guestHeader) guestHeader.hidden = isSignedInCustomer;
  if (customerHeader) customerHeader.hidden = !isSignedInCustomer;
  if (!isSignedInCustomer) return;
  const avatarNode = document.getElementById("customerHomeAvatar");
  const nameNode = document.getElementById("customerHomeName");
  if (!avatarNode || !nameNode) return;
  const user = saved.user || {};
  const metadata = user.user_metadata || {};
  const name = metadata.full_name || metadata.name || localStorage.getItem("sb-customer-name") || user.email?.split("@")[0] || "Customer";
  const avatar = metadata.avatar_url || metadata.picture || metadata.photo_url || localStorage.getItem("sb-customer-avatar") || "";
  nameNode.textContent = name;
  if (avatar) avatarNode.src = avatar;
  else avatarNode.src = "/assets/logo.png";
}
document.addEventListener("click", (event) => {
  const shortcut = event.target.closest("[data-home-shortcut]");
  if (!shortcut || !document.querySelector(".customer-dashboard.is-signed-in")) return;
  const target = document.querySelector('.bottom-nav .nav-item[data-tab="' + shortcut.dataset.homeShortcut + '"]');
  target?.click();
});
document.addEventListener("DOMContentLoaded", updateCustomerHomeHeader);
window.addEventListener("storage", (event) => {
  if (event.key === "sb-auth-session") updateCustomerHomeHeader();
});
updateCustomerHomeHeader();

function saveCustomerGoogleSession(session) {
  if (!session?.access_token || !session?.user) return;
  localStorage.setItem("sb-auth-session", JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token || null,
    token_type: session.token_type || "bearer",
    expires_at: session.expires_at || null,
    user: session.user,
    account_type: "customer"
  }));
  updateCustomerDrawer();
  updateCustomerHomeHeader();
}
function isGoogleCustomerSession(session) {
  const user = session?.user;
  if (!user) return false;
  let savedAccountType = "";
  try { savedAccountType = String(JSON.parse(localStorage.getItem("sb-auth-session") || "{}").account_type || "").toLowerCase(); } catch {}
  if (savedAccountType === "merchant" || localStorage.getItem("sb-merchant-google-login") === "pending") return false;
  const appMetadata = user.app_metadata || {};
  const providers = Array.isArray(appMetadata.providers)
    ? appMetadata.providers.map((provider) => String(provider).toLowerCase())
    : [];
  const primaryProvider = String(appMetadata.provider || "").toLowerCase();
  const accountRole = String(
    user.user_metadata?.account_type ||
    user.user_metadata?.role ||
    appMetadata.role ||
    ""
  ).toLowerCase();
  return (primaryProvider === "google" || providers.includes("google")) &&
    accountRole !== "merchant";
}
function customerHasSession() {
  if (!customerSupabase) return Promise.resolve(false);
  return customerSupabase.auth.getSession()
    .then(({data}) => isGoogleCustomerSession(data?.session))
    .catch(() => false);
}

/* Full-screen customer image viewer with swipe, arrows, and keyboard navigation. */
function openMerchantImageViewer(images, startIndex) {
  document.querySelector("#merchantImageViewer")?.remove();
  if (!Array.isArray(images) || !images.length) return;
  let currentIndex = Math.max(0, Math.min(Number(startIndex) || 0, images.length - 1));
  const viewer = document.createElement("div");
  viewer.id = "merchantImageViewer";
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.setAttribute("aria-label", "Merchant gallery image viewer");
  viewer.style.cssText = "position:fixed;inset:0;z-index:10050;background:rgba(3,6,15,.98);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;color:#fff;touch-action:none;transition:opacity .2s ease;";
  viewer.innerHTML = '<button type="button" data-viewer-close aria-label="Close image" style="position:absolute;top:16px;right:16px;width:48px;height:48px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:32px;cursor:pointer;z-index:3;display:grid;place-items:center;">×</button>' +
    '<button type="button" data-viewer-prev aria-label="Previous image" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);width:48px;height:56px;border:0;border-radius:14px;background:rgba(255,255,255,.15);color:#fff;font-size:32px;cursor:pointer;z-index:3">‹</button>' +
    '<figure style="margin:0;width:min(100%,1100px);height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:0;transition:transform .2s ease, opacity .2s ease;">' +
    '<img data-viewer-image alt="" style="display:block;max-width:100%;max-height:calc(100% - 90px);width:auto;height:auto;object-fit:contain;border-radius:12px;box-shadow:0 16px 60px rgba(0,0,0,.6);transition:transform .2s ease;">' +
    '<figcaption data-viewer-caption style="max-width:90%;text-align:center;font-size:14px;color:#fff;font-weight:600;"></figcaption>' +
    '<span data-viewer-count style="font-size:12px;color:rgba(255,255,255,.75);background:rgba(255,255,255,.1);padding:4px 10px;border-radius:999px;"></span></figure>' +
    '<button type="button" data-viewer-next aria-label="Next image" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);width:48px;height:56px;border:0;border-radius:14px;background:rgba(255,255,255,.15);color:#fff;font-size:32px;cursor:pointer;z-index:3">›</button>';
  const image = viewer.querySelector("[data-viewer-image]");
  const caption = viewer.querySelector("[data-viewer-caption]");
  const count = viewer.querySelector("[data-viewer-count]");
  const previous = viewer.querySelector("[data-viewer-prev]");
  const next = viewer.querySelector("[data-viewer-next]");
  const figure = viewer.querySelector("figure");

  const render = () => {
    const item = images[currentIndex] || {};
    image.src = item.image_url || item.url || "";
    image.alt = item.caption || "Merchant portfolio image";
    caption.textContent = item.caption || "";
    count.textContent = (currentIndex + 1) + " / " + images.length;
    previous.hidden = images.length < 2;
    next.hidden = images.length < 2;
  };
  const close = () => {
    document.removeEventListener("keydown", onKeyDown);
    viewer.style.opacity = "0";
    setTimeout(() => viewer.remove(), 200);
  };
  const onKeyDown = (event) => {
    if (event.key === "Escape") close();
    else if (event.key === "ArrowLeft") { currentIndex = (currentIndex - 1 + images.length) % images.length; render(); }
    else if (event.key === "ArrowRight") { currentIndex = (currentIndex + 1) % images.length; render(); }
  };
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer || event.target.closest("[data-viewer-close]")) close();
    else if (event.target.closest("[data-viewer-prev]")) { currentIndex = (currentIndex - 1 + images.length) % images.length; render(); }
    else if (event.target.closest("[data-viewer-next]")) { currentIndex = (currentIndex + 1) % images.length; render(); }
  });
  let touchStartX = 0, touchStartY = 0, currentX = 0, currentY = 0;
  viewer.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0]?.clientX || 0;
    touchStartY = event.touches[0]?.clientY || 0;
    currentX = touchStartX; currentY = touchStartY;
  }, {passive:true});
  viewer.addEventListener("touchmove", (event) => {
    currentX = event.touches[0]?.clientX || touchStartX;
    currentY = event.touches[0]?.clientY || touchStartY;
    const deltaX = currentX - touchStartX;
    const deltaY = currentY - touchStartY;
    if (Math.abs(deltaY) > Math.abs(deltaX) && deltaY > 0) {
      viewer.style.background = 'rgba(3,6,15,' + Math.max(0.2, 0.98 - (deltaY / 400)) + ')';
      figure.style.transform = 'translateY(' + deltaY + 'px) scale(' + Math.max(0.8, 1 - (deltaY / 800)) + ')';
    } else {
      figure.style.transform = 'translateX(' + (deltaX * 0.4) + 'px)';
    }
  }, {passive:true});
  viewer.addEventListener("touchend", () => {
    const deltaX = currentX - touchStartX;
    const deltaY = currentY - touchStartY;
    figure.style.transition = "transform .2s ease, opacity .2s ease";
    viewer.style.transition = "background .2s ease";
    if (deltaY > 120) { close(); return; }
    if (Math.abs(deltaX) > 50 && images.length > 1) {
      currentIndex = deltaX < 0 ? (currentIndex + 1) % images.length : (currentIndex - 1 + images.length) % images.length;
      render();
    }
    figure.style.transform = "none";
    viewer.style.background = "rgba(3,6,15,.98)";
    setTimeout(() => { figure.style.transition = ""; viewer.style.transition = ""; }, 200);
  }, {passive:true});
  document.addEventListener("keydown", onKeyDown);
  document.body.append(viewer);
  render();
}

/* Public gallery: browsing is allowed without signing in. */
function openMerchantGallery(button) {
  document.querySelector("#merchantGalleryDialog")?.remove();
  const merchantId = button.dataset.bookMerchant || "";
  const merchantName = button.dataset.merchantName || "Service provider";
  let gallery = [];
  try { gallery = JSON.parse(button.dataset.gallery || "[]"); } catch {}
  if (!gallery.length) gallery = getMerchantDemoGallery({name: merchantName});
  const dialog = document.createElement("div");
  dialog.id = "merchantGalleryDialog";
  dialog.className = "booking-overlay";
  dialog.innerHTML = '<section class="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="merchantGalleryTitle">' +
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">PUBLIC PORTFOLIO</span><h2 id="merchantGalleryTitle">' + escapeDirectoryText(merchantName) + ' Gallery</h2></div><button type="button" class="booking-close" aria-label="Close gallery">×</button></div>' +
    '<p class="booking-intro">You can browse this provider’s work without signing in. Sign in is only needed to book or contact the provider.</p>' +
    '<div class="booking-gallery"><div class="booking-gallery-title"><strong>Service gallery</strong><span>Recent work & examples</span></div><div class="booking-gallery-grid">' +
    gallery.slice(0, 12).map((item) => '<figure><img loading="lazy" src="' + escapeDirectoryText(item.image_url || item.url || "") + '" alt="' + escapeDirectoryText(item.caption || "Service work") + '"><figcaption>' + escapeDirectoryText(item.caption || "Service work") + '</figcaption></figure>').join("") +
    '</div></div><div class="gallery-public-actions"><button type="button" class="book-merchant-btn gallery-book-btn" data-book-merchant="' + escapeDirectoryText(merchantId) + '" data-merchant-name="' + escapeDirectoryText(merchantName) + '" data-services="' + escapeDirectoryText(button.dataset.services || "[]") + '" data-gallery="' + escapeDirectoryText(JSON.stringify(gallery)) + '">Login to Book Now</button></div></section>';
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest(".booking-close")) { dialog.remove(); return; }
    const galleryImage = event.target.closest(".booking-gallery-grid img");
    if (galleryImage) {
      const figure = galleryImage.closest("figure");
      const index = Array.from(dialog.querySelectorAll(".booking-gallery-grid figure")).indexOf(figure);
      openMerchantImageViewer(gallery, Math.max(0, index));
    }
  });
  dialog.querySelector(".gallery-book-btn")?.addEventListener("click", (event) => {
    const bookButton = event.currentTarget;
    const action = { type: "book", merchantId };
    customerHasSession().then((allowed) => {
      dialog.remove();
      if (allowed) openBookingDialog(bookButton);
      else showCustomerLogin(action);
    });
  });
  document.body.append(dialog);
}

/* Public merchant profile: guest-friendly; actions remain behind customer login. */
function openMerchantProfile(trigger) {
  document.querySelector("#merchantProfileDialog")?.remove();
  let profile={};
  try { profile=JSON.parse(trigger.dataset.merchantProfile||"{}"); } catch {}
  const services=Array.isArray(profile.services)?profile.services:[];
  const gallery=Array.isArray(profile.gallery)&&profile.gallery.length?profile.gallery:getMerchantDemoGallery({name:profile.category});
  const location=[profile.city,profile.province].filter(Boolean).join(", ");
  const serviceMarkup=services.length?services.map((service)=>'<li><span>'+escapeDirectoryText(service.name)+'</span>'+(service.price!==null&&service.price!==undefined&&service.price!==""?'<strong>₱'+Number(service.price).toLocaleString("en-PH")+(service.price_unit?'/'+escapeDirectoryText(service.price_unit):"")+'</strong>':'<small>Ask for a quote</small>')+'</li>').join(""):'<li><span>Contact provider for available services</span></li>';
  const dialog=document.createElement("div");
  dialog.id="merchantProfileDialog";
  dialog.className="booking-overlay merchant-profile-overlay";
  dialog.innerHTML='<section class="booking-dialog merchant-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="merchantProfileTitle">'+
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">PUBLIC MERCHANT PROFILE</span><h2 id="merchantProfileTitle">'+escapeDirectoryText(profile.name||"Service provider")+(profile.verified?' <span class="profile-verified-mark" aria-label="Verified">✓</span>':'')+'</h2><p class="profile-category">'+escapeDirectoryText(profile.category||"Local service")+(location?' · '+escapeDirectoryText(location):"")+'</p></div><button type="button" class="booking-close" aria-label="Close profile">×</button></div>'+
    '<p class="booking-intro">'+escapeDirectoryText(profile.description||"Professional local service provider.")+'</p>'+
    '<section class="profile-services"><h3>Services & pricing</h3><ul>'+serviceMarkup+'</ul></section>'+
    '<div class="booking-gallery"><div class="booking-gallery-title"><strong>Public portfolio</strong><span>Browse without signing in</span></div><div class="booking-gallery-grid">'+gallery.slice(0,12).map((item)=>'<figure><img loading="lazy" src="'+escapeDirectoryText(item.image_url||item.url||"")+'" alt="'+escapeDirectoryText(item.caption||"Service portfolio")+'"><figcaption>'+escapeDirectoryText(item.caption||"Service work")+'</figcaption></figure>').join("")+'</div></div>'+
    '<div class="profile-merchant-id">Merchant ID: <strong>'+escapeDirectoryText(profile.publicId||"Pending ID")+'</strong></div>'+ '<div class="profile-action-row"><button type="button" class="booking-submit profile-message-action">Message merchant</button><button type="button" class="booking-submit profile-book-action">Book this provider</button>'+(profile.phone?'<button type="button" class="profile-contact-action">Call provider</button>':'')+'</div>'+
    '<p class="profile-guest-note">You can view this profile, services and gallery as a guest. Sign in with Google to privately message this merchant or send a booking request.</p></section>';
  dialog.addEventListener("click",(event)=>{
    if(event.target===dialog||event.target.closest(".booking-close")){dialog.remove();return;}
    const img=event.target.closest(".booking-gallery-grid img");
    if(img){const index=Array.from(dialog.querySelectorAll(".booking-gallery-grid figure")).indexOf(img.closest("figure"));openMerchantImageViewer(gallery,index);}
  });
  dialog.querySelector(".profile-message-action")?.addEventListener("click",async()=>{
    const allowed=await customerHasSession();
    if(!allowed){dialog.remove();showCustomerLogin({type:"message",merchantId:String(profile.id||"")});return;}
    dialog.remove();
    openPrivateInbox({merchantId:String(profile.id||""),merchantName:String(profile.name||"Service provider")});
  });
  dialog.querySelector(".profile-book-action")?.addEventListener("click",async()=>{
    const allowed=await customerHasSession();
    if(!allowed){
      dialog.remove();
      showCustomerLogin({
        type:"book",
        merchantId:String(profile.id||""),
        merchantName:String(profile.name||"Service provider"),
        serviceNames:services.map((service)=>typeof service==="string"?service:service.name).filter(Boolean),
        gallery
      });
      return;
    }
    const button=document.createElement("button");
    button.dataset.bookMerchant=String(profile.id||"");
    button.dataset.merchantName=String(profile.name||"Service provider");
    button.dataset.services=JSON.stringify(services.map((service)=>service.name));
    button.dataset.gallery=JSON.stringify(gallery);
    dialog.remove();openBookingDialog(button);
  });
  dialog.querySelector(".profile-contact-action")?.addEventListener("click",async()=>{
    const href="tel:"+String(profile.phone||"").replace(/[^+0-9]/g,"");
    const allowed=await customerHasSession();
    if(!allowed){dialog.remove();showCustomerLogin({type:"call",href});return;}
    window.location.href=href;
  });
  document.body.append(dialog);
}
/* Customer booking flow for every merchant card */
function closeBookingDialog() {
  document.querySelector("#bookingDialog")?.remove();
}
function openBookingDialog(button) {
  closeBookingDialog();
  const merchantId = button.dataset.bookMerchant || "";
  const merchantName = button.dataset.merchantName || "Service provider";
  let services = [], gallery = [];
  try { services = JSON.parse(button.dataset.services || "[]"); } catch {}
  try { gallery = JSON.parse(button.dataset.gallery || "[]"); } catch {}
  if (!services.length) services = ["General Service"];
  if (!gallery.length) gallery = getMerchantDemoGallery({name: merchantName});
  const galleryMarkup = '<div class="booking-gallery"><div class="booking-gallery-title"><strong>Service gallery</strong><span>Recent work & examples</span></div><div class="booking-gallery-grid">' + gallery.slice(0, 8).map((item) => '<figure><img loading="lazy" src="' + escapeDirectoryText(item.image_url || item.url) + '" alt="' + escapeDirectoryText(item.caption || "Service work") + '"><figcaption>' + escapeDirectoryText(item.caption || "Service work") + '</figcaption></figure>').join("") + '</div></div>';
  const dialog = document.createElement("div");
  dialog.id = "bookingDialog";
  dialog.className = "booking-overlay";
  const options = services.map((name) => '<option value="' + escapeDirectoryText(name) + '">' + escapeDirectoryText(name) + '</option>').join("");
  const today = new Date();
  const minDate = today.getFullYear() + "-" + String(today.getMonth()+1).padStart(2,"0") + "-" + String(today.getDate()).padStart(2,"0");
  dialog.innerHTML = '<section class="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="bookingTitle">' +
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">SERVICE REQUEST</span><h2 id="bookingTitle">Book ' + escapeDirectoryText(merchantName) + '</h2></div><button type="button" class="booking-close" aria-label="Close booking">×</button></div>' +
    '<p class="booking-intro">Browse this provider’s work, choose a service, and send a booking request.</p>' + galleryMarkup + '' +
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
      const { data: authData } = await customerSupabase.auth.getSession();
      const accessToken = authData?.session?.access_token;
      if (!accessToken) throw new Error("Your customer session expired. Please sign in again.");
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": "Bearer " + accessToken },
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
directoryList?.addEventListener("click", async (event) => {
  const favoriteButton = event.target.closest("[data-favorite-merchant]");
  if (favoriteButton) {
    const card = favoriteButton.closest(".directory-card");
    let profile = {};
    try { profile = JSON.parse(card?.querySelector("[data-merchant-profile]")?.dataset.merchantProfile || "{}"); } catch {}
    if (profile.id) toggleMerchantFavorite(profile);
    return;
  }
  const profileTrigger=event.target.closest("[data-merchant-profile]");
  if(profileTrigger){openMerchantProfile(profileTrigger);return;}
  const galleryButton = event.target.closest(".pro-gallery-btn");
  if (galleryButton) {
    openMerchantGallery(galleryButton);
    return;
  }
  const callLink = event.target.closest(".pro-call-btn");
  if (callLink) {
    event.preventDefault();
    const href="tel:"+String(callLink.dataset.callPhone||"").replace(/[^+0-9]/g,"");
    const allowed = await customerHasSession();
    if (allowed) window.location.href = href;
    else showCustomerLogin({ type: "call", href });
    return;
  }
  const button = event.target.closest(".book-merchant-btn");
  if (button) {
    const allowed = await customerHasSession();
    if (allowed) openBookingDialog(button);
    else showCustomerLogin({ type: "book", merchantId: button.dataset.bookMerchant || "" });
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeBookingDialog();
});

async function loadMerchantsForCategory(categoryName, cityName = "") {
  if (!directory || !directoryStatus || !directoryList) return;
  directory.hidden = false;
  directoryTitle.textContent = "Top AI Recommended Pros";
  directoryStatus.textContent = "Loading providers from Supabase…";
  directoryList.innerHTML = "";
  directory.scrollIntoView({ behavior: "smooth", block: "start" });
  const query = new URLSearchParams({ limit: "50" });
  if (categoryName) query.set("service", categoryName);
  if (cityName) query.set("city", cityName);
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
const defaultDrawerMarkup = menu?.querySelector(".drawer-links")?.innerHTML || "";
function isCustomerAccountSession() {
  try { return JSON.parse(localStorage.getItem("sb-auth-session") || "{}").account_type === "customer"; }
  catch { return false; }
}

function getMerchantRecruitCardHtml() {
  return `<div class="merchant-recruit-card">
    <div class="merchant-recruit-badge">
      <span class="merchant-badge-icon" aria-hidden="true">💼</span>
      <span>FOR MERCHANTS</span>
    </div>
    <h3 class="merchant-recruit-title">Earn with Service Buddy</h3>
    <p class="merchant-recruit-sub">Get customers near you. Join as a provider.</p>
    <div class="merchant-recruit-avatars" aria-hidden="true">
      <div class="recruit-avatar-circle">
        <img src="/icons/01_plumbing_256.webp" alt="" onerror="this.src='/assets/logo.png'">
        <span class="circle-badge plumbing">🔧</span>
      </div>
      <div class="recruit-avatar-circle center">
        <img src="/icons/02_electrician_256.webp" alt="" onerror="this.src='/assets/logo.png'">
        <span class="circle-badge electrical">⚡</span>
      </div>
      <div class="recruit-avatar-circle">
        <img src="/icons/22_handyman_256.webp" alt="" onerror="this.src='/assets/logo.png'">
        <span class="circle-badge handyman">🔨</span>
      </div>
    </div>
    <button type="button" class="merchant-recruit-btn" data-action="go-merchant-signup">
      <span>Join as Merchant</span>
      <span class="btn-arrow" aria-hidden="true">→</span>
    </button>
    <div class="merchant-recruit-signin">
      <span>Already a merchant?</span>
      <button type="button" class="merchant-signin-link" data-action="go-merchant-login">Sign in →</button>
    </div>
  </div>`;
}

function renderHomeRecruitCard() {
  const container = document.querySelector("#homeMerchantRecruit");
  if (!container) return;
  if (isMerchantDashboard()) {
    container.innerHTML = "";
    container.hidden = true;
  } else {
    container.innerHTML = getMerchantRecruitCardHtml();
    container.hidden = false;
  }
}

function updateCustomerDrawer() {
  const nav = menu?.querySelector(".drawer-links");
  if (!nav) return;
  if (isMerchantDashboard()) { updateMerchantDrawer(); return; }
  renderHomeRecruitCard();

  const links = isCustomerAccountSession() ? [
    ["Home","🏠","Home"],["Bookings","📅","Bookings"],["Favorites","♥","Favorites"],
    ["Services","🛠️","Services"],["Inbox","💬","Inbox"],["Profile","👤","My Profile"]
  ] : [
    ["Home","🏠","Home"],["Bookings","📅","Bookings"],["Favorites","♥","Favorites"],
    ["Services","🛠️","Services"],["Inbox","💬","Inbox"],["Profile","👤","Profile"]
  ];

  const authSection = isCustomerAccountSession()
    ? '<div class="drawer-auth-divider" role="separator"><span>CUSTOMER ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-drawer-item="Logout"><span aria-hidden="true">↪</span>Sign out</button>'
    : '<div class="drawer-auth-divider" role="separator"><span>CUSTOMER ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-action="customer-login"><span aria-hidden="true">🔐</span>Login / Sign Up</button>';

  nav.innerHTML = links.map(([key,icon,label]) => '<button type="button" class="drawer-link" data-drawer-item="' + key + '"><span aria-hidden="true">' + icon + '</span>' + label + '</button>').join("") +
    getMerchantRecruitCardHtml() +
    authSection +
    '<div class="drawer-legal-links" aria-label="Legal links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></div>';
}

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


function isMerchantDashboard() {
  try { return JSON.parse(localStorage.getItem("sb-auth-session") || "{}").account_type === "merchant"; }
  catch { return false; }
}
function updateMerchantDrawer() {
  if (!menu) return;
  renderHomeRecruitCard();
  const links = [["Home","⌂","Dashboard"],["Bookings","▣","Bookings"],["Services","⚒","Services"],["Gallery","▫","Public Gallery"],["AI Marketing","✦","AI Marketing"],["Inbox","▤","Inbox"],["Reviews","★","Reviews"],["Profile","◉","Profile"],["Subscription","◇","Subscription"],["Settings","⚙","Settings"],["Contact Admin","✉","Contact Admin"]];
  const nav = menu.querySelector(".drawer-links");
  if (!nav) return;
  nav.innerHTML = links.map(([key,icon,label]) => '<button type="button" class="drawer-link" data-drawer-item="' + key + '"><span aria-hidden="true">' + icon + '</span>' + label + '</button>').join("") + '<div class="drawer-auth-divider" role="separator"><span>MERCHANT ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-drawer-item="Logout"><span aria-hidden="true">↪</span>Sign out</button><div class="drawer-legal-links" aria-label="Legal links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></div>';
}
function renderMerchantDashboard() {
  const profileName = localStorage.getItem("sb-profile-name") || "Merchant Name";
  const profilePhoto = localStorage.getItem("sb-profile-avatar") || "";
  let profileId = "Merchant ID";
  try { profileId = (JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user?.id || profileId).slice(0, 8).toUpperCase(); } catch {}
  const categoryCards = categories.slice(0,8).map(([name,iconUrl]) => '<button type="button" class="category-card" aria-label="' + escapeDirectoryText(name) + ' category" data-merchant-category="' + escapeDirectoryText(name) + '"><img class="category-icon" src="' + escapeDirectoryText(iconUrl) + '" alt="" aria-hidden="true" loading="lazy"></button>').join("");
  let selectedServices = [];
  try { selectedServices = JSON.parse(localStorage.getItem("sb-merchant-services") || JSON.stringify(JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user?.user_metadata?.merchant_services || [])); } catch {}

  const hasLogo = Boolean(profilePhoto);
  const hasContact = Boolean(localStorage.getItem("sb-profile-phone") && localStorage.getItem("sb-profile-email"));
  const hasServices = selectedServices.length > 0;
  let hasGallery = false;
  try {
    const galleryItems = JSON.parse(localStorage.getItem("sb-merchant-gallery") || "[]");
    hasGallery = galleryItems.length > 0;
  } catch {
    hasGallery = false;
  }
  const isVerified = Boolean(JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user?.user_metadata?.is_verified);

  const completenessItems = [
    { label: "Business Logo / Profile Photo", done: hasLogo, action: "Add Logo", attr: 'data-merchant-profile' },
    { label: "Service Categories & Pricing", done: hasServices, action: "Add Services", attr: 'data-drawer-item="Services"' },
    { label: "Portfolio Gallery Images", done: hasGallery, action: "Add Gallery", attr: 'data-merchant-gallery' },
    { label: "Contact Phone & Email", done: hasContact, action: "Update Contact", attr: 'data-merchant-profile' },
    { label: "Account Verification", done: isVerified, action: "Get Verified", attr: 'data-merchant-profile' }
  ];

  const completedCount = completenessItems.filter(i => i.done).length;
  const growthScore = Math.round((completedCount / completenessItems.length) * 100);
  const shareableUrl = window.location.origin + "/?merchant=" + encodeURIComponent(profileId);
  const shareButtonMarkup = '<button type="button" data-share-link="' + escapeDirectoryText(shareableUrl) + '" style="width:100%;margin-top:12px;padding:12px;border:1px dashed #343653;border-radius:14px;background:rgba(255,255,255,.05);color:#ffb24c;font-size:13px;font-weight:700;cursor:pointer;">🔗 Share Public Portfolio Link</button>';

  const checklistMarkup = completenessItems.map(item =>
    '<li style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px;">' +
    '<span style="display:flex;align-items:center;gap:8px;">' + (item.done ? '<span style="color:#34d399;font-weight:800;">✓</span>' : '<span style="color:#f59e0b;font-weight:800;">○</span>') + '<span style="color:' + (item.done ? '#fff' : '#cbd5e1') + '">' + escapeDirectoryText(item.label) + '</span></span>' +
    (!item.done ? '<button type="button" ' + item.attr + ' style="padding:4px 10px;border:0;background:linear-gradient(100deg,#078879,#0b9c8d);color:#fff;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">Finish</button>' : '<small style="color:#34d399;font-weight:700;">Completed</small>') +
    '</li>'
  ).join("");

  const growthPanel = '<section class="merchant-growth-card" style="padding:18px;background:linear-gradient(145deg,#1b244d,#111836);border:1px solid rgba(255,255,255,.12);border-radius:20px;margin-bottom:18px;">' +
    '<div class="merchant-growth-heading" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
    '<div><span style="font-size:10px;letter-spacing:.12em;font-weight:800;color:#078879;">PROFILE COMPLETENESS</span><h2 style="margin:4px 0 0;font-size:18px;color:#fff;">Complete your profile</h2></div>' +
    '<strong style="font-size:24px;color:#ffb24c;">' + growthScore + '%</strong>' +
    '</div>' +
    '<div class="merchant-growth-meter" style="background:#0d1231;height:10px;border-radius:999px;overflow:hidden;margin-bottom:14px;"><i style="display:block;height:100%;width:' + growthScore + '%;background:linear-gradient(90deg,#078879,#ffb24c);border-radius:999px;"></i></div>' +
    '<p style="margin:0 0 12px;font-size:13px;color:#cbd5e1;">Finish your profile details, services, logo, and portfolio gallery to build customer trust and receive more bookings.</p>' +
    '<ul style="list-style:none;margin:0;padding:0;display:grid;gap:4px;">' + checklistMarkup + '</ul>' +
    shareButtonMarkup +
    '</section>';

  workspaceView.innerHTML = '<section class="merchant-dashboard"><header class="merchant-dash-header"><img src="/assets/service-buddy-ai-logo.svg" alt="Service Buddy AI"><button type="button" class="merchant-dash-menu" aria-label="Open merchant menu">☰</button></header><section class="merchant-welcome-card"><div class="merchant-welcome-profile"><img class="merchant-dashboard-avatar" src="' + escapeDirectoryText(profilePhoto || "/assets/service-buddy-ai-logo.svg") + '" alt="Merchant profile"><div><h1>MERCHANT DASHBOARD</h1><p class="merchant-name">' + escapeDirectoryText(profileName) + '</p><p class="merchant-id">' + escapeDirectoryText(profileId) + '</p></div><button type="button" class="merchant-edit-profile" data-merchant-profile>Edit Profile</button></div><button type="button" class="merchant-start-ai" data-action="go-marketing">Start AI Search <span>→</span></button></section><section class="merchant-stats"><article class="merchant-stat bookings"><span>▪</span><strong>0</strong><b>Total Bookings</b><small>All-time bookings</small></article><article class="merchant-stat revenue"><span>₱</span><strong>₱0</strong><b>Revenue (PHP)</b><small>Completed bookings</small></article><article class="merchant-stat rating"><span>★★★</span><strong>—</strong><b>Avg Rating</b><small>No reviews yet</small></article></section>' + growthPanel + '<section class="merchant-categories"><h2>Categories</h2><div class="merchant-category-grid">' + categoryCards + '</div><div class="merchant-category-dots"><i></i><span></span><span></span><span></span><span></span><span></span><span></span></div></section><button type="button" class="merchant-gallery-cta" data-merchant-gallery>Public Gallery</button><section class="merchant-creation-links"><button type="button" data-merchant-gallery><span class="merchant-picture-icon">▫</span><strong>Public</strong></button><button type="button" data-action="go-marketing" data-marketing-tab="poster"><span class="merchant-picture-icon">▫</span><strong>Poster</strong></button><button type="button" data-action="go-marketing" data-marketing-tab="video"><span class="merchant-picture-icon">▫</span><strong>Video</strong></button></section></section>';
  workspaceView.hidden = false;
  homeView.hidden = true;
  marketingView.hidden = true;
  updateMerchantDrawer();
}



async function getMerchantDirectoryRecord(user) {
  let query = customerSupabase.from("merchants").select("id,name").eq("auth_user_id", user.id).limit(1);
  let result = await query.maybeSingle();
  if (!result.data && user.email) {
    result = await customerSupabase.from("merchants").select("id,name")
      .ilike("email", user.email).is("auth_user_id", null).limit(1).maybeSingle();
  }
  if (result.error) throw result.error;
  if (!result.data?.id) throw new Error("Your merchant profile is not linked to the directory yet. Save your merchant profile first.");
  return result.data;
}

async function publishAiGalleryItem(itemId) {
  await ensureMerchantSupabaseSession();
  const { data: authData, error: authError } = await customerSupabase.auth.getUser();
  if (authError) throw authError;
  const user = authData?.user;
  if (!user?.id) throw new Error("Please sign in again.");
  const { data: item, error: itemError } = await customerSupabase.from("merchant_ai_gallery")
    .select("id,auth_user_id,storage_path,service_name,business_name,design_number,public_gallery_id")
    .eq("id", itemId).eq("auth_user_id", user.id).single();
  if (itemError) throw itemError;
  if (item.public_gallery_id) return { alreadyPublic: true };
  const merchant = await getMerchantDirectoryRecord(user);
  const { data: fileData, error: downloadError } = await customerSupabase.storage.from("merchant-ai-gallery").download(item.storage_path);
  if (downloadError) throw downloadError;
  const extension = (item.storage_path.split(".").pop() || "png").toLowerCase();
  const publicPath = merchant.id + "/" + item.id + "." + extension;
  const { error: uploadError } = await customerSupabase.storage.from("merchant-public-gallery")
    .upload(publicPath, fileData, { upsert: true, contentType: fileData.type || "image/png", cacheControl: "3600" });
  if (uploadError) throw uploadError;
  const { data: publicUrlData } = customerSupabase.storage.from("merchant-public-gallery").getPublicUrl(publicPath);
  const { data: galleryRow, error: insertError } = await customerSupabase.from("merchant_gallery").insert({
    merchant_id: merchant.id,
    image_url: publicUrlData.publicUrl,
    caption: (item.service_name || "AI poster") + " · " + (item.business_name || merchant.name),
    sort_order: 0
  }).select("id").single();
  if (insertError) {
    await customerSupabase.storage.from("merchant-public-gallery").remove([publicPath]);
    throw insertError;
  }
  const { error: updateError } = await customerSupabase.from("merchant_ai_gallery")
    .update({ public_gallery_id: galleryRow.id }).eq("id", item.id).eq("auth_user_id", user.id);
  if (updateError) {
    await customerSupabase.from("merchant_gallery").delete().eq("id", galleryRow.id).eq("merchant_id", merchant.id);
    await customerSupabase.storage.from("merchant-public-gallery").remove([publicPath]);
    throw updateError;
  }
  return { alreadyPublic: false, publicGalleryId: galleryRow.id };
}

async function publishSelectedAiGalleryItems(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (!uniqueIds.length) return showToast("Select at least one rendered poster first.");
  let published = 0, skipped = 0, failed = 0;
  for (const id of uniqueIds) {
    try {
      const result = await publishAiGalleryItem(id);
      if (result.alreadyPublic) skipped++; else published++;
    } catch (error) {
      console.error("Public gallery publish failed:", id, error);
      failed++;
    }
  }
  showToast(published + " poster(s) moved to Public Gallery" + (skipped ? "; " + skipped + " already public" : "") + (failed ? "; " + failed + " failed" : ""));
  if (document.querySelector("#merchantDashboardGallery")) await loadMerchantAiGallery();
  await refreshPosterPublishControls();
}

async function unpublishMerchantGalleryItem(galleryId) {
  await ensureMerchantSupabaseSession();
  const { data: authData, error: authError } = await customerSupabase.auth.getUser();
  if (authError) throw authError;
  const user = authData?.user;
  if (!user?.id) throw new Error("Please sign in again.");
  const merchant = await getMerchantDirectoryRecord(user);
  const { error } = await customerSupabase.from("merchant_gallery").delete()
    .eq("id", galleryId).eq("merchant_id", merchant.id);
  if (error) throw error;
  const { error: updateError } = await customerSupabase.from("merchant_ai_gallery")
    .update({ public_gallery_id: null }).eq("public_gallery_id", galleryId).eq("auth_user_id", user.id);
  if (updateError) console.warn("Could not reset private gallery publish status:", updateError);
  await loadMerchantAiGallery();
  showToast("Removed from Public Gallery");
}

async function updateMerchantGalleryCaption(galleryId, currentCaption) {
  const newCaption = prompt("Edit image caption:", currentCaption || "");
  if (newCaption === null) return;
  try {
    await ensureMerchantSupabaseSession();
    const { data: authData, error: authError } = await customerSupabase.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) throw new Error("Please sign in again.");
    const merchant = await getMerchantDirectoryRecord(user);
    const caption = newCaption.trim();
    if (caption.length > 160) throw new Error("Caption must be 160 characters or fewer.");
    const { error } = await customerSupabase.from("merchant_gallery")
      .update({ caption })
      .eq("id", galleryId).eq("merchant_id", merchant.id);
    if (error) throw error;
    showToast("Caption updated");
    await loadMerchantAiGallery();
  } catch (error) {
    showToast(error.message || "Could not update caption");
  }
}

async function moveMerchantGalleryItem(galleryId, direction, publicRows) {
  const index = publicRows.findIndex(r => r.id === galleryId);
  if (index < 0) return;
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= publicRows.length) return;
  const currentItem = publicRows[index];
  const targetItem = publicRows[targetIndex];
  const newOrderCurrent = targetItem.sort_order ?? targetIndex;
  const newOrderTarget = currentItem.sort_order ?? index;
  try {
    await ensureMerchantSupabaseSession();
    const { data: authData, error: authError } = await customerSupabase.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) throw new Error("Please sign in again.");
    const merchant = await getMerchantDirectoryRecord(user);
    const { error: firstUpdateError } = await customerSupabase.from("merchant_gallery")
      .update({ sort_order: newOrderCurrent }).eq("id", currentItem.id).eq("merchant_id", merchant.id);
    if (firstUpdateError) throw firstUpdateError;
    const { error: secondUpdateError } = await customerSupabase.from("merchant_gallery")
      .update({ sort_order: newOrderTarget }).eq("id", targetItem.id).eq("merchant_id", merchant.id);
    if (secondUpdateError) throw secondUpdateError;
    showToast("Gallery reordered");
    await loadMerchantAiGallery();
  } catch (error) {
    showToast(error.message || "Could not reorder gallery");
  }
}

async function refreshPosterPublishControls() {
  const container = document.querySelector("#posterPublicPublishTools");
  if (!container || !isMerchantDashboard()) return;
  try {
    await ensureMerchantSupabaseSession();
    const { data: authData, error: authError } = await customerSupabase.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) return;
    const { data: rows, error } = await customerSupabase.from("merchant_ai_gallery")
      .select("id,service_name,design_number,public_gallery_id,created_at")
      .eq("auth_user_id", user.id).order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    if (!rows?.length) {
      container.innerHTML = '<p class="merchant-ai-gallery-status">Rendered posters will appear here. Select one or more to publish for customers.</p>';
      return;
    }
    container.innerHTML = '<div class="merchant-publish-toolbar"><strong>Publish AI posters</strong><button type="button" data-publish-selected>Move selected to Public Gallery</button></div><div class="merchant-publish-list">' +
      rows.map((row) => '<label class="merchant-publish-choice"><input type="checkbox" data-publish-ai-id="' + escapeDirectoryText(row.id) + '"' + (row.public_gallery_id ? ' disabled' : '') + '><span>' + escapeDirectoryText(row.service_name || "AI poster") + ' · Design ' + Number(row.design_number || 1) + '</span><button type="button" data-publish-one="' + escapeDirectoryText(row.id) + '"' + (row.public_gallery_id ? ' disabled' : '') + '>' + (row.public_gallery_id ? 'Published' : 'Move to public') + '</button></label>').join("") +
      '</div>';
  } catch (error) {
    console.error("Could not load AI poster publishing controls:", error);
    container.innerHTML = '<p class="merchant-ai-gallery-status">Sign in as a merchant to publish rendered posters.</p>';
  }
}

async function saveAiPosterToMerchantGallery(detail) {
  if (!isMerchantDashboard()) return;
  if (!detail || typeof detail.imageDataUrl !== "string" || !detail.imageDataUrl.startsWith("data:image/")) return;
  try {
    await ensureMerchantSupabaseSession();
    const { data: userResult, error: userError } = await customerSupabase.auth.getUser();
    if (userError) throw userError;
    const user = userResult?.user;
    if (!user?.id) throw new Error("Please sign in again to save this poster.");
    const response = await fetch(detail.imageDataUrl);
    if (!response.ok) throw new Error("Could not prepare the rendered poster.");
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) throw new Error("The rendered file is not an image.");
    if (blob.size > 12 * 1024 * 1024) throw new Error("This rendered poster is larger than the 12 MB gallery limit.");
    const extension = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
    const objectPath = user.id + "/" + Date.now() + "-design-" + Number(detail.design || 1) + "." + extension;
    const { error: uploadError } = await customerSupabase.storage.from("merchant-ai-gallery")
      .upload(objectPath, blob, { upsert: false, contentType: blob.type, cacheControl: "3600" });
    if (uploadError) throw new Error("Could not save poster to your gallery: " + uploadError.message);
    const { error: rowError } = await customerSupabase.from("merchant_ai_gallery").insert({
      auth_user_id: user.id, storage_path: objectPath,
      service_name: String(detail.service || "").slice(0, 80),
      business_name: String(detail.business || "").slice(0, 80),
      design_number: Number(detail.design || 1)
    });
    if (rowError) {
      await customerSupabase.storage.from("merchant-ai-gallery").remove([objectPath]);
      throw new Error("Poster uploaded but gallery record could not be saved: " + rowError.message);
    }
    if (document.querySelector("#merchantDashboardGallery")) await loadMerchantAiGallery();
    await refreshPosterPublishControls();
    showToast("AI poster saved to your gallery");
  } catch (error) {
    console.error("AI poster gallery save failed:", error);
    showToast(error.message || "Could not save AI poster to gallery");
  }
}

function merchantPublicGalleryObjectPath(imageUrl) {
  try {
    const parsed = new URL(imageUrl);
    const marker = "/storage/v1/object/public/merchant-public-gallery/";
    const index = parsed.pathname.indexOf(marker);
    if (index < 0) return "";
    return parsed.pathname.slice(index + marker.length).split("/").map(part => decodeURIComponent(part)).join("/");
  } catch { return ""; }
}

async function signMerchantPublicGalleryImage(imageUrl) {
  const objectPath = merchantPublicGalleryObjectPath(imageUrl);
  if (!objectPath) return "";
  const { data, error } = await customerSupabase.storage.from("merchant-public-gallery").createSignedUrl(objectPath, 3600);
  return error ? "" : (data?.signedUrl || "");
}
async function loadMerchantAiGallery() {
  const container = workspaceView.querySelector("#merchantDashboardGallery");
  if (!container) return;
  container.innerHTML = '<p class="merchant-ai-gallery-status">Loading your public and private galleries…</p>';
  try {
    await ensureMerchantSupabaseSession();
    const { data: authData, error: authError } = await customerSupabase.auth.getUser();
    if (authError) throw authError;
    const user = authData?.user;
    if (!user?.id) throw new Error("Please sign in again to view your gallery.");
    // A merchant Auth account may exist before it has a public directory row.
    // Keep the private AI gallery usable while reporting the missing public link.
    let merchant = null;
    let publicRows = [];
    let publicError = null;
    try {
      merchant = await getMerchantDirectoryRecord(user);
    } catch (directoryError) {
      publicError = directoryError;
      console.warn("Merchant directory profile is not linked yet:", directoryError);
    }

    // Load the customer-facing portfolio only when a directory profile exists.
    if (merchant?.id) {
      const publicResult = await customerSupabase.from("merchant_gallery")
        .select("id,image_url,caption,sort_order,is_approved,moderation_note,created_at")
        .eq("merchant_id", merchant.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      publicRows = await Promise.all((publicResult.data || []).map(async item => ({
        ...item,
        signed_image_url: await signMerchantPublicGalleryImage(item.image_url)
      })));
      publicError = publicResult.error || null;
    }

    let privateRows = [];
    let privateError = null;
    const privateResult = await customerSupabase.from("merchant_ai_gallery")
      .select("id,storage_path,service_name,business_name,design_number,public_gallery_id,created_at")
      .eq("auth_user_id", user.id)
      .order("created_at", { ascending: false });
    privateRows = privateResult.data || [];
    privateError = privateResult.error || null;

    const publicCards = (publicRows || []).map((item, index) => '<article class="merchant-ai-gallery-card"><img loading="lazy" data-open-poster src="' + escapeDirectoryText(item.signed_image_url) + '" alt="' + escapeDirectoryText(item.caption || "Public merchant image") + '" title="Click to view full poster" style="cursor:zoom-in"><div class="merchant-ai-gallery-meta"><strong>' + escapeDirectoryText(item.caption || "Public portfolio image") + '</strong><small>' + (item.is_approved ? "Approved · visible to customers" : "Pending moderation · not visible to customers") + '</small><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><button type="button" data-edit-caption="' + escapeDirectoryText(item.id) + '" data-current-caption="' + escapeDirectoryText(item.caption || "") + '">Edit caption</button>' + (index > 0 ? '<button type="button" data-move-up="' + escapeDirectoryText(item.id) + '">↑ Up</button>' : '') + (index < publicRows.length - 1 ? '<button type="button" data-move-down="' + escapeDirectoryText(item.id) + '">↓ Down</button>' : '') + '<button type="button" data-unpublish-gallery="' + escapeDirectoryText(item.id) + '">Remove</button></div></div></article>').join("");

    let privateMarkup = "";
    if (privateError) {
      console.error("Private AI gallery load failed:", privateError);
      privateMarkup = '<div class="workspace-empty"><strong>AI Gallery could not load</strong><span>' + escapeDirectoryText(privateError.message || "Check the merchant AI gallery table permissions.") + '</span></div>';
    } else {
      const privateCards = await Promise.all(privateRows.map(async (item) => {
        const { data: signed, error: signedError } = await customerSupabase.storage.from("merchant-ai-gallery").createSignedUrl(item.storage_path, 3600);
        if (signedError || !signed?.signedUrl) return "";
        const title = item.service_name || "AI poster";
        const date = item.created_at ? new Date(item.created_at).toLocaleDateString() : "";
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        return '<article class="merchant-ai-gallery-card"><img loading="lazy" data-open-poster src="' + escapeDirectoryText(signed.signedUrl) + '" alt="' + escapeDirectoryText(title) + ' poster" title="Click to view full poster" style="cursor:zoom-in"><div class="merchant-ai-gallery-meta"><strong>' + escapeDirectoryText(title) + '</strong><small>' + escapeDirectoryText(date) + ' · Design ' + Number(item.design_number || 1) + (item.public_gallery_id ? ' · Public' : ' · Private') + '</small><button type="button" data-gallery-download="' + escapeDirectoryText(signed.signedUrl) + '" data-gallery-filename="' + escapeDirectoryText(slug + '-poster-' + Number(item.design_number || 1) + '.png') + '">Download image</button>' + (item.public_gallery_id ? '<button type="button" disabled>Already public</button>' : '<button type="button" data-publish-one="' + escapeDirectoryText(item.id) + '">Move to public gallery</button>') + '</div></article>';
      }));
      privateMarkup = (privateRows.length ? '<div class="merchant-publish-toolbar"><label><input type="checkbox" data-select-all-private> Select all private posters</label><button type="button" data-publish-selected>Bulk move to Public Gallery</button></div><div class="merchant-ai-gallery-grid">' + privateCards.map((card,index) => {
        const row = privateRows[index];
        return card ? card.replace('<article class="merchant-ai-gallery-card">','<article class="merchant-ai-gallery-card" data-private-gallery-card="' + escapeDirectoryText(row.id) + '">').replace('<div class="merchant-ai-gallery-meta">','<div class="merchant-ai-gallery-meta"><label class="merchant-publish-choice"><input type="checkbox" data-publish-ai-id="' + escapeDirectoryText(row.id) + '"' + (row.public_gallery_id ? ' disabled checked' : '') + '> Select to publish</label>') : '';
      }).filter(Boolean).join("") + '</div>' : '<div class="workspace-empty"><strong>No AI posters saved yet</strong><span>Render posters in AI Marketing. They will appear here automatically.</span><button type="button" data-action="go-marketing" data-marketing-tab="poster">Create posters</button></div>');
    }

    const publicSection = publicError
      ? '<div class="workspace-empty"><strong>Public Gallery is not linked yet</strong><span>' + escapeDirectoryText(publicError.message || "Check merchant_gallery table permissions.") + '</span><small>Save or link your merchant directory profile before publishing posters for customers.</small><button type="button" data-merchant-profile>Open merchant profile</button></div>'
      : ((publicRows || []).length
        ? '<div class="merchant-ai-gallery-grid">' + publicCards + '</div>'
        : '<div class="workspace-empty"><strong>No public images yet</strong><span>Publish AI posters below to display them on your customer-facing merchant profile.</span></div>');

    container.querySelectorAll("[data-edit-caption]").forEach(btn => {
      btn.addEventListener("click", () => updateMerchantGalleryCaption(btn.dataset.editCaption, btn.dataset.currentCaption));
    });
    container.querySelectorAll("[data-move-up]").forEach(btn => {
      btn.addEventListener("click", () => moveMerchantGalleryItem(btn.dataset.moveUp, "up", publicRows));
    });
    container.querySelectorAll("[data-move-down]").forEach(btn => {
      btn.addEventListener("click", () => moveMerchantGalleryItem(btn.dataset.moveDown, "down", publicRows));
    });

    container.innerHTML = '<section class="merchant-public-gallery-section"><h3>Public Gallery <span>' + (publicRows || []).length + '</span></h3><p>These are the images customers can see on your merchant profile.</p>' + publicSection + '</section>' +
      '<section class="merchant-private-gallery-section"><h3>My AI Gallery <span>' + (privateRows || []).length + '</span></h3><p>Rendered AI posters are saved here. Select posters to publish them for customers.</p>' + privateMarkup + '</section>';
    if (!publicError && !privateError) await refreshPosterPublishControls();
  } catch (error) {
    console.error("Merchant gallery load failed:", error);
    container.innerHTML = '<div class="workspace-empty"><strong>Gallery could not load</strong><span>' + escapeDirectoryText(error.message || "Check your connection and try again.") + '</span><button type="button" data-gallery-refresh>Try again</button></div>';
  }
}
async function ensureMerchantSupabaseSession() {
  if (!customerSupabase) throw new Error("Supabase authentication is not ready. Please refresh and sign in again.");
  const saved = JSON.parse(localStorage.getItem("sb-auth-session") || "{}");
  if (!saved.access_token || !saved.refresh_token) throw new Error("Your merchant session expired. Please sign in again.");
  const { error } = await customerSupabase.auth.setSession({ access_token: saved.access_token, refresh_token: saved.refresh_token });
  if (error) throw error;
}
function openMerchantServicesPicker() {
  document.querySelector("#merchantServicesDialog")?.remove();
  let selected = [];
  try { selected = JSON.parse(localStorage.getItem("sb-merchant-services") || "[]"); } catch {}
  const cards = categories.map(([name,iconUrl,color]) => '<button type="button" class="category-card merchant-service-option ' + (selected.includes(name) ? "selected" : "") + '" aria-label="Toggle ' + escapeDirectoryText(name) + ' service" data-service-toggle="' + escapeDirectoryText(name) + '" aria-pressed="' + (selected.includes(name) ? "true" : "false") + '" style="background:' + color + '"><img class="category-icon" src="' + escapeDirectoryText(iconUrl) + '" alt="" aria-hidden="true" loading="lazy"></button>').join("");
  const dialog = document.createElement("div");
  dialog.id = "merchantServicesDialog"; dialog.className = "booking-overlay merchant-services-overlay";
  dialog.innerHTML = '<section class="booking-dialog merchant-services-dialog" role="dialog" aria-modal="true" aria-labelledby="merchantServicesTitle"><div class="booking-dialog-head"><div><span class="booking-eyebrow">YOUR BUSINESS</span><h2 id="merchantServicesTitle">Add this services</h2></div><button type="button" class="booking-close" data-close-services aria-label="Close">×</button></div><p class="booking-intro">Choose all services your business offers. Category cards match the customer home page.</p><div class="merchant-services-grid">' + cards + '</div><button type="button" class="booking-submit" data-save-services>Save selected services</button></section>';
  // The dialog is appended to document.body, outside workspaceView.
  // Handle its controls here so category selection and Save/Close clicks work.
  dialog.addEventListener("click", async event => {
    if (event.target === dialog) {
      dialog.remove();
      return;
    }
    const closeButton = event.target.closest("[data-close-services]");
    if (closeButton) {
      dialog.remove();
      return;
    }
    const serviceCard = event.target.closest("[data-service-toggle]");
    if (serviceCard) {
      serviceCard.classList.toggle("selected");
      serviceCard.setAttribute("aria-pressed", serviceCard.classList.contains("selected") ? "true" : "false");
      return;
    }
    if (event.target.closest("[data-save-services]")) {
      await saveMerchantServices();
    }
  });
  document.body.append(dialog);
}
async function saveMerchantServices() {
  const dialog = document.querySelector("#merchantServicesDialog"); if (!dialog) return;
  const selected = [...dialog.querySelectorAll("[data-service-toggle].selected")].map(card => card.dataset.serviceToggle);
  if (!selected.length) { showToast("Select at least one service"); return; }
  const button = dialog.querySelector("[data-save-services]"); button.disabled = true; button.textContent = "Saving…";
  try {
    await ensureMerchantSupabaseSession();
    const { data: currentSession } = await customerSupabase.auth.getSession();
    const token = currentSession?.session?.access_token;
    if (!token) throw new Error("Your merchant session expired. Please sign in again.");
    const response = await fetch("/api/merchants?resource=profile", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
      body: JSON.stringify({ action: "services", services: selected })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not save merchant services.");
    const { error } = await customerSupabase.auth.updateUser({ data: { merchant_services: selected } });
    if (error) throw error;
    localStorage.setItem("sb-merchant-services", JSON.stringify(selected)); dialog.remove(); renderWorkspace("Services"); showToast(selected.length + " services saved");
  } catch (error) { button.disabled = false; button.textContent = "Save selected services"; showToast(error.message || "Could not save services"); }
}

/* Private customer/merchant inbox. The API verifies the Supabase access token
   and enforces participant access on every conversation request. */
let activePrivateConversation = "";
let pendingPrivateInboxTarget = null;
let privateInboxPollInterval = null;

function clearPrivateInboxPoll() {
  if (privateInboxPollInterval) {
    window.clearInterval(privateInboxPollInterval);
    privateInboxPollInterval = null;
  }
}

async function updateInboxUnreadBadges() {
  if (!customerSupabase) return;
  try {
    const data = await privateMessageRequest("/api/messages");
    const conversations = data.conversations || [];
    const totalUnread = conversations.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);
    document.querySelectorAll('[data-tab="Inbox"], [data-drawer-item="Inbox"]').forEach(el => {
      let badge = el.querySelector(".nav-unread-badge");
      if (totalUnread > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "nav-unread-badge";
          badge.style.cssText = "position:absolute;top:6px;right:18px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;line-height:1;";
          el.style.position = el.style.position || "relative";
          el.append(badge);
        }
        badge.textContent = totalUnread;
      } else {
        badge?.remove();
      }
    });
  } catch {}
}

window.setInterval(updateInboxUnreadBadges, 30000);

async function privateMessageRequest(url, options = {}) {
  if (!customerSupabase) throw new Error("Authentication is not ready. Please sign in again.");
  const { data } = await customerSupabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error("Your session expired. Please sign in again.");
  const response = await fetch(url, { ...options, headers: { "Accept":"application/json", ...(options.headers||{}), "Authorization":"Bearer "+token } });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(result.error || "Messaging request failed.");
  return result;
}
function openPrivateInbox(target = null) {
  pendingPrivateInboxTarget = target;
  navigateTo("Inbox");
}
async function loadPrivateInbox() {
  clearPrivateInboxPoll();
  const root = workspaceView.querySelector("#privateInbox");
  if (!root) return;
  root.innerHTML = '<p class="merchant-ai-gallery-status">Loading your conversations…</p>';
  try {
    const data = await privateMessageRequest("/api/messages");
    const conversations = data.conversations || [];
    updateInboxUnreadBadges();
    const list = conversations.map(c => {
      const label = data.accountType === "merchant" ? (c.customer_label || "Customer") : (c.merchant?.name || "Service provider");
      const unread = Number(c.unread_count || 0);
      const isSelected = c.id === activePrivateConversation;
      const unreadText = unread ? ', ' + unread + ' unread message' + (unread > 1 ? 's' : '') : '';
      return '<button type="button" class="private-conversation ' + (isSelected ? 'active' : '') + '" data-private-conversation="' + escapeDirectoryText(c.id) + '" aria-label="Conversation with ' + escapeDirectoryText(label) + unreadText + '" ' + (isSelected ? 'aria-selected="true"' : '') + '><span><strong>' + escapeDirectoryText(label) + '</strong><small>' + (c.merchant?.public_id ? escapeDirectoryText(c.merchant.public_id) : "Private conversation") + '</small><small>' + escapeDirectoryText(c.last_message?.body || "Start a conversation") + '</small></span><span class="private-conversation-arrow" aria-hidden="true">›</span>' + (unread ? '<b>' + unread + '</b>' : '') + '</button>';
    }).join("");
    root.innerHTML = '<div class="private-inbox-layout"><aside class="private-conversation-list">'+(list||'<div class="workspace-empty">💬<strong>No conversations yet</strong><span>Open a merchant profile and tap Message merchant to start a private conversation.</span></div>')+'</aside><section class="private-chat-panel" id="privateChatPanel"><div class="workspace-empty">Select a conversation to read messages.</div></section></div>';
    root.querySelectorAll("[data-private-conversation]").forEach(button=>button.addEventListener("click",()=>loadPrivateConversation(button.dataset.privateConversation)));
    if(pendingPrivateInboxTarget && data.accountType==="customer"){
      const target=pendingPrivateInboxTarget; pendingPrivateInboxTarget=null;
      await startPrivateConversation(target);
    } else if(activePrivateConversation && conversations.some(c=>c.id===activePrivateConversation)){
      await loadPrivateConversation(activePrivateConversation);
    }

    privateInboxPollInterval = window.setInterval(async () => {
      try {
        await privateMessageRequest("/api/messages");
        updateInboxUnreadBadges();
      } catch {}
    }, 15000);
  } catch(error) {
    root.innerHTML = '<div class="workspace-empty"><strong>Inbox could not load</strong><span>'+escapeDirectoryText(error.message||"Please try again.")+'</span><button type="button" data-inbox-retry>Try again</button></div>';
    root.querySelector("[data-inbox-retry]")?.addEventListener("click",loadPrivateInbox);
  }
}
async function startPrivateConversation(target) {
  const root=workspaceView.querySelector("#privateInbox");
  if(!root)return;
  root.querySelector("#privateChatPanel").innerHTML='<div class="workspace-empty">Opening private conversation…</div>';
  try {
    const result=await privateMessageRequest("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({merchantId:target.merchantId,action:"start"})});
    activePrivateConversation=result.conversationId;
    await loadPrivateInbox();
    await loadPrivateConversation(activePrivateConversation);
  } catch(error) {
    root.querySelector("#privateChatPanel").innerHTML='<div class="workspace-empty"><strong>Could not start conversation</strong><span>'+escapeDirectoryText(error.message)+'</span></div>';
  }
}
async function loadPrivateConversation(id) {
  activePrivateConversation=id;
  const root=workspaceView.querySelector("#privateInbox");
  const panel=root?.querySelector("#privateChatPanel");
  if(!panel)return;
  panel.innerHTML='<p class="merchant-ai-gallery-status">Loading messages…</p>';
  try {
    const data=await privateMessageRequest("/api/messages?conversationId="+encodeURIComponent(id));
    const { data: sessionData } = customerSupabase ? await customerSupabase.auth.getSession().catch(()=>({})) : {};
    const session=JSON.parse(localStorage.getItem("sb-auth-session")||"{}");
    const ownId=sessionData?.session?.user?.id||session.user?.id||"";
    const messages=(data.messages||[]).map(m=>'<div class="private-message '+(m.sender_id===ownId?'mine':'theirs')+'"><p>'+escapeDirectoryText(m.body)+'</p><small>'+new Date(m.created_at).toLocaleString()+'</small></div>').join("");
    panel.innerHTML='<div class="private-chat-heading"><button type="button" class="private-chat-back" aria-label="Back to conversations">‹</button><strong>Private conversation</strong></div><div class="private-message-thread">'+(messages||'<div class="workspace-empty">No messages yet. Say hello!</div>')+'</div><form class="private-message-form" id="privateMessageForm"><textarea name="message" rows="2" maxlength="4000" required placeholder="Write a private message… (Press Enter to send)"></textarea><button type="submit">Send</button></form>';
    panel.querySelector(".private-chat-back")?.addEventListener("click",()=>{activePrivateConversation="";loadPrivateInbox();});

    const textarea = panel.querySelector("textarea[name='message']");
    textarea?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        panel.querySelector("#privateMessageForm")?.requestSubmit();
      }
    });

    panel.querySelector("#privateMessageForm")?.addEventListener("submit",async event=>{
      event.preventDefault();
      const form=event.currentTarget, field=form.elements.message, button=form.querySelector("button");
      const msgText = field.value.trim();
      if (!msgText) return;
      button.disabled=true;
      try{
        await privateMessageRequest("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:id,message:msgText})});
        await loadPrivateConversation(id);
      }catch(error){showToast(error.message||"Message could not be sent.");button.disabled=false;}
    });
    const thread=panel.querySelector(".private-message-thread"); if(thread)thread.scrollTop=thread.scrollHeight;
    root.querySelectorAll(".private-conversation").forEach(button=>button.classList.toggle("active",button.dataset.privateConversation===id));
  }catch(error){panel.innerHTML='<div class="workspace-empty"><strong>Messages unavailable</strong><span>'+escapeDirectoryText(error.message)+'</span></div>';}
}


function renderWorkspace(page) {
  const savedAuthUser = (() => { try { return JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user || {}; } catch { return {}; } })();
  const savedAuthMetadata = savedAuthUser.user_metadata || {};
  const profileName = localStorage.getItem("sb-profile-name") || savedAuthMetadata.full_name || savedAuthUser.email || "Kap Carpentry";
  const profilePhone = localStorage.getItem("sb-profile-phone") || savedAuthMetadata.phone || "";
  const profileEmail = localStorage.getItem("sb-profile-email") || savedAuthMetadata.contact_email || savedAuthUser.email || "";
  const profileCity = localStorage.getItem("sb-profile-city") || savedAuthMetadata.city || "";
  const profileProvince = localStorage.getItem("sb-profile-province") || savedAuthMetadata.province || "";
  const pages = {
    Bookings: workspaceCard("Bookings", "Manage incoming and completed customer bookings.", '<div id="merchantBookings"><p>Loading your bookings...</p></div>'),
    Services: workspaceCard("My services", "Tap a category to add or remove it from your public merchant profile.", '<div class="merchant-services-summary" id="merchantServicesSummary"></div><button type="button" class="merchant-add-services" data-open-services>+ Add this services</button>'),
    Gallery: workspaceCard("Public gallery", "Preview the portfolio images customers can browse when they view your services.", '<div id="merchantDashboardGallery"></div>'),
    Inbox: workspaceCard("Inbox", "Private conversations with your customers or service providers.", '<div id="privateInbox" class="private-inbox"><p class="merchant-ai-gallery-status">Loading your conversations…</p></div>'),
    Profile: workspaceCard("Edit merchant profile", "Update your business information and public profile photo.", '<form id="profileForm" class="workspace-form"><div class="merchant-profile-photo-editor"><img id="merchantProfilePreview" src="' + escapeDirectoryText(localStorage.getItem("sb-profile-avatar") || savedAuthMetadata.avatar_url || "/assets/service-buddy-ai-logo.svg") + '" alt="Profile preview"><label class="merchant-photo-pick">Change profile image<input name="avatar" id="merchantAvatarFile" type="file" accept="image/*"></label></div><label>Business name<input name="name" maxlength="80" required value="' + escapeDirectoryText(profileName) + '"></label><label>Phone number<input name="phone" type="tel" maxlength="30" value="' + escapeDirectoryText(profilePhone) + '"></label><label>Email address<input name="email" type="email" maxlength="120" value="' + escapeDirectoryText(profileEmail) + '"></label><label>City<input name="city" type="text" maxlength="80" value="' + escapeDirectoryText(profileCity) + '" placeholder="Your business city"></label><label>Province<input name="province" type="text" maxlength="80" value="' + escapeDirectoryText(profileProvince) + '" placeholder="Province"></label><button type="submit">Save profile</button><p class="merchant-profile-feedback" id="merchantProfileFeedback" role="status"></p></form>'),
    Reviews: workspaceCard("Customer reviews", "Reviews will appear here after customers complete a booking.", '<div class="workspace-empty">⭐<strong>No reviews yet</strong><span>There are no customer reviews to display.</span></div>'),
    Subscription: workspaceCard("Subscription & credits", "The current screen displays demo credit balances. Billing and plan purchases are not connected yet.", '<div class="workspace-stats"><div><strong>8</strong><span>Poster credits</span></div><div><strong>4</strong><span>Video credits</span></div></div><button type="button" data-action="go-marketing">Create a marketing ad</button>'),
    Settings: workspaceCard("Settings", "Choose how this dashboard behaves on this device.", '<form id="settingsForm" class="workspace-form"><label class="workspace-check"><input type="checkbox" name="reduceMotion"> Reduce animations</label><label class="workspace-check"><input type="checkbox" name="compactCards"> Compact merchant cards</label><button type="submit">Save settings</button></form>'),
    "Contact Admin": workspaceCard("Contact admin", "There is no support email or live admin inbox configured in this project yet. You can copy a support request and send it through your usual channel.", '<textarea id="supportMessage" rows="4">Hello Service Buddy admin, I need help with my merchant account (Merchant ID: 1007).</textarea><button type="button" data-action="copy-support">Copy support request</button>'),
    Login: workspaceCard("Merchant login", "Sign in to your Service Buddy merchant account to manage your business and services.", '<button type="button" class="merchant-google-btn" data-merchant-google-login><span aria-hidden="true">G</span> Continue with Google</button><p class="auth-divider"><span>or sign in with email</span></p><form id="authLoginForm" class="workspace-form auth-form"><label>Merchant email address<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label><label>Password<input name="password" type="password" autocomplete="current-password" required minlength="6" maxlength="128" placeholder="Your password"></label><button type="submit">Login as merchant</button><p class="auth-feedback" role="status" aria-live="polite"></p></form><p class="auth-legal-links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></p>'),
    "Sign Up": workspaceCard("Create a merchant account", "Register your business on Service Buddy so customers can discover and book your services.", '<form id="authSignupForm" class="workspace-form auth-form"><label>Merchant / owner name<input name="name" type="text" autocomplete="name" required maxlength="80" placeholder="Your full name"></label><label>Merchant email address<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label><label>Password<input name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="128" placeholder="At least 8 characters"></label><button type="submit">Create merchant account</button><p class="auth-feedback" role="status" aria-live="polite"></p></form><p class="auth-legal-links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></p>')
  };
  if (page === "Services") {
    let selected = [];
    try { selected = JSON.parse(localStorage.getItem("sb-merchant-services") || JSON.stringify(JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user?.user_metadata?.merchant_services || [])); } catch {}
    pages.Services = workspaceCard("My services", "Manage the categories customers can find your business under.", '<div class="merchant-services-summary">' + (selected.length ? selected.map(name => '<span>' + escapeDirectoryText(name) + '</span>').join("") : '<p class="workspace-empty">No services selected yet. Add the services you offer.</p>') + '</div><button type="button" class="merchant-add-services" data-open-services>+ Add this services</button>');
  }
  if (page === "Gallery") {
    pages.Gallery = workspaceCard("Public Gallery", "These are the AI posters you have chosen to show customers on your public merchant profile. Manage your public work here.", '<div id="merchantDashboardGallery"><p class="merchant-ai-gallery-status">Loading your public and private posters…</p></div>');
  }
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home">← Dashboard</button><span>Service Buddy</span><button type="button" class="workspace-menu-button" aria-label="Open menu">☰</button></div>' + (pages[page] || workspaceCard(page, "This section is ready for setup.")) + '<p class="workspace-note">Some dashboard sections are awaiting their Supabase data connection.</p>';
  workspaceView.hidden = false;
  homeView.hidden = true;
  marketingView.hidden = true;
  if (page === "Gallery") loadMerchantAiGallery();
  if (page === "Inbox") loadPrivateInbox();
  if (page === "Bookings") window.loadMerchantBookings?.();
  const settings = JSON.parse(localStorage.getItem("sb-settings") || "{}");
  const reduce = workspaceView.querySelector('[name="reduceMotion"]');
  const compact = workspaceView.querySelector('[name="compactCards"]');
  if (reduce) reduce.checked = Boolean(settings.reduceMotion);
  if (compact) compact.checked = Boolean(settings.compactCards);
  document.documentElement.classList.toggle("sb-reduce-motion", Boolean(settings.reduceMotion));
  document.documentElement.classList.toggle("sb-compact-cards", Boolean(settings.compactCards));
}

function showMerchantRegistrationPrompt() {
  document.querySelector('#merchantRegistrationPrompt')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'merchantRegistrationPrompt';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:11000;display:grid;place-items:center;padding:20px;background:rgba(7,10,24,.72);backdrop-filter:blur(5px);';
  overlay.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="merchantRegistrationTitle" style="width:min(100%,360px);box-sizing:border-box;padding:25px 22px 22px;border:1px solid #343653;border-radius:22px;background:linear-gradient(145deg,#20213b,#111323);color:#fff;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.45)">' +
    '<div style="width:58px;height:58px;margin:0 auto 14px;display:grid;place-items:center;border-radius:18px;background:linear-gradient(135deg,#7654ef,#bd55cf);font-size:28px">✨</div>' +
    '<h2 id="merchantRegistrationTitle" style="margin:0 0 9px;font-size:21px">Merchant access only</h2>' +
    '<p style="margin:0 0 20px;color:#c6c8dc;font-size:14px;line-height:1.55">AI Marketing is available to registered Service Buddy merchants. Create a merchant account or log in to promote your business with AI.</p>' +
    '<button type="button" data-merchant-prompt-signup style="width:100%;padding:13px 16px;border:0;border-radius:12px;background:linear-gradient(90deg,#704be8,#b34fc7);color:#fff;font-size:15px;font-weight:800">Register as a Merchant</button>' +
    '<button type="button" data-merchant-prompt-login style="width:100%;margin-top:9px;padding:12px 16px;border:1px solid #555674;border-radius:12px;background:#292a43;color:#fff;font-size:14px;font-weight:700">Merchant Login</button>' +
    '<button type="button" data-merchant-prompt-close style="margin-top:13px;padding:8px 14px;border:0;background:transparent;color:#aeb1c8;font-size:13px">Maybe later</button>' +
    '</section>';
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-merchant-prompt-close]')) { overlay.remove(); return; }
    if (event.target.closest('[data-merchant-prompt-signup]')) { overlay.remove(); navigateTo('Sign Up'); }
    if (event.target.closest('[data-merchant-prompt-login]')) { overlay.remove(); navigateTo('Login'); }
  });
  document.body.append(overlay);
}
function navigateTo(destination) {
  if (destination !== "Inbox") {
    clearPrivateInboxPoll();
  }
  if (destination === "Subscription") {
    window.location.href = "/subscription/index.html";
    return;
  }
  const bottomNav = document.querySelectorAll(".nav-item");
  bottomNav.forEach((item) => {
    const isActive = item.dataset.tab === destination;
    item.classList.toggle("active", isActive);
    if (isActive) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  menu?.querySelectorAll(".drawer-link").forEach((item) => item.classList.toggle("selected", item.dataset.drawerItem === destination));
  if (destination === "Logout") {
    localStorage.removeItem("sb-auth-session");
    localStorage.removeItem("sb-merchant-google-login");
    updateCustomerHomeHeader();
    customerSupabase?.auth?.signOut?.();
    workspaceView.hidden = true; marketingView.hidden = true; homeView.hidden = false;
    updateCustomerDrawer();
    showToast("Signed out");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (destination === "Home") {
    if (isMerchantDashboard()) renderMerchantDashboard();
    else { workspaceView.hidden = true; marketingView.hidden = true; homeView.hidden = false; }
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else if (destination === "Profile" && !isMerchantDashboard()) {
    if (isCustomerAccountSession()) {
      renderCustomerProfile();
      workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      showCustomerLogin({ type: "profile" });
    }
  } else if (destination === "Favorites" && !isMerchantDashboard()) {
    renderCustomerFavorites();
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Inbox") {
    renderWorkspace("Inbox");
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "AI Marketing") {
    if (!isMerchantDashboard()) {
      showMerchantRegistrationPrompt();
      return;
    }
    workspaceView.hidden = true;
    homeView.hidden = true;
    marketingView.hidden = false;
    marketingView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Bookings" && !isMerchantDashboard()) {
    renderCustomerBookings();
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Services" && !isMerchantDashboard()) {
    workspaceView.hidden = true; marketingView.hidden = true; homeView.hidden = false;
    const target = document.querySelector(".categories-section");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    renderWorkspace(destination);
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
    if (destination === "Services" && isMerchantDashboard()) openMerchantServicesPicker();
  }
}

menu?.addEventListener("click", (event) => {
  const item = event.target.closest(".drawer-link");
  if (!item) return;
  navigateTo(item.dataset.drawerItem);
  setDrawerOpen(false);
});

document.addEventListener("click", (event) => {
  const signupBtn = event.target.closest('[data-action="go-merchant-signup"]');
  if (signupBtn) {
    setDrawerOpen(false);
    openMerchantOnboardingWizard();
    return;
  }
  const shareBtn = event.target.closest("[data-share-link]");
  if (shareBtn) {
    const url = shareBtn.dataset.shareLink;
    navigator.clipboard.writeText(url).then(() => {
      showToast("Shareable portfolio link copied to clipboard!");
    }).catch(() => {
      prompt("Copy your shareable merchant link:", url);
    });
    return;
  }
  const loginBtn = event.target.closest('[data-action="go-merchant-login"]');
  if (loginBtn) {
    setDrawerOpen(false);
    navigateTo("Login");
    return;
  }
  const customerLoginBtn = event.target.closest('[data-action="customer-login"]');
  if (customerLoginBtn) {
    setDrawerOpen(false);
    showCustomerLogin({ type: "login" });
    return;
  }
});

renderHomeRecruitCard();
document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => navigateTo(item.dataset.tab)));
document.querySelector(".see-all")?.addEventListener("click", () => navigateTo("Bookings"));
async function executeAiSearch(searchTerm, cityName = "") {
  const service = String(searchTerm || "").trim();
  if (!service) return;

  if (typeof navigateTo === "function") {
    navigateTo("Home");
  } else if (typeof homeView !== "undefined" && homeView) {
    homeView.hidden = false;
    if (typeof workspaceView !== "undefined" && workspaceView) workspaceView.hidden = true;
    if (typeof marketingView !== "undefined" && marketingView) marketingView.hidden = true;
  }

  const normalized = service.toLowerCase();
  const matchIndex = categories.findIndex(([name]) => {
    const category = name.toLowerCase();
    return category === normalized || category.includes(normalized) || normalized.includes(category);
  });

  let targetCategory = service;
  if (matchIndex >= 0) {
    targetCategory = categories[matchIndex][0];
    const page = Math.floor(matchIndex / perPage);
    if (typeof setCurrentPage === "function") {
      setCurrentPage(page, true);
    }
    document.querySelector(".categories-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    const card = track?.querySelectorAll(".category-card")[matchIndex];
    track?.querySelector(".category-card.selected")?.classList.remove("selected");
    card?.classList.add("selected");
  }

  showToast("AI Searching for " + targetCategory + " providers…");
  await loadMerchantsForCategory(targetCategory, cityName);
}
window.executeAiSearch = executeAiSearch;

document.querySelector("#startAiSearchButton")?.addEventListener("click", (e) => {
  e.preventDefault();
  if (typeof window.openAiSearchOverlay === "function") {
    window.openAiSearchOverlay();
  } else {
    const requestedService = window.prompt("What service do you need? (Example: plumber, electrician, carpenter)");
    if (requestedService) executeAiSearch(requestedService);
  }
});

workspaceView.addEventListener("click", async (event) => {
  const posterImage = event.target.closest("[data-open-poster]");
  if (posterImage) {
    const caption = posterImage.alt || "AI poster";
    openMerchantImageViewer([{ image_url: posterImage.currentSrc || posterImage.src, caption }], 0);
    return;
  }
  const removeFavorite = event.target.closest("[data-remove-favorite]");
  if (removeFavorite) {
    const merchantId = removeFavorite.dataset.removeFavorite;
    const token = await getCustomerAccessToken();
    if (token) {
      try {
        await fetch("/api/merchants?resource=favorites&merchantId=" + encodeURIComponent(merchantId), {
          method: "DELETE",
          headers: { "Authorization": "Bearer " + token }
        });
      } catch {}
    }
    const favorites = (serverFavoritesCache || getCustomerFavorites()).filter((item) => String(item.id) !== String(merchantId));
    serverFavoritesCache = favorites;
    localStorage.setItem("sb-customer-favorites", JSON.stringify(favorites));
    renderCustomerFavorites();
    showToast("Favorite removed");
    return;
  }
  if (event.target.closest(".merchant-dash-menu,.workspace-menu-button")) { setDrawerOpen(true, menuButtons[0]); return; }
  if (event.target.closest("[data-merchant-category]")) { navigateTo("Services"); openMerchantServicesPicker(); return; }
  if (event.target.closest("[data-merchant-profile]")) { navigateTo("Profile"); return; }
  if (event.target.closest("[data-open-services]")) { openMerchantServicesPicker(); return; }
  const serviceCard = event.target.closest("[data-service-toggle]");
  if (serviceCard) { serviceCard.classList.toggle("selected"); serviceCard.setAttribute("aria-pressed", serviceCard.classList.contains("selected") ? "true" : "false"); return; }
  if (event.target.closest("[data-save-services]")) { await saveMerchantServices(); return; }
  if (event.target.closest("[data-close-services]")) { document.querySelector("#merchantServicesDialog")?.remove(); return; }
  if (event.target.closest("[data-merchant-gallery]")) { navigateTo("Gallery"); return; }
  if (event.target.closest("[data-gallery-refresh]")) { await loadMerchantAiGallery(); return; }
  const selectAllPrivate = event.target.closest("[data-select-all-private]");
  if (selectAllPrivate) {
    workspaceView.querySelectorAll("[data-publish-ai-id]:not(:disabled)").forEach((box) => { box.checked = selectAllPrivate.checked; });
    return;
  }
  const publishOne = event.target.closest("[data-publish-one]");
  if (publishOne) {
    publishOne.disabled = true;
    try { await publishSelectedAiGalleryItems([publishOne.dataset.publishOne]); }
    catch (error) { showToast(error.message || "Could not publish poster"); }
    finally { publishOne.disabled = false; }
    return;
  }
  const publishSelected = event.target.closest("[data-publish-selected]");
  if (publishSelected) {
    const scope = publishSelected.closest("#posterPublicPublishTools") || workspaceView;
    const ids = [...scope.querySelectorAll("[data-publish-ai-id]:checked:not(:disabled)")].map((box) => box.dataset.publishAiId);
    publishSelected.disabled = true;
    try { await publishSelectedAiGalleryItems(ids); }
    finally { publishSelected.disabled = false; }
    return;
  }
  const unpublish = event.target.closest("[data-unpublish-gallery]");
  if (unpublish) {
    unpublish.disabled = true;
    try { await unpublishMerchantGalleryItem(unpublish.dataset.unpublishGallery); }
    catch (error) { showToast(error.message || "Could not remove poster"); unpublish.disabled = false; }
    return;
  }
  const galleryDownload = event.target.closest("[data-gallery-download]");
  if (galleryDownload) {
    const url = galleryDownload.dataset.galleryDownload;
    const filename = galleryDownload.dataset.galleryFilename || "service-buddy-ai-poster.png";
    galleryDownload.disabled = true;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Could not download this poster.");
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) { showToast(error.message || "Download failed"); }
    finally { galleryDownload.disabled = false; }
    return;
  }
  const googleLoginButton = event.target.closest("[data-merchant-google-login]");
  if (googleLoginButton) {
    await startMerchantGoogleLogin(googleLoginButton);
    return;
  }
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "go-home") navigateTo("Home");
  if (action === "customer-signout") navigateTo("Logout");
  if (action === "go-marketing") {
    navigateTo("AI Marketing");
    const targetTab = event.target.closest("[data-marketing-tab]")?.dataset.marketingTab;
    if (targetTab === "poster") document.querySelector("#posterTab")?.click();
    if (targetTab === "video") document.querySelector("#videoTab")?.click();
  }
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
window.addEventListener("sb:ai-poster-rendered", (event) => {
  saveAiPosterToMerchantGallery(event.detail);
});

workspaceView.addEventListener("change", (event) => {
  if (event.target.matches('input[name="customerTheme"]')) {
    applyCustomerTheme(event.target.value);
    workspaceView.querySelectorAll('input[name="customerTheme"]').forEach((radio) => { radio.checked = radio.value === event.target.value; });
    return;
  }
  if (event.target.id === "merchantAvatarFile") {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { showToast("Choose an image file"); event.target.value = ""; return; }
    const preview = workspaceView.querySelector("#merchantProfilePreview"); if (preview) preview.src = URL.createObjectURL(file);
  }
});
workspaceView.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (event.target.id === "authLoginForm" || event.target.id === "authSignupForm") {
    const form = event.target;
    const data = new FormData(form);
    const feedback = form.querySelector(".auth-feedback");
    const submit = form.querySelector('button[type="submit"]');
    const isSignup = form.id === "authSignupForm";
    const config = window.SB_CONFIG || {};
    const supabaseUrl = String(config.SUPABASE_URL || "").replace(/\/$/, "");
    const anonKey = String(config.SUPABASE_ANON_KEY || "");
    if (!supabaseUrl || !anonKey) {
      if (feedback) feedback.textContent = "Authentication configuration is missing. Add SUPABASE_URL and SUPABASE_ANON_KEY in Vercel, then redeploy.";
      return;
    }
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const name = String(data.get("name") || "").trim();
    if (submit) { submit.disabled = true; submit.textContent = isSignup ? "Creating account…" : "Signing in…"; }
    if (feedback) feedback.textContent = isSignup ? "Creating your account securely…" : "Checking your account…";
    try {
      const endpoint = isSignup ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password";
      const response = await fetch(supabaseUrl + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: "Bearer " + anonKey },
        body: JSON.stringify(isSignup ? { email, password, data: { full_name: name, role: "merchant", account_type: "merchant" } } : { email, password })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.msg || result.message || result.error_description || result.error || "Authentication failed. Please check your details and try again.");
      const accountRole = result.user?.app_metadata?.role || result.user?.user_metadata?.role || result.user?.user_metadata?.account_type || "";
      if (!isSignup && accountRole && accountRole !== "merchant") throw new Error("This login is not a merchant account. Please use a merchant account.");
      if (!isSignup && result.access_token) {
        localStorage.setItem("sb-auth-session", JSON.stringify({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          token_type: result.token_type,
          expires_at: result.expires_at || null,
          user: result.user || null,
          account_type: "merchant"
        }));
        if (feedback) feedback.textContent = "Merchant signed in" + (result.user?.email ? " as " + result.user.email : "") + ".";
        showToast("Welcome back!");
      } else if (isSignup && result.access_token) {
        localStorage.setItem("sb-auth-session", JSON.stringify({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          token_type: result.token_type,
          expires_at: result.expires_at || null,
          user: result.user || null,
          account_type: "merchant"
        }));
        if (feedback) feedback.textContent = "Your merchant account is ready. You are now signed in.";
        showToast("Account created");
      } else {
        if (feedback) feedback.textContent = "Merchant account created. Check your email for the confirmation link before logging in.";
      }
    } catch (error) {
      if (feedback) feedback.textContent = error.message || "Unable to complete the request. Please try again.";
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = isSignup ? "Create merchant account" : "Login as merchant"; }
    }
    return;
  }
  if (event.target.id === "profileForm") {
    const form = event.target, data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const email = String(data.get("email") || "").trim();
    const city = String(data.get("city") || "").trim();
    const province = String(data.get("province") || "").trim();
    if (!name) return showToast("Business name is required");
    const feedback = form.querySelector("#merchantProfileFeedback");
    const submit = form.querySelector('button[type="submit"]');
    if (submit) { submit.disabled = true; submit.textContent = "Saving…"; }
    if (feedback) feedback.textContent = "Saving your profile to Supabase…";
    try {
      await ensureMerchantSupabaseSession();
      const { data: userResult, error: userError } = await customerSupabase.auth.getUser();
      if (userError) throw userError;
      const user = userResult?.user;
      if (!user?.id) throw new Error("Your merchant session expired. Please sign in again.");

      let avatarUrl = String(user.user_metadata?.avatar_url || localStorage.getItem("sb-profile-avatar") || "");
      const file = data.get("avatar");
      if (file && file.size) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) throw new Error("Please choose a JPG, PNG, WEBP, or GIF image.");
        if (file.size > 5 * 1024 * 1024) throw new Error("Profile image must be 5 MB or smaller.");
        const extByType = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
        const objectPath = user.id + "/avatar-" + Date.now() + "." + extByType[file.type];
        const { error: uploadError } = await customerSupabase.storage
          .from("merchant-avatars")
          .upload(objectPath, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
        if (uploadError) throw new Error("Supabase image upload failed: " + uploadError.message);
        avatarUrl = customerSupabase.storage.from("merchant-avatars").getPublicUrl(objectPath).data.publicUrl;
        if (!avatarUrl) throw new Error("Supabase did not return a public profile image URL.");
      }

      // Save account metadata, then create or link the directory row through the authenticated server endpoint.
      const { data: updatedUser, error: metadataError } = await customerSupabase.auth.updateUser({
        data: { full_name: name, phone, contact_email: email, avatar_url: avatarUrl }
      });
      if (metadataError) throw new Error("Image uploaded, but Supabase profile save failed: " + metadataError.message);
      const { data: currentSession } = await customerSupabase.auth.getSession();
      const token = currentSession?.session?.access_token;
      if (!token) throw new Error("Your merchant session expired. Please sign in again.");
      const directoryResponse = await fetch("/api/merchants?resource=profile", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ action: "profile", name, phone, email, city, province, avatarUrl })
      });
      const directoryResult = await directoryResponse.json().catch(() => ({}));
      if (!directoryResponse.ok) throw new Error(directoryResult.error || "Could not save the public merchant profile.");
      const merchantRow = directoryResult.merchant;
      localStorage.setItem("sb-profile-name", name);
      localStorage.setItem("sb-profile-phone", phone);
      localStorage.setItem("sb-profile-email", email);
      localStorage.setItem("sb-profile-city", city);
      localStorage.setItem("sb-profile-province", province);
      if (avatarUrl) localStorage.setItem("sb-profile-avatar", avatarUrl);
      const savedSession = JSON.parse(localStorage.getItem("sb-auth-session") || "{}");
      if (updatedUser?.user) {
        savedSession.user = updatedUser.user;
        localStorage.setItem("sb-auth-session", JSON.stringify(savedSession));
      }
      document.querySelectorAll(".mk-merchant-name").forEach(el => el.textContent = name);
      if (feedback) feedback.textContent = "Profile and profile image saved to your merchant account.";
      showToast("Merchant profile saved to Supabase");
      renderMerchantDashboard();
    } catch (error) {
      if (feedback) feedback.textContent = error.message || "Unable to save profile to Supabase.";
      showToast(error.message || "Unable to save profile");
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = "Save profile"; }
    }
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
const suggestionsWrap = document.querySelector("#promptSuggestions");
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

/* AI prompt character counter.
   The inline marketing controller in index.html owns the single AI Suggest
   click handler; do not register a second API request here. */
const charCount = document.querySelector("#posterCharCount");
function updatePromptCount() {
  if (charCount && promptField) charCount.textContent = promptField.value.length + "/200";
}
promptField?.addEventListener("input", updatePromptCount);
updatePromptCount();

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
  const posterLoading = document.querySelector("#posterLoading");
  if (posterLoading) posterLoading.hidden = false;
  const promoPreview = document.querySelector("#promoPreview");
  if (promoPreview) promoPreview.hidden = true;
  videoButton.disabled = true;
  if(captionOutput) captionOutput.hidden = true;
  if (posterDownload) posterDownload.hidden = true;
  setMarketingStatus("Creating your 9:16 poster with Grok Imagine…");
  try {
    const result = await requestJson("/api/marketing/poster", { ...getCampaignPayload(), format: "portrait", bakeText: true });
    if (!result.imageDataUrl || !result.imageDataUrl.startsWith("data:image/")) throw new Error("Grok returned an unsupported poster image format.");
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
  setMarketingStatus("Animating your 9:16 poster with Grok Imagine Video. This can take a little while…");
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
    if (!blob.size) throw new Error("Grok returned an empty video.");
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


// Native lazy loading for non-critical images added by app views.
function markNonCriticalImagesLazy(root) {
  (root || document).querySelectorAll?.("img:not(.brand-logo):not(.drawer-logo-icon):not(.sbai-generated-poster)").forEach((image) => {
    if (!image.hasAttribute("loading")) image.loading = "lazy";
    image.decoding = "async";
  });
}
markNonCriticalImagesLazy();
if ("MutationObserver" in window) {
  new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      if (node.matches?.("img")) markNonCriticalImagesLazy(node.parentNode || document);
      else markNonCriticalImagesLazy(node);
    }));
  }).observe(document.body, { childList: true, subtree: true });
}

/* ============================================================
   INTRO ANIMATION CONTROLLER (1.6s Location Pin Drop)
   ============================================================ */
(function setupIntroAnimation() {
  let introTimer = null;
  let dismissTimer = null;

  function runIntroAnimation(forceReplay = false) {
    const overlay = document.querySelector("#sbIntroOverlay");
    if (!overlay) return;

    // Clear any previous running timers
    if (introTimer) clearTimeout(introTimer);
    if (dismissTimer) clearTimeout(dismissTimer);

    // Reset overlay state and force reflow to restart CSS keyframe animations
    overlay.hidden = false;
    overlay.classList.remove("fade-out");

    // Force DOM reflow to re-trigger CSS animations from 0s
    void overlay.offsetWidth;

    // Reset inner animated elements by temporarily re-inserting stage if needed
    const stage = overlay.querySelector(".sb-intro-stage");
    if (stage && forceReplay) {
      const clone = stage.cloneNode(true);
      stage.parentNode.replaceChild(clone, stage);
    }
    const brand = overlay.querySelector(".sb-intro-brand");
    if (brand && forceReplay) {
      const cloneB = brand.cloneNode(true);
      brand.parentNode.replaceChild(cloneB, brand);
    }

    // Function to dismiss the intro overlay smoothly
    function dismissIntro() {
      if (overlay.classList.contains("fade-out")) return;
      overlay.classList.add("fade-out");
      dismissTimer = setTimeout(() => {
        overlay.hidden = true;
      }, 510);
    }

    // Allow user to skip by tapping anywhere on the overlay
    const handleTapSkip = () => {
      dismissIntro();
      overlay.removeEventListener("click", handleTapSkip);
    };
    overlay.addEventListener("click", handleTapSkip, { once: true });

    // Auto-dismiss after exactly 5.0 seconds (5000ms)
    introTimer = setTimeout(() => {
      dismissIntro();
    }, 5000);
  }

  // Expose global controller helper
  window.playIntroAnimation = function(force = true) {
    runIntroAnimation(force);
  };

  // Run automatically on page load
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => runIntroAnimation(false));
  } else {
    runIntroAnimation(false);
  }

  // Attach tap-to-replay listeners to brand logos across the header and drawer
  document.addEventListener("click", (e) => {
    if (e.target.closest(".welcome-brand-logo, .top-logo-icon, .top-logo-word, .drawer-brand-new, .brand-logo")) {
      window.playIntroAnimation(true);
    }
  });
})();


/* AI SEARCH POPOUT */
(function(){
 const overlay=document.querySelector('#aiSearchOverlay'); if(!overlay||overlay.dataset.ready)return; overlay.dataset.ready='1';
 const input=overlay.querySelector('#aiSearchInput'), box=overlay.querySelector('#aiSearchSuggestions');
 const data=[
  ['Plumber','Plumbing','Popular service','🔧',['tubero','plumbing','plumber','leak','leaking','sink','pipe','toilet','faucet','bara']],
  ['Electrician','Electrician','Popular service','⚡',['electrician','kuryente','wire','outlet','breaker','suga']],
  ['Aircon Technician','Aircon Cleaning','Service · From ₱500','❄️',['aircon','air conditioning','dili mobugnaw','cleaning aircon']],
  ['Carpenter','Carpenter','Popular service','🔨',['carpenter','panday','kahoy','cabinet','door']],
  ['House Cleaning','House Cleaning','Service','🧹',['cleaning','limpyo','house clean']],
  ['Barber','Barber','Popular service','✂️',['barber','haircut','tupi','alot']],
  ['Painter','Painter','Service','🎨',['painter','pintal','paint']],
  ['Appliance Repair','Appliance Repair','Service','🧰',['appliance','ref','washing','tv repair']],
  ['Handyman','Handyman','Service','🧰',['handyman','repair','ayo']],
  ['Massage Therapist','Massage','Service','💆',['massage','hilot']]
 ];
 let selected=null;
 let currentSearchCity='';
 function render(q=''){
  q=q.trim().toLowerCase();
  let list=data.filter(d=>!q||d[0].toLowerCase().includes(q)||d[1].toLowerCase().includes(q)||d[4].some(k=>k.includes(q)||q.includes(k)));
  if(!list.length)list=data.slice(0,3);
  box.innerHTML=list.slice(0,3).map((d,i)=>'<button type="button" data-i="'+data.indexOf(d)+'"><span class="ai-sug-icon">'+d[3]+'</span><span><b>'+(i===1?d[0]+' near me':d[1])+'</b><small>'+(i===1?(currentSearchCity?'Near '+currentSearchCity:'Use current location'):d[2])+'</small></span><span style="margin-left:auto">↗</span></button>').join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    selected=data[+b.dataset.i];
    input.value=selected[1]||selected[0];
    input.focus();
  });
 }
 const faqChatPanel=document.getElementById('sbai-chat-panel');
 const faqChatLauncher=document.getElementById('sbai-chat-launcher');
 function setFaqChatVisible(visible){
  [faqChatPanel,faqChatLauncher].forEach(el=>{
   if(!el)return;
   if(visible){
    el.hidden=false;
    el.style.removeProperty('display');
    el.style.removeProperty('visibility');
    el.style.removeProperty('pointer-events');
   }else{
    el.hidden=true;
    el.style.setProperty('display','none','important');
    el.style.setProperty('visibility','hidden','important');
    el.style.setProperty('pointer-events','none','important');
   }
  });
 }
 function open(){
  setFaqChatVisible(false);
  overlay.hidden=false;
  render(input.value);
  setTimeout(()=>input.focus(),80);
 }
 function close(){
  overlay.hidden=true;
  setFaqChatVisible(true);
 }
 window.openAiSearchOverlay = open;
 overlay.querySelector('#aiSearchClose').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&!overlay.hidden)go();});
 overlay.querySelector('#aiSearchClear').onclick=()=>{input.value='';selected=null;render('');input.focus();};
 input.addEventListener('input',()=>{selected=null;render(input.value);});
 overlay.querySelectorAll('.ai-search-prices button').forEach(b=>b.onclick=()=>{overlay.querySelectorAll('.ai-search-prices button').forEach(x=>x.classList.remove('active'));b.classList.add('active');});
 overlay.querySelector('#aiSearchLocation').onclick=()=>{
  const el=overlay.querySelector('#aiSearchLocationText');
  el.textContent='Finding location...';
  currentSearchCity='';
  if(!navigator.geolocation){el.textContent='Location unavailable';return;}
  navigator.geolocation.getCurrentPosition(async position=>{
    try{
      const {latitude,longitude}=position.coords;
      const response=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+encodeURIComponent(latitude)+'&lon='+encodeURIComponent(longitude));
      if(!response.ok)throw new Error('Reverse geocoding failed');
      const place=await response.json();
      const address=place.address||{};
      currentSearchCity=address.city||address.town||address.village||address.municipality||address.county||'';
      if(!currentSearchCity)throw new Error('No city found');
      el.textContent='Near '+currentSearchCity;
      render(input.value);
    }catch(error){el.textContent='Location unavailable';}
  },()=>{el.textContent='Location unavailable';},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
 };
 async function go(){
  const query = (input.value.trim() || (selected && (selected[1] || selected[0])) || '').trim();
  if (!query) { input.focus(); return; }
  close();
  if (typeof executeAiSearch === 'function') {
    await executeAiSearch(query,currentSearchCity);
  }
 }
 overlay.querySelector('#aiSearchGo').onclick=go;
 render('');
})();

function openMerchantOnboardingWizard() {
  document.querySelector("#merchantOnboardingModal")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "merchantOnboardingModal";
  overlay.style.cssText = "position:fixed;inset:0;z-index:11500;display:grid;place-items:center;padding:16px;background:rgba(5,9,24,.78);backdrop-filter:blur(6px);";

  let currentStep = 1;
  const data = { name: "", category: "Carpentry", city: "", province: "", phone: "", email: "", service: "", price: "" };

  const renderStep = () => {
    let stepContent = "";
    if (currentStep === 1) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 1: Business Details</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">Enter your business information to set up your merchant profile.</p>' +
        '<div style="display:grid;gap:10px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Business Name<input type="text" id="obName" value="' + escapeDirectoryText(data.name) + '" placeholder="e.g. Pro Carpentry & Repairs" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Service Category<select id="obCategory" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;">' + categories.map(c => '<option value="' + escapeDirectoryText(c[0]) + '" ' + (data.category === c[0] ? 'selected' : '') + '>' + escapeDirectoryText(c[0]) + '</option>').join("") + '</select></label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">City<input type="text" id="obCity" value="' + escapeDirectoryText(data.city) + '" placeholder="e.g. Quezon City" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Province<input type="text" id="obProvince" value="' + escapeDirectoryText(data.province) + '" placeholder="e.g. Metro Manila" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Mobile Phone<input type="tel" id="obPhone" value="' + escapeDirectoryText(data.phone) + '" placeholder="09XX XXX XXXX" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Email Address<input type="email" id="obEmail" value="' + escapeDirectoryText(data.email) + '" placeholder="you@example.com" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>';
    } else if (currentStep === 2) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 2: Core Services & Pricing</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">List your primary service and estimated starting price.</p>' +
        '<div style="display:grid;gap:10px;">' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Service Name<input type="text" id="obService" value="' + escapeDirectoryText(data.service) + '" placeholder="e.g. Custom Cabinet Installation" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#334155;">Starting Price (PHP)<input type="number" id="obPrice" value="' + escapeDirectoryText(data.price) + '" placeholder="e.g. 1500" style="padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;"></label>' +
        '</div>';
    } else if (currentStep === 3) {
      stepContent = '<h2 style="margin:0 0 6px;font-size:20px;color:#10204a;">Step 3: Verification & Safety</h2><p style="margin:0 0 16px;color:#64748b;font-size:13px;">Review the merchant guidelines before submitting your business profile for directory setup.</p>' +
        '<div style="background:#f1f5f9;padding:14px;border-radius:12px;font-size:13px;color:#334155;display:grid;gap:8px;">' +
        '<strong>✓ Merchant Guidelines</strong>' +
        '<span>By completing onboarding, you agree to Service Buddy merchant guidelines and safe local service standards. Business verification is handled separately and is not automatic.</span>' +
        '</div>';
    } else {
      stepContent = '<div style="text-align:center;padding:12px 0;">' +
        '<div style="font-size:48px;margin-bottom:10px;">🎉</div>' +
        '<h2 style="margin:0 0 6px;font-size:22px;color:#10204a;">Welcome to Service Buddy!</h2>' +
        '<p style="margin:0 0 20px;color:#64748b;font-size:14px;">Your merchant profile has been saved. Directory activation and verification may require review.</p>' +
        '<button type="button" id="obFinishBtn" style="width:100%;padding:14px;border:0;border-radius:12px;background:linear-gradient(90deg,#ff7a00,#ff4d00);color:#fff;font-size:16px;font-weight:800;cursor:pointer;">Open Merchant Dashboard</button>' +
        '</div>';
    }

    overlay.querySelector("#obBody").innerHTML = stepContent;
    overlay.querySelector("#obProgress").style.width = (currentStep * 25) + "%";
    overlay.querySelector("#obStepIndicator").textContent = "Step " + Math.min(4, currentStep) + " of 4";
    const prevBtn = overlay.querySelector("#obPrev");
    const nextBtn = overlay.querySelector("#obNext");
    if (prevBtn) prevBtn.style.visibility = currentStep === 1 || currentStep === 4 ? "hidden" : "visible";
    if (nextBtn) nextBtn.textContent = currentStep === 3 ? "Complete Signup" : "Next";
    if (currentStep === 4 && nextBtn) nextBtn.style.display = "none";
  };

  overlay.innerHTML = '<section role="dialog" aria-modal="true" style="width:min(100%,460px);background:#fff;border-radius:24px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.35);position:relative;">' +
    '<button type="button" id="obClose" style="position:absolute;top:16px;right:16px;border:0;background:#f1f5f9;width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer;">×</button>' +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;"><span id="obStepIndicator" style="font-size:12px;font-weight:700;color:#078879;">Step 1 of 4</span><button type="button" id="obPrev" style="border:0;background:transparent;font-size:13px;font-weight:700;color:#64748b;cursor:pointer;visibility:hidden;">Back</button></div>' +
    '<div style="height:6px;background:#e2e8f3;border-radius:999px;overflow:hidden;margin-bottom:18px;"><div id="obProgress" style="height:100%;width:25%;background:linear-gradient(90deg,#078879,#0b9c8d);transition:width .2s ease;"></div></div>' +
    '<div id="obBody"></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;"><button type="button" id="obNext" style="padding:12px 22px;border:0;border-radius:12px;background:linear-gradient(90deg,#078879,#0b9c8d);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">Next</button></div>' +
    '</section>';

  document.body.append(overlay);
  renderStep();

  overlay.querySelector("#obClose").onclick = () => overlay.remove();
  overlay.querySelector("#obPrev").onclick = () => { if (currentStep > 1) { currentStep--; renderStep(); } };
  overlay.querySelector("#obNext").onclick = async () => {
    const nextButton = overlay.querySelector("#obNext");
    if (currentStep === 1) {
      const name = overlay.querySelector("#obName")?.value.trim();
      const city = overlay.querySelector("#obCity")?.value.trim();
      const phone = overlay.querySelector("#obPhone")?.value.trim();
      const email = overlay.querySelector("#obEmail")?.value.trim();
      if (!name || !city || !phone || !email) { showToast("Please fill in all required business details."); return; }
      data.name = name; data.category = overlay.querySelector("#obCategory")?.value || "Carpentry";
      data.city = city; data.province = overlay.querySelector("#obProvince")?.value || "";
      data.phone = phone; data.email = email;
    } else if (currentStep === 2) {
      data.service = overlay.querySelector("#obService")?.value.trim() || "General Service";
      data.price = overlay.querySelector("#obPrice")?.value.trim() || "";
    }
    if (currentStep === 3) {
      if (!customerSupabase) { showToast("Merchant login is not ready. Please sign in again."); return; }
      nextButton.disabled = true;
      nextButton.textContent = "Saving...";
      try {
        const { data: sessionData } = await customerSupabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) throw new Error("Your merchant session expired. Please sign in again.");
        const profileResponse = await fetch("/api/merchants?resource=profile", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
          body: JSON.stringify({ action: "profile", name: data.name, category: data.category, phone: data.phone, email: data.email, city: data.city, province: data.province })
        });
        const profileResult = await profileResponse.json().catch(() => ({}));
        if (!profileResponse.ok) throw new Error(profileResult.error || "Could not save your merchant profile.");
        if (data.service) {
          const servicesResponse = await fetch("/api/merchants?resource=profile", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ action: "services", services: [{ name: data.service, price: data.price ? Number(data.price) : null }] })
          });
          const servicesResult = await servicesResponse.json().catch(() => ({}));
          if (!servicesResponse.ok) throw new Error(servicesResult.error || "Profile saved, but services could not be saved.");
        }
        localStorage.setItem("sb-profile-name", data.name);
        localStorage.setItem("sb-profile-phone", data.phone);
        localStorage.setItem("sb-profile-email", data.email);
        localStorage.setItem("sb-profile-city", data.city);
        localStorage.setItem("sb-profile-province", data.province || "Philippines");
        localStorage.setItem("sb-merchant-services", JSON.stringify(data.service ? [{ name: data.service, price: data.price ? Number(data.price) : null }] : []));
      } catch (error) {
        showToast(error.message || "Could not save merchant onboarding.");
        nextButton.disabled = false;
        nextButton.textContent = "Complete Signup";
        return;
      } finally {
        nextButton.disabled = false;
      }
    }
    currentStep++;
    renderStep();
    const finishBtn = overlay.querySelector("#obFinishBtn");
    if (finishBtn) {
      finishBtn.onclick = () => {
        overlay.remove();
        renderMerchantDashboard();
        showToast("Merchant onboarding complete! Welcome to your dashboard.");
      };
    }
  };
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
}

window.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const shareMerchantId = params.get("merchant") || params.get("merchantId");
  if (shareMerchantId) {
    try {
      const response = await fetch("/api/merchants?limit=50");
      const data = await response.json().catch(() => ({}));
      const merchants = Array.isArray(data.merchants) ? data.merchants : [];
      const match = merchants.find(m => String(m.public_id || "").toLowerCase() === String(shareMerchantId).toLowerCase() || String(m.id) === String(shareMerchantId));
      if (match) {
        const btn = document.createElement("button");
        const profileData = {
          id: match.id,
          publicId: match.public_id || "",
          name: match.name || "Service provider",
          category: match.category?.name || "Local service",
          description: match.description || "",
          city: match.city || "",
          province: match.province || "",
          phone: match.phone || "",
          email: match.email || "",
          verified: !!match.is_verified,
          services: match.services || [],
          gallery: match.gallery || []
        };
        btn.dataset.merchantProfile = JSON.stringify(profileData);
        setTimeout(() => openMerchantProfile(btn), 500);
      }
    } catch {}
  }
});


