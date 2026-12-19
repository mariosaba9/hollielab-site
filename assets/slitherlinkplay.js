/* Slitherlink giocabile sul sito (Hollie Lab). Dati in slitherlink-data.js (generati da slitherlink_gen.py),
   testi in window.SL_T (scritti da slitherlink_play.py nella lingua della pagina). Niente server: tutto nel browser,
   progressi in localStorage. Stessa struttura di Tents and Trees (tentsplay.js).
   Lati: orizzontali H(r,c) = r*n+c (r 0..n, c 0..n-1); verticali V(r,c) = (n+1)*n + r*(n+1)+c (r 0..n-1, c 0..n).
   Stato di un lato: 0 vuoto, 1 linea, 2 X. */
(function(){
var root=document.getElementById('sl');
if(!root||!window.SL_DATA)return;
var D=window.SL_DATA,T=window.SL_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_slitherlink_v1',store;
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
var NS='http://www.w3.org/2000/svg';
function se(tag,attrs){var e=document.createElementNS(NS,tag);for(var a in attrs)e.setAttribute(a,attrs[a]);return e}

var elTitle=document.getElementById('sl-title'),elSub=document.getElementById('sl-sub'),
    elBoard=document.getElementById('sl-board'),elWin=document.getElementById('sl-win'),
    elArch=document.getElementById('sl-archive'),elWarm=document.getElementById('sl-warm'),
    elTime=document.getElementById('sl-time'),elStreak=document.getElementById('sl-streak'),
    bUndo=document.getElementById('sl-undo'),bReset=document.getElementById('sl-reset');

var S=100,PAD=60;                      /* unità del disegno: lato cella e margine */
var cur=null,timer=null,svg=null,eLine=[],eX=[],nums=[],dots=[],fills=[];

function open(kind,ref){
  /* kind 'd' = puzzle del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),n=pz.n,r,c,i;
  var H=(n+1)*n,E=2*H,clue=[],sol=[],ins=[];
  for(r=0;r<n;r++)for(c=0;c<n;c++){var ch=pz.c[r].charAt(c);clue.push(ch==='.'?-1:+ch);ins.push(pz.s[r].charAt(c)==='1'?1:0)}
  function inside(y,x){return y>=0&&y<n&&x>=0&&x<n&&ins[y*n+x]===1}
  for(i=0;i<E;i++)sol.push(0);
  for(r=0;r<=n;r++)for(c=0;c<n;c++)if(inside(r-1,c)!==inside(r,c))sol[r*n+c]=1;
  for(r=0;r<n;r++)for(c=0;c<=n;c++)if(inside(r,c-1)!==inside(r,c))sol[H+r*(n+1)+c]=1;
  var sv=store.p[key]||{},g=[];
  for(i=0;i<E;i++)g.push(sv.g&&sv.g.length===E?(+sv.g.charAt(i)||0):0);
  cur={kind:kind,ref:ref,key:key,pz:pz,n:n,H:H,E:E,clue:clue,sol:sol,ins:ins,g:g,t:sv.t||0,done:!!sv.d,hist:[]};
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

/* estremi di un lato in coordinate di punti */
function endsOf(e){
  var n=cur.n,r,c;
  if(e<cur.H){r=(e/n)|0;c=e%n;return [r,c,r,c+1]}
  var q=e-cur.H;r=(q/(n+1))|0;c=q%(n+1);return [r,c,r+1,c];
}

function build(){
  var n=cur.n,r,c,e;
  var W=Math.min(root.clientWidth||320,620)-8,px=Math.min(W,n*(n<=5?84:n<=6?76:68)+2*PAD*0.62);
  var size=n*S+2*PAD;
  elBoard.innerHTML='';
  svg=se('svg',{viewBox:'0 0 '+size+' '+size,'class':'sl-svg',role:'img','aria-label':tr('grid',{n:n})});
  svg.style.width=Math.max(220,px)+'px';svg.style.touchAction='manipulation';
  fills=[];nums=[];dots=[];eLine=[];eX=[];
  /* celle «dentro» (si accendono a puzzle risolto) */
  for(r=0;r<n;r++)for(c=0;c<n;c++){
    var f=se('rect',{x:PAD+c*S+3,y:PAD+r*S+3,width:S-6,height:S-6,rx:10,'class':'sl-fill'+(cur.ins[r*n+c]?' in':'')});
    svg.appendChild(f);fills.push(f)}
  /* indizi */
  for(r=0;r<n;r++)for(c=0;c<n;c++){
    var k=cur.clue[r*n+c],t=null;
    if(k>=0){t=se('text',{x:PAD+c*S+S/2,y:PAD+r*S+S/2+2,'class':'sl-n','text-anchor':'middle','dominant-baseline':'central'});t.textContent=k}
    if(t)svg.appendChild(t);nums.push(t)}
  /* lati: linea e X */
  for(e=0;e<cur.E;e++){
    var p=endsOf(e),x1=PAD+p[1]*S,y1=PAD+p[0]*S,x2=PAD+p[3]*S,y2=PAD+p[2]*S,mx=(x1+x2)/2,my=(y1+y2)/2;
    var ln=se('line',{x1:x1,y1:y1,x2:x2,y2:y2,'class':'sl-l'});svg.appendChild(ln);eLine.push(ln);
    var xg=se('path',{d:'M'+(mx-11)+' '+(my-11)+'L'+(mx+11)+' '+(my+11)+'M'+(mx+11)+' '+(my-11)+'L'+(mx-11)+' '+(my+11),'class':'sl-x'});
    svg.appendChild(xg);eX.push(xg)}
  /* punti */
  for(r=0;r<=n;r++)for(c=0;c<=n;c++){
    var d=se('circle',{cx:PAD+c*S,cy:PAD+r*S,r:7,'class':'sl-d'});svg.appendChild(d);dots.push(d)}
  elBoard.appendChild(svg);
  svg.addEventListener('click',function(ev){tap(ev,false)});
  svg.addEventListener('contextmenu',function(ev){ev.preventDefault();tap(ev,true)});
}

/* dal punto toccato al lato più vicino: ogni cella è divisa dalle diagonali in 4 triangoli, uno per lato,
   così l'area di tocco è sempre larga quanto mezza cella */
function edgeAt(ev){
  var n=cur.n,b=svg.getBoundingClientRect(),k=(n*S+2*PAD)/b.width;
  var x=((ev.clientX-b.left)*k-PAD)/S,y=((ev.clientY-b.top)*k-PAD)/S;
  var c=Math.floor(x),r=Math.floor(y);
  if(c<0)c=0;if(c>n-1)c=n-1;if(r<0)r=0;if(r>n-1)r=n-1;
  var fx=x-c,fy=y-r,dT=fy,dB=1-fy,dL=fx,dR=1-fx,m=Math.min(dT,dB,dL,dR);
  if(m===dT)return r*n+c;
  if(m===dB)return (r+1)*n+c;
  if(m===dL)return cur.H+r*(n+1)+c;
  return cur.H+r*(n+1)+c+1;
}

function paint(e){
  var v=cur.g[e];
  eLine[e].classList.toggle('on',v===1);
  eX[e].classList.toggle('on',v===2);
}
/* numeri: verde se esatti, rosso se superati; punti rossi se ci arrivano 3 o più lati */
function check(){
  var n=cur.n,r,c,i,e;
  for(r=0;r<n;r++)for(c=0;c<n;c++){
    i=r*n+c;if(!nums[i])continue;
    var l=0,u=0,es=[r*n+c,(r+1)*n+c,cur.H+r*(n+1)+c,cur.H+r*(n+1)+c+1];
    for(var j=0;j<4;j++){var s=cur.g[es[j]];if(s===1)l++;else if(s===0)u++}
    nums[i].classList.toggle('ok',l===cur.clue[i]&&u===0);
    nums[i].classList.toggle('over',l>cur.clue[i]);
  }
  var deg=[],W=n+1;
  for(i=0;i<W*W;i++)deg.push(0);
  for(e=0;e<cur.E;e++)if(cur.g[e]===1){var p=endsOf(e);deg[p[0]*W+p[1]]++;deg[p[2]*W+p[3]]++}
  for(i=0;i<W*W;i++)dots[i].classList.toggle('bad',deg[i]>2);
}
function refreshAll(){for(var e=0;e<cur.E;e++)paint(e);check();bUndo.disabled=!cur.hist.length||cur.done}
function solved(){for(var e=0;e<cur.E;e++)if((cur.g[e]===1?1:0)!==cur.sol[e])return false;return true}
function keep(){store.p[cur.key]={g:cur.g.join(''),t:cur.t,d:cur.done?1:0};persist()}

/* tocco: vuoto -> linea -> X -> vuoto; clic destro: vuoto <-> X */
function tap(ev,right){
  if(cur.done)return;
  var e=edgeAt(ev),old=cur.g[e],nx=right?(old===2?0:2):(old===0?1:old===1?2:0);
  cur.g[e]=nx;cur.hist.push([e,old]);if(cur.hist.length>400)cur.hist.shift();
  startTimer();paint(e);check();bUndo.disabled=false;
  if(solved())win();else keep();
}
function undo(){
  if(cur.done||!cur.hist.length)return;var h=cur.hist.pop();
  cur.g[h[0]]=h[1];paint(h[0]);check();bUndo.disabled=!cur.hist.length;keep();
}
function reset(){
  var vuoto=true;for(var i=0;i<cur.E;i++)if(cur.g[i])vuoto=false;
  if(vuoto&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  for(i=0;i<cur.E;i++)cur.g[i]=0;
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
  /* a risolutore finito si tolgono le X e si colora l'interno dell'anello */
  for(i=0;i<cur.E;i++)eX[i].classList.remove('on');
  for(i=0;i<n*n;i++)if(fresh)fills[i].style.transitionDelay=((((i/n)|0)+i%n)*40)+'ms';
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  elWin.appendChild(el('h3',null,tr('winTitle')));
  var info=tr('time',{t:fmt(cur.t)}),st=streak();
  if(cur.kind==='d'&&st>1)info+=' · '+tr('streak',{n:st});
  elWin.appendChild(el('p','ng-info',info));
  var row=el('div','cta mid');
  var share=el('button','btn',tr('share'));share.type='button';
  share.addEventListener('click',function(){
    var txt=tr(cur.kind==='d'?'shareTxt':'shareWarm',{n:cur.ref+1,s:n+'×'+n,t:fmt(cur.t)})+' '+location.origin+location.pathname;
    function ok(){share.textContent=tr('copied');setTimeout(function(){share.textContent=tr('share')},1800)}
    if(navigator.share){navigator.share({text:txt}).catch(function(){})}
    else if(navigator.clipboard){navigator.clipboard.writeText(txt).then(ok,function(){})}
  });
  row.appendChild(share);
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
