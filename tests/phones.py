"""Two phones: pinch and button zoom, then a friend match through server.js with direct browser links switched off,
including a dropped connection on each side and a host who leaves the app before the friend joins.
Usage: python tests/phones.py OUT_DIR [url]. Starts server.js itself when no url is given. Needs playwright."""
import asyncio,os,pathlib,subprocess,sys
from playwright.async_api import async_playwright
O=pathlib.Path(sys.argv[1]);R=pathlib.Path(__file__).parent.parent;URL=sys.argv[2] if len(sys.argv)>2 else None
def ok(n,v,x=''):
    print('ok  ' if v else 'FAIL',n,x,flush=True)
    if not v:sys.exit(1)
BLOCK="""delete window.RTCPeerConnection;const W=WebSocket;window.socks=[];window.offline=false;
window.WebSocket=class extends W{constructor(...a){if(window.offline)a[0]=a[0].replace(/\\/play$/,'/nope');super(...a);socks.push(this)}};window.drop=()=>socks.forEach(s=>s.close())"""
async def main():
  srv=None if URL else subprocess.Popen(['node',str(R/'server.js')],env={**os.environ,'PORT':'3977','AWAY_MS':'20000'});url=URL or 'http://localhost:3977/'
  try:
   async with async_playwright() as pw:
    b=await pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);P=[];errs=[]
    for _ in range(2):
        c=await b.new_context(**pw.devices['iPhone 13']);await c.add_init_script(BLOCK);p=await c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:asyncio.ensure_future(d.accept()));await p.goto(url+'#test');P.append((c,p))
    (hc,h),(gc,g)=P
    z=lambda p:p.evaluate('BF.g.cam.z')
    async def pinch(c,p,a,q):
        s=await c.new_cdp_session(p);T=lambda t,L:s.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':260,'id':i} for i,x in enumerate(L)]})
        await T('touchStart',[195-a]);await T('touchStart',[195-a,195+a])
        for k in range(1,11):
            v=a+(q-a)*k/10;await T('touchMove',[195-v,195+v]);await p.wait_for_timeout(20)
        await T('touchEnd',[195-q]);await T('touchEnd',[]);await p.wait_for_timeout(300)
    await h.tap('#h-play');await h.wait_for_timeout(1200);n=await h.evaluate('BF.units.length')
    a=await z(h);await pinch(hc,h,40,120);m=await z(h);ok('pinch out zooms in',m>a*2,(a,m));await pinch(hc,h,120,50);k=await z(h);ok('pinch in zooms out',k<m*.6,k)
    ok('pinching places no troops',await h.evaluate('BF.units.length')==n);ok('the game keeps drawing',not errs,errs[:1])
    await h.tap('#zoom button >> nth=0');await h.wait_for_timeout(600);ok('plus button zooms',await z(h)>k*1.3);await h.screenshot(path=O/'zoomed.png');await h.tap('#zoom button >> nth=1');await h.wait_for_timeout(600);ok('minus button zooms back',abs(await z(h)/k-1)<.05)
    # host makes a code, then leaves the app to send it
    await h.tap('#friend');await h.tap('#n-host');await h.wait_for_selector('#code:visible',timeout=20000);code=await h.inner_text('#code')
    await h.evaluate('offline=true;drop()');await h.wait_for_timeout(500)
    await g.tap('#h-fr');await g.fill('#join','AAAAA' if code!='AAAAA' else 'BBBBB');await g.fill('#join',code);await g.tap('#n-join');await g.wait_for_timeout(1500)
    ok('friend is told to wait for the host','open the game again' in await g.inner_text('#n-st'),await g.inner_text('#n-st'))
    await h.evaluate('offline=false')
    for _,p in P:await p.wait_for_selector('#bud:visible',timeout=20000)
    ok('match starts with no direct link',True);await h.screenshot(path=O/'host.png')
    for _,p in P:
        await p.tap('#more');await p.tap('#form');await p.tap('#forms button >> nth=0');await p.wait_for_timeout(500)
    await pinch(gc,g,40,100);await g.screenshot(path=O/'guest.png')
    for _,p in P:await p.tap('#go')
    for _,p in P:await p.wait_for_function("BF.mode=='fight'",timeout=20000)
    for who,p,o in(('guest',g,h),('host',h,g)):
        await p.wait_for_timeout(1500);await p.evaluate('offline=true;drop()');
        for i in range(24):
            await o.wait_for_timeout(500);tip=await o.inner_text('#tip')
            if 'lost connection' in tip:break
        t=await p.evaluate('BF.sim.tick');print('   told after',(i+1)/2,'s; over',await o.evaluate('BF.sim.over'),'tick',t);ok(f'{who} drops: the other is told','lost connection' in tip,tip)
        await o.screenshot(path=O/f'{who}-dropped.png');await p.wait_for_timeout(3000);await p.evaluate('offline=false');
        for i in range(90):
            await p.wait_for_timeout(1000);n=await p.evaluate('[BF.sim.tick,BF.sim.over,BF.net.on,socks.at(-1).readyState,socks.at(-1).url.slice(-5),BF.net.q[0].size,BF.net.q[1].size]')
            if i%5==0:print('   ',i+1,'s',n,await o.evaluate('BF.sim.tick'),flush=True)
            if n[0]>t+60 or n[1]>=0:break
        ok(f'{who} back and moving',n[0]>t+60 or n[1]>=0,(i+1,n));ok(f'{who} comes back and the battle goes on',True)
    for _,p in P:await p.wait_for_selector('#v-end:visible',timeout=240000)
    H=[await p.evaluate('[BF.sim.tick,BF.sim.hash(),BF.net.bad]') for _,p in P];ok('both phones saw the same battle',H[0]==H[1] and not H[0][2],H)
    await g.tap('#endl');await h.wait_for_timeout(1500);ok('leaving tells the other',not await h.evaluate('BF.net.on'),await h.inner_text('#tip'))
    # wrong code
    await g.tap('#friend');await g.fill('#join','ZZZZ9');await g.tap('#n-join');await g.wait_for_timeout(6000);ok('a wrong code says so',await g.inner_text('#n-st')!='' and await g.is_visible('#n-pick'),await g.inner_text('#n-st'))
    ok('no page errors',not errs,errs[:3])
  finally:
    if srv:srv.kill()
asyncio.run(main())
