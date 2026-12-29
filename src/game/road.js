/* Estrada entre cidades — a viagem a pé. Puro (roda no Node).
 * No jogo antigo a viagem virou um contador de etapas com eventos sorteados por clique (um menu). Aqui ela é um lugar: o herói sai
 * pelo portão e anda de verdade até o portão da outra cidade, uns 5 minutos andando (menos correndo). O relógio do mundo anda com
 * os passos (as mesmas 6 horas da caravana, divididas pela distância), então dá para sair de tarde e chegar de noite.
 * O caminho atravessa três terras: a da cidade de origem, a Terra do Meio (campos) e a do destino. Nas divisas as duas se misturam por
 * alguns minutos de caminhada (cor, árvores, bichos, gente), nunca um corte seco.
 * A caravana paga continua existindo para quem só quer chegar. Mesma semente, mesmas cidades e mesmo dia de partida → a mesma
 * estrada (recarregar no meio do caminho não troca nada de lugar).
 * Encruzilhada: no Portão o herói só "sai a pé" (o destino fica em aberto: road.to = null). Toda estrada passa pela Terra do Meio,
 * e na placa do meio (CROSS, a metade do caminho: no mapa radial, o centro) ele escolhe para onde segue — uma das outras cidades
 * ou a trilha da Floresta Ancestral. Antes de escolher, a placa é o fim do caminho. A primeira metade só depende da cidade de saída
 * (a terra dela e a Terra do Meio), então escolher não muda nada do que já foi andado: só desenha e planeja a segunda metade. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, clamp = AoB.clamp;

  // 60 000 unidades: 210/s andando ≈ 4 min 46 s; 370/s correndo ≈ 2 min 42 s. BLEND: meia-largura da mistura numa divisa
  // (≈ 25 s andando de cada lado). GATE: centro do portão de cada ponta.
  const LEN = 60000, GATE = 300, HOURS = 6, BLEND = 3600, EDGE = 150, START = GATE + 290;     // BLEND 2600 → 3600: árvores e pedras se misturam por mais tempo
  // CROSS: a placa da encruzilhada. CROSS_R: quanto antes/depois dela os encontros ficam longe (a placa precisa estar livre para usar)
  const CROSS = LEN / 2, CROSS_R = 1500;
  Game.ROAD = { LEN, GATE, HOURS, BLEND, EDGE, START, CROSS, CROSS_R };

  // ---------- as terras do caminho ----------
  // Cor: chão, terra da estrada, mato, morros de longe (far) e de perto (mid), folha, casca e pedra. people: quem anda por ali
  // (sorteio cosmético). animal/bird: os bichos daquela terra. amb: o som de fundo. Os desenhos moram em src/render/road.js.
  D.biomes = {
    costa:  { id: 'costa', name: 'Costa Helênica', icon: 'sun', accent: '#3d7fc0', ground: '#cdb98f', ground2: '#b9a479', grass: '#98a45e', road: '#e2d2aa', far: '#86a9c9', mid: '#98a86a', leaf: '#6f8344', bark: '#6e5a44', rock: '#cbbfa4',
      people: ['humano', 'humano', 'humano', 'elfo', 'anao'], animal: 'coelho', bird: 'gaivota', amb: { amb_sea: 0.2, amb_birds: 0.28 },
      lines: ['O vento ainda traz sal do porto.', 'As oliveiras de cá são mais velhas que a arena.', 'Se for à arena, compre pão antes: lá é caro.'] },
    campos: { id: 'campos', name: 'Terra do Meio', icon: 'leaf', accent: '#8fb04a', ground: '#a3ad62', ground2: '#8e9a52', grass: '#7f9b45', road: '#ccb48a', far: '#93a9bf', mid: '#7f9d52', leaf: '#4f7a34', bark: '#6a4c34', rock: '#aaa694',
      people: ['humano', 'orc', 'elfo', 'anao'], animal: 'coelho', bird: 'andorinha', amb: { amb_birds: 0.34, amb_wind: 0.12 },
      lines: ['Meio caminho. Daqui pra frente tanto faz voltar ou seguir.', 'Os campos são de todo mundo e de ninguém.', 'Ouvi um lobo ontem à noite, por ali.'] },
    ermo:   { id: 'ermo', name: 'Ermo Vermelho', icon: 'flame', accent: '#d6483f', ground: '#a3693f', ground2: '#8b5634', grass: '#8a7a3e', road: '#c79362', far: '#b5674c', mid: '#8f5238', leaf: '#77703a', bark: '#5a3a26', rock: '#a05e42',
      people: ['orc', 'orc', 'orc', 'humano'], animal: 'lagarto', bird: 'corvo', amb: { amb_wind: 0.3 },
      lines: ['No ermo, quem tem água é rei.', 'Os ossos na beira da estrada? Gente que achou que era forte.', 'Gorkhal fica depois das pedras que parecem dentes.'] },
    bosque: { id: 'bosque', name: 'Bosque de Sylvaneth', icon: 'tree', accent: '#6dbb8a', ground: '#738d50', ground2: '#5f7a42', grass: '#4f7a3e', road: '#ad946a', far: '#5f8a86', mid: '#3f6a4a', leaf: '#2f6a48', bark: '#5a4632', rock: '#8a9a88',
      people: ['elfo', 'elfo', 'elfo', 'humano'], animal: 'cervo', bird: 'andorinha', amb: { amb_birds: 0.42 },
      lines: ['Fale baixo: as árvores daqui escutam.', 'Os cervos brancos dão sorte. Não corra atrás deles.', 'Sylvaneth não tem muro. Tem raiz.'] },
    serra:  { id: 'serra', name: 'Serra de Kharzum', icon: 'hammer', accent: '#e0933a', ground: '#7d7b72', ground2: '#68665f', grass: '#6a7a5a', road: '#a79d8a', far: '#8d93ab', mid: '#5c6070', leaf: '#2f4a3a', bark: '#4a3a2e', rock: '#8c8c94',
      people: ['anao', 'anao', 'anao', 'humano'], animal: 'cabra', bird: 'corvo', amb: { amb_wind: 0.4 },
      lines: ['O frio da serra entra pela bota.', 'Os anões contam os passos até Kharzum. Eu desisti.', 'Pedra que brilha é cristal. Não é seu.'] },
  };
  D.biomeOrder = ['costa', 'campos', 'ermo', 'bosque', 'serra'];
  D.cityBiome = { porto: 'costa', gorkhal: 'ermo', sylvaneth: 'bosque', kharzum: 'serra' };
  D.roadLines = ['Boa estrada.', 'Pé ante pé, chega-se.', 'Ouvi dizer que a arena de lá paga bem.', 'Cuidado de noite. A estrada muda.', 'Já foi mais movimentada, essa estrada.'];

  // ---------- o desenho do caminho ----------
  /** As três terras de uma viagem: origem (36%), Terra do Meio (28%), destino (36%). No mapa do mundo, o centro de tudo. */
  Game.roadLayout = function (from, to) {
    const a = D.cityBiome[from] || 'campos', b = D.cityBiome[to] || 'campos';
    return { from, to, len: LEN, zones: [{ biome: a, x0: 0, x1: LEN * 0.36 }, { biome: 'campos', x0: LEN * 0.36, x1: LEN * 0.64 }, { biome: b, x0: LEN * 0.64, x1: LEN }] };
  };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** Peso de cada terra num ponto: [{ id, w }] (uma, ou duas perto de uma divisa; os pesos somam 1). */
  Game.biomeMix = function (L, x) {
    const Z = L.zones;
    for (let i = 0; i < Z.length - 1; i++) {
      const b = Z[i].x1; if (x >= b + BLEND) continue;
      const t = smooth(b - BLEND, b + BLEND, x);
      return t <= 0 ? [{ id: Z[i].biome, w: 1 }] : [{ id: Z[i].biome, w: 1 - t }, { id: Z[i + 1].biome, w: t }];
    }
    return [{ id: Z[Z.length - 1].biome, w: 1 }];
  };
  /** A terra que manda num ponto (a de maior peso). */
  Game.biomeAt = (L, x) => { const m = Game.biomeMix(L, x); return m.length > 1 && m[1].w > 0.5 ? m[1].id : m[0].id; };
  /** Marcos de pedra a cada légua: quantas faltam até o destino (6 léguas = as 6 horas da viagem). */
  Game.roadMarks = L => [5, 4, 3, 2, 1].map(n => ({ x: Math.round(L.len * (1 - n / HOURS)), n }));

  // ---------- a viagem ----------
  /** Sai pelo portão. Sem `to` (o Portão do jogo): o destino fica em aberto até a placa do meio. Com `to` (testes e viagens antigas):
   * já sai decidido. Guarda a viagem em state.world.road (a cidade de origem continua sendo a atual). */
  Game.startRoad = function (state, to) {
    const w = state.world, open = to == null; if (w.road || (!open && (!D.cities[to] || to === w.city))) return null;
    // sem destino, a semente não inclui a chegada: escolher na placa não troca a primeira metade (as árvores e pedras já vistas)
    const seed = (AoB.hashStr(open ? `${state.seed}|${w.city}|meio|${w.day}|${Math.floor(w.time)}` : `${state.seed}|${w.city}|${to}|${w.day}|${Math.floor(w.time)}`) >>> 0) || 1;
    // começa logo depois do portão (fora da área de "voltar", que vai até ~260 passos dele): o primeiro aviso não é "Voltar"
    w.road = { from: w.city, to: open ? null : to, x: START, seed, day: w.day, walked: 0, acc: 0 };
    if (Game.encEnsure) Game.encEnsure(state);          // os encontros da viagem são planejados na partida (src/game/encounters.js)
    if (Game.mapOnRoad) Game.mapOnRoad(state);          // o portão e o começo da estrada já aparecem no mapa
    return w.road;
  };
  /** Até onde dá para andar: sem destino, a placa da encruzilhada é o fim do caminho. */
  Game.roadMax = r => (r && r.to ? LEN - EDGE : CROSS);
  /** As saídas da placa: as outras cidades (menos a de onde se veio) e a trilha da floresta. */
  Game.roadChoices = function (state) {
    const r = state.world.road; if (!r) return [];
    return D.cityOrder.filter(c => c !== r.from).concat('forest');
  };
  /** Escolhe na placa a cidade de destino. Pode trocar de rumo voltando à placa: os encontros da segunda metade que ainda não
   * começaram são replanejados para a estrada nova (os já começados ficam). Devolve a viagem, ou null se não der. */
  Game.chooseRoute = function (state, to) {
    const r = state.world.road; if (!r || !D.cities[to] || to === r.from || to === r.to) return null;
    if (Math.abs(r.x - CROSS) > 600) return null;            // só na placa
    r.to = to;
    if (Game.encReroute) Game.encReroute(state);              // a segunda metade (src/game/encounters.js)
    if (Game.mapOnRoad) Game.mapOnRoad(state);
    return r;
  };
  /** Um passo de dx unidades: anda o relógio pela distância (ida ou volta, tanto faz). hk: fator de horas (montado, o do animal:
   *  Game.mountHours; a pé, 1). Devolve quantos dias viraram. */
  Game.roadWalk = function (state, dx, hk) {
    const r = state.world.road; if (!r || !dx) return 0;
    const nx = clamp(r.x + dx, EDGE, Game.roadMax(r)), moved = Math.abs(nx - r.x);
    r.x = nx; r.walked += moved;
    const light = !state.hero.riding && Game.jurSpeed ? Game.jurSpeed(state.hero) : 1;      // o Passo Leve do Juramento (só a pé)
    r.acc = (r.acc || 0) + moved / LEN * HOURS * (hk > 0 ? hk : 1) / light;
    if (Game.mapOnRoad) Game.mapOnRoad(state);   // o mapa do mundo (src/game/worldmap.js): o trecho onde o herói pisa sai das nuvens
    if (r.acc < 0.02) return 0;              // junta ~1 minuto de jogo antes de mexer no relógio (o céu é repintado por hora cheia)
    const h = r.acc; r.acc = 0; return Game.advanceTime(state, h);
  };
  /** Fração do caminho já andada (0 no portão de saída, 1 no de chegada). */
  Game.roadProgress = state => { const r = state.world.road; return r ? clamp((r.x - GATE) / (LEN - 2 * GATE), 0, 1) : 0; };
  /** Chegou: a cidade passa a ser o destino, que entra na lista de visitadas. Devolve o id da cidade. */
  Game.arriveRoad = function (state) {
    const w = state.world, r = w.road; if (!r || !r.to) return null;
    w.city = r.to; if (!w.visited.includes(r.to)) w.visited.push(r.to);
    state.stats.trips = (state.stats.trips || 0) + 1;
    if (Game.mountReturnRent) Game.mountReturnRent(state);    // o animal alugado fica no estábulo da chegada (src/game/mount.js)
    delete w.road; return w.city;
  };
  /** Voltou pelo portão de saída: a viagem acaba sem chegar (a cidade continua a de origem). */
  Game.abandonRoad = function (state) { const w = state.world; if (!w.road) return null; if (Game.mountReturnRent) Game.mountReturnRent(state); delete w.road; return w.city; };

  /** Save: viagem válida ou nada. to = null é uma viagem que ainda não passou da placa do meio. */
  Game.sanitizeRoad = function (r) {
    if (!r || typeof r !== 'object' || !D.cities[r.from]) return null;
    const to = r.to == null ? null : r.to; if (to !== null && (!D.cities[to] || to === r.from)) return null;
    const n = (v, d, lo, hi) => (typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d);
    const out = { from: r.from, to, x: Math.round(n(r.x, START, EDGE, to ? LEN - EDGE : CROSS)), seed: (Math.round(n(r.seed, 1, 1, 4294967295)) >>> 0) || 1,
      day: Math.round(n(r.day, 1, 1, 1e6)), walked: Math.round(n(r.walked, 0, 0, 1e8)), acc: 0 };
    if (r.ram) out.ram = 1;                                   // a marrada do carneiro já gasta nesta viagem (src/game/mount.js)
    if (r.ua) out.ua = 1;                                     // a emboscada da prova (src/game/unlocks.js) já aconteceu nesta viagem
    // caçadores de recompensa já vindos nesta viagem (src/scenes/road.js): no máximo um por estrela do mural
    if (typeof r.hunt === 'number' && r.hunt > 0) out.hunt = Math.min(3, Math.round(r.hunt));
    // lutas desta viagem (src/game/cityquests.js): os pedidos de "chegar sem lutar" contam aqui
    if (Number.isInteger(r.nf) && r.nf > 0) out.nf = Math.min(99, r.nf);
    // emboscadas de jornada já perdidas nesta viagem (src/game/journey.js): recarregar não faz o capanga se esconder de novo
    if (r.jl && typeof r.jl === 'object') { const jl = {}; for (const c in r.jl) if (D.cities[c] && r.jl[c]) jl[c] = 1; if (Object.keys(jl).length) out.jl = jl; }
    // encontros e pedidos da viagem (uma viagem salva antes deles chega sem: a cena planeja do ponto onde o herói está)
    return Game.sanitizeEnc ? Game.sanitizeEnc(out, r) : out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
