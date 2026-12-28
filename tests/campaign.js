// Plays the solo levels with a simple player: buy upgrades and recruits, line up, fight. Shows how the difficulty climbs.
const S=require('../src/sim.js');Object.assign(globalThis,{NT:11,levelBudget:S.levelBudget});const P=(()=>{const m={exports:{}};new Function('module','NT','levelBudget',require('fs').readFileSync(__dirname+'/../src/progress.js','utf8'))(m,11,S.levelBudget);return m.exports})();
const st=JSON.parse(JSON.stringify(P.START));let fights=0;
for(let lv=1;lv<=(+process.argv[2]||P.LEVELS);lv++){let tries=0,won=false;while(!won&&tries<25){tries++;fights++;
  // half on upgrades (cheapest first), rest on troops in a fixed mix
  for(let buy=true,pot=st.gold*.5;buy;){buy=false;let b=null;P.TREE.forEach((t,i)=>{for(let j=0;j<3;j++)if(!st.up[i+'.'+j]){const c=P.nodeCost(i,j);if(!b||c<b.c)b={k:i+'.'+j,c};break}});if(b&&b.c<=pot){st.up[b.k]=1;st.gold-=b.c;pot-=b.c;buy=true}}
  for(let q=0,idle=0;idle<10;q++){const t=[1,2,3,0,5,7,8,4,9,6][q%10];if(st.own[t]<P.CAP[t]&&st.gold>=S.U[t].cost){st.own[t]++;st.gold-=S.U[t].cost;idle=0;if(t==0)for(let z=0;z<4&&st.gold>0;z++){st.own[0]++;st.gold--}}else idle++}
  const c=[...st.own.slice(0,10),1];c[0]--;let u=S.arrange(c,['line','deep','flanks'][tries%3]);u=S.settle(u,S.shore(S.makeMap(S.levelMap(lv),lv)),0);
  const e=S.makeEnemy(lv,S.shore(S.makeMap(S.levelMap(lv),lv)));const s2=new S.Sim([...u,...e],S.makeMap(S.levelMap(lv),lv),fights,{mods:[P.modsOf(st.up),P.enemyMods(lv)]});while(s2.over<0){s2.step();s2.ev.length=0}won=s2.over==0;st.gold+=P.reward(s2.worth[0],won,won,lv,st.up);if(won)console.log('level',lv,'enemy',e.length,'mine',u.length,'tries',tries,'left',s2.cnt[0],'upgrades',Object.keys(st.up).length,'t',s2.time.toFixed(0))}
 if(!won){console.log('stuck on',lv);break}}
