/* Vertentes (sublinhagens): um galho que brota de uma linhagem já desperta, num lugar só, com um rito só. Puro (roda no Node).
 * Pedido do jogador: "[...] cidade dos zumbis onde você só pode comprar itens próprios da cidade se for um zumbi (nova sub
 * linhagem com particularidades próprias)". São cinco, cada uma presa a uma subregião (src/game/regions.js):
 *   Morto-Vivo  (de Sangue Antigo ou Sombras) — Necrópole de Vel-Mor, de noite, 3 Terras de Cova. Praga, sem sangue, cura pela metade.
 *   Fera        (de Natureza)                — Aldeia dos Uivos, só em noite de lua cheia, 2 Presas. O Uivo transforma no meio da luta.
 *   Juramentado (de Vigília)                 — Mosteiro do Juramento, de dia, depois de meditar em 3 dias. Um voto trava uma ação e paga força.
 *   Máscara     (de Sombras)                 — Vila das Máscaras, depois de vestir as 3 máscaras em dias diferentes. Imita a técnica do outro.
 *   Brasa       (de Sangue Antigo)           — Altar do Sol Vermelho, ao meio-dia, 3 Cinzas Solares. O vampiro que anda no sol e queima.
 * Como entram no jogo: a vertente fica em hero.sub; os 3 nós dela moram em D.linNodes com n.sub (sem n.lineage) e usam os mesmos
 * pontos de linhagem; a regra sl_<id> entra na luta por cima da regra da linhagem (src/game/rules.js). Renunciar à linhagem leva junto. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, { clamp } = AoB;
  const knows = (f, id) => !!(f.linNodes && f.linNodes.includes(id));
  // nível do rito: depois da primeira coroa (Porto vai até 15), na faixa de 5 níveis em que a arena não dá experiência e o jogo manda
  // para a estrada — é justamente quando o herói começa a achar as subregiões
  Game.SUB_LEVEL = 16;

  D.statuses.feral = { name: 'Forma de Fera', icon: 'paw', kind: 'good', stack: 1, desc: '+25% de dano e golpes que abrem Sangramento. Não bebe poção de vida.' };

  // ---------- técnicas das vertentes ----------
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], lineage: true }, o); };
  sk('z_bite', { name: 'Mordida Contagiosa', icon: 'skull', cost: { mp: 8 }, cd: 3, range: [1, 1], mult: 0.95, drain: 0.25, status: [{ id: 'plague', ch: 100, turns: 4 }],
    desc: 'Mordida colada: Praga no alvo (mais uma camada) e cura 25% do dano (que, morto, você recebe pela metade).' });
  sk('z_grasp', { name: 'Mão da Cova', icon: 'hand', cost: { mp: 10 }, cd: 4, range: [1, 6], mult: 0.45, status: [{ id: 'root', ch: 100, turns: 1 }, { id: 'plague', ch: 100, turns: 4 }],
    desc: 'Uma mão sai do chão debaixo do alvo, de 1 a 6 casas: Enraíza por 1 turno e deixa Praga.' });
  sk('f_howl', { name: 'Uivo', icon: 'paw', kind: 'buff', cost: { mp: 10 }, cd: 6, self: [{ id: 'feral', turns: 4 }],
    desc: 'Vira fera por 4 turnos: +25% de dano e golpes que abrem Sangramento. Garra não segura frasco: nada de poção de vida enquanto durar.' });
  sk('f_pounce', { name: 'Bote', icon: 'fang', cost: { mp: 8 }, cd: 3, range: [2, 4], dash: 3, mult: 1.05, status: [{ id: 'bleed', ch: 70, turns: 2, power: 0.05 }],
    desc: 'Salta de 2 a 4 casas e crava as garras: 70% de abrir Sangramento.' });
  sk('j_aegis', { name: 'Escudo do Voto', icon: 'shield', kind: 'buff', cost: { mp: 10 }, cd: 5, barrier: 0.15, self: [{ id: 'guard', turns: 1 }],
    desc: 'A palavra dada vira escudo: Barreira de 15% da vida e Guarda até o próximo turno.' });
  sk('j_faith', { name: 'Golpe Fiel', icon: 'sword', cost: { mp: 8 }, cd: 3, mult: 1.3, accBonus: 30, ignoresGuard: true,
    desc: 'Golpe reto, sem truque: dano ×1,3, +30% de precisão e passa pela Guarda.' });
  sk('s_mimic', { name: 'Imitar', icon: 'mask', cost: { mp: 10 }, cd: 4, range: [1, 9], special: 'mimic',
    desc: 'Veste o rosto do oponente e faz a última técnica que ele usou nesta luta (com o seu corpo, de graça).' });
  sk('s_swap', { name: 'Rosto Trocado', icon: 'swap', kind: 'buff', cost: { mp: 8 }, cd: 5, cleanse: true, self: [{ id: 'evade', turns: 1 }],
    desc: 'Troca de rosto no meio do golpe: limpa seus estados ruins e esquiva o próximo ataque.' });
  sk('b_flare', { name: 'Sangue em Chamas', icon: 'flame', cost: {}, cd: 3, range: [1, 3], mult: 1.0, hpCost: 0.06, status: [{ id: 'burn', ch: 100, turns: 3, power: 0.04 }],
    desc: 'Paga 6% da vida e cospe o próprio sangue em fogo, de 1 a 3 casas: o alvo queima por 3 turnos.' });
  sk('b_crown', { name: 'Coroa de Brasa', icon: 'sun', kind: 'buff', cost: { mp: 10 }, cd: 5, barrier: 0.1, self: [{ id: 'fury', turns: 2 }],
    desc: 'A cabeça pega fogo: Fúria por 2 turnos e Barreira de 10% da vida.' });

  // ---------- as vertentes ----------
  // place: onde o rito acontece (a subregião e o ponto dela); when: night | day | full | noon | any; need: o que mais o rito pede
  D.subs = {};
  D.subOrder = [];
  Game.registerSub = function (S) {
    D.subs[S.id] = S; if (!D.subOrder.includes(S.id)) D.subOrder.push(S.id);
    for (const n of S.nodes) { n.sub = S.id; delete n.lineage; D.linNodes[n.id] = n; }
  };
  Game.registerSub({ id: 'zumbi', name: 'Morto-Vivo', from: ['sangue', 'sombras'], region: 'necropole', icon: 'skull', color: '#8fae7a', eyes: 'ghoul', skin: '#a3ad94',
    cost: { terra_cova: 3 }, when: 'night',
    oath: 'Morrer e não parar: a cova devolve quem a Rainha escolhe.',
    gift: { name: 'Carne Morta', icon: 'skull', text: 'Sangramento, Veneno e Praga não pegam em você. Golpes que acertam têm 35% de deixar Praga. Os mortos da Necrópole tratam você como um deles e o Mercado dos Mortos abre.' },
    flaw: 'Toda cura que você recebe cai pela metade, e o fogo dói +25%.',
    rite: { title: 'O Beijo da Rainha', when: 'Só de noite (20h–6h), no trono da Necrópole.', text: 'Três punhados de terra de cova no colo da Rainha. Ela se levanta do trono, e quem ela vence vira pó; quem a vence, vira dela.',
      tip: 'Ela espalha Praga e prende com a Mão da Cova: fique longe das camadas acumularem, e fogo dói nela.' },
    nodes: [
      { id: 'zb_1', col: 0, row: 0, cost: 2, req: [], name: 'Mordida Contagiosa', icon: 'skull', skill: 'z_bite' },
      { id: 'zb_2', col: 1, row: 0, cost: 2, req: [], name: 'Mão da Cova', icon: 'hand', skill: 'z_grasp' },
      { id: 'zb_3', col: 2, row: 0, cost: 3, req: ['zb_1', 'zb_2'], name: 'Fome Sem Fim', icon: 'crown', desc: '+6% de dano por camada de Praga no alvo (até +18%), e cada golpe num alvo com 3 camadas cura 4% da sua vida.' } ] });
  Game.registerSub({ id: 'fera', name: 'Fera da Lua', from: ['natureza'], region: 'uivos', icon: 'paw', color: '#c8b86a', eyes: 'wolf',
    cost: { presa: 2 }, when: 'full',
    oath: 'Deixar a lua entrar: o bicho que mora em todo mundo, solto.',
    gift: { name: 'Garras', icon: 'paw', text: 'Golpes que acertam têm 20% de abrir Sangramento. Em noite de lua cheia, +15% de dano. Os lobos da aldeia não atacam você.' },
    flaw: 'Prata e luz doem +25% (fraqueza a sagrado).',
    rite: { title: 'O Uivo do Alfa', when: 'Só em noite de lua cheia, no Círculo da Lua.', text: 'Duas presas no centro do círculo de pedra. O Alfa da aldeia responde ao chamado — e só aceita quem o derruba.',
      tip: 'Ele vira fera no meio da luta: guarde quando o Uivo vier e bata quando a forma acabar.' },
    nodes: [
      { id: 'fe_1', col: 0, row: 0, cost: 2, req: [], name: 'Uivo', icon: 'paw', skill: 'f_howl' },
      { id: 'fe_2', col: 1, row: 0, cost: 2, req: [], name: 'Bote', icon: 'fang', skill: 'f_pounce' },
      { id: 'fe_3', col: 2, row: 0, cost: 3, req: ['fe_1', 'fe_2'], name: 'Alfa', icon: 'crown', desc: 'Na forma de fera, golpes que acertam curam 12% do dano, e o Uivo dura 6 turnos.' } ] });
  Game.registerSub({ id: 'juramentado', name: 'Juramentado', from: ['luz'], region: 'mosteiro', icon: 'bell', color: '#e0b86a',
    cost: {}, when: 'day', need: { med: 3 },
    oath: 'Dar a palavra e não voltar atrás: o voto prende uma das mãos e a outra fica mais forte.',
    gift: { name: 'Voto', icon: 'bell', text: 'Escolha um voto (sem recuar, sem poção ou sem técnica): a ação some das suas lutas e, em troca, +15% de dano, −10% de dano recebido e +20% de experiência por vitória.' },
    flaw: 'O voto vale sempre — até nas lutas que você preferia ter a mão livre. Trocar de voto só no Mosteiro.',
    rite: { title: 'A Palavra do Abade', when: 'De dia, na cadeira do Abade, depois de meditar em 3 dias diferentes.', text: 'O Abade não luta: quem luta é o Irmão Silente, que fez todos os votos. Vencê-lo sem quebrar o seu é a única prova.',
      tip: 'Ele não recua, não bebe e quase não usa técnica: é um muro. Guarde o golpe pesado dele e bata no meio.' },
    nodes: [
      { id: 'jr_1', col: 0, row: 0, cost: 2, req: [], name: 'Escudo do Voto', icon: 'shield', skill: 'j_aegis' },
      { id: 'jr_2', col: 1, row: 0, cost: 2, req: [], name: 'Golpe Fiel', icon: 'sword', skill: 'j_faith' },
      { id: 'jr_3', col: 2, row: 0, cost: 3, req: ['jr_1', 'jr_2'], name: 'Palavra de Ferro', icon: 'crown', desc: 'O voto paga mais: +10% de dano a mais e 3% da vida de volta no começo de cada turno seu.' } ] });
  Game.registerSub({ id: 'mascara', name: 'Sem-Rosto', from: ['sombras'], region: 'mascaras', icon: 'mask', color: '#d0507a',
    cost: { mascara_osso: 1 }, when: 'any', need: { masks: 3 },
    oath: 'Não ter rosto: ser qualquer um, inclusive quem está na sua frente.',
    gift: { name: 'Rosto de Ninguém', icon: 'mask', text: '+8 de esquiva: é difícil acertar quem não tem rosto. Na Vila das Máscaras, os moradores tratam você como um dos seus (as bancas cobram 10% menos).' },
    flaw: 'Sem rosto, sem casca: −10% de defesa (recebe 10% a mais de dano).',
    rite: { title: 'O Sem-Rosto', when: 'No palco da Vila das Máscaras, depois de vestir Raposa, Corvo e Touro em dias diferentes.', text: 'Uma Máscara de Osso jogada no palco. Quem sobe para buscá-la não tem rosto nenhum — e usa o seu.',
      tip: 'Ele imita a última técnica que você usou. Use primeiro a que menos dói em você.' },
    nodes: [
      { id: 'mk_1', col: 0, row: 0, cost: 2, req: [], name: 'Imitar', icon: 'mask', skill: 's_mimic' },
      { id: 'mk_2', col: 1, row: 0, cost: 2, req: [], name: 'Rosto Trocado', icon: 'swap', skill: 's_swap' },
      { id: 'mk_3', col: 2, row: 0, cost: 3, req: ['mk_1', 'mk_2'], name: 'Mil Rostos', icon: 'crown', desc: 'A técnica imitada bate 30% mais forte, e cada técnica do oponente deixa você com 5 de mana a mais.' } ] });
  Game.registerSub({ id: 'brasa', name: 'Brasa', from: ['sangue'], region: 'sol', icon: 'sun', color: '#e0503a', eyes: 'ember',
    cost: { cinza_solar: 3 }, when: 'noon',
    oath: 'Beber o sol em vez do sangue: o vampiro que o dia não queima, porque já é fogo.',
    gift: { name: 'Sangue Solar', icon: 'flame', text: 'O fogo não dói mais (a fraqueza do vampiro some) e Queimadura não pega em você. Golpes que acertam têm 30% de queimar. O calor do Altar não sobe em você.' },
    flaw: 'Sem sol, sem força: de noite, −10% de dano.',
    rite: { title: 'O Meio-Dia Vermelho', when: 'Do meio-dia às 14h, deitado no altar do Sol Vermelho.', text: 'Três cinzas solares no altar ao meio-dia. O sol desce no corpo de quem guarda o altar — e queima até um de vocês virar cinza.',
      tip: 'Ela queima tudo: guarde nos turnos de Coroa de Brasa e cure a Queimadura com antídoto ou óleo de sombra.' },
    nodes: [
      { id: 'br_1', col: 0, row: 0, cost: 2, req: [], name: 'Sangue em Chamas', icon: 'flame', skill: 'b_flare' },
      { id: 'br_2', col: 1, row: 0, cost: 2, req: [], name: 'Coroa de Brasa', icon: 'sun', skill: 'b_crown' },
      { id: 'br_3', col: 2, row: 0, cost: 3, req: ['br_1', 'br_2'], name: 'Sol Vermelho', icon: 'crown', desc: 'Golpes em quem está queimando causam +20%, e a Queimadura que você causa dura 1 turno a mais.' } ] });

  // ---------- regras em luta ----------
  const plagueOf = t => (t.status.plague ? t.status.plague.stacks : 0);
  Object.assign(RULES, {
    sl_zumbi: { name: 'Carne Morta', sub: 'zumbi', desc: () => D.subs.zumbi.gift.text, immune: ['bleed', 'poison', 'plague'], mods: { healMul: -0.5 },
      onHit(c) {
        if (c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.35)) c.B.addStatus(c.t, 'plague', 4, { src: c.f });
        if (knows(c.f, 'zb_3') && plagueOf(c.t) >= 3 && c.f.hp > 0) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.04)), 'fome');
      },
      modDamage(c) { return knows(c.f, 'zb_3') ? 1 + 0.06 * plagueOf(c.t) : 1; } },
    sl_fera: { name: 'Garras', sub: 'fera', desc: () => D.subs.fera.gift.text,
      onHit(c) {
        if (c.dmg <= 0 || c.t.hp <= 0) return; const feral = !!c.f.status.feral;
        if (feral || c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'bleed', 2, { src: c.f, power: 0.04 });
        if (feral && knows(c.f, 'fe_3')) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * 0.12)), 'alfa');
      },
      // a cheia é a do mundo (src/game/regionverbs.js); o combate só sabe se é noite: a cena guarda a lua em B.foeDef/B.moon
      modDamage(c) { return (c.f.status.feral ? 1.25 : 1) * (c.B.night && c.B.moon === 'cheia' ? 1.15 : 1); },
      onStatusIn(c) { if (c.id === 'feral' && knows(c.f, 'fe_3') && c.turns < 6) { c.B.addStatus(c.f, 'feral', 6, { src: c.f }); return true; } return false; } },
    sl_juramentado: { name: 'Voto', sub: 'juramentado', desc: () => D.subs.juramentado.gift.text,
      modDamage(c) { return c.f.vowRule ? 1.15 + (knows(c.f, 'jr_3') ? 0.1 : 0) : 1; },
      onTakeHit(c) { return c.f.vowRule ? c.dmg * 0.9 : c.dmg; },
      onTurn(c) { if (c.f.vowRule && knows(c.f, 'jr_3') && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.03)), 'voto'); } },
    sl_mascara: { name: 'Rosto de Ninguém', sub: 'mascara', desc: () => D.subs.mascara.gift.text, mods: { dodge: 8 },
      onTakeHit(c) { return c.dmg * 1.1; },
      modDamage(c) { return knows(c.f, 'mk_3') && c.f.flags.mimicRound === c.B.round ? 1.3 : 1; } },
    sl_brasa: { name: 'Sangue Solar', sub: 'brasa', desc: () => D.subs.brasa.gift.text, immune: ['burn'],
      onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.3)) c.B.addStatus(c.t, 'burn', knows(c.f, 'br_3') ? 3 : 2, { src: c.f, power: 0.03 }); },
      modDamage(c) { return (c.B.night ? 0.9 : 1) * (knows(c.f, 'br_3') && c.t.status.burn ? 1.2 : 1); } },
  });
  // Mil Rostos: cada técnica do oponente dá mana (o motor marca a técnica imitada com mimicRound — src/game/combat.js)
  Game.subOnFoeSkill = function (B, f) { if (f.sub === 'mascara' && knows(f, 'mk_3')) { f.mp = Math.min(f.d.mpMax, f.mp + 5); B.emit({ t: 'mana', side: f.side, mp: f.mp }); } };

  /** Fraqueza: o Morto-Vivo ganha fogo; a Brasa perde; a Fera ganha sagrado (src/game/rules.js chama ao montar o lutador). */
  Game.subWeak = function (f, weak) {
    const out = weak.slice();
    if (f.sub === 'zumbi' && !out.includes('fogo')) out.push('fogo');
    if (f.sub === 'fera' && !out.includes('sagrado')) out.push('sagrado');
    if (f.sub === 'brasa') return out.filter(x => x !== 'fogo');
    return out;
  };

  // ---------- o voto do Juramentado ----------
  D.vows = {
    recuo: { id: 'recuo', name: 'Sem recuar', icon: 'retreat', text: 'Nunca dar um passo para trás.', rule: { noRetreat: true } },
    pocao: { id: 'pocao', name: 'Sem poção', icon: 'potion', text: 'Nenhum frasco, nenhuma bomba: só o corpo.', rule: { noItems: true } },
    tecnica: { id: 'tecnica', name: 'Sem técnica', icon: 'sword', text: 'Só o golpe comum, a guarda e os pés.', rule: { noSkills: true } },
  };
  /** A trava de ações do voto (a mesma das Provas de Gorkhal), ou null se o herói não fez voto. */
  Game.vowRule = hero => (hero.sub === 'juramentado' && D.vows[hero.vow] ? Object.assign({ label: 'Voto', vow: hero.vow }, D.vows[hero.vow].rule) : null);
  Game.setVow = function (hero, id) { if (hero.sub !== 'juramentado' || !D.vows[id]) return false; hero.vow = id; return true; };

  // ---------- o rito ----------
  const nightNow = state => Game.nightKey(state) !== null;
  /** Pode pedir o rito agora? { ok, why } */
  Game.canStartSubRite = function (state, id) {
    const S = D.subs[id], hero = state.hero; if (!S) return { ok: false, why: 'Vertente desconhecida.' };
    if (hero.sub) return { ok: false, why: hero.sub === id ? 'Você já carrega esta vertente.' : `Você já carrega a vertente ${D.subs[hero.sub].name}.` };
    if (!hero.lineage) return { ok: false, why: `Só desperta em quem já carrega ${S.from.map(l => D.lineages[l].name).join(' ou ')}.` };
    if (!S.from.includes(hero.lineage)) return { ok: false, why: `Brota de ${S.from.map(l => D.lineages[l].name).join(' ou ')} — não de ${D.lineages[hero.lineage].name}.` };
    if (hero.level < Game.SUB_LEVEL) return { ok: false, why: `O rito pede nível ${Game.SUB_LEVEL}.` };
    for (const m in S.cost) { const miss = S.cost[m] - (hero.mats[m] || 0); if (miss > 0) return { ok: false, why: `${miss > 1 ? 'Faltam' : 'Falta'} ${Game.matLabel(m, miss)}.` }; }
    if (S.need && S.need.med && (Game.regionKeep(state, 'mosteiro').med || 0) < S.need.med) return { ok: false, why: `Medite no Salão do Silêncio em ${S.need.med} dias diferentes (${Game.regionKeep(state, 'mosteiro').med || 0}/${S.need.med}).` };
    if (S.need && S.need.masks) { const w = Game.masksWorn(state); if (w.length < S.need.masks) return { ok: false, why: `Vista as três máscaras do varal, em dias diferentes (${w.length}/3).` }; }
    const t = state.world.time;
    if (S.when === 'night' && !nightNow(state)) return { ok: false, why: 'Só de noite (20h–6h).' };
    if (S.when === 'day' && nightNow(state)) return { ok: false, why: 'Só de dia (6h–20h).' };
    if (S.when === 'full' && !(Game.wolfNight && Game.wolfNight(state))) return { ok: false, why: `Só em noite de lua cheia (${Game.daysToMoon(Game.moonDay ? Game.moonDay(state, state.world.day) : state.world.day, 'cheia') ? `faltam ${Game.daysToMoon(Game.moonDay ? Game.moonDay(state, state.world.day) : state.world.day, 'cheia')} dia(s)` : 'hoje, depois das 20h'}).` };
    if (S.when === 'noon' && !(t >= 12 && t < 14)) return { ok: false, why: 'Só do meio-dia às 14h.' };
    return { ok: true };
  };
  /** O guardião do rito (chefe com virada). Luta no lugar dele: a cripta, o templo ou a beira da subregião. */
  Game.subRiteFoe = function (state, id) {
    const S = D.subs[id], hero = state.hero; if (!S) return null;
    const level = Math.min(Game.MAX_LEVEL, hero.level + 1), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    const base = { id: 'subrite_' + id, quick: true, champion: true, grantSub: id, league: tier, level, reward: null, quickGold: 1.8, quickXp: 1.5, offhand: null, head: null,
      hpMul: +(1 + 0.45 * ramp).toFixed(2), dmgMul: +(1 + 0.3 * ramp).toFixed(2), noPenalty: true };
    const R = D.regions[S.region];
    if (id === 'zumbi') return Object.assign(base, { name: 'Morwen', title: 'A Rainha da Cova', creature: 'morto', origin: 'humano', place: 'crypt', sub: 'zumbi', linNodes: ['zb_1', 'zb_2', 'zb_3'],
      weapon: `w_dagger_${tier}`, body: `b_light_${tier}`, profile: { for: 3, agi: 3, def: 3, pre: 3, int: 3, sor: 1 }, skills: ['z_bite', 'z_grasp', 'deep_cut', 'warcry'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'A COVA SE ABRE', sub: 'Mãos saem da terra em volta do trono: Barreira e Fúria', apply: { self: [{ id: 'fury', turns: 3 }], barrier: 0.15, foe: [{ id: 'plague', turns: 4 }] } }],
      look: { sex: 'f', skin: '#a3ad94', hair: '#1e1a14', tint: '#3a3a2e', plume: '#8fae7a', hairStyle: 4, beard: 0, scale: 1.06, eyes: 'ghoul' },
      intro: 'A Rainha se levanta do trono de ossos. A terra das três covas escorre dos dedos dela.', defeat: 'Agora você é da terra... e a terra é sua.' });
    if (id === 'fera') return Object.assign(base, { name: 'Fenrik', title: 'O Alfa da Lua', creature: 'lobo', origin: 'humano', place: 'road', biome: R.land, night: false, sub: 'fera', linNodes: ['fe_1', 'fe_2'],
      weapon: `w_fist_${tier}`, body: `b_medium_${tier}`, profile: { for: 5, agi: 4, def: 2, pre: 2, int: 1, sor: 1 }, skills: ['f_howl', 'f_pounce', 'deep_cut', 'power_strike'], ai: 'bruto',
      phases: [{ at: 0.5, banner: 'LUA CHEIA', sub: 'O Alfa uiva para a lua: vira fera e esquiva o próximo golpe', apply: { self: [{ id: 'feral', turns: 4 }, { id: 'evade', turns: 1 }] } }],
      look: { sex: 'm', skin: '#c9a27a', hair: '#3a3026', tint: '#2a2018', plume: '#c8b86a', hairStyle: 3, beard: 3, scale: 1.12, eyes: 'wolf' },
      intro: 'Do outro lado do círculo de pedra, um homem enorme fareja o ar. Os olhos dele já são de lobo.', defeat: 'A lua... escolheu você.' });
    if (id === 'juramentado') return Object.assign(base, { name: 'Irmão Silente', title: 'Aquele que Fez Todos os Votos', creature: null, origin: 'anao', place: 'temple',
      weapon: `w_hammer_${tier}`, body: `b_heavy_${tier}`, profile: { for: 4, agi: 1, def: 6, pre: 2, int: 1, sor: 1 }, skills: ['j_aegis', 'power_strike'], ai: 'cauteloso',
      phases: [{ at: 0.5, banner: 'SILÊNCIO', sub: 'O Irmão fecha os olhos e não sente mais dor: Barreira grande', apply: { barrier: 0.25 } }],
      look: { sex: 'm', skin: '#d9ae88', hair: '#3a2a1a', tint: '#c8902a', plume: '#e0b86a', hairStyle: 0, beard: 6, scale: 0.98 },
      intro: 'O Irmão Silente se curva, pega o martelo e não diz nada. Ele não vai recuar, não vai beber e quase não vai pensar.', defeat: '...' });
    if (id === 'mascara') return Object.assign(base, { name: 'O Sem-Rosto', title: 'Dono de Todas as Máscaras', creature: null, origin: 'elfo', place: 'road', biome: R.land, sub: 'mascara', linNodes: ['mk_1'],
      weapon: `w_dagger_${tier}`, body: `b_light_${tier}`, profile: { for: 3, agi: 5, def: 2, pre: 4, int: 2, sor: 2 }, skills: ['s_mimic', 's_swap', 'feint', 'power_strike'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'OUTRO ROSTO', sub: 'O Sem-Rosto troca de máscara: limpa os estados e esquiva', apply: { self: [{ id: 'evade', turns: 2 }], skillCd: 0 } }],
      look: { sex: 'm', skin: '#e8dcc0', hair: '#1a1a1a', tint: '#2a1a2a', plume: '#d0507a', hairStyle: 2, beard: 0, scale: 1.02, mask: 'osso' },
      intro: 'A máscara de osso cai no palco. Alguém sobe para buscá-la — e quando ergue a cabeça, não tem rosto nenhum.', defeat: 'Fique com ele. Eu tenho outros.' });
    return Object.assign(base, { name: 'Sóris', title: 'A Guardiã do Meio-Dia', creature: null, origin: 'humano', place: 'road', biome: R.land, sub: 'brasa', linNodes: ['br_1', 'br_2', 'br_3'],
      weapon: `w_staff_${tier}`, body: `b_light_${tier}`, profile: { for: 2, agi: 3, def: 2, pre: 3, int: 6, sor: 1 }, skills: ['b_flare', 'b_crown', 'fireball', 'mend'], ai: 'mago',
      phases: [{ at: 0.5, banner: 'O SOL DESCE', sub: 'A Guardiã vira fogo: Coroa de Brasa e o chão em volta queima você', apply: { self: [{ id: 'fury', turns: 3 }], barrier: 0.12, foe: [{ id: 'burn', turns: 3, power: 0.04 }] } }],
      look: { sex: 'f', skin: '#d8a47a', hair: '#e0503a', tint: '#8a2a1a', plume: '#f0a868', hairStyle: 5, beard: 0, scale: 1.04, eyes: 'ember' },
      intro: 'O sol do meio-dia bate no disco de cobre e desce como uma coluna no altar. De dentro do fogo sai uma mulher de cabelo em brasa.', defeat: 'Leve o sol. Ele pesa.' });
  };
  /** Vencer o guardião: paga o custo, desperta a vertente (+2 pontos para os nós) e muda o olhar. */
  Game.grantSub = function (state, id) {
    const S = D.subs[id], hero = state.hero; if (!S || hero.sub || !S.from.includes(hero.lineage)) return false;
    for (const m in S.cost) hero.mats[m] = Math.max(0, (hero.mats[m] || 0) - S.cost[m]);
    for (const m in hero.mats) if (!hero.mats[m]) delete hero.mats[m];
    hero.sub = id; hero.linPoints = (hero.linPoints || 0) + 2; if (id === 'juramentado' && !hero.vow) hero.vow = 'recuo';
    Game.subLook(hero); return true;
  };
  /** Largar a vertente (renunciar à linhagem leva junto): os pontos dos nós voltam e as técnicas saem da barra. */
  Game.dropSub = function (hero) {
    if (!hero.sub) return false; const S = D.subs[hero.sub];
    const mine = hero.linNodes.filter(id => D.linNodes[id] && D.linNodes[id].sub === hero.sub);
    for (const id of mine) hero.linPoints += D.linNodes[id].cost;
    const gone = new Set(mine.map(id => D.linNodes[id].skill).filter(Boolean));
    hero.loadout = hero.loadout.filter(s => !gone.has(s)); hero.linNodes = hero.linNodes.filter(id => !mine.includes(id));
    hero.sub = null; delete hero.vow; Game.subLook(hero); void S; return true;
  };
  /** O olhar (e a pele do Morto-Vivo) acompanham a vertente. A pele original fica guardada para voltar. */
  Game.subLook = function (hero) {
    const S = hero.sub ? D.subs[hero.sub] : null, L = hero.look;
    if (S && S.eyes) L.subEyes = S.eyes; else delete L.subEyes;
    if (S && S.skin) { if (!L.skinBase) L.skinBase = L.skin; L.skin = S.skin; } else if (L.skinBase) { L.skin = L.skinBase; delete L.skinBase; }
  };
  /** Experiência a mais por vitória (o voto do Juramentado paga 20%). */
  Game.subXpMul = hero => (hero.sub === 'juramentado' && D.vows[hero.vow] ? 1.2 : 1);

  /** Save: vertente, voto. Os nós já passam pela limpeza dos nós de linhagem (src/game/progression.js). */
  Game.sanitizeSub = function (out, h) {
    out.sub = typeof h.sub === 'string' && D.subs[h.sub] && out.lineage && D.subs[h.sub].from.includes(out.lineage) ? h.sub : null;
    if (out.sub === 'juramentado') out.vow = D.vows[h.vow] ? h.vow : 'recuo';
    out.fx = Array.isArray(h.fx) ? h.fx.filter(x => x && D.fx && D.fx[x.id] && Number.isInteger(x.n) && x.n > 0).map(x => ({ id: x.id, n: clamp(x.n, 1, 5) })).slice(0, 6) : [];
    out.bounty = Number.isInteger(h.bounty) ? clamp(h.bounty, 0, 3) : 0;
    // a pele de antes do Morto-Vivo volta se a vertente cair; o olhar é refeito a partir da vertente (o save guarda só o id)
    const lk = h.look || {}; if (out.sub && typeof lk.skinBase === 'string' && /^#[0-9a-f]{6}$/i.test(lk.skinBase)) out.look.skinBase = lk.skinBase;
    Game.subLook(out);
  };
})(typeof window !== 'undefined' ? window : globalThis);
