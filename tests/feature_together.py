"""The features of stages 21 to 40 at the same time: laser and guns, anti-air and aircraft, wall and new enemies, tips, places at the base, bars, keys, saves."""
HELP = '''()=>{const G=T.G;
 // tgF: stage L, no houses, no turrets, nobody shoots or orders by itself; the base parts in q are built
 window.tgF=(L,q={},keep=[],d=1)=>{T.field(L,d);T.bare();for(const k in G.guns)if(!keep.includes(k))delete G.guns[k];Object.assign(G.bd.now,q);G.bdHp=G.bd.max;T.arms();if('dome' in q||'shop' in q){const g=G.guns;G.bdApply();if(!keep.includes('gun2'))delete g.gun2}G.guList.forEach(q=>q.au=1e9);return G};
 window.tgPut=(k,x)=>{T.need(k==='heron'?'her':k);if(k==='heron')G.scout(x);else G.pnTake(k,x);const o=k==='heron'?G.s.her:G.pnF[k].o;o.x=o.tx=x;o.y=o.alt||12.9;o.vx=0;o.think=1e9;return o};
 window.tgStill=(k,x,o={})=>T.foe(k,x,{sp:0,gx:x,cd:1e9,bold:1,...o});
 window.tgTip=()=>{const e=document.getElementById('tip');return e.hidden?'':e.textContent}}'''
SIZES = [(360, 640, 1), (390, 780, 1), (667, 375, 1), (844, 390, 1), (1000, 560, 0)]

async def test(pg, page, E, ok):
    await E(HELP)
    print(' Laser')
    # the same weapon on the same tank, with the bayraktar over it and without it: damage of the drone, the missile and the shell
    r = await E('''()=>{const f=(w,l)=>{const G=tgF(31);tgPut('reaper',62);const b=tgPut('tb2',l?62:140);b.ms=0;G.s.her;const e=tgStill('tank',62,{hp:1e7,max:1e7});T.run(3);e.seen=G.now+99;let d=0;
        const q={drone:()=>{const o=G.launch(1,{e});o.b.setPosition(new planck.Vec2(62,3.1));G.fire(o);T.run(3)},
          missile:()=>{const o=G.pnF.reaper.o;o.mcd=0;T.G.auto=true;G.guList.forEach(q=>q.au=1e9);T.run(2);T.G.auto=false;const m=G.bombs.find(b=>b.pn==='reaper');G.bombs.length=0;G.blast(62,1,m.rad,m.pow,true,m.vm)},
          shell:()=>{G.guFire(1,62,.3,e);const m=G.guShells()[0];G.bombs.length=0;G.blast(62,1,m.rad,m.pow,true,m.vm)}};
        if(G.pnLased(e)!==!!l)return NaN;q[w]();return 1e7-e.hp};return ['drone','missile','shell'].map(w=>f(w,1)/f(w,0))}''')
    ok('+35% on a lased target, counted once, for drones, missiles and shells', all(abs(x - 1.35) < .02 for x in r), r)
    r = await E('''()=>{const f=l=>{let m=0,n=0;for(let k=0;k<60;k++){const G=tgF(31);tgPut('reaper',100);tgPut('tb2',l?100:20).ms=0;const e=T.foe('tank',104,{cd:1e9,hp:1e9});T.run(40,()=>{e.cd=1e9});const i=1+k%2;if(G.guFire(i,e.x,.3,e)!=='fire')return -1;const b=G.guShells()[0];let x=0;T.run(400,()=>{e.cd=1e9;G.flyers().forEach(o=>o.think=1e9);if(!G.bombs.includes(b))return true;x=b.x});m+=Math.abs(x-e.x);n++}return m/n};return [f(1),f(0)]}''')
    ok('artillery lands within half a metre of a marching lased tank, wider without the laser', 0 <= r[0] < .5 and r[0] < r[1] * .75, [round(x, 2) for x in r])

    print(' Their fire on our aircraft')
    r = await E('''()=>['aa','rpg'].map(k=>['heron','reaper','tb2'].map(p=>{const G=tgF(31),o=tgPut(p,60);if('msl' in o)o.msl=0;o.ms=o.hv=0;o.pin=1;const h=o.hp;   /* pin: it does not climb out of reach; no flares either */tgStill(k,60,{cd:0,hp:1e9});const n=T.run(60*600,()=>{o.ms=0;o.fl=0;o.think=1e9;return o.dead});const a=[n>60,o.hp<h,G.s.act!==o];T.run(600,()=>o.gone);T.run(5);return [...a,!!o.gone,!G.flyers().includes(o)].every(Boolean)}))''')
    ok('anti-air and rockets hit the heron, the reaper and the bayraktar; each falls and is gone', r == [[True] * 3] * 2, r)
    # a drone held still 15 to 24 m from an anti-air truck: is it shot at, and after how long
    r = await E('''()=>{const f=(i,d)=>{const G=tgF(33);tgStill('aa',60,{cd:0,hp:1e9});const o=G.launch(i),v=new planck.Vec2(0,0);o.hp=1e9;return T.run(120,()=>{o.b.setPosition(new planck.Vec2(60-d,3));o.b.setLinearVelocity(v);(o.wings||[]).forEach(w=>{w.dead=true;w.b.setPosition(new planck.Vec2(9,9))});return G.s.stat.s>0})};return {bee:f(0,23),racer:f(5,23),near:f(5,15),bee2:f(0,15)}}''')
    ok('anti-air notices a racer from less far, and later', r['bee'] > 0 and r['racer'] == -1 and r['near'] > r['bee2'] * 1.5 > 0, r)

    r = await E('''()=>{const G=tgF(31),a=tgPut('heron',14),b=tgPut('reaper',60);const led=[a,b].map(o=>G.pace(o));G.pnTake('reaper');const free=[a,b].map(o=>G.pace(o));b.dead=true;return [led,free,G.pace(a)]}'''); ok('aircraft left alone share one beat; the one you lead keeps its own', [[round(x, 2) for x in l] if isinstance(l, list) else round(l, 2) for l in r] == [[3, 2], [4.6, 4.6], 2.3], r)
    r = await E('''()=>[true,false].map(led=>{const G=tgF(31);G.auto=true;const o=tgPut('reaper',60);if(!led)G.pnTake('reaper');tgStill('tank',62,{hp:1e9});const s=new Set();T.run(60*24,()=>{o.think=1e9;o.tx=60;G.guList.forEach(q=>q.au=1e9);for(const b of G.bombs)if(b.pn)s.add(b)});G.auto=false;return s.size})'''); ok('the reaper fires its own missiles a third as often when nobody leads it', r[0] == 8 and 3 <= r[1] <= 4, r)

    print(' Radar, dome and our guns')
    r = await E('''()=>{const G=tgF(33,{},['radar']);const e=tgStill('fhow',160);T.run(5);const a=G.guFire(2,160,.3,e);e.cd=0;T.run(30);e.cd=1e9;const b=[G.seen(e),G.guFire(2,160,.3,e),G.guShells().length];T.run(60*8);G.guList[2].n=2;const c=G.guFire(2,160,.3,e);return [a,...b,c,e.hp<e.max]}''')
    ok('a gun the radar shows can be shelled with nobody over it, a silent one cannot', r == ['spot', True, 'fire', 1, 'spot', True], r)
    r = await E('''()=>[true,false].map(held=>{const G=tgF(33,{},['radar']);G.auto=true;tgPut('heron',50);if(!held)G.scout();const e=tgStill('fhow',160),t=tgStill('tank',56,{hp:1e9});T.run(3,()=>{G.s.her.think=1e9});e.rev=G.now+5;T.run(2,()=>{G.s.her.think=1e9});const p=G.guPick(2);G.auto=false;return p&&p.kind})''')
    ok('in automatic the long gun answers a revealed gun before a tank, only while the player leads', r[0] == 'fhow' and r[1] != 'fhow', r)
    r = await E('''()=>{const G=tgF(33,{},['radar']);const e=tgStill('fhow',120,{hp:300});tgPut('reaper',118);T.run(3);const a=G.coming(e);G.guFire(2,120,.3,e);const b=G.coming(e)>=e.hp;G.auto=true;G.pnF.reaper.o.ms=0;G.pnF.reaper.o.think=0;T.run(30);const n=G.s.drones.length;G.auto=false;return [a,b,n]}''')
    ok('no drone for a target that a shell in the air will finish', r == [0, True, 0], r)
    r = await E('''()=>{const G=tgF(33,{dome:2},['dome','radar']);return [G.foBoost.dome,G.foBoost.radar,G.arGain('mortar').pow]}'''); ok('dome levels of the base reach the dome and the radar only', r == [2, 2, 1], r)

    print(' The wall and the new enemies')
    r = await E('''()=>['heavy','light','aa'].map(k=>{const G=tgF(30,{wall:2});const e=T.foe(k,31,{hp:1e9,...(k==='aa'?{gx:15}:{})});let min=99,hit=0;const n=T.run(60*400,()=>{if(!G.bd.up)return true;min=Math.min(min,e.x-e.w/2);hit=Math.max(hit,100-G.s.base)});G.base=100;T.run(60*25);return [n>0,min>19.9,hit,G.s.base<100,Math.round(n/60)]})''')
    ok('heavy, light and anti-air stop at the wall, break it, and only then hurt the base', all(x[:4] == [True, True, 0, True] for x in r), r)
    r = await E('''()=>['fmort','fhow','frock'].map(k=>{const G=tgF(33,{wall:3});const e=T.foe(k,150,{x:k==='fmort'?50:G.WORLD-20});T.run(60*40,()=>G.s.base<100);return [e.x>33,G.bd.hp===G.bd.max,G.s.base<100]})''')
    ok('mortars, howitzers and rocket trucks stay out of its reach and shell over it', r == [[True] * 3] * 3, r)
    r = await E('''()=>[28,36].map(L=>{const G=tgF(L,{wall:3});G.s.queue.length=0;const es=['fmort','fhow','frock','aa'].map((k,i)=>T.foe(k,70+i*8,{go:1,gx:15+i*2,cd:1e9}));for(let i=0;i<60*60;i++){G.base=100;for(const e of es)e.cd=1e9;G.tick(1/60)}return es.map(e=>e.x-e.w/2>19.9&&e.x<28&&!!G.seen(e))})''')
    ok('guns that come closer at the end stand before the wall, in sight', r == [[True] * 4] * 2, r)
    r = await E('''()=>[24,30,36,40].map(L=>{const G=T.G;G.auto=G.wing=false;T.field(L);Object.assign(G.bd.now,{wall:3,gun:3});G.bdHp=G.bd.max;G.bdApply();G.s.queue.length=0;for(const k of G.foKINDS)T.foe(k,60+Math.random()*60);let n=0;while(G.s.state==='play'&&n++<60*600)G.tick(1/60);return [L,G.s.state,n/60|0]})''')
    ok('no stalemate: a full base that is left alone with one of each kind comes to an end', all(x[1] in ('won', 'lost') for x in r), r)

    print(' Tips')
    # the base tip moved to stage 5 (tests/feature_build.py); stages 21 and 31 tell that a reaper or a bayraktar can be bought
    # the mortar is bought, it does not arrive at 21 any more; 28 tells that a laser can be bought
    want = {21: 2, 24: 1, 25: 1, 26: 1, 27: 1, 28: 2, 29: 0, 31: 2, 32: 1, 33: 1}
    # shown: seconds each text was up. bot: the player gets short answers all the time, which must not swallow a tip
    r = await E('''()=>[false,true].map(busy=>[21,24,25,26,27,28,29,31,32,33].map(L=>{const G=T.G;T.field(L,1,true);T.arms('mortar');G.auto=false;T.bare();const all=new Set(),up={},el=document.getElementById('tip');tgStill('rifle',G.WORLD-1,{hp:1e9});let cut=0,last='';
        T.run(60*75,()=>{G.hints.forEach(h=>all.add(h.s));const t=tgTip();for(const k in G.PN)if(t===G.PN[k].tip)all.add(t);if(t)up[t]=(up[t]||0)+1/60;if(busy&&Math.random()<1/300){G.guArm(0)}});
        return [L,all.size,[...all].filter(s=>(up[s]||0)>=2.9).length,G.hints.length]}))''')
    ok('every tip of every stage gets its turn', all(x[1] == x[2] == want[x[0]] and x[3] == 0 for x in r[0]), r[0])
    ok('also when the player keeps getting other answers', all(x[1] == x[2] == want[x[0]] and x[3] == 0 for x in r[1]), r[1])
    r = await E('''()=>{const G=T.G;T.field(24);const a=tgTip();T.run(60*3);document.getElementById('pz').click();const b=tgTip();document.getElementById('dgo').click();T.run(60*12);const c=tgTip()||G.hints.length;T.field(23);T.run(60*6);const d=tgTip();document.getElementById('pz').click();document.getElementById('dgo').click();T.run(10);return [a.includes('القبّة'),b,d===G.foTIPS[23],tgTip()===d]}'''); ok('a pause hides a tip and brings it back', r == [True, '', True, True], r)
    r = await E('''()=>{const G=T.G;T.field(21);const n=G.hints.length;T.field(20);const a=G.hints.length;T.field(21);return [n>=1,a,G.hints.length===n]}'''); ok('a restart or another stage starts the list again', r == [True, 0, True], r)

    print(' Places at the base')
    # each part alone on a canvas of its own (24 x 8 m, 30 px a metre), then: does any of them cover another?
    r = await E('''()=>{const G=T.G,c=document.createElement('canvas');c.width=720;c.height=240;const x=c.getContext('2d',{willReadFrequently:true}),mask=(at,z,f)=>{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,720,240);x.setTransform(30*z,0,0,-30*z,(at+2)*30,220);f();const d=x.getImageData(0,0,720,240).data,m=new Set();for(let i=0;i<172800;i++)if(d[i*4+3]>150)m.add(i);return m};
      T.field(40);T.arms('mortar','cannon','long','rocket');const bad=[],P=G.BDP,guns=G.guList.map(q=>[q.t.k,mask(q.x,.92,()=>guDraw(x,q.t,q.t.rest,0))]);
      for(const lv of [1,2,3]){const f={gun:()=>bdTower(x,lv),shop:()=>bdShop(x,lv),wall:()=>bdWall(x,lv,1)};
        const l=[...guns,['bags',mask(7.1,1,()=>rect(x,'#fff',0,0,3.82,1.4))],['jammer',mask(G.bdAt('jam'),1,()=>arMast(x,lv))],...Object.keys(f).map(k=>[k,mask(P[k][0],P[k][1],f[k])])];
        for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){let n=0;for(const q of l[i][1])if(l[j][1].has(q))n++;if(l[i][0]==='rocket'&&l[j][0]==='shop'){if(n>l[j][1].size*.5)bad.push([lv,'the workshop is hidden',n/l[j][1].size]);continue}if(n>12)bad.push([lv,l[i][0],l[j][0],n])}
        for(const [k,m] of guns)for(const q of m)if(q%720<30){bad.push([k,'off the screen']);break}}
      const D=G.DEF,top=[['radar',.75],['mast',.12,.6],['sam',.72],['dome',.75],['laser',.7,G.bdAt('laser')],['ciws',.5]].map(([k,w,at])=>[k,(at??D[k].x)-w,(at??D[k].x)+w]);for(let i=1;i<top.length;i++)if(top[i][1]<top[i-1][2]-.06)bad.push([top[i-1],top[i]]);return bad}''')
    ok('guns, turrets, jammer, dome, laser, radar, workshop and wall stand side by side, at every level; only the launcher is parked in front of the workshop, and hides less than half of it', r == [], r)

    print(' Bars')
    for w, h, touch in SIZES:
        q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); await q.evaluate(HELP); bad = []
        for L in (21, 31, 40):
            await q.evaluate("L=>{tgF(L,{m:12345,wall:1,gun:2,shop:3});T.G.base=60;T.G.s.act;T.G.scout(40);T.run(3);T.G.hud()}", L)
            if touch:                                            # a phone: three trays, and the shop (phone.js)
                import __main__ as M
                await q.evaluate("()=>{T.G.bd.now.m=1234;T.G.hud()}")
                for t in ('air', 'planes', 'guns'): await q.tap(f'[data-tab={t}]'); await q.wait_for_timeout(200); bad += [[L, t, x] for x in await q.evaluate(M.PHFIT)]
                await q.tap('#phG'); bad += [[L, 'shop', x] for x in await q.evaluate(M.PHFIT)]; await q.tap('#phX'); continue
            for t in ('air', 'planes', 'guns', 'base'):
                await (q.tap if touch else q.click)(f'[data-tab={t}]'); await q.wait_for_timeout(60)
                bad += [[L, t, x] for x in await q.evaluate('''t=>{const G=T.G,out=[],R=e=>e.getBoundingClientRect(),vis=e=>e.offsetWidth>0,name=e=>e.id||e.dataset.tab||e.textContent.trim().slice(0,12);if(G.bar!==t)out.push('tab '+G.bar);
                  const top=[...document.querySelectorAll('#top>*')].filter(vis),bot=[...document.querySelectorAll('#tabs,#row .card,#boom')].filter(vis),btn=[...document.querySelectorAll('#bot button,#top button')].filter(vis);
                  for(const e of [...top,...bot,...btn]){const r=R(e);if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)out.push('out '+name(e))}
                  for(const e of btn){if(e.offsetWidth<40||e.offsetHeight<40||!e.classList.contains('card')&&e.scrollWidth>e.clientWidth+2)out.push('small '+name(e)+' '+e.offsetWidth);const a=R(e);for(const x of e.querySelectorAll('.nm,.km,em,.bdp bdi')){const r=R(x);if(r.width&&(r.left<a.left-.5||r.right>a.right+.5||r.bottom>a.bottom+.5))out.push('cut '+x.textContent)}}
                  for(const l of [top,bot])for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=R(l[i]),b=R(l[j]);if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-4)out.push('over '+name(l[i])+' '+name(l[j]))}
                  const T0=R(document.getElementById('tabs')).top,g=innerHeight-G.scale.band*G.scale.s;if(T0<g)out.push('ground hidden '+Math.round(T0-g));if(document.getElementById('map').offsetWidth<60)out.push('map');
                  if(!vis(document.getElementById('bdGold'))||!document.getElementById('bdGold').textContent.includes('12345'))out.push('coin');return out}''', t)]
        ok(f'{w}x{h}: top bar with the coin, and all four tabs, fit at stages 21, 31 and 40', not bad, bad[:6]); await q.context.close()

    print(' Keys')
    # what each key did: the drone it launched, the aircraft it took, the mode, the tab
    r = await E('''()=>{const G=T.G,o={};for(const k of ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','KeyH','KeyR','KeyT','KeyC','Tab']){tgF(33);if(k==='KeyR'||k==='KeyT')T.fleet('her',k==='KeyR'?'reaper':'tb2');G.tab('air');const m=G.s.auto,S=G.s;dispatchEvent(new KeyboardEvent('keydown',{code:k,cancelable:true}));dispatchEvent(new KeyboardEvent('keyup',{code:k}));const q=G.s,d=[];for(const x of q.drones)if(!x.lead)d.push('d'+x.i);if(q.her)d.push('heron');for(const p in G.pnF)if(G.pnF[p].o)d.push(p);if(q.auto!==m)d.push('mode');if(G.bar!=='air')d.push('tab '+G.bar);if(q.state!=='play')d.push(q.state);o[k]=d.join();G.auto=false}return o}''')
    ok('each key does its one thing', r == {**{f'Digit{i + 1}': f'd{i}' for i in range(5)}, 'Digit6': 'heron', 'Digit7': 'd5', 'Digit8': 'd6', 'Digit9': 'd7', 'KeyH': 'heron', 'KeyR': 'reaper', 'KeyT': 'tb2', 'KeyC': 'mode', 'Tab': 'tab planes'}, r)
    r = await E('''()=>['KeyR','KeyT','KeyH','Digit7'].map(k=>{tgF(33);if(k==='KeyR'||k==='KeyT')T.fleet('her',k==='KeyR'?'reaper':'tb2');T.G.guArm(1);dispatchEvent(new KeyboardEvent('keydown',{code:k}));dispatchEvent(new KeyboardEvent('keyup',{code:k}));return T.G.guArmed})'''); ok('every key that picks something else puts an armed gun down', r == [-1] * 4, r)

    print(' Inside view and saves')
    r = await E('''()=>['s','guns','bombs','shots','pops','now','maxL','up','own','WORLD','bar','scale','guList','guArmed','guTap','pnF','pnReaper','pnTb2','foShells','foInts','foWrecks','foHint','foLone','foDomeS','parts','rags','tipT','bd','bdLend','base','hints'].filter(k=>!Object.getOwnPropertyDescriptor(T.G,k)?.get)'''); ok('everything that changes is exposed as a getter, not as a copy', r == [], r)
    old = dict(level=21, up=dict(sp=2, pow=3, rad=1, hp=1, rt=2, cap=1, eye=0, **{'def': 1}), score=4321, sel=4, diff=2, stars={'1': 3, '20': 1}, auto=False)
    await pg.evaluate("s=>{__game.stages();localStorage.setItem('drone-swarm',JSON.stringify(s))}", old); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game')
    r = await E("[__game.maxL,__game.s.score,__game.s.sel,__game.s.auto,__game.own,__game.pack().stars,__game.pack().diff]"); await pg.click('#play')
    r2 = await E('[__game.s.state,__game.s.level,__game.bd.now.m,__game.bd.lent,__game.s.sel]'); ok('a save of version 1.0.0 loads, and goes on at stage 21 with a purse of 150', r == [21, 4321, 4, False, old['up'], old['stars'], 2] and r2 == ['play', 21, 150, False, 4], [r, r2])
    await pg.evaluate("localStorage.removeItem('drone-swarm')")

    import __main__; await E(__main__.JS)
    r = await E('''()=>{const G=T.G;T.field(12,1,true);T.bare();G.scout(40);T.run(240);const e=T.foe('dart',45,{sp:0});e.y=9;T.run(5);e.y=9;const s=G.scale;G.tap((e.x-G.s.cam)*s.s,innerHeight-(s.band+e.y+1)*s.s);return [G.s.drones.some(d=>d.lock&&d.lock.e===e),G.pops.filter(p=>p.s.includes('undefined')).length]}''')
    ok('a tap on a missile of the enemy heron sends a drone, with a proper name on the label', r == [True, 0], r)
    r = await E('''()=>{const G=T.G,n=()=>Object.values(G.own).reduce((a,b)=>a+b),z=()=>{G.own=Object.fromEntries(Object.keys(G.own).map(k=>[k,0]))};z();G.maxL=3;T.field(3);G.s.queue.length=0;for(let i=0;i<400&&G.s.state==='play';i++)G.tick(1/60);const a=[G.s.state,n()];document.getElementById('dstg').click();const b=[G.s.state,n(),Object.values(JSON.parse(localStorage.getItem('drone-swarm')).up).reduce((a,b)=>a+b)];z();G.maxL=1;return [...a,...b]}''')
    # it counts from the moment the stage is won, so closing the page there loses nothing either
    ok('leaving a won stage for the stage list does not lose the upgrade, and gives it once', r[:5] == ['won', 1, 'menu', 1, 1], r)
    r = await E("()=>{const G=T.G;G.start(3);const a=G.hints.length;G.start(1);return [a>0,G.hints.some(h=>h.s.startsWith('حامل الدرع'))]}")
    ok('the shield tip of stage 3 stays in stage 3', r == [True, False], r)
    r = await E("()=>{T.G.stages();const b=document.querySelector('#grid [data-l=\"21\"]').getAttribute('aria-label');return [b,document.getElementById('map').getAttribute('aria-label')]}")
    ok('stage list and mini map have names for a screen reader', 'الريبر وصل' in r[0] and bool(r[1]), r)
