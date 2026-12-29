/* Subregiões — lugares andáveis fora da estrada, cada um com uma regra que não existe em outro canto do jogo. Puro (roda no Node).
 * Pedido do jogador: "Adicione mais 10 subregiões e mais 5 sublinhagens no jogo [...] cada uma com sua particularidade, como
 * cidade dos zumbis onde você só pode comprar itens próprios da cidade se for um zumbi [...] e se você não for todos da cidade
 * te atacam".
 * Onde ficam: duas em cada terra de cidade (o Recife é a exceção: fica atrás do Portão do Cais, na própria Porto) (a 10.200 e a 20.400 passos do portão, nos dois sentidos, longe das paradas das
 * jornadas, do covil e das missões de desbloqueio) e duas na Terra do Meio (a Feira antes da placa, a Necrópole depois dela).
 * Entra-se por uma trilha que sai da estrada; lá dentro é uma cena andável como a floresta e os covis.
 * O que cada uma tem de próprio (as regras moram aqui e em src/game/regionverbs.js; o que se vê e se usa, em src/scenes/region.js):
 *   Vila das Máscaras (costa) — a máscara que você veste na entrada muda como a vila trata você; renome e cartaz não valem lá.
 *   Recife dos Piratas (costa) — só se entra na maré baixa; apostas em duelos com odds; a gruta da maré enche um baú por dia.
 *   Feira da Encruzilhada (meio) — bancas que mudam todo dia, de todas as terras; o preço se pechincha.
 *   Necrópole de Vel-Mor (meio) — só os mortos: quem respira é atacado por todo morador acordado; o mercado só vende a mortos.
 *   Aldeia dos Uivos (bosque) — a lua manda: na cheia o povo vira lobo; na nova vem o mercador de prata.
 *   Vale dos Cogumelos (bosque) — o tempo anda torto ao sair; cogumelos de cor sorteada no dia dão um efeito na próxima luta.
 *   Posto do Gelo (serra) — o calor do corpo acaba longe dos braseiros; tudo se troca por material, não por ouro.
 *   Mosteiro do Juramento (serra) — ninguém corre e ninguém luta; meditar passa o tempo, tira cansaço e ensina.
 *   Vila dos Desterrados (ermo) — sem lei: dá para roubar das bancas; quem é pego vira procurado nas estradas.
 *   Altar do Sol Vermelho (ermo) — de dia o sol queima e só a sombra do obelisco protege; de noite abre o mercado do culto.
 * Estado no save: state.world.regions = { [id]: { day, gone: [morador], did: {...do dia}, v: {...da visita}, ...guardado } }. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {}, RULES = Game.ITEM_RULES;
  const { clamp } = AoB;

  // W: largura do lugar; EXIT: a trilha de volta (à esquerda). NEAR: quão perto da boca, na estrada, para entrar.
  const REG = Game.REGION = { W: 3600, EXIT: 230, NEAR: 150, CITY: [10200, 20400], FEIRA: 26000, NECRO: 35500, WAKE: 150, WAKE_RUN: 300, SEE: 620 };

  // ---------- materiais e peças que só existem nas subregiões ----------
  // Praga: o dano por turno mora no motor (src/game/combat.js, início do turno), junto de sangramento e veneno
  D.statuses.plague = { name: 'Praga', icon: 'skull', kind: 'bad', stack: 3, desc: 'Perde 2% da vida por camada no início de cada turno (até 3 camadas).' };
  Object.assign(D.mats, {
    terra_cova: { id: 'terra_cova', name: 'Terra de Cova', plural: 'Terras de Cova', icon: 'skull', color: '#7a6a52', desc: 'Terra escura das covas da Necrópole de Vel-Mor. Só sai de noite, cavando. O rito do Morto-Vivo pede três.' },
    mascara_osso: { id: 'mascara_osso', name: 'Máscara de Osso', plural: 'Máscaras de Osso', icon: 'mask', color: '#e8dcc0', desc: 'Feita na Vila das Máscaras com osso polido. Vestida na entrada da Necrópole, os mortos acham que você é um deles. Racha quando você sai.' },
    cinza_solar: { id: 'cinza_solar', name: 'Cinza Solar', plural: 'Cinzas Solares', icon: 'flame', color: '#e0703a', desc: 'Cinza quente do braseiro do Altar do Sol Vermelho. O culto vende de noite; o rito da Brasa pede três.' },
    po_fada: { id: 'po_fada', name: 'Pó de Fada', plural: 'Pós de Fada', icon: 'sparkle', color: '#d8a8ff', desc: 'A Fada do Vale dá em troca de seiva. Serve de moeda no Posto do Gelo e na Feira.' },
  });
  // As peças da região não entram nas lojas comuns nem nos espólios (excl): só se compram lá, e algumas só por quem pode.
  const add = it => { it.excl = it.excl || true; it.rarity = it.rarity || (it.tier >= 4 ? 'legend' : it.tier === 3 ? 'epic' : 'rare'); it.sell = Math.round(it.price * 0.4); D.items[it.id] = it; };
  add({ id: 'xc_dente', slot: 'charm', tier: 3, name: 'Dente da Rainha da Cova', icon: 'charm', rule: 'dente_rainha', price: 2600, excl: 'necropole', blurb: 'Golpes que acertam deixam Praga (até 3).' });
  add({ id: 'xr_cova', slot: 'ring', tier: 3, name: 'Anel de Terra de Cova', icon: 'ring', rule: 'anel_cova', price: 2400, excl: 'necropole' });
  add({ id: 'xg_coveiro', slot: 'hands', kind: 'esgrima', tier: 2, name: 'Luvas do Coveiro', icon: 'glove', look: 'leather', art: 'leather', armor: 0, rule: 'maos_cova', price: 1500, excl: 'necropole' });
  add({ id: 'xc_bufao', slot: 'charm', tier: 2, name: 'Máscara do Bufão', icon: 'charm', rule: 'bufao', price: 1300, excl: 'mascaras', blurb: 'O primeiro golpe que você recebe em cada luta erra.' });
  add({ id: 'xc_bussola', slot: 'charm', tier: 2, name: 'Bússola de Contrabando', icon: 'charm', rule: 'bussola', price: 1400, excl: 'recife', blurb: '+15% de ouro por vitória e +1 de alcance no primeiro golpe.' });
  add({ id: 'xr_prata', slot: 'ring', tier: 3, name: 'Anel de Prata Lunar', icon: 'ring', rule: 'prata', price: 2200, excl: 'uivos' });
  add({ id: 'xr_degelo', slot: 'ring', tier: 2, name: 'Anel do Degelo', icon: 'ring', rule: 'degelo', price: 1600, excl: 'gelo' });
  add({ id: 'xc_brasa', slot: 'charm', tier: 3, name: 'Olho do Sol Vermelho', icon: 'charm', rule: 'olho_sol', price: 2500, excl: 'sol', blurb: 'Seus golpes queimam; fogo não pega em você.' });
  const cons = (id, o) => { D.consumables[id] = Object.assign({ id, slot: 'consumable', tier: 0, rarity: 'uncommon', excl: true }, o); D.consumables[id].sell = Math.round(o.price * 0.4); };
  cons('xp_carne', { name: 'Carne em Conserva', icon: 'potion', use: { heal: 0.6, status: 'fury', turns: 2 }, price: 160, excl: 'necropole', desc: 'Cura 60% e dá Fúria por 2 turnos. Para quem não respira, comida de verdade.' });
  cons('xp_rum', { name: 'Rum de Contrabando', icon: 'potion', use: { mana: 0.4, status: 'fury', turns: 2 }, price: 90, excl: 'recife', desc: 'Recupera 40% da mana e dá Fúria por 2 turnos.' });
  cons('xp_gelo', { name: 'Caldo Quente', icon: 'potion', use: { heal: 0.35, cleanse: ['slow'] }, price: 0, excl: 'gelo', desc: 'Cura 35% e tira Lentidão.' });
  cons('xp_sombra', { name: 'Óleo de Sombra', icon: 'drop', use: { status: 'evade', turns: 1, cleanse: ['burn'] }, price: 120, excl: 'sol', desc: 'Esquiva o próximo golpe e apaga a queimadura.' });

  // regras das peças (o motor chama os ganchos: src/game/combat.js)
  const knows = (f, id) => !!(f.linNodes && f.linNodes.includes(id));
  Object.assign(RULES, {
    dente_rainha: { name: 'Dente da Rainha', desc: () => 'Golpes que acertam deixam Praga no alvo (até 3): ela tira 2% da vida dele a cada turno seu.',
      onHit(c) { if (c.dmg > 0 && c.t.hp > 0) c.B.addStatus(c.t, 'plague', 4, { src: c.f }); } },
    anel_cova: { name: 'Terra de Cova', desc: () => 'Uma vez por luta, um golpe que mataria deixa você de pé com 20% da vida. Só funciona em quem já morreu (Morto-Vivo).',
      onLethal(c) { if (c.f.sub !== 'zumbi' || c.f.flags.raised) return 0; c.f.flags.raised = true; c.B.text(c.f.side, 'Levanta da cova!', 'skull'); return Math.round(c.f.d.hpMax * 0.2); } },
    maos_cova: { name: 'Mãos de Cova', desc: () => 'Golpes de arma têm 20% de chance de Enraizar o alvo por 1 turno.',
      onHit(c) { if (c.dmg > 0 && c.skill && (c.skill.id === 'strike' || c.skill.range === 'weapon') && c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'root', 1, { src: c.f }); } },
    bufao: { name: 'Bufão', desc: () => 'O primeiro golpe que você recebe em cada luta erra.', onStart(c) { c.B.addStatus(c.f, 'evade', 1, { src: c.f }); } },
    bussola: { name: 'Rumo Certo', desc: () => '+15% de ouro por vitória e +1 de alcance máximo.', mods: { goldMul: 0.15, rangeMax: 1 } },
    prata: { name: 'Prata Lunar', desc: () => '+30% de dano em criaturas da noite (vampiros, carniçais, lobos, mortos) e em quem carrega a Fera.',
      modDamage(c) { const cr = c.t.creature, s = c.t.sub; return cr === 'vampiro' || cr === 'carnical' || cr === 'afogado' || cr === 'vulto' || cr === 'lobo' || cr === 'morto' || s === 'fera' || s === 'zumbi' ? 1.3 : 1; } },
    degelo: { name: 'Degelo', desc: () => 'Lentidão não pega em você e cada luta começa com 6% da vida em Barreira.', immune: ['slow'], onStart(c) { c.B.addBarrier(c.f, 0.06); } },
    olho_sol: { name: 'Olho do Sol', desc: () => 'Golpes que acertam queimam o alvo (2 turnos); Queimadura não pega em você.', immune: ['burn'],
      onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.4)) c.B.addStatus(c.t, 'burn', 2, { src: c.f, power: 0.03 }); } },
  });

  // ---------- as dez subregiões ----------
  // places: o que há lá dentro, da esquerda para a direita (kind diz o que acontece ao usar; art diz o desenho).
  // pop: quantos moradores; kit: como eles são (pele, roupa, armas, nomes, falas). lv: nível sugerido (aparece na placa da estrada).
  D.regions = {
    mascaras: { id: 'mascaras', name: 'Vila das Máscaras', land: 'costa', side: 'city', at: REG.CITY[0], icon: 'mask', color: '#d0507a', lv: 6, W: 3400,
      rule: { name: 'Rosto emprestado', icon: 'mask', text: 'Ninguém mostra o rosto. A máscara que você veste na entrada muda como a vila trata você; renome e cartaz de procurado não valem aqui.' },
      sign: 'Lanternas coloridas e música de flauta. Uma placa pintada: "Deixe seu rosto na porta."',
      pal: { skyTop: '#2a4a78', skyMid: '#a8b8c8', skyLow: '#f2d8a8', night: '#0a1020', far: '#5a6a88', mid: '#7a5a6a', ground: '#c8b088', accent: '#d0507a' },
      music: 'plaza_porto', amb: { amb_sea: 0.1, amb_crowd: 0.06 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'arch_lantern' }, { id: 'rack', x: 700, kind: 'masks', art: 'mask_rack', name: 'Varal de Máscaras', icon: 'mask', verb: 'Trocar de máscara' },
        { id: 'shop', x: 1350, kind: 'shop', shop: 'mascareiro', art: 'stall_mask', name: 'Ateliê do Mascareiro', icon: 'bag', verb: 'Comprar' },
        { id: 'oracle', x: 2000, kind: 'oracle', art: 'tent_oracle', name: 'Tenda do Adivinho', icon: 'eye', verb: 'Ouvir' },
        { id: 'stage', x: 2800, kind: 'stage', art: 'stage', name: 'Palco dos Mascarados', icon: 'mask', verb: 'Subir ao palco' }],
      pop: 6, kit: 'mascarado' },
    recife: { id: 'recife', name: 'Recife dos Piratas', land: 'costa', side: 'plaza', at: REG.CITY[1], icon: 'wave', color: '#3a8aa8', lv: 12, W: 3400,
      rule: { name: 'A maré manda', icon: 'wave', text: 'O caminho de pedra só aparece na maré baixa. Com a maré alta, sair custa o barqueiro. Os capitães apostam em duelos.' },
      sign: 'Um caminho de pedras some no mar. Lá na ponta, mastros e uma bandeira preta.',
      pal: { skyTop: '#1e5a8a', skyMid: '#8ac0d0', skyLow: '#f0e0b0', night: '#06121e', far: '#3a6a88', mid: '#4a5a5a', ground: '#d8c08a', accent: '#3a8aa8' },
      music: 'plaza_porto', amb: { amb_sea: 0.22, amb_wind: 0.06 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'causeway' }, { id: 'tidecave', x: 1000, kind: 'tidecave', art: 'tide_cave', name: 'Gruta da Maré', icon: 'bag', verb: 'Entrar na gruta' },
        { id: 'wager', x: 1800, kind: 'wager', art: 'tavern_ship', name: 'Mesa dos Capitães', icon: 'coin', verb: 'Apostar' },
        { id: 'shop', x: 2500, kind: 'shop', shop: 'contrabando', art: 'stall_crates', name: 'Contrabando', icon: 'bag', verb: 'Comprar' },
        { id: 'ship', x: 3150, kind: 'deco', art: 'pirate_ship' }],
      pop: 5, kit: 'pirata' },
    feira: { id: 'feira', name: 'Feira da Encruzilhada', land: 'campos', side: 'mid', at: REG.FEIRA, icon: 'coin', color: '#e0a83a', lv: 1, W: 3600,
      rule: { name: 'Tudo se pechincha', icon: 'coin', text: 'Quatro bancas de terras diferentes, que mudam todo dia. O preço da placa é só o começo: ofereça menos, mas não abuse da paciência.' },
      sign: 'Toldos listrados e cheiro de pão. Uma placa: "Feira de todos os caminhos — hoje e todo dia."',
      pal: { skyTop: '#3a6aa0', skyMid: '#b8d0d8', skyLow: '#f6e2a8', night: '#0a1424', far: '#7a9a6a', mid: '#8a7a4a', ground: '#c8a868', accent: '#e0a83a' },
      music: 'plaza_porto', amb: { amb_crowd: 0.12, amb_wind: 0.04 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'arch_banner' }, { id: 's0', x: 800, kind: 'stall', slot: 0, art: 'stall' }, { id: 's1', x: 1400, kind: 'stall', slot: 1, art: 'stall' },
        { id: 's2', x: 2000, kind: 'stall', slot: 2, art: 'stall' }, { id: 's3', x: 2600, kind: 'stall', slot: 3, art: 'stall' },
        { id: 'cambio', x: 3200, kind: 'shop', shop: 'cambio', art: 'tent_exchange', name: 'Banca do Cambista', icon: 'coin', verb: 'Trocar' }],
      pop: 6, kit: 'feirante' },
    necropole: { id: 'necropole', name: 'Necrópole de Vel-Mor', land: 'campos', side: 'mid', at: REG.NECRO, route: 'kharzum', icon: 'skull', color: '#8fae7a', lv: 18, W: 3600,
      rule: { name: 'Só os mortos', icon: 'skull', text: 'Quem respira não é bem-vindo: todo morador acordado parte para cima (e golpeia primeiro). De dia, três dormem nas covas; de noite, todos andam. O mercado só vende a mortos.' },
      sign: 'Um portão de ferro torto entre ciprestes secos. Na grade, alguém pendurou um aviso: "Vivos, voltem."',
      pal: { skyTop: '#2a3a3a', skyMid: '#7a8a7a', skyLow: '#c8c0a0', night: '#05080a', far: '#3a4a44', mid: '#4a5048', ground: '#6a6a58', accent: '#8fae7a' },
      music: 'forest_night', amb: { amb_wind: 0.14 }, dark: 0.18,
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'gate_iron' }, { id: 'g0', x: 900, kind: 'grave', slot: 0, art: 'grave', name: 'Cova', icon: 'skull', verb: 'Cavar' },
        { id: 'g1', x: 1300, kind: 'grave', slot: 1, art: 'grave', name: 'Cova', icon: 'skull', verb: 'Cavar' },
        { id: 'shop', x: 1850, kind: 'shop', shop: 'mortos', art: 'mausoleum', name: 'Mercado dos Mortos', icon: 'bag', verb: 'Comprar' },
        { id: 'g2', x: 2450, kind: 'grave', slot: 2, art: 'grave', name: 'Cova', icon: 'skull', verb: 'Cavar' },
        // a cripta do Rei da Cova (src/game/king.js): a tampa só abre de noite, para quem ele quer ver
        { id: 'king', x: 2790, kind: 'king', art: 'crypt_king', name: 'Cripta do Rei', icon: 'crown', verb: 'Bater na tampa' },
        { id: 'rite', x: 3150, kind: 'rite', sub: 'zumbi', art: 'crypt_queen', name: 'Trono da Rainha da Cova', icon: 'crown', verb: 'Pedir o rito' }],
      pop: 5, kit: 'morto' },
    uivos: { id: 'uivos', name: 'Aldeia dos Uivos', land: 'bosque', side: 'city', at: REG.CITY[0], icon: 'moon', color: '#c8b86a', lv: 14, W: 3400,
      rule: { name: 'A lua manda', icon: 'moon', text: 'Um ciclo de oito dias. Na lua cheia, de noite, os aldeões viram lobos e atacam qualquer um. Na lua nova, um mercador de prata dorme na aldeia.' },
      sign: 'Casas de toras atrás de uma paliçada alta. Garras de lobo pregadas no portão.',
      pal: { skyTop: '#22466a', skyMid: '#8ab0a8', skyLow: '#e8d8a0', night: '#060e18', far: '#2e4a34', mid: '#3e5a3a', ground: '#7a6a48', accent: '#c8b86a' },
      music: 'forest_day', amb: { amb_wind: 0.08, amb_birds: 0.06 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'palisade_gate' }, { id: 'elder', x: 800, kind: 'elder', art: 'hut_elder', name: 'Cabana da Anciã', icon: 'moon', verb: 'Perguntar da lua' },
        { id: 'shop', x: 1450, kind: 'shop', shop: 'cabana', art: 'hut_lodge', name: 'Casa dos Caçadores', icon: 'bag', verb: 'Comprar' },
        { id: 'silver', x: 2100, kind: 'shop', shop: 'prata', art: 'wagon_silver', name: 'Carroça do Prateiro', icon: 'ring', verb: 'Comprar prata' },
        { id: 'rite', x: 2950, kind: 'rite', sub: 'fera', art: 'stone_circle', name: 'Círculo da Lua', icon: 'moon', verb: 'Uivar para a lua' }],
      pop: 5, kit: 'aldeao' },
    cogumelos: { id: 'cogumelos', name: 'Vale dos Cogumelos', land: 'bosque', side: 'city', at: REG.CITY[1], icon: 'shroom', color: '#b06ad0', lv: 8, W: 3400,
      rule: { name: 'Tempo torto', icon: 'hourglass', text: 'Quem sai do vale descobre que passaram horas (de 1 a 8, o vale decide). As cores dos cogumelos mudam todo dia, e cada cor faz uma coisa na próxima luta.' },
      sign: 'A trilha desce para uma névoa colorida. O ar cheira a terra molhada e a doce.',
      pal: { skyTop: '#3a3a6a', skyMid: '#a89ac0', skyLow: '#f0c8d8', night: '#0c0818', far: '#4a3a5a', mid: '#3a4a3a', ground: '#5a5a3a', accent: '#b06ad0' },
      music: 'forest_night', amb: { amb_wind: 0.05, amb_birds: 0.04 }, dark: 0.12,
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'arch_roots' }, { id: 'm0', x: 800, kind: 'shroom', slot: 0, art: 'shrooms', name: 'Cogumelos', icon: 'shroom', verb: 'Examinar' },
        { id: 'm1', x: 1350, kind: 'shroom', slot: 1, art: 'shrooms', name: 'Cogumelos', icon: 'shroom', verb: 'Examinar' },
        { id: 'still', x: 1680, kind: 'still', art: 'still', name: 'Destilaria do Vale', icon: 'potion', verb: 'Destilar' },
        { id: 'm2', x: 2000, kind: 'shroom', slot: 2, art: 'shrooms', name: 'Cogumelos', icon: 'shroom', verb: 'Examinar' },
        { id: 'm3', x: 2550, kind: 'shroom', slot: 3, art: 'shrooms', name: 'Cogumelos', icon: 'shroom', verb: 'Examinar' },
        { id: 'fairy', x: 3100, kind: 'fairy', art: 'fairy_ring', name: 'Anel das Fadas', icon: 'sparkle', verb: 'Chamar a fada' }],
      pop: 3, kit: 'coletor' },
    gelo: { id: 'gelo', name: 'Posto do Gelo', land: 'serra', side: 'city', at: REG.CITY[0], icon: 'snow', color: '#8ac8e8', lv: 10, W: 3400,
      rule: { name: 'Frio que morde', icon: 'snow', text: 'Longe dos braseiros o calor do corpo acaba, e o frio come a vida. Lutas aqui começam com os dois lentos. Ninguém aceita ouro: tudo é troca por material.' },
      sign: 'Uma trilha de gelo sobe até cabanas cobertas de neve, com fumaça saindo das chaminés.',
      pal: { skyTop: '#4a6a90', skyMid: '#c0d4e0', skyLow: '#eef2f4', night: '#0a1220', far: '#8aa0b8', mid: '#aab8c4', ground: '#e8eef2', accent: '#8ac8e8' },
      music: 'forest_day', amb: { amb_wind: 0.22 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'ice_gate' }, { id: 'b0', x: 700, kind: 'brazier', art: 'brazier', name: 'Braseiro', icon: 'flame', verb: 'Aquecer' },
        { id: 'b1', x: 1450, kind: 'brazier', art: 'brazier', name: 'Braseiro', icon: 'flame', verb: 'Aquecer' },
        { id: 'barter', x: 1900, kind: 'shop', shop: 'escambo', art: 'cabin_trapper', name: 'Cabana do Peleteiro', icon: 'swap', verb: 'Trocar' },
        { id: 'b2', x: 2400, kind: 'brazier', art: 'brazier', name: 'Braseiro', icon: 'flame', verb: 'Aquecer' },
        { id: 'chest', x: 2850, kind: 'icechest', art: 'ice_chest', name: 'Baú no Gelo', icon: 'bag', verb: 'Quebrar o gelo' },
        { id: 'b3', x: 3150, kind: 'brazier', art: 'brazier', name: 'Braseiro', icon: 'flame', verb: 'Aquecer' }],
      pop: 4, kit: 'nortista' },
    mosteiro: { id: 'mosteiro', name: 'Mosteiro do Juramento', land: 'serra', side: 'city', at: REG.CITY[1], icon: 'bell', color: '#e0b86a', lv: 1, W: 4100,
      rule: { name: 'Voto de calma', icon: 'bell', text: 'Aqui ninguém corre e ninguém luta. Meditar passa 4 horas, tira um cansaço e ensina (uma vez por dia). Aqui se faz o Juramento, o caminho de quem anda: a devoção vale o dobro dentro dos muros.' },
      sign: 'Escadas de pedra sobem acima das nuvens até o mosteiro. Um sino grande balança no vento.',
      pal: { skyTop: '#3a5a88', skyMid: '#9fc0d8', skyLow: '#f6dcb4', night: '#0a1020', far: '#8c9cb8', mid: '#6e7688', ground: '#bfae94', accent: '#e0b86a' },
      music: 'forest_day', amb: { amb_wind: 0.12 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'mo_gate' }, { id: 'bell', x: 900, kind: 'bell', art: 'mo_bell', name: 'Sino da Aurora', icon: 'bell', verb: 'Tocar o sino' },
        { id: 'hall', x: 1650, kind: 'meditate', art: 'mo_hall', name: 'Salão do Silêncio', icon: 'sleep', verb: 'Meditar' },
        { id: 'well', x: 2380, kind: 'offering', art: 'mo_well', name: 'Poço das Oferendas', icon: 'drop', verb: 'Oferecer' },
        { id: 'abbot', x: 3050, kind: 'abbot', art: 'mo_abbot', name: 'Cadeira do Abade', icon: 'book', verb: 'Falar com o abade' },
        { id: 'door', x: 3780, kind: 'threshold', art: 'mo_door', name: 'Porta sem Chave', icon: 'gate', verb: 'Atravessar' }],
      pop: 4, kit: 'monge', calm: true },
    desterrados: { id: 'desterrados', name: 'Vila dos Desterrados', land: 'ermo', side: 'city', at: REG.CITY[0], icon: 'hand', color: '#c8603a', lv: 9, W: 3400,
      rule: { name: 'Sem lei', icon: 'hand', text: 'Aqui não há guarda: dá para roubar das bancas. Quem é pego apanha (o dono golpeia primeiro) e vira procurado: caçadores de recompensa vão atrás de você nas estradas.' },
      sign: 'Barracos de tábua e lona, uma forca vazia na entrada. Ninguém pergunta seu nome.',
      pal: { skyTop: '#6a4a3a', skyMid: '#d8a878', skyLow: '#f4d8a0', night: '#120a06', far: '#8a5a3a', mid: '#7a4a30', ground: '#c89a68', accent: '#c8603a' },
      music: 'plaza_gorkhal', amb: { amb_wind: 0.14, amb_crowd: 0.05 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'gallows_gate' }, { id: 't0', x: 800, kind: 'steal', slot: 0, art: 'stall_loot', name: 'Banca de Quinquilharias', icon: 'hand', verb: 'Roubar' },
        { id: 't1', x: 1350, kind: 'steal', slot: 1, art: 'stall_loot', name: 'Banca de Armas Velhas', icon: 'hand', verb: 'Roubar' },
        { id: 't2', x: 1900, kind: 'steal', slot: 2, art: 'stall_loot', name: 'Banca de Poções', icon: 'hand', verb: 'Roubar' },
        { id: 'fence', x: 2500, kind: 'shop', shop: 'receptador', art: 'shack_fence', name: 'Receptador', icon: 'coin', verb: 'Negociar' },
        { id: 'board', x: 3050, kind: 'bounty', art: 'board_wanted', name: 'Mural dos Procurados', icon: 'scroll', verb: 'Ler o mural' }],
      pop: 6, kit: 'desterrado' },
    sol: { id: 'sol', name: 'Altar do Sol Vermelho', land: 'ermo', side: 'city', at: REG.CITY[1], icon: 'sun', color: '#e0503a', lv: 16, W: 3400,
      rule: { name: 'Sol que queima', icon: 'sun', text: 'De dia o calor sobe a cada passo fora da sombra do obelisco (a sombra anda com a hora). No máximo, o sol come a vida. De noite o culto abre o mercado.' },
      sign: 'Areia vermelha até um obelisco preto no meio do nada. No topo, um disco de cobre que reflete o sol.',
      pal: { skyTop: '#8a4a2a', skyMid: '#f0a868', skyLow: '#fce0a0', night: '#140806', far: '#a85a38', mid: '#904a30', ground: '#d89a60', accent: '#e0503a' },
      music: 'plaza_gorkhal', amb: { amb_wind: 0.18 },
      places: [{ id: 'exit', x: 230, kind: 'exit', art: 'arch_sun' }, { id: 'well', x: 800, kind: 'well', art: 'well', name: 'Poço', icon: 'drop', verb: 'Beber água' },
        { id: 'obelisk', x: 1700, kind: 'obelisk', art: 'obelisk', name: 'Obelisco', icon: 'sun' },
        { id: 'shop', x: 2450, kind: 'shop', shop: 'culto', art: 'tent_cult', name: 'Mercado do Culto', icon: 'flame', verb: 'Comprar' },
        { id: 'rite', x: 3100, kind: 'rite', sub: 'brasa', art: 'altar_sun', name: 'Altar do Sol', icon: 'sun', verb: 'Deitar no altar' }],
      pop: 4, kit: 'cultista' },
  };
  D.regionOrder = ['mascaras', 'recife', 'feira', 'necropole', 'uivos', 'cogumelos', 'gelo', 'mosteiro', 'desterrados', 'sol'];
  for (const id of D.regionOrder) { const R = D.regions[id]; R.place = id2 => R.places.find(p => p.id === id2); R.W = R.W || REG.W; }

  // ---------- onde ficam na estrada ----------
  /** As bocas das subregiões nesta viagem: [{ id, x }]. As da cidade de saída a `at` do portão; as da chegada, espelhadas. */
  Game.regionSpots = function (from, to) {
    const LEN = Game.ROAD.LEN, a = D.cityBiome[from], b = to ? D.cityBiome[to] : null, out = [];
    for (const id of D.regionOrder) {
      const R = D.regions[id];
      if (R.side === 'plaza') continue;      // o Recife fica no Portão do Cais de Porto (src/scenes/plaza.js), fora da estrada
      if (R.side === 'city') { if (R.land === a) out.push({ id, x: R.at }); if (b && R.land === b && b !== a) out.push({ id, x: LEN - R.at }); }
      else if (id === 'feira') out.push({ id, x: R.at });
      else if (to && (!R.route || R.route === from || R.route === to)) out.push({ id, x: R.at });   // a Necrópole fica depois da placa, só na estrada da sua rota: as outras cidades não passam por ela
    }
    return out.sort((p, q) => p.x - q.x);
  };

  // ---------- estado ----------
  const store = state => (state.world.regions = state.world.regions || {});
  /** O estado do lugar, com o que é do dia zerado quando o dia vira (moradores vencidos voltam, covas enchem de novo...). */
  Game.regionState = function (state, id) {
    const all = store(state), day = state.world.day; let rs = all[id];
    if (!rs) rs = all[id] = { day, gone: [], did: {}, v: {} };
    if (rs.day !== day) { rs.day = day; rs.gone = []; rs.did = {}; }
    rs.v = rs.v || {}; return rs;
  };
  const night = state => Game.nightKey(state) !== null;
  /** Primeira visita conta para o guia e o mapa (descoberto). */
  Game.regionEnter = function (state, id) { const rs = Game.regionState(state, id); rs.seen = 1; const disc = Game.side ? Game.side(state).disc : null; if (disc && !disc.includes('region:' + id)) disc.push('region:' + id); return rs; };
  /** Saiu: o que era só desta visita (máscara vestida, calor do corpo...) acaba. A Máscara de Osso racha aqui. */
  Game.regionLeave = function (state, id) { const rs = Game.regionState(state, id); const v = rs.v; rs.v = {}; return v; };

  // ---------- moradores ----------
  const SK = () => Game.FIGHT_KIT;
  const tintOf = (r, a) => r.pick(a);
  // Kit de cada lugar: povo, armas, roupa, nomes próprios e falas. role: 'calm' (anda e conversa) por padrão; a regra do lugar decide
  // quem ataca. Sem focinho nem pelo em ninguém (pedido do jogador): o lobo é olho amarelo, garra e cabelo desgrenhado.
  D.regionKits = {
    mascarado: { origins: ['humano', 'humano', 'elfo'], weapons: ['dagger', 'sword', 'spear'], tint: ['#7a2a4a', '#2a4a7a', '#7a5a2a', '#3a6a4a'], title: 'Mascarado|Mascarada', mask: true,
      lines: ['Bonita máscara. Combina com o que você não é.', 'Aqui eu posso ser qualquer um. Hoje sou rico.', 'Shh. Ninguém tem nome nesta vila.', 'Já viu o palco? Os Touros brigam por nada.'] },
    pirata: { origins: ['humano', 'orc', 'humano'], weapons: ['sword', 'dagger', 'axe'], tint: ['#2a3a5a', '#5a2a2a', '#3a4a3a'], title: 'Pirata|Pirata',
      lines: ['A maré sobe às pressas por aqui. Fique de olho.', 'O capitão aposta em tudo. Até no tempo.', 'Rum, ouro e mar. Nessa ordem.', 'Se a maré pegar você, o barqueiro cobra dobrado.'] },
    feirante: { origins: ['humano', 'anao', 'elfo', 'orc'], weapons: ['sword', 'dagger', 'hammer'], tint: ['#8a6a3a', '#5a7a4a', '#7a4a3a', '#4a5a7a'], title: 'Feirante|Feirante',
      lines: ['Viu a banca dos anões? Hoje tem coisa boa.', 'Pechinchar é arte. Ofereça pouco, mas não insulte.', 'Cada dia a feira é outra. Amanhã eu volto.', 'Dizem que o cambista troca até pó de fada.'] },
    morto: { origins: ['humano', 'orc', 'elfo'], weapons: ['fist', 'axe', 'dagger'], tint: ['#4a4a3a', '#3a3a34', '#4a4030'], title: 'Morador da Cova|Moradora da Cova', skins: ['#9aa58a', '#8e9a80', '#a3a993'], eyes: 'ghoul', creature: 'morto',
      lines: ['Você... respira.', 'Vivo. Cheiro de vivo.', 'Quente demais. Vai esfriar.', 'Aqui ninguém sai do jeito que entrou.'], deadLines: ['Mais um de nós. Bem-vindo à terra.', 'A Rainha gosta de você.', 'Frio bom hoje, não?', 'O mercado tem carne nova.'] },
    aldeao: { origins: ['humano', 'elfo', 'humano'], weapons: ['axe', 'spear', 'dagger'], tint: ['#5a4a30', '#4a3a2a', '#6a5a3a'], title: 'Aldeão|Aldeã',
      lines: ['Conte as noites. Na oitava a lua enche.', 'Não ande aqui na lua cheia, forasteiro.', 'A anciã sabe o dia da lua melhor que ninguém.', 'O prateiro só aparece quando a lua some.'],
      wolf: { title: 'Lobo da Lua|Loba da Lua', lines: ['GRRRAAH!', 'Carne... quente...', 'A lua... manda...'] } },
    coletor: { origins: ['elfo', 'elfo', 'humano'], weapons: ['dagger', 'staff', 'bow'], tint: ['#5a3a6a', '#3a5a4a', '#6a4a5a'], title: 'Coletor|Coletora',
      lines: ['Coma devagar. Uma cor por vez.', 'Ontem o roxo me deu força. Hoje? Quem sabe.', 'A fada gosta de seiva. Muito.', 'Já perdi um dia inteiro aqui. Pareceu uma hora.'] },
    nortista: { origins: ['anao', 'anao', 'humano'], weapons: ['hammer', 'axe', 'spear'], tint: ['#6a5a4a', '#5a4a3a', '#4a5a6a'], title: 'Nortista|Nortista',
      lines: ['Fique perto do fogo. O frio não perdoa.', 'Ouro? Ouro não esquenta ninguém.', 'O baú no gelo? Só quebra quem está quente.', 'Lutar aqui é devagar. O sangue gela.'] },
    monge: { origins: ['humano', 'anao', 'elfo'], weapons: ['staff', 'fist', 'spear'], tint: ['#c8902a', '#a87a2a', '#b8a070'], title: 'Monge|Monja', bald: true, robes: ['#c8702a', '#a8382a', '#b8862a'],
      lines: ['Devagar. Aqui ninguém corre.', 'O sino da aurora acorda a alma.', 'Quem medita, aprende sem lutar.', 'O juramento aceita qualquer sangue. Só pede constância.', 'Uns sobem meditando. Outros pagam no poço. A porta é a mesma.'] },
    desterrado: { origins: ['orc', 'humano', 'orc'], weapons: ['dagger', 'axe', 'sword'], tint: ['#4a3a2a', '#3a2a2a', '#5a4a3a'], title: 'Desterrado|Desterrada',
      lines: ['Aqui ninguém pergunta. Ninguém conta.', 'Olho nas bancas. Os donos dormem pouco.', 'O receptador compra qualquer coisa.', 'Seu nome não está no mural. Ainda.'] },
    cultista: { origins: ['humano', 'orc', 'elfo'], weapons: ['staff', 'dagger', 'spear'], tint: ['#8a2a1a', '#a83a2a', '#6a1a10'], title: 'Peregrino do Sol|Peregrina do Sol',
      lines: ['Fique na sombra do obelisco, irmão.', 'O sol vermelho limpa quem aguenta.', 'De noite, o mercado abre para os fiéis.', 'Ao meio-dia o altar fala.'] },
  };
  /** Os moradores do lugar hoje (mesma semente e mesmo dia → as mesmas pessoas, nos mesmos cantos). */
  Game.regionCast = function (state, id) {
    const R = D.regions[id], K = D.regionKits[R.kit], r = AoB.makeRng((AoB.hashStr(`${state.seed}|${state.world.day}|reg|${id}`) >>> 0) || 1), out = [];
    const span = (R.W - 700) / R.pop;
    for (let i = 0; i < R.pop; i++) {
      const origin = r.pick(K.origins), sex = r.chance(0.4) ? 'f' : 'm', cls = r.pick(K.weapons), N = SK().NAMES[origin][sex];
      const look = { sex, skin: K.skins ? r.pick(K.skins) : r.pick(D.npcSkins[origin]), hair: K.bald ? '#3a2a1a' : r.pick(D.looks.hair), tint: tintOf(r, K.tint), plume: '#3a2a22',
        ...Game.npcHair(r, sex, origin, origin === 'anao'), scale: +r.float(0.96, 1.06).toFixed(3) };
      if (K.eyes) look.eyes = K.eyes; if (K.bald) look.hairStyle = 0; if (K.mask) look.mask = r.pick(['raposa', 'corvo', 'touro', 'lua']);
      if (K.robes) look.robe = { c: K.robes[i % K.robes.length], m: '#7a241e', g: '#e8c86a' };      // túnica de monge (antes andavam de tanga)
      out.push({ i, origin, sex, cls, look, name: r.pick(N), line: r.pick(K.lines), home: Math.round(560 + span * (i + 0.5) + r.float(-span * 0.25, span * 0.25)), roam: Math.round(span * 0.4) });
    }
    return out;
  };
  /** Quem desse elenco está acordado agora (a Necrópole de dia deixa três dormindo nas covas). */
  Game.regionAwake = function (state, id, res) {
    if (id !== 'necropole') return true;
    return night(state) || res.i < 2;
  };
  /** O herói conta como morto? (vertente Morto-Vivo, ou a Máscara de Osso vestida nesta visita) */
  Game.regionDead = function (state) { const rs = (state.world.regions || {}).necropole; return state.hero.sub === 'zumbi' || !!(rs && rs.v && rs.v.bone); };
  /** A fase da lua (src/game/regionverbs.js) define se a aldeia vira lobo; a Necrópole, se você respira. */
  Game.regionHostile = function (state, id, res) {
    const rs = Game.regionState(state, id); if (rs.gone.includes(res.i)) return false;
    if (id === 'necropole') return !Game.regionDead(state);
    if (id === 'uivos') return Game.wolfNight ? Game.wolfNight(state) && state.hero.sub !== 'fera' : false;   // a Fera é da matilha
    if (id === 'desterrados') return !!(rs.v.caught && rs.v.caught.includes(res.i));
    if (id === 'sol') return night(state) && state.hero.lineage === 'luz' && res.i >= 2;    // o culto não tolera quem carrega a Vigília
    if (id === 'gelo') return night(state) && res.i === 0 && !rs.v.paid;                   // o saqueador da noite (só um)
    return false;
  };

  /** Duelo de dia no Altar, enquanto houver pedido aceito que pede vitória lá ("Calor Sem Fim"). Sem ele só a Vigília, de noite,
   *  tinha com quem lutar no Altar, e o pedido não fechava para mais ninguém. Devolve o peregrino i como oponente, ou null. */
  Game.sunDuel = function (state, i) {
    if (!Game.sunOn(state) || Game.regionState(state, 'sol').gone.includes(i)) return null;
    const wants = Object.keys(state.world.cq || {}).some(id => { const S = Game.cqStep(state, id); return !!S && S.on === 'win' && !!S.f && S.f.region === 'sol' && !S.f.role; });
    return wants ? Game.regionFoe(state, 'sol', i, 'duel', { tag: '_sol', line: 'Aqui se luta com o sol por cima. Ele não torce por ninguém.', intro: 'Os peregrinos abrem uma roda na areia vermelha.' }) : null;
  };

  // ---------- quem luta ----------
  // FOE: os moradores são gente comum do lugar (um pouco mais fracos que o salteador de estrada, que vem treinado); quem vem
  // correndo golpeia primeiro (charged). O lobo da lua e o morto batem mais; o dono da banca roubada defende o que é dele.
  const FOE = { morto: { hp: 1.0, dm: 1.0, xp: 0.85, gold: 0.5 }, wolf: { hp: 1.05, dm: 1.08, xp: 0.95, gold: 0.4 }, guard: { hp: 1.0, dm: 1.0, xp: 0.7, gold: 0.6 },
    duel: { hp: 1.0, dm: 1.0, xp: 0.9, gold: 0.9 }, wager: { hp: 1.1, dm: 1.05, xp: 1.0, gold: 0 }, cult: { hp: 1.0, dm: 1.02, xp: 0.85, gold: 0.6 }, raider: { hp: 0.95, dm: 1.0, xp: 0.8, gold: 0.8 },
    hunter: { hp: 1.0, dm: 1.0, xp: 0.8, gold: 0.7 } };
  REG.FOE = FOE;
  /** O morador i como oponente. role: morto | wolf | guard | duel | wager | cult | raider. o: { lv, tag, charged, name, title, line }. */
  Game.regionFoe = function (state, id, i, role, o = {}) {
    const R = D.regions[id], K = D.regionKits[R.kit], cast = Game.regionCast(state, id), res = cast[i % cast.length], P = FOE[role] || FOE.guard, hero = state.hero;
    const level = clamp(hero.level + (o.lv || 0), 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14), kit = SK();
    const wolf = role === 'wolf', cls = wolf ? 'fist' : res.cls, look = Object.assign({}, res.look);
    if (wolf) { look.eyes = 'wolf'; look.hairStyle = 3; look.tint = '#2a2018'; }
    const title = o.title || D.forSex(wolf ? K.wolf.title : K.title, res.sex);
    const lines = wolf ? K.wolf.lines : K.lines;
    const def = { id: `rg_${id}_${state.world.day}_${i}${o.tag || ''}`, quick: true, region: id, ri: i, role, place: 'road', biome: R.land, league: tier, level,
      name: o.name || res.name, title, origin: res.origin, creature: wolf ? 'lobo' : K.creature || null,
      weapon: `w_${cls}_${tier}`, body: `b_${cls === 'staff' || cls === 'dagger' || cls === 'bow' ? 'light' : 'medium'}_${tier}`, offhand: null, head: null,
      profile: Object.assign({}, kit.PROFILE[cls]), skills: kit.SKILLS[cls].slice(), ai: wolf ? 'bruto' : kit.AI_OF[cls],
      hpMul: +(P.hp * (1 + 0.08 * ramp)).toFixed(2), dmgMul: +(P.dm * (1 + 0.05 * ramp)).toFixed(2), look, quickGold: P.gold, quickXp: P.xp,
      line: o.line || lines[(i + state.world.day) % lines.length], intro: o.intro, defeat: o.defeat, charged: o.charged || undefined, noPenalty: role === 'duel' || role === 'wager' || undefined,
      regionRule: id === 'gelo' ? 'gelo' : undefined, wagerStake: o.stake };
    // o morto da Necrópole carrega a árvore do Morto-Vivo, sorteada pela identidade do morador (não pelo dia): o mesmo vizinho de
    // cova tem sempre a mesma fileira favorita, e a árvore só cresce com o nível (src/game/sublineages.js)
    return role === 'morto' && Game.foeTree ? Game.foeTree(state, def, 'zumbi', `rg_${id}_${i}`) : def;
  };
  // as criaturas novas: o morto da Necrópole e o lobo da lua (fracos ao fogo e à prata/sagrado)
  D.weakness.morto = ['fogo', 'sagrado']; D.weakness.lobo = ['sagrado'];
  // o lobo rasga (sangramento) e o morto passa a Praga (a mesma da vertente Morto-Vivo: src/game/sublineages.js)
  RULES.cr_lobo = { name: 'Garras da Lua', desc: () => 'Golpes que acertam têm 35% de chance de abrir Sangramento.',
    onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.35)) c.B.addStatus(c.t, 'bleed', 2, { src: c.f, power: 0.03 }); } };
  RULES.cr_morto = { name: 'Mordida da Cova', desc: () => 'Golpes que acertam têm 40% de chance de deixar Praga.',
    // quem tem a árvore do Morto-Vivo já passa Praga pela regra da vertente (35%): as duas juntas dobrariam a chance
    onHit(c) { if (c.f.sub !== 'zumbi' && c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.4)) c.B.addStatus(c.t, 'plague', 4, { src: c.f }); } };
  /** Venceu um morador: some até amanhã (a Necrópole e a aldeia esvaziam aos poucos). */
  Game.regionWin = function (state, foe) {
    if (!foe || !(foe.region || foe.bounty)) return null; const out = {};
    if (!foe.region) return Object.assign(out, Game.regionWinVerb ? Game.regionWinVerb(state, foe) : {});      // caçador de recompensa (na estrada)
    const rs = Game.regionState(state, foe.region);
    if (foe.ri != null && !rs.gone.includes(foe.ri) && foe.role !== 'wager' && foe.role !== 'duel') rs.gone.push(foe.ri);
    if (foe.role === 'morto' && Game.addMat) { const n = 1; Game.addMat(state.hero, 'terra_cova', n); out.mats = { terra_cova: n }; }
    // porta 1 do Rei da Cova (src/game/king.js): o vivo que derruba 3 mortos na mesma noite o chama
    if (foe.role === 'morto' && Game.kingKill) { const kk = Game.kingKill(state); if (kk) out.king = kk; }
    if (foe.role === 'cult' && Game.addMat) { Game.addMat(state.hero, 'cinza_solar', 1); out.mats = { cinza_solar: 1 }; }
    if (foe.role === 'guard' && rs.v.caught) rs.v.caught = rs.v.caught.filter(x => x !== foe.ri);
    if (Game.regionWinVerb) Object.assign(out, Game.regionWinVerb(state, foe) || {});
    return out;
  };
  Game.regionLose = function (state, foe) { if (foe && (foe.region || foe.bounty) && Game.regionLoseVerb) return Game.regionLoseVerb(state, foe); return null; };
  /** A regra do lugar vale para os dois lados (Posto do Gelo: começam lentos). A cena de luta chama, como no covil. */
  RULES.rgr_gelo = { name: 'Frio que morde', desc: () => 'No Posto do Gelo, as lutas começam com os dois Lentos por 2 turnos.',
    onStart(c) { const B = c.B, o = B.p === c.f ? B.e : B.p; B.addStatus(c.f, 'slow', 2, { src: o }); B.addStatus(o, 'slow', 2, { src: c.f }); B.text(c.f.side, 'Frio!', 'snow'); } };
  Game.regionPrepare = function (hf, foe) {
    const id = foe && foe.regionRule && 'rgr_' + foe.regionRule; if (!id || !RULES[id]) return hf;
    if (!hf.d.rules.some(x => x.id === id)) hf.d.rules.push({ id, rt: 0, place: true }); return hf;
  };

  // ---------- lojas ----------
  // gate: quem pode comprar (zumbi: só Morto-Vivo — o pedido do jogador). open: hora. cur: a moeda ('gold' ou material, no escambo).
  D.regionShops = {
    mortos: { name: 'Mercado dos Mortos', keeper: 'Velho Ossário', gate: 'zumbi', icon: 'skull', theme: 'necro',
      deny: 'O vendedor só fala com quem não respira.', hello: 'Pegue o que quiser, irmão de cova. Os vivos não sabem o que perdem.',
      stock: [{ id: 'xc_dente' }, { id: 'xr_cova' }, { id: 'xg_coveiro' }, { id: 'xp_carne' }] },
    mascareiro: { name: 'Ateliê do Mascareiro', keeper: 'Mestre Sem-Nome', icon: 'mask', theme: 'mask', hello: 'Um rosto novo para cada ocasião.',
      stock: [{ mat: 'mascara_osso', price: 140 }, { id: 'xc_bufao' }, { id: 'smoke', price: 50 }] },
    contrabando: { name: 'Contrabando', keeper: 'Dente-de-Ouro', icon: 'bag', theme: 'sea', hello: 'Nada aqui tem dono. Agora é seu, se pagar.',
      stock: [{ id: 'xp_rum' }, { id: 'xc_bussola' }, { id: 'bomb', price: 70 }] },
    cambio: { name: 'Banca do Cambista', keeper: 'Malaquias, o cambista', icon: 'coin', theme: 'feira', hello: 'Compro e vendo o que a estrada dá.',
      stock: [{ mat: 'seiva', price: 160 }, { mat: 'presa', price: 120 }, { mat: 'po_fada', price: 200 }, { mat: 'ess_vamp', price: 240 }] },
    cabana: { name: 'Casa dos Caçadores', keeper: 'Bruna das Garras', icon: 'bag', theme: 'forest', open: 'day', hello: 'Armadilha, corda, unguento. E conselho: fique longe na lua cheia.',
      stock: [{ id: 'antidote', price: 30 }, { id: 'pot_hp_m', price: 65 }, { mat: 'presa', price: 130 }] },
    prata: { name: 'Carroça do Prateiro', keeper: 'Olavo, o prateiro', icon: 'ring', theme: 'forest', moon: 'nova', hello: 'Só viajo quando a lua some. A prata não gosta de ser vista.',
      deny: 'A carroça está fechada. O prateiro só abre na lua nova.', stock: [{ id: 'xr_prata' }, { id: 'pot_hp_l', price: 170 }] },
    escambo: { name: 'Cabana do Peleteiro', keeper: 'Gunnhild, a peleteira', icon: 'swap', theme: 'snow', cur: 'mats', hello: 'Ouro não esquenta. Material, sim.',
      stock: [{ id: 'xr_degelo', cost: { ferro_estrela: 4 } }, { id: 'xp_gelo', cost: { presa: 1 } }, { id: 'pot_hp_l', cost: { seiva: 1 } }, { id: 'scroll_barrier', cost: { po_fada: 1 } }] },
    receptador: { name: 'Receptador', keeper: 'Zé Mão-Leve', icon: 'coin', theme: 'ermo', hello: 'Mercadoria quente sai barato. E eu compro o que você trouxer, sem perguntas.',
      stock: [{ id: 'smoke', price: 35 }, { id: 'bomb', price: 55 }, { id: 'pot_hp_m', price: 50 }], buys: 0.65 },
    culto: { name: 'Mercado do Culto', keeper: 'Irmã Brasa', icon: 'flame', theme: 'sun', open: 'night', deny: 'As tendas estão fechadas. O culto só vende depois que o sol se põe.',
      hello: 'O fogo cobra. O fogo dá.', stock: [{ mat: 'cinza_solar', price: 220 }, { id: 'xc_brasa' }, { id: 'xp_sombra' }] },
  };
  const owns = (hero, id) => hero.bag.includes(id) || Object.values(hero.equipment).includes(id) || (Game.inVault && Game.inVault(hero, id));
  /** A loja agora: { open, why, rows: [{ key, id|mat, name, price|cost, can, why }] }. A regra de quem pode comprar mora aqui. */
  Game.regionShop = function (state, shopId) {
    const S = D.regionShops[shopId], hero = state.hero; if (!S) return null;
    let open = true, why = '';
    if (S.open === 'night' && !night(state)) { open = false; why = S.deny; }
    if (S.open === 'day' && night(state)) { open = false; why = 'A casa está fechada. Os caçadores saem de noite.'; }
    if (S.moon && Game.moonPhase && Game.moonPhase(Game.moonDay ? Game.moonDay(state, state.world.day) : state.world.day).id !== S.moon) { open = false; why = S.deny; }
    const gated = S.gate === 'zumbi' && hero.sub !== 'zumbi';
    // a Raposa paga menos (e é roubada); quem carrega a vertente da Máscara é da casa e paga 10% menos em toda banca da vila
    const inVila = shopId === 'mascareiro', disc = (inVila && Game.maskOf && Game.maskOf(state) === 'raposa' ? 0.8 : 1) * (inVila && hero.sub === 'mascara' ? 0.9 : 1);
    const rows = S.stock.map((e, k) => {
      const it = e.id ? D.item(e.id) : null, name = it ? it.name : e.tool ? D.tools[e.tool].name : D.mats[e.mat].name;      // tool: ferramenta (src/game/regiontools.js)
      const price = e.cost ? null : Math.round((e.price || (it && it.price) || 0) * disc);
      let can = open && !gated, w = gated ? S.deny : !open ? why : '';
      if (can && e.cost) for (const m in e.cost) if ((hero.mats[m] || 0) < e.cost[m]) { can = false; w = `Falta ${Game.matLabel(m, e.cost[m] - (hero.mats[m] || 0))}.`; }
      if (can && price != null && hero.gold < price) { can = false; w = 'Ouro insuficiente.'; }
      if (can && it && it.slot !== 'consumable' && owns(hero, e.id)) { can = false; w = 'Você já tem.'; }
      if (can && it && it.slot === 'consumable' && (hero.inventory[e.id] || 0) >= 9) { can = false; w = 'Bolsa cheia (9).'; }
      return { key: k, id: e.id || null, mat: e.mat || null, name, price, cost: e.cost || null, can, why: w };
    });
    return { S, open: open && !gated, gated, why: gated ? S.deny : why, rows };
  };
  /** Comprar a linha k. → { ok, why } */
  Game.regionBuy = function (state, shopId, k) {
    const v = Game.regionShop(state, shopId), row = v && v.rows[k]; if (!row) return { ok: false, why: '—' };
    if (!row.can) return { ok: false, why: row.why }; const hero = state.hero, S = D.regionShops[shopId];
    if (row.cost) for (const m in row.cost) hero.mats[m] -= row.cost[m];
    for (const m in hero.mats) if (!hero.mats[m]) delete hero.mats[m];
    if (row.mat) { hero.gold -= row.price; Game.addMat(hero, row.mat, 1); return { ok: true }; }
    const it = D.item(row.id);
    if (it.slot === 'consumable') { hero.inventory[row.id] = (hero.inventory[row.id] || 0) + 1; if (row.price) hero.gold -= row.price; return { ok: true }; }
    if (hero.bag.length >= 60) return { ok: false, why: 'Bolsa cheia.' };
    hero.bag.push(row.id); if (row.price) hero.gold -= row.price; if (!state.codex.items.includes(row.id)) state.codex.items.push(row.id);
    return { ok: true, shop: S.name };
  };

  // ---------- save ----------
  const okId = id => typeof id === 'string' && id.length < 40;
  Game.sanitizeRegions = function (src) {
    if (!src || typeof src !== 'object') return undefined; const out = {};
    for (const id of Object.keys(D.regions)) {      // inclui o Avesso, que não fica em estrada nenhuma (src/game/juramento.js)
      const s = src[id]; if (!s || typeof s !== 'object') continue;
      const num = (v, lo, hi, d = 0) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), lo, hi) : d);
      const o = out[id] = { day: num(s.day, 0, 1e6), gone: Array.isArray(s.gone) ? s.gone.filter((x, i, a) => Number.isInteger(x) && x >= 0 && x < 12 && a.indexOf(x) === i) : [], did: {}, v: {} };
      if (s.seen) o.seen = 1;
      // did: marcas do dia (cova cavada, cogumelo comido, baú aberto...) — números e listas curtas de números/ids
      if (s.did && typeof s.did === 'object') for (const k in s.did) { if (!okId(k)) continue; const x = s.did[k]; if (typeof x === 'number' && isFinite(x)) o.did[k] = x; else if (typeof x === 'string' && x.length < 40) o.did[k] = x; else if (Array.isArray(x)) o.did[k] = x.filter(y => (typeof y === 'number' && isFinite(y)) || okId(y)).slice(0, 12); }
      if (s.v && typeof s.v === 'object') for (const k in s.v) { if (!okId(k)) continue; const x = s.v[k]; if (typeof x === 'number' && isFinite(x)) o.v[k] = x; else if (typeof x === 'string' && x.length < 40) o.v[k] = x; else if (Array.isArray(x)) o.v[k] = x.filter(y => (typeof y === 'number' && isFinite(y)) || okId(y)).slice(0, 12); else if (x === true) o.v[k] = 1; }
      // guardado para sempre (progresso dos ritos e afins): k = { lista de ids ou contagem }
      if (s.keep && typeof s.keep === 'object') { o.keep = {}; for (const k in s.keep) { if (!okId(k)) continue; const x = s.keep[k]; if (typeof x === 'number' && isFinite(x)) o.keep[k] = clamp(Math.round(x), 0, 1e6); else if (Array.isArray(x)) o.keep[k] = x.filter(okId).slice(0, 16); } }
    }
    return Object.keys(out).length ? out : undefined;
  };
  /** Guardado para sempre no lugar (máscaras vestidas em dias diferentes, meditações...). */
  Game.regionKeep = (state, id) => { const rs = Game.regionState(state, id); return (rs.keep = rs.keep || {}); };
})(typeof window !== 'undefined' ? window : globalThis);
