'use strict';
/* ---------- phones: up to 560 px wide, or up to 480 px high (phone() in game.js) ----------
   The bar of the large screen would take 40% of a phone. Here the fight has the screen, and what is needed during it is a dock of round buttons:
   drones, aircraft, guns (each opens a tray with its cards over the field), and, only while there is something to do, blast / rockets,
   automatic / manual, and landing. Portrait: the dock lies along the bottom, on the earth under the ground line. Landscape: what the player
   picks stands at the left edge, over the base; what acts now at the right one, high above the ground, because the enemy comes from there.
   Buying is not part of the fight: the gold opens the shop, a page that stops the game.
   The parts are those of game.js: #tabs is the dock, #row the tray, .card the cards, so whatever plug('cards') adds to a group shows up in its tray. */
const PH = {top: 42, dock: 66, earth: 22, side: 14, foot: 2.4, clear: 6};
/* pixels: top = the row of chips, dock = a round button with its label, earth = ground to be seen above the dock, side = ground under a low screen.
   foot, clear = metres above the ground that the left and the right column of a low screen leave free, so that they never cover a soldier, nor a house on the enemy's side */
const phSide = {w: 0, l: 0, r: 0, b: 0};                              // a low screen: px the columns take at the left and the right, and how far down the left one reaches; w = 0: no columns
let phTop = PH.top, phWas = null, phOn = false, phOpen = false, phPart = 'base';   // phWas = the last layout, phOn = the tray is open, phOpen = the shop is open
const phTall = () => phone() && !(H <= 480 && W > H);               // a phone held upright
const phPx = (id, side) => parseFloat(getComputedStyle($(id))['padding' + side]) || 0;

/* ---------- layout ---------- */
function phMode() {                                              // called by resize(), before the sizes are worked out
  const m = !phone() ? '' : phTall() ? 'port' : 'land', c = $('hud').classList, was = phWas; if (m === was) return; phWas = m; if (!m && !was) return;
  const swap = was !== null && !m !== !was;
  c.toggle('ph', !!m); c.toggle('port', m === 'port'); c.toggle('land', m === 'land');
  if (m) $('phG').prepend($('bdGold')); else $('phG').before($('bdGold'));
  if (swap && state !== 'menu') { phOn = false; if (m && /base|up/.test(bar)) bar = 'air'; if (level) { cards(); hud(); } }   // from a large window to a phone or back: the other bar. What the player holds stays
}
function phFit() {                                               // the field: as large as the highest aircraft at its normal height allows
  phTop = PH.top + phPx('top', 'Top'); const low = phPx('bot', 'Bottom'), sky = early() ? 14.4 : 16.2;
  const b = phTall() ? low + PH.dock + PH.earth : Math.max(low, 8) + PH.side;
  const zoom = phTall() ? cl((H * .67 - b - phTop) / sky, W / 20, W / 18) : 1e9;   // upright: 18 to 20 m wide, so that the empty sky over the aircraft stays about a third
  s = Math.max(Math.min(zoom, (H - b - phTop) / sky), 9.5); band = b / s; viewW = W / s;
  const side = phTall() ? 0 : 60; Object.assign(phSide, {w: side, l: side && side + Math.max(8, phPx('bot', 'Left')), r: side && side + Math.max(8, phPx('bot', 'Right')), b: H - b - PH.foot * s});
  if (phOn) requestAnimationFrame(() => phOn && phShow(true));   // turned with the tray open: the choice stays in sight
  if (phTall()) return; const at = b + PH.foot * s, z = cl((H - at - phTop - 12) / 3 - 14, 40, 52);
  const ac = b + Math.max(PH.clear * s, 90), y = cl((H - ac - phTop - 30) / 2, 40, 52);   // 90 px: over the open tray too
  for (const [k, v] of [['--at', at], ['--z', z], ['--ac', ac], ['--y', y]]) $('hud').style.setProperty(k, v + 'px');
}

/* ---------- the dock ---------- */
const PH_N = {air: 'درونز', planes: 'طيارات', guns: 'مدافع'};
plug('cardsReady', () => {
  if (!phone()) return; const d = $('tabs'), pick = document.createElement('div'), act = document.createElement('div'); pick.id = 'phC'; act.id = 'phA';
  d.setAttribute('role', 'toolbar'); d.setAttribute('aria-label', 'التحكم');
  for (const b of [...d.children]) {
    const k = b.dataset.tab; b.removeAttribute('role'); b.setAttribute('aria-controls', 'row'); pick.append(b);
    b.innerHTML = `<span class="rd"><svg viewBox="0 0 24 24">${ICON[k]}</svg><canvas width="112" height="112"></canvas></span><em></em><span class="lb">${PH_N[k]}</span><u></u>`;
  }
  act.append($('ldB'), $('boom')); d.append(pick, act); $('row').querySelectorAll('.grp').forEach(q => q.addEventListener('scroll', () => phEdge(q), {passive: true}));
});
plug('tab', () => { if (phone()) phShow(phOn); });
function phShow(on) {                                            // open or close the tray of the group `bar`
  phOn = on; $('row').classList.toggle('open', on);
  $('tabs').querySelectorAll('[data-tab]').forEach(b => { b.removeAttribute('aria-selected'); b.setAttribute('aria-expanded', on && b.dataset.tab === bar); });
  const q = on && $('row').querySelector(`[data-g=${bar}]`); if (!q) return;
  const c = q.querySelector('.on,.arm'); if (c) q.scrollLeft += c.getBoundingClientRect().left + c.offsetWidth / 2 - q.getBoundingClientRect().left - q.clientWidth / 2;   // the current choice in sight
  phEdge(q);
}
function phEdge(q) {                                             // more cards on a side: that side fades out
  const at = Math.abs(q.scrollLeft), max = q.scrollWidth - q.clientWidth; q.classList.toggle('ma', at > 4); q.classList.toggle('mz', at < max - 4);
}
function phTray(k) { if (phOn && bar === k) phShow(false); else { phOn = true; tab(k); hud(); } }
// anything outside the bar closes the tray, and does what it always does: the first tap on the field counts
document.addEventListener('pointerdown', e => { if (phOn && phone() && !e.target.closest('#bot')) phShow(false); }, true);
$('bot').addEventListener('click', e => { if (phone() && phOn && e.target.closest('.card')) phShow(false); });

function phFace(k, src, col, n, ring, say) {                      // one button: the picture of a card, or the plain icon; ring = 0 to 1 of health
  const b = $('tabs').querySelector(`[data-tab=${k}]`); if (!b) return; const key = [src?.id || src?.dataset.i || src?.dataset.gu || src?.getAttribute('aria-label'), col].join();
  if (b.dataset.key !== key) {
    b.dataset.key = key; b.classList.toggle('pic', !!src); b.style.setProperty('--c', col); const c = b.querySelector('canvas'), x = c.getContext('2d'); x.clearRect(0, 0, 112, 112);
    if (src) { const p = src.querySelector('canvas'), z = k === 'air' ? .92 : .84; x.drawImage(p, 56 - 92 * z, k === 'guns' ? 14 : 56 - 46 * z, 184 * z, 92 * z); }
  }
  const e = b.querySelector('em'); if (e.textContent !== n) e.textContent = n;
  const r = ring === null ? '' : Math.round(ring * 100) + '%'; if (b.dataset.ring !== r) { b.dataset.ring = r; b.style.setProperty('--p', r || '0%'); b.classList.toggle('ring', !!r); b.classList.toggle('low', !!r && ring < .35); }
  const t = PH_N[k] + (say ? '، ' + say : ''); if (b.getAttribute('aria-label') !== t) b.setAttribute('aria-label', t);
}
plug('hud', () => {
  if (!phone() || !$('phC')) return; const row = $('row'), col = q => q.style.getPropertyValue('--c'), name = q => q.querySelector('.nm').textContent;
  const d = row.querySelector('[data-g=air] .card.on'), n = d?.querySelector('em').textContent || ''; phFace('air', d, d ? col(d) : '#ffd166', n, null, d ? name(d) + (n ? '، جاهز ' + n : '') : '');
  const o = act?.scout && !act.dead ? act : null, p = o && evCard(o.pn), h = o ? cl(ldBar(o), 0, 1) : null; phFace('planes', p, p ? col(p) : '#fff6e6', '', h, p ? `${name(p)}، صحة ${Math.round(h * 100)}%` : '');
  const g1 = guArmed >= 0 && row.querySelector(`[data-gu="${guArmed}"]`) || null, m = String(guArmed >= 0 ? Math.floor(guList[guArmed].n + 1e-6) : guList.reduce((a, q) => a + Math.floor(q.n + 1e-6), 0));
  phFace('guns', g1, g1 ? col(g1) : '#fff6e6', guList.length ? m : '', null, (g1 ? name(g1) + ' جاهز للرماية، ' : '') + 'قذايف ' + m); $('tabs').querySelector('[data-tab=guns]')?.classList.toggle('aim', !!g1);
  $('boom').dataset.long = act?.ammo ? 1 : ''; $('phG').classList.toggle('hot', phAny()); $('phG').setAttribute('aria-label', `المتجر، معك ${bdNow.m} ذهب`);
});

/* ---------- the pause dialog has what the top row of a large screen shows ---------- */
$('base').insertAdjacentHTML('afterbegin', `<svg class="phi" viewBox="0 0 24 24" aria-hidden="true">${ICON.base}</svg>`);
function phPause() {
  if (!phone()) return; phShow(false); $('phP').hidden = false; $('phL').textContent = `مرحلة ${level}: ${stage(level).n} · ${DIFF[diff].n}`; $('phN').textContent = score; phSound();
}
function phSound() { $('phS').textContent = muted ? 'الصوت مطفي' : 'الصوت شغّال'; $('phS').setAttribute('aria-pressed', !muted); }
$('phS').onclick = () => { audio(); $('snd').onclick(); phSound(); };

/* ---------- the shop: the same goods, prices and functions as the tabs «القاعدة» and «تطوير» ----------
   Open it is a pause without the dialog, and tick() stands still, so the fight goes on exactly where it was. */
const PH_S = {base: 'القاعدة', air: 'الدرونز', planes: 'الطيارات'};
function phGoods(k) {                                            // [{key, base, name, c, q: bdItem or shItem, can, top, gives}]
  if (k === 'base') return [...Object.keys(BDI).filter(bdHas).map(i => { const q = bdItem(i); return {key: i, base: true, c: BDI[i].c, q, can: bdCan(i), top: i === 'fix' ? 0 : 3, name: BDI[i].n, gives: phBase(i, q)}; }), ...arGoods()];
  const l = k === 'air' ? DR.map((d, i) => 'd' + i) : SHA;
  return l.map(i => ({key: i, q: shItem(i)})).filter(q => q.q).map(({key, q}) => ({key, q, can: shCan(key), top: q.top > 1 ? q.top : 0, name: q.n, c: key[0] === 'd' ? DR[+key[1]].c : SHC[key], gives: phAir(key, q)}));
}
function phBase(k, q) {                                          // what the money buys, in a few words
  if (AR[k]) return arGives(k, q); const n = Math.min(3, q.lv + 1), pc = v => Math.round(v * 100) + '%';
  if (k === 'fix') return q.act === 'fine' ? 'ما بدها تصليح' : `+${BD.fix} لصحة القاعدة`; if (q.act === 'fix') return 'بيرجّع السور كامل'; if (q.act === 'full') return 'وصل لآخر مستوى';
  return k === 'wall' ? q.lv ? `متانة ${BD.hp[n]} بدل ${BD.hp[q.lv]}` : 'بيوقّف العدو قبل القاعدة' : k === 'gun' ? q.lv ? `قوة ${pc(BD.gun[n])} بدل ${pc(BD.gun[q.lv])}` : 'رشاش تاني على برج'
    : k === 'shop' ? `الدرونز بتجهز أسرع بـ ${pc(BD.rt * n)}` : `القبّة والرادار أقوى بـ ${n * 20}%`;
}
function phAir(k, q) {
  if (q.act === 'full') return 'وصلت لآخر مستوى'; if (k[0] === 'd') return `قوة +${Math.round(LVP * 100)}%، سرعة +${Math.round(LVS * 100)}%`;
  return 'صحة +25%، نظر +8%، ' + (k === 'reaper' ? 'صاروخين' : 'صاروخ') + ' زيادة';
}
const phAny = () => Object.keys(BDI).some(k => k !== 'fix' && bdHas(k) && bdCan(k)) || DR.some((d, i) => shCan('d' + i)) || SHA.some(shCan) || flCan() || bdHas('fix') && base < 80 && bdCan('fix');   // a repair is worth a dot only when it is needed
function phShop(k = phPart) {                                    // draw the page
  phPart = k; flPick = flAsk = null; $('phO').classList.remove('pick', 'from'); $('phH').textContent = 'المتجر'; const l = phGoods(k), was = document.activeElement?.dataset?.buy; $('phM').textContent = bdNow.m;
  $('phT').innerHTML = Object.keys(PH_S).map(i => `<button data-part="${i}" role="tab" aria-selected="${i === k}" aria-controls="phL2">${PH_S[i]}${phGoods(i).some(q => q.can && (q.key !== 'fix' || base < 80)) || i === 'planes' && flCan() ? '<u></u>' : ''}</button>`).join('');
  $('phL2').innerHTML = (k === 'planes' ? flPlaces() : '') + l.map(({key, name, c, q, can, top, gives}) => { const say = q.act === 'lock' ? 'مرحلة ' + BDI[key].lv : q.act === 'full' ? 'كامل' : q.act === 'fine' ? 'سليمة' : String(q.price), st = q.act === 'full' || q.act === 'fine' || q.act === 'lock' ? q.act : can ? 'rich' : 'poor';
    return `<button data-buy="${key}" class="${st}" style="--c:${c}" aria-label="${q.n || name}${top ? `، مستوى ${q.lv} من ${top}` : ''}، ${gives}، ${say}${st === 'rich' || st === 'poor' ? ' ذهب' : ''}"><canvas width="184" height="92"></canvas><span class="t"><b>${q.act === 'fix' && key === 'wall' ? 'صلّح السور' : name}</b>${top ? `<span class="lv">${'<i></i>'.repeat(top).replace(/<i>/g, (m, at) => at / 7 < q.lv ? '<i class="f">' : m)}</span>` : ''}<span class="g">${gives}</span></span><span class="p">${st === 'rich' || st === 'poor' ? bdCoinSvg : ''}${say}</span></button>`; }).join('') || '<p>هون بتعمّر سور ورشاش وغيرهن. بيفتح من المرحلة 5.</p>';
  $('phL2').querySelectorAll('[data-buy]').forEach((b, i) => l[i].base ? bdPaint(l[i].key, l[i].q, b.querySelector('canvas')) : shArt(b, l[i].key)); flPaint();
  if (k === 'base' && plAny()) $('phL2').insertAdjacentHTML('afterbegin', PL_ROW);
  if (was) $('phL2').querySelector(`[data-buy=${was}]`)?.focus({preventScroll: true});
}
function phEnter(part) {
  if (state !== 'play') return; audio(); saveNow(); if (phOn) phShow(false); ptr.down = false; for (const k in keys) keys[k] = 0; state = 'pause'; phOpen = true; if (buzz) buzz.v.gain.setTargetAtTime(0, ac.currentTime, .06);
  $('phSay').textContent = ''; $('phO').hidden = false; $('phL2').scrollTop = 0; flAt = performance.now(); phShop(part || (level < 5 && phPart === 'base' ? 'air' : phPart)); $('phX').focus({preventScroll: true});
}
function phShut() {                                              // true if it was open
  if (!phOpen) return false; phOpen = false; flPick = flAsk = null; $('phO').hidden = true; if (state === 'pause') state = 'play'; hud(); if (phone()) $('phG').focus({preventScroll: true}); else document.activeElement?.blur?.(); return true;
}
function phBuy(k) {                                              // the functions of the tabs, for the moment of the purchase in play; what they answer is shown on the page, and the tip of the fight stays as it was
  if (!phOpen) return false; const t = $('tip'), keep = [t.textContent, t.hidden, tipT, hintOn, [...hints], smParts], full = t.getAttribute('aria-label') || '', n = bdNow.m; t.textContent = ''; state = 'play'; let ok;
  try { ok = BDI[k] ? bdBuy(k) : shBuy(k); } finally { state = 'pause'; }
  const said = t.textContent && t.getAttribute('aria-label'); [t.textContent, t.hidden, tipT, hintOn, hints, smParts] = keep; t.setAttribute('aria-label', full);   // the page has room for the whole text, the tip shows it in parts
  $('phSay').textContent = said || (ok ? `تمّ. دفعت ${n - bdNow.m} ذهب` : ''); $('phSay').className = ok ? 'ok' : ''; phShop(); if (ok && !calm) $('phL2').querySelector(`[data-buy=${k}]`)?.classList.add('done'); return ok;
}
$('phG').onclick = () => phEnter(); $('phX').onclick = phShut;
$('phO').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || flClick(b)) return; if (b.dataset.part) { $('phSay').textContent = ''; phShop(b.dataset.part); $('phL2').scrollTop = 0; $('phT').querySelector('[aria-selected=true]').focus({preventScroll: true}); } else if (b.dataset.buy) phBuy(b.dataset.buy); });
plug('build', () => { phOn = false; phOpen = false; $('phO').hidden = true; });   // another stage, from wherever

Object.assign(self.__game, {PH, phone, phTall, phTray, phShow, phEnter, phShut, phBuy, phAny, phGoods});
Object.defineProperties(self.__game, {phOn: {get: () => phOn}, phOpen: {get: () => phOpen}, phTop: {get: () => phTop}});
