'use strict';
/* ---------- arms of the base, bought one by one ----------
   mortar (from stage 10), rocket launcher (16), jammer (22), cannon (25), laser (28), long gun (31). Each has its own levels 1 to 3 in bdNow / bdOwn (build.js),
   is sold like the wall (BDI, bdBuy), is lent on a jump ahead (arFloor) and can be moved (PLACE, bdAt). Up to 26 Dec 2026 the artillery came free from stage 21
   on with one common upgrade «مدافع»: arOld turns that into levels.
   The mortar, the cannon, the long gun and the launcher are guns of guns.js: card, tap on the target, called by the command by themselves. The laser and the jammer work alone and get hot; the jammer has a card too, to switch it by hand.
     lv, p   first stage, price of each level        info  what it is for, in a few words       hello  the tip at its first stage       use  the tip when it is bought */
const AR = {
  mortar: {lv: 10, p: [250, 350, 500], info: 'بيقصف الجنود من فوق', hello: 'صار فيك تشتري هاون للقاعدة', use: 'كبوس كرتو بـ«مدافع» وبعدين الهدف. بيضرب وين ما في طيارة أو درون إلنا، وقريب من القاعدة'},
  rocket: {lv: 16, p: [300, 400, 650], info: '8 صواريخ على تجمّع جنود', hello: 'في راجمة صواريخ للبيع! ممتازة عالجنود المجمّعين', use: 'كبوس كرتها بـ«مدافع» وبعدين نصّ التجمّع. ضعيفة عالدبابات'},
  jam: {lv: 22, n: 'تشويش', c: '#b79bff', p: [300, 400, 600], info: 'بيضيّع درونات العدو', hello: 'في جهاز تشويش للبيع! بيضيّع درونات العدو', use: 'بيشتغل لحالو بس تقرّب درون للعدو. كرتو بـ«مدافع» بيشغّلو وبيطفّيه. بس يحمى بيوقف ليبرد'},
  cannon: {lv: 25, p: [350, 450, 750], info: 'قوي عالدبابات من بعيد', hello: 'صار فيك تشتري مدفع. قوي عالدبابات', use: 'كبوس كرتو بـ«مدافع» وبعدين الهدف. لازم طيارة تكون شايفتو'},
  laser: {lv: 28, n: 'ليزر', c: '#ff5c7a', p: [350, 450, 750], info: 'بيحرق درونات وقذايف العدو', hello: 'في ليزر للبيع! بيحرق درونات وقذايف العدو بالجو', use: 'بيشتغل لحالو، بلا ذخيرة. بس يحمى كتير بيوقف ليبرد'},
  long: {lv: 31, p: [400, 550, 900], info: 'بيوصل لآخر الساحة', hello: 'صار فيك تشتري مدفع بعيد. بيوصل لآخر الساحة', use: 'كبوس كرتو بـ«مدافع» وبعدين الهدف. لازم طيارة تكون شايفتو'}};
const ARN = {pow: [1, 1, 1.3, 1.6], rate: [1, 1, 1.3, 1.6], cap: [0, 0, 0, 1], lend: 6, eye: 25, drone: 11, gap: .13,
  reach: [0, 15, 17, 19], burn: [0, 42, 56, 74], hot: [0, 3, 4, 5.5], cool: 6, again: .25, shell: {frock: 9, fmort: 16, fhow: 20},
  jam: [0, 18, 22, 26], run: [0, 5, 7, 10], rest: 9, fall: .6, miss: .5};
/* by level 0 to 3: pow, rate, cap = power, speed, shells more of a gun; reach, burn, hot = laser: metres, damage a second (at stage 1), seconds until it is too hot
   lend = stages between two lent levels, eye = metres the base sees for a gun with `sight`, drone = metres a drone sees to each side (as in look()), gap = seconds between two rockets,
   cool = seconds from hot to cold, again = heat at which an overheated one may start again, shell = what a rocket, a mortar and a howitzer shell stand (at stage 1)
   jam, run, rest = jammer: reach in metres, seconds until it is too hot, seconds from hot to cold. fall = share of the drones that fall at once, the others stray first; miss = share of the rockets that lose their target */
guTYPES.push({k: 'rocket', n: 'راجمة', the: 'الراجمة', fem: 1, km: '3 كم', lv: 16, sight: 1, c: '#ff8fb0', min: 24, max: 75, rad: 2.3, pow: 58, vm: .3, rt: 24, cap: 1, salvo: 8, wide: 6, t0: 1.9, t1: 2.8, sc: 0, x: 15.9, len: 1.9, rest: .55});
for (const k in AR) { const t = guTYPES.find(t => t.k === k), o = AR[k]; if (t) { o.n = t.n; o.c = t.c; t.lv = o.lv; } BDI[k] = {lv: o.lv, n: o.n, c: o.c, p: o.p}; bdKeys.push(k); bdOwn[k] = 0; }

const arLv = k => bdHas(k) ? bdNow[k] || 0 : 0;                     // its level in this stage; 0 = not there
const arGain = k => { const n = arLv(k); return {pow: ARN.pow[n], rate: ARN.rate[n], cap: ARN.cap[n]}; };
function arEye(t, x) {                                           // who sees that place for this gun: an aircraft; for the mortar and the launcher also a drone of ours, or the base itself
  const q = spotted(x); if (q || !t.sight) return q; const e = stage(level).eye || 1;
  return x < ARN.eye * e || drones.some(d => !d.dead && Math.abs(d.b.getPosition().x - x) < ARN.drone * e) ? {o: null} : null;
}
let arL = null, arPatch = [];                                    // the laser: {heat 0 to 1, off: too hot, e: enemy or shell under the beam, a: angle}; where a salvo comes down
let arJ = null;                                                  // the jammer: {heat, off, on: sending, hand: the player switched it on, no: the player switched it off, until the drones are gone}
const arCold = () => ({heat: 0, off: false, e: null, a: .9, hum: 0});
function arSync() { guSync(); arL = arLv('laser') ? arL || arCold() : null; arJ = arLv('jam') ? arJ || arCold() : null; }   // called by bdApply(): at the start of a stage and after each purchase
function arFloor(q, L) { for (const k in AR) if (L > AR[k].lv) q[k] = Math.max(q[k], 1 + Math.min(2, (L - AR[k].lv - 1) / ARN.lend | 0)); }   // a jump ahead: not in its first stage, where the player is to buy it

/* ---------- buying ---------- */
const arCss = document.createElement('style'); arCss.textContent = `.card.lock canvas,#phL2 .lock canvas{filter:grayscale(1);opacity:.5}.card.lock .bdp{color:#fff6e68c;font-size:12.500px}.card.lock .nm,#phL2 .lock .t{opacity:.7}#phL2 .lock .p{background:none;padding:0 4px}
.card.gu .shs{position:absolute;left:5px;bottom:8px;flex-direction:column-reverse}.card.gu .shs b{width:8px;height:8px}
@media(min-width:561px) and (max-width:900px){#bot .grp[data-g=base]{justify-content:flex-start;overflow:auto hidden;scrollbar-width:none;padding:3px 1px;margin:-3px 0;touch-action:pan-x}#bot .grp[data-g=base]>*{flex:0 0 78px;touch-action:pan-x}}`; document.head.append(arCss);   // a middle-sized window: the many cards of the base slide sideways
const arShop = () => phone() ? 'كبوس على الذهب فوق' : 'بتلاقيه بتبويب «القاعدة»';
plug('build', L => {
  arL = arLv('laser') ? arCold() : null; arJ = arLv('jam') ? arCold() : null; arPatch = [];
  const k = Object.keys(AR).find(k => AR[k].lv === L); if (k && !arLv(k)) hint(`${AR[k].hello}. ${arShop()}`, 6, 13, () => !arLv(k));
});
function arBought(k) {                                           // its card in the tray, and what to do with it
  if (!AR[k]) return; if (bdNow[k] === 1) { guFresh = k !== 'laser'; tip(AR[k].use, 6); } cards();
}
const arLocked = k => { if (level >= 5) tip(`${BDI[k].n}: من المرحلة ${BDI[k].lv}`, 1.8); };
const arGoods = () => level < 5 ? [] : Object.keys(AR).filter(k => !bdHas(k)).map(k => ({key: k, base: true, c: AR[k].c, q: {act: 'lock', price: 0, lv: 0, n: AR[k].n}, can: false, top: 0, name: AR[k].n, gives: AR[k].info}));   // the shop of a phone shows what is still to come
function arNext() {                                              // the bar has less room: only the next one
  const k = level < 5 ? null : Object.keys(AR).find(k => !bdHas(k)); return k ? card(`data-lock="${k}"`, AR[k].n, AR[k].c, `<span class="bdp">مرحلة ${AR[k].lv}</span>`) : '';
}
plug('click', b => { const k = b.dataset.lock; if (!k) return false; arLocked(k); return true; });
function arGives(k, q) {
  if (q.act === 'full') return 'وصل لآخر مستوى'; const n = q.lv + 1; if (n < 2) return AR[k].info; const pc = v => Math.round(v * 100 - 100) + '%';
  if (k === 'jam') return `مداه ${ARN.jam[n]} متر، وبيضلّ شغّال ${ARN.run[n]} ثواني`;
  return k === 'laser' ? `أقوى بـ ${pc(ARN.burn[n] / ARN.burn[1])}، وبيحمى أبطأ` : `قوة وسرعة +${pc(ARN.pow[n])}` + (ARN.cap[n] ? `، و${AR[k].lv === 16 ? 'رشقة' : 'قذيفة'} زيادة` : '');
}
plug('load', sv => {                                             // after build.js has read its part. A save from before the arms has none of these keys
  const q = sv.bd || {}; if (Object.keys(AR).some(k => k in q) || !sv.level) return; arOld(bdOwn, Number.isFinite(+q.art) ? cl(Math.floor(+q.art), 0, 3) : 0);
});
function arOld(q, a) {                                           // a = level of the old «مدافع», which raised all three guns, also those still to come: so they get its worth, each at its stage. Who had not bought it keeps the guns that were there
  for (const [k, L] of [['mortar', 21], ['cannon', 25], ['long', 31]]) if (a || maxL >= L) q[k] = Math.min(3, 1 + a);
}

/* ---------- rocket launcher: one tap, eight light rockets over a wide patch ---------- */
function arSalvo(q, p, eye) {
  const t = q.t, n = t.salvo, at = Array.from({length: n}, (_, i) => p.ax + ((i + .5) / n * 2 - 1) * t.wide + rr(-.35, .35)).sort(() => R() - .5);
  q.sal = {at, w: 0, T: p.T, y: p.ay, eye, pow: guPower(t)}; arPatch.push({x: p.ax, w: t.wide + t.rad, c: t.c, t: 0, T: p.T + n * ARN.gap});
}
function arRocket(q) {
  const s = q.sal, t = q.t, x = Math.max(guMin(t) - 2, s.at.pop()), o = guArc({x: q.x - .7, t}, x, s.y, s.T + rr(-.08, .08)), first = s.at.length === t.salvo - 1;
  bombs.push({gu: t.k, quiet: 1, wh: !first, e0: null, eye: s.eye, ax: x, ay: s.y, T: o.T, t: 99, x: o.x, y: o.y, vx: o.vx, vy: o.vy, rad: t.rad, pow: s.pow, vm: t.vm, c: t.c, draw: arDrawRocket});
  q.a = o.a; q.kick = .6; P('flash', o.x, o.y, 0, 0, .07, .6); for (let i = 0; i < 2; i++) P('smoke', q.x - 1.4 + rr(-.3, .3), .5, rr(-3, -1), rr(.2, 1), rr(.5, .9), .4);
  hiss(.32, 900, .3, 'bandpass', 2400);
}
plug('step', dt => {
  for (const q of guList) if (q.sal) { if (!q.sal.at.length || plOff(q.t.k)) { q.sal = null; continue; } if ((q.sal.w -= dt) <= 0) { q.sal.w = ARN.gap; arRocket(q); } }
  for (const p of arPatch) p.t += dt; arPatch = arPatch.filter(p => p.t < p.T);
  if (arL) arBeam(dt); if (arJ) arNoise(dt);
});

/* ---------- laser: burns drones, rockets and shells in the air, one at a time, until it is too hot ---------- */
const arGrow = () => 1 + (level - 1) * .06, arMid = e => e.kind ? {x: e.x, y: e.y + 1} : foPos(e);   // an enemy in the air, or an entry of foShells
const arFar = e => { const p = arMid(e); return Math.hypot(p.x - bdAt('laser'), p.y - bdY('laser')); };
const arOk = e => !e.dead && !e.gone && !e.lost && arFar(e) < ARN.reach[arLv('laser')];
function arFind() {                                              // the closest one. What the dome is just catching is left to it
  const l = [...ens.filter(e => (e.kind === 'fpv' || e.kind === 'dart') && !e.lost && seen(e)), ...foShells.filter(q => q.u > .2 && !foInts.some(m => m.q === q))].filter(arOk);
  return l.sort((a, b) => arFar(a) - arFar(b))[0] || null;
}
function arBeam(dt) {
  const L = arL, n = arLv('laser'); L.on = false; if (L.off && L.heat <= ARN.again) L.off = false;
  if (plOff('laser')) { L.e = null; L.heat = Math.max(0, L.heat - dt / ARN.cool); return; }
  if (!L.e || !arOk(L.e)) L.e = L.off ? null : arFind();
  if (!L.e || L.off) { L.e = null; L.heat = Math.max(0, L.heat - dt / ARN.cool); if (L.off && R() < .15) P('smoke', bdAt('laser') + rr(-.3, .3), bdY('laser') + .5, 0, 1.2, .9, .3); return; }
  const p = arMid(L.e), want = Math.atan2(p.y - bdY('laser'), p.x - bdAt('laser')); L.a += cl(want - L.a, -9 * dt, 9 * dt); if (Math.abs(want - L.a) > .12) return;
  L.a = want; L.on = true; L.heat += dt / ARN.hot[n]; L.x = p.x; L.y = p.y; if ((L.hum -= dt) <= 0) { L.hum = .1; tone(1150 + L.heat * 500, 1050 + L.heat * 500, .13, .045, 'sawtooth'); } if (R() < .4) P('spark', p.x, p.y, rr(-5, 5), rr(-2, 5), .3, .05);
  const e = L.e, hit = ARN.burn[n] * arGrow() * dt;
  if (e.kind) hurt(e, hit, p.x - .3, p.y);
  else if ((e.burn = (e.burn || 0) + hit) >= ARN.shell[e.k] * arGrow()) { e.gone = 1; P('flash', p.x, p.y, 0, 0, .09, .8); for (let i = 0; i < 6; i++) P('fire', p.x, p.y, rr(-3, 3), rr(-3, 3), rr(.2, .4), .3); hiss(.2, 2200, .3); }
  if (L.heat >= 1) { L.heat = 1; L.off = true; L.on = false; L.e = null; hiss(.7, 3000, .25, 'highpass', 900); pop(bdAt('laser'), bdY('laser') + 2, 'حمي الليزر', '#ff8f6b', .95); }
}

/* ---------- jammer: drones of the enemy that come near lose their signal, rockets their target. Ours never notice it ---------- */
const arNear = (x, y, r = ARN.jam[arLv('jam')]) => Math.hypot(x - bdAt('jam'), y - 2.5) < r;
const arDrone = () => ens.some(e => e.kind === 'fpv' && !e.dead && !e.lost && arNear(e.x, e.y + 1));
function arNoise(dt) {
  const J = arJ, was = J.on, near = arDrone(); if (J.off && J.heat <= ARN.again) J.off = false; if (!near) J.no = false;
  J.on = !J.off && !plOff('jam') && (J.hand || near && !J.no || J.on && !J.hand && (J.tail -= dt) > 0); if (near) J.tail = 1; if (!J.on) J.hand = false;   // tail: it goes on for a second after the last one
  if (!J.on) { J.heat = Math.max(0, J.heat - dt / ARN.rest); return; }
  if (!was) tone(420, 760, .22, .1, 'triangle'); J.heat += dt / ARN.run[arLv('jam')]; if ((J.hum -= dt) <= 0) { J.hum = .45; tone(196, 174, .3, .028, 'square'); }
  for (const e of ens) if ((e.kind === 'fpv' || e.kind === 'dart') && e.lost === undefined && arNear(e.x, e.y + 1)) {   // one draw for each: a drone is lost for sure, a missile only sometimes
    if (e.kind === 'dart' && R() >= ARN.miss) { e.lost = 0; continue; } e.lost = e.kind === 'dart' || R() < ARN.fall ? 1 : 2; e.lt = 0; e.lx = e.vx || -6; e.ly = e.vy || 0;
    if (e.kind === 'fpv') pop(e.x, e.y + 2, 'ضاعت إشارتها', AR.jam.c, .9);
  }
  for (const q of foShells) if (q.k === 'frock' && q.jam === undefined) { const p = foPos(q); if (arNear(p.x, p.y)) { q.jam = R() < ARN.miss ? 1 : 0; if (q.jam) { q.dmg = 0; q.goal = rr(9, 15); q.y1 = .3; } } }
  for (const q of shots) if (q.rocket && q.d && q.jam === undefined && arNear(q.d.b.getPosition().x, q.d.b.getPosition().y)) { q.jam = 1; if (R() < ARN.miss) q.d = null; }   // it flies on straight and misses
  if (J.heat >= 1) { J.heat = 1; J.off = true; J.on = J.hand = false; hiss(.6, 2400, .2, 'highpass', 900); pop(bdAt('jam'), 5.4, 'حمي التشويش', '#ff8f6b', .95); }
}
plug('step', dt => { for (const q of foShells) if (q.goal) q.x1 += (q.goal - q.x1) * Math.min(1, dt * 3); });   // a lost rocket drifts off, it does not jump
HOOK.foe.unshift((e, dt) => {                                    // a drone or a missile without signal: down at once, or first in circles away from the base. It never hurts the base
  if (!e.lost) return false; e.lt += dt; const px = e.x;
  if (e.lost === 2 && e.lt < 2.6) { const a = e.lt * 5; e.lx = lerp(e.lx, 5 + Math.cos(a) * 7, .12); e.ly = lerp(e.ly, Math.sin(a) * 6 - 1, .12); }
  else { e.lx = e.x < 13 ? Math.max(e.lx, 4) : e.lx * (1 - dt * 1.2); e.ly -= 12 * dt; if (R() < .4) P('smoke', e.x, e.y + 1, 0, .6, .7, .25); }
  e.x += e.lx * dt; e.y = Math.min(13, e.y + e.ly * dt); e.vx = e.lx; e.vy = e.ly; if (e.y > -.6) return true;
  const kind = e.kind; e.y = -.6; hurt(e, 1e9, px - 1, 1); blast(px, .5, kind === 'dart' ? 1.4 : 1.8, 15, false); return true;
});
function arSwitch() {                                            // the card, or key N
  const J = arJ; if (!J || state !== 'play') return;
  if (plOff('jam')) tip('التشويش معطّل', 1.6); else if (J.off) tip('حمي التشويش، ناطر ليبرد', 1.8); else if (J.on) { J.on = J.hand = false; J.no = true; tip('انطفى التشويش', 1.4); } else { J.no = false; J.hand = true; tip('اشتغل التشويش', 1.4); }
  hud();
}
plug('click', b => { if (!b.dataset.jam) return false; arSwitch(); return true; });
plug('key', k => { if (k !== 'KeyN' || !arJ) return false; audio(); arSwitch(); return true; });
plug('cards', k => k === 'guns' && arJ ? card('data-jam="1"', AR.jam.n, AR.jam.c) : '');
plug('hud', () => {
  const b = $('bot').querySelector('[data-jam]'); if (!b || !arJ) return; const J = arJ, say = J.off ? 'حامي' : J.on ? 'شغّال' : '';
  b.className = 'card gu jam' + (J.on ? ' arm' : '') + (J.off || plOff('jam') ? ' no' : ''); b.setAttribute('aria-pressed', !!J.on); const e = b.querySelector('em'); if (e.textContent !== say) e.textContent = say; b.lastElementChild.style.cssText = `width:${J.heat * 100}%;background:${J.off || J.heat > .7 ? '#ff8f2b' : '#ffd166'}`;
});

/* ---------- they can be moved ---------- */
PLACE.push(
  {k: 'rocket', n: AR.rocket.n, c: AR.rocket.c, x: 15.9, y: 0, a: 1.5, b: 1.5, box: [14.4, 17.4], on: () => guList.some(q => q.t.k === 'rocket'), reach: () => { const t = guTYPES.find(t => t.k === 'rocket'); return [guMin(t), guMax(t)]; }, icon: c => arTruck(c, .55, 0)},   // home: in front of the workshop
  {k: 'jam', n: AR.jam.n, c: AR.jam.c, x: 11.15, y: 0, a: .6, b: .6, box: [10.92, 11.38], on: () => arLv('jam') > 0, reach: () => { const r = ARN.jam[arLv('jam')]; return [bdAt('jam') - r, bdAt('jam') + r]; }, icon: c => { c.scale(.72, .72); arMast(c, arLv('jam') || 1); }},   // home: between the sandbags and the tower
  {k: 'laser', n: AR.laser.n, c: AR.laser.c, x: 5.35, y: 2.95, gy: .95, onBase: 1, a: .8, b: .8, on: () => arLv('laser') > 0, reach: () => { const r = ARN.reach[arLv('laser')]; return [bdAt('laser') - r, bdAt('laser') + r]; }, foot: plStand, lit: c => { c.translate(0, bdY('laser')); arLamp(c, .6, arLv('laser')); }, icon: c => { plStand(c); c.save(); c.translate(0, .95); arLamp(c, .6, arLv('laser') || 1); c.restore(); }});

/* ---------- drawing: c is any canvas, origin on the ground. The level shows: steel, then gold and a second barrel ---------- */
function arTrim(c, t, lv, a, rec) {                              // on top of guDraw
  if (lv < 2) return; const D = '#241a2c', w = t.k === 'mortar' ? .3 : t.k === 'long' ? .36 : .28;
  c.save(); c.translate(0, .8); c.rotate(a); c.translate(-rec, 0);
  if (lv > 2) { const y = w * .95; rnd(c, D, -.35, y - w * .42, t.len * .88 + .35, w * .84, .06); rnd(c, '#dfe6ec', -.3, y - w * .28, t.len * .88 + .24, w * .56, .05); rect(c, '#ffd166', t.len * .88 - .26, y - w * .42, .16, w * .84); }
  rect(c, t.c, t.len * .3, -w / 2, .14, w); rect(c, lv > 2 ? '#ffd166' : '#8494ab', t.len * .75, -w / 2 - .05, .14, w + .1); c.restore();
  poly(c, D, .48, 0, .98, 0, 1.12, 1.02, .66, 1.08); poly(c, '#5d6b80', .56, .06, .92, .06, 1.03, .95, .71, 1); poly(c, '#8494ab', .56, .06, .68, .06, .83, .98, .71, 1);
  if (lv > 2) { poly(c, '#ffd166', .62, .4, .95, .4, .97, .55, .64, .55); disc(c, '#ffd166', .82, .76, .08); }
}
function arTruck(c, a, kick, lv = arLv('rocket') || 1) {          // about 3 m long, the tubes on its back look at the enemy
  const D = '#241a2c', q = c === g ? guList.find(q => q.t.k === 'rocket') : null, full = !q || q.n >= 1 && !q.sal, C = '#ff8fb0', K = lv > 2 ? '#5d6b80' : lv > 1 ? '#5f7f7a' : '#5b8a90', re = kick * .2;
  disc(c, '#00000040', 0, 0, 1.6, .12); rnd(c, D, -1.5, .3, 3, .34, .08); rnd(c, '#7a6a86', -1.45, .42, 2.9, .16, .05);
  poly(c, D, .55, .5, 1.52, .5, 1.52, 1.02, 1.28, 1.56, .55, 1.56); poly(c, K, .62, .56, 1.45, .56, 1.45, 1, 1.23, 1.49, .62, 1.49); poly(c, '#bfe6ff', .95, 1.02, 1.36, 1.02, 1.18, 1.4, .95, 1.4); rect(c, C, .62, .7, .83, .1); disc(c, '#ffe08a', 1.44, .66, .07, .1);
  if (lv > 1) { poly(c, D, .8, .98, 1.48, .98, 1.4, 1.14, .8, 1.14); poly(c, '#8494ab', 1.4, .4, 1.62, .4, 1.62, .78, 1.4, .92); }
  if (lv > 2) { line(c, D, .05, .68, 1.5, .6, 2.3); poly(c, '#ffd166', .6, 2.3, .6, 2, .2, 2.15); }
  for (const x of [-1.05, -.4, 1]) { disc(c, D, x, .28, .28); disc(c, '#93a3b5', x, .28, .14); }
  poly(c, D, -1, .6, -.3, .6, -.5, 1.05, -.85, 1.05); c.save(); c.translate(-.7, .95); c.rotate(a); c.translate(-re, 0); const n = lv > 2 ? 5 : 4, h = .22, y0 = -n * h / 2;
  rnd(c, D, -.72, y0 - .1, 2.05, n * h + .2, .08); rnd(c, K, -.66, y0 - .04, 1.93, n * h + .08, .06);
  for (let i = 0; i < n; i++) { const y = y0 + i * h; rnd(c, i % 2 ? '#dfe6ec' : '#c3cfdb', -.6, y + .025, 1.88, h - .05, .04); disc(c, D, 1.28, y + h / 2, .05, h * .38); if (full) poly(c, '#d8344a', 1.24, y + .04, 1.5, y + h / 2, 1.24, y + h - .04); }
  rect(c, C, -.1, y0 - .04, .16, n * h + .08); if (lv > 1) rect(c, lv > 2 ? '#ffd166' : '#8494ab', .75, y0 - .08, .12, n * h + .16); c.restore();
}
function arLamp(c, a, lv, L) {                                   // origin at the pivot
  const D = '#241a2c', hot = L ? L.heat : 0; poly(c, D, -.45, -.02, .45, -.02, .26, .4, -.26, .4); disc(c, D, 0, .5, .44); disc(c, lv > 2 ? '#dfe6ec' : lv > 1 ? '#a9b6c8' : '#8c6f96', 0, .5, .36); if (lv > 1) { c.strokeStyle = lv > 2 ? '#ffd166' : '#5ce0c0'; c.lineWidth = .07; c.beginPath(); c.arc(0, .5, .26, 0, 6.29); c.stroke(); }
  c.translate(0, .5); c.rotate(a); const l = .85 + lv * .1; rnd(c, D, -.2, -.22, l + .25, .44, .1); rnd(c, '#e9edf2', -.14, -.16, l + .1, .32, .07); for (let i = 0; i < lv; i++) rect(c, '#ff5c7a', .2 + i * .22, -.16, .1, .32); rnd(c, D, l - .06, -.27, .2, .54, .06); disc(c, L?.off ? '#ff8f2b' : hot > 0 || !L ? '#ff5c7a' : '#ffb3c1', l + .12, 0, .1, .18);
}
function arMast(c, lv, J) {                                      // origin on the ground, about 4 m high; more antennas with each level
  const D = '#241a2c', C = J?.off ? '#ff8f2b' : AR.jam.c, h = 3.9; disc(c, '#00000040', 0, 0, .3, .07); line(c, D, .09, -.16, .04, 0, .9, .16, .04); line(c, D, .2, 0, 0, 0, h); line(c, lv > 2 ? '#ffd166' : '#93a3b5', .09, 0, .1, 0, h);
  rnd(c, D, -.2, .7, .4, .6, .06); rnd(c, '#5b8a90', -.15, .75, .3, .5, .05); disc(c, J?.on ? '#5ce0c0' : J?.off ? '#ff4d3d' : '#ffe08a', 0, 1.08, .07);
  for (let i = 0; i < lv; i++) { const y = h - .35 - i * .62; line(c, D, .13, -.18, y, .18, y); for (const k of [-1, 1]) { rnd(c, D, k * .18 - .1, y - .27, .2, .54, .05); rnd(c, C, k * .18 - .06, y - .23, .12, .46, .04); } }
  disc(c, D, 0, h + .08, .13); disc(c, J?.on ? '#fff0f3' : C, 0, h + .08, .08);
}
function arHeat(x, y, L) {                                       // the bar of what gets hot
  if (L.heat <= .02) return; const w = 1.5; rnd(g, '#1a0d20c0', x - w / 2 - .06, y, w + .12, .3, .1); rect(g, L.off ? calm || Math.sin(now * 12) > -.3 ? '#ff4d3d' : '#8a2f2a' : L.heat > .7 ? '#ff8f2b' : '#ffd166', x - w / 2, y + .05, w * L.heat, .2);
}
function arDrawRocket(b) {
  const n = Math.hypot(b.vx, b.vy) || 1, u = b.vx / n, w = b.vy / n; let px = b.x, py = b.y;
  for (let i = 1; i <= 7; i++) { const t = i * .05; if (t > 99 - b.t) break; const x = b.x - b.vx * t, y = b.y - b.vy * t - guG * t * t / 2; g.globalAlpha = .5 * (1 - i / 8); line(g, i < 3 ? '#ffb347' : '#f3ece6', .26 - i * .02, px, py, x, y); px = x; py = y; } g.globalAlpha = 1;
  line(g, '#241a2c', .24, b.x - u * .4, b.y - w * .4, b.x + u * .3, b.y + w * .3); line(g, '#fff6e6', .13, b.x - u * .36, b.y - w * .36, b.x + u * .1, b.y + w * .1); line(g, '#d8344a', .14, b.x + u * .16, b.y + w * .16, b.x + u * .3, b.y + w * .3);
}
plug('drawBack', () => { if (arJ) { g.save(); g.translate(bdAt('jam'), 0); arMast(g, arLv('jam'), arJ); g.restore(); } if (!arL) return; g.save(); g.translate(bdAt('laser'), bdY('laser')); arLamp(g, arL.a, arLv('laser'), arL); g.restore(); });
plug('drawFront', () => {
  if (state !== 'play' && state !== 'pause') return;
  for (const p of arPatch) { const u = p.t / p.T; g.globalAlpha = .8 * Math.min(1, (1 - u) * 6); g.strokeStyle = p.c; g.lineWidth = .1; g.beginPath(); g.ellipse(p.x, .06, p.w * (1 - .15 * (1 - u)), .34, 0, 0, 6.29); g.stroke(); g.globalAlpha = 1; }   // one ring for the whole salvo
  if (arJ) {
    const x = bdAt('jam'); arHeat(x, 4.35, arJ);
    if (arJ.on) for (let i = 0; i < 2; i++) { const u = calm ? .3 + i * .3 : (now * .45 + i * .5) % 1, r = 1 + u * ARN.jam[arLv('jam')] * .45; g.globalAlpha = .3 * (1 - u); g.strokeStyle = AR.jam.c; g.lineWidth = .14; g.beginPath(); g.arc(x, 3.9, r, -.25, 3.39); g.stroke(); g.globalAlpha = 1; }   // two soft rings, no more
  }
  for (const e of ens) if (e.lost && seen(e)) { g.globalAlpha = .8; const y = evY(e.y + 1) + .9; line(g, AR.jam.c, .1, e.x - .3, y, e.x - .1, y + .3, e.x + .1, y, e.x + .3, y + .3); g.globalAlpha = 1; }
  if (!arL) return; const L = arL, x = bdAt('laser'), y = bdY('laser');
  if (L.on) { const l = .97 + arLv('laser') * .1, x0 = x + Math.cos(L.a) * l, y0 = y + .5 + Math.sin(L.a) * l, y1 = evY(L.y), k = calm ? 1 : .8 + R() * .4; g.globalAlpha = .35; line(g, '#ff5c7a', .34 * k, x0, y0, L.x, y1); g.globalAlpha = 1; line(g, '#ff5c7a', .13, x0, y0, L.x, y1); line(g, '#fff0f3', .05, x0, y0, L.x, y1); disc(g, '#ffd9e0', L.x, y1, .2 * k); }
  arHeat(x, y + 2.3, L);
});
function arPaint(c, k, lv) {                                     // the card in the shop shows the level that the money buys
  if (k === 'laser') { c.setTransform(50, 0, 0, -50, 78, 76); c.save(); arLamp(c, .5, lv); c.restore(); return; }
  if (k === 'jam') { c.setTransform(33, 0, 0, -33, 92, 144); arMast(c, lv); return; }
  if (k === 'rocket') { c.setTransform(31, 0, 0, -31, 92, 76); arTruck(c, .5, 0, lv); return; }
  const t = guTYPES.find(t => t.k === k), z = {mortar: 34, cannon: 27, long: 25}[k]; c.setTransform(z, 0, 0, -z, {mortar: 84, cannon: 76, long: 70}[k], 76); guDraw(c, t, Math.min(t.rest, .72), 0, lv);
}
plug('cardsReady', () => {
  const b = $('bot').querySelector('[data-lock]'); if (b?.dataset.lock) { b.classList.add('bd', 'lock'); arPaint(b.querySelector('canvas').getContext('2d'), b.dataset.lock, 1); }
  const j = $('bot').querySelector('[data-jam]'); if (j?.dataset.jam) { const c = j.querySelector('canvas').getContext('2d'); c.setTransform(27, 0, 0, -27, 92, 122); arMast(c, arLv('jam')); j.querySelector('.nm').insertAdjacentHTML('beforebegin', shStars(arLv('jam'), arLv('jam'))); }
  guCards().forEach(b => { const n = arLv(guList[+b.dataset.gu].t.k); if (n) b.querySelector('.nm').insertAdjacentHTML('beforebegin', shStars(n, n)); });
});

Object.assign(self.__game, {AR, ARN, arLv, arGain, arEye, arFloor, arOld, arFind, arGoods, arCold, arSwitch});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({get arL() { return arL; }, get arJ() { return arJ; }, get arPatch() { return arPatch; }}));
