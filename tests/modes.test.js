// Endless and Draft rules. `node tests/modes.test.js play [runs]` also lets a simple bot play Endless runs.
const assert=require('assert'),fs=require('fs'),S=require('../src/sim.js'),B=require('./balance.js'),{P,rnd}=B;
const src=['sim.js','progress.js','modes.js'].map(f=>fs.readFileSync(__dirname+'/../src/'+f,'utf8')).join('\n');
const M=(()=>{const m={exports:{}};new Function('module',src)(m);return m.exports})(),{U}=M;
if(process.argv[2]=='play'){
 const N=+process.argv[3]||8,from=+process.argv[4]||0,ends=[],first={},once={};
 const price=(r,c)=>{let g=0;for(let t=0;t<10;t++){const need=c[t]+(t==0&&c[10]?1:0);if(need>P.CAP[t])return Infinity;if(need&&!P.unlocked(t,r.up))g+=P.nodeCost(P.unlockNode(t),0);for(let n=r.own[t];n<need;n++)g+=P.recruitCost(t,n)}return g};
 for(let q=from;q<from+N;q++){const r=M.newRun(q*7919+13),R=rnd(q*31+5);let guard=0;
  while(!r.over&&guard++<60){const w=r.wave,cap=M.waveCap(w),V=M.waveOf(r),ter=S.makeMap(V.map,w),blk=S.shore(ter);
   const play=(c,k,s)=>{const sim=new S.Sim([...S.settle(S.arrange(c,k),blk,0),...M.waveEnemy(r,blk)],ter,s,{mods:[P.modsOf(r.up),M.waveMods(w)]});while(sim.over<0&&sim.tick<9030){sim.step();sim.ev.length=0}return sim};
   // looks at 3 armies it can pay for and takes the one that does best in a trial, like a player reading the enemy
   let best=null,bv=-1e9;for(let i=0;i<3;i++){let c=null;for(let z=0;z<60&&!c;z++){const a=B.army(Math.max(1,w),cap,R);if((!a[10]||w>=M.KING_WAVE)&&price(r,a)<=r.gold)c=a}
    if(!c){c=Array(11).fill(0);let left=cap;for(let t=9;t>=0;t--){const n=Math.min(r.own[t],Math.floor(left/U[t].cost));c[t]=n;left-=n*U[t].cost}while(left>0){c[0]++;if(price(r,c)>r.gold){c[0]--;break}left--}}
    const k=['line','deep','wedge','flanks'][Math.floor(R()*4)],s=play(c,k,77+i),v=s.over==0?1e6+s.worth[1]:s.worth[0];if(v>bv){bv=v;best=[c,k]}}
   const[c,k]=best;r.gold-=price(r,c);for(let t=0;t<10;t++){const need=c[t]+(t==0&&c[10]?1:0);if(need&&!P.unlocked(t,r.up))r.up[P.unlockNode(t)+'.0']=1;r.own[t]=Math.max(r.own[t],need)}
   const won=play(c,k,q*100+guard).over==0;if(!(once[w]=once[w]||{})[q])once[w][q]=won?"W":"L";(first[w]=first[w]||[0,0])[won?0:1]++;M.waveDone(r,won);
   let pot=r.gold*.35;for(;;){const n=P.TREE.flatMap((b,i)=>b.s.map((s,j)=>({k:i+'.'+j,i,j,t:b.t,c:P.nodeCost(i,j)}))).filter(n=>!r.up[n.k]&&(!n.j||r.up[n.i+'.'+(n.j-1)])&&(n.t<0||n.t<10&&r.own[n.t]>0)).sort((a,b)=>a.c-b.c)[0];if(!n||n.c>pot)break;r.gold-=n.c;pot-=n.c;r.up[n.k]=1}}
  ends.push(r.wave)}
 console.log(JSON.stringify({reached:ends,winsLossesByWave:first,firstTry:Object.fromEntries(Object.entries(once).map(([w,o])=>[w,Object.values(o).join("")]))}));process.exit()}
// ---- Endless
let r=M.newRun(5);assert.deepEqual([r.lives,r.wave],[3,1]);
for(let w=1;w<40;w++){assert(M.waveCap(w+1)>=M.waveCap(w));assert(M.waveForce(w+1)>M.waveForce(w));for(const seed of[1,9,77]){const q={...M.newRun(seed),wave:w},e=M.waveEnemy(q),v=e.reduce((s,u)=>s+U[u.t].cost,0);
 assert(e.length&&v<=M.waveForce(w)+1,'wave value');assert.deepEqual(M.waveEnemy(q),e);if(w>1)assert.notEqual(M.waveOf(q,w-1).map,M.waveOf(q).map,'map changes every wave')}}
assert(M.waveForce(2)<=M.waveCap(2)*.5&&M.waveForce(5)>M.waveCap(5),'easy start, hard by wave 5');
const g0=r.gold;assert(M.waveDone(r,true)>0&&r.wave==2&&r.lives==3&&r.gold>g0);M.waveDone(r,false);assert(r.wave==2&&r.lives==2&&!r.over,'a loss costs a life and keeps the wave');M.waveDone(r,false);assert.equal(M.waveDone(r,false),0);assert(r.over&&r.wave==2);
assert.equal(M.fixRun({own:[1]}),null);assert.equal(M.fixRun(JSON.parse(JSON.stringify(M.newRun(4e9)))).seed,4e9);
// ---- Draft
const seen=new Set();assert.equal(M.CARDS.length,33);assert.equal(new Set(M.CARDS.map(c=>c.n)).size,33);
for(let seed=0;seed<200;seed++){const d=M.newDraft({need:3,uniq:1}),R=rnd(seed);for(let i=0;i<10;i++){const p=M.drafter(d,seed),ok=[...Array(10).keys()].filter(t=>M.canPick(d,seed,p,t));assert(!ok.some(t=>M.canPick(d,seed,1-p,t)));d.picks[p].push(ok[Math.floor(R()*ok.length)])}
 assert(M.drafted(d));assert.equal(new Set(d.picks.flat()).size,10);
 for(d.round=0;d.round<9;d.round++){for(const p of[0,1]){const o=M.offers(d,seed,p);assert.equal(new Set(o.map(c=>c.i)).size,3);assert.deepEqual(o,M.offers(JSON.parse(JSON.stringify(d)),seed,p),'same cards in both browsers');
   for(const c of o){const on=M.CARDS[c.i].on;assert(!/[{}]/.test(M.cardText(c)));if(on=='one'||on=='shot')assert(d.picks[p].includes(c.t));if(on=='foe')assert(d.picks[1-p].includes(c.t));if(on=='ring')assert(c.t==6&&d.picks[p].includes(6));if(on=='shots')assert(d.picks[p].some(t=>[2,6,7,9].includes(t)));seen.add(c.i)}}
  assert(!M.chosen(d));for(const p of[0,1])d.cards[p].push(M.offers(d,seed,p)[Math.floor(R()*3)]);assert(M.chosen(d));assert(M.draftBudget(d,1500,0)>=1500)}}
{const d=M.newDraft({need:3});d.picks=[[0,1,2,3,4],[0,5,6,7,8]];const c=n=>M.CARDS.findIndex(q=>q.n==n);d.cards=[[{i:c('Champions'),t:1},{i:c('Thick skin'),t:1},{i:c('Sabotage'),t:5}],[{i:c('War drums'),t:-1},{i:c('War chest'),t:-1}]];const m=M.draftMods(d);
 assert(Math.abs(m[0][1].hp-1.92)<1e-9);assert.equal(m[1][5].hp,.8);assert.equal(m[1][0].dmg,1.12);assert.equal(m[1][1].dmg,undefined);assert.deepEqual([M.draftBudget(d,1000,0),M.draftBudget(d,1000,1)],[1000,1120]);
 assert.equal(M.squadOnly(d,0,[{t:0},{t:9},{t:10}]).length,2);assert(!M.validSquad([1,1,2,3,4]));
 // the buffs run identically twice over a real battle
 const ter=S.makeMap(0,3),blk=S.shore(ter),run=()=>{const a=S.settle(S.arrange([40,20,8,6,2,0,0,0,0,0,1]),blk,0),b=S.settle(S.arrange([40,0,0,0,0,10,4,6,1,0,1]).map(u=>({...u,team:1,x:160-u.x,y:100-u.y})),blk,1),s=new S.Sim([...a,...b],ter,9,{mods:M.draftMods(d)});for(let i=0;i<600;i++)s.step();return s.hash()};assert.equal(run(),run())}
assert.equal(seen.size,33,'every card can turn up');
{const d=M.newDraft({need:3});d.picks=[[0,1,2,6,9],[0,3,4,5,7]];const c=(n,t=-1)=>({i:M.CARDS.findIndex(q=>q.n==n),t});d.cards=[[c('Front line'),c('Rapid fire'),c('Plague'),c('Louder ring',6),c('Rally')],[c('Sticky mud',9)]];const m=M.draftMods(d);
 assert.deepEqual([0,1,2,6,9].map(t=>m[0][t].hp),[1.2,1.2,undefined,undefined,undefined]);assert.deepEqual([0,2,6].map(t=>m[0][t].cd),[undefined,1.3,1.3]);assert(Math.abs(m[0][9].cd-1.04)<1e-9&&m[0][9].sp==.8);
 assert.deepEqual([0,3,4,5,7].map(t=>m[1][t].hp),Array(5).fill(.82));assert.equal(m[1][10].hp,undefined);assert.equal(m[0][6].boost,1.5);assert.equal(m[0][10].boost,1.5);
 d.picks[0]=[0,1,3,4,5];for(d.round=0;d.round<200;d.round++)for(const o of M.offers(d,5,0))assert(!['ring','shots','shot'].includes(M.CARDS[o.i].on),'no shooter cards without shooters')}
console.log('Endless and Draft rules PASS');
// wave 1 is winnable with the starting troops alone, on any map
{let w=0;for(let q=0;q<40;q++){const r=M.newRun(q*991+3),V=M.waveOf(r),ter=S.makeMap(V.map,1),blk=S.shore(ter),s=new S.Sim([...S.settle(S.arrange([...r.own,0]),blk,0),...M.waveEnemy(r,blk)],ter,q,{mods:[P.modsOf({}),M.waveMods(1)]});while(s.over<0&&s.tick<9030){s.step();s.ev.length=0}if(s.over==0)w++}console.log('wave 1 with starting troops:',w,'of 40');assert(w>=38)}
