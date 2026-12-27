'use strict';
const pl = planck, V = (x, y) => new pl.Vec2(x, y), $ = i => document.getElementById(i);
const cv = $('cv'), g = cv.getContext('2d');
const R = Math.random, rr = (a, b) => a + R() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[R() * a.length | 0], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- plug-in points: features added from stage 21 on live in their own files and hang on here ----------
   plug('step', fn) adds fn; run('step', dt) calls all of them; ask('foe', e, dt) stops at the first that returns true. */
const HOOK = {}, plug = (k, f) => (HOOK[k] = HOOK[k] || []).push(f), run = (k, ...a) => (HOOK[k] || []).map(f => f(...a)), ask = (k, ...a) => (HOOK[k] || []).some(f => f(...a) === true);
let WORLD = 112;                                                 // metres: field length, set by each stage (M.len)
const CEIL = 14.5, S = 1.15;                         // metres: flight ceiling, house block size
const GROUND = 1, CELL = 2, DEBRIS = 4, DRONE = 8, RAG = 16;

/* ---------- drones, enemies, scenery ---------- */
const DR = [
  {n: 'نحلة', c: '#ffc933', d: '#b9791a', sp: 17, rad: 2.6, pow: 62, hw: .55, hh: .3, hp: 3, cap: 4, rt: 2.5, lv: 1, vm: .5, info: 'للأفراد. سريعة وصغيرة'},
  {n: 'مطرقة', c: '#ff6b35', d: '#9c2f16', sp: 10.5, rad: 3.9, pow: 165, hw: .95, hh: .66, hp: 6, cap: 2, rt: 6, lv: 1, vm: 1.7, info: 'للمدرّعات'},
  {n: 'عنقود', c: '#5ce0c0', d: '#1d7f78', sp: 13, rad: 2.6, pow: 60, hw: .75, hh: .45, hp: 4, cap: 2, rt: 6.5, lv: 3, vm: .8, info: 'بتنفجر وبترمي 6 قنابل صغيرة'},
  {n: 'شبح', c: '#8c7ae6', d: '#40348c', sp: 24, rad: 2.9, pow: 105, hw: .7, hh: .3, hp: 4, cap: 2, rt: 5.5, lv: 5, vm: 1, info: 'أسرع وحدة، وما بيشوفوها إلا من قريب'},
  {n: 'صقر', c: '#ff5d8f', d: '#98234f', sp: 15, rad: 2.7, pow: 85, hw: .85, hh: .4, hp: 5, cap: 1, rt: 8, lv: 2, vm: 1.2, info: 'بتقصف 3 صواريخ من فوق وبعدين بتنقضّ عالهدف'}];
const EN = {
  rifle: {hp: 45, sp: 2.6, pts: 10, rate: [.9, 1.6]},
  rpg: {hp: 45, sp: 2.3, pts: 20, rate: [2.2, 3.4]},
  shield: {hp: 70, sp: 1.9, pts: 30, rate: [1.3, 2.1]},
  jeep: {hp: 190, sp: 4.6, pts: 50, w: 3.8, h: 1.9, rate: [.5, .9], veh: 1},
  tank: {hp: 520, sp: 1.7, pts: 120, w: 5.6, h: 2.6, rate: [.7, 1.2], veh: 1},
  boss: {hp: 1900, sp: 1.15, pts: 600, w: 8.6, h: 3.9, rate: [.4, .7], veh: 1},
  fpv: {hp: 24, sp: 8.5, pts: 25, air: 1, hit: 7},              // enemy attack drone: dives on the base
  dart: {hp: 8, sp: 12, pts: 5, air: 1, hit: 5},                // missile called in by the enemy heron
  spy: {hp: 120, sp: 5, pts: 150, air: 1, hit: 0}};             // enemy heron
// base defences: each arrives at its stage and gets stronger every 4 stages after it
const DEF = {gun: {lv: 3, x: 8.6, y: 1.75, r: 21, n: 'رشاش أرضي', info: 'بيرشّ الجنود اللي بيقرّبوا'}, ciws: {lv: 7, x: 6.6, y: 3.35, r: 20, n: 'مضاد درونات', info: 'بيوقّع درونات العدو'}, sam: {lv: 10, x: 2, y: 3.2, r: 58, n: 'دفاع جوي صاروخي', info: 'بيضرب هيرون العدو'}};
const PLACE = [];                                                // place.js: everything of the base that the player can move, one entry each. Where it stands now is bdAt(key), its height bdY(key)
// difficulty changes numbers and strength only: the enemy's aim stays at 3 in 10 on every setting
const OPEN = true;                                               // every stage can be picked, for testing; false = unlock one by one
const DIFF = [{n: 'سهل', num: .85, hp: .9, rt: .8, dmg: .6, k: [1, 1.63]}, {n: 'وسط', num: 1.55, hp: 1.2, rt: 1, dmg: 1, k: [.98, .98]}, {n: 'صعب', num: 1.95, hp: 1.35, rt: 1.2, dmg: 1.4, k: [.96, .94]}];
// stages: num = crowd size, tank/jeep = extra vehicles per squad, rpg/sh = share of the squad, hs = houses, eye = how far you can see, sp = speed
const ST = [
  {n: 'أول موجة', k: 0.53}, {n: 'صواريخ عالكتف', rpg: .4, k: 0.31}, {n: 'حيطان من حديد', sh: .45, k: 0.54}, {n: 'سباق الجيبات', jeep: 1, num: .8, k: 0.47}, {n: 'الوحش', boss: 1, num: .8, k: 0.42},
  {n: 'الضيعة', hs: 4, num: 1.1, k: 0.48}, {n: 'رتل المدرّعات', tank: 1, num: .6, k: 0.57}, {n: 'سرب العدو', fpv: 2, k: 0.44}, {n: 'عتمة', eye: .7, k: 0.37}, {n: 'الوحش رجع', boss: 1, tank: .4, k: 0.46},
  {n: 'عين العدو', spy: 1, rpg: .4, k: 1.98}, {n: 'بيت بيت', hs: 4, num: 1.2, k: 2.72}, {n: 'هجوم خاطف', sp: 1.35, jeep: 1, num: .85, k: 2.36}, {n: 'ليل ودروع', eye: .75, sh: .5, k: 2.64}, {n: 'وحشين', boss: 2, num: .8, k: 2.82},
  {n: 'مدينة محاصرة', hs: 4, tank: .5, k: 2.91}, {n: 'كل شي سوا', rpg: .3, sh: .3, jeep: .5, tank: .5, num: .9, k: 2.95}, {n: 'العاصفة', eye: .6, fpv: 1, k: 3.3}, {n: 'زحف المشاة', num: 1.35, spy: 1, k: 3.8}, {n: 'المعركة الكبيرة', boss: 3, tank: .5, spy: 1, fpv: 1, k: 2.83},
  // 21-30: reaper. 31-40: reaper and bayraktar, longer fields. fm, fh, fr = enemy mortars, howitzers, rocket trucks. heavy, light = share of heavy and light tanks per squad. aa = anti-air trucks
  {n: 'الريبر وصل', len: 150, num: .7, k: 4.54}, {n: 'سباق مع الوقت', len: 150, num: .7, jeep: 1, sp: 1.2, k: 4.16}, {n: 'هاون العدو', len: 150, num: .75, fm: 2, k: 5.24}, {n: 'دبابات تقيلة', len: 150, num: .6, heavy: .6, light: .5, k: 4.33}, {n: 'مدى أبعد', len: 170, num: .7, fm: 1, boss: 1, k: 5.13},
  {n: 'ضيعة محصّنة', len: 160, num: .8, hs: 4, heavy: .4, fm: 1, k: 4.72}, {n: 'سما مقفولة', len: 160, num: .7, aa: 2, fpv: 1, k: 6.17}, {n: 'مدافع عالتلّة', len: 170, num: .7, fh: 2, light: .5, k: 0.53}, {n: 'عين على المدافع', len: 170, num: .7, fm: 2, fh: 1, eye: .8, spy: 1, k: 4.91}, {n: 'وحوش ومدافع', len: 170, num: .7, boss: 2, fh: 1, aa: 1, k: 5.32},
  {n: 'البيرقدار وصل', len: 200, num: .7, light: .5, fm: 1, k: 7.34}, {n: 'من بعيد لبعيد', len: 210, num: .7, fh: 3, aa: 1, k: 6.35}, {n: 'راجمات', len: 200, num: .7, fr: 2, fm: 1, k: 7.17}, {n: 'رتل مصفّح', len: 200, num: .5, heavy: 1, light: 1, tank: .5, aa: 1, k: 6.11}, {n: 'تلات وحوش', len: 200, num: .7, boss: 3, fh: 1, k: 7.52},
  {n: 'ليل المدافع', len: 210, num: .7, eye: .7, fm: 3, fh: 2, k: 6.23}, {n: 'سرب مقابل سرب', len: 200, num: .7, fpv: 3, spy: 1, aa: 1, k: 9.77}, {n: 'سما ونار', len: 210, num: .75, aa: 2, fr: 2, heavy: .4, k: 7.28}, {n: 'الحصار', len: 210, num: .85, hs: 4, fm: 2, fh: 2, heavy: .5, fpv: 1, k: 6.66}, {n: 'المعركة الأخيرة', len: 220, num: .85, boss: 3, fm: 2, fh: 2, fr: 1, aa: 2, heavy: .6, fpv: 1, spy: 1, k: 6.08}];
/* k = how hard a stage is, one number each, 1 = as the tables say: it makes the squads bigger, tougher and closer together, and what reaches the base hurts it more, all at once (PUSH).
   DIFF.k = the same for the whole difficulty, stages 1 to 20 and from 21 on. Both were measured with tests/sim.js; the shares are in README.md */
let even = false;                                                 // true = every stage at strength 1: a switch of the tests, so that a check of a rule does not depend on how hard its stage is
const PUSH = {num: .4, hp: .5, vhp: .55, gap: -.35, dmg: .6}, push = (L, f) => (even ? 1 : (stage(L).k || 1) * DIFF[diff].k[L > 20 ? 1 : 0]) ** PUSH[f];
const stage = L => ST[L - 1] || {...ST[25 + (L * 7) % 15], n: 'بلا نهاية ' + (L - ST.length)};
const TH = [
  {sky: ['#3d3a78', '#f2845c', '#ffd08a'], h: ['#c9707a', '#8f4c70', '#5b3260'], gr: ['#b0683f', '#6d3a35'], sun: '#fff0b8', sx: .74, sy: .5, lt: 0},
  {sky: ['#1f8fc4', '#7fd0dc', '#fff0c9'], h: ['#8fc0b8', '#5b9a86', '#3c7461'], gr: ['#d6a860', '#93643b'], sun: '#fffbe0', sx: .3, sy: .2, lt: 0},
  {sky: ['#5a1f5c', '#d63f5e', '#ffa552'], h: ['#a33a62', '#6e2757', '#421a45'], gr: ['#8f4544', '#4f2238'], sun: '#ffe08a', sx: .6, sy: .6, lt: 0},
  {sky: ['#0d1640', '#26407c', '#6d7bb4'], h: ['#40548f', '#2b3a70', '#1a2550'], gr: ['#3e4470', '#1e2246'], sun: '#eef2ff', sx: .7, sy: .22, lt: 1},
  {sky: ['#7e9cc0', '#c6d7e6', '#fbf1ea'], h: ['#b3c4d8', '#8aa0bd', '#5e7698'], gr: ['#f1f3f7', '#a4b3c9'], sun: '#ffffff', sx: .35, sy: .3, lt: 0, snow: 1}];

/* ---------- state ---------- */
let W, H, dpr, s, band, viewW, cam = 0, shake = 0, slow = 0, now = 0, state = 'menu', theme = TH[0], sky;
let world, cells = [], houses = [], ens = [], drones = [], bombs = [], shots = [], parts = [], rags = [], scars = [], trees = [], queue = [], pops = [];
let act = null, follow = null, holdCam = 0, focusX = 0, base = 100, sel = 0, bar = 'air', auto = true, charge = [], spawnT = 0, tipT = 0, bigT = 0, level = 1, score = 0;
let her = null, herT = 1, herW = 0, wing = true, vis = [], diff = 1, maxL = 1, stars = {}, bag = [], stat = {s: 0, h: 0, k: 0}, up = fresh(), own = fresh(), guns = {}, muted = false;
const keys = {}, ptr = {down: false, id: null, x: 0, y: 0, t: 0, moved: 0, mode: ''};
function fresh() { return {sp: 0, pow: 0, rad: 0, hp: 0, rt: 0, cap: 0, eye: 0, def: 0}; }
const store = {get() { try { return JSON.parse(localStorage.getItem('drone-swarm') || 'null'); } catch { return null; } }, set(o) { try { localStorage.setItem('drone-swarm', JSON.stringify(o)); } catch {} }};
const gen = () => Math.min(5, 1 + (level - 1 >> 1));            // visual generation
// what gold bought: rt = recharge speed (build.js); lv(i) = level of a drone, air(k) = level of an aircraft (shop.js)
const BOOST = {rt: 1, lv: () => 0, air: () => 0}, LVP = .12, LVS = .06;   // power and speed for each level of a drone
function spec(i) {                                               // every level makes each drone faster and stronger
  const d = DR[i], L = level - 1;
  return {sp: Math.min(d.top || 1e9, d.sp * (1 + (Math.min(L * .04, .4) + up.sp * .12) * (d.gr ?? 1)) * (1 + LVS * BOOST.lv(i))), pow: d.pow * (1 + L * .06 + up.pow * .2) * (1 + LVP * BOOST.lv(i)), rad: d.rad * (1 + Math.min(L * .035, .4) + up.rad * .13),
    hp: d.hp + (L >> 1) + up.hp * 2, rt: d.rt * DIFF[diff].rt / (1 + L * .02 + up.rt * .25) / BOOST.rt, cap: d.cap + up.cap};
}

/* ---------- sound: everything synthesised ---------- */
let ac, noise, master, buzz;
function audio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (self.AudioContext || self.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; v.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(v); v.connect(master); o.start(); o2.start(); buzz = {o, o2, v};
  } catch { ac = null; }
}
function hiss(dur, freq, vol, type = 'lowpass', end = 60) {
  if (!ac || muted) return;
  const t = ac.currentTime, b = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  b.buffer = noise; b.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(end, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
  b.connect(f); f.connect(v); v.connect(master); b.start(t, R()); b.stop(t + dur);
}
function tone(a, b, dur, vol, type = 'sine') {
  if (!ac || muted) return;
  const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(v); v.connect(master); o.start(t); o.stop(t + dur);
}
let lastGun = 0;
const sfx = {boom(r) { hiss(.5 + r * .13, 2600, .9); tone(150, 32, .3 + r * .08, .9); }, gun() { if (now - lastGun < .05) return; lastGun = now; hiss(.07, 3800, .22, 'bandpass', 900); },
  rocket() { hiss(.6, 600, .4, 'bandpass', 2600); }, hit() { tone(900, 260, .09, .3, 'square'); }, go() { tone(180, 620, .25, .22, 'triangle'); }, win() { [0, .13, .26].forEach((d, i) => setTimeout(() => tone(440 * [1, 1.26, 1.5][i], 440 * [1, 1.26, 1.5][i], .35, .3, 'triangle'), d * 1000)); }};

/* ---------- physics world ---------- */
function newWorld() {
  world = new pl.World({gravity: V(0, -10)});
  const gb = world.createBody();
  gb.createFixture({shape: new pl.Box(WORLD, 2, V(WORLD / 2, -2)), friction: .8, filterCategoryBits: GROUND, filterMaskBits: 0xffff});
  gb.k = {ground: 1};
  world.on('post-solve', (c, imp) => {
    const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody(), d = a.k?.drone ? a.k : b.k?.drone ? b.k : null;
    if (!d) return;
    d.touch = now;
    if (imp.normalImpulses[0] / d.b.getMass() > (d.lock ? 6 : 9)) d.crash = true;
  });
}
function block(h, c, r, type, hp) {
  const x = h.x + (c + .5) * S, y = (r + .5) * S, b = world.createBody({position: V(x, y)});
  b.createFixture({shape: new pl.Box(S / 2 * .985, S / 2 * .985), density: type === 'wood' ? .5 : 1.6, friction: .75, restitution: .05, filterCategoryBits: CELL});
  const o = {b, h, c, r, type, hp, max: hp, w: S, hh: S, fixed: true, t: 0, v: R()}; b.k = {cell: o}; cells.push(o); h.g[c + ',' + r] = o; return o;
}
function house(x, floors, shut) {
  const tough = 1 + (level - 1) * .06, h = {x, n: 7, floors, g: {}, back: [], col: pick(['#e9c79a', '#dfae86', '#e8d6b4', '#d99f86']), top: floors * 4, shut}; houses.push(h);
  for (let f = 0; f < floors; f++) {
    for (let r = f * 4; r < f * 4 + 3; r++) for (const c of [0, 6]) {
      const open = f === 0 ? r < 2 : r > f * 4;
      if (!open) block(h, c, r, 'stone', 250 * tough); else if (shut) block(h, c, r, 'wood', 45);
    }
    for (let c = 0; c < 7; c++) block(h, c, f * 4 + 3, 'slab', 290 * tough);
    for (let r = f * 4; r < f * 4 + 3; r++) for (let c = 1; c < 6; c++) h.back.push({c, r});
  }
  const y = h.top * S;
  for (const k of [-1, 1]) {
    const cx = x + 3.5 * S, b = world.createBody({position: V(cx + k * .01, y + .01)});
    const o = {b, h, type: 'roof', k, hp: 240 * tough, max: 240 * tough, w: 4.4, hh: 2.1, fixed: true, t: 0}; b.k = {cell: o}; cells.push(o); msRoof(o);   // its shape: strips a missile can punch out (missiles.js)
  }
  h.count = cells.filter(c => c.h === h).length;
}
function loosen(o) {
  if (!o.fixed) return;
  o.fixed = false; o.t = rr(8, 13); o.b.setType('dynamic'); o.b.setAwake(true);
  if (o.h && o.c !== undefined) delete o.h.g[o.c + ',' + o.r];
}
function debris(x, y, w, h, col, vx, vy) {
  if (cells.length > 330 || smLess()) return;
  const b = world.createBody({type: 'dynamic', position: V(x, y), angle: R() * 3, linearVelocity: V(vx, vy), angularVelocity: rr(-9, 9)});
  b.createFixture({shape: new pl.Box(w / 2, h / 2), density: 1.2, friction: .7, restitution: .15, filterCategoryBits: DEBRIS, filterMaskBits: GROUND | CELL | DEBRIS});
  const o = {b, type: 'bit', col, w, hh: h, hp: 20, max: 20, fixed: false, t: rr(4, 8), v: R()}; b.k = {cell: o}; cells.push(o);
}
// door frames carry the wall above them, so an open doorway does not bring the house down
function settle(h) {                                             // blocks with no path to the ground lose support and fall
  const best = {}, q = [];
  for (const k in h.g) { const o = h.g[k]; if (o.r === 0 || (o.r === 2 && o.type === 'stone')) { best[k] = 0; q.push(o); } }
  while (q.length) {
    const o = q.shift(), sp = best[o.c + ',' + o.r]; if (o.type === 'wood') continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(o.r % 4 === 0 && o.type === 'stone' ? [[0, 3]] : [])]) {   // a window frame carries the slab over it
      const k = (o.c + dc) + ',' + (o.r + dr), n = h.g[k] || h.hole?.[k], v = sp + (dc ? n?.type === 'hole' ? 2 : 1 : 0);   // a punched hole still carries, but less far
      if (n && v <= 4 && (best[k] === undefined || v < best[k])) { best[k] = v; q.push(n); }
    }
  }
  for (const k in h.g) if (best[k] === undefined) loosen(h.g[k]);
  for (const k in h.hole) if (best[k] === undefined) delete h.hole[k];
  for (const o of cells) if (o.h === h && o.type === 'roof' && o.fixed) {
    let n = 0; for (let c = 0; c < 4; c++) { const k = (o.k < 0 ? c : 6 - c) + ',' + (h.top - 1); n += h.g[k] ? 1 : h.hole?.[k] ? .5 : 0; }
    if (n < 2) loosen(o);
  }
  const up = new Set(); for (const k in h.g) up.add(h.g[k].r >> 2);   // only drawn: the back wall of an upper floor goes with the last block of that floor, it does not hang in the air
  h.back = h.back.filter(b => b.r < 4 || up.has(b.r >> 2));
  h.left = cells.filter(o => o.h === h && o.fixed).length / h.count;
}
const _hit = {f: 1, o: null};
function ray(x1, y1, x2, y2) {                                   // first standing or large block between two points
  _hit.f = 1; _hit.o = null;
  if (Math.hypot(x2 - x1, y2 - y1) < .05) return _hit;
  world.rayCast(V(x1, y1), V(x2, y2), (fx, p, n, f) => { const o = fx.getBody().k?.cell; if (!o || o.type === 'bit') return -1; _hit.f = f; _hit.o = o; return f; });
  return _hit;
}
const inHouse = (h, x, y) => x > h.x && x < h.x + 7 * S && y < h.top * S;

/* ---------- blast ---------- */
const soft = (e, vm) => vm > 1.5 && !e.air && e.kind !== 'shield' ? .6 : 1;   // what is made for armour (hammer, piercer, heavy missiles) goes past a soldier more than it hurts one
const CROWD = .65;                                               // share of a blast that each further soldier in a crowd takes, so that one drone does not wipe out a whole squad
function blast(x, y, rad, pow, mine = true, vm = 1, wall = 1) {   // wall = share of the damage that standing blocks feel
  sfx.boom(rad); if (!calm) shake = Math.min(1, shake + rad * .13);
  const hidden = ens.map(e => { if (e.veh) return false; const q = ray(x, y, e.x, e.y + 1); return q.f < .92; });
  const hit = new Set(), far = (px, py) => Math.hypot(px - x, py - y), fall = d => cl(1.3 - d / rad, 0, 1);
  for (const o of [...cells]) {
    const p = o.type === 'roof' ? o.b.getWorldPoint(V(o.k * 1.4, .7)) : o.b.getPosition(), d = Math.max(0, far(p.x, p.y) - .3), f = fall(d);
    if (!f) continue;
    const a = Math.atan2(p.y - y, p.x - x);
    if (o.fixed) {
      o.hp -= pow * f * wall; if (o.h) hit.add(o.h);
      if (o.hp > 0) continue;
      if (o.hp < -70 || o.type === 'wood' || o.type === 'roof') { shatter(o, a, f); continue; }
      loosen(o);
    }
    const m = o.b.getMass(), k = m * f * (3 + pow * .055);
    o.b.applyLinearImpulse(V(Math.cos(a) * k, Math.sin(a) * k + m * 2 * f), o.b.getWorldCenter(), true); o.b.applyAngularImpulse(rr(-1, 1) * m, true);
  }
  for (const h of houses) h.back = h.back.filter(b => far(h.x + (b.c + .5) * S, (b.r + .5) * S) > rad * .5 || pow * wall < 100);
  hit.forEach(settle);
  let kills = 0; const vest = stage(level).vest || 1;             // soldiers in vests: a blast must come closer to them
  if (mine) {
    const all = ens.map((e, i) => ({e, i, d: e.veh ? Math.max(0, Math.hypot(Math.max(0, Math.abs(e.x - x) - e.w / 2), Math.max(0, y - e.h))) : Math.max(0, far(e.x, e.y + .9) - .3) * vest})).filter(q => fall(q.d)).sort((a, b) => a.d - b.d); let near = 0;
    for (const {e, i, d} of all) {
      const f = fall(d) * (e.veh || e.air ? 1 : CROWD ** Math.max(0, near++ - 1));   // the closest two soldiers take the whole blast, each one behind them less
      if (hurt(e, pow * f * (hidden[i] ? .12 : 1) * (e.veh ? e.soft ? 1 : vm : e.kind === 'shield' && x < e.x && y < e.y + 2 ? (vm > 1.5 ? .5 : .3) : soft(e, vm)) * boost(e), x, y)) kills++;
    }
  }
  for (const q of rags) for (const b of q.bs) { const p = b.getPosition(), f = fall(far(p.x, p.y)); if (f) { const a = Math.atan2(p.y - y + .5, p.x - x), m = b.getMass(); b.applyLinearImpulse(V(Math.cos(a) * m * 9 * f, Math.sin(a) * m * 9 * f + m * 3), p, true); } }
  if (kills > 2 && !calm) slow = .35;
  if (kills > 1) smMulti(x, y + 2, kills);
  if (y < rad * .8) { scars.push({x, r: rad * .55}); if (scars.length > 30) scars.shift(); }
  P('flash', x, y, 0, 0, .09, rad * .8); P('ring', x, y, 0, 0, .35, rad * 1.3);
  for (let i = 0; i < 12 + rad * 4; i++) { const a = R() * 6.28, v = rr(2, 9) * (rad / 3); P('fire', x, y, Math.cos(a) * v, Math.sin(a) * v + 2, rr(.3, .7), rr(.35, .8) * rad / 3); }
  for (let i = 0; i < 9 + rad * 2; i++) { const a = R() * 6.28, v = rr(.6, 3); P('smoke', x + Math.cos(a), y + Math.sin(a) * .6, Math.cos(a) * v, Math.sin(a) * v + 1.6, rr(1, 2.4), rr(.6, 1.3) * rad / 3); }
  for (let i = 0; i < 14; i++) { const a = R() * 3.14, v = rr(6, 17); P('spark', x, y, Math.cos(a) * v, Math.sin(a) * v, rr(.3, .8), .07); }
}
const TINT = {stone: 0, slab: 0, wood: '#8a5630', roof: '#c4492f'};
function shatter(o, a = 1.57, f = .5) {
  const p = o.type === 'roof' ? o.b.getWorldPoint(V(o.k * 1.5, .7)) : V(o.b.getPosition().x, o.b.getPosition().y), n = o.type === 'roof' ? 8 : 3, col = TINT[o.type] || o.h?.col || '#ccc', h = o.h;
  loosen(o); kill(o);
  for (let i = 0; i < n; i++) { const sz = rr(.25, .6), v = rr(3, 11) * f; debris(p.x + rr(-.4, .4) * (n > 3 ? 3 : 1), p.y + rr(-.3, .3), sz, sz * rr(.5, 1), col, Math.cos(a) * v + rr(-2, 2), Math.sin(a) * v + rr(1, 5)); }
  for (let i = 0; i < 3; i++) P('dust', p.x, p.y, rr(-1, 1), rr(0, 1.5), rr(.8, 1.6), .7);
  return h;
}
function kill(o) { if (o.dead) return; o.dead = true; world.destroyBody(o.b); cells.splice(cells.indexOf(o), 1); }

/* ---------- enemies ---------- */
function spawn(kind) {
  const d = EN[kind], hp = d.hp * (1 + (level - 1) * (d.gr || (kind === 'boss' ? .05 : d.veh ? .09 : .06))) * DIFF[diff].hp * (d.air ? 1 : ((d.veh ? stage(level).vhp : stage(level).hp) || 1) * push(level, d.veh ? 'vhp' : 'hp'));
  ens.push({kind, ...d, hp, max: hp, x: WORLD + 2, y: 0, st: 'march', cd: rr(.4, 1.4), see: 0, v: rr(.88, 1.12) * (1 + Math.min(.4, (level - 1) * .04)) * (stage(level).sp || 1), ph: R() * 6, stop: rr(11, 17) + (d.veh ? 5 : 0) + (kind === 'boss' ? 4 : 0), aim: Math.PI, home: null, hid: 0, flash: 0, vy: 0, bold: R()});
  if (d.air) Object.assign(ens[ens.length - 1], {y: kind === 'spy' ? 12 : rr(9.8, 11.6), alt: rr(9.8, 11.6), dir: -1, vx: 0, vy: 0, gx: 34});
}
const armor = (e, x, y) => run('armor', e, x, y).reduce((a, b) => a * b, 1);   // plug('armor', (e, x, y) => share of the damage that gets through)
function hurt(e, dmg, x, y) {
  if (e.dead || dmg <= 0) return false; dmg *= armor(e, x, y);
  e.hp -= dmg; e.flash = .12;
  if (e.hp > 0) { if (dmg > 8) sfx.hit(); return false; }
  e.dead = true; ens.splice(ens.indexOf(e), 1); stat.k++; run('die', e); score += e.pts; if (e.pts) pop(e.x, e.y + 2.6, '+' + e.pts, '#fff6e6', 1);
  if (ask('wreck', e, x, y)) return true;
  if (e.air) { P('flash', e.x, e.y + 1, 0, 0, .1, 1); for (let i = 0; i < (e.kind === 'spy' ? 9 : e.kind === 'fpv' ? 4 : 1); i++) debris(e.x + rr(-.4, .4), e.y + 1, rr(.2, .9), rr(.12, .3), i % 2 ? '#3a3140' : '#8a3030', rr(-5, 5), rr(0, 6)); for (let i = 0; i < 10; i++) P('fire', e.x, e.y + 1, rr(-4, 4), rr(-3, 4), .5, .4); sfx.boom(e.kind === 'spy' ? 3 : 1.2); }
  else if (e.veh) wreck(e, x); else ragdoll(e, x, y);
  return true;
}
function wreck(e, x) {
  const n = e.kind === 'boss' ? 18 : e.kind === 'tank' ? 9 : 6, col = e.kind !== 'jeep' ? '#4f5a3c' : '#6d6a48';
  for (let i = 0; i < n; i++) debris(e.x + rr(-e.w, e.w) / 2.6, rr(.4, e.h), rr(.4, 1.5), rr(.25, .6), i % 3 ? col : '#2c2926', rr(-7, 7), rr(4, 12));
  const px = e.x, w = world; setTimeout(() => state !== 'menu' && w === world && blast(px, 1.2, e.kind === 'boss' ? 6 : e.kind === 'tank' ? 4 : 3, 45), 160);
}
function ragdoll(e, x, y) {
  const a = Math.atan2(e.y + 1 - y, e.x - x), v = rr(6, 11), vx = Math.cos(a) * v, vy = Math.abs(Math.sin(a)) * v * .5 + rr(3, 6), bs = [];
  const mk = (dx, dy, w, h) => { const b = world.createBody({type: 'dynamic', position: V(e.x + dx, e.y + dy + .1), linearVelocity: V(vx + rr(-1, 1), vy), angularVelocity: rr(-5, 5), angularDamping: 1.5});
    b.createFixture({shape: new pl.Box(w / 2, h / 2), density: 1, friction: .8, filterCategoryBits: RAG, filterMaskBits: GROUND | CELL}); b.sz = [w, h]; b.k = {}; bs.push(b); return b; };
  const t = mk(0, 1.15, .46, .74), hd = mk(0, 1.72, .36, .36), l1 = mk(-.1, .4, .2, .76), l2 = mk(.1, .4, .2, .76), ar = mk(.1, 1.15, .16, .66);
  const jn = (p, q, dx, dy, lo, hi) => world.createJoint(new pl.RevoluteJoint({enableLimit: true, lowerAngle: lo, upperAngle: hi}, p, q, V(e.x + dx, e.y + dy + .1)));
  jn(t, hd, 0, 1.53, -.6, .6); jn(t, l1, -.1, .78, -1.2, 1.2); jn(t, l2, .1, .78, -1.2, 1.2); jn(t, ar, 0, 1.45, -2.5, 2.5);
  rags.push({bs, t: 5, kind: e.kind}); if (rags.length > 14) dropRag(rags[0]);
}
function dropRag(q) { q.bs.forEach(b => world.destroyBody(b)); rags.splice(rags.indexOf(q), 1); }
function roll() { if (!bag.length) { bag = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0]; for (let i = 9; i > 0; i--) { const j = R() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }   // exactly 3 in 10
function shoot(e, mx, my, d, rocket) {
  const p = d.b.getPosition(), v = d.b.getLinearVelocity(), sp = rocket ? 21 : 52, t = Math.hypot(p.x - mx, p.y - my) / sp, A = run('aim', e)[0], hit = A ? A[0] : roll();   // plug('aim', e => [hit, damage]), nothing = the 30% bag
  stat.s++; if (d.scout) { d.foe = e; d.hot = 3.5; }           // hit or miss, the heron knows who shot at it
  let a = Math.atan2(p.y + v.y * t - my, p.x + v.x * t - mx); if (!hit) a += pick([-1, 1]) * rr(.12, .3);
  shots.push({x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sp, d: hit ? d : null, dmg: A ? A[1] : e.veh ? 2 : 1, rocket, t: rocket ? 2.2 : .9});
  P('flash', mx, my, 0, 0, .05, rocket ? .9 : .45); rocket ? sfx.rocket() : sfx.gun();
}
function stepFoe(e, dt) {                                        // enemy aircraft; e.y + 1 is the middle of the body
  e.t = (e.t || 0) + dt; const px = e.x, py = e.y;
  if (e.kind === 'spy') {
    if (Math.abs(e.x - e.gx) < 2) e.gx = e.gx > 40 ? 24 : 54;
    e.vx += cl(Math.sign(e.gx - e.x) * e.sp - e.vx, -5 * dt, 5 * dt); e.x += e.vx * dt; e.y = 12 + Math.sin(e.t) * .25; e.dir = Math.sign(e.vx) || -1;
    if (e.cd < 0 && e.x < 62) { e.cd = rr(7, 9); spawn('dart'); const d = ens[ens.length - 1]; d.x = e.x - 1; d.y = e.y - 1; sfx.rocket(); }
    return;
  }
  const dive = e.kind === 'dart' || e.x < 20, tx = 4, ty = dive ? .8 : e.alt + Math.sin(e.t * 2.3 + e.ph) * .9, a = dive ? Math.atan2(ty - e.y, tx - e.x) : Math.atan2(cl(ty - e.y, -2, 2), -5), sp = e.sp * e.v * (dive ? 1.25 : 1);
  e.vx = lerp(e.vx, Math.cos(a) * sp, .08); e.vy = lerp(e.vy, Math.sin(a) * sp, .08); e.x += e.vx * dt; e.y += e.vy * dt;
  if (e.kind === 'dart') P('smoke', e.x, e.y + 1, 0, .2, .6, .2);
  if (e.x < 7.2 && e.y < 2.6 || e.y < -.6) { e.dead = true; ens.splice(ens.indexOf(e), 1); blast(px, Math.max(.4, py + 1), 2, 20, false); if (e.x < 12) { base = Math.max(0, base - e.hit * DIFF[diff].dmg); if (base <= 0) lose(); } }
}
/* ---------- base defences ---------- */
function defend(dt) {
  const mul = q => (1 + (q.tier - 1) * .35) * (1 + up.def * .25);
  for (const id in guns) {                                       // k = the type: a second gun has its own id but the same type
    const q = guns[id], k = q.k; if (q.own) continue; q.cd -= dt; q.fl = (q.fl || 0) - dt; if (plOff(id)) continue;
    const mid = e => e.air ? e.y + 1 : e.veh ? e.h * .6 : e.y + 1, d = e => Math.hypot(e.x - q.x, mid(e) - q.y);
    const ok = k === 'gun' ? e => !e.air && seen(e) && d(e) < q.r && e.st !== 'hide' : k === 'ciws' ? e => e.air && e.kind !== 'spy' && d(e) < q.r : e => e.air && e.kind !== 'dart' && seen(e) && d(e) < q.r;
    const rank = k === 'sam' ? e => (e.kind === 'spy' ? 0 : 100) + d(e) : k === 'gun' ? e => (e.veh ? 30 : 0) + d(e) : d;
    let e = null, best = 1e9; for (const x of ens) if (ok(x) && rank(x) < best) { best = rank(x); e = x; }
    if (!e) continue;
    const want = k === 'sam' ? 1 : Math.atan2(mid(e) - q.y, e.x - q.x); q.a += cl(want - q.a, -6 * dt, 6 * dt);
    if (q.cd > 0 || Math.abs(want - q.a) > .12) continue;
    if (k === 'sam') { q.cd = 6 / mul(q); q.fl = .2; bombs.push({m: 1, life: 6, t: 9, e, gx: e.x, gy: e.y + 1, x: q.x + .6, y: q.y + 1.3, vx: 6, vy: 16, rad: 2.2, pow: 50 * mul(q), vm: 1, sam: 1}); sfx.rocket(); continue; }
    q.burst++; q.cd = k === 'gun' ? .11 : .06; if (q.burst >= (k === 'gun' ? 10 : 16)) { q.burst = 0; q.cd = k === 'gun' ? 2.1 : 1; }
    const hit = R() < (k === 'gun' ? .4 : .36), a = q.a + (hit ? 0 : rr(-.07, .07)), mx = q.x + Math.cos(q.a) * 1.2, my = q.y + Math.sin(q.a) * 1.2, D = d(e);
    shots.push({x: mx, y: my, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, sp: 70, d: null, t: D / 70, mine: 1}); q.fl = .04; sfx.gun();
    if (hit) hurt(e, (k === 'gun' ? 9 : 10) * mul(q) * (e.veh ? .3 : e.kind === 'shield' ? .4 : 1), e.x - .3, mid(e));
  }
}
function drawGuns() {
  for (const id in guns) { const q = guns[id]; if (q.own) continue; g.save(); g.translate(q.x, q.y); gunShape(g, q); g.restore(); }
}
function gunShape(g, q) {                                        // g = any canvas, origin at the pivot
    const k = q.k;
    if (k === 'sam') { rnd(g, '#2a1f33', -.7, -.35, 1.4, .4, .1); g.rotate(1); for (let i = 0; i < 2; i++) { rnd(g, '#8c6f96', -.3, -.42 + i * .44, 1.9, .38, .08); disc(g, q.cd < 0 ? '#ff6b35' : '#2a1f33', 1.6, -.23 + i * .44, .1, .15); } }
    else { poly(g, '#2a1f33', -.5, -.4, .5, -.4, .25, .1, -.25, .1); if (k === 'ciws') { rnd(g, '#e9edf2', -.32, -.05, .64, .95, .3); disc(g, '#5ce0c0', 0, .6, .14); } else { rnd(g, '#8c6f96', -.35, -.15, .7, .6, .12); }
      g.rotate(q.a); rnd(g, '#2a1f33', 0, -.12, 1.25, .1, .03); rnd(g, '#2a1f33', 0, .04, 1.25, .1, .03); if (q.fl > 0) disc(g, '#fff0b0', 1.4, 0, .28, .18); }
}
function drawFoe(e) {
  if (ask('drawFoe', e)) return;
  g.save(); g.translate(e.x, e.y + 1); const F = e.flash > 0;
  if (e.kind === 'spy') { g.scale(e.dir, 1); plane(g, e.t || 0, F, '#4a4452', '#2c2733', '#ff4d3d'); }
  else if (e.kind === 'dart') { g.rotate(Math.atan2(e.vy, e.vx)); rnd(g, F ? '#fff' : '#3a3140', -.6, -.1, 1.1, .2, .08); poly(g, '#ff4d3d', .45, .12, .8, 0, .45, -.12); disc(g, '#ffb347', -.7, 0, .2, .1); }
  else { g.scale(-1, 1); g.rotate(cl(e.vy * .05, -.6, .6)); const c = F ? '#fff' : '#3a3140', w = .62, y = .3, s1 = Math.cos((e.t || 0) * 55) * .36; line(g, '#1d1722', .09, -w, y, -.2, 0, .2, 0, w, y); for (const x of [-w, w]) { g.globalAlpha *= .4; disc(g, '#fff', x, y + .06, .36, .05); g.globalAlpha *= 2.5; line(g, '#1d1722', .05, x - s1, y + .06, x + s1, y + .06); } rnd(g, c, -.42, -.17, .84, .34, .15); rnd(g, '#ff4d3d', -.3, -.03, .5, .07, .03); poly(g, '#8a3030', -.1, -.2, .62, -.26, -.1, -.4); disc(g, '#ff4d3d', .38, .02, .09); }
  g.restore(); if (e.kind === 'spy' && e.hp < e.max) { rect(g, '#00000066', e.x - 1.2, e.y + 2.7, 2.4, .16); rect(g, '#ff6b35', e.x - 1.2, e.y + 2.7, 2.4 * e.hp / e.max, .16); }
}
const foePain = e => DIFF[diff].dmg * push(level, 'dmg') * (e.siege || (e.kind === 'boss' ? 14 : e.kind === 'tank' ? 7 : e.kind === 'rpg' ? 4 : 1.6));   // one shot of it at what stands on the ground
function stepEnemy(e, dt) {
  e.flash -= dt; e.cd -= dt; if (ask('foe', e, dt)) return; if (e.air) return stepFoe(e, dt);
  let near = null, nd = 99;
  for (const d of e.veh || e.kind === 'rpg' ? [...drones, ...flyers()] : drones) { if (d.dead) continue; const p = d.b.getPosition(), q = Math.hypot(p.x - e.x, p.y - e.y - 1), lim = DR[d.i]?.lim ?? (d.i === 3 ? 9 : 19); if (q < lim && q < nd && p.x > 6) { near = d; nd = q; } }
  e.see = near ? e.see + dt * (DR[near.i]?.nt ?? 1) : 0;            // nt < 1: harder to notice
  const top = e.veh ? e.h - .15 : 1.35;
  if (near) { const p = near.b.getPosition(); e.aim = Math.atan2(p.y - e.y - top, p.x - e.x); } else e.aim = lerp(e.aim, Math.PI, .08);
  // run for cover when a drone is close
  if (!e.veh && e.kind !== 'shield' && e.st === 'march' && near && nd < 15 && e.bold < .7 && !e.home) {
    const h = houses.find(h => h.left !== undefined ? h.left > .55 && Math.abs(h.x + 4 - e.x) < 17 : Math.abs(h.x + 4 - e.x) < 17);
    if (h && ens.filter(q => q.home === h).length < h.floors * 3) { e.home = h; e.st = 'run'; e.fl = h.floors > 1 && R() < .55 ? 1 : 0; e.tx = h.x + rr(1.9, 6.1); }
  }
  if (e.st === 'run') {
    const k = Math.sign(e.tx - e.x); e.x += k * 4.6 * dt; e.ph += dt * 13; e.dir = k;
    if (Math.abs(e.tx - e.x) < .12) { e.st = e.fl ? 'climb' : 'hide'; e.hid = rr(12, 20); }
  } else if (e.st === 'climb') { e.y += 3.4 * dt; e.ph += dt * 9; if (e.y >= 4 * S) { e.y = 4 * S; e.st = 'hide'; } }
  else if (e.st === 'hide') {
    e.hid -= near ? dt * .4 : dt;                                // a drone hovering outside keeps them in longer, never for good
    if (e.y > 1 && !e.home.g[Math.floor((e.x - e.home.x) / S) + ',' + (Math.round(e.y / S) - 1)]) { e.st = 'fall'; e.vy = 0; }
    else if (e.hid < 0 || e.home.left < .4) { if (e.y > 0) { e.y = Math.max(0, e.y - 3.4 * dt); } else { e.st = 'march'; e.bold = Math.max(e.bold, .5); e.home = e.bold > .69 ? null : e.home; } }
  } else if (e.st === 'fall') { e.vy -= 12 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.st = 'march'; if (hurt(e, 34, e.x, -1)) return; } }
  else if (e.x > e.stop) {
    const wait = near && e.see > .4 && !e.veh && e.kind !== 'shield' && nd < 9 && (e.held = (e.held || 0) + dt) < 5;   // stops to shoot, but a hovering drone cannot pin it forever
    if (!wait) { e.x -= e.sp * e.v * dt; e.ph += dt * (e.veh ? e.sp * 1.6 : 7.5); e.walk = 1; } else e.walk = 0;
    e.dir = -1;
  } else e.walk = 0;
  // fire
  if (e.cd > 0) return;
  const mx = e.x + Math.cos(e.aim) * (e.veh ? 1 : .9), my = e.y + top + Math.sin(e.aim) * (e.veh ? 1 : .9);
  const line = e.x <= e.stop + .1 && e.st === 'march', siege = line && (!near || (e.turn = !e.turn));   // at the base: with a drone overhead every other shot still goes to the base, so a stream of drones is no shield
  if (near && !siege && e.see > .45 && e.st !== 'climb' && e.st !== 'fall') {
    const p = near.b.getPosition(); if (!e.veh || e.st === 'march') if (ray(mx, my, p.x, p.y).f < .97) { e.cd = .3; return; }
    shoot(e, mx, my, near, e.kind === 'rpg'); e.cd = rr(...e.rate);
  } else if (siege) {
    const pain = foePain(e); e.cd = e.siege || e.kind === 'tank' || e.kind === 'boss' ? 2 : rr(1, 1.8);
    P('flash', mx, my, 0, 0, .06, e.veh && e.kind !== 'jeep' ? 1.6 : .5); if (ask('siege', e, pain)) return; base = Math.max(0, base - pain); P('spark', rr(3, 7), rr(.6, 3), rr(-2, 4), rr(2, 6), .4, .06); e.veh && e.kind !== 'jeep' ? (sfx.boom(2), P('smoke', 6, 2, 0, 1, 1, 1)) : sfx.gun();
    if (base <= 0) lose();
  }
}

/* ---------- drones ---------- */
function launch(i, lock) {
  if (state !== 'play' || level < DR[i].lv) return null;
  if (charge[i] < 1) { tip('عم تتشحن، نقّي درون تانية', 1.4); return null; }
  charge[i]--; sel = i;
  const d = DR[i], q = spec(i), b = world.createBody({type: 'dynamic', position: V(4 + drones.length % 3, 4.6), linearVelocity: V(2, 5), linearDamping: .1, angularDamping: 4, bullet: true});
  b.createFixture({shape: new pl.Box(d.hw, d.hh), density: 1 / (d.hw * d.hh * 4), friction: .2, restitution: .25, filterCategoryBits: DRONE, filterMaskBits: GROUND | CELL});
  const o = {b, i, ...q, max: q.hp, lock: null, way: [], drone: 1, ammo: i === 4 ? 3 : 0, t: 0, tx: 9, ty: 7, flash: 0, touch: -9, stuck: 0}; b.k = o; drones.push(o); sfx.go();
  if (lock) setLock(o, lock); else { act = o; follow = o; }
  return o;
}
function setLock(d, L) {                                         // L: {e} enemy, or {x,y,pt} a fixed point
  d.lkT = now; d.lock = L; d.way = []; d.steer = false; d.stuck = 0;
  const p = d.b.getPosition(), e = L.e, tx = e ? e.x : L.x, ty = e ? e.y + 1 : L.y;
  const h = e && !e.veh && !e.air ? houses.find(h => inHouse(h, e.x, e.y + 1)) : null;
  if (d.ammo && p) {                                              // falcon: climb to a place with a clear line, aim, fire, then dive
    msSpot(d, L, h); return;
  }
  const goal = h ? {x: h.x - 2, y: e.y > 1 ? 6 * S : 1.15} : {x: tx, y: ty};
  const block = houses.filter(q => (q.left ?? 1) > .3 && q !== h && q.x < Math.max(p.x, goal.x) && q.x + 8 > Math.min(p.x, goal.x));
  if (block.length && (h || ray(p.x, p.y, goal.x, goal.y).f < .97)) {
    const top = Math.min(CEIL, Math.max(...block.map(q => q.top * S + 3.4)));
    if (p.y < top - 1.5) d.way.push({x: p.x + 1, y: top}); d.way.push({x: goal.x - 2.5, y: top});
  }
  if (h && p.x < h.x) { d.way.push({...goal, slow: 1}); d.enter = h; } else d.enter = null;
}
function salvo(d) {
  const L = d.lock; msRockets(d);
  d.ammo = 0; sfx.rocket(); if (L) setLock(d, L);
}
const fire = d => { d.rest = 0; if (d.ammo) salvo(d); else d.crash = true; };   // the button: rockets first, then the drone itself
function stepDrone(d, dt) {
  const b = d.b, p = b.getPosition(), v = b.getLinearVelocity(), m = b.getMass(); d.t += dt; d.flash -= dt;
  if (d.dead) { if (d.touch > now - .1 || p.y < .5 || d.t > 6) { blastDrone(d, .5); } else if (R() < .5) P('smoke', p.x, p.y, rr(-.5, .5), 1, 1, .5); return; }
  if (ask('drone', d, dt)) return;
  let tx = d.tx, ty = d.ty, ram = false;
  if (d.lock?.e?.dead && d.i === 4) { const e = ens.filter(e => Math.abs(e.x - p.x) < 16 && shFair(d, e)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; if (e) setLock(d, {e}); }
  if (d.lock && d.ammo && !d.way.length && msAimed(d, dt)) salvo(d);
  const L = d.lock;
  if (L) {
    if (L.e && L.e.dead) { d.lock = null; d.way = []; d.tx = p.x; d.ty = Math.max(p.y, 6); if (led(d) || adopt(d)) { const c = lead(d); c.think = Math.min(c.think, alone(c) ? guardBeat : .2); } else { claim(d); /* «ذكي»: in hand for the next tap, but the view is left to the enemies, or on a phone a tank could shell the base out of sight */ if (!act || act.dead) { act = d; if (!smOn) follow = d; } tip('الهدف راح، نقّيلها هدف جديد', 2); } }
    else if (d.way.length) { const w = d.way[0]; if (w.over) w.x = w.over.x + w.dx; tx = w.x; ty = w.y; if (Math.hypot(tx - p.x, ty - p.y) < (w.slow ? .7 : 1.6)) d.way.shift(); }
    else if (d.ammo) { tx = d.hx ?? p.x; ty = d.hy ?? p.y; }   // the falcon holds its place while it aims
    else { ram = true; const e = L.e; tx = e ? e.x - (e.veh ? 0 : 0) : L.x; ty = e ? e.y + (e.veh ? e.h * .6 : d.enter ? (e.y > 1 ? .55 + S * .55 : 1.1) : 1) : L.y;
      if (d.enter && p.x < d.enter.x + 1) ty = d.way.length ? ty : (e.y > 1 ? 6 * S : 1.15); }
  }
  let dx = tx - p.x, dy = ty - p.y; const dist = Math.hypot(dx, dy) || .01;
  let sp = ram ? d.sp : Math.min(d.sp, dist * 2.4 + (d.way.length ? 3 : 0)); if (d.enter && !d.way.length) sp = Math.min(sp, 11);
  if (d === act && (keys.x || keys.y)) { dx = keys.x; dy = keys.y; const n = Math.hypot(dx, dy); dx /= n; dy /= n; sp = d.sp; d.lock = null; d.way = []; d.tx = p.x + dx * 2; d.ty = cl(p.y + dy * 2, .6, CEIL); } else { dx /= dist; dy /= dist; }
  const ax = cl((dx * sp - v.x) * 5.5, -52, 52), ay = cl((dy * sp - v.y) * 5.5, -52, 52);
  b.applyForceToCenter(V(ax * m, (ay + 10) * m), true);
  const tilt = d.i === 4 ? msTilt(d, ax, v) : cl(-ax * .012 - v.x * .02, -.65, .65); b.setAngularVelocity((tilt - b.getAngle()) * 11);
  if (p.y > CEIL + 1) b.setLinearVelocity(V(v.x, Math.min(v.y, 0)));
  if (p.x < 1 && v.x < 0) b.setLinearVelocity(V(0, v.y));
  if (p.x > WORLD && v.x > 0) b.setLinearVelocity(V(0, v.y));
  // contact with an enemy sets it off
  for (const e of ens) if (ebPass(e, L)) continue; else if (e.veh ? Math.abs(e.x - p.x) < e.w / 2 + DR[d.i].hw && p.y < e.h + .5 : Math.hypot(e.x - p.x, e.y + 1 - p.y) < 1.05) { d.crash = true; break; }
  if (L && ram && (!L.e) && dist < 1) d.crash = true;
  if (L && now - d.touch < .15 && Math.hypot(v.x, v.y) < 1.4) { d.stuck += dt; if (d.stuck > .3) d.crash = true; }
  if (d.crash) blastDrone(d, 1);
  else if (R() < .25 && d.hp < d.max * .5) P('smoke', p.x, p.y, 0, .8, .8, .35);
}
function blastDrone(d, f) {
  const p = V(d.b.getPosition().x, Math.max(.4, d.b.getPosition().y)), v = V(d.b.getLinearVelocity().x, d.b.getLinearVelocity().y); d.gone = true;
  world.destroyBody(d.b); drones.splice(drones.indexOf(d), 1); if (act === d) act = null;
  if (follow === d) { follow = null; focusX = p.x; holdCam = 1.3; }
  blast(p.x, p.y, d.rad * (f < 1 ? .7 : 1), d.pow * f, true, DR[d.i].vm);
  if (d.i === 2 && f === 1) for (let i = 0; i < 6; i++) bombs.push({x: p.x, y: p.y + .4, vx: v.x * .25 + (i - 2.5) * 2.6, vy: rr(5, 8), rad: d.rad * .8, pow: d.pow * .5, vm: DR[d.i].vm, t: rr(.5, .7)});
}
const FIRE = .2;                                                 // their weapons grow with the stages like the health of our drones: at every stage a bee falls after three or four hits
function damage(d, n) {
  if (d.scout) { if (ldDown(d)) return; d.hp -= n; d.flash = .12; stat.h++; sfx.hit(); if (d.hp <= 0 && !d.dead) { d.dead = true; if (act === d) act = null; if (follow === d) { follow = null; focusX = d.x; holdCam = 2; } run('down', d); } return; }
  n *= 1 + (level - 1) * FIRE; d.hp -= n; d.flash = .12; stat.h++; sfx.hit(); const p = d.b.getPosition(); for (let i = 0; i < 6; i++) P('spark', p.x, p.y, rr(-6, 6), rr(-3, 6), .4, .06);
  if (d.hp <= 0 && !d.dead) { d.dead = true; d.t = 0; d.touch = -9; d.b.setAngularVelocity(rr(-9, 9)); if (act === d) act = null; pop(p.x, p.y + 1, 'وقّعوها!', '#ff8f6b', 1.2); }
}

/* ---------- heron: the scout that lifts the fog; its 4 missiles are for self defence only ---------- */
const HY = 12.9, airHp = k => 1 + .25 * BOOST.air(k), airEye = k => 1 + .08 * BOOST.air(k), eyeR = () => 19 * (1 + up.eye * .2) * (stage(level).eye || 1) * airEye('her');   // a level of an aircraft: +25% health, +8% view, more missiles
/* every aircraft the player can lead: the heron, and those that plug('flyers') returns. Same fields as the heron, and its own
   label (name in tips), sees() (view to each side), alt, vmax, col, paint(). `sel` = the player leads it, one at a time. */
const flyers = () => [...(her ? [her] : []), ...run('flyers').flat()], sees = h => h.sees ? h.sees() : eyeR() * (h.sharp ?? 1);   // sharp: a little less from high up (evade.js)
const take = o => { flyers().forEach(q => q.sel = q === o); act = follow = o; };
const lead = d => d.by && !d.by.dead && !d.by.gone ? d.by : her;    // the aircraft that commands this drone; null when it fell and there is no heron: adopt() gives it to the nearest one
const boost = e => run('boost', e).reduce((a, b) => a * b, 1);      // extra damage on a marked target
const POST = 14, guard = (h = her) => !!h && !h.dead && h.x < 22;  // its place over the base, where it defends by itself
function takeOff(tx) {                                           // up it goes; the player's drone and camera stay as they are
  const o = {x: 3, y: 5, vx: 6, vy: 3, tx, hp: Math.round((12 + level) * airHp('her')), scout: 1, dir: 1, flash: 0, t: 0, msl: mslN(), foe: null, hot: 0, mcd: 0, rl: 0};
  o.max = o.hp; o.b = {getPosition: () => o, getLinearVelocity: () => ({x: o.vx, y: o.vy})}; her = o; herW = 0; sfx.go();
}
function scout(x) {                                              // the player takes the heron, and sends it to x if given; a second press sends it home
  if (state === 'play' && !flHas('her')) { const k = flIds()[0]; if (k && x !== undefined) pnTake(k, x); return; }   // no heron in the fleet: the map sends the first one there is
  if (state !== 'play' || x === undefined && ldCard(her)) return;
  if (her ? her.dead : herT < 1) { tip('الهيرون عم يتجهّز', 1.4); return; }
  if (x === undefined && her && act === her) { her.tx = POST; her.sel = false; act = follow = null; tip('الهيرون رجع يحمي القاعدة', 2.5); return; }
  if (!her) takeOff(34);
  if ((level <= FL.sell || level < FL.free && !pnTold.has('her')) && !her.told) { her.told = true; pnTold.add('her'); tip('ضلّك كابس لتوجّه الهيرون فوق العدو، وهو بيبعت لكل هدف الدرون المناسبة', 7); }
  if (x !== undefined) her.tx = cl(x, 6, WORLD - 2);
  take(her);
}
function stepScout(dt) {
  if (her && glide(her, dt)) her = null;
  if (!flHas('her')) { herT = 0; return; }
  if (her && !her.dead) return;                // fleet.js: shot down is gone for good. A new one may be on the strip while the old one still falls
  if (herT < 1) herT = Math.min(1, herT + dt / FL.fly); else if (!her && wing && (herW += dt) >= 1) takeOff(POST);
}
function glide(h, dt) {                                          // one tick of flight for any aircraft; true when a shot down one hits the ground
  h.t += dt; h.flash -= dt;
  if (h.dead) { if (!h.out) run('down', h); h.vy -= 9 * dt; h.x += h.vx * dt; h.y += h.vy * dt; if (R() < .6) P('smoke', h.x, h.y, 0, .8, 1.2, .6); if (h.y < .4) { h.gone = true; blast(h.x, .5, 2.4, 40); return true; } return false; }
  if (act === h && keys.x) h.tx = cl(h.x + keys.x * 9, 6, WORLD - 2);
  if (ldFly(h, dt)) return false;                                // landing.js: down to the strip behind the base and up again
  evFly(h, dt);                                                  // evade.js: climb (up), weave (wvx, wvy), back off (goX)
  const top = h.vmax || 15, want = cl(((h.goX ?? ldAt(h) ?? h.smX ?? h.tx) - h.x) * 1.3, -top, top) + Math.sin(h.t * .7) * 1.4 + h.wvx, alt = h.alt || HY;
  h.vx += cl(want - h.vx, -14 * dt, 14 * dt); h.vy = (alt + h.up + Math.sin(h.t * 1.3) * .2 - h.y) * 1.6; if (h.y > alt - .5) h.vy = cl(h.vy, -EV.sink, EV.climb) + h.wvy; h.x += h.vx * dt; h.y += h.vy * dt; if (Math.abs(h.vx) > 2.2) h.dir = Math.sign(h.vx);
  return false;
}
const MSL = {n: 4, cd: 1.6, rl: 10, home: 18, rad: 3, vm: 1.6, pow: () => 190 * (1 + (level - 1) * .06 + up.pow * .2)};   // rl = seconds to reload one, only while x < home
const mslN = () => MSL.n + BOOST.air('her');
function selfDefend(dt, h = her) {                               // answer whoever shoots at the heron, in automatic and manual alike
  if (!h || h.dead || ldDown(h)) return;
  h.mcd -= dt; h.hot -= dt;
  if (h.msl < mslN() && h.x < MSL.home) { h.rl += dt; if (h.rl >= MSL.rl) { h.rl = 0; h.msl++; } } else h.rl = 0;
  const e = h.foe; if (!e) return;
  if (e.dead || h.hot <= 0 || !ens.includes(e)) { h.foe = null; return; }
  if (h.msl < 1 || h.mcd > 0) return;
  const due = bombs.reduce((a, b) => a + (b.m && b.e === e ? b.pow * (e.veh ? b.vm : 1) : 0), 0); if (due >= e.hp) return;   // enough on the way already
  h.msl--; h.mcd = MSL.cd;
  bombs.push({m: 1, her: 1, life: 4, t: 9, e, gx: e.x, gy: e.y + 1, x: h.x, y: h.y - .6, vx: h.vx + Math.sign(e.x - h.x) * 5, vy: -4, rad: MSL.rad, pow: MSL.pow(), vm: MSL.vm}); sfx.rocket();
  if (!h.said) { h.said = 1; pop(h.x, h.y - 2.4, (h.label || 'الهيرون') + ' عم يدافع عن حالو', '#ffd166', 1); }
  if (!h.msl) tip(`خلصوا صواريخ ${h.label || 'الهيرون'}. رجّعو فوق القاعدة ليتسلّح`, 4);
}
/* live aircraft of ours that can point a target out: {x, y, r (metres seen to each side), dead, name} */
const spotters = () => [...(her && !her.dead ? [{x: her.x, y: her.y, r: sees(her), name: 'heron', o: her}] : []), ...run('spotters').flat()].filter(q => !ldDown(q.o));   // not one that stands on the ground
const spotted = x => spotters().find(q => Math.abs(q.x - x) < q.r);
function look() {                                                // which stretches of the field are visible right now
  const e = stage(level).eye || 1; vis = [[-9, 27 * e]];
  for (const d of drones) { const x = d.b.getPosition().x; if (!d.dead) vis.push([x - 11 * e, x + 11 * e]); }
  if (her && !her.dead && !ldDown(her)) { const q = sees(her) * cl(her.y / HY, .3, 1); vis.push([her.x - q, her.x + q]); }
  run('sights', vis);
  vis.sort((a, b) => a[0] - b[0]); vis = vis.reduce((a, v) => { const l = a[a.length - 1]; if (l && v[0] <= l[1]) l[1] = Math.max(l[1], v[1]); else a.push(v); return a; }, []);
  for (const e of ens) if (vis.some(v => e.x > v[0] && e.x < v[1])) {
    if (!e.met && e.kind === 'spy') pop(e.x, e.y + 3, 'هيرون العدو!', '#ffd166', 1.2);
    if (!e.met && (e.kind === 'tank' || e.kind === 'boss')) { pop(e.x, e.h + 2, e.kind === 'boss' ? 'الوحش!' : 'دبابة!', '#ffd166', 1.2); if (e.kind === 'boss') tip('هيدا الوحش. بدو مطارق وصقور', 4); else if (level < 3) tip('دبابة! اضربها بالمطرقة', 4); }
    e.met = true; e.seen = now + .7;
  }
}
const seen = e => e.seen > now;
/* ---------- heron command: it reads the ground under it and sends the right drone at each target ----------
   You fly the heron; everything inside its beam is the strike zone. Every `beat` seconds it gives one order:
   1. rank the targets (threat to the base, type, a target you tapped comes first),
   2. skip those that already have enough firepower on the way,
   3. pick the drone that suits the target, reusing one that is already in the air if it can.
   Over the base it guards: the zone starts at the base, the closest enemy comes first, and its orders are slower
   while the player is elsewhere (`guardBeat`), so the base still needs the player. While the player leads one aircraft the others are slower still (`serveBeat`). */
const zone = (h = her) => sees(h) * .8, beat = 2, guardBeat = 2.3, serveBeat = 3, span = (h = her) => [guard(h) ? -9 : h.x - zone(h), h.x + zone(h)];
const alone = (h = her) => h !== her ? !h.sel : guard() && act !== her || flyers().some(q => q !== her && q.sel && !q.dead), pace = (h = her) => alone(h) ? (flyers().some(q => q.sel && !q.dead) ? serveBeat : guardBeat) * Math.max(1, flyers().filter(q => !q.dead && !ldDown(q) && alone(q)).length) : beat;   // the guard is slower when the player is not with it, and aircraft left alone share one beat: more of them see more, but do not send more
const need = (i, e) => ebSpare(e) ? spec(i).cap : act?.scout || e.x < 30 || spec(i).cap < 2 ? 1 : 2;   // while the player flies a drone, the last one ready of each type stays for them
const NAME = {rifle: 'جندي', rpg: 'قاذف', shield: 'درع', jeep: 'جيب', tank: 'دبابة', boss: 'الوحش', fpv: 'درون', spy: 'هيرون العدو'};
const RANK = {rifle: 10, rpg: 22, shield: 14, jeep: 30, tank: 45, boss: 60, fpv: 34, spy: 40};
const suits = e => run('suits', e).find(Boolean) || fits(e);     // best drone first; plug('suits', e => list) can answer before the usual picks
function fits(e) {
  if (e.fit) return e.fit;
  if (e.kind === 'tank' || e.kind === 'boss') return [1, 4, 3]; if (e.kind === 'jeep') return [1, 4, 2]; if (e.kind === 'shield') return [4, 1, 2]; if (e.kind === 'spy') return [3, 4, 0]; if (e.kind === 'fpv') return [0, 3];
  const crowd = ens.filter(q => !q.veh && !q.air && Math.abs(q.x - e.x) < 3 && Math.abs(q.y - e.y) < 2).length;
  return crowd > 3 && e.st !== 'hide' ? [2, 0, 3] : e.kind === 'rpg' ? [0, 3, 2] : [0, 2];
}
function punch(i, e) { const q = spec(i); return q.pow * armor(e, i === 4 ? e.x : e.x - 9, i === 4 ? 9 : 1) * (e.veh ? e.soft ? 1 : DR[i].vm : e.kind === 'shield' ? (i === 1 ? .5 : .3) : soft(e, DR[i].vm)) * (i === 4 ? 2.2 : i === 2 ? 1.6 : 1) * .85 * boost(e); }
const coming = e => drones.reduce((a, d) => a + (!d.dead && d.lock?.e === e ? punch(d.i, e) : 0), 0) + run('coming', e).reduce((a, b) => a + b, 0);
function order(e, i, by = her) {                                           // launch from the base without touching the player's own pick
  const keep = sel, d = launch(i, {e}); sel = keep; if (!d) return null;
  d.cmd = true; d.by = by; if (by) by.say = 1; smCall(e, i); tone(760, 1180, .09, .1); return d;
}
function command(dt, h = her) {
  if (!auto || !h || h.dead || ldDown(h)) return;
  h.think = (h.think || 0) - dt; h.say = Math.max(0, (h.say || 0) - dt); if (h.think > 0) return; h.think = pace(h);
  const G = guard(h), [z0, z1] = span(h), list = evRank(ens.filter(e => NAME[e.kind] && seen(e) && (e.x > z0 && e.x < z1 || e.rev > now && !alone(h))), G);   // evade.js: the most dangerous first
  const idle = drones.filter(d => d.cmd && !d.dead && !d.lock && d !== act && lead(d) === h);
  for (const {e} of list) {
    if (coming(e) >= e.hp || ask('taken', e, h)) continue; const fit = suits(e);
    const near = idle.filter(d => fit.includes(d.i)).sort((a, b) => fit.indexOf(a.i) - fit.indexOf(b.i))[0];
    if (near) { setLock(near, {e}); h.say = 1; return; }
    for (const i of fit) if (level >= DR[i].lv && charge[i] >= need(i, e)) { order(e, i, h); return; }
    if (e.x < 34 && charge[0] >= need(0, e) && e.kind !== 'boss') { order(e, 0, h); return; }   // last resort close to the base
  }
  for (const d of idle) { d.tx = h.x - 3 + d.i * 1.5; d.ty = 9; }   // nothing to hit: keep formation under the aircraft
}
/* A drone is the player's while it is `act` or on its way to a target the player gave it. Any other one is led by the nearest aircraft,
   whoever launched it. `rest` = seconds the selected drone has been hovering with nobody steering it. */
const GRACE = 2.5; let adoptT = 0;
const led = d => !!d.cmd && auto && d !== act && !!lead(d) && !lead(d).dead;   // an aircraft has it; when that one falls the heron does, see lead()
const steers = d => d === (act || follow) && !!(ptr.down && ptr.mode !== 'pan' || keys.x || keys.y);
const claim = d => { for (const q of [d, ...(d.wings || [])]) { q.cmd = false; q.by = null; } d.rest = 0; };   // the player takes it, a trio with its wings
function adopt(d) {                                              // hand it to the nearest aircraft; null = nobody can take it, or it is not free
  if (!auto || state !== 'play' || d.dead || d.gone || d.lead || steers(d)) return null;
  const x = d.b.getPosition().x, all = flyers().filter(q => !q.dead && !ldDown(q)), h = all.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!h) return null;
  claim(d); d.cmd = true; d.by = h; d.lkT = now; d.tx = h.x - 3 + d.i * 1.5; d.ty = 9;
  if (act === d) act = null; if (follow === d) { follow = null; focusX = cam + viewW / 2; holdCam = all.some(q => q.sel) ? 0 : 5; }   // tick() goes back to the aircraft the player holds
  if (now > adoptT) { adoptT = now + 4; const p = d.b.getPosition(); pop(p.x, p.y + 1.2, 'استلمها ' + (h.label || 'الهيرون'), h.col || '#5ce0c0', .95); }
  return h;
}
function adopting(dt) {
  const on = auto && flyers().some(q => !q.dead && !ldDown(q));
  for (const d of drones) {
    if (!on || d.lock || steers(d)) { d.rest = 0; continue; } if (d.dead || led(d)) continue; if (d !== act) { adopt(d); continue; }
    const p = d.b.getPosition(), v = d.b.getLinearVelocity(); if (Math.hypot(d.tx - p.x, d.ty - p.y) < 6 || Math.hypot(v.x, v.y) < 2) d.rest = (d.rest || 0) + dt;   // still on its way to the place the player sent it: not idle
    if (d.rest >= GRACE) adopt(d);
  }
}

/* ---------- particles and labels ---------- */
function P(k, x, y, vx, vy, t, r) { if ((k === 'smoke' || k === 'dust') && smLess()) return; if (parts.length > 420) parts.shift(); parts.push({k, x, y, vx, vy, t, T: t, r, a: R() * 6}); }
function pop(x, y, s, c, z) { smPop({x, y, s, c, z, t: 1.3}); }   // smart.js: adds up points, keeps at most four
/* tips of a stage wait here for their turn, so that features which start in the same stage never talk over each other:
   at = seconds into the stage, still = asked when its turn comes. One that an answer to the player cuts short is shown again. */
let hints = [], hintT = 0, hintOn = null;
function hint(s, t = 6, at = 5, still) { hints.push({s, t, at, still}); hints.sort((a, b) => a.at - b.at); }
function unhint(s) { hints = hints.filter(h => h.s !== s); if (hintOn?.s === s) hintOn = null; }
function cutHint() { if (hintOn && !$('tip').hidden && tipT > hintOn.t - 3) hints.unshift(hintOn); hintOn = null; }
function nextHint(dt) {
  hintT += dt; if (!hints.length || hints[0].at > hintT || !$('tip').hidden) return;
  const h = hints.shift(); hintOn = null; if (h.still && !h.still()) return; tip(h.s, h.t); hintOn = h;
}
function tip(s, t = 3) { cutHint(); $('tip').hidden = false; tipT = smTip(s, t); }   // smart.js: on a phone one short line at a time
function big(s) { $('big').textContent = s; $('big').style.opacity = 1; bigT = 1.8; }

/* ---------- levels ---------- */
function build(L) {
  run('leave');                                                  // whatever stage was running is over, lost or not (fleet.js)
  level = L; WORLD = stage(L).len || 112; theme = TH[(L - 1) % 5]; newWorld(); makeSky();
  cells = []; houses = []; ens = []; drones = []; bombs = []; shots = []; parts = []; rags = []; scars = []; pops = []; queue = []; act = follow = null; bag = []; hints = []; hintOn = null; hintT = 0;
  her = null; herT = 1; herW = 0; vis = []; step.w = 0; guns = {}; for (const k in DEF) if (L >= DEF[k].lv) guns[k] = {...DEF[k], k, get x() { return bdAt(k); }, get y() { return bdY(k); }, cd: 1, burst: 0, a: .5, tier: 1 + (L - DEF[k].lv >> 2)}; const nh = stage(L).hs || Math.min(4, 1 + (L >> 1) + (L > 2 ? 1 : 0)), xs = nh === 1 ? [48] : nh === 2 ? [40, 66] : nh === 3 ? [34, 55, 77] : [30, 47, 64, 82].map(x => x * (.6 + .4 * WORLD / 112));
  xs.forEach((x, i) => house(x + rr(-2, 2), L === 1 ? 1 : (i + L) % 2 ? 2 : 1, L > 2 && (i + L) % 3 === 0));
  trees = Array.from({length: Math.ceil(WORLD / 4.3)}, (_, i) => ({x: i * 5.2 + rr(-2, 2), h: rr(2.6, 5.4), k: R() < .55 ? 0 : 1}));
  base = 100; stat = {s: 0, h: 0, k: 0}; charge = DR.map((d, i) => spec(i).cap); if (level < DR[sel].lv) sel = 0; bar = 'air'; resize(); run('build', L);
}
function kit(L) {
  up = {...own}; const order = ['pow', 'rt', 'sp', 'def', 'rad', 'hp', 'cap', 'eye']; let have = Object.values(up).reduce((a, b) => a + b, 0);
  if (L > maxL) for (let i = 0; have < Math.min(L - 1, 22); i++, have++) up[order[i % order.length]]++;
}
function start(L) {
  kit(L); build(L); state = 'play'; spawnT = 0; let t = .5;
  const add = (k, gap) => { queue.push({k, t}); t += gap; }, M = stage(L), num = (M.num || 1) * DIFF[diff].num * push(L, 'num'), squads = Math.min(10, 3 + Math.ceil(L * .6)); let tk = 0, jp = 0;
  for (let q = 0; q < squads; q++) {
    const n = Math.max(3, Math.round(Math.min(11, 4 + Math.ceil(L * .55) + (q & 1)) * num));
    for (let i = 0; i < n; i++) { const u = ((i * 7 + q * 3) % 10) / 10, a = M.rpg || (L > 1 ? .2 : 0), b = M.sh || (L > 2 ? .2 : 0); add(u < a ? 'rpg' : u < a + b ? 'shield' : 'rifle', .5); }
    tk += (M.tank || 0) + (q === squads - 1 || (L > 2 && q % 3 === 1) ? 1 : 0); while (tk >= 1) { tk--; add('tank', 1.2); }
    jp += (M.jeep || 0) + (L > 1 && q % 2 === 1 ? 1 : 0); while (jp >= 1) { jp--; add('jeep', 1); }
    if (M.boss && q >= squads - M.boss) add('boss', 2);
    if (L > 7 && q % 2 === 1) for (let i = 0; i < Math.round((1 + (L - 8) / 6 + (M.fpv || 0)) * DIFF[diff].num); i++) add('fpv', .7);
    if (M.spy && q === 1) add('spy', .5);
    run('wave', M, add, q, squads, L);
    t += Math.max(2, 7.5 - L * .5);
  }
  const near = (M.gap || 1) * push(L, 'gap'); queue.forEach(q => q.t *= near);                    // under 1: the squads press on closer together
  // the first squad is already on the field
  queue.slice(0, 3).forEach((q, i) => { spawn(q.k); ens[ens.length - 1].x = 64 + i * 2.2; }); queue.splice(0, 3);
  $('menu').hidden = $('dlg').hidden = $('stg').hidden = true; $('hud').hidden = false; cam = 0; focusX = phone() ? Math.min(20, viewW / 2 - 1) : 20; holdCam = 2;
  cards(); $('tip').hidden = true; big((phone() ? 'مرحلة ' + L + '\n' : '') + stage(L).n); saveNow();
  if (L === 1) tip('كبوس عأي عدو، والدرون المناسبة بتروح عليه لحالها', 8); else { const nw = DR.find(d => d.lv === L && !d.rc), df = Object.values(DEF).find(d => d.lv === L); if (df) tip('وصل للقاعدة ' + df.n + '. ' + df.info, 6); else if (L === 8) tip('العدو صار عندو درونات! مضاد الدرونات بيساعدك، وفيك تكبس عليهن', 7); else if (L === 11) tip('هيرون العدو عم يوجّه صواريخ على قاعدتك. وقّعو', 7); else if (nw) tip('درون جديدة: ' + nw.n + '. ' + nw.info, 6); if (L === 3) hint('حامل الدرع ما بتأثّر فيه من قدّام. انزل عليه من فوق', 6, 7); }
}
const pack = () => ({level: maxL, up: own, score, sel, diff, stars, auto, ...Object.assign({}, ...run('save'))});
function saveNow() { store.set(pack()); }
const UP = [['sp', 'محرّك أقوى', 'سرعة كل الدرونز +12%'], ['pow', 'متفجّرات أتقل', 'قوة التدمير +20%'], ['rad', 'موجة أوسع', 'مدى الانفجار +13%'], ['hp', 'درع', 'بتتحمّل رصاصتين زيادة'], ['rt', 'شحن أسرع', 'الدرونز بترجع أسرع بربع'], ['cap', 'منصّة أكبر', 'درون زيادة جاهزة من كل نوع'], ['eye', 'كاميرا أقوى', 'طياراتك بتكشف 20% أبعد'], ['def', 'دفاع أشرس', 'دفاعات القاعدة أقوى بربع']];
function win() {
  state = 'won'; follow = null; sfx.win(); const g0 = gen(), pct = stat.s ? Math.round(stat.h / stat.s * 100) : 0, bonus = Math.round(base) * 2; score += bonus; const fresh1 = level === maxL, name = $('lv').textContent, st = base >= 90 ? 3 : base >= 50 ? 2 : 1, done = level; stars[done] = Math.max(stars[done] || 0, st); level++; if (fresh1) maxL = level;
  dialog(done === ST.length ? 'ربحت الحرب كلها!' : ebEnd ? 'دمّرت قاعدتهم!' : 'صدّيت الهجوم', `نجوم المرحلة: ${st} من 3. وقّعت ${stat.k} هدف. هنّي أطلقوا ${stat.s} مرة وصابوا ${stat.h} (${pct}%). ` + (gen() > g0 ? 'الدرونز صارت جيل ' + gen() + '، ' : 'الدرونز صارت ') + 'أسرع وأقوى.', true); run('win', done, st);
  hud(); $('lv').textContent = name;                              // behind the card: the last numbers, still of this stage
  if (!fresh1) { $('dgo').textContent = 'المرحلة ' + level; $('dgo').onclick = () => start(level); saveNow(); $('dalt').hidden = true; return; }
  const o = UP.filter(u => !(u[0] === 'cap' && up.cap > 2)).sort(() => R() - .5).slice(0, 3);
  const first = o[0][0]; $('ups').innerHTML = o.map(u => `<button data-u="${u[0]}"><b>${u[1]}</b><span>${u[2]}</span></button>`).join('');
  $('ups').onclick = e => { const b = e.target.closest('button'); if (!b || state !== 'won') return; own[first]--; own[b.dataset.u]++; start(level); };
  $('dp').textContent += ' نقّي تطوير زيادة. إذا رحت عالمراحل بلا ما تنقّي، بتاخد أول واحد.'; own[first]++;   // the first one counts until another is picked, so leaving or closing the page here loses nothing
  $('dgo').hidden = true; $('dalt').hidden = true; saveNow();
}
function lose() { if (state !== 'play' || ebEnd) return;       // ebase.js: once their base is down, ours cannot fall any more
  state = 'lost'; run('lose', level); blast(6, 2, 6, 10, false); dialog('القاعدة وقعت', `وصلت للمرحلة ${level} بـ ${score} نقطة. التطويرات بعدها معك.`); $('dgo').textContent = 'عيد المرحلة'; $('dp').textContent += ' وفيك تغيّر الصعوبة من «المراحل».'; $('dgo').onclick = () => start(level); $('dalt').hidden = true; hud(); }
function reset() { own = fresh(); score = 0; sel = 0; maxL = 1; stars = {}; run('load', {}); start(1); }
let sure = false;
function stages() {                                              // pick a stage already reached, and the difficulty
  if (state !== 'menu') { state = 'menu'; $('hud').hidden = true; follow = act = null; } sure = false; $('menu').hidden = true; $('dlg').hidden = true; $('stg').hidden = false; drawStages();
}
const PARTS = [[1, 'السرب والهيرون'], [21, 'الريبر والمدافع'], [31, 'البيرقدار والمدى البعيد'], [41, 'بلا نهاية']];
function drawStages() {
  $('grid').innerHTML = Array.from({length: Math.max(ST.length, maxL)}, (_, i) => { const L = i + 1, q = stars[L] || 0, h = PARTS.find(p => p[0] === L); return (h ? `<h3>${h[1]}</h3>` : '') + `<button data-l="${L}" aria-label="مرحلة ${L}، ${stage(L).n}، ${L > maxL && !OPEN ? 'مقفولة' : 'نجوم: ' + q + ' من 3'}" ${L > maxL && !OPEN ? 'disabled' : ''} class="${L === maxL ? 'now' : stage(L).boss ? 'bs' : ''}"><b>${L}</b><span>${stage(L).n}</span><i>${L > maxL && !OPEN ? 'مقفولة' : [0, 1, 2].map(k => `<svg viewBox="0 0 20 20" class="${k < q ? 'f' : ''}"><path d="M10 1l2.700 6 6.300.600-4.800 4.300 1.500 6.400L10 15l-5.700 3.300 1.500-6.400L1 7.600 7.300 7z"/></svg>`).join('')}</i></button>`; }).join('');
  $('new').textContent = sure ? 'أكيد؟ بيروح كل شي' : 'لعبة جديدة'; diffs();
}
function diffs() { document.querySelectorAll('.df').forEach(q => { q.innerHTML = DIFF.map((d, i) => `<button data-d="${i}" aria-pressed="${i === diff}">${d.n}</button>`).join(''); }); }
let dlgAt = 0;                                                    // when the last dialog came up: a tap still meant for the fight must not pick an upgrade or start the stage again
$('dlg').addEventListener('click', e => { if (e.isTrusted && /won|lost/.test(state) && performance.now() - dlgAt < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
function dialog(t, p, art) { dlgAt = performance.now(); $('phP').hidden = true; $('dt').textContent = t; $('dp').textContent = p; $('ups').innerHTML = ''; $('dgo').hidden = false; $('dlg').hidden = false; $('dstg').onclick = stages; $('evo').hidden = !art; if (art) evo(); cutHint(); $('tip').hidden = true; }
function evo() {
  const c = $('evo'), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); c.width = w * dpr; c.height = h * dpr;
  const list = DR.map((d, i) => i).filter(i => level >= DR[i].lv), rows = list.length > 5 && w < 480 ? 2 : 1, per = Math.ceil(list.length / rows), k = Math.min(w / per / (list.length > 5 ? 2.6 : 3.4), h / rows / (rows > 1 ? 1.7 : 2.4)) * dpr;
  list.forEach((i, n) => { x.setTransform(k, 0, 0, -k, c.width * (n % per + .5) / per, c.height * ((n / per | 0) + .55) / rows); drawDrone(x, i, gen(), n); });
}
function pause() {
  if (phShut() || plShut()) return;                                     // the shop is open: back to the game
  if (state === 'play') { state = 'pause'; saveNow(); dialog('استراحة', 'كبسة عالهدف بتبعت الدرون لحالها. ضلّك كابس لتسوقها بإيدك، وفيك تفوت فيها عالبيوت.'); $('dgo').textContent = 'كمّل'; $('dgo').onclick = pause; $('dalt').hidden = false; $('dalt').textContent = 'عيد المرحلة'; $('dalt').onclick = () => start(level); phPause(); }
  else if (state === 'pause') { state = 'play'; $('dlg').hidden = true; }
}

/* ---------- one physics tick ---------- */
function step(dt) {
  now += dt;
  if (state === 'play') {
    spawnT += dt; while (queue.length && queue[0].t < spawnT) spawn(queue.shift().k);
    if (!ens.some(e => !e.eb) && queue.length && queue[0].t > spawnT + 1.5) spawnT = queue[0].t - 1.5;
    DR.forEach((d, i) => { const q = spec(i); if (charge[i] < q.cap) charge[i] = Math.min(q.cap, charge[i] + dt / q.rt); });
    for (const e of [...ens]) if (!e.dead && state === 'play') stepEnemy(e, dt);
    stepScout(dt); selfDefend(dt); look(); adopting(dt); command(dt); defend(dt); run('step', dt); if (state !== 'play') return; nextHint(dt);
    if (!ens.length && !ebEnd && !queue.length && !drones.some(d => d.dead) && !(step.w > now)) { if (!step.w) step.w = now + 1.4; else { step.w = 0; win(); return; } } else if (ens.length) step.w = 0;
  }
  for (const d of [...drones]) stepDrone(d, dt);
  world.step(dt, 8, 3);
  for (const o of [...cells]) {
    if (o.dead || o.fixed) continue;
    o.t -= dt; if (o.t <= 0) { kill(o); continue; }
    if (o.type !== 'bit') { const v = o.b.getLinearVelocity(), p = o.b.getPosition(); if (Math.hypot(v.x, v.y) > 4) for (const e of [...ens]) if (!e.air && Math.abs(e.x - p.x) < .9 && Math.abs(e.y + 1 - p.y) < 1.3) hurt(e, e.veh ? 3 : 60, p.x, p.y); }
  }
  for (const b of [...bombs]) { if (b.m) { msStep(b, dt); continue; } b.t -= dt; b.vy -= 14 * dt; const q = ray(b.x, b.y, b.x + b.vx * dt, b.y + b.vy * dt); b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < .3 || q.o || (b.t < 0 && ens.some(e => Math.abs(e.x - b.x) < 1 && Math.abs(e.y + 1 - b.y) < 1.3))) { bombs.splice(bombs.indexOf(b), 1); blast(b.x, Math.max(.3, b.y), b.rad, b.pow, true, b.vm); } }
  for (const q of [...shots]) {
    q.t -= dt;
    if (q.d) { if (q.d.gone || q.d.dead) { stat.s--; q.d = null; } else { const p = q.d.b.getPosition(), dx = p.x - q.x, dy = p.y - q.y, n = Math.hypot(dx, dy); if (n < q.sp * dt + .4) { shots.splice(shots.indexOf(q), 1); if (q.rocket) blast(q.x, q.y, 1.6, 20, false); damage(q.d, q.rocket ? 5 : q.dmg); continue; } q.vx = dx / n * q.sp; q.vy = dy / n * q.sp; } }
    q.x += q.vx * dt; q.y += q.vy * dt; if (q.rocket && R() < .7) P('smoke', q.x, q.y, 0, .3, .7, .22);
    if (q.t <= 0 || q.y < 0) { shots.splice(shots.indexOf(q), 1); if (q.rocket) blast(q.x, Math.max(.2, q.y), 1.4, 20, false); }
  }
  for (const q of [...rags]) { q.t -= dt; if (q.t <= 0) dropRag(q); }
  for (let i = parts.length; i--;) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'spark') p.vy -= 16 * dt; else { p.vx *= .965; p.vy *= .975; } }
  for (let i = pops.length; i--;) { pops[i].t -= dt; pops[i].y += dt * 1.3; if (pops[i].t <= 0) pops.splice(i, 1); }
}

/* ---------- drawing ---------- */
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, f, w, ...p) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.stroke(); };
const disc = (c, f, x, y, rx, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.29); c.fill(); };
const rect = (c, f, x, y, w, h) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const rnd = (c, f, x, y, w, h, r) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; phMode(); if (phone()) { phFit(); makeSky(); return; }
  // tabs make the bar taller: the sky must still fit the highest aircraft under the top bar
  // and on a low screen (a phone on its side) the heron at its normal height must not fly behind the top bar in the first stages either
  const inset = Math.max(0, parseFloat(getComputedStyle($('bot')).paddingBottom) - 8) || 0;   // the phone's home bar lifts the cards: the ground goes up with them, or the soldiers walk behind the tabs
  s = Math.max(Math.min(W / 30, H / 19, tall() ? (H - 186 - inset) / 16.2 : (H - 146 - inset) / 14), 9.5); band = Math.max(3.1 * s, (tall() ? 138 : 92) + inset) / s; viewW = W / s; makeSky();
}
function makeSky() {
  if (!W) return; sky = document.createElement('canvas'); sky.width = W; sky.height = H; const c = sky.getContext('2d'), t = theme, gd = c.createLinearGradient(0, 0, 0, H - band * s);
  t.sky.forEach((k, i) => gd.addColorStop(i / 2, k)); rect(c, gd, 0, 0, W, H);
  const x = W * t.sx, y = (H - band * s) * t.sy, r = Math.min(W, H) * .085, q = c.createRadialGradient(x, y, r * .6, x, y, r * 5);
  q.addColorStop(0, t.sun + 'aa'); q.addColorStop(1, t.sun + '00'); rect(c, q, 0, 0, W, H); disc(c, t.sun, x, y, r);
  if (t.lt) { disc(c, t.sky[1], x + r * .4, y - r * .2, r * .85); for (let i = 0; i < 90; i++) disc(c, '#ffffff' + pick(['55', '99', 'dd']), R() * W, R() * H * .6, rr(.5, 1.5)); }
  for (let i = 0; i < 7; i++) { const cx = R() * W, cy = H * rr(.08, .42), k = rr(.5, 1.2) * Math.max(60, W * .07); c.fillStyle = t.lt ? '#8fa0d622' : '#ffffff3d'; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(cx + (j - 1.5) * k * .55, cy + (j % 2) * 5, k * .62, k * .11, 0, 0, 6.29); c.fill(); } }
}
function hills() {
  const gy = H - band * s;
  theme.h.forEach((col, i) => {
    const par = [.12, .28, .5][i], hgt = (phTall() ? [.62, .36, .16] : [.4, .27, .14])[i] * gy, off = cam * s * par; g.fillStyle = col; g.beginPath(); g.moveTo(0, gy + 2);
    const pt = x => { const u = (x + off) / (150 - i * 22) + i * 9; return gy - hgt * (.62 + .24 * Math.sin(u) + .14 * Math.sin(u * 2.3 + 1)); };
    for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, pt(x)); g.lineTo(W, gy + 2); g.fill();
    if (i === 1) for (let k = Math.floor(off / 74); k < (off + W) / 74 + 1; k++) { const x = k * 74 - off + (k * 37 % 30), y = pt(x) + 3, w = 9 + (k * 7 % 6); if (k % 3 === 0) continue; g.fillStyle = theme.h[2]; g.fillRect(x, y - w * .8, w * 1.3, w); poly(g, theme.lt ? '#59406e' : '#c4492f', x - 2, y - w * .8, x + w * .65, y - w * 1.4, x + w * 1.3 + 2, y - w * .8); g.fillStyle = theme.sun; g.fillRect(x + w * .5, y - w * .45, 2.5, 3.5); }
  });
}
function tree(t) {
  const dark = theme.lt ? '#141d42' : theme.snow ? '#48617f' : '#3a2a45', mid = theme.lt ? '#22305f' : theme.snow ? '#dfe8f1' : '#59405a';
  rect(g, dark, t.x - .1, 0, .2, .9);
  if (t.k) { g.fillStyle = dark; g.beginPath(); g.moveTo(t.x, t.h); g.quadraticCurveTo(t.x + t.h * .24, t.h * .3, t.x, .35); g.quadraticCurveTo(t.x - t.h * .24, t.h * .3, t.x, t.h); g.fill(); g.fillStyle = mid; g.beginPath(); g.moveTo(t.x, t.h); g.quadraticCurveTo(t.x + t.h * .24, t.h * .3, t.x, .35); g.quadraticCurveTo(t.x + t.h * .07, t.h * .4, t.x, t.h); g.fill(); }
  else { const r = t.h * .3; disc(g, dark, t.x, t.h * .5, r * 1.25, r * .8); disc(g, dark, t.x - r * .6, t.h * .42, r * .8, r * .55); disc(g, mid, t.x + r * .35, t.h * .56, r * .75, r * .42); }
}
function drawDrone(c, i, tier, t, flash, ammo = 3) {
  if (DR[i].draw) return DR[i].draw(c, i, tier, t, flash, ammo, arguments.length < 6);   // racers call shTrim themselves
  const d = DR[i], w = d.hw, col = flash ? '#fff' : d.c, dk = '#2b2433';
  c.save(); const rot = (x, y, r) => { line(c, dk, .07, x, y - .16, x, y + .04); c.globalAlpha = .4; disc(c, '#fff', x, y + .06, r, .055); c.globalAlpha = 1; line(c, dk, .05, x - Math.cos(t * 60) * r, y + .06, x + Math.cos(t * 60) * r, y + .06); };
  const ry = d.hh * .5 + .22;
  line(c, dk, .1, -w * .95, ry - .1, -w * .4, .06, w * .4, .06, w * .95, ry - .1); rot(-w * .95, ry, w * .55); rot(w * .95, ry, w * .55);
  if (tier > 2) { line(c, dk, .08, 0, .1, 0, ry + .05); rot(0, ry + .18, w * .5); }
  if (tier > 1) poly(c, d.d, -w * .7, .05, -w * 1.15, .3, -w * 1.1, -.02, -w * .6, -.1);
  if (i === 1) { rnd(c, '#3a3140', -.42, -d.hh - .02, .84, .48, .22); poly(c, d.d, -.42, -d.hh + .04, -.68, -d.hh - .06, -.68, -d.hh + .5, -.42, -d.hh + .4); rect(c, '#ffd166', .1, -d.hh, .1, .44); line(c, dk, .06, 0, -d.hh + .4, 0, 0); }
  else if (i === 2) for (let k = -1; k < 2; k++) disc(c, k ? d.d : '#3a3140', k * .3, -.36, .16);
  else if (i === 4) { poly(c, d.d, -.5, -.1, .35, -.1, -.1, -.42, -.7, -.42); for (let k = 0; k < ammo; k++) { rnd(c, '#fff6e6', -.62 + k * .3, -.4 - k * .11, .62, .12, .05); poly(c, '#d8344a', k * .3, -.4 - k * .11, .2 + k * .3, -.34 - k * .11, k * .3, -.28 - k * .11); } }
  else { rnd(c, '#3a3140', -.1, -.36, .5, .2, .1); disc(c, '#ff4d3d', .36, -.26, .08); }
  if (i === 3) { poly(c, flash ? '#fff' : d.d, -w * 1.05, .02, -w * .2, .26, w * 1.15, -.04, -w * .2, -.2); poly(c, col, -w * .9, .06, -w * .1, .26, w * 1.15, -.04); }
  else { rnd(c, d.d, -w * .62, -.2, w * 1.24, .38, .17); rnd(c, col, -w * .62, -.08, w * 1.24, .28, .14); rnd(c, '#ffffff66', -w * .4, .1, w * .7, .05, .02); }
  disc(c, dk, w * .56, -.02, .14); disc(c, i === 3 ? '#ff5b7f' : '#7fe9ff', w * .6, 0, .075);
  if (tier > 3) rect(c, '#fff6e6', -w * .35, -.08, .09, .28), rect(c, '#fff6e6', -w * .35 + .16, -.08, .09, .28);
  if (tier > 4) { c.globalAlpha = .75; poly(c, '#5fd8ff', -w * .66, .08, -w * .66 - .45 - R() * .3, 0, -w * .66, -.1); c.globalAlpha = 1; }
  if (Math.sin(t * 9) > 0) disc(c, '#ff4d3d', -w * .5, .24, .06);
  shTrim(c, i, w); c.restore();
}
function drawSoldier(e) {
  if (ask('drawFoe', e)) return;
  const rpg = e.kind === 'rpg', c1 = e.flash > 0 ? '#fff' : rpg ? '#7a4a3a' : '#66704a', c2 = rpg ? '#53302a' : '#454d35', f = Math.cos(e.aim) < 0 ? -1 : 1, run = e.st === 'run' || (e.st === 'march' && e.walk) || e.st === 'climb', k = run ? Math.sin(e.ph) * .34 : .12, bob = run ? Math.abs(Math.cos(e.ph)) * .07 : 0;
  g.save(); g.translate(e.x, e.y); disc(g, '#0000002e', 0, 0, .55, .1); smBody(k, bob, f);
  for (const [q, col] of [[-k, c2], [k, c1]]) { line(g, col, .21, 0, .82 + bob, q * .7 + f * .06, .45, q, .1); line(g, '#241d24', .16, q, .07, q + f * .13, .07); }
  rnd(g, c1, -.25, .76 + bob, .5, .74, .13); rnd(g, c2, -.27, .92 + bob, .54, .36, .06); rnd(g, '#241d24', -f * .25 - .13, 1 + bob, .26, .42, .06);
  disc(g, '#e0a57e', f * .04, 1.68 + bob, .17); g.fillStyle = c2; g.beginPath(); g.arc(0, 1.72 + bob, .235, 0, 3.14); g.fill(); rnd(g, c2, -.26, 1.69 + bob, .52 + .02, .07, .03); rect(g, '#d8344a', -.2, 1.76 + bob, .4, .06);
  g.translate(0, 1.36 + bob); g.rotate(e.aim); const up = Math.cos(e.aim) < 0 ? -1 : 1; g.scale(1, up);
  if (rpg) { rnd(g, '#3a4a33', -.5, .02, 1.3, .15, .05); poly(g, '#c9a03c', .8, .2, 1.15, .1, .8, -.01); } else { rnd(g, '#241d24', -.1, -.05, .72, .12, .03); rect(g, '#241d24', .6, 0, .35, .05); rect(g, '#241d24', .22, -.22, .1, .2); }
  line(g, c1, .15, -.02, -.02, .26, -.12, .44, -.02); g.restore();
  if (e.kind === 'shield') { g.save(); g.translate(e.x - .52, e.y); rnd(g, e.flash > 0 ? '#fff' : '#39465c', -.1, .15, .22, 1.62, .1); rnd(g, '#8fa3bf', -.13, .2, .09, 1.52, .04); rect(g, '#bfe6ff', -.14, 1.3, .1, .22); g.restore(); }
}
function wheel(x, r, a) { disc(g, '#241f24', x, r, r); disc(g, '#8b8474', x, r, r * .45); line(g, '#241f24', .06, x - Math.cos(a) * r * .4, r - Math.sin(a) * r * .4, x + Math.cos(a) * r * .4, r + Math.sin(a) * r * .4); }
function drawVeh(e) {
  if (ask('drawFoe', e)) return;
  g.save(); g.translate(e.x, 0); disc(g, '#00000038', 0, 0, e.w * .56, .14); const F = e.flash > 0;
  if (e.kind === 'boss') { g.scale(1.5, 1.5); }
  if (e.kind === 'jeep') {
    poly(g, F ? '#fff' : '#6d6a48', -1.9, .5, 1.85, .5, 1.85, 1.25, .5, 1.3, .1, 1.3, -1.75, 1.12); poly(g, '#8c885f', -1.75, 1.12, .1, 1.3, 1.85, 1.25, 1.85, 1.12, -1.8, .98); line(g, '#4a4832', .1, -.55, 1.24, -.85, 1.85); disc(g, '#ffe08a', -1.82, .85, .1, .13);
    disc(g, '#e0a57e', -.2, 1.75, .16); rnd(g, '#454d35', -.42, 1.78, .44, .16, .08); line(g, '#454d35', .3, -.2, 1.5, -.2, 1.3); wheel(-1.15, .46, -e.ph); wheel(1.2, .46, -e.ph); g.translate(.9, 1.75);
  } else {
    rnd(g, '#2a2628', -2.7, 0, 5.4, .95, .45); for (let i = 0; i < 6; i++) wheel(-2.1 + i * .84, .34, -e.ph); g.strokeStyle = '#4b4548'; g.lineWidth = .1; g.setLineDash([.18, .14]); g.lineDashOffset = -e.ph * .4; g.beginPath(); g.roundRect(-2.66, .04, 5.32, .88, .42); g.stroke(); g.setLineDash([]);
    poly(g, F ? '#fff' : '#4f5a3c', -2.95, .95, -2.2, 1.55, 2.5, 1.55, 2.8, .82, -2.7, .78); poly(g, '#6f7c52', -2.2, 1.55, 2.5, 1.55, 2.56, 1.4, -2.42, 1.4);
    rnd(g, '#33392a', -4.4, 1.92, 3, .2, .06); rnd(g, '#252a20', -4.55, 1.87, .4, .3, .06); poly(g, F ? '#fff' : '#5b6745', -1.6, 1.55, -1.2, 2.4, 1.1, 2.45, 1.6, 1.55); poly(g, '#7b895b', -1.2, 2.4, 1.1, 2.45, 1.16, 2.32, -1.26, 2.28); rect(g, '#d8344a', .3, 1.75, .5, .35); if (e.kind === 'boss') { rnd(g, '#33392a', -4, 1.62, 2.7, .18, .06); poly(g, '#2a2628', -2.1, .82, -1.7, 1.3, -1.3, .82, -.9, 1.3, -.5, .82, -.1, 1.3, .3, .82, .7, 1.3, 1.1, .82, 1.5, 1.3, 1.9, .82); disc(g, '#ff4d3d', -1.05, 2.1, .13); } g.translate(.1, 2.55);
  }
  g.rotate(e.aim); rnd(g, '#241d24', -.25, -.09, .9, .18, .05); rect(g, '#241d24', .6, -.04, .5, .08); g.restore();
  if (e.hp < e.max) { rect(g, '#00000066', e.x - 1.3, e.h + .75, 2.6, .2); rect(g, '#ff6b35', e.x - 1.3, e.h + .75, 2.6 * e.hp / e.max, .2); }
}
function drawCell(o) {
  const p = o.b.getPosition(), a = Math.min(1, o.t || (o.fixed ? 1 : 0)), h = o.hh / 2, w = o.w / 2; g.save(); g.translate(p.x, p.y); g.rotate(o.b.getAngle()); if (!o.fixed) g.globalAlpha = a; msClip(o);
  if (o.type === 'roof') { const k = o.k; poly(g, '#c4492f', 0, 0, k * 4.4, 0, 0, 2.1); for (let i = 1; i < 5; i++) { const y = i * .42 - .3; line(g, '#97301f', .07, 0, y, k * 4.4 * (1 - y / 2.1) * .97, y); } line(g, '#e8745a', .16, k * 4.36, .06, 0, 2.08); }
  else if (o.type === 'bit') { rect(g, o.col, -w, -h, o.w, o.hh); rect(g, '#0000002e', -w, -h, o.w, h * .8); }
  else {
    const c = o.type === 'wood' ? '#9a6338' : o.type === 'slab' ? '#b48f74' : o.h.col; rect(g, c, -w, -h, o.w, o.hh); rect(g, '#00000026', -w, -h, o.w, .16); rect(g, '#ffffff40', -w, h - .1, o.w, .1);
    if (o.type === 'wood') for (let i = -1; i < 2; i++) line(g, '#6a3f20', .05, i * .3, -h, i * .3, h); else if (o.type === 'stone') { rect(g, '#0000001c', -w, -.04, o.w, .06); rect(g, '#0000001c', (o.v - .5) * .6, 0, .06, h); rect(g, '#0000001c', (.5 - o.v) * .6, -h, .06, h); }
    if (o.hp < o.max * .75) line(g, '#3a2530', .06, -w * .8, h * .7, -.1, .15, .15, -.2, w * .6, -h * .9); if (o.hp < o.max * .4) line(g, '#3a2530', .06, .1, h, 0, .1, -w * .8, -.3);
  }
  msEdge(o); g.restore();
}
function drawBase() {
  rnd(g, '#4a3a55', -4, 0, 11, 2.6, .4); poly(g, '#65516f', -4, 2.6, 7, 2.6, 7.4, 2.95, -4, 2.95); rect(g, '#2a1f33', 1, 1.1, 4.4, .55); rect(g, '#ffd166', 1.2, 1.25, 1.3 , .22);
  line(g, '#2a1f33', .14, .6, 2.9, .6, 6.4); const a = now * 1.4; line(g, '#fff6e6', .1, .6 - Math.cos(a) * .8, 6.4, .6 + Math.cos(a) * .8, 6.4); disc(g, Math.sin(now * 5) > 0 ? '#5ce0c0' : '#1d7f78', .6, 6.7, .13);
  const pad = guns.dome ? 2 : 0; rect(g, '#2a1f33', 2.7 + pad, 2.95, 4 - pad, .18); for (let i = pad; i < 4; i++) rect(g, '#ffd166', 2.8 + i, 2.97, .5, .12);
  if (bdAt('gun') === DEF.gun.x) for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { rnd(g, '#b7925f', 7.1 + i * .95 + r * .47, r * .46, .92, .46, .2); rnd(g, '#d6b37e', 7.2 + i * .95 + r * .47, r * .46 + .26, .7, .14, .07); }
  run('drawBase');
  if (base < 50 && R() < .2) P('smoke', rr(1, 6), 3, 0, 1.5, 1.6, .8);
}
function draw() {
  const gy = H - band * s, jx = shake > .01 ? rr(-1, 1) * shake * 9 : 0, jy = shake > .01 ? rr(-1, 1) * shake * 9 : 0;
  smFrame(); g.setTransform(dpr, 0, 0, dpr, jx * dpr, jy * dpr); g.drawImage(sky, -10, -10, W + 20, H + 20); hills();
  g.setTransform(s * dpr, 0, 0, -s * dpr, (-cam * s + jx) * dpr, (gy + jy) * dpr);
  const on = (x, m = 3) => x > cam - m && x < cam + viewW + m;
  for (const t of trees) if (on(t.x)) tree(t);
  const gd = g.createLinearGradient(0, .35, 0, -band); gd.addColorStop(0, theme.gr[0]); gd.addColorStop(1, theme.gr[1]); rect(g, gd, cam - 2, -band - 1, viewW + 4, band + 1.05);
  rect(g, '#ffffff38', cam - 2, -.04, viewW + 4, .1); for (let k = Math.floor(cam / 1.7) - 1; k < (cam + viewW) / 1.7 + 1; k++) { const x = k * 1.7 + (k * 13 % 7) * .2; disc(g, '#0000001a', x, -.7 - (k * 5 % 9 + 9) % 9 * .28, .3 + (k * 3 % 4 + 4) % 4 * .12, .07); if (k % 2) line(g, theme.gr[1], .06, x, 0, x - .1, .26, x, 0, x + .12, .22); }
  for (const q of scars) { disc(g, '#1d101a66', q.x, -.12, q.r, .2); disc(g, '#1d101a88', q.x, -.12, q.r * .6, .12); }
  drawBase();
  for (const h of houses) if (on(h.x + 4, 9)) { for (const b of h.back) { rect(g, '#4b3344', h.x + b.c * S - .01, b.r * S - .01, S + .02, S + .02); if (b.r % 4 === 1 && b.c === 3) { rect(g, '#6d4a55', h.x + b.c * S + .15, b.r * S + .1, .85, .95); rect(g, theme.lt ? '#ffd166' : '#93718a', h.x + b.c * S + .24, b.r * S + .2, .67, .75); } } msBack(h); }
  for (const h of houses) if (on(h.x + 4, 9)) for (const c of [0, 6]) if (h.g[c + ',2']) { rect(g, '#7a5a4c', h.x + c * S, 0, .14, 2 * S); rect(g, '#7a5a4c', h.x + (c + 1) * S - .14, 0, .14, 2 * S); if (h.g[c + ',4'] && h.g[c + ',7']) for (const q of [0, S - .14]) rect(g, '#7a5a4c', h.x + c * S + q, 5 * S, .14, 2 * S); }
  const fade = e => cl((e.seen - now) / .5, 0, 1);
  for (const e of ens) if (!e.veh && seen(e) && on(e.x, 5)) { g.globalAlpha = fade(e); e.air ? 0 : smZoom(e, drawSoldier); g.globalAlpha = 1; }
  for (const o of cells) { const p = o.b.getPosition(); if (on(p.x, 5)) drawCell(o); }
  for (const e of ens) if (e.veh && seen(e) && on(e.x, 8)) { g.globalAlpha = fade(e); smZoom(e, drawVeh); g.globalAlpha = 1; }
  drawGuns(); run('drawBack'); fog(); drawParts(on, true); run('drawFront'); for (const e of ens) if (e.air && seen(e) && on(e.x, 5)) { g.globalAlpha = fade(e); smZoom(e, drawFoe); g.globalAlpha = 1; }
  for (const q of rags) { g.globalAlpha = Math.min(1, q.t); const c1 = q.kind === 'rpg' ? '#7a4a3a' : '#66704a', c2 = q.kind === 'rpg' ? '#53302a' : '#454d35'; q.bs.forEach((b, i) => { const p = b.getPosition(); g.save(); g.translate(p.x, p.y); g.rotate(b.getAngle()); if (i === 1) { disc(g, '#e0a57e', 0, -.02, .17); g.fillStyle = c2; g.beginPath(); g.arc(0, 0, .23, 0, 3.14); g.fill(); } else rnd(g, i ? c1 : c2, -b.sz[0] / 2, -b.sz[1] / 2, b.sz[0], b.sz[1], .09); g.restore(); }); g.globalAlpha = 1; }
  if (her) drawScout();
  for (const d of drones) {
    const p = d.b.getPosition(), v = d.b.getLinearVelocity();
    if (!d.dead) { disc(g, '#00000024', p.x, 0, DR[d.i].hw * 1.1, .09); if (d.lock && !calm) { const L = d.lock, x = L.e ? L.e.x : L.x, y = L.e ? L.e.y + 1 : L.y; g.globalAlpha = d.cmd ? .5 : 1; mark(x, L.e?.air ? evY(y) : y, L.e?.veh ? 1.9 : 1.05, DR[d.i].c); g.globalAlpha = 1; } if (d === act) { g.setLineDash([.25, .25]); g.strokeStyle = '#fff6e6aa'; g.lineWidth = .06; g.beginPath(); g.ellipse(p.x, p.y, DR[d.i].hw + .75, DR[d.i].hw + .75, 0, 0, 6.29); g.stroke(); g.setLineDash([]); } }
    g.save(); g.translate(p.x, p.y); g.rotate(d.b.getAngle()); if (d.i === 4 ? d.face < 0 : v.x < -2) g.scale(-1, 1); smRim(d); if (d.i === 3) g.globalAlpha = .82; drawDrone(g, d.i, gen(), d.t, d.flash > 0, d.ammo); g.restore();
    if (!d.dead && d.hp < d.max) { rect(g, '#00000066', p.x - .7, p.y + 1.15, 1.4, .14); rect(g, '#5ce0c0', p.x - .7, p.y + 1.15, 1.4 * Math.max(0, d.hp / d.max), .14); }
  }
  for (const b of bombs) { if (b.draw) { b.draw(b); continue; } if (b.m) { msDraw(b); continue; } disc(g, '#2b2433', b.x, b.y, .22); disc(g, '#5ce0c0', b.x, b.y + .05, .1); }
  for (const q of shots) { const n = q.sp, l = q.rocket ? .8 : 1.5, y = evY(q.y); line(g, q.rocket ? '#3a4a33' : q.mine ? '#8ff5dc' : '#ffe9a3', q.rocket ? .2 : .07, q.x - q.vx / n * l, y - q.vy / n * l, q.x, y); if (q.rocket) disc(g, '#ffb347', q.x - q.vx / n, y - q.vy / n, .22); }
  drawParts(on, false);
  g.globalAlpha = 1; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (theme.snow && !calm) { g.fillStyle = '#ffffffcc'; for (let i = 0; i < 70; i++) { const x = ((i * 97.3 - now * (20 + i % 5 * 9) - cam * s * .6) % W + W) % W, y = (i * 53.7 + now * (38 + i % 7 * 9)) % gy; g.fillRect(x, y, 2 + i % 2, 2 + i % 2); } }
  smPops(gy); if (plOpen) plPaint(gy);
  if (state === 'menu') { const k = Math.min(W / 5.2, H / 4.4); g.setTransform(k * dpr, 0, 0, -k * dpr, W * (W > 700 ? .3 : .5) * dpr, H * (W > 700 ? .36 : .3) * dpr + Math.sin(now * 1.7) * 7 * dpr); g.rotate(-.1 + Math.sin(now * 1.1) * .03); drawDrone(g, 1, 4, now); }
}
function drawParts(on, back) {                                   // back: smoke and dust, behind everything that flies; then fire, sparks and flashes, in front
  for (const p of parts) {
    if ((p.k === 'smoke' || p.k === 'dust') !== back || !on(p.x, 6)) continue; const k = p.t / p.T, y = evY(p.y);
    if (p.k === 'smoke' || p.k === 'dust') { g.globalAlpha = k * smHaze; disc(g, p.k === 'dust' ? '#d9bb98' : k > .8 ? '#8a5a4a' : '#4a3d48', p.x, y, p.r * (1.7 - k)); }
    else if (p.k === 'fire') { g.globalAlpha = Math.min(1, k * 1.6); disc(g, k > .65 ? '#fff0b0' : k > .35 ? '#ffb02e' : '#f2552c', p.x, y, p.r * (.35 + k * .8)); }
    else if (p.k === 'flash') { g.globalAlpha = .9; disc(g, '#fffbe6', p.x, y, p.r * (.6 + (1 - k) * .4)); }
    else if (p.k === 'ring') { g.globalAlpha = k * .7; g.strokeStyle = '#fff6e6'; g.lineWidth = .3 * k; g.beginPath(); g.arc(p.x, y, p.r * (1.15 - k * .9), 0, 6.29); g.stroke(); }
    else { g.globalAlpha = Math.min(1, k * 2); line(g, '#ffd166', p.r, p.x, y, p.x - p.vx * .03, y - p.vy * .03); }
  }
  g.globalAlpha = 1;
}
function fog() {                                                 // dust over every stretch nobody is watching
  const c = theme.h[1], hi = 15, soft = 3.5; let a = -20;
  const veil = (x0, x1) => { if (x1 < cam - 2 || x0 > cam + viewW + 2 || x1 - x0 < .5) return; const q = Math.min(soft, (x1 - x0) / 2), n = x1 - x0, gd = g.createLinearGradient(x0, 0, x1, 0); gd.addColorStop(0, c + '00'); gd.addColorStop(q / n, c + 'd0'); gd.addColorStop(1 - q / n, c + 'd0'); gd.addColorStop(1, c + '00'); rect(g, gd, x0, -.4, n, 6); g.globalAlpha = .55; rect(g, gd, x0, 5.6, n, 3); g.globalAlpha = .28; rect(g, gd, x0, 8.6, n, 3); g.globalAlpha = 1;
    if (!calm) for (let k = Math.ceil(x0 / 4.5); k * 4.5 < x1; k++) { const x = k * 4.5 + Math.sin(now * .4 + k) * 1.2, w = Math.min(1, (x - x0) / 5, (x1 - x) / 5); if (w <= 0) continue; g.globalAlpha = .5 * w; disc(g, c, x, 6 + Math.sin(k * 2.1 + now * .5), 4.2, 1.9); disc(g, theme.h[0], x + 1, 2.2 + Math.sin(k * 1.3), 3.4, .9); g.globalAlpha = 1; } };
  if (state === 'menu' || plOpen) return; for (const v of vis) { veil(a, v[0]); a = v[1]; } veil(a, WORLD + 60);
}
function plane(c, t, flash, A0 = '#e9edf2', B = '#9aa7b8', eye = '#5ce0c0', msl = 0) {                                    // long wings, bulb nose, twin tail, pusher propeller
  const A = flash ? '#fff' : A0, D = '#2b2433';
  line(c, B, .1, -.7, .02, -2, .1); poly(c, B, -2.15, .08, -1.8, .08, -1.95, .85, -2.3, .85); poly(c, A, -2, .06, -1.62, .06, -1.8, .78, -2.12, .78);
  poly(c, B, -.55, .2, .5, .24, -1.5, 1.35, -1.85, 1.3); poly(c, B, -.4, -.02, .45, 0, 1.15, -1.05, .75, -1.1);
  rnd(c, B, -1.05, -.26, 2.5, .5, .22); rnd(c, A, -1.05, -.12, 2.55, .42, .2); disc(c, A, 1.2, .08, .46, .32); rect(c, eye, -.5, .05, .8, .08);
  for (let i = 0; i < msl; i++) { const x = -.75 + (i & 1) * .95 + (i >> 1) * .2, y = -.42 - (i >> 1) * .24; rnd(c, D, x - .42, y - .1, .84, .2, .08); rnd(c, '#fff6e6', x - .36, y - .06, .5, .12, .04); rnd(c, '#ff5d8f', x + .12, y - .06, .26, .12, .05); }
  poly(c, A, -.5, .22, .5, .26, -1.4, 1.22, -1.7, 1.18); disc(c, D, .85, -.32, .2); disc(c, eye, .92, -.36, .09);
  c.globalAlpha *= .5; disc(c, '#fff', -1.16, .06, .06, .55); c.globalAlpha *= 2; line(c, D, .06, -1.16, .06 - Math.cos(t * 50) * .5, -1.16, .06 + Math.cos(t * 50) * .5);
}
function drawScout(o = her) {                                    // only the aircraft the player looks at (smLead) shows its whole view
  const h = evView(o), k = evK(o), q = sees(h), col = h.col || '#5ce0c0', top = smLead() === o;
  if (!h.dead && !ldDown(o) && top) { const gd = g.createLinearGradient(0, h.y, 0, 0); gd.addColorStop(0, '#d8fff533'); gd.addColorStop(1, '#d8fff512'); poly(g, gd, h.x, h.y - .4, h.x - q * .8, 0, h.x + q * .8, 0); const sw = h.x + Math.sin(h.t * 1.6) * q * .75; line(g, col + '66', .06, h.x, h.y - .4, sw, 0); disc(g, col + '55', sw, 0, 1.3, .16);
    for (const e of ens) if ((e.veh && !e.eb || e.focus) && seen(e) && Math.abs(e.x - h.x) < q) { const w = (e.w || 1.3) / 2 + .15, y1 = e.y + (e.h || 2.1) + .15; g.globalAlpha = .75; for (const k of [-1, 1]) { line(g, col, .07, e.x + k * w, y1 - .4, e.x + k * w, y1, e.x + k * (w - .35), y1); } g.globalAlpha = 1; } }
  if (!h.dead && auto && !ldDown(o)) {                                   // strike zone on the ground and a data link to every drone it leads
    const z = span(h); for (const k of [0, 1]) { const x = Math.max(0, z[k]), i = k ? -1.2 : 1.2; g.globalAlpha = top ? 1 : .55; line(g, col, top ? .12 : .06, x, top ? .9 : .45, x, .05, x + i, .05); } g.globalAlpha = 1;
    g.setLineDash([.35, .45]); g.lineDashOffset = -now * 5; for (const d of drones) if (d.cmd && !d.dead && smLinks.has(d) && lead(d) === o) { const p = d.b.getPosition(); g.globalAlpha = .5; line(g, col, .045, h.x, h.y - .4, p.x, p.y + .4); g.globalAlpha = 1; } g.setLineDash([]);
    if (h.say > 0 && top) { g.globalAlpha = h.say; g.strokeStyle = col; g.lineWidth = .09; g.beginPath(); g.arc(h.x, h.y, 1.4 + (1 - h.say) * 2.2, 0, 6.29); g.stroke(); g.globalAlpha = 1; }
  }
  g.save(); g.translate(h.x, h.y); g.rotate(h.dead ? -.6 * h.dir : cl(h.vy * .03, -.2, .2) * h.dir); g.scale(h.dir * k, k); ldLegs(o); if (h.paint) h.paint(); else plane(g, h.t, h.flash > 0, undefined, undefined, undefined, h.msl); g.restore(); ldOver(o);
  if (h.hp < h.max && !h.dead && o.ld?.m !== 'down') { rect(g, '#00000066', h.x - 1.2, h.y + 1.7, 2.4, .16); rect(g, col, h.x - 1.2, h.y + 1.7, 2.4 * h.hp / h.max, .16); }
}
function mark(x, y, r, c) { g.strokeStyle = c; g.lineWidth = .11; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y, r, i * 1.571 + now * 1.5, i * 1.571 + .8 + now * 1.5); g.stroke(); } }

/* ---------- HUD ---------- */
// the bar under the field. The tabs stand over the cards; up to stage 20 on a wide screen beside them, so that the field keeps its size. plug('cards', group => html) adds cards to a group.
const GROUPS = [['air', 'درونز'], ['planes', 'طيارات'], ['guns', 'مدافع'], ['base', 'القاعدة'], ['up', 'تطوير']], early = () => level < 21, tall = () => !early(), phone = () => W <= 560 || H <= 480;   // phone: the controls of phone.js instead of this bar
const ICON = {air: '<path d="M3 7h6M15 7h6M6 7v3l4 2h4l4-2V7M10 12v3h4v-3"/>', planes: '<path d="M12 3v18M3 12l9-3 9 3M8 20l4-1.500 4 1.500"/>', guns: '<path d="M4 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M8 15l11-9 1.500 2L11 17"/>', base: '<path d="M4 20V9l3-2v2l5-3 5 3V7l3 2v11zM10 20v-5h4v5"/>', up: '<path d="M12 3l7 7h-4v5H9v-5H5zM6 20h12"/>'};
const card = (attr, name, color, inner = '') => `<button class="card" ${attr} aria-label="${name}" style="--c:${color}"><canvas width="184" height="92"></canvas><em></em>${inner}<span class="nm">${name}</span><i></i></button>`;
function group(k) {
  return (k === 'air' ? card('data-sm="1"', 'ذكي', '#ffd166') + DR.map((d, i) => level >= d.lv ? card(`data-i="${i}"`, d.n, d.c) : '').join('') : '') + (k === (early() && !phone() && (shNow.f[0] || level >= FL.sell) ? 'air' : 'planes') ? flCard(0) : '') + (k === 'planes' ? flCard(1) : '') + run('cards', k).join('');
}
function cards() {
  const G = GROUPS.filter(q => !phone() || !/base|up/.test(q[0])).map(([k, n]) => [k, n, group(k)]).filter(q => q[2]);
  if (!G.some(q => q[0] === bar)) bar = 'air';
  $('bot').className = 'tabs' + (early() && !phone() ? ' early' : '');
  $('bot').innerHTML = `<div id="tabs" role="tablist">${G.map(([k, n]) => `<button data-tab="${k}" role="tab"><svg viewBox="0 0 24 24">${ICON[k]}</svg>${n}<u></u></button>`).join('')}</div><div id="row">${G.map(q => `<div class="grp" data-g="${q[0]}">${q[2]}</div>`).join('')}<button id="boom">فجّر</button></div>`;
  $('bot').querySelectorAll('[data-i]').forEach(b => { const c = b.querySelector('canvas').getContext('2d'); c.setTransform(54, 0, 0, -54, 92, 50); drawDrone(c, +b.dataset.i, gen(), .4); });
  const c = $('her')?.querySelector('canvas').getContext('2d'); if (c) c.setTransform(36, 0, 0, -36, 96, 56), plane(c, .4);
  run('cardsReady'); tab(bar);
}
function tab(k) {
  bar = k; $('bot').dataset.bar = k;
  $('bot').querySelectorAll('.grp').forEach(q => q.hidden = q.dataset.g !== k); $('bot').querySelectorAll('[data-tab]').forEach(q => q.setAttribute('aria-selected', q.dataset.tab === k)); run('tab', k);
}
const role = (h = her) => ldRole(h) || (!auto || !h || h.dead ? '' : guard(h) ? 'حماية' : 'هجوم');
const mc = $('map'), mg = mc.getContext('2d');
function hud() {
  flFresh();
  $('hpn').textContent = Math.ceil(base); $('hpb').style.width = base + '%'; $('hpb').style.background = base < 35 ? '#ff6b35' : '#5ce0c0'; $('lv').textContent = 'مرحلة ' + level + ' · ' + DIFF[diff].n; $('sc').textContent = score;
  $('bot').querySelectorAll('[data-i]').forEach(b => { const i = +b.dataset.i, c = charge[i]; b.className = 'card ' + (i === sel && !smOn ? 'on ' : '') + (c < 1 ? 'no' : ''); b.querySelector('em').textContent = Math.floor(c); b.lastElementChild.style.width = (c >= spec(i).cap ? 0 : c % 1 * 100) + '%'; });
  const hc = $('her'); if (hc) hc.className = 'card ' + (act && act === her ? 'on' : her && !her.dead ? '' : herT < 1 ? 'no' : 'new'); run('hud'); if (hc) heronCard(hc);
  const C = act?.scout; if (C) { $('boom').className = 'cmd' + (auto ? ' yes' : ''); $('boom').textContent = auto ? 'آلي' : 'يدوي'; $('boom').setAttribute('aria-label', 'قيادة ' + (act.label || 'الهيرون') + ': ' + (auto ? 'آلي' : 'يدوي')); return map(); } $('boom').removeAttribute('aria-label');
  $('boom').className = act && !act.scout ? '' : 'no'; $('boom').textContent = act?.ammo ? 'صواريخ' : 'فجّر';
  map();
}
function heronCard(hc) {
  const up = her && !her.dead; hc.lastElementChild.style.width = up ? ldBar(her) * 100 + '%' : herT < 1 ? herT * 100 + '%' : 0;
  const ms = up ? her.msl : herT < 1 ? 0 : mslN(); hc.querySelectorAll('.ms b').forEach((b, i) => b.className = i < ms ? 'f' : '');
  hc.querySelector('em').textContent = !up && herT < 1 ? Math.ceil((1 - herT) * FL.fly) + ' ث' : role();
}
function map() {
  const w = mc.clientWidth, h = mc.clientHeight; if (mc.width !== w * 2 | 0) { mc.width = w * 2; mc.height = h * 2; } mg.setTransform(2, 0, 0, 2, 0, 0); mg.clearRect(0, 0, w, h); const X = x => 8 + x / (WORLD + 3) * (w - 16);
  rect(mg, '#ffffff1f', X(cam), 4, viewW / (WORLD + 3) * (w - 16), h - 8); rect(mg, '#ffffff55', 8, h - 9, w - 16, 1.5); rect(mg, '#5ce0c0', X(0), h - 17, 8, 8);
  for (const q of houses) if ((q.left ?? 1) > .3) poly(mg, '#d9a688', X(q.x), h - 9, X(q.x), h - 15, X(q.x + 4), h - 20, X(q.x + 8), h - 15, X(q.x + 8), h - 9);
  for (const e of ens) if (seen(e) && !e.eb) e.veh ? rect(mg, '#ff6b35', X(e.x) - 4, h - 15, 8, 5) : e.air ? poly(mg, '#ff4d3d', X(e.x) - 5, 11, X(e.x) + 4, 7, X(e.x) + 4, 15) : disc(mg, '#ff8f6b', X(e.x), h - 12, 2.2); for (const d of drones) disc(mg, DR[d.i].c, X(d.b.getPosition().x), 11, 3);
  let a = 0; for (const v of [...vis, [WORLD + 3, 0]]) { if (v[0] > a) rect(mg, '#c9a58a55', X(a), 4, X(Math.min(v[0], WORLD + 3)) - X(a), h - 8); a = Math.max(a, v[1]); }
  run('map', X, h);
  if (her) { const x = X(her.x); poly(mg, '#5ce0c0', x - 6 * her.dir, 7, x + 7 * her.dir, 11, x - 6 * her.dir, 15); }
}

/* ---------- controls: tap a target, or hold to fly ---------- */
const wx = x => cam + x / s, wy = y => (H - band * s - y) / s;
function tap(x, y, c = cam) {                                    // c = where the camera was when the finger came down: a led aircraft moves it on during a tap
  const X = c + x / s, Y = wy(y), best = smAt(X, Y), hand = Math.max(1.4, 22 / s);
  if (ask('tap', X, Y, best)) return;
  let mine = drones.find(d => !d.dead && Math.hypot(d.b.getPosition().x - X, d.b.getPosition().y - Y) < hand); if (mine?.lead) { if (!mine.lead.dead && !mine.lead.gone) mine = mine.lead; else mine.lead = null; } if (mine && !best) { act = follow = mine; claim(mine); mine.lock = null; mine.way = []; mine.tx = mine.b.getPosition().x; mine.ty = mine.b.getPosition().y; return; }
  let L = best && {e: best}; if (!L) { const h = houses.find(h => X > h.x - .6 && X < h.x + 8.6 && Y < h.top * S + 2 && Y > -.5 && (h.left ?? 1) > .15); if (h) L = smRoom(h, X, Y) || {x: X, y: Math.max(.5, Y)}; }
  if (L && act?.scout && ask('strike', L)) { smMark(L); return; }                    // an aircraft with its own weapon for it
  const free = act && !act.scout && !act.dead && !act.lock ? act : null;
  if (L && !free && (smOn || auto && act?.scout)) { smSend(L); return; }   // smart.js picks the drone: «ذكي», or an aircraft in hand in automatic
  if (L) smMark(L);
  if (L) { if (free) { setLock(free, L); follow = free; act = null; } else { launch(sel, L); smStay(best); } }
  else if (act?.scout) { act.tx = cl(X, 6, WORLD - 2); smMark({x: act.tx, y: 0, go: 1}); }
  else if (free) { free.rest = 0; free.tx = X; free.ty = cl(Y, .7, CEIL); }
}
cv.addEventListener('pointerdown', e => { audio(); if (state !== 'play' || ptr.down) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {} Object.assign(ptr, {down: true, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, c: cam, t: performance.now(), moved: 0, mode: ''}); });
cv.addEventListener('pointermove', e => { if (!ptr.down || e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x; ptr.moved = Math.max(ptr.moved, Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0)); if (ptr.mode === 'pan') { cam = cl(cam - dx / s, LD.cam, WORLD + 3 - viewW); focusX = cam + viewW / 2; holdCam = 5; } ptr.x = e.clientX; ptr.y = e.clientY; });
const lift = e => { if (!ptr.down || e.pointerId !== ptr.id) return; ptr.down = false; if (state === 'play' && !ptr.mode && e.type === 'pointerup') tap(ptr.x0, ptr.y0, ptr.c); if (ptr.mode === 'fly' && act && !act.scout) { const p = act.b.getPosition(); act.tx = p.x; act.ty = Math.max(1, p.y); } };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
function hold() {
  if (!ptr.down || state !== 'play') return;
  if (!ptr.mode && (performance.now() - ptr.t > SM.hold || ptr.moved > SM.slip)) { if (!act) act = drones.find(d => d === follow && !d.dead) || null; ptr.mode = act ? 'fly' : 'pan'; if (act && !act.scout) { claim(act); act.lock = null; act.way = []; act.enter = null; follow = act; } }
  if (ptr.mode === 'fly' && act?.scout) { const dx = wx(ptr.x) - act.x; act.tx = cl(act.x + (Math.abs(dx) > 3 ? Math.sign(dx) * 15 : dx), 6, WORLD - 2); return; }
  if (ptr.mode === 'fly' && act) { act.tx = wx(ptr.x); act.ty = cl(wy(ptr.y), .45, CEIL); const p = act.b.getPosition(), dx = act.tx - p.x, dy = act.ty - p.y, n = Math.hypot(dx, dy); if (n > 2.5) { act.tx = p.x + dx / n * 14; act.ty = p.y + dy / n * 14; } }
}
function swap() { auto = !auto; const n = (act?.scout ? act : her || flyers()[0])?.label || 'الهيرون'; tip(auto ? `قيادة آلية: ${n} بيختار الدرون وبيبعتها` : `قيادة يدوية: ${n} بيكشف، وإنت بتبعت`, 3); store.set(pack()); hud(); }
$('bot').addEventListener('click', e => { audio(); const b = e.target.closest('button'); if (!b || state !== 'play') return; if (b.dataset.tab) { phone() ? phTray(b.dataset.tab) : tab(b.dataset.tab); return; } if (ask('click', b)) return; if (b.id === 'her') { scout(); return; } if (b.id === 'boom') { if (act?.scout) { swap(); return; } if (act && !act.scout) fire(act); else tip('نقّي درون بالأول', 1.5); return; } const i = +b.dataset.i; sel = i; smOn = false; if (launch(i) && level === 1) tip('ضلّك كابس عالشاشة لتسوقها، أو كبوس على هدف', 4); });
addEventListener('keydown', e => { if (e.repeat) { if (state === 'play' && e.code === 'Space') e.preventDefault(); return; }   // a key held down counts once: the falcon must not fire and then blow itself up
  const k = e.code; if (k === 'Tab' && state === 'play' && !phone()) { e.preventDefault(); const l = [...document.querySelectorAll('[data-tab]')].map(q => q.dataset.tab); tab(l[(l.indexOf(bar) + 1) % l.length]); return; } if (state === 'play' && ask('key', k)) return; if (/^(Arrow|Space)/.test(k) && state === 'play') e.preventDefault(); if (k === 'KeyP' || k === 'Escape') pause(); if (/^Digit[1-5]$/.test(k)) { audio(); if (launch(+k[5] - 1)) smOn = false; } if (k === 'Space' && state === 'play' && act && !act.scout) fire(act); if (k === 'KeyC' && state === 'play') swap(); key(k, 1); });
addEventListener('keyup', e => key(e.code, 0)); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; ptr.down = false; });
function key(k, v) { keys[k] = v; keys.x = (keys.ArrowRight || keys.KeyD || 0) - (keys.ArrowLeft || keys.KeyA || 0); keys.y = (keys.ArrowUp || keys.KeyW || 0) - (keys.ArrowDown || keys.KeyS || 0); }
mc.addEventListener('pointerdown', e => { audio(); const q = mc.getBoundingClientRect(); const x = (e.clientX - q.left - 8) / (q.width - 16) * (WORLD + 3); if (!ask('mapTap', x)) scout(x); });
$('pz').onclick = pause; $('snd').onclick = () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; $('wav').style.display = muted ? 'none' : ''; };
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });

/* ---------- main loop ---------- */
let last = 0, acc = 0, hudT = 0;
function frame(t) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (t - last) / 1000 || 0); last = t; tick(dt); draw();
}
function tick(dt) {
  if (plOpen) { plTick(dt); return; }                             // the base is being arranged: only its own camera moves
  if (phOpen) return;                                            // the shop: everything stands still, the camera and the tips too
  hold();
  if (state !== 'pause') { const k = slow > 0 ? .35 : 1; slow -= dt; acc += dt * k; while (acc >= 1 / 60) { acc -= 1 / 60; step(1 / 60); } }
  shake = Math.max(0, shake - dt * 2.2); holdCam -= dt; if (smFree()) holdCam = 0;
  let to;
  if (state === 'menu') to = 26 + Math.sin(now * .08) * 14; else if (follow && !follow.gone) { const p = follow.b.getPosition(); to = p.x + (follow.lock || follow.scout || ptr.mode === 'fly' ? cl(follow.b.getLinearVelocity().x, -9, 9) * .4 : 0) - viewW * (follow.scout ? phTall() ? .4 : .5 : .42); }
  else if (holdCam > 0) to = focusX - viewW / 2; else if (!ptr.down && (to = flyers().find(q => q.sel && !q.dead))) { act = follow = to; to = cam; } else { const f = ens.reduce((a, e) => seen(e) ? Math.min(a, e.x) : a, 999); to = f < 999 ? f - viewW * .55 : ldGlance() ?? cam; }
  if (ptr.mode !== 'pan' || !ptr.down) cam += (cl(to, ldEdge(), Math.max(-1, WORLD + 3 - viewW)) - cam) * Math.min(1, dt * (follow ? follow.cam || 5 : 2.4));
  if (tipT > 0 && (tipT -= dt) <= 0) $('tip').hidden = true; smTipOn(); if (bigT > 0 && (bigT -= dt) <= 0) $('big').style.opacity = 0;
  if (buzz) { const d = state === 'play' && (act || drones[0]); const v = d ? Math.hypot(d.b.getLinearVelocity().x, d.b.getLinearVelocity().y) * (DR[d.i]?.hz || 1) : 0; buzz.v.gain.setTargetAtTime(d ? .035 : 0, ac.currentTime, .06); buzz.o.frequency.setTargetAtTime(110 + v * 7, ac.currentTime, .05); buzz.o2.frequency.setTargetAtTime(163 + v * 9, ac.currentTime, .05); }
  if (state === 'play' && (hudT -= dt) < 0) { hudT = .08; hud(); }
}
addEventListener('resize', () => { if (!world) return; resize(); if (!$('dlg').hidden && !$('evo').hidden) evo(); });
function boot(d) {
  resize(); build(1); const sv = d?.level ? d : store.get();
  if (sv) { own = {...fresh(), ...sv.up}; score = sv.score || 0; maxL = sv.level || 1; diff = sv.diff ?? 1; stars = sv.stars || {}; auto = sv.auto ?? true; sel = sv.sel || 0; }
  run('load', sv || {});
  if (maxL > 1) $('play').textContent = 'كمّل: ' + stage(maxL).n;
  $('play').onclick = () => { audio(); start(maxL); }; $('all').onclick = stages; $('back').onclick = () => { if (her || ens.length || drones.length) { const q = sel; build(1); sel = q; } $('stg').hidden = true; $('menu').hidden = false; $('play').textContent = maxL > 1 ? 'كمّل: ' + stage(maxL).n : 'يلّا نلعب'; };
  $('grid').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { audio(); start(+b.dataset.l); } };
  $('new').onclick = () => { if (!sure) { sure = true; drawStages(); } else { audio(); reset(); } };
  document.querySelectorAll('.df').forEach(q => q.onclick = e => { const b = e.target.closest('button'); if (b) { diff = +b.dataset.d; diffs(); store.set(pack()); } });
  diffs(); requestAnimationFrame(frame);
}
self.__game = {get s() { return {state, level, ens, drones, houses, cells, base, charge, stat, cam, act, score, queue, her, herT, vis, sel, auto, follow}; }, set auto(v) { auto = v; }, set wing(v) { wing = v; }, guard, span, pace, role, flyers, coming, boost, get scale() { return {s, band, viewW}; }, spec, kit, suits, scout, spotters, spotted, hint, unhint, get hints() { return hints; }, set hints(v) { hints = v; }, tab, cards, blast, fire, HOOK, stage, get WORLD() { return WORLD; }, get bar() { return bar; }, pack, seen, spawn, look, hurt, kill, DR, DEF, ST, stages, set own(v) { own = v; }, get own() { return own; }, get maxL() { return maxL; }, get even() { return even; }, set even(v) { even = v; }, push, CROWD, FIRE, get guns() { return guns; }, get bombs() { return bombs; }, get pops() { return pops; }, get shots() { return shots; }, get now() { return now; }, MSL, damage, shoot, hud, set diff(v) { diff = v; }, set herT(v) { herT = v; }, start, launch, tick, draw, tap, setLock, get up() { return up; }, set up(v) { up = v; }, view(x) { cam = x - viewW / 2; focusX = x; holdCam = 9; }};
