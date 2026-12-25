"""The racing drones: برق (5, stage 21), سهم (6, stage 26), رعد (7, stage 32)."""
PRE = '''()=>{const G=T.G;window.rc={
  // an empty field without houses or base guns
  clean(L=33){T.field(L);T.bare();for(const q in G.guns)delete G.guns[q];return G.s},
  still(k,x,o={}){const e=T.foe(k,x,{sp:0,cd:1e9,...o});if(e.air){e.y=8;e.alt=8;e.gx=x}return e},
  pos(d){const p=d.b.getPosition();return {x:p.x,y:p.y}},
  sp(d){const v=d.b.getLinearVelocity();return Math.hypot(v.x,v.y)},
  put(d,x,y,vx=0,vy=0){d.b.setPosition(new planck.Vec2(x,y));d.b.setLinearVelocity(new planck.Vec2(vx,vy));d.rcP=d.rcOld=null},
  // run until all drones are gone; returns ticks, or -1
  gone(n=1500,f){return T.run(n,()=>{f&&f();return !G.s.drones.length})}}}'''
CUT = '''sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth).filter(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON'||r.width<40||r.height<40}).map(e=>(e.id||e.textContent.slice(0,14))+' '+e.offsetWidth+'x'+e.offsetHeight)'''

async def test(pg, page, E, ok):
    await E(PRE)
    # ---- data, stages, saves
    r = await E("()=>{const D=T.G.DR;return [D.slice(0,5).map(d=>d.n+d.lv+' '+d.sp).join(),[5,6,7].map(i=>[D[i].n,D[i].lv]),D.length]}")
    ok('three new drones after the old five, which did not move', r == ['نحلة1 17,مطرقة1 10.5,عنقود3 13,شبح5 24,صقر2 15', [['برق', 21], ['سهم', 26], ['رعد', 32]], 8], r)
    r = await E("()=>[1,8,20,21,25,26,31,32,40].map(L=>{T.field(L);return document.querySelectorAll('#bot [data-i]').length})")
    ok('cards appear at stages 21, 26 and 32', r == [2, 5, 5, 6, 6, 7, 7, 8, 8], r)
    r = await E("()=>{T.field(20);const a=[5,6,7].map(i=>T.G.launch(i));T.field(21);return [a,!!T.G.launch(5),T.G.launch(6),T.G.launch(7)]}")
    ok('no racer can be launched before its stage', r == [[None] * 3, True, None, None], r)
    r = await E('''()=>{const f=L=>{T.field(L);T.bare();T.G.up=Object.fromEntries(Object.keys(T.G.up).map(k=>[k,0]));return [0,1,2,3,4].map(i=>{const q=T.G.spec(i);return [q.sp,q.pow,q.rad,q.rt].map(v=>+v.toFixed(3))}).flat()};
      const want=L=>{const l=L-1,B=[[17,62,2.6,2.5],[10.5,165,3.9,6],[13,60,2.6,6.5],[24,105,2.9,5.5],[15,85,2.7,8]];return B.map(d=>[d[0]*(1+Math.min(l*.04,.4)),d[1]*(1+l*.06),d[2]*(1+Math.min(l*.035,.4)),d[3]/(1+l*.02)]).flat().map(v=>+v.toFixed(3))};
      return [1,7,20].every(L=>JSON.stringify(f(L))===JSON.stringify(want(L)))}''')
    ok('the old five keep their numbers', r)
    r = await E('''()=>{const pick=(L,x)=>['rifle','rpg','shield','jeep','tank','boss','fpv','spy'].map(k=>{rc.clean(L);const e=rc.still(k,x);return T.G.suits(e).join('')}).join(' ');return [1,5,12,20].flatMap(L=>[pick(L,20),pick(L,80)])}''')
    ok('stages 1 to 20: the heron picks as before', set(r) == {'02 032 412 142 143 143 03 340'}, r)
    r = await E('''()=>{rc.clean(33);const one=(k,x,o)=>{T.G.s.ens.length=0;const e=rc.still(k,x,o);return T.G.suits(e)[0]};const a=[one('rifle',70),one('rifle',20),one('rpg',70),one('jeep',60),one('tank',60),one('boss',60),one('shield',60),one('fpv',60),one('jeep',70,{arty:1}),one('jeep',20,{arty:1})];
      T.G.s.ens.length=0;const es=[60,64,68].map(x=>rc.still('rifle',x));a.push(T.G.suits(es[1])[0]);T.G.s.ens.length=0;const c=[60,60.6,61,61.6,62].map(x=>rc.still('rifle',x));a.push(T.G.suits(c[2])[0]);
      rc.clean(21);a.push(one('tank',60),one('rifle',70));return a}''')
    ok('later stages: racer for a lone soldier, rpg and guns far away, piercer for vehicles, trio for a spread group', r == [5, 0, 5, 6, 6, 6, 4, 0, 5, 6, 7, 2, 1, 5], r)
    r = await E('''()=>{T.field(33,1,true);T.bare();for(const q in T.G.guns)delete T.G.guns[q];const e=rc.still('tank',62);T.G.scout(62);T.G.s.her.x=62;T.G.s.her.y=12.9;T.run(200,()=>T.G.s.drones.length);const i=T.G.s.drones[0]?.i;const n=T.run(3600,()=>e.dead);return [i,n>0]}''')
    ok('the heron sends the piercer at a tank and finishes it', r == [6, True], r)
    r = await E('''()=>{T.field(33,1,true);T.bare();for(const q in T.G.guns)delete T.G.guns[q];const es=[58,62,66].map(x=>rc.still('rifle',x));T.G.scout(62);T.G.s.her.x=62;T.G.s.her.y=12.9;T.run(600,()=>es.every(e=>e.dead));return [es.filter(e=>e.dead).length,T.G.s.drones.length<4]}''')
    ok('the heron clears a spread group', r[0] == 3, r)

    # ---- speed
    r = await E('''()=>[5,6,7].map(i=>{rc.clean(33);T.G.up=Object.fromEntries(Object.keys(T.G.up).map(k=>[k,0]));const d=T.G.launch(i);d.tx=190;d.ty=9;let top=0,t40=0;T.run(300,()=>{const s=rc.sp(d);if(!t40&&s>d.sp*.9)t40=T.G.now;top=Math.max(top,s)});return [top,d.sp,T.G.DR[i].sp]})''')
    ok('top speeds are reached and are about 46, 37 and 33 m/s without upgrades', all(x[0] > x[1] * .97 and x[2] <= x[1] < x[2] * 1.12 for x in r), [[round(y, 1) for y in x] for x in r])
    r = await E('''()=>{T.G.start(21);T.G.up={...T.G.up,sp:30};const a=[5,6,7].map(i=>T.G.spec(i).sp);T.G.start(21);return a}'''); ok('speed upgrades never go past the limit', r == [60, 52, 48], r)
    r = await E('''()=>[0,3,5].map(i=>{rc.clean(33);const d=T.G.launch(i);d.tx=190;d.ty=9;const t0=T.G.now;T.run(900,()=>rc.pos(d).x>44);return T.G.now-t0})'''); ok('the racer covers 40 m much sooner than bee and ghost', r[2] < r[0] * .65 and r[2] < r[1] * .8, [round(x, 2) for x in r])
    r = await E('''()=>[5,6,7].map(i=>{rc.clean(33);const d=T.G.launch(i);d.tx=80;d.ty=9;let mx=0;const n=T.run(600,()=>{mx=Math.max(mx,rc.pos(d).x);return Math.abs(rc.pos(d).x-80)<.3&&rc.sp(d)<.5});return [n,mx-80,Math.abs(d.b.getAngle())]})''')
    ok('sent to a point it stops there without running past, standing on its tail', all(x[0] > 0 and x[1] < 1.5 and x[2] < .25 for x in r), r)
    r = await E('''()=>[1,-1].map(k=>{rc.clean(33);const d=T.G.launch(5);rc.put(d,100,9);d.tx=100+80*k;d.ty=9;let a=0;T.run(60,()=>{a=d.b.getAngle()});return a})'''); ok('it leans far forward at speed, both ways', r[0] < -1.2 and r[1] > 1.2, r)

    # ---- every kind of target
    for i, who in ((5, 'racer'), (6, 'piercer'), (7, 'trio')):
        r = await E('''i=>["rifle","rpg","shield","jeep","tank","boss","fpv","spy"].map(k=>{let w=0;for(let j=0;j<5;j++){rc.clean(33);const e=T.foe(k,25+j*28,{cd:1e9,hp:1e7,max:1e7});if(e.air){e.y=8;e.alt=8;e.sp=0}T.G.launch(i,{e});const n=rc.gone(900,()=>{e.cd=1e9});if(n>0&&n<420&&e.hp<1e7)w++}return k+':'+w})''', i)
        ok(f'{who} hits every target, near and far, without circling', all(x.endswith(':5') for x in r), ' '.join(r))
    r = await E('''()=>{let miss=0,slow=0;for(let k=0;k<400;k++){rc.clean(33);const i=5+k%2,e=T.foe(['rifle','rpg'][k%3%2],20+Math.random()*150,{cd:1e9,hp:1e7});const d=T.G.launch(i,{e});rc.put(d,Math.random()*190+3,3.5+Math.random()*10.5,Math.random()*90-45,Math.random()*40-20);const n=rc.gone(900,()=>{e.cd=1e9});if(e.hp===1e7)miss++;if(n<0||n>480)slow++}return [miss,slow]}''')
    ok('400 random approaches at any angle and speed: always a hit, never an orbit', r == [0, 0], r)
    r = await E('''()=>{const f=(i,k)=>{rc.clean(30);const e=rc.still(k,70,{hp:1e7,max:1e7});T.G.launch(i,{e});rc.gone(900);return 1e7-e.hp};return [f(6,'tank'),f(0,'tank'),f(1,'tank'),f(5,'tank')]}'''); ok('the piercer hits a tank harder than a hammer does', r[0] > r[2] > r[3] > 0, [round(x) for x in r])

    # ---- speed bonus of the piercer
    r = await E('''()=>{const f=v=>{rc.clean(30);const e=rc.still('tank',70,{hp:1e7,max:1e7});const d=T.G.launch(6);rc.put(d,70-2.8-.25,1.5,v,0);T.run(5,()=>d.gone);return [d.gone,1e7-e.hp]};return [f(3),f(12),f(24),f(40)]}''')
    ok('its damage grows with the impact speed: full only when it arrives fast', all(x[0] for x in r) and r[0][1] == r[1][1] < r[2][1] < r[3][1] and r[3][1] / r[0][1] > 2.2, [round(x[1]) for x in r])

    # ---- no tunnelling
    r = await E('''()=>{const bad=[];let hits=0;for(let k=0;k<120;k++){const S=T.field(33);const h=S.houses[k%S.houses.length],row=k%2&&h.floors>1?4:2,y=(row+.5)*1.15,left=k%4<2;const d=T.G.launch(5+k%3);T.run(1);for(const q of [...T.G.s.drones])if(q!==d){q.crash=true}T.run(1);
        const x=left?h.x-3-Math.random():h.x+11+Math.random(),v=(left?1:-1)*(30+Math.random()*30);rc.put(d,x,y,v,0);d.tx=left?h.x+30:h.x-22;d.ty=y;let deep=0;T.run(40,()=>{if(!d.gone){const p=rc.pos(d);deep=Math.max(deep,left?p.x-h.x:h.x+8.05-p.x)}return d.gone});if(deep>1.15)bad.push([k,+deep.toFixed(2)]);if(d.gone)hits++}return [bad,hits]}''')
    ok('120 runs at 30 to 60 m/s into a wall: none gets past it, all go off', r == [[], 120], r)
    r = await E('''()=>{let low=9,left=0;for(let k=0;k<400;k++){rc.clean(33);const d=T.G.launch(5+k%2);rc.put(d,60+Math.random()*60,6+Math.random()*6,Math.random()*60-30,-60);d.tx=100;d.ty=-30;T.run(60,()=>{if(!d.gone)low=Math.min(low,rc.pos(d).y);return d.gone});if(!d.gone&&!(rc.pos(d).y>.3))left++}return [low,left]}''')
    ok('400 dives into the ground at 60 m/s: none goes through, each goes off or pulls up', r[0] > .05 and r[1] == 0, r)
    r = await E('''()=>{let miss=0;for(let k=0;k<200;k++){rc.clean(33);const kind=['rifle','jeep','tank','fpv'][k%4],e=rc.still(kind,100,{hp:1e7,max:1e7});const mid=e.air?9:e.veh?e.h*.6:1;const d=T.G.launch(5+k%2);const s=k%8<4?1:-1;rc.put(d,100-s*(5+Math.random()),mid+(Math.random()-.5)*(e.veh?.8:1.6),s*60,0);d.tx=100+s*60;d.ty=rc.pos(d).y;T.run(30,()=>{e.cd=1e9;return d.gone});if(!d.gone||e.hp===1e7)miss++}return miss}''')
    ok('200 fly-bys at 60 m/s within 0.8 m: contact always registers', r == 0, r)
    r = await E('''()=>{let out=0;for(const [x,vx] of [[185,60],[4,-60]])for(const y of [3,13]){rc.clean(33);const d=T.G.launch(5);rc.put(d,x,y,vx,30);d.tx=x<9?-40:400;d.ty=40;T.run(200,()=>{if(d.gone)return true;const p=rc.pos(d);if(p.x<-1||p.x>T.G.WORLD+2||p.y>17)out++})}return out}'''); ok('it stays inside the field and under the ceiling', r == 0, r)

    # ---- houses
    r = await E('''()=>[5,6,7].map(i=>[0,1].map(fl=>[0,1].map(from=>{let w=0;for(let k=0;k<6;k++){const S=T.field(33);const hs=S.houses.filter(h=>h.floors===2&&!h.shut),h=hs[k%hs.length];if(!h){k--;continue}const e=T.foe('rifle',h.x+2.5+(k%3)*1.5,{y:fl*4*1.15,st:'hide',hid:99,home:h,cd:1e9,hp:1});const d=T.G.launch(i,{e});if(from)rc.put(d,h.x+20,9);let x=0;rc.gone(900,()=>{if(!e.dead)for(const q of T.G.s.drones){const p=rc.pos(q);if(p.x>h.x+.9&&p.x<h.x+7.2&&p.y<h.top*1.15)x=1}});if(x&&e.dead)w++}return w})))''')
    ok('all three get in by door and window, both floors, from either side', r == [[[6, 6], [6, 6]]] * 3, r)
    r = await E('''()=>[0,1].map(fl=>[6,5].map(i=>{let w=0,cut=0,n=0;for(let k=0;k<40&&n<4;k++){const S=T.field(33);const h=S.houses.find(h=>h.shut&&h.floors>fl);if(!h)continue;n++;const e=T.foe('rifle',h.x+4,{y:fl*4*1.15,st:'hide',hid:99,home:h,cd:1e9,hp:1});const d=T.G.launch(i,{e});let x=0;T.run(900,()=>{if(!d.gone)x=rc.pos(d).x;return d.gone});if(e.dead&&x>h.x+1.2)w++;if(d.pierced)cut++}return [n,w,cut]}))''')
    ok('piercer breaks a shut door or shutter and reaches the soldier inside; the racer goes off on it', all(a[0] == 4 and a[1:] == [4, 4] and b[1:] == [0, 0] for a, b in r), r)
    r = await E('''()=>{for(let k=0;k<40;k++){const S=T.field(33);const h=S.houses.find(h=>h.shut);if(!h)continue;const d=T.G.launch(6);rc.put(d,h.x-4,1.15,30,0);d.tx=h.x+4;d.ty=1.15;let alive=false;T.run(25,()=>{if(!d.gone&&rc.pos(d).x>h.x+1.3)alive=true;return alive});return [alive,!!h.g['0,3'],h.left>.8]}}'''); ok('the door is gone, the house still stands, the piercer flies on', r == [True] * 3, r)
    r = await E('''()=>{const S=T.field(33),h=S.houses[0],n=S.cells.length;const d=T.G.launch(6);rc.put(d,h.x-4,2.9,35,0);d.tx=h.x+4;d.ty=2.9;T.run(40,()=>d.gone);return [d.gone,d.pierced||0]}'''); ok('stone stops the piercer', r == [True, 0], r)

    # ---- trio
    r = await E('''()=>{rc.clean(33);const es=[60,64,68,72].map(x=>rc.still('rifle',x,{hp:1e6,max:1e6}));es.forEach(e=>e.seen=1e9);const c=T.G.s.charge[7],d=T.G.launch(7,{e:es[1]});T.run(2);const S=T.G.s,l=S.drones.map(q=>es.indexOf(q.lock.e)),u=c-S.charge[7];const n=rc.gone();return [l.length,l[0],new Set(l).size,u>.9&&u<1.01,n>0,es.filter(e=>e.hp<1e6).length]}''')
    ok('one launch sends three at three different targets, for one charge, and all go off', r[0:5] == [3, 1, 3, True, True] and r[5] >= 3, r)
    r = await E('''()=>{rc.clean(33);const e=rc.still('boss',70);rc.still('rifle',64).seen=1e9;T.G.launch(7,{e});T.run(2);const a=T.G.s.drones.every(q=>q.lock.e===e);return [a,T.G.s.drones.length,rc.gone()>0]}'''); ok('all three go for a big target', r == [True, 3, True], r)
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(7);d.tx=60;d.ty=8;T.run(240);const S=T.G.s,p=S.drones.map(rc.pos),gap=Math.max(...p.map(q=>Math.hypot(q.x-p[0].x,q.y-p[0].y)));T.G.fire(d);const n=rc.gone(400);return [p.length,gap,S.act===null,n>0]}'''); ok('flown by hand they keep formation, and the button sets off all three', r[0] == 3 and r[1] < 2 and r[3], r)
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(7);d.tx=60;d.ty=8;T.run(200);T.G.damage(d,99);T.run(3);const S=T.G.s,w=S.drones.filter(q=>!q.dead);const a=S.act&&S.act!==d&&!S.act.dead&&w.includes(S.act)&&w.length===2;T.run(300);return [a,T.G.s.drones.length,T.G.s.act.wings.length]}'''); ok('leader shot down: a wing takes over for the player', r == [True, 2, 1], r)
    r = await E('''()=>{rc.clean(33);const es=[60,64,68].map(x=>rc.still('rifle',x));es.forEach(e=>e.seen=1e9);const d=T.G.launch(7,{e:es[0]});T.run(20);T.G.damage(d.wings[0],99);const n=rc.gone();return n>0}'''); ok('one wing shot down: the others finish', r)
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(7,{x:70,y:3});const n=rc.gone();return n>0}'''); ok('a trio sent to a place goes off there', r)

    # ---- target dies on the way, stage end, restart
    r = await E('''()=>[5,6,7].map(i=>{rc.clean(33);const a=rc.still('rifle',70),b=rc.still('rifle',77,{hp:1e6});b.seen=1e9;const d=T.G.launch(i,{e:a});T.run(35);T.G.s.drones.forEach(q=>q.x0=1);const mid=!d.gone;T.G.hurt(a,1e9,60,1);b.seen=1e9;let sw=false;const n=rc.gone(1200,()=>{b.seen=1e9;if(d.lock&&d.lock.e===b)sw=true});return [mid,sw,n>0,b.hp<1e6]})''')
    ok('its target dies on the way: it takes the next one close by', r == [[True] * 4] * 3, r)
    r = await E('''()=>[5,6].map(i=>{rc.clean(33);const a=rc.still('rifle',70);const d=T.G.launch(i,{e:a});T.run(35);T.G.hurt(a,1e9,60,1);T.run(200);const p=d.gone?null:rc.pos(d);return [d.gone||false,d.lock,T.G.s.act===d,p&&p.y>5.5&&p.x<80,rc.sp(d)<1]})'''); ok('nobody else there: it stops, hovers and waits for the player', r == [[False, None, True, True, True]] * 2, r)
    r = await E('''()=>{rc.clean(33);const e=rc.still('rifle',60);T.G.launch(7,{e});T.run(20);const a=T.G.s.drones.length;T.field(33);const b=[T.G.s.drones.length,T.G.rcTrails().length];T.run(30);T.G.draw();return [a,...b]}'''); ok('a restart clears drones and streaks', r == [3, 0, 0], r)
    r = await E('''()=>{rc.clean(33);const e=rc.still('rifle',60,{hp:1});T.G.launch(7,{e});T.G.s.queue.length=0;for(let i=0;i<1200&&T.G.s.state==='play';i++)T.G.tick(1/60);const s=T.G.s.state;for(let i=0;i<200;i++)T.G.tick(1/60);T.G.draw();return [s,document.getElementById('evo').hidden]}'''); ok('a trio that ends the stage wins it cleanly, the dialog draws all eight', r == ['won', False], r)
    r = await E('''()=>{rc.clean(33);const S=T.G.s;const n=T.G.spec(5).cap;for(let i=0;i<n;i++)if(!T.G.launch(5))return 'early';const no=T.G.launch(5);const t=T.run(600,()=>T.G.s.charge[5]>=1)/60;return [no,n>=5,t,T.G.spec(5).rt]}'''); ok('five or more ready, none when empty, back after its recharge time', r[0] is None and r[1] and abs(r[2] - r[3]) < .1 and r[3] < 2.3, r)

    # ---- being noticed and being hit
    r = await E('''()=>[0,3,5,6,7].map(i=>{rc.clean(33);rc.still('rifle',60,{cd:0,bold:1,hp:1e9});const d=T.G.launch(i);T.run(1);T.G.s.drones.forEach(q=>q.hp=1e9);rc.put(d,52,8);d.tx=52;d.ty=8;T.G.s.drones.forEach(q=>{if(q!==d){rc.put(q,51,8)}});const s0=T.G.s.stat.s;return T.run(300,()=>T.G.s.stat.s>s0)/60})'''); ok('at the same distance the enemy needs longer to notice them', r[0] > 0 and r[2] > r[0] * 1.7 and r[3] > r[0] * 1.4 and r[4] > r[0] * 1.25, [round(x, 2) for x in r])
    r = await E('''()=>[0,5].map(i=>{rc.clean(33);rc.still('rifle',60,{cd:0,bold:1,hp:1e9});const d=T.G.launch(i);d.hp=1e9;rc.put(d,44,8);d.tx=44;d.ty=8;T.run(240);return T.G.s.stat.s>0})'''); ok('and it must be closer to be noticed at all', r == [True, False], r)
    r = await E('''()=>{rc.clean(33);for(let i=0;i<6;i++)rc.still('rifle',60+i,{hp:1e9,bold:1,cd:1});const d=T.G.launch(5);d.hp=d.max=1e9;rc.put(d,56,8);d.tx=56;d.ty=8;T.run(60*110);const S=T.G.s.stat;return [S.s,S.h/S.s]}'''); ok('shots at them still hit about 30%', r[0] > 400 and .26 < r[1] < .31, r)
    r = await E('''()=>{const f=i=>{let hit=0;for(let k=0;k<12;k++){rc.clean(33);const e=T.foe('rifle',70,{cd:0,bold:1,sp:0,hp:1e7});const d=T.G.launch(i,{e});d.hp=1e9;T.run(900,()=>d.gone);hit+=T.G.s.stat.s}return hit};return [f(0),f(5)]}'''); ok('on its way in the racer is shot at far less than a bee', r[1] < r[0] * .4, r)

    # ---- by hand: keys, one finger, camera
    await E("()=>{rc.clean(33)}"); a = []
    for k in '789': await pg.keyboard.press(k); a.append(await E('__game.s.sel'))
    ok('keys 7, 8 and 9 launch them', a == [5, 6, 7], a); await pg.keyboard.press('6'); ok('key 6 is still the heron', await E('!!__game.s.her&&__game.s.act===__game.s.her'))
    await E("()=>{T.field(8)}"); n = await E('__game.s.drones.length'); await pg.keyboard.press('7'); ok('key 7 does nothing on an early stage', await E('__game.s.drones.length') == n == 0)
    # the finger is simulated on the pointer state, so that real time plays no part
    await E('''()=>{window.finger=(fx,fy)=>{const p=T.G.ptr;Object.assign(p,{down:true,id:-5,mode:'fly',x:innerWidth*fx,y:innerHeight*fy,x0:0,y0:0,t:0,moved:99})};window.unfinger=()=>{T.G.ptr.down=false;T.G.ptr.mode=''}}''')
    r = await E('''()=>[5,6,7].map(i=>{rc.clean(33);const d=T.G.launch(i);T.run(30);const {s,viewW}=T.G.scale,near=.42+6.1/viewW,scr=()=>(rc.pos(d).x-T.G.s.cam)*s/innerWidth;const o=[];for(const fx of [.95,near]){finger(fx,.4);let lo=1,hi=0,t=0;T.run(110,()=>{if(++t>60){lo=Math.min(lo,scr());hi=Math.max(hi,scr())}});o.push([rc.sp(d),lo,hi])}unfinger();const x0=rc.pos(d).x;let mx=0;T.run(120,()=>{mx=Math.max(mx,rc.pos(d).x-x0)});o.push([rc.sp(d),mx,rc.pos(d).x-x0]);return o})''')
    ok('one finger far ahead: fast, and the camera keeps it on the screen', all(x[0][0] > 26 and .3 < x[0][1] <= x[0][2] < .9 for x in r), r)
    ok('the finger closer to it: slower and steady', all(x[1][0] < x[0][0] * .75 for x in r), [[round(y[0], 1) for y in x] for x in r])
    ok('letting go: it brakes and stays, no spring back', all(x[2][0] < 1 and x[2][1] < 9 and x[2][1] - x[2][2] < 1 for x in r))
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(5);rc.put(d,60,9);T.G.view(60);let worst=0;for(const [fx,fy] of [[.8,.3],[.2,.6],[.5,.2],[.45,.7]]){finger(fx,fy);T.run(90);if(d.gone)return -1}T.G.draw();unfinger();return rc.pos(d).y}'''); ok('steering low, high and back does not crash it', r > .5, r)
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(5);d.tx=9;T.run(60);dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight'}));T.run(6);const a=rc.sp(d);T.run(60);const b=rc.sp(d);dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight'}));T.run(90);const c=rc.sp(d);dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown'}));T.run(200);const e=!d.gone&&rc.pos(d).y;dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowDown'}));return [a,b,c,e]}'''); ok('keys: gentle at first, then full speed, stops on release, down does not hit the ground', 3 < r[0] < 22 and r[1] > 44 and r[2] < 1 and r[3] and r[3] > .4, r)
    r = await E('''()=>{rc.clean(33);const d=T.G.launch(5);T.run(20);T.G.fire(d);T.run(2);return d.gone}'''); ok('the button sets it off', r)

    # ---- tips
    r = await E('''()=>[21,26,32,33].map(L=>{T.field(L);const t=document.getElementById('tip'),a=t.hidden?'':t.textContent;t.hidden=true;let at=0;T.run(60*12,()=>{if(!t.hidden&&t.textContent.startsWith('درون سباق')){at=1;return true}});return [a.includes('برق')||a.includes('سهم')||a.includes('رعد'),at?t.textContent.slice(0,24):'']})''')
    ok('one tip about 9 s into stages 21, 26 and 32, none at the start', [x[0] for x in r] == [False] * 4 and 'برق' in r[0][1] and 'سهم' in r[1][1] and 'رعد' in r[2][1] and r[3][1] == '', r)
    r = await E('''()=>{T.field(21);const t=document.getElementById('tip');t.textContent='x';t.hidden=false;T.run(60*2);t.hidden=false;let early=false;for(let i=0;i<60*10;i++){t.hidden=false;t.textContent='x';T.run(1);if(t.textContent!=='x')early=true}return early}'''); ok('it waits while another tip is up', r is False)

    # ---- drawing: every size, flash, tier; saves
    r = await E('''()=>{const c=document.createElement('canvas');c.width=c.height=80;const x=c.getContext('2d',{willReadFrequently:true}),ink=(i,...a)=>{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,80,80);x.setTransform(34,0,0,-34,40,40);drawDrone(x,i,...a);return x.getImageData(0,0,80,80).data.filter((v,k)=>k%4===3&&v>40).length};const out=[];for(const i of [5,6,7])for(let t=1;t<6;t++)out.push(ink(i,t,1)>300,ink(i,t,1,false,0)>200,ink(i,t,1,true,0)>200);const d=x.globalAlpha;return [out.every(Boolean),d]}'''); ok('drawn at every generation, posed and in flight, and the canvas state is restored', r == [True, 1], r)
    await E('''()=>{__game.start(33);__game.launch(6);localStorage.setItem('drone-swarm',JSON.stringify(__game.pack()))}'''); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game')
    a = await E('__game.s.sel'); await E('()=>__game.start(33)'); b = await E('__game.s.sel'); await E('()=>__game.start(5)'); c = await E('__game.s.sel'); ok('the picked racer survives a reload, and an early stage falls back to the bee', [a, b, c] == [6, 6, 0], [a, b, c])
    await E('''()=>{__game.stages();localStorage.setItem('drone-swarm',JSON.stringify({level:4,up:{sp:1},score:9,sel:3}))}'''); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game'); a = await E('[__game.s.sel,__game.maxL,__game.DR[__game.s.sel].n]'); ok('an old save keeps its pick', a == [3, 4, 'شبح'], a)

    # ---- layouts with 8 cards
    JS = '()=>{__game.auto=false;__game.wing=false;__game.start(33);__game.hud()}'
    for w, h, t in ((360, 640, 1), (390, 780, 1), (667, 375, 1), (844, 390, 1), (1000, 560, 0)):
        q = await page(w, h, has_touch=bool(t), is_mobile=bool(t)); await q.evaluate(JS); await q.wait_for_timeout(150)
        if t:                                                    # a phone: one row of 8 in a tray that scrolls (phone.js)
            import __main__ as M
            await q.tap('[data-tab=air]'); await q.wait_for_timeout(200); bad = await q.evaluate(M.PHFIT); n = await q.locator('#row .grp:not([hidden]) [data-i]').count(); await q.tap('[data-tab=planes]'); await q.wait_for_timeout(200); bad += await q.evaluate(M.PHFIT)
            await q.tap('[data-tab=air]'); await q.tap('#bot [data-i="7"]'); bad += [] if await q.evaluate('__game.s.sel===7&&__game.s.drones.length>0&&!__game.phOn') else ['tap']
            ok(f'{w}x{h}: 8 cards in the tray, nothing cut off, the ground stays visible', not bad and n == 8, [bad, n]); await q.context.close(); continue
        bad = await q.evaluate(CUT, '#bot button')
        g = await q.evaluate('''()=>{const R=e=>e.getBoundingClientRect(),c=[...document.querySelectorAll('#bot [data-i]')],{s,band:bm}=__game.scale,band=bm*s;const over=c.some((a,i)=>c.some((b,j)=>j>i&&R(a).left<R(b).right-1&&R(b).left<R(a).right-1&&R(a).top<R(b).bottom-1&&R(b).top<R(a).bottom-1));return {n:c.length,rows:new Set(c.map(e=>Math.round(R(e).top/20))).size,over,free:R(document.getElementById('tabs')).top-(innerHeight-band),names:c.every(e=>{const a=R(e.querySelector('.nm')),b=R(e);return a.left>=b.left&&a.right<=b.right&&a.bottom<=b.bottom})}}''')
        await q.evaluate("()=>{__game.tab('planes');__game.hud()}"); bad += await q.evaluate(CUT, '#bot button')
        ok(f'{w}x{h}: 8 cards fit, nothing cut off, the ground stays visible', not bad and g['n'] == 8 and g['rows'] == 1 and not g['over'] and g['free'] >= 2 and g['names'], [bad, g]); await q.context.close()
    import __main__ as M
    q = await page(360, 640); await q.evaluate('()=>{__game.start(21);__game.phTray("air")}'); await q.wait_for_timeout(250); r = await q.evaluate(M.PHFIT); ok('360 wide with 6 cards: one row, with a hint that it scrolls', not r and await q.locator('#row .grp:not([hidden]) .card').count() == 6, r); await q.context.close()

    import __main__; await E(__main__.JS)
    r = await E('''()=>{const G=T.G;T.field(32);T.bare();const d=G.launch(7);d.tx=30;d.ty=9;T.run(90);const w=d.wings[0];T.foe('tank',80,{sp:0,cd:1e9,hp:1e6});d.crash=true;T.run(2);const a=!!w.lock,p=w.b.getPosition(),s=G.scale;G.view(p.x);G.tap((p.x-G.s.cam)*s.s,innerHeight-(s.band+p.y)*s.s);const b=G.s.act===w;T.run(240);return [a,b,!!w.lock,!!w.gone]}''')
    ok('a tap takes back a wing of the trio whose leader is gone', r == [True, True, False, False], r)
