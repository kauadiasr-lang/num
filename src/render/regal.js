/* O traje de MARLENIOLTZ I (look.regal). Ele lutava de tronco nu, tanga e uma capinha: o chefe mais forte do jogo parecia o mais pobre.
 * POUCAS PEÇAS, no traço do rascunho (cor chapada, uma sombra dura, contorno grosso): muita peça pequena vira sujeira no boneco.
 *  - manto de marfim com barra de ouro, atrás de tudo (inclusive das pernas): é o que dá a silhueta de quem manda no Coliseu;
 *  - gola de ouro com uma pedra, tabardo verde com o "I" (os quatro têm II, IV, V e G) e braçadeiras de ouro;
 *  - o resplendor do trono atrás da cabeça, com um pedaço arrancado (ele voltou da morte); os raios apagam com a Concentração.
 * src/render/body.js chama daqui nas camadas certas; as braçadeiras entram assadas no atlas (GEAR), sem custo por quadro.
 * O boneco diz o estado: pup.mind01 (0 a 1, a Concentração) e pup.haloHot (depois que ele volta da morte). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, K = R.BodyKit; if (!K) return;
  const { frame, poly, fs, cel, shade, mix, seg, cut, plateSeg, WAIST, INK } = K;
  const IVORY = '#f4ecd4', GOLD = '#e8b84a', PALE = '#fff0b8', EMER = '#1f7a55', EMER_HI = '#5dffb0';
  const P = d => new Path2D(d), n1 = v => Math.round(v * 10) / 10;
  const curve = a => P(a.map(q => (typeof q === 'string' ? q : n1(q[0]) + ' ' + n1(q[1]))).join(' '));
  /** Pedra verde facetada: a mesma no peitoral, no cinto, na ombreira e nos joelhos. */
  function gem(c, x, y, r) {
    const p = poly([[x, y - r], [x + r * 0.78, y], [x, y + r], [x - r * 0.78, y]]); fs(c, p, '#2fbf7f', 2.6);
    c.save(); c.clip(p); c.fillStyle = EMER_HI; c.fillRect(x - r, y - r, r, r); c.fillStyle = '#ffffff'; c.fillRect(x - r * 0.34, y - r * 0.5, r * 0.3, r * 0.3); c.restore();
  }

  // ---------- manto e gola: atrás de tudo ----------
  function cape(pup, c, ctx) {
    const { S, T, J } = ctx, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis, an = J.anB[1];
    const t = pup.t || 0, sw = Math.sin(t * 2.1) * 9 - pup.pose.lean * 34, sw2 = Math.sin(t * 2.1 + 1.4) * 7;
    frame(c, S, T, 'torso', () => {
      const body = curve(['M', [sB[0] - 14, sB[1] - 8], 'Q', [nk[0], nk[1] - 8], [sF[0] + 14, sF[1] - 6],
        'C', [sF[0] + 46, sF[1] + 80], [sF[0] + 24 + sw2, pv[1] + 90], [sF[0] + 40 + sw2, an - 40],
        'Q', [sF[0] - 6, an - 8], [pv[0] - 6 + sw * 0.6, an - 26], 'Q', [pv[0] - 46 + sw * 0.8, an + 8], [sB[0] - 26 + sw, an - 16],
        'Q', [sB[0] - 62 + sw * 1.2, an + 14], [sB[0] - 118 + sw * 1.7, an - 14],
        'C', [sB[0] - 68 + sw, pv[1] + 120], [sB[0] - 84 + sw * 0.6, pv[1] - 30], [sB[0] - 14, sB[1] - 8], 'Z']);
      cel(c, body, IVORY, {
        shadow: curve(['M', [pv[0] - 10, sB[1]], 'C', [pv[0] - 40 + sw * 0.4, pv[1]], [pv[0] - 20 + sw, pv[1] + 140], [pv[0] - 46 + sw, an + 30], 'L', [sF[0] + 80, an + 30], 'L', [sF[0] + 80, sB[1]], 'Z']),
        lines: [[[sB[0] - 26, sB[1] + 70], [sB[0] - 46 + sw * 0.5, pv[1] + 40], [sB[0] - 62 + sw, an - 90]], [[sB[0] + 14, pv[1] + 20], [sB[0] + 4 + sw * 0.6, pv[1] + 130], [sB[0] - 16 + sw, an - 40]],
          [[sF[0] + 6, pv[1] + 60], [sF[0] + 16 + sw2, pv[1] + 150], [sF[0] + 8 + sw2, an - 60]]], lw: 4,
      });
      // a barra de ouro dá a volta embaixo (recortada pelo próprio manto)
      c.save(); c.clip(body); c.lineCap = 'round'; c.lineJoin = 'round';
      const hem = curve(['M', [sF[0] + 40 + sw2, an - 40], 'Q', [sF[0] - 6, an - 8], [pv[0] - 6 + sw * 0.6, an - 26], 'Q', [pv[0] - 46 + sw * 0.8, an + 8], [sB[0] - 26 + sw, an - 16], 'Q', [sB[0] - 62 + sw * 1.2, an + 14], [sB[0] - 118 + sw * 1.7, an - 14]]);
      c.strokeStyle = INK; c.lineWidth = 40; c.stroke(hem); c.strokeStyle = GOLD; c.lineWidth = 32; c.stroke(hem);
      c.restore(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(body);
      // gola alta: duas abas atrás da cabeça, a de trás menor
      for (const [side, k] of [[-1, 0.86], [1, 0.62]]) {
        const x = nk[0] + (side > 0 ? 8 : -2), y = nk[1], q = (dx, dy) => [x + side * dx * k, y + dy * k];
        fs(c, curve(['M', q(4, 4), 'Q', q(40, -4), q(66, -66), 'Q', q(76, -28), q(68, 2), 'Q', q(58, 30), q(30, 34), 'Z']), GOLD, 5);
      }
    });
  }

  // ---------- tronco: tabardo, cinto e gola ----------
  /** Chamada já dentro do quadro do tronco (body.js, _torsoGear). */
  function torso(pup, c, ctx) {
    const { J, sx } = ctx, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis, kn = J.knF[1], W = WAIST[sx], [tl, tr, br, bl] = W.belt, cx = W.cx;
    const t = pup.t || 0, sw = Math.sin(t * 2.6) * 4 - pup.pose.lean * 26, by = (bl[1] + br[1]) / 2;
    // tabardo: do cinto até abaixo do joelho, em bico, com o número dele
    const tip = kn - 4, tab = curve(['M', [bl[0] + 16, by - 4], 'L', [br[0] - 16, by - 4], 'L', [br[0] - 4 + sw, tip - 40], 'L', [cx + sw, tip + 14], 'L', [bl[0] + 4 + sw, tip - 40], 'Z']);
    cel(c, tab, EMER, { shadow: curve(['M', [cx + 8, by], 'L', [cx + 4 + sw, tip + 30], 'L', [br[0] + 40, tip], 'L', [br[0] + 40, by], 'Z']) });
    c.save(); c.clip(tab); c.strokeStyle = GOLD; c.lineWidth = 18; c.stroke(tab); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(curve(['M', [bl[0] + 28, by], 'L', [bl[0] + 17 + sw, tip - 46], 'L', [cx + sw, tip - 8], 'L', [br[0] - 17 + sw, tip - 46], 'L', [br[0] - 28, by]])); c.restore();
    c.strokeStyle = INK; c.lineWidth = 4.6; c.stroke(tab);
    const ey = (by + tip) / 2 - 4, ex = cx + sw * 0.6;
    fs(c, poly([[ex - 13, ey - 24], [ex + 13, ey - 24], [ex + 13, ey - 17], [ex + 6, ey - 17], [ex + 6, ey + 17], [ex + 13, ey + 17], [ex + 13, ey + 24], [ex - 13, ey + 24], [ex - 13, ey + 17], [ex - 6, ey + 17], [ex - 6, ey - 17], [ex - 13, ey - 17]]), PALE, 3);
    // cinto de couro escuro com aro de ouro e a pedra
    const belt = curve(['M', tl, 'Q', [cx, tl[1] + 10], tr, 'L', br, 'Q', [cx, by + 12], bl, 'Z']);
    cel(c, belt, '#3a2616'); c.save(); c.clip(belt); c.strokeStyle = GOLD; c.lineWidth = 12; c.stroke(belt); c.restore(); c.strokeStyle = INK; c.lineWidth = 4.6; c.stroke(belt);
    const gy = (tl[1] + by) / 2 + 3, buckle = new Path2D(); buckle.arc(cx, gy, 25, 0, 6.283); fs(c, buckle, GOLD, 4.2); gem(c, cx, gy, 17);
    // peitoral: meia-lua larga em volta do pescoço
    const L0 = [sB[0] + 6, sB[1] - 4], R0 = [sF[0] - 6, sF[1] - 4], low = nk[1] + 82;
    const gorget = curve(['M', L0, 'Q', [nk[0] + 6, low + 26], R0, 'L', [sF[0] - 24, sF[1] - 18], 'Q', [nk[0] + 6, low - 34], [sB[0] + 26, sB[1] - 18], 'Z']);
    cel(c, gorget, GOLD, { shadow: curve(['M', L0, 'Q', [nk[0] + 6, low + 26], R0, 'L', [R0[0], R0[1] + 30], 'Q', [nk[0] + 6, low + 56], [L0[0], L0[1] + 30], 'Z']) });
    c.strokeStyle = shade(GOLD, -0.42); c.lineWidth = 3; c.stroke(curve(['M', [sB[0] + 18, sB[1] - 8], 'Q', [nk[0] + 6, low - 2], [sF[0] - 17, sF[1] - 9]]));
    gem(c, mix(L0, R0, 0.52)[0], low - 4, 15);
  }

  // ---------- cabeça ----------
  /** Resplendor atrás da cabeça: os raios do trono, com um pedaço arrancado. Cada raio é um pedaço da Concentração. */
  const RAYS = 13, GAP = 3;                                   // o terceiro lugar a contar da nuca está quebrado
  function halo(pup, c, ctx) {
    pup._headFrame(c, ctx, () => {
      const t = pup.t || 0, m = pup.mind01 === undefined ? 1 : pup.mind01, hot = pup.haloHot, on = hot ? '#ff7a42' : '#ffd76a', cx = -10, cy = -10, a0 = c.globalAlpha;
      let k = 0; c.lineJoin = 'round';
      for (let i = 0; i < RAYS; i++) {
        const a = Math.PI * (0.9 + i / (RAYS - 1) * 1.16), broke = i === GAP, lit = !broke && (++k - 0.5) / (RAYS - 1) <= m;
        const r0 = broke ? 86 : 68, r1 = (i % 2 ? 100 : 120) + (broke ? 16 : 0) + (lit ? Math.sin(t * 2.2 + i) * 2.5 : 0), w = i % 2 ? 0.075 : 0.095, dx = broke ? -6 : 0, dy = broke ? -8 + Math.sin(t * 1.7) * 4 : 0;
        const p = poly([[cx + dx + Math.cos(a - w) * r0, cy + dy + Math.sin(a - w) * r0], [cx + dx + Math.cos(a) * r1, cy + dy + Math.sin(a) * r1], [cx + dx + Math.cos(a + w) * r0, cy + dy + Math.sin(a + w) * r0]]);
        fs(c, p, lit ? on : broke ? shade(on, -0.35) : '#4c3d5e', 3.4);
      }
      const arc = (from, to) => { c.beginPath(); c.arc(cx, cy, 68, Math.PI * from, Math.PI * to); c.stroke(); };
      const gap = 0.9 + GAP / (RAYS - 1) * 1.16;
      for (const [lw, col] of [[12, INK], [6.4, m > 0 ? on : '#4c3d5e']]) { c.strokeStyle = col; c.lineWidth = lw; arc(0.9, gap - 0.055); arc(gap + 0.055, 2.06); }
      c.globalAlpha = a0;
    });
  }
  // ---------- braçadeiras: assadas no atlas, por cima do antebraço ----------
  const GEAR = {};
  for (const side of ['B', 'F']) {
    const dk = col => (side === 'F' ? shade(col, -0.22) : col);                     // F = o lado de longe
    GEAR['arm' + side + '_lo'] = (q, G) => {
      const el = G.J['el' + side], ha = G.J['ha' + side];
      q.lineJoin = 'round'; plateSeg(q, el, ha, 0.34, 0.88, dk(GOLD), 28, [0.5, 0.72], [0.34, 0.88]); seg(q, el, ha, 0.36, 0.42, dk(EMER)); cut(q, el, ha, 0.42, INK, 2.4);
    };
  }

  R.Regal = { cape, torso, halo, GEAR };
})(typeof window !== 'undefined' ? window : globalThis);
