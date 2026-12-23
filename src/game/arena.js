/* Arena mais lenta (revisão das mecânicas, parte C). Regras puras, usadas pela tela (src/ui/sheet.js, src/ui/result.js),
 * por Game.applyFightResult e pelos bots (tests/bots.js):
 *  - Liga: 3 lutas da escada por dia, e o público cansa (100%, 70%, 40% do ouro e da experiência). Só a escada de ligas:
 *    o pedido foi que a espera valesse para a Liga e NÃO para os duelos rápidos, que continuam sem limite.
 *  - Duelos rápidos: sem limite, pagando cerca de metade da experiência de antes (QUICK_XP).
 *  - Teto: a experiência da arena (escada e duelos rápidos) não leva além do último nível da liga aberta. O que passa fica
 *    guardado (hero.xpBank) e entra quando você abre a liga seguinte, até o teto dela. Experiência de fora da arena (treino,
 *    bicos, cartaz, torneio, estrada, floresta, vampiros) não tem teto: é por ali que se passa do nível da liga.
 *  - Força do rival em caveiras (1 a 3) comparando com o herói, medida com os bots (ver STRENGTH).
 * Estado no save: state.ladder.today = { day, n } e state.hero.xpBank. Saves de antes chegam sem os dois e começam do zero. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};

  const A = Game.ARENA = {
    PER_DAY: 3,
    CROWD: [1, 0.7, 0.4],
    // multiplicador de experiência do duelo rápido (antes 0,55 = metade de um rival do mesmo nível; agora metade disso)
    QUICK_XP: 0.28,
  };

  /** Luta da escada de ligas (rival da escada, primeira vez ou revanche). Os outros "quick" (estrada, floresta...) não contam. */
  Game.isLadder = def => !!def && !def.quick && !!D.rivals[def.id];
  /** Luta que sobe nível pela arena (escada + duelo rápido do quadro). O torneio é fonte de fora (parte B), sem teto. */
  Game.isArenaXp = def => Game.isLadder(def) || !!(def && def.quick && def.arena);

  // ---------- limite diário e público que cansa (só a escada) ----------
  Game.leagueToday = function (state) { const t = state.ladder.today; return t && t.day === state.world.day ? t.n : 0; };
  /** { ok, n, left, mul, why } — n lutas da escada hoje; mul é quanto a próxima paga. */
  Game.leagueCheck = function (state) {
    const n = Game.leagueToday(state), left = Math.max(0, A.PER_DAY - n);
    return { ok: left > 0, n, left, mul: A.CROWD[Math.min(n, A.CROWD.length - 1)], why: left > 0 ? '' : `As ${A.PER_DAY} lutas da liga de hoje já foram. Volte amanhã: durma na taverna ou na rua.` };
  };
  /** Marca uma luta da escada no dia (qualquer resultado: perder também cansa o público). Devolve o multiplicador que ela pagou. */
  Game.leagueCount = function (state) {
    const c = Game.leagueCheck(state); state.ladder.today = { day: state.world.day, n: c.n + 1 }; return c.mul;
  };

  // ---------- teto por liga e reserva ----------
  Game.arenaCap = state => D.leagues[Math.min(Game.unlockedLeague(state), D.leagues.length - 1)].levels[1];
  /** Experiência que ainda cabe até o teto: a barra do nível do teto enche até 1 antes de subir. */
  Game.arenaRoom = function (hero, cap) {
    if (cap >= Game.MAX_LEVEL) return Infinity;
    if (hero.level > cap) return 0;
    let room = -hero.xp; for (let l = hero.level; l <= cap; l++) room += Game.xpToNext(l);
    return Math.max(0, room - 1);
  };
  /** Experiência da arena: o que cabe vai para a barra, o resto para a reserva. → { levels, banked } */
  Game.gainArenaXp = function (state, xp) {
    const hero = state.hero, give = Math.min(xp, Game.arenaRoom(hero, Game.arenaCap(state))), banked = xp - give;
    if (banked > 0) hero.xpBank = (hero.xpBank || 0) + banked;
    return { levels: Game.gainXp(hero, give), banked };
  };
  /** Liga nova aberta: a reserva entra até o novo teto (o resto continua guardado). → { xp, levels } ou null */
  Game.releaseBank = function (state) {
    const hero = state.hero, bank = hero.xpBank || 0; if (!bank) return null;
    const give = Math.min(bank, Game.arenaRoom(hero, Game.arenaCap(state))); if (give <= 0) return null;
    hero.xpBank = bank - give; if (!hero.xpBank) delete hero.xpBank;
    return { xp: give, levels: Game.gainXp(hero, give) };
  };

  // ---------- força do rival ----------
  // Caveiras pela diferença de nível, com o campeão contando 1 a mais (ele é a muralha da liga). Medido com o bot médio depois da
  // revisão (tests/bots.js): no nível do rival ~60% de vitória (campeão ~45%), 1 acima ~25–45%, 2 acima ~10–20%. O duelo rápido não
  // tem o peso da diferença de nível, então conta um nível a menos: o Difícil (+2) dá 35–55% do nível 10 em diante
  const STRENGTH = [
    { max: -2, n: 1, name: 'Folgado', tip: 'Você está bem acima dele.' },
    { max: 0, n: 1, name: 'Parelho', tip: 'Luta justa: no nível dele, quem joga bem vence mais do que perde.' },
    { max: 1, n: 2, name: 'Difícil', tip: 'Ele está acima de você. Dá para vencer, mas perde-se muito.' },
    { max: 99, n: 3, name: 'Muito perigoso', tip: 'Bem acima de você: o mais comum é perder. Suba de nível fora da arena antes.' },
  ];
  Game.foeStrength = function (hero, def) {
    const gap = def.level - hero.level + (def.quick ? -1 : def.champion ? 1 : 0), s = STRENGTH.find(x => gap <= x.max);
    return { skulls: s.n, name: s.name, tip: s.tip, gap };
  };

  // ---------- a diferença de nível pesa (só na escada) ----------
  // Com os rivais 2 níveis um do outro, a força natural do herói por nível não bastava: no fim do jogo um nível é ~3% dos pontos
  // de atributo e o rival seguinte, no nível do anterior, ainda saía 45–57% de vitória (medido, tune.js). Cada nível que o rival
  // está acima dá a ele EDGE a mais de dano e tira EDGE do seu (até EDGE_MAX níveis); acima dele, o contrário.
  const envE = g.process && g.process.env && g.process.env.AOB_EDGE;
  A.EDGE = envE ? envE.split(',').map(Number) : [0.03, 0.05, 0.07, 0.09, 0.1]; A.EDGE_MAX = 4;
  Game.levelEdge = (def, heroL, foeL) => (Game.isLadder(def) ? AoB.clamp(foeL - heroL, -A.EDGE_MAX, A.EDGE_MAX) * A.EDGE[Math.min(def.league || 0, A.EDGE.length - 1)] : 0);

  Game.sanitizeToday = function (t) {
    if (!t || typeof t !== 'object') return undefined;
    const day = Math.round(+t.day || 0), n = Math.round(+t.n || 0);
    return day > 0 ? { day: Math.min(day, 1e6), n: AoB.clamp(n, 0, A.PER_DAY) } : undefined;
  };
})(typeof window !== 'undefined' ? window : globalThis);
