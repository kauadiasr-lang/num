/* Bots de balanceamento — jogam o jogo REAL (mesmas regras do navegador) com três níveis de habilidade.
 *   node tests/bots.js                      resumo rápido (várias sementes, 4 estilos, 3 bots)
 *   node tests/bots.js --bot skilled --style danca --runs 20 --verbose
 * Os números daqui sustentam as faixas de dificuldade em tests/verify.js e a tabela do SPEC.md. */
'use strict';
const AoB = require('./load.js'); const { Game, Data: D } = AoB, C = Game.Combat;

const BUILD = {
  colosso:  { alloc: { for: 4, agi: 1, int: 0, def: 2, pre: 0, sor: 1 }, weights: { for: 4, def: 3, agi: 2, pre: 1, sor: 1, int: 0 }, weapons: ['fist'], body: 'medium', shield: false },
  danca:    { alloc: { for: 1, agi: 4, int: 0, def: 1, pre: 1, sor: 1 }, weights: { agi: 4, pre: 3, for: 2, def: 2, sor: 1, int: 0 }, weapons: ['dagger', 'sword'], body: 'light', shield: false },
  muralha:  { alloc: { for: 2, agi: 0, int: 0, def: 4, pre: 1, sor: 1 }, weights: { def: 4, for: 3, pre: 2, agi: 1, sor: 1, int: 0 }, weapons: ['sword', 'axe'], body: 'heavy', shield: true },
  predador: { alloc: { for: 0, agi: 2, int: 0, def: 1, pre: 4, sor: 1 }, weights: { pre: 4, agi: 3, def: 2, for: 1, sor: 1, int: 0 }, weapons: ['bow'], body: 'light', shield: false },
};
const ORIGIN_OF = { colosso: 'orc', danca: 'humano', muralha: 'anao', predador: 'elfo' };
// peças dos espaços novos que cada estilo compra (a escolha que um jogador do estilo faria; os bots não trocam de peça)
const PIECES = {
  colosso:  { hands: 'manoplas', legs: 'grevas', feet: 'sandalias', ranged: 'dardos' },
  danca:    { hands: 'esgrima', legs: 'calcas', feet: 'sandalias', ranged: 'facas' },
  muralha:  { hands: 'bracadeiras', legs: 'saiote', feet: 'cravadas', ranged: 'funda' },
  predador: { hands: 'tiro', legs: 'calcas', feet: 'areia', ranged: 'rede' },
};
// arremessar: a rede quando o rival ainda está solto e na distância certa; o resto quando o golpe não alcança E um avanço também
// não alcançaria (medido: jogar facas em vez de dar um passo derrubava a Dança de 61% para 29% contra o lanceiro Vex)
function wantThrow(B, p, opts) {
  const th = opts.find(o => o.type === 'throw' && o.ok); if (!th || B.e.charging) return false;
  const T = p.d.thr, d = C.dist(B), W = p.d.range, pinned = Object.keys(B.e.status).some(id => D.statuses[id] && D.statuses[id].pin), melee = W[1] <= 2;
  // a rede: quem luta de perto prende o rival que foge quando um passo já o alcançaria (prende, avança, ele não escapa); a maga
  // a 5 casas ataca parada, prender não adianta (medido: Muralha contra a Nyx 91% -> 73%). Quem luta de longe prende quem chega.
  if (T.kind === 'rede') return !pinned && (melee ? d >= 2 && B.e.d.range[1] > 2 && d - p.d.moveAdv <= W[1] : d <= 2);
  const stuck = Object.keys(p.status).some(id => D.statuses[id] && D.statuses[id].pin);
  const after = Math.max(1, d - p.d.moveAdv), stepIn = C.canAdvance(B) && !stuck && after >= W[0] && after <= W[1];
  // contra quem luta de longe (alcance > 2), chegar perto vale mais que o arremesso; só arremessa se não consegue avançar
  // (medido: o Colosso jogava pilos a 5 casas da Nyx, dentro das magias dela, e caía de 95% para 75%)
  const foeFar = B.e.d.range[1] > 2, cantClose = stuck || !C.canAdvance(B);
  return !C.strikeLegal(B, p).ok && !stepIn && (!foeFar || cantClose);
}

// ---------- decisão de combate por nível de habilidade ----------
function hpr(f) { return f.hp / f.d.hpMax; }
// a poção também passa pelas opções do motor: numa prova sem itens (Mestre do Fosso) ela fica travada, como na interface
function bestPotion(f, B) { const opts = B ? C.options(B, f) : null; for (const id of ['pot_hp_l', 'pot_hp_m', 'pot_hp_s']) if (f.bag[id] > 0 && (!opts || opts.some(o => o.type === 'item' && o.id === id && o.ok))) return id; return null; }
function inReach(B, f, range) { const d = C.dist(B); return d >= range[0] && d <= range[1]; }
// arma secundária (#116): o arco da mão ficou sem flecha e há outra nas costas — trocar (a tela grita "Sem flechas!"; até o descuidado vê)
function wantSwap(B, p, opts) { const sw = opts.find(o => o.type === 'swap' && o.ok); return !!sw && (sw.pickup || (p.dry && p.ammo && p.ammo.a !== 0 && !B.e.charging)); }   // as costas vazias também: trocar porrete por porrete só perde turno

// MARLENIOLTZ I (src/game/ltz.js): as armas avisam um turno antes, e a tela diz o que fazer. O hábil quase sempre obedece, o médio
// às vezes, o descuidado nunca lê. Entre duas saídas, cada um escolhe a que deixa a própria arma no alcance.
function bladeMove(B, p, ok, care) {
  if (!Game.bladesAnswer) return null; const go = Game.bladesAnswer(B).filter(t => ok(t)); if (!go.length || !B.rng.chance(care)) return null;
  const d = C.dist(B), W = p.d.range, after = { advance: Math.max(1, d - p.d.moveAdv), retreat: d + Math.min(p.d.moveRet, p.pos), guard: d }, miss = t => { const x = after[t]; return x < W[0] ? W[0] - x : x > W[1] ? x - W[1] : 0; };
  go.sort((a, b) => miss(a) - miss(b)); return { type: go[0], id: go[0] };
}
// a assinatura do chefe (src/game/signatures.js, #118): o selo diz o que fazer. O hábil quase sempre responde, o médio metade das vezes,
// o descuidado nunca lê. Só sorteia quando há o que responder, para não mexer na sorte das lutas sem assinatura.
function sigMove(B, p, ok, care) {
  const e = B.e, S = e.status, d = C.dist(B), W = p.d.range, ch = e.charging && e.charging.skill, ranged = ['bow', 'xbow'].includes(p.d.W.cls);
  const act = t => (ok(t) ? { type: t, id: t } : null), guardOnce = () => { if (p.flags.botG || !ok('guard')) return null; p.flags.botG = true; return { type: 'guard', id: 'guard' }; };
  let go = null;
  const m = (B.marks || []).find(x => Math.abs(p.pos - x.cell) <= (x.kind === 'barril' ? 1 : 0));
  if (m) {      // sair da marca: o passo que leva mais longe dela
    const to = { advance: Math.min(e.pos - 1, p.pos + p.d.moveAdv), retreat: Math.max(0, p.pos - p.d.moveRet) };
    const way = ['advance', 'retreat'].filter(t => ok(t) && Math.abs(to[t] - m.cell) > Math.abs(p.pos - m.cell)).sort((a, b) => Math.abs(to[b] - m.cell) - Math.abs(to[a] - m.cell))[0];
    go = () => act(way) || (ok('skill', 'fuga') ? { type: 'skill', id: 'fuga' } : null);
  } else if (ch === 'sg_abalo' && d > 1 && d - p.d.moveAdv <= 1) go = () => act('advance');
  else if (ch === 'sg_reforja' && ok('strike')) go = () => {
    let best = { type: 'strike', id: 'strike' }, mult = 1;
    for (const o of C.options(B, p)) { if (o.type !== 'skill' || !o.ok) continue; const sk = D.skills[o.id], v = (sk.mult || 0) * (sk.hits || 1); if ((sk.kind === 'attack' || sk.kind === 'cast') && !sk.special && v > mult) { mult = v; best = { type: 'skill', id: o.id }; } }
    return best;
  };
  else if ((S.sg_emboscada || S.sg_ferro) && d <= e.d.range[1] + 1) go = guardOnce;
  else if (S.sg_brasa && d <= 2 && !ranged && p.d.W.cls !== 'staff' && hpr(p) < 0.7) go = () => guardOnce() || act('hold');
  else if (S.sg_espelho && ranged && d >= 2 && ok('strike')) go = () => ({ type: 'strike', id: 'strike' });      // a flecha mais barata quebra o Espelho
  else if (S.sg_ossos && p.status.bleed && ok('item', 'antidote')) go = () => ({ type: 'item', id: 'antidote' });
  if (!go || !B.rng.chance(care)) return null;
  return go();
}
function chooseSkilled(B) {
  const p = B.p, e = B.e, opts = C.options(B, p), ok = (t, id) => opts.find(o => o.type === t && (id === undefined || o.id === id) && o.ok);
  const d = C.dist(B), W = p.d.range;
  const bl = bladeMove(B, p, ok, 0.93); if (bl) return bl;
  const sg = sigMove(B, p, ok, 0.92); if (sg) return sg;
  // 1) golpe pesado a caminho: sair do alcance (grátis) ou guardar; o jogador hábil nunca troca golpe com carga de graça
  if (e.charging) {
    const sk = D.skills[e.charging.skill], r = C.skillRange(e, sk);
    // com manoplas (Na Brecha) o hábil troca golpe enquanto tem vida para pagar o pesado: o golpe dele não erra e bate mais
    if (p.d.m.breach && ok('strike') && hpr(p) >= 0.5 && e.d.atk * sk.mult * (sk.hits || 1) < p.hp * 0.35) return { type: 'strike', id: 'strike' };
    // o recuo de verdade: a borda limita o passo; na borda o mesmo botão empurra e o rival volta Game.SHOVE casas
    const rt = ok('retreat'), gain = rt ? (rt.shove ? Game.SHOVE : Math.min(p.d.moveRet, p.pos)) : 0;
    if (!sk.dash && rt && d + gain > r[1]) return { type: 'retreat', id: 'retreat' };
    if (hpr(p) < 0.7 || e.d.atk * sk.mult * (sk.hits || 1) > p.hp * 0.25) { if (ok('guard')) return { type: 'guard', id: 'guard' }; }
    else if (ok('skill', 'bash') && p.mp >= 10) return { type: 'skill', id: 'bash' };
  }
  // 2) cura
  // queimando ou sangrando, o hábil cura mais cedo: a marca tira vida no começo do turno e um feitiço vem junto (medido: com
  // sandálias a Dança chegava ao alcance da Nyx um turno antes, atacava com 48% queimando e morria, 88% -> 25%)
  if (hpr(p) < ((p.status.burn || p.status.bleed) ? 0.5 : 0.38)) { const pot = bestPotion(p, B); if (pot) return { type: 'item', id: pot }; if (ok('skill', 'mend')) return { type: 'skill', id: 'mend' }; }
  if (p.status.bleed && p.bag.antidote > 0 && hpr(p) < 0.6 && ok('item', 'antidote')) return { type: 'item', id: 'antidote' };
  if (wantSwap(B, p, opts)) return { type: 'swap', id: 'swap' };
  // 2b) a guarda de quem tem Revide (Inteligente para cima, src/game/mind.js): o hábil não bate nela. Passa por baixo (Finta e o que
  // ignora guarda), aproveita o turno livre para beber, ou se guarda; e guarda também o golpe que vem com o Revide pronto
  const minded = e.mind && Game.MIND[e.mind].revide;
  if (minded && e.guard) {
    const by = opts.find(o => o.type === 'skill' && o.ok && D.skills[o.id].ignoresGuard && ['attack', 'cast'].includes(D.skills[o.id].kind)); if (by) return { type: 'skill', id: by.id };
    if (hpr(p) < 0.55) { const pot = bestPotion(p, B); if (pot) return { type: 'item', id: pot }; }
    for (const id of ['warcry', 'arcane_shield', 'set_trap']) if (ok('skill', id)) return { type: 'skill', id };
    if (!p.flags.botG && B.rng.chance(0.75)) { p.flags.botG = true; return d <= e.d.range[1] + 1 ? { type: 'guard', id: 'guard' } : { type: 'hold', id: 'hold' }; }        // nunca dois turnos seguidos: os dois de guarda era luta parada
  }
  if (minded && e.status.revide && !p.flags.botG && d <= e.d.range[1] && B.rng.chance(0.6)) { p.flags.botG = true; return { type: 'guard', id: 'guard' }; }
  const rested = p.flags.botG; p.flags.botG = false;
  // 3) assinatura do estilo
  const S = D.styles[p.style];
  if (S) {
    const sig = ok('skill', S.signature);
    const need = { colosso: 5, danca: 5, muralha: 4, predador: 5 }[p.style];
    if (sig && p.res >= need) return { type: 'skill', id: S.signature };
  }
  // 4) estilos que constroem recurso com uma ação específica
  if (p.style === 'muralha' && p.res < 4 && !rested && d <= e.d.range[1] + 1 && !e.charging && C.strikeLegal(B, p).ok && p.hp > p.d.hpMax * 0.4 && B.rng.chance(minded ? 0.2 : 0.4)) return { type: 'guard', id: 'guard' };
  if (p.style === 'predador' && !B.blades && ok('skill', 'set_trap') && !B.traps.some(t => t.side === 'p') && d >= 3 && d <= 6) return { type: 'skill', id: 'set_trap' };      // (MARLENIOLTZ quase não anda: armadilha contra ele é turno perdido) armadilha antes de o rival fechar a distância
  if (p.style === 'predador' && p.res < 3 && d >= 6 && p.hp > p.d.hpMax * 0.5 && ok('hold')) return { type: 'hold', id: 'hold' };
  // feitiços básicos (#117): recarrega a aljava seca; de arco e colado, foge; de perto e longe demais para andar, salta em quem atira
  const bowNow = !p.d.W.dry && (p.d.W.cls === 'bow' || p.d.W.cls === 'xbow'), eShoots = !e.d.W.dry && (e.d.W.cls === 'bow' || e.d.W.cls === 'xbow');
  if (p.dry && ok('skill', 'recarregar')) return { type: 'skill', id: 'recarregar' };
  if (bowNow && d < W[0] && ok('skill', 'fuga')) return { type: 'skill', id: 'fuga' };     // abre pelo menos FUGA_GAP casas: o tiro volta a sair
  if (!bowNow && eShoots && d - p.d.moveAdv > W[1] && ok('skill', 'salto')) return { type: 'skill', id: 'salto' };
  // 5) posição: precisa de alcance (antes, um arremesso se ele vale a pena)
  if (wantThrow(B, p, opts)) return { type: 'throw', id: 'throw' };
  const strike = ok('strike');
  if (!strike) {
    if (d < W[0] && ok('retreat')) return { type: 'retreat', id: 'retreat' };
    if (d > W[1] && ok('advance')) return { type: 'advance', id: 'advance' };
    for (const o of opts) if (o.type === 'skill' && o.ok && !o.basic && D.skills[o.id].kind !== 'heal') return { type: 'skill', id: o.id };
    return { type: ok('retreat') ? 'retreat' : 'guard', id: ok('retreat') ? 'retreat' : 'guard' };
  }
  // colar em quem luta de longe: se a arma alcança a 1 casa e as magias/habilidades do rival não, o hábil fecha a distância
  // (medido: com sandálias a Dança parava a 2 casas da Nyx, dentro da Bola de Fogo, e caía de 88% para 25%)
  if (W[0] <= 1 && d === 2 && ok('advance') && !e.charging) {
    const far = e.skills.filter(id => { const sk = D.skills[id]; return sk && (sk.kind === 'cast' || sk.kind === 'attack') && C.skillRange(e, sk)[0] >= 2; }).length;
    if (far >= 2) return { type: 'advance', id: 'advance' };
  }
  // arco/lança: manter distância ideal em vez de colar
  if ((p.d.W.cls === 'bow' || p.d.W.cls === 'spear') && d < W[0] && (p.pos >= 2 || (ok('retreat') || {}).shove) && ok('retreat') && !e.charging) return { type: 'retreat', id: 'retreat' };   // atira, recua, atira; encostado na borda, chuta
  // 6) habilidades de dano: a de maior multiplicador disponível, se o mana permitir
  let best = null, bs = 1.0;
  for (const o of opts) if (o.type === 'skill' && o.ok) { const sk = D.skills[o.id]; if (sk.kind !== 'attack' && sk.kind !== 'cast') continue; if (sk.special) continue; const s = sk.mult * (sk.hits || 1) * (sk.status.length ? 1.15 : 1); if (s > bs && p.mp >= (sk.cost.mp || 0) + 4) { bs = s; best = o; } }
  // o Gladiador e o Boss decoram (src/game/mind.js): se a tela marca o golpe como decorado, o hábil troca
  if (Game.mindReads(B, best ? { type: 'skill', id: best.id } : { type: 'strike', id: 'strike' })) {
    const alt = opts.filter(o => o.ok && !D.skills[o.id]?.special && (o.type === 'strike' || (o.type === 'skill' && ['attack', 'cast'].includes(D.skills[o.id].kind) && (p.mp >= (D.skills[o.id].cost.mp || 0)))) && !Game.mindReads(B, o));
    if (alt.length) return { type: alt[0].type, id: alt[0].id };
    if (B.rng.chance(0.6)) return { type: 'guard', id: 'guard' };
  }
  if (best && B.rng.chance(0.85)) return { type: 'skill', id: best.id };
  if (e.guard && ok('skill', 'feint')) return { type: 'skill', id: 'feint' };
  return { type: 'strike', id: 'strike' };
}
function chooseAverage(B) {
  const p = B.p, e = B.e, opts = C.options(B, p), ok = (t, id) => opts.find(o => o.type === t && (id === undefined || o.id === id) && o.ok), d = C.dist(B);
  const bl = bladeMove(B, p, ok, 0.6); if (bl) return bl;
  const sg = sigMove(B, p, ok, 0.5); if (sg) return sg;
  if (hpr(p) < 0.25) { const pot = bestPotion(p, B); if (pot) return { type: 'item', id: pot }; }
  if (e.charging && B.rng.chance(0.5)) return { type: 'guard', id: 'guard' };
  if (wantSwap(B, p, opts) && B.rng.chance(0.7)) return { type: 'swap', id: 'swap' };
  if (p.dry && ok('skill', 'recarregar') && B.rng.chance(0.6)) return { type: 'skill', id: 'recarregar' };
  const S = D.styles[p.style]; if (S && ok('skill', S.signature) && p.res >= 4 && B.rng.chance(0.7)) return { type: 'skill', id: S.signature };
  if (ok('strike')) { if (B.rng.chance(0.3)) { const sk = opts.filter(o => o.type === 'skill' && o.ok && !D.skills[o.id].special && ['attack', 'cast'].includes(D.skills[o.id].kind)); if (sk.length) return { type: 'skill', id: B.rng.pick(sk).id }; } if (B.rng.chance(0.12) && ok('guard')) return { type: 'guard', id: 'guard' }; return { type: 'strike', id: 'strike' }; }
  if (wantThrow(B, p, opts) && B.rng.chance(0.5)) return { type: 'throw', id: 'throw' };
  if (d < p.d.range[0] && ok('retreat') && B.rng.chance(0.6)) return { type: 'retreat', id: 'retreat' };
  if (ok('advance')) return { type: 'advance', id: 'advance' };
  return { type: 'guard', id: 'guard' };
}
function chooseCareless(B) {
  const p = B.p, opts = C.options(B, p), ok = (t, id) => opts.find(o => o.type === t && (id === undefined || o.id === id) && o.ok), d = C.dist(B);
  if (hpr(p) < 0.12 && bestPotion(p, B) && B.rng.chance(0.5)) return { type: 'item', id: bestPotion(p, B) };
  if (wantSwap(B, p, opts) && B.rng.chance(0.4)) return { type: 'swap', id: 'swap' };
  if (ok('strike')) return { type: 'strike', id: 'strike' };
  if (d < p.d.range[0] && ok('retreat')) return { type: 'retreat', id: 'retreat' };
  if (ok('advance')) return { type: 'advance', id: 'advance' };
  return { type: 'guard', id: 'guard' };
}
const BOTS = { skilled: chooseSkilled, average: chooseAverage, careless: chooseCareless };

// ---------- uma luta ----------
// regras de prova (src/game/combat.js: trialOf) travam guarda, recuo, habilidades ou itens: o bot que escolheu algo travado
// faz o que a interface deixaria (golpe, avançar ou segurar). Fora das provas toda escolha dos bots já é legal — nada muda.
function legalOr(B, a) {
  const opts = C.options(B, B.p), ok = (t, id) => opts.some(o => o.type === t && (id === undefined || o.id === id) && o.ok);
  if (ok(a.type, a.id)) return a;
  if (ok('strike')) return { type: 'strike', id: 'strike' };
  if (ok('advance')) return { type: 'advance', id: 'advance' };
  return { type: 'hold', id: 'hold' };
}
function fight(state, foeDef, botName, assist) {
  const hero = Game.fighterFromHero(state.hero), foe = Game.foeFighter(state, foeDef), choose = BOTS[botName];
  if (foeDef.cave) Game.cavePrepare(hero, foeDef);          // covil: a regra do lugar, como a cena de luta faz
  const B = C.create({ hero, foe, seed: Game.nextFightSeed(state), assist, foeDef });
  C.begin(B); C.advance(B); let n = 0;
  while (!B.over) { if (++n > 400) throw new Error('luta sem fim'); C.step(B, legalOr(B, choose(B))); }
  Game.commitBag(state.hero, hero);
  return B;
}

// ---------- gestão do herói pelo bot (compra, atributos, estilo) ----------
// descanso (src/game/vitals.js: a vida fica de uma luta para a outra), como um jogador faria: antes de um RIVAL da escada, quem não
// é descuidado se cura de tudo (quarto se tiver ouro; sem ouro, noites no salão até 80%); antes de um duelo rápido só deita se
// estiver abaixo da metade ou bem cansado, e bebe uma poção pequena se sobrar. O descuidado deita quando a barra fica abaixo
// de 60% ou com a fadiga em 2: a tela de derrota diz "você entrou com X% da vida" e o aviso da arena
// aparece, então até quem não presta atenção aprende depois de algumas derrotas.
function rest(state, botName, rival) {
  const hero = state.hero, cost = Game.roomCost(hero), hp = () => Game.hpf(hero), fat = () => Game.fatigue(hero);
  const need = botName === 'careless' ? hp() < 0.6 || fat() >= 2 : rival ? hp() < 0.95 || fat() > 0 : hp() < 0.55 || fat() >= 2;
  if (!need) { if (botName !== 'careless' && hp() < 0.8 && (hero.inventory.pot_hp_s || 0) > 1) Game.drinkOutside(state, 'pot_hp_s'); return; }
  if (hero.gold >= cost * (botName === 'careless' ? 3 : 1)) { hero.gold -= cost; Game.sleepUntilMorning(state, 'room'); return; }
  const more = () => (botName === 'careless' ? hp() < 0.6 : hp() < 0.8 || fat() > 0);       // noites seguidas na rua até a barra sair do vermelho
  for (let n = 0; n < 3 && (n === 0 || more()); n++) { if (botName !== 'careless' && hero.gold > 0) Game.bankDeposit(state, hero.gold); Game.sleepUntilMorning(state, 'street'); }
}
function manage(state, style, botName) {
  const hero = state.hero, B = BUILD[style];
  if (hero.bank && hero.bank.gold) Game.bankWithdraw(state, hero.bank.gold);      // o que ficou guardado para dormir na rua volta para as compras
  // o atributo de maior peso que ainda cabe no teto (Game.attrMax); antes o laço parava no primeiro teto e os pontos sobravam
  while (hero.unspent > 0) { const ks = D.attrs.filter(a => (B.weights[a] || 0) > 0 && hero.attrs[a] < Game.attrMax(hero.level)).sort((a, b) => B.weights[b] / (hero.attrs[b] + 3) - B.weights[a] / (hero.attrs[a] + 3)); if (!ks.length || !Game.spendAttr(hero, ks[0])) break; }
  if (botName !== 'careless') for (const n of D.styles[style].tree) Game.learnNode(hero, n.id);
  else for (const n of D.styles[style].tree.slice(0, 2)) Game.learnNode(hero, n.id);
  // compras: melhor peça acessível por espaço, mantendo reserva para poções
  const reserve = botName === 'careless' ? 0 : 70;
  const buyBest = (shop, slot, pred) => {
    const stock = Game.shopStock(state, shop).filter(s => D.items[s.id].slot === slot && pred(D.items[s.id])); stock.sort((a, b) => D.items[b.id].tier - D.items[a.id].tier);
    for (const s of stock) { const cur = D.item(hero.equipment[slot]), it = D.items[s.id]; if ((cur ? cur.tier : -1) >= it.tier) break; if (hero.gold - s.price >= reserve && Game.buy(state, s.id, s.price)) { Game.equip(hero, s.id); break; } }
  };
  const oldW = hero.equipment.weapon;
  buyBest('smith', 'weapon', it => B.weapons.includes(it.cls));
  // o Predador guarda o arco velho nas costas quando compra um novo (a secundária dele é o segundo arco)
  if (!NO_ALT && style === 'predador' && oldW && oldW !== hero.equipment.weapon && D.altOk(D.item(oldW)) && hero.bag.includes(oldW)) {
    const cur = D.item(hero.equipment.alt); if (!cur || cur.tier < D.item(oldW).tier) Game.equip(hero, oldW, 'alt');
  }
  buyBest('armorer', 'body', it => it.kind === B.body || it.tier > 1);
  buyBest('armorer', 'head', () => true);
  if (B.shield) buyBest('armorer', 'offhand', it => it.kind === 'shield');
  if (style === 'colosso' && hero.equipment.weapon && D.items[hero.equipment.weapon].cls !== 'fist') { /* mantém arma inicial até comprar punhos */ }
  const PC = PIECES[style], SHOP = { hands: 'armorer', legs: 'armorer', feet: 'armorer', ranged: 'smith' };
  if (botName !== 'careless') { for (const id of ['pot_hp_s', 'pot_hp_m', 'pot_hp_l']) { const lg = Game.openTier(state); const want = id === 'pot_hp_s' ? (lg < 2 ? 4 : 1) : id === 'pot_hp_m' ? (lg >= 1 && lg < 3 ? 4 : 1) : (lg >= 2 ? 4 : 0); while ((hero.inventory[id] || 0) < want && hero.gold - D.consumables[id].price >= 30) Game.buy(state, id, D.consumables[id].price); } }
  // peças por último, e nunca de nível acima da arma/armadura/elmo: o ouro vai primeiro no equipamento principal (medido: comprando
  // tudo o que aparecia, o Colosso médio terminava 11 de 18 campanhas em vez de 14 — a arma do nível seguinte chegava tarde)
  const mainT = Math.min(...['weapon', 'body', 'head'].map(k => (D.item(hero.equipment[k]) || { tier: style === 'colosso' && k === 'weapon' ? 0 : -1 }).tier));
  if (!process.env.AOB_NOBUY) for (const sl in PC) buyBest(SHOP[sl], sl, it => it.kind === PC[sl] && it.tier <= mainT);
}

// ---------- campanha completa ----------
// ---------- fontes fora da arena (src/game/side.js), com --side: o que uma pessoa faria entre uma luta e outra ----------
// O bot treina com o mestre se sobra ouro, faz os bicos do dia (acertos pela habilidade), caça o procurado da semana de noite e
// entra no torneio da semana com a vida cheia. A experiência de cada fonte vai para log.side.xp, para a conta de quanto cada uma rende.
const JOB_HITS = { skilled: [4, 5], average: [2, 4], careless: [0, 2] };
const totalXp = h => { let n = h.xp; for (let l = 1; l < h.level; l++) n += Game.xpToNext(l); return n; };
function sideWork(state, botName, log, opt) {
  const h = state.hero, sd = log.side, r = AoB.makeRng(AoB.hashStr(`${state.seed}|${state.world.day}|${log.fights}|side`) >>> 0 || 1);
  const count = (k, fn) => { const x0 = totalXp(h), out = fn(); sd.xp[k] += totalXp(h) - x0; if (out) sd.n[k]++; return out; };
  const reserve = Game.roomCost(h) * 2 + (botName === 'careless' ? 0 : 3 * D.consumables.pot_hp_s.price);
  // torneio: uma vez por semana, com a vida cheia; entre as lutas, uma poção se estiver baixo (quem não é descuidado)
  const tc = Game.tourCheck(state);
  if (tc.ok && !tc.resume && h.gold >= tc.T.fee + reserve && botName !== 'careless') {
    rest(state, botName, true);
    count('tour', () => { let f = Game.tourStart(state), won = false;
      while (f) { const B = fight(state, f, botName, opt.assist), rw = Game.applyFightResult(state, B, f, B.result, opt.assist); log.fights++; log.side.fights++;
        if (!rw.tour || !rw.tour.next) { won = !!(rw.tour && rw.tour.won); break; }
        if (Game.hpf(h) < 0.6 && (h.inventory.pot_hp_m || h.inventory.pot_hp_s)) Game.drinkOutside(state, h.inventory.pot_hp_m ? 'pot_hp_m' : 'pot_hp_s');
        f = rw.tour.next; }
      return won; });
  }
  // cartaz: aceita e caça de noite (2 níveis acima: o descuidado não arrisca)
  const W = Game.wantedOf(state);
  if (botName !== 'careless' && W.st !== 'done') {
    if (W.st === 'open') Game.wantedAccept(state);
    rest(state, botName, true);
    const t = state.world.time; if (t >= 6 && t < 20) Game.advanceTime(state, 20 - t);
    count('wanted', () => { const f = Game.wantedOf(state).foe, B = fight(state, f, botName, opt.assist), rw = Game.applyFightResult(state, B, f, B.result, opt.assist); log.fights++; log.side.fights++; return !!rw.wanted; });
  }
  // covis trancados (src/game/unlocks.js): antes do covil, a missão que abre os que já têm nível
  unlockWork(state, botName, log, opt, r, count);
  // covil da semana (src/game/cave.js): o da estrada que a viagem da semana cruza (gira entre as terras). Entra descansado, a vida
  // vai de uma sala para a outra; quem não é descuidado bebe uma poção entre as salas se estiver abaixo da metade. Perdeu: sai e
  // volta noutra hora (a sala vencida fica limpa). Chefe vencido: abre o baú.
  const cid = D.caveOrder[Game.weekOf(state.world.day) % D.caveOrder.length];
  if (Game.caveUnlocked(state, cid) && Game.caveOpen(state, cid)) {        // trancado: só depois da missão (unlockWork)
    rest(state, botName, botName !== 'careless');
    count('cave', () => { const c = Game.caveEnter(state, cid);
      while (c.room < Game.CAVE.ROOMS) {
        const f = Game.caveFoe(state, cid, c.room), B = fight(state, f, botName, opt.assist); Game.applyFightResult(state, B, f, B.result, opt.assist); log.fights++; log.side.fights++;
        if (B.result !== 'win') return false;
        if (botName !== 'careless' && Game.hpf(h) < 0.5 && (h.inventory.pot_hp_m || h.inventory.pot_hp_s)) Game.drinkOutside(state, h.inventory.pot_hp_m ? 'pot_hp_m' : 'pot_hp_s');
      }
      return !!Game.caveChest(state, cid); });
  }
  // treino: se o ouro sobra depois da reserva
  if (Game.trainCheck(state).ok && h.gold >= Game.SIDE.trainCost(h.level) + reserve) count('train', () => !!Game.train(state));
  // bicos: de dia, até 2
  for (let k = 0; k < 2; k++) { if (!Game.jobCheck(state).ok) break; const [lo, hi] = JOB_HITS[botName] || JOB_HITS.average; count('job', () => !!Game.jobDone(state, r.int(lo, hi))); }
}

// covis trancados (src/game/unlocks.js): a missão de cada covil, assim que o bot tem o nível dela. Aceitar e entregar pedem a taverna
// de uma cidade: o bot "passa lá" (a caminhada da missão é contada à parte no modelo de tempo). Os minijogos acertam com a chance da
// mão do bot (armadilha: parar o ponteiro na faixa; furtividade: andar só de costas para a sentinela) e cada erro custa o que custa
// na cena: vida na armadilha, a luta com a sentinela e o dia perdido na furtividade. O vigia da enseada: paga se o ouro sobra, senão luta.
const UNL_HAND = { skilled: 0.8, average: 0.6, careless: 0.35 }, UNL_SNEAK = { skilled: 0.85, average: 0.65, careless: 0.4 };
function unlockWork(state, botName, log, opt, r, count) {
  const h = state.hero, home = state.world.city, U = log.unlock = log.unlock || { day: {}, tries: {}, fights: 0 };
  const at = (city, fn) => { state.world.city = city; try { return fn(); } finally { state.world.city = home; } };
  const duel = f => { rest(state, botName, true); const B = fight(state, f, botName, opt.assist); Game.applyFightResult(state, B, f, B.result, opt.assist); log.fights++; log.side.fights++; U.fights++; return B.result === 'win'; };
  const reserve = Game.roomCost(h) * 2 + (botName === 'careless' ? 0 : 3 * D.consumables.pot_hp_s.price);
  for (const id of D.unlockOrder) {
    const Q = D.unlocks[id]; if (Game.caveUnlocked(state, id) || h.level < Q.minLevel) continue;
    if (!Game.unlockOf(state, id)) at(Q.city, () => Game.unlockAccept(state, id));
    U.tries[id] = (U.tries[id] || 0) + 1;
    for (let guard = 0; guard < 12 && !Game.caveUnlocked(state, id); guard++) {
      const S = Game.unlockStep(state, id), u = Game.unlockOf(state, id); if (!S) break;
      if (S.kind === 'cove') {
        const t = state.world.time; if (!Game.isNightAt(t)) Game.advanceTime(state, (20 - t + 24) % 24);
        if (botName !== 'careless' && h.gold >= Game.unlockToll(state) + reserve) Game.unlockPayToll(state);
        else if (!duel(Game.unlockFoe(state, id, 'cove'))) break;
      } else if (S.kind === 'stones') { for (const k of ['costa', 'meio', 'floresta']) Game.unlockStone(state, k); }
      else if (S.kind === 'traps') { for (let i = 0; i < S.traps.length; i++) { let n = 0; while (!u.got.includes(i) && u.s === 0 && n++ < 20) { if (Game.hpf(h) < 0.3) rest(state, botName, true); Game.unlockTrap(state, i, r.chance(UNL_HAND[botName] - 0.1 * i)); } } }   // cada armadilha, faixa menor
      else if (S.kind === 'camp') { if (!duel(Game.unlockFoe(state, id, 'camp'))) break; }
      else if (S.kind === 'carry') { if (u.carry && !duel(Game.unlockFoe(state, id, 'ambush'))) break; at(Q.city, () => Game.unlockDeliver(state)); }
      else if (S.kind === 'sneak') {
        if (!Game.unlockSleeperHere(state)) break;                                      // visto hoje: o dorminhoco volta amanhã
        if (r.chance(UNL_SNEAK[botName])) Game.unlockSneak(state);
        else { Game.unlockSpotted(state); duel(Game.unlockFoe(state, id, 'sentinel')); break; }
      } else if (S.kind === 'door') {
        if (S.answer && botName === 'careless' && r.chance(0.5)) Game.unlockDoor(state, id, S.answer.slice().reverse());   // erra a ordem uma vez
        Game.unlockDoor(state, id, S.answer);
      }
    }
    if (Game.caveUnlocked(state, id)) U.day[id] = state.world.day;
    break;                                                                              // uma missão por folga
  }
}
const sideLog = log => (log.side = log.side || { fights: 0, xp: { train: 0, job: 0, wanted: 0, tour: 0, cave: 0 }, n: { train: 0, job: 0, wanted: 0, tour: 0, cave: 0 } });
function sleepNight(state, botName) {
  const h = state.hero, cost = Game.roomCost(h);
  if (h.gold >= cost * (botName === 'careless' ? 3 : 1)) { h.gold -= cost; Game.sleepUntilMorning(state, 'room'); return; }
  if (botName !== 'careless' && h.gold > 0) Game.bankDeposit(state, h.gold);
  Game.sleepUntilMorning(state, 'street');
}
function campaign(style, botName, seed, opt = {}) {
  const origin = ORIGIN_OF[style], state = Game.newHero({ name: 'Bot', origin, alloc: BUILD[style].alloc, styleId: style, seed });
  if (style === 'colosso') { state.hero.equipment.weapon = null; }
  const log = { fights: 0, wins: 0, losses: 0, rivalLosses: {}, rounds: [], levelAtLeague: [], quick: 0, deathsByRival: {}, firstTry: 0, rivalsTried: 0 };
  let guard = 0; manage(state, style, botName);
  while (!state.flags.finished && guard++ < 4000) {
    manage(state, style, botName);
    // ligas por cidade: o próximo rival pode estar em outra cidade (viaja: 6 h de estrada) ou trancado pelo NÍVEL mínimo da liga
    // seguinte; aí só sobe fora da arena (o bot faz o que há no dia; sem nada, dorme e tenta amanhã). Antes era uma escada só, no Porto
    const nl = Game.nextLeague && Game.nextLeague(state);
    if (nl && nl.city !== state.world.city) { state.world.city = nl.city; if (!state.world.visited.includes(nl.city)) state.world.visited.push(nl.city); Game.advanceTime(state, 6); log.travels = (log.travels || 0) + 1; }
    const next = D.rivalOrder.find(id => Game.rivalState(state, id) === 'open');
    if (!next) {
      if (!nl || nl.gate.kind !== 'level') break;
      sideLog(log); const x0 = totalXp(state.hero), f0 = log.fights; sideWork(state, botName, log, opt); log.gatedDays = (log.gatedDays || 0) + 1;
      if (totalXp(state.hero) === x0 && log.fights === f0) { sleepNight(state, botName); log.nights = (log.nights || 0) + 1; }
      else if (state.world.time >= 20) { sleepNight(state, botName); log.nights = (log.nights || 0) + 1; }
      continue;
    }
    const rival = D.rivals[next], lvlGap = rival.level - state.hero.level;
    // política dos bots: o card do rival mostra o nível e as caveiras; quem não é descuidado treina até ficar "Parelho" (nível dele, 1 caveira),
    // o descuidado até 2 níveis abaixo; e treina mais a cada par de derrotas (pessoa real faria o mesmo). Antes da parte C o bot parava a
    // 1 nível do rival: com a diferença de nível pesando na escada (src/game/arena.js), 1 abaixo passou a dar ~30% e o bot vivia perdendo
    const lost = log.rivalLosses[next] || 0, patience = botName === 'careless' ? 4 : 2, need = lvlGap + Math.floor(lost / patience);   // cada 2 derrotas seguidas (4 se descuidado) o bot pede mais 1 nível de folga
    // no nível máximo treinar não sobe mais nada: tenta de novo (antes o bot médio parava no Imperador treinando 700 duelos com 28 mil de ouro)
    // ...mas sem poções e sem ouro para elas, duela para juntar (antes da revisão das poções o bot vencia o Imperador antes de
    // quebrar; com 3 goles por luta, perdendo 600 vezes sem duelar, ficava com 0 de ouro e a bolsa vazia, e nunca mais vencia)
    const h = state.hero, pots = ['pot_hp_s', 'pot_hp_m', 'pot_hp_l'].reduce((n, id) => n + (h.inventory[id] || 0), 0);
    // (o mesmo no teto da liga, parte C: ali a arena não sobe nível, mas o duelo ainda paga o ouro das poções)
    const atCap = h.level >= Math.min(Game.MAX_LEVEL, Game.arenaCap(state)), potId = ['pot_hp_s', 'pot_hp_m', 'pot_hp_l'][Math.min(2, Game.openTier(state) >> 1)];
    const broke = botName !== 'careless' && atCap && pots < Game.HEAL_CAP && h.gold < Game.HEAL_CAP * D.consumables[potId].price;
    // teto da liga (parte C): no último nível da liga a arena não sobe mais; duelar ali só junta ouro (a experiência fica guardada).
    // Com --side, o bot faz o que há fora da arena no dia e luta; sem, luta direto (a pessoa sem outra fonte faria o mesmo)
    const canGrow = !atCap;
    if (need > (botName === 'careless' ? 2 : 0) && !canGrow && !broke && h.level < Game.MAX_LEVEL && opt.side) { sideLog(log); sideWork(state, botName, log, opt); }
    else if ((need > (botName === 'careless' ? 2 : 0)) && h.level < Game.MAX_LEVEL && canGrow || broke) {
      // duelo do dia: quem não é descuidado desce para o Fácil depois de 2 derrotas nos últimos 3 (uma pessoa faria isso; sempre no
      // Normal, a Muralha com o equipamento inicial perdia 77% no nível 8, não juntava ouro para comprar e nunca saía do lugar)
      const rec = log.recent || (log.recent = []), easy = botName !== 'careless' && rec.slice(-3).filter(x => !x).length >= 2;
      if (opt.side) { sideLog(log); sideWork(state, botName, log, opt); }
      rest(state, botName, false); const duel = Game.quickDuels(state)[easy ? 0 : 1]; const B = fight(state, duel, botName, opt.assist); const r = Game.applyFightResult(state, B, duel, B.result, opt.assist); log.fights++; log.quick++; rec.push(B.result === 'win'); if (B.result === 'win') log.wins++; else log.losses++; void r; continue;
    }
    // 3 lutas da liga por dia (parte C): acabou, dorme (quarto se tiver ouro, senão a rua) e volta amanhã
    if (!Game.leagueCheck(state).ok) { sleepNight(state, botName); log.nights = (log.nights || 0) + 1; continue; }
    rest(state, botName, true);
    const B = fight(state, rival, botName, opt.assist); Game.applyFightResult(state, B, rival, B.result, opt.assist);
    log.fights++; log.rounds.push(B.round); log.rivalsTried++;
    if (B.result === 'win') { log.wins++; if (!log.rivalLosses[next]) log.firstTry++; } else { log.losses++; log.rivalLosses[next] = (log.rivalLosses[next] || 0) + 1; }
    if (!state.ladder.defeated.includes(next)) { /* perdeu: o bot treina um pouco */ }
  }
  return { state, log, finished: !!state.flags.finished };
}

// ---------- relatório ----------
function summarize(results) {
  const n = results.length, avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const fin = results.filter(r => r.finished).length, fights = results.map(r => r.log.fights), rounds = results.flatMap(r => r.log.rounds), losses = results.map(r => r.log.losses);
  const rivalFirstTry = results.map(r => r.log.firstTry / Math.max(1, r.log.rivalsTried));
  return { runs: n, finished: fin / n, fights: avg(fights), fightsMax: Math.max(...fights), turns: avg(rounds), losses: avg(losses), firstTryRate: avg(rivalFirstTry), level: avg(results.map(r => r.state.hero.level)), days: avg(results.map(r => r.state.world.day)), gold: avg(results.map(r => r.state.hero.gold)) };
}
// ---------- retrato do herói num nível, com equipamento do nível certo (mede paridade sem depender da economia) ----------
// pieces: veste também luvas, pernas, botas e arremesso do nível (a paridade usa: um jogador no nível do rival já passou pela armaria)
const NO_ALT = process.argv.includes('--no-alt');      // --no-alt: o herói sem arma secundária (mede quanto ela vale)
const HERO_RUNES = (() => { const i = process.argv.indexOf('--hero-runes'); return i > 0 ? (process.argv[i + 1] || 'cerco,canto').split(',') : null; })();
function heroAt(style, level, seed = 1, tier, pieces = false) {
  const state = Game.newHero({ name: 'Bot', origin: ORIGIN_OF[style], alloc: BUILD[style].alloc, styleId: style, seed }), hero = state.hero, B = BUILD[style];
  tier = tier === undefined ? Game.tierOf(level) : tier;
  hero.level = level; hero.attrs = Game.statsFromProfile(B.weights, level, ORIGIN_OF[style]); hero.stylePoints = level; hero.unspent = 0;
  for (const n of D.styles[style].tree) Game.learnNode(hero, n.id);
  const W = style === 'colosso' ? `w_fist_${tier}` : `w_${B.weapons[0]}_${tier}`; hero.equipment.weapon = style === 'colosso' && tier === 0 ? null : W;
  hero.equipment.body = `b_${B.body}_${tier}`; hero.equipment.head = `h_${tier}`; hero.equipment.offhand = B.shield ? `s_${tier}` : null;
  if (style === 'predador' && !NO_ALT) hero.equipment.alt = `w_bow_${tier}`;      // o segundo arco: mais 10 flechas por um turno de troca
  if (pieces) for (const sl in PIECES[style]) hero.equipment[sl] = `${{ hands: 'lu', legs: 'gr', feet: 'bo', ranged: 'ar' }[sl]}_${PIECES[style][sl]}_${tier}`;
  hero.inventory = { pot_hp_s: 2, pot_hp_m: tier >= 1 ? 2 : 0, pot_hp_l: tier >= 2 ? 2 : 0 };
  hero.loadout = Game.loadoutOf(hero); for (const id of ['power_strike']) if (!hero.loadout.includes(id) && hero.loadout.length < 6) hero.loadout.push(id);
  // --hero-runes: uma runa anã na armadura e uma élfica na arma, grau II (o que um jogador tem no meio do jogo)
  if (HERO_RUNES) { hero.runes[hero.equipment.body] = { id: HERO_RUNES[0], g: 1, w: 0 }; if (hero.equipment.weapon) hero.runes[hero.equipment.weapon] = { id: HERO_RUNES[1], g: 1, w: 3 }; }
  return state;
}
module.exports = { heroAt, BUILD, BOTS, fight, campaign, summarize, manage, ORIGIN_OF, PIECES };
// --no-rival-runes: tira as runas dos rivais da escada, para medir quanto elas mudam essas lutas (antes x depois)
if (require.main === module && process.argv.includes('--no-rival-runes')) for (const id in D.rivals) delete D.rivals[id].runes;

if (require.main === module && process.argv.includes('--parity')) {
  const runs = +(process.argv[process.argv.indexOf('--runs') + 1] || 40);
  const pieces = !process.argv.includes('--no-pieces');      // --no-pieces: mede o herói sem as peças novas
  const rate = (style, bot, mk) => { let w = 0, rounds = 0; for (let i = 0; i < runs; i++) { const st = heroAt(style, mk.level, 500 + i, undefined, pieces), foe = mk.foe(st, i), B = fight(st, foe, bot, false); if (B.result === 'win') w++; rounds += B.round; } return { w: w / runs, rounds: rounds / runs }; };
  if (!process.argv.includes('--only-rivals')) {      // --only-rivals: pula a tabela de paridade (mais rápido ao ajustar rivais)
  console.log('== PARIDADE: herói do nível L (equipamento do nível) contra duelo NORMAL de mesmo nível ==');
  console.log('bot'.padEnd(9) + 'estilo'.padEnd(10) + [1, 4, 8, 14, 20, 28].map(l => ('L' + l).padEnd(12)).join(''));
  for (const bot of Object.keys(BOTS)) for (const style of Object.keys(BUILD)) {
    const cells = [1, 4, 8, 14, 20, 28].map(L => { const r = rate(style, bot, { level: L, foe: (st, i) => { st.world.day = 1 + i; const d = Game.quickDuels(st)[1]; return d; } }); return `${(r.w * 100).toFixed(0)}% t${r.rounds.toFixed(0)}`.padEnd(12); });
    console.log(bot.padEnd(9) + style.padEnd(10) + cells.join(''));
  }
  }
  console.log('\n== RIVAIS: herói do nível do rival, bot habilidoso / médio / descuidado (taxa de vitória) ==');
  const hdr = 'rival'.padEnd(26) + 'nív '.padEnd(5); console.log(hdr + ['skilled', 'average', 'careless'].map(b => b.padEnd(10)).join(''));
  for (const id of D.rivalOrder) {
    const rv = D.rivals[id]; const cells = Object.keys(BOTS).map(bot => { let t = 0; for (const style of Object.keys(BUILD)) { const r = rate(style, bot, { level: rv.level, foe: () => rv }); t += r.w; } return `${(t / 4 * 100).toFixed(0)}%`.padEnd(10); });
    console.log(rv.name.slice(0, 25).padEnd(26) + String(rv.level).padEnd(5) + cells.join(''));
  }
  process.exit(0);
}
if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const runs = +arg('runs', 6), botsSel = arg('bot', 'all'), stylesSel = arg('style', 'all'), assist = process.argv.includes('--assist'), side = process.argv.includes('--side');
  const bots = botsSel === 'all' ? Object.keys(BOTS) : [botsSel], styles = stylesSel === 'all' ? Object.keys(BUILD) : [stylesSel];
  console.log(`runs=${runs} assist=${assist}\n${'bot'.padEnd(9)}${'estilo'.padEnd(10)}${'campanha'.padEnd(9)}${'lutas'.padEnd(8)}${'turnos'.padEnd(8)}${'derrotas'.padEnd(9)}${'1ª vez'.padEnd(8)}${'nível'.padEnd(7)}dias`);
  for (const b of bots) for (const s of styles) {
    const res = []; for (let i = 0; i < runs; i++) res.push(campaign(s, b, 1000 + i * 77, { assist, side }));
    const m = summarize(res); console.log(`${b.padEnd(9)}${s.padEnd(10)}${(m.finished * 100).toFixed(0).padStart(3)}%     ${m.fights.toFixed(0).padEnd(8)}${m.turns.toFixed(1).padEnd(8)}${m.losses.toFixed(1).padEnd(9)}${(m.firstTryRate * 100).toFixed(0).padStart(3)}%    ${m.level.toFixed(1).padEnd(7)}${m.days.toFixed(0)}`);
    // --side: quanto da experiência da campanha veio de fora da arena, e de onde
    if (side) { const tot = res.reduce((n, r) => n + totalXp(r.state.hero), 0), sx = k => res.reduce((n, r) => n + (r.log.side ? r.log.side.xp[k] : 0), 0), sn = k => res.reduce((n, r) => n + (r.log.side ? r.log.side.n[k] : 0), 0) / runs;
      const SRC = ['train', 'job', 'wanted', 'tour', 'cave'], parts = SRC.map(k => `${{ train: 'treino', job: 'bicos', wanted: 'cartaz', tour: 'torneio', cave: 'covil' }[k]} ${(sx(k) / tot * 100).toFixed(1)}% (${sn(k).toFixed(0)}×)`);
      console.log(`${''.padEnd(19)}fora da arena ${(SRC.reduce((n, k) => n + sx(k), 0) / tot * 100).toFixed(0)}% da experiência: ${parts.join(' · ')}`); }
  }
}
