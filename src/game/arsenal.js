/* Arma secundária (#116) — o que não cabe no motor da luta: o porrete do arco sem flecha, as três peças únicas da mão secundária
 * (Chicote, Tocha, Arco do Sopro) e o montador que dá uma arma secundária aos oponentes conforme a força deles.
 * O motor (src/game/combat.js) faz a troca (ação 'swap', gasta o turno), conta flechas e virotes e chama os ganchos daqui.
 *
 * Estudo do jogo antigo (legacy/js/battle.js): lá a troca para o arco também gastava o turno e a munição acabava, mas quase
 * ninguém trocava — o arco era só "a arma de quem escolheu arco". O que muda aqui:
 *  - a secundária tem um PAPEL de posição: a besta abre a luta de longe (3 virotes fortes enquanto o oponente atravessa a pista),
 *    o arco segura a distância por 10 tiros, e a arma da mão fecha a luta. A troca é a decisão de QUANDO mudar de papel;
 *  - os oponentes também trocam (src/game/ai.js), e os mais fortes trocam com mais frequência e com mais motivo;
 *  - as peças únicas só fazem sentido porque a troca existe: o Chicote obriga o OUTRO a gastar um turno; a Tocha vale contra a
 *    criatura da noite e é inútil contra gente (então ela fica nas costas até a hora certa); o Sopro troca a aljava pela mana. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {}, RULES = Game.ITEM_RULES;

  // ---------- o porrete: arco ou besta sem munição ----------
  const dryCache = {};
  /** A peça sem munição como a luta a vê: 1 casa, Força, 45% do dano, sem a regra de tiro (o encantamento continua: é a mesma madeira). */
  Game.dryClub = function (W) {
    if (dryCache[W.id]) return dryCache[W.id];
    const K = D.dryClub;
    return (dryCache[W.id] = Object.assign({}, W, { dmg: Math.max(1, Math.round(W.dmg * K.mult)), range: K.range.slice(), acc: K.acc, crit: K.crit, stat: K.stat, rule: null, shot: undefined, pierce: undefined, dry: true }));
  };

  // ---------- Arco do Sopro: a mana no lugar da aljava ----------
  // 10% da mana máxima por tiro: com a mana cheia são 10 tiros, o mesmo que a aljava de um arco comum — mas a mana volta (segurar
  // devolve 6%, o turno devolve um pouco), e cada tiro disputa a mana com os feitiços. É um arco para quem tem Inteligência.
  const BREATH = 0.10;
  Game.breathCost = f => { const W = f && f.d && f.d.W; return W && W.rule === 'sopro' && !W.dry ? Math.max(1, Math.round(f.d.mpMax * BREATH)) : 0; };
  RULES.sopro = { name: 'Sopro', desc: () => `Não usa flechas: cada tiro custa ${Math.round(BREATH * 100)}% da sua mana máxima. Sem mana, não atira (segure para recuperar, ou troque de arma).` };

  // ---------- Chicote do Domador: arrancar a arma ----------
  // Golpe comum que acerta arranca a arma da mão: o oponente luta de punhos até gastar um turno pegando a arma do chão (o botão de
  // trocar vira "Pegar a arma"). Depois de arrancar, o chicote precisa de 3 turnos para pegar de novo — sem isso, a cada golpe o
  // oponente perderia um turno e a luta virava uma prisão.
  const DISARM_CD = 3;
  RULES.desarme = { name: 'Desarme', desc: () => `Golpe comum que acerta arranca a arma da mão do oponente: ele luta de punhos até gastar um turno pegando-a do chão. Volta a arrancar ${DISARM_CD} turnos depois.`,
    onHit(c) {
      const B = c.B, t = c.t; if (c.skill.id !== 'strike' || c.dmg <= 0 || t.disarmed || (c.f.flags.disarmAt || -99) + DISARM_CD > B.round) return;
      const W = Game.item(t.equip && t.equip.weapon); if (!W || W.cls === 'fist') return;           // punho e manopla não saem da mão
      t.disarmed = true; c.f.flags.disarmAt = B.round; Game.rederive(t);
      B.emit({ t: 'ench', id: 'desarme', side: c.f.side, foe: t.side, weapon: W.id });
      if (Game.torchCheck) Game.torchCheck(B);
    } };

  // ---------- Tocha de Guerra: a luz que apaga a regra da criatura ----------
  // Criaturas da noite (vampiro, lobo, morto, carniçal, afogado, corrompido) perdem a regra própria enquanto a tocha estiver acesa
  // na mão de quem luta contra elas. O caçador da trilha é gente: a tocha não faz nada com os laços dele.
  const NIGHT = new Set(['vampiro', 'lobo', 'morto', 'carnical', 'afogado', 'corrompido']);
  Game.nightCreature = c => NIGHT.has(c);
  RULES.tocha = { name: 'Fogo que Afasta', desc: () => 'Acesa na sua mão, a criatura da noite à sua frente perde a regra própria (a Névoa do vampiro, a Fome do carniçal, o Abraço do afogado...). Golpe que acerta tem 30% de queimar.',
    onHit(c) { if (c.skill.id === 'strike' && c.dmg > 0 && c.B.rng.chance(0.3)) c.B.addStatus(c.t, 'burn', 3, { power: 0.06, src: c.f }); } };
  /** Confere quem está com a tocha acesa e liga/desliga a regra da criatura do outro lado (começo da luta, troca, arma arrancada). */
  Game.torchCheck = function (B) {
    for (const f of [B.p, B.e]) {
      const o = f === B.p ? B.e : B.p, W = f.d && f.d.W, lit = !!(W && W.rule === 'tocha' && !f.disarmed && NIGHT.has(o.creature));
      if (!!o.lit === lit) continue;
      o.lit = lit; Game.rederive(o);
      B.emit({ t: 'ench', id: lit ? 'tocha' : 'tocha_off', side: f.side, foe: o.side, creature: o.creature });
    }
  };

  // ---------- a arma secundária dos oponentes ----------
  // Quanto mais forte a categoria, mais gente leva uma secundária (pedido: "inimigos também devem poder trocar de arma e devem ter
  // estratégias quanto mais fortes"). Bronze nunca: a primeira cidade ensina a luta básica, e o jogador ainda nem viu a troca.
  const ALT_CHANCE = [0, 0.25, 0.45, 0.6, 0.75];
  /** Secundária sorteada para um oponente gerado (duelos, estrada, covis, jornadas, missões), sempre a mesma para o mesmo oponente.
   *  Quem luta de perto ganha um arco ou uma besta (a mesma regra do jogador: o espaço só leva arco, besta e peça única). Depois de
   *  trocar para o tiro, a arma de perto fica nas costas — e é para ela que ele volta quando o jogador cola.
   *  Fica de fora: quem já atira, criaturas (bicho não carrega besta), vertentes, súditos, rivais da escada (esses têm a secundária
   *  escrita à mão em src/data/rivals.js, como as runas), provas dos mestres e magos de cajado (a "secundária" deles são os feitiços). */
  /** Os feitiços básicos de um oponente (#117), pela força: o Gladiador foge; o Boss foge, salta e recarrega. Os outros não sabem.
   *  O Salto ficou só com os chefes porque decide a luta contra quem só tem arco (medido: nas mãos de todo Gladiador, o herói de dois
   *  arcos caía de 100% para 7%; com uma adaga nas costas ele ainda vence). Ficam de fora os bichos e mortos, e as lutas com regra
   *  própria (o Rei, Seraphiel, o Coliseu do Céu, o rito da Vigília). */
  Game.basicsOfFoe = function (def, mind) {
    if (!def || def.creature || def.sub === 'zumbi' || def.king || def.wrath || def.colis || def.vigil || def.minion || def.noBasics) return [];
    return mind === 'boss' ? ['fuga', 'salto', 'recarregar'] : mind === 'gladiador' ? ['fuga'] : [];
  };

  Game.autoAlt = function (def) {
    if (!def || def.creature || def.sub || def.minion || def.trial || def.noAlt || !def.weapon) return null;
    if (D.rivals && D.rivals[def.id] && !def.quick) return null;
    const W = Game.item(def.weapon); if (!W || W.cls === 'staff' || W.alt || W.bone) return null;
    const tier = AoB.clamp(def.league != null ? def.league | 0 : Game.tierOf(def.level || 1), 0, 4);
    const h = AoB.hashStr(`${def.id || ''}|${def.name || ''}|${def.level || 0}|${def.weapon}|alt`) >>> 0;
    if ((h % 1000) / 1000 >= ALT_CHANCE[tier]) return null;
    if (W.cls === 'bow' || W.cls === 'xbow') return null;
    return `w_${(h >> 11) & 1 ? 'xbow' : 'bow'}_${tier}`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
