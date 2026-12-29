(function(){
var doc=document.documentElement,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* lingua */
/* Ogni lingua ha il suo indirizzo: inglese agli indirizzi di sempre, italiano sotto /it/.
   Il pulsante in alto e' un link alla stessa pagina nell'altra lingua; qui si ricorda solo la scelta.
   Nessun passaggio automatico (utente 15/12/2026): chi ha il browser in italiano e sta su una pagina inglese
   vede in cima un avviso «Disponibile in italiano» con il link; se lo chiude o sceglie English non torna. */
var lb=document.getElementById('lang'),pick=null;
function setPick(v){try{localStorage.setItem('pl_pick',v)}catch(e){}}
try{pick=localStorage.getItem('pl_pick')}catch(e){}
if(lb){
  lb.addEventListener('click',function(){setPick(lb.getAttribute('data-to'))});
  var bx=null;try{bx=sessionStorage.getItem('hl_box')}catch(e){}   /* un solo riquadro per visita (29/12/2026) */
  if(doc.lang==='en'&&pick!=='en'&&(!bx||bx==='lingua')&&(navigator.language||'').slice(0,2).toLowerCase()==='it'){
    try{sessionStorage.setItem('hl_box','lingua')}catch(e){}
    var bar=document.createElement('div'),go=document.createElement('a'),no=document.createElement('button');
    bar.className='langbar';bar.lang='it';bar.appendChild(document.createTextNode('Questa pagina è disponibile in italiano.'));
    go.href=lb.href+location.search+location.hash;go.textContent='Vai alla versione italiana →';
    go.addEventListener('click',function(){setPick('it')});
    no.type='button';no.textContent='×';no.setAttribute('aria-label','Chiudi');
    no.addEventListener('click',function(){setPick('en');bar.remove()});
    bar.appendChild(go);bar.appendChild(no);document.body.insertBefore(bar,document.body.firstChild);
  }
}

/* ricerca: sul telefono il suggerimento è più corto, così sta tutto nel campo */
var qs=document.getElementById('q');
if(qs&&qs.getAttribute('data-short')&&matchMedia('(max-width:640px)').matches)qs.placeholder=qs.getAttribute('data-short');

/* frecce di scorrimento sulle file di immagini */
var arrows=[];
document.querySelectorAll('.reel').forEach(function(r){
  var w=document.createElement('div');w.className='reel-wrap';r.parentNode.insertBefore(w,r);w.appendChild(r);
  function mk(dir){var b=document.createElement('button');b.type='button';b.className='arr '+dir;
    b.setAttribute('aria-label',dir==='next'?'Next':'Previous');
    b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="'+(dir==='next'?'M8 4l8 8-8 8':'M16 4l-8 8 8 8')+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.addEventListener('click',function(){r.scrollBy({left:(dir==='next'?1:-1)*Math.max(260,r.clientWidth*.8),behavior:reduce?'auto':'smooth'})});
    w.appendChild(b);return b}
  var p=mk('prev'),n=mk('next');
  function upd(){p.hidden=r.scrollLeft<6;n.hidden=r.scrollLeft+r.clientWidth>=r.scrollWidth-6}
  r.addEventListener('scroll',upd,{passive:true});arrows.push(upd);upd();setTimeout(upd,400);
});
addEventListener('resize',function(){arrows.forEach(function(f){f()})});
if(lb)lb.addEventListener('click',function(){setTimeout(function(){arrows.forEach(function(f){f()})},50)});
document.querySelectorAll('.reel img').forEach(function(i){i.addEventListener('load',function(){arrows.forEach(function(f){f()})})});

/* contatori */
document.querySelectorAll('[data-count]').forEach(function(el){
  var n=+el.getAttribute('data-count');if(reduce||!n)return;var s=null;el.textContent='0';
  function step(ts){if(!s)s=ts;var p=Math.min((ts-s)/900,1);el.textContent=Math.round(n*p);if(p<1)requestAnimationFrame(step)}
  requestAnimationFrame(step);
});

/* demo UNICO: simulazione, non e' una partita vera */
var pk=document.getElementById('picks'),out=document.getElementById('demoOut');
if(pk&&out){
  for(var i=1;i<=12;i++){(function(n){var b=document.createElement('button');b.textContent=n;b.addEventListener('click',function(){play(n)});pk.appendChild(b)})(i)}
  function play(me){
    var others=[];for(var k=0;k<7;k++)others.push(1+Math.floor(Math.random()*Math.random()*12*1.3)%12);
    var all=others.concat([me]),cnt={};all.forEach(function(v){cnt[v]=(cnt[v]||0)+1});
    var win=null;Object.keys(cnt).map(Number).sort(function(a,b){return a-b}).some(function(v){if(cnt[v]===1){win=v;return true}});
    var chips=all.slice().sort(function(a,b){return a-b}).map(function(v,idx){var c='';
      if(cnt[v]>1)c+=' dup';if(v===win)c+=' win';return '<span class="'+c+'">'+v+'</span>'}).join('');
    var it=doc.lang==='it',msg;
    if(win===me)msg=it?'<b>Hai vinto!</b> Il tuo '+me+' è il numero più basso scelto da una sola persona.':'<b>You win!</b> Your '+me+' is the lowest number chosen by exactly one person.';
    else if(cnt[me]>1)msg=it?'<span class="lose">Il tuo '+me+' è stato scelto da altri: non può vincere.</span> Vince il '+win+'.':'<span class="lose">Someone else picked your '+me+': it cannot win.</span> The winner is '+win+'.';
    else msg=it?'<span class="lose">Il tuo '+me+' era unico, ma un numero più basso lo ha battuto.</span> Vince il '+win+'.':'<span class="lose">Your '+me+' was unique, but a lower number beat it.</span> The winner is '+win+'.';
    out.innerHTML='<div class="chips">'+chips+'</div><p>'+msg+'</p>';
  }
}
})();

/* sezioni a tema (pagina Strumenti): un tema alla volta; l'indirizzo #t-<tema> ricorda la scelta */
(function(){
document.querySelectorAll('.themes').forEach(function(box){
  var tabs=[].slice.call(box.querySelectorAll('.ttab')),pans=[].slice.call(box.querySelectorAll('.tpanel'));
  function show(id){tabs.forEach(function(b){var on=b.getAttribute('data-t')===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
    pans.forEach(function(p){p.classList.toggle('on',p.getAttribute('data-p')===id)})}
  function fromHash(){var id=location.hash.indexOf('#t-')===0?location.hash.slice(3):'';
    if(!pans.some(function(p){return p.getAttribute('data-p')===id}))return false;
    show(id);setTimeout(function(){(box.closest('section')||box).scrollIntoView()},60);return true}
  box.classList.add('tabbed');
  tabs.forEach(function(b){b.addEventListener('click',function(){var id=b.getAttribute('data-t');show(id);history.replaceState(null,'','#t-'+id)})});
  if(!fromHash())show(tabs[0].getAttribute('data-t'));
  addEventListener('hashchange',fromHash);
});
})();

/* home in stile itch.io: barra laterale con i filtri (tema, stato) + ricerca nella barra in alto.
   Senza JavaScript si vedono tutti i giochi. #t-<tema> e #s-<stato> ricordano il filtro. */
(function(){
var grid=document.getElementById('allgames');if(!grid)return;
var cells=[].slice.call(grid.children),flt=[].slice.call(document.querySelectorAll('.flt')),
    q=document.getElementById('q'),nomatch=document.getElementById('nomatch'),cnt=document.getElementById('gcount'),
    sel='all',txt='';
function norm(s){return(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function apply(){var n=0;
  cells.forEach(function(c){var ok=true;
    if(sel.indexOf('t:')===0)ok=c.getAttribute('data-t')===sel.slice(2);
    else if(sel.indexOf('s:')===0)ok=c.getAttribute('data-s')===sel.slice(2);
    if(ok&&txt)ok=txt.split(' ').every(function(w){return !w||c.getAttribute('data-q').indexOf(w)>-1});
    c.hidden=!ok;if(ok)n++});
  flt.forEach(function(a){a.classList.toggle('on',a.getAttribute('data-f')===sel)});
  if(cnt)cnt.textContent=n;if(nomatch)nomatch.hidden=n>0}
function setSel(v,scroll){sel=v;apply();if(scroll){var t=document.getElementById('giochi');if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
flt.forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var f=a.getAttribute('data-f');
  history.replaceState(null,'',f==='all'?location.pathname+location.search:'#'+f.replace(':','-'));setSel(f,true)})});
function fromHash(){var h=location.hash.slice(1),m=/^([ts])-(.+)$/.exec(h);
  if(m&&flt.some(function(a){return a.getAttribute('data-f')===m[1]+':'+m[2]})){sel=m[1]+':'+m[2];apply();return true}return false}
if(q){
  q.addEventListener('input',function(){txt=norm(q.value).trim();apply()});
  if(q.form)q.form.addEventListener('submit',function(e){e.preventDefault();txt=norm(q.value).trim();apply();var t=document.getElementById('giochi');if(t)t.scrollIntoView()});
  var m=/[?&]q=([^&]*)/.exec(location.search);
  if(m){try{q.value=decodeURIComponent(m[1].replace(/\+/g,' '))}catch(e){}txt=norm(q.value).trim();apply();setTimeout(function(){var t=document.getElementById('giochi');if(t)t.scrollIntoView()},60)}
}
if(!fromHash())apply();
addEventListener('hashchange',function(){if(!fromHash()){sel='all';apply()}});
})();

/* freccia indietro: se si viene da una pagina del sito, torna li'; altrimenti segue il link */
(function(){
var b=document.getElementById('goback');if(!b)return;
b.addEventListener('click',function(e){var r=document.referrer;
  if(r&&history.length>1&&r.indexOf(location.origin+'/')===0){e.preventDefault();history.back()}});
})();
