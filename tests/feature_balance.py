"""The rules that carry the balance: strength of a stage, crowds, enemy fire, the attack on the base, pay. Who wins how often is measured in tests/test_game.py and tests/sim.js."""
async def test(pg, page, E, ok):
    r = await E('''()=>{const G=T.G,f=(L,d,even)=>{T.field(L,d);G.even=even;const e=T.foe('rifle',60),t=T.foe('tank',70);const h=[e.hp,t.hp];G.start(L);const n=G.s.queue.filter(q=>['rifle','rpg','shield'].includes(q.k)).length+3;return [...h,n,G.push(L,'gap'),G.push(L,'dmg')]};
      return [10,20,21,30,40].map(L=>[f(L,1,false),f(L,1,true)])}'''); await E('T.G.even=false')
    ok('a hard stage: tougher, more of them, closer together, worse for the base', all(a[0] > b[0] and a[1] > b[1] and a[2] > b[2] and a[3] < 1 < a[4] and b[3] == b[4] == 1 for a, b in r), [[round(x, 1) for x in a] for a, b in r])
    r = await E('''()=>{const G=T.G,o=[];for(let L=1;L<=40;L++)for(const d of [0,1,2]){G.even=false;G.diff=d;G.start(L);const e=T.foe('rifle',60);o.push([L,d,e.hp/G.spec(0).pow])}return o.sort((a,b)=>b[2]-a[2])[0]}''')
    ok('no sponge: two bees that hit kill a normal soldier, on every stage and difficulty (three on hard at most)', r[2] <= 3, r)
    r = await E('''()=>{const G=T.G;let m=[0,0];for(let L=1;L<=40;L++)for(const d of [0,1]){G.even=false;G.diff=d;G.start(L);const e=T.foe('rifle',60);const q=e.hp/G.spec(0).pow;if(q>m[1])m=[L,q]}return m}''')
    ok('at most two bees on easy and medium', r[1] <= 2.1, r)
    r = await E('''()=>{const G=T.G,f=n=>{T.field(6);T.bare();const l=Array.from({length:n},()=>T.foe('rifle',60,{sp:0,cd:1e9,hp:1e6}));G.blast(60,1,5,100);return l.map(e=>Math.round((1e6-e.hp)*100)/100)};return [f(1),f(2),f(6)]}''')
    c = await E('T.G.CROWD'); ok('a blast hurts one or two soldiers fully, each further one in the crowd less', r[0] == [100] and r[1] == [100, 100] and all(abs(x - 100 * c ** max(0, i - 1)) < .1 for i, x in enumerate(r[2])), r)
    r = await E('''()=>{const G=T.G,f=(e,a)=>{T.field(6);T.bare();const l=['rifle','tank','shield'].map((k,i)=>T.foe(k,40+i*20,{sp:0,cd:1e9,hp:1e6}));l.forEach(q=>G.blast(q.x+(q.kind==='shield'?1:0),1,5,100,true,a));return l.map(q=>Math.round(1e6-q.hp))};return [f(0,.5),f(0,1.7)]}''')
    ok('what is made for armour is weaker on a soldier, and strong on a tank', r[0][0] == 100 and r[1][0] == 60 and r[0][1] == 50 and r[1][1] == 170, r)
    r = await E('''()=>[1,11,31].map(L=>{T.field(L);const d=T.G.launch(0),h=d.hp;T.G.damage(d,1);const a=h-d.hp;T.G.scout(40);const o=T.G.s.her,b=o.hp;T.G.damage(o,1);return [+a.toFixed(2),b-o.hp,+(h/a).toFixed(1)]})''')
    ok('a hit on a drone grows with the stage, a hit on an aircraft does not; a bee takes three to five hits', [x[:2] for x in r] == [[1, 1], [3, 1], [7, 1]] and all(2.5 <= x[2] <= 5 for x in r), r)
    r = await E('''()=>[0,1].map(over=>{const G=T.G;T.field(4);T.bare();for(const k in G.guns)delete G.guns[k];for(let i=0;i<4;i++)T.foe('shield',12+i,{sp:0,stop:20,bold:1});G.base=100;const d=over?G.launch(1):null;T.run(60*12,()=>{if(d&&!d.gone){d.hp=1e9;d.b.setPosition({x:14,y:9});d.b.setLinearVelocity({x:0,y:0})}});return [100-G.s.base,G.s.stat.s]})''')
    ok('a drone over them does not shield the base: every other shot goes to it', r[0][0] > 5 and .25 < r[1][0] / r[0][0] < .8 and r[1][1] > 3, r)
    r = await E('''()=>[10,30].map(L=>{const G=T.G,f=even=>{T.field(L);G.even=even;const m=G.bd.now.m;for(let i=0;i<20;i++)G.hurt(T.foe('tank',60),1e9,60,1);const g=G.bd.now.m-m;return g*G.push(L,'num')};return [f(true),f(false)]})'''); await E('T.G.even=false')
    ok('bigger squads pay the same all together', all(abs(a / b - 1) < .06 for a, b in r), r)
