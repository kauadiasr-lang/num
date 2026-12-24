/* Floresta Ancestral — a trilha fora das cidades. Puro (roda no Node).
 * Um lugar para andar, não um menu: árvores velhas com Seiva para colher, caçadores na trilha de dia, vultos corrompidos à noite,
 * o Espírito da Floresta no altar e, no fundo, o Coração Corrompido. Vencer o Corrompido (nível 8, 6 Seivas, sem linhagem) deixa o
 * coração da corrupção no chão, e a escolha é do jogador: entregar ao Espírito (linhagem Natureza) ou tomar para si (Sombras).
 * Cada coisa tem um verbo próprio, não só números: o Caçador arma laços na pista antes da luta; o Vulto devolve parte do golpe de
 * perto e apavora; o Corrompido prende com raízes e apavora. A Presa de Lobo (troféu dos caçadores) volta ao Espírito em troca da
 * Bênção da Floresta (as próximas 3 lutas começam com Rebrota). Mesma semente e mesmo dia → mesma floresta (recarregar não troca nada). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;
  const has = (f, id) => !!f.status[id];
  const knows = (f, id) => !!(f.linNodes && f.linNodes.includes(id));

  // ---------- estados (o motor lê pelo id: combat.js) ----------
  Object.assign(D.statuses, {
    root:    { name: 'Enraizado', icon: 'tree', kind: 'bad', stack: 1, pin: true, desc: 'Raízes prendem os pés: não avança, não recua e não dá investidas. Ainda golpeia, guarda e usa habilidades.' },
    seed:    { name: 'Semente', icon: 'seed', kind: 'bad', stack: 1, desc: 'Brota no 3º turno de quem a carrega: causa dano, e a mesma vida volta para quem plantou.' },
    regen:   { name: 'Rebrota', icon: 'heart', kind: 'good', stack: 1, desc: 'Cura um pouco no começo de cada turno. Com a vida cheia, a sobra vira Barreira.' },
    firm:    { name: 'Raízes Firmes', icon: 'tree', kind: 'good', stack: 3, desc: 'Cada turno sem sair do lugar: +6% de dano e 5% menos dano recebido (até 3). Andar desfaz.' },
    fear:    { name: 'Medo', icon: 'ghost', kind: 'bad', stack: 1, desc: 'No começo do turno recua 1 casa sozinho, e causa 20% menos dano.' },
    silence: { name: 'Silêncio', icon: 'mute', kind: 'bad', stack: 1, desc: 'Não usa habilidades. Golpe, guarda, passos e itens continuam.' },
    veil:    { name: 'Véu', icon: 'moon', kind: 'good', stack: 1, desc: 'Não pode ser alvo de 2 casas ou mais; de perto, metade dos golpes erra. O golpe que sai do Véu é crítico, passa pela guarda, apavora por 1 turno e desfaz o Véu.' },
  });
  D.weakness.natureza = D.weakness.natureza || ['fogo'];

  // ---------- habilidades (campos genéricos lidos por combat.js: seed, steal) ----------
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], lineage: true }, o); };
  sk('nt_root', { name: 'Enraizar', icon: 'tree', cost: { mp: 8 }, cd: 4, range: [1, 4], mult: 0.55, status: [{ id: 'root', ch: 100, turns: 2 }],
    desc: 'Raízes saem do chão de 1 a 4 casas: o alvo fica Enraizado por 2 turnos (não avança, não recua, não dá investidas).' });
  sk('nt_seed', { name: 'Semente Voraz', icon: 'seed', cost: { mp: 10 }, cd: 4, range: [1, 5], mult: 0.3, seed: 1.1,
    desc: 'Planta uma semente de 1 a 5 casas. No 3º turno do alvo ela brota: dano forte, e a mesma vida volta para você.' });
  sk('nt_regrow', { name: 'Rebrotar', icon: 'heart', kind: 'buff', cost: { mp: 12 }, cd: 5, self: [{ id: 'regen', turns: 4, power: 0.06 }],
    desc: 'Por 4 turnos, cura 6% da vida no começo de cada turno. Com a vida cheia, a sobra vira Barreira.' });
  sk('sb_veil', { name: 'Véu', icon: 'moon', kind: 'buff', cost: { mp: 8 }, cd: 4, self: [{ id: 'veil', turns: 2 }],
    desc: 'Some na sombra por 2 turnos: ninguém mira você de 2 casas ou mais, e de perto metade dos golpes erra. O golpe que sai do Véu é uma emboscada: crítico, passa pela guarda e apavora.' });
  sk('sb_fear', { name: 'Pavor', icon: 'ghost', cost: { mp: 8 }, cd: 4, range: [1, 3], mult: 0.6, status: [{ id: 'fear', ch: 100, turns: 2 }],
    desc: 'Um sussurro de 1 a 3 casas: Medo por 2 turnos (o alvo recua sozinho e bate 20% mais fraco).' });
  sk('sb_silence', { name: 'Silêncio', icon: 'mute', cost: { mp: 10 }, cd: 5, range: [1, 4], mult: 0.85, status: [{ id: 'silence', ch: 100, turns: 2 }],
    desc: 'Corta a voz do alvo de 1 a 4 casas: 2 turnos sem habilidades.' });
  sk('sb_steal', { name: 'Roubar Sombra', icon: 'swap', cost: { mp: 8 }, cd: 3, range: [1, 2], mult: 1, steal: true,
    desc: 'Golpe de 1 a 2 casas que arranca a primeira proteção do alvo (Fúria, Barreira, Evasão, Santuário, Rebrota ou Véu) e a passa para você.' });

  // ---------- as linhagens da floresta ----------
  const HEART = { title: 'Coração da Floresta', where: 'forest', when: 'A qualquer hora, no fundo da Floresta Ancestral.',
    text: 'O Corrompido guarda o coração podre da floresta. Vença e o coração fica no chão: você decide se ele volta para a terra ou para você.',
    tip: 'Ele prende com raízes e apavora: quem precisa andar sofre. Fogo e sagrado doem nele; de perto, parte do golpe volta.' };
  Game.registerLineage({ id: 'natureza', name: 'Natureza', icon: 'leaf', color: '#6dbb5a', creature: 'natureza', time: null, cost: { seiva: 6 },
    oath: 'Entregar o coração ao Espírito: a floresta lembra de quem a protege.',
    gift: { name: 'Seiva nas Veias', icon: 'leaf', text: 'Toda cura que você recebe rende 8% a mais, e Veneno não pega em você. Olhos verdes e uma coroa de folhas.' },
    flaw: 'Como toda madeira, sofre +25% de dano de fogo.',
    rite: HEART,
    nodes: [
      { id: 'nt_1', col: 0, row: 1, cost: 1, req: [], name: 'Enraizar', icon: 'tree', skill: 'nt_root' },
      { id: 'nt_2', col: 1, row: 0, cost: 1, req: ['nt_1'], name: 'Semente Voraz', icon: 'seed', skill: 'nt_seed' },
      { id: 'nt_3', col: 1, row: 2, cost: 1, req: ['nt_1'], name: 'Raízes Firmes', icon: 'tree', desc: 'Cada turno que você termina sem sair do lugar: +6% de dano e 5% menos dano recebido, até 3 vezes. Andar desfaz.' },
      { id: 'nt_4', col: 2, row: 0, cost: 2, req: ['nt_2', 'nt_3'], name: 'Rebrotar', icon: 'heart', skill: 'nt_regrow' },
      { id: 'nt_5', col: 2, row: 2, cost: 2, req: ['nt_2', 'nt_3'], name: 'Pele de Musgo', icon: 'leaf', desc: 'A cada 2 turnos seus, o musgo tira um estado ruim (sangramento, queimadura e veneno primeiro).' },
      { id: 'nt_6', col: 3, row: 1, cost: 3, req: ['nt_4', 'nt_5'], name: 'Coração da Floresta', icon: 'heart', desc: 'Toda cura que você recebe também fere o oponente em 20% do valor: as raízes bebem dele.' } ] });
  Game.registerLineage({ id: 'sombras', name: 'Sombras', icon: 'ghost', color: '#9a6ae0', creature: 'sombra', time: null, cost: { seiva: 6 },
    oath: 'Tomar o coração para si: o medo é a lâmina mais afiada.',
    gift: { name: 'Emboscada', icon: 'dagger', text: 'O primeiro golpe que você acerta em cada luta é crítico e passa pela guarda. Olhos violeta e fumaça nos ombros.' },
    flaw: 'Luz queima: sofre +25% de dano sagrado (Bênção Solar, Vigília).',
    rite: HEART,
    nodes: [
      { id: 'sb_1', col: 0, row: 1, cost: 1, req: [], name: 'Véu', icon: 'moon', skill: 'sb_veil' },
      { id: 'sb_2', col: 1, row: 0, cost: 1, req: ['sb_1'], name: 'Pavor', icon: 'ghost', skill: 'sb_fear' },
      { id: 'sb_3', col: 1, row: 2, cost: 1, req: ['sb_1'], name: 'Roubar Sombra', icon: 'swap', skill: 'sb_steal' },
      { id: 'sb_4', col: 2, row: 0, cost: 2, req: ['sb_2', 'sb_3'], name: 'Silêncio', icon: 'mute', skill: 'sb_silence' },
      { id: 'sb_5', col: 2, row: 2, cost: 2, req: ['sb_2', 'sb_3'], name: 'Devorar o Medo', icon: 'drop', desc: 'Em cada turno seu com o oponente Apavorado, Silenciado, Cego ou Enraizado: +6 de mana e cura 3% da vida.' },
      { id: 'sb_6', col: 3, row: 1, cost: 3, req: ['sb_4', 'sb_5'], name: 'Caçador Noturno', icon: 'eye', desc: 'Contra quem está Apavorado, Silenciado, Cego, Enraizado ou preso na Gravidade, seus golpes passam pela guarda e ignoram metade da armadura.' } ] });

  const CONTROLLED = ['fear', 'silence', 'blind', 'root', 'grav'];
  const controlled = t => CONTROLLED.some(id => t.status[id]);

  // ---------- regras de combate das linhagens ----------
  RULES.ln_natureza = { name: 'Seiva nas Veias', lineage: 'natureza', desc: () => D.lineages.natureza.gift.text, mods: { healMul: 0.08 }, immune: ['poison'],
    onTurn(c) {
      const f = c.f, B = c.B;
      if (knows(f, 'nt_3')) {          // Raízes Firmes: compara quantos passos deu desde o último turno
        const moved = (f.flags.moves || 0) !== (f.flags.movesSeen || 0); f.flags.movesSeen = f.flags.moves || 0;
        if (moved) { if (f.status.firm) B.removeStatus(f, 'firm'); }
        else if (f.flags.firmArmed) B.addStatus(f, 'firm', 99, { src: f });
        f.flags.firmArmed = true;
        firmDef(f);
      }
      if (knows(f, 'nt_5') && (f.flags.moss = (f.flags.moss || 0) + 1) % 2 === 0) {     // a cada 2 turnos: o musgo cresce devagar
        const order = ['bleed', 'burn', 'poison', 'seed', 'fear', 'silence', 'blind', 'slow', 'weaken', 'marked', 'exposed', 'root', 'grav'];
        const id = order.find(x => f.status[x]); if (id) { B.removeStatus(f, id); B.emit({ t: 'ench', id: 'musgo', side: f.side }); }
      }
    },
    modDamage(c) { return knows(c.f, 'nt_3') && c.f.status.firm ? 1 + 0.06 * c.f.status.firm.stacks : 1; },
    onHeal(c) {
      if (!knows(c.f, 'nt_6') || c.n <= 0 || c.src === 'raizes' || c.t.hp <= 0) return;
      const n = Math.max(1, Math.round(c.n * 0.2)); c.B.emit({ t: 'ench', id: 'raizes', side: c.f.side, dst: c.t.side, n });
      c.B.dealDamage(c.f, c.t, n, { kind: 'roots' });
    } };
  // a defesa das Raízes Firmes mora no multiplicador de defesa do lutador (o mesmo que as fases dos campeões usam)
  function firmDef(f) { if (f.flags.defBase === undefined) f.flags.defBase = f.defMul; const st = f.status.firm; f.defMul = f.flags.defBase * (st ? 1 / (1 - 0.05 * st.stacks) : 1); }

  RULES.ln_sombras = { name: 'Emboscada', lineage: 'sombras', desc: () => D.lineages.sombras.gift.text,
    onStart(c) { c.f.flags.sureCrit = true; },
    onTurn(c) {
      if (!knows(c.f, 'sb_5') || !controlled(c.t)) return;
      c.f.mp = Math.min(c.f.d.mpMax, c.f.mp + 6); c.B.emit({ t: 'mana', side: c.f.side, mp: c.f.mp });
      if (c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.03)), 'medo');
    },
    modDamage(c) { if (knows(c.f, 'sb_6') && controlled(c.t)) { c.ignoreGuard = true; c.pierce += 0.5; } return 1; } };

  // ---------- criaturas da trilha ----------
  // Caçador: antes da luta, dois laços na pista entre ele e você (os mesmos da Armadilha: quem pisa sangra e fica lento)
  RULES.cr_cacador = { name: 'Laços na Trilha', creature: 'cacador', desc: () => 'Começa a luta com dois laços armados entre vocês. Pise neles e sangra.',
    onStart(c) {
      const B = c.B, f = c.f, lo = Math.min(B.p.pos, B.e.pos) + 1, hi = Math.max(B.p.pos, B.e.pos) - 1; let n = 0;
      for (const cell of [lo + 1, hi - 1]) if (cell >= lo && cell <= hi && !B.traps.some(t => t.cell === cell)) { B.traps.push({ cell, owner: f.side, skill: 'set_trap' }); B.emit({ t: 'trap_set', side: f.side, cell }); n++; }
      if (n) B.text(f.side, 'Laços na trilha!', 'trap');
    } };
  // Vulto Corrompido: de perto, parte do golpe volta em espinhos negros; os golpes dele podem apavorar
  RULES.cr_corrompido = { name: 'Espinhos Negros', creature: 'corrompido', desc: () => 'De perto (1 casa), 15% do dano que ele leva volta em espinhos. 25% de apavorar a cada golpe.',
    onHurt(c) { if (c.dmg > 0 && c.B.dist() <= 1 && c.a.hp > 0) c.B.reflect(c.f, c.a, Math.max(1, Math.round(c.dmg * 0.15))); },
    onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && !c.t.status.fear && c.B.rng.chance(0.25)) c.B.addStatus(c.t, 'fear', 1, { src: c.f }); } };
  RULES.bencao = { name: 'Bênção da Floresta', desc: () => 'Começa a luta com Rebrota (5% de vida por turno, 4 turnos).',
    onStart(c) { c.B.addStatus(c.f, 'regen', 4, { src: c.f, power: 0.05 }); c.B.emit({ t: 'ench', id: 'bencao', side: c.f.side }); } };

  // ---------- a floresta no dia ----------
  // posições no mundo (unidades da cena): o desenho e a regra leem a mesma tabela
  D.forest = {
    length: 4300,
    sap: [560, 930, 1300, 1980, 2380, 3170, 3560],          // árvores velhas que podem dar seiva (3 por dia)
    camp: 1640, altar: 2840, heart: 4040, exit: 170,
    hunterX: [1480, 1820], shadeX: [2150, 3380],
    hunterNames: ['Brann Laço-Curto', 'Edda Sete-Peles', 'Orrin Mão-de-Couro', 'Tamsin Olho-Fino', 'Wulf Dente-Partido', 'Ysolde da Armadilha', 'Garrick Pé-Leve', 'Nessa Cinza-Fria'],
    hunterLines: ['Trilha minha, presa minha. Quer discutir?', 'Os lobos estão rareando. Gladiadores, nem tanto.', 'Cuidado onde pisa. Eu não aviso duas vezes.', 'O Espírito pede as presas de volta? Que venha buscar.'],
    shadeLines: ['...a floresta está podre por dentro...', 'Frio. Tão frio. Me dê o seu calor.', 'O coração bate lá no fundo. Ouve?', 'Eu era caçador. Agora sou fome.'],
    spirit: { name: 'Espírito da Floresta', lines: ['Você pisa leve. Os outros não.', 'Lá no fundo, o coração da floresta apodrece. Algo cresceu nele.', 'Traga as presas que os caçadores arrancaram. Eu devolvo vida.', 'Quem vence o Corrompido escolhe: devolver o coração à terra, ou guardar a escuridão para si.'] },
  };
  const fw = state => { const w = state.world; if (!w.forest || w.forest.day !== w.day) w.forest = { day: w.day, sap: [], beaten: (w.forest && w.forest.beaten || []).filter(id => id.startsWith('fv_') && Game.nightKey(state) !== null && +id.split('_')[1] === Game.nightKey(state)) }; return w.forest; };

  /** Árvores com seiva hoje (3 de 7, sorteadas pelo dia) e ainda não colhidas: [{ i, x }]. */
  Game.forestSap = function (state) {
    const w = state.world, r = AoB.dailyRng(state.seed, w.day, 'seiva'), idx = [0, 1, 2, 3, 4, 5, 6], pick = [];
    for (let k = 0; k < 3; k++) pick.push(idx.splice(r.int(0, idx.length - 1), 1)[0]);
    const taken = w.forest && w.forest.day === w.day ? w.forest.sap : [];
    return pick.sort((a, b) => a - b).filter(i => !taken.includes(i)).map(i => ({ i, x: D.forest.sap[i] }));
  };
  Game.takeSap = function (state, i) {
    if (!Game.forestSap(state).some(s => s.i === i)) return 0;
    const F = fw(state); F.sap.push(i); Game.addMat(state.hero, 'seiva', 1); return 1;
  };

  /** Quem está na trilha agora: de dia dois caçadores (perto do acampamento), à noite dois vultos. Vencidos somem. */
  Game.forestFoes = function (state) {
    const w = state.world, hero = state.hero, nk = Game.nightKey(state), night = nk !== null, key = night ? nk : w.day;
    const done = w.forest && w.forest.beaten || [], out = [];
    const rn = AoB.dailyRng(state.seed, key * 13 + (night ? 7 : 3), 'forestnames'), names = D.forest.hunterNames.slice(), shadeNames = ['Vulto de Musgo Negro', 'Vulto Sem Rosto', 'Vulto da Seiva Podre', 'Vulto de Galhos'];
    for (let i = 0; i < 2; i++) {
      // o nome é sorteado antes de pular os vencidos: vencer o primeiro não troca o nome do segundo
      const id = `${night ? 'fv' : 'fh'}_${key}_${i}`, nm = (night ? shadeNames : names).splice(rn.int(0, (night ? shadeNames : names).length - 1), 1)[0];
      if (done.includes(id)) continue;
      const r = AoB.dailyRng(state.seed, key * 13 + i, night ? 'vulto' : 'cacador');
      const level = clamp(hero.level + i, 1, Game.MAX_LEVEL), tier = Math.min(4, Math.floor((level - 1) / 6)), ramp = Math.min(1, level * 0.14);
      const base = { id, quick: true, forest: true, place: 'forest', league: tier, level, offhand: null, head: null, reward: null, x: (night ? D.forest.shadeX : D.forest.hunterX)[i],
        hpMul: +(1 + 0.08 * ramp).toFixed(2), dmgMul: +(1 + 0.05 * ramp).toFixed(2) };
      if (!night) {
        const fem = /^(Edda|Tamsin|Ysolde|Nessa)/.test(nm), bow = i === 0;
        out.push(Object.assign(base, { creature: 'cacador', name: nm, title: 'Caçador da Trilha', origin: r.pick(['humano', 'elfo']),
          weapon: bow ? `w_bow_${tier}` : `w_spear_${tier}`, body: `b_light_${tier}`, profile: { for: 3, agi: 4, def: 2, pre: 4, int: 1, sor: 1 },
          skills: bow ? ['precise_shot', 'set_trap', 'volley'] : ['power_strike', 'set_trap', 'deep_cut'], ai: 'cacador',
          look: { sex: fem ? 'f' : 'm', skin: r.pick(['#e8b48c', '#c98e62', '#a8714a']), hair: r.pick(['#3a2414', '#6a4a2a', '#2a1a10', '#b08a5a']), tint: r.pick(['#4a5a2a', '#5a4a2e', '#3e4a32']), plume: '#7a5a30', ...Game.npcHair(r, fem ? 'f' : 'm', 'humano'), scale: r.float(0.98, 1.04) },
          quickGold: 1.1, quickXp: 0.8, mats: { presa: [1, 1] }, line: r.pick(D.forest.hunterLines),
          intro: 'O caçador assobia. Do mato, dois laços se esticam na trilha.', defeat: 'Cai sobre as próprias peles. Uma presa de lobo rola até você.' }));
      } else {
        out.push(Object.assign(base, { creature: 'corrompido', name: nm, title: 'Vulto Corrompido', origin: r.pick(['humano', 'elfo', 'orc']),
          weapon: `w_${r.pick(['fist', 'dagger', 'axe'])}_${tier}`, body: `b_light_${tier}`, profile: { for: 4, agi: 3, def: 3, pre: 3, int: 1, sor: 1 },
          skills: ['power_strike', 'deep_cut'], ai: 'bruto',
          look: { sex: r.pick(['m', 'f']), skin: r.pick(['#6e6478', '#5e5868', '#746a7c']), hair: '#1a1420', tint: '#2a2234', plume: '#6a3aa0', hairStyle: r.int(0, D.hairStyles.length - 1), beard: 0, scale: r.float(1, 1.06), shade: true },
          quickGold: 1.2, quickXp: 0.85, mats: { seiva: [1, 2] }, line: r.pick(D.forest.shadeLines),
          intro: 'Um vulto se solta da casca de uma árvore. Os olhos são dois carvões violeta.', defeat: 'Desmancha em folhas podres. Sobra um fio de seiva dourada.' }));
      }
    }
    return out;
  };
  Game.beatForestFoe = function (state, id) { const F = fw(state); if (!F.beaten.includes(id)) F.beaten.push(id); };

  // ---------- o Corrompido e o coração ----------
  /** Pode enfrentar o Corrompido? { ok, why }. Mesmas regras de um rito (nível 8, 6 Seivas, nenhuma linhagem), sem hora certa. */
  Game.canFaceHeart = function (state) {
    if (state.hero.heartWon) return { ok: false, why: 'O coração já está no chão: escolha com o Espírito.' };
    return Game.canStartRite(state, 'natureza');
  };
  Game.heartFoe = function (state) {
    // um nível acima com o equipamento da faixa do herói (como os ritos); vida ×1,1 e fase sem Fúria: medido nos bots (spec §4.15),
    // o controle dele (raízes + medo) já pesa muito em quem precisa andar (Dança) ou trocar golpes de perto (Muralha)
    const hero = state.hero, level = Math.min(Game.MAX_LEVEL, hero.level + 1), tier = Math.min(4, Math.floor((hero.level - 1) / 6));
    return { id: 'heart_corrompido', quick: true, champion: true, forest: true, place: 'forest', heart: true, cost: { seiva: 6 }, league: tier, level, reward: null, quickGold: 1.6, quickXp: 1.4,
      name: 'O Corrompido', title: 'Coração da Floresta', creature: 'corrompido', origin: 'orc', offhand: null, head: null,
      weapon: `w_hammer_${tier}`, body: `b_medium_${tier}`, profile: { for: 4, agi: 2, def: 3, pre: 3, int: 2, sor: 1 },
      skills: ['nt_root', 'sb_fear', 'power_strike', 'deep_cut'], ai: 'bruto', hpMul: 1.1, dmgMul: 1,
      phases: [{ at: 0.5, banner: 'O CORAÇÃO PULSA', sub: 'Raízes cobrem o Corrompido; Enraizar e Pavor voltam na hora', apply: { barrier: 0.12, skillCd: 0 } }],
      look: { sex: 'm', skin: '#5e5468', hair: '#14101a', tint: '#2a1e30', plume: '#7a3ac0', hairStyle: 5, beard: 2, scale: 1.14, shade: true },
      intro: 'As raízes do chão se levantam e ganham ombros. No peito do Corrompido, um coração verde bate errado.',
      defeat: 'O Corrompido desaba em galhos. O coração rola até os seus pés, ainda quente.' };
  };
  /** Vitória sobre o Corrompido: as Seivas são gastas agora; a linhagem espera a escolha (Game.chooseHeart). */
  Game.winHeart = function (state) {
    const hero = state.hero; if (hero.lineage) return false;
    for (const m in D.lineages.natureza.cost) { hero.mats[m] = Math.max(0, (hero.mats[m] || 0) - D.lineages.natureza.cost[m]); if (!hero.mats[m]) delete hero.mats[m]; }
    hero.heartWon = true; return true;
  };
  Game.chooseHeart = function (state, id) {
    const hero = state.hero; if (!hero.heartWon || hero.lineage || (id !== 'natureza' && id !== 'sombras')) return false;
    hero.heartWon = false; return Game.grantLineage(state, id, { paid: true });
  };

  // ---------- Bênção da Floresta ----------
  Game.BLESS_COST = 2;
  Game.canBless = function (state) {
    const h = state.hero; if ((h.blessed || 0) > 0) return { ok: false, why: `A bênção ainda vale para ${h.blessed} luta(s).` };
    const miss = Game.BLESS_COST - (h.mats.presa || 0); if (miss > 0) return { ok: false, why: `${miss > 1 ? 'Faltam' : 'Falta'} ${Game.matLabel('presa', miss)}.` };
    return { ok: true };
  };
  Game.bless = function (state) {
    if (!Game.canBless(state).ok) return false; const h = state.hero;
    h.mats.presa -= Game.BLESS_COST; if (!h.mats.presa) delete h.mats.presa; h.blessed = 3; return true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
