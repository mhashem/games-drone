'use strict';
/* ---------- arranging the base: the player decides where the guns and the wall stand ----------
   PLACE (game.js) has one entry for each thing that can be moved. Where it stands is asked in one place only: bdAt(key), its height bdY(key).
   Who never moves anything has every thing at its home, and plays the game as it was.
     k, n, c     key, name, colour
     x, y        home: middle and height of the pivot (y may be a function). onBase: the home is on the bunker and takes no ground
     a, b        room it takes on the ground to the left and the right of x. box: [left, right] at home, if that is different
     gy          height of the pivot away from home (default y)
     lo, hi      functions: smallest and largest x, if the usual strip is not right for it
     on          is it there in this stage?       safe: 1 = never a target of its own (the wall has its own health)
     reach       answers [from, to] in metres of the field, or null
     foot(c)     what it stands on away from home, origin on the ground. icon(c): its picture, origin on the ground, about 3 m wide
   plOwn = what the player chose (saved). plMap = where things stand in this stage: the choice, or the closest free place when the stage is too short for it
   or something new needs the room. A thing in front of the wall can be shot at (plHp); behind it, it is safe and gets repaired. */
const PL = {edge: 7.2, far: 30, part: 4, clear: 25, bare: 14.5, foe: 2, room: 5.5,
  hp: 70, up: .06, fix: 25, price: 60, near: -7, reach: 11, lamp: 9, offer: 9, quiet: 45};
/* edge = where the bunker ends, far = metres that nothing goes beyond, part = 1/4 of the field at most, clear = metres that stay free at the enemy's side, bare = without a wall the
   base is safe up to here, foe = metres to the closest enemy, room = what the enemy at the wall needs in front of the first house: he must stand in the open to be hit
   hp, up = health of a gun and its growth a stage, fix = seconds from nothing to full behind the wall, price = gold for a whole repair,
   near, reach = metres from the gun within which a ground enemy shoots at it, lamp = metres seen around it, offer, quiet = the button at the start of a stage: seconds, and no enemy closer than this */
let plOwn = {}, plMap = {}, plHp = {}, plBroke = {}, plOut = [], plHit = {}, plOpen = false, plSel = null, plDrag = null, plPtr = null, plWas = null, plCam = null, plSaw = false, plNo = '';
const plOf = k => PLACE.find(p => p.k === k), plHas = () => PLACE.filter(p => p.on()), plAny = () => plHas().length > 0;
const plHome = k => plOf(k)?.x ?? DEF[k].x, bdAt = k => plMap[k] ?? plHome(k), plMoved = k => bdAt(k) !== plHome(k);
const bdY = k => { const p = plOf(k), y = p && plMoved(k) && p.gy !== undefined ? p.gy : p ? p.y : DEF[k].y; return typeof y === 'function' ? y() : y; };

/* ---------- what can be moved ---------- */
const plBags = (c, n) => { for (let r = 0; r < n.length; r++) for (let i = 0; i < n[r]; i++) bdBag(c, -n[r] * .475 + i * .95, r * .46); };
const plTurn = (k, c, y) => { c.save(); c.translate(0, y); gunShape(c, {k, a: .35, fl: 0, cd: -1}); c.restore(); };
const plAround = (k, r) => () => [bdAt(k) - r, bdAt(k) + r];
const plStand = c => { poly(c, '#4a3a55', -.62, 0, .62, 0, .4, .95, -.4, .95); poly(c, '#65516f', -.62, 0, -.3, 0, -.18, .95, -.4, .95); rect(c, '#ffd166', -.3, .3, .6, .12); };
const plTrail = c => { rnd(c, '#4a3a55', -.95, .34, 1.9, .34, .08); rect(c, '#8c6f96', -.95, .58, 1.9, .1); line(c, '#2a1f33', .1, .8, .4, 1.1, .06); for (const x of [-.55, .35]) { disc(c, '#241f24', x, .28, .28); disc(c, '#8b8474', x, .28, .12); } };
PLACE.push(
  {k: 'wall', n: 'السور', c: '#d6b37e', x: 19, y: 0, a: 1.5, b: 1.2, safe: 1, on: () => bdHas('wall') && bdNow.wall > 0, lo: () => plKeep().at(-1)[1] + 1.5, hi: () => 30 * (.6 + .4 * WORLD / 112) - 2 - PL.room, icon: c => bdWall(c, bdNow.wall || 1, 1)},
  {k: 'gun', n: 'رشاش أرضي', c: '#ffb347', x: DEF.gun.x, y: DEF.gun.y, a: 1.45, b: 1.45, box: [7.1, 10.9], on: () => !!guns.gun, reach: plAround('gun', DEF.gun.r), foot: c => plBags(c, [3, 2, 1]), icon: c => { plBags(c, [3, 2, 1]); plTurn('gun', c, 1.75); }},
  {k: 'gun2', n: 'رشاش البرج', c: '#8c7ae6', x: 12.4, y: () => 1.75 + (guns.gun2 ? bdNow.gun : 1) * .5, a: 1, b: 1, on: () => !!guns.gun2, reach: plAround('gun2', DEF.gun.r), icon: c => { c.scale(.8, .8); bdTower(c, bdNow.gun || 1); plTurn('gun', c, bdY('gun2')); }},
  {k: 'ciws', n: 'مضاد درونات', c: '#5ce0c0', x: DEF.ciws.x, y: DEF.ciws.y, gy: 1.35, onBase: 1, a: .8, b: .8, on: () => !!guns.ciws, reach: plAround('ciws', DEF.ciws.r), foot: plStand, icon: c => { plStand(c); plTurn('ciws', c, 1.35); }},
  {k: 'sam', n: 'دفاع جوي', c: '#ff8f6b', x: DEF.sam.x, y: DEF.sam.y, gy: 1.02, onBase: 1, a: 1, b: 1.2, on: () => !!guns.sam, reach: plAround('sam', DEF.sam.r), foot: plTrail, icon: c => { plTrail(c); plTurn('sam', c, 1.02); }},
  ...guTYPES.map(t => ({k: t.k, n: t.n, c: t.c, x: t.x, y: 0, onBase: 1, a: 1.35, b: 1, on: () => guList.some(q => q.t === t), reach: () => [guMin(t), guMax(t)], icon: c => guDraw(c, t, Math.min(t.rest, .95), 0)})));
const plKeep = () => [[13.4, level < 21 ? 16.5 : 17.4, 'الورشة']];   // ground of the workshop and the shells, also before they are built

/* ---------- where may it stand? ---------- */
const plEdge = () => Math.min(PL.far, WORLD / PL.part, WORLD - PL.clear);   // the right side of a thing stays on this side of it
const plBox = (k, x) => { const p = plOf(k); return x === p.x ? p.onBase ? null : p.box || [x - p.a, x + p.b] : [x - p.a, x + p.b]; };
const plLo = p => Math.max(PL.edge + p.a, p.lo ? p.lo() : 0), plHi = p => Math.min(plEdge() - p.b, p.hi ? p.hi() : 99);
const plFoe = () => ens.reduce((a, e) => e.air || e.dead ? a : Math.min(a, e.x), 999);
function plWhy(k, x, map = plMap, foes = true) {                 // '' = it fits. Otherwise the reason, in words for the player
  const p = plOf(k), q = plBox(k, x); if (!q) return '';
  if (x !== p.x) { if (x < plLo(p) - .001) return p.lo && x > PL.edge + p.a ? 'السور بيضلّ قدّام الورشة' : 'هون القاعدة، ما في محل'; if (x > plHi(p) + .001) return 'كتير قريب من العدو'; }
  const hit = r => q[0] < r[1] - .01 && r[0] < q[1] - .01;
  if (x !== p.x) for (const r of plKeep()) if (hit(r)) return 'هون محل ' + r[2];
  for (const o of plHas()) if (o.k !== k && o.k in map) { const r = plBox(o.k, map[o.k]); if (r && hit(r)) return 'ما في محل، حدّو ' + o.n; }
  return foes && q[1] > plFoe() - PL.foe ? 'العدو صار هون' : '';
}
function plSpots(k, map = plMap, foes = true) {                  // every place that fits, from the base outwards: each half metre, and its home
  const p = plOf(k), l = [p.x]; for (let x = Math.ceil(plLo(p) * 2) / 2; x <= plHi(p) + .001; x += .5) if (x !== p.x) l.push(x);
  return l.filter(x => !plWhy(k, x, map, foes)).sort((a, b) => a - b);
}
const plLine = () => bdUp() ? BD.x : PL.bare;                      // up to here the base is safe
function plFit(fresh = false) {                                  // where everything stands. In the middle of a stage nothing that stands is moved for something new, as long as there is room
  const was = fresh ? {} : plMap, all = plHas(); let first = [];
  for (let n = 0; n <= all.length; n++) {
    const map = {}, want = p => was[p.k] ?? plOwn[p.k] ?? p.x, rank = p => first.includes(p.k) ? 0 : p.k in was ? 1 : p.k in plOwn ? 2 : 3; let stuck = null;
    for (const p of [...all].sort((a, b) => rank(a) - rank(b))) {
      const x = first.includes(p.k) ? plOwn[p.k] ?? p.x : want(p); if (!plWhy(p.k, x, map, false)) { map[p.k] = x; continue; }
      const front = v => (p.safe || v <= Math.max(PL.bare, map.wall ?? 0) || p.k in plOwn ? 0 : 99) + Math.abs(v - x), l = plSpots(p.k, map, false).filter(v => !(p.onBase && v === p.x)).sort((a, b) => front(a) - front(b));
      if (l.length) map[p.k] = l[0]; else if (p.onBase) map[p.k] = p.x; else { stuck = p.k; break; }
    }
    if (!stuck) { plMap = map; return; } first = [stuck, ...first.filter(k => k !== stuck)];   // no room at all: it goes first, the others make way
  }
  plMap = {}; for (const p of all) plMap[p.k] = p.x;
}
plug('build', () => { plShut(true); plHp = {}; plBroke = {}; plHit = {}; plOut = []; plSaw = false; plFit(true); });
plug('save', () => ({pl: {...plOwn}}));
plug('load', sv => {
  plOwn = {}; const q = sv.pl && typeof sv.pl === 'object' ? sv.pl : {};
  for (const p of PLACE) { const x = q[p.k]; if (typeof x === 'number' && x >= PL.edge && x <= PL.far && x !== p.x) plOwn[p.k] = Math.round(x * 2) / 2; }
  plFit(true);
});

/* ---------- in front of the wall a gun can be hit ---------- */
const plOff = k => !!plBroke[k], plLeft = k => plHp[k] ?? 1, plMax = () => PL.hp * (1 + (level - 1) * PL.up);   // plLeft: share of its health
const plBare = p => !p.safe && plMoved(p.k) && !!plBox(p.k, bdAt(p.k)) && bdAt(p.k) > plLine();   // stands where the enemy can hit it
const plCost = k => plLeft(k) >= 1 ? 0 : Math.max(10, Math.ceil(PL.price * (1 - plLeft(k)) / 10) * 10);
function plHurt(k, n) {
  if (plOff(k)) return; plHp[k] = Math.max(0, plLeft(k) - n / plMax()); plHit[k] = .15; const x = bdAt(k), y = bdY(k) || .9; for (let i = 0; i < 3; i++) P('spark', x + .5, y + rr(-.5, .3), rr(1, 6), rr(1, 6), .35, .06);
  if (plHp[k] > 0) return;
  plBroke[k] = true; for (let i = 0; i < 7; i++) P(i % 2 ? 'smoke' : 'fire', x + rr(-.6, .6), y, rr(-2, 2), rr(1, 4), rr(.5, 1), .5); sfx.boom(1.6); if (guArmed >= 0 && guList[guArmed].t.k === k) guArmed = -1;
  tip('تعطّل ' + plOf(k).n + '! ' + (phone() ? 'كبوس على الذهب فوق لتصلّحو أو ترجّعو' : 'صلّحو أو رجّعو من «ترتيب القاعدة»'), 4);
}
HOOK.foe.unshift((e, dt) => {                                    // a ground enemy that comes by shoots at it now and then, on top of what it does anyway; it never stops for it, so nobody gets stuck
  if (!plOut.length || e.air || e.arty || /hide|climb|fall/.test(e.st)) return false; let t = null, bd = 99;
  for (const k of plOut) { const d = e.x - bdAt(k); if (d > PL.near && d < PL.reach && Math.abs(d) < bd && !plOff(k)) { t = k; bd = Math.abs(d); } } if (!t) return false;
  e.plCd = (e.plCd ?? rr(.2, 1.2)) - dt; if (e.plCd > 0) return false; const big = e.siege || /tank|boss/.test(e.kind); e.plCd = big ? 2 : rr(1, 1.8); e.cd = Math.max(e.cd, .4);
  const f = Math.sign(e.x - bdAt(t)) || 1, mx = e.x - f * (e.veh ? e.w * .4 : .8), my = e.y + (e.veh ? e.h * .7 : 1.3), x = bdAt(t), y = bdY(t) || .9, n = Math.hypot(x - mx, y - my) || 1;
  P('flash', mx, my, 0, 0, .06, big ? 1.2 : .5); shots.push({x: mx, y: my, vx: (x - mx) / n * 52, vy: (y - my) / n * 52, sp: 52, d: null, t: Math.max(.02, n / 52)}); sfx.gun(); plHurt(t, foePain(e)); return false;
});
plug('step', dt => {
  plOut = []; for (const p of plHas()) {
    const k = p.k, bare = plBare(p); if (bare) plOut.push(k); if (plHit[k] > 0) plHit[k] -= dt; if (plLeft(k) >= 1) continue;
    if (!bare) { plHp[k] = Math.min(1, plLeft(k) + dt / PL.fix); if (plHp[k] >= 1) { delete plHp[k]; if (plBroke[k]) { delete plBroke[k]; pop(bdAt(k), bdY(k) + 2, 'رجع ' + p.n, '#5ce0c0', 1); } continue; } }
    if (plOff(k) && R() < .1) P('smoke', bdAt(k) + rr(-.4, .4), (bdY(k) || .9) + .3, 0, 1, 1.1, .4);
  }
});
plug('sights', v => { for (const k of plOut) if (!plOff(k)) v.push([bdAt(k) - 2, bdAt(k) + PL.lamp]); });   // like the wall: who attacks it can be seen
function plPay(k) {                                              // repair for gold, on the spot
  const n = plCost(k); if (!plOpen || !n) return false; if (bdNow.m < n) { plTell(`ناقصك ${n - bdNow.m} ذهب`, true); return false; }
  bdNow.m -= n; delete plHp[k]; delete plBroke[k]; tone(980, 1480, .1, .22, 'triangle'); saveNow(); plShow(); plTell('تصلّح ' + plOf(k).n); return true;
}

/* ---------- drawing in the game ---------- */
plug('drawBase', () => { if (state !== 'menu') for (const p of plHas()) if (p.foot && plMoved(p.k)) { g.save(); g.translate(bdAt(p.k), 0); disc(g, '#00000030', 0, 0, p.a + .1, .1); p.foot(g); g.restore(); } });
plug('drawFront', () => {
  if (state === 'menu') return;
  for (const p of plHas()) { const f = plLeft(p.k); if (f >= 1) continue; const x = bdAt(p.k), y = (bdY(p.k) || 1.1) + 1.5; rnd(g, '#1a0d20c0', x - 1.05, y - .04, 2.1, .28, .1); rect(g, plOff(p.k) ? '#ff4d3d' : '#5ce0c0', x - 1, y, 2 * f, .2);
    if (plOff(p.k)) { disc(g, '#ff4d3d', x, y + .75, .42); line(g, '#fff6e6', .13, x - .17, y + .58, x + .17, y + .92); line(g, '#fff6e6', .13, x + .17, y + .58, x - .17, y + .92); } }
});
plug('map', (X, h) => { for (const p of plHas()) if (p.k !== 'wall' && plMoved(p.k)) rect(mg, plOff(p.k) ? '#ff4d3d' : p.c, X(bdAt(p.k)) - 1.5, h - 14, 3, 5); });

/* ---------- the page ---------- */
const PL_ICON = '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>', PL_ROW = `<button class="plrow" data-pl="1">${PL_ICON}<span class="t"><b>ترتيب القاعدة</b><span class="g">نقّي وين بتحطّ المدافع والسور</span></span></button>`;
plug('cards', k => k === 'base' && level >= BDI.wall.lv && plAny() ? `<button class="plcard" data-pl="1">${PL_ICON}<span>ترتيب<br>القاعدة</span></button>` : '');
plug('click', b => { if (!b.dataset.pl) return false; plEnter(); return true; });
plug('key', k => k === 'KeyB' ? (plEnter(), true) : false);
$('plG').onclick = () => plEnter(); $('phO').addEventListener('click', e => { if (e.target.closest('[data-pl]')) { phShut(); plEnter(); } });
plug('hud', () => { const off = Object.keys(plBroke).length > 0, on = state === 'play' && plAny() && (off || !plSaw && spawnT < PL.offer && plFoe() > PL.quiet), b = $('plG'); if (b.hidden === on) b.hidden = !on; b.classList.toggle('hot', off); });

const plSay = $('plSay'); let plTold = 0;
function plTell(t, bad = false) { plSay.textContent = t; plSay.className = bad ? 'bad' : ''; plTold = t ? 2.6 : 0; if (bad) tone(220, 160, .12, .14, 'square'); }
function plEnter() {                                             // the game stands still until «تمام», like the shop of a phone
  if (state !== 'play' || plOpen || !plAny()) return false; audio(); saveNow(); if (phOn) phShow(false); ptr.down = false; for (const k in keys) keys[k] = 0; if (buzz) buzz.v.gain.setTargetAtTime(0, ac.currentTime, .06);
  bdFx = {}; pops = []; parts = parts.filter(p => p.k !== 'dust' && p.k !== 'spark');   // straight from the shop: what was just bought stands there whole, not half risen in frozen dust
  state = 'pause'; plOpen = true; plSaw = true; plDrag = plPtr = null; plWas = {own: {...plOwn}, map: {...plMap}, cam}; $('hud').classList.add('placing'); $('plO').hidden = false;
  plSel = plHas().find(p => plOff(p.k))?.k || (plHas().some(p => p.k === plSel) ? plSel : (plHas().find(p => p.k === 'wall' || p.k === 'gun') || plHas()[0]).k); plTold = 0; plChips(); plView(); plLookAt(plSel, true); $('plDone').focus({preventScroll: true}); return true;
}
function plShut(quiet = false) {                                 // true if it was open
  if (!plOpen) return false; plDrop(true); plOpen = false; $('plO').hidden = true; $('hud').classList.remove('placing'); resize(); cam = plWas.cam; if (quiet) return true;
  if (state === 'pause') state = 'play'; plFit(); saveNow(); hud(); return true;
}
function plView() {                                              // the strip fills the screen: 24 to 36 px a metre, the ground right above the lower panel
  const top = $('plTop').getBoundingClientRect().height, low = $('plLow').getBoundingClientRect().height;
  s = Math.max(16, Math.min(cl(W / 35, 24, 36), (H - top - low) / 6.6)); band = (low + (H > 480 ? 46 : 33)) / s; viewW = W / s; cam = plClamp(cam); makeSky();
}
const plEnd = () => plEdge() + 3.5, plClamp = c => viewW > plEnd() + 4.5 ? (plEnd() - 4.5 - viewW) / 2 : cl(c, -4.5, plEnd() - viewW);
function plLookAt(k, now) { const x = bdAt(k), m = Math.min(4, viewW * .25); const c = plClamp(now ? x - viewW * .5 : cl(cam, x + m - viewW, x - m)); if (now) cam = c; plCam = c; }
function plTick(dt) {
  if (plTold > 0 && (plTold -= dt) <= 0) { plSay.className = ''; plInfo(); }
  if (plDrag?.moved) {                                           // at the edge of the screen the strip moves along
    const px = plDrag.px, m = Math.min(46, W * .12), v = px > W - m ? 1 : px < m ? -1 : 0; if (v) { cam = plClamp(cam + v * 9 * dt); plMove(); } plCam = null;
  } else if (plCam !== null) { cam += (plCam - cam) * Math.min(1, dt * 9); if (Math.abs(plCam - cam) < .01) plCam = null; }
}

/* ---------- choosing and moving ---------- */
function plChips() {
  $('plL').innerHTML = plHas().map(p => `<button data-k="${p.k}" style="--c:${p.c}"><canvas width="112" height="80"></canvas><span>${p.n}</span><i></i></button>`).join('');
  $('plL').querySelectorAll('button').forEach(b => { const c = b.querySelector('canvas').getContext('2d'); c.setTransform(21, 0, 0, -21, 50, 74); plOf(b.dataset.k).icon(c); }); plShow();
}
const plSame = () => PLACE.every(p => plOwn[p.k] === plWas.own[p.k]);   // nothing changed since the page opened
function plShow() {                                              // buttons and texts follow what is there
  $('plL').querySelectorAll('button').forEach(b => { const k = b.dataset.k, on = k === plSel; b.setAttribute('aria-pressed', on); b.classList.toggle('off', plOff(k)); b.lastElementChild.style.width = plLeft(k) < 1 ? plLeft(k) * 100 + '%' : 0; if (on && b.scrollIntoView) b.scrollIntoView({block: 'nearest', inline: 'nearest'}); });
  const same = plSame(), u = $('plUndo'); u.disabled = same && !Object.keys(plOwn).length; u.textContent = same && !u.disabled ? 'الترتيب الأصلي' : 'رجّع متل ما كان';
  const n = plCost(plSel); $('plFix').hidden = !n; $('plFix').innerHTML = `صلّح ${bdCoinSvg}<bdi>${n}</bdi>`; $('plFix').classList.toggle('poor', bdNow.m < n); plInfo();
}
function plInfo() {
  if (plTold > 0) return; plSay.className = ''; const p = plOf(plSel), x = bdAt(plSel), at = plBox(plSel, x) ? `${Math.max(0, Math.round((x - 7) * 2) / 2)} م` : 'عالقاعدة';
  plSay.innerHTML = `<b>${p.n}</b> ${at} · ${p.safe ? 'العدو بيوقف قدّامو' : plOff(p.k) ? plBare(p) ? 'معطّل، رجّعو ليتصلّح' : 'عم يتصلّح' : plBare(p) ? 'مكشوف للعدو' : 'محمي'}`;
}
function plPick(k, look = true) { plSel = k; plTold = 0; plShow(); if (look) plLookAt(k); }
function plSnap(k, x) { const p = plOf(k); return Math.abs(x - p.x) < .5 || p.onBase && x < PL.edge + p.a * .5 ? p.x : Math.round(x * 2) / 2; }
function plSet(k, x) {                                           // it stays there: kept and saved
  if (x === plHome(k)) delete plOwn[k]; else plOwn[k] = x; plMap[k] = x; plNo = ''; saveNow(); hiss(.1, 900, .35, 'bandpass', 400); plShow();
}
function plPut(k, x) { const no = x === bdAt(k) ? '' : plWhy(k, x); if (no) { plTell(no, true); return false; } plTold = 0; plSet(k, x); return true; }
function plStep(d) {                                             // the next place that fits in that direction, also past something in the way
  const l = plSpots(plSel), x = bdAt(plSel), to = d > 0 ? l.find(v => v > x + .01) : l.filter(v => v < x - .01).at(-1);
  if (to === undefined) { plTell(d > 0 ? plWhy(plSel, Math.floor(x * 2) / 2 + .5) || 'هيدا آخر محل' : 'أقرب من هيك ما في', true); return false; } plPut(plSel, to); plLookAt(plSel); return true;
}
function plNext(d) { const l = plHas().map(p => p.k); plPick(l[(l.indexOf(plSel) + d + l.length) % l.length]); }
function plBack() {                                              // first what was changed since the page opened; if there is nothing, everything goes home
  if (!plSame()) { plOwn = {...plWas.own}; plMap = {...plWas.map}; plTold = 0; }
  else { let kept = 0; const own = {}; for (const p of plHas()) if (p.k in plOwn && !p.onBase && (p.box ? p.box[1] : p.x + p.b) > Math.max(plFoe() - PL.foe, 0) && plFoe() < 99) { own[p.k] = plOwn[p.k]; kept++; } plOwn = own; plFit(true); plTell(kept ? 'العدو قريب: في شي ضلّ محلو' : ''); }
  saveNow(); plShow(); plLookAt(plSel);
}
/* what the finger meant: the thing closest to it, within 18 px of its drawing */
function plAt(x, y) {
  const X = cam + x / s, Y = (H - band * s - y) / s, m = 18 / s; let best = null, bd = 1e9;
  for (const p of plHas()) { const c = bdAt(p.k), h = bdY(p.k), y0 = h > 2.9 && !plBox(p.k, c) ? h - .5 : 0, y1 = (h || (p.safe ? 2 : 1.2)) + 1.1, dx = Math.max(0, c - p.a - X, X - c - p.b), dy = Math.max(0, y0 - Y, Y - y1); if (dx > m || dy > m) continue; const d = Math.hypot(dx, dy) * 9 + Math.abs(X - c) + (p.k === plSel ? -.4 : 0); if (d < bd) { bd = d; best = p.k; } }
  return best;
}
function plMove() { const d = plDrag, x = plSnap(d.k, cam + d.px / s - d.off); plMap[d.k] = d.from; plNo = x === d.from ? '' : plWhy(d.k, x); plMap[d.k] = x; plTold = 0; if (plNo) { plSay.textContent = plNo; plSay.className = 'bad'; } else { plSay.className = ''; plInfo(); } }
function plDrop(cancel) {                                        // the finger went up: it stays, or it goes back to where it was
  const d = plDrag, p = plPtr; plDrag = plPtr = null; if (!d) return p; const x = plMap[d.k], no = plNo; plMap[d.k] = d.from; plNo = '';
  if (!d.moved) return null; if (cancel || x === d.from) { plTold = 0; plSay.className = ''; plInfo(); } else if (no) plTell(no, true); else plSet(d.k, x); return null;
}
cv.addEventListener('pointerdown', e => {
  if (!plOpen || plPtr) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
  const k = plAt(e.clientX, e.clientY); plPtr = {id: e.pointerId, x: e.clientX, y: e.clientY, cam, moved: false}; plCam = null;
  if (k) { if (k !== plSel) plPick(k, false); plDrag = {k, from: bdAt(k), off: cam + e.clientX / s - bdAt(k), px: e.clientX, moved: false}; }
});
cv.addEventListener('pointermove', e => {
  if (!plOpen || !plPtr || e.pointerId !== plPtr.id) return; if (!plPtr.moved && Math.hypot(e.clientX - plPtr.x, e.clientY - plPtr.y) < 8) return; plPtr.moved = true;
  if (plDrag) { plDrag.moved = true; plDrag.px = cl(e.clientX, 0, W); plMove(); } else cam = plClamp(plPtr.cam - (e.clientX - plPtr.x) / s);
});
const plLift = e => {
  if (!plOpen || !plPtr || e.pointerId !== plPtr.id) return; const out = e.type !== 'pointerup' || e.clientX < 0 || e.clientY < 0 || e.clientX > W || e.clientY > H, tapped = !plPtr.moved && !plDrag;
  plDrop(out); if (tapped && !out) { const x = plSnap(plSel, cam + e.clientX / s); plPut(plSel, x); }   // a tap on the ground: the thing in hand goes there
};
cv.addEventListener('pointerup', plLift); cv.addEventListener('pointercancel', plLift); addEventListener('blur', () => { if (plOpen) plDrop(true); });
addEventListener('resize', () => { if (!plOpen) return; plDrop(true); plView(); plLookAt(plSel, true); });
document.addEventListener('keydown', e => {                       // before the keys of the game
  if (!plOpen) return; e.stopPropagation(); const k = e.code, f = {ArrowLeft: () => plStep(-1), ArrowRight: () => plStep(1), ArrowUp: () => plNext(-1), ArrowDown: () => plNext(1), Escape: () => plShut(), KeyP: () => plShut(), KeyB: () => plShut()}[k]; if (f) { e.preventDefault(); if (!plDrag && (!e.repeat || /Left|Right/.test(k))) f(); }
}, true);
$('plDone').onclick = () => plShut(); $('plUndo').onclick = plBack; $('plFix').onclick = () => plPay(plSel); $('plLeft').onclick = () => plStep(-1); $('plRight').onclick = () => plStep(1);
$('plL').addEventListener('click', e => { const b = e.target.closest('button'); if (b) plPick(b.dataset.k); });

/* ---------- drawing the page: over the finished picture of the game. The strip is lit, the rest dark, except the things themselves ---------- */
function plPaint(gy) {
  const lo = PL.edge, hi = plEdge(), X = x => (x - cam) * s, Y = y => gy - y * s, sel = plOf(plSel), x = bdAt(plSel), wall = plHas().some(p => p.k === 'wall') ? bdAt('wall') : null, line0 = wall !== null && bdHp > 0 ? wall : PL.bare, foe = plFoe() - PL.foe, F = (n, w = 700) => `${w} ${n}px Tajawal,sans-serif`;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.rect(X(lo), 0, X(hi) - X(lo), gy + 14);
  g.fillStyle = '#160a1cc4'; g.fill('evenodd'); g.restore();
  g.save(); g.setTransform(s * dpr, 0, 0, -s * dpr, -cam * s * dpr, gy * dpr); for (const p of plHas()) if (bdAt(p.k) < lo) { g.save(); const q = guns[p.k]; g.translate(bdAt(p.k), q ? bdY(p.k) : 0); q ? gunShape(g, q) : (p.lit || p.icon)(g); g.restore(); } g.restore();
  const strip = (a, b, c) => { a = Math.max(a, lo); b = Math.min(b, hi); if (b <= a) return; const gd = g.createLinearGradient(0, Y(5), 0, gy); gd.addColorStop(0, c + '00'); gd.addColorStop(1, c + '3d'); rect(g, gd, X(a), Y(5), X(b) - X(a), 5 * s); rect(g, c, X(a), gy + 2, X(b) - X(a), 7); };
  strip(lo, line0, '#5ce0c0'); strip(line0, hi, '#ffb347'); if (foe < hi) strip(Math.max(lo, foe), hi, '#ff4d3d');
  g.setLineDash([6, 6]); for (const v of [lo, hi]) line(g, '#fff6e6a0', 1.5, X(v), Y(6), X(v), gy + 9); g.setLineDash([]);
  g.textAlign = 'center'; g.direction = 'rtl'; const word = (t, a, b, c, y) => { a = Math.max(X(Math.max(a, lo)), 4); b = Math.min(X(Math.min(b, hi)), W - 4); g.font = F(13, 800); if (b - a > g.measureText(t).width + 8) { g.fillStyle = c; g.fillText(t, (a + b) / 2, y); return true; } return false; };
  if (!word('محمي', lo, line0, '#8ff0d8', gy + 23)) word('محمي', lo - 9, line0, '#8ff0d8', gy + 23); word('مكشوف، بيوصل أبعد', line0, hi, '#ffcf8a', gy + 23) || word('مكشوف', line0, hi, '#ffcf8a', gy + 23);
  for (const [a, b, n] of plKeep()) if (level >= 5 && !(bdHas('shop') && bdNow.shop)) { g.setLineDash([4, 5]); g.strokeStyle = '#fff6e670'; g.lineWidth = 1.5; g.strokeRect(X(a) + 2, Y(1.5), X(b) - X(a) - 4, 1.5 * s - 1); g.setLineDash([]); g.font = F(11); g.fillStyle = '#fff6e6b0'; g.fillText('محل ' + n, X((a + b) / 2), Y(.6)); }
  // how far the thing in hand reaches: its circle, or the stretch of a big gun
  const r = sel.reach?.(), k = plNo ? '#ff4d3d' : sel.c;
  if (r && r[0] < x) { g.save(); g.beginPath(); g.rect(0, 0, W, gy); g.clip(); g.beginPath(); g.arc(X(x), Y(bdY(plSel)), (r[1] - x) * s, 0, 6.29); g.fillStyle = k + '12'; g.fill(); g.setLineDash([9, 7]); g.strokeStyle = k; g.lineWidth = 2; g.stroke(); g.setLineDash([]); g.restore(); }
  else if (r && X(r[0]) < W) { rect(g, k + '55', X(r[0]), gy - 5, W, 5); line(g, k, 2, X(r[0]), gy - 34, X(r[0]), gy); }
  for (const p of plHas()) {                                     // a frame round each: strong round the one in hand, red where it does not fit
    const c = bdAt(p.k), on = p.k === plSel, h = bdY(p.k), roof = h > 2.9 && c < lo, y0 = roof ? h - .5 : 0, y1 = (h || (p.safe ? [0, 1.8, 2.5, 3.1][bdNow.wall] : 1.1)) + (roof ? 1.15 : .95), q = c < lo ? [c - 1.05, c + 1.2] : plBox(p.k, c); if (!on && plDrag?.moved) continue;
    g.beginPath(); g.roundRect(X(q[0]), Y(y1), (q[1] - q[0]) * s, (y1 - y0) * s, 9); if (on) { g.fillStyle = (plNo ? '#ff4d3d' : '#ffd166') + (plNo ? '66' : '24'); g.fill(); } g.strokeStyle = on ? plNo ? '#ff4d3d' : '#ffd166' : '#fff6e64d'; g.lineWidth = on ? 3 : 1.5; g.stroke();
    if (on) { const cx = X((q[0] + q[1]) / 2), cy = Y(y1) - 15; disc(g, plNo ? '#ff4d3d' : '#ffd166', cx, cy, 11); if (plNo) { line(g, '#fff6e6', 2.6, cx - 4, cy - 4, cx + 4, cy + 4); line(g, '#fff6e6', 2.6, cx + 4, cy - 4, cx - 4, cy + 4); } else { line(g, '#2a1633', 2.2, cx - 6, cy, cx + 6, cy); line(g, '#2a1633', 2.2, cx - 3, cy - 3, cx - 6, cy, cx - 3, cy + 3); line(g, '#2a1633', 2.2, cx + 3, cy - 3, cx + 6, cy, cx + 3, cy + 3); } }
  }
  plField(r, line0);
}
function plField(r, line0) {                                     // the whole field in small: the base, the strip, the houses, the reach of the thing in hand
  const c = $('plM'), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); if (c.width !== (w * 2 | 0)) { c.width = w * 2; c.height = h * 2; } x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, w, h);
  const X = v => 8 + cl(v, 0, WORLD + 3) / (WORLD + 3) * (w - 16), y = h - 10; rect(x, '#ffffff40', 8, y, w - 16, 2); if (r) { x.globalAlpha = .3; rect(x, plNo ? '#ff4d3d' : plOf(plSel).c, X(r[0]), 5, X(r[1]) - X(r[0]), y - 5); x.globalAlpha = 1; rect(x, plNo ? '#ff4d3d' : plOf(plSel).c, X(r[0]), y, X(r[1]) - X(r[0]), 3); }
  for (const q of houses) poly(x, '#d9a688', X(q.x), y, X(q.x), y - 6, X(q.x + 4), y - 11, X(q.x + 8), y - 6, X(q.x + 8), y);
  rect(x, '#5ce0c0', X(PL.edge), y + 4, X(Math.min(line0, plEdge())) - X(PL.edge), 3); if (line0 < plEdge()) rect(x, '#ffb347', X(line0), y + 4, X(plEdge()) - X(line0), 3); rect(x, '#5ce0c0', X(0), y - 9, 8, 9);
  for (const p of plHas()) if (p.k !== plSel) rect(x, p.c, X(bdAt(p.k)) - 1, y - 8, 2.5, 8); const a = X(bdAt(plSel)); poly(x, plNo ? '#ff4d3d' : '#ffd166', a, y - 2, a - 5, y - 12, a + 5, y - 12);
  poly(x, '#ff6b35', w - 10, y - 5, w - 4, y - 10, w - 4, y);
}

Object.assign(self.__game, {PL, PLACE, bdAt, bdY, plHas, plWhy, plSpots, plFit, plEdge, plLo, plHi, plOf, plBox, plKeep, plLine, plLeft, plOff, plMax, plCost, plPay, plHurt, plBare, plEnter, plShut, plPut, plStep, plBack, plPick, plAt, foePain});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({get plOpen() { return plOpen; }, get plSel() { return plSel; }, get plNo() { return plNo; }, get plOwn() { return plOwn; }, set plOwn(v) { plOwn = v; }, get plMap() { return plMap; }, get plOut() { return plOut; }, get plDrag() { return plDrag; }}));
