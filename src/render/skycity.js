/* A cidade do Céu — desenho do lugar (regra: src/game/grace.js e coliseum.js; cena: src/scenes/skycity.js).
 * O pedido foi "a cidade mais bonita do jogo até agora". Cinco planos, do fundo para a frente:
 *   céu e sol com anéis de luz → palácio em degraus com cascatas e jardins suspensos → a outra margem (torres, pontes, árvores em flor)
 *   → o canal, que reflete a margem → a rua de mármore com as casas onde se entra → canteiros na frente.
 * Como no resto do Céu (src/render/heaven.js), degradê e borrão são pintados UMA vez por plano; por quadro só há carimbos. O que se
 * mexe são carimbos também: água que cai, brilho no canal, pombas, pétalas, a gôndola e as bandeiras. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, A = R.AngelArt, HA = R.HeavenArt, { P, fs2, clipped, lin, rad, light, feather, GOLD } = A, INK = R.INK || '#1a120c', TAU = 6.283185;
  const H0 = 540, W = 4400, WALK = 462, BACK = 424, FRONT = 498, WATER = 350;
  // onde fica cada lugar da rua (a cena usa os mesmos números)
  const AT = { gate: 250, fountain: 860, shop: 1480, house: 2090, colis: 2960, stable: 3560, view: 4060 };
  const rngOf = seed => { const s = AoB.makeRng(seed); return () => s.next(); };
  // três distâncias, três tintas: longe tudo clareia e puxa para o lilás da aurora
  const FAR = { ink: '#a08cba', lw: 1, wall: '#fbe9df', sh: '#e2cbdc', gold: '#f5d59c', gsh: '#dcb188', roof: '#bccdf0', rsh: '#a2b5df', win: '#fff0c4', leaf: '#b4cfb0', lsh: '#98b8a4', bloom: '#f6cfdd' };
  const MID = { ink: '#6a5688', lw: 1.4, wall: '#fbefe4', sh: '#d3bfd8', gold: '#f0c674', gsh: '#c59552', roof: '#93b2e4', rsh: '#7693cc', win: '#ffdf98', leaf: '#8dbb83', lsh: '#669a74', bloom: '#f4b4cb' };
  const NEAR = { ink: INK, lw: 2.3, wall: '#fdf5ea', sh: '#cdbcd4', gold: GOLD, gsh: '#b98434', roof: '#6f97da', rsh: '#5478bd', win: '#ffd886', leaf: '#6fa766', lsh: '#487d56', bloom: '#f19bb8' };
  const rect = (x, y, w, h) => { const p = P(); p.rect(x, y, w, h); return p; };
  const arch = (x, base, w, h) => P(`M${x - w / 2},${base} L${x - w / 2},${base - h + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w / 2},${base - h + w / 2} L${x + w / 2},${base} Z`);

  // ---------- peças de arquitetura ----------
  function block(c, T, x, base, w, h, o = {}) {            // parede com sombra à esquerda e cornija dourada
    const p = rect(x - w / 2, base - h, w, h); fs2(c, p, T.wall, T.lw, T.ink); c.fillStyle = T.sh; c.fillRect(x - w / 2 + T.lw / 2, base - h, w * (o.sh || 0.2), h);
    if (!o.bare) { const k = o.rim || 5; fs2(c, rect(x - w / 2 - k * 0.8, base - h - k, w + k * 1.6, k * 1.5), T.gold, T.lw * 0.9, T.ink); }
  }
  function windows(c, T, x, base, w, h, nx, ny, ww, wh) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) fs2(c, arch(x + ((i + 0.5) / nx - 0.5) * w, base - h * (j + 0.28) / ny, ww, wh), T.win, T.lw * 0.7, T.ink);
  }
  function dome(c, T, x, y, r, o = {}) {                   // cúpula em gota, com gomos e luz do lado do sol
    const k = o.tall || 1.12, d = P(`M${x - r},${y} C${x - r * 1.12},${y - r * 0.72 * k} ${x - r * 0.34},${y - r * 0.98 * k} ${x},${y - r * 1.34 * k} C${x + r * 0.34},${y - r * 0.98 * k} ${x + r * 1.12},${y - r * 0.72 * k} ${x + r},${y} Z`), top = y - r * 1.34 * k, main = o.gold ? T.gold : T.roof, sh = o.gold ? T.gsh : T.rsh;
    fs2(c, d, main, T.lw, T.ink);
    clipped(c, d, () => { c.fillStyle = sh; c.beginPath(); c.moveTo(x - r * 1.2, y); c.quadraticCurveTo(x - r * 0.5, y - r * 0.7 * k, x, top); c.lineTo(x - r * 1.3, top); c.fill(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = Math.max(1, r * 0.07); c.beginPath(); c.moveTo(x + r * 0.62, y); c.quadraticCurveTo(x + r * 0.66, y - r * 0.62 * k, x + r * 0.1, top + r * 0.2); c.stroke();
      c.strokeStyle = T.ink; c.globalAlpha = 0.3; c.lineWidth = T.lw * 0.7; for (const q of [-0.45, 0.02, 0.42]) { c.beginPath(); c.moveTo(x + r * q, y); c.quadraticCurveTo(x + r * q * 1.1, y - r * 0.7 * k, x, top); c.stroke(); } c.globalAlpha = 1; });
    fs2(c, rect(x - r * 1.06, y - 2, r * 2.12, Math.max(3, r * 0.12)), T.gold, T.lw * 0.8, T.ink);
    c.lineWidth = Math.max(1.2, T.lw); c.strokeStyle = T.ink; c.beginPath(); c.moveTo(x, top); c.lineTo(x, top - r * 0.42); c.stroke(); const b = P(); b.arc(x, top - r * 0.44, Math.max(1.8, r * 0.09), 0, TAU); fs2(c, b, T.gold, T.lw * 0.7, T.ink); light(c, x, top - r * 0.44, Math.max(6, r * 0.4), '255,240,190', 0.5);
  }
  function spire(c, T, x, y, w, h) {
    const s = P(`M${x - w / 2 - 2},${y} Q${x - w * 0.12},${y - h * 0.42} ${x},${y - h} Q${x + w * 0.12},${y - h * 0.42} ${x + w / 2 + 2},${y} Z`); fs2(c, s, T.roof, T.lw, T.ink); clipped(c, s, () => { c.fillStyle = T.rsh; c.fillRect(x - w, y - h, w, h); });
    light(c, x, y - h, Math.max(5, w * 0.3), '255,240,190', 0.55); const b = P(); b.arc(x, y - h, Math.max(1.6, w * 0.07), 0, TAU); fs2(c, b, T.gold, T.lw * 0.7, T.ink);
  }
  function tower(c, T, x, base, w, h, cap, gold) {
    block(c, T, x, base, w, h, { sh: 0.32, rim: Math.max(3, w * 0.12) }); const n = Math.max(1, Math.round(h / (w * 1.15))); windows(c, T, x + w * 0.1, base, w * 0.5, h, 1, n, w * 0.24, w * 0.46);
    if (cap === 'dome') dome(c, T, x, base - h - w * 0.12, w * 0.5, { gold, tall: 1.2 }); else if (cap === 'spire') spire(c, T, x, base - h - w * 0.12, w, w * 2.1); else vines(c, T, x - w / 2, x + w / 2, base - h - w * 0.1, w * 0.5, Math.round(x));
  }
  /** Arcada: n arcos abertos (o fundo aparece por dentro) sob um pano de parede. */
  function arcade(c, T, x0, x1, top, base, n, o = {}) {
    const w = (x1 - x0) / n, p = new Path2D(); p.rect(x0, top, x1 - x0, base - top); for (let i = 0; i < n; i++) { const ax = x0 + (i + 0.5) * w, aw = w * 0.68, ah = (base - top) * (o.ah || 0.72); p.addPath(arch(ax, base + 1, aw, ah)); }
    if (o.fill) for (let i = 0; i < n; i++) { c.fillStyle = o.fill; c.fill(arch(x0 + (i + 0.5) * w, base + 1, w * 0.68, (base - top) * (o.ah || 0.72))); }
    c.fillStyle = T.wall; c.fill(p, 'evenodd'); c.save(); c.clip(p, 'evenodd'); c.fillStyle = T.sh; for (let i = 0; i <= n; i++) c.fillRect(x0 + i * w - w * 0.16, top, w * 0.13, base - top); c.restore(); c.lineWidth = T.lw; c.strokeStyle = T.ink; c.lineJoin = 'round'; c.stroke(p);
    fs2(c, rect(x0 - 3, top - 5, x1 - x0 + 6, 7), T.gold, T.lw * 0.9, T.ink);
  }
  function gable(c, T, x, y, w, h) { const p = P(`M${x - w / 2 - 6},${y} L${x},${y - h} L${x + w / 2 + 6},${y} Z`); fs2(c, p, T.wall, T.lw, T.ink); clipped(c, p, () => { c.fillStyle = T.sh; c.fillRect(x - w, y - h, w, h); }); c.lineWidth = Math.max(2, h * 0.13); c.strokeStyle = T.gold; c.beginPath(); c.moveTo(x - w / 2 - 4, y - 1); c.lineTo(x, y - h + 2); c.lineTo(x + w / 2 + 4, y - 1); c.stroke(); const s = P(); s.arc(x, y - h * 0.36, h * 0.2, 0, TAU); fs2(c, s, T.gold, T.lw * 0.8, T.ink); }

  /** Estátua: o mesmo anjo do jogo pintado à parte e coberto de mármore, para não ser um boneco colorido parado. */
  function statue(c, kind, x, base, s) {
    const q = 2 * s, cv = AoB.canvas(Math.ceil(340 * q), Math.ceil(300 * q)), k = cv.getContext('2d'); k.scale(q, q); k.translate(170, 280); A.pair(k, 10, -134, 0.86, 'branca', kind === 'taca' ? 0.7 : 0.35);
    A.hair(k, '#f4ead8', '#c9b8c4', 1); A.feet(k); A.robe(k, '#e8dcd8'); if (kind === 'espada') A.armor(k); A.collar(k); if (kind === 'espada') { A.pauldron(k, -1); A.pauldron(k, 1); }
    if (kind === 'espada') { A.sword(k, 0, -92, Math.PI / 2, 88); A.sleeve(k, [-17, -138], [-4, -98]); A.sleeve(k, [17, -138], [4, -92]); A.hand(k, -2, -96); A.hand(k, 3, -90); } else { A.sleeve(k, [-17, -138], [-38, -186]); A.hand(k, -39, -190); fs2(k, P('M-54,-212 C-54,-194 -26,-194 -26,-212 Z'), GOLD, 1.8); A.sleeve(k, [17, -138], [20, -98]); A.hand(k, 20, -94); }
    A.head(k, {}); if (kind === 'espada') A.helm(k);
    k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(248,238,236,.62)'; k.fillRect(-170, -280, 340, 300); k.fillStyle = lin(k, -60, 0, 60, 0, [[0, 'rgba(150,124,180,.42)'], [0.55, 'rgba(255,250,236,0)'], [1, 'rgba(255,246,220,.35)']]); k.fillRect(-170, -280, 340, 300);
    c.drawImage(cv, x - 170 * s, base - 280 * s, 340 * s, 300 * s);
  }

  // ---------- verde ----------
  function puff(c, x, y, r, col, hi, ink, lw, seed) {      // copa ou moita: tufos com contorno por fora e luz em cima
    const rnd = rngOf(seed), n = 9, C = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r * (0.62 + rnd() * 0.2); C.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.74, r * (0.4 + rnd() * 0.16)]); } C.push([x, y, r * 0.8]);
    const p = P(); for (const [a, b, q] of C) { p.moveTo(a + q, b); p.arc(a, b, q, 0, TAU); } if (lw) { c.lineWidth = lw * 2; c.strokeStyle = ink; c.stroke(p); } c.fillStyle = col; c.fill(p);
    clipped(c, p, () => { c.fillStyle = hi; for (const [a, b, q] of C) { c.globalAlpha = 0.75; c.beginPath(); c.arc(a + q * 0.12, b - q * 0.3, q * 0.62, 0, TAU); c.fill(); } c.globalAlpha = 1; });
  }
  function vines(c, T, x0, x1, y, drop, seed) {            // jardim suspenso: moita na beira, ramos caindo e flor
    const rnd = rngOf(seed + 7), w = x1 - x0, n = Math.max(3, Math.round(w / (drop * 0.5 + 6)));
    for (let i = 0; i < n * 1.6; i++) { const x = x0 + rnd() * w, l = drop * (0.5 + rnd() * 0.9); c.lineWidth = Math.max(1.4, drop * 0.09); c.lineCap = 'round'; c.strokeStyle = i % 2 ? T.leaf : T.lsh; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (rnd() - 0.5) * 8, y + l * 0.6, x + (rnd() - 0.5) * 6, y + l); c.stroke(); }
    for (let i = 0; i < n; i++) puff(c, x0 + (i + 0.5) / n * w, y - drop * 0.08, drop * 0.3 + w / n * 0.2, T.lsh, T.leaf, T.ink, T.lw * 0.35, seed + i);
    for (let i = 0; i < n * 3; i++) { c.fillStyle = i % 3 ? T.bloom : '#fff4e0'; c.beginPath(); c.arc(x0 + rnd() * w, y - drop * 0.25 + rnd() * drop * 0.9, Math.max(1, drop * 0.075), 0, TAU); c.fill(); }
  }
  function cypress(c, T, x, base, h) { const w = h * 0.2, p = P(`M${x},${base - h} C${x + w * 0.5},${base - h * 0.7} ${x + w * 0.72},${base - h * 0.3} ${x + w * 0.34},${base - h * 0.05} L${x - w * 0.34},${base - h * 0.05} C${x - w * 0.72},${base - h * 0.3} ${x - w * 0.5},${base - h * 0.7} ${x},${base - h} Z`); fs2(c, rect(x - w * 0.12, base - h * 0.07, w * 0.24, h * 0.07), '#7a5a4a', T.lw * 0.8, T.ink); fs2(c, p, T.leaf, T.lw, T.ink); clipped(c, p, () => { c.fillStyle = T.lsh; c.fillRect(x - w, base - h, w * 0.9, h); c.strokeStyle = T.lsh; c.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const y = base - h * (0.2 + i * 0.12); c.beginPath(); c.moveTo(x - 1, y); c.lineTo(x + w * 0.3, y - h * 0.09); c.stroke(); } }); }
  function blossom(c, T, x, base, h, seed, col = [T.bloom, '#ffe3ec', '#c9708f']) {      // árvore em flor: tronco torto, galhos à vista e copa em nuvens
    const q = v => v * h, rnd = rngOf(seed + 99), near = T.ink === INK, edge = near ? '#7a3a58' : T.ink, br = near ? '#7d5648' : '#94756f', limb = (x0, y0, x1, y1, x2, y2, w0, w1) => { const p = new Path2D(); p.moveTo(x + q(x0 - w0), base - q(y0)); p.quadraticCurveTo(x + q(x1 - (w0 + w1) / 2), base - q(y1), x + q(x2 - w1), base - q(y2)); p.lineTo(x + q(x2 + w1), base - q(y2)); p.quadraticCurveTo(x + q(x1 + (w0 + w1) / 2), base - q(y1), x + q(x0 + w0), base - q(y0)); p.closePath(); fs2(c, p, br, T.lw, T.ink); };
    puff(c, x + q(0.02), base - q(0.66), q(0.22), col[2], col[0], edge, T.lw * 0.6, seed + 60);
    limb(-0.01, 0.3, -0.1, 0.44, -0.24, 0.56, 0.026, 0.012); limb(0.01, 0.34, 0.12, 0.42, 0.25, 0.58, 0.024, 0.011); limb(0, 0, -0.055, 0.24, 0.01, 0.6, 0.05, 0.022);
    if (near) { c.strokeStyle = 'rgba(40,20,14,.35)'; c.lineWidth = 1.4; for (const d of [-0.02, 0.012]) { c.beginPath(); c.moveTo(x + q(d), base - 3); c.quadraticCurveTo(x + q(d - 0.05), base - q(0.24), x + q(d), base - q(0.46)); c.stroke(); } }
    for (const [i, [dx, dy, s]] of [[-0.29, 0.56, 0.15], [0.3, 0.58, 0.155], [-0.16, 0.7, 0.18], [0.17, 0.72, 0.185], [-0.02, 0.84, 0.19], [-0.33, 0.68, 0.1], [0.35, 0.7, 0.1], [0.02, 0.62, 0.14]].entries()) { puff(c, x + q(dx), base - q(dy), q(s), col[0], col[1], edge, T.lw * 0.55, seed + i * 5); c.globalAlpha = 0.3; c.fillStyle = col[2]; c.beginPath(); c.ellipse(x + q(dx) - q(s) * 0.12, base - q(dy) + q(s) * 0.62, q(s) * 0.7, q(s) * 0.22, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
    for (let i = 0; i < (near ? 60 : 22); i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()), fx = x + Math.cos(a) * r * q(0.36), fy = base - q(0.7) + Math.sin(a) * r * q(0.2), z = q(0.009) + 0.5; c.fillStyle = i % 3 ? '#fffaf6' : col[2]; if (near) { for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(fx + Math.cos(j * 1.257) * z, fy + Math.sin(j * 1.257) * z, z * 0.8, 0, TAU); c.fill(); } c.fillStyle = '#f0b83c'; c.beginPath(); c.arc(fx, fy, z * 0.55, 0, TAU); c.fill(); } else { c.beginPath(); c.arc(fx, fy, z, 0, TAU); c.fill(); } }
    if (near) for (let i = 0; i < 12; i++) { c.fillStyle = col[i % 2]; c.beginPath(); c.ellipse(x + (rnd() - 0.5) * q(0.8), base - rnd() * 3, 3, 1.3, 0, 0, TAU); c.fill(); }
  }

  /** O céu daqui é sempre o minuto antes do sol cheio: azul claro no alto, rosa no meio, ouro embaixo. */
  function dawn(c, W0, H) {
    const rnd = rngOf(23); c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#6f9be0'], [0.16, '#9bb8ec'], [0.32, '#d6c3ea'], [0.46, '#fccfd0'], [0.6, '#ffe0b4'], [0.78, '#fff0d0'], [1, '#ffe9c8']]); c.fillRect(0, 0, W0, H);
    const cx = W0 / 2, cy = H * 0.36; c.save(); c.filter = 'blur(9px)'; c.translate(cx, cy); for (let i = 0; i < 15; i++) { c.save(); c.rotate(-Math.PI + (i + 0.5) / 15 * Math.PI + (rnd() - 0.5) * 0.1); c.fillStyle = `rgba(255,250,226,${(0.13 + rnd() * 0.12).toFixed(3)})`; const w = 14 + rnd() * 34; c.beginPath(); c.moveTo(0, 0); c.lineTo(W0, -w); c.lineTo(W0, w); c.fill(); c.restore(); } c.restore();
    for (let i = 0; i < 34; i++) { c.globalAlpha = 0.3 + rnd() * 0.5; c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(rnd() * W0, rnd() * H * 0.2, rnd() * 1.2 + 0.4, 0, TAU); c.fill(); } c.globalAlpha = 1;
    light(c, cx, cy, H * 0.62, '255,226,150', 0.5); const d = P(); d.arc(cx, cy, 96, 0, TAU); c.fillStyle = rad(c, cx, cy, 96, [[0, '#ffffff'], [0.7, '#fff6d6'], [1, 'rgba(255,232,170,.55)']]); c.fill(d);
    for (const [r, a, lw, n] of [[124, 0.85, 5, 0], [142, 0.6, 1.6, 48], [206, 0.55, 3, 0], [222, 0.4, 1.4, 72], [300, 0.36, 2.4, 0]]) { c.lineWidth = lw; c.strokeStyle = `rgba(255,250,224,${a})`; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); for (let i = 0; i < n; i++) { const q = i / n * TAU, l = i % 4 ? 5 : 11; c.beginPath(); c.moveTo(cx + Math.cos(q) * r, cy + Math.sin(q) * r); c.lineTo(cx + Math.cos(q) * (r + l), cy + Math.sin(q) * (r + l)); c.stroke(); } }
    // nuvens finas no alto e um mar delas no pé do palácio
    c.save(); c.filter = 'blur(3px)'; for (let i = 0; i < 9; i++) { const x = rnd() * W0, y = H * (0.07 + rnd() * 0.3), w = 150 + rnd() * 260; c.fillStyle = i % 2 ? 'rgba(255,240,236,.5)' : 'rgba(255,214,214,.45)'; c.beginPath(); c.ellipse(x, y, w, 5 + rnd() * 7, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x + w * 0.3, y + 9, w * 0.55, 4 + rnd() * 5, 0, 0, TAU); c.fill(); } c.restore();
    for (const [x, y, w, h, sd] of [[-0.42, 300, 300, 80, 4], [0.44, 292, 330, 86, 8], [-0.3, 344, 400, 90, 12], [0.28, 346, 420, 92, 16], [0, 360, 460, 90, 20], [-0.56, 356, 380, 90, 24], [0.58, 358, 380, 90, 28]]) HA.cloud(c, cx + x * Math.max(W0, 960), y, w, h, '#fff3ee', '#e6bfd0', { hi: 'rgba(255,255,250,.9)', seed: sd });
  }

  // ---------- palácio (longe) ----------
  const PS = 0.76, PY = 344;      // o palácio inteiro cabe na tela, com a agulha da cúpula abaixo do topo
  const falls = [[-330, -96, 0, 26], [330, -96, 0, 26], [-196, -190, -100, 18], [204, -190, -100, 18], [-520, -44, 60, 20], [520, -44, 60, 20]];      // cascatas, em unidades do palácio: x, topo, pé, largura
  function palace(c) {                                     // centro em 0, chão em 0
    const T = FAR;
    for (const [x, w, h, k, gd] of [[-600, 44, 96, 'dome', 1], [606, 40, 116, 'spire'], [-452, 34, 150, 'spire'], [456, 44, 138, 'dome', 1], [-250, 40, 256, 'spire'], [256, 44, 236, 'dome']]) tower(c, T, x, 0, w, h, k, gd);
    for (const [x, w, h] of [[-128, 34, 318], [130, 34, 318]]) tower(c, T, x, 0, w, h, 'spire');
    block(c, T, 0, -180, 250, 74); windows(c, T, 0, -180, 240, 74, 7, 1, 15, 40);
    block(c, T, 0, -250, 186, 30, { rim: 4 }); dome(c, T, 0, -256, 80, { gold: 1, tall: 0.96 }); for (const m of [-1, 1]) dome(c, T, m * 104, -256, 17, { gold: 1 });
    arcade(c, T, -260, 260, -184, -96, 10, { fill: '#ffe9c0' }); vines(c, T, -260, -150, -188, 22, 4); vines(c, T, 150, 260, -188, 22, 9);
    arcade(c, T, -420, 420, -92, 0, 14, { fill: '#fbd9c4' }); vines(c, T, -420, -280, -97, 24, 14); vines(c, T, 280, 420, -97, 24, 19); vines(c, T, -70, 70, -97, 20, 21);
    for (const m of [-1, 1]) { arcade(c, T, m * 520 - 100, m * 520 + 100, -44, 0, 4, { fill: '#fbd9c4' }); vines(c, T, m * 520 - 98, m * 520 + 98, -48, 20, 30 + m); for (const d of [-70, 0, 66]) cypress(c, T, m * 520 + d, -50, 46); }
    for (const x of [-385, -362, 362, 388]) cypress(c, T, x, -100, 52);
    for (const [x, y0, y1, w] of falls) { c.fillStyle = 'rgba(236,247,255,.85)'; c.fillRect(x - w / 2, y0, w, y1 - y0); }
    const big = arch(0, 0, 96, 134); fs2(c, big, rad(c, 0, -50, 110, [[0, '#ffffff'], [0.5, '#fff2c4'], [1, '#f7c878']]), 1.6, T.ink); c.lineWidth = 6; c.strokeStyle = T.gold; c.stroke(arch(0, 4, 110, 146));
  }

  // ---------- a outra margem (meio) ----------
  const TW = 1840, bankFalls = [[414, 226, 18], [1216, 214, 22], [1244, 214, 10]];      // x, topo, largura; o pé é sempre a água
  function bank(c) {
    const T = MID, B = WATER, twin = (x, f) => { for (const d of [-TW, 0, TW]) if (x + d > -240 && x + d < TW + 240) { c.save(); c.translate(x + d, 0); f(); c.restore(); } };
    // atrás: torres e cúpulas mais altas
    for (const [x, w, h, k, gd] of [[70, 40, 150, 'spire'], [236, 54, 176, 'dome', 1], [560, 44, 206, 'spire'], [612, 36, 160, 'spire'], [900, 62, 168, 'dome'], [1090, 40, 130, 'dome', 1], [1376, 50, 214, 'dome', 1], [1560, 38, 158, 'spire'], [1744, 52, 140, 'dome']]) twin(x, () => tower(c, T, 0, B, w, h, k, gd));
    twin(414, () => { arcade(c, T, -110, 110, B - 124, B - 40, 5, { fill: 'rgba(255,236,206,.55)' }); vines(c, T, -108, -30, B - 129, 24, 3); vines(c, T, 30, 108, B - 129, 24, 6); block(c, T, 0, B, 228, 42); });
    twin(150, () => { block(c, T, 0, B, 96, 74); windows(c, T, 0, B, 88, 60, 3, 1, 15, 34); vines(c, T, -48, 48, B - 78, 22, 12); });
    twin(740, () => { block(c, T, 0, B, 150, 70); arcade(c, T, -70, 70, B - 66, B, 5, { fill: '#ffe2ae' }); gable(c, T, 0, B - 76, 156, 40); });
    twin(1000, () => { block(c, T, 0, B, 90, 96); windows(c, T, 0, B, 80, 90, 3, 2, 13, 26); dome(c, T, 0, B - 100, 40, { gold: 1 }); });
    twin(1230, () => { arcade(c, T, -92, 92, B - 136, B - 70, 4, { fill: 'rgba(255,236,206,.55)' }); block(c, T, 0, B, 190, 72); windows(c, T, 0, B, 180, 54, 6, 1, 13, 30); vines(c, T, -92, 92, B - 141, 22, 40); vines(c, T, -94, -30, B - 76, 20, 44); });
    twin(1480, () => { block(c, T, 0, B, 116, 58); windows(c, T, 0, B, 106, 48, 4, 1, 14, 28); vines(c, T, -58, 58, B - 63, 24, 50); });
    twin(1660, () => { block(c, T, 0, B, 104, 92); windows(c, T, 0, B, 96, 86, 3, 2, 14, 26); gable(c, T, 0, B - 97, 104, 30); });
    for (const [x, h, s] of [[312, 104, 5], [842, 96, 22], [1146, 86, 31], [1320, 92, 47], [1586, 100, 58], [1816, 98, 64]]) twin(x, () => blossom(c, T, 0, B, h, s));
    for (const [x, h] of [[24, 92], [204, 70], [286, 84], [508, 104], [524, 78], [660, 96], [676, 72], [948, 86], [1064, 74], [1428, 100], [1444, 78], [1720, 90], [1786, 72]]) twin(x, () => cypress(c, T, 0, B, h));
    // cais: muro baixo com arcos, luzes e escada
    c.fillStyle = lin(c, 0, B - 16, 0, B, [[0, '#fbeee4'], [1, '#c8b4d0']]); c.fillRect(0, B - 16, TW, 16); c.fillStyle = T.gold; c.fillRect(0, B - 19, TW, 4); c.lineWidth = T.lw; c.strokeStyle = T.ink; c.strokeRect(-4, B - 19, TW + 8, 19); c.beginPath(); c.moveTo(0, B - 15); c.lineTo(TW, B - 15); c.stroke();
    for (let x = 23; x < TW; x += 46) { c.fillStyle = 'rgba(110,86,140,.4)'; c.fill(arch(x, B, 16, 11)); } for (let x = 0; x <= TW; x += 230) { const p = P(); p.arc(x, B - 27, 5, 0, TAU); c.fillStyle = T.ink; c.fillRect(x - 1, B - 24, 2, 8); fs2(c, p, '#fff0b8', T.lw, T.ink); light(c, x, B - 27, 20, '255,226,150', 0.6); }
  }

  // ---------- a rua (perto) ----------
  const WT = 1104;
  function street(c, w) {
    // balaustrada para o canal
    const T = NEAR, B = BACK;
    for (let x = 23; x < w + 20; x += 46) fs2(c, P(`M${x - 4},${B} C${x - 9},${B - 9} ${x - 2},${B - 14} ${x - 3},${B - 22} L${x + 3},${B - 22} C${x + 2},${B - 14} ${x + 9},${B - 9} ${x + 4},${B} Z`), '#f1e6e2', 1.3, '#54425e');
    fs2(c, rect(-6, B - 28, w + 12, 7), '#fffaf0', 1.5, '#54425e'); for (let x = 0; x <= w + 20; x += 276) { fs2(c, rect(x - 9, B - 32, 18, 32), '#f9f0e6', 1.7); const k = P(); k.arc(x, B - 38, 6.5, 0, TAU); fs2(c, k, GOLD, 1.7); }
    // piso: mármore claro com veio de ouro e losangos azuis; tijolo de emenda exata em WT
    const h = FRONT - B; c.fillStyle = lin(c, 0, B, 0, FRONT, [[0, '#dccfde'], [0.35, '#f4ebe4'], [1, '#fffaf0']]); c.fillRect(-4, B, w + 8, h); c.strokeStyle = 'rgba(124,100,148,.36)'; c.lineWidth = 1.3; const ys = [0, 0.2, 0.48, 1].map(v => B + v * h);
    for (let i = 0; i < 3; i++) { const st = [69, 92, 138][i]; c.beginPath(); for (let x = (i % 2) * st / 2; x <= w; x += st) { c.moveTo(x, ys[i]); c.lineTo(x, ys[i + 1]); } if (i) { c.moveTo(0, ys[i]); c.lineTo(w, ys[i]); } c.stroke(); }
    c.fillStyle = 'rgba(111,151,218,.28)'; for (let x = 34.5; x < w + 30; x += 69) { const y = B + h * 0.66; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 13, y); c.lineTo(x, y + 5); c.lineTo(x - 13, y); c.fill(); }
    c.fillStyle = 'rgba(240,189,72,.6)'; c.fillRect(0, B + h * 0.52, w, 3); c.fillRect(0, B + h * 0.8, w, 3); c.fillStyle = 'rgba(255,252,232,.8)'; c.fillRect(0, B + h * 0.52, w, 1); c.fillRect(0, B + h * 0.8, w, 1);
    c.lineWidth = 2.2; c.strokeStyle = INK; c.beginPath(); c.moveTo(-4, B); c.lineTo(w + 4, B); c.stroke();
    // beira da rua: degrau, friso dourado e canteiro
    c.fillStyle = lin(c, 0, FRONT, 0, H0, [[0, '#efe2de'], [1, '#b9a6c6']]); c.fillRect(-4, FRONT, w + 8, H0 - FRONT + 4); c.fillStyle = GOLD; c.fillRect(-4, FRONT + 9, w + 8, 5); c.fillStyle = INK; for (const y of [FRONT - 1, FRONT + 8, FRONT + 14]) c.fillRect(-4, y, w + 8, 1.8);
    for (let x = 46; x < w + 40; x += 92) { c.fillStyle = 'rgba(96,74,122,.32)'; c.fill(arch(x, H0 + 4, 50, 24)); }
  }
  function medal(c, x, rx) { c.save(); c.translate(x, BACK + 46); c.scale(1, 0.2); for (const [r, col, lw] of [[rx, GOLD, 9], [rx * 0.8, '#6f97da', 6], [rx * 0.36, GOLD, 8]]) { c.lineWidth = lw; c.strokeStyle = col; c.globalAlpha = 0.8; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } c.fillStyle = GOLD; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.09) * rx * 0.42, Math.sin(a - 0.09) * rx * 0.42); c.lineTo(Math.cos(a) * rx * 0.76, Math.sin(a) * rx * 0.76); c.lineTo(Math.cos(a + 0.09) * rx * 0.42, Math.sin(a + 0.09) * rx * 0.42); c.fill(); } c.globalAlpha = 1; c.restore(); }

  function column(c, x, base, h, w, T = NEAR) {
    const M = lin(c, x - w / 2, 0, x + w / 2, 0, [[0, '#ab9cc2'], [0.42, '#f0e8ec'], [0.75, '#fffdf6'], [1, '#d9cad8']]), p = rect(x - w / 2, base - h, w, h); fs2(c, p, M, T.lw, T.ink); clipped(c, p, () => { c.fillStyle = 'rgba(110,90,140,.22)'; for (const d of [-0.26, 0.02, 0.28]) c.fillRect(x + w * d - 1.5, base - h, 3, h); });
    fs2(c, P(`M${x - w * 0.86},${base - h - 9} L${x + w * 0.86},${base - h - 9} L${x + w * 0.6},${base - h + 4} L${x - w * 0.6},${base - h + 4} Z`), T.gold, T.lw * 0.9, T.ink); fs2(c, rect(x - w * 0.8, base - 9, w * 1.6, 9), '#f1e5de', T.lw * 0.9, T.ink);
  }
  function banner(c, x, y, w, h, col, sh, mark) {          // pendão com número romano ou sol
    const p = P(`M${x - w / 2},${y} L${x + w / 2},${y} L${x + w / 2},${y + h} L${x},${y + h - w * 0.36} L${x - w / 2},${y + h} Z`); fs2(c, p, col, 1.8); clipped(c, p, () => { c.fillStyle = sh; c.fillRect(x - w / 2, y, w * 0.24, h); c.strokeStyle = GOLD; c.lineWidth = 2.4; c.strokeRect(x - w / 2 + 4, y - 4, w - 8, h + 20); });
    fs2(c, rect(x - w / 2 - 4, y - 5, w + 8, 6), GOLD, 1.5);
    if (mark) { c.font = `700 ${Math.round(w * (mark.length > 2 ? 0.38 : 0.52))}px 'Cinzel','Cinzel Variable',serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(40,20,10,.55)'; c.strokeText(mark, x + 1, y + h * 0.4); c.fillStyle = '#ffe9a8'; c.fillText(mark, x + 1, y + h * 0.4); }
    else { const s = P(); s.arc(x, y + h * 0.4, w * 0.17, 0, TAU); fs2(c, s, '#ffe08a', 1.4); c.strokeStyle = '#ffe08a'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * w * 0.22, y + h * 0.4 + Math.sin(a) * w * 0.22); c.lineTo(x + Math.cos(a) * w * 0.34, y + h * 0.4 + Math.sin(a) * w * 0.34); c.stroke(); } }
  }

  /** O Coliseu do Céu: fachada curva em três andares de arcos, pendões com os números e a porta acesa. Centro em 0, chão em 0. */
  const CR = 400;
  function coliseum(c) {
    const T = NEAR, lev = [[0, 112], [118, 88], [212, 66]], px = a => Math.sin(a) * CR, sag = (a, y) => (1 - Math.cos(a)) * y * 0.16, N = 15, A0 = 1.42;
    const ring = (y0, y1, fill, lw) => { const p = P(); p.moveTo(px(-A0), -y0 + sag(A0, y0)); for (let i = 1; i <= 40; i++) { const a = -A0 + i / 40 * 2 * A0; p.lineTo(px(a), -y0 + sag(a, y0)); } for (let i = 40; i >= 0; i--) { const a = -A0 + i / 40 * 2 * A0; p.lineTo(px(a), -y1 + sag(a, y1)); } p.closePath(); fs2(c, p, fill, lw, T.ink); return p; };
    // a borda de trás do anel, por dentro: a luz da arena sai por cima
    const back = P(); back.ellipse(0, -268, CR * 0.95, 30, 0, Math.PI, TAU); c.fillStyle = '#e9cfa8'; c.fill(back);
    const shade = lin(c, -CR, 0, CR, 0, [[0, '#a893bd'], [0.18, '#d8c7d8'], [0.5, '#fbf1e6'], [0.78, '#fffaf0'], [1, '#d9c7d2']]);
    lev.forEach(([y, h], li) => {
      ring(y, y + h, shade, 2);
      for (let i = 0; i < N; i++) {
        const a = -A0 + (i + 0.5) / N * 2 * A0, x = px(a), w = CR * 2 * A0 / N * Math.cos(a) * 0.6, yb = -y + sag(a, y); if (w < 7) continue; if (!li && Math.abs(i - 7) < 1) continue;
        const o = arch(x, yb - (li ? 6 : 0), w, h * (li === 2 ? 0.62 : 0.76)); fs2(c, o, lin(c, 0, yb - h, 0, yb, li === 0 ? [[0, '#7a4a3a'], [0.5, '#c9803e'], [1, '#ffd17a']] : [[0, '#4a4478'], [1, li === 1 ? '#c98a9a' : '#8f7fb8']]), 1.7);
        c.lineWidth = 3; c.strokeStyle = T.gold; c.stroke(arch(x, yb - (li ? 6 : 0), w + 5, h * (li === 2 ? 0.62 : 0.76) + 3));
        if (li === 1 && w > 24) statue(c, i % 2 ? 'espada' : 'taca', x, yb - 7, 0.27 * w / 46);
      }
      for (let i = 0; i <= N; i++) { const a = -A0 + i / N * 2 * A0, x = px(a), w = 9 * Math.cos(a) + 2; if (!li && (i === 7 || i === 8)) continue; fs2(c, rect(x - w / 2, -y - h + sag(a, y + h), w, h - sag(a, y + h) + sag(a, y)), '#fdf6ec', 1.4); c.fillStyle = 'rgba(150,126,170,.5)'; c.fillRect(x - w / 2 + 1, -y - h + sag(a, y + h) + 2, w * 0.3, h - 6); }
      ring(y + h, y + h + 7, T.gold, 1.7);
    });
    // coroa: ameias e chamas claras
    for (let i = 0; i <= N; i++) { const a = -A0 + i / N * 2 * A0, y = 285, x = px(a), w = 15 * Math.cos(a) + 3; fs2(c, rect(x - w / 2, -y - 14 + sag(a, y), w, 14), '#fdf6ec', 1.6); }
    // pórtico
    fs2(c, rect(-104, -150, 208, 150), '#fdf5ea', 2.4); c.fillStyle = NEAR.sh; c.fillRect(-103, -149, 26, 148); gable(c, T, 0, -156, 222, 58); fs2(c, rect(-112, -160, 224, 11), T.gold, 2);
    const door = arch(0, 0, 92, 132); fs2(c, door, rad(c, 0, -40, 116, [[0, '#fffdf0'], [0.42, '#ffe39a'], [1, '#e48f3c']]), 2.6); c.lineWidth = 7; c.strokeStyle = T.gold; c.stroke(arch(0, 2, 104, 140)); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(arch(0, 2, 112, 145));
    for (const x of [-88, -64, 64, 88]) column(c, x, 0, 140, 15);
    for (const [x, m] of [[-262, 'II'], [-186, 'IV'], [186, 'V'], [262, 'G']]) { const a = Math.asin(x / CR); banner(c, x, -206 + sag(a, 206), 38, 92, '#2f8f5b', '#1f6a42', m); }
    for (const m of [-1, 1]) { c.save(); c.translate(m * 142, 0); fs2(c, P('M-17,0 L17,0 L13,-46 L-13,-46 Z'), '#f1e5de', 2); fs2(c, P('M-22,-46 L22,-46 L14,-60 L-14,-60 Z'), T.gold, 2); c.restore(); }
    fs2(c, P(`M-140,0 L140,0 L132,-8 L-132,-8 Z`), '#fff8ee', 1.8);
  }

  function shop(c) {                                       // a casa de Marlene: toldo listrado, vitrine e roseira
    const T = NEAR; blossom(c, T, 196, 0, 172, 71); block(c, T, 0, 0, 300, 142); fs2(c, rect(-150, -8, 300, 8), '#e2d3dc', 1.8); block(c, T, 0, -146, 210, 58, { rim: 6 }); windows(c, T, 0, -146, 190, 52, 4, 1, 24, 38); dome(c, T, 0, -212, 58, { tall: 1.05 }); for (const m of [-1, 1]) { vines(c, T, m * 128 - 24, m * 128 + 24, -150, 30, 80 + m); dome(c, T, m * 88, -212, 15, { gold: 1 }); }
    const win = rect(-124, -92, 132, 62); fs2(c, win, lin(c, 0, -92, 0, -30, [[0, '#7a4a5e'], [1, '#ffcf86']]), 2.2); light(c, -58, -52, 62, '255,214,130', 0.5);
    for (const [x, col] of [[-108, '#e0577f'], [-88, '#6fd0c0'], [-68, '#ffd76a'], [-46, '#9a7be0'], [-26, '#e0577f'], [-8, '#6f97da']]) { fs2(c, P(`M${x - 5},-32 C${x - 9},-42 ${x - 3},-46 ${x - 3},-54 L${x + 3},-54 C${x + 3},-46 ${x + 9},-42 ${x + 5},-32 Z`), col, 1.4); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x - 2, -44, 1.6, 8); }
    fs2(c, rect(-130, -32, 144, 7), '#a8744a', 1.8); fs2(c, rect(-126, -25, 136, 20), '#c4915c', 1.8);
    const door = arch(74, 0, 56, 100); fs2(c, door, lin(c, 46, 0, 102, 0, [[0, '#1f6a42'], [0.5, '#3aa76c'], [1, '#2f8f5b']]), 2.2); c.lineWidth = 4.5; c.strokeStyle = GOLD; c.stroke(arch(74, 1, 64, 105)); const kn = P(); kn.arc(92, -44, 3.2, 0, TAU); fs2(c, kn, GOLD, 1.4); fs2(c, P('M74,-92 A18,18 0 0 1 92,-74 L56,-74 A18,18 0 0 1 74,-92 Z'), '#ffe09a', 1.6);
    for (let i = 0; i < 9; i++) { const x = -140 + i * 17.5; fs2(c, P(`M${x},-116 L${x + 17.5},-116 L${x + 19.5},-92 A9.6,9 0 0 1 ${x + 0.4},-92 Z`), i % 2 ? '#fffaf0' : '#2f9a5f', 1.7); } fs2(c, rect(-144, -122, 166, 7), GOLD, 1.8);
    // placa
    fs2(c, P('M34,-138 L114,-138 L120,-126 L114,-114 L34,-114 L28,-126 Z'), '#2f8f5b', 2); c.font = "700 14px 'Cinzel','Cinzel Variable',serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe9a8'; c.fillText('MARLENE', 74, -125.5);
    for (const [x, y] of [[-150, -20], [-140, -46], [-148, -72], [-138, -98], [146, -16], [138, -40], [147, -64]]) { puff(c, x, y, 11, T.lsh, T.leaf, INK, 0.8, 7 + x); c.fillStyle = '#ff8fb0'; for (const [dx, dy] of [[-4, -3], [4, 1], [0, 5]]) { c.beginPath(); c.arc(x + dx, y + dy, 2.6, 0, TAU); c.fill(); } }
  }
  function house(c) {                                      // a Casa dos Aceitos: onde moram os cinco que abriram o portão
    const T = NEAR; cypress(c, T, -170, 0, 150); cypress(c, T, 176, 0, 128); block(c, T, 0, 0, 280, 112); block(c, T, -60, -116, 150, 78, { rim: 6 }); windows(c, T, -60, -116, 136, 72, 3, 1, 24, 46); dome(c, T, -60, -200, 46); tower(c, T, 98, 0, 58, 188, 'spire'); arcade(c, T, -134, 58, -96, -2, 5, { fill: '#e8b98a' }); vines(c, T, 14, 68, -120, 30, 93); vines(c, T, -140, -132, -118, 30, 95);
    fs2(c, arch(98, 0, 34, 66), '#6f97da', 2); c.lineWidth = 3.4; c.strokeStyle = GOLD; c.stroke(arch(98, 1, 40, 70)); fs2(c, rect(-142, -7, 284, 7), '#e2d3dc', 1.8);
  }
  function fountain(c) {                                   // a Fonte da Aurora: três taças e o anjo no alto; a água é animada por cima
    const T = NEAR, bowl = (y, w, h) => { fs2(c, P(`M${-w},${y} C${-w * 0.9},${y + h} ${-w * 0.3},${y + h} 0,${y + h} C${w * 0.3},${y + h} ${w * 0.9},${y + h} ${w},${y} Z`), lin(c, -w, 0, w, 0, [[0, '#b7a5c6'], [0.5, '#f7eee8'], [1, '#e6d8da']]), 2.2); const e = P(); e.ellipse(0, y, w, w * 0.13, 0, 0, TAU); fs2(c, e, '#8fd2ee', 2.2); c.lineWidth = 2.4; c.strokeStyle = GOLD; c.stroke(e); };
    fs2(c, P('M-14,-30 L14,-30 L9,-96 L-9,-96 Z'), '#f1e5de', 2); bowl(-96, 58, 18); fs2(c, P('M-9,-94 L9,-94 L6,-142 L-6,-142 Z'), '#f1e5de', 2); bowl(-142, 32, 13);
    statue(c, 'taca', 0, -146, 0.5);
    const wall = P('M-128,-26 L128,-26 L120,0 L-120,0 Z'), e = P(); e.ellipse(0, -28, 130, 17, 0, 0, TAU); fs2(c, wall, lin(c, -128, 0, 128, 0, [[0, '#b7a5c6'], [0.5, '#f7eee8'], [1, '#e6d8da']]), 2.4); fs2(c, e, lin(c, 0, -44, 0, -12, [[0, '#6fbfe4'], [1, '#c6ecf8']]), 2.4); c.lineWidth = 3.4; c.strokeStyle = GOLD; c.stroke(e); for (let x = -96; x <= 96; x += 48) { const s = P(); s.arc(x, -11, 5, 0, TAU); fs2(c, s, GOLD, 1.4); }
  }
  function belvedere(c) {                                  // o mirante: rotunda aberta na ponta da cidade, com a luneta
    const T = NEAR; for (const x of [-118, -58, 58, 118]) column(c, x, 0, 158, 17); fs2(c, rect(-140, -182, 280, 16), '#fdf5ea', 2.3); fs2(c, rect(-146, -188, 292, 8), T.gold, 2); dome(c, T, 0, -190, 118, { gold: 1, tall: 0.72 }); vines(c, T, -138, -84, -166, 30, 61); vines(c, T, 84, 138, -166, 30, 66);
    fs2(c, P('M-146,0 L146,0 L138,-9 L-138,-9 Z'), '#f6ebe2', 2); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = INK; for (const d of [-13, 0, 13]) { c.beginPath(); c.moveTo(0, -48); c.lineTo(d, -9); c.stroke(); } c.save(); c.translate(0, -52); c.rotate(-0.32); fs2(c, P('M-24,-7 L18,-9 L42,-12 L42,12 L18,9 L-24,7 Z'), GOLD, 2.2); fs2(c, rect(38, -13, 8, 26), '#ffe9a8', 2); fs2(c, rect(-30, -5, 8, 10), '#b98434', 1.8); c.restore();
  }
  function gate(c) {                                       // o portão visto de dentro: duas torres, arco de ouro e as asas no alto
    const T = NEAR; for (const m of [-1, 1]) { block(c, T, m * 122, 0, 62, 236, { rim: 7 }); windows(c, T, m * 122, -96, 50, 110, 1, 1, 24, 52); dome(c, T, m * 122, -246, 30, { gold: 1 }); }
    const w = P('M-96,0 L-96,-176 A96,96 0 0 1 96,-176 L96,0 Z'); fs2(c, w, T.wall, T.lw); clipped(c, w, () => { c.fillStyle = T.sh; c.fillRect(-96, -280, 26, 280); }); c.lineWidth = 9; c.strokeStyle = T.gold; c.stroke(P('M-84,-2 L-84,-176 A84,84 0 0 1 84,-176 L84,-2')); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke(P('M-79,-2 L-79,-176 A79,79 0 0 1 79,-176 L79,-2'));
    const o = arch(0, 0, 124, 196); fs2(c, o, rad(c, 0, -80, 150, [[0, '#ffffff'], [0.45, '#fff3c6'], [1, '#f6bd68']]), 2.4); clipped(c, o, () => { for (const m of [-1, 1]) { const g = P(`M${m * 62},0 L${m * 30},-8 L${m * 30},-190 L${m * 62},-200 Z`); fs2(c, g, '#e2b050', 2); c.lineWidth = 1.8; c.strokeStyle = '#8a5a1e'; for (const d of [38, 46, 54]) { c.beginPath(); c.moveTo(m * d, -4); c.lineTo(m * d, -196); c.stroke(); } for (const y of [-60, -118]) { c.beginPath(); c.moveTo(m * 30, y); c.lineTo(m * 62, y + 4); c.stroke(); } } });
    A.pair(c, 6, -232, 0.62, 'ouro', 0.35); const sun = P(); sun.arc(0, -232, 17, 0, TAU); fs2(c, sun, '#ffe08a', 2.4); const in2 = P(); in2.arc(0, -232, 9, 0, TAU); fs2(c, in2, '#6f97da', 1.8);
    vines(c, T, -152, -92, -238, 26, 101); vines(c, T, 92, 152, -238, 26, 105); fs2(c, rect(-160, -8, 320, 8), '#e2d3dc', 1.8);
  }
  function stable(c) {                                     // a Estrebaria das Nuvens: pavilhão aberto, teto azul e a ferradura de ouro
    const T = NEAR;
    block(c, T, 0, 0, 270, 138, { rim: 6 });
    const door = arch(0, 0, 160, 128); fs2(c, door, '#cdbcd4', 2.3); clipped(c, door, () => { c.fillStyle = '#b4a0c0'; c.fillRect(-80, -130, 160, 44); c.fillStyle = '#f2d58a'; for (let i = 0; i < 26; i++) { const x = -78 + i * 6.2; c.fillRect(x, -9 - (i % 3) * 4, 4, 12); } });
    c.lineWidth = 5; c.strokeStyle = GOLD; c.stroke(arch(0, 1, 170, 136));
    for (const m of [-1, 1]) { column(c, m * 146, 0, 150, 18); fs2(c, P(`M${m * 108},0 L${m * 108},-26 Q${m * 122},-40 ${m * 136},-26 L${m * 136},0 Z`), '#f2d58a', 1.8); for (let i = 0; i < 3; i++) { c.lineWidth = 1.4; c.strokeStyle = '#b98434'; c.beginPath(); c.moveTo(m * 110, -8 - i * 8); c.lineTo(m * 134, -10 - i * 8); c.stroke(); } }
    const roof = P('M-178,-146 C-138,-156 -106,-182 -74,-206 C-44,-228 44,-228 74,-206 C106,-182 138,-156 178,-146 L164,-136 L-164,-136 Z'); fs2(c, roof, T.roof, 2.4);
    clipped(c, roof, () => { c.fillStyle = T.rsh; c.beginPath(); c.moveTo(-178, -140); c.quadraticCurveTo(-100, -180, -60, -230); c.lineTo(-190, -230); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 20, -222); c.quadraticCurveTo(i * 34, -184, i * 50, -140); c.stroke(); } });
    fs2(c, rect(-170, -142, 340, 9), T.gold, 2);
    const med = P(); med.arc(0, -184, 25, 0, TAU); fs2(c, med, '#fdf5ea', 2.3);
    c.lineCap = 'round'; for (const [w, col] of [[11, INK], [6.4, GOLD]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, -186, 12, Math.PI * 0.72, Math.PI * 2.28); c.stroke(); }
    spire(c, T, 0, -224, 10, 26);
    for (const [x, y, r] of [[-176, -6, 20], [-154, -2, 15], [160, -4, 17], [180, -8, 21]]) puff(c, x, y, r, '#dfe6fb', '#ffffff', '#a08cba', 1.4, 400 + x);
  }
  function lamp(c) { fs2(c, P('M-10,0 L10,0 L6,-10 L-6,-10 Z'), GOLD, 1.8); fs2(c, rect(-2.6, -104, 5.2, 96), '#f1e5de', 1.7); for (const m of [-1, 1]) { c.lineWidth = 3.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, -100); c.quadraticCurveTo(m * 18, -112, m * 20, -96); c.stroke(); c.lineWidth = 1.8; c.strokeStyle = GOLD; c.stroke(); const b = P(); b.arc(m * 20, -86, 8.5, 0, TAU); light(c, m * 20, -86, 34, '255,232,160', 0.55); fs2(c, b, '#fff3c4', 1.7); } const t = P(); t.arc(0, -108, 5, 0, TAU); fs2(c, t, GOLD, 1.6); }
  function pole(c) { fs2(c, rect(-2.8, -176, 5.6, 176), '#e6d8da', 1.8); const t = P(); t.arc(0, -182, 6, 0, TAU); fs2(c, t, GOLD, 1.7); banner(c, 19, -166, 32, 96, '#5b7fd0', '#4263ac'); }
  function bed(c) { for (let i = 0; i < 9; i++) { const x = -96 + i * 24, r = 17 + (i % 3) * 4; puff(c, x, -6, r, NEAR.lsh, NEAR.leaf, INK, 0.9, 300 + i); } const rnd = rngOf(5); for (let i = 0; i < 46; i++) { const x = -112 + rnd() * 224, y = -22 + rnd() * 24, k = ['#ff9ab8', '#fff4e0', '#ffd76a', '#c9a6ff'][i % 4]; c.fillStyle = k; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(x + Math.cos(j * 1.257) * 2.6, y + Math.sin(j * 1.257) * 2.6, 2, 0, TAU); c.fill(); } c.fillStyle = '#e8902c'; c.beginPath(); c.arc(x, y, 1.5, 0, TAU); c.fill(); } }

  // ---------- carimbos soltos ----------
  let S = {};
  function loose(name, w, h, f, ox = 0.5, oy = 0.5) { if (S[name]) return S[name]; const d = 2, cv = AoB.canvas(w * d, h * d), x = cv.getContext('2d'); x.scale(d, d); x.translate(w * ox, h * oy); f(x); return (S[name] = { cv, w, h, ox, oy }); }
  const water = () => loose('agua', 40, 160, c => { const rnd = rngOf(9); c.fillStyle = 'rgba(214,238,252,.55)'; c.fillRect(0, 0, 40, 160); for (let i = 0; i < 34; i++) { const x = rnd() * 40, y = rnd() * 160, l = 22 + rnd() * 50; c.fillStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(150,196,236,.5)'; for (const d of [0, -160]) { c.beginPath(); c.roundRect(x, y + d, 1.2 + rnd() * 1.6, l, 1); c.fill(); } } }, 0, 0);
  const mist = () => loose('nevoa', 90, 40, c => { c.scale(1, 0.44); light(c, 0, 0, 44, '255,255,255', 0.9); });
  const glint = () => loose('brilho', 46, 6, c => { c.fillStyle = 'rgba(255,252,236,.95)'; c.beginPath(); c.ellipse(0, 0, 21, 1.5, 0, 0, TAU); c.fill(); });
  const petal = () => loose('petala', 12, 9, c => { const p = P('M-5,0 C-3,-4 3,-4 5,0 C3,3 -3,3 -5,0 Z'); fs2(c, p, '#ffc4d6', 0.7, '#c9708f'); });
  const mote = () => loose('luz', 16, 16, c => light(c, 0, 0, 8, '255,236,170', 0.95));
  const dove = u => loose('pomba' + u, 40, 34, c => { const y = u ? 9 : -12; fs2(c, P(`M-3,0 C-8,${y * 0.5} -14,${y} -18,${y * 1.05} C-13,${y * 0.3 + 2} -8,4 -2,4 Z`), '#ffffff', 1, '#7a6a96'); fs2(c, P('M-10,3 L-16,6 L-10,6 C-4,9 6,7 9,1 C10,-2 7,-4 4,-2 C0,-1 -6,0 -10,3 Z'), '#ffffff', 1, '#7a6a96'); fs2(c, P(`M2,0 C3,${y * 0.5} 6,${y} 10,${y * 1.05} C9,${y * 0.4} 7,2 3,4 Z`), '#e8e4f4', 1, '#7a6a96'); });
  const boat = () => loose('gondola', 130, 60, c => { fs2(c, P('M-54,4 C-60,-8 -62,-20 -58,-26 C-52,-14 -44,-6 -30,-4 L30,-4 C44,-6 52,-14 58,-26 C62,-20 60,-8 54,4 C40,16 -40,16 -54,4 Z'), lin(c, 0, -20, 0, 14, [[0, '#ffe09a'], [1, '#c08f3c']]), 1.6, '#54425e'); fs2(c, P('M-20,-4 L-16,-22 L16,-22 L20,-4 Z'), '#5b7fd0', 1.4, '#54425e'); fs2(c, P('M-22,-22 C-14,-32 14,-32 22,-22 Z'), '#fffaf0', 1.4, '#54425e'); light(c, 0, -13, 26, '255,226,150', 0.6); });

  // ---------- a cidade andável ----------
  class SkyCity {
    constructor() { this.W = W; this.t = 0; this.fight = 0; if (AoB.Gfx) AoB.Gfx.track(this); }
    gfxReset() { S = {}; if (this.w) this.resize(this.w, this.h, this.dpr); }
    /** Tela de um plano: x de 0 a wu, y de y0 a y1 (unidades do mundo). q < 1: plano distante, um pouco menos de resolução não se vê. */
    _cv(wu, y0, y1, f, x0 = 0, solid = false) {
      const s = this.s, yp = Math.floor(y0 * s), cv = AoB.canvas(Math.max(1, Math.round(wu * s)), Math.max(1, Math.ceil(y1 * s) - yp)), x = cv.getContext('2d', solid ? { alpha: false } : undefined);
      x.setTransform(cv.width / wu, 0, 0, s, -x0 * s, -yp); f(x); return { cv, tw: wu, yp, x0p: Math.round(x0 * s) };
    }
    // Tudo que é parado vai para a tela pixel por pixel: a telinha tem o tamanho exato do que aparece e pousa em posição inteira. Esticar
    // ou pousar em meio pixel obriga o navegador a misturar vizinhos de cada pixel, e a rua inteira custava o dobro (celular simulado).
    _blit(c, o, X) { const z = this.z; if (z === 1) c.drawImage(o.cv, X, o.yp); else c.drawImage(o.cv, X, Math.round(o.yp * z), Math.ceil(o.cv.width * z), Math.ceil(o.cv.height * z)); }
    /** Onde o x = 0 do mundo cai na tela, em pixels inteiros: rua, casas e gente usam o mesmo número, então nada escorrega. */
    origin(cx) { return Math.round((this.w / 2 - cx * this.k) * this.dpr); }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this.s = Math.min(2, this.k * dpr); this.z = this.k * dpr / this.s; const vw = w / this.k, cv = AoB.canvas(Math.round(w * dpr), Math.round(h * dpr)), x = cv.getContext('2d', { alpha: false }); x.scale(cv.width / vw, cv.height / H0); dawn(x, vw, H0); this.sky = cv; this.skyH = Math.min(cv.height, Math.ceil((WATER + 4) * this.k * dpr));     // da água para baixo nada do céu aparece
      this.pal = this._cv(1330 * PS, 4, 352, c => { c.translate(0, PY); c.scale(PS, PS); palace(c); }, -665 * PS);
      this.bank = this._cv(TW, 24, WATER, bank);
      // o reflexo é a própria margem de cabeça para baixo, achatada e borrada, dentro da cor da água
      this.canal = this._cv(TW, WATER, BACK, c => { c.fillStyle = lin(c, 0, WATER, 0, BACK, [[0, '#9fc4e6'], [0.4, '#a9d3ea'], [1, '#5f9fd0']]); c.fillRect(0, WATER, TW, BACK - WATER); c.save(); c.globalAlpha = 0.62; c.filter = `blur(${1.2 * this.k}px)`; c.translate(0, WATER); c.scale(1, -0.36); c.drawImage(this.bank.cv, 0, -(this.bank.cv.height + this.bank.yp) / this.s + this.bank.yp / this.s, TW, this.bank.cv.height / this.s); c.restore(); c.filter = 'none'; c.fillStyle = lin(c, 0, WATER, 0, BACK, [[0, 'rgba(255,240,214,.45)'], [0.3, 'rgba(255,240,214,0)'], [1, 'rgba(60,110,180,.3)']]); c.fillRect(0, WATER, TW, BACK - WATER); }, 0, true);
      // o chão é opaco e vai sem transparência (copiar é bem mais barato que misturar); só a faixa da mureta deixa ver a água
      this.rail = this._cv(WT, BACK - 48, BACK + 8, c => street(c, WT)); this.road = this._cv(WT, BACK + 8, H0 + 1, c => { c.fillStyle = '#d9c9e4'; c.fillRect(0, BACK, WT, H0); street(c, WT); }, 0, true);
      const at = (wu, y0, f) => this._cv(wu, y0, BACK + 6, c => { c.translate(0, BACK + 4); f(c); }, -wu / 2);
      this.props = [
        { x: AT.gate, o: at(350, 96, gate) }, { x: AT.fountain, o: at(280, 170, fountain) }, { x: AT.shop, o: at(570, 84, shop) }, { x: AT.house, o: at(420, 140, house) }, { x: AT.colis, o: at(830, 98, coliseum) }, { x: AT.stable, o: at(410, 150, stable) }, { x: AT.view, o: at(320, 74, belvedere) },
      ];
      const tr = [at(240, 200, c => blossom(c, NEAR, 0, 0, 204, 7)), at(210, 236, c => blossom(c, NEAR, 0, 0, 168, 21, ['#fbe3b4', '#fff6dc', '#e0a84a'])), at(70, 250, c => cypress(c, NEAR, 0, 0, 160))], lp = at(100, 290, lamp), pl = at(90, 226, pole);
      this.props = [[500, tr[0]], [1130, tr[1]], [1172, tr[2]], [1836, tr[2]], [2376, tr[1]], [3800, tr[1]], [410, lp], [660, lp], [1064, lp], [1240, lp], [1770, lp], [2330, lp], [2470, lp], [3360, lp], [3860, lp], [560, pl], [1010, pl], [2430, pl]].map(([x2, o]) => ({ x: x2, o })).concat(this.props);
      this.med = this._cv(260, BACK + 14, BACK + 74, c => medal(c, 0, 122), -130); this.bed = this._cv(280, H0 - 46, H0 + 6, c => { c.translate(0, H0 + 2); bed(c); }, -140);
      water(); mist(); glint(); petal(); mote(); dove(0); dove(1); boat();
    }
    update(dt) { this.t += dt; }
    /** Fileira que se repete, da esquerda da tela: X = pixel onde um azulejo começa. Devolve esse X trazido para perto da borda. */
    _row(c, o, X) { const n = Math.ceil(o.cv.width * this.z), end = this.w * this.dpr; X = ((X % n) + n) % n - n; for (let x = X; x < end; x += n) if (x + n > 0) this._blit(c, o, x); return X; }
    _fall(c, x, y0, y1, w, t, sp = 90) {                     // a queda é uma fita de água que rola: duas fatias do mesmo carimbo
      const o = water(), H = o.h, len = y1 - y0; let v = H - (t * sp) % H, y = 0; c.globalAlpha = 0.92;
      while (y < len) { const n = Math.min(H - v, len - y); if (n > 0.5) c.drawImage(o.cv, 0, v * 2, o.cv.width, Math.max(1, n * 2), x - w / 2, y0 + y, w, n); y += Math.max(0.5, n); v = 0; }
      const m = mist(), q = 1 + Math.sin(t * 2.3 + x) * 0.08; c.globalAlpha = 0.85; c.drawImage(m.cv, x - w * 1.3 * q, y1 - w * 0.62, w * 2.6 * q, w * 1.1); c.globalAlpha = 1;
    }
    /** Fundo e rua. cx: centro da câmera, em unidades do mundo. */
    drawBack(c, cx) {
      const w = this.w, h = this.h, k = this.k, vw = w / k, still = AoB.Settings.get('reduceMotion'), T = still ? 0 : this.t, mid = cx - W / 2, vl = cx - vw / 2;
      const d = 1 / this.dpr, kd = k * this.dpr, px1 = () => { c.save(); c.scale(1 / kd, 1 / kd); }, org = this.origin(cx); c.save(); c.scale(d, d); c.drawImage(this.sky, 0, 0, this.sky.width, this.skyH, 0, 0, this.sky.width, this.skyH); const PX = Math.round((vw / 2 - mid * 0.1) * kd); this._blit(c, this.pal, PX + Math.round(this.pal.x0p * this.z)); c.restore(); c.save(); c.scale(k, k);
      // palácio: anda pouco, e as cascatas dele correm
      const px = PX / kd, py = PY; for (const [x, y0, y1, fw] of falls) if (px + x * PS > -40 && px + x * PS < vw + 40) this._fall(c, px + x * PS, py + y0 * PS, Math.min(py + y1 * PS, WATER), fw * PS, T, 40);
      for (let i = 0; i < 7; i++) { const fl = still ? 0 : Math.floor(T * 7 + i * 1.7) % 2, d = dove(fl), s = 0.5 + (i % 3) * 0.16, x = ((i * 0.17 + 0.05) * (vw + 200) + T * (26 + i % 3 * 7) - mid * 0.16) % (vw + 200), y = 118 + (i * 47 % 88) + Math.sin(T * 1.1 + i * 2) * 9; c.drawImage(d.cv, (x < 0 ? x + vw + 200 : x) - 100, y, d.w * s, d.h * s); }
      px1(); const bx = -Math.round(cx * 0.45 * kd), off = -this._row(c, this.bank, bx) / kd; this._row(c, this.canal, bx); c.restore(); for (const [x, y0, fw] of bankFalls) for (let u = x - off; u < vw + 30; u += TW) if (u > -30) this._fall(c, u, y0, WATER + 2, fw, T, 110);
      const gl = glint(); for (let i = 0; i < 26; i++) { const x = (((i * 0.618) % 1) * (vw + 120) - cx * 0.45 % (vw + 120) + (vw + 120) * 2) % (vw + 120) - 60, y = WATER + 8 + (i * 29 % 60), a = 0.5 + Math.sin(T * 1.8 + i * 2.4) * 0.5; if (a < 0.08) continue; c.globalAlpha = a * 0.75; const s = 0.4 + (y - WATER) / 74; c.drawImage(gl.cv, x - gl.w * s / 2 + Math.sin(T * 0.7 + i) * 6, y, gl.w * s, gl.h * s); } c.globalAlpha = 1;
      { const b = boat(); for (const [x0, sp, s] of [[300, 9, 0.62], [1000, 9, 0.74]]) { const L = vw + 400, x = (((x0 + T * sp - cx * 0.6) % L) + L) % L - 200, y = WATER + 30 + (s > 0.7 ? 16 : 0) + Math.sin(T * 1.2 + x0) * 1.6; c.save(); c.translate(x, y); if (sp < 0) c.scale(-1, 1); c.rotate(Math.sin(T * 0.9 + x0) * 0.02); c.drawImage(b.cv, -b.w * s / 2, -b.h * s * 0.7, b.w * s, b.h * s); c.restore(); } }
      px1(); { const rx = org - Math.round(w / 2 * this.dpr); this._row(c, this.rail, rx); this._row(c, this.road, rx); } const put = (o, x) => this._blit(c, o, org + Math.round(x * kd + o.x0p * this.z));
      for (const x of [AT.gate, AT.fountain, AT.colis, AT.view]) if (x > vl - 140 && x < vl + vw + 140) put(this.med, x);
      for (const q of this.props) if (q.x + q.o.tw / 2 > vl && q.x - q.o.tw / 2 < vl + vw) put(q.o, q.x);
      c.restore(); c.save(); c.translate(org / kd, 0);
      if (AT.fountain > vl - 160 && AT.fountain < vl + vw + 160) { const F = AT.fountain, Y = BACK + 4; for (const m of [-1, 1]) { this._fall(c, F + m * 27, Y - 140, Y - 98, 6, T + m, 120); this._fall(c, F + m * 50, Y - 94, Y - 30, 9, T + m * 2, 130); this._fall(c, F + m * 22, Y - 92, Y - 28, 5, T + m * 3, 130); } }
      if (AT.colis > vl - 460 && AT.colis < vl + vw + 460) { const m = mote(), Y = BACK + 4; c.globalAlpha = 0.6 + Math.sin(T * 2.1) * 0.15; c.drawImage(m.cv, AT.colis - 110, Y - 150, 220, 190); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u = (T * 1.4 + i / 3) % 1; c.globalAlpha = (1 - u) * 0.9; const r = 15 * (1 - u * 0.5); c.drawImage(m.cv, AT.colis + s * 142 - r + Math.sin(T * 5 + i * 2) * 3, Y - 66 - u * 30 - r, r * 2, r * 2.2); } c.globalAlpha = 1; }
      c.restore(); c.restore();
    }
    drawFront(c, cx) {
      const k = this.k, vw = this.w / k, still = AoB.Settings.get('reduceMotion'), T = still ? 2 : this.t, pt = petal(), m = mote(); c.save(); c.scale(k, k);
      for (let i = 0; i < 20; i++) { const u = (i * 0.137 + T * (0.035 + (i * 13 % 7) * 0.006)) % 1, L = vw + 160, x = ((((i * 0.618 % 1) * L - cx * (0.9 + (i % 3) * 0.12) + T * 16 + Math.sin(T * 0.9 + i * 2.1) * 30) % L) + L) % L - 80, y = -12 + u * (H0 * 0.94), s = 0.8 + (i % 4) * 0.22; c.save(); c.globalAlpha = Math.min(1, (1 - u) * 5) * 0.95; c.translate(x, y); c.rotate(Math.sin(T * 1.3 + i) * 1.4 + i); c.scale(s, s * (0.5 + Math.abs(Math.sin(T * 1.7 + i)) * 0.5)); c.drawImage(pt.cv, -pt.w / 2, -pt.h / 2, pt.w, pt.h); c.restore(); }
      for (let i = 0; i < 9; i++) { const v = (i * 0.271 + T * 0.03) % 1, r = 5 + (i % 4) * 2; c.globalAlpha = Math.sin(v * Math.PI) * 0.7; c.drawImage(m.cv, ((i * 0.413 + 0.1) % 1) * vw + Math.sin(T * 0.5 + i) * 14 - r, H0 * 0.86 - v * H0 * 0.6 - r, r * 2, r * 2); } c.globalAlpha = 1; c.restore();
      const b = this.bed, st = 620, f = 1.16, off = cx * f; c.save(); c.scale(1 / this.dpr, 1 / this.dpr); for (let i = Math.floor((off - vw / 2 - 160) / st); i * st < off + vw / 2 + 160; i++) { const x = i * st + 180 - off + vw / 2; if (x > -130 && x < vw + 130) this._blit(c, b, Math.round((x - 140) * k * this.dpr)); }
      c.restore();
    }
    /** O lugar clicado (id) ou null. */
    placeAt(x, y) { if (y > BACK + 10 || y < 90) return null; for (const id in AT) if (Math.abs(x - AT[id]) < (id === 'colis' ? 150 : 110)) return id; return null; }
  }
  R.SkyCity = Object.assign(SkyCity, { H0, WALK, W, AT, BACK });
  R.SkyCityArt = { palace, bank, coliseum, FAR, MID, NEAR, blossom, cypress, vines, arcade, block, dome, tower, column, banner, puff, arch, rect, TW };
})(typeof window !== 'undefined' ? window : globalThis);
