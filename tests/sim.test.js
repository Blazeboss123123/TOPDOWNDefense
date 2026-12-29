const assert=require('assert');const {shore,settle,Sim,U,COUNTERS,makeMap,makeEnemy,arrange,W,H,FOREVER,levelMap,MAPS}=require('../src/sim.js');
const flat=new Uint8Array(W*H);
const army=(t,gold,team)=>{const c=Array(11).fill(0);c[t]=Math.max(1,Math.round(gold/U[t].cost));return arrange(c,'line').map(u=>U[t].rng>20?{...u,y:Math.max(3,u.y-22)}:u).map(u=>team?{...u,team:1,x:W-u.x,y:H-u.y}:u)};
const fight=(u,ter=flat,opt)=>{const s=new Sim(u,ter,3,opt);while(s.over<0)s.step();for(let i=0;i<s.n;i++)assert(Number.isFinite(s.x[i]+s.y[i]+s.hp[i]));return s};
let bad=0;const left=(s,k)=>(100*s.cnt[k]/s.start[k]).toFixed(0)+'%';
// a counter must win at equal gold, from either side (shooters start behind the line, where you'd put them)
for(const gold of[240,900])COUNTERS.beats.forEach((b,t)=>{for(const k of[0,1]){const s=fight([...army(k?b:t,gold,0),...army(k?t:b,gold,1)],flat,{freeFire:1}),ok=s.over==k;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',gold,U[t].n,'beats',U[b].n,left(s,k),s.time.toFixed(0)+'s')}});
// king: same troops with him beat the same gold without him
{const z=[0,0,0,0,0,0,0],c=[120,40,30,...z,1],d=[160,40,30,...z,0];const s=fight([...arrange(c),...arrange(d).map(u=>({...u,team:1,x:W-u.x,y:H-u.y}))]);console.log('king side wins',s.over,s.cnt);if(s.over)bad++}
// orders
{const a=army(0,60,0),o={h:5,m:[20,50,30,70]},far=[{t:1,team:1,x:150,y:97,o:{h:FOREVER,m:null}}];a.forEach(u=>u.o=o);const s=new Sim([...a,...far],flat,1);const y0=s.y[0],x0=s.x[0];
 while(s.time<4.9)s.step();assert(Math.abs(s.y[0]-y0)<1.5,'holds');let got=0,hx=s.x[60],hy=s.y[60];while(s.over<0&&s.time<60){s.step();let cx=0,cy=0;for(let i=0;i<60;i++){cx+=s.x[i]/60;cy+=s.y[i]/60}if(Math.hypot(cx-30,cy-70)<4)got=s.time;}
 assert(got,'march arrives');assert(s.over==0,'then charges on its own');console.log('orders ok, arrived',got.toFixed(1))}
{const s=new Sim([...army(0,20,0).map(u=>({...u,o:0})),{t:1,team:1,x:150,y:97}],flat,1);s.cmd(0,{k:'o',ids:[0,20,-1,999],h:FOREVER});assert(s.st[0]==1&&s.st[20]==0,'cannot order enemy');s.cmd(0,{k:'c',ids:[0]});assert(s.st[0]==0)}
// ambush: archers walk round to the enemy's back corner before the fight, lie in wait, then attack
{const u=[...arrange([200,120,0]).map(q=>({...q,o:null})),...army(2,60,0).map(q=>({...q,o:null}))],o={h:0,m:[2,60,14,88],w:12},ar=u.filter(q=>q.t==2);ar.forEach(q=>q.o=o);const s=new Sim([...u,...army(1,700,1)],flat,2);const id=u.findIndex(q=>q.t==2);let arrive=0,leave=0;
 while(s.over<0&&s.time<120&&!leave){s.step();if(!arrive&&s.st[id]==4){arrive=s.time;assert(Math.hypot(s.x[id]-14,s.y[id]-88)<14,'at the corner')}if(arrive&&s.st[id]==0)leave=s.time}if(!(leave-arrive>8))console.log('DBG',arrive,leave,s.time,s.over,s.cnt,s.hp[id],s.st[id]);assert(arrive&&leave-arrive>8,'lies in wait');console.log('ambush: arrives',arrive.toFixed(0)+'s, attacks',leave.toFixed(0)+'s')}
// two copies fed the same commands stay identical
{const mk=()=>new Sim([...arrange([200,80,60,20,3,20,4,8,2,2,1]),...makeEnemy(6)],makeMap(6),9),a=mk(),b=mk();for(let i=0;i<1500;i++){if(i==90)for(const s of[a,b])s.cmd(0,{k:'o',ids:[1,2,3],h:3,m:[40,40,60,60]});a.step();b.step();a.ev.length=b.ev.length=0}assert.equal(a.hash(),b.hash());console.log('lockstep ok')}
for(const l of[1,2,3,5,8,12,16,20]){const m=makeMap(levelMap(l),l),b=shore(m),e=makeEnemy(l,b),s=fight([...settle(arrange([100,30,30,12,1,8,2,3,1,1,1]),b,0),...e],m);assert(s.time<295,'level '+l+' ends');console.log('level',l,'enemy',e.length,'starter army wins',s.over==0,s.cnt.join('/'),s.time.toFixed(0)+'s')}
{const c=[1500,700,600,150,6,60,12,40,6,6,1],u=arrange(c),v=u.map(q=>({...q,team:1,x:W-q.x,y:H-q.y})),s=new Sim([...u,...v],makeMap(2));let w=0,q=0,t0=performance.now();while(s.time<25&&s.over<0){const a=performance.now();s.step();s.ev.length=0;w=Math.max(w,performance.now()-a);q++}assert(1);console.log(s.n,'units: ms/step',((performance.now()-t0)/q).toFixed(2),'worst',w.toFixed(1))}
for(let i=0;i<MAPS.length;i++){const m=makeMap(i,5);for(let c=0;c<m.length;c++)assert.equal(m[c],m[m.length-1-c],MAPS[i].n+' is fair to both sides')}console.log('maps fair');
// nobody ever stands in water, everyone finds a way round, and orders across a river still arrive
for(let i=0;i<MAPS.length;i++){const m=makeMap(i,2),b=shore(m),c=[60,20,20,10,1,8,2,4,1,1,1],a=settle(arrange(c),b,0),e=settle(arrange(c).map(u=>({...u,team:1,x:W-u.x,y:H-u.y})),b,1),o={h:0,m:[80,50,80,80]};assert.equal(a.length,arrange(c).length);a.slice(0,30).forEach(u=>u.o=o);
 const s=new Sim([...a,...e],m,4);while(s.over<0){s.step();if(s.tick%20==0)for(let q=0;q<s.n;q++)assert(s.hp[q]<=0||m[(s.y[q]|0)*W+(s.x[q]|0)]%3!=2,'in water or a mountain')}assert(s.time<200,MAPS[i].n+' battle ends');console.log(MAPS[i].n.padEnd(12),s.time.toFixed(0)+'s',s.cnt.join('/'))}
{const m=makeMap(1,2),b=shore(m),a=settle(arrange([40]),b,0),o={h:0,m:[60,50,60,75]};a.forEach(u=>u.o=o);const s=new Sim([...a,{t:1,team:1,x:155,y:97,o:{h:FOREVER,m:null}}],m,4);let ok=0;while(s.time<70&&!ok){s.step();let x=0,y=0;for(let i=0;i<40;i++){x+=s.x[i]/40;y+=s.y[i]/40}ok=Math.hypot(x-60,y-75)<7}assert(ok,'march round the river');console.log('march round water',s.time.toFixed(0)+'s')}

// troops stay side by side in the thick of a fight
{const c=[200,60,30,12,3,16,4,8,2,2,1],s=new Sim([...arrange(c,'deep'),...arrange(c,'deep').map(u=>({...u,team:1,x:W-u.x,y:H-u.y}))],flat,2);let pairs=0,deep=0,worst=0;while(s.over<0&&s.time<40){s.step();if(s.tick%30)continue;for(let i=0;i<s.n;i++)if(s.hp[i]>0)for(let j=i+1;j<s.n;j++)if(s.hp[j]>0){const r=U[s.t[i]].r+U[s.t[j]].r,d=Math.hypot(s.x[i]-s.x[j],s.y[i]-s.y[j]);if(d<r){pairs++;const q=1-d/r;worst=Math.max(worst,q);if(q>.15)deep++}}}
 console.log('overlaps deeper than 15%:',deep,'of',pairs,'touching pairs, worst',(worst*100).toFixed(0)+'%')}
// end-of-battle stats add up
{const c=[100,40,30,10,1,10,2,6,1,1,1],s=fight([...arrange(c),...arrange(c,'deep').map(u=>({...u,team:1,x:W-u.x,y:H-u.y}))]),[a,b]=s.stats();for(const[p,q]of[[a,b],[b,a]]){assert.equal(p.kills,q.lost);assert.equal(p.lost+s.cnt[p==a?0:1],s.start[p==a?0:1]);assert(p.best>=0);assert.equal(q.spent-q.value,s.worth[p==a?0:1])}
 for(const k of[0,1]){let gone=0;for(let i=0;i<s.n;i++)if(s.team[i]!=k)gone+=s.mx[i]-Math.max(0,s.hp[i]);assert(Math.abs(gone-s.dealt[k])<gone*.001,'damage is the health the enemy lost')}console.log('stats',JSON.stringify([a,b]))}
if(bad)throw Error(bad+' balance checks failed');
