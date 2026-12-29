// Tunes and checks campaign budgets. For one level it fields many varied, plausible armies
// (random troop mix, formation and King, shooters under the spam cap) and counts how many win.
// Usage: node tests/balance.js LEVEL [samples]          win rate at the shipped budget
//        node tests/balance.js LEVEL samples --orders   how much Wait / Send to orders help
//        node tests/balance.js LEVEL samples --tune     find the enemy value that hits the target rate
const fs=require('fs'),S=require('../src/sim.js');
const P=(()=>{const m={exports:{}};new Function('module',...Object.keys(S),'NT','KING',fs.readFileSync(__dirname+'/../src/progress.js','utf8'))(m,...Object.values(S),11,10);return m.exports})();
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// share of varied armies that should win: about 2 in 5 early, 1 in 10 late
const target=l=>l<=2?.4:Math.max(.1,.35-.03*(l-3));
// upgrades a player has plausibly bought by this level
const upsAt=(l,R)=>{const up={};for(let b=0;b<12;b++){up[b+'.0']=1;if(R()<(l-5)/7){up[b+'.1']=1;if(R()<(l-13)/12)up[b+'.2']=1}}return up};
function army(l,B,R){
 const k=1+Math.floor(R()*3),w=Array(10).fill(0),pool=[0,1,3,4,5,6,8].filter(t=>S.U[t].cost<=B/2);
 for(let i=0;i<k;i++)w[pool[Math.floor(R()*pool.length)]]+=.3+R();
 const c=Array(11).fill(0),king=l>=5&&B>=90&&R()<.5;let left=B-(king?40:0);if(king)c[10]=1;
 if(R()<.6){const sh=[2,7,9][Math.floor(R()*3)],n=Math.floor(B*.25*(.5+R()*.5)/S.U[sh].cost);c[sh]+=n;left-=n*S.U[sh].cost}
 const s=w.reduce((a,v)=>a+v,0),L=left;for(let t=0;t<10;t++){const n=Math.min(P.CAP[t],Math.floor(L*w[t]/s/S.U[t].cost));c[t]+=n;left-=n*S.U[t].cost}
 c[0]+=Math.max(0,left);return c}
// what a player does with Select, Wait and Send to: each troop type may hold back and/or go to a chosen spot first
function orders(a,R){const by={};for(const u of a){if(!(u.t in by)){const m=R()<.6?[15+R()*130,40+R()*20]:null,h=[0,0,2,4,6,9][Math.floor(R()*6)];by[u.t]=R()<.7&&(m||h)?{h,m,w:0}:null}
 if(by[u.t])u.o=by[u.t]}
 for(const t in by){const o=by[t];if(o&&o.m){const g=a.filter(u=>u.t==t),cx=g.reduce((v,u)=>v+u.x,0)/g.length,cy=g.reduce((v,u)=>v+u.y,0)/g.length;o.m=[(cx+o.m[0])/2,(cy+o.m[1])/2,...o.m]}}}
function fight(l,c,kind,up,seed,plan){
 const ter=S.makeMap(P.campaignMap(l),l),blk=S.shore(ter),a=S.settle(S.arrange(c,kind),blk,0);if(plan)orders(a,plan);
 const sim=new S.Sim([...a,...P.campaignEnemy(l,blk)],ter,seed,{mods:[P.modsOf(up),P.enemyMods(l)]});
 while(sim.over<0&&sim.tick<30*301){sim.step();sim.ev.length=0}return sim}
function rate(l,B,n,log){let w=0;const wins=[];for(let i=0;i<n;i++){const R=rnd(l*1000+i),up=upsAt(l,R),c=army(l,B,R),kind=['line','deep','wedge','flanks'][Math.floor(R()*4)];
 if(fight(l,c,kind,up,i+1).over==0){w++;wins.push([c,kind,up])}}return{r:w/n,wins}}
if(require.main==module){
 const l=+process.argv[2],n=+process.argv[3]||60,B=P.campaignBudget(l);
 const L=P.CAMPAIGN[l-1];if(process.argv[4]=='--tune'){let lo=.9*B,hi=2.8*B;for(let i=0;i<6;i++){L.force=Math.round((lo+hi)/2);rate(l,B,n).r>target(l)?lo=L.force:hi=L.force}L.force=Math.round((lo+hi)/2)}
 // --orders: of the armies that lose when simply let loose, how many win once given one of 5 rough order plans?
 if(process.argv[4]=='--orders'){let plain=0,saved=0;for(let i=0;i<n;i++){const R=rnd(l*1000+i),up=upsAt(l,R),c=army(l,B,R),k=['line','deep','wedge','flanks'][Math.floor(R()*4)];
  if(fight(l,c,k,up,i+1).over==0)plain++;else for(let q=0;q<5;q++)if(fight(l,c,k,up,i+1,rnd(i*9+q)).over==0){saved++;break}}
  console.log(JSON.stringify({l,plain:+(plain/n).toFixed(2),savedByOrders:+(saved/(n-plain)).toFixed(2)}));process.exit()}
 const {r,wins}=rate(l,B,n);
 // the best armies must win again on fresh seeds: the level is hard, not a coin flip
 let best=0,bc=null;for(const[c,k,up]of wins.slice(0,12)){let w=0;for(let q=0;q<6;q++)if(fight(l,c,k,up,900+q).over==0)w++;if(w>best){best=w;bc=c.join(',')+' '+k}}
 // mindless: all Circles, and a bit of everything
 const R=rnd(l*7),ups=upsAt(l,R),all=[0,1,2,3,4,5,6,7,8,9],mix=Array(11).fill(0);let left=B;for(let q=0,idle=0;idle<10;q++){const t=q%10;if(left>=S.U[t].cost){mix[t]++;left-=S.U[t].cost;idle=0}else idle++}
 const m=[[Math.min(B,1200),...Array(10).fill(0)],mix].map(c=>['line','deep','wedge','flanks'].map(k=>fight(l,c,k,ups,5).over==0?1:0).reduce((a,b)=>a+b));
 console.log(JSON.stringify({l,force:P.campaignForce(l),budget:B,rate:+r.toFixed(2),target:+target(l).toFixed(2),best:best+'/6',army:bc,circlesOnly:m[0]+'/4',bitOfAll:m[1]+'/4'}))}
module.exports={P,S,rate,fight,army,upsAt,rnd,orders};
