/* Runas — dados puros. As regras de combate vivem em src/game/runes.js (ITEM_RULES 'ru_<id>'); a forja e o ateliê também.
 *
 * Por que runas e não "+x de atributo" (como no jogo antigo, js/runes.js: critBonus/defense/hpBonus somados à peça): no jogo novo
 * toda peça tem uma REGRA, e o encantamento já muda o que a arma faz ao acertar. A runa precisa de um terceiro verbo, diferente dos
 * dois. Cada uma abaixo foi conferida contra a lista de verbos em uso (regras de item, encantamentos, linhagens e estilos): nenhuma
 * repete. Ex.: "segurar a vida em 1" já é o Mártir da Luz e "ficar parado acumula" já são as Raízes Firmes da Natureza, então ficaram
 * de fora.
 *
 * Duas culturas, duas experiências (a ideia boa do jogo antigo, melhorada):
 *  - Kharzum FORJA runas anãs nas armaduras. O grau (I a III) sai do martelo: um minijogo de três batidas no ponto do metal. No jogo
 *    antigo a "técnica" era o nível do herói e o "processo" um dado; aqui a técnica é a mão do jogador.
 *  - Sylvaneth CULTIVA runas élficas em arma, arremesso, anel e amuleto. O resultado é sempre o mesmo (a precisão élfica do jogo
 *    antigo), mas a runa nasce no grau I e cresce com as vitórias de quem a carrega: paciência em vez de sorte. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;
  const pct = (a, gr) => a[Math.max(0, Math.min(2, gr | 0))];

  // estados novos (sempre ícone + nome + número na barra de estados)
  Object.assign(D.statuses, {
    tired:  { name: 'Cansaço', icon: 'sleep', kind: 'bad', stack: 3, desc: 'Cada golpe que bateu numa guarda com a Runa do Cerco cansa o braço: menos dano até o fim da luta (até 3 vezes).' },
    burden: { name: 'Fardo', icon: 'hourglass', kind: 'bad', stack: 1, desc: 'Parte de um golpe pesado ficou para depois: é paga em partes no começo dos próximos turnos. Guardar quando a parcela chega apaga metade dela.' },
  });

  D.runeCultures = {
    anao: { id: 'anao', name: 'Runas anãs', city: 'kharzum', place: 'Forja de Kharzum', color: '#ff9a3c', glow: 'rgba(255,150,60,', icon: 'anvil',
      slots: ['body', 'head', 'offhand', 'hands', 'legs', 'feet'], verb: 'Forjar', mat: 'ferro_estrela',
      how: 'Forjadas a martelo nas armaduras. O grau sai das suas batidas: três golpes no ponto do metal.' },
    elfo: { id: 'elfo', name: 'Runas élficas', city: 'sylvaneth', place: 'Ateliê de Sylvaneth', color: '#7fe0a0', glow: 'rgba(120,230,160,', icon: 'leaf',
      slots: ['weapon', 'ranged', 'ring', 'charm'], verb: 'Cultivar', mat: 'seiva',
      how: 'Cultivadas em arma, arremesso, anel ou amuleto. Nascem no grau I e crescem com as vitórias de quem as carrega.' },
  };

  // g = grau 0..2 (I, II, III). desc(g) é o texto que o jogador lê; os números vêm da mesma tabela que a regra usa (src/game/runes.js)
  D.runeNums = {
    cerco: [0.06, 0.08, 0.10], crisol: [1, 2, 3], mente: [0.25, 0.35, 0.45], fardo: [0.30, 0.40, 0.50],
    canto: [0.25, 0.35, 0.45], olho: [0.20, 0.35, 0.50], orvalho: [0.03, 0.04, 0.05], espinheiro: [0.03, 0.04, 0.05],
  };
  const N = D.runeNums;
  D.runes = {
    // ---- anãs (Forja de Kharzum): esperar o inimigo cansar ----
    cerco: { id: 'cerco', culture: 'anao', name: 'Runa do Cerco', icon: 'shield', glyph: 'cerco', verb: 'Cansa quem bate',
      desc: gr => `Cada golpe que a sua guarda segura cansa quem bateu: Cansaço (até 3) tira ${Math.round(pct(N.cerco, gr) * 100)}% do dano dele por vez, até o fim da luta.` },
    crisol: { id: 'crisol', culture: 'anao', name: 'Runa do Crisol', icon: 'swap', glyph: 'crisol', verb: 'Devolve o mal',
      desc: gr => `${['Uma vez', 'Duas vezes', 'Três vezes'][gr | 0]} por luta, o sangramento, a queimadura ou o veneno que pegaria em você volta para quem causou.` },
    mente: { id: 'mente', culture: 'anao', name: 'Runa da Mente de Pedra', icon: 'mana', glyph: 'mente', verb: 'A mana apara',
      desc: gr => `Com mais da metade da mana, ${Math.round(pct(N.mente, gr) * 100)}% do dano de cada golpe que você leva sai da mana em vez da vida.` },
    fardo: { id: 'fardo', culture: 'anao', name: 'Runa do Fardo', icon: 'hourglass', glyph: 'fardo', verb: 'Adia o golpe pesado',
      desc: gr => `Golpe pesado (avisado) ou crítico que você leva não entra de uma vez: ${Math.round(pct(N.fardo, gr) * 100)}% vira Fardo, pago nos seus 2 próximos turnos. Guardar quando a parcela chega apaga metade dela.` },
    // ---- élficas (Ateliê de Sylvaneth): a distância e o tempo certos ----
    canto: { id: 'canto', culture: 'elfo', name: 'Runa do Canto', icon: 'music', glyph: 'canto', verb: 'O golpe ecoa',
      desc: gr => `Golpe comum que acerta deixa a arma cantando: no começo do seu próximo turno o canto corta de novo com ${Math.round(pct(N.canto, gr) * 100)}% daquele dano, de qualquer distância.` },
    olho: { id: 'olho', culture: 'elfo', name: 'Runa do Olho Fino', icon: 'eye', glyph: 'olho', verb: 'Distância exata',
      desc: gr => `Arremesso feito ${gr >= 2 ? 'da distância máxima dele (ou a 1 casa dela)' : 'exatamente da distância máxima dele'} é crítico garantido e causa +${Math.round(pct(N.olho, gr) * 100)}% no crítico.` },
    orvalho: { id: 'orvalho', culture: 'elfo', name: 'Runa do Orvalho', icon: 'drop', glyph: 'orvalho', verb: 'Cura quem não é tocado',
      desc: gr => `No começo do seu turno, se você não perdeu vida desde o turno anterior, recupera ${Math.round(pct(N.orvalho, gr) * 100)}% da vida.` },
    espinheiro: { id: 'espinheiro', culture: 'elfo', name: 'Runa do Espinheiro', icon: 'trap', glyph: 'espinheiro', verb: 'Pune quem avança',
      desc: gr => `Quem Avança para cima de você pisa em espinhos: perde ${Math.round(pct(N.espinheiro, gr) * 100)}% da vida e fica Lento por 1 turno (se já estiver Lento, só os espinhos).` },
  };
  D.runeOrder = ['cerco', 'crisol', 'mente', 'fardo', 'canto', 'olho', 'orvalho', 'espinheiro'];
  D.runeGrades = ['I', 'II', 'III'];
  D.runePrice = [90, 200, 450, 900, 1800];             // ouro, pelo tier da peça (um pouco abaixo do encantamento: a runa pede material)
  D.runeMatCost = [1, 1, 2, 2, 3];                     // Ferro-Estrela (anã) ou Seiva Ancestral (élfica), pelo tier da peça
  D.runeGrowth = [3, 8];                               // vitórias com a peça equipada para a runa élfica chegar ao grau II e ao III
  // Ofício de forja (pedido: "As runas para armadura (dos mineiros) estão muito difíceis de pegar grau maior que I, faça o minigame ir
  // ficando mais fácil conforme a experiência de forja"). Cada sessão no martelo dá experiência: FORGE_XP.base por sessão (errar também
  // ensina) e mais um ponto por nota das batidas (0 a 6). Cada posto deixa o ponto dourado `zone` maior e a marca `period` mais lenta.
  // Medido com um jogador simulado (erro de tempo e atraso de tela; tools em docs §4.48): no celular, o grau II ou mais saía em 34% das
  // forjas e o III em 4%; com o toque lido na hora certa, 58% e 12% no posto 0; 94% e 46% no posto 3; 99% e 72% no posto 5. O hábil
  // continua tirando mais: a mão ainda decide, o ofício só dá folga.
  D.forgeRanks = [
    { xp: 0, name: 'Aprendiz' }, { xp: 5, name: 'Ajudante de Fole' }, { xp: 12, name: 'Malhador' },
    { xp: 22, name: 'Ferreiro' }, { xp: 35, name: 'Mestre-Ferreiro' }, { xp: 50, name: 'Mão de Kharzum' },
  ];
  D.forgeEase = { zone: 0.15, period: 0.10 };          // por posto: +15% de largura do ponto, marca 10% mais lenta
  D.forgeXp = { base: 3 };                              // + a soma das notas das três batidas

  // material novo da forja: cai das lutas de arena (Kharzum dobra a chance) e dos rivais da escada
  D.mats.ferro_estrela = { id: 'ferro_estrela', name: 'Ferro-Estrela', plural: 'Ferros-Estrela', icon: 'star', color: '#9fc4ff',
    desc: 'Metal caído do céu que só um martelo anão dobra. Cai das lutas de arena (em Kharzum, o dobro) e dos rivais da escada. A Forja de Kharzum grava runas com ele.' };
})(typeof window !== 'undefined' ? window : globalThis);
