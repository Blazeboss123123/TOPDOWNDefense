// What carries over between solo battles: levels, gold, recruits and the upgrade tree. No DOM.
const LEVELS=25,START={campaign:1,own:[5,0,0,0,0,0,0,0,0,0],gold:0,up:{},level:1,open:1,cleared:{},attempts:{}},CAP=[1200,600,500,250,25,150,40,120,25,25];
// three steps per branch: [name, what it does, effect on that troop]
const TREE=[
 {t:0,c:40,s:[['Drill','Circles have 25% more health',{hp:1.25}],['Quick march','Circles move 20% faster',{sp:1.2}],['Sharp edge','Circles hit 35% harder',{dmg:1.35}]]},
 {t:1,c:50,s:[['Thick walls','Squares have 25% more health',{hp:1.25}],['Heavy hands','Squares hit 35% harder',{dmg:1.35}],['Bastion','Squares have another 35% health',{hp:1.35}]]},
 {t:2,c:50,s:[['Longer bow','Triangles reach 20% further',{rng:1.2}],['Quick draw','Triangles shoot 25% faster',{cd:1.25}],['Broadheads','Triangles hit 35% harder',{dmg:1.35}]]},
 {t:3,c:60,s:[['Fresh legs','Diamonds move 15% faster',{sp:1.15}],['Hard charge','Diamonds hit 30% harder',{dmg:1.3}],['Barding','Diamonds have 40% more health',{hp:1.4}]]},
 {t:4,c:90,s:[['Bulk','Heptagons have 25% more health',{hp:1.25}],['Heavier slam','Heptagons hit 30% harder',{dmg:1.3}],['Rolling slam','Heptagons slam 30% faster',{cd:1.3}]]},
 {t:5,c:60,s:[['Whetstone','Crescents hit 25% harder',{dmg:1.25}],['Footwork','Crescents move 20% faster',{sp:1.2}],['Second swing','Crescents swing 30% faster',{cd:1.3}]]},
 {t:6,c:80,s:[['Wider ring','Rings boost troops 30% further away',{aura:1.3}],['Louder ring','The Ring boost is half again as strong',{boost:1.5}],['Hard ring','Rings have 50% more health',{hp:1.5}]]},
 {t:7,c:80,s:[['Long barrel','Needles reach 15% further',{rng:1.15}],['Steady hand','Needles shoot 25% faster',{cd:1.25}],['Fine point','Needles hit 40% harder',{dmg:1.4}]]},
 {t:8,c:100,s:[['Deep walls','Octagons have 25% more health',{hp:1.25}],['Big swing','Octagons hit 40% harder',{dmg:1.4}],['On wheels','Octagons move 35% faster',{sp:1.35}]]},
 {t:9,c:100,s:[['Fast loader','Nonagons fire 20% faster',{cd:1.2}],['Big shells','Nonagons hit 30% harder',{dmg:1.3}],['Drilled crew','Nonagons fire another 25% faster',{cd:1.25}]]},
 {t:10,c:120,s:[['Royal guard','The King has 40% more health',{hp:1.4}],['Wider court','The King boosts troops 30% further away',{aura:1.3}],['Rally','The King boost is half again as strong',{boost:1.5}]]},
 {t:-1,c:60,s:[['Spoils','Earn 20% more gold',{}],['Tribute','Earn another 20% more gold',{}],['Treasury','Earn another 20% more gold',{}]]},
];

const nodeCost=(b,i)=>Math.round(TREE[b].c*[.5,2,10][i]);
// Larger standing armies cost more to expand. Early reinforcements retain their
// original prices; this buys depth instead of hitting every ownership cap by L19.
const RECRUIT_SCALE=[60,35,35,24,5,24,8,18,5,5];
const recruitCost=(t,owned)=>U[t].cost*(1+Math.floor(Math.max(0,owned)/RECRUIT_SCALE[t]));
// Circles are always open. Any other troop needs its first tree step before you can recruit it.
const unlockNode=t=>TREE.findIndex(b=>b.t==t);
const unlocked=(t,up)=>t==0||!!up[unlockNode(t)+'.0'];
const modsOf=up=>{const m=Array.from({length:NT},()=>({}));TREE.forEach((b,bi)=>{if(b.t>=0)b.s.forEach((s,i)=>{if(up[bi+'.'+i])for(const k in s[2])m[b.t][k]=(m[b.t][k]||1)*s[2][k]})});return m};
// Solo-only progression. Never change sim.js: friend matches share that simulation.
const CAMPAIGN=[
 ['Outnumbered',18,'Five volunteers. Fight, earn relief gold, then recruit a bigger army.'],
 ['River recruits',34,'Keep a solid front line while crossing the river.'],
 ['High ground',55,'Add archers behind your infantry. Keep shooters below 25% of army value.'],
 ['Through the mire',85,'Swamp hides troops from shots, but slows every advance.'],
 ['Heavy footsteps',125,'A heavy enemy arrives. Invest in damage or bring its counter.'],
 ['Mountain teeth',180,'Tight approaches reward a durable front line.'],
 ['Forest ambush',250,'Use tree cover to protect the approach.'],
 ['Twin threats',340,'A wider army needs support on both flanks.'],
 ['The crossing',450,'A narrow bridge makes area damage valuable.'],
 ['Bogged down',590,'Buy upgrades as well as bodies. Your troops always return.'],
 ['Take the ridge',750,'Fast flankers can reach vulnerable ranged troops.'],
 ['Broken stone',940,'Choose a formation that can move around the crags.'],
 ['Around the lake',1160,'Two fronts. Do not leave your support isolated.'],
 ['The long climb',1410,'A King and Rings can strengthen a compact army.'],
 ['Three fronts',1690,'Split your force between the three lanes, or copy a second battle group.'],
 ['Swamp offensive',2000,'Durable troops buy time for your support.'],
 ['Hold the forest',2350,'Use cover; do not rely on shooter spam.'],
 ['Needle ridge',2740,'Charge the back line before it can pick you apart.'],
 ['Causeway',3170,'Upgrade your area attackers for this choke point.'],
 ['Flooded ranks',3640,'Spend your reserve gold before the final stretch.'],
 ['Three bridges',4160,'Several crossings reward a balanced, spread army.'],
 ['Island siege',4730,'Recruit reinforcements and keep your heavy units supported.'],
 ['Great bridge',5350,'A concentrated enemy line. Area attacks earn their keep.'],
 ['Skull island',6020,'Mix counters and upgrades; raw numbers alone get costly.'],
 ['Last stronghold',6750,'The final army. Spend, deploy, and take the campaign.']
].map(([name,budget,hint],i)=>({name,budget,hint,map:i}));
const campaignBudget=l=>CAMPAIGN[Math.max(0,Math.min(24,l-1))].budget;
const campaignMap=l=>CAMPAIGN[Math.max(0,Math.min(24,l-1))].map;
function campaignEnemy(l,blk){
 const b=campaignBudget(l),from=[1,1,3,4,5,6,7,8,10,12];
 const w=[.34,.27,.14,.12,.09,.1,.04,.05,.07,.06].map((v,t)=>l<from[t]?0:v*(.8+((l*17+t*13)%19)/40));
 const total=w.reduce((a,v)=>a+v,0),c=w.map((v,t)=>Math.floor(b*v/total/U[t].cost));
 if(l==1){c.fill(0);c[0]=12;c[1]=2}
 c[KING]=l>=8?1:0;
 const a=arrange(c,['line','deep','wedge','flanks'][(l-1)%4]).map(u=>({...u,team:1,x:W-u.x,y:H-u.y}));
 return blk?settle(a,blk,1):a;
}
// Relief depends on the army actually deployed, so one empty/cheap troop cannot
// farm late-level grants. Recruits persist; defeat never removes your investment.
const reward=(worth,won,first,level,up,deployed=5)=>Math.round(
 (worth*.20+(won?campaignBudget(level)*(first?(level<=16?.30:.22):.06):
  Math.max(4,Math.min(campaignBudget(level)*.3,deployed*.3)))+
  (!won&&level==1?20:0))*
 (1+[0,1,2].reduce((a,i)=>a+(up['11.'+i]?.2:0),0)));
const enemyMods=l=>Array.from({length:NT},()=>({hp:1+.014*(l-1)+(Math.max(0,l-16)*.012+(l==25?.14:0)),dmg:1+.014*(l-1)+(Math.max(0,l-16)*.012+(l==25?.14:0))}));
// Existing saves keep their army, purchases, gold and unlocked levels.
function migrateCampaign(old){
 const base=JSON.parse(JSON.stringify(START));
 if(!old||!Array.isArray(old.own)||old.own.length!=10)return base;
 const s={...base,...old,own:old.own.map((n,t)=>Math.max(0,Math.min(CAP[t],Math.floor(Number(n)||0))))};
 s.gold=Math.max(0,Math.floor(Number(s.gold)||0));s.up=s.up&&typeof s.up=='object'?s.up:{};
 s.open=Math.max(1,Math.min(LEVELS,Math.floor(Number(s.open)||1)));
 s.level=Math.max(1,Math.min(s.open,Math.floor(Number(s.level)||1)));
 s.cleared={...s.cleared};s.attempts={...s.attempts};
 if(old.campaign!==1){for(let n=1;n<s.open;n++)s.cleared[n]=1;s.map=null;s.migrated=true}
 s.campaign=1;return s;
}
// Deliberately crooked branches: stable positions, irregular lengths and bends.
const TREE_POS=[
 [[43,35],[35,22],[24,26]],[[59,37],[70,30],[65,15]],
 [[65,49],[80,43],[90,31]],[[62,62],[77,67],[88,57]],
 [[53,72],[63,84],[77,89]],[[38,64],[27,74],[32,90]],
 [[27,54],[15,62],[10,78]],[[29,41],[17,34],[8,20]],
 [[47,22],[42,10],[55,7]],[[78,17],[88,10],[92,21]],
 [[43,83],[48,93],[58,95]],[[16,47],[7,43],[6,57]]
];
if(typeof module!='undefined')Object.assign(module.exports,{LEVELS,START,CAP,TREE,TREE_POS,nodeCost,unlockNode,unlocked,recruitCost,RECRUIT_SCALE,modsOf,enemyMods,reward,CAMPAIGN,campaignBudget,campaignMap,campaignEnemy,migrateCampaign});
