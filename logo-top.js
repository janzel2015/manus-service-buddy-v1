// logo-top.js - NEW logo EVERYWHERE: logo.png (icon) + logo-02.png (wordmark)
var LOGO_ICON_URL = "/assets/logo.png";
var LOGO_WORD_URL = "/assets/logo-02.png";
var LOGO_FALLBACK_URL = "/assets/kap-logo.jpg";
(function(){
  function setIcon(el){
    if(!el) return;
    if(LOGO_ICON_URL) el.src = LOGO_ICON_URL;
    el.onerror = function(){
      if(el.src.indexOf(LOGO_FALLBACK_URL)===-1){
        el.src = LOGO_FALLBACK_URL;
      } else {
        el.classList.add('is-hidden');
      }
    };
  }
  function setWord(el){
    if(!el) return;
    if(LOGO_WORD_URL) el.src = LOGO_WORD_URL;
    el.onerror = function(){
      el.classList.add('is-hidden');
      var wrap = el.closest('.top-logo-word-wrap');
      if(wrap) wrap.classList.add('has-fallback');
    };
  }
  function apply(){
    setIcon(document.getElementById('topLogoIcon'));
    setWord(document.getElementById('topLogoWord'));
    setIcon(document.getElementById('homeLogoIcon'));
    setIcon(document.getElementById('drawerLogoIcon'));
    setWord(document.getElementById('drawerLogoWord'));
    var burger = document.getElementById('marketingMenuButton');
    var homeBurger = document.querySelector('.dashboard .menu-button');
    if (burger && homeBurger && !burger.dataset.bound) {
      burger.dataset.bound = '1';
      burger.addEventListener('click', function(){ homeBurger.click(); });
    }
  }
  function bindCharCount(){
    var ta = document.getElementById('posterPrompt');
    var cc = document.getElementById('posterCharCount');
    if(!ta || !cc || ta.dataset.bound) return;
    ta.dataset.bound = '1';
    var upd = function(){
      cc.textContent = ta.value.length + '/' + (ta.maxLength > 0 ? ta.maxLength : 200);
    };
    ta.addEventListener('input', upd);
    upd();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  setTimeout(function(){ apply(); bindCharCount(); }, 500);
})();
