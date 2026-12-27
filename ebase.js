'use strict';
/* ---------- the enemy has a base too: whoever brings down the other's base first wins ----------
   From stage EB.from on a base stands at the far end of the field. Each part is an entry of `ens` with eb = 1: a target like a vehicle that never moves, so every
   weapon, tap and order works on it as on anything else. ebParts keeps them all, also the fallen ones, for the drawing.
   While squads are still to come the base holds off a share of the damage (ebHold); it weakens with every enemy that falls. When all of them are out and dead the last
   stand begins (ebLast): no armour, the base is in sight, and a trickle of defenders who pay nothing. All parts down = the stage is won at once (ebFall, then EB.show seconds).
   Who falls first loses. In one and the same tick the enemy shoots first, so then the stage is lost; from ebFall on our base cannot fall any more. */
const EB = {from: 2, w: 17, u: 210, gr: .1, hold: [.05, .5], cover: .1, show: 2.1, small: 9, slow: 15, calm: 40, more: 10, most: 40, focus: 6, gunAt: 3, reach: [17, 23]};
/* w = metres it takes at the end of the field, u = health of one share on easy to hard (times DIFF.hp), gr = more of it for each stage, hold = share of the damage that gets through
   while the squads come: at the start, and with the last enemy alive. cover = what the command post is spared for each other part that stands, show = seconds from the fall to the dialog,
   small, slow = seconds between two defenders in the last stand, with the barracks and without, calm = seconds that the player may leave the base alone before more of them come,
   more = seconds for one more each time, most = never more on the field, focus = seconds that a tap on a part comes before everything else, gunAt = first stage with a gun */
Object.assign(EN, Object.fromEntries(Object.entries({
  ebgate: {hp: 1, pts: 40, w: 2.6, h: 3.4}, ebgun: {hp: .8, pts: 60, w: 2.4, h: 4.6, rate: [.5, .9]}, ebcamp: {hp: 1, pts: 50, w: 4.6, h: 3.1},
  ebdepot: {hp: .7, pts: 50, w: 2.6, h: 2.6}, ebhq: {hp: 1.8, pts: 120, w: 5.4, h: 4.6}}).map(([k, q]) => [k, {sp: 0, rate: [9, 9], veh: 1, eb: 1, fit: [1, 4, 3], ...q}])));
const ebNAME = {ebgate: 'البوّابة', ebgun: 'رشاش القاعدة', ebcamp: 'الثكنة', ebdepot: 'مستودع الذخيرة', ebhq: 'القيادة'};
const ebSAY = {ebgate: 'وقعت البوّابة!', ebgun: 'سكت رشاشهم!', ebcamp: 'قلّ عددهم!', ebdepot: 'طار مستودعهم!', ebhq: 'وقعت القيادة!'};
for (const k in ebNAME) { NAME[k] = ebNAME[k]; RANK[k] = -60; }   // after every soldier, also when its gun shoots at one of our aircraft
foAIM.ebgun = .3; foDMG.ebgun = 2;
const ebTier = (L = level) => L < 6 ? 1 : L < 13 ? 2 : L < 21 ? 3 : L < 31 ? 4 : 5;   // camp, wooden outpost, concrete, fortress, citadel
/* what stands where: metres from the end of the field to its middle, then width and height for each look */
function ebPlan(L) {
  const t = ebTier(L), l = [];
  if (t > 1) l.push(['ebgate', -15.2, [0, 0, 2.6, 2.8, 3, 3.2][t], [0, 0, 3.4, 3.7, 4.6, 5.2][t]]);
  if (L >= EB.gunAt) l.push(['ebgun', t > 1 ? -12.1 : -14.6, t > 1 ? 2.4 : 3, [0, 1.7, 5.4, 5.2, 6, 6.6][t]]);
  l.push(['ebcamp', t > 1 ? -8.4 : -9.4, 4.4, [0, 2.7, 3, 3.3, 4.2, 5][t]]);
  if (L > 10) l.push(['ebdepot', -4.75, 2.4, [0, 0, 2.3, 2.5, 3, 3.5][t]]);
  l.push(['ebhq', t > 1 ? -.9 : -3.2, 4.8, [0, 3.4, 4.6, 5.6, 6.9, 8.2][t]]); return l;
}
let ebT = 1, ebParts = [], ebLast = false, ebEnd = 0, ebAll = 0, ebN = 0, ebWait = 0, ebQuiet = 0, ebSum = 0, ebGoN = 0, ebBooms = [], ebGo = [], ebKeep = 0, ebTold = false;
const ebLive = () => ebParts.filter(e => !e.dead && ens.includes(e)), ebOn = () => ebEnd > 0 || ebLive().length > 0;
const ebHp = () => ebLive().reduce((a, e) => a + Math.max(0, e.hp), 0) / (ebParts.reduce((a, e) => a + e.max, 0) || 1);   // 0 to 1
const ebX = () => WORLD - EB.w, ebHid = e => !e.eb && !e.air && e.x > ebX() + .5;                                       // where it begins; behind its walls
const ebStep = e => { const f = e.dead ? 0 : e.hp / e.max; return f <= 0 ? 3 : f < .34 ? 2 : f < .67 ? 1 : 0; };          // 0 whole, 1 smoke, 2 broken, 3 ruin
const ebDone = () => ebN ? cl(1 - (queue.length + ens.filter(e => !e.eb).length) / ebN, 0, 1) : 0;
const ebHold = () => ebLast ? 1 : lerp(...EB.hold, ebDone() ** 2);
/* asked by game.js, racers.js, planes.js and smart.js */
const ebPass = (e, L) => !!e.eb && !!L && L.e !== e;               // a drone on its way to something else flies past the parts of the base; by hand it hits the first one it meets
const ebSpare = e => !!e.eb && !ebLast && !(e.focus && e.fT > now - EB.focus);   // squads are still to come and the player did not ask for it: only what is there in plenty goes to the base
const ebAt = (X, Y) => ebLive().find(e => Math.abs(X - e.x) < e.w / 2 && Y > -.6 && Y < e.h) || null;

plug('build', L => {
  ebT = ebTier(L); ebParts = []; ebLast = false; ebEnd = ebN = ebWait = ebQuiet = ebSum = ebGoN = 0; ebBooms = []; ebGo = []; if (L < EB.from) return;
  for (const [k, x, w, h] of ebPlan(L)) {
    const q = EN[k], hp = EB.u * q.hp * (1 + (L - 1) * EB.gr) * DIFF[diff].hp;
    const e = {kind: k, ...q, w, h, hp, max: hp, x: WORLD + x, y: 0, st: 'base', cd: 1, see: 0, v: 0, ph: 0, stop: 0, aim: Math.PI - .3, home: null, hid: 0, flash: 0, vy: 0, bold: 1, was: 0};
    if (k === 'ebgun') e.reach = EB.reach[L > 20 ? 1 : 0]; ebParts.push(e); ens.push(e);
  }
  if (L === 2) hint('العدو كمان عندو قاعدة، بآخر الساحة. دمّرها بتربح', 6, 20);
  if (L === EB.gunAt) hint('رشاش بيحمي قاعدتهم. سكّتو أول شي', 5, 20);
});

/* ---------- what holds off damage, what a fallen part takes away ---------- */
plug('armor', e => e.give ? 0 : !e.eb ? 1 : ebHold() * (e.kind === 'ebhq' ? 1 - EB.cover * (ebLive().length - 1) : 1));
plug('wreck', (e, x, y) => {
  if (!e.eb) return; const big = e.kind === 'ebhq' || e.kind === 'ebdepot';
  for (let i = 0; i < 9; i++) debris(e.x + rr(-e.w, e.w) / 2.4, rr(.5, e.h), rr(.4, 1.2), rr(.25, .6), i % 3 ? ebPAL[ebT][i % 2] : '#2c2926', rr(-6, 6), rr(3, 11));
  ebBoom(e.x, e.h * .4, big ? 4.6 : 3.4); if (e.kind === 'ebhq') { queue.forEach(q => q.t += 5); }
  if (e.kind === 'ebdepot') ebBooms.push({x: e.x, y: 1.4, t: .25, r: 5.5, pow: 120 * (1 + (level - 1) * EB.gr)});   // takes its neighbours along
  if (e.kind === 'ebcamp') { let n = 0; queue = queue.filter(q => !/^(rifle|rpg|shield)$/.test(q.k) || ++n % 4); }          // one soldier in four stays away
  if (ebLive().length) { pop(e.x, e.h + 1.6, ebSAY[e.kind], '#ffd166', 1.2); return true; }
  ebFall(); return true;
});
HOOK.foe.unshift((e, dt) => {                                    // first in line
  if (e.give) { ebQuit(e, dt); return true; }
  if (e.eb) { if (e.kind === 'ebgun') ebGun(e, dt); return true; }
  if (e.arty && ebParts.some(q => q.kind === 'ebdepot' && q.dead)) e.cd += dt * .3;   // their guns wait for shells
  return false;
});
function ebGun(e, dt) {                                          // shoots at everything of ours that flies near. Like all of them it hits 3 in 10
  e.kick = (e.kick || 0) - dt; let near = null, nd = e.reach;
  for (const d of [...drones, ...spotters().map(q => q.o)]) { if (!d?.b || d.dead || d.gone) continue; const p = d.b.getPosition(), q = Math.hypot(p.x - e.x, p.y - e.h), lim = d.i === 3 ? 9 : e.reach * (DR[d.i]?.lim ?? 19) / 19; if (q < nd && q < lim) { near = d; nd = q; } }
  e.see = near ? e.see + dt * (DR[near.i]?.nt ?? 1) : 0;
  if (near) { const p = near.b.getPosition(); e.aim = Math.atan2(p.y - e.h, p.x - e.x); } else e.aim = lerp(e.aim, Math.PI - .3, .05);
  if (e.cd > 0 || !near || e.see < .45) return;
  const mx = e.x + Math.cos(e.aim) * 1.7, my = e.h + Math.sin(e.aim) * 1.7, p = near.b.getPosition(); if (ray(mx, my, p.x, p.y).f < .97) { e.cd = .3; return; }
  shoot(e, mx, my, near); e.kick = .07; e.cd = rr(...e.rate) * (ebLast ? 1.5 : 1);
}

/* ---------- the last stand: nobody left but the base ---------- */
function ebLastStand(dt) {
  if (!ebLast) {
    if (queue.length || !ebN || ens.some(e => !e.eb)) return; ebLast = true; ebWait = 5; ebQuiet = 0; tip('ضلّ قاعدتهم! اهجم عليها', 4); tone(300, 520, .3, .25, 'triangle');
    if (!follow && !ptr.down) { focusX = WORLD + 3 - viewW / 2; holdCam = 3; } return;          // the player has nothing in hand: show the goal
  }
  ebQuiet += dt; if ((ebWait -= dt) > 0) return;
  const camp = ebParts.some(e => e.kind === 'ebcamp' && !e.dead); ebWait = (camp ? EB.small : EB.slow) + (ebQuiet < EB.calm ? ebGoN * .5 : 0);   // they run out while the player presses on
  let n = Math.min(1 + Math.max(0, Math.ceil((ebQuiet - EB.calm) / EB.more)), EB.most - ens.length);   // left alone they get stronger, so that a stage never stands still
  for (let i = 0; i < n; i++) { const k = i > 1 && i % 3 === 2 ? level > 20 ? 'heavy' : 'tank' : ['rifle', 'rifle', 'rpg', level > 2 ? 'shield' : 'rifle'][(ebGoN++) % 4]; spawn(k); const e = ens[ens.length - 1]; Object.assign(e, {pts: 0, free: 1, x: WORLD + 2 + i * .7}); e.max = e.hp *= 1 + Math.max(0, ebQuiet - EB.calm) / EB.more * .2; }
}
plug('sights', v => { if (ebLast || ebEnd) v.push([ebX() - 2, WORLD + 9]); });

/* ---------- the fall ---------- */
function ebBoom(x, y, r) {                                       // only to look at: no damage
  sfx.boom(r); if (!calm) shake = Math.min(1, shake + r * .1); P('flash', x, y, 0, 0, .1, r * .8); P('ring', x, y, 0, 0, .4, r * 1.4);
  for (let i = 0; i < 9 + r * 3; i++) { const a = R() * 3.14, v = rr(2, 9) * r / 3; P('fire', x + rr(-1, 1), y, Math.cos(a) * v, Math.sin(a) * v + 1, rr(.35, .85), rr(.4, .9) * r / 3); }
  for (let i = 0; i < 6 + r * 2; i++) P('smoke', x + rr(-1.4, 1.4), y + rr(-.4, 1.4), rr(-1.4, 1.4), rr(1.2, 3.4), rr(1.4, 2.8), rr(.8, 1.5) * r / 3);
  for (let i = 0; i < 12; i++) P('spark', x, y, rr(-10, 10), rr(4, 16), rr(.4, .9), .08);
}
function ebFall() {
  ebEnd = now + EB.show; ebKeep = Math.max(1, base); queue = []; foShells = []; foInts = []; shots = shots.filter(q => q.mine); hints = [];
  const at = ebParts.map(e => e.x); at.forEach((x, i) => ebGo.push({x, y: rr(1, 3), t: .12 + i * .16, r: 3.4})); ebGo.push({x: at[at.length - 1] - 1, y: 3, t: .95, r: 7}, {x: at[0] + 2, y: 1.5, t: 1.2, r: 3.6}, {x: at[at.length - 1] + 1.5, y: 2, t: 1.4, r: 4});
  for (const e of [...ens]) {
    if (e.kind === 'dart' || e.kind === 'fpv') { ens.splice(ens.indexOf(e), 1); e.dead = true; P('smoke', e.x, e.y + 1, 0, 1, .8, .5); continue; }
    e.give = e.air || !e.veh && !e.arty && R() < .45 ? 'run' : 'hands'; e.st = 'hide'; e.foe = null; e.walk = 0; e.focus = false;   // «hide»: our turrets leave them alone
  }
  for (const d of drones) { if (d.lock) { const p = d.b.getPosition(); d.lock = null; d.way = []; d.enter = null; d.tx = p.x; d.ty = Math.max(p.y, 6); } } for (const o of flyers()) { o.foe = null; o.spot = null; }
  act = follow = null; focusX = WORLD + 3 - viewW / 2; holdCam = 4; big('دمّرت قاعدتهم!'); tip('العدو استسلم', 3); tone(330, 990, .8, .3, 'triangle');
}
function ebQuit(e, dt) {                                         // soldiers drop their arms and put their hands up, or run; the enemy heron flies off
  if (e.give !== 'run') return; e.dir = 1; e.ph += dt * 13; e.x += (e.air ? 9 : 5) * dt; if (e.air) e.y += dt; else if (e.y > 0) e.y = Math.max(0, e.y - 6 * dt);
}
plug('taken', () => ebEnd > 0);                                   // no orders any more
plug('tap', () => ebEnd > 0);
plug('step', dt => {
  if (!ebParts.length) return;
  for (const b of [...ebBooms]) if ((b.t -= dt) <= 0) { ebBooms.splice(ebBooms.indexOf(b), 1); blast(b.x, b.y, b.r, b.pow); }
  if (ebEnd) {
    base = Math.max(base, ebKeep); for (const b of [...ebGo]) if ((b.t -= dt) <= 0) { ebGo.splice(ebGo.indexOf(b), 1); ebBoom(b.x, b.y, b.r); }
    if (now >= ebEnd) win(); return;
  }
  const l = ebLive(); if (!l.length) return; if (!ebN) ebN = queue.length + ens.filter(e => !e.eb).length;
  const hp = l.reduce((a, e) => a + e.hp, 0); if (hp < ebSum - .5) ebQuiet = 0; ebSum = hp;
  for (const e of l) {
    if (e.focus) { e.fT ??= now; if (now - e.fT > EB.focus) { e.focus = false; e.fT = undefined; } }
    const s = ebStep(e); if (s > e.was) { e.was = s; if (seen(e)) for (let i = 0; i < 6; i++) debris(e.x + rr(-1, 1), e.h * .7, rr(.3, .7), rr(.2, .5), ebPAL[ebT][i % 2], rr(-5, 3), rr(2, 7)); }
  }
  for (const e of ebParts) { const s = ebStep(e); if (s && R() < dt * [0, 3, 6, 2.5][s]) P('smoke', e.x + rr(-.8, .8), s > 2 ? .8 : e.h * .75, rr(-.2, .5), rr(1, 2), rr(1.2, 2.2), rr(.5, .9)); if (s === 2 && R() < dt * 9) P('fire', e.x + rr(-.7, .9), e.h * rr(.5, .66), 0, rr(1, 2.4), rr(.25, .5), rr(.25, .45)); }
  if (state === 'play') ebLastStand(dt);
});
/* the mini map with nothing in the air to send: the view goes there, so that a player who has only drones can look at the enemy base too */
plug('mapTap', x => { if (state !== 'play' || follow && !follow.gone && !follow.dead || flyers().some(o => !o.dead) || flHas('her') && herT >= 1 || Object.values(pnF).some(f => !f.o && f.T >= 1)) return false; focusX = cl(x, 0, WORLD + 3); holdCam = 6; smEye = null; return true; });
/* a tap on the base while squads still come: said once why it takes so little */
plug('hud', () => { if (!ebTold && !ebLast && !ebEnd && $('tip').hidden && drones.some(d => d.lock?.e?.eb && !d.cmd)) { ebTold = true; tip('قاعدتهم محمية، وبتضعف مع كل عدو بيوقع', 4); } });

/* ---------- drawing: x = 0 is the middle of a part, y = 0 the ground, the front is on the left ---------- */
const ebPAL = [0, ['#8a8258', '#a89f70', '#5d5738', '#6d3f33'], ['#7a5230', '#9c6e44', '#4a3019', '#5a3a22'], ['#8b8f99', '#aeb3bd', '#5b5f6a', '#6f747f'], ['#666b7a', '#8a90a0', '#3f4452', '#525766'], ['#4b5162', '#6c7387', '#2b2f3b', '#3a3f4e']];
const ebRED = '#d8344a', ebINK = '#241a24', ebLit = () => theme.lt ? '#ffd166' : '#ffb35c';
const ebRnd = i => (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1;       // the same numbers in every frame
function ebFlag(c, x, y, h, col = ebRED, z = 1) {
  line(c, ebINK, .11, x, y, x, y + h); const w = calm ? 0 : Math.sin(now * 5 + x) * .1, t = y + h - .05; c.fillStyle = col; c.beginPath(); c.moveTo(x, t); c.quadraticCurveTo(x - .7 * z, t + .22 * z + w, x - 1.5 * z, t - .08 * z - w); c.lineTo(x - 1.4 * z, t - .85 * z - w); c.quadraticCurveTo(x - .7 * z, t - .55 * z + w, x, t - .8 * z); c.fill();
  if (col === ebRED) poly(c, ebINK, x - .95 * z, t - .62 * z, x - .7 * z, t - .16 * z, x - .45 * z, t - .62 * z);
}
const ebBags = (c, x, n, rows) => { for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) bdBag(c, x + i * .82 + r * .41, r * .42, .88); };
const ebWin = (c, x, y, w, h) => { rect(c, ebINK, x, y, w, h); rect(c, ebLit(), x + .07, y + .07, w - .14, h - .14); rect(c, '#ffffff40', x + .07, y + h - .2, w - .14, .08); };
const ebTeeth = (c, k, x0, x1, y, n, h = .42) => { const w = (x1 - x0) / (n * 2 - 1); for (let i = 0; i < n; i++) rect(c, k, x0 + i * 2 * w, y - .02, w, h); };
const ebWall = (c, t, x, y, w, h) => {                            // a block of wall in the material of the look
  const [A, B, D] = ebPAL[t]; rect(c, A, x, y, w, h); rect(c, B, x, y + h - .16, w, .16); rect(c, '#00000026', x + w * .72, y, w * .28, h);
  if (t === 2) for (let i = 1; i < h / .42; i++) rect(c, D + '99', x, y + i * .42, w, .06); else for (let i = 1; i < h / .95; i++) { rect(c, D + '66', x, y + i * .95, w, .05); rect(c, D + '66', x + w * (i % 2 ? .3 : .62), y + (i - 1) * .95, .05, .95); }
};
const ebMan = (c, x, y) => { rnd(c, '#66704a', x - .24, y, .48, .6, .12); disc(c, '#e0a57e', x - .04, y + .78, .17); c.fillStyle = '#454d35'; c.beginPath(); c.arc(x, y + .82, .24, 0, 3.14); c.fill(); rect(c, ebRED, x - .2, y + .86, .4, .06); };
const ebART = {
  ebgate(c, t, w, h) {
    const [A, B, D] = ebPAL[t];
    if (t === 2) { for (let i = 0; i < 6; i++) { const x = -w / 2 + i * w / 6, k = h - .35 + ebRnd(i) * .3; rect(c, i % 2 ? A : D, x, 0, w / 6 + .01, k); rect(c, B, x + .05, 0, .1, k); poly(c, i % 2 ? A : D, x, k, x + w / 6, k, x + w / 12, k + .42); } rect(c, ebINK, -w / 2, .9, w, .16); rect(c, ebINK, -w / 2, 2.2, w, .16); poly(c, ebRED, -.55, 1.25, 0, 2.05, .55, 1.25); ebBags(c, -w / 2 - .9, 3, 2); return; }
    ebWall(c, t, -w / 2, 0, w, h - .4); ebTeeth(c, A, -w / 2, w / 2, h - .4, 3); ebTeeth(c, B, -w / 2, w / 2, h - .12, 3, .12);
    rnd(c, ebINK, -w / 2 + .35, 0, w - 1, h * .56, .12); for (let i = 0; i < 5; i++) rect(c, D, -w / 2 + .45, .1 + i * h * .108, w - 1.2, h * .085); for (let i = 0; i < 4; i++) poly(c, i % 2 ? ebINK : '#ffc64a', -w / 2 + .45 + i * (w - 1.2) / 4, h * .3, -w / 2 + .45 + (i + 1) * (w - 1.2) / 4, h * .3, -w / 2 + .45 + (i + 1) * (w - 1.2) / 4, h * .36, -w / 2 + .45 + i * (w - 1.2) / 4, h * .36);
    rect(c, ebINK, -w / 2 + .3, h * .68, w * .5, .28); rect(c, ebRED, -w / 2 + .4, h * .68 + .08, w * .3, .1);
    if (t > 3) { for (let i = 0; i < 3; i++) { line(c, D, .16, -w / 2 - 1.7 + i * .62, 0, -w / 2 - 1.1 + i * .62, .95); line(c, '#8a90a0', .12, -w / 2 - 1.1 + i * .62, 0, -w / 2 - 1.7 + i * .62, .95); } disc(c, Math.sin(now * 6) > 0 || calm ? '#ff5a4a' : '#7a2230', w / 2 - .4, h + .22, .17); }
    else ebBags(c, -w / 2 - .7, 2, 2);
  },
  ebgun(c, t, w, h, e, live) {
    const [A, B, D, X] = ebPAL[t];
    if (t === 1) { if (live) ebMan(c, .55, .75); ebBags(c, -w / 2 - .1, 4, 3); line(c, ebINK, .1, .1, .7, 0, h - .1); }
    else if (t === 2) { line(c, D, .2, -w / 2, 0, -.6, 3.5); line(c, D, .2, w / 2, 0, .6, 3.5); line(c, A, .12, -w / 2 + .1, .5, .7, 2.9); line(c, A, .12, w / 2 - .1, .5, -.7, 2.9); if (live) ebMan(c, .45, 3.9); rect(c, D, -w / 2, 3.5, w, .2); for (let i = 0; i < 5; i++) rect(c, i % 2 ? A : B, -w / 2 + i * w / 5, 3.7, w / 5 - .05, .85); line(c, D, .12, -.95, 4.5, -.95, 6.3); line(c, D, .12, .95, 4.5, .95, 6.3); poly(c, X, -1.5, 6.2, 1.5, 6.2, 0, 7.2); poly(c, B, -1.5, 6.2, 0, 7.2, -.2, 6.9, -1.1, 6.2); }
    else { poly(c, A, -w / 2, 0, w / 2, 0, w / 2 - .3, h - .9, -w / 2 + .3, h - .9); poly(c, '#00000026', w * .1, 0, w / 2, 0, w / 2 - .3, h - .9, w * .1, h - .9); for (let i = 1; i < 4; i++) rect(c, D + '88', -w / 2 + .2, i * h * .2, w - .4, .06); ebWin(c, -.35, h * .3, .55, .5); rect(c, D, -w / 2 - .15, h - 1, w + .3, .3); ebTeeth(c, B, -w / 2 - .15, w / 2 + .15, h - .7, 3, .4); }
    if (!live) return; c.save(); c.translate(0, h); c.rotate(e.aim); const re = e.kick > 0 ? .14 : 0;
    if (t < 4) { rnd(c, ebINK, -.5, -.12, 1.1, .26, .06); rnd(c, ebINK, .4 - re, -.05, 1.3, .13, .04); rnd(c, '#c9a03c', -.15, -.34, .4, .26, .05); }
    else { rnd(c, X, -.7, -.42, 1.3, .84, .16); rnd(c, B, -.6, -.36, .5, .72, .1); for (const y of [-.24, .14]) { rnd(c, ebINK, .4 - re, y, 1.7, .13, .04); rnd(c, D, .4, y - .05, .5, .22, .05); } }
    if (e.kick > 0) disc(c, '#fff0b0', 1.95, 0, .34, .2); c.restore();
  },
  ebcamp(c, t, w, h) {
    const [A, B, D, X] = ebPAL[t];
    if (t === 1) { poly(c, D, -w / 2, 0, w / 2, 0, w / 2 - .5, h * .72, 0, h, -w / 2 + .5, h * .72); poly(c, A, -w / 2, 0, .3, 0, .3, h * .93, 0, h, -w / 2 + .5, h * .72); poly(c, B, -w / 2 + .5, h * .72, 0, h, .3, h * .93, .1, h * .84, -w / 2 + .7, h * .6); poly(c, ebINK, -1.6, 0, -.5, 0, -1.05, 1.7); poly(c, B, -1.05, 1.7, -.5, 0, -.25, 0, -.85, 1.6); for (const k of [-1, 1]) line(c, '#e8dcb8', .04, k * (w / 2 - .5), h * .72, k * (w / 2 + .7), 0); disc(c, ebRED, 1.1, h * .5, .36); poly(c, '#fff6e6', .9, h * .5 - .14, 1.1, h * .5 + .2, 1.3, h * .5 - .14); return; }
    if (t === 2) { for (const [x, k] of [[-w / 2, 1], [.15, .88]]) { const q = w / 2 - .15; ebWall(c, 2, x, 0, q, 1.75 * k); poly(c, X, x - .22, 1.7 * k, x + q + .22, 1.7 * k, x + q / 2, h * k); poly(c, '#00000030', x + q / 2, h * k, x + q + .22, 1.7 * k, x + q * .6, 1.7 * k); rect(c, ebINK, x + .3, 0, .65, 1.15); ebWin(c, x + 1.2, .75, .6, .5); } return; }
    ebWall(c, t, -w / 2, 0, w, h * .62); const y = h * .62; c.fillStyle = D; c.beginPath(); c.moveTo(-w / 2 - .15, y); c.quadraticCurveTo(-w / 2 + .1, h, 0, h); c.quadraticCurveTo(w / 2 - .1, h, w / 2 + .15, y); c.fill(); c.fillStyle = X; c.beginPath(); c.moveTo(-w / 2 - .15, y); c.quadraticCurveTo(-w / 2 + .1, h, 0, h); c.quadraticCurveTo(-w * .2, h - .2, -w * .3, y); c.fill();
    for (let i = -2; i < 3; i++) line(c, ebINK + '55', .05, i * w * .19, y, i * w * .16, h - Math.abs(i) * h * .055 - .04);
    const n = 4; for (let f = 0; f < (h > 4 ? 2 : 1); f++) for (let i = 0; i < n; i++) if (f || i !== 1) ebWin(c, -w / 2 + .3 + i * (w - .6) / n + .1, .75 + f * 1.15, .62, .52); rnd(c, ebINK, -w / 2 + .3 + (w - .6) / n, 0, .8, 1.35, .08);
    if (t > 3) { rect(c, ebRED, -w / 2, y - .34, w, .2); }
  },
  ebdepot(c, t, w, h) {
    const [A, B, D] = ebPAL[t];
    if (t < 4) { const box = (x, y, k) => { rnd(c, '#5b6745', x, y, 1.1, .72, .06); rect(c, '#7b895b', x, y + .58, 1.1, .12); rect(c, k, x + .36, y + .2, .38, .2); }; box(-1.2, 0, '#ffd166'); box(0, 0, ebRED); box(-.7, .72, '#ffd166'); for (let i = 0; i < 3; i++) { rnd(c, i % 2 ? '#8c3b2e' : '#a8483a', .62 + i * .02 - (i > 1 ? .5 : 0), i > 1 ? .72 : 0, .55, .78, .1); } line(c, D, .12, -w / 2, 0, -w / 2, h); line(c, D, .12, w / 2, 0, w / 2, h - .2); poly(c, '#5d6a3e', -w / 2 - .3, h - .35, -w / 2, h, w / 2, h - .15, w / 2 + .3, h - .5, .2, h - .28); return; }
    rnd(c, D, -w / 2, 0, w, .4, .06);
    if (t === 4) { rnd(c, A, -w / 2 + .1, .3, w - .2, h - .5, .5); rnd(c, B, -w / 2 + .3, .5, .4, h - .9, .2); rect(c, ebRED, -w / 2 + .1, h * .45, w - .2, .3); line(c, D, .1, w / 2 - .4, .3, w / 2 - .4, h + .1); line(c, D, .1, w / 2 - .1, .3, w / 2 - .1, h + .1); for (let i = 1; i < 6; i++) line(c, D, .06, w / 2 - .4, i * h / 6, w / 2 - .1, i * h / 6); poly(c, '#ffc64a', -.62, h * .62, -.1, h * .62, -.36, h * .8); return; }
    for (let i = 0; i < 3; i++) { const x = -.8 + i * .78; line(c, D, .14, x + .3, .3, x + .3, h * .75); rnd(c, '#d9dde6', x - .24, .4, .48, h - 1.3, .08); rect(c, ebRED, x - .24, h * .4, .48, .2); poly(c, ebRED, x - .24, h - .92, x + .24, h - .92, x, h); poly(c, ebINK, x - .24, .9, x - .45, .4, x - .24, .4); }
  },
  ebhq(c, t, w, h, e, live) {
    const [A, B, D, X] = ebPAL[t], beam = (x, y, a) => { if (!live || calm) return; const q = a + Math.sin(now * .7 + x) * .35, gd = c.createLinearGradient(x, y, x + Math.cos(q) * 9, y + Math.sin(q) * 9); gd.addColorStop(0, '#fff3c455'); gd.addColorStop(1, '#fff3c400'); poly(c, gd, x, y, x + Math.cos(q - .09) * 9, y + Math.sin(q - .09) * 9, x + Math.cos(q + .09) * 9, y + Math.sin(q + .09) * 9); };
    if (t === 1) { ebFlag(c, 1.5, 0, 5.2); poly(c, D, -w / 2, 0, w / 2, 0, w / 2 - .35, h * .62, .9, h, -.9, h, -w / 2 + .35, h * .62); poly(c, A, -w / 2, 0, .6, 0, .6, h, -.9, h, -w / 2 + .35, h * .62); poly(c, B, -w / 2 + .35, h * .62, -.9, h, .6, h, .6, h * .9, -.8, h * .86, -w / 2 + .5, h * .5); poly(c, ebINK, -1.7, 0, -.4, 0, -.55, 1.8, -1.55, 1.8); poly(c, B, -1.7, 0, -1.95, 0, -1.6, 1.85, -1.5, 1.8); poly(c, ebRED, .95, 1.1, 1.45, 2, 1.95, 1.1); line(c, ebINK, .07, -1.7, h * .7, -1.9, h + 1.4); disc(c, live && Math.sin(now * 5) > 0 ? '#ff5a4a' : '#7a2230', -1.9, h + 1.45, .12); ebBags(c, -w / 2 - .6, 2, 2); return; }
    if (t === 2) { ebFlag(c, 1.7, 2.6, 4.2); ebWall(c, 2, -w / 2, 0, w, h * .6); ebWall(c, 2, -w / 2 + .7, h * .6, w - 1.4, h * .26); poly(c, X, -w / 2 + .3, h * .84, w / 2 - .3, h * .84, w / 2 - 1.1, h, -w / 2 + 1.1, h); rect(c, ebINK, -w / 2 + .5, 0, 1, 1.6); ebWin(c, -.5, .9, .8, .7); ebWin(c, .8, .9, .8, .7); rect(c, ebINK, -1.4, h * .68, 2.8, .32); rect(c, ebLit(), -1.3, h * .68 + .08, 2.6, .14); line(c, ebINK, .1, -1.2, h, -1.2, h + 2.4); line(c, ebINK, .06, -1.7, h + 1.7, -.7, h + 1.7); line(c, ebINK, .06, -1.55, h + 2.1, -.85, h + 2.1); disc(c, live && Math.sin(now * 5) > 0 ? '#ff5a4a' : '#7a2230', -1.2, h + 2.45, .13); ebBags(c, -w / 2 - .5, 3, 1); return; }
    const y1 = h * .42, y2 = h * .74; beam(-1.7, y2 + .3, 2.5); if (t > 3) beam(1.9, y2 + .5, 1.9); ebFlag(c, 1.6, y2, h - y2 + 2.2, ebRED, t > 3 ? 1.35 : 1.1);
    ebWall(c, t, -w / 2, 0, w, y1); ebTeeth(c, A, -w / 2, w / 2, y1, 5, .34); ebWall(c, t, -w / 2 + .6, y1, w - 1.2, y2 - y1); ebTeeth(c, B, -w / 2 + .6, w / 2 - .6, y2, 4, .32); ebWall(c, t, -1.25, y2, 2.1, h - y2 - .3); rect(c, D, -1.5, h - .4, 2.6, .4);
    rnd(c, ebINK, -w / 2 + .35, 0, 1.15, y1 * .72, .1); for (let i = 0; i < 4; i++) rect(c, D, -w / 2 + .45, .1 + i * y1 * .17, .95, y1 * .12);
    for (let i = 0; i < 3; i++) ebWin(c, -.7 + i * 1, y1 * .4, .62, .6); for (let i = 0; i < 3; i++) ebWin(c, -1.4 + i * 1, y1 + (y2 - y1) * .35, .6, .55); rect(c, ebINK, -1.1, h - 1.05, 1.8, .36); rect(c, ebLit(), -1, h - .97, 1.6, .18);
    if (t > 3) { rect(c, ebRED, -w / 2, y1 - .42, w, .22); const x = 1.75; c.save(); c.translate(x, y2 + .55); c.scale(calm ? 1 : Math.cos(now * 1.7) || .1, 1); c.fillStyle = '#c9ced9'; c.beginPath(); c.ellipse(0, .25, .75, .5, 0, 3.14, 6.28); c.fill(); line(c, ebINK, .07, 0, .2, 0, .75); c.restore(); }
    if (t > 4) { for (const k of [-1, 1]) { const x = k * (w / 2 - .35); ebWall(c, 5, x - .5, 0, 1, h * .82); ebTeeth(c, B, x - .5, x + .5, h * .82, 2, .4); ebWin(c, x - .2, h * .62, .4, .6); } poly(c, ebRED, -.75, y1 + .25, -.2, y1 + 1.25, .35, y1 + .25); poly(c, ebINK, -.45, y1 + .42, -.2, y1 + .88, .05, y1 + .42); }
    line(c, ebINK, .09, -.9, h, -.9, h + 1.7); disc(c, live && Math.sin(now * 5) > 0 ? '#ff5a4a' : '#7a2230', -.9, h + 1.75, .14);
  }};
function ebRubble(c, w, h, t, k) {                                // heap at the foot of a broken part
  const [A, B, D] = ebPAL[t]; for (let i = 0; i < 7; i++) { const x = (i / 6 - .5) * w * 1.05, z = .35 + ebRnd(i + w) * .5, y = k * (1 - Math.abs(i - 3) / 4.2); poly(c, [A, D, B][i % 3], x - z, 0, x - z * .7, y * .7 + z * .3, x + z * .15, y + z * .45, x + z, y * .5, x + z * .9, 0); }
}
function ebPart(c, e, t) {                                        // whole, cracked, a corner gone, a ruin
  const d = ebStep(e), {w, h} = e, live = !e.dead; disc(c, '#00000038', 0, 0, w * .62, .16);
  if (d < 2) { ebART[e.kind](c, t, w, h, e, live); }
  else {
    const n = 7, edge = i => { const u = i / (n - 1), z = (ebRnd(i * 3 + e.kind.length + w) - .5) * .5; return d > 2 ? h * (.16 + .2 * Math.abs(Math.cos(u * 5 + w))) + z : u < .42 ? h * 1.9 : h * (.86 - u * .42) + z; };
    c.save(); c.beginPath(); c.moveTo(-w * .5 - 2.2, -.4); c.lineTo(-w * .5 - 2.2, d > 2 ? .8 : h * 1.9); for (let i = 0; i < n; i++) c.lineTo((i / (n - 1) - .5) * (w + .2), edge(i)); c.lineTo(w * .5 + 1, d > 2 ? .4 : h * .4); c.lineTo(w * .5 + 1, -.4); c.closePath(); c.clip(); ebART[e.kind](c, t, w, h, e, live); if (d > 2) rect(c, '#1d101a8c', -w, 0, w * 2, h); c.restore();
    const pt = []; for (let i = d > 2 ? 0 : 3; i < n; i++) pt.push((i / (n - 1) - .5) * (w + .2), edge(i)); line(c, ebINK, .16, ...pt);
    ebRubble(c, w, h, t, d > 2 ? h * .2 : .4); if (d > 2) { c.globalAlpha = .5 + .3 * Math.sin(now * 7 + e.x); disc(c, '#ff8a2b66', 0, .5, w * .3, .35); c.globalAlpha = 1; }
  }
  if (d) for (let i = 0; i < d + 1; i++) { const x = (ebRnd(i + w) - .5) * w * .6, y = h * (.2 + ebRnd(i + h) * .3); if (d > 2) break; line(c, ebINK, .07, x, y + .7, x + .18, y + .35, x - .08, y + .1, x + .15, y - .35); disc(c, '#1d101a55', x, y, .42); }
  if (e.flash > 0) { c.globalAlpha = .22; rect(c, '#ffffff', -w / 2, 0, w, h * (d > 1 ? .5 : .95)); c.globalAlpha = 1; }
}
/* behind the soldiers: the wall at the back with its towers, the road */
plug('drawBase', () => {
  if (state === 'menu' || !ebParts.length || !(ebOn() || ebParts.every(e => e.dead)) || cam + viewW < ebX() - 6) return;
  const t = ebT, [A, B, D, X] = ebPAL[t], x0 = ebX() + (t > 1 ? 1.4 : 2.4), H1 = [0, 1.3, 2.7, 3.2, 4.2, 5][t];
  rect(g, '#00000030', x0 - 2, -.34, 40, .34); for (let i = 0; i < 9; i++) rect(g, '#ffffff1c', x0 + i * 2.4, -.2, 1.2, .07);
  for (let i = 0; i < 9; i++) {
    const x = x0 + i * 2.6, near = ebParts.reduce((a, e) => Math.abs(e.x - x - 1.3) < Math.abs(a.x - x - 1.3) ? e : a), d = ebStep(near), h = d > 2 ? H1 * (.25 + ebRnd(i) * .2) : d > 1 && i % 2 ? H1 * .65 : H1;
    if (t === 1) { line(g, D, .14, x, 0, x, h); line(g, D, .14, x + 1.3, 0, x + 1.3, h * .9); for (const y of [.35, .75, 1.1]) if (y < h) line(g, '#4a4452', .05, x, y, x + 1.3, y * .97, x + 2.6, y); continue; }
    if (t === 2) { for (let k = 0; k < 5; k++) { const u = x + k * .52, y = h - ebRnd(i * 5 + k) * .3; rect(g, k % 2 ? D : '#5f3f25', u, 0, .53, y); poly(g, k % 2 ? D : '#5f3f25', u, y, u + .52, y, u + .26, y + .36); } continue; }
    rect(g, D, x, 0, 2.62, h); rect(g, X, x, h - .14, 2.62, .14); rect(g, '#00000022', x + 1.3, 0, .06, h); if (d < 3) ebTeeth(g, D, x, x + 2.2, h, 3, .36); if (t > 3 && d < 3) { g.strokeStyle = '#8a90a0'; g.lineWidth = .04; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + .4 + k * .6, h + .5, .34, .22, 0, 0, 6.29); g.stroke(); } }
    if (t > 2 && i % 3 === 1 && d < 3) { rect(g, D, x + .4, 0, 1.6, h + 1.6); ebTeeth(g, D, x + .25, x + 2.15, h + 1.6, 3, .4); rect(g, X, x + .25, h + 1.45, 1.9, .16); ebWin(g, x + .95, h + .5, .5, .6); }
  }
});
/* in front of them: the parts themselves, so that the squads come out from behind the walls */
plug('drawBack', () => {
  if (state === 'menu' || !ebParts.length || !(ebOn() || ebParts.every(e => e.dead))) return; const t = ebT;
  for (const e of ebParts) if (e.x > cam - 8 && e.x < cam + viewW + 8) { g.save(); g.translate(e.x, 0); ebPart(g, e, t); g.restore(); }
  if (ebEnd && now > ebEnd - EB.show * .5) { const e = ebParts[ebParts.length - 1], u = cl((now - ebEnd + EB.show * .5) / .6, 0, 1); ebFlag(g, e.x, e.h * .3 - .6, 1 + 3.6 * u, '#fff6e6', 1.2); }   // the white flag
});
plug('drawFoe', e => {
  if (e.eb) return true; if (!e.give || e.veh || e.air) return;
  const rpg = e.kind === 'rpg', a = rpg ? '#7a4a3a' : '#66704a', b = rpg ? '#53302a' : '#454d35', go = e.give === 'run', k = go ? Math.sin(e.ph) * .34 : .13; g.save(); g.translate(e.x, e.y); disc(g, '#0000002e', 0, 0, .55, .1); smBody(k, 0, 1);
  for (const [q, c] of [[-k, b], [k, a]]) line(g, c, .21, 0, .82, q * .7, .45, q, .1); rnd(g, a, -.25, .76, .5, .74, .13); rnd(g, b, -.27, .92, .54, .3, .06); disc(g, '#e0a57e', .04, 1.68, .17); if (go) { g.fillStyle = b; g.beginPath(); g.arc(0, 1.72, .235, 0, 3.14); g.fill(); } else disc(g, '#3a2a22', 0, 1.79, .17, .1);
  if (go) line(g, a, .15, 0, 1.38, .3, 1.15, .48, 1.4); else { for (const q of [-1, 1]) { line(g, a, .15, q * .18, 1.4, q * .42, 1.65, q * .34, 2.1); disc(g, '#e0a57e', q * .34, 2.16, .08); } rnd(g, '#241d24', -1.05, .02, .8, .1, .03); rect(g, '#241d24', -.75, .1, .1, .1); }
  g.restore(); return true;
});
plug('drawFront', () => {
  if (state === 'menu' || !ebParts.length || !ebOn()) return;
  for (const e of ebLive()) {                                    // its health: when it was hurt, and all the time in the last stand
    if (!ebLast && e.hp >= e.max || !seen(e) && !ebLast) continue; const y = e.h + (e.kind === 'ebhq' ? 2.9 : e.kind === 'ebgun' ? 1.9 : 1.1), f = e.hp / e.max; rect(g, '#1a0d20b0', e.x - 1.25, y, 2.5, .24); rect(g, f < .34 ? '#ffd166' : '#ff5a4a', e.x - 1.19, y + .05, 2.38 * f, .14);
  }
  if (ebEnd) for (const e of ens) if (e.give && e.veh) ebFlag(g, e.x + .4, e.h - .2, 1.7, '#fff6e6', .7);
  if (!calm && !ebEnd && !ebLast) { const e = ebParts[ebParts.length - 1]; if (!e.dead && !seen(e)) { const k = Math.max(0, Math.sin(now * 2.6)); g.globalAlpha = .25 + .6 * k; disc(g, '#ff5a4a55', e.x - .9, e.h + 1.8, .7); disc(g, '#ff5a4a', e.x - .9, e.h + 1.8, .2); g.globalAlpha = 1; } }   // its red light shines through the dust: there is something over there
});
plug('map', (X, h) => {
  if (!ebOn()) return; const x = X(WORLD + 3) - 14, f = ebHp(), c = ebEnd ? '#8a7c8f' : '#ff4d3d', y = h - 9, b = ebLast && !calm && Math.sin(now * 7) > 0 ? 1.5 : 0;
  rect(mg, '#2a1633', x - 1.5, y - 11.5, 16, 11.5); rect(mg, c, x, y - 8, 13, 8); for (let i = 0; i < 3; i++) rect(mg, c, x + i * 5, y - 11 - b, 3, 4 + b); rect(mg, '#2a1633', x + 1.5, y - 3.6, 10, 2.6); rect(mg, '#fff6e6', x + 1.5, y - 3.6, 10 * f, 2.6);
});

/* ---------- the chip in the top row, across from ours ---------- */
plug('hud', () => {
  const on = ebOn(), c = $('ebase'); if (c.hidden === on) { c.hidden = !on; $('top').classList.toggle('vs', on); smLook(); } if (!on) return;
  const n = Math.ceil(ebHp() * 100), hold = !ebLast && !ebEnd; $('ehpn').textContent = n; $('ehpb').style.width = n + '%'; c.classList.toggle('hold', hold); c.classList.toggle('hot', ebLast && !ebEnd); const t = `قاعدة العدو ${n}%` + (hold ? '، محمية' : ''); if (c.getAttribute('aria-label') !== t) c.setAttribute('aria-label', t);
});
Object.assign(self.__game, {EB, ebTier, ebPlan, ebStep, ebHold, ebDone, ebAt, ebHid, ebSpare, ebX, ebOn});
Object.defineProperties(self.__game, Object.getOwnPropertyDescriptors({get ebParts() { return ebParts; }, get ebLive() { return ebLive(); }, get ebHp() { return ebHp(); }, get ebLast() { return ebLast; }, get ebEnd() { return ebEnd; }, get ebQuiet() { return ebQuiet; }, set ebQuiet(v) { ebQuiet = v; }, set ebTold(v) { ebTold = v; }, set ebN(v) { ebN = v; }}));
