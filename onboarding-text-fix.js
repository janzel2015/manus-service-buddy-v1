
(function(){
 var old=document.querySelector('#sb-onboarding-text-fix');if(old)old.remove();
 var s=document.createElement('style');s.id='sb-onboarding-text-fix';
 s.textContent='#merchantOnboardingModal,#merchantOnboardingModal *{color-scheme:light!important}'+
 '#merchantOnboardingModal input,#merchantOnboardingModal select,#merchantOnboardingModal textarea{color:#111827!important;background:transparent!important;background-color:transparent!important;background-image:none!important;-webkit-text-fill-color:#111827!important;box-shadow:none!important}'+
 '#merchantOnboardingModal select option{color:#111827!important;background:#fff!important}'+
 '#merchantOnboardingModal input::placeholder{color:#94a3b8!important;-webkit-text-fill-color:#94a3b8!important}';
 document.head.appendChild(s);
 function fix(){document.querySelectorAll('#merchantOnboardingModal input,#merchantOnboardingModal select,#merchantOnboardingModal textarea').forEach(function(el){
  el.style.removeProperty('background');el.style.removeProperty('background-color');
  el.style.setProperty('background','transparent','important');
  el.style.setProperty('background-color','transparent','important');
  el.style.setProperty('color','#111827','important');
  el.style.setProperty('-webkit-text-fill-color','#111827','important');
 });}
 new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});setInterval(fix,500);fix();
})();

