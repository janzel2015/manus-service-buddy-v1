import { renderCustomerFavorites, renderCustomerBookings, toggleMerchantFavorite } from "./modules/customer.js";
import { loadPrivateInbox, openPrivateInbox, updateInboxUnreadBadges, clearPrivateInboxPoll } from "./modules/messaging.js";
import { openMerchantOnboardingWizard } from "./modules/onboarding.js";

/* Global State & DOM Elements */
const categories = [
  ["Plumbing", "/icons/01_plumbing_512.png"],
  ["Electrician", "/icons/02_electrician_512.png"],
  ["Barber", "/icons/03_barber_512.png"],
  ["Massage", "/icons/04_massage_512.png"],
  ["House Cleaning", "/icons/05_cleaning_512.png"],
  ["Aircon Cleaning", "/icons/06_air_conditioning_512.png"],
  ["Painter", "/icons/07_painting_512.png"],
  ["Appliance Repair", "/icons/08_appliance_repair_512.png"],
  ["Gardening", "/icons/09_gardening_512.png"],
  ["Nail Technician", "/icons/10_nail_technician_512.png"],
  ["Makeup Artist", "/icons/11_makeup_artist_512.png"],
  ["Laundry", "/icons/12_laundry_512.png"],
  ["Motorcycle Repair", "/icons/13_motorcycle_repair_512.png"],
  ["Pest Control", "/icons/14_pest_control_512.png"],
  ["Roofing", "/icons/15_roofing_512.png"],
  ["Welding", "/icons/16_welding_512.png"],
  ["Masonry", "/icons/17_masonry_512.png"],
  ["Tile Installation", "/icons/18_tile_installation_512.png"],
  ["Glass & Aluminum", "/icons/19_glass_and_aluminum_installation_512.png"],
  ["Locksmith", "/icons/20_locksmith_512.png"],
  ["Furniture Making", "/icons/21_furniture_making_512.png"],
  ["Handyman", "/icons/22_handyman_512.png"],
  ["CCTV Installation", "/icons/23_cctv_installation_512.png"],
  ["Solar Panel", "/icons/24_solar_panel_installation_512.png"],
  ["Personal Training", "/icons/25_personal_training_512.png"],
  ["Hair Styling", "/icons/26_hair_styling_512.png"],
  ["Facial & Skincare", "/icons/27_facial_and_skincare_512.png"],
  ["Eyelash Extension", "/icons/28_eyelash_extension_512.png"],
  ["Eyebrow & Microblading", "/icons/29_eyebrow_and_microblading_512.png"],
  ["Yoga", "/icons/30_yoga_512.png"],
  ["Home Caregiving", "/icons/31_home_caregiving_512.png"],
  ["Private Tutoring", "/icons/32_private_tutoring_512.png"],
  ["Music Lessons", "/icons/33_music_lessons_512.png"],
  ["Language Tutoring", "/icons/34_language_tutoring_512.png"],
  ["Computer Repair", "/icons/35_computer_repair_512.png"],
  ["Graphic Design", "/icons/36_graphic_design_512.png"],
  ["Video Editing", "/icons/37_video_editing_512.png"],
  ["Photography", "/icons/38_photography_512.png"],
  ["Catering", "/icons/39_catering_512.png"],
  ["Event Planning", "/icons/40_event_planning_512.png"],
  ["Pet Grooming", "/icons/41_pet_grooming_512.png"],
  ["Car Wash & Detailing", "/icons/42_car_wash_detailing_512.png"],
  ["Upholstery Cleaning", "/icons/43_upholstery_cleaning_512.png"],
  ["Interior Design", "/icons/44_interior_design_512.png"],
  ["Pool Maintenance", "/icons/45_pool_maintenance_512.png"],
  ["Moving & Hauling", "/icons/46_moving_hauling_512.png"],
  ["Security Guard Services", "/icons/47_security_guard_services_512.png"],
  ["Tailoring & Alterations", "/icons/48_tailoring_alterations_512.png"],
  ["Baking & Pastry", "/icons/49_baking_pastry_512.png"],
  ["DJ & Sound System", "/icons/50_dj_sound_system_512.png"]
];

/* Offline Status Banner */
const offlineBanner = document.createElement("div");
offlineBanner.className = "offline-banner";
offlineBanner.setAttribute("role", "status");
offlineBanner.setAttribute("aria-live", "assertive");
offlineBanner.hidden = navigator.onLine;
offlineBanner.textContent = "You are currently offline. Some features may be unavailable until connection is restored.";
document.body.prepend(offlineBanner);

window.addEventListener("online", () => { offlineBanner.hidden = true; showToast("Connection restored"); });
window.addEventListener("offline", () => { offlineBanner.hidden = false; showToast("No internet connection"); });

function showToast(message) {
  const toast = document.querySelector("#toastMessage") || (() => {
    const t = document.createElement("div");
    t.id = "toastMessage";
    t.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#10172a;color:#fff;padding:12px 22px;border-radius:14px;font-size:13px;font-weight:700;z-index:20000;box-shadow:0 10px 30px rgba(0,0,0,.35);transition:opacity .2s ease;";
    document.body.append(t);
    return t;
  })();
  toast.textContent = message;
  toast.hidden = false;
  toast.style.opacity = "1";
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => { toast.style.opacity = "0"; window.setTimeout(() => { toast.hidden = true; }, 200); }, 3000);
}
window.showToast = showToast;

function escapeDirectoryText(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
window.escapeDirectoryText = escapeDirectoryText;

/* Directory & Home Rendering */
const homeView = document.querySelector("#homeView");
const workspaceView = document.querySelector("#workspaceView");
const marketingView = document.querySelector("#marketingView");
const directory = document.querySelector("#directory");
const directoryTitle = document.querySelector("#directoryTitle");
const directoryStatus = document.querySelector("#directoryStatus");
const directoryList = document.querySelector("#directoryList");
const clearCategoryFilter = document.querySelector("#clearCategoryFilter");
const menu = document.querySelector("#menuDrawer");
const drawerBackdrop = document.querySelector(".drawer-backdrop");
const menuButtons = document.querySelectorAll(".merchant-dash-menu,.workspace-menu-button,[aria-label='Open menu']");
const closeButton = document.querySelector(".drawer-close");

function setDrawerOpen(open, trigger) {
  if (!menu || !drawerBackdrop) return;
  menu.classList.toggle("open", open);
  drawerBackdrop.hidden = !open;
  menu.setAttribute("aria-hidden", String(!open));
  menu.toggleAttribute("inert", !open);
  if (open) {
    menu.querySelector("button,input")?.focus();
  } else if (trigger?.isConnected) {
    trigger.focus();
  }
}

menuButtons.forEach((button) => button.addEventListener("click", () => setDrawerOpen(!menu?.classList.contains("open"), button)));
closeButton?.addEventListener("click", () => setDrawerOpen(false));
drawerBackdrop?.addEventListener("click", () => setDrawerOpen(false));

function workspaceCard(title, description, content = "") {
  return '<section class="workspace-card" role="region" aria-label="' + escapeDirectoryText(title) + '"><h2>' + escapeDirectoryText(title) + '</h2><p>' + escapeDirectoryText(description) + '</p>' + content + '</section>';
}

function isMerchantDashboard() {
  try { return JSON.parse(localStorage.getItem("sb-auth-session") || "{}").account_type === "merchant"; }
  catch { return false; }
}

function updateMerchantDrawer() {
  if (!menu) return;
  renderHomeRecruitCard();
  const links = [["Home","⌂","Dashboard"],["Bookings","▣","Bookings"],["Services","⚒","Services"],["Gallery","▧","Public Gallery"],["AI Marketing","✦","AI Marketing"],["Inbox","▤","Inbox"],["Reviews","★","Reviews"],["Profile","◎","Profile"],["Subscription","◇","Subscription"],["Settings","⚙","Settings"],["Contact Admin","✉","Contact Admin"]];
  const nav = menu.querySelector(".drawer-links");
  if (!nav) return;
  nav.innerHTML = links.map(([key,icon,label]) => '<button type="button" class="drawer-link" data-drawer-item="' + key + '" aria-label="' + escapeDirectoryText(label) + '"><span aria-hidden="true">' + icon + '</span>' + label + '</button>').join("") + '<div class="drawer-auth-divider" role="separator"><span>MERCHANT ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-drawer-item="Logout" aria-label="Sign out"><span aria-hidden="true">↪</span>Sign out</button><div class="drawer-legal-links" aria-label="Legal links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></div>';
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
  const isVerified = Boolean(localStorage.getItem("sb-merchant-verified") || JSON.parse(localStorage.getItem("sb-auth-session") || "{}").user?.user_metadata?.is_verified);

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
  const shareButtonMarkup = '<button type="button" data-share-link="' + escapeDirectoryText(shareableUrl + "") + '" aria-label="Share public portfolio link" style="width:100%;margin-top:12px;padding:12px;border:1px dashed #343653;border-radius:14px;background:rgba(255,255,255,.05);color:#ffb24c;font-size:13px;font-weight:700;cursor:pointer;">🔗 Share Public Portfolio Link</button>';

  const checklistMarkup = completenessItems.map(item =>
    '<li style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px;">' +
    '<span style="display:flex;align-items:center;gap:8px;">' + (item.done ? '<span style="color:#34d399;font-weight:800;" aria-hidden="true">✓</span>' : '<span style="color:#f59e0b;font-weight:800;" aria-hidden="true">○</span>') + '<span style="color:' + (item.done ? '#fff' : '#cbd5e1') + '">' + escapeDirectoryText(item.label) + '</span></span>' +
    (!item.done ? '<button type="button" ' + item.attr + ' aria-label="Finish ' + escapeDirectoryText(item.label) + '" style="padding:4px 10px;border:0;background:linear-gradient(100deg,#078879,#0b9c8d);color:#fff;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;">Finish</button>' : '<small style="color:#34d399;font-weight:700;">Completed</small>') +
    '</li>'
  ).join("");

  const growthPanel = '<section class="merchant-growth-card" role="region" aria-label="Profile Completeness" style="padding:18px;background:linear-gradient(145deg,#1b244d,#111836);border:1px solid rgba(255,255,255,.12);border-radius:20px;margin-bottom:18px;">' +
    '<div class="merchant-growth-heading" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">' +
    '<div><span style="font-size:10px;letter-spacing:.12em;font-weight:800;color:#078879;">PROFILE COMPLETENESS</span><h2 style="margin:4px 0 0;font-size:18px;color:#fff;">Complete your profile</h2></div>' +
    '<strong style="font-size:24px;color:#ffb24c;" aria-label="' + growthScore + ' percent complete">' + growthScore + '%</strong>' +
    '</div>' +
    '<div class="merchant-growth-meter" role="progressbar" aria-valuenow="' + growthScore + '" aria-valuemin="0" aria-valuemax="100" style="background:#0d1231;height:10px;border-radius:999px;overflow:hidden;margin-bottom:14px;"><i style="display:block;height:100%;width:' + growthScore + '%;background:linear-gradient(90deg,#078879,#ffb24c);border-radius:999px;"></i></div>' +
    '<p style="margin:0 0 12px;font-size:13px;color:#cbd5e1;">Finish your profile details, services, logo, and portfolio gallery to build customer trust and receive more bookings.</p>' +
    '<ul style="list-style:none;margin:0;padding:0;display:grid;gap:4px;">' + checklistMarkup + '</ul>' +
    shareButtonMarkup +
    '</section>';

  workspaceView.innerHTML = '<section class="merchant-dashboard" role="region" aria-label="Merchant Dashboard"><header class="merchant-dash-header"><img src="/assets/service-buddy-ai-logo.svg" alt="Service Buddy AI"><button type="button" class="merchant-dash-menu" aria-label="Open merchant menu">☰</button></header><section class="merchant-welcome-card"><div class="merchant-welcome-profile"><img class="merchant-dashboard-avatar" src="' + escapeDirectoryText(profilePhoto || "/assets/service-buddy-ai-logo.svg") + '" alt="Merchant profile"><div><h1>MERCHANT DASHBOARD</h1><p class="merchant-name">' + escapeDirectoryText(profileName) + '</p><p class="merchant-id">' + escapeDirectoryText(profileId) + '</p></div><button type="button" class="merchant-edit-profile" data-merchant-profile aria-label="Edit merchant profile">Edit Profile</button></div><button type="button" class="merchant-start-ai" data-action="go-marketing" aria-label="Start AI Search">Start AI Search <span>→</span></button></section><section class="merchant-stats"><article class="merchant-stat bookings"><span>▦</span><strong>0</strong><b>Total Bookings</b><small>All-time bookings</small></article><article class="merchant-stat revenue"><span>₱</span><strong>₱0</strong><b>Revenue (PHP)</b><small>Completed bookings</small></article><article class="merchant-stat rating"><span>★★★</span><strong>—</strong><b>Avg Rating</b><small>No reviews yet</small></article></section>' + growthPanel + '<section class="merchant-categories"><h2>Categories</h2><div class="merchant-category-grid">' + categoryCards + '</div><div class="merchant-category-dots"><i></i><span></span><span></span><span></span><span></span><span></span><span></span></div></section><button type="button" class="merchant-gallery-cta" data-merchant-gallery aria-label="Public Gallery">Public Gallery</button><section class="merchant-creation-links"><button type="button" data-merchant-gallery aria-label="Public Gallery"><span class="merchant-picture-icon" aria-hidden="true">▧</span><strong>Public</strong></button><button type="button" data-action="go-marketing" data-marketing-tab="poster" aria-label="AI Poster"><span class="merchant-picture-icon" aria-hidden="true">▧</span><strong>Poster</strong></button><button type="button" data-action="go-marketing" data-marketing-tab="video" aria-label="AI Video"><span class="merchant-picture-icon" aria-hidden="true">▧</span><strong>Video</strong></button></section></section>';
  workspaceView.hidden = false;
  homeView.hidden = true;
  marketingView.hidden = true;
  updateMerchantDrawer();
}

function getMerchantRecruitCardHtml() {
  return `<div class="merchant-recruit-card" role="region" aria-label="Merchant Recruitment">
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
    <button type="button" class="merchant-recruit-btn" data-action="go-merchant-signup" aria-label="Join as Merchant">
      <span>Join as Merchant</span>
      <span class="btn-arrow" aria-hidden="true">→</span>
    </button>
    <div class="merchant-recruit-signin">
      <span>Already a merchant?</span>
      <button type="button" class="merchant-signin-link" data-action="go-merchant-login" aria-label="Sign in as merchant">Sign in →</button>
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

  const links = [
    ["Home","🏠","Home"],["Bookings","📅","Bookings"],["Favorites","♥","Favorites"],
    ["Services","🛠","Services"],["Inbox","💬","Inbox"],["Profile","👤","Profile"]
  ];

  const authSection = isCustomerAccountSession()
    ? '<div class="drawer-auth-divider" role="separator"><span>CUSTOMER ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-drawer-item="Logout" aria-label="Sign out"><span aria-hidden="true">↪</span>Sign out</button>'
    : '<div class="drawer-auth-divider" role="separator"><span>CUSTOMER ACCOUNT</span></div><button type="button" class="drawer-link drawer-auth-link" data-action="customer-login" aria-label="Login or Sign Up"><span aria-hidden="true">🔐</span>Login / Sign Up</button>';

  nav.innerHTML = links.map(([key,icon,label]) => '<button type="button" class="drawer-link" data-drawer-item="' + key + '" aria-label="' + escapeDirectoryText(label) + '"><span aria-hidden="true">' + icon + '</span>' + label + '</button>').join("") +
    getMerchantRecruitCardHtml() +
    authSection +
    '<div class="drawer-legal-links" aria-label="Legal links"><a href="/privacy-policy">Privacy Policy</a><a href="/data-deletion">Account &amp; Data Deletion</a></div>';
}

function isCustomerAccountSession() {
  try {
    const session = JSON.parse(localStorage.getItem("sb-auth-session") || "{}");
    return session.account_type === "customer" || !!session.user;
  } catch {
    return false;
  }
}

/* Customer authentication & Google Login */
let customerSupabase = null;
let pendingCustomerAction = null;
let customerLoginPopup = null;

function initCustomerAuth() {
  const cfg = window.SB_CONFIG || {};
  if (!window.supabase?.createClient || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;
  try {
    customerSupabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.customerSupabase = customerSupabase;
    customerSupabase.auth.getSession().then(({data}) => {
      if (data?.session) updateCustomerDrawer();
    }).catch(() => {});
  } catch (error) {
    console.error("Customer authentication initialization failed:", error);
  }
}
initCustomerAuth();

function customerHasSession() {
  if (!customerSupabase) return Promise.resolve(false);
  return customerSupabase.auth.getSession()
    .then(({data}) => !!data?.session)
    .catch(() => false);
}

function showCustomerLogin(action) {
  pendingCustomerAction = action;
  document.querySelector("#customerLoginDialog")?.remove();
  const overlay = document.createElement("div");
  overlay.id = "customerLoginDialog";
  overlay.className = "customer-login-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Customer Login");
  overlay.innerHTML = '<section class="customer-login-card" role="region" aria-label="Login card">' +
    '<button type="button" class="customer-login-close" aria-label="Close login dialog">×</button>' +
    '<div class="customer-login-mark" aria-hidden="true">🔐</div><h2 id="customerLoginTitle">Login to continue</h2>' +
    '<p>Sign in securely with Google to book services, view bookings, and message providers.</p>' +
    '<button type="button" class="customer-google-btn" aria-label="Continue with Google"><span aria-hidden="true">G</span> Continue with Google</button>' +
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
    note.textContent = "Google login is not configured. Check Supabase credentials.";
    return;
  }
  customerLoginPopup = window.open("about:blank", "customerGoogleLogin", "popup=yes,width=520,height=680");
  if (!customerLoginPopup) {
    note.textContent = "Your browser blocked the login pop-up. Allow pop-ups for this website.";
    return;
  }
  button.disabled = true;
  button.textContent = "Connecting to Google…";
  note.textContent = "Waiting for Google authentication…";
  try {
    const { data, error } = await customerSupabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + window.location.pathname, skipBrowserRedirect: true, scopes: "openid email profile" }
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
        if (sessionData?.session) {
          window.clearInterval(poll);
          localStorage.setItem("sb-auth-session", JSON.stringify({ access_token: sessionData.session.access_token, user: sessionData.session.user, account_type: "customer" }));
          const action = pendingCustomerAction;
          pendingCustomerAction = null;
          document.querySelector("#customerLoginDialog")?.remove();
          if (customerLoginPopup && !customerLoginPopup.closed) customerLoginPopup.close();
          customerLoginPopup = null;
          updateCustomerDrawer();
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
  if (action.type === "profile") { navigateTo("Profile"); return; }
  if (action.type === "bookings") { navigateTo("Bookings"); return; }
  if (action.type === "message" && action.merchantId) { openPrivateInbox({ merchantId: String(action.merchantId) }, navigateTo); return; }
  if (action.type === "book") {
    const button = directoryList?.querySelector('[data-book-merchant="' + CSS.escape(action.merchantId) + '"].book-merchant-btn');
    if (button) openBookingDialog(button);
  }
}

/* Image Viewer & Booking Dialogs */
function openMerchantImageViewer(images, startIndex) {
  document.querySelector("#merchantImageViewer")?.remove();
  if (!Array.isArray(images) || !images.length) return;
  let currentIndex = Math.max(0, Math.min(Number(startIndex) || 0, images.length - 1));
  const viewer = document.createElement("div");
  viewer.id = "merchantImageViewer";
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.setAttribute("aria-label", "Image viewer");
  viewer.style.cssText = "position:fixed;inset:0;z-index:10050;background:rgba(3,6,15,.98);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;color:#fff;touch-action:none;transition:opacity .2s ease;";
  viewer.innerHTML = '<button type="button" data-viewer-close aria-label="Close image viewer" style="position:absolute;top:16px;right:16px;width:48px;height:48px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:32px;cursor:pointer;z-index:3;display:grid;place-items:center;">×</button>' +
    '<button type="button" data-viewer-prev aria-label="Previous image" style="position:absolute;left:12px;top:50%;transform:translateY(-50%);width:48px;height:56px;border:0;border-radius:14px;background:rgba(255,255,255,.15);color:#fff;font-size:32px;cursor:pointer;z-index:3">‹</button>' +
    '<figure style="margin:0;width:min(100%,1100px);height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:0;transition:transform .2s ease, opacity .2s ease;">' +
    '<img data-viewer-image alt="" style="display:block;max-width:100%;max-height:calc(100% - 90px);width:auto;height:auto;object-fit:contain;border-radius:12px;box-shadow:0 16px 60px rgba(0,0,0,.6)">' +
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
  const close = () => { viewer.style.opacity = "0"; setTimeout(() => viewer.remove(), 200); };
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer || event.target.closest("[data-viewer-close]")) close();
    else if (event.target.closest("[data-viewer-prev]")) { currentIndex = (currentIndex - 1 + images.length) % images.length; render(); }
    else if (event.target.closest("[data-viewer-next]")) { currentIndex = (currentIndex + 1) % images.length; render(); }
  });
  document.body.append(viewer);
  render();
}
window.openMerchantImageViewer = openMerchantImageViewer;

function openMerchantGallery(button) {
  document.querySelector("#merchantGalleryDialog")?.remove();
  const merchantId = button.dataset.bookMerchant || "";
  const merchantName = button.dataset.merchantName || "Service provider";
  let gallery = [];
  try { gallery = JSON.parse(button.dataset.gallery || "[]"); } catch {}
  if (!gallery.length) gallery = [{ image_url: "/assets/logo.png", caption: "Sample work" }];
  const dialog = document.createElement("div");
  dialog.id = "merchantGalleryDialog";
  dialog.className = "booking-overlay";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.innerHTML = '<section class="booking-dialog" role="region" aria-label="Merchant Gallery">' +
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">PUBLIC PORTFOLIO</span><h2>' + escapeDirectoryText(merchantName) + ' Gallery</h2></div><button type="button" class="booking-close" aria-label="Close gallery">×</button></div>' +
    '<div class="booking-gallery"><div class="booking-gallery-grid">' +
    gallery.slice(0, 12).map((item) => '<figure><img loading="lazy" src="' + escapeDirectoryText(item.image_url || item.url || "") + '" alt="' + escapeDirectoryText(item.caption || "Service work") + '"><figcaption>' + escapeDirectoryText(item.caption || "Service work") + '</figcaption></figure>').join("") +
    '</div></div></section>';
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest(".booking-close")) { dialog.remove(); return; }
    const img = event.target.closest(".booking-gallery-grid img");
    if (img) {
      const index = Array.from(dialog.querySelectorAll(".booking-gallery-grid figure")).indexOf(img.closest("figure"));
      openMerchantImageViewer(gallery, Math.max(0, index));
    }
  });
  document.body.append(dialog);
}

function openMerchantProfile(trigger) {
  document.querySelector("#merchantProfileDialog")?.remove();
  let profile = {};
  try { profile = JSON.parse(trigger.dataset.merchantProfile || "{}"); } catch {}
  const services = Array.isArray(profile.services) ? profile.services : [];
  const gallery = Array.isArray(profile.gallery) && profile.gallery.length ? profile.gallery : [{ image_url: "/assets/logo.png", caption: profile.category || "Service work" }];
  const location = [profile.city, profile.province].filter(Boolean).join(", ");
  const serviceMarkup = services.length ? services.map((service)=>'<li><span>'+escapeDirectoryText(service.name)+'</span>'+(service.price!==null&&service.price!==undefined&&service.price!==""?'<strong>₱'+Number(service.price).toLocaleString("en-PH")+(service.price_unit?'/'+escapeDirectoryText(service.price_unit):"")+'</strong>':'<small>Ask for quote</small>')+'</li>').join(""):'<li><span>Contact provider for available services</span></li>';
  const dialog = document.createElement("div");
  dialog.id = "merchantProfileDialog";
  dialog.className = "booking-overlay merchant-profile-overlay";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.innerHTML = '<section class="booking-dialog merchant-profile-dialog" role="region" aria-label="Merchant Profile">'+
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">PUBLIC MERCHANT PROFILE</span><h2>'+escapeDirectoryText(profile.name||"Service provider")+(profile.verified?' <span class="profile-verified-mark" aria-label="Verified">✓</span>':'')+'</h2><p class="profile-category">'+escapeDirectoryText(profile.category||"Local service")+(location?' · '+escapeDirectoryText(location):"")+'</p></div><button type="button" class="booking-close" aria-label="Close profile">×</button></div>'+
    '<p class="booking-intro">'+escapeDirectoryText(profile.description||"Professional local service provider.")+'</p>'+
    '<section class="profile-services"><h3>Services & pricing</h3><ul>'+serviceMarkup+'</ul></section>'+
    '<div class="booking-gallery"><div class="booking-gallery-title"><strong>Public portfolio</strong></div><div class="booking-gallery-grid">'+gallery.slice(0,12).map((item)=>'<figure><img loading="lazy" src="'+escapeDirectoryText(item.image_url||item.url||"")+'" alt="'+escapeDirectoryText(item.caption||"Portfolio")+'"><figcaption>'+escapeDirectoryText(item.caption||"Work")+'</figcaption></figure>').join("")+'</div></div>'+
    '<div class="profile-merchant-id">Merchant ID: <strong>'+escapeDirectoryText(profile.publicId||"Pending ID")+'</strong></div>'+
    '<div class="profile-action-row"><button type="button" class="booking-submit profile-message-action" aria-label="Message merchant">Message merchant</button><button type="button" class="booking-submit profile-book-action" aria-label="Book provider">Book provider</button></div></section>';
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest(".booking-close")) { dialog.remove(); return; }
    const img = event.target.closest(".booking-gallery-grid img");
    if (img) {
      const index = Array.from(dialog.querySelectorAll(".booking-gallery-grid figure")).indexOf(img.closest("figure"));
      openMerchantImageViewer(gallery, index);
    }
  });
  dialog.querySelector(".profile-message-action")?.addEventListener("click", async () => {
    const allowed = await customerHasSession();
    if (!allowed) { dialog.remove(); showCustomerLogin({ type: "message", merchantId: String(profile.id || "") }); return; }
    dialog.remove();
    openPrivateInbox({ merchantId: String(profile.id || ""), merchantName: String(profile.name || "Service provider") }, navigateTo);
  });
  dialog.querySelector(".profile-book-action")?.addEventListener("click", async () => {
    const allowed = await customerHasSession();
    if (!allowed) { dialog.remove(); showCustomerLogin({ type: "book", merchantId: String(profile.id || "") }); return; }
    const button = document.createElement("button");
    button.dataset.bookMerchant = String(profile.id || "");
    button.dataset.merchantName = String(profile.name || "Service provider");
    button.dataset.services = JSON.stringify(services.map((s)=>s.name));
    button.dataset.gallery = JSON.stringify(gallery);
    dialog.remove();
    openBookingDialog(button);
  });
  document.body.append(dialog);
}
window.openMerchantProfile = openMerchantProfile;

function openBookingDialog(button) {
  document.querySelector("#bookingDialog")?.remove();
  const merchantId = button.dataset.bookMerchant || "";
  const merchantName = button.dataset.merchantName || "Service provider";
  let services = [];
  try { services = JSON.parse(button.dataset.services || "[]"); } catch {}
  if (!services.length) services = ["General Service"];
  const dialog = document.createElement("div");
  dialog.id = "bookingDialog";
  dialog.className = "booking-overlay";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  const options = services.map((name) => '<option value="' + escapeDirectoryText(name) + '">' + escapeDirectoryText(name) + '</option>').join("");
  const today = new Date();
  const minDate = today.getFullYear() + "-" + String(today.getMonth()+1).padStart(2,"0") + "-" + String(today.getDate()).padStart(2,"0");
  dialog.innerHTML = '<section class="booking-dialog" role="region" aria-label="Service Booking">' +
    '<div class="booking-dialog-head"><div><span class="booking-eyebrow">SERVICE REQUEST</span><h2>Book ' + escapeDirectoryText(merchantName) + '</h2></div><button type="button" class="booking-close" aria-label="Close booking">×</button></div>' +
    '<form id="merchantBookingForm" class="booking-form">' +
    '<input type="hidden" name="merchantId" value="' + escapeDirectoryText(merchantId) + '">' +
    '<label>Service<select name="serviceName" required aria-label="Service">' + options + '</select></label>' +
    '<label>Your name<input name="customerName" required maxlength="100" autocomplete="name" placeholder="Full name" aria-label="Your name"></label>' +
    '<label>Mobile number<input name="customerPhone" required maxlength="30" type="tel" autocomplete="tel" placeholder="09XX XXX XXXX" aria-label="Mobile number"></label>' +
    '<label>Email (optional)<input name="customerEmail" maxlength="160" type="email" autocomplete="email" placeholder="you@example.com" aria-label="Email"></label>' +
    '<div class="booking-date-row"><label>Preferred date<input name="preferredDate" type="date" min="' + minDate + '" required aria-label="Preferred date"></label><label>Preferred time<input name="preferredTime" type="time" required aria-label="Preferred time"></label></div>' +
    '<label>Notes (optional)<textarea name="notes" maxlength="1000" rows="3" placeholder="Describe what you need…" aria-label="Notes"></textarea></label>' +
    '<p class="booking-feedback" id="bookingFeedback" role="status" hidden></p>' +
    '<button class="booking-submit" type="submit" aria-label="Send booking request">Send booking request</button>' +
    '</form></section>';
  dialog.addEventListener("click", (event) => { if (event.target === dialog || event.target.closest(".booking-close")) dialog.remove(); });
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
      const token = await getCustomerAccessToken();
      if (!token) throw new Error("Your session expired. Please sign in again.");
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not submit booking.");
      feedback.className = "booking-feedback is-success";
      feedback.textContent = "Booking request sent! Reference: " + result.booking.reference + ".";
      submit.textContent = "Request sent";
    } catch (error) {
      feedback.className = "booking-feedback is-error";
      feedback.textContent = error.message || "Booking failed. Please try again.";
      submit.disabled = false;
      submit.textContent = "Try again";
    }
  });
  document.body.append(dialog);
}

/* Directory Rendering with Skeleton States */
async function loadMerchantsForCategory(categoryName) {
  if (!directory || !directoryStatus || !directoryList) return;
  directory.hidden = false;
  directoryTitle.textContent = "Top AI Recommended Pros";
  directoryStatus.textContent = "Loading providers from Supabase…";
  directoryList.innerHTML = '<div class="skeleton-card" style="margin-bottom:12px;"></div><div class="skeleton-card"></div>';
  directory.scrollIntoView({ behavior: "smooth", block: "start" });
  const query = new URLSearchParams({ limit: "50" });
  if (categoryName) query.set("service", categoryName);
  try {
    const response = await fetch("/api/merchants?" + query.toString(), { headers: { "Accept": "application/json" }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load service providers.");
    renderMerchantCards(Array.isArray(data.merchants) ? data.merchants : []);
  } catch (error) {
    directoryList.innerHTML = "";
    directoryStatus.textContent = error.message || "Unable to connect to the merchant directory.";
  }
}
window.loadMerchantsForCategory = loadMerchantsForCategory;

function renderMerchantCards(merchants) {
  if (!directoryList) return;
  if (!merchants.length) { directoryList.innerHTML = ""; directoryStatus.textContent = "No providers found in this category yet."; return; }
  directoryStatus.textContent = merchants.length + " provider" + (merchants.length === 1 ? "" : "s") + " found";
  directoryList.innerHTML = merchants.map((merchant) => {
    const services = Array.isArray(merchant.services) ? merchant.services : [];
    const fullName = String(merchant.name || "Service Pro").trim();
    const phone = String(merchant.phone || "").replace(/[^+0-9]/g, "");
    const profileData = { id: merchant.id, publicId: merchant.public_id || "", name: fullName, category: merchant.category?.name || "Service provider", description: merchant.description || "", city: merchant.city || "", province: merchant.province || "", phone, email: merchant.email || "", verified: !!merchant.is_verified, services, gallery: merchant.gallery || [] };
    const profileJson = escapeDirectoryText(JSON.stringify(profileData));
    return '<article class="directory-card pro-card" role="article" aria-label="' + escapeDirectoryText(fullName) + '"><button type="button" class="pro-profile-trigger" data-merchant-profile="' + profileJson + '" aria-label="View profile"><span class="pro-avatar-fallback">' + escapeDirectoryText(fullName.charAt(0)) + '</span></button><div class="pro-details"><h3><button type="button" class="pro-name-trigger" data-merchant-profile="' + profileJson + '">' + escapeDirectoryText(fullName) + '</button></h3><p class="pro-subtitle">' + escapeDirectoryText(merchant.description || "Professional service") + '</p><div class="pro-actions"><button type="button" class="book-merchant-btn" data-book-merchant="' + escapeDirectoryText(merchant.id) + '" data-merchant-name="' + escapeDirectoryText(fullName) + '" data-services="' + escapeDirectoryText(JSON.stringify(services.map(s => s.name))) + '" aria-label="Book ' + escapeDirectoryText(fullName) + '">Book Now</button></div></div></article>';
  }).join("");
}

directoryList?.addEventListener("click", async (event) => {
  const profileTrigger = event.target.closest("[data-merchant-profile]");
  if (profileTrigger) { openMerchantProfile(profileTrigger); return; }
  const bookBtn = event.target.closest(".book-merchant-btn");
  if (bookBtn) {
    const allowed = await customerHasSession();
    if (allowed) openBookingDialog(bookBtn);
    else showCustomerLogin({ type: "book", merchantId: bookBtn.dataset.bookMerchant });
  }
});

/* Navigation Router */
function navigateTo(destination) {
  if (destination !== "Inbox") clearPrivateInboxPoll();
  if (destination === "Subscription") { window.location.href = "/subscription/index.html"; return; }

  document.querySelectorAll(".nav-item").forEach((item) => {
    const isActive = item.dataset.tab === destination;
    item.classList.toggle("active", isActive);
    if (isActive) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  menu?.querySelectorAll(".drawer-link").forEach((item) => item.classList.toggle("selected", item.dataset.drawerItem === destination));

  if (destination === "Logout") {
    localStorage.removeItem("sb-auth-session");
    workspaceView.hidden = true; homeView.hidden = false;
    updateCustomerDrawer();
    showToast("Signed out");
  } else if (destination === "Home") {
    if (isMerchantDashboard()) renderMerchantDashboard();
    else { workspaceView.hidden = true; homeView.hidden = false; }
  } else if (destination === "Profile" && !isMerchantDashboard()) {
    navigateTo("Home");
  } else if (destination === "Favorites" && !isMerchantDashboard()) {
    renderCustomerFavorites(workspaceView, escapeDirectoryText);
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Inbox") {
    renderWorkspace("Inbox");
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (destination === "Bookings" && !isMerchantDashboard()) {
    renderCustomerBookings(workspaceView, customerHasSession, showCustomerLogin, escapeDirectoryText, openBookingDialog);
    workspaceView.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    if (isMerchantDashboard()) renderMerchantDashboard();
    else { workspaceView.hidden = true; homeView.hidden = false; }
  }
}
window.navigateTo = navigateTo;

function renderWorkspace(page) {
  const pages = {
    Inbox: workspaceCard("Inbox", "Private conversations with your customers or service providers.", '<div id="privateInbox" class="private-inbox" role="region" aria-label="Private inbox"><p class="merchant-ai-gallery-status">Loading your conversations…</p></div>'),
    Bookings: workspaceCard("Bookings", "Manage customer bookings.", '<div id="merchantBookings"><p>Loading your bookings...</p></div>')
  };
  workspaceView.innerHTML = '<div class="workspace-top"><button type="button" class="workspace-back" data-action="go-home" aria-label="Go to Home">← Dashboard</button><span>Service Buddy</span></div>' + (pages[page] || workspaceCard(page, "Ready."));
  workspaceView.hidden = false;
  homeView.hidden = true;
  if (page === "Inbox") loadPrivateInbox(workspaceView, window.customerSupabase, privateMessageRequest, escapeDirectoryText, navigateTo);
}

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

document.addEventListener("click", (event) => {
  const signupBtn = event.target.closest('[data-action="go-merchant-signup"]');
  if (signupBtn) { setDrawerOpen(false); openMerchantOnboardingWizard(categories, escapeDirectoryText, showToast, navigateTo, renderMerchantDashboard); return; }
  const shareBtn = event.target.closest("[data-share-link]");
  if (shareBtn) {
    const url = shareBtn.dataset.shareLink;
    navigator.clipboard.writeText(url).then(() => showToast("Shareable portfolio link copied!")).catch(() => prompt("Copy link:", url));
    return;
  }
});

document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => navigateTo(item.dataset.tab)));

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
        btn.dataset.merchantProfile = JSON.stringify({ id: match.id, publicId: match.public_id || "", name: match.name, category: match.category?.name || "Service", description: match.description || "", city: match.city || "", province: match.province || "", phone: match.phone || "", verified: !!match.is_verified, services: match.services || [], gallery: match.gallery || [] });
        setTimeout(() => openMerchantProfile(btn), 500);
      }
    } catch {}
  }
});

/* ============================================================
   INTRO ANIMATION CONTROLLER (Location Pin Drop)
   ============================================================ */
(function setupIntroAnimation() {
  let introTimer = null;
  let dismissTimer = null;

  function runIntroAnimation(forceReplay = false) {
    const overlay = document.querySelector("#sbIntroOverlay");
    if (!overlay) return;

    if (introTimer) clearTimeout(introTimer);
    if (dismissTimer) clearTimeout(dismissTimer);

    overlay.hidden = false;
    overlay.classList.remove("fade-out");
    void overlay.offsetWidth;

    function dismissIntro() {
      if (overlay.classList.contains("fade-out")) return;
      overlay.classList.add("fade-out");
      dismissTimer = setTimeout(() => {
        overlay.hidden = true;
      }, 510);
    }

    const handleTapSkip = () => {
      dismissIntro();
      overlay.removeEventListener("click", handleTapSkip);
    };
    overlay.addEventListener("click", handleTapSkip, { once: true });

    introTimer = setTimeout(() => {
      dismissIntro();
    }, 5000);
  }

  window.playIntroAnimation = function(force = true) {
    runIntroAnimation(force);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => runIntroAnimation(false));
  } else {
    runIntroAnimation(false);
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest(".welcome-brand-logo, .top-logo-icon, .top-logo-word, .drawer-brand-new, .brand-logo")) {
      window.playIntroAnimation(true);
    }
  });
})();

