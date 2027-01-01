
(function(){
 if(window.__sbNotify)return;window.__sbNotify=1;
 function toast(msg){
  var t=document.createElement('div');t.textContent=msg;
  t.style.cssText='position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:100000;background:#111827;color:#fff;padding:13px 18px;border-radius:999px;font-weight:700;box-shadow:0 12px 30px rgba(0,0,0,.3);max-width:88vw;text-align:center';
  document.body.appendChild(t);setTimeout(()=>t.remove(),4500);
  if(navigator.vibrate)navigator.vibrate(120);
 }
 function badge(n){
  document.querySelectorAll('button,a').forEach(function(el){
   if(!/my bookings|bookings/i.test(el.textContent||''))return;
   var b=el.querySelector('.sb-notify-badge');
   if(n>0){if(!b){b=document.createElement('span');b.className='sb-notify-badge';b.style.cssText='background:#ef4444;color:#fff;font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;margin-left:5px';el.appendChild(b);}b.textContent=n;}
   else if(b)b.remove();
  });
 }
 async function checkBookings(){
  try{
   var s=JSON.parse(localStorage.getItem('sb-auth-session')||'{}');
   if(!s.access_token)return;
   var r=await fetch('/api/bookings',{headers:{Authorization:'Bearer '+s.access_token},cache:'no-store'});
   if(!r.ok)return;var d=await r.json();var list=d.bookings||[];
   var old=JSON.parse(localStorage.getItem('sb-booking-status')||'{}');
   var next={},changed=0;
   list.forEach(function(b){
    var id=b.id||b.reference;if(!id)return;next[id]=b.status;
    if(old[id]&&old[id]!==b.status){changed++;toast('Booking '+b.status+': '+(b.service_name||b.serviceName||'Service'));}
   });
   localStorage.setItem('sb-booking-status',JSON.stringify(next));
   if(changed)badge(changed);
  }catch(e){}
 }
 var lastUnread=0;
 setInterval(function(){
  var b=document.querySelector('.nav-unread-badge');
  var n=b?parseInt(b.textContent)||0:0;
  if(n>lastUnread&&lastUnread!==0)toast('New message ('+n+' unread)');
  lastUnread=n;
 },5000);
 setTimeout(checkBookings,3000);
 setInterval(checkBookings,15000);
 document.addEventListener('click',function(e){if(/my bookings|bookings/i.test(e.target.textContent||''))badge(0);});
})();

