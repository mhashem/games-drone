'use strict';
/* ---------- one card that always knows which drone to send, and a field that stays calm ----------
   A. «ذكي» (smOn, the card data-sm, key 0): a tap on a target sends the drone that suits it best among those that are ready. An aircraft held
      in automatic does the same by the same code (smSend). smAt says which target the finger meant, smMark shows it for a moment.
   B. What is drawn: view cone of one aircraft only (smLead), few and short links (smLinks), at most four texts (smPop, smPops), aircraft that keep
      clear of each other (smPlace, smLanes), small enemies a little bigger on small screens (smZoom), a rim round soldiers and drones, short tips.
   `sel` is always a number of DR: the drone of the last card the player took. With smOn it only waits for its turn. */
const SM = {slip: 14, hold: 270, finger: 30, texts: 4, link: 1.1, links: 3, ring: .7, show: 1.5, gap: 7, small: 26, big: 1.45, busy: 12, tip: 1.9};
/* slip = px a tap may move, hold = ms until a finger that stays down steers, finger = reach of a tap in px, texts = labels at once, link = seconds a laser or data
   link shows, links = how many at once, ring = seconds of the ring on a target, show = seconds the card shows the drone it sent, gap = metres between two aircraft,
   small = px under which an enemy is drawn bigger, at most `big` times, busy = things on the screen from which on smoke and debris get less, tip = shortest seconds for one part of a tip */
let smOn = true, smRing = null, smLast = null, smCalls = [], smTold = false;

/* ---------- what did the finger mean? ---------- */
const smH = e => e.air ? 1.1 : e.veh ? e.h : 1.95;                 // height of the drawing, in metres
const smZ = e => cl(SM.small / (smH(e) * s), 1, SM.big);          // how much bigger it is drawn on this screen; the physics never knows
function smBox(e) {                                              // what the player sees of it: middle, half width, half height
  const z = smZ(e), h = smH(e) * z / 2, y = e.air ? evY(e.y + 1) : e.veh ? h : e.y + h; return {x: e.x, y, w: (e.veh ? e.w : e.kind === 'spy' ? 3 : e.air ? 1.2 : .7) * z / 2, h};
}
function smAt(X, Y) {                                            // the closest enemy within reach of a finger; of several that are about as close, the most dangerous
  const px = 1 / s, reach = Math.max(1.2, SM.finger * px), l = [];
  const at = ebAt(X, Y);                                         // on a part of the enemy base: whoever stands behind it is not what the finger meant. It never moves, so it can be tapped in the dust too
  for (const e of ens) { if (e.dead || !seen(e) && !e.eb || at && ebHid(e)) continue; const b = smBox(e), d = Math.hypot(Math.max(0, Math.abs(b.x - X) - b.w), Math.max(0, Math.abs(b.y - Y) - b.h)); if (d < reach) l.push({e, d, c: Math.hypot(b.x - X, b.y - Y)}); }
  if (!l.length) return null; const n = Math.min(...l.map(q => q.d)) + 8 * px, v = q => evDanger(q.e) || 0;
  return l.filter(q => q.d <= n).sort((a, b) => v(b) - v(a) || a.c - b.c)[0].e;
}
function smRoom(h, X, Y) {                                       // a tap in a room of a house: a soldier we can see in that room. On a wall or the roof: the house itself
  const c = msCol(h, X); if (c < 1 || c > 5 || Y > h.top * S - S || X < h.x || X > h.x + 7 * S) return null; const f = Y >= 4 * S - .1 ? 1 : 0;
  const e = ens.filter(e => !e.dead && seen(e) && msIn(e) === h && msFloor(e) === f).sort((a, b) => Math.abs(a.x - X) - Math.abs(b.x - X))[0]; return e ? {e} : null;
}

/* ---------- which drone? ---------- */
const smHOUSE = [1, 4, 3, 6, 2, 0];                              // for a wall: the hammer, then whatever opens it soonest
function smList(e) {                                             // best first: those that suit it, then any other that still does real harm
  if (!e) return smHOUSE; const l = suits(e), does = i => Math.min(e.hp, punch(i, e));   // of those that would kill it, the fastest
  return [...new Set([...l, ...DR.map((_, i) => i).filter(i => !l.includes(i) && !(e.air && i === 1) && punch(i, e) >= e.hp * .25).sort((a, b) => does(b) - does(a) || spec(b).sp - spec(a).sp)])];
}
function smEnough(e) {                                           // is one more than it needs already on the way?
  const on = drones.filter(d => !d.dead && d.lock?.e === e); return on.length > 0 && coming(e) - Math.min(...on.map(d => punch(d.i, e))) >= e.hp;
}
const smWait = l => l.filter(i => level >= DR[i].lv).map(i => ({i, t: (1 - charge[i]) * spec(i).rt})).sort((a, b) => a.t - b.t)[0];
function smSend(L) {                                             // L: {e} or a point {x, y}. Used by «ذكي», and by an aircraft held in automatic
  const e = L.e || null, by = auto && act?.scout && !act.dead ? act : null; if (e && by) e.focus = true;
  if (e && smEnough(e)) { smMark(L, '#fff6e6'); tip('في كفاية رايحين عليه', 1.4); return null; }
  const l = smList(e), i = l.find(i => level >= DR[i].lv && charge[i] >= 1);
  if (i === undefined) {
    smMark(L, '#ff8f6b'); const w = smWait(e ? suits(e) : l) || smWait(l); if (!w) return null; const n = Math.max(1, Math.ceil(w.t));
    tip(by && e ? `${by.label || 'الهيرون'} بيبعت عليه ${DR[w.i].n} بعد ${n} ث` : `${DR[w.i].n} بتجهز بعد ${n} ث`, 1.8); return null;
  }
  let d; if (by && e) d = order(e, i, by); else { const keep = sel; d = launch(i, L); sel = keep; smStay(e); }
  if (d) { smLast = {i, t: now}; smMark(L); smCard(); } return d;
}
let smEye = null;                                                // where the camera stands since a tap on an enemy
function smStay(e) { holdCam = 5; focusX = cam + viewW / 2; smEye = e && !e.eb ? focusX : null; }   // it stands still, so that the next tap finds its target
function smFree() {                                              // on a phone the field is narrow: it moves on when the closest enemy walks out of it on the base's side, or behind the buttons there, or when nobody is left in it
  if (holdCam <= 0 || smEye === null || smEye !== focusX || !phone() || ptr.down) return false; const l = ens.filter(e => !e.dead && seen(e)).map(e => e.x); if (!l.length) return false;
  return Math.min(...l) < cam + (phSide.w ? phSide.l + 12 : W * .12) / s || !l.some(x => x > cam && x < cam + viewW);
}
function smTake() {                                              // the card, or key 0
  if (state !== 'play') return; smOn = true; if (act && !act.scout && !act.lock) adopt(act);   // a drone in hand goes to the aircraft, so that the next tap picks freely
  if (!smTold) { smTold = true; tip('كبوس عأي هدف، وبتروح عليه الدرون المناسبة', 2.5); } hud();
}
plug('click', b => { if (!b.dataset.sm) return false; smTake(); return true; });
plug('key', k => { if (k !== 'Digit0') return false; audio(); smTake(); return true; });
plug('save', () => ({sm: smOn}));
plug('load', sv => { smOn = sv.sm ?? true; });                   // a save from before this card never chose against it
plug('build', L => { smRing = smLast = null; smCalls = []; smArt = ''; if (L === 1) hint('كبوس عأي عدو: «ذكي» بينقّي الدرون المناسبة', 5, 10, () => smOn && !stat.k); });

/* ---------- the card ---------- */
let smArt = '';
function smCard() {                                              // a target; after a shot, for a moment, the drone that went
  const b = $('bot').querySelector('[data-sm]'); if (!b) return; const i = smLast && now - smLast.t < SM.show && now >= smLast.t ? smLast.i : -1, key = String(i);
  b.className = 'card' + (smOn ? ' on' : ''); b.setAttribute('aria-pressed', smOn); if (smArt === key && b.dataset.k === key) return; smArt = b.dataset.k = key;
  b.querySelector('.nm').textContent = i < 0 ? 'ذكي' : DR[i].n; b.style.cssText = '--c:' + (i < 0 ? '#ffd166' : DR[i].c);
  const c = b.querySelector('canvas').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 184, 92); c.setTransform(54, 0, 0, -54, 92, 50);
  if (i >= 0) { drawDrone(c, i, gen(), .4); return; }
  const ring = (r, w, k) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.arc(0, .06, r, 0, 6.29); c.stroke(); }; ring(.56, .2, '#2a1633'); ring(.56, .11, '#ffd166'); ring(.28, .09, '#fff6e6'); disc(c, '#ff6b35', 0, .06, .12);
  for (let k = 0; k < 4; k++) { const a = k * 1.571; line(c, '#2a1633', .2, Math.cos(a) * .62, .06 + Math.sin(a) * .62, Math.cos(a) * .76, .06 + Math.sin(a) * .76); line(c, '#ffd166', .11, Math.cos(a) * .56, .06 + Math.sin(a) * .56, Math.cos(a) * .76, .06 + Math.sin(a) * .76); }
}
plug('cardsReady', smCard);
plug('hud', smCard);

/* ---------- what a tap was understood as ---------- */
function smMark(L, c = '#ffd166') { smRing = {e: L.e || null, x: L.x, y: L.y, go: L.go, c, t: now}; }
function smCall(e, i) {                                          // i: a drone, or the type of a base gun. A small picture over the target says who is coming
  smCalls = smCalls.filter(q => q.e !== e && now - q.t < 1); smCalls.push({e, i, t: now}); if (smCalls.length > 3) smCalls.shift();
}
plug('drawFront', () => {
  if (state !== 'play' && state !== 'pause') return;
  for (const q of smCalls) {
    const e = q.e, a = Math.min(1, (1 - now + q.t) * 4); if (a <= 0 || now < q.t || e.dead || !seen(e)) continue; const b = smBox(e), r = 11 / s, y = b.y + b.h + r + (e.veh ? 14 : 7) / s;
    g.save(); g.globalAlpha = a; g.translate(b.x, y); disc(g, '#2a1633d9', 0, 0, r); g.strokeStyle = typeof q.i === 'number' ? DR[q.i].c : q.i.c; g.lineWidth = 1.5 / s; g.stroke();
    if (typeof q.i === 'number') { const k = r / 1.15; g.scale(k, k); drawDrone(g, q.i, 1, 0); } else { const k = r / 2.4; g.scale(k, k); g.translate(-.4, -.8); guDraw(g, q.i, q.i.rest, 0); } g.restore();
  }
  const q = smRing, u = q ? (now - q.t) / SM.ring : 1; if (!q || u < 0 || u >= 1 || q.e?.dead) return;
  g.save(); g.globalAlpha = Math.min(1, (1 - u) * 2.5); const px = 1 / s;
  if (q.go) { for (const k of [-1, 1]) line(g, '#fff6e6', 2 * px, q.x + k * (5 + 7 * (1 - u)) * px, 13 * px, q.x, 3 * px); g.restore(); return; }   // an aircraft was sent there
  const b = q.e ? smBox(q.e) : {x: q.x, y: q.y, w: .5, h: .5}, r = Math.max(15 * px, Math.hypot(b.w, b.h) + 5 * px) * (1 + .7 * Math.max(0, 1 - u * 4));
  for (const [c, w] of [['#2a1633', 4.5], [q.c, 2.4]]) { g.strokeStyle = c; g.lineWidth = w * px; g.beginPath(); g.arc(b.x, b.y, r, 0, 6.29); g.stroke(); }
  g.restore();
});

/* ---------- aircraft keep clear of each other ---------- */
const smFlying = o => !o.dead && !ldDown(o);
function smLead() { if (act?.scout && !act.dead) return act; const l = flyers().filter(smFlying); return l.find(o => o.sel) || shMaster(l) || l[0] || null; }   // the one the player looks at
const smStrip = o => !!o.ld?.on || o.ld?.m === 'up';                // on its way down to the strip or up from it: that path is fixed
const smOrder = () => { const m = smLead(), v = o => smStrip(o) ? 0 : o === m ? 1 : o.ld ? 2 : 3; return flyers().filter(smFlying).map((o, i) => ({o, k: v(o) * 9 + i})).sort((a, b) => a.k - b.k).map(q => q.o); };   // who may stay where it is: one that is just coming down or going up, the led one, those that wait for the strip
function smPlace(l) {                                            // each of the others flies to the place closest to where it wants to be that is `gap` clear of those before it
  const set = [];
  for (const o of l) {
    const x = o.goX ?? ldAt(o) ?? o.tx; o.smX = undefined; let at = x;
    if (set.length && !o.pin && o.goX === undefined && !o.ld && set.some(q => Math.abs(q - x) < SM.gap - .01)) {
      const free = set.flatMap(q => [q - SM.gap, q + SM.gap]).filter(v => v >= 6 && v <= WORLD - 2 && set.every(q => Math.abs(q - v) > SM.gap - .01)); if (free.length) { at = free.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; o.smX = at; }
    }
    set.push(at);
  }
}
const smTALL = 2.2, smWIDE = 5.4;                                  // room one aircraft takes on the screen, in metres
function smLanes(l, dt) {                                        // two that meet on their way pass above and below each other. Only the drawing: heights in the game stay as they are
  const set = [], top = evTop();
  for (const o of l) {
    const y = evY(o.y), near = set.filter(q => { const x = o.x - q.o.x, v = o.vx - q.o.vx; return Math.min(Math.abs(x), Math.abs(x + v * .35), Math.abs(x + v * .7)) < smWIDE || x * (x + v * .7) < 0; }), d = o.smDy || 0; let to = 0;
    const clear = v => near.every(q => Math.abs(y + v - q.y) >= smTALL - .01);
    if (!smStrip(o) && near.length && !clear(0)) {
      const all = [y, 3, top, ...near.flatMap(q => [q.y - smTALL, q.y + smTALL])].filter(v => v >= 3 && v <= Math.max(top, y)).map(v => ({d: v - y, room: Math.min(smTALL, ...near.map(q => Math.abs(v - q.y)))}));
      to = all.sort((a, b) => Math.abs(b.room - a.room) > .05 ? b.room - a.room : Math.abs(a.d - d) + Math.abs(a.d) * .3 - Math.abs(b.d - d) - Math.abs(b.d) * .3)[0].d;   // the free height closest to where it is already; with none free, the one with the most room
    }
    o.smDy = d + cl(to - d, -8 * dt, 8 * dt); set.push({o, y: y + to});
  }
}
plug('step', dt => { const l = smOrder(); if (l.length > 1) { smPlace(l); smLanes(l, dt); } else for (const o of l) { o.smX = undefined; o.smDy = (o.smDy || 0) * .9; } });

/* ---------- once a frame: what may be shown ---------- */
let smLinks = new Set(), smBusy = false, smOdd = 0, smHaze = .5, smBarY = 0, smBarT = 0;
const smBar = () => smBarY || 52;                                  // bottom of the top bar in px. The page is asked now and then only: it costs a layout
function smLook() { const r = [...($('top')?.children || [])].map(e => e.getBoundingClientRect?.()).filter(r => r?.height).map(r => r.bottom); smBarY = r.length ? Math.max(...r) : 0; }
plug('cardsReady', smLook); addEventListener('resize', smLook);
function smFrame() {
  if (now - smBarT > 1 || now < smBarT) { smBarT = now; smLook(); }
  const l = [...drones.filter(d => d.cmd && !d.dead), ...flyers().filter(o => o.spot && !o.dead), ...bombs.filter(b => b.gu)].filter(q => q.lkT !== undefined && now - q.lkT < SM.link && now >= q.lkT);
  smLinks = new Set(l.sort((a, b) => b.lkT - a.lkT).slice(0, SM.links));
  const on = x => x > cam && x < cam + viewW; let n = 0; for (const e of ens) if (seen(e) && on(e.x)) n++; for (const d of drones) if (on(d.b.getPosition().x)) n++; for (const o of flyers()) if (on(o.x)) n++; for (const b of bombs) if (on(b.x)) n++;
  smBusy = n > SM.busy; smHaze += ((smBusy ? .3 : .5) - smHaze) * .05;
}
const smLess = () => smBusy && (smOdd ^= 1) === 1;                 // in a crowd every second puff of smoke and every second splinter is left out

/* ---------- soldiers and drones stand out ---------- */
function smZoom(e, f) {                                          // grows about its feet, an aircraft about its middle, which on a low screen also comes out from under the top bar
  const z = smZ(e), y = e.air ? e.y + 1 : e.veh ? 0 : e.y, up = e.air ? evY(y) - y : 0; if (z === 1 && !up) { f(e); return; }
  g.save(); g.translate(e.x, y + up); g.scale(z, z); g.translate(-e.x, -y); f(e); g.restore();
}
const smRimC = () => theme.lt ? '#fff6e690' : '#fff6e6b8';
function smBody(k, bob, f) {                                     // a light edge behind a soldier: the outline of the legs, body and helmet of drawSoldier
  const w = 1 / (s * cl(SM.small / (1.95 * s), 1, SM.big)), c = smRimC(); for (const q of [-k, k]) line(g, c, .19 + w * 2, 0, .82 + bob, q * .7 + f * .06, .45, q, .1);
  rnd(g, c, -.27 - w, .76 + bob - w, .54 + w * 2, .74 + w * 2, .15); disc(g, c, 0, 1.75 + bob, .25 + w, .22 + w);
}
function smRim(d) {                                              // the same for one of our drones: dark on snow, light elsewhere. It shows that the player has it when it is brighter
  if (d.dead) return; const q = DR[d.i], w = 1.2 / s, c = theme.snow ? '#2b2433a0' : '#fff6e680';
  if (q.rc) rnd(g, c, -q.hw - w, -q.hh - w, (q.hw + w) * 2, (q.hh + w) * 2, q.hw + w); else rnd(g, c, -q.hw * .62 - w, -.2 - w, q.hw * 1.24 + w * 2, .4 + w * 2, .2);
}

/* ---------- texts over the field ---------- */
const smWorth = p => (p.n ? Math.min(3, p.n / 100) : 4) + p.t;     // points go before words, old before new
function smPop(p) {
  const m = /^\+(\d+)$/.exec(p.s); p.t0 = now;
  if (m) {
    p.n = +m[1]; const q = pops.find(q => q.n && now - q.t0 < 1 && Math.abs(q.x - p.x) < 7 && Math.abs(q.y - p.y) < 7);
    if (q) { q.n += p.n; q.x = (q.x + p.x) / 2; q.y = Math.max(q.y, p.y); q.t = 1.3; q.t0 = now; smSay(q); return; }
  } else { const q = pops.find(q => q.s === p.s && Math.abs(q.x - p.x) < 12); if (q) { q.t = p.t; return; } }
  pops.push(p); while (pops.length > SM.texts) pops.splice(pops.indexOf(pops.reduce((a, b) => a === p || b !== p && smWorth(b) < smWorth(a) ? b : a)), 1);
}
function smSay(p) { p.s = '+' + p.n + (p.k > 1 ? ' ×' + p.k : ''); if (p.k > 1) { p.c = '#ffd166'; p.z = Math.min(1.5, 1.1 + p.k * .06); } }
function smMulti(x, y, k) {                                      // several at one blow: told on their points, not in a text of its own
  const q = pops.filter(q => q.n && now - q.t0 < .05).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!q) return; q.k = Math.max(q.k || 0, k); smSay(q);
}
function smPops(gy) {
  g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#2a1633'; g.lineJoin = 'round'; const o = act?.scout && !act.dead ? act : null, busy = [], top = smBar() + 4;
  if (o) { const x = (o.x - cam) * s, y = gy - evOY(o) * s; busy.push([x - 2.6 * s, y - (phTall() ? 3.6 : 1.9) * s, x + 2.6 * s, y + 1.7 * s + (evHigh(o) > .3 ? 28 : 0)]); }
  for (const p of [...pops].reverse()) {                         // the newest gets its place first
    const f = Math.round((phone() ? 15 : 18) * p.z); g.direction = p.n ? 'ltr' : 'rtl'; g.font = `400 ${f}px Lalezar,Tajawal,sans-serif`;
    const w = g.measureText(p.s).width / 2 + 3, y0 = Math.max(top + f, gy - evY(p.y) * s), col = phone() && phSide.w && y0 < phSide.b + f;   // col: beside the round buttons of a low screen, not under them
    const x = cl((p.x - cam) * s, Math.min(w + 4 + (col ? phSide.l : 0), W / 2), Math.max(W - w - 4 - (col && act ? phSide.r : 0), W / 2)); let y = y0;
    const box = v => [x - w, v - f, x + w, v + f * .3], hit = v => busy.find(b => { const a = box(v); return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; });
    let y1 = y; for (let i = 0, b; i < 6 && (b = hit(y1)); i++) y1 = b[1] - f * .3 - 1; if (y1 < top + f || hit(y1)) { y1 = y; for (let i = 0, b; i < 6 && (b = hit(y1)); i++) y1 = b[3] + f + 1; } y = y1;
    if ((p.x - cam) * s < -40 || (p.x - cam) * s > W + 40 || hit(y)) { p.at = null; continue; } p.at = box(y); busy.push(p.at);
    g.globalAlpha = Math.min(1, p.t * 2); g.strokeText(p.s, x, y); g.fillStyle = p.c; g.fillText(p.s, x, y);
  }
  g.globalAlpha = 1;
}

/* ---------- tips: on a phone one line at a time, a long one in parts ---------- */
const smPhone = () => phone(); let smParts = null;
const smCss = document.createElement('style'); smCss.textContent = '#hud #tip.one{white-space:nowrap;font-size:14px;line-height:1.35;padding:4px 12px;border-radius:10px}'; document.head.append(smCss);
function smLines(t, max) {                                       // cut at the end of a sentence, else at a comma, else between words into parts of about the same length; no part ends on : or ،
  g.save(); g.font = '700 14px Tajawal,sans-serif'; const len = q => g.measureText(q).width * 1.06, wide = q => len(q) > max, out = [];
  const even = q => { for (let n = Math.ceil(len(q) / max); ; n++) for (let m = len(q) / n; m <= max; m += 6) { const l = ['']; for (const w of q.split(' ')) { const i = l.length - 1, b = l[i] ? l[i] + ' ' + w : w; if (l[i] && len(b) > m) l.push(w); else l[i] = b; } if (l.length <= n) return l; if (n > 20) return l; } };
  const cut = (q, by) => { if (!wide(q)) { out.push(q); return; } const k = [/(?<=[.!؟:]) /, /(?<=،) /][by]; if (!k) { out.push(...even(q)); return; }
    let a = ''; for (const w of q.split(k)) { const b = a ? a + ' ' + w : w; if (a && wide(b)) { cut(a, by + 1); a = w; } else a = b; } if (a === q) cut(q, by + 1); else cut(a, by + 1); };
  cut(t, 0); g.restore(); return out.map(q => q.replace(/[:،]$/, ''));
}
function smTip(t, sec) {                                         // sets the text; answers how long the tip stays
  const e = $('tip'), one = smPhone(); e.classList.toggle('one', one); const l = one ? smLines(t, parseFloat(getComputedStyle(e).maxWidth) - 26) : [t]; e.textContent = l[0]; e.setAttribute('aria-label', t);
  if (l.length < 2) { smParts = null; return sec; }
  const T = Math.max(sec, l.length * SM.tip), n = l.reduce((a, q) => a + q.length + 8, 0); let left = T; smParts = l.map(q => { const r = {q, at: left}; left -= T * (q.length + 8) / n; return r; }).slice(1); return T;
}
function smTipOn() { if (smParts?.length && tipT > 0 && tipT <= smParts[0].at) $('tip').textContent = smParts.shift().q; }

Object.assign(self.__game, {SM, smAt, smBox, smZ, smList, smEnough, smSend, smTake, smRoom, smLines, smPhone, smFlying, evOY, evView});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({get smart() { return smOn; }, set smart(v) { smOn = v; }, get smRing() { return smRing; }, get smLast() { return smLast; }, get smCalls() { return smCalls; }, get smLead() { return smLead(); }, get smLinks() { return smLinks; }, get smBar() { return smBar(); }, get smBusy() { return smBusy; }, get smParts() { return smParts; }}));
