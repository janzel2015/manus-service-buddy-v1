// logo-top.js - AI Marketing header, SEPARATE logos + hamburger
// Icon (house + hammer) = logo.png  |  Wordmark (Service Buddy AI text) = logo-02.png
var LOGO_ICON_URL = "/assets/logo.png";
var LOGO_WORD_URL = "/assets/logo-02.png";
var LOGO_FALLBACK_URL = "/assets/kap-logo.jpg";
(function(){
  function apply(){
    var icon = document.getElementById('topLogoIcon');
    if (icon) {
      if (LOGO_ICON_URL) icon.src = LOGO_ICON_URL;
      icon.onerror = function(){ if(icon.src.indexOf(LOGO_FALLBACK_URL)===-1){ icon.src = LOGO_FALLBACK_URL; } else { icon.classList.add('is-hidden'); } };
    }
    var word = document.getElementById('topLogoWord');
    if (word) {
      if (LOGO_WORD_URL) word.src = LOGO_WORD_URL;
      word.onerror = function(){ word.classList.add('is-hidden'); };
    }
    // Hamburger on AI Marketing: reuse the Home menu button logic (opens the same drawer)
    var burger = document.getElementById('marketingMenuButton');
    var homeBurger = document.querySelector('.dashboard .menu-button');
    if (burger && homeBurger && !burger.dataset.bound) {
      burger.dataset.bound = '1';
      burger.addEventListener('click', function(){ homeBurger.click(); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  setTimeout(apply, 500);
})();
