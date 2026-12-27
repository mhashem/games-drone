"""Phones (phone.js): the dock, the trays, the field, the top row, the shop, turning the phone. With real touches, at six sizes, two of them the owner's with the home bar."""

import __main__ as M
SIZES = [(390, 743, 34), (360, 640, 0), (430, 850, 34), (750, 312, 21), (667, 375, 0), (844, 390, 21)]
HELP = '''()=>{const G=T.G;
 // phF: a quiet stage: nobody shoots, orders or takes off by itself; one harmless soldier far away
 window.phF=(L,o={})=>{T.field(L);if(o.arms!==false)T.arms();T.bare();for(const k in G.guns)delete G.guns[k];if(o.m!==undefined)G.bd.now.m=o.m;G.hud();G.draw();return G};
 window.phPut=(k,x)=>{T.need(k);if(k==='her')G.scout(x);else G.pnTake(k,x);const o=k==='her'?G.s.her:G.pnF[k].o;o.x=o.tx=x;o.y=o.alt||12.9;o.vx=0;o.think=1e9;o.pin=1;return o};
 window.phXY=(x,y)=>{const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]};
 window.phTip=()=>{const e=document.getElementById('tip');return e.hidden?'':e.textContent};
 window.phSee=s=>{const e=document.querySelector(s);return !!e&&e.offsetWidth>0};
 window.phNow=()=>JSON.stringify([G.now,G.s.cam,G.s.base,G.s.charge,G.s.ens.map(e=>[e.kind,e.x,e.hp]),G.s.drones.map(d=>[d.b.getPosition().x,d.b.getPosition().y]),G.flyers().map(o=>[o.x,o.y,o.hp]),G.s.queue.length,G.tipT,phTip(),G.hints.map(h=>h.s),G.guArmed,G.s.auto])}'''


async def test(pg, page, E, ok):
    async def phone(w, h, ins=0, **k):
        q = await page(w, h, has_touch=True, is_mobile=True, **k); q.cdp = await q.context.new_cdp_session(q); await inset(q, ins); await q.evaluate(HELP); return q
    async def inset(q, ins, side=0):
        await q.cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'bottom': ins, 'bottomMax': ins, 'left': side, 'leftMax': side, 'right': side, 'rightMax': side}}); await q.evaluate("dispatchEvent(new Event('resize'))")
    async def turn(q, w, h, ins=0, side=0): await q.set_viewport_size({'width': w, 'height': h}); await inset(q, ins, side); await q.wait_for_timeout(120)
    async def press(q, x, y, ms, x2=None, y2=None):
        P = [{'x': x, 'y': y, 'id': 1}]; await q.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': P}); await q.wait_for_timeout(ms)
        if x2 is not None: await q.cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x2, 'y': y2, 'id': 1}]}); await q.wait_for_timeout(ms)
        await q.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

    for w, h, ins in SIZES:
        tall = h > w; at = f'{w}x{h}'; print(' ' + at)
        q = await phone(w, h, ins); F = q.evaluate; bad = []; share = []; sky = []; wide = []
        for L in (1, 6, 21, 31, 40):
            for what in ('', 'lead', 'fly'):
                await F('''([L,w])=>{const G=phF(L);if(w==='lead')phPut(L>20?'reaper':'her',30);if(w==='fly'){const d=G.launch(0);d.tx=30;d.ty=9;d.hp=1e9}T.run(4);G.hud();G.draw()}''', [L, what])
                bad += [[L, what, x] for x in await F(M.PHFIT)]
                r = await F('''()=>{const G=T.G,R=e=>e.getBoundingClientRect(),v=[...document.querySelectorAll('#top>*,#tabs button')].filter(e=>e.offsetWidth).map(R),d=[...document.querySelectorAll('#tabs button')].filter(e=>e.offsetWidth).map(R),q=G.scale,her=G.flyers()[0];
                  return {area:v.reduce((a,r)=>a+r.width*r.height,0)/innerWidth/innerHeight,dock:innerHeight-Math.min(...d.map(r=>r.top)),mid:d.filter(r=>r.right>innerWidth*.15&&r.left<innerWidth*.85).length,view:q.viewW,ground:innerHeight-q.band*q.s,
                    top:innerHeight-(q.band+(G.s.level>20?14.5:12.9)+1)*q.s-G.phTop,boom:phSee('#boom'),ld:phSee('#ldB'),text:document.getElementById('boom').textContent}}''')
                share.append(r['area']); wide.append(r['view']); sky.append(r['top'] / h)
                if (r['boom'], r['ld']) != (what != '', what == 'lead'): bad.append([L, what, 'context buttons', r])
                if what and r['text'] != ('فجّر' if what == 'fly' else 'يدوي'): bad.append([L, what, r['text']])
                if tall and r['dock'] > 100: bad.append([L, 'dock', r['dock']])
                if not tall and r['mid']: bad.append([L, 'middle'])
        ok('stages 1 to 40, idle, leading, flying: nothing cut off or on top of something else, no control over the ground or a soldier, on a low screen none over the lowest 6 m of the right half, buttons only when there is something to do', not bad, bad[:6])
        ok('the controls take little of the screen', max(share) <= (.16 if tall else .2), round(max(share), 3))
        ok('the field fills it: the highest aircraft is right under the top row on a low screen, 18 to 22 m wide on a tall one', min(sky) >= 0 and ((18 <= min(wide) and max(wide) <= 22 and max(sky) < .42) if tall else max(sky) < .08), [[round(min(l), 2), round(max(l), 2)] for l in (wide, sky)])

        # the start: the base is in the picture, the name shows, the top row has no name
        r = await F('''()=>{T.G.auto=T.G.wing=true;T.G.start(6);T.run(100);T.G.draw();const a=[document.getElementById('big').textContent,T.G.s.cam<3,phSee('#lv'),phSee('#sc'),phSee('#snd'),phSee('#map'),phSee('#pz')];return a}'''); ok('a stage starts with its name and the base in sight; name, score and sound are not in the top row', r == ['مرحلة 6\nالضيعة', True, False, False, False, True, True], r)

        # every drone, from its tray
        await F('()=>{phF(40)}'); out = []
        for i in range(8):
            await F('()=>{phF(40)}'); s0 = await F('JSON.stringify(T.G.scale)'); await q.tap('[data-tab=air]'); await q.wait_for_timeout(190); o1 = await F('[T.G.phOn,JSON.stringify(T.G.scale),phSee("[data-g=air] .card"),document.querySelector("[data-tab=air]").getAttribute("aria-expanded")]')
            if i == 0: out += await F(M.PHFIT)
            await q.tap(f'#row [data-i="{i}"]'); r = await F('[T.G.phOn,T.G.s.drones.find(d=>!d.lead)?.i,T.G.s.sel,T.G.s.act?.i,phSee("#row")]'); await F('T.G.hud()'); lab = await F('document.querySelector("[data-tab=air]").getAttribute("aria-label").includes(T.G.DR[T.G.s.sel].n)')
            if o1 != [True, s0, True, 'true'] or r != [False, i, i, i, False] or not lab: out.append([i, o1, r, lab])
        ok('each of the 8 drones: tray, card, it is launched and in hand, the tray is closed, the button shows it, the ground did not move', not out, out[:3])
        r = await F('''()=>{phF(40);T.G.launch(0);T.G.s.charge[0]=3;T.G.hud();return [document.querySelector('[data-tab=air] em').textContent,document.querySelector('[data-tab=air]').classList.contains('pic')]}'''); ok('its button has the picture and how many are ready', r == ['3', True], r)

        # every aircraft
        out = []
        for k in ('her', 'pnher2', 'pnreaper', 'pnreaper2', 'pntb2', 'pntb22'):
            await F("k=>{phF(40);T.fleet(k,k);T.G.hud()}", 'her' if 'her' in k else 'reaper' if 'reaper' in k else 'tb2')
            await q.tap('[data-tab=planes]'); await q.wait_for_timeout(190)
            out += await F(M.PHFIT)
            await q.tap('#' + k); r = await F("k=>{T.G.hud();const a=T.G.s.act,b=document.querySelector('[data-tab=planes]');return [a?.pn?'pn'+a.pn:a===T.G.s.her?'her':'',T.G.phOn,b.classList.contains('ring'),b.style.getPropertyValue('--p')]}", k)
            if r != [k, False, True, '100%']: out.append([k, r])
        await F("()=>{const a=T.G.s.act;a.hp=a.max*.3;T.G.hud()}"); r = await F("(b=>[b.style.getPropertyValue('--p'),b.classList.contains('low')])(document.querySelector('[data-tab=planes]'))"); ok('each of the 6 aircraft, in every pair of the same kind, can be taken from its tray; the button shows it with a ring of its health', not out and r[0] in ('30%', '29%', '31%') and r[1], [out[:3], r])
        r = await F("[...document.querySelectorAll('[data-g=planes] .card')].map(b=>b.dataset.fl)"); ok('the tray of the aircraft has the two places and nothing else', r == ['0', '1'], r)
        a = await F('T.G.s.auto'); await q.tap('#boom'); b = await F('[T.G.s.auto,document.getElementById("boom").textContent]'); await q.tap('#boom'); c = await F('T.G.s.auto'); ok('automatic and manual by one tap, and back', b == [not a, 'آلي' if not a else 'يدوي'] and c == a, [a, b, c])
        await F("()=>{phF(8);phPut('her',30);T.G.s.her.hp=5;T.G.hud()}"); await q.tap('#ldB'); a = await F('T.G.s.her.ld?.m'); await F('T.G.hud()'); t = await F("document.getElementById('ldB').textContent"); await q.tap('#ldB'); b = await F('T.G.s.her.ld'); ok('landing and calling it up again by one tap each', a in ('wait', 'in') and t == 'طلّعها' and not b, [a, t, b])

        # guns
        out = []
        for i in range(3):
            await F("()=>{phF(31);phPut('her',55);T.foe('tank',55,{sp:0,cd:1e9,hp:1e9});T.run(150);T.G.hud()}"); await q.tap('[data-tab=guns]'); await q.wait_for_timeout(190)
            if i == 0: out += await F(M.PHFIT)
            await q.tap(f'[data-gu="{i}"]'); await F('T.G.hud()'); r = await F("[T.G.guArmed,T.G.phOn,document.querySelector('[data-tab=guns]').classList.contains('aim')]"); p = await F('phXY(55,3)'); await q.touchscreen.tap(*p); n = await F('T.G.guShells().length')
            if r != [i, False, True] or n != 1: out.append([i, r, n])
        await q.tap('[data-tab=guns]'); await q.tap('[data-gu="2"]'); r = await F('T.G.guArmed'); ok('each of the 3 guns: card, then a tap on the field fires it; its card again puts it down', not out and r == -1, [out[:3], r])

        # the tray and the field
        await F("()=>{phF(6);window.phE=T.foe('rifle',30,{sp:0,cd:1e9});T.G.view(30);T.run(2);T.G.view(30);phE.seen=T.G.now+99;phE.x=T.G.s.cam+T.G.scale.viewW*.5;phE.y=9}"); await q.tap('[data-tab=air]'); p = await F('phXY(phE.x,phE.y+1)'); await q.touchscreen.tap(*p); r = await F('[T.G.phOn,T.G.s.drones.length,T.G.s.drones[0]?.lock?.e===phE]'); ok('a tap on a target with the tray open sends the drone at once, and closes the tray', r == [False, 1, True], r)
        await F('()=>{phF(6)}'); await q.tap('[data-tab=air]'); a = await F('T.G.phOn'); await q.tap('[data-tab=air]'); b = await F('T.G.phOn'); await q.tap('[data-tab=air]'); await q.tap('[data-tab=planes]'); c = await F('[T.G.phOn,T.G.bar]'); await q.tap('#map'); d = await F('[T.G.phOn,T.G.s.her?.tx>40]'); ok('the same button closes it, another one changes it, the mini map closes it and still sends the aircraft', [a, b, c, d] == [True, False, [True, 'planes'], [False, True]], [a, b, c, d])
        await F("()=>{phF(6);const d=T.G.launch(0);d.hp=1e9;d.tx=20;d.ty=8;T.run(90);T.G.hud()}"); x0 = await F('T.G.s.act.b.getPosition().x'); await q.tap('[data-tab=air]'); await press(q, w * .8, h * .4, 700); r = await F('[T.G.phOn,T.G.s.act.b.getPosition().x]'); ok('holding steers, also when that finger closed the tray', not r[0] and r[1] > x0 + 2, [x0, r])
        await q.tap('#boom'); await q.wait_for_timeout(80); r = await F('()=>{T.G.hud();return [T.G.s.act,T.G.s.drones.length,phSee("#boom")]}'); ok('blast by one tap, and the button goes', r == [None, 0, False], r)
        await F("()=>{phF(6);const d=T.G.launch(4);d.tx=20;d.ty=9;T.G.hud()}"); t = await F('''()=>{const b=document.getElementById('boom'),r=document.createRange();r.selectNodeContents(b);const c=getComputedStyle(b);return [b.textContent,r.getBoundingClientRect().width<=b.offsetWidth-4,c.backgroundImage!=='none']}'''); await q.tap('#boom'); r = await F('T.G.s.act?.ammo'); ok('the falcon: the button is orange, says rockets inside its circle and fires them first', t == ['صواريخ', True, True] and r == 0, [t, r])

        # pause
        await F("()=>{phF(6);T.G.phTray('air')}"); await q.tap('#pz'); r = await F("[T.G.s.state,T.G.phOn,document.getElementById('phL').textContent,document.getElementById('phN').textContent===String(T.G.s.score),phSee('#phS')]"); a = await q.inner_text('#phS'); await q.tap('#phS'); b = await q.inner_text('#phS'); await q.tap('#phS')
        fit = await F("[...document.querySelectorAll('#dlg button')].filter(e=>e.offsetWidth).every(e=>{e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.height>=44})"); await q.tap('#dgo'); s = await F('T.G.s.state')
        ok('the pause has the name of the stage, the difficulty, the score and the sound; all its buttons fit', r == ['pause', False, 'مرحلة 6: الضيعة · وسط', True, True] and [a, b] == ['الصوت شغّال', 'الصوت مطفي'] and fit and s == 'play', [r, a, b, fit, s])
        await q.tap('#pz'); await q.tap('#dstg'); await q.tap('#grid [data-l="7"]'); r = await F("[T.G.s.state,T.G.s.level,document.getElementById('phP').hidden]"); ok('the stage list from there', r[:2] == ['play', 7], r)

        # the shop
        await F("()=>{T.G.maxL=1;Object.assign(T.G.sh.own,T.G.shZero());phF(8,{m:500});const d=T.G.launch(0);d.tx=25;d.hp=1e9;T.foe('tank',50,{cd:1e9});phPut('her',40);T.run(30);T.G.hud()}"); hot = await F("document.getElementById('phG').classList.contains('hot')&&phSee('#phG u')")
        await q.tap('[data-tab=air]'); await q.tap('#phG'); a = await F('phNow()'); await q.wait_for_timeout(500); await F('T.run(120)'); b = await F('phNow()'); r = await F("[T.G.phOpen,T.G.s.state,T.G.phOn,phSee('#phO')]"); fit = await F(M.PHFIT)
        await q.tap('#phX'); c = await F('[T.G.s.state,T.G.phOpen]'); t0 = await F('T.G.now'); await q.wait_for_timeout(200); d = await F('T.G.now'); ok('the gold opens the shop: the game stands still, to the last number, and goes on from there', hot and a == b and r == [True, 'pause', False, True] and c == ['play', False] and d > t0 and not fit, [hot, a == b, r, c, fit[:3]])
        await F("()=>{const G=phF(40,{m:0,arms:false});G.base=50;G.hud()}"); out = []; await q.tap('#phG')
        goods = await F("['base','air','planes'].flatMap(p=>T.G.phGoods(p).map(q=>[p,q.key]))")
        for p, k in goods:
            for lv in range(6):
                r = await F("([p,k])=>{const g=T.G.phGoods(p).find(q=>q.key===k);return [g.q.price,g.q.act,g.q.lv]}", [p, k])
                if r[1] in ('full', 'fine') or k == 'fix' and lv > 1: break
                await F("([p,m])=>{T.G.bd.now.m=m;T.G.phShut();T.G.phEnter()}", [p, r[0]]); await q.tap(f'[data-part={p}]')
                if lv == 0: out += [[k, x] for x in await F(M.PHFIT)]
                await q.tap(f'[data-buy={k}]'); n = await F("([p,k])=>{const g=T.G.phGoods(p).find(q=>q.key===k).q;return [T.G.bd.now.m,g.lv,g.act,T.G.s.state,document.getElementById('phM').textContent]}", [p, k])
                if n[0] != 0 or n[3] != 'pause' or n[4] != '0' or (k != 'fix' and n[1] != r[2] + 1): out.append([k, r, n])
        await F('T.G.phShut()'); r = await F("[T.G.s.base,Object.values(T.G.sh.now.d),T.G.sh.now.a,['wall','gun','shop','dome',...Object.keys(T.G.AR)].map(k=>T.G.bd.now[k]),Object.keys(T.G.pnF).length]")
        ok(f'all {len(goods)} goods can be bought there up to the last level, for the price on them', len(goods) == 22 and not out and r == [100, [5] * 8, [3] * 3, [3] * 10, 0], [out[:3], r])
        await F("()=>{phF(6,{m:40});T.G.hud()}"); dot = await F("document.getElementById('phG').classList.contains('hot')"); await F("()=>{const t=document.getElementById('tip');T.G.hint('phX',9,0);T.run(3)}"); t0 = await F('[phTip(),T.G.hints.length]'); await q.tap('#phG'); await q.tap('[data-part=air]'); await q.tap('[data-buy=d0]'); r = await F("[T.G.bd.now.m,T.G.sh.now.d[0],document.getElementById('phSay').textContent]"); await q.tap('#phX'); t1 = await F('[phTip(),T.G.hints.length]')
        ok('not enough gold: no dot, nothing bought, the page says how much is missing, the tip of the fight is untouched', not dot and r == [40, 0, 'ناقصك 60 ذهب'] and t0 == t1 and t0[0] == 'phX', [dot, r, t0, t1])

        # turning the phone in the middle of it
        await F("()=>{phF(31,{m:300});const d=T.G.launch(1);d.tx=30;d.ty=9;d.hp=1e9;T.run(20);window.phD=d;T.G.hud()}"); await q.tap('[data-tab=air]')
        async def there(q): return await F("[T.G.s.act===phD,T.G.phOn,T.G.bar,phSee('[data-g=air] .card'),phSee('#boom')]")
        await turn(q, h, w, 21 if tall else 34); await q.wait_for_timeout(120); a = await there(q); bad = await F(M.PHFIT); await turn(q, w, h, ins); await q.wait_for_timeout(120); b = await there(q); bad += await F(M.PHFIT)
        ok('turned with a drone in hand and the tray open, both stay', a == b == [True, True, 'air', True, True] and not bad, [a, b, bad[:4]])
        await F("()=>{phF(31);phPut('her',50);T.G.hud()}"); await q.tap('[data-tab=guns]'); await q.tap('[data-gu="1"]'); await turn(q, h, w, 21); a = await F("[T.G.guArmed,T.G.s.act===T.G.s.her,T.G.s.state]"); await turn(q, 1000, 700); b = await F("[T.G.guArmed,T.G.s.act===T.G.s.her,document.getElementById('hud').className,phSee('#tabs'),phSee('#row .grp:not([hidden]) .card'),document.querySelectorAll('[data-tab]').length,phSee('#phG'),document.getElementById('bdGold').parentNode.id]"); await turn(q, w, h, ins); c = await F("[T.G.guArmed,T.G.s.act===T.G.s.her]"); bad = await F(M.PHFIT)
        ok('turned with a gun armed and an aircraft in hand, also over to a large window and back', a == [1, True, 'play'] and b == [1, True, '', True, True, 5, False, 'top'] and c == [1, True] and not bad, [a, b, c, bad[:4]])
        await q.tap('#phG'); await turn(q, h, w, 21); a = await F('T.G.phOpen'); bad = await F(M.PHFIT); await q.tap('#phX'); r = await F('T.G.s.state'); ok('turned in the shop', a and not bad and r == 'play', [a, bad[:4], r])
        if not tall:
            await turn(q, w, h, ins)
            r = await F("()=>{phF(40);phPut('her',30);T.G.hud();const x=s=>{const r=document.querySelector(s).getBoundingClientRect();return (r.left+r.right)/2/innerWidth};return ['[data-tab=air]','[data-tab=planes]','[data-tab=guns]','#boom','#ldB'].map(x)}"); ok('the three choices are at the left edge, over the base; mode and landing at the right one', max(r[:3]) < .15 and min(r[3:]) > .85, [round(x, 2) for x in r])
            await turn(q, w, h, ins, 47); await F("()=>{phF(40);phPut('her',30);T.G.hud()}"); r = await F("[...document.querySelectorAll('#top>*,#tabs button')].filter(e=>e.offsetWidth).filter(e=>{const r=e.getBoundingClientRect();return r.left<47||r.right>innerWidth-47}).map(e=>e.id||e.dataset.tab)"); await q.tap('[data-tab=air]'); await q.wait_for_timeout(190); bad = await F(M.PHFIT); ok('a notch at the side: everything stays clear of it', not r and not bad, [r, bad[:4]])
        await q.context.close()

    print(' Texts, keys, names')
    q = await phone(390, 743, 34); F = q.evaluate
    r = await F('''()=>{const G=T.G,l={};for(const L of [1,2,3,5,6,21]){G.maxL=1;G.auto=G.wing=true;G.bdLend=false;G.start(L);l[L]=[phTip(),...G.hints.map(h=>h.s)].join(' | ')}return l}''')
    ok('the first tips name the places of a phone, and no tab', 'كبوس عأي عدو' in r['1'] and '«طيارات»' in r['2'] and 'كبوس عليه فوق' in r['3'] and 'كبوس على الذهب فوق' in r['5'] and '«طيارات»' in r['6'] and 'كبوس على الذهب فوق' in r['21'] and not any('تبويب' in v or 'كرتو ووجّهو' in v for v in r.values()), r)
    r = await F('''()=>{phF(25);T.G.bd.now.wall=1;T.G.bdApply();T.G.bdHp=1;T.G.bdWallHit(5);return phTip()}'''); ok('also when the wall falls', 'الذهب فوق' in r and 'تبويب' not in r, r)
    await F("()=>{phF(31);phPut('reaper',30);T.G.hud()}"); r = await F("[...document.querySelectorAll('#top button,#tabs button')].filter(e=>e.offsetWidth).map(e=>e.getAttribute('aria-label')||e.textContent.trim())"); ok('every button has a name for a screen reader', len(r) == 7 and all(r) and any('ريبر' in x and 'صحة' in x for x in r), r)
    await q.keyboard.press('Tab'); r = await F("[document.activeElement.tagName,getComputedStyle(document.activeElement).outlineStyle]"); ok('the Tab key walks through the buttons, with a visible ring', r == ['BUTTON', 'solid'], r)
    await F("()=>{phF(8,{m:500});document.activeElement.blur()}"); await q.tap('#phG'); await q.keyboard.press('p'); r = await F('[T.G.phOpen,T.G.s.state]'); await q.tap('#phG'); await q.keyboard.press('Escape'); r += await F('[T.G.phOpen,T.G.s.state]'); ok('P and Escape close the shop and nothing else', r == [False, 'play'] * 2, r)
    r = await F('''()=>{phF(8,{m:500});T.G.phEnter();T.G.start(9);return [T.G.phOpen,T.G.s.state,phSee('#phO')]}'''); ok('another stage closes it', r == [False, 'play', False], r)
    r = await F('''()=>{phF(3);const n=T.G.phGoods('base').length;T.G.phEnter();document.querySelector('[data-part=base]').click();const t=document.getElementById('phL2').textContent;T.G.phShut();return [n,t.includes('المرحلة 5')]}'''); ok('before stage 5 the base section says when it opens', r == [0, True], r)
    # a card that another file adds to a group is in its tray, and the button shows it when it is the choice
    r = await F('''()=>{phF(6);const c=document.querySelector('[data-g=air]');c.insertAdjacentHTML('afterbegin','<button class="card" id="phZ" aria-label="ز" style="--c:#fff"><canvas width="184" height="92"></canvas><em></em><span class="nm">ذكي</span><i></i></button>');c.querySelectorAll('.on').forEach(e=>e.classList.remove('on'));T.G.s.sel;T.G.phTray('air');const r=document.getElementById('phZ').getBoundingClientRect();return [r.width>60,r.left>=0&&r.right<=innerWidth]}'''); ok('one more card at the front of the drones finds its place', r == [True, True], r)
    await q.context.close()
    q = await phone(390, 743, 34, reduced_motion='reduce'); r = await q.evaluate("()=>{phF(8);T.G.phTray('air');return getComputedStyle(document.getElementById('row')).animationName}"); ok('no animation when the device asks for less motion', r == 'none', r); await q.context.close()
    print(' The camera of a small field, texts beside the buttons, tips in parts')
    for w, h, ins in ((390, 743, 34), (750, 312, 21)):
        q = await phone(w, h, ins); F = q.evaluate; at = f'{w}x{h}: '
        # two soldiers in sight; the player taps the far one, then the near one walks on towards the base
        far = "()=>{phF(6);T.G.auto=false;window.phA=T.foe('rifle',50,{sp:0,cd:1e9,hp:1e9});window.phB=T.foe('rifle',54,{sp:0,cd:1e9,hp:1e9});T.G.look();for(const e of [phA,phB])e.seen=e.met=1e9;T.G.view(52);T.run(2)}"
        await F(far); await q.touchscreen.tap(*await F('phXY(54,1)')); a = await F("()=>{const c=T.G.s.cam;T.run(60);return [T.G.s.drones[0]?.lock?.e===phB,Math.abs(T.G.s.cam-c)<.05]}")
        r = await F("()=>{phA.x=T.G.s.cam+1;T.run(90);const x=phXY(phA.x,1)[0];return [x>innerWidth*.3&&x<innerWidth*.7,document.elementFromPoint(x,phXY(phA.x,1)[1]).id]}"); ok(at + 'after a tap the view stands still, but moves on when the closest enemy walks out of it or behind the buttons', a == [True, True] and r == [True, 'cv'], [a, r])
        await F(far); await q.touchscreen.tap(*await F('phXY(54,1)')); r = await F("()=>{phA.x=phB.x=T.G.s.cam-20;T.run(90);const x=phXY(phA.x,1)[0];return x>0&&x<innerWidth}"); ok(at + 'also when nobody is left in it', r, r)
        await F(far); await press(q, w * .3, h * .3, 60, w * .8, h * .3); r = await F("()=>{T.G.view(80);const c=T.G.s.cam;T.run(120);return Math.abs(T.G.s.cam-c)<.05}"); ok(at + 'a view the player moved there stays', r, r)
        out = []
        for dy in (-20, -6, -1, 1, 6, 12):
            for part in (.3, .5, .9):
                await F("k=>{phF(6);T.G.auto=false;window.phA=T.foe('rifle',40,{sp:0,cd:1e9,hp:1e9});T.G.look();T.G.view(52);T.run(2);T.G.view(52);phA.x=T.G.s.cam+T.G.scale.viewW*k;phA.seen=phA.met=1e9;T.G.hud()}", part)
                p = await F('phXY(phA.x,0)'); await q.touchscreen.tap(p[0], p[1] + dy); r = await F('[T.G.s.drones[0]?.lock?.e===phA,T.G.phOn]')
                if r != [True, False]: out.append([dy, part, r])
        ok(at + "a tap at a soldier's feet counts, from 20 px above the ground line to 12 px under it", not out, out[:5])
        r = await F('''()=>{phF(31);const G=T.G,P=CanvasRenderingContext2D.prototype,o=P.fillText,out=[];const c=Math.max(0,...[...document.querySelectorAll('#phC button')].map(e=>e.getBoundingClientRect().right)),low=Math.max(...[...document.querySelectorAll('#phC button')].map(e=>e.getBoundingClientRect().bottom));
          let n=0;P.fillText=function(t,x,y){if(this.canvas.id==='cv'&&t==='+77'){n++;const l=x-this.measureText(t).width/2;if(innerWidth>innerHeight&&l<c&&y-12<low)out.push([l,y,c,low])}return o.call(this,t,x,y)};
          try{for(let y=3;y<15;y+=2){G.pops.length=0;G.pops.push({x:G.s.cam+1,y,s:'+77',n:77,t:1.3,t0:G.now,c:'#fff',z:1});G.draw()}}finally{P.fillText=o}G.pops.length=0;return [n,out]}'''); ok(at + 'a text over the field never lies under the round buttons at the side', r[0] == 6 and not r[1], r)
        r = await F('''()=>{phF(6);const e=document.getElementById('tip'),out=[];let parts=0;for(const s of ['فيك تشتري هيرون تاني من المتجر: كبوس على الذهب فوق','وصل البيرقدار! وقّفو فوق العدو: كل هدف تحت ليزرو بياكل ضربة أقوى بالتلت','خدو من «طيارات» لقدّام، بيصيد المدرّعات لحالو','قيادة آلية: الهيرون التاني بيختار الدرون وبيبعتها']){tip(s,3);let last='',all=[];for(let i=0;i<2400&&!e.hidden;i++){if(e.textContent!==last){last=e.textContent;all.push(last);if(e.scrollWidth>e.clientWidth+1)out.push(['wide',last])}T.G.tick(1/60)}
          parts+=all.length;for(const p of all)if(/[:،]$/.test(p)||all.length>1&&p.split(' ').length<2)out.push(p);if(all.join(' ').replace(/[:،]/g,'')!==s.replace(/[:،]/g,''))out.push(['lost',s,all])}return [parts,out]}'''); ok(at + 'the parts of a long tip stand alone: none ends on a colon or comma, none is a single word left over, all fit their bubble', r[0] > 4 and not r[1], r)
        await q.context.close()
    q = await phone(568, 270); F = q.evaluate; await F("()=>{phF(33,{m:1240});T.G.hud()}"); await q.tap('#phG'); r = await F("()=>{const l=['#phO h2','#phO .m','#phT','#phX'].map(s=>document.querySelector(s)).filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect()),out=[];for(const a of l)for(const b of l)if(a!==b&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push([a.left,b.left]);return out}"); bad = await F(M.PHFIT); await q.tap('#phX'); ok('568x270, the smallest screen on its side: the head of the shop does not overlap', not r and not bad, [r, bad[:4]]); await q.context.close()
    for w, h in ((561, 700), (1000, 481), (1280, 720)):
        q = await page(w, h); r = await q.evaluate("()=>{T.field(21);T.arms();T.G.hud();const v=s=>{const e=document.querySelector(s);return !!e&&e.offsetWidth>0};return [document.getElementById('hud').className,document.querySelectorAll('[data-tab]').length,v('#row .card'),v('#lv'),v('#snd'),v('#phG'),v('.phi'),v('#phC')]}"); ok(f'{w}x{h}: the layout of the large screen', r == ['', 5, True, True, True, False, False, False], r); await q.context.close()
