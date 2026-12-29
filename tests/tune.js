/* Calibra hpMul/dmgMul dos rivais contra o bot MÉDIO (a "pessoa comum"): para cada rival, busca binária de um fator único
 * que leva a taxa de vitória média (4 estilos, equipamento e peças do nível) até a meta da liga. Imprime os valores prontos para
 * colar em src/data/rivals.js. A relação vida:dano de cada rival (a "personalidade" em SHAPE: tanque, canhão de vidro) é preservada,
 * a não ser que a luta do bot hábil passe de TURNS turnos: aí a vida desce e o dano sobe (inclinação, até 0,55) e fica a primeira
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
// ligas por cidade: 3 rivais (~60%) e o campeão (~45%) por divisão; o chefe da cidade (~42%) é a muralha da liga inteira; o
// primeiro rival de cada cidade (62%) recebe quem acabou de chegar no nível mínimo depois dos 5 níveis de fora da arena
const TARGET = { marcus: .85, dagna: .66, kael: .62, brutus: .45, lyra: .62, thorin: .60, vex: .60, selene: .45,
  dorion: .60, ione: .60, teon: .58, thalassa: .42,
  isolde: .62, faelan: .60, nyx: .60, thalion: .45, eldrin: .62, zara: .60, liriel: .60, mithras: .44, aelin: .60, nimue: .60, seraphine: .58, elare: .42,
  brokk: .62, hilda: .60, orin: .60, gunnar: .45, baldur: .62, durin: .60, freya: .60, magna: .44, cassius: .60, ravna: .60, sigrun: .58, thrain: .42,
  grishna: .62, krag: .60, ushka: .60, ragnar: .45, orgrim: .62, zagra: .60, titan: .60, mokthar: .44, morgana: .60, varg: .60, ghora: .58, urzog: .42,
  valerius: .38 };
// vitória por estilo (4 números) e a média; o piso olha o pior estilo
function rates(rv, L = rv.level) { return Object.keys(bots.BUILD).map(style => { let w = 0; for (let i = 0; i < runs; i++) { const st = bots.heroAt(style, L, 900 + i, undefined, true), B = bots.fight(st, rv, 'average', false); if (B.result === 'win') w++; } return w / runs; }); }
function rate(rv, L = rv.level) { const r = rates(rv, L); return r.reduce((a, b) => a + b, 0) / r.length; }
// piso por estilo (ligas por cidade): a média sozinha escondia muros. O Urzog dava 80% à Dança e 3% ao Predador; no nível 75 não
// há mais nível para subir, e o bot arqueiro perdeu 3.410 vezes seguidas. Agora o rival só fica mais forte enquanto a média passa da
// meta E o pior estilo passa do piso: quem tem um contra-ataque duro a um estilo fica um pouco mais fácil para os outros. Piso
// baixo (15% rival, 10% chefe, 8% a final): mais alto, a Almirante ia a 54% na média para a Dança passar de 15%
const FLOOR = id => { const r = D.rivals[id]; return r.final ? 0.08 : r.boss ? 0.10 : r.champion ? 0.12 : 0.15; };
// tamanho da luta: média de turnos do bot hábil (o que mais estica a luta) nos 4 estilos; campeões (com fase) podem durar um pouco mais
// (com as inteligências de src/game/mind.js os rivais guardam de verdade: o teto subiu de 20/24 para 24/28)
const TURNS = 24, TURNS_CHAMP = 28;
// personalidade de cada rival (vida ÷ dano) como foi desenhada; a inclinação parte SEMPRE daqui. Antes ela partia do valor atual do
// arquivo e cada rodada com --apply inclinava de novo: em duas rodadas o Baldur (tanque, 1,20) virou canhão de vidro (0,33) e o Titã
// passou a tirar 40% em quase todo golpe
const SHAPE = { marcus: 1, dagna: 1, kael: 0.90, brutus: 1.05, lyra: 0.90, thorin: 1.28, vex: 1, selene: 1.04, orgrim: 1.05, isolde: 1, nyx: 0.82,
  ragnar: 1.10, eldrin: 1, baldur: 1.20, zara: 1, mithras: 0.95, cassius: 1.05, morgana: 1, titan: 1.30, valerius: 1.09,
  dorion: 1.20, ione: 0.90, teon: 0.85, thalassa: 1.05, faelan: 0.95, thalion: 1.05, liriel: 0.90, aelin: 0.85, nimue: 0.80, seraphine: 0.85, elare: 1.0,
  brokk: 1.10, hilda: 0.95, orin: 1.0, gunnar: 1.10, durin: 1.0, freya: 1.0, magna: 1.05, ravna: 0.95, sigrun: 0.85, thrain: 1.05,
  grishna: 1.0, krag: 0.95, ushka: 0.85, zagra: 0.95, mokthar: 1.05, varg: 1.05, ghora: 1.05, urzog: 1.15 };
function turns(rv) { let t = 0, n = 0; for (const style of Object.keys(bots.BUILD)) for (let i = 0; i < Math.ceil(runs / 2); i++) { const st = bots.heroAt(style, rv.level, 900 + i, undefined, true), B = bots.fight(st, rv, 'skilled', false); t += B.round; n++; } return t / n; }
const out = {};
const only = arg('only', '') ? arg('only', '').split(',') : null;
for (const id of D.rivalOrder.filter(id => !only || only.includes(id))) {
  const rv = D.rivals[id], h0 = Math.sqrt(SHAPE[id] || 1), d0 = 1 / h0, maxT = (rv.phases && rv.phases.length) ? TURNS_CHAMP : TURNS;
  const fit = q => { let lo = 0.3, hi = 6.0; for (let it = 0; it < 11; it++) { const p = (lo + hi) / 2; rv.hpMul = h0 * p * q; rv.dmgMul = d0 * p / q; const rr = rates(rv), mean = rr.reduce((a, b) => a + b, 0) / rr.length; if (mean > TARGET[id] && Math.min(...rr) > FLOOR(id)) lo = p; else hi = p; } const p = (lo + hi) / 2; rv.hpMul = h0 * p * q; rv.dmgMul = d0 * p / q; const last = rates(rv); return { q, p, t: turns(rv), over: Math.max(0, last.reduce((a, b) => a + b, 0) / last.length - TARGET[id]) }; };   // vitória alta demais → mais forte
  // luta longa: menos vida, mais dano. Testa as inclinações em ordem e fica com a primeira que cabe no teto (ou a mais curta);
  // antes parava na primeira que não encurtava meio turno, e o ruído de uma rodada fazia o Titã ficar sem inclinação (47 turnos)
  let best = fit(1);
  // a mesma inclinação resolve o rival que ficou fácil demais por causa do piso (três estilos passeando para um não ser impossível):
  // com quem guarda de verdade a luta longa acaba com as 10 flechas do arqueiro; mais curta e mais dura, os quatro estilos se aproximam
  const cost = r => Math.max(0, r.t / maxT - 1) + 2.5 * Math.max(0, r.over - 0.06);
  for (let q = 0.9; cost(best) > 0.02 && q >= +(process.env.TILT_MIN || 0.55) - 1e-9; q = +(q - 0.07).toFixed(2)) { const r = fit(q); if (cost(r) < cost(best)) best = r; }
  out[id] = { hpMul: +(h0 * best.p * best.q).toFixed(2), dmgMul: +(d0 * best.p / best.q).toFixed(2) }; rv.hpMul = out[id].hpMul; rv.dmgMul = out[id].dmgMul;
  // no nível do rival anterior da escada: a meta da parte C é ~20% (o salto de um rival para o outro)
  const pi = D.rivalOrder.indexOf(id), pl = pi > 0 ? D.rivals[D.rivalOrder[pi - 1]].level : null;
  const rr = rates(rv);
  console.log(id.padEnd(9), `hp ${out[id].hpMul}  dmg ${out[id].dmgMul}  → média ${(rr.reduce((a, b) => a + b, 0) / rr.length * 100).toFixed(0)}% (meta ${(TARGET[id] * 100).toFixed(0)}%) pior estilo ${(Math.min(...rr) * 100).toFixed(0)}% (piso ${(FLOOR(id) * 100).toFixed(0)}%)`, pl ? `no nível ${pl} do anterior ${(rate(rv, pl) * 100).toFixed(0)}%` : '', ` turnos ${turns(rv).toFixed(1)} (teto ${maxT})`);
}
if (process.argv.includes('--apply')) {
  const file = path.join(__dirname, '../src/data/rivals.js'); let s = fs.readFileSync(file, 'utf8');
  for (const id of Object.keys(out)) { const i = s.indexOf(`rv('${id}'`), j = s.indexOf('\n  rv(', i + 5); const blk = s.slice(i, j < 0 ? s.length : j).replace(/hpMul:\s*[\d.]+/, `hpMul: ${out[id].hpMul}`).replace(/dmgMul:\s*[\d.]+/, `dmgMul: ${out[id].dmgMul}`); s = s.slice(0, i) + blk + (j < 0 ? '' : s.slice(j)); }
  fs.writeFileSync(file, s); console.log('rivals.js atualizado');
}
