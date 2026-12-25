"""Found by playing: screens after a win and a loss, the menu, the first stages on a phone on its side, and a few hundred random inputs."""
import random


async def test(pg, page, E, ok):
    print(' After a stage')
    # a page of its own, without a save: only the first win of a stage asks for an upgrade
    q = await page(1000, 560)
    r = await q.evaluate('''()=>{const G=T.G,t=q=>document.querySelector(q).textContent;G.bdLend=false;T.field(1);G.base=94;G.bd.now.m=10;G.hud();G.s.queue.length=0;for(let i=0;i<200&&G.s.state==='play';i++)G.tick(1/60);
      return [G.s.state,t('#lv').includes('مرحلة 1 '),t('#bdGold bdi')===String(G.bd.now.m)&&G.bd.now.m>10,t('#sc')===String(G.s.score),t('#dp').includes('ذهب: +'),t('#dp').indexOf('ذهب: +')<t('#dp').indexOf('نقّي تطوير زيادة')]}''')
    ok('won: the bar behind the card has the last gold and score, still of this stage, and the text names the gold before the question', r == ['won'] + [True] * 5, r); await q.context.close()
    r = await E('''()=>{const G=T.G;T.field(6);G.base=1;G.hud();T.foe('tank',9,{sp:0,cd:0});G.scout(60);G.s.her.x=60;T.run(3600,()=>G.s.state!=='play');return [G.s.state,document.getElementById('hpn').textContent,document.getElementById('hpb').style.width,document.getElementById('lv').textContent.includes('مرحلة 6 ')]}''')
    ok('lost: the bar says that the base has nothing left', r == ['lost', '0', '0%', True], r)

    print(' Menu')
    r = await E('''()=>{const G=T.G;G.launch(0);G.start(40);T.run(300);G.launch(3);const sel=G.s.sel;G.stages();document.getElementById('back').click();G.draw();return [G.s.state,G.flyers().length,G.s.ens.length,G.s.drones.length,G.s.sel===sel,document.getElementById('menu').hidden,document.getElementById('hud').hidden]}''')
    ok('back in the menu from the middle of a battle: a quiet field behind it, the chosen drone is kept', r == ['menu', 0, 0, 0, True, False, True], r)

    print(' Nothing goes over into the next stage')
    r = await E('''()=>{const G=T.G,s='حامل الدرع',tip=()=>{const e=document.getElementById('tip');return e.hidden?'':e.textContent};G.start(3);G.s.queue.length=0;G.s.queue.push({k:'rifle',t:1e9});let a=false;for(let i=0;i<60*25&&!a;i++){G.tick(1/60);a=tip().startsWith(s)}G.start(3);G.start(5);return [a,G.hints.some(h=>h.s.startsWith(s))]}''')
    ok('the shield tip of stage 3 comes in stage 3 only', r == [True, False], r)
    await E('''()=>{const G=T.G;T.field(6);T.bare();G.hurt(T.foe('tank',60),1e9,50,1);T.field(6);T.bare();window.plE=T.foe('rifle',60,{sp:0,cd:1e9})}'''); await pg.wait_for_timeout(350)
    r = await E('[plE.dead||false,plE.hp===plE.max]'); ok('a tank wrecked just before a restart does not blow up in the new try', r == [False, True], r)

    print(' Names of the cards')
    r = await E('''()=>{const G=T.G;G.start(25);G.base=100;G.tab('base');G.hud();const a=[...document.querySelectorAll('[data-bd]')].map(b=>b.getAttribute('aria-label'));return a.filter(s=>/ذهب/.test(s)!==/\\d/.test(s))}'''); ok('a card says «gold» only after a price', r == [], r)

    print(' A phone on its side')
    for w, h in [(844, 390), (667, 375), (740, 360)]:
        q = await page(w, h, has_touch=True, is_mobile=True)
        r = await q.evaluate('''()=>[1,6,12,20].map(L=>{const G=T.G;T.field(L);T.bare();G.scout(40);const h=G.s.her;h.x=40;h.pin=1;T.run(120);const q=G.scale,bar=Math.max(...[...document.querySelectorAll('#top>*')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().bottom));return Math.round(innerHeight-(q.band+G.evY(h.y)+.8)*q.s-bar)})''')
        ok(f'{w}x{h}: the heron flies under the top bar, not behind it, in the first stages too', all(v >= 0 for v in r), r)
        r = await q.evaluate('''async()=>{const G=T.G,R=e=>e.getBoundingClientRect(),o=[];for(const L of [2,3,7,11,16,20]){G.start(L);G.tick(1/60);const t=document.getElementById('tip'),b=document.createRange();b.selectNodeContents(document.getElementById('big'));if(!t.hidden&&R(t).bottom>R(b).top+8)o.push([L,R(t).bottom,R(b).top])}return o}''')
        ok(f'{w}x{h}: the tip does not cover the name of the stage', r == [], r); await q.context.close()

    print(' Random fingers')
    # fast taps, holds, keys, turns of the phone, all over the screen: never an error (counted at the end of the run), a number that is not one, or two cards at once
    for w, h, touch in [(1000, 560, 0), (844, 390, 1), (390, 780, 1)]:
        q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); R = random.Random(w); bad = []; seen = set()
        keys = ['0', '1', '2', '3', '4', '5', '7', '8', '9', 'h', 'j', 'r', 'f', 't', 'g', 'l', 'c', 'p', 'Space', 'Tab', 'ArrowLeft', 'ArrowUp']
        for i in range(260):
            if i % 40 == 0: await q.evaluate("L=>T.G.start(L)", R.choice([1, 6, 12, 20, 21, 26, 31, 36, 40]))
            x, y, k = R.uniform(2, w - 2), R.uniform(2, h - 2), R.random()
            if k < .45:
                p = await q.evaluate("k=>{const l=[...document.querySelectorAll('button,#map')].filter(e=>e.offsetWidth&&e.id!=='new');const r=l[k*l.length|0].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}", R.random()); x, y = min(max(p[0], 2), w - 2), min(max(p[1], 2), h - 2)
            if k < .8: await (q.touchscreen.tap(x, y) if touch else q.mouse.click(x, y))
            elif k < .84 and not touch: await q.mouse.move(x, y); await q.mouse.down(); await q.wait_for_timeout(260); await q.mouse.move(w - x, h - y); await q.mouse.up()
            elif k < .97: await q.keyboard.press(R.choice(keys))
            else: await q.set_viewport_size({'width': h, 'height': w}); await q.set_viewport_size({'width': w, 'height': h})
            if i % 10 == 9:
                s = await q.evaluate('''()=>{for(let i=0;i<30;i++)T.G.tick(1/60);const s=T.G.s,o=[],f=(n,...v)=>v.every(Number.isFinite)||o.push(n);f('state',s.base,s.score,s.cam,T.G.bd.now.m,...s.charge);for(const d of s.drones){const p=d.b.getPosition();f('drone',p.x,p.y,d.hp)}for(const e of s.ens)f(e.kind,e.x,e.y,e.hp);for(const a of T.G.flyers())f('aircraft',a.x,a.y,a.hp,a.tx);
                  if(s.base<0||s.base>100||T.G.bd.now.m<0||T.G.bd.now.m>T.G.BD.cap)o.push('range');const n=document.querySelectorAll('.ov:not([hidden])').length;if(n!==(s.state==='play'?0:1))o.push(s.state+' with '+n+' cards');return [s.state,o]}'''); seen.add(s[0]); bad += s[1]
        r = await q.evaluate("()=>{T.G.start(6);const a=T.G.now;T.G.tick(.1);return T.G.now>a}"); ok(f'{w}x{h}: 260 random inputs, everything still in order', not bad and r and 'play' in seen, bad[:5]); await q.context.close()
