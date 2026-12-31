const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],cv=$('#cv'),g=Gfx(cv);
if(!g){$('#nogl').hidden=false;throw Error('no webgl2')}
const PALS=[['Teal and orange',['#129e99','#f5733a']],['Blue and yellow',['#2f66d8','#e8b21a']]],TEAMS=[['Teal','Orange'],['Blue','Yellow']],hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),T0=performance.now(),now=()=>(performance.now()-T0)/1000,fmt=n=>Math.round(n).toLocaleString('en');
const WAITS=[0,3,5,8,10,15,20,25,30,40,50,60,90,FOREVER],waitTxt=h=>h>=FOREVER?'until I say':h?h+'s':'none';
// ---- saved state ----
const fresh=()=>({...JSON.parse(JSON.stringify(START)),pal:0,mute:false,big:false,army:null,seen:0});
let S=fresh();try{const s=JSON.parse(localStorage.blotfield2);S={...S,...migrateCampaign(s)}}catch(e){}
S.run=fixRun(S.run);S.best=Math.max(0,Math.floor(+S.best||0));
// Endless runs keep their own troops, gold, tree and army; everything solo reads them through pl()
let endless=false;const pl=()=>endless&&S.run?S.run:S;
let me=0,units=[],ter,blk=new Uint8Array(W*H),mode='plan',tool='paint',ut=0,size=4,sim=null,speed=1,paused=false,undo=[],sel=new Set(),drag=null,mouse=null,clip=null,pasting=false,arm=false,view={plan:3,fight:2},fxl=[],blots=[],acc=0,solo=null,result=null;
const save=()=>{if(!net.on)pl().army=packArmy(units.filter(u=>u.team==me));try{localStorage.blotfield2=JSON.stringify(S)}catch(e){}};
// ---- sound ----
let Au=null,heat=0,rate=0;const noop=()=>{},play=(k,o)=>{if(Au&&!S.mute)Au.play(k,o)};
(function build(){if(SOUND.step())setTimeout(build,15)})(); // make the sounds bit by bit while the menu is up
const setVol=()=>{if(Au)Au.vol(S.mute?0:S.mus??.7,S.mute?0:S.sfx??.8)},tune=(k,d,f)=>{if(Au)Au.music(k,d,f)};
const wake=()=>{if(!Au){try{Au=makeAudio(new(window.AudioContext||webkitAudioContext)())}catch(e){console.error('Sound could not start:',e);return}setVol();tune(mode=='fight'?'war':'plan')}if(Au.ctx.state!='running'&&!document.hidden)Au.ctx.resume().catch(noop)};
for(const e of['pointerdown','pointerup','click','keydown'])addEventListener(e,wake,true);document.addEventListener('visibilitychange',()=>{if(Au)document.hidden?Au.ctx.suspend().catch(noop):Au.ctx.resume().catch(noop)});
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b&&!b.matches('#go,.node,[data-rec],#fhold,#fgo'))play('click')});
// where a sound comes from: left or right of the screen, quieter when it is off screen or far away
const place=(x,y,n=1)=>{const s=g.screen(x,y),w=innerWidth,h=innerHeight,ox=Math.max(0,-s[0],s[0]-w)/w,oy=Math.max(0,-s[1],s[1]-h)/h;return{n,pan:clamp((s[0]/w-.5)*1.4,-.8,.8),vol:(.5+.5*Math.min(1,g.cam.z/18))*Math.max(0,1-(ox+oy)*1.6)}};
let tipT;const tip=(s,ms=2400)=>{const t=$('#tip');t.textContent=s;t.classList.add('on');clearTimeout(tipT);tipT=setTimeout(()=>t.classList.remove('on'),ms)};
// ---- army on the map ----
let occ=new Map();
const cells=(t,x,y)=>{const s=foot(t),o=[],x0=Math.round(x-s/2),y0=Math.round(y-s/2);for(let i=0;i<s;i++)for(let j=0;j<s;j++)o.push((y0+j)*W+x0+i);return o};
const reocc=()=>{occ.clear();for(const u of units)for(const c of cells(u.t,u.x,u.y))occ.set(c,u)};
const at=(t,x,y)=>{const s=foot(t);return[Math.round(x-s/2)+s/2,Math.round(y-s/2)+s/2]};
// four-player matches: your theme's two colours, then the other theme's two
const cols=()=>[...PALS[S.pal][1],...PALS[S.pal^1][1]],team=p=>[...TEAMS[S.pal],...TEAMS[S.pal^1]][p],who=p=>p==me?'You':four()?team(p):'Your friend',seated=()=>four()?[me,...[0,1,2,3].filter(p=>p!=me)]:[me,1-me];
const mine=u=>u.team==me,placed=t=>{let n=0;for(const u of units)if(mine(u)&&(u.t==t||(t==0&&u.t==KING)))n++;return n};
const spent=()=>{let n=0;for(const u of units)if(mine(u))n+=U[u.t].cost;return n};
// both modes share one rule: an army may not cost more than the budget. In the campaign you also need to own the troops
const cap=()=>net.on?bud(me):endless?waveCap(S.run.wave):campaignBudget(S.level),room=()=>cap()-spent();
const bud=p=>net.dr?draftBudget(net.dr,net.budget,p):net.budget;
const spare=t=>t==KING?1-placed(KING):net.on?(net.dr&&!net.dr.picks[me].includes(t)?0:Infinity):pl().own[t]-placed(t);
const left=t=>Math.min(spare(t),Math.floor(room()/U[t].cost));
const brief=()=>{const o=-room();return o>0?`${endless?'Wave '+S.run.wave:'Level '+S.level} has a budget of ${fmt(cap())}. You are ${fmt(o)} over, so remove some troops.`:endless?`Wave ${S.run.wave}: ${waveText(S.run)}. Budget ${fmt(cap())}. ${terNote()}`:CAMPAIGN[S.level-1].hint};
const okAt=(t,x,y,skip)=>{const s=foot(t)/2;const z=zoneOf(me);if(x-s<z[0]||x+s>z[2]||y-s<z[1]||y+s>z[3])return false;return cells(t,x,y).every(c=>{if(blk[c])return false;const o=occ.get(c);return!o||(skip&&skip.has(o))})};
function put(t,x,y,o=null){if(units.length>=MAXU-1)return;[x,y]=at(t,x,y);if(!okAt(t,x,y))return;const u={t,x,y,team:me,b:now(),o};units.push(u);for(const c of cells(t,x,y))occ.set(c,u);return u}
const push=()=>{undo.push(units.filter(mine).map(u=>({...u})));if(undo.length>40)undo.shift()};
const setMine=l=>{units=[...units.filter(u=>!mine(u)),...l];sel.clear();reocc();sync();save()};
const back=()=>{const s=undo.pop();if(s&&mode=='plan')setMine(s)};
let noted=-1;
function loadLevel(n){S.level=clamp(n,1,S.open);const mp=S.map??campaignMap(S.level);ter=makeMap(S.map??campaignMap(S.level),S.level);g.terrain(ter);blk=shore(ter);const b=now();units=[...settle(units.filter(mine),blk,me),...campaignEnemy(S.level,blk).map(u=>({...u,b:b+Math.random()*.25}))];sel.clear();undo=[];reocc();sync();save();if(noted!=mp&&terNote())tip(terNote(),4500);noted=mp}
function loadWave(){const w=waveOf(S.run);ter=makeMap(w.map,S.run.wave);g.terrain(ter);blk=shore(ter);const b=now();units=[...settle(units.filter(mine),blk,me),...waveEnemy(S.run,blk).map(u=>({...u,b:b+Math.random()*.25}))];sel.clear();undo=[];reocc();sync();save();fit()}
function crown(u){if(endless&&S.run.wave<KING_WAVE)return tip(`The King joins at wave ${KING_WAVE}`,4000);if(!net.on&&!endless&&S.open<5)return tip('The King joins after level 4. Recruit troops first.',4000);push();const old=units.find(v=>mine(v)&&v.t==KING);if(u.t==KING){u.t=0;reocc();sync();save();return}
  if(cap()<U[KING].cost){undo.pop();return tip('The King costs '+U[KING].cost)}
  if(old)old.t=0;const z=zoneOf(me),[x,y]=[clamp(u.x,z[0]+1.5,z[2]-1.5),clamp(u.y,z[1]+1.5,z[3]-1.5)],near=new Set(cells(KING,x,y));units=units.filter(v=>v==u||!mine(v)||!cells(v.t,v.x,v.y).some(c=>near.has(c)));u.t=KING;u.x=x;u.y=y;u.b=now();
  // a full budget still gets its King: the furthest circles make way, then other cheap troops
  let gone=0,over=-room();if(over>0){const far=v=>(v.x-x)**2+(v.y-y)**2,out=new Set();for(const v of units.filter(v=>mine(v)&&v!=u).sort((p,q)=>U[p.t].cost-U[q.t].cost||far(q)-far(p))){if(over<=0)break;out.add(v);over-=U[v.t].cost}gone=out.size;units=units.filter(v=>!out.has(v))}
  sel.clear();reocc();play('crown');tip(gone?`King crowned for ${U[KING].cost}. ${gone} ${gone==1?'troop':'troops'} made way in your budget`:'King crowned. Troops near him are faster and stronger',gone?4000:undefined);sync();save()}
// ---- tools ----
function lineup(x0,y0,x1,y1){const s=foot(ut),o=[],xa=Math.min(x0,x1),xb=Math.max(x0,x1),ya=Math.min(y0,y1),yb=Math.max(y0,y1);const n=Math.max(0,left(ut));
  const ys=[];for(let y=ya;y<=yb+.01;y+=s)ys.push(y);if(!(me&1))ys.reverse();for(const y of ys)for(let x=xa;x<=xb+.01;x+=s){if(o.length>=n)return o;o.push([x,y])}return o}
const brush=(x,y)=>{const s=foot(ut),o=[],n=Math.max(1,Math.round(size/s));for(let j=0;j<n;j++)for(let i=0;i<n;i++)o.push([Math.round((x+(i-(n-1)/2)*s)/s)*s,Math.round((y+(j-(n-1)/2)*s)/s)*s]);return o};
let dry=0;function dab(x,y){let n=left(ut);for(const[a,b]of brush(x,y)){if(n<=0){if(now()-dry>2){dry=now();tip(spare(ut)>0?'Not enough budget left for that. Remove something to make room':'No more of those. Recruit more in Upgrades')}return}if(put(ut,a,b)){n--;play('put',{rate:1.25-foot(ut)*.18})}}}
function wipe(x,y){const r=size*.55+.3,n=units.length;units=units.filter(u=>!mine(u)||(u.x-x)**2+(u.y-y)**2>(r+U[u.t].r*.5)**2);if(n!=units.length){reocc();play('wipe')}}
const stroke=(a,b,f)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/.7));for(let i=1;i<=n;i++)f(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)};
const setTool=t=>{tool=t;pasting=false;arm=false;if(t!='select')sel.clear();sync()};
// ---- orders: the same buttons work before and during a battle ----
const fighting=()=>mode=='fight',list=()=>[...sel];
const mid=()=>{let x=0,y=0,n=0;for(const u of sel){x+=fighting()?sim.x[u]:u.x;y+=fighting()?sim.y[u]:u.y;n++}return n?[x/n,y/n]:[0,0]};
function issue(c){if(net.on)net.out.push(c);else sim.cmd(me,c)}
function give(f){if(!sel.size)return tip('Select some troops first');if(fighting()){const o=f({h:0,m:null});issue(o?{k:'o',ids:list(),h:o.h,m:o.m,w:o.w||0}:{k:'c',ids:list()})}
  else{const made=new Map();for(const u of sel){const old=u.o;if(!made.has(old)){const n=f(old||{h:0,m:null});made.set(old,n&&(n.h||n.m)?n:null)}u.o=made.get(old)}sync();save()}}
const sendTo=(x,y,b)=>{const c=mid(),m=b||[(c[0]+x)/2,(c[1]+y)/2],h=fighting()?0:null,o={m:[m[0],m[1],x,y]};if(fighting())give(()=>({h,...o}));else{const waits=new Map();for(const u of sel){const h=u.o?u.o.h:0,w=u.o&&u.o.w||0,k=h+','+w;if(!waits.has(k))waits.set(k,{h,w,...o});u.o=waits.get(k)}sync();save()}play('order')};
const setWait=h=>give(o=>({...o,h})),setLurk=w=>give(o=>({...o,w}));
// groups that have orders, for the flags on the map and number keys
function groups(){const by=new Map();if(sim){for(let i=0;i<sim.n;i++)if(sim.hp[i]>0&&sim.team[i]==me&&sim.st[i]){const k=sim.g[i];if(!by.has(k))by.set(k,{ids:[],x:0,y:0,G:sim.groups[k],st:sim.st[i]});const q=by.get(k);q.ids.push(i);q.x+=sim.x[i];q.y+=sim.y[i]}}
  else for(const u of units)if(mine(u)&&u.o){if(!by.has(u.o))by.set(u.o,{ids:[],x:0,y:0,o:u.o});const q=by.get(u.o);q.ids.push(u);q.x+=u.x;q.y+=u.y}
  return[...by.values()].slice(0,40).map(q=>({...q,x:q.x/q.ids.length,y:q.y/q.ids.length}))}
// ---- pointer and camera ----
const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};let pan=null,space=false,zg=0,za=null;const ptr=new Map();let pinch=0,wait=null;const PHONE=matchMedia('(max-width:640px),(max-height:480px)');
const pick=w=>{let b=null,bd=9;if(fighting()){for(let i=0;i<sim.n;i++)if(sim.hp[i]>0&&sim.team[i]==me){const d=Math.hypot(sim.x[i]-w[0],sim.y[i]-w[1])-U[sim.t[i]].r;if(d<bd){bd=d;b=i}}}else for(const u of units)if(mine(u)){const d=Math.hypot(u.x-w[0],u.y-w[1])-U[u.t].r;if(d<bd){bd=d;b=u}}return bd<8/g.cam.z+.15?b:null};
const handle=s=>{if(mode!='plan'||tool!='select')return null;for(const q of groups()){if(!q.o.m||!q.ids.some(u=>sel.has(u)))continue;const o=q.o,a=g.screen(o.m[2],o.m[3]),b=g.screen(...bez({m:o.m,cx:q.x,cy:q.y},.5));if(Math.hypot(a[0]-s[0],a[1]-s[1])<16)return{k:'end',q};if(Math.hypot(b[0]-s[0],b[1]-s[1])<16)return{k:'bend',q}}return null};
cv.onpointerdown=e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}cv.focus({preventScroll:true});const s=pos(e),w=g.world(...s);ptr.set(e.pointerId,s);
  if(ptr.size==2){if(drag&&drag.did)back();drag=null;pan=null;calm();const[a,b]=[...ptr.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);return}if(ptr.size>2)return;
  if(mode=='demo')return;if(e.button||space||mode=='over'){pan={s,from:s,right:e.button==2};return}
  // a finger waits until it moves or lifts, so the first finger of a pinch never places anything
  if(e.pointerType=='touch'){const w0=wait={s,w,go(hold){calm();press(e,s,w,hold)}};if(fighting())w0.t=setTimeout(()=>{if(wait==w0){w0.go(true);if(navigator.vibrate)navigator.vibrate(12)}},330);return}
  press(e,s,w)};
const calm=()=>{if(wait)clearTimeout(wait.t);wait=null},ours=w=>four()?((z)=>w[0]>z[0]-1&&w[0]<z[2]+1&&w[1]>z[1]-1&&w[1]<z[3]+1)(zoneOf(me)):w[0]>0&&w[0]<W&&(me?w[1]>H-DEPLOY&&w[1]<H:w[1]>0&&w[1]<DEPLOY);
function press(e,s,w,hold){const finger=e.pointerType=='touch';$('#dock').classList.remove('more');
  if(tool=='hand'&&mode=='plan'&&!arm){pan={s,from:s};return}
  if(finger&&!arm&&!pasting&&(mode=='plan'?(tool=='paint'||tool=='fill')&&!ours(w):fighting()&&!hold)){pan={s,from:s,tap:fighting()?w:null};return}
  if(net.on&&net.mine&&mode=='plan')return tip('Press Ready again to change your army');
  if(arm&&sel.size){drag={k:'send',a:w,b:w};return}
  const L={a:w,b:w,s};
  if(fighting()){drag={k:'box',add:e.shiftKey,...L};return}
  if(pasting){pasteAt(w);return}
  if(tool=='select'){const h=handle(s);if(h){push();const o={...h.q.o,m:h.q.o.m.slice()};for(const u of h.q.ids)u.o=o;drag={...h,o,cx:h.q.x,cy:h.q.y,...L};return}
    const u=pick(w);if(u){if(!sel.has(u)){if(!e.shiftKey)sel.clear();const grp=u.o?units.filter(v=>v.o==u.o):[u];grp.forEach(v=>sel.add(v))}drag={k:'move',...L}}else drag={k:'box',add:e.shiftKey,...L};sync();return}
  push();if(tool=='fill'){drag={k:'fill',did:1,...L};return}drag={k:'paint',did:1,...L};tool=='erase'?wipe(...w):dab(...w)}
cv.onpointermove=e=>{const s=pos(e),w=g.world(...s);mouse=w;
  if(ptr.has(e.pointerId)){const o=ptr.get(e.pointerId);ptr.set(e.pointerId,s);if(ptr.size==2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),c=[(a[0]+b[0])/2,(a[1]+b[1])/2];zoomAt(g.cam.z*d/Math.max(1,pinch),c);zg=0;pinch=d;move(-(s[0]-o[0])/2,-(s[1]-o[1])/2);return}}
  if(wait){if(Math.hypot(s[0]-wait.s[0],s[1]-wait.s[1])<7)return;wait.go()}
  if(pan){move(-(s[0]-pan.s[0]),-(s[1]-pan.s[1]));pan.s=s;return}
  if(!drag){cv.style.cursor=mode=='plan'&&tool=='select'&&handle(s)?'grab':pasting||arm?'copy':'crosshair';return}
  if(drag.k=='paint')stroke(drag.b,w,tool=='erase'?wipe:dab);drag.b=w;
  if(drag.k=='end'){drag.o.m[2]=clamp(w[0],1,W-1);drag.o.m[3]=clamp(w[1],1,H-1)}
  if(drag.k=='bend'){const m=drag.o.m;m[0]=2*w[0]-(drag.cx+m[2])/2;m[1]=2*w[1]-(drag.cy+m[3])/2}};
let lastTap=null;
const up=e=>{const s=ptr.get(e.pointerId)||pos(e);if(wait&&ptr.size==1)wait.go(fighting());ptr.delete(e.pointerId);
  if(!drag&&!pan&&pinch&&ptr.size==1){const r=[...ptr.values()][0];pinch=0;pan={s:r,from:r};return}pinch=0;
  if(pan){const p=pan;pan=null;if(p.right&&Math.hypot(s[0]-p.from[0],s[1]-p.from[1])<5&&sel.size&&mode!='over'&&!(net.on&&net.mine&&mode=='plan'))sendTo(...g.world(...s));return}
  if(!drag)return;const{k,a,b}=drag,d=drag;drag=null;const click=Math.hypot(s[0]-(d.s||s)[0],s[1]-(d.s||s)[1])<6,t=performance.now();
  if((k=='box'||k=='paint'||k=='move'||k=='fill')&&click&&tool!='erase'){const u=pick(a),dbl=lastTap&&t-lastTap.t<380&&Math.hypot(s[0]-lastTap.s[0],s[1]-lastTap.s[1])<14;lastTap=dbl?null:{t,s};
    if(dbl&&u!=null){if(!fighting()&&(u.t==0||u.t==KING)&&!net.dr){crown(u);return}const ty=fighting()?sim.t[u]:u.t;if(!fighting())tool='select';sel.clear();if(fighting()){for(let i=0;i<sim.n;i++)if(sim.hp[i]>0&&sim.team[i]==me&&sim.t[i]==ty)sel.add(i)}else for(const v of units)if(mine(v)&&v.t==ty)sel.add(v);sync();return}}
  if(k=='send'){const bent=Math.hypot(b[0]-a[0],b[1]-a[1])>2;arm=false;const c=mid();sendTo(clamp(a[0],1,W-1),clamp(a[1],1,H-1),bent?[clamp(2*b[0]-(c[0]+a[0])/2,1,W-1),clamp(2*b[1]-(c[1]+a[1])/2,1,H-1)]:null);sync();return}
  if(k=='fill')for(const[x,y]of lineup(...a,...b))put(ut,x,y);
  if(k=='box'){if(!d.add)sel.clear();const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
    if(click){const u=pick(a);if(u!=null)sel.add(u)}else if(fighting()){for(let i=0;i<sim.n;i++)if(sim.hp[i]>0&&sim.team[i]==me&&sim.x[i]>x0&&sim.x[i]<x1&&sim.y[i]>y0&&sim.y[i]<y1)sel.add(i)}else for(const u of units)if(mine(u)&&u.x>x0&&u.x<x1&&u.y>y0&&u.y<y1)sel.add(u)}
  if(k=='move'){const dx=Math.round(b[0]-a[0]),dy=Math.round(b[1]-a[1]);if(dx||dy){if(list().every(u=>okAt(u.t,u.x+dx,u.y+dy,sel))){push();for(const u of sel){u.x+=dx;u.y+=dy}reocc()}else tip('No room there')}}
  if(k=='end'||k=='bend')for(let i=0;i<4;i++)d.o.m[i]=clamp(d.o.m[i],1,(i%2?H:W)-1);
  sync();save()};cv.onpointerup=up;cv.onpointercancel=e=>{ptr.delete(e.pointerId);calm();pan=null;if(drag){drag=null;sync();save()}};cv.oncontextmenu=e=>e.preventDefault();cv.onpointerleave=()=>{if(!drag)mouse=null};
const bound=()=>{g.cam.x=clamp(g.cam.x,-4,W+4);g.cam.y=clamp(g.cam.y,-4,H+4)},move=(px,py)=>{g.cam.x+=g.flip*px/g.cam.z;g.cam.y-=g.flip*py/g.cam.z/Math.cos(g.cam.tilt);bound()};
const zoomAt=(z,s)=>{const a=g.world(...s);g.cam.z=clamp(z,zMin(),70);const b=g.world(...s);g.cam.x+=a[0]-b[0];g.cam.y+=a[1]-b[1];bound()},zMin=()=>Math.min(innerWidth/(W+8),innerHeight/(H+8))*.9;
$$('#zoom [data-z]').forEach(b=>b.onclick=()=>{zg=clamp((zg||g.cam.z)*+b.dataset.z,zMin(),70);za=[innerWidth/2,(innerHeight-$('#dock').getBoundingClientRect().height)/2]});
// iPhones zoom the page itself unless told not to
$('#whole').onclick=()=>{wide=!wide;fit(wide)};
// nor may a finger scroll, select or magnify the page
cv.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('touchmove',e=>{if(e.cancelable&&!e.target.closest('input,.page,.veil'))e.preventDefault()},{passive:false});
for(const q of['#dock','#top','#flags'])$(q).oncontextmenu=e=>e.preventDefault();
for(const e of['gesturestart','gesturechange'])document.addEventListener(e,v=>v.preventDefault(),{passive:false});
cv.addEventListener('wheel',e=>{e.preventDefault();if(mode=='demo')return;const d=e.deltaY*(e.deltaMode==1?18:1);zg=clamp((zg||g.cam.z)*Math.exp(-clamp(d,-240,240)*.0019),zMin(),70);za=pos(e)},{passive:false});
const fit=(all=false)=>{const d=$('#dock').getBoundingClientRect().height,h=innerHeight-d-20,plan=mode=='plan',ct=Math.cos(view[plan?'plan':'fight']==3?.62:0);
  // frame both armies, with room around them; the menu covers the bottom of the screen
  let x0=W,x1=0,y0=H,y1=0;const see=(x,y)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)};if(sim){for(let i=0;i<sim.n;i++)if(sim.hp[i]>0)see(sim.x[i],sim.y[i])}else for(const u of units)see(u.x,u.y);if(!all&&four()){const z=zoneOf(me);if(plan){see(z[0],z[1]);see(z[2],z[3])}}else if(!all){see(55,me?H-36:32);see(105,me?H-DEPLOY-6:DEPLOY+6)}
  if(all||x1<x0){x0=y0=0;x1=W;y1=H}const m=all?1:6;g.cam.z=clamp(Math.min(innerWidth/(x1-x0+m*2),(h-54)/((y1-y0+m*2)*ct)),zMin(),30);if(PHONE.matches&&plan&&!all)g.cam.z=Math.max(g.cam.z,Math.min(g.cam.z*1.6,(h-54)/((y1-y0+m*2)*ct)));zg=0;g.cam.x=(x0+x1)/2;g.cam.y=(y0+y1)/2-g.flip*(d-34)/2/g.cam.z/ct};let wide=false;
// ---- keyboard ----
const keys={};addEventListener('keydown',e=>{if(/INPUT|SELECT/.test(e.target.tagName)&&e.target.type!='range')return;const k=e.key.toLowerCase();if(k=='escape'){if(!closeAll()){arm=pasting=false;sel.clear();sync()}return}if($$('.page,.veil').some(p=>!p.hidden)||(mode=='demo'&&k!='m'))return;
  if((e.ctrlKey||e.metaKey)&&mode=='plan'){if(k=='z')back();else if(k=='a')$('#all').click();else if(k=='c'||k=='v')$('#paste').click();else return;e.preventDefault();return}if(e.ctrlKey||e.metaKey)return;
  keys[k]=1;if(k==' '){space=true;if(e.target.tagName!='BUTTON')e.preventDefault();if(fighting()&&!e.repeat&&!net.on&&e.target.tagName!='BUTTON')$('#pause').click()}
  if(e.repeat)return;if(k=='enter'&&mode=='plan'&&e.target.tagName!='BUTTON')$('#go').click();if(k=='m'){S.mute=!S.mute;setVol();save();tip(S.mute?'Sound off':'Sound on')}if(k=='f'){wide=!wide;fit(wide)}if(k=='v')setView(view[mode=='plan'?'plan':'fight']==3?2:3);
  if((k=='delete'||k=='backspace')&&sel.size&&mode=='plan')$('#del').click();if(k=='h'&&mode!='over')fighting()?$('#fhold').click():setWait(FOREVER);if(k=='g'&&mode!='over')fighting()?$('#fgo').click():$('#noord').click();if(k=='t'&&mode!='over')armSend();
  if(k>='1'&&k<='9'){const q=groups()[k-1];if(q){sel=new Set(q.ids);if(mode=='plan')tool='select';sync()}}
  if(mode=='plan'){const m={b:'paint',r:'fill',e:'erase',q:'select'}[k];if(m)setTool(m);if(k=='['||k==']'){size=clamp(size+(k==']'?1:-1),1,12);$('#size').value=size}}});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=0;if(e.key==' ')space=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;space=false});
// ---- menu bar ----
// shrink the menu a little on narrower screens rather than wrap it
const scale=()=>{const w=innerWidth;document.documentElement.style.setProperty('--z',w<880?1:Math.min(S.big?1.22:1,(w-24)/1190))};
const css=k=>cols()[k],mk=(k,col)=>{const c=document.createElement('canvas');icon(c,k,col);return c};
for(let t=0;t<NT;t++){const b=document.createElement('button');b.className='key troop';b.dataset.t=t;b.setAttribute('aria-label',U[t].n);b.append(mk(U[t].k,'#fff'),document.createElement('span'));b.onclick=()=>{ut=t;if(tool!='fill')tool='paint';pasting=arm=false;sel.clear();sync()};$('#troops').append(b)}
$$('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));$('#size').oninput=e=>{size=+e.target.value};
$('#more').onclick=()=>{$('#dock').classList.toggle('more');sync()};$$('.ex').forEach(b=>b.addEventListener('click',()=>{$('#dock').classList.remove('more');sync()}));
$('#slow').onclick=()=>tip(`Triangles, Needles and Nonagons cost over ${SHOTCAP.share*100}% of your army, so they fire slower. Add other shapes`,4500);
$('#bud').onclick=()=>{if(PHONE.matches&&net.on&&!net.me)showRules()};$('#undo').onclick=back;$('#clear').onclick=()=>{push();setMine([])};
$('#all').onclick=()=>{tool='select';pasting=false;sel=new Set(units.filter(mine));sync()};
$('#paste').onclick=()=>{if(sel.size){const c=mid();clip=list().filter(u=>u.t!=KING).map(u=>({t:u.t,x:u.x-Math.round(c[0]),y:u.y-Math.round(c[1]),o:u.o&&!u.o.m?u.o:null}));sel.clear();pasting=true;tool='select';tip('Click where to paste')}else if(clip){pasting=!pasting}else tip('Select some troops first');sync()};
function pasteAt(w){push();let n=0;const L=Array.from({length:10},(_,t)=>spare(t));let cash=room();for(const u of clip){if(cash<U[u.t].cost||L[u.t]<=0)continue;if(put(u.t,u.x+Math.round(w[0]),u.y+Math.round(w[1]),u.o)){L[u.t]--;cash-=U[u.t].cost;n++}}if(n<clip.length)tip(n?`Pasted ${n} of ${clip.length}. The rest did not fit or ran out`:'No room, or no troops left');if(!n)undo.pop();sync();save()}
$('#wait').oninput=e=>{setWait(WAITS[e.target.value])};$('#lurk').oninput=e=>setLurk(WAITS[e.target.value]);$('#noord').onclick=()=>give(()=>null);$('#del').onclick=()=>{push();units=units.filter(u=>!sel.has(u));sel.clear();reocc();sync();save()};
const armSend=()=>{if(!sel.size)return tip('Select some troops first');arm=!arm;if(arm)tip('Click where to send them. Hold and drag to bend the path');sync()};$('#send').onclick=$('#fsend').onclick=armSend;
$('#fall').onclick=()=>{sel.clear();for(let i=0;i<sim.n;i++)if(sim.hp[i]>0&&sim.team[i]==me)sel.add(i);sync()};$('#fhold').onclick=()=>give(()=>({h:FOREVER,m:null}));$('#fgo').onclick=()=>give(()=>null);
$('#pause').onclick=()=>{paused=!paused;if(Au)Au.pause(paused);sync()};$$('[data-sp]').forEach(b=>b.onclick=()=>{speed=+b.dataset.sp;paused=false;if(Au)Au.pause(false);sync()});
const setView=v=>{view[mode=='plan'?'plan':'fight']=v;sync()};$$('[data-v]').forEach(b=>b.onclick=()=>setView(+b.dataset.v));
const leaveText=()=>!four()?'Leave the match with your friend?':net.me?'Leave the match? The others play on without you.':'You are the host, so leaving ends the match for everyone. Leave?';
$('#leave').onclick=()=>{if(net.on){if(!confirm(leaveText()))return;netClose();endNet()}else if(endless){if(mode=='fight'&&confirm('Leaving this battle costs a life. Leave?')){sim.over=1;finish()}}else toPlan()};
const alone=()=>!net.on&&mode!='demo',campaign=()=>alone()&&!endless;
const scoreText=short=>seated().map(p=>short?net.score[p]:who(p)+' '+net.score[p]).join(short?' : ':'  ·  ');
function sync(){const plan=mode=='plan',N=net.on,C=alone(),D=N&&net.dr;document.body.dataset.campaign=String(C);document.body.dataset.draft=String(!!D);$('#lvb').hidden=!campaign();$('#upgrades').hidden=!C;$('#squads').hidden=!D||!plan;$('#lvb').disabled=mode=='fight';$('#matchrules').hidden=!N||!plan||!!D&&!!me;document.body.dataset.mode=mode;flagBox.classList.toggle('thru',plan&&tool!='select');$('#more').setAttribute('aria-expanded',$('#dock').classList.contains('more'));$('#bar').hidden=!plan;$('#bar2').hidden=plan;$('#orders').hidden=!plan||!sel.size;$('#brush').hidden=!plan||tool=='select'||tool=='fill';$('#army').hidden=!plan||N;$('#bud').hidden=!plan||!N;$('#score').hidden=plan;$('#spd').hidden=N;$('#fbar').querySelector('.v').hidden=N;$('#friend').hidden=true;
  const on=(q,f)=>$$(q).forEach(b=>{const v=!!f(b);b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)});
  on('[data-tool]',b=>b.dataset.tool==tool&&!pasting);on('.troop',b=>+b.dataset.t==ut&&(tool=='paint'||tool=='fill'));on('[data-v]',b=>+b.dataset.v==view[plan?'plan':'fight']);on('[data-sp]',b=>+b.dataset.sp==speed&&!paused);on('#paste',()=>pasting);on('#send,#fsend',()=>arm);
  $('#paste span').textContent=sel.size||!clip?'Copy':'Paste selection';$('#pause').textContent=paused?'Resume':'Pause';$('#undo').disabled=!undo.length;$('#upgrades').disabled=!C||!plan;
  $('#lvl').textContent=N?D?`Draft  ${net.score[me]} : ${net.score[1-me]}${PHONE.matches?'':'  first to '+D.need}`:four()?(PHONE.matches?'Wins ':`Match ${net.code}  `)+scoreText(PHONE.matches):`Match ${net.code}  ${net.score[me]} : ${net.score[1-me]}`:endless?`Wave ${S.run.wave} · ${S.run.lives} ${S.run.lives==1?'life':'lives'} left`:'Level '+S.level;$('#lvl').disabled=!N;$('#lvl').title=N?'See past battles':'';
  if(plan&&N){const c=room();$('#bud').classList.toggle('bad',c<0);$('#budl').textContent=c<0?fmt(-c)+' over budget':fmt(c)+' left';$('#budo').textContent=`of ${fmt(cap())}${c<0?', remove some troops':D?(PHONE.matches?'':', grows every round'):net.me?four()?', set by the host':', set by your friend':''}`;$('#budh').hidden=!!net.me||!!D;if(document.activeElement!=$('#budi'))$('#budi').value=net.budget;$('#budm').disabled=net.budget<=200;$('#budi').max=maxBud(net.n);$('#budp').disabled=net.budget>=maxBud(net.n)}
  const over=room()<0;$('#cbud').hidden=!plan||!C;if(plan&&C){const c=room();$('#cbud').classList.toggle('bad',over);$('#cbudl').textContent=over?fmt(-c)+' over':fmt(c)+' left';$('#cbudo').textContent='Budget '+fmt(cap())}
  const by=Array(NT).fill(0);if(plan)for(const u of units)if(mine(u))by[u.t]+=U[u.t].cost;const fr=fireRate(by);$('#slow').hidden=!plan||fr>.98;$('#slow').textContent=`Too many shooters: ${Math.round(100-fr*100)}% slower`;
  if(plan){const n=Array.from({length:NT},(_,t)=>left(t));$$('.troop').forEach((b,t)=>{b.hidden=D?t!=KING&&!D.picks[me].includes(t):t==KING;b.lastChild.textContent=fmt(Math.max(0,N?n[t]:spare(t)));b.classList.toggle('out',n[t]<=0)});
    const a=spent(),en=units.reduce((s,u)=>s+(mine(u)?0:U[u.t].cost),0),of=cap();$('#army i b').style.width=Math.min(100,100*a/Math.max(1,of))+'%';$('#army span').innerHTML=N?`Army ${fmt(a)} of ${fmt(of)}`:`Army ${fmt(a)}<span class="x"> · Enemy ${fmt(en)}</span>`;
    const go=$('#go');go.classList.toggle('wait',N&&!!net.mine);go.classList.toggle('over',C&&over);const nr=N?others().filter(p=>net.theirs[p]).length:0;go.style.fontSize=N&&(nr||net.mine)?'15px':'';go.textContent=N?four()?(net.mine||nr?`${net.mine?'':'Ready? '}${nr+(net.mine?1:0)} of ${others().length+1} ready`:'Ready'):(net.mine?'Waiting for friend':nr?'Ready? Friend is waiting':'Ready'):'Fight';
    if(sel.size){const h=new Set(list().map(u=>u.o?u.o.h:0)),v=h.size==1?[...h][0]:null;$('#seln').textContent=fmt(sel.size)+' selected';$('#waitv').textContent=v==null?'mixed':waitTxt(v);if(v!=null)$('#wait').value=Math.max(0,WAITS.indexOf(v));$('#noord').disabled=!list().some(u=>u.o);
      const go=list().filter(u=>u.o&&u.o.m),L=new Set(go.map(u=>u.o.w||0)),w=L.size==1?[...L][0]:null;$('#lurkl').hidden=!go.length;$('#waitl').textContent=go.length?'Leave after':'Wait';$('#lurkv').textContent=w==null?'mixed':waitTxt(w);if(w!=null)$('#lurk').value=Math.max(0,WAITS.indexOf(w))}}
  else['#fhold','#fsend','#fgo'].forEach(q=>$(q).disabled=!sel.size||mode!='fight');
  tally()}
function tally(){if(!sim)return;const o=seated(),E=$('#score');while(E.children.length>o.length)E.lastChild.remove();while(E.children.length<o.length)E.append(document.createElement('b'));o.forEach((p,i)=>{const b=E.children[i];b.textContent=fmt(sim.cnt[p]);b.style.color=css(p)})
  if(four()&&mode=='fight'&&!sim.told&&!sim.cnt[me]&&sim.over<0){sim.told=1;tip('Your army is gone. Watch who wins',5000)}}
// ---- pages ----
// Leaving Upgrades by any route refreshes the troop counts, so new recruits can be placed straight away.
const closeAll=()=>{let any=0;const shop=!$('#p-upg').hidden;$$('.page,.veil').forEach(p=>{if(!p.hidden&&p.id!='v-end'&&p.id!='nogl'&&p.id!='v-net'&&(p.id!='v-draft'||drView)){p.hidden=true;any=1}});if(shop&&alone())sync();return any},show=id=>{closeAll();$(id).hidden=false;const f=$(id+' button:not(:disabled)');if(f)f.focus({preventScroll:true})};
$$('[data-close]').forEach(b=>b.onclick=()=>{closeAll();if(mode=='demo')home2();sync()});const home2=()=>{$('#h-play').focus({preventScroll:true})};
$('#menu').onclick=()=>{menuText();show('#v-menu')};const menuText=()=>{$('#m-mus').value=S.mus??.7;$('#m-sfx').value=S.sfx??.8;$('#m-home').hidden=mode=='demo';$('#m-col').textContent='Colours: '+PALS[S.pal][0];$('#m-big').textContent='Menu size: '+(S.big?'large':'normal');$('#m-reset').hidden=net.on;$('#m-reset').textContent=endless&&mode!='demo'?'Start a new run':'Reset solo progress'};
for(const[q,k]of[['#m-mus','mus'],['#m-sfx','sfx']])$(q).oninput=e=>{S[k]=+e.target.value;S.mute=false;setVol();if(k=='sfx')play('clash')},$(q).onchange=()=>save();$('#m-home').onclick=()=>{closeAll();if(net.on){if(!confirm(leaveText()))return;netClose();endNet()}else if(endless&&mode=='fight'&&!confirm('Leaving this battle costs a life. Leave?'))return;home()};$('#m-col').onclick=()=>{S.pal^=1;paint();menuText();save()};$('#m-big').onclick=()=>{S.big=!S.big;paint();menuText();save()};$('#m-help').onclick=()=>show('#v-help');
$('#m-reset').onclick=()=>{if(endless&&mode!='demo'){if(!confirm('End this run and start again from wave 1?'))return;closeAll();S.run=null;return enterEndless()}if(!confirm('Start the campaign over from level 1?'))return;const k=S;endless=false;S=fresh();Object.assign(S,{pal:k.pal,mute:k.mute,mus:k.mus,sfx:k.sfx,v:3,maps:25,big:k.big,seen:1,run:k.run,best:k.best});units=[];closeAll();save();toPlan();home()};
function paint(){const c=cols(),r=document.documentElement.style;g.col=c.map(hex);g.four=four()?1:0;r.setProperty('--me',c[me]);r.setProperty('--foe',c[seated()[1]]);scale();$$('.troop canvas').forEach((v,t)=>icon(v,U[t].k,'#'+hex(c[me]).map(x=>Math.round((x*.72+.28)*255).toString(16).padStart(2,'0')).join('')))}
// upgrade tree

let node=null;const NP=(b,i)=>TREE_POS[b][i];
const nst=(b,i)=>pl().up[b+'.'+i]?'have':i&&!pl().up[b+'.'+(i-1)]?'no':'can';
function upgrades(){
 $('#gold').textContent=fmt(pl().gold);
 $('#upg-note').textContent=!endless&&pl().gold==0&&S.open==1&&!S.attempts[1]?
  '':
  endless?'These troops, gold and upgrades last for this run only. Buy a troop\'s first upgrade in the tree to unlock it. Hold to buy faster.':(S.level==1&&!S.cleared[1]?'Your first 24 gold buys 24 Circles. Buy a troop\'s first upgrade in the tree to unlock it. Hold to buy faster.':'Recruits stay with you. Larger armies cost more to expand: compare the next recruit price with permanent upgrades. Swipe the tree on a phone.');
 const T=$('#tree');T.innerHTML='';
 const box=T.getBoundingClientRect(),sc=Math.min(box.width,box.height)-60;
 const f=p=>[(p[0]-50)*sc/100+box.width/2,(p[1]-50)*sc/100+box.height/2];
 let l='';TREE.forEach((b,bi)=>{let p=[50,50];for(let i=0;i<3;i++){
  const q=NP(bi,i),[a,c]=[f(p),f(q)],bend=[a[0]+(c[0]-a[0])*.35,c[1]+(a[1]-c[1])*.18];
  l+=`<path d="M${a} L${bend} L${c}" class="${nst(bi,i)}"/>`;p=q}});
 T.innerHTML=`<svg class="l" aria-hidden="true">${l}</svg>`;
 const hub=document.createElement('div');hub.className='node hub have';hub.style.left=hub.style.top='50%';hub.append(mk('circle','#fff'));T.append(hub);
 TREE.forEach((b,bi)=>b.s.forEach((a,i)=>{
  const st=nst(bi,i),n=document.createElement('button'),p=f(NP(bi,i));
  n.className='node '+st+(node&&node[0]==bi&&node[1]==i?' sel':'');
  n.style.left=p[0]+'px';n.style.top=p[1]+'px';
  n.setAttribute('aria-label',a[0]+': '+a[1]+(TREE[bi].t>0&&TREE[bi].t<10&&i==0?', unlocks '+U[TREE[bi].t].n:'')+'. '+(st=='have'?'Owned':nodeCost(bi,i)+' gold'));
  n.setAttribute('aria-pressed',!!(node&&node[0]==bi&&node[1]==i));
  if(b.t<0)n.innerHTML='<span class="pr"></span>';else n.append(mk(U[b.t].k,st=='have'?'#fff':'#3a4048'));
  if(st!='have')n.insertAdjacentHTML('beforeend',`<small class="pr">${fmt(nodeCost(bi,i))}</small>`);
  n.onclick=()=>{node=[bi,i];T.querySelectorAll('.node.sel').forEach(x=>{x.classList.remove('sel');x.setAttribute('aria-pressed','false')});n.classList.add('sel');n.setAttribute('aria-pressed','true');about(bi,i)};
  T.append(n)
 }));
 if(node)about(...node);else{$('#nd-copy').innerHTML='<h3>Build your advantage</h3><p>Follow any crooked branch. Each shape has three permanent upgrades.</p>';$('#buy-node').hidden=true}
 const R=$('#recs');R.innerHTML='';for(let t=0;t<10;t++){
  const d=document.createElement('div'),full=pl().own[t]>=CAP[t],price=recruitCost(t,pl().own[t]),open=unlocked(t,pl().up);d.className='rec'+(open?'':' locked');
  d.append(mk(U[t].k,'#3a4048'));
  d.insertAdjacentHTML('beforeend',`<span>${U[t].n}</span><span>${fmt(pl().own[t])} <small>/ ${fmt(CAP[t])}</small></span>`);
  const b=document.createElement('button');b.className='key';b.dataset.rec=t;
  b.innerHTML=full?'Full':`<span class="pr">${price}</span>`;b.disabled=full||pl().gold<price;
  b.setAttribute('aria-label',`Recruit one ${U[t].n} for ${price} gold`);
  if(open)hold(b,t);else{b.textContent='Locked';b.disabled=false;b.setAttribute('aria-label',`${U[t].n} locked. Show its unlock in the tree`);b.onclick=()=>{node=[unlockNode(t),0];upgrades();$('#nd-copy').scrollIntoView({block:'nearest'})}}
  d.append(b);R.append(d)
 }
}
const about=(b,i)=>{
 const a=TREE[b].s[i],st=nst(b,i),t=TREE[b].t,c=nodeCost(b,i);
 $('#nd-copy').innerHTML=`<h3>${a[0]}</h3><p>${t>0&&t<10&&i==0?`Unlocks ${U[t].n}s for recruiting. `:''}${a[1]}.${t>=0&&i==0?' '+U[t].role+'.':''}</p>`;
 const buy=$('#buy-node');buy.hidden=false;buy.disabled=st!='can'||pl().gold<c;
 buy.textContent=st=='have'?'Owned':st=='no'?'Requires previous upgrade':`Buy upgrade · ${fmt(c)} gold`;
};
$('#buy-node').onclick=()=>{if(node)buyNode()};
$('#return-recruits').onclick=()=>{closeAll();fit();tip('Choose a shape, then Paint or Fill to place your recruits.',3500)};
function buyNode(){const[b,i]=node,c=nodeCost(b,i),st=nst(b,i);if(st=='can'){if(pl().gold<c)play('no'),tip('Not enough gold. Even defeats earn gold.');else{pl().gold-=c;pl().up[b+'.'+i]=1;play('buy');save()}}upgrades()}
let ht;const stopHold=()=>{clearTimeout(ht);if(!$('#p-upg').hidden)upgrades()};function hold(b,t){const one=()=>{const price=recruitCost(t,pl().own[t]);if(!unlocked(t,pl().up)||pl().own[t]>=CAP[t]||pl().gold<price)return false;pl().own[t]++;pl().gold-=price;b.innerHTML=`<span class="pr">${recruitCost(t,pl().own[t])}</span>`;$('#gold').textContent=fmt(pl().gold);b.previousSibling.firstChild.textContent=fmt(pl().own[t])+' ';play('coin');return true};
  b.onpointerdown=e=>{e.preventDefault();let d=260;const go=()=>{if(one()){d=Math.max(12,d*.8);ht=setTimeout(go,d)}else save()};clearTimeout(ht);go();const done=()=>{save();stopHold();removeEventListener('pointerup',done);removeEventListener('pointercancel',done);removeEventListener('blur',done)};addEventListener('pointerup',done,{once:true});addEventListener('pointercancel',done,{once:true});addEventListener('blur',done,{once:true})};b.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();one();save();upgrades();const n=$(`[data-rec="${t}"]`);if(n)n.focus()}}}
$('#upgrades').onclick=()=>{if(!alone()||mode=='fight')return;show('#p-upg');upgrades();const p=$('#tree-scroll');p.scrollLeft=(p.scrollWidth-p.clientWidth)/2};
$('#lvb').onclick=()=>{
 if(!campaign()||mode=='fight')return;
 mapGrid($('#lvmaps'),S.map??campaignMap(S.level),i=>{S.map=i;if(mode=='demo')save();else loadLevel(S.level);$('#lvb').click()});
 $('#campaign-summary').textContent=`${Object.keys(S.cleared).length} / ${LEVELS} cleared · Your army and upgrades survive defeat.`;
 const L=$('#levels');L.innerHTML='';
 for(let n=1;n<=LEVELS;n++){
  const b=document.createElement('button'),c=CAMPAIGN[n-1];b.className='lv'+(n==S.level?' on':'')+(S.cleared[n]?' done':'');b.disabled=n>S.open;
  b.innerHTML=`<strong>${String(n).padStart(2,'0')}</strong><span>${c.name}</span><small>${n>S.open?'Locked':S.cleared[n]?'Cleared':'Next battle'} · ${MAPS[c.map].n}</small>`;
  b.onclick=()=>{closeAll();S.map=null;S.level=n;enter()};L.append(b)
 }show('#p-lv')
};
// what a troop does, what it beats and what beats it: shown when you point at it
const LOSES=t=>t==KING?COUNTERS.king:COUNTERS.beats.indexOf(t);
function describe(t,el){el.innerHTML='';const u=U[t],h=document.createElement('h3'),p=document.createElement('p');h.innerHTML=`<span>${u.n}</span><span class="pr">${u.cost}</span>`;h.className='cost';p.textContent=u.role+'.'+(SHOOTERS.includes(t)?` Keep shooters under ${SHOTCAP.share*100}% of your army or they all fire slower.`:'');el.append(h,p);const r=document.createElement('div');r.className='vs';const row=(w,q,c)=>{const d=document.createElement('span');d.className=c;d.append(w,mk(U[q].k,'currentColor'),U[q].n);r.append(d)};if(t!=KING)row('Beats',COUNTERS.beats[t],'good');row('Loses to',LOSES(t),'bad');el.append(r);if(t==0&&!net.dr){const k=document.createElement('p');k.className='k';k.textContent='Double-click one on the map to crown him King.';el.append(k)}}
let cardT;const card=(t,b)=>{clearTimeout(cardT);const c=$('#hover');describe(t,c);c.hidden=false;const r=b.getBoundingClientRect(),w=c.offsetWidth;c.style.left=clamp(r.left+r.width/2-w/2,8,innerWidth-w-8)+'px';c.style.top=r.top-c.offsetHeight-12+'px'},uncard=(ms=0)=>{clearTimeout(cardT);cardT=setTimeout(()=>$('#hover').hidden=true,ms)};
// a mouse has to rest on a shape, a finger has to hold it: picking one never covers the battlefield
$$('.troop').forEach((b,t)=>{let w;const off=()=>{clearTimeout(w);uncard()},soon=ms=>{clearTimeout(w);w=setTimeout(()=>card(t,b),ms)};b.onpointerenter=e=>{if(e.pointerType=='mouse')soon(450)};b.onpointerdown=e=>{off();if(e.pointerType!='mouse')soon(400)};b.onpointerup=b.onpointerleave=b.onpointercancel=off;b.onfocus=()=>{if(b.matches(':focus-visible'))card(t,b)};b.onblur=off;
  b.addEventListener('click',()=>{if(PHONE.matches&&!S.held){S.held=1;save();tip('Hold a shape to see what it does',3000)}})});
// ---- battles ----
function begin(all,seed,opt){$('#big').classList.remove('on');$('#big').textContent='';sel.clear();drag=null;arm=pasting=false;g.clearBlots();blots=[];sim=new Sim(all,ter,seed,opt);mode='fight';fxl=[];paused=false;if(net.on)speed=1;acc=0;closeAll();sync();fit();rate=heat=0;tune('war',.55,.4);if(Au)Au.sting('go')}
function toPlan(){sim=null;mode='plan';document.body.classList.remove('home');tune('plan',.2);if(Au){Au.pause(false);Au.bed(0)}sel.clear();arm=false;g.clearBlots();fxl=[];blots=[];$('#v-end').hidden=true;const b=now();for(const u of units)u.b=b+Math.random()*.15;sync();fit()}
$('#go').onclick=()=>{if(!units.some(mine))return tip('Place some troops first');if(net.on){ready(!net.mine);return}if(room()<0)return tip(brief(),4000);if(endless)S.run.live=1;save();begin(units,Math.random()*1e9|0,{mods:[modsOf(pl().up),endless?waveMods(S.run.wave):enemyMods(S.level)]})};
// in a match both players look at the stats first, then the host starts the next battle
function endKeys(){if(!net.on||mode!='over')return;const b=$('#again'),both=net.me?net.seen[me]==net.round:others().every(p=>net.seen[p]==net.round);b.disabled=net.me?both:!both;$('#endm').hidden=!!net.me||!!net.dr;$('#endm').disabled=!both;b.textContent=net.me?(both?'Waiting for host':'Done looking'):both?(net.dr&&net.dr.won>=0?'New draft':'Next battle'):four()?'Waiting for the others to look':'Waiting for your friend to look'}
$('#again').onclick=()=>{const r=result;if(net.on){if(net.me){net.seen[me]=net.round;netTx({k:'seen',r:net.round});return endKeys()}if(!others().every(p=>net.seen[p]==net.round))return;netTx({k:'next',r:net.round})}if(endless&&S.run.over){S.run=newRun(Math.random()*4294967295);units=[]}toPlan();if(net.on){matchMap();drNext()}else if(endless){loadWave();tip(brief(),6500)}else if(r&&r.won&&r.next){S.map=null;loadLevel(S.level+1);fit();tip(brief(),6500)}};$('#endw').onclick=()=>home();$('#endu').onclick=()=>{if(!alone())return;$('#again').click();$('#upgrades').click()};
function finish(){mode='over';sel.clear();arm=false;const w=sim.over,won=w==me,sec=Math.round(sim.time);$('#endg').hidden=$('#endu').hidden=net.on;$('#endh').hidden=$('#endl').hidden=!net.on;$('#endm').hidden=$('#endw').hidden=true;const st=sim.stats();statRows($('#endst'),st);$('#again').disabled=false;
  if(net.on){$('#again').classList.add('go');if(w<sim.nt)net.score[w]++;net.round++;noArmies();$('#endt').textContent=w>=sim.nt?'Nobody left standing':won?'You win':who(w)+' wins';$('#ends').textContent=`${four()?scoreText():net.score[me]+' : '+net.score[1-me]} after ${net.round} ${net.round==1?'battle':'battles'}.`;net.hist.push({w:w<sim.nt?w:-1,st,map:net.map,sec,budget:cap()});const d=net.dr;if(d){d.won=w<2&&net.score[w]>=d.need?w:-1;$('#ends').textContent=`${net.score[me]} : ${net.score[1-me]}, first to ${d.need}.`+(d.won<0?' You both pick a new card next.':'');if(d.won>=0)$('#endt').textContent=won?'You win the match':'Your friend wins the match'}endKeys()}
  else if(endless){const run=S.run,n=run.wave,gold=waveDone(run,won),best=n>S.best;S.best=Math.max(S.best,run.wave);result={won:won||run.over};save();
    $('#endt').textContent=run.over?`You made it to wave ${n}`:won?`Wave ${n} cleared`:'Defeat';$('#ends').textContent=run.over?`Out of lives. ${best?'That is a new best.':`Your best is wave ${S.best}.`}`:won?`${fmt(sim.cnt[0])} of ${fmt(sim.start[0])} troops still standing. They all come back, and the budget grows.`:`${run.lives} ${run.lives==1?'life':'lives'} left. Same enemy and map again, so change your plan.`;
    $('#endgv').textContent='+'+fmt(gold);$('#endg').hidden=$('#endu').hidden=!!run.over;$('#endw').hidden=!run.over;$('#endu').textContent='Recruit & upgrade';$('#endu').classList.toggle('go',!won);$('#again').classList.toggle('go',won||!!run.over);$('#again').textContent=run.over?'New run':won?'Next wave':'Try again'}
  else{const first=won&&!S.cleared[S.level],gold=reward(sim.worth[0],won,first,S.level,pl().up,sim.stats()[0].spent);S.attempts[S.level]=(S.attempts[S.level]||0)+1;if(won)S.cleared[S.level]=1;pl().gold+=gold;const lastOne=S.level==LEVELS;if(first&&!lastOne)S.open=Math.max(S.open,S.level+1);result={won,next:won&&!lastOne};save();
    $('#endt').textContent=w==2?'Nobody left standing':won?(lastOne?'You beat every level':'Victory'):'Defeat';$('#ends').textContent=won?`${fmt(sim.cnt[0])} of ${fmt(sim.start[0])} troops still standing after ${sec} seconds. They all come back for the next battle.`:(S.level==1&&!S.cleared[1]?'Outnumbered, not finished. Relief gold buys your first reinforcements. Recruit, deploy, and retry.':'Your army returns. The budget will not grow, so change your plan: mix other troops, or select a group and use Wait and Send to. '+CAMPAIGN[S.level-1].hint);$('#endgv').textContent='+'+fmt(gold);$('#endu').textContent=won?'Invest gold':'Recruit & upgrade';$('#endu').classList.toggle('go',!won);$('#again').classList.toggle('go',won);$('#again').textContent=won&&!lastOne?'Next level':'Try again';if(won&&lastOne)$('#again').textContent='Back to map'}
  $('#v-end').hidden=false;$('#v-end .box').scrollTop=0;(net.on||result&&result.won?$('#again'):$('#endu')).focus({preventScroll:true});tune(null,0,.7);if(Au){Au.sting(won?'win':'lose');Au.bed(0)}setTimeout(()=>{if(mode=='over')tune('plan')},5200);sync()}
function statRows(el,st){if(st.length==4)return statRows4(el,st);const a=st[me],b=st[1-me],best=s=>{const v=document.createElement('span');v.className='bst';if(s.best<0)v.textContent='None';else v.append(mk(U[s.best].k,css(s==a?me:1-me)),U[s.best].n);return v};el.innerHTML='';
  const row=(n,x,y,c)=>{const r=document.createElement('div');r.className='str'+(c||'');for(const v of[n,x,y]){const q=document.createElement('span');q.append(v);r.append(q)}el.append(r)};
  row('','You',net.on?'Friend':'Enemy',' hd');row('Total kills',fmt(a.kills),fmt(b.kills));row('Units lost',fmt(a.lost),fmt(b.lost));row('Damage dealt',fmt(a.dmg),fmt(b.dmg));row('Most effective shape',best(a),best(b));row('Army value left',fmt(a.value)+' of '+fmt(a.spent),fmt(b.value)+' of '+fmt(b.spent));
  const p=document.createElement('p');p.className='sth';p.textContent='Most effective: destroyed the most enemy gold for what it cost.';el.append(p)}
// four players: one column each, yours first
function statRows4(el,st){const o=seated();el.innerHTML='';const row=(n,f,hd)=>{const r=document.createElement('div');r.className='str four'+(hd?' hd':'');for(const v of[n,...o.map(p=>f(st[p],p))]){const q=document.createElement('span');q.append(v);r.append(q)}if(hd)o.forEach((p,i)=>r.children[i+1].style.color=css(p));el.append(r)};
  row('',(s,p)=>who(p),1);row('Total kills',s=>fmt(s.kills));row('Units lost',s=>fmt(s.lost));row('Damage dealt',s=>fmt(s.dmg));row('Best shape',(s,p)=>{if(s.best<0)return'None';const c=mk(U[s.best].k,css(p));c.title=U[s.best].n;c.setAttribute('role','img');c.setAttribute('aria-label',U[s.best].n);return c});row('Army value left',s=>fmt(s.value));row('Army cost',s=>fmt(s.spent));
  const p=document.createElement('p');p.className='sth';p.textContent='Best shape: destroyed the most enemy gold for what it cost.';el.append(p)}
// past battles against this friend: click the score, then a battle
function pastList(){const h=net.hist,n=h.length;$('#hist').textContent='Past battles';$('#hiss').textContent=n?four()?`Wins: ${scoreText()}`:`You won ${net.score[me]}, your friend won ${net.score[1-me]}.`:'No battles finished yet. They show up here after each one.';$('#hisb').hidden=true;$('#hisd').innerHTML='';const l=$('#hisl');l.innerHTML='';l.hidden=!n;
  h.map((e,i)=>{const b=document.createElement('button'),t=e.w<0?'Draw':e.w==me?'You won':four()?team(e.w)+' won':'Friend won';b.className='hisr '+(e.w<0?'':e.w==me?'w':'l');for(const v of['Battle '+(i+1),t,mapOf(e.map).n]){const s=document.createElement('span');s.textContent=v;b.append(s)}b.onclick=()=>{$('#hist').textContent=`Battle ${i+1}: ${t.toLowerCase()}`;$('#hiss').textContent=`${mapOf(e.map).n}, ${fmt(e.budget)} budget, ${e.sec} seconds.`;l.hidden=true;statRows($('#hisd'),e.st);$('#hisb').hidden=false;$('#hisb').focus({preventScroll:true})};return b}).reverse().forEach(b=>l.append(b))}
const past=()=>{if(!net.on)return;pastList();show('#v-his')};$('#lvl').onclick=past;$('#endh').onclick=past;$('#hisb').onclick=pastList;$('#endm').onclick=()=>{$('#again').click();showRules()};$('#endl').onclick=()=>$('#leave').click();
// ---- home screen: real battles on different maps play behind the menu ----
let demoAt=-1,demoT=0,demoN=0;
function home(){sim=null;mode='demo';sel.clear();arm=pasting=false;$('#v-end').hidden=true;document.body.classList.add('home');tune('plan',.2);if(Au){Au.pause(false);Au.bed(0)}$('#h-play').textContent=S.level>1||S.army&&S.army.a.length?'Campaign: level '+S.level:'Campaign';$('#h-end').textContent=S.run&&!S.run.over?'Endless: wave '+S.run.wave:'Endless';demoNext();sync();if(demoN>1)$('#h-play').focus({preventScroll:true})}
function demoNext(){demoAt=demoAt<0?[1,3,5,21][Math.random()*4|0]:(demoAt+7)%MAPS.length;demoN++;const m=makeMap(demoAt,demoN),b=shore(m),kinds=['line','wedge','flanks','deep'],army=(team)=>{const v=()=>.5+Math.random(),c=[90*v(),40*v(),36*v(),16*v(),3*v(),14*v(),4*v(),8*v(),2.5*v(),2.5*v(),1].map(Math.round),l=arrange(c,kinds[Math.random()*4|0]);return settle(team?l.map(u=>({...u,team:1,x:W-u.x,y:H-u.y})):l,b,team)};
  ter=m;blk=b;g.terrain(ter);g.clearBlots();fxl=[];blots=[];paused=false;speed=1;acc=0;sim=new Sim([...army(0),...army(1)],m,demoN*77+(Math.random()*1e6|0));for(let i=0;i<40;i++)sim.step();sim.ev.length=0;demoT=0;const c=g.cam;zg=0;c.tilt=.5;$('#h-map').textContent=MAPS[demoAt].n}
function demoCam(dt){demoT+=dt;const c=g.cam,q=demoT/30,s=demoN%2?1:-1;c.z=Math.max(innerWidth/105,innerHeight/62)*(1+.18*q);const off=innerWidth>800?innerWidth*.13/c.z:0;c.x=W/2-off+s*(q-.5)*22;c.y=H/2+Math.sin(q*2.2)*3;const f=$('#fade');f.style.opacity=demoT>28.8||sim.over>=0?1:demoT<.9?0:0;if(sim.over>=0&&demoT<28.8)demoT=28.8;if(demoT>30)demoNext()}
const enterEndless=()=>{let was=0;const live=S.run&&S.run.live;if(live){was=S.run.wave;waveDone(S.run,false)}const ended=live&&S.run.over;if(!S.run||S.run.over)S.run=newRun(Math.random()*4294967295);endless=true;loadSolo();toPlan();loadWave();
  tip(ended?`You left wave ${was} mid battle with one life left, so that run ended. This is a new one.`:live?`You left mid battle, so that cost a life. ${S.run.lives} left.`:S.run.wave==1?`3 lives. Place your Circles, buy more in Upgrades, then press Fight.${S.best?' Your best is wave '+S.best+'.':''}`:brief(),6500)};
$('#h-end').onclick=enterEndless;
const enter=()=>{if(endless){endless=false;loadSolo()}toPlan();loadLevel(S.level);fit();if(S.migrated){S.migrated=false;save();tip('25-level campaign: your recruits, gold, upgrades and unlocked levels are kept.',6000)}else tip(S.level==1&&!S.attempts[1]&&room()>=0?'Place your five Circles on your side of the line, then press Fight.':brief(),6500)};
$('#h-play').onclick=enter;$('#h-fr').onclick=()=>$('#friend').click();$('#h-set').onclick=()=>$('#menu').click();
// ---- friend matches ----
const netUi=(a)=>{$('#invite-fallback').hidden=true;$('#n-pick').hidden=a!='pick';$('#n-code').hidden=a!='code'};
// maps and budget
const TC=['#ecebe6','#c9dcc4','#9ec9e2','#cfccc3','#aeb087','#97948d','#b98f5e','#b98f5e'];
const terNote=()=>[ter.includes(T.SWAMP)?'Swamp slows troops a lot, but hides them from shots.':'',ter.includes(T.ROCK)?'Mountains block troops and shots, go around.':'',ter.sea?'Troops can only cross the sea on bridges.':''].filter(Boolean).join(' ');
function mapGrid(el,on,pick,quad=false){el.innerHTML='';(quad?MAPS4:MAPS).forEach((m,i)=>{if(quad)i+=100;const b=document.createElement('button'),c=document.createElement('canvas'),t=makeMap(i,1),x=(c.width=W,c.height=H,c.getContext('2d'));b.className='map'+(i==on?' on':'');b.setAttribute('aria-pressed',i==on);for(let y=0;y<H;y++)for(let q=0;q<W;q++){x.fillStyle=TC[t[y*W+q]];x.fillRect(q,H-1-y,1,1)}for(const[a,d,r]of t.peaks.filter(q=>q[3])){x.fillStyle='#7c7973';x.beginPath();x.moveTo(a,H-d-r*.95);x.lineTo(a+r*.95,H-d+r*.6);x.lineTo(a+r*.1,H-d+r*.6);x.fill();x.fillStyle='#fff';x.beginPath();x.moveTo(a,H-d-r*.95);x.lineTo(a+r*.4,H-d-r*.3);x.lineTo(a-r*.4,H-d-r*.3);x.fill()}b.append(c,m.n);b.onclick=()=>pick(i);el.append(b)})}
const budText=()=>{$('#n-budv').textContent=fmt($('#n-bud').value)};$('#n-bud').oninput=budText;
$('#matchrules').onclick=()=>{if(!net.on||mode!='plan')return;if(net.me)return tip('The host chooses the map and budget');showRules()};
const pickMap=()=>{const q=dOpt.four;if(q!=net.map>=100)net.map=q?100:0;mapGrid($('#n-maps'),net.map,i=>{net.map=i;pickMap()},q)},noArmies=()=>{net.mine=null;net.theirs=[]};
// the host can change the map and budget between battles
const setBud=v=>{if(!net.on||net.me||mode!='plan')return;v=Math.max(200,Math.min(maxBud(net.n),Math.round(v)||net.budget));if(v!=net.budget){setRules({budget:v,map:net.map});net.rev++;noArmies();netTx({k:'set',v:net.rev,budget:net.budget,map:net.map})}$('#budi').value=net.budget;sync()};
$('#budm').onclick=()=>setBud(net.budget-100);$('#budp').onclick=()=>setBud(net.budget+100);$('#budi').onchange=e=>setBud(+e.target.value);$('#budi').onkeydown=e=>{if(e.key=='Enter')e.target.blur()};
function showRules(){$('#r-bud').max=maxBud(net.n);$('#r-bud').value=net.budget;$('#r-budv').textContent=fmt(net.budget);let m=net.map;const dr=()=>mapGrid($('#r-maps'),m,i=>{m=i;dr()},four());dr();$('#r-l').textContent=net.dr?'Starting budget each':'Budget each';$('#r-ok').onclick=()=>{setRules({budget:+$('#r-bud').value,map:m});net.rev++;noArmies();netTx({k:'set',v:net.rev,budget:net.budget,map:net.map});closeAll();matchMap();if(terNote())tip(terNote(),4500)};show('#v-rules')}$('#r-bud').oninput=e=>{$('#r-budv').textContent=fmt(e.target.value)};
$('#friend').onclick=()=>{pickMap();budText();netUi('pick');$('#n-st').textContent='';show('#v-net')};$('#n-x').onclick=()=>{netClose();$('#v-net').hidden=true};
const hooks={status:s=>{$('#n-st').textContent=s;if(net.me==0&&!s){$('#code').textContent=net.code;netUi('code');$('#n-ct').textContent=net.n==4?'Send this code to 3 friends. The match starts when all 4 of you are in.':'Send this code to your friend. The match starts when they join.';$('#n-st').textContent=net.n==4?'1 of 4 players are here.':'Waiting for your friend…'}},
  name:who,left(p){if(net.theirs)net.theirs[p]=null;tip(team(p)+' left the match'+(mode=='fight'?'. Their troops fight on without orders':''),4500);if(mode=='over')endKeys();else if(mode=='plan'){sync();tryGo()}},
  start(){$('#v-net').hidden=true;closeAll();endless=false;loadSolo();if(sim)toPlan();solo=units.filter(mine);me=net.me;g.me=me;g.flip=me&1?-1:1;units=[];undo=[];paint();matchMap();fit();if(net.dr)drawDraft();else if(four())tip(`You are ${team(me)}. Build your army in your corner, then press Ready. Last army standing wins`,6000);else tip('Connected. Build your army, then press Ready. Double-click a circle to make him King',5000)},
  note(s){tip(s,s?3500:1)},
  lost(s){if($('#v-net').hidden){tip(s,5000);if(solo)endNet()}else{netUi('pick');$('#n-st').textContent=s}},
  msg(o,f){if(o.k=='set'&&net.me&&f==0){const m0=net.map;setRules(o);net.rev=o.v|0;noArmies();if(mode!='plan')toPlan();if(net.map==m0)sync();else matchMap();tip(net.map==m0?`${four()?'The host':'Your friend'} set the budget to ${fmt(net.budget)} each`:`${four()?'The host':'Your friend'} picked ${mapOf(net.map).n}, budget ${fmt(net.budget)}. ${terNote()}`,4000);return}
    if(o.k=='army'){const had=net.theirs[f];net.theirs[f]=o.r==net.round&&o.v==net.rev&&o.a?o.a:null;sync();if(net.theirs[f]&&!had&&!net.mine&&mode=='plan'){shout(four()?team(f)+' is ready!':'Friend is ready!');play('crown')}tryGo()}else if(o.k=='go'&&net.me&&f==0&&o.r==net.round&&Array.isArray(o.a))startMatch(o.a);
    else if(o.k=='seen'&&net.me==0&&Number.isInteger(o.r)){net.seen[f]=o.r;endKeys()}else if(o.k=='next'&&net.me&&f==0&&o.r==net.round&&mode=='over'){toPlan();matchMap();if(net.dr)drNext();else tip('Next battle. Build your army, then press Ready',4000)}
    else if(net.dr&&drHear(o));
    else if(o.k=='t'&&Number.isInteger(o.n)&&Array.isArray(o.c)){if(o.r==net.round)net.q[f].set(o.n,o.c);if(o.h!=null)check(o.n,o.h)}}};
$('#n-host').onclick=()=>{netUi('');netOpen('',{seed:Math.random()*1e6|0,budget:+$('#n-bud').value,map:net.map,n:dOpt.four?4:2,dr:dOpt.on?newDraft({need:+$('#n-need').value,uniq:dOpt.uniq}):null},hooks)};
const join=()=>{const c=$('#join').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!=5)return $('#n-st').textContent='The code has 5 letters or numbers.';netUi('');netOpen(c,null,hooks)};$('#n-join').onclick=join;$('#join').onkeydown=e=>{if(e.key=='Enter')join()};
const inviteLink=()=>{const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('join',net.code);return u.href};
$('#n-invite').onclick=async()=>{const link=inviteLink();try{await navigator.clipboard.writeText(link);tip('Invite link copied')}catch(e){$('#invite-fallback').hidden=false;const f=$('#invite-url');f.value=link;f.focus();f.select();tip('Select and copy the invite link below',4000)}};
$('#n-copy').onclick=async()=>{try{await navigator.clipboard.writeText(net.code);tip('Copied')}catch(e){tip('Select the code and copy it')}};
const shout=s=>{const b=$('#big');b.classList.remove('on');b.textContent=s;void b.offsetWidth;b.classList.add('on')};$('#big').onanimationend=e=>{e.target.classList.remove('on');e.target.textContent=''};
// ---- draft matches: pick shapes, then a card before every round ----
const dOpt={on:false,uniq:true,four:false};let drView=false,drSel=[];
const drOpts=()=>{$$('[data-nm]').forEach(b=>{const v=+b.dataset.nm==(dOpt.on?1:dOpt.four?2:0);b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)});$$('[data-du]').forEach(b=>{const v=(b.dataset.du=='1')==dOpt.uniq;b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)});$('#n-draft').hidden=!dOpt.on;$('#n-four').hidden=!dOpt.four;$('#n-bud').max=maxBud(dOpt.four?4:2);budText();$('#n-budl').textContent=dOpt.on?'Starting budget each':'Budget each';$('#n-needv').textContent=$('#n-need').value;$('#n-dut').textContent=dOpt.uniq?'You pick one shape at a time. Once it is taken, the other player cannot have it.':'You both pick 5 at once, and you can both have the same shapes.'};
$$('[data-nm]').forEach(b=>b.onclick=()=>{dOpt.on=b.dataset.nm=='1';dOpt.four=b.dataset.nm=='2';drOpts();pickMap()});$$('[data-du]').forEach(b=>b.onclick=()=>{dOpt.uniq=b.dataset.du=='1';drOpts()});$('#n-need').oninput=drOpts;drOpts();
const cardEl=(c,tag='div')=>{const K=CARDS[c.i],e=document.createElement(tag);e.className='dcard r'+K.r;const a=document.createElement('small'),h=document.createElement('b'),p=document.createElement('span');a.textContent=RARE[K.r];h.textContent=K.n;p.textContent=cardText(c);const i=K.on=='king'?KING:c.t;e.append(a);if(i>=0)e.append(mk(U[i].k,css(K.on.startsWith('foe')?1-me:me)));e.append(h,p);return e};
function drawDraft(view=false){const d=net.dr;if(!d)return;const el=$('#d-body'),T=$('#d-t'),P=$('#d-p'),full=drafted(d),done=full&&chosen(d);drView=view;el.innerHTML='';$('#d-x').hidden=!view;$('#d-l').hidden=view;
  const squad=(p,l,hide)=>{const b=document.createElement('div'),n=document.createElement('strong'),q=document.createElement('div');b.className='squad';n.textContent=p==me?'You':'Friend';q.className='slots';for(let i=0;i<PICKS;i++){const v=document.createElement('i');if(hide)v.textContent='?';else if(l[i]!=null){v.append(mk(U[l[i]].k,css(p)));v.title=U[l[i]].n}q.append(v)}b.append(n,q);
    if(full&&(view||d.round)){const c=document.createElement('div');c.className='had';for(const x of d.cards[p].slice(0,done?undefined:d.round)){const s=document.createElement('span');s.className='r'+CARDS[x.i].r;s.textContent=`${CARDS[x.i].n}: ${cardText(x)}`;c.append(s)}b.append(c)}return b};
  const row=document.createElement('div');row.className='squads';
  if(!full){const sent=d.picks[me].length==PICKS,turn=!d.uniq?!sent:drafter(d,net.seed)==me,l=d.uniq||sent?d.picks[me]:drSel;T.textContent=turn?(d.uniq?'Your turn to pick':'Pick your 5 shapes'):'Your friend is picking';P.textContent=`You play the whole match with these 5 shapes plus a King. ${d.uniq?'A taken shape is gone for the other player.':''}`;
    const G=document.createElement('div');G.className='dgrid';for(let t=0;t<10;t++){const b=document.createElement('button'),o=d.uniq&&d.picks[1-me].includes(t),m=l.includes(t);b.className='dp'+(m?' mine':'')+(o?' foe':'');b.dataset.dp=t;b.append(mk(U[t].k,o?css(1-me):m?css(me):'#3a4048'));const n=document.createElement('b'),c=document.createElement('small');n.textContent=U[t].n;if(o||m)c.textContent=o?'Friend':'Yours';else{c.className='pr';c.textContent=U[t].cost}b.append(n,c);b.title=U[t].role;
      b.disabled=d.uniq?!canPick(d,net.seed,me,t):sent||(!m&&drSel.length>=PICKS);b.onclick=()=>{if(d.uniq){d.picks[me].push(t);netTx({k:'pick',d:d.no,t});play('put');drMove()}else{drSel=m?drSel.filter(x=>x!=t):[...drSel,t];drawDraft()}};G.append(b)}el.append(G);
    if(!d.uniq){const b=document.createElement('button');b.className='key go';b.id='d-ok';b.disabled=sent||drSel.length<PICKS;b.textContent=sent?'Waiting for your friend':`Use these (${drSel.length} of ${PICKS})`;b.onclick=()=>{d.picks[me]=drSel.slice();netTx({k:'picks',d:d.no,l:d.picks[me]});drMove()};el.append(b)}
    row.append(squad(me,l),squad(1-me,d.picks[1-me],!d.uniq))}
  else{if(!done){const sent=d.cards[me].length>d.round;T.textContent=sent?'Your friend is choosing a card':`Round ${d.round+1}: choose a card`;P.textContent='It lasts for the rest of the match. You see what your friend took once you have both chosen.';const C=document.createElement('div');C.className='dcards';(sent?[d.cards[me][d.round]]:offers(d,net.seed,me)).forEach((c,i)=>{const e=cardEl(c,sent?'div':'button');if(!sent)e.onclick=()=>{d.cards[me].push(c);netTx({k:'card',d:d.no,r:d.round,c:i});play('buy');drMove()};C.append(e)});el.append(C)}
    else{T.textContent='Shapes and cards';P.textContent=`Round ${d.round+1}. Your budget is ${fmt(bud(me))}, your friend has ${fmt(bud(1-me))}.`}
    row.append(squad(me,d.picks[me]),squad(1-me,d.picks[1-me]))}
  el.append(row);$('#v-draft').hidden=false}
// after any pick or card, from either player
function drMove(){const d=net.dr;if(!drafted(d)||!chosen(d))return drawDraft();$('#v-draft').hidden=true;if(!d.picks[me].includes(ut)&&ut!=KING)ut=d.picks[me][0];tool='paint';units=units.filter(u=>!mine(u)||u.t==KING||d.picks[me].includes(u.t));reocc();sync();fit();const c=d.cards[1-me][d.round];shout('Round '+(d.round+1));tip(`Your friend took ${CARDS[c.i].n}: ${cardText(c)}. Build your army, then press Ready`,6500)}
function drNext(){const d=net.dr;if(!d)return;drSel=[];if(d.won>=0){net.dr=newDraft({...d,no:d.no+1});net.score=[0,0];net.hist=[];units=[];reocc()}else d.round++;sync();drawDraft()}
function drHear(o){const d=net.dr,p=1-me;if(o.d!==d.no)return false;
  if(o.k=='pick'&&d.uniq&&canPick(d,net.seed,p,o.t))d.picks[p].push(o.t);
  else if(o.k=='picks'&&!d.uniq&&!d.picks[p].length&&validSquad(o.l))d.picks[p]=o.l.slice();
  else if(o.k=='card'&&drafted(d)&&o.r===d.round&&d.cards[p].length==d.round&&[0,1,2].includes(o.c))d.cards[p].push(offers(d,net.seed,p)[o.c]);
  else return false;drMove();return true}
$('#squads').onclick=()=>drawDraft(true);$('#d-x').onclick=()=>{$('#v-draft').hidden=true;drView=false};$('#d-l').onclick=()=>$('#leave').click();
function matchMap(){ter=makeMap(net.map,net.seed);g.terrain(ter);blk=shore(ter);units=settle(units.filter(mine),blk,me,zoneOf(me));reocc();sync()}
function ready(y){if(net.dr&&!chosen(net.dr))return;if(y&&room()<0)return tip(`Your army is over the ${fmt(cap())} budget. Remove some troops`);net.mine=y?packArmy(units.filter(mine)):null;sel.clear();netTx({k:'army',v:net.rev,r:net.round,a:net.mine});sync();tryGo()}
function tryGo(){if(net.me==0&&net.mine&&others().every(p=>net.theirs[p])&&mode=='plan'){const a=[0,1,2,3].slice(0,net.n).map(p=>p?net.gone[p]?null:net.theirs[p]:net.mine);netTx({k:'go',r:net.round,a});startMatch(a)}}
function startMatch(A){if(mode!='plan')toPlan();net.turn=0;net.q=[0,1,2,3].slice(0,net.n).map(()=>new Map());net.hash=new Map();net.out=[];net.wait=0;for(let i=0;i<DELAY;i++)net.q.forEach(q=>q.set(i,[]));
  const d=net.dr,side=(l,p)=>{const u=unpackArmy(l,p,bud(p));return d?squadOnly(d,p,u):u};begin(net.q.flatMap((_,p)=>side(A[p],p)),net.seed*31+net.round,{teams:net.n,mods:d?draftMods(d):null})}
const check=(n,h)=>{const m=net.hash&&net.hash.get(n);if(m!=null&&m!=h&&!net.bad){net.bad=true;tip('The two games drifted apart. The next battle resets it',6000)}};
function endNet(){net.dr=null;$('#v-draft').hidden=true;endless=false;me=0;g.me=0;g.flip=1;net.on=false;noArmies();units=solo||[];solo=null;$('#v-end').hidden=true;result=null;paint();toPlan();loadLevel(S.level)}
// one simulation step; in a match, only once both players' orders for this turn are here
function advance(){if(net.on){if(sim.tick%TURN==0){const n=sim.tick/TURN;if(net.q.some((q,k)=>!q.has(n)&&!net.gone[k]))return false;
      const c=net.out.splice(0),h=n%20==0?sim.hash():null;if(h!=null)net.hash.set(n,h);net.q[me].set(n+DELAY,c);netTx({k:'t',r:net.round,n:n+DELAY,c});if(h!=null)netTx({k:'t',n,c:[],h,r:-1});
      for(const k of net.q.keys()){for(const o of net.q[k].get(n)||[])sim.cmd(k,o);net.q[k].delete(n)}}}
  sim.step();return true}
// ---- drawing ----
const spring=t=>t<=0?0:t>.7?1:1-Math.exp(-t*7)*Math.cos(t*16);let pt=performance.now(),tl=0,flagKey='';
const flagBox=$('#flags'),HOLDI='<svg viewBox="0 0 24 24" stroke-width="4"><path d="M8 5v14M16 5v14"/></svg>',GOI='<svg viewBox="0 0 24 24" stroke-width="3"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
function flags(gs){const hide=mode=='over'||mode=='demo'||$$('.page').some(p=>!p.hidden);while(flagBox.children.length>gs.length||(hide&&flagBox.children.length))flagBox.lastChild.remove();if(hide)return;
  gs.forEach((q,i)=>{let b=flagBox.children[i];if(!b){b=document.createElement('button');b.className='flag';flagBox.append(b)}b.onclick=()=>{const q=groups()[i];if(!q)return;sel=new Set(q.ids);if(mode=='plan')tool='select';sync()};
    const left=v=>v>1e5?'':Math.ceil(v)+'s',h=q.o?q.o.h:q.st==HOLD?q.G.until-sim.time:0,lk=q.st==LURK,m=lk?null:q.o?q.o.m:q.G.m,w=lk?q.G.lurk-sim.time:m?(q.o||q.G).w||0:0,txt=(i<9?`<kbd>${i+1}</kbd>`:'')+(h>0?HOLDI+left(h):'')+(m?GOI:'')+(w>0?HOLDI+left(w):'');if(b._t!=txt){b._t=txt;b.innerHTML=txt;b.setAttribute('aria-label','Group '+(i+1))}
    b.classList.toggle('on',sel.has(q.ids[0]));const s=g.screen(q.x,q.y);b.style.transform=`translate(-50%,-50%) translate(${s[0]|0}px,${s[1]|0}px)`})}
const dots=(c,m,col,al=1)=>{const G={cx:c[0],cy:c[1],m},L=Math.hypot(m[0]-c[0],m[1]-c[1])+Math.hypot(m[2]-m[0],m[3]-m[1]),px=1/g.cam.z,n=clamp(Math.round(L*g.cam.z/11),2,160);for(let i=1;i<n;i++){const b=bez(G,i/n);g.fx(6,b[0],b[1],.12,0,2.3*px,2.3*px,al,...col)}g.fx(1,m[2],m[3],.12,0,11*px,11*px,al,...col);g.fx(6,m[2],m[3],.12,0,3.5*px,3.5*px,al,...col)};
// Wet paint: a fallen troop leaves one blot, centred exactly where it died, that spreads a little every frame. Stored as team shares (plus a light/dark value), so the ground always paints it in the current colour theme. Looks only, never touches the battle.
const SOAK=5,FLOW=.25,WET=500;let wetN=0;
function drip(x,y,r,team){const R=Math.random;blots.push({x,y,r:r*clamp(Math.sqrt(260/Math.max(1,sim.n)),1,2.2)*(4.6+R()*2.4),c:sim.nt==4?[0,1,2].map(k=>+(k==team)):[team?0:1,team?1:0,R()],a:R()*6.28,e:R()*6.28,t:0,n:0,i:wetN++})}
// thickness laid depends on time passed, not frame count; past WET blots they take turns, and 8-bit devices use fewer, thicker layers
let turn=0;function soak(dt){if(!blots.length||!dt)return;turn++;const wet=[],k=Math.ceil(blots.length/WET),gap=g.fine?0:.12;let m=0;
  for(const b of blots){b.t=Math.min(SOAK,b.t+dt);const end=b.t>=SOAK,q=b.t/SOAK;if(end||((b.i+turn)%k==0&&b.t-b.n>=gap)){wet.push({...b,s:b.r*(.14+.86*(1-(1-q)*(1-q))),al:1-Math.exp(-FLOW*(b.t-b.n)*(g.fine?Math.min(1,(1-q)*5):1))});b.n=b.t}if(!end)blots[m++]=b}
  blots.length=m;g.bake(wet)}
function frame(){requestAnimationFrame(frame);const t=performance.now(),dt=Math.min(.05,(t-pt)/1000);pt=t;draw(dt)}
function draw(dt){const n=now(),c=g.cam,INK=[.14,.16,.2];g.size();const tg=mode=='demo'?.5:view[mode=='plan'?'plan':'fight']==3?.62:0;c.tilt+=(tg-c.tilt)*Math.min(1,dt*5);if(Math.abs(tg-c.tilt)<.002)c.tilt=tg;
  if(zg){const z=c.z+(zg-c.z)*Math.min(1,dt*16);zoomAt(Math.abs(zg-z)<.01?zg:z,za);if(c.z==zg)zg=0}
  const v=mode=='demo'?0:620*dt;if(keys.a||keys.arrowleft)move(-v,0);if(keys.d||keys.arrowright)move(v,0);if(keys.w||keys.arrowup)move(0,-v);if(keys.s||keys.arrowdown)move(0,v);
  if(sim&&(mode=='fight'||mode=='demo')&&!paused){acc+=dt*speed;let k=0,stuck=false;const lim=performance.now()+22;while(acc>=DT&&k++<9&&performance.now()<lim){if(!advance()){stuck=true;break}acc-=DT;drain()}
    if(net.on){if(stuck){acc=Math.min(acc,DT*2);net.wait+=dt;if(net.wait>2.5){tip(four()?'Waiting for the others…':'Waiting for your friend…',900)}}else net.wait=0;acc=Math.min(acc,.5)}else if(acc>.2)acc=.2;if(sim.over>=0&&mode=='fight')finish()}
  if(mode=='demo')demoCam(dt);
  if(Au){if(mode=='fight'){const n=sim.cnt[0]+sim.cnt[1];rate*=Math.exp(-dt*1.6);const want=clamp(rate*1.6/(6+n*.16),0,1);heat+=(want-heat)*Math.min(1,dt*1.5);Au.bed(paused?0:heat*Math.min(1,.35+n/1600))}Au.tick(mode=='fight'?heat:0)}
  soak(paused?0:dt*(mode=='fight'||mode=='demo'?speed:1));
  g.begin();const gs=mode=='over'||mode=='demo'?[]:groups();
  if(sim){const s=sim,f=paused||s.over>=0?1:clamp(acc*30,0,1);for(let i=0;i<s.n;i++){if(s.hp[i]<=0){if(sel.has(i))sel.delete(i);continue}const u=U[s.t[i]],K=Math.max(0,s.kick[i])*.22,x=s.px[i]+(s.x[i]-s.px[i])*f,y=s.py[i]+(s.y[i]-s.py[i])*f;
      g.unit(s.t[i],x+Math.cos(s.a[i])*K,y+Math.sin(s.a[i])*K,0,s.a[i],u.r,Math.max(s.fl[i],sel.has(i)?.62:s.boost[i]>0?.16:0),clamp(s.hp[i]/s.mx[i],0,1),s.team[i]);
      if(u.gives){const r=u.aura*s.m[s.team[i]][s.t[i]].aura;g.fx(4,x,y,.06,0,r,r,s.t[i]==KING?.75:.35,...(s.t[i]==KING?[.93,.67,.1]:g.col[s.team[i]]))}
      }
    const thin=1.7/g.cam.z; // keeps shots readable when zoomed right out
    for(const p of s.p){const a=Math.atan2(p.vy,p.vx),q=1-p.l/p.l0,arch=h=>(p.arch||0)*4*h*(1-h),z=arch(q),c=g.col[p.team];
      if(p.k==1){for(let i=5;i>0;i--){const b=q-i*.035;if(b>0){const t=p.l0*(q-b),r=.3+i*.09;g.fx(0,p.x-p.vx*t,p.y-p.vy*t,arch(b)*.8+.5,0,r,r,.42-i*.06,.55,.56,.58)}}
        g.fx(0,p.x,p.y,.05,0,.6,.5,.35,.15,.16,.2);const k=Math.max(.48,thin*1.6)*(1+z*.05);g.fx(11,p.x,p.y,z*.8+.5,0,k,k,1,0,0,0)}
      else if(p.k==2)g.fx(10,p.x-p.vx*.028,p.y-p.vy*.028,.5,a,3,Math.max(.3,thin*1.6),1,...c);
      else if(p.by==RING){const k=Math.max(.3,thin*1.6);g.fx(0,p.x,p.y,.5,0,k*1.7,k*1.7,.35,...c);g.fx(1,p.x,p.y,.5,0,k,k,1,...c)}
      else{const L=Math.max(.72,thin*4)*(1+z*.04);g.fx(2,p.x+z*.18,p.y-z*.14,.04,a,L*.8,.1,.22,.15,.16,.2);g.fx(9,p.x,p.y,z+.4,a,L,Math.max(.2,L*.27),1,...c)}}
    for(const q of gs)if(q.G.m&&q.st!=LURK){let b=[q.x,q.y];if(q.st!=HOLD){const pr=s.pr[q.ids[0]],m=q.G.m,r=1-pr;b=[q.x,q.y];dots(b,[r*m[0]+pr*m[2],r*m[1]+pr*m[3],m[2],m[3]],INK,.55)}else dots(b,q.G.m,INK,.8)}
    if((tl+=dt)>.12){tl=0;tally();if(mode=='fight'){const d=!sel.size;if($('#fgo').disabled!=d)sync()}}
  }else{const off=drag&&drag.k=='move'?[Math.round(drag.b[0]-drag.a[0]),Math.round(drag.b[1]-drag.a[1])]:[0,0];
    for(const u of units){const s=sel.has(u),e=n-u.b,k=spring(e);if(e<=0)continue;const x=u.x+(s?off[0]:0),y=u.y+(s?off[1]:0);g.unit(u.t,x,y,e<.2?(1-e/.2)*2:s?.3:0,u.team&1?-PI/2:PI/2,U[u.t].r*(.6+.4*k),s?.62:0,1,u.team);if(u.t==KING)g.fx(4,x,y,.06,0,U[KING].aura,U[KING].aura,.7,.93,.67,.1)}
    for(const q of gs)if(q.o.m){const on=q.ids.some(u=>sel.has(u));dots([q.x+(on?off[0]:0),q.y+(on?off[1]:0)],q.o.m,INK,on?1:.45);if(on){const b=bez({m:q.o.m,cx:q.x,cy:q.y},.5),p=1/c.z;g.fx(6,b[0],b[1],.13,0,7*p,7*p,1,1,1,1);g.fx(1,b[0],b[1],.14,0,8*p,8*p,1,...INK)}}
    const gh=[];if(drag&&drag.k=='fill')for(const p of lineup(...drag.a,...drag.b))gh.push([ut,...p]);else if(mouse&&!drag&&!(net.on&&net.mine)){if(pasting&&clip)for(const u of clip)gh.push([u.t,u.x+Math.round(mouse[0]),u.y+Math.round(mouse[1])]);else if(tool=='paint')for(const p of brush(...mouse))gh.push([ut,...p])}
    for(const[t,x0,y0]of gh){const[x,y]=at(t,x0,y0),o=okAt(t,x,y);g.fx(8,x,y,.08,0,foot(t)*.45,foot(t)*.45,.6,...(o?g.col[me]:[.8,.15,.15]))}
    if(mouse&&tool=='erase'){const r=size*.55+.3;g.fx(4,mouse[0],mouse[1],.08,0,r,r,1,...INK)}}
  if(drag&&drag.k=='box'){const{a,b}=drag;g.fx(8,(a[0]+b[0])/2,(a[1]+b[1])/2,.1,0,Math.abs(a[0]-b[0])/2,Math.abs(a[1]-b[1])/2,.8,...INK)}
  if(arm&&sel.size&&(mouse||drag)){const m=mid(),e=drag&&drag.k=='send'?drag.a:mouse,b=drag&&drag.k=='send'&&Math.hypot(drag.b[0]-e[0],drag.b[1]-e[1])>2?[2*drag.b[0]-(m[0]+e[0])/2,2*drag.b[1]-(m[1]+e[1])/2]:[(m[0]+e[0])/2,(m[1]+e[1])/2];if(e)dots(m,[...b,...e],INK)}
  let w=0;for(const f of fxl){f.t+=dt*(paused?0:Math.max(1,speed*.7));const q=f.t/f.d;if(q>=1)continue;const o=1-q;f.k==1?g.fx(1,f.x,f.y,.1,0,f.r*(.3+.7*Math.sqrt(q)),f.r*(.3+.7*Math.sqrt(q)),o*f.al,...f.c):f.k==9?g.fx(9,f.x,f.y,.12,f.a,.62,.17,Math.min(1,o*2),...f.c):f.k==5?g.fx(0,f.x+f.a*q,f.y+f.v*q+q*.5,.5,0,f.r*(.6+q),f.r*(.6+q),o*f.al,...f.c):f.k==3?g.fx(3,f.x,f.y,.4,f.a+(q-.5)*.8,f.r,f.r,o*.6,...f.c):g.fx(0,f.x,f.y,.5,0,f.r*(1+q),f.r*(1+q),o*f.al,...f.c);fxl[w++]=f}fxl.length=w;
  flags(gs);g.end(n,mode=='plan'?1:0)}
function drain(){const heard={},H=(k,e)=>{const q=heard[k]||(heard[k]={n:0,x:0,y:0});q.n++;q.x+=e.x;q.y+=e.y};const F=(k,e,d,r,c,al=1)=>{if(fxl.length<2500)fxl.push({k,x:e.x,y:e.y,a:e.a||0,t:0,d,r,c,al})},ink=[.2,.22,.27];for(const e of sim.ev){const c=g.col[e.team||0];
    if(e.e=='die'){drip(e.x,e.y,e.r,e.team);F(0,e,.25,e.r,[1,1,1],.7);H(e.r>1.1?'bigfall':'fall',e)}
    else if(e.e=='hit')H(e.t==SQUARE?'thud':e.t==OCTAGON?'slam':'clash',e);else if(e.e=='shoot')H(e.t==RING?'ring':'bow',e);else if(e.e=='ring'){F(1,e,.35,e.r,c,.7);H('slam',e)}else if(e.e=='arc'){F(3,e,.22,e.r,c);H('sweep',e)}
    else if(e.e=='boom'){F(1,e,.4,e.r*1.1,ink,.8);F(0,e,.18,e.r*.75,[1,.86,.45],.95);for(let i=0;i<6;i++){const w=i/6*6.28+Math.random();fxl.push({k:5,x:e.x+Math.cos(w)*.6,y:e.y+Math.sin(w)*.6,a:Math.cos(w)*1.6,v:Math.sin(w)*1.6,t:0,d:.5+Math.random()*.35,r:.65,c:[.62,.63,.65],al:.5})}blots.push({x:e.x,y:e.y,r:e.r*.5,c:sim.nt==4?[.25,.25,.25]:[.5,.5,.52],a:0,e:e.x,t:0,n:0,al:.04});H('boom',e)}
    else if(e.e=='crash'){F(1,e,.28,1.4,c,.8);H('charge',e)}else if(e.e=='land'){F(9,e,.9,1,c);H('arrow',e)}else if(e.e=='chip')for(let i=0;i<2;i++)fxl.push({k:5,x:e.x,y:e.y,a:(Math.random()-.5)*2,v:(Math.random()-.5)*2,t:0,d:.4,r:.4,c:[.5,.5,.5],al:.6});else if(e.e=='snap')H('needle',e);else if(e.e=='thump'){for(let i=0;i<3;i++)fxl.push({k:5,x:e.x,y:e.y,a:(Math.random()-.5)*2,v:Math.random()*1.5,t:0,d:.6,r:.6,c:[.6,.61,.63],al:.5});H('cannon',e)}}rate+=sim.ev.length;sim.ev.length=0;if(mode=='fight')for(const k in heard){const q=heard[k];play(k,place(q.x/q.n,q.y/q.n,q.n))}}
// ---- start ----
// saves from before the home screen held a ready-made army; start those with an empty field
if(S.v!=3){S.v=3;S.army=null}
// the map list changed, so a map picked before means a different one now
if(S.maps!=25){S.maps=25;S.map=null}
const loadSolo=()=>{units=pl().army?unpackArmy(pl().army,0,1e9,zone(0)).map(u=>({...u,b:now()})):[]};loadSolo();
paint();const keep=S.army;home();S.army=keep;let vw=innerWidth,vh=innerHeight;addEventListener('resize',()=>{scale();if(mode!='demo'&&(innerWidth!=vw||Math.abs(innerHeight-vh)>120||!PHONE.matches))fit();vw=innerWidth;vh=innerHeight;if(!$('#p-upg').hidden)upgrades()});frame();

// Consume invite URLs only after the normal home/save setup. Joining uses the
// same path as a typed code and never overwrites the guest's solo state.
{const url=new URL(location.href),code=url.searchParams.get('join');if(code!==null){
 url.searchParams.delete('join');history.replaceState(null,'',url.pathname+url.search+url.hash);
 $('#friend').click();$('#join').value=code;join();
}}
