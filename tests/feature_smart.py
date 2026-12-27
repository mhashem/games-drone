# «ذكي»: a tap sends the drone that suits the target; forgiving fingers; and a field that stays calm (smart.js)
HELP = '''window.sm=(()=>{const G=T.G,xy=(x,y)=>{const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]};
const go=(L,o={})=>{T.field(L,1,!!o.auto);if(!o.houses)T.bare();for(const k in G.guns)delete G.guns[k];G.wing=false;G.smart=o.smart??true;T.foe('rifle',G.WORLD-1,{sp:0,cd:1e9,hp:1e9});return G.s};
const still=(k,x,o={})=>{const e=T.foe(k,x,{sp:0,cd:1e9,...o});if(e.air){e.y=8;e.alt=8;e.sp=0}G.look();e.seen=e.met=1e9;return e};
const hold=(x,auto=true)=>{G.auto=auto;G.scout(x);const h=G.s.her;h.x=x;h.y=12.9;h.vx=0;h.pin=1;h.think=1e9;G.view(x);return h};
const tap=(x,y=1)=>G.tap(...xy(x,y)),at=e=>{G.view(e.x);const b=G.smBox(e);const n=G.s.drones.length;tap(b.x,b.y);return G.s.drones.slice(n).filter(d=>!d.lead)};
const tip=()=>{const e=document.getElementById('tip');return e.hidden?'':e.textContent};
// what a frame draws: f(ctx method, args) for every call of these methods
const spy=(names,f)=>{const P=CanvasRenderingContext2D.prototype,old=names.map(n=>P[n]);names.forEach((n,i)=>P[n]=function(...a){if(this.canvas.id==='cv')f(n,a,this);return old[i].apply(this,a)});try{G.draw()}finally{names.forEach((n,i)=>P[n]=old[i])}};
const bar=()=>Math.max(...[...document.querySelectorAll('#top>*')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().bottom));
return {G,xy,go,still,hold,tap,at,tip,spy,bar}})()'''
WAR = '''([L,secs,lead])=>{const G=T.G;G.auto=G.wing=true;G.even=false;G.diff=1;G.bdLend=true;G.maxL=1;G.start(L);G.start(L);G.smart=true;const r={n:0,cones:0,texts:0,links:0,close:0,hit:[],hid:[],over:0,brackets:0,pairs:0,led:0,air:0,off:0,last:0,lasts:[]};const since={};
 const land=o=>!!o.ld,P=CanvasRenderingContext2D.prototype,F=P.fillText,A=CanvasGradient.prototype.addColorStop;let cone=0,txt=[];A&&(CanvasGradient.prototype.addColorStop=function(t,c){if(c==='#d8fff533')cone++;return A.call(this,t,c)});
 P.fillText=function(t,x,y){if(this.canvas.id==='cv'&&!/عالي/.test(t))txt.push([t,x,y,this.measureText(t).width]);return F.call(this,t,x,y)};
 try{for(let i=0;i<secs*60&&G.s.state==='play';i++){G.base=100;if(lead&&i%240===60){const S=G.s,g=S.ens.filter(e=>G.seen(e)&&!e.air);if(!S.act?.scout){if(G.pnF.reaper?.o&&!G.ldOn(G.pnF.reaper.o))G.pnTake('reaper');else G.scout()}else if(!G.ldOn(S.act))S.act.tx=Math.max(8,Math.min(G.WORLD-12,g.length?Math.min(...g.map(e=>e.x))+(i%480<240?6:-14):30))}
  for(const o of G.flyers())if(i<secs*30)o.hp=Math.max(o.hp,o.max*.5);
  G.tick(1/60);if(i%6)continue;cone=0;txt=[];G.draw();r.n++;r.cones=Math.max(r.cones,cone);r.texts=Math.max(r.texts,txt.length);r.links=Math.max(r.links,G.smLinks.size);
  const l=G.flyers().filter(G.smFlying),q=G.scale,Y=o=>innerHeight-(q.band+G.evOY(o))*q.s;r.air=Math.max(r.air,l.length);
  for(const o of l){const b=smBar();if(o.t>3&&!land(o)&&Y(o)-.35*q.s<b)r.hid.push([o.pn||'her',Math.round(Y(o)),b])}
  for(let a=0;a<l.length;a++)for(let b=a+1;b<l.length;b++){const p=l[a],o=l[b],dx=Math.abs(p.x-o.x);const key=(p.pn||'her')+(o.pn||'her'),over=p.t>=4&&o.t>=4&&dx<3.4&&Math.abs(G.evOY(p)-G.evOY(o))<1.5;if(!over)since[key]=i;else if(i-(since[key]??i)>r.last){r.last=i-since[key];r.lasts=[key,i,p.ld?.m,o.ld?.m]}if(p.t<4||o.t<4)continue;r.pairs++;if(over)r.hit.push([i,p.pn||'her',o.pn||'her',+dx.toFixed(1),+Math.abs(G.evOY(p)-G.evOY(o)).toFixed(1),p.ld?.m,o.ld?.m]);if(!land(p)&&!land(o)&&dx<5.5)r.close++}
  const h=G.s.act;if(h?.scout&&!h.dead){r.led++;const x=(h.x-G.s.cam)*q.s,y=Y(h);for(const [t,X,Z,w] of txt)if(Math.abs(X-x)<w/2+1.6*q.s&&Z>y-1.3*q.s&&Z-12<y+.8*q.s)r.over++}
  for(const [t,X,Z,w] of txt)if(X-w/2<-1||X+w/2>innerWidth+1||Z<smBar())r.off++;
 }}finally{P.fillText=F;CanvasGradient.prototype.addColorStop=A}return {...r,hit:r.hit.length,hits:r.hit.slice(0,4),hid:r.hid.length,hids:r.hid.slice(0,3)}}'''
async def test(pg, page, E, ok):
    # from a clean save: upgrades left by the tests before would change how many drones a target needs
    import __main__
    await pg.evaluate("localStorage.removeItem('drone-swarm')"); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game'); await E(__main__.JS); await E(HELP)
    print(' The right drone')
    pick = '''([L,x,l,held,auto])=>l.map(k=>{sm.go(L);if(held)sm.hold(x,auto);const e=sm.still(k,x+(held?3:0));const d=sm.at(e);return d.length===1&&d[0].lock.e===e?d[0].i:-1-d.length})'''
    kinds = ['rifle', 'rpg', 'shield', 'jeep', 'tank', 'boss', 'fpv', 'spy']
    for held, auto in ((0, 0), (1, 1), (1, 0)):
        r = await E(pick, [6, 30, kinds, held, bool(auto)]); ok(f'stage 6, {"aircraft in hand, " + ("automatic" if auto else "manual") if held else "nothing in hand"}: bee for soldiers and drones, falcon for a shield, hammer for armour, ghost for the enemy heron', r == [0, 0, 4, 1, 1, 1, 0, 3], r)
    r = await E(pick, [1, 30, ['rifle', 'tank', 'jeep'], 0, False]); ok('stage 1: only the two drones there are', r == [0, 1, 1], r)
    late = ['rifle', 'rpg', 'shield', 'tank', 'heavy', 'light', 'aa', 'fhow', 'frock', 'fpv']
    r = await E(pick, [33, 60, late, 0, False]); ok('stage 33, far: racers for soldiers and guns, the piercer for armour', r == [5, 5, 4, 6, 6, 6, 6, 5, 5, 0], r)
    r = await E(pick, [33, 24, ['rifle', 'rpg', 'tank'], 0, False]); ok('stage 33, close to the base: bee for soldiers', r == [0, 0, 6], r)
    r = await E('''()=>{sm.go(6);const l=[0,1,2,3,4].map(i=>sm.still('rifle',30+i*.4));return sm.at(l[2])[0].i}'''); ok('a crowd gets the cluster', r == 2, r)
    r = await E('''()=>{sm.go(6);const e=sm.still('rifle',30);T.G.launch(3).crash=true;T.run(3);const s=T.G.s.sel;sm.at(e);const S=T.G.s;return [s,S.sel,S.act,S.drones[0].cmd||false]}'''); ok('the tap leaves the last picked card and the hand alone; the drone is the player\'s', r == [3, 3, None, False], r)
    r = await E('''()=>{sm.go(6);const h=sm.hold(30),e=sm.still('tank',33);const d=sm.at(e)[0];return [d.cmd,d.by===h,T.G.s.act===h,!!e.focus]}'''); ok('held in automatic: the drone goes under the aircraft, which stays in hand', r == [True] * 4, r)

    print(' Not ready')
    r = await E('''()=>{const f=(k,c,L=6)=>{sm.go(L);const e=sm.still(k,30);T.G.s.charge.fill(0);c.forEach(i=>T.G.s.charge[i]=1);const d=sm.at(e);return d.length?d[0].i:-1};return [f('tank',[4,0]),f('tank',[3,0]),f('tank',[2]),f('boss',[0,2]),f('tank',[0]),f('rifle',[1]),f('rifle',[3,1]),f('fpv',[1]),f('fpv',[4]),f('shield',[0])]}''')
    ok('the next best that makes sense, never a bee on a tank or a hammer on a flying drone', r == [4, 3, -1, -1, -1, 1, 3, -1, 4, -1], r)
    r = await E('''()=>{const out=[];for(const held of [0,1]){sm.go(6);if(held)sm.hold(30);const e=sm.still('tank',32);T.G.s.charge.fill(0);T.G.s.charge[1]=.5;const n=sm.at(e).length;out.push([n,sm.tip(),T.G.smRing.e===e])}return out}''')
    ok('nothing ready: a tip says which one comes and when', all(x[0] == 0 and x[2] and 'مطرقة' in x[1] and 'بعد' in x[1] and any(c.isdigit() for c in x[1]) for x in r) and 'الهيرون' in r[1][1], r)

    print(' A second tap')
    r = await E('''()=>[['rifle',0],['tank',0],['rifle',1],['tank',1]].map(([k,held])=>{sm.go(10);if(held)sm.hold(30);const e=sm.still(k,33);T.G.s.charge.fill(20);let n=0,need=0;for(let i=0;i<9;i++){const l=sm.at(e).length;n+=l;if(!need&&T.G.coming(e)>=e.hp)need=n;if(!l)break}return [n-need,need,sm.tip()]})''')
    ok('sends another one, up to what is needed and one more', all(x[0] == 1 and x[2] == 'في كفاية رايحين عليه' for x in r) and r[0][1] == 1 and r[1][1] > 1, r)
    r = await E('''()=>{sm.go(10);const e=sm.still('rifle',33);T.G.s.charge.fill(20);sm.at(e);sm.at(e);const a=sm.at(e).length;for(const d of [...T.G.s.drones]){d.hp=0;T.G.damage(d,1)}T.run(2);return [a,sm.at(e).length]}'''); ok('when they are shot down it can be sent again', r == [0, 1], r)
    r = await E('''()=>{sm.go(10,{smart:false});const e=sm.still('rifle',33);T.G.s.charge.fill(20);T.G.launch(1).crash=true;T.run(2);let n=0;for(let i=0;i<5;i++)n+=sm.at(e).length;return [n,T.G.s.drones.every(d=>d.i===1)]}'''); ok('with a card of your own choice there is no limit, and it is that drone', r == [5, True], r)

    print(' Houses')
    house = '''window.smTestH=(L=6)=>{for(let i=0;i<60;i++){const S=sm.go(L,{houses:1}),h=S.houses.find(h=>h.floors===2&&!h.shut);if(h)return h}}'''
    await E('()=>{' + house + '}')
    r = await E('''()=>[[0,0],[1,1],[1,0]].map(([held,auto])=>{const h=smTestH(),f=(x,y,c)=>{T.G.s.charge.fill(c??1);T.G.view(h.x+4);const n=T.G.s.drones.length;sm.tap(x,y);return T.G.s.drones.slice(n).map(d=>d.i).join()};if(held)sm.hold(h.x+4,!!auto);T.G.s.charge.fill(1);const a=f(h.x+.6,5.2),b=f(h.x+4,10);T.G.view(h.x+4);T.G.s.charge.fill(0);T.G.s.charge[4]=T.G.s.charge[0]=1;const n=T.G.s.drones.length;sm.tap(h.x+.6,5.2);return [a,b,T.G.s.drones.slice(n).map(d=>d.i).join()]})''')
    ok('a tap on a wall or the roof sends the hammer, and the falcon when there is none', r == [['1', '1', '4']] * 3, r)
    r = await E('''()=>[0,1].map(fl=>{const h=smTestH(),e=sm.still('rifle',h.x+5,{y:fl*4.6,st:'hide',hid:99,home:h});T.G.view(h.x+4);sm.tap(h.x+2,fl*4.6+1.5);const d=T.G.s.drones[0];const a=[d?.i,d?.lock.e===e];T.run(900,()=>d.gone);return [...a,e.dead||e.hp<e.max]})'''); ok('a tap in the room of a soldier we see sends a small one in to him, on both floors', r == [[0, True, True]] * 2, r)
    r = await E('''()=>{const h=smTestH(),e=sm.still('rifle',h.x+5,{y:0,st:'hide',hid:99,home:h});e.seen=0;T.G.view(h.x+4);sm.tap(h.x+4,1.5);const d=T.G.s.drones[0];return [d.i,!d.lock.e]}'''); ok('a soldier nobody sees is not given away: that tap is for the house', r == [1, True], r)
    r = await E('''()=>{const h=smTestH(),e=sm.still('rifle',h.x+5,{y:0,st:'hide',hid:99,home:h});T.G.view(h.x+4);sm.tap(h.x+3,6.2);const d=T.G.s.drones[0];return [d.i,!d.lock.e]}'''); ok('the empty floor above him is the house too', r == [1, True], r)

    print(' Cards, keys and saves')
    await E("()=>{sm.go(6);T.G.smart=false;T.G.hud()}"); r = await E("(()=>{const l=[...document.querySelectorAll('[data-g=air] .card')];return [l[0].dataset.sm,l[1].dataset.i,l[0].getAttribute('aria-label'),l[0].getAttribute('aria-pressed')]})()"); ok('it is the first card', r == ['1', '0', 'ذكي', 'false'], r)
    await pg.click('[data-sm]'); r = await E("[__game.smart,document.querySelector('[data-sm]').classList.contains('on'),document.querySelectorAll('[data-i].on').length,__game.s.drones.length]"); ok('its card chooses it and launches nothing', r == [True, True, 0, 0], r)
    await pg.click('[data-i="1"]'); r = await E("(()=>{const G=__game;G.hud();const on=[...document.querySelectorAll('[data-g=air] .on')].map(b=>b.dataset.i);const a=[G.smart,G.s.sel,G.s.act?.i,on.join()];const e=sm.still('rifle',30);G.view(30);sm.tap(30,1);const d=G.s.drones[0];a.push(d.lock?.e===e,G.s.drones.length);G.view(30);sm.tap(30,1);a.push(G.s.drones.map(d=>d.i).join());return a})()")
    ok('another card launches its drone by hand, the tap sends that one, and the next taps the same type', r == [False, 1, 1, '1', True, 1, '1,1'], r)
    await pg.keyboard.press('0'); r = await E("(()=>{const G=__game,e=sm.still('rifle',40);G.view(40);sm.tap(40,1);return [G.smart,G.s.drones.at(-1).i,G.s.sel]})()"); ok('key 0 goes back to it', r == [True, 0, 1], r)
    r = await E('''()=>['Digit1','Digit5','Digit7','Digit8','Digit9'].map(k=>{sm.go(33);dispatchEvent(new KeyboardEvent('keydown',{code:k}));dispatchEvent(new KeyboardEvent('keyup',{code:k}));const a=T.G.smart;sm.go(33);T.G.s.charge.fill(0);dispatchEvent(new KeyboardEvent('keydown',{code:k}));dispatchEvent(new KeyboardEvent('keyup',{code:k}));return [a,T.G.smart]})'''); ok('keys of drones choose that drone; one that is not ready changes nothing', r == [[False, True]] * 5, r)
    r = await E('''()=>{sm.go(6);sm.hold(30);const d=T.G.launch(1);T.run(10);T.G.smart=false;T.G.smTake();const e=sm.still('rifle',33);const n=sm.at(e);return [T.G.s.act===d,!!d.cmd,n.length===1&&n[0].i]}'''); ok('going back to it hands the hovering drone to the aircraft, and the next tap picks freely', r == [False, True, 0], r)
    r = await E('''()=>{sm.go(33);T.arms();T.G.guArm(0);const b=T.G.guArmed;dispatchEvent(new KeyboardEvent('keydown',{code:'Digit0'}));dispatchEvent(new KeyboardEvent('keyup',{code:'Digit0'}));return [b,T.G.guArmed]}'''); ok('it puts an armed gun down', r == [0, -1], r)
    r = await E('''()=>{sm.go(6);T.G.hud();const b=document.querySelector('[data-sm]'),c=b.querySelector('canvas'),pic=()=>c.toDataURL(),nm=()=>b.querySelector('.nm').textContent,a=[nm(),pic()];const e=sm.still('tank',30);sm.at(e);const x=[nm(),pic()];T.run(120);T.G.hud();return [a[0],x[0],a[1]!==x[1],nm(),pic()!==x[1],b.getAttribute('aria-label')]}'''); ok('the card shows the drone that went, for a moment', r == ['ذكي', 'مطرقة', True, 'ذكي', True, 'ذكي'], r)
    async def load(sv):
        await pg.evaluate("s=>{__game.stages();s?localStorage.setItem('drone-swarm',JSON.stringify(s)):localStorage.removeItem('drone-swarm')}", sv); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game')
    out = []
    for i in range(8):
        await load(dict(level=33, up={}, score=5, sel=i, diff=1, stars={}, auto=True)); await pg.click('#play'); out.append(await E("(()=>{const G=__game;for(let i=0;i<30;i++)G.tick(1/60);G.hud();return [G.smart,G.s.sel,document.querySelector('[data-sm]').classList.contains('on'),document.querySelectorAll('[data-i].on').length]})()"))
    ok('old saves with any drone chosen load with «ذكي» on, their drone remembered', out == [[True, i, True, 0] for i in range(8)], out)
    await load(None); await pg.click('#play'); r = await E('[__game.smart,__game.s.sel,JSON.parse(localStorage.getItem("drone-swarm")).sm]'); ok('a new game starts with it', r == [True, 0, True], r)
    await pg.click('[data-i="0"]'); await pg.click('#pz'); r = await E('JSON.parse(localStorage.getItem("drone-swarm")).sm'); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game'); ok('a choice against it is saved', [r, await E('__game.smart')] == [False, False], r)
    await pg.click('#all'); await pg.click('#new'); await pg.click('#new'); ok('and a new game brings it back', await E('__game.smart') is True)
    await load(None); await E(__main__.JS); await E(HELP); await E('()=>{' + house + '}')

    print(' Fingers')
    q = await page(390, 743, has_touch=True, is_mobile=True); Q = q.evaluate; await Q(HELP); cdp = await q.context.new_cdp_session(q)
    async def touch(x, y, dx=0, dy=0, ms=60, steps=4):
        await cdp.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=y)]))
        for i in range(1, steps + 1):
            await q.wait_for_timeout(ms / steps)
            if dx or dy: await cdp.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[dict(x=x + dx * i / steps, y=y + dy * i / steps)]))
        await cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[])); await q.wait_for_timeout(40)
    SET = "([h,o])=>{sm.go(6);if(h)sm.hold(30);window.smE=sm.still('rifle',31,{hp:1e4});T.G.view(30);T.G.tick(1/60);const p=sm.xy(31,1);return [p[0]+o[0],p[1]+o[1]]}"; SAY = "(()=>{const S=__game.s;return [S.drones.filter(d=>d.lock?.e===smE).length,S.act?S.act.tx:null,S.cam]})()"
    # the clock of a loaded machine is not exact, so the thresholds themselves are checked on the numbers and with a clock of our own
    res = []
    for held in (0, 1):
        for o, mv in (((0, 0), (0, 0)), ((22, -8), (0, 0)), ((-24, -10), (0, 0)), ((0, 0), (12, 5)), ((0, 0), (-8, 10))):
            p = await Q(SET, [held, o]); c0 = await Q('__game.s.cam'); await touch(*p, *mv, ms=40, steps=2); s = await Q(SAY); res.append([held, o, mv, s[0], not held or abs(s[1] - 30) < .1])
    ok('real touches up to 25 px beside a soldier, and slips of 13 px, are taps on him', all(x[3] == 1 and x[4] for x in res), [x for x in res if x[3] != 1 or not x[4]])
    r = await Q('''()=>[0,1].map(held=>[[250,0],[260,14],[290,0],[100,13],[100,18]].map(([ms,mv])=>{sm.go(6);if(held)sm.hold(30);const G=T.G,e=sm.still('rifle',31,{hp:1e4});G.view(30);const c=document.getElementById('cv'),[x,y]=sm.xy(31,1),ev=(t,x1)=>c.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x1,clientY:y,bubbles:true}));const real=performance.now;let t=1e6;performance.now=()=>t;try{ev('pointerdown',x);t+=ms;ev('pointermove',x+mv);G.tick(1/60);const m=G.ptr.mode;ev('pointerup',x+mv);return m||'tap '+G.s.drones.length}finally{performance.now=real;G.ptr.down=false}}))''')
    ok('a finger that rests 260 ms is still a tap; longer, or moved more than 14 px, it steers or pans', r == [['tap 1', 'tap 1', 'pan', 'tap 1', 'pan'], ['tap 1', 'tap 1', 'fly', 'tap 1', 'fly']], r)
    r = await Q('''()=>{sm.go(6);const h=sm.hold(30),G=T.G,e=sm.still('rifle',31,{hp:1e4});G.view(30);const [x,y]=sm.xy(31,1),c=document.getElementById('cv'),ev=t=>c.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true}));ev('pointerdown');h.x=36;G.view(36);const p=sm.xy(31,1);ev('pointerup');return [Math.abs(p[0]-x)>60,G.s.drones.length,h.tx]}'''); ok('a tap counts where the finger came down, even when the aircraft moved the view on', r == [True, 1, 30], r)
    r = await Q('''()=>{const f=(a,b,x,y=1)=>{sm.go(6);const es=[a,b].map(([k,X,o])=>sm.still(k,X,o));T.G.view(30);const [px,py]=sm.xy(x,y);const q=T.G.scale;return es.indexOf(T.G.smAt(T.G.s.cam+px/q.s,(innerHeight-q.band*q.s-py)/q.s))};return [f(['rifle',30],['rpg',30.3],30),f(['rpg',30.3],['rifle',30],30),f(['rifle',29],['rpg',32],29),f(['rifle',30],['tank',31],30),f(['rifle',30],['rifle',31.4],31.3),f(['rifle',10],['rifle',11],40)]}''')
    ok('two under one finger: the more dangerous one; apart: the closer one; none in reach: none', r == [1, 0, 0, 1, 1, -1], r)
    r = await Q('''()=>{sm.go(6);const e=sm.still('fpv',30);T.G.view(30);const b=T.G.smBox(e);sm.tap(30.8,b.y+1);return T.G.s.drones[0]?.lock.e===e}'''); ok('a small flying drone is easy to hit', r)
    r = await Q('''()=>{const n=()=>{let a=0;sm.spy(['arc'],(m,q,c)=>{if(c.strokeStyle==='#ffd166'&&q[4]===6.29)a++});return a};sm.go(6);const e=sm.still('rifle',30);const a=n();sm.at(e);const b=n(),c=T.G.smRing.e===e;T.run(60);const d=n();T.G.stages();T.G.start(6);return [a,b,c,d,T.G.smRing]}'''); ok('a ring shows for a moment on what the tap was understood as, and is gone in a new stage', r == [0, 1, True, 0, None], r)
    r = await Q('''()=>{sm.go(6);const h=sm.hold(30);sm.tap(36,8);const q=T.G.smRing;return [h.tx,q.go,Math.abs(q.x-h.tx)<.01,T.G.s.drones.length]}'''); ok('a tap on nothing still sends the aircraft there, with a mark on the ground', abs(r[0] - 36) < .1 and r[1:] == [1, True, 0], r)
    r = await Q('''()=>{sm.go(6);const d=T.G.launch(1);T.run(60);const p=d.b.getPosition();T.G.view(p.x);T.G.setLock(d,{x:60,y:9});T.G.smart=true;sm.tap(p.x+1.2,p.y);return T.G.s.act===d&&d.lock===null}'''); ok('a tap on one of our drones still takes it', r)

    print(' Small screens')
    r = await Q('''()=>{sm.go(6);const s=T.G.scale.s,k=['rifle','fpv','tank','boss'];return k.map(k=>{const e=sm.still(k,30),z=T.G.smZ(e);return [k,z>=1&&z<=T.G.SM.big,Math.round(T.G.smBox(e).h*2*s),e.w||0]})}'''); ok('phone: no enemy is drawn under 20 px high, soldiers at 26', all(x[1] and x[2] >= 20 for x in r) and r[0][2] >= 26, r)
    r = await E("()=>{sm.go(6);return ['rifle','fpv','jeep','tank','boss'].map(k=>T.G.smZ(sm.still(k,30)))}"); ok('on a big screen nothing changes size', r == [1] * 5, r)
    r = await Q('''()=>{const f=s=>{T.G.launch;T.G.shBuy;tip(s,3);const e=document.getElementById('tip'),n=[];let last='';for(let i=0;i<60*40&&!e.hidden;i++){if(e.textContent!==last){last=e.textContent;n.push([last,Math.round(e.getBoundingClientRect().height),e.scrollWidth<=e.clientWidth+1,e.getBoundingClientRect().bottom<innerHeight*.35])}T.G.tick(1/60)}return n};sm.go(6);const l=['الهيرون عم يحمي القاعدة. كبوس كرتو ووجّهو لقدّام ليهاجم','وقّعوا الهيرون! بيرجع بعد شوي. خلّيه أبعد عن الصواريخ والدبابات','هيرون العدو عم يوجّه صواريخ على قاعدتك. وقّعو',Array.from({length:30},(_,i)=>'كلمة'+i).join(' '),'قصيرة'];return l.map(s=>{const n=f(s);return [n.map(q=>q[0]).join(' ')===s,n.length,n.every(q=>q[1]<32&&q[2]&&q[3])]})}''')
    ok('phone: a tip is one short line high up, a long one comes in parts and loses no word', all(x[0] and x[2] for x in r) and r[4][1] == 1 and r[0][1] > 1, r)
    await q.context.close()
    r = await E("()=>{sm.go(6);const s='الهيرون عم يحمي القاعدة. كبوس كرتو ووجّهو لقدّام ليهاجم';tip(s,3);return sm.tip()===s}"); ok('a big screen shows the whole tip', r)

    print(' Texts')
    r = await E('''()=>{sm.go(6);const G=T.G;pop(30,2,'+10','#fff',1);pop(31,2,'+20','#fff',1);T.run(10);pop(30.5,2,'+10','#fff',1);const a=G.pops.map(p=>p.s).join();pop(60,2,'+10','#fff',1);const b=G.pops.length;T.run(70);pop(30.5,2,'+5','#fff',1);return [a,b,G.pops.at(-1).s]}'''); ok('points close in place and time are added up, others are not', r == ['+40', 2, '+5'], r)
    r = await E('''()=>{sm.go(6);const G=T.G;[0,1,2].forEach(i=>sm.still('rifle',40+i*.3,{hp:1}));G.blast(40.3,1,4,200);return G.pops.map(p=>p.s)}'''); ok('three at one blow: one text with the points and ×3', r == ['+30 ×3'], r)
    r = await E('''()=>{sm.go(6);const G=T.G;for(let i=0;i<12;i++)pop(10+i*9,3,i%3?'+'+i:'كلمة '+i,'#fff',1);const a=G.pops.length,w=G.pops.filter(p=>!p.n).length;pop(50,2,'+1','#fff',1);return [a,w,G.pops.length,G.pops.at(-1).s]}'''); ok('never more than four, words stay before points, the newest always shows', r == [4, 3, 4, '+1'], r)
    r = await E('''()=>{sm.go(6,{auto:true});T.G.auto=true;const h=sm.hold(30);const e=sm.still('rifle',33);h.think=0;T.run(3);const d=T.G.s.drones.length;let words=0,disc=0;sm.spy(['fillText'],(m,a)=>{words++});return [d,words,T.G.pops.length,T.G.smCalls.length]}'''); ok('an order of the aircraft is a small picture over the target, not a sentence', r == [1, 0, 0, 1], r)
    r = await E('''()=>{sm.go(6);const h=sm.hold(30),G=T.G;pop(h.x,h.y,'فوق الطيارة','#fff',1);pop(h.x+.5,h.y-.4,'كمان وحدة','#fff',1.2);const l=[];const o=[(h.x-G.s.cam)*G.scale.s,innerHeight-(G.scale.band+G.evOY(h))*G.scale.s];sm.spy(['fillText'],(m,a)=>l.push([a[1]-o[0],a[2]-o[1]]));const s=G.scale.s;return l.map(q=>q[1]<-1.5*s||q[1]>1.2*s)}'''); ok('texts move out of the way of the aircraft in hand', r == [True, True], r)

    print(' Aircraft keep apart')
    for w, h in ((1000, 560), (390, 743), (750, 312)):
        q = await page(w, h, has_touch=w != 1000, is_mobile=w != 1000)
        for L, secs in ((20, 40), (40, 90)):
            for lead in (0, 1):
                r = await q.evaluate(WAR, [L, secs, lead]); n = max(1, r['pairs']); tag = f'{w}x{h}, stage {L}, ' + ('leading' if lead else 'hands off')
                ok(f'{tag}: one view cone, at most 4 texts and 3 links, none over the aircraft in hand or off the screen', r['cones'] <= 1 and r['texts'] <= 4 and r['links'] <= 3 and r['over'] == 0 and r['off'] == 0, {k: r[k] for k in ('cones', 'texts', 'links', 'over', 'off', 'n')})
                ok(f'{tag}: no aircraft stays drawn inside another for more than 1.5 s, and none is behind the top bar', r['last'] <= 90 and r['hit'] <= n * .02 and r['hid'] == 0, {k: r[k] for k in ('air', 'last', 'lasts', 'pairs', 'hit', 'hid', 'hids', 'close')})
        await q.context.close()
    r = await E('''()=>{const G=T.G;G.auto=true;G.wing=true;G.bdLend=true;G.maxL=1;G.start(40);G.s.ens.length=0;G.s.queue.length=0;G.s.queue.push({k:'rifle',t:1e9});T.foe('rifle',G.WORLD-1,{sp:0,cd:1e9,hp:1e9});T.run(60*25);for(const o of G.flyers())o.ldT=1e9;T.run(60*25);const f=()=>{let m=99;const c=[];T.run(300,()=>{for(const o of G.flyers())o.ldT=1e9;const l=G.flyers().filter(o=>!o.ld).map(o=>o.x).sort((a,b)=>a-b);l.slice(1).forEach((x,i)=>{m=Math.min(m,x-l[i]);c.push(x-l[i])})});return [G.flyers().filter(o=>!o.ld).length,m,c.reduce((a,b)=>a+b,0)/c.length]};const a=f();G.pnTake('reaper');G.pnF.reaper.o.tx=100;G.shAll()||G.shCall();T.run(60*30);const b=f();return [a,b]}''')
    ok('six at rest over the base, then flying along with the master: always well apart', all(x[0] >= 5 and x[1] > 5.4 and x[2] > 7 for x in r), r)
    r = await E('''()=>{const G=T.G;sm.go(33);const h=sm.hold(40);G.pnTake('reaper',44);G.scout();h.pin=0;const o=G.pnF.reaper.o;T.run(60*8);const a=[Math.abs(h.x-40)<2.5,G.s.act===h,Math.abs(o.x-h.x)];h.tx=70;T.run(60*10);const b=[Math.abs(h.x-70)<2.5,Math.abs(o.x-44)<2.5];return [a[0],a[1],a[2]>5.5,...b]}'''); ok('the one in hand goes exactly where it is sent; the other steps aside and comes back to its place', r == [True] * 5, r)

    print(' As fast as before')
    r = await E('''()=>{const G=T.G;G.auto=G.wing=true;G.even=false;G.maxL=1;G.start(40);let t=[];for(let i=0;i<60*50;i++){G.base=100;G.tick(1/60);if(i>1500&&i%10===0){const a=performance.now();G.draw();t.push(performance.now()-a)}}t.sort((a,b)=>a-b);return [t[t.length>>1],t[Math.floor(t.length*.95)]]}'''); ok('a frame of stage 40 is drawn well within a 60th of a second', r[0] < 10 and r[1] < 16.7, [round(x, 2) for x in r])
