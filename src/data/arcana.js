/* Encantamentos de arma — dados puros. A execução vive em src/game/enchant.js (regras de combate com o mesmo id).
 * Regra de design: cada encantamento tem um VERBO próprio, diferente das regras de item que já existem (Ardente queima por
 * chance; a Brasa acumula e explode; Gélido deixa lento; a Geada acumula e congela). Nada de "fogo = +x% de dano". */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;

  // estados novos usados pelos encantamentos (sempre ícone + nome + número)
  Object.assign(D.statuses, {
    ember:  { name: 'Brasa',  icon: 'flame', kind: 'bad', stack: 3, desc: 'Cada golpe encantado com fogo soma uma Brasa. Na terceira, ela explode: dano de fogo que ignora armadura e queimadura.' },
    frost:  { name: 'Geada',  icon: 'snow',  kind: 'bad', stack: 3, desc: 'Cada golpe encantado com gelo soma uma Geada. Na terceira, o alvo congela e perde a próxima ação.' },
    poison: { name: 'Veneno', icon: 'skull', kind: 'bad', stack: 1, desc: 'Perde um pouco de vida e 4 de mana por turno, e toda cura recebida cai pela metade.' },
  });

  // elemento → criaturas que sofrem 25% a mais (as linhagens e as criaturas da noite herdam a mesma tabela)
  D.weakness = { vampiro: ['sagrado', 'fogo'], sombra: ['sagrado'], luz: ['profano'], fera: ['fogo'], corrompido: ['sagrado', 'fogo'] };
  D.creatureNames = { vampiro: 'vampiro', sombra: 'sombra', luz: 'luz', fera: 'fera', corrompido: 'corrompido' };

  // league: categoria de força mínima da divisão aberta (Game.openTier) para o arcanista aceitar o serviço; mats: materiais além do ouro
  D.enchants = {
    fogo: { id: 'fogo', name: 'Brasa Viva', icon: 'flame', color: '#ff8a3a', glow: 'rgba(255,140,60,', league: 0, verb: 'Acumula e explode',
      desc: 'Cada golpe que acerta deixa uma Brasa no alvo. Na terceira, a brasa explode: dano de fogo que ignora armadura e queima por 2 turnos.' },
    gelo: { id: 'gelo', name: 'Geada Eterna', icon: 'snow', color: '#9fd8ff', glow: 'rgba(150,210,255,', league: 0, verb: 'Acumula e congela',
      desc: 'Cada golpe que acerta deixa uma Geada. Na terceira, o alvo congela e perde a próxima ação (respeita a imunidade a atordoamento).' },
    raio: { id: 'raio', name: 'Faísca Rúnica', icon: 'bolt', color: '#ffe46a', glow: 'rgba(255,230,110,', league: 0, verb: 'Pune a guarda',
      desc: 'Acertar quem está Guardando descarrega um choque: metade do dano bloqueado volta e a guarda dele quebra (Quebra-guarda, 2 turnos). Críticos soltam um arco extra.' },
    veneno: { id: 'veneno', name: 'Peçonha', icon: 'skull', color: '#8be070', glow: 'rgba(130,220,110,', league: 1, verb: 'Corta cura e mana',
      desc: '35% de envenenar por 3 turnos: o alvo perde vida e 4 de mana por turno, e toda cura dele cai pela metade.' },
    sangue: { id: 'sangue', name: 'Lâmina Sedenta', icon: 'drop', color: '#e0444a', glow: 'rgba(230,70,80,', league: 1, verb: 'Reabre feridas',
      desc: 'Golpe em quem sangra reabre a ferida: todo o sangramento que faltava sai de uma vez. Sem sangramento, 20% de abrir um.' },
    sagrado: { id: 'sagrado', name: 'Bênção Solar', icon: 'sun', color: '#fff1b0', glow: 'rgba(255,240,170,', league: 2, verb: 'Dissipa e purifica',
      desc: '35% de dissipar uma proteção do alvo (barreira, fúria ou evasão). Vampiros, sombras e corrompidos sofrem 25% a mais.' },
    profano: { id: 'profano', name: 'Pacto Sombrio', icon: 'moon', color: '#b07aff', glow: 'rgba(170,110,255,', league: 2, mats: { ess_vamp: 2 }, verb: 'Paga com sangue',
      desc: 'Cada golpe custa 3% da sua vida e causa 30% a mais. Abaixo de 30% de vida o custo some e o golpe cura 20% do dano. Seres de luz sofrem 25% a mais.' },
  };
  D.enchantOrder = ['fogo', 'gelo', 'raio', 'veneno', 'sangue', 'sagrado', 'profano'];
  D.enchantPrice = [120, 260, 560, 1100, 2200];        // por nível da arma

  // materiais (contam na bolsa de materiais, não ocupam quadrado): caem de criaturas e servem para rituais e encantamentos
  D.mats = {
    ess_vamp: { id: 'ess_vamp', name: 'Essência Vampírica', plural: 'Essências Vampíricas', icon: 'drop', color: '#c43a4a', desc: 'Sangue escuro que não coagula. Cai de vampiros, que só saem à noite.' },
    lagrima: { id: 'lagrima', name: 'Lágrima de Vigília', plural: 'Lágrimas de Vigília', icon: 'sparkle', color: '#fff1b0', desc: 'Uma gota de luz que não se apaga. O Templo dá uma a cada vitória de quem jurou a Vigília.' },
    seiva: { id: 'seiva', name: 'Seiva Ancestral', plural: 'Seivas Ancestrais', icon: 'leaf', color: '#e0b84a', desc: 'Resina dourada das árvores velhas da Floresta Ancestral. Três árvores dão seiva por dia; os vultos da noite deixam um pouco.' },
    presa: { id: 'presa', name: 'Presa de Lobo', plural: 'Presas de Lobo', icon: 'fang', color: '#e8dcc0', desc: 'Troféu que os caçadores da trilha arrancam dos lobos. O Espírito da Floresta troca duas pela Bênção.' },
  };
})(typeof window !== 'undefined' ? window : globalThis);
