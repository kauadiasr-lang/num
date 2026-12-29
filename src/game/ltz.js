/* MARLENIOLTZ I, o líder do Coliseu do Céu. Puro (roda no Node: tests/verify.js).
 *
 * Pedido do jogador: "MARLENIOLTZ vai usar as armas de todos os outros marlenios controlando elas com a mente que flutua pelo mapa";
 * antes: "o líder do Coliseu e ser mais forte, ele é tão forte que conseguiu voltar a vida apenas para matar MARLENIOS pelo mundo, porque
 * segundo ele, apenas deveria existir um por linhagem, inclusive ele vai ter muita vontade de te matar porque sabe que você também tem
 * sangue de MARLENIO".
 *
 * Como a luta funciona, e o porquê:
 *  - ele nunca segura arma. As quatro flutuam pela arena, e cada uma tem UMA resposta certa, diferente das outras:
 *      Espada do II (persegue)      → guardar
 *      Arco do IV (mira uma casa)   → sair da casa
 *      Martelo do V (três casas)    → andar duas casas
 *      Machado do GOAT (a pista)    → chegar perto dele
 *    a resposta padrão contra tudo (guardar sempre, recuar sempre) erra três das quatro;
 *  - a arma avisa no fim do turno dele e cai no começo do turno seguinte: você sempre tem um turno para responder, e no turno que vem
 *    depois da queda nenhuma arma está armada. É a sua vez de bater. Sem esse respiro o herói só reagia e nunca atacava;
 *  - o conjunto de armas só sai se existir pelo menos uma ação sua que escapa de todas (answers): nunca é impossível;
 *  - controlar quatro armas cansa: acertar nele e responder certo gastam a Concentração. No zero as armas caem, ele fica Exposto, e
 *    pisar numa arma caída a devolve ao dono, que assiste da arquibancada. É a escolha: bater mais, ou tirar da luta a que você mais teme;
 *  - ele é o Boss mais inteligente do jogo: repete mais a arma que você errou e menos a que você já aprendeu. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, K = Game.COLIS, { clamp } = AoB, LANE = Game.LANE;
  
  const L = Game.LTZ = {
    ORDER: ['espada', 'arco', 'martelo', 'machado'], MIND: 100, HIT: 9, ANSWER: 22, REST: 1, HOLD: 5, BROKEN: 2, BARE: 0.8, OUT: 6, SHIELD: 0.5, SHIELD_CD: 3, NEAR: 2, PUSH: 3, DRINK: 0.35,
    LOOSE: [0.65, 0.75, 0.9], PAIR_AT: 0.6, BACK: 0.3,
    // força: [nível, vida ×, dano ×], como a dos quatro (docs/CEU.md)
    FORCE: [[30, 1.8, 2.5], [45, 2.0, 2.9], [59, 2.0, 3.4], [60, 2.1, 3.2], [75, 2.1, 3.6]],
    // pares da segunda metade. Só entra um par que uma única ação resolve: guarda e corrida ao mesmo tempo não existem
    PAIRS: [['arco', 'martelo'], ['arco', 'machado'], ['martelo', 'machado'], ['espada', 'machado'], ['espada', 'arco']] };
  D.blades = {
    espada: { id: 'espada', own: 'm2', name: 'Espada do II', cls: 'sword', icon: 'sword', color: '#ffd76a', tell: 'Ela segue você', how: 'Guarde', mult: 1.9 },
    arco: { id: 'arco', own: 'm4', name: 'Arco do IV', cls: 'bow', icon: 'bow', color: '#8fe08a', tell: 'A flecha atravessa a guarda', how: 'Saia da casa marcada', mult: 1.75 },
    martelo: { id: 'martelo', own: 'm5', name: 'Martelo do V', cls: 'hammer', icon: 'hammer', color: '#ff9a5a', tell: 'Esmaga três casas e atordoa', how: 'Ande duas casas', mult: 2 },
    machado: { id: 'machado', own: 'goat', name: 'Machado do GOAT', cls: 'axe', icon: 'axe', color: '#ff6a7a', tell: 'Varre a pista, vai e volta', how: 'Chegue perto dele', mult: 1.1 } };
  // as armas batem como técnicas: passam pela conta de dano comum (defesa, guarda, barreira), sem a arma de quem não segura nenhuma
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: [0, LANE], hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('lt_espada', { name: 'Espada do II', icon: 'sword', mult: D.blades.espada.mult, accBonus: 25, desc: 'Persegue você pela arena. Guarde.' });
  sk('lt_arco', { name: 'Arco do IV', icon: 'bow', mult: D.blades.arco.mult, sure: true, ignoresGuard: true, desc: 'Acerta a casa marcada e atravessa a guarda. Saia dela.' });
  sk('lt_martelo', { name: 'Martelo do V', icon: 'hammer', mult: D.blades.martelo.mult, sure: true, status: [{ id: 'stun', ch: 100, turns: 1 }], desc: 'Esmaga três casas e atordoa. Ande duas casas.' });
  sk('lt_machado', { name: 'Machado do GOAT', icon: 'axe', mult: D.blades.machado.mult, sure: true, status: [{ id: 'bleed', ch: 100, turns: 2, power: 0.04 }], desc: 'Varre a pista na ida e na volta. Chegue a duas casas dele.' });
  sk('lt_empurra', { name: 'Empurrão da Mente', icon: 'vortex', cd: 5, range: [1, 2], mult: 0.4, sure: true, desc: 'Joga você três casas para longe dele.' });
  // entre um golpe grande e outro, uma arma livre voa e ataca como um golpe comum (dá para esquivar). Sem isto ele ficava metade da luta parado
  sk('lt_solta', { name: 'Arma Solta', icon: 'sword', range: [1, LANE], mult: 0.8, accBonus: 6, desc: 'Uma das armas livres voa e ataca, de qualquer distância.' });
  sk('lt_sua', { name: 'Arma da Mente', icon: 'sword', mult: 1, sure: true, enemyOnly: false, kind: 'attack', hidden: true, desc: 'A sua outra arma ataca sozinha.' });

  // ---------- a conta de cada arma ----------
  /** A arma acerta quem está em pp, com ele em ep? A espada sempre chega; a guarda é que muda o estrago. */
  function lands(aim, pp, ep) {
    if (aim.id === 'espada') return true;
    if (aim.id === 'arco') return pp === aim.cell;
    if (aim.id === 'martelo') return Math.abs(pp - aim.cell) <= 1;
    return Math.abs(pp - ep) > L.NEAR;
  }
  /** As casas que ficam marcadas no chão. */
  function cellsOf(aim, pp, ep) { const o = []; if (aim.id === 'espada') return [pp]; for (let i = 0; i < LANE; i++) if (i !== ep && lands(aim, i, ep)) o.push(i); return o; }
  /** Onde o herói estaria depois de cada ação que muda alguma coisa contra as armas (mesmas contas de moveBy). */
  function spots(B) {
    const p = B.p, pp = p.pos, ep = B.e.pos, dir = ep > pp ? 1 : -1, slow = p.status.slow ? 1 : 0, pin = Object.keys(p.status).some(id => D.statuses[id] && D.statuses[id].pin), o = [{ type: 'stay', pos: pp }, { type: 'guard', pos: pp, guard: true }];
    if (pin) return o; const adv = Math.min(Math.max(1, p.d.moveAdv - slow), Math.abs(ep - pp) - 1), ret = Math.max(1, p.d.moveRet - slow), rp = clamp(pp - dir * ret, 0, LANE - 1);
    if (adv > 0) o.push({ type: 'advance', pos: pp + dir * adv }); if (rp !== pp) o.push({ type: 'retreat', pos: rp }); return o;
  }
  const escapes = (B, aims) => spots(B).filter(s => aims.every(a => a.id === 'espada' ? !!s.guard : !lands(a, s.pos, B.e.pos))).map(s => s.type);
  /** O que escapa de tudo o que está armado agora: ['guard'], ['advance', 'retreat']… Vale para os robôs e para os testes. */
  Game.bladesAnswer = B => (B.blades && B.blades.aims.length ? escapes(B, B.blades.aims) : []);
  Game.bladesEscapes = escapes; Game.bladesCells = cellsOf;

  const ready = (T, id) => T.list[id].state === 'float';
  /** Escolhe as próximas armas. Duas na segunda metade; sempre com pelo menos uma saída. */
  function pick(B, f) {
    const T = B.blades, pp = B.p.pos, open = L.ORDER.filter(id => ready(T, id)); if (!open.length) return [];
    const aim = (id, cell) => ({ id, cell: cell === undefined ? pp : cell }), w = id => clamp(1 + 0.8 * (T.fail[id] || 0) - 0.35 * (T.ok[id] || 0), 0.35, 3) * (T.last.includes(id) ? 0.3 : 1), sets = [];
    // as quatro primeiras apresentam uma arma cada, na ordem dos donos
    const fresh = open.filter(id => !T.seen[id]);
    if (T.stage === 1 && fresh.length) for (const id of fresh) { const a = [aim(id)]; if (useful(B, a)) return a; }
    if (T.stage > 1) for (const [a, b] of L.PAIRS) {
      if (!open.includes(a) || !open.includes(b)) continue;
      // a flecha de um par pode fechar uma das saídas em vez de mirar os seus pés: é ela que diz para que lado NÃO ir
      const cells = a === 'arco' || b === 'arco' ? [...new Set(spots(B).map(s => s.pos))] : [pp];
      for (const c of cells) { const s = [aim(a, a === 'arco' ? c : pp), aim(b, b === 'arco' ? c : pp)]; if (useful(B, s)) sets.push([s, w(a) * w(b)]); }
    }
    if (!sets.length) for (const id of open) { const s = [aim(id)]; if (useful(B, s)) sets.push([s, w(id)]); }
    if (!sets.length) return []; let sum = 0; for (const s of sets) sum += s[1]; let r = B.rng.float(0, sum); for (const s of sets) if ((r -= s[1]) <= 0) return s[0]; return sets[sets.length - 1][0];
  }
  // útil: existe saída, e ficar parado não é uma delas (o machado com você colado nele só gastaria a vez)
  const useful = (B, aims) => { const e = escapes(B, aims); return e.length > 0 && !e.includes('stay'); };

  // ---------- Concentração ----------
  function spend(B, f, n, why) {
    const T = B.blades; if (!T || T.broken > 0 || B.over || f.hp <= 0) return;
    T.mind = clamp(T.mind - n, 0, L.MIND); B.emit({ t: 'blade', what: 'mind', value: T.mind, max: L.MIND, why });
    if (T.mind <= 0) breakMind(B, f);
  }
  function breakMind(B, f) {
    const T = B.blades; T.aims = []; T.broken = L.BROKEN; T.breaks++;
    const free = []; for (let i = 0; i < LANE; i++) if (i !== B.p.pos && i !== B.e.pos) free.push(i);
    const drops = []; for (const id of L.ORDER) { const w = T.list[id]; if (w.state === 'out') continue; w.state = 'down'; w.cell = free.splice(B.rng.int(0, free.length - 1), 1)[0]; drops.push({ id, cell: w.cell }); }
    B.emit({ t: 'blade', what: 'break', drops }); B.addStatus(f, 'exposed', L.BROKEN, { src: B.p });
  }
  /** Pisou (ou passou por cima) de uma arma caída: ela volta para o dono e fica fora da luta por um tempo. */
  Game.bladesStep = function (B, f, cell) {
    const T = B.blades; if (!T || f.side !== 'p') return;
    for (const id of L.ORDER) { const w = T.list[id]; if (w.state !== 'down' || w.cell !== cell) continue; w.state = 'out'; w.back = B.round + L.OUT; B.emit({ t: 'blade', what: 'take', id, cell, own: D.blades[id].own, turns: L.OUT }); }
  };
  function lift(B) {
    const T = B.blades, up = []; for (const id of L.ORDER) { const w = T.list[id]; if (w.state === 'down' || (w.state === 'out' && B.round >= w.back)) { up.push({ id, from: w.state, cell: w.cell }); w.state = 'float'; w.cell = null; } }
    // sem nenhuma arma ele não luta: arranca a primeira de volta, mesmo antes da hora
    if (!L.ORDER.some(id => ready(T, id))) { const id = L.ORDER.slice().sort((a, b) => T.list[a].back - T.list[b].back)[0]; T.list[id].state = 'float'; up.push({ id, from: 'out' }); }
    if (up.length) B.emit({ t: 'blade', what: 'lift', list: up });
  }

  // guardada, a espada só raspa: a resposta certa não pode custar quase o mesmo que a errada (medido no arqueiro, que tem pouca defesa)
  const PARRY = Object.assign({}, D.skills.lt_espada, { mult: D.blades.espada.mult * 0.55 });

  // ---------- a regra dele ----------
  RULES.ml_ltz = { name: 'Mente sobre o aço', desc: () => 'Ele não segura arma: as quatro dos outros flutuam pela arena e obedecem à mente dele. Cada uma avisa um turno antes, e cada uma tem uma resposta. Bater nele e responder certo gastam a Concentração; no zero, as armas caem.',
    onStart(c) {
      const list = {}; for (const id of L.ORDER) list[id] = { state: 'float', cell: null, back: 0 };
      c.B.blades = { list, aims: [], mind: L.MIND, broken: 0, breaks: 0, stage: 1, run: 0, seen: {}, last: [], fail: {}, ok: {}, shield: 0, again: false };
      c.B.emit({ t: 'blade', what: 'rise', list: L.ORDER.slice() }); c.B.emit({ t: 'blade', what: 'mind', value: L.MIND, max: L.MIND });
    },
    // começo do turno dele: cai tudo o que foi avisado no turno passado
    onTurn(c) {
      const B = c.B, f = c.f, T = B.blades; if (!T) return;
      if (T.stage === 1 && f.hp / f.d.hpMax <= L.PAIR_AT) { T.stage = 2; B.emit({ t: 'blade', what: 'stage', stage: 2 }); }
      if (f.status.stun && T.broken <= 0 && T.mind > 0) { T.mind = 0; B.emit({ t: 'blade', what: 'mind', value: 0, max: L.MIND, why: 'stun' }); breakMind(B, f); }
      if (T.broken > 0) { T.broken--; if (T.broken === 0) { T.mind = L.MIND; lift(B); B.emit({ t: 'blade', what: 'mind', value: T.mind, max: L.MIND }); T.run = 1; } else return; }
      const aims = T.aims; T.aims = []; T.struck = aims.length > 0;
      for (const a of aims) {
        if (B.over || B.p.hp <= 0) return; const W = D.blades[a.id], hit = lands(a, B.p.pos, f.pos), guarded = B.p.guard; T.list[a.id].state = 'float';
        B.emit({ t: 'blade', what: 'strike', id: a.id, cell: a.id === 'espada' ? B.p.pos : a.cell, hit, guarded });
        let hurt = false;
        if (hit) for (let i = 0; i < (a.id === 'machado' ? 2 : 1) && !B.over; i++) { const r = B.hit(f, B.p, a.id === 'espada' && guarded ? PARRY : D.skills['lt_' + a.id], { i, heavy: true }); if (r && r.hit) hurt = true; }
        if (B.over) return;
        const right = !hit || (a.id === 'espada' && guarded) || !hurt; T[right ? 'ok' : 'fail'][a.id] = (T[right ? 'ok' : 'fail'][a.id] || 0) + 1;
        // o machado bebe o que cortou, como o dono dele
        if (a.id === 'machado' && hurt && f.hp < f.d.hpMax) B.heal(f, Math.max(1, Math.round(B.p.d.hpMax * 0.1 * L.DRINK)), 'vampirico');
        if (right) { B.stats.counters++; spend(B, f, L.ANSWER, 'answer'); if (T.broken > 0) return; }
      }
      if (T.mind < L.MIND) { T.mind = Math.min(L.MIND, T.mind + L.REST); B.emit({ t: 'blade', what: 'mind', value: T.mind, max: L.MIND, why: 'rest' }); }
      for (const id of L.ORDER) { const w = T.list[id]; if (w.state === 'out' && B.round >= w.back) { lift(B); break; } }
    },
    // fim do turno dele: aponta as próximas. Uma vez a cada duas (três em cada quatro depois que volta da morte)
    onEnd(c) {
      const B = c.B, f = c.f, T = B.blades; if (!T || T.broken > 0 || B.over || f.hp <= 0) return;
      if (f.flags.lastKey === 'hold:hold' && T.mind < L.MIND) { T.mind = Math.min(L.MIND, T.mind + L.HOLD); B.emit({ t: 'blade', what: 'mind', value: T.mind, max: L.MIND, why: 'hold' }); }
      if (B.p.status.stun) { T.run = 0; return; }                    // quem está atordoado não tem como responder
      const max = T.again ? 2 : 1; if (T.run >= max) { T.run = 0; return; }
      const aims = pick(B, f); if (!aims.length) { T.run = 0; return; }
      T.run++; T.aims = aims; T.last = aims.map(a => a.id); const first = aims.filter(a => !T.seen[a.id]).map(a => a.id);
      for (const a of aims) { T.seen[a.id] = 1; T.list[a.id].state = 'aim'; }
      B.emit({ t: 'blade', what: 'aim', first, list: aims.map(a => ({ id: a.id, cell: a.cell, cells: cellsOf(a, B.p.pos, f.pos) })) });
    },
    // o escudo do II voa na frente dele: apara um golpe, é jogado longe e leva três rodadas para voltar (com aparo toda rodada, metade
    // do seu dano sumia a luta inteira: medido, 60 turnos)
    onTakeHit(c) {
      const B = c.B, T = B.blades, st = T && T.list.espada.state; if (!T || c.a === c.f || c.o.dot) return c.dmg;
      if (T.broken > 0) return Math.round(c.dmg * (1 + L.BARE));                                  // sem as armas em volta, nada segura o seu golpe: é a hora
      if (T.shield > B.round || (st !== 'float' && st !== 'aim')) return c.dmg;
      T.shield = B.round + L.SHIELD_CD; B.emit({ t: 'blade', what: 'shield' }); return Math.max(1, Math.round(c.dmg * L.SHIELD));
    },
    onHurt(c) { if (c.dmg > 0) spend(c.B, c.f, L.HIT, 'hit'); },
    onHit(c) { if (c.skill.id === 'lt_empurra' && c.dmg > 0) c.B.push(c.t, L.PUSH); },          // é o empurrão que faz o Machado perigoso: joga você para onde ele varre
    // "ele é tão forte que conseguiu voltar a vida": uma vez
    onLethal(c) {
      const B = c.B, f = c.f, T = B.blades; if (!T || T.again) return 0; T.again = true; T.stage = 3; T.aims = []; T.broken = 0; T.mind = L.MIND; T.run = 0;
      for (const id of L.ORDER) { const w = T.list[id]; w.state = 'float'; w.cell = null; } for (const id of ['exposed', 'bleed', 'burn', 'poison', 'plague', 'fixmark', 'stun']) B.removeStatus(f, id);
      B.emit({ t: 'blade', what: 'again', hp: Math.round(f.d.hpMax * L.BACK) }); B.emit({ t: 'blade', what: 'mind', value: L.MIND, max: L.MIND }); return Math.round(f.d.hpMax * L.BACK);
    } };

  // ---------- a cabeça dele: o que faz com o próprio turno ----------
  // As armas são o ataque; o corpo só cuida da distância e da Concentração.
  const choose0 = Game.AI.choose;
  Game.AI.choose = function (B, f) {
    const T = B.blades; if (!T || f !== B.e || !RULES.ml_ltz || !f.d.rules.some(r => r.id === 'ml_ltz')) return choose0(B, f);
    const o = Game.Combat.options(B, f), ok = (t, i) => o.find(x => x.type === t && (i === undefined || x.id === i) && x.ok), d = B.dist(), R = B.rng, done = a => { Game.AI.mark(B, f, a); return a; };
    const act = x => done({ type: x.type, id: x.id });
    if (T.broken > 0) return act(ok('hold') || ok('guard'));                                   // de joelhos: dois turnos seus de graça
    if (d <= 2) {
      const push = ok('skill', 'lt_empurra'); if (push && R.chance(0.6)) return act(push);
      if (!f.flags.lastGuard && ok('guard') && R.chance(0.3)) return act(ok('guard'));
      if (d === 1 && ok('strike') && R.chance(0.45)) return act(ok('strike'));
    }
    if (d <= 2 && ok('retreat') && !ok('retreat').shove && f.pos < LANE - 2 && R.chance(0.35)) return act(ok('retreat'));
    const loose = ok('skill', 'lt_solta'); if (loose && L.ORDER.some(id => ready(T, id)) && R.chance(L.LOOSE[T.stage - 1] * (d <= 3 ? 1 : 0.4))) return act(loose);   // de longe ele só tem isto; com a mesma chance o arqueiro apanhava o dobro
    if (d >= 7 && ok('advance')) return act(ok('advance'));                                     // longe demais o machado nunca teria saída
    return act(ok('hold') || ok('guard') || o.find(x => x.ok));                                 // parado, ele recupera Concentração (onEnd)
  };

  // ---------- quem ele é ----------
  K.LTZ = K.ORDER.length;                                              // o quinto e último: só desce para quem venceu os quatro
  K.CAST.ltz = { name: 'MARLENIOLTZ I', num: 'I', title: 'O líder do Coliseu, o que voltou da morte', origin: 'humano', weapon: null, offhand: null, body: 'light', head: null, ai: 'cauteloso', skills: ['lt_empurra', 'lt_solta'], rule: 'ml_ltz', prize: 'ml_mente',
    profile: { for: 4, agi: 1, def: 4, pre: 3, int: 0, sor: 1 }, look: { sex: 'm', skin: '#86ad58', hair: '#ffe27a', tint: '#f7efdc', plume: '#f0bd48', beard: 14, hairStyle: 18, snout: true, regal: true, eyes: 'mente', scale: 1.3 },      // sem armadura e sem arma (não precisa de nenhuma): o manto, a gola e o resplendor são de src/render/regal.js
    intro: 'As arquibancadas ficam em silêncio. As armas dos quatro começam a tremer.', line: 'Eu voltei da morte para acabar com os MARLENIOS. Sinto esse sangue em você.', defeat: 'Só podia sobrar um... e não sou eu.' };
  K.FORCE.ltz = L.FORCE;
  // o prêmio: o mesmo poder, na mão de quem venceu
  RULES.mente = { name: 'Mente do Primeiro', desc: () => 'A sua arma secundária flutua ao seu lado e ataca sozinha a cada 3 turnos seus, de qualquer distância, com 40% da sua força. Sem secundária, uma cópia da sua arma faz isso com 25%.',
    onTurn(c) {
      const B = c.B, f = c.f, t = c.t; f.flags.mente = (f.flags.mente || 0) + 1; if (f.flags.mente % 3 || B.over || !t || t.hp <= 0 || f.status.stun) return;
      const alt = f.equip && f.equip.alt && f.equip.alt !== 'bare' ? f.equip.alt : null; B.emit({ t: 'blade', what: 'ally', side: f.side, weapon: alt || (f.equip && f.equip.weapon) || null });
      B.hit(f, t, Object.assign({}, D.skills.lt_sua, { mult: alt ? 0.4 : 0.25 }), { free: true, noReact: true });
    } };
  D.items.ml_mente = { id: 'ml_mente', slot: 'charm', tier: 4, rarity: 'legend', excl: true, price: 0, sell: 0, relic: 'ceu', sky: true, name: 'Mente do Primeiro', icon: 'eye', rule: 'mente', blurb: RULES.mente.desc() + ' O prêmio de MARLENIOLTZ I.' };
})(typeof window !== 'undefined' ? window : globalThis);
