// All sound is made here from maths: no audio files. makeAudio(ctx) works on a live AudioContext and,
// for tests/audio.py, on an OfflineAudioContext.
const SR=44100;
const SOUND=(()=>{ // name -> list of Float32Array takes, built once in small slices so the page never stutters
  let seed=11;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647},ns=()=>rnd()*2-1,TAU=Math.PI*2;
  const mk=(d,f)=>{const n=d*SR|0,o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=f(i/SR,i);return o};
  // two-pole filter, run in place; kind 0 low, 1 band, 2 high; fc may be a function of time
  const flt=(a,kind,fc,q=.7)=>{let l=0,b=0;for(let i=0;i<a.length;i++){const f=2*Math.sin(Math.PI*Math.min(.16,(typeof fc=='function'?fc(i/SR):fc)/SR)),h=a[i]-l-b/q;b+=f*h;l+=f*b;a[i]=kind==0?l:kind==1?b:h}return a};
  const mix=(...p)=>{const o=new Float32Array(Math.max(...p.map(([a,,at=0])=>a.length+(at*SR|0))));for(const[a,g,at=0]of p){const s=at*SR|0;for(let i=0;i<a.length;i++)o[s+i]+=a[i]*g}return o};
  const fin=(a,peak=.9)=>{let m=1e-6;for(const v of a)m=Math.max(m,Math.abs(v));const n=a.length,t=Math.min(n,.012*SR);for(let i=0;i<n;i++)a[i]*=peak/m*(i>n-t?(n-i)/t:1)*(i<24?i/24:1);return a};
  const noise=(d,env)=>mk(d,t=>ns()*env(t)),dec=k=>t=>Math.exp(-t*k);
  const drop=(d,f0,f1,k,amp)=>{let p=0;return mk(d,t=>{p+=TAU*(f1+(f0-f1)*Math.exp(-t*k))/SR;return Math.sin(p)*amp(t)})};
  const bars=(d,f,parts)=>mk(d,t=>parts.reduce((s,[r,g,k])=>s+Math.sin(TAU*f*r*t)*g*Math.exp(-t*k),0));
  const metal=f=>[[1,.5,16],[1.51,.42,20],[2.27,.5,22],[2.94,.32,27],[4.13,.3,34],[5.43,.2,42]].map(([r,g,k])=>[r*(1+ns()*.02),g,k]);
  // plucked string (Karplus-Strong)
  const string=(f,d,bright,damp)=>{const n=Math.round(SR/f),b=new Float32Array(n);let l=0;for(let i=0;i<n;i++)b[i]=l+=(ns()-l)*bright;let m=0;for(const v of b)m+=v/n;let j=0,pv=0;let h=0;return mk(d,()=>{const v=b[j]-m;h+=(v-h)*.012;const o=v-h,w=(b[j]+pv)*.5*damp;pv=b[j];b[j]=w;j=(j+1)%n;return o})};
  const saw=(f,d,env,n=9)=>{const ph=[rnd()*6,rnd()*6,rnd()*6],dt=[.996,1,1.0045];return mk(d,t=>{let s=0;for(let q=0;q<3;q++)for(let h=1;h<=n;h++)s+=Math.sin(TAU*f*dt[q]*h*t+ph[q]*h)/h;return s*env(t)*.3})};
  const times=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const R={
    // --- battle ---
    clash:()=>times(5,i=>fin(mix([bars(.32,1150+i*170+ns()*60,metal()),.8],[flt(noise(.05,dec(90)),2,2500),.9],[drop(.08,320,140,50,dec(45)),.5]))),
    thud:()=>times(4,()=>fin(mix([drop(.16,190+ns()*30,75,34,dec(26)),1],[flt(noise(.08,dec(60)),0,900+ns()*200),1.4]))),
    slam:()=>times(3,()=>fin(mix([drop(.6,120+ns()*12,38,14,dec(7.5)),1],[flt(noise(.35,dec(14)),0,t=>1400*Math.exp(-t*10)+120),1.6],[flt(noise(.04,dec(100)),1,2200),.6]))),
    sweep:()=>times(3,i=>fin(mix([flt(noise(.26,t=>Math.sin(Math.min(1,t/.26)*Math.PI)**2),1,t=>700+3000*Math.sin(Math.min(1,t/.26)*Math.PI),.9),1],[bars(.25,1700+i*150,metal()),.16,.09]))),
    bow:()=>times(5,()=>fin(mix([string(150+ns()*18,.2,.5,.93),.8],[flt(noise(.16,t=>Math.min(1,t*40)*Math.exp(-t*22)),1,t=>3800-9000*t,.8),.7,.012]))),
    arrow:()=>times(5,()=>fin(mix([drop(.09,420+ns()*60,170,60,dec(55)),.9],[flt(noise(.05,dec(110)),1,1700+ns()*300),1.1],[bars(.12,310+ns()*30,[[1,.4,34],[1.6,.2,40]]),.6]))),
    needle:()=>times(3,i=>fin(mix([flt(noise(.05,dec(120)),2,1800),1.1],[drop(.3,2600+i*150,240,26,dec(15)),.5],[flt(noise(.38,t=>Math.exp(-t*11)),1,t=>5200*Math.exp(-t*6)+500,.7),.6],[drop(.14,220,70,30,dec(24)),.7]))),
    ring:()=>times(3,i=>fin(bars(.42,[523,587,698][i],[[1,.7,9],[2.01,.35,12],[3.02,.12,16],[.5,.25,10]]))),
    cannon:()=>times(3,()=>fin(mix([drop(.55,150+ns()*12,42,18,dec(8)),1.1],[flt(noise(.3,dec(16)),0,t=>2600*Math.exp(-t*16)+150),1.5],[flt(noise(.7,t=>Math.min(1,t*12)*Math.exp(-t*6)),1,500),.35]))),
    boom:()=>times(4,()=>fin(mix([drop(1.1,95+ns()*10,28,9,dec(4.2)),1.1],[flt(noise(1.2,dec(4.4)),0,t=>3200*Math.exp(-t*7)+140),1.7],[flt(noise(.06,dec(70)),2,1500),.7],[flt(noise(.9,t=>rnd()<.012?6*Math.exp(-t*4):0),1,1500,.8),.8,.1]))),
    charge:()=>times(3,i=>fin(mix([drop(.35,150,48,20,dec(12)),1],[bars(.4,760+i*120,metal()),.55],[flt(noise(.14,dec(30)),0,2600),1.2]))),
    fall:()=>times(5,()=>fin(mix([drop(.17,430+ns()*90,130,16,dec(22)),.8],[flt(noise(.09,dec(50)),0,1300),.6]))),
    bigfall:()=>times(2,()=>fin(mix([drop(.9,210,34,6,dec(5)),1],[flt(noise(.8,dec(7)),0,t=>1500*Math.exp(-t*5)+130),1.4]))),
    // far-off fighting that swells with the size of the battle, loops without a seam
    bed:()=>{const L=4,n=L*SR,o=new Float32Array(n);const bit=times(14,q=>q<7?bars(.2,900+rnd()*1500,metal()):q<11?drop(.2,180,70,28,dec(20)):flt(noise(.15,dec(26)),1,700+rnd()*900));for(let q=0;q<230;q++){const at=rnd()*n|0,a=bit[rnd()*14|0],g=.12+rnd()*.3;for(let i=0;i<a.length;i++)o[(at+i)%n]+=a[i]*g}
      let l=0,l2=0;for(let r=0;r<2;r++)for(let i=0;i<n;i++){l+=(o[i]-l)*.16;if(r){l2+=(l-l2)*.4;o[i]=l2}}const w=flt(noise(L+.5,()=>1),0,260);for(let i=0;i<n;i++){const x=i/(.5*SR);o[i]+=(x<1?w[i]*Math.sqrt(x)+w[n+i]*Math.sqrt(1-x):w[i])*.5}let m=0;for(const v of o)m=Math.max(m,Math.abs(v));return[o.map(v=>v*.8/m)]},
    // --- menu ---
    put:()=>times(4,i=>fin(mix([bars(.11,520+i*34,[[1,.8,42],[2.7,.25,70]]),1],[flt(noise(.02,dec(220)),1,2600),.5]))),
    wipe:()=>times(2,()=>fin(flt(noise(.12,t=>Math.sin(Math.min(1,t/.12)*Math.PI)),1,t=>1500-6000*t,.9))),
    click:()=>times(2,i=>fin(mix([bars(.06,880+i*60,[[1,.6,80],[2.4,.3,110]]),1],[flt(noise(.012,dec(300)),1,3200),.6]))),
    order:()=>[fin(mix([bars(.2,587,[[1,.8,20],[2,.25,28]]),1],[bars(.3,880,[[1,.8,14],[2,.25,20]]),1,.085]))],
    no:()=>[fin(mix([bars(.14,220,[[1,.8,26],[2,.4,34]]),1],[bars(.2,185,[[1,.8,20],[2,.4,28]]),1,.1]))],
    coin:()=>times(3,i=>fin(mix([bars(.25,1568+i*90,[[1,.6,26],[2.76,.3,34]]),1],[bars(.35,2093+i*90,[[1,.6,17],[2.76,.25,24]]),1,.05]))),
    buy:()=>[fin(mix(...[587,740,880,1175].map((f,i)=>[bars(.7-i*.05,f,[[1,.7,7],[2,.3,10],[3.01,.12,14]]),1,i*.07])))],
    crown:()=>[fin(mix(...[[294,0,1.3],[440,.12,1.2],[587,.24,1.4],[740,.24,1.4],[880,.36,1.4]].map(([f,at,d])=>[flt(saw(f,d,t=>Math.min(1,t*22)*Math.exp(-t*2.2)),0,t=>900+2600*Math.exp(-t*4)),.6,at]),[bars(1.6,1760,[[1,.5,3.5],[2.76,.25,5]]),.25,.4]))],
    // --- instruments: pitched up or down from D3 (146.8 Hz) or D4 when played ---
    lute:()=>[fin(string(146.83,2.2,.55,.9965)),fin(string(293.66,1.7,.62,.9955))],
    stab:()=>[fin(flt(saw(146.83,.34,t=>Math.min(1,t*90)*Math.exp(-t*11)),0,t=>700+2600*Math.exp(-t*16)))],
    bass:()=>[fin(flt(saw(73.42,.5,t=>Math.min(1,t*120)*Math.exp(-t*6),7),0,t=>260+900*Math.exp(-t*14)))],
    horn:()=>[fin(flt(saw(293.66,2.4,t=>Math.min(1,t*14)*(t<.25?1.25-t:1)*Math.min(1,Math.max(0,(2.4-t)*2.5)),8),0,t=>650+1300*Math.min(1,t*9)*Math.exp(-t*.7)))],
    flute:()=>[fin(mix([mk(2.4,t=>{const v=Math.sin(TAU*5.1*t)*.0035*Math.min(1,t*1.6),e=Math.min(1,t*13)*Math.min(1,(2.4-t)*3),p=TAU*293.66*(t+v/5.1);return(Math.sin(p)+.28*Math.sin(2*p)+.1*Math.sin(3*p))*e}),1],[flt(noise(2.4,t=>Math.min(1,t*13)*Math.min(1,(2.4-t)*3)*(1+2*Math.exp(-t*20))),1,1300,.8),.07]))],
    taiko:()=>times(3,()=>fin(mix([drop(.75,118+ns()*5,52,20,dec(6)),1],[flt(noise(.1,dec(46)),0,1300),1.1],[drop(.3,236,150,20,dec(16)),.3]))),
    tom:()=>times(2,()=>fin(mix([drop(.35,220+ns()*10,120,24,dec(12)),1],[flt(noise(.06,dec(60)),1,1500),.7]))),
    rim:()=>times(3,()=>fin(mix([bars(.07,980+ns()*40,[[1,.6,75],[1.7,.4,95]]),1],[flt(noise(.03,dec(160)),2,2400),.5]))),
    shake:()=>times(3,()=>fin(flt(noise(.075,t=>Math.min(1,t*70)*Math.exp(-t*46)),2,5200))),
    swell:()=>[fin(flt(noise(2.2,t=>(t/2.2)**3*Math.min(1,(2.2-t)*24)),2,t=>2500+1800*t))],
  };
  const S={ready:0,total:Object.keys(R).length};const todo=Object.keys(R);
  S.step=()=>{const k=todo.shift();if(!k)return false;S[k]=R[k]();S.ready++;return true};S.all=()=>{while(S.step());return S};return S})();

function makeAudio(ctx){
  const G=(v,to)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g},squash=ctx.createDynamicsCompressor();
  squash.threshold.value=-14;squash.ratio.value=5;squash.attack.value=.004;squash.release.value=.18;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-4;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.08;const trim=G(.8,ctx.destination);squash.connect(lim);lim.connect(trim);
  const master=G(.85,squash),sfx=G(.8,master),musicVol=G(.6,master),dull=ctx.createBiquadFilter();dull.type='lowpass';dull.frequency.value=18000;dull.connect(musicVol);
  // hall echo. Must be made at the device's own rate (often 48000): a convolver throws on any other, which silences the game
  const hr=ctx.sampleRate,ir=ctx.createBuffer(2,hr*1.9|0,hr);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let l=0;for(let i=0;i<d.length;i++){const t=i/hr;l+=((Math.random()*2-1)-l)*(.65*Math.exp(-t*1.6)+.06);d[i]=l*Math.exp(-t*3.1)*(t<.012?t/.012:1)}}
  const hall=ctx.createConvolver();hall.buffer=ir;const hallOut=G(.5,master);hall.connect(hallOut);const sfxHall=G(.16,hall),musHall=G(0,hall);musHall.gain.value=.34;
  dull.connect(musHall);
  const cache=new Map(),buf=a=>{let b=cache.get(a);if(!b){b=ctx.createBuffer(1,a.length,SR);b.copyToChannel(a,0);cache.set(a,b)}return b};
  const A={ctx,sfx,voices:0};
  const shot=(a,t,g,rate,pan,out,wet,dur)=>{const s=ctx.createBufferSource(),v=ctx.createGain(),p=ctx.createStereoPanner();s.buffer=buf(a);s.playbackRate.value=rate;v.gain.setValueAtTime(g,t);if(dur){v.gain.setValueAtTime(g,t+dur);v.gain.linearRampToValueAtTime(.0001,t+dur+.12)}p.pan.value=pan;s.connect(v).connect(p).connect(out);if(wet)p.connect(wet);s.start(t);if(dur)s.stop(t+dur+.15);return s};
  // one sound effect. n = how many happened at once: bigger crowds are louder, never a machine gun
  const last={},GAP={clash:.045,thud:.05,bow:.05,arrow:.05,fall:.045,put:.03,boom:.06,coin:.045},LOUD={clash:.3,thud:.42,slam:.6,sweep:.3,bow:.3,arrow:.3,needle:.42,ring:.16,cannon:.55,boom:.75,charge:.6,fall:.3,bigfall:.7,put:.3,wipe:.22,click:.25,order:.32,no:.3,coin:.26,buy:.4,crown:.5};
  A.play=(k,{n=1,pan=0,vol=1,rate=1,at=0}={})=>{const L=SOUND[k];if(!L||vol<.03)return;const t=at||ctx.currentTime;if(!at){if(t-(last[k]??-9)<(GAP[k]||.03)||A.voices>40)return;last[k]=t}
    const s=shot(L[Math.random()*L.length|0],t,LOUD[k]*vol*Math.min(1.7,.75+.25*Math.sqrt(n)),rate*(.94+Math.random()*.12),pan,sfx,sfxHall);A.voices++;s.onended=()=>A.voices--};
  let bed=null,bedG=null;A.bed=v=>{if(!SOUND.bed)return;if(!bed){bedG=G(0,sfx);bed=ctx.createBufferSource();bed.buffer=buf(SOUND.bed[0]);bed.loop=true;bed.connect(bedG);bed.start()}bedG.gain.setTargetAtTime(v*.42,ctx.currentTime,.35)};
  // ---- music ----
  // notes are semitones above D; chords and tunes are written out by bar
  const HZ=(b,s)=>Math.pow(2,s/12)*b,CH={Dm:[0,3,7],Bb:[-4,0,3],F:[3,7,10],C:[-2,2,5],Gm:[5,8,12],A:[-5,-1,2]};
  const PLAN={bpm:78,bars:['Dm','Bb','F','C','Gm','Dm','Bb','A','Dm','Bb','F','C','Gm','Bb','C','Dm'],
    // [bar, beat, semitone, length in beats]
    tune:[[0,0,12,1.5],[0,1.5,14,.5],[0,2,15,2],[1,0,19,1.5],[1,1.5,17,.5],[1,2,15,2],[2,0,14,1],[2,1,15,1],[2,2,10,2],[3,0,14,3],[4,0,12,1.5],[4,1.5,14,.5],[4,2,17,2],[5,0,15,1],[5,1,14,1],[5,2,12,2],[6,0,10,1],[6,1,12,1],[6,2,15,1],[6,3,14,1],[7,0,11,3.5],[12,0,17,1.5],[12,1.5,15,.5],[12,2,14,2],[13,0,15,1.5],[13,1.5,14,.5],[13,2,12,2],[14,0,14,1],[14,1,12,1],[14,2,10,2],[15,0,12,3.5]]};
  const WAR={bpm:132,bars:['Dm','Dm','Bb','C','Dm','Dm','Gm','A','Bb','C','Dm','Dm','Gm','Bb','A','A'],
    tune:[[0,0,0,1.5],[0,1.5,7,2.5],[1,0,5,1],[1,1,3,1],[1,2,2,1],[1,3,3,1],[2,0,3,1.5],[2,1.5,8,2.5],[3,0,7,1],[3,1,5,1],[3,2,2,2],[4,0,0,1.5],[4,1.5,7,2.5],[5,0,10,1],[5,1,8,1],[5,2,7,2],[6,0,8,1.5],[6,1.5,5,1.5],[6,3,3,1],[7,0,2,3.5],[8,0,8,3],[8,3,10,1],[9,0,10,2],[9,2,7,2],[10,0,12,3.5],[11,0,7,2],[11,2,3,2],[12,0,5,2],[12,2,8,2],[13,0,7,1],[13,1,5,1],[13,2,3,2],[14,0,2,3.5],[15,0,-1,2],[15,2,2,2]]};
  let song=null,out=null,lay=null,step=0,next=0,heat=0;
  const inst=(k,i,base,semi,t,g,o={})=>{if(SOUND[k])shot(SOUND[k][i%SOUND[k].length],t,g*(.93+Math.random()*.14),HZ(base,semi)*(o.det||1),o.pan||0,o.out||out,null,o.dur)};
  const pad=(ch,t,d,g,oct)=>{const f=ctx.createBiquadFilter(),v=ctx.createGain();f.type='lowpass';f.frequency.setValueAtTime(420,t);f.frequency.linearRampToValueAtTime(900,t+d*.5);f.frequency.linearRampToValueAtTime(420,t+d);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+d*.35);v.gain.setValueAtTime(g,t+d*.75);v.gain.linearRampToValueAtTime(0,t+d*1.25);f.connect(v).connect(out);
    for(const s of CH[ch])for(const q of[-5,6]){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=HZ(146.83*oct,s);o.detune.value=q;o.connect(f);o.start(t);o.stop(t+d*1.3)}};
  function bar16(S,s,t){const n16=60/S.bpm/4,b=(s/16|0)%S.bars.length,i=s%16,ch=CH[S.bars[b]],beat=i/4;
    for(const n of S.tune)if(n[0]==b&&n[1]*4==i){const d=n[3]*n16*4*.94;if(S==PLAN)inst('flute',0,1,n[2]-12+(n[2]<8?12:0),t,.2,{dur:d,pan:.12});else{inst('horn',0,1,n[2],t,.23,{dur:d,pan:-.1,out:lay.horn});inst('horn',0,.5,n[2],t,.17,{dur:d,pan:.15,out:lay.horn})}}
    if(S==PLAN){if(i==0){pad(S.bars[b],t,n16*16,.055,1);inst('lute',0,.5,ch[0],t,.34,{pan:-.15});if(b%2==0)inst('taiko',0,1,-3,t,.2)}
      const arp=[0,-1,1,-1,2,-1,3,-1,1,-1,2,-1,3,-1,2,-1][i];if(arp>=0&&i)inst('lute',arp>1?1:0,arp>1?.5:1,arp==3?ch[0]+12:ch[arp],t+Math.random()*.008,.19+(i%4?0:.05),{pan:.3-.15*arp});if(i==12&&b%4==3)inst('tom',1,1,-2,t,.12)}
    else{const acc=[1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0][i],r=ch[0];
      if(i%2==0||acc)inst('stab',0,1,[r,ch[2],r,ch[1],r+12,ch[2],r,ch[1]][i>>1],t,acc?.3:.15,{pan:-.28,out:lay.str});if(acc)inst('stab',0,1,ch[1]+12,t,.12,{pan:.32,out:lay.str});
      if([1,0,0,1,0,0,1,0,1,0,0,0,1,0,1,0][i])inst('bass',0,1,r>4?r-12:r,t,.36,{out:lay.bass});
      const k=b%4==3?[1,0,0,1,0,0,1,0,1,0,1,1,1,1,1,1]:[1,0,0,1,0,0,1,0,1,0,0,0,1,0,0,0];if(k[i])inst('taiko',i,1,i==0?0:2,t,i==0?.62:.4+(b%4==3&&i>9?(i-9)*.03:0),{out:lay.drum});
      if([0,0,1,0,1,0,0,1,0,0,1,0,0,1,0,1][i])inst('tom',i,1,i%3*2,t,.2,{pan:.25,out:lay.tom});if(i%4==2||i==15)inst('rim',i,1,0,t,.12,{pan:-.3,out:lay.tom});inst('shake',i,1,0,t,i%4==0?.1:i%2?.035:.06,{pan:.4,out:lay.hat});
      if(b%8==7&&i==0)inst('swell',0,1,0,t+n16*16-2.15,.16,{out:lay.hat})}}
  // name: 'plan', 'war' or null; fades the old song out
  A.music=(name,delay=0,fade=.9)=>{const S=name=='plan'?PLAN:name=='war'?WAR:null;if(S==song)return;const t=ctx.currentTime;if(out){out.gain.cancelScheduledValues(t);out.gain.setValueAtTime(out.gain.value,t);out.gain.linearRampToValueAtTime(0,t+fade);const o=out;if(ctx.resume&&typeof setTimeout!='undefined')setTimeout(()=>o.disconnect(),fade*1000+3000)}song=S;out=null;if(!S)return;
    out=G(0,dull);out.gain.setValueAtTime(0,t+delay);out.gain.linearRampToValueAtTime(1,t+delay+(S==WAR?.05:2.5));lay={};for(const k of['str','bass','drum','tom','hat','horn'])lay[k]=G(k=='str'||k=='bass'||k=='drum'?1:0,out);step=0;next=t+delay+.06;heat=0};
  // call often: writes the next notes a little ahead of time. h = how fierce the battle is, 0 to 1
  A.tick=(h=0,ahead=.25)=>{if(!song||SOUND.ready<SOUND.total)return;const t=ctx.currentTime;heat+=(h-heat)*.03;if(song==WAR&&lay){const L=(k,a,b)=>lay[k].gain.setTargetAtTime(Math.max(0,Math.min(1,(heat-a)/(b-a))),t,.4);L('tom',.05,.3);L('hat',.1,.4);L('horn',.12,.35)}
    if(next<t-.3)next=t+.05;while(next<t+ahead){bar16(song,step++,next);next+=60/song.bpm/4}};
  A.pause=p=>dull.frequency.setTargetAtTime(p?420:18000,ctx.currentTime,.12);
  A.vol=(m,s)=>{const t=ctx.currentTime;musicVol.gain.setTargetAtTime(m*m*2.1,t,.05);musHall.gain.setTargetAtTime(m*m*.75,t,.05);sfx.gain.setTargetAtTime(s*s*1.3,t,.05);sfxHall.gain.setTargetAtTime(.2,t,.05)};
  // short tunes for the start and end of a battle
  A.sting=k=>{const t=ctx.currentTime+.02,o=G(1,dull),N=k=='win'?[[0,0,.16],[0,.17,.16],[0,.34,.16],[7,.5,.45],[5,.95,.2],[7,1.15,.2],[12,1.35,1.9]]:k=='lose'?[[7,0,.5],[5,.55,.5],[3,1.1,.5],[2,1.65,.5],[0,2.2,1.7]]:[[0,0,.3],[7,.32,.9]];
    const third=k=='win'?{0:-5,7:4,5:2,12:7}:{0:-5,7:3,5:2,3:0,2:-1};for(const[s,at,d]of N){inst('horn',0,1,s,t+at,.34,{dur:d,out:o,pan:-.15});inst('horn',0,k=='go'?.5:1,k=='go'?s:(third[s]??s-5),t+at,.22,{dur:d,out:o,pan:.2});if(k!='lose')inst('taiko',0,1,0,t+at,at>1.3||at==0?.6:.3,{out:o})}
    if(k=='win')for(const s of[-12,0,4,7])inst('horn',0,.5,s+12,t+1.35,.13,{dur:1.9,out:o});if(k=='lose')inst('taiko',0,1,-5,t+2.2,.5,{out:o})};
  return A}
