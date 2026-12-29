// Whole-campaign playthrough under the level budgets, starting from 5 Circles and no gold.
// Usage: node tests/campaign.js [seed] [strategy]
//   random   a new affordable army and formation every try, learning nothing
//   thinker  weighs up 4 affordable armies before each try, like a player who reads the enemy
//   circles  only ever buys Circles: must get stuck, or the budget is not doing its job
const assert=require('assert'),{P,S,army,fight,rnd}=require('./balance.js');
const seed=+process.argv[2]||1,who=process.argv[3]||'thinker',st=JSON.parse(JSON.stringify(P.START)),R=rnd(seed*77),KINDS=['line','deep','wedge','flanks'];
const MAX=60,tries=[];let fights=0;
// gold needed to field army c: unlock its troops, then recruit the ones missing. The King is a crowned Circle
function price(c){let g=0;for(let t=0;t<10;t++){const need=c[t]+(t==0&&c[10]?1:0);if(need>P.CAP[t])return Infinity;if(need&&!P.unlocked(t,st.up))g+=P.nodeCost(P.unlockNode(t),0);for(let n=st.own[t];n<need;n++)g+=P.recruitCost(t,n)}return g}
function buy(c){st.gold-=price(c);for(let t=0;t<10;t++){const need=c[t]+(t==0&&c[10]?1:0);if(need&&!P.unlocked(t,st.up))st.up[P.unlockNode(t)+'.0']=1;st.own[t]=Math.max(st.own[t],need)}}
function owned(B){const c=Array(11).fill(0);let left=B;const o=[0,1,2,3,4,5,6,7,8,9].map(t=>[R(),t]).sort((a,b)=>a[0]-b[0]);
 for(const[,t]of o){const n=Math.min(st.own[t],Math.floor(left/S.U[t].cost));c[t]=n;left-=n*S.U[t].cost}
 while(left>0){c[0]++;if(price(c)>st.gold){c[0]--;break}left--}return c}
function upgrades(pot){for(;;){const n=P.TREE.flatMap((b,i)=>b.s.map((s,j)=>({k:i+'.'+j,i,j,t:b.t,c:P.nodeCost(i,j)}))).filter(n=>!st.up[n.k]&&(!n.j||st.up[n.i+'.'+(n.j-1)])&&(n.t<0||n.t==10&&st.open>=5||n.t<10&&st.own[n.t]>0)).sort((a,b)=>a.c-b.c)[0];if(!n||n.c>pot)return;st.gold-=n.c;pot-=n.c;st.up[n.k]=1}}
for(let l=1;l<=25;l++){const B=P.campaignBudget(l);let won=false,n=0;
 while(!won&&n<MAX){n++;fights++;let c,kind=KINDS[Math.floor(R()*4)];
  if(fights==1)c=[...st.own,0];
  else if(who=='circles')c=owned(B);
  else{const pick=()=>{for(let i=0;i<60;i++){const a=army(l,B,R);if((!a[10]||st.open>=5)&&price(a)<=st.gold)return a}return owned(B)};
   const opts=Array.from({length:who=='thinker'?4:1},()=>[pick(),KINDS[Math.floor(R()*4)]]);let best=-Infinity;
   for(const[a,k]of opts){let v=0;if(opts.length>1){const s=fight(l,a,k,st.up,5000+n);v=s.over==0?1e6+s.worth[1]:s.worth[0]}if(v>best){best=v;c=a;kind=k}}}
  assert(price(c)<=st.gold);buy(c);
  const sim=fight(l,c,kind,st.up,seed*1000+fights),dep=sim.stats()[0].spent;assert(sim.over>=0,`level ${l} stalled`);assert(dep<=B,`level ${l} over budget`);
  won=sim.over==0;st.gold+=P.reward(sim.worth[0],won,won,l,st.up,dep);upgrades(st.gold*(won?.5:.25))}
 tries.push(n);if(!won){console.log(JSON.stringify({who,seed,stuck:l,tries,gold:st.gold}));process.exit(who=='circles'?0:1)}
 st.open=Math.min(25,l+1)}
const mean=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1);
console.log(JSON.stringify({who,seed,fights,tries:tries.join(' '),early:mean(tries.slice(0,5)),mid:mean(tries.slice(5,15)),late:mean(tries.slice(15)),gold:st.gold,upgrades:Object.keys(st.up).length}));
if(who=='circles')assert.fail('all Circles must not finish the campaign');
