/* Covis da estrada (revisão das mecânicas, parte D): uma pequena masmorra por terra — três salas, um chefe e um baú —, com a
 * entrada na beira da estrada. Puro (roda no Node).
 * Por que existe: com a arena mais lenta e com teto por liga (parte C), passar do nível da liga depende do que se faz fora dela.
 * O covil é a maior dessas fontes: cerca de 1 nível por visita, uma visita por semana em cada um dos cinco.
 * Como é: o herói entra pela boca do covil (a cena mora em src/scenes/cave.js), anda de sala em sala e luta com quem guarda cada
 * uma. A vida não volta entre as salas (é a mesma vida de sempre, src/game/vitals.js): as poções e a hora de sair contam. Cada
 * covil tem UMA regra de lugar que vale nas três lutas, para os cinco não serem o mesmo com outra cor (na mina escura os dois
 * erram mais; no covil quente os dois batem mais forte...). Vencida a sala, ela fica limpa até a semana virar; o baú abre uma vez
 * por semana. Os inimigos são do nível do herói na primeira entrada da semana (o chefe, um acima), então o covil vale em
 * qualquer ponto do jogo, e sair para subir de nível e voltar não muda quem está lá dentro.
 * Onde fica: o covil da terra de cada cidade a 20% da estrada a partir dela; o da Terra do Meio, no meio de toda viagem.
 * Estado no save: state.world.caves = { [terra]: { wk, lv, room, chest } } (saves de antes chegam sem). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, clamp = AoB.clamp;
  const ROOMS = 3, AT_CITY = 0.2, AT_MID = 0.54;   // o do meio um pouco depois da metade: na metade a estrada já mostra a faixa "Meio caminho"
  // por sala: nível acima do herói, vida, dano, e quanto da experiência/ouro de uma luta rápida ela paga. Calibrado com os bots
  // (tests/bots.js --side): o bot médio limpa o covil do seu nível ~2 de 3 vezes com as poções que leva
  // (medido em node: as três salas + o baú dão 1,16 nível no nível 2, 0,99 no 8 e 0,88 no 29 — perto de um nível em qualquer ponto)
  const ROOM = [
    { lv: 0, hp: 0.95, dm: 0.95, xp: 0.42, gold: 0.6 },
    { lv: 0, hp: 1.0, dm: 1.0, xp: 0.5, gold: 0.7 },
    { lv: 1, hp: 1.2, dm: 1.06, xp: 0.75, gold: 1.0 },
  ];
  // o baú do fundo: fração de um nível, ouro em duelos do nível, uma peça de equipamento e uma poção
  const CHEST = { xp: 0.25, gold: 2 };
  Game.CAVE = { ROOMS, AT_CITY, AT_MID, ROOM, CHEST };

  // ---------- os cinco covis ----------
  // rooms: título de quem guarda as salas 1 e 2 ("|" = masculino|feminino). boss: título e apelidos do chefe. rule: a regra do lugar.
  // tone: as cores da pedra (o desenho mora em src/render/cave.js). lines: o que dizem quando o herói chega perto.
  D.caves = {
    costa:  { id: 'costa', name: 'Gruta dos Contrabandistas', icon: 'drop', kind: 'gruta', rule: 'agua',
      rooms: ['Vigia da Gruta', 'Contrabandista'], boss: { title: 'Capitão do Sal|Capitã do Sal', nick: ['Maré-Negra', 'Dente-de-Sal', 'Sem-Âncora'] },
      tone: { wall: '#4a5a66', wall2: '#36444e', floor: '#5d6a6e', accent: '#5fb0e0', water: true },
      lines: ['Ninguém entra na gruta sem pagar o sal.', 'O mar trouxe você? Ele leva de volta.', 'A carga é nossa. A maré também.'],
      text: 'Na beira da Costa Helênica, onde o mar entra na pedra. Contrabandistas guardam o que chega de barco à noite.' },
    campos: { id: 'campos', name: 'Cripta do Rei Sem Nome', icon: 'skull', kind: 'cripta', rule: 'silencio',
      rooms: ['Saqueador de Túmulos|Saqueadora de Túmulos', 'Coveiro Armado|Coveira Armada'], boss: { title: 'Guardião da Cripta|Guardiã da Cripta', nick: ['Pó-de-Rei', 'Mão-Fria', 'Sem-Lápide'] },
      tone: { wall: '#5a5248', wall2: '#433c34', floor: '#6a6050', accent: '#d8c27a' },
      lines: ['O rei não reclama. Nós também não.', 'Aqui embaixo, fale baixo. Ou não fale.', 'Tudo o que brilha aqui já tem dono: eu.'],
      text: 'Na Terra do Meio, no meio de toda viagem. A cripta de um rei que ninguém lembra, saqueada por quem lembra do ouro.' },
    ermo:   { id: 'ermo', name: 'Covil dos Ossos', icon: 'flame', kind: 'covil', rule: 'calor',
      rooms: ['Batedor do Covil|Batedora do Covil', 'Quebra-Crânios'], boss: { title: 'Chefe de Guerra', nick: ['Osso-Rubro', 'Dente-Quebrado', 'Pele-de-Brasa'] },
      tone: { wall: '#6a3a2a', wall2: '#4e2a1e', floor: '#7a4a34', accent: '#e0583a', heat: true },
      lines: ['Fraco não sai do covil.', 'Os ossos na entrada eram de gente forte.', 'Gorkhal não manda aqui. Eu mando.'],
      text: 'No Ermo Vermelho, perto de Gorkhal. Saqueadores orcs que nem os Mestres querem por perto.' },
    bosque: { id: 'bosque', name: 'Ruína das Raízes', icon: 'leaf', kind: 'ruina', rule: 'raizes',
      rooms: ['Caçador Clandestino|Caçadora Clandestina', 'Armadilheiro|Armadilheira'], boss: { title: 'Senhor da Ruína|Senhora da Ruína', nick: ['Folha-Seca', 'Galho-Torto', 'Olho-de-Musgo'] },
      tone: { wall: '#4e5a44', wall2: '#3a4434', floor: '#5a5a40', accent: '#7ad08a', vines: true },
      lines: ['As raízes guardam melhor que nós.', 'Sylvaneth esqueceu esta ruína. Nós não.', 'Um passo errado e a raiz segura o seu pé.'],
      text: 'No Bosque de Sylvaneth. Um templo élfico engolido pelas raízes, hoje esconderijo de caçadores clandestinos.' },
    serra:  { id: 'serra', name: 'Mina Esquecida', icon: 'hammer', kind: 'mina', rule: 'escuro',
      rooms: ['Minerador Desertor|Mineradora Desertora', 'Capanga da Mina'], boss: { title: 'Capataz', nick: ['Picareta', 'Veio-Negro', 'Barba-de-Carvão'] },
      tone: { wall: '#4a4a52', wall2: '#34343c', floor: '#55524c', accent: '#9ad0ff', crystals: true },
      lines: ['O veio é nosso. A escuridão também.', 'Aqui embaixo ninguém ouve você gritar.', 'Kharzum fechou a mina. Nós abrimos de novo.'],
      text: 'Na Serra de Kharzum. Uma mina que os anões fecharam e os desertores abriram de novo, sem lampião sobrando.' },
  };
  D.caveOrder = ['costa', 'campos', 'ermo', 'bosque', 'serra'];
  // a regra de cada covil: vale nas três lutas de lá dentro, para os DOIS lados (é o lugar, não um presente)
  D.caveRules = {
    agua:     { name: 'Água pela canela', icon: 'drop', text: 'Os dois começam Lentos por 2 turnos: chegar perto custa mais, quem luta de longe respira.', st: [['slow', 2]] },
    silencio: { name: 'Silêncio da cripta', icon: 'mute', text: 'Ninguém usa habilidades nos 2 primeiros turnos: só aço e passo.', st: [['silence', 2]] },
    calor:    { name: 'Calor do covil', icon: 'flame', text: 'Os dois começam com Fúria por 2 turnos (+25% de dano): lutas curtas, guarda vale ouro.', st: [['fury', 2]] },
    raizes:   { name: 'Raízes no chão', icon: 'tree', text: 'Os dois começam Enraizados: no primeiro turno ninguém anda, só arco e feitiço alcançam.', st: [['root', 1]] },
    escuro:   { name: 'Escuro da mina', icon: 'eye', text: 'Os dois começam Ofuscados por 2 turnos (−35 de precisão): golpe grande erra muito.', st: [['blind', 2]] },
  };

  // ---------- na estrada ----------
  /** Covis de uma viagem: [{ id, x }] — o da terra de saída, o da Terra do Meio e o da terra de chegada (um por terra). Sem destino
   * (antes da placa do meio), só os que ficam antes da placa: a cripta da Terra do Meio fica logo depois dela, no caminho escolhido. */
  Game.caveSpots = function (from, to) {
    const LEN = Game.ROAD.LEN, a = D.cityBiome[from], b = D.cityBiome[to], out = [];
    if (D.caves[a]) out.push({ id: a, x: Math.round(LEN * AT_CITY) });
    if (!to) return out;
    out.push({ id: 'campos', x: Math.round(LEN * AT_MID) });
    if (D.caves[b] && b !== a) out.push({ id: b, x: Math.round(LEN * (1 - AT_CITY)) });
    return out;
  };

  // ---------- a semana de cada covil ----------
  const store = state => (state.world.caves = state.world.caves || {});
  /** Estado do covil nesta semana: { wk, lv, room, chest }. Semana nova = covil cheio de novo (a tabela velha é trocada aqui). */
  Game.caveState = function (state, id) {
    const all = store(state), wk = Game.weekOf(state.world.day), cur = all[id];
    if (cur && cur.wk === wk) return cur;
    return (all[id] = { wk, lv: 0, room: 0, chest: false });
  };
  /** Só olhar (a estrada mostra o estado de cada boca sem gravar nada no save). */
  Game.cavePeek = function (state, id) { const c = (state.world.caves || {})[id]; return c && c.wk === Game.weekOf(state.world.day) ? c : { wk: Game.weekOf(state.world.day), lv: 0, room: 0, chest: false }; };
  /** Ainda há o que fazer lá dentro nesta semana? (sala por vencer ou baú fechado) */
  Game.caveOpen = (state, id) => { const c = Game.cavePeek(state, id); return c.room < ROOMS || !c.chest; };
  /** Entrou: o nível de quem mora lá fica o do herói na primeira entrada da semana. */
  Game.caveEnter = function (state, id) {
    if (!D.caves[id] || (Game.caveUnlocked && !Game.caveUnlocked(state, id))) return null;     // trancado: a missão da taverna abre (src/game/unlocks.js)
    const c = Game.caveState(state, id);
    if (!c.lv) c.lv = state.hero.level;
    return c;
  };

  // ---------- quem guarda cada sala ----------
  // o chefe de cada covil tem a sua assinatura (src/game/signatures.js); a força dele é acertada para ela não mudar o quanto se vence
  const BOSS_TUNE = { costa: 1.06, bosque: 0.93 };
  /** Inimigo da sala (0, 1 ou 2 = chefe). Mesma semana e mesmo save → o mesmo inimigo (recarregar não troca ninguém). */
  Game.caveFoe = function (state, id, room) {
    const C = D.caves[id], c = Game.caveState(state, id); if (!C || room < 0 || room >= ROOMS) return null;
    const P = ROOM[room], boss = room === ROOMS - 1, r = AoB.makeRng((AoB.hashStr(`${state.seed}|covil|${id}|${c.wk}|${room}`) >>> 0) || 1);
    const K = Game.outlawKit(r, id), G = t => D.forSex(t, K.sex), base = c.lv || state.hero.level;
    // três salas, três pessoas: um nome repetido da sala de antes é sorteado de novo (com a mesma semente, então sempre o mesmo)
    const before = []; for (let j = 0; j < room; j++) before.push(Game.caveFoe(state, id, j).name.split(' ')[0]);
    for (let n = 0; n < 6 && before.includes(K.name); n++) K.name = r.pick(Game.outlawNames(K.origin, K.sex));
    const level = clamp(base + P.lv, 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
    const name = boss ? `${K.name} ${G(r.pick(C.boss.nick))}` : `${K.name} ${G(r.pick(['Faca-Cega', 'Dedo-Torto', 'o Manco|a Manca', 'Olho-de-Vidro', 'Sem-Dente', 'Pé-de-Lama', 'Mão-Leve', 'Cara-Cortada']))}`;
    const ele = G('Ele|Ela'), title = boss ? G(C.boss.title) : G(C.rooms[room]);
    if (boss) { K.look.scale = Math.max(K.look.scale, 1.06); K.look.plume = C.tone.accent; }
    const intro = boss ? `${ele} se levanta devagar do fundo do covil. Tudo o que tem lá atrás é ${G('dele|dela')}.` : room === 0 ? `${ele} pega a arma encostada na pedra.` : `${ele} sai da sombra da sala.`;
    const defeat = boss ? 'Cai de joelhos. As pedras do teto tremem; o baú do fundo fica sem dono.' : 'Cai na pedra fria. A passagem para a próxima sala fica livre.';
    const def = { id: `cave_${id}_${c.wk}_${room}`, quick: true, cave: { id, room }, place: 'cave', caveKind: C.kind, biome: id, league: tier, level, name, title, origin: K.origin,
      champion: boss || undefined, weapon: `w_${K.cls}_${tier}`, body: `b_${boss ? 'medium' : 'light'}_${tier}`, offhand: null, head: boss && tier > 0 ? `h_${tier - 1}` : null,
      profile: K.profile, skills: K.skills, ai: K.ai, hpMul: +(P.hp * (1 + 0.08 * ramp) * (boss && BOSS_TUNE[id] || 1)).toFixed(2), dmgMul: +(P.dm * (1 + 0.05 * ramp) * (boss && BOSS_TUNE[id] || 1)).toFixed(2),
      look: K.look, quickGold: P.gold, quickXp: P.xp, line: r.pick(C.lines), intro, defeat };
    // jornada da cidade no capítulo do covil (src/game/journey.js): quem espera no fundo é o mandante, não o chefe da semana
    return boss && Game.journeyBoss ? Game.journeyBoss(state, id, def) : def;
  };
  /** Venceu quem guardava a sala: ela fica limpa até a semana virar. Devolve { room, cleared } (cleared = era o chefe). */
  Game.caveWin = function (state, foe) {
    const x = foe && foe.cave; if (!x || !D.caves[x.id]) return null;
    const c = Game.caveState(state, x.id); c.room = Math.max(c.room, Math.min(ROOMS, x.room + 1));
    return { id: x.id, room: x.room, cleared: c.room >= ROOMS };
  };
  /** O baú do fundo (depois do chefe, uma vez por semana): experiência, ouro, uma peça de equipamento e uma poção. */
  Game.caveChest = function (state, id) {
    const c = Game.caveState(state, id); if (!D.caves[id] || c.room < ROOMS || c.chest) return null;
    c.chest = true;
    const h = state.hero, r = AoB.makeRng((AoB.hashStr(`${state.seed}|bau|${id}|${c.wk}`) >>> 0) || 1);
    const gold = Math.max(5, Math.round(CHEST.gold * Game.duelGoldAt(h.level) / 5) * 5), xp = Game.sideXp(h, CHEST.xp);
    return Game.encPay(state, { gold, xp, items: [Game.gearDrop(state, r), Game.potFor(state)].filter(Boolean) });
  };

  // ---------- a regra do lugar (vale para os dois lados) ----------
  const RULES = Game.ITEM_RULES;
  for (const rid in D.caveRules) {
    const R = D.caveRules[rid];
    RULES['cave_' + rid] = { name: R.name, desc: () => R.text,
      onStart(c) { const B = c.B, o = B.p === c.f ? B.e : B.p; for (const [st, n] of R.st) { B.addStatus(c.f, st, n, { src: o }); B.addStatus(o, st, n, { src: c.f }); } B.emit({ t: 'ench', id: 'cave', side: c.f.side, rule: rid }); } };
  }
  /** Prepara o lutador do herói para uma luta no covil (a cena de luta chama; os bots e os testes também). */
  Game.cavePrepare = function (hf, foe) {
    const C = foe && foe.cave && D.caves[foe.cave.id]; if (!C) return hf;
    const id = 'cave_' + C.rule; if (!hf.d.rules.some(x => x.id === id)) hf.d.rules.push({ id, rt: 0, place: true });   // place: sobrevive à troca de arma (Game.rederive)
    return hf;
  };

  // ---------- save ----------
  Game.sanitizeCaves = function (src) {
    if (!src || typeof src !== 'object') return undefined;
    const out = {}, n = (v, lo, hi) => clamp(Math.round(+v || 0), lo, hi);
    for (const id in src) { const c = src[id]; if (!D.caves[id] || !c || typeof c !== 'object') continue; out[id] = { wk: n(c.wk, 1, 1e6), lv: n(c.lv, 0, Game.MAX_LEVEL), room: n(c.room, 0, ROOMS), chest: !!c.chest && n(c.room, 0, ROOMS) >= ROOMS }; }
    return Object.keys(out).length ? out : undefined;
  };

  // ---------- guia ----------
  if (AoB.guidePage) AoB.guidePage({ id: 'covis', label: 'Covis', icon: 'skull', order: 61.5, build() {
    const pct = f => Game.lvlPct(f) + '%';
    return [
      { title: 'Como funcionam', intro: 'Cinco covis, um em cada terra, com a entrada na beira da estrada (o mapa da viagem mostra). Três salas: dois guardas e o chefe, depois o baú. A vida não volta entre as salas; dá para sair a qualquer hora e voltar depois.', steps: [
        { icon: 'sword', name: 'Quem mora lá', text: 'Do seu nível na primeira entrada da semana; o chefe, um acima e mais forte. Sair para subir de nível não muda quem está lá dentro.' },
        { icon: 'hourglass', name: 'Uma vez por semana', text: 'Sala vencida fica limpa até a semana virar. O baú abre uma vez por semana. Semana nova, covil cheio de novo.' },
        { icon: 'star', name: 'O que rende', text: `Cada sala paga como uma luta (o chefe, quase uma inteira). O baú: ${pct(CHEST.xp)} de um nível, ouro, uma peça de equipamento e uma poção. Ao todo, perto de um nível. Não tem o teto da liga.` }] },
      { title: 'Os covis', intro: 'Cada um tem uma regra que vale nas três lutas de lá, para os dois lados.', entries: D.caveOrder.map(id => { const C = D.caves[id], R = D.caveRules[C.rule]; return { icon: C.icon, name: C.name, tags: [['pin', D.biomes[id].name], [R.icon, R.name]], text: `${C.text} ${R.text}` }; }) },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
