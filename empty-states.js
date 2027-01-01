
(function(){
  function isGuest(){
    try{
      for(var i=0;i<localStorage.length;i++){
        var k=localStorage.key(i)||'';
        if(k.indexOf('supabase')>-1 && k.indexOf('auth')>-1){
          var v=localStorage.getItem(k);
          if(v && v.indexOf('access_token')>-1) return false;
        }
      }
      if(localStorage.getItem('sb-access-token')) return false;
      if(window.currentUser || window.user) return false;
    }catch(e){}
    return true;
  }
  var cats=['Plumbing','Cleaning','Electrician','Aircon','Carpenter','Painting'];
  function catButtons(){
    return '<div class="es-cats">'+cats.map(function(c){
      return '<button class="es-cat" onclick="window.__esGo(\''+c+'\')">'+c+'</button>';
    }).join('')+'</div>';
  }
  window.__esGo=function(c){
    var input=document.querySelector('input[type="search"],input[placeholder*="Search"],input[placeholder*="search"]');
    if(input){ input.value=c; input.dispatchEvent(new Event('input',{bubbles:true})); input.scrollIntoView({behavior:'smooth'}); }
    else { location.hash='#find'; window.scrollTo({top:0,behavior:'smooth'}); }
  };
  window.__esLogin=function(){
    var b=[].slice.call(document.querySelectorAll('button,a')).find(function(x){return /login|sign in|sign up/i.test(x.textContent||'');});
    if(b) b.click(); else location.hash='#login';
  };
  function htmlFor(type){
    var guest=isGuest();
    if(guest){
      return '<div class="es-box"><div class="es-icon">👋</div><h3>Login to see your '+type+'</h3><p>Sign in to track bookings, favorites, and messages.</p><button class="es-cta" onclick="window.__esLogin()">Login / Sign Up</button><p class="es-sub">Or browse first:</p>'+catButtons()+'</div>';
    }
    var title=type==='bookings'?'No bookings yet':type==='favorites'?'No favorites yet':'No messages yet';
    return '<div class="es-box"><div class="es-icon">✨</div><h3>'+title+'</h3><p>Book your first service in minutes.</p><p class="es-sub">Recommended categories</p>'+catButtons()+'<button class="es-cta" onclick="window.__esGo(\'\')">Find a Service</button></div>';
  }
  function enhance(){
    var nodes=document.querySelectorAll('p,div,span,h2,h3');
    nodes.forEach(function(el){
      if(el.dataset.esDone) return;
      var t=(el.textContent||'').trim().toLowerCase();
      var type=null;
      if(t==='no bookings yet'||t==='no booking yet') type='bookings';
      else if(t==='no favorites yet'||t==='no favourite yet'||t==='no favorites') type='favorites';
      else if(t==='no messages yet'||t==='no message yet') type='messages';
      if(type && el.children.length===0){
        el.dataset.esDone='1';
        var wrap=document.createElement('div');
        wrap.innerHTML=htmlFor(type);
        el.replaceWith(wrap.firstChild);
      }
    });
  }
  new MutationObserver(enhance).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',enhance);
  setTimeout(enhance,500); setTimeout(enhance,1500);
})();
