'use strict';
/* ---------- guided missiles, holes in houses, and the falcon's straight rockets ----------
   Every entry of `bombs` with m = 1 is moved here (msStep). free = 1: a falcon rocket, never steered. The rest are guided:
   they turn at most w rad/s, lead a moving target, climb over houses in the way, and reach a soldier in a house by an open
   door or window, or by punching one clean hole through the roof (and one floor). A hole still carries load (settle in game.js). */
const MS = {                                                     // w = turn rate, v = top speed, wall = share of the blast that walls feel from inside
  std: {w: 5.2, v: 27, wall: .12}, big: {w: 4, v: 23, wall: .9}, sam: {w: 5.2, v: 27, wall: 1},
  acc: 45, brk: 60, slow: 8, life: 7, near: 5};                  // near: when its target dies, it may take another within this many metres
const FR = {v: 30, g: 3, y: 12.6, life: 4, gap: .28, fan: .022, jit: .015};   // falcon rockets: speed, drop, firing height, spacing, fan and jitter of the three
const msWrap = a => Math.atan2(Math.sin(a), Math.cos(a)), msMid = e => e.y + (e.veh ? e.h * .6 : 1), msOk = h => (h.left ?? 1) > .3;
const msCx = h => h.x + 3.5 * S, msFloor = e => e.y >= 4 * S - .1 ? 1 : 0;
const msIn = e => e && !e.veh && !e.air ? houses.find(h => msOk(h) && inHouse(h, e.x, e.y + 1)) || null : null;   // the standing house this soldier is in
const msRoofY = (h, x) => h.top * S + 2.1 * Math.max(0, 1 - Math.abs(x - msCx(h)) / 4.4);
const msCol = (h, x) => cl(Math.floor((x - h.x) / S), 0, 6);
const msV = e => e.dead ? 0 : e.air ? e.vx || 0 : e.msV || 0;
plug('step', dt => { for (const e of ens) { const v = e.msX === undefined ? 0 : (e.x - e.msX) / dt; if (Math.abs(v) < 16) e.msV = lerp(e.msV ?? v, v, .3); e.msX = e.x; } });

/* ---------- the roof: each half is one body made of four strips, one per column of blocks, so that one strip can go ---------- */
const MSU = [0, .5 * S, 1.5 * S, 2.5 * S, 4.4], msCut = .12;      // strip edges, from the ridge out; msCut = how much a hole eats from its neighbours
function msStrip(o, q) {
  const y = u => 2.1 * (1 - u / 4.4), k = o.k, p = [V(k * q.a, 0), V(k * q.b, 0)]; if (q.b < 4.39) p.push(V(k * q.b, y(q.b))); p.push(V(k * q.a, y(q.a)));
  if (q.fx) o.b.destroyFixture(q.fx); q.fx = o.b.createFixture({shape: new pl.Polygon(p), density: .7, friction: .8, filterCategoryBits: CELL});
}
function msRoof(o) { o.st = MSU.slice(1).map((b, i) => ({a: MSU[i], b, c: 3 + o.k * i})); o.st.forEach(q => msStrip(o, q)); }
function msChips(h, x, y, up) {
  for (let i = 0; i < 4; i++) { const z = rr(.14, .3); debris(x + rr(-.4, .4), y, z, z * .7, i % 2 ? h.col : up ? '#c4492f' : '#b48f74', rr(-2.5, 2.5), i % 2 ? rr(1, 4) : rr(-3, 0)); }
  for (let i = 0; i < 7; i++) P('dust', x + rr(-.4, .4), y + rr(-.4, .4), rr(-1.6, 1.6), rr(.2, 2.2), rr(.5, 1.1), rr(.25, .5));
  for (let i = 0; i < 5; i++) P('spark', x, y, rr(-5, 5), rr(1, 7), rr(.2, .45), .05);
  hiss(.16, 700, .45); tone(150, 60, .12, .35);
}
function msHoleRoof(h, c, x, y) {
  for (const o of cells) if (o.type === 'roof' && o.h === h && o.fixed) {
    const i = o.st.findIndex(q => q.c === c); if (i < 0) continue; const q = o.st[i]; o.b.destroyFixture(q.fx); o.st.splice(i, 1); (o.gap = o.gap || []).push(q);
    for (const n of o.st) if (Math.abs(n.c - c) === 1) { if (n.a >= q.b) n.a += msCut; else n.b -= msCut; msStrip(o, n); }
  }
  (h.rh = h.rh || []).push({c, v: R()}); msChips(h, x, y, true);
}
function msHoleSlab(o, x, y) {
  const {h, c, r} = o; delete h.g[c + ',' + r]; kill(o); (h.hole = h.hole || {})[c + ',' + r] = {c, r, type: 'hole', v: R()};
  for (const d of [-1, 1]) { const n = h.g[c + d + ',' + r]; if (!n || n.type !== 'slab') continue; n.cut = n.cut || [0, 0]; n.cut[d > 0 ? 0 : 1] = msCut;
    const w = S * .985 - n.cut[0] - n.cut[1]; n.b.destroyFixture(n.b.getFixtureList()); n.b.createFixture({shape: new pl.Box(w / 2, S / 2 * .985, V((n.cut[0] - n.cut[1]) / 2, 0)), density: 1.6, friction: .75, restitution: .05, filterCategoryBits: CELL}); }
  msChips(h, x, y, false);
}
function msPass(b, o, x, y) {                                    // o is in the way of missile b: true if the missile goes on
  const q = b.ms, e = q.e, h = o.h; if (!q.top || q.top !== h || !e || !o.fixed || !msOk(h) || (o.type !== 'roof' && (o.type !== 'slab' || o.r < msFloor(e) * 4 + 3))) return false;
  const row = o.type === 'roof' ? h.top : o.r, was = q.cut[row];
  if (was !== undefined) {                                       // it touched the rim of its own hole: slide in, do not break a second block
    if ((q.slid = (q.slid || 0) + 1) > 10) return false; b.x = cl(b.x, h.x + was * S + .2, h.x + (was + 1) * S - .2); return true;
  }
  const c = o.type === 'roof' ? msCol(h, x) : o.c; if (o.type === 'slab' && (c < 1 || c > 5)) return false;
  q.cut[row] = c; q.layers = (h.top - 1 in q.cut || h.top in q.cut ? 1 : 0) + (h.top > 4 && 3 in q.cut ? 1 : 0);   // the roof and the slab it lies on are one layer
  if (o.type === 'roof') msHoleRoof(h, c, x, y); else msHoleSlab(o, x, y);
  b.vx *= .8; b.vy *= .8; return true;
}

/* ---------- guidance ---------- */
function msInit(b) {
  const h = !b.free && houses.find(h => msOk(h) && Math.abs(b.x - msCx(h)) < 4.6 && b.y < msRoofY(h, b.x) + .3); if (h && b.y > h.top * S - 1) b.y = msRoofY(h, b.x) + .4;
  if (!b.free && houses.some(h => msOk(h) && Math.abs(b.x - msCx(h)) < 6 && b.y < msRoofY(h, b.x) + 2)) b.vy = Math.max(b.vy, 2);   // let go by an aircraft that skims a roof: up first
  if (!b.free) b.life = MS.life;
  return b.ms = {k: b.sam ? MS.sam : b.big ? MS.big : MS.std, e: b.e, cut: {}, layers: 0, top: null, side: null, tr: [], n: 0, best: 99};
}
function msTarget(b) {                                           // the target died: take one close to it that nothing else will kill, or go for the place where it was
  const q = b.ms, e = q.e; if (!e || !e.dead || b.free) return e;
  let n = null, d = MS.near; if (!q.gone) for (const x of ens) { const D = Math.hypot(x.x - e.x, x.y - e.y); if (!x.dead && !!x.air === !!e.air && seen(x) && D < d && bombs.reduce((a, o) => a + (o !== b && o.e === x ? o.pow * (x.veh ? o.vm : 1) : 0), 0) < x.hp) { n = x; d = D; } }
  if (n) { b.e = q.e = n; q.best = 99; q.side = null; return n; } q.gone = true; return e;
}
function msAround(b, x, y, skip) {                               // the point to steer for: x, y itself, or a corner of the way over the house in between
  const o = ray(b.x, b.y, x, y).o, h = o?.h; if (!h || !o.fixed || h === skip || !msOk(h)) return null;
  const k = Math.sign(x - b.x) || 1, c = msCx(h), t = h.top * S;
  for (const [px, py] of [[c + k * 5.7, t + 1.3], [c, t + 3.3], [c - k * 5.7, t + 1.6]]) if ((px - b.x) * k > -.5 && Math.hypot(px - b.x, py - b.y) > 1 && !ray(b.x, b.y, px, py).o) return [px, py];
  return [b.x - k * .5, b.y + 5];
}
function msSide(b, e, h) {                                       // a way in through an open door or window, if the missile is far enough out to line up with it
  const k = b.x < h.x ? -1 : b.x > h.x + 7 * S ? 1 : 0, wall = k < 0 ? h.x : h.x + 7 * S; if (!k || Math.abs(b.x - wall) < 8.5) return null;
  const x = wall + k * 5.5, y = msFloor(e) ? 8.6 : 2.5; return x < 9 || ray(x, y, e.x, e.y + 1).o || ray(b.x, b.y, x, y).o ? null : {x, y, h, k, e};
}
function msAim(b) {                                              // {x, y: steer for, cap: speed, last: the target itself}
  const q = b.ms, e = q.e; if (!e) return msWay(b, b.gx, b.gy, 99, houses.find(h => inHouse(h, b.gx, b.gy) || b.gy > h.top * S && b.gy < msRoofY(h, b.gx)));
  const v = Math.max(14, Math.hypot(b.vx, b.vy)), T = Math.min(1.5, Math.hypot(e.x - b.x, msMid(e) - b.y) / v), h = msIn(e); let x = e.x + msV(e) * T; const y = Math.max(.4, msMid(e) + (e.air && !e.dead ? cl(e.vy || 0, -8, 8) * T : 0));
  if (!e.air && !e.dead && msV(e) < 0 && e.st === 'march' && e.stop && e.x > e.stop) x = Math.max(x, e.stop); b.gx = e.x; b.gy = msMid(e);
  if (!h) { q.top = q.side = null; return msWay(b, x, y, 99); }
  if (q.side && (q.side.h !== h || q.side.e !== e)) q.side = null;
  if (q.top && q.top !== h && !(b.y < msRoofY(q.top, b.x) && Math.abs(b.x - msCx(q.top)) < 4.1)) { q.top = null; q.cut = {}; q.xc = undefined; }   // it ran to another house
  const inside = b.x > h.x - .2 && b.x < h.x + 7 * S + .2 && b.y < msRoofY(h, b.x);
  if (!inside && !q.top && !q.side) { q.side = msSide(b, e, h); if (!q.side) q.top = h; }
  if (q.side) {
    if (q.side.in || Math.hypot(q.side.x - b.x, q.side.y - b.y) < 2.2 || (b.x - q.side.x) * q.side.k < 0) { q.side.in = 1; return {x: e.x, y: e.y + 1, cap: 17, last: 1}; }
    return {x: q.side.x, y: q.side.y, cap: Math.abs(b.x - q.side.x) < 9 ? 15 : 99};
  }
  if (q.top !== h) return {x: e.x, y: e.y + 1, cap: 14, last: 1};
  if (b.y < (msFloor(e) * 4 + 3) * S) return {x: e.x, y: e.y + 1, cap: 14, last: 1};       // in the same room
  if (!inside || q.xc === undefined) q.xc = h.x + (cl(msCol(h, e.x), 1, 5) + .5) * S;
  const y0 = msRoofY(h, q.xc), H = b.y - y0, dx = q.xc - b.x;
  if (inside) return {x: q.xc, y: b.y - 1.6, cap: 18};
  if (Math.abs(dx) > 3.2 || H < Math.abs(dx) * .9) { const px = q.xc - (Math.sign(dx) || 1) * 2.4, py = y0 + 3.4, w = msAround(b, px, py); return w ? {x: w[0], y: w[1], cap: 18} : {x: px, y: py, cap: Math.abs(dx) < 9 ? 13 : 99}; }
  return {x: q.xc, y: b.y - Math.max(1, Math.abs(dx) * .7), cap: Math.abs(dx) < .35 ? 20 : 12};
}
function msWay(b, x, y, cap, skip) { const w = msAround(b, x, y, skip); return w ? {x: w[0], y: w[1], cap: 20} : {x, y, cap, last: 1}; }
function msClear(b, m) {                                         // about to clip a house that is not the goal: pull up
  const o = ray(b.x, b.y, b.x + b.vx * .24, b.y + b.vy * .24).o; if (!o?.h || !o.fixed || Math.hypot(m.x - b.x, m.y - b.y) < 3.5 || !b.ms.e && inHouse(o.h, b.gx, b.gy)) return m;
  return {x: b.x + Math.sign(b.vx) * .6, y: b.y + 6, cap: 12};
}
function msSteer(b, dt) {
  const q = b.ms, a = Math.atan2(b.vy, b.vx); let m = msAim(b); if (!q.side?.in && !(q.top && b.y < msRoofY(q.top, b.x) + 3)) m = msClear(b, m);
  const d = Math.hypot(m.x - b.x, m.y - b.y), t = msWrap(Math.atan2(m.y - b.y, m.x - b.x) - a); let v = Math.hypot(b.vx, b.vy);
  const fit = q.k.w * (d + (m.last ? 0 : 2)) / (2 * (Math.abs(t) > 1.571 ? 1 : Math.sin(Math.abs(t)) + 1e-3)) * .8;   // faster than this it would circle the point instead of reaching it
  const want = Math.max(MS.slow, Math.min(q.k.v, m.cap ?? 99, fit)); v += cl(want - v, -MS.brk * dt, MS.acc * dt);
  const n = a + cl(t, -q.k.w * dt, q.k.w * dt); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; q.last = m.last;
}

/* ---------- one tick of one missile or rocket ---------- */
function msTouch(b) {                                            // has it met an enemy?
  const e0 = b.free ? null : b.ms.e;
  for (const e of ens) {
    if (e.eb && e0 && e !== e0) continue;                        // a guided one flies past the other parts of their base
    if (e.veh ? Math.abs(e.x - b.x) < e.w / 2 + .1 && b.y < e.h + .1 : (b.free || e === e0) && Math.hypot(e.x - b.x, e.y + 1 - b.y) < (e.kind === 'spy' ? 1.2 : e.air ? .9 : .65)) return true;
  }
  return false;
}
function msBoom(b) {
  const i = bombs.indexOf(b); if (i < 0) return; bombs.splice(i, 1); const y = Math.max(.3, b.y), h = houses.find(h => msOk(h) && inHouse(h, b.x, y));
  blast(b.x, y, b.rad, b.pow, true, b.vm, !b.free && h && b.ms.e ? b.ms.k.wall : 1);
}
function msStep(b, dt) {
  const q = b.ms || msInit(b); b.t -= dt; b.life -= dt; msTarget(b);
  if (b.free) b.vy -= FR.g * dt; else msSteer(b, dt);
  if (q.n++ % 2 === 0) { q.tr.push([b.x, b.y]); if (q.tr.length > 20) q.tr.shift(); if (q.n % 6 === 1) P('dust', b.x + rr(-.2, .2), b.y + rr(-.2, .2), rr(-.3, .3), .4, rr(.5, .9), b.big ? .3 : .2); }
  for (let i = 0; i < 5; i++) {
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, o = ray(b.x, b.y, nx, ny); if (!o.o) break;
    const hx = b.x + b.vx * dt * o.f, hy = b.y + b.vy * dt * o.f; if (msPass(b, o.o, hx, hy)) continue;
    const n = Math.hypot(b.vx, b.vy) || 1; b.x = hx - b.vx / n * .1; b.y = hy - b.vy / n * .1; return msBoom(b);
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.free && (b.x > WORLD + 8 || b.x < -12)) { bombs.splice(bombs.indexOf(b), 1); return; }
  const d = Math.hypot(b.gx - b.x, b.gy - b.y); if (q.last) q.best = Math.min(q.best, d);
  if (b.y < .3 || b.life < 0 || msTouch(b) || !b.free && q.last && (d < .6 || q.best < 1.6 && d > q.best + .25)) msBoom(b);
}

/* ---------- falcon: aims with its nose, then three rockets fly straight ---------- */
const msFace = d => d.face || 1, msNose = d => msFace(d) > 0 ? d.b.getAngle() : Math.PI + d.b.getAngle();      // where the nose points
function msLead(x0, y0, L) {                                     // angle that meets the target, with its speed and the drop of the rocket
  const e = L.e, y = e ? msMid(e) : L.y; let T = 0, x = L.x; for (let i = 0; i < 4; i++) { x = e ? e.x + msV(e) * T : L.x; T = Math.hypot(x - x0, y - y0) / FR.v; }
  return Math.atan2(y + (e?.air ? cl(e.vy || 0, -8, 8) * T : 0) + FR.g * T * T / 2 - y0, x - x0);
}
function msSpot(d, L, h) {                                       // way points to a place with a clear line of fire
  const p = d.b.getPosition(), e = L.e, x = e ? e.x : L.x, y = e ? msMid(e) : L.y; d.enter = null; d.aimT = 0;
  if (p.y < 10) d.way.push({x: p.x + 1.5, y: FR.y});
  const list = (e?.kind === 'shield' && !h ? [6, 7.5, 5, -6] : [-7, -8.5, -5.5, -10.5, ...(h ? [] : [7, 9])]).map(k => [k, FR.y]);   // a shield covers the front: fire from behind
  if (h) for (const k of [8, 6.3, 4.8]) if (!houses.some(q => q !== h && msOk(q) && h.x - k > q.x - 1.7 && h.x - k < q.x + 9.9)) { list.push([h.x - k - x, msFloor(e) ? 8.6 : 2.6]); break; }   // in front of the door or the window
  const s = list.find(([k, Y]) => { if (x + k < 5 || x + k > WORLD - 1) return false; const o = ray(x + k, Y, x, y).o; return !o || Y < FR.y && o.type === 'wood' && o.h === h; }) || list[0];   // rockets open a shutter, the dive goes in
  d.way.push({x: x + s[0], y: FR.y, over: h ? null : e, dx: s[0]}); if (s[1] < FR.y) d.way.push({x: x + s[0], y: s[1], slow: 1}); d.spot = {dx: s[0], y: s[1]};
}
function msAimed(d, dt) {                                        // over the firing place: turn the nose on the target; true when it is time to fire
  const L = d.lock, e = L.e, p = d.b.getPosition(); if (e?.dead) return false; d.aimT = (d.aimT || 0) + dt;
  const x = e ? e.x : L.x; d.face = x < p.x ? -1 : 1; const a = msLead(p.x, p.y, L); d.nose = cl(msWrap(d.face > 0 ? a : a - Math.PI), -1.25, 1.25);
  const s = d.spot || {dx: -7, y: FR.y}; d.hx = cl(x + s.dx, 3, WORLD - 1); d.hy = s.y;
  return d.aimT > 1.8 || Math.abs(d.b.getAngle() - d.nose) < .025 && (d.aimT > 1 || !ray(p.x, p.y, x, e ? msMid(e) : L.y).o);
}
function msTilt(d, ax, v) {                                      // angle of the falcon's body: on the target, or by hand with the way it flies
  if (d.ammo && d.lock && !d.way.length) return d.nose || 0;
  if (Math.abs(v.x) > 2) d.face = Math.sign(v.x);
  if (d.ammo && d === act && !d.lock) return msFace(d) * cl(-.35 - Math.abs(v.x) * .012 + v.y * .05, -1.15, .3);
  return cl(-ax * .012 - v.x * .02, -.65, .65);
}
function msRockets(d) {
  const p = d.b.getPosition(), a = msNose(d), L = d.lock, ux = Math.cos(a), uy = Math.sin(a);
  for (let i = -1; i < 2; i++) {
    const w = a + i * FR.fan + rr(-FR.jit, FR.jit), v = FR.v - Math.abs(i) * 1.5;
    bombs.push({m: 1, free: 1, life: FR.life, t: 9, e: L?.e || null, gx: 0, gy: 0, x: p.x + ux * .7 - uy * i * FR.gap, y: p.y + uy * .7 + ux * i * FR.gap, vx: Math.cos(w) * v, vy: Math.sin(w) * v, rad: d.rad * .75, pow: d.pow * .8, vm: 1.2});
  }
  P('flash', p.x + ux, p.y + uy, 0, 0, .08, .9); for (let i = 0; i < 6; i++) P('smoke', p.x - ux * .6, p.y - uy * .6, -ux * rr(1, 5), -uy * rr(1, 5), rr(.4, .8), .3);
}

/* ---------- drawing ---------- */
function msDraw(b) {
  const a = Math.atan2(b.vy, b.vx), k = b.big ? 1.6 : b.free ? .85 : 1, up1 = q => [q[0], evY(q[1])], tr = (b.ms?.tr || []).map(up1), by = evY(b.y);
  g.lineCap = 'butt'; g.lineJoin = 'round';
  if (tr.length > 1) for (const [n, w, c, o] of [[20, .44, '#f3ece6', .2], [13, .36, '#f3ece6', .22], [7, .28, '#fff3dc', .3], [3, .2, '#ffd08a', .55]]) {   // the trail: four strokes along the path, each shorter and brighter
    const l = tr.slice(-n); g.globalAlpha = o; g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(...l[0]); for (let i = 1; i < l.length; i++) g.lineTo(...l[i]); g.lineTo(b.x - Math.cos(a) * .7 * k, by - Math.sin(a) * .7 * k); g.stroke();
  }
  g.globalAlpha = 1;
  g.save(); g.translate(b.x, by); g.rotate(a); g.scale(k, k); const f = calm ? 1 : .8 + R() * .45, c = b.big ? '#ff6b35' : b.free ? '#ff5d8f' : b.sam ? '#5ce0c0' : '#ffd166';
  poly(g, '#ff8a2b', -.62, .13, -.62 - .75 * f, 0, -.62, -.13); poly(g, '#fff3b8', -.62, .07, -.62 - .4 * f, 0, -.62, -.07);
  poly(g, '#2b2433', -.72, .26, -.4, .06, -.4, -.06, -.72, -.26); rnd(g, '#2b2433', -.66, -.14, 1.2, .28, .12); rnd(g, '#fff6e6', -.6, -.09, 1.05, .18, .07); poly(g, '#2b2433', .4, .14, .74, 0, .4, -.14); poly(g, c, .38, .09, .64, 0, .38, -.09); rect(g, c, -.3, -.09, .14, .18);
  g.restore();
}
const msRim = (o, u) => u > .01 && u < 4.3 && !!o.gap?.some(z => Math.abs(z.a - u) < .2 || Math.abs(z.b - u) < .2);   // is there a hole at this edge of a roof strip?
const msJag = (v, i) => ((Math.sin(v * 91 + i * 12.9) * 43758.5) % 1) * .09;     // ragged edge, the same every frame
function msClip(o) {                                             // before drawCell draws a roof with holes or a slab beside one: keep only what stands
  if (o.type === 'roof') {
    if (!o.gap) return; const k = o.k; g.beginPath();
    for (const q of o.st) { const p = (u, y, i) => g.lineTo(k * (u + (msRim(o, u) ? msJag(q.c, i) : u > 1 ? .2 : 0)), y); g.moveTo(k * q.a, -.2); for (let i = 0; i < 6; i++) p(q.a, i * .5, i); for (let i = 6; i--;) p(q.b, i * .5, i + 7); p(q.b, -.2, 9); g.closePath(); }
    g.clip();
  } else if (o.cut) { const w = S / 2; g.beginPath(); g.moveTo(-w + o.cut[0], -w); for (let i = 0; i < 5; i++) g.lineTo(-w + (o.cut[0] ? o.cut[0] + msJag(o.v, i) : 0), -w + i * w / 2); for (let i = 5; i--;) g.lineTo(w - (o.cut[1] ? o.cut[1] + msJag(o.v, i + 9) : 0), -w + i * w / 2); g.closePath(); g.clip(); }
}
function msEdge(o) {                                             // the broken rim, over the drawn cell
  const D = '#5a2018';
  if (o.type === 'roof' && o.gap) { const k = o.k; for (const q of o.st) for (const [u, s] of [[q.a, 1], [q.b, -1]]) if (msRim(o, u)) { const y = 2.1 * (1 - u / 4.4); line(g, D, .13, k * (u + s * .05), .03, k * (u + s * .07), y * .5, k * (u + s * .03), y - .02); line(g, '#7a4a30', .1, k * (u - s * .16), y * .45, k * (u + s * .1), y * .5); } }
  else if (o.cut) { const w = S / 2; for (const [c, x, s] of [[o.cut[0], -w, 1], [o.cut[1], w, -1]]) if (c) { line(g, '#5d4334', .1, x + s * (c + .05), -w, x + s * (c + .09), 0, x + s * (c + .04), w); for (const y of [-.25, .22]) line(g, '#3a2a2a', .05, x + s * c, y, x + s * (c - .17), y - .05); } }
}
function msBack(h) {                                             // behind the blocks: what shows through a hole
  for (const k in h.hole) { const q = h.hole[k]; rect(g, '#33222f', h.x + q.c * S - .26, q.r * S - .02, S + .52, S + .04); }
  if (!h.rh || !cells.some(o => o.type === 'roof' && o.h === h && o.fixed)) return; const t = h.top * S, cx = msCx(h);
  for (const q of h.rh) { const x0 = h.x + q.c * S - .24, n = 6; g.fillStyle = '#33222f'; g.beginPath(); g.moveTo(x0, t); for (let i = 0; i <= n; i++) { const x = x0 + (S + .48) * i / n, m = 2.1 * Math.max(0, 1 - Math.abs(x - cx) / 4.4); g.lineTo(x, t + m * (.42 + (i % 2 ? .16 : 0) + msJag(q.v, i))); } g.lineTo(x0 + S + .48, t); g.fill(); }
}
plug('drawFront', () => {                                        // flying the falcon by hand: where its rockets would go
  const d = act; if (state !== 'play' || !d || d.dead || d.scout || !d.ammo || d.lock || d.gone) return;
  const p = d.b.getPosition(), a = msNose(d); let x = p.x + Math.cos(a), y = p.y + Math.sin(a); const vx = Math.cos(a) * FR.v, vy = Math.sin(a) * FR.v, pt = [x, y];
  let hit = false; for (let t = 0, x0 = x, y0 = y; t < 2.4 && !hit;) { t += .08; let nx = x0 + vx * t, ny = y0 + vy * t - FR.g * t * t / 2; const r = ray(x, y, nx, ny); if (r.o) { nx = x + (nx - x) * r.f; ny = y + (ny - y) * r.f; hit = true; } else if (ny < .1) { nx = x + (nx - x) * (y - .1) / (y - ny); ny = .1; hit = true; } pt.push(x = nx, y = ny); }
  g.setLineDash([.3, .4]); g.globalAlpha = .7; line(g, '#ff5d8f', .09, ...pt); g.setLineDash([]); if (hit) { g.strokeStyle = '#ff5d8f'; g.lineWidth = .12; g.beginPath(); g.arc(x, y, .55, 0, 6.29); g.stroke(); disc(g, '#ff5d8f', x, y, .12); } g.globalAlpha = 1;
});
Object.assign(self.__game, {MS, FR, msIn, msRoofY, msNose, msStep, msCol, ray});
