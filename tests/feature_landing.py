"""The heron, the reaper and the bayraktar land on the strip behind the base, get repaired and loaded, and take off (landing.js)."""
PRE = '''()=>{const G=T.G;window.ld={
  // an empty field without houses, base guns or other aircraft. kinds: aircraft in the air at their height over x, nobody leads them. wing on: they decide by themselves
  go(L,kinds=['her'],o={}){T.field(L,1,o.auto??true);G.wing=false;T.bare();for(const q in G.guns)delete G.guns[q];Object.assign(G.ptr??{},{});G.ldTold=true;ld.far('rifle',G.WORLD+2);   // somebody far away who never comes: without him the next squad would be called in
    const a=kinds.map(k=>ld.air(k,o.x??14));for(const k in G.pnF)if(!kinds.includes(k))delete G.pnF[k];G.wing=o.wing??true;G.hints=[];document.getElementById('tip').hidden=true;return a.length>1?a:a[0]},
  // the game has two aircraft at most. A third one here, outside the fleet, fills the strip, so that waiting for a place stays checked
  air(k,x){if(k==='tb2'&&G.flIds().length>1&&G.s.her)G.pnF.tb2={o:null,T:1,w:0},G.pnTakeOff('tb2',x);else T.need(k);if(k==='her')G.scout(x);else G.pnTake(k,x);const o=k==='her'?G.s.her:G.pnF[k].o;Object.assign(o,{x,tx:x,y:G.evAlt(o),vx:0,vy:0,think:1e9,mcd:1e9});G.take(null);return o},
  hurt(o,q=.3){o.hp=o.max*q},
  spend(o){o.hp=1;o.fl=0;if(o.msl!==undefined)o.msl=0;else{o.ms=0;o.hv=0}},
  am(o){return o.msl??o.ms},
  full(o){return o.hp===o.max&&G.evN(o)===G.EV.n&&ld.am(o)===G.ldMs(o)&&(o.hv||0)===(o.pn?G.PN[o.pn].hv:0)},
  to(o,m,n=1800){return T.run(n,()=>o.ld?.m===m)},
  far(k='rifle',x=100,p={}){return T.foe(k,x,{sp:0,cd:1e9,hp:1e9,...p})},
  xy(x,y){const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]},
  tap(x,y){G.tap(...ld.xy(x,y))},
  tip(){const q=document.getElementById('tip');return q.hidden?'':q.textContent},
  card(o){G.hud();const c=document.getElementById(o.pn?'pn'+o.pn:'her');return [c.querySelector('em').textContent,parseFloat(c.lastElementChild.style.width)||0]}}}'''
KINDS = [('her', 1), ('her', 8), ('her', 21), ('reaper', 21), ('her', 31), ('reaper', 31), ('tb2', 31), ('her', 40), ('reaper', 40), ('tb2', 40)]

async def test(pg, page, E, ok):
    await E(PRE)
    print(' Down, service, up')
    for k, L in KINDS:
        r = await E('''([k,L])=>{const o=ld.go(L,[k]);ld.spend(o);const seq=[],G=T.G;let jump=0,py=o.y,px=o.x,low=99,left=99,hp0;const at={};let n=0;
          T.run(3600,()=>{n++;const m=o.ld?.m??'fly';if(seq[seq.length-1]!==m){seq.push(m);at[m]??=n;if(m==='down')hp0=o.hp}jump=Math.max(jump,Math.hypot(o.x-px,o.y-py));px=o.x;py=o.y;low=Math.min(low,o.y);left=Math.min(left,o.x);return seq.length>2&&m==='fly'});
          return {seq,jump,low:low-G.ldGear(o),left,full:ld.full(o),serve:(at.go-at.down)/60,down:at.down/60,all:n/60,x:o.x,dead:!!o.dead}}''', [k, L])
        ok(f'{k} in stage {L}: hurt and empty, it lands, is made ready and takes off by itself', r['seq'] in (['in', 'roll', 'down', 'go', 'up', 'fly'], ['fly', 'in', 'roll', 'down', 'go', 'up', 'fly']) and r['full'] and not r['dead'], r)
        ok('  a smooth way: no jumps, wheels on the strip and never under it, within reach of the camera', r['jump'] < .36 and -.01 < r['low'] < .4 and r['left'] > -36, [r['jump'], r['low'], r['left']])
        ok('  about 8 s of service, on the ground within 9 s', 7 < r['serve'] < 9.6 and r['down'] < 9, [r['serve'], r['down']])
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>{const o=ld.go(L,[k]),G=T.G,K=o.msl!==undefined?'msl':'ms';o[K]=0;ld.to(o,'down');o.hp=o.max;const t=[],n0=o[K];let p=o[K],s=0;T.run(600,()=>{s++;if(o[K]!==p){p=o[K];t.push(s/60)}return o[K]===G.ldMs(o)});
      const gap=(t[t.length-1]-t[0])/(t.length-1);o.hp=0;ld.go(L,[k]);const q=k==='her'?G.s.her:G.pnF[k].o;q.hp=q.max*.01;ld.to(q,'down');const h=q.hp;T.run(240);return [n0,gap,(q.hp-h)/q.max]})''')
    ok('one missile every 0.8 s, half of the health in 4 s', all(x[0] == 0 and .74 < x[1] < .82 and .48 < x[2] < .52 for x in r), r)
    r = await E("()=>{const o=ld.go(21,['reaper']),G=T.G;o.ms=0;o.hv=0;o.fl=0;ld.to(o,'down');const a=[];T.run(700,()=>{const k=[o.ms,o.hv,G.evN(o)].join();if(a[a.length-1]!==k)a.push(k);return o.ld?.m==='go'});return a}")
    ok('the reaper: missiles first, then the two bombs, the flares at the same time', r[-1] == '8,2,4' and not any(x.split(',')[1] != '0' and x[0] != '8' for x in r), r)

    print(' When it lands by itself')
    r = await E('''()=>{const f=(q,m,foes,x)=>{const o=ld.go(8,['her'],{x});if(foes)ld.far(...foes);o.hp=o.max*q;o.msl=m;T.run(30);return o.ld?.m??'fly'};
      return {low:f(.44,4,['rifle',41,{sp:2.6}]),ok:f(.46,4,['rifle',41,{sp:2.6}]),empty:f(1,0,['rifle',41,{sp:2.6}]),one:f(1,1,['rifle',41,{sp:2.6}]),near:f(.2,0,['rifle',34]),edge:f(.2,0,['rifle',37]),full:f(1,4),lull:f(.95,4),lullM:f(1,3)}}''')
    ok('under 45% health, or out of missiles; in a lull whenever it is not full; not with an enemy within 35 m', r == dict(low='in', ok='fly', empty='in', one='fly', near='fly', edge='in', full='fly', lull='in', lullM='in'), r)
    r = await E('''()=>{const G=T.G,f=(set)=>{const o=ld.go(8);o.hp=o.max*.8;set(o);G.look();const l=G.ldLull();T.run(20);return [l,!!o.ld]};const q=t=>{G.s.queue.length=0;G.s.queue.push({k:'fpv',t:0})};
      return {none:f(()=>{}),seen:f(o=>{o.tx=o.x=25;ld.far('rifle',42)}),unseen:f(()=>ld.far('rifle',42,{sp:2.6})),still:f(()=>ld.far('rifle',42)),jeep:f(()=>T.foe('jeep',56,{cd:1e9})),jeepFar:f(()=>T.foe('jeep',100,{cd:1e9,sp:1})),spy:f(()=>T.foe('spy',50,{cd:1e9}))}}''')
    ok('a lull: nobody in sight within 45 m, nobody who could be at 35 m in 5 s; the enemy heron does not count', r == dict(none=[True] * 2, seen=[False] * 2, unseen=[False] * 2, still=[True] * 2, jeep=[False] * 2, jeepFar=[True] * 2, spy=[True] * 2), r)
    r = await E('''()=>{const G=T.G,o=ld.go(8);o.hp=o.max*.8;const L=G.s;const f=(k,dt)=>{G.s.queue.length=0;G.s.queue.push({k,t:0});const t0=G.spawnT??0;G.s.queue[0].t=t0+dt;return G.ldLull()};const W=G.WORLD;G.EN;return [W,f('fpv',1e6)]}''')
    ok('a squad far off in the queue does not stop it', r[1], r)
    r = await E("()=>[['her',1],['reaper',21],['tb2',31]].map(([k,L])=>{const o=ld.go(L,[k]);ld.hurt(o,.2);k==='her'?T.G.scout():T.G.pnTake(k);const led=T.G.s.act===o;T.run(600);const a=!!o.ld;k==='her'?T.G.scout():T.G.pnTake(k);T.run(120);return [led,a,!!o.ld]})"); ok('never while the player leads it; it does as soon as it is let go', r == [[True, False, True]] * 3, r)
    r = await E("()=>{const o=ld.go(8,['her'],{auto:false});ld.hurt(o,.2);return ld.to(o,'down')>0}"); ok('in manual mode it still looks after itself', r)
    r = await E("()=>{const o=ld.go(8);ld.hurt(o,.9);ld.to(o,'up');o.hp=o.max*.9;let n=0;T.run(1500,()=>{n++;return o.ld&&o.ld.m!=='up'});return n/60}"); ok('not again at once: 10 s in the air before the next landing in a lull', 9.5 < r < 11.5, r)
    r = await E("()=>[1,21,40].map(L=>{const G=T.G;T.field(L,1,true);if(L>5)T.fleet(...(L<31?['her','reaper']:['reaper','tb2']));T.run(60*8);const a=G.flyers();return [a.length,a.every(o=>!o.ld)]})"); ok('a fresh stage: nobody lands, all are full', r == [[1, True], [2, True], [2, True]], r)

    print(' Enemies come')
    r = await E('''()=>['wait','in','roll','down'].map(m=>{const G=T.G,o=ld.go(8);ld.spend(o);if(m==='wait'){G.ldAsk(o);o.ld.m='wait'}else ld.to(o,m);if(m==='down')T.run(120);const a=ld.am(o),e=ld.far('rifle',34);T.run(3);const s=o.ld?.m??'fly';const n=T.run(900,()=>!o.ld);return [m,s,a,n>=0,o.y>11,ld.full(o)]})''')
    ok('an enemy within 35 m: it breaks off or takes off at once, with what it has', [x[1] for x in r] == ['fly', r[1][1], 'go', 'go'] and r[1][1] in ('up', 'fly') and all(x[3] and x[4] and not x[5] for x in r) and r[3][2] == 2, r)
    r = await E("()=>{const o=ld.go(8);ld.spend(o);ld.to(o,'down');ld.far('spy',30);ld.far('rifle',37);T.run(60);return o.ld.m}"); ok('the enemy heron, or a soldier at 37 m, does not chase it off', r == 'down', r)
    r = await E("()=>{const G=T.G,o=ld.go(8);ld.spend(o);G.take(o);G.ldToggle();ld.to(o,'down');ld.far('rifle',24);T.run(120);const a=o.ld.m;G.take(null);T.run(3);return [a,o.ld.m]}"); ok('landed by the player it stays, enemies or not, until the player lets it go', r == ['down', 'go'], r)
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>{const G=T.G,o=ld.go(L,[k]);ld.spend(o);ld.to(o,'down');o.hp=o.max/2;const h=o.hp;G.damage(o,1e9);const e=ld.far('rpg',30);G.wing=false;G.shoot(e,30,1.3,o,true);for(let i=0;i<20;i++)G.shoot(e,30,1.3,o);T.run(180);return [o.dead||false,o.hp>=h,o.ld?.m]})''')
    ok('on the ground nothing hurts it', all(x[0] is False and x[1] for x in r), r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});o.hp=o.max=1e6;o.msl=0;G.take(o);G.ldToggle();T.run(600,()=>o.ld?.on);const e=T.foe('rpg',20,{sp:0,hp:1e9});T.run(40);const s=G.s.stat.s;ld.to(o,'roll');const left=G.shots.filter(q=>q.d===o).length;const h=o.hp;T.run(120);return [s>0||G.s.stat.s>0,left,h===o.hp||o.hp>h,G.s.stat.h<=G.s.stat.s]}''')
    ok('shot at on the way down it still lands; what was flying at it then goes past', r[1:] == [0, True, True], r)
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>{const G=T.G,o=ld.go(L,[k]);ld.spend(o);T.run(600,()=>o.ld?.on&&o.y<9);G.damage(o,1e9);const f=G.ldFree();T.run(2);const g=G.ldFree();T.run(600,()=>o.gone);return [o.dead,g,!!o.gone,o.ld]})''')
    ok('shot down on the way: it falls, and its place is free again', r == [[True, 0, True, None]] * 3, r)

    print(' What it cannot do down there')
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>{const G=T.G,o=ld.go(L,[k],{wing:false});ld.spend(o);const a=G.spotters().length;G.take(o);G.ldAsk(o);ld.to(o,'down');const e=ld.far('tank',29),e2=ld.far('tank',20);o.think=0;o.mcd=0;o.foe=e2;o.hot=9;G.s.charge.fill(3);const c=G.s.drones.length;T.run(300);const v=G.s.vis;
      return [a,G.spotters().length,G.seen(e),G.seen(e2),G.s.drones.length-c,G.bombs.length,!!G.spotted(29),G.pnLased(e2)]})''')
    ok('it sees only what the base sees, spots nothing for the guns, sends no drone, fires nothing, marks nothing', r == [[1, 0, False, True, 0, 0, False, False]] * 3, r)
    r = await E('''()=>{const f=down=>{const G=T.G,[h,o]=ld.go(25,['her','reaper'],{wing:false,x:40});T.arms();G.wing=false;const e=ld.far('tank',55);o.x=o.tx=50;h.x=h.tx=14;G.scout();G.scout();G.take(null);o.think=1e9;if(down){ld.spend(o);G.ldAsk(o);ld.to(o,'down');o.hp=0}T.run(5);let n=0;T.run(600,()=>{n=Math.max(n,G.guShells().length);return n});return n>0};return [f(false),f(true)]}''')
    ok('the guns in automatic fire where an aircraft looks, and not when it is on the ground', r == [True, False], r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});const d=G.launch(0);G.adopt(d);const a=[d.cmd,d.by===o];ld.spend(o);G.take(o);G.ldAsk(o);ld.to(o,'down');const p=d.b.getPosition().x;T.run(60);const e=ld.far('rifle',20,{hp:9});o.think=0;T.run(120);const w=[d.cmd,d.lock,d.gone||false,Math.abs(d.b.getPosition().x-p)<4];ld.to(o,'up');T.run(300);o.think=0;T.run(300,()=>e.dead);return [a,w,!!e.dead]}''')
    ok('alone: its drones wait at their place, and go on when it is up again', r == [[True, True], [True, None, False, True], True], r)
    r = await E('''()=>{const G=T.G,[h,o]=ld.go(21,['her','reaper'],{wing:false});const d=G.launch(0);d.b.setPosition(new planck.Vec2(o.x+9,9));h.x=h.tx=6;o.x=o.tx=20;G.adopt(d);const a=d.by===o;G.ldAsk(o);ld.to(o,'roll');T.run(2);const b=d.by===h;const d2=G.launch(1);d2.b.setPosition(new planck.Vec2(-5,9));G.adopt(d2);return [a,b,d2.by===h]}''')
    ok('two in the air: its drones go to the other one, and new ones too', r == [True] * 3, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});G.ldAsk(o);ld.spend(o);ld.to(o,'down');G.take(null);const d=G.launch(0);T.run(230);return [G.s.act===d,!d.cmd]}'''); ok('nobody in the air: a launched drone stays the player\'s', r == [True, True], r)

    print(' Two places')
    r = await E('''()=>[31,40].map(L=>{const G=T.G,a=ld.go(L,['her','reaper','tb2']);a.forEach(ld.spend);let most=0,same=0,seen=new Set(),air=1e9,on=0,over=0;T.run(3600,()=>{const g=a.filter(o=>G.ldDown(o)),w=a.filter(o=>o.ld?.m==='wait');most=Math.max(most,g.length);on=Math.max(on,a.filter(o=>o.ld?.m==='in'&&o.ld.on).length);
        if(g.length===2&&g[0].ld.slot===g[1].ld.slot)same++;if(g.length>1&&g.every(o=>o.ld.m==='down')&&Math.abs(g[0].x-g[1].x)<4)over++;w.forEach(o=>{seen.add(o);air=Math.min(air,o.y)});return a.every(o=>ld.full(o)&&!o.ld)});return [most,on,same,over,seen.size>0,air>9,a.every(ld.full)]})''')
    ok('two on the ground, one place each, one approach at a time; the third waits in the air and gets its turn', r == [[2, 1, 0, 0, True, True, True]] * 2, r)
    r = await E('''()=>{const G=T.G,[h,o,b]=ld.go(31,['her','reaper','tb2']);[h,o,b].forEach(ld.spend);T.run(1200,()=>[h,o,b].filter(q=>q.ld?.m==='down').length===2);const w=[h,o,b].find(q=>q.ld.m==='wait');G.take(w);w.ld=null;G.ldToggle();T.run(2);const t=ld.tip(),m=w.ld.m;const n=T.run(1800,()=>w.ld?.m==='down');return [t.includes('ناطر دورو'),m,n>0]}'''); ok('sent down by the player with both places taken: it says so and waits its turn', r == [True, 'wait', True], r)
    r = await E('''()=>{const G=T.G,[h,o,b]=ld.go(31,['her','reaper','tb2']);[h,o,b].forEach(ld.spend);T.run(1200,()=>[h,o,b].filter(q=>q.ld?.m==='down').length===2);const w=[h,o,b].find(q=>q.ld.m==='wait');T.G.ldUp(w);G.wing=false;T.run(60);return [w.ld,w.y>9]}'''); ok('called off while waiting it just flies on', r == [None, True], r)

    print(' By hand')
    import __main__ as M
    for sz in [(360, 640), (390, 780), (667, 375), (844, 390), (1000, 560)]:
        q = await page(*sz); F = q.evaluate; await F(PRE)
        for L in (1, 20, 21, 40):
            k = 'her' if L < 21 else 'reaper'
            await F("([L,k])=>{const o=ld.go(L,[k],{wing:false,x:40});ld.far();ld.hurt(o,.5);T.G.cards();T.G.tab(L>20?'planes':'air');T.G.hud();window.ldO=o}", [L, k])
            hid = await q.locator('#ldB').is_hidden(); await M.reach(q, '#her' if k == 'her' else '#pnreaper'); await q.click(f'#{"her" if k == "her" else "pnreaper"}'); await q.wait_for_function('!document.getElementById("ldB").hidden')
            r = await F('''()=>{const f=b=>{const r=b.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]},a=f(ldB),W=innerWidth,H=innerHeight,over=[...document.querySelectorAll('#hud button,#map,#hud .chip')].filter(b=>b!==ldB&&b.offsetWidth).filter(b=>{const q=f(b);return q[0]<a[2]&&q[2]>a[0]&&q[1]<a[3]&&q[3]>a[1]}).map(b=>b.id||b.className),q=T.G.scale;
              const g=H-q.band*q.s,p=ldB.querySelector('span');return {under:a[1]>=g,w:a[2]-a[0],h:a[3]-a[1],inside:a[0]>=0&&a[1]>=0&&a[2]<=W&&a[3]<=H,over,clear:(g-a[3])/q.s,text:p.textContent,fits:p.offsetWidth<=ldB.clientWidth,side:document.documentElement.scrollWidth<=W}}''')
            good = hid and r['w'] >= 40 and r['h'] >= 40 and r['inside'] and not r['over'] and (r['clear'] > 2.2 or r['under']) and r['fits'] and r['side'] and r['text'] == 'هبوط'
            await q.click('#ldB'); a = await F("ldO.ld?.m??'fly'"); await F("ld.to(ldO,'down')"); await M.reach(q, '#her' if k == 'her' else '#pnreaper'); await q.wait_for_timeout(230)
            t = await F('''()=>{const c=document.getElementById(ldO.pn?'pn'+ldO.pn:'her'),e=c.querySelector('em'),f=b=>b.getBoundingClientRect(),i=f(e),o=f(c);return [e.textContent,i.left>=o.left-1&&i.right<=o.right+1&&e.scrollWidth<=e.clientWidth+1&&i.height<26,ldB.textContent,T.G.s.act===ldO,Math.round(T.G.s.cam*s0(ldO))]}'''.replace('Math.round(T.G.s.cam*s0(ldO))', "(ldO.x-T.G.s.cam)/T.G.scale.viewW"))
            await F("()=>{T.run(200,()=>ldO.ld?.m!=='down')}"); t[4] = await F("(ldO.x-T.G.s.cam)/T.G.scale.viewW")
            await q.click('#ldB'); u = await F("()=>[T.G.s.act===ldO,ldO.ld?.m]")
            ok(f'{sz[0]}x{sz[1]} stage {L}: the button shows only while leading, at least 40 px, over nothing, one tap down and one tap up', good and a in ('wait', 'in') and t[0] == 'عم يتجهّز' and t[1] and t[2] == 'طلّعها' and t[3] and .05 < t[4] < .7 and u == [True, 'go'], [hid, r, a, t, u])
        await q.context.close()
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>['in','roll','down','go'].map(m=>{const G=T.G,f=how=>{const o=ld.go(L,[k],{wing:false});ld.spend(o);G.take(o);G.ldToggle();if(m==='in')T.run(600,()=>o.ld?.on&&o.y<7);else if(m==='go'){ld.to(o,'down');G.ldUp(o);T.run(10)}else ld.to(o,m);const p=[o.x,o.y];
        if(how==='card')k==='her'?G.scout():G.pnTake(k);else if(how==='tap'){G.view(20);ld.tap(24,9)}else if(how==='map')k==='her'?G.scout(50):G.pnTake(k,50);else{G.ldToggle()}
        const led=G.s.act===o;let j=0,y=o.y,x=o.x;const n=T.run(900,()=>{j=Math.max(j,Math.hypot(o.x-x,o.y-y));x=o.x;y=o.y;return !o.ld});const s=o.sel;T.run(800);return n>=0&&led&&s&&j<.4&&o.y>10&&(how==='tap'?Math.abs(o.x-24)<3:how==='map'?Math.abs(o.x-50)<4:o.x>5)};return ['card','tap','map','button'].map(f).every(Boolean)}))''')
    ok('its card, a tap on the field, the mini map and the button call it up: on the way down, rolling, in service, taking off', r == [[True] * 4] * 3, r)
    r = await E('''()=>['card','tap'].map(how=>{const G=T.G,o=ld.go(8);ld.spend(o);ld.to(o,'down');G.scout();return [G.s.act===o,G.s.follow===o,o.ld.m]})'''); ok('its card takes one that landed by itself, with the camera', r == [[True, True, 'go']] * 2, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});ld.spend(o);G.take(o);G.ldToggle();ld.to(o,'down');const e=ld.far('rifle',22,{hp:9});G.s.charge.fill(3);T.run(5);G.view(18);const n=G.s.drones.length;ld.tap(22,1);return [o.ld.m,o.tx,!!e.focus,G.s.drones.length-n]}''')
    ok('a tap on an enemy while it is down: it goes there and that one comes first, but no drone is sent from the ground', r[0] == 'go' and abs(r[1] - 22) < .5 and r[2] and r[3] == 0, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});ld.spend(o);const d=G.launch(0);G.take(o);G.ldToggle();ld.to(o,'down');d.cmd=false;const p=d.b.getPosition();G.view(p.x);ld.tap(p.x,p.y);return [G.s.act===d,o.ld.m]}'''); ok('a tap on one of our drones takes the drone and leaves the aircraft in service', r == [True, 'down'], r)
    await E("()=>{const o=ld.go(8,['her'],{wing:false});ld.spend(o);T.G.take(o);T.G.ldToggle();ld.to(o,'down');ld.far();window.ldO=o}"); await pg.mouse.move(700, 200); await pg.mouse.down(); await pg.wait_for_timeout(450); await pg.mouse.up(); r = await E('[ldO.ld?.m,T.G.s.act===ldO]')
    ok('holding a finger on the field calls it up too', r[0] in ('go', 'up') and r[1], r)
    await E("()=>{const o=ld.go(8,['her'],{wing:false});ld.spend(o);T.G.take(o);ld.far();window.ldO=o}"); await pg.keyboard.press('l'); a = await E('ldO.ld?.m'); await pg.keyboard.press('l'); b = await E("ldO.ld?.m??'fly'"); ok('key L does the same', a in ('wait', 'in') and b in ('fly', 'up'), [a, b])
    await E("()=>{const o=ld.go(8,['her'],{wing:false});ld.spend(o);T.G.take(o);T.G.ldToggle();ld.to(o,'down');window.ldO=o}"); await pg.keyboard.down('ArrowRight'); await E('T.run(20)'); r = await E("[ldO.ld?.m,ldO.tx>-9]"); await pg.keyboard.up('ArrowRight'); ok('so do the arrow keys', r == ['go', True], r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false,x:60});ld.hurt(o,.9);o.msl=4;G.take(o);G.ldToggle();ld.to(o,'down');const n=ld.to(o,'up');T.run(900);return [n>0,Math.abs(o.x-60)<4,G.s.act===o]}'''); ok('full again: it takes off by itself and goes back to where the player had it', r == [True] * 3, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false});G.take(o);G.ldToggle();const n=ld.to(o,'go');return n>0}'''); ok('a full one sent down touches down and leaves again', r)
    r = await E("()=>{const G=T.G;G.start(8);G.take(null);const a=G.ldToggle();const o=ld.go(8,['her'],{wing:false});G.take(o);const d=G.launch(0);const b=G.ldToggle();G.hud();return [a,b,document.getElementById('ldB').hidden]}"); ok('no aircraft in hand: the button is not there and does nothing', r == [False, False, True], r)

    print(' What the player sees')
    r = await E('''()=>[['her',8],['reaper',21],['tb2',31]].map(([k,L])=>{const o=ld.go(L,[k]);ld.spend(o);const s=[];let mono=1,p=-1,mx=0;T.run(1800,()=>{const [t,w]=ld.card(o);if(s[s.length-1]!==t)s.push(t);if(o.ld?.m==='down'){if(w<p-.01)mono=0;p=w;mx=Math.max(mx,w)}return s.length>2&&!o.ld});return [s.filter(t=>['نازل','عم يتجهّز','طالع'].includes(t)),mono,mx>95]})''')
    ok('the card says «نازل», then «عم يتجهّز» with a bar that only grows, then «طالع»', r == [[['نازل', 'عم يتجهّز', 'طالع'], 1, True]] * 3, r)
    r = await E('''()=>[1,2,3].map(L=>{const G=T.G,o=ld.go(L);G.ldTold=false;ld.hurt(o);const T1='الهيرون بينزل عالقاعدة بين الموجات ليتصلّح ويتسلّح';const n=T.run(300,()=>ld.tip()===T1)>=0;ld.go(L);const q=G.s.her;G.ldTold=G.ldTold;const told=G.ldTold;return [n,told]})''')
    ok('the tip comes with the first landing in stage 1 or 2, not later', [x[0] for x in r] == [True, True, False], r)
    r = await E('''()=>{const G=T.G,o=ld.go(1);G.ldTold=false;ld.hurt(o);T.run(500);G.start(1);G.s.queue.length=0;G.hints=[];const h=ld.air('her',14);ld.hurt(h);let n=0;T.run(600,()=>{n+=ld.tip().startsWith('الهيرون بينزل')?1:0});return n}'''); ok('and only once', r == 0, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8);G.view(9);T.run(700);const c0=G.s.cam;ld.hurt(o);ld.to(o,'down');T.run(120);const c1=G.s.cam;ld.to(o,'up');T.run(400);const c2=G.s.cam;return [c0,c1,c2]}'''); ok('nobody in sight and the view at the base: the camera looks at the landing and comes back', r[0] >= -1.05 and r[1] < -10 and r[2] >= -1.05, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8);ld.hurt(o);const d=G.launch(1);d.tx=40;d.ty=9;let c=0;T.run(500,()=>{d.rest=0;c=Math.min(c,G.s.cam);return 0});const m=o.ld.m;const p=ld.go(8);G.view(60);T.run(620);ld.hurt(p);const x=G.s.cam;ld.to(p,'down');return [c>=-1.01,m,Math.abs(G.s.cam-x)<.5]}'''); ok('it does not go there while the player flies a drone or looks at the front', r[0] and r[1] in ('down', 'roll') and r[2], r)
    r = await E("()=>{const G=T.G,o=ld.go(21);T.arms();G.view(9);T.run(700);G.guArm(0);ld.hurt(o);ld.to(o,'down');T.run(60);return G.s.cam}"); ok('nor while a gun waits for its target', r >= -1.05, r)
    await E("()=>{ld.go(8,[],{wing:false});T.G.view(22)}"); await pg.wait_for_timeout(80)
    await pg.mouse.move(200, 200); await pg.mouse.down(); await pg.mouse.move(500, 200, steps=5); await pg.mouse.move(990, 200, steps=8); a = await E('T.G.s.cam'); await pg.mouse.up(); await pg.wait_for_timeout(500); b = await E('T.G.s.cam'); ok('the player can push the view over to the strip, and it stays a moment', a < -15 and abs(a - b) < 1, [a, b])
    r = await E('''()=>{const G=T.G,P=CanvasRenderingContext2D.prototype,o=P.lineTo;const out=[];for(const L of [1,8,21,31,40]){ld.go(L,[],{wing:false});G.view(-10);let x0=0,x1=-99;const f=P.fillRect;P.lineTo=function(x,y){if(x<-4.4&&x>-30&&y>=-.2&&y<=.7&&this===document.getElementById('cv').getContext('2d')){x0=Math.min(x0,x);x1=Math.max(x1,x)}return o.call(this,x,y)};try{G.draw()}finally{P.lineTo=o}out.push([x0,x1])}return out}''')
    ok('the strip is drawn on every stage, left of the bunker (which starts at -4)', all(x[0] < -20 and x[1] <= -4 for x in r), r)
    r = await E('''()=>{const G=T.G,[h,o]=ld.go(21,['her','reaper']);[h,o].forEach(ld.spend);T.run(1500,()=>[h,o].every(q=>q.ld?.m==='down'));const m=document.getElementById('map').getContext('2d'),f=m.lineTo;let n=0;m.lineTo=function(x,y){if(x>5&&x<40&&y>10&&y<26)n++;return f.call(m,x,y)};G.hud();const a=n;delete m.lineTo;return a}'''); ok('both are on the mini map, over the base', r >= 4, r)
    r = await E('''()=>{const G=T.G,o=ld.go(8);ld.spend(o);ld.to(o,'down');const s=__game.scale;T.run(180);const t0=o.t;T.run(60);const slow=o.t-t0;ld.to(o,'up');const t1=o.t;T.run(60);return [slow,o.t-t1]}'''); ok('the propeller stands still in service and turns again at take-off', r[0] < .05 and r[1] > .95, r)

    print(' It holds nothing up')
    r = await E('''()=>['wait','in','roll','down','go','up'].map(m=>{const G=T.G,o=ld.go(8);ld.spend(o);if(m==='wait'){G.ldAsk(o);o.ld.m='wait'}else ld.to(o,m);const w=()=>{G.s.queue.length=0;G.s.ens.length=0;let n=0;while(G.s.state==='play'&&n<600){G.tick(1/60);n++}return [G.s.state,n<130]};const a=w();for(let i=0;i<60;i++)G.tick(1/60);G.draw();
      const p=ld.go(8);ld.spend(p);if(m!=='wait')ld.to(p,m);G.start(8);const b=[G.s.her,G.ldFree()];const q=ld.go(8);ld.spend(q);if(m!=='wait')ld.to(q,m);G.base=.1;ld.far('rifle',12,{cd:0,stop:17});let k=0;while(G.s.state==='play'&&k++<900)G.tick(1/60);G.draw();return [...a,...b,G.s.state]})''')
    ok('win, loss and restart at any moment of a landing', r == [['won', True, None, 0, 'lost']] * 6, r)
    await E("()=>{const o=ld.go(21,['reaper']);ld.spend(o);ld.to(o,'down');window.ldO=o}"); await pg.keyboard.press('p'); h = await E('ldO.hp'); await pg.wait_for_timeout(300); s = await E('ldO.hp'); await pg.keyboard.press('p'); await pg.wait_for_timeout(300); z = await E('ldO.hp'); ok('a pause stops the service, and it goes on after', h == s and z > s, [h, s, z])
    r = await E('''()=>{const G=T.G;return [1,8,21,31,40].map(L=>{G.auto=G.wing=true;G.diff=1;G.start(L);let bad=0,down=0,n=0;const f=G.flyers;while(G.s.state==='play'&&n<60*150){G.tick(1/60);n++;for(const o of f()){if(![o.x,o.y,o.vx,o.vy,o.hp].every(isFinite)||o.hp>o.max+1e-9||ld.am(o)>G.ldMs(o)||o.x<-60)bad++;if(o.ld?.m==='down')down++}if(n%300===0)G.draw()}return [L,bad,down/60|0,G.s.state]})}''')
    ok('real stages left alone: numbers stay sane', all(x[1] == 0 for x in r), r)
    r = await E('''()=>{const G=T.G,o=ld.go(8,['her'],{wing:false,x:10});o.msl=0;const n=T.run(700,()=>o.msl===1);return [n/60,!!o.ld]}'''); ok('hovering over the base still reloads one every 10 s, as before', 9.8 < r[0] < 10.2 and not r[1], r)

    r = await E('''()=>{const G=T.G;T.field(12,1,true);T.bare();G.scout(40);T.run(200);const cv=document.getElementById('cv'),ev=t=>cv.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:800,clientY:200}));ev('pointerdown');G.ptr.moved=20;T.run(20);const a=G.ptr.mode;G.hud();document.getElementById('ldB').click();T.run(5);const b=G.ldOn(G.s.her);ev('pointerup');T.run(5);return [a,b,G.ldOn(G.s.her)]}''')
    ok('the landing button works while another finger still steers', r == ['fly', True, True], r)
