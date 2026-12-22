/* Banco (puro, sem DOM: roda no Node em tests/verify.js).
 *
 * O que o jogo antigo fazia (legacy/js/city.js _applyBankInterest, ui.js openBank, player.js bankItems):
 * - ouro guardado longe de ladrões e da multa de derrota (essa parte era boa e fica);
 * - 2% de juros COMPOSTOS a cada amanhecer, sem teto: como dormir fazia amanhecer, clicar em dormir sem parar multiplicava o ouro
 *   (o antigo remendou com uma trava de 20 segundos de relógio de verdade, que só deixava o truque mais lento);
 * - depósito de equipamento sem limite nenhum, o que esvaziava o sentido da bolsa ter tamanho.
 *
 * O que muda aqui:
 * - JUROS SIMPLES sobre o MENOR saldo do dia (o que ficou guardado o dia todo): depositar à noite e sacar de manhã não rende nada,
 *   e o depósito de hoje rende a partir de amanhã;
 * - TETO POR DIA de 60% do preço do quarto da taverna: dormir só para render juros sempre custa mais do que rende, mas o dia que
 *   passa jogando (lutas, viagens) paga de graça. 1% ao dia, então o teto começa a valer perto de 60 × nível de ouro guardado;
 * - uma conta só, em todas as cidades (os bancos têm carta de crédito entre si: o ouro não "fica" na cidade onde foi guardado);
 * - extrato das últimas movimentações e a conta de "amanhã rende +X";
 * - cofre de equipamento com 30 lugares (a bolsa tem 60): guarda o que você quer manter sem ocupar a bolsa, com tamanho para
 *   continuar sendo uma escolha.
 * O ouro do banco não entra na multa de derrota (5% do ouro CARREGADO, Game.lossPenalty) nem no que um bando de estrada leva. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data;

  const BK = Game.BANK = { RATE: 0.01, CAP_OF_REST: 0.6, VAULT: 30, LOG: 10 };

  Game.bankOf = function (hero) {
    if (!hero.bank) hero.bank = { gold: 0, low: 0, vault: [], log: [], news: 0, earned: 0 };
    return hero.bank;
  };
  /** O máximo que o banco paga num dia (60% do quarto da taverna). */
  Game.bankCap = hero => Math.max(1, Math.round((Game.restCost ? Game.restCost(hero) : 10 + 3 * hero.level) * BK.CAP_OF_REST));
  /** Quanto rende na virada do dia se nada mudar (o menor saldo de hoje). */
  Game.bankTomorrow = hero => { const b = Game.bankOf(hero); return Math.min(Game.bankCap(hero), Math.floor(b.low * BK.RATE)); };

  const log = (state, k, gold, extra) => { const b = Game.bankOf(state.hero); b.log.push(Object.assign({ d: state.world.day, k, g: gold }, extra || {})); if (b.log.length > BK.LOG) b.log.splice(0, b.log.length - BK.LOG); };

  /** Depositar n de ouro (o que der da bolsa). → quanto entrou. */
  Game.bankDeposit = function (state, n) {
    const h = state.hero, b = Game.bankOf(h); n = Math.floor(Math.min(Number(n) || 0, h.gold)); if (n <= 0) return 0;
    h.gold -= n; b.gold += n; log(state, 'dep', n); return n;      // o menor saldo do dia não sobe: rende só amanhã
  };
  /** Sacar n de ouro. → quanto saiu. Sacar baixa o menor saldo do dia (o que saiu hoje não rende hoje). */
  Game.bankWithdraw = function (state, n) {
    const h = state.hero, b = Game.bankOf(h); n = Math.floor(Math.min(Number(n) || 0, b.gold)); if (n <= 0) return 0;
    b.gold -= n; h.gold += n; b.low = Math.min(b.low, b.gold); log(state, 'wd', n); return n;
  };
  /** Viraram `days` dias (Game.advanceTime, dormir). Paga os juros de cada dia e recomeça o menor saldo. → total pago. */
  Game.bankDays = function (state, days) {
    const h = state.hero, b = Game.bankOf(h); let tot = 0;
    for (let i = 0; i < days; i++) {
      const p = Math.min(Game.bankCap(h), Math.floor(b.low * BK.RATE));
      if (p > 0) { b.gold += p; b.earned += p; b.news += p; tot += p; }
      b.low = b.gold;
    }
    if (tot > 0) log(state, 'int', tot);
    return tot;
  };
  /** Aviso de juros que ainda não foi mostrado (a praça mostra uma vez e zera). */
  Game.bankTakeNews = hero => { const b = Game.bankOf(hero), n = b.news; b.news = 0; return n; };

  // ---------- cofre de equipamento ----------
  Game.vaultPut = function (state, itemId) {
    const h = state.hero, b = Game.bankOf(h), it = D.item(itemId), i = h.bag.indexOf(itemId);
    if (!it || i < 0 || it.slot === 'consumable' || b.vault.length >= BK.VAULT) return false;
    h.bag.splice(i, 1); b.vault.push(itemId); log(state, 'in', 0, { id: itemId }); return true;
  };
  Game.vaultTake = function (state, itemId) {
    const h = state.hero, b = Game.bankOf(h), i = b.vault.indexOf(itemId);
    if (i < 0 || h.bag.length >= 60) return false;
    b.vault.splice(i, 1); h.bag.push(itemId); log(state, 'out', 0, { id: itemId }); return true;
  };
  /** Uma peça guardada no cofre conta como "sua" (os encantamentos e runas dela não somem quando a última cópia da bolsa é vendida). */
  Game.inVault = (hero, itemId) => !!(hero.bank && hero.bank.vault && hero.bank.vault.includes(itemId));

  /** Limpa o que veio do save (saves de antes chegam sem banco). */
  Game.sanitizeBank = function (b) {
    if (!b || typeof b !== 'object') return { gold: 0, low: 0, vault: [], log: [], news: 0, earned: 0 };
    const n = (v, hi) => Math.max(0, Math.min(hi, Math.round(Number(v) || 0)));
    const gold = n(b.gold, 1e9);
    return {
      gold, low: Math.min(gold, n(b.low, 1e9)), news: n(b.news, 1e9), earned: n(b.earned, 1e9),
      vault: Array.isArray(b.vault) ? b.vault.filter(id => typeof id === 'string' && D.item(id) && D.item(id).slot !== 'consumable').slice(0, BK.VAULT) : [],
      log: Array.isArray(b.log) ? b.log.filter(e => e && typeof e === 'object' && ['dep', 'wd', 'int', 'in', 'out'].includes(e.k)).slice(-BK.LOG)
        .map(e => Object.assign({ d: n(e.d, 1e6), k: e.k, g: n(e.g, 1e9) }, typeof e.id === 'string' && D.item(e.id) ? { id: e.id } : {})) : [],
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
