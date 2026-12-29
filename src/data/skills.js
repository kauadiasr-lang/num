/* Habilidades, estados e estilos de combate — dados puros. A execução (efeitos "special") vive em src/game/combat.js.
 * Regra de design: cada habilidade tem um VERBO próprio (investir, atordoar, armar, curar, barrar, marcar...), nunca só "dano maior". */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data;

  // ---------- estados (sempre ícone + nome + número, nunca só cor) ----------
  D.statuses = {
    bleed:   { name: 'Sangramento', icon: 'drop',    kind: 'bad',  stack: 3, desc: 'Perde vida no início de cada turno. Acumula até 3 vezes.' },
    burn:    { name: 'Queimadura',  icon: 'flame',   kind: 'bad',  stack: 1, desc: 'Dano de fogo no início de cada turno; ignora armadura.' },
    stun:    { name: 'Atordoado',   icon: 'stun',    kind: 'bad',  stack: 1, desc: 'Perde a próxima ação. Depois fica imune por 3 turnos.' },
    slow:    { name: 'Lento',       icon: 'snow',    kind: 'bad',  stack: 1, desc: 'Move 1 casa a menos e esquiva menos.' },
    exposed: { name: 'Exposto',     icon: 'eye',     kind: 'bad',  stack: 1, desc: 'Errou um golpe grande: recebe +25% de dano por 2 turnos.' },
    weaken:  { name: 'Quebra-guarda', icon: 'debuff', kind: 'bad', stack: 1, desc: 'Defesa reduzida em 25%.' },
    marked:  { name: 'Marcado',     icon: 'pin',     kind: 'bad',  stack: 1, desc: 'Recebe +15% de dano de todas as fontes.' },
    barrier: { name: 'Barreira',    icon: 'barrier', kind: 'good', stack: 1, desc: 'Absorve dano antes da vida.' },
    evade:   { name: 'Evasão',      icon: 'evade',   kind: 'good', stack: 1, desc: 'Esquiva de qualquer golpe de alvo único.' },
    fury:    { name: 'Fúria',       icon: 'buff',    kind: 'good', stack: 1, desc: 'Causa +25% de dano.' },
    guard:   { name: 'Guarda',      icon: 'guard',   kind: 'good', stack: 1, desc: 'Reduz o dano do próximo golpe e anula críticos.' },
    rested:  { name: 'Descansado',  icon: 'bed',     kind: 'good', stack: 1, desc: '+10% de experiência nas próximas lutas.' },
    anchor:  { name: 'Ancorado', icon: 'hourglass', kind: 'good', stack: 1, desc: 'No começo do seu 2º turno, a vida volta ao ponto em que estava ao conjurar (até 35% da vida máxima).' },
    net:     { name: 'Enredado', icon: 'net', kind: 'bad', stack: 1, pin: true, desc: 'Preso na rede: não avança, não recua e não dá investidas no próximo turno. Ainda golpeia, guarda e usa habilidades.' },
    grav:    { name: 'Gravidade', icon: 'vortex', kind: 'bad', stack: 1, pin: true, desc: 'Preso pelo Poço de Gravidade: não avança, não recua e não dá investidas neste turno.' },
    mirror:  { name: 'Imagens', icon: 'mirror', kind: 'good', stack: 2, desc: 'Cada golpe que acertaria pode acertar uma imagem (2 em 3 com duas, 1 em 2 com uma), que recebe tudo e se desfaz.' },
  };

  const S = D.skills = {};
  const sk = (id, o) => { S[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [] }, o); };

  // ---------- habilidades comuns (aprendidas por tomos ou da origem) ----------
  sk('power_strike', { name: 'Golpe Poderoso', icon: 'sword', cost: { mp: 8 }, cd: 2, mult: 1.55, desc: 'Um golpe carregado de força. Dano ×1,55.' });
  sk('feint', { name: 'Finta', icon: 'dagger', cost: { mp: 6 }, cd: 2, mult: 0.85, accBonus: 25, ignoresGuard: true, desc: 'Engana a guarda: +25% de precisão e ignora Guardar.' });
  sk('bash', { name: 'Pancada de Escudo', icon: 'shield', cost: { mp: 10 }, cd: 4, mult: 0.7, range: [1, 1], needs: 'shield', status: [{ id: 'stun', ch: 60, turns: 1 }], desc: 'Exige escudo. 60% de atordoar. Só corpo a corpo.' });
  sk('deep_cut', { name: 'Corte Profundo', icon: 'drop', cost: { mp: 8 }, cd: 3, mult: 0.9, status: [{ id: 'bleed', ch: 100, turns: 3, power: 0.12 }], desc: 'Causa sangramento por 3 turnos.' });
  sk('fireball', { name: 'Bola de Fogo', icon: 'flame', cost: { mp: 14 }, cd: 2, mult: 1.3, range: [2, 6], stat: 'int', status: [{ id: 'burn', ch: 60, turns: 3, power: 0.1 }], desc: 'Magia de 2 a 6 casas. 60% de queimar.' });
  sk('frost_lance', { name: 'Lança de Gelo', icon: 'snow', cost: { mp: 12 }, cd: 3, mult: 1.1, range: [2, 6], stat: 'int', status: [{ id: 'slow', ch: 85, turns: 2 }], desc: 'Magia de 2 a 6 casas. Deixa o alvo lento.' });
  sk('mend', { name: 'Bênção Curativa', icon: 'heart', kind: 'heal', cost: { mp: 16 }, cd: 4, heal: 0.3, desc: 'Cura 30% da vida máxima (+Inteligência).' });
  sk('arcane_shield', { name: 'Escudo Arcano', icon: 'barrier', kind: 'buff', cost: { mp: 14 }, cd: 4, barrier: 0.2, desc: 'Barreira de 20% da vida máxima (+Inteligência).' });
  sk('warcry', { name: 'Grito de Guerra', icon: 'buff', kind: 'buff', cost: { mp: 10 }, cd: 5, self: [{ id: 'fury', turns: 3 }], desc: '+25% de dano por 3 turnos.' });
  sk('volley', { name: 'Rajada', icon: 'bow', cost: { mp: 10 }, cd: 3, mult: 0.62, hits: 2, range: [3, 7], needs: 'bow', desc: 'Exige arco. Duas flechas a 3–7 casas.' });
  sk('shadow_step', { name: 'Passo de Sombra', icon: 'evade', kind: 'move', cost: { mp: 10 }, cd: 4, self: [{ id: 'evade', turns: 1 }], move: -2, desc: 'Recua 2 casas e esquiva o próximo golpe.' });
  sk('set_trap', { name: 'Armadilha de Estacas', icon: 'trap', kind: 'trap', cost: { mp: 8 }, cd: 3, mult: 0.9, trap: { ahead: 2 }, status: [{ id: 'bleed', ch: 100, turns: 2, power: 0.1 }, { id: 'slow', ch: 100, turns: 2 }], desc: 'Arma uma armadilha 2 casas à frente. Quem pisar sangra e fica lento.' });
  // ---------- feitiços (Mercado Arcano, um por dia): cada um com um verbo que nenhuma outra técnica tem ----------
  sk('blink', { name: 'Lampejo', icon: 'sparkle', kind: 'move', spell: true, blink: true, cost: { mp: 12 }, cd: 5, desc: 'Teleporte: de longe (3+ casas) aparece colado no oponente; de perto, na ponta da pista. O clarão deixa você com Evasão, e o seu próximo golpe de arma passa pela Guarda.' });
  sk('gravity_well', { name: 'Poço de Gravidade', icon: 'vortex', spell: true, cost: { mp: 12 }, cd: 4, mult: 0.5, range: [2, 7], stat: 'int', pull: true, status: [{ id: 'grav', ch: 100, turns: 2 }], desc: 'Magia de 2 a 7 casas: puxa o oponente até colar em você (ele pisa nas suas armadilhas no caminho) e o prende: no turno dele, não anda nem recua. Enraizado não sai do lugar.' });
  sk('arcane_storm', { name: 'Tempestade Arcana', icon: 'storm', spell: true, cost: { mp: 18 }, cd: 4, mult: 0.7, range: [3, 8], stat: 'int', consume: 0.45, desc: 'Magia de 3 a 8 casas. Cada estado ruim no alvo (queimadura, lentidão, sangramento...) vira +45% de dano, e a tempestade os consome.' });
  sk('time_anchor', { name: 'Âncora do Tempo', icon: 'hourglass', kind: 'buff', spell: true, cost: { mp: 14 }, cd: 6, anchor: 0.35, desc: 'Marca a sua vida agora. No começo do seu 2º turno, ela volta a esse ponto (até 35% da vida máxima).' });
  sk('mirror_image', { name: 'Imagem Espelhada', icon: 'mirror', kind: 'buff', spell: true, cost: { mp: 16 }, cd: 6, self: [{ id: 'mirror', turns: 5, stacks: 2 }], desc: 'Duas imagens suas por até 5 turnos. Cada golpe que acertaria você pode acertar uma imagem (2 em 3 com duas, 1 em 2 com uma), que se desfaz.' });
  sk('shoulder_charge', { name: 'Investida de Ombro', icon: 'advance', cost: { mp: 10 }, cd: 4, mult: 0.9, range: [2, 4], dash: 3, status: [{ id: 'stun', ch: 35, turns: 1 }], desc: 'Avança até 3 casas e bate. 35% de atordoar.' });

  // ---------- assinaturas e árvores dos estilos ----------
  sk('rising_fist', { name: 'Soco Ascendente', icon: 'fist', cost: { mp: 6 }, cd: 2, mult: 1.25, range: [1, 1], comboBonus: 1, desc: 'Soco que acerta em dois tempos: rende +1 Combo extra.' });
  sk('bull_charge', { name: 'Investida do Touro', icon: 'advance', cost: { mp: 10 }, cd: 4, mult: 1.0, range: [2, 4], dash: 3, status: [{ id: 'stun', ch: 40, turns: 1 }], desc: 'Avança até 3 casas e golpeia. 40% de atordoar.' });
  sk('quake', { name: 'Terremoto', icon: 'hammer', cost: { res: 3 }, cd: 3, mult: 1.6, range: [1, 2], special: 'quake', desc: 'Gasta todo o Combo (mín. 3). Dano cresce com o Combo; 5+ atordoa. Não pode ser esquivado.' });
  sk('cross_slash', { name: 'Corte Cruzado', icon: 'sword', cost: { mp: 8 }, cd: 2, mult: 0.58, hits: 2, range: [1, 2], desc: 'Dois cortes rápidos; cada acerto soma Fluxo se for esquivado e Combo se acertar.' });
  sk('veil_dance', { name: 'Dança dos Véus', icon: 'evade', kind: 'move', cost: { mp: 10 }, cd: 4, self: [{ id: 'evade', turns: 2 }], move: -1, desc: 'Esquiva por 2 turnos e recua 1 casa.' });
  sk('void_rush', { name: 'Investida do Vazio', icon: 'bolt', cost: { res: 3 }, cd: 3, mult: 1.25, range: [1, 6], dash: 6, special: 'void_rush', desc: 'Gasta todo o Fluxo (mín. 3). Atravessa a pista e acerta de qualquer distância; com 5+ Fluxo, não erra.' });
  sk('counter_bash', { name: 'Resposta', icon: 'shield', kind: 'passive', desc: 'Passiva: ao bloquear um golpe, 35% de devolver um contra-golpe.' });
  sk('retained_fury', { name: 'Fúria Retida', icon: 'shield', cost: { res: 3 }, cd: 3, mult: 1.2, range: [1, 2], special: 'retained_fury', desc: 'Gasta toda a Postura (mín. 3). Devolve em dano o que você bloqueou desde o último uso.' });
  sk('precise_shot', { name: 'Tiro Preciso', icon: 'bow', cost: { mp: 8 }, cd: 2, mult: 1.4, accBonus: 25, desc: 'Mira com calma: dano ×1,4 e +25% de precisão.' });
  sk('patience_shot', { name: 'Tiro da Paciência', icon: 'eye', cost: { res: 3 }, cd: 3, mult: 1.5, range: [3, 8], special: 'patience_shot', desc: 'Gasta toda a Tensão (mín. 3). Dano cresce com a Tensão; com 4+ nunca erra e sempre é crítico acima de 6.' });

  // ---------- habilidades que só inimigos usam: telegrafadas (anunciam um turno antes) ----------
  const heavy = (id, o) => sk(id, Object.assign({ heavy: true, enemyOnly: true, cd: 4 }, o));
  heavy('h_cleave', { name: 'Golpe Devastador', icon: 'axe', mult: 2.1, range: [1, 2], tell: 'ergue a arma acima da cabeça', desc: 'Ergue a arma e desce com tudo.' });
  heavy('h_crush', { name: 'Esmagar', icon: 'hammer', mult: 1.7, range: [1, 2], status: [{ id: 'stun', ch: 75, turns: 1 }], tell: 'recua o martelo para trás', desc: 'Atordoa se acertar.' });
  heavy('h_pierce', { name: 'Estocada Total', icon: 'spear', mult: 2.0, range: [2, 3], pierce: 0.5, tell: 'recua o ombro e mira a lança', desc: 'Ignora metade da armadura.' });
  heavy('h_volley', { name: 'Saraivada', icon: 'bow', mult: 0.7, hits: 3, range: [3, 8], tell: 'puxa três flechas de uma vez', desc: 'Três flechas.' });
  heavy('h_inferno', { name: 'Inferno', icon: 'flame', mult: 1.8, range: [2, 6], stat: 'int', status: [{ id: 'burn', ch: 100, turns: 3, power: 0.12 }], tell: 'reúne chamas nas mãos', desc: 'Queima o alvo.' });
  heavy('h_knives', { name: 'Dança de Facas', icon: 'dagger', mult: 0.6, hits: 4, range: [1, 1], status: [{ id: 'bleed', ch: 60, turns: 3, power: 0.1 }], tell: 'começa a girar as lâminas', desc: 'Quatro cortes.' });
  heavy('h_bull', { name: 'Carga Selvagem', icon: 'advance', mult: 1.7, range: [1, 6], dash: 5, tell: 'raspa o pé na areia', desc: 'Avança e atinge de longe.' });
  heavy('h_judgement', { name: 'Julgamento do Imperador', icon: 'crown', mult: 2.7, range: [1, 3], tell: 'ergue a mão e a multidão silencia', desc: 'O golpe final do Imperador.' });

  // ---------- estilos de combate ----------
  // resource: sobe com os eventos em gain, zera com os em reset (ver combat.js: emit(event)).
  D.styles = {
    colosso: { id: 'colosso', name: 'Punho do Colosso', icon: 'fist', summary: 'Acerte em sequência. Cada golpe certeiro soma Combo; errar zera.', needs: 'Sem arma (punhos)',
      res: { id: 'combo', name: 'Combo', max: 10, gain: ['hit'], reset: ['miss', 'stunned'], icon: 'fist', desc: '+1 por golpe que acerta. Zera quando você erra. Cada ponto dá +4% de dano.' }, signature: 'quake', weapon: ['fist'],
      tree: [
        { id: 'colosso_1', tier: 1, cost: 1, name: 'Pele de Touro', icon: 'armor', passive: { attrs: { def: 3 } }, desc: '+3 Defesa.' },
        { id: 'colosso_2', tier: 2, cost: 1, name: 'Soco Ascendente', icon: 'fist', skill: 'rising_fist' },
        { id: 'colosso_3', tier: 3, cost: 1, name: 'Ritmo de Ferro', icon: 'bolt', passive: { comboCrit: 1, comboDmg: 0.02 }, desc: 'Críticos rendem +1 Combo; cada Combo dá +2% de dano extra.' },
        { id: 'colosso_4', tier: 4, cost: 2, name: 'Investida do Touro', icon: 'advance', skill: 'bull_charge' },
        { id: 'colosso_5', tier: 5, cost: 2, name: 'Terremoto', icon: 'hammer', skill: 'quake' },
        { id: 'colosso_6', tier: 6, cost: 3, name: 'Inabalável', icon: 'star', passive: { forgiveFirstMiss: true }, desc: 'O primeiro erro de cada luta não zera o Combo.' } ] },
    danca: { id: 'danca', name: 'Dança das Lâminas', icon: 'dagger', summary: 'Esquive e acumule Fluxo. Ser atingido zera.', needs: 'Arma leve (adaga, espada, lança)',
      res: { id: 'flow', name: 'Fluxo', max: 8, gain: ['dodged'], reset: ['hurt'], icon: 'evade', desc: '+1 por golpe que você esquiva. Zera quando é atingido. Cada ponto dá +4% de esquiva.' }, signature: 'void_rush', weapon: ['dagger', 'sword', 'spear'],
      tree: [
        { id: 'danca_1', tier: 1, cost: 1, name: 'Passo Leve', icon: 'evade', passive: { attrs: { agi: 3 } }, desc: '+3 Agilidade.' },
        { id: 'danca_2', tier: 2, cost: 1, name: 'Corte Cruzado', icon: 'sword', skill: 'cross_slash' },
        { id: 'danca_3', tier: 3, cost: 1, name: 'Rastro', icon: 'bolt', passive: { flowOnRetreatDodge: 1, flowDodge: 0.02 }, desc: 'Esquivar depois de recuar rende +1 Fluxo; cada Fluxo dá +2% de esquiva extra.' },
        { id: 'danca_4', tier: 4, cost: 2, name: 'Dança dos Véus', icon: 'evade', skill: 'veil_dance' },
        { id: 'danca_5', tier: 5, cost: 2, name: 'Investida do Vazio', icon: 'bolt', skill: 'void_rush' },
        { id: 'danca_6', tier: 6, cost: 3, name: 'Mil Passos', icon: 'star', passive: { flowHalf: true }, desc: 'Ser atingido tira só metade do Fluxo em vez de zerar.' } ] },
    muralha: { id: 'muralha', name: 'Muralha de Ferro', icon: 'shield', summary: 'Bloqueie para acumular Postura. Golpe sem bloqueio zera.', needs: 'Escudo',
      res: { id: 'stance', name: 'Postura', max: 8, gain: ['blocked'], reset: ['unblockedHit'], icon: 'shield', desc: '+1 por golpe bloqueado com Guardar. Zera quando um golpe passa. Cada ponto dá +4% de redução de dano.' }, signature: 'retained_fury', weapon: ['sword', 'axe', 'hammer', 'spear', 'dagger'], offhand: 'shield',
      tree: [
        { id: 'muralha_1', tier: 1, cost: 1, name: 'Postura Firme', icon: 'armor', passive: { attrs: { def: 4 } }, desc: '+4 Defesa.' },
        { id: 'muralha_2', tier: 2, cost: 1, name: 'Pancada de Escudo', icon: 'shield', skill: 'bash' },
        { id: 'muralha_3', tier: 3, cost: 1, name: 'Muralha Viva', icon: 'barrier', passive: { guardBonus: 0.1 }, desc: 'Guardar reduz 10% a mais do dano.' },
        { id: 'muralha_4', tier: 4, cost: 2, name: 'Resposta', icon: 'swap', passive: { counterBlock: 0.35 }, desc: 'Ao bloquear, 35% de chance de um contra-golpe grátis.' },
        { id: 'muralha_5', tier: 5, cost: 2, name: 'Fúria Retida', icon: 'shield', skill: 'retained_fury' },
        { id: 'muralha_6', tier: 6, cost: 3, name: 'Inquebrável', icon: 'star', passive: { stunImmune: true, startBarrier: 0.1 }, desc: 'Imune a atordoamento e começa cada luta com uma barreira de 10%.' } ] },
    predador: { id: 'predador', name: 'Caminho do Predador', icon: 'bow', summary: 'Domine o espaço. Segurar e recuar soma Tensão; avançar zera.', needs: 'Arma de longo alcance (arco ou lança)',
      res: { id: 'tension', name: 'Tensão', max: 8, gain: ['hold', 'retreat'], reset: ['advance'], icon: 'eye', desc: '+1 ao Segurar posição ou Recuar. Zera ao Avançar. Cada ponto dá +3% de dano à distância.' }, signature: 'patience_shot', weapon: ['bow', 'spear', 'staff'],
      tree: [
        { id: 'predador_1', tier: 1, cost: 1, name: 'Olhar de Caça', icon: 'eye', passive: { attrs: { pre: 4 } }, desc: '+4 Precisão.' },
        { id: 'predador_2', tier: 2, cost: 1, name: 'Tiro Preciso', icon: 'bow', skill: 'precise_shot' },
        { id: 'predador_3', tier: 3, cost: 1, name: 'Paciência', icon: 'hourglass', passive: { holdBonus: 1, tensionDmg: 0.03 }, desc: 'Segurar posição rende +1 Tensão extra; cada Tensão dá +3% de dano a mais.' },
        { id: 'predador_4', tier: 4, cost: 2, name: 'Armadilha de Estacas', icon: 'trap', skill: 'set_trap' },
        { id: 'predador_5', tier: 5, cost: 2, name: 'Tiro da Paciência', icon: 'eye', skill: 'patience_shot' },
        { id: 'predador_6', tier: 6, cost: 3, name: 'Presa Marcada', icon: 'pin', passive: { markOnPatience: true }, desc: 'O Tiro da Paciência com 4+ Tensão marca o alvo (+15% de dano por 3 turnos).' } ] },
  };
  D.styleOrder = ['colosso', 'danca', 'muralha', 'predador'];
  // mapa nó → definição, para consulta rápida e validação de saves
  D.styleNodes = {}; for (const sid in D.styles) for (const n of D.styles[sid].tree) { n.style = sid; D.styleNodes[n.id] = n; }

  // tomos de habilidade comprados no Mercado Arcano (preço por tier da liga)
  D.skillBooks = ['power_strike', 'feint', 'bash', 'deep_cut', 'fireball', 'frost_lance', 'mend', 'arcane_shield', 'warcry', 'volley', 'shadow_step', 'set_trap', 'shoulder_charge'];
  D.bookPrice = { power_strike: 120, feint: 140, bash: 200, deep_cut: 220, fireball: 360, frost_lance: 360, mend: 420, arcane_shield: 420, warcry: 260, volley: 300, shadow_step: 380, set_trap: 340, shoulder_charge: 300 };
  // feitiços: vendidos à parte (um por dia no Mercado Arcano), mesmos tomos
  // ---------- feitiços básicos (#117): todo gladiador já sabe; ficam num grupo próprio, fora da barra de 6 técnicas ----------
  // Só mexem no corpo (e na aljava): sem Evasão nem golpe junto. É o que separa o Salto e a Fuga do Lampejo, que é comprado.
  sk('fuga', { name: 'Fuga', icon: 'evade', kind: 'move', spell: true, basic: true, escape: true, cost: { mp: 12 }, cd: 5, desc: 'Teleporta para a sua ponta da pista. Se isso não abrir 5 casas, o clarão joga o oponente para trás.' });
  sk('salto', { name: 'Salto', icon: 'advance', kind: 'move', spell: true, basic: true, leap: true, cost: { mp: 12 }, cd: 5, desc: 'Teleporta até colar no oponente.' });
  sk('recarregar', { name: 'Recarregar', icon: 'bow', kind: 'move', spell: true, basic: true, reload: true, cost: { mp: 10 }, cd: 4, desc: 'Enche as flechas e os virotes das duas armas.' });
  D.basics = ['fuga', 'salto', 'recarregar'];
  D.spellBooks = ['blink', 'gravity_well', 'arcane_storm', 'time_anchor', 'mirror_image'];
  Object.assign(D.bookPrice, { blink: 320, gravity_well: 380, arcane_storm: 460, time_anchor: 440, mirror_image: 420 });
})(typeof window !== 'undefined' ? window : globalThis);
