
(function(){
 if(window.__sbObPhotos)return;window.__sbObPhotos=1;
 function add(){
  var modal=document.querySelector('#merchantOnboardingModal');if(!modal)return;
  var service=modal.querySelector('#obService');if(!service||modal.querySelector('#obPhoto'))return;
  var wrap=document.createElement('label');
  wrap.style.cssText='display:grid;gap:6px;font-size:12px;font-weight:700;color:#334155;margin-top:4px';
  wrap.innerHTML='Profile / Work Photo<input type="file" id="obPhoto" accept="image/*" style="padding:10px;border:1px dashed #94a3b8;border-radius:10px;font-size:14px;background:#f8fafc"><img id="obPhotoPreview" alt="Photo preview" style="display:none;width:100%;max-height:180px;object-fit:cover;border-radius:12px"><small style="color:#64748b;font-weight:500">Merchants with photos get more bookings. You can skip and add later in Gallery.</small>';
  service.closest('label').after(wrap);
  var saved=localStorage.getItem('sb-profile-avatar');
  if(saved){var p=wrap.querySelector('#obPhotoPreview');p.src=saved;p.style.display='block';}
  wrap.querySelector('#obPhoto').addEventListener('change',function(e){
   var f=e.target.files[0];if(!f)return;
   if(f.size>2500000){alert('Photo too large. Max 2.5 MB.');return;}
   var r=new FileReader();r.onload=function(){
    localStorage.setItem('sb-profile-avatar',r.result);
    localStorage.setItem('sb-merchant-photo',r.result);
    var p=wrap.querySelector('#obPhotoPreview');p.src=r.result;p.style.display='block';
   };r.readAsDataURL(f);
  });
 }
 new MutationObserver(add).observe(document.body,{childList:true,subtree:true});
 setInterval(add,800);
})();

