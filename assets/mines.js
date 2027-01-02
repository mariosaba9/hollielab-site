/* Mines (02/01/2027): gioco nel browser con monete finte. Testi nella lingua della pagina, progressi in localStorage. */
(()=>{'use strict';
const L={it:{manual:'Manuale',auto:'Auto',bet:'Puntata',mines:'Mine',rounds:'Numero di partite',random:'Scegli una casella a caso',mult:'Moltiplicatore',balance:'Saldo',missions:'Missioni di oggi',records:'I tuoi record',
 foot:'Gioco d\'azzardo simulato per un pubblico adulto, solo per divertimento: le monete sono finte, non si comprano e non si convertono in denaro o premi. Mine estratte a caso a ogni partita.',
 play:'Gioca',cash:'Incassa',pick:'Scopri una casella',start:'Avvia Auto',stop:'Ferma',refill:'Ricarica gratis: 100 monete',hMan:'Ogni gemma alza il moltiplicatore. Incassa prima di trovare una mina.',hAuto:'Tocca le caselle da giocare a ogni partita, poi avvia. In Auto non valgono missioni, livelli e record.',
 next:'Prossima gemma: ',lvl:'Livello ',best:'Moltiplicatore migliore',big:'Vincita più alta',str:'Serie in corso',bstr:'Serie più lunga',day:'Giorni di fila',lu:'Livello {0}! +{1} monete',sk:' Nuova gemma sbloccata.',md:'Missione completata! +50 monete',all:'Tutte le missioni completate! +150 monete',daily:'Bentornato! Giorno {0} di fila: +{1} monete',left:'nuove tra {0} h',
 halfA:'Dimezza la puntata',dblA:'Raddoppia la puntata',tile:'Casella ',gem:'gemma',mine:'mina',sOn:'Suoni attivi',sOff:'Suoni spenti',skin:'Gemma ',lock:'Liv. ',
 m:{gems:'Trova 25 gemme',cash3:'Incassa a 3× o più',streak3:'Vinci 3 partite di fila',mines5:'Vinci con almeno 5 mine',play10:'Gioca 10 partite',six:'Trova 6 gemme in una partita'}},
en:{manual:'Manual',auto:'Auto',bet:'Bet Amount',mines:'Mines',rounds:'Number of rounds',random:'Pick a random tile',mult:'Multiplier',balance:'Balance',missions:"Today's missions",records:'Your records',
 foot:'Simulated gambling for an adult audience, just for fun: coins are not real, cannot be bought, and cannot be exchanged for money or prizes. Mines are drawn at random every round.',
 play:'Bet',cash:'Cash out',pick:'Reveal a tile',start:'Start Auto',stop:'Stop',refill:'Free refill: 100 coins',hMan:'Every gem raises the multiplier. Cash out before you hit a mine.',hAuto:'Tap the tiles to play every round, then start. Auto does not count for missions, levels or records.',
 next:'Next gem: ',lvl:'Level ',best:'Best multiplier',big:'Biggest win',str:'Current streak',bstr:'Longest streak',day:'Days in a row',lu:'Level {0}! +{1} coins',sk:' New gem unlocked.',md:'Mission complete! +50 coins',all:'All missions complete! +150 coins',daily:'Welcome back! Day {0} in a row: +{1} coins',left:'new in {0} h',
 halfA:'Halve the bet',dblA:'Double the bet',tile:'Tile ',gem:'gem',mine:'mine',sOn:'Sound on',sOff:'Sound off',skin:'Gem ',lock:'Lv. ',
 m:{gems:'Find 25 gems',cash3:'Cash out at 3× or more',streak3:'Win 3 rounds in a row',mines5:'Win with at least 5 mines',play10:'Play 10 rounds',six:'Find 6 gems in one round'}}};
const GOAL={gems:25,cash3:1,streak3:3,mines5:1,play10:10,six:6},SKL=[1,3,6,10,15],KEY='hl_mines_v1';
const R=document.getElementById('mn'),$=i=>document.getElementById('mn-'+i),LG=document.documentElement.lang==='it'?'it':'en';
const GEM='<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="var(--gem)" d="M10 5h20l8 11-18 20L2 16z"/><path fill="var(--gem2)" d="M10 5 2 16h10l4-11zM24 5l4 11h10L30 5z"/><path fill="var(--gem3)" d="m12 16 8 20L2 16zM28 16h10L20 36z" opacity=".75"/><path fill="#fff" opacity=".35" d="M16 5h8l4 11H12z"/></svg>';
const MINE='<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#ff3b4e" stroke-width="4" stroke-linecap="round"><path d="M20 3v34M3 20h34M8 8l24 24M32 8 8 32"/></g><circle cx="20" cy="20" r="12" fill="#ff3b4e"/><circle cx="20" cy="20" r="7.5" fill="#8f1323"/><circle cx="16" cy="15.5" r="2.6" fill="#fff"/></svg>';
const dayOf=(d=new Date())=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
const fresh={bal:10000,bet:1000,mines:3,xp:0,lv:1,skin:0,best:0,big:0,str:0,bstr:0,day:'',days:0,mis:[],all:false,mute:false,hist:[],round:null};
let S={...fresh};try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
let mode='man',sel=new Set(),auto=null,popT,toastT,toasts=[];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const T=k=>L[LG][k],fill=(s,...a)=>s.replace(/\{(\d)\}/g,(_,i)=>a[i]);
const loc=()=>LG==='it'?'it-IT':'en-US';
const money=c=>c>=1e9?new Intl.NumberFormat(loc(),{notation:'compact',maximumFractionDigits:2}).format(c/100):(c/100).toLocaleString(loc(),{minimumFractionDigits:2,maximumFractionDigits:2});
const mx=v=>(v>=1e4?new Intl.NumberFormat(loc(),{notation:'compact',maximumFractionDigits:1}).format(v):v.toLocaleString(loc(),{minimumFractionDigits:2,maximumFractionDigits:2}))+'×';
// Probabilita' reale di trovare k gemme con m mine, meno l'1%.
const mult=(m,k)=>{if(!k)return 1;let r=.99;for(let i=0;i<k;i++)r*=(25-i)/(25-m-i);return r};
const rand=n=>{const a=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do crypto.getRandomValues(a);while(a[0]>=lim);return a[0]%n};
const draw=m=>{const a=[...Array(25).keys()];for(let i=0;i<m;i++){const j=i+rand(25-i);[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,m)};
// Suoni sintetizzati: nessun file esterno.
let AC;const tone=(f,d=.12,type='sine',v=.12,w=0,to)=>{if(S.mute)return;try{AC=AC||new (window.AudioContext||webkitAudioContext)();if(AC.state==='suspended')AC.resume();const t=AC.currentTime+w,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d)}catch(e){}};
const SC=[0,2,4,7,9],note=k=>523*2**((SC[k%5]+12*Math.min(2,Math.floor(k/5)))/12);
const sGem=k=>{tone(note(k-1),.22,'triangle',.16);tone(note(k-1)*2,.3,'sine',.06,.04)};
const sWin=()=>[0,2,4,5].forEach((n,i)=>tone(note(n),.28,'triangle',.14,i*.08));
const sBoom=()=>{tone(190,.5,'sawtooth',.16,0,35);tone(90,.6,'square',.09,0,28)};
const toast=m=>{toasts.push(m);if(!toastT)nextToast()};
const nextToast=()=>{const m=toasts.shift(),e=$('toast');if(!m){e.hidden=true;toastT=0;return}e.hidden=true;void e.offsetWidth;e.textContent=m;e.hidden=false;toastT=setTimeout(nextToast,2400)};
// Ogni giorno: 3 missioni nuove e bonus di presenza.
const newDay=()=>{const d=dayOf();if(S.day===d)return;const y=new Date();y.setDate(y.getDate()-1);const first=!S.day;S.days=S.day===dayOf(y)?S.days+1:1;S.day=d;
 const k=Object.keys(GOAL);S.mis=[];while(S.mis.length<3)S.mis.push({id:k.splice(rand(k.length),1)[0],n:0,ok:false});S.all=false;
 if(!first){const b=100+25*(Math.min(S.days,7)-1);S.bal+=b*100;toast(fill(T('daily'),S.days,b))}save()};
const mission=(id,n,set)=>{const m=S.mis.find(x=>x.id===id);if(!m||m.ok)return;m.n=Math.min(GOAL[id],set?Math.max(m.n,n):m.n+n);if(m.n>=GOAL[id]){m.ok=true;S.bal+=5000;toast(T('md'));addXp(40);if(!S.all&&S.mis.every(x=>x.ok)){S.all=true;S.bal+=15000;toast(T('all'))}}};
const need=l=>60+40*(l-1);
const addXp=n=>{S.xp+=n;while(S.xp>=need(S.lv)){S.xp-=need(S.lv);S.lv++;S.bal+=2500*S.lv;let t=fill(T('lu'),S.lv,25*S.lv);if(SKL.includes(S.lv)){S.skin=SKL.indexOf(S.lv);t+=T('sk')}toast(t);sWin()}};
// Griglia
const cells=[...Array(25)].map((_,i)=>{const b=document.createElement('button');b.type='button';b.className='mn-t';b.onclick=()=>tap(i);$('grid').append(b);return b});
const paint=(i,kind,cls='')=>{cells[i].className='mn-t mn-'+kind+(cls?' mn-'+cls:'');cells[i].innerHTML=kind==='gem'?GEM:MINE;cells[i].setAttribute('aria-label',T('tile')+(i+1)+': '+T(kind))};
const clear=()=>{$('pop').hidden=true;cells.forEach((c,i)=>{c.className='mn-t'+(mode==='auto'&&sel.has(i)?' mn-sel':'');c.innerHTML='';c.setAttribute('aria-label',T('tile')+(i+1))})};
const showAll=(r,hit)=>{for(let i=0;i<25;i++)if(!r.open.includes(i)&&i!==hit)paint(i,r.mines.includes(i)?'mine':'gem','dim')};
const readBet=()=>{let t=$('bet').value.trim();if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');const v=Math.round(parseFloat(t)*100);setBet(Number.isFinite(v)?v:S.bet)};
const setBet=v=>{S.bet=Math.max(100,Math.min(v,Math.max(100,Math.floor(S.bal))));$('bet').value=(S.bet/100).toLocaleString(loc(),{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});save()};
const begin=()=>{newDay();readBet();if(S.bal<S.bet)return false;S.bal-=S.bet;S.round={bet:S.bet,m:S.mines,mines:draw(S.mines),open:[]};clear();save();return true};
const finish=(win,hit,isAuto)=>{const r=S.round,k=r.open.length,mu=mult(r.m,k),pay=win?Math.round(r.bet*mu):0;S.bal+=pay;S.round=null;showAll(r,hit);
 S.hist.unshift(win?mu:0);S.hist.length=Math.min(8,S.hist.length);
 if(win){sWin();const p=$('pop');p.innerHTML='<b></b><span><i class="mn-coin"></i></span>';p.firstChild.textContent=mx(mu);p.lastChild.append('+'+money(pay));p.hidden=false;clearTimeout(popT);popT=setTimeout(()=>{p.hidden=true;ui()},1600)}
 else{sBoom();if(navigator.vibrate&&!S.mute)navigator.vibrate(120);const g=$('grid');g.classList.remove('mn-shake');void g.offsetWidth;g.classList.add('mn-shake')}
 if(!isAuto){mission('play10',1);
  if(win){S.str++;S.bstr=Math.max(S.bstr,S.str);S.best=Math.max(S.best,mu);S.big=Math.max(S.big,pay);if(mu>=3)mission('cash3',1);if(r.m>=5)mission('mines5',1);addXp(5+Math.round(k*(2+r.m/2)))}
  else{S.str=0;addXp(2)}
  const sm=S.mis.find(x=>x.id==='streak3');if(sm&&!sm.ok){sm.n=0;mission('streak3',Math.min(3,S.str),true)}}
 if(S.bet>S.bal)setBet(S.bal);save();return{mu,win}};
const open=(i,isAuto)=>{const r=S.round;if(r.mines.includes(i)){paint(i,'mine','hit');finish(false,i,isAuto);return false}
 r.open.push(i);paint(i,'gem');sGem(r.open.length);if(!isAuto){mission('gems',1);mission('six',r.open.length,true)}save();
 if(r.open.length===25-r.m){finish(true,-1,isAuto);return false}return true};
const tap=i=>{if(mode==='auto'){if(auto)return;if(sel.has(i))sel.delete(i);else if(sel.size<25-S.mines)sel.add(i);clear();tone(440,.06,'sine',.08);ui();return}
 if(!S.round||S.round.open.includes(i))return;open(i);ui()};
// Auto
const stopAuto=()=>{clearTimeout(auto?.t);auto=null;clear();ui()};
const stepAuto=()=>{if(!auto)return;if(auto.stop||auto.left<=0||S.bal<S.bet||!begin())return stopAuto();auto.left--;
 let alive=true;for(const i of auto.pick){alive=open(i,true);if(!alive)break}if(alive)finish(true,-1,true);ui();auto.t=setTimeout(stepAuto,1300)};
$('go').onclick=()=>{
 if(mode==='auto'){if(auto){auto.stop=true;stopAuto();return}if(S.bal<100)return refill();readBet();auto={left:+$('rounds').value,pick:[...sel]};stepAuto();return}
 if(S.round){if(S.round.open.length)finish(true,-1)}else if(S.bal<100)return refill();else if(begin())tone(330,.1,'triangle',.1);ui()};
const refill=()=>{S.bal=Math.max(S.bal,10000);setBet(1000);clear();ui();sWin()};
$('rnd').onclick=()=>{const c=[...Array(25).keys()].filter(i=>!S.round.open.includes(i));tap(c[rand(c.length)])};
$('bet').onchange=()=>{readBet();ui()};$('half').onclick=()=>{readBet();setBet(Math.floor(S.bet/2));ui()};$('dbl').onclick=()=>{readBet();setBet(S.bet*2);ui()};
$('mines').onchange=()=>{S.mines=+$('mines').value;while(sel.size>25-S.mines)sel.delete([...sel].pop());save();clear();ui()};
$('man').onclick=()=>{mode='man';clear();ui()};$('aut').onclick=()=>{mode='auto';clear();ui()};
$('snd').onclick=()=>{S.mute=!S.mute;save();ui();tone(660)};
for(let i=1;i<25;i++)$('mines').add(new Option(i,i));
const text=()=>{R.querySelectorAll('[data-t]').forEach(e=>e.textContent=T(e.dataset.t));R.querySelectorAll('[data-a]').forEach(e=>e.setAttribute('aria-label',T(e.dataset.a)))};
const ui=()=>{const r=S.round,k=r?r.open.length:0,a=mode==='auto',busy=!!r||!!auto,mu=r?mult(r.m,k):1,poor=!busy&&S.bal<100;
 R.dataset.skin=S.skin;$('bal').textContent=money(S.bal);
 const last=!r&&!$('pop').hidden?S.hist[0]:0;$('mul').textContent=mx(last||mu);$('mul').classList.toggle('mn-hot',k>0||last>0);
 $('next').textContent=!a&&r&&k<25-r.m?T('next')+mx(mult(r.m,k+1)):'';
 $('won').textContent=money(r&&k?Math.round(r.bet*mu):0);
 $('man').setAttribute('aria-pressed',!a);$('aut').setAttribute('aria-pressed',a);$('man').disabled=$('aut').disabled=busy;
 ['bet','half','dbl','mines','rounds'].forEach(i=>$(i).disabled=busy);$('mines').value=S.mines;$('roundsBox').hidden=!a;
 const g=$('go');g.disabled=(!a&&r&&!k)||(a&&!auto&&!sel.size&&!poor);
 g.textContent=poor?T('refill'):a?(auto?T('stop')+' ('+auto.left+')':T('start')):r?(k?T('cash')+' '+money(Math.round(r.bet*mu)):T('pick')):T('play');
 $('rnd').hidden=a;$('rnd').disabled=!r;$('hint').textContent=T(a?'hAuto':'hMan');
 cells.forEach((c,i)=>c.disabled=a?!!auto:!r||r.open.includes(i));
 $('hist').innerHTML='';S.hist.forEach(v=>{const s=document.createElement('span');s.textContent=mx(v);if(v)s.className='mn-w';$('hist').append(s)});
 $('lvl').textContent=T('lvl')+S.lv;$('xp').textContent=S.xp+' / '+need(S.lv)+' XP';$('xpb').style.width=100*S.xp/need(S.lv)+'%';
 $('skins').innerHTML='';SKL.forEach((l,i)=>{const b=document.createElement('button'),o=S.lv>=l;b.type='button';b.innerHTML=GEM;b.disabled=!o;b.setAttribute('aria-pressed',S.skin===i);b.setAttribute('aria-label',T('skin')+(i+1)+(o?'':', '+T('lock')+l));
  const c=[['#00e701','#7dff7e','#00a301'],['#2ba8ff','#93d6ff','#0b6fc2'],['#ff4d7d','#ffb0c6','#c31849'],['#ffc62b','#ffe99a','#c98a00'],['#b06bff','#8dfbff','#ff5cc8']][i];['--gem','--gem2','--gem3'].forEach((p,j)=>b.style.setProperty(p,c[j]));
  if(!o){const e=document.createElement('em');e.textContent=T('lock')+l;b.append(e)}b.onclick=()=>{S.skin=i;save();ui()};$('skins').append(b)});
 $('reset').textContent=fill(T('left'),24-new Date().getHours());
 $('mis').innerHTML='';S.mis.forEach(m=>{const li=document.createElement('li');li.innerHTML='<div><span></span><b></b></div><div class="mn-pb"><i></i></div>';const[x,y]=li.firstChild.children;x.textContent=L[LG].m[m.id];y.textContent=m.ok?'✓ +50':m.n+' / '+GOAL[m.id];if(m.ok)y.className='mn-ok';li.querySelector('i').style.width=100*m.n/GOAL[m.id]+'%';$('mis').append(li)});
 $('rec').innerHTML='';[['best',S.best?mx(S.best):'–'],['big',S.big?money(S.big):'–'],['str',S.str],['bstr',S.bstr],['day',S.days]].forEach(([n,v])=>{const d=document.createElement('dt'),e=document.createElement('dd');d.textContent=T(n);e.textContent=v;$('rec').append(d,e)});
 $('snd').textContent=S.mute?'🔇':'🔊';$('snd').setAttribute('aria-label',T(S.mute?'sOff':'sOn'))};
text();newDay();setBet(S.bet);clear();if(S.round)S.round.open.forEach(i=>paint(i,'gem'));ui();
})();
