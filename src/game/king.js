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
  // DMG_MUL era 0,75 com a IA antiga; com a cabeça de Boss ele guarda em um quinto dos turnos e batia menos (o robô médio passou de 50% para
  // 83% de vitórias no nível 34). Com 1,00 voltou ao que era: 58% no nível 34, 69% no 50.
  const K = Game.KING = { LEVEL: 30, MINION_FROM: 30, MINION_EVERY: 8, MINION_MAX: 3, MINION_HP: 0.6, BITE: 0.5, HP_MUL: 0.9, DMG_MUL: 1 };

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

  /** A arma do Rei: cópia de osso da arma ATUAL do herói (mesma peça, encantamento e runa). Mão nua vira soqueira de osso.
   *  Quem traz uma arma de osso dele (a revanche) ganha de volta uma cópia simples: o Rei não fixa encantamento contra si mesmo,
   *  e a peça de origem é a do molde (a queda seria a mesma arma que o herói já tem). runeFull guarda a runa inteira (a élfica cresce). */
  Game.kingWeapon = function (hero) {
    const id = hero.equipment && hero.equipment.weapon, it = id && Game.item(id);
    if (!it || it.slot !== 'weapon') return { weapon: `w_fist_${Game.tierOf(K.LEVEL)}`, enchant: null, rune: null, runeFull: null, from: null };
    const r = Game.runeOf ? Game.runeOf(hero, id) : null;
    return { weapon: it.bone ? it.boneOf : it.gift ? it.giftOf : id, enchant: Game.enchantOf ? Game.enchantOf(hero, id) : null, rune: r ? { id: r.id, g: Game.runeGrade(r) } : null,
      runeFull: r ? { id: r.id, g: r.g | 0, w: r.w | 0 } : null, from: id };
  };

  /** Zumberlênio como oponente (o def que a cena de luta recebe). o: { door: 'zumbis' | 'rito', rematch }. */
  Game.kingFoe = function (state, o = {}) {
    const hero = state.hero, Z = D.subs.zumbi, kit = Game.FIGHT_KIT, W = Game.kingWeapon(hero), cls = Game.item(W.weapon).cls || 'fist';
    const tier = Game.tierOf(K.LEVEL), n = Game.kingMinions(hero.level);
    const tech = Z.nodes.map(x => x.skill).filter(Boolean);
    // o Rei luta com a arma do herói: classe sem estilo próprio não pode derrubar o jogo (chicote, besta e tocha derrubavam)
    const base = kit.PROFILE[cls] || kit.PROFILE.sword, style = kit.AI_OF[cls];
    const def = { id: 'rei_cova', role: 'king', quick: true, champion: true, king: true, name: 'Zumberlênio', title: 'O Rei da Cova', level: K.LEVEL, league: tier,
      origin: 'humano', creature: 'morto', sub: 'zumbi', linNodes: Z.nodes.map(x => x.id), treeKind: 'zumbi', treePts: Z.nodes.reduce((a, x) => a + (x.cost || 1), 0), treeRow: 'Coroa',
      rules: ['rei_cova'], minions: { n, hp: K.MINION_HP, bite: K.BITE },
      weapon: W.weapon, enchant: W.enchant, runes: W.rune ? [W.rune] : [], boneWeapon: W.from || 'fist', boneRune: W.runeFull, body: `b_medium_${tier}`, offhand: null, head: null,
      // o perfil da arma copiada (o Rei luta com a arma do herói como um morador lutaria), com mais corpo: é o dono da Necrópole
      profile: Object.assign({}, base, { def: (base.def || 2) + 1 }), ai: style === 'mago' ? 'mago' : style === 'cacador' ? 'cacador' : 'bruto',
      skills: tech.concat(['k_comb', 'k_breath', 'k_crown']), hpMul: K.HP_MUL, dmgMul: K.DMG_MUL,
      quickGold: 2.4, quickXp: 2.0, noPenalty: true, reward: null, place: 'crypt', region: null,
      look: { sex: 'm', skin: '#b4c6a2', hair: '#f2d23a', tint: '#4a2a5a', plume: '#e8c04a', beard: 1, hairStyle: 1, eyes: 'ghoul', snout: true, scale: 1.08, crown: 'osso' },
      phases: [{ at: 0.5, banner: 'PERDEU A CABEÇA', sub: 'A cabeça rola no chão e continua mandando: imune a Atordoar, Medo, Cegueira e Silêncio, Fúria, e mais um súdito sai da terra',
        apply: { self: [{ id: 'headless', turns: 99 }, { id: 'fury', turns: 3 }], dropSkills: ['k_breath', 'k_crown'], minion: true } }],
      intro: 'O chão da cripta treme: um rei verde, de crista amarela, sai da terra de mãos vazias. Por pouco tempo.',
      line: 'HAHAHA! GOSTOU? É SUA.', headLine: 'MINHA CRISTA!', defeat: 'Minha... crista...', door: o.door || null, rematch: !!o.rematch };
    return def;
  };

  // ---------- as duas portas, a meia árvore, a Mordida Real, o prêmio e a revanche ----------
  // hero.king guarda só números: kn/kc = a noite (Game.nightKey) e quantos mortos o herói VIVO derrubou nela; call = a noite em que
  // o Rei foi chamado (porta 1); last = a jornada (6h–6h) em que houve luta (uma por jornada); wk = a semana dessa luta (a
  // revanche, depois da bênção, é semanal); beaten = venceu (a bênção: árvore inteira); bite = Mordida Real até o fim deste dia.
  // Porta 1: vivo derruba 3 mortos (somados, de dia ou de noite) → o Rei sai batendo, luta obrigatória (pedido do jogador: "se você matar 3 zumbis não
  // deveria ser possível negar a luta com ele"; antes havia Lutar / Ajoelhar / Fugir). Perder não transforma. Porta 2: quem já é
  // Morto-Vivo (pelo rito da Rainha) e não venceu o Rei tem a árvore pela metade, e a tampa da cripta abre para ele toda noite.
  // Regra única: a árvore só abre inteira com a bênção. A meia árvore fecha da coluna 3 em diante (Estouro, Sem Dor, Devorar e as
  // 3 coroas); os nós já aprendidos ficam — o Morto-Vivo de antes desta versão não perde nada, só não compra o que falta.
  Object.assign(K, { CALL_KILLS: 3, BITE_DAYS: 3, BONUS: 2, HALF_FROM: 3 });
  D.subs.zumbi.points.halfFrom = K.HALF_FROM;
  // Porta 1, segunda versão (pedido do jogador: "eu lutei contra três zumbis e mesmo assim não fui forçado a lutar contra o
  // ZUMBERLÊNIO"). A primeira contava só de noite e só na MESMA noite — e de dia dois mortos andam (três dormem nas covas): dois de
  // dia + um de noite, ou três espalhados em duas noites, não chamavam ninguém. Agora os mortos que o vivo derruba na Necrópole se
  // SOMAM, de dia ou de noite, até o Rei sair (pend); no 3º ele sai na hora, mesmo com sol. Continua uma luta com o Rei por jornada
  // (das 6h às 6h): se ele já saiu nesta, o chamado espera, e ele vem assim que o herói pisar na Necrópole na próxima.
  // kst arruma o save da primeira versão: call (a noite do chamado) sem luta nessa noite vira pend; kn (a noite da conta) sai.
  const kst = hero => {
    const ks = (hero.king = hero.king || {});
    if (ks.call != null) { if (ks.last !== ks.call) ks.pend = 1; delete ks.call; }
    if ('kn' in ks) delete ks.kn;
    return ks;
  };
  const night = state => Game.nightKey(state);
  /** A jornada das 6h às 6h: o mesmo número da noite dela (Game.nightKey), então o "last" dos saves antigos continua valendo. */
  const cycle = state => { const w = state.world; return w.time < 6 ? w.day - 1 : w.day; };
  Game.kingCycle = cycle;
  /** Quem pode carregar a Carne Morta (a linhagem certa e nenhuma outra vertente): só esse recebe a cova de presente do Rei. */
  Game.kingCanTurn = hero => !hero.sub && !!hero.lineage && D.subs.zumbi.from.includes(hero.lineage);
  /** Meia árvore: Morto-Vivo sem a bênção do Rei. */
  Game.kingHalf = hero => hero.sub === 'zumbi' && !(hero.king && hero.king.beaten);
  Game.subHalfWhy = (hero, n) => (n.sub === 'zumbi' && Game.kingHalf(hero) ? 'Meia árvore: o Rei da Cova não deu a bênção. Vença Zumberlênio na cripta da Necrópole, à noite' : null);

  /** Porta 1: um morto da Necrópole caiu. Conta para o vivo (de dia ou de noite) até a bênção. → { kills, need, called, waiting } ou null.
   *  called: o Rei sai agora; waiting: os três estão contados, mas ele já lutou nesta jornada (vem na próxima). */
  Game.kingKill = function (state) {
    const h = state.hero, ks = kst(h); if (h.sub === 'zumbi' || ks.beaten) return null;
    if (!ks.pend) { ks.kc = Math.min(9, (ks.kc || 0) + 1); if (ks.kc >= K.CALL_KILLS) ks.pend = 1; }
    const called = !!ks.pend && Game.kingCalled(state);
    return { kills: Math.min(ks.kc || 0, K.CALL_KILLS), need: K.CALL_KILLS, called, waiting: !!ks.pend && !called };
  };
  /** O Rei foi chamado e pode sair agora (a luta é obrigatória: ele sai batendo; ver src/ui/regions.js, kingComes). */
  Game.kingCalled = state => { const h = state.hero, ks = kst(h); return !!ks.pend && !ks.beaten && h.sub !== 'zumbi' && ks.last !== cycle(state); };
  /** A tampa da cripta abre? → { ok, door: 'kills' | 'rite' | 'rematch', why }. Uma luta por jornada; a revanche, uma por semana.
   *  O chamado dos três mortos vale de dia também: o Rei acordado à força não espera o sol se pôr. */
  Game.kingWhy = function (state) {
    const h = state.hero, ks = kst(h), nk = night(state), kc = Math.min(ks.kc || 0, K.CALL_KILLS);
    if (ks.pend && !ks.beaten && h.sub !== 'zumbi') return ks.last === cycle(state)
      ? { ok: false, why: 'O Rei já saiu da terra hoje. Os três estão contados: ele volta para cobrar a partir das 6h, assim que você pisar aqui.' }
      : { ok: true, door: 'kills' };
    if (nk === null) return { ok: false, why: `A tampa está fechada: o Rei dorme de dia. Derrube ${K.CALL_KILLS} dos mortos daqui (${kc}/${K.CALL_KILLS}) e ele sai na hora, com sol ou com lua.` };
    if (ks.last === nk) return { ok: false, why: 'O Rei já voltou para a terra esta noite. A tampa só abre de novo na próxima.' };
    if (ks.beaten) return ks.wk === Game.weekOf(state.world.day) ? { ok: false, why: 'Revanche uma vez por semana: o Rei ainda conta os ossos da última.' } : { ok: true, door: 'rematch' };
    if (h.sub === 'zumbi') return { ok: true, door: 'rite' };
    if (Game.kingCalled(state)) return { ok: true, door: 'kills' };
    return { ok: false, why: `Ninguém responde. Dizem que o Rei só sai quando um vivo derruba ${K.CALL_KILLS} dos seus — de dia ou de noite, eles se somam (${kc}/${K.CALL_KILLS}).` };
  };
  /** O oponente pronto para a porta que está aberta (null se fechada). */
  Game.kingFight = function (state) { const w = Game.kingWhy(state); return w.ok ? Game.kingFoe(state, { door: w.door, rematch: w.door === 'rematch' }) : null; };
  /** A cova de presente: o vivo que venceu o Rei pode pedi-la a qualquer noite, sem lutar de novo, e ela já vem com a árvore
   *  inteira (a bênção é dele, para sempre). Pedido do jogador: "se você derrotar ele, não quiser pegar a linhagem e depois
   *  quiser, você não vai lutar com ele de novo". Logo depois da vitória ele oferece (U.afterFight); recusar não fecha a porta.
   *  → { ok, why } */
  Game.kingGiftWhy = function (state) {
    const h = state.hero, ks = kst(h), from = D.subs.zumbi.from.map(l => D.lineages[l].name).join(' ou ');
    if (!ks.beaten) return { ok: false, why: 'Só quem venceu o Rei recebe a cova dele sem lutar.' };
    if (h.sub === 'zumbi') return { ok: false, why: 'Você já é Morto-Vivo.' };
    if (h.sub) return { ok: false, why: `Você já carrega outra vertente (${D.subs[h.sub].name}): largue-a antes de pedir a cova.` };
    if (!Game.kingCanTurn(h)) return { ok: false, why: `A Carne Morta só pega em ${from}. Com uma delas, a cova é sua quando quiser.` };
    if (night(state) === null) return { ok: false, why: 'O Rei dorme de dia: a cova é sua, mas peça depois que o sol se puser (20h).' };
    return { ok: true };
  };
  /** Receber a cova (o vencedor vivo): Morto-Vivo de graça, sem rito e sem custo, com a árvore inteira. Não gasta a luta da noite. */
  Game.kingGift = function (state) {
    if (!Game.kingGiftWhy(state).ok || !Game.grantSub(state, 'zumbi', { free: true })) return null;
    return { sub: 'zumbi', full: true };
  };
  /** Depois da luta (Game.applyFightResult). → o que a tela de resultado conta. */
  Game.kingAfter = function (state, def, result) {
    const h = state.hero, ks = kst(h), nk = night(state), out = { door: def.door || null, won: result === 'win' };
    ks.last = cycle(state); ks.wk = Game.weekOf(state.world.day); delete ks.pend; delete ks.kc;      // a conta recomeça depois de cada luta com ele
    if (result === 'win') {
      if (!ks.beaten) {
        ks.beaten = 1; out.first = true; out.bonus = K.BONUS; h.subBonus = Math.min(9, (h.subBonus || 0) + K.BONUS);
        // vivo: fica vivo, com o pente dele no bolso (a árvore inteira espera, se um dia a Rainha o beijar)
        if (h.sub !== 'zumbi' && !owns(h, 'xc_pente')) { const at = give(state, 'xc_pente'); if (at) { out.item = 'xc_pente'; out.itemAt = at; } }
      }
      // toda vitória: a cópia de osso da arma que ele usou cai no chão (a revanche semanal traz outra, se o herói vier com outra arma)
      const b = Game.boneDrop(state, def); if (b) out.bone = b;
      return out;
    }
    // Pedido do jogador: "se você matar três zumbis e lutar contra o Zumberlênio, você não deve virar zumbi". O vivo que perde (ou
    // desiste) na porta 1 continua vivo e leva a Mordida Real (a cura cai pela metade por 3 dias), além do preço de toda derrota; o
    // Rei volta a sair na noite em que ele derrubar mais 3 dos mortos. O morto que perde (porta 2) continua pela metade; a revanche
    // perdida não custa nada.
    if ((result === 'lose' || result === 'yield') && h.sub !== 'zumbi' && !ks.beaten) { ks.bite = state.world.day + K.BITE_DAYS; out.bite = K.BITE_DAYS; }
    return out;
  };
  // dar um prêmio sem perder: bolsa (até 60), senão o cofre do banco (src/game/bank.js); sem espaço nenhum, null (quem chama paga em ouro)
  const owns = (h, id) => h.bag.includes(id) || Object.values(h.equipment).includes(id) || !!(Game.inVault && Game.inVault(h, id));
  function give(state, id) {
    const h = state.hero; let at = null;
    if (h.bag.length < 60) { h.bag.push(id); at = 'bag'; }
    else if (Game.bankOf && Game.BANK && Game.bankOf(h).vault.length < Game.BANK.VAULT) { Game.bankOf(h).vault.push(id); at = 'vault'; }
    if (at && state.codex && !state.codex.items.includes(id)) state.codex.items.push(id);
    return at;
  }
  /** A Mordida Real acaba quando o dia passa do último dela (Game.refreshWorld). */
  Game.kingRefresh = function (state) { const ks = state.hero.king; if (ks && ks.bite && state.world.day > ks.bite) delete ks.bite; };
  Game.kingBitten = hero => !!(hero.king && hero.king.bite);
  Game.heroXrules = hero => (Game.kingBitten(hero) ? ['mordida_real'] : []);
  RULES.mordida_real = { name: 'Mordida Real', desc: () => `O Rei da Cova mordeu: toda cura que você recebe cai pela metade (por ${K.BITE_DAYS} dias).`, mods: { healMul: -0.5 },
    onStart(c) { c.B.text(c.f.side, 'Mordida Real', 'fang'); } };
  /** Save: só números pequenos; o que não for número some (ids inventados não entram). */
  Game.sanitizeKing = function (out, h) {
    const k = h && h.king; if (!k || typeof k !== 'object') return;
    const n = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? AoB.clamp(Math.round(v), lo, hi) : null), o = {};
    for (const key of ['kn', 'call', 'last', 'wk', 'bite']) { const v = n(k[key], -1, 1e6); if (v !== null && v >= 0) o[key] = v; }   // kn/call: save da 1ª versão (kst arruma)
    const kc = n(k.kc, 0, 9); if (kc) o.kc = kc; if (k.beaten === 1 || k.beaten === true) o.beaten = 1; if (k.pend === 1 || k.pend === true) o.pend = 1;
    if (Object.keys(o).length) out.king = o;
  };

  // ---------- o prêmio do vivo: o Pente de Costela ----------
  // Um verbo que nenhuma peça tinha: limpar a si mesmo uma vez por luta, sozinho, no pior momento (a costela penteia a crista do
  // Rei e tira dele tudo o que gruda). Uma vez por luta para não virar imunidade.
  D.items.xc_pente = { id: 'xc_pente', slot: 'charm', tier: 3, name: 'Pente de Costela do Rei', icon: 'charm', rule: 'pente_rei', price: 2800, sell: 1120, rarity: 'epic', excl: true, prize: 'rei_cova',
    blurb: 'O prêmio de quem venceu Zumberlênio vivo.' };
  RULES.pente_rei = { name: 'Pente de Costela', desc: () => 'Uma vez por luta, no começo do seu turno com 2 ou mais estados ruins: tira todos e você entra em Fúria até o fim do próximo turno.',
    onTurn(c) {
      const f = c.f, bad = Object.keys(f.status).filter(id => D.statuses[id] && D.statuses[id].kind === 'bad' && !D.statuses[id].sticky);
      if (f.flags.pente || bad.length < 2) return; f.flags.pente = 1;
      for (const id of bad) c.B.removeStatus(f, id);
      c.B.addStatus(f, 'fury', 3, { src: f }); c.B.text(f.side, 'Pente de Costela!', 'sparkle');
    } };

  // ---------- a arma de osso: a queda com Encantamento Fixo (#121) ----------
  // Pedido: "ao ser derrotado ele vai dropar a arma principal que é igual à do jogador, seja em encantamentos, runas, etc, porém com
  // um bônus de fixar encantamento (essa arma não pode ser encantada ou ter encantamentos modificados)… o efeito nunca vai embora,
  // apenas acumula, com um limite de até 50% da vida por turno". Escolha do jogador: "encantamento recomendado" — a marca só cresce
  // quando o encantamento DISPARA (o sangramento que pega, a brasa que estoura…), não a cada golpe: quem escolhe bem o encantamento
  // e luta do jeito dele colhe mais.
  // Id 'ob_' + a peça de origem. Ela não mora em D.items (lojas, saques e listas que percorrem a tabela não a veem): D.item monta a
  // peça na hora, do molde. O encantamento e a runa ficam onde todo encantamento fica (hero.enchants / hero.runes, pela id dela),
  // copiados na queda; o arcanista e as forjas recusam mexer (Game.canEnchant, Game.canRune). O save não precisa de campo novo.
  Object.assign(K, { BONE: 'ob_', FIX_CAP: 0.5 });
  // força de cada marca (fração da vida máxima, por turno) e o que a faz crescer. Como a marca nunca sai, ela cresce com a luta: no
  // Difícil, que passa de 30 rodadas, 2% por marca (o primeiro rascunho) levava o herói de ~55–70% para 90–100% em todo encantamento,
  // e a luta acabava em um terço do tempo (bot, rei/bonesim.js). Com ~0,4–1,2% por marca, o osso vale +10–25 pontos no Difícil e
  // quase nada no Normal: um prêmio forte, não um botão de vencer. O que dispara pouco (fogo e gelo: um estouro a cada 3 acertos)
  // pesa mais por marca; o que poderia disparar em todo golpe (profano, a Praga) é sorteado. Sem encantamento, a Praga do Rei — a
  // mais fraca de propósito ("encantamento recomendado": quem encanta antes de ir à cripta leva uma arma melhor).
  D.fixMarks = {
    sangue: { power: 0.008, when: 'cada sangramento que pega ou reabre' },
    veneno: { power: 0.006, when: 'cada veneno que pega', extra: 'a cura do alvo cai pela metade enquanto ela durar' },
    fogo: { power: 0.012, when: 'cada estouro das brasas (3 acertos)' },
    gelo: { power: 0.006, when: 'cada congelamento (3 acertos)', extra: 'o alvo fica Lento enquanto ela durar' },
    raio: { power: 0.008, when: 'cada crítico ou golpe na guarda' },
    sagrado: { power: 0.006, when: '35% dos acertos', extra: 'em dobro em quem teme o sagrado (vampiros, mortos)' },
    profano: { power: 0.005, when: '30% dos acertos', extra: 'metade do que ela tira volta para você' },
    praga: { power: 0.004, when: '25% dos acertos', ch: 0.25, extra: 'a Praga do Rei: a dos mortos, sem o teto de 3 camadas' } };
  // a marca: o motor (src/game/combat.js) já sabe tirar vida dela com teto de 50% por turno, sugar (profano) e esfriar (gelo); aqui
  // ficam o estado, quem a deixa e a peça. base: o estado de verdade por trás de cada marca (quem não sangra não guarda marca de sangue)
  D.statuses.fixmark = { name: 'Marca do Osso', icon: 'skull', kind: 'bad', stack: 50, sticky: true, basePower: 0.02,
    base: { sangue: 'bleed', veneno: 'poison', fogo: 'burn', gelo: 'frost', praga: 'plague' },
    desc: 'Encantamento Fixo (arma de osso do Rei da Cova): cada marca tira um pouco de vida por turno e nunca sai nesta luta — nem com limpeza. Teto: 50% da vida num turno.' };
  /** Uma marca a mais, se quem bate segura uma arma de osso (ch: sorteio, só gasto com a arma de osso — as outras lutas não mudam). */
  Game.fixMark = function (c, tag, ch) {
    const W = c.f.d && c.f.d.W, M = D.fixMarks[tag];
    if (!W || !W.bone || !M || !c.t || c.t.hp <= 0 || c.B.over) return false;
    if (ch != null && !c.B.rng.chance(ch)) return false;
    const ok = c.B.addStatus(c.t, 'fixmark', 99, { src: c.f, tag, power: M.power });
    if (ok) c.B.emit({ t: 'ench', side: c.f.side, dst: c.t.side, id: 'fixo', tag, n: c.t.status.fixmark ? c.t.status.fixmark.stacks : 1 });
    return ok;
  };
  // sem encantamento, a arma de osso semeia a Praga do Rei (Game.derive põe esta regra no lugar do en_*)
  RULES.osso_praga = { name: 'Praga do Rei', desc: () => `Encantamento Fixo: em ${D.fixMarks.praga.when}, uma Marca do Osso de Praga (${Math.round(D.fixMarks.praga.power * 100)}% da vida por turno cada, nunca sai, teto de 50% por turno).`,
    onHit(c) { if (c.dmg > 0) Game.fixMark(c, 'praga', D.fixMarks.praga.ch); } };

  const BONE_BLURB = 'Zumberlênio a tirou do chão igual à sua e a deixou cair ao perder. Encantamento Fixo: o que o encantamento dela deixa no alvo vira Marca do Osso e não sai mais na luta, só acumula (teto de 50% da vida por turno). Não aceita encantamento nem runa nova.';
  const boneCache = {};
  /** A peça de osso de uma id 'ob_…' (montada uma vez e guardada), ou null. */
  Game.boneItem = function (id) {
    if (typeof id !== 'string' || !id.startsWith(K.BONE)) return null;
    if (boneCache[id]) return boneCache[id];
    const base = baseItem(id.slice(K.BONE.length));
    if (!base || base.slot !== 'weapon' || base.bone) return null;
    const cls = D.weaponClasses[base.cls];
    return (boneCache[id] = Object.assign({}, base, { id, name: `${cls ? cls.name : 'Arma'} de Osso do Rei`, bone: true, boneOf: base.id, rarity: 'legend', excl: true, prize: 'rei_cova',
      price: base.price * 2, sell: Math.round(base.sell * 1.5), blurb: `Cópia de osso de ${base.name}. ${BONE_BLURB}` }));
  };
  const baseItem = D.item;
  D.item = id => baseItem(id) || Game.boneItem(id);
  /** A linha da peça: o encantamento que ficou preso e o que cada marca faz (inventário, loja, resultado). */
  Game.fixText = function (hero, id) {
    const it = Game.item(id); if (!it || !it.bone) return null;
    const en = Game.enchantOf(hero, id), tag = en && D.fixMarks[en] ? en : 'praga', M = D.fixMarks[tag];
    return { tag, name: en ? D.enchants[en].name : 'Praga do Rei',
      text: `Em ${M.when}, uma Marca do Osso de ${String(Math.round(M.power * 1000) / 10).replace('.', ',')}% da vida por turno, que nunca sai${M.extra ? ' — ' + M.extra : ''}. Teto: 50% por turno.` };
  };
  /** A queda: a cópia de osso da arma que o Rei usou, com o encantamento e a runa que ele copiou. Já tem esta? Vira ouro.
   *  → { id, at: 'bag'|'vault', ench, rune } | { id, dup|full, gold } | null */
  Game.boneDrop = function (state, def) {
    const h = state.hero, id = K.BONE + def.weapon, it = Game.item(id); if (!it) return null;
    if (owns(h, id)) { h.gold += it.sell; return { id, dup: true, gold: it.sell }; }
    const at = give(state, id); if (!at) { h.gold += it.sell; return { id, full: true, gold: it.sell }; }
    if (def.enchant && D.enchants[def.enchant]) h.enchants[id] = def.enchant; else delete h.enchants[id];
    if (!h.runes) h.runes = {};
    if (def.boneRune && D.runes && D.runes[def.boneRune.id]) h.runes[id] = { id: def.boneRune.id, g: def.boneRune.g | 0, w: def.boneRune.w | 0 }; else delete h.runes[id];
    return { id, at, ench: h.enchants[id] || null, rune: h.runes[id] ? h.runes[id].id : null };
  };
})(typeof window !== 'undefined' ? window : globalThis);
