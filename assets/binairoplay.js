/* Binairo giocabile sul sito (Hollie Lab). Dati in binairo-data.js (generati da binairo_gen.py),
   testi in window.BP_T (scritti da binairo_play.py nella lingua della pagina). Niente server: tutto nel browser,
   progressi in localStorage. Stessa struttura di Tents and Trees (tentsplay.js). */
(function(){
var root=document.getElementById('bp');
if(!root||!window.BP_DATA)return;
var D=window.BP_DATA,T=window.BP_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_binairo_v1',store;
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

var elTitle=document.getElementById('bp-title'),elSub=document.getElementById('bp-sub'),
    elBoard=document.getElementById('bp-board'),elWin=document.getElementById('bp-win'),
    elArch=document.getElementById('bp-archive'),elWarm=document.getElementById('bp-warm'),
    elTime=document.getElementById('bp-time'),elStreak=document.getElementById('bp-streak'),
    bUndo=document.getElementById('bp-undo'),bReset=document.getElementById('bp-reset');

/* g: -1 vuota, 0, 1. fix: caselle date, non modificabili */
var cur=null,timer=null,cells=[];

function open(kind,ref){
  /* kind 'd' = puzzle del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),n=pz.n,i,r,c;
  var fix=[],g=[],sol=[];
  for(r=0;r<n;r++)for(c=0;c<n;c++){
    var ch=pz.g[r].charAt(c);fix.push(ch==='.'?0:1);g.push(ch==='.'?-1:+ch);sol.push(+pz.s[r].charAt(c));
  }
  var sv=store.p[key]||{};
  if(sv.g&&sv.g.length===n*n)for(i=0;i<n*n;i++)if(!fix[i]){var x=sv.g.charAt(i);g[i]=x==='0'?0:x==='1'?1:-1}
  cur={kind:kind,ref:ref,key:key,pz:pz,n:n,fix:fix,g:g,sol:sol,t:sv.t||0,done:!!sv.d,hist:[]};
  stopTimer();build();header();refreshAll();lists();
  if(cur.done)reveal(false);else{elWin.hidden=true;elWin.innerHTML=''}
  elTime.textContent=fmt(cur.t);
}

function header(){
  var n=cur.n,sz=n+'×'+n;
  if(cur.kind==='d'){
    elTitle.textContent=tr(cur.ref===today?'today':'day',{n:cur.ref+1});
    elSub.textContent=dateLabel(cur.ref,true)+' · '+sz;
  }else{elTitle.textContent=tr('warm');elSub.textContent=sz}
}

function build(){
  var n=cur.n,i;
  var W=Math.min(root.clientWidth||320,620),cell=Math.floor((W-24)/n);
  cell=Math.max(30,Math.min(cell,n<=6?66:56));
  elBoard.innerHTML='';elBoard.style.setProperty('--cell',cell+'px');elBoard.style.setProperty('--n',n);
  var grid=el('div','ng-cells bp-cells');cells=[];
  for(i=0;i<n*n;i++){
    var d=el('div','ng-c bp-c'+(cur.fix[i]?' fix':''));d.setAttribute('data-i',i);
    if(!cur.fix[i]){d.setAttribute('role','button');d.setAttribute('tabindex','-1')}
    grid.appendChild(d);cells.push(d)}
  grid.setAttribute('role','group');grid.setAttribute('aria-label',tr('grid',{n:n}));
  elBoard.appendChild(grid);
  grid.addEventListener('click',function(e){tap(e,false)});
  grid.addEventListener('contextmenu',function(e){e.preventDefault();tap(e,true)});
}

function paint(i){
  var v=cur.g[i],d=cells[i];
  d.classList.toggle('v0',v===0);d.classList.toggle('v1',v===1);
  var s=v<0?'':String(v);if(d.textContent!==s)d.textContent=s;
}
/* segna in rosso: tre uguali di fila, piu' di meta' di un numero in una riga o colonna, righe o colonne uguali */
function check(){
  var n=cur.n,h=n/2,bad=[],i,k,a,b;
  for(i=0;i<n*n;i++)bad.push(false);
  function line(idx){
    var j,c0=0,c1=0;
    for(j=0;j<n;j++){var v=cur.g[idx[j]];if(v===0)c0++;else if(v===1)c1++}
    for(j=0;j<n;j++){var q=cur.g[idx[j]];
      if((q===0&&c0>h)||(q===1&&c1>h))bad[idx[j]]=true}
    for(j=0;j+2<n;j++){var x=cur.g[idx[j]];
      if(x>=0&&x===cur.g[idx[j+1]]&&x===cur.g[idx[j+2]]){bad[idx[j]]=bad[idx[j+1]]=bad[idx[j+2]]=true}}
  }
  var rows=[],cols=[];
  for(k=0;k<n;k++){var r=[],c=[];for(i=0;i<n;i++){r.push(k*n+i);c.push(i*n+k)}rows.push(r);cols.push(c)}
  rows.forEach(line);cols.forEach(line);
  function full(idx){for(var j=0;j<n;j++)if(cur.g[idx[j]]<0)return false;return true}
  function same(x,y){for(var j=0;j<n;j++)if(cur.g[x[j]]!==cur.g[y[j]])return false;return true}
  [rows,cols].forEach(function(L){
    for(a=0;a<n;a++){if(!full(L[a]))continue;
      for(b=a+1;b<n;b++)if(full(L[b])&&same(L[a],L[b])){L[a].concat(L[b]).forEach(function(q){bad[q]=true})}}
  });
  for(i=0;i<n*n;i++)cells[i].classList.toggle('bad',bad[i]);
}
function refreshAll(){for(var i=0;i<cells.length;i++)paint(i);check();bUndo.disabled=!cur.hist.length||cur.done}
function solved(){for(var i=0;i<cur.g.length;i++)if(cur.g[i]!==cur.sol[i])return false;return true}
function keep(){store.p[cur.key]={g:cur.g.map(function(v){return v<0?'.':v}).join(''),t:cur.t,d:cur.done?1:0};persist()}

/* tocco: vuota -> 0 -> 1 -> vuota; tasto destro o tocco prolungato al contrario: vuota -> 1 -> 0 -> vuota */
function tap(e,back){
  if(cur.done)return;
  var t=e.target;
  while(t&&t!==elBoard&&!(t.getAttribute&&t.getAttribute('data-i')!=null))t=t.parentNode;
  if(!t||t===elBoard)return;
  var i=+t.getAttribute('data-i');if(cur.fix[i])return;
  var old=cur.g[i],nx=back?(old<0?1:old===1?0:-1):(old<0?0:old===0?1:-1);
  cur.g[i]=nx;cur.hist.push([i,old]);if(cur.hist.length>300)cur.hist.shift();
  startTimer();paint(i);check();bUndo.disabled=false;
  if(solved())win();else keep();
}
function undo(){
  if(cur.done||!cur.hist.length)return;var h=cur.hist.pop();
  cur.g[h[0]]=h[1];paint(h[0]);check();bUndo.disabled=!cur.hist.length;keep();
}
function reset(){
  var vuoto=true;for(var i=0;i<cur.g.length;i++)if(!cur.fix[i]&&cur.g[i]>=0)vuoto=false;
  if(vuoto&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  for(i=0;i<cur.g.length;i++)if(!cur.fix[i])cur.g[i]=-1;
  cur.hist=[];cur.t=0;cur.done=false;stopTimer();elTime.textContent=fmt(0);
  elBoard.classList.remove('won');
  elWin.hidden=true;elWin.innerHTML='';refreshAll();keep();lists();
}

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
  var n=cur.n,i;
  elBoard.classList.add('won');bUndo.disabled=true;
  for(i=0;i<n*n;i++){var d=cells[i];if(fresh)d.style.animationDelay=((((i/n)|0)+i%n)*30)+'ms'}
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  elWin.appendChild(el('h3',null,tr('winTitle')));
  var info=tr('time',{t:fmt(cur.t)}),st=streak();
  if(cur.kind==='d'&&st>1)info+=' · '+tr('streak',{n:st});
  elWin.appendChild(el('p','ng-info',info));
  var row=el('div','cta mid');
  var share=el('button','btn',tr('share'));share.type='button';
  share.addEventListener('click',function(){
    var txt=tr(cur.kind==='d'?'shareTxt':'shareWarm',{n:cur.ref+1,t:fmt(cur.t),s:cur.n+'×'+cur.n})+' '+location.origin+location.pathname;
    function ok(){share.textContent=tr('copied');setTimeout(function(){share.textContent=tr('share')},1800)}
    if(navigator.share){navigator.share({text:txt}).catch(function(){})}
    else if(navigator.clipboard){navigator.clipboard.writeText(txt).then(ok,function(){})}
  });
  row.appendChild(share);
  if(T.play){var a=el('a','btn primary',tr('app'));a.href=T.play;a.rel='noopener';row.appendChild(a)}
  elWin.appendChild(row);
  elWin.appendChild(el('p','muted ng-more',tr(cur.kind==='d'&&cur.ref===today?'tomorrow':'more')));
  elWin.hidden=false;
  if(fresh&&elWin.scrollIntoView)setTimeout(function(){elWin.scrollIntoView({behavior:'smooth',block:'nearest'})},700);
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
  if(e.target&&/input|textarea/i.test(e.target.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
});
var rz;addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur)return;var h=cur.hist;build();cur.hist=h;refreshAll();if(cur.done)reveal(false)},180)});
addEventListener('pagehide',function(){if(cur&&!cur.done)keep()});

/* avvio: #d12 = puzzle numero 13, #w0 = primo riscaldamento, altrimenti il puzzle di oggi */
var m=/^#([dw])(\d+)$/.exec(location.hash),kind='d',ref=today;
if(m){var v=+m[2];if(m[1]==='w'&&v<D.warm.length){kind='w';ref=v}else if(m[1]==='d'&&v<=today&&v>=today-ARCHIVE&&v>=0)ref=v}
open(kind,ref);root.classList.add('ready');
})();
