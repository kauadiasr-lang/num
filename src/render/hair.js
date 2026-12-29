/* Penteados e barbas novos (os 30 penteados a partir do 6 e as 20 barbas a partir da 3; os nomes e quem usa mais estão no
 * catálogo de src/game/progression.js, D.hairStyles e D.beards).
 *
 * Mesmo traço do rascunho dos antigos (src/render/body.js, _hairArt/_beardArt): cor chapada, UMA sombra dura atrás (a luz vem do
 * alto e da frente), no máximo um brilho, linhas finas de pincel por dentro e o contorno grosso de tinta por cima. Tudo é medido
 * no quadro da cabeça (origem no centro do crânio, o boneco olha para +x) a partir do contorno do crânio (onSkull), e as regras
 * dos antigos valem aqui também:
 *   - nada passa de y ≈ -8 na testa: a sobrancelha brava do desenho é a personalidade do boneco;
 *   - a barba segue o maxilar medido (boca de (-14,44) a (14,53), queixo em (20,71), frente do rosto em x≈42..46) e nunca sobe
 *     nos olhos; a boca do rosto volta por cima dela (_faceArt 'fronts');
 *   - a barba é desenhada UMA vez, na cabeça do humano; body.js (fitOf) leva cada ponto ao lugar dele no elfo, no orc e no anão;
 *   - cabelo solto tem contorno em mechas (k.M) e não liso (k.A): o liso parece capacete. O liso fica para cabelo preso;
 *   - bigode vai em mu, separado do resto (draw): com focinho ele é desenhado embaixo do nariz;
 *   - o que balança com sw ou t precisa estar em LIVE_HAIR/LIVE_BEARD (body.js); o resto é guardado pronto e não se mexe.
 *   - pontos fora do crânio usam P(x, y): a cabeça feminina é 10% mais estreita.
 * Cada penteado tem front (desenhado com a cabeça) e, se cai pelas costas, back (desenhado antes do tronco). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, Body = R.Body;
  if (!Body || !Body.kit) return;
  const { raw, mane, comb, gleam, onSkull, skullArc, ramp, runs, behind, strip, cel, INK, shade, fpoly: poly, at } = Body.kit;
  const HAIR = Body.HAIR, BEARD = Body.BEARD, TAU = Math.PI * 2;

  // ---------- auxiliares ----------
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  /** Mistura duas cores (#rrggbb): o raspado é o cabelo misturado com a pele (a cor dos fios curtos com a pele aparecendo). */
  function blend(a, b, t) {
    if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
    const A = hex(a), B = hex(b), m = i => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
    return '#' + m(0) + m(1) + m(2);
  }
  /** O que todo penteado usa: o contorno do crânio do corpo certo, a escala da cabeça feminina e as bordas comuns dos antigos. */
  function kit(pup, ctx) {
    const sx = ctx.sx, E = ctx.fe ? 0.9 : 1, P = (x, y) => [x * E, y], S = (d, a) => onSkull(sx, d, a), A = (d0, d1, a) => skullArc(sx, d0, d1, a);
    const bearded = !ctx.fe && Body.cheekBeard(pup);
    // borda de baixo dos curtos: da nuca, por cima da orelha, até a têmpora (com costeleta se não houver barba)
    const lower = tb => {
      const r = [[S(-172, tb), P(-52, -3), P(-46, -1)]];
      if (bearded) r.push([P(-46, -1), P(-40, 3), P(-34, -2)]);
      else r.push([P(-46, -1), P(-45, 10), P(-41, 22)], [P(-41, 22), P(-36, 10), P(-34, -2)]);
      return r;
    };
    // linha do cabelo puxado para trás (sem franja): da têmpora, alta na testa, até a frente do crânio
    const backLine = (d = -18) => [[P(-34, -2), P(-24, -18), P(0, -26), P(24, -27), S(d, 0)]];
    const cap = comb(E), M = (d0, d1, a, n, h) => mane(sx, d0, d1, a, n, h);
    const shine = k => gleam(sx, k);
    return { sx, E, P, S, A, M, bearded, lower, backLine, cap, shine, F: S(-22, 0), t: pup.t || 0 };
  }
  /** Contorno de ondinhas (cachos, nuvem): cada trecho a→b vira um arco empurrado para fora do centro (cx, cy) de amp unidades;
   *  amp negativo empurra para dentro. Entre um arco e outro fica uma quina, como nas pontas das mechas. */
  function scallops(pts, amp, cx = 0, cy = 0) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = mx - cx, dy = my - cy, l = Math.hypot(dx, dy) || 1, k = typeof amp === 'function' ? amp(i) : amp;
      out.push([a, [mx + dx / l * k, my + dy / l * k], b]);
    }
    return out;
  }
  /** Pontas de mechas: uma lista de vales e pontas alternados vira trechos com quina em cada ponta (fica afiada) e em cada vale. */
  const zig = pts => pts.slice(0, -1).map((p, i) => [p, pts[i + 1]]);
  const circle = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  /** Trança: gomos pontudos de a até b, cada um um pouco torto para um lado (o trançado), desenhados de baixo para cima para o
   *  de cima ficar por cima. w0→w1 é a largura da raiz à ponta. */
  function braid(c, pts, w0, w1, col) { pts = pts.map(at); raw(() => plait(c, pts, w0, w1, col)); }      // o encaixe move a trança inteira, não gomo por gomo
  function plait(c, pts, w0, w1, col) {
    for (let i = pts.length - 2; i >= 0; i--) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
      const w = (w0 + (w1 - w0) * (i / Math.max(1, pts.length - 2))) / 2, s = i % 2 ? 1 : -1;
      const A = [a[0] + nx * s * w * 0.5 - ux * l * 0.1, a[1] + ny * s * w * 0.5 - uy * l * 0.1];
      const B = [b[0] - nx * s * w * 0.5 + ux * l * 0.18, b[1] - ny * s * w * 0.5 + uy * l * 0.18];
      const ex = B[0] - A[0], ey = B[1] - A[1], el = Math.hypot(ex, ey) || 1, mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, px = -ey / el * w * 0.78, py = ex / el * w * 0.78;
      const lobe = runs([[A, [mx + px, my + py], B], [B, [mx - px, my - py], A]]);
      cel(c, lobe, col, { shadow: runs([[A, [mx - px * 2.2, my - py * 2.2], B], [B, A]]), lw: 2.2 });
    }
  }
  /** Laço ou conta de metal atravessado no fim de uma trança/mecha (em p, na direção d). */
  function tie(c, p, d, w, col, h = 6) {
    const a = Math.atan2(d[1], d[0]);
    const q = at(p); c.save(); c.translate(q[0], q[1]); c.rotate(a);
    const r = new Path2D(); r.roundRect ? r.roundRect(-h / 2, -w / 2, h, w, 2.5) : r.rect(-h / 2, -w / 2, h, w);
    cel(c, r, col, { shadow: runs([[[-h, 0], [h, 0]], [[h, 0], [h, w]], [[h, w], [-h, w]]]) }); c.restore();
  }
  /** Pincel na ponta de uma trança: três fios abertos depois do laço. */
  function tuft(c, p, d, len, w, col) {
    const l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l], n = [-u[1], u[0]];
    const L = add(p, n, w / 2), Rr = add(p, n, -w / 2), t1 = add(add(p, u, len), n, w * 0.55), t2 = add(p, u, len * 1.15), t3 = add(add(p, u, len), n, -w * 0.55);
    cel(c, runs([[L, t1], [t1, add(add(p, u, len * 0.6), n, w * 0.2)], [add(add(p, u, len * 0.6), n, w * 0.2), t2], [t2, add(add(p, u, len * 0.6), n, -w * 0.2)],
      [add(add(p, u, len * 0.6), n, -w * 0.2), t3], [t3, Rr], [Rr, L]]), col);
  }
  /** Coque: bola com um redemoinho por dentro. */
  function bun(c, x, y, r, col) {
    cel(c, circle(x, y, r), col, { shadow: behind([[x + r * 0.2, y - r * 1.2], [x - r * 0.3, y], [x + r * 0.1, y + r * 1.2]]),
      lines: [[[x - r * 0.5, y - r * 0.35], [x, y - r * 0.62], [x + r * 0.5, y - r * 0.2]], [[x - r * 0.45, y + r * 0.25], [x + r * 0.05, y + r * 0.05], [x + r * 0.4, y + r * 0.45]]], lw: 2 });
  }
  /** Corda de dread: faixa grossa com marcas de torção. */
  function rope(c, a, m, b, w, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l * w * 0.5, dx / l * w * 0.5], lines = [];
    for (let k = 0.2; k < 0.95; k += 0.22) { const q = [a[0] + dx * k + (m[0] - (a[0] + b[0]) / 2) * 1.6 * k * (1 - k) * 2, a[1] + dy * k + (m[1] - (a[1] + b[1]) / 2) * 1.6 * k * (1 - k) * 2]; lines.push([add(add(q, n, 0.85), [dx / l, dy / l], -w * 0.28), q, add(add(q, n, -0.85), [dx / l, dy / l], w * 0.28)]); }
    cel(c, strip([a, m, b], t => w * 0.5 * (1 - t * 0.25)), col, { lines, lw: 1.6 });
  }
  /** Pontos de barba por fazer: uma grade solta, recortada na região. */
  function dots(c, region, col, x0, y0, x1, y1, step = 5) {
    const d = new Path2D();                                   // um caminho só e um preenchimento só (centenas de pontos por boneco)
    for (let y = y0, j = 0; y < y1; y += step, j++) for (let x = x0 + (j % 2) * step / 2; x < x1; x += step) { d.moveTo(x + 0.95, y); d.arc(x, y, 0.95, 0, TAU); }
    c.save(); c.clip(region); c.fillStyle = col; c.fill(d); c.restore();
  }

  // ======================= PENTEADOS (6..35) =======================
  // 6 Raspado: só a sombra dos fios na pele, rente ao crânio, com pontinhos
  HAIR[6] = { front(c, ctx) {
    const k = kit(this, ctx), col = blend(ctx.hair, ctx.skin, 0.42);
    const p = runs([k.A(-20, -172, ramp([0, 1.6, 2.2, 2.2, 2, 1.6]))].concat(k.lower(1.6), [[k.P(-34, -2), k.P(-26, -14), k.P(-6, -21), k.P(20, -23), k.S(-20, 0)]]));
    cel(c, p, col, { shadow: k.cap });
    dots(c, p, shade(col, -0.22), -60, -60, 56, 4, 6);
  } };
  // 7 Corte César: rente, penteado para a frente numa franja reta de mechinhas iguais (o corte dos legionários)
  HAIR[7] = { front(c, ctx) {
    const k = kit(this, ctx), fr = [k.P(-34, -2), k.P(-30, -10)];
    const xs = [-26, -12, 2, 16, 30, 42];
    for (let i = 0; i < xs.length; i++) { fr.push(k.P(xs[i] + 6, -8 - (i === xs.length - 1 ? 2 : 0))); if (i < xs.length - 1) fr.push(k.P(xs[i + 1], -14)); }
    fr.push(k.F);
    const p = runs([...k.M(-22, -172, ramp([0, 4, 5.5, 6, 5.5, 4]), 7, 2.6)].concat(k.lower(4), zig(fr)));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3), lines: [[k.P(-34, -40), k.P(-12, -36), k.P(8, -24)], [k.P(-14, -50), k.P(8, -42), k.P(24, -28)], [k.P(8, -52), k.P(26, -42), k.P(38, -26)]] });
  } };
  // 8 Cachos curtos: cabeça de cachinhos, o contorno todo em ondinhas
  HAIR[8] = { front(c, ctx) {
    const k = kit(this, ctx), degs = [-16, -33, -50, -67, -84, -101, -118, -135, -152, -170];
    const top = scallops(degs.map(d => k.S(d, 6)), 5.5);
    const fr = scallops([k.P(-34, -2), k.P(-24, -12), k.P(-8, -15), k.P(8, -15), k.P(24, -13), k.P(38, -12), k.S(-16, 6)], -4);
    const low = scallops([k.S(-170, 6), k.P(-56, 0), k.P(-47, 2)], 4).concat(k.bearded ? [[k.P(-47, 2), k.P(-40, 4), k.P(-34, -2)]] : [[k.P(-47, 2), k.P(-45, 12), k.P(-41, 20)], [k.P(-41, 20), k.P(-36, 10), k.P(-34, -2)]]);
    const p = runs(top.concat(low, fr));
    const curl = (x, y) => [k.P(x, y), k.P(x + 3, y - 3.5), k.P(x + 6.5, y - 0.5)];
    cel(c, p, ctx.hair, { shadow: k.cap, lines: [curl(-30, -34), curl(-12, -44), curl(8, -42), curl(24, -30), curl(-40, -16), curl(-4, -26), curl(18, -18), curl(-24, -22)], lw: 2.2 });
  } };
  // 9 Topete: volume alto e para a frente sobre a testa, liso e penteado para trás nos lados
  HAIR[9] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([[k.F, k.P(54, -26), k.P(60, -40), k.P(56, -56), k.P(42, -68), k.S(-78, 20), k.S(-100, 12)], ...k.M(-100, -172, ramp([12, 9, 7, 5]), 3, 5)].concat(k.lower(5),
      [[k.P(-34, -2), k.P(-26, -14), k.P(-4, -20), k.P(24, -21), k.F]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: runs([[k.P(50, -50), k.P(36, -62), k.P(16, -62)], [k.P(16, -62), k.P(34, -57), k.P(50, -50)]]),
      lines: [[k.P(52, -36), k.P(30, -50), k.P(0, -54)], [k.P(46, -26), k.P(20, -38), k.P(-14, -44)], [k.P(-6, -30), k.P(-26, -30), k.P(-40, -18)]] });
  } };
  // 10 Penteado para trás: liso e brilhante, sem franja, com a pontinha virada na nuca
  HAIR[10] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([k.A(-14, -166, ramp([0, 5, 6.5, 7, 7, 7])), [k.S(-166, 7), k.P(-62, -8), k.P(-68, 2)], [k.P(-68, 2), k.P(-58, -1), k.P(-52, -3)], [k.P(-52, -3), k.P(-46, -1)]]
      .concat(k.lower(2).slice(1), [[k.P(-34, -2), k.P(-22, -20), k.P(4, -29), k.P(30, -27), k.S(-14, 0)]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(5), lines: [[k.P(40, -28), k.P(12, -42), k.P(-20, -46)], [k.P(28, -22), k.P(-2, -32), k.P(-30, -30)], [k.P(-6, -22), k.P(-30, -18), k.P(-50, -8)]] });
  } };
  // 11 Repartido: uma mecha só, grande e arredondada, caindo de lado sobre a testa (risca no alto)
  HAIR[11] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([...k.M(-24, -172, ramp([0, 7, 8.5, 8, 7, 5]), 5, 4.5)].concat(k.lower(5), [[k.P(-34, -2), k.P(-26, -12), k.P(-8, -17), k.P(14, -15), k.P(32, -11), k.P(44, -10)], [k.P(44, -10), k.P(49, -16), k.S(-24, 0)]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3.5), lines: [[k.P(-24, -42), k.P(8, -34), k.P(38, -16)], [k.P(-30, -28), k.P(0, -24), k.P(26, -14)], [k.P(-10, -56), k.P(-22, -52), k.P(-34, -44)]] });
  } };
  // 12 Desgrenhado: mechas para todo lado, cobrindo a orelha, franja desigual
  HAIR[12] = { front(c, ctx) {
    const k = kit(this, ctx), j = Math.sin(k.t * 2.1) * 1.2, A = [10, 4, 15, 5, 13, 4, 16, 6, 12, 5, 11];
    const top = [];
    for (let i = 0; i < A.length; i++) { const d = -24 - i * 15.5; top.push(k.S(d + (i % 2 ? 0 : -6), A[i] + (i % 2 ? 0 : j))); }
    const side = [k.S(-180, 6), k.P(-62, 14), k.P(-64, 28), k.P(-54, 18), k.P(-52, 32), k.P(-46, 16), k.P(-40, 24), k.P(-36, 8), k.P(-34, -2)];
    const fr = [k.P(-34, -2), k.P(-24, -9), k.P(-18, -18), k.P(-4, -10), k.P(4, -19), k.P(18, -8), k.P(24, -19), k.P(36, -9), k.P(40, -18), top[0]];
    const p = runs(zig(top).concat([[top[top.length - 1], k.S(-180, 6)]], zig(side), zig(fr)));
    cel(c, p, ctx.hair, { shadow: k.cap, lines: [[k.P(-30, -36), k.P(-10, -40), k.P(6, -32)], [k.P(16, -44), k.P(28, -36), k.P(36, -22)], [k.P(-46, -16), k.P(-50, 0), k.P(-54, 14)]] });
  } };
  // 13 Espetado: pontas para cima em toda a cabeça (a crista antiga joga as pontas para trás; esta as levanta)
  HAIR[13] = { front(c, ctx) {
    const k = kit(this, ctx), L = [15, 22, 28, 31, 29, 24, 17], r = [[k.F, k.S(-24, 2)]];
    for (let i = 0; i < L.length; i++) {
      const a = -24 - 21 * i, b = a - 21, base = k.S(a - 10.5, 2), rx = base[0] / 50, len = L[i] + Math.sin(k.t * 5 + i) * 1.1;
      const tip = [base[0] + rx * len * 0.55, base[1] - len];
      r.push([k.S(a, 2), [ (k.S(a, 2)[0] + tip[0]) / 2, (k.S(a, 2)[1] + tip[1]) / 2 + 2], tip], [tip, k.S(b, 2)]);
    }
    r.push([k.S(-171, 2), k.S(-172, 4)]);
    const lw = k.lower(4);
    const p = runs(r.concat(lw, [[k.P(-34, -2), k.P(-30, -10), k.P(-18, -15), k.P(-8, -17)], [k.P(-8, -17), k.P(-2, -9)], [k.P(-2, -9), k.P(8, -18)], [k.P(8, -18), k.P(20, -9)], [k.P(20, -9), k.P(28, -19), k.F]]));
    cel(c, p, ctx.hair, { shadow: k.cap, lines: [[k.S(-56, 4), k.S(-60, 14), k.S(-62, 24)], [k.S(-98, 4), k.S(-100, 16), k.S(-101, 26)]] });
  } };
  // 14 Laterais raspadas: lados na máquina, o alto comprido e penteado para trás, terminando em mechas pontudas
  HAIR[14] = { front(c, ctx) {
    const k = kit(this, ctx), col = blend(ctx.hair, ctx.skin, 0.42);
    const sides = runs([k.A(-20, -172, 1.8)].concat(k.lower(1.6), [[k.P(-34, -2), k.P(-26, -14), k.P(-6, -21), k.P(20, -23), k.S(-20, 0)]]));
    cel(c, sides, col, { shadow: k.cap }); dots(c, sides, shade(col, -0.22), -60, -60, 56, 4, 6);
    // o alto: comprido e penteado para trás, com a franja subindo da testa e a borda de baixo em mechas sobre o lado raspado
    const p = runs([...k.M(-22, -158, ramp([1, 11, 14, 13, 10, 5]), 5, 4.5), [k.S(-158, 5), k.P(-54, -24), k.P(-46, -20)], [k.P(-46, -20), k.P(-44, -28), k.P(-38, -33)], [k.P(-38, -33), k.P(-31, -27), k.P(-22, -24)],
      [k.P(-22, -24), k.P(-20, -31), k.P(-13, -36)], [k.P(-13, -36), k.P(-5, -30), k.P(5, -26)], [k.P(5, -26), k.P(7, -32), k.P(14, -37)], [k.P(14, -37), k.P(23, -29), k.P(34, -25)], [k.P(34, -25), k.P(36, -30), k.P(42, -32)], [k.P(42, -32), k.P(48, -27), k.F]]);
    cel(c, p, ctx.hair, { shadow: comb(k.E), hi: k.shine(4), lines: [[k.P(44, -36), k.P(18, -52), k.P(-14, -56)], [k.P(28, -34), k.P(0, -46), k.P(-30, -44)]] });
  } };
  // 15 Entradas: curto, com a testa subindo dos lados (um "M" na frente)
  HAIR[15] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([...k.M(-46, -172, ramp([0, 5, 6.5, 6, 5]), 5, 3.6)].concat(k.lower(5), [[k.P(-34, -2), k.P(-24, -14), k.P(-10, -28), k.P(4, -34), k.P(16, -32)], [k.P(16, -32), k.P(24, -38), k.S(-46, 2)]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(2.5), lines: [[k.P(-20, -40), k.P(-2, -44), k.P(14, -40)], [k.P(-36, -26), k.P(-24, -30), k.P(-10, -36)]] });
  } };
  // 16 Coroa de monge: careca no alto e um anel de cabelo em volta da cabeça (franjinha na testa, lados e nuca)
  HAIR[16] = { front(c, ctx) {
    const k = kit(this, ctx);
    const top = zig([k.S(-20, 1), k.P(41, -27), k.P(33, -33), k.P(21, -28), k.P(12, -35), k.P(-2, -29), k.P(-11, -37), k.P(-24, -30), k.P(-32, -38), k.P(-42, -32), k.S(-150, 1)]);
    const out = scallops([-152, -163, -176].map(d => k.S(d, d < -155 ? 6 : 1)), 4);
    const low = scallops([k.S(-176, 7), k.P(-58, 2), k.P(-48, 3)], 3).concat(k.bearded ? [[k.P(-48, 3), k.P(-40, 4), k.P(-34, -2)]] : [[k.P(-48, 3), k.P(-45, 12), k.P(-41, 22)], [k.P(-41, 22), k.P(-36, 10), k.P(-34, -2)]]);
    const fr = zig([k.P(-34, -2), k.P(-26, -9), k.P(-20, -15), k.P(-10, -9), k.P(-2, -16), k.P(8, -10), k.P(16, -17), k.P(26, -10), k.P(34, -17), k.P(44, -11), k.S(-20, 1)]);
    const p = runs(top.concat(out, low, fr));
    cel(c, p, ctx.hair, { shadow: behind([[-30, -50], [-40, -20], [-44, 10]]), lines: [[k.P(-44, -26), k.P(-50, -12), k.P(-50, 2)], [k.P(-16, -24), k.P(6, -24), k.P(26, -20)]] });
    const hi = runs([k.A(-110, -50, u => -8 - 6 * Math.sin(Math.PI * u)), k.A(-50, -110, u => -8 - 2 * Math.sin(Math.PI * u))]);   // brilho da careca
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.fill(hi);
  } };
  // 17 Coque alto: tudo puxado para trás até um coque no alto da cabeça, preso com a fita da cor do herói
  HAIR[17] = { front(c, ctx) {
    const k = kit(this, ctx), B = k.S(-112, 15);
    bun(c, B[0], B[1], 15, ctx.hair);
    const p = runs([k.A(-18, -172, ramp([0, 3, 3.6, 3.6, 3.2, 3]))].concat(k.lower(3), k.backLine(-18)));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(2.2), lines: [[k.P(40, -24), k.P(20, -40), k.P(-6, -48)], [k.P(28, -14), k.P(0, -30), k.P(-20, -44)], [k.P(-34, -10), k.P(-36, -26), k.P(-30, -42)]] });
    const b = k.S(-112, 2); tie(c, b, [b[0], b[1]], 16, ctx.plume, 6);
  } };
  // 18 Coque grego: ondas soltas que cobrem o alto da orelha e um coque baixo na nuca, cruzado por uma fita
  HAIR[18] = { front(c, ctx) {
    const k = kit(this, ctx), B = k.S(-166, 16);
    bun(c, B[0], B[1], 14, ctx.hair);
    const rb = runs([[k.P(B[0] - 10, B[1] - 9), k.P(B[0] + 2, B[1] - 3), k.P(B[0] + 12, B[1] + 6)], [k.P(B[0] + 12, B[1] + 6), k.P(B[0] + 10, B[1] + 11)], [k.P(B[0] + 10, B[1] + 11), k.P(B[0] - 1, B[1] + 2), k.P(B[0] - 13, B[1] - 4)], [k.P(B[0] - 13, B[1] - 4), k.P(B[0] - 10, B[1] - 9)]]);
    cel(c, rb, ctx.plume);
    const p = runs([...k.M(-20, -160, ramp([0, 5, 6.5, 6.5, 6]), 5, 3.4), [k.S(-160, 6), k.P(-62, 4), k.P(-60, 14)], [k.P(-60, 14), k.P(-56, 22), k.P(-46, 20)], [k.P(-46, 20), k.P(-40, 10), k.P(-34, -2)],
      [k.P(-34, -2), k.P(-24, -14), k.P(-8, -18), k.P(6, -15)], [k.P(6, -15), k.P(18, -21), k.P(32, -19), k.S(-20, 0)]]);
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3), lines: [[k.P(-8, -30), k.P(-28, -32), k.P(-48, -22)], [k.P(20, -32), k.P(-4, -42), k.P(-30, -44)], [k.P(-52, 2), k.P(-54, 10), k.P(-50, 18)]] });
  } };
  // 19 Rabo alto: preso no alto da nuca, o rabo sobe e cai num arco que balança
  HAIR[19] = { helm: false,
    front(c, ctx) {
      const k = kit(this, ctx);
      const p = runs([k.A(-18, -172, ramp([0, 3, 3.6, 3.6, 3.2, 3]))].concat(k.lower(3), k.backLine(-18)));
      cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(2.2), lines: [[k.P(40, -24), k.P(14, -42), k.P(-14, -50)], [k.P(28, -14), k.P(-4, -32), k.P(-26, -40)]] });
      const b = k.S(-122, 4); tie(c, b, [b[0] + 8, b[1] + 6], 14, ctx.plume, 6);
    },
    back(c, ctx, sw) {
      const k = kit(this, ctx), b = k.S(-122, 0);
      const p = runs([[k.P(b[0] - 8, b[1] + 6), k.P(-44, -64), k.P(-64 + sw * 0.3, -68), k.P(-84 + sw * 0.6, -52), k.P(-92 + sw, -16), k.P(-88 + sw * 1.3, 26), k.P(-78 + sw * 1.5, 64)],
        [k.P(-78 + sw * 1.5, 64), k.P(-76 + sw * 1.1, 26), k.P(-72 + sw * 0.7, -10), k.P(-64 + sw * 0.4, -38), k.P(-50, -48), k.P(b[0] + 6, b[1] + 10)]]);
      cel(c, p, ctx.hair, { shadow: behind([k.P(-56, -74), k.P(-84 + sw * 0.6, -40), k.P(-88 + sw * 1.2, 20), k.P(-80 + sw * 1.5, 72)]), lines: [[k.P(-60, -58), k.P(-78 + sw * 0.6, -40), k.P(-84 + sw, 0)], [k.P(-70, -46), k.P(-82 + sw * 0.8, -14), k.P(-82 + sw * 1.2, 26)]] });
    } };
  // 20 Trança: puxado para trás, uma trança grossa da nuca às costas, presa com a fita
  const tightCap = (c, ctx, k, lines) => cel(c, runs([k.A(-18, -172, ramp([0, 3, 4, 4.5, 4.5, 4]))].concat(k.lower(4), k.backLine(-18))), ctx.hair, { shadow: k.cap, hi: k.shine(2.4), lines: lines || [[k.P(34, -30), k.P(10, -42), k.P(-16, -42)], [k.P(22, -22), k.P(0, -30), k.P(-26, -28)]] });
  HAIR[20] = {
    front(c, ctx) { const k = kit(this, ctx); tightCap(c, ctx, k); },
    back(c, ctx, sw) {
      const k = kit(this, ctx), pts = [k.P(-54, -14), k.P(-62 + sw * 0.2, 14), k.P(-66 + sw * 0.5, 42), k.P(-65 + sw * 0.8, 70), k.P(-62 + sw, 98), k.P(-58 + sw * 1.2, 124)];
      braid(c, pts, 24, 15, ctx.hair);
      const e = pts[pts.length - 1], d = [e[0] - pts[pts.length - 2][0], e[1] - pts[pts.length - 2][1]];
      tuft(c, add(e, d, 0.1), d, 16, 14, ctx.hair); tie(c, e, d, 16, ctx.plume, 5);
    } };
  // 21 Duas tranças: risca no meio, uma trança por trás e outra caindo na frente do ombro
  HAIR[21] = {
    front(c, ctx, sw) {
      const k = kit(this, ctx), s = sw * 0.25;
      const p = runs([k.A(-18, -172, ramp([0, 3, 4, 4.5, 5, 6])), [k.S(-172, 6), k.P(-60, 14), k.P(-56, 30)], [k.P(-56, 30), k.P(-44, 30)], [k.P(-44, 30), k.P(-38, 12), k.P(-34, -2)]].concat(k.backLine(-18)));
      cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(2.4), lines: [[k.P(-6, -52), k.P(-2, -40), k.P(6, -28)], [k.P(-20, -48), k.P(-32, -34), k.P(-46, -14)], [k.P(-50, 0), k.P(-52, 12), k.P(-50, 24)]] });
      const pts = [k.P(-50, 26), k.P(-50 + s * 0.3, 48), k.P(-47 + s * 0.6, 70), k.P(-43 + s, 92), k.P(-39 + s * 1.2, 112)];
      braid(c, pts, 20, 13, ctx.hair);
      const e = pts[pts.length - 1], d = [e[0] - pts[pts.length - 2][0], e[1] - pts[pts.length - 2][1]];
      tuft(c, add(e, d, 0.1), d, 13, 9, ctx.hair); tie(c, e, d, 11, ctx.plume, 5);
    },
    back(c, ctx, sw) {
      const k = kit(this, ctx), pts = [k.P(-58, -6), k.P(-68 + sw * 0.2, 18), k.P(-72 + sw * 0.5, 44), k.P(-72 + sw * 0.8, 70), k.P(-70 + sw, 94)];
      braid(c, pts, 20, 13, shade(ctx.hair, -0.12));
      const e = pts[pts.length - 1], d = [e[0] - pts[pts.length - 2][0], e[1] - pts[pts.length - 2][1]];
      tuft(c, add(e, d, 0.1), d, 13, 9, shade(ctx.hair, -0.12)); tie(c, e, d, 11, ctx.plume, 5);
    } };
  // 22 Trança de guerra: lados raspados e uma trança deitada no alto da cabeça que continua pelas costas
  HAIR[22] = {
    front(c, ctx) {
      const k = kit(this, ctx), col = blend(ctx.hair, ctx.skin, 0.42);
      const sides = runs([k.A(-20, -172, 1.8)].concat(k.lower(1.6), [[k.P(-34, -2), k.P(-26, -14), k.P(-6, -21), k.P(20, -23), k.S(-20, 0)]]));
      cel(c, sides, col, { shadow: k.cap }); dots(c, sides, shade(col, -0.22), -60, -60, 56, 4, 6);
      braid(c, [-154, -134, -114, -94, -74, -54, -34, -24].map(d => k.S(d, 7)).reverse(), 21, 19, ctx.hair);
    },
    back(c, ctx, sw) {
      const k = kit(this, ctx), pts = [k.S(-158, 6), k.P(-64 + sw * 0.2, 6), k.P(-68 + sw * 0.5, 32), k.P(-68 + sw * 0.8, 58), k.P(-66 + sw, 82)];
      braid(c, pts, 21, 14, ctx.hair);
      const e = pts[pts.length - 1], d = [e[0] - pts[pts.length - 2][0], e[1] - pts[pts.length - 2][1]];
      tuft(c, add(e, d, 0.1), d, 14, 10, ctx.hair); tie(c, e, d, 12, '#c9a24a', 6);
    } };
  // 23 Coroa de tranças: puxado para trás e uma trança dando a volta na cabeça como uma tiara
  HAIR[23] = { front(c, ctx) {
    const k = kit(this, ctx);
    tightCap(c, ctx, k, [[k.P(30, -30), k.P(6, -46), k.P(-20, -48)]]);
    braid(c, [k.P(-62, -18), k.P(-46, -28), k.P(-28, -34), k.P(-10, -38), k.P(8, -38), k.P(26, -35), k.P(42, -30), k.P(56, -22)], 18, 16, ctx.hair);
  } };
  // 24 Meio preso: a metade de cima presa num nozinho atrás, o resto solto e comprido
  const longBack = (c, ctx, k, sw, len, wave) => {
    const w = wave || 0, s = sw;
    const p = runs([[k.P(-30, -24), k.S(-160, 9), k.P(-70 + s * 0.3, 16), k.P(-73 + s + w, 66), k.P(-68 + s * 1.3 - w, 30 + len * 0.6), k.P(-60 + s * 1.4, len)],
      [k.P(-60 + s * 1.4, len), k.P(-52 + s, len - 18)], [k.P(-52 + s, len - 18), k.P(-42 + s * 1.2, len - 6)], [k.P(-42 + s * 1.2, len - 6), k.P(-36 + s * 0.8, len - 26)],
      [k.P(-36 + s * 0.8, len - 26), k.P(-30 + s * 0.6, len - 16)], [k.P(-30 + s * 0.6, len - 16), k.P(-26, len * 0.6), k.P(-24, 30), k.P(-30, -24)]]);
    cel(c, p, ctx.hair, { shadow: behind([k.P(-50, -40), k.P(-56 + s * 0.5, 30), k.P(-54 + s, len * 0.6), k.P(-50 + s * 1.3, len + 16)]), lines: [[k.P(-60, 24), k.P(-62 + s * 0.8 + w, len * 0.5), k.P(-56 + s * 1.2, len - 22)], [k.P(-40, 40), k.P(-42 + s * 0.6 - w, len * 0.55), k.P(-40 + s, len - 22)]] });
  };
  HAIR[24] = {
    front(c, ctx) {
      const k = kit(this, ctx);
      const p = runs([...k.M(-18, -172, ramp([0, 4, 6, 8, 9, 10]), 5, 3), [k.S(-172, 10), k.P(-66, 8), k.P(-65, 34), k.P(-60, 54)], [k.P(-60, 54), k.P(-54, 44)], [k.P(-54, 44), k.P(-47, 58)], [k.P(-47, 58), k.P(-41, 46), k.P(-36, 28), k.P(-34, 8), k.P(-34, -2)]].concat(k.backLine(-18)));
      cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3), lines: [[k.P(34, -30), k.P(8, -42), k.P(-18, -44)], [k.P(-52, -2), k.P(-54, 22), k.P(-50, 44)]] });
      const B = k.S(-142, 12); bun(c, B[0], B[1], 9, ctx.hair); tie(c, k.S(-140, 3), [-1, 0.4], 11, ctx.plume, 5);
    },
    back(c, ctx, sw) { longBack(c, ctx, kit(this, ctx), sw, 128, 0); } };
  // 25 Chanel: arredondado até o queixo, com franja reta e a ponta de baixo cortada reto
  HAIR[25] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([k.A(-20, -176, ramp([1, 8, 10, 10, 10, 11])), [k.S(-176, 11), k.P(-68, 14), k.P(-66, 46)], [k.P(-66, 46), k.P(-36, 52)], [k.P(-36, 52), k.P(-34, 30), k.P(-33, 8), k.P(-32, -4)],
      [k.P(-32, -4), k.P(-28, -11)], [k.P(-28, -11), k.P(10, -11), k.P(44, -11)], [k.P(44, -11), k.S(-20, 1)]]);
    cel(c, p, ctx.hair, { shadow: runs([[k.P(-4, -90), k.P(-22, -54), k.P(-18, -34)], [k.P(-18, -34), k.P(-30, -40), k.P(-36, -36)], [k.P(-36, -36), k.P(-38, -14), k.P(-40, 6)], [k.P(-40, 6), k.P(-46, -8), k.P(-50, -10)], [k.P(-50, -10), k.P(-52, 16), k.P(-50, 60)], [k.P(-50, 60), [-400, 60]], [[-400, 60], [-400, -90]]]), hi: k.shine(4),
      lines: [[k.P(-56, 0), k.P(-58, 20), k.P(-56, 40)], [k.P(-44, 8), k.P(-44, 26), k.P(-42, 44)], [k.P(2, -40), k.P(6, -26), k.P(8, -14)], [k.P(22, -36), k.P(26, -24), k.P(28, -14)]] });
  } };
  // 26 Curtinho de lado: nuca rente e camadas pontudas jogadas para a frente sobre a testa
  HAIR[26] = { front(c, ctx) {
    const k = kit(this, ctx);
    const p = runs([[k.S(-28, 8), k.S(-60, 12), k.S(-100, 8), k.S(-140, 4), k.S(-166, 2.5)], [k.S(-166, 2.5), k.P(-56, 6)], [k.P(-56, 6), k.P(-52, -2)], [k.P(-52, -2), k.P(-46, -1)]]
      .concat(k.lower(2).slice(1), [[k.P(-34, -2), k.P(-26, -16), k.P(-10, -21)], [k.P(-10, -21), k.P(8, -9)], [k.P(8, -9), k.P(10, -20)], [k.P(10, -20), k.P(28, -8)], [k.P(28, -8), k.P(30, -21)], [k.P(30, -21), k.P(48, -12)], [k.P(48, -12), k.S(-28, 8)]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3), lines: [[k.P(-24, -46), k.P(0, -36), k.P(20, -18)], [k.P(-4, -52), k.P(20, -42), k.P(38, -20)], [k.P(-40, -20), k.P(-44, -4), k.P(-46, 4)]] });
  } };
  // 27 Ondulado: até os ombros, em ondas, franja jogada de lado
  HAIR[27] = {
    front(c, ctx) {
      const k = kit(this, ctx);
      const p = runs([...k.M(-22, -176, ramp([0, 6, 8, 9, 10, 10]), 6, 4.5), [k.S(-176, 10), k.P(-64, 12), k.P(-60, 30), k.P(-66, 46), k.P(-58, 64)], [k.P(-58, 64), k.P(-51, 59), k.P(-44, 64)],
        [k.P(-44, 64), k.P(-40, 44), k.P(-36, 26), k.P(-34, 8), k.P(-34, -2)], [k.P(-34, -2), k.P(-26, -12), k.P(-6, -15), k.P(14, -12), k.P(30, -9)], [k.P(30, -9), k.P(40, -15), k.F]]);
      cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(3.5), lines: [[k.P(-24, -42), k.P(6, -34), k.P(30, -16)], [k.P(-54, -2), k.P(-48, 20), k.P(-56, 44)], [k.P(-46, 10), k.P(-42, 30), k.P(-48, 50)]] });
    },
    back(c, ctx, sw) { longBack(c, ctx, kit(this, ctx), sw, 84, 5); } };
  // 28 Cascata: muito comprido e liso, repartido, emoldurando o rosto e descendo até a cintura
  HAIR[28] = {
    front(c, ctx, sw) {
      const k = kit(this, ctx), s = sw * 0.3;
      const p = runs([...k.M(-24, -176, ramp([1, 6, 7, 7, 8, 9]), 4, 3), [k.S(-176, 9), k.P(-66, 12), k.P(-64 + s, 60), k.P(-60 + s, 96)], [k.P(-60 + s, 96), k.P(-52 + s, 86)], [k.P(-52 + s, 86), k.P(-44 + s, 96)],
        [k.P(-44 + s, 96), k.P(-40, 60), k.P(-36, 24), k.P(-34, -2)], [k.P(-34, -2), k.P(-22, -22), k.P(2, -34)], [k.P(2, -34), k.P(24, -28), k.P(42, -20), k.S(-24, 1)]]);
      cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(4), lines: [[k.P(2, -34), k.P(-6, -46), k.P(-12, -56)], [k.P(-56, 10), k.P(-54 + s, 50), k.P(-52 + s, 84)], [k.P(-44, 20), k.P(-44, 50), k.P(-46 + s, 80)]] });
    },
    back(c, ctx, sw) { longBack(c, ctx, kit(this, ctx), sw, 196, 0); } };
  // 29 Cachos longos: volume grande de cachos até os ombros e pelas costas
  HAIR[29] = {
    front(c, ctx) {
      const k = kit(this, ctx), degs = [-20, -38, -56, -74, -92, -110, -128, -146, -164, -180];
      const top = scallops(degs.map(d => k.S(d, 12)), 6);
      const side = scallops([k.S(-180, 12), k.P(-72, 24), k.P(-70, 44), k.P(-62, 62), k.P(-48, 66)], 6, -40, 20);
      const front = scallops([k.P(-48, 66), k.P(-40, 46), k.P(-36, 22), k.P(-34, -2)], -4, -40, 20);
      const fr = scallops([k.P(-34, -2), k.P(-20, -14), k.P(-2, -17), k.P(18, -15), k.P(36, -13), k.S(-20, 12)], -4);
      const p = runs(top.concat(side, front, fr));
      const curl = (x, y) => [k.P(x, y), k.P(x + 3, y - 3.5), k.P(x + 6.5, y - 0.5)];
      cel(c, p, ctx.hair, { shadow: k.cap, lines: [curl(-28, -38), curl(-6, -48), curl(16, -38), curl(-46, -18), curl(-56, 14), curl(-50, 40), curl(4, -26), curl(-22, -20)], lw: 2.2 });
    },
    back(c, ctx, sw) {
      const k = kit(this, ctx), s = sw;
      const pts = [k.P(-40, -30), k.P(-70, -20), k.P(-82 + s * 0.4, 10), k.P(-84 + s * 0.7, 44), k.P(-80 + s, 78), k.P(-68 + s * 1.2, 104), k.P(-50 + s * 1.2, 112), k.P(-36 + s, 96), k.P(-28, 60), k.P(-26, 20), k.P(-40, -30)];
      cel(c, runs(scallops(pts, 6, -50, 40)), ctx.hair, { shadow: behind([k.P(-56, -30), k.P(-64 + s * 0.5, 30), k.P(-60 + s, 80), k.P(-56 + s, 120)]) });
    } };
  // 30 Black power: uma nuvem redonda e grande de cachos
  HAIR[30] = { front(c, ctx) {
    const k = kit(this, ctx), cx = -6, cy = -30;
    const degs = []; for (let d = -10; d >= -200; d -= 15.5) degs.push(d);
    const rim = degs.map(d => { const a = d * Math.PI / 180; return k.P(cx + Math.cos(a) * 66, cy + Math.sin(a) * 60); });
    const p = runs([[k.F, k.P(55, -26), rim[0]]].concat(scallops(rim, 7, cx, cy), [[rim[rim.length - 1], k.P(-66, 26), k.P(-56, 32)], [k.P(-56, 32), k.P(-46, 26)], [k.P(-46, 26), k.P(-40, 10), k.P(-34, -2)],
      [k.P(-34, -2), k.P(-22, -14), k.P(0, -19), k.P(24, -19), k.F]]));
    const curl = (x, y) => [k.P(x, y), k.P(x + 4, y - 4), k.P(x + 8, y - 0.5)];
    cel(c, p, ctx.hair, { shadow: runs(scallops([k.P(-14, -104), k.P(-22, -84), k.P(-34, -68), k.P(-34, -50), k.P(-44, -34), k.P(-42, -16), k.P(-52, 0), k.P(-48, 40)], 5, 60, -20).concat([[k.P(-48, 40), [-400, 40]], [[-400, 40], [-400, -104]]])),
      lines: [curl(-40, -60), curl(-10, -74), curl(20, -64), curl(-60, -30), curl(-30, -40), curl(4, -48), curl(30, -42), curl(-56, 4), curl(-22, -24)], lw: 2.3 });
  } };
  // 31 Dreads: cordas grossas pelas costas e duas sobre a orelha, com uma conta de metal
  HAIR[31] = {
    front(c, ctx, sw) {
      const k = kit(this, ctx), s = sw * 0.3;
      const p = runs([k.A(-18, -172, ramp([0, 4, 5, 5, 5, 5]))].concat(k.lower(4), k.backLine(-18)));
      cel(c, p, ctx.hair, { shadow: k.cap, lines: [[k.P(30, -28), k.P(12, -44), k.P(-10, -50)], [k.P(18, -22), k.P(-6, -34), k.P(-28, -40)], [k.P(-8, -22), k.P(-30, -26), k.P(-46, -16)]] });
      rope(c, k.P(-50, -8), k.P(-56 + s, 26), k.P(-58 + s * 1.4, 62), 9, ctx.hair);
      rope(c, k.P(-40, -6), k.P(-42 + s, 30), k.P(-44 + s * 1.3, 70), 9, shade(ctx.hair, 0.06));
      tie(c, k.P(-43 + s * 1.1, 46), [0.05, 1], 11, '#c9a24a', 5);
    },
    back(c, ctx, sw) {
      const k = kit(this, ctx), s = sw;
      [[-30, -40, 120], [-46, -30, 104], [-58, -16, 90], [-38, -20, 112], [-52, -2, 80]].forEach(([x, y, len], i) => rope(c, k.P(x, y), k.P(x - 18 + s * 0.4, y + len * 0.5), k.P(x - 22 + s * (0.8 + i * 0.1), y + len), 10, i % 2 ? shade(ctx.hair, -0.1) : ctx.hair));
    } };
  // 32 Fita grega: cachos fofos com uma fita na cor do herói passando por cima (o penteado das estátuas)
  HAIR[32] = { front(c, ctx) {
    const k = kit(this, ctx), degs = [-16, -34, -52, -70, -88, -106, -124, -142, -160, -176];
    const top = scallops(degs.map(d => k.S(d, 9)), 6);
    const low = scallops([k.S(-176, 9), k.P(-62, 8), k.P(-58, 18), k.P(-47, 8)], 4.5, -40, 0).concat([[k.P(-47, 8), k.P(-40, 6), k.P(-34, -2)]]);
    const fr = scallops([k.P(-34, -2), k.P(-22, -12), k.P(-6, -15), k.P(10, -15), k.P(26, -13), k.P(40, -12), k.S(-16, 9)], -4);
    const p = runs(top.concat(low, fr));
    const curl = (x, y) => [k.P(x, y), k.P(x + 3, y - 3.5), k.P(x + 6.5, y - 0.5)];
    cel(c, p, ctx.hair, { shadow: k.cap, lines: [curl(-34, -46), curl(-10, -54), curl(14, -48), curl(-48, -10), curl(-24, -22), curl(4, -26), curl(26, -24)], lw: 2.2 });
    const band = runs([[k.P(58, -30), k.P(0, -42), k.P(-66, -30)], [k.P(-66, -30), k.P(-66, -20)], [k.P(-66, -20), k.P(0, -31), k.P(60, -21)], [k.P(60, -21), k.P(58, -30)]]);
    c.save(); c.clip(p); cel(c, band, ctx.plume, { shadow: runs([[k.P(-80, -24), k.P(0, -34), k.P(80, -24)], [k.P(80, -24), k.P(80, 0)], [k.P(80, 0), k.P(-80, 0)]]) }); c.restore();
  } };
  // 33 Coques duplos: risca no meio e dois coques no alto, cada um com a sua fita
  HAIR[33] = { front(c, ctx) {
    const k = kit(this, ctx), B1 = k.S(-64, 15), B2 = k.S(-126, 15);
    bun(c, B2[0], B2[1], 13, shade(ctx.hair, -0.1)); bun(c, B1[0], B1[1], 12, ctx.hair);
    const p = runs([k.A(-18, -172, ramp([0, 3, 4, 4, 3.6, 3]))].concat(k.lower(3), k.backLine(-18)));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(2.2), lines: [[k.P(-4, -54), k.P(-8, -40), k.P(-10, -26)], [k.P(30, -26), k.P(16, -40), k.P(6, -50)], [k.P(-24, -46), k.P(-36, -36), k.P(-46, -20)]] });
    const t1 = k.S(-64, 3), t2 = k.S(-126, 3);
    tie(c, t1, t1, 13, ctx.plume, 5); tie(c, t2, t2, 13, ctx.plume, 5);
  } };
  // 34 Tigela: a "cuia" — calota redonda com a borda cortada reto de orelha a orelha, em pontinhas
  HAIR[34] = { front(c, ctx) {
    const k = kit(this, ctx), edge = [];
    for (let i = 0; i <= 16; i++) {
      const x = -64 + 114 * i / 16, y = x < -34 ? 2 - 10 * (x + 64) / 30 : -11 - 2 * (x + 34) / 84;
      edge.push(k.P(x, y + (i % 2 ? 3 : 0)));
    }
    const p = runs([k.A(-9, -178, ramp([1, 7, 9, 9.5, 9, 9])), [k.S(-178, 9), edge[0]]].concat(zig(edge), [[edge[16], k.S(-9, 1)]]));
    cel(c, p, ctx.hair, { shadow: k.cap, hi: k.shine(4.5), lines: [[k.P(-14, -52), k.P(-18, -34), k.P(-22, -14)], [k.P(8, -52), k.P(8, -34), k.P(6, -15)], [k.P(28, -44), k.P(30, -30), k.P(28, -16)], [k.P(-36, -40), k.P(-42, -22), k.P(-48, -4)]] });
  } };
  // 35 Moicano: lados raspados e uma faixa alta e reta no meio da cabeça, com a borda serrilhada
  HAIR[35] = { front(c, ctx) {
    const k = kit(this, ctx), col = blend(ctx.hair, ctx.skin, 0.42);
    const sides = runs([k.A(-20, -172, 1.8)].concat(k.lower(1.6), [[k.P(-34, -2), k.P(-26, -14), k.P(-6, -21), k.P(20, -23), k.S(-20, 0)]]));
    cel(c, sides, col, { shadow: k.cap }); dots(c, sides, shade(col, -0.22), -60, -60, 56, 4, 6);
    const H = ramp([12, 20, 25, 26, 23, 15]), top = [], N = 12;
    for (let i = 0; i <= N; i++) { const u = i / N, d = -28 - 136 * u; top.push(i % 2 ? k.S(d, 3 + H(u) * 0.42) : k.S(d - 5, H(u) + 4)); }
    const p = runs(zig(top).concat([[top[N], k.S(-162, 0)], k.A(-162, -30, -1), [k.S(-30, -1), top[0]]]));
    cel(c, p, ctx.hair, { shadow: behind([k.S(-50, 40), k.S(-60, 0)]), lines: [-50, -72, -94, -116, -138].map(d => [k.S(d, 2), k.S(d - 2, 12), k.S(d - 3, 24)]) });
  } };

  // ======================= BARBAS (3..22) =======================
  // As cheias só dizem o que muda da bochecha de longe para baixo; a última ponta é [-49,47], atrás do maxilar.
  const fullPath = Body.fullBeard;                              // src/render/body.js: o mesmo contorno da barba antiga, já encaixado em cada cabeça
  const beardShadow = len => poly([[-70, 24], [-36, 54], [-10, 66], [2, 84], [12, 40 + len], [-70, 40 + len]]);
  const MU = [[[-17, 47], [-12, 39], [0, 38], [14, 41], [22, 47], [24, 56]], [[24, 56], [14, 49], [0, 45.5], [-10, 43], [-17, 47]]];
  const muShadow = runs([[[-30, 44], [0, 44], [30, 50]], [[30, 50], [30, 70]], [[30, 70], [-30, 70]]]);

  // 3 Bigode: só o bigode, cheio
  BEARD[3] = { mu(c, ctx) {
    cel(c, runs([[[-20, 48], [-14, 37.5], [0, 36], [14, 39], [23, 45], [27, 56]], [[27, 56], [16, 49], [0, 46], [-12, 44], [-20, 48]]]), ctx.hair, { shadow: muShadow, lines: [[[-8, 40], [-4, 42], [0, 44]], [[8, 41], [12, 44], [15, 47]]], lw: 2 });
  } };
  // 4 Bigodão: o de morsa, que cai sobre o lábio em fios
  BEARD[4] = { mu(c, ctx) {
    const p = runs([[[-25, 51], [-19, 35], [0, 32], [17, 35], [29, 45], [33, 62]], [[33, 62], [25, 55]], [[25, 55], [19, 61]], [[19, 61], [13, 53]], [[13, 53], [6, 58]], [[6, 58], [0, 50]], [[0, 50], [-8, 55]], [[-8, 55], [-12, 48]], [[-12, 48], [-19, 55]], [[-19, 55], [-25, 51]]]);
    cel(c, p, ctx.hair, { shadow: runs([[[-30, 46], [0, 45], [34, 52]], [[34, 52], [34, 70]], [[34, 70], [-30, 70]]]), lines: [[[-12, 38], [-10, 44], [-12, 50]], [[4, 37], [6, 44], [6, 52]], [[18, 40], [21, 47], [22, 55]]], lw: 2.2 });
  } };
  // 5 Bigode torcido: fino, com as pontas enroladas para cima
  BEARD[5] = { mu(c, ctx) {
    cel(c, strip([[-21, 45], [-30, 43], [-32, 36], [-26, 32]], t => 3.6 * (1 - t) + 1.2), ctx.hair);
    cel(c, strip([[26, 46], [34, 43], [36, 36], [30, 32]], t => 3.6 * (1 - t) + 1.2), ctx.hair);
    cel(c, strip([[-22, 46], [2, 39.5], [27, 46]], t => 1.8 + 3.6 * Math.sin(Math.PI * t)), ctx.hair, { lw: 2 });
  } };
  // 6 Por fazer: a sombra dos fios no rosto, sem contorno (não é uma barba: é a cara de quem viajou três dias)
  BEARD[6] = { cheek: false, draw(c, ctx) {
    const reg = runs([[[-44, 4], [-40, 0], [-35, 4]], [[-35, 4], [-33, 20], [-28, 34], [-20, 42]], [[-20, 42], [-10, 39], [0, 38.5], [12, 40], [19, 45], [22, 52]], [[22, 52], [32, 51], [41, 49]],
      [[41, 49], [38, 58], [32, 66], [20, 71], [4, 69], [-14, 63], [-32, 54], [-45, 46]], [[-45, 46], [-46, 26], [-44, 4]]]);
    const a0 = c.globalAlpha; c.globalAlpha = a0 * 0.34; c.fillStyle = ctx.hair; c.fill(reg); c.globalAlpha = a0;
    dots(c, reg, shade(ctx.hair, -0.1), -48, 0, 44, 82, 4.4);
  } };
  // 7 Costeletas: grossas, descendo pela bochecha até o maxilar; queixo e buço limpos
  BEARD[7] = { cheek: true, draw(c, ctx) {
    const p = runs([[[-47, 2], [-44.5, -5], [-41, -11]], [[-41, -11], [-36, 8], [-30, 28], [-21, 44], [-10, 57]], [[-10, 57], [-18, 67], [-32, 62]], [[-32, 62], [-45, 53], [-49, 40], [-48.5, 14], [-47, 2]]]);
    cel(c, p, ctx.hair, { shadow: poly([[-70, 20], [-40, 40], [-20, 60], [-20, 80], [-70, 80]]), lines: [[[-40, 8], [-39, 26], [-34, 44]], [[-30, 30], [-24, 44], [-16, 54]]], lw: 2.2 });
  } };
  // 8 Contorno: uma faixa fina acompanhando o maxilar, da costeleta ao queixo
  BEARD[8] = { cheek: true, draw(c, ctx) {
    const p = runs([[[-47, 2], [-44.5, -5], [-41, -11]], [[-41, -11], [-39, 8], [-39, 26], [-37, 42], [-27, 52], [-12, 60], [6, 65], [20, 65], [29, 60], [36, 48], [45, 24]],
      [[45, 24], [48.5, 31], [43.5, 50], [36, 67], [27, 74.5], [2, 75.5], [-16, 69.5], [-33, 61.5], [-47, 50], [-49, 30], [-48.5, 14], [-47, 2]]]);
    cel(c, p, ctx.hair, { lw: 2 });
  } };
  // 9 Barbicha: um tufo pequeno logo abaixo do lábio
  BEARD[9] = { draw(c, ctx, sw) {
    const X = this.look.snout ? 12 : 1, Y = this.look.snout ? 9 : 0, q = (x, y) => [x + X, y + Y];      // com focinho a boca é mais baixa: o tufo desce para o queixo
    cel(c, runs([[q(1, 57), q(8, 55.5), q(15, 58)], [q(15, 58), q(14, 67), q(10 + sw * 0.05, 75)], [q(10 + sw * 0.05, 75), q(5, 66), q(1, 57)]]), ctx.hair, { lw: 2 });
  } };
  // 10 Cavanhaque fechado: bigode e queixo ligados em volta da boca
  BEARD[10] = { draw(c, ctx, sw) {
    const p = new Path2D();
    p.addPath(runs([[[-19, 47], [-13, 37], [0, 36], [14, 39], [24, 46], [28, 56], [29, 66], [24 + sw * 0.1, 80], [10, 84], [0, 78], [-8, 66], [-14, 56], [-19, 47]]]));
    p.addPath(runs([[[-6, 48], [0, 57], [8, 62], [16, 58], [18, 51], [8, 47], [-6, 48]]]));       // o furo da boca, no sentido contrário
    cel(c, p, ctx.hair, { shadow: runs([[[-20, 58], [0, 70], [30, 72]], [[30, 72], [30, 100]], [[30, 100], [-20, 100]]]), lines: [[[8, 72], [14, 76], [20, 77]]], lw: 2 });
  } };
  // 11 Barba curta: a cheia aparada rente ao maxilar
  BEARD[11] = { cheek: true, draw(c, ctx) {
    const p = fullPath([[[40, 59], [35, 67], [28, 74], [19, 76.5], [9, 76.5]], [[9, 76.5], [-4, 74], [-18, 68.5], [-32, 61.5], [-44, 53], [-49, 47]]]);
    cel(c, p, ctx.hair, { shadow: runs([[[-70, 26], [-36, 50], [-10, 60], [14, 64], [34, 58], [56, 48]], [[56, 48], [56, 100]], [[56, 100], [-70, 100]]]), lines: [[[-38, 8], [-37, 26], [-32, 42]], [[-16, 52], [-10, 58], [-2, 64]]], lw: 2.2 });
    dots(c, p, shade(ctx.hair, -0.25), -48, 0, 44, 76, 6);
  } };
  // 12 Barba de bode: comprida e fina só no queixo, sem bigode
  BEARD[12] = { draw(c, ctx, sw) {
    const s = sw * 0.4;
    cel(c, runs([[[-2, 58], [12, 59], [26, 63], [28, 72], [23 + s * 0.6, 96], [16 + s, 120]], [[16 + s, 120], [10 + s * 0.6, 96], [3, 76], [-2, 58]]]), ctx.hair,
      { shadow: runs([[[12, 60], [14 + s * 0.6, 96], [16 + s, 124]], [[16 + s, 124], [-10, 124]], [[-10, 124], [-10, 60]]]), lines: [[[14, 70], [16 + s * 0.4, 88], [16 + s * 0.8, 106]]], lw: 2 });
  } };
  // 13 Bifurcada: cheia e comprida, aberta em duas pontas
  BEARD[13] = { cheek: true, draw(c, ctx, sw) {
    const s1 = sw * 0.2, s2 = sw * 0.35;
    const p = fullPath([[[45, 63], [44, 86], [38 + s1, 108], [32 + s2, 130]], [[32 + s2, 130], [24 + s1, 110]], [[24 + s1, 110], [12 + s2, 132]], [[12 + s2, 132], [2 + s1, 110], [-10, 91], [-26, 76], [-40, 62], [-49, 47]]]);
    cel(c, p, ctx.hair, { shadow: beardShadow(96), lines: [[[-38, 8], [-37, 26], [-32, 42]], [[30, 88], [32 + s1, 104], [32 + s2, 122]], [[8, 88], [10 + s1, 104], [12 + s2, 124]], [[-20, 56], [-12, 70], [-2, 86]]], lw: 2.4 });
  } };
  // 14 Trançada: barba cheia com uma trança grossa saindo do queixo, presa com uma conta de ouro
  BEARD[14] = { cheek: true, draw(c, ctx, sw) {
    const s = sw * 0.35, pts = [[18, 76], [20 + s * 0.3, 96], [21 + s * 0.6, 114], [21 + s, 132]];
    braid(c, pts, 21, 14, ctx.hair);
    const p = fullPath([[[42, 61], [38, 71], [30, 80], [20, 86], [10, 86]], [[10, 86], [-4, 82], [-20, 74], [-34, 64], [-45, 54], [-49, 47]]]);
    cel(c, p, ctx.hair, { shadow: beardShadow(60), lines: [[[-38, 8], [-37, 26], [-32, 42]], [[-20, 52], [-14, 62], [-6, 72]], [[12, 56], [16, 66], [18, 76]]], lw: 2.4 });
    const e = pts[pts.length - 1], d = [e[0] - pts[pts.length - 2][0], e[1] - pts[pts.length - 2][1]];
    tuft(c, add(e, d, 0.1), d, 14, 10, ctx.hair); tie(c, e, d, 12, '#e6bf5a', 6);
  } };
  // 15 Duas tranças: barba cheia e duas tranças com contas
  BEARD[15] = { cheek: true, draw(c, ctx, sw) {
    const s = sw * 0.35, A = [[4, 78], [3 + s * 0.3, 96], [2 + s * 0.6, 114], [1 + s, 128]], B2 = [[28, 74], [31 + s * 0.3, 92], [33 + s * 0.6, 110], [34 + s, 124]];
    braid(c, A, 17, 12, shade(ctx.hair, -0.1)); braid(c, B2, 17, 12, ctx.hair);
    const p = fullPath([[[42, 61], [38, 71], [30, 80], [20, 86], [10, 86]], [[10, 86], [-4, 82], [-20, 74], [-34, 64], [-45, 54], [-49, 47]]]);
    cel(c, p, ctx.hair, { shadow: beardShadow(60), lines: [[[-38, 8], [-37, 26], [-32, 42]], [[-20, 52], [-14, 62], [-6, 72]]], lw: 2.4 });
    for (const P of [A, B2]) { const e = P[P.length - 1], d = [e[0] - P[P.length - 2][0], e[1] - P[P.length - 2][1]]; tuft(c, add(e, d, 0.1), d, 12, 9, ctx.hair); tie(c, e, d, 10, '#e6bf5a', 5); }
  } };
  // 16 Barba de mago: muito comprida, ondulando até o peito
  BEARD[16] = { cheek: true, draw(c, ctx, sw) {
    const s1 = sw * 0.25, s2 = sw * 0.45, s3 = sw * 0.6;
    const p = fullPath([[[45, 64], [46, 90], [40 + s1, 116], [44 + s2, 140], [36 + s3, 166], [24 + s3, 186]], [[24 + s3, 186], [16 + s2, 164], [6 + s2, 140], [8 + s1, 116], [-6, 96], [-22, 80], [-38, 64], [-49, 47]]]);
    cel(c, p, ctx.hair, { shadow: beardShadow(150), hi: runs([[[22, 60], [30 + s1, 100], [32 + s2, 140]], [[32 + s2, 140], [26 + s1, 100], [16, 64]]]),
      lines: [[[-38, 8], [-37, 26], [-32, 42]], [[30, 70], [34 + s1, 108], [32 + s2, 146]], [[12, 76], [18 + s1, 112], [20 + s3, 160]], [[-14, 62], [-6, 80], [2, 98]]], lw: 2.4 });
  } };
  // 17 Quadrada: barba de rei antigo, grande e reta embaixo, com fileiras de cachinhos
  BEARD[17] = { cheek: true, draw(c, ctx) {
    const p = fullPath([[[45, 64], [47, 88], [47, 112]], [[47, 112], [20, 116], [-8, 112]], [[-8, 112], [-24, 96], [-38, 72], [-49, 47]]]);
    const curls = [];
    for (const [y, x0, x1] of [[70, -24, 40], [86, -14, 42], [102, -4, 42]]) for (let x = x0; x < x1; x += 11) curls.push([[x, y], [x + 3.5, y - 4], [x + 7, y - 0.5]]);
    cel(c, p, ctx.hair, { shadow: beardShadow(80), lines: [[[-38, 8], [-37, 26], [-32, 42]]].concat(curls), lw: 2.2 });
  } };
  // 18 Cacheada: a barba de filósofo, cheia e toda em cachos
  BEARD[18] = { cheek: true, draw(c, ctx) {
    const out = scallops([[43.5, 51], [44, 64], [42, 77], [34, 88], [22, 96], [8, 96], [-6, 90], [-20, 80], [-34, 68], [-45, 57], [-49, 47]], 4.5, 0, 40);
    const p = fullPath(out);
    const curl = (x, y) => [[x, y], [x + 3, y - 3.5], [x + 6.5, y - 0.5]];
    cel(c, p, ctx.hair, { shadow: beardShadow(70), lines: [[[-38, 8], [-37, 26], [-32, 42]], curl(-30, 56), curl(-14, 70), curl(2, 82), curl(18, 80), curl(28, 66), curl(-40, 30), curl(-4, 60), curl(14, 64)], lw: 2.2 });
  } };
  // 19 Desgrenhada: cheia, com pontas para todo lado
  BEARD[19] = { cheek: true, draw(c, ctx, sw) {
    const s = sw * 0.3, tips = [[43.5, 51], [47, 63], [42, 67], [46, 82], [36, 84], [36 + s, 100], [26, 92], [20 + s, 108], [12, 94], [2 + s, 104], [-4, 88], [-16, 94], [-18, 78], [-32, 82], [-32, 66], [-46, 66], [-45, 57], [-55, 53], [-49, 47]];
    const p = fullPath(zig(tips));
    cel(c, p, ctx.hair, { shadow: beardShadow(70), lines: [[[-38, 8], [-37, 26], [-32, 42]], [[-20, 54], [-16, 66], [-14, 80]], [[12, 58], [16, 72], [20, 92]], [[28, 60], [32, 70], [34, 84]]], lw: 2.4 });
  } };
  // 20 Bigode caído: fino, com as pontas descendo além do queixo
  BEARD[20] = { mu(c, ctx, sw) {
    const s = sw * 0.25;
    cel(c, strip([[-20, 46], [-24, 64], [-21 + s, 90]], t => 4.6 * (1 - t * 0.8)), ctx.hair);
    cel(c, strip([[22, 48], [27, 68], [26 + s, 96]], t => 4.6 * (1 - t * 0.8)), ctx.hair);
    cel(c, strip([[-20, 45], [2, 38], [23, 47]], t => 2.4 + 3 * Math.sin(Math.PI * t)), ctx.hair, { lw: 2 });
  } };
  // 21 Âncora: bigode de pontas finas + queixo pontudo que corre um pouco pelo maxilar
  BEARD[21] = { draw(c, ctx, sw) {
    cel(c, runs([[[-2, 58], [10, 58], [26, 62], [31, 72], [21 + sw * 0.15, 94]], [[21 + sw * 0.15, 94], [10, 80], [-4, 72], [-22, 66]], [[-22, 66], [-14, 62], [-2, 58]]]), ctx.hair,
      { shadow: runs([[[10, 62], [16, 80], [21, 96]], [[21, 96], [-30, 96]], [[-30, 96], [-30, 62]]]), lines: [[[12, 66], [16, 76], [19, 86]]], lw: 2 });
  }, mu(c, ctx) {
    cel(c, strip([[-22, 45], [2, 39], [28, 45]], t => 0.9 + 2.8 * Math.sin(Math.PI * t)), ctx.hair, { lw: 2 });
  } };
  // 22 Suíças: costeletas largas ligadas pelo bigode; o queixo fica limpo
  BEARD[22] = { cheek: true, draw(c, ctx) {
    const p = runs([[[-47, 2], [-44.5, -5], [-41, -11]], [[-41, -11], [-37, 6], [-34, 20], [-28, 32], [-20, 40]], [[-20, 40], [-11, 37.5], [0, 37], [11, 39], [19, 44], [23, 53]],
      [[23, 53], [12, 48], [0, 46], [-10, 46], [-14, 54]], [[-14, 54], [-18, 66], [-31, 65], [-45, 55], [-49, 44], [-48.5, 14], [-47, 2]]]);
    cel(c, p, ctx.hair, { shadow: poly([[-70, 20], [-40, 46], [-20, 62], [-20, 90], [-70, 90]]), lines: [[[-40, 8], [-39, 26], [-34, 44]], [[-28, 46], [-24, 56], [-16, 60]]], lw: 2.2 });
  } };
})(typeof window !== 'undefined' ? window : globalThis);
