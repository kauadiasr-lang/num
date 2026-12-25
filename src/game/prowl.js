/* Criaturas da noite na estrada e na mata — a regra (pura, roda no Node). A parte que se vê mora em src/scenes/prowl.js.
 * Antes a noite só mudava a luz e a chance de um "vulto" num encontro planejado; quem viajava de noite não via nada diferente andando.
 * Agora, das 20h às 6h, uma criatura por trecho anda pela estrada, e cada uma acha o herói de um jeito (o verbo no mapa):
 *  - Carniçal (campos, ermo): come de costas no meio da estrada. Ouve, não vê: passo de corrida acorda de longe; andando devagar
 *    dá para passar por ele. Acordou com o herói perto (170): salta na hora. Acordou de longe: corre atrás (330), mais devagar
 *    que o herói correndo (370) — dar meia-volta correndo funciona; passar correndo por ele, não.
 *  - Afogado (costa): mora numa poça na beira. As bolhas avisam. Sobe quando alguém pisa perto e corre atrás (300): quem passou
 *    andando é alcançado; quem viu as bolhas e passou correndo escapa.
 *  - Vulto da Estrada (bosque, serra): flutua de um lado para o outro e só enxerga para a frente. Rápido (420, mais que o herói),
 *    mas desiste logo (650 de onde estava). Passar pelas costas dele e correr funciona; vir de frente, não.
 * Na luta cada uma tem a sua regra (ITEM_RULES.cr_*): o Carniçal se cura mordendo e às vezes abre corte; o Afogado deixa Lento e não sangra;
 * o Vulto usa os Espinhos Negros da mata (src/game/forest.js). Quem chega correndo golpeia primeiro (foeDef.charged).
 * Ritmo: no máximo 4 por viagem e uma a cada 7 000 unidades andadas (~33 s andando), fora das pontas, dos encontros e dos covis. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, clamp = AoB.clamp, RULES = Game.ITEM_RULES;

  // rate: quanto o "?" enche por segundo dentro do raio, [parado, andando, correndo]; fora do raio esfria (COOL)
  D.prowlers = {
    carnical: { id: 'carnical', name: 'Carniçal', biomes: ['campos', 'ermo'], creature: 'carnical', R: 300,
      rate: { feed: [0.12, 0.26, 2.4], wary: [0.5, 1.0, 2.6] }, chase: 330, giveUp: 1100, react: 0.6, wary: 12, pounce: 170,
      names: ['Carniçal da Vala', 'Carniçal Roído', 'Carniçal de Unhas Pretas', 'Carniçal da Cova Rasa'],
      lines: ['...carne quente... carne que anda...', '...ainda mexe... melhor assim...', '...osso velho cansa... você é novo...'],
      intro: 'Larga o que roía e vem de quatro, rápido demais para um morto.', defeat: 'Desaba de vez. Entre os trapos, moedas de quem ele achou antes de você.',
      tip: 'Carniçal comendo no meio da estrada: ele ouve, não vê. Andando devagar dá para passar; correndo, ele acorda.' },
    afogado: { id: 'afogado', name: 'Afogado', biomes: ['costa'], creature: 'afogado', rise: 80,
      chase: 300, giveUp: 900, react: 0.7,
      names: ['Afogado do Cais Velho', 'Afogado de Algas', 'Afogado Sem Barco', 'Afogado da Maré Baixa'],
      lines: ['...frio lá embaixo... vem ver...', '...a maré me trouxe... e vai levar você...', '...o barco afundou... fica comigo...'],
      intro: 'A poça ferve e dela sobe um corpo inchado, pingando alga, com um arpão na mão.', defeat: 'Volta a ser água e alga no chão. O arpão enferrujado fica para trás.',
      tip: 'Bolhas numa poça na beira da estrada: tem um afogado ali embaixo. Ele sobe quando alguém pisa perto. Passe correndo.' },
    vulto: { id: 'vulto', name: 'Vulto da Estrada', biomes: ['bosque', 'serra'], creature: 'corrompido', R: 420, back: 110,
      rate: { front: [0.8, 1.4, 1.7], back: [0.3, 0.6, 1.2] }, chase: 420, giveUp: 650, react: 0.5,
      names: ['Vulto de Musgo', 'Vulto Sem Rosto', 'Vulto de Cinzas', 'Vulto da Seiva Podre'],
      lines: ['...calor... me dê o seu calor...', '...a floresta está podre por dentro...', '...eu era viajante... agora sou fome...'],
      intro: 'O vulto vira de repente. Os olhos são dois carvões violeta.', defeat: 'Desmancha em folhas podres. Sobra um fio de seiva dourada.',
      tip: 'Vulto à frente: só enxerga para onde olha. Passe pelas costas dele e corra; de frente, ele vê e vem.' },
  };
  const COOL = 0.35, GAP = 7000, MAX = 4, END = 2500, CLEAR = 1200;
  Game.PROWL = { COOL, GAP, MAX, END, CLEAR };
  const nightAt = h => h >= 20 || h < 6;

  /** Qual criatura mora numa terra (null: nenhuma). */
  Game.prowlKind = biome => Object.keys(D.prowlers).find(k => D.prowlers[k].biomes.includes(biome)) || null;

  /** Quanto o "?" da criatura muda por segundo. o = { d (distância), moving, running, mode ('feed'|'wary'), behind (herói nas costas) }.
   * Negativo = esfriando (fora do raio). O Afogado não tem medidor: sobe quando alguém pisa a menos de `rise`. */
  Game.prowlSus = function (kind, o) {
    const P = D.prowlers[kind]; if (!P || !P.rate) return 0;
    const R = kind === 'vulto' && o.behind ? P.back : P.R; if (o.d > R) return -COOL;
    const row = kind === 'vulto' ? P.rate[o.behind ? 'back' : 'front'] : P.rate[o.mode === 'wary' ? 'wary' : 'feed'];
    return row[o.running ? 2 : o.moving ? 1 : 0];
  };

  /** Pode aparecer uma criatura agora? Noite no relógio, ainda não deu o máximo, longe da última e longe das pontas. */
  Game.prowlDue = function (state, x) {
    const trip = state.world.road; if (!trip || !nightAt(state.world.time)) return false;
    const R = Game.ROAD, P = trip.prowl || { n: 0, x: R.START };
    if (P.n >= MAX || Math.abs(x - P.x) < GAP) return false;
    return x > R.START + END && x < R.LEN - R.GATE - END;
  };
  /** Onde ela fica: `ahead` unidades à frente do herói (fora da tela), empurrada para longe de encontros e bocas de covil; null se não couber. */
  Game.prowlSpot = function (state, x, dir, ahead) {
    const trip = state.world.road; if (!trip) return null;
    const R = Game.ROAD, busy = (Game.encList ? Game.encList(state, 'road').map(e => e.x) : []).concat(Game.caveSpots ? Game.caveSpots(trip.from, trip.to).map(s => s.x) : [],
      Game.regionSpots ? Game.regionSpots(trip.from, trip.to).map(s => s.x + 60) : []);       // nem na boca de uma subregião
    let p = x + dir * ahead;
    for (let n = 0; n < 4 && busy.some(b => Math.abs(b - p) < CLEAR); n++) p += dir * CLEAR;
    const top = trip.to ? R.LEN - R.GATE - END * 0.6 : R.CROSS - CLEAR;      // sem destino, nada depois da placa do meio (o herói não chega lá)
    if (busy.some(b => Math.abs(b - p) < CLEAR) || Math.abs(p - R.CROSS) < CLEAR || p < R.START + END * 0.6 || p > top) return null;
    return Math.round(p);
  };
  /** Registra que uma apareceu (conta para o máximo e para a distância até a próxima). Fica no save da viagem. */
  Game.prowlMark = function (state, x) { const trip = state.world.road; if (!trip) return 0; const P = trip.prowl || (trip.prowl = { n: 0, x: Game.ROAD.START }); P.n++; P.x = Math.round(x); return P.n; };

  // perfis de luta (mesma base dos fora-da-lei: src/game/encounters.js). Vida/dano medidos com os bots (tests/bots.js, 60 lutas por
  // célula, a criatura chegando golpeando): habilidoso/médio no nível 4 / 12 / 24 —
  //   bandido da estrada 92/73 · 100/92 · 100/98   carniçal 78/72 · 88/82 · 100/100   afogado 82/77 · 92/95 · 95/85   vulto 95/67 · 98/78 · 98/88
  // Um pouco mais duras que o bandido para o bot médio porque dá para evitá-las (andar devagar, correr, passar pelas costas).
  // A primeira versão usava Corte Fundo de punho no carniçal e no vulto (sangria em cima da sangria da mordida): 28/10 no nível 4.
  const KIT = {
    carnical: { weapon: 'fist', body: 'light', profile: { for: 4, agi: 3, def: 2, pre: 3, int: 0, sor: 1 }, skills: ['power_strike', 'h_cleave'], ai: 'bruto', hp: 0.87, dm: 0.9, gold: 1.3, xp: 1.0 },
    afogado: { weapon: 'spear', body: 'light', profile: { for: 3, agi: 2, def: 3, pre: 3, int: 0, sor: 1 }, skills: ['power_strike', 'h_pierce'], ai: 'cauteloso', hp: 1.15, dm: 1.0, gold: 1.15, xp: 1.0 },
    vulto: { weapon: null, body: 'light', profile: { for: 4, agi: 3, def: 3, pre: 3, int: 1, sor: 1 }, skills: null, ai: 'bruto', hp: 0.84, dm: 0.88, gold: 1.1, xp: 1.0, mats: { seiva: [0, 1] } },
  };
  const SKILLS = { fist: ['power_strike', 'h_cleave'], dagger: ['deep_cut', 'h_knives'], axe: ['power_strike', 'h_cleave'] };       // as do fora-da-lei da mesma arma
  const SKINS = { carnical: ['#9aa58a', '#8e9a80', '#a3a993'], afogado: ['#7d97a3', '#6f8b98', '#86a0a8'], vulto: ['#6e6478', '#5e5868', '#746a7c'] };
  /** A criatura n da viagem (mesma viagem, mesmo n → a mesma criatura). place: 'road' ou 'forest' (só muda o fundo da luta). */
  Game.prowlFoe = function (state, kind, n, biome) {
    const P = D.prowlers[kind], K = KIT[kind], trip = state.world.road, hero = state.hero;
    const seed = (AoB.hashStr(`${state.seed}|${trip ? trip.seed : state.world.day}|prowl|${kind}|${n}`) >>> 0) || 1, r = AoB.makeRng(seed);
    const level = clamp(hero.level, 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
    const cls = K.weapon || r.pick(['fist', 'dagger', 'axe']), sex = r.chance(0.35) ? 'f' : 'm';
    const look = { sex, skin: r.pick(SKINS[kind]), hair: kind === 'afogado' ? '#1e2a2a' : kind === 'vulto' ? '#1a1420' : '#2a2620', tint: kind === 'afogado' ? '#2e4a44' : kind === 'vulto' ? '#2a2234' : '#4a4034',
      plume: kind === 'vulto' ? '#6a3aa0' : '#3a2a22', hairStyle: Game.pickHair(r.float(), sex, 'humano'), beard: 0, scale: +r.float(1.0, 1.07).toFixed(3) };
    if (kind === 'vulto') look.shade = true; else look.eyes = kind === 'carnical' ? 'ghoul' : 'drown';     // olhos de brasa: violeta, amarelo-pus, verde-água
    return { id: `prowl_${kind}_${seed}`, quick: true, prowl: kind, place: biome === 'bosque' ? 'forest' : 'road', biome, league: tier, level,
      name: r.pick(P.names), title: P.name, origin: kind === 'carnical' ? r.pick(['humano', 'orc']) : kind === 'afogado' ? 'humano' : r.pick(['humano', 'elfo', 'orc']), creature: P.creature,
      weapon: `w_${cls}_${tier}`, body: `b_${K.body}_${tier}`, offhand: null, head: null, profile: Object.assign({}, K.profile), skills: (K.skills || SKILLS[cls]).slice(), ai: K.ai,
      hpMul: +(K.hp * (1 + 0.08 * ramp)).toFixed(2), dmgMul: +(K.dm * (1 + 0.05 * ramp)).toFixed(2), look, quickGold: K.gold, quickXp: K.xp, mats: K.mats ? Object.assign({}, K.mats) : undefined,
      line: r.pick(P.lines), intro: P.intro, defeat: P.defeat };
  };

  // ---------- as regras na luta ----------
  // Carniçal: morder cura (a fome dele não passa) e abre corte; a cura sai de golpe que ACERTA (bloqueio ainda passa dano: cura menos)
  RULES.cr_carnical = { name: 'Fome que Não Passa', creature: 'carnical', desc: () => 'Cada golpe que acerta devolve a ele 15% do dano em vida; 20% de abrir um corte que sangra (3 turnos).',
    onHit(c) {
      if (c.dmg > 0 && c.f.hp > 0) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * 0.15)), 'drain');
      if (!c.B.over && c.t.hp > 0 && !c.t.status.bleed && c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'bleed', 3, { power: 0.03, src: c.f });
    } };
  // Afogado: o primeiro abraço já deixa Lento (chegar perto e fugir custam mais); não sangra
  RULES.cr_afogado = { name: 'Abraço do Fundo', creature: 'afogado', immune: ['bleed'], desc: () => 'Começa a luta com você Lento (2 turnos); 35% de deixar Lento de novo a cada golpe. Não sangra.',
    onStart(c) { c.B.addStatus(c.f === c.B.p ? c.B.e : c.B.p, 'slow', 2, { src: c.f }); },
    onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && !c.t.status.slow && c.B.rng.chance(0.35)) c.B.addStatus(c.t, 'slow', 2, { src: c.f }); } };
  if (D.weakness) Object.assign(D.weakness, { carnical: ['fogo', 'sagrado'], afogado: ['sagrado'] });
})(typeof window !== 'undefined' ? window : globalThis);
