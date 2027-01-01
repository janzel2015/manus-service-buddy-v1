
(function(){
 var old=document.querySelector('#sb-onboarding-text-fix');if(old)old.remove();
 var s=document.createElement('style');s.id='sb-onboarding-text-fix';
 s.textContent='#merchantOnboardingModal,#merchantOnboardingModal *{color-scheme:light!important}'+
 '#merchantOnboardingModal input,#merchantOnboardingModal select,#merchantOnboardingModal textarea{color:#111827!important;background-color:#fff!important;-webkit-text-fill-color:#111827!important;opacity:1!important}'+
 '#merchantOnboardingModal select option,#merchantOnboardingModal option{color:#111827!important;background-color:#fff!important}'+
 '#merchantOnboardingModal input::placeholder{color:#94a3b8!important;-webkit-text-fill-color:#94a3b8!important}';
 document.head.appendChild(s);
 function fix(){document.querySelectorAll('#merchantOnboardingModal select,#merchantOnboardingModal input').forEach(function(el){el.style.setProperty('color','#111827','important');el.style.setProperty('background-color','#fff','important');el.style.setProperty('color-scheme','light','important');});
  document.querySelectorAll('#merchantOnboardingModal option').forEach(function(o){o.style.setProperty('color','#111827','important');o.style.setProperty('background-color','#fff','important');});}
 new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});setInterval(fix,700);
})();

