/* Covis trancados — a missão que abre cada covil da estrada. Puro (roda no Node).
 * Pedido do jogador: "precisar fazer missões secundárias novas pra desbloquear estruturas fora da cidade inicial; elas devem
 * fazer sentido e não serem repetitivas". Antes os cinco covis estavam abertos desde o primeiro passo na estrada.
 * Agora cada boca tem um motivo para estar fechada, e uma missão para abrir:
 *   Gruta dos Contrabandistas (costa) — grade de ferro; a senha da maré só se consegue DE NOITE, com o vigia da enseada,
 *     pagando ou lutando (hora do relógio do mundo + escolha com peso).
 *   Cripta do Rei Sem Nome (Terra do Meio) — porta de pedra que pede o nome do rei; três pedras-marco em três lugares (estrada da
 *     costa, pé da placa do meio, Floresta Ancestral) guardam uma sílaba cada e uma pista da ordem (explorar + montar o nome).
 *   Ruína das Raízes (bosque) — as raízes fecharam a porta; três armadilhas dos caçadores na estrada do bosque, cada uma um
 *     minijogo de mão firme, que machuca quando dispara (destreza com custo).
 *   Mina Esquecida (serra) — o selo do Conselho foi quebrado; vencer o chefe do acampamento dos desertores e LEVAR o pedaço do
 *     selo até Kharzum sem perder uma luta: perder devolve a prova ao acampamento (carga com risco).
 *   Covil dos Ossos (ermo) — portão de ossos que só abre com o osso-sinete; pegá-lo do dorminhoco do Círculo de Pedras sem que a
 *     sentinela veja você se mexer (furtividade: ande só quando ela olhar para o outro lado).
 * Nenhum desses verbos existe em outro lugar do jogo: as jornadas (src/game/journey.js) são pista + vigia + emboscada + chefe, o
 * torneio é a sequência de lutas, os pedidos de estrada são buscar/colher/entregar/escoltar/caçar/aliado.
 * Quem dá cada missão: alguém na taverna da cidade daquela terra (a Cripta, o escriba do Porto: o reino do rei ia até a costa).
 * Cada uma pede um nível mínimo, uma por "ato" do jogo (3, 8, 15, 25, 35), para o mundo abrir aos poucos. Cada etapa paga uma
 * fração de um nível e ouro; abrir o covil paga mais e dá renome. A jornada de cada cidade termina no covil dela, então só é
 * oferecida com o covil aberto.
 * Estado no save: state.world.unlock = { [covil]: { s: etapa, got: [...], carry, cd } } (s = número de etapas: aberto).
 * Saves de antes (v2): covil já visitado, ou com a jornada da cidade aceita, chega aberto (Game.migrateUnlocks). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  // FOE: quem luta. O vigia da enseada e o chefe do acampamento são lutas de desafio (justas, como o vigia da jornada); quem vem
  // correndo (a emboscada da prova e a sentinela que viu você) golpeia primeiro, então é um pouco mais fraco (a conta do salteador).
  // SNAP: quanto da vida uma armadilha arranca quando dispara. WRONG: quanto custa errar o nome do rei. MEIO: onde fica a pedra da
  // Terra do Meio (antes da placa, em qualquer estrada). SNEAK: a sentinela (alcance de dia e de noite, tempo para ela ter certeza).
  const U = Game.UNLOCK = {
    FOE: { cove: { hp: 1.0, dm: 1.0, xp: 0.9, gold: 0.9 }, camp: { hp: 1.08, dm: 1.02, xp: 1.0, gold: 1.0 }, ambush: { hp: 0.85, dm: 0.9, xp: 0.8, gold: 0.8 }, sentinel: { hp: 0.85, dm: 0.9, xp: 0.7, gold: 0.7 } },
    // LVL: a faixa de nível de quem luta na missão: do nível mínimo dela até LVL acima. Sem teto, o chefe dos desertores (um acima
    // do herói) acompanhava o herói para sempre e quem perdia não tinha como "voltar mais forte" (medido: o bot descuidado de
    // Muralha perdia para ele dezenas de vezes seguidas). Com o teto, subir de nível resolve, como em qualquer missão de RPG.
    LVL: 5,
    SNAP: 0.08, WRONG: 0.10, MEIO: 1100, FOREST_X: 3400,
    SNEAK: { range: 1100, rangeNight: 700, fill: 1.5, run: 2.6, drain: 0.7, look: [2.2, 3.4], away: [2.4, 3.8], warn: 0.75 },
  };

  // ---------- as cinco missões ----------
  // at: distância do portão da cidade dona da terra (as paradas ficam entre o covil, a 12.000, e o marco de 20.000: longe das
  // paradas das jornadas, a 3.600/6.400/8.800). steps[k]: name, goal (o rastreador), kind, xp (fração de um nível), gold (duelos).
  D.unlocks = {
    costa: { id: 'costa', name: 'A Senha da Maré', icon: 'drop', city: 'porto', minLevel: 3,
      giver: { name: 'Irene, a faroleira', sex: 'f', origin: 'humano', icon: 'sun' },
      pitch: 'Os contrabandistas fecharam a gruta com uma grade de ferro e um cadeado do tamanho de uma âncora. Só levantam a grade para quem diz a senha da maré, e a senha muda toda lua. Depois que escurece, um vigia deles acende um lampião na enseada da estrada da costa para chamar os barcos. Quem chegar lá de noite pode comprar a senha. Ou arrancar.',
      sealed: 'Uma grade de ferro fecha a gruta, presa por um cadeado do tamanho de uma âncora. Do outro lado, só o barulho da água. Na taverna do Porto, a faroleira sabe quem tem a senha.',
      steps: [
        { kind: 'cove', name: 'O lampião da enseada', goal: 'De noite (das 20h às 6h), ache o vigia da maré na enseada da estrada da costa.', at: 15400, xp: 0.35, gold: 0,
          day: 'Pegadas na areia molhada, um poste de madeira e um lampião apagado pendurado nele. De dia não tem ninguém: o vigia só acende o lampião depois que escurece.',
          foe: { title: 'Vigia da Maré', line: 'Senha? Senha custa. Em ouro ou em dente.', after: 'Cuspindo areia, o vigia entrega: "Maré de sal, maré de breu." É a senha da grade.|Cuspindo areia, a vigia entrega: "Maré de sal, maré de breu." É a senha da grade.' },
          toll: 2, paid: 'O vigia morde a moeda, conta duas vezes e cochicha: "Maré de sal, maré de breu." Depois apaga o lampião e some na escuridão.|A vigia morde a moeda, conta duas vezes e cochicha: "Maré de sal, maré de breu." Depois apaga o lampião e some na escuridão.' },
        { kind: 'door', verb: 'Dizer a senha', name: 'A grade da gruta', goal: 'Diga a senha na grade da Gruta dos Contrabandistas.', xp: 0.5, gold: 1.5,
          text: '"Maré de sal, maré de breu." Lá dentro, alguém resmunga. A corrente geme, a grade sobe até o teto e fica presa lá em cima.' },
      ],
      end: 'Naquela noite, Irene sobe ao farol e acende o fogo sem olhar para a enseada. A gruta agora é caminho de quem tiver coragem.' },
    campos: { id: 'campos', name: 'O Nome do Rei', icon: 'skull', city: 'porto', minLevel: 8,
      giver: { name: 'Fílon, o escriba', sex: 'm', origin: 'humano', icon: 'book' },
      pitch: 'A cripta no meio do mundo tem uma porta de pedra sem fechadura. No lintel está escrito: "Diga meu nome e a pedra cede." Ninguém lembra o nome do rei. Mas o reino dele era grande, e três pedras-marco do tempo dele continuam de pé: uma na estrada da costa, uma ao pé da placa do meio e uma no coração da Floresta Ancestral. Cada uma guarda um pedaço do nome. Leia as três e me diga.',
      sealed: 'Uma porta de pedra lisa, sem fechadura nem argola. No lintel, letras gastas: "Diga meu nome e a pedra cede." Fílon, o escriba da taverna do Porto, procura esse nome há anos.',
      steps: [
        { kind: 'stones', name: 'As três pedras-marco', goal: 'Leia as três pedras-marco do rei: na estrada da costa, ao pé da placa do meio e no coração da Floresta Ancestral.', xp: 0.15, gold: 0.5,
          stones: {
            costa: { where: 'Estrada da costa (a que sai do Porto)', at: 18200, syl: 'MON', text: 'Uma pedra-marco coberta de líquen, de frente para o mar. A inscrição quase sumiu: "O mar guardou o fim do meu nome." Embaixo, funda na pedra, uma sílaba: MON.' },
            meio: { where: 'Ao pé da placa do meio', syl: 'AR', text: 'A placa do meio foi fincada numa pedra mais velha que ela. Raspando o musgo aparece: "No meio do mundo eu comecei." E uma sílaba, grande: AR.' },
            floresta: { where: 'No coração da Floresta Ancestral', syl: 'TA', text: 'Entre raízes enormes, uma pedra-marco engolida pela mata. Quase ilegível: "A floresta guarda o meu meio." E, no centro, a sílaba TA.' },
          } },
        { kind: 'door', verb: 'Dizer o nome', name: 'A porta sem fechadura', goal: 'Diga o nome do rei, sílaba por sílaba, na porta da Cripta do Rei Sem Nome.', xp: 0.5, gold: 1.5, answer: ['AR', 'TA', 'MON'],
          text: '"Artamon." A pedra range, cede um palmo e desliza para dentro do morro. Lá do fundo vem um ar frio e velho. O rei tem nome outra vez.' },
      ],
      end: 'Fílon escreve o nome no alto da primeira página do livro: Artamon. "Agora a cripta tem dono outra vez. E você tem a chave."' },
    bosque: { id: 'bosque', name: 'As Armadilhas da Trilha', icon: 'leaf', city: 'sylvaneth', minLevel: 15,
      giver: { name: 'Naeris, a druida', sex: 'f', origin: 'elfo', icon: 'leaf' },
      pitch: 'Quando os caçadores clandestinos tomaram a ruína, as raízes fecharam a porta dela para protegê-la. As guardiãs não pedem às raízes que abram enquanto as armadilhas deles matarem os bichos da estrada do bosque. São três, escondidas na beira da trilha. Desarme as três sem perder a mão, e eu canto para as raízes.',
      sealed: 'Raízes grossas como braços cruzam o arco da ruína de um lado a outro, apertadas como um nó. Ninguém passa. Em Sylvaneth, a druida da taverna sabe pedir às raízes.',
      steps: [
        { kind: 'traps', name: 'Três armadilhas', goal: 'Desarme as três armadilhas escondidas na estrada do bosque (a que sai de Sylvaneth).', xp: 0.15, gold: 0.5,
          traps: [
            { at: 14600, name: 'Mandíbula de ferro', band: 0.24, speed: 0.9, text: 'Uma mandíbula de ferro escondida nas folhas, com a mola armada. Tem que travar a mola no instante certo.' },
            { at: 16400, name: 'Laço de arame', band: 0.17, speed: 1.15, animal: true, text: 'Um laço de arame preso num galho vergado. Um filhote de cervo branco está com a pata presa nele e olha para você sem se mexer.' },
            { at: 18200, name: 'Cova de estacas', band: 0.11, speed: 1.4, text: 'Uma cova coberta de galhos, com estacas no fundo e uma linha de disparo esticada rente ao chão. É a pior das três.' },
          ] },
        { kind: 'door', verb: 'Chamar Naeris', name: 'O canto das raízes', goal: 'Volte à Ruína das Raízes: Naeris espera para cantar.', xp: 0.5, gold: 1.5,
          text: 'Naeris encosta a testa na raiz mais grossa e canta baixo, numa língua mais velha que Sylvaneth. Uma a uma, as raízes se soltam do arco e voltam para a terra.' },
      ],
      end: 'Naeris solta o filhote de cervo na mata e volta para a taverna sem dizer nada. Na mesa, ela deixou uma folha seca com o seu nome escrito.' },
    serra: { id: 'serra', name: 'O Selo de Kharzum', icon: 'anvil', city: 'kharzum', minLevel: 25,
      giver: { name: 'Thora, escrivã do Conselho', sex: 'f', origin: 'anao', icon: 'scroll' },
      pitch: 'Depois do desabamento, o Conselho selou a Mina Esquecida com um selo de runas. Alguém quebrou o selo, e o Conselho não reabre nada sem prova de quem foi. Os desertores acampam na estrada da serra, e o pedaço do selo que eles arrancaram está no cinto do chefe deles. Traga o pedaço até aqui. E não perca no caminho: eles vão querer de volta.',
      sealed: 'Tábuas pregadas em cruz tapam o portal, e no meio delas pende um selo de runas partido ao meio. As runas estão apagadas. Em Kharzum, a escrivã do Conselho quer saber quem quebrou o selo.',
      steps: [
        { kind: 'camp', name: 'O acampamento dos desertores', goal: 'Vença o chefe do acampamento dos desertores, na estrada da serra, e pegue o pedaço do selo.', at: 17000, xp: 0.3, gold: 1,
          foe: { title: 'Chefe dos Desertores|Chefe das Desertoras', line: 'O selo? Está no meu cinto. Venha buscar.', after: 'O pedaço do selo rola do cinto para o pó. As runas piscam quando você encosta nele.' } },
        { kind: 'carry', name: 'A prova no bolso', goal: 'Leve o pedaço do selo até a taverna de Kharzum. Perder uma luta fora da arena devolve o selo aos desertores.', xp: 0.3, gold: 1,
          ambush: { at: 14400, title: 'Desertor de Kharzum|Desertora de Kharzum', line: 'O selo volta para o acampamento. Com você ou sem você.', after: 'Ninguém mais vem atrás do selo. Kharzum fica logo ali.' },
          lost: 'Os desertores arrancam o pedaço do selo da sua bolsa e levam de volta ao acampamento.',
          deliver: 'Thora vira o pedaço do selo contra a luz da lareira e lê as runas raspadas. "É do nosso selo. E é sangue de desertor nas bordas." Ela entrega uma chave de runas, ainda morna da forja.' },
        { kind: 'door', verb: 'Usar a chave de runas', name: 'O selo refeito', goal: 'Leve a chave de runas do Conselho até a Mina Esquecida.', xp: 0.45, gold: 1.5,
          text: 'A chave de runas encaixa no selo partido. As runas acendem uma a uma, as duas metades se juntam e as tábuas da entrada caem sozinhas.' },
      ],
      end: 'O Conselho grava o seu nome na pedra das dívidas pagas. Na taverna, os anões batem a caneca na mesa quando você entra.' },
    ermo: { id: 'ermo', name: 'O Osso-Sinete', icon: 'flame', city: 'gorkhal', minLevel: 35,
      giver: { name: 'Morka, guardiã dos ossos', sex: 'f', origin: 'orc', icon: 'skull' },
      pitch: 'Os sem-clã ergueram um portão de ossos no covil e só abrem para quem mostra o osso-sinete deles. Um deles dorme no Círculo de Pedras, na estrada do ermo, com o osso no cinto. Uma sentinela vigia lá de cima da pedra. Pegue o osso sem ser visto: ande só quando ela olhar para o outro lado. Se ela vir você se mexer, o acampamento acorda e o dorminhoco some até amanhã.',
      sealed: 'Um portão de fêmures e costelas amarrados com couro fecha o covil. Do outro lado, alguém ronca. Em Gorkhal, a guardiã dos ossos sabe o que abre esse portão.',
      steps: [
        { kind: 'sneak', name: 'O Círculo de Pedras', goal: 'No Círculo de Pedras (estrada do ermo), pegue o osso-sinete do dorminhoco sem que a sentinela veja você se mexer.', at: 16400, xp: 0.45, gold: 1.5,
          sleeper: 'Gash Ronco-Grosso',
          foe: { title: 'Sentinela Sem-Clã', line: 'Lá! Tem alguém mexendo nas coisas do Gash!', after: 'A sentinela cai, mas o barulho já acordou o círculo. O dorminhoco sumiu com o osso. Amanhã ele volta a dormir ali.' },
          took: 'Devagar, você puxa o osso-sinete do cinto do dorminhoco. Ele resmunga, coça a barriga e continua roncando.' },
        { kind: 'door', verb: 'Mostrar o osso-sinete', name: 'O portão de ossos', goal: 'Mostre o osso-sinete no portão do Covil dos Ossos.', xp: 0.5, gold: 1.5,
          text: 'Você ergue o osso-sinete. Do outro lado, alguém resmunga, tira a tranca de fêmur e o portão de ossos se abre rangendo.' },
      ],
      end: 'Morka passa o dedo no osso-sinete, ri baixo e o pendura de volta no seu cinto. "Agora você é um problema para eles, não para nós."' },
  };
  D.unlockOrder = ['costa', 'campos', 'bosque', 'serra', 'ermo'];
  const N = id => D.unlocks[id].steps.length;

  // ---------- estado ----------
  const store = state => (state.world.unlock = state.world.unlock || {});
  /** A missão do covil: null (não aceita) ou { s, got, carry, cd }. Só olhar. */
  Game.unlockOf = (state, id) => (state.world.unlock && state.world.unlock[id]) || null;
  /** O covil está aberto? (covil sem missão, como nenhum hoje, fica aberto) */
  Game.caveUnlocked = function (state, id) {
    if (!D.unlocks[id]) return true;
    const u = Game.unlockOf(state, id); return !!u && u.s >= N(id);
  };
  /** A etapa da vez (o objeto de D.unlocks[id].steps) ou null (não aceita ou já aberto). */
  Game.unlockStep = function (state, id) { const u = Game.unlockOf(state, id), Q = D.unlocks[id]; return u && Q && u.s < N(id) ? Q.steps[u.s] : null; };
  /** Dá para aceitar aqui e agora? { ok, why } */
  Game.unlockCheck = function (state, id) {
    const Q = D.unlocks[id]; if (!Q) return { ok: false, why: 'Não há missão aqui.' };
    if (Game.unlockOf(state, id)) return { ok: false, why: Game.caveUnlocked(state, id) ? 'Já está aberto.' : 'Já aceita.' };
    if (state.world.city !== Q.city) return { ok: false, why: `Quem pede está na taverna de ${D.cities[Q.city].name}.` };
    if (state.hero.level < Q.minLevel) return { ok: false, why: `${Q.giver.name.split(',')[0]} só conta isso para quem tem nível ${Q.minLevel}. Você é ${state.hero.level}.` };
    return { ok: true };
  };
  Game.unlockAccept = function (state, id) {
    if (!Game.unlockCheck(state, id).ok) return false;
    store(state)[id] = { s: 0, got: [], carry: 0, cd: 0 }; return true;
  };
  /** As missões que se pegam na taverna da cidade onde o herói está. */
  Game.unlockHere = state => D.unlockOrder.filter(id => D.unlocks[id].city === state.world.city);

  // ---------- pagar uma etapa (uma vez) ----------
  function pay(state, id, k, extra) {
    const Q = D.unlocks[id], S = Q.steps[k], h = state.hero;
    const gold = S.gold ? Math.max(5, Math.round(Game.duelGoldAt(h.level) * S.gold / 5) * 5) : 0, xp = Game.sideXp(h, S.xp);
    const opened = k === N(id) - 1;
    return Object.assign(Game.encPay(state, { gold, xp, renown: opened ? 2 : 0 }), { unlock: id, step: k, name: S.name, opened }, extra || {});
  }
  // passa para a etapa seguinte e paga a que fechou
  function advance(state, id, k, extra) {
    const u = Game.unlockOf(state, id); if (!u || u.s !== k) return null;
    u.s = k + 1; u.got = []; u.carry = 0;
    const p = pay(state, id, k, extra), Q = D.unlocks[id];
    p.next = u.s < N(id) ? Q.steps[u.s].goal : null;
    if (p.opened) p.story = Q.end;
    return p;
  }
  /** O ouro que o vigia da enseada pede pela senha. */
  Game.unlockToll = state => Math.max(5, Math.round(Game.duelGoldAt(state.hero.level) * D.unlocks.costa.steps[0].toll / 5) * 5);
  /** Noite no relógio do mundo (a mesma conta da estrada: 20h às 6h). */
  Game.isNightAt = t => t >= 20 || t < 6;

  // ---------- onde ficam as paradas ----------
  const LEN = () => Game.ROAD.LEN;
  /** x de um lugar a `at` passos do portão de `city`, na estrada from→to (null se a estrada não passa por ali). */
  const atCity = (from, to, city, at) => (city === from ? at : city === to ? LEN() - at : null);
  /** Todos os lugares de uma missão na estrada from→to: [{ id, step, kind, sub, x }]. all=false: só os da etapa da vez que ainda
   *  faltam; all=true: os de todas as etapas que faltam (para os encontros deixarem livres). */
  function places(state, id, from, to, all) {
    const Q = D.unlocks[id], u = Game.unlockOf(state, id), out = []; if (!Q || !u || u.s >= N(id)) return out;
    const city = Q.city;
    for (let k = u.s; k < N(id); k++) {
      if (!all && k !== u.s) break;
      const S = Q.steps[k], cur = k === u.s;
      if (S.kind === 'cove' || S.kind === 'camp' || S.kind === 'sneak') { const x = atCity(from, to, city, S.at); if (x != null) out.push({ id, step: k, kind: S.kind, x }); }
      else if (S.kind === 'carry') { if (all || u.carry) { const x = atCity(from, to, city, S.ambush.at); if (x != null) out.push({ id, step: k, kind: 'ambush', x }); } }
      else if (S.kind === 'traps') S.traps.forEach((T, i) => { if (cur && u.got.includes(i)) return; const x = atCity(from, to, city, T.at); if (x != null) out.push({ id, step: k, kind: 'trap', sub: i, x }); });
      else if (S.kind === 'stones') for (const sid of ['costa', 'meio']) {
        if (cur && u.got.includes(sid)) continue;
        const x = sid === 'meio' ? Game.ROAD.CROSS - U.MEIO : atCity(from, to, city, S.stones[sid].at); if (x != null) out.push({ id, step: k, kind: 'stone', sub: sid, x });
      }
    }
    return out;
  }
  /** As paradas que existem agora nesta viagem (a etapa da vez de cada missão aceita). A emboscada da prova só existe uma vez
   *  por viagem: vencida ou perdida, não volta até a próxima (trip.ua). */
  Game.unlockStops = function (state, from, to) {
    const trip = state.world.road, out = [];
    for (const id of D.unlockOrder) for (const p of places(state, id, from, to, false)) { if (p.kind === 'ambush' && trip && trip.ua) continue; out.push(p); }
    return out;
  };
  /** Os x que os encontros devem deixar livres nesta viagem (o plano da viagem não muda no meio, então reserva todas as etapas). */
  Game.unlockReserved = function (state, from, to) {
    const out = []; for (const id of D.unlockOrder) for (const p of places(state, id, from, to, true)) out.push(p.x); return out;
  };
  /** A pedra da floresta (a terceira pedra do rei), se for a vez dela: { x } no chão da Floresta Ancestral. */
  Game.unlockForestStone = function (state) {
    const u = Game.unlockOf(state, 'campos'); if (!u || u.s !== 0 || u.got.includes('floresta')) return null;
    return { x: U.FOREST_X };
  };

  // ---------- quem luta ----------
  /** O rival de cada papel: cove (o vigia da enseada), camp (o chefe dos desertores), ambush (quem vem buscar o selo), sentinel
   *  (a sentinela que viu você). Mesma semente → mesma pessoa (perder e voltar encontra o mesmo rival). */
  Game.unlockFoe = function (state, id, role) {
    const Q = D.unlocks[id], P = U.FOE[role]; if (!Q || !P) return null;
    const S = role === 'cove' ? Q.steps[0] : role === 'camp' ? Q.steps[0] : role === 'ambush' ? Q.steps[1] : Q.steps[0];
    const C = role === 'ambush' ? S.ambush : S.foe, biome = D.cityBiome[Q.city];
    const r = AoB.makeRng((AoB.hashStr(`${state.seed}|chave|${id}|${role}`) >>> 0) || 1), K = Game.outlawKit(r, biome), G = t => D.forSex(t, K.sex), ele = G('Ele|Ela');
    const hero = state.hero, up = role === 'camp' ? 1 : 0, level = clamp(clamp(hero.level + up, Q.minLevel, Q.minLevel + U.LVL + up), 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
    const nick = G(r.pick(role === 'camp' ? ['Mão-de-Ferro', 'Barba-Rachada', 'o Surdo|a Surda', 'Picareta-Torta'] : ['Faca-Cega', 'Dedo-Torto', 'o Manco|a Manca', 'Olho-de-Vidro', 'Sem-Dente', 'Pé-de-Lama', 'Mão-Leve', 'Cara-Cortada']));
    const charged = role === 'ambush' || role === 'sentinel';
    if (role === 'camp') K.look.scale = Math.max(K.look.scale, 1.04);
    const intro = role === 'ambush' ? `${ele} vem correndo pela estrada atrás de você e golpeia antes de você virar.` : role === 'sentinel' ? `${ele} pula da pedra gritando e cai em cima de você.`
      : role === 'cove' ? `${ele} pendura o lampião no poste e puxa a faca devagar.` : `${ele} se levanta da fogueira, limpa a boca na manga e pega a arma.`;
    return { id: `chave_${id}_${role}`, quick: true, unlock: { id, role }, place: biome === 'bosque' ? 'forest' : 'road', biome, league: tier, level, name: `${K.name} ${nick}`, title: G(C.title), origin: K.origin,
      weapon: `w_${K.cls}_${tier}`, body: `b_${role === 'camp' ? 'medium' : 'light'}_${tier}`, offhand: null, head: role === 'camp' && tier > 0 ? `h_${tier - 1}` : null,
      profile: K.profile, skills: K.skills, ai: K.ai, hpMul: +(P.hp * (1 + 0.08 * ramp)).toFixed(2), dmgMul: +(P.dm * (1 + 0.05 * ramp)).toFixed(2),
      look: K.look, quickGold: P.gold, quickXp: P.xp, line: C.line, intro, defeat: G(C.after), charged: charged || undefined };
  };

  // ---------- as ações de cada etapa ----------
  /** Gruta, etapa 1: pagar a senha ao vigia (só de noite). → pagamento ou null. */
  Game.unlockPayToll = function (state) {
    const S = Game.unlockStep(state, 'costa'); if (!S || S.kind !== 'cove' || !Game.isNightAt(state.world.time)) return null;
    const cost = Game.unlockToll(state); if (state.hero.gold < cost) return null;
    state.hero.gold -= cost; return advance(state, 'costa', 0, { toll: cost, story: D.forSex(S.paid, Game.unlockFoe(state, 'costa', 'cove').look.sex) });
  };
  /** Cripta, etapa 1: ler uma pedra (costa | meio | floresta). Paga uma parte por pedra; a terceira fecha a etapa. */
  Game.unlockStone = function (state, sid) {
    const S = Game.unlockStep(state, 'campos'), u = Game.unlockOf(state, 'campos'); if (!S || S.kind !== 'stones' || !S.stones[sid] || u.got.includes(sid)) return null;
    u.got.push(sid); const st = S.stones[sid], got = u.got.slice();
    if (got.length < 3) return Object.assign(pay(state, 'campos', 0), { stone: sid, syl: st.syl, story: st.text, found: got, next: S.goal });
    // a terceira pedra: a etapa fecha (paga a última parte e passa para a porta)
    return advance(state, 'campos', 0, { stone: sid, syl: st.syl, story: st.text, found: got });
  };
  /** As sílabas e as frases das pedras já lidas (o caderno da missão), na ordem em que foram achadas. */
  Game.unlockSyllables = function (state) {
    const u = Game.unlockOf(state, 'campos'), S = D.unlocks.campos.steps[0]; if (!u) return [];
    const ids = u.s >= 1 ? ['costa', 'meio', 'floresta'] : u.got;
    return ids.map(sid => ({ id: sid, syl: S.stones[sid].syl, text: S.stones[sid].text, where: S.stones[sid].where }));
  };
  /** Ruína, etapa 1: tentar uma armadilha. ok = parou o ponteiro na faixa. Errou: a armadilha dispara (perde SNAP da vida, nunca
   *  abaixo de 1) e continua armada. → { pay } ou { snap } ou null. */
  Game.unlockTrap = function (state, i, ok) {
    const S = Game.unlockStep(state, 'bosque'), u = Game.unlockOf(state, 'bosque'); if (!S || S.kind !== 'traps' || !S.traps[i] || u.got.includes(i)) return null;
    if (!ok) { const h = state.hero, f0 = Game.hpf(h), mx = Game.heroHpMax(h), f1 = Math.max(1 / mx, f0 - U.SNAP); h.hpf = +f1.toFixed(4); return { snap: Math.round((f0 - f1) * mx), hpf: h.hpf }; }
    u.got.push(i); const T = S.traps[i];
    if (u.got.length < S.traps.length) return { pay: Object.assign(pay(state, 'bosque', 0), { trap: i, name: T.name, left: S.traps.length - u.got.length, next: S.goal }) };
    return { pay: Object.assign(advance(state, 'bosque', 0), { trap: i, name: T.name, left: 0 }) };
  };
  /** Mina, etapa 2: entregar o pedaço do selo na taverna de Kharzum. */
  Game.unlockDeliver = function (state) {
    const S = Game.unlockStep(state, 'serra'), u = Game.unlockOf(state, 'serra');
    if (!S || S.kind !== 'carry' || !u.carry || state.world.city !== D.unlocks.serra.city || state.world.road) return null;
    return advance(state, 'serra', 1, { story: S.deliver });
  };
  /** Covil dos Ossos: a sentinela viu você. O dorminhoco foge até amanhã (cd = o dia de hoje). */
  Game.unlockSpotted = function (state) {
    const S = Game.unlockStep(state, 'ermo'), u = Game.unlockOf(state, 'ermo'); if (!S || S.kind !== 'sneak') return false;
    u.cd = state.world.day; return true;
  };
  /** O dorminhoco está no círculo? (não, no resto do dia em que a sentinela viu você) */
  Game.unlockSleeperHere = function (state) { const u = Game.unlockOf(state, 'ermo'), S = Game.unlockStep(state, 'ermo'); return !!S && S.kind === 'sneak' && u.cd !== state.world.day; };
  /** Covil dos Ossos, etapa 1: pegou o osso sem ser visto. */
  Game.unlockSneak = function (state) {
    const S = Game.unlockStep(state, 'ermo'); if (!S || S.kind !== 'sneak' || !Game.unlockSleeperHere(state)) return null;
    return advance(state, 'ermo', 0, { story: S.took });
  };
  /** Na boca do covil. Sem missão ou fora da vez: { locked, why }. Na etapa da porta: abre (paga) ou, na cripta, confere o nome
   *  (answer = as três sílabas na ordem). Errou o nome: { wrong, hp } (o sopro frio custa WRONG da vida, nunca abaixo de 1). */
  Game.unlockDoor = function (state, id, answer) {
    const Q = D.unlocks[id]; if (!Q || Game.caveUnlocked(state, id)) return { open: true, already: true };
    const S = Game.unlockStep(state, id);
    if (!S || S.kind !== 'door') return { locked: true, why: Q.sealed, goal: S ? S.goal : null };
    if (S.answer) {
      const ok = Array.isArray(answer) && answer.length === S.answer.length && answer.every((s, i) => s === S.answer[i]);
      if (!ok) { const h = state.hero, f0 = Game.hpf(h), mx = Game.heroHpMax(h), f1 = Math.max(1 / mx, f0 - U.WRONG); h.hpf = +f1.toFixed(4); return { wrong: true, hp: Math.round((f0 - f1) * mx) }; }
    }
    return Object.assign(advance(state, id, N(id) - 1, { story: S.text }), { open: true, end: Q.end });
  };

  // ---------- lutas ----------
  /** Venceu uma luta de missão: o vigia da enseada (Gruta), o chefe do acampamento (Mina), a emboscada da prova (Mina; só some
   *  nesta viagem) ou a sentinela (Covil dos Ossos; o dorminhoco já fugiu, então não paga a etapa). */
  Game.unlockWin = function (state, foeDef) {
    const x = foeDef && foeDef.unlock; if (!x || !D.unlocks[x.id]) return null;
    const u = Game.unlockOf(state, x.id); if (!u) return null;
    if (x.role === 'cove' && u.s === 0) return advance(state, 'costa', 0, { story: foeDef.defeat });
    if (x.role === 'camp' && u.s === 0) { const p = advance(state, 'serra', 0, { story: foeDef.defeat }); if (p) u.carry = 1; return p; }
    if (x.role === 'ambush') { if (state.world.road) state.world.road.ua = 1; if (u.s !== 1 || !u.carry) return null; return { unlock: x.id, step: 1, name: D.unlocks.serra.steps[1].name, gold: 0, xp: 0, levels: [], items: [], story: foeDef.defeat, next: D.unlocks.serra.steps[1].goal, keep: true }; }
    if (x.role === 'sentinel') return { unlock: x.id, step: 0, name: D.unlocks.ermo.steps[0].name, gold: 0, xp: 0, levels: [], items: [], story: foeDef.defeat, next: 'Volte amanhã: o dorminhoco volta a dormir no círculo.', fled: true };
    return null;
  };
  /** Perdeu uma luta. Com o selo no bolso (Mina, etapa 2), qualquer derrota fora da arena devolve o selo ao acampamento: a missão
   *  volta para a etapa 1. A emboscada perdida também não volta nesta viagem. → { lost } ou null. */
  Game.unlockLose = function (state, foeDef) {
    const x = foeDef && foeDef.unlock, u = Game.unlockOf(state, 'serra');
    if (x && x.role === 'ambush' && state.world.road) state.world.road.ua = 1;
    // na areia (escada, duelo rápido, torneio, prova de Gorkhal) a prova fica guardada no quarto: quem toma é desertor na rua
    const arena = !!foeDef && (Game.isArenaXp(foeDef) || !!foeDef.tour || !!foeDef.trial);
    if (!u || u.s !== 1 || !u.carry || arena) return null;
    u.s = 0; u.carry = 0; return { unlock: 'serra', lost: true, story: D.unlocks.serra.steps[1].lost, next: D.unlocks.serra.steps[0].goal };
  };

  // ---------- rastreador ----------
  /** O que fazer agora em cada missão aceita e não terminada: [{ id, name, icon, step, of, goal, here }]. here: a viagem passa por ali. */
  Game.unlockGoals = function (state) {
    const out = [], trip = state.world.road;
    for (const id of D.unlockOrder) {
      const Q = D.unlocks[id], u = Game.unlockOf(state, id); if (!u || u.s >= N(id)) continue; const S = Q.steps[u.s];
      let goal = S.goal;
      if (S.kind === 'stones') goal = `${S.goal} (${u.got.length}/3)`;
      else if (S.kind === 'traps') goal = `${S.goal} (${u.got.length}/${S.traps.length})`;
      else if (S.kind === 'carry' && u.carry) goal = 'Leve o pedaço do selo até a taverna de Kharzum. Perder uma luta fora da arena devolve o selo.';
      else if (S.kind === 'sneak' && !Game.unlockSleeperHere(state)) goal = 'A sentinela viu você: o dorminhoco volta a dormir no Círculo de Pedras amanhã.';
      const cityRoad = !!trip && (trip.from === Q.city || trip.to === Q.city);
      const here = S.kind === 'door' ? !!trip && Game.caveSpots(trip.from, trip.to).some(c => c.id === id)
        : S.kind === 'stones' ? !!trip && (cityRoad || !u.got.includes('meio')) : cityRoad;
      out.push({ id, name: Q.name, icon: Q.icon, step: u.s, of: N(id), goal, here });
    }
    return out;
  };

  // ---------- save ----------
  Game.sanitizeUnlocks = function (src) {
    if (!src || typeof src !== 'object') return undefined;
    const out = {}, n = (v, lo, hi) => clamp(Math.round(+v || 0), lo, hi);
    for (const id in src) {
      const Q = D.unlocks[id], u = src[id]; if (!Q || !u || typeof u !== 'object') continue;
      const s = n(u.s, 0, N(id)), S = Q.steps[s], o = { s, got: [], carry: 0, cd: n(u.cd, 0, 1e6) };
      if (S && Array.isArray(u.got)) {
        if (S.kind === 'stones') o.got = u.got.filter((k, i, a) => typeof k === 'string' && S.stones[k] && a.indexOf(k) === i).slice(0, 2);
        else if (S.kind === 'traps') o.got = u.got.map(k => Math.round(+k)).filter((k, i, a) => k >= 0 && k < S.traps.length && a.indexOf(k) === i).slice(0, S.traps.length - 1);
      }
      if (S && S.kind === 'carry' && u.carry) o.carry = 1;
      if (S && S.kind === 'carry' && !o.carry) o.s = s - 1;      // na etapa da prova sem a prova não existe: volta ao acampamento
      out[id] = o;
    }
    return Object.keys(out).length ? out : undefined;
  };
  /** Save v2 → v3: o covil que o herói já usou (visitou nesta ou em outra semana) ou cuja jornada ele aceitou chega aberto. Nada
   *  que ele já tinha some; os covis que ele nunca tocou ficam fechados, com a missão nova para fazer. */
  Game.migrateUnlocks = function (s) {
    if (!s || typeof s !== 'object') return s;
    const w = s.world; if (w && typeof w === 'object') {
      const open = new Set(Object.keys(w.caves || {}).filter(id => D.unlocks[id]));
      for (const c in (w.journeys || {})) { const id = D.cityBiome[c]; if (D.unlocks[id]) open.add(id); }
      if (open.size) { w.unlock = w.unlock || {}; for (const id of open) w.unlock[id] = { s: N(id), got: [], carry: 0, cd: 0 }; }
    }
    s.v = 3; return s;
  };
  if (AoB.Save && AoB.Save.MIGRATIONS) AoB.Save.MIGRATIONS[2] = Game.migrateUnlocks;

})(typeof window !== 'undefined' ? window : globalThis);
