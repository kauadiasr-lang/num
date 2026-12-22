/* Renome — a fama do gladiador. Puro (roda no Node).
 *
 * O jogo antigo (legacy/js/reputation.js) tinha uma reputação que subia e DESCIA (perder custava, roubar custava), com faixas que
 * mudavam preço. Aqui o renome é um número único e global que só sobe: perder nunca tira o que você conquistou (a derrota já custa
 * ouro). O que muda o jogo é ONDE você vence: cada cidade admira um jeito de lutar e aplaude mais os feitos dela — o Porto quer
 * espetáculo, Gorkhal quer força, Sylvaneth quer precisão, Kharzum quer resistência. Lutar do jeito da cidade rende mais fama.
 * Efeitos das faixas: desconto nas lojas, plateia mais cheia na arena e o povo da praça te chama pelo nome. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};

  D.renownTiers = [
    { id: 'desconhecido', name: 'Desconhecido', at: 0, disc: 0, crowd: 0, icon: 'hold' },
    { id: 'notado', name: 'Notado', at: 40, disc: 0, crowd: 0.06, icon: 'eye' },
    { id: 'conhecido', name: 'Conhecido', at: 120, disc: 0.02, crowd: 0.12, icon: 'flag' },
    { id: 'respeitado', name: 'Respeitado', at: 300, disc: 0.04, crowd: 0.18, icon: 'shield' },
    { id: 'aclamado', name: 'Aclamado', at: 650, disc: 0.06, crowd: 0.24, icon: 'star' },
    { id: 'lendario', name: 'Lendário', at: 1200, disc: 0.08, crowd: 0.3, icon: 'crown' },
  ];

  // feitos: cada um é uma condição medida na luta (B.stats e a luta em si). n = quanto vale numa luta "média" (multiplicado pela importância).
  const P = B => B.p;
  D.feats = {
    // Porto Helênico — espetáculo
    rapida: { name: 'Vitória rápida', icon: 'bolt', n: 4, test: B => B.round <= 6 },
    criticos: { name: 'Chuva de críticos', icon: 'star', n: 3, test: B => B.stats.crits >= 3 },
    sem_itens: { name: 'Sem poções', icon: 'potion', n: 2, test: B => B.stats.items === 0 },
    // Gorkhal — força
    por_um_fio: { name: 'Por um fio', icon: 'heart', n: 5, test: B => B.stats.minHp < 0.3 },
    acima: { name: 'Contra um mais forte', icon: 'skull', n: 4, test: (B, foe, lv) => foe.level > lv },
    sem_recuar: { name: 'Sem um passo atrás', icon: 'advance', n: 3, test: B => !(P(B).flags.retreats > 0) },
    // Sylvaneth — precisão
    impecavel: { name: 'Impecável', icon: 'leaf', n: 5, test: B => B.stats.minHp >= 0.8 },
    distancia: { name: 'De longe', icon: 'bow', n: 3, test: B => B.stats.ranged >= 3 },
    certeiro: { name: 'Nenhum erro', icon: 'eye', n: 4, test: B => B.stats.misses === 0 && B.stats.hits >= 3 },
    // Kharzum — resistência
    muralha: { name: 'Muralha', icon: 'shield', n: 4, test: B => B.stats.blocks >= 3 },
    contra: { name: 'Contragolpes', icon: 'swap', n: 3, test: B => B.stats.counters >= 2 },
    longa: { name: 'Luta longa', icon: 'hourglass', n: 3, test: B => B.round >= 12 },
  };
  D.cityFeats = {
    porto: { taste: 'espetáculo', feats: ['rapida', 'criticos', 'sem_itens'] },
    gorkhal: { taste: 'força', feats: ['por_um_fio', 'acima', 'sem_recuar'] },
    sylvaneth: { taste: 'precisão', feats: ['impecavel', 'distancia', 'certeiro'] },
    kharzum: { taste: 'resistência', feats: ['muralha', 'contra', 'longa'] },
  };

  /** Faixa atual: { i, tier, next (faixa seguinte ou null), into (0..1 até a próxima) }. */
  Game.renownTier = function (n) {
    const T = D.renownTiers; let i = 0; while (i + 1 < T.length && n >= T[i + 1].at) i++;
    const next = T[i + 1] || null;
    return { i, tier: T[i], next, into: next ? (n - T[i].at) / (next.at - T[i].at) : 1 };
  };

  /** Importância da luta (renome base). Revanche contra rival já vencido rende pouco: a cidade já viu essa luta. */
  function baseOf(foe, rematch) {
    if (foe.final) return 40;
    if (foe.heart) return 25;
    if (foe.trial) return foe.trial === 'fosso' ? 25 : 10;
    if (foe.champion) return 15 + 3 * (foe.league || 0);
    if (foe.night) return 6;
    if (foe.forest) return 4;
    if (!foe.quick) return rematch ? 2 : 8 + 2 * (foe.league || 0);
    return foe.diff === 'hard' ? 5 : foe.diff === 'easy' ? 2 : 3;
  }

  /** Renome de uma vitória: { base, feats: [{ id, name, icon, n }], total, city, taste }. Só vitórias rendem renome.
   *  level0: o nível do herói ANTES da luta (subir de nível com a própria vitória não apaga o "contra um mais forte"). */
  Game.renownFor = function (state, B, foe, rematch, level0) {
    const lv = level0 === undefined ? state.hero.level : level0;
    const city = state.world.city, CF = D.cityFeats[city] || D.cityFeats.porto, base = baseOf(foe, rematch);
    const mul = AoB.clamp(base / 6, 0.5, 2.5), feats = [];
    for (const id of CF.feats) { const F = D.feats[id]; if (F.test(B, foe, lv)) feats.push({ id, name: F.name, icon: F.icon, n: Math.max(1, Math.round(F.n * mul)) }); }
    const total = base + feats.reduce((a, f) => a + f.n, 0);
    return { base, feats, total, city, taste: CF.taste };
  };

  // o que o povo da praça diz quando reconhece você (a partir de Conhecido). {n} = nome, {t} = o gosto da cidade.
  const FAME_LINES = [null, null,
    ['Espera... você não é {n}? Vi sua luta!', '{n}! Apostei em você semana passada.'],
    ['{n}! Meu filho brinca de ser você com um cabo de vassoura.', 'Aqui se fala muito da sua {t}, {n}.'],
    ['É {n}! Abram caminho!', 'Contam que {n} nunca recua. É verdade?'],
    ['{n}, o Lendário... posso tocar na sua armadura?', 'Vão cantar sobre {n} quando todos nós formos pó.']];
  /** Fala de reconhecimento (ou null abaixo de Conhecido). pick: função que escolhe de uma lista (cosmética). */
  Game.fameLine = function (state, pick) {
    const rn = Game.renownTier(state.hero.renown || 0), L = FAME_LINES[rn.i]; if (!L) return null;
    const CF = D.cityFeats[state.world.city] || D.cityFeats.porto;
    return pick(L).replace(/\{n\}/g, state.hero.name).replace(/\{t\}/g, CF.taste);
  };

  /** Desconto de loja pela fama (soma-se ao da especialidade da cidade). */
  Game.renownDiscount = state => Game.renownTier(state.hero.renown || 0).tier.disc;
  /** Plateia extra na arena (0..0.3). */
  Game.renownCrowd = state => Game.renownTier(state.hero.renown || 0).tier.crowd;
})(typeof window !== 'undefined' ? window : globalThis);
