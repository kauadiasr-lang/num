/* O Rei da Cova — Zumberlênio, rei dos mortos da Necrópole de Vel-Mor. Puro (roda no Node).
 * Pedido do jogador: nível 30 fixo, a árvore do Morto-Vivo inteira e mais 3 técnicas; se o herói passa do nível dele, tira do chão
 * súditos com os mesmos atributos; a cura é a melhor arma contra ele (Luz da Vida); vampiro não bebe poção nesta luta; a arma
 * dele é uma cópia de osso da arma atual do herói. Aqui ficam só as regras da luta e o montador do oponente. Quem chama o Rei
 * (as duas portas), a meia árvore, a Mordida Real e o prêmio ficam no mesmo arquivo, mais abaixo, quando chegarem (#120); a arma
 * de osso que ele deixa cair, com o Encantamento Fixo, também (#121).
 * O motor genérico (src/game/combat.js) sabe de três coisas novas, que qualquer oponente pode usar:
 *   f.minion     — um corpo na frente do dono: apanha no lugar dele de perto e morde no fim do turno dele (f.minionCfg: n, hp, bite)
 *   reflect      — um estado que devolve a quem bateu todo dano que ele tenta causar (Luz da Vida)
 *   untilFoeEnd  — o estado sai no fim do próximo turno do outro lado (a Luz vale para UM turno do Rei, não para a luta)
 *   onFoeHeal    — gancho de regra: o oponente acabou de se curar (o Rei acende a Luz nele) */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES;
  // HP_MUL/DMG_MUL abaixo de 1: o Rei já carrega a árvore inteira do Morto-Vivo (13 nós, as 3 coroas) e 11 técnicas — a Praga e o
  // Estouro sozinhos eram mais da metade do dano dele. Medido com a bot (herói duelista, 3 estilos × 14 sementes, nível 20–30, onde
  // as duas portas o trazem): com 1,6/1,2 o herói vencia 0% sem cura e 13% com poções + Bênção Curativa; com 0,9/0,75, sem cura
  // ~0%, só poções 19–31%, poções + Bênção 55–67%, já morto (meia árvore) 12–40%. A cura é a arma, como o pedido manda.
  // MINION_HP: o súdito tem os atributos do Rei sem o peso de campeão — vida base dele × 0,6 (com 1,0 a 4ª camada de vida, no nível
  // 54, derrubava o herói só com poções para 12%). BITE: a mordida no fim do turno do Rei, ×0,5 da arma dele.
  const K = Game.KING = { LEVEL: 30, MINION_FROM: 30, MINION_EVERY: 8, MINION_MAX: 3, MINION_HP: 0.6, BITE: 0.5, HP_MUL: 0.9, DMG_MUL: 0.75 };

  // ---------- estados ----------
  D.statuses.luz = { name: 'Luz da Vida', icon: 'sun', kind: 'good', stack: 1, reflect: true, untilFoeEnd: true,
    desc: 'Quem acabou de se curar brilha: até o fim do próximo turno do oponente, todo dano que ele (ou o súdito dele) tentar causar volta para quem bateu.' };
  D.statuses.headless = { name: 'Sem Cabeça', icon: 'skull', kind: 'good', stack: 1,
    desc: 'A cabeça caiu e continua mandando do chão: não pode ser Atordoado, Assustado, Cegado nem Silenciado.' };

  // ---------- as 3 técnicas do Rei (além das 8 do Morto-Vivo) ----------
  // Cada uma tem um verbo que o Morto-Vivo não tinha: limpar a si mesmo (o pente), calar a cura do herói (o bafo, a resposta dele à
  // Luz da Vida) e bater de longe na ida e na volta (a coroa). A coroa voando deixa a cabeça descoberta: o preço é ficar Exposto.
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('k_comb', { name: 'Pente de Costela', icon: 'sparkle', kind: 'buff', cost: { mp: 8 }, cd: 4, cleanse: true, self: [{ id: 'fury', turns: 2 }],
    desc: 'Penteia a crista com uma costela: tira de si todos os estados ruins e entra em Fúria por 2 turnos.' });
  // Silêncio por 2: o estado conta um a menos no começo do turno de quem o carrega, antes de agir — com 1, sumia antes de calar nada
  sk('k_breath', { name: 'Bafo Real', icon: 'cloud', cost: { mp: 10 }, cd: 4, range: [1, 3], mult: 0.6, silences: true,
    status: [{ id: 'plague', ch: 100, turns: 4, add: 2 }, { id: 'silence', ch: 100, turns: 2 }],
    desc: 'Um bafo verde de 1 a 3 casas: +2 camadas de Praga e Silêncio no próximo turno (sem técnicas, nem feitiço de cura).' });
  sk('k_crown', { name: 'Coroa Bumerangue', icon: 'crown', cost: { mp: 10 }, cd: 4, range: [2, 6], mult: 0.55, hits: 2, crownFx: true,
    selfAfter: [{ id: 'exposed', turns: 1 }],
    desc: 'Arremessa a coroa de ossos, de 2 a 6 casas: acerta na ida e na volta. Sem a coroa na cabeça, fica Exposto até o próximo turno.' });

  // ---------- a regra da luta ----------
  const healSrc = src => !!((D.consumables[src] && D.consumables[src].use && D.consumables[src].use.heal) || (D.skills[src] && D.skills[src].kind === 'heal'));
  const NO_HEAD = ['stun', 'fear', 'blind', 'silence'];
  RULES.rei_cova = { name: 'Rei da Cova',
    desc: () => 'Súditos saem do chão quando você passa do nível dele e ficam na frente: o golpe de perto bate neles. Se você beber poção de vida ou usar técnica de cura, a Luz da Vida devolve a ele e aos súditos o dano do próximo turno deles. Vampiro não bebe poção na frente do Rei.',
    onStart(c) { if ((c.f.minionCfg && c.f.minionCfg.n) > 0) c.B.raiseMinion(c.f, c.f.minionCfg.hp); },
    // um de cada vez, e o próximo só sai na rodada seguinte à queda: quem derruba um súdito ganha um turno com o Rei descoberto
    // (saindo na hora, o golpe de perto nunca chegava nele enquanto houvesse súdito na conta). Os que caem ficam mortos
    onTurn(c) {
      const f = c.f, M = f.minionCfg || {}, budget = (M.n || 0) + (f.flags.minionBonus || 0);
      if (f.minion || (f.flags.minions || 0) >= budget || f.flags.minionFell == null || c.B.round <= f.flags.minionFell) return;
      c.B.raiseMinion(f, M.hp);
    },
    // a Luz também queima a podridão: quem se cura de verdade (poção ou técnica) perde a Praga e a Horda. Sem isso a cura só
    // adiava a morte — a Praga (2% por camada a cada turno) e o Estouro (7% por camada) eram quase todo o dano do Rei (bot: 360 de
    // 650 no nível 30) e o herói com 3 poções vencia 2%; a Luz refletia um golpe e a Praga continuava comendo por baixo
    onFoeHeal(c) {
      if (!healSrc(c.src)) return;
      for (const id of ['plague', 'horde']) if (c.t.status[id]) c.B.removeStatus(c.t, id);
      if (c.t.status.luz) return;
      c.B.addStatus(c.t, 'luz', 2, { src: c.t }); c.B.text(c.t.side, 'Luz da Vida!', 'sun');
    },
    // a Praga dele pega até no Morto-Vivo (imune a Praga): foi ele quem a criou. Sem isso o herói que já é morto (a segunda porta)
    // vencia 98–100% do nível 30 em diante — o Rei inteiro gira em volta da Praga
    pierce: ['plague', 'horde'],
    // o vampiro só se cura por feitiço aqui (a Sede, que vem do golpe, não conta como cura e não acende a Luz)
    foeNoPotion: c => (c.t.lineage === 'sangue' ? 'O Rei não deixa vampiro beber: aqui só feitiço cura' : null),
    onStatusIn(c) {
      if (!c.f.status.headless || !NO_HEAD.includes(c.id)) return false;
      c.B.text(c.f.side, 'Sem cabeça!', 'skull'); return true;
    } };

  /** Quantos súditos o Rei tira do chão contra um herói deste nível (1 a cada 8 níveis acima do dele, até 3). */
  Game.kingMinions = heroLevel => Math.max(0, Math.min(K.MINION_MAX, Math.floor((heroLevel - K.MINION_FROM) / K.MINION_EVERY)));

  /** A arma do Rei: cópia de osso da arma ATUAL do herói (mesma peça, encantamento e runa). Mão nua vira soqueira de osso. */
  Game.kingWeapon = function (hero) {
    const id = hero.equipment && hero.equipment.weapon, it = id && Game.item(id);
    if (!it || it.slot !== 'weapon') return { weapon: `w_fist_${Game.tierOf(K.LEVEL)}`, enchant: null, rune: null, from: null };
    const r = Game.runeOf ? Game.runeOf(hero, id) : null;
    return { weapon: id, enchant: Game.enchantOf ? Game.enchantOf(hero, id) : null, rune: r ? { id: r.id, g: Game.runeGrade(r) } : null, from: id };
  };

  /** Zumberlênio como oponente (o def que a cena de luta recebe). o: { door: 'zumbis' | 'rito', rematch }. */
  Game.kingFoe = function (state, o = {}) {
    const hero = state.hero, Z = D.subs.zumbi, kit = Game.FIGHT_KIT, W = Game.kingWeapon(hero), cls = Game.item(W.weapon).cls || 'fist';
    const tier = Game.tierOf(K.LEVEL), n = Game.kingMinions(hero.level);
    const tech = Z.nodes.map(x => x.skill).filter(Boolean);
    const def = { id: 'rei_cova', quick: true, champion: true, king: true, name: 'Zumberlênio', title: 'O Rei da Cova', level: K.LEVEL, league: tier,
      origin: 'humano', creature: 'morto', sub: 'zumbi', linNodes: Z.nodes.map(x => x.id), treeKind: 'zumbi', treePts: Z.nodes.reduce((a, x) => a + (x.cost || 1), 0), treeRow: 'Coroa',
      rules: ['rei_cova'], minions: { n, hp: K.MINION_HP, bite: K.BITE },
      weapon: W.weapon, enchant: W.enchant, runes: W.rune ? [W.rune] : [], boneWeapon: W.from || 'fist', body: `b_medium_${tier}`, offhand: null, head: null,
      // o perfil da arma copiada (o Rei luta com a arma do herói como um morador lutaria), com mais corpo: é o dono da Necrópole
      profile: Object.assign({}, kit.PROFILE[cls], { def: (kit.PROFILE[cls].def || 2) + 1 }), ai: kit.AI_OF[cls] === 'mago' ? 'mago' : kit.AI_OF[cls] === 'cacador' ? 'cacador' : 'bruto',
      skills: tech.concat(['k_comb', 'k_breath', 'k_crown']), hpMul: K.HP_MUL, dmgMul: K.DMG_MUL,
      quickGold: 2.4, quickXp: 2.0, noPenalty: true, reward: null, place: 'crypt', region: null,
      look: { sex: 'm', skin: '#b4c6a2', hair: '#f2d23a', tint: '#4a2a5a', plume: '#e8c04a', beard: 1, hairStyle: 1, eyes: 'ghoul', snout: true, scale: 1.08, crown: 'osso' },
      phases: [{ at: 0.5, banner: 'PERDEU A CABEÇA', sub: 'A cabeça rola no chão e continua mandando: imune a Atordoar, Medo, Cegueira e Silêncio, Fúria, e mais um súdito sai da terra',
        apply: { self: [{ id: 'headless', turns: 99 }, { id: 'fury', turns: 3 }], dropSkills: ['k_breath', 'k_crown'], minion: true } }],
      intro: 'O chão da cripta treme. Uma mão de osso sai da terra segurando uma arma igual à sua — e um rei verde, de crista amarela, ri.',
      line: 'HAHAHA! GOSTOU? É SUA.', defeat: 'Minha... crista...', door: o.door || null, rematch: !!o.rematch };
    return def;
  };
})(typeof window !== 'undefined' ? window : globalThis);
