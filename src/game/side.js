/* Fontes de experiência fora da escada de ligas (revisão das mecânicas, parte B): treino pago com o mestre, cartaz de procurado
 * (ele aparece no beco depois do anoitecer), descobertas (cidade, terra da estrada, floresta), torneio da semana (3 lutas seguidas,
 * sem descanso) e bicos na cidade (minijogo de ritmo). A experiência é sempre uma fração de "um nível" (xpBase do nível atual),
 * para valer o mesmo no nível 3 e no 28. Regras puras: a tela (src/ui/side.js) e os bots (tests/bots.js) usam as mesmas funções.
 * Estado no save: state.side = { train, jobs, disc, wanted, tour } — criado na primeira consulta (saves antigos chegam sem). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  // o ouro de um duelo Normal no nível L (a mesma conta de Game.rewardFor, sem os bônus do herói). Os preços e prêmios daqui são
  // múltiplos dele: em linha reta com o nível (40 + 14 por nível), o treino saía de graça no nível 25 (o duelo lá paga ~1.800) e o
  // bico não pagava nada que valesse a hora
  const duelGold = L => Game.goldAt(L) * 1.15;      // ligas por cidade: a base do ouro por nível mora em rules.js (Game.goldAt)
  const by5 = n => Math.max(5, Math.round(n / 5) * 5);
  Game.duelGoldAt = duelGold;
  const S = Game.SIDE = {
    TRAIN_XP: 0.22, TRAIN_HOURS: 6, trainCost: L => by5(1.5 * duelGold(L)),                  // 1,5 duelo de ouro por 1,5 duelo de experiência
    JOB_HOURS: 3, JOBS_PER_DAY: 2, JOB_TRIES: 5, JOB_XP: 0.015, jobGold: L => Math.max(5, Math.round(0.2 * duelGold(L))),   // por acerto (5 acertos: um duelo de ouro e 10% de um nível)
    WANTED_XP: 0.35, wantedGold: L => by5(2.5 * duelGold(L)),
    DISC: { city: 0.5, biome: 0.2, forest: 0.3 },
    TOUR_XP: 0.55, tourFee: L => by5(0.5 * duelGold(L)), tourGold: L => by5(4 * duelGold(L)),
  };
  // a fração é da curva de antes (Game.xpBase): com o ritmo mais lento (rules.js, XP_PACE) a fração de um nível de hoje encolhe junto
  const lvlXp = (hero, f) => (hero.level >= Game.MAX_LEVEL ? 0 : Math.max(1, Math.round(Game.xpBase(hero.level) * f)));
  Game.sideXp = lvlXp;
  const weekOf = day => Math.floor((Math.max(1, day) - 1) / 7) + 1;
  Game.weekOf = weekOf;
  /** Primeiro dia da semana seguinte (quando o cartaz e o torneio trocam). */
  Game.nextWeekDay = day => weekOf(day) * 7 + 1;

  Game.side = function (state) {
    if (!state.side) state.side = { train: 0, jobs: { day: 0, n: 0 }, disc: (state.world.visited || []).map(c => 'city:' + c), wanted: {}, tour: null };
    return state.side;
  };
  Game.sanitizeSide = function (s) {
    if (!s || typeof s !== 'object') return null;
    const n = (v, lo, hi) => clamp(Math.round(+v || 0), lo, hi), out = { train: n(s.train, 0, 1e6), jobs: { day: n(s.jobs && s.jobs.day, 0, 1e6), n: n(s.jobs && s.jobs.n, 0, 9) }, disc: [], wanted: {}, tour: null };
    if (Array.isArray(s.disc)) out.disc = s.disc.filter((k, i, a) => typeof k === 'string' && !!discInfo(k) && a.indexOf(k) === i);
    if (s.wanted && typeof s.wanted === 'object') for (const c in s.wanted) { const x = s.wanted[c]; if (D.cities[c] && x && ['hunt', 'done'].includes(x.st)) out.wanted[c] = { wk: n(x.wk, 1, 1e6), st: x.st, lv: n(x.lv, 1, Game.MAX_LEVEL) }; }
    const t = s.tour; if (t && typeof t === 'object' && ['on', 'won', 'out'].includes(t.st)) out.tour = { wk: n(t.wk, 1, 1e6), st: t.st, round: n(t.round, 0, 3), lv: n(t.lv, 1, Game.MAX_LEVEL) };
    return out;
  };

  // ---------- treino pago com o mestre (Mestre de Estilos) ----------
  /** { ok, why, cost, xp } — uma vez por dia; no nível máximo não ensina mais nada. */
  Game.trainCheck = function (state) {
    const hero = state.hero, sd = Game.side(state), cost = S.trainCost(hero.level), xp = lvlXp(hero, S.TRAIN_XP);
    if (hero.level >= Game.MAX_LEVEL) return { ok: false, why: 'Nível máximo: o mestre não tem mais o que ensinar.', cost, xp };
    if (sd.train === state.world.day) return { ok: false, why: 'Já treinou hoje. Volte amanhã.', cost, xp };
    if (hero.gold < cost) return { ok: false, why: `Faltam ${cost - hero.gold} de ouro.`, cost, xp };
    return { ok: true, cost, xp };
  };
  /** Paga, passa TRAIN_HOURS horas e ganha a experiência. → { cost, xp, levels } ou null. */
  Game.train = function (state) {
    const c = Game.trainCheck(state); if (!c.ok) return null;
    const hero = state.hero; hero.gold -= c.cost; Game.side(state).train = state.world.day;
    Game.advanceTime(state, S.TRAIN_HOURS); const levels = Game.gainXp(hero, c.xp);
    return { cost: c.cost, xp: c.xp, levels };
  };

  // ---------- bicos na cidade (minijogo de ritmo) ----------
  // um bico por cidade, com o som e o ícone do ofício de lá (o minijogo é o mesmo: parar o ponteiro na faixa dourada)
  D.jobs = {
    porto:     { name: 'Amarrar a carga do navio', icon: 'bag', hit: 'knock', miss: 'whiff', text: 'O contramestre paga por fardo bem amarrado. Puxe o nó quando a corda passar na marca.' },
    gorkhal:   { name: 'Quebrar pedra no Fosso', icon: 'hammer', hit: 'slam', miss: 'hit_blunt', text: 'Os orcs alargam o Fosso. Acerte a marreta no veio da pedra.' },
    sylvaneth: { name: 'Encordoar arcos', icon: 'bow', hit: 'arrow_shot', miss: 'whiff', text: 'A arqueira-chefe testa cada corda. Solte na tensão certa.' },
    kharzum:   { name: 'Malhar na forja', icon: 'anvil', hit: 'forge', miss: 'hit_blunt', text: 'O ferreiro anão bate o ritmo. Malhe quando o ferro estiver no ponto.' },
  };
  Game.jobCheck = function (state) {
    const sd = Game.side(state), w = state.world, done = sd.jobs.day === w.day ? sd.jobs.n : 0;
    if (!D.jobs[w.city]) return { ok: false, why: 'Ninguém contrata aqui.', left: 0 };
    if (done >= S.JOBS_PER_DAY) return { ok: false, why: `Já fez ${S.JOBS_PER_DAY} bicos hoje. Volte amanhã.`, left: 0 };
    if (w.time >= 20 || w.time < 6) return { ok: false, why: 'De noite ninguém contrata. Volte de manhã (6h).', left: S.JOBS_PER_DAY - done, night: true };
    return { ok: true, left: S.JOBS_PER_DAY - done };
  };
  /** Quanto paga um bico com `hits` acertos (0 a JOB_TRIES). */
  Game.jobReward = (hero, hits) => { const k = clamp(Math.round(hits), 0, S.JOB_TRIES); return { gold: S.jobGold(hero.level) * k, xp: k ? lvlXp(hero, S.JOB_XP * k) : 0 }; };
  /** Fecha o bico: passa JOB_HOURS horas, paga e conta no dia. → { gold, xp, hits, levels } ou null. */
  Game.jobDone = function (state, hits) {
    if (!Game.jobCheck(state).ok) return null;
    const sd = Game.side(state), w = state.world, hero = state.hero, r = Game.jobReward(hero, hits);
    if (sd.jobs.day !== w.day) sd.jobs = { day: w.day, n: 0 };
    sd.jobs.n++;                                    // conta no dia antes do relógio andar (um bico que vira a meia-noite é do dia em que começou)
    Game.advanceTime(state, S.JOB_HOURS);
    hero.gold += r.gold; state.stats.goldEarned += r.gold;
    return { gold: r.gold, xp: r.xp, hits: clamp(Math.round(hits), 0, S.JOB_TRIES), levels: Game.gainXp(hero, r.xp) };
  };
  /** O minijogo, determinístico pela semente: faixa (centro, largura) e velocidade de cada tentativa (voltas por segundo). */
  Game.jobRounds = function (state) {
    const r = AoB.dailyRng(state.seed, state.world.day * 10 + (Game.side(state).jobs.day === state.world.day ? Game.side(state).jobs.n : 0), 'bico:' + state.world.city), out = [];
    for (let i = 0; i < S.JOB_TRIES; i++) { const wd = 0.2 - i * 0.02; out.push({ c: +r.float(0.15 + wd / 2, 0.85 - wd / 2).toFixed(3), w: +wd.toFixed(3), speed: +(0.55 + i * 0.12).toFixed(2) }); }
    return out;
  };
  /** Acertou? p é a posição do ponteiro (0..1) quando o jogador apertou. */
  Game.jobHit = (round, p) => Math.abs(p - round.c) <= round.w / 2;

  // ---------- quem luta (cartaz e torneio): o mesmo molde dos duelos rápidos, com a sua própria semente ----------
  const HEAVY = { sword: 'h_cleave', axe: 'h_cleave', hammer: 'h_crush', dagger: 'h_knives', spear: 'h_pierce', bow: 'h_volley', staff: 'h_inferno', fist: 'h_cleave' };
  function challenger(r, level, o) {
    const tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14), origin = r.pick(D.originOrder);
    const cls = r.pick(['sword', 'axe', 'hammer', 'dagger', 'spear', 'bow', 'staff', 'fist']), kind = r.pick(['light', 'medium', 'heavy']);
    const ai = cls === 'bow' ? 'cacador' : cls === 'staff' ? 'mago' : r.pick(['bruto', 'cauteloso', 'duelista', 'tatico']);
    const prof = { for: r.int(1, 4), agi: r.int(1, 4), def: r.int(1, 4), pre: r.int(1, 3), int: cls === 'staff' ? 5 : 0, sor: r.int(0, 2) };
    const skills = cls === 'staff' ? ['fireball', 'arcane_shield'] : cls === 'bow' ? ['volley'] : cls === 'dagger' ? ['deep_cut'] : ['power_strike']; skills.push(HEAVY[cls]);
    // o nome nunca é o do herói (um cartaz com o seu próprio nome confunde); o sorteio extra só acontece nesse caso
    const sex = r.chance(0.4) ? 'f' : 'm', avoid = String(o.avoid || '').split(' ')[0]; let first = r.pick(D.duelNames[sex]);
    for (let k = 0; k < 6 && first === avoid; k++) first = r.pick(D.duelNames[sex]);
    const epi = D.forSex(r.pick(D.duelNames.epithet), sex);
    return { quick: true, name: `${first} ${epi}`, sex, league: tier, level, origin, weapon: `w_${cls}_${tier}`, offhand: cls === 'sword' && r.chance(0.5) ? `s_${tier}` : null,
      body: `b_${kind}_${tier}`, head: tier > 0 ? `h_${tier - 1}` : null, profile: prof, skills, ai,
      hpMul: +(1 + (o.hp - 1) * ramp).toFixed(2), dmgMul: +(1 + (o.dm - 1) * ramp).toFixed(2), quickGold: o.gold, quickXp: o.xp, reward: null,
      look: { sex, skin: r.pick(D.npcSkins[origin]), hair: r.pick(D.looks.hair), tint: r.pick(D.looks.tint), plume: r.pick(D.looks.plume), ...Game.npcHair(r, sex, origin), scale: r.float(0.95, 1.08) } };   // pele do povo dele (um sorteio só, como antes)
  }

  // ---------- cartaz de procurado (Quadro de cada cidade; um por semana) ----------
  /** O cartaz desta semana na cidade: { city, wk, st: 'open'|'hunt'|'done', lv, gold, xp, foe }. lv: fixado ao aceitar. */
  Game.wantedOf = function (state, city) {
    city = city || state.world.city; const sd = Game.side(state), wk = weekOf(state.world.day), cur = sd.wanted[city];
    const mine = cur && cur.wk === wk ? cur : null, lv = mine ? mine.lv : clamp(state.hero.level + 2, 1, Game.MAX_LEVEL);
    const r = AoB.dailyRng(state.seed, wk, 'cartaz:' + city), foe = challenger(r, lv, { hp: 1.25, dm: 1.2, gold: 1.0, xp: 0.55, avoid: state.hero.name });
    const ela = foe.sex === 'f' ? 'Ela' : 'Ele';
    Object.assign(foe, { id: `wanted_${city}_${wk}`, wanted: city, place: 'street', title: foe.sex === 'f' ? 'Procurada' : 'Procurado',
      intro: `O cartaz era fiel: a mesma cicatriz, o mesmo sorriso. ${ela} já sabe por que você veio.`, defeat: 'Cai de joelhos. A recompensa é sua.' });
    const crime = r.pick(['assaltos na estrada', 'roubo ao armazém do porto', 'contrabando de armas', 'fuga da prisão da guarda', 'incêndio no celeiro', 'emboscadas a caravanas']);
    return { city, wk, st: mine ? mine.st : 'open', lv, crime, gold: S.wantedGold(lv), foe, until: Game.nextWeekDay(state.world.day) };
  };
  Game.wantedAccept = function (state, city) {
    const W = Game.wantedOf(state, city); if (W.st !== 'open') return null;
    Game.side(state).wanted[W.city] = { wk: W.wk, st: 'hunt', lv: W.lv }; return Game.wantedOf(state, city);
  };
  /** O procurado está no beco desta cidade agora? (aceito, desta semana, de noite) */
  Game.wantedHere = function (state) {
    const W = Game.wantedOf(state), t = state.world.time, night = t >= 20 || t < 6;
    return W.st === 'hunt' ? { W, night } : null;
  };
  /** Vitória sobre o procurado: paga a recompensa do cartaz (uma vez). → { gold, xp, levels } */
  Game.wantedWin = function (state, foeDef) {
    const sd = Game.side(state), cur = sd.wanted[foeDef.wanted]; if (!cur || cur.st !== 'hunt') return null;
    cur.st = 'done'; const hero = state.hero, gold = S.wantedGold(cur.lv), xp = lvlXp(hero, S.WANTED_XP);
    hero.gold += gold; state.stats.goldEarned += gold; return { gold, xp, levels: Game.gainXp(hero, xp) };
  };

  // ---------- torneio da semana (aba da arena): 3 lutas seguidas, a vida não volta entre elas ----------
  const TOUR = [{ dl: 0, hp: 1.15, dm: 1.1 }, { dl: 1, hp: 1.25, dm: 1.2 }, { dl: 2, hp: 1.35, dm: 1.3 }];
  Game.TOUR_ROUNDS = TOUR.length;
  /** O torneio desta semana: { wk, st: 'open'|'on'|'won'|'out', round, lv, fee, gold, xp, foes[3] } */
  Game.tourOf = function (state) {
    // em andamento, o torneio termina mesmo que a semana vire no meio (uma luta às 23h do 7º dia)
    const sd = Game.side(state), wk0 = weekOf(state.world.day), cur = sd.tour && (sd.tour.wk === wk0 || sd.tour.st === 'on') ? sd.tour : null, wk = cur ? cur.wk : wk0, lv = cur ? cur.lv : state.hero.level;
    const r = AoB.dailyRng(state.seed, wk, 'torneio'), foes = TOUR.map((t, i) => {
      const f = challenger(r, clamp(lv + t.dl, 1, Game.MAX_LEVEL), { hp: t.hp, dm: t.dm, gold: 0.8, xp: 0.55, avoid: state.hero.name });
      return Object.assign(f, { id: `tour_${wk}_${i}`, tour: i + 1, noPenalty: true, champion: i === TOUR.length - 1, title: i === TOUR.length - 1 ? 'Campeão do Torneio' : `Torneio · luta ${i + 1}`,
        intro: i === 0 ? 'A arena lota para o torneio da semana. Três lutas, nenhum descanso.' : i === 1 ? 'Sem tempo para curativos: o próximo já está na areia.' : 'O campeão do ano passado. A multidão de pé.' });
    });
    return { wk, st: cur ? cur.st : 'open', round: cur ? cur.round : 0, lv, fee: S.tourFee(lv), gold: S.tourGold(lv), xp: lvlXp(state.hero, S.TOUR_XP), foes, until: Game.nextWeekDay(state.world.day) };
  };
  Game.tourCheck = function (state) {
    const T = Game.tourOf(state);
    if (T.st === 'won') return { ok: false, why: `Você já venceu o torneio desta semana. O próximo abre no dia ${T.until}.`, T };
    if (T.st === 'out') return { ok: false, why: `Você saiu do torneio desta semana. O próximo abre no dia ${T.until}.`, T };
    if (T.st === 'on') return { ok: true, resume: true, T };
    if (state.hero.gold < T.fee) return { ok: false, why: `Faltam ${T.fee - state.hero.gold} de ouro para a inscrição.`, T };
    return { ok: true, T };
  };
  /** Inscreve (paga a taxa) e devolve a primeira luta; em andamento, devolve a luta da vez. */
  Game.tourStart = function (state) {
    const c = Game.tourCheck(state); if (!c.ok) return null;
    if (!c.resume) { state.hero.gold -= c.T.fee; Game.side(state).tour = { wk: c.T.wk, st: 'on', round: 0, lv: c.T.lv }; }
    const T = Game.tourOf(state); return T.foes[T.round];
  };
  /** Sair no meio (voltar à praça entre as lutas): o torneio acaba, a taxa fica. */
  Game.tourQuit = function (state) { const t = Game.side(state).tour; if (t && t.st === 'on') { t.st = 'out'; return true; } return false; };
  /** Depois de cada luta do torneio. Vitória avança (a 3ª paga o prêmio); qualquer outro resultado encerra.
   * → { round, of, won, out, next?, gold?, xp?, levels? } */
  Game.tourAfter = function (state, foeDef, result) {
    const t = Game.side(state).tour; if (!t || t.st !== 'on' || foeDef.tour !== t.round + 1) return null;
    if (result !== 'win') { t.st = 'out'; return { round: t.round, of: TOUR.length, out: true }; }
    t.round++;
    if (t.round < TOUR.length) return { round: t.round, of: TOUR.length, next: Game.tourOf(state).foes[t.round] };
    t.st = 'won'; const hero = state.hero, gold = S.tourGold(t.lv), xp = lvlXp(hero, S.TOUR_XP);
    hero.gold += gold; state.stats.goldEarned += gold;
    return { round: t.round, of: TOUR.length, won: true, gold, xp, levels: Game.gainXp(hero, xp) };
  };

  // ---------- descobertas: a primeira vez em cada cidade, em cada terra da estrada e na floresta ----------
  function discInfo(key) {
    const [k, id] = key.split(':');
    if (k === 'city' && D.cities[id]) return { name: D.cities[id].name, icon: 'pin', f: S.DISC.city };
    if (k === 'biome' && D.biomes && D.biomes[id]) return { name: D.biomes[id].name, icon: 'flag', f: S.DISC.biome };
    if (key === 'forest') return { name: 'Floresta Ancestral', icon: 'tree', f: S.DISC.forest };
    return null;
  }
  Game.discInfo = discInfo;
  /** Primeira vez? Ganha a experiência e devolve { key, name, icon, xp, levels }; já visto: null. */
  Game.discover = function (state, key) {
    const info = discInfo(key), sd = Game.side(state); if (!info || sd.disc.includes(key)) return null;
    sd.disc.push(key); const xp = lvlXp(state.hero, info.f);
    return { key, name: info.name, icon: info.icon, xp, levels: Game.gainXp(state.hero, xp) };
  };
  /** Todas as descobertas possíveis (Guia e ficha): [{ key, name, icon, found }] */
  Game.discList = function (state) {
    const sd = Game.side(state), keys = D.cityOrder.map(c => 'city:' + c).concat(Object.keys(D.biomes || {}).map(b => 'biome:' + b), ['forest']);
    return keys.map(k => Object.assign({ key: k, found: sd.disc.includes(k) }, discInfo(k)));
  };
})(typeof window !== 'undefined' ? window : globalThis);
