// Reads the output of tests/sim.js (files on the command line) and prints the win share per block of ten stages, then per stage, and the campaigns.
'use strict';
const fs = require('fs'), R = {}, camp = [], odd = [], D = ['easy', 'medium', 'hard'], WHO = ['off', 'careless', 'lead', 'good', 'drones', 'rush'];
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  const m = l.match(/^(\w+) D(\d) (\d+) (\d+)\/(\d+) s ([\d ]+) base/);
  if (m) { const q = (R[m[1]] ??= [{}, {}, {}])[m[2]][m[3]] ??= {w: 0, n: 0, s: []}; q.w += +m[4]; q.n += +m[5]; q.s.push(...m[6].trim().split(/\s+/).map(Number)); }
  else if (/campaign|CAMPAIGN/.test(l)) camp.push(l); else if (/STALLED|NaN|Error/.test(l)) odd.push(l.slice(0, 300));
}
const pc = (r, a, b) => { let w = 0, n = 0; for (let i = a; i <= b; i++) if (r[i]) { w += r[i].w; n += r[i].n; } return n ? Math.round(100 * w / n) + '%' : '-'; };
console.log('| player | level | 1-10 | 11-20 | 1-20 | 21-30 | 31-40 | 21-40 |\n|---|---|---|---|---|---|---|---|');
for (const w of WHO) for (let d = 0; d < 3; d++) if (R[w]) console.log(`| ${w} | ${D[d]} | ${[[1, 10], [11, 20], [1, 20], [21, 30], [31, 40], [21, 40]].map(q => pc(R[w][d], ...q)).join(' | ')} |`);
console.log('\nPer stage, wins in percent (median seconds)\n');
for (const w of WHO) for (let d = 0; d < 3; d++) if (R[w]) console.log(`${w} ${D[d]}: ` + Object.entries(R[w][d]).map(([L, q]) => `${L}:${Math.round(100 * q.w / q.n)}(${q.s.sort((a, b) => a - b)[q.s.length >> 1]})`).join(' '));
const t = Object.values(R).flat().flatMap(r => Object.entries(r).flatMap(([L, q]) => q.s.map(s => [s, L]))).sort((a, b) => a[0] - b[0]); if (t.length) console.log(`\nshortest ${t[0]}, longest ${t.at(-1)} (seconds, stage)`);
console.log('\n' + camp.sort().join('\n') + (odd.length ? '\n\nSTALLED OR BROKEN\n' + odd.join('\n') : '\n\nno stall, no broken number'));
