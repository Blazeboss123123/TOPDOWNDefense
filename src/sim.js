// Blotfield battle simulation. No DOM: also runs in node for tests.
const W=160,H=100,DEPLOY=46,MAXU=9000,MAXP=6000;
const T={WOODS:1,WATER:2,RIDGE:3,MUD:4};
const TSPEED=[1,.72,.34,.38,.5], TCOST=[1,1.5,4.5,5,2.2];
// hp dmg cd range speed r(scale) cost, kind: melee|shot|lob|snipe|arc|pulse|aid
const U=[
 {k:'drop',n:'Drop',role:'Cheap, fast foot soldier',hp:38,dmg:7,cd:.7,rng:1.3,sp:5.4,r:.44,cost:1,kind:'melee'},
 {k:'shield',n:'Bulwark',role:'Tough. Takes half damage from the front',hp:125,dmg:7,cd:1,rng:1.4,sp:3,r:.52,cost:3,kind:'melee',front:.5},
 {k:'leaf',n:'Leaf',role:'Ranged support, fires volleys',hp:28,dmg:9,cd:1.6,rng:19,sp:3.6,r:.46,cost:3,kind:'shot',pv:26},
 {k:'bolt',n:'Bolt',role:'Charges. First hit lands five times harder',hp:62,dmg:12,cd:.8,rng:1.5,sp:5,r:.52,cost:4,kind:'melee',charge:1},
 {k:'bell',n:'Bell',role:'Heavy. Shockwaves hit everyone around it',hp:270,dmg:17,cd:1.8,rng:2.7,sp:2.4,r:.82,cost:10,kind:'pulse',aoe:4},
 {k:'hook',n:'Hook',role:'Sweeps a wide melee arc',hp:95,dmg:13,cd:1.1,rng:2.3,sp:4.2,r:.66,cost:5,kind:'arc',aoe:2.9},
 {k:'bloom',n:'Bloom',role:'Nearby allies strike 35% harder',hp:75,dmg:4,cd:1.3,rng:9,sp:3.6,r:.6,cost:6,kind:'aid',aura:7,pv:20},
 {k:'quill',n:'Quill',role:'Very long range, one precise heavy shot',hp:26,dmg:58,cd:3.6,rng:36,sp:2.8,r:.62,cost:7,kind:'snipe'},
 {k:'keep',n:'Keep',role:'Walking fortress, very hard to kill',hp:640,dmg:20,cd:1.3,rng:1.9,sp:1.8,r:.98,cost:14,kind:'melee',armor:4},
 {k:'glass',n:'Hourglass',role:'Lobs blasts over the front line',hp:75,dmg:30,cd:4.2,rng:44,sp:1.9,r:.8,cost:12,kind:'lob',aoe:3.3,pv:15,min:9},
 {k:'star',n:'Star',role:'Bursts of courage: allies move and hit faster',hp:85,dmg:4,cd:1.3,rng:9,sp:3.9,r:.66,cost:7,kind:'aid',aura:8,pv:20},
 {k:'cross',n:'Cross',role:'Nearby allies take 30% less damage',hp:105,dmg:4,cd:1.3,rng:8,sp:3.5,r:.6,cost:6,kind:'aid',aura:7,pv:20},
 {k:'hex',n:'Hexagon',role:'Raises a barrier that eats enemy shots',hp:190,dmg:4,cd:1.4,rng:7,sp:2.9,r:.72,cost:9,kind:'aid',dome:5.5,pv:20},
 {k:'spiral',n:'Spiral',role:'Slows and drags enemies around it',hp:150,dmg:6,cd:1,rng:3.5,sp:3.7,r:.7,cost:8,kind:'pulse',aoe:3.8,swirl:6.5},
 {k:'chevron',n:'Chevron',role:'Dashes straight through enemy lines',hp:68,dmg:13,cd:.8,rng:1.4,sp:4.7,r:.54,cost:5,kind:'melee',dash:1},
 {k:'gear',n:'Gear',role:'Repairs hurt allies nearby',hp:95,dmg:4,cd:1.3,rng:8,sp:3.4,r:.62,cost:7,kind:'aid',heal:8,pv:20},
];
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// ---------- map and enemy generation ----------
function makeMap(seed){
  const R=rng(seed),g=new Uint8Array(W*H);
  const blob=(t,cx,cy,rad,sq)=>{const ph=[R()*6.3,R()*6.3,R()*6.3];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x-cx,dy=(y-cy)*sq,a=Math.atan2(dy,dx);
      const rr=rad*(1+.24*Math.sin(2*a+ph[0])+.15*Math.sin(3*a+ph[1])+.09*Math.sin(5*a+ph[2]));
      if(dx*dx+dy*dy<rr*rr)g[y*W+x]=t}};
  const x0=R()<.5?28+R()*20:112+R()*20;
  blob(T.RIDGE,W-x0,52+R()*8,8+R()*3,1.5);
  for(let i=0;i<3;i++)blob(T.WOODS,14+R()*132,20+R()*62,6+R()*5,1.1);
  blob(T.MUD,50+R()*60,38+R()*22,6+R()*4,1.4);
  // river winds across no man's land, broken by two or three fords
  const a=2+R()*3,b=R()*6.3,c=R()*6.3,yb=49+R()*3,f=[30+R()*20,78+R()*14,118+R()*20];
  for(let x=0;x<W;x++){const yc=yb+a*Math.sin(x*.045+b)+1.6*Math.sin(x*.12+c),w=2+.6*Math.sin(x*.07+c);
    const ford=f.some(q=>Math.abs(x-q)<7);
    for(let y=0;y<H;y++)if(Math.abs(y-yc)<w)g[y*W+x]=ford?0:T.WATER}
  return g;
}
function makeEnemy(seed,budget){
  const R=rng(seed^0x5bd1e995),out=[],used=new Set();
  const put=(t,x,y)=>{x=Math.round(x)+.5;y=Math.round(y)+.5;const s=Math.ceil(U[t].r*2-.3);
    if(x<3||x>W-3||y<H-DEPLOY+4||y>H-2)return 0;
    for(let i=0;i<s;i++)for(let j=0;j<s;j++)if(used.has((x+i)+','+(y+j)))return 0;
    for(let i=0;i<s;i++)for(let j=0;j<s;j++)used.add((x+i)+','+(y+j));
    out.push({t,x:x+(s-1)/2,y:y+(s-1)/2,team:1});return U[t].cost};
  const block=(t,cx,y,cols,rows,gap)=>{let c=0;for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)c+=put(t,cx+(i-(cols-1)/2)*gap,y+j*gap);return c};
  let left=budget,front=H-DEPLOY+5;const groups=Math.max(2,Math.min(6,Math.round(budget/170)+1)),span=Math.min(130,19*groups);
  const cols=Math.max(5,Math.min(16,Math.round(Math.sqrt(budget/groups)*.8)));
  const pick=a=>a[Math.floor(R()*a.length)];
  const line=pick([0,0,1]),flank=pick([3,14,5]),heavy=pick([4,8,13]),aid=[6,10,11,12,15],shoot=pick([2,2,7]);
  for(let pass=0;pass<6&&left>0;pass++)for(let i=0;i<groups&&left>0;i++){
    const cx=W/2+(groups>1?(i/(groups-1)-.5)*span:0),y=front+pass*8;
    if(pass==0&&(i==0||i==groups-1))left-=block(flank,cx,y,Math.ceil(cols*.7),2,1);
    else left-=block(pass%2?0:line,cx,y,cols,2,1);
    if(left>0&&i%2==pass%2)left-=block(heavy,cx,y+3,2,1,5);
    if(left>0)left-=block(pick(aid),cx,y+3,1,1,2);
    if(left>0)left-=block(shoot,cx,y+5,cols-2,shoot==7?1:2,1);
    if(left>40&&pass==1)left-=block(9,cx,y+7,1,1,3);
  }
  return out;
}

// ---------- battle ----------
const CS=2,GW=W/CS,GH=H/CS,GN=GW*GH;
class Sim{
  constructor(units,ter,seed=1){
    const n=this.n=Math.min(units.length,MAXU),F=()=>new Float32Array(n);
    this.ter=ter;this.R=rng(seed);this.time=0;this.tick=0;
    this.x=F();this.y=F();this.a=F();this.hp=F();this.cd=F();this.fl=F();this.kick=F();
    this.str=F();this.insp=F();this.prot=F();this.slow=F();this.run=F();this.dash=F();this.dx=F();this.dy=F();this.dome=F();this.px=F();this.py=F();
    this.t=new Uint8Array(n);this.team=new Uint8Array(n);this.tg=new Int32Array(n).fill(-1);
    this.cnt=[0,0];this.start=[0,0];this.kills=[0,0];
    for(let i=0;i<n;i++){const u=units[i];this.t[i]=u.t;this.team[i]=u.team;this.x[i]=u.x;this.y[i]=u.y;
      this.a[i]=u.team?-Math.PI/2:Math.PI/2;this.hp[i]=U[u.t].hp;this.cd[i]=this.R()*.8;this.cnt[u.team]++;if(U[u.t].dome)this.dome[i]=260}
    this.start=this.cnt.slice();
    this.head=[new Int32Array(GN+1),new Int32Array(GN+1)];this.list=[new Int32Array(n),new Int32Array(n)];
    this.dist=[new Float32Array(W*H),new Float32Array(W*H)];
    this.p=[];this.ev=[];this.domes=[];this.over=-1;
    this.grid();this.flow(0);this.flow(1);
  }
  gc(x,y){return Math.max(0,Math.min(GH-1,y/CS|0))*GW+Math.max(0,Math.min(GW-1,x/CS|0))}
  grid(){for(let k=0;k<2;k++)this.head[k].fill(0);
    const{n,hp,x,y,team,head,list}=this;
    for(let i=0;i<n;i++)if(hp[i]>0)head[team[i]][this.gc(x[i],y[i])+1]++;
    for(let k=0;k<2;k++)for(let c=0;c<GN;c++)head[k][c+1]+=head[k][c];
    const at=[head[0].slice(),head[1].slice()];
    for(let i=0;i<n;i++)if(hp[i]>0){const k=team[i];list[k][at[k][this.gc(x[i],y[i])]++]=i}}
  // cheapest route to the nearest enemy for everyone on team k (bucketed Dijkstra)
  flow(k){const d=this.dist[k];d.fill(1e9);const B=[[]];const e=1-k;
    for(let i=0;i<this.n;i++)if(this.hp[i]>0&&this.team[i]==e){const c=Math.min(H-1,this.y[i]|0)*W+Math.min(W-1,this.x[i]|0);if(d[c]){d[c]=0;B[0].push(c)}}
    for(let b=0;b<B.length;b++){const q=B[b];if(!q)continue;for(let z=0;z<q.length;z++){const c=q[z];if((d[c]*2|0)<b)continue;const cx=c%W,cy=c/W|0;
      for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){if(!i&&!j)continue;const nx=cx+i,ny=cy+j;if(nx<0||ny<0||nx>=W||ny>=H)continue;
        const nc=ny*W+nx,v=d[c]+TCOST[this.ter[nc]]*(i&&j?1.414:1);if(v<d[nc]-1e-3){d[nc]=v;const bi=v*2|0;(B[bi]||(B[bi]=[])).push(nc)}}}B[b]=null}}
  near(k,x,y,r,f){const x0=Math.max(0,(x-r)/CS|0),x1=Math.min(GW-1,(x+r)/CS|0),y0=Math.max(0,(y-r)/CS|0),y1=Math.min(GH-1,(y+r)/CS|0),h=this.head[k],l=this.list[k],r2=r*r;
    if(x1<0||y1<0)return;
    for(let gy=y0;gy<=y1;gy++)for(let q=h[gy*GW+x0],e=h[gy*GW+x1+1];q<e;q++){const j=l[q],dx=this.x[j]-x,dy=this.y[j]-y;if(this.hp[j]>0&&dx*dx+dy*dy<=r2)f(j,dx,dy)}}
  seek(i,r,min){const k=1-this.team[i],x=this.x[i],y=this.y[i],h=this.head[k],l=this.list[k],cx=Math.min(GW-1,x/CS|0),cy=Math.min(GH-1,y/CS|0),R=Math.ceil(r/CS)+1;
    let best=-1,bd=r*r;const m2=min*min;
    const scan=c=>{for(let q=h[c];q<h[c+1];q++){const j=l[q];if(this.hp[j]<=0)continue;const dx=this.x[j]-x,dy=this.y[j]-y,d=dx*dx+dy*dy;if(d<bd&&d>=m2){bd=d;best=j}}};
    for(let s=0;s<=R;s++){if(best>=0&&(s-1)*CS>Math.sqrt(bd))break;
      for(let gy=Math.max(0,cy-s);gy<=Math.min(GH-1,cy+s);gy++){const edge=Math.abs(gy-cy)==s;
        if(edge)for(let gx=Math.max(0,cx-s);gx<=Math.min(GW-1,cx+s);gx++)scan(gy*GW+gx);
        else{if(cx-s>=0)scan(gy*GW+cx-s);if(cx+s<GW)scan(gy*GW+cx+s)}}}
    return best}
  hit(j,d,fx,fy,by){if(this.hp[j]<=0)return;const u=U[this.t[j]];
    if(u.front){const a=Math.atan2(fy-this.y[j],fx-this.x[j])-this.a[j];if(Math.cos(a)>.3)d*=u.front}
    if(u.armor)d=Math.max(1,d-u.armor);if(this.prot[j]>0)d*=.7;
    this.hp[j]-=d;this.fl[j]=1;
    if(this.hp[j]<=0){const k=this.team[j];this.cnt[k]--;this.kills[1-k]++;this.ev.push({e:'die',x:this.x[j],y:this.y[j],team:k,r:u.r})}}
  step(dt){
    if(this.over>=0)return;this.time+=dt;const tk=this.tick++;const{x,y,a,hp,cd,t,team,tg,n}=this;
    this.grid();if(tk%16==4)this.flow(0);if(tk%16==12)this.flow(1);
    this.domes.length=0;
    for(let i=0;i<n;i++){if(hp[i]<=0)continue;const u=U[t[i]],k=team[i];
      this.px[i]=x[i];this.py[i]=y[i];
      for(const b of[this.str,this.insp,this.prot,this.slow])if(b[i]>0)b[i]-=dt;
      if(this.fl[i]>0)this.fl[i]-=dt*6;if(this.kick[i]>0)this.kick[i]-=dt*5;
      if(u.dome){this.dome[i]=Math.min(260,this.dome[i]+dt*9);if(this.dome[i]>25)this.domes.push(i)}
      if((tk+i)%8==0){
        if(u.k=='bloom')this.near(k,x[i],y[i],u.aura,j=>{this.str[j]=.5});
        if(u.k=='cross')this.near(k,x[i],y[i],u.aura,j=>{this.prot[j]=.5});
        if(u.swirl)this.near(1-k,x[i],y[i],u.swirl,(j,dx,dy)=>{this.slow[j]=.45;const d=Math.hypot(dx,dy)+.1;x[j]+=(-dy/d*.22-dx/d*.12);y[j]+=(dx/d*.22-dy/d*.12)});
      }
      if(u.k=='star'&&(tk+i*7)%180==0){this.near(k,x[i],y[i],u.aura,j=>{this.insp[j]=2.6});this.ev.push({e:'ring',x:x[i],y:y[i],r:u.aura,team:k})}
      if(u.heal&&(tk+i)%30==0){let c=0;this.near(k,x[i],y[i],u.heal,j=>{if(c<6&&j!=i&&hp[j]<U[t[j]].hp){hp[j]=Math.min(U[t[j]].hp,hp[j]+11);c++;this.ev.push({e:'heal',x:x[j],y:y[j],team:k})}})}
      const cell=Math.min(H-1,y[i]|0)*W+Math.min(W-1,x[i]|0),ter=this.ter[cell];
      let rngE=u.rng*(ter==T.RIDGE&&u.rng>5?1.25:1);
      let j=tg[i];if(j>=0&&hp[j]<=0)j=-1;
      if((tk+i)%10==0||(j<0&&(tk+i)%3==0))j=this.seek(i,Math.max(rngE,9),u.min||0);
      tg[i]=j;cd[i]-=dt*(this.insp[i]>0?1.35:1);
      let sp=u.sp*TSPEED[ter]*(this.insp[i]>0?1.35:1)*(this.slow[i]>0?.45:1),mx=0,my=0,face=a[i],d=1e9;
      if(j>=0){const dx=x[j]-x[i],dy=y[j]-y[i];d=Math.hypot(dx,dy)||.01;face=Math.atan2(dy,dx);
        const reach=u.rng>5?rngE:u.rng+U[t[j]].r*.8;
        if(d>reach*(u.rng>5?.94:.9)){mx=dx/d;my=dy/d}
        if(d<=reach&&cd[i]<=0)this.attack(i,j,u,d,dx,dy);
      }
      // follow the route map when far from a target, or when rough ground lies ahead
      if(j<0||(d>5&&(mx||my))){const D=this.dist[k],cx=Math.min(W-1,x[i]|0),cy=Math.min(H-1,y[i]|0);let b=D[cell],bx=0,by=0;
        for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const nx=cx+p,ny=cy+q;if((p||q)&&nx>=0&&ny>=0&&nx<W&&ny<H){const v=D[ny*W+nx]+(p&&q?.41:0);if(v<b){b=v;bx=p;by=q}}}
        if(bx||by){const l=Math.hypot(bx,by);mx=bx/l;my=by/l;if(j<0)face=Math.atan2(my,mx)}}
      if(u.charge){if((mx||my)&&d>2.4&&d<17)this.run[i]=Math.min(1,this.run[i]+dt*1.2);else if(d>20)this.run[i]=0;sp*=1+this.run[i]*1.3}
      if(u.dash){if(this.dash[i]>0){this.dash[i]-=dt;mx=this.dx[i];my=this.dy[i];sp=19;face=Math.atan2(my,mx);
          if(tk%2==0)this.near(1-k,x[i],y[i],1.1,q=>this.hit(q,6.5,x[i],y[i],i))}
        else{this.run[i]-=dt;if(j>=0&&d<7&&this.run[i]<=0){this.run[i]=4;this.dash[i]=.42;this.dx[i]=(x[j]-x[i])/d;this.dy[i]=(y[j]-y[i])/d;this.ev.push({e:'dash',x:x[i],y:y[i],a:face,team:k})}}}
      // keep apart, heavier pieces shove lighter ones
      let ox=0,oy=0;const x0=Math.max(0,(x[i]-1.6)/CS|0),x1=Math.min(GW-1,(x[i]+1.6)/CS|0),y0=Math.max(0,(y[i]-1.6)/CS|0),y1=Math.min(GH-1,(y[i]+1.6)/CS|0);
      for(let s=0;s<2;s++){const h=this.head[s],l=this.list[s];for(let gy=y0;gy<=y1;gy++)for(let q=h[gy*GW+x0],e=h[gy*GW+x1+1];q<e;q++){const m=l[q];if(m==i)continue;
        const dx=x[i]-x[m],dy=y[i]-y[m],rr=(u.r+U[t[m]].r)*.98,dd=dx*dx+dy*dy;if(dd<rr*rr){const L=Math.sqrt(dd)||.01,w=U[t[m]].r/(u.r+U[t[m]].r),o=(rr-L)*w;ox+=dd?dx/L*o:.05;oy+=dd?dy/L*o:(i&1?.05:-.05)}}}
      if(this.dash[i]>0)ox=oy=0;const ol=Math.hypot(ox,oy);if(ol>.35){ox*=.35/ol;oy*=.35/ol}
      x[i]+=mx*sp*dt+ox*.55;y[i]+=my*sp*dt+oy*.55;
      if(!(x[i]>.6))x[i]=.6;if(x[i]>W-.6)x[i]=W-.6;if(!(y[i]>.6))y[i]=.6;if(y[i]>H-.6)y[i]=H-.6;
      let da=face-a[i];da=Math.atan2(Math.sin(da),Math.cos(da));a[i]+=da*Math.min(1,dt*9);
    }
    this.shots(dt);
    if(!this.cnt[0]||!this.cnt[1])this.over=this.cnt[0]?0:this.cnt[1]?1:2;
  }
  attack(i,j,u,d,dx,dy){const{x,y}=this,k=this.team[i];let dm=u.dmg*(this.str[i]>0?1.35:1);
    this.cd[i]=u.cd*(.9+this.R()*.2);this.kick[i]=1;
    if(u.kind=='melee'){if(u.charge&&this.run[i]>.45){dm*=1+4*this.run[i];this.ev.push({e:'crash',x:x[j],y:y[j],team:k})}if(u.charge)this.run[i]=0;this.hit(j,dm,x[i],y[i],i);this.ev.push({e:'hit',x:(x[i]+x[j])/2,y:(y[i]+y[j])/2})}
    else if(u.kind=='arc'){const f=Math.atan2(dy,dx);this.near(1-k,x[i],y[i],u.aoe,(q,ax,ay)=>{if(Math.cos(Math.atan2(ay,ax)-f)>-.1)this.hit(q,dm,x[i],y[i],i)});this.ev.push({e:'arc',x:x[i],y:y[i],a:f,r:u.aoe,team:k})}
    else if(u.kind=='pulse'){this.near(1-k,x[i],y[i],u.aoe,q=>this.hit(q,dm,x[i],y[i],i));this.ev.push({e:'ring',x:x[i],y:y[i],r:u.aoe,team:k,hard:1})}
    else if(u.kind=='snipe'){this.p.push({k:2,x:x[i],y:y[i],vx:dx/d*85,vy:dy/d*85,l:d/85+.02,l0:d/85,dm,team:k,j});this.ev.push({e:'snap',x:x[i],y:y[i]})}
    else if(this.p.length<MAXP){const lob=u.kind=='lob',tt=Math.max(lob?.9:.08,d/u.pv),s=lob?1.6:d*.03;
      const tx=x[j]+(this.R()-.5)*s,ty=y[j]+(this.R()-.5)*s;
      this.p.push({k:lob?1:0,x:x[i],y:y[i],vx:(tx-x[i])/tt,vy:(ty-y[i])/tt,l:tt,l0:tt,dm,team:k,aoe:u.aoe,j,arch:lob?9:d*.09});if(lob)this.ev.push({e:'thump',x:x[i],y:y[i]})}}
  shots(dt){const P=this.p;let w=0;
    for(let q=0;q<P.length;q++){const s=P[q];s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt;let dead=0;
      for(const i of this.domes){if(this.team[i]==s.team||this.hp[i]<=0||this.dome[i]<=0)continue;const r=U[this.t[i]].dome,dx=s.x-this.x[i],dy=s.y-this.y[i];if(dx*dx+dy*dy<r*r){this.dome[i]-=s.dm;dead=1;this.ev.push({e:'block',x:s.x,y:s.y});break}}
      if(!dead&&s.l<=0){dead=1;
        if(s.k==1){this.near(1-s.team,s.x,s.y,s.aoe,(j,dx,dy)=>{this.hit(j,s.dm*(1-.5*Math.hypot(dx,dy)/s.aoe),s.x,s.y);const l=Math.hypot(dx,dy)+.2;this.x[j]+=dx/l*.7;this.y[j]+=dy/l*.7});this.ev.push({e:'boom',x:s.x,y:s.y,r:s.aoe,team:s.team})}
        else{let b=-1,bd=s.k==2?3:.95;this.near(1-s.team,s.x,s.y,bd,(j,dx,dy)=>{const d=Math.hypot(dx,dy);if(d<bd){bd=d;b=j}});
          if(b>=0){const c=this.ter[Math.min(H-1,this.y[b]|0)*W+Math.min(W-1,this.x[b]|0)]==T.WOODS?.55:1;this.hit(b,s.dm*c,s.x-s.vx,s.y-s.vy)}}}
      if(!dead)P[w++]=s}
    P.length=w}
}
if(typeof module!='undefined')module.exports={Sim,U,makeMap,makeEnemy,W,H,DEPLOY,T};
