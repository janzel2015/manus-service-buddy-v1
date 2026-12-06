// logo-top.js - AI Marketing: top logo from an image URL.
// HOW TO CHANGE THE LOGO: edit ONLY the URL on the next line, nothing else.
// Paste a direct image URL here (must end in .png / .jpg / .jpeg / .webp, and must be public).
// Example: https://your-site.com/logo.png  or a Supabase Storage public URL.
var TOP_LOGO_URL = "https://manus-service-buddy-v1-sandy.vercel.app/assets/logo.png";

// Merchant logo in the Kap Carpentry card (second logo on the page).
// Leave empty ("") to keep the current merchant logo. Paste a URL to replace it.
var MERCHANT_LOGO_URL = "";

(function () {
  function setImg(el, url, alt) {
    if (!el || !url) return;
    if (el.tagName === "IMG") {
      el.src = url;
      el.alt = alt || el.alt || "Logo";
      el.style.objectFit = "contain";
      el.style.background = "transparent";
      return;
    }
    var img = el.querySelector("img");
    if (img) {
      img.src = url;
      img.alt = alt || img.alt || "Logo";
      img.style.objectFit = "contain";
      img.style.background = "transparent";
      img.style.width = "100%";
      img.style.height = "100%";
      return;
    }
    // No <img> yet (emoji / CSS icon): replace contents with an <img>.
    el.textContent = "";
    img = document.createElement("img");
    img.src = url;
    img.alt = alt || "Logo";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "contain";
    img.style.display = "block";
    el.appendChild(img);
  }

  function apply() {
    // 1) TOP header logo: first logo in the header / top bar.
    // Tries common selectors first, then falls back to first header image.
    var topLogo =
      document.querySelector('[data-top-logo]') ||
      document.querySelector('header .logo img') ||
      document.querySelector('header .logo') ||
      document.querySelector('.topbar .logo img') ||
      document.querySelector('.topbar .logo') ||
      document.querySelector('header img');

    setImg(topLogo, TOP_LOGO_URL, "Service Buddy AI");

    // 2) Merchant card logo (Kap Carpentry circle) - only if MERCHANT_LOGO_URL is set.
    if (MERCHANT_LOGO_URL) {
      var merchantLogo =
        document.querySelector('[data-merchant-logo]') ||
        document.querySelector('.merchant-card .logo img') ||
        document.querySelector('.merchant-card img');
      setImg(merchantLogo, MERCHANT_LOGO_URL, "Merchant logo");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply);
  } else {
    apply();
  }
  // Re-apply after app.js re-renders the AI Marketing page.
  document.addEventListener("sb-page-rendered", apply);
  setTimeout(apply, 500);
  setTimeout(apply, 1500);
})();
