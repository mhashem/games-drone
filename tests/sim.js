/* Fast headless playthroughs, for balance. No browser: the page is replaced by stubs, sound, drawing, ragdolls and debris are off.
     node tests/sim.js <player> <difficulties> <stages> [runs]
     node tests/sim.js lead 1,2 21-40 3        node tests/sim.js good 1 22,30,40
   player: off, careless, lead, good, drones, rush (tests/bot.js). difficulty: 0 easy, 1 medium, 2 hard.
   Try numbers without editing the game; both act on ST of the stages from 21 on:
     SET='{"hp":1.4,"vest":2,"vhp":2,"gap":0.5}'  MUL='{"num":1.8}'  node tests/sim.js lead 1 21-40
   node tests/sim.js campaign good 1 3        one save from stage 1 to 40 with what was really earned, up to 4 tries a stage; here 3 campaigns on medium
   node tests/sim.js edge lead 1 21-30,31-40 10         for tuning: the strength k at which this player wins half of the games, 10 games a stage
   EDIT='beat = 1=>>beat = 2' changes the text of the game before it runs; several with ;; in between. BOT does the same to the players.
   PATCH='any code' runs inside the game after it has loaded. DMG=1 prints where the damage to the enemy came from, in percent.
   SEED=5 repeats the same luck. JSON=1 prints every game as one line of data, for tests/test_game.py.
   One line a stage: wins/runs, seconds of game time, health of the base, slowest tick in ms of processor time,
   last = seconds from the last squad to the end (- = it never came to that), eb = what the enemy base had left in percent. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const stub = () => new Proxy(function () {}, {get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t && k !== 'length' && k !== 'name' ? t[k] : t[k] = k === 'length' ? 0 : stub(), set: (t, k, v) => { t[k] = v; return true; }, apply: () => stub(), construct: () => stub()});
const ctx = stub(), els = {}, timers = []; let simT = 0;
const el = () => ({hidden: true, style: {}, dataset: {}, textContent: '', innerHTML: '', className: '', classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, clientWidth: 300, clientHeight: 34, offsetWidth: 9, addEventListener() {}, setAttribute() {}, removeAttribute() {}, append() {}, insertAdjacentHTML() {}, remove() {}, closest: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({left: 0, width: 300}), querySelector: () => el(), get lastElementChild() { return this.last ??= el(); }, getContext: () => ctx});
const cpu = () => { const q = process.cpuUsage(); return (q.user + q.system) / 1000; };
const w = {innerWidth: 1000, innerHeight: 560, devicePixelRatio: 1, performance: {now: cpu}, console, setTimeout: (f, t) => { timers.push([simT + t, f]); }, matchMedia: () => ({matches: false}), getComputedStyle: () => ({paddingBottom: '8px'}), addEventListener() {}, requestAnimationFrame() {}, localStorage: {getItem: () => null, setItem() {}},
  document: {getElementById: i => els[i] ??= el(), createElement: el, querySelectorAll: () => [], addEventListener() {}, head: {append() {}}, hidden: false}};
w.self = w.window = w; vm.createContext(w); const run = s => vm.runInContext(s, w);
if (process.env.SEED) run(`{ let a = ${+process.env.SEED}; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }`);
const files = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
let code = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
const BOMB = 'blast(b.x, Math.max(.3, b.y), b.rad, b.pow, true, b.vm);';   // name each bomb before it goes off, for DMG
if (process.env.DMG) { if (!code.includes(BOMB)) throw Error('DMG: the line that sets off bombs in step() has changed'); code = code.replace(BOMB, `SRC = b.gu ? 'gun ' + b.gu : b.pn || (b.her ? 'heron' : b.sam ? 'sam' : 'small bombs'), ${BOMB.slice(0, -1)}, SRC = 'rubble';`);
  const M = 'blast(b.x, y, b.rad, b.pow, true, b.vm, !b.free'; if (!code.includes(M)) throw Error('DMG: the line that sets off missiles in missiles.js has changed'); code = code.replace(M, `SRC = b.pn ? 'missiles ' + b.pn : b.her ? 'heron' : b.sam ? 'sam' : 'falcon rockets'; ${M}`); }
for (const q of (process.env.EDIT || '').split(';;').filter(Boolean)) { const [a, b] = q.split('=>>'); if (!code.includes(a)) throw Error('EDIT: not in the code: ' + a); code = code.replace(a, b); }
run(code); run('ragdoll = debris = P = pop = drawScout = hud = () => {};');
if (process.env.DMG) run(`var SRC = 'rubble', DM = {}; { const h = hurt, b = blastDrone, d = defend;
  hurt = (e, n, x, y) => { const a = e.dead ? 0 : e.hp, r = h(e, n, x, y); DM[SRC] = (DM[SRC] || 0) + a - Math.max(0, e.hp); return r; };
  blastDrone = (q, f) => { SRC = DR[q.i].n; b(q, f); SRC = 'rubble'; }; defend = t => { SRC = 'turrets'; d(t); SRC = 'rubble'; }; }`);
const G = w.__game, tick = G.tick; G.draw = () => {};
G.tick = dt => { simT += dt * 1000; for (let i = timers.length; i--;) if (timers[i]?.[0] <= simT) timers.splice(i, 1)[0][1](); tick(dt); };
run(`{ const a = ${process.env.SET || '{}'}, m = ${process.env.MUL || '{}'}; for (let i = 20; i < ST.length; i++) { Object.assign(ST[i], a); for (const k in m) ST[i][k] = (ST[i][k] ?? (k === 'num' ? 1 : 0)) * m[k]; } }`);
if (process.env.PATCH) run(process.env.PATCH);
let botText = fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8'); for (const q of (process.env.BOT || '').split(';;').filter(Boolean)) { const [a, b] = q.split('=>>'); if (!botText.includes(a)) throw Error('BOT: not in bot.js: ' + a); botText = botText.replace(a, b); }
const bot = run(botText), [,, who = 'lead', Ds = '1', Ls = '21-40', reps = '1'] = process.argv;
if (who === 'edge') { edge(Ds, +Ls, reps.split(','), +process.argv[6] || 10); process.exit(); }
if (who === 'campaign') { campaign(Ds, +Ls, +reps); process.exit(); }
/* the strength k (ST.k in game.js, on top of what is there) at which this player wins half of the games: up after a win, down after a loss, smaller steps each time */
function edge(who, D, sets, n) {
  for (const set of sets) {
    let sum = 0, m = 0; const out = [];
    for (const L of set.split('+').flatMap(q => { const [a, b = a] = q.split('-').map(Number); return Array.from({length: b - a + 1}, (_, i) => a + i); })) {
      const k0 = run(`ST[${L - 1}].k || 1`); let x = +(process.env.K0 || 0), a = 0, c = 0;
      for (let i = 0; i < n; i++) { timers.length = 0; run(`ST[${L - 1}].k = ${k0 * Math.exp(x)}`); const w = bot([L, D, who]).state === 'won', st = Math.max(.1, .8 * .72 ** i); if (i >= 3) { a += x + (w ? st / 2 : -st / 2); c++; } x += w ? st : -st; }
      run(`ST[${L - 1}].k = ${k0}`); out.push(`${L}:${Math.exp(a / c).toFixed(2)}`); sum += a / c; m++;
    }
    console.log(`EDGE ${who} D${D} ${set} mean ${Math.exp(sum / m).toFixed(2)} | ${out.join(' ')}`);
  }
}
/* like(u): which of the three upgrades the player takes after a win; lead takes the first one shown */
function campaign(who, D, reps) {
  const LIKE = ['cap', 'pow', 'rt', 'def', 'sp', 'rad', 'hp', 'eye'];
  for (let r = 0; r < reps; r++) {
    run('reset()'); let L = 1, tries = 0, lost = 0, paid = 0; const row = [];
    for (; L <= 40; ) {
      timers.length = 0; const q = bot([L, D, who, 600, true]); tries++; paid += q.spent; if (q.state === 'play') console.log('STALLED', JSON.stringify(q));
      if (q.state !== 'won') { lost++; if (tries > 3) break; continue; }
      const s = run('({now: bdOwn, d: shOwn})'), items = [...s.d.d, ...s.d.a, ...Object.entries(s.now).filter(([k]) => k !== 'm' && k !== 'g').map(q => q[1])].reduce((a, b) => a + b, 0);
      row.push(`${L}:${tries}${q.base < 50 ? '!' : ''}`); if (L % 10 === 0) console.log(`  campaign ${r + 1} ${who} D${D} stage ${L}: spent ${paid}, purse ${s.now.m}, levels bought ${items}`);
      const o = [...els.ups.innerHTML.matchAll(/data-u="(\w+)"/g)].map(m => m[1]), u = who === 'good' ? LIKE.find(k => o.includes(k)) : o[0]; if (u) run(`own.${u}++`); L++; tries = 0;
    }
    console.log(`CAMPAIGN ${who} D${D}`, L > 40 ? 'FINISHED' : 'stopped at ' + L, 'losses', lost, 'spent', paid, 'tries', row.join(' '));
  }
}
const list = Ls.split(',').flatMap(q => { const [a, b = a] = q.split('-').map(Number); return Array.from({length: b - a + 1}, (_, i) => a + i); });
for (const D of Ds.split(',').map(Number)) {
  let won = 0;
  for (const L of list) {
    const r = Array.from({length: +reps}, () => { timers.length = 0; return bot([L, D, who]); }), k = r.filter(q => q.state === 'won').length; won += k;
    if (process.env.JSON) { for (const q of r) console.log('GAME ' + JSON.stringify(q)); continue; }
    console.log(who, 'D' + D, L, `${k}/${reps}`, 's', r.map(q => q.secs).join(' '), 'base', r.map(q => q.base).join(' '), 'tick', Math.max(...r.map(q => q.mx)), 'lost', r.map(q => q.lost).join(' '), 'last', r.map(q => q.last ? q.secs - q.last : '-').join(' '), 'eb', r.map(q => q.eb).join(' '));
    for (const q of r) if (q.bad || q.state === 'play') console.log(q.bad ? 'NaN' : 'STALLED', JSON.stringify(q));
  }
  console.log('TOTAL', who, 'D' + D, Ls, Math.round(100 * won / list.length / reps) + '%');
}
if (process.env.DMG) { const o = run('DM'), t = Object.values(o).reduce((a, b) => a + b, 0); console.log(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / t).toFixed(1)}`).join(', ')); }
