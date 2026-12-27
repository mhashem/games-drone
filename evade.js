'use strict';
/* ---------- aircraft that look after themselves: climb, weave, back off, flares; and the most dangerous target first ----------
   For all that flyers() returns (heron, reaper, bayraktar), on every stage, in automatic and manual command. game.js asks here in few places:
   glide() adds up (extra height), wvx and wvy (weave) and goX (where to back off to); sees() uses sharp; command() takes its order from evRank(); draw() uses evY().
   Fields on an aircraft: fl = flares left, fcd = pause before the next burst, pin = stays at its normal height (for tests of other rules). */
const EV = {n: 4, near: 10, cd: 1, rl: 12, reach: 19, top: 26, aaTop: 21, spare: 1.8, climb: 1.8, sink: 3.6, hold: 2, dim: .85, run: 5, hurt: .2};
/* near = metres at which a rocket sets the flares off, rl = seconds to reload one over the base, reach = how far rockets, jeeps and tanks shoot (stepEnemy),
   spare = height above that reach, climb and sink = metres per second: slow enough that the way up is the dangerous part, hold = seconds without danger before it comes down, dim = share of its view left high up,
   run = seconds it backs off from anti-air after losing `hurt` of its health to it */
let evF = [];                                                    // flares in the air: where they are follows from `now` alone, so they keep falling after the stage ends
const evAlt = o => o.alt || HY, evN = o => o.fl ?? EV.n, evHome = o => o.x < (o.pn ? pnBase : MSL.home);
const evReach = e => e.kind === 'aa' || e.eb ? e.reach || 0 : e.kind === 'rpg' || e.veh && !e.arty ? EV.reach : 0;   // 0 = cannot shoot aircraft

/* ---------- the most dangerous first. Used by command() and, through RANK, by the weapons of the reaper and the bayraktar ---------- */
Object.assign(RANK, {aa: 130, frock: 122, fhow: 120, fmort: 116, boss: 108, heavy: 98, tank: 90, light: 80, spy: 76, rpg: 68, jeep: 58, fpv: 48, shield: 30, rifle: 20});
const evHot = e => flyers().some(o => !o.dead && o.foe === e && o.hot > 0);     // it is shooting at one of our aircraft
const evDanger = e => (e.kind === 'fpv' && e.x > 45 ? 26 : RANK[e.kind]) + (evHot(e) ? 40 : 0);
function evRank(es, G) {                                         // [{e, v}] in the order to deal with them. G = the aircraft guards the base
  const at = e => e.x - (e.rev > now ? 60 : 0), all = es.map(e => ({e, v: evDanger(e) + (G ? 0 : (1 - e.x / WORLD) * 40 + (e.x < 24 ? 30 : 0) + (e.rev > now ? 60 : 0))}));
  if (!G) return all.sort((a, b) => !!b.e.focus - !!a.e.focus || b.v - a.v);
  const left = all.sort((a, b) => at(a.e) - at(b.e)), out = left.filter(q => q.e.focus); for (const q of out) left.splice(left.indexOf(q), 1);
  while (left.length) { const x = at(left[0].e); let k = 0; for (let i = 1; i < left.length && at(left[i].e) <= x + 8; i++) if (left[i].v > left[k].v) k = i; out.push(...left.splice(k, 1)); }   // closest first, but the worst of those within 8 m of it
  return out;
}

/* ---------- flight: called by glide() for every living aircraft ---------- */
function evFly(o, dt) {
  o.up ??= 0; const alt = evAlt(o), known = ens.filter(e => evReach(e) && (e.met || e === o.foe && o.hot > 0)); let need = 0;   // an enemy it saw once is not forgotten
  for (const e of known) {
    const r = evReach(e), y = alt + .2 - (e.kind === 'aa' ? 2 : e.y + 1);
    if (Math.hypot(e.x - o.x, y) < r) need = Math.max(need, e.kind === 'aa' ? EV.aaTop : e.y + 1 + EV.reach + EV.spare);
  }
  need = o.pin ? 0 : cl(need - alt, 0, EV.top - alt);
  if (need && need >= o.up - .01) { o.up = need; o.upT = EV.hold; } else if (o.up && (o.upT -= dt) <= 0) { o.up = need; o.upT = EV.hold; }
  o.sharp = 1 - (1 - EV.dim) * cl((o.y - alt - .6) / 5, 0, 1);
  // weave only while somebody shoots: the mean is zero, so it still goes exactly where it is steered
  o.wv = cl((o.wv || 0) + (o.hot > 1.9 && !calm ? dt * 4 : -dt * 2), 0, 1); o.wvx = Math.cos(o.t * 4.4) * 3.4 * o.wv; o.wvy = Math.cos(o.t * 6.1) * 2.6 * o.wv;
  // anti-air reaches it at any height: once hurt, it backs off for a while and returns. The player's hand comes first
  if (o.tx !== o.evTx) { o.evTx = o.tx; o.hand = 4; } o.hand -= dt; o.evHp ??= o.hp;
  if (o.away > 0) { o.away -= dt; if (o.hand > 0 || o.away <= 0) { o.away = 0; o.goX = undefined; o.evHp = o.hp; } return; }
  const f = o.foe; if (o.pin || f?.kind !== 'aa' || f.dead || o.hot <= 0 || o.hand > 0 || o.evHp - o.hp < EV.hurt * o.max) return;
  const h = alt + o.up - 2, w = Math.sqrt(Math.max(1, (f.reach + 2) ** 2 - h * h)); o.goX = cl(f.x + (o.x > f.x + 4 && f.x + w < WORLD - 2 ? w : -w), 6, WORLD - 2); o.away = EV.run;
}

/* ---------- flares ---------- */
function evPos(f, t = now - f.t0) { const k = (1 - Math.exp(-1.7 * t)) / 1.7; return {x: f.x + f.vx * k, y: f.y + f.vy * k - 3.6 * (t - k)}; }   // thrown out, slowed by the air, then falling
function evDrop(o, q) {                                          // q: the rocket that comes at it
  o.fl = evN(o) - 1; o.fcd = EV.cd; const n = Math.hypot(q.x - o.x, q.y - o.y) || 1, set = [];
  for (let i = 0; i < 6; i++) set.push({x: o.x - o.dir * .3, y: o.y - .5, vx: o.vx * .4 + (i % 2 ? 1 : -1) * (2.5 + (i >> 1) * 2.8) + rr(-.6, .6), vy: 4.2 - (i >> 1) * 1.7 + rr(-.5, .5), t0: now + i * .035, T: rr(2.2, 2.8), r: rr(.17, .24)});
  Object.assign(set[0], {vx: o.vx * .4 + (q.x - o.x) / n * 13, vy: (q.y - o.y) / n * 13});   // this one flies at the rocket, so that it bursts well away from the aircraft
  evF.push(...set); q.d = null; q.lure = set[0]; q.t = Math.max(q.t, 1.6);
  hiss(.4, 3200, .22, 'highpass', 900); P('flash', o.x, o.y - .5, 0, 0, .08, .8);
  if (!o.flSaid) { o.flSaid = 1; pop(o.x, o.y + 2.2, 'بلالين حرارية!', '#ffb347', 1.1); }
}
plug('build', () => { evF = []; });
plug('step', dt => {
  evF = evF.filter(f => now - f.t0 < f.T);
  for (const o of flyers()) {
    if (o.dead) continue; o.fcd = (o.fcd || 0) - dt; o.fl = evN(o);
    if (o.fl < EV.n && evHome(o)) { o.frl = (o.frl || 0) + dt; if (o.frl >= EV.rl) { o.frl = 0; o.fl++; } } else o.frl = 0;
  }
  for (const q of [...shots]) {                                  // rockets only: flares do nothing against bullets, nor for a rocket that will miss
    const o = q.d; if (q.rocket && o?.scout && !o.dead && !o.gone && o.fl > 0 && o.fcd <= 0 && Math.hypot(o.x - q.x, o.y - q.y) < EV.near) evDrop(o, q);
    if (!q.lure) continue;
    const p = evPos(q.lure, Math.max(0, now - q.lure.t0)), dx = p.x - q.x, dy = p.y - q.y, n = Math.hypot(dx, dy);
    if (n < q.sp * dt + .4) { shots.splice(shots.indexOf(q), 1); q.lure.T = 0; blast(p.x, p.y, 1.5, 20, false); continue; }
    q.vx = dx / n * q.sp; q.vy = dy / n * q.sp;
  }
});

/* ---------- drawing. High up it leaves a wide screen, so above the usual heights everything is drawn squeezed under the top edge, and the
   aircraft smaller and with its height on a label. A tall phone has the sky for it and shows the true height. The field keeps its size. ---------- */
const evTop = () => (H - smBar() - 4) / s - band - (early() ? .7 : 1.5);           // highest place, in metres, where an aircraft is still whole under the top bar
function evY(y) { const k0 = early() ? 13.3 : 14.9, L = Math.max(5, evTop()), k = Math.min(k0, L); return y <= k || L > EV.top + 1 ? y : k + (L - k) * (1 - Math.exp((k - y) / Math.max(1.5, L - k))); }   // with little sky even the normal height comes down a little, out from behind the top bar
const evHigh = o => o.dead ? 0 : cl((o.y - evAlt(o) - 1) / 5, 0, 1);
const evK = o => 1 - .28 * evHigh(o) * cl((o.y - evY(o.y)) / 3, 0, 1);
const evOY = o => evY(o.y) + (o.smDy || 0);                       // where an aircraft is drawn: smDy keeps two that pass each other apart (smart.js)
const evView = o => Object.create(o, {y: {value: evOY(o)}});    // the same aircraft, at the height where it is drawn
function evFlares() {
  g.save();
  for (const f of evF) {
    const t = now - f.t0; if (t < 0) continue; const a = Math.min(1, (f.T - t) * 2);
    for (let i = 9; i > 0; i--) { const u = t - i * .07; if (u < 0) continue; const p = evPos(f, u); g.globalAlpha = a * .34 * (1 - i / 10); disc(g, '#fff6e6', p.x + Math.sin(i + f.vx) * .05 * i, evY(p.y + i * .035), .11 + i * .035); }
  }
  g.globalCompositeOperation = 'lighter';
  for (const f of evF) {
    const t = now - f.t0; if (t < 0) continue; const p = evPos(f), y = evY(p.y), r = f.r * (1 + Math.sin(now * 31 + f.vx * 9) * .14), a = Math.min(1, (f.T - t) * 2); if (p.y < .2) continue;
    g.globalAlpha = a; const gd = g.createRadialGradient(p.x, y, 0, p.x, y, r * 5); gd.addColorStop(0, '#ffb04ccc'); gd.addColorStop(.35, '#ff7a2e55'); gd.addColorStop(1, '#ff5a1e00'); disc(g, gd, p.x, y, r * 5); disc(g, '#ffd98a', p.x, y, r); disc(g, '#ffffff', p.x, y, r * .55);
  }
  g.restore();
}
function evTag(o) {                                              // «عالي» and the height, under the aircraft
  const a = evHigh(o); if (a < .3 || smLead() !== o) return; const y = evOY(o);
  g.save(); g.globalAlpha = (a - .3) / .7; g.translate(o.x, y - 1.75); const k = 1 / s; g.scale(k, -k);
  g.font = '700 13px Tajawal,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; const c = o.col || '#5ce0c0', t = 'عالي ' + Math.round(o.y) + ' م', w = g.measureText(t).width + 30;
  rnd(g, '#2a1633e0', -w / 2, -10, w, 20, 10); g.fillStyle = '#fff6e6'; g.fillText(t, -6, 1); line(g, c, 2, w / 2 - 17, 0, w / 2 - 12.5, -4.5, w / 2 - 8, 0); line(g, c, 2, w / 2 - 17, 5, w / 2 - 12.5, .5, w / 2 - 8, 5); g.restore();
}
plug('drawFront', () => { evFlares(); for (const o of flyers()) evTag(o); });

/* ---------- pips on the cards ---------- */
const evCard = o => $(o ? 'pn' + o : 'her');
plug('cardsReady', () => { for (const k of ['', ...PNK]) evCard(k)?.querySelector('.nm').insertAdjacentHTML('beforebegin', `<span class="fl">${'<b></b>'.repeat(EV.n)}</span>`); });
plug('hud', () => {
  for (const k of ['', ...PNK]) {
    const c = evCard(k); if (!c) continue; const o = k ? pnF[k]?.o : her, n = o ? o.dead ? 0 : evN(o) : (k ? pnF[k]?.T : herT) < 1 ? 0 : EV.n;
    c.querySelectorAll('.fl b').forEach((b, i) => b.className = i < n ? 'f' : '');
  }
});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({EV, evRank, evDanger, evY, evK, evTop, evPos, evDrop, evN, sees, get evF() { return evF; }}));
