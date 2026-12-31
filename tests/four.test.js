// Four-player matches: maps, battles and the message relay.
const assert=require('assert'),{spawn}=require('child_process');const{shore,settle,Sim,U,makeMap,MAPS4,zone,Z4,W,H,FOREVER}=require('../src/sim.js');
const COUNT=[60,20,16,8,1,6,2,4,1,1,1];
// a block of troops laid out for the bottom left corner, then mirrored into the other three
const corner=c=>{const o=[];let x=60,y=34,row=0;for(const t of[1,0,5,8,4,10,3,6,2,7,9])for(let i=0;i<c[t];i++){const f=U[t].f;if(x-f<6){x=60;y-=row;row=0}o.push({t,x:x-f/2,y:y-f/2});x-=f;row=Math.max(row,f)}return o};
const armies=(b,c=COUNT)=>[0,1,2,3].flatMap(k=>{const z=zone(k,1),l=corner(c).map(u=>({...u,team:k,x:z[0]>1?W-u.x:u.x,y:k&1?H-u.y:u.y})),s=settle(l,b,k,z);assert.equal(s.length,l.length,'army fits');for(const u of s)assert(u.x>z[0]&&u.x<z[2]&&u.y>z[1]&&u.y<z[3]);return s});
MAPS4.forEach((M,i)=>{const id=100+i;
 for(let seed=0;seed<40;seed++){const m=makeMap(id,seed),b=shore(m);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=m[y*W+x];assert(v==m[y*W+W-1-x]&&v==m[(H-1-y)*W+x],M.n+' same in every corner')}
  const z=zone(0,1);let room=0,all=0,first=-1;for(let c=0;c<W*H;c++)if(!b[c]){all++;const x=c%W,y=c/W|0;if(x>=z[0]&&x<z[2]&&y>=z[1]&&y<z[3]){room++;if(first<0)first=c}}assert(room>=2000,M.n+' room '+room);
  const seen=new Uint8Array(W*H),q=[first];seen[first]=1;for(const c of q){const x=c%W;for(const n of[x?c-1:-1,x<W-1?c+1:-1,c-W,c+W])if(n>=0&&n<W*H&&!b[n]&&!seen[n]){seen[n]=1;q.push(n)}}assert(q.length>all*.985,`${M.n} ${seed} cut in two ${q.length} of ${all}`);assert(seen[50*W+80],M.n+' middle can be reached')}
 const wins=[0,0,0,0,0];let t=0;for(let s=1;s<=24;s++){const m=makeMap(id,s%4),z=new Sim(armies(shore(m)),m,s,{teams:4});while(z.over<0){z.step();z.ev.length=0}wins[z.over]++;t=Math.max(t,z.time);
  const st=z.stats();assert.equal(st.reduce((a,q)=>a+q.kills,0),st.reduce((a,q)=>a+q.lost,0),'every loss is somebody\'s kill');if(z.over<4)assert(st.every((q,k)=>k==z.over||q.value==0)||z.time>300)}
 console.log(M.n,'equal armies, wins per corner',wins.slice(0,4).join(' '),'longest',t.toFixed(0)+'s');assert(Math.max(...wins)<15&&t<290)});
{const m=makeMap(100,1),mk=()=>new Sim(armies(shore(m)),m,5,{teams:4}),a=mk(),b=mk();for(let i=0;i<900;i++){if(i==60)for(const s of[a,b])s.cmd(3,{k:'o',ids:[...Array(a.n).keys()],h:0,m:[80,50,80,50]});a.step();b.step()}assert.equal(a.hash(),b.hash());assert(!a.st.slice(0,50).some(Boolean),'nobody can order another army');console.log('two copies stay identical')}
{const m=makeMap(101,1),big=new Sim(armies(shore(m),[500,150,120,40,6,30,8,20,4,4,1]),m,1,{teams:4});let w=0,n=0,q=0;while(big.over<0&&big.time<40){const p=performance.now();big.step();const d=performance.now()-p;w=Math.max(w,d);q+=d;n++;big.ev.length=0}console.log(big.n,'troops, step ms',(q/n).toFixed(1),'worst',w.toFixed(0))}
// ---- relay ----
(async()=>{const port=3900+Math.floor(Math.random()*90),srv=spawn('node',[__dirname+'/../server.js'],{env:{...process.env,PORT:port,AWAY_MS:400}}),{WebSocket}=require('../vendor/ws');process.on('exit',()=>srv.kill());await new Promise(r=>srv.stdout.once('data',r));
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),dial=(o,c={id:Math.random()+'',got:0,sent:0,in:[],all:[]})=>new Promise(r=>{const w=c.w=new WebSocket(`ws://localhost:${port}/play`,{origin:`http://localhost:${port}`});w.on('open',()=>w.send(JSON.stringify({k:'in',room:'t',id:c.id,got:c.got,...o})));w.on('message',d=>{const m=JSON.parse(d);c.all.push(m);if(m.n){assert.equal(m.n,++c.got,'no gaps');c.in.push([m.f,m.d])}if(m.k=='ok'){c.ok=m;r(c)}if(m.k=='no')r(m.why)});c.tx=d=>w.send(JSON.stringify({n:++c.sent,d}))});
 const h=await dial({host:true,size:4}),a=await dial({}),b0=await dial({});b0.w.send('{"k":"bye"}');await wait(50);const b=await dial({}),c=await dial({});await wait(50);
 assert.deepEqual([h,a,b,c].map(x=>x.ok.me+'/'+x.ok.size),['0/4','1/4','2/4','3/4']);assert.deepEqual(h.all.filter(m=>m.k=='seats').pop().on,[1,1,1,1]);assert.equal(await dial({}),'full');
 h.tx('one');a.tx('two');await wait(60);assert.deepEqual(b.in,[[0,'one'],[1,'two']]);assert.deepEqual(h.in,[[1,'two']]);
 b.w.close();await wait(60);assert(h.all.some(m=>m.k=='away'&&m.p==2));c.tx('three');h.tx('four');await dial({back:true},b);await wait(60);assert.deepEqual(b.in.slice(2).map(x=>x[1]).sort(),['four','three'],'nothing lost while away');
 c.tx('last');c.w.close();await wait(700);for(const x of[h,a,b])assert.deepEqual(x.in.slice(-2),[[3,'last'],[3,'{"k":"left"}']]);assert.equal(await dial({}),'full','a match under way has no free seats');
 a.w.send('{"k":"bye"}');await wait(50);assert.deepEqual(b.in.slice(-1),[[1,'{"k":"left"}']]);h.w.send('{"k":"bye"}');await wait(50);assert(b.all.some(m=>m.k=='gone'&&m.why=='host'));
 const p=await dial({host:true}),q=await dial({});await wait(50);assert(p.all.some(m=>m.k=='join')&&q.ok.me==1&&q.ok.size==2);assert.equal(await dial({}),'full');p.tx('x');await wait(40);assert.deepEqual(q.in,[[0,'x']]);q.w.close();await wait(700);assert(p.all.some(m=>m.k=='gone'));
 console.log('relay ok');process.exit(0)})();
