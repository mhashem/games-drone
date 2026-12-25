'use strict';
/* ---------- landing: the heron, the reaper and the bayraktar come down on a strip behind the base, get repaired and loaded, and take off ----------
   For all that flyers() returns, on every stage. The strip lies left of the bunker, where nothing else stands and no enemy comes.
   o.ld = {m, hand, n, ...} on an aircraft; none = it flies as always. m: wait (in the air until one of the two places is free), in (approach),
   roll, down (service), go (take-off run), up (climbs back to its height; counts as flying in every way).
   On the ground it is safe, sees only what the base sees and commands nothing: ldDown(o) is asked for that in game.js.
   Everything here runs on the ticks of play and holds nothing up: a win, a loss or a restart at any moment just drops it. */
const LD = {x0: -23.4, x1: -4.8, touch: -7, park: [-17, -11.4], lane: [.3, 0], gate: 16, fix: 8, load: .8,
  low: .45, far: 45, near: 35, eta: 5, rest: 10, again: 4, cam: -23.8, spin: .7};
/* touch = where the wheels meet the strip, park and lane = where each place is and how far back, gate = the approach starts here,
   fix = seconds from no health to full, load = seconds per missile, bomb or flare, low = share of health that sends it down,
   far and near = metres from the base: free up to `far` for a lull, an enemy within `near` sends it up, eta = seconds before the next enemy could be that close,
   rest and again = seconds in the air before the next landing: in a lull, when it needs it. cam = how far left the camera goes, spin = seconds for the propeller to start */
let ldN = 0, ldTold = false;                                       // ldN = order of asking; ldTold = the tip was shown
const ldOn = o => !!o?.ld && !o.dead && o.ld.m !== 'up';             // coming down, on the ground or running to take off
const ldDown = o => ldOn(o) && /roll|down|go/.test(o.ld.m);
const ldLed = o => !!o.sel || act === o;                             // the player leads it
const ldKind = o => o.pn ? PN[o.pn].kind || o.pn : 'her', ldGear = o => ({her: 1.12, reaper: 1.6, tb2: 1.14})[ldKind(o)] || 1.2;   // height of its middle over the wheels
const ldAmmo = o => o.msl === undefined ? 'ms' : 'msl';              // the heron keeps its missiles in msl
const ldMs = o => o.pn ? typeof pnMs === 'function' ? pnMs(o.pn) : PN[o.pn].ms : typeof mslN === 'function' ? mslN() : MSL.n, ldHv = o => o.pn ? PN[o.pn].hv || 0 : 0;
const ldFree = () => [0, 1].find(i => !flyers().some(o => ldOn(o) && o.ld.slot === i));

/* ---------- what it still needs ---------- */
function ldWork(o) {                                             // seconds of service; 0 = it needs nothing
  const q = o.ld?.m === 'down' ? o.ld : {tm: 0, tf: 0};
  return Math.max((1 - o.hp / o.max) * LD.fix, (ldMs(o) - o[ldAmmo(o)] + ldHv(o) - (o.hv || 0)) * LD.load - q.tm, (EV.n - evN(o)) * LD.load - q.tf, 0);
}
const ldPart = o => o.ld?.m === 'down' ? cl(1 - ldWork(o) / o.ld.all, 0, 1) : 0;   // 0 to 1
const ldBar = o => o.ld?.m === 'down' && !o.dead ? ldPart(o) : Math.max(0, o.hp / o.max);                    // the bar on its card
const ldRole = o => !ldOn(o) ? '' : o.ld.m === 'in' || o.ld.m === 'wait' ? 'نازل' : o.ld.m === 'go' ? 'طالع' : 'عم يتجهّز';

/* ---------- when ---------- */
const ldFoe = e => !e.dead && e.kind !== 'spy' && e.kind !== 'dart';   // the enemy heron circles over the field for ever, and its darts are for the turrets
const ldNear = () => ens.some(e => ldFoe(e) && e.x < LD.near);
function ldLull() {                                              // no enemy in sight up to `far`, and none that could be at `near` within `eta` seconds, on the field or still in the queue
  const v = e => e.sp * (e.v || 1.3);
  return !ens.some(e => ldFoe(e) && (e.x < LD.far && seen(e) || !e.arty && e.x - v(e) * LD.eta < LD.near)) && !queue.some(q => EN[q.k] && WORLD + 2 - v(EN[q.k]) * (LD.eta - Math.max(0, q.t - spawnT)) < LD.near);
}
function ldAsk(o, hand = false) {                                // send it down; true if it goes
  if (!o || o.dead || ldOn(o) || state !== 'play') return false;
  o.ld = {m: 'wait', hand, n: ++ldN, tx: o.tx}; o.goX = undefined; o.away = 0;
  if (hand && ldFree() === undefined) tip('المدرج مليان، ' + (o.label || 'الهيرون') + ' ناطر دورو', 2.5);
  if (level < 3 && !ldTold) { ldTold = true; hint('الهيرون بينزل عالقاعدة بين الموجات ليتصلّح ويتسلّح', 6, 0); }
  return true;
}
function ldUp(o) {                                               // call it up, from wherever it is
  if (!ldOn(o)) return false; const l = o.ld;
  if (l.m === 'down' || l.m === 'roll') { l.m = 'go'; l.t = 0; sfx.go(); } else if (l.m !== 'go') { if (l.on) o.ld = {m: 'up'}; else o.ld = null; }
  o.ldT = now; return true;
}
function ldCard(o) {                                             // a tap on its card while it is down or on its way: take it and call it up
  if (!ldOn(o)) return false; take(o); ldUp(o); tip((o.label || 'الهيرون') + ' طالع', 1.6); return true;
}
function ldThink(o) {                                            // the aircraft decides by itself; `wing` and `pin` are switches of the tests
  const l = o.ld, busy = ldNear();
  if (ldOn(o)) { if (l.m === 'down' && ldWork(o) <= 0 && l.t > 1.2 || busy && !ldLed(o) && l.m !== 'go') ldUp(o); return; }
  if (l || !wing || o.pin || busy || ldLed(o) || o.y < evAlt(o) - 1.5) return;
  const gone = now - (o.ldT ?? -99), need = o.hp < o.max * LD.low || o[ldAmmo(o)] < 1;
  if (need ? gone > LD.again : gone > LD.rest && ldWork(o) > 0 && ldLull()) ldAsk(o);
}
function ldHand(o) {                                             // the aircraft is on the ground: its drones go to the nearest one in the air, or hold their place
  const c = flyers().filter(q => !q.dead && !ldDown(q)).sort((a, b) => Math.abs(a.x - o.x) - Math.abs(b.x - o.x))[0]; if (!c) return;
  for (const d of drones) if (d.cmd && !d.dead && lead(d) === o) d.by = c;
}
plug('step', dt => {
  const all = flyers(); for (const o of all) if (o.dead) o.ld = null; else ldThink(o);
  const w = all.filter(o => o.ld?.m === 'wait').sort((a, b) => b.ld.hand - a.ld.hand || a.ld.n - b.ld.n);   // the player's first, then in the order of asking
  w.forEach((o, i) => { const k = ldFree(); if (k !== undefined) Object.assign(o.ld, {m: 'in', slot: k}); else o.ld.at = 13 - (i % 3) * 5; });
  for (const o of all) if (ldDown(o)) ldHand(o);
});

/* ---------- flight: called by glide() for every living aircraft; true when it moved it ---------- */
const ldAt = o => o.ld?.m === 'wait' ? o.ld.at : o.ld?.m === 'in' ? LD.gate : undefined;   // where glide() takes it, instead of tx
function ldFly(o, dt) {
  const l = o.ld; if (!l) return false;
  if (ldOn(o) && o.tx !== l.tx && l.m !== 'go') ldUp(o);             // the player steers it, by a tap, by holding, on the mini map or with the keys
  if (!o.ld) return false; const q = o.ld, G = ldGear(o) + (LD.lane[q.slot] || 0);
  if (q.m === 'wait') return false;
  if (q.m === 'in' && !q.on) {                                     // level flight to the gate, as always
    if (Math.abs(o.x - LD.gate) > 2.5 || flyers().some(p => p !== o && ldOn(p) && p.ld.m === 'in' && p.ld.on)) return false;   // one at a time
    Object.assign(q, {on: true, x: Math.max(o.x, LD.touch + 12), y: o.y});
  }
  o.up = 0; o.wv = 0; o.wvx = 0; o.wvy = 0; o.sharp = 1;
  const go = (vx, a) => { o.vx += cl(vx - o.vx, -a * dt, a * dt); o.x += o.vx * dt; if (Math.abs(o.vx) > .6) o.dir = Math.sign(o.vx); };
  if (q.m === 'in') {
    const u = cl((o.x - LD.touch) / (q.x - LD.touch), 0, 1), y = G + (q.y - G) * u * u * (2 - u), late = o.y - y > 1.2 || o.x < LD.touch;
    go(-(late ? 4.5 : 6.5 + 2 * u), 14); o.vy = cl((y - o.y) * 7, -9, 2); o.y += o.vy * dt;
    if (o.y < G + .06 && o.x < LD.touch + 1) ldTouch(o, G);
  } else if (q.m === 'roll') {
    const d = o.x - LD.park[q.slot]; o.vx = d > .04 ? -Math.max(.35, Math.min(6.5, Math.sqrt(d * q.br * 2))) : 0; o.x += o.vx * dt; o.y = G; o.vy = 0; o.dir = -1;
    if (d <= .04) Object.assign(q, {m: 'down', t: 0, tm: 0, tf: 0, all: Math.max(.5, ldWork(o))});
  } else if (q.m === 'down') { o.vx = o.vy = 0; o.y = G; ldServe(o, dt); }
  else if (q.m === 'go') {                                         // the propeller first, then the run
    q.t += dt; o.y = G; o.vy = 0; o.dir = -1; if (q.t > LD.spin) { o.vx = Math.max(-9, o.vx - 9 * dt); o.x += o.vx * dt; if (R() < .3) P('dust', o.x + 1.5, .2, 1.5, .3, .5, .3); }
    if (o.vx <= -8) { o.ld = {m: 'up', slot: null}; o.ldT = now; }
  } else {                                                         // up: straight on first, then round to where it is wanted
    const alt = evAlt(o), top = o.vmax || 15; go(o.y < 3.4 && o.x < 6 ? -9 : cl((o.tx - o.x) * 1.3, -top, top), 13); o.vy = Math.min(o.vy + 9 * dt, 6.5, (alt - o.y) * 1.6 + .3); o.y += o.vy * dt;
    if (o.y > alt - .5) o.ld = null; return true;
  }
  if (o.ld && ldDown(o)) { const p = o.ld.m === 'down' ? 0 : 1; o.ld.pr = cl((o.ld.pr ?? 1) + (p ? dt / LD.spin : -dt / 1.6), 0, 1); o.t -= dt * (1 - o.ld.pr); }   // its clock turns the propeller
  return true;
}
function ldTouch(o, G) {
  Object.assign(o.ld, {m: 'roll', br: 6.5 ** 2 / 2 / Math.max(1, o.x - LD.park[o.ld.slot])}); o.y = G; o.foe = null; o.hot = 0; o.spot = null; o.say = 0;
  for (const q of shots) if (q.d === o) { q.d = null; stat.s--; } else if (q.lure && q.rocket) q.t = Math.min(q.t, 1.6);   // what was still flying at it goes past, and is not counted
  hiss(.14, 2600, .16, 'bandpass', 1200); for (let i = 0; i < 6; i++) P('dust', o.x + rr(.2, 1.4), .15, rr(.5, 3), rr(.2, .9), rr(.4, .8), .35); ldHand(o);
}
function ldServe(o, dt) {
  const q = o.ld, k = ldAmmo(o); q.t += dt; o.rl = o.rh = o.frl = 0;   // not the slow reload of the air on top
  o.hp = Math.min(o.max, o.hp + o.max / LD.fix * dt);
  if (o[k] < ldMs(o) || (o.hv || 0) < ldHv(o)) { if ((q.tm += dt) >= LD.load) { q.tm = 0; if (o[k] < ldMs(o)) o[k]++; else o.hv++; tone(420, 300, .05, .07, 'square'); } } else q.tm = 0;
  if (evN(o) < EV.n) { if ((q.tf += dt) >= LD.load) { q.tf = 0; o.fl = evN(o) + 1; } } else q.tf = 0;
  if (o.hp < o.max && R() < dt * 16) P('spark', o.x + rr(-1.2, .3), o.y + rr(-.1, .3), rr(-3, 3), rr(1, 5), rr(.2, .4), .05);
}

/* ---------- camera: it may go to the strip with an aircraft or the player's finger; otherwise the field starts at -1 as always ---------- */
const ldLook = () => Math.max(LD.cam, (LD.x0 + LD.x1) / 2 + 1 - viewW / 2);
const ldEdge = () => follow?.ld && follow.ld.m !== 'wait' || holdCam > 0 && cam < -1.05 || !act && !follow && cam < 12 && ldShow() ? LD.cam : -1;   // smallest cam right now; the second: the player moved the view there and it still holds
const ldShow = () => holdCam <= 0 && !ptr.down && guArmed < 0 && state === 'play' && flyers().some(o => ldOn(o) && (o.ld.on || ldDown(o)));
const ldGlance = () => cam < 12 && !act && ldShow() ? ldLook() : null;   // nobody in sight and the view is at the base already: look how it lands

/* ---------- controls ---------- */
const LD_ICON = up => `<svg viewBox="0 0 24 24"><path d="M3 21h18"/><path class="a" d="${up ? 'M3.500 15.500L20 8.500c1.500-.8.8-2.600-.9-2.200l-4.100 1.500L8.500 3.500 6.500 4.300l4 5.300-3.800 1.500-2.200-1.600-1.500.6z' : 'M3 6.500l17 6c1.600.7 1.200 2.600-.5 2.400l-4.400-1.200-7.300 2.800-1.700-.9 4.700-4.200-3.800-1.500-2.500 1.100-1.300-.8z'}"/></svg><span>${up ? 'طلّعها' : 'هبوط'}</span>`;
function ldToggle(o = act) {
  if (!o?.scout || o.dead || state !== 'play') return false;
  if (ldOn(o)) return ldCard(o); ptr.down = false; ldAsk(o, true);   // a finger that still steers it would call it up again at once
  if (ldFree() !== undefined) tip((o.label || 'الهيرون') + ' نازل عالقاعدة', 2); return true;
}
plug('cardsReady', () => $('bot').insertAdjacentHTML('beforeend', '<button id="ldB" hidden></button>'));
plug('hud', () => {
  const b = $('ldB'), o = act?.scout && !act.dead ? act : null; if (!b) return; b.hidden = !o; if (!o) { b.dataset.up = ''; } else {
    const up = ldOn(o) ? '1' : '0'; if (b.dataset.up !== up) { b.dataset.up = up; b.innerHTML = LD_ICON(up === '1'); b.className = up === '1' ? 'up' : ''; }
    b.setAttribute('aria-label', (up === '1' ? 'طلّع ' : 'نزّل ') + (o.label || 'الهيرون')); }
  for (const q of flyers()) (q.pn ? $('pn' + q.pn) : $('her'))?.classList.toggle('ldn', ldOn(q));
});
plug('click', b => b.id === 'ldB' ? ldToggle() || true : false);
plug('key', k => k === 'KeyL' && act?.scout ? (audio(), ldToggle(), true) : false);
plug('tap', (X, Y, e) => {                                          // any tap on the field calls up the aircraft in hand and points it there
  const o = act; if (!ldOn(o)) return false;
  if (!e && drones.some(d => !d.dead && Math.hypot(d.b.getPosition().x - X, d.b.getPosition().y - Y) < 1.4)) return false;   // a tap on a drone takes the drone
  if (e && auto) e.focus = true; ldUp(o); o.tx = cl(X, 6, WORLD - 2); return true;
});

/* ---------- drawing ---------- */
plug('sights', v => v.push([-40, -8]));                               // no dust over our own strip
plug('drawBase', () => {
  if (cam > LD.x1 + 1 || state === 'menu') return; const a = LD.x0, b = LD.x1, t = calm ? 0 : now;
  poly(g, '#00000026', a - 1, -.12, b + .2, -.12, b + .2, 0, a - 1, 0); poly(g, '#453a4f', a - .5, 0, b + .3, 0, b, .62, a + .3, .62); poly(g, '#5a4d66', a + .16, .5, b + .06, .5, b, .62, a + .3, .62);
  for (let x = a + 2.6; x < b - 3; x += 2) poly(g, '#fff6e6b0', x, .25, x + 1, .25, x + 1.04, .34, x + .06, .34);                      // centre line
  for (let i = 0; i < 4; i++) rect(g, '#fff6e6c0', b - 1.9, .08 + i * .125, 1.3, .06);                                            // threshold, where they come in
  rnd(g, '#4a3a55', -21, .6, 2.6, .34, .08); rnd(g, '#8c6f96', -20.8, .9, 2.2, .82, .4); rnd(g, '#a68ab0', -20.6, 1.36, 1.8, .16, .08); rect(g, '#ffd166', -20.8, 1.12, 2.2, .1);   // fuel tank
  rnd(g, '#4a3a55', -14.9, .6, 1.5, .95, .1); rect(g, '#65516f', -14.9, 1.42, 1.5, .13); rect(g, '#2a1f33', -14.7, .72, .5, .45); line(g, '#ff6b35', .09, -13.9, .74, -13.9, 1.2); line(g, '#ff6b35', .09, -14.05, .97, -13.75, .97);   // tool box
  const w = Math.sin(t * 2.2) * .1; line(g, '#2a1f33', .1, -23.1, .5, -23.1, 3.1); poly(g, '#ff6b35', -23.1, 3.1, -23.1, 2.55, -22.5, 2.62 + w * .4, -22.5, 3.02 + w * .4); poly(g, '#fff6e6', -22.5, 3.02 + w * .4, -22.5, 2.62 + w * .4, -21.95, 2.7 + w, -21.95, 2.96 + w); poly(g, '#ff6b35', -21.95, 2.96 + w, -21.95, 2.7 + w, -21.45, 2.75 + w * 1.6, -21.45, 2.9 + w * 1.6);   // wind sock
  const busy = flyers().some(o => ldOn(o) && o.ld.m !== 'wait'), n = 9;
  for (let i = 0; i <= n; i++) {                                    // lights along the edge: they run towards the stop while somebody comes or goes
    const x = lerp(b - .1, a + .2, i / n), on = busy && !calm ? ((t * 9 | 0) - i + 99) % 5 < 2 : true, c = i === 0 ? '#5ce0c0' : i === n ? '#ff5d5d' : '#ffd166';
    disc(g, '#2a1f33', x, .05, .16, .09); if (on) disc(g, c + '40', x, .14, .34, .28); disc(g, on ? c : '#6b5a6e', x, .13, .09);
  }
});
function ldLegs(o) {                                             // wheels and shadow, in the aircraft's own frame, before its body
  const l = o.ld; if (!l || o.dead || !(ldDown(o) || l.on || l.m === 'up' && o.y < 5)) return; const y = -ldGear(o), D = '#2b2433';
  for (const x of [-.55, .95]) { line(g, '#c9d3df', .09, x, -.1, x + (x > 0 ? .06 : -.06), y + .2); disc(g, D, x + (x > 0 ? .06 : -.06), y + .19, .19); disc(g, '#8b8474', x + (x > 0 ? .06 : -.06), y + .19, .08); }
}
function ldOver(o) {                                             // the service, over the aircraft
  if (o.ld?.m !== 'down') return; const q = o.ld, p = ldPart(o), col = o.col || '#5ce0c0', y = o.y, x = o.x, t = calm ? 0 : now, lane = LD.lane[q.slot];
  const hx = q.slot ? -14.2 : -19.6, sag = .35 + Math.sin(t * 2) * .03;   // a hose from the tank or the box behind it
  g.strokeStyle = '#2a1f33'; g.lineWidth = .15; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, 1.1); g.quadraticCurveTo((hx + x) / 2 - .3, sag, x - .9, y - .05); g.stroke(); g.strokeStyle = '#ffb347'; g.lineWidth = .07; g.stroke();
  const m = x + 1.75 + (calm ? 0 : Math.sin(t * 1.3 + q.slot * 2) * .25), f = lane;   // a mechanic at the nose... of the side the player sees
  line(g, '#3d5a63', .2, m - .1, f + .05, m, f + .5, m + .12, f + .05); rnd(g, '#ff9f43', m - .17, f + .46, .36, .5, .1); disc(g, '#e0a57e', m, f + 1.1, .15); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(m, f + 1.13, .2, 0, 3.14); g.fill(); line(g, '#e0a57e', .1, m - .1, f + .82, m - .5, f + .9 + Math.sin(t * 9) * .12);
  rnd(g, '#2a1633', x - 1.62, y + 2.02, 3.24, .5, .25); rnd(g, '#ffffff30', x - 1.5, y + 2.14, 3, .26, .13); if (p > .02) rnd(g, col, x - 1.5, y + 2.14, Math.max(.26, 3 * p), .26, .13);
}
plug('map', () => {                                               // left of the map there is only the base: an aircraft on the strip is shown there, on the ground
  let i = 0; const h = mc.clientHeight; for (const o of flyers()) if (ldOn(o) && o.x < 0) { const x = 14 + i++ * 13; rect(mg, '#2a1633', x - 7, h - 27, 14, 9); poly(mg, o.col || '#5ce0c0', x + 5, h - 25.5, x - 6, h - 22.5, x + 5, h - 19.5); }
});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({LD, ldOn, ldDown, ldAsk, ldUp, ldCard, ldToggle, ldWork, ldPart, ldRole, ldBar, ldLull, ldNear, ldFree, ldGear, ldMs, evAlt, lead, adopt, take, set ldTold(v) { ldTold = v; }, get ldTold() { return ldTold; }}));
