/* Os bichos do jogo (montarias, bichos da terra, o boi da carroça). O usuário: "Os animais do jogo estão muito feios e
 * geométricos, todos". Eram peças soltas e regulares (cápsula por corpo, retângulo por pescoço, tubo por perna). Aqui cada um é:
 *  - UMA silhueta em curvas: corpo, pescoço, cabeça e pernas de cá contornados juntos (o traço de dentro some — ver mass());
 *  - pernas com anatomia (ombro, cotovelo, joelho, jarrete, quartela), grossas em cima e finas na canela, com casco ou pata;
 *  - volume em cor chapada: uma luz no lombo e uma sombra que acompanha o contorno de baixo;
 *  - crina, rabo, galhada, chifre e asa feitos de formas que afinam até a ponta.
 * Coordenadas do bicho: chão em y = 0, para cima é negativo, olhando para +x. Quem chama cuida de posição, espelho e escala. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB;
  const INK = '#1f170f', OL = 3, TAU = Math.PI * 2;

  const SH = new Map();
  /** Clareia (k > 0) ou escurece (k < 0) uma cor #rrggbb. */
  function sh(h, k) {
    const key = h + k; let v = SH.get(key);
    if (v) return v;
    const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(x => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k));
    v = '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); SH.set(key, v); return v;
  }

  // ---------- formas ----------
  /** Curva fechada e macia por pontos [x, y, quina?] (Catmull-Rom centrípeta). Sempre no mesmo sentido: o recorte de várias peças
   *  juntas precisa disso (em sentidos opostos, onde duas se cruzam abria um buraco). */
  function smooth(P) {
    const n = P.length; let area = 0;
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area < 0) P = P.slice().reverse();
    const path = new Path2D(); path.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      const d1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 0.01, d2 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 0.01,
        d3 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 0.01;
      let ax = p1[0], ay = p1[1], bx = p2[0], by = p2[1];
      if (!p1[2]) { const k = 1 / (3 * d1 * (d1 + d2)), m = 2 * d1 * d1 + 3 * d1 * d2 + d2 * d2; ax = (d1 * d1 * p2[0] - d2 * d2 * p0[0] + m * p1[0]) * k; ay = (d1 * d1 * p2[1] - d2 * d2 * p0[1] + m * p1[1]) * k; }
      if (!p2[2]) { const k = 1 / (3 * d3 * (d3 + d2)), m = 2 * d3 * d3 + 3 * d3 * d2 + d2 * d2; bx = (d3 * d3 * p1[0] - d2 * d2 * p3[0] + m * p2[0]) * k; by = (d3 * d3 * p1[1] - d2 * d2 * p3[1] + m * p2[1]) * k; }
      path.bezierCurveTo(ax, ay, bx, by, p2[0], p2[1]);
    }
    path.closePath(); return path;
  }
  /** Contorno de um membro: J = [x, y, raio da frente, raio de trás, raio da frente no meio do gomo?, raio de trás no meio?]. */
  function limb(J) {
    const F = [], B = [], n = J.length, nor = (x, y) => { const l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
    for (let i = 0; i < n; i++) {
      const j = J[i], a = J[Math.max(0, i - 1)], b = J[Math.min(n - 1, i + 1)], u = nor(b[0] - a[0], b[1] - a[1]);
      F.push([j[0] + u[0] * j[2], j[1] + u[1] * j[2]]); B.push([j[0] - u[0] * j[3], j[1] - u[1] * j[3]]);
      if (j[4] !== undefined && i < n - 1) {
        const q = J[i + 1], mx = (j[0] + q[0]) / 2, my = (j[1] + q[1]) / 2, v = nor(q[0] - j[0], q[1] - j[1]);
        F.push([mx + v[0] * j[4], my + v[1] * j[4]]); B.push([mx - v[0] * j[5], my - v[1] * j[5]]);
      }
    }
    F[F.length - 1].push(1); B[B.length - 1].push(1);
    return F.concat(B.reverse());
  }
  /** Peça que afina (rabo, galho, chifre): pontos da linha do meio e a meia-largura em cada um. */
  const tube = (pts, w) => smooth(limb(pts.map((p, i) => [p[0], p[1], w[i], w[i]])));
  /** Mecha: nasce entre a e b e termina em ponta em t; bow = o quanto a barriga da mecha sai. */
  function lock(a, b, t, bow) {
    const mx = (a[0] + t[0]) / 2, my = (a[1] + t[1]) / 2, nx = (b[0] + t[0]) / 2, ny = (b[1] + t[1]) / 2;
    return smooth([[a[0], a[1], 1], [mx - bow, my - bow * 0.3], [t[0], t[1], 1], [nx - bow * 0.2, ny + bow * 0.5], [b[0], b[1], 1]]);
  }
  const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return [v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]; };

  /** Várias peças lidas como um bicho só: o contorno grosso de todas primeiro, o preenchimento por cima. o = { col, shade, light,
   *  dx, dy (largura da sombra), lw, paint(c) (manchas por dentro, recortadas) }. */
  function mass(c, shapes, o) {
    const lw = o.lw || OL, dx = o.dx === undefined ? 3.5 : o.dx, dy = o.dy === undefined ? 7 : o.dy;
    c.strokeStyle = INK; c.lineWidth = lw * 2; c.lineJoin = 'round';
    for (const s of shapes) c.stroke(s);
    c.translate(0, 0.8); for (const s of shapes) c.stroke(s); c.translate(0, -0.8);      // o traço de baixo mais pesado
    const U = new Path2D(); for (const s of shapes) U.addPath(s);
    c.save(); c.clip(U);
    c.fillStyle = o.light || o.col; c.fill(U);
    c.translate(1, 2.4); c.clip(U);
    c.fillStyle = o.shade || sh(o.col, -0.24); c.fill(U);
    c.translate(-1 - dx, -2.4 - dy); c.fillStyle = o.col; c.fill(U);
    c.restore();
    if (o.paint) { c.save(); c.clip(U); o.paint(c); c.restore(); }
    return U;
  }
  const one = (c, s, col, lw = OL) => { c.strokeStyle = INK; c.lineWidth = lw * 2; c.lineJoin = 'round'; c.stroke(s); c.fillStyle = col; c.fill(s); };
  /** Linha de forma (músculo, dobra): curva pelos pontos, sem fechar. */
  function line(c, P, lw, a = 1, col = INK) {
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(P[0][0], P[0][1]);
    for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    c.lineTo(P[P.length - 1][0], P[P.length - 1][1]); c.stroke(); c.restore();
  }
  const glow = (c, x, y, rx, ry, a, col, alpha) => { c.save(); c.globalAlpha *= alpha; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); c.restore(); };

  // ---------- passo ----------
  // q = posição da perna no ciclo (0..2π): apoio de 0 a π (o pé vai para trás), voo de π a 2π (sobe e vai para a frente).
  const swingF = (q, A, U) => { const a = Math.cos(q) * A, up = Math.max(0, -Math.sin(q)) * U; return [a * 0.3, a * 0.7, -up * 1.45, up * 0.7]; };
  const swingH = (q, A, U) => { const a = Math.cos(q) * A * 0.9, up = Math.max(0, -Math.sin(q)) * U; return [a * 0.6, a * 0.4 - up * 0.3, up * 1.2, -up * 0.6]; };
  const AIR_F = [0.15, 0.4, -1.35, 0.5], AIR_H = [-0.4, -0.2, 0.75, -0.3];
  function pose(J, da, dx) {
    const out = [[J[0][0] + dx, J[0][1], J[0][2], J[0][3], J[0][4], J[0][5]]]; let x = out[0][0], y = out[0][1], acc = 0;
    for (let k = 1; k < J.length; k++) {
      const ex = J[k][0] - J[k - 1][0], ey = J[k][1] - J[k - 1][1], l = Math.hypot(ex, ey), a = Math.atan2(ex, ey) + (acc += da[k - 1] || 0);
      x += Math.sin(a) * l; y += Math.cos(a) * l; out.push([x, y, J[k][2], J[k][3], J[k][4], J[k][5]]);
    }
    return out;
  }
  /** As quatro pernas no instante: { nf, nh, ff, fh } (near/far, frente/trás). gait 0 parado, 1 trote, 2 galope (ou passo). */
  function legs(S, gait, p, t, air, walk) {
    const A = walk ? (gait ? 0.3 : 0) : gait >= 2 ? 0.6 : gait >= 1 ? 0.36 : 0, U = walk ? (gait ? 0.6 : 0) : gait >= 2 ? 1.12 : gait >= 1 ? 0.78 : 0;
    const gal = gait >= 2 && !walk, qNF = p, qFF = gal ? p + 0.55 : p + Math.PI, qNH = p + Math.PI, qFH = gal ? p + Math.PI + 0.5 : p;
    const fly = (base, s) => base.map((v, i) => v + Math.sin(t * 7 + i + s) * 0.07);
    const f = S.far || [-10, 11];
    return {
      nf: pose(S.fore, air ? fly(AIR_F, 0) : swingF(qNF, A, U), 0), nh: pose(S.hind, air ? fly(AIR_H, 0) : swingH(qNH, A, U), 0),
      ff: pose(S.fore, air ? fly(AIR_F, 2) : swingF(qFF, A, U), f[0]), fh: pose(S.hind, air ? fly(AIR_H, 2) : swingH(qFH, A, U), f[1]),
    };
  }

  // ---------- pés ----------
  function hoof(c, J, rest, col) {
    const n = J.length - 1, a = Math.atan2(J[n][0] - J[n - 1][0], J[n][1] - J[n - 1][1]) - Math.atan2(rest[n][0] - rest[n - 1][0], rest[n][1] - rest[n - 1][1]);
    const w = J[n][2], h = -rest[n][1];
    c.save(); c.translate(J[n][0], J[n][1]); c.rotate(-a * 0.75);
    c.beginPath(); c.moveTo(-w, -1.5); c.quadraticCurveTo(0, -3.5, w, -1.5); c.quadraticCurveTo(w + 2.2, h * 0.4, w + 3.8, h); c.quadraticCurveTo(0, h + 1.8, -w - 1.2, h); c.quadraticCurveTo(-w - 0.8, h * 0.4, -w, -1.5); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
    c.restore();
  }
  function paw(c, J, rest, col, k = 1) {
    const n = J.length - 1, a = Math.atan2(J[n][0] - J[n - 1][0], J[n][1] - J[n - 1][1]) - Math.atan2(rest[n][0] - rest[n - 1][0], rest[n][1] - rest[n - 1][1]);
    c.save(); c.translate(J[n][0], J[n][1]); c.rotate(-a * 0.6); c.scale(k, -rest[n][1] / 6 || k);
    c.beginPath(); c.moveTo(-5, -3); c.bezierCurveTo(0, -7, 11, -5, 12, 2); c.quadraticCurveTo(13, 6.4, 7, 6.4); c.lineTo(-4, 6.4); c.bezierCurveTo(-9, 6, -8, 0, -5, -3); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 1.4; c.beginPath(); c.moveTo(4, 6); c.quadraticCurveTo(3.6, 3, 5, 1.6); c.moveTo(8.4, 5.8); c.quadraticCurveTo(8, 3, 9.2, 1.8); c.stroke();
    c.restore();
  }
  /** As pernas do lado de lá (atrás de tudo), mais escuras. */
  function farLegs(c, S, L, col, o = {}) {
    const light = parseInt(col.slice(1, 3), 16) > 0xe0, dark = sh(col, light ? -0.22 : -0.34);
    mass(c, [smooth(limb(L.ff)), smooth(limb(L.fh))], { col: dark, shade: sh(col, light ? -0.34 : -0.46), dy: 2, paint: o.paint ? () => o.paint(c, [L.ff, L.fh]) : null });
    for (const [J, rest] of [[L.ff, S.fore], [L.fh, S.hind]]) if (S.paw) paw(c, J, rest, o.foot || dark); else hoof(c, J, rest, o.foot || '#2a1f18');
  }
  function nearFeet(c, S, L, col) { for (const [J, rest] of [[L.nf, S.fore], [L.nh, S.hind]]) if (S.paw) paw(c, J, rest, col); else hoof(c, J, rest, col); }
  /** Cano escuro (ou meia branca): do joelho (i) para baixo, mais largo que a perna — o recorte acerta a beirada. */
  function sock(c, J, col, from = 2, rise = 8) {
    const a = J[from], M = [[a[0], a[1] - rise, 0.5, 0.5], [a[0], a[1] + 3, a[2] + 3, a[3] + 3]];
    for (let i = from + 1; i < J.length; i++) M.push([J[i][0], J[i][1] + (i === J.length - 1 ? 4 : 0), J[i][2] + 4, J[i][3] + 4]);
    c.fillStyle = col; c.fill(smooth(limb(M)));
  }

  // ---------- cabeça, olho e orelha ----------
  /** Os pontos da cabeça (desenhados olhando para +x, nuca na origem) levados para o lugar, para entrarem na mesma silhueta. */
  function place(pts, hx, hy, a, s) {
    const cs = Math.cos(a) * s, sn = Math.sin(a) * s;
    return pts.map(([x, y, q]) => q ? [hx + x * cs - y * sn, hy + x * sn + y * cs, 1] : [hx + x * cs - y * sn, hy + x * sn + y * cs]);
  }
  /** Olho amendoado com pálpebra grossa e brilho. iris: cor; slit: pupila em fenda; bar: pupila deitada. */
  function eye(c, x, y, r, o = {}) {
    const p = new Path2D(); p.moveTo(x - r * 1.35, y + r * 0.2); p.quadraticCurveTo(x - r * 0.1, y - r * 1.45, x + r * 1.4, y - r * 0.15); p.quadraticCurveTo(x + r * 0.25, y + r * 1.1, x - r * 1.35, y + r * 0.2); p.closePath();
    c.fillStyle = o.white || '#f4ece0'; c.fill(p); c.save(); c.clip(p);
    c.fillStyle = o.iris || '#4a2410'; c.beginPath(); c.arc(x + r * 0.2, y, r * 0.92, 0, TAU); c.fill();
    c.fillStyle = '#140b06';
    if (o.slit) { c.beginPath(); c.ellipse(x + r * 0.3, y, r * 0.22, r * 0.8, 0, 0, TAU); c.fill(); }
    else if (o.bar) c.fillRect(x - r * 0.5, y - r * 0.22, r * 1.5, r * 0.44);
    else { c.beginPath(); c.arc(x + r * 0.32, y, r * 0.52, 0, TAU); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.05, y - r * 0.34, r * 0.26, 0, TAU); c.fill(); c.restore();
    c.lineWidth = 1.1; c.strokeStyle = INK; c.stroke(p);
    line(c, [[x - r * 1.6, y + r * 0.35], [x - r * 0.1, y - r * 1.55], [x + r * 1.65, y - r * 0.1]], 2.3);
  }
  /** Orelha em folha (ou redonda, da pantera), de pé e um pouco curva. */
  function ear(c, x, y, a, len, w, col, inner, round) {
    c.save(); c.translate(x, y); c.rotate(a);
    const p = new Path2D(); p.moveTo(-w, 1);
    if (round) { p.bezierCurveTo(-w * 1.25, -len * 0.9, -w * 0.4, -len * 1.05, w * 0.15, -len); p.bezierCurveTo(w * 1.1, -len * 0.92, w * 1.25, -len * 0.4, w, 1); }
    else { p.bezierCurveTo(-w * 1.2, -len * 0.45, -w * 0.45, -len * 0.8, w * 0.35, -len); p.bezierCurveTo(w * 0.7, -len * 0.7, w * 1.3, -len * 0.35, w, 1); }
    p.closePath(); c.strokeStyle = INK; c.lineWidth = 4.6; c.stroke(p); c.fillStyle = col; c.fill(p);
    if (inner) { c.fillStyle = inner; c.beginPath(); c.moveTo(-w * 0.35, -len * 0.08); c.quadraticCurveTo(-w * 0.5, -len * 0.55, w * 0.22, -len * 0.82); c.quadraticCurveTo(w * 0.75, -len * 0.4, w * 0.45, -len * 0.08); c.closePath(); c.fill(); }
    c.restore();
  }
  function nostril(c, x, y, a, rx, ry) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); }

  /** O pescoço entre o corpo e a nuca: crista para fora, garganta para dentro. N = { a (cernelha), b (peito), ia, ib (pontos
   *  escondidos no corpo), crest, throat (curvas), poll, latch (no espaço da cabeça) }. */
  function neckPts(N, hx, hy, ha, hs) {
    const [poll, latch] = place([N.poll, N.latch], hx, hy, ha, hs);
    const mid = (a, b, k) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [(a[0] + b[0]) / 2 + dy / l * k, (a[1] + b[1]) / 2 - dx / l * k]; };
    return { pts: [N.ia, N.a, mid(N.a, poll, N.crest), poll, [hx + 3, hy], latch, mid(latch, N.b, N.throat), N.b, N.ib], a: N.a, poll, latch, crest: mid(N.a, poll, N.crest * 1.9) };
  }

  // ---------- o esqueleto de cada um ----------
  const BEASTS = {
    cavalo: {
      body: [[28, -99], [6, -91], [-18, -91], [-40, -97], [-58, -90], [-66, -77], [-63, -63], [-50, -55], [-34, -61], [-8, -52], [22, -52], [46, -57], [61, -68], [66, -84], [57, -97], [42, -101]],
      neck: { a: [28, -99], b: [65, -82], ia: [18, -90], ib: [42, -72], crest: 9, throat: -3, poll: [-6, -8], latch: [2, 16] },
      head: { up: [78, -136], dn: [98, -66], a: 0.68, da: 0.55, s: 1.14,
        pts: [[-9, -6], [2, -13], [15, -11], [27, -6], [37, 0], [45, 8], [45.5, 15], [41, 20.5], [34, 21.5], [27, 18], [18, 18.5], [6, 20], [-5, 14], [-11, 3]] },
      fore: [[44, -80, 13, 14], [38, -56, 9.5, 11, 8.4, 7.4], [42, -30, 5.8, 4.6, 3.9, 3.5], [41, -13, 4.7, 5.4], [45, -6.5, 4.2, 4.4]],
      hind: [[-44, -80, 16, 19], [-34, -60, 10, 17, 8.4, 11], [-56, -33, 5, 8.6, 4, 3.9], [-52, -13, 4.7, 5.6], [-48, -6.5, 4.2, 4.4]],
    },
    cervo: {
      body: [[20, -91], [0, -85], [-20, -86], [-36, -91], [-51, -86], [-57, -74], [-52, -63], [-40, -58], [-28, -63], [-6, -55], [18, -52], [38, -56], [50, -67], [52, -82], [42, -91], [32, -92]],
      neck: { a: [22, -90], b: [52, -80], ia: [12, -82], ib: [32, -70], crest: 3, throat: -5, poll: [-4, -7], latch: [2, 10] },
      head: { up: [60, -134], dn: [86, -52], a: 0.42, da: 0.9, s: 1.08,
        pts: [[-8, -6], [2, -11], [13, -8], [23, -3], [31, 1], [34, 6], [32, 10.5], [26, 12], [17, 10.5], [6, 12], [-4, 9], [-10, 1]] },
      fore: [[36, -74, 9, 10], [31, -55, 6, 7.6, 5.4, 4.8], [35, -30, 3.9, 3.2, 2.8, 2.5], [34, -13, 3.4, 3.8], [37, -5.5, 2.9, 3]],
      hind: [[-36, -74, 11, 14], [-27, -57, 6.5, 11.5, 5.6, 7.4], [-47, -33, 3.6, 6.2, 2.9, 2.8], [-43, -13, 3.4, 4], [-40, -5.5, 2.9, 3]],
      far: [-9, 10],
    },
    lobo: {
      paw: true,
      body: [[18, -86], [0, -76], [-22, -73], [-40, -78], [-54, -72], [-59, -59], [-50, -49], [-36, -48], [-24, -55], [-4, -47], [18, -39], [38, -43], [51, -55], [55, -70], [44, -82], [30, -87]],
      neck: { a: [20, -85], b: [54, -62], ia: [10, -74], ib: [34, -52], crest: 8, throat: 4, poll: [-6, -9], latch: [0, 13] },
      head: { up: [66, -82], dn: [80, -46], a: 0.2, da: 0.5, s: 1.06,
        pts: [[-10, -10], [0, -15], [11, -13], [19, -7], [31, -4.5], [41, -2], [44.5, 2], [42, 6], [33, 7.5], [22, 8], [12, 13], [0, 14], [-10, 8], [-13, -1]] },
      fore: [[36, -66, 12.5, 12], [30, -45, 8, 9, 7.6, 6.6], [35, -20, 5, 4.6, 4.4, 4.2], [37, -11, 4.6, 4.8], [39, -6, 4.6, 4.6]],
      hind: [[-40, -66, 14, 16], [-28, -48, 8.5, 13, 7, 8.4], [-52, -27, 4.6, 7, 3.9, 3.9], [-47, -11, 4.2, 4.8], [-45, -6, 4.4, 4.4]],
    },
    pantera: {
      paw: true,
      body: [[24, -73], [6, -63], [-18, -65], [-40, -73], [-55, -68], [-60, -55], [-52, -45], [-38, -43], [-24, -48], [-2, -39], [20, -35], [40, -39], [53, -50], [56, -64], [46, -74], [34, -77]],
      neck: { a: [30, -74], b: [55, -56], ia: [18, -66], ib: [36, -46], crest: 6, throat: 3, poll: [-6, -11], latch: [0, 12] },
      head: { up: [62, -79], dn: [76, -52], a: 0.12, da: 0.4, s: 1.12,
        pts: [[-11, -9], [-3, -16], [9, -16], [18, -10], [26, -7], [31, -2], [31, 5], [25, 9], [18, 10], [12, 15], [0, 15], [-9, 10], [-14, 0]] },
      fore: [[36, -58, 13, 13], [29, -39, 9, 10, 9.4, 8], [36, -18, 6.2, 5.8, 5.6, 5.4], [38, -11, 5.8, 6], [41, -7, 6, 6]],
      hind: [[-40, -58, 15, 17], [-27, -41, 9.5, 13, 8.4, 9.4], [-52, -22, 5.6, 8, 4.8, 4.8], [-46, -11, 5.2, 5.8], [-44, -7, 5.6, 5.6]],
    },
    carneiro: {
      body: [[20, -76], [-10, -76], [-40, -76], [-52, -62], [-48, -44], [-20, -38], [14, -38], [40, -44], [50, -60], [40, -74]],
      neck: { a: [30, -74], b: [50, -56], ia: [20, -66], ib: [34, -48], crest: 8, throat: 2, poll: [-4, -9], latch: [0, 13] },
      head: { up: [68, -76], dn: [78, -40], a: 0.4, da: 0.6, s: 1.2,
        pts: [[-8, -9], [3, -13], [14, -9], [23, -2], [28, 7], [26, 14], [20, 18], [12, 17], [3, 15], [-6, 9], [-10, -1]] },
      fore: [[30, -52, 9, 10], [26, -38, 7, 8, 6.8, 6], [30, -21, 5, 4.4, 4, 3.8], [29, -11, 4.6, 5], [31, -6, 4.4, 4.6]],
      hind: [[-32, -52, 11, 12], [-25, -40, 7.5, 9.5, 6.6, 7.4], [-42, -24, 4.6, 6.6, 4, 4], [-39, -11, 4.6, 5], [-37, -6, 4.4, 4.6]],
    },
    cabra: {
      body: [[20, -73], [0, -68], [-20, -69], [-36, -74], [-47, -68], [-51, -56], [-46, -46], [-34, -43], [-22, -48], [-2, -37], [18, -38], [34, -43], [44, -54], [44, -67], [34, -74]],
      neck: { a: [22, -72], b: [45, -60], ia: [12, -64], ib: [28, -48], crest: 3, throat: -2, poll: [-4, -8], latch: [1, 11] },
      head: { up: [50, -94], dn: [68, -34], a: 0.45, da: 0.7, s: 1.12,
        pts: [[-8, -7], [1, -12], [12, -9], [21, -3], [28, 3], [29, 9], [24, 12.5], [16, 11.5], [6, 12], [-3, 10], [-9, 1]] },
      fore: [[30, -54, 8.5, 9], [26, -39, 6, 7.2, 5.6, 5], [29, -21, 4.2, 3.6, 3, 2.8], [28, -11, 3.6, 4.2], [31, -5.5, 3.2, 3.4]],
      hind: [[-32, -55, 10, 12], [-23, -42, 6.6, 9.6, 5.6, 6.8], [-40, -24, 4, 6, 3.2, 3.2], [-37, -11, 3.6, 4.2], [-34, -5.5, 3.2, 3.4]],
      far: [-8, 9],
    },
    boi: {
      body: [[20, -84], [-4, -76], [-30, -77], [-50, -74], [-60, -62], [-58, -46], [-46, -36], [-28, -34], [-4, -28], [22, -29], [44, -34], [58, -48], [60, -68], [50, -88], [36, -94]],
      neck: { a: [40, -92], b: [58, -44], ia: [24, -80], ib: [40, -36], crest: 5, throat: 9, poll: [-6, -9], latch: [0, 16] },
      head: { up: [70, -66], dn: [76, -40], a: 0.5, da: 0.3, s: 1.2,
        pts: [[-10, -10], [2, -14], [14, -10], [23, -3], [30, 5], [31, 13], [26, 18], [16, 18], [5, 17], [-6, 12], [-12, 0]] },
      fore: [[34, -50, 14, 14], [31, -34, 10, 11, 9.4, 8.6], [34, -19, 7, 6.6, 5.8, 5.6], [33, -11, 6.2, 6.8], [35, -7, 5.8, 6]],
      hind: [[-40, -52, 16, 18], [-32, -37, 11, 14, 9.4, 10], [-50, -23, 6.6, 9, 5.6, 5.6], [-47, -11, 6, 6.8], [-45, -7, 5.8, 6]],
      far: [-11, 12],
    },
  };

  BEASTS.pegaso = BEASTS.cavalo;

  /** Onde a cabeça está neste instante: low 0 = erguida, 1 = pastando (ou farejando); lift = o balanço do galope. */
  function headAt(S, low, lift) { const H = S.head; return { x: lerp(H.up[0], H.dn[0], low), y: lerp(H.up[1], H.dn[1], low) + lift, a: H.a + H.da * low, s: H.s }; }
  /** A silhueta: corpo, pescoço, cabeça e as duas pernas de cá. Devolve também as medidas (crina, freio, chifre). */
  function silhouette(S, L, low, lift) {
    const H = headAt(S, low, lift), N = neckPts(S.neck, H.x, H.y, H.a, H.s);
    return { H, N, shapes: [smooth(S.body), smooth(N.pts), smooth(place(S.head.pts, H.x, H.y, H.a, H.s)), smooth(limb(L.nf)), smooth(limb(L.nh))] };
  }
  /** Ponto do espaço da cabeça no espaço do bicho. */
  const headPt = (H, x, y) => place([[x, y]], H.x, H.y, H.a, H.s)[0];
  const inHead = (c, H, f) => { c.save(); c.translate(H.x, H.y); c.rotate(H.a); c.scale(H.s, H.s); f(c); c.restore(); };


  // ---------- cores ----------
  const PAL = {
    cavalo: { ribbon: '#4a93dd', col: '#a85c2e', shade: '#76391b', light: '#d08f54', dark: '#3b2316', muzzle: '#4d2e20', hair: '#2f1c12', hairHi: '#7a4c2a', hoof: '#2a1f18', rein: '#3a2212', trim: '#e9c25a' },
    pegaso: { col: '#f8f4ec', shade: '#cbc3e2', light: '#ffffff', dark: '#d8cdda', muzzle: '#bba6b8', hair: '#f2bd45', hairHi: '#ffe9a0', hoof: '#d9a83c', rein: '#8a6a2a', trim: '#f6cd58' },
    cervo: { col: '#f3eee3', shade: '#c5c0d2', light: '#ffffff', dark: '#ded7c8', muzzle: '#8b8fa0', hoof: '#4a4038', horn: '#e6d3a6', leaf: '#77bf66', belly: '#ffffff', rein: '#557a34', trim: '#e6d6ae' },
    lobo: { col: '#88817a', shade: '#57514b', light: '#b9b0a3', dark: '#47413b', belly: '#e0d8c8', rein: '#a8322c', trim: '#ece2c8' },
    pantera: { col: '#3a2660', shade: '#221440', light: '#7454b4', dark: '#160d28', belly: '#573a82', glow: '#c595ff', rein: '#c83a8a', trim: '#f09ad0' },
    carneiro: { col: '#efe6d1', shade: '#c4b28e', light: '#fffaef', skin: '#54402f', skinShade: '#372a20', skinLight: '#75604a', horn: '#d4b67c', hornShade: '#9c7f4c', hoof: '#2a1f18', rein: '#c47a2a', trim: '#8fd3ff' },
    cabra: { col: '#a58e70', shade: '#736047', light: '#c9b597', dark: '#4a3d30', belly: '#e2d4b6', horn: '#7a6752', hoof: '#2a1f18' },
    boi: { col: '#966f4d', shade: '#64472f', light: '#bd9873', dark: '#48301f', belly: '#dcc4a2', horn: '#eedfb8', hoof: '#2a1f18', muzzle: '#d0a590' },
  };

  // ---------- rabos (atrás do corpo) ----------
  function flowTail(c, P, o, x, y, k = 1) {      // o rabo de crina: três mechas que caem em curva e voam no galope
    const fly = o.gait >= 2 ? 1 : o.gait >= 1 ? 0.42 : 0, t = o.t, parts = [];
    for (const s of [1, -1, 0]) {
      const w = Math.sin(t * (fly ? 7 : 2) + s * 1.7) * (fly ? 4 : 2.2);
      const p0 = [x, y], p1 = [x - (18 + fly * 14) * k, y + (-3 - fly * 4 + s * 3) * k], p2 = [x - (20 + fly * 34 - s * 5) * k + w, y + (24 - fly * 18 + s * 4) * k],
        p3 = [x - (13 + fly * 50 - s * 11) * k + w * 1.6, y + (62 - fly * 46 + s * 6) * k - (s === 0 ? -6 : 0)];
      const pts = [0, 0.2, 0.45, 0.72, 1].map(u => bez(p0, p1, p2, p3, u));
      parts.push(tube(pts, [4.5, 8.5, 9, 6, 0.6].map(v => v * k)));
    }
    mass(c, parts, { col: P.hair, shade: sh(P.hair, -0.3), light: P.hairHi, dx: 5, dy: 3 });
    const w = Math.sin(t * (o.gait ? 7 : 2)) * 2;
    line(c, [[x - 6, y + 1], [x - 17 - fly * 16, y + 8 - fly * 6], [x - 18 - fly * 36 + w, y + 40 - fly * 30]], 1.6, 0.8, P.hairHi);
  }
  function brushTail(c, P, o, x, y) {           // o rabo cheio do lobo, com a ponta escura
    const t = o.t, fly = o.gait >= 2 ? 1 : o.gait >= 1 ? 0.45 : 0, w = Math.sin(t * (fly ? 7 : 2)) * 4 + (o.swish || 0) * 3;
    const p0 = [x, y], p1 = [x - 20 - fly * 8, y - 2 - fly * 4], p2 = [x - 27 - fly * 22 + w, y + 16 - fly * 16], p3 = [x - 20 - fly * 40 + w * 1.4, y + 40 - fly * 34];
    const at = u => bez(p0, p1, p2, p3, u), shapes = [tube([0, 0.25, 0.55, 0.8, 1].map(at), [6, 10.5, 11.5, 7.5, 0.6])];
    for (const [u, s] of [[0.34, 1], [0.52, -1], [0.66, 1]]) { const a = at(u); shapes.push(lock([a[0] + 3, a[1] - 3], [a[0] - 2, a[1] + 6], [a[0] - 6 - fly * 10, a[1] + 15 - fly * 8 + s * 2], 3)); }
    mass(c, shapes, { col: P.col, shade: P.shade, light: P.light, dx: 4, dy: 4, paint: () => { const e = at(0.9); glow(c, e[0], e[1], 12, 14, 0, P.dark, 0.95); } });
  }
  function catTails(c, P, o, x, y) {            // duas caudas longas de felino, com a ponta acesa que se desfaz
    const t = o.t, fly = o.gait >= 2 ? 1 : o.gait >= 1 ? 0.45 : 0;
    for (const [i, lift] of [[1, 0.62], [0, 1]]) {
      const w1 = Math.sin(t * (fly ? 7 : 2) + i * 2.4) * 7, w2 = Math.sin(t * (fly ? 7 : 3) + i * 1.3) * 10;
      const p0 = [x, y], p1 = [x - 36 - i * 6, y + 14 - fly * 16], p2 = [x - 46 - fly * 14 + w1, y - 26 * lift], p3 = [x - 22 - fly * 34 + w2, y - 50 * lift - 2];
      const pts = [0, 0.22, 0.48, 0.74, 0.9, 1].map(u => bez(p0, p1, p2, p3, u));
      mass(c, [tube(pts, [6.5, 5.6, 4.8, 4.6, 4.2, 0.8])], { col: i ? P.shade : P.col, shade: i ? P.dark : P.shade, light: P.light, dx: 3, dy: 3,
        paint: () => glow(c, p3[0], p3[1], 13, 13, 0, P.glow, 0.95) });
      for (let j = 0; j < 3; j++) { const a = (t * (fly ? 7 : 1) / TAU + j / 3 + i * 0.5) % 1; glow(c, p3[0] - a * 12 + Math.sin(t * (fly ? 7 : 3) + j) * 4, p3[1] - a * 22, 3.6 * (1 - a) + 1, 3.6 * (1 - a) + 1, 0, P.glow, (1 - a) * 0.6); }
    }
  }
  function flagTail(c, P, o, x, y, col) {       // a bandeirinha do cervo, que levanta quando corre
    const up = o.gait >= 2 ? 1 : 0, f = (o.flick || 0) * 0.4;
    mass(c, [tube([[x + 4, y + 2], [x - 4, y - 1 - up * 7 - f], [x - 9 + up * 2, y + 6 - up * 24 - f]], [5.5, 4.6, 0.6])], { col: col || P.col, shade: P.shade, light: P.light, dx: 2, dy: 2 });
  }

  // ---------- crinas ----------
  /** Mechas ao longo da crista, da cernelha à nuca, caindo para trás (no galope, voam). */
  function flowMane(c, N, P, o, k = 1) {
    const fl = o.gait >= 2 ? 13 : o.gait >= 1 ? 6 : 0, t = o.t;
    const at = u => { const v = 1 - u; return [v * v * N.a[0] + 2 * u * v * N.crest[0] + u * u * N.poll[0], v * v * N.a[1] + 2 * u * v * N.crest[1] + u * u * N.poll[1]]; };
    const shapes = [tube([0.02, 0.3, 0.6, 0.85, 1].map(u => { const p = at(u); return [p[0] - 1, p[1] + 3]; }), [2, 5.5, 6, 5.5, 4])];
    for (let i = 0; i < 6; i++) {
      const u = 0.06 + i * 0.17, a = at(Math.min(1, u + 0.16)), b = at(Math.max(0, u - 0.04)), m = at(u), wv = Math.sin(t * (fl ? 7 : 2) + i * 1.3) * (fl ? 3.4 : 1.2);
      shapes.push(lock([a[0] + 1, a[1] - 2], [b[0] + 2, b[1] + 5], [m[0] - (13 + (i % 2) * 5 + fl * 1.3) * k, m[1] + (19 - (i % 3) * 3 - fl * 0.9) * k + wv], 6 * k));
    }
    mass(c, shapes, { col: P.hair, shade: sh(P.hair, -0.28), light: P.hairHi, dx: 3, dy: 3 });
    for (const u of [0.3, 0.62]) { const a = at(u), b = at(u - 0.12); line(c, [[a[0], a[1] + 1], [a[0] - 6 - fl * 0.5, a[1] + 8], [b[0] - 9 - fl, b[1] + 14 - fl * 0.8]], 1.5, 0.75, P.hairHi); }
    // a fita azul do porto trançada na crina (o que o estábulo descreve)
    if (P.ribbon) for (const u of [0.24, 0.5, 0.76]) { const a = at(u), x = a[0] - 2.5, y = a[1] + 3.5; one(c, smooth([[x - 4.6, y - 0.6], [x - 0.6, y - 3.6], [x + 3.8, y - 1], [x + 0.6, y + 3]]), P.ribbon, 1.5); line(c, [[x - 1, y + 2], [x - 4 - fl * 0.3, y + 7 - fl * 0.2]], 3.2); line(c, [[x - 1, y + 2], [x - 4 - fl * 0.3, y + 7 - fl * 0.2]], 1.4, 1, P.ribbon); }
  }

  // ---------- asa de penas (o pégaso) ----------
  function feather(bx, by, dx, dy, len, w) {
    const nx = -dy, ny = dx, mx = bx + dx * len * 0.55, my = by + dy * len * 0.55;
    return smooth([[bx + nx * w * 0.6, by + ny * w * 0.6], [mx + nx * w, my + ny * w], [bx + dx * len, by + dy * len, 1], [mx - nx * w * 0.9, my - ny * w * 0.9], [bx - nx * w * 0.6, by - ny * w * 0.6]]);
  }
  /** open 0 = dobrada sobre o flanco; 1 = aberta, batendo (phase). far = a do lado de lá. */
  function wing(c, x, y, open, phase, far) {
    const mixp = (a, b) => [lerp(a[0], b[0], open), lerp(a[1], b[1], open)];
    const E = [mixp([6, -4], [8, 0]), mixp([-8, -32], [-6, -42]), mixp([-32, -40], [-34, -72]), mixp([-56, -24], [-78, -80])];
    c.save(); c.translate(x - (far ? 8 : 0), y - (far ? 7 : 0)); c.rotate(open * Math.sin(phase) * 0.42);
    const white = far ? '#d9d3ee' : '#ffffff', gold = far ? '#c99a34' : '#f2bd45', cover = far ? '#cbc5e6' : '#e9ecff';
    const row = (n, u0, u1, lenA, lenB, w, col, tips) => {
      for (let i = n - 1; i >= 0; i--) {
        const u = lerp(u0, u1, i / (n - 1)), b = bez(E[0], E[1], E[2], E[3], u), ang = lerp(lerp(2.35, 2.75, u), lerp(1.9, 2.75, u), open) - (i % 2) * 0.03;
        const len = lerp(lerp(lenA * 0.6, lenB * 0.66, u), lerp(lenA, lenB, u), open), dx = Math.cos(ang), dy = Math.sin(ang), f = feather(b[0], b[1], dx, dy, len, w);
        one(c, f, col, 1.7);
        if (tips) { c.save(); c.clip(f); glow(c, b[0] + dx * len, b[1] + dy * len, len * 0.34, w * 1.6, ang, gold, 1); c.restore(); }
        line(c, [[b[0] + dx * len * 0.12, b[1] + dy * len * 0.12], [b[0] + dx * len * 0.72, b[1] + dy * len * 0.72]], 1, 0.28);
      }
    };
    row(8, 0.22, 1, 46, 62, 7, white, true);
    row(6, 0.1, 0.82, 28, 36, 6.4, cover, false);
    mass(c, [tube([0, 0.3, 0.62, 1].map(u => bez(E[0], E[1], E[2], E[3], u)), [9, 8, 6, 1.6])], { col: white, shade: far ? '#b3acd2' : '#cbc3e2', light: '#ffffff', dx: 2, dy: 4, lw: 2 });
    line(c, [0.04, 0.32, 0.64, 0.92].map(u => { const p = bez(E[0], E[1], E[2], E[3], u); return [p[0] + 1, p[1] - 3]; }), 2.2, 1, gold);
    c.restore();
  }

  // ---------- a cabeça de cada um (no espaço da cabeça; devolve o ponto do freio) ----------
  function bridle(c, P, strapA, strapB, ring) {
    for (const s of [strapA, strapB]) { line(c, s, 4.6); line(c, s, 2.2, 1, P.rein); }
    c.beginPath(); c.arc(ring[0], ring[1], 3.2, 0, TAU); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke(); c.strokeStyle = P.trim; c.lineWidth = 1.4; c.stroke();
    return ring;
  }
  const FACE = {
    cavalo(c, P, o) {
      line(c, [[1, 1], [14, 2], [20, 11], [13, 19]], 2, 0.55);                                   // a ganacha redonda
      line(c, [[45, 16.5], [39, 18.6], [33, 17.6]], 1.8);
      nostril(c, 40.5, 10.5, 0.55, 1.9, 3.1); line(c, [[37, 9.5], [39.5, 6.4], [43.5, 8]], 1.6, 0.8);
      eye(c, 13, -2.5, 3.5, { white: '#f3e9da', iris: '#3a1c0c' });
      line(c, [[7, -8], [13, -10], [19, -7]], 1.6, 0.6);
      for (const [a, b, t] of [[[-6, -10], [3, -12], [9, -7]], [[-1, -13], [8, -12], [17, -10]]]) one(c, lock(a, b, t, 2), P.hair, 1.8);
      ear(c, -1, -9, -0.12 - o.flick * 0.18, 18, 5, P.col, sh(P.col, -0.38));
      return bridle(c, P, [[-3, -8], [12, 4], [27, 15]], [[29, -4], [26, 8], [30, 20]], [30, 16]);
    },
    cervo(c, P, o) {
      line(c, [[1, 2], [9, 5], [13, 11]], 1.6, 0.45);
      line(c, [[33, 8.5], [28, 10], [23, 9]], 1.6);
      c.fillStyle = INK; c.beginPath(); c.ellipse(32.4, 3.4, 2.6, 2.2, 0.4, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(31.8, 2.6, 0.8, 0, TAU); c.fill();
      eye(c, 10, -2, 3.5, { white: o.wild ? '#efe2cc' : '#f6f0ff', iris: o.wild ? '#3a1c0c' : '#3c5a8a' });
      ear(c, -6, -4, -1.12 - o.flick * 0.14, 20, 6, P.col, '#e9b3a6');
      return o.wild ? [22, 10] : bridle(c, P, [[-3, -5], [9, 4], [19, 11]], [[21, -3], [19, 4], [21, 11]], [20, 9]);
    },
    lobo(c, P, o) {
      line(c, [[42, 6], [32, 7], [22, 5], [14, 8]], 1.8);
      c.fillStyle = '#fbf6ec'; for (const [x, l] of [[33, 6], [25, 3.6]]) { c.beginPath(); c.moveTo(x, 6.4); c.lineTo(x + 3.6, 6.2); c.lineTo(x + 1.4, 6.4 + l + o.growl * 4); c.closePath(); c.fill(); c.lineWidth = 0.9; c.strokeStyle = INK; c.stroke(); }
      const nose = smooth([[39.5, -3.5], [45.5, -1.5], [45, 2.8], [41, 3.4], [38.5, 0]]); c.fillStyle = INK; c.fill(nose); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(42.4, -1.6, 1, 0, TAU); c.fill();
      eye(c, 13, -4, 3.7, { white: '#f3c646', iris: '#e39a1e', slit: true });
      line(c, [[6, -9.5], [13, -9], [20, -5]], 2.8);
      ear(c, -2, -12, -0.1 - o.flick * 0.2, 20, 7, P.col, '#b88472');
      line(c, [[-11, 4], [-4, 12], [7, 14.5]], 5); line(c, [[-11, 4], [-4, 12], [7, 14.5]], 2.6, 1, P.rein);
      return [-5, 11];
    },
    pantera(c, P, o) {
      glow(c, 12, -3.5, 8.5, 7, 0, P.glow, 0.42);
      line(c, [[30, 6], [25, 9.4], [18, 8.6]], 1.8);
      c.fillStyle = '#fff'; for (const x of [19, 26]) { c.beginPath(); c.moveTo(x, 8.8); c.lineTo(x + 3.4, 8.6); c.lineTo(x + 1.7, 13 + o.growl * 4); c.closePath(); c.fill(); c.lineWidth = 0.9; c.strokeStyle = INK; c.stroke(); }
      const nose = smooth([[26.5, -4], [32.5, -2.5], [30.5, 1.6], [28, 1]]); c.fillStyle = '#d96fae'; c.fill(nose); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke(nose);
      line(c, [[30.5, 1.6], [30, 5], [25, 6.5]], 1.4);
      eye(c, 12, -3.5, 3.7, { white: '#f7d2ff', iris: '#d052e0', slit: true });
      line(c, [[4, -9], [11, -10], [19, -6]], 2.4);
      ear(c, -1, -12, 0.02 - o.flick * 0.18, 13, 7.5, P.col, '#8d4f9e', true);
      line(c, [[24, 4], [33, 2], [43, 5]], 0.9, 0.85, '#efe4ff'); line(c, [[23, 6], [32, 7.5], [40, 12]], 0.9, 0.85, '#efe4ff');
      line(c, [[-12, 3], [-5, 11], [6, 14]], 5.4); line(c, [[-12, 3], [-5, 11], [6, 14]], 2.8, 1, P.rein);
      return [-6, 10];
    },
    carneiro(c, P, o) {
      line(c, [[27, 13], [21, 15.5], [15, 14]], 1.8);
      nostril(c, 24.5, 7.5, 0.5, 1.6, 2.6);
      eye(c, 10, 0, 3.6, { white: '#f3d473', iris: '#d9a62e', bar: true });
      line(c, [[5, -5], [11, -6.4], [17, -3]], 2, 0.7);
      return [15, 14];
    },
    cabra(c, P, o) {
      line(c, [[28, 8], [22, 9.5], [16, 8.5]], 1.7);
      nostril(c, 25.5, 2.6, 0.55, 1.4, 2.3);
      eye(c, 8, -1.5, 3.2, { white: '#ebc552', iris: '#d9a62e', bar: true });
      return [20, 8];
    },
    boi(c, P, o) {
      const m = smooth([[19, 1], [28, 3], [32, 11], [27, 18], [18, 17], [16, 8]]); c.fillStyle = P.muzzle; c.fill(m); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(m);
      nostril(c, 26.5, 7, 0.5, 2.2, 3); line(c, [[31, 13.5], [24, 14.5], [19, 12.5]], 1.7);
      eye(c, 10, -3, 3, { white: '#efe2cc', iris: '#2a140a' });
      line(c, [[4, -8], [10, -9], [17, -6]], 2.6);
      return [20, 14];
    },
  };

  /** Galhada: a haste e as pontas, todas afinando. (x, y) = onde nasce. */
  function antler(c, P, x, y, k, far) {
    const at = (a, b) => [x + a * k, y + b * k], shapes = [tube([at(1, 3), at(-10, -11), at(-24, -20), at(-31, -37), at(-25, -57)], [4.6, 3.6, 3, 2.2, 0.6].map(v => v * k))];
    for (const [a, m, b] of [[[-5, -7], [8, -13], [13, -28]], [[-18, -17], [-13, -35], [-4, -47]], [[-29, -31], [-41, -40], [-47, -55]]])
      shapes.push(tube([at(a[0], a[1]), at(m[0], m[1]), at(b[0], b[1])], [2.9, 2, 0.5].map(v => v * k)));
    mass(c, shapes, { col: far ? sh(P.horn, -0.24) : P.horn, shade: sh(P.horn, far ? -0.42 : -0.24), light: far ? sh(P.horn, -0.12) : '#fff4d6', dx: 1.5, dy: 1.5, lw: 1.9 });
  }
  /** Chifre em curva (cabra, boi): pontos no espaço do bicho, com anéis. */
  function horn(c, pts, w, col, rings) {
    const s = tube(pts, w); mass(c, [s], { col, shade: sh(col, -0.3), light: sh(col, 0.3), dx: 2, dy: 3, lw: 2.2 });
    if (!rings) return;
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = w[i] * 0.85; line(c, [[pts[i][0] - dy / l * r, pts[i][1] + dx / l * r], [pts[i][0] + dy / l * r, pts[i][1] - dx / l * r]], 1.4, 0.55); }
  }
  /** O chifre enrolado do carneiro (no espaço da cabeça). */
  function curl(c, P, x, y, far) {
    const pts = [], w = [], n = 14;
    for (let i = 0; i <= n; i++) { const u = i / n, a = -1.75 - u * 7.2, r = 15 - u * 10.4; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.96]); w.push(6.2 - u * 5.5); }
    horn(c, pts, w, far ? sh(P.horn, -0.3) : P.horn, true);
  }
  /** A lã: tufos redondos de tamanhos diferentes em volta do miolo (a borda fofa). */
  function woolShapes(S, dy) {
    const shapes = [smooth(S.body.map(p => [p[0], p[1] + dy]))];
    for (const [x, y, r] of [[18, -73, 12], [1, -77, 13.5], [-18, -76, 12], [-36, -73, 13], [-48, -62, 11.5], [-48, -50, 10], [-34, -42, 10.5], [-17, -39, 11], [2, -39, 10], [19, -40, 11], [35, -45, 11], [47, -55, 12], [45, -68, 12.5], [32, -74, 12]]) { const p = new Path2D(); p.arc(x, y + dy, r, 0, TAU); shapes.push(p); }
    return shapes;
  }

  /**
   * Um quadrúpede inteiro. o = { t, gait, p, air, low (0 cabeça erguida .. 1 no chão), growl, flick, swish, layer ('back' =
   * o que fica atrás do cavaleiro, 'front', 'all'), between(c) (sela, asa de cá), wild (sem arreio), pal, walk, wings (0..1) }.
   * Devolve { bit } (o freio, no espaço do bicho) quando desenha a frente.
   */
  function beast(c, kind, o = {}) {
    const S = BEASTS[kind], P = o.pal || PAL[kind], layer = o.layer || 'all', t = o.t || 0, gait = o.gait || 0;
    const q = { t, gait, p: o.p || 0, air: !!o.air, growl: o.growl || 0, flick: o.flick || 0, swish: o.swish || 0, wild: !!o.wild, low: o.low || 0 };
    const L = legs(S, gait, q.p, t, q.air, o.walk);
    const wool = kind === 'carneiro', skin = wool ? { col: P.skin, shade: P.skinShade, light: P.skinLight } : P;
    const darkLegs = (kind === 'cavalo' || kind === 'cabra' || kind === 'boi') ? P.dark : kind === 'cervo' ? P.dark : null;
    if (layer !== 'front') {
      if (o.wings !== undefined) wing(c, 30, -80, o.wings, (o.flap === undefined ? t * 11 : o.flap) - 0.5, true);
      farLegs(c, S, L, skin.col, { foot: S.paw ? sh(skin.col, -0.3) : P.hoof, paint: darkLegs ? (cc, Js) => { for (const J of Js) sock(cc, J, sh(darkLegs, -0.34)); } : null });
      if (kind === 'cervo') antlerFar(c, S, q, P);
      if (kind === 'cabra') { const H = headAt(S, q.low, 0), h = (x, y) => headPt(H, x, y); horn(c, [h(6, -8), h(1, -22), h(-10, -26), h(-18, -18)], [4.2, 3.4, 2.4, 0.6], sh(P.horn, -0.28), false); }
      if (kind === 'boi') { const H = headAt(S, q.low, 0), h = (x, y) => headPt(H, x, y); horn(c, [h(6, -10), h(8, -21), h(18, -25)], [4.6, 3.4, 0.6], sh(P.horn, -0.28), false); }
    }
    if (layer === 'back') return null;
    // rabo atrás do corpo
    if (kind === 'cavalo' || kind === 'pegaso') flowTail(c, P, q, -60, -90);
    else if (kind === 'lobo') brushTail(c, P, q, -54, -70);
    else if (kind === 'pantera') catTails(c, P, q, -52, -64);
    else if (kind === 'cervo') flagTail(c, P, q, -54, -86, o.wild && gait >= 2 ? '#ffffff' : P.col);
    else if (kind === 'cabra') mass(c, [tube([[-42, -68], [-50, -76], [-51 + Math.sin(t * 7) * q.flick * 0.4, -86]], [6, 4.6, 0.8])], { col: P.col, shade: P.shade, light: P.light, dx: 2, dy: 2 });
    else if (kind === 'boi') { const sw = Math.sin(t * (gait ? 7 : 2)) * 4; mass(c, [tube([[-52, -72], [-66, -64], [-64 + sw * 0.5, -42], [-63 + sw, -24]], [4, 2.6, 2, 1.8]), lock([-65 + sw, -30], [-60 + sw, -28], [-66 + sw * 1.4, -9], 5)], { col: P.dark, shade: sh(P.dark, -0.3), light: P.col, dx: 2, dy: 2, lw: 2 }); }
    // o galope balança a cabeça
    const lift = gait >= 2 ? Math.sin(q.p + 0.6) * 3 : 0;
    const Sil = silhouette(S, L, q.low, lift), H = Sil.H, N = Sil.N;
    let shapes = Sil.shapes;
    const sm = smooth, hp = pts => sm(place(pts, H.x, H.y, H.a, H.s));
    if (kind === 'cervo') shapes.push(lock([46, -92], [56, -74], [44, -62], 3), lock([52, -100], [60, -84], [56, -68], 3));
    if (kind === 'lobo') {
      // o maxilar de baixo (abre ao rosnar) e a pelagem eriçada: entram na silhueta, o contorno só fica por fora
      const j = q.growl * 0.34, cs = Math.cos(j), sn = Math.sin(j);
      shapes.push(hp([[8, 6], [20, 7], [34, 7], [38, 9.5], [33, 12], [20, 13.5], [8, 13]].map(([x, y]) => [8 + (x - 8) * cs - (y - 6) * sn, 6 + (x - 8) * sn + (y - 6) * cs])));
      for (let i = 0; i < 5; i++) { const u = i / 5, x = lerp(N.a[0] - 6, N.poll[0] - 2, u), y = lerp(N.a[1] + 2, N.poll[1] + 3, u); shapes.push(lock([x + 9, y - 1], [x - 3, y + 6], [x - 10, y - 6 - Math.sin(t * (gait ? 7 : 3) + i) * 1.2], 2)); }
      shapes.push(lock([50, -66], [56, -54], [42, -44], 3), lock([44, -58], [52, -46], [32, -34], 3), lock([-36, -76], [-24, -73], [-46, -80], 2));
      shapes.push(hp([[-6, 2], [6, 9], [-2, 13], [-15, 20, 1], [-10, 9], [-18, 8, 1]]));      // o tufo da bochecha
    }
    if (kind === 'boi') shapes.push(sm([[50, -62], [62, -52], [66, -34], [56, -26], [44, -32], [40, -46]]));       // a barbela
    if (kind === 'cabra') shapes.push(lock(headPt(H, 14, 9), headPt(H, 22, 10), headPt(H, 13, 27), 2));           // a barbicha
    if (wool) {
      // as pernas de pele saem de baixo da lã
      mass(c, [smooth(limb(L.nf)), smooth(limb(L.nh))], { col: P.skin, shade: P.skinShade, light: P.skinLight, dx: 3, dy: 4 });
      nearFeet(c, S, L, P.hoof);
      mass(c, woolShapes(S, Math.sin(t * (gait ? 7 : 2)) * 0.5), { col: P.col, shade: P.shade, light: P.light, dx: 6, dy: 11 });
      for (const [x, y, r, a] of [[-32, -62, 8, 2.6], [-8, -68, 9, 2.9], [16, -60, 8, 2.5], [-18, -50, 7, 2.8], [34, -64, 7, 2.6]]) { c.save(); c.globalAlpha = 0.3; c.strokeStyle = INK; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a, a + 3); c.stroke(); c.restore(); }
    }
    const headPath = hp(S.head.pts);
    if (wool) mass(c, [headPath], { col: P.skin, shade: P.skinShade, light: P.skinLight, dx: 3, dy: 5 });
    else {
      mass(c, shapes, { col: P.col, shade: P.shade, light: P.light, dx: kind === 'boi' ? 5 : 3.5, dy: kind === 'boi' ? 11 : 7, paint: () => {
        const up = (f) => inHead(c, H, f);
        if (darkLegs) { sock(c, L.nf, darkLegs); sock(c, L.nh, darkLegs); }
        if (kind === 'cavalo') {
          sock(c, L.nh, '#f2e8d8', 3, 2);                                    // um pé calçado de branco
          up(() => { c.fillStyle = P.muzzle; c.fill(smooth([[34, -2], [47, 7], [46, 21], [34, 24], [30, 14]])); c.fillStyle = '#f6ecdc'; c.fill(smooth([[5, -13], [13, -11], [26, -3], [39, 7], [37, 10], [25, 2], [13, -6], [6, -8]])); });
          glow(c, -46, -84, 14, 6, -0.45, P.light, 0.45); glow(c, 49, -83, 5, 11, 0.5, P.light, 0.4); glow(c, 0, -55, 24, 4, 0.04, sh(P.col, 0.16), 0.7);
        } else if (kind === 'pegaso') {
          up(() => glow(c, 41, 13, 9, 10, 0, P.muzzle, 0.9));
          glow(c, -44, -82, 15, 8, -0.5, '#ffffff', 0.9); glow(c, 48, -82, 6, 12, 0.5, '#ffffff', 0.9);
        } else if (kind === 'cervo') {
          up(() => glow(c, 31, 4, 7, 7.5, 0, P.muzzle, 1));
          glow(c, -52, -72, 9, 15, 0.4, P.belly, o.wild ? 1 : 0.8); glow(c, 4, -53, 34, 6, 0.04, P.belly, 0.9);
          if (o.wild) { for (let i = 0; i < 11; i++) glow(c, -40 + i * 7.6 + (i % 3) * 2, -82 + (i % 2) * 8 + (i % 4), 2.4, 2, 0, P.belly, 0.95); up(() => glow(c, 9, -3, 7, 6, 0, P.belly, 0.7)); }
          else for (let i = 0; i < 7; i++) glow(c, -34 + i * 9, -80 + (i % 2) * 7, 2.6, 2.2, 0, '#d3d8ee', 0.95);
        } else if (kind === 'lobo') {
          c.fillStyle = P.dark; c.globalAlpha = 0.85; c.fill(smooth([[46, -92], [20, -92], [-8, -80], [-34, -86], [-58, -74], [-46, -66], [-26, -70], [-12, -62], [4, -72], [22, -70], [36, -82], [52, -78]])); c.globalAlpha = 1;
          c.fillStyle = P.belly; c.fill(smooth([[58, -68], [48, -52], [30, -42], [2, -40], [-20, -52], [2, -50], [26, -54], [42, -68], [54, -76]]));
          for (const J of [L.nf, L.nh]) sock(c, J, P.light, 2, 6);
          up(() => { c.fillStyle = P.belly; c.fill(smooth([[12, 2], [26, 1], [42, 3], [44, 12], [24, 18], [2, 17], [-14, 14], [-4, 6]])); c.fillStyle = P.dark; c.globalAlpha = 0.75; c.fill(smooth([[-6, -16], [12, -14], [28, -5], [42, -3], [30, -1], [14, -6], [-4, -6]])); c.globalAlpha = 1; });
        } else if (kind === 'pantera') {
          c.fillStyle = P.belly; c.fill(smooth([[56, -64], [46, -48], [24, -37], [-2, -40], [-24, -50], [4, -46], [30, -45], [46, -58]]));
          c.fillStyle = P.glow;
          for (const [x, y, l, b] of [[-44, -72, 22, 9], [-28, -68, 25, 10], [-10, -66, 22, 9], [8, -65, 20, 8], [-52, -60, 14, 7]]) c.fill(tube([[x, y - 3], [x + b * 0.8, y + l * 0.45], [x + 1, y + l]], [3.2, 2.5, 0.3]));
          for (const J of [L.nf, L.nh]) for (const k of [2, 3]) { const a = J[k]; c.fill(tube([[a[0] - a[3] - 3, a[1] - 2], [a[0], a[1] + 2], [a[0] + a[2] + 3, a[1] - 3]], [0.4, 2, 0.4])); }
          up(() => { c.fillStyle = P.belly; c.fill(smooth([[18, 2], [32, 0], [33, 12], [20, 17], [6, 15], [12, 6]])); c.fillStyle = P.glow; for (const [a, m, b] of [[[-3, -17], [2, -12], [0, -6]], [[6, -18], [10, -13], [9, -9]], [[-15, 0], [-8, 2], [-2, 6]]]) c.fill(tube([a, m, b], [2, 1.5, 0.3])); });
        } else if (kind === 'cabra') {
          c.fillStyle = P.dark; c.fill(tube([[N.poll[0], N.poll[1] + 3], [N.a[0], N.a[1] + 2], [-6, -68], [-30, -72], [-46, -66]], [3, 4.5, 3.5, 4.5, 2]));
          glow(c, 0, -40, 28, 6.5, 0.03, P.belly, 0.95); glow(c, -46, -56, 7, 12, 0.3, P.belly, 0.8);
          up(() => glow(c, 25, 6, 8, 8, 0, P.belly, 0.95));
        } else if (kind === 'boi') {
          glow(c, 6, -32, 30, 7, 0.04, P.belly, 0.9); glow(c, -38, -66, 16, 10, -0.4, P.light, 0.7); glow(c, 40, -84, 12, 8, 0.3, P.light, 0.7);
        }
      } });
      // linhas de músculo: o ombro e a anca (dão volume sem cortar a silhueta)
      const f = S.fore[0], h = S.hind[0], sc = kind === 'cavalo' || kind === 'pegaso' ? 1 : kind === 'boi' ? 1.05 : 0.82;
      line(c, [[f[0] - 12 * sc, f[1] - 13 * sc], [f[0] + 8 * sc, f[1]], [f[0] + 2 * sc, f[1] + 14 * sc], [f[0] - 6 * sc, f[1] + 21 * sc]], 2.2, 0.36);
      line(c, [[h[0] + 10 * sc, h[1] - 13 * sc], [h[0] + 24 * sc, h[1] + 3 * sc], [h[0] + 18 * sc, h[1] + 17 * sc], [h[0] + 6 * sc, h[1] + 23 * sc]], 2.2, 0.36);
      nearFeet(c, S, L, S.paw ? (kind === 'lobo' ? P.light : P.col) : kind === 'cervo' || kind === 'cavalo' || kind === 'pegaso' || kind === 'cabra' || kind === 'boi' ? P.hoof : P.col);
    }
    if (o.between) o.between(c);
    // crina por cima do pescoço (depois da sela)
    if (kind === 'cavalo' || kind === 'pegaso') flowMane(c, N, P, q);
    if (kind === 'pantera') for (let i = 0; i < 4; i++) { const u = 0.18 + i * 0.2, x = lerp(N.a[0], N.poll[0], u), y = lerp(N.a[1], N.poll[1], u) + 3, h = 12 + Math.sin(t * (gait ? 7 : 4) + i * 2.1) * 4 + gait * 3; c.fillStyle = i % 2 ? 'rgba(197,149,255,.8)' : 'rgba(128,80,200,.9)'; c.fill(lock([x + 7, y + 1], [x - 5, y + 3], [x - 9 - gait * 6, y - h], 3)); }
    if (wool) { const tuft = []; for (const [x, y, r] of [[-3, -10, 6.5], [5, -13, 5.5], [-10, -5, 6], [11, -10, 4]]) { const p = headPt(H, x, y), a = new Path2D(); a.arc(p[0], p[1], r * H.s, 0, TAU); tuft.push(a); } mass(c, tuft, { col: P.col, shade: P.shade, light: P.light, dx: 2, dy: 4, lw: 2.2 }); }
    let bit;
    inHead(c, H, () => {
      if (kind === 'cervo') ear(c, -9, -6, -1.05, 16, 5, sh(P.col, -0.18), null);
      if (kind === 'cavalo' || kind === 'pegaso') ear(c, -9, -7, -0.42, 15, 4.4, sh(P.col, -0.28), null);
      if (kind === 'lobo') ear(c, -9, -10, -0.42, 17, 6, sh(P.col, -0.3), null);
      if (kind === 'pantera') ear(c, -10, -9, -0.5, 12, 6.5, P.dark, null, true);
      if (kind === 'boi') ear(c, -6, -5, -1.55 - q.flick * 0.1, 15, 5.5, sh(P.col, -0.15), '#c98a7a');
      bit = FACE[kind === 'pegaso' ? 'cavalo' : kind](c, P, q);
      if (kind === 'carneiro') { curl(c, P, -9, 0, false); ear(c, -6, 5, -1.9 - q.flick * 0.1, 11, 4, P.skin, P.skinLight); for (const st of [[[17, -5], [19, 16]], [[18, 9], [27, 6]]]) { line(c, st, 4.2); line(c, st, 2.2, 1, P.rein); } }
      if (kind === 'cabra') ear(c, -5, -3, -1.85 - q.flick * 0.14, 14, 4.4, P.col, '#cf9c8c');
      if (kind === 'boi') one(c, smooth([[-9, -12], [-1, -17, 1], [1, -12], [8, -15, 1], [7, -9], [-2, -8]]), P.dark, 1.8);
    });
    if (kind === 'cervo') { const b = headPt(H, -2, -10); antler(c, P, b[0], b[1], o.wild ? 0.86 : 0.9, false); if (!o.wild) leaves(c, P, b[0], b[1], 0.9, t * (gait ? 7 : 1)); }
    if (kind === 'cabra') { const h = (x, y) => headPt(H, x, y); horn(c, [h(1, -8), h(-5, -21), h(-17, -23), h(-23, -13)], [4.8, 4, 2.8, 0.7], P.horn, true); }
    if (kind === 'boi') { const h = (x, y) => headPt(H, x, y); horn(c, [h(0, -10), h(-4, -20), h(5, -28)], [5.4, 4, 0.7], P.horn, false); }
    return { bit: headPt(H, bit[0], bit[1]), H, N };
  }
  function antlerFar(c, S, q, P) { const H = headAt(S, q.low, 0), b = headPt(H, -2, -10); antler(c, P, b[0] + 11, b[1] - 1, q.wild ? 0.76 : 0.8, true); }
  function leaves(c, P, x, y, k, t) {
    for (const [a, b, r] of [[13, -28, -0.7], [-47, -55, -2.3], [-25, -57, -1.3]]) {
      c.save(); c.translate(x + a * k, y + b * k); c.rotate(r + Math.sin(t + a) * 0.12);
      const p = smooth([[0, 0, 1], [5, -3.4], [11, -0.4, 1], [5, 3.4]]); one(c, p, P.leaf, 1.6); line(c, [[1, 0], [9, -0.4]], 1, 0.5);
      c.restore();
    }
  }

  // ---------- bichos pequenos ----------
  const oval = (x, y, rx, ry, a = 0, q = 8) => { const P = [], cs = Math.cos(a), sn = Math.sin(a); for (let i = 0; i < q; i++) { const t = i / q * TAU, ex = Math.cos(t) * rx, ey = Math.sin(t) * ry; P.push([x + ex * cs - ey * sn, y + ex * sn + ey * cs]); } return smooth(P); };
  const bead = (c, x, y, r, col = '#1c0e08') => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r * 0.86, r, 0, 0, TAU); c.fill(); c.lineWidth = 1.1; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.22, y - r * 0.38, r * 0.32, 0, TAU); c.fill(); };

  /** Coelho (e a lebre): sentado, com a anca redonda; fugindo, pula esticado. o = { t, run, graze, flick }, P = { col, belly, dark }. */
  function rabbit(c, P, o) {
    const t = o.t, run = o.run, ph = t * 13, k = run ? Math.sin(ph) : 0, up = run ? Math.max(0, k) * 15 : 0, st = run ? 0.5 + 0.5 * k : 0, gz = o.graze || 0;
    const col = P.col, shade = sh(col, -0.24), light = sh(col, 0.3), far = sh(col, -0.34);
    c.save(); c.translate(0, -up); c.rotate(run ? -k * 0.16 : 0);
    const hy = gz * 7, hx = gz * 3;
    // o que fica atrás: orelha, pata de trás e pata da frente do lado de lá
    ear(c, 6 + hx, -30 + hy, -0.42 - (run ? 0.75 : 0), 23, 4.4, far, null);
    mass(c, [tube([[-12, -7], [-19 - st * 5, -3], [-9 - st * 11, -0.5]], [4, 3.2, 2.4]), tube([[5, -12], [9 + st * 4, -5], [13 + st * 5, -2]], [3, 2.2, 2.4])], { col: far, shade: sh(col, -0.46), dx: 2, dy: 2, lw: 2.4 });
    const tail = [oval(-23 - st * 2, -13, 5.6, 5.4), oval(-22 - st * 2, -17, 3.6, 3.6), oval(-25 - st * 2, -9.5, 3.4, 3.2)];
    mass(c, tail, { col: '#fbf6ee', shade: '#d8cfc0', light: '#ffffff', dx: 2, dy: 3, lw: 2.2 });
    const body = smooth([[-19 - st * 3, -5], [-22 - st * 3, -14], [-16, -25], [-5, -28], [4, -24 + gz * 2], [11 + st * 3, -16], [13 + st * 3, -9], [8, -3], [-4, -2]]);
    const head = smooth([[0 + hx, -27 + hy], [6 + hx, -34 + hy], [14 + hx, -34.5 + hy], [20 + hx, -29 + hy], [22.5 + hx, -23.5 + hy], [19 + hx, -19 + hy], [11 + hx, -17 + hy], [4 + hx, -19 + hy]]);
    const legF = tube([[8, -12], [11 + st * 6, -5], [15 + st * 7, -2]], [3.6, 2.6, 2.8]);
    const haunch = oval(-11 - st * 4, -11, 11, 10.5, -0.3), foot = tube([[-13 - st * 6, -5], [-10 - st * 14, -1.8 + st], [3 - st * 26, -1 + st * 2]], [5, 3.4, 2.6]);
    mass(c, [body, haunch, foot, head, legF], { col, shade, light, dx: 3, dy: 5, lw: 2.6, paint: () => {
      glow(c, 9 + st * 2, -10, 7, 9, 0.3, P.belly, 1); glow(c, 18 + hx, -22 + hy, 6, 4.6, 0.2, P.belly, 0.95); glow(c, -4, -2, 16, 4.5, 0, P.belly, 0.9);
    } });
    line(c, [[-18 - st * 4, -16], [-8 - st * 4, -21], [-1 - st * 3, -13], [-4 - st * 3, -5]], 1.8, 0.45);      // a coxa
    bead(c, 13.5 + hx, -27 + hy, 3);
    line(c, [[10 + hx, -30.5 + hy], [13.5 + hx, -31.6 + hy], [17 + hx, -29.6 + hy]], 1.5, 0.8);
    c.fillStyle = '#d97c8a'; c.beginPath(); c.ellipse(21.6 + hx, -24.4 + hy + Math.sin(t * 9) * 0.4, 1.7, 1.3, 0.5, 0, TAU); c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
    line(c, [[21 + hx, -23 + hy], [19.6 + hx, -21 + hy], [17 + hx, -21 + hy]], 1.1, 0.8);
    for (const [a, b] of [[[19, -22.5], [28, -24]], [[19, -21.5], [28, -19]]]) line(c, [[a[0] + hx, a[1] + hy], [b[0] + hx, b[1] + hy]], 0.8, 0.55);
    ear(c, 10 + hx, -31.5 + hy, -0.1 - (o.flick || 0) * 0.12 - (run ? 0.85 : 0), 24, 4.8, col, '#e6a9a0');
    c.restore();
  }

  /** Lagarto: rente ao chão, cotovelos para fora, rabo que afina; fugindo, o corpo serpenteia. P = { col, belly, dark }. */
  function lizard(c, P, o) {
    const t = o.t, run = o.run, ph = t * 16, push = run ? 0 : Math.max(0, Math.sin(t * 3) - 0.6) * 5;
    const col = P.col, shade = sh(col, -0.26), light = sh(col, 0.26), far = sh(col, -0.34);
    const wave = (x, amp) => (run ? Math.sin(ph - x * 0.12) * amp : 0);
    const paw = (x, y, p, c2, list, dx) => {
      const a = run ? Math.sin(p) * 4 : 0, up = run ? Math.max(0, Math.cos(p)) * 3 : 0, ex = x + 7 * dx + a * 0.4, ey = y - 1, fx = x + 10 * dx + a, fy = -1.6 - up;
      list.push(tube([[x, y], [ex, ey], [fx, fy]], [3.8, 2.9, 2]));
      for (const [tx, ty] of [[5, 1.4], [3, 2.6], [-2.6, 1.8]]) list.push(tube([[fx, fy], [fx + tx, fy + ty]], [1.5, 0.5]));
    };
    const back = [], front = [];
    paw(8, -11 - push, ph, far, back, 1); paw(-13, -10, ph + Math.PI, far, back, -1);
    mass(c, back, { col: far, shade: sh(col, -0.46), dx: 1.5, dy: 2, lw: 2 });
    const spine = [[19, -12 - push], [10, -13 - push * 0.6], [0, -12.6], [-10, -11], [-20, -7.6], [-31, -4.6], [-45, -2.4], [-60, -2]].map(([x, y]) => [x, y + wave(x, x < -15 ? 3.4 : 1.4)]);
    for (let i = 0; i < 8; i++) { const x = 13 - i * 6.4, y = -17.6 + Math.max(0, i - 3) * 2.5 + (i < 2 ? -push * 0.5 : 0) + wave(x, x < -15 ? 3.4 : 1.4); mass(c, [lock([x + 3, y + 3], [x - 3, y + 3.4], [x - 2.6, y - 3.4 + i * 0.18], 1)], { col: P.dark, shade: sh(P.dark, -0.3), dx: 1, dy: 1, lw: 1.7 }); }
    paw(12, -10 - push, ph + Math.PI, col, front, 1); paw(-9, -9, ph, col, front, -1);
    const head = smooth([[14, -17 - push], [21, -19 - push], [28, -16 - push], [32.5, -12.5 - push], [32, -10.5 - push], [26, -8 - push], [17, -8 - push]]);
    mass(c, [tube(spine, [4.6, 6, 6.6, 5.6, 4, 2.8, 1.7, 0.5]), head], { col, shade, light, dx: 2, dy: 3.5, lw: 2.2, paint: () => {
      c.fillStyle = P.belly; c.fill(tube(spine.map(([x, y]) => [x, y + 6]), [3, 3.6, 4, 3.4, 2.2, 1.6, 1, 0.3]));
      c.fillStyle = P.dark; for (let i = 0; i < 5; i++) { const x = 9 - i * 9; c.fill(lock([x + 4, -18], [x - 2, -18], [x - 3, -7 + wave(x, 2)], 1.6)); }
    } });
    mass(c, front, { col, shade, light, dx: 1.5, dy: 2, lw: 2 });
    line(c, [[31.6, -11.4 - push], [25, -10.6 - push], [20, -11.6 - push]], 1.4, 0.9);
    c.fillStyle = INK; c.beginPath(); c.arc(29.8, -14 - push, 0.8, 0, TAU); c.fill();
    one(c, oval(21.5, -16.4 - push, 3.9, 3.7), '#f2d352', 1.4); c.fillStyle = INK; c.beginPath(); c.ellipse(22.2, -16.4 - push, 0.8, 2.6, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(21, -17.8 - push, 0.9, 0, TAU); c.fill();
    if (o.flick > 0) line(c, [[32, -11 - push], [36.5, -12 - push], [38.5, -10 - push]], 1.3, 1, '#c84a5a');
  }

  /** O gato preto da viela, sentado, com o rabo que abana e os olhos acesos. */
  function cat(c, t) {
    const P = { col: '#2c2735', shade: '#191521', light: '#4f4763' }, sw = Math.sin(t * 2.2) * 3;
    mass(c, [tube([[-9, -5], [-19, -3], [-24, -10], [-21 + sw * 0.5, -19], [-17 + sw, -23]], [4, 3.6, 3.2, 2.6, 1])], { col: P.col, shade: P.shade, light: P.light, dx: 2, dy: 2, lw: 2.2 });
    const body = smooth([[-13, -3], [-14, -13], [-8, -22], [-1, -27], [7, -25], [9, -15], [8, -5], [3, 0], [-9, 0]]);
    const head = smooth([[-6, -32], [-2, -39], [6, -40], [13, -36], [14, -29], [10, -24], [2, -23], [-4, -26]]);
    mass(c, [body, oval(-7, -8, 8, 8.5), tube([[3, -18], [4.5, -8], [5.5, -1.5]], [5, 2.8, 3]), tube([[8, -18], [10, -8], [11.5, -1.5]], [4, 2.6, 3]), head], { col: P.col, shade: P.shade, light: P.light, dx: 3, dy: 4, lw: 2.2 });
    line(c, [[-12, -12], [-4, -17], [0, -9], [-3, -2]], 1.6, 0.6); line(c, [[7.4, -13], [8, -2]], 1.4, 0.7);
    ear(c, -2, -36.5, -0.36, 9.5, 5, P.col, '#7a5266'); ear(c, 9.4, -37, 0.4, 9.5, 5, P.col, '#7a5266');
    line(c, [[-4.6, -25.6], [1, -22.6], [8, -22.6], [13, -27]], 1.5, 0.75, '#0d0b12');
    for (const [x, a] of [[1.4, 0.16], [9, -0.16]]) {
      c.save(); c.translate(x, -31.4); c.rotate(a); c.beginPath(); c.moveTo(-2.8, 0.2); c.quadraticCurveTo(0, -3.2, 2.8, -0.2); c.quadraticCurveTo(0, 2.6, -2.8, 0.2); c.closePath(); c.fillStyle = '#f4e27a'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = INK; c.stroke();
      c.fillStyle = INK; c.beginPath(); c.ellipse(0.4, -0.2, 0.6, 2, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillRect(-1.3, -1.4, 1, 1); c.restore();
    }
    c.fillStyle = '#c98a9a'; c.beginPath(); c.moveTo(4.4, -28.4); c.lineTo(6.8, -28.4); c.lineTo(5.6, -27); c.closePath(); c.fill();
    for (const [a, b] of [[[8, -27], [18, -29]], [[8, -26], [18, -24]], [[3, -27], [-7, -29]], [[3, -26], [-7, -24]]]) line(c, [a, b], 0.7, 0.55, '#e8e0f4');
  }

  // ---------- aves ----------
  const BIRDS = {
    gaivota: { col: '#f6f5f0', shade: '#cfd3da', wing: '#aab3c0', tip: '#33333c', beak: '#f0b32e', leg: '#e08a3a' },
    pombo: { col: '#9a9cac', shade: '#6e7082', wing: '#7d8094', tip: '#3c3e50', beak: '#4a4450', leg: '#c8545a', neck: '#4f8a74' },
    corvo: { col: '#2a2832', shade: '#17151e', wing: '#34324a', tip: '#14121a', beak: '#201c24', leg: '#2a2228', sheen: '#6a6aa0' },
    passaro: { col: '#8a6a4a', shade: '#624830', wing: '#6e503a', tip: '#3a2818', beak: '#d09a3a', leg: '#a06a4a', belly: '#e8d8b8' },
    andorinha: { col: '#2e3a56', shade: '#1b2236', wing: '#3a486a', tip: '#161c2c', beak: '#201c24', leg: '#2a2228', belly: '#f0e8da', fork: true },
    garca: { col: '#f6f5f0', shade: '#cdd2dc', wing: '#e2e6ee', tip: '#8a93a6', beak: '#e8a834', leg: '#5a5048', long: true },
    urubu: { col: '#332a28', shade: '#1d1716', wing: '#453834', tip: '#1a1412', beak: '#e6dccb', leg: '#8a7a6a', head: '#b0524a', broad: true },
  };
  /** Ave pousada (pés em y = 0, olhando para +x). o = { peck (0..1), t }. */
  function perch(c, kind, o = {}) {
    const pk = Math.round((o.peck || 0) * 3) / 3;
    posed(c, 'pousada,' + kind + ',' + pk, [-26, -30, 27, 5], x => perchArt(x, kind, pk * 7));
  }
  function perchArt(c, kind, pk) {
    const P = BIRDS[kind] || BIRDS.passaro;
    for (const x of [-1.5, 3]) { line(c, [[x, -7], [x - 0.6, -0.5]], 3.4); line(c, [[x, -7], [x - 0.6, -0.5]], 1.6, 1, P.leg); for (const dx of [-3, 3.6]) { line(c, [[x - 0.6, -0.8], [x - 0.6 + dx, 0.6]], 2.6); line(c, [[x - 0.6, -0.8], [x - 0.6 + dx, 0.6]], 1.1, 1, P.leg); } }
    if (P.fork) for (const dy of [-3, 3]) mass(c, [lock([-6, -12], [-6, -8], [-20, -9 + dy], 1)], { col: P.wing, shade: P.tip, dx: 1, dy: 1, lw: 1.6 });
    else mass(c, [lock([-5, -13], [-6, -7], [-19, -7], 2)], { col: P.wing, shade: P.tip, dx: 1.5, dy: 2, lw: 1.8 });
    const body = smooth([[-11, -11], [-6, -17], [2, -18], [8, -19 + pk * 0.6], [11, -14 + pk * 0.4], [9, -9], [3, -5], [-5, -6]]), head = oval(9 + pk * 0.3, -19.5 + pk, 5.4, 5.2);
    mass(c, [body, head], { col: P.col, shade: P.shade, light: sh(P.col, 0.3), dx: 2, dy: 3.5, lw: 1.9, paint: () => {
      if (P.belly) glow(c, 5, -8, 9, 5.5, -0.2, P.belly, 1);
      if (P.neck) glow(c, 8, -14 + pk * 0.5, 5, 3.4, 0.5, P.neck, 0.9);
      if (P.head) c.fillStyle = P.head, c.fill(oval(9.6 + pk * 0.3, -20 + pk, 4.6, 4.4));
    } });
    const w = smooth([[5, -15], [1, -9.5], [-6, -9], [-15, -8, 1], [-8, -14], [-1, -16.5]]);
    one(c, w, P.wing, 1.4); c.save(); c.clip(w); glow(c, -13, -9, 6, 3, 0.2, P.tip, 1); c.restore();
    line(c, [[2, -12.6], [-4, -11.4], [-10, -10]], 1, 0.6); line(c, [[0, -14.4], [-6, -13], [-10, -11.6]], 1, 0.45);
    if (P.sheen) glow(c, 0, -15.5, 6, 1.8, -0.15, P.sheen, 0.55);
    const bx = 13.6 + pk * 0.3, by = -19.6 + pk;
    one(c, smooth([[bx - 0.6, by - 2], [bx + 3.4, by - 1.2], [bx + 6.4, by + 1.2, 1], [bx + 2.6, by + 1.6], [bx - 0.8, by + 1.4]]), P.beak, 1.1);
    bead(c, 10.2 + pk * 0.3, -20.8 + pk, 1.6);
  }
  /** Ave voando vista de lado: corpo em gota e duas asas que batem (f = -1 baixo .. 1 alto). k = tamanho; dir = ±1. */
  function flier(c, kind, x, y, k, f, dir) {
    const beat = Math.round(clamp(f, -1, 1) * 4) / 4;
    c.save(); c.translate(x, y); c.scale(k * dir, k);
    posed(c, 'voando,' + kind + ',' + beat, [-33, -31, 31, 34], cc => flierArt(cc, kind, beat));
    c.restore();
  }
  function flierArt(c, kind, f) {
    const P = BIRDS[kind] || BIRDS.passaro, broad = P.broad, span = broad ? 26 : P.long ? 23 : 17;
    const wing = (col, ox, oy, sc) => {
      const L = span * sc, rise = f * L * 0.9, tx = ox - L * 0.66, ty = oy - rise - 1;
      const s = smooth([[ox + 5, oy - 1], [ox + 1, oy - rise * 0.55 - 3.6], [ox - L * 0.3, ty - 0.6], [tx, ty, 1], [ox - L * 0.34, oy - rise * 0.6 + 3], [ox - 5, oy - rise * 0.2 + 3.4], [ox - 6, oy + 1]]);
      one(c, s, col, 1.1); c.save(); c.clip(s); glow(c, tx + L * 0.06, ty + 1, L * 0.24, L * 0.2, 0, P.tip, 1); c.restore();
      if (broad) for (let i = 0; i < 3; i++) one(c, lock([tx + 5 + i * 3.4, ty + 1.4 + i * 1.4], [tx + 7 + i * 3.4, ty + 3.6 + i * 1.6], [tx - 5 + i * 4, ty - 1.6 + i * 3.8], 0.6), P.tip, 0.8);
    };
    wing(sh(P.wing, -0.25), 3, -1, 0.82);
    if (P.long) { line(c, [[-6, 1], [-20, 4], [-27, 3.6]], 2.6); line(c, [[-6, 1], [-20, 4], [-27, 3.6]], 1.2, 1, P.leg); }
    const tail = P.fork ? [lock([-7, -2], [-7, 0], [-18, -5], 0.6), lock([-7, 0], [-7, 2], [-18, 5], 0.6)] : [lock([-7, -2.4], [-7, 2.4], [-16, 0.6], 1.4)];
    for (const s of tail) one(c, s, P.wing, 1.1);
    const hx = P.long ? 14 : 8.5, hy = P.long ? -5 : -2;
    const shapes = [oval(0, 0, 9, 4.6, -0.08), oval(hx, hy, 3.8, 3.6)];
    if (P.long) shapes.push(tube([[6, 0], [11, -0.5], [10, -4], [13, -5]], [2.6, 2, 1.8, 2.2]));
    mass(c, shapes, { col: P.col, shade: P.shade, dx: 1.5, dy: 2.4, lw: 1.2, paint: () => { if (P.belly) glow(c, 2, 3, 8, 2.6, 0, P.belly, 1); if (P.head) glow(c, hx, hy, 3.4, 3.2, 0, P.head, 1); } });
    one(c, smooth([[hx + 2.6, hy - 1.6], [hx + (P.long ? 12 : 8), hy + 0.6, 1], [hx + 2.8, hy + 1.4]]), P.beak, 0.8);
    c.fillStyle = INK; c.beginPath(); c.arc(hx + 1, hy - 0.8, 0.9, 0, TAU); c.fill();
    wing(P.wing, 0, 0, 1);
  }
  /** O filhote de cervo branco deitado (o do laço): pernas dobradas, a da frente esticada presa no arame em (18, -34). */
  function fawn(c) {
    const col = '#f4f0e6', shade = '#cfc6dc', light = '#ffffff', far = '#d6ceda', hoof = '#3a2a22';
    ear(c, 60, -41, -0.62, 19, 6, far, null);
    mass(c, [tube([[34, -12], [24, -4], [42, -3]], [6, 3.6, 2.6]), tube([[-12, -10], [-30, -3], [-10, -3]], [7, 4, 2.8])], { col: far, shade: '#ada3bc', dx: 2, dy: 2, lw: 2.4 });
    const body = smooth([[-30, -8], [-27, -21], [-14, -27], [4, -26], [20, -28], [33, -30], [44, -26], [46, -14], [36, -5], [14, -2], [-10, -2], [-24, -3]]);
    const neck = tube([[35, -20], [48, -30], [57, -37]], [12, 8, 7]);
    const head = smooth([[52, -42], [60, -48], [68, -45], [76, -37], [84, -31], [83, -26], [77, -25], [68, -27], [59, -29], [52, -34]]);
    const tail = smooth([[-26, -18], [-37, -26], [-39, -20, 1], [-29, -12]]);
    mass(c, [body, neck, head, tail], { col, shade, light, dx: 3, dy: 6, lw: 2.6, paint: () => {
      glow(c, 72, -27, 9, 4, 0.3, '#ffffff', 0.9); glow(c, 4, -6, 26, 6, 0, '#ffffff', 0.9); glow(c, 80, -29, 6, 5, 0, '#c9a7ae', 0.8);
      c.fillStyle = '#cfc4dc'; for (const [x, y, r] of [[-16, -19, 2.4], [-6, -22, 2.8], [6, -19, 2.4], [16, -23, 2.2], [-2, -14, 2], [-20, -12, 1.8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    } });
    line(c, [[-24, -6], [-18, -18], [-6, -20], [2, -12], [-2, -3]], 1.8, 0.4);                               // a coxa dobrada
    mass(c, [tube([[32, -13], [27, -24], [18, -34]], [5.6, 3.4, 2.6])], { col, shade, light, dx: 1.5, dy: 2, lw: 2.2 });      // a pata presa
    one(c, smooth([[20.5, -35.5], [16, -39.5], [12.6, -34.6, 1], [17.4, -31]]), hoof, 1.8);
    mass(c, [tube([[-16, -10], [-2, -9], [8, -3.6], [-12, -2.6]], [6.4, 5.4, 3.8, 2.6])], { col, shade, light, dx: 1.5, dy: 2, lw: 2.2 });
    one(c, smooth([[-11, -5.4], [-18, -4.6, 1], [-17, -0.6, 1], [-11, -0.2]]), hoof, 1.8);
    one(c, smooth([[41, -5.6], [48, -4.8, 1], [47, -0.8, 1], [41, -0.6]]), hoof, 1.8);
    ear(c, 56, -42, -1.15, 20, 6.4, col, '#e9b3a6');
    eye(c, 66.5, -38.5, 3.3, { white: '#fbf6ec', iris: '#4a6a9a' });
    line(c, [[60.5, -44], [66, -45], [71, -42]], 1.6, 0.8);
    c.fillStyle = '#8a6a78'; c.beginPath(); c.ellipse(82.6, -30.4, 2.6, 2.2, 0.3, 0, TAU); c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();
    line(c, [[82, -27], [77, -26.6], [73, -28]], 1.3, 0.85);
  }

  // ---------- poses guardadas ----------
  // Desenhar um bicho do zero custa caro no celular (silhueta unida e sombra recortada). Cada pose é pintada uma vez numa tela à
  // parte e depois só carimbada; o movimento é quantizado (ver step), então as poses se repetem. A mais velha sai quando enche.
  const CACHE = new Map(), BUDGET = 1.1e7;          // pixels guardados (≈44 MB)
  const LAST = new Map(), GAP = 55;                 // família -> última pose mostrada e quando pintou; espera entre pinturas (ms)
  let held = 0;
  /** Ângulo de um ciclo quantizado em n passos: { i (índice, para a chave), w (o ângulo do passo) }. */
  const step = (a, n) => { const i = ((Math.round(a / TAU * n) % n) + n) % n; return { i, w: i / n * TAU }; };
  const BOX = {       // o que cada bicho ocupa em todas as poses (medido no navegador), com 4 de folga
    cavalo: [-148, -176, 134, 8], pegaso: [-148, -206, 134, 8], lobo: [-127, -126, 123, 8], carneiro: [-70, -115, 108, 8], cervo: [-82, -216, 124, 8], pantera: [-137, -141, 120, 9],
    cabra: [-68, -138, 101, 11], boi: [-82, -103, 119, 10], coelho: [-39, -62, 38, 10], lagarto: [-67, -28, 44, 10], gato: [-34, -53, 23, 8],
  };
  /** Carimba a pose `key` (box = [x0, y0, x1, y1] nas unidades do desenho); pinta com paint(ctx) só se ainda não tiver. Devolve o
   *  que paint devolveu (o ponto do freio, a cabeça). Com `fam` (o bicho e o que ele está fazendo) entra no máximo uma pose nova a
   *  cada GAP: no começo de um galope repete a anterior em vez de pintar em todo quadro, o que travava o celular. `layer` é a
   *  metade do bicho (as duas trocam de pose juntas). */
  function posed(c, key, box, paint, fam, layer = '') {
    const m = c.getTransform(), want = Math.hypot(m.a, m.b), f = fam === undefined ? undefined : LAST.get(fam);
    // a câmera afasta e aproxima um pouco: uma pose pintada até 18% maior serve (senão tudo seria pintado de novo)
    const sc = f && want <= f.sc + 0.01 && want >= f.sc * 0.85 ? f.sc : Math.ceil(want * 10 - 0.01) / 10, at = k => k + '|' + layer + '|' + sc;
    let id = at(key), e = CACHE.get(id);
    if (fam !== undefined) {
      const now = performance.now();
      if (!e && f && f.key !== key && now - f.t < GAP && CACHE.has(at(f.key))) { id = at(f.key); e = CACHE.get(id); }
      else LAST.set(fam, { key, sc, t: e ? (f ? f.t : 0) : now });
    }
    if (e) { CACHE.delete(id); CACHE.set(id, e); }
    else {
      const w = Math.ceil((box[2] - box[0]) * sc), h = Math.ceil((box[3] - box[1]) * sc), cv = AoB.canvas(w, h), x = cv.getContext('2d');
      x.setTransform(sc, 0, 0, sc, -box[0] * sc, -box[1] * sc); x.lineJoin = 'round'; x.lineCap = 'round';
      e = { cv, meta: paint(x), w: w / sc, h: h / sc, px: w * h };
      CACHE.set(id, e); held += e.px;
      for (const [k, old] of CACHE) { if (held <= BUDGET || k === id) break; CACHE.delete(k); held -= old.px; old.cv.width = old.cv.height = 1; }   // encolher solta a memória na hora
    }
    c.drawImage(e.cv, box[0], box[1], e.w, e.h);
    return e.meta;
  }

  R.Fauna = { PAL, BIRDS, BOX, beast, wing, posed, step, rabbit, lizard, cat, fawn, perch, flier, INK, sh, smooth, limb, tube, lock, bez, mass, one, line, glow, legs, pose, farLegs, nearFeet, sock, hoof, paw, place, eye, ear, nostril, neckPts, headAt, silhouette, headPt, inHead, BEASTS };
})(typeof window !== 'undefined' ? window : globalThis);
