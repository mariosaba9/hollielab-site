/* Nonogram giocabile sul sito (Hollie Lab). Dati in nonogram-data.js (generato da build.py),
   testi in window.NG_T (scritti da build.py nella lingua della pagina). Niente server: tutto nel browser,
   progressi in localStorage. */
(function(){
var root=document.getElementById('ng');
if(!root||!window.NG_DATA)return;
var D=window.NG_DATA,T=window.NG_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_nono_v1',store;
try{store=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){store={}}
store.p=store.p||{};store.days=store.days||{};
function persist(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}}

/* giorni: la sfida cambia alla mezzanotte di chi gioca */
var EPOCH=Date.UTC(2026,11,1),DAY=864e5,ARCHIVE=30;
function dayNum(d){return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-EPOCH)/DAY)}
function dateOf(n){var d=new Date(EPOCH+n*DAY);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())}
function dateLabel(n,long){return dateOf(n).toLocaleDateString(IT?'it-IT':'en-US',long?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'short'})}
function dailyFor(n){var L=D.daily.length;return D.daily[((n%L)+L)%L]}
var today=dayNum(new Date());

function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function fmt(s){s=Math.max(0,s|0);var m=(s/60)|0,r=s%60;return m+':'+(r<10?'0':'')+r}
function tr(k,o){var s=T[k]||k;if(o)for(var a in o)s=s.split('{'+a+'}').join(o[a]);return s}
function clues(a){var out=[],run=0;for(var i=0;i<a.length;i++){if(a[i]===1)run++;else if(run){out.push(run);run=0}}if(run)out.push(run);return out.length?out:[0]}
function same(a,b){if(a.length!==b.length)return false;for(var i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true}

var elTitle=document.getElementById('ng-title'),elSub=document.getElementById('ng-sub'),
    elBoard=document.getElementById('ng-board'),elWin=document.getElementById('ng-win'),
    elArch=document.getElementById('ng-archive'),elWarm=document.getElementById('ng-warm'),
    elTime=document.getElementById('ng-time'),elStreak=document.getElementById('ng-streak');
var bFill=document.getElementById('ng-fill'),bX=document.getElementById('ng-x'),
    bUndo=document.getElementById('ng-undo'),bReset=document.getElementById('ng-reset');

var cur=null,mode=1,timer=null,cells=[],topC=[],leftC=[],drag=null;

function open(kind,ref){
  /* kind 'd' = sfida del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),n=pz.n,r,c;
  var sol=[];for(r=0;r<n;r++){sol.push([]);for(c=0;c<n;c++)sol[r].push(pz.s[r].charAt(c)==='1'?1:0)}
  var rows=sol.map(clues),cols=[];
  for(c=0;c<n;c++){var col=[];for(r=0;r<n;r++)col.push(sol[r][c]);cols.push(clues(col))}
  var sv=store.p[key]||{},g=[];
  for(var i=0;i<n*n;i++)g.push(sv.g&&sv.g.length===n*n?+sv.g.charAt(i)||0:0);
  cur={kind:kind,ref:ref,key:key,pz:pz,n:n,rows:rows,cols:cols,g:g,t:sv.t||0,done:!!sv.d,hist:[]};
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
  var n=cur.n,r,c,i,maxR=0,maxC=0;
  cur.rows.forEach(function(a){maxR=Math.max(maxR,a.length)});
  cur.cols.forEach(function(a){maxC=Math.max(maxC,a.length)});
  var W=Math.min(root.clientWidth||320,620),cell=Math.floor(W/(n+maxR*0.78+0.5));
  cell=Math.max(15,Math.min(cell,n<=5?58:46));
  elBoard.innerHTML='';elBoard.style.setProperty('--cell',cell+'px');elBoard.style.setProperty('--n',n);
  var top=el('div','ng-top'),left=el('div','ng-left'),grid=el('div','ng-cells');
  topC=[];leftC=[];cells=[];
  for(c=0;c<n;c++){var tc=el('div','ng-tc'+((c+1)%5===0&&c<n-1?' b5':''));cur.cols[c].forEach(function(v){tc.appendChild(el('span',null,v))});top.appendChild(tc);topC.push(tc)}
  for(r=0;r<n;r++){var lc=el('div','ng-lc'+((r+1)%5===0&&r<n-1?' b5':''));cur.rows[r].forEach(function(v){lc.appendChild(el('span',null,v))});left.appendChild(lc);leftC.push(lc)}
  for(i=0;i<n*n;i++){r=(i/n)|0;c=i%n;
    var d=el('div','ng-c'+((c+1)%5===0&&c<n-1?' r5':'')+((r+1)%5===0&&r<n-1?' d5':''));d.setAttribute('data-i',i);grid.appendChild(d);cells.push(d)}
  grid.setAttribute('role','img');grid.setAttribute('aria-label',tr('grid',{n:n}));
  elBoard.appendChild(el('div','ng-corner'));elBoard.appendChild(top);elBoard.appendChild(left);elBoard.appendChild(grid);
  grid.addEventListener('pointerdown',down);grid.addEventListener('pointermove',move);
  grid.addEventListener('pointerup',up);grid.addEventListener('pointercancel',up);
  grid.addEventListener('contextmenu',function(e){e.preventDefault()});
}

function paint(i){var v=cur.g[i],d=cells[i];d.classList.toggle('f',v===1);d.classList.toggle('x',v===2)}
function lineOk(r,c){
  var n=cur.n,a=[],k;
  if(r>=0){for(k=0;k<n;k++)a.push(cur.g[r*n+k]===1?1:0);leftC[r].classList.toggle('ok',same(clues(a),cur.rows[r]))}
  if(c>=0){a=[];for(k=0;k<n;k++)a.push(cur.g[k*n+c]===1?1:0);topC[c].classList.toggle('ok',same(clues(a),cur.cols[c]))}
}
function refreshAll(){for(var i=0;i<cells.length;i++)paint(i);for(var k=0;k<cur.n;k++)lineOk(k,k);bUndo.disabled=!cur.hist.length||cur.done}
function solved(){for(var k=0;k<cur.n;k++)if(!leftC[k].classList.contains('ok')||!topC[k].classList.contains('ok'))return false;return true}
function keep(){store.p[cur.key]={g:cur.g.join(''),t:cur.t,d:cur.done?1:0};persist()}

function setCell(i,to){
  var old=cur.g[i];if(old===to)return;
  cur.g[i]=to;drag.ch.push([i,old]);paint(i);lineOk((i/cur.n)|0,i%cur.n);
}
function idxAt(e){var t=document.elementFromPoint(e.clientX,e.clientY);if(!t||!t.getAttribute)return -1;var a=t.getAttribute('data-i');return a==null||t.parentNode!==cells[0].parentNode?-1:+a}
function down(e){
  if(cur.done)return;var i=idxAt(e);if(i<0)return;e.preventDefault();
  var tool=(e.button===2||mode===2)?2:1,v=cur.g[i];
  drag={tool:tool,to:v===tool?0:tool,ch:[],last:i};
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}
  startTimer();setCell(i,drag.to);
}
function move(e){
  if(!drag)return;var i=idxAt(e);if(i<0||i===drag.last)return;
  /* un trascinamento veloce salta delle caselle: si passa da tutte quelle tra l'ultima e questa.
     Si riempiono solo le caselle vuote e si cancellano solo quelle dello stesso tipo. */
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
  for(var k=ch.length-1;k>=0;k--){cur.g[ch[k][0]]=ch[k][1];paint(ch[k][0]);lineOk((ch[k][0]/cur.n)|0,ch[k][0]%cur.n)}
  bUndo.disabled=!cur.hist.length;keep();
}
function reset(){
  if(!cur.hist.length&&cur.g.every(function(v){return !v})&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  for(var i=0;i<cur.g.length;i++)cur.g[i]=0;
  cur.hist=[];cur.t=0;cur.done=false;stopTimer();elTime.textContent=fmt(0);
  cells.forEach(function(d){d.style.background='';d.classList.remove('col')});elBoard.classList.remove('won');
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
  var pz=cur.pz,n=cur.n;
  elBoard.classList.add('won');bUndo.disabled=true;
  for(var i=0;i<n*n;i++){
    var ch=pz.c?pz.c[(i/n)|0].charAt(i%n):'.',d=cells[i];
    d.classList.remove('x');
    if(ch!=='.'&&pz.p){d.classList.add('col');d.style.background=pz.p[parseInt(ch,36)]||'';
      if(fresh)d.style.transitionDelay=((((i/n)|0)+i%n)*22)+'ms'}
  }
  var name=IT?pz.it:pz.en;
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  var h=el('h3',null,name);elWin.appendChild(h);
  if(pz.la)elWin.appendChild(el('p','ng-la',pz.la));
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
function setMode(m){mode=m;bFill.classList.toggle('on',m===1);bX.classList.toggle('on',m===2);bFill.setAttribute('aria-pressed',m===1);bX.setAttribute('aria-pressed',m===2)}

bFill.addEventListener('click',function(){setMode(1)});bX.addEventListener('click',function(){setMode(2)});
bUndo.addEventListener('click',undo);bReset.addEventListener('click',reset);
document.addEventListener('keydown',function(e){
  if(e.target&&/input|textarea/i.test(e.target.tagName))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
  else if(e.key==='x'||e.key==='X')setMode(mode===2?1:2);
});
var rz;addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur)return;var h=cur.hist;build();cur.hist=h;refreshAll();if(cur.done)reveal(false)},180)});
addEventListener('pagehide',function(){if(cur&&!cur.done)keep()});

/* avvio: #d12 = sfida numero 13, #w0 = primo riscaldamento, altrimenti la sfida di oggi */
/* data-start="w" (guida Picross): si parte dal riscaldamento */
var m=/^#([dw])(\d+)$/.exec(location.hash),kind='d',ref=today;
if(root.getAttribute('data-start')==='w'){kind='w';ref=0}
if(m){var v=+m[2];if(m[1]==='w'&&v<D.warm.length){kind='w';ref=v}else if(m[1]==='d'&&v<=today&&v>=today-ARCHIVE&&v>=0)ref=v}
setMode(1);open(kind,ref);root.classList.add('ready');
})();
