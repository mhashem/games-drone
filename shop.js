'use strict';
/* ---------- the shop: stronger drones, stronger aircraft, a second aircraft of each kind; and who is master, who is servant ----------
   Gold is one purse with the base: bdNow.m (build.js). shOwn = what the player really has (saved), shNow = what this stage uses: shOwn itself,
   or a lent copy when the player jumped ahead, exactly as for the base. d = level of each drone (0 to 5, by its place in DR),
   a = level of each kind of aircraft (0 to 3), x = the bought second ones (0 or 1).
   What a level does is in game.js: LVP and LVS for drones, airHp, airEye and mslN for the heron, pnMs in planes.js. */
const SH = {top: 5, atop: 3, step: [100, 250, 500, 900, 1400], drone: [1, 1.2, 1, 1, 1.2, 1.3, 1.3, 1.4],
  air: {her: [400, 1000, 1800], reaper: [600, 1300, 2100], tb2: [400, 900, 1600]}, buy: {her2: 600, reaper2: 1500, tb22: 700},
  gap: 14, home: 20, every: 8, slow: 12, lend: {her2: 12, reaper2: 34, tb22: 38}};
/* gap = metres between the master and the servant next to it, home = where the first servant waits while the master is over the base,
   every, slow = stages for one lent level of a drone, of an aircraft; lend = from which stage a jump ahead lends the second aircraft */
const SHA = ['her', 'reaper', 'tb2'], SHX = ['her2', 'reaper2', 'tb22'], SHN = {her: 'هيرون', reaper: 'ريبر', tb2: 'بيرقدار'};
const shLvOf = k => k === 'her' ? 1 : PN[k].lv, shZero = () => ({d: DR.map(() => 0), a: SHA.map(() => 0), x: SHX.map(() => 0)}), shCopy = q => ({d: [...q.d], a: [...q.a], x: [...q.x]});
let shOwn = shZero(), shNow = shOwn, shPurse = null, shLnT = -9, shFx = {}, shTop = {t: -1, e: null}, shSaid = null;
BOOST.lv = i => shNow.d[i] || 0; BOOST.air = k => shNow.a[SHA.indexOf(k)] || 0;

/* the second ones: planes.js handles them by the same rules as the first; the heron's numbers are its own from game.js */
for (const [k, of, name, label, key, col] of [['her2', 'her', 'هيرون 2', 'الهيرون التاني', 'KeyJ', '#a5f3d3'], ['reaper2', 'reaper', 'ريبر 2', 'الريبر التاني', 'KeyF', '#c4dfff'], ['tb22', 'tb2', 'بيرقدار 2', 'البيرقدار التاني', 'KeyG', '#dcf9ae']])
  PN[k] = {...(PN[of] || {alt: HY, vmax: 15, see: 19, hp: 1, home: POST, back: 14, ms: MSL.n, hv: 0, cd: MSL.cd, k: 1}), kind: of, lv: {her2: 6, reaper2: 25, tb22: 31}[k], n: name, label, key, col, wait: 26, use: '', tip: `صار معك ${name}. بيرافق الماستر لحالو`, lost: `وقّعوا ${label}! بيرجع بعد شوي`, own: () => shNow.x[SHX.indexOf(k)] > 0};
PNK.splice(0, PNK.length, 'her2', 'reaper', 'reaper2', 'tb2', 'tb22');

/* ---------- what is lent on a jump ahead: about what a player who spends as they go has by then ---------- */
function shFloor(q, L) {
  DR.forEach((d, i) => q.d[i] = Math.max(q.d[i], cl((L - Math.max(1, d.lv)) / SH.every | 0, 0, SH.top)));
  SHA.forEach((k, i) => q.a[i] = Math.max(q.a[i], cl((L - shLvOf(k)) / SH.slow | 0, 0, SH.atop)));
  SHX.forEach((k, i) => { if (L >= SH.lend[k]) q.x[i] = 1; }); return q;
}
HOOK.build = [L => {                                             // right after build.js, which decides whether this stage runs on a loan and with which purse
  shFx = {}; shTop = {t: -1, e: null}; shSaid = null;
  if (!bdLent()) shNow = shOwn; else { if (shPurse !== bdNow) shNow = shCopy(shOwn); if (bdLend) shFloor(shNow, L); else shNow = shZero(); }
  shPurse = bdNow;
  const bare = q => !q.d.some(Boolean) && !q.a.some(Boolean);
  if (L === 2 && bare(shNow)) hint(phone() ? 'جمّعت ذهب! كبوس عليه فوق لتقوّي الدرونز' : 'جمّعت ذهب! فيك تقوّي الدرونز من تبويب «تطوير»', 6, 12, () => bar !== 'up' && bare(shNow));
  const k = SHX.find(k => PN[k].lv === L); if (k && !PN[k].own()) hint(`فيك تشتري ${SHN[PN[k].kind]} تاني ` + (phone() ? 'من المتجر: كبوس على الذهب فوق' : 'من تبويب «طيارات»'), 6, 22, () => !PN[k].own());
}, ...(HOOK.build || [])];
plug('build', () => { for (const k in pnF) pnF[k].esc = !!PN[k].own; });
plug('save', () => ({sh: shCopy(shOwn)}));
plug('load', sv => {
  const q = sv.sh || {}, num = (v, top) => Number.isFinite(+v) ? cl(Math.floor(+v), 0, top) : 0, row = (z, l, top) => z.map((_, i) => num(l?.[i], top)), z = shZero();
  shOwn = {d: row(z.d, q.d, SH.top), a: row(z.a, q.a, SH.atop), x: row(z.x, q.x, 1)}; shNow = shOwn; shPurse = null;
});

/* ---------- buying. Keys: d0 to d7 = a drone, her, reaper, tb2 = a kind of aircraft, her2, reaper2, tb22 = a second one ---------- */
function shItem(k) {                                             // {act: 'buy' | 'full', price, lv, top, n} or null when this stage does not have it
  if (/^d\d$/.test(k)) { const i = +k[1]; if (!DR[i] || level < DR[i].lv) return null; const lv = shNow.d[i]; return {act: lv < SH.top ? 'buy' : 'full', price: lv < SH.top ? Math.round(SH.step[lv] * SH.drone[i] / 10) * 10 : 0, lv, top: SH.top, n: DR[i].n}; }
  let i = SHA.indexOf(k); if (i >= 0) { if (level < shLvOf(k)) return null; const lv = shNow.a[i]; return {act: lv < SH.atop ? 'buy' : 'full', price: SH.air[k][lv] || 0, lv, top: SH.atop, n: SHN[k]}; }
  i = SHX.indexOf(k); if (i < 0 || level < PN[k].lv) return null;
  return {act: shNow.x[i] ? 'full' : 'buy', price: shNow.x[i] ? 0 : SH.buy[k], lv: shNow.x[i], top: 1, n: PN[k].n};
}
const shCan = k => { const q = shItem(k); return !!q && q.act === 'buy' && bdNow.m >= q.price; };
function shGrow(k) {                                             // the ones in the air get the new level at once
  for (const o of flyers()) {
    if (o.dead || (o.pn ? PN[o.pn].kind : 'her') !== k) continue; const m = Math.round((12 + level) * (o.pn ? PN[o.pn].hp : 1) * airHp(k)); o.hp += m - o.max; o.max = m;
    if (o.msl !== undefined) o.msl++; else o.ms += k === 'reaper' ? 2 : 1; pop(o.x, evY(o.y) + 2, 'أقوى!', '#ffd166', 1.1);
  }
}
function shBuy(k) {
  const q = state === 'play' && shItem(k); if (!q) return false;
  if (q.act === 'full') { tip('وصلت لآخر مستوى', 1.6); return false; }
  if (bdNow.m < q.price) { tip(`ناقصك ${q.price - bdNow.m} ذهب`, 1.6); tone(220, 160, .14, .16, 'square'); return false; }
  bdNow.m -= q.price;
  if (k[0] === 'd') { shNow.d[+k[1]]++; pop(4, 5.6, `${q.n} ${q.lv + 1}`, '#ffd166', 1.1); }
  else if (SHA.includes(k)) { shNow.a[SHA.indexOf(k)]++; shGrow(k); cards(); }
  else {
    shNow.x[SHX.indexOf(k)] = 1; const f = {...pnF, [k]: {o: null, T: 1, w: 0, first: false, esc: true}}; pnF = {}; for (const q of PNK) if (f[q]) pnF[q] = f[q];
    cards(); tip(PN[k].tip, 4);
  }
  for (let i = 0; i < 10; i++) P('spark', rr(2.6, 6.6), rr(3, 4), rr(-4, 4), rr(3, 8), rr(.3, .6), .06);
  tone(980, 1480, .1, .22, 'triangle'); setTimeout(() => tone(1480, 1980, .12, .2, 'triangle'), 90);
  saveNow(); hud(); const b = shCard(k); if (b) { b.classList.remove('done'); void b.offsetWidth; b.classList.add('done'); } return true;
}
const shCard = k => $('bot').querySelector(`[data-sh=${k}]`);
plug('click', b => { const k = b.dataset.sh; if (!k) return false; if (k === 'esc') shCall(); else shBuy(k); return true; });

/* ---------- master and servants ----------
   The master is the aircraft the player leads, else the first heron, else the first one in the air. The others serve it: they all share one slow
   beat (pace in game.js), leave it its next target, and take what is left. f.esc on an entry of pnF: this one flies along with the master. */
const shLive = () => flyers().filter(o => !o.dead && !(typeof ldDown === 'function' && ldDown(o)));   // one on the ground (landing.js) neither leads nor serves
const shMaster = (l = shLive()) => l.length < 2 ? null : l.find(o => o.sel) || l.find(o => o === her) || l[0];
const shAll = () => Object.values(pnF).every(f => f.esc);        // every servant but the first heron, which keeps the base
function shCall() {                                              // the card «مرافقة»: all come along, or all stay where they are
  if (state !== 'play') return; const on = !shAll(); for (const k in pnF) { pnF[k].esc = on; if (pnF[k].o) pnF[k].o.shT = undefined; }
  shLnT = now; tip(on ? 'كل الطيارات بترافق الماستر' : 'كل طيارة بتضل مطرحها', 2.5); hud();
}
function shSlot(m, i) {                                          // behind the master, ahead of it, further behind... ; over the base side by side
  if (guard(m)) return SH.home + i * 6; const d = SH.gap * ((i >> 1) + 1), x = m.x + (i % 2 ? d : -d);
  return cl(x, 6, WORLD - 2);
}
plug('step', () => {
  const m = shMaster(); let i = 0;
  for (const k in pnF) {
    const f = pnF[k], o = f.o; if (!o || o.dead) continue;
    if (o.shT !== undefined && o.tx !== o.shT) f.esc = false;    // the player steered it, or sent it home: it stays there
    if (o.ld) { o.shT = o.tx; continue; }                         // landing.js has it: a new place to go to would break the landing off
    if (f.esc && m && o !== m && !o.sel) { o.tx = shSlot(m, i++); o.evTx = o.tx; }   // evTx: evade.js must not take this for the player's hand
    o.shT = o.tx;
  }
  if (m !== shSaid) { shLnT = now; if (m && shSaid && m.sel) pop(m.x, m.y + 3.4, 'ماستر', '#ffd166', 1); shSaid = m; }
});
const shBoss = d => lead(d.lead || d);                           // whose drone it is; a wing of a trio belongs to the aircraft of its leader
const shFair = (d, e) => !d.cmd || !ask('taken', e, shBoss(d), true);   // may this drone take e by itself when its target died?
const shBusy = (e, h) => drones.some(d => !d.dead && d.lock?.e === e && d.cmd && shBoss(d) !== h && !shBoss(d)?.dead) || bombs.some(b => b.pn && b.e === e && b.pn !== h.pn);
function shNext(m) {                                             // what the master goes for next; worked out once a tick
  if (shTop.t === now && shTop.m === m) return shTop.e; const [a, b] = span(m);
  const q = evRank(ens.filter(e => NAME[e.kind] && !e.dead && seen(e) && e.x > a && e.x < b), guard(m)).find(({e}) => coming(e) < e.hp && !shBusy(e, m) && suits(e).some(i => level >= DR[i].lv && charge[i] >= 1));
  shTop = {t: now, m, e: q ? q.e : null}; return shTop.e;
}
plug('taken', (e, h, own) => {                                   // may h go for e? own = with its own missile: that needs no drone from the base, so it need not wait for the master. The bosses are for everybody: one drone at a time would never bring them down
  if (e.kind === 'boss') return false; const m = shMaster(); if (!m) return false;
  return shBusy(e, h) || !own && h !== m && shNext(m) === e;
});

/* ---------- drawing ---------- */
function shCrown(c, x, y, z = 1) { poly(c, '#2a1633', x - .62 * z, y - .1 * z, x - .74 * z, y + .72 * z, x - .32 * z, y + .48 * z, x, y + .98 * z, x + .32 * z, y + .48 * z, x + .74 * z, y + .72 * z, x + .62 * z, y - .1 * z); poly(c, '#ffd166', x - .5 * z, y, x - .58 * z, y + .5 * z, x - .27 * z, y + .3 * z, x, y + .74 * z, x + .27 * z, y + .3 * z, x + .58 * z, y + .5 * z, x + .5 * z, y); rect(c, '#e08a1e', x - .5 * z, y, z, .12 * z); }
plug('drawFront', () => {
  if (state === 'menu') return; const l = shLive(), m = shMaster(l); if (!m) return; const y = evOY(m);
  if (now - shLnT < 2 && now >= shLnT) { g.save(); g.setLineDash([.5, .6]); g.lineDashOffset = calm ? 0 : -now * 2; g.globalAlpha = .5; for (const o of l) if (o !== m) line(g, '#ffd166', .05, m.x, y, o.x, evOY(o)); g.restore(); }
  const top = y + (m.hp < m.max ? 2.1 : 1.7); if (top + 1 < evTop()) shCrown(g, m.x, top); else shCrown(g, m.x + m.dir * 2.5, y - .1, .85);   // no room under the top bar: in front of the nose
});
/* gold on a drone, more with each level: stripes on the body, fins from the third on, a halo at the fifth. y0: a racer, whose nose is up */
function shTrim(c, i, w, y0) {
  const n = BOOST.lv(i); if (!n) return; const G1 = '#ffd166', G2 = '#e08a1e';
  if (y0 !== undefined) {
    if (n > 2) for (const k of [-1, 1]) poly(c, G2, k * w * .8, y0 + .34, k * (w + .05 + n * .03), y0 + .16, k * w * .7, y0 + .12);
    for (let j = 0; j < n; j++) rect(c, G1, -w * .72, y0 + .2 + j * .075, w * 1.44, .04);
  } else {
    if (n > 2) for (const k of [-1, 1]) poly(c, G2, k * w * .3, .18, k * w * (.42 + n * .02), .22 + n * .05, k * w * .5, .16);
    for (let j = 0; j < n; j++) poly(c, G1, w * (-.5 + j * .19), -.12, w * (-.42 + j * .19), -.12, w * (-.36 + j * .19), .12, w * (-.44 + j * .19), .12);
  }
  if (n > 4) { const a = c.globalAlpha; c.globalAlpha = a * .7; c.strokeStyle = G1; c.lineWidth = .05; c.beginPath(); y0 === undefined ? c.ellipse(0, .02, w * 1.12, .42, 0, 0, 6.29) : c.ellipse(0, y0 + .6, w + .13, .78, 0, 0, 6.29); c.stroke(); c.globalAlpha = a; }
}

/* ---------- cards ---------- */
const bdCoinSvg = '<svg class="bdc" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9"/><circle cx="10" cy="10" r="5.500"/></svg>';   // also on the cards of build.js
const shStars = (n, all) => `<span class="shs">${Array.from({length: all}, (_, i) => `<b class="${i < n ? 'f' : ''}"></b>`).join('')}</span>`, shPrice = `<span class="bdp">${bdCoinSvg}<bdi></bdi></span>`;
const shSell = (k, name, c, all) => card(`data-sh="${k}"`, name, c, (all ? shStars(0, all) : '') + shPrice);
plug('cards', q => {
  if (q === 'up') return DR.map((d, i) => level >= d.lv ? shSell('d' + i, d.n, d.c, SH.top) : '').join('') + SHA.map(k => shItem(k) ? shSell(k, SHN[k], k === 'her' ? '#5ce0c0' : PN[k].col, SH.atop) : '').join('');
  if (q !== 'planes') return '';
  return SHX.map(k => !phone() && shItem(k)?.act === 'buy' ? shSell(k, PN[k].n, PN[k].col) : '').join('') + (Object.keys(pnF).length ? card('data-sh="esc"', 'مرافقة', '#ffd166') : '');
});
function shArt(b, k) {
  const c = b.querySelector('canvas').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 184, 92);
  if (k[0] === 'd') { c.setTransform(54, 0, 0, -54, 92, 44); drawDrone(c, +k[1], gen(), .4); return; }
  if (k === 'esc') { c.setTransform(20, 0, 0, -20, 92, 46); for (const [x, y, z] of [[-1.9, -.7, .62], [.75, .25, .9]]) { c.save(); c.translate(x, y); c.scale(z, z); plane(c, .4); c.restore(); } c.setLineDash([.3, .3]); line(c, '#ffd166', .12, -1.1, -.2, -.35, .1); c.setLineDash([]); shCrown(c, .8, 1.15, 1); return; }
  const f = PN[k]?.kind || k, z = {her: 34, reaper: 27, tb2: 28}[f]; c.setTransform(z, 0, 0, -z, {her: 92, reaper: 88, tb2: 104}[f], 46); PN[k] ? pnDraw(c, k, .4, false, 0, 0) : plane(c, .4);
}
plug('cardsReady', () => {
  const put = (b, n) => { if (b && n) b.querySelector('.nm').insertAdjacentHTML('beforebegin', shStars(n, n)); };
  $('bot').querySelectorAll('[data-i]').forEach(b => put(b, BOOST.lv(+b.dataset.i)));
  for (const k of ['', ...Object.keys(pnF)]) { const b = evCard(k); if (!b) continue; put(b, BOOST.air(k ? PN[k].kind : 'her')); b.insertAdjacentHTML('beforeend', '<span class="rk" hidden><svg viewBox="0 0 20 15"><path d="M2 14L1 4l5 4 4-7 4 7 5-4-1 10z"/></svg><u></u></span>'); const bar = b.querySelector('i'); b.append(bar); }   // the health bar stays the last child
});
plug('tab', k => {                                               // up to stage 20 the heron's card is with the drones, as always; the aircraft tab shows it too
  if (!early() || phone()) return; const h = $('her'), at = $('bot').querySelector(`[data-g=${k === 'planes' ? 'planes' : 'air'}]`); if (!h || !at || h.parentNode === at) return; k === 'planes' ? at.prepend(h) : at.append(h);
});
function shHud() {
  const l = shLive(), m = shMaster(l); let hot = false;
  for (const k of ['', ...Object.keys(pnF)]) {
    const b = evCard(k), o = k ? pnF[k].o : her, r = b?.querySelector('.rk'); if (!r) continue; const say = !m || !o || o.dead ? '' : o === m ? 'ماستر' : 'خادم'; if (r.dataset.k === say) continue;
    r.dataset.k = say; r.hidden = !say; r.lastElementChild.textContent = say; r.classList.toggle('m', say === 'ماستر'); b.setAttribute('aria-label', (k ? PN[k].n : 'هيرون') + (say ? '، ' + say : ''));
  }
  for (const b of $('bot').querySelectorAll('[data-sh]')) {
    const k = b.dataset.sh;
    if (k === 'esc') { const on = shAll(); if (b.dataset.key !== String(on)) { if (!b.dataset.key) shArt(b, k); b.dataset.key = on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } continue; }
    const q = shItem(k), can = shCan(k), key = [q.act, q.lv, can].join(); hot = hot || can; if (b.dataset.key === key) continue; b.dataset.key = key; shArt(b, k);
    b.classList.remove('rich', 'poor', 'full'); b.classList.add('bd', 'sh', q.act === 'full' ? 'full' : can ? 'rich' : 'poor');
    const say = q.act === 'full' ? 'كامل' : String(q.price); b.querySelector('.bdp bdi').textContent = say; b.querySelectorAll('.shs b').forEach((s1, i) => s1.className = i < q.lv ? 'f' : '');
    b.setAttribute('aria-label', q.n + (q.top > 1 ? `، مستوى ${q.lv} من ${q.top}` : '') + '، ' + say + (q.price ? ' ذهب' : ''));
  }
  $('bot').querySelector('[data-tab=up]')?.classList.toggle('hot', hot && bar !== 'up' && !shNow.d.some(Boolean) && !shNow.a.some(Boolean));   // only until the first upgrade: later there is nearly always something to buy
}
plug('hud', shHud); plug('cardsReady', shHud);

Object.assign(self.__game, {SH, SHA, SHX, shBuy, shItem, shCan, shFloor, shZero, shCopy, shMaster, shNext, shBusy, shSlot, shCall, shAll, command});
Object.defineProperties(self.__game, {sh: {get: () => ({now: shNow, own: shOwn, lent: shNow !== shOwn})}});
