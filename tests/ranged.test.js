// Ranged spam against sensible armies of the same cost, on every map. Prints how often the spam wins.
const {shore,settle,Sim,U,makeMap,MAPS,arrange,W,H}=require('../src/sim.js');
const G=+process.argv[2]||900,buy=o=>{const c=Array(11).fill(0);for(const t in o)c[t]=Math.round(G*o[t]/U[t].cost);return c},flip=l=>l.map(u=>({...u,team:1,x:W-u.x,y:H-u.y}));
const spam={archers:{2:1},needles:{7:1},cannons:{9:1},'all ranged':{2:.4,7:.35,9:.25},'ranged+wall':{1:.2,2:.35,7:.3,9:.15}};
const foe={melee:{0:.3,1:.3,3:.25,5:.15},charge:{0:.4,3:.6},mixed:{0:.2,1:.25,2:.15,3:.2,5:.1,7:.05,6:.05}};
const tot={},maps={};for(let i=0;i<MAPS.length;i++){const m=makeMap(i,1),b=shore(m);for(const s in spam)for(const f in foe){const a=settle(arrange(buy(spam[s])),b,0),e=settle(flip(arrange(buy(foe[f]))),b,1),g=new Sim([...a,...e],m,i+1);while(g.over<0){g.step();g.ev.length=0}
 const w=g.over==0?1:0;(tot[s]=tot[s]||{})[f]=((tot[s]||{})[f]||0)+w;maps[MAPS[i].n]=(maps[MAPS[i].n]||0)+w}}
console.log('spam wins out of',MAPS.length,'maps');for(const s in tot)console.log(s.padEnd(12),JSON.stringify(tot[s]));
console.log('by map, out of 15:',Object.entries(maps).map(([k,v])=>k+' '+v).join(', '));
