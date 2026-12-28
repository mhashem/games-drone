"""Stages 21 to 40: new enemy kinds, accuracy and damage by type, shelling, the dome and the counter-battery radar."""
KINDS = ['heavy', 'light', 'aa', 'fmort', 'fhow', 'frock']
GUNS = ['fmort', 'fhow', 'frock']

async def test(pg, page, E, ok):
    # foF(L): stage L with no enemies, no houses, no base guns except those named. foG(k, x): a gun already in its place
    await E('''()=>{const G=T.G;
      window.foF=(L,keep=[],d=1)=>{T.field(L,d);T.bare();for(const k in G.guns)if(!keep.includes(k))delete G.guns[k];return G};
      window.foG=(k,x,o={})=>T.foe(k,x,{gx:x,cd:0,...o});
      window.foStill=(k,x,o={})=>T.foe(k,x,{sp:0,gx:x,cd:1e9,...o});
      window.foCount=()=>{const c={};for(const q of [...G.s.queue.map(q=>q.k),...G.s.ens.map(e=>e.kind)])c[q]=(c[q]||0)+1;return c}}''')

    print(' Who comes, and when')
    r = await E('''()=>{const bad=[],F=T.G.foKINDS;for(const D of [0,1,2])for(let L=1;L<=40;L++){T.G.diff=D;T.G.start(L);const c=foCount(),M=T.G.ST[L-1],w={fmort:M.fm||0,fhow:M.fh||0,frock:M.fr||0,aa:M.aa||0};
      for(const k in w)if((c[k]||0)!==w[k])bad.push([L,k,c[k]||0]);for(const k of ['heavy','light'])if(!!c[k]!==!!M[k])bad.push([L,k,c[k]||0]);if(L<21&&F.some(k=>c[k]))bad.push(L)}return bad}''')
    ok('each kind comes in the stages that name it, never before 21', r == [], r[:6])
    r = await E('''()=>[24,34].map(L=>{T.G.start(L);const c=foCount();return [c.heavy,c.light]})'''); ok('heavy and light tanks follow their share per squad (10 squads)', r == [[6, 5], [10, 10]], r)
    r = await E('''()=>{const w=T.G.HOOK.wave,f=()=>Array.from({length:20},(_,i)=>{T.G.start(i+1);return JSON.stringify([foCount(),T.G.s.queue.map(q=>[q.k,+q.t.toFixed(3)]),Object.keys(T.G.guns)])}).join();T.G.diff=1;const a=f();T.G.HOOK.wave=[];const b=f();T.G.HOOK.wave=w;return a===b}''')
    ok('stages 1 to 20 have the same waves as without this feature', r)
    r = await E('''()=>T.G.foKINDS.map(k=>{foF(31);const e=T.foe(k,150);const a=e.hp;foF(40);const b=T.foe(k,150).hp;T.field(40,2);const c=T.foe(k,150).hp;const M=T.G.EN[k];return [k,a>M.hp,b>a,c>b,!!T.G.NAME[k]&&!!T.G.RANK[k]&&e.fit.length>=3,e.w>0&&e.h>0]})''')
    ok('each has a name, a rank, drones that suit it, and grows with the stage and the difficulty', all(all(x[1:]) for x in r), r)

    print(' Moving, getting hurt, dying')
    r = await E('''()=>T.G.foKINDS.map(k=>{foF(40);T.G.guns={};const e=T.foe(k,150);const x=e.x;T.run(60*3);const w=e.walk;T.run(60*150,()=>e.st==='gun'||e.dead||T.G.s.state!=='play');return [k,Math.abs(x-e.x)>.5,!!w,Math.round(e.x)]})''')
    p = {x[0]: x[3] for x in r}
    ok('every kind drives', all(x[1] and x[2] for x in r), r)
    ok('guns stop at their place: mortar 45 m, howitzer and rocket truck far away', 41 <= p['fmort'] <= 49 and 191 <= p['fhow'] <= 199 and 176 <= p['frock'] <= 184, p)
    r = await E('''()=>T.G.foKINDS.map(k=>[k,...[0,1,2,3,4].map(i=>{foF(38);const e=foStill(k,60),h=e.hp,d=T.G.launch(i,{e});d.hp=1e9;T.run(1500,()=>d.gone);T.run(80);return +((h-Math.max(0,e.dead?0:e.hp))/h).toFixed(2)})])''')
    ok('every drone type hurts every kind', all(min(x[1:]) > 0.005 for x in r), r)
    ok('the first drone in its list is a good choice (over 15% each)', all(x[1 + {'heavy': 4, 'light': 1, 'aa': 3, 'fmort': 2, 'fhow': 1, 'frock': 1}[x[0]]] > .15 for x in r))
    r = await E('''()=>T.G.foKINDS.map(k=>{foF(38);T.foe('rifle',150,{sp:0,cd:1e9});const e=foStill(k,60),s=T.G.s.score,n=T.G.s.stat.k;T.G.hurt(e,1e9,57,1);const c=T.G.s.cells.length;T.run(90);const q=[k,!!e.dead,T.G.s.ens.includes(e),T.G.s.score-s===e.pts,T.G.s.stat.k-n,T.G.foWrecks.length===1&&T.G.foWrecks[0].kind===k,c>0,T.G.rags.length];T.G.draw();T.run(60*25);q.push(T.G.foWrecks.length);return q})''')
    ok('each one dies once, scores, and leaves a wreck with debris that goes away', all(x[1] and not x[2] and x[3] and x[4] == 1 and x[5] and x[6] and x[8] == 0 for x in r), r)
    ok('the mortar team leaves two soldiers on the ground', [x[7] for x in r] == [0, 0, 0, 2, 0, 0])
    r = await E('''()=>{foF(38);const f=(x,y)=>{const e=foStill('heavy',60),h=e.hp;T.G.hurt(e,100,x,y);const d=h-e.hp;T.G.s.ens.pop();return d};const a=[f(55,1),f(60,4),f(65,1),f(55,6)];const e=foStill('tank',60),h=e.hp;T.G.hurt(e,100,55,1);return [...a,h-e.hp]}''')
    ok('heavy armour: half from the front, all from above or behind, other tanks as before', [round(x) for x in r] == [50, 100, 100, 100, 100], r)
    r = await E('''()=>{foF(38);const f=(x,y)=>{const e=foStill('heavy',60),h=e.hp;T.G.blast(x,y,4,300,true,1);const d=h-e.hp;T.G.s.ens.length=0;return d};return [f(55.6,1.2),f(64.4,1.2),f(60,3.8)]}''')
    ok('the same holds for a blast', abs(r[0] * 2 - r[1]) < 1 and r[2] > r[0], r)
    r = await E('''()=>{foF(38);const e=foStill('heavy',60),t=foStill('fmort',80);return [T.G.punch(1,e)/T.G.spec(1).pow,T.G.punch(4,e)/T.G.spec(4).pow,T.G.punch(0,t)/T.G.spec(0).pow]}''')
    ok('the heron counts the armour when it plans', [round(x, 2) for x in r] == [.72, 2.24, .85], r)

    print(' Accuracy and damage by type')
    r = await E('''()=>['rifle','shield','rpg','jeep','light','tank','heavy','boss','aa'].map(k=>{foF(30);T.G.scout(60);const h=T.G.s.her,e=foStill(k,60);T.G.s.stat.s=0;let n=0,dm=new Set();for(let i=0;i<400;i++){T.G.shots.length=0;T.G.shoot(e,60,2,h,k==='rpg');const q=T.G.shots[0];if(q.d)n++;dm.add(q.dmg)}T.G.shots.length=0;return [k,n/400,[...dm].join(),T.G.s.stat.s]})''')
    want = {'rifle': (.3, '1'), 'shield': (.3, '1'), 'rpg': (.25, '5'), 'jeep': (.35, '2'), 'light': (.35, '2'), 'tank': (.25, '3'), 'heavy': (.2, '6'), 'boss': (.4, '4'), 'aa': (.5, '2')}
    ok('from 21 on each type has its own exact accuracy and its own damage', all(abs(x[1] - want[x[0]][0]) < 1e-9 and x[2] == want[x[0]][1] and x[3] == 400 for x in r), r)
    r = await E('''()=>{foF(30);T.G.scout(60);const h=T.G.s.her,a=foStill('aa',60),t=foStill('heavy',60),n={aa:0,heavy:0};for(let i=0;i<200;i++)for(const e of [a,t]){T.G.shots.length=0;T.G.shoot(e,60,2,h);if(T.G.shots[0].d)n[e.kind]++}return n}'''); ok('types shooting in turns do not share luck', r == {'aa': 100, 'heavy': 40}, r)
    r = await E('''()=>[1,12,20].map(L=>['rifle','rpg','jeep','tank','boss'].map(k=>{foF(L);T.G.scout(60);const h=T.G.s.her,e=foStill(k,60);let n=0,dm=0;for(let i=0;i<200;i++){T.G.shots.length=0;T.G.shoot(e,60,2,h);if(T.G.shots[0].d)n++;dm=T.G.shots[0].dmg}return [n,dm]}))''')
    ok('up to stage 20: 30% for all, damage 1 on foot and 2 in vehicles', r == [[[60, 1], [60, 1], [60, 2], [60, 2], [60, 2]]] * 3, r)
    # 50 s: the heavy tank fires every 1.5 to 2.2 s and hits 4 times in every bag of 20, so a whole bag is always emptied
    r = await E('''()=>{const f=k=>{foF(30);foStill('rifle',160);const e=T.foe(k,60,{sp:0,gx:60,hp:1e9}),d=T.G.launch(1);d.hp=d.max=1e9;let hits=[],last=d.hp;d.tx=52;d.ty=8;T.run(60*50,()=>{if(d.hp<last)hits.push(last-d.hp);last=d.hp});return [Math.min(...hits),hits.length]};return {heavy:f('heavy'),tank:f('tank'),light:f('light'),aa:f('aa')}}''')
    # stage 30: every hit on a drone counts 1 + 29 * FIRE = 6.8 times
    ok('a hit in play costs the drone what its type says', [round(r[k][0] / 6.8, 2) for k in ('heavy', 'tank', 'light', 'aa')] == [6, 3, 2, 2] and r['aa'][1] > r['tank'][1], r)
    r = await E('''()=>{const f=(L,k,dt)=>{T.field(L);T.bare();T.G.guns={};for(const q in T.G.guns)delete T.G.guns[q];const e=T.foe(k,9,{stop:20,cd:0});e.see=0;const b=T.G.s.base;T.run(3);return Math.round((b-T.G.s.base)*10)/10};return [f(30,'heavy'),f(30,'light'),f(30,'tank'),f(30,'jeep'),f(10,'tank')]}''')
    ok('at the base: heavy 12, light 4, tank 7 and jeep 1.6 as before', r == [12, 4, 7, 1.6, 7], r)

    print(' Anti-air')
    # pin: held at its normal height; by itself it now climbs, which takes it out of reach 22 m to the side
    r = await E('''()=>{const f=(x,y)=>{foF(30);T.foe('aa',60,{sp:0,gx:60,hp:1e9});T.G.scout(x);const h=T.G.s.her;h.pin=1;h.x=h.tx=x;h.y=y;h.hp=h.max=1e9;T.run(420);return T.G.s.stat.s};return [f(60,12.9),f(82,12.9),f(95,12.9)]}''')
    ok('it reaches a heron right above and 22 m to the side, not at 35 m', r[0] > 10 and r[1] > 10 and r[2] == 0, r)
    r = await E('''()=>{foF(30);const e=T.foe('aa',60,{sp:0,gx:60});T.G.scout(60);const h=T.G.s.her;h.x=60;h.y=12.9;h.msl=0;const n=T.run(60*60,()=>!T.G.s.her||T.G.s.her.dead);return n/60}'''); ok('it brings a heron without missiles down in seconds, not at once', 4 < r < 25, r)
    r = await E('''()=>{foF(30);T.foe('aa',60,{sp:0,gx:60});T.run(600);return [T.G.s.stat.s,T.G.shots.length,T.G.s.base]}'''); ok('nothing in the air: it holds its fire', r == [0, 0, 100], r)
    r = await E('''()=>{T.field(30);T.G.guns={};const h=T.G.s.houses[1];const e=foStill('aa',h.x+14,{cd:0}),d=T.G.launch(0);d.b.setPosition({x:h.x-6,y:3.4});d.hp=1e9;let n=0;T.run(240,()=>{e.cd=Math.min(e.cd,.3);d.b.setPosition({x:h.x-6,y:3.4});d.b.setLinearVelocity({x:0,y:0})});return T.G.s.stat.s}'''); ok('it does not shoot through a house', r == 0, r)

    print(' Shells')
    r = await E('''()=>['fmort','fhow','frock'].map(k=>{foF(33);foG(k,k==='fmort'?45:165);const b=T.G.s.base;let n=0,top=0,seen=new Set();T.run(60*9,()=>{for(const q of T.G.foShells){seen.add(q);top=Math.max(top,T.G.foPos(q).y)}T.G.draw()});return [k,seen.size,b-T.G.s.base,+top.toFixed(1),T.G.seen(T.G.s.ens[0])||false]})''')
    ok('each gun shells the base in an arc, even when nobody sees it', all(x[1] >= 2 and x[2] > 1 and x[3] > 8 and not x[4] for x in r), r)
    ok('the rocket truck fires salvos of 6', r[2][1] == 6, r[2])
    r = await E('''()=>{foF(33);const e=foG('frock',165),xs=[165];let was=0,n=0;T.run(60*200,()=>{const s=!!e.sal;if(s&&!was){n++;if(n>1)xs.push(+e.x.toFixed(2))}was=s;T.G.base=100});return [n,xs]}'''); ok('and it changes its place by a few metres after each', r[0] > 12 and all(3.8 <= abs(a - b) <= 7.2 for a, b in zip(r[1], r[1][1:])) and all(151.8 < x < 168.2 for x in r[1]), r)
    r = await E('''()=>[0,1,2].map(D=>{foF(33,[],D);foG('fhow',165);T.run(60*4,()=>T.G.foShells.length);return T.G.foShells[0].dmg})'''); ok('shell damage follows the difficulty', abs(r[0] / r[1] - .6) < 1e-6 and abs(r[2] / r[1] - 1.4) < 1e-6, r)
    r = await E('''()=>[23,25,28,32,33,36,40].map(L=>{const M=T.G.ST[L-1],t=[];for(let j=0;j<3;j++){foF(L,['dome']);let big=0;for(const [k,n,x] of [['fmort',M.fm,45],['fhow',M.fh,T.G.WORLD-25],['frock',M.fr,T.G.WORLD-40]])for(let i=0;i<(n||0);i++)foG(k,x,{cd:Math.random()*4});t.push(T.run(60*400,()=>T.G.s.state!=='play')/60)}return [L,...t.map(x=>x|0)]})''')
    avg = [sum(x[1:]) / 3 for x in r]; ok('ignoring the guns of a stage loses the base in about 60 to 90 s on medium', all(48 <= a <= 125 for a in avg) and 58 <= sum(avg) / len(avg) <= 95, r)
    r = await E('''()=>{let mx=0;for(let L=21;L<=40;L++)for(const k of ['fmort','fhow','frock']){foF(L,['dome']);foG(k,100);T.run(240,()=>T.G.foShells.length);mx=Math.max(mx,T.G.foShells[0].dmg)}return mx}'''); ok('one shell never takes more than 9 on medium', 0 < r <= 9, r)
    r = await E('''()=>{foF(28);const a=foG('fhow',140),b=foG('fhow',142);const f=()=>{T.run(600,()=>T.G.foShells.length);return T.G.foShells[0].dmg};const x=f();T.G.hurt(a,1e9,139,1);T.run(400,()=>!T.G.foShells.length);const y=f();return [x,y]}'''); ok('killing one of two guns halves the fire, the other does not make up for it', abs(r[0] - r[1]) < 1e-6, r)
    r = await E('''()=>{const f=(x,y)=>{foF(33);foG('fmort',45);const d=T.G.launch(1);const h=d.hp;let s0=T.G.s.stat.h;T.run(60*(y<4?90:20),()=>{d.b.setPosition({x,y});d.b.setLinearVelocity({x:0,y:0});T.G.base=100;return d.hp<h});return [h-d.hp,T.G.s.stat.h-s0]};return [f(4,3.2),f(20,8),f(4,9)]}''')
    ok('a shell hurts a drone only next to where it lands, and it is no shot in the statistics', [[round(x, 2) for x in q] for q in r] == [[7.4, 0], [0, 0], [0, 0]], r)   # 1 + 32 * FIRE at stage 33
    r = await E('''()=>{foF(33);for(const k of ['fmort','fhow','frock'])foG(k,60);T.run(200);const a=T.G.foShells.length;T.G.start(33);const b=[T.G.foShells.length,T.G.foInts.length,T.G.foWrecks.length,T.G.foLone];foF(33);T.run(300);return [a>0,...b,T.G.s.base]}'''); ok('restart with shells in the air clears them', r == [True, 0, 0, 0, 0, 100], r)
    r = await E('''()=>{foF(33);foG('fhow',160);T.G.base=1;T.run(60*20,()=>T.G.s.state!=='play');const a=T.G.s.state;for(let i=0;i<120;i++)T.G.tick(1/60);T.G.draw();return [a,T.G.s.state,T.G.s.base]}'''); ok('a shell that takes the last of the base ends the stage once', r == ['lost', 'lost', 0], r)
    await pg.wait_for_timeout(450); await pg.click('#dgo'); ok('and the retry button starts clean', await E("T.G.s.state==='play'&&T.G.foShells.length===0&&T.G.s.base===100"))

    print(' Dome')
    r = await E('''()=>[23,24,28,29,40].map(L=>{T.field(L);return [!!T.G.guns.dome,!!T.G.guns.radar,T.G.guns.dome?.tier||0]})'''); ok('the dome comes at 24, the radar at 29, stronger every 4 stages', r == [[False, False, 0], [True, False, 1], [True, False, 2], [True, True, 2], [True, True, 5]], r)
    # one shell at a time: the share it stops
    await E('''()=>{window.foRateOf=(L,b=0,n=300)=>{foF(L,['dome']);T.G.foBoost.dome=b;const e=foG('fmort',45),p=T.G.foDome(T.G.guns.dome).p,seen=new Set();T.run(60*3600,()=>{T.G.base=100;e.cd=Math.max(e.cd,0);for(const q of T.G.foShells)seen.add(q);return seen.size>=n});T.G.foBoost.dome=0;const S=T.G.foDomeS;return [S.h/S.t,S.t/n,p]}}''')
    r = await E('()=>[foRateOf(24),foRateOf(40),foRateOf(24,2)]')
    ok('it stops about 55% of single shells', .53 < r[0][0] < .57 and r[0][1] > .95 and abs(r[0][2] - .55) < 1e-9, r[0])
    ok('more with its tier, and with what the base buys', r[1][0] > r[0][0] and abs(r[1][2] - .704) < 1e-6 and abs(r[2][2] - .77) < 1e-6 and r[2][0] > .7, r[1:])
    r = await E('''()=>{let got=0,shot=0;for(let j=0;j<12;j++){foF(33,['dome']);foG('frock',160);const seen=new Set();T.run(60*9,()=>{for(const q of T.G.foShells)seen.add(q)});shot+=seen.size;got+=T.G.foDomeS.h}return [shot,got]}'''); ok('a salvo gets through in part', r[0] == 72 and .08 < r[1] / r[0] < .65, r)
    r = await E('''()=>{foF(33,['dome']);T.G.foDome(T.G.guns.dome);let b=0,lost=0;const e=foG('fmort',45);let stopped=0;for(let i=0;i<40;i++){T.run(600,()=>T.G.foInts.length);const m=T.G.foInts[0];T.G.s.ens.forEach(q=>q.cd=1e9);const h=T.G.s.base;T.run(300,()=>!T.G.foShells.length);if((T.G.s.base===h)!==m.hit)lost++;T.G.base=100;e.cd=0}return lost}'''); ok('a stopped shell does no damage, a missed one does', r == 0, r)
    r = await E('''()=>{foF(33,['dome']);T.foe('rifle',18,{sp:0,cd:1e9});const e=T.foe('fpv',30);T.run(200);return [T.G.foInts.length,T.G.foDomeS.t]}'''); ok('it leaves soldiers and drones to the other guns', r == [0, 0], r)

    print(' Radar')
    r = await E('''()=>{foF(28);const e=foG('fhow',140);T.run(300,()=>T.G.foShells.length);const a=[T.G.seen(e)||false,T.G.foHint>0,!!e.rev];T.run(130);return [...a,T.G.foHint>0]}'''); ok('before 29 a gun that fires stays hidden, with a short hint on the map', r == [False, True, False, False], r)
    r = await E('''()=>{foF(28);const e=foG('fhow',60);T.G.scout(60);T.G.s.her.x=60;T.G.s.her.y=12.9;e.cd=1;T.run(300,()=>T.G.foShells.length);return [T.G.seen(e),T.G.foHint>0]}'''); ok('no hint for a gun we already see', r == [True, False], r)
    r = await E('''()=>[0,2].map(b=>{foF(30,['radar']);T.G.foBoost.radar=b;const e=foG('fhow',140);T.run(300,()=>T.G.foShells.length);e.cd=1e9;T.run(2);const a=T.G.seen(e),n=T.run(900,()=>!T.G.seen(e))/60;T.G.foBoost.radar=0;return [a,+n.toFixed(1),T.G.foHint>0]})''')
    ok('with the radar it shows for about 3 seconds, longer when boosted, then hides', r[0][0] and 2.9 < r[0][1] < 3.4 and 4.1 < r[1][1] < 4.8 and not r[0][2], r)
    r = await E('''()=>{foF(30,['radar']);const e=foStill('fhow',140);T.run(120);return !!T.G.seen(e)}'''); ok('a gun that is silent stays hidden', r is False)
    r = await E('''()=>{foF(30,['radar']);const e=foG('fhow',140);T.run(300,()=>T.G.seen(e));T.G.view(140);const q=T.G.scale;T.G.tap((140-T.G.s.cam)*q.s,innerHeight-(q.band+1)*q.s);const d=T.G.s.drones[0];e.cd=1e9;const n=T.run(60*40,()=>d.gone);return [d?.lock?.e===e||d?.gone,e.hp<e.max||e.dead]}'''); ok('a revealed gun can be tapped, and the drone reaches it after it is hidden again', r == [True, True], r)
    r = await E('''()=>{const f=(lead)=>{foF(30,['radar']);T.G.s.her;__game.auto=true;const e=foG('fhow',140);if(lead){T.G.scout(40);T.G.s.her.x=40;T.G.s.her.y=12.9}else{__game.wing=true;T.run(200)}e.cd=0;let first=null;T.run(900,()=>{T.G.base=100;const d=T.G.s.drones[0];if(d&&d.lock)first=d.lock.e.kind;return first});__game.auto=__game.wing=false;return first};return [f(true),f(false)]}''')
    ok('the heron you lead sends a drone at a revealed gun far outside its zone, the lone guard does not', r == ['fhow', None], r)
    r = await E('''()=>{foF(30,['radar']);__game.auto=true;T.G.scout(60);const h=T.G.s.her;h.x=60;h.y=12.9;h.think=1e9;const t=foStill('boss',62),e=foStill('fhow',150);T.run(3);e.rev=T.G.now+9;T.run(2);h.think=0;T.G.command(.1);const d=T.G.s.drones[0];__game.auto=false;return d&&d.lock.e.kind}'''); ok('a revealed gun ranks above a boss at the front', r == 'fhow', r)

    print(' No stalemates')
    r = await E('''()=>['fmort','fhow','frock','aa'].map(k=>{foF(40);const x=k==='fmort'?45:k==='aa'?35:T.G.WORLD-(k==='fhow'?25:40);const e=T.foe(k,x,{gx:x,cd:1e9});let n=0;for(;n<14&&!e.dead;n++){T.G.s.charge[1]=1;const d=T.G.launch(1,{e});d.hp=1e9;T.run(1500,()=>{e.cd=1e9;return d.gone})}return [k,!!e.dead,n]})'''); ok('drones reach and kill each gun at its place', all(x[1] for x in r), r)
    r = await E('''()=>[1,.7].map((_,j)=>{foF(j?36:28);T.G.s.queue.length=0;const M=[T.foe('fhow',T.G.WORLD-25,{gx:T.G.WORLD-25}),T.foe('aa',35,{gx:35})];let n=0,ok=0;while(n<60*200&&!ok){T.G.base=100;T.G.tick(1/60);n++;ok=M.every(e=>T.G.seen(e)&&e.x<=24)}return [n/60|0,ok,T.G.s.state]})'''); ok('guns left alone come to where the base sees them, also in the dark', all(x[1] and 25 <= x[0] < 120 and x[2] == 'play' for x in r), r)
    r = await E('''()=>{foF(28);const e=foG('fhow',140);foStill('rifle',100);T.G.s.queue.length=0;for(let i=0;i<60*70;i++){T.G.base=100;T.G.tick(1/60)}return [T.G.foLone,!!e.go,e.x]}'''); ok('not while soldiers are still on the field', r[0] == 0 and not r[1] and r[2] == 140, r)
    r = await E('''()=>{foF(33);T.G.s.queue.length=0;const l=['fmort','fhow','frock'].map((k,i)=>foG(k,60+i*9));for(let i=0;i<300;i++)T.G.tick(1/60);const a=T.G.s.state;l.forEach(e=>T.G.hurt(e,1e9,50,1));for(let i=0;i<300;i++)T.G.tick(1/60);T.G.draw();return [a,T.G.s.state]}'''); ok('when only guns are left, killing them wins the stage', r == ['play', 'won'], r)

    print(' Tips and drawing')
    r = await E('''()=>Array.from({length:20},(_,i)=>{const L=i+21,t=new Set(),el=document.getElementById('tip');foF(L);let at=0;T.run(60*20,()=>{if(!el.hidden&&T.G.foTIPS[L]===el.textContent){t.add(1);at=at||T.G.s.stat&&1}});return t.size})''')
    ok('one tip in the first stage of each new kind, none elsewhere', [i + 21 for i, n in enumerate(r) if n] == [23, 24, 27, 28, 33], r)
    r = await E('''()=>{const el=document.getElementById('tip');return [24,29].map(L=>{T.G.start(L);return el.textContent})'''+'}'); ok('dome and radar are announced when they arrive', 'القبّة' in r[0] and 'رادار المدافع' in r[1], r)
    r = await E('''()=>{T.G.start(23);const el=document.getElementById('tip');T.run(120);const early=!el.hidden&&el.textContent===T.G.foTIPS[23];T.run(400);return [early,el.textContent===T.G.foTIPS[23]]}'''); ok('the tip waits a few seconds', r == [False, True], r)
    for w, h in [(1000, 560), (390, 780)]:
        await pg.set_viewport_size({'width': w, 'height': h})
        r = await E('''()=>{const P=CanvasRenderingContext2D.prototype,bad=[];const names=['moveTo','lineTo','ellipse','arc','roundRect','fillRect','translate','rotate'];const old={};for(const n of names){old[n]=P[n];P[n]=function(...a){if(a.some(v=>typeof v==='number'&&!isFinite(v)))bad.push(n);return old[n].apply(this,a)}}
          try{foF(38,['dome','radar','gun','ciws','sam']);T.G.foKINDS.forEach((k,i)=>T.foe(k,50+i*8));T.G.scout(60);T.run(60*14,()=>{T.G.view(T.G.now*9%200);T.G.draw();T.G.hud();T.G.base=100});[...T.G.s.ens].forEach(e=>T.G.hurt(e,1e9,e.x,2));T.run(60,()=>{T.G.view(60);T.G.draw()});
          const S=T.G.s;if(!isFinite(S.base+S.score)||T.G.parts.some(p=>!isFinite(p.x+p.y+p.r)))bad.push('state')}finally{Object.assign(P,old)}return bad}''')
        ok(f'{w}x{h}: everything draws, with no NaN anywhere', r == [], r[:4])
    await pg.set_viewport_size({'width': 1000, 'height': 560})
    r = await E('''()=>[23,28,33,38].map(L=>{T.G.diff=1;T.G.auto=T.G.wing=true;T.G.even=false;T.G.start(L);let bad=0,mx=0,n=0;while(T.G.s.state==='play'&&n<60*400){const a=performance.now();T.G.tick(1/60);mx=Math.max(mx,performance.now()-a);if(n++%200===0){T.G.draw();for(const e of T.G.s.ens)if(!isFinite(e.x+e.y+e.hp))bad++}}T.G.auto=T.G.wing=false;return [L,T.G.s.state,n/60|0,bad]})''')
    # with their real strength: at strength 1 a guard alone can hold for ten minutes
    ok('whole stages with shelling end by themselves', all(x[1] in ('won', 'lost') and not x[3] for x in r), r)
