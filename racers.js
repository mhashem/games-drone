'use strict';
/* ---------- racing drones ----------
   Three very fast drones, from stages 21, 26 and 32: a lone racer, an armour piercer and a trio.
   They have their own autopilot (rcStep, on plug('drone')), because the usual one is tuned for 10 to 25 m/s:
   it brakes in time for a window, dives on the target, and checks contact along the whole path of the last tick.
   Extra fields in DR: rc = racer, acc = strongest push (m/s2), gr = share of the speed upgrades it gets, top = speed limit,
   lim = metres at which the enemy can notice it (others 19), nt = how fast the enemy notices it (others 1), hz = pitch of the buzz. */
DR.push(
  {n: 'برق', c: '#45bdff', d: '#1c5fa8', sp: 42, rad: 1.5, pow: 56, hw: .17, hh: .44, hp: 2, cap: 5, rt: 2.2, lv: 21, vm: .8, rc: 1, acc: 170, gr: .25, top: 60, lim: 13, nt: .5, hz: 1.9, draw: rcDraw, info: 'أسرع درون عنّا. للجنود والمدافع البعيدة'},
  {n: 'سهم', c: '#e6ecf7', d: '#66748f', sp: 34, rad: 1.3, pow: 105, hw: .13, hh: .58, hp: 4, cap: 3, rt: 5, lv: 26, vm: 2.2, rc: 1, acc: 120, gr: .25, top: 52, lim: 15, nt: .6, hz: 1.6, draw: rcDraw, info: 'بيخرق المدرّعات وبيكسر الباب وبيكمّل. كل ما كان أسرع ضربتو أقوى'},
  {n: 'رعد', c: '#b4ea3d', d: '#5d8a1c', sp: 30, rad: 1.6, pow: 58, hw: .15, hh: .31, hp: 2, cap: 2, rt: 7, lv: 32, vm: .9, rc: 1, acc: 120, gr: .25, top: 48, lim: 16, nt: .7, hz: 1.75, draw: rcDraw, info: 'تلاتة بكبسة وحدة، كل وحدة على هدف'});
const RC_DOOR = 22, RC_DIVE = 15, RC_LOW = 7;                    // speed through a door or window, distance where the dive starts, cruising height
let rcTrails = [], rcClock = 0, rcTold = false;

/* ---------- flight ---------- */
const rcWrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rcAlive = d => d && !d.gone && !d.dead;
const rcArrive = (d, dist, end = 0) => Math.min(d.sp, Math.sqrt(end * end + .9 * DR[d.i].acc * dist), end + dist * 4);   // fastest speed that can still stop within dist
function rcStop(d, p, v) { const k = Math.hypot(v.x, v.y) / (1.7 * DR[d.i].acc); d.tx = cl(p.x + v.x * k, 1, WORLD); d.ty = cl(p.y + v.y * k, 1, CEIL); }
function rcNear(a, p, x, y) {                                    // closest point to x, y on the stretch flown in the last tick
  const dx = p.x - a.x, dy = p.y - a.y, n = dx * dx + dy * dy, u = n ? cl(((x - a.x) * dx + (y - a.y) * dy) / n, 0, 1) : 1, q = {x: a.x + dx * u, y: a.y + dy * u};
  q.d = Math.hypot(x - q.x, y - q.y); q.u = u; return q;
}
function rcTouch(d, a, p) {                                      // first enemy met along that stretch
  let best = null;
  for (const e of ens) {
    let q = null;
    if (e.veh) { for (let k = 0; k <= 4 && !q; k++) { const x = lerp(a.x, p.x, k / 4), y = lerp(a.y, p.y, k / 4); if (Math.abs(e.x - x) < e.w / 2 + .3 && y < e.y + e.h + .4) q = {x, y, u: k / 4}; } }
    else { q = rcNear(a, p, e.x, e.y + 1); if (q.d >= 1.05) q = null; }
    if (q && (!best || q.u < best.u)) best = q;
  }
  return best;
}
const rcHouse = e => e && !e.veh && !e.air ? houses.find(h => inHouse(h, e.x, e.y + 1)) || null : null;
function rcPlan(d, p) {                                          // way points for the lock in d.lock: over the houses, then in by the nearer side
  const L = d.lock, e = L.e, h = rcHouse(e), up2 = !!e && e.y > 1; d.rcL = L; d.rcIn = h; d.rcUp = up2; d.rcT = 0; d.way = []; d.enter = null;
  const tx = e ? e.x : L.x, ty = e ? e.y + (e.veh ? e.h * .6 : 1) : L.y; let gx = tx, gy = ty;
  if (h) {
    const k = p.x < h.x + 3.5 * S ? -1 : 1, wall = k < 0 ? h.x : h.x + 7 * S; let run = 4.5;
    for (const q of houses) if (q !== h && (q.left ?? 1) > .3) { const gap = k < 0 ? wall - (q.x + 7 * S) : q.x - wall; if (gap > 0) run = Math.min(run, Math.max(1.6, gap / 2)); }
    d.rcSide = k; d.rcWall = wall; gx = wall + k * run; gy = up2 ? 6 * S : 1.15;
  }
  const over = houses.filter(q => (q.left ?? 1) > .3 && q.x < Math.max(p.x, gx) + .5 && q.x + 8.5 > Math.min(p.x, gx));
  if (over.length && (h || ray(p.x, p.y, gx, gy).f < .97)) {
    const top = Math.min(CEIL, Math.max(...over.map(q => q.top * S + 3.4))), k = Math.sign(gx - p.x) || 1;
    if (p.y < top - 1.5) d.way.push({x: p.x + k, y: top}); d.way.push({x: gx - (h ? 0 : k * 2.5), y: top});
  }
  if (h) { d.way.push({x: gx, y: gy, slow: 1}); d.enter = h; }
}
function rcNext(d, p, o = p) {                                   // its target died on the way: the closest one, to it or to the dead target o, that still needs a hit
  let best = null, bd = 16; for (const e of ens) { const q = Math.min(Math.abs(e.x - p.x), Math.abs(e.x - o.x)) + (e.air && d.i !== 5 ? 8 : 0) + (e.veh ? (d.i === 6 ? -4 : 5) : 0); if (q < bd && !e.dead && seen(e) && coming(e) < e.hp) { bd = q; best = e; } } return best;
}
function rcPierce(d, p, v, dt) {                                 // the piercer goes through wood without going off
  const n = Math.hypot(v.x, v.y); if (n < 5) return; const k = dt * 1.4 + .75 / n, q = {x: p.x + v.x * k, y: p.y + v.y * k};
  const hit = cells.filter(o => o.type === 'wood' && !o.dead && rcNear(p, q, o.b.getPosition().x, o.b.getPosition().y).d < S / 2 + .22); if (!hit.length) return;
  const h = hit[0].h; for (const o of hit) shatter(o, Math.atan2(v.y, v.x), .8); if (h) settle(h);
  d.b.setLinearVelocity(V(v.x * .88, v.y * .88)); hiss(.12, 1800, .5, 'bandpass', 500); d.pierced = (d.pierced || 0) + 1;
}
const rcBonus = (d, speed) => lerp(.55, 1.35, cl((speed - 12) / (d.sp * .85 - 12), 0, 1));   // damage of the piercer by impact speed
function rcBang(d, at) {
  if (at) d.b.setTransform(V(at.x, at.y), d.b.getAngle());
  if (d.i === 6) { const k = rcBonus(d, d.rcV || 0), p = d.b.getPosition(); d.pow *= k; if (k > 1.3 && at && ens.some(e => e.veh && Math.abs(e.x - p.x) < e.w / 2 + 1)) pop(p.x, p.y + 2.4, 'خرق بكل السرعة', '#ffffff', 1); }
  blastDrone(d, 1);
}
/* the trio: a leader and two wings. The player and the heron only deal with the leader. */
function rcWings(d) {
  d.wings = [1, -1].map(k => {
    const p = d.b.getPosition(), v = d.b.getLinearVelocity(), q = DR[d.i], b = world.createBody({type: 'dynamic', position: V(Math.max(1.2, p.x - .7), Math.max(1, p.y + k * .7)), linearVelocity: V(v.x, v.y), linearDamping: .1, angularDamping: 4, bullet: true});
    b.createFixture({shape: new pl.Box(q.hw, q.hh), density: 1 / (q.hw * q.hh * 4), friction: .2, restitution: .25, filterCategoryBits: DRONE, filterMaskBits: GROUND | CELL});
    const o = {b, i: d.i, ...spec(d.i), max: d.max, lock: null, way: [], drone: 1, ammo: 0, t: k * .1, tx: p.x, ty: p.y, flash: 0, touch: -9, stuck: 0, cmd: d.cmd, lead: d, side: k, rcOn: 1}; b.k = o; drones.push(o); return o;
  });
}
function rcSplit(d) {                                            // one target each; all three on a big one
  const w = (d.wings || []).filter(q => rcAlive(q) && !q.lock), L = d.lock; if (!w.length || !L) return;
  if (!L.e) { w.forEach((q, k) => setLock(q, {x: L.x + (k ? 1.3 : -1.3), y: L.y})); return; }
  const e = L.e, bigOne = e.veh && e.hp > punch(d.i, e) * 1.2, near = q => Math.hypot(q.x - e.x, q.y - e.y);
  const others = bigOne ? [] : ens.filter(q => q !== e && seen(q) && near(q) < 10 && coming(q) < q.hp).sort((a, b) => near(a) - near(b));
  w.forEach((q, k) => setLock(q, {e: others[k] || e}));
}
function rcWingIdle(d, p) {                                      // a wing without a target: stay with the leader, or finish what it started. true = the velocity is set
  const l = d.lead;
  if (rcAlive(l)) {
    const a = l.b.getPosition(), v = l.b.getLinearVelocity(), f = v.x < -2 ? -1 : 1, tight = houses.some(h => a.x > h.x - 4 && a.x < h.x + 12 && a.y < h.top * S + 1), n = d.side > 0 ? 1 : 2;
    const gx = a.x - f * (tight ? 1.1 * n : 1.1), gy = Math.max(.7, a.y + (tight ? 0 : d.side * .85)); d.tx = gx; d.ty = gy;
    d.rcW = {x: v.x + (gx - p.x) * 7, y: v.y + (gy - p.y) * 7}; return true;
  }
  if (l.gone && !l.dead) { const e = rcNext(d, p), q = l.rcP; setLock(d, e ? {e} : {x: q.x, y: Math.max(.6, q.y)}); return false; }
  // the leader was shot down: this one takes its place
  const other = l.wings.find(q => q !== d && rcAlive(q) && q.lead === l); d.lead = null; d.wings = other ? [other] : []; if (other) other.lead = d;
  if (l.mine && !act) { act = d; follow = d; } d.tx = p.x; d.ty = Math.max(p.y, 6); return false;
}
function rcStep(d, dt) {
  const q = DR[d.i]; if (!q.rc) return false;
  const b = d.b, p = b.getPosition(), v = b.getLinearVelocity(), m = b.getMass(), speed = Math.hypot(v.x, v.y), from = d.rcP || {x: p.x, y: p.y};
  if (!d.rcOn) { d.rcOn = 1; if (d.i === 7) rcWings(d); }
  if (!d.trail) { d.trail = {c: q.c, w: d.i === 7 ? .16 : .24, pts: []}; rcTrails.push(d.trail); }
  d.trail.pts.push({x: p.x, y: p.y, t: now, v: speed}); if (d.trail.pts.length > 20) d.trail.pts.shift();
  if (!d.crack && speed > d.sp * .5) { d.crack = 1; if (!d.lead) { rcCrack(); P('ring', p.x, p.y, 0, 0, .28, 1.7); } }
  d.rcP = {x: p.x, y: p.y}; d.cam = 5 + Math.min(8, speed * .16); d.mine = d === act;
  if (d.rcOld && now - d.touch < .03 && Math.hypot(v.x - d.rcOld.x, v.y - d.rcOld.y) > 8) d.crash = true;   // a hard knock on one corner, which the contact listener can miss
  d.rcOld = {x: v.x, y: v.y}; if (d.crash) { rcBang(d); return true; }
  const hit = rcTouch(d, from, p); if (hit) { d.rcV = Math.max(d.rcV || 0, speed); rcBang(d, hit); return true; }
  d.rcV = speed;
  // a dead target: take the next one, or wait for orders like any other drone
  if (d.lock?.e?.dead) { const e = rcNext(d, p, d.lock.e); if (e) setLock(d, {e}); else if (d.lead) { d.lock = null; d.way = []; if (rcAlive(d.lead) && d.lead.lock && !d.lead.lock.e?.dead) setLock(d, d.lead.lock.e ? {e: d.lead.lock.e} : {...d.lead.lock}); } else { d.rcHand = 2; return false; } }
  const hand = d === act && ptr.down && ptr.mode === 'fly', stick = d === act && !!(keys.x || keys.y); let wx1 = 0, wy1 = 0;
  const go = (x, y, sp) => { const n = Math.hypot(x, y) || .01; wx1 = x / n * sp; wy1 = y / n * sp; };
  if (stick) {                                                   // keys: the longer they are held the faster it goes
    d.lock = null; d.way = []; d.rcKey = Math.min(1, (d.rcKey || 0) + dt / .7); go(keys.x, keys.y, lerp(14, d.sp, d.rcKey)); wy1 = cl(wy1, -Math.max(0, p.y - .7) * 4, Math.max(0, CEIL - p.y) * 4); rcStop(d, p, v);
  } else d.rcKey = 0;
  if (hand && !stick) { const x = wx(ptr.x) - p.x, y = cl(wy(ptr.y), .6, CEIL) - p.y, n = Math.hypot(x, y); go(x, y, Math.min(d.sp, n * 3.2)); }   // one finger: speed follows the distance to it
  if (d.rcHand && !hand) { const lost = d.rcHand === 2; rcStop(d, p, v); if (lost) d.ty = Math.max(d.ty, 6); } d.rcHand = hand;
  if (!hand && !stick) {
    if (d.lead && !d.lock && rcWingIdle(d, p)) { wx1 = d.rcW.x; wy1 = d.rcW.y; }
    else if (d.lock) {
      const L = d.lock, e = L.e, away = !d.enter || Math.abs(p.x - d.enter.x - 3.5 * S) > 3.5 * S + 1;
      if (d.rcL !== L) { rcPlan(d, p); rcSplit(d); } else if (away && e && (rcHouse(e) !== d.rcIn || d.rcIn && (e.y > 1) !== d.rcUp)) { const t = d.rcT; rcPlan(d, p); d.rcT = t; }
      d.rcT += dt; if (d.rcT > 10) { d.way = []; d.enter = null; } if (d.rcT > 14) { rcBang(d); return true; }
      let w = d.way[0]; if (w && (w.slow ? Math.abs(w.x - p.x) < .9 && Math.abs(w.y - p.y) < .35 && speed < 12 : Math.hypot(w.x - p.x, w.y - p.y) < 2.2)) { d.way.shift(); w = d.way[0]; }
      if (w) go(w.x - p.x, w.y - p.y, rcArrive(d, Math.hypot(w.x - p.x, w.y - p.y), w.slow ? 0 : 12));
      else {
        const tx = e ? e.x : L.x; let ty = e ? e.y + (e.veh ? e.h * .6 : d.enter ? (e.y > 1 ? .55 + S * .55 : 1.1) : 1) : L.y;
        if (!e && rcNear(from, p, L.x, L.y).d < 1) { rcBang(d); return true; }
        if (d.enter && (p.x - d.rcWall) * d.rcSide > -1) ty = d.rcUp ? 6 * S : 1.15;                                             // level until it is past the wall
        const x = tx - p.x, y = ty - p.y, n = Math.hypot(x, y);
        if (!d.enter && Math.abs(x) > RC_DIVE && ty < RC_LOW) go(Math.sign(x) * 14, cl(Math.max(RC_LOW, p.y) - p.y, -5, 5), d.sp);   // cruise above the heads, then dive
        else { let sp = d.enter ? Math.min(d.sp, RC_DOOR) : d.sp; if (n < 14 && speed > 1 && (v.x * x + v.y * y) / (speed * n) < .85) sp = Math.min(sp, Math.max(11, rcArrive(d, n))); go(x, y, sp); }   // not pointing at it: slow down instead of circling
      }
      if (now - d.touch < .15 && speed < 1.4) { d.stuck += dt; if (d.stuck > .3) { rcBang(d); return true; } }
    } else { const x = d.tx - p.x, y = Math.max(.7, d.ty) - p.y; go(x, y, rcArrive(d, Math.hypot(x, y))); }
  }
  wx1 = cl(wx1, (1 - p.x) * 4, (WORLD - p.x) * 4); wy1 = Math.min(wy1, (CEIL + .6 - p.y) * 4);                                   // the edges of the field
  let ax = (wx1 - v.x) * 12, ay = (wy1 - v.y) * 12; const k = Math.hypot(ax, ay); if (k > q.acc) { ax *= q.acc / k; ay *= q.acc / k; }
  const aim = d.lock && !d.way.length ? d.lock.e || d.lock : null;   // falling too fast to level out above the ground: pull up first, unless it is on top of its target
  if (v.y < 0 && v.y * v.y / (1.6 * q.acc) > p.y - q.hh - .35 && !(aim && Math.abs(aim.x - p.x) < 4 && (aim.x - p.x) * v.x > 0)) { ax = 0; ay = q.acc; }
  b.applyForceToCenter(V(ax * m, (ay + 10) * m), true);
  // stands on its tail when still, points where it flies when fast
  const lean = cl(speed / 20, 0, 1), tilt = lean * rcWrap(Math.atan2(v.y, v.x) - Math.PI / 2); b.setAngularVelocity(cl(rcWrap(tilt - b.getAngle()) * 16, -22, 22));
  if (p.y > CEIL + .6) b.setLinearVelocity(V(v.x, Math.min(v.y, 0))); if (p.x < 1 && v.x < 0 || p.x > WORLD && v.x > 0) b.setLinearVelocity(V(0, v.y));
  if (d.i === 6) rcPierce(d, p, b.getLinearVelocity(), dt);
  if (R() < .25 && d.hp < d.max * .5) P('smoke', p.x, p.y, 0, .8, .8, .3);
  return true;
}
function rcCrack() { hiss(.1, 6500, .55, 'highpass', 1200); tone(1400, 90, .13, .3, 'triangle'); }
plug('drone', rcStep);

/* ---------- which target suits them ---------- */
function rcSuits(e) {                                            // nothing before stage 21, so the first 20 stages stay as they were
  if (level < DR[5].lv || e.air) return null; const old = fits(e), far = e.x > 30, near = r => ens.filter(q => q !== e && !q.veh && !q.air && !q.dead && q.st !== 'hide' && Math.hypot(q.x - e.x, q.y - e.y) < r).length;
  if (e.arty) return far ? [5, 6, ...old] : [6, ...old];
  if (e.veh) return level >= DR[6].lv ? [6, ...old] : null;
  if (e.kind === 'shield' || !far) return null;
  if (level >= DR[7].lv && e.st !== 'hide' && near(9) >= 2 && near(3) <= 2) return [7, 5, ...old];
  return e.kind === 'rpg' || near(3) === 0 ? [5, ...old] : null;
}
plug('suits', rcSuits);

/* ---------- drawing: the nose is up (+y), the body turns it forward. On cards it is drawn leaning ---------- */
function rcBody(c, w, y0, y1, belly) { c.beginPath(); c.moveTo(0, y1); c.bezierCurveTo(w * .9, y1 - (y1 - belly) * .35, w * 1.15, belly + .1, w, belly - .08); c.bezierCurveTo(w * .9, y0 + (belly - y0) * .35, w * .55, y0 + .05, w * .42, y0); c.lineTo(-w * .42, y0); c.bezierCurveTo(-w * .55, y0 + .05, -w * .9, y0 + (belly - y0) * .35, -w, belly - .08); c.bezierCurveTo(-w * 1.15, belly + .1, -w * .9, y1 - (y1 - belly) * .35, 0, y1); c.closePath(); }
function rcRotor(c, x, y, r, t, back) { c.globalAlpha *= back ? .6 : 1; rnd(c, '#2b2433', x - .05, y - .15, .1, .19, .03); c.globalAlpha *= .4; disc(c, '#fff', x, y + .06, r, .05); c.globalAlpha *= 2.5; const k = Math.cos(t * 75 + x * 9) * r; line(c, '#2b2433', .035, x - k, y + .06, x + k, y + .06); c.globalAlpha /= back ? .6 : 1; }
function rcOne(c, i, tier, t, flash) {
  const d = DR[i], col = flash ? '#fff' : d.c, dk = '#2b2433', slim = i === 6, w = slim ? .155 : i === 5 ? .235 : .2, y0 = slim ? -.72 : i === 5 ? -.52 : -.36, y1 = slim ? .92 : i === 5 ? .68 : .46, by = slim ? .1 : .1, ax = slim ? .36 : i === 5 ? .47 : .36, ay = slim ? -.22 : -.04, r = slim ? .19 : i === 5 ? .24 : .19;
  rcRotor(c, -ax * .45, ay + .1, r * .75, t + 1, 1); rcRotor(c, ax * .45, ay + .1, r * .75, t + 2, 1);
  if (tier > 4) { c.globalAlpha *= .8; poly(c, '#8fe6ff', -.08, y0 + .03, 0, y0 - .3 - R() * .25, .08, y0 + .03); c.globalAlpha /= .8; }
  // tail fins, which are also its feet
  const f = (slim ? .3 : .24) + (tier > 1 ? .04 : 0); for (const k of [-1, 1]) { poly(c, d.d, k * w * .5, y0 + .3, k * f, y0 + .02, k * f, y0 - .12, k * w * .3, y0 + .04); }
  line(c, dk, .085, -ax, ay, -w * .6, ay - .05); line(c, dk, .085, ax, ay, w * .6, ay - .05);
  c.fillStyle = flash ? '#fff' : d.d; rcBody(c, w, y0, y1, by); c.fill();
  c.save(); rcBody(c, w, y0, y1, by); c.clip(); rect(c, col, -w * .55, y0, w * 2, y1 - y0); rect(c, '#ffffff70', w * .3, y0, w * .28, y1 - y0);
  if (slim) { rect(c, '#e23d3d', -1, .56, 2, 1); rect(c, dk, -1, .5, 2, .07); rect(c, '#e23d3d', -1, -.5, 2, .09); }
  else { rect(c, dk, -1, i === 5 ? .3 : .16, 2, i === 5 ? .16 : .13); rect(c, '#bff1ff', w * .1, i === 5 ? .33 : .18, w * .7, .07); if (tier > 3) rect(c, '#fff6e6', -1, y0 + .14, 2, .06); }
  c.restore();
  if (i === 5) poly(c, '#ffe066', .07, .24, -.12, .01, -.01, .01, -.07, -.24, .13, .05, .02, .05);
  if (i === 7) poly(c, '#22360a', -.09, .06, 0, -.04, .09, .06, .09, -.03, 0, -.13, -.09, -.03);
  rcRotor(c, -ax, ay, r, t); rcRotor(c, ax, ay, r, t + .5); if (Math.sin(t * 9) > 0) disc(c, '#ff4d3d', 0, y0 + .1, .04);
}
function rcDraw(c, i, tier, t, flash, ammo, posed) {             // posed: on a card or in the win dialog, where nothing turns it
  c.save();
  if (posed) {
    const one = (x, y, k) => { c.save(); c.translate(x, y); c.rotate(-1.12); for (const u of [-.16, 0, .16]) { c.globalAlpha = u ? .35 : .6; line(c, u ? '#ffffff' : DR[i].c, u ? .03 : .08, u, -.62 * k, u, -.62 * k - (u ? .35 : .55)); } c.globalAlpha = 1; c.scale(k, k); rcOne(c, i, tier, t, flash); c.restore(); };
    if (i === 7) { one(-.42, .32, .86); one(-.3, -.36, .86); one(.36, .02, .98); } else one(i === 6 ? .02 : .1, 0, i === 6 ? .98 : 1.2);
  } else rcOne(c, i, tier, t, flash);
  c.restore();
}
plug('drawFront', () => {                                        // streaks behind them and the wind around them
  rcTrails = rcTrails.filter(q => (q.pts = q.pts.filter(p => now - p.t < .3 && p.t <= now)).length); g.lineCap = 'round';
  for (const q of rcTrails) {                                    // one tapered shape, so that the parts do not show
    const l = q.pts, n = l.length, a = l[0], z = l[n - 1], f = cl((Math.max(...l.map(p => p.v)) - 9) / 20, 0, 1), age = cl(1 - (now - z.t) / .3, 0, 1); if (n < 3 || !f || Math.hypot(z.x - a.x, z.y - a.y) < .5) continue;
    for (const [col, w, o] of [[q.c, q.w, 'b8'], ['#ffffff', q.w * .35, 'd8']]) {
      const gd = g.createLinearGradient(a.x, a.y, z.x, z.y); gd.addColorStop(0, col + '00'); gd.addColorStop(1, col + o); g.fillStyle = gd; g.globalAlpha = f * age; g.beginPath(); const back = [];
      l.forEach((p, i) => { const b = l[Math.max(0, i - 1)], c = l[Math.min(n - 1, i + 1)], m = Math.hypot(c.x - b.x, c.y - b.y) || 1, k = w * i / (n - 1), x = -(c.y - b.y) / m * k, y = (c.x - b.x) / m * k; i ? g.lineTo(p.x + x, p.y + y) : g.moveTo(p.x, p.y); back.push([p.x - x, p.y - y]); });
      back.reverse().forEach(b => g.lineTo(...b)); g.closePath(); g.fill();
    }
  }
  if (!calm) for (const d of drones) if (DR[d.i].rc && !d.dead) { const p = d.b.getPosition(), v = d.b.getLinearVelocity(), n = Math.hypot(v.x, v.y); if (n < 18) continue; const x = v.x / n, y = v.y / n; for (let k = 0; k < 5; k++) { const u = (now * 5 + k * .37) % 1, s1 = [-.75, .5, -.42, .8, .3][k], o = 1.2 - u * 3.6; g.globalAlpha = (1 - Math.abs(u - .5) * 2) * .7 * cl((n - 18) / 14, 0, 1); line(g, '#ffffff', .045, p.x + x * o - y * s1, p.y + y * o + x * s1, p.x + x * (o - n * .035) - y * s1, p.y + y * (o - n * .035) + x * s1); } }
  g.globalAlpha = 1;
});
plug('map', X => { for (const d of drones) if (DR[d.i].rc && !d.dead) { const x = X(d.b.getPosition().x), v = d.b.getLinearVelocity().x, k = v < -2 ? -1 : 1; poly(mg, DR[d.i].c, x + 6 * k, 11, x - 3 * k, 7.5, x - 3 * k, 14.5); if (Math.abs(v) > 12) rect(mg, DR[d.i].c + '99', k > 0 ? x - 12 : x + 3, 10.3, 9, 1.4); } });

/* ---------- stage start, keys ---------- */
plug('build', () => { rcTrails = []; rcClock = 0; rcTold = false; });
plug('step', dt => { rcClock += dt; if (rcTold || rcClock < 9) return; const d = DR.find(q => q.rc && q.lv === level); if (!d) { rcTold = true; return; } if ($('tip').hidden) { rcTold = true; tip('درون سباق جديدة: ' + d.n + '. ' + d.info, 6); } });
plug('key', k => { if (!/^Digit[789]$/.test(k)) return false; audio(); launch(+k[5] - 2); return true; });
Object.assign(self.__game, {rcBonus, rcSuits, rcNear, rcNext, rcTrails: () => rcTrails, punch, coming, ptr});
