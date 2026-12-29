// Deterministic investment playthrough. Usage: node tests/campaign.js [seed] [strategy]
// Strategies exercise a balanced force, infantry-heavy force, and upgrade-first force.
const assert=require('assert'),fs=require('fs'),S=require('../src/sim.js');
const P=(()=>{const m={exports:{}};new Function('module',...Object.keys(S),'NT','KING',fs.readFileSync(__dirname+'/../src/progress.js','utf8'))(m,...Object.values(S),11,10);return m.exports})();
const seed=+process.argv[2]||1,strategy=process.argv[3]||'balanced',st=JSON.parse(JSON.stringify(P.START));
let fights=0,losses=0;const rows=[];let investment={upgrades:0,recruits:0};
function spend(){
 investment={upgrades:0,recruits:0};
 let pot=st.gold*(strategy=='upgrades'?.55:.28);
 for(let z=0;z<36;z++){
  const options=P.TREE.flatMap((b,i)=>b.s.map((s,j)=>({i,j,k:i+'.'+j,c:P.nodeCost(i,j),t:b.t}))).filter(n=>!st.up[n.k]&&(!n.j||st.up[n.i+'.'+(n.j-1)])&&(n.t<0||n.t==10&&st.open>=5||n.t<10&&(!n.j||st.own[n.t]>0))).sort((a,b)=>a.c-b.c);
  const n=options[0];if(!n||n.c>pot)break;st.gold-=n.c;investment.upgrades+=n.c;pot-=n.c;st.up[n.k]=1;
 }
 const mix=strategy=='infantry'?[0,0,1,0,1,3,5,0,4,6,8,2]:[0,1,0,3,1,5,2,0,6,4,1,7,8,9];
 for(let q=0,idle=0;idle<mix.length;q++){
  const t=mix[q%mix.length];if(P.unlocked(t,st.up)&&st.own[t]<P.CAP[t]&&st.gold>=P.recruitCost(t,st.own[t])){const price=P.recruitCost(t,st.own[t]);st.own[t]++;st.gold-=price;investment.recruits+=price;idle=0}else idle++;
 }
}
for(let lv=1;lv<=25;lv++){
 let won=false,tries=0;
 while(!won&&tries<15){
  tries++;fights++;if(fights>1)spend();
  const terrain=S.makeMap(P.campaignMap(lv),lv),blk=S.shore(terrain),c=[...st.own,0];
  if(st.open>=5&&c[0]){c[0]--;c[10]=1}
  const a=S.settle(S.arrange(c,['line','deep','flanks'][(tries-1)%3]),blk,0),e=P.campaignEnemy(lv,blk);
  const sim=new S.Sim([...a,...e],terrain,seed*1000+fights,{mods:[P.modsOf(st.up),P.enemyMods(lv)]});
  while(sim.over<0&&sim.tick<30*240){sim.step();sim.ev.length=0}
  assert(sim.over>=0,`L${lv} stalled`);
  if(process.env.CAMPAIGN_SNAPSHOTS){
   fs.mkdirSync(process.env.CAMPAIGN_SNAPSHOTS,{recursive:true});
   fs.writeFileSync(process.env.CAMPAIGN_SNAPSHOTS+'/'+lv+'-'+tries+'.json',JSON.stringify({...st,level:lv,campaign:1,v:3,maps:25,cleared:Object.fromEntries(Array.from({length:lv-1},(_,i)=>[i+1,1])),army:null}));
  }
  won=sim.over==0;if(!won)losses++;
  st.gold+=P.reward(sim.worth[0],won,won,lv,st.up,sim.stats()[0].spent);
  const row={level:lv,try:tries,won,player:a.length,owned:st.own.reduce((a,b)=>a+b,0),reserve:st.own.reduce((a,b)=>a+b,0)-a.length,playerValue:a.reduce((v,u)=>v+S.U[u.t].cost,0),enemy:e.length,enemyValue:e.reduce((v,u)=>v+S.U[u.t].cost,0),investment:{...investment},left:sim.cnt[0],seconds:Math.round(sim.time),upgrades:Object.keys(st.up).length,gold:st.gold};
  rows.push(row);console.log(JSON.stringify(row));
 }
 assert(won,`${strategy} stuck on ${lv}`);
 st.open=Math.min(25,lv+1);
}
console.log(JSON.stringify({strategy,seed,levels:25,fights,losses,maxTries:Math.max(...rows.map(r=>r.try)),lateLosses:rows.filter(r=>r.level>=17&&!r.won).length,lateInvestment:rows.filter(r=>r.level>=17).reduce((a,r)=>a+r.investment.upgrades+r.investment.recruits,0),finalUpgrades:Object.keys(st.up).length,finalGold:st.gold}));
