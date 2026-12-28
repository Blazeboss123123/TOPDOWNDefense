"""Opens the game with speakers running at different rates and checks sound really comes out after one click.
Usage: python tests/soundstart.py [url]   (default: the built index.html). Needs playwright."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else (pathlib.Path(__file__).parent.parent/'index.html').as_uri()
HOOK='''(()=>{const N=window.AudioContext;let last=null;
window.AudioContext=class extends N{constructor(){super({sampleRate:RATE});this.tap=this.createAnalyser();last=this}};
const oc=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...r){if(d===this.context.destination&&this.context.tap)oc.call(this,this.context.tap);return oc.call(this,d,...r)};
window.peak=()=>{if(!last)return 0;const b=new Float32Array(2048);last.tap.getFloatTimeDomainData(b);return Math.max(...b.map(Math.abs))}})()'''
async def one(b,rate):
    c=await b.new_context(viewport={'width':1000,'height':600});p=await c.new_page();errs=[]
    p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:errs.append(m.text) if 'Sound could not start' in m.text else None)
    await p.add_init_script(HOOK.replace('RATE',str(rate)));await p.goto(URL);await p.wait_for_timeout(3000);await p.mouse.click(5,300);top=0
    for _ in range(50):
        await p.wait_for_timeout(200);top=max(top,await p.evaluate('peak()'))
    await c.close();ok=.02<top<1 and not errs;print(rate,'Hz: loudest',round(top,3),'ok' if ok else 'FAIL',*errs[:1],flush=True);return ok
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);r=await asyncio.gather(*[one(b,x) for x in(44100,48000,96000,16000)]);await b.close();sys.exit(not all(r))
asyncio.run(main())
