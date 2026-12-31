// Blotfield battle simulation. No DOM: also runs in node for tests.
// Online matches run this on both computers at once, so anything that changes a result must be
// identical in every browser: only + - * / and Math.sqrt/floor here, never Math.sin/cos/hypot/pow.
const W=160,H=100,DEPLOY=46,MAXU=10400,MAXP=6000,DT=1/30;
// swamp: very slow going. rock (mountains): nobody walks over it, sees through it or shoots across it
const T={WOODS:1,WATER:2,HILL:3,SWAMP:4,ROCK:5,BRIDGE:6,RAMP:7}; // ramp = the end of a bridge that lies on land
const TSPEED=[1,.72,.36,.55,.3,1,1,1],TCOST=[1,1.5,4.5,2.2,3.3,9,1,1];
const hy=(x,y)=>Math.sqrt(x*x+y*y);
const dsin=x=>{x-=6.283185307179586*Math.floor((x+3.141592653589793)/6.283185307179586);if(x>1.5707963)x=3.141592653589793-x;if(x<-1.5707963)x=-3.141592653589793-x;const q=x*x;return x*(1-q/6*(1-q/20*(1-q/42*(1-q/72))))};
const CIRCLE=0,SQUARE=1,TRIANGLE=2,DIAMOND=3,HEPTAGON=4,CRESCENT=5,RING=6,NEEDLE=7,OCTAGON=8,NONAGON=9,KING=10,NT=11;
const U=[
 {k:'circle',n:'Circle',role:'Cheap, fast basic infantry',hp:42,dmg:7,cd:.7,rng:1.2,sp:5,r:0.4,f:1,cost:1,kind:'melee'},
 {k:'square',n:'Square',role:'Durable defensive unit',hp:135,dmg:9,cd:.9,rng:1.4,sp:3.3,r:0.5,f:1,cost:3,kind:'melee'},
 {k:'triangle',n:'Triangle',role:'Archer. Long-range ranged support, shoots arrows',hp:30,dmg:10,cd:1.6,rng:23,sp:3.7,r:0.47,f:1,cost:3,kind:'shot',pv:27},
 {k:'diamond',n:'Diamond',role:'Fast charging unit. The first hit after a run-up lands four times harder, and shots barely hurt him while he charges',hp:115,dmg:17,cd:.75,rng:1.5,sp:6.8,r:0.84,f:2,cost:5,kind:'melee',charge:.45},
 {k:'heptagon',n:'Heptagon',role:'Heavy area support. Every slam hits everyone around it',hp:640,dmg:19,cd:1.3,rng:2.4,sp:2.9,r:1.22,f:3,cost:24,kind:'pulse',aoe:3.2},
 {k:'crescent',n:'Crescent',role:'Sweeps a wide melee arc',hp:90,dmg:12,cd:1,rng:1.9,sp:4,r:0.82,f:2,cost:5,kind:'arc',aoe:2.8},
 {k:'ring',n:'Ring',role:'Boosts nearby allies: 20% faster and stronger',hp:270,dmg:12,cd:1.1,rng:11,sp:4.4,r:0.8,f:2,cost:8,kind:'shot',pv:22,aura:7,gives:.2},
 {k:'needle',n:'Needle',role:'Long-range precision unit. One heavy shot at a time',hp:46,dmg:66,cd:1.75,rng:30,sp:3,r:0.86,f:2,cost:5,kind:'snipe'},
 {k:'octagon',n:'Octagon',role:'Heavy defensive fortress. Very slow, very hard to kill',hp:1200,dmg:36,cd:1.1,rng:1.9,sp:1.8,r:1.2,f:3,cost:30,kind:'melee'},
 {k:'nonagon',n:'Nonagon',role:'Long-range area attack. Helpless up close',hp:150,dmg:60,cd:3.6,rng:38,sp:2.4,r:1.2,f:3,cost:22,kind:'lob',aoe:3.4,pv:17,min:9},
 {k:'king',n:'King',role:'Double-click a circle to crown him. Nearby troops are 30% faster and stronger',hp:1500,dmg:40,cd:.8,rng:2,sp:3.8,r:1.02,f:3,cost:40,kind:'arc',aoe:3,aura:10,gives:.3},
];
const COVER=.55;
// spam guard: past this share of an army's cost, more shooters means less firepower in total (squared by plain multiplying, so both browsers agree)
const SHOTCAP={share:.25},SHOOTERS=[TRIANGLE,NEEDLE,NONAGON];
const fireRate=spent=>{let a=0,s=0;spent.forEach((c,t)=>{a+=c;if(SHOOTERS.includes(t))s+=c});const r=a*SHOTCAP.share/s;return r<1?r*r:1};
// one loop: each troop counters the next. Hits on the troop you counter do x times the damage, hits back are weakened.
const COUNTERS={beats:[NONAGON,DIAMOND,CRESCENT,TRIANGLE,RING,CIRCLE,NEEDLE,SQUARE,HEPTAGON,OCTAGON],king:TRIANGLE,x:2};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const foot=t=>U[t].f; // grid cells a troop takes up
// where a side may place troops: [x0,y0,x1,y1]. Four-player matches give each player a corner: 0 bottom left, 1 top right, 2 bottom right, 3 top left
const Z4={w:66,h:36},zone=(k,four)=>four?[k==1||k==2?W-Z4.w:1,k&1?H-Z4.h:1,k==1||k==2?W-1:Z4.w,k&1?H-1:Z4.h]:[1,k?H-DEPLOY:1,W-1,k?H-1:DEPLOY];

// ---------- map and army generation ----------
// Every map is the same from both ends, so neither player gets the better side.
// One map per solo level, in level order. id fixes a map's random shapes, so moving it in the list doesn't redraw it.
const MAPS=[
 {n:'Open field',id:0,d(p){p.blob(T.WOODS,12,30,8);p.blob(T.WOODS,150,22,6)}},
 {n:'River',id:1,d(p){p.river(50,3,3,[40,80,120],8);p.blob(T.WOODS,16,26,8);p.peak(60,37,4.5)}},
 {n:'The hill',id:3,d(p){p.blob(T.HILL,80,50,15);p.blob(T.WOODS,24,44,8)}},
 {n:'Swamp',id:16,d(p){p.blob(T.SWAMP,80,50,16);p.blob(T.SWAMP,34,46,10);p.blob(T.SWAMP,6,52,8);p.blob(T.WOODS,56,38,4);p.blob(T.WOODS,16,32,5);p.blob(T.WOODS,80,50,4)}},
 {n:'Lakes',id:4,d(p){p.blob(T.WATER,46,49,8);p.blob(T.WATER,14,38,6);p.blob(T.WOODS,80,50,5)}},
 {n:'Mountain pass',id:17,d(p){for(const q of[[3,50,6],[15,51,6.5],[52,49,6],[62,51,5.5]])p.peak(...q);p.blob(T.WOODS,33,36,6);p.blob(T.WOODS,80,30,5)}},
 {n:'Old forest',id:6,d(p){for(const q of[[18,48],[44,42],[66,52],[30,24],[80,38]])p.blob(T.WOODS,q[0],q[1],7)}},
 {n:'Twin peaks',id:10,d(p){p.blob(T.HILL,44,50,11);p.blob(T.WOODS,80,44,5);p.blob(T.WOODS,12,30,6);p.peak(44,50,6)}},
 {n:'One bridge',id:8,d(p){p.river(50,0,3.5,[80],15);p.blob(T.WOODS,40,30,6);p.blob(T.WOODS,120,28,6)}},
 {n:'Deep swamp',id:18,d(p){p.river(50,2,9,[46,114],6,T.SWAMP);p.blob(T.SWAMP,80,36,7);p.blob(T.WOODS,20,36,6);p.blob(T.WOODS,64,50,3.5)}},
 {n:'High ground',id:5,d(p){p.blob(T.HILL,40,36,9);p.river(50,1.5,2.4,[24,58,102,136],7);p.blob(T.WOODS,80,28,5)}},
 {n:'Crags',id:20,d(p){for(const q of[[16,43,4.5],[42,50,5],[66,38,4.5],[80,50,5],[100,33,4]])p.peak(...q);p.blob(T.WOODS,30,30,5)}},
 {n:'Big lake',id:9,d(p){p.blob(T.WATER,80,50,12);p.blob(T.HILL,28,46,7)}},
 {n:'Lone mountain',id:19,d(p){p.peak(80,50,9.5);p.peak(68,47,6);p.blob(T.WOODS,26,42,8);p.blob(T.WOODS,50,28,5)}},
 {n:'Three lanes',id:11,d(p){for(let y=34;y<=50;y+=6){p.blob(T.WATER,54,y,4.5);p.blob(T.WATER,106,y,4.5)}}},
 {n:'Swamp valley',id:21,d(p){p.blob(T.SWAMP,80,50,12);p.blob(T.SWAMP,60,50,8);for(const q of[[4,49,7],[17,48,7],[31,50,7],[43,51,5]])p.peak(...q);p.blob(T.WOODS,80,28,4)}},
 {n:'Hill forest',id:13,d(p){p.blob(T.HILL,80,50,17);p.blob(T.WOODS,80,50,8);p.blob(T.WATER,16,42,6)}},
 {n:'Pine ridge',id:22,d(p){p.blob(T.WOODS,80,50,8);p.blob(T.WOODS,40,34,8);p.blob(T.WOODS,14,44,7);for(const q of[[32,44,5],[43,48,6],[54,52,5]])p.peak(...q)}},
 {n:'Causeway',id:15,d(p){for(let x=0;x<=60;x+=10)p.blob(T.WATER,x,50,7);p.blob(T.WOODS,80,34,4);p.peak(34,32,5)}},
 {n:'Flooded pass',id:23,d(p){p.river(50,2,3,[34,80,126],12);p.blob(T.SWAMP,34,50,8);p.blob(T.SWAMP,80,50,8);p.peak(58,42,5);p.peak(12,42,5);p.blob(T.WOODS,80,32,4)}},
 // sea maps: only the bridges cross. Wide ones carry an army, narrow ones are for sneaking round
 {n:'Three bridges',id:24,d(p){p.sea(9);p.bridge(80,6,38,62);p.bridge(28,4.5,38,62);p.blob(T.WOODS,54,30,5);p.blob(T.WOODS,10,28,5)}},
 {n:'Island hop',id:25,d(p){p.sea(12);p.isle(80,50,10);p.isle(34,50,9);p.bridge(80,5,34,44);for(const y of[34,55])p.bridge(34,5,y,y+11);p.across(50,3,41,72);p.blob(T.WOODS,58,28,5)}},
 {n:'Great bridge',id:26,d(p){p.sea(13);p.bridge(80,13,34,66);p.bridge(14,3,34,66);p.blob(T.WOODS,44,28,6);p.blob(T.WOODS,110,26,4)}},
 {n:'Skull island',id:27,d(p){p.sea(15);p.isle(80,50,12.5);p.peak(80,50,3);p.bridge(72,4,32,44);p.bridge(88,4,32,44);p.bridge(10,4,34,66);p.blob(T.WOODS,36,26,6)}},
 {n:'Pirate cove',id:28,d(p){p.sea(11);p.isle(54,50,11);for(const y of[35,55])p.bridge(54,5,y,y+10);p.across(50,4,62,98);p.isle(12,50,7);for(const y of[35,54])p.bridge(12,3.5,y,y+11);p.blob(T.WOODS,80,28,5)}},
];
// Four-player maps have ids from 100 and are the same in all four corners, so nobody gets the better one.
const MAPS4=[
 // each player owns an island. Bridges lead to both neighbours and to a small island in the middle
 {n:'Four islands',id:40,d(p){p.g.sea=1;p.area(T.WATER,(x,y,a)=>x>75-.8*dsin(y*.35+a)||y>45-.8*dsin(x*.3+a)||(x-80)*(x-80)+(y-50)*(y-50)<576);p.area(0,(x,y)=>(x-80)*(x-80)+(y-50)*(y-50)<225);
  p.deck(72,11,88,21,0);p.deck(24,42,36,58,1);p.deck(55,37,72,44,0);p.blob(T.WOODS,80,50,4);p.blob(T.WOODS,48,40,3)}},
 // a hill inside a ring of mountains, with one way in from every corner. Outside it: forest on one side of you, swamp on the other
 {n:'The crater',id:41,d(p){p.blob(T.HILL,80,50,8);p.blob(T.SWAMP,22,50,7);p.blob(T.WOODS,80,12,6);for(const q of[[80,27,5],[73,29,3.6],[51,50,5.5],[54,44,3.6]])p.peak(...q)}},
];
const mapOf=id=>id>=100?MAPS4[(id-100)%MAPS4.length]:MAPS[id%MAPS.length];
function makeMap(id,seed=1){
  const M=mapOf(id),four=id>=100,R=rng(seed*7919+M.id*101+13),g=new Uint8Array(W*H),set=(x,y,t)=>{if(g[y*W+x]==T.ROCK)return;g[y*W+x]=g[(H-1-y)*W+W-1-x]=t;if(four)g[y*W+W-1-x]=g[(H-1-y)*W+x]=t};g.peaks=[];g.bridges=[]; // peaks: where mountains are drawn
  const p={g,area(t,f){const a=R()*6;for(let y=0;y<H/2;y++)for(let x=0;x<W/2;x++)if(f(x+.5,y+.5,a))set(x,y,t)},
    blob(t,cx,cy,rad){const c=[[cx,cy,rad]];for(let i=0;i<4;i++)c.push([cx+(R()-.5)*rad*1.9,cy+(R()-.5)*rad*1.1,rad*(.5+R()*.35)]);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(c.some(q=>(x-q[0])*(x-q[0])+(y-q[1])*(y-q[1])<q[2]*q[2]))set(x,y,t)},
    peak(cx,cy,rad){const c=[[cx,cy,rad,1]];for(let i=0;i<3;i++)c.push([cx+(R()-.5)*rad*1.7,cy+(R()-.5)*rad*1.1,rad*(.5+R()*.22)]);
      for(const q of c){g.peaks.push(q,[W-q[0],H-q[1],q[2],q[3]]);if(four)g.peaks.push([W-q[0],q[1],q[2],q[3]],[q[0],H-q[1],q[2],q[3]])}
      for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(c.some(q=>(x+.5-q[0])*(x+.5-q[0])+(y+.5-q[1])*(y+.5-q[1])<q[2]*q[2]))set(x,y,T.ROCK)},
    // open sea across the middle, h either side, with a wavy coast
    sea(h){g.sea=1;const a=R()*6,b=R()*6;for(let x=0;x<W;x++){const e=H/2-h-1.3*dsin(x*.11+a)-.8*dsin(x*.27+b);for(let y=0;y<H/2;y++)if(y+.5>e)set(x,y,T.WATER)}},
    isle(cx,cy,r){const a=R()*6;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x+.5-cx,dy=(y+.5-cy)*1.25,d=dx*dx+dy*dy,q=r*(1+.09*dsin(dx*.5+a)+.07*dsin(dy*.6+a*2));if(d<q*q)set(x,y,0)}},
    deck(x0,y0,x1,y1,v){for(const b of[[x0,y0,x1,y1,v],[W-x1,H-y1,W-x0,H-y0,v],...four?[[W-x1,y0,W-x0,y1,v],[x0,H-y1,x1,H-y0,v]]:[]])if(!g.bridges.some(q=>q.every((v,i)=>v==b[i])))g.bridges.push(b);
      for(let y=Math.round(y0);y<Math.round(y1);y++)for(let x=Math.round(x0);x<Math.round(x1);x++){const t=g[y*W+x];if(t!=T.BRIDGE&&t!=T.RAMP)set(x,y,t==T.WATER?T.BRIDGE:T.RAMP)}},
    bridge(cx,w,y0,y1){this.deck(cx-w,y0,cx+w,y1,1)},across(cy,w,x0,x1){this.deck(x0,cy-w,x1,cy+w,0)},
    river(y0,amp,w,fords,fw,t=T.WATER){const k=R()<.5?1:-1;for(let x=0;x<W;x++){if(fords.some(f=>Math.abs(x+.5-f)<fw))continue;const yc=y0-.5+k*amp*dsin((x+.5-W/2)*.06);for(let y=0;y<H;y++)if(Math.abs(y-yc)<w)set(x,y,t)}}};
  M.d(p);return g;
}
// nobody can stand in or cross water or mountains; one cell of shore is kept clear so big shapes don't hang over it
const shore=g=>{const b=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(g[y*W+x]<T.BRIDGE)for(let j=-1;j<2&&!b[y*W+x];j++)for(let i=-1;i<2;i++){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<W&&Y<H&&(g[Y*W+X]==T.WATER||g[Y*W+X]==T.ROCK)){b[y*W+x]=1;break}}return b};
// which 2x2 squares of the map can see each other past the mountains. Worked out once per pair, then remembered.
// core = rock with rock all round it, so a shot along the foot of a mountain is not swallowed
function sight(g){if(g.sight!==undefined)return g.sight;if(!g.includes(T.ROCK))return g.sight=null;const core=new Uint8Array(W*H),v=new Uint8Array(GN*GN);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let k=1;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(g[(y+j)*W+x+i]!=T.ROCK)k=0;core[y*W+x]=k}
  return g.sight={core,see(a,b){const q=v[a*GN+b];if(q)return q==1;const x=(a%GW+.5)*CS,y=((a/GW|0)+.5)*CS,dx=(b%GW+.5)*CS-x,dy=((b/GW|0)+.5)*CS-y,d=hy(dx,dy),n=Math.ceil(d/.7);let r=1;
    for(let i=1;i<n;i++){const s=i/n;if(s*d>1.5&&d-s*d>1.5&&g[((y+dy*s)|0)*W+((x+dx*s)|0)]==T.ROCK){r=2;break}}v[a*GN+b]=v[b*GN+a]=r;return r==1}}}
// move troops that would land in water, or on each other, to the nearest free spot on their own side
function settle(list,blk,team,z=zone(team)){const used=new Set(),ok=(t,x,y)=>{const f=foot(t),x0=Math.round(x-f/2),y0=Math.round(y-f/2);if(x0<z[0]||x0+f>z[2]||y0<z[1]||y0+f>z[3])return null;const o=[];for(let j=0;j<f;j++)for(let i=0;i<f;i++){const c=(y0+j)*W+x0+i;if(blk[c]||used.has(c))return null;o.push(c)}return o};
  return list.filter(u=>{for(let r=0;r<60;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i+=Math.abs(j)==r?1:Math.max(1,2*r)){const c=ok(u.t,u.x+i,u.y+j);if(c){u.x+=i;u.y+=j;c.forEach(v=>used.add(v));return true}}return false})}
const levelMap=n=>(n-1)%MAPS.length;
// lay an army out for the bottom side; kind: line | deep | wedge | flanks
function arrange(count,kind='line'){
  const out=[];let area=0;for(let t=0;t<NT;t++)area+=(count[t]||0)*foot(t)*foot(t);
  const lay=(c,cx,want)=>{let a=0;for(let t=0;t<NT;t++)a+=c[t]*foot(t)*foot(t);const width=Math.min(126,Math.max(Math.min(want,18+Math.sqrt(a)*1.6),a/30));let y=DEPLOY-2;
    for(const t of[SQUARE,CIRCLE,CRESCENT,OCTAGON,HEPTAGON,KING,RING,TRIANGLE,NEEDLE,NONAGON]){let n=c[t];const f=foot(t),st=t==RING?f*4:f>1?f*2:f,cols=Math.max(1,Math.floor(width/st));
      while(n>0&&y>4){const m=Math.min(n,cols);for(let i=0;i<m;i++){const x=cx+(i-(m-1)/2)*st,b=st==1?Math.round((x-cx)/15)*2:0;
          out.push({t,team:0,x:Math.round(x+b-f/2)+f/2,y:Math.round(y-f/2-(kind=='wedge'?Math.abs(x-cx)*.35:0)-f/2)+f/2})}n-=m;y-=f}
      if(c[t])y-=1}
    let d=c[DIAMOND];for(let q=0;d>0&&q<20;q++)for(let i=0;i<8&&d>0;i++)for(const s of[-1,1])if(d>0){d--;out.push({t:DIAMOND,team:0,x:Math.round(cx+s*(width/2+8+i*2)),y:DEPLOY-4-q*2})}};
  const c=Array.from({length:NT},(_,t)=>count[t]||0);
  if(kind=='flanks'){const l=c.map(v=>v>>1),r=c.map((v,i)=>v-l[i]);lay(l,42,36);lay(r,118,36)}
  else lay(c,80,kind=='deep'?34:kind=='wedge'?50:78);
  const used=new Set();return out.filter(u=>{const f=foot(u.t);if(u.x<2||u.x>W-2)return false;for(let i=0;i<f;i++)for(let j=0;j<f;j++)if(used.has((Math.round(u.x-f/2)+i)*1000+Math.round(u.y-f/2)+j))return false;
    for(let i=0;i<f;i++)for(let j=0;j<f;j++)used.add((Math.round(u.x-f/2)+i)*1000+Math.round(u.y-f/2)+j);return true});
}
const levelBudget=n=>180+110*(n-1)+21*(n-1)*(n-1);
function makeEnemy(level,blk){
  const R=rng(level*104729),b=levelBudget(level),from=[1,1,2,3,5,4,4,6,7,8],w=[.3,.24,.2,.14,.1,.12,.07,.08,.1,.08].map((v,t)=>level<from[t]?0:v).map(v=>v*(.6+R()*.8)),s=w.reduce((a,v)=>a+v,0),c=w.map((v,t)=>Math.round(b*v/s/U[t].cost));c[KING]=level>4?1:0;
  const kind=['line','deep','wedge','flanks'][Math.floor(R()*4)],a=arrange(c,kind);
  const late={h:4+Math.floor(R()*3)*3,m:null},go=level>3&&R()<.7;
  const e=a.map(u=>({t:u.t,team:1,x:W-u.x,y:H-u.y,o:u.t==DIAMOND&&go?late:null}));return blk?settle(e,blk,1):e;
}

// ---------- battle ----------
const CS=2,GW=W/CS,GH=H/CS,GN=GW*GH,FREE=0,HOLD=1,MARCH=2,DETOUR=3,LURK=4,RUSH=1.6,FOREVER=1e6;
const bez=(g,s)=>{const q=1-s,m=g.m;return[q*q*g.cx+2*q*s*m[0]+s*s*m[2],q*q*g.cy+2*q*s*m[1]+s*s*m[3]]};
class Sim{
  // opt: {teams:2 or 4, mods:[team][type]={hp,dmg,sp,rng,cd,aura,boost}}. over = the team that won, or the number of teams for a draw
  constructor(units,ter,seed=1,opt={}){
    const nt=this.nt=opt.teams||2,ks=this.ks=Array.from({length:nt},(_,k)=>k),n=this.n=Math.min(units.length,MAXU),F=()=>new Float32Array(n);
    this.ter=ter;this.blk=shore(ter);this.sight=sight(ter);this.R=rng(seed);this.time=0;this.tick=0;this.cx=COUNTERS;
    this.m=ks.map(k=>U.map((_,t)=>({hp:1,dmg:1,sp:1,rng:1,cd:1,aura:1,boost:1,...(opt.mods&&opt.mods[k]&&opt.mods[k][t])})));
    for(const f of['x','y','a','hp','mx','cd','fl','kick','boost','bv','run','px','py','sx','sy','pr'])this[f]=F();
    this.t=new Uint8Array(n);this.team=new Uint8Array(n);this.st=new Uint8Array(n);this.pairs=new Int32Array(n*24+2);this.tg=new Int32Array(n).fill(-1);this.g=new Int32Array(n).fill(-1);
    this.cnt=ks.map(()=>0);this.kills=ks.map(()=>0);this.worth=ks.map(()=>0);this.dealt=ks.map(()=>0);this.took=ks.map(()=>Array(U.length).fill(0));this.spent=ks.map(()=>Array(U.length).fill(0));this.groups=[];const by=new Map();
    for(let i=0;i<n;i++){const u=units[i];this.t[i]=u.t;this.team[i]=u.team;this.x[i]=this.px[i]=u.x;this.y[i]=this.py[i]=u.y;
      this.a[i]=u.team&1?-Math.PI/2:Math.PI/2;this.hp[i]=this.mx[i]=U[u.t].hp*this.m[u.team][u.t].hp;this.cd[i]=this.R()*.8;this.cnt[u.team]++;this.spent[u.team][u.t]+=U[u.t].cost;
      if(u.o){const k=u.o;if(!by.has(k))by.set(k,[]);by.get(k).push(i)}}
    this.rate=this.spent.map(q=>opt.freeFire?1:fireRate(q));
    for(const[o,ids]of by)this.order(ids,o);
    this.start=this.cnt.slice();
    this.head=ks.map(()=>new Int32Array(GN+1));this.list=ks.map(()=>new Int32Array(n));
    this.dist=ks.map(()=>new Float32Array(W*H));
    this.p=[];this.ev=[];this.over=-1;
    this.grid();for(const k of ks)this.flow(k);
  }
  // order: h = seconds to wait first (FOREVER = until told), m = [bend x,y, end x,y] or null, w = seconds to lie in wait on arrival
  order(ids,o){let cx=0,cy=0,c=0,sp=99;for(const i of ids){cx+=this.x[i];cy+=this.y[i];c++;sp=Math.min(sp,U[this.t[i]].sp)}if(!c)return;
    const G={h:o.h,until:this.time+(o.h||0),m:o.m,w:o.m&&o.w||0,lurk:0,cx:cx/c,cy:cy/c,sp,team:this.team[ids[0]],end:0,D:null,near:2+Math.sqrt(c)*.6};if(o.m)G.len=Math.max(1,hy(o.m[0]-G.cx,o.m[1]-G.cy)+hy(o.m[2]-o.m[0],o.m[3]-o.m[1]));
    const id=this.groups.push(G)-1;for(const i of ids){this.g[i]=id;this.st[i]=o.h>0?HOLD:o.m?MARCH:FREE;this.sx[i]=this.x[i];this.sy[i]=this.y[i];this.pr[i]=0;this.run[i]=0}}
  // live command from a player: {k:'o',ids,h,m} gives orders, {k:'c',ids} charges
  cmd(team,c){if(!c||!Array.isArray(c.ids))return;const ids=[...new Set(c.ids)].filter(i=>Number.isInteger(i)&&i>=0&&i<this.n&&this.team[i]==team&&this.hp[i]>0);if(!ids.length)return;
    if(c.k=='c'){for(const i of ids)this.st[i]=FREE;return}
    const m=Array.isArray(c.m)&&c.m.length==4&&c.m.every(Number.isFinite)?c.m.map((v,q)=>Math.max(1,Math.min((q%2?H:W)-1,v))):null;
    this.order(ids,{h:Math.max(0,Math.min(FOREVER,+c.h||0)),m,w:Math.max(0,Math.min(FOREVER,+c.w||0))})}
  hash(){let h=this.tick;for(let i=0;i<this.n;i++)h=Math.imul(h^(this.hp[i]*8|0)^(this.x[i]*64|0)<<9^(this.y[i]*64|0),16777619);return h}
  // move, but never into water: slide along the shore instead
  go(i,nx,ny){nx=Math.fround(Math.max(.6,Math.min(W-.6,nx)));ny=Math.fround(Math.max(.6,Math.min(H-.6,ny)));const b=this.blk,x=this.x[i],y=this.y[i];
    if(!b[(ny|0)*W+(nx|0)]){this.x[i]=nx;this.y[i]=ny}else if(!b[(y|0)*W+(nx|0)])this.x[i]=nx;else if(!b[(ny|0)*W+(x|0)])this.y[i]=ny}
  gc(x,y){return Math.max(0,Math.min(GH-1,y/CS|0))*GW+Math.max(0,Math.min(GW-1,x/CS|0))}
  grid(){const nt=this.nt;for(let k=0;k<nt;k++)this.head[k].fill(0);
    const{n,hp,x,y,team,head,list}=this;
    for(let i=0;i<n;i++)if(hp[i]>0)head[team[i]][this.gc(x[i],y[i])+1]++;
    for(let k=0;k<nt;k++)for(let c=0;c<GN;c++)head[k][c+1]+=head[k][c];
    const at=head.map(h=>h.slice());
    for(let i=0;i<n;i++)if(hp[i]>0){const k=team[i];list[k][at[k][this.gc(x[i],y[i])]++]=i}}
  // cheapest route to the nearest enemy for everyone on team k (bucketed Dijkstra)
  flow(k){const d=this.dist[k],src=[];
    for(let i=0;i<this.n;i++)if(this.hp[i]>0&&this.team[i]!=k){const c=Math.min(H-1,this.y[i]|0)*W+Math.min(W-1,this.x[i]|0);src.push(c)}this.spread(d,src)}
  spread(d,src){d.fill(1e9);const B=[[]],blk=this.blk;for(const c of src)if(d[c]){d[c]=0;B[0].push(c)}
    for(let b=0;b<B.length;b++){const q=B[b];if(!q)continue;for(let z=0;z<q.length;z++){const c=q[z];if((d[c]*2|0)<b)continue;const cx=c%W,cy=c/W|0;
      for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){if(!i&&!j)continue;const nx=cx+i,ny=cy+j;if(nx<0||ny<0||nx>=W||ny>=H)continue;
        const nc=ny*W+nx;if(blk[nc])continue;const v=d[c]+TCOST[this.ter[nc]]*(i&&j?1.414:1);if(v<d[nc]-1e-3){d[nc]=v;const bi=v*2|0;(B[bi]||(B[bi]=[])).push(nc)}}}B[b]=null}}
  near(k,x,y,r,f){const x0=Math.max(0,(x-r)/CS|0),x1=Math.min(GW-1,(x+r)/CS|0),y0=Math.max(0,(y-r)/CS|0),y1=Math.min(GH-1,(y+r)/CS|0),h=this.head[k],l=this.list[k],r2=r*r;
    if(x1<0||y1<0)return;
    for(let gy=y0;gy<=y1;gy++)for(let q=h[gy*GW+x0],e=h[gy*GW+x1+1];q<e;q++){const j=l[q],dx=this.x[j]-x,dy=this.y[j]-y;if(this.hp[j]>0&&dx*dx+dy*dy<=r2)f(j,dx,dy)}}
  // the same for everyone who is not on team k
  foes(k,x,y,r,f){for(let e=0;e<this.nt;e++)if(e!=k)this.near(e,x,y,r,f)}
  // nearest enemy, but a troop looks a little further for the kind it counters
  seek(i,r,min){const k=this.team[i],nt=this.nt,x=this.x[i],y=this.y[i],cx=Math.min(GW-1,x/CS|0),cy=Math.min(GH-1,y/CS|0),R=Math.ceil(r/CS)+1,fav=this.cx.beats[this.t[i]],spread=r>9;
    let best=-1,bd=r*r;const m2=min*min,S=this.sight,at=cy*GW+cx;
    const scan=c=>{for(let e=0;e<nt;e++){if(e==k)continue;const h=this.head[e],l=this.list[e];if(h[c]==h[c+1])continue;if(S&&!S.see(at,c))return;for(let q=h[c];q<h[c+1];q++){const j=l[q];if(this.hp[j]<=0)continue;const dx=this.x[j]-x,dy=this.y[j]-y,d0=dx*dx+dy*dy;if(d0<m2||d0>r*r)continue;let d=this.t[j]==fav?d0*.45:d0;if(spread)d*=.6+.8*((i*29+j*13)%16)/16;if(d<bd){bd=d;best=j}}}};
    for(let s=0;s<=R;s++){if(best>=0&&(s-1)*CS>Math.sqrt(bd)*(spread?1.7:1.5))break;
      for(let gy=Math.max(0,cy-s);gy<=Math.min(GH-1,cy+s);gy++){const edge=Math.abs(gy-cy)==s;
        if(edge)for(let gx=Math.max(0,cx-s);gx<=Math.min(GW-1,cx+s);gx++)scan(gy*GW+gx);
        else{if(cx-s>=0)scan(gy*GW+cx-s);if(cx+s<GW)scan(gy*GW+cx+s)}}}
    return best}
  // what each side did: best = the shape that destroyed the most enemy gold for its own cost (tiny side picks don't count)
  stats(){return this.ks.map(k=>{const all=this.spent[k].reduce((a,b)=>a+b,0);let v=0,best=-1,bv=0;for(let i=0;i<this.n;i++)if(this.team[i]==k&&this.hp[i]>0)v+=U[this.t[i]].cost;
    this.spent[k].forEach((c,t)=>{const q=c&&this.took[k][t]/c;if(c>=all*.05&&q>bv){bv=q;best=t}});return{kills:this.kills[k],lost:this.start[k]-this.cnt[k],dmg:Math.round(this.dealt[k]),best,value:v,spent:all}})}
  hit(j,d,by,w){if(this.hp[j]<=0)return;const t=this.t[j];
    const good=t==KING?by==this.cx.king:this.cx.beats[by]===t;if(good)d*=this.cx.x;else if(by==KING?this.cx.king==t:this.cx.beats[t]===by)d/=this.cx.x;
    const r=Math.min(d,this.hp[j]);this.dealt[w]+=r;this.took[w][by]+=U[t].cost*r/this.mx[j];
    this.hp[j]-=d;this.fl[j]=1;
    if(this.hp[j]<=0){const k=this.team[j];this.cnt[k]--;this.kills[w]++;this.worth[w]+=U[t].cost;this.ev.push({e:'die',x:this.x[j],y:this.y[j],team:k,r:U[t].r})}}
  step(dt=DT){
    if(this.over>=0)return;this.time+=dt;const tk=this.tick++;const{x,y,a,hp,cd,t,team,tg,n,st}=this;
    this.grid();if(this.nt==2){if(tk%16==4)this.flow(0);if(tk%16==12)this.flow(1)}else if(tk%16==4)for(const k of this.ks)this.flow(k); // all four at once: taking turns gave some corners an edge
    for(let i=0;i<n;i++){if(hp[i]<=0)continue;const ty=t[i],u=U[ty],k=team[i],M=this.m[k][ty];
      this.px[i]=x[i];this.py[i]=y[i];
      if(this.boost[i]>0)this.boost[i]-=dt;if(this.fl[i]>0)this.fl[i]-=dt*6;if(this.kick[i]>0)this.kick[i]-=dt*5;
      if(u.gives&&(tk+i)%8==0){const v=u.gives*M.boost;this.near(k,x[i],y[i],u.aura*M.aura,j=>{if(j!=i&&(this.boost[j]<=0||v>=this.bv[j])){this.boost[j]=.5;this.bv[j]=v}})}
      const up=this.boost[i]>0?1+this.bv[i]:1;
      const cell=Math.min(H-1,y[i]|0)*W+Math.min(W-1,x[i]|0),ter=this.ter[cell];
      const rngE=u.rng*(u.rng>5?M.rng*(ter==T.HILL?1.25:1):1);
      let j=tg[i];if(j>=0&&hp[j]<=0)j=-1;
      if((tk+i)%10==0||(j<0&&(tk+i)%3==0))j=this.seek(i,Math.max(rngE,9),u.min||0);
      tg[i]=j;cd[i]-=dt*up*M.cd*(u.rng>20?this.rate[k]:1);
      let sp=u.sp*M.sp*TSPEED[ter]*up,mx=0,my=0,fx=0,fy=0,d=1e9,inReach=false;
      if(j>=0){const dx=x[j]-x[i],dy=y[j]-y[i];d=hy(dx,dy)||.01;fx=dx;fy=dy;
        const reach=u.rng>5?rngE:u.rng+U[t[j]].r*.8+u.r*.4;inReach=d<=reach;
        if(d>reach*(u.rng>5?.94:.9)){mx=dx/d;my=dy/d}
        if(inReach&&cd[i]<=0)this.attack(i,j,u,d,dx,dy,up*M.dmg)}
      const there=()=>{const G=this.groups[this.g[i]];if(!G.w){st[i]=FREE;return}if(!G.lurk)G.lurk=this.time+G.w;st[i]=LURK};
      if(st[i]==LURK){mx=my=0;if(this.time>=this.groups[this.g[i]].lurk)st[i]=FREE}
      else if(st[i]==HOLD){const G=this.groups[this.g[i]];mx=my=0;if(this.time>=G.until){st[i]=G.m?MARCH:FREE;this.sx[i]=x[i];this.sy[i]=y[i]}}
      else if(st[i]==MARCH){const G=this.groups[this.g[i]];if(!G.end)G.end=this.time+G.len/G.sp*2+12;
        const b=bez(G,this.pr[i]),tx=Math.max(1,Math.min(W-1,this.sx[i]+b[0]-G.cx)),tyy=Math.max(1,Math.min(H-1,this.sy[i]+b[1]-G.cy)),dx=tx-x[i],dy=tyy-y[i],l=hy(dx,dy);
        sp=G.sp*RUSH*TSPEED[ter]*up;if(l<1.6)this.pr[i]=Math.min(1,this.pr[i]+sp*dt*1.15/G.len);
        if(u.rng<5&&d<2.6)st[i]=FREE;else if((this.pr[i]>=1&&l<1.8)||this.time>G.end)there();
        else if(l>.05){const s=Math.min(1,l/(sp*dt));mx=dx/l*s;my=dy/l*s;if(!inReach){fx=dx;fy=dy}
          // water in the way: walk round it to the same place
          const nx=x[i]+mx*1.2,ny=y[i]+my*1.2;if(this.blk[Math.max(0,Math.min(H-1,ny|0))*W+Math.max(0,Math.min(W-1,nx|0))])st[i]=DETOUR}}
      if(st[i]==DETOUR){const G=this.groups[this.g[i]];if(!G.D){G.D=new Float32Array(W*H);let ex=G.m[2]|0,ey=G.m[3]|0,best=-1,bd=1e9;for(let c=0;c<W*H;c++)if(!this.blk[c]){const q=c%W-ex,w=(c/W|0)-ey,z=q*q+w*w;if(z<bd){bd=z;best=c}}this.spread(G.D,[best])}
        mx=my=0;if(u.rng<5&&d<2.6)st[i]=FREE;else if(G.D[cell]<G.near||this.time>G.end*1.5)there();else sp=G.sp*RUSH*TSPEED[ter]*up}
      // follow the route map when far from a target, or when water or rough ground lies ahead
      if(st[i]==FREE&&(j<0||((mx||my)&&(d>5||this.dist[k][cell]>d*1.5+3)))||st[i]==DETOUR){const D=st[i]==DETOUR?this.groups[this.g[i]].D:this.dist[k],cx=Math.min(W-1,x[i]|0),cy=Math.min(H-1,y[i]|0);let b=D[cell],bx=0,by=0;
        for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const nx=cx+p,ny=cy+q;if((p||q)&&nx>=0&&ny>=0&&nx<W&&ny<H){const v=D[ny*W+nx]+(p&&q?.41:0);if(v<b){b=v;bx=p;by=q}}}
        const e=cx<W-1?D[cell+1]:1e9,w=cx?D[cell-1]:1e9,s=cy<H-1?D[cell+W]:1e9,o=cy?D[cell-W]:1e9;if(e<1e8&&w<1e8&&s<1e8&&o<1e8&&(e!=w||s!=o)){bx=w-e;by=o-s}
        if(bx||by){const l=hy(bx,by);mx=bx/l;my=by/l;if(j<0||!inReach){fx=mx;fy=my}}}
      if(u.charge){if(ter==T.SWAMP)this.run[i]=0;else if(st[i]!=HOLD&&st[i]!=LURK&&(mx||my)&&d>2.2&&d<20)this.run[i]=Math.min(1,this.run[i]+dt*1.1);else if(d>22)this.run[i]=0;if(st[i]==FREE)sp*=1+this.run[i]*.9}
      // keep apart, heavier pieces shove lighter ones
      let ox=0,oy=0;const qr=u.r+1.45,x0=Math.max(0,(x[i]-qr)/CS|0),x1=Math.min(GW-1,(x[i]+qr)/CS|0),y0=Math.max(0,(y[i]-qr)/CS|0),y1=Math.min(GH-1,(y[i]+qr)/CS|0);
      for(let s=0;s<this.nt;s++){const h=this.head[s],l=this.list[s];for(let gy=y0;gy<=y1;gy++)for(let q=h[gy*GW+x0],e=h[gy*GW+x1+1];q<e;q++){const m=l[q];if(m==i)continue;
        const dx=x[i]-x[m],dy=y[i]-y[m],rr=(u.r+U[t[m]].r)*.98,dd=dx*dx+dy*dy;if(dd<rr*rr){const L=Math.sqrt(dd)||.01,a1=u.r*u.r,a2=U[t[m]].r*U[t[m]].r,o=(rr-L)*a2/(a1+a2);ox+=dd?dx/L*o:.05;oy+=dd?dy/L*o:(i&1?.05:-.05)}}}
      // squeezed troops stop pressing forward, so a crowd packs side by side instead of piling up
      let ol=hy(ox,oy);if(ol>.04){const dot=mx*ox+my*oy;if(dot<0){const q=Math.max(0,1-ol*6);mx*=q;my*=q}}
      if(mx||my)this.go(i,x[i]+mx*sp*dt,y[i]+my*sp*dt);
      if(fx||fy){let da=Math.atan2(fy,fx)-a[i];da=Math.atan2(Math.sin(da),Math.cos(da));a[i]+=da*Math.min(1,dt*9)} // facing is only for show
    }
    this.apart();this.shots(dt);
    const up=this.ks.filter(k=>this.cnt[k]);if(up.length<2)this.over=up.length?up[0]:this.nt;
    else if(this.time>300)this.over=up.reduce((b,k)=>this.cnt[k]*this.start[b]>this.cnt[b]*this.start[k]?k:b);
  }
  // push overlapping troops apart, a few passes so a packed crowd settles; big ones shove small ones.
  // Close pairs are found once per step, then only those are checked in each pass.
  apart(){const{n,hp,x,y,t}=this,H0=this.head,LL=this.list,P=this.pairs;let c=0;
    for(let i=0;i<n;i++){if(hp[i]<=0)continue;const ri=U[t[i]].r,qr=ri+1.5,x0=Math.max(0,(x[i]-qr)/CS|0),x1=Math.min(GW-1,(x[i]+qr)/CS|0),y0=Math.max(0,(y[i]-qr)/CS|0),y1=Math.min(GH-1,(y[i]+qr)/CS|0);
      for(let s=0;s<this.nt;s++){const h=H0[s],l=LL[s];for(let gy=y0;gy<=y1;gy++)for(let q=h[gy*GW+x0],e=h[gy*GW+x1+1];q<e;q++){const m=l[q];if(m<=i||hp[m]<=0)continue;
        const dx=x[i]-x[m],dy=y[i]-y[m],rr=ri+U[t[m]].r+.25;if(dx*dx+dy*dy<rr*rr&&c<P.length-1){P[c++]=i;P[c++]=m}}}}
    for(let it=0;it<7;it++)for(let q=0;q<c;q+=2){const i=P[q],m=P[q+1],dx=x[i]-x[m],dy=y[i]-y[m],ri=U[t[i]].r,rm=U[t[m]].r,rr=ri+rm+.05,dd=dx*dx+dy*dy;if(dd>=rr*rr)continue;
      const L=Math.sqrt(dd),ux=L>.001?dx/L:(i&1?1:-1),uy=L>.001?dy/L:.3,o=Math.min(.4,(rr-L)*.9),a=ri*ri,b=rm*rm,wi=b/(a+b);
      this.go(i,x[i]+ux*o*wi,y[i]+uy*o*wi);this.go(m,x[m]-ux*o*(1-wi),y[m]-uy*o*(1-wi))}}
  attack(i,j,u,d,dx,dy,mul){const{x,y}=this,k=this.team[i],by=this.t[i];let dm=u.dmg*mul;
    this.cd[i]=u.cd*(.9+this.R()*.2);this.kick[i]=1;
    if(u.kind=='melee'){if(u.charge&&this.run[i]>.45){dm*=1+3*this.run[i];this.ev.push({e:'crash',x:x[j],y:y[j],team:k})}if(u.charge)this.run[i]=0;this.hit(j,dm,by,k);this.ev.push({e:'hit',x:(x[i]+x[j])/2,y:(y[i]+y[j])/2,t:by})}
    else if(u.kind=='pulse'){this.foes(k,x[i],y[i],u.aoe,q=>this.hit(q,dm,by,k));this.ev.push({e:'ring',x:x[i],y:y[i],r:u.aoe,team:k})}
    else if(u.kind=='arc'){this.foes(k,x[i],y[i],u.aoe,(q,ax,ay)=>{if(ax*dx+ay*dy>-.1*d*hy(ax,ay))this.hit(q,dm,by,k)});this.ev.push({e:'arc',x:x[i],y:y[i],a:Math.atan2(dy,dx),r:u.aoe,team:k,t:by})}
    else if(u.kind=='snipe'){this.p.push({k:2,x:x[i],y:y[i],vx:dx/d*80,vy:dy/d*80,l:d/80+.01,l0:d/80,dm,team:k,by});this.ev.push({e:'snap',x:x[i],y:y[i]})}
    else if(this.p.length<MAXP){const lob=u.kind=='lob',tt=Math.max(lob?.9:.08,d/u.pv),s=lob?1.6:d*.03;
      const ld=Math.min(tt,2.5)*27,tx=x[j]+(x[j]-this.px[j])*ld+(this.R()-.5)*s,ty=y[j]+(y[j]-this.py[j])*ld+(this.R()-.5)*s; // aim ahead of a moving target
     
      this.p.push({k:lob?1:0,x:x[i],y:y[i],vx:(tx-x[i])/tt,vy:(ty-y[i])/tt,l:tt,l0:tt,dm,team:k,by,aoe:u.aoe,arch:lob?9:d*.09});this.ev.push({e:lob?'thump':'shoot',x:x[i],y:y[i],t:by})}}
  // trees and swamp hide troops from shots, and a charging Diamond is hard to hit
  cover(j){const c=this.ter[Math.min(H-1,this.y[j]|0)*W+Math.min(W-1,this.x[j]|0)];return(c==T.WOODS||c==T.SWAMP?COVER:1)*(U[this.t[j]].charge&&this.run[j]>.3?U[this.t[j]].charge:1)}
  shots(dt){const P=this.p;let w=0;
    for(let q=0;q<P.length;q++){const s=P[q];s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt;
      if(this.sight&&s.k!=1&&this.sight.core[Math.max(0,Math.min(H-1,s.y|0))*W+Math.max(0,Math.min(W-1,s.x|0))]){this.ev.push({e:'chip',x:s.x,y:s.y});continue}
      if(s.l>0){P[w++]=s;continue}
      if(s.k==1){this.foes(s.team,s.x,s.y,s.aoe,(j,dx,dy)=>{const l=hy(dx,dy);this.hit(j,s.dm*(1-.5*l/s.aoe)*this.cover(j),s.by,s.team);if(U[this.t[j]].r<1)this.go(j,this.x[j]+dx/(l+.2)*.6,this.y[j]+dy/(l+.2)*.6)});this.ev.push({e:'boom',x:s.x,y:s.y,r:s.aoe,team:s.team})}
      else{if(s.k==0&&s.by==TRIANGLE)this.ev.push({e:'land',x:s.x,y:s.y,a:Math.atan2(s.vy,s.vx),team:s.team});let b=-1,bd=99;this.foes(s.team,s.x,s.y,1.6,(j,dx,dy)=>{const d=hy(dx,dy)-U[this.t[j]].r;if(d<.5&&d<bd){bd=d;b=j}});
        if(b>=0)this.hit(b,s.dm*this.cover(b),s.by,s.team)}}
    P.length=w}
}
if(typeof module!='undefined')module.exports={fireRate,SHOTCAP,shore,settle,Sim,U,COUNTERS,makeMap,MAPS,MAPS4,mapOf,zone,Z4,levelMap,makeEnemy,arrange,levelBudget,W,H,DEPLOY,T,FOREVER,DT};
