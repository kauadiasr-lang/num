/* Linhagens — o sangue ou a fé que o gladiador escolhe carregar. Puro (roda no Node).
 * Uma linhagem por herói. Despertar pede um rito (Essências Vampíricas + vencer o guardião da linhagem). Depois dele:
 *  - um dom fixo (o que a linhagem É: Sede para o Sangue, Luz Interior para a Vigília) e as fraquezas que vêm com ele;
 *  - uma rede de nós (não uma fila): cada nó pede UM dos nós ligados antes dele. Sangue, Natureza e Sombras têm 6 nós pagos com
 *    pontos de linhagem (2 ao despertar, +1 por nível). A Vigília tem árvore própria, com três caminhos e Pontos de Vigília, que
 *    dão para uns dois caminhos: a escolha do caminho é o que diferencia um vigia do outro.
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
  D.statuses.lit = { name: 'Alumiado', icon: 'eye', kind: 'bad', stack: 1, desc: 'Marcado pela aurora: recebe +15% de dano de quem marcou e não se esconde dele (Evasão, Véu e Imagem Espelhada falham).' };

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
  // Chama (Vigília): `flame` é o mínimo para usar; com `flameAll` a técnica queima a Chama inteira e cresce por ponto queimado
  sk('l_mark', { name: 'Marca da Aurora', icon: 'eye', cost: { mp: 6 }, cd: 3, range: [1, 4], mult: 1.2, status: [{ id: 'lit', ch: 100, turns: 3 }],
    desc: 'Um risco de luz de 1 a 4 casas que deixa o alvo Alumiado por 3 turnos: +15% de dano seu nele, e ele não se esconde.' });
  sk('l_lance', { name: 'Lança Solar', icon: 'javelin', cost: { mp: 8 }, cd: 3, range: [1, 6], mult: 0.7, flame: 2, flameAll: 0.4, ignoresGuard: true, accBonus: 15,
    desc: 'Pede 2 de Chama e queima toda ela: um raio de 1 a 6 casas, dano ×0,7 mais ×0,4 por Chama, que passa pela Guarda.' });
  sk('l_dawn', { name: 'Amanhecer', icon: 'sun', cost: { mp: 12 }, cd: 99, range: [1, 9], mult: 2.2, flame: 4, dispel: true, dawn: true, status: [{ id: 'blind', ch: 100, turns: 2 }],
    desc: 'Pede 4 de Chama. O dia nasce na arena: a noite e a lua perdem a força, as proteções do alvo somem, ele fica cego 2 turnos, criatura sombria fica atordoada e você causa +20% até o fim. Uma vez por luta.' });
  sk('l_candle', { name: 'Acender Vela', icon: 'flame', kind: 'candle', cost: { mp: 8 }, cd: 5, flame: 1,
    desc: 'Gasta 1 de Chama e deixa uma vela na sua casa por 4 turnos. Ao lado dela você cura 4% por turno, e criatura sombria perto dela perde 5%.' });
  sk('l_beacon', { name: 'Farol', icon: 'sun', cost: { mp: 10 }, cd: 5, range: [2, 6], mult: 0.5, flame: 2, silences: true, status: [{ id: 'silence', ch: 100, turns: 2 }],
    desc: 'Gasta 2 de Chama. Um facho de 2 a 6 casas que cala o alvo por 2 turnos: nenhuma técnica, só golpes comuns.' });

  // ---------- as linhagens ----------
  // col/row: posição do nó na rede (4 colunas x 3 linhas); req: basta UM destes nós aprendido (vazio = começo da rede)
  D.lineages = {
    sangue: { id: 'sangue', name: 'Sangue Antigo', icon: 'bat', color: '#d23a4e', creature: 'vampiro', time: 'night', cost: { ess_vamp: 8 },
      oath: 'Beber da noite: viver do sangue de quem você fere.',
      gift: { name: 'Sede', icon: 'drop', text: 'Cada golpe que acerta cura 8% do dano. Seus olhos ficam vermelhos.' },
      flaw: 'Como todo vampiro, sofre +25% de dano sagrado e de fogo, e não bebe poção de cura comum: só a Poção de Essência, da alquimia avançada.',
      rite: { title: 'Ritual de Sangue', when: 'Só à noite (20h–6h).', text: 'O arcanista acende oito velas negras com as suas Essências. Quem atende é o Conde. Vença e o sangue dele passa a ser o seu.',
        tip: 'Ele se cura a cada mordida e some em névoa com pouca vida: bata forte e rápido; fogo e sagrado doem nele.' },
      nodes: [
        { id: 'sg_1', col: 0, row: 1, cost: 1, req: [], name: 'Presas', icon: 'fang', skill: 'v_bite' },
        { id: 'sg_2', col: 1, row: 0, cost: 1, req: ['sg_1'], name: 'Pacto de Sangue', icon: 'drop', skill: 'v_pact' },
        { id: 'sg_3', col: 1, row: 2, cost: 1, req: ['sg_1'], name: 'Névoa', icon: 'moon', desc: 'Uma vez por luta, abaixo de 25% de vida, vira névoa: esquiva tudo por 2 turnos.' },
        { id: 'sg_4', col: 2, row: 0, cost: 2, req: ['sg_2', 'sg_3'], name: 'Revoada', icon: 'bat', skill: 'v_swarm' },
        { id: 'sg_5', col: 2, row: 2, cost: 2, req: ['sg_2', 'sg_3'], name: 'Carne da Noite', icon: 'heart', desc: 'À noite, recupera 4% da vida no começo de cada turno seu.' },
        { id: 'sg_6', col: 3, row: 1, cost: 3, req: ['sg_4', 'sg_5'], name: 'Senhor da Noite', icon: 'crown', desc: 'À noite, a Sede dobra (16%) e seus golpes causam +15%. De dia, nada muda.' } ] },
    luz: { id: 'luz', name: 'Vigília', icon: 'sun', color: '#f2c94c', creature: 'luz', time: 'any', cost: { ess_vamp: 8 },
      oath: 'Purificar a noite: cada essência vira uma promessa de luz.',
      gift: { name: 'Luz Interior', icon: 'sun', text: 'Golpes sagrados: +25% contra criaturas fracas à luz. A Chama acende quando você guarda ou apanha (até 5; até 8 com o Cálice de Seraphiel): cada uma dá +3% de dano e −3% do dano que você leva.' },
      flaw: 'Sofre +25% de dano profano (Pacto Sombrio).',
      rite: { title: 'Vigília', when: 'Começa ao anoitecer.', text: 'O arcanista acende uma chama com oito Essências. Guarde-a até o sol nascer: três sombras virão apagá-la, e no amanhecer um anjo testa quem sobrou.',
        tip: 'Quando a sombra puxar o ar, Guarde. A sua vida passa de uma luta para a outra (+20% entre elas).' },
      // árvore própria: 3 pontos ao despertar e +1 a cada 5 níveis (nível 32: 7, um caminho com a coroa; 75: 16, cerca de dois)
      points: { name: 'Pontos de Vigília', base: 3, from: 8, every: 5, crownAt: 6, bonus: 'vigilBonus', respec: { lagrima: 3 }, respecName: 'Reacender' },
      rows: ['Aurora (ataque)', 'Vela (defesa)', 'Lanterna (controle)'],
      nodes: [
        { id: 'lz_1', col: 0, row: 1, cost: 1, req: [], name: 'Castigo', icon: 'sun', skill: 'l_smite' },
        { id: 'lz_a1', col: 1, row: 0, cost: 1, req: ['lz_1'], name: 'Marca da Aurora', icon: 'eye', skill: 'l_mark' },
        { id: 'lz_a2', col: 2, row: 0, cost: 2, req: ['lz_a1'], name: 'Lança Solar', icon: 'javelin', skill: 'l_lance' },
        { id: 'lz_a3', col: 3, row: 0, cost: 2, req: ['lz_a2', 'lz_v2'], name: 'Meio-Dia', icon: 'flame', desc: 'Golpes que acertam um alvo Alumiado acendem 1 de Chama e têm 30% de queimar.' },
        { id: 'lz_ac', col: 4, row: 0, cost: 3, req: ['lz_a3'], crown: true, name: 'Amanhecer', icon: 'crown', skill: 'l_dawn' },
        { id: 'lz_v1', col: 1, row: 1, cost: 1, req: ['lz_1'], name: 'Vigília', icon: 'guard', desc: 'Guardar cura 3% da vida e acende 1 de Chama a mais.' },
        { id: 'lz_v2', col: 2, row: 1, cost: 2, req: ['lz_v1'], name: 'Acender Vela', icon: 'flame', skill: 'l_candle' },
        { id: 'lz_v3', col: 3, row: 1, cost: 2, req: ['lz_v2', 'lz_l2'], name: 'Santuário', icon: 'barrier', skill: 'l_ward' },
        { id: 'lz_vc', col: 4, row: 1, cost: 3, req: ['lz_v3'], crown: true, name: 'Último Vigia', icon: 'crown', desc: 'Uma vez por luta, o golpe que mataria deixa você de pé com 10% da vida e enche a Chama.' },
        { id: 'lz_l1', col: 1, row: 2, cost: 1, req: ['lz_1'], name: 'Luz Cegante', icon: 'eye', skill: 'l_blind' },
        { id: 'lz_l2', col: 2, row: 2, cost: 2, req: ['lz_l1'], name: 'Olhos da Vigília', icon: 'search', desc: 'Você vê o que o oponente pretende fazer antes de agir, e golpes avisados tiram 20% menos.' },
        { id: 'lz_l3', col: 3, row: 2, cost: 2, req: ['lz_l2'], name: 'Farol', icon: 'sun', skill: 'l_beacon' },
        { id: 'lz_lc', col: 4, row: 2, cost: 3, req: ['lz_l3'], crown: true, name: 'Anjo Guardião', icon: 'star', desc: 'Um anjo anda ao seu lado e, a cada 3 turnos seus, golpeia o oponente de onde ele estiver (nunca erra).' } ] },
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

  // criaturas sombrias (vampiros, mortos, seres das sombras, lobisomens): o que a vela queima, o amanhecer atordoa e o Presente
  // do Poupador não deixa poupar. Gente com a linhagem do Sangue ou das Sombras conta: carrega a mesma coisa por dentro.
  const DARK = new Set(['vampiro', 'sombra', 'morto', 'carnical', 'afogado', 'corrompido', 'lobo']);
  Game.isDark = f => !!f && (DARK.has(f.creature) || f.lineage === 'sangue' || f.lineage === 'sombras' || f.sub === 'zumbi' || f.sub === 'fera');

  // a Chama é do vigia que tem árvore: o rival da Luz (só o dom, sem nós) continua como sempre foi calibrado
  const tends = f => f.side === 'p' || !!(f.linNodes && f.linNodes.length);
  const glow = (c, n) => { if (c.f.flameMax) c.B.addFlame(c.f, n); };
  RULES.ln_luz = { name: 'Luz Interior', lineage: 'luz', desc: () => D.lineages.luz.gift.text,
    onStart(c) { if (!tends(c.f)) return; c.f.flame = 0; c.f.flameMax = c.f.dawned ? Game.WRATH.FLAME : 5; glow(c, c.f.flags.pavio ? 3 : 1); c.f.flags.foresee = knows(c.f, 'lz_l2'); },   // pavio: Pavio Eterno (src/game/order.js)
    // golpes sagrados: o mesmo +25% da Bênção Solar contra quem é fraco à luz (sem somar duas vezes se a arma já for sagrada)
    modDamage(c) {
      const m = (1 + 0.03 * (c.f.flame || 0)) * (c.B.dawnSide === c.f.side ? 1.2 : 1);      // depois do Amanhecer o dia é do vigia
      if (c.f.enchant === 'sagrado' || !(c.t.d.weak && c.t.d.weak.includes('sagrado'))) return m;
      if (!c.f.flags.weakShown_sagrado) { c.f.flags.weakShown_sagrado = true; c.B.text(c.t.side, 'Fraqueza!', 'bolt'); }
      return m * 1.25;
    },
    onGuard(c) { const v = knows(c.f, 'lz_v1'); glow(c, v ? 2 : 1); if (v && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.03)), 'vigilia'); },
    // aguentar golpe acende uma vez por rodada (três facadas seguidas não enchem a Chama sozinhas)
    onHurt(c) { if (c.f.flags.flameRound !== c.B.round) { c.f.flags.flameRound = c.B.round; glow(c, 1); } },
    onHit(c) {
      if (!knows(c.f, 'lz_a3') || c.dmg <= 0 || !c.t.status.lit) return;
      glow(c, 1); if (c.t.hp > 0 && c.B.rng.chance(0.3)) c.B.addStatus(c.t, 'burn', 2, { src: c.f, power: 0.03 });
    },
    onTakeHit(c) { return c.dmg * (1 - 0.03 * (c.f.flame || 0)) * (knows(c.f, 'lz_l2') && c.o && c.o.heavy ? 0.8 : 1); },
    onLethal(c) { if (!knows(c.f, 'lz_vc') || c.f.flags.martyr) return 0; c.f.flags.martyr = true; glow(c, c.f.flameMax || 5); return Math.max(2, Math.round(c.f.d.hpMax * 0.1)); },
    onTurn(c) {
      const B = c.B, f = c.f;
      for (const k of B.candles.filter(x => x.owner === f.side)) {
        if (Math.abs(f.pos - k.cell) <= 1 && f.hp < f.d.hpMax) B.heal(f, Math.max(1, Math.round(f.d.hpMax * 0.04)), 'vela');
        if (c.t.hp > 0 && Math.abs(c.t.pos - k.cell) <= 1 && Game.isDark(c.t)) B.dealDamage(f, c.t, Math.max(1, Math.round(c.t.d.hpMax * 0.05)), { dot: true, kind: 'vela' });
        if (B.over) return;
        if (--k.turns <= 0) { B.candles.splice(B.candles.indexOf(k), 1); B.emit({ t: 'candle', what: 'out', side: f.side, cell: k.cell }); }
      }
      if (!knows(f, 'lz_lc')) return; f.flags.angel = (f.flags.angel || 0) + 1;
      if (f.flags.angel % 3 === 0 && c.t.hp > 0) { B.emit({ t: 'ench', id: 'anjo', side: f.side, dst: c.t.side }); B.freeStrike(f, c.t, 0.4, 'anjo'); }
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
      // o Conde tem a Sede (src/game/signatures.js): um pouco menos de vida e dano para o rito não ficar mais duro de vencer
      hpMul: +((1 + (linId === 'luz' ? 0.5 : 0.25) * ramp) * (linId === 'luz' ? 1 : 0.94)).toFixed(2), dmgMul: +((1 + (linId === 'luz' ? 0.4 : 0.2) * ramp) * (linId === 'luz' ? 1 : 0.94)).toFixed(2) };
    if (linId === 'sangue') return Object.assign(base, { name: 'Conde Valdric', title: 'O Primeiro Sangue', creature: 'vampiro', night: false, origin: 'humano',
      weapon: `w_sword_${tier}`, body: `b_medium_${tier}`, head: null, profile: { for: 4, agi: 4, def: 2, pre: 3, int: 2, sor: 1 },
      skills: ['v_bite', 'v_swarm', 'v_pact', 'power_strike'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'MIL MORCEGOS', sub: 'O Conde se desfaz em asas: esquiva o próximo golpe e volta com as técnicas prontas', apply: { self: [{ id: 'evade', turns: 1 }], skillCd: 0 } }],
      look: { sex: 'm', skin: '#dcd3e0', hair: '#0e0a10', tint: '#3a0a18', plume: '#b0102a', hairStyle: 2, beard: 0, scale: 1.08, vamp: true },
      intro: 'As oito velas da cripta se apagam ao mesmo tempo e voltam a arder vermelhas. Um homem de capa vinho já estava ali antes de você.', defeat: 'Então é você quem herda a noite...' });
    return Object.assign(base, { name: 'Seraphiel', title: 'Anjo da Vigília', creature: 'luz', origin: 'elfo',
      weapon: `w_spear_${tier}`, body: `b_light_${tier}`, head: null, profile: { for: 3, agi: 3, def: 3, pre: 3, int: 3, sor: 1 },
      skills: ['l_smite', 'l_blind', 'l_ward', 'mend'], ai: 'duelista',
      phases: [{ at: 0.5, banner: 'ASAS ABERTAS', sub: 'Seraphiel se cerca de luz: barreira e Santuário', apply: { self: [{ id: 'ward', turns: 2 }], barrier: 0.18 } }],
      look: { sex: 'f', skin: '#f3e6d6', hair: '#f6eed0', tint: '#e9e2cf', plume: '#f2c94c', hairStyle: 28, beard: 0, scale: 1.02, angel: 'serafim' },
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
    for (const id of hero.linNodes) { const n = D.linNodes[id]; if (n && !Game.ownTreeOf(n)) hero.linPoints += n.cost; }   // pontos próprios: nada volta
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
    // árvore com pontos próprios (Vigília, Morto-Vivo): a coroa e os pontos, que saem do nível
    const T = Game.ownTreeOf(n);
    if (T) return Game.ownNodeLock(hero, n) ? 'locked' : Game.treeLeft(hero, T) >= n.cost ? 'available' : 'poor';
    return (hero.linPoints || 0) >= n.cost ? 'available' : 'poor';
  };
  Game.learnLinNode = function (hero, id) {
    if (Game.linNodeState(hero, id) !== 'available') return false; const n = D.linNodes[id];
    if (!Game.ownTreeOf(n)) hero.linPoints -= n.cost;     // árvore com pontos próprios: nada a descontar
    hero.linNodes.push(id);
    if (n.skill && !hero.loadout.includes(n.skill) && hero.loadout.length < 6) hero.loadout.push(n.skill);
    return true;
  };
  // ---------- árvores com pontos próprios ----------
  /** A tabela (linhagem ou vertente) que paga o nó com pontos próprios, ou null (pontos de linhagem). */
  Game.ownTreeOf = n => { if (!n) return null; const T = n.sub ? D.subs && D.subs[n.sub] : D.lineages[n.lineage]; return T && T.points ? T : null; };
  /** Pontos da árvore: os do nível (T.points) mais os bônus de feitos (hero.subBonus, hero.vigilBonus). */
  Game.treePoints = (hero, T) => { const P = T && T.points; return P ? P.base + Math.max(0, Math.floor((hero.level - P.from) / P.every)) + (hero[P.bonus || 'subBonus'] || 0) : 0; };
  Game.treeSpent = (hero, T) => (hero.linNodes || []).reduce((s, id) => { const x = D.linNodes[id]; return s + (x && Game.ownTreeOf(x) === T ? x.cost : 0); }, 0);
  /** O que sobra. Pode ser negativo num save antigo (nós aprendidos a preço de antes): os nós ficam, só não entra nó novo. */
  Game.treeLeft = (hero, T) => Game.treePoints(hero, T) - Game.treeSpent(hero, T);
  /** Por que o nó está fechado além do nó ligado: meia árvore (o Rei da Cova) ou a coroa (uma só, com `crownAt` gastos). null = livre. */
  Game.ownNodeLock = function (hero, n) {
    const T = Game.ownTreeOf(n); if (!T) return null; const P = T.points;
    if (P.halfFrom != null && n.col >= P.halfFrom && Game.subHalfWhy) { const why = Game.subHalfWhy(hero, n); if (why) return why; }
    if (!n.crown) return null;
    const other = (hero.linNodes || []).find(id => id !== n.id && D.linNodes[id] && Game.ownTreeOf(D.linNodes[id]) === T && D.linNodes[id].crown);
    if (other) return `Uma coroa só: você já tem ${D.linNodes[other].name}`;
    const spent = Game.treeSpent(hero, T); if (spent < P.crownAt) return `A coroa pede ${P.crownAt} pontos gastos na árvore (${spent}/${P.crownAt})`;
    return null;
  };
  /** Desaprender a árvore própria inteira (os pontos voltam) pelo preço P.respec. { ok, why } */
  Game.canRespec = function (hero, T) {
    const P = T && T.points; if (!P) return { ok: false, why: 'Esta árvore não tem pontos próprios.' };
    if (!Game.treeSpent(hero, T)) return { ok: false, why: 'Nenhum nó aprendido para desfazer.' };
    for (const m in P.respec) { const miss = P.respec[m] - ((hero.mats && hero.mats[m]) || 0); if (miss > 0) return { ok: false, why: `${miss > 1 ? 'Faltam' : 'Falta'} ${Game.matLabel(m, miss)}.` }; }
    return { ok: true };
  };
  Game.respec = function (hero, T) {
    if (!Game.canRespec(hero, T).ok) return false; const P = T.points;
    for (const m in P.respec) { hero.mats[m] -= P.respec[m]; if (hero.mats[m] <= 0) delete hero.mats[m]; }
    const mine = hero.linNodes.filter(id => D.linNodes[id] && Game.ownTreeOf(D.linNodes[id]) === T);
    const gone = new Set(mine.map(id => D.linNodes[id].skill).filter(Boolean));
    hero.loadout = hero.loadout.filter(x => !gone.has(x)); hero.linNodes = hero.linNodes.filter(id => !mine.includes(id)); return true;
  };

  // ---------- save v4 → v5: a árvore nova da Vigília ----------
  // A árvore de 6 nós saía dos pontos de linhagem. Os pontos pagos voltam (servem para a vertente) e os nós que não existem mais
  // saem; o Castigo continua aprendido (agora pago com Pontos de Vigília). `vigilNews` avisa o jogador uma vez na praça.
  const OLD_LUZ = { lz_1: 1, lz_2: 1, lz_3: 1, lz_4: 2, lz_5: 2, lz_6: 3 }, GONE_SKILLS = ['l_ward', 'l_blind'];
  Game.refundVigil = function (h) {
    if (!h || typeof h !== 'object' || h.lineage !== 'luz' || !Array.isArray(h.linNodes)) return 0;
    let n = 0; for (const id of new Set(h.linNodes)) n += OLD_LUZ[id] || 0;
    if (!n) return 0;
    h.linPoints = (Number.isFinite(+h.linPoints) ? +h.linPoints : 0) + n;
    h.linNodes = h.linNodes.filter(id => id === 'lz_1' || !OLD_LUZ[id]);
    if (Array.isArray(h.loadout)) h.loadout = h.loadout.filter(x => !GONE_SKILLS.includes(x));
    h.vigilNews = true; return n;
  };
  Game.migrateVigil = function (s) { if (s && typeof s === 'object') { Game.refundVigil(s.hero); s.v = 5; } return s; };
  if (AoB.Save && AoB.Save.MIGRATIONS) AoB.Save.MIGRATIONS[4] = Game.migrateVigil;

  /** Habilidades que a linhagem dá (entram em Game.knownSkills). */
  Game.lineageSkills = hero => (hero.lineage ? hero.linNodes.map(id => D.linNodes[id]).filter(n => n && (n.sub ? n.sub === hero.sub : n.lineage === hero.lineage) && n.skill).map(n => n.skill) : []);
})(typeof window !== 'undefined' ? window : globalThis);
