/* Mundo — origens, cidades (como dados), ligas, moradores, contratos e boatos. Tudo puro; a praça é a mesma para as quatro cidades,
 * o que muda é paleta, arquitetura, estoque, ambiente e gente. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;

  D.attrs = ['for', 'agi', 'int', 'def', 'pre', 'sor'];
  D.attrNames = { for: 'Força', agi: 'Agilidade', int: 'Inteligência', def: 'Defesa', pre: 'Precisão', sor: 'Sorte' };
  D.attrHints = {
    for: 'Dano de armas físicas e vida.', agi: 'Esquiva, chance de agir duas vezes e dano de adagas.', int: 'Dano e cura mágicos, mana.',
    def: 'Redução de dano e vida máxima.', pre: 'Acerto, críticos e dano de arcos.', sor: 'Críticos, ouro encontrado e raridade da loja.' };

  D.origins = {
    humano: { id: 'humano', name: 'Humano', city: 'porto', icon: 'crown', bonus: { pre: 1, sor: 1, int: 1, agi: 1 }, suggest: 'danca', weapon: 'w_sword_0', offhand: null, body: 'b_light_0', skill: 'feint',
      passive: { id: 'adaptavel', name: 'Adaptável', desc: 'Ganha +10% de experiência.' }, blurb: 'Filho do porto, aprendeu a lutar para pagar dívidas. Adaptável, sem dons óbvios — e por isso imprevisível.' },
    orc: { id: 'orc', name: 'Orc', city: 'gorkhal', icon: 'axe', bonus: { for: 3, def: 2, int: -1 }, suggest: 'colosso', weapon: 'w_axe_0', offhand: null, body: 'b_medium_0', skill: 'warcry',
      passive: { id: 'sangue_quente', name: 'Sangue Quente', desc: 'Abaixo de 50% de vida, causa +10% de dano.' }, blurb: 'Criado entre as forjas de Gorkhal. A honra de um orc se mede em cicatrizes — e em quem ainda está de pé.' },
    elfo: { id: 'elfo', name: 'Elfo', city: 'sylvaneth', icon: 'bow', bonus: { agi: 2, pre: 2, def: -1, int: 1 }, suggest: 'predador', weapon: 'w_bow_0', offhand: null, body: 'b_light_0', skill: 'volley',
      passive: { id: 'pes_de_folha', name: 'Pés de Folha', desc: 'Recuar anda 1 casa a mais.' }, blurb: 'Deixou o santuário atrás de algo que as árvores não ensinam: como é o barulho de uma arena inteira gritando seu nome.' },
    anao: { id: 'anao', name: 'Anão', city: 'kharzum', icon: 'hammer', bonus: { def: 3, for: 1, sor: 1, agi: -1 }, suggest: 'muralha', weapon: 'w_sword_0', offhand: 's_0', body: 'b_medium_0', skill: 'bash',
      passive: { id: 'pele_de_rocha', name: 'Pele de Rocha', desc: '30% de chance de ignorar atordoamento; sangramento e queimadura causam 10% menos.' }, blurb: 'Kharzum não perde guerras: espera o inimigo cansar. Você aprendeu a esperar — e a bater duro quando o escudo cede.' },
  };
  D.originOrder = ['humano', 'orc', 'elfo', 'anao'];

  // ---------- culturas humanas ----------
  // Espécie e cultura são coisas diferentes: todo humano é da mesma espécie, mas cresceu numa cidade com um jeito próprio de lutar.
  // O jogo antigo tratava Espartano, Ateniense etc. como "raças" com +x% num número (dano encurralado, defesa, esquiva). Aqui cada
  // cultura tem um VERBO que muda o que o jogador faz na luta (regra cu_* em src/game/cultures.js), e os bônus de atributo somam
  // os mesmos 4 pontos do humano do porto, para nenhuma ser a escolha óbvia. O Portuário é o humano de sempre (saves antigos caem nele).
  // names separados por sexo ({ m, f }): o duelista humano ganha um nome da cultura do mesmo sexo do corpo
  D.cultures = {
    porto: { id: 'porto', name: 'Portuário', from: 'Porto Helênico', icon: 'coin', bonus: { pre: 1, sor: 1, int: 1, agi: 1 }, suggest: 'danca', tint: 2, plume: 1, names: null,
      passive: { id: 'adaptavel', name: 'Adaptável', desc: 'Ganha +10% de experiência.' },
      blurb: 'Cresceu entre o cais e o coliseu. Não tem a escola de nenhuma cidade — aprende mais rápido que todas.' },
    esparta: { id: 'esparta', name: 'Espartano', from: 'Esparta', icon: 'shield', bonus: { for: 2, def: 2 }, suggest: 'muralha', tint: 0, plume: 0, names: { m: ['Leônidas', 'Brásidas', 'Lisandro', 'Arquídamo', 'Agis', 'Queilon'], f: ['Gorgo', 'Cinisca', 'Lâmpito', 'Agiátis'] },
      passive: { id: 'agoge', name: 'Agogê', desc: 'Cada turno que você começa sem ter recuado soma +2% de dano (até +12%). Recuar zera.' },
      blurb: 'Desde os sete anos na agogê. Um espartano não pergunta quantos são — pergunta onde estão.' },
    atenas: { id: 'atenas', name: 'Ateniense', from: 'Atenas', icon: 'eye', bonus: { int: 2, pre: 1, sor: 1 }, suggest: 'danca', tint: 1, plume: 5, names: { m: ['Péricles', 'Temístocles', 'Alcibíades', 'Címon'], f: ['Aspásia', 'Hipárquia', 'Telesila', 'Diotima'] },
      passive: { id: 'dialetica', name: 'Dialética', desc: 'Cada habilidade do inimigo que te atinge causa 20% menos nas vezes seguintes (até −60%). Golpes comuns não contam.' },
      blurb: 'Discípulo da ágora: perde a primeira discussão de propósito, para ganhar todas as outras.' },
    creta: { id: 'creta', name: 'Cretense', from: 'Creta', icon: 'bow', bonus: { agi: 2, pre: 2 }, suggest: 'predador', tint: 4, plume: 3, names: { m: ['Minos', 'Idomeneu', 'Radamanto', 'Ícaro'], f: ['Ariadne', 'Fedra', 'Europa', 'Pasífae'] },
      passive: { id: 'salto_touro', name: 'Salto do Touro', desc: 'Esquivar de um golpe pesado (os avisados) ou de uma habilidade: seu próximo golpe é crítico.' },
      blurb: 'Saltou sobre touros no palácio de Cnossos antes de aprender a ler. Um gladiador é só um touro que fala.' },
    tebas: { id: 'tebas', name: 'Tebano', from: 'Tebas', icon: 'guard', bonus: { def: 2, for: 1, pre: 1 }, suggest: 'colosso', tint: 3, plume: 4, names: { m: ['Epaminondas', 'Pelópidas', 'Górgidas', 'Cadmo', 'Tirésias'], f: ['Ismênia', 'Antígona', 'Jocasta'] },
      passive: { id: 'batalhao', name: 'Batalhão Sagrado', desc: 'Cada golpe que você bloqueia com Guardar vira uma barreira de 5% da vida (até 3 vezes por luta).' },
      blurb: 'Do Batalhão Sagrado: trezentos que lutam lado a lado. Na arena não há ninguém do lado — então o escudo lembra por você.' },
  };
  D.cultureOrder = ['porto', 'esparta', 'atenas', 'creta', 'tebas'];
  /** A cultura que vale para quem é humano (quem não é humano não tem); saves antigos e rivais sem cultura são portuários. */
  D.cultureOf = (origin, culture) => (origin === 'humano' ? D.cultures[culture] || D.cultures.porto : null);

  // ---------- as quatro cidades ----------
  D.cities = {
    porto: { id: 'porto', name: 'Porto Helênico', origin: 'humano', arena: 'Coliseu de Porto Helênico', blurb: 'Mármore branco, sal no vento e um coliseu que ocupa metade do porto.', ambience: ['amb_sea', 'amb_crowd'], arch: 'marble', specialty: ['sword', 'dagger'], bookSpecialty: ['feint', 'shadow_step', 'mend'],
      palette: { skyTop: '#27406b', skyMid: '#6d8fbf', skyLow: '#f4c58a', ground: '#cdbb98', ground2: '#b3a07c', wall: '#eadfc6', wall2: '#cbbd9d', roof: '#b4553a', accent: '#2f6fb0', night: '#0f1a33' }, music: 'hub_porto' },
    gorkhal: { id: 'gorkhal', name: 'Fortaleza de Gorkhal', origin: 'orc', arena: 'O Fosso de Gorkhal', blurb: 'Rocha vermelha, fumaça de forja e bandeiras com caveiras de troféu.', ambience: ['amb_fire', 'amb_wind'], arch: 'rock', specialty: ['axe', 'hammer'], bookSpecialty: ['warcry', 'power_strike', 'shoulder_charge'],
      palette: { skyTop: '#3a1d1a', skyMid: '#8c4a30', skyLow: '#e08a3c', ground: '#8a5a3c', ground2: '#6f4730', wall: '#a8614a', wall2: '#7c4636', roof: '#3a2a22', accent: '#d6483f', night: '#1a0c0b' }, music: 'hub_gorkhal' },
    sylvaneth: { id: 'sylvaneth', name: 'Santuário de Sylvaneth', origin: 'elfo', arena: 'A Clareira Anelar', blurb: 'Casas nas raízes, lanternas entre as folhas e um silêncio que ouve você.', ambience: ['amb_birds', 'amb_wind'], arch: 'wood', specialty: ['bow', 'staff'], bookSpecialty: ['volley', 'fireball', 'frost_lance'],
      palette: { skyTop: '#1f3a35', skyMid: '#5f9a7a', skyLow: '#e8d8a0', ground: '#8a8b5a', ground2: '#6f7448', wall: '#c9b98a', wall2: '#a1936a', roof: '#4a7a52', accent: '#6dbb8a', night: '#0b1a16' }, music: 'hub_sylvaneth' },
    kharzum: { id: 'kharzum', name: 'Reino de Kharzum', origin: 'anao', arena: 'A Câmara de Fogo', blurb: 'Salões escavados na montanha, forjas que nunca esfriam e martelos que cantam.', ambience: ['amb_fire', 'amb_crowd'], arch: 'stone', specialty: ['hammer', 'shield'], bookSpecialty: ['bash', 'arcane_shield', 'set_trap'],
      palette: { skyTop: '#1c1c26', skyMid: '#4a4c63', skyLow: '#b88a5a', ground: '#6a6a6e', ground2: '#555559', wall: '#8a8a92', wall2: '#64646d', roof: '#3a3a44', accent: '#e0933a', night: '#0a0a10' }, music: 'hub_kharzum' },
  };
  D.cityOrder = ['porto', 'gorkhal', 'sylvaneth', 'kharzum'];
  // Cidade inicial (pedido do usuário: "os players sempre devem spawnar na cidade inicial quando criarem um personagem,
  // independente da raça"). A origem continua dizendo de onde o herói VEM (bônus, passiva, sotaque das falas); a carreira começa
  // no Porto, no coliseu maior, e as outras cidades se abrem pela estrada. Saves antigos continuam onde estavam.
  D.startCity = 'porto';

  // ---------- categorias de força (o nível do equipamento) ----------
  // Antes eram as 5 ligas da escada; com as ligas por cidade (abaixo) viraram só a régua de força: o nível das peças (0 a 4), o
  // ouro de uma luta, o fundo e a plateia das lutas fora da escada (estrada, floresta, covis, duelos rápidos). Cada uma cobre a
  // faixa de nível em que essas peças são as certas (Game.tierOf): a cidade nova abre o nível de peça seguinte.
  D.leagues = [
    { id: 'bronze', name: 'Bronze', levels: [1, 7], tier: 0, theme: 'sand', crowd: 0.5 },
    { id: 'ferro', name: 'Ferro', levels: [8, 19], tier: 1, theme: 'dusk', crowd: 0.65 },
    { id: 'aco', name: 'Aço', levels: [20, 39], tier: 2, theme: 'torch', crowd: 0.8 },
    { id: 'mithril', name: 'Mithril', levels: [40, 59], tier: 3, theme: 'moon', crowd: 0.92 },
    { id: 'lendaria', name: 'Lendária', levels: [60, 75], tier: 4, theme: 'gold', crowd: 1 },
  ];

  // ---------- ligas por cidade ----------
  // Pedido do usuário: "uma liga por cidade, cada um com um nível mínimo necessário, do nível 1 ao 15 primeira cidade, (precisa
  // upar 5 de forma secundária) do 20 ao 35 com novos Bosses". Cada cidade tem a sua liga, na sua arena, com 3 divisões de 4 lutas
  // (3 rivais + o campeão da divisão); o campeão da última divisão é o chefe da cidade, com fases e entrada própria. Para entrar na
  // liga seguinte é preciso a coroa da anterior E o nível mínimo; entre uma e outra ficam 5 níveis que a arena não dá (o teto da
  // arena é o fim da liga): é a hora da estrada, da floresta, dos covis, do cartaz e do torneio. A ordem vai do mais simples ao mais
  // duro: o Porto ensina, a Clareira cobra precisão e magia, a Câmara de Fogo cobra resistência, o Fosso cobra tudo. A Coroa das
  // Quatro Arenas, no fim, é a volta ao Porto para enfrentar o Imperador que assistiu à sua primeira luta.
  D.leagueCityOrder = ['porto', 'sylvaneth', 'kharzum', 'gorkhal'];
  D.cityLeagues = {
    porto: { id: 'porto', city: 'porto', name: 'Liga do Coliseu', min: 1, cap: 15, crown: 'Coroa do Coliseu', icon: 'coin',
      intro: 'O coliseu que ocupa metade do porto. Aqui todo gladiador aprende a distância, a guarda e a ler o aviso.' },
    sylvaneth: { id: 'sylvaneth', city: 'sylvaneth', name: 'Liga da Clareira', min: 20, cap: 35, crown: 'Coroa da Clareira', icon: 'leaf',
      intro: 'Um anel de árvores antigas no lugar das arquibancadas. Os elfos lutam com paciência, magia e raízes.' },
    kharzum: { id: 'kharzum', city: 'kharzum', name: 'Liga da Câmara de Fogo', min: 40, cap: 55, crown: 'Coroa da Bigorna', icon: 'anvil',
      intro: 'Uma câmara escavada na montanha, aquecida pelas forjas. Aqui ganha quem aguenta mais um golpe.' },
    gorkhal: { id: 'gorkhal', city: 'gorkhal', name: 'Liga do Fosso', min: 60, cap: 75, crown: 'Coroa de Ossos', icon: 'skull',
      intro: 'Um buraco na rocha vermelha cercado de troféus. No Fosso não há regras, só quem sobe de volta.' },
  };
  // divisões, na ordem em que se abrem (o índice é o `div` de cada rival). levels: a faixa da divisão (o fim é o teto da arena
  // enquanto ela é a aberta); tier: a categoria de força das lutas dela (prêmio, plateia, fundo, poções do rival)
  const dv = (id, name, city, levels, o) => Object.assign({ id, name, city, levels, tier: Math.min(4, D.leagues.findIndex(l => levels[1] <= l.levels[1])) }, o || {});
  D.divisions = [
    dv('areia', 'Areia', 'porto', [1, 6], { intro: 'Distância, guarda e o aviso do golpe pesado.' }),
    dv('bronze', 'Bronze', 'porto', [7, 12], { intro: 'Esquivas, escudos que respondem e armadilhas na pista.' }),
    dv('marmore', 'Mármore', 'porto', [13, 15], { intro: 'O coliseu inteiro assiste. A Almirante espera no fim.', boss: true }),
    dv('raiz', 'Raiz', 'sylvaneth', [20, 25], { intro: 'Lanças, raízes e fogo: a mata também luta.' }),
    dv('copa', 'Copa', 'sylvaneth', [26, 30], { intro: 'Paciência, dança e o tempo que volta atrás.' }),
    dv('lua', 'Lua', 'sylvaneth', [31, 35], { intro: 'Sombras, teleportes e a Senhora da Clareira.', boss: true }),
    dv('bigorna', 'Bigorna', 'kharzum', [40, 45], { intro: 'Fogo, correntes e engenhocas no chão.' }),
    dv('forja', 'Forja', 'kharzum', [46, 50], { intro: 'Runas, gelo e luz que apaga as suas proteções.' }),
    dv('coracao', 'Coração da Montanha', 'kharzum', [51, 55], { intro: 'O Rei sob a Montanha guarda a última porta.', boss: true }),
    dv('sangue', 'Sangue', 'gorkhal', [60, 65], { intro: 'Gritos de guerra, pactos de sangue e medo.' }),
    dv('ossos', 'Ossos', 'gorkhal', [66, 70], { intro: 'Caçadores de cabeças e o quebra-escudos.' }),
    dv('fosso', 'Fosso', 'gorkhal', [71, 75], { intro: 'Quem não cai e quem não para. No fundo, o Senhor do Fosso.', boss: true }),
    dv('coroa', 'Coroa das Quatro Arenas', 'porto', [75, 75], { intro: 'As quatro coroas abrem o camarote: o Imperador desce para lutar.', final: true }),
  ];
  for (const c of D.leagueCityOrder) D.cityLeagues[c].divs = D.divisions.map((d, i) => (d.city === c && !d.final ? i : -1)).filter(i => i >= 0);

  // ---------- moradores: papéis fixos na praça + passantes ----------
  const L = (...a) => a;
  D.npcRoles = {
    smith:     { name: 'Ferreiro',          icon: 'anvil',   building: 'forge',  verb: 'Ver armas' },
    armorer:   { name: 'Armeiro',           icon: 'armor',   building: 'armory', verb: 'Ver armaduras' },
    tavern:    { name: 'Taverneiro',        icon: 'mug',     building: 'tavern', verb: 'Entrar' },
    arcanist:  { name: 'Arcanista',         icon: 'sparkle', building: 'arcane', verb: 'Ver o mercado' },
    trainer:   { name: 'Mestre de Estilos', icon: 'book',    building: 'school', verb: 'Treinar' },
    board:     { name: 'Quadro da Cidade', icon: 'scroll', building: 'board', verb: 'Contratos, procurado e bicos' },
    gate:      { name: 'Guarda do Portão',  icon: 'gate',    building: 'gate',   verb: 'Viajar' },
    arena:     { name: 'Mestre da Arena',   icon: 'trophy',  building: 'arena',  verb: 'Entrar na arena' },
    banker:    { name: 'Banqueiro',         icon: 'coin',    building: 'bank',   verb: 'Entrar no banco' },
  };
  // look.sex é explícito em todo morador: antes a praça adivinhava pelo nome ("termina em a" = mulher) e errava nos títulos
  // (Vigia Ruk, Vigia Dolgrim e Sentinela Faelar saíam com corpo de mulher e nome de homem).
  D.npcs = {
    porto: {
      smith: { name: 'Demétrio', look: { sex: 'm', skin: '#c99a73', hair: '#3a2a22', tint: '#7a4a2a' }, lines: L('Aço bom não tem pressa. Cliente com pressa leva ferro ruim.', 'Quem escolhe espada pelo brilho aprende a lição na primeira estocada.') },
      armorer: { name: 'Pelágia', look: { sex: 'f', skin: '#d9ae88', hair: '#8a4a2a', tint: '#5a6a8a' }, lines: L('Armadura leve te faz dançar; pesada te faz ficar. Escolha o que você é.', 'Cada amassado aqui é uma história que o dono não viveu para contar.') },
      tavern: { name: 'Nicandro', look: { sex: 'm', skin: '#b98660', hair: '#cfc9bd', tint: '#a84a3a' }, lines: L('Descansar também é uma estratégia. Os melhores dormem bem.', 'Cerveja, ensopado e fofoca: o cardápio completo.') },
      arcanist: { name: 'Zenóbia', look: { sex: 'f', skin: '#e0bd9b', hair: '#6a3a7a', tint: '#6a4a9a' }, lines: L('Magia não é truque. É aritmética que se recusa a obedecer.', 'Amuleto bom não brilha: sussurra.') },
      trainer: { name: 'Mestre Aristo', look: { sex: 'm', skin: '#bf9068', hair: '#e8e2d4', tint: '#8a7a3a' }, lines: L('Um estilo é uma pergunta. A arena é a resposta.', 'Quem aprende tudo ao mesmo tempo não aprende nada.') },
      gate: { name: 'Capitão Leandro', look: { sex: 'm', skin: '#c4936a', hair: '#2a2a2a', tint: '#8a2a2a' }, lines: L('A caravana parte quando o sol permite.', 'Viaje leve. O que importa você leva na cabeça.') },
      arena: { name: 'Arauto Cleon', look: { sex: 'm', skin: '#d2a47c', hair: '#8a6a2a', tint: '#c49a3a' }, lines: L('A areia espera. A multidão também.', 'Seu nome ainda é pequeno nos cartazes. Vamos mudar isso.') },
      banker: { name: 'Teodora', look: { sex: 'f', skin: '#d6a981', hair: '#2a2420', tint: '#3a5a7a' }, lines: L('Ouro na bolsa é ouro de ladrão. Ouro aqui é seu.', 'Rende pouco, mas rende todo dia. E ninguém rouba um livro-caixa.') },
      citizens: [{ name: 'Mercador de Peixe', look: { sex: 'm', skin: '#b98660', hair: '#4a3a2a', tint: '#4a7a8a' }, lines: L('Hoje a pesca foi boa — mas o dono do coliseu pagou mais pelos leões.', 'Já viu um tubarão? É como o Imperador: só aparece quando sente sangue.') }, { name: 'Guarda do Cais', look: { sex: 'f', skin: '#c4936a', hair: '#2a2a2a', tint: '#6a6a7a' }, lines: L('Aqui ninguém briga na rua. Brigam na arena e cobram ingresso.', 'Cuidado com os gatos do porto: roubam mais que os ladrões.') }, { name: 'Menino do Porto', look: { sex: 'm', skin: '#d9ae88', hair: '#6a4a2a', tint: '#b86a4a' }, lines: L('Quando eu crescer vou ser gladiador! Ou pescador. Ou os dois.', 'Você é de verdade? Posso ver sua espada?') }] },
    gorkhal: {
      smith: { name: 'Grakka Mão-de-Brasa', look: { sex: 'f', skin: '#6a8a4a', hair: '#1a1a1a', tint: '#7a3a2a' }, lines: L('Machado sem fome é só um pedaço de ferro.', 'Rápido não paga. Forte paga.') },
      armorer: { name: 'Morgul Casco-Grosso', look: { sex: 'm', skin: '#5f7f42', hair: '#2a1a1a', tint: '#4a4a4a' }, lines: L('Isso não é cicatriz. É teste de qualidade.', 'Se está doendo, a armadura está funcionando — em você, não nela.') },
      tavern: { name: 'Zugga', look: { sex: 'm', skin: '#71914f', hair: '#3a2a1a', tint: '#8a4a2a' }, lines: L('Carne, cerveja e silêncio. Escolha dois.', 'Quem derrotou o Touro bebe de graça. Ninguém bebeu ainda.') },
      arcanist: { name: 'Xeka, a Xamã', look: { sex: 'f', skin: '#5f8a5a', hair: '#e8dcc8', tint: '#2a6a6a' }, lines: L('Os espíritos dos ancestrais cobram juros.', 'Tem coisa que pedra não explica. É aí que eu entro.') },
      trainer: { name: 'Mestre Dorgak', look: { sex: 'm', skin: '#6a8a4a', hair: '#1a1a1a', tint: '#7a2a2a' }, lines: L('Força é o que sobra depois que a técnica falha.', 'Aprenda a levar um soco antes de aprender a dar.') },
      gate: { name: 'Vigia Ruk', look: { sex: 'm', skin: '#6a8a4a', hair: '#2a2a2a', tint: '#5a4a3a' }, lines: L('A estrada é longa. O orc é paciente.', 'Se voltar vivo, traga história.') },
      arena: { name: 'Arauto Brogh', look: { sex: 'm', skin: '#71914f', hair: '#3a1a1a', tint: '#aa3a2a' }, lines: L('No Fosso, não há segunda chance — só segunda luta.', 'Os ancestrais assistem.') },
      banker: { name: 'Bolgra Dente-de-Ouro', look: { sex: 'f', skin: '#6a8a4a', hair: '#2a1a1a', tint: '#8a6a2a' }, lines: L('Guarda aqui. Quem tenta tirar sem ser dono vira exemplo.', 'Juros? Juros é o ouro trabalhando enquanto você apanha.') },
      citizens: [{ name: 'Ferreiro Aprendiz', look: { sex: 'm', skin: '#6a8a4a', hair: '#1a1a1a', tint: '#8a5a3a' }, lines: L('Ainda não derreti nada que não devia. Hoje.', 'O mestre diz que meu martelo tem alma. Eu acho que está cansado.') }, { name: 'Guerreira Veterana', look: { sex: 'f', skin: '#5f7f42', hair: '#b8b0a0', tint: '#6a3a3a' }, lines: L('Vi o Touro cair uma vez. Não sobrou arena inteira.', 'Não confie em quem não tem cicatrizes. Confie menos em quem esconde.') }, { name: 'Filhote Orc', look: { sex: 'm', skin: '#7a9a5a', hair: '#2a2a2a', tint: '#a86a3a' }, lines: L('Vou ser maior que o Touro!', 'Meu pai disse que você é fraco. Mostra que ele errou.') }] },
    sylvaneth: {
      smith: { name: 'Aelindra', look: { sex: 'f', skin: '#e4c9a8', hair: '#c8d8a0', tint: '#4a7a5a' }, lines: L('A lâmina deve ouvir o vento antes de cortá-lo.', 'Fazemos poucas, e fazemos para durar três vidas.') },
      armorer: { name: 'Thaleon', look: { sex: 'm', skin: '#e8d0b0', hair: '#9aa070', tint: '#6a8a6a' }, lines: L('Leve não significa frágil. Significa que você decide quando ser alcançado.', 'Couro e folha: o que o bosque nos dá, devolvemos em forma.') },
      tavern: { name: 'Mirenel', look: { sex: 'm', skin: '#ecd5b8', hair: '#a8b888', tint: '#8a7a4a' }, lines: L('Chá de raiz, mel de abelha-prateada, pão de bolota.', 'Aqui o ritmo é o das estações. Aproveite.') },
      arcanist: { name: 'Eldoriel', look: { sex: 'm', skin: '#eadcc4', hair: '#d8e0f0', tint: '#5a6aaa' }, lines: L('Magia é conversar com o que já existe.', 'Esse amuleto escolheu o último dono. Talvez escolha você.') },
      trainer: { name: 'Mestra Silvani', look: { sex: 'f', skin: '#e0c7a4', hair: '#b0c090', tint: '#4a8a6a' }, lines: L('O arqueiro paciente nunca erra — só atrasa.', 'Cada passo para trás é uma flecha a mais.') },
      gate: { name: 'Sentinela Faelar', look: { sex: 'm', skin: '#e4c9a8', hair: '#8a9a6a', tint: '#4a6a4a' }, lines: L('As trilhas escolhem quem passa.', 'Vá com cuidado: a floresta tem boa memória.') },
      arena: { name: 'Voz da Clareira', look: { sex: 'f', skin: '#ecd5b8', hair: '#c8d8a0', tint: '#6aaa8a' }, lines: L('A clareira se abre para quem sabe esperar.', 'Respire. Depois lute.') },
      banker: { name: 'Ilvaren', look: { sex: 'm', skin: '#e8d0b0', hair: '#d8d0a0', tint: '#7a6a3a' }, lines: L('A árvore guarda a seiva no inverno. Faça o mesmo com o ouro.', 'O que fica guardado o dia todo cresce um pouco. Paciência é a taxa.') },
      citizens: [{ name: 'Colhedora de Mel', look: { sex: 'f', skin: '#e8d0b0', hair: '#a8b888', tint: '#c8a84a' }, lines: L('As abelhas gostam de você. Isso é raro.', 'Se ouvir zumbido, fique parado. É respeito.') }, { name: 'Jovem Arqueiro', look: { sex: 'm', skin: '#e0c7a4', hair: '#9aa070', tint: '#4a7a5a' }, lines: L('Treino desde o amanhecer. Ainda erro o terceiro galho.', 'Você luta de perto? Que coragem... ou desespero.') }, { name: 'Ancião Antigo', look: { sex: 'm', skin: '#e8dcc4', hair: '#f0f0f0', tint: '#7a6a9a' }, lines: L('Vi gladiadores nascerem e árvores caírem. As árvores demoraram mais.', 'A pressa é um vício dos jovens e dos mortos.') }] },
    kharzum: {
      smith: { name: 'Borin Barba-de-Fogo', look: { sex: 'm', skin: '#d0a07a', hair: '#8a3a1a', tint: '#8a4a2a' }, lines: L('Martelo bom canta quando acerta. O seu está cantando?', 'Temperar é paciência. Quebrar é só uma tarde.') },
      armorer: { name: 'Hilda Placa-Sólida', look: { sex: 'f', skin: '#d9ae88', hair: '#6a4a2a', tint: '#6a6a7a' }, lines: L('Um escudo bom não impede o golpe. Impede você de pensar nele.', 'Eu faço armadura para quem vai voltar para casa.') },
      tavern: { name: 'Gorim', look: { sex: 'm', skin: '#c99a73', hair: '#b86a2a', tint: '#7a4a2a' }, lines: L('Cerveja anã é como armadura: pesada e você aprende a gostar.', 'Descanse. A montanha não vai a lugar nenhum.') },
      arcanist: { name: 'Runa Pedra-Dourada', look: { sex: 'f', skin: '#d6a981', hair: '#cfc6a8', tint: '#aa7a3a' }, lines: L('Rúnas não são mágicas: são promessas gravadas.', 'Quer proteção? Pague com paciência ou com ouro.') },
      trainer: { name: 'Mestre Thrain', look: { sex: 'm', skin: '#c99a73', hair: '#5a3a1a', tint: '#8a6a2a' }, lines: L('Escudo levanta rápido, escudo cai devagar. Pense nisso.', 'O bom defensor não recua: escolhe onde ficar.') },
      gate: { name: 'Vigia Dolgrim', look: { sex: 'm', skin: '#c99a73', hair: '#7a5a3a', tint: '#5a5a6a' }, lines: L('O portão só abre para quem sabe onde vai.', 'Traga ouro. A caravana não aceita gratidão.') },
      arena: { name: 'Mestre da Câmara', look: { sex: 'm', skin: '#d0a07a', hair: '#8a5a2a', tint: '#aa4a2a' }, lines: L('Dentro da Câmara de Fogo, só há uma regra: levante o escudo.', 'A montanha escuta cada golpe.') },
      banker: { name: 'Durna Cofre-Fundo', look: { sex: 'f', skin: '#d0a07a', hair: '#7a3a1a', tint: '#6a5a3a' }, lines: L('Pedra, ferro e três fechaduras. O seu ouro dorme melhor que você.', 'Depositou hoje? Rende amanhã. Anão não paga juros de vento.') },
      citizens: [{ name: 'Minerador Cansado', look: { sex: 'm', skin: '#b98660', hair: '#4a3a2a', tint: '#5a5a4a' }, lines: L('Hoje cavei mais fundo que o Imperador consegue sonhar.', 'Encontrei uma pedra brilhante. Era só mica. Como sempre.') }, { name: 'Aprendiz de Runas', look: { sex: 'm', skin: '#d6a981', hair: '#8a5a2a', tint: '#5a7aaa' }, lines: L('Estou aprendendo a escrever palavras que as pedras entendem.', 'Cuidado: aquela runa só funciona de manhã.') }, { name: 'Criança Anã', look: { sex: 'f', skin: '#d9ae88', hair: '#a86a2a', tint: '#aa6a4a' }, lines: L('Quando eu crescer, minha barba vai tocar o chão!', 'Papai disse que quem derrotou o Imperador ganha uma montanha.') }] },
  };
  // Mais moradores: a rua de cada cidade ficou mais que o dobro maior (casas, praça central, becos) e três passantes sumiam nela.
  // Acrescentados no FIM da lista (os três de antes continuam iguais); o sexo de cada um combina com o título.
  const MORE_FOLK = {
    porto: [
      { name: 'Vendedora de Figos', look: { sex: 'f', skin: '#e0bd9b', hair: '#1a1410', tint: '#8a6a2a' }, lines: L('Figo doce, figo maduro! Quem vence hoje come de graça.', 'Meu marido apostou em você. Não me deixe viúva de dinheiro.') },
      { name: 'Velho Marinheiro', look: { sex: 'm', skin: '#a77550', hair: '#b8b0a0', tint: '#2a4a8a' }, lines: L('Trinta anos de mar e nunca vi onda mais brava que a plateia de domingo.', 'No meu tempo a cidade era o cais e a arena. Hoje tem rua que eu nem conheço.') },
      { name: 'Aguadeira', look: { sex: 'f', skin: '#c99a73', hair: '#4a3a2a', tint: '#2a6a4a' }, lines: L('A fonte da praça nunca secou. Dizem que é bênção; eu digo que é cano bom.', 'Água fresca para quem vai lutar? Por conta da casa.') }],
    gorkhal: [
      { name: 'Curtidora de Couro', look: { sex: 'f', skin: '#7a9a52', hair: '#2a1a1a', tint: '#6a4a2a' }, lines: L('Couro de javali aguenta mais que muita armadura de humano.', 'Se for sangrar, sangre longe da minha banca. Mancha o couro.') },
      { name: 'Tamborileiro', look: { sex: 'm', skin: '#5a7a40', hair: '#1a1a1a', tint: '#8a3a2a' }, lines: L('Quando o tambor toca, até as pedras querem briga.', 'Toquei para o Touro uma vez. Ele gostou. Ainda tenho as duas mãos.') },
      { name: 'Caçadora de Javali', look: { sex: 'f', skin: '#6a8a4a', hair: '#3a2a1a', tint: '#5a4a2e' }, lines: L('Javali corre, eu corro mais. Gladiador devia aprender.', 'As casas daqui são de pedra: madeira a gente queima no inverno.') }],
    sylvaneth: [
      { name: 'Cantora do Bosque', look: { sex: 'f', skin: '#e8cdb0', hair: '#c8a050', tint: '#2a6a4a' }, lines: L('As árvores ouvem. Por isso aqui ninguém grita.', 'Canto para as raízes. Elas respondem, devagar.') },
      { name: 'Tecelão de Folhas', look: { sex: 'm', skin: '#f0d2b0', hair: '#4a3a2a', tint: '#6a8a4a' }, lines: L('Este manto é de folhas que caíram sozinhas. Nenhuma arrancada.', 'Uma casa boa cresce com você. As nossas levam cem anos.') },
      { name: 'Guardiã das Raízes', look: { sex: 'f', skin: '#e0bd9b', hair: '#1a1410', tint: '#3a5a3a' }, lines: L('Ande pela trilha. As raízes de fora mordem.', 'O Santuário cresceu desde a última lua. Ou você encolheu.') }],
    kharzum: [
      { name: 'Cervejeira do Salão', look: { sex: 'f', skin: '#c99a73', hair: '#a8302a', tint: '#8a6a2a' }, lines: L('Cerveja de cogumelo da mina funda. Uma caneca e você enxerga no escuro.', 'Anão que não bebe é pedra que não brilha.') },
      { name: 'Carregador de Carvão', look: { sex: 'm', skin: '#a77550', hair: '#1a1410', tint: '#3a3a3a' }, lines: L('Cada saco destes é um dia de forja. Cada dia de forja é uma arma sua.', 'A rua desce até a mina velha. Lá só mora o eco.') },
      { name: 'Pedreira Anã', look: { sex: 'f', skin: '#e0bd9b', hair: '#8a5a2a', tint: '#5a2a6a' }, lines: L('Cada casa daqui foi cortada da montanha por alguém da minha família.', 'Pedra boa não range. Igual a anão bom.') }],
  };
  for (const c in MORE_FOLK) D.npcs[c].citizens.push(...MORE_FOLK[c]);

  // ---------- boatos da taverna (pistas reais sobre rivais) ----------
  D.rumors = [
    'Dizem que Marcus, o Recruta, ainda treme antes de cada golpe pesado. Guardar na hora certa vira o jogo.',
    'Quem enfrenta uma lança precisa de coragem para chegar PERTO. Colado nela, a ponta não alcança.',
    'Arqueiros odeiam ser acuados. Avançar de dois em dois passos corta o espaço deles.',
    'Quando o inimigo "ergue a arma" ou "recua o martelo", ele está carregando. Há um turno para decidir: guardar, sair do alcance ou atordoar.',
    'Armadilhas só pegam quem anda no escuro: olhe a pista antes de avançar.',
    'Um golpe que erra o alvo deixa o atacante exposto por um turno. É a hora de bater forte.',
    'Combos são frágeis: um soco errado e acabou. Mas dez acertos seguidos fazem o chão tremer.',
    'A Dança das Lâminas não evita os golpes: dança ao redor deles. Cada esquiva alimenta a próxima.',
    'Muralha de Ferro paga em paciência: quanto mais você bloqueia, mais o próximo golpe volta para eles.',
    'O Predador nunca corre atrás. Espera. Cada passo para trás vale uma flecha.',
  ];

  // ---------- contratos diários (3 por dia, semeados pelo dia) ----------
  D.contractTemplates = [
    { id: 'wins', name: 'Sangue na Areia', text: 'Vença {n} duelo(s) hoje.', icon: 'sword', n: [2, 3, 4], metric: 'wins' },
    { id: 'flawless', name: 'Sem um Arranhão', text: 'Vença um duelo sem cair abaixo de 60% da vida.', icon: 'heart', n: [1], metric: 'flawless' },
    { id: 'counters', name: 'Mestre das Respostas', text: 'Neutralize {n} golpes telegrafados (guardar, sair do alcance ou atordoar).', icon: 'guard', n: [2, 3, 4], metric: 'counters' },
    { id: 'quick', name: 'Espetáculo Curto', text: 'Vença um duelo em até {n} turnos.', icon: 'hourglass', n: [8, 10], metric: 'quick' },
    { id: 'noitems', name: 'Sem Truques', text: 'Vença {n} duelo(s) sem usar itens.', icon: 'bag', n: [1, 2], metric: 'noitems' },
    { id: 'signature', name: 'Assinatura do Mestre', text: 'Use a habilidade de assinatura do seu estilo {n} vez(es).', icon: 'star', n: [1, 2, 3], metric: 'signature' },
    { id: 'ranged', name: 'Mão no Gatilho', text: 'Acerte {n} ataques de longe (3 casas ou mais).', icon: 'bow', n: [4, 6], metric: 'ranged' },
  ];

  // as dicas de primeira vez moram em src/data/tips.js (D.firstTips)

})(typeof window !== 'undefined' ? window : globalThis);
