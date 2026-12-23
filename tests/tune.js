/* Calibra hpMul/dmgMul dos rivais contra o bot MÉDIO (a "pessoa comum"): para cada rival, busca binária de um fator único
 * que leva a taxa de vitória média (4 estilos, equipamento e peças do nível) até a meta da liga. Imprime os valores prontos para
 * colar em src/data/rivals.js. A relação vida:dano de cada rival (a "personalidade" em SHAPE: tanque, canhão de vidro) é preservada,
 * a não ser que a luta do bot hábil passe de TURNS turnos: aí a vida desce e o dano sobe (inclinação, até 0,72) e fica a primeira
 * inclinação que cabe no teto (ou a mais curta). O teto de golpe (40% da vida) limita o quanto o dano pode subir, por isso a inclinação tem piso.
 *   node tests/tune.js [--runs 60] [--apply] [--only marcus,selene]   (--only: calibra só esses rivais; os outros ficam como estão) */
'use strict';
const fs = require('fs'), path = require('path');
const bots = require('./bots.js'), AoB = require('./load.js'), { Game, Data: D } = AoB;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const runs = +arg('runs', 60);
// metas de vitória do bot médio por rival, no nível dele (revisão das mecânicas, parte C): ~60% no nível recomendado, para o rival
// seguinte ser um salto claro (no nível em que se venceu o anterior, uns 20%). Marcus é a primeira luta do jogo e fica mais
// fácil; os campeões são a muralha da liga (~45%). Antes: rampa de 92% (Marcus) a 40% (Imperador), com os rivais 1 nível apart
const TARGET = { marcus: .85, dagna: .66, kael: .62, brutus: .45, lyra: .62, thorin: .60, vex: .60, selene: .45, orgrim: .62, isolde: .60, nyx: .60, ragnar: .44, eldrin: .62, baldur: .60, zara: .60, mithras: .43, cassius: .60, morgana: .58, titan: .58, valerius: .38 };
function rate(rv, L = rv.level) { let w = 0, n = 0; for (const style of Object.keys(bots.BUILD)) for (let i = 0; i < runs; i++) { const st = bots.heroAt(style, L, 900 + i, undefined, true), B = bots.fight(st, rv, 'average', false); if (B.result === 'win') w++; n++; } return w / n; }
// tamanho da luta: média de turnos do bot hábil (o que mais estica a luta) nos 4 estilos; campeões (com fase) podem durar um pouco mais
const TURNS = 20, TURNS_CHAMP = 24;
// personalidade de cada rival (vida ÷ dano) como foi desenhada; a inclinação parte SEMPRE daqui. Antes ela partia do valor atual do
// arquivo e cada rodada com --apply inclinava de novo: em duas rodadas o Baldur (tanque, 1,20) virou canhão de vidro (0,33) e o Titã
// passou a tirar 40% em quase todo golpe
const SHAPE = { marcus: 1, dagna: 1, kael: 0.90, brutus: 1.05, lyra: 0.90, thorin: 1.28, vex: 1, selene: 1.04, orgrim: 1.05, isolde: 1, nyx: 0.82,
  ragnar: 1.10, eldrin: 1, baldur: 1.20, zara: 1, mithras: 0.95, cassius: 1.05, morgana: 1, titan: 1.30, valerius: 1.09 };
function turns(rv) { let t = 0, n = 0; for (const style of Object.keys(bots.BUILD)) for (let i = 0; i < Math.ceil(runs / 2); i++) { const st = bots.heroAt(style, rv.level, 900 + i, undefined, true), B = bots.fight(st, rv, 'skilled', false); t += B.round; n++; } return t / n; }
const out = {};
const only = arg('only', '') ? arg('only', '').split(',') : null;
for (const id of D.rivalOrder.filter(id => !only || only.includes(id))) {
  const rv = D.rivals[id], h0 = Math.sqrt(SHAPE[id] || 1), d0 = 1 / h0, maxT = (rv.phases && rv.phases.length) ? TURNS_CHAMP : TURNS;
  const fit = q => { let lo = 0.3, hi = 6.0; for (let it = 0; it < 11; it++) { const p = (lo + hi) / 2; rv.hpMul = h0 * p * q; rv.dmgMul = d0 * p / q; if (rate(rv) > TARGET[id]) lo = p; else hi = p; } const p = (lo + hi) / 2; rv.hpMul = h0 * p * q; rv.dmgMul = d0 * p / q; return { q, p, t: turns(rv) }; };   // vitória alta demais → mais forte
  // luta longa: menos vida, mais dano. Testa as inclinações em ordem e fica com a primeira que cabe no teto (ou a mais curta);
  // antes parava na primeira que não encurtava meio turno, e o ruído de uma rodada fazia o Titã ficar sem inclinação (47 turnos)
  let best = fit(1);
  for (let q = 0.9; best.t > maxT && q >= +(process.env.TILT_MIN || 0.72) - 1e-9; q = +(q - 0.07).toFixed(2)) { const r = fit(q); if (r.t < best.t) best = r; }
  out[id] = { hpMul: +(h0 * best.p * best.q).toFixed(2), dmgMul: +(d0 * best.p / best.q).toFixed(2) }; rv.hpMul = out[id].hpMul; rv.dmgMul = out[id].dmgMul;
  // no nível do rival anterior da escada: a meta da parte C é ~20% (o salto de um rival para o outro)
  const pi = D.rivalOrder.indexOf(id), pl = pi > 0 ? D.rivals[D.rivalOrder[pi - 1]].level : null;
  console.log(id.padEnd(9), `hp ${out[id].hpMul}  dmg ${out[id].dmgMul}  → média ${(rate(rv) * 100).toFixed(0)}% (meta ${(TARGET[id] * 100).toFixed(0)}%)`, pl ? `no nível ${pl} do anterior ${(rate(rv, pl) * 100).toFixed(0)}%` : '', ` turnos ${turns(rv).toFixed(1)} (teto ${maxT})`);
}
if (process.argv.includes('--apply')) {
  const file = path.join(__dirname, '../src/data/rivals.js'); let s = fs.readFileSync(file, 'utf8');
  for (const id of Object.keys(out)) { const i = s.indexOf(`rv('${id}'`), j = s.indexOf('\n  rv(', i + 5); const blk = s.slice(i, j < 0 ? s.length : j).replace(/hpMul:\s*[\d.]+/, `hpMul: ${out[id].hpMul}`).replace(/dmgMul:\s*[\d.]+/, `dmgMul: ${out[id].dmgMul}`); s = s.slice(0, i) + blk + (j < 0 ? '' : s.slice(j)); }
  fs.writeFileSync(file, s); console.log('rivals.js atualizado');
}
