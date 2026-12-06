// logo-top.js - AI Marketing: top logo from an image URL.
// To change logo: replace ONLY the URL between the quotes on line 5. Do NOT paste the whole line again.
var TOP_LOGO_URL = "https://manus-service-buddy-v1-sandy.vercel.app/assets/logo.png";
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
    var topLogo =
      document.querySelector('[data-top-logo]') ||
      document.querySelector('header .logo img') ||
      document.querySelector('header .logo') ||
      document.querySelector('.topbar .logo img') ||
      document.querySelector('.topbar .logo') ||
      document.querySelector('header img');
    setImg(topLogo, TOP_LOGO_URL, "Service Buddy AI");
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
  document.addEventListener("sb-page-rendered", apply);
  setTimeout(apply, 500);
  setTimeout(apply, 1500);
})();
