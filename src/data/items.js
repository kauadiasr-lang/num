/* Itens — dados puros (rodam no Node). Cada peça de nível 2 em diante carrega uma REGRA (algo que muda como se joga),
 * não só "+x%". As regras são implementadas em src/game/itemrules.js, indexadas pelo mesmo id. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;

  const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legend'];
  const RARITY_NAMES = { common: 'Comum', uncommon: 'Incomum', rare: 'Raro', epic: 'Épico', legend: 'Lendário' };
  // forma do selo da raridade: nunca só cor (círculo, losango, triângulo, hexágono, estrela)
  const RARITY_ICON = { common: 'minus', uncommon: 'check', rare: 'flag', epic: 'bolt', legend: 'star' };
  const TIER_NAMES = ['Bronze', 'Ferro', 'Aço', 'Mithril', 'Lendário'];

  const WEAPON_DMG = [8, 14, 22, 33, 48];           // dano base por nível de equipamento
  const ARMOR_BASE = [6, 12, 20, 30, 44];
  const PRICE = [80, 220, 600, 1500, 4000];

  // classes de arma: alcance [mín, máx] em casas da pista. É o que dá sentido à distância.
  const WEAPON_CLASSES = {
    fist:   { name: 'Punhos',   icon: 'fist',   range: [1, 1], acc: 0,  crit: 0,  mult: 1.0,  stat: 'for', desc: 'Curto alcance, sem peso extra: ideal para golpes em sequência.' },
    dagger: { name: 'Adaga',    icon: 'dagger', range: [1, 1], acc: 6,  crit: 8,  mult: 0.82, stat: 'agi', desc: 'Rápida e precisa; acerta mais e causa mais críticos, mas só de perto.' },
    sword:  { name: 'Espada',   icon: 'sword',  range: [1, 2], acc: 0,  crit: 0,  mult: 1.0,  stat: 'for', desc: 'Equilibrada. Alcança uma casa além do corpo a corpo.' },
    axe:    { name: 'Machado',  icon: 'axe',    range: [1, 2], acc: -4, crit: 4,  mult: 1.12, stat: 'for', desc: 'Pesado e brutal, um pouco menos preciso.' },
    hammer: { name: 'Martelo',  icon: 'hammer', range: [1, 2], acc: -8, crit: 0,  mult: 1.28, stat: 'for', desc: 'O maior dano por golpe; atordoa em críticos.' },
    spear:  { name: 'Lança',    icon: 'spear',  range: [2, 3], acc: 2,  crit: 0,  mult: 1.0,  stat: 'for', desc: 'Domina a distância média e recua 3 casas. Colado no alvo, perde dano e precisão.' },
    staff:  { name: 'Cajado',   icon: 'staff',  range: [1, 4], acc: 0,  crit: 2,  mult: 0.95, stat: 'int', desc: 'Golpes e magias usam Inteligência.' },
    bow:    { name: 'Arco',     icon: 'bow',    range: [3, 7], acc: -2, crit: 3,  mult: 0.95, stat: 'pre', desc: 'Atira de longe e recua 3 casas. 10 flechas por luta; sem flecha, bate como um porrete fraco. Colado no alvo, o tiro perde dano e precisão.' },
    // besta (arma secundária, #116): o contrário do arco. Três virotes por luta, cada um vale 1,6 golpe e atravessa 35% da armadura.
    // É a arma de ABRIR a luta: três tiros enquanto o oponente atravessa a pista, e depois gastar um turno para trocar pela arma da
    // mão. Por que o tiro mais forte e não só "mais dano na peça": a partir do nível 15 o atributo pesa mais que o dano da peça na
    // conta do ataque, e uma besta de dano alto viraria um arco qualquer; o multiplicador do disparo (shot) vale em todo nível
    xbow:   { name: 'Besta',    icon: 'xbow',   range: [2, 6], acc: 4,  crit: 2,  mult: 1.25, stat: 'pre', shot: 1.6, pierce: 0.35, desc: '3 virotes por luta, cada um forte (1,6 golpe) e atravessa 35% da armadura. Recua 3 casas. Sem virote, bate como um porrete fraco.' },
  };
  // munição por luta (pedido do jogador: "arcos devem ter limites de 10 disparos por partida e bestas 3"). Volta cheia na luta seguinte,
  // como os arremessos. Golpe comum e técnica que usa o alcance da arma gastam um disparo cada; o golpe pesado gasta quando sai.
  const AMMO = { bow: 10, xbow: 3 };
  // arco ou besta sem munição: o jogador escolheu "bate como um porrete fraco" — a peça vira um pau de 1 casa, com Força, 45% do dano
  const DRY_CLUB = { mult: 0.45, range: [1, 1], acc: -6, crit: 0, stat: 'for' };

  // nomes por classe e nível (cinco por classe)
  const NAMES = {
    fist:   ['Manoplas de Couro', 'Punhos de Ferro', 'Garras de Aço', 'Luvas de Mithril', 'Punhos do Colosso'],
    dagger: ['Adaga de Arena', 'Punhal Ferrado', 'Estilete de Aço', 'Lâmina-Sussurro', 'Presa da Víbora Dourada'],
    sword:  ['Gládio de Treino', 'Espada Ferrada', 'Espada de Aço Temperado', 'Lâmina Élfica de Mithril', 'Aurora do Imperador'],
    axe:    ['Machadinha', 'Machado de Guerra', 'Machado do Carrasco', 'Fendedor de Mithril', 'Devorador de Escudos'],
    hammer: ['Maça de Madeira', 'Martelo de Forja', 'Martelo de Cerco', 'Martelo Rúnico', 'Trovão de Kharzum'],
    spear:  ['Lança de Caça', 'Lança Ferrada', 'Lança de Falange', 'Lança de Mithril', 'Lança do Sol Poente'],
    staff:  ['Cajado de Carvalho', 'Cajado Gravado', 'Cajado de Cristal', 'Cajado Rúnico', 'Cajado do Eclipse'],
    bow:    ['Arco de Caça', 'Arco Composto', 'Arco de Chifre', 'Arco Élfico', 'Arco da Aurora Prateada'],
    xbow:   ['Besta de Caça', 'Besta Ferrada', 'Besta de Cerco', 'Besta de Mithril', 'Besta do Dragão Negro'],
  };
  const BODY = {
    light:  { name: 'Leve',   armorMul: 0.6, dodge: 6,  names: ['Túnica Reforçada', 'Couraça de Couro', 'Gibão Cravejado', 'Manto de Escamas Élficas', 'Veste da Brisa Dourada'] },
    medium: { name: 'Média',  armorMul: 1.0, dodge: 0,  names: ['Peitoral de Couro Duro', 'Cota de Malha', 'Brigantina de Aço', 'Cota de Mithril', 'Armadura do Gladiador Imortal'] },
    heavy:  { name: 'Pesada', armorMul: 1.5, dodge: -8, names: ['Armadura de Ferro Bruto', 'Couraça de Placas', 'Armadura de Cerco', 'Placas de Mithril', 'Muralha Viva'] },
  };
  const HEAD = ['Capuz de Couro', 'Elmo Aberto', 'Elmo de Aço', 'Elmo de Mithril', 'Coroa de Louros de Ouro'];
  const SHIELD = ['Escudo de Madeira', 'Escudo Redondo', 'Escudo Torre', 'Escudo de Mithril', 'Égide do Coliseu'];
  const FOCUS = ['Orbe Opaco', 'Orbe de Âmbar', 'Orbe Lunar', 'Orbe Estelar', 'Coração do Vazio'];

  // regras por classe/slot, sorteadas de forma fixa por (id) para o catálogo não mudar entre execuções
  const RULE_POOL = {
    weapon: ['sangrante', 'ardente', 'gelido', 'perfurante', 'vampirico', 'reativo', 'executor', 'longo', 'veloz', 'ressonante'],
    body: ['espinhos', 'firme', 'reforcado', 'pluma', 'reflexo'],
    head: ['firme', 'reforcado', 'foco', 'olho_de_aguia'],
    offhand: ['escudeiro', 'contra_golpe', 'barreira_inicial'],
    charm: [],
  };
  const hashS = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pickRule = (pool, id, tier, slotKey) => pool.length ? pool[hashS(id + slotKey) % pool.length] : null;

  const items = {};
  const add = it => { it.rarity = it.rarity || RARITIES[it.tier]; it.price = it.price || Math.round(PRICE[it.tier] * (it.pm || 1)); delete it.pm; it.sell = Math.round(it.price * 0.4); items[it.id] = it; };

  // ----- armas -----
  for (const cls in WEAPON_CLASSES) {
    const C = WEAPON_CLASSES[cls];
    for (let t = 0; t < 5; t++) {
      if (cls === 'fist' && t === 0) { /* o punho inicial é gratuito: já nasce no herói */ }
      const id = `w_${cls}_${t}`;
      const rule = t === 0 ? null : (cls === 'hammer' && t === 1 ? 'ressonante' : pickRule(RULE_POOL.weapon, id, t, 'w'));
      add({ id, slot: 'weapon', cls, tier: t, name: NAMES[cls][t], icon: C.icon, dmg: Math.round(WEAPON_DMG[t] * C.mult), range: C.range.slice(), acc: C.acc, crit: C.crit, stat: C.stat, rule, pm: cls === 'fist' ? 0.9 : 1 });
      if (C.shot) items[id].shot = C.shot; if (C.pierce) items[id].pierce = C.pierce;
    }
  }
  // ----- peças únicas da mão secundária (#116: "arma secundária para arcos, bestas e itens únicos") -----
  // Uma de cada, cada uma vendida numa cidade só, e cada uma com um verbo que só faz sentido porque existe a troca de arma:
  //  - o Chicote tira a arma da mão do oponente (ele gasta um turno para pegar de volta, ou luta de punhos);
  //  - a Tocha apaga a regra da criatura da noite enquanto está acesa na sua mão (a Névoa do vampiro, a Fome do carniçal...);
  //  - o Arco do Sopro não tem aljava: cada tiro custa mana, e o limite das flechas não vale para ele.
  // O dano cresce com o nível de quem segura (scale × dano de peça do nível dele): sem isso uma peça única viraria lixo na
  // cidade seguinte, e o jogador perderia o verbo por causa de um número.
  WEAPON_CLASSES.whip = { name: 'Chicote', icon: 'whip', range: [1, 3], acc: 4, crit: 0, mult: 0.7, stat: 'agi', desc: 'Peça única da mão secundária. Alcança 3 casas; o golpe que acerta pode arrancar a arma do oponente.' };
  WEAPON_CLASSES.torch = { name: 'Tocha', icon: 'torch', range: [1, 1], acc: 0, crit: 0, mult: 0.6, stat: 'for', desc: 'Peça única da mão secundária. Acesa na mão, apaga a regra própria das criaturas da noite; o golpe pode queimar.' };
  const UNIQUE_ALT = [
    { id: 'ua_chicote', cls: 'whip', tier: 2, name: 'Chicote do Domador', rule: 'desarme', price: 720, city: 'gorkhal', shop: 'smith' },
    { id: 'ua_tocha', cls: 'torch', tier: 1, name: 'Tocha de Guerra', rule: 'tocha', price: 240, city: 'porto', shop: 'smith' },
    { id: 'ua_sopro', cls: 'bow', art: 'sopro', tier: 3, name: 'Arco do Sopro', rule: 'sopro', price: 1500, city: 'sylvaneth', shop: 'arcane', noAmmo: true },   // art: desenho próprio (src/render/weapons.js)
  ];
  for (const u of UNIQUE_ALT) {
    const C = WEAPON_CLASSES[u.cls];
    add({ id: u.id, slot: 'weapon', cls: u.cls, tier: u.tier, name: u.name, icon: C.icon, dmg: Math.round(WEAPON_DMG[u.tier] * C.mult), scale: C.mult, range: C.range.slice(), acc: C.acc, crit: C.crit,
      stat: C.stat, rule: u.rule, price: u.price, rarity: 'epic', alt: true, unique: true, city: u.city, shop: u.shop, noAmmo: !!u.noAmmo,
      art: u.art, excl: true });     // art: desenho próprio (src/render/weapons.js) quando a classe não basta; excl: nunca entra em sorteio (loja do dia, achado da estrada, presente de subregião) — só na prateleira da cidade dela
  }
  // ----- armaduras, elmos, escudos, focos -----
  for (const k in BODY) for (let t = 0; t < 5; t++) { const id = `b_${k}_${t}`, B = BODY[k]; add({ id, slot: 'body', kind: k, tier: t, name: B.names[t], icon: 'armor', armor: Math.round(ARMOR_BASE[t] * B.armorMul), dodge: B.dodge, rule: t === 0 ? null : pickRule(RULE_POOL.body, id, t, 'b'), pm: 1.1 }); }
  for (let t = 0; t < 5; t++) {
    add({ id: `h_${t}`, slot: 'head', tier: t, name: HEAD[t], icon: 'helm', armor: Math.round(ARMOR_BASE[t] * 0.5), rule: t === 0 ? null : pickRule(RULE_POOL.head, 'h_' + t, t, 'h'), pm: 0.6 });
    add({ id: `s_${t}`, slot: 'offhand', kind: 'shield', tier: t, name: SHIELD[t], icon: 'shield', armor: Math.round(ARMOR_BASE[t] * 0.55), guardBonus: 0.1 + t * 0.02, rule: t === 0 ? 'escudeiro' : pickRule(RULE_POOL.offhand, 's_' + t, t, 's'), pm: 0.8 });
    add({ id: `f_${t}`, slot: 'offhand', kind: 'focus', tier: t, name: FOCUS[t], icon: 'sparkle', attrs: { int: 2 + t * 2 }, mp: 10 + t * 10, rule: t === 0 ? null : 'foco', pm: 0.8 });
  }
  // ----- luvas, calças, botas: os espaços novos do corpo -----
  // Estudo do jogo antigo (legacy/js/items.js, player.js): lá, luvas, calças, botas e anel davam +1 ou +2 num atributo e um
  // pouco de defesa. Eram dez peças de "+x": a defesa inchava (precisou de remendos no nível) e cada espaço virava obrigação de
  // trocar pelo próximo nível, sem escolha nenhuma.
  // Aqui cada espaço é uma FAMÍLIA DE VERBOS. As peças de um mesmo espaço são escolhas (cada uma muda uma coisa diferente na luta),
  // e o nível só deixa a regra mais forte. As de metal seguram um pouco de dano e tiram um pouco de esquiva; as de couro não seguram nada.
  // A peça aparece no corpo: manopla, caneleira e bota são pintadas no lutador (src/render/body.js).
  const PIECES = {
    hands: { // a PEGADA: como o golpe sai da mão
      manoplas:    { icon: 'glove', look: 'metal',   rule: 'na_brecha',       names: ['Manoplas de Bronze', 'Manoplas de Ferro', 'Manoplas de Aço', 'Manoplas de Mithril', 'Punhos do Aríete'] },
      bracadeiras: { icon: 'glove', look: 'metal',   rule: 'aparar',          names: ['Braçadeiras de Bronze', 'Braçadeiras de Ferro', 'Braçadeiras de Aço', 'Braçadeiras de Mithril', 'Braçadeiras do Duelista Eterno'] },
      tiro:        { icon: 'glove', look: 'leather', rule: 'arremessador',    names: ['Luvas de Caça', 'Luvas de Arremessador', 'Luvas Cravejadas', 'Luvas de Pele de Wyvern', 'Luvas do Olho Certeiro'] },
      esgrima:     { icon: 'glove', look: 'leather', rule: 'golpe_preparado', names: ['Luvas de Esgrima', 'Luvas de Couro Fino', 'Luvas de Camurça Negra', 'Luvas de Seda Élfica', 'Luvas do Golpe Paciente'] },
    },
    legs: {  // a BASE: ficar de pé
      grevas: { icon: 'greaves', look: 'metal',   rule: 'falange',  names: ['Grevas de Bronze', 'Grevas de Ferro', 'Grevas de Aço', 'Grevas de Mithril', 'Grevas da Falange Imortal'] },
      saiote: { icon: 'greaves', look: 'metal',   art: 'skirt', rule: 'ancorado', names: ['Saiote de Tiras', 'Saiote Ferrado', 'Saiote de Placas', 'Saiote de Mithril', 'Saiote do Centurião'] },
      calcas: { icon: 'greaves', look: 'leather', rule: 'impulso',  names: ['Calças de Corredor', 'Calças de Couro Leve', 'Calças de Escamas', 'Calças Élficas', 'Calças do Vento Sul'] },
    },
    feet: {  // os PASSOS: andar na pista
      sandalias: { icon: 'boot', look: 'leather', art: 'sandal', rule: 'passo_largo',  names: ['Sandálias de Corrida', 'Sandálias Ferradas', 'Sandálias de Bronze Alado', 'Sandálias Élficas', 'Sandálias de Hermes'] },
      areia:     { icon: 'boot', look: 'leather', rule: 'bater_e_sair', names: ['Botas de Areia', 'Botas de Couro Duro', 'Botas de Duelista', 'Botas de Sombra', 'Botas do Vento'] },
      cravadas:  { icon: 'boot', look: 'metal',   rule: 'chao_firme',   names: ['Botas Cravadas', 'Botas de Ferro', 'Botas de Aço', 'Botas de Mithril', 'Botas da Montanha'] },
    },
  };
  const PIECE_ID = { hands: 'lu', legs: 'gr', feet: 'bo' };
  for (const slot in PIECES) for (const kind in PIECES[slot]) for (let t = 0; t < 5; t++) {
    const K = PIECES[slot][kind], metal = K.look === 'metal';
    // look = do que é feita (metal segura dano); art = como é desenhada (saiote de tiras na coxa, sandália de tiras na canela)
    add({ id: `${PIECE_ID[slot]}_${kind}_${t}`, slot, kind, tier: t, name: K.names[t], icon: K.icon, look: K.look, art: K.art || K.look, rule: K.rule,
      armor: metal ? Math.max(1, Math.round(ARMOR_BASE[t] * 0.12)) : 0, dodge: metal && slot !== 'hands' ? -1 : 0, pm: 0.45 });
  }

  // ----- arremesso: a arma de longe que NÃO toma o lugar da arma -----
  // No jogo antigo o arco ia num espaço próprio e trocar de arma gastava o turno; a munição acabava e era preciso uma habilidade para
  // recarregar. Na prática quase ninguém trocava. Aqui o arremesso tem botão próprio na luta: a arma da mão continua a mesma, e cada
  // peça traz um número de arremessos por luta, que voltam cheios na luta seguinte (nada de comprar munição).
  // Cada tipo faz uma coisa: o dardo atravessa armadura, a faca abre sangramento, a funda atordoa de longe, a rede prende os pés.
  const THROWN = {
    dardos: { icon: 'javelin', range: [2, 5], dmg: 0.7,  uses: () => 2, pierce: 0.3,       /* dois, como o pilo do legionário */ names: ['Dardos de Caça', 'Pilo de Ferro', 'Pilo de Aço', 'Pilo de Mithril', 'Pilo do Centurião'] },
    facas:  { icon: 'dagger',  range: [1, 4], dmg: 0.6,  uses: t => (t >= 3 ? 4 : 3), status: t => [{ id: 'bleed', ch: 60, turns: 3, power: 0.06 + 0.01 * t }], names: ['Facas de Arremesso', 'Facas Ferradas', 'Facas de Aço', 'Facas de Mithril', 'Presas do Corvo'] },
    funda:  { icon: 'sling',   range: [3, 7], dmg: 0.55, uses: () => 3, status: t => [{ id: 'stun', ch: 15 + 5 * t, turns: 1 }], names: ['Funda de Pastor', 'Funda de Couro', 'Funda de Chumbo', 'Funda Élfica', 'Funda do Gigante Caído'] },
    rede:   { icon: 'net',     range: [1, 3], dmg: 0.2,  uses: t => (t >= 3 ? 2 : 1), acc: 12, status: () => [{ id: 'net', ch: 100, turns: 2 }], names: ['Rede de Pesca', 'Rede de Retiário', 'Rede Lastrada', 'Rede de Mithril', 'Rede de Netuno'] },
  };
  for (const kind in THROWN) for (let t = 0; t < 5; t++) {
    const K = THROWN[kind];
    add({ id: `ar_${kind}_${t}`, slot: 'ranged', kind, tier: t, name: K.names[t], icon: K.icon, dmg: Math.max(1, Math.round(WEAPON_DMG[t] * K.dmg)), range: K.range.slice(),
      uses: K.uses(t), pierce: K.pierce || 0, acc: K.acc || 0, status: K.status ? K.status(t) : [], rule: null, pm: 0.6 });
  }

  // ----- anéis: a MAGIA (únicos, como os amuletos; vendidos no Mercado Arcano) -----
  // O antigo tinha "Anel da Precisão: +2 de precisão". Aqui cada anel muda o jeito de pagar ou de usar um feitiço.
  const rings = [
    { id: 'an_eco', name: 'Anel do Eco', tier: 1, rule: 'eco' },
    { id: 'an_mare', name: 'Anel da Maré', tier: 1, rule: 'mare' },
    { id: 'an_sangue', name: 'Anel de Sangue', tier: 2, rule: 'anel_sangue' },
    { id: 'an_estrela', name: 'Anel da Estrela Distante', tier: 3, rule: 'estrela' },
    { id: 'an_juramento', name: 'Anel do Juramento', tier: 4, rule: 'juramento' },
  ];
  for (const r of rings) add({ id: r.id, slot: 'ring', tier: r.tier, name: r.name, icon: 'ring', rule: r.rule, pm: 1.2, rarity: r.tier >= 4 ? 'legend' : r.tier === 3 ? 'epic' : 'rare' });

  // ----- amuletos (únicos, vêm de campeões e contratos; nenhum é só número) -----
  const charms = [
    { id: 'c_moeda', name: 'Moeda do Barqueiro', tier: 1, rule: 'moeda', desc: '+25% de ouro por vitória.' },
    { id: 'c_louro', name: 'Louro do Estudioso', tier: 1, rule: 'erudito', desc: '+25% de experiência por vitória.' },
    { id: 'c_pedra', name: 'Seixo da Muralha', tier: 2, rule: 'pele_de_pedra', desc: 'Começa cada luta com uma barreira.' },
    { id: 'c_gota', name: 'Gota de Sangue Frio', tier: 2, rule: 'sangue_frio', desc: 'Uma vez por luta, ao cair abaixo de 25% de vida, cura 25%.' },
    { id: 'c_pena', name: 'Pena de Falcão', tier: 2, rule: 'olho_de_aguia', desc: '+8% de precisão e +1 de alcance máximo em armas de longe.' },
    { id: 'c_dado', name: 'Dado de Osso Marcado', tier: 3, rule: 'sorte_de_dado', desc: 'Críticos causam +25% de dano extra e custam 1 de Sorte a menos para o próximo.' },
    { id: 'c_ampulheta', name: 'Ampulheta Quebrada', tier: 3, rule: 'veloz', desc: '+10% de chance de agir duas vezes.' },
    { id: 'c_cadeia', name: 'Elo de Corrente Partida', tier: 3, rule: 'vinganca', desc: 'Ao sofrer um golpe pesado telegrafado, o próximo golpe seu causa +40% de dano.' },
    // relíquias das jornadas (src/game/journey.js): uma por cidade, só no fim da jornada; não se compram nem se vendem
    { id: 'c_garrafa', name: 'Garrafa do Contrabandista', tier: 3, rule: 'gole_rapido', relic: 'porto', desc: 'O primeiro item de cada luta (poção, tônico) não gasta o turno: bebe e ainda age.' },
    { id: 'c_chifre', name: 'Chifre de Guerra', tier: 3, rule: 'chifre', relic: 'gorkhal', desc: 'Uma vez por luta, no primeiro passo à frente (seu ou do rival) que deixa o rival no alcance da sua arma, você golpeia na hora (70% da força).' },
    { id: 'c_semente', name: 'Semente da Raiz-Mãe', tier: 3, rule: 'raiz', relic: 'sylvaneth', desc: 'Turno que começa na mesma casa do anterior cria raiz: cura 2% da vida, depois 4%, depois 6% por turno. Sair do lugar arranca.' },
    { id: 'c_picareta', name: 'Picareta do Capataz', tier: 3, rule: 'lasca', relic: 'kharzum', desc: 'Golpe de arma que acerta quem está carregando um golpe pesado desmonta a carga: o golpe avisado não sai.' },
  ];
  // O Anel do Imperador é um anel (vai no espaço de anel). O id começa com c_ porque nasceu entre os amuletos, antes de o espaço
  // de anel existir; trocar o id perderia o item dos saves.
  add({ id: 'c_anel', slot: 'ring', tier: 4, name: 'Anel do Imperador', icon: 'ring', rule: 'imperial', blurb: 'Vitórias dão +15% de ouro e +15% de experiência; golpes finais têm brilho dourado.', pm: 1.4, rarity: 'legend' });
  for (const c of charms) add({ id: c.id, slot: 'charm', tier: c.tier, name: c.name, icon: 'charm', rule: c.rule, blurb: c.desc, pm: 1.4, rarity: c.relic ? 'legend' : c.tier >= 4 ? 'legend' : c.tier === 3 ? 'epic' : 'rare', relic: c.relic });

  // ----- consumíveis -----
  const consumables = {
    pot_hp_s: { id: 'pot_hp_s', name: 'Poção de Vida Pequena', icon: 'potion', use: { heal: 0.3 }, pocao: true, price: 25, desc: 'Recupera 30% da vida.' },
    pot_hp_m: { id: 'pot_hp_m', name: 'Poção de Vida', icon: 'potion', use: { heal: 0.5 }, pocao: true, price: 70, desc: 'Recupera 50% da vida.' },
    pot_hp_l: { id: 'pot_hp_l', name: 'Poção de Vida Grande', icon: 'potion', use: { heal: 0.75 }, pocao: true, price: 180, desc: 'Recupera 75% da vida.' },
    pot_mp_s: { id: 'pot_mp_s', name: 'Tônico de Mana', icon: 'mana', use: { mana: 0.5 }, price: 45, desc: 'Recupera 50% da mana.' },
    antidote: { id: 'antidote', name: 'Antídoto', icon: 'drop', use: { cleanse: ['bleed', 'burn', 'slow'] }, price: 35, desc: 'Remove sangramento, queimadura e lentidão.' },
    smoke: { id: 'smoke', name: 'Bomba de Fumaça', icon: 'cloud', use: { status: 'evade', turns: 2 }, price: 55, desc: 'Você se esquiva de tudo por 2 turnos.' },
    scroll_barrier: { id: 'scroll_barrier', name: 'Pergaminho de Barreira', icon: 'scroll', use: { barrier: 0.25 }, price: 90, desc: 'Barreira que absorve 25% da sua vida máxima.' },
    bomb: { id: 'bomb', name: 'Bomba de Pólvora Negra', icon: 'flame', use: { throw: { dmg: 1, status: 'burn', turns: 3, power: 0.08 } }, range: [2, 5], price: 80, desc: 'Arremesso a 2–5 casas: dano fixo de liga e queimadura.' },
  };
  for (const id in consumables) { const c = consumables[id]; c.slot = 'consumable'; c.tier = c.tier || 0; c.rarity = 'common'; c.sell = Math.round(c.price * 0.4); }

  D.rarities = RARITIES; D.rarityNames = RARITY_NAMES; D.rarityIcon = RARITY_ICON; D.tierNames = TIER_NAMES;
  D.weaponClasses = WEAPON_CLASSES; D.ammo = AMMO; D.dryClub = DRY_CLUB;
  /** Pode ir no espaço da arma secundária? Arcos, bestas e as peças únicas da mão secundária (inclusive a cópia de osso de um arco). */
  D.altOk = it => !!it && it.slot === 'weapon' && (it.cls === 'bow' || it.cls === 'xbow' || !!it.alt);
  /** Munição por luta da peça (null = não usa: arma comum ou o Arco do Sopro, que gasta mana). */
  D.ammoOf = it => (it && !it.noAmmo && AMMO[it.cls]) || null;
  D.items = items; D.consumables = consumables; D.weaponDmg = WEAPON_DMG; D.armorBase = ARMOR_BASE;
  D.item = id => items[id] || consumables[id] || null;
})(typeof window !== 'undefined' ? window : globalThis);
