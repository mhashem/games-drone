'use strict';
/* ---------- stages 21 to 40: the enemy evolves ----------
   New kinds (heavy and light tanks, anti-air, mortar, howitzer, rocket truck), accuracy and damage by type,
   shells on our base, and the two answers to them: the dome (stops shells in the air) and the counter-battery radar (shows who fired).
   Fields of an enemy used here: arty = shells the base, soft = the armour factor of a drone does not apply, gr = health per stage,
   siege = damage to the base from close, fit = best drones in order, rev = revealed by the radar until, go = left alone, comes closer. */
Object.assign(EN, {
  heavy: {hp: 1100, sp: 1.15, pts: 220, w: 6.8, h: 3.1, rate: [1.5, 2.2], veh: 1, gr: .05, siege: 12, fit: [4, 1, 3]},
  light: {hp: 280, sp: 3.9, pts: 80, w: 4.4, h: 2, rate: [.6, 1], veh: 1, siege: 4, fit: [1, 4, 3]},
  aa: {hp: 200, sp: 2.6, pts: 110, w: 4.8, h: 2.3, rate: [.22, .34], veh: 1, gr: .06, siege: 2, reach: 26, fit: [3, 1, 4]},
  fmort: {hp: 90, sp: 2.4, pts: 90, w: 2.4, h: 1.6, rate: [2.9, 3.5], veh: 1, soft: 1, arty: 1, gr: .06, fit: [2, 0, 4]},
  fhow: {hp: 400, sp: 2.6, pts: 160, w: 6.2, h: 2.9, rate: [4.4, 5.2], veh: 1, arty: 1, gr: .06, fit: [1, 4, 3]},
  frock: {hp: 260, sp: 3.2, pts: 180, w: 6.2, h: 2.7, rate: [10, 12], veh: 1, arty: 1, gr: .06, fit: [1, 3, 4]}});
Object.assign(NAME, {heavy: 'دبابة تقيلة', light: 'دبابة خفيفة', aa: 'مضاد طيران', fmort: 'هاون', fhow: 'مدفع', frock: 'راجمة'});
Object.assign(RANK, {heavy: 50, light: 36, aa: 48, fmort: 46, fhow: 52, frock: 54});
Object.assign(DEF, {
  dome: {lv: 24, own: 1, x: 3.9, y: 2.95, n: 'القبّة', info: 'بتوقّع قذايف وصواريخ العدو بالجو، بس مش كلها'},
  radar: {lv: 29, own: 1, x: -.25, y: 2.95, n: 'رادار المدافع', info: 'بس يضرب مدفع، بيبيّنلك وين هوّي'}});
const foBoost = {dome: 0, radar: 0};                              // steps bought in the base: each one is +20%
const foKINDS = ['heavy', 'light', 'aa', 'fmort', 'fhow', 'frock'];
/* accuracy and damage to our drones, from stage 21 on. An rpg always takes 5 (step() in game.js) */
const foAIM = {rifle: .3, shield: .3, rpg: .25, jeep: .35, light: .35, tank: .25, heavy: .2, boss: .4, aa: .5};
const foDMG = {rifle: 1, shield: 1, rpg: 5, jeep: 2, light: 2, tank: 3, heavy: 6, boss: 4, aa: 2};
/* shelling. foRate = damage to the base per second (medium) when every gun of the stage fires and nobody answers: the base lasts 60 to 90 s.
   With a dome there is more fire, for the share that it stops; what the player buys for it (foBoost) is a real gain. The guns of a stage share it by weight, so each one that falls takes its share away. */
let foRate = () => guns.dome ? 1.15 / (1 - .53 * (1 + .07 * (guns.dome.tier - 1))) : 1.3, foW = {fmort: 1, fhow: 1.5, frock: 1.7}, foSALVO = 6;
const foDome = q => ({p: Math.min(.9, .55 * (1 + .07 * (q.tier - 1)) * (1 + .2 * foBoost.dome)), cd: 1.5 / ((1 + .12 * (q.tier - 1)) * (1 + up.def * .25) * (1 + .2 * foBoost.dome)), r: 25});
const foShow = q => (3.2 + .5 * (q.tier - 1)) * (1 + .2 * foBoost.radar);   // seconds a gun stays revealed
const foEye = () => Math.min(24, 27 * (stage(level).eye || 1) - 4);         // where the base itself sees
let foShells = [], foInts = [], foWrecks = [], foBooms = [], foBags = {}, foSum = 0, foLone = 0, foHint = 0, foAcc = {}, foDomeS = {t: 0, h: 0};

plug('build', L => {
  foShells = []; foInts = []; foWrecks = []; foBooms = []; foBags = {}; foLone = 0; foHint = 0; foAcc = {}; foDomeS = {t: 0, h: 0};
  const M = stage(L); foSum = (M.fm || 0) * foW.fmort + (M.fh || 0) * foW.fhow + (M.fr || 0) * foW.frock;
  if (foTIPS[L]) hint(foTIPS[L], 6, 5);
});
const foTIPS = {
  23: 'هاون! قاعد بعيد وعم يقصف القاعدة. كشفو وابعتلو نحلة أو عنقود',
  24: 'دبابات تقيلة! درعها قوي من قدّام، اضربها من فوق بالصقر',
  27: 'مضاد طيران! بيوقّع الدرونز والطيارات بسرعة. ابعتلو الشبح',
  28: 'مدافع بعيدة عم تقصف من آخر الساحة. طيّر الهيرون لعندها',
  33: 'راجمة صواريخ! بتضرب 6 وبتغيّر محلها. الحقها بسرعة'};

/* ---------- who comes, and when ---------- */
plug('wave', (M, add, q, squads, L) => {
  if (L < 21) return;
  for (const k of ['light', 'heavy']) { foAcc[k] = (foAcc[k] || 0) + (M[k] || 0); while (foAcc[k] > .999) { foAcc[k]--; add(k, 1.4); } }
  const put = (list, from) => list.forEach((k, i) => { if (q === Math.min(squads - 1, from + Math.floor(i * (squads - from - 1) / list.length))) add(k, 1.2); });
  const many = (k, n) => Array(n || 0).fill(k);
  put([...many('fmort', M.fm), ...many('fhow', M.fh), ...many('frock', M.fr)], 1); put(many('aa', M.aa), 2);
});

/* ---------- accuracy and armour ---------- */
function foRoll(k, p = foAIM[k]) {                               // its own bag of 20 per kind: the rate is exact over every 20 shots
  let b = foBags[k]; if (!b?.length) { const n = Math.round(p * 20); b = foBags[k] = Array.from({length: 20}, (_, i) => +(i < n)); for (let i = 19; i > 0; i--) { const j = R() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } }
  return b.pop();
}
plug('aim', e => level > 20 && foAIM[e.kind] ? [foRoll(e.kind), foDMG[e.kind]] : undefined);
plug('armor', (e, x, y) => e.kind === 'heavy' && x < e.x - e.w * .25 && y < e.h ? .5 : 1);

/* ---------- guns: drive to their place, then shell the base, whether we see them or not ---------- */
const foSpot = e => e.kind === 'fmort' ? rr(42, 48) : WORLD - (e.kind === 'fhow' ? 25 : 40) + rr(-3, 3);
const foPos = (q, u = q.u) => ({x: lerp(q.x0, q.x1, u), y: lerp(q.y0, q.y1, u) + 4 * q.pk * u * (1 - u)});
function foFire(e) {
  const k = e.kind, live = ens.reduce((a, q) => a + (foW[q.kind] || 0), 0), n = k === 'frock' ? foSALVO : 1, far = e.x / (k === 'frock' ? 42 : 38);
  const dmg = Math.min(9, foRate() * foW[k] / Math.max(foSum, live) * (e.rate[0] + e.rate[1]) / 2 / n) * DIFF[diff].dmg * (n > 1 ? .82 : 1), x1 = rr(.5, 8.5);
  const m = k === 'fmort' ? [e.x - .5, 1.5] : k === 'fhow' ? [e.x - 3.4, 4.6] : [e.x - 1.6, 3.8];
  foShells.push({k, e, dmg, x0: m[0], y0: m[1], x1, y1: x1 < 7 ? 2.8 : 1, u: 0, T: k === 'fmort' ? 3 : cl(far, 2.4, 5.2), pk: k === 'fmort' ? 9 : k === 'fhow' ? 8.6 : 7.8});
  e.kick = .3; for (let i = 0; i < 4; i++) P('smoke', m[0], m[1], rr(-2, .5), rr(.5, 2), rr(.6, 1.1), .5); P('flash', m[0], m[1], 0, 0, .07, k === 'fmort' ? .7 : 1.1);
  if (k === 'frock') sfx.rocket(); else { hiss(.35, 700, .3); tone(110, 40, .25, .3); }
  if (guns.radar) e.rev = Math.max(e.rev || 0, now + foShow(guns.radar)); else if (!seen(e)) foHint = 1.6;
}
function foDrive(e, dt) {                                        // true once it stands in its place, or at the wall: plug('line', e => x) says how far it may go
  const d = Math.max(e.gx, ...run('line', e)) - e.x; if (Math.abs(d) < .15) { e.walk = 0; return true; }
  e.walk = 1; e.st = 'march'; e.dir = Math.sign(d); e.x += Math.sign(d) * Math.min(Math.abs(d), e.sp * e.v * dt); e.ph -= Math.sign(d) * dt * (e.soft ? 7.5 : e.sp * 1.6); return false;
}
function foGun(e, dt) {
  e.gx ??= foSpot(e); e.kick = (e.kick || 0) - dt;
  if (e.sal) { if ((e.nx -= dt) <= 0) { foFire(e); e.nx = .28; if (!--e.sal && !e.go) { const d = pick([-1, 1]) * rr(4, 7), x = e.x + d; e.gx = x < WORLD - 48 || x > WORLD - 32 ? e.x - d : x; } }   // at the edge of its ground it turns round: it never stays where it fired
    return; }
  if (!foDrive(e, dt)) { e.cd = Math.max(e.cd, 1.4); return; }
  e.st = 'gun'; if (e.cd > 0) return;
  e.cd = rr(...e.rate); if (e.kind === 'frock') { e.sal = foSALVO; e.nx = 0; } else foFire(e);
}
/* anti-air: walks behind the front and shoots everything of ours that flies, as high as the heron */
function foAA(e, dt) {
  e.gx ??= Math.min(WORLD, rr(31, 38)); e.kick = (e.kick || 0) - dt; const set = foDrive(e, dt);
  let near = null, nd = e.reach; for (const d of [...drones, ...spotters().map(q => q.o)]) { if (!d?.b || d.dead || d.gone) continue; const p = d.b.getPosition(), q = Math.hypot(p.x - e.x, p.y - 2), lim = d.i === 3 ? 13 : e.reach * (DR[d.i]?.lim ?? 19) / 19; if (p.x > 6 && q < nd && q < lim) { near = d; nd = q; } }   // small and fast ones are noticed later, as by the others
  e.see = near ? e.see + dt * (DR[near.i]?.nt ?? 1) : 0;
  if (near) { const p = near.b.getPosition(); e.aim = Math.atan2(p.y - 2.2, p.x - e.x); } else e.aim = lerp(e.aim, Math.PI - .7, .08);
  if (e.cd > 0) return;
  e.twin = !e.twin; const o = e.twin ? .16 : -.16, mx = e.x + .7 + Math.cos(e.aim) * 1.9 - Math.sin(e.aim) * o, my = 2.2 + Math.sin(e.aim) * 1.9 + Math.cos(e.aim) * o;
  if (near && e.see > .3) { const p = near.b.getPosition(); if (ray(mx, my, p.x, p.y).f < .97) { e.cd = .3; return; } shoot(e, mx, my, near); e.kick = .06; e.cd = rr(...e.rate); }
  else if (!near && set && e.x < 26) { e.cd = rr(1, 1.8); P('flash', mx, my, 0, 0, .06, .6); sfx.gun(); if (ask('siege', e, DIFF[diff].dmg * push(level, 'dmg') * e.siege)) return; base = Math.max(0, base - DIFF[diff].dmg * push(level, 'dmg') * e.siege); P('spark', rr(3, 7), rr(.6, 3), rr(-2, 4), rr(2, 6), .4, .06); if (base <= 0) lose(); }
}
plug('foe', (e, dt) => { if (e.arty) { foGun(e, dt); return true; } if (e.kind === 'aa') { foAA(e, dt); return true; } });

/* ---------- shells in the air, the dome, the radar ---------- */
function foLand(q) {
  const p = foPos(q, 1); base = Math.max(0, base - q.dmg); if (!calm) shake = Math.min(1, shake + .16);
  P('flash', p.x, p.y, 0, 0, .09, 1.1); P('ring', p.x, p.y, 0, 0, .3, 1.7); for (let i = 0; i < 9; i++) P('fire', p.x, p.y, rr(-4, 4), rr(1, 6), rr(.25, .5), .4); for (let i = 0; i < 5; i++) P('smoke', p.x, p.y, rr(-1.5, 1.5), rr(1, 2.4), rr(.8, 1.6), .55); for (let i = 0; i < 6; i++) P('spark', p.x, p.y, rr(-8, 8), rr(3, 10), .5, .07);
  hiss(.4, 1500, .45); tone(120, 36, .3, .4);
  for (const d of [...drones]) { const c = d.b.getPosition(); if (!d.dead && Math.hypot(c.x - p.x, c.y - p.y) < 1.7) { damage(d, 1); stat.h--; } }   // not a shot at the drone: the hit rate on the end screen stays honest
  if (base <= 0) lose();
}
function foSky(dt) {
  const D = guns.dome, S = D && foDome(D); if (D) { D.cd -= dt; D.fl = (D.fl || 0) - dt; }
  for (const q of [...foShells]) {
    q.u += dt / q.T; if (q.gone) continue;
    if (q.u >= 1) { q.gone = 1; foLand(q); if (state !== 'play') return; continue; }
    const p = foPos(q); if (q.k !== 'fmort' && R() < .6) P('smoke', p.x, p.y, 0, .3, .5, q.k === 'frock' ? .2 : .13);
    if (!D || D.cd > 0 || q.tried || Math.hypot(p.x - D.x, p.y - D.y) > S.r || q.u < .3) continue;
    let w = 0, c; for (let i = 0; i < 4; i++) { c = foPos(q, Math.min(1, q.u + w / q.T)); w = Math.max(.3, Math.hypot(c.x - D.x, c.y - D.y) / 40); }   // where the two meet
    if (q.u + w / q.T > .97) continue;
    q.tried = 1; D.cd = S.cd; D.fl = .15; foDomeS.t++; const hit = foRoll('dome', S.p) === 1; foInts.push({q, hit, t: 0, w, x0: D.x, y0: D.y + 1, x1: c.x, y1: c.y}); sfx.rocket();
  }
  for (const m of [...foInts]) {
    m.t += dt; const u = Math.min(1, m.t / m.w); m.x = lerp(m.x0, m.x1, u); m.y = lerp(m.y0, m.y1, u) + 1.4 * u * (1 - u); P('smoke', m.x, m.y, 0, .2, .45, .14);
    if (u < 1) continue; foInts.splice(foInts.indexOf(m), 1);
    if (!m.hit) { P('smoke', m.x, m.y, 0, .5, .7, .4); continue; }
    m.q.gone = 1; foDomeS.h++; P('flash', m.x, m.y, 0, 0, .1, 1); P('ring', m.x, m.y, 0, 0, .35, 1.8); for (let i = 0; i < 10; i++) P('fire', m.x, m.y, rr(-4, 4), rr(-4, 4), rr(.2, .5), .35); for (let i = 0; i < 6; i++) P('spark', m.x, m.y, rr(-7, 7), rr(-3, 7), .5, .06); hiss(.3, 2200, .35);
  }
  foShells = foShells.filter(q => !q.gone);
}
plug('step', dt => {
  foHint -= dt;
  foSky(dt); if (state !== 'play') return;
  for (const e of ens) {
    if (e.rev > now) e.seen = Math.max(e.seen || 0, Math.min(now + .7, e.rev));
    if (!e.said && foKINDS.includes(e.kind) && seen(e)) { e.said = 1; if (!e.soft) pop(e.x, e.h + 2, NAME[e.kind] + '!', '#ffd166', 1.1); }
  }
  for (const b of [...foBooms]) if ((b.t -= dt) <= 0) { foBooms.splice(foBooms.indexOf(b), 1); blast(b.x, 1.2, b.r, 45); }
  for (const w of foWrecks) { w.t -= dt; if (w.t > 6 && R() < dt * 5) P('smoke', w.x + rr(-1, 1), 1.2, rr(-.2, .2), 1.4, rr(1, 1.8), .5); } foWrecks = foWrecks.filter(w => w.t > 0);
  // no stage may stall: guns that are left alone come to where the base sees them, sooner if nobody found them
  const out = ens.filter(e => !e.eb);
  if (out.length && !queue.length && out.every(e => e.arty || e.kind === 'aa')) {
    foLone += dt * (out.some(seen) ? 1 : 2);
    if (foLone > 50 && out.some(e => !e.go)) { for (const e of out) if (!e.go) { e.go = 1; e.sal = 0; e.gx = foEye() - rr(0, 2.5); } tip('اللي ضلّوا عم يقرّبوا عالقاعدة', 4); }
  } else foLone = 0;
});

/* ---------- what is left of them ---------- */
plug('wreck', (e, x, y) => {
  if (!foKINDS.includes(e.kind)) return;
  foWrecks.push({kind: e.kind, x: e.x, t: 22, ph: e.ph, aim: e.kind === 'aa' ? Math.PI - .2 : e.aim}); if (foWrecks.length > 8) foWrecks.shift();
  if (e.soft) { for (const k of [-.7, .7]) ragdoll({...e, x: e.x + k, y: 0, kind: 'rifle'}, x, y ?? 1); for (let i = 0; i < 3; i++) debris(e.x, .6, rr(.2, .6), .16, '#2c2926', rr(-5, 5), rr(4, 9)); foBooms.push({x: e.x, t: .2, r: 2}); return true; }
  const c = foPAL[e.kind]; for (let i = 0; i < (e.kind === 'heavy' ? 11 : 7); i++) debris(e.x + rr(-e.w, e.w) / 2.6, rr(.4, e.h), rr(.4, 1.3), rr(.25, .55), i % 3 ? c[0] : '#2c2926', rr(-7, 7), rr(4, 12));
  foBooms.push({x: e.x, t: .16, r: e.kind === 'heavy' ? 4.5 : e.kind === 'frock' ? 5 : 3}); return true;
});

/* ---------- drawing: origin on the ground, they face left ---------- */
const foPAL = {heavy: ['#4d5560', '#68727f', '#333a43'], light: ['#8b7f4c', '#aa9d64', '#5d5533'], aa: ['#5f6b4b', '#7f8d64', '#3d4632'], fmort: ['#66704a', '#454d35', '#33392a'], fhow: ['#6b5f48', '#8c7e61', '#453d2e'], frock: ['#56674f', '#74876a', '#36422f']};
function foArt(e, dead) {                                        // e: kind, ph, aim, flash, kick, sal
  const k = e.kind, [A0, B0, D0] = foPAL[k], F = e.flash > 0, A = dead ? '#2f292c' : F ? '#fff' : A0, B = dead ? '#3d3538' : B0, D = dead ? '#1f1b1e' : D0, ph = e.ph || 0, re = e.kick > 0 ? e.kick : 0, K = '#241f24';
  const track = (w, h, n) => { rnd(g, '#2a2628', -w / 2, 0, w, h, h * .48); const r = h * .36; for (let i = 0; i < n; i++) wheel(-w / 2 + r * 1.5 + i * (w - r * 3) / (n - 1), r, -ph); g.strokeStyle = '#4b4548'; g.lineWidth = .1; g.setLineDash([.18, .14]); g.lineDashOffset = -ph * .4; g.beginPath(); g.roundRect(-w / 2 + .04, .04, w - .08, h - .08, h * .44); g.stroke(); g.setLineDash([]); };
  if (k === 'heavy') {
    track(6.5, 1.05, 7); poly(g, A, -3.5, 1.05, -2.6, 1.8, 3.1, 1.8, 3.4, 1, -3.2, .8); poly(g, B, -2.6, 1.8, 3.1, 1.8, 3.16, 1.62, -2.82, 1.62);
    for (let i = 0; i < 6; i++) { rnd(g, D, -3.02 + i * 1.02, .5, .94, .62, .06); rect(g, B, -2.96 + i * 1.02, 1.0, .82, .08); }   // side skirts
    rnd(g, D, -5.6 + re, 2.22, 4.2, .28, .06); rnd(g, K, -5.9 + re, 2.12, .7, .48, .08); rnd(g, D, -3.6 + re, 2.16, .7, .4, .1);
    poly(g, A, -2.3, 1.8, -1.9, 2.8, 1.6, 2.95, 2.3, 1.8); poly(g, B, -1.9, 2.8, 1.6, 2.95, 1.66, 2.78, -1.96, 2.62); for (let i = 0; i < 3; i++) poly(g, D, -2.15 + i * .62, 1.95, -1.98 + i * .62, 2.45, -1.5 + i * .62, 2.45, -1.65 + i * .62, 1.95);
    rect(g, dead ? D : '#d8344a', .5, 2.05, .9, .22); rnd(g, D, .2, 2.88, .9, .3, .08); line(g, K, .05, 1.9, 2.4, 2.3, 4);
    if (!dead) { g.save(); g.translate(.6, 3.2); g.rotate(e.aim ?? 3.14); rnd(g, K, -.25, -.09, 1.1, .18, .05); g.restore(); }
  } else if (k === 'light') {
    track(4.1, .72, 5); poly(g, A, -2.3, .68, -1.5, 1.16, 1.9, 1.16, 2.1, .62, -2, .55); poly(g, B, -1.5, 1.16, 1.9, 1.16, 1.95, 1.02, -1.75, 1.02);
    rnd(g, D, -3.2 + re, 1.44, 2.6, .13, .04); poly(g, A, -.95, 1.16, -.6, 1.82, .75, 1.82, 1.15, 1.16); poly(g, B, -.6, 1.82, .75, 1.82, .82, 1.7, -.66, 1.7); rect(g, dead ? D : '#d8344a', .1, 1.32, .42, .24); disc(g, dead ? D : '#ffe08a', -2, .82, .09, .12); line(g, K, .04, .9, 1.7, 1.3, 3);
    if (!dead) { g.save(); g.translate(0, 1.95); g.rotate(e.aim ?? 3.14); rnd(g, K, -.2, -.07, .85, .14, .04); g.restore(); }
  } else if (k === 'fhow') {
    track(5.6, .95, 6); poly(g, A, -3, .95, -2.4, 1.5, 2.9, 1.5, 3, .85); poly(g, B, -2.4, 1.5, 2.9, 1.5, 2.94, 1.34, -2.56, 1.34);
    g.save(); g.translate(-.2, 2.2); g.rotate(2.5); rnd(g, D, .2 - re * 2, -.14, 4.1, .28, .07); rnd(g, K, 4 - re * 2, -.24, .6, .48, .08); rnd(g, D, .6 - re, -.24, 1.1, .48, .1); g.restore();   // long barrel, always up
    poly(g, A, -.9, 1.5, -.5, 2.8, 2.6, 2.9, 2.85, 1.5); poly(g, B, -.5, 2.8, 2.6, 2.9, 2.64, 2.72, -.56, 2.62); rect(g, D, .7, 1.75, 1.3, .7); rect(g, dead ? D : '#d8344a', 2.15, 1.9, .35, .5); poly(g, D, 2.8, .9, 3.5, .1, 3.7, .1, 3.05, 1.2);
  } else {
    if (k === 'fmort') {
      rnd(g, D, .75, 0, .8, .42, .05); rect(g, dead ? D : '#c9a03c', .8, .28, .7, .06); line(g, K, .07, -.2, .05, -.02, .8); line(g, D, .24, .3, .1, -.42, 1.4 - re * .5); line(g, K, .1, .3, .1, -.42, 1.4 - re * .5); disc(g, K, .3, .06, .34, .08); if (dead) return;
      const run = e.walk; for (const [x, f, o] of [[-1, 1, 0], [1.75, -1, 2]]) {         // two soldiers: one feeds the tube, one aims
        const a = run ? Math.sin(ph + o) * .34 : .14, b = run ? 0 : f > 0 ? -.35 : -.12, arm = run ? .3 : f > 0 ? (re > 0 ? .1 : .75) : .15;
        for (const [q, c] of [[-a, B], [a, A]]) line(g, c, .2, x, .8 + b, x + q * .8 - (run ? 0 : f * .12), .42 + b * .3, x + q, .1);
        rnd(g, A, x - .25, .76 + b, .5, .72, .13); rnd(g, B, x - .27, .92 + b, .54, .34, .06); disc(g, '#e0a57e', x + f * .05, 1.66 + b, .17); g.fillStyle = B; g.beginPath(); g.arc(x, 1.7 + b, .235, 0, 3.14); g.fill(); rect(g, '#d8344a', x - .2, 1.74 + b, .4, .06); line(g, A, .15, x, 1.35 + b, x + f * .35, 1.2 + b, x + f * .55, 1.2 + b + arm * .5);
      }
      return;
    }
    // trucks: cab on the left, bed on the right
    rect(g, D, -3, .52, 5.9, .26); poly(g, A, -3.1, .62, -3.1, 1.35, -2.7, 2.15, -1.5, 2.15, -1.5, .62); poly(g, dead ? D : '#a9d6e6', -2.92, 1.36, -2.62, 1.98, -2.05, 1.98, -2.05, 1.36); rect(g, B, -3.1, .95, 1.6, .1); disc(g, dead ? D : '#ffe08a', -3.05, .82, .09, .13);
    rnd(g, A, -1.35, .72, 4.25, .42, .06); rect(g, B, -1.35, 1.04, 4.25, .1); for (const x of k === 'aa' ? [-2.3, 1.1, 2.1] : [-2.3, .9, 2.05]) wheel(x, .48, -ph);
    if (k === 'aa') {
      poly(g, D, .2, 1.1, 1.2, 1.1, 1, 1.9, .4, 1.9); g.save(); g.translate(.7, 2.2); g.rotate(e.aim ?? 2.4); const q = re > 0 ? .14 : 0;
      rnd(g, A, -.6, -.36, 1.1, .72, .14); rnd(g, B, -.5, -.3, .5, .6, .1); for (const y of [-.2, .16]) { rnd(g, K, .4 - q, y - .06, 1.75, .13, .04); rnd(g, D, .4, y - .1, .55, .2, .05); rnd(g, K, 1.95 - q, y - .1, .25, .2, .04); } g.restore();
      line(g, K, .08, 2.55, 1.1, 2.55, 2.1); g.save(); g.translate(2.55, 2.2); g.scale(dead ? .5 : Math.cos(now * 3), 1); poly(g, B, -.45, -.1, .45, -.1, .35, .32, -.35, .32); g.restore();
    } else {
      line(g, D, .24, 1.7, 1.1, .4, 2); g.save(); g.translate(1.9, 1.25); g.rotate(2.55); rnd(g, A, -.2, -.55, 3.7, 1.1, .1); rnd(g, B, -.2, .3, 3.7, .2, .06); rect(g, D, .7, -.55, .14, 1.1); rect(g, D, 2.4, -.55, .14, 1.1);
      const left = dead ? 0 : e.sal || (e.cd > 3 ? 0 : 6); for (let i = 0; i < 3; i++) { const on = left > i * 2; rnd(g, K, 3.2, -.46 + i * .33, .42, .25, .05); if (on) poly(g, '#d8344a', 3.55, -.44 + i * .33, 3.9, -.335 + i * .33, 3.55, -.23 + i * .33); } g.restore();
    }
  }
}
function foDraw(e) {
  g.save(); g.translate(e.x, 0); if (e.dir > 0 && e.walk && e.soft) g.scale(-1, 1); disc(g, '#00000038', 0, 0, e.w * .56, .14); foArt(e); g.restore();
  if (e.hp < e.max) { rect(g, '#00000066', e.x - 1.3, e.h + 1.05, 2.6, .2); rect(g, '#ff6b35', e.x - 1.3, e.h + 1.05, 2.6 * Math.max(0, e.hp / e.max), .2); }
}
plug('drawFoe', e => { if (!foKINDS.includes(e.kind)) return; foDraw(e); return true; });
const foOn = (x, m = 6) => x > cam - m && x < cam + viewW + m;
plug('drawBack', () => {
  for (const w of foWrecks) if (foOn(w.x)) { g.save(); g.globalAlpha = Math.min(1, w.t / 3); g.translate(w.x, -.08); g.rotate(w.kind === 'fmort' ? 0 : -.03); foArt(w, true); g.restore(); }
  const D = guns.dome, q = guns.radar;
  if (D) {                                                       // a box of eight tubes, tilted at the enemy
    g.save(); g.translate(D.x, D.y); poly(g, '#2a1f33', -.7, 0, .7, 0, .4, .45, -.4, .45); g.translate(0, .5); g.rotate(.95); rnd(g, '#e9edf2', -.15, -.55, 1.5, 1.1, .12); rnd(g, '#9aa7b8', -.15, -.55, .35, 1.1, .1);
    for (let i = 0; i < 3; i++) { rnd(g, '#2a1f33', 1.15, -.44 + i * .32, .3, .24, .05); disc(g, D.cd > 0 ? '#4a3a55' : '#5ce0c0', 1.38, -.32 + i * .32, .07); } if (D.fl > 0) disc(g, '#fff0b0', 1.8, 0, .5, .4); g.restore();
  }
  if (q) {
    g.save(); g.translate(q.x, q.y); line(g, '#2a1f33', .16, 0, 0, 0, 1.9); line(g, '#2a1f33', .08, -.4, 0, 0, .9, .4, 0); g.translate(0, 2.2); const a = Math.cos(now * 2.2); g.scale(Math.abs(a) < .18 ? .18 : a, 1);
    rnd(g, '#e9edf2', -.72, -.42, 1.44, .84, .18); for (let i = -1; i < 2; i++) rect(g, '#9aa7b8', i * .4 - .03, -.38, .06, .76); rect(g, '#5ce0c0', -.6, -.03, 1.2, .06); g.restore();
  }
});
plug('drawFront', () => {
  if (state === 'menu' || state === 'lost') return;
  for (const e of ens) if (e.rev > now && foOn(e.x)) {           // shown through the dust, with a mark that shrinks onto it
    const a = Math.min(1, (e.rev - now) * 2), t = now * 1.3 % 1, r = e.w / 2 + .9, y = e.h / 2;
    g.save(); g.globalAlpha = a; if (!vis.some(v => e.x > v[0] && e.x < v[1])) foDraw(e); mark(e.x, y, r, '#ff4d3d'); g.globalAlpha = a * (1 - t); g.lineWidth = .09; g.strokeStyle = '#ff4d3d'; g.beginPath(); g.arc(e.x, y, r + 2.2 * t, 0, 6.29); g.stroke(); g.restore();
  }
  for (const q of foShells) { const p = foPos(q); if (!foOn(p.x, 2)) continue; const z = foPos(q, q.u + .01), a = Math.atan2(z.y - p.y, z.x - p.x); g.save(); g.globalAlpha = guns.radar ? 1 : cl((q.u - .12) / .15, 0, 1);   // without a radar the start of the arc stays hidden
    g.translate(p.x, p.y); g.rotate(a);
    if (q.k === 'frock') { rnd(g, '#fff6e6', -.75, -.11, 1.2, .22, .06); poly(g, '#d8344a', .4, -.13, .8, 0, .4, .13); disc(g, '#ffb347', -1, 0, .32, .14); }
    else { const w = q.k === 'fhow' ? 1.25 : 1; disc(g, '#ffd16655', 0, 0, .6 * w, .42 * w); poly(g, '#241f24', -.55 * w, -.2, -.2, 0, -.55 * w, .2); disc(g, '#241f24', 0, 0, .4 * w, .19 * w); rect(g, '#d8344a', .02, -.17 * w, .1, .34 * w); }
    g.restore(); }
  for (const m of foInts) if (m.x !== undefined) { const a = Math.atan2(m.y1 - m.y0, m.x1 - m.x0); g.save(); g.translate(m.x, m.y); g.rotate(a); rnd(g, '#e9edf2', -.6, -.09, 1, .18, .06); poly(g, '#5ce0c0', .35, -.1, .65, 0, .35, .1); disc(g, '#9ff5e2', -.75, 0, .24, .12); g.restore(); }
});
plug('map', (X, h) => {
  for (const e of ens) if (e.rev > now) { const r = 5 + now * 1.3 % 1 * 4; mg.strokeStyle = '#ff4d3d'; mg.lineWidth = 1.6; mg.beginPath(); mg.arc(X(e.x), h - 12.5, r, 0, 6.29); mg.stroke(); }
  if (foHint > 0) { const x = X(WORLD + 3), k = .45 + .55 * Math.abs(Math.sin(now * 9)); mg.globalAlpha = k * Math.min(1, foHint * 2); poly(mg, '#ff4d3d', x + 6, h / 2, x - 2, h / 2 - 6, x - 2, h / 2 + 6); poly(mg, '#ff4d3daa', x - 4, h / 2, x - 12, h / 2 - 6, x - 12, h / 2 + 6); mg.globalAlpha = 1; }   // only the direction
});
Object.assign(self.__game, {foBoost, foAIM, foDMG, foW, foTIPS, foKINDS, foSALVO, foRate, foDome, foShow, foEye, foRoll, foFire, foPos, EN, NAME, RANK, punch, command, armor, build});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({
  get foShells() { return foShells; }, get foInts() { return foInts; }, get foWrecks() { return foWrecks; }, get foHint() { return foHint; }, get foLone() { return foLone; }, get foDomeS() { return foDomeS; }, get parts() { return parts; }, get rags() { return rags; }, get tipT() { return tipT; }, set base(v) { base = v; }}));
