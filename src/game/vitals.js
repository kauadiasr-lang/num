/* Vida entre lutas, fadiga e onde dormir (puro, sem DOM: roda no Node em tests/verify.js).
 *
 * Pedidos do jogador: "Ele tá regenerando a vida a toda luta, tornando poções de vida e dormir desnecessários, os pontos de fadiga
 * por derrota" e "Volta com o sistema de fadiga antigo também, se morrer aumenta um nível de fadiga em até 3 níveis e diminui tua
 * força, tem como dormir na taverna ou na rua, mas na rua tu pode ser roubado". Antes, toda luta começava com a vida cheia.
 *
 * O que o jogo antigo fazia (legacy/js/player.js addFatigue, battle.js, ui.js healFatigue/freeRest, city.js):
 * - a vida ficava no herói entre lutas;
 * - cada derrota somava 1 nível de fadiga (0 a 3), e cada nível tirava 8% do dano físico e da esquiva;
 * - o Curandeiro da taverna tirava a fadiga cobrando 30 de ouro por nível;
 * - dormir de graça num canto: 70% de chance de curar a fadiga inteira; 30% (45% sem ouro) de ser pego e expulso com a fadiga em
 *   3, e quem estava sem ouro ainda perdia peças da bolsa;
 * - três noites seguidas sem dormir somavam 1 nível de fadiga.
 * O que fica igual: a derrota soma 1 nível (até 3), cada nível tira 8% da força (dano) e da esquiva, as três noites sem dormir, e
 * os dois jeitos de dormir (taverna paga ou de graça, com risco).
 * O que muda e por quê:
 * - DORMIR NA RUA arrisca o OURO QUE ESTÁ NA BOLSA, não a fadiga: o ladrão leva de 25% a 40% do que você carrega, e quanto mais
 *   ouro na bolsa, maior a chance (22% sem quase nada, até 45% com a bolsa pesada). O ouro do banco não é tocado, então guardar
 *   antes de dormir na rua é a jogada esperta. No antigo o risco caía justamente em quem estava sem ouro (fadiga 3 + peças
 *   roubadas): quem já perdia ficava sem saída. Sem ouro na bolsa o ladrão revira tudo e não leva nada (a noite ainda é ruim);
 * - noite na rua sem ladrão: +30% de vida e a fadiga some (como no antigo); com ladrão você dorme mal: +10% de vida e a fadiga fica;
 * - a taverna cobra o quarto (10 + 3 por nível) e mais 15 por nível de fadiga (o curandeiro do antigo, embutido): vida cheia, fadiga
 *   zerada e Descansado nas 3 próximas lutas;
 * - a vida é guardada como FRAÇÃO da vida máxima (hero.hpf, 0..1): trocar de armadura não "cura" nem "fere" sem motivo;
 * - fora da luta a vida volta devagar com o relógio (3% por hora: uma viagem de 6 h devolve 18%); o tempo da própria luta não
 *   conta. Na cidade o relógio só anda lutando: quem luta em sequência precisa de poção ou de cama;
 * - poção de vida pode ser bebida fora da luta (na bolsa);
 * - derrota: o herói sai carregado com 20% da vida. Desistir não dá fadiga e mantém a vida que sobrou. Provas (sem penalidade) não
 *   ferem nem cansam ao perder (tentar de novo não custa);
 * - a fogueira da estrada conta como noite dormida: +25% de vida e −1 nível de fadiga;
 * - a fadiga aparece onde importa: no topo da tela, na luta, no resultado e antes de entrar na arena. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data;
  const clamp = AoB.clamp || ((v, a, b) => Math.max(a, Math.min(b, v)));

  const V = Game.VITALS = {
    REGEN_H: 0.03,                 // fração da vida por hora de relógio fora da luta
    LOSE_HP: 0.2,                  // vida com que o herói sai carregado de uma derrota
    FAT_MAX: 3, FAT_STEP: 0.08,    // níveis de fadiga e o quanto cada um tira da força (dano) e da esquiva
    FAT_PRICE: 15,                 // o quarto custa isto a mais por nível de fadiga (o curandeiro)
    AWAKE: 3,                      // noites seguidas sem dormir que viram 1 nível de fadiga
    STREET_HP: 0.3, STREET_BAD_HP: 0.1,           // noite na rua: tranquila / com ladrão
    ROB_BASE: 0.22, ROB_MAX: 0.45, ROB_TAKE: [0.25, 0.4],
    FIRE_HP: 0.25,                 // a fogueira da estrada
    LOW: 0.35,                     // abaixo disto o jogo avisa antes de uma luta
  };

  Game.hpf = hero => (typeof hero.hpf === 'number' && isFinite(hero.hpf) ? clamp(hero.hpf, 0, 1) : 1);
  Game.fatigue = hero => clamp(Math.round(hero.fatigue || 0), 0, V.FAT_MAX);
  /** Preço base do quarto (o de sempre): 10 + 3 por nível. O banco usa este para o teto dos juros. */
  Game.restCost = hero => 10 + hero.level * 3;
  /** Preço do quarto hoje: o base e mais o curandeiro, 15 por nível de fadiga. */
  Game.roomCost = hero => Game.restCost(hero) + V.FAT_PRICE * Game.fatigue(hero);
  /** Vida máxima de agora (equipamento, atributos, runas): a mesma conta da luta. */
  Game.heroHpMax = hero => Game.fighterFromHero(hero).d.hpMax;
  Game.heroHp = hero => { const mx = Game.heroHpMax(hero); return { hp: Math.max(1, Math.round(mx * Game.hpf(hero))), max: mx }; };

  /** Chamado por Game.fighterFromHero: a luta começa com a vida guardada e com a fadiga aplicada. */
  Game.applyVitals = function (f, hero) {
    f.hp = Math.max(1, Math.round(f.d.hpMax * Game.hpf(hero)));
    const fat = Game.fatigue(hero); f.fatigue = fat;
    if (fat) { const k = 1 - V.FAT_STEP * fat; f.dmgMul = +(f.dmgMul * k).toFixed(4); f.d.dodge = f.d.dodge * k; f.dodgeK = k; }   // dodgeK: a troca de arma refaz a conta (Game.rederive) e reaplica
    return f;
  };

  /** Fim de luta (Game.applyFightResult, uma vez): guarda a vida e soma a fadiga. Retorna o que mudou, para a tela de resultado. */
  Game.vitalsAfterFight = function (state, B, foeDef, result) {
    const h = state.hero, before = { hpf: Game.hpf(h), fat: Game.fatigue(h) }, p = B && B.p, free = !!(foeDef && foeDef.noPenalty);
    const end = p && p.d && p.d.hpMax ? clamp(p.hp / p.d.hpMax, 0, 1) : before.hpf;
    const down = result === 'lose' || (result === 'draw' && end <= 0);
    if (down && free) h.hpf = before.hpf;                                                  // prova: tentar de novo não custa
    else if (down) { h.hpf = V.LOSE_HP; h.fatigue = Math.min(V.FAT_MAX, before.fat + 1); }  // carregado para fora, mais cansado
    else h.hpf = Math.max(0.05, end);                                                       // vitória, empate de pé ou desistência
    h.hpf = +h.hpf.toFixed(4);
    return { hpf: h.hpf, hpBefore: before.hpf, fatigue: Game.fatigue(h), fatGained: Game.fatigue(h) - before.fat };
  };

  /** O relógio andou fora da luta: a vida volta devagar. */
  Game.vitalsRegen = function (state, hours) {
    // sem arredondar: a estrada anda o relógio de 0,02 h em 0,02 h, e arredondar a cada passo comeria até 8% da cura (o save arredonda)
    const h = state.hero; if (!(hours > 0)) return 0; const a = Game.hpf(h); h.hpf = Math.min(1, a + V.REGEN_H * hours); return h.hpf - a;
  };
  /** Viraram dias sem dormir (Game.advanceTime): a cada 3 noites em claro, +1 nível de fadiga (como no antigo). → níveis ganhos. */
  Game.vitalsDays = function (state, days) {
    const h = state.hero; let got = 0; h.awake = (h.awake || 0) + days;
    while (h.awake >= V.AWAKE) { h.awake -= V.AWAKE; if (Game.fatigue(h) < V.FAT_MAX) { h.fatigue = Game.fatigue(h) + 1; got++; } }
    if (got) h.awakeNews = (h.awakeNews || 0) + got;
    return got;
  };

  /** Chance de ser roubado dormindo na rua: cresce com o ouro carregado (bolsa pesada chama ladrão), relativa ao nível. */
  Game.robChance = hero => +Math.min(V.ROB_MAX, V.ROB_BASE + (V.ROB_MAX - V.ROB_BASE) * Math.min(1, hero.gold / (150 + 60 * hero.level))).toFixed(3);

  /** Dormir. kind 'room' (quarto pago): vida cheia, fadiga zerada, Descansado. 'street' (rua, grátis): ver o topo do arquivo.
   *  O sorteio da rua usa a semente do dia (recarregar o jogo não muda o que aconteceu). → o que aconteceu, para mostrar. */
  Game.restVitals = function (state, kind, nightDay) {
    const h = state.hero, out = { kind, robbed: false, gold: 0, item: null, hp0: Game.hpf(h), fat0: Game.fatigue(h) };
    h.awake = 0;
    if (kind !== 'street') { h.hpf = 1; h.fatigue = 0; h.rested = 3; return Object.assign(out, { hp: 1, fat: 0 }); }
    const r = AoB.dailyRng(state.seed, nightDay == null ? state.world.day : nightDay, 'rua:' + state.world.city);
    if (r.chance(Game.robChance(h))) {
      out.robbed = true;
      if (h.gold > 0) { out.gold = Math.max(1, Math.round(h.gold * r.float(V.ROB_TAKE[0], V.ROB_TAKE[1]))); h.gold -= out.gold; }
      h.hpf = +Math.min(1, Game.hpf(h) + V.STREET_BAD_HP).toFixed(4);
    } else { h.hpf = +Math.min(1, Game.hpf(h) + V.STREET_HP).toFixed(4); h.fatigue = 0; }
    return Object.assign(out, { hp: h.hpf, fat: Game.fatigue(h) });
  };
  /** Fogueira da estrada: conta como noite dormida, +25% de vida e −1 nível de fadiga. */
  Game.campfireVitals = function (state) { const h = state.hero; h.awake = 0; h.hpf = +Math.min(1, Game.hpf(h) + V.FIRE_HP).toFixed(4); h.fatigue = Math.max(0, Game.fatigue(h) - 1); };

  /** Poção de vida fora da luta. → fração curada (0 se não deu: sem poção, não é de vida, vida cheia). */
  Game.drinkOutside = function (state, id) {
    const h = state.hero, it = D.consumables[id];
    if (!it || !it.use || !it.use.heal || !(h.inventory[id] > 0) || Game.hpf(h) >= 1 || (Game.potionWhy && Game.potionWhy(h, it))) return 0;
    const a = Game.hpf(h); h.hpf = +Math.min(1, a + it.use.heal).toFixed(4);
    if (--h.inventory[id] <= 0) delete h.inventory[id];
    return h.hpf - a;
  };

  /** Texto curto da fadiga (HUD, ficha, aviso). */
  Game.fatigueText = n => (n ? `Fadiga ${n}/${V.FAT_MAX}: −${Math.round(V.FAT_STEP * n * 100)}% de força e de esquiva` : '');

  /** Limpa o que veio do save (saves de antes chegam sem: vida cheia, sem fadiga). */
  Game.sanitizeVitals = function (out, h) {
    out.hpf = typeof h.hpf === 'number' && isFinite(h.hpf) ? +clamp(h.hpf, 0.05, 1).toFixed(4) : 1;
    out.fatigue = clamp(Math.round(Number(h.fatigue) || 0), 0, V.FAT_MAX);
    out.awake = clamp(Math.round(Number(h.awake) || 0), 0, V.AWAKE - 1);
    out.awakeNews = clamp(Math.round(Number(h.awakeNews) || 0), 0, V.FAT_MAX);
  };
})(typeof window !== 'undefined' ? window : globalThis);
