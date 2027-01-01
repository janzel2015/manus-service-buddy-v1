
(function(){
 if(document.querySelector('#sb-onboarding-text-fix'))return;
 var s=document.createElement('style');s.id='sb-onboarding-text-fix';
 s.textContent='#merchantOnboardingModal input,#merchantOnboardingModal select,#merchantOnboardingModal textarea{color:#111827!important;background:#fff!important;-webkit-text-fill-color:#111827!important}'+
 '#merchantOnboardingModal option{color:#111827!important;background:#fff!important}'+
 '#merchantOnboardingModal input::placeholder{color:#94a3b8!important;-webkit-text-fill-color:#94a3b8!important}';
 document.head.appendChild(s);
})();

