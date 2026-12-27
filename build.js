/* ---------- gold and base building ----------
   Gold comes from stage 1 on, half as much up to stage 20; each part of the base has its first stage (lv). shop.js spends gold on drones and aircraft.
   Gold comes from kills and from the stars of a stage; the tab «القاعدة» spends it.
   bdOwn = what the player really has (saved). bdNow = what this stage uses: bdOwn itself, or a lent copy when the player
   jumped ahead in the open stage list, so that a stage tried early is fair and never touches the saved base. */
const BD = {from: 21, get x() { return bdAt('wall'); }, start: 150, cap: 1500, star: 100, dome: 24, tip: 16,   // from: full pay, once a purse of at least `start`, and the lent base begin here
  fix: 25, fixAt: 80, fixUp: 1.6,                                // repair: health given, first price, how the price grows in a stage
  hp: [0, 120, 280, 520], mend: [0, 80, 200, 380],               // wall health per level, price of a full wall repair per level
  gun: [0, .6, 1, 1.5], rt: .15};                                // second gun compared with the first one, recharge speed per workshop level
const BDI = {
  fix: {lv: 5, n: 'تصليح', c: '#5ce0c0'},
  wall: {lv: 5, n: 'سور', c: '#d6b37e', p: [150, 800, 1800]},
  gun: {lv: 5, n: 'رشاش', c: '#8c7ae6', p: [350, 1400, 2200]},
  shop: {lv: 8, n: 'ورشة', c: '#ffc933', p: [400, 1400, 2200]},
  art: {lv: 21, n: 'مدافع', c: '#ff6b35', p: [400, 1400, 2200]},
  dome: {lv: 24, n: 'قبّة', c: '#5fd8ff', p: [500, 1600, 2400]}};
const bdKeys = ['wall', 'gun', 'shop', 'art', 'dome'], bdZero = () => ({m: 0, g: 0, wall: 0, gun: 0, shop: 0, art: 0, dome: 0});
let bdOwn = bdZero(), bdNow = bdOwn, bdLentL = 0, bdLend = true, bdHp = 0, bdFixed = 0, bdT = 0, bdFx = {}, bdHit = 0;
const bdPay = () => (level < BD.from ? .5 : 1) / push(level, 'num'), bdLent = () => bdNow !== bdOwn;   // share of the full pay; the bigger squads of a hard stage (k in game.js) pay the same all together
const bdMax = () => BD.hp[bdNow.wall], bdUp = () => bdHas('wall') && bdHp > 0;
// guns.js and foes.js own these two; without them the cards stay away
const bdArt = () => typeof guBoost === 'undefined' ? null : guBoost, bdDome = () => typeof foBoost === 'undefined' ? null : foBoost;
const bdHas = k => level >= BDI[k].lv && (k === 'art' ? !!bdArt() : k === 'dome' ? !!bdDome() : true);
const bdSum = q => bdKeys.reduce((a, k) => a + q[k], 0);

/* ---------- what a level does ---------- */
let bdRaw = {};                                                  // the untouched values of the other files' boosts
function bdBoost(o, k, v) { if (!o) return; if (!(k in bdRaw)) bdRaw[k] = o[k] || 0; o[k] = bdRaw[k] + v; }
function bdApply() {
  const lv = k => bdHas(k) ? bdNow[k] : 0;
  BOOST.rt = 1 + BD.rt * lv('shop');
  for (const k of ['pow', 'rate']) bdBoost(bdArt(), k, lv('art'));   // counted in steps; guns.js and foes.js say what a step is worth (+20%)
  for (const k of ['dome', 'radar']) bdBoost(bdDome(), k, lv('dome'));
  if (lv('gun') && guns.gun) {
    const m = BD.gun[lv('gun')] * (1 + (guns.gun.tier - 1) * .35);
    guns.gun2 = {cd: .5, burst: 0, a: .4, ...guns.gun2, ...DEF.gun, k: 'gun', get x() { return bdAt('gun2'); }, get y() { return bdY('gun2'); }, tier: 1 + (m - 1) / .35};
  } else delete guns.gun2;
  plFit();                                                       // something new finds its place
}
function bdFloor(q, L) {                                         // nothing up to stage 21. The base a player would have by stage L, everything in balance
  const list = bdKeys.filter(k => k !== 'dome' || L >= BD.dome), most = list.length * 3, want = cl(Math.round((L - BD.from) * most / 12), 0, most);
  for (let i = 0; bdSum(q) < want && i < 99; i++) { const k = list[i % list.length]; if (q[k] <= i / list.length && q[k] < 3) q[k]++; }
  return q;
}
HOOK.build = [L => {                                             // first in line, so that every other file already sees this stage's boosts
  bdFixed = 0; bdT = 0; bdFx = {}; bdHit = 0;
  if (L > maxL) {                                           // lent; the same loan goes on while the player repeats the stage or goes to the next one
    if (bdLentL !== L && bdLentL !== L - 1 || !bdLend || bdNow === bdOwn) bdNow = {...bdOwn};
    bdLentL = L; if (bdLend) bdFloor(bdNow, L); else Object.assign(bdNow, bdZero());
  } else { bdNow = bdOwn; bdLentL = 0; }
  bdNow.m = cl(bdNow.m, bdLent() || L >= BD.from && !bdNow.g ? BD.start : 0, BD.cap); if (L >= BD.from) bdNow.g = 1;   // g: the player's own purse is filled up to `start` once, not on every restart
  bdHp = bdHas('wall') ? bdMax() : 0; bdApply();
  if (L === BDI.wall.lv) hint(phone() ? 'صار فيك تعمّر القاعدة: كبوس على الذهب فوق' : 'صار فيك تعمّر القاعدة من تبويب «القاعدة»', 6, BD.tip, () => bar !== 'base');
}, ...(HOOK.build || [])];

/* ---------- gold ---------- */
plug('die', e => { if (state === 'play' && e.kind !== 'dart') bdNow.m += Math.round(e.pts / 2 * bdPay()); });   // the enemy heron never runs out of darts, so they pay nothing
plug('win', (L, st) => {                                         // level has already moved on here, so not bdPay()
  const n = st * BD.star * (L < BD.from ? .5 : 1); bdNow.m = Math.min(BD.cap, bdNow.m + n);
  $('dp').textContent += ` ذهب: +${n}، وصار معك ${bdNow.m}${bdNow.m === BD.cap ? ' (أكتر شي بينحمل)' : ''}.${bdLent() ? ' هيدا ذهب تجربة لأنك نطّيت لقدّام، وما بينحفظ.' : ''}`;
});
plug('lose', saveNow);             // the gold of a lost stage stays, also if the page is closed now
plug('save', () => ({bd: {...bdOwn}}));
plug('load', sv => {
  const q = sv.bd || {}, num = (v, top) => Number.isFinite(+v) ? cl(Math.floor(+v), 0, top) : 0;
  bdOwn = {m: num(q.m, BD.cap), g: num(q.g, 1)}; for (const k of bdKeys) bdOwn[k] = num(q[k], 3); bdNow = bdOwn; bdLentL = 0;
});

/* ---------- buying ---------- */
function bdItem(k) {                                             // {act: 'buy' | 'fix' | 'full' | 'fine', price, lv, n}
  const n = BDI[k].n;
  if (k === 'fix') return {act: Math.ceil(base) >= 100 ? 'fine' : 'fix', price: Math.round(BD.fixAt * BD.fixUp ** bdFixed / 10) * 10, lv: 0, n};
  const lv = bdNow[k];
  if (k === 'wall' && lv && (bdHp < bdMax() * .6 || lv === 3 && bdHp < bdMax())) return {act: 'fix', price: Math.max(20, Math.ceil(BD.mend[lv] * (1 - bdHp / bdMax()) / 10) * 10), lv, n: 'صلّحو'};
  return lv > 2 ? {act: 'full', price: 0, lv, n} : {act: 'buy', price: BDI[k].p[lv], lv, n};
}
const bdCan = k => { const q = bdItem(k); return q.price > 0 && q.act !== 'fine' && bdNow.m >= q.price; };
function bdBuy(k) {
  if (state !== 'play' || !BDI[k] || !bdHas(k)) return false;
  const q = bdItem(k);
  if (q.act === 'fine') { tip('القاعدة سليمة، ما بدها تصليح', 1.6); return false; }
  if (q.act === 'full') { tip('وصلت لآخر مستوى', 1.6); return false; }
  if (bdNow.m < q.price) { tip(`ناقصك ${q.price - bdNow.m} ذهب`, 1.6); tone(220, 160, .14, .16, 'square'); return false; }
  bdNow.m -= q.price;
  if (k === 'fix') { base = Math.min(100, base + BD.fix); bdFixed++; }
  else { if (q.act === 'buy') bdNow[k]++; if (k === 'wall') bdHp = bdMax(); bdApply(); }
  bdFx[k] = .7; const [x, w] = {fix: [3, 4], wall: [BD.x, 1.4], gun: [bdAt('gun2'), 1], shop: [14.7, 1.2], art: [16.6, .6], dome: [1.8, 1]}[k];
  for (let i = 0; i < 9; i++) P('dust', x + rr(-w, w), rr(.1, .7), rr(-1.2, 1.2), rr(.4, 1.8), rr(.6, 1.2), .55);
  for (let i = 0; i < 6; i++) P('spark', x + rr(-w, w) * .6, rr(.8, 2.2), rr(-4, 4), rr(3, 7), rr(.3, .5), .06);
  pop(x, 3.6, k === 'fix' ? `+${BD.fix} للقاعدة` : q.act === 'fix' ? 'تصلّح السور' : `${BDI[k].n} ${bdNow[k]}`, '#ffd166', 1.1);
  tone(980, 1480, .1, .22, 'triangle'); hiss(.12, 1900, .4, 'bandpass', 500); setTimeout(() => hiss(.12, 1500, .4, 'bandpass', 400), 130);
  const b = $('bot').querySelector(`[data-bd=${k}]`); if (b) { b.classList.remove('done'); void b.offsetWidth; b.classList.add('done'); }
  saveNow(); bdHud(); return true;
}
plug('click', b => { if (!b.dataset.bd) return false; bdBuy(b.dataset.bd); return true; });

/* ---------- the wall: ground enemies stop at it and must break it; our own things never notice it ---------- */
function bdWallHit(n) {                                          // returns true if the wall took the hit
  if (!bdUp()) return false;
  bdHp = Math.max(0, bdHp - n); bdHit = .15; for (let i = 0; i < 3; i++) P('spark', BD.x + .8, rr(.4, 2), rr(1, 6), rr(1, 6), .35, .06);
  if (bdHp > 0) return true;
  const col = ['#b7925f', '#9aa0ab', '#5d6b80'][bdNow.wall - 1]; for (let i = 0; i < 7; i++) debris(BD.x + rr(-.6, .6), rr(.4, 2), rr(.3, .7), rr(.25, .45), col, rr(-5, 2), rr(2, 7));
  for (let i = 0; i < 8; i++) P('dust', BD.x + rr(-1, 1), rr(.2, 2), rr(-2, 2), rr(.3, 2), rr(.8, 1.6), .8);
  sfx.boom(2.4); if (!calm) shake = Math.min(1, shake + .3); tip(phone() ? 'وقع السور! كبوس على الذهب فوق لتصلّحو' : 'وقع السور! فيك تصلّحو من تبويب «القاعدة»', 3); return true;
}
const bdLine = e => BD.x + .9 + (e.veh ? e.w / 2 + .3 : .2 + (e.bdGap ??= R() * 3.5));   // where this enemy stops; soldiers spread out
HOOK.foe = [e => {                                               // first in line: only sets how far the enemy may walk, its own code does the rest
  if (e.air) return false;
  if (bdUp() && e.x > BD.x && e.x < BD.x + 13) { e.bdStop ??= e.stop; e.stop = Math.max(e.bdStop, bdLine(e)); }
  else if (e.bdStop !== undefined) { e.stop = e.bdStop; delete e.bdStop; }
  return false;
}, ...(HOOK.foe || [])];
plug('line', e => bdUp() && e.x > BD.x ? bdLine(e) : 0);
plug('siege', (e, n) => e.x > BD.x && e.x < BD.x + 13 && bdWallHit(n));
plug('sights', v => { if (bdUp()) v.push([BD.x - 1, BD.x + 9]); });   // a lamp: whoever attacks the wall can be seen, also on dark stages

plug('step', dt => {
  bdT += dt; bdHit -= dt; for (const k in bdFx) if ((bdFx[k] -= dt) <= 0) delete bdFx[k];
  if (bdUp() && bdHp < bdMax() * .35 && R() < .08) P('smoke', BD.x + rr(-.5, .5), 1.6, 0, 1, 1.2, .5);
});

/* ---------- drawing: c is any canvas, x = 0 is the middle of the part, y = 0 the ground ---------- */
function bdBag(c, x, y, w = .92) { rnd(c, '#b7925f', x, y, w, .46, .2); rnd(c, '#d6b37e', x + .1, y + .26, w - .22, .14, .07); }
function bdWall(c, lv, f) {                                      // f = share of health left
  if (f <= 0) { for (const [x, y, w, k] of [[-1.1, 0, .8, 0], [-.35, 0, .7, 1], [.4, 0, .8, 0], [-.5, .3, .6, 1]]) lv < 2 ? bdBag(c, x, y * .9, w) : rnd(c, lv < 3 ? ['#8b919e', '#a9afba'][k] : ['#4a566a', '#5d6b80'][k], x, y, w, .36, .06); return; }
  if (lv === 1) {
    for (const x of [-1, .95]) line(c, '#7a5230', .13, x, 0, x, 1.75);
    const rows = [[-1.4, 3], [-.95, 2], [-1.4, 3], [-.95, 2]], n = Math.max(1, Math.ceil(f * 4 - .2));
    for (let r = 0; r < n; r++) for (let i = 0; i < rows[r][1] - (r === n - 1 && f < .9 ? 1 : 0); i++) bdBag(c, rows[r][0] + i * .95, r * .43);
    return;
  }
  const crack = (k, h) => { if (f < .7) line(c, k, .07, -.2, h, .05, h * .75, -.12, h * .55, .15, h * .38); if (f < .4) line(c, k, .07, .3, h * .9, .1, h * .6, .35, h * .3, .2, .1); };
  if (lv === 2) {
    const h = 2.3, a = f < .66 ? h - .35 : h, b = f < .33 ? h - .8 : h;
    poly(c, '#7d8390', -.95, 0, .95, 0, .95, .28, .5, .75, .42, b, 0, Math.min(a, b) + .05, -.42, a, -.5, .75, -.95, .28);
    poly(c, '#a9afba', -.95, .1, -.95, .28, -.5, .75, -.42, a, 0, Math.min(a, b) + .05, .1, Math.min(a, b), .1, .75, .5, .28, .5, .1); rect(c, '#00000022', -.95, 0, 1.9, .1);
    for (let i = 0; i < 3; i++) poly(c, '#ffd166', -.36 + i * .28, 1.15, -.24 + i * .28, 1.15, -.12 + i * .28, 1.4, -.24 + i * .28, 1.4);
    if (f > .5) { c.strokeStyle = '#4a4452'; c.lineWidth = .05; for (let i = -1; i < 2; i++) { c.beginPath(); c.ellipse(i * .3, h + .17, .2, .17, 0, 0, 6.29); c.stroke(); } }
    crack('#4b505c', 2);
  } else {
    const h = 2.85, a = f < .5 ? h - .5 : h;
    line(c, '#39465c', .2, -1.5, .06, -.35, 2.1); line(c, '#39465c', .14, -1.05, .06, -.35, 1.15); rnd(c, '#39465c', -1.5, 0, 2.5, .2, .06);
    poly(c, '#5d6b80', -.4, 0, .55, 0, .55, a, .2, f < .5 ? a - .25 : a, -.4, h); poly(c, '#8494ab', .2, 0, .55, 0, .55, a, .2, f < .5 ? a - .25 : a);
    for (const y of [.35, 1.05, 1.75]) { rect(c, '#46536a', -.4, y, .95, .09); for (const x of [-.25, .4]) disc(c, '#c3cfdf', x, y + .3, .06); }
    for (let i = 0; i < 3; i++) poly(c, i % 2 ? '#2a1f33' : '#ffd166', -.4 + i * .317, 2.2, -.083 + i * .317, 2.2, -.083 + i * .317, 2.45, -.4 + i * .317, 2.45);
    if (f >= .5) { for (const x of [-.25, .1, .42]) poly(c, '#39465c', x - .1, h, x + .1, h, x, h + .32); }
    disc(c, '#ffe9a3', .62, 2.62, .1); crack('#2f394b', 2.1);
  }
}
function bdTower(c, lv) {                                        // its gun is drawn by drawGuns() on top
  const h = 1.3 + lv * .5, k = lv > 2 ? '#5d6b80' : lv > 1 ? '#7d8390' : '#7a5230', d = lv > 2 ? '#39465c' : lv > 1 ? '#5b606c' : '#5a3a22';
  line(c, d, .16, -.8, 0, -.5, h); line(c, d, .16, .8, 0, .5, h); line(c, d, .1, -.7, .4, .55, h - .3); line(c, d, .1, .7, .4, -.55, h - .3);
  if (lv > 1) rnd(c, k, -.72, .1, 1.44, h * .42, .08), rect(c, '#ffffff2e', -.72, .1 + h * .42 - .1, 1.44, .08);
  rnd(c, k, -.95, h - .12, 1.9, .24, .06); if (lv > 1) rnd(c, k, .5, h, .42, .42, .07); if (lv > 2) { rnd(c, '#8494ab', -.92, h, .4, .55, .07); disc(c, '#ffd166', -.72, h + .28, .1); }
}
function bdShop(c, lv) {                                         // a small hangar of its own; higher with each level
  rnd(c, '#65516f', -1.7, 0, 3.4, BD_HANGAR[lv], .12); rect(c, '#8c6f96', -1.7, BD_HANGAR[lv] - .16, 3.4, .16);
  rnd(c, '#2a1f33', -1.5, 0, 3, 1.02, .1); rect(c, '#ffd16640', -1.36, 0, 2.72, .88);
  for (let i = 0; i < 4; i++) rect(c, '#8c7a99', -1.36, .62 + i * .08, 2.72, .05);
  line(c, '#2b2433', .08, -.7, .28, .1, .28); disc(c, '#ffc933', -.3, .26, .24, .13); for (const x of [-.7, .1]) line(c, '#fff6e6', .05, x - .22, .38, x + .22, .38);
  rnd(c, '#ff6b35', .62, 0, .5, .34, .05); rect(c, '#fff6e6', .7, .15, .34, .05);
  if (lv > 1) { c.save(); c.translate(1.15, 1.52); c.rotate(calm ? 0 : now * .5); for (let i = 0; i < 4; i++) { c.rotate(.785); rect(c, '#ffc933', -.38, -.08, .76, .16); } disc(c, '#ffc933', 0, 0, .28); disc(c, '#4a3a55', 0, 0, .12); c.restore(); }
  if (lv > 2) for (let i = 0; i < 4; i++) disc(c, calm || Math.sin(now * 4 - i) > -.2 ? '#5ce0c0' : '#1d7f78', -1.2 + i * .5, 2.3, .11);
}
const BD_HANGAR = [0, 1.4, 2.1, 2.6], BDP = {get gun() { return [bdAt('gun2'), 1]; }, shop: [14.7, .75], art: [16.5, .48], get wall() { return [BD.x, 1]; }};   // place and size of each part, one next to the other
function bdAmmo(c, lv) {
  const box = (x, y) => { rnd(c, '#5b6745', x, y, 1, .56, .06); rect(c, '#7b895b', x, y + .44, 1, .1); rect(c, '#ffd166', x + .36, y + .16, .28, .14); };
  const shell = x => { rnd(c, '#c9a03c', x, 0, .22, .62, .04); poly(c, '#3a3140', x, .62, x + .22, .62, x + .11, .98); };
  box(-1, 0); if (lv > 1) box(.02, 0); if (lv > 2) box(-.5, .56); for (let i = 0; i < lv; i++) shell((lv > 1 ? 1.08 : .1) + i * .27);
}
const bdGrow = k => calm || !bdFx[k] ? 1 : (t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2)(cl(1 - (bdFx[k] - .2) / .5, .05, 1));   // rises out of the ground with a small overshoot
function bdPart(k, f) { const [x, z] = BDP[k]; g.save(); g.translate(x, 0); g.scale(z, z * bdGrow(k)); f(); g.restore(); }
plug('drawBase', () => {
  if (state === 'menu') return; const q = {...bdNow}; for (const k of bdKeys) if (!bdHas(k)) q[k] = 0; const n = bdSum(q);
  if (n > 1) { const h = .7 + Math.min(3, n / 5 | 0) * .55; rnd(g, '#5d6b80', 6.72, 0, .42, h, .08); rect(g, '#8494ab', 6.72, h - .14, .42, .1); for (let y = .25; y < h - .2; y += .5) disc(g, '#c3cfdf', 6.93, y, .055); }   // plates climb the corner
  if (n > 7) { line(g, '#2a1f33', .12, 15.8, q.shop ? BD_HANGAR[q.shop] * .75 : 0, 15.8, 3.3, 16.4, 3.3); disc(g, '#ffe9a333', 16.4, 3.1, .75); disc(g, '#ffe9a3', 16.4, 3.18, .17, .12); }
  if (q.dome && bdHas('dome')) for (let i = 0; i < q.dome; i++) line(g, '#5fd8ff', .07, 1, 2.4 - i * .17, 2.6, 2.4 - i * .17);
  if (q.shop) bdPart('shop', () => bdShop(g, q.shop));
  if (q.gun) bdPart('gun', () => bdTower(g, q.gun));
  if (q.art && bdHas('art')) bdPart('art', () => bdAmmo(g, q.art));
  if (q.wall) bdPart('wall', () => { if (bdHit > 0 && !calm) g.translate(rr(-.04, .04), 0); disc(g, '#00000030', 0, 0, 1.6, .12); bdWall(g, q.wall, bdHp / bdMax()); });
});
plug('drawFront', () => {
  if (!bdUp() || bdHp >= bdMax()) return; const f = bdHp / bdMax(), y = [0, 2.3, 3, 3.6][bdNow.wall];
  rect(g, '#00000066', BD.x - 1.1, y, 2.2, .18); rect(g, f < .35 ? '#ff6b35' : '#5ce0c0', BD.x - 1.1, y, 2.2 * f, .18);
});
plug('map', (X, h) => { if (bdUp()) rect(mg, bdHp < bdMax() * .35 ? '#ff6b35' : '#d6b37e', X(BD.x) - 1, h - 17, 3, 8); });

/* ---------- the cards ---------- */
plug('cards', k => k !== 'base' ? '' : Object.keys(BDI).filter(bdHas).map(i => card(`data-bd="${i}"`, BDI[i].n, BDI[i].c, (i === 'fix' ? '' : '<span class="bdl"><b></b><b></b><b></b></span>') + `<span class="bdp">${bdCoinSvg}<bdi></bdi></span>`)).join(''));
function bdPaint(k, q, cv = $('bot').querySelector(`[data-bd=${k}] canvas`)) {   // the card shows what the money buys: the next level
  const c = cv.getContext('2d'), lv = Math.min(3, q.act === 'buy' ? q.lv + 1 : q.lv), at = (z, x = 0, y = 79) => c.setTransform(z, 0, 0, -z, 92 + x, y);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 184, 92);
  if (k === 'fix') { at(29, 0, 80); rnd(c, '#65516f', -1.7, 0, 2.6, 1.3, .12); rect(c, '#8c6f96', -1.7, 1.1, 2.6, .2); rect(c, '#2a1f33', -1.3, .45, .9, .3); c.translate(.75, 1.05); c.rotate(-.7); rnd(c, '#c9d3df', -.13, -1, .26, 1.5, .1); disc(c, '#c9d3df', 0, .75, .42); poly(c, '#38203f', -.16, .72, .16, .72, .16, 1.3, -.16, 1.3); }
  else if (k === 'wall') { at(lv > 2 ? 22 : lv > 1 ? 27 : 32); bdWall(c, lv, q.act === 'fix' ? Math.min(.6, bdHp / bdMax()) : 1); }
  else if (k === 'gun') { at([0, 23, 20, 18][lv]); bdTower(c, lv); c.translate(0, 1.75 + lv * .5); poly(c, '#2a1f33', -.5, -.4, .5, -.4, .25, .1, -.25, .1); rnd(c, '#a68ab0', -.35, -.15, .7, .6, .12); c.rotate(.3); for (const y of [-.12, .06]) rnd(c, '#c9b8d0', 0, y, 1.3, .1, .03); }
  else if (k === 'shop') { at(lv > 2 ? 27 : lv > 1 ? 31 : 35); bdShop(c, lv); }
  else if (k === 'art') { at(lv > 2 ? 34 : 38, lv > 2 ? -14 : lv > 1 ? -12 : 12); bdAmmo(c, lv); }
  else { at(31, 0, 79); c.fillStyle = '#5fd8ff2e'; c.beginPath(); c.ellipse(0, 0, 1.9, 1.95, 0, 0, 3.142); c.fill(); c.strokeStyle = '#5fd8ff'; c.lineWidth = .1; for (let i = 0; i < lv; i++) { c.beginPath(); c.ellipse(0, 0, 1.9 - i * .3, 1.95 - i * .3, 0, 0, 3.142); c.stroke(); } rnd(c, '#65516f', -.8, 0, 1.6, .5, .08); line(c, '#e9edf2', .1, 0, .5, 0, .8); poly(c, '#e9edf2', -.4, 1.1, .4, .75, .1, .62, -.3, .8); }
}
function bdHud() {
  $('bdGold').hidden = false; $('top').classList.add('gold');
  const t = String(bdNow.m), chip = $('bdGold').lastElementChild; if (chip.textContent !== t) chip.textContent = t;
  let hot = false;
  for (const b of $('bot').querySelectorAll('[data-bd]')) {
    const k = b.dataset.bd, q = bdItem(k), can = bdCan(k), key = [q.act, q.price, q.lv, can].join(); hot = hot || can;
    if (k === 'wall') { const f = bdNow.wall && bdHp < bdMax() ? bdHp / bdMax() * 100 : 0; b.lastElementChild.style.width = f + '%'; }
    if (b.dataset.key === key) continue;
    const look = [q.act, q.lv].join(); if (b.dataset.look !== look) { b.dataset.look = look; bdPaint(k, q); }
    b.dataset.key = key; b.classList.remove('rich', 'poor', 'full', 'fine'); b.classList.add('bd', q.act === 'full' || q.act === 'fine' ? q.act : can ? 'rich' : 'poor');
    const say = q.act === 'full' ? 'كامل' : q.act === 'fine' ? 'سليمة' : String(q.price); b.querySelector('.nm').textContent = q.n; b.querySelector('.bdp bdi').textContent = say;
    b.setAttribute('aria-label', q.n + '، ' + say + (q.price && /\d/.test(say) ? ' ذهب' : '')); b.querySelectorAll('.bdl b').forEach((p, i) => p.className = i < q.lv ? 'f' : '');
  }
  $('bot').querySelector('[data-tab=base]')?.classList.toggle('hot', hot && bar !== 'base');
}
plug('hud', bdHud); plug('cardsReady', bdHud); plug('tab', bdHud);

Object.assign(self.__game, {BD, BDI, BDP, BOOST, bdBuy, bdItem, bdCan, bdHas, bdWallHit, bdFloor, bdZero, bdApply, bdHud});
Object.defineProperties(self.__game, {
  bd: {get: () => ({now: bdNow, own: bdOwn, lent: bdNow !== bdOwn, hp: bdHp, max: bdMax(), up: bdUp(), fixed: bdFixed, t: bdT, fx: bdFx})},
  bdLend: {get: () => bdLend, set(v) { bdLend = v; }}, bdLentL: {set(v) { bdLentL = v; }}, bdHp: {set(v) { bdHp = v; }}, base: {get: () => base, set(v) { base = v; }}, maxL: {get: () => maxL, set(v) { maxL = v; }}});
