'use strict';
/* ---------- base artillery: guns that fire where one of our aircraft can see. The player buys them (arms.js): mortar from stage 10, rocket launcher from 16, cannon from 25, long gun from 31 ----------
   sight: 1 = it also fires where a drone of ours or the base itself sees.
   A shell is an entry of `bombs` with gu = its type: the core moves it, stops it at walls and sets off the blast.
   Tap a gun card to arm it, then tap the field or the mini map. In automatic, the command of the aircraft calls the guns too. */
const guTYPES = [   // min, max: reach in m. rt: s per shell. cap: shells kept ready. t0, t1: flight time near and far. sc: scatter in m under an aircraft. x, len, sz: place and barrel
  {k: 'mortar', n: 'هاون', the: 'الهاون', km: '2 كم', lv: 10, sight: 1, c: '#7fd4ff', min: 18, max: 60, rad: 3, pow: 80, vm: .9, rt: 4, cap: 3, t0: 2, t1: 3, sc: .9, x: 5.95, len: 1.35, rest: 1.25, info: 'سريع، وبيوصل لنصّ الطريق'},
  {k: 'cannon', n: 'مدفع', the: 'المدفع', km: '20 كم', lv: 25, c: '#ffb347', min: 30, max: 130, rad: 4.2, pow: 190, vm: 1.4, rt: 8, cap: 2, t0: 2.2, t1: 3.6, sc: 1.2, x: 3.35, len: 2.1, rest: .85, info: 'قوي عالدبابات من بعيد'},
  {k: 'long', n: 'مدفع بعيد', the: 'المدفع البعيد', km: '50 كم', lv: 31, c: '#ff7a5c', min: 45, max: 999, rad: 5.2, pow: 280, vm: 1.6, rt: 14, cap: 2, t0: 2.4, t1: 4, sc: 1.5, x: .35, len: 2.7, rest: .62, info: 'بيوصل لآخر الساحة وبيهدّ الحيطان'}];
const guAUTO = {held: .3, alone: .3};                            // share of the full rate when the guns fire by themselves: while the player leads an aircraft, and while nobody does. Pointed by hand they fire as fast as they load
let guList = [], guArmed = -1, guTap = null, guFresh = false;

const guOff = t => bdAt(t.k) - t.x;                              // how far the player moved it: its reach moves along
const guMax = t => Math.min(t.max + guOff(t), WORLD + 2), guMin = t => t.min + guOff(t);
const guPower = t => t.pow * (1 + (level - 1) * .06) * arGain(t.k).pow;   // arGain (arms.js): what its bought level gives
const guRate = t => t.rt / arGain(t.k).rate;                    // seconds per shell
const guCount = t => t.cap + arGain(t.k).cap;                        // shells that can wait ready
const guLased = e => typeof pnLased === 'function' && !!pnLased(e);
const guBonus = e => e && !e.dead && guLased(e) && !HOOK.boost ? 1.35 : 1;   // with plug('boost') in place, blast() adds the laser bonus itself
const guShells = () => bombs.filter(b => b.gu);
const guDue = e => guShells().reduce((a, b) => a + (b.e0 === e ? b.pow * (e.veh && !e.soft ? b.vm : 1) : 0), 0);
plug('coming', e => guDue(e) * boost(e));                          // so neither the guns nor the aircraft send more than a target needs
const guHeld = () => !!act && spotters().some(q => q.o === act);  // the player holds an aircraft

/* ---------- where to aim ---------- */
const guG = 14;                                                  // gravity of bombs in the core
function guArc(q, x, y, T) {                                     // launch that lands on x, y after T seconds
  const vx = (x - q.x) / T, vy = (y - .8) / T + guG * T / 2, a = Math.atan2(vy, vx), mx = q.x + Math.cos(a) * q.t.len, my = .8 + Math.sin(a) * q.t.len;
  return {a, x: mx, y: my, vx: (x - mx) / T, vy: (y - my) / T + guG * (T + 1 / 60) / 2, T, ax: x, ay: y};
}
function guClear(p, rad) {                                       // is there a wall on the way, further from the aim point than the blast covers?
  let x = p.x, y = p.y; const n = 14;
  for (let i = 1; i <= n; i++) {
    const t = p.T * i / n, nx = p.x + p.vx * t, ny = Math.max(.1, p.y + p.vy * t - guG * t * t / 2), h = ray(x, y, nx, ny);
    if (h.o) return Math.hypot(x + (nx - x) * h.f - p.ax, y + (ny - y) * h.f - p.ay) < rad * .6; x = nx; y = ny;
  }
  return true;
}
function guLead(e, T) {                                          // where e will be after T seconds
  const x = e.x + cl(e.guV || 0, -14, 14) * T; return e.guV < 0 && e.stop && e.x > e.stop ? Math.max(x, e.stop) : x;
}
function guPlan(q, X, Y, e) {                                    // the flattest arc that is clear of walls, at most 4 s
  const t = q.t; let T = 0, first = null;
  for (let i = 0, x = X; i < 3; i++) { T = lerp(t.t0, t.t1, cl((x - guMin(t)) / (guMax(t) - guMin(t)), 0, 1)); if (e) x = guLead(e, T); }
  for (; T <= 4.001; T += .3) { const p = guArc(q, e ? guLead(e, T) : X, Y, T); first = first || p; if (guClear(p, t.rad)) return p; }
  return Object.assign(first, {shut: true});
}
const guHouse = (x, y) => houses.some(h => (h.left ?? 1) > .15 && x > h.x - .3 && x < h.x + 7 * S + .3 && y < h.top * S + 2);

/* ---------- fire ---------- */
function guFire(i, X, Y = .3, e = null, byHand = true) {          // answers 'fire', or why not: far, near, spot, load. A gun that the radar shows needs no aircraft over it
  const q = guList[i], t = q?.t; if (!q || state !== 'play') return 'none';
  if (e?.dead) e = null; const at = e ? e.x : X, say = (s, k) => { if (byHand) tip(s, 2.2); return k; }, y = e ? e.y + .3 : guHouse(X, Y) ? Math.max(.3, Y) : .3;
  const p = guPlan(q, at, y, e);
  if (p.ax > guMax(t) + .5) return say('برّا مدى ' + t.the, 'far');
  if (p.ax < guMin(t)) return say('قريب كتير، ' + t.the + (t.fem ? ' ما بتضرب' : ' ما بيضرب') + ' حدّ القاعدة', 'near');
  const eye = arEye(t, at) || (e?.rev > now ? {o: null} : null); if (!eye) return say(t.sight ? 'ما حدا شايف الهدف، ابعت درون لعندو' : 'بدها طيارة تشوف الهدف', 'spot');
  if (plOff(t.k)) return say(t.the + (t.fem ? ' معطّلة' : ' معطّل'), 'broken');
  if (q.n < 1) return say(t.the + (t.fem ? ' عم تتعبّى' : ' عم يتعبّى'), 'load');
  const sc = t.sc * (guLased(e) ? .2 : 1), o = guArc(q, Math.max(guMin(t), p.ax + (R() + R() - 1) * sc), p.ay, p.T), base0 = guPower(t);
  if (byHand && p.shut) tip(t.salvo ? 'في بيت بالطريق، الصواريخ رح تنزل عليه' : 'في بيت بالطريق، القذيفة رح تنزل عليه', 2.2);
  q.n--; q.a = o.a; q.kick = 1; if (t.salvo) { arSalvo(q, p, eye.o); return 'fire'; }
  bombs.push({lkT: now, gu: t.k, e0: e, eye: eye.o, ax: o.ax, ay: o.ay, T: o.T, t: 99, x: o.x, y: o.y, vx: o.vx, vy: o.vy, rad: t.rad, get pow() { return base0 * guBonus(e); }, vm: t.vm, c: t.c, draw: guDrawShell});
  P('flash', o.x, o.y, 0, 0, .1, .5 + t.rad * .2); for (let k = 0; k < 4 + t.rad * 2; k++) P(k % 3 ? 'smoke' : 'fire', o.x, o.y, Math.cos(o.a) * rr(1, 6) + rr(-1, 1), Math.sin(o.a) * rr(1, 6), rr(.4, 1.1), rr(.25, .5));
  for (let k = 0; k < 5; k++) P('dust', q.x + rr(-1.2, 1.2), .15, rr(-2, 2), rr(.2, 1), rr(.5, 1), .4);
  tone(170, 38, .22 + t.rad * .04, .5); hiss(.3 + t.rad * .06, 1500, .5); return 'fire';
}
function guAt(X, Y, e) {                                          // the player points with the armed gun
  guTap = {x: e ? e.x : X, y: e ? e.y + (e.veh ? e.h * .5 : 1) : guHouse(X, Y) ? Math.max(.3, Y) : .3, e, t: now};
  const k = guFire(guArmed, X, Y, e); guTap.ok = k === 'fire'; if (k === 'fire') pop(guTap.x, guTap.y + 1.8, guList[guArmed].t.n, guList[guArmed].t.c, .9); return k;
}
function guArm(i) {
  const on = guList[i] && guArmed !== i; guArmed = on ? i : -1; guTap = null;
  if (on) tip(guList[i].t.n + ': كبوس عالهدف أو عالخريطة', 3);
}

/* ---------- automatic: the command of the aircraft calls the guns ---------- */
function guRank(e) {                                             // 0 = not worth a shell alone
  if (e.arty) return 500; if (e.kind === 'boss') return 400; if (e.eb) return ebLast ? 90 : 0;
  if (e.aa || /^(aa|flak)/.test(e.kind)) return 200; return e.veh && e.kind !== 'jeep' ? 300 : 0;
}
function guCrowd(e, r) { return e.veh || e.air || e.st === 'hide' ? 0 : ens.filter(q => !q.veh && !q.air && q.st !== 'hide' && Math.abs(q.x - e.x) < r && Math.abs(q.y - e.y) < 2).length; }
function guPick(i) {
  const q = guList[i], t = q.t, own = act && !guHeld() && !act.dead ? act.b.getPosition().x : null; let best = null, bv = 0;
  for (const e of ens) {
    if (e.air || e.dead || !seen(e) || !(arEye(t, e.x) || e.rev > now && guHeld()) || (own !== null && Math.abs(e.x - own) < 14)) continue;
    let v = t.salvo ? 0 : guRank(e); if (!v) { const n = guCrowd(e, t.salvo ? t.wide : t.rad * .8); if (n > 4 && !guShells().some(b => Math.abs(b.ax - guLead(e, b.T - 99 + b.t)) < t.rad)) v = 100 + n; } if (!v) continue;
    v += (1 - e.x / WORLD) * 5; if (v <= bv || ((v >= 200 || e.eb) && coming(e) >= e.hp)) continue;
    const p = guPlan(q, e.x, e.y + .3, e); if (p.shut || p.ax > guMax(t) || p.ax < guMin(t) || (own !== null && Math.abs(p.ax - own) < 14)) continue;
    best = e; bv = v;
  }
  return best;
}
function guCommand(dt) {
  if (!auto) return; const on = spotters().length > 0, k = guHeld() ? guAUTO.held : guAUTO.alone;
  guList.forEach((q, i) => {
    q.au -= dt * k; q.look -= dt; if (q.au > 0 || q.look > 0 || q.n < 1 || plOff(q.t.k) || !on && !q.t.sight) return; q.look = .25;
    const e = guPick(i); if (!e || guFire(i, e.x, .3, e, false) !== 'fire') return; q.au = guRate(q.t);
    smCall(e, q.t);
  });
}
plug('step', dt => {
  if (!guList.length) return;
  for (const e of ens) { const v = e.guX === undefined ? 0 : (e.x - e.guX) / dt; if (Math.abs(v) < 16) e.guV = lerp(e.guV ?? v, v, .15); e.guX = e.x; }
  guList.forEach(q => { q.n = Math.min(guCount(q.t), q.n + dt / guRate(q.t)); q.kick = Math.max(0, q.kick - dt * 2.2); if (!q.kick) q.a = lerp(q.a, q.t.rest, .03); });
  for (const b of guShells()) { if (!b.quiet && b.t % .06 < dt) P('smoke', b.x, b.y, rr(-.2, .2), .3, .9, .26); if (!b.wh && b.T - 99 + b.t < 1.1) { b.wh = 1; tone(1900, 480, 1.05, .09); } }
  guCommand(dt);
});
function guSync() {                                              // the guns the player owns in this stage; one that stands there already goes on as it is
  const held = guList[guArmed]; guList = guTYPES.filter(t => arLv(t.k)).map(t => guList.find(q => q.t === t) || {t, get x() { return bdAt(t.k); }, n: guCount(t), a: t.rest, kick: 0, au: 1, look: 0}); guArmed = guList.indexOf(held);
}
plug('build', L => {
  guList = []; guSync(); guArmed = -1; guTap = null; guFresh = guTYPES.some(t => t.lv === L && arLv(t.k));
});

/* ---------- drawing ---------- */
function guDraw(c, t, a, kick, lv = arLv(t.k)) {                 // one gun, wheels on y = 0, barrel turned to angle a; lv = its level, which shows
  if (t.k === 'rocket') { arTruck(c, a, kick, lv); return; }
  const D = '#241a2c', M = '#dfe6ec', B = '#93a3b5', rec = kick * .4;
  const man = x => { line(c, '#3d5a63', .2, x - .1, .08, x, .55, x + .12, .08); rnd(c, '#5b8a90', x - .17, .5, .36, .5, .1); disc(c, '#e0a57e', x, 1.14, .15); c.fillStyle = '#dff5ef'; c.beginPath(); c.arc(x, 1.17, .2, 0, 3.14); c.fill(); };
  const tube = (w, brake) => { c.save(); c.translate(0, .8); c.rotate(a); c.translate(-rec, 0); rnd(c, D, -.55, -w / 2 - .06, t.len + .55, w + .12, .08); rnd(c, M, -.5, -w / 2, t.len + .45, w, .06); rect(c, B, -.5, -w / 2, t.len + .45, w * .35); rect(c, t.c, t.len * .55, -w / 2, .2, w); if (brake) { rnd(c, D, t.len - .32, -w / 2 - .12, .42, w + .24, .07); rect(c, t.c, t.len - .2, -w / 2 - .06, .08, w + .12); } c.restore(); };
  const whl = (x, r) => { disc(c, D, x, r, r); disc(c, B, x, r, r * .55); disc(c, D, x, r, r * .18); };
  disc(c, '#00000040', 0, 0, 1.5, .12);
  if (t.k === 'mortar') { man(-.95); rnd(c, D, -.6, 0, 1, .16, .06); line(c, D, .1, .15, 1.2, .75, .05); line(c, D, .1, .15, 1.2, .5, .05); tube(.3); disc(c, D, 0, .3, .16); arTrim(c, t, lv, a, rec); return; }
  line(c, D, .2, 0, .6, -1.35, .08); line(c, B, .09, 0, .62, -1.3, .12); man(-1.1); tube(t.k === 'long' ? .36 : .28, true);
  if (t.k === 'long') { rnd(c, B, -.62, .5, 1.24, .42, .12); rnd(c, t.c, -.62, .56, 1.24, .1, .03); whl(-.38, .36); whl(.42, .36); } else { poly(c, D, .2, .3, .5, .36, .42, 1.4, .16, 1.3); poly(c, t.c, .24, .4, .42, .44, .36, 1.28, .22, 1.2); whl(0, .46); }
  arTrim(c, t, lv, a, rec);
}
function guDrawShell(b) {
  const el = 99 - b.t, n = Math.hypot(b.vx, b.vy) || 1, u = b.vx / n, w = b.vy / n, r = .1 + b.rad * .03; let px = b.x, py = b.y;
  for (let i = 1; i <= 14; i++) { const t = i * .06; if (t > el) break; const x = b.x - b.vx * t, y = b.y - b.vy * t - guG * t * t / 2; g.globalAlpha = .55 * (1 - i / 15); line(g, i < 4 ? '#ffd9a0' : '#fff6e6', r * (1.5 - i * .06), px, py, x, y); px = x; py = y; } g.globalAlpha = 1;
  line(g, '#241a2c', r * 2.1, b.x - u * r * 3, b.y - w * r * 3, b.x + u * r * 2, b.y + w * r * 2); line(g, b.c, r * 1.1, b.x - u * r * 2, b.y - w * r * 2, b.x + u * r, b.y + w * r);
}
plug('drawBack', () => { for (const q of guList) { g.save(); g.translate(q.x, 0); g.scale(.92, .92); guDraw(g, q.t, q.a, q.kick); g.restore(); } });
function guRing(x, y, r, c, k = 1) {
  g.globalAlpha = k; g.strokeStyle = '#241a2c'; g.lineWidth = .24; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.stroke(); g.strokeStyle = c; g.lineWidth = .13; g.stroke();
  for (let i = 0; i < 4; i++) { const a = i * 1.571; line(g, c, .13, x + Math.cos(a) * r * .65, y + Math.sin(a) * r * .65, x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3); } g.globalAlpha = 1;
}
plug('drawFront', () => {
  if (state !== 'play' && state !== 'pause') return;
  for (const b of guShells()) {                                  // where each shell will land, and who is watching
    if (b.quiet) continue; const left = cl((b.T - 99 + b.t) / b.T, 0, 1); g.globalAlpha = .8; g.strokeStyle = b.c; g.lineWidth = .1; g.beginPath(); g.ellipse(b.ax, .06, b.rad * (.35 + left * .65), .3, 0, 0, 6.29); g.stroke(); g.globalAlpha = 1;
    if (b.eye && !b.eye.dead && !b.eye.gone && smLinks.has(b)) { g.setLineDash([.3, .5]); g.globalAlpha = .4; line(g, b.c, .045, b.eye.x, evOY(b.eye) - .5, b.ax, b.ay); g.globalAlpha = 1; g.setLineDash([]); }
  }
  const q = guList[guArmed]; if (!q) return; const t = q.t, x0 = guMin(t), x1 = guMax(t);
  g.globalAlpha = .3; rect(g, t.c, x0, -.6, x1 - x0, .6); g.globalAlpha = 1; line(g, t.c, .14, x0, -.05, x1, -.05);
  for (let x = Math.ceil(Math.max(x0, cam - 2) / 5) * 5; x < Math.min(x1, cam + viewW + 2); x += 5) line(g, t.c, .1, x, -.05, x, x % 10 ? -.3 : -.55);
  for (const [x, d] of [[x0, 1], [x1, -1]]) { line(g, '#241a2c', .26, x, -.6, x, 2.2); line(g, t.c, .14, x, -.6, x, 2.2); poly(g, t.c, x, 2.2, x + d * 1.1, 1.85, x, 1.5); }
  if (guTap) { const e = guTap.e; if (e && !e.dead && seen(e)) { guTap.x = e.x; guTap.y = e.y + (e.veh ? e.h * .5 : 1); } guRing(guTap.x, guTap.y, (e?.veh ? 1.7 : 1.1) + Math.max(0, .3 - now + guTap.t) * 3, guTap.ok ? t.c : '#ff4d3d'); }
});
plug('map', (X, h) => {
  for (const b of guShells()) { if (b.quiet) continue; const x = X(b.x); disc(mg, b.c, x, cl(h - 12 - b.y * .5, 5, h - 10), 1.8); mg.strokeStyle = b.c; mg.lineWidth = 1; mg.beginPath(); mg.arc(X(b.ax), h - 11, 4, 0, 6.29); mg.stroke(); }
  const q = guList[guArmed]; if (!q) return; const a = X(guMin(q.t)), b = X(guMax(q.t));
  mg.globalAlpha = .25; rect(mg, q.t.c, a, 4, b - a, h - 8); mg.globalAlpha = 1; rect(mg, q.t.c, a, h - 6, b - a, 2.5); rect(mg, q.t.c, a, 4, 1.5, h - 8); rect(mg, q.t.c, b - 1.5, 4, 1.5, h - 8);
  if (guTap) { mg.strokeStyle = guTap.ok ? '#fff6e6' : '#ff4d3d'; mg.lineWidth = 1.8; mg.beginPath(); mg.arc(X(guTap.x), h / 2, 6, 0, 6.29); mg.stroke(); }
});

/* ---------- cards and controls ---------- */
const guCss = document.createElement('style'); guCss.textContent = `.card .km{position:absolute;top:5px;left:6px;font:800 12px/18px Tajawal,sans-serif;color:var(--ink);text-shadow:0 1px 2px #1a0d20;white-space:nowrap}
.card.arm{box-shadow:inset 0 0 0 3px var(--c),0 0 14px var(--c);transform:translateY(-3px);background:radial-gradient(90% 75% at 50% 26%,color-mix(in srgb,var(--c) 75%,#38203f),#38203f 85%)}`; document.head.append(guCss);
const guFirst = (k, f) => (HOOK[k] = HOOK[k] || []).unshift(f);     // an armed gun gets the tap before any other feature
const guCards = () => [...$('bot').querySelectorAll('[data-gu]')];
plug('cards', k => k === 'guns' ? guList.map((q, i) => card(`data-gu="${i}"`, q.t.n, q.t.c, `<span class="km">${q.t.km}</span>`)).join('') : '');
plug('cardsReady', () => guCards().forEach(b => { const q = guList[+b.dataset.gu], c = b.querySelector('canvas').getContext('2d'); c.setTransform(26, 0, 0, -26, 86, 74); guDraw(c, q.t, Math.min(q.t.rest, .95), 0); }));
plug('hud', () => {
  guCards().forEach(b => { const i = +b.dataset.gu, q = guList[i], on = i === guArmed; if (!q) return; b.className = 'card gu' + (on ? ' arm' : '') + (q.n < 1 || plOff(q.t.k) ? ' no' : ''); b.setAttribute('aria-pressed', on); b.querySelector('em').textContent = Math.floor(q.n + 1e-6); b.lastElementChild.style.width = (q.n >= guCount(q.t) ? 0 : q.n % 1 * 100) + '%'; });
  $('bot').querySelector('[data-tab="guns"]')?.classList.toggle('hot', guFresh);   // a dot until the player has looked at the new gun
});
plug('tab', k => { if (k === 'guns') guFresh = false; else { guArmed = -1; guTap = null; } });
guFirst('click', b => { if (b.dataset.gu !== undefined) { guArm(+b.dataset.gu); hud(); return true; } if (b.id !== 'boom') guArmed = -1; });   // another pick puts the gun down
guFirst('key', k => { if (/^(Digit\d|Key[HRTJFG])$/.test(k)) guArmed = -1; });
guFirst('tap', (X, Y, e) => {
  const q = guList[guArmed]; if (!q) return false; if (e && q.n < 1) { guArmed = -1; guTap = null; return false; }   // empty: it is put down, and the tap on an enemy sends a drone as always
  guAt(X, Y, e && !e.air ? e : null); if (!follow) { focusX = cam + viewW / 2; holdCam = Math.max(holdCam, 5); } return true; });
guFirst('mapTap', x => { if (!guList[guArmed] || state !== 'play') return false; const X = cl(x, 0, WORLD + 2); guAt(X, .3, null); if (!follow) { focusX = X; holdCam = 6; } return true; });

Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({guTYPES, guSync, guRank, guPower, guRate, guCount, guBonus, guShells, guFire, guPlan, guPick, guArm, guHeld, guDue, guMax, guMin, get guList() { return guList; }, get guArmed() { return guArmed; }, get guTap() { return guTap; }}));
