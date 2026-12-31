// The two extra modes: Endless (solo waves) and Draft (friend matches). Rules only, no DOM.
// ---- Endless ----
// A run has its own troops, gold and tree, so nothing carries over from (or into) the campaign.
const RUN_LIVES=3,KING_WAVE=4,E_START=[15,0,0,0,0,0,0,0,0,0],E_GOLD=60;
const E_CAP=[40,80,130,185,240],waveCap=w=>w<=5?E_CAP[w-1]:Math.min(3000,Math.round((240+62*(w-5)+4*(w-5)**2)/10)*10);
// enemy value as a share of what you may place: two easy waves for the money, real fights from wave 4
const E_RATIO=[.25,.5,.75,1.1,1.2],waveForce=w=>Math.round(waveCap(w)*(w<=5?E_RATIO[w-1]:1.2+.04*(w-5)));
const waveMods=w=>Array.from({length:NT},()=>({hp:1+.03*Math.max(0,w-4),dmg:1+.03*Math.max(0,w-4)}));
const waveGold=(w,won,up)=>Math.round((won?waveCap(w+1)*.75+45:waveCap(w)*.4+20)*(1+[0,1,2].reduce((a,i)=>a+(up['11.'+i]?.2:0),0)));
const newRun=seed=>({own:E_START.slice(),gold:E_GOLD,up:{},wave:1,lives:RUN_LIVES,seed:seed>>>0,army:null,live:0,over:0});
// Every wave is fixed by the run's seed, so a retry meets the same enemy on the same map.
function waveOf(run,w=run.wave){
 const R=rng((run.seed^Math.imul(w,2654435761))>>>0);for(let i=0;i<4;i++)R();
 let map=Math.floor(R()*MAPS.length);if(w>1){const last=waveOf(run,w-1).map;if(map==last)map=(map+1+Math.floor(R()*(MAPS.length-1)))%MAPS.length}
 const pool=[0,1,2,3,5,6,4,7,8,9].slice(0,w==1?1:w==2?2:w==3?4:w==4?6:10),mix={},n=Math.min(pool.length,w<3?w:2+Math.floor(R()*2.5));
 while(Object.keys(mix).length<n)mix[pool[Math.floor(R()*pool.length)]]=.35+R();
 // shooters and Rings only ever support an army
 for(const t of[2,7,9,6])if(mix[t])mix[t]*=.4;
 if(Object.keys(mix).every(t=>[2,7,9,6].includes(+t)))mix[1]=1;
 return{map,mix,kind:['line','deep','wedge','flanks'][Math.floor(R()*4)],king:w>=8&&w%2==0};
}
function waveEnemy(run,blk){
 const w=run.wave,V=waveOf(run),c=Array(NT).fill(0),total=Object.values(V.mix).reduce((a,v)=>a+v,0);let b=waveForce(w);
 if(V.king){c[KING]=1;b-=U[KING].cost*2}
 let left=b;for(const t in V.mix){c[t]=Math.floor(b*V.mix[t]/total/U[t].cost);left-=c[t]*U[t].cost}
 // rounding down leaves some value over; the cheapest troop in the mix takes it, so big shapes cannot swing a wave
 const low=Object.keys(V.mix).sort((a,b)=>U[a].cost-U[b].cost)[0],q=Math.floor(left/U[low].cost);c[low]+=q;c[0]+=left-q*U[low].cost;
 const a=arrange(c,V.kind).map(u=>({...u,team:1,x:W-u.x,y:H-u.y}));return blk?settle(a,blk,1):a;
}
const waveText=run=>{const n=Object.entries(waveOf(run).mix).sort((a,b)=>b[1]-a[1]).map(e=>U[e[0]].n+'s');return n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0]};
// a finished wave: moves the run on and returns the gold it paid
function waveDone(run,won){const gold=waveGold(run.wave,won,run.up);run.live=0;if(won){run.wave++;run.gold+=gold}else if(--run.lives<=0){run.lives=0;run.over=1;return 0}else run.gold+=gold;return gold}
function fixRun(r){
 if(!r||typeof r!='object'||!Array.isArray(r.own)||r.own.length!=10)return null;const n=(v,a,b)=>Math.max(a,Math.min(b,Math.floor(Number(v)||0)));
 return{own:r.own.map((v,t)=>n(v,0,CAP[t])),gold:n(r.gold,0,1e9),up:r.up&&typeof r.up=='object'?r.up:{},wave:n(r.wave,1,9999),lives:n(r.lives,0,RUN_LIVES),seed:n(r.seed,0,4294967295),army:r.army||null,live:r.live?1:0,over:r.over||!(r.lives>0)?1:0}}

// ---- Draft ----
// Both browsers work the offers and buffs out from the same seed and choices, so only the choices are sent.
const PICKS=5,SHOOT=[2,6,7,9],RARE=['Common','Rare','Ultra rare'];
// r rarity · on: one drafted shape ('one'), only shooters ('shot'), your whole draft ('all'), the King ('king'), one of the friend's shapes ('foe'), or the budget ('cash'),
// the Ring ('ring'), all drafted close-range shapes ('melee') or shooters ('shots'), or the friend's whole draft ('foes'). Ring and group cards only turn up when they would do something
const CARDS=[
 {r:0,on:'one',n:'Thick skin',d:'{T}s have 20% more health',m:{hp:1.2}},
 {r:0,on:'one',n:'Sharp edges',d:'{T}s hit 20% harder',m:{dmg:1.2}},
 {r:0,on:'one',n:'Quick feet',d:'{T}s move 20% faster',m:{sp:1.2}},
 {r:0,on:'one',n:'Quick hands',d:'{T}s attack 15% faster',m:{cd:1.15}},
 {r:0,on:'shot',n:'Longer reach',d:'{T}s shoot 12% further',m:{rng:1.12}},
 {r:0,on:'king',n:'Royal armour',d:'Your King has 35% more health',m:{hp:1.35}},
 {r:0,on:'cash',n:'Pocket money',d:'6% more budget every round',b:.06},
 {r:0,on:'ring',n:'Wider ring',d:'{T}s boost troops 30% further away',m:{aura:1.3}},
 {r:0,on:'king',n:'Wider court',d:'Your King boosts troops 30% further away',m:{aura:1.3}},
 {r:0,on:'one',n:'Wild swings',d:'{T}s hit 45% harder but have 15% less health',m:{dmg:1.45,hp:.85}},
 {r:0,on:'one',n:'Heavy boots',d:'{T}s have 35% more health but move 15% slower',m:{hp:1.35,sp:.85}},
 {r:0,on:'foe',n:'Blunt blades',d:"Your friend's {T}s hit 15% weaker",m:{dmg:.85}},
 {r:1,on:'one',n:'Veterans',d:'{T}s have 25% more health and hit 25% harder',m:{hp:1.25,dmg:1.25}},
 {r:1,on:'one',n:'Frenzy',d:'{T}s attack 40% faster',m:{cd:1.4}},
 {r:1,on:'one',n:'Fortress',d:'{T}s have 50% more health',m:{hp:1.5}},
 {r:1,on:'foe',n:'Sabotage',d:"Your friend's {T}s have 20% less health",m:{hp:.8}},
 {r:1,on:'all',n:'Field rations',d:'Your whole draft has 12% more health',m:{hp:1.12}},
 {r:1,on:'all',n:'War drums',d:'Your whole draft hits 12% harder',m:{dmg:1.12}},
 {r:1,on:'cash',n:'War chest',d:'12% more budget every round',b:.12},
 {r:1,on:'ring',n:'Louder ring',d:'The {T} boost is half again as strong',m:{boost:1.5}},
 {r:1,on:'king',n:'Rally',d:'Your King boost is half again as strong',m:{boost:1.5}},
 {r:1,on:'melee',n:'Front line',d:'All your close-range shapes have 20% more health',m:{hp:1.2}},
 {r:1,on:'shots',n:'Rapid fire',d:'All your shooters shoot 30% faster',m:{cd:1.3}},
 {r:1,on:'foe',n:'Sticky mud',d:"Your friend's {T}s move and attack 20% slower",m:{sp:.8,cd:.8}},
 {r:2,on:'one',n:'Champions',d:'{T}s have 60% more health and hit 60% harder',m:{hp:1.6,dmg:1.6}},
 {r:2,on:'all',n:'Iron army',d:'Your whole draft has 25% more health',m:{hp:1.25}},
 {r:2,on:'all',n:'Blood pact',d:'Your whole draft hits 25% harder',m:{dmg:1.25}},
 {r:2,on:'all',n:'Lightning war',d:'Your whole draft moves and attacks 20% faster',m:{sp:1.2,cd:1.2}},
 {r:2,on:'king',n:'Warlord',d:'Your King boosts troops twice as much, 40% further away',m:{boost:2,aura:1.4}},
 {r:2,on:'cash',n:'Golden age',d:'22% more budget every round',b:.22},
 {r:2,on:'one',n:'Titans',d:'{T}s have double health and hit 25% harder',m:{hp:2,dmg:1.25}},
 {r:2,on:'shots',n:'Eagle eyes',d:'All your shooters shoot 20% further and hit 30% harder',m:{rng:1.2,dmg:1.3}},
 {r:2,on:'foes',n:'Plague',d:"Your friend's whole draft has 18% less health",m:{hp:.82}}
];
const GROUP={all:()=>true,foes:()=>true,melee:t=>!SHOOT.includes(t),shots:t=>SHOOT.includes(t)};
// need: wins that end the match; uniq: take turns, and a taken shape is gone for the other player
const newDraft=o=>({need:Math.max(1,Math.min(9,o&&o.need|0||3)),uniq:o&&o.uniq?1:0,no:o&&o.no|0||0,round:0,picks:[[],[]],cards:[[],[]],won:-1});
const drafted=d=>d.picks[0].length==PICKS&&d.picks[1].length==PICKS;
const chosen=d=>d.cards.every(c=>c.length>d.round); // both cards for this round are in
// whose turn it is in a turn-by-turn draft; who starts swaps with every new draft
const drafter=(d,seed)=>(d.picks[0].length+d.picks[1].length+seed+d.no)%2;
const canPick=(d,seed,p,t)=>Number.isInteger(t)&&t>=0&&t<10&&d.picks[p].length<PICKS&&!d.picks[p].includes(t)&&(!d.uniq||drafter(d,seed)==p&&!d.picks[1-p].includes(t));
const validSquad=l=>Array.isArray(l)&&l.length==PICKS&&new Set(l).size==PICKS&&l.every(t=>Number.isInteger(t)&&t>=0&&t<10);
// three different cards; better ones turn up more often as the match goes on
function offers(d,seed,p){
 const R=rng((Math.imul(seed+1,7919)^Math.imul(d.round*2+p+1,104729)^Math.imul(d.no+1,15485863))>>>0),out=[];for(let i=0;i<5;i++)R();
 const ultra=Math.min(.24,.08+.03*d.round),rare=Math.min(.42,.28+.03*d.round),any=l=>l[Math.floor(R()*l.length)];
 while(out.length<3){const v=R(),r=v<ultra?2:v<ultra+rare?1:0,i=any(CARDS.map((_,i)=>i).filter(i=>CARDS[i].r==r)),c=CARDS[i],pool=c.on=='one'?d.picks[p]:c.on=='shot'?d.picks[p].filter(t=>SHOOT.includes(t)):c.on=='ring'?d.picks[p].filter(t=>t==6):c.on=='foe'?d.picks[1-p]:c.on=='melee'||c.on=='shots'?(d.picks[p].some(GROUP[c.on])?[-1]:[]):[-1];
  if(!pool.length||out.some(o=>o.i==i))continue;out.push({i,t:any(pool)})}
 return out}
const cardText=c=>CARDS[c.i].d.replace('{T}',c.t<0?'':U[c.t].n);
function draftMods(d){const m=[0,1].map(()=>Array.from({length:NT},()=>({}))),mul=(o,k)=>{for(const q in k)o[q]=(o[q]||1)*k[q]};
 d.cards.forEach((l,p)=>{for(const c of l){const K=CARDS[c.i];if(!K.m)continue;if(K.on=='foe')mul(m[1-p][c.t],K.m);else if(K.on=='king')mul(m[p][KING],K.m);else if(GROUP[K.on]){const q=K.on=='foes'?1-p:p;for(const t of d.picks[q])if(GROUP[K.on](t))mul(m[q][t],K.m)}else mul(m[p][c.t],K.m)}});return m}
// the budget the host set, plus 10% of it every round, plus this player's budget cards
const draftBudget=(d,base,p)=>Math.min(5000,Math.round(base*(1+.1*d.round+d.cards[p].reduce((a,c)=>a+(CARDS[c.i].b||0),0))/5)*5);
const squadOnly=(d,p,list)=>list.filter(u=>u.t==KING||d.picks[p].includes(u.t));
if(typeof module!='undefined')Object.assign(module.exports,{RUN_LIVES,KING_WAVE,waveCap,waveForce,waveMods,waveGold,newRun,waveOf,waveEnemy,waveText,waveDone,fixRun,PICKS,CARDS,RARE,newDraft,drafted,chosen,drafter,canPick,validSquad,offers,cardText,draftMods,draftBudget,squadOnly});
