/* Inteligência de batalha — cinco níveis: Selvagem, Social, Inteligente, Gladiador e Boss.
 *
 * Antes todo inimigo pontuava as ações do mesmo jeito (src/game/ai.js): quase ninguém guardava (0% a 2% dos turnos, medido em 12
 * famílias) e quem repetia sempre o mesmo ataque vencia tanto quanto quem jogava bem. Agora cada inimigo tem um nível:
 *   Selvagem     corre para cima e repete o golpe de que gosta. Não guarda, não bebe, não vê a sua guarda nem as armadilhas.
 *   Social       luta por instinto e erra de vez em quando. Só se encolhe na guarda depois de apanhar forte.
 *   Inteligente  faz a conta antes de agir: quanto o golpe tira, quanto ele leva de volta, a que distância cada um fica. Não bate na
 *                sua guarda, guarda quando o seu golpe forte está pronto e devolve o que segurou (Revide).
 *   Gladiador    + decora: o mesmo golpe três vezes em cinco turnos passa a errar, e o pesado que você sempre guarda ele segura mais um turno.
 *   Boss         + lê tudo isso melhor, espera você entrar no alcance e escolhe a hora do pesado (preso, encurralado, sem saída).
 *
 * A conta usa Game.Combat.estimate (a mesma fórmula do golpe, sem sorteio). O que ela não sabe avaliar (assinaturas, invocar, voar,
 * puxar...) continua com a nota do instinto, na mesma escala. O que o jogador faz fica anotado em B.seen, só naquela luta. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, C = Game.Combat, AI = Game.AI;
  const { clamp } = AoB, LANE = Game.LANE;

  // ---------- os cinco níveis ----------
  D.mindOrder = ['selvagem', 'social', 'inteligente', 'gladiador', 'boss'];
  /* n: 0 a 4. temp: quanto a escolha varia (alto = mais solta). revide: bônus do golpe depois de segurar um na guarda. decora: esquiva
   * extra contra o golpe repetido. segura: chance de segurar o pesado que você sempre responde igual. */
  D.minds = {
    selvagem:    { n: 0, name: 'Selvagem',    icon: 'fang',  color: '#c0603a', desc: 'Corre para cima e repete o mesmo golpe. Não guarda, não bebe poção e pisa em armadilha.', tip: 'Guarde, recue e deixe ele errar.' },
    social:      { n: 1, name: 'Social',      icon: 'mug',   color: '#b9a27a', desc: 'Luta por instinto e erra de vez em quando. Só guarda depois de apanhar forte.', tip: 'Pressione: ele se perde quando apanha.' },
    inteligente: { n: 2, name: 'Inteligente', icon: 'eye',    color: '#6fb0d8', temp: 8.5, revide: 0.7, decora: 10, conta: 4, desc: 'Calcula antes de agir. Não bate na sua guarda, guarda o seu golpe forte, devolve com Revide e percebe quando você só repete.', tip: 'Não bata na guarda dele: use Finta ou espere abrir.' },
    gladiador:   { n: 3, name: 'Gladiador',   icon: 'helm', color: '#e0b04a', temp: 6.5, revide: 0.8, decora: 14, conta: 3, segura: 0.3, desc: 'Decora o seu jeito de lutar: o mesmo golpe três vezes em cinco turnos passa a errar, e o pesado que você sempre guarda ele segura.', tip: 'Varie os golpes e a resposta ao golpe pesado.' },
    boss:        { n: 4, name: 'Boss',        icon: 'crown',  color: '#e05a4a', temp: 4.5, revide: 1, decora: 22, conta: 3, segura: 0.5, desc: 'Lê a luta inteira: espera você entrar no alcance, solta o pesado quando você não tem saída e quase nunca erra a escolha.', tip: 'Guarde recursos, nunca repita o plano e não fique encurralado.' },
  };
  const MIND = Game.MIND = D.minds;
  D.statuses.revide = { name: 'Revide', icon: 'guard', kind: 'good', stack: 1, desc: 'Segurou um golpe na guarda: o próximo golpe dele sai mais forte.' };

  // ---------- quem tem qual nível ----------
  // pelo que a pessoa É: bicho e morto sem dono são selvagens; gente da estrada briga; quem vive de lutar é gladiador; quem manda é Boss
  const WILD = { lobo: 1, morto: 1, carnical: 1, afogado: 1, corrompido: 1 };
  const ENC = { bandido: 'social', ladrao: 'social', salteador: 'social', guardiao: 'inteligente', procurado: 'inteligente', duelista: 'gladiador', vulto: 'selvagem' };
  const REGION = { morto: 'selvagem', wolf: 'selvagem', raider: 'social', cult: 'inteligente', guard: 'inteligente', hunter: 'inteligente', wager: 'social', duel: 'gladiador' };
  /** O nível de um oponente. `mind` no próprio def (feito à mão) vale mais que a regra. */
  Game.mindOf = function (def) {
    if (!def) return null; if (def.mind && MIND[def.mind]) return def.mind;
    const c = def.creature;
    if (def.king || def.wrath || def.final) return 'boss';
    if (def.colis) return def.colis.id === 'goat' || def.colis.id === 'ltz' ? 'boss' : 'gladiador';
    if (D.rivals && D.rivals[def.id] && !def.quick) {          // a escada das ligas: cresce com a divisão, e o chefe de cada cidade é Boss
      const v = def.div || 0;
      if (def.boss || (def.champion && v >= 9)) return 'boss';
      if (def.champion || v >= 5) return 'gladiador';
      return v >= 1 ? 'inteligente' : def.level <= 1 ? 'social' : 'social';
    }
    if (def.trial) return 'gladiador';
    if (def.heart) return 'selvagem'; if (WILD[c]) return 'selvagem';
    if (def.prowl) return 'selvagem';
    if (def.vigil) return def.vigil.wave >= def.vigil.of ? 'gladiador' : 'selvagem';
    if (def.enc) return ENC[def.enc.role] || 'social';
    if (def.region && def.role) return REGION[def.role] || 'inteligente';
    if (def.cave) return def.cave.room >= 2 ? 'inteligente' : 'social';
    if (def.journey) return def.journey.ch === 1 ? 'inteligente' : 'social';
    if (def.unlock) return def.unlock.role === 'camp' ? 'inteligente' : 'social';
    if (def.id === 'duel_easy') return 'social'; if (def.id === 'duel_normal') return 'inteligente'; if (def.id === 'duel_hard') return 'gladiador';
    if (def.tour) return def.champion ? 'gladiador' : def.tour === 1 ? 'social' : 'inteligente';
    if (def.immoral) return 'social';
    return 'inteligente';                                       // vampiros, ritos, cartazes, caçadores, anjos
  };

  // ---------- o que o jogador faz (memória de uma luta) ----------
  const hits = a => a.type === 'strike' || a.type === 'throw' || (a.type === 'skill' && D.skills[a.id] && (D.skills[a.id].kind === 'attack' || D.skills[a.id].kind === 'cast'));
  const seenOf = B => B.seen || (B.seen = { charge: { hit: 0, guard: 0, back: 0, other: 0 }, guard: { hit: 0, guard: 0, back: 0, other: 0 }, open: { hit: 0, guard: 0, back: 0, other: 0 }, last: [], read: null });
  /** Chamado a cada ação do jogador, antes de ela acontecer. */
  Game.mindSee = function (B, a) {
    const e = B.e, M = MIND[e.mind]; if (!M) return; const S = seenOf(B);
    S[e.charging ? 'charge' : e.guard ? 'guard' : 'open'][hits(a) ? 'hit' : a.type === 'guard' ? 'guard' : a.type === 'retreat' ? 'back' : 'other']++;
    const bonus = Game.mindReads(B, a), k = keyOf(a); e.flags.wary = bonus;
    if (bonus && S.read !== k) { S.read = k; C.emit(B, { t: 'ench', id: 'decorou', side: 'e', skill: a.id }); }
    S.last.push(k); if (S.last.length > M.conta + 1) S.last.shift(); if (S.read && S.last.filter(x => x === S.read).length < 2) S.read = null;      // parou de repetir: ele esquece
  };
  const keyOf = a => a.type + ':' + (a.id || a.type);
  /** Decorado: o mesmo golpe pela terceira vez em cinco ações (o Inteligente demora mais: quarta em seis). Devolve a esquiva a mais que ele ganha contra esta ação (0 = não leu).
   *  A tela usa a mesma conta para marcar o botão antes de você gastar o turno. */
  Game.mindReads = function (B, a) {
    const e = B.e, M = MIND[e.mind]; if (!M || !M.decora || !hits(a) || e.status.stun || e.status.blind || !B.seen) return 0;
    return B.seen.last.filter(x => x === keyOf(a)).length >= M.conta - 1 ? Math.round(M.decora * (a.type === 'strike' ? 0.5 : 1)) : 0;      // o golpe simples é o pão de cada dia (e o arqueiro só tem ele): metade
  };
  /** A guarda dele segurou um golpe: o próximo sai mais forte. No Gladiador e no Boss dura um turno a mais: dá para carregar o pesado
   *  com o Revide pronto (e o aviso do pesado é a chance de responder). */
  Game.mindBlocked = function (B, f) { const M = MIND[f.mind]; if (M && M.revide && f.hp > 0 && !f.status.revide) B.addStatus(f, 'revide', M.n >= 3 ? 3 : 2, { power: M.revide, src: f }); };

  /** Segurar o golpe pesado: chega a hora de soltar e você está de guarda (ou fora do alcance), como das outras vezes. Ele espera mais
   *  um turno com o golpe armado — e, se você saiu do alcance, anda até você. Uma vez por golpe, e nunca na primeira vez que você
   *  responde assim: o primeiro pesado da luta é sempre honesto, para dar para aprender. */
  Game.mindHold = function (B, f) {
    const M = MIND[f.mind], ch = f.charging; if (!M || !M.segura || ch.held || ch.second || (f.flags.heldAt !== undefined && B.round - f.flags.heldAt < 9)) return false;      // raro: segurar todo pesado só esticava a luta
    const sk = D.skills[ch.skill], o = f.side === 'p' ? B.e : B.p; if (sk.snuff || sk.lands || sk.kind === 'buff' || o.status.stun || f.status.voo) return false;
    const r = C.skillRange(f, sk), d = C.dist(B), out = d > r[1], up = o.guard && !sk.ignoresGuard; if (!out && !up) return false;
    const n = seenOf(B).charge[up ? 'guard' : 'back']; if (n < 2 || !B.rng.chance(clamp(M.segura + 0.1 * (n - 2), 0, 0.9))) return false;
    if (out && !Object.keys(f.status).some(id => D.statuses[id] && D.statuses[id].pin)) C.moveBy(B, f, Math.min(f.d.moveAdv, d - r[1]), 'advance');
    if (B.over || !f.charging) return true;                     // a armadilha no caminho pode ter acabado com a conta (ou com ele)
    ch.held = true; f.flags.heldAt = B.round; B.log.push(f.side + ':holdcharge'); C.emit(B, { t: 'telegraph', side: f.side, skill: sk.id, tell: sk.tell, held: true });
    return true;
  };

  // ---------- a conta ----------
  const strikeOf = f => ({ id: 'strike', mult: f.d.W.shot || 1, pierce: f.d.W.pierce || 0, kind: 'attack', status: [], hits: 1 });
  const pinned = f => Object.keys(f.status).some(id => D.statuses[id] && D.statuses[id].pin);
  /** Golpe que a conta sabe avaliar: dano e estados simples. O resto (assinatura, colheita, puxão, mergulho...) fica com o instinto. */
  const plain = sk => (sk.kind === 'attack' || sk.kind === 'cast') && !sk.snuff && !sk.lands && !sk.special && !sk.pull && !sk.consume && !sk.below && !sk.needsFoe && !sk.flameAll && !sk.dawn && !sk.silences && !(sk.status || []).some(s => s.id === 'lit');
  /** As técnicas de `f` que estarão prontas no próximo turno dele e alcançam a `d` casas. */
  function ready(f, d, heavy) {
    const out = []; if (f.status.silence && f.status.silence.turns > 1) return out;
    for (const id of f.skills) {
      const sk = D.skills[id]; if (!sk || (sk.kind !== 'attack' && sk.kind !== 'cast') || (!heavy && sk.heavy) || (f.cd[id] || 0) > 1) continue;
      if (((sk.cost && sk.cost.mp) || 0) > f.mp + f.d.mpRegen || ((sk.cost && sk.cost.res) || 0) > f.res || (sk.flame && (f.flame || 0) < sk.flame)) continue;
      if ((sk.needs === 'shield' && !f.d.isShield) || (sk.needs === 'bow' && !f.d.isBow)) continue;
      const r = C.skillRange(f, sk); if (d > r[1] || d < (sk.dash || sk.range === 'weapon' ? 1 : r[0])) continue; out.push(sk);
    }
    return out;
  }
  /** Quanto o outro pode tirar no próximo turno dele, a `d` casas: mistura o golpe comum com o melhor golpe pronto (mix). */
  function threat(B, o, f, d, guard, mix) {
    if (o.status.stun || o.status.rendido) return 0;
    let base = 0, best = 0; if (d <= o.d.range[1]) base = best = C.estimate(B, o, f, strikeOf(o), { dist: d, guard }).total;
    for (const sk of ready(o, d)) best = Math.max(best, C.estimate(B, o, f, sk, { dist: d, guard }).total);
    return base + (best - base) * mix;
  }
  function follow(B, f, o, d) {
    let best = d <= f.d.range[1] ? C.estimate(B, f, o, strikeOf(f), { dist: d, guard: false }).total : 0;
    for (const sk of ready(f, d)) best = Math.max(best, C.estimate(B, f, o, sk, { dist: d, guard: false }).total);
    return best;
  }
  /** Como o jogador deve reagir, pelo que já fez nesta luta (com um palpite de partida). → { hit, guard, back } somando 1 */
  function react(B, ctx, prior, learns) {
    const s = learns ? seenOf(B)[ctx] : null, p = Object.assign({}, prior); if (s) for (const k in p) p[k] += s[k] * 1.2;
    const t = p.hit + p.guard + p.back || 1; return { hit: p.hit / t, guard: p.guard / t, back: p.back / t };
  }

  /** Nota de cada ação simples: 50 = um golpe comum daqui. Uma unidade (u) = o que um golpe comum dele costuma tirar. */
  function judge(B, f, M, sc) {
    const o = f.side === 'p' ? B.e : B.p, d = C.dist(B), W = AI.PERS[f.ai] || AI.PERS.tatico, smart = M.n >= 3, mix = 0.35 + 0.2 * (M.n - 1);
    const fhp = Math.max(f.hp, f.d.hpMax * 0.15), ohp = Math.max(o.hp, o.d.hpMax * 0.12), G = 0.55, ideal = AI.idealRange(f);
    const u = Math.max(1, C.estimate(B, f, o, strikeOf(f), { dist: Math.max(1, Math.min(f.d.range[1], ideal[1])), guard: false }).total) / ohp;
    const adv = Math.max(1, f.d.moveAdv - (f.status.slow ? 1 : 0)), oAdv = Math.max(1, o.d.moveAdv - (o.status.slow ? 1 : 0)), oPin = pinned(o);
    const reach = x => x <= o.d.range[1] || ready(o, x).length > 0;
    // para onde o jogador vai: quem alcança fica e bate; quem não alcança anda (a não ser preso)
    const next = x => (reach(x) || oPin || o.status.stun ? x : Math.max(1, x - oAdv));
    // Um turno a mais de vida vale o que ele rende (um golpe): a vida perdida é medida nessa moeda. Sem isto quem estava perdendo
    // guardava 47% dos turnos só para demorar mais a cair (medido), sem ganhar uma luta a mais
    const plainT = C.estimate(B, o, f, strikeOf(o), { dist: Math.min(o.d.range[1], Math.max(o.d.range[0], 1)), guard: false }).total, lam = clamp(u * fhp / Math.max(1, plainT), 0.0, 9) / fhp;
    const T = (x, guard) => threat(B, o, f, x, guard, mix), F = x => follow(B, f, o, x), TN = (x, guard) => T(x, guard) * lam;
    const open = react(B, 'open', { hit: 4, guard: 0.6, back: 0.4 }, smart), vsG = react(B, 'guard', { hit: 3, guard: 0.7, back: 0.5 }, smart);
    const val = (deal, x, extra = 0) => { const kill = deal >= o.hp ? 1.2 : 0; return deal / ohp + kill + extra - open.hit * TN(x, false) + G * F(next(x)) / ohp; };
    const legal = C.strikeLegal(B, f).ok, Vs = legal ? val(C.estimate(B, f, o, strikeOf(f), {}).total, d) : null;
    const statusWorth = list => { let v = 0; for (const s of list || []) { const def = D.statuses[s.id]; if (!def || o.status[s.id] || (s.chance && s.chance < 0.2)) continue; const ch = s.chance || 1;
      if (s.id === 'stun') v += (o.flags.stunImmune > 0 ? 0 : 0.9 * TN(d, false)) * ch;
      else if (s.power) v += Math.min(0.5, s.power * (s.turns || 2)) * o.d.hpMax / ohp * 0.8 * ch; else if (def.kind === 'bad') v += 0.22 * u * ch; } return v; };
    const V = new Map(), waited = f.flags.waited || 0, hpr = f.hp / f.d.hpMax;
    for (const x of sc) {
      const a = x.a, sk = a.type === 'skill' ? D.skills[a.id] : null;
      if (a.type === 'strike') V.set(x, Vs);
      else if (a.type === 'throw') { const Th = f.d.thr; if (Th.kind !== 'rede') V.set(x, val(C.estimate(B, f, o, { id: 'throw', kind: 'attack', mult: 1, accBonus: Th.acc, pierce: Th.pierce, status: Th.status, hits: 1, range: Th.range }, { atk: Th.atk }).total, d, statusWorth(Th.status) - 0.12 * u)); }
      else if (sk && sk.heavy && plain(sk)) {
        // o golpe pesado custa dois turnos e avisa: só vale contra quem não tem como responder bem (preso, encurralado, sem fôlego) ou
        // contra quem costuma trocar golpes. Quem sempre sai do alcance faz ele desistir do pesado
        const r = C.skillRange(f, sk), back = Math.min(Math.max(1, o.d.moveRet - (o.status.slow ? 1 : 0)), o.side === 'p' ? o.pos : LANE - 1 - o.pos);
        const canLeave = !oPin && !sk.dash && (d + back > r[1] || (back === 0 && d <= 1 && (o.flags.kicked | 0) <= (o.d.m.shoves | 0)));
        const R = react(B, 'charge', { hit: 1.1, guard: 1.3, back: canLeave ? 1.2 : 0 }, smart); if (!canLeave) R.back = 0;
        const full = C.estimate(B, f, o, sk, { guard: false }).total, half = C.estimate(B, f, o, sk, { guard: true }).total, n = R.hit + R.guard + R.back;
        const land = (R.hit * full + R.guard * half) / n;
        V.set(x, 0.92 * land / ohp - (R.hit / n) * TN(d, false) - (R.back / n) * 0.35 * TN(d, false) + (0.75 - 0.6 * R.guard / n) * u * W.heavy + (canLeave ? 0 : 0.25 * u) + statusWorth(sk.status) * 0.5);
      }
      else if (sk && plain(sk)) V.set(x, val(C.estimate(B, f, o, sk, {}).total, sk.dash ? 1 : d, statusWorth(sk.status) - 0.004 * (sk.cost.mp || 0) * u));
      else if (a.type === 'guard') { const hold = vsG.hit, g2 = next(d); V.set(x, -hold * TN(d, true) + (G * F(g2) + (M.revide || 0) * hold * (reach(d) ? F(g2) : 0)) / ohp + (f.style === 'muralha' ? 0.2 * u : 0) + (T(d, false) >= f.hp && T(d, true) < f.hp ? 0.5 * u : 0) - (reach(d) ? 0 : 0.25 * u)
        // longe de um atirador, guardar só gasta as flechas dele e a paciência de quem joga: quem luta de perto fecha a distância
        - (F(d) <= 0 && reach(d) ? 0.45 * u : 0)); }
      else if (a.type === 'hold') V.set(x, -open.hit * TN(d, false) + G * F(next(d)) / ohp + (f.style === 'predador' ? 0.5 * u : 0));
      else if (a.type === 'advance') {
        const x1 = Math.max(1, d - adv), trap = B.traps.some(t => t.owner !== f.side && t.cell > Math.min(f.pos, o.pos) && t.cell < Math.max(f.pos, o.pos));
        // ninguém alcança ninguém: quem luta de perto usa o turno para chegar, em vez de os dois ficarem se olhando
        V.set(x, -open.hit * TN(x1, false) + G * F(next(x1)) / ohp - (trap ? 0.8 * u : 0) + (f.d.range[1] <= 3 && T(x1, false) <= 0 ? 0.22 * u : 0));
      }
      // Salto (#117): é um avanço até colar; a conta é a mesma, sem pisar em armadilha
      // (e contra arco ou besta vale mais: colado, o outro fica dentro do alcance mínimo e as flechas param)
      else if (sk && sk.leap) V.set(x, -open.hit * TN(1, false) + G * F(next(1)) / ohp + (f.d.range[1] <= 3 && T(1, false) <= 0 ? 0.22 * u : 0) + (!o.d.W.dry && (o.d.W.cls === 'bow' || o.d.W.cls === 'xbow') ? 0.4 * u : 0) - 0.004 * sk.cost.mp * u);
      else if (a.type === 'retreat') {
        const room = f.side === 'p' ? f.pos : LANE - 1 - f.pos, x1 = a.shove ? d + Math.min(Game.SHOVE, o.side === 'p' ? o.pos : LANE - 1 - o.pos) : d + Math.min(Math.max(1, f.d.moveRet - (f.status.slow ? 1 : 0)), room);
        V.set(x, x1 === d ? -9 : -open.hit * TN(x1, false) + G * F(next(x1)) / ohp - (f.flags.lastBack !== undefined && B.round - f.flags.lastBack <= 1 ? 0.5 * u : 0) - (f.d.range[1] <= 2 && !a.shove ? 0.3 * u : 0));
      }
    }
    // Imagem e afins: o que ele deixa de levar agora, mais um pouco dos turnos seguintes
    for (const x of sc) { const sk = x.a.type === 'skill' ? D.skills[x.a.id] : null; if (sk && sk.self && sk.self.some(s => s.id === 'mirror') && !f.status.mirror && T(d, false) > 0) V.set(x, -0.4 * open.hit * TN(d, false) + G * F(next(d)) / ohp + 0.45 * u); }
    // sem golpe legal daqui, a melhor posição vale o que o instinto dá a "chegar perto" (70), e as outras se medem por ela
    let ref = Vs, top = 50; if (ref === null) { ref = -1e9; for (const [x, v] of V) if (['advance', 'guard', 'hold', 'retreat'].includes(x.a.type)) ref = Math.max(ref, v); top = 66; }
    for (const [x, v] of V) x.s = clamp(top + 50 * (v - ref) / u, -60, 150);
    // o que o instinto pontua baixo demais: preparar-se enquanto o outro ainda não alcança
    const safe = T(d, false) <= 0;
    for (const x of sc) {
      const a = x.a, sk = a.type === 'skill' ? D.skills[a.id] : null; if (V.has(x)) continue;
      if (sk && (sk.kind === 'buff' || sk.kind === 'trap') && safe) x.s += 30;
      if (a.type === 'swap' && !legal && x.s >= 30) x.s += 34 * W.kite;                                                // o caçador abre a luta com o tiro das costas, mesmo que seja um só
      if (sk && sk.blink && f.d.range[1] <= 2 && d >= 4) x.s += 16;                                                    // lutador de perto, longe: chega num turno só
      if (a.type === 'item') itemNote(B, f, o, x, { T: T(d, false), lam, u, fhp, ohp, safe, hpr, ref, top, d, F: F(d) });
    }
    // esperar tem limite: a luta anda mesmo que ninguém queira entrar primeiro
    for (const x of sc) if (x.a.type === 'hold' || x.a.type === 'guard') { x.s -= 9 * waited + 6 + (x.a.type === 'guard' ? 44 * (f.flags.gHeat || 0) : 0); if (!legal && waited >= 2) x.s = -90; if (x.a.type === 'guard' && f.guardNo) x.s = -90; }
    // o jeito de cada um: um golpe preferido e a pressa, sorteados pelo nome (sempre os mesmos na mesma pessoa)
    const H = habit(f); for (const x of sc) { if (x.a.type === 'skill' && x.a.id === H.fav) x.s += 5; if (x.a.type === 'hold' || x.a.type === 'guard') x.s += 6 * (H.calm - 0.5); }
    // não repetir: cada vez seguida que faz a mesma coisa, ela vale menos
    for (const x of sc) if (x.a.type + ':' + x.a.id === f.flags.lastKey && (x.a.type === 'strike' || x.a.type === 'skill' || x.a.type === 'throw')) x.s -= 4 * Math.min(3, f.flags.sameKey || 1);
    return sc;
  }
  /** Itens que não são poção de vida: bomba e pó contam como golpe; fumaça e barreira pelo que evitam; fúria pelo que rende. */
  function itemNote(B, f, o, x, k) {
    const use = D.consumables[x.a.id].use, note = v => { x.s = clamp(k.top + 50 * (v - k.ref) / k.u, -60, 130); }, base = -k.T * k.lam + 0.55 * k.F / k.ohp;
    if (use.heal) { if (k.T >= f.hp && x.s > 0) x.s += 20; return; }
    if (use.throw) { const t = use.throw; let v = base + (t.dmg ? (14 + f.level * 4) * t.dmg * f.dmgMul / k.ohp : 0); if (t.status === 'stun') v += o.flags.stunImmune > 0 ? -1 : k.T * k.lam; else if (t.power) v += t.power * (t.turns || 2) * o.d.hpMax / k.ohp * 0.8; else v += 0.35 * k.u; if (o.status[t.status]) v -= 0.6 * k.u; note(v); return; }
    if (use.status === 'evade') { if (!f.status.evade) note(base + (use.turns || 1) * 0.8 * Math.max(k.T * k.lam, k.d <= 3 ? 0.4 * k.u : 0)); return; }
    if (use.barrier) { if (!f.status.barrier) note(base + use.barrier * f.d.hpMax * k.lam * 0.75); return; }
    if (use.status === 'fury') { if (!f.status.fury) note(base + (k.safe ? 0.9 : 0.55) * k.u); }
  }
  /** Manias de cada um, pelo nome: não mudam entre lutas, então dá para aprender quem é quem. */
  const HABIT = new Map();
  function habit(f) {
    const key = f.id + '|' + f.name; let h = HABIT.get(key); if (h) return h;
    const r = AoB.makeRng(AoB.hashStr(key) || 1), list = f.skills.filter(id => D.skills[id] && plain(D.skills[id]));
    h = { fav: list.length ? r.pick(list) : null, calm: r.float() }; if (HABIT.size > 200) HABIT.clear(); HABIT.set(key, h); return h;
  }

  // ---------- a escolha ----------
  const best = sc => sc.reduce((a, b) => (b.s > a.s ? b : a));
  Game.mindChoose = function (B, f) {
    const M = MIND[f.mind], n = M.n, o = f.side === 'p' ? B.e : B.p, F = f.flags; let sc = AI.score(B, f, n === 0 ? { noise: 0.35, reads: false } : n === 1 ? { noise: 0.3 } : { noise: 0, reads: true });
    const done = x => { const a = { type: x.a.type, id: x.a.id }; AI.mark(B, f, a); return a; };
    if (!sc.length) return done({ a: { type: 'guard', id: 'guard' } });
    const must = best(sc); if (must.s >= 300 || sc.length === 1) return done(must);              // deveres da luta (apagar a chama, mergulhar, de joelhos)
    if (n === 0) {
      // Selvagem: só para a frente. A repetição é a marca dele, e é o que dá para aprender a punir
      const raw = sc.filter(x => !['guard', 'hold', 'item'].includes(x.a.type)); if (raw.length) sc = raw;
      const need = sc.find(x => x.a.type === 'advance'); if (need && !C.strikeLegal(B, f).ok && f.d.range[1] <= 3) need.s = Math.max(need.s, 78);
      const again = sc.find(x => x.a.type + ':' + x.a.id === F.lastKey && x.s > 0 && (x.a.type === 'strike' || (x.a.type === 'skill' && plain(D.skills[x.a.id]) && !D.skills[x.a.id].heavy)));
      return done(again && B.rng.chance(0.45) ? again : best(sc));
    }
    if (n === 1) {
      // Social: apanhou forte (ou está mal) e o outro alcança? Encolhe-se na guarda, às vezes. E erra: um em cada seis turnos sai sem pensar
      const hurt = (F.lastHp === undefined ? 0 : F.lastHp - f.hp) / f.d.hpMax; F.lastHp = f.hp;
      const g1 = sc.find(x => x.a.type === 'guard');
      if (g1 && !F.lastGuard && C.dist(B) <= o.d.range[1] + 1 && B.rng.chance(hurt >= 0.14 ? 0.42 : f.hp < f.d.hpMax * 0.35 ? 0.22 : 0.05)) return done(g1);
      if (B.rng.chance(0.16)) { const any = sc.filter(x => ['strike', 'advance', 'hold', 'guard'].includes(x.a.type) || (x.a.type === 'skill' && plain(D.skills[x.a.id]))); if (any.length) return done(B.rng.pick(any)); }
      return done(best(sc));
    }
    judge(B, f, M, sc);
    // sorteio pesado: as boas escolhas saem quase sempre, a melhor não sai sempre. Quanto mais esperto, mais perto da melhor
    const top = best(sc).s, near = sc.filter(x => x.s > top - 4 * M.temp && x.s > -50); if (!near.length) return done(best(sc));
    let sum = 0; for (const x of near) sum += x.w = Math.exp((x.s - top) / M.temp);
    let r = B.rng.float(0, sum); for (const x of near) { r -= x.w; if (r <= 0) return done(x); } return done(near[near.length - 1]);
  };
  Game.mindDebug = { judge, threat, follow, react, habit, plain };
})(typeof window !== 'undefined' ? window : globalThis);
