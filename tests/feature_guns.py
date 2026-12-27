"""The base artillery: mortar, gun and long gun, pointed by our aircraft. Since they are bought (arms.js) each check buys them first; buying, levels, the launcher and the laser are in feature_arms.py."""
SETUP = '''()=>{const G=T.G;
 // an empty stage, no houses, no base turrets, the heron parked over x (null = on the ground); hold = the player holds it
 window.guField=(L,x=50,auto=false,hold=true)=>{const S=T.field(L,1,auto);T.arms();T.bare();for(const k in G.guns)delete G.guns[k];if(x!==null){G.scout(x);const h=G.s.her;h.x=h.tx=x;h.y=12.9;h.vx=0;h.think=1e9;if(!hold){guDrop()}}T.run(1);return G.s};
 window.guDrop=()=>{const h=G.s.her;h.sel=false;const d=G.launch(0);d.hp=1e9;d.tx=8;d.ty=8;return d};
 window.guStill=(k,x,o={})=>T.foe(k,x,{sp:0,cd:1e9,...o});
 // the heron stays put and gives the drones no orders
 window.guRun=(n,f)=>T.run(n,()=>{const h=G.s.her;if(h){h.think=1e9;h.hp=h.max}return f&&f()});
 // watch launches: list of {k, e, x, at}
 window.guWatch=(n,f)=>{const seen=new Set(G.guShells()),out=[];guRun(n,()=>{for(const b of G.guShells())if(!seen.has(b)){seen.add(b);out.push({k:b.gu,e:b.e0,x:b.ax,at:G.now})}return f&&f()});return out};
 // screen point of a place on the field
 window.guXY=(x,y)=>{const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]};
}'''

async def test(pg, page, E, ok):
    await E(SETUP)
    r = await E("()=>[1,10,20,21,24,25,30,31,40,45].map(L=>{T.field(L);const a=T.G.guList.length;T.arms('mortar','cannon','long');return a+T.G.guList.map(q=>q.t.k[0]).join('')})")
    ok('no gun comes free; they are for sale from stages 10, 25 and 31', r == ['0', '0m', '0m', '0m', '0m', '0mc', '0mc', '0mcl', '0mcl', '0mcl'], r)
    r = await E("""()=>[1,3,9,20].map(L=>{T.field(L,1,true);T.foe('tank',40);T.run(600);T.G.guArm(0);const a=T.G.guArmed;T.G.guFire(0,40);T.G.draw();T.G.hud();const h=T.G.s.her;T.G.scout(40);T.G.tap(...guXY(60,8));return [a,T.G.guShells().length,document.querySelectorAll('[data-gu],[data-tab=guns]').length]})""")
    ok('nothing bought: no guns, no shells, no cards', r == [[-1, 0, 0]] * 4, r)

    # reach: tapped places from the doorstep to the far end, the heron right above each
    r = await E("""()=>{const G=T.G,o=[];guField(31,60);G.guTYPES.slice(0,3).forEach((t,i)=>{const L=[];for(const x of [5,17,19,29,31,44,46,59,62,75,128,132,195]){const h=G.s.her;h.x=x;const q=G.guList[i];q.n=9;const k=G.guFire(i,x);L.push(k)}o.push(L)});return o}""")
    F, N, X = 'fire', 'near', 'far'
    ok('mortar reaches 18 to 60 m', r[0] == [N, N] + [F] * 6 + [X] * 5, r[0])
    ok('gun reaches 30 to 130 m', r[1] == [N] * 4 + [F] * 7 + [X] * 2, r[1])
    ok('long gun reaches 45 m to the end of the field', r[2] == [N] * 6 + [F] * 7, r[2])
    r = await E("""()=>{const G=T.G,out=[],b0=G.s.base;let lo=99,hi=0,top=0;for(const [i,xs] of [[0,[18,30,45,60]],[1,[30,70,130]],[2,[45,120,200]]])for(const x of xs){guField(31,x);G.guFire(i,x);const b=G.guShells()[0],t0=G.now;let y=0,lx=0;guRun(400,()=>{if(!G.bombs.includes(b))return 1;y=Math.max(y,b.y);lx=b.x});const T1=G.now-t0;lo=Math.min(lo,T1);hi=Math.max(hi,T1);top=Math.max(top,y);out.push(Math.abs(lx-x))}return [lo,hi,top,Math.max(...out),G.s.base]}""")
    ok('flight takes 1.5 to 4 s, on a high arc, and lands where it was sent', 1.5 <= r[0] and r[1] <= 4.1 and r[2] > 20 and r[3] < 3, r)
    r = await E("""()=>{const G=T.G;guField(31,20);let lo=99;for(let i=0;i<80;i++){G.guList[0].n=9;G.guFire(0,18.1);lo=Math.min(lo,G.guShells().at(-1).ax)}G.s.her.x=10;const k=[0,1,2].map(i=>{G.guList[i].n=9;return G.guFire(i,8)});guRun(300);return [lo,k,G.s.base]}""")
    ok('never at the doorstep of the base, whatever the scatter; the base is not hurt', r[0] >= 18 and r[1] == [N] * 3 and r[2] == 100, r)

    print('  Spotter')
    r = await E("""()=>{const G=T.G,tip=()=>document.getElementById('tip').textContent;guField(25,null);guStill('tank',50);const a=G.guFire(0,50),t=tip(),n=G.guList[0].n;G.scout(50);G.s.her.x=50;G.s.her.y=12.9;const b=G.guFire(0,50);G.guList[0].n=3;G.s.her.dead=true;const c=G.guFire(0,50);return [a,t,n,b,c,G.guShells().length]}""")
    ok('nobody over the target: no shot, a tip, and the shell is kept', r == ['spot', 'ما حدا شايف الهدف، ابعت درون لعندو', 3, 'fire', 'spot', 1], r)
    r = await E("""()=>{const G=T.G;guField(25,20);const d=G.launch(0);d.hp=1e9;d.tx=55;d.ty=8;guRun(400);const e=guStill('tank',55);guRun(5);return [G.seen(e),G.guFire(1,55,.3,e)]}""")
    ok('a strike drone near the target is not a spotter for the cannon', r == [True, 'spot'], r)
    r = await E("""()=>{const G=T.G,sp=()=>[{x:100,y:14,r:20,name:'x',o:{}}];guField(31,null);G.HOOK.spotters=[...(G.HOOK.spotters||[]),sp];const a=G.guFire(1,100);G.HOOK.spotters.pop();G.guList[1].n=2;return [a,G.guFire(1,100)]}""")
    ok('any aircraft in spotters() points the guns', r == ['fire', 'spot'], r)

    print('  Lead and damage')
    r = await E("""()=>{const G=T.G,o=[];for(const [i,x] of [[0,55],[1,55],[1,110],[2,90],[2,170]]){let sum=0;for(let k=0;k<12;k++){guField(31,x-4);const e=T.foe('tank',x,{cd:1e9,hp:1e9});guRun(40);G.guFire(i,e.x,.3,e);const b=G.guShells()[0];let lx=0;guRun(400,()=>{if(!G.bombs.includes(b))return 1;lx=b.x});sum+=Math.abs(lx-e.x)}o.push(sum/12)}return o}""")
    ok('lead: average miss on a marching tank under 1.3 m', all(x < 1.3 for x in r), [round(x, 2) for x in r])
    r = await E("""()=>{const G=T.G;let s=0;for(let k=0;k<12;k++){guField(31,100);const e=T.foe('jeep',110,{cd:1e9,hp:1e9});guRun(40);G.guFire(1,e.x,.3,e);const b=G.guShells()[0];let lx=0;guRun(400,()=>{if(!G.bombs.includes(b))return 1;lx=b.x});s+=Math.abs(lx-e.x)}return s/12}""")
    ok('lead works on a fast jeep too', r < 1.6, round(r, 2))
    r = await E("""()=>{const G=T.G;guField(31,30);const e=T.foe('tank',24,{cd:1e9,stop:20,hp:1e9});guRun(30);const p=G.guPlan(G.guList[0],e.x,.3,e);return p.ax}""")
    ok('a tank about to halt is not led past the place where it stops', abs(r - 20) < .01, r)
    r = await E("""()=>{const G=T.G,o={};for(const [i,L] of [[0,21],[1,25],[2,31]])for(const k of ['rifle','tank']){let s=0;for(let j=0;j<8;j++){guField(L,55);const e=guStill(k,55);const h=e.hp;G.guFire(i,55,.3,e);guRun(300);s+=(h-Math.max(0,e.dead?0:e.hp))/h}o[G.guTYPES[i].k+' '+k]=+(s/8).toFixed(2)}const ham=G.spec(1);return o}""")
    ok('a shell kills a soldier; two to six shells of the bigger guns kill a tank', all(r[k + ' rifle'] > .8 for k in ['mortar', 'cannon', 'long']) and .02 < r['mortar tank'] < .17 < r['cannon tank'] < .5 and .3 < r['long tank'] < .85, r)
    r = await E("""()=>{const G=T.G;return [25,31].map(L=>{guField(L,50);const q=G.spec(1),ham=q.pow*G.DR[1].vm*q.cap/q.rt;return G.guList.filter(q=>q.t.k!=='mortar').map(q=>G.guPower(q.t)*q.t.vm/G.guRate(q.t)/ham)})}""")
    ok('per second a gun does less to armour than the hammers', all(x < .7 for y in r for x in y), r)
    r = await E("""()=>{const G=T.G,old=window.pnLased,B=G.HOOK.boost;guField(25,55);const e=guStill('tank',55),f=()=>{let m=0,p=0;for(let k=0;k<60;k++){G.guList[0].n=5;G.guFire(0,55,.3,e);const b=G.guShells().at(-1);m=Math.max(m,Math.abs(b.ax-55));p=b.pow}return [m,p,G.guBonus(e)]};
      try{delete G.HOOK.boost;window.pnLased=()=>false;const a=f();window.pnLased=q=>q===e;const b=f(),n=G.guBonus(null);G.HOOK.boost=[()=>1];const c=G.guBonus(e);return [a[0],b[0],b[1]/a[1],a[2],b[2],n,c]}finally{window.pnLased=old;if(B)G.HOOK.boost=B;else delete G.HOOK.boost}}""")
    ok('a lased target: far less scatter and 35% more damage, once only', r[0] < 1 and r[1] < r[0] * .35 and abs(r[2] - 1.35) < 1e-6 and r[3:] == [1, 1.35, 1, 1], r)
    r = await E("""()=>{const G=T.G,f=()=>{throw Error('asked too late')};guField(31,60);G.guArm(1);for(const k of ['tap','mapTap'])G.HOOK[k].push(f);try{G.tap(...guXY(62,9));return G.guShells().length}finally{for(const k of ['tap','mapTap'])G.HOOK[k].pop()}}""")
    ok('an armed gun gets the tap before other features', r == 1, r)
    r = await E("""()=>{const G=T.G;guField(25,55);const t=G.guTYPES[1],a=[G.guPower(t),G.guRate(t),G.guCount(t)];G.bd.now.cannon=3;const b=[G.guPower(t),G.guRate(t),G.guCount(t)];return [b[0]/a[0],a[1]/b[1],b[2]-a[2]]}""")
    ok('a level raises power, rate and shells', all(abs(x - y) < 1e-9 for x, y in zip(r, [1.6, 1.6, 1])), r)
    r = await E("""()=>{const G=T.G;return [0,1,2].map(i=>{guField(31,50);const q=G.guList[i],a=q.n;while(G.guFire(i,50)==='fire');const k=G.guFire(i,50),n=guRun(60*20,()=>q.n>=1)/60;guRun(60*60);return [a,k,n,q.n]})}""")
    ok('reload about 4, 8 and 14 s, and it stops when full', [x[:2] + x[3:] for x in r] == [[3, 'load', 3], [2, 'load', 2], [2, 'load', 2]] and all(abs(x[2] - y) < .1 for x, y in zip(r, [4, 8, 14])), r)
    r = await E("""()=>{const G=T.G;guField(25,50);const e=guStill('tank',50);G.guFire(1,50,.3,e);const p=G.guDue(e)>0;G.hurt(e,1e9,49,1);guRun(300);return [p,G.guShells().length,G.guFire(1,50,.3,e)]}""")
    ok('target dies under a shell in flight: no error, and a dead target counts as a place', r == [True, 0, 'fire'], r)

    print('  Houses')
    r = await E("""()=>{const G=T.G;let w=0,d=0;for(let k=0;k<4;k++){G.wing=G.auto=false;T.field(31);T.arms();const h=G.s.houses[2],n=()=>G.s.cells.filter(c=>c.h===h&&c.fixed).length;G.scout(h.x);G.s.her.x=h.x;G.s.her.y=12.9;const a=n();G.guFire(2,h.x+.5,3);guRun(400);if(n()<a)w++}return w}""")
    ok('a big shell on a house breaks blocks out of it', r == 4, r)
    r = await E("""()=>{const G=T.G;let far=0,all=0;for(let k=0;k<8;k++){T.field(25);T.arms();const h=G.s.houses[1];G.scout(h.x);G.s.her.x=h.x;G.s.her.y=12.9;for(const dx of [12,15,20]){const e=guStill('tank',h.x+dx,{hp:1e9});T.run(2);const p=G.guPlan(G.guList[1],e.x,.3,e);all++;if(p.shut)far++}}return [far,all]}""")
    ok('shells arc over houses', r[0] <= r[1] * .15, r)

    r = await E("""()=>{const G=T.G,f=dx=>{const out=new Set();for(let k=0;k<12;k++){T.field(25);T.arms();const h=G.s.houses.find(h=>h.floors===2);[...G.s.cells].forEach(c=>{if(c.h!==h)G.kill(c)});G.s.houses.splice(0,99,h);const x=h.x+dx;G.scout(x);G.s.her.x=x;G.s.her.y=12.9;document.getElementById('tip').textContent='';G.guFire(1,x);out.add(document.getElementById('tip').textContent)}return [...out].join('|')};return [f(9),f(20)]}""")
    # one house on the field: 20 m behind it another one could stand in the way too
    ok('right behind a tall house: it says the house is in the way', r == ['في بيت بالطريق، القذيفة رح تنزل عليه', ''], r)

    print('  Tab, cards, arming')
    await E("()=>{guField(31,60);guStill('tank',60,{hp:1e9});T.G.view(60)}")
    await pg.wait_for_timeout(200)
    hot = await E("document.querySelector('[data-tab=guns]').classList.contains('hot')"); await pg.click('[data-tab=guns]'); await pg.wait_for_timeout(200)
    r = await E("[...document.querySelectorAll('[data-gu]')].map(b=>[b.querySelector('.nm').textContent,b.querySelector('.km').textContent,b.querySelector('em').textContent])")
    ok('a card per gun: name, range, shells ready', r == [['هاون', '2 كم', '3'], ['مدفع', '20 كم', '2'], ['مدفع بعيد', '50 كم', '2']], r)
    ok('a dot on the tab until the new gun was looked at', hot and not await E("document.querySelector('[data-tab=guns]').classList.contains('hot')"))
    await pg.click('[data-gu="1"]'); a = await E("[__game.guArmed,document.querySelector('[data-gu=\"1\"]').classList.contains('arm'),document.querySelectorAll('.arm').length]"); tp = await pg.inner_text('#tip')
    ok('a tap on a card arms the gun and says what to do', a == [1, True, 1] and tp.startswith('مدفع: كبوس'), [a, tp])
    await E('__game.view(60)'); await pg.wait_for_timeout(100); p = await E('guXY(__game.s.ens[0].x,1.2)'); await pg.mouse.click(*p); r = await E("(()=>{const G=__game,b=G.guShells()[0];return [G.guShells().length,b&&b.gu,b&&b.e0===G.s.ens[0],G.guTap&&G.guTap.ok,G.s.drones.length,G.guArmed]})()")
    ok('armed: a tap on a tank fires at it, no drone leaves, the gun stays armed', r == [1, 'cannon', True, True, 0, 1], r)
    await E('__game.view(60)'); await pg.wait_for_timeout(60); p = await E('guXY(70,9)'); await pg.mouse.click(*p); r = await E("(()=>{const G=__game,b=G.guShells().at(-1);return [G.guShells().length,b.e0,Math.abs(b.ax-70)<3,Math.abs(G.s.her.tx-60)<1]})()")
    ok('armed: a tap on open ground fires there, the aircraft stays', r == [2, None, True, True], r)
    p = await E('guXY(70,9)'); await pg.mouse.click(*p); tp = await pg.inner_text('#tip'); ok('empty: it says it is loading', 'عم يتعبّى' in tp and await E('__game.guShells().length') == 2, tp)
    await pg.wait_for_timeout(120); r = await E("[document.querySelector('[data-gu=\"1\"]').classList.contains('no'),document.querySelector('[data-gu=\"1\"] em').textContent,parseFloat(document.querySelector('[data-gu=\"1\"] i').style.width)>0]"); ok('the card shows an empty gun and its loading bar', r == [True, '0', True], r)
    await pg.click('[data-gu="1"]'); r = await E('[__game.guArmed,__game.guTap]'); ok('a second tap on the card disarms', r == [-1, None], r)
    await E('__game.view(60)'); await pg.wait_for_timeout(60); p = await E('guXY(66,9)'); await pg.mouse.click(*p); r = await E('[__game.guShells().filter(b=>b.t>98.9).length,Math.abs(__game.s.her.tx-66)<1]'); ok('disarmed: the same tap moves the aircraft again', r == [0, True], r)
    await pg.click('[data-gu="0"]'); await pg.click('[data-gu="2"]'); a = await E('__game.guArmed'); await pg.click('[data-tab=air]'); b = await E('__game.guArmed'); ok('one gun armed at a time; leaving the tab disarms', [a, b] == [2, -1], [a, b])
    r = await E("""()=>{const G=T.G,o=[];for(const k of ['1','h']){G.guArm(0);dispatchEvent(new KeyboardEvent('keydown',{code:k==='h'?'KeyH':'Digit1'}));dispatchEvent(new KeyboardEvent('keyup',{code:k==='h'?'KeyH':'Digit1'}));o.push(G.guArmed)}return o}"""); ok('picking a drone or the heron by key disarms', r == [-1, -1], r)
    r = await E("""()=>{const G=T.G;guField(25,40);G.view(40);const e=guStill('fpv',40);e.y=8;e.alt=8;guRun(2);G.guArm(1);G.tap(...guXY(40,9));const b=G.guShells()[0];return [b&&b.e0,b&&b.ay<1]}"""); ok('guns do not aim at aircraft: the tap counts as the ground under it', r == [None, True], r)

    print('  Mini map')
    await E("()=>{guField(31,100)}"); await pg.wait_for_timeout(150); bx = await pg.locator('#map').bounding_box(); at = lambda x: (bx['x'] + 8 + x / 203 * (bx['width'] - 16), bx['y'] + 15)
    await pg.mouse.click(*at(120)); r = await E('[__game.guShells().length,Math.abs(__game.s.her.tx-120)<2,__game.s.act===__game.s.her]'); ok('no gun armed: the mini map sends the aircraft', r == [0, True, True], r)
    await E("()=>{guField(31,100)}"); await pg.click('[data-tab=guns]'); await pg.click('[data-gu="2"]'); await pg.mouse.click(*at(110)); r = await E('(()=>{const b=__game.guShells()[0];return [__game.guShells().length,b&&Math.abs(b.ax-110)<4,Math.abs(__game.s.her.tx-100)<2]})()'); ok('armed: the mini map is where the shell goes, the aircraft stays', r == [1, True, True], r)
    await pg.mouse.click(*at(190)); tp = await pg.inner_text('#tip'); ok('the mini map needs a spotter as well', tp == 'بدها طيارة تشوف الهدف' and await E('__game.guShells().length') == 1, tp)
    await pg.click('[data-gu="0"]'); await pg.mouse.click(*at(110)); tp = await pg.inner_text('#tip'); ok('out of reach says so', 'برّا مدى' in tp, tp)

    print('  Automatic')
    r = await E("""()=>{const G=T.G,pick=(list,x=90,L=31)=>{guField(L,x,true);G.s.her.think=1e9;const es=list.map(([k,at,o])=>guStill(k,at,o));guRun(2);const e=G.guPick(1);return e?es.indexOf(e):-1};
      const crowd=(n,x)=>Array.from({length:n},(_,i)=>['rifle',x+i*.4]);
      return {arty:pick([['boss',90],['tank',85],['jeep',95,{arty:1}]]),boss:pick([['tank',85],['boss',95]]),tank:pick([['jeep',85,{aa:1}],['tank',95]]),aa:pick([...crowd(6,85),['jeep',95,{aa:1}]]),crowd:pick(crowd(5,90))>=0,few:pick(crowd(4,90)),jeep:pick([['jeep',90]]),outside:pick([['tank',130]]),far:pick([['tank',140]],140),near:pick([['tank',25]],25),air:pick([['spy',90]])}}""")
    ok('it picks guns, then boss, tanks, anti-air, then crowds of 5', [r[k] for k in ['arty', 'boss', 'tank', 'aa', 'crowd']] == [2, 1, 1, 6, True], r)
    ok('nothing for a few soldiers, a jeep, aircraft, or a target out of zone or reach', [r[k] for k in ['few', 'jeep', 'outside', 'far', 'near', 'air']] == [-1] * 6, r)
    r = await E("""()=>{const G=T.G;guField(25,90,true);const e=guStill('tank',90,{hp:300});guRun(2);const a=G.guPick(1)===e;G.guFire(1,90,.3,e);const b=G.guPick(1);guField(25,90,true);const f=guStill('tank',90,{hp:300});guRun(2);const d=G.launch(1,{e:f});return [a,b,G.guPick(1)]}""")
    ok('a target that is already dealt with, by a shell or a drone, gets no more', r == [True, None, None], r)
    r = await E("""()=>{const G=T.G,f=(hold,au=true,x=90)=>{guField(25,x,au,hold);G.auto=au;guStill('tank',90,{hp:1e9});const w=guWatch(60*81);return w.filter(q=>q.k==='cannon').length};return [f(true),f(false),f(true,false),f(false,false)]}""")
    ok('by themselves they fire at 30% of the rate, whether an aircraft is held or not, and never in manual mode', all(x in (3, 4) for x in r[:2]) and r[2:] == [0, 0], r)
    ok('manual: the guns stay silent', r[2:] == [0, 0], r)
    r = await E("""()=>{const G=T.G;guField(25,90,false,true);const e=guStill('tank',90,{hp:1e9});let n=0;T.run(60*81,()=>{if(G.guFire(1,90,.3,e,false)==='fire')n++});return n}"""); ok('pointed by hand: one shell per reload, on top of the two that were ready', 10 <= r <= 13, r)
    # base = 100: a soldier of the setup walks up to the base, and there is no reaper any more that would deal with him by itself
    # d.rest = 0: the player keeps steering it, or the heron would take it after 2.5 s (feature_adopt.py)
    r = await E("""()=>{const G=T.G;guField(25,50,true);const h=G.s.her;guStill('tank',60,{hp:1e9});const d=G.launch(0);d.hp=1e9;const fly=x=>{const n=guWatch(60*120,()=>{G.base=100;d.hp=1e9;d.rest=0;d.tx=x;d.ty=9;if(G.s.act!==d)return true});return [n.length,G.s.act===d]};guRun(260,()=>{G.guList.forEach(q=>q.au=9);d.rest=0;d.tx=52;d.ty=9});const a=fly(52);d.tx=30;guRun(200,()=>{G.guList.forEach(q=>q.au=9);d.rest=0;d.tx=30;d.ty=9});return [a,fly(30)]}""")
    ok('never within 14 m of the drone the player flies', r[0] == [0, True] and r[1][0] > 2 and r[1][1], r)
    r = await E("""()=>{const G=T.G;guField(25,null,true);G.wing=false;const e=guStill('tank',40,{hp:1e9});return guWatch(60*20).length}"""); ok('no aircraft in the air: no automatic fire', r == 0, r)
    r = await E("""()=>{const G=T.G;guField(31,100,true);Array.from({length:7},(_,i)=>T.foe('rifle',105+i*.5,{cd:1e9}));const n=guRun(60*12,()=>G.s.stat.k>3);return [n>0,G.s.stat.k]}"""); ok('a marching crowd is caught by the lead', r[0], r)

    print('  Stage flow')
    r = await E("""()=>{const G=T.G;guField(31,60);G.guArm(1);[0,1,2].forEach(i=>G.guFire(i,55));guRun(20);const a=G.guShells().length;T.G.bdLend=false;G.start(31);T.G.bdLend=true;T.arms();return [a,G.guShells().length,G.guArmed,G.guTap,G.guList.map(q=>q.n)]}"""); ok('restart with shells in the air: all clean, guns full', r == [3, 0, -1, None, [3, 2, 2]], r)
    r = await E("""()=>{const G=T.G;guField(31,60);const e=guStill('rifle',55);G.guFire(2,59,.3);G.guFire(1,57);G.hurt(e,1e9,54,1);G.s.queue.length=0;for(let i=0;i<120&&G.s.state==='play';i++)G.tick(1/60);const s=G.s.state,n=G.guShells().length,k=G.guFire(0,55);for(let i=0;i<300;i++){G.tick(1/60);if(i%30===0)G.draw()}return [s,n,k,G.guShells().length,G.s.state]}"""); ok('the stage is won with shells in the air: they land, no more fire', r == ['won', 2, 'none', 0, 'won'], r)
    r = await E("""()=>{const G=T.G;guField(31,60);G.guFire(2,59);G.s.queue.length=0;guStill('tank',9,{cd:0,stop:20});for(let i=0;i<60*200&&G.s.state==='play';i++){G.tick(1/60)}const s=G.s.state;T.field(21);T.arms();return [s,G.guShells().length,G.guList.length]}"""); ok('losing and starting again works', r == ['lost', 0, 1], r)
    r = await E("""()=>{const G=T.G,t=()=>{const q=document.getElementById('tip');return q.hidden?'':q.textContent};return [10,25,31,22].map(L=>{G.wing=G.auto=false;T.field(L);let at=0,s='';const t0=G.now;T.run(60*30,()=>{if(t().startsWith('صار فيك تشتري')){s=t();at=G.now-t0;return 1}});return [s.split('.')[0],at>8]})}"""); ok('a tip for each gun that can be bought now, after the first ones, none at other stages', r == [['صار فيك تشتري هاون للقاعدة', True], ['صار فيك تشتري مدفع', True], ['صار فيك تشتري مدفع بعيد', True], ['', False]], r)
    r = await E("""()=>{const P=CanvasRenderingContext2D.prototype,o=P.save;const G=T.G;guField(31,60);G.view(10);G.guArm(2);G.guFire(2,60);G.guTap;for(let i=0;i<90;i++){G.tick(1/60);G.draw();G.hud()}G.view(60);G.draw();return true}"""); ok('drawing with everything on screen raises nothing', r)

    for w, h, touch in [(360, 640, 1), (390, 780, 1), (667, 375, 1), (844, 390, 1), (1000, 560, 0)]:
        q = await page(w, h, has_touch=bool(touch), is_mobile=bool(touch)); await q.evaluate(SETUP)
        await q.evaluate("()=>{guField(31,50);guStill('tank',50,{hp:1e9})}"); await (q.tap if touch else q.click)('[data-tab=guns]'); await (q.tap if touch else q.click)('[data-gu="2"]'); await q.wait_for_timeout(150)
        if touch: await q.tap('[data-tab=guns]'); await q.wait_for_timeout(200)   # a phone: the choice closed the tray; open it again to look at the cards. The gun stays armed
        bad = await q.evaluate('''()=>{const bad=[],R=e=>e.getBoundingClientRect(),vis=[...document.querySelectorAll('#bot button,#top>*')].filter(e=>e.offsetWidth);
          for(const e of vis){const r=R(e);if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1||(e.tagName==='BUTTON'&&(r.width<40||r.height<40||e.scrollWidth>e.clientWidth+2)))bad.push(e.textContent.slice(0,14))}
          const c=[...document.querySelectorAll('[data-gu]')];if(c.length!==3)bad.push('cards');
          for(const b of c){const a=R(b),k=[...b.querySelectorAll('.km,em,.nm')].map(R);if(k.some(r=>r.left<a.left||r.right>a.right||r.top<a.top||r.bottom>a.bottom))bad.push('text out of card');if(k[0].right>k[1].left&&k[1].right>k[0].left)bad.push('range over count')}
          if(__game.guArmed!==2)bad.push('arm');const s=__game.scale.s;if((-1.4+1)*s<-20)bad.push('gun off screen');return bad}''')
        if touch: await q.tap('[data-tab=guns]')                   # the same button closes the tray
        await q.evaluate('__game.view(50)'); await q.wait_for_timeout(60); p = await q.evaluate('guXY(__game.s.ens[0].x,1)'); await (q.touchscreen.tap(*p) if touch else q.mouse.click(*p)); n = await q.evaluate('__game.guShells().length')
        ok(f'{w}x{h}: guns tab fits, tap and fire works', not bad and n == 1, [bad, n]); await q.context.close()

    r = await E('''()=>['KeyR','KeyT','KeyH','KeyJ','KeyF','KeyG'].map(c=>{const G=T.G;T.field(31);T.arms();G.guArm(0);const a=G.guArmed;dispatchEvent(new KeyboardEvent('keydown',{code:c}));dispatchEvent(new KeyboardEvent('keyup',{code:c}));return [a,G.guArmed]})''')
    ok('the key of any aircraft, first or second, puts the armed gun down', r == [[0, -1]] * 6, r)
