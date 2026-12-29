/* A Vila das Máscaras — o fundo (pedido do jogador: "melhore o fundo da parte inicial", do lugar das máscaras).
 * Antes a chegada era uma fileira de casas iguais sobre uma faixa cinza, com casas cortadas ao meio na emenda do ladrilho. Agora a
 * entrada tem uma vista própria: o mar, o morro de casas coloridas e, no alto, o Teatro das Máscaras. A vista é pintada uma vez e
 * fica para trás conforme se caminha; logo ali na frente o parapeito é baixo para não tapá-la. A ponta esquerda é um sobrado. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, Rg = R.Region, S = R.RegionScape;
  if (!Rg || !S) return;
  const { poly, ink, strokes, box, roof, mixc, INK } = Rg.kit, BASE = Rg.BASE, TAU = Math.PI * 2;

  const CREAM = '#f3e6d2', ROSE = '#c8607a', PLUM = '#5a2a58', WINE = '#8a2a42', TEAL = '#2e7a78', GOLD = '#e8b84a', TERRA = '#c0603a', WOOD = '#4a2e22';
  const WALLS = ['#f4ead8', '#e8a08a', '#e6c06a', '#8ab8b0', '#d890a8', '#f0d8b8'];
  const flat = (c, pts, col) => { poly(c, pts); c.fillStyle = col; c.fill(); };
  const dot = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); };
  const oval = (c, x, y, rx, ry, col) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = col; c.fill(); };

  /** Uma máscara de carnaval: olhos amendoados, sobrancelha dourada, metade de cada cor. (x, y) = meio; k = meia largura / 30. */
  function mask(c, x, y, k, left, right, brow = GOLD) {
    const shape = () => { c.beginPath(); c.moveTo(x, y - 36 * k); c.bezierCurveTo(x + 22 * k, y - 37 * k, x + 31 * k, y - 22 * k, x + 30 * k, y - 4 * k); c.bezierCurveTo(x + 29 * k, y + 18 * k, x + 14 * k, y + 36 * k, x, y + 40 * k);
      c.bezierCurveTo(x - 14 * k, y + 36 * k, x - 29 * k, y + 18 * k, x - 30 * k, y - 4 * k); c.bezierCurveTo(x - 31 * k, y - 22 * k, x - 22 * k, y - 37 * k, x, y - 36 * k); c.closePath(); };
    shape(); c.fillStyle = left; c.fill();
    c.save(); shape(); c.clip(); c.fillStyle = right; c.fillRect(x, y - 40 * k, 34 * k, 84 * k); c.restore();
    shape(); c.lineWidth = Math.max(1.4, 2.6 * k); c.strokeStyle = INK; c.stroke();
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(x + s * 5 * k, y - 5 * k); c.quadraticCurveTo(x + s * 13 * k, y - 16 * k, x + s * 23 * k, y - 11 * k); c.quadraticCurveTo(x + s * 17 * k, y + 1 * k, x + s * 5 * k, y - 5 * k); c.fillStyle = '#1a0e14'; c.fill();
      c.beginPath(); c.moveTo(x + s * 4 * k, y - 14 * k); c.quadraticCurveTo(x + s * 14 * k, y - 25 * k, x + s * 26 * k, y - 18 * k); c.lineWidth = 3 * k; c.lineCap = 'round'; c.strokeStyle = brow; c.stroke();
    }
    c.beginPath(); c.moveTo(x - 9 * k, y + 20 * k); c.quadraticCurveTo(x, y + 27 * k, x + 9 * k, y + 20 * k); c.lineWidth = 3 * k; c.lineCap = 'round'; c.strokeStyle = WINE; c.stroke();
    dot(c, x, y - 26 * k, 4 * k, brow);
  }

  // ---------- a vista da chegada (0,0 = meio da base, na linha do chão) ----------
  S.VISTA = S.VISTA || {};
  S.VISTA.mascaras = {
    at: 0.49, par: 0.25, w: 900, h: 390,      // at: fração da largura da tela (no celular o teatro foge do painel do herói)
    lights: [[0, -228], [-96, -270], [96, -270], [-78, -76], [70, -124]],   // só no meio: nas pontas o brilho caía em cima do portão e do varal
    mid0(c, tw, P, r) { midVila(c, tw, P, r, true); },
    paint(c, P) {
      const hz = (col, t = 0.12) => mixc(col, P.skyLow, t);
      const line = (pts, w, col) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
      const edge = hz('#3a2430', 0.25);                                            // contorno de longe: mais fraco que o dos objetos da frente
      const outline = (w = 1.6) => { c.lineWidth = w; c.strokeStyle = edge; c.lineJoin = 'round'; c.stroke(); };

      // o mar: some nas duas pontas para emendar no fundo (um degradê pintado uma vez)
      const fade = (col) => { const gr = c.createLinearGradient(-450, 0, 450, 0), m = /(\d+)\D+(\d+)\D+(\d+)/.exec(col), a = v => `rgba(${m[1]},${m[2]},${m[3]},${v})`; gr.addColorStop(0, a(0)); gr.addColorStop(0.2, a(1)); gr.addColorStop(0.8, a(1)); gr.addColorStop(1, a(0)); return gr; };
      c.fillStyle = fade(mixc('#3f78a0', P.skyLow, 0.22)); c.fillRect(-450, -124, 900, 124);
      c.fillStyle = fade(mixc('#8ab8c8', P.skyLow, 0.35)); c.fillRect(-450, -124, 900, 5);
      for (const [x, y, w] of [[-390, -100, 34], [-320, -82, 22], [-372, -62, 28], [334, -104, 30], [388, -76, 36], [318, -58, 20], [-300, -108, 18], [366, -46, 24]]) line([x, y, x + w, y], 2.4, hz('#e8f4f0', 0.25));
      // veleiros de vela listrada
      for (const [x, y, k] of [[-318, -88, 1], [356, -92, 0.8]]) {
        flat(c, [x - 26 * k, y, x + 28 * k, y, x + 18 * k, y + 10 * k, x - 18 * k, y + 10 * k], hz(WOOD, 0.15));
        line([x, y, x, y - 54 * k], 2.4, hz(WOOD, 0.15));
        flat(c, [x + 3 * k, y - 52 * k, x + 24 * k, y - 8 * k, x + 3 * k, y - 8 * k], hz(CREAM)); flat(c, [x + 3 * k, y - 36 * k, x + 16 * k, y - 8 * k, x + 9 * k, y - 8 * k, x + 3 * k, y - 22 * k], hz(ROSE));
        flat(c, [x - 3 * k, y - 44 * k, x - 22 * k, y - 8 * k, x - 3 * k, y - 8 * k], hz(CREAM, 0.2));
      }

      // o morro
      flat(c, [-304, 0, -288, -44, -244, -66, -226, -100, -170, -116, -150, -150, -104, -162, -88, -196, 90, -196, 112, -158, 158, -150, 186, -112, 238, -100, 262, -62, 300, -44, 322, 0], hz('#8f7a80', 0.18)); outline();
      flat(c, [40, -196, 90, -196, 112, -158, 158, -150, 186, -112, 238, -100, 262, -62, 300, -44, 322, 0, 120, 0, 96, -66, 66, -112], hz('#6c5a70', 0.16));

      // as casas em degraus: [meio, pé, largura, altura, cor, telhado (0 telha, 1 cúpula, 2 reto)]
      const cypress = (x, y, hh) => { oval(c, x, y - hh / 2, hh * 0.13, hh / 2, hz('#2f5a44', 0.1)); oval(c, x - 2, y - hh * 0.62, hh * 0.06, hh * 0.28, hz('#4a7a5a', 0.12)); };
      const house = ([x, y, w, h, col, top], i) => {
        const wall = hz(WALLS[col], 0.1);
        c.beginPath(); c.rect(x - w / 2, y - h, w, h); c.fillStyle = wall; c.fill(); outline(1.4);
        c.fillStyle = 'rgba(60,20,50,.14)'; c.fillRect(x + w * 0.14, y - h + 1, w * 0.36 - 1, h - 2);
        if (top === 0) { flat(c, [x - w / 2 - 5, y - h, x - w * 0.14, y - h - 17, x + w * 0.14, y - h - 17, x + w / 2 + 5, y - h], hz(TERRA, 0.1)); outline(1.4); }
        else if (top === 1) { c.beginPath(); c.arc(x, y - h, w * 0.34, Math.PI, 0); c.closePath(); c.fillStyle = hz(i % 2 ? '#3a78a8' : TEAL, 0.1); c.fill(); outline(1.4); dot(c, x, y - h - w * 0.34 - 3, 2.5, hz(GOLD)); }
        else { c.beginPath(); c.rect(x - w / 2 - 3, y - h - 6, w + 6, 6); c.fillStyle = hz('#d8b8a0', 0.1); c.fill(); outline(1.2); }
        for (const s of [-1, 1]) { c.fillStyle = hz('#3a2a40', 0.14); c.fillRect(x + s * w * 0.24 - 3.5, y - h + 9, 7, 10); c.fillStyle = hz(WALLS[(col + 3) % 6] === WALLS[0] ? ROSE : TEAL, 0.14); c.fillRect(x + s * w * 0.24 - 6, y - h + 9, 2.5, 10); }
        if (h > 32) { c.fillStyle = hz(WOOD, 0.14); c.fillRect(x - 4, y - 14, 8, 14); }
      };
      const terrace = (y, x0, x1) => { c.fillStyle = hz('#d8c8b8', 0.16); c.fillRect(x0, y - 1, x1 - x0, 6); c.fillStyle = 'rgba(60,20,50,.2)'; c.fillRect(x0, y + 5, x1 - x0, 3); };
      // fileira de cima, do meio e de baixo (de trás para a frente)
      terrace(-154, -146, -50); terrace(-154, 50, 148);
      cypress(-64, -156, 62); cypress(70, -156, 54);
      [[-124, -154, 40, 30, 0, 0], [-88, -154, 30, 38, 2, 2], [92, -154, 32, 34, 3, 1], [130, -154, 36, 28, 1, 0]].forEach(house);
      terrace(-108, -218, -44); terrace(-108, 46, 222);
      cypress(-226, -106, 58); cypress(206, -108, 66);
      [[-192, -108, 38, 30, 4, 0], [-150, -108, 40, 40, 0, 1], [-108, -108, 36, 32, 2, 0], [-68, -108, 34, 26, 5, 2], [70, -108, 34, 30, 0, 0], [112, -108, 38, 40, 4, 2], [156, -108, 40, 28, 2, 0], [190, -108, 26, 34, 3, 1]].forEach(house);
      terrace(-60, -282, -40); terrace(-60, 40, 290);
      [[-258, -60, 42, 30, 1, 0], [-214, -60, 40, 42, 3, 2], [-168, -60, 42, 30, 0, 0], [-124, -60, 36, 36, 5, 1], [-78, -60, 44, 28, 4, 0], [80, -60, 40, 34, 2, 0], [122, -60, 36, 40, 0, 1], [166, -60, 44, 28, 1, 0], [212, -60, 40, 36, 5, 2], [258, -60, 42, 28, 3, 0]].forEach(house);
      cypress(296, -46, 54);

      // a escadaria em zigue-zague até o teatro, com lanternas nas voltas
      const way = [-18, -30, 24, -66, -20, -108, 20, -152, 0, -196];
      line(way, 17, hz('#6c5a70', 0.16)); line(way, 13, hz('#efe0c4', 0.08));
      c.strokeStyle = hz('#a89080', 0.16); c.lineWidth = 1.4; c.beginPath();
      for (let i = 0; i + 3 < way.length; i += 2) { const [x0, y0, x1, y1] = way.slice(i, i + 4), len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
        for (let d = 7; d < len - 4; d += 8) { const x = x0 + (x1 - x0) * d / len, y = y0 + (y1 - y0) * d / len; c.moveTo(x - nx * 6, y - ny * 6); c.lineTo(x + nx * 6, y + ny * 6); } }
      c.stroke();
      for (const [x, y] of [[34, -66], [-30, -108], [30, -152]]) { line([x, y, x, y - 20], 2.2, hz(WOOD, 0.14)); oval(c, x, y - 24, 6, 8, hz('#e0503a', 0.05)); oval(c, x - 1.5, y - 26, 2, 3, '#ffd890'); }

      // o Teatro das Máscaras: a base, a fachada com colunas e o frontão redondo com a máscara grande
      flat(c, [-112, -196, 112, -196, 100, -184, -100, -184], hz('#6c5a70', 0.14));
      for (const s of [-1, 1]) {   // as torres
        const x = s * 96;
        c.beginPath(); c.rect(x - 17, -304, 34, 108); c.fillStyle = hz(s < 0 ? CREAM : '#e4d2c0', 0.06); c.fill(); outline(1.8);
        c.fillStyle = hz('#3a2a40', 0.1); for (const y of [-276, -238]) { c.beginPath(); c.arc(x, y - 8, 6, Math.PI, 0); c.rect(x - 6, y - 8, 12, 14); c.fill(); }
        flat(c, [x - 23, -304, x - 9, -332, x, -356, x + 9, -332, x + 23, -304], hz(ROSE, 0.05)); outline(1.8);
        flat(c, [x, -356, x + 9, -332, x + 23, -304, x, -304], hz(WINE, 0.06));
        dot(c, x, -359, 4.5, GOLD);
      }
      c.beginPath(); c.rect(-78, -268, 156, 72); c.fillStyle = hz(CREAM, 0.04); c.fill(); outline(1.8);
      for (const x of [-70, -44, 44, 70]) { c.fillStyle = hz(ROSE, 0.06); c.fillRect(x - 5, -262, 10, 66); c.fillStyle = hz(GOLD, 0.04); c.fillRect(x - 7, -264, 14, 6); c.fillRect(x - 7, -200, 14, 4); }
      c.beginPath(); c.moveTo(-26, -196); c.lineTo(-26, -228); c.arc(0, -228, 26, Math.PI, 0); c.lineTo(26, -196); c.closePath(); c.fillStyle = hz('#3a1a2a', 0.06); c.fill(); outline(1.8);
      c.beginPath(); c.moveTo(-18, -196); c.lineTo(-18, -226); c.arc(0, -226, 18, Math.PI, 0); c.lineTo(18, -196); c.closePath(); c.fillStyle = '#e8a858'; c.fill();
      for (const s of [-1, 1]) flat(c, [s * 18, -244, s * 2, -244, s * 6, -228, s * 18, -204], hz(WINE, 0.06));   // cortinas abertas
      // degraus
      for (let i = 0; i < 3; i++) { c.beginPath(); c.rect(-92 + i * 6, -196 - (i + 1) * 0 + i * 4, 184 - i * 12, 4); c.fillStyle = hz('#e8dccc', 0.08 + i * 0.03); c.fill(); }
      // o frontão: meio círculo com as plumas e a máscara
      for (const [a, len, col] of [[-2.72, 82, TEAL], [-2.34, 92, ROSE], [-1.98, 100, GOLD], [-1.57, 106, ROSE], [-1.16, 100, GOLD], [-0.8, 92, ROSE], [-0.42, 82, TEAL]]) {
        const x = Math.cos(a) * len, y = -272 + Math.sin(a) * len, bx = Math.cos(a) * 34, by = -272 + Math.sin(a) * 34, nx = -Math.sin(a) * 11, ny = Math.cos(a) * 11;
        c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo((bx + x) / 2 + nx, (by + y) / 2 + ny, x, y); c.quadraticCurveTo((bx + x) / 2 - nx, (by + y) / 2 - ny, bx, by); c.fillStyle = hz(col, 0.06); c.fill(); outline(1.4);
        line([bx, by, x * 0.96, -272 + (y + 272) * 0.96], 1.2, hz(CREAM, 0.1));
      }
      c.beginPath(); c.arc(0, -268, 58, Math.PI, 0); c.closePath(); c.fillStyle = hz(PLUM, 0.06); c.fill(); outline(2);
      c.beginPath(); c.arc(0, -268, 58, Math.PI, 0); c.lineWidth = 6; c.strokeStyle = hz(GOLD, 0.04); c.stroke();
      c.beginPath(); c.rect(-84, -270, 168, 9); c.fillStyle = hz(TEAL, 0.06); c.fill(); outline(1.6);
      mask(c, 0, -300, 1.05, hz(CREAM, 0), hz('#d0507a', 0));
      // os estandartes das torres, cada um com uma máscara pequena
      for (const s of [-1, 1]) { const x = s * 96; c.beginPath(); c.moveTo(x - 11, -298); c.lineTo(x + 11, -298); c.lineTo(x + 11, -226); c.lineTo(x, -237); c.lineTo(x - 11, -226); c.closePath(); c.fillStyle = hz(s < 0 ? TEAL : PLUM, 0.04); c.fill(); outline(1.4); mask(c, x, -270, 0.26, hz(CREAM, 0.04), hz(GOLD, 0.04)); }
      // bandeirinhas das torres até as pontas do morro
      for (const s of [-1, 1]) {
        const a = [s * 112, -302], b = [s * 268, -130], at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 22];
        c.beginPath(); c.moveTo(...a); for (let i = 1; i <= 10; i++) c.lineTo(...at(i / 10)); c.lineWidth = 1.2; c.strokeStyle = edge; c.stroke();
        for (let i = 1; i <= 7; i++) { const [x, y] = at(i / 8); flat(c, [x - 6, y, x + 6, y + 2, x, y + 13], hz([ROSE, GOLD, TEAL, PLUM][i % 4], 0.06)); }
        line([b[0], b[1], b[0], b[1] + 70], 3, hz(WOOD, 0.14));
      }
    },
    // de noite sobem balões de papel do teatro
    live(c, t, L) {
      if (L.night < 0.3) return;
      for (let i = 0; i < 6; i++) {
        const a = (t * 0.035 + i / 6) % 1, x = (i - 2.5) * 46 + Math.sin(t * 0.5 + i * 2) * 14, y = -250 - a * 150;
        c.globalAlpha = Math.min(1, (L.night - 0.3) * 2) * Math.min(1, a * 6, (1 - a) * 4);
        oval(c, x, y, 7, 9, '#ffb060'); oval(c, x, y + 2, 3.5, 4.5, '#ffe8a8');
      }
      c.globalAlpha = 1;
    },
  };

  // ---------- o meio: a rua de casas caiadas (e, na chegada, só o parapeito do mar) ----------
  /** Uma casa da rua: tudo já sorteado, para pintar a mesma dos dois lados da emenda. */
  function casa(c, P, q) {
    const { x, w, h } = q, y = BASE;
    box(c, x - w / 2, y - h, w, h, mixc(q.wall, P.mid, q.dim), 2); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + w * 0.1, y - h, w * 0.4, h);
    if (q.kind === 'dome') { c.beginPath(); c.arc(x, y - h, w * 0.32, Math.PI, 0); ink(c, mixc('#5a8ab8', P.mid, 0.3), 2); }
    else if (q.kind === 'tile') roof(c, x, y - h, w, 30, mixc(TERRA, P.mid, 0.3));
    else box(c, x - w / 2 - 4, y - h - 8, w + 8, 8, mixc('#d8c8b0', P.mid, 0.3), 2);
    const rows = h > 140 ? 2 : 1;
    for (let j = 0; j < rows; j++) for (const s of [-1, 1]) { const wx = x + s * w * 0.24 - 8, wy = y - h + 22 + j * 50; box(c, wx, wy, 16, 20, '#2a2430', 1.6); c.fillStyle = mixc(q.shut, P.mid, 0.25); c.fillRect(wx - 6, wy, 5, 20); c.fillRect(wx + 17, wy, 5, 20); }
    if (q.face) mask(c, x, y - h * 0.42, 0.45, mixc(q.face, P.mid, 0.2), mixc(q.face, P.mid, 0.32));
    box(c, x - 9, y - 34, 18, 34, mixc('#5a3a22', P.mid, 0.2), 1.6);
  }
  /** Parapeito do mar: baixo, para a vista aparecer por cima. */
  function wall(c, P, x0, x1) {
    const stone = mixc(CREAM, P.mid, 0.2);
    box(c, x0, BASE - 40, x1 - x0, 44, stone, 2.4);
    for (let x = x0 + 22; x < x1 - 20; x += 44) { c.beginPath(); c.moveTo(x - 9, BASE - 8); c.lineTo(x - 9, BASE - 22); c.arc(x, BASE - 22, 9, Math.PI, 0); c.lineTo(x + 9, BASE - 8); c.closePath(); ink(c, mixc('#3f78a0', P.skyLow, 0.3), 1.6); }
    box(c, x0 - 3, BASE - 50, x1 - x0 + 6, 11, mixc(TERRA, P.mid, 0.18), 2.2);
  }
  /** first: o ladrilho da chegada (0 a 1200): parapeito e ciprestes, e as casas só voltam no fim. */
  function midVila(c, tw, P, r, first) {
    const list = [];
    for (let x = 30; x < tw; x += 120 + r() * 70) {
      const w = 80 + r() * 50, h = 100 + r() * 70, base = WALLS[Math.floor(r() * WALLS.length)], k = r();
      list.push({ x, w, h, wall: base, dim: 0.2 + r() * 0.12, kind: k < 0.18 ? 'dome' : k < 0.55 ? 'tile' : 'flat', shut: ['#3a7ab8', '#d0507a', '#4a9a6a', '#e0a83a'][Math.floor(r() * 4)], face: r() < 0.3 ? ['#e07a3a', '#6a6a92', '#c04a3a', '#ece2c8'][Math.floor(r() * 4)] : null });
    }
    if (!first) { for (const dx of [-tw, 0, tw]) for (const q of list) casa(c, P, Object.assign({}, q, { x: q.x + dx })); return; }
    wall(c, P, -4, tw + 4);      // nada em cima dele: ciprestes e vasos ali embolavam com o portão e o varal
    casa(c, P, { x: 1062, w: 108, h: 118, wall: WALLS[1], dim: 0.24, kind: 'tile', shut: '#3a7ab8', face: '#ece2c8' });
    // o fim deste ladrilho é o começo da rua que vem depois (mesmo sorteio): pinta a metade de cá das casas que cruzam a emenda
    for (const dx of [-tw, 0]) for (const q of list) if (q.x + dx - q.w / 2 < 6 && q.x + dx + q.w / 2 > -6) casa(c, P, Object.assign({}, q, { x: q.x + dx + tw }));
  }
  S.MID.mascaras = (c, tw, P, r) => midVila(c, tw, P, r, false);

  // ---------- a ponta esquerda: um sobrado fecha a rua (antes era uma sombra escura por cima de tudo) ----------
  S.CAP = S.CAP || {};
  S.CAP.mascaras = {
    w: 170, h: 420, ax: 84,
    paint(c) {
      box(c, -84, -300, 146, 318, '#a86a78', 3); c.fillStyle = 'rgba(40,10,40,.2)'; c.fillRect(22, -298, 38, 314);
      poly(c, [-84, -296, -84, -360, -20, -346, 40, -322, 78, -298, 70, -288]); ink(c, '#8a3a2a', 3); strokes(c, [-60, -350, -52, -298, -22, -342, -14, -298, 16, -330, 22, -298, 46, -316, 50, -296], 2, 0.35);
      for (const y of [-258, -110]) {   // janelas em arco com venezianas
        c.beginPath(); c.moveTo(-34, y + 52); c.lineTo(-34, y + 12); c.arc(-10, y + 12, 24, Math.PI, 0); c.lineTo(14, y + 52); c.closePath(); ink(c, '#2a1c30', 2.6);
        for (const x of [-48, 16]) { box(c, x, y + 4, 12, 48, TEAL, 2); strokes(c, [x + 2, y + 16, x + 10, y + 16, x + 2, y + 28, x + 10, y + 28, x + 2, y + 40, x + 10, y + 40], 1.4, 0.5); }
        box(c, -54, y + 52, 88, 8, CREAM, 2.2);
      }
      // a sacada com a máscara pendurada
      box(c, -56, -170, 108, 10, WOOD, 2.4); for (let x = -50; x <= 46; x += 16) box(c, x - 2, -196, 4, 26, WOOD, 1.6); box(c, -56, -200, 108, 7, WOOD, 2);
      strokes(c, [34, -240, 34, -222], 2, 0.9); mask(c, 34, -198, 0.6, CREAM, GOLD, WINE);
      // trepadeira com flores
      c.beginPath(); c.moveTo(60, 14); c.bezierCurveTo(44, -60, 70, -100, 52, -170); c.bezierCurveTo(40, -220, 66, -260, 54, -292); c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#3a6a3a'; c.stroke();
      for (let i = 0; i < 22; i++) { const y = -8 - i * 13.4, x = 55 + Math.sin(i * 1.7) * 9; oval(c, x, y, 6.5, 4.5, i % 2 ? '#3a7a4a' : '#4a8a54'); if (i % 4 === 1) { dot(c, x + 4, y - 5, 4.5, '#e06a8a'); dot(c, x + 4, y - 5, 1.6, GOLD); } }
      box(c, -84, 0, 150, 18, '#8a7a72', 2.4);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
