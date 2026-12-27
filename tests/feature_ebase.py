"""The enemy base (ebase.js): where it stands, what hurts it, armour, fallen parts, the last stand, the fall, losing first, screens."""

import __main__ as M
HELP = '''()=>{const G=T.G;window.eb={
 // go: stage L with its base, nobody else but one harmless soldier in the middle; no houses, no turrets, no orders. last: he is gone and the queue is empty
 go(L,o={}){G.auto=G.wing=!!o.auto;G.diff=o.d??1;G.even=true;G.bdLend=!!o.lend;G.start(L);G.bdLend=true;T.bare();if(!o.guns)for(const k in G.guns)delete G.guns[k];eb.clear();G.ebTold=true;G.hints=[];if(o.last){G.s.queue.length=0;G.ebN=10;eb.run(2)}else{G.s.queue.push({k:'rifle',t:1e9});eb.still('rifle',o.x??60)}return G},
 clear(){const l=G.s.ens;for(let i=l.length;i--;)if(!l[i].eb)l.splice(i,1);G.s.queue.length=0},
 still:(k,x,o={})=>T.foe(k,x,{sp:0,cd:1e9,hp:1e9,...o}),
 run(n,f){for(let i=0;i<n;i++){if(G.s.queue[0]?.t>1e8)G.s.queue[0].t=1e9+G.now;G.tick(1/60);if(f&&f())return i}return -1},
 part:k=>G.ebParts.find(e=>e.kind===k), kill(k){const e=eb.part(k);if(e&&!e.dead)G.hurt(e,1e12,e.x-1,1)}, fall(){for(const e of [...G.ebLive])G.hurt(e,1e12,e.x-1,1)},
 tip:()=>{const e=document.getElementById('tip');return e.hidden?'':e.textContent}, end(){G.view(G.WORLD+3-G.scale.viewW/2)},
 xy:(x,y)=>{const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]},
 hp:()=>G.ebLive.reduce((a,e)=>a+e.hp,0)}}'''


async def test(pg, page, E, ok):
    await E(HELP)
    print(' Where it stands')
    r = await E('''()=>{const G=T.G,out=[];let was=0;for(let L=1;L<=42;L++){eb.go(L);const l=G.ebParts,k=l.map(e=>e.kind),W=G.WORLD;if(L===1){if(l.length||G.ebOn())out.push([1,k]);continue}
      const hp=l.reduce((a,e)=>a+e.max,0);if(hp<=was)out.push([L,'hp',hp]);was=hp;if(!k.includes('ebhq')||!k.includes('ebcamp')||k.includes('ebgun')!==L>2||k.includes('ebgate')!==L>5||k.includes('ebdepot')!==L>10)out.push([L,k]);
      l.forEach((e,i)=>{if(e.x-e.w/2<W-17.5||e.x+e.w/2>W+3||i&&e.x-e.w/2<l[i-1].x+l[i-1].w/2-.3||e.hp!==e.max)out.push([L,e.kind,e.x-W])})}return out}''')
    ok('none in stage 1; a small camp in 2, a gun from 3, a gate from 6, a depot from 11; at the far end, side by side, tougher with every stage', r == [], r[:4])
    r = await E("()=>[0,1,2].map(d=>{eb.go(10,{d});return Math.round(eb.hp())})"); ok('tougher on the harder settings', r[0] < r[1] < r[2], r)
    r = await E('''()=>{const G=T.G,o=[];for(const L of [2,6,13,21,31]){o.push([L-1,L].map(q=>G.ebTier(q)))}return o}'''); ok('five looks: camp, outpost, concrete, fortress, citadel', [x[1] for x in r] == [1, 2, 3, 4, 5] and all(a < b or b == 1 for a, b in r), r)
    r = await E('''()=>{const G=T.G;return [3,8,15,25,40].map(L=>{G.maxL=1;G.auto=G.wing=true;G.even=false;G.start(L);const e=G.s.ens.filter(e=>!e.eb);let back=0,seen=new Set();for(let i=0;i<60*40&&G.s.state==='play';i++){G.tick(1/60);for(const e of G.s.ens)if(!e.eb&&!seen.has(e)){seen.add(e);if(!e.air&&e.kind!=='dart'&&seen.size>3&&e.x<G.WORLD+1)back++}}return [e.length,back]})}'''); ok('the squads come out of it', all(x == [3, 0] for x in r), r)

    print(' Weapons')
    r = await E('''()=>[3,8,40].map(L=>T.G.DR.map((d,i)=>{if(L<d.lv)return 1;eb.go(L,{last:1});const G=T.G,e=eb.part(L>5?'ebhq':'ebcamp');delete e.reach;const h=e.hp,q=G.launch(i,{e});q.hp=q.max=1e9;eb.run(60*30,()=>q.gone);eb.run(50);return e.hp<h||e.dead?1:0}))''')
    ok('every drone reaches the far end on fields of 112 and 220 m, past the parts in front, and hurts the one it was sent at', all(all(x) for x in r), r)
    r = await E('''()=>{const G=eb.go(8,{last:1}),e=eb.part('ebgate'),d=G.launch(1);d.hp=d.max=1e9;d.b.setPosition({x:e.x-9,y:1.5});d.tx=e.x+20;d.ty=1.5;d.rest=0;eb.run(400,()=>{d.rest=0;return d.gone});return [d.gone||false,e.hp<e.max]}'''); ok('steered by hand it goes off on the first wall it meets', r == [True, True], r)
    r = await E('''()=>{const G=eb.go(25,{last:1}),out={};const put=(k,x)=>{T.need(k);G.pnTake(k,x);const o=G.pnF[k].o;o.x=o.tx=x;o.y=o.alt;o.pin=1;o.hp=o.max=1e9;return o};const o=put('reaper',G.WORLD-12);eb.part('ebhq').hp=1e6;eb.run(5);const h=eb.hp(),hv=o.hv,ms=o.ms,q=eb.part('ebhq');G.view(q.x);let p=eb.xy(q.x,2);G.tap(...p);const hv2=o.hv;eb.run(300);out.bomb=[hv-hv2,eb.hp()<h];o.hv=0;const h2=eb.hp();G.view(q.x);p=eb.xy(q.x,2);o.tcd=0;G.tap(...p);out.ms=o.ms<ms;eb.run(240);out.hit=eb.hp()<h2;
      eb.go(33,{last:1});const t=put('tb2',G.WORLD-12);t.mcd=t.tcd=0;eb.run(3);const h3=eb.hp(),m=eb.part('ebcamp');G.view(m.x);G.tap(...eb.xy(m.x,1));eb.run(240);out.tb2=[t.ms<4,eb.hp()<h3,G.pnLased(m)];return out}''')
    ok('reaper: a heavy bomb on a tap, then missiles; bayraktar: a missile, and its laser counts there', r['bomb'] == [1, True] and r['ms'] and r['hit'] and r['tb2'] == [True, True, True], r)
    r = await E('''()=>{const G=eb.go(12);const g=eb.part('ebgun');G.scout(g.x-6);const h=G.s.her;h.x=g.x-6;h.y=12.9;h.pin=1;h.hp=h.max=1e9;const m=h.msl;eb.run(60*8);return [h.msl<m,g.hp<g.max||!!g.dead,G.s.stat.s>0]}'''); ok('its gun shoots at the heron, and the heron answers with a missile', r == [True, True, True], r)
    r = await E('''()=>{const G=eb.go(33,{last:1});T.arms();const e=eb.part('ebcamp'),i=G.guList.findIndex(q=>q.t.k==='long'),j=G.guList.findIndex(q=>q.t.k==='cannon');G.ebQuiet=-99;const h=eb.hp(),blind=G.guFire(i,e.x,.3,e);G.scout(e.x);const o=G.s.her;o.x=e.x;o.y=12.9;o.pin=1;o.hp=o.max=1e9;G.look();const far=G.guFire(j,e.x,.3,e),a=G.guFire(i,e.x,.3,e);eb.run(360);return [blind,far,a,eb.hp()<h]}''')
    ok('the long gun reaches it when an aircraft sees it, the short one says that it is too far', r == ['spot', 'far', 'fire', True], r)
    print(' Only drones, one tap a second')
    for L in (2, 3, 10, 20, 30, 40):
        r = await E('''L=>{const G=eb.go(L,{last:1,lend:1,guns:1});let n=0,far=0;for(;n<60*150&&G.s.state==='play';n++){if(n%70===0){const e=[...G.ebLive].sort((a,b)=>a.x-b.x)[0];if(e){const i=G.smList(e).find(i=>L>=G.DR[i].lv&&G.s.charge[i]>=1);if(i!==undefined)G.launch(i,{e})}}G.tick(1/60)}return [G.s.state,n/60|0,Math.round(G.s.base)]}''', L); ok(f'stage {L}: they finish the base without any aircraft', r[0] == 'won' and r[1] < 100 and r[2] > 60, r)

    print(' Who is dealt with first')
    r = await E('''()=>{const G=eb.go(12,{auto:1}),x=G.WORLD-19;eb.clear();G.s.queue.push({k:'rifle',t:1e9});const e=eb.still('rifle',x+1);G.scout(x);const h=G.s.her;h.x=x;h.y=12.9;h.pin=1;h.hp=h.max=1e9;eb.run(400,()=>G.s.drones.length);const a=G.s.drones[0]?.lock?.e===e;const l=G.evRank([eb.part('ebgun'),e,eb.part('ebgate')],false).map(q=>q.e===e);
      const f=eb.part('ebgate');G.view(f.x);G.tap(...eb.xy(f.x,1));const b=G.s.drones.some(d=>d.lock?.e===f);const c=G.evRank([e,f],false)[0].e===f;eb.run(60*7);return [a,l[0],b,c,!!f.focus]}''')
    ok('the aircraft goes for the soldier before the base; for the base first when the player taps it, and only for a few seconds', r == [True, True, True, True, False], r)
    r = await E('''()=>{const G=eb.go(25,{auto:1,last:1}),x=G.WORLD-14;const o=(T.need('reaper'),G.pnTake('reaper',x),G.pnF.reaper.o);o.x=x;o.y=o.alt;o.pin=1;o.hp=o.max=1e9;const h=eb.hp();eb.run(60*12);return [G.s.drones.length+G.s.stat.k>0||eb.hp()<h,eb.hp()<h*.8]}'''); ok('led there in the last stand, it attacks the base by itself', r == [True, True], r)
    r = await E('''()=>{const G=eb.go(12,{auto:1}),x=G.WORLD-14;G.s.charge.forEach((c,i)=>G.s.charge[i]=1);G.scout(x);const h=G.s.her;h.x=x;h.pin=1;h.hp=h.max=1e9;const c=JSON.stringify(G.DR.map((d,i)=>G.ebSpare(eb.part('ebhq'))&&G.spec(i).cap));eb.run(140);return [G.s.drones.length,c.includes('false')]}'''); ok('while squads are still to come the aircraft spends only what is there in plenty on it', r[0] == 0, r)

    print(' Armour, and what a fallen part takes away')
    r = await E('''()=>{const G=eb.go(12);eb.clear();G.s.queue.push(...Array.from({length:10},()=>({k:'rifle',t:1e9})));G.ebN=10;const a=G.ebHold();G.s.queue.length=5;const b=G.ebHold();G.s.queue.length=0;eb.run(2);const c=G.ebHold(),q=eb.part('ebhq'),h=G.armor(q);eb.kill('ebgate');eb.kill('ebgun');return [a,b,c,h,G.armor(q),G.armor(eb.part('ebcamp'))]}''')
    ok('it lets little through at first, more with every enemy that falls, everything in the last stand; the other parts cover the command post', abs(r[0] - .05) < 1e-6 and r[0] < r[1] < r[2] == 1 and r[3] < r[4] < 1 and r[5] == 1, r)
    r = await E('''()=>{const n=k=>{const G=eb.go(12),g=eb.part('ebgun');if(k)eb.kill('ebgun');const d=G.launch(1);d.hp=d.max=1e9;d.b.setPosition({x:g.x-9,y:9});d.tx=g.x-9;d.ty=9;eb.run(600,()=>{d.rest=0;d.tx=g.x-9;d.ty=9;d.crash=false});return [G.s.stat.s,G.s.stat.h/G.s.stat.s]};return [n(0),n(1)[0]]}'''); ok('its gun fires at what comes near and hits 3 in 10; once it is down there is not a shot', r[0][0] > 5 and .1 <= r[0][1] <= .5 and r[1] == 0, r)
    r = await E('''()=>{const G=eb.go(12);eb.clear();for(let i=0;i<40;i++)G.s.queue.push({k:i%4?'rifle':'tank',t:1e9+i});eb.kill('ebcamp');const q=G.s.queue;return [q.filter(x=>x.k==='rifle').length,q.filter(x=>x.k==='tank').length]}'''); ok('without the barracks one soldier in four stays away, the tanks come', r == [23, 10], r)
    r = await E('''()=>{const G=eb.go(12);G.s.queue[0].t=50;eb.kill('ebhq');return G.s.queue[0].t}'''); ok('without the command post the next squads are late', r == 55, r)
    r = await E('''()=>{const G=eb.go(25,{last:1}),h=['ebcamp','ebhq'].map(k=>eb.part(k).hp);eb.kill('ebdepot');eb.run(40);const a=['ebcamp','ebhq'].map((k,i)=>eb.part(k).hp<h[i]||!!eb.part(k).dead);const t=k=>{eb.go(25);if(k)eb.kill('ebdepot');const e=T.foe('fhow',G.WORLD-25,{gx:G.WORLD-25,cd:5});eb.run(120);return e.cd};return [a,t(0),t(1)]}'''); ok('the depot takes its neighbours along, and the enemy guns fire more slowly', r[0] == [True, True] and r[2] > r[1] + .3, r)
    r = await E('''()=>{const G=eb.go(12),m0=G.bd.now.m,s0=G.s.score;eb.kill('ebgun');const m1=G.bd.now.m;G.hurt(eb.part('ebgun'),1e9,0,0);return [m1-m0,G.s.score-s0,G.bd.now.m-m1,G.s.stat.k]}'''); ok('a part pays gold and points like a target, once', r == [15, 60, 0, 1], r)
    r = await E('''()=>{const G=eb.go(20,{last:1}),e=eb.part('ebhq');return [1,.6,.3].map(f=>{e.hp=e.max*f;return G.ebStep(e)}).concat((eb.kill('ebhq'),G.ebStep(e)))}'''); ok('whole, smoke, broken, ruin', r == [0, 1, 2, 3], r)

    print(' The last stand')
    r = await E('''()=>{const G=eb.go(8);eb.run(300);const a=G.ebLast;G.s.queue.length=0;eb.run(60);const b=G.ebLast;eb.clear();eb.run(3);return [a,b,G.ebLast,eb.tip(),G.s.state,G.ebLive.every(e=>e.seen>G.now||true)]}'''); ok('it begins when the last one of the last squad is gone, with one short tip', r[:5] == [False, False, True, 'ضلّ قاعدتهم! اهجم عليها', 'play'], r)
    r = await E('''()=>{const G=eb.go(8,{last:1});eb.run(5);const v=G.ebLive.every(e=>G.seen(e)),m=G.bd.now.m,s=G.s.score,seen=new Set();let k=0;eb.run(60*38,()=>{for(const e of [...G.s.ens])if(!e.eb&&!seen.has(e)){seen.add(e);G.hurt(e,1e9,e.x-1,1);k++}});return [v,k,G.bd.now.m-m,G.s.score-s,G.s.state]}'''); ok('the base is in sight, a defender every 9 s, who pays neither gold nor points', r[0] and 3 <= r[1] <= 5 and r[2:] == [0, 0, 'play'], r)
    r = await E('''()=>{const G=eb.go(8,{last:1});eb.kill('ebcamp');let k=0;const seen=new Set();eb.run(60*36,()=>{G.ebQuiet=0;for(const e of G.s.ens)if(!e.eb&&!seen.has(e)){seen.add(e);k++}});return k}'''); ok('fewer without the barracks', r <= 3, r)
    r = await E('''()=>[2,8,25,40].map(L=>{const G=eb.go(L,{last:1,auto:1,guns:1,lend:1});let n=0;while(G.s.state==='play'&&n<60*600){G.tick(1/60);n++}return [G.s.state,n/60|0]})'''); ok('left alone, more and more of them come: whoever does nothing loses in the end, no stage stands still', all(x[0] == 'lost' for x in r), r)

    print(' The fall')
    r = await E('''()=>{const G=eb.go(12);for(const [k,x] of [['rifle',30],['rpg',34],['shield',20],['tank',26],['spy',50],['fpv',40],['jeep',15]])T.foe(k,x);G.scout(40);eb.run(40);G.base=80;const m=G.now;eb.fall();const a=[G.s.state,G.s.queue.length,G.s.ens.some(e=>e.eb),G.ebEnd>0,document.getElementById('big').textContent],s=G.s.stat.s,b=G.s.base;let shots=0;
      const n=eb.run(400,()=>{shots+=G.shots.filter(q=>!q.mine).length;return G.s.state!=='play'});const l=G.s.ens;return [a,G.s.state,G.now-m,shots,G.s.stat.s-s,G.s.base-b,l.length>4&&l.every(e=>e.give),[...new Set(l.map(e=>e.give))].sort(),l.some(e=>e.kind==='fpv'),document.getElementById('dt').textContent,G.s.cam+G.scale.viewW>G.WORLD+2]}''')
    ok('the last part down with seven enemies in the field: the stage is won within 2.5 s, nobody shoots any more, they give up or run', r[0] == ['play', 0, False, True, 'دمّرت قاعدتهم!'] and r[1] == 'won' and 1.5 < r[2] < 2.5 and r[3:6] == [0, 0, 0] and r[6] and r[7] == ['hands', 'run'] and r[8] is False and r[9] == 'دمّرت قاعدتهم!' and r[10], r)
    r = await E('''()=>{const G=eb.go(25);const e=T.foe('fhow',G.WORLD-25,{gx:G.WORLD-25,cd:0});eb.run(60);const n=G.foShells.length;eb.fall();eb.run(20);const f=G.foShells.length;e.hp=e.hp;const h=e.hp;G.hurt(e,1e9,e.x,1);const d=G.launch(0,{e});eb.run(20);return [n>0,f,e.hp===h,G.s.state]}'''); ok('shells in the air are gone, and those who gave up cannot be hurt', r == [True, 0, True, 'play'], r)
    r = await E('''()=>[90,60,20].map(b=>{const G=eb.go(8,{last:1});G.base=b;eb.fall();eb.run(300,()=>G.s.state!=='play');return [G.s.state,document.getElementById('dp').textContent.match(/نجوم المرحلة: (\\d)/)[1]]})'''); ok('stars go by the health of our base, as always', r == [['won', '3'], ['won', '2'], ['won', '1']], r)
    r = await E('''()=>{const G=eb.go(8);const t=T.foe('tank',9,{cd:0});G.base=.01;eb.run(200,()=>G.s.state!=='play');const a=G.s.state;eb.fall();for(let i=0;i<300;i++)G.tick(1/60);return [a,G.s.state,document.getElementById('dt').textContent]}'''); ok('ours falls first: lost, whatever happens to theirs afterwards', r == ['lost', 'lost', 'القاعدة وقعت'], r)
    r = await E('''()=>{const G=eb.go(8);T.foe('tank',9,{cd:0});G.base=.01;eb.fall();eb.run(300,()=>G.s.state!=='play');const a=[G.s.state,G.s.base>0];
      eb.go(8,{last:1});for(const e of G.ebLive.slice(1))G.hurt(e,1e9,e.x,1);const e=G.ebLive[0];T.foe('tank',9,{cd:0,stop:20});G.base=.01;e.hp=1;G.bombs.push({x:e.x,y:.4,vx:0,vy:-9,t:9,rad:3,pow:900,vm:1});eb.run(1);return [a,G.s.state]}'''); ok('theirs falls first: won, ours cannot fall any more. In one and the same tick they shoot first: lost', r == [['won', True], 'lost'], r)

    print(' Starting again, going on')
    r = await E('''()=>{const G=eb.go(12);eb.fall();eb.run(20);G.start(12);const a=[G.ebEnd,G.ebLive.length,G.ebLast,Math.round(G.ebHp*100),G.s.state];eb.run(200);a.push(G.s.state);eb.go(12);eb.kill('ebgun');G.start(1);a.push(G.ebLive.length);G.hud();a.push(document.getElementById('ebase').hidden);return a}'''); ok('a restart in the middle of the fall: a whole base, no win left over; stage 1 has none and no chip', r == [0, 5, False, 100, 'play', 'play', 0, True], r)
    r = await E('''()=>{const G=eb.go(5,{last:1});eb.fall();eb.run(300,()=>G.s.state!=='play');const L=G.s.level;G.draw();G.start(L);return [L,G.ebLive.length,G.ebLive.every(e=>e.hp===e.max),G.s.state]}'''); ok('the next stage has its own', r == [6, 4, True, 'play'], r)
    r = await E('''()=>{const G=T.G;G.maxL=1;const own=JSON.stringify([G.bd.own,G.sh.own]);eb.go(30,{last:1,lend:1});G.maxL=1;eb.fall();eb.run(300,()=>G.s.state!=='play');return [G.bd.lent,JSON.stringify([G.bd.own,G.sh.own])===own,'eb' in G.pack()]}'''); ok('on a loan the gold of the base stays on the loan; nothing new in the save', r == [True, True, False], r)
    r = await E('''()=>{const G=T.G;G.maxL=1;eb.go(8,{last:1});eb.fall();eb.run(20);document.getElementById('pz').click();const a=G.s.state;eb.run(200);const b=G.s.state;document.getElementById('dgo').click();eb.run(200,()=>G.s.state==='won');return [a,b,G.s.state]}'''); ok('a pause in the middle of the fall holds it', r == ['pause', 'pause', 'won'], r)

    print(' Drawing')
    r = await E('''()=>{const G=T.G,out=[];for(let L=2;L<=41;L+=L<7?1:3){eb.go(L);for(const f of [1,.5,.2,0]){for(const e of [...G.ebLive]){if(f)e.hp=e.max*f}if(!f)eb.fall();eb.end();eb.run(2);eb.end();G.draw();if(G.s.state!=='play')out.push(L)}eb.run(90);G.draw()}return out}'''); ok('every look in every state of damage is drawn', r == [], r)
    r = await E('''()=>{const G=T.G,c=document.getElementById('cv'),x=c.getContext('2d');const f=no=>{eb.go(33);if(no){G.ebParts.length=0;G.s.ens.splice(0,G.s.ens.length-1)}eb.end();eb.run(2);eb.end();const t=[];for(let i=0;i<60;i++){const a=performance.now();G.draw();x.getImageData(0,0,1,1);t.push(performance.now()-a)}return t.sort((a,b)=>a-b)[30]};return [f(0),f(1)]}'''); ok('and it costs little: a third more than the empty field at most, or 6 ms', r[0] - r[1] < max(6, r[1] / 3), [round(x, 1) for x in r])
    r = await E('''()=>{const G=eb.go(33),n=()=>{G.hud();const m=document.getElementById('map'),d=m.getContext('2d').getImageData(m.width-60,0,60,m.height).data;let k=0;for(let i=0;i<d.length;i+=4)if(d[i]>240&&d[i+1]<100&&d[i+1]>60&&d[i+2]<80)k++;return k};const a=n();eb.go(1);return [a,n()]}'''); ok('it is on the mini map', r[0] > 60 and r[1] == 0, r)

    print(' Screens, real taps')
    for w, h, ins in ((390, 743, 34), (360, 640, 0), (750, 312, 21), (1000, 560, 0), (700, 640, 0)):
        ph = w <= 560 or h <= 480; q = await page(w, h, has_touch=ph, is_mobile=ph); F = q.evaluate; await F(HELP); bad = []
        if ph:
            cdp = await q.context.new_cdp_session(q); await cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'bottom': ins, 'bottomMax': ins}}); await F("dispatchEvent(new Event('resize'))")
        for L in (2, 8, 25, 40):
            for last in (False, True):
                await F('([L,last])=>{const G=eb.go(L,{last});G.bd.now.m=1500;G.hud();eb.run(2);G.draw()}', [L, last]); await q.wait_for_timeout(60)
                if ph: bad += [[L, x] for x in await F(M.PHFIT)]
                r = await F('''()=>{const G=T.G,R=e=>e.getBoundingClientRect(),l=[...document.querySelectorAll('#top>*')].filter(e=>e.offsetWidth),o=[];l.forEach((e,i)=>{const r=R(e);if(r.left<-1||r.right>innerWidth+1)o.push('out '+e.id);for(const f of l.slice(i+1)){const s=R(f);if(r.left<s.right-1&&s.left<r.right-1)o.push('over '+e.id+' '+f.id)}});
                  for(const id of ['ehpn','hpn']){const n=document.getElementById(id),r=document.createRange();r.selectNodeContents(n);const a=r.getBoundingClientRect(),b=R(n.closest('.chip'));if(a.left<b.left||a.right>b.right||a.width<8||parseFloat(getComputedStyle(n).fontSize)<13)o.push('number '+id)}
                  if(R(document.getElementById('map')).width<60)o.push('map');const t=document.getElementById('tip');if(!t.hidden&&(R(t).left<0||R(t).right>innerWidth||t.scrollWidth>t.clientWidth+1))o.push('tip');const b=R(document.getElementById('ehpb').parentNode);if(b.width<28||b.height<5)o.push('bar '+b.width);return o}''')
                bad += [[L, last, x] for x in r]
        ok(f'{w}x{h}: both chips can be read, nothing cut off or over something else', not bad, bad[:5])
        out = []
        for L in (3, 25, 40):
            n = await F('L=>{const G=eb.go(L);return G.ebParts.length}', L)
            for i in range(n):
                await F('([L,i])=>{const G=eb.go(L);window.ebE=G.ebParts[i];eb.still("rifle",ebE.x+.2);eb.end();G.tick(1/60);eb.end();G.draw()}', [L, i])
                p = await F('eb.xy(Math.max(ebE.x,T.G.s.cam+1),Math.min(1.2,ebE.h/2))'); await (q.touchscreen.tap(*p) if ph else q.mouse.click(*p)); r = await F('[T.G.s.drones.length,T.G.s.drones[0]?.lock?.e===ebE,T.G.DR[T.G.s.drones[0]?.i]?.vm>1]')
                if r != [1, True, True]: out.append([L, i, p, r])
        ok(f'{w}x{h}: a tap on any part, still in the dust and with a soldier behind it, sends a drone for armour', not out, out[:4])
        r = await F('''()=>{const G=eb.go(12);const p=eb.part('ebgate');G.s.ens.find(e=>!e.eb).x=20;eb.end();eb.run(2);eb.end();const c=G.s.cam;G.tap(...eb.xy(p.x,1));eb.run(120);const a=Math.abs(G.s.cam-c)<.1;eb.go(12,{last:1});eb.run(150);return [a,G.s.cam+G.scale.viewW>G.WORLD-1]}'''); ok(f'{w}x{h}: after that tap the view stays there; the last stand shows the base to a player with nothing in hand', r == [True, True], r)
        await F('()=>{const G=eb.go(12);G.scout(14);const h=G.s.her;h.hp=0;G.damage(h,1);for(let i=0;i<900&&G.s.her;i++)G.tick(1/60);G.view(20)}'); bx = await q.locator('#map').bounding_box(); await (q.touchscreen.tap if ph else q.mouse.click)(bx['x'] + bx['width'] - 14, bx['y'] + bx['height'] / 2); r = await F('()=>{eb.run(120);return [T.G.s.her===null,T.G.s.cam+T.G.scale.viewW>T.G.WORLD-1]}'); ok(f'{w}x{h}: with no aircraft to send, the mini map takes the view there', r == [True, True], r)
        await q.context.close()
    await E("()=>{const G=T.G;G.maxL=1;G.even=false;Object.assign(G.bd.own,G.bdZero());G.start(1)}")
