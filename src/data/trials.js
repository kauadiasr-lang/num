/* Provas dos Mestres de Gorkhal — dados. A regra (o que a prova trava ou muda) é lida pelo motor de combate (trialOf em
 * src/game/combat.js); o prêmio é uma Marca de Guerra (regra mk_* em src/game/trials.js) mais pontos de atributo.
 *
 * O que mudou em relação ao jogo antigo (legacy/js/orctraining.js): lá o mestre era um menu que pedia uma condição na PRÓXIMA luta
 * qualquer ("vença sem magia") e pagava pontos de atributo. Aqui o próprio mestre entra no Fosso com você, a regra está escrita na
 * tela e trava os botões que ela proíbe (com o motivo), duas provas mudam a condição de vitória (aguentar / vencer depressa), e o
 * prêmio é uma regra nova de luta que você escolhe usar — não só +x num número. A cultura orc continua a mesma: conquista, nunca
 * compra (as provas não custam ouro e não pagam ouro). */
(function (g) {
  'use strict';
  const D = g.AoB.Data;

  const ORC = (o) => Object.assign({ sex: 'm', skin: '#6a8a4a', hair: '#1a1410', tint: '#3a3a3a', plume: '#d6483f', hairStyle: 1, beard: 0, scale: 1.04 }, o);
  D.trialMasters = {
    punho: { id: 'punho', name: 'Krag Punho-de-Pedra', title: 'Mestre do Punho', icon: 'fist', weapon: 'fist', body: 'medium', ai: 'bruto', lv: 0, hp: 1.15, dm: 1,
      profile: { for: 4, def: 3, agi: 2, pre: 1 }, skills: ['power_strike', 'h_cleave'], rule: { noSpells: true },
      ruleText: 'Sem magia: feitiços, curas e escudos arcanos ficam travados. O grito de guerra vale.', look: ORC({ tint: '#7a2a2a', hairStyle: 4 }),
      line: 'Feitiço é pedir licença ao mundo. Orc não pede.', tip: 'Sem magia, o que sobra é o golpe e o grito de guerra. Fúria antes de encostar e golpes seguidos.', mark: 'punho', pts: 2 },
    armas: { id: 'armas', name: 'Ugra Sete-Lâminas', title: 'Mestra de Armas', icon: 'axe', weapon: 'axe', body: 'medium', ai: 'duelista', lv: 0, hp: 1.1, dm: 1,
      profile: { for: 3, agi: 3, def: 2, pre: 2 }, skills: ['deep_cut', 'h_cleave'], rule: { noSkills: true },
      ruleText: 'Só golpes comuns: habilidades e feitiços travados. Arremessos e itens valem.', look: ORC({ sex: 'f', skin: '#5f7f42', hair: '#b8b0a0', hairStyle: 3, tint: '#6a3a3a' }),
      line: 'Sete lâminas, sete lições. Todas dizem a mesma coisa: corte.', tip: 'Só golpes comuns: a distância e a guarda decidem. Guarde quando ela avisar o golpe pesado e bata no turno seguinte.', mark: 'armas', pts: 2 },
    forca: { id: 'forca', name: 'Grommek Pé-de-Rocha', title: 'Mestre da Força', icon: 'hammer', weapon: 'hammer', body: 'heavy', ai: 'bruto', lv: 0, hp: 1.4, dm: 1.15,
      profile: { for: 5, def: 3, agi: 0, pre: 1 }, skills: ['power_strike', 'h_crush'], rule: { noRetreat: true, noGuard: true },
      ruleText: 'Sem recuar e sem guardar: um orc só anda para a frente.', look: ORC({ skin: '#71914f', hairStyle: 4, beard: 1, scale: 1.1 }),
      line: 'Passo para trás é passo que o inimigo ganha. Aqui ninguém ganha passo de graça.', tip: 'Sem recuar e sem guardar, o arco não serve: leve uma arma de perto. Poção cedo, não no fim.', mark: 'forca', pts: 2 },
    resistencia: { id: 'resistencia', name: 'Dura Casco-de-Ferro', title: 'Mestra da Resistência', icon: 'shield', weapon: 'hammer', body: 'heavy', ai: 'bruto', lv: 1, hp: 3, dm: 1.8,
      profile: { for: 4, def: 5, agi: 0, pre: 1 }, skills: ['power_strike', 'h_crush'], rule: { survive: 8 },
      ruleText: 'Aguente 8 turnos de pé. Ela bate como uma avalanche e quase não cai: a vitória é não cair.', look: ORC({ sex: 'f', skin: '#6a8a4a', hair: '#3a2a1a', hairStyle: 3, tint: '#4a4a4a' }),
      line: 'Todo mundo sabe bater. Me mostra que sabe apanhar.', tip: 'Você não precisa derrubá-la: Guardar corta o dano e anula críticos. Aguente os 8 turnos.', mark: 'cicatriz', pts: 2 },
    caca: { id: 'caca', name: 'Zhak Língua-de-Vento', title: 'Mestre da Caça', icon: 'dagger', weapon: 'dagger', body: 'light', ai: 'duelista', lv: 0, hp: 0.45, dm: 0.9,
      profile: { agi: 5, pre: 3, for: 2, def: 0 }, skills: ['deep_cut', 'h_knives'], rule: { maxRounds: 6 },
      ruleText: 'Vença em até 6 turnos. No 7º, a caça escapa e a prova acaba.', look: ORC({ skin: '#5f8a5a', hair: '#2a1a1a', hairStyle: 1, tint: '#2a4a3a', scale: 0.98 }),
      line: 'A presa que você deixa pensar vira caçador.', tip: 'A caça escapa no 7º turno. Avance logo e troque golpes desde o começo — jogar seguro aqui é perder.', mark: 'caca', pts: 2 },
    fosso: { id: 'fosso', name: 'Varkhul, o Fosso Vivo', title: 'Mestre do Fosso', icon: 'skull', weapon: 'axe', body: 'heavy', ai: 'bruto', lv: 2, hp: 1.3, dm: 1.05, champion: true, needsAll: true,
      profile: { for: 5, def: 4, agi: 1, pre: 2 }, skills: ['power_strike', 'warcry', 'h_cleave'], rule: { noItems: true, foeRamp: 0.04 },
      ruleText: 'Sem itens. A cada turno, ele fica 4% mais forte: não deixe a luta durar.', look: ORC({ skin: '#5a7a3a', hair: '#e8dcc8', hairStyle: 2, beard: 2, tint: '#1a1a1a', plume: '#e6bf5a', scale: 1.14 }),
      line: 'Cinco mestres te ensinaram a lutar. Eu vou te ensinar a terminar.', tip: 'Ele cresce a cada turno e não há poção: gaste os golpes fortes cedo, enquanto ele ainda é o mais fraco que vai ser.', mark: 'fosso', pts: 4 },
  };
  D.trialOrder = ['punho', 'armas', 'forca', 'resistencia', 'caca', 'fosso'];
  // Ajuste medido com os bots (scratch trialbal.js; nível 10, 24 sementes, % de vitórias): cada prova premia jogar a regra.
  //   Punho  hábil 100 · descuidado 67      Armas  hábil 50 · descuidado 42
  //   Força  hábil 96 · descuidado 63 · arqueiro 0 (sem recuar, o arco tem de trocar de arma: é a decisão da prova)
  //   Resistência  hábil 96 · descuidado 25 (quem só ataca cai: é preciso guardar)
  //   Caça   hábil 42 · descuidado 83 (o cauteloso demora demais: é preciso arriscar)
  //   Fosso  hábil 50 · os outros estilos 0–13 no nível 10 (é a última; quem chega com os cinco já está mais forte)

  // Marcas de Guerra: cada uma é um verbo novo (nenhuma outra peça do jogo faz isso). Dá para usar 2 ao mesmo tempo; a do Fosso abre a 3ª.
  D.marks = {
    punho: { id: 'punho', name: 'Marca do Punho', icon: 'fist', color: '#d6483f', verb: 'Bater recarrega', desc: 'Golpe comum que acerta recupera 6% da mana.' },
    armas: { id: 'armas', name: 'Marca das Armas', icon: 'axe', color: '#e6bf5a', verb: 'Primeiro sangue', desc: 'O primeiro golpe comum que acerta, em cada luta, é crítico.' },
    forca: { id: 'forca', name: 'Marca da Força', icon: 'advance', color: '#e0933a', verb: 'Avançar protege', desc: 'Avançar dá uma barreira de 5% da vida (até 3 vezes por luta).' },
    cicatriz: { id: 'cicatriz', name: 'Marca da Cicatriz', icon: 'heart', color: '#a8302a', verb: 'De pé por um fio', desc: 'Uma vez por luta, abaixo de 25% da vida: Fúria por 3 turnos (+25% de dano).' },
    caca: { id: 'caca', name: 'Marca da Caça', icon: 'bolt', color: '#6dbb8a', verb: 'Primeiro a agir', desc: 'Você sempre age primeiro na luta (se o rival também tiver, volta a valer a agilidade).' },
    fosso: { id: 'fosso', name: 'Marca do Fosso', icon: 'skull', color: '#9a7bd0', verb: 'Lenda que assusta', desc: 'O inimigo começa a luta com Medo: recua sozinho no começo dos dois primeiros turnos e bate 20% mais fraco. Abre o 3º espaço de marca.' },
  };
  D.markOrder = ['punho', 'armas', 'forca', 'cicatriz', 'caca', 'fosso'];
})(typeof window !== 'undefined' ? window : globalThis);
