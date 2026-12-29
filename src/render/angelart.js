/* O traço dos anjos: penas, asas, túnica, máscara, armas e halo, como nos esboços aprovados (docs/VIGILIA4.md).
 * Aqui só se desenha em coordenadas próprias (pés em 0,0, ~200 de altura, olhando para a esquerda). Quem usa (src/render/angels.js,
 * vigil.js, scenes/heaven.js) pinta cada peça UMA vez numa imagem e depois só carimba: há gradientes demais para repintar por quadro. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, INK = R.INK || '#1a120c', TAU = 6.283185;
  // ======================= traço =======================
  const L = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180;
  const P = d => new Path2D(d);
  function fs2(c, p, fill, lw = 1.6, ink = INK) { if (fill) { c.fillStyle = fill; c.fill(p); } if (lw) { c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); } }
  function clipped(c, p, f) { c.save(); c.clip(p); f(); c.restore(); }
  function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  function rad(c, x, y, r, stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  function light(c, x, y, r, rgb, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = rad(c, x, y, r, [[0, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0)`]]); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }

  // ======================= asas =======================
  function feather(c, x, y, ang, len, w, c0, c1, lw = 1.25, ink = INK) {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, at = (u, v) => [x + dx * len * u + nx * w * v, y + dy * len * u + ny * w * v];
    const p = new Path2D(); p.moveTo(x, y);
    p.bezierCurveTo(...at(0.25, 1), ...at(0.8, 0.95), ...at(0.98, 0.3)); p.quadraticCurveTo(...at(1.07, -0.15), ...at(0.9, -0.45)); p.bezierCurveTo(...at(0.7, -0.75), ...at(0.2, -0.5), x, y);
    fs2(c, p, lin(c, x, y, x + dx * len, y + dy * len, [[0.1, c0], [1, c1]]), lw, ink);
    c.beginPath(); c.moveTo(...at(0.12, 0.05)); c.quadraticCurveTo(...at(0.5, 0.18), ...at(0.86, 0.02)); c.lineWidth = lw * 0.55; c.strokeStyle = 'rgba(90,70,90,.35)'; c.stroke();
  }
  const WP = {                                           // [pena longa raiz, ponta], [cobertura raiz, ponta], borda
    branca: [['#fffdf5', '#b9c8ee'], ['#ffffff', '#e4e8f8'], '#fff6e4'],
    ouro: [['#fff6d4', '#e2a836'], ['#fffaea', '#f6d478'], '#ffedb8'],
    ira: [['#ffd45a', '#a8160e'], ['#fff0b4', '#ef6a24'], '#ffd35a'],
    cinza: [['#8a4a40', '#160a12'], ['#a85a44', '#3a141c'], '#5a2a2a'],
  };
  /** Uma asa (para a esquerda, raiz em 0,0): braço, primárias na mão, secundárias no braço, duas fileiras de cobertura. r = quanto está erguida. */
  function wing(c, pal, r = 0.5, ink = INK) {
    const [F, C, edge] = WP[pal], el = [-18, -36 - 26 * r], wr = [-58, -62 - 40 * r], mid = [-86, -76 - 46 * r], tip = [-108, -52 - 52 * r];
    const q = (a, b, d, t) => [L(L(a[0], b[0], t), L(b[0], d[0], t), t), L(L(a[1], b[1], t), L(b[1], d[1], t), t)];
    const arm = t => q([0, 0], el, wr, t), hand = t => q(wr, mid, tip, t);
    const a0 = L(172, 214, r), a1 = L(98, 124, r), LEN = [74, 96, 112, 118, 112, 102, 92, 84, 76];
    for (let i = 0; i < 9; i++) { const h = hand(1 - i / 9); feather(c, h[0], h[1], L(a0, a1, i / 8) * RAD, LEN[i], 11.5, F[0], F[1], 1.25, ink); }
    for (let i = 0; i < 9; i++) { const t = 1 - i / 9.4, h = arm(t); feather(c, h[0], h[1] + 3, L(112, 74, i / 8) * RAD, L(80, 38, i / 8), 10.5, F[0], F[1], 1.2, ink); }
    for (let i = 0; i < 8; i++) { const h = hand(1 - i / 8); feather(c, h[0], h[1], L(a0, a1, i / 8) * RAD, 44, 9, C[0], C[1], 1, ink); }
    for (let i = 0; i < 8; i++) { const h = arm(1 - i / 8.3); feather(c, h[0], h[1], L(120, 72, i / 7) * RAD, L(44, 24, i / 7), 9, C[0], C[1], 1, ink); }
    for (let i = 0; i < 12; i++) { const h = i < 6 ? hand(1 - i / 6) : arm(1 - (i - 6) / 6); feather(c, h[0], h[1], L(a0 - 20, 84, i / 11) * RAD, 19, 6.5, C[0], C[1], 0.8, ink); }
    const e = P(); e.moveTo(2, 2); e.quadraticCurveTo(el[0], el[1], wr[0], wr[1]); e.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]);
    c.lineCap = 'round'; c.lineWidth = 11; c.strokeStyle = ink; c.stroke(e); c.lineWidth = 8; c.strokeStyle = edge; c.stroke(e);
    feather(c, wr[0], wr[1], L(205, 250, r) * RAD, 30, 7, C[0], C[1], 1.1, ink);
  }
  /** Asa de osso com o mesmo esqueleto: ossos, dedos e poucas penas gastas. */
  function boneWing(c, r = 0.5) {
    const el = [-24, -40 - 26 * r], wr = [-62, -66 - 40 * r], a0 = L(172, 214, r), a1 = L(98, 124, r);
    for (let i = 0; i < 9; i++) { const t = i / 9, x = L(wr[0], 0, t), y = L(wr[1], 0, t) - Math.sin(t * Math.PI) * 14; feather(c, x, y + 4, L(114, 82, t) * RAD, 62 - i * 3.6 - (i % 2) * 18, 8, '#e8ddbe', '#8f7d58', 1.1); }
    const bone = (a, k, b, w) => { const p = P(); p.moveTo(...a); p.quadraticCurveTo(...k, ...b); c.lineCap = 'round'; c.lineWidth = w + 2.6; c.strokeStyle = INK; c.stroke(p); c.lineWidth = w; c.strokeStyle = '#efe6cc'; c.stroke(p); c.lineWidth = w * 0.3; c.strokeStyle = 'rgba(140,123,88,.7)'; c.stroke(p); };
    [[0, 108], [0.3, 118], [0.6, 104], [1, 80]].forEach(([u, len]) => { const a = L(a0, a1, u) * RAD, mx = wr[0] + Math.cos(a) * len * 0.52, my = wr[1] + Math.sin(a) * len * 0.52 - 12, ex = wr[0] + Math.cos(a) * len, ey = wr[1] + Math.sin(a) * len;
      bone(wr, [wr[0] + Math.cos(a) * len * 0.25, wr[1] + Math.sin(a) * len * 0.25 - 10], [mx, my], 7); bone([mx, my], [(mx + ex) / 2 - 4, (my + ey) / 2 - 8], [ex, ey], 4.4); c.fillStyle = '#efe6cc'; c.beginPath(); c.arc(mx, my, 3.4, 0, TAU); c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(); });
    bone([0, 0], [el[0] + 8, el[1] - 6], el, 11); bone(el, [el[0] - 14, el[1] - 18], wr, 9.5);
    for (const [x, y, rr] of [[0, 0, 7], [el[0], el[1], 6.5], [wr[0], wr[1], 6]]) { c.fillStyle = '#f5ecd2'; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  }
  function pair(c, sx, sy, s, pal, r, rot = 0, ink) { for (const m of [1, -1]) { c.save(); c.translate(sx * m, sy); c.scale(m * s, s); c.rotate(rot); wing(c, pal, r, ink); c.restore(); } }

  // ======================= anjos =======================
  const ROBE = '#f7f1e8', RSH = '#c6bedb', GOLD = '#f0bd48', GSH = '#b27c1e', SKIN = '#f3dcc6';
  function halo(c, x, y, rx, broken, col = '#ffd45a', rgb = '255,220,120') {
    light(c, x, y, rx * 1.8, rgb, 0.3);
    c.save(); c.translate(x, y); c.rotate(broken ? -0.2 : 0);
    for (const [a0, a1, o] of broken ? [[0.25, 2.8, 0], [3.5, 5.9, 3]] : [[0, TAU, 0]]) { c.beginPath(); c.ellipse(o, o, rx, rx * 0.3, 0, a0, a1); c.lineCap = 'round'; c.lineWidth = 6.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = col; c.stroke(); c.lineWidth = 1.1; c.strokeStyle = '#fffbe2'; c.stroke(); }
    c.restore();
  }
  function hair(c, col, sh, long = 1) {
    for (const m of [-1, 1]) { const p = P(); p.moveTo(m * 4, -192); p.bezierCurveTo(m * 26, -190, m * 20, -158, m * 30, -140 * long); p.bezierCurveTo(m * 34, -124, m * 22, -116, m * 36, -102 * long); p.bezierCurveTo(m * 14, -108, m * 18, -126, m * 12, -140); p.bezierCurveTo(m * 8, -150, m * 2, -170, m * 4, -192); fs2(c, p, col, 1.5);
      clipped(c, p, () => { c.lineWidth = 2; c.strokeStyle = sh; for (const k of [15, 22]) { c.beginPath(); c.moveTo(m * 10, -188); c.bezierCurveTo(m * (k + 6), -170, m * (k - 4), -140, m * (k + 8), -108); c.stroke(); } }); }
  }
  /** Máscara de ouro sem boca: duas fendas acesas. o.crack abre um olho com lágrima; o.angry inclina as fendas. */
  function head(c, o = {}) {
    const face = P(); face.ellipse(0, -172, 14, 17, 0, 0, TAU); fs2(c, face, SKIN, 1.7);
    const mk = P('M-14.5,-180 C-14,-192 14,-192 14.5,-180 C15,-166 9,-157 0,-153 C-9,-157 -15,-166 -14.5,-180 Z'); fs2(c, mk, GOLD, 1.7);
    clipped(c, mk, () => { c.fillStyle = GSH; c.fillRect(-16, -194, 9, 44); c.fillStyle = '#ffe9a6'; c.beginPath(); c.ellipse(5, -185, 5, 3, -0.4, 0, TAU); c.fill(); });
    c.lineWidth = 1; c.strokeStyle = GSH; c.beginPath(); c.moveTo(0, -188); c.lineTo(0, -163); c.stroke();
    for (const m of [-1, 1]) {
      const e = P(); const t = o.angry ? 3.4 : -0.8; e.moveTo(m * 2.6, -173 + t * 0.5); e.quadraticCurveTo(m * 7, -178, m * 11.4, -175 - t); e.quadraticCurveTo(m * 7, -171.5, m * 2.6, -173 + t * 0.5);
      fs2(c, e, '#2a1a10', 1); light(c, m * 7, -174, o.angry ? 10 : 7, o.angry ? '255,90,40' : '255,250,220', o.angry ? 0.95 : 0.7);
    }
    c.fillStyle = '#e24a5a'; const g = P('M0,-188 L3,-184 L0,-180 L-3,-184 Z'); fs2(c, g, o.angry ? '#e2342a' : '#7ad0f0', 1);
    if (o.crack) {
      const br = P('M1,-188 L5,-180 L2,-176 L8,-171 L5,-164 L11,-158 C15,-166 16,-176 14.5,-180 C14,-186 8,-190 1,-188 Z'); fs2(c, br, SKIN, 1.4);
      c.beginPath(); c.ellipse(8, -175, 3.6, 3, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(7.4, -174.6, 1.7, 0, TAU); c.fillStyle = '#3a5a9a'; c.fill();
      c.beginPath(); c.moveTo(4, -180.5); c.quadraticCurveTo(8, -182.5, 12, -178.5); c.lineWidth = 1.3; c.stroke();
      fs2(c, P('M9,-171 C12,-166 12,-162 9.6,-162 C7.2,-162 7,-166 9,-171 Z'), '#9fd8ff', 1);
    }
  }
  function sleeve(c, a, b, far) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
    const p = P(); p.moveTo(a[0] + nx * 6, a[1] + ny * 6); p.quadraticCurveTo((a[0] + b[0]) / 2 + nx * 7, (a[1] + b[1]) / 2 + ny * 7 + 6, b[0] + nx * 9, b[1] + ny * 9 + 3);
    p.quadraticCurveTo(b[0] + dx / n * 3, b[1] + dy / n * 3 + 5, b[0] - nx * 7, b[1] - ny * 7); p.quadraticCurveTo((a[0] + b[0]) / 2 - nx * 6, (a[1] + b[1]) / 2 - ny * 6, a[0] - nx * 6, a[1] - ny * 6); p.closePath();
    fs2(c, p, far ? RSH : ROBE, 1.7);
    c.beginPath(); c.moveTo(b[0] + nx * 9, b[1] + ny * 9 + 3); c.quadraticCurveTo(b[0] + dx / n * 3, b[1] + dy / n * 3 + 5, b[0] - nx * 7, b[1] - ny * 7); c.lineWidth = 5.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = GOLD; c.stroke();
  }
  const hand = (c, x, y) => { const p = P(); p.ellipse(x, y, 5.4, 6, 0, 0, TAU); fs2(c, p, SKIN, 1.6); c.lineWidth = 0.8; c.strokeStyle = INK; c.beginPath(); c.moveTo(x - 4, y - 1); c.lineTo(x + 3, y - 1); c.moveTo(x - 4, y + 2); c.lineTo(x + 3, y + 2); c.stroke(); };
  function robe(c, sash) {
    const p = P('M-22,-149 C-30,-132 -14,-124 -14,-108 C-16,-80 -34,-54 -44,-16 Q-34,-3 -24,-15 Q-15,2 -4,-10 Q8,6 18,-13 Q32,-2 45,-20 C34,-56 16,-82 14,-108 C14,-124 30,-132 22,-149 Q0,-140 -22,-149 Z');
    fs2(c, p, ROBE, 0);
    clipped(c, p, () => {
      c.fillStyle = RSH; c.fill(P('M-60,-160 L-10,-150 C-6,-110 -14,-70 -30,0 L-60,10 Z')); c.fill(P('M3,-104 C6,-70 14,-40 12,0 L24,0 C22,-40 10,-74 8,-104 Z'));
      c.fillStyle = '#fff'; c.fill(P('M12,-104 C18,-76 30,-44 34,-10 L40,-14 C34,-50 20,-80 14,-106 Z'));
      const tab = P('M-7,-106 L-13,2 L13,2 L7,-106 Z'); fs2(c, tab, GOLD, 1.3); c.fillStyle = GSH; c.fill(P('M-7,-106 L-13,2 L-4,2 L-2,-106 Z'));
      for (const y of [-78, -50, -22]) fs2(c, P(`M0,${y - 8} L5,${y} L0,${y + 8} L-5,${y} Z`), '#fff4cf', 1);
      c.lineWidth = 11; c.strokeStyle = GOLD; const hem = P('M-44,-16 Q-34,-3 -24,-15 Q-15,2 -4,-10 Q8,6 18,-13 Q32,-2 45,-20'); c.stroke(hem); c.lineWidth = 1.2; c.strokeStyle = INK; c.save(); c.translate(0, -7); c.stroke(hem); c.restore();
    });
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(80,60,100,.45)'; for (const d of ['M-8,-102 C-14,-70 -20,-44 -28,-16', 'M6,-100 C10,-70 20,-42 30,-18', 'M-2,-140 C-6,-130 -6,-120 -4,-112']) c.stroke(P(d));
    fs2(c, p, null, 1.9);
    fs2(c, P('M-16,-113 Q0,-108 16,-113 L15,-102 Q0,-97 -15,-102 Z'), sash, 1.6);
    fs2(c, P('M6,-103 C14,-84 10,-66 20,-46 L12,-40 C6,-64 8,-82 0,-101 Z'), sash, 1.5);
    fs2(c, P('M0,-112 L6,-106 L0,-99 L-6,-106 Z'), GOLD, 1.4);
  }
  function feet(c) { for (const [x, y] of [[-9, 0], [9, 4]]) fs2(c, P(`M${x - 5},${y - 14} C${x - 6},${y - 4} ${x - 4},${y + 6} ${x},${y + 9} C${x + 5},${y + 4} ${x + 6},${y - 4} ${x + 5},${y - 14} Z`), SKIN, 1.6); }
  /** De pé: os dois pés pisam deitados, virados para onde ele olha (a esquerda), o de trás um pouco mais alto. (Os de cima pendem: só no ar.) */
  function stand(c) {
    for (const [x, y] of [[12, 1], [-7, 5]]) {
      fs2(c, P(`M${x - 5},${y - 16} L${x + 5},${y - 16} C${x + 5},${y - 9} ${x + 8},${y - 5} ${x + 7},${y - 1} Q${x + 6},${y + 1} ${x + 2},${y + 1} L${x - 15},${y + 1} C${x - 20},${y + 1} ${x - 20},${y - 4} ${x - 15},${y - 5} C${x - 9},${y - 7} ${x - 5},${y - 10} ${x - 5},${y - 16} Z`), SKIN, 1.6);
      c.lineWidth = 0.9; c.strokeStyle = INK; c.stroke(P(`M${x - 15.5},${y - 1.6} l0.4,2.2 M${x - 12},${y - 2} l0.4,2.6`)); c.lineWidth = 2.6; c.strokeStyle = GOLD; c.stroke(P(`M${x - 6},${y - 9} L${x + 1},${y + 0.4} M${x - 5},${y - 12} L${x + 6},${y - 10}`));      // dedos e tiras da sandália
    }
  }
  const collar = c => { fs2(c, P('M-17,-150 Q0,-128 17,-150 Q10,-140 0,-139 Q-10,-140 -17,-150 Z'), GOLD, 1.5); fs2(c, P('M0,-139 L4,-133 L0,-127 L-4,-133 Z'), '#7ad0f0', 1.2); };
  function spear(c, x0, y0, x1, y1) {
    const a = Math.atan2(y1 - y0, x1 - x0); c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#b9853c'; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#ffe0a0'; c.stroke();
    c.save(); c.translate(x1, y1); c.rotate(a); light(c, 18, 0, 28, '255,226,140', 0.4);
    fs2(c, P('M-2,0 C4,-13 16,-10 36,0 C16,10 4,13 -2,0 Z'), '#fff1b8', 1.8); c.fillStyle = '#e8b040'; c.fill(P('M-1,1 C6,10 16,9 34,0 Z'));
    for (const m of [-1, 1]) fs2(c, P(`M0,${m * 2} C-4,${m * 14} -12,${m * 15} -20,${m * 12} C-12,${m * 8} -8,${m * 5} -5,${m * 1} Z`), GOLD, 1.5);
    c.restore();
  }
  function sword(c, x, y, a, len = 96) {
    c.save(); c.translate(x, y); c.rotate(a); light(c, len * 0.55, 0, len * 0.34, '255,240,190', 0.22);
    fs2(c, P('M-26,-3 L2,-3 L2,3 L-26,3 Z'), '#8a5a2a', 1.6); fs2(c, P('M-32,0 L-27,-6 L-22,0 L-27,6 Z'), GOLD, 1.5);
    const bl = P(`M4,-6 L${len - 18},-5 L${len},0 L${len - 18},5 L4,6 Z`); fs2(c, bl, '#f6fbff', 1.8); c.fillStyle = '#b9ccea'; c.fill(P(`M4,0 L${len - 2},0 L${len - 18},5 L4,6 Z`)); c.fillStyle = '#ffe27a'; c.fill(P(`M6,-1.4 L${len - 30},-1 L${len - 30},1 L6,1.4 Z`));
    for (const m of [-1, 1]) fs2(c, P(`M-2,${m * 3} C2,${m * 14} 10,${m * 22} 20,${m * 22} C12,${m * 16} 10,${m * 10} 8,${m * 3} Z`), GOLD, 1.6);
    fs2(c, P('M-3,-6 L9,-6 L9,6 L-3,6 Z'), GOLD, 1.5); fs2(c, P('M3,-4 L7,0 L3,4 L-1,0 Z'), '#e2485a', 1.1); c.restore();
  }
  function armor(c) {
    const p = P('M-19,-148 Q0,-136 19,-148 L17,-126 Q14,-112 0,-106 Q-14,-112 -17,-126 Z'); fs2(c, p, GOLD, 1.8);
    clipped(c, p, () => { c.fillStyle = GSH; c.fillRect(-22, -150, 12, 50); c.fillStyle = '#ffe9a6'; c.beginPath(); c.ellipse(8, -135, 6, 4, -0.5, 0, TAU); c.fill(); });
    c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(P('M0,-141 L0,-108 M-15,-128 Q0,-116 15,-128'));
    fs2(c, P('M0,-137 L6,-130 L0,-123 L-6,-130 Z'), '#7ad0f0', 1.4);
  }
  const pauldron = (c, m) => { const p = P(); p.ellipse(m * 22, -143, 11, 9, m * 0.35, 0, TAU); fs2(c, p, GOLD, 1.8); c.beginPath(); c.ellipse(m * 22, -141, 8, 6, m * 0.35, 0, Math.PI); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(); };
  function hood(c) {
    const p = P('M-20,-160 C-30,-190 -16,-204 0,-204 C16,-204 30,-190 20,-160 L24,-142 Q14,-150 14,-162 C20,-184 10,-191 0,-191 C-10,-191 -20,-184 -14,-162 Q-14,-150 -24,-142 Z');
    fs2(c, p, ROBE, 1.9); clipped(c, p, () => { c.fillStyle = RSH; c.fillRect(-32, -208, 18, 70); });
    c.lineWidth = 3; c.strokeStyle = GOLD; c.stroke(P('M-14,-162 C-20,-184 -10,-191 0,-191 C10,-191 20,-184 14,-162'));
  }
  function helm(c) {
    fs2(c, P('M-4,-190 C-8,-214 4,-232 30,-230 L22,-226 L34,-218 L21,-217 L29,-204 C16,-210 8,-204 6,-190 Z'), '#b8283a', 1.7); c.lineWidth = 1.2; c.strokeStyle = '#f08a86'; c.stroke(P('M0,-192 C-1,-212 8,-224 24,-225 M2,-196 C4,-208 12,-214 24,-213'));
    fs2(c, P('M-17,-178 C-19,-196 19,-196 17,-178 Q0,-188 -17,-178 Z'), GOLD, 1.8);
    for (const m of [-1, 1]) for (let i = 2; i >= 0; i--) feather(c, m * 15, -181, (m < 0 ? 180 + 24 + i * 17 : -24 - i * 17) * RAD, 22 - i * 3, 4.5, '#ffffff', '#dfe6fb', 1);
  }
  /** O anjo rendido: de joelhos, asas no chão, mãos juntas, máscara partida. o: cor das asas e da faixa (Seraphiel vencida usa cinza). */
  function kneel(c, x, y, s, o = {}) {
    c.save(); c.translate(x, y); c.scale(s, s);
    pair(c, 10, -74, 0.66, o.pal || 'branca', 0, -0.42);
    c.save(); c.translate(0, 58); c.rotate(0); hair(c, '#e8e4f4', '#b4aed4', 1); c.restore();
    const skirt = P('M-16,-72 C-20,-46 -50,-30 -62,-6 Q-40,6 -20,-1 Q0,9 22,0 Q44,7 64,-6 C50,-30 20,-46 16,-72 Z'); fs2(c, skirt, ROBE, 0);
    clipped(c, skirt, () => { c.fillStyle = RSH; c.fill(P('M-70,-80 L-12,-70 C-8,-40 -24,-20 -40,10 L-70,10 Z')); c.fill(P('M6,-60 C12,-40 30,-20 34,10 L46,8 C38,-24 18,-40 14,-64 Z')); c.lineWidth = 9; c.strokeStyle = GOLD; c.stroke(P('M-62,-6 Q-40,6 -20,-1 Q0,9 22,0 Q44,7 64,-6')); });
    fs2(c, skirt, null, 1.9);
    const torso = P('M-21,-92 C-24,-78 -15,-74 -16,-62 Q0,-56 16,-62 C15,-74 24,-78 21,-92 Q0,-84 -21,-92 Z'); fs2(c, torso, ROBE, 1.9);
    fs2(c, P('M-17,-68 Q0,-62 17,-68 L17,-58 Q0,-52 -17,-58 Z'), o.sash || '#8a6ac0', 1.6);
    c.save(); c.translate(0, 57); collar(c); c.restore();
    c.save(); c.translate(-2, -114); c.rotate(-0.2); c.translate(0, 172); head(c, { crack: true }); c.restore();
    sleeve(c, [-19, -86], [-6, -68]); sleeve(c, [19, -86], [4, -68]);
    fs2(c, P('M-8,-64 C-10,-74 -5,-82 -2,-96 C-1,-99 1,-99 2,-96 C5,-82 10,-74 8,-64 Q0,-60 -8,-64 Z'), SKIN, 1.7); c.lineWidth = 1.1; c.strokeStyle = INK; c.stroke(P('M0,-97 L0,-62 M-7,-72 Q-3,-70 -1,-74 M7,-72 Q3,-70 1,-74'));
    for (const m of [-1, 1]) fs2(c, P(`M${m * 1},-66 L${m * 11},-70 L${m * 12},-60 L${m * 1},-58 Z`), GOLD, 1.4);
    halo(c, 22, -150, 17, true, '#d8c070', '220,210,150');
    if (o.arm === 'lanca') { c.save(); c.translate(0, 8); c.rotate(-0.03); spear(c, 78, 0, -96, 0); c.restore(); } else if (o.arm === 'arco') { c.lineCap = 'round'; const b = P('M-104,2 C-86,-15 -44,-15 -26,2'); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(b); c.lineWidth = 5; c.strokeStyle = '#ffd45a'; c.stroke(b); c.lineWidth = 1.2; c.strokeStyle = '#fff6c8'; c.stroke(P('M-104,2 L-26,2')); }
    else sword(c, -46, 4, 178 * RAD, 70);                 // a arma que o anjo largou
    c.restore();
  }

  R.AngelArt = { P, fs2, clipped, lin, rad, light, feather, WP, wing, boneWing, pair, halo, hair, head, sleeve, hand, robe, feet, stand, collar, spear, sword, armor, pauldron, hood, helm, kneel, ROBE, RSH, GOLD, GSH, SKIN };
})(typeof window !== 'undefined' ? window : globalThis);
