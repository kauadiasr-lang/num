/* Calibra hpMul/dmgMul dos rivais contra o bot MÉDIO (a "pessoa comum"): para cada rival, busca binária de um fator único
 * que leva a taxa de vitória média (4 estilos, mesmo equipamento do nível) até a meta da liga. Imprime os valores prontos para colar
 * em src/data/rivals.js. A relação vida:dano de cada rival (a "personalidade": tanque, canhão de vidro) é preservada.
 *   node tests/tune.js [--runs 60] [--apply] [--only marcus,selene]   (--only: calibra só esses rivais; os outros ficam como estão) */
'use strict';
const fs = require('fs'), path = require('path');
const bots = require('./bots.js'), AoB = require('./load.js'), { Game, Data: D } = AoB;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const runs = +arg('runs', 60);
// metas de vitória do bot médio por rival: rampa suave de 92% (Marcus) a 40% (Imperador); campeões ~15 pontos abaixo dos vizinhos
const TARGET = { marcus: .92, dagna: .84, kael: .76, brutus: .50, lyra: .74, thorin: .72, vex: .70, selene: .46, orgrim: .70, isolde: .68, nyx: .66, ragnar: .44, eldrin: .66, baldur: .64, zara: .62, mithras: .42, cassius: .62, morgana: .60, titan: .58, valerius: .38 };
function rate(rv) { let w = 0, n = 0; for (const style of Object.keys(bots.BUILD)) for (let i = 0; i < runs; i++) { const st = bots.heroAt(style, rv.level, 900 + i), B = bots.fight(st, rv, 'average', false); if (B.result === 'win') w++; n++; } return w / n; }
const out = {};
const only = arg('only', '') ? arg('only', '').split(',') : null;
for (const id of D.rivalOrder.filter(id => !only || only.includes(id))) {
  const rv = D.rivals[id], h0 = rv.hpMul, d0 = rv.dmgMul; let lo = 0.4, hi = 3.0;
  for (let it = 0; it < 9; it++) { const p = (lo + hi) / 2; rv.hpMul = h0 * p; rv.dmgMul = d0 * p; if (rate(rv) > TARGET[id]) lo = p; else hi = p; }   // vitória alta demais → mais forte
  const p = (lo + hi) / 2; out[id] = { hpMul: +(h0 * p).toFixed(2), dmgMul: +(d0 * p).toFixed(2) }; rv.hpMul = out[id].hpMul; rv.dmgMul = out[id].dmgMul;
  console.log(id.padEnd(9), `hp ${out[id].hpMul}  dmg ${out[id].dmgMul}  → média ${(rate(rv) * 100).toFixed(0)}% (meta ${(TARGET[id] * 100).toFixed(0)}%)`);
}
if (process.argv.includes('--apply')) {
  const file = path.join(__dirname, '../src/data/rivals.js'); let s = fs.readFileSync(file, 'utf8');
  for (const id of Object.keys(out)) { const i = s.indexOf(`rv('${id}'`), j = s.indexOf('\n  rv(', i + 5); const blk = s.slice(i, j < 0 ? s.length : j).replace(/hpMul:\s*[\d.]+/, `hpMul: ${out[id].hpMul}`).replace(/dmgMul:\s*[\d.]+/, `dmgMul: ${out[id].dmgMul}`); s = s.slice(0, i) + blk + (j < 0 ? '' : s.slice(j)); }
  fs.writeFileSync(file, s); console.log('rivals.js atualizado');
}
