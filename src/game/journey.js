/* Jornadas — a história curta de cada cidade, contada na estrada (revisão das mecânicas, parte D2).
 * Cada cidade tem uma jornada de quatro capítulos, aceita no Quadro da cidade (aba Jornada). Os três primeiros são paradas na
 * estrada que sai (ou chega) da cidade: uma pista para examinar, quem vigia o caminho (luta de desafio) e uma emboscada (luta
 * obrigatória: vem do mato correndo e golpeia primeiro). O quarto é o mandante, que espera no fundo do covil daquela terra, no
 * lugar do chefe de sempre. Nada abre em janela sozinho: a parada só aparece na estrada quando é a vez dela.
 * Onde ficam as paradas: entre o portão da cidade e o covil dela, sempre à mesma distância do portão, para qualquer lado que se
 * ande (são lugares, e o mapa do mundo mostra cada um num ponto fixo). A jornada termina no covil.
 * Quanto rende: cada capítulo paga uma fração de um nível (30%, 35%, 40% e 50%, a mesma conta das outras fontes da parte B),
 * mais ouro em duelos do nível, uma vez. As lutas pagam também o que uma luta rápida paga. No fim, uma relíquia: um amuleto
 * único, que não se compra nem se vende, com uma regra que não existe em nenhuma outra peça.
 * Estado no save: state.world.journeys = { [cidade]: { ch: 0..4, day } } (4 = terminada). Saves de antes chegam sem. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  // OUT: distância do portão da cidade, nos dois sentidos (o covil da cidade fica a 12.000). Antes havia um IN para quem chegava
  // (as paradas vinham na ordem do caminho também na chegada), mas com o mapa do mundo (src/game/worldmap.js) cada parada é um
  // lugar: um lugar que muda de posição conforme o sentido da viagem mentiria no mapa. Só o capítulo da vez existe na estrada,
  // então a ordem do caminho não importa. Os números fogem dos marcos (de 10.000 em 10.000), das placas da terra (21.340 e
  // 38.660) e das bocas dos covis, de quem sai e de quem chega.
  const J = Game.JOURNEY = {
    CH: 4, ROAD_CH: 3,
    XP: [0.30, 0.35, 0.40, 0.50],                 // fração de um nível por capítulo
    GOLD: [1, 1.5, 2, 3],                         // em duelos de ouro do nível
    OUT: [3600, 6400, 8800],
    // quem luta: o vigia é um rival justo; o capanga vem com a vantagem do primeiro golpe, então é um pouco mais fraco
    // (a mesma conta do salteador). O mandante é o chefe do covil com nome e 6% a mais de vida: com 12% de vida e 5% de dano
    // a mais, o bot médio no nível 6 caía de 12% de vitória (chefe comum) para 1%; com 6% fica na faixa do chefe comum
    // (nível 14: 63% contra 58%; nível 24: 26% contra 23%). O prêmio do fim (relíquia, meio nível) já é o peso da luta
    FOE: [null, { lv: 0, hp: 1.0, dm: 1.0, xp: 0.9, gold: 0.9 }, { lv: 0, hp: 0.85, dm: 0.9, xp: 0.9, gold: 0.9 }],
    BOSS: { hp: 1.06, dm: 1.0 },
  };

  // ---------- as quatro jornadas ----------
  // ch[0] pista (prop: a peça que se examina), ch[1] vigia, ch[2] emboscada, ch[3] covil. Títulos e textos de depois da luta
  // (after) com "|" = masculino|feminino: quem luta pode ser de qualquer sexo.
  D.journeys = {
    porto: { id: 'porto', name: 'O Sal Roubado', icon: 'drop', giver: 'Mestre do Cais', relic: 'c_garrafa',
      pitch: 'Três carroças de sal sumiram na estrada da costa esta semana. Os carroceiros voltaram a pé e não querem falar. Siga o rastro e traga o sal de volta, ou quem o levou.',
      villain: { name: 'Orsa Maré-Negra', sex: 'f', origin: 'humano', line: 'Três carroças eram pouco. Agora eu quero a sua bolsa também.',
        intro: 'Orsa larga o barril de sal e desembainha devagar, sem pressa nenhuma.', defeat: 'Orsa cai por cima do sal roubado. A garrafa que trazia no cinto rola até os seus pés.' },
      ch: [
        { name: 'A carroça largada', goal: 'Examine a carroça largada na beira da estrada.', prop: 'cart',
          text: 'A carroça tombada ainda cheira a sal. Na lona, alguém pintou uma âncora de cabeça para baixo: a marca da Maré-Negra. As pegadas seguem pela estrada, rumo à costa.' },
        { name: 'O vigia da duna', goal: 'Vença quem vigia a estrada para a Maré-Negra.', title: 'Vigia da Maré-Negra|Vigia da Maré-Negra',
          line: 'A capitã mandou ninguém passar. Ninguém inclui você.', after: 'Antes de cair, o vigia sopra um apito de osso. Quem estiver no mato já ouviu.|Antes de cair, a vigia sopra um apito de osso. Quem estiver no mato já ouviu.' },
        { name: 'Os remadores', goal: 'Siga para a gruta. Quem ouviu o apito espera no mato.', title: 'Remador da Maré-Negra|Remadora da Maré-Negra',
          line: 'O apito tocou. Você não chega na gruta.', after: 'No bolso, um mapa da gruta com a sala do fundo marcada a carvão.' },
        { name: 'A capitã na gruta', goal: 'Vença Orsa Maré-Negra no fundo da Gruta dos Contrabandistas.' },
      ],
      end: 'O sal volta ao cais em sacos rasgados, mas volta. O Mestre do Cais conta as carroças duas vezes e paga sem discutir.' },
    gorkhal: { id: 'gorkhal', name: 'Os Ossos do Ermo', icon: 'skull', giver: 'Guarda do Portão', relic: 'c_chifre',
      pitch: 'A caravana de água não chegou. No ermo, sem água, ninguém dura três dias. Um chefe sem clã está cobrando pedágio em sangue na estrada. Ache-o.',
      villain: { name: 'Grokk Sem-Clã', sex: 'm', origin: 'orc', line: 'Clã nenhum me quis. Agora o ermo inteiro é meu clã.',
        intro: 'Grokk se levanta do trono de ossos e sopra o chifre. O covil inteiro treme.', defeat: 'Grokk tomba no meio dos ossos. O chifre de guerra dele agora sopra para você.' },
      ch: [
        { name: 'O acampamento frio', goal: 'Examine o acampamento abandonado na beira da estrada.', prop: 'camp',
          text: 'Cinzas frias, odres furados e, no chão, um osso riscado com três traços: o sinal de Grokk Sem-Clã. Ele quer que achem.' },
        { name: 'O batedor', goal: 'Vença o batedor de Grokk que espera na estrada.', title: 'Batedor de Grokk|Batedora de Grokk',
          line: 'Grokk paga por cabeça. A sua vale bem.', after: 'Com a boca cheia de sangue, o batedor ri: "Os caçadores já sentiram o seu cheiro."|Com a boca cheia de sangue, a batedora ri: "Os caçadores já sentiram o seu cheiro."' },
        { name: 'Os caçadores', goal: 'Siga para o covil. Os caçadores de Grokk estão no mato.', title: 'Caçador de Grokk|Caçadora de Grokk',
          line: 'Achou que ia passar? O ermo é nosso.', after: 'No cinto, uma ponta de chifre quebrada. Grokk chama o bando com o chifre inteiro.' },
        { name: 'O chefe sem clã', goal: 'Vença Grokk Sem-Clã no fundo do Covil dos Ossos.' },
      ],
      end: 'A água volta a chegar em Gorkhal. No portão, a guarda bate o punho no peito quando você passa.' },
    sylvaneth: { id: 'sylvaneth', name: 'As Raízes Cortadas', icon: 'leaf', giver: 'Guardiã do Bosque', relic: 'c_semente',
      pitch: 'Alguém anda derrubando as pedras-marco da estrada do bosque. Sem elas, a mata engole o caminho em uma estação. Descubra quem, e por quê.',
      villain: { name: 'Vaelis Casca-Seca', sex: 'm', origin: 'elfo', line: 'Madeira velha vale ouro novo. A mata cresce de novo. Eu, não.',
        intro: 'Vaelis apoia o machado na raiz que cortou e sorri como quem já fez as contas.', defeat: 'Vaelis cai de joelhos sobre a raiz cortada. Entre os dedos, uma semente que ele não conseguiu matar.' },
      ch: [
        { name: 'O marco derrubado', goal: 'Examine a pedra-marco derrubada na beira da estrada.', prop: 'ruins',
          text: 'A pedra-marco foi derrubada a machado, e as raízes em volta, cortadas rente. No corte ainda escorre seiva fresca. Quem fez isso não está longe.' },
        { name: 'O lenhador', goal: 'Vença quem guarda a madeira roubada na estrada.', title: 'Lenhador da Ruína|Lenhadora da Ruína',
          line: 'A mata não precisa de tanta árvore. Eu preciso do ouro.', after: 'O lenhador aponta para o mato com a cabeça: "Os cortadores sabem que você vem."|A lenhadora aponta para o mato com a cabeça: "Os cortadores sabem que você vem."' },
        { name: 'Os cortadores', goal: 'Siga para a ruína. Os cortadores esperam no mato.', title: 'Cortador da Ruína|Cortadora da Ruína',
          line: 'Mais um que gosta de árvore. Vai virar adubo.', after: 'Na sacola, um machado com o cabo entalhado: "Casca-Seca, Ruína das Raízes".' },
        { name: 'O dono do machado', goal: 'Vença Vaelis Casca-Seca no fundo da Ruína das Raízes.' },
      ],
      end: 'As guardiãs replantam os marcos. A semente que você trouxe vai para o seu cinto, a pedido delas.' },
    kharzum: { id: 'kharzum', name: 'A Mina Esquecida', icon: 'anvil', giver: 'Mestre-Ferreiro', relic: 'c_picareta',
      pitch: 'O ferro-estrela da serra parou de chegar. Os carregadores juram que a Mina Esquecida acordou. A forja não espera: vá ver.',
      villain: { name: 'Brunna Mão-de-Pedra', sex: 'f', origin: 'anao', line: 'A mina é de quem cava. Kharzum só sabe cobrar.',
        intro: 'Brunna bate a picareta na pedra uma vez. As lascas voam até você.', defeat: 'Brunna larga a picareta. "Pode levar. Ela já quebrou ferro melhor que o seu."' },
      ch: [
        { name: 'O baú arrombado', goal: 'Examine o baú de carga largado na beira da estrada.', prop: 'chest',
          text: 'Um baú de carga arrombado a picareta, vazio. Dentro, só lascas de ferro-estrela e uma ficha de capataz com um nome riscado: Brunna Mão-de-Pedra.' },
        { name: 'O apontador', goal: 'Vença quem conta as cargas roubadas na estrada.', title: 'Apontador da Mina|Apontadora da Mina',
          line: 'Cada carga que passa, eu anoto. A sua eu anoto como perdida.', after: 'O caderno do apontador tem a última página arrancada. Alguém foi avisar a mina.|O caderno da apontadora tem a última página arrancada. Alguém foi avisar a mina.' },
        { name: 'Os desertores', goal: 'Siga para a mina. Os desertores de Brunna esperam no mato.', title: 'Mineiro Desertor|Mineira Desertora',
          line: 'Brunna paga melhor que Kharzum. Você não paga nada.', after: 'Um deles tem o mapa dos túneis desenhado na palma da luva.' },
        { name: 'A capataz', goal: 'Vença Brunna Mão-de-Pedra no fundo da Mina Esquecida.' },
      ],
      end: 'O ferro-estrela volta à forja. O Mestre-Ferreiro guarda a primeira barra para você, mas a picareta já é sua.' },
  };
  const ORDER = () => D.cityOrder.filter(c => D.journeys[c]);

  // ---------- estado ----------
  const store = state => (state.world.journeys = state.world.journeys || {});
  /** A jornada da cidade: null (não aceita) ou { ch, day }. Só olhar: não grava nada. */
  Game.journeyOf = (state, city) => (state.world.journeys && state.world.journeys[city]) || null;
  Game.journeyAccept = function (state, city) {
    if (!D.journeys[city] || Game.journeyOf(state, city)) return false;
    // a jornada termina no covil da cidade: com ele trancado, o último capítulo não teria onde acontecer (src/game/unlocks.js)
    if (Game.caveUnlocked && !Game.caveUnlocked(state, D.cityBiome[city])) return false;
    store(state)[city] = { ch: 0, day: state.world.day }; return true;
  };
  const activeAt = (state, city, ch) => { const j = Game.journeyOf(state, city); return !!j && j.ch === ch; };

  // ---------- onde ficam as paradas ----------
  /** Onde fica o capítulo ch (0..2) da jornada de `city` na estrada from→to (x do mundo), ou null se a estrada não passa por ela. */
  Game.journeyStop = function (from, to, city, ch) {
    const LEN = Game.ROAD.LEN; if (ch < 0 || ch >= J.ROAD_CH) return null;
    if (city === from) return J.OUT[ch];
    if (city === to) return LEN - J.OUT[ch];
    return null;
  };
  /** As paradas que existem agora na viagem: [{ city, ch, x }] (só o capítulo da vez de cada jornada aceita). */
  Game.journeyStops = function (state, from, to) {
    const out = [];
    for (const city of [from, to]) { const j = Game.journeyOf(state, city); if (!j || j.ch >= J.ROAD_CH) continue; const x = Game.journeyStop(from, to, city, j.ch); if (x != null) out.push({ city, ch: j.ch, x }); }
    return out;
  };
  /** Os x que os encontros devem deixar livres: todos os capítulos de estrada que ainda faltam (o plano da viagem não muda no meio). */
  Game.journeyReserved = function (state, from, to) {
    const out = [];
    for (const city of [from, to]) { const j = Game.journeyOf(state, city); if (!j) continue; for (let k = j.ch; k < J.ROAD_CH; k++) { const x = Game.journeyStop(from, to, city, k); if (x != null) out.push(x); } }
    return out;
  };

  // ---------- quem luta ----------
  // corpo e nome de quem vigia e de quem embosca: mesma semente → mesma pessoa (perder e voltar encontra o mesmo rival)
  Game.journeyFoe = function (state, city, ch) {
    const JD = D.journeys[city], C = JD && JD.ch[ch], P = J.FOE[ch]; if (!C || !P) return null;
    const trip = state.world.road, biome = trip ? Game.biomeAt(Game.roadLayout(trip.from, trip.to), Game.journeyStop(trip.from, trip.to, city, ch) || trip.x) : D.cityBiome[city];
    const r = AoB.makeRng((AoB.hashStr(`${state.seed}|jornada|${city}|${ch}`) >>> 0) || 1), K = Game.outlawKit(r, D.cityBiome[city]), G = t => D.forSex(t, K.sex), ele = G('Ele|Ela');
    const hero = state.hero, level = clamp(hero.level + P.lv, 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
    const nick = G(r.pick(['Faca-Cega', 'Dedo-Torto', 'o Manco|a Manca', 'Olho-de-Vidro', 'Sem-Dente', 'Pé-de-Lama', 'Mão-Leve', 'Cara-Cortada']));
    const ambush = ch === 2 && !Game.journeyAmbushSpent(state, city);      // emboscada perdida nesta viagem: agora é de frente
    return { id: `jor_${city}_${ch}`, quick: true, journey: { city, ch }, place: biome === 'bosque' ? 'forest' : 'road', biome, league: tier, level, name: `${K.name} ${nick}`, title: G(C.title), origin: K.origin,
      weapon: `w_${K.cls}_${tier}`, body: `b_${ch === 1 ? 'medium' : 'light'}_${tier}`, offhand: null, head: ch === 1 && tier > 0 ? `h_${tier - 1}` : null,
      profile: K.profile, skills: K.skills, ai: K.ai, hpMul: +(P.hp * (1 + 0.08 * ramp)).toFixed(2), dmgMul: +(P.dm * (1 + 0.05 * ramp)).toFixed(2),
      look: K.look, quickGold: P.gold, quickXp: P.xp, line: C.line,
      intro: ambush ? `${ele} sai do mato pelas suas costas e golpeia antes de você virar.` : ch === 2 ? `${ele} espera de pé, no meio da estrada. Desta vez não tem susto: é de frente.` : `${ele} finca o pé no meio da estrada. Ninguém passa sem passar por ${G('ele|ela')}.`,
      defeat: G(C.after), charged: ambush || undefined };
  };
  /** O covil chama esta função ao montar o chefe (src/game/cave.js): com a jornada no capítulo do covil, quem espera lá é o mandante. */
  Game.journeyBoss = function (state, caveId, def) {
    const city = ORDER().find(c => D.cityBiome[c] === caveId); if (!city || !activeAt(state, city, 3)) return def;
    const V = D.journeys[city].villain;
    // o mandante é sempre a mesma pessoa (o chefe comum muda com a semana): corpo e arma da semente da jornada, do povo dele
    let K = null; for (let n = 0; n < 16 && (!K || K.origin !== V.origin); n++) K = Game.outlawKit(AoB.makeRng((AoB.hashStr(`${state.seed}|mandante|${city}|${n}`) >>> 0) || 1), caveId);
    def.name = V.name; def.title = D.forSex(D.caves[caveId].boss.title, V.sex); def.line = V.line; def.intro = V.intro; def.defeat = V.defeat;
    def.origin = K.origin; def.weapon = `w_${K.cls}_${def.league}`; def.profile = K.profile; def.skills = K.skills; def.ai = K.ai;
    def.look = Object.assign({}, K.look, { sex: V.sex, beard: V.sex === 'f' ? 0 : K.look.beard, scale: Math.max(K.look.scale, 1.06), plume: def.look.plume });
    def.hpMul = +(def.hpMul * J.BOSS.hp).toFixed(2); def.dmgMul = +(def.dmgMul * J.BOSS.dm).toFixed(2); def.journey = { city, ch: 3 };
    return def;
  };
  // o mandante volta para o covil quando a emboscada cai: se o covil já estava limpo nesta semana, a sala do fundo reabre
  // (as duas primeiras continuam limpas; o baú, se já foi aberto, continua aberto — nada paga duas vezes)
  function reopen(state, city) {
    const id = D.cityBiome[city]; if (!D.caves[id]) return;
    const c = Game.caveState(state, id); if (c.room >= Game.CAVE.ROOMS) c.room = Game.CAVE.ROOMS - 1;
  }

  // ---------- pagar um capítulo (uma vez) ----------
  function advance(state, city, ch, story) {
    const j = Game.journeyOf(state, city), JD = D.journeys[city]; if (!j || !JD || j.ch !== ch) return null;
    j.ch = ch + 1; const hero = state.hero, L = hero.level;
    const xp = Game.sideXp(hero, J.XP[ch]), gold = Math.max(5, Math.round(Game.duelGoldAt(L) * J.GOLD[ch] / 5) * 5);
    const items = ch === J.CH - 1 && D.item(JD.relic) ? [JD.relic] : [];       // o capítulo só fecha uma vez: a relíquia também
    const paid = Game.encPay(state, { gold, xp, items, renown: ch === J.CH - 1 ? 3 : 0 });
    if (ch === J.ROAD_CH - 1) reopen(state, city);
    return Object.assign(paid, { city, ch, name: JD.ch[ch].name, done: j.ch >= J.CH, next: j.ch < J.CH ? JD.ch[j.ch].goal : null, story: j.ch >= J.CH ? JD.end : story || JD.ch[ch].text || '' });
  }
  /** Capítulo 1: examinar a pista. Devolve o pagamento ou null (não é a vez dela). */
  Game.journeyClue = (state, city) => advance(state, city, 0);
  /** Venceu uma luta de jornada (vigia, emboscada ou o mandante no covil): o capítulo fecha e paga, uma vez. */
  Game.journeyWin = function (state, foeDef) {
    const x = foeDef && foeDef.journey; if (!x || !D.journeys[x.city]) return null;
    return advance(state, x.city, x.ch, foeDef.defeat);
  };
  /** Perdeu a emboscada: nesta viagem o capanga não se esconde de novo — fica de pé na estrada e só luta se for desafiado.
   *  Sem isso, quem perde volta ao mesmo ponto, ele salta do mato outra vez e a luta obrigatória recomeça com a vida baixa
   *  (o salteador comum resolve igual: perdeu, ele vai embora). Na próxima viagem a emboscada volta a valer. */
  Game.journeyLose = function (state, foeDef) {
    const x = foeDef && foeDef.journey, trip = state.world.road; if (!x || x.ch !== 2 || !trip) return false;
    trip.jl = trip.jl || {}; trip.jl[x.city] = 1; return true;
  };
  Game.journeyAmbushSpent = (state, city) => !!(state.world.road && state.world.road.jl && state.world.road.jl[city]);
  /** O que o herói tem que fazer agora em cada jornada aceita e não terminada: [{ city, ch, name, goal, icon, here }]. */
  Game.journeyGoals = function (state) {
    const out = [], trip = state.world.road;
    for (const city of ORDER()) {
      const j = Game.journeyOf(state, city); if (!j || j.ch >= J.CH) continue; const JD = D.journeys[city];
      const here = !!trip && (trip.from === city || trip.to === city);
      out.push({ city, ch: j.ch, name: JD.name, chName: JD.ch[j.ch].name, goal: JD.ch[j.ch].goal, icon: JD.icon, here,
        where: j.ch < J.ROAD_CH ? `Na estrada que sai de ${D.cities[city].name} (ou chega nela).` : `No ${D.caves[D.cityBiome[city]].name}, perto de ${D.cities[city].name}.` });
    }
    return out;
  };

  // ---------- save ----------
  Game.sanitizeJourneys = function (src) {
    if (!src || typeof src !== 'object') return undefined;
    const out = {};
    for (const c in src) { const j = src[c]; if (!D.journeys[c] || !j || typeof j !== 'object') continue; out[c] = { ch: clamp(Math.round(+j.ch || 0), 0, J.CH), day: clamp(Math.round(+j.day || 1), 1, 1e6) }; }
    return Object.keys(out).length ? out : undefined;
  };

  // ---------- guia ----------
  if (AoB.guidePage) AoB.guidePage({ id: 'jornadas', label: 'Jornadas', icon: 'scroll', order: 61.7, build() {
    const pct = f => Game.lvlPct(f) + '%';
    return [
      { title: 'Como funcionam', intro: 'Cada cidade tem uma jornada de quatro capítulos. Aceite no Quadro da cidade (aba Jornada); ela não tem prazo.', steps: [
        { icon: 'search', name: 'Pista', text: `Uma peça na beira da estrada que sai da cidade (ou chega nela). Examinar paga ${pct(J.XP[0])} de um nível.` },
        { icon: 'sword', name: 'Vigia', text: `Alguém guarda o caminho, mais adiante. Vencer paga ${pct(J.XP[1])} de um nível, além da luta.` },
        { icon: 'flag', name: 'Emboscada', text: `Do mato, já perto do covil: vem correndo e golpeia primeiro (luta obrigatória). Vencer paga ${pct(J.XP[2])}. Se perder, no resto da viagem ele espera de pé e luta de frente.` },
        { icon: 'crown', name: 'Covil', text: `O mandante espera no fundo do covil daquela terra, no lugar do chefe. Vencer paga ${pct(J.XP[3])} de um nível e uma relíquia.` }] },
      { title: 'Onde ficam', intro: 'Entre o portão da cidade e o covil dela, numa estrada que sai da cidade ou chega nela. Cada parada é um lugar fixo: fica à mesma distância do portão, para qualquer lado que você ande. Só a parada da vez aparece, com alfinete no mapa da viagem e no mapa do mundo.' },
      { title: 'As relíquias', intro: 'Amuletos únicos: não se compram nem se vendem, e cada um muda uma regra da luta.',
        entries: ORDER().map(c => { const JD = D.journeys[c], it = D.item(JD.relic); return { icon: JD.icon, name: `${JD.name} (${D.cities[c].name})`, tags: [['charm', it ? it.name : JD.relic]], text: it ? it.blurb : '' }; }) },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
