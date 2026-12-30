/* Encontros e pedidos de viagem. Puro (roda no Node).
 * No jogo antigo os "eventos de estrada" eram sorteados a cada clique e apareciam numa janela: um menu. Aqui cada encontro é uma
 * coisa parada num ponto do caminho — uma carroça tombada, um altar, bandidos em volta do fogo, alguém pedindo ajuda — que o herói
 * vê chegando de longe e decide se usa, contorna ou ignora. Os pedidos (buscar, colher, entregar, escoltar, defender, caçar) só nascem
 * desses encontros e só existem durante a viagem: terminam na chegada (pagos no portão) ou com ela (perdidos, sem castigo).
 * Para não repetir: cada viagem planeja seus encontros na partida (mesma semente → mesmo plano; recarregar não troca nada), evita os
 * que apareceram nas últimas viagens (state.world.encSeen), nunca põe dois combates nem dois pedidos seguidos, deixa trechos quietos
 * entre um e outro, e cada encontro tem variações (quem é, o que diz, o que pede, o que dá) e um sabor por terra e por hora (o altar
 * do mar não é o totem do ermo; de noite os bandidos dormem em volta do fogo). A Floresta Ancestral ganha um encontro por dia, da
 * mesma tabela (os que fazem sentido no meio da mata).
 * Estados de um encontro (ev.s): 0 novo · 1 em andamento (pedido aceito, guardião acordado) · 2 resolvido · 3 perdido/recusado. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, clamp = AoB.clamp;
  const NEW = 0, ACTIVE = 1, DONE = 2, GONE = 3;
  Game.ENC = { NEW, ACTIVE, DONE, GONE };

  // ---------- quem se encontra ----------
  const NAMES = {
    humano: { m: ['Dimas', 'Teodoro', 'Nikos', 'Basílio', 'Leandro', 'Fílon', 'Ágato', 'Cleon', 'Mirón'], f: ['Helena', 'Dafne', 'Ione', 'Calista', 'Melina', 'Zoé', 'Irene', 'Téia'] },
    orc: { m: ['Gruk', 'Mazog', 'Throk', 'Urzag', 'Brog', 'Kraz', 'Ogrim'], f: ['Shagra', 'Urza', 'Gasha', 'Morka', 'Bolga'] },
    elfo: { m: ['Faelar', 'Ilyndor', 'Saelon', 'Thalion', 'Erevan'], f: ['Lirael', 'Naeris', 'Sylwen', 'Aeris', 'Ithil'] },
    anao: { m: ['Borin', 'Durgan', 'Thrar', 'Gimrik', 'Balgar'], f: ['Hilda', 'Dagna', 'Brunna', 'Thora'] },
  };
  const SKIN = D.npcSkins;          // os tons de cada povo (src/game/progression.js): só o jogador tem pele livre
  // fora-da-lei de cada terra: título, gente, armas e o que gritam (o bando da costa não é o do ermo).
  // Título com "|" = masculino|feminino (D.forSex): quase um terço dos salteadores é mulher.
  D.outlaws = {
    costa:  { title: 'Salteador da Costa|Salteadora da Costa', origins: ['humano'], weapons: ['dagger', 'sword'], tint: ['#3a4a5e', '#5a3a3a'], line: ['A bolsa ou o mar. Escolha rápido.', 'Turista? Que sorte a nossa.'] },
    campos: { title: 'Salteador dos Campos|Salteadora dos Campos', origins: ['humano', 'orc'], weapons: ['axe', 'spear'], tint: ['#5a4a2e', '#4a3a2a'], line: ['Pedágio dos campos. Preço: tudo.', 'Ninguém passa sem pagar o Bando do Trigo.'] },
    ermo:   { title: 'Saqueador do Ermo|Saqueadora do Ermo', origins: ['orc'], weapons: ['axe', 'hammer'], tint: ['#5a2a1e', '#3a2a22'], line: ['Água, ouro ou sangue. Gorkhal aceita os três.', 'Fraco não atravessa o ermo.'] },
    bosque: { title: 'Caçador Clandestino|Caçadora Clandestina', origins: ['elfo', 'humano'], weapons: ['bow', 'dagger'], tint: ['#2e3e2a', '#3a3a2a'], line: ['Esta trilha é nossa. As árvores não reclamam.', 'Um passo a mais e a flecha decide.'] },
    serra:  { title: 'Desertor de Kharzum|Desertora de Kharzum', origins: ['anao'], weapons: ['hammer', 'axe'], tint: ['#3e3e46', '#4a3a2e'], line: ['Kharzum me expulsou. Você paga a conta.', 'Pedra, martelo e a sua bolsa.'] },
  };
  // altares de cada terra: a quem se oferece e o que o deus dá (um presságio que vale nas 2 próximas lutas)
  D.omens = {
    costa:  { name: 'Favor do Mar', shrine: 'Altar do Mar', icon: 'drop', color: '#5fb0e0', text: 'Começa a luta com Barreira (15% da vida).' },
    campos: { name: 'Sorte do Caminho', shrine: 'Oratório dos Campos', icon: 'coin', color: '#e0c060', text: 'Vitórias rendem +25% de ouro.' },
    ermo:   { name: 'Fúria do Totem', shrine: 'Totem de Ossos', icon: 'flame', color: '#e0583a', text: 'Começa a luta com Fúria (+25% de dano) por 2 turnos.' },
    bosque: { name: 'Passo do Cervo', shrine: 'Pedra das Folhas', icon: 'leaf', color: '#7ad08a', text: 'Começa a luta com Evasão: o primeiro golpe certeiro do rival erra.' },
    serra:  { name: 'Pele de Pedra', shrine: 'Pedra Rúnica', icon: 'shield', color: '#b8b8c8', text: 'Começa a luta com Santuário (3 turnos sem estados ruins) e Guarda.' },
  };
  // o bicho raro de cada terra (aproximar andando: correr espanta); a bênção é o presságio da terra
  const RARE = { costa: 'coelho', campos: 'coelho', ermo: 'lagarto', bosque: 'cervo', serra: 'cabra' };
  D.rareAnimals = { coelho: 'Lebre Dourada', lagarto: 'Lagarto Rubro', cervo: 'Cervo Branco', cabra: 'Cabra de Prata' };

  // ---------- a tabela de encontros ----------
  // kind: fight (luta à vista) · quest (dá um pedido) · find (achado) · meet (conversa, loja, altar, descanso).
  // places: onde aparece (estrada, floresta). when: só de dia / só de noite. ahead: estrada que precisa sobrar à frente (pedidos
  // com coisas espalhadas adiante). nv: quantas variações. w: peso no sorteio.
  D.encounters = {
    carroca:    { name: 'Carroça tombada', icon: 'anvil', kind: 'quest', nv: 2, w: 1, places: ['road'] },
    mercador:   { name: 'Mercador de estrada', icon: 'coin', kind: 'meet', nv: 3, w: 1, places: ['road'] },
    altar:      { name: 'Altar antigo', icon: 'sun', kind: 'meet', nv: 1, w: 0.9, places: ['road'] },
    fogueira:   { name: 'Fogueira de viajantes', icon: 'flame', kind: 'meet', nv: 2, w: 0.9, places: ['road'] },
    ruinas:     { name: 'Ruínas', icon: 'gate', kind: 'find', nv: 3, w: 0.9, places: ['road'] },
    tesouro:    { name: 'Brilho no mato', icon: 'sparkle', kind: 'find', nv: 3, w: 0.8, places: ['road', 'forest'] },
    bandidos:   { name: 'Bandidos', icon: 'skull', kind: 'fight', nv: 2, w: 1.1, places: ['road'] },
    duelo:      { name: 'Gladiador viajante', icon: 'crown', kind: 'fight', nv: 1, w: 0.7, places: ['road'] },
    animal:     { name: 'Bicho raro', icon: 'paw', kind: 'meet', nv: 1, w: 0.7, places: ['road', 'forest'], when: 'day' },
    patrulha:   { name: 'Patrulha', icon: 'shield', kind: 'quest', nv: 2, w: 0.8, places: ['road'], ahead: 9000 },
    herbalista: { name: 'Herbalista', icon: 'leaf', kind: 'quest', nv: 1, w: 0.8, places: ['road', 'forest'], when: 'day', ahead: 9000 },
    mensageiro: { name: 'Mensageiro manco', icon: 'scroll', kind: 'quest', nv: 1, w: 0.7, places: ['road'], ahead: 11000 },
    perdido:    { name: 'Viajante perdido', icon: 'flag', kind: 'quest', nv: 2, w: 0.8, places: ['road', 'forest'], ahead: 8000 },
    ferido:     { name: 'Gladiador ferido', icon: 'heart', kind: 'quest', nv: 1, w: 0.8, places: ['road', 'forest'] },
    atacado:    { name: 'Viajante em apuros', icon: 'sword', kind: 'fight', nv: 2, w: 1, places: ['road', 'forest'] },
    // luta obrigatória: vem pela estrada direto para você (v0) ou sai do mato depois que você passa (v1); corre mais que você e não
    // desiste — quando chega, a luta começa com o golpe dele (foeDef.charged, src/game/combat.js)
    salteador:  { name: 'Salteador', icon: 'sword', kind: 'fight', nv: 2, w: 0.9, places: ['road', 'forest'] },
  };
  const QUEST_OF = { carroca: v => (v === 1 ? 'buscar' : null), herbalista: () => 'coleta', mensageiro: () => 'entrega', perdido: () => 'escolta', patrulha: v => (v === 1 ? 'cacada' : null), ferido: () => 'aliado' };
  // os pedidos: nome, ícone e o texto curto do rastreador (o {n}/{need} vem do encontro)
  D.quests = {
    buscar:  { name: 'Objeto perdido', icon: 'search', verb: 'Achar e devolver' },
    coleta:  { name: 'Colheita', icon: 'leaf', verb: 'Colher e entregar' },
    entrega: { name: 'Entrega', icon: 'scroll', verb: 'Levar até a cidade' },
    escolta: { name: 'Escolta', icon: 'flag', verb: 'Levar até a cidade' },
    cacada:  { name: 'Caçada', icon: 'skull', verb: 'Vencer o procurado' },
    aliado:  { name: 'Aliado', icon: 'heart', verb: 'Luta do seu lado' },
  };
  Game.questOf = ev => { const f = QUEST_OF[ev.t]; return f ? f(ev.v) : null; };
  // o que cada encontro é, em uma frase (guia do jogo e jornal); o jogo encontra o resto andando
  D.encText = {
    carroca: 'Uma roda quebrada (meia hora de conserto) ou uma roda que rolou lá para trás: buscar e devolver.',
    mercador: 'Quatro coisas à venda, às vezes uma peça de equipamento. Some quando você vai embora.',
    altar: 'Uma oferenda em ouro dá o presságio da terra por 2 lutas.',
    fogueira: 'Descansar 1 hora deixa descansado. De noite, quem está na fogueira conta onde há um achado.',
    ruinas: 'Procurar: um baú, uma inscrição (experiência) ou um saqueador que acorda.',
    tesouro: 'Um brilho no mato: moedas, um frasco — ou uma isca de ladrão.',
    bandidos: 'Um acampamento. De costas ou dormindo eles não veem: chegue andando e ataque de surpresa (o rival começa Exposto). Correndo, eles veem de longe e vêm atrás; quem alcança golpeia primeiro.',
    duelo: 'Um gladiador que treina na beira da estrada aceita um duelo. Perder não custa ouro.',
    animal: 'Um bicho raro da terra. Chegue andando: dá a bênção da terra. Correndo, ele foge para sempre.',
    patrulha: 'Guardas contam onde está a próxima luta, ou pedem para caçar um procurado (paga no portão).',
    herbalista: 'Pede ervas que crescem mais à frente. Duas de três já pagam; todas dão um antídoto.',
    mensageiro: 'Uma carta para a guilda da cidade. Um ladrão espera mais à frente: lute ou entregue a carta.',
    perdido: 'Leve o viajante até o portão. Ele segue você; às vezes há uma emboscada no caminho.',
    ferido: 'Uma poção (ou ouro para o curandeiro) e ele luta do seu lado nas 2 próximas lutas.',
    atacado: 'Alguém sendo assaltado. Defender é uma luta; ir embora encerra o encontro.',
    salteador: 'Alguém vem direto para você, de arma na mão (ou sai do mato depois que você passa). Corre mais que você: a luta é obrigatória e o primeiro golpe é dele.',
  };

  // ---------- o lugar (estrada ou floresta) ----------
  const FOREST = { x: 2610, spots: [745, 1115, 3365], exit: 170 };   // o encontro do dia fica entre a última Árvore Anciã e o altar
  Game.ENC_FOREST = FOREST;
  const store = (state, place) => (place === 'forest' ? state.world.fenc : state.world.road);
  Game.encStore = store;
  Game.encList = (state, place) => { const s = store(state, place); return (s && s.ev) || []; };
  const rngOf = (st, i, salt) => AoB.makeRng(AoB.hashStr(`${st.seed}|${i}|${salt}`));
  const hourAt = (state, x, trip) => { const R = Game.ROAD; return ((state.world.time + (x - trip.x) / R.LEN * R.HOURS) % 24 + 24) % 24; };
  const nightAt = h => h >= 20 || h < 6;

  // quais podem cair num ponto: lugar, terra, hora, sobra de estrada e o que já saiu nesta viagem
  function candidates(place, biome, night, room, used) {
    return Object.keys(D.encounters).filter(id => {
      const E = D.encounters[id];
      if (!E.places.includes(place) || used.includes(id)) return false;
      if (E.when === 'day' && night) return false;
      if (E.when === 'night' && !night) return false;
      if (E.ahead && room < E.ahead) return false;
      return true;
    });
  }
  // visto há pouco pesa menos. Cada viagem grava 12 entradas (o tipo e o tipo na terra): visto na última viagem quase some (0,15),
  // na anterior pesa a metade. A memória guarda 2 viagens (o dia da mata grava 1 entrada e quase não mexe na conta).
  const SEEN_MAX = 24;
  function seenPenalty(seen, id) { const i = seen.lastIndexOf(id); if (i < 0) return 1; const age = seen.length - 1 - i; return age < 12 ? 0.15 : 0.5; }
  function remember(state, ids) { const w = state.world; w.encSeen = (w.encSeen || []).concat(ids).slice(-SEEN_MAX); }
  Game.ENC_SEEN_MAX = SEEN_MAX;

  // coisas espalhadas que um pedido usa (a roda caída, as ervas, o ladrão, o procurado, a emboscada), longe dos outros encontros
  // lo2/hi2: o trecho onde as coisas podem cair (numa viagem sem destino, nada passa da placa do meio)
  function spots(t, v, x, rng, place, evXs, lo2, hi2) {
    if (place === 'forest') return t === 'herbalista' ? FOREST.spots.slice() : [];
    const R = Game.ROAD, hi = hi2 != null ? hi2 : R.LEN - R.GATE - 1400, lo = lo2 != null ? lo2 : R.START + 900;
    // dir: para que lado fugir de um lugar ocupado (a roda que rolou para trás continua atrás: foge para trás)
    // procura o lugar livre mais perto, primeiro para o lado pedido e depois para o outro (com as entradas das subregiões a estrada
    // ficou mais cheia: andar só para um lado em saltos de 1 100 às vezes acabava as tentativas em cima de uma parada)
    const free = (p, dir = 1) => { p = clamp(Math.round(p), lo, hi); const ok = q => !evXs.some(e => Math.abs(e - q) < 1000); if (ok(p)) return p;
      for (let n = 1; n <= 14; n++) for (const d of [dir, -dir]) { const q = clamp(p + d * n * 550, lo, hi); if (ok(q)) return q; } return p; };
    if (t === 'carroca' && v === 1) return [free(Math.max(lo, x - rng.int(2600, 4200)), -1)];       // a roda rolou lá para trás: é preciso voltar
    if (t === 'herbalista') { const a = x + 1700; return [0, 1, 2].map(j => free(a + j * rng.int(2100, 3000))); }
    if (t === 'mensageiro') return [free(x + rng.int(6000, 9000))];                              // o ladrão que quer a carta
    if (t === 'patrulha' && v === 1) return [free(x + rng.int(5000, 8500))];                    // o procurado
    if (t === 'perdido' && v === 1) return [free(x + rng.int(4500, 7000))];                     // emboscada atrás do viajante
    return [];
  }

  // Planeja as paradas de um trecho [lo, hi) e junta em ev. Os limites valem para a viagem toda (seis paradas, duas lutas, dois
  // pedidos, nunca dois do mesmo tipo seguidos), contando o que já está em ev. Paradas com trechos quietos entre elas (~30 a 50 s
  // andando). As bocas dos covis (src/game/cave.js), as paradas das jornadas aceitas (src/game/journey.js) e a placa da encruzilhada
  // ficam livres: um encontro ali taparia a entrada (e a placa precisa estar à mão para escolher o caminho).
  // o: { lo, hi } onde as paradas podem ficar; first: distância da primeira a partir de lo; cap: no máximo quantas paradas novas;
  // [slo, shi]: onde as coisas dos pedidos caem; end: onde a estrada acaba para quem está nela (o portão, ou a placa sem destino).
  function planLeg(state, trip, rng, ev, o) {
    const { lo, hi, first, cap, slo, shi, end } = o;
    const R = Game.ROAD, L = Game.roadLayout(trip.from, trip.to), seen = state.world.encSeen || [], used = ev.map(e => e.t), xs = [];
    const caveXs = (Game.caveSpots ? Game.caveSpots(trip.from, trip.to).map(s => s.x) : []).concat(Game.journeyReserved ? Game.journeyReserved(state, trip.from, trip.to) : [], Game.unlockReserved ? Game.unlockReserved(state, trip.from, trip.to) : [], [R.CROSS]);
    // as entradas das subregiões (src/game/regions.js) são estreitas: basta não tapar a placa (folga menor que a dos covis)
    const rgXs = Game.regionSpots ? Game.regionSpots(trip.from, trip.to).map(s => s.x + 60) : [];
    const nearCave = p => caveXs.some(cx => Math.abs(cx - p) < R.CROSS_R - 100) || rgXs.some(rx => Math.abs(rx - p) < 700);
    let x = lo + rng.int(first[0], first[1]);
    while (x < hi && xs.length < cap && ev.length + xs.length < 6) { while (nearCave(x)) x += 1500; if (x >= hi) break; xs.push(x); x += rng.int(6400, 10400); }
    const kind = e => D.encounters[e.t].kind, last = ev.slice().sort((a, b) => a.x - b.x).pop();
    let fights = ev.filter(e => kind(e) === 'fight').length, quests = ev.filter(e => kind(e) === 'quest').length, prev = last ? kind(last) : null;
    const add = [];
    for (const px of xs) {
      const biome = Game.biomeAt(L, px), night = nightAt(hourAt(state, px, trip)), room = end - px;
      const pool = candidates('road', biome, night, room, used).filter(id => {
        const k = D.encounters[id].kind;
        if (k === 'fight' && (fights >= 2 || prev === 'fight')) return false;
        if (k === 'quest' && (quests >= 2 || prev === 'quest')) return false;
        return true;
      });
      if (!pool.length) continue;
      const id = rng.weighted(pool, c => D.encounters[c].w * seenPenalty(seen, c) * seenPenalty(seen, c + ':' + biome));
      const E = D.encounters[id], v = rng.int(0, E.nv - 1);
      used.push(id); prev = E.kind; if (E.kind === 'fight') fights++; if (E.kind === 'quest') quests++;
      add.push({ t: id, v, x: px, b: biome, s: NEW, n: 0, m: 0, k: [] });
    }
    const busy = ev.concat(add).map(e => e.x).concat(caveXs, rgXs);
    for (const e of add) e.k = spots(e.t, e.v, e.x, rng, 'road', busy, slo, shi);
    ev.push(...add); remember(state, add.map(e => e.t).concat(add.map(e => e.t + ':' + e.b)));
    return add;
  }
  /** Planeja os encontros da viagem em andamento (uma vez; recarregar devolve o mesmo plano). Só põe encontros à frente do herói.
   * Viagem sem destino: só até a placa do meio (no máximo três paradas); a segunda metade é planejada na escolha (encReroute). */
  Game.encEnsure = function (state) {
    const trip = state.world.road; if (!trip) return [];
    if (Array.isArray(trip.ev)) return trip.ev;
    const R = Game.ROAD, rng = AoB.makeRng(((trip.seed ^ 0x51ed27) >>> 0) || 1), ev = [], lo = Math.max(trip.x, R.START);
    if (trip.to) planLeg(state, trip, rng, ev, { lo, hi: R.LEN - R.GATE - 2600, first: [3600, 5200], cap: 6, slo: R.START + 900, shi: R.LEN - R.GATE - 1400, end: R.LEN - R.GATE });
    else planLeg(state, trip, rng, ev, { lo, hi: R.CROSS - R.CROSS_R, first: [3600, 5200], cap: 3, slo: R.START + 900, shi: R.CROSS - 300, end: R.CROSS });
    trip.ev = ev;
    return ev;
  };
  /** Escolheu (ou trocou) o destino na placa do meio: os encontros da segunda metade que ainda não começaram saem (a estrada é
   * outra) e a segunda metade é planejada para o destino novo. Os já começados ficam (o pedido continua valendo, a pessoa segue
   * junto). O índice do aliado acompanha a lista. Mesma viagem e mesmo destino → mesmo sorteio. */
  Game.encReroute = function (state) {
    const trip = state.world.road; if (!trip || !trip.to) return [];
    const R = Game.ROAD, ev = Array.isArray(trip.ev) ? trip.ev : (trip.ev = []), keep = [], map = {};
    ev.forEach((e, i) => { if (e.x > R.CROSS && e.s === NEW) return; map[i] = keep.length; keep.push(e); });
    if (trip.ally) { if (map[trip.ally.i] != null) trip.ally.i = map[trip.ally.i]; else delete trip.ally; }
    ev.length = 0; ev.push(...keep);
    const rng = AoB.makeRng(((trip.seed ^ AoB.hashStr('rumo|' + trip.to)) >>> 0) || 1);
    planLeg(state, trip, rng, ev, { lo: R.CROSS, hi: R.LEN - R.GATE - 2600, first: [2600, 4200], cap: 6, slo: R.CROSS + 300, shi: R.LEN - R.GATE - 1400, end: R.LEN - R.GATE });
    return ev;
  };
  /** O encontro do dia na Floresta Ancestral (troca à meia-noite, menos se um pedido dela estiver em andamento). */
  Game.encForest = function (state) {
    const w = state.world, cur = w.fenc;
    if (cur && (cur.day === w.day || (cur.ev || []).some(e => e.s === ACTIVE))) return cur;
    const seed = AoB.hashStr(`${state.seed}|${w.day}|floresta`) >>> 0, rng = AoB.makeRng(seed || 1), night = nightAt(w.time), seen = w.encSeen || [];
    const pool = candidates('forest', 'bosque', night, 99999, []);
    const id = rng.weighted(pool, c => D.encounters[c].w * seenPenalty(seen, c + ':floresta'));
    const E = D.encounters[id], v = rng.int(0, E.nv - 1);
    const ev = [{ t: id, v, x: FOREST.x, b: 'bosque', s: NEW, n: 0, m: 0, k: spots(id, v, FOREST.x, rng, 'forest', []) }];
    w.fenc = { day: w.day, seed: seed || 1, ev }; remember(state, [id + ':floresta']);
    return w.fenc;
  };

  // ---------- quem está no encontro (nome e aparência: mesmo encontro, mesma pessoa) ----------
  /** NPC do encontro: { name, origin, sex, look, role }. A aparência sai da semente do encontro; body ({ origin, sex }) fixa povo e
   * sexo quando a cena empresta um corpo já pintado (o nome continua estável: mesma semente, mesmo corpo emprestado). */
  Game.encNpc = function (state, place, i, body) {
    const st = store(state, place), ev = st.ev[i], r = rngOf(st, i, 'npc'), B = D.biomes[ev.b] || D.biomes.campos;
    let origin = ev.t === 'ferido' && place === 'forest' ? r.pick(['humano', 'elfo']) : r.pick(B.people), sex = r.chance(0.42) ? 'f' : 'm';
    if (body && NAMES[body.origin]) { origin = body.origin; sex = body.sex === 'f' ? 'f' : 'm'; }
    const name = r.pick(NAMES[origin][sex]);
    const look = { sex, skin: r.pick(SKIN[origin]), hair: r.pick(D.looks.hair), tint: r.pick(D.looks.tint), plume: r.pick(D.looks.plume), ...Game.npcHair(r, sex, origin, origin === 'anao'), scale: r.float(0.92, 1) };
    const role = D.forSex({ carroca: 'Mercador|Mercadora', mercador: 'Mercador|Mercadora', herbalista: 'Herbalista', mensageiro: 'Mensageiro|Mensageira', perdido: place === 'forest' ? 'Perdido na mata|Perdida na mata' : 'Peregrino|Peregrina',
      ferido: place === 'forest' ? 'Caçador ferido|Caçadora ferida' : 'Gladiador ferido|Gladiadora ferida', atacado: 'Viajante', fogueira: 'Viajante', patrulha: 'Guarda' }[ev.t] || 'Viajante', sex);   // o papel no gênero de quem está ali
    return { name, origin, sex, look, role };
  };

  // ---------- inimigos à vista ----------
  const ROLE = {
    bandido:   { lv: 0, hp: 1.0, dm: 1.0, gold: 1.0, xp: 0.9 },
    guardiao:  { lv: 1, hp: 1.1, dm: 1.0, gold: 0.8, xp: 1.1 },
    duelista:  { lv: 0, hp: 1.0, dm: 1.0, gold: 1.1, xp: 1.0 },
    ladrao:    { lv: -1, hp: 0.94, dm: 1.0, gold: 0.8, xp: 0.8 },
    procurado: { lv: 2, hp: 1.14, dm: 1.05, gold: 1.0, xp: 1.3 },
    vulto:     { lv: 0, hp: 1.0, dm: 1.0, gold: 1.1, xp: 0.9 },
    // luta sem fuga e com o golpe de graça dele: um pouco mais fraco que o bandido, para custar sem ser injusto. Medido com os bots
    // (tests/bots.js, níveis 4/12/24): com 1,0/1,0 vencia 15–25 pontos a menos que o bandido opcional; com 0,85/0,9 fica 0–11 abaixo
    salteador: { lv: 0, hp: 0.85, dm: 0.9, gold: 1.1, xp: 1.0 },
  };
  const SKILLS = { sword: ['power_strike', 'h_cleave'], axe: ['power_strike', 'h_cleave'], hammer: ['power_strike', 'h_crush'], dagger: ['deep_cut', 'h_knives'], spear: ['power_strike', 'h_pierce'], bow: ['precise_shot', 'set_trap', 'h_volley'], staff: ['fireball', 'arcane_shield'], fist: ['power_strike', 'h_cleave'],
    xbow: ['precise_shot', 'h_volley'], whip: ['power_strike', 'h_cleave'], torch: ['power_strike', 'h_crush'] };
  const AI_OF = { sword: 'duelista', axe: 'bruto', hammer: 'bruto', dagger: 'tatico', spear: 'cauteloso', bow: 'cacador', staff: 'mago', fist: 'bruto', xbow: 'cacador', whip: 'tatico', torch: 'bruto' };
  const PROFILE = { sword: { for: 3, agi: 3, def: 2, pre: 3, int: 1, sor: 1 }, axe: { for: 4, agi: 2, def: 3, pre: 2, int: 0, sor: 1 }, hammer: { for: 4, agi: 1, def: 3, pre: 2, int: 0, sor: 1 },
    dagger: { for: 2, agi: 4, def: 1, pre: 4, int: 1, sor: 2 }, spear: { for: 3, agi: 2, def: 3, pre: 3, int: 0, sor: 1 }, bow: { for: 2, agi: 4, def: 1, pre: 4, int: 1, sor: 1 }, staff: { for: 1, agi: 2, def: 2, pre: 2, int: 4, sor: 1 }, fist: { for: 3, agi: 3, def: 2, pre: 3, int: 0, sor: 1 },
    xbow: { for: 2, agi: 2, def: 2, pre: 5, int: 0, sor: 1 }, whip: { for: 2, agi: 4, def: 2, pre: 3, int: 0, sor: 1 }, torch: { for: 4, agi: 2, def: 3, pre: 2, int: 0, sor: 1 } };
  // TODA classe de arma precisa de linha aqui, mesmo as que só o herói usa: o Rei da Cova copia a arma dele (src/game/king.js)
  // o mesmo kit por arma serve para os moradores das subregiões (src/game/regions.js): técnicas, IA, perfil e nomes por povo
  Game.FIGHT_KIT = { SKILLS, AI_OF, PROFILE, NAMES };
  // gladiadores que também estão na estrada (nome, sexo, povo e a arma de sempre: cada um luta de um jeito)
  const DUELISTS = [{ n: 'Kassandra Mão-Firme', s: 'f', o: 'humano', w: 'spear' }, { n: 'Orestes Sem-Pressa', s: 'm', o: 'humano', w: 'sword' }, { n: 'Brakka Dente-de-Pedra', s: 'f', o: 'orc', w: 'axe' },
    { n: 'Velion da Folha Fria', s: 'm', o: 'elfo', w: 'bow' }, { n: 'Hulda Bigorna', s: 'f', o: 'anao', w: 'hammer' }, { n: 'Taurin Meio-Sorriso', s: 'm', o: 'humano', w: 'staff' }];
  /** Kit de um fora-da-lei da terra (povo, arma, sexo, aparência, perfil, técnicas, IA): o mesmo bando que anda na estrada é o
   * que mora nos covis (src/game/cave.js). r = gerador já semeado; o nome sai da lista do povo. */
  Game.outlawKit = function (r, biome) {
    const O = D.outlaws[biome] || D.outlaws.campos, origin = r.pick(O.origins), cls = r.pick(O.weapons), sex = r.chance(0.3) ? 'f' : 'm';
    const look = { sex, skin: r.pick(SKIN[origin]), hair: r.pick(D.looks.hair), tint: r.pick(O.tint), plume: '#3a2a22', ...Game.npcHair(r, sex, origin, origin === 'anao'), scale: r.float(0.96, 1.06) };
    return { O, origin, cls, sex, look, name: r.pick(NAMES[origin][sex]), profile: Object.assign({}, PROFILE[cls]), skills: SKILLS[cls].slice(), ai: AI_OF[cls] };
  };
  /** Inimigo de um encontro: role = bandido | guardiao | duelista | ladrao | procurado | vulto. Mesma semente → mesmo rival. */
  Game.encFoe = function (state, place, i, role) {
    const st = store(state, place), ev = st.ev[i], r = rngOf(st, i, 'foe:' + role), hero = state.hero, P = ROLE[role] || ROLE.bandido;
    const O = D.outlaws[ev.b] || D.outlaws.campos, B = ev.b;
    const level = clamp(hero.level + P.lv, 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
    let origin = r.pick(O.origins), cls = r.pick(O.weapons), title = D.forSex(O.title, 'm'), name, intro, defeat, line = r.pick(O.line), creature = null, look;
    let sex = r.chance(0.3) ? 'f' : 'm';
    if (role === 'duelista') {
      const G = DUELISTS[(AoB.hashStr(st.seed + '|' + i) >>> 0) % DUELISTS.length]; name = G.n; sex = G.s; origin = G.o; cls = G.w; title = G.s === 'f' ? 'Gladiadora viajante' : 'Gladiador viajante';
      line = 'Indo para a arena também? Um treino aqui mesmo, sem plateia. Quem perder paga a próxima rodada.'; intro = 'Finca o pé na estrada e saúda com a arma. É só um treino: ninguém perde ouro.'; defeat = 'Ri, ofegante, e aperta a sua mão. "Na arena eu desforro."';
    }
    else if (role === 'vulto') { origin = r.pick(['humano', 'elfo', 'orc']); cls = r.pick(['dagger', 'fist', 'axe']); title = 'Vulto da Estrada'; creature = 'corrompido'; name = r.pick(['Vulto de Musgo', 'Vulto Sem Rosto', 'Vulto de Cinzas']); line = '...calor... me dê o seu calor...'; intro = 'O vulto solta a vítima e vira para você. Os olhos são dois carvões violeta.'; defeat = 'Desmancha em folhas podres.'; }
    else {
      // nome, apelido, título e texto no gênero de quem luta (antes "Helena o Manco" e "Ele puxa a lâmina" saíam para mulheres)
      const G = t => D.forSex(t, sex), ele = G('Ele|Ela');
      name = r.pick(NAMES[origin][sex]) + ' ' + G(r.pick(role === 'procurado' ? ['o Procurado|a Procurada', 'Cara-Cortada', 'Mão-Leve', 'o Rubro|a Rubra'] : ['Faca-Cega', 'Dedo-Torto', 'o Manco|a Manca', 'Olho-de-Vidro', 'Sem-Dente', 'Pé-de-Lama']));
      title = G(O.title);
      if (role === 'procurado') { title = G('Procurado: |Procurada: ') + title; intro = `O cartaz era fiel: a mesma cicatriz, o mesmo sorriso. ${ele} já sabe por que você veio.`; defeat = 'Cai de joelhos. A recompensa espera no portão.'; }
      else if (role === 'ladrao') { title = G('Ladrão de Estrada|Ladra de Estrada'); line = 'Essa carta vale mais que você imagina. Me dá e segue viagem.'; intro = `${ele} puxa a lâmina devagar, sem tirar os olhos da carta.`; defeat = 'Foge mancando para o mato, de mãos vazias.'; }
      else if (role === 'salteador') { title = G('Salteador|Salteadora'); line = r.pick(['Passa a bolsa. Ou não passa — melhor ainda.', 'Estrada vazia, ninguém pra ouvir. Sorte minha.', 'Corre, se quiser. Eu corro mais.']);
        intro = ev.v === 1 ? `${ele} sai do mato pelas suas costas e golpeia antes de você virar.` : `${ele} chega correndo e golpeia antes de você firmar o pé.`; defeat = 'Cai no pó da estrada. A bolsa que levava fica para trás.'; }
      else if (role === 'guardiao') { title = G('Saqueador de Ruínas|Saqueadora de Ruínas'); line = 'Achado é meu. Ruína é minha. Some.'; intro = `${ele} sai de trás da coluna caída, ainda com pó de tumba nas mãos.`; defeat = 'Desaba sobre o que roubou. O baú fica para você.'; }
      else if (ev.t === 'atacado') { intro = `${ele} larga a vítima e vem para cima de você.`; defeat = 'Foge para o mato, largando o que tinha roubado.'; }
      else if (ev.t === 'perdido') { line = 'Quem você está levando deve dinheiro pra gente. Sai da frente.'; intro = 'O bando sai do mato e cerca quem você escolta.'; defeat = 'O bando se dispersa. Quem você escolta respira de novo.'; }
      else if (ev.t === 'tesouro') { line = 'Gostou do brilho? Era isca.'; intro = 'Do mato sai quem deixou a moeda ali de isca.'; defeat = 'Cai por cima da própria isca.'; }
      else { intro = `O bando se espalha pela estrada. ${G('O chefe|A chefe')} aponta para você com a arma.`; defeat = `${G('O chefe|A chefe')} cai. O resto do bando some no mato.`; }
    }
    if (role !== 'vulto') look = { sex, skin: r.pick(SKIN[origin]), hair: r.pick(D.looks.hair), tint: role === 'duelista' ? r.pick(D.looks.tint) : r.pick(O.tint), plume: role === 'duelista' ? r.pick(D.looks.plume) : '#3a2a22', ...Game.npcHair(r, sex, origin, origin === 'anao'), scale: r.float(0.98, 1.08) };
    else look = { sex: r.pick(['m', 'f']), skin: r.pick(['#6e6478', '#5e5868', '#746a7c']), hair: '#1a1420', tint: '#2a2234', plume: '#6a3aa0', hairStyle: r.int(0, D.hairStyles.length - 1), beard: 0, scale: r.float(1, 1.06), shade: true };
    const body = role === 'procurado' || role === 'guardiao' ? 'medium' : 'light';
    return { id: `enc_${st.seed}_${i}_${role}`, quick: true, enc: { place, i, role }, place: place === 'forest' || B === 'bosque' ? 'forest' : 'road', biome: B, league: tier, level, name, title, origin, creature,   // no bosque, a luta é na clareira da mata
      weapon: `w_${cls}_${tier}`, body: `b_${body}_${tier}`, offhand: null, head: role === 'procurado' && tier > 0 ? `h_${tier - 1}` : null,
      profile: PROFILE[cls], skills: SKILLS[cls].slice(), ai: creature ? 'bruto' : AI_OF[cls], hpMul: +(P.hp * (1 + 0.08 * ramp)).toFixed(2), dmgMul: +(P.dm * (1 + 0.05 * ramp)).toFixed(2),
      look, quickGold: P.gold, quickXp: P.xp, line, intro, defeat, noPenalty: role === 'duelista', charged: role === 'salteador' || undefined };
  };
  /** Quem do encontro luta (o papel do rival), ou null se ninguém luta aqui agora. */
  Game.encFoeRole = function (state, place, i) {
    const ev = store(state, place).ev[i];
    if (ev.t === 'bandidos') return 'bandido';
    if (ev.t === 'duelo') return 'duelista';
    if (ev.t === 'atacado') return place === 'forest' ? (nightAt(state.world.time) ? 'vulto' : 'bandido') : ev.v === 1 && nightAt(state.world.time) ? 'vulto' : 'bandido';
    if (ev.t === 'ruinas' && ev.v === 1) return 'guardiao';
    if (ev.t === 'tesouro' && ev.v === 2) return 'bandido';
    if (ev.t === 'salteador') return 'salteador';
    return null;
  };

  // ---------- recompensas ----------
  /** Ouro e experiência de um encontro, na escala de uma luta rápida do nível do herói (mult 1 ≈ uma vitória). */
  Game.encReward = function (state, mult) {
    const h = state.hero, tier = Game.tierOf(h.level);
    return Game.rewardFor(h, { level: h.level, league: tier, quickGold: mult, quickXp: mult }, null);
  };
  /** Aplica um pagamento { gold, xp, items: [ids], mats: { id: n }, renown } e devolve o que entrou de fato (para a tela). */
  Game.encPay = function (state, p) {
    const h = state.hero, out = { gold: 0, xp: 0, levels: [], items: [], mats: {}, renown: 0 };
    if (p.gold) { h.gold += p.gold; state.stats.goldEarned += p.gold; out.gold = p.gold; }
    if (p.xp) { out.xp = p.xp; out.levels = Game.gainXp(h, p.xp); }
    for (const id of p.items || []) {
      const it = D.item(id); if (!it) continue;
      if (it.slot === 'consumable') { if ((h.inventory[id] || 0) < 9) { h.inventory[id] = (h.inventory[id] || 0) + 1; out.items.push(id); } else { h.gold += it.sell; out.gold += it.sell; } }
      else if (h.bag.length < 60) { h.bag.push(id); out.items.push(id); if (!state.codex.items.includes(id)) state.codex.items.push(id); }
      else { h.gold += it.sell; out.gold += it.sell; }
    }
    for (const m in p.mats || {}) if (D.mats[m] && p.mats[m] > 0) { Game.addMat(h, m, p.mats[m]); out.mats[m] = p.mats[m]; }
    if (p.renown) { h.renown = (h.renown || 0) + p.renown; out.renown = p.renown; }
    return out;
  };
  // uma peça de equipamento da faixa do herói (o que um gladiador aposentado, um baú de ruína ou um mercador raro guardam)
  function gearDrop(state, r) {
    const tier = Game.tierOf(state.hero.level), pool = Object.keys(D.items).filter(id => { const it = D.items[id]; return !it.excl && it.tier === tier && it.slot !== 'book' && it.slot !== 'charm' && it.price > 0 && id !== 'w_fist_0'; });
    return pool.length ? r.pick(pool) : null;
  }
  const potFor = state => (state.hero.level >= 13 ? 'pot_hp_l' : state.hero.level >= 6 ? 'pot_hp_m' : 'pot_hp_s');
  Game.gearDrop = gearDrop; Game.potFor = potFor; Game.outlawNames = (origin, sex) => NAMES[origin][sex];           // o baú do covil (src/game/cave.js) guarda o mesmo tipo de coisa
  const scale = (rw, m) => ({ gold: Math.round(rw.gold * m), xp: Math.round(rw.xp * m) });

  // ---------- o que cada encontro faz ----------
  const ev = (state, place, i) => store(state, place).ev[i];
  const done = (e, s) => { e.s = s; return true; };

  /** Carroça (variação 0): consertar a roda leva meia hora; o mercador paga e dá uma poção. */
  Game.encFixCart = function (state, i) {
    const e = ev(state, 'road', i); if (!e || e.t !== 'carroca' || e.v !== 0 || e.s !== NEW) return null;
    Game.advanceTime(state, 0.5); done(e, DONE);
    return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.55), { items: ['pot_hp_s'] }));
  };
  /** Aceita o pedido do encontro (buscar, colher, entregar, escoltar, caçar). */
  Game.encAccept = function (state, place, i) {
    const e = ev(state, place, i), q = e && Game.questOf(e); if (!e || e.s !== NEW || !q || q === 'aliado') return false;
    e.s = ACTIVE; e.n = 0; e.m = 0; if (q === 'entrega') e.m = 1;     // entrega: bit 0 = a carta está com você
    return true;
  };
  /** Recusa (ou deixa passar): o encontro fica para trás. */
  Game.encDecline = function (state, place, i) { const e = ev(state, place, i); if (!e || e.s >= DONE) return false; return done(e, GONE); };
  /** Pegou a coisa j espalhada pelo pedido (a roda, uma erva). Devolve quantas já tem. */
  Game.encPick = function (state, place, i, j) {
    const e = ev(state, place, i); if (!e || e.s !== ACTIVE || !e.k[j] || (e.m >> j) & 1) return -1;
    const q = Game.questOf(e); if (q !== 'buscar' && q !== 'coleta') return -1;
    e.m |= 1 << j; e.n++; return e.n;
  };
  /** Quantas coisas o pedido precisa (ervas: todas as espalhadas; objeto: 1). */
  Game.encNeed = e => (Game.questOf(e) === 'coleta' ? e.k.length : Game.questOf(e) === 'buscar' ? 1 : 0);
  /** Devolveu o objeto ao dono (buscar) ou entregou as ervas à herbalista da floresta, que espera no mesmo lugar. */
  Game.encTurnIn = function (state, place, i) {
    const e = ev(state, place, i), q = e && Game.questOf(e); if (!e || e.s !== ACTIVE) return null;
    if (q === 'buscar' && e.n >= 1) { done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 1.3), { items: [potFor(state)], renown: 2 })); }
    if (q === 'coleta' && place === 'forest' && e.n > 0) { const all = e.n >= Game.encNeed(e); done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.4 * e.n + (all ? 0.3 : 0)), { mats: all ? { seiva: 1 } : {} })); }
    if (q === 'escolta' && place === 'forest') { done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 1.1), { renown: 3 })); }
    return null;
  };

  /** Estoque do mercador (4 coisas, sorteadas pelo encontro): consumíveis com desconto, um material da terra e às vezes uma peça. */
  Game.encStock = function (state, i) {
    const st = store(state, 'road'), e = st.ev[i], r = rngOf(st, i, 'stock'), out = [];
    const cons = r.shuffle(['pot_hp_s', 'pot_hp_m', 'pot_mp_s', 'antidote', 'smoke', 'bomb', 'scroll_barrier']).slice(0, 2);
    for (const id of cons) out.push({ id, kind: 'item', price: Math.round(D.consumables[id].price * (e.v === 0 ? 0.8 : 0.9)) });
    const mat = { bosque: 'seiva', campos: 'presa', serra: 'ferro_estrela', ermo: 'presa', costa: 'seiva' }[e.b] || 'presa';
    out.push({ id: mat, kind: 'mat', price: { seiva: 60, presa: 45, ferro_estrela: 120 }[mat] + state.hero.level * 4 });
    if (e.v === 2) { const id = gearDrop(state, r); if (id) out.push({ id, kind: 'item', price: Math.round(D.items[id].price * 1.05) }); }
    else out.push({ id: potFor(state), kind: 'item', price: Math.round(D.consumables[potFor(state)].price * 0.85) });
    return out.map((o, j) => Object.assign(o, { j, sold: !!((e.m >> j) & 1) }));
  };
  Game.encBuy = function (state, i, j) {
    const e = ev(state, 'road', i), s = e && Game.encStock(state, i)[j], h = state.hero; if (!s || s.sold || h.gold < s.price) return false;
    if (s.kind === 'mat') Game.addMat(h, s.id, 1);
    else { const it = D.item(s.id); if (it.slot === 'consumable') { if ((h.inventory[s.id] || 0) >= 9) return false; h.inventory[s.id] = (h.inventory[s.id] || 0) + 1; } else { if (h.bag.length >= 60) return false; h.bag.push(s.id); if (!state.codex.items.includes(s.id)) state.codex.items.push(s.id); } }
    h.gold -= s.price; e.m |= 1 << j; e.n++;
    return true;
  };

  /** Altar: a oferenda (ouro, pela fama do herói) compra o presságio da terra para as 2 próximas lutas. */
  Game.encOfferCost = state => 15 + state.hero.level * 6;
  Game.encOffer = function (state, i) {
    const e = ev(state, 'road', i), h = state.hero, cost = Game.encOfferCost(state); if (!e || e.t !== 'altar' || e.s !== NEW || h.gold < cost) return false;
    h.gold -= cost; h.omen = { id: D.omens[e.b] ? e.b : 'campos', n: 2 }; return done(e, DONE);
  };
  /** Fogueira: descansar uma hora (Descansado nas 2 próximas vitórias). De noite, os viajantes contam onde há algo escondido adiante. */
  Game.encRest = function (state, i) {
    const e = ev(state, 'road', i), h = state.hero; if (!e || e.t !== 'fogueira' || e.s !== NEW) return null;
    Game.advanceTime(state, 1); h.rested = Math.max(h.rested || 0, 2); if (Game.campfireVitals) Game.campfireVitals(state); done(e, DONE);     // conta como noite dormida (src/game/vitals.js)
    let tip = null;
    if (e.v === 1) { const list = store(state, 'road').ev, j = list.findIndex((o, n) => n > i && (o.t === 'tesouro' || o.t === 'ruinas') && o.s < DONE); if (j >= 0) { list[j].r = 1; tip = j; } }
    return { tip };
  };
  /** Ruínas: procurar. Variação 0 acha o baú, 1 acorda um saqueador (luta, e o baú depois), 2 acha uma inscrição (experiência). */
  Game.encSearch = function (state, i) {
    const st = store(state, 'road'), e = st.ev[i]; if (!e || e.t !== 'ruinas' || e.s >= DONE) return null;
    if (e.v === 1) { e.s = ACTIVE; return { fight: Game.encFoe(state, 'road', i, 'guardiao') }; }
    done(e, DONE);
    if (e.v === 2) return { lore: true, pay: Game.encPay(state, scale(Game.encReward(state, 1), 0.9)) };
    const r = rngOf(st, i, 'chest');
    return { pay: Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.8), { items: r.chance(0.45) ? [gearDrop(state, r)].filter(Boolean) : [potFor(state)] })) };
  };
  /** Brilho no mato: moedas (0), um frasco ou material (1) ou isca de bandido (2: luta). */
  Game.encLoot = function (state, place, i) {
    const st = store(state, place), e = st.ev[i]; if (!e || e.t !== 'tesouro' || e.s >= DONE) return null;
    if (e.v === 2) { e.s = ACTIVE; return { fight: Game.encFoe(state, place, i, 'bandido') }; }
    done(e, DONE);
    if (e.v === 0) return { pay: Game.encPay(state, scale(Game.encReward(state, 1), 0.5)) };
    const mat = place === 'forest' ? 'seiva' : { bosque: 'seiva', serra: 'ferro_estrela' }[e.b];
    return { pay: Game.encPay(state, mat ? { mats: { [mat]: 1 } } : { items: [potFor(state), 'antidote'] }) };
  };
  /** Bicho raro: chegou andando (bênção da terra) ou espantou correndo (fugiu de vez). */
  Game.encAnimal = function (state, place, i, scared) {
    const e = ev(state, place, i); if (!e || e.t !== 'animal' || e.s !== NEW) return null;
    if (scared) { done(e, GONE); return { scared: true }; }
    state.hero.omen = { id: place === 'forest' ? 'bosque' : (D.omens[e.b] ? e.b : 'campos'), n: 2 }; done(e, DONE);
    return { omen: state.hero.omen.id };
  };
  Game.encRareKind = (place, e) => RARE[place === 'forest' ? 'bosque' : e.b] || 'coelho';
  /** Patrulha (variação 0): conta onde está a próxima luta à frente (aparece no mapa). */
  Game.encReport = function (state, i) {
    const list = store(state, 'road').ev, e = list[i]; if (!e || e.t !== 'patrulha' || e.v !== 0 || e.s !== NEW) return null;
    done(e, DONE); const j = list.findIndex((o, n) => n > i && D.encounters[o.t].kind === 'fight' && o.s < DONE); if (j >= 0) list[j].r = 1;
    return { tip: j >= 0 ? j : null };
  };
  /** Ferido: uma poção de vida (a menor da bolsa) e ele vem junto e luta do seu lado (estrada: 2 lutas); na mata, agradece com presas. */
  Game.encHealCost = state => 20 + state.hero.level * 5;
  Game.encHeal = function (state, place, i, how) {
    const e = ev(state, place, i), h = state.hero; if (!e || e.t !== 'ferido' || e.s !== NEW) return null;
    if (how === 'potion') {
      const pot = ['pot_hp_s', 'pot_hp_m', 'pot_hp_l'].find(id => (h.inventory[id] || 0) > 0); if (!pot) return null;
      h.inventory[pot]--; if (!h.inventory[pot]) delete h.inventory[pot];
      if (place === 'forest') { done(e, DONE); return { pay: Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.6), { mats: { presa: 2 } })) }; }
      e.s = ACTIVE; state.world.road.ally = { i, n: 2, name: Game.encNpc(state, place, i).name }; return { ally: true };
    }
    if (how === 'gold') { const c = Game.encHealCost(state); if (h.gold < c) return null; h.gold -= c; done(e, DONE); return { pay: Game.encPay(state, { renown: 2, xp: Math.round(Game.encReward(state, 1).xp * 0.4) }) }; }
    return null;
  };
  /** Quem luta do seu lado agora (o gladiador ferido que você curou): { name, n } ou null. */
  Game.encAlly = state => { const r = state.world.road; return r && r.ally && r.ally.n > 0 ? r.ally : null; };
  /** O ladrão da entrega: entregar a carta acaba o pedido (sem luta). */
  Game.encYieldLetter = function (state, i) { const e = ev(state, 'road', i); if (!e || e.t !== 'mensageiro' || e.s !== ACTIVE) return false; e.m &= ~1; return done(e, GONE); };

  /** Detecção dos bandidos à vista: raio em que começam a desconfiar (andando, correndo ou parado; dormindo à noite é bem menor;
   * de costas, menos da metade). A cena enche um medidor de desconfiança enquanto o herói está dentro. */
  Game.encNoticeR = function (moving, running, sleeping, behind) {
    const base = running ? 560 : moving ? 300 : 200;
    return Math.round(base * (sleeping ? 0.42 : 1) * (behind ? 0.45 : 1));
  };

  // ---------- lutas de encontro: vitória e derrota (chamadas por Game.applyFightResult, uma vez) ----------
  /** Vitória sobre um rival de encontro. Devolve o pagamento extra do encontro (para a tela de resultado) ou null. */
  Game.encWin = function (state, foe) {
    const x = foe.enc; if (!x) return null; const st = store(state, x.place); if (!st || !st.ev || !st.ev[x.i]) return null;
    const e = st.ev[x.i], r = rngOf(st, x.i, 'win');
    if (x.role === 'ladrao') { e.n |= 2; return null; }                                    // a carta continua com você
    if (x.role === 'procurado' || (x.role === 'bandido' && e.t === 'perdido')) { e.n = Math.max(e.n, 1); return null; }   // pago na chegada / emboscada vencida
    if (e.t === 'ruinas') { done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.6), { items: [gearDrop(state, r)].filter(Boolean) })); }
    if (e.t === 'atacado') { done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.7), { items: [potFor(state)], renown: 3 })); }
    if (e.t === 'bandidos') { done(e, DONE); return r.chance(0.35) ? Game.encPay(state, { items: [r.pick(['smoke', 'bomb', 'antidote', potFor(state)])] }) : null; }
    if (e.t === 'tesouro') { done(e, DONE); return Game.encPay(state, scale(Game.encReward(state, 1), 0.35)); }
    if (e.t === 'salteador') { if (e.s >= DONE) return null; done(e, DONE); return Game.encPay(state, Object.assign(scale(Game.encReward(state, 1), 0.3), r.chance(0.4) ? { items: [potFor(state)] } : {})); }   // a bolsa que ele levava
    done(e, DONE); return null;
  };
  /** Derrota ou desistência contra um rival de encontro: o bando leva o que quiser e vai embora; o viajante é roubado. */
  Game.encLose = function (state, foe) {
    const x = foe.enc; if (!x) return; const st = store(state, x.place); if (!st || !st.ev || !st.ev[x.i]) return;
    const e = st.ev[x.i];
    if (x.role === 'ladrao') { e.m &= ~1; done(e, GONE); return; }                    // levou a carta
    if (x.role === 'procurado' || x.role === 'guardiao') return;                            // dá para tentar de novo
    if (x.role === 'bandido' && e.t === 'perdido') { e.n = Math.max(e.n, 1); return; }      // a emboscada passou; o peregrino segue com você
    if (e.t === 'duelo') { done(e, DONE); return; }
    done(e, GONE);
  };
  /** Depois de qualquer luta: o aliado gasta uma luta; o presságio também. */
  Game.encAfterFight = function (state) {
    const a = Game.encAlly(state); if (a) { a.n--; if (a.n <= 0) delete state.world.road.ally; }
    const o = state.hero.omen; if (o && o.n > 0) { o.n--; if (o.n <= 0) state.hero.omen = null; }
  };

  // ---------- a chegada: o que se entrega no portão ----------
  /** Pedidos que serão pagos no portão de chegada (sem pagar): [{ i, q, name, icon, ok }]. */
  Game.encDue = function (state) {
    const r = state.world.road, out = []; if (!r || !r.ev) return out;
    r.ev.forEach((e, i) => {
      if (e.s !== ACTIVE) return; const q = Game.questOf(e);
      if (q === 'coleta' && e.n > 0) out.push({ i, q, ok: true });
      else if (q === 'entrega' && e.m & 1) out.push({ i, q, ok: true });
      else if (q === 'escolta') out.push({ i, q, ok: true });
      else if (q === 'cacada' && e.n >= 1) out.push({ i, q, ok: true });
      else if (q === 'aliado') out.push({ i, q, ok: true });
    });
    return out;
  };
  /** Paga os pedidos da chegada (exatamente uma vez: cada um vira resolvido). Devolve [{ i, q, pay }]. */
  Game.encArrive = function (state) {
    const r = state.world.road, out = []; if (!r || !r.ev) return out;
    for (const d of Game.encDue(state)) {
      const e = r.ev[d.i], rw = Game.encReward(state, 1); let p;
      if (d.q === 'coleta') { const all = e.n >= Game.encNeed(e); p = Object.assign(scale(rw, 0.45 * e.n + (all ? 0.35 : 0)), { items: all ? ['antidote'] : [] }); }
      else if (d.q === 'entrega') p = Object.assign(scale(rw, 1.4), { renown: 3 });
      else if (d.q === 'escolta') p = Object.assign(scale(rw, 1.2), { renown: 4 });
      else if (d.q === 'cacada') p = Object.assign(scale(rw, 1.8), { renown: 5 });
      else p = { renown: 2, xp: Math.round(rw.xp * 0.3) };                 // o aliado se despede no portão
      e.s = DONE; out.push({ i: d.i, q: d.q, pay: Game.encPay(state, p) });
    }
    delete r.ally;
    return out;
  };
  /** Pedidos em andamento (para o rastreador): [{ i, q, need, n, text }]. */
  Game.encActive = function (state, place) {
    const out = [];
    Game.encList(state, place).forEach((e, i) => {
      if (e.s !== ACTIVE) return; const q = Game.questOf(e); if (!q) return;
      const need = Game.encNeed(e), Q = D.quests[q];
      let text = Q.verb;
      if (q === 'buscar') text = e.n ? 'Devolver ao dono' : 'Achar o que caiu (para trás)';
      else if (q === 'coleta') text = `${e.n}/${need} ${place === 'forest' ? 'cogumelos' : 'ervas'}` + (place === 'forest' ? ' · voltar à herbalista' : ' · entregar no portão');
      else if (q === 'entrega') text = 'Levar a carta até o portão';
      else if (q === 'escolta') text = place === 'forest' ? 'Levar até a saída da mata' : 'Levar até o portão';
      else if (q === 'cacada') text = e.n ? 'Recompensa no portão' : 'Vencer o procurado';
      else if (q === 'aliado') { const a = Game.encAlly(state); text = a ? `Luta do seu lado (${a.n})` : 'Segue até o portão'; }
      out.push({ i, q, need, n: e.n, text, icon: Q.icon, name: Q.name });
    });
    return out;
  };

  // ---------- regras de luta: aliado, presságios, emboscada ----------
  const RULES = Game.ITEM_RULES;
  RULES.aliado = { name: 'Aliado', desc: () => 'Um aliado luta do seu lado: a cada 2 turnos seus, golpeia o rival (5% da vida dele).',
    onTurn(c) { c.f.flags.allyT = (c.f.flags.allyT || 0) + 1; if (c.f.flags.allyT % 2) return; const n = Math.max(2, Math.round(c.t.d.hpMax * 0.05)); c.B.emit({ t: 'ench', id: 'aliado', side: c.f.side, dst: c.t.side, name: c.f.allyName || 'Aliado' }); c.B.dealDamage(c.f, c.t, n, { kind: 'ally' }); } };
  RULES.emboscada = { name: 'Emboscada', desc: () => 'Pego de surpresa: o rival começa Exposto (+25% de dano recebido) por 2 turnos.',
    onStart(c) { const t = c.B.p === c.f ? c.B.e : c.B.p; c.B.addStatus(t, 'exposed', 2, { src: c.f }); c.B.emit({ t: 'ench', id: 'emboscada', side: c.f.side, dst: t.side }); } };
  RULES.om_costa = { name: D.omens.costa.name, desc: () => D.omens.costa.text, onStart(c) { c.B.addBarrier(c.f, 0.15); c.B.emit({ t: 'ench', id: 'omen', side: c.f.side, omen: 'costa' }); } };
  RULES.om_campos = { name: D.omens.campos.name, desc: () => D.omens.campos.text };     // o ouro extra entra no resultado (progression.js)
  RULES.om_ermo = { name: D.omens.ermo.name, desc: () => D.omens.ermo.text, onStart(c) { c.B.addStatus(c.f, 'fury', 2, { src: c.f }); c.B.emit({ t: 'ench', id: 'omen', side: c.f.side, omen: 'ermo' }); } };
  RULES.om_bosque = { name: D.omens.bosque.name, desc: () => D.omens.bosque.text, onStart(c) { c.B.addStatus(c.f, 'evade', 1, { src: c.f }); c.B.emit({ t: 'ench', id: 'omen', side: c.f.side, omen: 'bosque' }); } };
  RULES.om_serra = { name: D.omens.serra.name, desc: () => D.omens.serra.text, onStart(c) { c.B.addStatus(c.f, 'ward', 3, { src: c.f }); c.B.addStatus(c.f, 'guard', 1, { src: c.f }); c.B.emit({ t: 'ench', id: 'omen', side: c.f.side, omen: 'serra' }); } };
  /** Prepara o lutador do herói para uma luta: aliado da viagem, presságio do altar, emboscada. (A cena de luta chama; os testes também.) */
  Game.encPrepare = function (state, hf, foe) {
    const add = id => { if (RULES[id] && !hf.d.rules.some(r => r.id === id)) hf.d.rules.push({ id, rt: 0, place: true }); };   // place: sobrevive à troca de arma
    const a = Game.encAlly(state); if (a) { hf.allyName = a.name; add('aliado'); }
    const o = state.hero.omen; if (o && o.n > 0 && D.omens[o.id]) add('om_' + o.id);
    if (foe && foe.ambushed) add('emboscada');
    return hf;
  };

  // ---------- save ----------
  const T_OK = id => !!D.encounters[id];
  function cleanEv(list, lo, hi) {
    if (!Array.isArray(list)) return [];
    const n = (v, d, a, b) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d);
    return list.filter(e => e && typeof e === 'object' && T_OK(e.t)).slice(0, 8).map(e => {
      const E = D.encounters[e.t], o = { t: e.t, v: n(e.v, 0, 0, E.nv - 1), x: n(e.x, lo, lo, hi), b: D.biomes[e.b] ? e.b : 'campos', s: n(e.s, 0, 0, 3), n: n(e.n, 0, 0, 99), m: n(e.m, 0, 0, 255),
        k: Array.isArray(e.k) ? e.k.filter(p => typeof p === 'number' && isFinite(p)).slice(0, 4).map(p => clamp(Math.round(p), lo, hi)) : [] };
      if (e.r) o.r = 1; if (typeof e.fx === 'number' && isFinite(e.fx)) o.fx = clamp(Math.round(e.fx), lo, hi);
      return o;
    });
  }
  /** Limpa os encontros de uma viagem salva (chamado por Game.sanitizeRoad). */
  Game.sanitizeEnc = function (r, src) {
    const R = Game.ROAD;
    if (Array.isArray(src.ev)) r.ev = cleanEv(src.ev, R.EDGE, R.LEN - R.EDGE);
    if (src.ally && typeof src.ally === 'object' && r.ev && r.ev[src.ally.i] && r.ev[src.ally.i].t === 'ferido') r.ally = { i: src.ally.i | 0, n: clamp(Math.round(+src.ally.n || 0), 0, 2), name: String(src.ally.name || 'Aliado').slice(0, 40) };
    return r;
  };
  Game.sanitizeForestEnc = function (f) {
    if (!f || typeof f !== 'object') return null;
    const ev = cleanEv(f.ev, 100, 4300).filter(e => D.encounters[e.t].places.includes('forest')).slice(0, 1); if (!ev.length) return null;
    return { day: clamp(Math.round(+f.day || 1), 1, 1e6), seed: (Math.round(+f.seed || 1) >>> 0) || 1, ev };
  };
  Game.sanitizeOmen = o => (o && typeof o === 'object' && D.omens[o.id] && +o.n > 0 ? { id: o.id, n: clamp(Math.round(+o.n), 1, 2) } : null);
  if (AoB.guidePage) AoB.guidePage({ id: 'encontros', label: 'Encontros', icon: 'flag', order: 60, build() {
    const E = D.encounters, byKind = k => Object.keys(E).filter(id => E[id].kind === k).map(id => ({ icon: E[id].icon, name: E[id].name, tags: E[id].places.includes('forest') ? [['tree', 'também na floresta']] : [], text: D.encText[id] }));
    return [
      { title: 'Na estrada', intro: 'Cada viagem tem de 4 a 6 encontros espaçados, nunca dois parecidos seguidos, e quase nunca os mesmos da viagem anterior. A Floresta Ancestral tem um por dia.' },
      { title: 'Pedidos', icon: 'scroll', intro: 'Aceitos na conversa; aparecem no canto da tela e no mapa. Os que se entregam na cidade pagam no portão, uma vez só.', entries: byKind('quest') },
      { title: 'Lutas', icon: 'sword', intro: 'Quem vem correndo para cima de você chega golpeando: a luta começa colada e o primeiro golpe é dele, seja qual for a agilidade (nem a Marca da Caça muda). Já quem é pego de surpresa começa Exposto.', entries: byKind('fight') },
      { title: 'Achados e paradas', icon: 'search', entries: byKind('find').concat(byKind('meet')) },
      { title: 'Presságios', icon: 'sun', intro: 'Do altar ou do bicho raro de cada terra. Duram 2 lutas.', entries: Object.keys(D.omens).map(id => ({ icon: D.omens[id].icon, name: D.omens[id].name, tags: [['pin', D.biomes[id] ? D.biomes[id].name : id]], text: D.omens[id].text })) },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
