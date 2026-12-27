/* The players, run in the page by tests/test_game.py and in node by tests/sim.js.
   ([stage, difficulty, who, longest game in s, keep]) => result. keep = play on with the save as it is (a campaign); otherwise the stage is
   played alone, with what a jump ahead lends. Each player takes one decision at a time, like a person with one finger:
     off       touches nothing: only the guard of the base plays
     careless  every 3 s sends any drone that is ready at the closest enemy (with no aircraft: taps it with «ذكي»); twice a minute buys the cheapest thing on offer; leads nothing
     lead      every 1.5 s steers one aircraft over the front, or without one taps the closest enemy; now and then buys the cheapest thing on offer
     good      every 1.3 s does the most useful thing: repairs, lands a hurt or empty aircraft, takes the one that is needed,
               steers, taps the worst enemy, points the guns, spends gold with a plan
     drones    owns only drones: the same taps as good, no aircraft ever, no guns, no shopping
     rush      good, but goes for the enemy base from the first second and leaves its own to the guard
   All but drones buy a new aircraft for an empty place before anything else. Once nobody is left but the enemy base (ebase.js), careless, lead, good and drones all go for it: closest part first, the gun before the rest. */
([L, D, who, cap, keep]) => {
  const G = __game, EVERY = {off: 0, careless: 180, lead: 90, good: 80, drones: 80, rush: 80}[who]; G.wing = G.auto = who !== 'drones'; G.even = false; G.diff = D;
  if (!keep) { G.HOOK.leave.forEach(f => f()); G.maxL = 1; G.bdLentL = 0;   // a new loan: without this a repeated stage goes on with what was bought in the game before
    G.own = Object.fromEntries(Object.keys(G.own).map(k => [k, 0])); Object.assign(G.bd.own, G.bdZero()); Object.assign(G.sh.own, G.shZero()); }
  G.start(L); const W = G.WORLD, kinds = {}; const took = []; let n = 0, last = 0, mx = 0, bad = 0, turn = 0, seek = 0, spent = 0, planes = 0, lost = 0;

  /* ---------- what a player sees ---------- */
  const S = () => G.s, ammo = o => (o.msl ?? o.ms) + (o.hv || 0), fresh = o => !o.dead && !G.ldOn(o), held = () => { const a = S().act; return a && a.scout && !a.dead ? a : null; };
  const seen = () => S().ens.filter(e => G.seen(e)), ground = () => seen().filter(e => !e.air && (!e.eb || G.ebLast));   // the parts of the enemy base count as targets once the squads are gone
  const ready = k => G.flHas(k) && (k === 'her' ? S().her ? fresh(S().her) : S().herT >= 1 : !!G.pnF[k] && (G.pnF[k].o ? fresh(G.pnF[k].o) : G.pnF[k].T >= 1)), AIR = ['reaper', 'reaper2', 'her', 'her2', 'tb2', 'tb22'];
  const grab = k => { k === 'her' ? G.scout() : G.pnTake(k); return held(); };
  /* ---------- spending ---------- */
  const PLAN = {shop: 6, gun: 5, wall: 4, mortar: 4, rocket: 4, jam: 3, cannon: 4, laser: 3, long: 5, dome: 4, d0: 5, d1: 5, d2: 2, d3: 2, d4: 4, d5: 3, d6: 4, d7: 3, her: 4, reaper: 5, tb2: 3};
  const offers = () => Object.keys(PLAN).map(k => { const base = k in G.BDI, q = base ? G.bdHas(k) && G.bdItem(k) : G.shItem(k); return q && q.price > 0 && q.act !== 'full' && q.act !== 'fine' && G.bd.now.m >= q.price ? {k, base, p: q.price, v: PLAN[k] / q.price} : null; }).filter(Boolean);
  const buy = f => { const q = offers().sort(f)[0]; if (!q || !(q.base ? G.bdBuy(q.k) : G.shBuy(q.k))) return false; spent += q.p; return true; };

  /* an empty place in the fleet comes before every upgrade: the best aircraft there is as soon as the gold is there; with none left in the air, whatever can be paid right now */
  const hole = () => [0, 1].find(i => (i < 1 || L >= G.FL.two) && !G.fleet[i]), refill = () => {
    const i = hole(); if (i === undefined) return false; const l = [...G.SHA].filter(k => !G.flDeal(i, k).lv).sort((a, b) => G.FL.price[b] - G.FL.price[a]), k = G.flIds().length ? l[0] : l.find(k => !G.flDeal(i, k).lack);
    if (!k || G.flDeal(i, k).lack || !G.flTrade(i, k)) return false; spent += G.FL.price[k]; planes++; return true;
  };

  /* ---------- the decisions ---------- */
  const careless = () => {
    turn++; if (turn % 10 === 0 && (refill() || buy((a, b) => a.p - b.p))) return;
    const e = seen().filter(x => !S().drones.some(d => d.lock && d.lock.e === x)).sort((a, b) => a.x - b.x)[0]; if (!e) return;
    if (!G.flIds().length) { G.smSend({e}); return; }           // nobody else sends drones: the card «ذكي», which is in hand from the start and which the first tip teaches
    const o = G.DR.map((d, i) => i).filter(i => S().charge[i] >= 1 && L >= G.DR[i].lv); if (o.length) G.launch(o[Math.random() * o.length | 0], {e});
  };
  const lead = () => {
    turn++; if (hole() !== undefined ? refill() : turn % 12 === 0 && buy((a, b) => a.p - b.p)) return;
    let o = held(); if (!o) { for (const k of AIR) if (ready(k)) { grab(k); return; }
      const e = seen().sort((a, b) => a.x - b.x).find(e => !G.smEnough(e)); if (e) G.smSend({e}); return; }   // no aircraft: one tap after the other on the closest enemy, «ذكي» picks the drone
    const v = ground(); o.tx = Math.max(6, Math.min(W - 8, v.length ? Math.min(...v.map(e => e.x)) + 4 : o.x + 12));
  };
  const worth = e => e.eb ? (G.ebLast ? 8 : 0) + (e.kind === 'ebgun' ? 4 : 0) + (1 - e.x / W) * 40 : (e.arty ? 90 : e.kind === 'aa' ? 95 : e.kind === 'boss' ? 60 : e.veh ? 50 : e.air ? 30 : e.kind === 'rpg' ? 25 : 10) + (1 - e.x / W) * 40 + (e.x < 32 ? 60 : 0);
  const tapWorst = () => {
    const {s, band, viewW} = G.scale, cam = S().cam, o = held(), v = [...seen().filter(e => !e.eb), ...G.ebLive.filter(e => who === 'rush' || G.ebLast || S().queue.length < 1 || o && o.x > W - 32)].filter(e => (o ? e.x > cam && e.x < cam + viewW : true) && G.coming(e) < e.hp).sort((a, b) => worth(b) - worth(a)).slice(0, 4);
    for (const e of v) {
      const i = G.suits(e).find(i => S().charge[i] >= 1 && L >= G.DR[i].lv), own = o && o.pn && e.veh && ammo(o) > 0; if (i === undefined && !own) continue;
      if (o) G.tap((e.x - cam) * s, innerHeight - (band + (e.veh ? e.h / 2 : e.y + 1)) * s); else G.launch(i, {e}); return true;
    }
    return false;
  };
  const storm = () => {                                          // drones at the enemy base, one after the other, with whatever suits it
    const v = [...G.ebLive].sort((a, b) => (b.kind === 'ebgun') - (a.kind === 'ebgun') || a.x - b.x)[0]; if (!v) return false; const i = G.suits(v).find(i => S().charge[i] >= 1 && L >= G.DR[i].lv); if (i === undefined) return false; G.launch(i, {e: v}); return true;
  };
  const drones = () => { if (!tapWorst() && G.ebLast) storm(); };
  const rush = () => { const o = held(); if (o && !G.ldOn(o)) { if (o.tx < W - 24) { o.tx = W - 16; return; } } else { const k = ['reaper', 'her', 'tb2'].find(ready); if (k) { grab(k); return; } } storm(); };
  const shell = () => {                                          // a loaded gun on enemy artillery, a tank or a crowd: its card, then the target
    if (!G.guList) return false;
    for (const i of G.guList.map((q, i) => i).reverse()) {
      const q = G.guList[i]; if (q.n < 1) continue;
      const v = ground().filter(e => G.arEye(q.t, e.x) && e.x > q.t.min + 6 && e.x < G.guMax(q.t) && G.coming(e) < e.hp && e.st !== 'hide').map(e => [e, !q.t.salvo && (e.arty || e.kind === 'boss') ? 9 : !q.t.salvo && e.veh && e.kind !== 'jeep' ? 6 : ground().filter(p => !p.veh && Math.abs(p.x - e.x) < (q.t.wide || q.t.rad * .7)).length]).sort((a, b) => b[1] - a[1])[0];
      if (v && v[1] >= 4 && G.guFire(i, v[0].x, .3, v[0]) === 'fire') return true;
    }
    return false;
  };
  const good = () => {
    turn++; const o = held(), v = ground().filter(e => !e.arty), near = v.length ? Math.min(...v.map(e => e.x)) : W, guns = ground().filter(e => e.arty), aa = ground().filter(e => e.kind === 'aa');
    if (S().base < 60 && G.bdHas('fix') && G.bdCan('fix')) { G.bdBuy('fix'); return; }
    if (G.foHint > 0) seek = 12; else if (guns.length || !S().ens.some(e => e.arty)) seek = 0;
    if (refill()) return;
    if (o && !G.ldOn(o) && (o.hp < o.max * .4 || o.pn && !ammo(o) && near > 34)) { G.ldToggle(); return; }      // down to the strip; another one takes over
    if (!o || G.ldOn(o)) {
      const list = AIR.filter(ready); if (list.length) { grab(list[0]); return; }
    } else {
      let x = near < W ? near - 2 : o.x + 12;                    // over the first of them: the rest are in view, those behind it stay out of reach
      if (near > 40 && guns.length) x = guns.sort((a, b) => a.x - b.x)[0].x - 8; else if (near > 40 && seek > 0) { x = Math.min(W - 26, o.x + 14); seek--; }
      const fear = aa.filter(e => e.x > o.x - 8).sort((a, b) => a.x - b.x)[0]; if (fear && near > 26) x = Math.min(x, fear.x - 23);   // anti-air reaches 26 m
      x = Math.max(8, Math.min(W - 8, x)); if (Math.abs(o.tx - x) > 6 && turn % 2) { o.tx = x; return; }
    }
    if (turn % 8 === 0 && hole() === undefined && buy((a, b) => b.v - a.v)) return;
    if (turn % 3 === 0 && shell()) return;
    if (!tapWorst() && hole() === undefined) buy((a, b) => b.v - a.v);
  };
  const act = {careless, lead, good, drones, rush}[who];

  while (G.s.state === 'play' && n < 60 * (cap || 600)) {
    if (EVERY && n % EVERY === EVERY >> 1) act();
    if (n % 60 === 0) { const q = S(); for (const e of q.ens) { kinds[e.kind] = 1; if (!isFinite(e.x + e.y + e.hp)) bad++; } for (const d of q.drones) { const p = d.b.getPosition(); if (!isFinite(p.x + p.y)) bad++; } for (const c of q.cells) { const p = c.b.getPosition(); if (!isFinite(p.x + p.y)) bad++; } if (!isFinite(q.base + q.score + G.bd.now.m)) bad++; }
    if (G.ebLast && !last) last = n / 60 | 0;
    if (n % 240 === 0) G.draw();
    const f0 = G.flIds().length, a = performance.now(); G.tick(1 / 60); took.push(performance.now() - a); n++; if (S().state === 'play') lost += Math.max(0, f0 - G.flIds().length);
  }
  const q = S(); took.sort((a, b) => a - b); mx = took[n - 1] || 0; const slow = took[Math.floor(n * .999)] || 0;   // slow = 99.9% of the ticks were faster: one hiccup of the machine does not count
  return {L, D, who, state: q.state, secs: n / 60 | 0, last, eb: Math.round(G.ebHp * 100), base: Math.round(q.base), s: q.stat.s, h: q.stat.h, k: q.stat.k, mx: Math.round(mx), slow: Math.round(slow * 10) / 10, bad, lost, planes, gold: Math.round(G.bd.now.m), spent, left: q.ens.map(e => e.kind + Math.round(e.x)).slice(0, 6).join(), q: q.queue.length, kinds: Object.keys(kinds)};
}
