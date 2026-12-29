/* Rivais das ligas por cidade — 4 cidades × 3 divisões × (3 rivais + 1 campeão) e a Coroa das Quatro Arenas. O campeão da última
 * divisão de cada cidade é o chefe dela (boss: entrada própria, fases que mudam a regra da luta). Cada um tem função (o que ensina),
 * aviso (tell) e gancho. `div` é a divisão (D.divisions, src/data/world.js); `league` é preenchido aqui com a categoria de força
 * da divisão (0..4), a mesma régua dos oponentes gerados. `profile` distribui os pontos de atributo; hpMul/dmgMul são as únicas
 * alavancas de ajuste fino, calibradas por tests/tune.js contra os bots de tests/bots.js. O ouro sai do nível (Game.goldAt). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;
  const R = D.rivals = {}; D.rivalOrder = [];
  // Peças dos espaços novos (luvas, calças, botas, arremesso) só em quem combina com elas: a Dagna Pés-de-Pedra não sai do chão,
  // o Vex armadilheiro joga rede, o Cassius legionário lança o pilo. O jogador vê a peça na luta antes de poder comprá-la.
  const rv = (id, o) => { R[id] = Object.assign({ id, hpMul: 1, dmgMul: 1, skills: [], phases: [], drop: null }, o); R[id].league = D.divisions[o.div].tier; D.rivalOrder.push(id); };

  // ===== PORTO · AREIA: distância, guarda e ler o aviso (1–6) =====
  rv('marcus', { name: 'Marcus, o Recruta', title: 'Aprendiz da Guarda', div: 0, level: 1, origin: 'humano', weapon: 'w_sword_0', offhand: 's_0', body: 'b_medium_0', head: null,
    profile: { for: 3, def: 3, agi: 1, pre: 2, int: 0, sor: 0 }, skills: ['h_cleave'], ai: 'cauteloso', hpMul: 1.14, dmgMul: 1.14, taughtBy: 'Ensina: um golpe pesado avisa antes de cair — guarde na hora certa.',
    look: { skin: '#c99a73', hair: '#4a3a2a', tint: '#8a4a2a', plume: '#9b2d2a', scale: 1.0 }, intro: 'O recruta engole em seco e levanta o escudo.', defeat: 'Eu... eu quase acertei aquele último!', reward: { xp: 1.0 } });
  rv('dagna', { feet: 'bo_cravadas_0',  name: 'Dagna Pés-de-Pedra', title: 'Martelo da Mina', div: 0, level: 3, origin: 'anao', weapon: 'w_hammer_0', offhand: null, body: 'b_heavy_0', head: 'h_0',
    profile: { for: 4, def: 3, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush'], ai: 'bruto', hpMul: 1.19, dmgMul: 1.19, taughtBy: 'Ensina: ela é lenta — recuar da pancada carregada deixa ela exposta.',
    look: { skin: '#d0a07a', hair: '#8a3a1a', tint: '#6a6a7a', plume: '#e0933a', scale: 0.92 }, intro: 'Dagna bate o martelo no chão: a areia treme.', defeat: 'Ha! Que cabeça dura. Gostei.', reward: { xp: 1.0 } });
  rv('kael', { alt: 'w_bow_0', name: 'Kael, o Arqueiro de Aluguel', title: 'Mercenário', div: 0, level: 5, origin: 'elfo', weapon: 'w_bow_0', offhand: null, body: 'b_light_0', head: null,
    profile: { pre: 4, agi: 3, for: 1, def: 1, int: 0, sor: 1 }, skills: ['h_volley'], ai: 'cacador', hpMul: 1.54, dmgMul: 1.71, taughtBy: 'Ensina: arqueiros fogem de você — encurte a pista e a vantagem some.',
    look: { skin: '#e4c9a8', hair: '#6a5a3a', tint: '#4a7a5a', plume: '#6dbb8a', scale: 1.02 }, intro: 'Kael confere a corda e sorri de longe.', defeat: 'Hm. Quem paga mais, perde mais. Boa luta.', reward: { xp: 1.0 }, drop: { item: 'book_volley', chance: 0.5 } });
  rv('brutus', { name: 'Brutus, o Touro', title: 'Campeão da Areia', div: 0, level: 6, origin: 'orc', weapon: 'w_axe_1', offhand: null, body: 'b_medium_1', head: 'h_0', champion: true,
    profile: { for: 5, def: 2, agi: 1, pre: 1, int: 0, sor: 1 }, skills: ['h_cleave', 'h_bull'], ai: 'bruto', hpMul: 0.84, dmgMul: 0.8,
    phases: [{ at: 0.5, banner: 'TOURO SOLTO', sub: 'Brutus larga a defesa: os chifres agora jogam você duas casas', apply: { defMul: 0.8, aggr: 0.4 } }],
    taughtBy: 'Campeão: cada golpe sem guarda empurra você; na parede, você fica Exposto. Na metade ele larga a defesa e empurra mais longe.', look: { skin: '#6a8a4a', hair: '#1a1a1a', tint: '#7a2a2a', plume: '#d6483f', scale: 1.12 },
    intro: 'O Touro de Gorkhal entra bufando. A multidão ruge.', defeat: 'Você... tem sangue de campeão.', reward: { xp: 1.6 }, drop: { item: 'c_moeda', chance: 1 } });
  // ===== PORTO · BRONZE: armadilhas, esquivas e escudos que respondem (7–12) =====
  rv('lyra', { feet: 'bo_areia_1',  name: 'Lyra Lâmina-Dupla', title: 'A Sombra Rápida', div: 1, level: 8, origin: 'elfo', weapon: 'w_dagger_1', offhand: null, body: 'b_light_1', head: null,
    profile: { agi: 5, pre: 3, for: 1, def: 1, int: 0, sor: 2 }, skills: ['h_knives', 'shadow_step'], ai: 'duelista', hpMul: 0.88, dmgMul: 0.97, taughtBy: 'Ensina: ela esquiva muito — Finta e ataques que ignoram a guarda dela rendem.',
    look: { skin: '#e8d0b0', hair: '#c8d8a0', tint: '#2a4a3a', plume: '#6dbb8a', scale: 0.96 }, intro: 'Lyra gira duas lâminas como quem apresenta um truque.', defeat: 'Tão rápido... e ainda assim me achou.', reward: { xp: 1.0 } });
  rv('thorin', { runes: [{ id: 'cerco', g: 0 }], name: 'Thorin Escudo-de-Ferro', title: 'O Muro de Kharzum', div: 1, level: 10, origin: 'anao', weapon: 'w_sword_1', offhand: 's_1', body: 'b_heavy_1', head: 'h_1',
    profile: { def: 5, for: 3, agi: 0, pre: 2, int: 0, sor: 1 }, skills: ['bash', 'h_cleave'], ai: 'cauteloso', hpMul: 1.06, dmgMul: 1.73, taughtBy: 'Ensina: ele guarda quase sempre — fintas e magia passam pelo escudo.',
    look: { skin: '#d9ae88', hair: '#5a3a1a', tint: '#7a7a8a', plume: '#b8873a', scale: 0.95 }, intro: 'Thorin cruza o escudo à frente e espera. Ele tem a vida inteira.', defeat: 'O muro cai... uma vez. Uma só.', reward: { xp: 1.0 } });
  rv('vex', { alt: 'w_xbow_1', ranged: 'ar_rede_1',  name: 'Vex, o Armadilheiro', title: 'Caçador de Presas', div: 1, level: 11, origin: 'humano', weapon: 'w_spear_1', offhand: null, body: 'b_light_1', head: 'h_1',
    profile: { pre: 4, agi: 3, for: 2, def: 1, int: 1, sor: 2 }, skills: ['set_trap', 'h_pierce'], ai: 'tatico', hpMul: 2.2, dmgMul: 2.2, taughtBy: 'Ensina: olhe a pista — armadilhas esperam nas casas entre vocês. E a besta nas costas dele: longe, ele troca e atira; cole nele e ela não serve.',
    look: { skin: '#b98660', hair: '#2a2a2a', tint: '#5a4a2a', plume: '#e0933a', scale: 1.0 }, intro: 'Vex ajusta uma corda no chão sem tirar os olhos de você.', defeat: 'Quem pisa nas minhas armadilhas costuma não perguntar.', reward: { xp: 1.0 }, drop: { item: 'book_set_trap', chance: 0.5 } });
  rv('selene', { name: 'Selene, Sombra de Ferro', title: 'Campeã do Bronze', div: 1, level: 12, origin: 'humano', weapon: 'w_dagger_2', offhand: null, body: 'b_light_2', head: null, champion: true,
    profile: { agi: 5, pre: 3, for: 2, def: 1, int: 0, sor: 3 }, skills: ['h_knives', 'shadow_step', 'deep_cut'], ai: 'duelista', hpMul: 0.74, dmgMul: 0.71,
    phases: [{ at: 0.5, banner: 'SOMBRA', sub: 'Selene some na escuridão por 3 turnos, e volta pelas costas', apply: { self: [{ id: 'evade', turns: 3 }], skillCd: 0 } }],
    taughtBy: 'Campeã: na metade, some por 3 turnos e volta pelas costas. Guarde quando o selo avisar.', look: { skin: '#d9ae88', hair: '#1a1a22', tint: '#2a2a3a', plume: '#9a7bd0', scale: 0.98 },
    intro: 'A luz das tochas hesita. Selene já está atrás de você.', defeat: 'Eu... não senti você chegar.', reward: { xp: 1.6 }, drop: { item: 'c_pedra', chance: 1 } });
  // ===== PORTO · MÁRMORE: o coliseu inteiro assiste (13–15) =====
  rv('dorion', { hands: 'lu_bracadeiras_1', name: 'Dórion, o Escudeiro do Cais', title: 'Resposta Pronta', div: 2, level: 13, origin: 'humano', weapon: 'w_sword_1', offhand: 's_1', body: 'b_heavy_1', head: 'h_1',
    profile: { def: 5, for: 3, pre: 2, agi: 0, int: 0, sor: 1 }, skills: ['counter_bash', 'bash', 'h_cleave'], ai: 'cauteloso', hpMul: 0.84, dmgMul: 2.3, taughtBy: 'Ensina: bater na guarda dele custa caro, ele responde. Finta, magia e arremesso passam; ou espere ele atacar primeiro.',
    look: { skin: '#b98660', hair: '#3a2a1a', tint: '#2f6fb0', plume: '#eadfc6', scale: 1.04 }, intro: 'Dórion firma o escudo com o pé de trás, como no cais quando a onda vem.', defeat: 'Respondi a tudo... menos a isso.', reward: { xp: 1.0 } });
  rv('ione', { name: 'Ione Maré-Alta', title: 'Sacerdotisa do Farol', div: 2, level: 14, origin: 'humano', weapon: 'w_staff_1', offhand: 'f_1', body: 'b_light_1', head: null,
    profile: { int: 6, def: 2, pre: 2, agi: 1, for: 0, sor: 2 }, skills: ['mend', 'arcane_shield', 'frost_lance'], ai: 'mago', hpMul: 0.54, dmgMul: 1.99, taughtBy: 'Ensina: ela se cura e se protege. Pressione sem parar, guarde o golpe forte para depois da barreira; sangramento e Peçonha atrapalham a cura.',
    look: { skin: '#e0bd9b', hair: '#d8c8a0', tint: '#2f6fb0', plume: '#eadfc6', scale: 0.98 }, intro: 'Ione acende a lanterna do farol na ponta do cajado.', defeat: 'A maré... virou antes de mim.', reward: { xp: 1.0 } });
  rv('teon', { ranged: 'ar_facas_1', name: 'Téon das Mil Máscaras', title: 'O Ator do Odeon', div: 2, level: 15, origin: 'humano', weapon: 'w_dagger_1', offhand: null, body: 'b_light_1', head: null,
    profile: { agi: 5, pre: 3, sor: 3, for: 1, def: 1, int: 2 }, skills: ['mirror_image', 'feint', 'h_knives'], ai: 'duelista', hpMul: 0.84, dmgMul: 0.99, taughtBy: 'Ensina: as imagens dele levam os seus golpes. Golpes de várias batidas limpam o palco; ou espere elas sumirem antes do golpe forte.',
    look: { skin: '#d2a47c', hair: '#2a1a2a', tint: '#8a2a6a', plume: '#e6bf5a', scale: 1.0 }, intro: 'Téon faz uma reverência. Atrás dele, outro Téon faz a mesma.', defeat: 'Aplausos... para você, desta vez.', reward: { xp: 1.0 } });
  rv('thalassa', { ranged: 'ar_rede_1', legs: 'gr_grevas_1', name: 'Thalassa, a Almirante', title: 'Senhora do Coliseu do Porto', div: 2, level: 15, origin: 'humano', weapon: 'w_spear_1', offhand: null, body: 'b_medium_1', head: 'h_1', champion: true, boss: true,
    profile: { pre: 4, agi: 3, for: 3, def: 2, int: 0, sor: 2 }, skills: ['h_pierce', 'shoulder_charge', 'set_trap'], ai: 'cacador', hpMul: 1.21, dmgMul: 1.78,
    phases: [
      { at: 0.6, banner: 'ABORDAGEM', sub: 'Thalassa larga o tridente e saca sabre e broquel: agora ela quer você colado', apply: { weapon: 'w_sword_1', offhand: 's_1', ai: 'bruto', skills: ['bash', 'h_cleave'], aggr: 0.2 } },
      { at: 0.3, banner: 'MAR REVOLTO', sub: 'Rede e estacas na pista: olhe onde pisa', apply: { traps: 2, foe: [{ id: 'net', turns: 1 }], self: [{ id: 'fury', turns: 99 }] } },
    ], taughtBy: 'Chefe: a cada 4 turnos dela, a maré puxa você para trás. Tridente, depois sabre e escudo, depois a pista com estacas.', look: { skin: '#c99a73', hair: '#1a2a3a', tint: '#1f4f8a', plume: '#eadfc6', scale: 1.06 },
    intro: 'Os sinos do porto tocam. A Almirante entra pelo portão do mar, de tridente na mão.', defeat: 'O porto é seu. Cuide bem dele quando zarpar.', reward: { xp: 2.0 }, drop: { item: 'c_louro', chance: 1 } });
  // ===== CLAREIRA (Sylvaneth) · RAIZ: lanças, raízes e fogo (20–25) =====
  rv('isolde', { alt: 'w_bow_2', runes: [{ id: 'espinheiro', g: 1 }], name: 'Isolde Fio-de-Prata', title: 'Lança do Santuário', div: 3, level: 20, origin: 'elfo', weapon: 'w_spear_2', offhand: null, body: 'b_light_2', head: 'h_2',
    profile: { pre: 5, agi: 3, for: 3, def: 1, int: 0, sor: 2 }, skills: ['h_pierce', 'shoulder_charge'], ai: 'cacador', hpMul: 1.62, dmgMul: 2.34, taughtBy: 'Ensina: a lança não acerta colado — passe do alcance dela, não fique no meio.',
    look: { skin: '#eadcc4', hair: '#b8c8e0', tint: '#5a6a8a', plume: '#8db4ec', scale: 1.05 }, intro: 'Isolde fixa a lança na altura exata do seu peito.', defeat: 'Tão perto... ninguém chega tão perto.', reward: { xp: 1.0 } });
  rv('faelan', { lineage: 'natureza', name: 'Faelan Casca-Viva', title: 'Druida da Clareira', div: 3, level: 22, origin: 'elfo', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: null,
    profile: { int: 6, def: 3, pre: 2, agi: 2, for: 0, sor: 1 }, skills: ['nt_root', 'nt_seed', 'nt_regrow'], ai: 'mago', hpMul: 1.2, dmgMul: 1.56, taughtBy: 'Ensina: a raiz prende e a semente brota no 3º turno. Guarde quando ela estiver para brotar e não fique parado no alcance dele.',
    look: { skin: '#e4d4b0', hair: '#6a8a4a', tint: '#4a6a3a', plume: '#9fd06a', scale: 1.03 }, intro: 'Faelan apoia a mão no chão. A grama em volta dos seus pés se mexe.', defeat: 'A semente fica. Um dia ela brota.', reward: { xp: 1.0 } });
  rv('nyx', { name: 'Nyx, a Feiticeira', title: 'Fogo e Véu', div: 3, level: 24, origin: 'humano', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: null,
    profile: { int: 6, pre: 2, agi: 2, def: 1, for: 0, sor: 3 }, skills: ['fireball', 'arcane_shield', 'h_inferno'], ai: 'mago', hpMul: 0.91, dmgMul: 1.91, taughtBy: 'Ensina: ela mantém distância e cria barreiras — interrompa a barreira ou fique perto.',
    look: { skin: '#e0bd9b', hair: '#6a3a7a', tint: '#4a2a6a', plume: '#9a7bd0', scale: 1.0 }, intro: 'Nyx acende uma brasa na palma e sorri.', defeat: 'A chama... apagou antes do esperado.', reward: { xp: 1.0 }, drop: { item: 'book_fireball', chance: 0.5 } });
  rv('thalion', { name: 'Thalion Raiz-de-Ferro', title: 'Guardião do Bosque', div: 3, level: 25, origin: 'elfo', weapon: 'w_spear_2', offhand: 's_2', body: 'b_medium_2', head: 'h_2', champion: true,
    profile: { def: 5, pre: 3, for: 3, agi: 2, int: 0, sor: 1 }, skills: ['h_pierce', 'bash', 'shoulder_charge'], ai: 'cauteloso', hpMul: 0.8, dmgMul: 2.52,
    phases: [{ at: 0.5, banner: 'CASCA DE CARVALHO', sub: 'Thalion se cobre de casca: barreira e cura por 3 turnos. Quebre a casca e ele fica Exposto', apply: { barrier: 0.14, self: [{ id: 'regen', turns: 3, power: 0.04 }], skills: ['nt_root'] } }],
    taughtBy: 'Campeão: escudo que atordoa e investida; na metade vira casca. Quebre a casca: ele fica Exposto e para de se curar.', look: { skin: '#eadcc4', hair: '#4a3a2a', tint: '#3a5a3a', plume: '#8db46a', scale: 1.1 },
    intro: 'Thalion finca a lança e o escudo como se fossem um tronco só.', defeat: 'O bosque deixa você passar.', reward: { xp: 1.6 }, drop: { item: 'c_semente', chance: 1 } });
  // ===== CLAREIRA · COPA: paciência, dança e o tempo que volta (26–30) =====
  rv('eldrin', { alt: 'w_bow_2', runes: [{ id: 'canto', g: 0 }], name: 'Eldrin Folha-Cortante', title: 'O Paciente', div: 4, level: 26, origin: 'elfo', weapon: 'w_bow_2', offhand: null, body: 'b_light_2', head: 'h_2', style: 'predador',
    profile: { pre: 6, agi: 4, for: 2, def: 1, int: 0, sor: 2 }, skills: ['patience_shot', 'h_volley'], ai: 'cacador', hpMul: 1.26, dmgMul: 1.83, taughtBy: 'Ensina: ele acumula Tensão parado — não o deixe respirar, avance sempre.',
    look: { skin: '#eadcc4', hair: '#9ab88a', tint: '#2a5a4a', plume: '#6dbb8a', scale: 1.06 }, intro: 'Eldrin não se move. Isso é pior que se mover.', defeat: 'Paciência... é uma arma que também cansa.', reward: { xp: 1.0 } });
  rv('zara', { hands: 'lu_bracadeiras_2', feet: 'bo_areia_2',  name: 'Zara, a Duelista', title: 'Dama das Lâminas', div: 4, level: 28, origin: 'humano', weapon: 'w_sword_2', offhand: null, body: 'b_light_2', head: null, style: 'danca',
    profile: { agi: 6, pre: 4, for: 2, def: 1, int: 0, sor: 2 }, skills: ['cross_slash', 'void_rush', 'veil_dance'], ai: 'duelista', hpMul: 1.06, dmgMul: 1.84, taughtBy: 'Ensina: quanto mais ela esquiva, mais perigosa — acerte golpes que não erram.',
    look: { skin: '#d2a47c', hair: '#a8302a', tint: '#2a3a6a', plume: '#d6483f', scale: 1.0 }, intro: 'Zara saúda com a lâmina e já se move.', defeat: 'Tão rápido... e eu achei que dançava.', reward: { xp: 1.0 } });
  rv('liriel', { name: 'Liriel Canto-Triste', title: 'Ampulheta Viva', div: 4, level: 29, origin: 'elfo', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: null,
    profile: { int: 6, agi: 3, pre: 2, def: 2, for: 0, sor: 2 }, skills: ['time_anchor', 'frost_lance', 'arcane_shield'], ai: 'mago', hpMul: 0.62, dmgMul: 2.28, taughtBy: 'Ensina: a Âncora devolve a vida dela no 2º turno. Não gaste o golpe forte logo depois da âncora: espere a vida voltar e então bata.',
    look: { skin: '#efe0c8', hair: '#c8b8e8', tint: '#5a4a8a', plume: '#b8a8f0', scale: 1.0 }, intro: 'Liriel cantarola baixinho. A areia parece cair mais devagar.', defeat: 'Desta vez o tempo não voltou.', reward: { xp: 1.0 } });
  rv('mithras', { runes: [{ id: 'mente', g: 0 }], name: 'Lorde Mithras', title: 'Campeão da Copa', div: 4, level: 30, origin: 'elfo', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: 'h_2', champion: true,
    profile: { int: 7, pre: 3, agi: 3, def: 2, for: 0, sor: 3 }, skills: ['h_inferno', 'arcane_shield', 'frost_lance'], ai: 'mago', hpMul: 0.54, dmgMul: 1.86,
    phases: [{ at: 0.5, banner: 'DUAS CHAMAS', sub: 'Mithras prepara DOIS golpes seguidos: nunca baixe a guarda no primeiro', apply: { doubleTelegraph: true, barrier: 0.15 } }],
    taughtBy: 'Campeão: o Espelho devolve o primeiro feitiço, flecha ou arremesso; bata de perto. Na metade, dois golpes avisados seguidos.', look: { skin: '#e8dcc4', hair: '#d8e0f0', tint: '#3a3a7a', plume: '#8db4ec', scale: 1.05 },
    intro: 'Mithras ergue o cajado e o ar se curva.', defeat: 'O espelho quebrou. Que raro.', reward: { xp: 1.6 }, drop: { item: 'c_cadeia', chance: 1 } });
  // ===== CLAREIRA · LUA: sombras, lampejos e a Senhora da Clareira (31–35) =====
  rv('aelin', { alt: 'w_bow_2', feet: 'bo_areia_2', name: 'Aelin Voo-de-Coruja', title: 'Arqueira do Lampejo', div: 5, level: 31, origin: 'elfo', weapon: 'w_bow_2', offhand: null, body: 'b_light_2', head: 'h_2',
    profile: { pre: 6, agi: 4, for: 1, def: 1, int: 2, sor: 2 }, skills: ['blink', 'precise_shot', 'h_volley'], ai: 'cacador', hpMul: 1.23, dmgMul: 1.78, taughtBy: 'Ensina: ela some quando você chega. Correr atrás só gasta turnos: prenda com rede ou arremesso, ou espere o Lampejo voltar a recarregar.',
    look: { skin: '#eadcc4', hair: '#e8e0d0', tint: '#3a4a6a', plume: '#c8d8f0', scale: 1.0 }, intro: 'Aelin pisca. Está do outro lado da arena.', defeat: 'Até a coruja pousa.', reward: { xp: 1.0 } });
  rv('nimue', { lineage: 'sombras', name: 'Nimue Véu-de-Neblina', title: 'A Que Não Se Vê', div: 5, level: 33, origin: 'elfo', weapon: 'w_dagger_2', offhand: null, body: 'b_light_2', head: null,
    profile: { agi: 6, pre: 3, sor: 3, for: 1, def: 1, int: 2 }, skills: ['sb_veil', 'sb_silence', 'deep_cut'], ai: 'duelista', hpMul: 0.73, dmgMul: 0.92, taughtBy: 'Ensina: no Véu ela não pode ser mirada de longe, chegue colado. O Silêncio tira as suas habilidades por 2 turnos: tenha um plano só com golpes.',
    look: { skin: '#d8d0e0', hair: '#3a3a5a', tint: '#2a2a4a', plume: '#7a7ab0', scale: 0.97 }, intro: 'A neblina entra antes dela. Depois, só a voz.', defeat: 'Você ouviu meus passos... ninguém ouve.', reward: { xp: 1.0 } });
  rv('seraphine', { name: 'Seraphine, a Tecelã', title: 'Mãos de Tempestade', div: 5, level: 34, origin: 'humano', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: 'h_2',
    profile: { int: 7, pre: 3, agi: 2, def: 1, for: 0, sor: 2 }, skills: ['frost_lance', 'fireball', 'arcane_storm'], ai: 'mago', hpMul: 1.21, dmgMul: 1.42, taughtBy: 'Ensina: cada estado ruim em você soma dano na Tempestade. Antídoto e Santuário antes dela, ou feche a distância e não deixe ela tecer.',
    look: { skin: '#e0bd9b', hair: '#b0b8d0', tint: '#3a5a8a', plume: '#9fc8ff', scale: 1.0 }, intro: 'Fios de gelo e fogo se enrolam nos dedos de Seraphine.', defeat: 'O tear... rasgou.', reward: { xp: 1.0 } });
  rv('elare', { alt: 'w_bow_2', lineage: 'natureza', name: 'Elarë, a Senhora da Clareira', title: 'Voz das Árvores Antigas', div: 5, level: 35, origin: 'elfo', weapon: 'w_bow_2', offhand: null, body: 'b_light_2', head: 'h_2', champion: true, boss: true,
    profile: { pre: 5, int: 5, agi: 3, def: 2, for: 0, sor: 2 }, skills: ['precise_shot', 'h_volley', 'nt_root'], ai: 'cacador', hpMul: 0.94, dmgMul: 1.98,
    phases: [
      { at: 0.66, banner: 'LUA CHEIA', sub: 'Elarë se divide em imagens: espere as imagens caírem antes do golpe forte', apply: { self: [{ id: 'mirror', turns: 5, stacks: 2 }], skills: ['mirror_image'] } },
      { at: 0.33, banner: 'RAIZ DO MUNDO', sub: 'Ela troca o arco pelo cajado: raízes, sementes e a mata curando ela', apply: { weapon: 'w_staff_2', offhand: 'f_2', ai: 'mago', skills: ['nt_seed', 'nt_regrow'], foe: [{ id: 'root', turns: 2 }] } },
    ], taughtBy: 'Chefe: semeia espinheiros na sua frente. Arco, depois imagens, depois raízes e cura. O Salto passa por cima dos espinhos.', look: { skin: '#f0e4cc', hair: '#e0e8c8', tint: '#2a5a3a', plume: '#d0f0a0', scale: 1.08 },
    intro: 'As árvores do anel se curvam. Elarë desce de um galho sem fazer barulho.', defeat: 'As raízes lembram de você. Vá com elas.', reward: { xp: 2.0 }, drop: { item: 'c_pena', chance: 1 } });
  // ===== CÂMARA DE FOGO (Kharzum) · BIGORNA: fogo, correntes e engenhocas (40–45) =====
  rv('brokk', { enchant: 'fogo', name: 'Brokk Fole-Quente', title: 'Ferreiro de Brasas', div: 6, level: 40, origin: 'anao', weapon: 'w_hammer_3', offhand: null, body: 'b_heavy_3', head: 'h_3',
    profile: { for: 5, def: 4, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush', 'warcry', 'power_strike'], ai: 'bruto', hpMul: 0.71, dmgMul: 1.11, taughtBy: 'Ensina: cada golpe dele junta Brasa e ela explode. Guarde os golpes em sequência; o Antídoto tira a queimadura.',
    look: { skin: '#d0a07a', hair: '#c84a1a', tint: '#5a3a2a', plume: '#ff8a3a', scale: 0.93 }, intro: 'Brokk bate o martelo na bigorna da arena. Faíscas caem na areia.', defeat: 'Esfriei. Raro.', reward: { xp: 1.0 } });
  rv('hilda', { alt: 'w_xbow_3', ranged: 'ar_rede_3', feet: 'bo_cravadas_3', name: 'Hilda Corrente-Dupla', title: 'A Que Prende', div: 6, level: 42, origin: 'anao', weapon: 'w_hammer_3', offhand: null, body: 'b_heavy_3', head: 'h_3',
    profile: { for: 5, def: 4, pre: 2, agi: 0, int: 0, sor: 1 }, skills: ['h_crush', 'shoulder_charge'], ai: 'tatico', hpMul: 0.56, dmgMul: 1.96, taughtBy: 'Ensina: a rede prende e o martelo atordoa logo depois. Preso, guarde; solto, saia do alcance antes da próxima rede.',
    look: { skin: '#d9ae88', hair: '#e0c070', tint: '#6a6a7a', plume: '#e0933a', scale: 0.92 }, intro: 'Hilda gira a rede acima da cabeça, devagar.', defeat: 'Escapou da rede. Ninguém escapa da rede.', reward: { xp: 1.0 } });
  rv('orin', { alt: 'w_xbow_3', name: 'Orin Engrenagem', title: 'O Engenheiro', div: 6, level: 44, origin: 'anao', weapon: 'w_spear_3', offhand: null, body: 'b_medium_3', head: 'h_3',
    profile: { int: 4, pre: 4, def: 3, for: 2, agi: 0, sor: 1 }, skills: ['set_trap', 'gravity_well', 'h_pierce'], ai: 'tatico', hpMul: 1.26, dmgMul: 2.18, taughtBy: 'Ensina: ele arma estacas e PUXA você por cima delas com o Poço. Olhe as casas entre vocês: com estaca no meio, não fique ao alcance do Poço.',
    look: { skin: '#c99a73', hair: '#7a7a7a', tint: '#8a6a3a', plume: '#e0b45c', scale: 0.94 }, intro: 'Orin calcula alguma coisa nos dedos e sorri para o chão.', defeat: 'Errei a conta. Refaço.', reward: { xp: 1.0 } });
  rv('gunnar', { hands: 'lu_bracadeiras_3', runes: [{ id: 'cerco', g: 1 }], name: 'Gunnar Bigorna-Viva', title: 'Campeão da Bigorna', div: 6, level: 45, origin: 'anao', weapon: 'w_sword_3', offhand: 's_3', body: 'b_heavy_3', head: 'h_3', champion: true,
    profile: { def: 6, for: 4, pre: 2, agi: 0, int: 0, sor: 1 }, skills: ['counter_bash', 'bash', 'retained_fury'], ai: 'cauteloso', hpMul: 0.5, dmgMul: 1.5,
    phases: [{ at: 0.5, banner: 'BIGORNA QUENTE', sub: 'Gunnar larga a paciência: barreira curta, o golpe esmagador e o escudo quase sempre em brasa', apply: { barrier: 0.12, skills: ['h_crush'], aggr: 0.2 } }],
    taughtBy: 'Campeão: o escudo esquenta e esfria; atacar de perto em brasa queima. Na metade, quase não esfria e ele vem para cima.', look: { skin: '#c99a73', hair: '#3a2a1a', tint: '#7a7a8a', plume: '#e0933a', scale: 0.97 },
    intro: 'Gunnar bate o escudo três vezes. A câmara inteira responde.', defeat: 'A bigorna também racha.', reward: { xp: 1.6 }, drop: { item: 'c_picareta', chance: 1 } });
  // ===== CÂMARA DE FOGO · FORJA: runas, gelo e a luz que apaga proteções (46–50) =====
  // bolsa própria (Game.foeBag): o Baldur já recupera vida a cada golpe; com as 2 médias da liga a luta do bot hábil passava de 36
  // turnos (tanque + dreno + 100% de cura em poção). Com 2 pequenas fica perto dos outros rivais da Mithril
  rv('baldur', { bag: { pot_hp_s: 2 }, runes: [{ id: 'fardo', g: 1 }], name: 'Baldur Martelo-Rúnico', title: 'A Montanha que Anda', div: 7, level: 46, origin: 'anao', weapon: 'w_hammer_3', offhand: 's_3', body: 'b_heavy_3', head: 'h_3', style: 'muralha',
    profile: { def: 6, for: 4, agi: 0, pre: 2, int: 0, sor: 1 }, skills: ['h_crush', 'bash', 'retained_fury'], ai: 'cauteloso', hpMul: 0.67, dmgMul: 1.84, taughtBy: 'Ensina: bloquear só adia — a Fúria Retida devolve o que você deu. Varie as ações.',
    look: { skin: '#c99a73', hair: '#8a5a2a', tint: '#7a8a9a', plume: '#e0933a', scale: 0.96 }, intro: 'Baldur levanta o escudo rúnico. As runas acendem uma a uma.', defeat: 'A montanha... também cai quando ninguém espera.', reward: { xp: 1.0 } });
  rv('durin', { lineage: 'luz', name: 'Irmão Durin', title: 'O Penitente da Luz', div: 7, level: 48, origin: 'anao', weapon: 'w_hammer_3', offhand: 's_3', body: 'b_heavy_3', head: 'h_3',
    profile: { def: 5, for: 4, int: 2, pre: 1, agi: 0, sor: 1 }, skills: ['l_smite', 'l_blind', 'power_strike'], ai: 'cauteloso', hpMul: 0.92, dmgMul: 0.92, taughtBy: 'Ensina: o Castigo apaga Barreira, Fúria e Esquiva, não gaste proteções na frente dele. Cego, você erra: guarde até a luz passar.',
    look: { skin: '#d0a07a', hair: '#e8e0d0', tint: '#c8b878', plume: '#fff1b0', scale: 0.95 }, intro: 'Durin reza baixinho. O martelo dele brilha.', defeat: 'A luz... também se põe.', reward: { xp: 1.0 } });
  rv('freya', { alt: 'w_bow_3', enchant: 'gelo', name: 'Freya Brasa-Fria', title: 'A Forja de Gelo', div: 7, level: 49, origin: 'anao', weapon: 'w_axe_3', offhand: null, body: 'b_medium_3', head: 'h_3',
    profile: { for: 4, agi: 2, def: 3, pre: 2, int: 3, sor: 1 }, skills: ['frost_lance', 'h_cleave', 'power_strike'], ai: 'tatico', hpMul: 1.1, dmgMul: 1.6, taughtBy: 'Ensina: cada golpe dela gela; lento, você não foge do pesado. Guarde o recuo para quando estiver livre e use a guarda quando estiver preso no gelo.',
    look: { skin: '#d9ae88', hair: '#b8d8f0', tint: '#5a7a9a', plume: '#9fd8ff', scale: 0.93 }, intro: 'O hálito de Freya sai branco, mesmo na câmara quente.', defeat: 'Derreteu. Que pena.', reward: { xp: 1.0 } });
  rv('magna', { legs: 'gr_saiote_3', runes: [{ id: 'crisol', g: 1 }], name: 'Magna, a Mestra-Forjadora', title: 'Campeã da Forja', div: 7, level: 50, origin: 'anao', weapon: 'w_hammer_3', offhand: null, body: 'b_heavy_3', head: 'h_3', champion: true,
    profile: { for: 6, def: 4, pre: 2, agi: 0, int: 1, sor: 1 }, skills: ['h_crush', 'power_strike', 'warcry'], ai: 'bruto', hpMul: 1.04, dmgMul: 1.29,
    phases: [{ at: 0.5, banner: 'A FORJA ACENDE', sub: 'Magna vai reforjar o martelo: acerte forte quando ela parar, ou os golpes queimam', apply: { aggr: 0.2 } }],
    taughtBy: 'Campeã: na metade, ela para para reforjar o martelo. Acerte forte para interromper, ou os golpes passam a queimar.', look: { skin: '#c99a73', hair: '#8a2a1a', tint: '#5a4a3a', plume: '#ff8a3a', scale: 0.96 },
    intro: 'Magna limpa o suor da testa com a luva de couro e aponta o martelo para você.', defeat: 'Boa têmpera. A sua.', reward: { xp: 1.6 }, drop: { item: 'c_garrafa', chance: 1 } });
  // ===== CÂMARA DE FOGO · CORAÇÃO DA MONTANHA: o Rei sob a Montanha (51–55) =====
  rv('cassius', { alt: 'w_xbow_3', legs: 'gr_grevas_3', ranged: 'ar_dardos_3',  name: 'Cassius, o Invicto', title: 'Trinta Vitórias', div: 8, level: 51, origin: 'humano', weapon: 'w_sword_3', offhand: 's_3', body: 'b_medium_3', head: 'h_3',
    profile: { for: 4, def: 4, agi: 3, pre: 3, int: 1, sor: 2 }, skills: ['power_strike', 'feint', 'bash', 'h_cleave'], ai: 'tatico', hpMul: 0.98, dmgMul: 1.15, taughtBy: 'Ensina: um lutador completo — varie guarda, fuga e golpe.',
    look: { skin: '#c99a73', hair: '#2a2a2a', tint: '#aa8a3a', plume: '#e6bf5a', scale: 1.05 }, intro: 'Cassius ainda não perdeu. Quer manter assim.', defeat: 'Trinta e uma... não é um bom número.', reward: { xp: 1.0 } });
  rv('ravna', { alt: 'w_bow_3', ranged: 'ar_funda_3', runes: [{ id: 'olho', g: 1 }], name: 'Ravna Olho-de-Runa', title: 'Besteira da Muralha', div: 8, level: 53, origin: 'anao', weapon: 'w_bow_3', offhand: null, body: 'b_medium_3', head: 'h_3',
    profile: { pre: 6, def: 3, agi: 1, for: 2, int: 0, sor: 2 }, skills: ['patience_shot', 'precise_shot', 'h_volley'], ai: 'cacador', hpMul: 0.77, dmgMul: 1.7, taughtBy: 'Ensina: ela junta Tensão parada, como o Eldrin, mas aguenta golpe. Chegue logo e fique colado: de longe ela não erra.',
    look: { skin: '#d0a07a', hair: '#2a2a2a', tint: '#5a5a6a', plume: '#e0b45c', scale: 0.92 }, intro: 'Ravna nem levanta os olhos da besta. Já mirou.', defeat: 'Errei. Anote o dia.', reward: { xp: 1.0 } });
  rv('sigrun', { lineage: 'sombras', ranged: 'ar_facas_3', name: 'Sigrun Dedo-Leve', title: 'Ladra da Mina', div: 8, level: 54, origin: 'anao', weapon: 'w_dagger_3', offhand: null, body: 'b_light_3', head: null,
    profile: { agi: 5, pre: 3, sor: 4, for: 2, def: 2, int: 1 }, skills: ['sb_steal', 'shadow_step', 'deep_cut'], ai: 'duelista', hpMul: 0.69, dmgMul: 0.81, taughtBy: 'Ensina: Roubar Sombra arranca a sua Barreira, Fúria ou Esquiva. Use a proteção e gaste na hora: guardada para depois, ela leva.',
    look: { skin: '#d9ae88', hair: '#1a1a1a', tint: '#3a3a3a', plume: '#9a7bd0', scale: 0.9 }, intro: 'Sigrun joga uma moeda para cima. É sua.', defeat: 'Pode ficar com a moeda. Desta vez.', reward: { xp: 1.0 } });
  rv('thrain', { legs: 'gr_grevas_3', feet: 'bo_cravadas_3', runes: [{ id: 'fardo', g: 2 }], name: 'Thrain, o Rei sob a Montanha', title: 'Senhor da Câmara de Fogo', div: 8, level: 55, origin: 'anao', weapon: 'w_sword_3', offhand: 's_3', body: 'b_heavy_3', head: 'h_3', champion: true, boss: true, style: 'muralha',
    profile: { def: 6, for: 5, pre: 2, agi: 0, int: 1, sor: 1 }, skills: ['bash', 'counter_bash', 'h_cleave'], ai: 'cauteloso', hpMul: 0.56, dmgMul: 1.75,
    phases: [
      { at: 0.66, banner: 'PORTÕES DE PEDRA', sub: 'Thrain fecha a guarda, e o chão começa a tremer: no Abalo, cole nele', apply: { barrier: 0.18, skills: ['shoulder_charge'] } },
      { at: 0.33, banner: 'FOGO DO CORAÇÃO', sub: 'O rei larga o escudo e ergue o martelo de duas mãos: dois avisos seguidos', apply: { weapon: 'w_hammer_4', offhand: null, ai: 'bruto', doubleTelegraph: true, skills: ['h_crush'], self: [{ id: 'fury', turns: 99 }] } },
    ], taughtBy: 'Chefe: depois dos portões, o Abalo racha a pista toda menos a casa colada nele. No fim, martelo de duas mãos.', look: { skin: '#c99a73', hair: '#d8d0c0', tint: '#8a6a2a', plume: '#e6bf5a', scale: 1.0 },
    intro: 'A câmara escurece. Uma a uma, as forjas acendem atrás do rei.', defeat: 'A montanha tem um rei novo. Leve o fogo com você.', reward: { xp: 2.0 }, drop: { item: 'c_ampulheta', chance: 1 } });
  // ===== FOSSO (Gorkhal) · SANGUE: gritos, pactos e medo (60–65) =====
  rv('grishna', { name: 'Grishna Uivo-Rubro', title: 'Matilha de Um', div: 9, level: 60, origin: 'orc', weapon: 'w_axe_4', offhand: null, body: 'b_medium_4', head: 'h_4',
    profile: { for: 5, agi: 3, def: 2, pre: 2, int: 0, sor: 1 }, skills: ['warcry', 'bull_charge', 'h_bull'], ai: 'bruto', hpMul: 1.26, dmgMul: 1.84, taughtBy: 'Ensina: depois do Grito ela vem correndo com a Investida. Fique fora das 3 casas dela ou guarde o choque; o Grito dura 3 turnos.',
    look: { skin: '#6a8a4a', hair: '#8a1a1a', tint: '#5a2a2a', plume: '#d6483f', scale: 1.08 }, intro: 'Grishna uiva. A arquibancada uiva de volta.', defeat: 'A matilha... sou eu. Fui.', reward: { xp: 1.0 } });
  // Krag é vampiro e, desde a alquimia, não bebe poção de cura: as duas que ele levava viraram vida e dano nos multiplicadores
  // (bot médio 55% e hábil 61% contra ele, como antes; só tirando as poções eram 73%)
  rv('krag', { lineage: 'sangue', name: 'Krag Dente-Partido', title: 'O Pacto Vermelho', div: 9, level: 62, origin: 'orc', weapon: 'w_axe_4', offhand: null, body: 'b_medium_4', head: null,
    profile: { for: 6, agi: 2, def: 2, pre: 1, int: 0, sor: 1 }, skills: ['v_pact', 'deep_cut', 'h_cleave'], ai: 'bruto', hpMul: 1.44, dmgMul: 1.52, taughtBy: 'Ensina: ele paga vida pela Fúria. Deixe ele se ferir sozinho, guarde nos turnos de Fúria e bata quando ela acabar.',
    look: { skin: '#5f7f42', hair: '#1a1a1a', tint: '#6a1a1a', plume: '#e0444a', scale: 1.12 }, intro: 'Krag corta a própria palma e lambe o sangue.', defeat: 'Sangue pago... e ainda devo.', reward: { xp: 1.0 } });
  rv('ushka', { lineage: 'sombras', name: 'Ushka, a Xamã das Cinzas', title: 'Voz dos Ancestrais', div: 9, level: 64, origin: 'orc', weapon: 'w_staff_4', offhand: 'f_4', body: 'b_light_4', head: null,
    profile: { int: 6, def: 2, pre: 2, agi: 2, for: 1, sor: 2 }, skills: ['sb_fear', 'sb_silence', 'fireball'], ai: 'mago', hpMul: 1.15, dmgMul: 1.35, taughtBy: 'Ensina: o Pavor faz você recuar sozinho e bater fraco. Não troque golpe com medo: guarde e espere passar. O Silêncio corta as habilidades.',
    look: { skin: '#6a8a4a', hair: '#d8d0c0', tint: '#3a2a3a', plume: '#b07aff', scale: 1.0 }, intro: 'Ushka sopra cinza na sua direção. Você ouve vozes que não estão lá.', defeat: 'Os ancestrais... riem de mim agora.', reward: { xp: 1.0 } });
  rv('ragnar', { name: 'Ragnar Punho-de-Aço', title: 'Campeão do Sangue', div: 9, level: 65, origin: 'orc', weapon: 'w_fist_4', offhand: null, body: 'b_medium_4', head: null, champion: true, style: 'colosso',
    profile: { for: 6, def: 3, agi: 2, pre: 2, int: 0, sor: 1 }, skills: ['quake', 'h_cleave', 'rising_fist'], ai: 'bruto', hpMul: 1.45, dmgMul: 1.32,
    phases: [{ at: 0.5, banner: 'MÃOS DE FERRO', sub: 'Com o Combo em 3, o soco dele arranca a sua arma. Guarde', apply: { aggr: 0.15 } }],
    taughtBy: 'Campeão: acumula Combo e solta o Terremoto. Na metade, com o Combo em 3, o soco arranca a sua arma: guarde ou atordoe.', look: { skin: '#6a8a4a', hair: '#b8b0a0', tint: '#5a5a62', plume: '#e0b45c', scale: 1.14 },
    intro: 'Ragnar bate os punhos e o fosso inteiro bate palmas junto.', defeat: 'Punhos... não mentem. Os seus falaram mais alto.', reward: { xp: 1.6 }, drop: { item: 'c_dado', chance: 1 } });
  // ===== FOSSO · OSSOS: caçadores de cabeças e o quebra-escudos (66–70) =====
  rv('orgrim', { hands: 'lu_manoplas_4',  name: 'Orgrim Quebra-Ossos', title: 'Martelo de Gorkhal', div: 10, level: 66, origin: 'orc', weapon: 'w_hammer_4', offhand: null, body: 'b_heavy_4', head: 'h_4',
    profile: { for: 6, def: 3, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush', 'h_cleave', 'power_strike'], ai: 'bruto', hpMul: 1.21, dmgMul: 2.43, taughtBy: 'Ensina: atordoar é a melhor defesa contra golpes lentos e enormes.',
    look: { skin: '#5f7f42', hair: '#2a1a1a', tint: '#4a3a3a', plume: '#d6483f', scale: 1.15 }, intro: 'Orgrim arrasta o martelo pela areia, rasgando um sulco.', defeat: 'Os ossos... são seus. Os meus doem mais.', reward: { xp: 1.0 } });
  rv('zagra', { alt: 'w_xbow_4', ranged: 'ar_rede_4', name: 'Zagra Caça-Cabeças', title: 'A Que Coleciona', div: 10, level: 68, origin: 'orc', weapon: 'w_bow_4', offhand: null, body: 'b_medium_4', head: 'h_4',
    profile: { pre: 5, for: 3, agi: 3, def: 2, int: 0, sor: 1 }, skills: ['volley', 'precise_shot', 'set_trap'], ai: 'cacador', hpMul: 1.19, dmgMul: 1.25, taughtBy: 'Ensina: ela prende com a rede e atira enquanto você está preso. Preso, guarde; solto, chegue colado antes da próxima rede.',
    look: { skin: '#5f7f42', hair: '#2a1a1a', tint: '#4a3a2a', plume: '#e0b45c', scale: 1.04 }, intro: 'Zagra conta as cabeças penduradas no cinto. Há um gancho vazio.', defeat: 'O gancho... fica vazio mais um dia.', reward: { xp: 1.0 } });
  rv('titan', { legs: 'gr_saiote_4',  name: 'Titã Pé-de-Trovão', title: 'O Colosso de Gorkhal', div: 10, level: 69, origin: 'orc', weapon: 'w_hammer_4', offhand: null, body: 'b_heavy_4', head: 'h_4',
    profile: { for: 7, def: 4, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush', 'h_cleave', 'h_bull', 'power_strike'], ai: 'bruto', hpMul: 1.24, dmgMul: 3.14, taughtBy: 'Ensina: vida enorme, golpes lentos. Paciência: recue, guarde, volte.',
    look: { skin: '#5f7f42', hair: '#1a1a1a', tint: '#5a4a3a', plume: '#e0b45c', scale: 1.28 }, intro: 'O chão responde a cada passo do Titã.', defeat: 'Trovões... também se calam.', reward: { xp: 1.0 } });
  rv('mokthar', { hands: 'lu_manoplas_4', name: 'Mok\'thar Quebra-Escudos', title: 'Campeão dos Ossos', div: 10, level: 70, origin: 'orc', weapon: 'w_hammer_4', offhand: null, body: 'b_heavy_4', head: 'h_4', champion: true, style: 'colosso',
    profile: { for: 7, def: 3, agi: 1, pre: 2, int: 0, sor: 1 }, skills: ['power_strike', 'h_crush'], ai: 'tatico', hpMul: 1.26, dmgMul: 1.2,
    phases: [{ at: 0.5, banner: 'QUEBRA-ESCUDO', sub: 'Mok\'thar lê a sua guarda: a finta dele passa por ela e cada golpe deixa você exposto', apply: { onHitStatus: { id: 'exposed', turns: 2, ch: 70 }, skills: ['feint', 'h_cleave'], aggr: 0.3 } }],
    taughtBy: 'Campeão: guardar um golpe dele adormece o seu braço no turno seguinte. Na metade, a finta atravessa a guarda: saia do alcance.', look: { skin: '#6a8a4a', hair: '#1a1a1a', tint: '#5a4a3a', plume: '#d6483f', scale: 1.2 },
    intro: 'Mok\'thar quebra um escudo no joelho antes de entrar.', defeat: 'Não quebrei o seu. Por quê?', reward: { xp: 1.6 }, drop: { item: 'c_chifre', chance: 1 } });
  // ===== FOSSO · FOSSO: quem não cai, quem não para, e o Senhor do Fosso (71–75) =====
  rv('morgana', { ranged: 'ar_facas_4',  name: 'Morgana, a Carniceira', title: 'Mil Cortes', div: 11, level: 71, origin: 'humano', weapon: 'w_dagger_4', offhand: null, body: 'b_light_4', head: null,
    profile: { agi: 6, pre: 4, for: 2, def: 1, int: 0, sor: 3 }, skills: ['deep_cut', 'h_knives', 'shadow_step'], ai: 'duelista', hpMul: 0.57, dmgMul: 0.57, taughtBy: 'Ensina: sangramento acumula — Antídoto e Guardar valem mais que bater de volta.',
    look: { skin: '#d9ae88', hair: '#1a1a1a', tint: '#6a1a2a', plume: '#d6483f', scale: 1.0 }, intro: 'Morgana lambe a lâmina como quem prova um vinho.', defeat: 'Que... elegante.', reward: { xp: 1.0 } });
  rv('varg', { name: 'Varg, o Que Não Cai', title: 'O Imortal do Fosso', div: 11, level: 73, origin: 'orc', weapon: 'w_axe_4', offhand: null, body: 'b_heavy_4', head: 'h_4',
    profile: { def: 5, for: 5, agi: 0, pre: 1, int: 1, sor: 1 }, skills: ['time_anchor', 'h_cleave', 'bull_charge'], ai: 'bruto', hpMul: 1.22, dmgMul: 2.43, taughtBy: 'Ensina: a Âncora devolve a vida dele no 2º turno. Não gaste o golpe forte logo depois da âncora; e fique fora das 3 casas da investida.',
    look: { skin: '#5f7f42', hair: '#7a7a7a', tint: '#3a3a3a', plume: '#8be070', scale: 1.15 }, intro: 'Varg mostra as cicatrizes. Todas fecharam.', defeat: 'Caí. Conte para alguém, que ninguém vai acreditar.', reward: { xp: 1.0 } });
  rv('ghora', { alt: 'w_xbow_4', ranged: 'ar_dardos_4', name: 'Ghora Mãe-da-Guerra', title: 'A Estrategista', div: 11, level: 74, origin: 'orc', weapon: 'w_spear_4', offhand: null, body: 'b_medium_4', head: 'h_4',
    profile: { for: 4, def: 4, pre: 3, agi: 2, int: 1, sor: 2 }, skills: ['set_trap', 'warcry', 'shoulder_charge', 'h_pierce'], ai: 'tatico', hpMul: 1.36, dmgMul: 2.25, taughtBy: 'Ensina: uma luta completa, com armadilhas, dardos, grito e investida. Leia a pista e não repita o mesmo passo.',
    look: { skin: '#6a8a4a', hair: '#e8e0d0', tint: '#6a4a2a', plume: '#e6bf5a', scale: 1.06 }, intro: 'Ghora desenha a arena no chão com a ponta da lança. Você está no desenho.', defeat: 'O desenho estava errado. Refaço amanhã.', reward: { xp: 1.0 } });
  rv('urzog', { hands: 'lu_manoplas_4', legs: 'gr_saiote_4', name: 'Urzog Coroa-de-Ossos', title: 'Senhor do Fosso', div: 11, level: 75, origin: 'orc', weapon: 'w_axe_4', offhand: null, body: 'b_heavy_4', head: 'h_4', champion: true, boss: true, style: 'colosso',
    profile: { for: 7, def: 4, agi: 1, pre: 2, int: 0, sor: 1 }, skills: ['h_cleave', 'bull_charge', 'warcry'], ai: 'bruto', hpMul: 0.82, dmgMul: 2.37,
    phases: [
      { at: 0.66, banner: 'O FOSSO SE FECHA', sub: 'Estacas brotam da areia e Urzog vem com a Carga: não fique entre elas', apply: { traps: 3, skills: ['h_bull'], aggr: 0.2 } },
      { at: 0.33, banner: 'SANGUE DO FOSSO', sub: 'Urzog bebe o próprio sangue: cura, fúria e cada golpe abre feridas', apply: { heal: 0.15, self: [{ id: 'fury', turns: 99 }], onHitStatus: { id: 'bleed', turns: 3, ch: 60, power: 0.08 }, skills: ['v_pact'] } },
    ], taughtBy: 'Chefe: enquanto você sangra, ele se cura. Carga, estacas e no fim sangramento: guarde os golpes e leve Antídoto.', look: { skin: '#5a7a3a', hair: '#e8e0d0', tint: '#3a2a2a', plume: '#e8e2d4', scale: 1.3 },
    intro: 'O Fosso fica em silêncio. Urzog sobe os degraus de ossos devagar, arrastando o machado.', defeat: 'O Fosso... é seu. Ninguém nunca subiu de volta.', reward: { xp: 2.0 }, drop: { item: 'c_gota', chance: 1 } });
  // ===== COROA DAS QUATRO ARENAS (Porto): o Imperador desce do camarote (75) =====
  rv('valerius', { alt: 'w_xbow_4', legs: 'gr_grevas_4',  name: 'Imperator Valerius', title: 'Senhor das Quatro Arenas', div: 12, level: 75, origin: 'humano', weapon: 'w_sword_4', offhand: 's_4', body: 'b_medium_4', head: 'h_4', champion: true, final: true, style: 'muralha',
    profile: { for: 5, def: 5, agi: 3, pre: 4, int: 2, sor: 3 }, skills: ['power_strike', 'feint', 'bash', 'h_judgement', 'h_cleave', 'retained_fury'], ai: 'tatico', hpMul: 0.88, dmgMul: 1.17,
    phases: [
      { at: 0.66, banner: 'A ARENA OBEDECE', sub: 'Armadilhas brotam da areia entre vocês', apply: { traps: 3, aggr: 0.2 } },
      { at: 0.33, banner: 'CORAÇÃO IMPERIAL', sub: 'Barreira e golpes em sequência — não perca o ritmo', apply: { barrier: 0.2, doubleTelegraph: true, self: [{ id: 'fury', turns: 99 }] } },
    ], taughtBy: 'Final: três fases e o Polegar: a cada 4 turnos dele, quem bateu menos fica Exposto. Não pare de atacar.', look: { skin: '#bf9068', hair: '#e8e2d4', tint: '#8a2a2a', plume: '#e6bf5a', scale: 1.1 },
    intro: 'Quatro coroas na sua cinta. Valerius desce do camarote de onde viu a sua primeira luta, e a multidão se levanta inteira.', defeat: 'A coroa... pesava demais, afinal.', reward: { xp: 2.0 }, drop: { item: 'c_anel', chance: 1 } });

  // Personalidade visual de cada rival (o que o jogador reconhece de longe): [penteado, barba].
  // Penteado: 0 curto, 1 crista, 2 longo, 3 rabo, 4 careca, 5 chamas. Barba: 0 nenhuma, 1 cavanhaque, 2 cheia.
  const FACES = { marcus: [0, 0], dagna: [3, 1], kael: [3, 1], brutus: [1, 2], lyra: [3, 0], thorin: [4, 2], vex: [2, 1], selene: [2, 0], orgrim: [4, 1], isolde: [2, 0], nyx: [5, 0], ragnar: [1, 2], eldrin: [2, 0], baldur: [0, 2], zara: [5, 0], mithras: [2, 1], cassius: [0, 1], morgana: [2, 0], titan: [4, 2], valerius: [0, 2],
    dorion: [0, 2], ione: [2, 0], teon: [5, 1], thalassa: [3, 0], faelan: [2, 1], thalion: [4, 0], liriel: [2, 0], aelin: [3, 0], nimue: [2, 0], seraphine: [2, 0], elare: [2, 0],
    brokk: [4, 2], hilda: [3, 0], orin: [0, 2], gunnar: [0, 2], durin: [4, 2], freya: [3, 0], magna: [3, 0], ravna: [3, 0], sigrun: [3, 0], thrain: [0, 2],
    grishna: [1, 0], krag: [4, 1], ushka: [2, 0], zagra: [3, 0], mokthar: [4, 2], varg: [4, 2], ghora: [2, 0], urzog: [4, 2] };
  for (const id in FACES) if (R[id]) { R[id].look.hairStyle = FACES[id][0]; R[id].look.beard = FACES[id][1]; }
  // Rivais mulheres (corpo feminino): os nomes já eram femininos, agora o desenho acompanha.
  for (const id of ['dagna', 'lyra', 'selene', 'isolde', 'nyx', 'zara', 'morgana', 'ione', 'thalassa', 'liriel', 'aelin', 'nimue', 'seraphine', 'elare', 'hilda', 'freya', 'magna', 'ravna', 'sigrun', 'grishna', 'ushka', 'zagra', 'ghora']) if (R[id]) { R[id].look.sex = 'f'; R[id].look.beard = 0; }

  // tomos de habilidade como itens
  for (const sid of D.skillBooks.concat(D.spellBooks)) {
    const s = D.skills[sid], price = D.bookPrice[sid];
    D.items['book_' + sid] = { id: 'book_' + sid, slot: 'book', skill: sid, name: 'Tomo: ' + s.name, icon: 'book', tier: price > 340 ? 2 : price > 200 ? 1 : 0, rarity: price > 340 ? 'rare' : 'uncommon', price, sell: Math.round(price * 0.4), blurb: s.desc };
  }

  // nomes para duelos rápidos gerados (opções reais, sorteadas com a semente do dia)
  // rivais humanos e a cultura de cada um (src/data/world.js D.cultures): o bônus de atributo e o verbo de luta vêm junto.
  // O Imperador é ateniense de propósito: a luta final aprende com as suas habilidades (Dialética) — repetir o mesmo truque rende menos.
  // os humanos novos: o Escudeiro do Cais é tebano (o escudo que lembra), a Sacerdotisa e a Tecelã atenienses (aprendem com as suas
  // habilidades), o Ator portuário (aprende rápido), a Almirante cretense (salta sobre o golpe pesado e responde com crítico)
  const RIVAL_CULTURE = { marcus: 'tebas', vex: 'porto', selene: 'creta', nyx: 'atenas', zara: 'creta', cassius: 'esparta', morgana: 'porto', valerius: 'atenas',
    dorion: 'tebas', ione: 'atenas', teon: 'porto', thalassa: 'creta', seraphine: 'atenas' };
  for (const id in RIVAL_CULTURE) if (D.rivals[id] && D.rivals[id].origin === 'humano') D.rivals[id].culture = RIVAL_CULTURE[id];

  // Nomes do quadro de duelos separados por sexo: o corpo segue o nome. Antes o sexo era sorteado à parte e saía "Petra" de barba
  // ou "Hektor" com corpo de mulher. Apelido com "|" tem as duas formas (masculina|feminina); sem "|", serve aos dois.
  D.duelNames = {
    m: ['Aurelio', 'Brasidas', 'Cato', 'Evander', 'Gaio', 'Hektor', 'Jovan', 'Lucan', 'Nerio', 'Quirino', 'Silvio', 'Ulmo', 'Yorick', 'Zeno'],
    f: ['Drusa', 'Fausta', 'Ignatia', 'Kyra', 'Maren', 'Olwen', 'Petra', 'Rhea', 'Thessa', 'Xanthe', 'Lívia', 'Cássia', 'Nerea', 'Dione'],
    epithet: ['o Cinzento|a Cinzenta', 'Sem-Medo', 'da Cicatriz', 'Mão-de-Pedra', 'o Veloz|a Veloz', 'Corvo-Negro', 'Língua-de-Faca', 'o Tímido|a Tímida', 'Pé-de-Cabra', 'da Areia Fria', 'o Teimoso|a Teimosa', 'Cabeça-Dura'],
  };
  /** Palavra no gênero de quem fala ou de quem é: "o Manco|a Manca" → a forma do sexo; sem "|", volta igual. */
  D.forSex = function (text, sex) { const k = text.indexOf('|'); return k < 0 ? text : sex === 'f' ? text.slice(k + 1) : text.slice(0, k); };
})(typeof window !== 'undefined' ? window : globalThis);
