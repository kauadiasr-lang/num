/* Frascos e ingredientes pintados, no traço das armas e do mundo: cor chapada, contorno escuro, luz vindo da esquerda.
 * Cada poção tem SILHUETA própria além da cor (quem não separa as cores separa pelo formato) e um emblema no rótulo.
 * Tudo é desenhado numa caixa de 100 × 100: vira imagem (url) para as janelas e a bolsa, e vai direto no canvas do mundo (draw). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {};
  const INK = '#1f170f', TAU = Math.PI * 2, LW = 4.4;

  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const tone = (h, k) => `rgb(${rgb(h).map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join(',')})`;
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = LW) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  function ell(c, x, y, rx, ry, rot = 0, a0 = 0, a1 = TAU) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, a0, a1); }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const line = (c, pts, w, col = INK) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  // um brilho de quatro pontas
  function glint(c, x, y, s, col = '#fff') { poly(c, [x, y - s, x + s * 0.28, y - s * 0.28, x + s, y, x + s * 0.28, y + s * 0.28, x, y + s, x - s * 0.28, y + s * 0.28, x - s, y, x - s * 0.28, y - s * 0.28]); c.fillStyle = col; c.fill(); }

  // ---------- vidros: o contorno de cada um, onde começa o líquido, a boca (tampa) e o centro do rótulo ----------
  const circleBottle = (cy, r, half, neckTop) => c => {
    const dy = Math.sqrt(r * r - half * half);
    c.beginPath(); c.moveTo(50 - half, neckTop); c.lineTo(50 - half, cy - dy);
    c.arc(50, cy, r, Math.atan2(-dy, -half), Math.atan2(-dy, half), true);
    c.lineTo(50 + half, neckTop); c.closePath();
  };
  const SHAPE = {
    round: { path: circleBottle(65, 28, 9, 22), top: 52, mouth: [50, 22, 18], label: [50, 68] },
    big: { path: circleBottle(62, 32, 11, 18), top: 46, mouth: [50, 18, 22], label: [50, 65] },
    tall: { path: c => { poly(c, [43, 20, 43, 32, 35, 41, 35, 86, 41, 92, 59, 92, 65, 86, 65, 41, 57, 32, 57, 20]); }, top: 48, mouth: [50, 20, 14], label: [50, 67] },
    square: { path: c => { poly(c, [42, 22, 42, 34, 24, 45, 24, 85, 31, 92, 69, 92, 76, 85, 76, 45, 58, 34, 58, 22]); }, top: 50, mouth: [50, 22, 16], label: [50, 68] },
    cone: { path: c => { poly(c, [43, 18, 43, 40, 18, 84, 23, 92, 77, 92, 82, 84, 57, 40, 57, 18]); }, top: 56, mouth: [50, 18, 14], label: [50, 73] },
    drop: { path: c => { c.beginPath(); c.moveTo(44, 20); c.lineTo(44, 32); c.bezierCurveTo(40, 46, 20, 54, 21, 70); c.bezierCurveTo(22, 87, 36, 93, 50, 93); c.bezierCurveTo(64, 93, 78, 87, 79, 70); c.bezierCurveTo(80, 54, 60, 46, 56, 32); c.lineTo(56, 20); c.closePath(); }, top: 52, mouth: [50, 20, 12], label: [50, 71] },
    heart: { path: c => { c.beginPath(); c.moveTo(43, 22); c.lineTo(43, 34); c.bezierCurveTo(30, 28, 15, 37, 16, 53); c.bezierCurveTo(17, 70, 38, 80, 50, 93); c.bezierCurveTo(62, 80, 83, 70, 84, 53); c.bezierCurveTo(85, 37, 70, 28, 57, 34); c.lineTo(57, 22); c.closePath(); }, top: 46, mouth: [50, 22, 14], label: [50, 58] },
    hex: { path: c => { poly(c, [42, 20, 42, 33, 21, 46, 21, 76, 50, 93, 79, 76, 79, 46, 58, 33, 58, 20]); }, top: 48, mouth: [50, 20, 16], label: [50, 64] },
    horn: { path: c => { c.beginPath(); c.moveTo(34, 26); c.lineTo(68, 26); c.bezierCurveTo(74, 54, 62, 82, 36, 90); c.bezierCurveTo(24, 93, 14, 88, 14, 80); c.bezierCurveTo(28, 82, 38, 70, 36, 54); c.closePath(); }, top: 44, mouth: [51, 26, 34], label: [51, 52] },
  };

  // ---------- tampas ----------
  const CAP = {
    cork(c, x, y, w) { poly(c, [x - w / 2 + 2, y - 12, x + w / 2 - 2, y - 12, x + w / 2 - 4, y + 2, x - w / 2 + 4, y + 2]); ink(c, '#b98a52', 3.4); },
    gold(c, x, y, w) { rrect(c, x - w / 2 + 1, y - 9, w - 2, 10, 3); ink(c, '#e8b84a', 3.4); ell(c, x, y - 13, 6, 5); ink(c, '#f4d270', 3); },
    silver(c, x, y, w) { rrect(c, x - w / 2 + 1, y - 8, w - 2, 9, 3); ink(c, '#c9d4dc', 3.4); poly(c, [x - 5, y - 8, x, y - 19, x + 5, y - 8]); ink(c, '#eef4f8', 3); },
    wax(c, x, y, w) { rrect(c, x - w / 2, y - 12, w, 13, 5); ink(c, '#8a2a3a', 3.4); line(c, [x - w / 2 - 3, y + 6, x + w / 2 + 3, y + 6], 6); line(c, [x - w / 2 - 3, y + 6, x + w / 2 + 3, y + 6], 3, '#e8b84a'); },
    gem(c, x, y, w) { rrect(c, x - w / 2 + 1, y - 7, w - 2, 8, 2); ink(c, '#8a94a8', 3.2); poly(c, [x - 8, y - 12, x, y - 21, x + 8, y - 12, x, y - 6]); ink(c, '#bfe0ff', 3); },
    stone(c, x, y, w) { poly(c, [x - w / 2 + 1, y + 1, x - w / 2 - 1, y - 8, x - 3, y - 14, x + w / 2, y - 9, x + w / 2 - 1, y + 1]); ink(c, '#a8a090', 3.4); },
    bone(c, x, y, w) { rrect(c, x - w / 2 - 2, y - 7, w + 4, 8, 4); ink(c, '#e8dcc0', 3.2); for (const s of [-1, 1]) { ell(c, x + s * (w / 2 + 1), y - 7, 4.5, 4.5); ink(c, '#e8dcc0', 2.8); } },
    leaf(c, x, y, w) { CAP.cork(c, x, y, w); c.beginPath(); c.moveTo(x + 2, y - 10); c.quadraticCurveTo(x + 14, y - 26, x + 28, y - 18); c.quadraticCurveTo(x + 16, y - 6, x + 2, y - 10); c.closePath(); ink(c, '#6ab04a', 3); },
  };

  // ---------- emblemas (centro 0,0; cabem em um círculo de raio ~10) ----------
  const EMB = {
    heart(c, col) { c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-13, 0, -9, -11, 0, -4); c.bezierCurveTo(9, -11, 13, 0, 0, 9); c.closePath(); c.fillStyle = col; c.fill(); },
    sword(c, col) { poly(c, [-2.6, 3, -2.6, -7, 0, -11, 2.6, -7, 2.6, 3]); c.fillStyle = col; c.fill(); poly(c, [-8, 3, 8, 3, 8, 6, -8, 6]); c.fill(); poly(c, [-2, 6, 2, 6, 2, 11, -2, 11]); c.fill(); },
    swirl(c, col) { c.lineWidth = 3.2; c.strokeStyle = col; for (const [y, w, t] of [[-6, 9, -1], [1, 11, 1], [8, 7, 1]]) { c.beginPath(); c.moveTo(-10, y); c.lineTo(w - 4, y); c.arc(w - 4, y + t * 3, 3, t < 0 ? Math.PI / 2 : -Math.PI / 2, t < 0 ? -Math.PI : Math.PI, t < 0); c.stroke(); } },
    shield(c, col) { poly(c, [-9, -8, 0, -11, 9, -8, 7, 4, 0, 11, -7, 4]); c.fillStyle = col; c.fill(); },
    star(c, col) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.6 : 11; p.push(Math.cos(a) * r, Math.sin(a) * r); } poly(c, p); c.fillStyle = col; c.fill(); },
    down(c, col) { poly(c, [-4, -10, 4, -10, 4, 0, 10, 0, 0, 11, -10, 0, -4, 0]); c.fillStyle = col; c.fill(); },
    skull(c, col) { ell(c, 0, -2, 9, 8.4); c.fillStyle = col; c.fill(); c.fillRect(-5, 4, 10, 6); c.save(); c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { ell(c, s * 3.6, -2, 2.6, 2.8); c.fill(); } c.fillRect(-1.6, 5, 1.2, 5); c.fillRect(1.4, 5, 1.2, 5); c.restore(); },
    fang(c, col) { c.beginPath(); c.moveTo(-8, -10); c.quadraticCurveTo(9, -10, 8, -2); c.quadraticCurveTo(6, 6, -3, 11); c.quadraticCurveTo(1, 0, -8, -10); c.closePath(); c.fillStyle = col; c.fill(); },
    leaf(c, col) { c.beginPath(); c.moveTo(-9, 9); c.quadraticCurveTo(-11, -9, 10, -10); c.quadraticCurveTo(9, 9, -9, 9); c.closePath(); c.fillStyle = col; c.fill(); },
    sun(c, col) { ell(c, 0, 0, 5.4, 5.4); c.fillStyle = col; c.fill(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(c, [Math.cos(a) * 7.5, Math.sin(a) * 7.5, Math.cos(a) * 11.5, Math.sin(a) * 11.5], 2.6, col); } },
    bat(c, col) { poly(c, [0, -4, 3, -8, 4, -3, 12, -7, 11, 3, 7, 1, 5, 6, 2, 3, 0, 8, -2, 3, -5, 6, -7, 1, -11, 3, -12, -7, -4, -3, -3, -8]); c.fillStyle = col; c.fill(); },
  };

  // ---------- as poções ----------
  const P = {
    pot_hp_s: { shape: 'tall', liq: '#d8414a', cap: 'cork', emb: 'heart', size: 0.84 },
    pot_hp_m: { shape: 'round', liq: '#d8414a', cap: 'cork', emb: 'heart' },
    pot_hp_l: { shape: 'big', liq: '#d8414a', cap: 'wax', emb: 'heart' },
    elx_forca: { shape: 'drop', liq: '#e8702c', cap: 'gold', emb: 'sword' },
    elx_vento: { shape: 'tall', liq: '#54c4dc', cap: 'silver', emb: 'swirl' },
    elx_pedra: { shape: 'square', liq: '#c89a46', cap: 'stone', emb: 'shield' },
    po_atordoa: { pouch: '#8a5cb4', emb: 'star' },
    po_enfraquece: { pouch: '#5f8a4c', emb: 'down' },
    frasco_veneno: { shape: 'cone', liq: '#7cc83c', cap: 'cork', emb: 'skull', bubbles: 1 },
    pot_vigor: { shape: 'horn', liq: '#d4562e', cap: 'gold', emb: 'fang' },
    pot_pura: { shape: 'drop', liq: '#8fe0c8', cap: 'leaf', emb: 'leaf' },
    elx_pedra_forte: { shape: 'hex', liq: '#6f98e4', cap: 'gem', emb: 'shield', sparks: 1 },
    elx_luz: { shape: 'round', liq: '#ffd85a', cap: 'gem', emb: 'sun', glow: '#fff0a0' },
    frasco_solar: { orb: '#ff8a2a', emb: 'sun', glow: '#ffb050' },
    frasco_cova: { jar: '#8c9a58', emb: 'skull' },
    pot_essencia: { shape: 'heart', liq: '#a01c38', cap: 'bone', emb: 'bat', wings: 1, glow: '#ff5a70' },
    pot_seiva: { shape: 'big', liq: '#d8b42c', cap: 'leaf', emb: 'leaf', vine: 1, glow: '#ffe070' },
  };

  function halo(c, col, x, y, r) { const gr = c.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.globalAlpha = 0.55; c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  // o emblema passa por uma tela à parte: o vazado da caveira não pode furar o frasco por baixo
  const STAMPS = new Map();
  function emblem(c, name, x, y, col, s = 1) {
    const key = name + col; let cv = STAMPS.get(key);
    if (!cv) { cv = AoB.canvas(96, 96); const e = cv.getContext('2d'); e.translate(48, 48); e.scale(3.6, 3.6); e.lineCap = 'round'; EMB[name](e, col); STAMPS.set(key, cv); }
    c.drawImage(cv, x - 13.3 * s, y - 13.3 * s, 26.6 * s, 26.6 * s);
  }
  function label(c, name, x, y) { ell(c, x, y, 13.5, 13.5); ink(c, '#f2e6c6', 3); emblem(c, name, x, y, '#4a2a1a', 0.86); }

  function glass(c, d) {
    const S = SHAPE[d.shape], [mx, my, mw] = S.mouth, [lx, ly] = S.label;
    if (d.wings) for (const s of [-1, 1]) { poly(c, [50 + s * 26, 46, 50 + s * 49, 30, 50 + s * 45, 46, 50 + s * 50, 52, 50 + s * 40, 54, 50 + s * 43, 66, 50 + s * 28, 60]); ink(c, '#3a1a2a', 3.6); }
    S.path(c); c.fillStyle = 'rgba(214,234,240,.55)'; c.fill();
    c.save(); S.path(c); c.clip();
    c.fillStyle = d.liq; c.fillRect(0, S.top, 100, 100 - S.top);
    c.fillStyle = tone(d.liq, -0.24); c.fillRect(58, S.top, 42, 100 - S.top); c.fillRect(0, 84, 100, 16);
    ell(c, 50, S.top, 42, 5); c.fillStyle = tone(d.liq, 0.42); c.fill();
    if (d.bubbles) for (const [bx, by, br] of [[34, 80, 4], [62, 68, 3], [68, 84, 2.4], [44, 62, 2]]) { ell(c, bx, by, br, br); c.fillStyle = tone(d.liq, 0.55); c.fill(); }
    if (d.sparks) { glint(c, 34, 62, 6); glint(c, 66, 80, 4.5); }
    c.restore();
    // o reflexo do vidro, do lado da luz
    c.save(); S.path(c); c.clip(); c.lineCap = 'round'; c.globalAlpha = 0.6; line(c, [31, 54, 30, 70, 34, 80], 6.5, '#fff'); c.globalAlpha = 0.85; ell(c, 34, 46, 3, 3.6, 0.5); c.fillStyle = '#fff'; c.fill(); c.restore();
    S.path(c); ink(c, null);
    if (d.vine) { c.beginPath(); c.moveTo(20, 56); c.bezierCurveTo(36, 72, 56, 34, 80, 52); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#4e8a38'; c.stroke();
      for (const [vx, vy, a] of [[30, 66, 0.9], [66, 44, -0.7]]) { ell(c, vx, vy, 7, 4, a); ink(c, '#7cbc50', 2.6); } }
    rrect(c, mx - mw / 2 - 3, my - 2, mw + 6, 7, 3); ink(c, '#cfe2ea', 3.4);
    CAP[d.cap](c, mx, my - 2, mw);
    label(c, d.emb, lx, ly);
  }
  function pouch(c, d) {
    const col = d.pouch;
    const body = () => { c.beginPath(); c.moveTo(37, 34); c.bezierCurveTo(20, 46, 12, 70, 20, 83); c.bezierCurveTo(28, 95, 72, 95, 80, 83); c.bezierCurveTo(88, 70, 80, 46, 63, 34); c.closePath(); };
    poly(c, [38, 35, 27, 17, 40, 23, 50, 11, 60, 23, 73, 17, 62, 35]); ink(c, tone(col, 0.18));
    body(); ink(c, col, 0); c.save(); body(); c.clip(); c.fillStyle = tone(col, -0.24); c.fillRect(60, 30, 40, 70); c.fillRect(0, 84, 100, 16); c.globalAlpha = 0.35; line(c, [28, 56, 26, 72, 32, 82], 6.5, '#fff'); c.restore(); body(); ink(c, null);
    for (const [w, k] of [[9, INK], [4.4, '#e8c060']]) { line(c, [35, 35, 50, 39, 65, 35], w, k); line(c, [58, 38, 64, 52], w, k); }
    ell(c, 50, 66, 15, 15); ink(c, tone(col, -0.34), 3); emblem(c, d.emb, 50, 66, '#f6ecd0', 0.95);
    for (const [px, py, s] of [[17, 40, 5], [84, 44, 4], [79, 26, 3]]) glint(c, px, py, s, tone(col, 0.5));
  }
  function orb(c, d) {
    for (const s of [-1, 0, 1]) { poly(c, [50 + s * 18, 78, 50 + s * 30 - 5, 95, 50 + s * 30 + 5, 95]); ink(c, '#a8782c', 3.2); }
    ell(c, 50, 56, 31, 31); c.fillStyle = d.orb; c.fill();
    c.save(); ell(c, 50, 56, 31, 31); c.clip(); ell(c, 62, 68, 30, 30); c.fillStyle = tone(d.orb, -0.26); c.fill(); ell(c, 46, 52, 20, 20); c.fillStyle = '#ffd24a'; c.fill(); c.globalAlpha = 0.75; ell(c, 36, 42, 8, 11, 0.7); c.fillStyle = '#fff'; c.fill(); c.restore();
    ell(c, 50, 56, 31, 31); ink(c, null);
    for (const [w, k] of [[10, INK], [5, '#e8b84a']]) { c.beginPath(); c.ellipse(50, 60, 31, 9, 0, 0.12, Math.PI - 0.12); c.lineWidth = w; c.strokeStyle = k; c.stroke(); }
    rrect(c, 41, 18, 18, 10, 3); ink(c, '#e8b84a', 3.4); ell(c, 50, 13, 6, 6); ink(c, '#f4d270', 3);
    label(c, d.emb, 50, 58);
  }
  function jar(c, d) {
    const col = d.jar, body = () => poly(c, [27, 34, 73, 34, 79, 43, 79, 86, 72, 93, 28, 93, 21, 86, 21, 43]);
    body(); c.fillStyle = 'rgba(214,234,240,.55)'; c.fill();
    c.save(); body(); c.clip(); c.fillStyle = col; c.fillRect(0, 50, 100, 50); c.fillStyle = tone(col, -0.26); c.fillRect(60, 50, 40, 50); ell(c, 50, 50, 34, 5); c.fillStyle = tone(col, 0.34); c.fill();
    // um ossinho boiando e a fumaça verde
    line(c, [30, 80, 46, 72], 6, '#efe6d0'); for (const [bx, by] of [[28, 79], [30, 83], [47, 70], [49, 74]]) { ell(c, bx, by, 3, 3); c.fillStyle = '#efe6d0'; c.fill(); }
    c.globalAlpha = 0.55; line(c, [31, 46, 30, 64, 33, 74], 6, '#fff'); c.restore();
    body(); ink(c, null);
    rrect(c, 24, 25, 52, 11, 4); ink(c, '#8a6238'); ell(c, 50, 19, 13, 11); ink(c, '#e8dcc0', 3.4); for (const s of [-1, 1]) { ell(c, 50 + s * 5, 19, 3, 3.4); c.fillStyle = INK; c.fill(); }
    label(c, d.emb, 62, 71);
  }
  function potion(c, id) {
    const d = P[id];
    if (d.glow) halo(c, d.glow, 50, 58, 49);
    const k = d.size || 1; c.save(); if (k !== 1) { c.translate(50, 94); c.scale(k, k); c.translate(-50, -94); }
    if (d.pouch) pouch(c, d); else if (d.orb) orb(c, d); else if (d.jar) jar(c, d); else glass(c, d);
    c.restore();
  }

  // ---------- ingredientes ----------
  // cada cogumelo tem um chapéu de formato próprio, não só a cor
  function shroomCap(c, kind, col) {
    const stem = (x, y, w, h) => { poly(c, [x - w / 2 - 2, y, x - w / 2 + 2, y - h, x + w / 2 - 2, y - h, x + w / 2 + 3, y]); ink(c, '#efe6d0', 3.6); };
    const dot = (x, y, r) => { ell(c, x, y, r, r * 0.75); c.fillStyle = 'rgba(255,248,240,.85)'; c.fill(); };
    const cap = path => { path(); c.fillStyle = col; c.fill(); c.save(); path(); c.clip(); c.fillStyle = tone(col, -0.24); c.fillRect(56, 0, 44, 100); ell(c, 34, 32, 13, 7, -0.5); c.fillStyle = tone(col, 0.35); c.fill(); c.restore(); path(); ink(c, null); };
    const dome = (x, y, rx, ry) => cap(() => { c.beginPath(); c.moveTo(x - rx, y); c.bezierCurveTo(x - rx, y - ry * 1.3, x + rx, y - ry * 1.3, x + rx, y); c.quadraticCurveTo(x, y + 9, x - rx, y); c.closePath(); });
    if (kind === 'rubro') { stem(50, 92, 22, 38); dome(50, 56, 38, 36); dot(36, 40, 5.5); dot(56, 30, 4.5); dot(68, 46, 5); }
    else if (kind === 'anil') { stem(50, 92, 16, 40); cap(() => { c.beginPath(); c.moveTo(22, 62); c.bezierCurveTo(34, 50, 40, 14, 50, 10); c.bezierCurveTo(60, 14, 66, 50, 78, 62); c.quadraticCurveTo(50, 72, 22, 62); c.closePath(); }); dot(46, 30, 3.5); dot(56, 48, 4); }
    else if (kind === 'ouro') { stem(50, 92, 24, 32); cap(() => { c.beginPath(); c.moveTo(8, 56); c.quadraticCurveTo(20, 34, 50, 40); c.quadraticCurveTo(80, 34, 92, 56); c.quadraticCurveTo(50, 74, 8, 56); c.closePath(); }); glint(c, 34, 50, 6); glint(c, 70, 52, 4); }
    else if (kind === 'violeta') { stem(50, 92, 18, 36); cap(() => { c.beginPath(); c.moveTo(20, 64); c.bezierCurveTo(20, 14, 80, 14, 80, 64); c.lineTo(70, 58); c.lineTo(60, 66); c.lineTo(50, 58); c.lineTo(40, 66); c.lineTo(30, 58); c.closePath(); }); dot(40, 34, 4); dot(60, 42, 3.4); }
    else if (kind === 'musgo') { stem(66, 92, 14, 26); dome(68, 68, 22, 20); stem(36, 92, 18, 42); dome(36, 52, 27, 28); dot(28, 38, 4); dot(44, 44, 3); dot(70, 58, 3); }
    else { stem(50, 92, 20, 40); dome(50, 56, 32, 40); for (const s of [-1, 1]) { ell(c, 50 + s * 11, 40, 6, 7); c.fillStyle = '#4a3a30'; c.fill(); } poly(c, [50, 46, 46, 53, 54, 53]); c.fill(); }
  }
  const M = {
    cog_rubro: c => shroomCap(c, 'rubro', '#d8443c'),
    cog_anil: c => shroomCap(c, 'anil', '#4a6ae0'),
    cog_ouro: c => shroomCap(c, 'ouro', '#e8c04a'),
    cog_violeta: c => shroomCap(c, 'violeta', '#9a4ad8'),
    cog_musgo: c => shroomCap(c, 'musgo', '#5aac48'),
    cog_osso: c => shroomCap(c, 'osso', '#e4dac2'),
    po_fada(c) {      // um vidrinho de pó que brilha (não um saquinho: esses são os pós de arremesso)
      halo(c, '#e8c0ff', 50, 58, 50); const body = () => rrect(c, 33, 30, 34, 62, 13);
      body(); c.fillStyle = 'rgba(226,240,246,.7)'; c.fill(); c.save(); body(); c.clip();
      c.beginPath(); c.moveTo(30, 58); c.quadraticCurveTo(42, 48, 52, 56); c.quadraticCurveTo(62, 62, 70, 52); c.lineTo(70, 96); c.lineTo(30, 96); c.closePath(); c.fillStyle = '#c884f4'; c.fill();
      c.fillStyle = 'rgba(90,30,130,.25)'; c.fillRect(56, 40, 16, 56); for (const [x, y, s] of [[42, 70, 6], [57, 80, 5], [47, 86, 3], [60, 64, 3.5]]) glint(c, x, y, s); c.globalAlpha = 0.8; line(c, [40, 40, 40, 70], 5, '#fff'); c.restore();
      body(); ink(c, null); rrect(c, 36, 24, 28, 8, 3); ink(c, '#cfe2ea', 3.2); CAP.cork(c, 50, 24, 24);
      for (const [x, y, s] of [[18, 40, 8], [82, 30, 10], [83, 70, 6], [17, 76, 5]]) glint(c, x, y, s, '#f6e0ff');
    },
    ferro_estrela(c) { poly(c, [16, 76, 24, 42, 44, 24, 70, 30, 86, 56, 76, 84, 40, 90]); ink(c, '#7c92b4'); poly(c, [44, 24, 52, 52, 24, 42]); c.fillStyle = '#a8c0e4'; c.fill(); poly(c, [52, 52, 86, 56, 76, 84]); c.fillStyle = '#5a6c90'; c.fill(); line(c, [24, 42, 52, 52, 44, 24], 2.6); line(c, [52, 52, 86, 56], 2.6); line(c, [52, 52, 76, 84], 2.6); poly(c, [16, 76, 24, 42, 44, 24, 70, 30, 86, 56, 76, 84, 40, 90]); ink(c, null); glint(c, 38, 40, 10); glint(c, 70, 68, 6); },
    cinza_solar(c) { halo(c, '#ffb050', 50, 56, 48); c.beginPath(); c.moveTo(12, 86); c.quadraticCurveTo(36, 36, 50, 46); c.quadraticCurveTo(68, 30, 88, 86); c.quadraticCurveTo(50, 96, 12, 86); c.closePath(); ink(c, '#b0583a'); for (const [x, y, r, k] of [[36, 70, 6, '#ffb040'], [56, 62, 8, '#ff7a2a'], [68, 80, 5, '#ffd060'], [46, 82, 4, '#ffd060']]) { ell(c, x, y, r, r * 0.8); c.fillStyle = k; c.fill(); } glint(c, 34, 32, 8, '#ffd060'); glint(c, 66, 22, 6, '#ffb040'); glint(c, 76, 46, 4, '#ffd060'); },
    terra_cova(c) { line(c, [62, 62, 80, 26], 13); line(c, [62, 62, 80, 26], 7, '#e8dcc0'); for (const [x, y] of [[76, 22], [86, 27]]) { ell(c, x, y, 6.5, 6.5); ink(c, '#e8dcc0', 3); } c.beginPath(); c.moveTo(10, 86); c.quadraticCurveTo(22, 46, 50, 48); c.quadraticCurveTo(80, 46, 90, 86); c.quadraticCurveTo(50, 96, 10, 86); c.closePath(); ink(c, '#6a5236'); for (const [x, y, r] of [[30, 72, 6], [52, 62, 4], [68, 76, 7], [46, 82, 4]]) { ell(c, x, y, r, r * 0.7); c.fillStyle = '#8a7048'; c.fill(); } },
    presa(c) { c.beginPath(); c.moveTo(26, 24); c.quadraticCurveTo(72, 14, 76, 34); c.bezierCurveTo(76, 62, 52, 84, 24, 94); c.bezierCurveTo(44, 68, 44, 46, 26, 24); c.closePath(); ink(c, '#efe4c6'); c.save(); c.clip(); ell(c, 74, 52, 14, 40, 0.3); c.fillStyle = '#cbbd98'; c.fill(); c.restore(); c.beginPath(); c.moveTo(24, 26); c.quadraticCurveTo(50, 6, 78, 32); c.quadraticCurveTo(52, 30, 24, 26); c.closePath(); ink(c, '#8a6a4a'); },
    seiva(c) { halo(c, '#ffd860', 46, 62, 46); c.beginPath(); c.moveTo(46, 14); c.bezierCurveTo(58, 36, 74, 50, 74, 66); c.bezierCurveTo(74, 98, 18, 98, 18, 66); c.bezierCurveTo(18, 50, 34, 36, 46, 14); c.closePath(); ink(c, '#e0a82c'); ell(c, 34, 64, 6, 12, 0.35); c.fillStyle = '#fff0b0'; c.fill(); c.beginPath(); c.moveTo(56, 34); c.quadraticCurveTo(66, 8, 92, 14); c.quadraticCurveTo(84, 40, 56, 34); c.closePath(); ink(c, '#6ab04a'); line(c, [60, 32, 82, 20], 2.4); },
    ess_vamp(c) { for (const s of [-1, 1]) { poly(c, [50 + s * 16, 54, 50 + s * 46, 28, 50 + s * 41, 50, 50 + s * 47, 58, 50 + s * 34, 60, 50 + s * 36, 74, 50 + s * 20, 68]); ink(c, '#4a2038', 3.6); } c.beginPath(); c.moveTo(50, 16); c.bezierCurveTo(60, 36, 74, 50, 74, 66); c.bezierCurveTo(74, 98, 26, 98, 26, 66); c.bezierCurveTo(26, 50, 40, 36, 50, 16); c.closePath(); ink(c, '#b01c38'); ell(c, 40, 64, 5, 11, 0.35); c.fillStyle = '#ff9aaa'; c.fill(); },
    lagrima(c) { halo(c, '#fff4b0', 50, 58, 50); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4; line(c, [50 + Math.cos(a) * 36, 60 + Math.sin(a) * 36, 50 + Math.cos(a) * 46, 60 + Math.sin(a) * 46], 4, '#fff0a0'); } c.beginPath(); c.moveTo(50, 18); c.bezierCurveTo(58, 38, 70, 50, 70, 64); c.bezierCurveTo(70, 92, 30, 92, 30, 64); c.bezierCurveTo(30, 50, 42, 38, 50, 18); c.closePath(); ink(c, '#fdf0b8'); ell(c, 42, 64, 4.4, 10, 0.35); c.fillStyle = '#fff'; c.fill(); },
  };

  const has = id => !!(P[id] || M[id]);
  /** Desenha a peça com o canto de cima em (x, y), num quadrado de lado `size`. */
  function draw(c, id, x, y, size) {
    if (!has(id)) return;
    c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.lineJoin = 'round'; c.lineCap = 'round';
    if (P[id]) potion(c, id); else M[id](c);
    c.restore();
  }
  const URLS = new Map();
  /** URL da imagem da peça para um <img> de px CSS (a imagem tem px × a densidade da tela). */
  function url(id, px) {
    if (!has(id) || !g.document) return null;
    const key = id + '@' + px; if (URLS.has(key)) return URLS.get(key);
    let u = null;
    try { const N = Math.round(px * Math.min(3, Math.max(2, g.devicePixelRatio || 1))), cv = document.createElement('canvas'); cv.width = cv.height = N; draw(cv.getContext('2d'), id, 0, 0, N); u = cv.toDataURL('image/png'); } catch (e) { u = null; }
    URLS.set(key, u); return u;
  }
  R.Potions = { has, draw, url, ids: () => Object.keys(P), mats: () => Object.keys(M) };
})(typeof window !== 'undefined' ? window : globalThis);
