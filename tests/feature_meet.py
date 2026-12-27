"""Where the features meet: fleet, arranging, arms and the enemy base on a phone, found by playing with real touches."""
HELP = '''()=>{const G=T.G;
 window.mtXY=(x,y)=>{const q=G.scale;return [(x-G.s.cam)*q.s,innerHeight-(q.band+y)*q.s]};
 // a stage without aircraft, as a new player has it up to stage 10
 window.mtBare=L=>{G.maxL=40;T.field(L);T.bare();T.fleet();T.run(1);return G};
 window.mtOff=()=>{for(const k in G.guns)delete G.guns[k]}}'''

async def test(pg, page, E, ok):
    q = await page(390, 743, has_touch=True, is_mobile=True); F = q.evaluate; await F(HELP)
    print(' Only drones in the hand')
    r = await F('''()=>{const G=mtBare(1);mtOff();const a=T.foe('rifle',24,{cd:1e9,sp:0,stop:24}),b=T.foe('rifle',26,{cd:1e9,sp:0,stop:26});for(let i=0;i<200;i++)G.tick(1/60);
      G.smSend({e:a});for(let i=0;i<20;i++)G.tick(1/60);G.hurt(a,1e9,a.x,1);for(let i=0;i<420;i++){b.cd=1e9;G.tick(1/60)}const p=mtXY(b.x,1),d=G.s.act,n=G.s.drones.length,f=G.s.follow===d;G.tap(...p);return [!!d&&!d.scout,f,p[0]>20&&p[0]<innerWidth-20,G.s.drones.length===n,d.lock?.e===b]}''')
    ok('its target died and no aircraft takes it: the drone waits in hand, the view stays with the enemy, and the next tap sends that same drone', r == [True, False, True, True, True], r)
    r = await F('''()=>{const G=mtBare(1);mtOff();const a=T.foe('rifle',24,{cd:1e9,sp:0,stop:24});for(let i=0;i<60;i++)G.tick(1/60);G.smSend({e:a});for(let i=0;i<20;i++)G.tick(1/60);G.hurt(a,1e9,a.x,1);for(let i=0;i<60;i++)G.tick(1/60);const d=G.s.act;
      const t=T.foe('tank',24,{cd:1e9,sp:0,stop:24});for(let i=0;i<500;i++){t.cd=1e9;G.tick(1/60)}const x=mtXY(t.x,1)[0];return [!!d&&d===G.s.act,G.s.follow===d,x>30&&x<innerWidth-30]}''')
    ok('nobody was left when it lost its target: a tank that comes to the base later is still shown', r == [True, False, True], r)

    print(' An empty gun')
    r = await F('''()=>{const G=T.G;G.maxL=40;T.field(12);T.bare();T.arms('mortar');mtOff();const e=T.foe('rifle',23,{cd:1e9,sp:0,stop:23,hp:1e6});T.run(30);G.view(23);const i=G.guList.findIndex(q=>q.t.k==='mortar');G.guArm(i);G.guList[i].n=.4;const p=mtXY(23,1);G.tap(...p);const a=[G.guArmed,G.guShells().length,G.s.drones.length];
      G.guArm(i);G.tap(...mtXY(31,8));const b=[G.guArmed,G.guShells().length];G.guArmed>=0||G.guArm(i);G.guList[i].n=2;G.tap(...mtXY(23,1));return [a,b,G.guArmed===i,G.guShells().length]}''')
    ok('a tap on an enemy with an empty gun in hand puts the gun down and sends a drone; a loaded one fires and stays in hand', r == [[-1, 0, 1], [0, 0], True, 1], r)

    print(' From the shop straight to arranging')
    await F("()=>{const G=mtBare(12);G.bd.now.wall=0;G.bdApply();G.bd.now.m=900;T.run(60);G.hud()}"); await q.tap('#phG'); await q.wait_for_timeout(340); await q.tap('[data-part=base]'); await q.tap('[data-buy=wall]'); await q.tap('[data-buy=mortar]'); a = await F('[Object.keys(T.G.bd.fx).length,T.G.pops.length]'); await q.tap('.plrow'); await q.wait_for_timeout(100)
    r = await F("[T.G.plOpen,T.G.phOpen,Object.keys(T.G.bd.fx).length,T.G.pops.length,T.G.parts.filter(p=>p.k==='dust').length,T.G.plHas().map(p=>p.k).filter(k=>/wall|mortar/.test(k)).length]"); await q.tap('#plDone'); r.append(await F('T.G.s.state'))
    ok('bought and arranged at once: it stands there whole, without frozen dust and texts', a[0] == 2 and r == [True, False, 0, 0, 0, 2, 'play'], [a, r])

    print(' The enemy base falls while something else goes on')
    r = await F('''()=>{const G=T.G,out=[];for(const w of ['land','buy','place','lost']){G.maxL=40;G.auto=G.wing=true;G.diff=1;G.bdLend=false;G.start(33);G.bdLend=true;T.bare();G.s.ens.splice(0,1e3,...G.ebParts);T.fleet('her','tb2');G.bd.now.m=2000;G.s.queue.push({k:'rifle',t:1e9});for(let i=0;i<300;i++)G.tick(1/60);
        const h=G.s.her;if(w==='land'){h.hp=h.max*.2;for(let i=0;i<200;i++)G.tick(1/60)}if(w==='lost'){h.hp=0;G.damage(h,1)}const was=[!!h.ld,h.dead];for(const e of [...G.ebLive])G.hurt(e,1e12,e.x,1);for(let i=0;i<10;i++)G.tick(1/60);
        const m=G.bd.now.m;let open=null;if(w==='buy'||w==='lost'){G.flShow(w==='buy'?1:0);open=[G.phOpen,G.s.state];for(let i=0;i<300;i++)G.tick(1/60);open.push(G.s.state);if(w==='lost')G.flTrade(0,'her');G.phShut()}if(w==='place'){G.plEnter();open=[G.plOpen,G.s.state];for(let i=0;i<300;i++)G.tick(1/60);G.plShut()}
        let n=0;while(G.s.state==='play'&&n++<600)G.tick(1/60);out.push([w,...was,open,G.s.state,G.fleet.map(e=>e&&e.k),G.phOpen||G.plOpen])}return out}''')
    ok('while an aircraft lands, with the page of aircraft or of the base open, or just after a loss: the stage is won and the fleet is what was left', [x[4] for x in r] == ['won'] * 4 and [x[5] for x in r] == [['her', 'tb2']] * 3 + [[None, 'tb2']] and r[0][1] and r[3][2] and not any(x[6] for x in r) and r[1][3][2] == 'pause', r)

    print(' A ruined house')
    r = await F('''()=>{const G=T.G;G.maxL=40;T.field(12);const h=G.s.houses.find(h=>h.floors>1),up=()=>h.back.filter(b=>b.r>3).length,a=up();G.blast(h.x+4,14,.5,20);const b=up();for(const k in h.g)if(h.g[k].r>3){G.kill(h.g[k]);delete h.g[k]};G.blast(h.x+1,.6,1.2,200);T.run(5);return [a>0,b===a,up(),h.back.some(b=>b.r<4)]}''')
    ok('no back wall hangs in the air where the floor round it is gone; a whole house keeps its own', r == [True, True, 0, True], r)

    print(' The end of a stage under a tapping finger')
    out = []
    for end in ('lost', 'won'):
        await F('''end=>{const G=mtBare(2);if(end==='lost'){G.base=.01;T.foe('tank',12,{cd:0});for(let i=0;i<600&&G.s.state==='play';i++)G.tick(1/60)}else{G.s.ens.length=G.s.queue.length=0;for(let i=0;i<400&&G.s.state==='play';i++)G.tick(1/60)}window.mtL=[G.s.level,JSON.stringify(G.own)];
          const v=[...document.querySelectorAll('#dlg button')].find(b=>b.offsetWidth&&b.id!=='dstg').getBoundingClientRect();window.mtP=[v.left+v.width/2,v.top+v.height/2];window.mtT=performance.now()}''', end)
        p = await F('mtP'); await q.touchscreen.tap(*p); a = await F('[T.G.s.state,performance.now()-mtT<400]'); await q.wait_for_timeout(450); await q.touchscreen.tap(*p); out.append([a, await F('T.G.s.state')])
    ok('a tap in the first 0.4 s after the dialog came up does nothing, a later one does', all(o == [[end, True], 'play'] for o, end in zip(out, ('lost', 'won'))), out)
    await q.context.close()
