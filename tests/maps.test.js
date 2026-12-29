// Swamp and mountain rules, on every map and many random shapes.
const assert=require('assert');const {shore,settle,Sim,U,makeMap,MAPS,arrange,W,H,DEPLOY,T,FOREVER}=require('../src/sim.js');
const flip=l=>l.map(u=>({...u,team:1,x:W-u.x,y:H-u.y})),mid=(ter,x0,x1,y0,y1,t)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)ter[y*W+x]=t;return ter};
assert.equal(MAPS.length,20);assert.equal(new Set(MAPS.map(m=>m.id)).size,20);
// 5,000 circles a side fit, and every open square can be walked to from every other
let low=1e9;for(let i=0;i<MAPS.length;i++)for(let seed=0;seed<40;seed++){const m=makeMap(i,seed),b=shore(m);let open=0,all=0,first=-1;for(let c=0;c<W*H;c++)if(!b[c]){all++;if(first<0&&c>W)first=c;const x=c%W,y=c/W|0;if(y<DEPLOY&&y>0&&x>0&&x<W-1)open++}
 low=Math.min(low,open);assert(open>5050,MAPS[i].n+' room '+open);const seen=new Uint8Array(W*H),q=[first];seen[first]=1;for(let z=0;z<q.length;z++){const c=q[z],x=c%W;for(const n of[x?c-1:-1,x<W-1?c+1:-1,c-W,c+W])if(n>=0&&n<W*H&&!b[n]&&!seen[n]){seen[n]=1;q.push(n)}}
 // specks of land shut inside a lake or range don't matter, a cut-off army does
 assert(q.length>all*.985,`${MAPS[i].n} seed ${seed} is cut in two: ${q.length} of ${all}`)}console.log('least room per side',low);
// swamp: same walk, much slower
{const t=ter=>{const s=new Sim([{t:1,team:0,x:80,y:20},{t:1,team:1,x:80,y:99,o:{h:FOREVER,m:null}}],ter,1);while(s.y[0]<60&&s.time<250)s.step();return s.time},a=t(new Uint8Array(W*H)),b=t(mid(new Uint8Array(W*H),0,W,25,55,T.SWAMP));console.log('walk',a.toFixed(0)+'s, through swamp',b.toFixed(0)+'s');assert(b>a*2)}
// no shot crosses a mountain: shooters on hold either side of a wall never hurt each other; without the wall they do
for(const t of[2,6,7,9]){const run=ter=>{const hold={h:FOREVER,m:null},s=new Sim([...Array(12)].flatMap((_,i)=>[{t,team:0,x:60+i*3,y:40,o:hold},{t,team:1,x:60+i*3,y:t==6?50:60,o:hold}]),ter,3);while(s.time<20&&s.over<0)s.step();return s.dealt[0]+s.dealt[1]};
 assert.equal(run(mid(new Uint8Array(W*H),40,120,t==6?43:47,t==6?47:53,T.ROCK)),0,U[t].n+' shot through a mountain');assert(run(new Uint8Array(W*H))>0,U[t].n)}console.log('no shots through mountains');
// everyone walks round and the fight still ends, with big and small armies
for(let i=0;i<MAPS.length;i++){let slow=0,worst=0,n=0,wins=[0,0,0],tmax=0,out='';for(let seed=1;seed<4;seed++){const m=makeMap(i,seed),b=shore(m),c=seed==3?[600,150,150,60,8,40,8,30,6,6,1]:[60,20,20,10,1,8,2,4,1,1,1],a=settle(arrange(c),b,0),e=settle(flip(arrange(c)),b,1);assert.equal(a.length,arrange(c).length,MAPS[i].n);
 const s=new Sim([...a,...e],m,seed);while(s.over<0){const t=performance.now();s.step();const d=performance.now()-t;slow+=d;worst=Math.max(worst,d);n++;s.ev.length=0;if(s.tick%30==0)for(let q=0;q<s.n;q++)assert(s.hp[q]<=0||m[(s.y[q]|0)*W+(s.x[q]|0)]%3!=2,'standing in water or rock on '+MAPS[i].n)}
 wins[s.over]++;tmax=Math.max(tmax,s.time);out+=s.time.toFixed(0)+'s '}assert(tmax<290,MAPS[i].n+' never ends');console.log(MAPS[i].n.padEnd(14),out,'step ms',(slow/n).toFixed(2),'worst',worst.toFixed(0))}
