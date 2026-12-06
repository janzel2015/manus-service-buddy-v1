// logo-top.js - AI Marketing top logo from URL
var TOP_LOGO_URL = "https://manus-service-buddy-v1-sandy.vercel.app/assets/logo-02.png";
var TOP_LOGO_FALLBACK_URL = "/assets/kap-logo.jpg";
(function(){function apply(){var img=document.getElementById('topLogo');if(!img)return;if(TOP_LOGO_URL)img.src=TOP_LOGO_URL;img.onerror=function(){if(img.src.indexOf(TOP_LOGO_FALLBACK_URL)===-1){img.src=TOP_LOGO_FALLBACK_URL;}else{img.classList.add('is-hidden');}};}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',apply);}else{apply();}setTimeout(apply,500);})();
