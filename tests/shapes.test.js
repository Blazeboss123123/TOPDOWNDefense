// No two troops side by side or one row behind another may overlap on screen, in 2D or in the 2.5D view.
const assert=require('assert'),fs=require('fs');const {U}=require('../src/sim.js');
const SHAPES=new Function(fs.readFileSync(__dirname+'/../src/gfx.js','utf8').split('const area=p=>')[0]+';return SHAPES')(),TILT=.62,RIM=.035;
for(const u of U){const s=SHAPES[u.k],xs=s.p.map(p=>p[0]*u.r),ys=s.p.map(p=>p[1]*u.r),deep=Math.max(...xs)-Math.min(...xs)+2*RIM,wide=Math.max(...ys)-Math.min(...ys)+2*RIM,big=Math.max(...s.p.map(p=>Math.hypot(...p))),tall=(s.h+(s.top?s.top[1]:0))*u.r;
 const rowGap=(u.f-deep)*Math.cos(TILT)-tall*Math.sin(TILT);console.log(u.k.padEnd(9),'side gap',(u.f-wide).toFixed(2),'row gap',rowGap.toFixed(2),'radius',big.toFixed(2));assert(u.f-wide>=0&&big<1.06,u.k+' too wide');assert(rowGap>-.02,u.k+' hides the row behind')}
