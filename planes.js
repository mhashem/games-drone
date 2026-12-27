'use strict';
/* ---------- two more aircraft to lead with: the reaper (stage 21) and the bayraktar (stage 31) ----------
   Each is an object with the same fields as the heron, so steering, camera, command brain, enemy fire and drawing are the
   heron's own code in game.js (`flyers`, `take`, `glide`, `command`, `drawScout`). Here: numbers, weapons, laser, cards.
   The player buys them (fleet.js). key = keyboard, home = place over the base, wait = where it goes by itself while another one keeps the base,
   ms / hv = guided missiles / heavy bombs, cd = seconds between its own shots, rl / rlh = seconds to reload one over the base. */
const PN = {
  reaper: {lv: 21, n: 'ريبر', label: 'الريبر', key: 'KeyR', col: '#8fc4ff', alt: 14.5, vmax: 20, see: 30, hp: 1.8, home: 9, wait: 30,
    ms: 8, hv: 2, cd: 2.5, rl: 8, rlh: 20, pow: 165, rad: 2.6, vm: 1.6, bpow: 430, brad: 5, bvm: 1.8, k: 1.2,
    tip: 'الريبر معك! خدو من «طيارات» لقدّام، بيصيد المدرّعات لحالو', use: 'كبسة على الوحش أو على بيت بترمي قنبلة تقيلة'},
  tb2: {lv: 31, n: 'بيرقدار', label: 'البيرقدار', key: 'KeyT', col: '#b6f35c', alt: 11.4, vmax: 10, see: 20, hp: .65, home: 17, wait: 45,
    ms: 4, hv: 0, cd: 3, rl: 6, rlh: 1, pow: 80, rad: 1.8, vm: 1.4, k: .95,
    tip: 'البيرقدار معك! وقّفو فوق العدو: كل هدف تحت ليزرو بياكل ضربة أقوى بالتلت'}};
const PN_ALONE = 3;                                                // it takes this many times longer between its own shots while nobody leads it
for (const k in PN) PN[k].kind = k;                               // a second one (shop.js) has its own key and the kind of the first
const PNK = Object.keys(PN), pnUp = 1.35, pnBase = 20;             // pnUp = damage on a lased target, pnBase = reloads only left of this x
let pnF = {};                                                     // per aircraft: {o: in the air or null, T: 0 to 1 ready, w: seconds ready on the ground, first: from the start of the stage, esc: goes along with the master (shop.js)}
const pnMs = k => PN[k].ms + BOOST.air(PN[k].kind) * (PN[k].kind === 'reaper' ? 2 : 1), pnAmmo = o => o.msl ?? o.ms;   // missiles when full; a second heron keeps them in msl, like the first
const pnFly = k => { const o = pnF[k]?.o; return o && !o.dead ? o : null; };
const pnPow = v => v * (1 + (level - 1) * .06 + up.pow * .2);

plug('build', L => { pnF = {}; for (const k of PNK) if (flHas(k)) pnF[k] = {o: null, T: 1, w: 0, first: true, esc: true}; });
plug('flyers', () => PNK.map(k => pnF[k]?.o).filter(Boolean));
plug('spotters', () => PNK.map(pnFly).filter(Boolean).map(o => ({x: o.x, y: o.y, r: o.sees(), name: o.pn, o})));
plug('sights', vis => { for (const k of PNK) { const o = pnFly(k); if (o && !ldDown(o)) { const q = o.sees() * cl(o.y / o.alt, .3, 1); vis.push([o.x - q, o.x + q]); } } });

function pnTakeOff(k, tx) {
  const d = PN[k], hp = Math.round((12 + level) * d.hp * airHp(d.kind)), o = {pn: k, scout: 1, x: 3, y: 5, vx: 6, vy: 3, tx, hp, max: hp, dir: 1, flash: 0, t: 0, foe: null, hot: 0, ms: pnMs(k), hv: d.hv, mcd: 1, tcd: 0, rl: 0, rh: 0, spot: null,
    get label() { return d.label; }, alt: d.alt, vmax: d.vmax, col: d.col, sees: () => d.see * airEye(d.kind) * (1 + up.eye * .2) * (stage(level).eye || 1) * (o.sharp ?? 1)};
  o.b = {getPosition: () => o, getLinearVelocity: () => ({x: o.vx, y: o.vy})}; o.paint = () => { g.scale(d.k, d.k); pnDraw(g, k, o.t, o.flash > 0, pnAmmo(o), o.hv); }; if (d.kind === 'her') { o.msl = o.ms; o.ms = 0; }
  pnF[k].o = o; pnF[k].w = 0; pnF[k].first = false; sfx.go(); return o;
}
const pnTold = new Set();                                           // whose tap was explained since the page was loaded
function pnTake(k, x) {                                          // same as scout() for the heron: take it, send it to x, or on a second press send it home
  const f = pnF[k], d = PN[k]; if (state !== 'play' || !f || !flHas(k) || x === undefined && ldCard(f.o)) return;
  if (f.o?.dead || f.T < 1) { tip(d.label + ' عم يتجهّز', 1.4); return; }
  if (x === undefined && f.o && act === f.o) { f.o.tx = d.home; f.esc = false; f.o.sel = false; act = follow = null; tip(d.label + ' رجع عالقاعدة يتسلّح', 2.5); return; }
  const o = f.o || pnTakeOff(k, d.wait); if (x !== undefined) { o.tx = cl(x, 6, WORLD - 2); f.esc = false; }
  take(o); unhint(d.tip);
  if (d.use && !pnTold.has(k)) { pnTold.add(k); tip(d.use, 6); }
}

/* ---------- weapons ---------- */
const pnTank = e => e.veh && e.kind !== 'jeep', pnIn = (o, x) => Math.abs(x - o.x) < o.sees();
function pnFire(o, L, big) {                                     // L: {e} or {x, y}
  const d = PN[o.pn], e = L.e || null, x = e ? e.x : L.x;
  if (big) o.hv--; else o.ms--; o.mcd = Math.max(o.mcd, d.cd); o.tcd = .5;
  bombs.push({m: 1, pn: o.pn, big: big ? 2 : 0, life: 5, t: 9, e, gx: x, gy: e ? e.y + 1 : L.y, x: o.x + o.dir * .4, y: o.y - .9, vx: o.vx + Math.sign(x - o.x) * 5, vy: -4, rad: big ? d.brad : d.rad, pow: pnPow(big ? d.bpow : d.pow), vm: big ? d.bvm : d.vm}); sfx.rocket();
  if (!o.ms && !o.hv) tip(`خلصت ذخيرة ${d.label}. رجّعو فوق القاعدة ليتسلّح`, 4);
}
plug('coming', e => bombs.reduce((a, b) => a + (b.pn && b.e === e ? b.pow * (e.veh ? b.vm : 1) * boost(e) : 0), 0));
function pnBest(o) {                                             // the reaper hunts armour; the bayraktar anything on the ground but a lone rifleman
  const [a, b] = span(o); let best = null, top = -1e9;
  for (const e of ens) {
    if (e.dead || e.air || !seen(e) || e.st === 'hide' && !(PN[o.pn].kind === 'tb2' && msIn(e)) || e.x < a || e.x > b || (PN[o.pn].kind === 'reaper' ? !e.veh : e.kind === 'rifle') || coming(e) >= e.hp || ebSpare(e) && o.ms < pnMs(o.pn) || ask('taken', e, o, true)) continue;
    const v = (RANK[e.kind] ?? (e.veh ? 45 : 20)) + (1 - e.x / WORLD) * 40 + (e === o.foe ? 40 : 0) + (e.focus ? 500 : 0); if (v > top) { top = v; best = e; }
  }
  return best;
}
function pnArms(o, dt) {
  const d = PN[o.pn]; o.mcd -= dt; o.tcd -= dt; o.hot -= dt; if (o.hot <= 0 || o.foe?.dead) o.foe = null;
  if (o.x < pnBase) {                                              // missiles first, then the heavy ones
    if (o.ms < pnMs(o.pn)) { o.rl += dt; if (o.rl >= d.rl) { o.rl = 0; o.ms++; } } else if (o.hv < d.hv) { o.rh += dt; if (o.rh >= d.rlh) { o.rh = 0; o.hv++; } }
  } else o.rl = o.rh = 0;
  if (auto && o.ms > 0 && o.mcd <= 0 && o.y > o.alt - 2) { const e = pnBest(o); if (e) { pnFire(o, {e}); if (alone(o)) o.mcd *= PN_ALONE; } }
}
plug('strike', L => {                                                 // the player tapped L while leading: true if the aircraft's own weapon took it
  const o = act, e = L.e; if (!o?.pn || o.dead || PN[o.pn].kind === 'her' || !pnIn(o, e ? e.x : L.x)) return false;
  if (!e) { if (o.hv < 1 || o.tcd > 0) return o.hv > 0; pnFire(o, L, true); return true; }
  if (!e.veh && !msIn(e)) return false;                          // a soldier in a house: in by the door, the window or the roof
  const big = o.hv > 0 && (e.kind === 'boss' || pnTank(e) && ens.some(q => q !== e && pnTank(q) && seen(q) && Math.abs(q.x - e.x) < 7));
  if (!big && o.ms < 1) return false;
  if (o.tcd <= 0) { if (auto) e.focus = true; pnFire(o, {e}, big); } return true;
});

/* ---------- laser: pnLased(e) is true while a bayraktar in the air marks that enemy. blast() already adds the extra damage ---------- */
const pnLasers = () => PNK.filter(k => PN[k].kind === 'tb2').map(pnFly).filter(Boolean);
function pnLased(e) { return !!e && !e.dead && !e.air && e.st !== 'hide' && seen(e) && pnLasers().some(o => o.y > 6 && Math.abs(e.x - o.x) < zone(o)); }
const pnMark = e => (e.focus ? 500 : 0) + (RANK[e.kind] ?? (e.veh ? 45 : 20));     // which one gets the bright line
plug('boost', e => pnLased(e) ? pnUp : 1);

plug('step', dt => {
  for (const k in pnF) {
    const f = pnF[k], d = PN[k], o = f.o;
    if (o && glide(o, dt)) f.o = null;
    if (!flHas(k)) { f.T = 0; if (!f.o) delete pnF[k]; continue; }           // shot down and fallen, and nothing bought in its place
    if (!o || o.dead) {                                          // a new one gets ready, also while the old one still falls
      if (f.T < 1) f.T = Math.min(1, f.T + dt / FL.fly); else if (!f.o && wing && (f.w += dt) >= (f.first && k !== flFirst() ? 4 : 1)) { if (f.first && level === d.lv && d.tip) hint(d.tip, 8, 0); pnTakeOff(k, Math.min(shPost(k), WORLD - 2)); }
      continue;
    }
    command(dt, o); if (d.kind === 'her') selfDefend(dt, o); else pnArms(o, dt); if (state !== 'play') return;
    if (d.kind === 'tb2') { const was = o.spot; o.spot = ens.filter(e => pnLased(e) && Math.abs(e.x - o.x) < zone(o)).sort((a, b) => pnMark(b) - pnMark(a))[0] || null; if (o.spot !== was) o.lkT = now; }
  }
});

/* ---------- drawing: side view, nose to the right, y up ---------- */
function pnDraw(c, k, t, flash, ms = PN[k].ms, hv = PN[k].hv) {
  if (PN[k].kind === 'her') { plane(c, t, flash, '#d3f5e8', '#7fb3a6', '#2fb894', ms); return; } k = PN[k].kind; const tight = Math.min(1, 4 / Math.ceil(ms / 2));   // more missiles than the wing was made for: closer together
  const F = v => flash ? '#fff' : v, D = '#2b2433';
  const prop = (x, y, r) => { const a = c.globalAlpha; c.globalAlpha = a * .45; disc(c, '#fff', x, y, .06, r); c.globalAlpha = a; line(c, D, .07, x, y - Math.cos(t * 50) * r, x, y + Math.cos(t * 50) * r); };
  const dart = (x, y, l, w, col) => { rnd(c, F('#55607a'), x - l / 2, y - w / 2, l, w, w / 2); poly(c, col, x + l * .22, y + w / 2, x + l * .62, y, x + l * .22, y - w / 2); poly(c, D, x - l * .5, y + w, x - l * .25, y, x - l * .5, y - w); };
  if (k === 'reaper') {
    const A = F('#dfe6ee'), B = F('#8d9bb0'), C = F('#b9c5d4');
    poly(c, B, -.35, .16, .3, .2, -1.05, 1.46, -1.3, 1.44);                                                   // far wing
    poly(c, B, -1.75, .05, -1.3, .1, -2.05, 1, -2.32, .98);                                                  // V tail, far fin
    poly(c, B, -1.85, -.02, -1.4, -.06, -1.8, -.66, -2.05, -.64);                                            // ventral fin
    prop(-2.12, .04, .5);
    poly(c, A, -2.08, .1, -1.3, .22, .9, .28, 1.3, .3, 1.3, -.22, .5, -.26, -1.3, -.14, -2.08, -.02);        // body
    disc(c, A, 1.32, .08, .62, .36); disc(c, '#ffffff', 1.4, .22, .34, .12); poly(c, C, -2.08, -.02, -1.3, -.14, .5, -.26, 1.3, -.24, 1.3, -.12, -1.4, -.04);
    poly(c, C, -1.75, .1, -1.35, .14, -1.62, .92, -1.88, .9);                                                // V tail, near fin
    disc(c, D, 1.12, -.34, .22); disc(c, '#8fc4ff', 1.2, -.38, .1); rect(c, F('#5f7fae'), -.9, .1, 1.3, .07);
    for (let i = 0; i < hv; i++) dart(-.35 + i * .62, -.42 - i * .1, .95, .24, '#ff6b35');                    // heavy bombs close to the body
    for (let i = 0; i < ms; i++) { const u = .34 + (i >> 1) * .17 * tight; dart(-.32 + u * 1.65 + (i & 1) * .5, -.1 - u * 1.36, .5, .12, '#ffd166'); }
    poly(c, B, -.42, -.12, .4, -.1, 1.72, -1.5, 1.44, -1.54); poly(c, A, -.35, -.06, .42, -.04, 1.72, -1.44, 1.48, -1.48);   // near wing
  } else {
    const A = F('#e8e2d2'), B = F('#a09a86'), C = F('#c9c2ae');
    poly(c, B, -.25, .2, .25, .24, -.75, 1.3, -1, 1.28);
    line(c, B, .11, -.6, .14, -2.45, .38); poly(c, B, -2.68, .34, -2.3, .34, -2.06, 1.02, -2.26, 1.02);       // far boom, far half of the inverted V
    prop(-1.12, .04, .46);
    rnd(c, A, -1.02, -.2, 2, .46, .2); disc(c, A, .95, .04, .42, .27); rnd(c, C, -.95, -.2, 1.9, .16, .08); disc(c, '#ffffff', 1, .15, .22, .08);
    disc(c, D, .62, -.3, .19); disc(c, '#b6f35c', .69, -.33, .09);
    for (let i = 0; i < ms; i++) dart(.1 + (i >> 1) * .36 + (i & 1) * .4, -.42 - (i >> 1) * .3, .46, .13, '#ffd166');
    poly(c, A, -.3, .02, .3, .04, 1.18, -1.12, .95, -1.14);
    line(c, A, .12, -.2, -.2, -1.76, -.24); poly(c, A, -1.92, -.28, -1.5, -.28, -2.06, 1.06, -2.28, 1.06);       // near boom, near half of the inverted V
  }
}
plug('drawFront', () => {
  const all = pnLasers();
  if (all.length) {
    for (const o of all) if (o.spot && !o.spot.dead && smLinks.has(o)) { const e = o.spot, y = e.y + (e.veh ? e.h * .6 : 1); const oy = evOY(o) - .4; line(g, '#b6f35c44', .13, o.x + o.dir * .6, oy, e.x, y); line(g, '#e9ffc4', .035, o.x + o.dir * .6, oy, e.x, y); disc(g, '#b6f35c', e.x, y, .2); }
    for (const e of ens) if (pnLased(e)) { const y = e.y + (e.veh ? e.h + 1.35 : 2.75), r = e.veh ? .3 : .17; poly(g, '#26331a', e.x - r * 1.5, y, e.x, y + r * 1.5, e.x + r * 1.5, y, e.x, y - r * 1.5); poly(g, '#b6f35c', e.x - r, y, e.x, y + r, e.x + r, y, e.x, y - r); }
  }
  for (const k in pnF) if (pnF[k].o) drawScout(pnF[k].o);
});
plug('map', X => { for (const k in pnF) { const o = pnF[k].o; if (o) { const x = X(o.x), r = PN[k].kind === 'reaper' ? 1.15 : .85; poly(mg, o.col, x - 6 * r * o.dir, 11 - 4 * r, x + 7 * r * o.dir, 11, x - 6 * r * o.dir, 11 + 4 * r); } } });

/* ---------- cards ---------- */
const pnRole = k => { const o = pnFly(k); if (ldOn(o)) return ldRole(o); if (!o || !auto) return ''; return o.x < pnBase && (pnAmmo(o) < pnMs(k) || o.hv < PN[k].hv) ? 'تسليح' : guard(o) ? 'حماية' : o.sel ? 'هجوم' : 'دورية'; };
const pnCard = (k, at) => card(`id="pn${k}" data-pn="${k}" ${at}`, PN[k].n, PN[k].col, `<span class="pm">${'<b></b>'.repeat(pnMs(k))}${'<b class="hv"></b>'.repeat(PN[k].hv)}</span>`);
plug('cardsReady', () => { for (const k in pnF) { if (!$('pn' + k)) continue; const c = $('pn' + k).querySelector('canvas').getContext('2d'), z = {reaper: 28, tb2: 29, her: 34}[PN[k].kind]; c.setTransform(z, 0, 0, -z, 80, 52); pnDraw(c, k, .4, false, 0, 0); } });
plug('hud', () => {
  for (const k in pnF) {
    const b = $('pn' + k), f = pnF[k], o = pnFly(k), d = PN[k]; if (!b) continue; const down = o ? o.dead : f.T < 1, full = !o && !down;
    b.className = 'card ' + (o && act === o ? 'on' : down ? 'no' : o ? '' : 'new');
    b.lastElementChild.style.width = (o ? ldBar(o) * 100 : f.T < 1 ? f.T * 100 : 0) + '%';
    b.querySelector('em').textContent = !o && down ? Math.ceil((1 - f.T) * FL.fly) + ' ث' : pnRole(k);
    b.querySelectorAll('.pm b').forEach((q, i) => q.classList.toggle('f', full || !!o && !o.dead && (i < pnMs(k) ? i < pnAmmo(o) : i - pnMs(k) < o.hv)));
  }
});
plug('click', b => { if (!b.dataset.pn) return false; pnTake(b.dataset.pn); return true; });
plug('mapTap', x => { const k = PNK.find(k => pnFly(k)?.sel); if (!k) return false; pnTake(k, x); return true; });

// not Object.assign: that would copy the value of a getter once, instead of the getter
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({PN, pnTold, pnTake, pnLased, pnRole, pnTakeOff, get pnF() { return pnF; }, get pnReaper() { return pnF.reaper?.o || null; }, get pnTb2() { return pnF.tb2?.o || null; }}));
