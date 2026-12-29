/* Avisos de primeira vez: uma tabela só, lida por AoB.Tips (src/ui/result.js).
 * Cada aviso aparece UMA vez por jogador, no momento em que a coisa aparece pela primeira vez (não tudo no começo), e sai quando o
 * jogador faz o que ele pede (Tips.done), não só por tempo. Regras do texto:
 * - {acao} vira a tecla ligada àquela ação (left, right, run, interact, sheet, item, up, down…) num keycap; troca sozinha se o jogador
 *   remapear. No toque, vale o texto `touch` (sem tecla nenhuma). {n}, {city}… vêm de quem chamou.
 * - uma ideia por aviso, curto; `page` abre a página do guia que conta o resto.
 * - now: vale para AGORA (o bando à frente, o golpe carregado): passa na frente da fila e encurta o aviso que estiver na tela, que volta
 *   depois dele. Sem isso, um aviso urgente esperava atrás de um longo e se perdia quando a luta começava.
 * Usuário: "Avisos na primeira vez" (ideia 43). O jogo antigo não tinha tutorial; aqui ficavam só quatro dicas soltas pelo código. */
(function (g) {
  'use strict';
  const D = g.AoB.Data;

  D.firstTips = {
    // ---------- praça ----------
    move: { icon: 'advance', text: 'Ande com {left} e {right}. Segure {run} para correr.', touch: 'Arraste o direcional para andar, ou toque num lugar do mapa lá embaixo.' },
    npc: { icon: 'hand', text: 'Perto de uma porta ou de alguém, aperte {interact} para entrar ou conversar.', touch: 'Perto de uma porta ou de alguém, toque em Usar para entrar ou conversar.' },
    points: { icon: 'star', text: 'Você tem {n} pontos de atributo para gastar. Abra a Ficha ({sheet}).', touch: 'Você tem {n} pontos de atributo para gastar. Toque em Ficha, no alto da tela.', page: 'inicio' },
    wounded: { icon: 'heart', text: 'A vida não volta cheia entre as lutas. Durma (quarto da taverna ou beco) ou beba uma poção pela Bolsa ({item}).', touch: 'A vida não volta cheia entre as lutas. Durma (quarto da taverna ou beco) ou beba uma poção pela Bolsa.', page: 'vida' },
    fatigue: { icon: 'hourglass', text: 'Cansaço {n}: cada nível tira 8% da força e da esquiva. Dormir tira o cansaço.', page: 'vida' },
    order: { icon: 'flame', text: 'A Guardiã Hélia dá uma ronda por noite na praça, entre o Mercado Arcano e o Mestre de Estilos (o ponto claro no mapa da rua). Chegue perto e aperte {interact}.', touch: 'A Guardiã Hélia dá uma ronda por noite na praça, entre o Mercado Arcano e o Mestre de Estilos (o ponto claro no mapa da rua). Chegue perto e toque em Usar.', page: 'linhagens' },
    night: { icon: 'moon', text: 'Anoiteceu. Dois vampiros esperam no escuro entre as casas: chegue perto e aperte {interact} para desafiar. De dia eles somem.', touch: 'Anoiteceu. Dois vampiros esperam no escuro entre as casas: chegue perto e toque em Usar para desafiar. De dia eles somem.', page: 'vampiros' },
    gate: { icon: 'gate', text: 'Saia a pé: na placa do meio da Terra do Meio você escolhe a cidade (6 horas de estrada no total) ou a trilha da Floresta Ancestral. A caravana paga vai direto.', page: 'estrada' },
    beco: { icon: 'sleep', text: 'O beco é cama de graça, mas um ladrão pode levar ouro e uma peça. O quarto da taverna é seguro.', page: 'vida' },
    stable: { icon: 'paw', text: 'O estábulo vende o animal desta cidade (cada povo cria o seu, cada um com um jeito) e aluga por uma viagem: o alugado volta sozinho quando você chega.', page: 'montaria' },
    bank: { icon: 'coin', text: 'O ouro guardado no banco não vai para ladrão nem para a multa de derrota, e rende juros por dia.', page: 'vida' },
    // arena (src/game/arena.js): o dia da liga e o teto
    league: { icon: 'trophy', text: 'Cada cidade tem a sua liga: três divisões e um chefe no fim. São {n} lutas por dia, e o público cansa: a 1ª paga 100%, a 2ª 70%, a 3ª 40%. Os duelos rápidos não têm limite.', page: 'arena' },
    arena_cap: { icon: 'lock', text: 'Teto da divisão: aqui a arena não leva além do nível {n}. A experiência que passar fica guardada e entra quando você abrir a próxima divisão. Treino, bicos, cartaz, covis e estrada não têm teto.', page: 'arena' },
    // a primeira coroa: a liga seguinte fica em outra cidade e só aceita 5 níveis acima (o resultado da luta mostra a coroa)
    // primeira marca de estudo (src/game/arena.js): a derrota na escada vale alguma coisa na revanche
    study: { icon: 'eye', text: 'Perder também ensina: cada derrota para um rival da escada deixa uma marca de estudo (até {n}). Na revanche ele bate menos e tem menos vida. Vencer apaga as marcas.', page: 'arena' },
    crown_next: { icon: 'crown', text: 'A próxima liga fica em {city} e só aceita a partir do nível {n}. A arena daqui para no seu teto: os níveis que faltam vêm da estrada, da floresta, dos covis, do cartaz e do torneio.', page: 'arena' },
    // fontes de experiência fora da escada (src/game/side.js)
    discovery: { icon: 'flag', text: 'Lugar novo dá experiência na primeira vez: cada cidade, cada terra da estrada e a Floresta Ancestral.', page: 'fora' },
    mapkey: { icon: 'map', text: '{map} abre o mapa do mundo: a Terra do Meio no centro e toda estrada passando por ela.', touch: 'O botão Mapa, no alto, abre o mapa do mundo: a Terra do Meio no centro e toda estrada passando por ela.', page: 'mapa' },
    worldmap: { icon: 'map', text: 'As nuvens saem de onde você anda a pé (a caravana não mostra o caminho). Covis aparecem quando você passa perto da boca.', page: 'mapa' },
    journey: { icon: 'scroll', text: 'Jornada aceita. A primeira pista fica na estrada que sai desta cidade (para qualquer lado), antes do covil desta terra: o alfinete dourado no mapa da viagem mostra onde.', page: 'jornadas' },
    wanted: { icon: 'skull', text: 'Cartaz aceito. Depois das 20h, a pessoa do cartaz espera no Beco, no fim da rua. A recompensa vem por cima do que a luta paga.', page: 'fora' },
    tour: { icon: 'trophy', text: 'Torneio: três lutas seguidas e a vida não volta entre elas. Guarde as poções para a última.', page: 'fora' },
    // primeira chegada em cada cidade (vinda da estrada): o que só ela tem
    city_porto: { icon: 'gate', text: 'Porto: {weapons} custam 10% menos aqui e aparecem mais na Ferraria.' },
    city_gorkhal: { icon: 'skull', text: 'Gorkhal: {weapons} custam 10% menos aqui. No Mestre de Estilos, a aba Provas do Fosso.', page: 'provas' },
    city_sylvaneth: { icon: 'leaf', text: 'Sylvaneth: {weapons} custam 10% menos aqui. O Mercado Arcano tem o Ateliê, que faz brotar runas.', page: 'runas' },
    city_kharzum: { icon: 'anvil', text: 'Kharzum: {weapons} custam 10% menos aqui, e a Ferraria tem a Forja rúnica.', page: 'runas' },

    // ---------- estrada e floresta ----------
    road: { icon: 'advance', text: 'Siga para a direita: no fim do caminho fica {city}. A linha embaixo é o caminho: clique num ponto dela para ir até lá.', touch: 'Siga para a direita: no fim do caminho fica {city}. A linha embaixo é o caminho: toque num ponto dela para ir até lá.', page: 'estrada' },
    road_enc: { now: 1, icon: 'hand', text: 'Algo na beira do caminho. Aperte {interact} para ver; se não quiser, é só seguir andando.', touch: 'Algo na beira do caminho. Toque em Usar para ver; se não quiser, é só seguir andando.', page: 'encontros' },
    road_ambush: { now: 1, icon: 'sword', text: 'Gente armada à frente. Andando devagar e por trás, dá para atacar de surpresa ({interact}); correndo, eles notam antes. Se o "?" virar "!", vêm atrás: lute ou fuja.', touch: 'Gente armada à frente. Andando devagar e por trás, dá para atacar de surpresa (Usar); correndo, eles notam antes. Se o "?" virar "!", vêm atrás: lute ou fuja.', page: 'encontros' },
    // montaria (src/game/mount.js): o primeiro passeio e o faro do lobo
    mount: { now: 1, icon: 'boot', text: 'Montado: {run} galopa. {mount} sobe e apeia; apeado, o bicho segue você. Na luta e nos covis você desce sozinho.', touch: 'Montado: segure Correr para galopar. O botão Montar sobe e apeia; apeado, o bicho segue você. Na luta e nos covis você desce sozinho.', page: 'estrada' },
    lumes: { now: 1, icon: 'sparkle', text: 'Um lume! São sete soltos pelo Avesso, e os rosados fogem de quem chega perto. Junte todos no mesmo dia.', page: 'montaria' },
    mount_fly: { now: 1, icon: 'wings', text: 'Voando: nada no chão alcança você. A barrinha é o fôlego das asas, que volta com o Pégaso no chão. Solte {run} para pousar.', touch: 'Voando: nada no chão alcança você. A barrinha é o fôlego das asas, que volta com o Pégaso no chão. Solte Correr para pousar.', page: 'montaria' },
    mount_veil: { now: 1, icon: 'ghost', text: 'Breu: de noite, montado na Pantera, ninguém vê nem ouve você. Bandos e criaturas não vêm atrás.', page: 'montaria' },
    mount_scent: { now: 1, icon: 'eye', text: 'O lobo rosnou: tem alguém escondido ali na frente (a patinha vermelha). Vá devagar, contorne ou chegue de surpresa.', page: 'encontros' },
    // covis trancados (src/game/unlocks.js): o primeiro covil fechado, a primeira missão aceita e a sentinela do Círculo de Pedras
    unlock_sealed: { icon: 'lock', text: 'Este covil está trancado. Cada um abre com uma missão de alguém da taverna da cidade daquela terra (este: {city}). Sem prazo; cada etapa paga uma vez.', page: 'chaves' },
    cq_mark: { icon: 'scroll', text: 'Um sinal dourado em cima da cabeça: "!" é alguém com um pedido para você, "?" é pedido pronto para entregar. Chegue perto e converse ({interact}). A taverna lista os pedidos da cidade.', touch: 'Um sinal dourado em cima da cabeça: "!" é alguém com um pedido para você, "?" é pedido pronto para entregar. Chegue perto e converse. A taverna lista os pedidos da cidade.', page: 'pedidos' },
    cq_accept: { icon: 'scroll', text: 'Pedido aceito. A etapa da vez fica no canto da tela; o diário completo está na Ficha ({sheet}), aba Pedidos. Prazo e encomenda aparecem no cartão.', touch: 'Pedido aceito. A etapa da vez fica no canto da tela; o diário completo está na Ficha, aba Pedidos. Prazo e encomenda aparecem no cartão.', page: 'pedidos' },
    cq_keeper: { icon: 'scroll', text: 'Perto do portão fica quem guarda os pedidos deste lugar (o sinal dourado em cima da cabeça). Os moradores mudam todo dia; essa pessoa, não.', page: 'pedidos' },
    unlock_quest: { icon: 'key', text: 'Missão aceita. Só a etapa da vez aparece no caminho, com um losango dourado; a linha do caminho também mostra onde fica.', page: 'chaves' },
    unlock_sneak: { now: 1, icon: 'eye', text: 'A sentinela só vê quem se mexe na frente dela. Pare quando ela olhar para o seu lado ("?" enchendo) e ande quando ela virar. Correndo, ela percebe mais rápido; montado, de cara.', page: 'chaves' },
    road_night: { icon: 'moon', text: 'De noite a estrada muda: menos gente, bandos dormindo em volta do fogo e outros perigos. Uma fogueira conta como noite dormida.', page: 'encontros' },
    // criaturas da noite (src/game/prowl.js): o aviso diz COMO cada uma acha o herói — é o que deixa passar sem lutar
    prowl_carnical: { icon: 'skull', text: 'Carniçal comendo no meio da estrada: ele ouve, não vê. Andando devagar dá para passar; correndo, ele acorda e vem. Chegando de mansinho, ataque de surpresa ({interact}).', touch: 'Carniçal comendo no meio da estrada: ele ouve, não vê. Andando devagar dá para passar; correndo, ele acorda e vem. Chegando de mansinho, toque no botão de usar para atacar de surpresa.', page: 'encontros' },
    prowl_afogado: { icon: 'drop', text: 'Bolhas numa poça na beira da estrada: tem um afogado ali embaixo. Ele sobe quando alguém pisa perto e é lento. Passe correndo.', page: 'encontros' },
    prowl_vulto: { icon: 'ghost', text: 'Vulto à frente: só enxerga para onde olha. Passe pelas costas dele e corra; de frente, ele vê e vem. É mais rápido que você, mas desiste longe de onde estava.', page: 'encontros' },
    forest: { icon: 'tree', text: 'Três das sete Árvores Anciãs têm seiva hoje: o oco brilha dourado. O Coração Corrompido fica no fim da trilha.', page: 'floresta' },
    road_charge: { icon: 'sword', text: 'Quem vem correndo para cima de você, de arma na mão, corre mais que você: a luta é obrigatória e o primeiro golpe é dele, seja qual for a sua agilidade.', page: 'encontros' },
    road_cave: { now: 1, icon: 'skull', text: 'A boca de um covil. Lá dentro: três salas, um chefe e um baú, uma vez por semana. Aperte {interact} para ver a regra do lugar antes de entrar.', touch: 'A boca de um covil. Lá dentro: três salas, um chefe e um baú, uma vez por semana. Toque em Usar para ver a regra do lugar antes de entrar.', page: 'covis' },
    road_region: { now: 1, icon: 'flag', text: 'Uma subregião na beira da estrada: um lugar pequeno com regra própria, gente própria e uma loja que não existe em outro canto. Aperte {interact} para ler a regra antes de entrar.', touch: 'Uma subregião na beira da estrada: um lugar pequeno com regra própria, gente própria e uma loja que não existe em outro canto. Toque em Usar para ler a regra antes de entrar.', page: 'subregioes' },
    road_hunter: { now: 1, icon: 'scroll', text: 'Caçador de recompensa: seu rosto está no mural da Vila dos Desterrados. Ele corre mais que você e golpeia primeiro. Vencer tira uma estrela; perder custa 20% do ouro e limpa o nome.', page: 'subregioes' },
    region_mascaras: { icon: 'mask', text: 'Escolha uma máscara no varal. Raposa: a loja cobra menos, mas alguém tenta bater sua carteira (aperte {interact} na hora). Corvo: o Adivinho conta o que vem. Touro: os Touros desafiam no palco (3 por dia, perder não custa ouro).', touch: 'Escolha uma máscara no varal. Raposa: a loja cobra menos, mas alguém tenta bater sua carteira (toque no aviso na hora). Corvo: o Adivinho conta o que vem. Touro: os Touros desafiam no palco (3 por dia).', page: 'subregioes' },
    region_recife: { icon: 'wave', text: 'O relógio no alto mostra a maré. Na baixa, a gruta abre (um baú por dia) e o caminho de pedra leva de volta de graça; na alta, sair custa o barqueiro. Na mesa dos capitães, aposte em você mesmo.', page: 'subregioes' },
    region_feira: { icon: 'coin', text: 'Cada banca vem de uma terra e muda todo dia. Pechinche: acima do mínimo escondido do feirante, fecha; muito abaixo, ele se ofende e perde a paciência em dobro. Sem paciência, a peça some até amanhã.', page: 'subregioes' },
    region_necropole: { icon: 'skull', text: 'Você está vivo: morto acordado vem para cima e golpeia primeiro. De dia, três dormem nas covas e acordam se você chegar perto (correndo, de mais longe). De noite dá para cavar Terra de Cova. O mercado só vende a mortos.', page: 'subregioes' },
    region_uivos: { icon: 'paw', text: 'A anciã conta a lua. Lua cheia de noite: todo aldeão é lobo e ataca. Lua nova: o prateiro está na carroça. Quem é da vertente Fera nunca é atacado aqui.', page: 'subregioes' },
    region_cogumelos: { icon: 'shroom', text: 'Cada mancha de cogumelos dá para comer (o efeito muda todo dia) ou colher: colhido, vira ingrediente na Destilaria, no meio do Vale. A fada conta as cores por uma Seiva. Ao sair, o vale cobra horas: de 1 a 8.', page: 'subregioes' },
    alchemy: { icon: 'potion', text: 'O seu posto de alquimia abre as receitas; o ingrediente diz se dá para fazer agora. Cada destilação sobe o ofício, e o que sair vai para os itens da luta.', page: 'alquimia' },
    undead_potion: { now: 1, icon: 'potion', text: 'Vampiros só bebem a Poção de Essência (alquimia avançada); o Morto-Vivo não bebe poção de cura nenhuma. As outras ficam na bolsa.', page: 'alquimia' },
    region_gelo: { icon: 'snow', text: 'A barra azul é o calor do corpo: cai longe dos braseiros (correndo, cai o dobro) e enche perto deles. Vazia, o frio come a vida. Aqui nada se paga com ouro: tudo é troca por material.', page: 'subregioes' },
    region_mosteiro: { icon: 'bell', text: 'Aqui ninguém corre. Meditar ou fazer a oferenda dá devoção em dobro; com duas, o Abade aceita o seu juramento, de qualquer linhagem. O sino só abençoa entre 5h e 7h.', page: 'subregioes' },
    region_avesso: { icon: 'moon', text: 'O outro lado. Ninguém ataca quem chegou: a Fonte Negra fecha as feridas, o Lago devolve você mesmo para um duelo e a Feira vende o que a noite guarda.', page: 'subregioes' },
    region_desterrados: { icon: 'hand', text: 'Pare o ponteiro na faixa clara para roubar da banca. Errou: o dono bate primeiro e você ganha uma estrela no mural. Cada estrela manda um caçador atrás de você em cada viagem. O escrivão limpa o nome por ouro.', page: 'subregioes' },
    region_sol: { icon: 'sun', text: 'A barra vermelha é o calor: de dia sobe a cada passo fora da sombra do obelisco, e a sombra anda com a hora. Na sombra, ele baixa. O poço tira todo o calor por umas moedas. O culto só abre de noite.', page: 'subregioes' },
    cave: { icon: 'skull', text: 'Quem guarda a sala não deixa passar. A vida não volta entre as salas: beba uma poção na Bolsa, ou saia e volte depois (a sala vencida fica limpa até a semana virar). Aqui vale: {rule}.', page: 'covis' },

    // Vigília, parte 4 (src/ui/dawn.js, src/scenes/heaven.js)
    dawn_awake: { icon: 'wings', text: 'As asas sobem ao Céu: no Portão da cidade há um cartão novo. A sua Chama agora guarda até 8.', page: 'ceu' },
    sky_first: { icon: 'wings', text: 'Todo anjo na passagem vem para cima, e voa mais rápido do que você corre. Com pouca vida ele ajoelha: poupar vale o dobro aqui, matar marca você.', page: 'ceu' },
    ltz_aim: { now: 1, icon: 'eye', text: 'A arma apontada cai no próximo turno dele, nas casas acesas. O aviso diz como escapar.', page: 'ceu' },
    ltz_pair: { icon: 'eye', text: 'Duas armas de uma vez: existe sempre uma ação que escapa das duas.', page: 'ceu' },
    ltz_break: { now: 1, icon: 'sparkle', text: 'De joelhos ele leva muito mais dano. Ou pise numa arma caída: ela volta para o dono e sai da luta por um tempo.', page: 'ceu' },
    sky_kneel: { now: 1, icon: 'hand', text: 'De joelhos, ele não luta por dois turnos. Poupe (a chance está no botão) ou termine: cada anjo morto é um nível de imoralidade.', page: 'ceu' },
    sky_fault: { icon: 'bell', text: 'O portão do Céu só abre para quem poupa. Você matou um anjo: tire todas as marcas de imoralidade, toque o Sino do Perdão (perto da descida) e poupe os cinco que vierem testar você.', page: 'ceu' },
    sky_city: { icon: 'trophy', text: 'O Coliseu fica no meio da rua: MARLENIO II, IV, V e o GOAT, um de cada vez, e o prêmio é o truque do vencido. Marlene Abener troca ouro e Lágrimas por peças que só existem aqui. Do mirante, no fim, você desce em qualquer cidade.', page: 'ceu' },
    sky_immoral: { icon: 'wings', text: 'Imoralidade celestial: cada nível dá 20% de chance por dia de alguém atacar você na praça ou de um mercador não vender. Poupar 5 seres diferentes tira um nível.', page: 'ceu' },

    // ---------- luta ----------
    combat_range: { icon: 'sword', text: 'Cada arma tem um alcance (as casas douradas). Avance ({right}) ou recue ({left}) até o rival cair nele, e saia dele quando o rival carregar um golpe pesado.', touch: 'Cada arma tem um alcance (as casas douradas). Avance ou recue até o rival cair nele, e saia dele quando o rival carregar um golpe pesado.', page: 'combate' },
    combat_telegraph: { now: 1, icon: 'bolt', text: 'O rival está carregando um golpe pesado. Guarde ({down}), recue para fora do alcance ou atordoe: quem erra um golpe grande fica Exposto.', touch: 'O rival está carregando um golpe pesado. Guarde, recue para fora do alcance ou atordoe: quem erra um golpe grande fica Exposto.', page: 'combate' },
    combat_rite: { now: 1, icon: 'flame', text: 'Proteja a chama atrás de você. Quando a sombra puxar o ar (aviso vermelho), Guarde ({down}) ou atordoe: se o Sopro Frio passar, um pavio se apaga.', touch: 'Proteja a chama atrás de você. Quando a sombra puxar o ar (aviso vermelho), toque em Guardar ou atordoe: se o Sopro Frio passar, um pavio se apaga.' },
    combat_spare: { icon: 'hand', text: 'A runa acendeu: Poupar oferece ao rival a chance de desistir. Quanto menos vida ele tiver, mais chance. Gasta a vez.' },
    combat_shove: { now: 1, icon: 'hand', text: 'Encostado na borda, Recuar virou Empurrar: o rival volta 3 casas e pisa nas suas armadilhas. Só um por luta.', page: 'combate' },
    combat_foe_potion: { now: 1, icon: 'potion', text: 'O rival bebeu uma poção. As bolinhas verdes no nome mostram quantas cada um ainda pode beber: até 3 por luta.', page: 'combate' },
    combat_swap: { icon: 'swap', text: 'Você leva uma arma secundária nas costas. Trocar ({swap}) põe ela na mão e gasta a vez: abra de longe com o arco ou a besta e troque quando o rival chegar perto.', touch: 'Você leva uma arma secundária nas costas. O botão Trocar põe ela na mão e gasta a vez: abra de longe com o arco ou a besta e troque quando o rival chegar perto.', page: 'combate' },
    combat_dry: { now: 1, icon: 'bow', text: 'Acabou a munição: a peça agora bate como um porrete fraco. Recarregar ({reload}) enche a aljava, ou troque de arma ({swap}).', touch: 'Acabou a munição: a peça agora bate como um porrete fraco. Em Feitiços, Recarregar enche a aljava; ou toque em Trocar.', page: 'combate' },
    combat_basics: { icon: 'sparkle', text: 'Você já sabe três feitiços básicos: Fuga ({fuga}) abre distância, Salto ({salto}) cola no rival e Recarregar ({reload}) enche a aljava. Gastam mana e a vez.', touch: 'Você já sabe três feitiços básicos, no botão Feitiços: Fuga abre distância, Salto cola no rival e Recarregar enche a aljava. Gastam mana e a vez.', page: 'combate' },
    combat_leap: { now: 1, icon: 'advance', text: 'O rival saltou em cima de você. Recue, fuja ({fuga}) ou troque de arma ({swap}): colado, o arco e a besta atiram com menos dano e precisão.', touch: 'O rival saltou em cima de você. Recue, use a Fuga ou toque em Trocar: colado, o arco e a besta atiram com menos dano e precisão.', page: 'combate' },
    combat_disarmed: { now: 1, icon: 'hand', text: 'O chicote arrancou sua arma. Você luta de punhos até pegar do chão: o botão Pegar a arma ({swap}) gasta a vez.', touch: 'O chicote arrancou sua arma. Você luta de punhos até tocar em Pegar a arma, que gasta a vez.', page: 'combate' },
    combat_exposed: { now: 1, icon: 'eye', text: 'O rival está Exposto: seu golpe dá 25% a mais neste turno. Ataque agora.', page: 'combate' },
    combat_resource: { icon: 'flame', text: '{res} no máximo (a barra embaixo da vida). {how}', page: 'estilos' },
    combat_revide: { now: 1, icon: 'guard', text: 'Ele segurou o seu golpe na guarda: o próximo golpe dele sai mais forte (Revide). Guarde ({down}) agora, e da próxima vez espere ele baixar a guarda.', touch: 'Ele segurou o seu golpe na guarda: o próximo golpe dele sai mais forte (Revide). Guarde agora, e da próxima vez espere ele baixar a guarda.', page: 'inteligencia' },
    combat_read: { now: 1, icon: 'eye', text: 'O olho no botão: você repetiu tanto esse golpe que o rival já sabe desviar. Use outro por uns turnos e ele esquece.', page: 'inteligencia' },
    combat_held: { now: 1, icon: 'hourglass', text: 'Ele viu que você sempre responde igual e segurou o golpe pesado mais um turno. Guarde de novo, saia do alcance ou bata primeiro.', page: 'inteligencia' },
    combat_potion: { now: 1, icon: 'potion', text: 'Vida baixa e poção na bolsa: abra os itens ({item}). Gastar um turno bebendo vale mais que cair.', touch: 'Vida baixa e poção na bolsa: toque em Itens. Gastar um turno bebendo vale mais que cair.', page: 'vida' },
    loot: { icon: 'bag', text: 'Peça nova na bolsa. Vista na Ficha ({sheet}), aba Inventário: o que você veste aparece no herói.', touch: 'Peça nova na bolsa. Vista na Ficha, aba Inventário: o que você veste aparece no herói.', page: 'equipamento' },
  };
})(typeof window !== 'undefined' ? window : globalThis);
