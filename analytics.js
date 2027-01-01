
(function(){
 if(window.__sbAnalytics)return;window.__sbAnalytics=1;
 // Track profile views (starts counting now; shared backend table needed for cross-device totals)
 document.addEventListener('click',function(e){
  var el=e.target.closest('[data-merchant-profile]');if(!el)return;
  try{var p=JSON.parse(el.getAttribute('data-merchant-profile')||'{}');var id=p.id||p.publicId||p.name;if(!id)return;
   var k='sb-profile-views';var v=JSON.parse(localStorage.getItem(k)||'{}');v[id]=(v[id]||0)+1;localStorage.setItem(k,JSON.stringify(v));
   if(navigator.sendBeacon)navigator.sendBeacon('/api/profile-view',JSON.stringify({merchantId:id}));
  }catch(err){}
 },true);
 async function token(){
  try{if(window.customerSupabase){var r=await customerSupabase.auth.getSession();if(r.data.session)return r.data.session.access_token;}}catch(e){}
  try{return JSON.parse(localStorage.getItem('sb-auth-session')||'{}').access_token||'';}catch(e){return '';}
 }
 var loading=false;
 async function load(){
  var stats=document.querySelector('.merchant-stats');if(!stats||loading||stats.dataset.analyticsDone)return;
  loading=true;
  try{
   var t=await token();if(!t)return;
   var r=await fetch('/api/bookings',{headers:{Authorization:'Bearer '+t},cache:'no-store'});
   if(!r.ok)return;var d=await r.json();var list=d.bookings||[];
   stats.dataset.analyticsDone='1';
   var by=function(s){return list.filter(function(b){return String(b.status||'').toLowerCase()===s;}).length;};
   var now=Date.now(),d7=list.filter(function(b){return now-new Date(b.created_at)<7*864e5;}).length,
       d30=list.filter(function(b){return now-new Date(b.created_at)<30*864e5;}).length;
   var completed=by('completed'),conv=list.length?Math.round(completed/list.length*100):0;
   var services={};list.forEach(function(b){services[b.service_name]=(services[b.service_name]||0)+1;});
   var top=Object.entries(services).sort(function(a,b){return b[1]-a[1];})[0];
   var views=Object.values(JSON.parse(localStorage.getItem('sb-profile-views')||'{}')).reduce(function(a,b){return a+b;},0);
   var viewConv=views?Math.round(list.length/views*100):0;
   var cards=stats.querySelectorAll('.merchant-stat strong');
   if(cards[0])cards[0].textContent=list.length;
   var panel=document.createElement('section');
   panel.style.cssText='margin:14px 0;padding:16px;border-radius:18px;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.08)';
   panel.innerHTML='<h2 style="margin:0 0 12px">Analytics</h2>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
    [['Profile views (this device)',views],['Total bookings',list.length],['Last 7 days',d7],['Last 30 days',d30],
     ['Pending',by('pending')],['Confirmed',by('confirmed')],['Completed',completed],['Cancelled',by('cancelled')],
     ['Completion conversion',conv+'%'],['View to booking',views?viewConv+'%':'â€”']]
     .map(function(x){return '<div style="background:#fff7ed;border-radius:14px;padding:12px"><strong style="font-size:22px;display:block">'+x[1]+'</strong><small>'+x[0]+'</small></div>';}).join('')+
    '</div>'+(top?'<p style="margin:12px 0 0">Top service: <b>'+top[0]+'</b> ('+top[1]+')</p>':'')+
    '<p style="margin:8px 0 0;color:#64748b;font-size:12px">Views count from now on this device. Cross-device views need a profile_views table.</p>';
   stats.after(panel);
  }catch(e){}finally{loading=false;}
 }
 new MutationObserver(load).observe(document.body,{childList:true,subtree:true});
 setInterval(load,3000);load();
})();

