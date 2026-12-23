/* Rivais — 5 ligas × (3 rivais + 1 campeão que muda de regra no meio da luta). Cada um tem função (o que ensina), aviso (tell) e gancho.
 * `profile` distribui os pontos de atributo; hpMul/dmgMul são as únicas alavancas de ajuste fino, calibradas por tests/bots.js. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;
  const R = D.rivals = {}; D.rivalOrder = [];
  // Peças dos espaços novos (luvas, calças, botas, arremesso) só em quem combina com elas: a Dagna Pés-de-Pedra não sai do chão,
  // o Vex armadilheiro joga rede, o Cassius legionário lança o pilo. O jogador vê a peça na luta antes de poder comprá-la.
  const rv = (id, o) => { R[id] = Object.assign({ id, hpMul: 1, dmgMul: 1, skills: [], phases: [], drop: null }, o); D.rivalOrder.push(id); };

  // ===== BRONZE: ensina distância, guarda e ler o aviso =====
  rv('marcus', { name: 'Marcus, o Recruta', title: 'Aprendiz da Guarda', league: 0, level: 1, origin: 'humano', weapon: 'w_sword_0', offhand: 's_0', body: 'b_medium_0', head: null,
    profile: { for: 3, def: 3, agi: 1, pre: 2, int: 0, sor: 0 }, skills: ['h_cleave'], ai: 'cauteloso', hpMul: 0.99, dmgMul: 0.99, taughtBy: 'Ensina: um golpe pesado avisa antes de cair — guarde na hora certa.',
    look: { skin: '#c99a73', hair: '#4a3a2a', tint: '#8a4a2a', plume: '#9b2d2a', scale: 1.0 }, intro: 'O recruta engole em seco e levanta o escudo.', defeat: 'Eu... eu quase acertei aquele último!', reward: { gold: 40, xp: 1.0 } });
  rv('dagna', { feet: 'bo_cravadas_0',  name: 'Dagna Pés-de-Pedra', title: 'Martelo da Mina', league: 0, level: 3, origin: 'anao', weapon: 'w_hammer_0', offhand: null, body: 'b_heavy_0', head: 'h_0',
    profile: { for: 4, def: 3, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush'], ai: 'bruto', hpMul: 0.99, dmgMul: 0.99, taughtBy: 'Ensina: ela é lenta — recuar da pancada carregada deixa ela exposta.',
    look: { skin: '#d0a07a', hair: '#8a3a1a', tint: '#6a6a7a', plume: '#e0933a', scale: 0.92 }, intro: 'Dagna bate o martelo no chão: a areia treme.', defeat: 'Ha! Que cabeça dura. Gostei.', reward: { gold: 60, xp: 1.0 } });
  rv('kael', { name: 'Kael, o Arqueiro de Aluguel', title: 'Mercenário', league: 0, level: 4, origin: 'elfo', weapon: 'w_bow_0', offhand: null, body: 'b_light_0', head: null,
    profile: { pre: 4, agi: 3, for: 1, def: 1, int: 0, sor: 1 }, skills: ['h_volley'], ai: 'cacador', hpMul: 1.17, dmgMul: 1.29, taughtBy: 'Ensina: arqueiros fogem de você — encurte a pista e a vantagem some.',
    look: { skin: '#e4c9a8', hair: '#6a5a3a', tint: '#4a7a5a', plume: '#6dbb8a', scale: 1.02 }, intro: 'Kael confere a corda e sorri de longe.', defeat: 'Hm. Quem paga mais, perde mais. Boa luta.', reward: { gold: 70, xp: 1.0 }, drop: { item: 'book_volley', chance: 0.5 } });
  rv('brutus', { name: 'Brutus, o Touro', title: 'Campeão de Bronze', league: 0, level: 6, origin: 'orc', weapon: 'w_axe_1', offhand: null, body: 'b_medium_1', head: 'h_0', champion: true,
    profile: { for: 5, def: 2, agi: 1, pre: 1, int: 0, sor: 1 }, skills: ['h_cleave', 'h_bull'], ai: 'bruto', hpMul: 0.85, dmgMul: 0.81,
    phases: [{ at: 0.5, banner: 'FÚRIA DO TOURO', sub: 'Brutus enlouquece: mais dano, menos defesa', apply: { self: [{ id: 'fury', turns: 99 }], defMul: 0.8, aggr: 0.4 } }],
    taughtBy: 'Campeão: na metade da vida, ele larga a defesa e bate muito mais forte.', look: { skin: '#6a8a4a', hair: '#1a1a1a', tint: '#7a2a2a', plume: '#d6483f', scale: 1.12 },
    intro: 'O Touro de Gorkhal entra bufando. A multidão ruge.', defeat: 'Você... tem sangue de campeão.', reward: { gold: 160, xp: 1.6 }, drop: { item: 'c_moeda', chance: 1 } });

  // ===== FERRO: armadilhas, esquivas e escudos que respondem =====
  rv('lyra', { feet: 'bo_areia_1',  name: 'Lyra Lâmina-Dupla', title: 'A Sombra Rápida', league: 1, level: 7, origin: 'elfo', weapon: 'w_dagger_1', offhand: null, body: 'b_light_1', head: null,
    profile: { agi: 5, pre: 3, for: 1, def: 1, int: 0, sor: 2 }, skills: ['h_knives', 'shadow_step'], ai: 'duelista', hpMul: 0.86, dmgMul: 0.96, taughtBy: 'Ensina: ela esquiva muito — Finta e ataques que ignoram a guarda dela rendem.',
    look: { skin: '#e8d0b0', hair: '#c8d8a0', tint: '#2a4a3a', plume: '#6dbb8a', scale: 0.96 }, intro: 'Lyra gira duas lâminas como quem apresenta um truque.', defeat: 'Tão rápido... e ainda assim me achou.', reward: { gold: 120, xp: 1.0 } });
  rv('thorin', { runes: [{ id: 'cerco', g: 0 }], name: 'Thorin Escudo-de-Ferro', title: 'O Muro de Kharzum', league: 1, level: 8, origin: 'anao', weapon: 'w_sword_1', offhand: 's_1', body: 'b_heavy_1', head: 'h_1',
    profile: { def: 5, for: 3, agi: 0, pre: 2, int: 0, sor: 1 }, skills: ['bash', 'h_cleave'], ai: 'cauteloso', hpMul: 1.16, dmgMul: 1.56, taughtBy: 'Ensina: ele guarda quase sempre — fintas e magia passam pelo escudo.',
    look: { skin: '#d9ae88', hair: '#5a3a1a', tint: '#7a7a8a', plume: '#b8873a', scale: 0.95 }, intro: 'Thorin cruza o escudo à frente e espera. Ele tem a vida inteira.', defeat: 'O muro cai... uma vez. Uma só.', reward: { gold: 140, xp: 1.0 } });
  rv('vex', { ranged: 'ar_rede_1',  name: 'Vex, o Armadilheiro', title: 'Caçador de Presas', league: 1, level: 10, origin: 'humano', weapon: 'w_spear_1', offhand: null, body: 'b_light_1', head: 'h_1',
    profile: { pre: 4, agi: 3, for: 2, def: 1, int: 1, sor: 2 }, skills: ['set_trap', 'h_pierce'], ai: 'tatico', hpMul: 1.87, dmgMul: 2.31, taughtBy: 'Ensina: olhe a pista — armadilhas esperam nas casas entre vocês.',
    look: { skin: '#b98660', hair: '#2a2a2a', tint: '#5a4a2a', plume: '#e0933a', scale: 1.0 }, intro: 'Vex ajusta uma corda no chão sem tirar os olhos de você.', defeat: 'Quem pisa nas minhas armadilhas costuma não perguntar.', reward: { gold: 160, xp: 1.0 }, drop: { item: 'book_set_trap', chance: 0.5 } });
  rv('selene', { name: 'Selene, Sombra de Ferro', title: 'Campeã de Ferro', league: 1, level: 12, origin: 'humano', weapon: 'w_dagger_2', offhand: null, body: 'b_light_2', head: null, champion: true,
    profile: { agi: 5, pre: 3, for: 2, def: 1, int: 0, sor: 3 }, skills: ['h_knives', 'shadow_step', 'deep_cut'], ai: 'duelista', hpMul: 0.75, dmgMul: 0.72,
    phases: [{ at: 0.5, banner: 'SOMBRA', sub: 'Selene some na escuridão: esquiva tudo por 3 turnos', apply: { self: [{ id: 'evade', turns: 3 }], skillCd: 0 } }],
    taughtBy: 'Campeã: na metade, esquiva tudo por 3 turnos. Aguente e guarde recursos.', look: { skin: '#d9ae88', hair: '#1a1a22', tint: '#2a2a3a', plume: '#9a7bd0', scale: 0.98 },
    intro: 'A luz das tochas hesita. Selene já está atrás de você.', defeat: 'Eu... não senti você chegar.', reward: { gold: 320, xp: 1.6 }, drop: { item: 'c_pedra', chance: 1 } });

  // ===== AÇO: magia, lanças longas e punhos que quebram =====
  rv('orgrim', { hands: 'lu_manoplas_2',  name: 'Orgrim Quebra-Ossos', title: 'Martelo de Gorkhal', league: 2, level: 13, origin: 'orc', weapon: 'w_hammer_2', offhand: null, body: 'b_heavy_2', head: 'h_2',
    profile: { for: 6, def: 3, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush', 'h_cleave'], ai: 'bruto', hpMul: 1.04, dmgMul: 1.71, taughtBy: 'Ensina: atordoar é a melhor defesa contra golpes lentos e enormes.',
    look: { skin: '#5f7f42', hair: '#2a1a1a', tint: '#4a3a3a', plume: '#d6483f', scale: 1.15 }, intro: 'Orgrim arrasta o martelo pela areia, rasgando um sulco.', defeat: 'Os ossos... são seus. Os meus doem mais.', reward: { gold: 380, xp: 1.0 } });
  rv('isolde', { runes: [{ id: 'espinheiro', g: 1 }], name: 'Isolde Fio-de-Prata', title: 'Lança do Santuário', league: 2, level: 14, origin: 'elfo', weapon: 'w_spear_2', offhand: null, body: 'b_light_2', head: 'h_2',
    profile: { pre: 5, agi: 3, for: 3, def: 1, int: 0, sor: 2 }, skills: ['h_pierce', 'shoulder_charge'], ai: 'cacador', hpMul: 1.6, dmgMul: 2.32, taughtBy: 'Ensina: a lança não acerta colado — passe do alcance dela, não fique no meio.',
    look: { skin: '#eadcc4', hair: '#b8c8e0', tint: '#5a6a8a', plume: '#8db4ec', scale: 1.05 }, intro: 'Isolde fixa a lança na altura exata do seu peito.', defeat: 'Tão perto... ninguém chega tão perto.', reward: { gold: 420, xp: 1.0 } });
  rv('nyx', { name: 'Nyx, a Feiticeira', title: 'Fogo e Véu', league: 2, level: 16, origin: 'humano', weapon: 'w_staff_2', offhand: 'f_2', body: 'b_light_2', head: null,
    profile: { int: 6, pre: 2, agi: 2, def: 1, for: 0, sor: 3 }, skills: ['fireball', 'arcane_shield', 'h_inferno'], ai: 'mago', hpMul: 0.92, dmgMul: 1.93, taughtBy: 'Ensina: ela mantém distância e cria barreiras — interrompa a barreira ou fique perto.',
    look: { skin: '#e0bd9b', hair: '#6a3a7a', tint: '#4a2a6a', plume: '#9a7bd0', scale: 1.0 }, intro: 'Nyx acende uma brasa na palma e sorri.', defeat: 'A chama... apagou antes do esperado.', reward: { gold: 460, xp: 1.0 }, drop: { item: 'book_fireball', chance: 0.5 } });
  rv('ragnar', { name: 'Ragnar Punho-de-Aço', title: 'Campeão de Aço', league: 2, level: 18, origin: 'orc', weapon: 'w_fist_2', offhand: null, body: 'b_medium_2', head: null, champion: true, style: 'colosso',
    profile: { for: 6, def: 3, agi: 2, pre: 2, int: 0, sor: 1 }, skills: ['quake', 'h_cleave', 'rising_fist'], ai: 'bruto', hpMul: 1.24, dmgMul: 1.13,
    phases: [{ at: 0.5, banner: 'QUEBRA-ARMADURA', sub: 'Os golpes de Ragnar agora rasgam a sua defesa', apply: { onHitStatus: { id: 'weaken', turns: 3, ch: 60 } } }],
    taughtBy: 'Campeão: acumula Combo e solta o Terremoto. Atordoe ou saia do alcance antes.', look: { skin: '#6a8a4a', hair: '#b8b0a0', tint: '#5a5a62', plume: '#e0b45c', scale: 1.14 },
    intro: 'Ragnar bate os punhos e o fosso inteiro bate palmas junto.', defeat: 'Punhos... não mentem. Os seus falaram mais alto.', reward: { gold: 900, xp: 1.6 }, drop: { item: 'c_dado', chance: 1 } });

  // ===== MITHRIL: a luta é um idioma =====
  rv('eldrin', { runes: [{ id: 'canto', g: 0 }], name: 'Eldrin Folha-Cortante', title: 'O Paciente', league: 3, level: 19, origin: 'elfo', weapon: 'w_bow_3', offhand: null, body: 'b_light_3', head: 'h_3', style: 'predador',
    profile: { pre: 6, agi: 4, for: 2, def: 1, int: 0, sor: 2 }, skills: ['patience_shot', 'h_volley'], ai: 'cacador', hpMul: 1.58, dmgMul: 1.96, taughtBy: 'Ensina: ele acumula Tensão parado — não o deixe respirar, avance sempre.',
    look: { skin: '#eadcc4', hair: '#9ab88a', tint: '#2a5a4a', plume: '#6dbb8a', scale: 1.06 }, intro: 'Eldrin não se move. Isso é pior que se mover.', defeat: 'Paciência... é uma arma que também cansa.', reward: { gold: 1000, xp: 1.0 } });
  // bolsa própria (Game.foeBag): o Baldur já recupera vida a cada golpe; com as 2 médias da liga a luta do bot hábil passava de 36
  // turnos (tanque + dreno + 100% de cura em poção). Com 2 pequenas fica perto dos outros rivais da Mithril
  rv('baldur', { bag: { pot_hp_s: 2 }, runes: [{ id: 'fardo', g: 1 }], name: 'Baldur Martelo-Rúnico', title: 'A Montanha que Anda', league: 3, level: 20, origin: 'anao', weapon: 'w_hammer_3', offhand: 's_3', body: 'b_heavy_3', head: 'h_3', style: 'muralha',
    profile: { def: 6, for: 4, agi: 0, pre: 2, int: 0, sor: 1 }, skills: ['h_crush', 'bash', 'retained_fury'], ai: 'cauteloso', hpMul: 1.03, dmgMul: 1.49, taughtBy: 'Ensina: bloquear só adia — a Fúria Retida devolve o que você deu. Varie as ações.',
    look: { skin: '#c99a73', hair: '#8a5a2a', tint: '#7a8a9a', plume: '#e0933a', scale: 0.96 }, intro: 'Baldur levanta o escudo rúnico. As runas acendem uma a uma.', defeat: 'A montanha... também cai quando ninguém espera.', reward: { gold: 1100, xp: 1.0 } });
  rv('zara', { hands: 'lu_bracadeiras_3', feet: 'bo_areia_3',  name: 'Zara, a Duelista', title: 'Dama das Lâminas', league: 3, level: 22, origin: 'humano', weapon: 'w_sword_3', offhand: null, body: 'b_light_3', head: null, style: 'danca',
    profile: { agi: 6, pre: 4, for: 2, def: 1, int: 0, sor: 2 }, skills: ['cross_slash', 'void_rush', 'veil_dance'], ai: 'duelista', hpMul: 1.06, dmgMul: 1.83, taughtBy: 'Ensina: quanto mais ela esquiva, mais perigosa — acerte golpes que não erram.',
    look: { skin: '#d2a47c', hair: '#a8302a', tint: '#2a3a6a', plume: '#d6483f', scale: 1.0 }, intro: 'Zara saúda com a lâmina e já se move.', defeat: 'Tão rápido... e eu achei que dançava.', reward: { gold: 1200, xp: 1.0 } });
  rv('mithras', { runes: [{ id: 'mente', g: 0 }], name: 'Lorde Mithras', title: 'Campeão de Mithril', league: 3, level: 24, origin: 'elfo', weapon: 'w_staff_3', offhand: 'f_3', body: 'b_light_3', head: 'h_3', champion: true,
    profile: { int: 7, pre: 3, agi: 3, def: 2, for: 0, sor: 3 }, skills: ['h_inferno', 'arcane_shield', 'frost_lance'], ai: 'mago', hpMul: 0.86, dmgMul: 1.56,
    phases: [{ at: 0.5, banner: 'ESPELHO', sub: 'Mithras prepara DOIS golpes seguidos: nunca baixe a guarda no primeiro', apply: { doubleTelegraph: true, barrier: 0.15 } }],
    taughtBy: 'Campeão: na metade da vida, encadeia duas magias telegrafadas.', look: { skin: '#e8dcc4', hair: '#d8e0f0', tint: '#3a3a7a', plume: '#8db4ec', scale: 1.05 },
    intro: 'Mithras ergue o cajado e o ar se curva.', defeat: 'O espelho quebrou. Que raro.', reward: { gold: 2400, xp: 1.6 }, drop: { item: 'c_cadeia', chance: 1 } });

  // ===== LENDÁRIA: o Imperador observa =====
  rv('cassius', { legs: 'gr_grevas_4', ranged: 'ar_dardos_4',  name: 'Cassius, o Invicto', title: 'Trinta Vitórias', league: 4, level: 25, origin: 'humano', weapon: 'w_sword_4', offhand: 's_4', body: 'b_medium_4', head: 'h_4',
    profile: { for: 4, def: 4, agi: 3, pre: 3, int: 1, sor: 2 }, skills: ['power_strike', 'feint', 'bash', 'h_cleave'], ai: 'tatico', hpMul: 0.81, dmgMul: 1.12, taughtBy: 'Ensina: um lutador completo — varie guarda, fuga e golpe.',
    look: { skin: '#c99a73', hair: '#2a2a2a', tint: '#aa8a3a', plume: '#e6bf5a', scale: 1.05 }, intro: 'Cassius ainda não perdeu. Quer manter assim.', defeat: 'Trinta e uma... não é um bom número.', reward: { gold: 2600, xp: 1.0 } });
  rv('morgana', { ranged: 'ar_facas_4',  name: 'Morgana, a Carniceira', title: 'Mil Cortes', league: 4, level: 26, origin: 'humano', weapon: 'w_dagger_4', offhand: null, body: 'b_light_4', head: null,
    profile: { agi: 6, pre: 4, for: 2, def: 1, int: 0, sor: 3 }, skills: ['deep_cut', 'h_knives', 'shadow_step'], ai: 'duelista', hpMul: 0.71, dmgMul: 0.71, taughtBy: 'Ensina: sangramento acumula — Antídoto e Guardar valem mais que bater de volta.',
    look: { skin: '#d9ae88', hair: '#1a1a1a', tint: '#6a1a2a', plume: '#d6483f', scale: 1.0 }, intro: 'Morgana lambe a lâmina como quem prova um vinho.', defeat: 'Que... elegante.', reward: { gold: 2800, xp: 1.0 } });
  rv('titan', { legs: 'gr_saiote_4',  name: 'Titã Pé-de-Trovão', title: 'O Colosso de Gorkhal', league: 4, level: 28, origin: 'orc', weapon: 'w_hammer_4', offhand: null, body: 'b_heavy_4', head: 'h_4',
    profile: { for: 7, def: 4, agi: 0, pre: 1, int: 0, sor: 1 }, skills: ['h_crush', 'h_cleave', 'h_bull'], ai: 'bruto', hpMul: 1.52, dmgMul: 2.02, taughtBy: 'Ensina: vida enorme, golpes lentos. Paciência: recue, guarde, volte.',
    look: { skin: '#5f7f42', hair: '#1a1a1a', tint: '#5a4a3a', plume: '#e0b45c', scale: 1.28 }, intro: 'O chão responde a cada passo do Titã.', defeat: 'Trovões... também se calam.', reward: { gold: 3000, xp: 1.0 } });
  rv('valerius', { legs: 'gr_grevas_4',  name: 'Imperator Valerius', title: 'Senhor da Arena', league: 4, level: 30, origin: 'humano', weapon: 'w_sword_4', offhand: 's_4', body: 'b_medium_4', head: 'h_4', champion: true, final: true, style: 'muralha',
    profile: { for: 5, def: 5, agi: 3, pre: 4, int: 2, sor: 3 }, skills: ['power_strike', 'feint', 'bash', 'h_judgement', 'h_cleave', 'retained_fury'], ai: 'tatico', hpMul: 0.81, dmgMul: 1.28,
    phases: [
      { at: 0.66, banner: 'A ARENA OBEDECE', sub: 'Armadilhas brotam da areia entre vocês', apply: { traps: 3, aggr: 0.2 } },
      { at: 0.33, banner: 'CORAÇÃO IMPERIAL', sub: 'Barreira e golpes em sequência — não perca o ritmo', apply: { barrier: 0.2, doubleTelegraph: true, self: [{ id: 'fury', turns: 99 }] } },
    ], taughtBy: 'Final: três fases. Cada uma muda a luta — leia os avisos.', look: { skin: '#bf9068', hair: '#e8e2d4', tint: '#8a2a2a', plume: '#e6bf5a', scale: 1.1 },
    intro: 'Valerius desce do camarote. A multidão se levanta inteira.', defeat: 'A coroa... pesava demais, afinal.', reward: { gold: 8000, xp: 2.0 }, drop: { item: 'c_anel', chance: 1 } });

  // Personalidade visual de cada rival (o que o jogador reconhece de longe): [penteado, barba].
  // Penteado: 0 curto, 1 crista, 2 longo, 3 rabo, 4 careca, 5 chamas. Barba: 0 nenhuma, 1 cavanhaque, 2 cheia.
  const FACES = { marcus: [0, 0], dagna: [3, 1], kael: [3, 1], brutus: [1, 2], lyra: [3, 0], thorin: [4, 2], vex: [2, 1], selene: [2, 0], orgrim: [4, 1], isolde: [2, 0], nyx: [5, 0], ragnar: [1, 2], eldrin: [2, 0], baldur: [0, 2], zara: [5, 0], mithras: [2, 1], cassius: [0, 1], morgana: [2, 0], titan: [4, 2], valerius: [0, 2] };
  for (const id in FACES) if (R[id]) { R[id].look.hairStyle = FACES[id][0]; R[id].look.beard = FACES[id][1]; }
  // Rivais mulheres (corpo feminino): os nomes já eram femininos, agora o desenho acompanha.
  for (const id of ['dagna', 'lyra', 'selene', 'isolde', 'nyx', 'zara', 'morgana']) if (R[id]) { R[id].look.sex = 'f'; R[id].look.beard = 0; }

  // tomos de habilidade como itens
  for (const sid of D.skillBooks.concat(D.spellBooks)) {
    const s = D.skills[sid], price = D.bookPrice[sid];
    D.items['book_' + sid] = { id: 'book_' + sid, slot: 'book', skill: sid, name: 'Tomo: ' + s.name, icon: 'book', tier: price > 340 ? 2 : price > 200 ? 1 : 0, rarity: price > 340 ? 'rare' : 'uncommon', price, sell: Math.round(price * 0.4), blurb: s.desc };
  }

  // nomes para duelos rápidos gerados (opções reais, sorteadas com a semente do dia)
  // rivais humanos e a cultura de cada um (src/data/world.js D.cultures): o bônus de atributo e o verbo de luta vêm junto.
  // O Imperador é ateniense de propósito: a luta final aprende com as suas habilidades (Dialética) — repetir o mesmo truque rende menos.
  const RIVAL_CULTURE = { marcus: 'tebas', vex: 'porto', selene: 'creta', nyx: 'atenas', zara: 'creta', cassius: 'esparta', morgana: 'porto', valerius: 'atenas' };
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
