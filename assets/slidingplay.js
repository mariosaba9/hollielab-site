/* Sliding puzzle (gioco del 15) giocabile sul sito (Hollie Lab). Dati in sliding-data.js (generati da sliding_gen.py:
   solo posizioni risolvibili, con il numero minimo di mosse «Par»), testi in window.SP_T (scritti da sliding_play.py
   nella lingua della pagina). Niente server: tutto nel browser, progressi in localStorage. Stessa struttura di slitherlinkplay.js.
   Tessere: numeri 1..n*n-1, 0 = casella vuota. Una mossa = una tessera che si sposta di una casella
   (toccando una tessera lontana dal vuoto scorrono tutte quelle in mezzo e contano una mossa ciascuna). */
(function(){
var root=document.getElementById('sp');
if(!root||!window.SP_DATA)return;
var D=window.SP_DATA,T=window.SP_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_sliding_v1',store;
try{store=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){store={}}
store.p=store.p||{};store.days=store.days||{};
function persist(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}}

/* giorni: il puzzle cambia alla mezzanotte di chi gioca */
var EPOCH=Date.UTC(2026,11,1),DAY=864e5,ARCHIVE=30;
function dayNum(d){return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-EPOCH)/DAY)}
function dateOf(n){var d=new Date(EPOCH+n*DAY);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())}
function dateLabel(n,long){return dateOf(n).toLocaleDateString(IT?'it-IT':'en-US',long?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'short'})}
function dailyFor(n){var L=D.daily.length;return D.daily[((n%L)+L)%L]}
var today=dayNum(new Date());

function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function fmt(s){s=Math.max(0,s|0);var m=(s/60)|0,r=s%60;return m+':'+(r<10?'0':'')+r}
function tr(k,o){var s=T[k]||k;if(o)for(var a in o)s=s.split('{'+a+'}').join(o[a]);return s}

var elTitle=document.getElementById('sp-title'),elSub=document.getElementById('sp-sub'),
    elBoard=document.getElementById('sp-board'),elWin=document.getElementById('sp-win'),
    elArch=document.getElementById('sp-archive'),elWarm=document.getElementById('sp-warm'),
    elTime=document.getElementById('sp-time'),elStreak=document.getElementById('sp-streak'),
    elMoves=document.getElementById('sp-moves'),elPar=document.getElementById('sp-par'),
    bUndo=document.getElementById('sp-undo'),bReset=document.getElementById('sp-reset');

var cur=null,timer=null,grid=null,tiles={},SLIDE_MS=100;

function isGoal(b){for(var i=0;i<b.length-1;i++)if(b[i]!==i+1)return false;return b[b.length-1]===0}

function open(kind,ref){
  /* kind 'd' = puzzle del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),n=pz.n,N=n*n,i;
  var sv=store.p[key]||{},b=pz.t.slice();
  if(sv.b&&sv.b.length===N){var tmp=sv.b.slice(),seen={},ok=true;for(i=0;i<N;i++){if(tmp[i]<0||tmp[i]>=N||seen[tmp[i]])ok=false;seen[tmp[i]]=1}if(ok)b=tmp}
  cur={kind:kind,ref:ref,key:key,pz:pz,n:n,N:N,b:b,start:pz.t.slice(),moves:sv.m||0,t:sv.t||0,done:!!sv.d,hist:[]};
  stopTimer();build();header();stats();lists();
  if(cur.done)reveal(false);else{elWin.hidden=true;elWin.innerHTML='';elBoard.classList.remove('won')}
  elTime.textContent=fmt(cur.t);bUndo.disabled=true;
}

function header(){
  var n=cur.n,sz=n+'×'+n;
  if(cur.kind==='d'){
    elTitle.textContent=tr(cur.ref===today?'today':'day',{n:cur.ref+1});
    elSub.textContent=dateLabel(cur.ref,true)+' · '+sz;
  }else{elTitle.textContent=tr('warm');elSub.textContent=sz}
}
function stats(){elMoves.textContent=cur.moves;elPar.textContent=cur.pz.p}

/* disegno: una tessera = un div posizionato con transform (scorre in SLIDE_MS) */
function build(){
  var n=cur.n,k,p;
  var W=Math.max(220,Math.min(root.clientWidth||320,460)-8);
  elBoard.innerHTML='';
  grid=el('div','sp-grid');grid.style.width=W+'px';grid.style.height=W+'px';grid.style.setProperty('--n',n);
  grid.style.fontSize=Math.round(W/n*(n===3?.4:.38))+'px';
  grid.setAttribute('role','group');grid.setAttribute('aria-label',tr('grid',{n:n}));
  tiles={};
  for(k=1;k<cur.N;k++){
    var t=el('button','sp-t');t.type='button';t.setAttribute('aria-label',tr('tile',{k:k}));
    t.appendChild(el('span','sp-i',k));
    (function(k,t){t.addEventListener('click',function(){var q=cur.b.indexOf(k);tapPos(q)})})(k,t);
    grid.appendChild(t);tiles[k]=t;
  }
  elBoard.appendChild(grid);
  place(true);
}
function place(instant){
  var n=cur.n,p,k;
  for(p=0;p<cur.N;p++){
    k=cur.b[p];if(!k)continue;
    var t=tiles[k],x=(p%n)*100,y=((p/n)|0)*100;
    if(instant)t.style.transition='none';
    t.style.transform='translate('+x+'%,'+y+'%)';
    t.classList.toggle('ok',k===p+1);
  }
  if(instant){void grid.offsetWidth;for(k in tiles)tiles[k].style.transition=''}
}

/* mossa: tocco su una tessera (posizione q) nella stessa riga o colonna del vuoto -> scorrono tutte quelle in mezzo */
function slide(q){
  var n=cur.n,z=cur.b.indexOf(0),qr=(q/n)|0,qc=q%n,zr=(z/n)|0,zc=z%n,steps=[],i;
  if(q===z)return 0;
  if(qr===zr){var d=qc<zc?1:-1;for(i=zc-d;;i-=d){steps.push(zr*n+i);if(i===qc)break}}
  else if(qc===zc){var e=qr<zr?1:-1;for(i=zr-e;;i-=e){steps.push(i*n+zc);if(i===qr)break}}
  else return 0;
  /* steps: dalla tessera più vicina al vuoto fino a q; ognuna si sposta nel posto lasciato libero */
  var hole=z;
  for(i=0;i<steps.length;i++){cur.b[hole]=cur.b[steps[i]];hole=steps[i]}
  cur.b[hole]=0;
  return steps.length;
}
function tapPos(q){
  if(cur.done)return;
  var before=cur.b.slice(),m=slide(q);
  if(!m)return;
  commit(before,m);
}
/* frecce: la direzione è quella in cui si muove la tessera accanto al vuoto */
function arrow(dr,dc){
  if(cur.done)return;
  var n=cur.n,z=cur.b.indexOf(0),zr=(z/n)*1|0,zc=z%n,r=zr-dr,c=zc-dc;
  if(r<0||r>=n||c<0||c>=n)return;
  tapPos(r*n+c);
}
function commit(before,m){
  cur.hist.push({b:before,m:cur.moves});if(cur.hist.length>600)cur.hist.shift();
  cur.moves+=m;startTimer();place(false);stats();bUndo.disabled=false;
  if(isGoal(cur.b))win();else keep();
}
function undo(){
  if(cur.done||!cur.hist.length)return;
  var h=cur.hist.pop();cur.b=h.b;cur.moves=h.m;place(false);stats();bUndo.disabled=!cur.hist.length;keep();
}
function reset(){
  var vuoto=cur.moves===0;
  if(vuoto&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  cur.b=cur.start.slice();cur.hist=[];cur.moves=0;cur.t=0;cur.done=false;stopTimer();elTime.textContent=fmt(0);
  elBoard.classList.remove('won');elWin.hidden=true;elWin.innerHTML='';
  place(false);stats();bUndo.disabled=true;keep();lists();
}
function keep(){store.p[cur.key]={b:cur.b.slice(),m:cur.moves,t:cur.t,d:cur.done?1:0};persist()}

function startTimer(){
  if(timer||cur.done)return;
  timer=setInterval(function(){if(document.hidden)return;cur.t++;elTime.textContent=fmt(cur.t);if(cur.t%5===0)keep()},1000);
}
function stopTimer(){if(timer){clearInterval(timer);timer=null}}

function streak(){
  var s=0,n=store.days[today]!=null?today:today-1;
  while(store.days[n]!=null){s++;n--}
  return s;
}
function win(){
  cur.done=true;stopTimer();
  if(cur.kind==='d'&&store.days[cur.ref]==null)store.days[cur.ref]=cur.t;
  keep();lists();reveal(true);
}
function reveal(fresh){
  var n=cur.n,par=cur.pz.p;
  elBoard.classList.add('won');bUndo.disabled=true;
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  elWin.appendChild(el('h3',null,tr('winTitle')));
  var info=tr('time',{t:fmt(cur.t)})+' · '+tr('movesN',{m:cur.moves}),st=streak();
  if(cur.kind==='d'&&st>1)info+=' · '+tr('streak',{n:st});
  elWin.appendChild(el('p','ng-info',info));
  var perfetto=cur.moves<=par;
  elWin.appendChild(el('p','ng-par'+(perfetto?' hit':''),perfetto?tr('parHit',{p:par}):tr('parMiss',{m:cur.moves,p:par,d:cur.moves-par})));
  var row=el('div','cta mid');
  var share=el('button','btn',tr('share'));share.type='button';
  share.addEventListener('click',function(){
    var txt=tr(cur.kind==='d'?'shareTxt':'shareWarm',{n:cur.ref+1,s:n+'×'+n,m:cur.moves,p:par,t:fmt(cur.t)})+' '+location.origin+location.pathname;
    function ok(){share.textContent=tr('copied');setTimeout(function(){share.textContent=tr('share')},1800)}
    if(navigator.share){navigator.share({text:txt}).catch(function(){})}
    else if(navigator.clipboard){navigator.clipboard.writeText(txt).then(ok,function(){})}
  });
  row.appendChild(share);
  elWin.appendChild(row);
  elWin.appendChild(el('p','muted ng-more',tr(cur.kind==='d'&&cur.ref===today?'tomorrow':'more')));
  elWin.hidden=false;
  if(fresh&&elWin.scrollIntoView)setTimeout(function(){elWin.scrollIntoView({behavior:'smooth',block:'nearest'})},500);
}

function lists(){
  var i,b,st=streak();
  elStreak.textContent=st>1?tr('streak',{n:st}):'';
  elArch.innerHTML='';
  for(i=0;i<=ARCHIVE;i++){(function(n){
    if(n<0)return;
    b=el('button','ng-day'+(store.days[n]!=null?' done':'')+(cur&&cur.kind==='d'&&cur.ref===n?' on':''));b.type='button';
    b.appendChild(el('b',null,n===today?tr('todayShort'):dateLabel(n)));
    b.appendChild(el('span',null,store.days[n]!=null?'✓ '+fmt(store.days[n]):dailyFor(n).n+'×'+dailyFor(n).n));
    b.addEventListener('click',function(){go('d',n)});elArch.appendChild(b);
  })(today-i)}
  elWarm.innerHTML='';
  D.warm.forEach(function(pz,k){
    var sv=store.p['w'+pz.id]||{};
    b=el('button','ng-day'+(sv.d?' done':'')+(cur&&cur.kind==='w'&&cur.ref===k?' on':''));b.type='button';
    b.appendChild(el('b',null,tr('warmN',{n:k+1})));b.appendChild(el('span',null,sv.d?'✓ '+fmt(sv.t):pz.n+'×'+pz.n));
    b.addEventListener('click',function(){go('w',k)});elWarm.appendChild(b);
  });
}
function go(kind,ref){
  if(cur&&!cur.done)keep();
  try{history.replaceState(null,'',kind==='d'&&ref===today?location.pathname+location.search:'#'+kind+ref)}catch(e){}
  open(kind,ref);
  if(root.scrollIntoView)root.scrollIntoView({behavior:'smooth',block:'start'});
}

bUndo.addEventListener('click',undo);bReset.addEventListener('click',reset);
document.addEventListener('keydown',function(e){
  if(!cur||(e.target&&/input|textarea|select/i.test(e.target.tagName)))return;
  if(e.ctrlKey||e.metaKey){if(e.key.toLowerCase()==='z'){e.preventDefault();undo()}return}
  if(e.altKey)return;
  var k=e.key;
  if(k==='ArrowLeft'){e.preventDefault();arrow(0,-1)}
  else if(k==='ArrowRight'){e.preventDefault();arrow(0,1)}
  else if(k==='ArrowUp'){e.preventDefault();arrow(-1,0)}
  else if(k==='ArrowDown'){e.preventDefault();arrow(1,0)}
});
var rz;addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur)return;var h=cur.hist;build();cur.hist=h;if(cur.done)reveal(false)},180)});
addEventListener('pagehide',function(){if(cur&&!cur.done)keep()});

/* avvio: #d12 = puzzle numero 13, #w0 = primo riscaldamento, altrimenti il puzzle di oggi */
var m=/^#([dw])(\d+)$/.exec(location.hash),kind='d',ref=today;
if(m){var v=+m[2];if(m[1]==='w'&&v<D.warm.length){kind='w';ref=v}else if(m[1]==='d'&&v<=today&&v>=today-ARCHIVE&&v>=0)ref=v}
open(kind,ref);root.classList.add('ready');
})();
