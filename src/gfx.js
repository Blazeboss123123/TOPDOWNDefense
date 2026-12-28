// Blotfield renderer: raw WebGL2, instanced extruded shapes.
const PI=Math.PI,pol=(n,r,o=0)=>Array.from({length:n},(_,i)=>[Math.cos(o+i/n*2*PI)*r,Math.sin(o+i/n*2*PI)*r]);
const arc=(cx,cy,r,a,b,n)=>Array.from({length:n+1},(_,i)=>[cx+Math.cos(a+(b-a)*i/n)*r,cy+Math.sin(a+(b-a)*i/n)*r]);
const mirrorY=p=>p.concat(p.slice().reverse().filter(q=>Math.abs(q[1])>1e-6).map(([x,y])=>[x,-y]));
// Silhouettes, counter-clockwise, facing +x, radius about 1. Height = extrusion.
const SHAPES={
 drop:{h:.75,p:[[1.12,0],...arc(-.18,0,.78,.72,2*PI-.72,18)]},
 shield:{h:1,p:mirrorY([[.92,0],[.8,.42],[.62,.88],[.1,.84],[-.42,.62],[-.95,0]])},
 leaf:{h:.6,p:mirrorY([[1.15,0],[.7,.3],[.2,.52],[-.3,.5],[-.72,.24],[-.86,.1],[-1.2,.1]])},
 bolt:{h:.8,p:[[1.25,.12],[.1,.72],[.12,.24],[-1.15,.5],[-.22,-.2],[-.2,-.68],[1.25,.12]].slice(0,6)},
 bell:{h:1.15,p:mirrorY([[1,0],[.94,.3],[.72,.5],[.2,.58],[-.25,.7],[-.55,1],[-.8,1],[-.8,.26],[-1.02,.18]])},
 hook:{h:.75,p:[...arc(-.1,0,1.02,-1.95,1.95,20),...arc(-.52,0,.86,1.45,-1.45,16)]},
 bloom:{h:.75,p:Array.from({length:40},(_,i)=>{const a=i/40*2*PI,r=.76+.27*Math.cos(5*a);return[r*Math.cos(a),r*Math.sin(a)]})},
 quill:{h:.55,p:mirrorY([[1.5,0],[.5,.14],[.1,.17],[-.15,.4],[-.95,.42],[-.7,.1]])},
 keep:{h:1.3,p:[].concat(...[0,1,2,3].map(q=>[[.95,-.95],[.95,-.42],[.7,-.42],[.7,.42],[.95,.42]].map(([x,y])=>{const a=q*PI/2;return[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]})))},
 glass:{h:1.1,p:[[1,-.78],[1,.78],[.72,.78],[.14,.2],[-.14,.2],[-.72,.78],[-1,.78],[-1,-.78],[-.72,-.78],[-.14,-.2],[.14,-.2],[.72,-.78]]},
 star:{h:.8,p:Array.from({length:10},(_,i)=>{const a=i/10*2*PI,r=i%2?.5:1.12;return[r*Math.cos(a),r*Math.sin(a)]})},
 cross:{h:.85,p:[].concat(...[0,1,2,3].map(q=>[[.98,-.34],[.98,.34],[.34,.34]].map(([x,y])=>{const a=q*PI/2;return[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]})))},
 hex:{h:1.05,p:pol(6,1,0)},
 spiral:{h:.75,p:(()=>{const o=[],n=46,A=4.1*PI;for(let i=0;i<=n;i++){const a=i/n*A,r=.12+.92*a/A+.13;o.push([r*Math.cos(a),r*Math.sin(a)])}for(let i=n;i>=0;i--){const a=i/n*A,r=Math.max(.02,.12+.92*a/A-.13);o.push([r*Math.cos(a),r*Math.sin(a)])}return o})()},
 chevron:{h:.75,p:[[1.08,0],[.1,.92],[-.72,.92],[.22,0],[-.72,-.92],[.1,-.92]]},
 gear:{h:.8,p:[].concat(...Array.from({length:8},(_,i)=>{const a=i/8*2*PI;return[[.74,-.24],[1.03,-.15],[1.03,.15],[.74,.24]].map(([r,d])=>[r*Math.cos(a+d),r*Math.sin(a+d)])}))},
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
function flat(p,d){const q=inset(p,-d),o=[];for(const i of ear(q))o.push(q[i][0],q[i][1],0,0,0,1,0);return new Float32Array(o)}
function cone(n,layers){const o=[];for(const[r,z0,z1]of layers)for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,m=(a+b)/2,N=[Math.cos(m)*.75,Math.sin(m)*.75,.65];
  for(const[q,z]of[[[Math.cos(a)*r,Math.sin(a)*r],z0],[[Math.cos(b)*r,Math.sin(b)*r],z0],[[0,0],z1]])o.push(q[0],q[1],z,...N,z/z1)}return new Float32Array(o)}

function Gfx(cv){
  const gl=cv.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});if(!gl)return null;
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)+s.slice(0,80));gl.attachShader(p,o)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a]=gl.getUniformLocation(p,a)}return{p,u}};
  const CAM='uniform vec4 cam;uniform vec2 tilt;vec4 pj(vec3 w){vec2 q=w.xy-cam.xy;return vec4(q.x*cam.z,(q.y*tilt.x+w.z*tilt.y)*cam.w,-(w.z*tilt.x-q.y*tilt.y)*.004,1.);}\n';
  const NOISE='float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}float fb(vec2 p){return ns(p)*.5+ns(p*2.1)*.28+ns(p*4.3)*.15+ns(p*9.)*.07;}\n';
  const body=prog(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in float e;layout(location=3)in vec4 A;layout(location=4)in vec4 B;layout(location=5)in float S;
  uniform int mode;out vec3 vn;out float ve,vf,vh;flat out int vt;${CAM}
  void main(){float c=cos(A.w),s=sin(A.w);vec3 q=p*abs(S);q.xy=mat2(c,s,-s,c)*q.xy;vec3 w=q+A.xyz;vn=vec3(mat2(c,s,-s,c)*n.xy,n.z);ve=e;vf=B.x;vh=B.y;vt=int(B.z+.5);
  if(mode==1){w=vec3(q.xy+A.xy+vec2(.42,-.3)*(q.z+A.z),.03);}if(mode==2){w.z=.05;}gl_Position=pj(w);}`,
  `in vec3 vn;in float ve,vf,vh;flat in int vt;uniform int mode;uniform vec2 tilt;out vec4 o;
  void main(){if(mode==1){o=vec4(.13,.09,.1,.3);return;}if(mode==2){o=vec4(.1,.085,.12,1.);return;}
  vec3 b=vt==0?vec3(.05,.55,.55):vt==1?vec3(.93,.42,.13):vt==2?vec3(.25,.39,.27):vt==3?vec3(.56,.53,.5):vt==4?vec3(.36,.47,.27):vec3(.8,.15,.15);
  float l=dot(normalize(vn),normalize(vec3(-.5,.42,.95)));vec3 c=b*(.42+.72*clamp(l,0.,1.));
  if(vn.z>.95)c=b*1.1+.05;else if(vn.z<.1)c=b*(.6+.16*l+.14*ve);else c=mix(c,b*1.25+.16,.35);
  c=mix(c,vec3(.45,.4,.37),(1.-vh)*.42);c=mix(c,vec3(1.,.98,.9),clamp(vf,0.,1.)*.75);if(vt==5)c=b;o=vec4(c,1.);}`);
  const ground=prog(`layout(location=0)in vec2 p;out vec2 w;${CAM}void main(){w=p;gl_Position=pj(vec3(p,-.001));gl_Position.z=.99;}`,
  `in vec2 w;uniform sampler2D ter,blots;uniform float t,plan;uniform vec2 sz;out vec4 o;${NOISE}
  void main(){vec2 in2=min(w,sz-w);float ed=min(in2.x,in2.y)+(fb(w*.35)-.5)*3.;
  float f=fb(w*.09),g=fb(w*.7+9.);vec3 c=mix(vec3(.925,.868,.755),vec3(.845,.765,.625),f*.9);c-=(g-.5)*.07;
  c-=smoothstep(.02,.0,abs(fract(w.x*.5+w.y*.015)-.5))*.0;
  vec2 j=w+(vec2(fb(w*.5),fb(w*.5+40.))-.5)*2.2;vec4 T=texture(ter,j/sz);
  float wo=smoothstep(.35,.6,T.r),wa=T.g,ri=smoothstep(.35,.6,T.b),mu=smoothstep(.3,.65,T.a);
  c=mix(c,vec3(.66,.69,.5),wo*.65);
  c=mix(c,vec3(.6,.47,.35)+(fb(w*1.7)-.5)*.3,mu*.75);
  float hh=T.b+fb(w*.22)*.5;c=mix(c,vec3(.71,.655,.59),ri*.85);c=mix(c,vec3(.36,.3,.29),ri*smoothstep(.09,.03,abs(fract(hh*7.)-.5))*.55);
  float ws=smoothstep(.42,.52,wa);vec3 wc=mix(vec3(.47,.61,.66),vec3(.27,.42,.52),smoothstep(.5,1.,wa));
  wc+=smoothstep(.06,.0,abs(fract(w.y*.55+sin(w.x*.35+t*.5)*.35+fb(w*.3)*1.6-t*.05)-.5))*.13;
  c=mix(c,wc,ws*.93);c=mix(c,vec3(.17,.24,.31),smoothstep(.055,.0,abs(wa-.47))*.65);
  vec4 b=texture(blots,w/sz);c=mix(c,b.rgb/max(b.a,.001),clamp(b.a*1.1,0.,.86));
  if(plan>.0){float L=${DEPLOY}.;float d=smoothstep(.14,.05,abs(w.y-L))*step(.42,fract(w.x*.4));float d2=smoothstep(.14,.05,abs(w.y-(sz.y-L)))*step(.42,fract(w.x*.4));
   c=mix(c,vec3(.05,.42,.43),d*plan*.8);c=mix(c,vec3(.8,.33,.1),d2*plan*.8);}
  c*=mix(.62,1.,smoothstep(.0,4.,ed));if(ed<.3)c=mix(vec3(.17,.15,.19),c,smoothstep(.0,.3,ed));o=vec4(c,1.);}`);
  const fx=prog(`layout(location=0)in vec2 p;layout(location=1)in vec4 A;layout(location=2)in vec4 B;layout(location=3)in vec4 C;uniform float bake;uniform vec2 sz;out vec2 u;flat out vec4 vb;flat out vec4 vc;${CAM}
  void main(){u=p;vb=B;vc=C;float c=cos(A.w),s=sin(A.w);vec3 w=vec3(mat2(c,s,-s,c)*(p*B.xy)+A.xy,A.z);gl_Position=bake>.5?vec4(w.xy/sz*2.-1.,0.,1.):pj(w);}`,
  `in vec2 u;flat in vec4 vb;flat in vec4 vc;out vec4 o;${NOISE}void main(){float r=length(u),a=atan(u.y,u.x),k=vb.z,m=0.;
  if(k<.5)m=smoothstep(1.,.7,r);
  else if(k<1.5)m=smoothstep(1.,.95,r)*smoothstep(.78,.95,r)+smoothstep(1.,.9,r)*.12;
  else if(k<2.5)m=(1.-abs(u.y))*smoothstep(-1.,1.,u.x);
  else if(k<3.5)m=smoothstep(1.,.92,r)*smoothstep(.45,.95,r)*smoothstep(1.75,1.2,abs(a));
  else if(k<4.5)m=smoothstep(1.,.98,r)*(.1+.5*smoothstep(.9,.99,r));
  else if(k<5.5)m=smoothstep(1.,.6,r)*smoothstep(.62,.85,.5+.5*sin(a*3.+r*9.-vc.w*30.))*.5;
  else if(k<6.5){float n=.62+.22*ns(vec2(a*2.2+vc.w*70.,vc.w*31.))+.2*ns(vec2(a*5.+vc.w*20.,3.));m=smoothstep(n,n-.12,r)*.8;vec2 q=u*4.5+vc.w*50.;m=max(m,step(.9,h2(floor(q)))*smoothstep(.36,.22,length(fract(q)-.5))*smoothstep(1.,.75,r)*.7);}
  else if(k<7.5)m=max(smoothstep(.3,.2,abs(u.x))*step(abs(u.y),.95),smoothstep(.3,.2,abs(u.y))*step(abs(u.x),.95));
  else{vec2 q=abs(u);float e=max(q.x,q.y);m=step(e,1.)*(.1+.9*smoothstep(1.-.12/max(vb.x,.12),1.,e));}
  m*=vb.w;o=vec4(vc.rgb*m,m);}`);
  const buf=(d,u=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,u);return b};
  const IS=9,mkMesh=(v,n)=>{const vb=buf(v),ib=buf(n*IS*4,gl.DYNAMIC_DRAW),va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    [[0,3,0],[1,3,12],[2,1,24]].forEach(([l,s,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,28,o)});gl.bindBuffer(gl.ARRAY_BUFFER,ib);
    [[3,4,0],[4,4,16],[5,1,32]].forEach(([l,s,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,o);gl.vertexAttribDivisor(l,1)});return{va,ib,n:v.length/7,data:new Float32Array(n*IS),c:0}};
  const link=(m,v)=>{const o=mkMesh(v,1);gl.bindVertexArray(o.va);gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);[[3,4,0],[4,4,16],[5,1,32]].forEach(([l,s,f])=>gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,f));return o};
  const M=U.map(u=>{const s=SHAPES[u.k],m=mkMesh(extrude(s),MAXU);m.rim=link(m,flat(s.p,.13/u.r*.8));return m});
  const tree=mkMesh(cone(7,[[.62,.15,1.1],[.48,.75,1.7]]),6000),rock=mkMesh(extrude({p:pol(5,.8,.4),h:.7},.22),3000);
  const gva=gl.createVertexArray();gl.bindVertexArray(gva);buf(new Float32Array([0,0,W,0,W,H,0,0,W,H,0,H]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const FXN=12000,fxd=new Float32Array(FXN*12);let fxc=0;const fva=gl.createVertexArray();gl.bindVertexArray(fva);buf(new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const fib=buf(fxd.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<3;i++){gl.enableVertexAttribArray(i+1);gl.vertexAttribPointer(i+1,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(i+1,1)}
  const tex=(w,h,d,fl)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,d);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};
  const BW=2048,BH=1280,terT=tex(W,H,null),blT=tex(BW,BH,null),fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,blT,0);
  const G={cam:{x:W/2,y:H/2,z:8,tilt:0},gl};
  G.clearBlots=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.bindFramebuffer(gl.FRAMEBUFFER,null)};G.clearBlots();
  G.terrain=g=>{const d=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const X=Math.max(0,Math.min(W-1,x+i)),Y=Math.max(0,Math.min(H-1,y+j)),t=g[Y*W+X];if(t)d[(y*W+x)*4+t-1]+=28}}
    gl.bindTexture(gl.TEXTURE_2D,terT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,d);
    tree.c=rock.c=0;const R=rng(7);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=g[y*W+x],a=R(),b=R(),c=R(),e=R();
      if(t==1&&a<.4&&tree.c<6000)tree.data.set([x+b,y+c,0,e*6,0,1,a<.2?2:4,0,.75+e*.7],tree.c++*IS);if(t==3&&a<.13&&rock.c<3000)rock.data.set([x+b,y+c,0,e*6,0,1,3,0,.5+e*1.1],rock.c++*IS)}
    for(const m of[tree,rock]){gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.data,0,m.c*IS)}};
  G.begin=()=>{for(const m of M)m.c=0;fxc=0};
  G.unit=(t,x,y,z,a,s,fl,hp,team)=>{const m=M[t];if(m.c>=MAXU)return;const o=m.c++*IS,d=m.data;d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=a;d[o+4]=fl;d[o+5]=hp;d[o+6]=team;d[o+7]=0;d[o+8]=s};
  G.fx=(k,x,y,z,a,sx,sy,al,r,g,b,e=0)=>{if(fxc>=FXN)return;fxd.set([x,y,z,a,sx,sy,k,al,r,g,b,e],fxc++*12)};
  const camU=(P)=>{const c=G.cam,w=cv.width,h=cv.height;gl.uniform4f(P.u.cam,c.x,c.y,2*c.z*G.dpr/w,2*c.z*G.dpr/h);gl.uniform2f(P.u.tilt,Math.cos(c.tilt),Math.sin(c.tilt))};
  const drawFx=bake=>{gl.useProgram(fx.p);gl.uniform1f(fx.u.bake,bake);gl.uniform2f(fx.u.sz,W,H);camU(fx);gl.bindVertexArray(fva);gl.bindBuffer(gl.ARRAY_BUFFER,fib);gl.bufferSubData(gl.ARRAY_BUFFER,0,fxd,0,fxc*12);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArraysInstanced(gl.TRIANGLES,0,6,fxc)};
  G.bake=list=>{if(!list.length)return;const keep=fxc;fxc=0;for(const b of list)G.fx(6,b.x,b.y,0,b.a,b.s,b.s,.85,...(b.team?[.72,.27,.07]:[.03,.34,.37]),b.a%1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,BW,BH);gl.disable(gl.DEPTH_TEST);drawFx(1);gl.bindFramebuffer(gl.FRAMEBUFFER,null);fxc=0};
  G.size=()=>{G.dpr=Math.min(2,devicePixelRatio||1);const w=cv.clientWidth*G.dpr|0,h=cv.clientHeight*G.dpr|0;if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}};
  G.end=(t,plan)=>{gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.17,.15,.19,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(ground.p);camU(ground);gl.uniform2f(ground.u.sz,W,H);gl.uniform1f(ground.u.t,t);gl.uniform1f(ground.u.plan,plan);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,terT);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,blT);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(ground.u.ter,0);gl.uniform1i(ground.u.blots,1);
    gl.bindVertexArray(gva);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.enable(gl.DEPTH_TEST);gl.useProgram(body.p);camU(body);for(const m of M)if(m.c){gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.data,0,m.c*IS)}
    const all=[...M,tree,rock],draw=(m,c)=>{if(c){gl.bindVertexArray(m.va);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,c)}};
    gl.uniform1i(body.u.mode,1);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LESS);for(const m of all)draw(m,m.c);
    gl.disable(gl.BLEND);gl.uniform1i(body.u.mode,2);for(const m of M)draw(m.rim,m.c);
    gl.uniform1i(body.u.mode,0);for(const m of all)draw(m,m.c);
    gl.disable(gl.DEPTH_TEST);drawFx(0);gl.disable(gl.BLEND)};
  G.world=(sx,sy)=>{const c=G.cam;return[c.x+(sx-cv.clientWidth/2)/c.z,c.y-(sy-cv.clientHeight/2)/c.z/Math.cos(c.tilt)]};
  return G;
}
// Palette icon: same silhouette drawn as an extruded stamp on a 2D canvas.
function icon(cv,k,col,S=46){const d=2;cv.width=cv.height=S*d;const c=cv.getContext('2d'),s=SHAPES[k],R=S*d*.31,ex=s.h*R*.62,T=Math.cos(.75),a=.42;
  const pts=(p,z)=>p.map(([x,y])=>{const X=x*Math.cos(a)-y*Math.sin(a),Y=x*Math.sin(a)+y*Math.cos(a);return[S*d/2+X*R,S*d*.62-Y*R*T-z]});
  const path=q=>{c.beginPath();q.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath()};
  const sh=(f)=>`rgb(${col.map(v=>Math.min(255,v*f)|0)})`;c.lineJoin='round';
  c.fillStyle='rgba(30,20,30,.2)';path(pts(s.p,0).map(([x,y])=>[x+6,y+4]));c.fill();
  c.strokeStyle='#1c1822';c.lineWidth=5;for(let z=0;z<=ex;z+=2){path(pts(s.p,z));c.stroke()}
  for(let z=0;z<ex;z+=1){path(pts(s.p,z));c.fillStyle=sh(.45+.2*z/ex);c.fill()}
  path(pts(s.p,ex));c.fillStyle=sh(1.38);c.fill();path(pts(inset(s.p,.12),ex));c.fillStyle=sh(1.08);c.fill()}
