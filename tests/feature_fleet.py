"""The fleet (fleet.js): two places, an aircraft bought with gold in each; lost for good, sold, changed; what a stage gives back when it is not won; loans, old saves, the page where it all happens."""
import __main__ as M
KIN = ['her', 'reaper', 'tb2']; FIRST = dict(her=1, reaper=21, tb2=31); KEY = dict(her=['her', 'her2'], reaper=['reaper', 'reaper2'], tb2=['tb2', 'tb22']); PRICE = dict(her=250, reaper=1200, tb2=700)
HELP = '''()=>{const G=T.G;
 // flS: a real start of stage L with the fleet ks and m gold; nobody comes but one harmless soldier far away. o.maxL: how far the player got (default: no loan)
 window.flS=(L,ks,m=0,o={})=>{G.HOOK.leave.forEach(f=>f());G.maxL=o.maxL??Math.max(L,40);G.bdLentL=0;Object.assign(G.sh.own,G.shZero());Object.assign(G.bd.own,G.bdZero(),{g:1,m});if(ks)G.sh.own.f=[0,1].map(i=>ks[i]?{k:ks[i],p:o.p??G.FL.price[ks[i]]}:null);
   G.auto=G.wing=o.wing??true;G.even=false;G.diff=1;G.bdLend=true;G.start(L);T.clear();T.bare();for(const k in G.guns)delete G.guns[k];G.guList.forEach(q=>q.au=1e9);T.foe('rifle',G.WORLD-1,{sp:0,cd:1e9,hp:1e9});return G};
 window.flF=()=>G.fleet.map(e=>e&&e.k);window.flO=i=>{const e=G.fleet[i];return !e?null:e.id==='her'?G.s.her:G.pnF[e.id]?.o||null};
 window.flM=()=>G.bd.now.m;window.flHit=i=>{const o=flO(i);o.hp=1;G.damage(o,5);return o};
 window.flTip=()=>{const e=document.getElementById('tip');return e.hidden?'':e.getAttribute('aria-label')||e.textContent};
 window.flWin=()=>{G.s.ens.length=0;G.s.queue.length=0;for(let i=0;i<300&&G.s.state==='play';i++)G.tick(1/60);return G.s.state};
 window.flLose=()=>{G.base=1;T.foe('boss',9,{sp:0,cd:0,hp:1e9});T.run(3000,()=>G.s.state!=='play');return G.s.state};
 window.flSave=()=>{const p=G.pack();return [p.sh.f.map(e=>e&&e.k),p.bd.m]};
 window.flC=i=>document.querySelector(`#bot [data-fl="${i}"]`);window.flSee=s=>{const e=document.querySelector(s);return !!e&&e.offsetWidth>0}}'''
SIZES = [(390, 743, 34, 1), (750, 312, 21, 1), (360, 640, 0, 1), (1000, 560, 0, 0)]


async def test(pg, page, E, ok):
    await E(HELP)
    print(' Every pair')
    for L in (6, 21, 31, 40):
        can = [k for k in KIN if L >= FIRST[k]]; pairs = [(a, b) for a in can for b in can]
        r = await E('''([L,ps])=>ps.map(p=>{const G=flS(L,p),ids=G.flIds(),bad=[];let most=0;T.run(60*12,()=>{const n=G.flyers().length;most=Math.max(most,n)});const l=[flO(0),flO(1)];if(l.some(o=>!o||o.dead))return ['not up',ids];G.hud();
            const names=[flC(0),flC(1)].map(b=>b.querySelector('.nm').textContent);const base=l.some(o=>G.guard(o));
            // each of them can be taken and leads: a drone near it is adopted, an enemy under it gets one
            const lead=l.map((o,i)=>{G.stages;const id=ids[i];id==='her'?G.scout(60+i*30):G.pnTake(id,60+i*30);T.run(60*9);o.pin=1;o.ms=0;o.hv=0;o.x=60+i*30;T.foe('rpg',o.x+3,{sp:0,cd:1e9,hp:5});G.s.charge.fill(3);o.think=0;const n=T.run(300,()=>G.s.drones.some(d=>d.by===o));return G.s.act===o&&n>=0});return [ids,most,names,base,lead]})''', [L, pairs])
        want = []
        for a, b in pairs: want.append([[KEY[a][0], KEY[b][1 if a == b else 0]], 2, [{'her': 'هيرون', 'reaper': 'ريبر', 'tb2': 'بيرقدار'}[a]] * 1 + [{'her': 'هيرون', 'reaper': 'ريبر', 'tb2': 'بيرقدار'}[b] + (' 2' if a == b else '')], True, [True, True]])
        ok(f'stage {L}: all {len(pairs)} pairs take off by themselves, never more than two, one keeps the base, both lead drones, numbers in the names only for twins', r == want, [x for x, y in zip(r, want) if x != y][:3])
    r = await E('''()=>[['reaper'],['tb2'],['reaper','reaper'],['tb2','reaper']].map(p=>{const G=flS(33,p);G.guList.forEach(q=>q.au=1e9);T.run(60*10);const l=G.flyers();l.forEach(o=>{o.ms=o.hv=0;o.pin=1;o.mcd=1e9});const g=l.filter(o=>G.guard(o)).length,e=T.foe('rpg',24,{sp:0,cd:1e9,hp:5});G.s.charge.fill(3);T.run(60*20,()=>e.dead);const s=G.spotted(30);const d=G.launch(0);T.run(400,()=>d.cmd);return [!!g,!!e.dead,!!s,!!d.cmd,G.s.her]})''')
    ok('no heron at all: the base is guarded, watched over, and drones left alone are taken over', r == [[True] * 4 + [None]] * 4, r)

    print(' Shot down')
    r = await E('''()=>[['her','reaper'],['tb2','tb2']].map(p=>{const G=flS(33,p,900);T.run(60*8);const o=flHit(1),n=G.FL;const a=[flF()[1],flTip()];G.hud();const c=[flC(1).classList.contains('plus'),flC(1).classList.contains('rich'),document.querySelector('[data-tab=planes]').classList.contains('hot')];T.run(60*90,()=>{G.base=100});return [a,c,flF(),G.flyers().length]})''')
    ok('its place is empty at once, a message says so, the card asks for a new one, and nothing comes back for free', r == [[[None, 'خسرت الريبر! فيك تشتري بدالو من «طيارات»'], [True, True, True], ['her', None], 1], [[None, 'خسرت البيرقدار التاني! فيك تشتري بدالو من «طيارات»'], [True, True, True], ['tb2', None], 1]], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],40);T.run(60*8);flHit(0);G.hud();return [flTip(),flC(0).classList.contains('rich'),G.flTrade(0,'her'),flM()]}'''); ok('without the gold: the message says how much is missing, the card is calm, nothing is sold', r == ['خسرت الهيرون! ناقصك 210 ذهب لتشتري غيرو', False, False, 40], r)
    r = await E('''()=>KINDS.map(k=>{const G=flS(33,['her','her'],3000);T.run(60*8);flHit(0);const m=flM();const y=G.flTrade(0,k);let up=-1,most=0,t=0;T.run(60*12,()=>{t++;most=Math.max(most,G.flyers().filter(o=>!o.dead).length);if(up<0&&flO(0)&&!flO(0).dead)up=t/60});return [y,m-flM(),up>2.9&&up<3.3,most,flF(),!!flO(0).sel]})'''.replace('KINDS', "['her','reaper','tb2']"))
    ok('bought while the old one still falls: any kind, for its price, in the air 3 s later, not selected, never three', r == [[True, PRICE[k], True, 2, [k, 'her'], False] for k in KIN], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],3000);T.run(500);flHit(0);flHit(1);T.run(300);const a=[G.flyers().length,G.flIds().length];const d=G.launch(0);T.run(400);G.draw();G.scout(40);G.pnTake('reaper');G.hud();return [...a,G.s.state,!d.cmd,G.shMaster(),flC(0).classList.contains('plus')&&flC(1).classList.contains('plus')]}'''); ok('both lost: the fight goes on without any', r == [0, 0, 'play', True, None, True], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],0);T.run(500);const o=flO(1);flHit(1);const y=G.flTrade(1,null),z=flM();return [y,z,flWin(),flF(),flSave()[0]]}'''); ok('one that was shot down cannot be sold, and a won stage goes on without it', r == [False, 0, 'won', ['her', None], ['her', None]], r)

    print(' First stages')
    r = await E('''()=>[1,2,5,10,11,20,21,40].map(L=>{const G=flS(L,null);T.run(200);G.hud();return [L,flF(),G.flyers().length,!!document.querySelector('[data-tab=planes]')]})''')
    ok('no aircraft up to stage 10, a free heron from 11 on when the fleet is empty; no aircraft tab in stage 1', r == [[L, ['her' if L > 10 else None, None], int(L > 10), L > 1] for L in (1, 2, 5, 10, 11, 20, 21, 40)], r)
    r = await E('''()=>[1,2,5,6].map(L=>{const G=flS(L,null,3000);G.hud();const c=i=>flC(i)?flC(i).classList.contains('lock'):null;return [c(0),c(1),G.flTrade(1,'her'),G.flTrade(0,'reaper'),G.flTrade(0,'her'),flF()]})'''); ok('a heron can be bought from stage 2 on, the second place opens at stage 6', r == [[None, None, False, False, False, [None, None]], [False, True, False, False, True, ['her', None]], [False, True, False, False, True, ['her', None]], [False, False, True, False, True, ['her', 'her']]], r)
    r = await E('''()=>[1,4].map(L=>{const G=flS(L,['her']);T.run(200);return [flF(),!!G.s.her]})'''); ok('one that is owned comes along, also into stage 1', r == [[['her', None], True]] * 2, r)
    r = await E('''()=>{const f=(L,ks)=>{const G=flS(L,ks,300);G.bd.now.m=300;const s=new Set();T.run(60*20,()=>{if(flTip())s.add(flTip())});return [...s]};return [f(1),f(2),f(2,['her'])]}''')
    ok('the first tip teaches the tap, the next stage tells of the heron, not to who has one', r[0][0].startswith('كبوس عأي عدو') and not any('هيرون' in x for x in r[0]) and any('الهيرون' in x and '250' in x for x in r[1]) and not any('250' in x for x in r[2]), r)

    print(' Selling and changing')
    r = await E('''()=>['her','reaper','tb2'].map(k=>{const G=flS(33,[k,'her'],0);T.run(500);const o=flO(0),d=G.launch(0);d.by=o;d.cmd=true;const y=G.flTrade(0,null);T.run(30);G.draw();return [y,flM(),flF(),G.flyers().includes(o),G.s.state]})'''); ok('a sale brings half of the price and empties the place at once', r == [[True, PRICE[k] // 2, [None, 'her'], False, 'play'] for k in KIN], r)
    r = await E('''()=>{const G=flS(33,['her'],0,{p:0});return [G.flTrade(0,null),flM(),flF()]}'''); ok('a free one brings nothing', r == [True, 0, [None, None]], r)
    r = await E('''()=>{const G=flS(33,['reaper','tb2'],100);const a=[G.flDeal(0,'her').price,G.flTrade(0,'her'),flM()],b=[G.flDeal(1,'reaper').price,G.flTrade(1,'reaper'),flM()],c=[G.flDeal(0,'her').same,G.flTrade(0,'her')];return [a,b,c,flF(),G.flIds()]}'''); ok('changing = selling and buying for one price; into the same kind is no deal', r == [[-350, True, 450], [850, False, 450], [True, False], ['her', 'tb2'], ['her', 'tb2']], r)
    r = await E('''()=>{const G=flS(33,['reaper','reaper'],3000);T.run(500);G.pnTake('reaper');const o=flO(0),e=T.foe('rpg',o.x,{sp:0,cd:1e9,hp:1e9});G.shoot(e,o.x,1.3,o,true);G.flTrade(0,'tb2');T.run(400);const t=[flO(1).pn,G.PN.reaper2.n,flF(),G.s.act];return t}'''); ok('selling the one in hand, under fire: nothing is left of it, and its twin loses the number', r == ['reaper2', 'ريبر', ['tb2', 'reaper'], None], r)
    # a few thousand random deals, losses and ends of a stage: what the player owns (gold, and aircraft at what a sale brings) never grows but by kills, and there are never more than two
    r = await E('''()=>{let bad=[],n=0;const G=flS(33,['her','reaper'],3000),worth=()=>flM()+G.fleet.reduce((a,e)=>a+(e?Math.floor(e.p/2):0),0),keep=()=>{const p=G.pack();return p.bd.m+p.sh.f.reduce((a,e)=>a+(e?Math.floor(e.p/2):0),0)};let w=worth(),k=keep();
      for(let i=0;i<3000;i++){const u=Math.random(),j=Math.random()*2|0;if(u<.4)G.flTrade(j,['her','reaper','tb2'][Math.random()*3|0]);else if(u<.6)G.flTrade(j,null);else if(u<.8){const e=G.fleet[j];if(e){const o=flO(j);if(o&&!o.dead)flHit(j)}}else if(u<.97)T.run(40);else{G.start(33);T.clear();T.foe('rifle',G.WORLD-1,{sp:0,cd:1e9,hp:1e9})}
        const v=worth(),q=keep();if(u<.97&&v>w)bad.push([i,u,w,v]);if(q>k)bad.push(['saved',i,u,k,q]);w=v;k=q;if(G.flyers().filter(o=>!o.dead).length>2||flM()<0||new Set(G.flIds()).size!==G.flIds().length)bad.push([i,'state']);n++}return [n,bad.length,bad.slice(0,4)]}''')
    ok('3000 random deals, losses and restarts: no gold out of nothing, never more than two', r[:2] == [3000, 0], r)

    print(' A stage that is not won')
    r = await E('''()=>{const run=(end)=>{const G=flS(33,['her','reaper'],3000);T.run(500);flHit(1);T.run(200);G.flTrade(1,'tb2');T.run(300);flHit(1);flHit(0);const m=flM(),s=flSave();end();return [m,s,flF(),flM(),flSave()]},G=T.G;
      return {again:run(()=>G.start(33)),lose:run(()=>flLose()),quit:run(()=>{G.stages();document.getElementById('back').click();G.start(33)}),other:run(()=>G.start(35)),earlier:run(()=>G.start(31))}}''')
    ok('lost, started again, left, or another stage picked: the fleet of the start is back, and what a replacement cost', all(v[0] == 2300 and v[1] == [['her', 'reaper'], 3000] and v[2:] == [['her', 'reaper'], 3000, [['her', 'reaper'], 3000]] for v in r.values()), r)
    r = await E('''()=>{const G=flS(33,['her'],3000);T.run(500);G.flTrade(1,'reaper');T.run(300);flHit(1);const a=flSave();G.start(33);const b=[flF(),flM()];G.start(33);return [a,b,flF(),flM()]}'''); ok('bought into a place that was empty at the start: it stays, and stays paid', r == [[['her', 'reaper'], 1800], [['her', 'reaper'], 1800], ['her', 'reaper'], 1800], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],0);G.flTrade(1,null);G.start(33);const a=[flF(),flM()];G.flTrade(0,'tb2');const b=[flF(),flM()];return [a,b]}'''); ok('a sale is a sale, also when the stage starts again', r == [[['her', None], 600], [['tb2', None], 25]], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],3000);T.run(500);flHit(1);G.flTrade(1,'tb2');const s=flWin();const a=[s,flF(),flM()>=2300,flSave()[0]];document.getElementById('dgo').hidden||0;G.start(34);return [...a,flF()]}'''); ok('won: the fleet as it stands goes on, and the replacement is paid', r == ['won', ['her', 'tb2'], True, ['her', 'tb2'], ['her', 'tb2']], r)
    r = await E('''()=>{const G=flS(33,['her'],0);T.run(300);flHit(0);flWin();const a=flF();G.start(34);const b=[flF(),G.fleet[0].p];const H=flS(8,['her'],0);T.run(300);flHit(0);flWin();H.start(9);return [a,b,flF()]}'''); ok('won with nothing left: a free heron from stage 11 on, none before', r == [[None, None], [['her', None], 0], [None, None]], r)
    r = await E('''()=>{const G=flS(5,['reaper','tb2'],1000);T.run(300);const a=[flF(),G.fleet[0].p,flSave(),!!G.s.her];flHit(0);G.flTrade(0,'her');const m=flM();flWin();const b=[m,flF(),flM()-m>=250];const H=flS(8,['reaper','tb2'],0);const c=flF();H.start(33);return [a,b,c,flF()]}''')
    ok('an early stage played again: herons stand in for what it does not know, and the player\'s own are back afterwards', r == [[['her', None], 0, [['reaper', 'tb2'], 1000], True], [750, ['reaper', 'tb2'], True], ['her', 'her'], ['reaper', 'tb2']], r)

    print(' Loans')
    r = await E('''()=>[2,10,11,20,21,30,31,40].map(L=>{const G=flS(L,null,70,{maxL:1});const a=[flF(),G.fleet.every(e=>!e||e.p===0)];G.bd.now.m=3000;G.flTrade(0,'her');if(L>5)G.flTrade(1,'her');return [L,...a,G.sh.lent,flSave()]})''')
    lent = {2: [None, None], 10: [None, None], 11: ['her', None], 20: ['her', None], 21: ['her', 'reaper'], 30: ['her', 'reaper'], 31: ['reaper', 'tb2'], 40: ['reaper', 'tb2']}
    ok('jumping ahead lends the pair that fits, worth nothing in a sale, and what is saved stays as it was', r == [[L, v, True, True, [[None, None], 70]] for L, v in lent.items()], r)
    r = await E('''()=>{const G=flS(35,['reaper','reaper'],0,{maxL:25});const a=flF();G.start(25);return [a,flF(),flS(31,['her'],0,{maxL:25})&&flF()]}'''); ok('a better fleet of the player\'s own comes along instead', r == [['reaper', 'reaper'], ['reaper', 'reaper'], ['reaper', 'tb2']], r)

    print(' Old and odd saves')
    H = lambda k, p=0: dict(k=k, p=p)
    cases = [('a new game', None, [None, None], 0), ('stage 5, nothing bought', dict(level=5, sh=dict(x=[0, 0, 0])), [None, None], 0), ('stage 8 with a second heron', dict(level=8, sh=dict(x=[1, 0, 0]), bd=dict(m=10)), [H('her'), H('her', 250)], 10), ('stage 15, nothing bought', dict(level=15, sh=dict(x=[0, 0, 0])), [H('her'), None], 0),
             ('stage 25 with a second heron', dict(level=25, sh=dict(x=[1, 0, 0]), bd=dict(m=100)), [H('her'), H('reaper')], 700), ('stage 26 with a second reaper', dict(level=26, sh=dict(x=[1, 1, 0]), bd=dict(m=0)), [H('reaper'), H('reaper', 1200)], 600), ('stage 33, nothing bought', dict(level=33, sh=dict(x=[0, 0, 0])), [H('reaper'), H('tb2')], 0),
             ('stage 40 with everything and a full purse', dict(level=40, sh=dict(x=[1, 1, 1]), bd=dict(m=1500)), [H('reaper'), H('reaper', 1200)], 2800), ('from before the shop', dict(level=22, bd=dict(m=5)), [H('her'), H('reaper')], 5),
             ('a new save', dict(level=33, sh=dict(f=[H('tb2', 700), None]), bd=dict(m=9)), [H('tb2', 700), None], 9), ('odd fields', dict(level=33, sh=dict(f=[dict(k='zeppelin', p=5), dict(k='her', p='x'), dict(k='tb2')])), [None, H('her')], 0), ('prices from nowhere', dict(level=33, sh=dict(f=[H('her', 1e9), H('tb2', -5)])), [H('her', 250), H('tb2')], 0),
             ('no list', dict(level=33, sh=dict(f='abc', x='no')), [H('reaper'), H('tb2')], 0), ('null and numbers', dict(level=12, sh=5, bd=None), [H('her'), None], 0), ('empty places', dict(level=33, sh=dict(f=[None])), [None, None], 0)]
    q = await page(1000, 560); out = []
    for n, sv, f, m in cases:
        await q.evaluate("s=>{__game.stages();s?localStorage.setItem('drone-swarm',JSON.stringify(s)):localStorage.removeItem('drone-swarm')}", sv); await q.reload(wait_until='domcontentloaded'); await q.wait_for_function('self.__game')
        r = await q.evaluate("()=>{const p=__game.pack();return [p.sh.f,p.bd.m]}"); await q.click('#play'); s = await q.evaluate("()=>{for(let i=0;i<120;i++)__game.tick(1/60);return __game.s.state}")
        if r != [f, m] or s != 'play': out.append([n, r, s])
    ok(f'{len(cases)} saves, old, new and broken: the best two places, the rest back in gold, and the game starts', not out, out); await q.evaluate("localStorage.removeItem('drone-swarm')")
    await q.evaluate(M.JS); await q.evaluate(HELP); await q.evaluate("()=>{flS(33,['tb2','reaper'],2000);T.run(300);flHit(0);T.G.flTrade(0,'her')}"); await q.reload(wait_until='domcontentloaded'); await q.wait_for_function('self.__game'); r = await q.evaluate("()=>{const p=__game.pack();return [p.sh.f.map(e=>e&&e.k),p.bd.m]}"); ok('the page closed in the middle of a stage is a stage not won', r == [['tb2', 'reaper'], 2000], r)
    await q.evaluate("localStorage.removeItem('drone-swarm')"); await q.context.close()

    for w, h, ins, touch in SIZES:
        print(f' {w}x{h}'); q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); F = q.evaluate; await F(HELP); t = q.tap if touch else q.click; bad = []
        if ins: c = await q.context.new_cdp_session(q); await c.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'bottom': ins, 'bottomMax': ins}}); await F("dispatchEvent(new Event('resize'))")
        async def tray():
            if touch and not await F('T.G.phOn&&T.G.bar==="planes"'): await q.tap('[data-tab=planes]'); await q.wait_for_timeout(200)
            elif not touch: await q.click('[data-tab=planes]')
        async def wait(): await q.wait_for_timeout(340)
        async def shop():
            await t('#phG' if touch else '#bdGold')
            if touch: await t('[data-part=planes]')
            await wait()
        # an empty place, by real touches
        await F("()=>{flS(33,['her'],800);T.run(400)}"); await tray(); fit = await F(M.PHFIT) if touch else []; await t('[data-fl="1"]'); a = await F("()=>[T.G.phOpen,T.G.s.state,T.G.now,document.querySelectorAll('#phL2 [data-kind]').length]"); await q.wait_for_timeout(300); a2 = await F('T.G.now'); fit += await F(M.PHFIT)
        say = await F("[...document.querySelectorAll('#phL2 [data-kind]')].map(b=>[b.className,b.querySelector('.p').textContent.trim(),b.querySelector('em')?.textContent||''])")
        await t('[data-kind=reaper]'); poor = await F("[flM(),flF(),document.getElementById('phSay').textContent,T.G.phOpen]"); await t('[data-kind=tb2]'); b = await F("()=>[T.G.phOpen,T.G.s.state,flF(),flM(),flTip()]"); await F('T.run(200)'); up = await F('!!flO(1)&&!flO(1).dead')
        ok('one tap on the empty place opens the page and stops the game, one tap there buys, closes it and goes on; what is too dear says how much is missing', a[:2] == [True, 'pause'] and a[3] == 3 and a[2] == a2 and say == [['rich', '250', ''], ['poor', '1200', 'ناقصك 400 ذهب'], ['rich', '700', '']] and poor == [800, ['her', None], 'ناقصك 400 ذهب', True] and b == [False, 'play', ['her', 'tb2'], 100, 'البيرقدار طالع بعد 3 ثواني'] and up and not fit, [a, a2, say, poor, b, up, fit[:4]])
        # a double tap: the second half lands on whatever is under the finger
        await F("()=>{flS(33,['her'],3000);T.run(300)}"); await tray(); out = []
        for k in KIN:
            await F('''k=>{T.G.flShow(1);document.querySelector(`[data-kind=${k}]`).click()}''', k); out.append(await F('[flF()[1],T.G.phOpen]')); await F('T.G.phShut()')
        await F("()=>{T.G.flShow(1);T.G.flAt=performance.now()-310;document.querySelector('[data-kind=her]').click()}"); r = await F('flF()[1]'); ok('for 0.3 s after it opened no tap buys', out == [[None, True]] * 3 and r == 'her', [out, r])
        # locked kinds
        await F("()=>{flS(8,['her'],3000);T.run(100)}"); await tray(); await t('[data-fl="1"]'); await wait(); r = await F("[...document.querySelectorAll('#phL2 [data-kind]')].map(b=>[b.disabled,b.querySelector('.p').textContent])"); fit = await F(M.PHFIT); await F("document.querySelector('[data-kind=reaper]').click()"); s = await F('flF()'); await t('#phX')
        ok('kinds of later stages are grey, with their stage, and cannot be bought', r == [[False, '250'], [True, 'من مرحلة 21'], [True, 'من مرحلة 31']] and s == ['her', None] and not fit and await F('T.G.s.state') == 'play', [r, s, fit[:4]])
        # change and sell, from the shop
        await F("()=>{flS(33,['her','reaper'],1400);T.run(300)}"); await shop(); fit = await F(M.PHFIT); await t('[data-place="0"]'); await wait(); fit += await F(M.PHFIT); await t('[data-kind=tb2]'); a = await F("[flF(),!!T.G.flAsk,document.querySelector('.ask p').textContent]"); await wait(); fit += await F(M.PHFIT); await t('[data-no]'); b = await F("[flF(),!!T.G.flAsk,!!document.querySelector('[data-kind=tb2]')]"); await wait(); await t('[data-kind=tb2]'); await wait(); await t('[data-yes]'); c = await F("[flF(),flM(),T.G.phOpen,document.getElementById('phSay').textContent]")
        ok('changing: from the shop, one question, no and yes', a == [['her', 'reaper'], True, 'بتبدّل الهيرون ببيرقدار؟ بتدفع 575 ذهب'] and b == [['her', 'reaper'], False, True] and c == [['tb2', 'reaper'], 825, True, 'تمّ. البيرقدار بيطلع بعد 3 ثواني'] and not fit, [a, b, c, fit[:4]])
        await wait(); await t('[data-place="1"]'); await wait(); await t('.sell'); await F("document.querySelector('[data-yes]').click()"); a = await F('flF()'); await wait(); await t('[data-yes]'); b = await F("[flF(),flM(),T.G.phOpen]"); fit = await F(M.PHFIT); await t('#phX'); r = await F('T.G.s.state'); ok('selling: a double tap does not confirm by itself; then it is sold for half', a == ['tb2', 'reaper'] and b == [['tb2', None], 1425, True] and r == 'play' and not fit, [a, b, r, fit[:4]])
        # the cards
        for L, ks in ((1, []), (2, []), (3, ['her']), (8, ['her']), (20, ['her', 'her']), (21, ['her', 'reaper']), (33, ['tb2', 'tb2']), (40, ['reaper', 'reaper'])):
            await F("([L,ks])=>{flS(L,ks,300);if(!ks.length&&L>1);T.run(300);T.G.hud();T.G.draw()}", [L, ks])
            if L == 1:
                if await F("!!document.querySelector('[data-tab=planes]')"): bad.append([L, 'tab'])
                continue
            await tray(); r = await F("[...document.querySelectorAll('[data-g=planes] .card')].map(b=>[b.dataset.fl,b.offsetWidth>40&&b.scrollWidth<=b.clientWidth+2])")
            if r != [['0', True], ['1', True]]: bad.append([L, ks, r])
            if touch: bad += [[L, x] for x in await F(M.PHFIT)]
        ok('the aircraft group has two cards at every stage, whole and easy to tap', not bad, bad[:5]); await q.context.close()

    print(' Keyboard and taps of the fight')
    await E("()=>{flS(33,['her'],800);T.run(200)}"); await pg.keyboard.press('v'); a = await E('[T.G.phOpen,T.G.s.state]'); await pg.wait_for_timeout(340); await pg.keyboard.press('Tab'); f = await E("document.activeElement.dataset.kind||document.activeElement.id"); await E("document.querySelector('[data-kind=tb2]').focus()"); await pg.keyboard.press('Enter'); b = await E('[T.G.phOpen,flF()]')
    ok('V opens the page for the empty place, Tab and Enter buy', a == [True, 'pause'] and f and b == [False, ['her', 'tb2']], [a, f, b])
    await E("()=>{flS(33,['her'],800)}"); await pg.keyboard.press('v'); await pg.keyboard.press('Escape'); r = await E('[T.G.phOpen,T.G.s.state,flF()]'); ok('Escape closes it and buys nothing', r == [False, 'play', ['her', None]], r)
    r = await E('''()=>{const G=flS(33,['reaper'],3000);for(let x=20;x<innerWidth;x+=70)for(let y=80;y<innerHeight-150;y+=50)G.tap(x,y);for(const c of ['KeyH','KeyJ','KeyR','KeyF','KeyT','KeyG','Enter','Space','Digit6']){dispatchEvent(new KeyboardEvent('keydown',{code:c}));dispatchEvent(new KeyboardEvent('keyup',{code:c}))}return [flF(),flM(),G.s.state]}'''); ok('no tap on the field and no key of the fight buys an aircraft', r == [['reaper', None], 3000, 'play'], r)
    r = await E('''()=>{const G=flS(33,['her','reaper'],3000);T.run(500);const b=flC(1);b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));flHit(1);G.hud();const same=flC(1)===b;dispatchEvent(new PointerEvent('pointerup'));return same}'''); await pg.wait_for_timeout(120); r2 = await E("()=>{T.G.hud();return flC(1).classList.contains('plus')}"); ok('a card is not swapped under the finger that presses it', r and r2, [r, r2])
    r = await E('''()=>{const G=flS(33,['her'],3000);document.getElementById('pz').click();const a=G.flTrade(1,'her');G.flShow(1);const p=G.phOpen;document.getElementById('dgo').click();flWin();return [a,p,G.flTrade(1,'her'),G.flTrade(7,'her'),G.flTrade(1,'xx')]}'''); ok('nothing is sold in a pause, after a stage, or that does not exist', r == [False] * 5, r)
    r = await E('''()=>{const G=flS(33,['her'],3000);G.flShow(1);G.start(34);return [G.phOpen,G.flPick,G.s.state,flSee('#phO')]}'''); ok('another stage closes the page', r == [False, None, 'play', False], r)
    await E("()=>{const G=T.G;G.HOOK.leave.forEach(f=>f());Object.assign(G.sh.own,G.shZero());Object.assign(G.bd.own,G.bdZero());G.maxL=1;G.start(1)}")
