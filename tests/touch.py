"""Phone controls with real touch events: dragging your side places troops, dragging elsewhere moves the map, nothing pops up over the field.
Usage: python tests/touch.py OUT_DIR [url]."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
O=pathlib.Path(sys.argv[1]);O.mkdir(exist_ok=True,parents=True);URL=sys.argv[2] if len(sys.argv)>2 else (pathlib.Path(__file__).parent.parent/'index.html').as_uri()
bad=0
def ok(n,v,x=''):
    global bad;print('ok  ' if v else 'FAIL',n,x,flush=True);bad|=not v
async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);errs=[]
    for name,vw,vh in(('tall',361,617),('wide',740,340)):
        c=await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,has_touch=True,is_mobile=True);p=await c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));await p.goto(URL+'#test')
        cd=await c.new_cdp_session(p);T=lambda t,L:cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y} for x,y in L]})
        async def drag(a,q,hold=0):
            await T('touchStart',[a]);await p.wait_for_timeout(hold)
            for k in range(1,9):await T('touchMove',[(a[0]+(q[0]-a[0])*k/8,a[1]+(q[1]-a[1])*k/8)]);await p.wait_for_timeout(16)
            await T('touchEnd',[]);await p.wait_for_timeout(150)
        cam=lambda:p.evaluate('[BF.g.cam.x,BF.g.cam.y,BF.g.cam.z]');n=lambda:p.evaluate('BF.units.length');at=lambda x,y:p.evaluate(f'BF.g.screen({x},{y})')
        print(name);await p.tap('#h-play');await p.wait_for_timeout(1500);await p.screenshot(path=O/f'{name}-plan.png')
        box=await p.locator('#dock').bounding_box();ok('menu leaves most of the screen free',box['height']<vh*.36,box['height'])
        await p.tap('.troop >> nth=0');await p.wait_for_timeout(700);ok('picking a shape opens no card',not await p.is_visible('#hover'))
        a=await cam();k=await n();s=await at(80,38);await drag(s,(s[0]+50,s[1]));ok('dragging your side places troops',await n()>k and await cam()==a,(k,await n()))
        k=await n();s=await at(80,60);await drag(s,(s[0]-70,s[1]+20));d=await cam();ok('dragging elsewhere moves the map',d!=a and await n()==k)
        await p.tap('[data-tool=hand]');s=await at(d[0],38);await drag(s,(s[0]+60,s[1]));ok('Move map moves the map on your side',await cam()!=d and await n()==k)
        t=await p.locator('.troop >> nth=2').bounding_box();await T('touchStart',[(t['x']+20,t['y']+20)]);await p.wait_for_timeout(600);ok('holding a shape shows its card',await p.is_visible('#hover'));await p.screenshot(path=O/f'{name}-card.png');await T('touchEnd',[]);await p.wait_for_timeout(200);ok('and letting go hides it',not await p.is_visible('#hover'))
        ok('page did not scroll or select',await p.evaluate("scrollY==0&&(visualViewport.scale==1)&&!String(getSelection())"))
        await p.tap('#more');await p.wait_for_timeout(200);await p.screenshot(path=O/f'{name}-more.png');await p.tap('#all');await p.wait_for_timeout(200);ok('More closes after a pick',not await p.is_visible('#form'));await p.screenshot(path=O/f'{name}-orders.png')
        await p.tap('#go');await p.wait_for_timeout(1500);a=await cam();await drag((vw/2,vh*.4),(vw/2-60,vh*.4));ok('in battle a drag moves the view',await cam()!=a)
        await p.evaluate("$=q=>document.querySelector(q)");d=await cam();await drag((8,60),(vw-60,vh*.6),420);ok('in battle hold and drag selects',await cam()==d and not await p.evaluate("$('#fgo').disabled"));await p.screenshot(path=O/f'{name}-fight.png')
        await c.close()
    c=await b.new_context(viewport={'width':1280,'height':720});p=await c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));await p.goto(URL+'#test');await p.click('#h-play');await p.wait_for_timeout(1200)
    await p.click('.troop >> nth=2');await p.wait_for_timeout(900);ok('desktop: clicking a shape opens no card',not await p.is_visible('#hover'));await p.hover('.troop >> nth=3');await p.wait_for_timeout(700);ok('desktop: resting on one does',await p.is_visible('#hover'))
    await p.click('#form');await p.click('#forms button >> nth=0');await p.evaluate("BF.units.forEach(u=>{if(u.team==0)u.t=2})");await p.mouse.move(600,300);await p.click('[data-tool=erase]');await p.wait_for_timeout(300);ok('shooter warning is small and in the corner',(await p.locator('#slow').bounding_box())['x']<30);await p.screenshot(path=O/'desk.png')
    ok('no page errors',not errs,errs[:3])
  sys.exit(bad)
asyncio.run(main())
