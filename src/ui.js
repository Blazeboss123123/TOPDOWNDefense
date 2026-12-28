const $=q=>document.querySelector(q),cv=$('#cv'),g=Gfx(cv);
if(!g){$('#nogl').hidden=false;throw Error('no webgl2')}
const COL=[[14,140,140],[236,108,34]],TERR=[['Clear ground',0,'#e3d3b2'],['Woods',1,'#6f8a5c'],['Water',2,'#45708a'],['Ridge',3,'#8d837a'],['Mud',4,'#8a6a4c']];
let units=[],ter,seed=1,mode='plan',tool='brush',cat='units',ut=0,tt=1,team=0,size=3,gap=0,mirror=false,snap=true,sim=null,saved=null,speed=1,paused=false,undo=[],sel=new Set(),drag=null,mouse=null,ghost=[],T0=performance.now(),tiltGoal=.82,fxl=[],blots=[],acc=0,shake=0,viewLock=null,foe=600;
const now=()=>(performance.now()-T0)/1000,foot=t=>Math.max(1,Math.ceil(U[t].r*2-.3)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// ---- sound ----
let ac=null,mute=false,last={};const snd=(f,d,v,type='triangle',slide=.5,k='x',min=.04)=>{if(!ac||mute)return;const t=ac.currentTime;if(t-(last[k]||0)<min)return;last[k]=t;const o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f*(.9+Math.random()*.2),t);o.frequency.exponentialRampToValueAtTime(f*slide,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(a).connect(ac.destination);o.start();o.stop(t+d)};
addEventListener('pointerdown',()=>{try{ac=ac||new(window.AudioContext||webkitAudioContext)()}catch(e){}},{once:true});
// ---- planning data ----
const key=u=>u.x+','+u.y;let occ=new Map();
const cells=(t,x,y)=>{const s=foot(t),o=[],x0=Math.round(x-s/2),y0=Math.round(y-s/2);for(let i=0;i<s;i++)for(let j=0;j<s;j++)o.push((y0+j)*W+x0+i);return o};
const reocc=()=>{occ.clear();for(const u of units)for(const c of cells(u.t,u.x,u.y))occ.set(c,u)};
const at=(t,x,y)=>{const s=foot(t);return snap?[Math.round(x-s/2)+s/2,Math.round(y-s/2)+s/2]:[x,y]};
const okAt=(t,x,y,tm,skip)=>{const s=foot(t)/2;if(x<s+1||x>W-s-1||y<s+1||y>H-s-1)return false;if(tm?y-s<H-DEPLOY:y+s>DEPLOY)return false;return cells(t,x,y).every(c=>{const o=occ.get(c);return!o||(skip&&skip.has(o))})};
function put(t,x,y,tm){if(units.length>=MAXU-1)return;[x,y]=at(t,x,y);if(!okAt(t,x,y,tm))return;const u={t,x,y,team:tm,b:now()};units.push(u);for(const c of cells(t,x,y))occ.set(c,u);snd(300+t*22,.09,.05,'triangle',.6,'put',.03);return u}
const add=(t,x,y)=>{put(t,x,y,team);if(mirror)put(t,W-x,y,team)};
const push=()=>{undo.push({u:units.map(u=>({...u})),t:ter.slice()});if(undo.length>40)undo.shift();sync()};
const back=()=>{const s=undo.pop();if(!s)return;units=s.u;ter=s.t;sel.clear();reocc();g.terrain(ter);sync()};
const save=()=>{try{localStorage.blotfield=JSON.stringify({seed,foe,u:units.map(u=>[u.t,u.x,u.y,u.team]),t:Array.from(ter).join('')})}catch(e){}};
function newMap(s){seed=s;ter=makeMap(s);g.terrain(ter);units=units.filter(u=>!u.team);enemy(s)}
function enemy(s){units=units.filter(u=>!u.team);const b=now();for(const e of makeEnemy(s,foe))units.push({...e,b:b+(160-e.y)*.004+e.x*.002});sel.clear();reocc();sync()}
// ---- tools ----
const spacing=()=>foot(ut)+gap;
function lineup(x0,y0,x1,y1){const s=spacing(),o=[],xa=Math.min(x0,x1),xb=Math.max(x0,x1),ya=Math.min(y0,y1),yb=Math.max(y0,y1);for(let y=yb;y>=ya-.01;y-=s)for(let x=xa;x<=xb+.01;x+=s)o.push([x,y]);return o.slice(0,3000)}
function dab(x,y){const s=spacing(),n=size;for(let j=0;j<n;j++)for(let i=0;i<n;i++){let px=x+(i-(n-1)/2)*s,py=y+(j-(n-1)/2)*s;if(snap){px=Math.round(px/s)*s;py=Math.round(py/s)*s}if(cat=='units'&&tool=='brush')add(ut,px,py)}}
function wipe(x,y){const r=size*.8+.4;const f=(X)=>{units=units.filter(u=>!((u.x-X)**2+(u.y-y)**2<(r+U[u.t].r*.5)**2))};const n=units.length;f(x);if(mirror)f(W-x);if(n!=units.length){reocc();sync()}}
function soil(x,y,t){const r=size*1.1;const f=X=>{for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(X-r);i<=X+r;i++)if(i>=0&&j>=0&&i<W&&j<H&&(i+.5-X)**2+(j+.5-y)**2<r*r)ter[j*W+i]=t};f(x);if(mirror)f(W-x);g.terrain(ter)}
const stroke=(a,b,f)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/.6));for(let i=1;i<=n;i++)f(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)};
const act=(x,y)=>{if(tool=='erase'){cat=='units'?wipe(x,y):soil(x,y,0)}else if(cat=='land')soil(x,y,tt);else if(tool=='brush')dab(x,y)};
const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};let pan=null,space=false;const ptr=new Map();let pinch=0;
cv.onpointerdown=e=>{try{cv.setPointerCapture(e.pointerId)}catch(_){}const s=pos(e),w=g.world(...s);ptr.set(e.pointerId,s);if(ptr.size==2){if(drag&&drag.did){back()}drag=null;pan=null;const[a,b]=[...ptr.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);return}
  if(e.button||space||mode!='plan'){pan=s;return}
  if(cat=='units'&&tool=='select'){const hit=units.find(u=>Math.hypot(u.x-w[0],u.y-w[1])<U[u.t].r+.3);if(hit){if(!sel.has(hit)){sel.clear();sel.add(hit)}drag={k:'move',a:w,b:w}}else{sel.clear();drag={k:'box',a:w,b:w}}sync();return}
  push();if(cat=='units'&&tool=='block'){drag={k:'block',a:w,b:w,did:1};return}drag={k:'paint',b:w,did:1};act(...w)};
cv.onpointermove=e=>{const s=pos(e),w=g.world(...s);mouse=w;if(ptr.has(e.pointerId)){const o=ptr.get(e.pointerId);ptr.set(e.pointerId,s);if(ptr.size==2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoom(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d;g.cam.x-=(s[0]-o[0])/2/g.cam.z;g.cam.y+=(s[1]-o[1])/2/g.cam.z;return}}
  if(pan){g.cam.x-=(s[0]-pan[0])/g.cam.z;g.cam.y+=(s[1]-pan[1])/g.cam.z/Math.cos(g.cam.tilt);pan=s;bound();return}
  if(!drag)return;if(drag.k=='paint')stroke(drag.b,w,act);drag.b=w};
const up=e=>{ptr.delete(e.pointerId);if(pan){pan=null;return}if(!drag)return;const{k,a,b}=drag;
  if(k=='block')for(const[x,y]of lineup(...a,...b))add(ut,x,y);
  if(k=='box')for(const u of units)if(u.x>Math.min(a[0],b[0])&&u.x<Math.max(a[0],b[0])&&u.y>Math.min(a[1],b[1])&&u.y<Math.max(a[1],b[1]))sel.add(u);
  if(k=='move'){let dx=b[0]-a[0],dy=b[1]-a[1];if(snap){dx=Math.round(dx);dy=Math.round(dy)}if(dx||dy){if([...sel].every(u=>okAt(u.t,u.x+dx,u.y+dy,u.team,sel))){const hold=[...sel];undo.push({u:units.map(u=>({...u})),t:ter.slice()});for(const u of hold){u.x+=dx;u.y+=dy;u.b=now()}reocc()}else tip('No room there')}}
  drag=null;sync();save()};cv.onpointerup=up;cv.onpointercancel=up;cv.oncontextmenu=e=>e.preventDefault();cv.onpointerleave=()=>{if(!drag)mouse=null};
const zoom=(f,x,y)=>{const a=g.world(x,y);g.cam.z=clamp(g.cam.z*f,3.5,46);const b=g.world(x,y);g.cam.x+=a[0]-b[0];g.cam.y+=a[1]-b[1];bound()},bound=()=>{g.cam.x=clamp(g.cam.x,0,W);g.cam.y=clamp(g.cam.y,0,H)};
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0013),...pos(e))},{passive:false});
const keys={};addEventListener('keydown',e=>{if(e.target.tagName=='INPUT'&&e.target.type!='range')return;const k=e.key.toLowerCase();keys[k]=1;if(k==' '){space=true;e.preventDefault();if(mode=='fight'&&!e.repeat)$('#pause').click()}
  if((e.ctrlKey||e.metaKey)&&k=='z'){back();e.preventDefault()}if(e.ctrlKey||e.metaKey)return;if(k=='v')$('#view').click();if(k=='enter'&&!e.repeat)$('#go').click();if((k=='delete'||k=='backspace')&&sel.size)$('#del').click();
  if(mode=='plan'){const m={b:'brush',r:'block',e:'erase',q:'select'}[k];if(m)setTool(m)}});addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=0;if(e.key==' ')space=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;space=false});
// ---- interface ----
const grid=$('#stamps'),icons=()=>grid.querySelectorAll('canvas').forEach((c,i)=>icon(c,U[i].k,COL[team]));
U.forEach((u,i)=>{const b=document.createElement('button');b.className='stamp';b.dataset.i=i;b.setAttribute('aria-label',u.n+': '+u.role);b.innerHTML='<canvas></canvas><span>'+u.n+'</span>';b.onclick=()=>{ut=i;if(tool=='erase'||tool=='select')tool='brush';sel.clear();sync()};b.onmouseenter=()=>info(i);b.onmouseleave=()=>info(ut);grid.append(b)});
TERR.slice(1).forEach(([n,t,c])=>{const b=document.createElement('button');b.className='soil';b.dataset.t=t;b.innerHTML=`<i style="background:${c}"></i><span>${n}</span>`;b.onclick=()=>{tt=t;tool='brush';sync()};$('#soils').append(b)});
const info=i=>{const u=U[i];$('#info').innerHTML=cat=='units'?`<b>${u.n}</b><em>${u.cost} ink</em><p>${u.role}</p>`:`<b>${TERR[tt][0]}</b><p>${['','Slows walkers and gives cover from arrows','Slow to cross. Fords are the quick way over','Hard climb, but shooters on top reach further','Bogs everyone down'][tt]}</p>`};
const setTool=t=>{tool=t;if(cat=='land'&&(t=='block'||t=='select'))tool='brush';if(t!='select')sel.clear();sync()};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{cat=b.dataset.cat;tool='brush';sel.clear();sync()});
document.querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>{team=+b.dataset.team;icons();sync()});
$('#size').oninput=e=>{size=+e.target.value;sync()};$('#gap').oninput=e=>{gap=+e.target.value;sync()};$('#foe').oninput=e=>{foe=+e.target.value;enemy(seed)};$('#foe').onchange=save;
$('#mirror').onclick=()=>{mirror=!mirror;sync()};$('#snap').onclick=()=>{snap=!snap;sync()};$('#undo').onclick=back;
$('#clear').onclick=()=>{push();if(cat=='units')units=units.filter(u=>u.team!=team);else{ter.fill(0);g.terrain(ter)}sel.clear();reocc();sync();save()};
$('#del').onclick=()=>{push();units=units.filter(u=>!sel.has(u));sel.clear();reocc();sync();save()};
$('#map').onclick=()=>{push();newMap(Math.random()*1e6|0);save()};
$('#view').onclick=()=>{viewLock=tiltGoal>.1?0:.82;tiltGoal=viewLock};$('#mute').onclick=e=>{mute=!mute;e.target.textContent=mute?'Sound off':'Sound on'};
$('#pause').onclick=()=>{paused=!paused;sync()};document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{speed=+b.dataset.sp;paused=false;sync()});
let tipT;const tip=s=>{const t=$('#tip');t.textContent=s;t.classList.add('on');clearTimeout(tipT);tipT=setTimeout(()=>t.classList.remove('on'),1800)};
const worth=k=>units.reduce((s,u)=>s+(u.team==k?U[u.t].cost:0),0);
function sync(){document.body.dataset.mode=mode;document.querySelectorAll('.stamp').forEach((b,i)=>b.classList.toggle('on',i==ut));document.querySelectorAll('.soil').forEach(b=>b.classList.toggle('on',+b.dataset.t==tt));
  for(const[a,v]of[['tool',tool],['cat',cat],['team',''+team],['sp',''+speed]])document.querySelectorAll(`[data-${a}]`).forEach(b=>{b.classList.toggle('on',b.dataset[a]==v);b.setAttribute('aria-pressed',b.dataset[a]==v)});
  $('#stamps').hidden=cat!='units';$('#soils').hidden=cat!='land';$('#teams').hidden=cat!='units';document.querySelectorAll('.uo').forEach(b=>b.disabled=cat!='units');
  $('#mirror').classList.toggle('on',mirror);$('#snap').classList.toggle('on',snap);$('#undo').disabled=!undo.length;$('#del').hidden=!sel.size;$('#pause').textContent=paused?'Resume':'Pause';
  $('#sizev').textContent=size;$('#gapv').textContent=gap;$('#foev').textContent=foe;$('#clear').textContent=cat=='units'?'Clear '+(team?'orange':'teal'):'Clear land';info(ut);tally();
  $('#go').textContent=mode=='plan'?'Fight':'Back to map'}
function tally(){const c=sim?sim.cnt:[0,1].map(k=>units.filter(u=>u.team==k).length),s=sim?sim.start:null,w=sim?null:[worth(0),worth(1)];for(const k of[0,1]){$('#n'+k).textContent=c[k].toLocaleString('en');$('#w'+k).textContent=sim?'of '+s[k].toLocaleString('en'):w[k].toLocaleString('en')+' ink'}
  const a=sim?c[0]/Math.max(1,s[0]):w[0],b=sim?c[1]/Math.max(1,s[1]):w[1];$('#bar').style.width=(a+b?a/(a+b)*100:50)+'%'}
const fit=()=>{const p=$('#shelf').getBoundingClientRect(),nar=innerWidth<760;g.cam.z=Math.max(3.5,nar?innerWidth/70:(innerWidth-p.width-30)/108);g.cam.x=nar?W/2:W/2-p.width/2/g.cam.z;g.cam.y=nar?H/2-14:H/2};
$('#go').onclick=()=>{if(mode=='plan'){if(!units.some(u=>!u.team))return tip('Paint some teal troops first');if(!units.some(u=>u.team))return tip('There is nobody to fight. Add some orange');
    save();sel.clear();drag=null;g.clearBlots();sim=new Sim(units,ter,Math.random()*1e9|0);mode='fight';fxl=[];paused=false;acc=-.034*24;tiltGoal=viewLock??0;snd(180,.5,.12,'sawtooth',1.6,'go');}
  else{sim=null;mode='plan';tiltGoal=.82;viewLock=null;g.clearBlots();fxl=[];const b=now();for(const u of units)u.b=b+Math.random()*.15}$('#end').hidden=true;sync()};
$('#again').onclick=()=>$('#go').click();$('#look').onclick=()=>$('#end').hidden=true;
// ---- frame ----
const spring=t=>t<=0?0:t>.7?1:1-Math.exp(-t*7)*Math.cos(t*16);
let pt=performance.now(),tl=0;const RGB=[[.03,.45,.47],[.88,.38,.1]];
function frame(){requestAnimationFrame(frame);const t=performance.now(),dt=Math.min(.05,(t-pt)/1000);pt=t;draw(dt)}
function draw(dt){const n=now(),c=g.cam;g.size();c.tilt+=(tiltGoal-c.tilt)*Math.min(1,dt*3.2);const ps=46/c.z*7*dt*.9;if(!space&&mode){if(keys.a||keys.arrowleft)c.x-=ps*1.5;if(keys.d||keys.arrowright)c.x+=ps*1.5;if(keys.w||keys.arrowup)c.y+=ps*1.5;if(keys.s||keys.arrowdown)c.y-=ps*1.5;bound()}
  if(sim&&!paused){acc+=dt*speed;let k=0;const lim=performance.now()+22;while(acc>=1/30&&k++<9&&performance.now()<lim){sim.step(1/30);acc-=1/30;drain()}if(acc>.2)acc=.2;
    if(sim.over>=0&&mode=='fight'){mode='over';const w=sim.over;$('#end').hidden=false;$('#endt').textContent=w==2?'Nobody left standing':(w?'Orange':'Teal')+' holds the field';$('#ends').textContent=w==2?`It took ${Math.round(sim.time)} seconds.`:`${sim.cnt[w].toLocaleString('en')} of ${sim.start[w].toLocaleString('en')} survived a ${Math.round(sim.time)} second battle.`;$('#end').dataset.w=w;[392,494,588].forEach((f,i)=>setTimeout(()=>snd(w?f*.6:f,.5,.1,'triangle',1,'w'+i),i*130));sync()}}
  if(blots.length){g.bake(blots);blots=[]}
  g.begin();
  if(sim){const s=sim,f=paused||s.over>=0?1:clamp(acc*30,0,1);for(let i=0;i<s.n;i++){if(s.hp[i]<=0)continue;const u=U[s.t[i]],K=Math.max(0,s.kick[i])*.25,x=s.tick?s.px[i]+(s.x[i]-s.px[i])*f:s.x[i],y=s.tick?s.py[i]+(s.y[i]-s.py[i])*f:s.y[i];
      const spin=u.k=='gear'||u.k=='spiral'?n*(u.k=='gear'?1.6:-4):0;g.unit(s.t[i],x+Math.cos(s.a[i])*K,y+Math.sin(s.a[i])*K,0,s.a[i]+spin,u.r,s.fl[i],s.hp[i]/u.hp,s.team[i]);
      const q=RGB[s.team[i]];if(u.dome&&s.dome[i]>25)g.fx(4,x,y,.06,0,u.dome,u.dome,.35+.45*s.dome[i]/260,...q);if(u.swirl)g.fx(5,x,y,.06,0,u.swirl,u.swirl,.5,.2,.14,.28,n*.12%1);if(u.k=='bloom'||u.k=='cross')g.fx(4,x,y,.06,0,u.aura,u.aura,.2,...q);
      if(s.insp[i]>0)g.fx(1,x,y,.06,0,u.r*1.5,u.r*1.5,.6,.98,.8,.25)}
    for(const p of s.p){const a=Math.atan2(p.vy,p.vx),q=1-p.l/p.l0,z=(p.arch||0)*4*q*(1-q)*(p.k==1?.8:1);if(p.k==1){g.fx(0,p.x,p.y,.05,0,.5,.4,.3,.1,.08,.1);const k=.42*(1+z*.07);g.fx(0,p.x,p.y,z+.5,0,k,k,1,.13,.1,.15)}else if(p.k==2)g.fx(2,p.x-p.vx*.02,p.y-p.vy*.02,.5,a,2.6,.13,1,.13,.1,.15);else g.fx(2,p.x,p.y,z+.4,a,.75,.12,.95,...RGB[p.team].map(v=>v*.55))}
    if((tl+=dt)>.12){tl=0;tally()}
  }else{const off=drag&&drag.k=='move'?[drag.b[0]-drag.a[0],drag.b[1]-drag.a[1]]:[0,0];for(const u of units){const s=sel.has(u),e=n-u.b,k=spring(e);if(e<=0)continue;g.unit(u.t,u.x+(s?off[0]:0),u.y+(s?off[1]:0),e<.25?(1-e/.25)*2.4:s?.35:0,u.team?-PI/2:PI/2,U[u.t].r*(.6+.4*k),s?.35:0,1,u.team);if(s)g.fx(1,u.x+off[0],u.y+off[1],.06,0,U[u.t].r*1.6,U[u.t].r*1.6,1,.1,.08,.12)}
    if(drag&&drag.k=='box'){const{a,b}=drag;g.fx(8,(a[0]+b[0])/2,(a[1]+b[1])/2,.1,0,Math.abs(a[0]-b[0])/2,Math.abs(a[1]-b[1])/2,.7,.1,.08,.12)}
    const gh=[];if(drag&&drag.k=='block')gh.push(...lineup(...drag.a,...drag.b));else if(mouse&&!drag&&cat=='units'&&(tool=='brush'||tool=='block')){const s=spacing(),m=tool=='block'?1:size;for(let j=0;j<m;j++)for(let i=0;i<m;i++){let x=mouse[0]+(i-(m-1)/2)*s,y=mouse[1]+(j-(m-1)/2)*s;if(snap){x=Math.round(x/s)*s;y=Math.round(y/s)*s}gh.push([x,y])}}
    for(const[x0,y0]of gh){for(const X of mirror?[x0,W-x0]:[x0]){const[x,y]=at(ut,X,y0),o=okAt(ut,x,y,team),q=o?RGB[team]:[.7,.1,.15];g.fx(8,x,y,.08,0,foot(ut)*.46,foot(ut)*.46,.65,...q)}}
    if(mouse&&(cat=='land'||tool=='erase')){const r=cat=='land'?size*1.1:size*.8+.4;for(const X of mirror?[mouse[0],W-mouse[0]]:[mouse[0]])g.fx(4,X,mouse[1],.08,0,r,r,1,.1,.08,.12)}}
  let w=0;for(const f of fxl){f.t+=dt*(paused?0:Math.max(1,speed*.7));const q=f.t/f.d;if(q>=1)continue;const o=1-q;f.k==1?g.fx(1,f.x,f.y,.1,0,f.r*(.3+.7*Math.sqrt(q)),f.r*(.3+.7*Math.sqrt(q)),o*f.al,...f.c):f.k==3?g.fx(3,f.x,f.y,.4,f.a+(q-.5)*.8,f.r,f.r,o*.85,...f.c):f.k==7?g.fx(7,f.x,f.y,.8+q*1.4,0,.3,.3,o,...f.c):f.k==2?g.fx(2,f.x+Math.cos(f.a)*3*q,f.y+Math.sin(f.a)*3*q,.3,f.a,2.4,.4,o*.6,...f.c):g.fx(0,f.x,f.y,.5,0,f.r*(1+q),f.r*(1+q),o*f.al,...f.c);fxl[w++]=f}fxl.length=w;
  g.end(n,mode=='plan'?1:0)}
function drain(){const F=(k,e,d,r,c,al=1)=>{if(fxl.length<2500)fxl.push({k,x:e.x,y:e.y,a:e.a||0,t:0,d,r,c,al})},ink=[.12,.09,.14];for(const e of sim.ev){const c=RGB[e.team||0];
    if(e.e=='die'){blots.push({x:e.x+Math.random()-.5,y:e.y+Math.random()-.5,s:e.r*(2+Math.random()*1.5),a:Math.random()*100,team:e.team});F(0,e,.3,e.r*1.1,c,.6);snd(150,.1,.035,'square',.4,'die',.05)}
    else if(e.e=='hit'){F(0,e,.12,.22,[1,.97,.85]);snd(700,.03,.012,'square',.5,'hit',.045)}else if(e.e=='ring')F(1,e,e.hard?.35:.7,e.r,e.hard?ink:c,e.hard?.7:.9);else if(e.e=='arc')F(3,e,.25,e.r,ink);
    else if(e.e=='boom'){F(1,e,.45,e.r*1.15,ink);F(0,e,.3,e.r*.55,[.98,.75,.35],.8);blots.push({x:e.x,y:e.y,s:e.r*.7,a:Math.random()*100,team:e.team});snd(85,.35,.13,'sawtooth',.35,'boom',.08)}
    else if(e.e=='heal')F(7,e,.7,1,[.15,.5,.25]);else if(e.e=='dash')F(2,e,.3,1,c);else if(e.e=='crash'){F(1,e,.3,1.6,ink);snd(120,.14,.07,'square',.4,'crash',.05)}else if(e.e=='block')F(0,e,.25,.35,[1,1,.95],.9);else if(e.e=='snap')snd(1200,.06,.03,'square',.2,'snap',.05);else if(e.e=='thump')snd(110,.15,.06,'sine',.5,'thump',.08)}sim.ev.length=0}
// ---- start ----
(()=>{let s=null;try{s=JSON.parse(localStorage.blotfield)}catch(e){}
  try{if(s&&s.t.length==W*H){seed=s.seed;foe=s.foe;ter=Uint8Array.from(s.t,Number);units=s.u.map(([t,x,y,team])=>({t,x,y,team,b:now()+Math.random()*.4}));g.terrain(ter);reocc()}else throw 0}
  catch(e){units=[];newMap(3);const l=(t,cx,y,n,r,s)=>{for(let j=0;j<r;j++)for(let i=0;i<n;i++)put(t,cx+(i-(n-1)/2)*s+.5,y-j*s+.5,0)};for(const x of[55,80,105]){l(1,x,40,14,1,1);l(0,x,38,14,3,1);l(2,x,33,12,2,1)}l(3,38,38,6,3,1.5);l(14,122,38,6,3,1.5);l(4,67,41,2,1,3);l(4,93,41,2,1,3);l(10,80,29,1,1,2);l(15,55,30,1,1,2);l(12,105,30,1,1,2);l(9,80,24,3,1,5);units.forEach(u=>{u.b=now()+u.x*.004})}
  $('#foe').value=foe;icons();fit();addEventListener('resize',fit);sync();g.cam.tilt=.82;frame()})();
