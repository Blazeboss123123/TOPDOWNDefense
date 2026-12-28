const {Sim,U,makeMap,makeEnemy,W,H,DEPLOY}=require('../src/sim.js');
const block=(t,n,team)=>{const o=[],c=20;for(let i=0;i<n;i++){const g=Math.max(1,U[t].r*2);o.push({t,team,x:80+((i%c)-c/2+.5)*g,y:team?56+(i/c|0)*g:44-(i/c|0)*g})}return o};
const flat=new Uint8Array(W*H);
const fight=(u,ter,max=180)=>{const s=new Sim(u,ter,3);while(s.over<0&&s.time<max)s.step(1/30);
 for(let i=0;i<s.n;i++)if(!Number.isFinite(s.x[i]+s.y[i]+s.hp[i]))throw 'NaN '+U[s.t[i]].k;return s};
// equal gold, each piece in front of Drops, against the same gold of Drops
for(let t=1;t<U.length;t++){const g=360,aid=U[t].kind=='aid'||U[t].k=='glass'||U[t].k=='quill'||U[t].k=='leaf',own=aid?.3:.6;
 const a=block(t,Math.round(g*own/U[t].cost),0);if(aid)a.forEach(u=>u.y-=14);
 const b=block(0,Math.round(g*(1-own)),0);if(!aid)b.forEach(u=>u.y-=12);
 const s=fight([...a,...b,...block(0,g,1)],flat);
 console.log(U[t].k.padEnd(8),'win',s.over,'t',s.time.toFixed(0),'left',s.cnt.join('/'))}
for(let sd=1;sd<=4;sd++){const m=makeMap(sd),e=makeEnemy(sd,600);const me=makeEnemy(sd+50,600).map(u=>({...u,team:0,y:H-u.y}));const s=fight([...me,...e],m,240);console.log('map',sd,'n',me.length,e.length,'win',s.over,'t',s.time.toFixed(0),s.cnt.join('/'))}
const big=[];for(let k=0;k<2;k++)for(let i=0;i<3000;i++)big.push({t:i%60<40?0:i%16,team:k,x:5+(i%150),y:k?56+(i/150|0)*1.6:44-(i/150|0)*1.6});
const s=new Sim(big,makeMap(2));let worst=0,t0=performance.now(),q=0;while(s.time<25&&s.over<0){const a=performance.now();s.step(1/30);worst=Math.max(worst,performance.now()-a);q++}
console.log('6000 units: avg ms/step',((performance.now()-t0)/q).toFixed(2),'worst',worst.toFixed(1),s.cnt);
