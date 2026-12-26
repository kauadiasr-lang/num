/* IA dos inimigos — pontuação de utilidade com personalidades. Cada rival tem uma `ai` que muda COMO ele ocupa a pista:
 * brutos avançam e telegrafam, caçadores abrem distância, duelistas esquivam e contra-atacam, magos mantêm distância e fazem barreiras,
 * cautelosos guardam, táticos armam armadilhas. Ruído aleatório (±25%) evita que seja decorável, sempre via o RNG semeado da luta. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  // aggr: apetite de bater; guard: apetite de guardar; kite: quer manter distância; heavy: frequência de golpes pesados; trap: armadilhas; evade: esquivas; reads: chance de "ler" a guarda do jogador
  const PERS = {
    bruto:     { aggr: 1.15, guard: 0.15, kite: 0.0, heavy: 1.3, trap: 0.3, evade: 0.1, reads: 0.3, trapAware: 0.0 },
    cauteloso: { aggr: 0.7,  guard: 0.7,  kite: 0.1, heavy: 0.8, trap: 0.4, evade: 0.2, reads: 0.55, trapAware: 0.7 },
    cacador:   { aggr: 0.85, guard: 0.2,  kite: 1.0, heavy: 1.0, trap: 0.8, evade: 0.4, reads: 0.4, trapAware: 0.6 },
    duelista:  { aggr: 0.95, guard: 0.2,  kite: 0.2, heavy: 0.9, trap: 0.3, evade: 0.9, reads: 0.5, trapAware: 0.5 },
    mago:      { aggr: 0.85, guard: 0.15, kite: 0.8, heavy: 1.1, trap: 0.3, evade: 0.4, reads: 0.45, trapAware: 0.5 },
    tatico:    { aggr: 0.9,  guard: 0.35, kite: 0.3, heavy: 1.0, trap: 1.0, evade: 0.5, reads: 0.6, trapAware: 0.8 },
  };
  // quanto de vida sobra quando cada personalidade bebe: o cauteloso cedo, o bruto só quase caindo
  const DRINK = { bruto: 0.22, cauteloso: 0.45, cacador: 0.32, duelista: 0.3, mago: 0.35, tatico: 0.38 };
  const idealRange = f => {
    const r = f.d.range, cls = f.d.W.cls;
    if (cls === 'bow') return [3, 6]; if (cls === 'staff') return [2, 4]; if (cls === 'spear') return [2, 3];
    return [Math.max(1, r[0]), r[1]];
  };

  function choose(B, f) {
    const C = Game.Combat, o = f.side === 'p' ? B.e : B.p, W = PERS[f.ai] || PERS.tatico, aggr = W.aggr + f.aggr;
    const d = C.dist(B), hpr = f.hp / f.d.hpMax, ohpr = o.hp / o.d.hpMax, ideal = idealRange(f), sc = [];
    const push = (a, s) => sc.push({ a, s: s * B.rng.float(0.75, 1.25) });
    const readsGuard = o.guard && B.rng.chance(W.reads);                // enxergou a guarda do jogador
    const atkMul = readsGuard ? 0.4 : 1;
    const lastHeavy = f.flags.lastHeavyRound === undefined ? -9 : f.flags.lastHeavyRound;
    // nunca spamma golpe pesado: precisa de um respiro entre eles. Depois de um pesado que saiu no ar, o respiro é maior: sem isso
    // o bruto avisava de novo assim que o herói voltava, o herói recuava de novo e a luta virava um vaivém sem dano (medido: Muralha
    // hábil contra o Orgrim, 2/3 dos turnos avançando e recuando, 46 turnos; o Orgrim avisava 17 pesados por luta). Pesado aparado
    // pela guarda conta igual (combat.js marca whiffRound nos dois casos)
    const sinceWhiff = f.flags.whiffRound === undefined ? 9 : B.round - f.flags.whiffRound;
    const heavyOk = B.round - lastHeavy >= 2 && sinceWhiff >= 3;
    const hasTrapOwn = B.traps.some(t => t.owner === f.side);
    const opts = C.options(B, f);

    for (const op of opts) {
      if (!op.ok) continue;
      if (op.type === 'strike') push(op, (d >= ideal[0] && d <= ideal[1] ? 52 : 40) * aggr * atkMul);
      else if (op.type === 'skill') {
        const sk = D.skills[op.id];
        if (sk.heavy) { if (heavyOk && !o.status.stun) push(op, 78 * W.heavy * aggr * atkMul * (hpr < 0.3 ? 0.8 : 1)); continue; }
        if (sk.special) { push(op, 90 * atkMul); continue; }                // assinaturas do estilo, quando liberadas pelo recurso
        if (sk.kind === 'heal') { if (hpr < 0.45) push(op, 95); continue; }
        // feitiços do Mercado Arcano: cada um tem a sua hora (sem eles a IA nunca os escolhe, então os rivais de sempre não mudam)
        if (sk.blink) { const melee = f.d.range[1] <= 2; if ((melee && d >= 3) || (!melee && d <= 1)) push(op, 70); continue; }
        // puxar só vale para quem bate de perto e está longe; o Gemido (feeds) também serve colado, se houver Praga para piorar
        if (sk.pull) { if (f.d.range[1] <= 2 && d >= 3) push(op, 62); else if (sk.feeds && o.status[sk.feeds] && d <= sk.range[1]) push(op, 44 * atkMul); continue; }
        if (sk.consume) { const n = Object.keys(o.status).filter(id => D.statuses[id] && D.statuses[id].kind === 'bad').length; push(op, n ? 50 + 18 * n : 30); continue; }
        if (sk.anchor) { if (o.charging && hpr > 0.5) push(op, 74); continue; }
        // Morto-Vivo (src/game/sublineages.js): o Devorar só fica legal abaixo de 25% — é o golpe de fechar; o Estouro vale mais
        // quanto mais Praga houver para colher; Fingir de Morto é para quando o golpe dele vem (perto ou carregando)
        if (sk.below) { push(op, 92 * atkMul); continue; }
        // com 1 camada o Estouro rende pouco e apaga o bônus da Fome Sem Fim: espera juntar 2 (com 3, é o melhor golpe da vez)
        if (sk.needsFoe) { const n = (o.status[sk.needsFoe] || {}).stacks || 0; push(op, (n >= 2 ? 46 + 14 * n : 24) * atkMul); continue; }
        if (sk.sureCrit) { if (!f.flags.sureCrit && !f.status.evade && (o.charging || d <= 2)) push(op, 56); continue; }
        if (sk.self && sk.self.some(s => s.id === 'mirror')) { if (!f.status.mirror && (o.charging || d <= 2)) push(op, 58); continue; }
        // limpar a si mesmo (Pente de Costela do Rei, Santuário, Rosto Trocado) vale mais quanto mais coisa ruim houver para tirar
        if (sk.kind === 'buff' && sk.cleanse) { const n = Object.keys(f.status).filter(id => D.statuses[id] && D.statuses[id].kind === 'bad' && !D.statuses[id].sticky).length; if (n >= 2 || (n && hpr < 0.6)) { push(op, 46 + 14 * n); continue; } }
        // calar (Bafo Real): a resposta à cura do herói — vale mais se ele tem técnica de cura pronta e mana para ela
        if (sk.silences && !o.status.silence) { const cure = o.skills.some(id => { const x = D.skills[id]; return x && x.kind === 'heal' && !(o.cd[id] > 0) && o.mp >= (x.cost.mp || 0); }); if (cure) { push(op, (66 + (o.hp / o.d.hpMax < 0.6 ? 14 : 0)) * atkMul); continue; } }
        if (sk.kind === 'buff' && sk.barrier) { if (!f.status.barrier) push(op, 38 * (f.ai === 'mago' || f.ai === 'cauteloso' ? 1.4 : 0.8)); continue; }
        if (sk.kind === 'buff') { if (!f.status.fury && d <= 5) push(op, 36); continue; }
        if (sk.kind === 'move') { if (hpr < 0.55 || d <= 1 && W.kite > 0.5) push(op, 34 * W.evade); continue; }
        if (sk.kind === 'trap') { if (!hasTrapOwn && d >= 3) push(op, 46 * W.trap); continue; }
        // ataque comum com habilidade: custa recurso, então vale um pouco mais que o golpe simples
        const m = sk.mult * (sk.hits || 1); push(op, (48 + 14 * m) * aggr * atkMul);
      }
      else if (op.type === 'throw') {
        // arremesso: a rede prende quem foge (ou quem vem chegando, se eu luto de longe); dardo, faca e funda são o golpe de quem
        // ainda não alcança com a arma. Colado, com a arma alcançando, quase nunca vale gastar um arremesso.
        const T = f.d.thr, melee = f.d.range[1] <= 2, pinned = Object.keys(o.status).some(id => D.statuses[id] && D.statuses[id].pin);
        let s = 0;
        if (T.kind === 'rede') { if (!pinned && (melee ? d >= 2 : d <= 2)) s = 72; }
        else if (!C.strikeLegal(B, f).ok) s = 66 * aggr;
        else s = 24 * aggr;
        push(op, s * atkMul);
      }
      else if (op.type === 'item') {
        // poção de vida: bebe abaixo do ponto da personalidade; prefere a que não desperdiça cura (a pequena quando falta pouco) e
        // vale menos com um golpe carregado do oponente para sair (aí guardar ou sair do alcance costuma salvar mais)
        const u = D.consumables[op.id].use, at = DRINK[f.ai] || 0.33;
        if (u.heal) { if (hpr < at) push(op, (90 + 80 * (1 - hpr / at) - 60 * Math.max(0, hpr + u.heal - 1)) * (o.charging ? 0.6 : 1)); }   // mais urgente quanto mais perto de cair
        else if (u.mana) { if (f.mp < f.d.mpMax * 0.25 && f.skills.some(id => D.skills[id] && (D.skills[id].cost.mp || 0) > f.mp)) push(op, 44); }
      }
      else if (op.type === 'guard') push(op, 16 * W.guard + (hpr < 0.35 ? 22 * W.guard : 0) - (f.flags.lastGuard ? 22 : 0) + (o.charging ? 0 : 0));
      else if (op.type === 'advance') {
        const need = !C.strikeLegal(B, f).ok && d > ideal[1];
        let s = need ? 78 * (1 - W.kite * 0.85) : (W.kite > 0.5 ? 0 : 10);
        if (need && B.traps.some(t => t.owner !== f.side && t.cell > Math.min(f.pos, o.pos) && t.cell < Math.max(f.pos, o.pos)) && B.rng.chance(W.trapAware)) s *= 0.15;
        push(op, s);
      }
      else if (op.type === 'retreat') {
        let s = 0;
        // recuar só vale se há espaço atrás (parede não deixa fugir) e, mesmo assim, só em parte das vezes: um atirador que foge
        // sempre nunca atira — o jogador o persegue de graça. Perto demais, atirar com penalidade também é uma escolha válida.
        const room = f.side === 'p' ? f.pos : Game.LANE - 1 - f.pos;
        if (op.shove) {      // Empurrão na borda: quem luta de longe abre espaço; quem luta de perto só empurra para fugir do pesado carregado
          if (d < ideal[0]) s = 70 * (0.4 + W.kite); else if (o.charging) s = 34;
        } else {
          if (d < ideal[0] && room >= 2) s = 80 * (0.4 + W.kite) * (B.rng.chance(0.45) ? 1 : 0.3);
          if (hpr < 0.3 && W.guard > 0.4 && room >= 2) s += 14;
        }
        push(op, s);
      }
      else if (op.type === 'hold') {
        let s = (d >= ideal[0] && d <= ideal[1]) ? 12 : 4; if (f.style === 'predador') s += 28;
        push(op, s);
      }
    }
    if (!sc.length) return { type: 'guard', id: 'guard' };
    let best = sc[0]; for (const x of sc) if (x.s > best.s) best = x;
    const a = best.a;
    if (a.type === 'guard') f.flags.lastGuard = true; else f.flags.lastGuard = false;
    if (a.type === 'skill' && D.skills[a.id].heavy) f.flags.lastHeavyRound = B.round;
    return { type: a.type, id: a.id };
  }
  Game.AI = { choose, PERS };
})(typeof window !== 'undefined' ? window : globalThis);
