/* O Portão do Céu: quem os anjos aceitam. Puro (roda no Node: tests/verify.js); a cena mora em src/scenes/heaven.js.
 *
 * Pedido do jogador: "se você poupar todos os anteriores um portão no canto da cidade se abre e eles te aceitam como um deles, se não
 * poupar você terá que diminuir sua imoralidade a 0 e depois pedir perdão aos anjos, assim eles vão te testar novamente e se você
 * poupar todos eles vão te aceitar".
 *
 * hero.grace = { s: 'fault' | 'trial' | 'in', who: [{ n, k, sex, hair }] }
 *  - sem nada: nunca matou um anjo. Poupar os cinco de um dia abre o portão;
 *  - fault: matou pelo menos um. O portão não abre mais por poupar: é zerar a imoralidade e tocar o Sino do Perdão;
 *  - trial: tocou o sino. Cinco anjos NOVOS descem na mesma hora (world.heaven.t conta as voltas do dia); poupar os cinco aceita,
 *    matar um devolve para fault;
 *  - in: aceito, para sempre. Os anjos param de atacar, então também não há mais como ganhar imoralidade no Céu.
 * who guarda os cinco que o aceitaram: eles moram na cidade atrás do portão e lembram de quem abriu a mão. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, K = Game.HEAVEN;
  K.BELL = 610;                                           // onde o sino fica: antes do primeiro anjo enxergar o herói (posto 1150 − visão 470)
  const HEX = /^#[0-9a-f]{6}$/i;

  Game.graceOf = hero => (hero && hero.grace && hero.grace.s) || '';
  Game.graced = hero => Game.graceOf(hero) === 'in';
  const set = (hero, s, who) => { hero.grace = { s, who: who || (hero.grace && hero.grace.who) || [] }; return hero.grace; };
  const cast5 = state => [0, 1, 2, 3, 4].map(i => { const f = Game.heavenFoe(state, i); return { n: f.name, k: f.look.angel, sex: f.look.sex, hair: f.look.hair }; });

  /** Save de antes do portão: quem já tem marca, ou matou alguém hoje, deve perdão; quem já poupou os cinco de hoje entra agora. */
  Game.graceCheck = function (state) {
    const h = state.hero, s = Game.graceOf(h); if (s || !Game.dawned || !Game.dawned(h)) return s;
    const res = Object.values(Game.heavenDay(state).res);
    if (Game.immoral(h).n || res.includes('k')) set(h, 'fault'); else if (res.length === K.ANGELS && res.every(r => r === 's')) set(h, 'in', cast5(state));
    return Game.graceOf(h);
  };
  /** O sino: { ok, why, left }. left = marcas que ainda faltam sair. */
  Game.bellWhy = function (state) {
    const h = state.hero, s = Game.graceOf(h), n = Game.immoral(h).n;
    if (s === 'in') return { ok: false, why: 'O sino já tocou por você.' };
    if (s === 'trial') return { ok: false, why: 'O perdão já foi pedido. Agora é com eles: poupe os cinco.' };
    if (s !== 'fault') return { ok: false, why: 'Você não matou ninguém daqui. Não há perdão a pedir.' };
    if (n) return { ok: false, left: n, why: `O sino não soa. Ainda há ${n === 1 ? '1 marca' : n + ' marcas'} de imoralidade em você: cada 5 seres diferentes poupados tiram uma.` };
    if (!(Game.isGift && Game.isGift(h.equipment && h.equipment.weapon))) return { ok: false, why: 'Com esta arma você não sabe poupar. Volte com a consagrada na mão.' };
    return { ok: true };
  };
  /** Pedir perdão: a passagem se enche de novo, com outros cinco. A oração do dia, se já foi feita, não volta. */
  Game.bellRing = function (state) {
    if (!Game.bellWhy(state).ok) return null;
    const d = Game.heavenDay(state); d.t = Math.min(9, (d.t || 0) + 1); d.res = {}; set(state.hero, 'trial'); return { t: d.t };
  };
  /** Depois de cada luta na passagem (chamado por applyFightResult em heaven.js). → 'in' | 'fault' | null (nada mudou) */
  Game.graceFight = function (state, spared, who) {
    const h = state.hero, s = Game.graceOf(h); if (s === 'in') return null;
    if (!spared) { if (s === 'fault') return null; set(h, 'fault'); return 'fault'; }
    const res = Object.values(Game.heavenDay(state).res);
    if (s === 'fault' || res.length < K.ANGELS || !res.every(r => r === 's')) return null;
    set(h, 'in', who); return 'in';
  };
  Game.graceCast = cast5;

  const san = Game.sanitize;
  Game.sanitize = function (s) {
    const out = san(s), v = s && s.hero && s.hero.grace; if (!v || typeof v !== 'object' || !['fault', 'trial', 'in'].includes(v.s)) return out;
    const who = (Array.isArray(v.who) ? v.who : []).filter(a => a && typeof a.n === 'string' && D.angels[a.k]).slice(0, K.ANGELS).map(a => ({ n: a.n.slice(0, 24), k: a.k, sex: a.sex === 'f' ? 'f' : 'm', hair: HEX.test(a.hair) ? a.hair : '#f1d68c' }));
    out.hero.grace = { s: v.s, who }; return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
