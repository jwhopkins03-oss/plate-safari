// code, name, latitude, longitude (approximate state centres)
const STATES=`AL Alabama 32.8 -86.8|AK Alaska 64 -152|AZ Arizona 34.3 -111.7|AR Arkansas 34.9 -92.4|CA California 37.2 -119.5|CO Colorado 39 -105.5|CT Connecticut 41.6 -72.7|DE Delaware 39 -75.5|FL Florida 28.6 -82.4|GA Georgia 32.6 -83.4|HI Hawaii 20.3 -156.4|ID Idaho 44.4 -114.6|IL Illinois 40 -89.2|IN Indiana 39.9 -86.3|IA Iowa 42 -93.5|KS Kansas 38.5 -98.4|KY Kentucky 37.5 -85.3|LA Louisiana 31 -92|ME Maine 45.4 -69.2|MD Maryland 39 -76.8|MA Massachusetts 42.3 -71.8|MI Michigan 44.3 -85.4|MN Minnesota 46.3 -94.3|MS Mississippi 32.7 -89.7|MO Missouri 38.4 -92.5|MT Montana 47 -109.6|NE Nebraska 41.5 -99.8|NV Nevada 39.3 -116.6|NH New_Hampshire 43.7 -71.6|NJ New_Jersey 40.2 -74.7|NM New_Mexico 34.4 -106.1|NY New_York 43 -75.5|NC North_Carolina 35.6 -79.4|ND North_Dakota 47.5 -100.5|OH Ohio 40.3 -82.8|OK Oklahoma 35.6 -97.5|OR Oregon 43.9 -120.6|PA Pennsylvania 40.9 -77.8|RI Rhode_Island 41.7 -71.6|SC South_Carolina 33.9 -80.9|SD South_Dakota 44.4 -100.2|TN Tennessee 35.9 -86.4|TX Texas 31.5 -99.3|UT Utah 39.3 -111.7|VT Vermont 44.1 -72.7|VA Virginia 37.5 -78.9|WA Washington 47.4 -120.5|WV West_Virginia 38.6 -80.6|WI Wisconsin 44.6 -90|WY Wyoming 43 -107.6`
.split('|').map(s=>{const[c,n,a,o]=s.split(' ');return{c,n:n.replace('_',' '),a:+a,o:+o}});
const BY=Object.fromEntries(STATES.map(s=>[s.c,s]));
const TIERS=[['Common',10],['Uncommon',25],['Rare',50],['Epic',100],['Legendary',300]];
const FACES=['🦊','🐻','🐸','🦄','🐙','🦖','🐼','🐯'];
const RANKS=[[0,'Backseat Rookie'],[150,'Map Reader'],[500,'Exit Spotter'],[1000,'Road Warrior'],[2000,'Highway Hero'],[3500,'Legend of the Interstate']];
const COMBO_MS=3*60*1000;
const has=(t,l)=>l.split(' ').every(c=>t.found[c]);
const count=t=>Object.keys(t.found).length;
const BADGES=[
['🥇','First catch','Spot any plate',t=>count(t)>=1],
['🔥','On a roll','Reach a 3x combo',t=>Object.values(t.found).some(f=>f.mult>=3)],
['🌊','Coast to coast','California and New York',t=>has(t,'CA NY')],
['✳️','Four Corners','Arizona, Colorado, New Mexico, Utah',t=>has(t,'AZ CO NM UT')],
['🦞','New England sweep','All six New England states',t=>has(t,'CT MA ME NH RI VT')],
['🛶','River run','Every state on the Mississippi',t=>has(t,'MN WI IA IL MO KY TN AR MS LA')],
['🌺','Aloha','Spot Hawaii',t=>!!t.found.HI],
['❄️','Last frontier','Spot Alaska',t=>!!t.found.AK],
['⭐','Halfway there','25 states',t=>count(t)>=25],
['👑','All fifty','The whole map',t=>count(t)>=50]];

let db={trip:null,past:[],sound:true};
// every change is saved twice: localStorage, plus an IndexedDB backup
function backup(value){return new Promise(done=>{setTimeout(done,1500);try{const open=indexedDB.open('plateSafari',1);
open.onupgradeneeded=()=>open.result.createObjectStore('s');open.onerror=()=>done();
open.onsuccess=()=>{const tx=open.result.transaction('s',value===undefined?'readonly':'readwrite'),store=tx.objectStore('s');
const req=value===undefined?store.get('db'):store.put(value,'db');tx.oncomplete=()=>{open.result.close();done(req.result)};tx.onabort=()=>done()}}catch(e){done()}})}
let local=null;
try{local=JSON.parse(localStorage.getItem('plateSafari'))}catch(e){}
Object.assign(db,local);
let report='';
let stored=true;
// third copy: the tab's address, which the browser restores even if site data is gone
let pending=null;
function fromAddress(){try{const t=location.hash.startsWith('#g=')&&JSON.parse(decodeURIComponent(location.hash.slice(3)));
return t&&t.found&&BY[t.home]&&Array.isArray(t.players)&&t.players.length?t:null}catch(e){return null}}
function toAddress(){if(pending||window.top!==window)return;
try{history.replaceState(null,'',db.trip?'#g='+encodeURIComponent(JSON.stringify(db.trip)):location.pathname+location.search)}catch(e){}}
const save=()=>{toAddress();const json=JSON.stringify(db);try{localStorage.setItem('plateSafari',json);stored=true}catch(e){stored=false}backup(json)};
navigator.storage?.persist?.().catch(()=>{});
let tab='plates',query='',missingOnly=false,endArmed=false;
const freshSetup={home:'OH',players:[{name:'',face:'🦊'},{name:'',face:'🐻'}]};
let setup;

const $=s=>document.querySelector(s);
function el(tag,props,...kids){const e=tag==='path'||tag==='svg'?document.createElementNS('http://www.w3.org/2000/svg',tag):document.createElement(tag);
for(const[k,v]of Object.entries(props||{})){if(k.startsWith('on'))e[k]=v;else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}
e.append(...kids.flat().filter(k=>k!==false&&k!=null));return e}

function tier(code,home){if(code===home)return 0;if(code==='HI'||code==='AK')return 4;
const a=BY[code],b=BY[home],r=Math.PI/180;
const h=Math.sin((a.a-b.a)*r/2)**2+Math.cos(a.a*r)*Math.cos(b.a*r)*Math.sin((a.o-b.o)*r/2)**2;
const km=12742*Math.asin(Math.sqrt(h));return km<600?0:km<1300?1:km<2300?2:3}
const total=t=>Object.values(t.found).reduce((n,f)=>n+f.pts,0);
const scores=t=>t.players.map((p,i)=>{const m=Object.values(t.found).filter(f=>f.by===i);return{...p,i,n:m.length,pts:m.reduce((n,f)=>n+f.pts,0)}});
const rank=p=>[...RANKS].reverse().find(r=>p>=r[0])[1];

/* sound and confetti */
let ac;
function beep(notes){if(!db.sound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();
notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.09;o.type='square';o.frequency.value=f;
g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.2)})}catch(e){}}
function confetti(n){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const c=$('#fx'),x=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;
const bits=Array.from({length:n},()=>({x:c.width/2,y:c.height*.4,u:(Math.random()-.5)*14,v:-Math.random()*13-2,col:['#ffc83d','#ff6b4a','#4cc38a','#3da5ff','#b57bff'][Math.random()*5|0]}));
let k=0;(function step(){x.clearRect(0,0,c.width,c.height);if(++k>90)return;for(const b of bits){b.x+=b.u;b.y+=b.v;b.v+=.45;x.fillStyle=b.col;x.fillRect(b.x,b.y,8,12)}requestAnimationFrame(step)})()}
function toast(msg){const t=el('div',{class:'toast'},msg);$('#toasts').append(t,el('br'));setTimeout(()=>{t.nextSibling.remove();t.remove()},2600)}

/* actions */
const close=()=>{$('#sheet').hidden=true};
function sheet(cls,...kids){const s=$('#sheet');s.replaceChildren(el('div',{class:'card '+cls,role:'dialog','aria-modal':true},...kids));s.hidden=false}
const plateBig=(code,extra)=>el('div',{class:'plate got '+extra},el('b',{},code),el('small',{},BY[code].n));
function tap(code){const t=db.trip,f=t.found[code],r=tier(code,t.home);
if(f){sheet('r'+r,plateBig(code,'r'+r),el('p',{},`${t.players[f.by].face} ${t.players[f.by].name} spotted it for ${f.pts} points.`),
el('div',{class:'pick'},el('button',{class:'plain',onclick:close},'Keep it'),el('button',{class:'plain',onclick:()=>{delete t.found[code];save();close();render()}},'Undo this catch')));return}
if(t.players.length===1)return claim(code,0);
sheet('r'+r,el('h3',{},'Who spotted '+BY[code].n+'?'),el('div',{class:'pick'},t.players.map((p,i)=>el('button',{class:'plain',onclick:()=>claim(code,i)},p.face+' '+p.name))),el('button',{class:'plain',onclick:close},'Cancel'))}
function claim(code,by){const t=db.trip,r=tier(code,t.home),now=Date.now(),before=BADGES.filter(b=>b[3](t)),oldRank=rank(total(t));
const last=Object.values(t.found).sort((a,b)=>b.at-a.at)[0];
const mult=last&&now-last.at<COMBO_MS?Math.min(last.mult+1,5):1;
const pts=TIERS[r][1]*mult;t.found[code]={by,at:now,pts,mult};save();render();
sheet('r'+r,el('div',{class:'tier'},TIERS[r][0]+'!'),plateBig(code,'r'+r),el('div',{class:'score'},'+'+pts),
mult>1&&el('p',{},`🔥 ${mult}x combo. Next catch within 3 minutes keeps it going.`),
el('p',{},`${t.players[by].face} ${t.players[by].name}`),el('button',{class:'big',onclick:close},count(t)>=50?'You did it!':'Keep driving'));
beep([523,659,784,1047,1319].slice(0,r+2));confetti(30+r*45);
for(const b of BADGES)if(!before.includes(b)&&b[3](t))toast(`${b[0]} Badge: ${b[1]}`);
if(rank(total(t))!==oldRank)toast('Rank up: '+rank(total(t)))}

/* screens */
// shown in a phone browser, hidden once opened from the Home Screen
const LINK='https://jwhopkins03-oss.github.io/plate-safari/';
function installHint(){const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua);
if(window.top!==window||navigator.standalone||matchMedia('(display-mode:standalone)').matches||!(ios||/Android/.test(ua)))return false;
// browsers built into other apps cannot install, and may not keep the game
if(/FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\/|GSA\/|; wv\)/.test(ua)||(ios&&!/Safari\//.test(ua)))return el('div',{class:'box warn'},
el('b',{},`First, open this in ${ios?'Safari':'Chrome'}`),el('p',{},`You're inside another app's browser. It can't add the game to your Home Screen and may lose your progress. Copy the link, open ${ios?'Safari':'Chrome'} and paste it there.`),
el('button',{class:'plain',onclick:()=>{const no=()=>toast('Press and hold the link below to copy it');navigator.clipboard?navigator.clipboard.writeText(LINK).then(()=>toast('Link copied'),no):no()}},'Copy link'),el('p',{class:'link'},LINK));
return el('div',{class:'box'},el('b',{},'Before you start: add it to your Home Screen'),
el('ol',{},(ios?['Tap the Share button (a square with an arrow). If you don\'t see it, tap ••• next to the web address, then Share.','Scroll down and tap Add to Home Screen. You may need to tap View More first.','Tap Add, then play from the new icon.']
:['Tap the ⋮ menu.','Tap Add to Home screen.','Play from the new icon.']).map(t=>el('li',{},t))),
el('p',{},'A game started here in the browser may not show up in the icon, so switch before you play.'))}
function setupScreen(){const P=setup.players;
return[el('div',{class:'sky'},el('span',{class:'car'},'🚗')),el('h1',{},'Plate Safari'),
pending&&el('div',{class:'box'},el('b',{},`Your game is still here: ${count(pending)} of 50 states`),
el('button',{class:'big',onclick:()=>{db.trip=pending;pending=null;tab='plates';save();render()}},'Resume game')),
installHint(),
!stored&&el('div',{class:'box warn'},'This browser is not saving games. Turn off Private Browsing, or open the link in Safari or Chrome.'),
el('div',{class:'box'},el('label',{for:'home'},'Home state'),el('select',{id:'home',onchange:e=>{setup.home=e.target.value;save()}},STATES.map(s=>el('option',{value:s.c,selected:s.c===setup.home},s.n)))),
el('div',{class:'box'},el('label',{},"Who's in the car?"),P.map((p,i)=>el('div',{class:'row'},
el('button',{class:'face','aria-label':'Change animal',onclick:()=>{p.face=FACES[(FACES.indexOf(p.face)+1)%FACES.length];render()}},p.face),
el('input',{id:'p'+i,value:p.name,maxlength:14,placeholder:'Player '+(i+1),'aria-label':'Name of player '+(i+1),oninput:e=>{p.name=e.target.value;save()}}),
P.length>1&&el('button',{class:'plain','aria-label':'Remove player',onclick:()=>{P.splice(i,1);render()}},'✕'))),
P.length<6&&el('div',{class:'row'},el('button',{class:'plain',onclick:()=>{P.push({name:'',face:FACES[P.length]});render()}},'Add player'))),
el('button',{class:'big',onclick:()=>{pending=null;db.trip={home:setup.home,started:Date.now(),found:{},players:P.map((p,i)=>({face:p.face,name:p.name.trim()||'Player '+(i+1)}))};tab='plates';save();beep([392,523,659]);render()}},'Start the trip'),
el('p',{class:'note'},report),
el('p',{class:'note'},'No account needed. Your game stays on this phone.'),
db.past.length>0&&el('h2',{},'Trophy shelf'),db.past.map(p=>el('div',{class:'box'},`${p.date}: ${p.states} states, ${p.pts} points. 🏆 ${p.winner}`))]}

function dash(t){const s=scores(t),best=Math.max(...s.map(p=>p.pts)),n=count(t);
return[el('div',{class:'dash'},el('div',{class:'top'},el('div',{class:'score'},String(total(t))),el('b',{},rank(total(t)))),
el('div',{class:'top'},el('b',{},`${n} of 50 states`),el('small',{},stored?'✓ Saved':'⚠ Not saving')),el('div',{class:'road',role:'progressbar','aria-valuenow':n,'aria-valuemax':50},el('span',{style:`left:${6+n/50*88}%`},'🚗'))),
el('div',{class:'chips'},s.map(p=>el('div',{class:'chip'+(best&&p.pts===best&&s.length>1?' lead':'')},`${p.face} ${p.name} ${p.pts}`)))]}
const key=()=>el('div',{class:'key'},TIERS.map((t,i)=>el('span',{class:'r'+i},`${t[0]} ${t[1]}`)));

function grid(t){return STATES.filter(s=>(s.n.toLowerCase().startsWith(query)||s.c.toLowerCase()===query)&&!(missingOnly&&t.found[s.c])).map(s=>{const f=t.found[s.c],r=tier(s.c,t.home);
return el('button',{class:`plate r${r}${f?' got':''}`,'aria-label':`${s.n}, ${TIERS[r][0]}${f?', caught':''}`,onclick:()=>tap(s.c)},el('i'),el('b',{},s.c),el('small',{},s.n),f&&el('span',{class:'who'},t.players[f.by].face))})}
function platesTab(t){const g=el('div',{class:'grid'},grid(t));
return[el('div',{class:'filters'},el('input',{id:'q',type:'search',placeholder:'Find a state','aria-label':'Find a state',value:query,oninput:e=>{query=e.target.value.trim().toLowerCase();g.replaceChildren(...grid(t))}}),
el('button',{class:'plain','aria-pressed':missingOnly,onclick:()=>{missingOnly=!missingOnly;render()}},missingOnly?'Show all':'Hide caught')),g,key()]}
function mapTab(t){return[el('h2',{},'Your map'),el('svg',{class:'map',viewBox:'-60 0 1040 610'},STATES.map(s=>el('path',{d:MAP[s.c],class:`r${tier(s.c,t.home)}${t.found[s.c]?' got':''}${s.c===t.home?' home':''}`,onclick:()=>tap(s.c)}))),el('p',{},'Tap a state to claim it. Colors fill in by rarity. Farther from home is worth more.'),key()]}
function badgeTab(t){return[el('h2',{},'Badges'),BADGES.map(b=>el('div',{class:'box badge'+(b[3](t)?'':' locked')},el('span',{class:'ico'},b[0]),el('div',{},el('b',{},b[1]),el('div',{},b[2]))))]}
function tripTab(t){const s=scores(t).sort((a,b)=>b.pts-a.pts);
const order=[s[1],s[0],s[2]].filter(Boolean);
return[el('h2',{},'Standings'),el('div',{class:'podium'},order.map(p=>{const place=1+s.filter(o=>o.pts>p.pts).length;return el('div',{},el('div',{style:'font-size:36px'},p.face),el('b',{},p.name),el('div',{},`${p.n} states, ${p.pts}`),el('div',{class:'step',style:`height:${[0,110,80,56][place]||56}px`},String(place)))})),
s.slice(3).map(p=>el('div',{class:'box'},`${p.face} ${p.name}: ${p.pts}`)),
el('button',{class:'big',onclick:()=>shareCard(t)},'Make a trip postcard'),
el('div',{class:'pick'},el('button',{class:'plain',onclick:()=>{db.sound=!db.sound;save();render()}},db.sound?'Sound on':'Sound off'),
el('button',{class:'plain',onclick:()=>{if(!endArmed){endArmed=true;render();return}
const w=scores(t).sort((a,b)=>b.pts-a.pts)[0];if(count(t))db.past.unshift({date:new Date().toLocaleDateString(),states:count(t),pts:total(t),winner:w.name});
db.trip=null;endArmed=false;save();render()}},endArmed?'Tap again to end the trip':'End trip'))]}

function shareCard(t){const c=el('canvas',{width:1000,height:1100}),x=c.getContext('2d');
x.fillStyle='#122033';x.fillRect(0,0,1000,1100);x.textAlign='center';x.fillStyle='#ffc83d';x.font='80px Bungee, sans-serif';x.fillText('PLATE SAFARI',500,120);
x.fillStyle='#fff6e0';x.font='700 40px Overpass, sans-serif';x.fillText(`${count(t)} of 50 states · ${total(t)} points`,500,190);
x.save();x.translate(75,230);x.scale(.88,.88);const col=['#9fb3c8','#4cc38a','#3da5ff','#b57bff','#ff9f1c'];
for(const s of STATES){const p=new Path2D(MAP[s.c]);x.fillStyle=t.found[s.c]?col[tier(s.c,t.home)]:'#2b4363';x.fill(p)}x.restore();
scores(t).sort((a,b)=>b.pts-a.pts).forEach((p,i)=>{x.fillStyle=i?'#fff6e0':'#ffc83d';x.fillText(`${i?'':'🏆 '}${p.face} ${p.name}: ${p.pts}`,500,830+i*50)});
const url=c.toDataURL('image/png');
sheet('',el('h3',{},'Trip postcard'),el('img',{class:'share',src:url,alt:'Trip map and scores'}),el('p',{},'Press and hold the picture to save or share it.'),el('button',{class:'big',onclick:close},'Done'))}

function render(){save();const t=db.trip,y=scrollY,nav=$('#tabs');nav.hidden=!t;
if(!t){$('#app').replaceChildren(...[setupScreen()].flat(3).filter(Boolean));return}
const body={plates:platesTab,map:mapTab,badges:badgeTab,trip:tripTab}[tab](t);
$('#app').replaceChildren(...[dash(t),body].flat(3).filter(Boolean));
nav.replaceChildren(...[['plates','🔢','Plates'],['map','🗺️','Map'],['badges','🏅','Badges'],['trip','🏆','Standings']].map(([id,i,l])=>el('button',{'aria-current':tab===id&&'page',onclick:()=>{tab=id;endArmed=false;render();scrollTo(0,0)}},el('span',{},i),l)));
scrollTo(0,y)}
// if the main save is gone, bring back the backup before drawing anything
(async()=>{let copy=null;try{copy=JSON.parse(await backup())}catch(e){}
if(!local&&copy)Object.assign(db,copy);
if(!db.trip)pending=fromAddress();
db.since=db.since||new Date().toLocaleString();
const icon=navigator.standalone||matchMedia('(display-mode:standalone)').matches,ios=navigator.userAgent.match(/OS (\d+_\d+)/);
report=`Version 7 · opened from ${icon?'Home Screen icon':'browser'} · ${ios?'iOS '+ios[1].replace('_','.'):'not iPhone'} · main save ${local?'found':'missing'} · backup ${copy?'found':'missing'} · saving since ${db.since}`;
setup=db.setup=db.setup||freshSetup;render()})();
if('serviceWorker'in navigator&&window.top===window&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
