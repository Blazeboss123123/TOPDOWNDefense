"""Two browsers play a real friend match: host sets the budget top left, guest gets it, nobody can go over it.
Usage: python tests/budget.py OUT_DIR [url]. Needs playwright and internet (codes go through PeerJS)."""
import asyncio,pathlib,sys
from playwright.async_api import async_playwright
O=pathlib.Path(sys.argv[1]);URL=sys.argv[2] if len(sys.argv)>2 else (pathlib.Path(__file__).parent.parent/'index.html').as_uri()
def ok(n,v,x=''):
    print('ok  ' if v else 'FAIL',n,x,flush=True)
    if not v:sys.exit(1)
num=lambda s:int(''.join(c for c in s if c.isdigit()))
async def main():
  async with async_playwright() as pw:
    b=await pw.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);P=[];errs=[]
    for vp in((1280,720),(1280,720)):
        c=await b.new_context(viewport={'width':vp[0],'height':vp[1]});p=await c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:asyncio.ensure_future(d.accept()));await p.goto(URL);P.append(p)
    h,g=P;T=lambda p,q:p.inner_text(q)
    for p in P:await p.click('#h-fr')
    await h.click('#n-host');await h.wait_for_selector('#code:visible',timeout=30000);code=await T(h,'#code')
    await g.fill('#join',code);await g.click('#n-join')
    for p in P:await p.wait_for_selector('#bud:visible',timeout=40000)
    ok('both see the 1,500 cap',num(await T(h,'#budl'))==1500==num(await T(g,'#budl')))
    ok('only the host can change it',await h.is_visible('#budh') and not await g.is_visible('#budh'))
    async def form(p):
        await p.click('#form');await p.click('#forms button >> nth=0');await p.wait_for_timeout(500)
    for p in P:await form(p)
    for p in P:ok('army fits the cap',not await p.evaluate("document.querySelector('#bud').classList.contains('bad')"),await T(p,'#budl'))
    await h.mouse.move(640,330);await h.screenshot(path=O/'host.png');await g.screenshot(path=O/'guest.png')
    await g.click('#go');await h.wait_for_timeout(800)
    ok('big text tells the host the friend is ready',await T(h,'#big')=='Friend is ready!' and not await T(g,'#big'));await h.screenshot(path=O/'ready.png');await h.wait_for_timeout(3500);ok('and it goes away',not await T(h,'#big'))
    await h.fill('#budi','900');await h.press('#budi','Enter');await g.wait_for_timeout(1200)
    ok('guest gets the new cap','of 900' in await T(g,'#budo'),await T(g,'#budo'));ok('guest is told they are over','over' in await T(g,'#budl'),await T(g,'#budl'));ok('guest is no longer ready','Ready' in await T(g,'#go'))
    await g.screenshot(path=O/'over.png');await g.click('#go');await g.wait_for_timeout(400);ok('cannot ready up while over','Waiting' not in await T(g,'#go'),await T(g,'#tip'))
    await h.click('#budp');await g.wait_for_timeout(700);ok('plus adds 100','1,000' in await T(g,'#budo'))
    for v,x in(('99999',5000),('5',200),('1500',1500)):
        await h.fill('#budi',v);await h.press('#budi','Enter');await g.wait_for_timeout(500);ok(f'typing {v} gives {x}',num((await T(g,'#budo')).split('set')[0])==x)
    for p in P:await p.click('#clear')
    # paint until the money is gone
    await h.fill('#budi','200');await h.press('#budi','Enter');await g.wait_for_timeout(600)
    await g.click('.troop >> nth=0')
    for _ in range(3):
        await g.mouse.move(250,420);await g.mouse.down()
        for y in range(250,480,14):await g.mouse.move(250 if y//14%2 else 1000,y,steps=12)
        await g.mouse.up()
    ok('painting stops exactly at the cap',await T(g,'#budl')=='0 left',await T(g,'#budl'));await h.fill('#budi','1500');await h.press('#budi','Enter');await g.wait_for_timeout(600)
    await h.fill('#budi','600');await h.press('#budi','Enter');await g.wait_for_timeout(600)
    # both players crown a circle with the budget already full
    for p in P:
        await p.click('#clear');await p.click('.troop >> nth=0');await p.wait_for_timeout(200)
        for _ in range(3):
            await p.mouse.move(150,420);await p.mouse.down()
            for y in range(240,490,12):await p.mouse.move(150 if y//12%2 else 1130,y,steps=12)
            await p.mouse.up()
            if num(await T(p,'#budl'))==0:break
        full=num(await T(p,'#budl'));await p.wait_for_timeout(500);await p.mouse.dblclick(640,330);await p.wait_for_timeout(300);t=await T(p,'#tip')
        ok('double-click crowns a King',t.startswith('King crowned') and full==0 and 'made way' in t and num(await T(p,'#budl'))<40 and not await p.evaluate("document.querySelector('#bud').classList.contains('bad')"),f'{full} left before, '+t)
        await p.screenshot(path=O/('king-host.png' if p==h else 'king-guest.png'))
    for p in P:await p.click('#go')
    for p in P:await p.wait_for_selector('#score:visible',timeout=10000)
    ok('battle starts and budget box hides',not await h.is_visible('#bud'))
    for p in P:await p.wait_for_selector('#v-end:visible',timeout=240000)
    a,c=await T(h,'#ends'),await T(g,'#ends');ok('same result on both sides',a.split(' after')[0].split(' : ')==c.split(' after')[0].split(' : ')[::-1],a+' | '+c)
    nums=lambda p,q:p.evaluate("q=>[...document.querySelectorAll(q+' .str:not(.hd)')].map(r=>[...r.children].map(c=>c.textContent))",q)
    A,B=await nums(h,'#endst'),await nums(g,'#endst');ok('stats match, mirrored',len(A)==5 and A==[[n,y,x] for n,x,y in B],A)
    ok('host waits for the guest to look',await h.is_disabled('#again'),await T(h,'#again'))
    await h.screenshot(path=O/'stats-host.png');await g.screenshot(path=O/'stats-guest.png');await g.click('#again');await h.wait_for_selector('#again:not(:disabled)',timeout=5000)
    ok('guest waits for the host',await g.is_disabled('#again') and await T(h,'#again')=='Next battle',await T(g,'#again'))
    ok('only the host can pick a new map',await h.is_enabled('#endm') and not await g.is_visible('#endm'));await h.screenshot(path=O/'both-seen.png');await h.click('#endm');await h.wait_for_selector('#v-rules:visible');await h.screenshot(path=O/'map.png');name=await T(h,'#r-maps .map >> nth=15');await h.click('#r-maps .map >> nth=15');await h.click('#r-ok');await g.wait_for_timeout(900)
    ok('new map reaches the guest',name in await T(g,'#tip'),await T(g,'#tip'));await g.screenshot(path=O/'newmap-guest.png')
    await g.wait_for_selector('#v-end',state='hidden',timeout=5000);ok('host moves both on',await g.is_visible('#bud') and await h.is_visible('#bud'))
    for p in P:
        await p.click('#lvl');await p.click('.hisr');C=await nums(p,'#hisd');ok('past battle shows the same stats',C==(A if p==h else B))
    await h.screenshot(path=O/'past.png')
    for p in P:await p.click('#v-his [data-close]')
    await h.fill('#budi','2000');await h.press('#budi','Enter');await g.wait_for_timeout(1000)
    ok('new cap next round reaches the guest','2,000' in await T(g,'#budo') and await g.is_visible('#bud'))
    # a second battle on a map with swamp and mountains stays in step too
    await h.fill('#budi','700');await h.press('#budi','Enter');await g.wait_for_timeout(600)
    for p in P:await form(p)
    for p in P:await p.click('#go')
    await h.wait_for_selector('#score:visible',timeout=10000);await h.wait_for_timeout(9000);await h.screenshot(path=O/'swamp-fight.png')
    for p in P:await p.wait_for_selector('#v-end:visible',timeout=280000)
    A,B=await nums(h,'#endst'),await nums(g,'#endst');ok('swamp and mountain battle ends the same on both sides',A==[[n,y,x] for n,x,y in B],A)
    ok('no page errors',not errs,errs[:2])
    await b.close()
asyncio.run(main())
