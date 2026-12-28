"""Thorough check of the game in a real browser (Chromium through Playwright).

    pip install playwright && playwright install chromium
    python3 tests/test_game.py            # everything
    python3 tests/test_game.py only=air    # one feature file, tests/feature_air.py
    python3 tests/test_game.py quick      # skips the full playthroughs
"""
import asyncio, functools, glob, http.server, json, os, re, sys, threading
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/index.html'
SEED = int(os.environ.get('SEED', 1))   # same luck on every run, so a failure can be repeated; try others with SEED=2
fails, count = [], 0
only = next((a[5:] for a in sys.argv if a.startswith('only=')), '')   # only=<name> runs tests/feature_<name>.py alone
def ok(name, cond, info=''):
    global count; count += 1
    print(('  ok   ' if cond else '  FAIL ') + name, info if info != '' else '', flush=True)
    if not cond: fails.append(name)

# helpers inside the page: an empty field, one chosen enemy, and "run until"
JS = '''window.T=(()=>{const G=__game,clear=()=>{G.s.ens.length=0;G.s.queue.length=0;G.s.queue.push({k:'rifle',t:1e9})};
const keep=()=>{if(G.s.queue[0])G.s.queue[0].t=1e9};
const run=(n,f)=>{for(let i=0;i<n;i++){keep();G.tick(1/60);if(f&&f())return i;}return -1};
// bdLend = false: no lent base (build.js), so a feature is tested without a wall in the way
// even: the stage has strength 1, whatever its k in ST says; the bots play with the real one
// stages 1 to 10 have no aircraft of their own since the fleet (fleet.js): the setup places a heron there, because most checks of a rule need one. G.start(L) alone shows what the player gets
// auto = false: the heron gives no orders and does not take off by itself unless the test asks for it
const field=(L,d=1,auto=false)=>{G.auto=G.wing=auto;G.diff=d;G.even=true;G.bdLend=false;G.start(L);G.bdLend=true;clear();if(L<11&&!G.flIds().length)G.flSet(['her']);return G.s};
const foe=(k,x,o={})=>{G.spawn(k);const e=G.s.ens[G.s.ens.length-1];Object.assign(e,{x},o);return e};
// fleet('her','reaper'): what stands in the two places, as if the stage had begun with it; none = an empty fleet. again(i, kind): a new one for place i, for as much gold as it takes
const fleet=(...ks)=>G.flSet(ks),again=(i,k='her')=>{G.bd.now.m+=5000;const r=G.flTrade(i,k);G.bd.now.m=100;return r};
// need('reaper2'): that aircraft stands in the fleet, ready to take off. A heron that has not flown yet makes room for it. Two places: a third one is an error of the test
const KIND={her2:'her',reaper2:'reaper',tb22:'tb2'},need=id=>{if(G.flHas(id))return;const k=KIND[id]||id;let i=[0,1].find(i=>!G.fleet[i]);if(i===undefined)i=[0,1].find(i=>G.fleet[i].id==='her'&&!G.s.her);if(i===undefined||G.s.level<6&&i)throw Error('no place for '+id);
  const m=G.bd.now.m;G.bd.now.m=1e5;G.flTrade(i,k);G.bd.now.m=m;if(!G.flHas(id))throw Error(id+' has another key');if(id==='her')G.herT=1;else G.pnF[id].T=1};
// arms('mortar', ...): buys arms of the base (arms.js) at their first level, as a player does, and leaves the purse, the tip and the texts as they were. arms(): the artillery that came free up to 26 Dec 2026
const arms=(...l)=>{if(!l.length)l=['mortar','cannon','long'].filter((k,i)=>G.s.level>=[21,25,31][i]);const m=G.bd.now.m,t=document.getElementById('tip'),k=[t.hidden,t.textContent];for(const q of l)if(!G.bd.now[q]){G.bd.now.m=1e5;G.bdBuy(q)}G.bd.now.m=m;[t.hidden,t.textContent]=k;G.pops.length=0;G.hud()};
const bare=()=>{G.s.houses.length=0;[...G.s.cells].forEach(c=>G.kill(c))};
return {G,clear,run,field,foe,bare,arms,fleet,again,need}})()'''
PLAY = open(os.path.join(ROOT, 'tests', 'bot.js')).read()   # the players, shared with tests/sim.js
# Phones (up to 560 px wide or 480 high, phone.js): the cards are in trays that a button of the dock opens, and what can be bought is in the shop behind the gold.
async def reach(q, sel):
    """Bring a card or a tab on the screen the way a player does. Returns what to tap. On larger screens nothing is in the way."""
    k = await q.evaluate("""s=>{const G=__game;if(!G.phone())return '';const m=/data-(?:bd|sh)="?(\\w+)/.exec(s),t=/data-tab="?(\\w+)/.exec(s);if(m&&m[1]!=='esc')return 'buy '+m[1];
      const g=t?t[1]:document.querySelector('#bot '+s)?.closest('.grp')?.dataset.g;return g&&!(G.phOn&&G.bar===g)?'tray '+g:t?'open':''}""", sel)
    if k.startswith('tray'): await q.tap(f'[data-tab={k[5:]}]') if await q.evaluate('navigator.maxTouchPoints>0') else await q.click(f'[data-tab={k[5:]}]')
    if k.startswith('buy'):
        if not await q.evaluate('__game.phOpen'): await q.click('#phG')
        await q.click('[data-part=%s]' % ('base' if await q.evaluate("k=>k in __game.BDI", k[4:]) else 'air' if re.match(r'd\d', k[4:]) else 'planes')); return f'[data-buy={k[4:]}]'
    return sel
async def shut(q):
    if await q.evaluate('__game.phOpen'): await q.click('#phX')
# everything that is on the screen of a phone right now: top row, dock, and the open tray or the shop. Returns what is wrong
PHFIT = '''()=>{const G=__game,out=[],R=e=>e.getBoundingClientRect(),vis=e=>e.offsetWidth>0,name=e=>e.id||e.dataset.tab||e.dataset.buy||e.dataset.kind||(e.dataset.place?'place '+e.dataset.place:'')||(e.dataset.fl?'plus '+e.dataset.fl:'')||e.dataset.part||e.dataset.gu||e.dataset.i||e.textContent.trim().slice(0,12);G.hud();
  const hit=(l,why)=>{for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=R(l[i]),b=R(l[j]);if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push(why+' '+name(l[i])+' '+name(l[j]))}};
  const inside=(e,a,q)=>{for(const x of e.querySelectorAll(q)){const r=R(x);if(r.width&&(r.left<a.left-1||r.right>a.right+1||r.top<a.top-1||r.bottom>a.bottom+1))out.push('cut '+name(e)+' '+(x.textContent||x.className||x.parentNode.className))}};
  const screen=(e,min)=>{const r=R(e);if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)out.push('out '+name(e));if(r.width<min||r.height<min)out.push('small '+name(e)+' '+Math.round(r.width)+'x'+Math.round(r.height))};
  if(G.phOpen){const l=[...document.querySelectorAll('#phO button')].filter(e=>vis(e)&&getComputedStyle(e).visibility==='visible');for(const e of l){e.scrollIntoView({block:'nearest'});screen(e,44);if(e.scrollWidth>e.clientWidth+2)out.push('text '+name(e));if(e.closest('#phL2')&&!e.closest('.ask')){inside(e,R(e),'b,.g,.p,.lv i,canvas,.ph');hit([...e.children],'over in '+name(e)+':')}}hit(l.filter(e=>!e.closest('#phL2')),'over');hit(l.filter(e=>e.closest('#phL2')),'over');return out}
  const top=[...document.querySelectorAll('#top>*')].filter(vis),dock=[...document.querySelectorAll('#tabs button')].filter(vis),g=innerHeight-G.scale.band*G.scale.s;
  top.forEach(e=>screen(e,32));dock.forEach(e=>{screen(e,40);if(e.scrollWidth>e.clientWidth+9)out.push('text '+name(e))});hit([...top,...dock],'over');
  for(const e of dock){const r=R(e);if(r.top<g&&g-r.bottom<2.2*G.scale.s)out.push('ground or soldiers hidden by '+name(e));if(r.top<g&&r.right>innerWidth/2&&g-r.bottom<6*G.scale.s-1)out.push('enemy side covered by '+name(e))}
  const m=document.getElementById('map'),c=document.getElementById('bdGold');if(m.offsetWidth<60||m.offsetHeight<36)out.push('map');if(!vis(c)||c.scrollWidth>c.clientWidth+1||c.textContent.trim()!==String(G.bd.now.m))out.push('gold');
  if(G.phOn){const q=document.querySelector('#row .grp:not([hidden])'),l=[...q.querySelectorAll('.card')],t=R(document.getElementById('row'));if(!l.length)out.push('empty');screen(document.getElementById('row'),40);hit(l,'over');if(new Set(l.map(e=>Math.round((R(e).bottom)/9))).size>1&&l.length<2)out.push('rows');
    hit([document.getElementById('row'),...top,...dock],'tray over');for(const e of l){e.scrollIntoView({block:'nearest',inline:'center'});screen(e,60);const r=R(e);if(r.left<t.left||r.right>t.right)out.push('card out of the tray '+name(e));inside(e,r,'.nm,em,.km,.shs b,.rk svg,.pm b,.ms b,.fl b');const n=e.querySelector('.nm'),k=e.querySelector('em');if(k&&vis(k)&&R(k).bottom>R(n).top+1)out.push('label on name '+name(e));const w=e.querySelector('.rk:not([hidden]) svg');if(w&&R(w).width&&vis(k)&&R(w).right>R(k).left+1)out.push('crown on label '+name(e))}
    q.scrollLeft=0;const more=q.scrollWidth-q.clientWidth>4;q.dispatchEvent(new Event('scroll'));if(q.classList.contains('mz')!==more||q.classList.contains('ma'))out.push('no hint that there is more')}
  return out}'''
async def main(quick):
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        async def page(w, h, **k):
            c = await b.new_context(viewport={'width': w, 'height': h}, **k); await c.add_init_script(f"{{let a={SEED};Math.random=()=>{{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}}}"); q = await c.new_page()
            q.on('pageerror', lambda e: errs.append(str(e) + ' ' + (e.stack or '')[:300]))
            await q.goto(URL, wait_until='domcontentloaded'); await q.wait_for_function('self.__game'); await q.evaluate(JS); return q
        pg = await page(1000, 560); E = pg.evaluate

        if not only:
            print('Drones against targets')
            for i, who in enumerate(['bee', 'hammer', 'cluster', 'ghost', 'falcon']):
                r = await E('''i=>["rifle","rpg","shield","jeep","tank","fpv","spy"].map(k=>{let w=0;for(let j=0;j<3;j++){const S=T.field(12);T.bare();T.G.guns.gun=T.G.guns.ciws=T.G.guns.sam=undefined;for(const q in T.G.guns)delete T.G.guns[q];const e=T.foe(k,60,{cd:1e9});if(e.air){e.y=8;e.alt=8;e.sp=0;}const h=e.hp;const d=T.G.launch(i,{e});T.run(1200,()=>{e.cd=1e9;return d.gone});T.run(60);if(e.hp<h)w++;}return k+":"+w})''', i)
                ok(f'{who} damages every target', all(x.endswith(':3') for x in r), ' '.join(r))
            r = await E('''()=>{const f=(i,k)=>{const S=T.field(6);T.bare();const e=T.foe(k,60,{cd:1e9});e.sp=0;const h=e.hp,d=T.G.launch(i,{e});T.run(1200,()=>{e.cd=1e9;return d.gone});return (h-e.hp)/h};return [f(0,'tank'),f(1,'tank'),f(0,'shield'),f(1,'shield')]}''')
            ok('hammer hurts a tank much more than a bee', r[1] > r[0] * 4, [round(x, 2) for x in r])
            ok('a shield stops a bee from the front, not a hammer', r[2] < 1 <= r[3])
            r = await E('''()=>{const S=T.field(6);T.bare();const e=T.foe('tank',60,{cd:1e9});const d=T.G.launch(4,{e});let top=0,n=0;T.run(1500,()=>{const p=d.gone?null:d.b.getPosition();if(d.ammo&&p)top=Math.max(top,p.y);n=Math.max(n,T.G.bombs.filter(b=>b.m).length);return d.gone});return [top,n,d.ammo]}''')
            ok('falcon climbs, fires 3 missiles, then dives', r[0] > 11 and r[1] == 3 and r[2] == 0, r)

            print('Houses')
            r = await E('''()=>[0,1,2,3].map(i=>[0,1].map(fl=>{let w=0;for(let k=0;k<4;k++){const S=T.field(6);const h=S.houses.find(h=>h.floors===2&&!h.shut);if(!h){k--;continue}const e=T.foe('rifle',h.x+4,{y:fl*4*1.15,st:'hide',hid:99,home:h,cd:1e9,hp:1});const d=T.G.launch(i,{e});let x=0;T.run(1200,()=>{if(!d.gone)x=d.b.getPosition().x;return d.gone});if(x>h.x+1&&e.dead)w++}return w}))''')
            ok('bee, hammer, cluster and ghost fly in by door and window', r == [[4, 4]] * 4, r)
            r = await E('''()=>{const S=T.field(1),h=S.houses[0],o=h.g['0,2'];let k=0;while(o.fixed&&k<12){S.charge[1]=1;const d=T.G.launch(1,{x:h.x+.6,y:2.9});T.run(900,()=>d.gone);k++}return [k,h.left]}''')
            ok('a wall needs 2 or more hammers', 2 <= r[0] <= 4, r)
            r = await E('''()=>{const S=T.field(6);T.run(400);return S.houses.every(h=>h.left===undefined||h.left>.99)&&S.cells.every(c=>c.fixed)}'''); ok('untouched houses stay up', r)
            r = await E('''()=>{for(let k=0;k<30;k++){const S=T.field(6),h=S.houses.find(h=>h.shut);if(!h)continue;const e=T.foe('rifle',h.x+4,{st:'hide',hid:99,home:h,cd:1e9});let n=0;while(!e.dead&&n<6){S.charge[0]=1;const d=T.G.launch(0,{e});T.run(900,()=>d.gone);n++}return n}}''')
            ok('shut door: first drone breaks it, a later one gets in', r and 2 <= r <= 4, r)

            print('Heron and fog')
            r = await E('''()=>{const S=T.field(2),e=T.foe('rifle',70,{sp:0,cd:1e9});T.run(30);const a=T.G.seen(e);T.G.scout(66);T.run(600);const b=T.G.seen(e);T.G.scout(10);T.run(600);return [a,b,T.G.seen(e),T.G.s.her.x]}''')
            ok('enemy hidden, then revealed by the heron, then hidden again', r[:3] == [False, True, False], r)
            # no houses: a wall between them can keep the shooters from ever seeing the heron
            # msl = 0: with its own missiles the heron now wins this fight; this check is about falling. Since the fleet (fleet.js) no aircraft comes back for free: another one is bought
            # pin = 1: it stays at its normal height; since evade.js it climbs out of their reach (tests/feature_evade.py)
            r = await E('''()=>{const S=T.field(4);T.bare();T.foe('rpg',60,{sp:0});T.foe('jeep',63,{sp:0});T.G.scout(60);T.G.s.her.msl=0;T.G.s.her.pin=1;const n=T.run(60*90,()=>!T.G.s.her);const a=T.G.s.herT;T.G.wing=true;T.run(60*60);const b=[T.G.s.her,T.G.flIds().length];const c=T.again(0),d=T.G.s.herT;T.run(60*20,()=>T.G.s.her);return [n>0,...b,c,d,T.G.s.herT,!!T.G.s.her]}''')
            ok('heron can be shot down, does not come back by itself, and another one can be bought', r == [True, None, 0, True, 0, 1, True], r)

            print('Heron missiles')
            # window.H(L, x, auto): heron parked at x, no houses, no base guns. mis() = its missiles in flight. watch() counts launches and the gaps between them.
            # pin: it holds its normal height, so that they keep shooting at it; the climb has its own checks in tests/feature_evade.py
            await E('''()=>{const G=T.G;window.heronAt=(L,x=60,auto=false,d=1)=>{T.field(L,d,auto);T.bare();for(const q in G.guns)delete G.guns[q];G.scout(x);const h=G.s.her;h.x=x;h.y=12.9;h.vx=0;h.pin=1;if(auto)h.think=1e9;return h};
              window.mis=()=>G.bombs.filter(b=>b.her);window.watch=(n,f)=>{const seen=new Set(),at=[],on=[];T.run(n,()=>{for(const b of mis())if(!seen.has(b)){seen.add(b);at.push(G.now);on.push(b.e)}return f&&f()});return {n:at.length,gap:Math.min(...at.slice(1).map((t,i)=>t-at[i])),on}}}''')
            r = await E("()=>{const a=heronAt(6).msl;T.G.s.her.msl=1;T.G.s.her.hp=0;T.G.damage(T.G.s.her,1);T.again(0);T.run(60*30,()=>!T.G.s.her&&T.G.s.herT===1);T.G.scout(40);return [a,T.G.s.her.msl]}"); ok('4 missiles on every launch, also the one bought after it was shot down', r == [4, 4], r)
            r = await E("()=>[false,true].map(a=>{const h=heronAt(8,60,a),e=T.foe('rpg',62,{sp:0});const w=watch(60*12,()=>e.dead);return [e.dead||false,w.n,w.on[0]===e,h.msl,T.G.s.drones.length]})"); ok('it shoots back at the shooter by itself, automatic and manual', r == [[True, 1, True, 3, 0]] * 2, r)
            r = await E("()=>[1,0].map(hit=>{const h=heronAt(8),e=T.foe('rpg',62,{sp:0,cd:1e9});let s;do{T.G.shots.length=0;T.G.shoot(e,62,1.3,h,true);s=T.G.shots[0]}while(!!s.d!==!!hit);T.run(1);return [h.foe===e,mis().length]})"); ok('a miss counts as an attack just like a hit', r == [[True, 1]] * 2, r)
            r = await E("()=>{const h=heronAt(8);['rifle','rpg','jeep','tank'].forEach((k,i)=>T.foe(k,58+i*2,{sp:0,cd:1e9}));const w=watch(60*8);return [w.n,h.msl]}"); ok('nobody shoots at it: no missile, even with enemies under it', r == [0, 4], r)
            r = await E("()=>{const h=heronAt(8),e=T.foe('rifle',55,{sp:0});T.G.launch(0);const d=T.G.s.drones[0];d.hp=1e9;d.tx=50;d.ty=8;const w=watch(60*6);return [T.G.s.stat.s>0,w.n,h.msl]}"); ok('an enemy shooting at another drone is not its business', r == [True, 0, 4], r)
            r = await E("()=>{const h=heronAt(8);h.hp=h.max=1e9;const e=T.foe('boss',62,{sp:0,hp:1e9});const w=watch(60*12);return [w.n,w.gap,h.msl]}"); ok('at most one missile every 1.6 s, and never more than 4', r[0] == 4 and r[1] >= 1.59 and r[2] == 0, r)
            r = await E("""()=>['rpg','jeep','tank','boss'].map(k=>{const h=heronAt(8);h.hp=h.max=1e9;const e=T.foe(k,66,{sp:0});let bad=0,max=0;T.run(60*15,()=>{h.mcd=0;h.msl=4;const f=mis().filter(b=>b.e===e),q=f.map(b=>b.pow*(e.veh?b.vm:1));max=Math.max(max,f.length);if(!e.dead&&q.length&&q.slice(0,-1).reduce((a,b)=>a+b,0)>=e.hp)bad++;return e.dead});return [bad,max]})"""); ok('never more in flight than the kill needs, even with no pause between shots', all(x[0] == 0 for x in r) and r[0][1] == 1 and r[1][1] == 1 and r[2][1] in (2, 3) and r[3][1] > 3, r)
            r = await E("()=>[8,10,12].map(L=>['rpg','jeep','tank'].map(k=>{const h=heronAt(L);h.hp=h.max=1e9;const e=T.foe(k,64,{sp:0});const w=watch(60*20,()=>e.dead);return e.dead?w.n:-1}))"); ok('one kills an rpg soldier or a jeep, two or three kill a tank', all(x[:2] == [1, 1] and x[2] in (2, 3) for x in r), r)
            r = await E("()=>{const f=L=>{heronAt(L);T.G.up=Object.fromEntries(Object.keys(T.G.up).map(k=>[k,0]));const a=T.G.MSL.pow();T.G.up.pow=1;return [a,T.G.MSL.pow()/a]};return [f(1),f(11)]}"); ok('missile power grows with the stage and the power upgrade', abs(r[0][0] - 190) < 1e-6 and abs(r[1][0] - 304) < 1e-6 and r[0][1] > 1.1, r)
            r = await E("()=>{const h=heronAt(8),e=T.foe('rpg',62,{sp:0,cd:1e9});h.mcd=1;T.G.shoot(e,62,1.3,h,true);T.G.hurt(e,1e9,60,1);const w=watch(300);return [w.n,h.foe,h.msl]}"); ok('never at a dead enemy', r == [0, None, 4], r)
            r = await E("()=>{const h=heronAt(8),e=T.foe('rpg',62,{sp:0,cd:1e9});T.G.shoot(e,62,1.3,h,true);T.run(1);const a=mis().length;T.G.hurt(e,1e9,60,1);const e2=T.foe('jeep',56,{sp:0,cd:1e9});T.G.shoot(e2,56,1.3,h);const w=watch(240);return [a,w.on.includes(e2),mis().length,h.msl]}"); ok('target dies under a missile in flight: it burns out, the next attacker gets its own', r == [1, True, 0, 2], r)
            r = await E("()=>{const h=heronAt(8),e=T.foe('rpg',62,{sp:0,cd:1e9});T.G.shoot(e,62,1.3,h,true);h.hp=0;T.G.damage(h,1);const w=watch(60);return [h.dead,w.n]}"); ok('a heron that was shot down does not fire', r == [True, 0], r)
            r = await E("()=>{const h=heronAt(8);h.hp=h.max=1e9;const e=T.foe('boss',62,{sp:0,hp:1e9,cd:1e9});h.mcd=3.6;T.G.shoot(e,62,3,h);const a=watch(240).n;const b=[h.foe,h.msl];h.mcd=0;return [a,...b,watch(240).n]}"); ok('a few seconds after the last shot it stops', r == [0, None, 4, 0], r)
            r = await E("""()=>{const go=(x,m,s)=>{const h=heronAt(8,x);h.tx=x;h.msl=m;T.run(s*60);return h.msl};const h=heronAt(8,10);h.msl=0;const n=T.run(900,()=>h.msl===1);return [n/60,go(10,0,21),go(10,0,60),go(10,4,30),go(40,1,30),go(22,0,30)]}"""); ok('reloads one every 10 s over the base only, up to 4', 9.9 < r[0] < 10.1 and r[1:] == [2, 4, 4, 1, 0], r)
            r = await E("""()=>{const h=heronAt(8);h.hp=h.max=1e9;T.foe('boss',62,{sp:0,hp:1e9});let pops=new Set(),tipAt=-1;T.run(60*12,()=>{T.G.pops.filter(p=>p.s==='الهيرون عم يدافع عن حالو').forEach(p=>pops.add(p));if(tipAt<0&&document.getElementById('tip').textContent.startsWith('خلصوا صواريخ الهيرون'))tipAt=h.msl});return [pops.size,tipAt,document.getElementById('tip').textContent]}"""); ok('one label per sortie, and a tip when the last one is gone', r == [1, 0, 'خلصوا صواريخ الهيرون. رجّعو فوق القاعدة ليتسلّح'], r)
            r = await E("()=>{const p=()=>{T.G.hud();return document.querySelectorAll('#her .ms b.f').length},a=[];const h=heronAt(8);for(const m of [4,3,2,1,0]){h.msl=m;a.push(p())}h.msl=2;h.hp=0;T.G.damage(h,1);a.push(p());T.again(0);a.push(p());T.run(60*30,()=>!T.G.s.her&&T.G.s.herT===1);a.push(p());return [a,document.querySelectorAll('#her .ms b').length]}"); ok('the card shows the missiles left, none while it is down or the next one gets ready, 4 when ready', r == [[4, 3, 2, 1, 0, 0, 0, 4], 4], r)
            r = await E("()=>{const P=CanvasRenderingContext2D.prototype,o=P.roundRect;let n=0;P.roundRect=function(x,y,w,...q){if(Math.abs(w-.84)<1e-9&&q[0]===.2)n++;return o.call(this,x,y,w,...q)};const c=m=>{const h=heronAt(8,50);h.msl=m;const e=T.foe('spy',54,{sp:0,cd:1e9});T.run(2);T.G.view(52);n=0;T.G.draw();return n};try{return [4,3,1,0].map(c)}finally{P.roundRect=o}}"); ok('missiles are drawn under our heron only, as many as are left', r == [4, 3, 1, 0], r)
            r = await E("()=>{const h=heronAt(8),e=T.foe('rpg',62,{sp:0,cd:1e9});T.G.shoot(e,62,1.3,h,true);T.run(1);const a=mis().length;T.field(8);T.G.scout(40);T.run(5);return [a,T.G.bombs.length,T.G.s.her.msl,T.G.s.her.foe]}"); ok('a restart clears missiles in flight and refills', r == [1, 0, 4, None], r)
            r = await E("()=>{const h=heronAt(8);h.hp=h.max=1e9;const e=T.foe('rpg',62,{sp:0});T.G.s.queue.length=0;for(let i=0;i<1200&&T.G.s.state==='play';i++)T.G.tick(1/60);const s=T.G.s.state;for(let i=0;i<120;i++)T.G.tick(1/60);T.G.draw();return [s,e.dead||false]}"); ok('a missile that ends the stage wins it cleanly', r == ['won', True], r)
            r = await E("()=>{const h=heronAt(8);h.hp=h.max=1e9;for(let i=0;i<5;i++)T.foe('rpg',58+i,{sp:0,hp:1e9});T.run(60*400);const S=T.G.s.stat;return [S.s,S.h/S.s]}"); ok('shots at the heron still hit about 30%', r[0] > 300 and .26 < r[1] < .31, r)

            print('Heron command')
            r = await E('''()=>{const f=(L,list,x=60)=>{T.field(L);T.bare();__game.auto=true;list.forEach((k,i)=>{const e=T.foe(k,60+i*.6,{sp:0,cd:1e9});if(e.air){e.y=8;e.alt=8}});T.G.scout(x);T.G.s.her.x=x;T.G.s.her.y=12.9;let first=null;T.run(150,()=>{first=T.G.s.drones[0]?.i;return first!==undefined});return first??-1};
              return {rifle:f(6,['rifle']),tank:f(6,['tank']),jeep:f(6,['jeep']),boss:f(6,['boss']),shield:f(6,['shield']),fpv:f(6,['fpv']),spy:f(6,['spy']),crowd:f(6,['rifle','rifle','rifle','rifle','rifle']),far:f(6,['tank'],25)}}''')
            ok('it picks the right drone for each target, and only inside its zone', r == dict(rifle=0, tank=1, jeep=1, boss=1, shield=4, fpv=0, spy=3, crowd=2, far=-1), r)
            r = await E('''()=>{T.field(6);T.bare();__game.auto=false;T.foe('rifle',60,{sp:0,cd:1e9});T.G.scout(60);T.run(600);const a=T.G.s.drones.length+T.G.s.stat.k;__game.auto=true;T.run(600);return [a,T.G.s.stat.k]}'''); ok('manual mode gives no orders, automatic does', r == [0, 1], r)
            r = await E('''()=>{T.field(6,1,true);T.bare();T.foe('tank',60,{sp:0,cd:1e9});T.G.scout(60);const n=T.run(3600,()=>T.G.s.stat.k===1);return n/60|0}'''); ok('it finishes a tank by itself', 0 < r < 45, f'{r}s')
            r = await E('''()=>{T.field(6,1,true);T.bare();const e=T.foe('rifle',60,{sp:0,cd:1e9}),e2=T.foe('rifle',68,{sp:0,cd:1e9});T.G.scout(62);T.run(600,()=>T.G.s.drones.some(d=>d.lock&&d.lock.e===e));const d=T.G.s.drones.find(d=>d.lock.e===e);T.G.s.drones.filter(q=>q!==d).forEach(q=>q.lock={e});T.G.hurt(e,1e9,50,1);T.run(90,()=>d.lock&&d.lock.e===e2);return [d.lock&&d.lock.e===e2,T.G.s.act===T.G.s.her,T.G.s.sel]}'''); ok('a drone whose target is gone is sent to another, player keeps the heron', r[0] and r[1], r)
            r = await E('''()=>{T.field(6,1,true);T.bare();T.foe('rifle',58,{sp:0,cd:1e9});const e=T.foe('rifle',68,{sp:0,cd:1e9,focus:true});T.G.scout(62);T.run(600,()=>T.G.s.drones.length);return T.G.s.drones[0].lock.e===e}'''); ok('a target you point at comes first', r)
            print('Base guard')
            # G0(stage, auto): a real start with the take-off on, no houses, no guns, and one harmless soldier far away so that no new wave comes; airborne(): run until the heron is at its post
            await E("""()=>{window.G0=(L,auto=true)=>{const S=T.field(L,1,true);__game.auto=auto;T.bare();for(const k in T.G.guns)delete T.G.guns[k];still('rifle',111,{hp:1e9});return S};
              window.airborne=()=>{T.run(360);return T.G.s.her};window.still=(k,x,o={})=>T.foe(k,x,{sp:0,cd:1e9,...o})}""")
            r = await E("""()=>{const cams=w=>{G0(2);__game.wing=w;const c=[];T.run(900,()=>{c.push(T.G.s.cam)});return c},c0=cams(false),c1=cams(true);G0(2);const a=T.run(300,()=>T.G.s.her)/60;let q=T.G.s;const free=()=>{const q=T.G.s;return q.act===null&&q.follow===null&&!q.her.sel};let f=free();T.run(600,()=>{f=f&&free()});return [a,f,Math.max(...c1.map((v,i)=>Math.abs(v-c0[i]))),T.G.s.her.x,T.G.guard()]}""")
            ok('the heron takes off by itself after about 1 s and holds over the base', .8 < r[0] < 1.3 and 11 < r[3] < 17 and r[4], r)
            ok('it is not selected and the camera does not go with it', r[1] and r[2] < .01, r[1:3])
            # d.rest = 0 on every tick: the player keeps steering. A drone left alone for 2.5 s goes to the aircraft (tests/feature_adopt.py)
            r = await E("""()=>{G0(6);const d=T.G.launch(1);d.tx=60;d.ty=9;const bad=[];T.run(420,()=>{d.rest=0;const q=T.G.s;if(q.act!==d||q.follow!==d||q.sel!==1)bad.push(1)});let sent=false;const e=still('rifle',24,{hp:1e6});T.run(300,()=>{d.rest=0;const q=T.G.s;sent=sent||q.drones.some(o=>o!==d&&o.lock&&o.lock.e===e);if(q.act!==d||q.follow!==d||q.sel!==1)bad.push(2)});const q=T.G.s,x=d.b.getPosition().x;return [bad.length,!!q.her,sent,x>50&&Math.abs(q.cam+innerWidth/Math.max(Math.min(innerWidth/30,innerHeight/19),9.5)*.42-x)<3]}""")
            ok('a drone flown at the front keeps control, card and camera while the guard takes off and sends its own', r == [0, True, True, True], r)
            r = await E("""()=>{const f=(L,k,x)=>{G0(L);airborne();const e=still(k,x);let n=null;T.run(200,()=>{const d=T.G.s.drones[0];if(d)n=[d.i,d.lock.e===e];return d});return n&&n[1]?n[0]:-1};return ['rifle','rpg','shield','jeep','tank','boss','fpv'].map(k=>f(6,k,26))}""")
            ok('the guard picks the right drone for each target by itself', r == [0, 0, 4, 1, 1, 1, 0], r)
            r = await E("""()=>{G0(6);airborne();const [a,b]=T.G.span(),h=T.G.s.her.x;const e=still('tank',b+2.5),e2=still('tank',55);const see=T.G.seen;T.run(400,()=>{e.seen=e2.seen=1e9});const n=T.G.s.drones.length;e.x=4;T.run(200,()=>T.G.s.drones.length);return [a<0,b>h+15,n,T.G.s.drones.length]}""")
            ok('guard zone is from the base out to the end of its view: targets at the front are ignored', r == [True, True, 0, 1], r)
            r = await E("""()=>{G0(6);airborne();const far=still('tank',27),near=still('rifle',17);T.run(200,()=>T.G.s.drones.length);const a=T.G.s.drones[0].lock.e===near;
              G0(6);T.G.scout(45);T.run(600);const n2=still('rifle',40),f2=still('tank',50);T.run(200,()=>T.G.s.drones.length);const b=T.G.s.drones[0].lock.e===f2;
              G0(6);T.G.scout(14);airborne();still('rifle',17);const p=still('tank',27,{focus:true});T.run(200,()=>T.G.s.drones.length);return [a,b,T.G.s.drones[0].lock.e===p]}""")
            ok('closest to the base comes first in guard mode, the tank first at the front, a target you point at before both', r == [True] * 3, r)
            # reserve: enemy with endless health at x, charges frozen at their cap; how many of each type are left at the end
            r = await E("""()=>{const left=(x,lead)=>{G0(6);airborne();const u=T.G.up;u.eye=3;u.cap=0;const S=T.G.s;S.charge.forEach((c,i)=>S.charge[i]=T.G.DR[i].cap);if(lead)T.G.scout(14);const c=[...S.charge],es=[0,1,2,3,4,5].map(i=>still(i%2?'tank':'rifle',x+i*.3,{hp:1e7}));let min=[...S.charge];
                T.run(60*40,()=>{const q=T.G.s;q.charge.forEach((v,i)=>{if(v>c[i])q.charge[i]=c[i];if(v<min[i])min[i]=v});for(let i=0;i<5;i++)q.charge[i]=Math.floor(q.charge[i]+1e-6);es.forEach(e=>{e.hp=1e7})});return min};
                return {free:left(33,false),close:left(24,false),lead:left(33,true)}}""")
            ok('it leaves the player one ready drone of each type that has 2 or more', all(v >= 1 for v in r['free'][:4]) and r['free'][0] < 2 and r['free'][1] < 2 and r['free'][4] < 1, r['free'])
            ok('no reserve for an enemy within 30 m of the base, or when the player leads with the heron', max(r['close'][:4] + r['lead'][:4]) < 1, [r['close'], r['lead']])
            r = await E("()=>{G0(2);airborne();const a=T.G.pace();T.G.scout(14);const b=T.G.pace();T.G.scout(60);T.run(500);T.G.launch(0);return [a,b,T.G.pace()]}"); ok('the guard gives slower orders when left alone, normal ones with the player or at the front', r[0] > r[1] == r[2], r)
            r = await E("""()=>{G0(6,false);airborne();const e=still('rifle',24);T.run(900);const q=T.G.s;return [T.G.guard(),T.G.seen(e),q.drones.length+q.stat.k,T.G.role()]}"""); ok('manual mode: it takes off and watches over the base, no orders, no label', r == [True, True, 0, ''], r)
            r = await E("""()=>{G0(4);airborne();const d=T.G.launch(0);d.tx=50;d.ty=9;d.hp=1e9;T.G.s.her.hp=0;T.G.s.her.dead=true;T.G.scout();const sel=T.G.s.act===d;const n=T.run(600,()=>!T.G.s.her);T.again(0);const t0=T.G.s.herT;const m=T.run(60*30,()=>T.G.s.her)/60;let good=true;T.run(400,()=>{d.rest=0;const q=T.G.s;good=good&&q.act===d&&q.follow===d&&!q.her.sel});return [sel,n>0,t0<.1,m>2.9&&m<3.2,good,T.G.guard()]}""")
            ok('shot down: a new one takes off 3 s after it was bought, over the base by itself, the player keeps their drone', r == [True] * 6, r)
            r = await E("""()=>{G0(4);T.G.scout(14);T.run(300);const h=T.G.s.her;h.vx=0;h.hp=0;h.dead=true;T.run(600,()=>!T.G.s.her);T.again(0);T.run(60*30,()=>T.G.s.her);T.run(120);const q=T.G.s;return [q.her!==h,q.act===q.her,!!q.her.sel]}"""); ok('shot down while the player leads: the new one is not selected', r[0] and not r[1] and not r[2], r)
            r = await E("""()=>{G0(3);T.G.scout(60);T.run(600);const x=T.G.s.her.x;T.G.start(3);const gone=T.G.s.her===null&&T.G.s.act===null&&T.G.s.follow===null;const t=T.run(300,()=>T.G.s.her)/60;T.run(300);return [x>50,gone,t>.8&&t<1.3,T.G.guard(),T.G.s.act===null]}"""); ok('restarting the stage starts the guard again', r == [True] * 5, r)
            r = await E("""()=>{T.field(3);T.run(600);return T.G.s.her===null}"""); ok('tests can keep the heron on the ground', r)
            await E('()=>{G0(1);airborne()}'); await pg.click('#her'); a = await E('(()=>{const q=__game.s;return [q.act===q.her,q.follow===q.her,q.her.sel,__game.guard()]})()'); tp = await pg.inner_text('#tip')
            ok('the card takes the heron over the base, with the steering tip on stage 1', a == [True] * 4 and 'ضلّك كابس' in tp, a)
            await E('()=>{__game.scout(60);T.run(500)}'); await pg.wait_for_timeout(200); lab = await pg.inner_text('#her em'); f = await E('[__game.guard(),__game.s.her.x>50]')
            ok('at the front it leads, label «هجوم»', lab == 'هجوم' and f == [False, True], [lab, f])
            await pg.click('#her'); a = await E('(()=>{const q=__game.s;return [q.act,q.follow,q.her.sel,q.her.tx]})()'); tp = await pg.inner_text('#tip'); await E('T.run(700)'); await pg.wait_for_timeout(200); lab = await pg.inner_text('#her em')
            ok('a second press sends it home and lets it go, label «حماية»', a == [None, None, False, 14] and tp == 'الهيرون رجع يحمي القاعدة' and lab == 'حماية' and await E('__game.guard()&&__game.s.act===null'), [a, lab])
            await pg.keyboard.press('h'); a = await E('__game.s.act===__game.s.her'); await pg.keyboard.press('h'); ok('key H takes it and sends it home the same way', a and await E('__game.s.act===null&&!__game.s.her.sel'))
            await E('()=>{__game.scout(60);T.run(500)}'); bx = await pg.locator('#map').bounding_box(); await pg.mouse.click(bx['x'] + 14, bx['y'] + 15); await E('T.run(700)'); ok('the base end of the mini map puts it in guard mode', await E('__game.guard()&&__game.role()==="حماية"&&__game.s.act===__game.s.her'))
            await E('()=>{__game.auto=false}'); await pg.wait_for_timeout(200); ok('no label in manual mode', await pg.inner_text('#her em') == ''); await E('()=>{__game.auto=true;__game.start(1)}'); ok('stage 1 opens with the tip about the tap', await pg.inner_text('#tip') == 'كبوس عأي عدو، والدرون المناسبة بتروح عليه لحالها')
            print('No stalemates')
            r = await E('''()=>{T.field(6);T.bare();const e=T.foe('rifle',50,{cd:1e9,bold:1}),d=T.G.launch(0);d.hp=1e9;const go=()=>{e.cd=1e9;d.tx=e.x-4;d.ty=8;return e.x<30};return T.run(60*40,go)>0}'''); ok('a hovering drone cannot pin a soldier forever', r)
            r = await E('''()=>{T.field(6);const S=T.G.s,h=S.houses.find(h=>!h.shut)||S.houses[0],e=T.foe('rifle',h.x+4,{st:'hide',hid:15,home:h,cd:1e9}),d=T.G.launch(0);d.hp=1e9;d.lock=null;return T.run(60*60,()=>{e.cd=1e9;d.tx=h.x+4;d.ty=14;return e.st==='march'})>0}'''); ok('a soldier in a house comes out in the end', r)
            r = await E('''()=>{T.field(11);const e=T.foe('spy',50,{cd:1e9});T.G.scout(14);const n=T.run(60*90,()=>e.dead);return n>0}'''); ok('the enemy heron comes within reach even if nobody looks for it', r)
            print('Enemy aircraft and base defences')
            r = await E('''()=>{const S=T.field(5);const e=T.foe('fpv',40);T.run(900,()=>e.dead);return T.G.s.base}'''); ok('an enemy drone that gets through hurts the base', r < 100, r)
            r = await E('''()=>{const S=T.field(5);const e=T.foe('spy',50,{cd:0});T.run(60*25);return [T.G.s.base,e.dead||false]}'''); ok('the enemy heron calls missiles on the base', r[0] < 100 and not r[1], r)
            r = await E('''()=>[[2,0],[3,1],[6,1],[7,2],[9,2],[10,3],[20,3]].every(([L,n])=>{T.field(L);return Object.keys(T.G.guns).length===n})'''); ok('defences arrive at stages 3, 7 and 10', r)
            r = await E('''()=>{let w=0;for(let j=0;j<5;j++){T.field(3);const e=T.foe('rifle',24);T.run(60*25,()=>e.dead);if(e.dead)w++}return w}'''); ok('ground gun mows down soldiers', r == 5, r)
            r = await E('''()=>{let w=0;for(let j=0;j<20;j++){T.field(8);const e=T.foe('fpv',45);T.run(900,()=>e.dead);if(T.G.s.base===100)w++}return w}'''); ok('anti-drone gun stops most enemy drones', 11 <= r <= 20, f'{r}/20')
            r = await E('''()=>{T.field(11);const e=T.foe('spy',50,{cd:1e9});T.G.scout(48);const n=T.run(60*60,()=>e.dead);return n/60|0}'''); ok('air defence shoots down the enemy heron', 3 < r < 50, f'{r}s')
            r = await E('''()=>{T.field(5);const e=T.foe('spy',50,{cd:1e9});T.G.scout(48);T.run(60*20);return e.dead||false}'''); ok('without air defence the enemy heron survives', r is False)
            r = await E('''()=>[3,20].map(L=>{T.field(L);const e=T.foe('rifle',22,{hp:1e6});e.sp=0;T.run(60*20);return 1e6-e.hp|0})'''); ok('defences grow stronger with the stages', r[1] > r[0] * 1.4, r)

            print('Enemy aim')
            r = await E('''()=>{T.field(6);T.bare();for(let i=0;i<6;i++)T.foe('rifle',40+i,{sp:0,hp:1e9,bold:1});let s=0,h=0;for(let k=0;k<60;k++){T.G.s.charge[1]=1;const d=T.G.launch(1);d.hp=d.max=1e9;d.tx=36;d.ty=8;T.run(240);s=T.G.s.stat.s;h=T.G.s.stat.h;if(!d.gone)d.crash=true;T.run(5)}return [s,h,h/s]}''')
            ok('soldiers hit about 30% of the time', r[0] > 500 and .26 < r[2] < .31, [r[0], round(r[2], 3)])

            print('Screens and controls')
            await pg.reload(wait_until='domcontentloaded'); await pg.evaluate(JS)
            await pg.click('#all'); n = await pg.locator('#grid button:not([disabled])').count(); ok('all 40 stages are open', n == 40, n)
            for L in range(1, 41):
                if L > 1: await pg.click('#pz'); await pg.click('#dstg')
                await pg.click(f'#grid [data-l="{L}"]'); s = await E('[__game.s.state,__game.s.level]')
                if s != ['play', L]: ok(f'stage {L} opens from the list', False, s)
            ok('every stage opens from the list', True)
            s = await E('[__game.maxL, Object.values(__game.own).reduce((a,b)=>a+b), Object.values(__game.up).reduce((a,b)=>a+b)]'); ok('jumping ahead lends upgrades without touching real progress', s == [1, 0, 22], s)
            lab = await E('()=>{T.field(2,1,true);T.G.scout(20);T.run(5);return T.G.s.auto}'); await pg.wait_for_timeout(150); await pg.click('#boom'); await pg.wait_for_timeout(120); ok('the button switches command between automatic and manual', lab and not await E('__game.s.auto') and await pg.inner_text('#boom') == 'يدوي'); await pg.click('#boom')
            await pg.click('#pz'); a = await E('__game.s.state'); await pg.wait_for_timeout(450); await pg.click('#dgo'); ok('pause and resume', [a, await E('__game.s.state')] == ['pause', 'play'])
            await pg.click('#snd'); await pg.click('#snd')
            await E('T.field(2)'); await pg.click('#her'); await pg.mouse.move(930, 250); await pg.mouse.down(); await pg.wait_for_timeout(1800); await pg.mouse.up(); x = await E('__game.s.her.x'); ok('holding the screen steers the heron', x > 14, round(x, 1))
            bx = await pg.locator('#map').bounding_box(); await pg.mouse.click(bx['x'] + bx['width'] * .7, bx['y'] + 15); x = await E('__game.s.her.tx'); ok('tapping the mini map sends the heron there', 70 < x < 92, round(x, 1))
            await E('()=>{T.field(2);T.G.scout(30);const e=T.foe("rifle",30,{sp:0,cd:1e9});window.e1=e;T.run(300)}'); await pg.wait_for_timeout(150)
            pos = await E('''()=>{const s=Math.max(Math.min(innerWidth/30,innerHeight/19),9.5),band=Math.max(3.1*s,92);return [(e1.x-__game.s.cam)*s,innerHeight-band-s]}'''); await pg.mouse.click(*pos)
            ok('tapping a revealed soldier sends a drone while the heron stays up', await E('__game.s.drones.some(d=>d.lock&&d.lock.e===e1)&&!!__game.s.her'))
            await E('()=>{T.field(2);const e=T.foe("rifle",30,{sp:0,cd:1e9});window.e1=e;__game.view(30);e.seen=0}'); pos2 = await E('''()=>{const s=Math.max(Math.min(innerWidth/30,innerHeight/19),9.5),band=Math.max(3.1*s,92);__game.tap((e1.x-__game.s.cam)*s,innerHeight-band-s);return __game.s.drones.length}'''); ok('a hidden soldier cannot be targeted', pos2 == 0)
            await E('T.field(5)'); await pg.keyboard.press('2'); await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(900); await pg.keyboard.up('ArrowRight'); x = await E('__game.s.act.b.getPosition().x'); ok('keyboard launches and steers', x > 9, round(x, 1))
            await pg.keyboard.press('Space'); await pg.wait_for_timeout(150); ok('the blast key sets the drone off', await E('__game.s.act===null'))
            await E('T.field(5)'); await pg.keyboard.press('5'); await pg.keyboard.down('Space'); [await pg.keyboard.down('Space') for _ in range(4)]; await pg.keyboard.up('Space'); await pg.wait_for_timeout(120); ok('Space held down fires the falcon rockets only', await E('!!__game.s.act&&__game.s.act.ammo===0'))
            await E('T.field(5)'); await pg.keyboard.press('5'); await pg.wait_for_timeout(200); lab = await pg.inner_text('#boom'); await pg.click('#boom'); await pg.wait_for_timeout(60); ok('falcon button fires rockets first, drone survives', lab == 'صواريخ' and await E('!!__game.s.act&&__game.s.act.ammo===0'), lab)
            await E('()=>{T.field(1);__game.s.queue.length=0;T.run(200)}'); await pg.wait_for_selector('#ups button'); ok('winning shows 3 upgrades', await pg.locator('#ups button').count() == 3); n0 = await E('[Object.values(__game.own).reduce((a,b)=>a+b), Object.values(JSON.parse(localStorage.getItem("drone-swarm")).up).reduce((a,b)=>a+b)]'); ok('closing the page on the win screen keeps an upgrade', n0 == [1, 1], n0); await pg.wait_for_timeout(450); await pg.click('#ups button >> nth=1'); n1 = await E('Object.values(__game.own).reduce((a,b)=>a+b)'); ok('picking another one swaps it, it does not add', n1 == 1, n1)
            await pg.evaluate('__game.diff=2'); await E('__game.stages()'); await pg.click('#stg .df button >> nth=2'); await pg.reload(wait_until='domcontentloaded'); s = await pg.evaluate('[__game.maxL,Object.values(__game.own).reduce((a,b)=>a+b)]'); d = await pg.locator('#menu .df [aria-pressed=true]').inner_text(); ok('progress, upgrade and difficulty survive a reload', s == [2, 1] and d == 'صعب', [s, d])
            await pg.evaluate(JS); await E('()=>{T.field(2);T.foe("tank",9,{sp:0});for(let i=0;i<9;i++)T.foe("rifle",12,{sp:0});T.run(60*90,()=>__game.s.state!=="play")}'); ok('losing the base ends the stage', await E('__game.s.state') == 'lost' and await pg.is_visible('#dgo')); await pg.wait_for_timeout(450); await pg.click('#dgo'); ok('retry works', await E('__game.s.state') == 'play')

            print('Layouts')
            for w, h, touch in [(1280, 720, 0), (700, 640, 0), (844, 390, 1), (667, 375, 1), (390, 780, 1), (360, 640, 1)]:
                q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); bad = []
                CHECK = '''sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').filter(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON'}).map(e=>e.id||e.textContent.slice(0,14))'''
                bad += await q.evaluate(CHECK, '#menu button,#menu h1'); await q.evaluate('__game.stages()'); bad += await q.evaluate(CHECK, '#stg button')
                await q.evaluate('()=>{T.field(8,1,true);T.run(200);__game.draw()}'); await reach(q, '#her'); await q.wait_for_timeout(250); bad += await q.evaluate(CHECK, '#top>*,#bot button'); 
                bad += await q.evaluate("()=>{const c=document.querySelector('#her').getBoundingClientRect(),b=[...document.querySelectorAll('#her .ms b')].map(e=>e.getBoundingClientRect());return b.length===4&&b.every(r=>r.width>=3&&r.height>=8&&r.left>=c.left&&r.right<=c.right&&r.top>=c.top&&r.bottom<=c.bottom)?[]:['missile pips']}")
                small = await q.evaluate("[...document.querySelectorAll('#bot button,#top button')].filter(e=>e.offsetWidth&&(e.offsetWidth<40||e.offsetHeight<40)).length")
                if not await q.evaluate("(()=>{const e=document.querySelector('#her em'),a=e.getBoundingClientRect(),b=e.parentNode.getBoundingClientRect();return e.textContent==='حماية'&&a.left>=b.left&&a.right<=b.right&&a.width>15&&parseFloat(getComputedStyle(e).fontSize)>=11})()"): bad.append('guard label')
                if touch:
                    await q.tap('#her'); await q.wait_for_timeout(100)
                    if not await q.evaluate('__game.s.her&&__game.s.act===__game.s.her'): bad.append('touch')
                ok(f'{w}x{h}: nothing cut off, buttons easy to tap', not bad and not small, bad); await q.context.close()

        if not only:
            # iPhone 13 Pro inside the Claude app, with the home bar: the controls must never cover the ground (owner's screenshots, 26 Dec 2026)
            for w, h, ins in ((390, 743, 34), (750, 312, 21), (1000, 560, 0)):
                c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); q = await c.new_page()
                await (await c.new_cdp_session(q)).send('Emulation.setSafeAreaInsetsOverride', {'insets': {'bottom': ins, 'bottomMax': ins}})
                await q.goto(URL, wait_until='domcontentloaded'); await q.wait_for_function('self.__game')
                r = await q.evaluate("[1,6,20,21,31,40].map(L=>{__game.start(L);const S=__game.scale;const g=innerHeight-S.band*S.s;return Math.round(Math.min(...[...document.querySelectorAll(__game.phone()?'#tabs button':'#tabs')].filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect();return Math.max(r.top-g,__game.phone()?g-r.bottom:-1e9)})))})")
                ok(f'{w}x{h} with a home bar of {ins}: no control covers the ground', min(r) >= (-2 if w == 1000 else 0), r); await c.close()   # a wide screen keeps its field of 92 px: 2 px of the card edge, as before
        for f in sorted(glob.glob(os.path.join(ROOT, 'tests', 'feature_*.py'))):
            name = os.path.basename(f)[8:-3]
            if only and only != name: continue
            print(f'Feature: {name}'); m = {}; exec(compile(open(f).read(), f, 'exec'), m)
            await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game'); await E(JS); await m['test'](pg, page, E, ok)
        if not quick:
            print('Full playthroughs: 40 stages x 3 difficulties, the good player of tests/bot.js. Medium in the browser, the rest in tests/sim.js')
            tot = [0, 0]; worst = (0, 1, 0); kinds = set()
            async def node(who, D, part):                          # the same players and the same game, without a browser: tests/sim.js
                q = await asyncio.create_subprocess_exec('node', os.path.join(ROOT, 'tests', 'sim.js'), who, str(D), part, '1', env={**os.environ, 'JSON': '1', 'SEED': str(SEED)}, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
                t = (await q.communicate())[0].decode(); l = [json.loads(x[5:]) for x in t.split('\n') if x.startswith('GAME ')]
                if q.returncode: ok(f'the simulator runs ({who}, {part})', False, t[-400:])
                return l
            async def war(who, D, browser=False):                  # 40 stages; every game must end by itself; returns the results
                games = [await E(PLAY, [L, D, who]) for L in range(1, 41)] if browser else sum(await asyncio.gather(node(who, D, '1-23'), node(who, D, '24-40')), [])
                ok(f'{who}: 40 games played on difficulty {D}', [r['L'] for r in games] == list(range(1, 41))); out = []
                for r in games:
                    L = r['L']; out.append(r)
                    if r['bad'] or r['state'] not in ('won', 'lost'): ok(f'stage {L} difficulty {D} finishes cleanly ({who})', False, r)
                print('   ', ['easy', 'medium', 'hard'][D], who, ' '.join(f"{r['L']}:{r['state'][0]}{r['base']}" for r in out), flush=True); return out
            won = lambda rs, a=1, b=40: sum(r['state'] == 'won' for r in rs if a <= r['L'] <= b)
            good = []
            for D in range(3):
                good.append(await war('good', D, D == 1)); ok(f'all 40 stages finish on difficulty {D}', True)
                for r in good[D]: tot[0] += r['s'] * (r['L'] < 21); tot[1] += r['h'] * (r['L'] < 21); worst = max(worst, (r['slow'], r['L'], D)); kinds |= set(r['kinds'])
            ok('enemy hit rate over all games', .2 < tot[1] / tot[0] < .31, round(tot[1] / tot[0], 3)); ok('every enemy type appeared', len(kinds) >= 9, sorted(kinds))
            again = (await E(PLAY, [worst[1], worst[2], 'good']))['slow'] if worst[0] >= 34 else worst[0]   # really slow is slow twice; a busy machine is not
            ok('999 of 1000 physics ticks under 34 ms, on the slowest stage', min(worst[0], again) < 34, [worst, again])
            # one game a stage, so the limits are wide; the exact shares are in README.md, measured with tests/sim.js
            print('Balance'); off, careless, lead = [await war(w, 1) for w in ('off', 'careless', 'lead')]
            n = [won(off, 1, 20), won(off, 21, 40)]; ok('medium, hands off: the war is lost (at most 6 of the first 20 stages, 1 of the last 20)', n[0] <= 6 and n[1] <= 1, n)
            n = [won(careless, 1, 20), won(careless, 21, 40)]; ok('medium, slow and careless: about half of the first 20 stages, a few of the last 20', 4 <= n[0] <= 15 and 1 <= n[1] <= 12, n)
            n = [won(lead, 1, 20), won(lead, 21, 40)]; ok('medium, leading one aircraft: most of the first 20, two thirds of the last 20', n[0] >= 12 and 9 <= n[1] <= 19, n)
            n = [won(good[1], 1, 20), won(good[1], 21, 40)]; ok('medium, a good player can win everywhere', n[0] >= 18 and n[1] >= 17, n)
            n = [won(good[0]), won(good[2])]; ok('a good player wins on easy, and can win on hard', n[0] >= 38 and n[1] >= 26, n)
            long = [r for q in [*good, off, careless, lead] for r in q if r['state'] == 'won' and not 30 <= r['secs'] <= 390]; ok('a stage that is won takes between half a minute and six and a half', not long, long[:3])
        ok('no script errors', not errs, errs[:3]); await b.close()
    print(f'\n{count - len(fails)}/{count} passed' + (', FAILED: ' + ', '.join(fails) if fails else '')); sys.exit(bool(fails))
asyncio.run(main('quick' in sys.argv or bool(only)))
