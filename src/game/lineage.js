/* Linhagens — o sangue ou a fé que o gladiador escolhe carregar. Puro (roda no Node).
 * Uma linhagem por herói. Despertar pede um rito (Essências Vampíricas + vencer o guardião da linhagem). Depois dele:
 *  - um dom fixo (o que a linhagem É: Sede para o Sangue, Luz Interior para a Vigília) e as fraquezas que vêm com ele;
 *  - uma rede de 6 nós (não uma fila): cada nó pede UM dos nós ligados antes dele, então há mais de um caminho até o último,
 *    e os pontos (2 ao despertar, +1 por nível depois) não dão para tudo cedo — a ordem é uma escolha.
 * Cada nó tem um verbo próprio (pagar vida por fúria, roubar mana, cegar, apagar proteções, enganar a morte...), nunca só +x%.
 * As regras de combate seguem o formato das regras de item (ganchos chamados por src/game/combat.js). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES;
  const has = (f, id) => !!f.status[id];
  const knows = (f, id) => !!(f.linNodes && f.linNodes.includes(id));

  // ---------- estados novos ----------
  D.statuses.blind = { name: 'Cegueira', icon: 'eye', kind: 'bad', stack: 1, desc: 'Ofuscado: −35 de precisão.' };
  D.statuses.ward = { name: 'Santuário', icon: 'sun', kind: 'good', stack: 1, desc: 'Nenhum estado ruim pega enquanto dura.' };

  // ---------- habilidades das linhagens (campos genéricos lidos por combat.js: hpCost, mpGain, mpSteal, dispel, cleanse) ----------
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], lineage: true }, o); };
  sk('v_pact', { name: 'Pacto de Sangue', icon: 'drop', kind: 'buff', cost: {}, cd: 5, hpCost: 0.12, mpGain: 20, self: [{ id: 'fury', turns: 3 }],
    desc: 'Paga 12% da vida (nunca mata): Fúria por 3 turnos e +20 de mana.' });
  sk('v_swarm', { name: 'Revoada', icon: 'bat', cost: { mp: 8 }, cd: 3, range: [2, 5], mult: 0.38, hits: 3, mpSteal: 4,
    desc: 'Três morcegos de 2 a 5 casas. Cada um que acerta rouba 4 de mana.' });
  sk('l_smite', { name: 'Castigo', icon: 'sun', cost: { mp: 8 }, cd: 3, range: [1, 3], mult: 1.1, dispel: true,
    desc: 'Golpe de luz de 1 a 3 casas que apaga Barreira, Fúria, Evasão e Santuário do alvo.' });
  sk('l_ward', { name: 'Santuário', icon: 'sun', kind: 'buff', cost: { mp: 10 }, cd: 5, cleanse: true, self: [{ id: 'ward', turns: 2 }],
    desc: 'Limpa seus estados ruins e, por 2 turnos, nenhum novo pega.' });
  sk('l_blind', { name: 'Luz Cegante', icon: 'eye', cost: { mp: 8 }, cd: 4, range: [1, 4], mult: 0.5, status: [{ id: 'blind', ch: 100, turns: 2 }],
    desc: 'Um clarão de 1 a 4 casas: o alvo fica cego por 2 turnos (−35 de precisão).' });

  // ---------- as linhagens ----------
  // col/row: posição do nó na rede (4 colunas x 3 linhas); req: basta UM destes nós aprendido (vazio = começo da rede)
  D.lineages = {
    sangue: { id: 'sangue', name: 'Sangue Antigo', icon: 'bat', color: '#d23a4e', creature: 'vampiro', time: 'night', cost: { ess_vamp: 8 },
      oath: 'Beber da noite: viver do sangue de quem você fere.',
      gift: { name: 'Sede', icon: 'drop', text: 'Cada golpe que acerta cura 8% do dano. Seus olhos ficam vermelhos.' },
      flaw: 'Como todo vampiro, sofre +25% de dano sagrado e de fogo.',
      rite: { title: 'Ritual de Sangue', when: 'Só à noite (20h–6h).', text: 'O arcanista acende oito velas negras com as suas Essências. Quem atende é o Conde. Vença e o sangue dele passa a ser o seu.',
        tip: 'Ele se cura a cada mordida e some em névoa com pouca vida: bata forte e rápido; fogo e sagrado doem nele.' },
      nodes: [
        { id: 'sg_1', col: 0, row: 1, cost: 1, req: [], name: 'Presas', icon: 'fang', skill: 'v_bite' },
        { id: 'sg_2', col: 1, row: 0, cost: 1, req: ['sg_1'], name: 'Pacto de Sangue', icon: 'drop', skill: 'v_pact' },
        { id: 'sg_3', col: 1, row: 2, cost: 1, req: ['sg_1'], name: 'Névoa', icon: 'moon', desc: 'Uma vez por luta, abaixo de 25% de vida, vira névoa: esquiva tudo por 2 turnos.' },
        { id: 'sg_4', col: 2, row: 0, cost: 2, req: ['sg_2', 'sg_3'], name: 'Revoada', icon: 'bat', skill: 'v_swarm' },
        { id: 'sg_5', col: 2, row: 2, cost: 2, req: ['sg_2', 'sg_3'], name: 'Carne da Noite', icon: 'heart', desc: 'À noite, recupera 4% da vida no começo de cada turno seu.' },
        { id: 'sg_6', col: 3, row: 1, cost: 3, req: ['sg_4', 'sg_5'], name: 'Senhor da Noite', icon: 'crown', desc: 'À noite, a Sede dobra (16%) e seus golpes causam +15%. De dia, nada muda.' } ] },
    luz: { id: 'luz', name: 'Vigília', icon: 'sun', color: '#f2c94c', creature: 'luz', time: 'day', cost: { ess_vamp: 8 },
      oath: 'Purificar a noite: cada essência vira uma promessa de luz.',
      gift: { name: 'Luz Interior', icon: 'sun', text: 'Seus golpes contam como sagrados: +25% contra vampiros e outras criaturas fracas à luz. Uma auréola acompanha você.' },
      flaw: 'Sofre +25% de dano profano (Pacto Sombrio).',
      rite: { title: 'Vigília', when: 'Só de dia (6h–20h).', text: 'O arcanista purifica oito Essências numa bacia de prata. A luz que sobe toma forma: um anjo que testa quem pede a Vigília.',
        tip: 'Ela cega, apaga suas proteções e se cura: quem depende de precisão sofre; guarde nos turnos de cegueira.' },
      nodes: [
        { id: 'lz_1', col: 0, row: 1, cost: 1, req: [], name: 'Castigo', icon: 'sun', skill: 'l_smite' },
        { id: 'lz_2', col: 1, row: 0, cost: 1, req: ['lz_1'], name: 'Santuário', icon: 'barrier', skill: 'l_ward' },
        { id: 'lz_3', col: 1, row: 2, cost: 1, req: ['lz_1'], name: 'Vigília', icon: 'guard', desc: 'Guardar cura 6% da vida.' },
        { id: 'lz_4', col: 2, row: 0, cost: 2, req: ['lz_2', 'lz_3'], name: 'Luz Cegante', icon: 'eye', skill: 'l_blind' },
        { id: 'lz_5', col: 2, row: 2, cost: 2, req: ['lz_2', 'lz_3'], name: 'Mártir', icon: 'heart', desc: 'Uma vez por luta, um golpe que mataria deixa você com 1 de vida e cura 15%.' },
        { id: 'lz_6', col: 3, row: 1, cost: 3, req: ['lz_4', 'lz_5'], name: 'Anjo Guardião', icon: 'star', desc: 'A cada 3 turnos seus, um anjo golpeia o oponente de onde ele estiver (nunca erra).' } ] },
  };
  D.lineageOrder = ['sangue', 'luz'];
  D.linNodes = {}; for (const id in D.lineages) for (const n of D.lineages[id].nodes) { n.lineage = id; D.linNodes[n.id] = n; }
  /** Outras linhagens (Natureza e Sombras, src/game/forest.js) entram pelo mesmo caminho: tabela, ordem e mapa de nós. */
  Game.registerLineage = function (L) { D.lineages[L.id] = L; if (!D.lineageOrder.includes(L.id)) D.lineageOrder.push(L.id); for (const n of L.nodes) { n.lineage = L.id; D.linNodes[n.id] = n; } };
  /** "8 Essências Vampíricas", "1 Seiva Ancestral": o nome do material no plural quando precisa. */
  Game.matLabel = (m, n) => `${n} ${n > 1 ? D.mats[m].plural || D.mats[m].name : D.mats[m].name}`;
  D.weakness.luz = D.weakness.luz || ['profano'];
  D.mats.lagrima.desc = 'Uma gota de luz que não se apaga. Quem fez a Vigília recebe uma a cada vampiro vencido.';
  /** Linhas para a página Vampiros do guia: onde a Essência é gasta. */
  D.lineageUses = mat => D.lineageOrder.filter(id => D.lineages[id].cost[mat]).map(id => { const L = D.lineages[id]; return { icon: L.icon, name: L.rite.title, text: `Despertar ${L.name} pede ${Game.matLabel(mat, L.cost[mat])} (página Linhagens).` }; });

  // ---------- regras de combate (uma por linhagem; os nós ligam partes dela) ----------
  RULES.ln_sangue = { name: 'Sede', lineage: 'sangue', desc: () => D.lineages.sangue.gift.text,
    onHit(c) { if (c.dmg > 0 && c.f.hp > 0) { const pct = knows(c.f, 'sg_6') && c.B.night ? 0.16 : 0.08; c.B.heal(c.f, Math.max(1, Math.round(c.dmg * pct)), 'sede'); } },
    modDamage(c) { return knows(c.f, 'sg_6') && c.B.night ? 1.15 : 1; },
    onLowHp(c) {
      if (!knows(c.f, 'sg_3') || c.f.flags.mist) return; c.f.flags.mist = true;
      c.B.emit({ t: 'ench', id: 'nevoa', side: c.f.side }); c.B.addStatus(c.f, 'evade', 2, { src: c.f }); c.B.text(c.f.side, 'Névoa!', 'moon');
    },
    onTurn(c) { if (knows(c.f, 'sg_5') && c.B.night && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.04)), 'noite'); } };

  RULES.ln_luz = { name: 'Luz Interior', lineage: 'luz', desc: () => D.lineages.luz.gift.text,
    // golpes sagrados: o mesmo +25% da Bênção Solar contra quem é fraco à luz (sem somar duas vezes se a arma já for sagrada)
    modDamage(c) {
      if (c.f.enchant === 'sagrado' || !(c.t.d.weak && c.t.d.weak.includes('sagrado'))) return 1;
      if (!c.f.flags.weakShown_sagrado) { c.f.flags.weakShown_sagrado = true; c.B.text(c.t.side, 'Fraqueza!', 'bolt'); }
      return 1.25;
    },
    onGuard(c) { if (knows(c.f, 'lz_3') && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.06)), 'vigilia'); },
    onLethal(c) { if (!knows(c.f, 'lz_5') || c.f.flags.martyr) return 0; c.f.flags.martyr = true; return Math.max(2, Math.round(c.f.d.hpMax * 0.15)); },
    onTurn(c) {
      if (!knows(c.f, 'lz_6')) return; c.f.flags.angel = (c.f.flags.angel || 0) + 1;
      if (c.f.flags.angel % 3 === 0 && c.t.hp > 0) { c.B.emit({ t: 'ench', id: 'anjo', side: c.f.side, dst: c.t.side }); c.B.freeStrike(c.f, c.t, 0.7, 'anjo'); }
    } };

  // ---------- os guardiões dos ritos (chefes) ----------
  Game.RITE_LEVEL = 8;
  Game.riteFoe = function (state, linId) {
    const hero = state.hero, L = D.lineages[linId]; if (!L) return null;
    // um nível acima, mas com o equipamento da faixa do HERÓI (nível +2 cruzava a faixa: no 5 era impossível, do 10 em diante fácil);
    // vida e dano sobem com o nível na mesma rampa dos duelos, entre o Normal e o Difícil (medido: tests de bots no spec §4.14)
    const level = Math.min(Game.MAX_LEVEL, hero.level + 1), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    // o rito tem lugar próprio (src/render/arena.js): a cripta das oito velas para o Sangue, o templo da bacia de prata para a Luz
    const base = { id: 'rite_' + linId, quick: true, champion: true, grant: linId, cost: L.cost, league: tier, level, reward: null, quickGold: 1.6, quickXp: 1.4, offhand: null,
      place: linId === 'sangue' ? 'crypt' : 'temple',
      hpMul: +(1 + (linId === 'luz' ? 0.5 : 0.25) * ramp).toFixed(2), dmgMul: +(1 + (linId === 'luz' ? 0.4 : 0.2) * ramp).toFixed(2) };
    if (linId === 'sangue') return Object.assign(base, { name: 'Conde Valdric', title: 'O Primeiro Sangue', creature: 'vampiro', night: false, origin: 'humano',
      weapon: `w_sword_${tier}`, body: `b_medium_${tier}`, head: null, profile: { for: 4, agi: 4, def: 2, pre: 3, int: 2, sor: 1 },
      skills: ['v_bite', 'v_swarm', 'v_pact', 'power_strike'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'MIL MORCEGOS', sub: 'O Conde se desfaz em asas: esquiva o próximo golpe e volta com fúria', apply: { self: [{ id: 'evade', turns: 1 }, { id: 'fury', turns: 3 }], skillCd: 0 } }],
      look: { sex: 'm', skin: '#dcd3e0', hair: '#0e0a10', tint: '#3a0a18', plume: '#b0102a', hairStyle: 2, beard: 0, scale: 1.08, vamp: true },
      intro: 'As oito velas da cripta se apagam ao mesmo tempo e voltam a arder vermelhas. Um homem de capa vinho já estava ali antes de você.', defeat: 'Então é você quem herda a noite...' });
    return Object.assign(base, { name: 'Seraphiel', title: 'Anjo da Vigília', creature: 'luz', origin: 'elfo',
      weapon: `w_spear_${tier}`, body: `b_light_${tier}`, head: null, profile: { for: 3, agi: 3, def: 3, pre: 3, int: 3, sor: 1 },
      skills: ['l_smite', 'l_blind', 'l_ward', 'mend'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'ASAS ABERTAS', sub: 'Seraphiel se cerca de luz: barreira e Santuário', apply: { self: [{ id: 'ward', turns: 2 }], barrier: 0.18 } }],
      look: { sex: 'f', skin: '#f3e6d6', hair: '#f6eed0', tint: '#e9e2cf', plume: '#f2c94c', hairStyle: 4, beard: 0, scale: 1.06, halo: true },
      intro: 'A luz da bacia sobe e ganha asas. Ela não tem raiva — só quer saber se você aguenta.', defeat: 'Vigie bem, então. A noite é longa.' });
  };

  // ---------- estado do herói ----------
  /** Pode começar o rito agora? { ok, why } (why em português, para o botão desabilitado). */
  Game.canStartRite = function (state, linId) {
    const hero = state.hero, L = D.lineages[linId]; if (!L) return { ok: false, why: 'Linhagem desconhecida' };
    if (hero.lineage) return { ok: false, why: hero.lineage === linId ? 'Você já carrega esta linhagem.' : `Você já carrega ${D.lineages[hero.lineage].name}.` };
    if (hero.level < Game.RITE_LEVEL) return { ok: false, why: `O rito pede nível ${Game.RITE_LEVEL}.` };
    for (const m in L.cost) { const miss = L.cost[m] - (hero.mats[m] || 0); if (miss > 0) return { ok: false, why: `${miss > 1 ? 'Faltam' : 'Falta'} ${Game.matLabel(m, miss)}.` }; }
    const night = Game.nightKey(state) !== null;
    if (L.time === 'night' && !night) return { ok: false, why: 'O ritual só funciona à noite (20h–6h).' };
    if (L.time === 'day' && night) return { ok: false, why: 'A Vigília só pode começar de dia (6h–20h).' };
    return { ok: true };
  };
  /** Vencer o guardião: paga o custo, desperta a linhagem e dá os 2 primeiros pontos. */
  Game.grantLineage = function (state, linId, o = {}) {
    const hero = state.hero, L = D.lineages[linId]; if (!L || hero.lineage) return false;
    if (!o.paid) for (const m in L.cost) hero.mats[m] = Math.max(0, (hero.mats[m] || 0) - L.cost[m]);     // o Coração da Floresta cobra antes da escolha
    for (const m in hero.mats) if (!hero.mats[m]) delete hero.mats[m];
    hero.lineage = linId; hero.linPoints = (hero.linPoints || 0) + 2; hero.linNodes = [];
    Game.lineageLook(hero); return true;
  };
  /** Renunciar: a linhagem some, os pontos gastos voltam (para uma linhagem futura) e as habilidades saem da barra. */
  Game.renounceLineage = function (hero) {
    if (!hero.lineage) return false;
    if (hero.sub && Game.dropSub) Game.dropSub(hero);            // a vertente brota da linhagem: sem ela, cai junto
    for (const id of hero.linNodes) { const n = D.linNodes[id]; if (n) hero.linPoints += n.cost; }
    const gone = new Set(hero.linNodes.map(id => D.linNodes[id] && D.linNodes[id].skill).filter(Boolean));
    hero.loadout = hero.loadout.filter(s => !gone.has(s)); hero.lineage = null; hero.linNodes = []; Game.lineageLook(hero); return true;
  };
  /** A aparência acompanha a linhagem (olhos de brasa ou auréola). Guardado no look para a praça, o inventário e o combate. */
  const LOOK_OF = { sangue: 'vamp', luz: 'halo', natureza: 'leaf', sombras: 'shade' };
  Game.lineageLook = function (hero) { for (const id in LOOK_OF) { const k = LOOK_OF[id]; if (hero.lineage === id) hero.look[k] = true; else delete hero.look[k]; } };

  Game.linNodeState = function (hero, id) {
    // nó de vertente (src/game/sublineages.js): pede a vertente desperta, não a linhagem
    const n = D.linNodes[id]; if (!n || (n.sub ? n.sub !== hero.sub || !hero.sub : n.lineage !== hero.lineage)) return 'locked';
    if (hero.linNodes.includes(id)) return 'learned';
    if (n.req.length && !n.req.some(r => hero.linNodes.includes(r))) return 'locked';
    // árvore própria da vertente (Morto-Vivo): a coroa e os Pontos de Cova, que saem do nível (src/game/sublineages.js)
    if (n.sub && Game.subOwnPoints && Game.subOwnPoints(n.sub)) return Game.subNodeLock(hero, n) ? 'locked' : Game.subLeft(hero) >= n.cost ? 'available' : 'poor';
    return (hero.linPoints || 0) >= n.cost ? 'available' : 'poor';
  };
  Game.learnLinNode = function (hero, id) {
    if (Game.linNodeState(hero, id) !== 'available') return false; const n = D.linNodes[id];
    if (!(n.sub && Game.subOwnPoints && Game.subOwnPoints(n.sub))) hero.linPoints -= n.cost;     // Pontos de Cova: nada a descontar
    hero.linNodes.push(id);
    if (n.skill && !hero.loadout.includes(n.skill) && hero.loadout.length < 6) hero.loadout.push(n.skill);
    return true;
  };
  /** Habilidades que a linhagem dá (entram em Game.knownSkills). */
  Game.lineageSkills = hero => (hero.lineage ? hero.linNodes.map(id => D.linNodes[id]).filter(n => n && (n.sub ? n.sub === hero.sub : n.lineage === hero.lineage) && n.skill).map(n => n.skill) : []);
})(typeof window !== 'undefined' ? window : globalThis);
