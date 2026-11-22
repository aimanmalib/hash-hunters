import sys, time
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]; URL = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8731/'
errs = []
with sync_playwright() as p:
    b = p.webkit.launch()
    pg = b.new_context(**p.devices['iPhone 13']).new_page()
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    import os
    if os.environ.get('OFFLINE'): pg.route('**/*{publicnode,drpc,1rpc}*/**', lambda r: r.abort()); pg.route(lambda u: any(h in u for h in ['publicnode','drpc.org','1rpc.io']), lambda r: r.abort())
    pg.goto(URL); pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{OUT}/1-title.png', full_page=True)
    sw = pg.evaluate('document.documentElement.scrollWidth')
    pg.click('#btn-start'); pg.wait_for_selector('#battle:not([hidden])', timeout=60000)
    pg.wait_for_timeout(800); pg.screenshot(path=f'{OUT}/2-battle.png', full_page=True)
    t0 = time.time(); floors = set(); shots = 0
    while time.time() - t0 < 150:
        st = pg.evaluate('G.state')
        if st == 'battle':
            floors.add(pg.evaluate('G.floor'))
            low = pg.evaluate('G.p.hp/G.p.maxHp') < 0.35
            for c in (['potion','hodl'] if low else []) + ['51', 'strike', 'attack']:
                btn = pg.query_selector(f'button[data-cmd="{c}"]:not([disabled])')
                if btn: btn.click(); break
            pg.wait_for_timeout(900)
            if shots == 0 and pg.evaluate('G.floor') >= 2: pg.screenshot(path=f'{OUT}/3-battle2.png'); shots = 1
        elif st == 'perk':
            pg.screenshot(path=f'{OUT}/4-perk.png'); pg.click('#perks .perk', timeout=5000); pg.wait_for_timeout(300)
        elif st == 'over':
            pg.screenshot(path=f'{OUT}/5-over.png', full_page=True); break
        else:
            pg.wait_for_timeout(1000)
    print('state', pg.evaluate('G.state'), 'floors', sorted(floors), 'scrollW', sw, 'online', pg.evaluate('Chain.online'))
    pg.click('#btn-lang') if pg.evaluate('G.state') in ('title',) else None
    b.close()
print('ERRORS:', errs)
