/* Tents and Trees giocabile sul sito (Hollie Lab). Dati in tents-data.js (generati da tents_gen.py),
   testi in window.TT_T (scritti da build.py nella lingua della pagina). Niente server: tutto nel browser,
   progressi in localStorage. Stessa struttura del Nonogram (nonogram.js). */
(function(){
var root=document.getElementById('tt');
if(!root||!window.TT_DATA)return;
var D=window.TT_DATA,T=window.TT_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_tents_v1',store;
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

var TREE='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="10.4" y="14" width="3.2" height="7.5" rx="1" fill="#8a5a2b"/><circle cx="12" cy="9.4" r="6.6" fill="#2f9e55"/><circle cx="7.9" cy="12.4" r="4.2" fill="#2f9e55"/><circle cx="16.1" cy="12.4" r="4.2" fill="#2f9e55"/><circle cx="10" cy="7.6" r="2.2" fill="#52c27a" opacity=".7"/></svg>';
var TENT='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2 22.2 20.6H1.8z" fill="#ff8a1f"/><path d="M12 3.2 12 20.6H1.8z" fill="#ffa84d"/><path d="M12 10.6 16.4 20.6H7.6z" fill="#6f3500"/></svg>';

var elTitle=document.getElementById('tt-title'),elSub=document.getElementById('tt-sub'),
    elBoard=document.getElementById('tt-board'),elWin=document.getElementById('tt-win'),
    elArch=document.getElementById('tt-archive'),elWarm=document.getElementById('tt-warm'),
    elTime=document.getElementById('tt-time'),elStreak=document.getElementById('tt-streak');
var bTent=document.getElementById('tt-tent'),bGrass=document.getElementById('tt-grass'),
    bUndo=document.getElementById('tt-undo'),bReset=document.getElementById('tt-reset');

var cur=null,mode=1,timer=null,cells=[],topC=[],leftC=[],drag=null;

function open(kind,ref){
  /* kind 'd' = puzzle del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),n=pz.n,i,r,c;
  var tree=[],sol=[];
  for(r=0;r<n;r++)for(c=0;c<n;c++){tree.push(pz.t[r].charAt(c)==='T'?1:0);sol.push(pz.s[r].charAt(c)==='A'?1:0)}
  var sv=store.p[key]||{},g=[];
  for(i=0;i<n*n;i++)g.push(sv.g&&sv.g.length===n*n&&!tree[i]?+sv.g.charAt(i)||0:0);
  cur={kind:kind,ref:ref,key:key,pz:pz,n:n,tree:tree,sol:sol,g:g,t:sv.t||0,done:!!sv.d,hist:[]};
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
  var n=cur.n,r,c,i;
  var W=Math.min(root.clientWidth||320,620),cell=Math.floor((W-20)/(n+1.1));
  cell=Math.max(28,Math.min(cell,n<=6?62:54));
  elBoard.innerHTML='';elBoard.style.setProperty('--cell',cell+'px');elBoard.style.setProperty('--n',n);
  var top=el('div','ng-top'),left=el('div','ng-left'),grid=el('div','ng-cells tp-cells');
  topC=[];leftC=[];cells=[];
  for(c=0;c<n;c++){var tc=el('div','ng-tc tp-n');tc.appendChild(el('span',null,cur.pz.c[c]));top.appendChild(tc);topC.push(tc)}
  for(r=0;r<n;r++){var lc=el('div','ng-lc tp-n');lc.appendChild(el('span',null,cur.pz.r[r]));left.appendChild(lc);leftC.push(lc)}
  for(i=0;i<n*n;i++){
    var d=el('div','ng-c tp-c'+(cur.tree[i]?' tree':''));d.setAttribute('data-i',i);
    if(cur.tree[i])d.innerHTML=TREE;
    grid.appendChild(d);cells.push(d)}
  grid.setAttribute('role','img');grid.setAttribute('aria-label',tr('grid',{n:n}));
  elBoard.appendChild(el('div','ng-corner'));elBoard.appendChild(top);elBoard.appendChild(left);elBoard.appendChild(grid);
  grid.addEventListener('pointerdown',down);grid.addEventListener('pointermove',move);
  grid.addEventListener('pointerup',up);grid.addEventListener('pointercancel',up);
  grid.addEventListener('contextmenu',function(e){e.preventDefault()});
}

function paint(i){
  var v=cur.g[i],d=cells[i];
  if(cur.tree[i])return;
  var had=d.classList.contains('tent');
  d.classList.toggle('tent',v===1);d.classList.toggle('grass',v===2);
  if(v===1&&!had)d.innerHTML=TENT;else if(v!==1&&had)d.innerHTML='';
}
/* conta le tende di riga e colonna, segna in verde i totali giusti, in rosso quelli superati e le tende che si toccano */
function check(){
  var n=cur.n,r,c,k,rc=[],cc=[];
  for(k=0;k<n;k++){rc.push(0);cc.push(0)}
  for(r=0;r<n;r++)for(c=0;c<n;c++)if(cur.g[r*n+c]===1){rc[r]++;cc[c]++}
  for(k=0;k<n;k++){
    leftC[k].classList.toggle('ok',rc[k]===cur.pz.r[k]);leftC[k].classList.toggle('over',rc[k]>cur.pz.r[k]);
    topC[k].classList.toggle('ok',cc[k]===cur.pz.c[k]);topC[k].classList.toggle('over',cc[k]>cur.pz.c[k]);
  }
  for(r=0;r<n;r++)for(c=0;c<n;c++){
    var i=r*n+c,bad=false;
    if(cur.g[i]===1)for(var a=-1;a<=1&&!bad;a++)for(var b=-1;b<=1;b++){
      var y=r+a,x=c+b;if((a||b)&&y>=0&&y<n&&x>=0&&x<n&&cur.g[y*n+x]===1){bad=true;break}
    }
    cells[i].classList.toggle('bad',bad);
  }
}
function refreshAll(){for(var i=0;i<cells.length;i++)paint(i);check();bUndo.disabled=!cur.hist.length||cur.done}
function solved(){for(var i=0;i<cur.g.length;i++)if((cur.g[i]===1?1:0)!==cur.sol[i])return false;return true}
function keep(){store.p[cur.key]={g:cur.g.join(''),t:cur.t,d:cur.done?1:0};persist()}

function setCell(i,to){
  if(cur.tree[i])return;
  var old=cur.g[i];if(old===to)return;
  cur.g[i]=to;drag.ch.push([i,old]);paint(i);check();
}
function idxAt(e){var t=document.elementFromPoint(e.clientX,e.clientY);if(!t)return -1;
  while(t&&t!==elBoard&&!(t.getAttribute&&t.getAttribute('data-i')!=null))t=t.parentNode;
  if(!t||t===elBoard)return -1;return +t.getAttribute('data-i')}
function down(e){
  if(cur.done)return;var i=idxAt(e);if(i<0||cur.tree[i])return;e.preventDefault();
  var tool=(e.button===2||mode===2)?2:1,v=cur.g[i];
  drag={tool:tool,to:v===tool?0:tool,ch:[],last:i};
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}
  startTimer();setCell(i,drag.to);
}
function move(e){
  if(!drag)return;var i=idxAt(e);if(i<0||i===drag.last)return;
  /* un trascinamento veloce salta delle caselle: si passa da tutte quelle tra l'ultima e questa.
     Si segnano solo le caselle vuote e si cancellano solo quelle dello stesso tipo. */
  var n=cur.n,r0=(drag.last/n)|0,c0=drag.last%n,r1=(i/n)|0,c1=i%n,st=Math.max(Math.abs(r1-r0),Math.abs(c1-c0));
  for(var k=1;k<=st;k++){
    var j=Math.round(r0+(r1-r0)*k/st)*n+Math.round(c0+(c1-c0)*k/st),v=cur.g[j];
    if(drag.to===0?v===drag.tool:v===0)setCell(j,drag.to);
  }
  drag.last=i;
}
function up(){
  if(!drag)return;var ch=drag.ch;drag=null;
  if(!ch.length)return;cur.hist.push(ch);if(cur.hist.length>300)cur.hist.shift();
  bUndo.disabled=false;
  if(solved()){win()}else keep();
}
function undo(){
  if(cur.done||!cur.hist.length)return;var ch=cur.hist.pop();
  for(var k=ch.length-1;k>=0;k--){cur.g[ch[k][0]]=ch[k][1];paint(ch[k][0])}
  check();bUndo.disabled=!cur.hist.length;keep();
}
function reset(){
  if(!cur.hist.length&&cur.g.every(function(v){return !v})&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  for(var i=0;i<cur.g.length;i++)cur.g[i]=0;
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
  for(i=0;i<n*n;i++){var d=cells[i];d.classList.remove('grass');
    if(cur.g[i]===1&&fresh)d.style.animationDelay=((((i/n)|0)+i%n)*35)+'ms'}
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  elWin.appendChild(el('h3',null,tr('winTitle')));
  var info=tr('time',{t:fmt(cur.t)}),st=streak();
  if(cur.kind==='d'&&st>1)info+=' · '+tr('streak',{n:st});
  elWin.appendChild(el('p','ng-info',info));
  var row=el('div','cta mid');
  var share=el('button','btn',tr('share'));share.type='button';
  share.addEventListener('click',function(){
    var txt=tr(cur.kind==='d'?'shareTxt':'shareWarm',{n:cur.ref+1,t:fmt(cur.t)})+' '+location.origin+location.pathname;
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
function setMode(m){mode=m;bTent.classList.toggle('on',m===1);bGrass.classList.toggle('on',m===2);bTent.setAttribute('aria-pressed',m===1);bGrass.setAttribute('aria-pressed',m===2)}

bTent.addEventListener('click',function(){setMode(1)});bGrass.addEventListener('click',function(){setMode(2)});
bUndo.addEventListener('click',undo);bReset.addEventListener('click',reset);
document.addEventListener('keydown',function(e){
  if(e.target&&/input|textarea/i.test(e.target.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
  else if(e.key==='x'||e.key==='X')setMode(mode===2?1:2);
});
var rz;addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur)return;var h=cur.hist;build();cur.hist=h;refreshAll();if(cur.done)reveal(false)},180)});
addEventListener('pagehide',function(){if(cur&&!cur.done)keep()});

/* avvio: #d12 = puzzle numero 13, #w0 = primo riscaldamento, altrimenti il puzzle di oggi */
var m=/^#([dw])(\d+)$/.exec(location.hash),kind='d',ref=today;
if(m){var v=+m[2];if(m[1]==='w'&&v<D.warm.length){kind='w';ref=v}else if(m[1]==='d'&&v<=today&&v>=today-ARCHIVE&&v>=0)ref=v}
setMode(1);open(kind,ref);root.classList.add('ready');
})();
