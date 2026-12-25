/* Fast headless playthroughs, for balance. No browser: the page is replaced by stubs, sound, drawing, ragdolls and debris are off.
     node tests/sim.js <player> <difficulties> <stages> [runs]
     node tests/sim.js lead 1,2 21-40 3        node tests/sim.js good 1 22,30,40
   player: off, careless, lead, good (tests/bot.js). difficulty: 0 easy, 1 medium, 2 hard.
   Try numbers without editing the game; both act on ST of the stages from 21 on:
     SET='{"hp":1.4,"vest":2,"vhp":2,"gap":0.5}'  MUL='{"num":1.8}'  node tests/sim.js lead 1 21-40
   PATCH='any code' runs inside the game after it has loaded. DMG=1 prints where the damage to the enemy came from, in percent.
   One line a stage: wins/runs, seconds of game time, health of the base, slowest tick in ms of processor time. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const stub = () => new Proxy(function () {}, {get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'length' && k !== 'name' ? t[k] : t[k] = k === 'length' ? 0 : stub(), set: (t, k, v) => { t[k] = v; return true; }, apply: () => stub(), construct: () => stub()});
const ctx = stub(), els = {}, timers = []; let simT = 0;
const el = () => ({hidden: true, style: {}, dataset: {}, textContent: '', innerHTML: '', className: '', classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, clientWidth: 300, clientHeight: 34, offsetWidth: 9, addEventListener() {}, setAttribute() {}, removeAttribute() {}, append() {}, insertAdjacentHTML() {}, remove() {}, closest: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({left: 0, width: 300}), querySelector: () => el(), get lastElementChild() { return this.last ??= el(); }, getContext: () => ctx});
const cpu = () => { const q = process.cpuUsage(); return (q.user + q.system) / 1000; };
const w = {innerWidth: 1000, innerHeight: 560, devicePixelRatio: 1, performance: {now: cpu}, console, setTimeout: (f, t) => { timers.push([simT + t, f]); }, matchMedia: () => ({matches: false}), addEventListener() {}, requestAnimationFrame() {}, localStorage: {getItem: () => null, setItem() {}},
  document: {getElementById: i => els[i] ??= el(), createElement: el, querySelectorAll: () => [], addEventListener() {}, head: {append() {}}, hidden: false}};
w.self = w.window = w; vm.createContext(w); const run = s => vm.runInContext(s, w);
const files = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
let code = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
const BOMB = 'blast(b.x, Math.max(.3, b.y), b.rad, b.pow, true, b.vm);';   // name each bomb before it goes off, for DMG
if (process.env.DMG) { if (!code.includes(BOMB)) throw Error('DMG: the line that sets off bombs in step() has changed'); code = code.replace(BOMB, `SRC = b.gu ? 'gun ' + b.gu : b.pn || (b.her ? 'heron' : b.sam ? 'sam' : 'small bombs'), ${BOMB.slice(0, -1)}, SRC = 'rubble';`); }
run(code); run('ragdoll = debris = P = pop = drawScout = hud = () => {};');
if (process.env.DMG) run(`var SRC = 'rubble', DM = {}; { const h = hurt, b = blastDrone, d = defend;
  hurt = (e, n, x, y) => { const a = e.dead ? 0 : e.hp, r = h(e, n, x, y); DM[SRC] = (DM[SRC] || 0) + a - Math.max(0, e.hp); return r; };
  blastDrone = (q, f) => { SRC = DR[q.i].n; b(q, f); SRC = 'rubble'; }; defend = t => { SRC = 'turrets'; d(t); SRC = 'rubble'; }; }`);
const G = w.__game, tick = G.tick; G.draw = () => {};
G.tick = dt => { simT += dt * 1000; for (let i = timers.length; i--;) if (timers[i]?.[0] <= simT) timers.splice(i, 1)[0][1](); tick(dt); };
run(`{ const a = ${process.env.SET || '{}'}, m = ${process.env.MUL || '{}'}; for (let i = 20; i < ST.length; i++) { Object.assign(ST[i], a); for (const k in m) ST[i][k] = (ST[i][k] ?? (k === 'num' ? 1 : 0)) * m[k]; } }`);
if (process.env.PATCH) run(process.env.PATCH);
const bot = run(fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8')), [,, who = 'lead', Ds = '1', Ls = '21-40', reps = '1'] = process.argv;
const list = Ls.split(',').flatMap(q => { const [a, b = a] = q.split('-').map(Number); return Array.from({length: b - a + 1}, (_, i) => a + i); });
for (const D of Ds.split(',').map(Number)) {
  let won = 0;
  for (const L of list) {
    const r = Array.from({length: +reps}, () => { timers.length = 0; return bot([L, D, who]); }), k = r.filter(q => q.state === 'won').length; won += k;
    console.log(who, 'D' + D, L, `${k}/${reps}`, 's', r.map(q => q.secs).join(' '), 'base', r.map(q => q.base).join(' '), 'tick', Math.max(...r.map(q => q.mx)));
    for (const q of r) if (q.bad || q.state === 'play') console.log(q.bad ? 'NaN' : 'STALLED', JSON.stringify(q));
  }
  console.log('TOTAL', who, 'D' + D, Ls, Math.round(100 * won / list.length / reps) + '%');
}
if (process.env.DMG) { const o = run('DM'), t = Object.values(o).reduce((a, b) => a + b, 0); console.log(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / t).toFixed(1)}`).join(', ')); }
