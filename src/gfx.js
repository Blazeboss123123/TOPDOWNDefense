// Blotfield renderer: raw WebGL2, instanced extruded shapes.
const PI=Math.PI,pol=(n,r,o=0)=>Array.from({length:n},(_,i)=>[Math.cos(o+i/n*2*PI)*r,Math.sin(o+i/n*2*PI)*r]);
const arc=(cx,cy,r,a,b,n)=>Array.from({length:n+1},(_,i)=>[cx+Math.cos(a+(b-a)*i/n)*r,cy+Math.sin(a+(b-a)*i/n)*r]);
// Plain geometric silhouettes, counter-clockwise, facing +x, radius about 1. h = height.
const soft=(p,r)=>{const o=[],n=p.length;for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],la=Math.hypot(a[0]-b[0],a[1]-b[1]),lc=Math.hypot(c[0]-b[0],c[1]-b[1]),d=Math.min(r,la*.45,lc*.45),A=[b[0]+(a[0]-b[0])/la*d,b[1]+(a[1]-b[1])/la*d],C=[b[0]+(c[0]-b[0])/lc*d,b[1]+(c[1]-b[1])/lc*d];
  for(let k=0;k<=4;k++){const t=k/4,q=1-t;o.push([q*q*A[0]+2*q*t*b[0]+t*t*C[0],q*q*A[1]+2*q*t*b[1]+t*t*C[1]])}}return o};
const CROWN=[[-.62,-.46],[.62,-.46],[.74,.4],[.34,.02],[0,.58],[-.34,.02],[-.74,.4]];
// top = a smaller raised piece: [polygon, lift, tone] with tone 0 lighter, 1 darker
const SHAPES={
 circle:{h:.48,p:pol(36,1)},
 square:{h:.47,p:soft(pol(4,1.08,Math.PI/4),.2)},
 triangle:{h:.55,p:soft(pol(3,1.12),.24)},
 diamond:{h:.42,p:soft([[1.05,0],[0,.68],[-1.05,0],[0,-.68]],.14)},
 heptagon:{h:.5,p:soft(pol(7,1.04),.12),top:[pol(24,.3),.08,0]},
 crescent:{h:.45,p:soft([...arc(-.16,0,.98,-1.95,1.95,30),...arc(-.62,0,.92,1.42,-1.42,22)],.06)},
 ring:{h:.5,p:pol(36,1.02),hole:.52},
 needle:{h:.35,p:soft([[1.03,0],[-.1,.2],[-1.03,0],[-.1,-.2]],.06)},
 octagon:{h:.5,p:soft(pol(8,1.04,Math.PI/8),.1),top:[soft(pol(8,.62,Math.PI/8),.08),.14,0]},
 nonagon:{h:.5,p:soft(pol(9,1.04),.1),top:[pol(24,.42),.02,1]},
 king:{h:.55,p:pol(36,1)},
};
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
for(const k in SHAPES)if(area(SHAPES[k].p)<0)SHAPES[k].p.reverse();
function ear(p){const v=p.map((_,i)=>i),o=[];const cr=(a,b,c)=>(p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[b][1]-p[a][1])*(p[c][0]-p[a][0]);
  let guard=0;while(v.length>3&&guard++<4000){let ok=0;for(let i=0;i<v.length;i++){const a=v[(i+v.length-1)%v.length],b=v[i],c=v[(i+1)%v.length];if(cr(a,b,c)<=1e-9)continue;
    if(v.some(q=>q!=a&&q!=b&&q!=c&&cr(a,b,q)>=-1e-9&&cr(b,c,q)>=-1e-9&&cr(c,a,q)>=-1e-9))continue;o.push(a,b,c);v.splice(i,1);ok=1;break}if(!ok)v.splice(0,1)}
  if(v.length==3)o.push(...v);return o}
const inset=(p,d)=>p.map((q,i)=>{const n=p.length,a=p[(i+n-1)%n],b=p[(i+1)%n];const e=(u,v)=>{const x=v[0]-u[0],y=v[1]-u[1],l=Math.hypot(x,y)||1;return[-y/l,x/l]};const m=e(a,q),k=e(q,b);let x=m[0]+k[0],y=m[1]+k[1];const l2=x*x+y*y;const s=Math.min(2.2,2/Math.max(l2,.3));return[q[0]+x*d*s*1,q[1]+y*d*s*1]});
// vertex: x y z nx ny nz edge
function extrude({p,h},bev=.1){const o=[],P=(q,z,n,e)=>o.push(q[0],q[1],z,n[0],n[1],n[2],e),t=inset(p,bev);
  for(let i=0;i<p.length;i++){const j=(i+1)%p.length,a=p[i],b=p[j],x=b[1]-a[1],y=a[0]-b[0],l=Math.hypot(x,y)||1,n=[x/l,y/l,0],m=[x/l*.6,y/l*.6,.8];
    P(a,0,n,0);P(b,0,n,0);P(b,h-bev,n,.6);P(a,0,n,0);P(b,h-bev,n,.6);P(a,h-bev,n,.6);
    P(a,h-bev,m,1);P(b,h-bev,m,1);P(t[j],h,m,1);P(a,h-bev,m,1);P(t[j],h,m,1);P(t[i],h,m,1)}
  for(const i of ear(p))P(t[i],h,[0,0,1],.8);return new Float32Array(o)}
// ring: outer wall, inner wall and a flat annulus on top
function extrudeRing({h,hole},n=36,bev=.1){const o=[],P=(r,a,z,N,e)=>o.push(r*Math.cos(a),r*Math.sin(a),z,...N,e),R=1.02;
  const band=(r0,z0,r1,z1,nr,nz,e)=>{for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,A=[Math.cos(a)*nr,Math.sin(a)*nr,nz],B=[Math.cos(b)*nr,Math.sin(b)*nr,nz];P(r0,a,z0,A,e);P(r0,b,z0,B,e);P(r1,b,z1,B,e);P(r0,a,z0,A,e);P(r1,b,z1,B,e);P(r1,a,z1,A,e)}};
  band(R,0,R,h-bev,1,0,.4);band(R,h-bev,R-bev,h,.6,.8,1);band(R-bev,h,hole+bev,h,0,1,.8);band(hole+bev,h,hole,h-bev,-.6,.8,1);band(hole,h-bev,hole,0,-1,0,.2);return new Float32Array(o)}
function flatRing(d,hole,n=36){const o=[];for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,R=1.02+d,q=Math.max(.05,hole-d);for(const[r,t]of[[R,a],[R,b],[q,b],[R,a],[q,b],[q,a]])o.push(r*Math.cos(t),r*Math.sin(t),0,0,0,1,0)}return new Float32Array(o)}
// low-poly mountain: rings of facets up to a snowy top. Each facet is one flat shade; edge value 1 = snow
function mountains(list){const o=[],R=rng(11);for(const[cx,cy,r]of list){const n=8+(r>6?2:0),h=Math.min(8.5,1.6+r*.92),rings=[[1+.5/r,0],[.6,.36],[.26,.7]].map(([q,z],k)=>Array.from({length:n},(_,i)=>{const a=(i+(k%2)*.5)/n*2*PI,v=r*q*(k?.93+R()*.16:.98+R()*.06);return[cx+Math.cos(a)*v,cy+Math.sin(a)*v,k?h*z*(.85+R()*.3):0]})),top=[cx+(R()-.5)*r*.18,cy+(R()-.5)*r*.18,h];
    const tri=(a,b,c,e)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...m)||1;for(const p of[a,b,c])o.push(...p,m[0]/l,m[1]/l,m[2]/l,e)};
    for(let k=0;k<2;k++)for(let i=0;i<n;i++){const A=rings[k],B=rings[k+1],j=(i+1)%n,s=k%2;
      if(s){tri(A[i],A[j],B[j],0);tri(A[i],B[j],B[i],0)}else{tri(A[i],A[j],B[i],0);tri(A[j],B[j],B[i],0)}}
    for(let i=0;i<n;i++)tri(rings[2][i],rings[2][(i+1)%n],top,r>3.6?1:0)}return new Float32Array(o)}
// wooden bridges: a deck of planks with a rail down each side. Edge value 2 and up = wood, brighter with the fraction
function decks(list){const o=[],R=rng(4),q=(a,b,c,d,n,e)=>{for(const p of[a,b,c,a,c,d])o.push(...p,...n,e)};
  const box=(x0,y0,z0,x1,y1,z1,e)=>{q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],e);q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],e);q([x1,y1,z0],[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[0,1,0],e);q([x0,y1,z0],[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[-1,0,0],e);q([x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0],e)};
  list.forEach(([x0,y0,x1,y1,v],k)=>{const s=v?y0:x0,n=Math.round((v?y1-y0:x1-x0)/1.25),L=(v?y1-y0:x1-x0)/n,z=.004+k*.002;
    for(let i=0;i<n;i++){const a=s+i*L+.05,b=a+L-.1,e=2+R()*.9;v?q([x0,a,z],[x1,a,z],[x1,b,z],[x0,b,z],[0,0,1],e):q([a,y0,z],[b,y0,z],[b,y1,z],[a,y1,z],[0,0,1],e)}
    for(const u of v?[x0-.3,x1]:[y0-.3,y1]){v?box(u,y0+2,.45,u+.3,y1-2,.7,2.2):box(x0+2,u,.45,x1-2,u+.3,.7,2.2);for(let i=2;i<=n*L-2;i+=4)v?box(u-.08,y0+i,0,u+.38,y0+i+.45,.95,2.05):box(x0+i,u-.08,0,x0+i+.45,u+.38,.95,2.05)}});return o}
// cones for pine trees and reeds: [x, y, base height, radius, height, sides]
function cones(l){const o=[];for(const[x,y,z,r,h,n]of l)for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,m=(a+b)/2,s=Math.hypot(r,h);for(const p of[[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(b)*r,y+Math.sin(b)*r,z],[x,y,z+h]])o.push(...p,Math.cos(m)*h/s,Math.sin(m)*h/s,r/s,0)}return new Float32Array(o)}
function flat(p,d){const q=inset(p,-d),o=[];for(const i of ear(q))o.push(q[i][0],q[i][1],0,0,0,1,0);return new Float32Array(o)}

function Gfx(cv){
  const gl=cv.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});if(!gl)return null;
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)+s.slice(0,80));gl.attachShader(p,o)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}return{p,u}};
  const CAM='uniform vec4 cam;uniform vec2 tilt;uniform float flip;vec4 pj(vec3 w){vec2 q=(w.xy-cam.xy)*flip;return vec4(q.x*cam.z,(q.y*tilt.x+w.z*tilt.y)*cam.w,-(w.z*tilt.x-q.y*tilt.y)*.004,1.);}\n';
  const body=prog(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in float e;layout(location=3)in vec4 A;layout(location=4)in vec4 B;layout(location=5)in float S;
  uniform int mode;out vec3 vn;out float ve,vf,vh;flat out int vt;${CAM}
  void main(){float c=cos(A.w),s=sin(A.w);vec3 q=p*abs(S);q.xy=mat2(c,s,-s,c)*q.xy;vec3 w=q+A.xyz;vn=vec3(mat2(c,s,-s,c)*n.xy,n.z);ve=e;vf=B.x;vh=B.y;vt=int(B.z+.5);
  if(mode==1){w=vec3(q.xy+A.xy+vec2(.34,-.3)*flip*(q.z+A.z),.03);}if(mode==2){w.z=A.z+.05;}gl_Position=pj(w);}`,
  `in vec3 vn;in float ve,vf,vh;flat in int vt;uniform int mode;uniform float flip;uniform vec3 ca,cb,cc,cd;out vec4 o;
  void main(){if(mode==1){o=vec4(.15,.18,.24,.2);return;}
  vec3 b=vt>11?mix((vt&1)==0?cc:cd,vec3(vt<16?0.:1.),vt<14?0.:vt<16?.55:.35):vt==0?ca:vt==1?cb:vt==2?vec3(.62,.75,.6):vt==3?vec3(1.,.78,.22):vt==4?ca*.45:vt==5?cb*.45:vt==6?mix(ca,vec3(1.),.35):vt==7?mix(cb,vec3(1.),.35):vt==8&&ve>1.5?mix(vec3(.66,.5,.33),vec3(.9,.74,.53),fract(ve)):vt==8?mix(vec3(.76,.755,.735),vec3(.985,.985,.98),step(.5,ve)):vt==9?vec3(.46,.62,.5):vec3(.62,.67,.42);
  if(mode==2){o=vec4(b*.55,1.);return;}
  float l=dot(normalize(vn*vec3(flip,flip,1.)),normalize(vec3(-.45,.5,.9)));vec3 c;
  if(vt>7&&vt<12)c=b*(vt==8&&ve>.5&&ve<1.5?.84+.17*l:vt==10?.75+.25*l:.5+.52*l);else if(vn.z>.95)c=b*1.04;else if(vn.z<.1)c=b*(.66+.14*l);else c=mix(b*(.8+.3*l),vec3(1.),.16);
  c=mix(c,vec3(.55,.57,.6),(1.-vh)*.35);c=mix(c,vec3(1.),clamp(vf,0.,1.)*.75);o=vec4(c,1.);}`);
  const ground=prog(`layout(location=0)in vec2 p;out vec2 w;${CAM}void main(){w=p;gl_Position=pj(vec3(p,-.001));gl_Position.z=.99;}`,
  `in vec2 w;uniform sampler2D ter,blots;uniform float plan,me,sea,four;uniform vec2 sz;uniform vec3 ca,cb,cc,cd;out vec4 o;
  float st(float v,float t){float f=max(fwidth(v),.004);return smoothstep(t-f,t+f,v);}
  void main(){vec3 c=vec3(.925,.92,.9);vec4 T=texture(ter,w/sz);
  c=mix(c,vec3(.865,.855,.825),st(T.b,.5));c=mix(c,vec3(.81,.8,.765),st(T.b,.93));
  c=mix(c,vec3(.8,.865,.775),st(T.r,.5));c=mix(c,vec3(.945,.885,.74),st(T.g,.06)*sea);c=mix(c,vec3(.62,.79,.88),st(T.g,.5));
  // open sea: deeper away from the coast, with a few wave crests
  if(sea>.5){c=mix(c,vec3(.5,.71,.84),st(T.g,.985));float v=w.y+.22*sin(w.x*1.3+floor(w.y/2.6)*2.),k=smoothstep(.1,.04,abs(fract(v/2.6)-.5)*2.6)*step(.72,sin(w.x*.55+floor(v/2.6)*4.1));c=mix(c,vec3(.78,.89,.95),k*step(.97,T.g)*.8);}
  // swamp: mud with darker pools
  if(T.a>.02){float n=sin(w.x*.5+.8*sin(w.y*.3))+sin(w.y*.8+.8*sin(w.x*.23+2.));c=mix(c,vec3(.79,.795,.67),st(T.a,.5));c=mix(c,vec3(.735,.75,.62),st(T.a,.93));c=mix(c,vec3(.6,.69,.63),st(n,1.05)*step(.96,T.a));}
  // watercolour: pigment tints the paper, pools darker along the outer edge of a stain, and settles into the grain
  vec4 b=texture(blots,w/sz);if(b.a>.004){vec3 q=b.rgb/b.a,k=mix(ca,cb,smoothstep(.36,.64,q.g/max(q.r+q.g,.001)));k=mix(k*.86,mix(k,vec3(1.),.24),clamp(q.b,0.,1.));
   if(four>.5){vec4 s=vec4(q,max(0.,1.-q.r-q.g-q.b));s*=s*s;s/=max(dot(s,vec4(1.)),.0001);k=ca*s.x+cb*s.y+cc*s.z+cd*s.w;}float e=smoothstep(.05,.17,b.a)*smoothstep(.42,.19,b.a),g=.5+.25*(sin(w.x*3.1+2.*sin(w.y*1.7))+sin(w.y*3.7+2.*sin(w.x*2.3))),a=smoothstep(0.,.75,b.a)*.62+e*.16;
   c=mix(c,mix(k,c*k,.35),a*(.88+.12*g));}
  if(plan>.0&&four>.5){vec2 q=min(w,sz-w),L=vec2(${Z4.w},${Z4.h});bool r=w.x>sz.x*.5,t=w.y>sz.y*.5;vec3 k=t?(r?cb:cd):(r?cc:ca);float in_=step(q.x,L.x)*step(q.y,L.y);
   vec2 e=1.-smoothstep(.06,.14,abs(q-L));c=mix(c,k,in_*.11*plan);c=mix(c,k,max(e.x*step(q.y,L.y)*step(.45,fract(w.y*.5)),e.y*step(q.x,L.x)*step(.45,fract(w.x*.5)))*.8*plan);}
  else if(plan>.0){float y=me>.5?sz.y-w.y:w.y,L=${DEPLOY}.;c=mix(c,me>.5?cb:ca,step(y,L)*.07*plan);c=mix(c,me>.5?cb:ca,(1.-smoothstep(.06,.14,abs(y-L)))*step(.45,fract(w.x*.5))*plan*.7);}
  o=vec4(c,1.);}`);
  const fx=prog(`layout(location=0)in vec2 p;layout(location=1)in vec4 A;layout(location=2)in vec4 B;layout(location=3)in vec4 C;uniform float bake;uniform vec2 sz;out vec2 u;flat out vec4 vb;flat out vec4 vc;${CAM}
  void main(){u=p;vb=B;vc=C;float c=cos(A.w),s=sin(A.w);vec3 w=vec3(mat2(c,s,-s,c)*(p*B.xy)+A.xy,A.z);gl_Position=bake>.5?vec4(w.xy/sz*2.-1.,0.,1.):pj(w);}`,
  `in vec2 u;flat in vec4 vb;flat in vec4 vc;out vec4 o;void main(){float r=length(u),a=atan(u.y,u.x),k=vb.z,m=0.;vec3 col=vc.rgb;
  if(k<.5)m=smoothstep(1.,.7,r);
  else if(k<1.5)m=smoothstep(1.,.95,r)*smoothstep(.78,.95,r)+smoothstep(1.,.9,r)*.12;
  else if(k<2.5)m=(1.-abs(u.y))*smoothstep(-1.,1.,u.x);
  else if(k<3.5)m=smoothstep(1.,.92,r)*smoothstep(.45,.95,r)*smoothstep(1.75,1.2,abs(a));
  else if(k<4.5)m=smoothstep(1.,.99,r)*(.07+.7*smoothstep(.965,.985,r));
  else if(k<5.5)m=smoothstep(1.,.6,r)*smoothstep(.62,.85,.5+.5*sin(a*3.+r*9.-vc.w*30.))*.5;
  else if(k<6.5)m=smoothstep(1.,.9,r);
  else if(k<7.5)m=max(smoothstep(.3,.2,abs(u.x))*step(abs(u.y),.95),smoothstep(.3,.2,abs(u.y))*step(abs(u.x),.95));
  // arrow: wooden shaft, steel head, team-coloured feathers
  else if(k>8.5&&k<9.5){float y=abs(u.y),x=u.x,sh=step(-.92,x)*step(x,.6)*smoothstep(.2,.12,y),hd=step(.42,x)*smoothstep(0.,.08,(1.-x)*1.35-y),fb=x+y*.38,fe=smoothstep(-1.,-.97,fb)*smoothstep(-.5,-.54,fb)*step(y,.85)*step(x,-.3);
   m=max(max(sh,hd),fe);col=fe>.5?vc.rgb:hd>.5?vec3(.2,.23,.28):vec3(.45,.33,.22);}
  // needle bolt: dark lance with a bright streak behind it
  else if(k>9.5&&k<10.5){float y=abs(u.y),x=u.x,lance=step(.45,x)*smoothstep(0.,.12,(1.-abs(x-.72)*3.6)*.9-y),tr=(1.-smoothstep(0.,.75,y))*smoothstep(-1.,.7,x)*step(x,.8)*.75;m=max(lance,tr);col=mix(vc.rgb,vec3(.12,.14,.18),lance);}
  // cannon shell: shaded ball
  else if(k>10.5&&k<11.5){m=smoothstep(1.,.9,r);col=mix(vec3(.1,.11,.14),vec3(.5,.54,.6),smoothstep(.75,.05,length(u-vec2(-.3,.35))));}
  else if(k>11.5){float s=vc.w,R=.76+.1*sin(a*2.+s)+.07*sin(a*3.-s*2.3)+.035*sin(a*7.+s*4.1)+.018*sin(a*13.+s*1.7);m=smoothstep(R,R-.3,r);}
  else{vec2 q=abs(u);float e=max(q.x,q.y);m=step(e,1.)*(.1+.9*smoothstep(1.-.12/max(vb.x,.12),1.,e));}
  m*=vb.w;o=vec4(col*m,m);}`);
  const buf=(d,u=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,u);return b};
  const IS=9,mkMesh=(v,n)=>{const vb=buf(v),ib=buf(n*IS*4,gl.DYNAMIC_DRAW),va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    [[0,3,0],[1,3,12],[2,1,24]].forEach(([l,s,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,28,o)});gl.bindBuffer(gl.ARRAY_BUFFER,ib);
    [[3,4,0],[4,4,16],[5,1,32]].forEach(([l,s,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,o);gl.vertexAttribDivisor(l,1)});return{va,vb,ib,n:v.length/7,data:new Float32Array(n*IS),c:0}};
  const link=(m,v)=>{const o=mkMesh(v,1);gl.bindVertexArray(o.va);gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);[[3,4,0],[4,4,16],[5,1,32]].forEach(([l,s,f])=>gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,f));return o};
  const M=U.map(u=>{const s=SHAPES[u.k],big=s.top||u.k=='king'?2500:MAXU,m=mkMesh(s.hole?extrudeRing(s):extrude(s),u.k=='king'?64:big),d=.035/u.r;m.cap=u.k=='king'?64:big;m.rim=link(m,s.hole?flatRing(d,s.hole):flat(s.p,d));if(s.top){m.top=mkMesh(extrude({p:s.top[0],h:s.top[1]},.02),m.cap);m.tone=s.top[2];m.lift=s.h}return m});
  const crown=mkMesh(extrude({p:CROWN,h:.3},.05),64);crown.rim=link(crown,flat(CROWN,.09));const tops=M.filter(m=>m.top).map(m=>m.top);
  const tree0=mkMesh(extrude({p:pol(14,.8),h:1.1},.28),6000),pine=mkMesh(cones([[0,0,0,.92,1.5,8],[0,0,.85,.66,1.35,8]]),6000),reed=mkMesh(cones([[0,0,0,.2,1.4,4],[.4,.14,0,.17,1,4],[-.26,.34,0,.17,1.1,4]]),3000),hills=mkMesh(new Float32Array(7),1),deck=mkMesh(new Float32Array(7),1);
  const gva=gl.createVertexArray();gl.bindVertexArray(gva);buf(new Float32Array([0,0,W,0,W,H,0,0,W,H,0,H]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const FXN=12000,fxd=new Float32Array(FXN*12);let fxc=0;const fva=gl.createVertexArray();gl.bindVertexArray(fva);buf(new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const fib=buf(fxd.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i+1);gl.vertexAttribPointer(i+1,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i+1,1)}
  const tex=(w,h,d,fl)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,d);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};
  const BW=2048,BH=1280,terT=tex(W,H,null),blT=tex(BW,BH,null),fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,blT,0);
  // paint is laid in very thin layers every frame, which 8-bit colour rounds away, so use half floats where the device can draw to them
  let fine=false;if(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')){gl.bindTexture(gl.TEXTURE_2D,blT);const as=(f,t)=>{gl.texImage2D(gl.TEXTURE_2D,0,f,BW,BH,0,gl.RGBA,t,null);return gl.checkFramebufferStatus(gl.FRAMEBUFFER)==gl.FRAMEBUFFER_COMPLETE};fine=as(gl.RGBA16F,gl.HALF_FLOAT);if(!fine)as(gl.RGBA8,gl.UNSIGNED_BYTE)}
  
  const G={fine,cam:{x:W/2,y:H/2,z:8,tilt:0},gl,flip:1,me:0,four:0,col:[[.07,.62,.6],[.96,.45,.2],[.18,.4,.85],[.91,.7,.1]]};
  G.clearBlots=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.bindFramebuffer(gl.FRAMEBUFFER,null)};G.clearBlots();
  G.terrain=g=>{const d=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){for(let j=-2;j<3;j++)for(let i=-2;i<3;i++){const X=Math.max(0,Math.min(W-1,x+i)),Y=Math.max(0,Math.min(H-1,y+j)),t=g[Y*W+X]==6?2:g[Y*W+X];if(t&&t<5)d[(y*W+x)*4+t-1]+=10}}
    gl.bindTexture(gl.TEXTURE_2D,terT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,d);
    G.sea=g.sea?1:0;const pk=g.peaks||[],br=g.bridges||[],mv=mountains(pk),dv=new Float32Array(decks(br));gl.bindBuffer(gl.ARRAY_BUFFER,deck.vb);gl.bufferData(gl.ARRAY_BUFFER,dv,gl.STATIC_DRAW);deck.n=dv.length/7;deck.c=br.length?1:0;deck.data.set([0,0,0,0,0,1,8,0,1]);gl.bindBuffer(gl.ARRAY_BUFFER,deck.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,deck.data);gl.bindBuffer(gl.ARRAY_BUFFER,hills.vb);gl.bufferData(gl.ARRAY_BUFFER,mv,gl.STATIC_DRAW);hills.n=mv.length/7;hills.c=pk.length?1:0;hills.data.set([0,0,0,0,0,1,8,0,1]);gl.bindBuffer(gl.ARRAY_BUFFER,hills.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,hills.data);
    reed.c=0;const Q=rng(5);for(let y=1;y<H-1;y+=2)for(let x=1;x<W-1;x+=2){const a=Q(),b=Q(),c=Q();if(g[y*W+x]==4&&g[y*W+x+1]==4&&a<.2)reed.data.set([x+b*2,y+c*2,0,b*6,0,1,10,0,.8+a*2.5],reed.c++*IS)}gl.bindBuffer(gl.ARRAY_BUFFER,reed.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,reed.data,0,reed.c*IS);
    // pines grow where there are mountains
    const tree=pk.length?pine:tree0;tree0.c=pine.c=0;const R=rng(7);for(let y=1;y<H-1;y+=2)for(let x=1;x<W-1;x+=2){const a=R(),b=R(),c=R();if(g[y*W+x]==1&&g[y*W+x+1]==1&&g[y*W+x-1]==1&&a<.62)tree.data.set([x+.5+(b-.5)*.9,y+.5+(c-.5)*.9,0,0,0,1,pk.length?9:2,0,.75+a*.55],tree.c++*IS)}
    gl.bindBuffer(gl.ARRAY_BUFFER,tree.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,tree.data,0,tree.c*IS)};
  G.begin=()=>{for(const m of M)m.c=0;for(const m of tops)m.c=0;crown.c=0;fxc=0};
  const put=(m,x,y,z,a,s,fl,hp,c)=>{const o=m.c++*IS,d=m.data;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=a;d[o+4]=fl;d[o+5]=hp;d[o+6]=c;d[o+7]=0;d[o+8]=s};
  G.unit=(t,x,y,z,a,s,fl,hp,team)=>{const m=M[t],v=team<2?team:team+10;if(m.c>=m.cap)return;put(m,x,y,z,a,s,fl,hp,v); // teams 2 and 3 use shader colours 12 to 17
    if(m.top)put(m.top,x,y,z+m.lift*s,a,s,fl,hp,team<2?v+(m.tone?4:6):v+(m.tone?2:4));if(t==KING)put(crown,x,y,z+.55*s,G.flip<0?PI:0,s*.82,fl,1,3)};
  G.fx=(k,x,y,z,a,sx,sy,al,r,g,b,e=0)=>{if(fxc>=FXN)return;fxd.set([x,y,z,a,sx,sy,k,al,r,g,b,e],fxc++*12)};
  const camU=(P)=>{const c=G.cam,w=cv.width,h=cv.height;gl.uniform4f(P.u.cam,c.x,c.y,2*c.z*G.dpr/w,2*c.z*G.dpr/h);gl.uniform1f(P.u.flip,G.flip);if(P.u.ca){gl.uniform3f(P.u.ca,...G.col[0]);gl.uniform3f(P.u.cb,...G.col[1]);gl.uniform3f(P.u.cc,...G.col[2]);gl.uniform3f(P.u.cd,...G.col[3])}gl.uniform2f(P.u.tilt,Math.cos(c.tilt),Math.sin(c.tilt))};
  const drawFx=bake=>{gl.useProgram(fx.p);gl.uniform1f(fx.u.bake,bake);gl.uniform2f(fx.u.sz,W,H);camU(fx);gl.bindVertexArray(fva);gl.bindBuffer(gl.ARRAY_BUFFER,fib);gl.bufferSubData(gl.ARRAY_BUFFER,0,fxd,0,fxc*12);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArraysInstanced(gl.TRIANGLES,0,6,fxc)};
  G.bake=list=>{if(!list.length)return;const keep=fxc;fxc=0;for(const b of list)G.fx(12,b.x,b.y,0,b.a,b.s,b.s,b.al,...b.c,b.e);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,BW,BH);gl.disable(gl.DEPTH_TEST);drawFx(1);gl.bindFramebuffer(gl.FRAMEBUFFER,null);fxc=0};
  G.size=()=>{G.dpr=Math.min(innerWidth<=640?1.5:2,devicePixelRatio||1);const w=cv.clientWidth*G.dpr|0,h=cv.clientHeight*G.dpr|0;if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}};
  G.end=(t,plan)=>{gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.895,.89,.868,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(ground.p);camU(ground);gl.uniform2f(ground.u.sz,W,H);gl.uniform1f(ground.u.me,G.me);gl.uniform1f(ground.u.plan,plan);gl.uniform1f(ground.u.sea,G.sea||0);gl.uniform1f(ground.u.four,G.four);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,terT);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,blT);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(ground.u.ter,0);gl.uniform1i(ground.u.blots,1);
    gl.bindVertexArray(gva);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.enable(gl.DEPTH_TEST);gl.useProgram(body.p);camU(body);for(const m of[...M,...tops,crown])if(m.c){gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.data,0,m.c*IS)}
    const all=[...M,...tops,crown,tree0,pine,reed,hills],draw=(m,c)=>{if(c){gl.bindVertexArray(m.va);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,c)}};
    gl.uniform1i(body.u.mode,0);draw(deck,deck.c);gl.uniform1i(body.u.mode,1);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LESS);for(const m of all)draw(m,m.c);
    gl.disable(gl.BLEND);gl.uniform1i(body.u.mode,2);for(const m of M)draw(m.rim,m.c);draw(crown.rim,crown.c);
    gl.uniform1i(body.u.mode,0);for(const m of all)draw(m,m.c);
    gl.disable(gl.DEPTH_TEST);drawFx(0);gl.disable(gl.BLEND)};
  G.world=(sx,sy)=>{const c=G.cam,f=G.flip;return[c.x+f*(sx-cv.clientWidth/2)/c.z,c.y-f*(sy-cv.clientHeight/2)/c.z/Math.cos(c.tilt)]};
  G.screen=(x,y)=>{const c=G.cam,f=G.flip;return[cv.clientWidth/2+f*(x-c.x)*c.z,cv.clientHeight/2-f*(y-c.y)*c.z*Math.cos(c.tilt)]};
  return G;
}
// Flat menu icon of the same silhouette.
function icon(cv,k,col,S=26){const d=2,s=SHAPES[k],R=S*d*.47;cv.width=cv.height=S*d;const c=cv.getContext('2d'),rot=k=='triangle'||k=='needle'?Math.PI/2:0,ox=k=='triangle'?-.2:k=='crescent'?.12:0;
  const path=(p,f=1)=>{p.forEach(([x,y],i)=>{const X=(x+ox)*Math.cos(rot)-y*Math.sin(rot),Y=(x+ox)*Math.sin(rot)+y*Math.cos(rot);c[i?'lineTo':'moveTo'](S*d/2+X*R*f,S*d/2-Y*R*f)});c.closePath()};
  c.beginPath();path(s.p);if(s.hole)path(pol(36,s.hole).reverse());c.fillStyle=col=='currentColor'?'#3a4048':col;c.fill();
  if(s.top){c.beginPath();path(s.top[0]);c.fillStyle=s.top[2]?'rgba(0,0,0,.5)':'rgba(255,255,255,.42)';c.fill()}
  if(k=='king'){c.beginPath();CROWN.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](S*d/2+x*R*.8,S*d/2-y*R*.8));c.closePath();c.fillStyle='#ffc738';c.fill()}}
