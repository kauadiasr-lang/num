/* Mapa do mundo — a janela. Abre pela tecla M (ou LT no controle), pelo botão Mapa da placa do lugar, pela pausa e pelo Portão.
 * A carta é desenhada por src/render/worldmap.js a partir do que src/game/worldmap.js decide (Game.mapView); aqui só se monta a
 * janela: a carta, um botão invisível em cima de cada coisa marcada (cidades, covis vistos, paradas de jornada, a floresta e o
 * herói), uma linha que diz o que é a coisa apontada e a legenda. Os botões existem para o teclado e o controle andarem de marca
 * em marca (as setas movem o foco, como em todo painel) e para o toque: a carta em si não pega clique.
 * Os trechos andados desde a última vez que o mapa foi aberto saem das nuvens devagar (as nuvens encolhem), com um som de papel. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, Run = AoB.Run;
  const P = AoB.Panels = AoB.Panels || {};

  // página do guia: o que o mapa mostra e por que as nuvens só saem a pé
  AoB.guidePage({ id: 'mapa', label: 'Mapa do mundo', icon: 'map', order: 58, build() {
    const M = Game.MAP;
    return [
      { title: 'A Terra do Meio no centro', intro: 'O mundo é uma estrela: cada cidade tem uma estrada até a Terra do Meio, e toda viagem passa por ela (metade da caminhada no caminho da cidade de saída, metade no da chegada). Abra o mapa com {map}, pelo botão Mapa ou pela pausa.'.replace('{map}', AoB.Input.label('map') ? `a tecla ${AoB.Input.label('map')}` : 'o botão Mapa'),
        entries: [
          { icon: 'map', name: 'Nuvens', text: `Cobrem o que você ainda não andou. Cada estrada tem ${M.N} trechos; o trecho onde você pisa e os vizinhos ficam limpos. A caravana não limpa nada: quem não andou não viu.` },
          { icon: 'gate', name: 'Cidades', text: 'Todas têm placa (todo mundo sabe que existem); as que você já visitou aparecem desenhadas, com o entorno limpo.' },
          { icon: 'skull', name: 'Covis', text: 'Aparecem quando você passa perto da boca. Um selo verde marca o covil limpo nesta semana.' },
          { icon: 'scroll', name: 'Jornadas', text: 'O losango dourado mostra onde está o capítulo da vez de cada jornada aceita: um lugar fixo, a mesma distância da cidade para qualquer lado que se ande.' },
          { icon: 'tree', name: 'Floresta Ancestral', text: 'Fora das estradas: a trilha de uma hora sai da placa do meio, onde toda estrada passa.' }] },
    ];
  } });

  const IN = { costa: 'na', campos: 'na', ermo: 'no', bosque: 'no', serra: 'na' };     // "na Serra", "no Ermo"
  /** Onde o herói está, numa frase. */
  function whereText(state, v, scene) {
    const w = state.world, r = w.road;
    // subregião alcançada pelo Dar o Passo (ou o Avesso): sem estrada por trás, a saída volta para a cidade de onde se saiu
    const rid = !r && scene === 'region' && AoB.RegionUI && AoB.RegionUI.here;
    if (rid) return `${D.regions[rid].name}. A saída volta para ${D.cities[w.city].name}.`;
    // a trilha da floresta sai da placa do meio: lá dentro, a viagem sem destino continua guardada
    if (scene === 'forest') return r ? 'Na Floresta Ancestral, a uma hora de trilha da placa da Terra do Meio.' : `Na Floresta Ancestral, a uma hora de trilha de ${D.cities[w.city].name}.`;
    if (r) {
      const R = Game.ROAD, bid = Game.biomeAt(Game.roadLayout(r.from, r.to), r.x), biome = D.biomes[bid], end = r.to ? R.LEN : R.CROSS, left = Math.max(1, Math.ceil((end - r.x) / 10000));
      const way = r.to ? `de ${D.cities[r.from].name} para ${D.cities[r.to].name}` : `que sai de ${D.cities[r.from].name}`;
      if (scene === 'cave') { const cv = (Game.caveSpots(r.from, r.to) || []).find(s => Math.abs(s.x - r.x) < 2500); if (cv) return `Dentro do ${D.caves[cv.id].name}, na estrada ${way}.`; }
      if (scene === 'region') { const rg = (Game.regionSpots(r.from, r.to) || []).find(s => Math.abs(s.x - r.x) < 2500); if (rg) return `${D.regions[rg.id].name}, na beira da estrada ${way}.`; }
      const goal = r.to ? '' : ' até a placa do meio, onde você escolhe o caminho';
      return `Na estrada ${way}${biome ? `, ${IN[bid] || 'em'} ${biome.name}` : ''}. Falta${left > 1 ? 'm' : ''} ${left} légua${left > 1 ? 's' : ''}${goal}.`;
    }
    return `Em ${D.cities[w.city].name}.`;
  }

  /** O que dizer de cada marca: { icon, name, text }. */
  function about(state, v, sp, scene) {
    if (sp.kind === 'hero') return { icon: 'pin', name: 'Você', text: whereText(state, v, scene) };
    if (sp.kind === 'forest') return { icon: 'tree', name: 'Floresta Ancestral', text: v.forest ? 'Uma trilha de 1 hora sai da placa do meio da Terra do Meio. Seiva, caçadores, o Espírito e o Coração Corrompido.' : 'Dizem que uma trilha sai da placa do meio da Terra do Meio. Você ainda não foi.' };
    if (sp.kind === 'city') {
      const ct = v.cities.find(c => c.id === sp.id), C = D.cities[sp.id], b = D.biomes[D.cityBiome[sp.id]];
      const st = ct.here ? 'Você está aqui.' : ct.visited ? 'Já esteve lá.' : 'Nunca foi: a estrada passa pela Terra do Meio.';
      return { icon: 'gate', name: C.name, text: `${b.name}. ${C.arena}. ${st}` };
    }
    if (sp.kind === 'cave') {
      const cv = v.caves.find(c => c.id === sp.id), C = D.caves[sp.id];
      const near = cv.city ? `a 2 léguas de ${D.cities[cv.city].name}` : 'no meio de toda viagem';
      const Q = cv.locked && D.unlocks ? D.unlocks[sp.id] : null;
      if (Q) return { icon: 'lock', name: `${C.name} (trancado)`, text: `Na estrada, ${near}. ${Q.sealed} Quem abre: missão "${Q.name}", na taverna de ${D.cities[Q.city].name} (nível ${Q.minLevel}).` };
      const st = cv.cleared ? (cv.open ? 'Limpo nesta semana, baú aberto.' : 'Chefe vencido nesta semana; o baú ainda está lá.') : 'Três salas e um chefe. Muda toda semana.';
      return { icon: C.icon || 'skull', name: C.name, text: `Na estrada, ${near}. ${st}` };
    }
    if (sp.kind === 'region') {
      const Rg = D.regions[sp.id], near = Rg.side === 'city' ? `a ${Math.max(1, Math.round(Rg.at / 10000))} légua${Math.round(Rg.at / 10000) > 1 ? 's' : ''} de ${D.cities[D.cityOrder.find(c => D.cityBiome[c] === Rg.land)].name}` : Rg.at < Game.ROAD.CROSS ? 'antes da placa do meio, em toda viagem' : 'depois da placa do meio, em toda viagem com destino';
      return { icon: Rg.icon, name: Rg.name, text: `Na estrada, ${near}. ${Rg.rule.name}: ${Rg.rule.text}` };
    }
    if (sp.kind === 'journey') {
      const j = v.journeys.find(x => x.city === sp.id);
      return { icon: 'scroll', name: `Jornada: ${D.journeys[sp.id].name}`, text: `${j.goal} ${j.cave ? '(No covil.)' : `(Na estrada que sai de ${D.cities[sp.id].name} ou chega nela.)`}` };
    }
    return { icon: 'info', name: '', text: '' };
  }

  /** Abre o mapa (ou fecha, se já está aberto: a mesma tecla faz as duas coisas). scene: 'plaza' | 'road' | 'forest' | 'cave'. */
  P.worldMap = function (scene) {
    const state = Run.state; if (!state || !Game.mapView || !AoB.Render || !AoB.Render.WorldMap) return null;
    const open = UI.stack.find(s => s.id === 'worldmap'); if (open) { open.close(); return null; }
    if (UI.stack.length) return null;                                       // por cima de outro painel, não
    const v = Game.mapView(state, scene), fresh = Game.mapFresh(state), nFresh = Object.values(fresh).reduce((a, b) => a + b.length, 0);
    Game.mapSeen(state); Run.save();
    const cv = el('canvas', { class: 'wmap__cv', 'aria-hidden': 'true' }), pins = el('div', { class: 'wmap__pins' });
    const stage = el('div', { class: 'wmap__stage', role: 'group', 'aria-label': 'Mapa do mundo' }, cv, pins);
    const info = el('div', { class: 'wmap__info', 'aria-live': 'polite' });
    const pct = Math.round(v.coverage * 100);
    // a legenda mostra os próprios desenhos da carta (o escudo, a boca do covil, o losango, a nuvem): um ícone de interface
    // "parecido" obrigava a pessoa a traduzir de um para o outro
    const key = (kind, label) => { const d = Math.min(3, g.devicePixelRatio || 1), cv2 = el('canvas', { width: Math.round(32 * d), height: Math.round(24 * d), 'aria-hidden': 'true' });
      AoB.Render.worldMapKey(cv2, kind); return el('span', { class: 'wmap__key' }, cv2, label); };
    const legend = el('div', { class: 'wmap__legend' },
      key('hero', 'Você'), key('cave', 'Covil'), key('cleared', 'Covil limpo na semana'), v.caves.some(c => c.locked) ? key('locked', 'Covil trancado') : null, v.journeys.length ? key('journey', 'Jornada') : null, (v.regions || []).some(r => r.seen) ? key('region', 'Subregião') : null,
      key('cloud', 'Nuvens: não andou'),
      el('span', { class: 'grow' }),
      el('span', { class: 'wmap__pct', 'data-tip': 'Trechos de estrada já andados a pé (a caravana não mostra o caminho)' }, el('b', null, pct + '%'), ' das estradas andadas'));
    const h = UI.open({ id: 'worldmap', title: 'Mapa do Mundo', icon: 'map', width: 'min(62rem, calc((100dvh - 14.5rem) * 1.6 + 2.8rem))', cls: 'panel--map', body: el('div', { class: 'wmap' }, stage, info, legend) });
    const M = new AoB.Render.WorldMap(cv); M.setView(v, fresh);
    const show = sp => {
      M.focus = sp && sp.kind !== 'hero' ? sp : null; const a = about(state, v, sp, scene);
      info.replaceChildren(el('span', { class: 'wmap__ico', html: I().svg(a.icon, 20) }), el('div', { class: 'grow' }, el('b', null, a.name), el('span', null, a.text)));
    };
    const spots = M.spots(), G = AoB.Render.worldMapGeo;
    for (const sp of spots) {                                // a floresta não achada também tem botão: o boato é informação
      const a = about(state, v, sp, scene);
      const b = el('button', { type: 'button', class: `wmap__pin wmap__pin--${sp.kind}`, 'data-sfx': 'tick', 'aria-label': `${a.name}: ${a.text}`,
        style: { left: (sp.x / G.W * 100).toFixed(2) + '%', top: (sp.y / G.H * 100).toFixed(2) + '%' }, onclick: () => show(sp) });
      b.addEventListener('pointerenter', () => show(sp)); b.addEventListener('focus', () => show(sp));
      pins.append(b);
    }
    show(spots.find(s => s.kind === 'hero'));
    if (nFresh) { AoB.Audio.play('reveal_uncommon', { vol: 0.32, delay: 0.25 }); }
    // laço só enquanto a janela está aberta: carta parada custa duas cópias e as marcas por quadro; as nuvens só são refeitas quando mudam
    let last = 0;
    const tick = ts => {
      if (h.closed || !cv.isConnected) { if (!h.closed) g.requestAnimationFrame(tick); return; }
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      M.resize(); M.update(dt); M.draw(); g.requestAnimationFrame(tick);
    };
    g.requestAnimationFrame(tick);
    if (AoB.Tips) AoB.Tips.first('worldmap');
    return h;
  };
  /** Botão do mapa na placa do lugar (praça, estrada, floresta, covil): só o ícone e a tecla, na mesma linha do relógio. Numa
   *  linha própria a placa crescia e encostava no botão de pausa e nos avisos do canto. O nome fica para o leitor de tela e a dica. */
  P.mapButton = scene => UI.btn('Mapa do mundo', { variant: 'ghost', cls: 'btn--sm pz-mapbtn', icon: 'map', key: 'map', tip: 'Mapa do mundo', onClick: () => P.worldMap(scene) });

  // a costa, as divisas, as nuvens e o lugar de cada desenho são calculados aos pedaços (~6 ms por vez; até ~15 ms no celular
  // simulado, CPU 4×) nos momentos ociosos, alguns segundos depois do jogo carregar: de uma vez só custava ~113 ms, um engasgo
  // visível no meio da caminhada
  function warmUp() {
    const R = AoB.Render; if (!R || !R.worldMapWarm) return;
    const now = () => (g.performance ? g.performance.now() : Date.now());
    const go = dl => { const left = dl && dl.timeRemaining ? dl.timeRemaining() : 5; if (!R.worldMapWarm(now() + Math.max(1, Math.min(6, left - 1)))) next(); };
    const next = () => (g.requestIdleCallback ? g.requestIdleCallback(go, { timeout: 2000 }) : g.setTimeout(go, 80));
    next();
  }
  AoB.bus.on('game-ready', () => g.setTimeout(warmUp, 2500));

  // QA (?qa=1): o que a janela mostra, sem desenhar
  if (g.location && /[?&]qa=1/.test(g.location.search || '')) AoB.qaMap = { view: s => Game.mapView(Run.state, s || 'plaza'), open: s => P.worldMap(s || 'plaza') };
})(typeof window !== 'undefined' ? window : globalThis);
