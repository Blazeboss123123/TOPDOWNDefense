// What carries over between solo battles: levels, gold, recruits and the upgrade tree. No DOM.
const LEVELS=20,START={own:[110,30,30,12,1,8,2,3,1,1],gold:40,up:{},level:1,open:1},CAP=[1200,600,500,250,25,150,40,120,25,25];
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
const nodeCost=(b,i)=>TREE[b].c*[1,3,8][i];
const modsOf=up=>{const m=Array.from({length:NT},()=>({}));TREE.forEach((b,bi)=>{if(b.t>=0)b.s.forEach((s,i)=>{if(up[bi+'.'+i])for(const k in s[2])m[b.t][k]=(m[b.t][k]||1)*s[2][k]})});return m};
const reward=(worth,won,first,level,up)=>Math.round((worth*.42+(won?levelBudget(level)*(first?.4:.12):0))*(1+[0,1,2].reduce((a,i)=>a+(up[11+'.'+i]?.2:0),0)));
// later enemies are upgraded too
const enemyMods=l=>Array.from({length:NT},()=>({hp:1+.035*(l-1),dmg:1+.035*(l-1)}));
if(typeof module!='undefined')Object.assign(module.exports,{LEVELS,START,CAP,TREE,nodeCost,modsOf,enemyMods,reward});
