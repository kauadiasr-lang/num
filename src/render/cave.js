/* Covis da estrada — o desenho (a regra mora em src/game/cave.js; a cena andável em src/scenes/cave.js). Mesmo traço da praça,
 * da floresta e da estrada: cor chapada, contorno escuro, luz vindo da esquerda.
 * Por dentro, da esquerda para a direita: a boca do covil (a luz de fora, na cor da hora), três salas separadas por arcos de pedra
 * e o baú no fundo. Cada covil tem a SUA pedra (as cores de D.caves[id].tone) e os seus móveis: caixotes e barris de contrabando
 * na gruta da Costa; sarcófagos e urnas na cripta dos Campos; ossadas e totens no covil do Ermo; colunas élficas engolidas por
 * raízes na ruína do Bosque; escoras de madeira, trilho, vagonete e cristais na mina da Serra. O que brilha (cristais, braseiro,
 * velas, musgo, a água da gruta) é luz de verdade: recorta o escuro, que lá dentro nunca é menor que o de uma noite.
 * Camadas fixas pintadas UMA vez por tamanho de tela (paredes, chão, salas) e carimbadas a cada quadro; vivos: tochas, gotas,
 * brilhos, a água e o baú. As mesmas salas são o fundo da luta (src/render/arena.js, place 'cave'): R.CaveArt.room. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB;

  const INK = '#1f170f', H0 = 540, BASE = 410, WALK = 476, NPC_Y = 452;
  const WORLD_W = 2700, EXIT = 230, ROOMS = [900, 1520, 2140], DOORS = [600, 1210, 1830], CHEST = 2480;
  const TORCH = [430, 760, 1060, 1370, 1680, 1990, 2310, 2610], TORCH_Y = BASE - 150;
  const DRIPS = [340, 520, 830, 1010, 1290, 1450, 1640, 1900, 2060, 2280, 2420, 2560];

  // ---------- cor ----------
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const sh = (hex, k) => { const c = rgb(hex); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };

  // ---------- primitivas ----------
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  // pedra irregular apoiada no chão: (cx, base) = meio do pé; sombra recortada à direita e um brilho em cima à esquerda
  function rock(c, r, cx, base, w, h, col, lw = 3) {
    const n = 7, pts = [cx - w / 2, base];
    for (let i = 1; i < n; i++) { const t = i / n, a = Math.PI * (1 - t); pts.push(cx + Math.cos(a) * w / 2 * (0.86 + r() * 0.2), base - Math.sin(a) * h * (0.78 + r() * 0.3)); }
    pts.push(cx + w / 2, base);
    poly(c, pts); c.fillStyle = col; c.fill();
    c.save(); poly(c, pts); c.clip(); c.fillStyle = sh(col, -0.3); c.fillRect(cx + w * 0.1, base - h * 1.2, w, h * 1.3); c.fillStyle = sh(col, 0.12); c.beginPath(); c.ellipse(cx - w * 0.2, base - h * 0.75, w * 0.22, h * 0.14, -0.3, 0, 6.283); c.fill(); c.restore();
    poly(c, pts); ink(c, null, lw);
  }
  function stalactite(c, x, top, w, h, col) { poly(c, [x - w / 2, top, x + w / 2, top, x + w * 0.08, top + h, x - w * 0.04, top + h * 0.96]); ink(c, col, 2.4); c.fillStyle = sh(col, -0.3); poly(c, [x + w * 0.05, top, x + w / 2, top, x + w * 0.08, top + h]); c.fill(); }
  function stalagmite(c, x, base, w, h, col) { poly(c, [x - w / 2, base, x - w * 0.06, base - h, x + w * 0.05, base - h * 0.97, x + w / 2, base]); ink(c, col, 2.4); c.fillStyle = sh(col, -0.3); poly(c, [x + w * 0.04, base - h * 0.96, x + w / 2, base, x + w * 0.1, base]); c.fill(); }
  function strokes(c, segs, lw, a, col = INK) { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); c.restore(); }

  // ---------- móveis (0,0 = pé no chão do fundo; todos no mesmo traço) ----------
  const P = {
    crate(c, r, x, y, s = 1) { const w = 62 * s, h = 54 * s; c.beginPath(); c.rect(x - w / 2, y - h, w, h); ink(c, '#8a6238', 2.6); strokes(c, [x - w / 2 + 5, y - h + 5, x + w / 2 - 5, y - 5, x - w / 2 + 5, y - 5, x + w / 2 - 5, y - h + 5], 3, 0.45); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + w * 0.2, y - h, w * 0.3, h); c.beginPath(); c.rect(x - w / 2, y - h, w, h); ink(c, null, 2.6); },
    barrel(c, r, x, y, s = 1) { const w = 46 * s, h = 62 * s; c.beginPath(); c.moveTo(x - w * 0.42, y); c.quadraticCurveTo(x - w * 0.6, y - h / 2, x - w * 0.42, y - h); c.lineTo(x + w * 0.42, y - h); c.quadraticCurveTo(x + w * 0.6, y - h / 2, x + w * 0.42, y); c.closePath(); ink(c, '#7a5230', 2.6);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + w * 0.12, y - h, w * 0.3, h); strokes(c, [x - w * 0.5, y - h * 0.25, x + w * 0.5, y - h * 0.25, x - w * 0.5, y - h * 0.75, x + w * 0.5, y - h * 0.75], 4, 0.6, '#3a3430'); },
    gold(c, r, x, y, s = 1) { c.beginPath(); c.moveTo(x - 70 * s, y); c.quadraticCurveTo(x - 30 * s, y - 52 * s, x + 6 * s, y - 56 * s); c.quadraticCurveTo(x + 50 * s, y - 40 * s, x + 74 * s, y); c.closePath(); ink(c, '#d8a83a', 2.6);
      for (let i = 0; i < 14; i++) { c.fillStyle = i % 3 ? '#f2cf62' : '#b4822a'; c.beginPath(); c.ellipse(x + (r() - 0.5) * 110 * s, y - 6 - r() * 40 * s, 7 * s, 3.5 * s, 0, 0, 6.283); c.fill(); }
      c.beginPath(); c.moveTo(x + 30 * s, y - 30 * s); c.lineTo(x + 44 * s, y - 70 * s); c.lineTo(x + 52 * s, y - 68 * s); c.lineTo(x + 40 * s, y - 28 * s); ink(c, '#c8c0b0', 2); },          // a espada enfiada no ouro
    boat(c, r, x, y) { c.beginPath(); c.moveTo(x - 120, y - 40); c.quadraticCurveTo(x - 60, y + 6, x + 60, y); c.lineTo(x + 110, y - 52); c.lineTo(x + 70, y - 30); c.quadraticCurveTo(x - 20, y - 26, x - 120, y - 40); ink(c, '#6a4a2e', 3);
      strokes(c, [x - 90, y - 26, x + 80, y - 20, x - 60, y - 14, x + 70, y - 10], 2, 0.4); c.beginPath(); c.moveTo(x + 10, y - 30); c.lineTo(x + 30, y - 150); c.lineTo(x + 38, y - 148); c.lineTo(x + 20, y - 28); ink(c, '#5a3c24', 2.4); },
    net(c, r, x, y) { c.save(); c.strokeStyle = '#a89070'; c.lineWidth = 1.6; c.globalAlpha = 0.85; c.beginPath(); for (let i = 0; i <= 6; i++) { c.moveTo(x - 60 + i * 20, y - 230); c.quadraticCurveTo(x - 50 + i * 18, y - 150, x - 40 + i * 14, y - 90); } for (let j = 0; j < 5; j++) { const yy = y - 220 + j * 30; c.moveTo(x - 60 + j * 4, yy); c.quadraticCurveTo(x, yy + 14, x + 60 - j * 6, yy); } c.stroke(); c.restore(); },
    anchor(c, r, x, y) { c.beginPath(); c.rect(x - 5, y - 110, 10, 96); ink(c, '#5a6268', 2.4); c.beginPath(); c.moveTo(x - 46, y - 40); c.quadraticCurveTo(x, y + 8, x + 46, y - 40); c.lineWidth = 10; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#5a6268'; c.stroke(); c.beginPath(); c.arc(x, y - 116, 10, 0, 6.283); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#5a6268'; c.stroke(); },
    sarco(c, r, x, y, s = 1, ajar = false) { const w = 150 * s, h = 58 * s; c.beginPath(); c.rect(x - w / 2, y - h, w, h); ink(c, '#857a68', 3); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + w * 0.2, y - h, w * 0.3, h);
      strokes(c, [x - w / 2 + 10, y - h + 14, x + w / 2 - 10, y - h + 14], 2, 0.4); const lx = ajar ? 24 * s : 0; poly(c, [x - w / 2 - 8 + lx, y - h, x + w / 2 + 8 + lx, y - h, x + w / 2 - 4 + lx, y - h - 16 * s, x - w / 2 + 4 + lx, y - h - 16 * s]); ink(c, '#9a8e7a', 3);
      c.beginPath(); c.ellipse(x + lx, y - h - 16 * s, 22 * s, 6 * s, 0, Math.PI, 0); ink(c, '#a89c86', 2); },
    urn(c, r, x, y, s = 1) { c.beginPath(); c.moveTo(x - 10 * s, y); c.quadraticCurveTo(x - 26 * s, y - 30 * s, x - 10 * s, y - 52 * s); c.lineTo(x - 14 * s, y - 60 * s); c.lineTo(x + 14 * s, y - 60 * s); c.lineTo(x + 10 * s, y - 52 * s); c.quadraticCurveTo(x + 26 * s, y - 30 * s, x + 10 * s, y); c.closePath(); ink(c, '#8a5a3a', 2.4); strokes(c, [x - 18 * s, y - 30 * s, x + 18 * s, y - 30 * s], 3, 0.5, '#d8b46a'); },
    candles(c, r, x, y) { for (let i = 0; i < 3; i++) { const cx = x + (i - 1) * 16, hh = 18 + r() * 16; c.beginPath(); c.rect(cx - 4, y - hh, 8, hh); ink(c, '#e8dcc0', 1.6); } },
    statue(c, r, x, y, s = 1, broken = true) { c.beginPath(); c.rect(x - 40 * s, y - 40 * s, 80 * s, 40 * s); ink(c, '#7a7466', 3);
      const top = broken ? y - 150 * s : y - 210 * s; poly(c, [x - 24 * s, y - 40 * s, x - 20 * s, top + 30 * s, x - 8 * s, top, x + 14 * s, top + 8 * s, x + 22 * s, y - 40 * s]); ink(c, '#9a9484', 3);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + 2 * s, top, 20 * s, y - 40 * s - top); if (broken) strokes(c, [x - 8 * s, top, x + 4 * s, top + 16 * s, x + 4 * s, top + 16 * s, x + 14 * s, top + 8 * s], 2.4, 0.7); },
    bones(c, r, x, y, s = 1) { for (let i = 0; i < 6; i++) { const bx = x + (r() - 0.5) * 80 * s, by = y - r() * 10, a = r() * 3.14; c.save(); c.translate(bx, by); c.rotate(a); c.beginPath(); c.rect(-16 * s, -2.5 * s, 32 * s, 5 * s); ink(c, '#e4d8bc', 1.6); c.restore(); }
      P.skull(c, r, x - 10 * s, y - 4, 0.9 * s); P.skull(c, r, x + 22 * s, y - 2, 0.7 * s); },
    skull(c, r, x, y, s = 1) { c.beginPath(); c.arc(x, y - 12 * s, 11 * s, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(x + 7 * s, y); c.lineTo(x - 7 * s, y); c.closePath(); ink(c, '#efe4c8', 2); c.fillStyle = INK; c.beginPath(); c.arc(x - 4 * s, y - 11 * s, 2.6 * s, 0, 6.283); c.arc(x + 4 * s, y - 11 * s, 2.6 * s, 0, 6.283); c.fill(); },
    totem(c, r, x, y, s = 1) { c.beginPath(); c.rect(x - 4 * s, y - 170 * s, 8 * s, 170 * s); ink(c, '#6a4a2e', 2.4); P.skull(c, r, x, y - 150 * s, 1.3 * s); c.beginPath(); c.moveTo(x + 4 * s, y - 128 * s); c.lineTo(x + 34 * s, y - 120 * s); c.lineTo(x + 30 * s, y - 80 * s); c.lineTo(x + 4 * s, y - 92 * s); ink(c, '#8a3a2a', 2); },
    throne(c, r, x, y, s = 1) { c.beginPath(); c.rect(x - 50 * s, y - 60 * s, 100 * s, 60 * s); ink(c, '#5a4030', 3); c.beginPath(); c.rect(x - 40 * s, y - 170 * s, 80 * s, 112 * s); ink(c, '#4e3626', 3);
      for (let i = 0; i < 5; i++) P.skull(c, r, x - 36 * s + i * 18 * s, y - 168 * s, 0.8 * s); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * 40 * s, y - 170 * s); c.quadraticCurveTo(x + d * 70 * s, y - 200 * s, x + d * 62 * s, y - 230 * s); c.lineWidth = 8 * s; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5 * s; c.strokeStyle = '#efe4c8'; c.stroke(); } },
    brazier(c, r, x, y) { c.beginPath(); c.moveTo(x - 30, y - 60); c.lineTo(x + 30, y - 60); c.lineTo(x + 20, y - 38); c.lineTo(x - 20, y - 38); c.closePath(); ink(c, '#4a4440', 2.6); strokes(c, [x - 12, y - 38, x - 20, y, x + 12, y - 38, x + 20, y], 4, 1, '#3a3430'); c.fillStyle = '#c84a2a'; c.beginPath(); c.ellipse(x, y - 60, 26, 6, 0, 0, 6.283); c.fill(); },
    column(c, r, x, y, s = 1, hh = 230) { const w = 46 * s; c.beginPath(); c.rect(x - w / 2, y - hh * s, w, hh * s); ink(c, '#a8a898', 3); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + w * 0.1, y - hh * s, w * 0.35, hh * s);
      strokes(c, [x - w * 0.2, y - hh * s + 8, x - w * 0.2, y - 8, x + w * 0.05, y - hh * s + 8, x + w * 0.05, y - 8], 2, 0.3); c.beginPath(); c.rect(x - w * 0.7, y - 18 * s, w * 1.4, 18 * s); ink(c, '#b4b4a4', 2.6);
      poly(c, [x - w / 2, y - hh * s, x - w * 0.2, y - hh * s - 18 * s, x + w * 0.1, y - hh * s - 6 * s, x + w / 2, y - hh * s - 22 * s, x + w / 2, y - hh * s]); ink(c, '#a8a898', 2.6); },
    vines(c, r, x, y, n = 5, len = 200) { c.save(); c.lineCap = 'round'; for (let i = 0; i < n; i++) { const vx = x + (i - n / 2) * 22 + r() * 10, l = len * (0.5 + r() * 0.6); c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.moveTo(vx, y); c.quadraticCurveTo(vx + 14, y + l * 0.5, vx - 4, y + l); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#4e7a3a'; c.stroke();
      for (let j = 1; j < 5; j++) { const t = j / 5, lx = vx + 14 * 2 * t * (1 - t) - 4 * t * t, ly = y + l * t; c.fillStyle = j % 2 ? '#5f8f44' : '#3f6a30'; c.beginPath(); c.ellipse(lx + (j % 2 ? 6 : -6), ly, 6, 3.4, j % 2 ? 0.5 : -0.5, 0, 6.283); c.fill(); } } c.restore(); },
    roots(c, r, x, y, w = 200) { c.save(); c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const rx = x - w / 2 + r() * w; c.lineWidth = 12 - i; c.strokeStyle = INK; c.beginPath(); c.moveTo(rx, y - 260 + r() * 40); c.bezierCurveTo(rx + 40, y - 180, rx - 50, y - 90, rx + (r() - 0.5) * 60, y); c.stroke(); c.lineWidth = 8 - i; c.strokeStyle = '#6a4a30'; c.stroke(); } c.restore(); },
    beams(c, r, x, y, w = 220, hh = 250) { for (const d of [-1, 1]) { c.beginPath(); c.rect(x + d * w / 2 - 14, y - hh, 28, hh); ink(c, '#7a5632', 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + d * w / 2 + 2, y - hh, 12, hh); }
      c.beginPath(); c.rect(x - w / 2 - 30, y - hh - 26, w + 60, 30); ink(c, '#86603a', 3); strokes(c, [x - w / 2 + 14, y - hh + 4, x - w / 2 + 60, y - hh - 24, x + w / 2 - 14, y - hh + 4, x + w / 2 - 60, y - hh - 24], 10, 1, '#6a4a2a'); },
    rails(c, r, x, y, w = 420) { strokes(c, [x - w / 2, y - 4, x + w / 2, y - 4], 5, 1, '#5a5652'); for (let i = 0; i < w / 34; i++) { c.fillStyle = '#5a3e24'; c.fillRect(x - w / 2 + i * 34, y - 8, 12, 10); } },
    cart(c, r, x, y) { P.rails(c, r, x, y, 260); poly(c, [x - 60, y - 70, x + 60, y - 70, x + 50, y - 22, x - 50, y - 22]); ink(c, '#6a6460', 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 10, y - 70, 40, 48);
      for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * 34, y - 16, 13, 0, 6.283); ink(c, '#3a3632', 2.6); } for (let i = 0; i < 6; i++) rock(c, r, x - 40 + i * 16, y - 68, 22, 16, '#4a4c56', 1.8); },
    crystals(c, r, x, y, s = 1, col = '#9ad0ff') { for (let i = 0; i < 5; i++) { const cx = x + (i - 2) * 16 * s, hh = (40 + r() * 60) * s * (i === 2 ? 1.5 : 1), lean = (i - 2) * 0.16; c.save(); c.translate(cx, y); c.rotate(lean); poly(c, [-9 * s, 0, -7 * s, -hh * 0.8, 0, -hh, 7 * s, -hh * 0.8, 9 * s, 0]); ink(c, col, 2.2); c.fillStyle = 'rgba(255,255,255,.4)'; poly(c, [-6 * s, -4, -4 * s, -hh * 0.78, 0, -hh * 0.96]); c.fill(); c.restore(); } },
    vein(c, r, x, y) { rock(c, r, x, y, 260, 200, '#3e3e48'); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#d8b04a' : '#9ad0ff'; c.beginPath(); c.ellipse(x - 90 + r() * 180, y - 40 - r() * 130, 8, 4, r() * 3, 0, 6.283); c.fill(); } P.crystals(c, r, x - 70, y - 4, 1.1); P.crystals(c, r, x + 80, y - 2, 0.9); },
    pick(c, r, x, y) { c.save(); c.translate(x, y); c.rotate(-0.4); c.beginPath(); c.rect(-3, -90, 6, 90); ink(c, '#7a5632', 2); c.beginPath(); c.moveTo(-34, -84); c.quadraticCurveTo(0, -100, 34, -84); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#8a8a90'; c.stroke(); c.restore(); },
    hide(c, r, x, y) { poly(c, [x - 40, y - 230, x + 40, y - 230, x + 34, y - 150, x + 10, y - 130, x - 14, y - 146, x - 36, y - 138]); ink(c, '#a8784a', 2.6); c.fillStyle = '#c84a2a'; c.beginPath(); c.arc(x, y - 190, 12, 0, 6.283); c.fill(); },
  };
  // o que mora em cada sala (dx a partir do meio da sala: quem guarda fica em pé no meio, os móveis em volta)
  const ROOM_PROPS = {
    gruta:  [[['crate', -190, 1], ['crate', -150, 0.8, -54], ['barrel', -250, 1], ['barrel', 200, 0.9], ['crate', 250, 1.1]], [['boat', -190], ['net', 230], ['barrel', 170, 0.8]], [['gold', 200, 1.2], ['anchor', -230], ['crate', -170, 0.8], ['barrel', 290, 0.9]]],
    cripta: [[['sarco', -230, 0.9], ['urn', 190, 1], ['urn', 230, 0.8], ['candles', 260]], [['sarco', 220, 0.9, 0, true], ['statue', -230, 0.9], ['urn', -170, 0.9]], [['sarco', 0, 1.25, -18], ['candles', -150], ['candles', 150], ['statue', -270, 1, 0, false], ['statue', 270, 1, 0, false]]],
    covil:  [[['bones', -200, 1], ['totem', 210, 1], ['skull', 260, 1.2]], [['hide', -220], ['bones', 190, 1.1], ['totem', -150, 0.9]], [['throne', 0, 1.1, -24], ['brazier', -200], ['brazier', 200], ['bones', 280, 1]]],
    ruina:  [[['column', -220, 1, 0, 230], ['column', 220, 1, 0, 160], ['vines', 200, -230]], [['statue', -210, 1], ['roots', 210], ['column', 260, 0.9, 0, 120]], [['roots', 0, -10, 360], ['column', -260, 1.05, 0, 250], ['column', 260, 1.05, 0, 250], ['statue', 0, 1.2, -6]]],
    mina:   [[['beams', 0], ['cart', -190], ['crystals', 230, 1]], [['beams', 0], ['rails', 0], ['pick', -200], ['crystals', -260, 0.8], ['crystals', 240, 1.1]], [['vein', 0], ['crystals', -250, 1.2], ['crystals', 260, 1], ['pick', 180]]],
  };
  // luzes próprias de cada covil, relativas ao meio da sala: [dx, dy acima do chão, raio, cor]
  const ACCENT = {
    gruta:  [[[260, 30, 0, 'water']], [[0, 30, 0, 'water']], [[200, 40, 120, 'gold']]],
    cripta: [[[260, 40, 90, 'candle']], [], [[-150, 40, 90, 'candle'], [150, 40, 90, 'candle']]],
    covil:  [[], [], [[-200, 70, 170, 'fire'], [200, 70, 170, 'fire']]],
    ruina:  [[[200, 160, 110, 'moss']], [[210, 120, 110, 'moss']], [[0, 120, 150, 'moss']]],
    mina:   [[[230, 50, 110, 'crystal']], [[-260, 40, 100, 'crystal'], [240, 50, 110, 'crystal']], [[-250, 50, 130, 'crystal'], [260, 50, 120, 'crystal'], [0, 120, 150, 'crystal']]],
  };
  const ACC_COL = { water: 'rgba(110,190,255,.9)', gold: 'rgba(255,214,110,.95)', candle: 'rgba(200,255,190,.9)', fire: 'rgba(255,150,70,.95)', moss: 'rgba(150,255,150,.9)', crystal: 'rgba(140,210,255,.95)' };

  // uma sala inteira num contexto já posicionado (0,0 = meio da sala no pé da parede do fundo)
  function paintRoom(c, kind, room, r) { for (const it of (ROOM_PROPS[kind] || ROOM_PROPS.gruta)[room] || []) { const fn = P[it[0]]; if (!fn) continue; if (it[0] === 'vines') fn(c, r, it[1], it[2]); else if (it[0] === 'roots') fn(c, r, it[1], it[2] || 0, it[3]); else fn(c, r, it[1], it[3] || 0, it[2], it[4]); } }

  // ---------- camadas ----------
  function paintFar(c, tw, T, r) {
    const top = mixc(T.wall2, '#000000', 0.55), gr = c.createLinearGradient(0, 0, 0, BASE); gr.addColorStop(0, top); gr.addColorStop(1, T.wall2); c.fillStyle = gr; c.fillRect(0, 0, tw, BASE + 4);
    for (let i = 0; i < 9; i++) { const x = r() * tw, w = 160 + r() * 220, h = 160 + r() * 200; for (const o of [0, -tw, tw]) rock(c, r, x + o, BASE + 4, w, h, sh(T.wall2, -0.1 + r() * 0.12), 2.4); }
    const segs = []; for (let i = 0; i < 40; i++) { const x = r() * tw, y = 40 + r() * (BASE - 80); segs.push(x, y, x + 30 + r() * 50, y + 6 + r() * 14); } strokes(c, segs, 2, 0.22);
  }
  function paintNear(c, tw, T, r) {
    // teto: a rocha desce em bicos (a sala é baixa); embaixo: pedras grandes encostadas na parede do fundo
    c.fillStyle = sh(T.wall, -0.35); c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= tw; x += 30) c.lineTo(x, 40 + Math.sin(x * 0.02) * 12 + r() * 16); c.lineTo(tw, 0); c.closePath(); c.fill();
    for (let i = 0; i < 16; i++) { const x = (i + r() * 0.6) * tw / 16; stalactite(c, x, 34, 14 + r() * 20, 30 + r() * 70, sh(T.wall, -0.15 + r() * 0.1)); }
    for (let i = 0; i < 6; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 6; rock(c, r, x, BASE + 2, 120 + r() * 90, 50 + r() * 50, sh(T.wall, -0.08 + r() * 0.1)); }
  }
  function paintGround(c, tw, T, r) {
    const gr = c.createLinearGradient(0, BASE, 0, H0); gr.addColorStop(0, sh(T.floor, -0.2)); gr.addColorStop(0.3, T.floor); gr.addColorStop(1, sh(T.floor, -0.45)); c.fillStyle = gr; c.fillRect(0, BASE, tw, H0 - BASE);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, BASE, tw, 6);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.14})`; c.beginPath(); c.ellipse(r() * tw, BASE + 14 + r() * (H0 - BASE - 20), 3 + r() * 7, 1.6 + r() * 3, 0, 0, 6.283); c.fill(); }
    for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.06})`; c.beginPath(); c.ellipse(r() * tw, BASE + 20 + r() * (H0 - BASE - 30), 4 + r() * 8, 2 + r() * 2, 0, 0, 6.283); c.fill(); }
    const segs = []; for (let i = 0; i < 8; i++) { const x = r() * tw, y = BASE + 30 + r() * 80; segs.push(x, y, x + 20 + r() * 40, y + r() * 8); } strokes(c, segs, 1.6, 0.3);
  }
  function paintFront(c, tw, T, r) { for (let i = 0; i < 9; i++) { const x = (i + r() * 0.7) * tw / 9; if (r() < 0.55) stalagmite(c, x, H0 + 4, 26 + r() * 24, 40 + r() * 46, sh(T.wall2, -0.35)); else rock(c, r, x, H0 + 6, 80 + r() * 60, 30 + r() * 26, sh(T.wall2, -0.4)); } }
  // arco entre duas salas: pedra bruta (gruta, covil), blocos (cripta, ruína) ou escoras de madeira (mina)
  function paintDoor(c, T, kind, r) {
    if (kind === 'mina') { P.beams(c, r, 0, 4, 240, 300); return; }
    const blocks = kind === 'cripta' || kind === 'ruina', col = blocks ? (kind === 'ruina' ? '#8a8a7a' : '#7a7062') : T.wall;
    for (const d of [-1, 1]) {
      if (blocks) { for (let j = 0; j < 7; j++) { c.beginPath(); c.rect(d * 140 - 34 + (j % 2) * 4, -j * 46 - 44, 68, 44); ink(c, sh(col, (j % 2) * 0.06 - 0.04), 2.6); } }
      else rock(c, r, d * 140, 6, 110, 330, sh(col, -0.04), 3);
    }
    if (blocks) { c.beginPath(); c.moveTo(-180, -320); c.quadraticCurveTo(0, -400, 180, -320); c.lineTo(180, -290); c.quadraticCurveTo(0, -364, -180, -290); c.closePath(); ink(c, col, 3); if (kind === 'ruina') P.vines(c, r, 60, -330, 4, 150); }
    else { c.beginPath(); c.moveTo(-190, -300); c.quadraticCurveTo(0, -400, 190, -300); c.lineTo(190, -260); c.quadraticCurveTo(0, -350, -190, -260); c.closePath(); ink(c, sh(col, -0.1), 3); }
    if (kind === 'covil') { P.skull(c, r, -140, -300, 1.2); P.skull(c, r, 140, -300, 1.2); }
  }
  // a boca do covil, vista de dentro: a luz de fora na cor da hora (repintada quando a hora muda)
  function paintExit(c, T, kind, r, light) {
    const L = light, sky = L.night > 0.5 ? ['#1e2a40', '#2c3c58'] : L.dusk > 0.3 ? ['#e8a070', '#f4d0a0'] : ['#b8d4e8', '#eef0d8'];
    const pts = [-130, 8, -136, -150, -96, -250, -20, -296, 60, -282, 118, -220, 138, -120, 132, 8];
    poly(c, pts); const gr = c.createLinearGradient(0, -300, 0, 0); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); c.fillStyle = gr; c.fill();
    c.save(); poly(c, pts); c.clip();
    c.fillStyle = L.night > 0.5 ? '#2a3a2a' : '#7a9a5a'; c.beginPath(); c.moveTo(-140, -40); c.quadraticCurveTo(-40, -70, 40, -50); c.quadraticCurveTo(100, -40, 140, -60); c.lineTo(140, 10); c.lineTo(-140, 10); c.fill();
    c.fillStyle = L.night > 0.5 ? '#3a3a32' : '#c8b07a'; c.beginPath(); c.moveTo(-40, 10); c.lineTo(-10, -44); c.lineTo(20, -44); c.lineTo(70, 10); c.fill();       // a estrada lá fora
    c.restore();
    rock(c, r, -170, 10, 130, 330, T.wall); rock(c, r, 170, 10, 130, 300, sh(T.wall, -0.06)); c.fillStyle = sh(T.wall, -0.3); c.beginPath(); c.moveTo(-200, -230); c.quadraticCurveTo(0, -380, 200, -220); c.lineTo(200, -400); c.lineTo(-200, -400); c.fill();
    poly(c, pts); ink(c, null, 3);
  }

  // a boca do covil vista da estrada (0,0 = pé na beira de trás): o morro de pedra, a abertura escura e o jeito de cada covil
  function paintMouth(c, r, id) {
    const C = AoB.Data.caves[id] || AoB.Data.caves.campos, T = C.tone, kind = C.kind;
    rock(c, r, 0, 8, 420, 290, sh(T.wall, 0.04)); rock(c, r, -170, 8, 230, 190, sh(T.wall, -0.06)); rock(c, r, 175, 8, 250, 220, T.wall);
    const hole = [-66, 8, -72, -110, -40, -160, 0, -172, 42, -158, 72, -108, 68, 8];
    poly(c, hole); const gr = c.createLinearGradient(0, -170, 0, 8); gr.addColorStop(0, '#050404'); gr.addColorStop(1, '#1c1412'); c.fillStyle = gr; c.fill(); ink(c, null, 3);
    if (kind === 'mina') { P.beams(c, r, 0, 8, 150, 180); P.rails(c, r, 40, 14, 260); P.cart(c, r, 200, 14); P.pick(c, r, -160, 10); }
    else if (kind === 'cripta') { for (const d of [-1, 1]) P.column(c, r, d * 92, 8, 0.75, 210); c.beginPath(); c.rect(-128, -192, 256, 28); ink(c, '#8a806e', 3); poly(c, [-138, -192, 0, -250, 138, -192]); ink(c, '#9a8e7a', 3); P.urn(c, r, -170, 10, 0.9); P.skull(c, r, 0, -204, 1); }
    else if (kind === 'covil') { P.totem(c, r, -120, 10, 0.95); P.totem(c, r, 124, 10, 0.85); P.bones(c, r, 175, 12, 0.9); P.hide(c, r, -175, 40); }
    else if (kind === 'ruina') { c.beginPath(); c.moveTo(-104, 8); c.lineTo(-104, -130); c.quadraticCurveTo(0, -230, 104, -130); c.lineTo(104, 8); c.lineTo(80, 8); c.lineTo(80, -122); c.quadraticCurveTo(0, -200, -80, -122); c.lineTo(-80, 8); c.closePath(); ink(c, '#8a8a7a', 3); P.vines(c, r, 10, -196, 5, 150); P.column(c, r, 190, 10, 0.8, 120); }
    else { P.crate(c, r, 140, 10, 0.9); P.barrel(c, r, 190, 10, 0.85); P.anchor(c, r, -170, 12); P.net(c, r, -120, 40); }
    // tochas dos dois lados da entrada (a chama é viva: R.CaveArt.flame, na estrada)
    for (const d of [-1, 1]) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(d * 100 - d * 8, -70); c.lineTo(d * 100, -110); c.stroke(); c.strokeStyle = '#5a4030'; c.lineWidth = 3; c.stroke(); }
  }
  const MOUTH_TORCH = [[-100, -112], [100, -112]];
  function flame(c, x, y, t) { const f = 0.85 + Math.sin(t * 13 + x) * 0.1 + Math.sin(t * 7.3 + x * 0.3) * 0.08; c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(x - 8, y + 4); c.quadraticCurveTo(x - 9, y - 14 * f, x, y - 26 * f); c.quadraticCurveTo(x + 9, y - 14 * f, x + 8, y + 4); c.fill(); c.fillStyle = '#ffd77a'; c.beginPath(); c.moveTo(x - 4, y + 4); c.quadraticCurveTo(x - 4, y - 6 * f, x, y - 14 * f); c.quadraticCurveTo(x + 4, y - 6 * f, x + 4, y + 4); c.fill(); }

  function glowSprite(col) { const s = AoB.canvas(128, 128), x = s.getContext('2d'), gr = x.createRadialGradient(64, 64, 3, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return s; }

  class Cave {
    /** o: { id (terra: costa|campos|ermo|bosque|serra), time, weather } */
    constructor(o) {
      const C = AoB.Data.caves[o.id] || AoB.Data.caves.campos;
      this.id = C.id; this.kind = C.kind; this.T = C.tone; this.time = o.time === undefined ? 10 : o.time;
      this.w = 0; this.h = 0; this.k = 1; this.t = 0; this.dpr = 1; this.caches = {}; this.far = null; this.near = null; this.ground = null; this.front = null;
      this.chest = 'shut';      // 'shut' (o chefe ainda guarda) | 'ready' (pode abrir) | 'open'
      this.lid = 0;             // 0..1, a tampa abrindo
      this.cleared = [false, false, false];
      this.acc = [];            // luzes próprias do covil no mundo: { x, y, r, col }
      ROOMS.forEach((rx, i) => { for (const a of (ACCENT[this.kind] || [])[i] || []) this.acc.push({ x: rx + a[0], y: BASE - a[1], r: a[2], col: a[3] }); });
      this._sprites(); this.dark = new R.Darkness({ scroll: true });
      if (AoB.Gfx) AoB.Gfx.track(this);
    }
    _sprites() { this.glow = glowSprite('rgba(255,170,80,.95)'); this.glowC = {}; for (const k in ACC_COL) this.glowC[k] = glowSprite(ACC_COL[k]); this.glowDay = glowSprite('rgba(255,250,225,.9)'); }
    gfxReset() { this._sprites(); this.dark.gfxReset(); if (this.w) this.resize(this.w, this.h, this.dpr); }
    get light() { return R.Sky.light(this.time); }
    setTime(time) { if (time === this.time) return; const a = this.light.night > 0.5; this.time = time; if (this.w && (this.light.night > 0.5) !== a) this._paintExit(); }
    resize(w, h, dpr) { this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this._paintTiles(); this._paintProps(); }
    _canvas(wu, hu) { const s = Math.min(2, this.k * this.dpr), cv = AoB.canvas(Math.max(1, wu * s), Math.max(1, hu * s)), x = cv.getContext('2d'); x.scale(s, s); x.lineJoin = 'round'; x.lineCap = 'round'; return { cv, x }; }
    _rng(key) { const s = AoB.makeRng((AoB.hashStr(this.id + '|' + key) >>> 0) || 1); return () => s.next(); }
    _mk(key, wu, hu, ax, ay, fn) { const { cv, x } = this._canvas(wu, hu); x.translate(ax, ay); fn(x, this._rng(key)); this.caches[key] = { cv, wu, hu, ax, ay }; }
    _paintTiles() {
      const T = this.T; let o = this._canvas(1100, BASE + 4); paintFar(o.x, 1100, T, this._rng('far')); this.far = { cv: o.cv, tw: 1100 };
      o = this._canvas(1000, BASE + 4); paintNear(o.x, 1000, T, this._rng('near')); this.near = { cv: o.cv, tw: 1000 };
      o = this._canvas(420, H0 - BASE); o.x.translate(0, -BASE); paintGround(o.x, 420, T, this._rng('ground')); this.ground = { cv: o.cv, tw: 420 };
      o = this._canvas(900, 90); o.x.translate(0, -(H0 - 90)); paintFront(o.x, 900, T, this._rng('front')); this.front = { cv: o.cv, tw: 900 };
    }
    _paintProps() {
      for (let i = 0; i < 3; i++) this._mk('room' + i, 760, 470, 380, 440, (x, r) => paintRoom(x, this.kind, i, r));
      this._mk('door', 440, 440, 220, 420, (x, r) => paintDoor(x, this.T, this.kind, r));
      this._paintExit();
    }
    _paintExit() { this._mk('exit', 520, 440, 260, 420, (x, r) => paintExit(x, this.T, this.kind, r, this.light)); }
    update(dt) { this.t += dt; const want = this.chest === 'open' ? 1 : 0; this.lid += (want - this.lid) * Math.min(1, dt * 5); }
    _stamp(c, key, x, y) { const C = this.caches[key]; if (C) c.drawImage(C.cv, x - C.ax, y - C.ay, C.wu, C.hu); }

    /** Tudo o que fica ATRÁS dos personagens. camX em unidades do mundo (centro da tela). */
    drawBack(c, camX) {
      const w = this.w, h = this.h, k = this.k, t = this.t, T = this.T;
      if (!this.far) return;
      c.fillStyle = mixc(T.wall2, '#000000', 0.7); c.fillRect(0, 0, w, h);
      const layer = (L, par, y0, hu) => { const tw = L.tw * k; let x0 = ((-camX * par * k) % tw + tw) % tw - tw; for (let x = x0; x < w; x += tw) c.drawImage(L.cv, x, y0 * k, tw, hu * k); };
      layer(this.far, 0.55, 0, BASE + 4);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      const vl = camX - w / k / 2 - 10, vr = camX + w / k / 2 + 10;
      const Nn = this.near; for (let x = Math.floor(vl / Nn.tw) * Nn.tw; x < vr; x += Nn.tw) c.drawImage(Nn.cv, x, 0, Nn.tw, BASE + 4);
      const G = this.ground; for (let gx = Math.floor(vl / G.tw) * G.tw; gx < vr; gx += G.tw) c.drawImage(G.cv, gx, BASE, G.tw, H0 - BASE);
      // as duas pontas são rocha maciça (o covil acaba de verdade)
      c.fillStyle = mixc(T.wall2, '#000000', 0.5); if (vl < 70) c.fillRect(vl - 10, 0, 80 - vl, H0); if (vr > WORLD_W - 40) c.fillRect(WORLD_W - 40, 0, vr - WORLD_W + 60, H0);
      if (EXIT + 240 > vl && EXIT - 240 < vr) this._stamp(c, 'exit', EXIT, BASE + 10);
      for (const d of DOORS) if (d + 230 > vl && d - 230 < vr) this._stamp(c, 'door', d, BASE + 10);
      ROOMS.forEach((rx, i) => { if (rx + 380 > vl && rx - 380 < vr) this._stamp(c, 'room' + i, rx, BASE + 30); });
      // a água da gruta: espelho raso no chão da sala do meio, com o brilho andando
      if (T.water) { const x0 = ROOMS[1] - 260, x1 = ROOMS[1] + 260; if (x1 > vl && x0 < vr) { c.fillStyle = 'rgba(70,130,170,.55)'; c.beginPath(); c.ellipse(ROOMS[1], WALK + 30, 270, 22, 0, 0, 6.283); c.fill(); c.strokeStyle = 'rgba(200,235,255,.5)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const xx = x0 + 60 + ((i * 83 + t * 24) % 400); c.moveTo(xx, WALK + 26 + (i % 3) * 6); c.lineTo(xx + 26, WALK + 26 + (i % 3) * 6); } c.stroke(); } }
      // tochas na parede (a chama é viva; o suporte, um traço)
      for (const tx of TORCH) if (tx > vl - 40 && tx < vr + 40) this._torch(c, tx, TORCH_Y);
      // o baú do fundo
      if (CHEST + 80 > vl && CHEST - 80 < vr) this._chest(c, CHEST, WALK - 6);
      // gotas caindo do teto (posições do tempo, sem alocar)
      c.fillStyle = 'rgba(190,220,240,.75)';
      for (let i = 0; i < DRIPS.length; i++) { const x = DRIPS[i]; if (x < vl || x > vr) continue; const ph = (t / (2.6 + (i % 4) * 0.7) + i * 0.37) % 1; if (ph < 0.55) { const y = 80 + ph / 0.55 * (WALK - 70); c.fillRect(x - 1.2, y, 2.4, 6); } else if (ph < 0.7) { const a = (ph - 0.55) / 0.15; c.globalAlpha = 1 - a; c.beginPath(); c.ellipse(x, WALK + 14, 4 + a * 14, 1.5 + a * 3, 0, 0, 6.283); c.fill(); c.globalAlpha = 1; } }
      c.restore();
    }
    _torch(c, x, y) {
      const t = this.t;
      c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 10, y + 40); c.lineTo(x, y + 6); c.stroke(); c.strokeStyle = '#5a4030'; c.lineWidth = 3; c.stroke();
      flame(c, x, y, t);
    }
    _chest(c, x, y) {
      const lid = this.lid, w = 84, h = 46;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + 4, 54, 8, 0, 0, 6.283); c.fill();
      c.beginPath(); c.rect(x - w / 2, y - h, w, h); ink(c, '#7a4e2a', 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 10, y - h, w / 2 - 10, h);
      strokes(c, [x - w / 2 + 12, y - h, x - w / 2 + 12, y, x + w / 2 - 12, y - h, x + w / 2 - 12, y], 6, 1, '#3a3430');
      if (lid > 0.5) { c.fillStyle = '#f2cf62'; c.beginPath(); c.ellipse(x, y - h + 2, w * 0.4, 6, 0, 0, 6.283); c.fill(); }
      // a tampa: gira para trás pela dobradiça de trás (canto de cima à esquerda), até ficar de pé
      c.save(); c.translate(x - w / 2, y - h); c.rotate(-lid * 1.7);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -12); c.quadraticCurveTo(w / 2, -30, w, -12); c.lineTo(w, 0); c.closePath(); ink(c, '#8a5a32', 3);
      strokes(c, [12, -2, 12, -17, w - 12, -2, w - 12, -17], 6, 1, '#3a3430'); c.restore();
      if (lid < 0.5) { c.fillStyle = '#d8a83a'; c.beginPath(); c.rect(x - 7, y - h - 6, 14, 14); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    }

    /** Escuridão, brilhos e a camada da frente — por cima dos personagens. focus = herói. */
    drawFront(c, camX, focus) {
      const w = this.w, h = this.h, k = this.k, t = this.t, L = this.light;
      if (!this.far) return;
      const vl = camX - w / k / 2 - 40, vr = camX + w / k / 2 + 40, sx = wx => (wx - camX) * k + w / 2;
      const Fr = this.front, ftw = Fr.tw * k; let fx0 = ((-camX * 1.2 * k) % ftw + ftw) % ftw - ftw; for (let x = fx0; x < w; x += ftw) c.drawImage(Fr.cv, x, h - 90 * k, ftw, 90 * k);
      // dentro do covil é sempre noite: só as tochas, a boca (de dia) e o brilho de cada covil recortam o escuro
      const D = this.dark, dl = camX - w / k * 0.85 - 200, dr = camX + w / k * 0.85 + 200;
      if (D.begin(w, h, mixc(this.T.wall2, '#000000', 0.82), 0.74, 0.38, camX * k)) {
        for (const tx of TORCH) if (tx > dl && tx < dr) D.hole(sx(tx), (TORCH_Y - 10) * k, 190 * k, 0.92, 0.6);
        if (EXIT > dl && EXIT < dr) D.hole(sx(EXIT), (BASE - 120) * k, 300 * k, L.night > 0.5 ? 0.45 : 0.95, 0.1);
        for (const a of this.acc) if (a.x > dl && a.x < dr && a.r) D.hole(sx(a.x), a.y * k, a.r * k, a.col === 'fire' ? 0.95 : 0.7, a.col === 'fire' ? 0.6 : 0);
        if (this.chest !== 'shut' && CHEST > dl && CHEST < dr) D.hole(sx(CHEST), (WALK - 40) * k, 120 * k, 0.6, 0.3);
        if (focus) D.hole(sx(focus.x), (focus.y - 60) * k, 150 * k, 0.4);
        D.draw(c);
      }
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); c.globalCompositeOperation = 'lighter';
      const glow = (img, x, y, r, a) => { if (a <= 0.01 || x + r < vl || x - r > vr) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
      for (const tx of TORCH) glow(this.glow, tx, TORCH_Y - 10, 46 + Math.sin(t * 11 + tx) * 4, 0.55);
      if (L.night <= 0.5) glow(this.glowDay, EXIT, BASE - 130, 170, 0.35);
      for (const a of this.acc) { const img = this.glowC[a.col]; if (a.col === 'water') { for (let i = 0; i < 5; i++) glow(img, a.x - 200 + i * 100 + Math.sin(t * 0.8 + i) * 20, WALK + 30, 26, 0.18 + Math.sin(t * 2 + i) * 0.08); continue; } glow(img, a.x, a.y, (a.r || 60) * 0.55 * (1 + Math.sin(t * (a.col === 'fire' ? 9 : 1.6) + a.x) * 0.06), a.col === 'fire' ? 0.6 : 0.42); }
      if (this.chest === 'ready') { const p = 0.5 + Math.sin(t * 3) * 0.2; glow(this.glowC.gold, CHEST, WALK - 40, 70, p); for (let i = 0; i < 5; i++) { const a = (t * 0.4 + i / 5) % 1; glow(this.glowC.gold, CHEST - 30 + i * 15, WALK - 40 - a * 80, 6, 1 - a); } }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.restore();
      // brasa no ar do covil quente; pó claro nos outros (devagar, poucos)
      const hot = !!this.T.heat; c.fillStyle = hot ? 'rgba(255,120,60,.5)' : 'rgba(220,220,200,.16)';
      for (let i = 0; i < 18; i++) { const x = ((i * 97 + t * (hot ? 14 : 6)) % (w + 40)) - 20, y = h * (0.2 + ((i * 53) % 60) / 100) + Math.sin(t * 0.7 + i) * 10 * k - (hot ? (t * 20 + i * 30) % (h * 0.5) : 0); c.fillRect(x, y, 2 * k, 2 * k); }
    }
    /** O que está sob um ponto do mundo (clique/toque): a saída ou o baú. */
    placeAt(wx, wy) {
      if (Math.abs(wx - EXIT) < 140 && wy > BASE - 300 && wy < H0) return { id: 'exit', x: EXIT };
      if (Math.abs(wx - CHEST) < 60 && wy > WALK - 90 && wy < WALK + 20) return { id: 'chest', x: CHEST };
      return null;
    }
  }
  Object.assign(Cave, { H0, BASE, WALK, NPC_Y, WORLD_W, EXIT, ROOMS, DOORS, CHEST });
  R.Cave = Cave;
  // para o fundo da luta (src/render/arena.js): a sala de quem luta, os móveis e as luzes dela
  R.CaveArt = { paintRoom, paintDoor, paintMouth, flame, MOUTH_TORCH, rock, stalactite, stalagmite, ACCENT, ACC_COL, glowSprite, sh, mixc, P };
})(typeof window !== 'undefined' ? window : globalThis);
