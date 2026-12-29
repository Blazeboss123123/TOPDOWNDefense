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
// Each level fields one themed army (mix = share of its value per troop) that is worth more than the
// budget you may deploy, so owning more troops never wins by itself: the right counters do.
// budget is tuned by tests/balance.js. [name, enemy value, your budget, mix, formation, hint]
const CAMPAIGN=[
 ['Outnumbered',18,22,{0:12,1:6},'line','Five volunteers. Fight, earn relief gold, then recruit up to the budget.'],
 ['River recruits',32,30,{0:.5,1:.5},'line','Same budget pressure from here on: what you bring matters more than how much you own.'],
 ['The swarm',46,42,{0:.8,2:.2},'line','A crowd of Circles. One wide swing hits many of them.'],
 ['Wall in the mire',50,56,{1:.6,5:.25,2:.15},'deep','A wall of Squares. Something precise punches through it.'],
 ['Hoofbeats',93,72,{3:.65,5:.35},'flanks','Diamonds charge from both sides. Give them something solid to hit.'],
 ['Mountain teeth',95,88,{1:.5,2:.2,5:.3},'deep','Archers behind a wall. Select a group and use Send to so it goes around.'],
 ['Forest ambush',193,110,{5:.45,1:.3,2:.25},'line','Crescents shred crowds. Stay out of their reach.'],
 ['Heavy footsteps',195,140,{4:.55,0:.45},'line','Heptagons crush groups. Bring something heavier.'],
 ['The crossing',233,175,{4:.5,2:.22,1:.28},'deep','Slow heavies on a narrow bridge. Do not feed them small troops.'],
 ['Bogged down',265,215,{1:.75,7:.25},'line','Needles behind Squares. Rings shrug off Needles.'],
 ['Take the ridge',440,255,{3:.55,5:.3,6:.15},'flanks','Fast flankers with Rings. Use Wait to hold a reserve back until they arrive.'],
 ['Broken stone',430,300,{8:.55,2:.22,0:.23},'line','Octagons barely move. Hit them from where they cannot reach.'],
 ['Around the lake',485,340,{0:.7,6:.2,2:.1},'flanks','A boosted swarm on two fronts. The Rings are the weak point.'],
 ['The long climb',590,385,{9:.24,1:.76},'deep','Shells rain on anything that bunches up. Spread out and close in.'],
 ['Three fronts',692,430,{3:.4,5:.42,6:.18},'flanks','They come down the sides. Decide which lane you can afford to lose.'],
 ['Swamp offensive',631,480,{8:.45,7:.23,1:.32},'line','A fortress with snipers. Break one part of it first.'],
 ['Hold the forest',775,540,{5:.5,2:.22,6:.13,1:.15},'wedge','Every arc hits a crowd. Pick them off from cover.'],
 ['Needle ridge',656,600,{7:.24,3:.46,0:.3},'flanks','Snipers behind a cavalry screen. Use Wait and Send to to time your own charge.'],
 ['Causeway',1013,660,{4:.65,9:.2,6:.15},'deep','Heavies in a column with shells behind. One thing beats Heptagons.'],
 ['Flooded ranks',840,730,{0:.5,1:.27,9:.23},'line','Endless infantry under a barrage. Sweep them and silence the guns.'],
 ['Three bridges',1185,800,{3:.45,4:.4,6:.15},'flanks','Cavalry and heavies share the crossings. Match each lane.'],
 ['Island siege',1180,870,{8:.5,9:.24,1:.26},'line','A dug-in fortress. A head-on push will fail.'],
 ['Great bridge',1168,940,{4:.3,3:.35,8:.15,9:.2},'flanks','Heavies with a cavalry escort and shells behind. Every point of budget has to counter something.'],
 ['Skull island',1040,1020,{5:.3,3:.3,7:.22,6:.18},'flanks','Three problems at once. Solve them in the right order.'],
 ['Last stronghold',1280,1100,{0:.18,1:.13,2:.1,3:.12,4:.13,5:.12,6:.06,8:.1,9:.06},'flanks','Everything they have. Use everything you have learned.']
].map(([name,force,budget,mix,kind,hint],i)=>({name,force,budget,mix,kind,hint,map:i}));
const levelOf=l=>CAMPAIGN[Math.max(0,Math.min(24,l-1))];
const campaignBudget=l=>levelOf(l).budget;
const campaignForce=l=>levelOf(l).force;
const campaignMap=l=>levelOf(l).map;
function campaignEnemy(l,blk){
 const L=levelOf(l),c=Array(NT).fill(0),king=l>=8&&l%2==0||l==25,b=L.force-(king?U[KING].cost:0),total=Object.values(L.mix).reduce((a,v)=>a+v,0);
 for(const t in L.mix)c[t]=Math.max(1,Math.round(b*L.mix[t]/total/U[t].cost));
 if(king)c[KING]=1;
 const a=arrange(c,L.kind).map(u=>({...u,team:1,x:W-u.x,y:H-u.y}));
 return blk?settle(a,blk,1):a;
}
// Relief depends on the army actually deployed, so one empty/cheap troop cannot
// farm late-level grants. Recruits persist; defeat never removes your investment.
const reward=(worth,won,first,level,up,deployed=5)=>Math.round(
 (worth*.20+(won?campaignForce(level)*(first?(level<=16?.30:.22):.06):
  Math.max(4,Math.min(campaignForce(level)*.3,deployed*.3)))+
  (!won&&level==1?20:0))*
 (1+[0,1,2].reduce((a,i)=>a+(up['11.'+i]?.2:0),0)));
const enemyMods=l=>Array.from({length:NT},()=>({hp:1+.014*(l-1)+(Math.max(0,l-16)*.012),dmg:1+.014*(l-1)+(Math.max(0,l-16)*.012)}));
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
if(typeof module!='undefined')Object.assign(module.exports,{LEVELS,START,CAP,TREE,TREE_POS,nodeCost,unlockNode,unlocked,recruitCost,RECRUIT_SCALE,modsOf,enemyMods,reward,CAMPAIGN,campaignBudget,campaignForce,campaignMap,campaignEnemy,migrateCampaign});
