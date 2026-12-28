"""Renders the music and sounds to WAV without speakers, to check loudness and clipping. Needs playwright.
Usage: python tests/audio.py OUT_DIR"""
import asyncio,base64,pathlib,sys,wave
from playwright.async_api import async_playwright
R=pathlib.Path(__file__).parent.parent;O=pathlib.Path(sys.argv[1]);js=''.join((R/'src'/f).read_text() for f in('sim.js','audio.js'))
PAGE=js+'''
SOUND.all();
window.render=async(sec,kind)=>{const c=new OfflineAudioContext(2,sec*SR,SR),A=makeAudio(c);A.vol(.7,.8);let sim=null,heat=0,rate=0,over=false;
 if(kind=='plan')A.music('plan');if(kind=='win'||kind=='lose')A.sting(kind);
 if(kind=='war'||kind=='battle'){A.music('war',.55);A.sting('go')}
 if(kind=='battle'){const q=[140,70,50,20,3,20,4,10,3,4,1];sim=new Sim([...arrange(q),...arrange(q,'wedge').map(u=>({...u,team:1,x:W-u.x,y:H-u.y}))],new Uint8Array(W*H),5)}
 if(kind=='sheet'){let t=.1;for(const k of['clash','thud','slam','sweep','bow','arrow','needle','ring','cannon','boom','charge','fall','bigfall','put','wipe','click','order','no','coin','buy','crown']){A.play(k,{at:t});A.play(k,{at:t+.5});t+=k=='boom'||k=='crown'||k=='bigfall'?2:1.1}}
 const pan=x=>Math.max(-.8,Math.min(.8,(x/W-.5)*1.6));
 for(let i=1;i<sec*20;i++)c.suspend(i/20).then(()=>{if(sim&&i>16&&!over){for(let z=0;z<(i%2?2:1);z++)sim.step();const h={};rate+=sim.ev.length;for(const e of sim.ev){const k=e.e=='hit'?(e.t==1?'thud':e.t==8?'slam':'clash'):{shoot:e.t==6?'ring':'bow',arc:'sweep',ring:'slam',boom:'boom',crash:'charge',land:'arrow',snap:'needle',thump:'cannon',die:e.r>1.1?'bigfall':'fall'}[e.e],q=h[k]||(h[k]={n:0,x:0});q.n++;q.x+=e.x}sim.ev.length=0;
    for(const k in h)A.play(k,{n:h[k].n,pan:pan(h[k].x/h[k].n),vol:.8});const n=sim.cnt[0]+sim.cnt[1];rate*=.92;heat+=(Math.min(1,rate*1.6/(6+n*.16))-heat)*.075;A.bed(heat*Math.min(1,.35+n/1600));if(sim.over>=0){over=true;A.music(null,0,.7);A.sting('win');A.bed(0)}}
   A.tick(kind=='war'?Math.min(1,i/200):heat);c.resume()});
 const b=await c.startRendering(),n=b.length,o=new Int16Array(n*2);let peak=0;for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++){peak=Math.max(peak,Math.abs(d[i]));o[i*2+ch]=Math.max(-1,Math.min(1,d[i]))*32767}}
 const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return{peak,data:btoa(s)}}'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();pg=await b.new_page();pg.on('pageerror',lambda e:print('ERR',e));await pg.set_content('<p>');await pg.add_script_tag(content=PAGE)
    for k,s in(('plan',42),('war',32),('battle',44),('win',4),('lose',5),('sheet',27)):
      r=await pg.evaluate('([s,k])=>render(s,k)',[s,k]);w=wave.open(str(O/f'{k}.wav'),'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(44100);w.writeframes(base64.b64decode(r['data']));w.close();print(k,'peak',round(r['peak'],2),'OVER' if r['peak']>1 else 'ok')
    await b.close()
asyncio.run(main())
