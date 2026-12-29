// Regression tests for solo progression; the deterministic friend engine is unmodified.
const assert=require('assert'),fs=require('fs'),S=require('../src/sim.js');
const P=(()=>{const m={exports:{}};new Function('module',...Object.keys(S),'NT','KING',fs.readFileSync(__dirname+'/../src/progress.js','utf8'))(m,...Object.values(S),11,10);return m.exports})();
assert.equal(P.LEVELS,25);assert.equal(P.CAMPAIGN.length,25);
assert.deepEqual(P.START.own,[5,0,0,0,0,0,0,0,0,0]);assert.equal(P.START.gold,0);
const fresh=P.migrateCampaign(null);assert.equal(fresh.campaign,1);
const old={v:3,maps:20,own:[110,30,30,12,1,8,2,3,1,1],gold:523,up:{'0.0':1,'0.1':1,'0.2':1,'11.1':1},open:20,level:19,army:{a:[[0,1,2]]},pal:1};
const migrated=P.migrateCampaign(old);
assert.deepEqual(migrated.own,old.own);assert.deepEqual(migrated.army,old.army);assert.equal(migrated.gold,523);
assert.equal(migrated.level,19);assert.equal(migrated.open,20);assert.equal(Object.keys(migrated.cleared).length,19);
assert.deepEqual(migrated.up,old.up);assert.equal(migrated.map,null);
assert.deepEqual(P.migrateCampaign(migrated),migrated,'migration is idempotent');
assert.equal(P.migrateCampaign({...fresh,gold:-5,own:[-1,...Array(9).fill(1e9)]}).gold,0);
const fight=(l,c,up={},seed=1,kind='line')=>{
 const terrain=S.makeMap(P.campaignMap(l),l),blk=S.shore(terrain);
 const a=S.settle(S.arrange(c,kind),blk,0),e=P.campaignEnemy(l,blk);
 const sim=new S.Sim([...a,...e],terrain,seed,{mods:[P.modsOf(up),P.enemyMods(l)]});
 while(sim.over<0&&sim.tick<30*240){sim.step();sim.ev.length=0}
 assert(sim.over>=0,'battle terminates');return {sim,a,e};
};
for(let seed=1;seed<=8;seed++){
 const {sim}=fight(1,[5,...Array(10).fill(0)],{},seed);
 assert.equal(sim.over,1,'opening five lose to a real stronger army');
 const relief=P.reward(sim.worth[0],false,false,1,{},sim.stats()[0].spent);
 assert(relief>=24,'loss funds meaningful reinforcements');
 assert(5+relief>=P.campaignBudget(1),'relief fills the level 1 budget');
 const {sim:retry}=fight(1,[P.campaignBudget(1),...Array(10).fill(0)],{},seed);
 assert.equal(retry.over,0,'spending relief can win the retry');
}
for(let l=1;l<=25;l++){
 assert.equal(P.campaignMap(l),l-1);assert(P.CAMPAIGN[l-1].name.length);
 if(l>1)assert(P.campaignBudget(l)>P.campaignBudget(l-1));
 const e=P.campaignEnemy(l),worth=e.reduce((v,u)=>v+S.U[u.t].cost,0);assert(e.length>0);
 if(l>4)assert(worth>P.campaignBudget(l),'the enemy is always worth more than your budget');
 const reward=P.reward(0,false,false,l,{},5);
 if(l>1)assert(reward<=5,'tiny armies do not farm late-level relief');
}
assert(P.reward(100,true,true,5,{})>P.reward(100,true,false,5,{}),'first clear bonus exceeds replay');
assert(P.reward(100,false,false,5,{'11.0':1},100)>P.reward(100,false,false,5,{},100),'economy upgrades apply');
for(let t=0;t<10;t++){
 assert.equal(P.recruitCost(t,0),S.U[t].cost);
 assert.equal(P.recruitCost(t,P.RECRUIT_SCALE[t]),S.U[t].cost*2);
 assert(P.recruitCost(t,P.CAP[t]-1)>S.U[t].cost);
}
assert.equal(P.recruitCost(0,5),1);assert.equal(P.recruitCost(0,29),1);
assert.equal(P.recruitCost(1,4),3);
assert(P.unlocked(0,{}),'Circles start open');
for(let t=1;t<10;t++){
 assert(!P.unlocked(t,{}),'other troops start locked');
 const k=P.TREE.findIndex(b=>b.t==t)+'.0';assert(P.unlocked(t,{[k]:1}),'first tree step unlocks the troop');
 for(let b=0;b<12;b++)if(b+'.0'!=k)assert(!P.unlocked(t,{[b+'.0']:1}),'no other branch unlocks it');
}
const points=P.TREE_POS.flat();assert.equal(new Set(points.map(p=>p.join(','))).size,36);
for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)assert(Math.hypot(points[i][0]-points[j][0],points[i][1]-points[j][1])>7,'nodes do not overlap');
// The budget must force choices: from level 6 on, spending it all on Circles never wins, even
// with every upgrade a player could plausibly have by then.
const {upsAt,rnd}=require('./balance.js');
for(const l of [6,8,12,16,20,25])for(const kind of ['line','deep','wedge','flanks'])
 assert.equal(fight(l,[P.campaignBudget(l),...Array(10).fill(0)],upsAt(l,rnd(l)),3,kind).sim.over,1,`all Circles loses level ${l}`);
console.log('campaign regressions: 25 encounters, migration, 8 opening losses + funded wins, rewards and tree layout PASS');
