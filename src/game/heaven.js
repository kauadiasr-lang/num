/* O Céu e a imoralidade celestial. Puro (roda no Node: tests/verify.js); a cena mora em src/scenes/heaven.js.
 *
 * Pedido do jogador: "ao chegar lá, todos os anjos vão te atacar enquanto você caminha, a chance de piedade vai ser maior, e cada vez
 * que você matar um anjo você será marcado com 1 imoralidade celestial que apenas diminui se você poupar 5 seres diferentes, cada
 * nível de imoralidade aumenta a chance em 20% de um npc aleatório te atacar ou algum mercador não te vender nada naquele dia".
 *
 * Decisões daqui, e o porquê:
 *  - cinco anjos por dia, em três ofícios que pedem respostas diferentes: a Sentinela pune quem avança, a Espada da Aurora pune quem
 *    só bate (guardar carrega o golpe dela) e o Arqueiro voa e desce (quem não atira espera). Nenhum é "o mesmo com mais vida";
 *  - o anjo que chega a um quarto da vida ajoelha e para de lutar por dois turnos: a escolha entre poupar e matar aparece na luta,
 *    com o rosto do anjo na frente, e não num aviso depois. Se ninguém responde, ele se levanta e luta até o fim;
 *  - no Céu a chance de poupar vale o dobro (mercy, lido por Game.spareChance);
 *  - a sorte do dia é uma só, tirada da semente do mundo e do dia: recarregar o jogo não muda, e ela para no 4º nível (80%);
 *  - "5 seres diferentes" conta quem se poupou pelo nome, no mundo todo: poupar o mesmo rival cinco vezes vale um. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, { clamp } = AoB;

  const K = Game.HEAVEN = { ANGELS: 5, MERCY: 2, KNEEL: 0.25, KNEEL_TURNS: 2, MAX: 4, STEP: 0.2, CLEAN: 5, TEARS: 3, W: 5600, GATE: 5180, AIR: 2, GROUND: 3 };

  // ---------- os anjos ----------
  D.statuses.rendido = { name: 'De joelhos', icon: 'heart', kind: 'bad', stack: 1, desc: 'Pede piedade e não luta. Poupar tem o dobro da chance aqui. Se nada acontecer, ele se levanta.' };
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('an_dive', { name: 'Rasante', icon: 'wings', heavy: true, air: true, lands: true, dash: 9, range: [1, 9], mult: 1.35, selfAfter: [{ id: 'exposed', turns: 2 }],
    tell: 'Ele dobra as asas: vem num RASANTE!', desc: 'Desce do ar em cima de você. Guardar corta e faz ele cravar no chão: perde a vez, Exposto.' });
  sk('an_line', { name: 'Linha de Luz', icon: 'spear', heavy: true, cd: 3, range: [1, 3], mult: 1.6, tell: 'A ponta da lança acende: LINHA DE LUZ!', desc: 'Estocada avisada, até 3 casas.' });
  sk('an_judge', { name: 'Fio da Aurora', icon: 'sword', heavy: true, cd: 3, range: [1, 2], mult: 1.75, status: [{ id: 'burn', ch: 60, turns: 2, power: 0.025 }], tell: 'A espada sobe e o fio dela pega FOGO!', desc: 'Golpe avisado que pode queimar.' });

  // o joelho: vale para os três. Uma vez por luta, e quem está atordoado ou no ar cai ajoelhado também. O golpe que mataria de uma
  // vez (medido: um em cada três heróis de nível alto matava sem querer) deixa o anjo de joelhos com 1 de vida, e as feridas que ainda
  // pingam fecham: matar um anjo é sempre uma escolha, nunca um acidente. Pela mesma
  // razão, só o golpe dado na vez do herói mata: a resposta da guarda, um espinho ou uma ferida que pinga param em 1 de vida.
  const drip = Object.keys(D.statuses).filter(id => D.statuses[id].dot || ['bleed', 'burn', 'poison'].includes(id));
  const down = (B, f) => {
    f.flags.knelt = true; f.flags.kneltRound = B.round; f.charging = null; if (f.status.voo) B.removeStatus(f, 'voo'); for (const id of drip) if (f.status[id]) B.removeStatus(f, id);
    B.addStatus(f, 'rendido', K.KNEEL_TURNS + 1, { src: f }); B.emit({ t: 'kneel', side: f.side });
  };
  RULES.anjo_joelho = { name: 'Medo de cair', desc: () => `Com um quarto da vida, ou no golpe que o mataria, ajoelha e pede piedade por ${K.KNEEL_TURNS} turnos sem lutar. Se ninguém responder, levanta e luta até o fim.`,
    onTurn(c) { const f = c.f; if (!c.B.over && !f.flags.knelt && f.hp > 0 && f.hp / f.d.hpMax <= K.KNEEL) down(c.B, f); },
    onLethal(c) { const f = c.f; if (f.flags.knelt) return c.B.turnOf !== 'p' || f.flags.kneltRound === c.B.round ? 1 : 0; down(c.B, f); return 1; } };
  // Sentinela: a passagem é dela. Uma vez por rodada, quem ENTRA no alcance da lança leva um golpe de graça
  RULES.anjo_sentinela = { name: 'Passagem Guardada', desc: () => 'Quem avança para dentro do alcance da lança leva um golpe de graça (uma vez por rodada). Espere ela vir, ou entre no turno depois.',
    onFoeAdvance(c) {
      const { B, f } = c; if (B.over || f.status.stun || f.status.rendido || f.flags.guardPass === B.round || B.dist() > 3) return;
      f.flags.guardPass = B.round; B.text(f.side, 'Passagem guardada!', 'spear'); B.freeStrike(f, c.a, 0.6);
    } };
  // Espada da Aurora: o golpe que ela apara na guarda volta no próximo golpe dela
  RULES.anjo_espada = { name: 'Contra-luz', desc: () => 'Quando apara um golpe com a guarda, o próximo golpe dela causa 60% a mais. Quebre a guarda, ou espere.',
    onBlock(c) { if (c.f.flags.contra) return; c.f.flags.contra = true; c.B.text(c.f.side, 'Contra-luz', 'sun'); },
    modDamage(c) { if (!c.f.flags.contra) return 1; c.f.flags.contra = false; return 1.6; } };
  // Arqueiro: no ar duas voltas, um rasante, três no chão. O alcance (arco) é que atira lá de cima
  RULES.anjo_arqueiro = { name: 'Nas alturas', desc: () => 'Atira do ar, onde só quem também atira (ou arremessa, ou usa lança ou feitiço) alcança. Desce num rasante avisado e fica no chão por três turnos.',
    onStart(c) { c.B.addStatus(c.f, 'voo', 99, { src: c.f }); },
    onTurn(c) {
      const f = c.f; if (f.flags.knelt || f.status.stun) return;
      if (f.status.voo) { f.flags.air = (f.flags.air || 0) + 1; return; }
      f.flags.ground = (f.flags.ground || 0) + 1;
      if (f.flags.ground > K.GROUND && !f.charging) { c.B.addStatus(f, 'voo', 99, { src: f }); c.B.text(f.side, 'No ar!', 'wings'); }
    },
    onStatusIn(c) {
      if (c.id === 'voo') { c.f.flags.air = 0; c.f.flags.ground = 0; }
      if (c.id === 'stun' && c.f.status.voo && !(c.f.flags.stunImmune > 0)) { c.B.removeStatus(c.f, 'voo'); c.B.text(c.f.side, 'Derrubado!', 'stun'); }
      return false;
    } };

  D.angels = {
    lanca: { name: 'Sentinela', title: 'Guarda da Passagem', icon: 'spear', cls: 'spear', ai: 'cauteloso', rule: 'anjo_sentinela', skills: ['an_line', 'l_smite'], profile: { for: 3, agi: 2, def: 3, pre: 3, int: 1, sor: 0 }, body: 'light', hp: 1.25, dm: 1.15,
      names: ['Azel', 'Neriah', 'Tamiel', 'Orifa', 'Sariah', 'Baraquel', 'Remiel', 'Zadira'], lines: ['Ninguém passa com cheiro de cova.', 'Volte por onde subiu.', 'A passagem tem dono.'] },
    espada: { name: 'Espada da Aurora', title: 'Lâmina do Portão', icon: 'sword', cls: 'sword', ai: 'duelista', rule: 'anjo_espada', skills: ['an_judge', 'l_smite'], profile: { for: 4, agi: 2, def: 4, pre: 2, int: 1, sor: 0 }, body: 'heavy', hp: 1.35, dm: 1.2,
      names: ['Zuriel', 'Haniah', 'Cassiel', 'Ravael', 'Doria', 'Iofiel', 'Sofira', 'Nathanel'], lines: ['Suas asas têm osso. As minhas têm lei.', 'Seraphiel caiu. Eu não caio.', 'Erga a guarda. Vai precisar.'] },
    arco: { name: 'Arqueiro', title: 'Olho das Nuvens', icon: 'bow', cls: 'bow', ai: 'cacador', rule: 'anjo_arqueiro', skills: ['volley', 'an_dive'], profile: { for: 2, agi: 4, def: 2, pre: 4, int: 0, sor: 1 }, body: 'light', hp: 1.05, dm: 1.0,
      names: ['Ithiel', 'Peniel', 'Samara', 'Adriel', 'Yofiah', 'Uziel', 'Liora', 'Hadriel'], lines: ['Daqui de cima você é pequeno.', 'Corra. Eu gosto quando correm.', 'Uma flecha por passo.'] },
  };
  // quem fica onde: a primeira é sempre a Sentinela (a regra mais fácil de ler), a última guarda o portão com a espada
  const POSTS = [{ x: 1150, k: 'lanca' }, { x: 2000, k: 'arco' }, { x: 2850, k: 'espada' }, { x: 3700, k: 'arco' }, { x: 4500, k: 'espada' }], ALT = { 2: 'lanca', 3: 'lanca' };

  // ---------- o dia no Céu ----------
  // world.heaven = { day, res: { [posto]: 'k' (morto) | 's' (poupado) }, pray, t }. t: voltas do dia (o Sino do Perdão traz outros cinco)
  Game.heavenWhy = function (state) {
    if (Game.jurHeaven && Game.jurHeaven(state.hero)) return { ok: true, jur: true };      // o Último Passo (src/game/juramento.js)
    if (!Game.dawned || !Game.dawned(state.hero)) return { ok: false, why: 'Só com as asas do Cálice de Seraphiel, ou pelo Último Passo do Juramento.' };
    return { ok: true };
  };
  const today = state => { const w = state.world, d = w.day; if (!w.heaven || w.heaven.day !== d) w.heaven = { day: d, res: {} }; return w.heaven; };
  Game.heavenDay = today;
  /** Os anjos de hoje: [{ i, x, kind, done }]. O dia do mundo decide quem está em cada posto. */
  const tag = (state, s) => { const t = today(state).t; return t ? s + '_v' + t : s; };
  Game.heavenCast = function (state) {
    const r = AoB.dailyRng(state.seed, state.world.day, tag(state, 'ceu')), res = today(state).res;
    return POSTS.map((p, i) => { const swap = ALT[i] && r.chance(0.5); return { i, x: p.x, kind: swap ? ALT[i] : p.k, done: res[i] || null }; });
  };
  Game.heavenFoe = function (state, i) {
    const hero = state.hero, a = Game.heavenCast(state)[i]; if (!a) return null;
    const A = D.angels[a.kind], r = AoB.dailyRng(state.seed, state.world.day * 10 + i, tag(state, 'anjo')), level = clamp(hero.level + (i >= 3 ? 1 : 0), 1, Game.MAX_LEVEL), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    // cada anjo do dia tem um nome só dele: poupar os cinco precisa contar como 5 seres diferentes (a conta é por nome, em immoralSpare)
    const twin = Game.heavenCast(state).slice(0, i).filter(b => b.kind === a.kind).length, first = AoB.dailyRng(state.seed, state.world.day, 'nome_' + a.kind).int(0, A.names.length - 1) + 3 * (today(state).t || 0);      // +3 por volta: quem voltou para testar nunca é quem caiu hoje
    const name = A.names[(first + twin) % A.names.length], sex = r.chance(0.5) ? 'f' : 'm';
    return { id: `anjo_${a.kind}`, heaven: { i, day: state.world.day }, mercy: K.MERCY, quick: true, noDrop: true, name, title: A.name, level, league: Math.min(4, tier), creature: 'luz', origin: 'elfo',
      weapon: `w_${A.cls}_${tier}`, body: `b_${A.body}_${tier}`, head: null, offhand: null, alt: null, enchant: null, profile: A.profile, skills: A.skills.slice(), ai: A.ai, rules: ['anjo_joelho', A.rule],
      hpMul: +(1 + (A.hp - 1) * ramp).toFixed(2), dmgMul: +(1 + (A.dm - 1) * ramp).toFixed(2), quickGold: 1.1, quickXp: 0.6, reward: null, place: 'sky', hour: 6.2, weather: 'clear', night: false,
      look: { sex, skin: '#f3dcc6', hair: r.pick(['#f1d68c', '#e9e2cf', '#c98a4a', '#5a4638']), tint: '#f7f1e8', plume: '#f0bd48', hairStyle: r.pick([2, 27, 28]), beard: 0, scale: 1.12, angel: a.kind },
      line: r.pick(A.lines), defeat: 'A luz... me solta.' };
  };
  /** Todos os de hoje já foram respondidos? O portão da cidadela abre. */
  Game.heavenClear = state => Game.heavenCast(state).every(a => a.done);
  Game.prayWhy = function (state) {
    const d = today(state), left = Game.heavenCast(state).filter(a => !a.done).length;
    const at = !!(Game.welcomed && Game.welcomed(state.hero));
    if (left && !at) return { ok: false, left, why: `O portão só abre sem ninguém na passagem: ${left === 1 ? 'falta 1 anjo' : `faltam ${left} anjos`}.` };
    if (d.pray) return { ok: false, left: 0, why: at ? 'Você já bebeu hoje. A fonte guarda o próximo gole para amanhã.' : 'Você já rezou hoje. Amanhã há outros na passagem.' };
    return { ok: true, left: 0 };
  };
  /** A oração do portão: fecha as feridas e paga em Lágrimas (a moeda da Ordem; nada de moeda nova). */
  Game.pray = function (state) {
    if (!Game.prayWhy(state).ok) return null;
    today(state).pray = 1; state.hero.hpf = 1; state.hero.fatigue = 0; Game.addMat(state.hero, 'lagrima', K.TEARS); return { tears: K.TEARS };
  };

  // ---------- a imoralidade celestial ----------
  // hero.immoral = { n, spared: ['nome'...], day: dia em que a sorte já aconteceu }
  Game.immoral = hero => { const m = (hero && hero.immoral) || {}; return { n: clamp(m.n | 0, 0, K.MAX), spared: Array.isArray(m.spared) ? m.spared : [], day: m.day | 0 }; };
  Game.immoralChance = hero => Math.min(1, Game.immoral(hero).n * K.STEP);
  Game.immoralAdd = function (hero) { const m = Game.immoral(hero), was = m.n; m.n = Math.min(K.MAX, was + 1); hero.immoral = m; return { was, now: m.n, up: m.n > was }; };
  /** Poupou alguém: conta uma vez por ser. Com cinco, um nível some e a conta recomeça. Sem nenhum nível, não há o que limpar. */
  Game.immoralSpare = function (hero, def) {
    const m = Game.immoral(hero); if (!m.n || !def) return null;
    const key = String(def.name || def.id).slice(0, 60); if (m.spared.includes(key)) return { now: m.n, spared: m.spared.length, repeat: true };
    m.spared = m.spared.concat(key); let down = false;
    if (m.spared.length >= K.CLEAN) { m.n--; m.spared = []; down = true; }
    hero.immoral = m; return { now: m.n, spared: m.spared.length, down };
  };
  const SHOPS = ['smith', 'armorer', 'arcane', 'tavern'];
  /** A sorte de hoje: null, { kind: 'attack' } ou { kind: 'refuse', shop }. Uma por dia; o ataque acontece uma vez. */
  Game.immoralToday = function (state) {
    const m = Game.immoral(state.hero); if (!m.n) return null;
    const r = AoB.dailyRng(state.seed, state.world.day, 'imoral'), roll = r.float(0, 1), attack = r.chance(0.5), shop = r.pick(SHOPS);
    if (roll >= m.n * K.STEP) return null;
    if (attack) return m.day === state.world.day ? null : { kind: 'attack' };
    return { kind: 'refuse', shop };
  };
  Game.immoralRefuses = (state, shop) => { const t = Game.immoralToday(state); return !!(t && t.kind === 'refuse' && t.shop === shop); };
  const REFUSE = ['Tem pena queimada no seu ombro. Eu não vendo para quem mata anjo. Não hoje.', 'Sonhei com você esta noite, e tinha sangue dourado. Volte amanhã.', 'O meu balcão tem um santo na parede. Ele virou o rosto quando você entrou.'];
  Game.immoralLine = state => AoB.dailyRng(state.seed, state.world.day, 'recusa').pick(REFUSE);
  /** Quem perde a cabeça hoje e parte para cima na praça: gente comum, não um campeão. */
  Game.immoralFoe = function (state) {
    const t = Game.immoralToday(state); if (!t || t.kind !== 'attack') return null;
    const hero = state.hero, r = AoB.dailyRng(state.seed, state.world.day, 'revolta'), level = Math.max(1, hero.level - 1), tier = Math.max(0, Game.tierOf(level) - 1), sex = r.chance(0.4) ? 'f' : 'm', cls = r.pick(['axe', 'hammer', 'dagger', 'sword']);
    return { id: 'revoltado', immoral: true, quick: true, noDrop: true, name: r.pick(D.duelNames[sex]), title: D.forSex('Devoto furioso|Devota furiosa', sex), level, league: tier, origin: 'humano', weapon: `w_${cls}_${tier}`, body: `b_light_${tier}`, head: null, offhand: null,
      profile: { for: 3, agi: 2, def: 2, pre: 2, int: 0, sor: 1 }, skills: ['power_strike'], ai: 'bruto', hpMul: 1, dmgMul: 1, quickGold: 0.5, quickXp: 0.4, reward: null, place: 'street', charged: true,
      look: { sex, skin: r.pick(D.npcSkins.humano), hair: r.pick(D.looks.hair), tint: r.pick(D.looks.tint), plume: '#caa24a', ...Game.npcHair(r, sex, 'humano'), scale: 1 },
      line: r.pick(['VOCÊ matou um anjo! Eu vi a luz cair!', 'Isso no seu braço é sangue dourado. Pague!', 'Ninguém mais tem coragem? Eu tenho!']), defeat: 'Que o céu... te cobre.' };
  };
  Game.immoralDone = state => { const m = Game.immoral(state.hero); m.day = state.world.day; state.hero.immoral = m; };

  // ---------- a luta entra no save ----------
  const afr = Game.applyFightResult;
  Game.applyFightResult = function (state, B, foeDef, result, assist) {
    const day = state.world.day, who = foeDef && foeDef.heaven && Game.graceCast ? Game.graceCast(state) : null, rw = afr(state, B, foeDef, result, assist);        // a luta anda o relógio: o dia que vale é o de antes
    if (!foeDef) return rw;
    if (result === 'win') {
      if (foeDef.heaven) {
        if (state.world.heaven && state.world.heaven.day === foeDef.heaven.day) state.world.heaven.res[foeDef.heaven.i] = B && B.spared ? 's' : 'k';
        if (!(B && B.spared)) rw.immoral = Object.assign({ kill: true }, Game.immoralAdd(state.hero));
        if (state.world.heaven && state.world.heaven.day === foeDef.heaven.day && Game.graceFight) rw.grace = Game.graceFight(state, !!(B && B.spared), who);
      }
      if (B && B.spared) { const s = Game.immoralSpare(state.hero, foeDef); if (s) rw.immoral = s; }
    }
    if (foeDef.immoral && state.world.day === day) Game.immoralDone(state); else if (foeDef.immoral) { const m = Game.immoral(state.hero); m.day = day; state.hero.immoral = m; }
    return rw;
  };
  Game.sanitizeHeaven = function (out, s) {
    const h = (s && s.hero) || {}, w = (s && s.world) || {}, m = h.immoral, v = w.heaven;
    if (m && typeof m === 'object') {
      const n = clamp(Math.round(Number(m.n) || 0), 0, K.MAX), spared = Array.isArray(m.spared) ? [...new Set(m.spared.filter(x => typeof x === 'string').map(x => x.slice(0, 60)))].slice(0, K.CLEAN - 1) : [], day = Math.max(0, Math.round(Number(m.day) || 0));
      if (n || day) out.hero.immoral = { n, spared: n ? spared : [], day };
    }
    if (v && typeof v === 'object' && Number.isInteger(v.day) && v.day >= 0) {
      const res = {}; if (v.res && typeof v.res === 'object') for (let i = 0; i < K.ANGELS; i++) if (v.res[i] === 'k' || v.res[i] === 's') res[i] = v.res[i];
      out.world.heaven = { day: v.day, res }; if (v.pray) out.world.heaven.pray = 1; const t = clamp(Math.round(Number(v.t) || 0), 0, 9); if (t) out.world.heaven.t = t;
    }
    return out;
  };
  const san = Game.sanitize;
  Game.sanitize = s => Game.sanitizeHeaven(san(s), s);
})(typeof window !== 'undefined' ? window : globalThis);
