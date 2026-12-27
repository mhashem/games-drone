'use strict';
/* ---------- the fleet: two places, and an aircraft bought with gold in each ----------
   shNow.f (shop.js) = the two places: null, or {k: the kind, p: what was paid, id: the key it flies under}. The first of a kind takes the key her, reaper
   or tb2, the second her2, reaper2 or tb22 (PN in planes.js, `her` in game.js). Only the kind and the price are saved.
   One that is shot down is gone: its place stays empty until the player buys something for it. What is in the fleet at the end of a won stage goes
   on to the next one. Up to stage 10 there is no aircraft unless the player buys one, from stage 2 on; from stage 11 a stage that starts with nothing gets a free heron.
   A stage that is not won (lost, started again, left) never took place, for the fleet: flRun remembers for each place
     s = what the place holds again after such an end: what stood there at the start, or what the player put into an empty place, or changed or sold there since,
     cost = gold paid since for replacements of s, less what came back for them: returned together with s, so that failing costs nothing and brings nothing,
     park = an aircraft that this stage does not know yet (an early stage played again): a heron stands in for it, and it is back afterwards, whatever happens.
   The page where they are bought and sold is the shop of phone.js, on every screen: it stops the game. */
const FL = {price: {her: 250, reaper: 1200, tb2: 700}, was: {her: 600, reaper: 1500, tb2: 700}, sell: 2, free: 11, two: 6, fly: 3, guard: 300, back: .5};
/* was = what a second one cost in old saves, sell = first stage where one can be bought, free = first stage that gives a heron to an empty fleet, two = first stage of the second place, fly = seconds from the purchase to the take-off,
   guard = ms after a page opened during which a tap on it buys nothing: the second half of a double tap, back = share of the price that a sale returns */
const FL_SAY = {her: 'أرخص وحدة، وحارس منيح للقاعدة', reaper: 'سريع وقوي، بيصيد المدرّعات لحالو', tb2: 'اللي تحت ليزرو بياكل ضربة أقوى بالتلت'};
let flLent = 0, flRun = null, flDirty = false, flPress = false, flPick = null, flAsk = null, flAt = 0;   // flPick = {i, shop}: the page of place i is open, shop = reached from the shop; flAsk = {i, k}: waiting for a yes
const flKeys = k => k === 'her' ? ['her', 'her2'] : k === 'reaper' ? ['reaper', 'reaper2'] : ['tb2', 'tb22'];
const flIds = () => shNow.f.filter(Boolean).map(e => e.id), flHas = id => shNow.f.some(e => e && e.id === id), flFirst = () => flHas('her') ? 'her' : flIds()[0];
const flOpen = (i, L = level) => i < 1 || L >= FL.two, flName = id => id === 'her' ? SHN.her : PN[id].n, flLabel = id => id === 'her' ? SHL.her : PN[id].label;
const flLv = k => Math.max(FL.sell, shLvOf(k));                    // from which stage a kind is sold
const flWorth = f => f.reduce((a, e) => a + (e ? FL.price[e.k] : 0), 0);
const flId = (k, i) => { const o = shNow.f[1 - i]; return flKeys(k).find(id => o?.id !== id); };   // the key for a new one in place i

/* ---------- from stage to stage ---------- */
function flLend(q, L) {                                          // a jump ahead: the pair that fits the stage, unless the player's own is worth more
  const l = L < FL.free ? [] : L < PN.reaper.lv ? ['her'] : L < PN.tb2.lv ? ['her', 'reaper'] : ['reaper', 'tb2'], own = q.f.filter(e => e && shLvOf(e.k) <= L);
  if (flWorth(own) <= l.reduce((a, k) => a + FL.price[k], 0)) q.f = [0, 1].map(i => l[i] ? {k: l[i], p: 0} : null);
}
function flBegin(L) {                                            // called by the build hook of shop.js, once it is clear whether the stage runs on a loan
  const f = shNow.f, run = {q: shNow, purse: bdNow, at: [0, 1].map(() => ({s: null, cost: 0, park: null}))};
  f.forEach((e, i) => { if (!e || flOpen(i, L) && shLvOf(e.k) <= L) return; run.at[i].park = e; f[i] = flOpen(i, L) ? {k: 'her', p: 0} : null; });
  if (L >= FL.free && !f[0] && !f[1]) f[0] = {k: 'her', p: 0};
  f.forEach(e => { if (e) e.id = undefined; }); f.forEach((e, i) => { if (e) { e.id = flId(e.k, i); run.at[i].s = e; } });
  flRun = run; flDirty = false; flPick = flAsk = null;
}
const flOwed = () => flRun && flRun.q === shOwn ? flRun.at.reduce((a, q) => a + q.cost, 0) : 0;   // gold that a stage in progress gives back if it is not won; build.js saves it with the purse
const flSaved = () => (flRun && flRun.q === shOwn ? flRun.at.map(q => q.park || q.s) : shOwn.f).map(e => e && {k: e.k, p: e.p});   // the page may be closed at any moment: that is a stage not won
function flEnd(won) {
  if (!flRun) return; const {q, purse, at} = flRun; flRun = null;
  at.forEach((r, i) => { if (!won || r.park) { q.f[i] = r.park || r.s; purse.m += r.cost; } });
}
plug('leave', () => flEnd(false)); plug('lose', () => flEnd(false)); plug('win', () => flEnd(true));
plug('load', sv => {
  const q = sv.sh && typeof sv.sh === 'object' ? sv.sh : {}, num = (v, top) => Number.isFinite(+v) ? cl(Math.floor(+v), 0, top) : 0; flRun = null;
  if (Array.isArray(q.f)) { shOwn.f = [0, 1].map(i => { const e = q.f[i]; return e && SHA.includes(e.k) ? {k: e.k, p: num(e.p, FL.price[e.k])} : null; }); return; }
  // a save from before the fleet: every kind was there for free, and a second one of each could be bought. The best two stay, the price of the others comes back
  const L = num(sv.level, 1e6) || 1, x = Array.isArray(q.x) ? q.x : [], l = SHA.filter((k, i) => L >= (i ? shLvOf(k) : FL.free) || !i && num(x[0], 1)).map(k => ({k, p: 0})); SHA.forEach((k, i) => { if (num(x[i], 1)) l.push({k, p: FL.price[k], was: FL.was[k]}); });
  const best = [...l].sort((a, b) => FL.price[b.k] - FL.price[a.k] || a.p - b.p).slice(0, L >= FL.two ? 2 : 1); for (const e of l) if (e.was && !best.includes(e)) bdOwn.m += e.was;
  best.sort((a, b) => SHA.indexOf(a.k) - SHA.indexOf(b.k)); shOwn.f = [0, 1].map(i => best[i] ? {k: best[i].k, p: best[i].p} : null);
});
plug('build', L => {                                             // what is new to buy, for who does not have it
  const no = k => !shNow.f.some(e => e?.k === k), n = SHA.find(k => k !== 'her' && shLvOf(k) === L);
  if (L === FL.sell && !flIds().length) hint(`الهيرون بيكشف العدو وبيقود الدرونز. بتشتريه بـ${FL.price.her} ذهب من «طيارات»`, 7, 9, () => !flIds().length);
  if (L === FL.two && !shNow.f[1]) hint('صار في مكان لطيارة تانية. اشتريها من «طيارات»', 6, 22, () => !shNow.f[1]);
  if (n && no(n)) hint(`صار فيك تشتري ${SHN[n]}! كبوس على الذهب فوق`, 6, 20, () => no(n));
});

/* ---------- shot down, bought, sold ---------- */
const flCheap = () => Math.min(...SHA.filter(k => level >= flLv(k)).map(k => FL.price[k])), flFree = () => [0, 1].find(i => flOpen(i) && !shNow.f[i]), flCan = () => flFree() !== undefined && bdNow.m >= flCheap();
plug('down', o => {                                              // one of ours was hit for the last time: from this moment its place is empty
  if (o.out) return; o.out = true; const id = o.pn || 'her', i = shNow.f.findIndex(e => e?.id === id); if (i < 0) return;
  const n = flLabel(id), lack = flCheap() - bdNow.m; shNow.f[i] = null; flDirty = true;
  tip(`خسرت ${n}! ` + (lack > 1e6 ? '' : lack > 0 ? `ناقصك ${lack} ذهب لتشتري غيرو` : 'فيك تشتري بدالو من «طيارات»'), 4);
});
function flDeal(i, k) {                                          // k in place i, or null to sell what stands there: {price: gold to pay, under 0 = gold to get, lv: closed until this stage, same, lack}
  const e = shNow.f[i], back = e ? Math.floor(e.p * FL.back) : 0, price = (k ? FL.price[k] : 0) - back, lv = !flOpen(i) ? FL.two : k && level < flLv(k) ? flLv(k) : 0;
  return {price, lv, same: !!e && e.k === k || !e && !k, lack: Math.max(0, price - bdNow.m)};
}
function flAway(id) {                                            // sold: it is out of the game at once
  const o = id === 'her' ? her : pnF[id]?.o; if (o && !o.dead) {
    o.gone = o.out = true; o.sel = false; if (act === o) act = null; if (follow === o) { follow = null; focusX = o.x; holdCam = 2; }
    for (const q of shots) if (q.d === o) { q.d = null; stat.s--; } for (const d of drones) if (d.by === o) d.by = null; if (id === 'her') her = null; else pnF[id].o = null;
  }
  if (id !== 'her' && !pnF[id]?.o) delete pnF[id];
}
function flTrade(i, k = null) {                                  // buy k for place i, change what stands there into k, or sell it. All in one step
  if (state !== 'play' || !flRun || i !== 0 && i !== 1 || k !== null && !SHA.includes(k)) return false; const q = flDeal(i, k), e = shNow.f[i], r = flRun.at[i]; if (q.lv || q.same || q.lack) return false;
  const back = e ? Math.floor(e.p * FL.back) : 0; bdNow.m -= q.price;
  if (e) { flAway(e.id); shNow.f[i] = null; if (r.s === e && !r.park) r.s = null; else r.cost -= back; }
  if (k) {
    const n = {k, p: FL.price[k], id: flId(k, i)}; shNow.f[i] = n; if (!r.s && !r.park) { r.s = n; r.cost = 0; } else r.cost += n.p;
    if (n.id === 'her') { herT = 0; herW = 1; } else { const f = {o: pnF[n.id]?.o || null, T: 0, w: 9, first: false, esc: true}, all = {...pnF, [n.id]: f}; pnF = {}; for (const id of PNK) if (all[id]) pnF[id] = all[id]; }
  }
  tone(980, 1480, .1, .22, 'triangle'); setTimeout(() => tone(1480, 1980, .12, .2, 'triangle'), 90); saveNow(); cards(); return true;
}
function flSet(ks) {                                             // for the tests: this fleet, from now on, as if the stage had started with it
  flRun = null; if (her) flAway('her'); for (const id of Object.keys(pnF)) flAway(id); her = null; pnF = {}; shNow.f = [0, 1].map(i => ks[i] ? {k: ks[i], p: FL.price[ks[i]]} : null);
  const f = [...shNow.f]; flBegin(level); if (!f[0] && !f[1]) { shNow.f[0] = null; flRun.at[0].s = null; } herT = 1; herW = 0; for (const id of PNK) if (flHas(id)) pnF[id] = {o: null, T: 1, w: 0, first: true, esc: true}; cards();
}

/* ---------- the two cards ---------- */
const FL_PLUS = '<svg class="pl" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>', FL_LOCK = '<svg class="pl" viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg>';
function flCard(i) {
  const at = `data-fl="${i}"`, e = shNow.f[i]; if (e) return e.id === 'her' ? card('id="her" ' + at, SHN.her, SHC.her, `<span class="ms">${'<b></b>'.repeat(mslN())}</span>`) : pnCard(e.id, at);
  if (level < FL.sell && !flIds().length) return '';              // the very first stage is about the drones alone
  const lv = i ? FL.two : FL.sell; return level >= lv ? `<button class="card plus" ${at} aria-label="اشتري طيارة">${FL_PLUS}<span class="nm">اشتري طيارة</span></button>` : `<button class="card plus lock" ${at} disabled aria-label="${i ? 'المكان التاني' : 'مكان طيارة'}، من مرحلة ${lv}">${FL_LOCK}<span class="nm">من مرحلة ${lv}</span></button>`;
}
function flFresh() {                                             // first thing in hud(): new cards after a loss, but never under a finger that is just pressing one
  if (flDirty && !flPress && state === 'play') { flDirty = false; cards(); }
}
$('bot').addEventListener('pointerdown', () => { flPress = true; }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => setTimeout(() => { flPress = false; }));
plug('hud', () => {
  const can = flCan(); $('bot').querySelectorAll('.plus:not(.lock)').forEach(b => b.classList.toggle('rich', can)); $('bot').querySelector('[data-tab=planes]')?.classList.toggle('hot', can && (bar !== 'planes' || phone()));
});
plug('click', b => { if (!b.classList.contains('plus')) return false; flShow(+b.dataset.fl); return true; });
function flTake(kind, n) {                                       // the keys: the first or the second one of a kind
  const l = shNow.f.filter(e => e?.k === kind).map(e => e.id).sort((a, b) => a.length - b.length); if (l[n]) { if (l[n] === 'her') scout(); else pnTake(l[n]); } else if (!n && level >= shLvOf(kind)) tip(`ما معك ${SHN[kind]}`, 1.4);
}
const FL_KEYS = {KeyH: ['her', 0], Digit6: ['her', 0], KeyJ: ['her', 1], KeyR: ['reaper', 0], KeyF: ['reaper', 1], KeyT: ['tb2', 0], KeyG: ['tb2', 1]};
plug('key', c => {
  if (c === 'KeyV') { const i = flFree(); if (i === undefined) phEnter('planes'); else flShow(i); return true; }
  if (!FL_KEYS[c]) return false; audio(); flTake(...FL_KEYS[c]); return true;
});

/* ---------- the page: what may stand in place i. phone.js opens and closes it, and holds the game meanwhile ---------- */
function flShow(i, shop = false) {
  if (shop ? !phOpen : state !== 'play' || !flOpen(i)) return; if (!shop) phEnter('planes'); if (!phOpen) return;
  flPick = {i, shop}; flAsk = null; flDraw(); $('phSay').textContent = ''; $('phL2').scrollTop = 0;
}
const flGold = n => n > 0 ? bdCoinSvg + n : n < 0 ? bdCoinSvg + `<bdi dir="ltr">+${-n}</bdi>` : 'بلاش';
function flRow(attr, k, name, say, pill, cls, img = true) {
  return `<button ${attr} class="${cls}" style="--c:${SHC[k] || '#ffd166'}" ${/lock|same/.test(cls) ? 'disabled' : ''}>${img ? `<canvas width="184" height="92" data-art="${k}"></canvas>` : `<span class="ph">${FL_PLUS}</span>`}<span class="t"><b>${name}</b><span class="g">${say}</span></span><span class="p">${pill}</span></button>`;
}
const flPaint = () => $('phL2').querySelectorAll('[data-art]').forEach(c => shArt({querySelector: () => c}, c.dataset.art));
function flDraw() {
  flAt = performance.now(); const {i, shop} = flPick, e = shNow.f[i]; $('phO').classList.add('pick'); $('phO').classList.toggle('from', shop); $('phM').textContent = bdNow.m;
  if (flAsk) {
    const {k} = flAsk, q = flDeal(i, k), n = flLabel(e.id), pay = q.price > 0 ? `بتدفع ${q.price} ذهب` : q.price < 0 ? `بيرجعلك ${-q.price} ذهب` : 'بلا ذهب'; $('phH').textContent = 'أكيد؟';
    $('phL2').innerHTML = `<div class="ask"><div class="sw"><canvas width="184" height="92" data-art="${e.k}" style="--c:${SHC[e.k]}"></canvas><svg viewBox="0 0 24 24"><path d="M20 12H4M10 5l-7 7 7 7"/></svg>${k ? `<canvas width="184" height="92" data-art="${k}" style="--c:${SHC[k]}"></canvas>` : `<span class="coin">${bdCoinSvg}</span>`}</div><p>${k ? `بتبدّل ${n} ب${SHN[k]}؟` : `بتبيع ${n}؟`} <b>${pay}</b></p><div class="row"><button class="go" data-yes>${k ? 'أكيد، بدّلو' : 'أكيد، بيعو'}</button><button class="alt" data-no>لا، خلّيه</button></div></div>`;
  } else {
    $('phH').textContent = e ? `بدّل ${flLabel(e.id)}` : 'اشتري طيارة';
    $('phL2').innerHTML = SHA.map(k => { const q = flDeal(i, k); return flRow(`data-kind="${k}"`, k, SHN[k], q.lv ? FL_SAY[k] : q.same ? 'هيدا اللي معك هون' : q.lack ? `${FL_SAY[k]}<em>ناقصك ${q.lack} ذهب</em>` : FL_SAY[k], q.lv ? `من مرحلة ${q.lv}` : q.same ? 'معك' : flGold(q.price), q.lv ? 'lock' : q.same ? 'same' : q.lack ? 'poor' : q.price < 0 ? 'gets' : 'rich'); }).join('')
      + (e ? `<button data-kind="" class="sell"><span class="t"><b>بيع ${flLabel(e.id)}</b><span class="g">${e.p ? 'بيرجعلك نص يلّي دفعتو، وبيفضى المكان' : 'إجاك ببلاش، فما بيرجعلك شي'}</span></span><span class="p">${flGold(flDeal(i, null).price)}</span></button>` : '');
  }
  flPaint();
}
function flPlaces() {                                            // the top of the page «الطيارات» of the shop
  return '<h3>طياراتك</h3>' + [0, 1].map(i => { const e = shNow.f[i]; return e ? flRow(`data-place="${i}"`, e.k, flName(e.id), e.p ? `دفعت ${e.p}، بتنباع بـ${Math.floor(e.p * FL.back)}` : 'إجاك ببلاش', 'بدّل أو بيع', 'swap') : flOpen(i) ? flRow(`data-place="${i}"`, '', 'مكان فاضي', 'ساعة اللي بدّك بتشتري طيارة', 'اشتري', 'empty' + (flCan() ? ' rich' : ''), false) : flRow(`data-place="${i}"`, '', 'المكان التاني', 'بيساع طيارة كمان', `من مرحلة ${FL.two}`, 'lock empty', false); }).join('') + '<h3>تقوية</h3>';
}
const flPlay = f => { state = 'play'; try { return f(); } finally { state = 'pause'; } };   // the page stops the game; the deal is made as if in play
function flClick(b) {                                            // a tap on the page; true if it was one of these buttons
  const d = b.dataset, soon = performance.now() - flAt < FL.guard;
  if (d.place !== undefined) { if (!soon) flShow(+d.place, true); return true; }
  if (!flPick) return false; const {i, shop} = flPick;
  if (d.no !== undefined) { if (!soon) { flAsk = null; flDraw(); } return true; }
  if (d.kind === undefined && d.yes === undefined) return false; if (soon) return true;
  const k = flAsk ? flAsk.k : d.kind || null, q = flDeal(i, k), e = shNow.f[i];
  if (q.lack) { $('phSay').className = ''; $('phSay').textContent = `ناقصك ${q.lack} ذهب`; tone(220, 160, .14, .16, 'square'); return true; }
  if (e && !flAsk) { flAsk = {i, k}; flDraw(); return true; }
  const n = e && flLabel(e.id); if (!flPlay(() => flTrade(i, k))) return true;
  if (shop && e) { flPick = flAsk = null; phShop('planes'); flAt = performance.now(); $('phSay').className = 'ok'; $('phSay').textContent = k ? `تمّ. ${SHL[k]} بيطلع بعد ${FL.fly} ثواني` : `تمّ. بعت ${n}`; return true; }
  phShut(); if (phOn) phShow(false); tip(`${flLabel(shNow.f[i].id)} طالع بعد ${FL.fly} ثواني`, 3); if (PN[k]?.tip && !pnTold.has(k)) hint(PN[k].tip, 6, 0); return true;
}
$('bdGold').addEventListener('click', () => { if (!phone() && state === 'play') phEnter('planes'); });   // a phone has the button round it (phone.js)

Object.assign(self.__game, {FL, flTrade, flDeal, flSet, flIds, flHas, flShow, flSaved, flOwed, flLend, flName, flLabel, flCan, flClick});
Object.defineProperties(self.__game, {flRun: {get: () => flRun}, flPick: {get: () => flPick}, flAsk: {get: () => flAsk}, fleet: {get: () => shNow.f}, flAt: {get: () => flAt, set(v) { flAt = v; }}});
