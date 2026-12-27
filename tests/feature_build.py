"""Gold and base building (build.js), from stage 5 on (gold from stage 1)."""
import __main__
BOOSTS = "()=>{if(typeof guBoost==='undefined')window.guBoost={pow:0,rate:0};if(typeof foBoost==='undefined')window.foBoost={dome:0,radar:0}}"
HELP = '''()=>{const G=T.G;
 window.bdField=(L=25,q={},d=1)=>{T.field(L,d);T.bare();Object.assign(G.bd.now,{m:0},q);G.bdHp=G.bd.max;G.bdApply();G.cards();return G.bd};
 window.bdGuns=()=>{for(const k in G.guns)delete G.guns[k]};
 window.bdCard=k=>document.querySelector(`#bot [data-bd=${k}]`);
 window.bdSay=k=>{G.hud();return bdCard(k).querySelector('.bdp').textContent};
 window.bdTip=()=>document.getElementById('tip').hidden?'':document.getElementById('tip').textContent}'''

async def test(pg, page, E, ok):
    async def ready(q):
        await q.evaluate(BOOSTS); await q.evaluate(HELP)
    await ready(pg)

    print(' Stages 1 to 20')
    # the rule changed: gold, the coin and the tabs are there from stage 1 on, and the base opens step by step (it used to start at stage 21)
    r = await E('''()=>[1,4,5,7,8,20].map(L=>{T.field(L);const m=T.G.bd.now.m,e=T.foe('tank',60);T.G.hurt(e,1e9,50,1);T.run(5);T.G.hud();
      return [T.G.bd.now.m-m,document.getElementById('bdGold').hidden,!!document.querySelector('[data-tab=base]'),[...document.querySelectorAll('[data-bd]')].map(b=>b.dataset.bd).join(),T.G.bar]})''')
    ok('gold and coin from stage 1 at half pay; repair, wall and gun from 5, workshop from 8, drones tab open', r == [[30, False, L > 4, '' if L < 5 else 'fix,wall,gun' + (',shop' if L > 7 else ''), 'air'] for L in (1, 4, 5, 7, 8, 20)], r)
    r = await E('''()=>{T.field(4);T.G.bd.now.m=5000;const a=['fix','wall','gun','shop','art','dome'].map(k=>T.G.bdBuy(k));T.field(20);T.G.bd.now.m=5000;return [a,T.G.bdBuy('art'),T.G.bdBuy('dome'),T.G.bd.now.m]}''')
    ok('nothing of the base is sold before its stage', r == [[False] * 6, False, False, 5000], r)
    r = await E('''()=>{const G=T.G,f=(L,own)=>{G.maxL=40;Object.assign(G.bd.own,{wall:own,gun:own,shop:own,art:own,dome:own});T.field(L);T.G.draw();return [G.spec(0).rt,Object.keys(G.guns).length,G.bd.up,guBoost.pow,foBoost.dome,G.bd.hp]};const a=[4,5,8,20].map(L=>{const x=f(L,0),y=f(L,3);return [+(x[0]/y[0]).toFixed(2),y[1]-x[1],...y.slice(2)]});Object.assign(G.bd.own,G.bdZero());G.maxL=1;return a}''')
    ok('a built base works from its stage on and not before; artillery and dome never before 21', r == [[1, 0, False, 0, 0, 0], [1, 1, True, 0, 0, 520], [1.45, 1, True, 0, 0, 520], [1.45, 1, True, 0, 0, 520]], r)
    r = await E('''()=>[0,2].map(d=>{T.field(12,d);T.bare();bdGuns();T.G.base=100;const e=T.foe('rifle',30);T.run(60*40);return [e.x<17.1,e.bdStop===undefined,T.G.s.base<100]})''')
    ok('soldiers walk up to the base as before', r == [[True] * 3] * 2, r)

    print(' Earning')
    r = await E('''()=>['rifle','rpg','shield','jeep','tank','boss','fpv','spy','dart'].map(k=>{bdField();const e=T.foe(k,60);T.G.hurt(e,1e9,50,1);return T.G.bd.now.m})''')
    ok('each kill pays half its points, a dart of the enemy heron nothing', r == [5, 10, 15, 25, 60, 300, 13, 75, 0], r)
    r = await E('''()=>{bdField();const e=T.foe('tank',60);T.G.hurt(e,5,50,1);const a=T.G.bd.now.m;T.G.hurt(e,1e9,50,1);T.G.hurt(e,1e9,50,1);return [a,T.G.bd.now.m]}'''); ok('a wound pays nothing and a kill pays once', r == [0, 60], r)
    r = await E('''()=>{T.G.maxL=22;Object.assign(T.G.bd.own,T.G.bdZero());T.G.start(21);const a=T.G.bd.now.m;T.G.bd.now.m=700;T.G.start(21);const b=T.G.bd.now.m;T.G.bd.now.m=9999;T.G.start(21);return [a,b,T.G.bd.now.m,T.G.bd.lent]}''')
    ok('a stage starts with at least 150, keeps what is there, up to 3000', r == [150, 700, 3000, False], r)
    r = await E('''()=>[100,60,20].map(h=>{T.G.maxL=22;T.field(21);T.G.bd.now.m=200;T.G.s.queue.length=0;T.G.base=h;for(let i=0;i<300&&T.G.s.state==='play';i++)T.G.tick(1/60);return [T.G.s.state,T.G.bd.now.m,document.getElementById('dp').textContent.includes('ذهب: +'+(T.G.bd.now.m-200)),JSON.parse(localStorage.getItem('drone-swarm')).bd.m]})''')
    ok('3, 2 and 1 stars pay 300, 200 and 100, shown and saved', r == [['won', 500, True, 500], ['won', 400, True, 400], ['won', 300, True, 300]], r)
    r = await E('''()=>{T.G.maxL=22;T.field(21);T.G.bd.now.m=2900;T.G.s.queue.length=0;for(let i=0;i<300&&T.G.s.state==='play';i++)T.G.tick(1/60);const m=T.G.bd.now.m;const e={kind:'tank',pts:120};T.G.HOOK.die.forEach(f=>f(e));return [m,T.G.bd.now.m]}'''); ok('the purse holds 3000 between stages (two reapers can be saved up for), and pays only while playing', r == [3000, 3000], r)
    r = await E('''()=>{T.G.maxL=22;T.field(21);T.G.bd.now.m=640;T.foe('boss',12,{sp:0,hp:1e9});T.G.base=1;T.run(1200,()=>T.G.s.state!=='play');const a=[T.G.s.state,JSON.parse(localStorage.getItem('drone-swarm')).bd.m];T.G.start(21);return [...a,T.G.bd.now.m]}'''); ok('the gold of a lost stage stays', r == ['lost', 640, 640], r)
    r = await E('''()=>{const cost=Object.values(T.G.BDI).reduce((a,q)=>a+(q.p||[]).reduce((x,y)=>x+y,0),0),pts={rifle:10,rpg:20,shield:30,jeep:50,tank:120,boss:600,fpv:25,spy:150};let sum=0;T.G.diff=1;for(let L=21;L<31;L++){T.G.start(L);sum+=T.G.s.queue.reduce((a,q)=>a+(pts[q.k]??60)/2,0)+250}return [cost,sum,+(cost/sum*10).toFixed(1)]}'''); ok('buying everything takes about 10 stages', 6 < r[2] < 12, r)

    print(' Cards and prices')
    r = await E('''()=>{const f=(L,q)=>{bdField(L,q);return [...document.querySelectorAll('#bot [data-g=base] .card')].map(b=>b.querySelector('.nm').textContent+' '+bdSay(b.dataset.bd))};return [f(21,{m:150}),f(24,{m:150}),f(30,{wall:1,gun:2,shop:3,art:1,dome:3})]}''')
    ok('six cards with name and price, the dome from stage 24 on', r[0] == ['تصليح سليمة', 'سور 150', 'رشاش 350', 'ورشة 400', 'مدافع 400'] and r[1] == r[0] + ['قبّة 500'] and r[2] == ['تصليح سليمة', 'سور 800', 'رشاش 2200', 'ورشة كامل', 'مدافع 1400', 'قبّة كامل'], r)
    r = await E('''()=>{bdField(25,{wall:1,gun:2,shop:3});T.G.hud();return ['wall','gun','shop','art'].map(k=>bdCard(k).querySelectorAll('.bdl .f').length).concat(bdCard('fix').querySelectorAll('.bdl').length)}'''); ok('pips show the level', r == [1, 2, 3, 0, 0], r)
    r = await E('''()=>{bdField(25,{m:400});T.G.hud();const c=k=>['rich','poor','full','fine'].filter(x=>bdCard(k).classList.contains(x)).join();const a=['fix','wall','gun','shop','dome'].map(c);T.G.base=50;T.G.bd.now.shop=3;T.G.hud();return [a,c('fix'),c('shop'),bdCard('gun').getAttribute('aria-label')]}'''); ok('affordable, too dear, full and not needed look different', r == [['fine', 'rich', 'rich', 'rich', 'poor'], 'rich', 'full', 'رشاش، 350 ذهب'], r)
    r = await E('''()=>{bdField(25,{m:149});const h=()=>document.querySelector('[data-tab=base]').classList.contains('hot');T.G.tab('air');T.G.hud();const a=h();T.G.bd.now.m=150;T.G.hud();const b=h();T.G.tab('base');const c=h();T.G.tab('air');const d=h();T.G.bd.now.m=80;T.G.base=60;T.G.hud();const e=h();T.G.base=100;T.G.hud();return [a,b,c,d,e,h()]}'''); ok('the dot on the tab: something is affordable and the tab is closed', r == [False, True, False, True, True, False], r)
    r = await E('''()=>{bdField(25,{m:1234});T.G.hud();const c=document.getElementById('bdGold');return [c.hidden,c.textContent.trim()]}'''); ok('the coin shows the gold', r == [False, '1234'], r)
    r = await E('''()=>{bdField(25,{m:9000,wall:1});const im=k=>bdCard(k).querySelector('canvas').toDataURL(),ink=k=>{const c=bdCard(k).querySelector('canvas');return c.getContext('2d').getImageData(0,0,184,92).data.some(v=>v)};T.G.hud();const all=['fix','wall','gun','shop','art','dome'].every(ink),a=im('gun');T.G.bdBuy('gun');return [all,im('gun')!==a]}'''); ok('every card has its drawing, and it changes with the level', r == [True, True], r)

    print(' Buying')
    r = await E('''()=>{bdField(25,{m:120});T.G.hud();const q=()=>JSON.stringify([T.G.bd.now,T.G.bd.fixed]),a=q(),out=[];for(const k of ['wall','gun','shop','art','dome']){bdCard(k).click();out.push(bdTip())}return [a===q(),out]}'''); ok('too poor: nothing happens but a tip with what is missing', r == [True, [f'ناقصك {n} ذهب' for n in (30, 230, 280, 280, 380)]], r)
    r = await E('''()=>{const out={};for(const k of ['wall','gun','shop','art','dome']){bdField(25,{m:1e5});out[k]=[];for(let i=0;i<4;i++){const m=T.G.bd.now.m;bdCard(k).click();out[k].push(m-T.G.bd.now.m,T.G.bd.now[k])}out[k].push(bdTip())}return out}''')
    ok('one tap buys one level at its price, three at most', r == {k: [p[0], 1, p[1], 2, p[2], 3, 0, 3, 'وصلت لآخر مستوى'] for k, p in dict(wall=[150, 800, 1800], gun=[350, 1400, 2200], shop=[400, 1400, 2200], art=[400, 1400, 2200], dome=[500, 1600, 2400]).items()}, r)
    r = await E('''()=>{bdField(25,{m:1e5});T.G.base=20;const p=[],b=[];for(let i=0;i<5;i++){const m=T.G.bd.now.m;bdCard('fix').click();p.push(m-T.G.bd.now.m);b.push(T.G.s.base)}const t=bdTip();T.G.base=99.6;bdCard('fix').click();const c=T.G.s.base;T.G.start(25);T.G.base=90;return [p,b,t,c,T.G.bdItem('fix').price,T.G.bdBuy('fix')||T.G.s.base]}''')
    ok('repair gives 25, never above 100, dearer each time, back to 80 in the next try', r[0] == [80, 130, 200, 330, 0] and r[1] == [45, 70, 95, 100, 100] and r[2] == 'القاعدة سليمة، ما بدها تصليح' and r[3:5] == [99.6, 80], r)
    r = await E('''()=>{bdField(25,{m:80});T.G.base=90;const a=T.G.bdBuy('fix');return [a,T.G.s.base,T.G.bd.now.m]}'''); ok('a repair near the top stops at 100', r == [True, 100, 0], r)
    r = await E('''()=>{const f=lv=>{bdField(25,{shop:lv});const p=T.G.spec(0).rt;T.G.s.charge[1]=0;const n=T.run(3000,()=>T.G.s.charge[1]>=1);return [p,n]},a=[0,1,2,3].map(f);return a.map(q=>[+(a[0][0]/q[0]).toFixed(3),+(a[0][1]/q[1]).toFixed(2)])}'''); ok('each workshop level: 15% faster recharge, also on the clock', [x[0] for x in r] == [1, 1.15, 1.3, 1.45] and all(abs(x[0] - x[1]) < .02 for x in r), r)
    r = await E('''()=>{const a=[0,1,2,3].map(v=>{bdField(25,{art:v,dome:v});return [guBoost.pow,guBoost.rate,foBoost.dome,foBoost.radar]});bdField(23,{dome:3,art:0});return [a,foBoost.dome]}'''); ok('artillery and dome levels reach the other files, the dome not before stage 24', r == [[[v] * 4 for v in range(4)], 0], r)
    # 40% of its bullets hit: ten minutes for each, so that luck moves the sums by 3% and the steps between the levels are 50% and more
    r = await E('''()=>[0,1,2,3].map(v=>{let sum=0;for(let i=0;i<4;i++){bdField(21,{gun:v});if(v)delete T.G.guns.gun;const e=T.foe('rifle',22,{sp:0,hp:1e7,cd:1e9});T.run(60*150,()=>{e.cd=1e9});sum+=1e7-e.hp}return [Object.values(T.G.guns).filter(q=>q.k==='gun').length,Math.round(sum/4)]})''')
    ok('a second ground gun, stronger with each level', [x[0] for x in r] == [1] * 4 and r[1][1] < r[2][1] < r[3][1] and r[1][1] > r[0][1] * .4 and r[3][1] > r[0][1] * 1.2, r)
    r = await E('''()=>{bdField(25,{m:1e4});T.G.bdBuy('gun');T.G.draw();T.G.bdBuy('gun');T.G.draw();const a=[Object.keys(T.G.guns).filter(k=>k==='gun2').length,T.G.guns.gun2.y];const e=T.foe('fpv',30);T.run(60);return [...a,isFinite(T.G.guns.gun2.a)]}'''); ok('a new level replaces the gun', r == [1, 2.75, True], r)
    r = await E('''()=>{bdField(25,{m:1e4});const p=T.G.s.stat;T.G.bdBuy('wall');const a=Object.keys(T.G.bd.fx),pops=T.G.pops.map(p=>p.s);T.G.draw();T.run(60);T.G.draw();return [a,pops,Object.keys(T.G.bd.fx)]}'''); ok('a short build animation with a label', r == [['wall'], ['سور 1'], []], r)

    print(' Taps do nothing else')
    r = await E('''()=>{const out=[];for(const who of ['drone','heron','none']){bdField(25,{m:1e5});T.G.base=50;if(who==='drone')T.G.launch(1);if(who==='heron'){T.G.scout(30);T.run(60)}const st=()=>{const S=T.G.s;return [S.drones.length,S.sel,S.follow,S.act,S.her&&S.her.sel]},a=st();for(const k of ['fix','wall','gun','shop','art','dome','wall'])bdCard(k).click();for(let i=0;i<4;i++)bdCard('shop').click();const b=st();out.push([a.every((v,i)=>v===b[i]),who==='none'?a[3]===null:!!a[3]])}return out}'''); ok('buying keeps the drone or the heron in hand, launches nothing', r == [[True, True]] * 3, r)
    await E("()=>{bdField(25,{m:5000});T.G.tab('base');T.G.hud();T.G.launch(0)}"); await pg.keyboard.down('ArrowRight'); await pg.click('[data-bd=wall]'); r = await E('[__game.bd.now.wall,__game.s.act&&__game.s.act.i,__game.s.drones.length]'); await pg.keyboard.up('ArrowRight'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(120)
    r += await E('[__game.bd.now.wall,__game.bar]'); ok('a real tap while steering; Space afterwards fires the drone and buys nothing', r == [1, 0, 1, 1, 'base'], r)
    await pg.click('#pz'); r = await E("()=>{const m=T.G.bd.now.m;bdCard('gun').click();return [T.G.bdBuy('gun'),m===T.G.bd.now.m]}"); await pg.click('#dgo'); ok('nothing is sold during a pause', r == [False, True], r)

    print(' The wall')
    r = await E('''()=>['rifle','rpg','shield','jeep','tank','boss'].map(k=>[1,2,3].map(w=>{bdField(25,{wall:w});bdGuns();const e=T.foe(k,32,{hp:1e9});let min=99,hit=0;const n=T.run(60*600,()=>{if(T.G.bd.up){min=Math.min(min,e.x-(e.veh?e.w/2:0));hit=Math.max(hit,100-T.G.s.base)}return !T.G.bd.up});T.G.base=100;T.run(60*20);return [n>0,min>19.5,hit,e.x<=e.stop+.2&&e.stop<27,T.G.s.base<100,Math.round(n/60)]}))''')
    ok('it stops soldiers, shields, vehicles and the boss, takes the fire for the base, and is broken in the end', all(x[:2] == [True, True] and x[2] == 0 and x[3:5] == [True, True] for k in r for x in k), [[x[5] for x in k] for k in r])
    ok('a better wall lasts longer', all(k[0][5] < k[1][5] < k[2][5] for k in r))
    r = await E('''()=>{bdField(25,{wall:1});bdGuns();const e=T.foe('rifle',30,{hp:1e9});T.run(60*300,()=>!T.G.bd.up);const x=e.x;T.run(60*10);return [x>19.9,e.x<17.1,bdTip()!==undefined]}'''); ok('once it is broken they walk on to their old place', r[:2] == [True, True], r)
    r = await E('''()=>{bdField(25,{wall:1,m:1e4});bdGuns();const e=T.foe('rifle',30,{hp:1e9}),e2=T.foe('rifle',15,{hp:1e9,stop:16});T.G.bdWallHit(1e9);const t=bdTip(),up=T.G.bd.up,it=T.G.bdItem('wall');T.G.hud();const nm=bdCard('wall').querySelector('.nm').textContent;const p=T.G.bdBuy('wall');const hp=T.G.bd.hp,m=T.G.bd.now.m;T.G.base=100;T.run(200);return [t,up,it.act,it.price,nm,p,hp,1e4-m,T.G.bd.now.wall,T.G.s.base<100,e.x>19]}''')
    ok('repaired by buying again; who is already inside still attacks the base', r == ['وقع السور! فيك تصلّحو من تبويب «القاعدة»', False, 'fix', 80, 'صلّحو', True, 120, 80, 1, True, True], r)
    r = await E('''()=>{const f=(w,h)=>{bdField(25,{wall:w});T.G.bdHp=T.G.bd.max*h;const q=T.G.bdItem('wall');return q.act+q.price};return [f(1,1),f(1,.7),f(1,.5),f(2,.25),f(3,1),f(3,.9),f(3,0)]}'''); ok('scratched: the next level; badly hurt, or at the last level: a repair, cheaper than a new one', r == ['buy800', 'buy800', 'fix40', 'fix150', 'full0', 'fix40', 'fix380'], r)
    r = await E('''()=>{bdField(25,{wall:1,m:900});T.G.bdHp=90;T.G.bdBuy('wall');const a=[T.G.bd.now.wall,T.G.bd.hp];T.G.maxL=30;Object.assign(T.G.bd.own,{wall:2});T.G.start(25);const b=T.G.bd.hp;T.G.bdHp=10;T.G.start(25);return [a,b,T.G.bd.hp,T.G.bd.lent]}'''); ok('an upgrade mends it, and each stage starts with a whole wall', r == [[2, 280], 280, 280, False], r)
    r = await E('''()=>[0,1,2,3,4].map(i=>{bdField(25,{wall:3});bdGuns();const h=T.G.bd.hp,a=[];for(const far of [0,1]){T.G.s.charge[i]=1;const d=T.G.launch(i);d.tx=far?45:19;d.ty=far?1.1:1;let near=false;T.run(400,()=>{if(d.gone)return true;const p=d.b.getPosition();if(Math.abs(p.x-19)<1&&p.y<2.6)near=true;d.tx=far?p.x+5:19;d.ty=1.2});a.push(d.gone||false,near,d.gone||!far||d.b.getPosition().x>30);if(!d.gone){d.crash=true;T.run(5)}}return [a,T.G.bd.hp===h]})''')
    ok('our drones fly over and through it, never explode on it, and never hurt it', r == [[[False, True, True] * 2, True]] * 5, r)
    r = await E('''()=>{bdField(25,{wall:3});bdGuns();const h=T.G.bd.hp;for(let i=0;i<5;i++)T.G.bombs.push({m:1,life:4,t:9,e:null,gx:40,gy:.3,x:6,y:.9+i*.3,vx:20,vy:0,rad:2,pow:100,vm:1});T.G.blast(19,1,4,500);let x=0;T.run(120,()=>{for(const b of T.G.bombs)x=Math.max(x,b.x)});return [x>35,T.G.bd.hp===h]}'''); ok('our shells pass it as well', r == [True, True], r)
    r = await E('''()=>{bdField(25,{wall:2});bdGuns();const e=T.foe('fpv',40);T.run(900,()=>e.dead);return [T.G.s.base<100,T.G.bd.hp]}'''); ok('enemy aircraft fly over it', r == [True, 280], r)
    r = await E('''()=>{bdField(25,{wall:3});bdGuns();const e=T.foe('rifle',30,{hp:1e9});T.run(60*12);const d=T.G.launch(0);d.hp=d.max=1e9;const s=T.G.s.stat.s,h=T.G.bd.hp;T.run(300,()=>{d.tx=e.x-3;d.ty=6});const shot=T.G.s.stat.s>s;d.crash=true;T.run(5);const h2=T.G.bd.hp;T.run(60*6);return [shot,T.G.bd.hp<h2]}'''); ok('soldiers at the wall still shoot at a drone, then go back to the wall', r == [True, True], r)
    r = await E('''()=>[29,36].map(L=>{bdField(L,{wall:3});bdGuns();const e=['rifle','tank','boss'].map(k=>T.foe(k,30,{hp:1e9}));T.run(60*25);return e.every(q=>T.G.seen(q))})'''); ok('whoever attacks the wall can be seen, also on dark stages', r == [True, True], r)
    r = await E('''()=>{bdField(25,{wall:3});bdGuns();const far=T.foe('tank',60,{sp:0,stop:70,cd:0});T.run(60*4);return [T.G.bd.hp===520,far.stop]}'''); ok('an enemy that stands far away is left alone by the wall', r == [True, 70], r)
    r = await E('''()=>[1,3].map(w=>{bdField(30,{wall:w});bdGuns();for(let i=0;i<12;i++)T.foe(['rifle','rpg','shield','tank'][i%4],28+i,{});const n=T.run(60*900,()=>T.G.s.state!=='play');return [n>0,T.G.s.state]})'''); ok('no stalemate: with nobody defending, the crowd breaks the wall and takes the base', r == [[True, 'lost']] * 2, r)
    r = await E('''()=>{bdField(30,{wall:3});for(let i=0;i<8;i++)T.foe(['rifle','rpg','shield','jeep'][i%4],30+i,{});const n=T.run(60*200,()=>!T.G.s.ens.length);return [n>0,T.G.s.base>60]}'''); ok('the ground gun and the wall together hold a small crowd', r == [True, True], r)
    r = await E('''()=>{const t=lv=>{let s=0;for(const L of [21,30]){T.G.wing=T.G.auto=false;T.G.diff=1;T.G.bdLend=false;T.G.start(L);T.G.bdLend=true;for(const k of ['wall','gun','shop'])T.G.bd.now[k]=lv;T.G.bdHp=T.G.BD.hp[lv];T.G.bdApply();let n=0;while(T.G.s.state==='play'&&n++<60*400)T.G.tick(1/60);if(T.G.s.state!=='lost')return -1;s+=n/60}return Math.round(s)};return [t(0),t(3)]}'''); ok('a full base holds clearly longer, but never wins alone', 0 < r[0] * 1.25 < r[1], r)

    print(' What lasts')
    r = await E('''()=>{const G=T.G;G.maxL=1;Object.assign(G.bd.own,G.bdZero(),{wall:1,m:900});const own=JSON.stringify(G.bd.own),sum=()=>['wall','gun','shop','art','dome'].reduce((a,k)=>a+G.bd.now[k],0),a=[];for(const L of [21,24,27,30,33,40]){G.start(L);a.push(sum())}const full=JSON.stringify(G.bd.now);G.bd.now.m=5000;G.bdBuy('wall');const same=JSON.stringify(G.bd.own)===own&&JSON.stringify(G.pack().bd)===own;G.start(1);return [a,same,JSON.stringify(G.bd.own)===own,G.bd.lent]}''')
    ok('jumping ahead lends a base that fits the stage; the real one stays as it was', r[0][0] == 1 and r[0] == sorted(r[0]) and r[0][3] in range(9, 13) and r[0][4:] == [15, 15] and r[1:] == [True, True, False], r)
    r = await E('''()=>{const G=T.G,q=L=>{const b=G.bdFloor(G.bdZero(),L);return ['wall','gun','shop','art','dome'].map(k=>b[k])};return [21,22,25,28,40].map(q)}'''); ok('the lent base is balanced', all(max(x) - min(x) <= 1 for x in r[:1] + r[2:]) and r[1][4] == 0, r)
    r = await E('''()=>{const G=T.G;G.maxL=1;Object.assign(G.bd.own,G.bdZero());G.start(5);G.start(26);G.bd.now.m=9000;const g=G.bd.now.gun;G.bdBuy('gun');const a=G.bd.now.gun-g;G.start(26);const b=G.bd.now.gun-g;G.start(27);const c=G.bd.now.gun>g;G.start(30);G.start(26);return [a,b,c,G.bd.now.gun-g,G.bd.own.gun]}'''); ok('the loan lasts over a retry and the next stage, not after another jump', r == [1, 1, True, 0, 0], r)
    r = await E('''()=>{const G=T.G;G.maxL=26;Object.assign(G.bd.own,G.bdZero(),{shop:2,wall:1,m:300});G.start(26);const a=[G.bd.lent,G.bd.now.shop,G.bd.now.gun];G.bd.now.m=400;G.bdBuy('gun');G.start(22);return [a,G.bd.lent,G.bd.now.gun,G.bd.own.gun]}'''); ok('on a stage that was really reached there is no loan, and what is bought stays', r == [[False, 2, 0], False, 1, 1], r)
    await E('''()=>{const G=T.G;G.maxL=26;Object.assign(G.bd.own,{m:2000,wall:1,gun:0,shop:2,art:3,dome:1});G.start(26);G.bdBuy('gun')}'''); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game')
    r = await E('[__game.maxL,__game.bd.own]'); ok('gold and levels survive a reload', r == [26, dict(m=1650, g=1, wall=1, gun=1, shop=2, art=3, dome=1)], r)
    await pg.click('#play'); r = await E('[__game.s.level,__game.bd.lent,__game.bd.now.shop,__game.bd.hp,!!__game.guns.gun2]'); ok('and are in use when the player goes on', r == [26, False, 2, 120, True], r)
    for name, sv, want in [('an old save without a base', dict(level=23, up={}, score=50, sel=0, diff=1, stars={'1': 3}, auto=True), [23, 50, 0, 0]), ('a damaged save', dict(level=22, score=1, bd=dict(m='x', wall=99, gun=-4, shop=None, art=1.7)), [22, 1, 0, 3 + 1])]:
        await pg.evaluate("s=>{__game.stages();localStorage.setItem('drone-swarm',JSON.stringify(s))}", sv); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function('self.__game')
        r = await E("[__game.maxL,__game.s.score,__game.bd.own.m,['wall','gun','shop','art','dome'].reduce((a,k)=>a+__game.bd.own[k],0)]"); await E('__game.start(__game.maxL)'); r2 = await E('[__game.s.state,__game.bd.now.m]'); ok(name + ' loads with sane values', r == want and r2 == ['play', 150], [r, r2])
    await pg.click('#pz'); await pg.click('#dstg'); await pg.click('#new'); await pg.click('#new'); r = await E('[__game.s.level,__game.bd.own,JSON.parse(localStorage.getItem("drone-swarm")).bd]'); z = dict(m=0, g=0, wall=0, gun=0, shop=0, art=0, dome=0); ok('a new game clears the base and the gold', r == [1, z, z], r)

    await pg.evaluate(__main__.JS); await ready(pg)
    print(' Tip')
    T5 = 'صار فيك تعمّر القاعدة من تبويب «القاعدة»'
    r = await E('''t=>{const f=(L,busy)=>{T.field(L);T.G.hints=T.G.hints.filter(h=>h.s===t);let at=0;document.getElementById('tip').hidden=true;T.run(60*24,()=>{if(busy&&T.G.bd.t<20)document.getElementById('tip').hidden=false,document.getElementById('tip').textContent='x';else if(busy)document.getElementById('tip').hidden=true,busy=0;if(bdTip()===t){at=T.G.bd.t;return true}});return +at.toFixed(1)};return [f(5),f(5,1),f(6)]}''', T5); ok('the tip comes 16 s into stage 5, where the base opens, waits for another tip, and only there', r[0] == 16 and 20 <= r[1] < 20.2 and r[2] == 0, r)

    print(' Look and layouts')
    r = await E('''()=>{for(const w of [1,2,3])for(const h of [1,.6,.3,.1,0]){bdField(25,{wall:w,gun:w,shop:w,art:w,dome:w});T.G.bdHp=T.G.bd.max*h;T.G.view(12);T.run(1);T.G.draw();T.G.hud();const m=document.getElementById('cv').getContext('2d').getTransform();if(m.b||m.c||m.a!==m.d)return false}return true}'''); ok('every level and every state of the wall draws', r)
    for w, h, touch in [(360, 640, 1), (390, 780, 1), (667, 375, 1), (844, 390, 1), (1000, 560, 0)]:
        q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); await ready(q); bad = []
        if touch:                                                # a phone: the same goods are in the shop behind the gold (phone.js)
            import __main__ as M
            for state in ["{m:0}", "{m:1234,wall:1,gun:1,shop:2,art:1,dome:2}", "{m:900,wall:3,gun:3,shop:3,art:3,dome:3}"]:
                await q.evaluate("()=>{bdField(26,%s);T.G.base=60;if(T.G.bd.max)T.G.bdHp=T.G.bd.max*.5;T.G.hud();T.G.draw()}" % state); bad += await q.evaluate(M.PHFIT); await M.reach(q, '[data-bd=wall]'); bad += await q.evaluate(M.PHFIT)
                if await q.locator('#phL2 [data-buy]').count() != 6: bad.append('goods')
                await M.shut(q)
            await q.evaluate("()=>{bdField(26,{m:900});T.G.hud()}"); await q.tap(await M.reach(q, '[data-bd=wall]')); await q.tap(await M.reach(q, '[data-bd=gun]'))
            if await q.evaluate('[__game.bd.now.wall,__game.bd.now.gun,__game.bd.now.m].join()') != '1,1,400': bad.append('touch')
            ok(f'{w}x{h}: shop, goods and coin fit and can be tapped', not bad, bad[:6]); await q.context.close(); continue
        for state in ["{m:0}", "{m:12345,wall:1,gun:1,shop:2,art:1,dome:2}", "{m:900,wall:3,gun:3,shop:3,art:3,dome:3}"]:
            await q.evaluate("()=>{bdField(26,%s);T.G.base=60;if(T.G.bd.max)T.G.bdHp=T.G.bd.max*.5;T.G.tab('base');T.G.hud();T.G.draw()}" % state); await q.wait_for_timeout(120)
            bad += await q.evaluate('''()=>{const out=[],vis=e=>e.offsetWidth>0;
              for(const e of document.querySelectorAll('#top>*,#bot button')){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)out.push('out '+(e.id||e.textContent));if(e.tagName==='BUTTON'&&(r.width<40||r.height<40))out.push('small '+(e.id||e.textContent))}
              for(const b of document.querySelectorAll('[data-bd]')){const a=b.getBoundingClientRect();for(const e of b.querySelectorAll('.nm,.bdp bdi,.bdp svg')){const r=e.getBoundingClientRect();if(r.width&&(r.left<a.left||r.right>a.right||r.top<a.top||r.bottom>a.bottom))out.push('cut '+b.dataset.bd+' '+e.textContent)}
                const n=b.querySelector('.nm').getBoundingClientRect(),p=b.querySelector('.bdp').getBoundingClientRect();if(n.bottom>p.top+3)out.push('overlap '+b.dataset.bd);if(parseFloat(getComputedStyle(b.querySelector('.bdp')).fontSize)<12)out.push('tiny')}
              const t=[...document.querySelectorAll('#top>*')].filter(vis).map(e=>[e.id,e.getBoundingClientRect()]);for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i][1],b=t[j][1];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push('over '+t[i][0]+' '+t[j][0])}
              for(const id of ['bdGold','lv']){const e=document.getElementById(id);if(e.scrollWidth>e.clientWidth+1)out.push('text '+id)}
              if(document.getElementById('map').offsetWidth<60)out.push('map '+document.getElementById('map').offsetWidth);
              const rows=new Set([...document.querySelectorAll('[data-bd]')].map(e=>Math.round(e.getBoundingClientRect().top/8)));if(rows.size>(innerWidth>560?1:2))out.push('rows');return out}''')
        ok(f'{w}x{h}: tab, cards and coin fit and can be tapped', not bad, bad[:6]); await q.context.close()
    q = await page(390, 780, reduced_motion='reduce'); await ready(q)
    r = await q.evaluate('''()=>{bdField(26,{m:900});T.G.tab('base');T.G.hud();T.G.phEnter();T.G.phBuy('wall');T.G.draw();const r=getComputedStyle(document.querySelector('[data-buy=wall]')).animationName;T.G.phShut();return r}'''); ok('no animation when the device asks for less motion', r == 'none', r); await q.context.close()

    print(' From the review')
    r = await E('''()=>{const G=T.G;G.maxL=22;Object.assign(G.bd.own,G.bdZero());Object.assign(G.sh.own,G.shZero());G.start(21);const a=G.bdBuy('wall'),m=[];for(let i=0;i<4;i++){G.start(21);m.push(G.bd.now.m,G.shBuy('d0'))}const z=[a,m,G.bd.own.g];Object.assign(G.bd.own,G.bdZero());G.maxL=1;return z}''')
    ok('the first 150 are given once: restarting a stage is no gold mine', r == [True, [0, False] * 4, 1], r)
    r = await E('''()=>{const G=T.G;G.maxL=22;Object.assign(G.bd.own,G.bdZero(),{m:200});G.start(21);G.hurt(T.foe('boss',60),1e9,50,1);document.getElementById('pz').click();const a=[G.s.state,JSON.parse(localStorage.getItem('drone-swarm')).bd.m];document.getElementById('dgo').click();Object.assign(G.bd.own,G.bdZero());return [...a,G.s.state]}''')
    ok('a pause (also when the page goes to the background) saves the gold of the stage', r == ['pause', 500, 'play'], r)
    r = await E('''()=>[1,22].map(m=>{const G=T.G;G.maxL=m;T.field(21);G.s.queue.length=0;for(let i=0;i<400&&G.s.state==='play';i++)G.tick(1/60);G.maxL=1;return [G.s.state,document.getElementById('dp').textContent.includes('ذهب تجربة')]})''')
    ok('after a jump ahead the win screen says that its gold is only on loan', r == [['won', True], ['won', False]], r)
    await E('()=>{const G=T.G;G.maxL=1;Object.assign(G.bd.own,G.bdZero());G.start(1)}')   # the next files start from an empty save, as before
