/* Arrow puzzle («arrows escape») giocabile sul sito (Hollie Lab). Dati in arrow-data.js (generati da arrow_gen.py:
   tutti risolvibili e senza vicoli ciechi), testi in window.AP_T (scritti da arrow_play.py nella lingua della pagina).
   Niente server: tutto nel browser, progressi in localStorage. Stessa struttura di slidingplay.js.
   Freccia = [riga_punta, colonna_punta, direzione (0 su, 1 destra, 2 giu', 3 sinistra), lunghezza]; il corpo sta dietro la punta.
   Toccandola esce dalla griglia solo se tra la punta e il bordo non c'e' nessuna casella occupata; altrimenti scossone + errore. */
(function(){
var root=document.getElementById('ap');
if(!root||!window.AP_DATA)return;
var D=window.AP_DATA,T=window.AP_T||{},IT=document.documentElement.lang==='it';
var KEY='hl_arrow_v1',store;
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

var NS='http://www.w3.org/2000/svg',S=40,NCOL=6,EXIT_MS=180,SHAKE_MS=200;
var DR=[-1,0,1,0],DC=[0,1,0,-1];
var calm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function svg(tag,attrs,cls){var e=document.createElementNS(NS,tag);if(attrs)for(var k in attrs)e.setAttribute(k,attrs[k]);if(cls)e.setAttribute('class',cls);return e}

var elTitle=document.getElementById('ap-title'),elSub=document.getElementById('ap-sub'),
    elBoard=document.getElementById('ap-board'),elWin=document.getElementById('ap-win'),
    elArch=document.getElementById('ap-archive'),elWarm=document.getElementById('ap-warm'),
    elTime=document.getElementById('ap-time'),elStreak=document.getElementById('ap-streak'),
    elLeft=document.getElementById('ap-left'),elErr=document.getElementById('ap-err'),
    bUndo=document.getElementById('ap-undo'),bReset=document.getElementById('ap-reset');

var cur=null,timer=null,nodes=[];

/* geometria */
function cellsOf(a){var o=[],k;for(k=0;k<a[3];k++)o.push([a[0]-DR[a[2]]*k,a[1]-DC[a[2]]*k]);return o}
function occupancy(){
  var n=cur.n,g=[],i,j,c;
  for(i=0;i<n*n;i++)g.push(-1);
  for(i=0;i<cur.arrows.length;i++){if(!cur.alive[i])continue;c=cellsOf(cur.arrows[i]);for(j=0;j<c.length;j++)g[c[j][0]*n+c[j][1]]=i}
  return g;
}
/* -1 se la strada e' libera, altrimenti l'indice della prima freccia che la blocca */
function blocker(i,g){
  var a=cur.arrows[i],n=cur.n,r=a[0]+DR[a[2]],c=a[1]+DC[a[2]];
  while(r>=0&&r<n&&c>=0&&c<n){if(g[r*n+c]>=0)return g[r*n+c];r+=DR[a[2]];c+=DC[a[2]]}
  return -1;
}
function leftCount(){var k=0;for(var i=0;i<cur.alive.length;i++)if(cur.alive[i])k++;return k}

function open(kind,ref){
  /* kind 'd' = puzzle del giorno numero ref; 'w' = riscaldamento con indice ref */
  var pz=kind==='d'?dailyFor(ref):D.warm[ref],key=kind+(kind==='d'?ref:pz.id),i;
  var sv=store.p[key]||{};
  cur={kind:kind,ref:ref,key:key,pz:pz,n:pz.n,arrows:pz.a,alive:[],rem:[],err:sv.e|0,t:sv.t||0,done:!!sv.d};
  for(i=0;i<pz.a.length;i++)cur.alive.push(true);
  /* ripresa del salvataggio: si rigioca la sequenza di uscite e la si accetta solo se e' valida */
  if(sv.r&&sv.r.length){
    var ok=true,g;
    for(i=0;i<sv.r.length&&ok;i++){
      var x=sv.r[i];
      if(typeof x!=='number'||x<0||x>=pz.a.length||!cur.alive[x]){ok=false;break}
      g=occupancy();if(blocker(x,g)>=0){ok=false;break}
      cur.alive[x]=false;cur.rem.push(x);
    }
    if(!ok){cur.alive=[];cur.rem=[];for(i=0;i<pz.a.length;i++)cur.alive.push(true)}
  }
  if(cur.done&&leftCount()>0){cur.done=false}
  stopTimer();build();header();stats();lists();
  if(cur.done)reveal(false);else{elWin.hidden=true;elWin.innerHTML='';elBoard.classList.remove('won')}
  elTime.textContent=fmt(cur.t);bUndo.disabled=cur.done||!cur.rem.length;
}

function header(){
  var n=cur.n,sz=n+'×'+n;
  if(cur.kind==='d'){
    elTitle.textContent=tr(cur.ref===today?'today':'day',{n:cur.ref+1});
    elSub.textContent=dateLabel(cur.ref,true)+' · '+sz;
  }else{elTitle.textContent=tr('warm');elSub.textContent=sz}
}
function stats(){elLeft.textContent=leftCount();elErr.textContent=cur.err}

/* disegno: un solo SVG, una freccia = un gruppo (corpo + punta + area di tocco) */
function build(){
  var n=cur.n,i,j,W=Math.max(220,Math.min(root.clientWidth||320,460)-8);
  elBoard.innerHTML='';
  var s=svg('svg',{viewBox:'0 0 '+n*S+' '+n*S,width:W,height:W,role:'group','aria-label':tr('grid',{n:n})},'ap-svg');
  for(i=0;i<n;i++)for(j=0;j<n;j++)s.appendChild(svg('circle',{cx:(j+.5)*S,cy:(i+.5)*S,r:1.6},'ap-dot'));
  nodes=[];
  for(i=0;i<cur.arrows.length;i++){nodes.push(null);if(cur.alive[i])addArrow(s,i)}
  elBoard.appendChild(s);cur.svg=s;
}
function addArrow(s,i){
  var a=cur.arrows[i],r=a[0],c=a[1],d=a[2],L=a[3],dx=[0,1,0,-1][d],dy=[-1,0,1,0][d],px=-dy,py=dx;
  var hx=(c+.5)*S,hy=(r+.5)*S;
  var g=svg('g',{tabindex:0,role:'button','aria-label':tr('arrow',{d:tr('dir'+d),l:L})},'ap-ar ap-a'+(i%NCOL));
  g.style.setProperty('--kx',dx);g.style.setProperty('--ky',dy);
  var cs=cellsOf(a),r0=1e9,r1=-1,c0=1e9,c1=-1,k;
  for(k=0;k<cs.length;k++){r0=Math.min(r0,cs[k][0]);r1=Math.max(r1,cs[k][0]);c0=Math.min(c0,cs[k][1]);c1=Math.max(c1,cs[k][1])}
  g.appendChild(svg('rect',{x:c0*S,y:r0*S,width:(c1-c0+1)*S,height:(r1-r0+1)*S,rx:9},'ap-hr'));
  var bx=hx-dx*.06*S,by=hy-dy*.06*S;
  g.appendChild(svg('line',{x1:hx-dx*(L-1)*S-dx*.3*S,y1:hy-dy*(L-1)*S-dy*.3*S,x2:bx,y2:by,'stroke-width':.24*S},'ap-sh'));
  g.appendChild(svg('polygon',{points:(hx+dx*.44*S)+','+(hy+dy*.44*S)+' '+(bx+px*.34*S)+','+(by+py*.34*S)+' '+(bx-px*.34*S)+','+(by-py*.34*S),'stroke-width':.06*S},'ap-hd'));
  g.addEventListener('click',function(){tap(i)});
  g.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();tap(i)}});
  s.appendChild(g);nodes[i]=g;
}

function tap(i){
  if(cur.done||!cur.alive[i])return;
  var b=blocker(i,occupancy());
  startTimer();
  if(b>=0){
    cur.err++;stats();keep();
    var g=nodes[i];
    if(g&&!calm){
      g.classList.remove('ap-shake');void g.getBoundingClientRect();g.classList.add('ap-shake','ap-bad');
      setTimeout(function(){g.classList.remove('ap-shake','ap-bad')},SHAKE_MS+80);
    }else if(g){g.classList.add('ap-bad');setTimeout(function(){g.classList.remove('ap-bad')},350)}
    var h=nodes[b];
    if(h){h.classList.add('ap-blk');setTimeout(function(){h.classList.remove('ap-blk')},650)}
    return;
  }
  cur.alive[i]=false;cur.rem.push(i);
  var a=cur.arrows[i],n=cur.n,dist=0,r=a[0]+DR[a[2]],c=a[1]+DC[a[2]];
  while(r>=0&&r<n&&c>=0&&c<n){dist++;r+=DR[a[2]];c+=DC[a[2]]}
  slideOut(i,dist+a[3]);
  stats();bUndo.disabled=false;
  if(leftCount()===0)win();else keep();
}
function slideOut(i,cells){
  var g=nodes[i];nodes[i]=null;
  if(!g)return;
  g.setAttribute('tabindex','-1');g.style.pointerEvents='none';
  if(calm){if(g.parentNode)g.parentNode.removeChild(g);return}
  var a=cur.arrows[i];
  g.style.transition='transform '+EXIT_MS+'ms ease-in,opacity '+EXIT_MS+'ms ease-in';
  void g.getBoundingClientRect();
  g.style.transform='translate('+[0,1,0,-1][a[2]]*cells*S+'px,'+[-1,0,1,0][a[2]]*cells*S+'px)';
  g.style.opacity='0';
  setTimeout(function(){if(g.parentNode)g.parentNode.removeChild(g)},EXIT_MS+30);
}
function undo(){
  if(cur.done||!cur.rem.length)return;
  var i=cur.rem.pop();cur.alive[i]=true;
  build();stats();bUndo.disabled=!cur.rem.length;keep();
}
function reset(){
  if(!cur.rem.length&&!cur.err&&!cur.done)return;
  if(!window.confirm(tr('confirm')))return;
  var i;cur.alive=[];for(i=0;i<cur.arrows.length;i++)cur.alive.push(true);
  cur.rem=[];cur.err=0;cur.t=0;cur.done=false;stopTimer();elTime.textContent=fmt(0);
  elBoard.classList.remove('won');elWin.hidden=true;elWin.innerHTML='';
  build();stats();bUndo.disabled=true;keep();lists();
}
function keep(){store.p[cur.key]={r:cur.rem.slice(),e:cur.err,t:cur.t,d:cur.done?1:0};persist()}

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
  var n=cur.n;
  elBoard.classList.add('won');bUndo.disabled=true;
  elWin.innerHTML='';
  elWin.appendChild(el('p','ng-wk',tr('solved')));
  elWin.appendChild(el('h3',null,tr('winTitle')));
  var info=tr('time',{t:fmt(cur.t)})+' · '+tr('errN',{e:cur.err}),st=streak();
  if(cur.kind==='d'&&st>1)info+=' · '+tr('streak',{n:st});
  elWin.appendChild(el('p','ng-info',info));
  var perfetto=cur.err===0;
  elWin.appendChild(el('p','ng-par'+(perfetto?' hit':''),perfetto?tr('perfect'):tr('missed',{e:cur.err})));
  var row=el('div','cta mid');
  var share=el('button','btn',tr('share'));share.type='button';
  share.addEventListener('click',function(){
    var txt=tr(cur.kind==='d'?'shareTxt':'shareWarm',{n:cur.ref+1,s:n+'×'+n,e:cur.err,t:fmt(cur.t)})+' '+location.origin+location.pathname;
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
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
});
var rz;addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(!cur)return;build();if(cur.done)reveal(false)},180)});
addEventListener('pagehide',function(){if(cur&&!cur.done)keep()});

/* avvio: #d12 = puzzle numero 13, #w0 = primo riscaldamento, altrimenti il puzzle di oggi */
var m=/^#([dw])(\d+)$/.exec(location.hash),kind='d',ref=today;
if(m){var v=+m[2];if(m[1]==='w'&&v<D.warm.length){kind='w';ref=v}else if(m[1]==='d'&&v<=today&&v>=today-ARCHIVE&&v>=0)ref=v}
open(kind,ref);root.classList.add('ready');
})();
