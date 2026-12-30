/* O Coliseu do Céu e a loja de Marlene Abener. Puro (roda no Node: tests/verify.js).
 *
 * Pedido do jogador: "a cidade mais bonita do jogo até agora, com um coliseu, onde você terá que lutar contra os seguintes nomes (todos
 * eles são verdes e loiros variando raças (menos anões) e todos com focinho de porco) … MARLENIO II, MARLENIO IV, MARLENIO V,
 * GOAT MARLENIO 2° mais forte e o único vampiro que conseguiu ir para o céu, pois ele se tornou um vampiro para derrotar a maldade dos
 * próprios. MARLENIOLTZ I, o líder do Coliseu" e "Uma mercadora da cidade deve ser MARLENE ABENER".
 *
 * São só esses. Corrigido (jogador: "não tem MARLENIO e nem MARLENIO III"): uma linha solta da lista tinha virado um lutador sem número.
 *
 * Decisões daqui, e o porquê:
 *  - um de cada vez, na ordem: o seguinte só entra quando o anterior caiu;
 *  - cada um tem UM truque, que se lê em um turno e tem resposta (o prêmio dele é o mesmo truque na mão do herói);
 *  - a primeira luta com cada um começa com a vida cheia: a dificuldade foi medida assim. Revanche não cura, e paga menos;
 *  - GOAT não conta como criatura sombria: o Céu o perdoou, e a arma consagrada não bate mais forte nele;
 *  - MARLENIOLTZ I é o quinto (K.LTZ), em arquivo próprio: src/game/ltz.js. Só desce para quem venceu os quatro. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;

  // força: [nível, vida ×, dano ×], reta entre um ponto e outro; medida com os robôs (docs/CEU.md)
  const K = Game.COLIS = { ORDER: ['m2', 'm4', 'm5', 'goat'], PARTS: 5, PART_DMG: 0.12, REPEAT: 0.3, DRINK: 0.3,
    // em 59 → 60 a tabela dá um degrau: é onde o herói ganha as peças de nível 5 e a árvore cheia
    FORCE: {
      m2: [[30, 1.8, 1.83], [45, 1.8, 2.08], [59, 1.8, 2.53], [60, 1.9, 1.33], [75, 1.9, 1.42]],
      m4: [[30, 2.3, 3.19], [45, 2.3, 2.96], [59, 2.3, 3.1], [60, 2.5, 2.89], [75, 2.5, 2.67]],
      m5: [[30, 1.9, 1.31], [45, 1.9, 1.24], [59, 1.9, 1.6], [60, 2.3, 1.83], [75, 2.3, 2.67]],
      goat: [[30, 2.4, 0.36], [45, 2.4, 0.47], [59, 2.4, 0.54], [60, 2.8, 0.54], [75, 2.8, 0.58]] } };
  const forceAt = (id, L) => { const F = K.FORCE[id]; if (L <= F[0][0]) return F[0].slice(1); for (let i = 1; i < F.length; i++) if (L <= F[i][0]) { const a = F[i - 1], b = F[i], t = (L - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return F[F.length - 1].slice(1); };
  const pct = x => Math.round(x * 100) + '%';

  // ---------- os truques ----------
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('ml_quarta', { name: 'A Quarta Flecha', icon: 'bow', heavy: true, cd: 4, range: [2, 9], mult: 1.8, sure: true, ignoresGuard: true,
    tell: 'Ele conta nos dedos: uma, duas, três... A QUARTA NUNCA ERRA!', desc: 'Não erra e atravessa a guarda. Só não sai se você estiver colado nele.' });
  sk('ml_cabeca', { name: 'Cabeçada do GOAT', icon: 'fang', heavy: true, cd: 4, dash: 6, range: [1, 6], mult: 1.7, status: [{ id: 'stun', ch: 60, turns: 1 }, { id: 'bleed', ch: 100, turns: 3, power: 0.07 }],
    tell: 'Ele raspa o chão com o pé e abaixa os chifres!', desc: 'Corre a pista inteira de cabeça baixa. Abre sangramento e pode atordoar. Guardar corta.' });

  // os dois últimos golpes de quem ataca ficam na memória: vale para o MARLENIO II e para o anel dele. A primeira versão olhava só o
  // golpe anterior, e não acontecia nunca: toda técnica já tem recarga, então ninguém repete em seguida (medido: 0 a 9 vezes em 300 ações)
  function again(f, c) {
    const id = (c.o.skill && c.o.skill.id) || 'strike', m = f.flags.seen || (f.flags.seen = { list: [], round: -1, rep: false }), r = c.B.round;
    if (c.o.trap || c.a === f) return false;
    if (m.round === r && m.list[0] === id) return m.rep;                  // golpe de várias batidas: a mesma resposta em todas
    m.rep = m.list.includes(id); m.round = r; m.list = [id].concat(m.list.filter(x => x !== id)).slice(0, 2); return m.rep;
  }
  RULES.ml_ii = { name: 'Já vi esse', desc: () => `Ele guarda de cabeça os seus dois últimos golpes. Repetir um deles faz só ${pct(K.REPEAT)} do dano, e ele responde na hora. Alterne três golpes diferentes.`,
    onTakeHit(c) {
      const f = c.f; if (!again(f, c)) return c.dmg;
      if (f.flags.sawRound !== c.B.round) { f.flags.sawRound = c.B.round; f.flags.answer = c.B.dist() <= 2; c.B.text(f.side, 'Já vi esse!', 'eye'); }
      return Math.max(1, Math.round(c.dmg * K.REPEAT));
    },
    onHurt(c) { if (c.f.flags.answer) { c.f.flags.answer = false; c.B.freeStrike(c.f, c.a, 0.7, 'ja_vi'); } } };
  RULES.ml_iv = { name: 'A quarta não erra', desc: () => 'A cada quatro turnos solta uma flecha que não erra e atravessa a guarda. Ele avisa um turno antes: cole nele e ela não sai.' };
  // a vida em cinco pedaços: um golpe nunca passa do pedaço em que está
  RULES.ml_v = { name: 'Cinco pedaços', desc: () => `A vida dele é feita de ${K.PARTS} pedaços, e um golpe só quebra um. A cada pedaço quebrado ele empurra você e passa a bater ${pct(K.PART_DMG)} mais forte.`,
    onStart(c) { c.f.flags.parts = K.PARTS; },
    onTakeHit(c) { const f = c.f, floor = Math.round(f.d.hpMax * (f.flags.parts - 1) / K.PARTS); return f.flags.parts > 1 && f.hp - c.dmg < floor ? Math.max(1, f.hp - floor) : c.dmg; },
    onHurt(c) { crack(c.B, c.f); }, onTurn(c) { crack(c.B, c.f); } };
  function crack(B, f) {
    if (B.over || f.hp <= 0) return; const left = Math.max(1, Math.ceil(f.hp / f.d.hpMax * K.PARTS - 0.001)); if (left >= f.flags.parts) return;
    const n = f.flags.parts - left; f.flags.parts = left; f.dmgMul = +(f.dmgMul * (1 + K.PART_DMG * n)).toFixed(4);
    B.text(f.side, left > 1 ? `Faltam ${left} pedaços` : 'O último pedaço!', 'shield'); B.emit({ t: 'ench', id: 'pedaco', side: f.side, left }); B.push(f === B.p ? B.e : B.p, 2);
  }
  // mira: sem ela a Dança desviava do sangramento inteiro e vencia 95% das vezes, contra 3 a 35% dos outros estilos
  RULES.ml_goat = { name: 'Sede Santa', mods: { acc: 18 }, desc: () => `Os golpes dele abrem sangramento, e quem sangra vira a bebida dele: ${pct(K.DRINK)} do dano volta em vida. Guardar não deixa sangrar. O Céu o perdoou: ele não conta como criatura sombria.`,
    onHit(c) {
      if (c.dmg <= 0 || c.B.over) return; const wet = !!c.t.status.bleed;
      if (wet && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * K.DRINK)), 'vampirico');
      if (!c.guarded && c.B.rng.chance(0.4)) c.B.addStatus(c.t, 'bleed', 3, { power: 0.05, src: c.f });
    } };

  // ---------- os prêmios: o truque de cada um, na mão do herói ----------
  // os espaços e a armadura são os de uma peça comum de nível 5 (tier 4); o que muda é a regra
  const prize = (id, o) => { D.items[id] = Object.assign({ id, tier: 4, rarity: 'legend', excl: true, price: 0, sell: 0, relic: 'ceu', sky: true }, o); if (o.rule) D.items[id].blurb = RULES[o.rule].desc() + (o.tail ? ' ' + o.tail : ''); };
  RULES.selo_ii = { name: 'Selo do II', desc: () => 'Guarda os dois últimos golpes do rival: quando ele repete um deles, faz 30% menos dano em você.',
    onTakeHit(c) { return again(c.f, c) ? Math.max(1, Math.round(c.dmg * 0.7)) : c.dmg; } };
  RULES.luvas_iv = { name: 'O quarto não erra', desc: () => 'A cada quatro turnos seus, o ataque desse turno não erra e atravessa a guarda.',
    onTurn(c) { const f = c.f.flags; f.quarta = (f.quarta || 0) + 1; f.sure = f.quarta % 4 === 0; if (f.sure) c.B.text(c.f.side, 'A quarta!', 'eye'); },
    modDamage(c) { if (c.f.flags.sure) c.ignoreGuard = true; return 1; } };
  RULES.grevas_v = { name: 'Um pedaço de cada vez', desc: () => 'Nenhum golpe tira mais que 20% da sua vida de uma vez. Vale três vezes por luta.',
    onTakeHit(c) { const f = c.f, cap = Math.round(f.d.hpMax * 0.2); if (c.dmg <= cap || (f.flags.v5 || 0) >= 3) return c.dmg; f.flags.v5 = (f.flags.v5 || 0) + 1; c.B.text(f.side, `Um pedaço só (${3 - f.flags.v5})`, 'shield'); return cap; } };
  RULES.chifres_goat = { name: 'Sede Santa', desc: () => 'Bater em quem está sangrando devolve 20% do dano em vida.',
    onHit(c) { if (c.dmg > 0 && c.t.status.bleed && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * 0.2)), 'vampirico'); } };
  prize('ml_selo', { slot: 'ring', name: 'Selo do II', icon: 'ring', rule: 'selo_ii', tail: 'O prêmio de MARLENIO II.' });
  prize('ml_luvas', { slot: 'hands', kind: 'esgrima', look: 'leather', art: 'leather', armor: 0, dodge: 0, name: 'Luvas da Quarta Flecha', icon: 'glove', rule: 'luvas_iv', tail: 'O prêmio de MARLENIO IV.' });
  prize('ml_grevas', { slot: 'legs', kind: 'grevas', look: 'metal', art: 'metal', armor: 5, dodge: -1, name: 'Grevas dos Cinco Pedaços', icon: 'greaves', rule: 'grevas_v', tail: 'O prêmio de MARLENIO V.' });
  prize('ml_chifres', { slot: 'head', name: 'Chifres do GOAT', icon: 'helm', armor: 22, horns: true, rule: 'chifres_goat', tail: 'O prêmio de GOAT MARLENIO.' });

  // ---------- os quatro ----------
  const look = (skin, hair, o) => Object.assign({ sex: 'm', skin, hair, tint: '#f1e6d2', plume: '#f0bd48', beard: 0, snout: true, halo: true, scale: 1.06 }, o);
  const C = K.CAST = {
    m2: { name: 'MARLENIO II', num: 'II', title: 'O que já viu tudo', origin: 'humano', weapon: 'sword', offhand: 's', body: 'medium', head: null, ai: 'duelista', skills: ['power_strike', 'bash', 'h_cleave'], rule: 'ml_ii', prize: 'ml_selo',
      profile: { for: 4, agi: 2, def: 4, pre: 3, int: 0, sor: 1 }, look: look('#93b56a', '#f4d34a', { hairStyle: 5, arm: { sword: 'mii', shield: true } }), intro: 'Ele assiste você entrar como quem relê um livro.', line: 'Pode começar. Eu já sei como termina.', defeat: 'Esse... eu não tinha visto.' },
    m4: { name: 'MARLENIO IV', num: 'IV', title: 'O que conta até quatro', origin: 'elfo', weapon: 'bow', offhand: null, body: 'light', head: null, ai: 'cacador', skills: ['volley', 'shadow_step', 'ml_quarta'], rule: 'ml_iv', prize: 'ml_luvas',
      profile: { for: 1, agi: 4, def: 2, pre: 5, int: 0, sor: 2 }, look: look('#a7c98a', '#f8e28a', { hairStyle: 27, scale: 1.04, arm: { bow: 'miv' } }), intro: 'Ele tira a primeira flecha sem olhar para o alvo.', line: 'Uma, duas, três. Reze para eu não chegar na quarta.', defeat: 'Você chegou... antes da conta.' },
    m5: { name: 'MARLENIO V', num: 'V', title: 'O de cinco pedaços', origin: 'orc', weapon: 'hammer', offhand: null, body: 'heavy', head: null, ai: 'bruto', skills: ['power_strike', 'h_crush', 'warcry'], rule: 'ml_v', prize: 'ml_grevas',
      profile: { for: 5, agi: 1, def: 4, pre: 2, int: 0, sor: 0 }, look: look('#7d9c4a', '#eec33a', { hairStyle: 1, beard: 2, scale: 1.18, arm: { hammer: 'mv' } }), intro: 'O chão conta os passos dele: um, dois, três, quatro, cinco.', line: 'Já me quebraram quatro vezes. Falta uma.', defeat: 'Cinco. Você contou direito.' },
    goat: { name: 'GOAT MARLENIO', num: 'G', title: 'O vampiro que o Céu perdoou', origin: 'elfo', weapon: 'axe', offhand: null, body: 'medium', head: null, ai: 'bruto', skills: ['v_bite', 'deep_cut', 'ml_cabeca'], rule: 'ml_goat', prize: 'ml_chifres',
      profile: { for: 5, agi: 3, def: 3, pre: 3, int: 0, sor: 1 }, look: look('#a3bd8c', '#fff0b0', { hairStyle: 28, beard: 12, scale: 1.14, vamp: true, horns: true, tint: '#7a1a2a', arm: { axe: 'mgoat' } }), phases: [{ at: 0.4, banner: 'SEDE SANTA', sub: 'Ele sente o próprio sangue no chão e para de se segurar', apply: { cleanse: true, self: [{ id: 'fury', turns: 99 }], skillCd: 0 } }],
      intro: 'Um vampiro de auréola. O sol bate nele e nada acontece.', line: 'Virei o que eu caçava para acabar com eles. Matei todos. Sobrou eu, e o Céu abriu a porta.', defeat: 'Enfim alguém que não preciso beber até o fim.' },
  };

  // look.arm: cada um tem a própria arma desenhada (src/render/skyarms.js); o item e o dano continuam os da liga
  // hero.colis = { n: quantos já caíram (na ordem), news: 1 quando um novo acabou de cair }
  // n vai até 5: os quatro na ordem e, por último, MARLENIOLTZ I
  const won = hero => clamp(((hero && hero.colis && hero.colis.n) | 0), 0, K.ORDER.length + 1), idAt = i => (i === K.ORDER.length ? 'ltz' : K.ORDER[i]);
  Game.colisWon = won;
  Game.colisWhy = function (state, i) {
    const n = won(state.hero); if (!Game.welcomed(state.hero)) return { ok: false, why: 'O Coliseu é só para quem os anjos aceitaram.' };
    if (i > n) return { ok: false, why: i === K.ORDER.length ? 'Ele só desce para quem vencer os quatro.' : `Vença ${C[K.ORDER[i - 1]].name} primeiro.` };
    return { ok: true, beaten: i < n };
  };
  Game.colisFoe = function (state, i) {
    const id = idAt(i), M = C[id], level = state.hero.level, tier = Game.tierOf(level), F = forceAt(id, level), beaten = i < won(state.hero);
    return { id: 'colis_' + id, role: 'colis', colis: { i, id, beaten }, quick: true, champion: true, noPenalty: true, noDrop: true, noMercy: true, name: M.name, title: M.title, level, league: tier, origin: M.origin,
      weapon: M.weapon ? `w_${M.weapon}_${tier}` : null, offhand: M.offhand ? `${M.offhand}_${tier}` : null, body: `b_${M.body}_${tier}`, head: null, alt: null, profile: Object.assign({}, M.profile), ai: M.ai, skills: M.skills.slice(), rules: [M.rule],
      hpMul: +F[0].toFixed(2), dmgMul: +F[1].toFixed(2), quickGold: beaten ? 0.8 : 3, quickXp: beaten ? 0.6 : 2.5, reward: null, place: id === 'ltz' ? 'trono' : 'colis', night: false, region: null, bossDrum: true, phases: (M.phases || []).map(p => Object.assign({}, p)),
      look: Object.assign({}, M.look), intro: M.intro, line: M.line, defeat: M.defeat };
  };
  /** Entra na arena. A primeira luta com cada um começa inteiro (foi assim que a força foi medida); a revanche, como o herói estiver. */
  Game.colisFight = function (state, i) {
    const y = Game.colisWhy(state, i); if (!y.ok) return null;
    if (!y.beaten) { state.hero.hpf = 1; if (state.hero.fatigue) state.hero.fatigue = 0; }
    return Game.colisFoe(state, i);
  };
  const afr = Game.applyFightResult;
  Game.applyFightResult = function (state, B, foeDef, result, assist) {
    const rw = afr(state, B, foeDef, result, assist), q = foeDef && foeDef.colis; if (!q) return rw;
    const h = state.hero, M = C[q.id], first = result === 'win' && q.i === won(h);
    if (first) { h.colis = { n: q.i + 1 }; h.bag.push(M.prize); if (state.codex && !state.codex.items.includes(M.prize)) state.codex.items.push(M.prize); }
    rw.colis = { i: q.i, id: q.id, first, prize: first ? M.prize : null, next: first && q.i < K.ORDER.length && C[idAt(q.i + 1)] ? C[idAt(q.i + 1)].name : null, all: first && q.i + 1 === K.ORDER.length, lead: first && q.i === K.ORDER.length }; return rw;
  };

  // ---------- Marlene Abener ----------
  // a aparência dela fica aqui (e não na cena) para o teste poder conferir: focinho e pele verde, como os Marlenios. Foi pedido do
  // jogador: ela entra na exceção da regra "nenhum ser originalmente tem focinho de porco" (só Zumberlênio e os Marlenios antes)
  K.MARLENE = { name: 'Marlene Abener', look: { sex: 'f', skin: '#93b56a', hair: '#f3cf52', tint: '#2f8f5b', plume: '#f0bd48', hairStyle: 27, beard: 0, snout: true, scale: 1, halo: true, robe: { c: '#fff6e6', m: '#2f9a5f' } } };
  // ouro e Lágrimas: a mesma moeda da Ordem, que o Céu paga na fonte uma vez por dia (nada de moeda nova)
  RULES.nuvem = { name: 'Passo de Nuvem', desc: () => 'Uma vez por luta, o primeiro golpe avisado que acertaria você passa no vazio: a nuvem leva você uma casa para trás.',
    onTakeHit(c) { const f = c.f; if (f.flags.nuvem || !c.o.heavy) return c.dmg; f.flags.nuvem = true; c.B.text(f.side, 'Passo de Nuvem!', 'cloud'); c.B.push(f, 1); return 0; } };
  RULES.sol_parado = { name: 'Sol Parado', desc: () => 'Fúria, Barreira, Rebrota e os outros efeitos bons que você põe em si mesmo duram 1 turno a mais.',
    statusTurns(c) { return c.t === c.f && D.statuses[c.id] && D.statuses[c.id].kind === 'good' && c.turns > 0 && c.turns < 20 ? c.turns + 1 : c.turns; } };
  RULES.seda = { name: 'Mão de Seda', desc: () => 'Todo item que você usa na luta também cobre você com uma Barreira de 12% da vida.', onItem(c) { c.B.addBarrier(c.f, 0.12); } };
  RULES.sininho = { name: 'Sininho do Perdão', desc: () => 'Cada vez que alguém recusa ser poupado, a sua próxima tentativa na mesma luta tem 12% a mais de chance.' };
  const S = D.skyShop = {
    ml_sandalias: { gold: 5200, tears: 6 }, ml_anel: { gold: 6400, tears: 8 }, ml_seda: { gold: 4800, tears: 6 }, ml_sininho: { gold: 3600, tears: 10 } };
  D.skyShopOrder = Object.keys(S);
  prize('ml_sandalias', { slot: 'feet', kind: 'sandalias', look: 'leather', art: 'sandal', armor: 0, dodge: 0, name: 'Sandálias de Nuvem', icon: 'boot', rule: 'nuvem' });
  prize('ml_anel', { slot: 'ring', name: 'Anel do Sol Parado', icon: 'ring', rule: 'sol_parado' });
  prize('ml_seda', { slot: 'hands', kind: 'esgrima', look: 'leather', art: 'leather', armor: 0, dodge: 0, name: 'Luvas de Seda de Marlene', icon: 'glove', rule: 'seda' });
  prize('ml_sininho', { slot: 'charm', name: 'Sininho do Perdão', icon: 'bell', rule: 'sininho' });
  for (const id in S) D.items[id].price = S[id].gold;
  const chance0 = Game.spareChance;
  Game.spareChance = B => Math.min(1, chance0(B) + (B.p && B.p.d.rules.some(r => r.id === 'sininho') ? 0.12 * (B.p.flags.refused || 0) : 0));
  const owns = (h, id) => h.bag.includes(id) || Object.values(h.equipment).includes(id) || !!(h.bank && h.bank.vault && h.bank.vault.includes(id));
  Game.ownsItem = Game.ownsItem || owns;
  Game.skyShop = function (state) {
    const h = state.hero, tears = (h.mats && h.mats.lagrima) || 0;
    return D.skyShopOrder.map(id => { const p = S[id], owned = owns(h, id); return { id, gold: p.gold, tears: p.tears, owned, poor: !owned && (h.gold < p.gold || tears < p.tears) }; });
  };
  Game.skyBuy = function (state, id) {
    const h = state.hero, it = Game.skyShop(state).find(x => x.id === id); if (!it) return { ok: false, why: 'Marlene não vende isso.' };
    if (it.owned) return { ok: false, why: 'Você já tem.' }; if (it.poor) return { ok: false, why: h.gold < it.gold ? 'Falta ouro.' : 'Faltam Lágrimas de Vigília.' };
    h.gold -= it.gold; Game.addMat(h, 'lagrima', -it.tears); h.bag.push(id); if (state.codex && !state.codex.items.includes(id)) state.codex.items.push(id); return { ok: true, id };
  };

  const san = Game.sanitize;
  Game.sanitize = function (s) { const out = san(s), v = s && s.hero && s.hero.colis; if (v && typeof v === 'object') { const n = clamp(Math.round(Number(v.n) || 0), 0, K.ORDER.length + 1); if (n) out.hero.colis = { n }; } return out; };
})(typeof window !== 'undefined' ? window : globalThis);
