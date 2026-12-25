/* Mapa do mundo — a regra (puro, roda no Node). O desenho mora em src/render/worldmap.js e a janela em src/ui/worldmap.js.
 * A geografia já estava na estrada: toda viagem é cidade → Terra do Meio → cidade (36% + 28% + 36% de 60 000 passos). No mapa isso
 * vira uma estrela: a Terra do Meio no centro e um raio de 30 000 passos até cada cidade. Metade de qualquer viagem corre no raio
 * da cidade de saída e a outra metade no da chegada, então a viagem Porto → Gorkhal e a Gorkhal → Porto passam pelos mesmos lugares
 * (os covis das cidades e as paradas das jornadas já ficavam à mesma distância de cada cidade, nos dois sentidos).
 * Nuvens: cada raio tem 30 trechos de 1 000 passos; andar revela o trecho onde o herói está e os vizinhos (o que se vê da estrada).
 * A caravana não revela nada: quem não andou não viu. As cidades visitadas aparecem com o entorno limpo. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game;
  const SEG = 1000, N = 30, HALF = 30000;       // 30 trechos × 1 000 = um raio (metade da estrada de 60 000)
  Game.MAP = { SEG, N, HALF, MID: 0.72 };        // MID: a partir de 72% do raio é Terra do Meio (os 28% do meio da estrada, metade em cada raio)

  const store = state => (state.world.map = state.world.map || { s: {}, v: {} });
  const bits = (o, c) => (o && o[c]) >>> 0;
  /** Revela os trechos em volta de s (passos a partir do portão da cidade, no raio dela). Devolve quantos trechos eram novos. */
  Game.mapReveal = function (state, city, s, r = 1) {
    if (!D.cities[city]) return 0; const m = store(state), seg = Math.max(0, Math.min(N - 1, Math.floor(s / SEG)));
    let b = bits(m.s, city), add = 0;
    for (let i = Math.max(0, seg - r); i <= Math.min(N - 1, seg + r); i++) if (!(b & (1 << i))) { b |= 1 << i; add++; }
    if (add) m.s[city] = b >>> 0; return add;
  };
  /** Onde um ponto da estrada cai no mapa: { city, s } (o raio e a distância do portão daquela cidade). */
  Game.mapSpot = (from, to, x) => (x <= HALF || !to ? { city: from, s: Math.min(x, HALF) } : { city: to, s: 2 * HALF - x });   // sem destino: nunca passa da placa
  /** Chamado a cada passo andado (src/game/road.js, roadWalk) e na saída pelo portão. */
  Game.mapOnRoad = function (state) {
    const r = state.world.road; if (!r) return 0; const p = Game.mapSpot(r.from, r.to, r.x);
    // boca de covil a menos de 1 500 passos: vista (guardada à parte porque a do meio fica a 54% de quem sai, e no mapa ela
    // é desenhada no centro — deduzir pelo trecho marcava como vista uns 5 000 passos antes de passar por ela)
    if (Game.caveSpots) { const m = store(state); for (const cv of Game.caveSpots(r.from, r.to)) if (Math.abs(cv.x - r.x) < 1500 && !(m.c = m.c || []).includes(cv.id)) m.c.push(cv.id); }
    // … e a entrada de uma subregião, pelo mesmo motivo (fica guardada em m.r)
    if (Game.regionSpots) { const m = store(state); for (const rg of Game.regionSpots(r.from, r.to)) if (Math.abs(rg.x - r.x) < 1500 && !(m.r = m.r || []).includes(rg.id)) m.r.push(rg.id); }
    return Game.mapReveal(state, p.city, p.s);
  };
  const count = n => { let k = 0; for (n >>>= 0; n; n &= n - 1) k++; return k; };
  /** Fração do mapa de estradas já vista (0 a 1). */
  Game.mapCoverage = function (state) {
    const m = store(state); let k = 0; for (const c of D.cityOrder) k += count(bits(m.s, c)); return k / (N * D.cityOrder.length);
  };
  /** Trechos revelados desde a última vez que o mapa foi aberto: { cidade: [trechos] } (a janela anima as nuvens saindo deles). */
  Game.mapFresh = function (state) {
    const m = store(state), out = {}; for (const c of D.cityOrder) { const nw = bits(m.s, c) & ~bits(m.v, c); if (!nw) continue; out[c] = []; for (let i = 0; i < N; i++) if (nw & (1 << i)) out[c].push(i); }
    return out;
  };
  /** Abriu o mapa: o que está revelado agora deixa de ser novidade. */
  Game.mapSeen = function (state) { const m = store(state); m.v = {}; for (const c of D.cityOrder) if (bits(m.s, c)) m.v[c] = bits(m.s, c); };

  /** Tudo o que o mapa mostra, já decidido (o desenho só desenha):
   *  { seg: { cidade: bitmask }, cities: [{ id, visited, here }], caves: [{ id, city|null, s, seen, cleared, open }] (city null: o do meio),
   *    lands: { bioma: descoberto }, forest, journeys: [{ city, ch, s, name, icon, cave }], hero: { city, s|null, road, forest },
   *    route: { from, to } | null, coverage } */
  Game.mapView = function (state, scene) {
    const m = store(state), w = state.world, r = w.road, disc = (Game.side ? Game.side(state).disc : []) || [];
    const cities = D.cityOrder.map(id => ({ id, visited: (w.visited || []).includes(id), here: !r && w.city === id }));
    const caves = [];
    for (const id in D.caves || {}) {
      const city = D.cityOrder.find(c => D.cityBiome[c] === id) || null;
      // vista: passou perto da boca (mapOnRoad) ou já entrou nela alguma semana
      const s = city ? Math.round(2 * HALF * Game.CAVE.AT_CITY) : HALF, seen = (m.c || []).includes(id) || !!(w.caves || {})[id];
      const cs = (w.caves || {})[id], wk = Game.weekOf ? Game.weekOf(w.day) : 0;
      const fresh = cs && cs.wk === wk;
      // locked: trancado até a missão de quem sabe abrir (src/game/unlocks.js); o mapa põe um cadeado no lugar do visto de limpo
      caves.push({ id, city, s, seen, cleared: !!(fresh && cs.room >= (Game.CAVE ? Game.CAVE.ROOMS : 3)), open: !!(fresh && cs.chest), locked: !!Game.caveUnlocked && !Game.caveUnlocked(state, id) });
    }
    // subregiões (src/game/regions.js): as de terra de cidade ficam no raio dela (à mesma distância nos dois sentidos); a Feira e a
    // Necrópole são da Terra do Meio e o desenho as põe em volta da praça do centro (city null)
    const regions = [];
    for (const id of D.regionOrder || []) { const Rg = D.regions[id], city = Rg.side === 'city' ? D.cityOrder.find(c => D.cityBiome[c] === Rg.land) || null : null;
      if (Rg.side === 'city' && !city) continue;
      regions.push({ id, city, s: city ? Rg.at : HALF, seen: (m.r || []).includes(id) || !!((w.regions || {})[id] && w.regions[id].seen) }); }
    const lands = {}; for (const b in D.biomes || {}) lands[b] = disc.includes('biome:' + b);
    const journeys = [];
    if (Game.journeyOf && D.journeys) for (const c of D.cityOrder) {
      const j = Game.journeyOf(state, c), JD = D.journeys[c]; if (!j || !JD || j.ch >= Game.JOURNEY.CH) continue;
      const atCave = j.ch >= Game.JOURNEY.ROAD_CH;
      journeys.push({ city: c, ch: j.ch, s: atCave ? Math.round(2 * HALF * Game.CAVE.AT_CITY) : Game.JOURNEY.OUT[j.ch], name: JD.name, icon: JD.icon, cave: atCave, goal: JD.ch[j.ch].goal });
    }
    // na floresta a viagem sem destino continua guardada (a trilha sai da placa do meio): o marcador fica na floresta
    const hero = r && scene !== 'forest' ? Object.assign(Game.mapSpot(r.from, r.to, r.x), { road: true }) : { city: w.city, s: null, road: false, forest: scene === 'forest' };
    const seg = {}; for (const c of D.cityOrder) seg[c] = bits(m.s, c);
    return { seg, cities, caves, regions, lands, forest: disc.includes('forest'), journeys, hero, route: r ? { from: r.from, to: r.to } : null, coverage: Game.mapCoverage(state) };
  };

  /** Save: só cidades que existem e máscaras de 30 trechos. */
  Game.sanitizeMap = function (src) {
    if (!src || typeof src !== 'object') return undefined;
    const clean = o => { const out = {}; if (o && typeof o === 'object') for (const c of D.cityOrder) { const v = o[c]; if (typeof v === 'number' && isFinite(v)) { const b = (v >>> 0) & ((1 << N) - 1); if (b) out[c] = b; } } return out; };
    const c = Array.isArray(src.c) ? src.c.filter((id, i, a) => D.caves && D.caves[id] && a.indexOf(id) === i) : [];
    const r = Array.isArray(src.r) ? src.r.filter((id, i, a) => D.regions && D.regions[id] && a.indexOf(id) === i) : [];
    // c (covis) e r (subregiões) na ordem em que vieram: o save volta byte a byte igual
    const out = { s: clean(src.s), v: clean(src.v) }; for (const k of Object.keys(src)) { if (k === 'c' && c.length) out.c = c; if (k === 'r' && r.length) out.r = r; }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
