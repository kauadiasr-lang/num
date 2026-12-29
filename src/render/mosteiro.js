/* O Mosteiro do Juramento e o Avesso — o desenho (pedido do jogador: "melhore a cidade do juramento").
 * Antes o mosteiro era uma fileira de pinheiros iguais num chão de tijolo, sem altura nenhuma. Agora ele fica ACIMA das nuvens:
 * o grande pico com o pagode lá atrás, pilares de rocha saindo do mar de nuvens, o parapeito do pátio, cerejeiras e pinheiros
 * retorcidos, e templos de telhado curvo. Traço do resto do jogo: cor chapada, contorno escuro, luz da esquerda; o que está
 * longe não tem contorno. Tudo pintado uma vez (ladrilhos e carimbos de src/render/region.js) e só o que vive é animado.
 * O Avesso é o outro lado (quem sacrifica): lua enorme, montanhas penduradas do céu, água preta que reflete ao contrário. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, Rg = R.Region, S = R.RegionScape;
  if (!Rg || !S) return;
  const { poly, ink, strokes, box, sh, mixc, INK } = Rg.kit, BASE = Rg.BASE, TAU = Math.PI * 2;

  const RED = '#a8382a', TILE = '#2e6a62', GOLD = '#e8b84a', GOLD_D = '#a8782a', STONE = '#b9ac9a', STONE_L = '#d2c7b4', WALL = '#efe4cc', WOOD = '#3a241a';
  const circle = (c, x, y, r, fill, lw = 2.4) => { c.beginPath(); c.arc(x, y, r, 0, TAU); ink(c, fill, lw); };
  const oval = (c, x, y, rx, ry, fill, lw = 2.4) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); ink(c, fill, lw); };
  const flat = (c, pts, col) => { poly(c, pts); c.fillStyle = col; c.fill(); };
  /** Pinta cada item três vezes (uma largura antes e depois): o ladrilho emenda sem cortar ninguém na beira. */
  const wrap = (tw, list, draw) => { for (const dx of [-tw, 0, tw]) for (const it of list) draw(it, it.x + dx); };

  // ---------- peças de templo ----------
  /** Telhado curvo de beirais levantados. (x, y) = meio da base; w = largura do que ele cobre; h = altura. */
  function eave(c, x, y, w, h, col = TILE) {
    const hw = w / 2, tip = 34;
    const lip = () => { c.moveTo(x - hw - tip, y - 18); c.quadraticCurveTo(x - hw - 6, y + 4, x - hw + 30, y + 2); c.lineTo(x + hw - 30, y + 2); c.quadraticCurveTo(x + hw + 6, y + 4, x + hw + tip, y - 18); };
    c.beginPath(); lip(); c.quadraticCurveTo(x + hw - 14, y - h * 0.42, x + hw * 0.46, y - h); c.lineTo(x - hw * 0.46, y - h); c.quadraticCurveTo(x - hw + 14, y - h * 0.42, x - hw - tip, y - 18); c.closePath(); ink(c, col, 3);
    c.save(); c.clip();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y - h - 4, hw + tip + 4, h + 10);                 // a água da direita fica na sombra
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; c.beginPath();                                  // canais de telha
    const n = Math.max(3, Math.round(w / 34)); for (let i = -n; i <= n; i++) { const t = i / (n + 0.6); c.moveTo(x + t * hw * 0.46, y - h); c.quadraticCurveTo(x + t * hw * 0.82, y - h * 0.38, x + t * (hw + 10), y + 6); } c.stroke();
    c.restore();
    c.beginPath(); lip(); c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = sh(col, 0.32); c.stroke();      // o beiral
    box(c, x - hw * 0.5, y - h - 9, hw, 11, sh(col, -0.35), 2.4);                                      // cumeeira
    for (const s of [-1, 1]) circle(c, x + s * hw * 0.5, y - h - 6, 7, GOLD, 2.2);
  }
  function column(c, x, top, w = 18, bottom = 0, col = RED) {
    box(c, x - w / 2, top, w, bottom - top, col, 2.4); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + 1, top + 2, w / 2 - 3, bottom - top - 4);
    box(c, x - w / 2 - 4, bottom - 8, w + 8, 8, STONE, 2); box(c, x - w / 2 - 4, top, w + 8, 8, GOLD, 2);
  }
  /** Degraus de pedra: n de altura h, encolhendo para cima (0,0 = meio do pé). */
  function steps(c, w, n, h, col = STONE) { for (let i = 0; i < n; i++) { box(c, -w / 2 + i * 13, -(i + 1) * h, w - i * 26, h, col, 2.2); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-w / 2 + i * 13 + 2, -(i + 1) * h + 1.5, w - i * 26 - 4, 2.5); } }
  function lantern(c, x, y) {                                                            // lanterna vermelha pendurada em (x, y)
    strokes(c, [x, y - 12, x, y], 1.6, 0.9); oval(c, x, y + 13, 11, 13, '#c83a2a', 2);
    strokes(c, [x - 4, y + 3, x - 5, y + 23, x + 4, y + 3, x + 5, y + 23], 1.2, 0.35); box(c, x - 6, y - 1, 12, 4, GOLD, 1.6); box(c, x - 6, y + 24, 12, 4, GOLD, 1.6); strokes(c, [x, y + 28, x, y + 40], 2.4, 1, GOLD);
  }
  /** O selo do mosteiro (um passo dentro de um círculo): vai nas placas. */
  function seal(c, x, y, r) { circle(c, x, y, r, GOLD, 2); c.beginPath(); c.arc(x, y + 1, r * 0.45, Math.PI * 0.15, Math.PI * 1.55); c.lineWidth = 2.2; c.strokeStyle = WOOD; c.stroke(); }
  function candle(c, x, y, h) { box(c, x - 4, y - h, 8, h, '#efe4cc', 1.6); c.beginPath(); c.moveTo(x, y - h - 13); c.quadraticCurveTo(x + 6, y - h - 4, x, y - h - 2); c.quadraticCurveTo(x - 6, y - h - 4, x, y - h - 13); ink(c, '#ffc040', 1.4); }

  // ---------- os lugares de usar (0,0 = meio do pé, na linha do chão) ----------
  Object.assign(Rg.SIZE, { mo_gate: [340, 370], mo_bell: [320, 420], mo_hall: [500, 390], mo_well: [300, 250], mo_abbot: [400, 320], mo_door: [280, 340],
    av_door: [280, 320], av_font: [300, 250], av_mirror: [360, 320], av_stall: [360, 270], av_den: [340, 240] });
  Object.assign(Rg.ART, {
    mo_gate(c) {                                             // o portal da saída: a escadaria que desce para a estrada
      steps(c, 270, 3, 10);
      for (const s of [-1, 1]) column(c, s * 94, -232, 22, -20);
      box(c, -116, -234, 232, 20, RED); box(c, -106, -196, 212, 12, RED, 2.4);
      box(c, -30, -220, 60, 32, WOOD, 2.4); seal(c, 0, -204, 11);
      for (const s of [-1, 1]) lantern(c, s * 58, -180);
      eave(c, 0, -234, 200, 54);
      box(c, -42, -310, 84, 24, WALL, 2.2); eave(c, 0, -310, 104, 40);
    },
    mo_bell(c) {                                             // o Sino da Aurora num pavilhão aberto: o sino à vista
      steps(c, 250, 2, 14);
      for (const s of [-1, 1]) column(c, s * 80, -232, 18, -28);
      box(c, -92, -234, 184, 16, RED);
      strokes(c, [0, -218, 0, -198], 5, 1, WOOD);
      const bell = () => { c.beginPath(); c.moveTo(-18, -198); c.bezierCurveTo(-42, -184, -34, -122, -54, -92); c.lineTo(54, -92); c.bezierCurveTo(34, -122, 42, -184, 18, -198); c.closePath(); };
      bell(); ink(c, '#c08f34', 3); c.save(); bell(); c.clip(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(6, -200, 60, 110); c.fillStyle = 'rgba(255,240,190,.45)'; c.fillRect(-26, -188, 8, 74); c.restore();
      strokes(c, [-33, -150, 33, -150, -38, -132, 38, -132], 2.4, 0.55); box(c, -58, -96, 116, 11, '#8a621e', 2.4);
      strokes(c, [-106, -220, -102, -142, -80, -220, -78, -142], 2, 0.9); box(c, -118, -146, 58, 14, '#8a5a32', 2.4);      // o tronco que bate
      eave(c, 0, -234, 196, 56);
      box(c, -38, -318, 76, 28, WALL, 2.2); oval(c, 0, -304, 10, 10, WOOD, 2); eave(c, 0, -318, 100, 42);
      strokes(c, [0, -368, 0, -396], 8, 1); strokes(c, [0, -368, 0, -396], 4, 1, GOLD); circle(c, 0, -400, 8, GOLD, 2.2);
    },
    mo_hall(c) {                                             // o Salão do Silêncio: telhado duplo, colunas e portas de treliça
      steps(c, 460, 3, 12);
      box(c, -180, -198, 360, 162, WALL, 3);
      for (const x of [-110, 0, 110]) {
        box(c, x - 34, -172, 68, 136, WOOD, 2.6);
        for (let i = 1; i < 4; i++) strokes(c, [x - 34 + i * 17, -172, x - 34 + i * 17, -36], 1.4, 0.55, GOLD);
        for (let i = 1; i < 6; i++) strokes(c, [x - 34, -172 + i * 23, x + 34, -172 + i * 23], 1.4, 0.55, GOLD);
      }
      for (const x of [-172, -55, 55, 172]) column(c, x, -198, 18, -36);
      eave(c, 0, -198, 376, 64);
      box(c, -122, -302, 244, 40, WALL, 2.6); box(c, -40, -298, 80, 30, WOOD, 2.2); seal(c, 0, -283, 11);
      for (const s of [-1, 1]) box(c, s * 80 - 12, -296, 24, 26, RED, 2);
      eave(c, 0, -302, 256, 68);
      // o incensário na frente
      for (const s of [-1, 1]) strokes(c, [150 + s * 20, -2, 150 + s * 14, -30], 7, 1);
      poly(c, [120, -58, 180, -58, 172, -28, 128, -28]); ink(c, GOLD_D, 2.6); box(c, 116, -66, 68, 9, GOLD_D, 2.2); strokes(c, [140, -66, 136, -92, 152, -66, 154, -96, 164, -66, 170, -88], 2, 0.9, '#6a4a2e');
    },
    mo_well(c, r) {                                          // o Poço das Oferendas: quem cresce pelo sacrifício paga aqui
      for (const s of [-1, 1]) column(c, s * 92, -172, 13);
      for (let i = 0; i < 5; i++) { const x = -60 + i * 30, len = 42 + r() * 34, x2 = x + (r() - 0.5) * 10; strokes(c, [x, -170, x2, -170 + len], 6, 1); strokes(c, [x, -170, x2, -170 + len], 3.2, 1, '#c83a2a'); circle(c, x2, -170 + len + 6, 6, GOLD, 1.8); }
      box(c, -104, -180, 208, 11, RED, 2.4); eave(c, 0, -180, 176, 38);
      poly(c, [-74, -54, -62, -8, 62, -8, 74, -54]); ink(c, STONE, 3); c.fillStyle = 'rgba(0,0,0,.18)'; poly(c, [14, -52, 72, -52, 61, -10, 14, -10]); c.fill();
      oval(c, 0, -8, 62, 9, sh(STONE, -0.15), 2.4); strokes(c, [-66, -34, 66, -34], 2, 0.35);
      oval(c, 0, -54, 76, 18, STONE_L, 3); oval(c, 0, -54, 58, 12, '#6a141c', 2.4); c.beginPath(); c.ellipse(-16, -57, 20, 3.4, 0, 0, TAU); c.fillStyle = 'rgba(255,150,140,.55)'; c.fill();
      for (const s of [-1, 1]) { candle(c, s * 116, 0, 24); candle(c, s * 132, 0, 14); }
    },
    mo_abbot(c) {                                            // a Cadeira do Abade: onde se faz o juramento, sem lutar
      steps(c, 330, 3, 12);
      circle(c, 0, -140, 66, '#eec25c', 3); c.beginPath(); c.arc(0, -140, 50, 0, TAU); c.lineWidth = 2.4; c.strokeStyle = GOLD_D; c.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; strokes(c, [Math.cos(a) * 52, -140 + Math.sin(a) * 52, Math.cos(a) * 63, -140 + Math.sin(a) * 63], 2.4, 0.8, GOLD_D); }
      poly(c, [-62, -36, -48, -76, 48, -76, 62, -36]); ink(c, '#8a2a22', 3); strokes(c, [-55, -56, 55, -56], 3, 0.8, GOLD);
      oval(c, 0, -78, 44, 11, '#e0a83a', 2.6);
      for (const s of [-1, 1]) column(c, s * 120, -212, 18, -36);
      box(c, -134, -224, 268, 15, RED);
      for (const s of [-1, 1]) { poly(c, [s * 111, -209, s * 70, -209, s * 86, -176, s * 104, -126, s * 111, -100]); ink(c, '#c8702a', 2.4); strokes(c, [s * 92, -205, s * 104, -140], 2, 0.35); }
      eave(c, 0, -224, 264, 70);
      for (const s of [-1, 1]) { candle(c, s * 96, -36, 34); candle(c, s * 78, -36, 20); }
    },
    mo_door(c, r) {                                          // a Porta sem Chave: o Último Passo (sem asas e sem guardião)
      poly(c, [-124, 0, -108, -28, -64, -40, 68, -38, 110, -24, 126, 0]); ink(c, '#8a8078', 3); c.fillStyle = 'rgba(0,0,0,.16)'; poly(c, [30, -38, 68, -38, 110, -24, 126, 0, 40, 0]); c.fill();
      poly(c, [-54, -34, -56, -238, -32, -264, 32, -264, 56, -238, 54, -34]); ink(c, '#2a2230', 3);
      for (const s of [-1, 1]) { poly(c, [s * 92, -32, s * 84, -150, s * 88, -262, s * 52, -268, s * 54, -150, s * 50, -32]); ink(c, STONE, 3); strokes(c, [s * 84, -90, s * 62, -96, s * 82, -186, s * 60, -182], 2, 0.45); }
      c.fillStyle = 'rgba(0,0,0,.18)'; poly(c, [54, -34, 56, -262, 86, -261, 82, -150, 90, -34]); c.fill();
      poly(c, [-112, -262, -98, -304, -20, -316, 96, -306, 114, -262]); ink(c, STONE_L, 3);
      c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 2.2, rr = 3 + i * 0.42, x = Math.cos(a) * rr, y = -286 + Math.sin(a) * rr * 0.8; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s * (66 + i * 16), len = 46 + r() * 30; poly(c, [x - 5, -258, x + 5, -258, x + 7 + s * 4, -258 + len, x - 3 + s * 4, -258 + len - 6]); ink(c, '#efe4cc', 1.8); }
    },

    // ----- o Avesso -----
    av_door(c) {                                             // a saída: um arco de pedra escura, de pé sobre a água
      oval(c, 0, -2, 130, 12, '#150a1e', 2.4);
      for (const s of [-1, 1]) { poly(c, [s * 96, -4, s * 84, -200, s * 54, -206, s * 56, -4]); ink(c, '#4a3458', 3); }
      poly(c, [-104, -198, -70, -262, 0, -290, 70, -262, 104, -198, 62, -200, 40, -234, 0, -248, -40, -234, -62, -200]); ink(c, '#5a3f6a', 3);
      poly(c, [-56, -6, -58, -200, -38, -232, 0, -244, 38, -232, 58, -200, 56, -6]); ink(c, '#e8a8d0', 2.4);
      poly(c, [-38, -6, -40, -188, -22, -212, 0, -220, 22, -212, 40, -188, 38, -6]); c.fillStyle = 'rgba(255,240,250,.75)'; c.fill();
      for (const s of [-1, 1]) { circle(c, s * 118, -150, 13, '#d8b0ff', 2); strokes(c, [s * 118, -137, s * 114, -112], 2, 0.8); }
    },
    av_den(c) {                                              // a Toca da Pantera: pedra funda, com a marca das garras
      oval(c, 0, -3, 158, 13, '#150a1e', 2.4);
      poly(c, [-152, -4, -138, -82, -104, -150, -58, -196, 2, -212, 70, -188, 112, -140, 144, -70, 154, -4]); ink(c, '#4a3458', 3);
      c.fillStyle = 'rgba(0,0,0,.22)'; poly(c, [30, -204, 70, -188, 112, -140, 144, -70, 154, -4, 96, -4, 84, -96]); c.fill();
      strokes(c, [-138, -82, -96, -96, -104, -150, -62, -144, 112, -140, 76, -128], 2, 0.45);
      c.beginPath(); c.moveTo(-84, -4); c.bezierCurveTo(-92, -90, -56, -138, 2, -140); c.bezierCurveTo(60, -138, 92, -90, 84, -4); c.closePath(); ink(c, '#0c0612', 3);
      c.fillStyle = 'rgba(168,116,240,.2)'; c.beginPath(); c.ellipse(0, -8, 70, 26, 0, Math.PI, TAU); c.fill();
      for (let i = 0; i < 3; i++) strokes(c, [44 + i * 13, -186 + i * 4, 30 + i * 13, -148 + i * 4], 5, 1, '#c088ff');
      for (const [x, h] of [[-122, 46], [-104, 28], [126, 38]]) { poly(c, [x - 9, -4, x - 3, -h, x + 5, -h + 8, x + 9, -4]); ink(c, '#c8a0f0', 2); }
      strokes(c, [-40, -8, -20, -14, 30, -9, 48, -16], 3, 0.8, '#e8dcc8');
    },
    av_font(c) {                                             // a Fonte Negra
      poly(c, [-112, 0, -98, -36, 98, -36, 112, 0]); ink(c, '#3a2a48', 3); c.fillStyle = 'rgba(0,0,0,.25)'; poly(c, [20, -36, 98, -36, 112, 0, 26, 0]); c.fill();
      oval(c, 0, -38, 100, 20, '#584070', 3); oval(c, 0, -38, 80, 13, '#0e0614', 2.4);
      poly(c, [-14, -40, -9, -130, 9, -130, 14, -40]); ink(c, '#4a3458', 2.8);
      oval(c, 0, -134, 48, 12, '#584070', 3); oval(c, 0, -137, 36, 7, '#0e0614', 2);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 30, -134); c.quadraticCurveTo(s * 58, -104, s * 56, -40); c.lineWidth = 9; c.strokeStyle = '#0e0614'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a2a5a'; c.stroke(); }
      poly(c, [0, -186, 12, -164, 0, -148, -12, -164]); ink(c, '#c83a6a', 2.4);
    },
    av_mirror(c) {                                           // o Lago Espelho: água parada e um espelho de obsidiana de pé
      oval(c, 0, -10, 172, 24, '#3a2a48', 3); oval(c, 0, -12, 154, 18, '#0c0812', 2.4);
      c.beginPath(); c.ellipse(0, -168, 70, 118, 0, 0, TAU); ink(c, '#4a3458', 3);
      c.beginPath(); c.ellipse(0, -168, 54, 100, 0, 0, TAU); ink(c, '#1c1430', 2.6);
      poly(c, [-36, -232, -12, -250, -40, -130, -50, -150]); c.fillStyle = 'rgba(210,180,255,.22)'; c.fill();
      strokes(c, [8, -100, 30, -140, -2, -88, 12, -106], 2.4, 0.5, '#c8a8f0');
      for (const s of [-1, 1]) { poly(c, [s * 62, -108, s * 86, -10, s * 52, -12]); ink(c, '#4a3458', 2.8); }
      circle(c, 0, -290, 12, '#c83a6a', 2.4);
      for (const s of [-1, 1]) { candle(c, s * 126, -12, 30); candle(c, s * 146, -8, 18); }
    },
    av_stall(c, r) {                                         // a Feira dos Sombrios: banca de pano escuro com lanternas pálidas
      for (const s of [-1, 1]) box(c, s * 126 - 5, -180, 10, 180, '#3a2a48', 2.4);
      box(c, -130, -66, 260, 66, '#4a3458'); strokes(c, [-130, -40, 130, -40], 2, 0.4);
      for (let i = 0; i < 6; i++) { const x = -100 + i * 40; if (i % 3 === 0) circle(c, x, -78, 11, '#c8f0c0', 2); else if (i % 3 === 1) { poly(c, [x - 9, -66, x - 6, -88, x + 6, -88, x + 9, -66]); ink(c, '#8a2a5a', 2); } else oval(c, x, -73, 13, 8, '#c8a86a', 2); }
      for (let i = 0; i < 7; i++) { const x0 = -148 + i * 42.3; poly(c, [x0, -190, x0 + 42.3, -190, x0 + 42.3, -166 - r() * 6, x0 + 21, -150, x0, -166 - r() * 6]); ink(c, i % 2 ? '#2a1a3a' : '#5a2a58', 2.4); }
      poly(c, [-148, -190, 148, -190, 120, -232, -120, -232]); ink(c, '#3a2050', 2.8);
      for (const s of [-1, 1]) { strokes(c, [s * 92, -160, s * 92, -138], 1.6, 0.9); circle(c, s * 92, -124, 14, '#d8b0ff', 2); }
    },
  });

  // ---------- o mosteiro: os planos do fundo ----------
  const puffs = [[-62, 8, 26], [-34, -6, 34], [2, -16, 42], [40, -5, 33], [68, 9, 24], [0, 12, 46]];
  function cloud(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); for (const [dx, dy, rr] of puffs) { c.moveTo(x + dx * s + rr * s, y + dy * s); c.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); } c.fill(); }
  /** Uma faixa de nuvens que emenda no ladrilho: é o que diz que aqui é alto. */
  function cloudSea(c, tw, y, col, r, step = 150, size = 1) {
    const list = []; for (let x = 0; x < tw; x += step) list.push({ x: x + r() * 40, y: y + r() * 18, s: size * (0.85 + r() * 0.35) });
    wrap(tw, list, (p, x) => cloud(c, x, p.y, p.s, col)); c.fillStyle = col; c.fillRect(0, y + 22, tw, BASE + 4 - y - 22);
  }
  S.HAZE.mosteiro = function (c, tw, P, r) {            // a cordilheira distante e o grande pico com o pagode
    const far = mixc(P.far, P.skyLow, 0.55), near = mixc(P.far, P.skyLow, 0.36), snow = mixc('#ffffff', P.skyLow, 0.22);
    const peaks = []; for (let x = 40; x < tw; x += 230 + r() * 90) peaks.push({ x, h: 150 + r() * 80, w: 190 + r() * 60 });
    wrap(tw, peaks, (p, x) => { flat(c, [x - p.w, BASE + 4, x, BASE - p.h, x + p.w, BASE + 4], far); flat(c, [x - p.w * 0.24, BASE - p.h * 0.76, x, BASE - p.h, x + p.w * 0.26, BASE - p.h * 0.74, x + p.w * 0.08, BASE - p.h * 0.79, x - p.w * 0.06, BASE - p.h * 0.7], snow); });
    const gx = 980, top = BASE - 270;
    flat(c, [gx - 300, BASE + 4, gx - 150, BASE - 170, gx - 70, BASE - 250, gx - 34, top, gx + 36, top - 2, gx + 80, BASE - 232, gx + 170, BASE - 150, gx + 320, BASE + 4], near);
    flat(c, [gx + 4, top, gx + 36, top - 2, gx + 80, BASE - 232, gx + 170, BASE - 150, gx + 320, BASE + 4, gx + 60, BASE + 4], mixc(near, '#2a3a5a', 0.16));
    // o pagode de quatro andares no alto
    for (let i = 0; i < 4; i++) { const w = 66 - i * 12, y = top - i * 24; c.fillStyle = mixc(WALL, P.skyLow, 0.42); c.fillRect(gx - w / 2, y - 18, w, 18); flat(c, [gx - w / 2 - 16, y - 16, gx - w / 2 - 4, y - 19, gx, y - 29, gx + w / 2 + 4, y - 19, gx + w / 2 + 16, y - 16], mixc(TILE, P.skyLow, 0.4)); }
    c.fillStyle = mixc(GOLD, P.skyLow, 0.3); c.fillRect(gx - 2, top - 110, 4, 14);
    c.strokeStyle = mixc('#ffffff', P.skyLow, 0.15); c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(gx + 56, BASE - 214); c.bezierCurveTo(gx + 74, BASE - 160, gx + 58, BASE - 110, gx + 70, BASE - 40); c.stroke();
    for (const [dx, y, s] of [[-170, BASE - 128, 0.9], [-60, BASE - 150, 0.6], [190, BASE - 112, 1]]) cloud(c, gx + dx, y, s, mixc('#ffffff', P.skyLow, 0.35));
    cloudSea(c, tw, BASE - 64, mixc('#ffffff', P.skyLow, 0.45), r, 170, 1.05);
  };
  S.FAR = S.FAR || {};
  S.FAR.mosteiro = function (c, tw, P, r) {             // pilares de rocha saindo das nuvens, um com capela e ponte de corda
    const rock = mixc(P.far, P.skyLow, 0.12), dark = mixc(rock, '#24304a', 0.28), moss = mixc('#47705a', P.skyLow, 0.22);
    const list = [{ x: 170, top: BASE - 232, w: 104 }, { x: 560, top: BASE - 138, w: 76 }, { x: 930, top: BASE - 262, w: 118, temple: true }, { x: 1250, top: BASE - 160, w: 66 }];
    const tree = (x, y, s) => { for (const [dx, dy, rr] of [[-9, 0, 9], [0, -9, 11], [10, -1, 8]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, rr * s, 0, TAU); c.fillStyle = moss; c.fill(); } };
    wrap(tw, list, (p, x) => {
      const { top, w } = p;
      flat(c, [x - w * 0.6, BASE + 4, x - w * 0.5, top + 80, x - w * 0.42, top + 20, x - w * 0.14, top, x + w * 0.22, top + 5, x + w * 0.44, top + 28, x + w * 0.5, top + 100, x + w * 0.66, BASE + 4], rock);
      flat(c, [x + w * 0.08, top + 3, x + w * 0.44, top + 28, x + w * 0.5, top + 100, x + w * 0.66, BASE + 4, x + w * 0.2, BASE + 4], dark);
      c.strokeStyle = dark; c.lineWidth = 3; c.beginPath(); for (const dx of [-0.28, -0.08]) { c.moveTo(x + w * dx, top + 30); c.lineTo(x + w * (dx - 0.04), top + 120); } c.stroke();
      if (p.temple) { c.fillStyle = mixc(WALL, P.skyLow, 0.25); c.fillRect(x - 24, top - 30, 48, 32); c.fillStyle = mixc(WOOD, P.skyLow, 0.2); c.fillRect(x - 6, top - 18, 12, 20); flat(c, [x - 44, top - 27, x - 30, top - 32, x - 12, top - 52, x + 12, top - 52, x + 30, top - 32, x + 44, top - 27], mixc(TILE, P.skyLow, 0.18)); tree(x - 46, top + 14, 0.9); tree(x + 38, top + 22, 0.8); }
      else { tree(x - w * 0.16, top + 6, 1.25); tree(x + w * 0.24, top + 20, 0.85); }
    });
    // a ponte de corda entre a capela e o pilar vizinho
    const a = [978, BASE - 232], b = [1232, BASE - 150];
    c.strokeStyle = mixc(WOOD, P.skyLow, 0.2); c.lineWidth = 2.4; for (const off of [0, -14]) { c.beginPath(); c.moveTo(a[0], a[1] + off); c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 44 + off, b[0], b[1] + off); c.stroke(); }
    c.lineWidth = 1.6; c.beginPath(); for (let i = 1; i < 12; i++) { const t = i / 12, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 44, x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * mx + t * t * b[0], y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * my + t * t * b[1]; c.moveTo(x, y); c.lineTo(x, y - 14); } c.stroke();
    cloudSea(c, tw, BASE - 92, mixc('#ffffff', P.skyLow, 0.28), r, 138, 0.9);
  };
  S.MID.mosteiro = function (c, tw, P, r) {             // o parapeito do pátio, cerejeiras e pinheiros retorcidos
    const bark = '#5a3c2a';
    const limb = (pts, w) => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.lineCap = 'round'; c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = bark; c.stroke(); };
    // uma copa só, com o contorno por fora (bolas soltas, cada uma com o seu traço, liam como balões e vitórias-régias)
    const crown = (blobs, fill, light) => {
      const path = ([bx, by, rr]) => { c.moveTo(bx + rr, by); c.arc(bx, by, rr, 0, TAU); };
      c.beginPath(); blobs.forEach(path); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill();
      c.fillStyle = light; c.beginPath(); for (const [bx, by, rr] of blobs) { const s = rr * 0.55; c.moveTo(bx - rr * 0.22 + s, by - rr * 0.3); c.arc(bx - rr * 0.22, by - rr * 0.3, s, 0, TAU); } c.fill();
    };
    const cherry = x => {
      limb([x, BASE, x - 24, BASE - 60, x + 4, BASE - 118], 13); limb([x - 4, BASE - 84, x - 40, BASE - 104, x - 58, BASE - 138], 7); limb([x, BASE - 104, x + 34, BASE - 112, x + 56, BASE - 150], 7);
      const b = [[-70, -140, 22], [-48, -160, 28], [-20, -170, 30], [8, -182, 32], [38, -170, 28], [64, -152, 24], [44, -142, 22], [12, -148, 30], [-22, -144, 26], [-50, -134, 20]].map(([dx, dy, rr]) => [x + dx, BASE + dy, rr]);
      crown(b, '#eda0b4', '#f7c3cf');
      c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 16; i++) { const q = b[Math.floor(r() * b.length)]; c.beginPath(); c.arc(q[0] + (r() - 0.5) * q[2], q[1] + (r() - 0.6) * q[2], 2.2, 0, TAU); c.fill(); }
    };
    // pinheiro de galhos em andares: cada tufo nasce na ponta de um galho
    const pine = x => {
      limb([x, BASE, x + 30, BASE - 70, x - 6, BASE - 130], 12); limb([x - 6, BASE - 130, x - 30, BASE - 170, x + 10, BASE - 196], 8);
      limb([x + 9, BASE - 66, x + 24, BASE - 96, x + 44, BASE - 104], 6); limb([x - 8, BASE - 140, x - 26, BASE - 146, x - 42, BASE - 152], 6);
      for (const [dx, dy, k] of [[46, -108, 0.8], [-46, -156, 0.95], [12, -202, 1.15]]) {
        const px = x + dx, py = BASE + dy;
        crown([[-34, 3, 11], [-20, -5, 15], [0, -10, 18], [21, -5, 15], [35, 3, 11], [-10, 4, 13], [12, 4, 13]].map(([bx, by, rr]) => [px + bx * k, py + by * k, rr * k]), '#2f5c48', '#4a8062');
      }
    };
    cherry(170); pine(520); cherry(820); pine(1080);
    const rail = sh(STONE_L, 0.06);
    for (let x = 0; x < tw; x += 60) { box(c, x + 8, BASE - 42, 52, 30, sh(rail, -0.14), 2); oval(c, x + 34, BASE - 27, 11, 8, sh(rail, -0.24), 1.6); }
    box(c, -4, BASE - 52, tw + 8, 12, rail, 2.4); box(c, -4, BASE - 14, tw + 8, 16, sh(rail, -0.06), 2.4);
    for (let x = 0; x <= tw; x += 60) { box(c, x - 7, BASE - 60, 15, 60, rail, 2.2); circle(c, x + 0.5, BASE - 66, 7.5, rail, 2); }
  };
  delete S.MID_BACK.mosteiro; delete S.MID_FRONT.mosteiro;
  S.GROUND.mosteiro = function (c, tw, P) {             // lajes grandes e o caminho do meio com o selo gravado
    const top = BASE + 42, bot = BASE + 98;
    for (let y = BASE + 12, row = 0; y < Rg.H0; y += 30, row++) { strokes(c, [0, y, tw, y], 1.4, 0.2); for (let x = (row % 2) * 42; x < tw; x += 84) strokes(c, [x, y, x, y + 30], 1.4, 0.18); }
    c.fillStyle = sh(P.ground, 0.16); c.fillRect(0, top, tw, bot - top); strokes(c, [0, top, tw, top, 0, bot, tw, bot], 3, 0.45); c.fillStyle = 'rgba(168,56,42,.5)'; c.fillRect(0, top + 4, tw, 5); c.fillRect(0, bot - 9, tw, 5);
    for (let x = 105; x < tw; x += 210) { c.save(); c.translate(x, (top + bot) / 2); c.scale(1, 0.42); c.strokeStyle = 'rgba(122,86,40,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 36, 0, TAU); c.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.ellipse(Math.cos(a) * 19, Math.sin(a) * 19, 15, 6, a, 0, TAU); c.stroke(); } c.restore(); }
  };
  S.DECO.mosteiro = ['stone_lantern', 'bonsai', 'prayer_wheel', 'stone_lantern', 'gong'];

  // ---------- o Avesso ----------
  S.HAZE.avesso = function (c, tw, P, r) {              // o chão virou céu: montanhas, pagode e árvores pendurados lá em cima
    const far = mixc(P.far, P.skyMid, 0.34), near = mixc(P.far, '#12061c', 0.35);
    const peaks = []; for (let x = 0; x < tw; x += 190 + r() * 90) peaks.push({ x, h: 80 + r() * 110, w: 130 + r() * 70 });
    wrap(tw, peaks, (p, x) => { flat(c, [x - p.w, -2, x - p.w * 0.3, p.h * 0.62, x, p.h, x + p.w * 0.28, p.h * 0.56, x + p.w, -2], far); });
    for (const [x, y, w] of [[140, 190, 40], [1450, 215, 34]]) { flat(c, [x - w, y, x - w * 0.4, y - 16, x + w * 0.5, y - 12, x + w, y + 3, x + w * 0.2, y + 34, x - w * 0.3, y + 26], near); c.strokeStyle = near; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x - 4, y + 58); c.lineTo(x - 18, y + 72); c.moveTo(x - 4, y + 58); c.lineTo(x + 12, y + 76); c.stroke(); }
  };
  S.FAR.avesso = function (c, tw, P, r) {               // o mar parado: ruínas ao longe e o reflexo delas, ao contrário
    const sil = mixc(P.far, P.skyLow, 0.16), water = '#1a0c26', y = BASE - 64;
    const list = []; for (let x = 60; x < tw; x += 170 + r() * 130) list.push({ x, h: 40 + r() * 90, w: 22 + r() * 34 });
    c.fillStyle = water; c.fillRect(0, y, tw, BASE + 4 - y);
    wrap(tw, list, (p, x) => {
      flat(c, [x - p.w, y + 2, x - p.w * 0.7, y - p.h, x - p.w * 0.2, y - p.h - 14, x + p.w * 0.1, y - p.h + 6, x + p.w * 0.66, y - p.h + 2, x + p.w, y + 2], sil);
      c.fillStyle = mixc('#ffd0f0', sil, 0.4); c.fillRect(x - 3, y - p.h * 0.6, 6, 9);
      c.globalAlpha = 0.5; flat(c, [x - p.w, y + 2, x - p.w * 0.7, y + p.h * 0.55, x - p.w * 0.2, y + p.h * 0.55 + 8, x + p.w * 0.66, y + p.h * 0.5, x + p.w, y + 2], sil); c.globalAlpha = 1;
    });
    c.strokeStyle = 'rgba(240,170,220,.35)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 40; i++) { const x = r() * (tw - 60), yy = y + 6 + r() * 54; c.moveTo(x, yy); c.lineTo(x + 16 + r() * 36, yy); } c.stroke();
    strokes(c, [0, y, tw, y], 2, 0.5, '#f0a8d8');
  };
  S.MID.avesso = function (c, tw, P) {                  // o meio-plano: a árvore de raízes para o ar, o arco quebrado e a escada solta
    const dark = '#1e0f2a', stone = sh(P.mid, 0.1);
    const lamp = (x, y) => { c.beginPath(); c.arc(x, y, 22, 0, TAU); c.fillStyle = 'rgba(216,176,255,.16)'; c.fill(); strokes(c, [x, y - 26, x, y - 10], 1.6, 0.8, dark); oval(c, x, y, 8, 10, '#e8ccff', 2); };
    // a árvore plantada ao contrário: a copa enterrada, o tronco sobe e as raízes abrem no ar
    for (const [x0, y0, x1, y1, lw] of [[176, 0, 160, -84, 17], [160, -84, 170, -150, 12], [170, -150, 118, -184, 7], [170, -150, 214, -196, 8], [170, -150, 168, -214, 6], [118, -184, 92, -180, 4], [118, -184, 106, -212, 4], [214, -196, 250, -200, 4], [214, -196, 224, -228, 4], [160, -84, 122, -112, 5]]) strokes(c, [x0, BASE + y0, x1, BASE + y1], lw, 1, dark);
    for (const [x, y] of [[92, -180], [106, -212], [168, -214], [224, -228], [250, -200]]) { c.beginPath(); c.arc(x, BASE + y, 3.2, 0, TAU); c.fillStyle = '#f0a8d8'; c.fill(); }
    // o arco quebrado, com uma lanterna pálida
    poly(c, [500, BASE, 506, BASE - 138, 528, BASE - 146, 532, BASE]); ink(c, stone, 2.2); poly(c, [618, BASE, 614, BASE - 92, 634, BASE - 108, 646, BASE]); ink(c, stone, 2.2);
    poly(c, [498, BASE - 138, 530, BASE - 184, 576, BASE - 192, 586, BASE - 168, 552, BASE - 166, 528, BASE - 144]); ink(c, stone, 2.2); lamp(562, BASE - 130);
    // a escada de pedras soltas, subindo para lugar nenhum
    for (let i = 0; i < 4; i++) { const x = 872 + i * 44, y = BASE - 46 - i * 27, w = 26 - i * 2; poly(c, [x - w, y, x + w, y, x + w - 3, y + 9, x + w * 0.15, y + 19, x - w * 0.35, y + 12, x - w + 3, y + 9]); ink(c, stone, 2); strokes(c, [x - w + 2, y + 1, x + w - 2, y + 1], 2.4, 0.8, '#f0a8d8'); }
    box(c, -4, BASE - 18, tw + 8, 22, '#24142e', 2.4);
  };
  S.GROUND.avesso = function (c, tw, P, r) {            // pedra preta com rachaduras acesas
    for (let y = BASE + 14, row = 0; y < Rg.H0; y += 34, row++) { strokes(c, [0, y, tw, y], 1.6, 0.4); for (let x = (row % 2) * 48; x < tw; x += 96) strokes(c, [x, y, x, y + 34], 1.6, 0.35); }
    for (let i = 0; i < 9; i++) { let x = r() * (tw - 80), y = BASE + 22 + r() * 92; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += 8 + r() * 14; y += (r() - 0.5) * 12; c.lineTo(x, y); } c.lineWidth = 4; c.strokeStyle = 'rgba(224,138,192,.22)'; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,200,240,.7)'; c.stroke(); }
  };
  S.DECO_ART.ghost_lamp = { light: [0, -124], draw(c) { strokes(c, [0, 0, 0, -96, 0, -96, 14, -116], 7, 1, '#1e0f2a'); oval(c, 0, -124, 17, 21, '#e8ccff', 2.4); strokes(c, [-8, -138, -10, -110, 8, -138, 10, -110], 1.4, 0.35); box(c, -12, -150, 24, 6, '#4a3458', 2); box(c, -12, -104, 24, 6, '#4a3458', 2); } };
  S.DECO_ART.float_rock = { draw(c, r) { c.beginPath(); c.ellipse(0, -4, 34, 7, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); const y = -78 - r() * 30; poly(c, [-40, y, -14, y - 18, 28, y - 12, 42, y + 6, 4, y + 38, -18, y + 24]); ink(c, '#4a3458', 2.6); strokes(c, [-24, y + 2, 4, y - 6, 24, y + 4], 2, 0.4, '#f0b8e0'); } };
  S.DECO.avesso = ['ghost_lamp', 'ghost_lamp', 'float_rock'];

  // a vista: a cidade de cima, pendurada no céu (o "chão é o céu" do lugar), e as luzes que caem para cima, do mar até ela
  S.VISTA = S.VISTA || {};
  const HANG = -312;                                     // a linha do chão da cidade pendurada
  S.VISTA.avesso = {
    at: 0.53, par: 0.12, w: 660, h: 420,
    lights: [[-216, -252], [-10, -268], [0, -214], [160, -266], [236, -250]],
    paint(c, P) {
      const rock = mixc(P.far, '#12061c', 0.3), rockL = mixc(P.far, P.skyMid, 0.34), town = mixc(P.mid, P.skyMid, 0.16), townD = mixc(town, '#0e0414', 0.32), rim = mixc(P.skyLow, '#ffffff', 0.1);
      const fill = (pts, col) => flat(c, pts, col), edge = (pts, a = 0.75, w = 2) => strokes(c, pts, w, a, rim);
      const lit = (x, y, w = 7, h = 11, col = '#ffd6a0') => { c.fillStyle = col; c.fillRect(x - w / 2, y, w, h); };
      // a grossura do chão (acima de quem olha) e a beira dele
      fill([-300, -420, 300, -420, 330, -384, 296, -362, 318, -342, 282, HANG, -290, HANG, -324, -336, -300, -356, -332, -392], rock);
      fill([-236, -420, -120, -420, -170, -372, -214, -366], rockL); fill([60, -420, 190, -420, 150, -380, 96, -356], rockL);
      edge([-324, -336, -290, HANG, -290, HANG, 282, HANG, 282, HANG, 318, -342]);
      // o coliseu pendurado (os arcos viram para baixo)
      fill([-278, HANG, -122, HANG, -128, -262, -148, -238, -200, -230, -252, -238, -272, -262], town);
      fill([-200, HANG, -122, HANG, -128, -262, -148, -238, -200, -230], townD);
      for (const [y, n, w] of [[-300, 6, 24], [-272, 5, 24]]) for (let i = 0; i < n; i++) { const x = -200 + (i - (n - 1) / 2) * w; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.lineTo(x + 7, y + 10); c.arc(x, y + 10, 7, 0, Math.PI); c.closePath(); c.fillStyle = (i + n) % 3 ? '#1a0a24' : '#ffd6a0'; c.fill(); }
      edge([-278, HANG, -272, -262, -272, -262, -252, -238, -252, -238, -200, -230, -200, -230, -148, -238]);
      // o mosteiro de cabeça para baixo, no meio: quatro andares e a agulha apontando para o chão
      let y = HANG;
      for (let i = 0; i < 4; i++) {
        const w = 124 - i * 25, hh = 24 - i * 2;
        fill([-w / 2, y, w / 2, y, w / 2 - 4, y + hh, -w / 2 + 4, y + hh], i % 2 ? townD : town);
        for (let j = 0; j < 4 - i; j++) lit((j - (3 - i) / 2) * 22, y + 6, 8, hh - 12, j % 2 ? '#f6b0e8' : '#ffd6a0');
        const e = y + hh, ov = w / 2 + 20;
        fill([-w / 2 + 6, e, w / 2 - 6, e, w / 2 + 4, e + 4, ov, e + 17, w / 2 - 8, e + 10, -w / 2 + 8, e + 10, -ov, e + 17, -w / 2 - 4, e + 4], townD);
        edge([-ov, e + 17, -w / 2 + 8, e + 10, -w / 2 + 8, e + 10, w / 2 - 8, e + 10, w / 2 - 8, e + 10, ov, e + 17], 0.7, 1.8);
        y = e + 10;
      }
      strokes(c, [0, y, 0, y + 40], 4, 1, townD); for (const dy of [12, 24]) { c.beginPath(); c.arc(0, y + dy, 5 - dy / 12, 0, TAU); c.fillStyle = rim; c.fill(); }
      // as casas penduradas
      const house = (x, w, h, col, win) => { fill([x - w / 2, HANG, x + w / 2, HANG, x + w / 2, HANG + h, x - w / 2, HANG + h], col); fill([x - w / 2 - 9, HANG + h, x + w / 2 + 9, HANG + h, x, HANG + h + w * 0.55], townD); edge([x - w / 2 - 9, HANG + h, x, HANG + h + w * 0.55, x, HANG + h + w * 0.55, x + w / 2 + 9, HANG + h]); for (const [dx, dy] of win) lit(x + dx, HANG + dy); };
      house(112, 40, 34, town, [[-8, 12], [8, 12]]); house(160, 46, 62, townD, [[0, 16], [-10, 38], [10, 38]]); house(212, 38, 26, town, [[0, 8]]); house(250, 30, 48, townD, [[0, 26]]);
      // raízes, correntes com lanterna e pedras que se soltaram
      for (const [x, l] of [[-304, 44], [-116, 30], [-92, 52], [80, 34], [276, 40]]) strokes(c, [x, HANG, x - 7, HANG + l * 0.6, x - 7, HANG + l * 0.6, x + 3, HANG + l], 3.4, 1, rock);
      for (const [x, l] of [[-98, 92], [74, 74]]) { strokes(c, [x, HANG, x, HANG + l], 1.6, 0.8, townD); c.beginPath(); c.ellipse(x, HANG + l + 9, 7, 9, 0, 0, TAU); c.fillStyle = '#ffd6f4'; c.fill(); }
      for (const [x, yy, w] of [[-262, -186, 26], [250, -178, 19], [206, -140, 10]]) { fill([x - w, yy, x - w * 0.3, yy - w * 0.5, x + w * 0.8, yy - w * 0.3, x + w, yy + w * 0.2, x, yy + w * 0.9], townD); edge([x - w, yy, x - w * 0.3, yy - w * 0.5, x - w * 0.3, yy - w * 0.5, x + w * 0.8, yy - w * 0.3]); }
    },
    live(c, t) {                                         // as luzes que sobem do mar parado até a cidade
      c.fillStyle = '#f6c6ff';
      for (let s = 0; s < 4; s++) {
        const x = [-250, -66, 92, 268][s];
        for (let i = 0; i < 9; i++) {
          const a = (t * (0.11 + s * 0.012) + i / 9 + s * 0.27) % 1, r = 3.6 - a * 2.2;
          c.globalAlpha = Math.sin(a * Math.PI) * 0.85; c.beginPath(); c.ellipse(x + Math.sin(a * 8 + s * 2) * 10 * (1 - a * 0.6), -66 - a * 168, r * 0.7, r * 1.5, 0, 0, TAU); c.fill();
        }
      }
      c.globalAlpha = 1;
    },
  };

  // ---------- o que vive ----------
  const P2 = Rg.prototype;
  /** A Porta sem Chave aberta (this.doorOpen, a cena diz): luz girando no vão. */
  P2._door = function (c, p) {
    const t = this.t, x = p.x, y = BASE - 148;
    c.save(); c.beginPath(); c.moveTo(x - 52, BASE - 36); c.lineTo(x - 54, BASE - 236); c.lineTo(x - 30, BASE - 261); c.lineTo(x + 30, BASE - 261); c.lineTo(x + 54, BASE - 236); c.lineTo(x + 52, BASE - 36); c.closePath(); c.clip();
    c.fillStyle = 'rgba(255,236,180,.85)'; c.fillRect(x - 56, BASE - 266, 112, 234);
    for (let i = 0; i < 6; i++) { const a = t * 0.7 + i * 1.05, rr = 18 + ((t * 22 + i * 24) % 120); c.strokeStyle = `rgba(255,255,255,${(0.75 * (1 - rr / 140)).toFixed(3)})`; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, rr * 0.6, rr, Math.sin(a) * 0.25, a, a + 4.4); c.stroke(); }
    for (let i = 0; i < 10; i++) { const a = (t * 0.35 + i / 10) % 1; c.fillStyle = `rgba(255,255,255,${(1 - a).toFixed(3)})`; c.fillRect(x - 44 + (i * 37) % 88, BASE - 40 - a * 200, 3, 3); }
    c.restore();
  };
  /** A toca ainda ocupada (this.used.den = a Pantera já é sua): dois olhos no escuro, que piscam. */
  P2._den = function (c, p) {
    if (this.used && this.used.den) return;
    const t = this.t, x = p.x, y = BASE - 104, open = (t % 4.3) < 0.14 ? 0.12 : 1, look = Math.sin(t * 0.5) * 7;
    for (const s of [-1, 1]) {
      const ex = x + look + s * 17;
      c.fillStyle = 'rgba(232,150,255,.22)'; c.beginPath(); c.ellipse(ex, y, 15, 11, 0, 0, TAU); c.fill();
      c.fillStyle = '#f6b8ff'; c.beginPath(); c.ellipse(ex, y, 8.5, 5 * open, -s * 0.28, 0, TAU); c.fill();
      c.fillStyle = '#160a1e'; c.beginPath(); c.ellipse(ex, y, 1.5, 4.4 * open, 0, 0, TAU); c.fill();
    }
  };
  // um lume: a luz pintada uma vez (dois tons: a arisca é rosada) e carimbada onde estiver, com o rabicho de faíscas
  let lumes = [];
  AoB.bus.on('gfx-reset', () => { lumes = []; });
  const lumeArt = shy => {
    const k = shy ? 1 : 0; if (lumes[k]) return lumes[k];
    const cv = AoB.canvas(128, 128), x = cv.getContext('2d'), col = shy ? '255,140,208' : '190,140,255', gr = x.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.45, `rgba(${col},.5)`); gr.addColorStop(1, `rgba(${col},0)`); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    // uma chama clara com rosto: a ponta para cima é o que a separa das partículas do lugar
    x.beginPath(); x.moveTo(64, 30); x.bezierCurveTo(70, 44, 86, 52, 86, 68); x.bezierCurveTo(86, 80, 76, 89, 64, 89); x.bezierCurveTo(52, 89, 42, 80, 42, 68); x.bezierCurveTo(42, 52, 58, 44, 64, 30); x.closePath();
    x.fillStyle = '#fff8ff'; x.fill(); x.lineWidth = 3.4; x.strokeStyle = shy ? '#c8388a' : '#7a3ac0'; x.lineJoin = 'round'; x.stroke();
    for (const s of [-1, 1]) { x.fillStyle = '#2a1240'; x.beginPath(); x.ellipse(64 + s * 7.5, 68, 3.4, shy ? 5.4 : 4.2, 0, 0, TAU); x.fill(); }
    return (lumes[k] = cv);
  };
  /** l = { x, y (mundo), shy, dir (para onde está indo), i } */
  P2.lume = function (c, l) {
    const t = this.t + l.i * 1.7, y = l.y + Math.sin(t * 2.2) * 8, x = l.x + Math.sin(t * 1.3) * 4, s = 92 + Math.sin(t * 3.1) * 7;
    for (let n = 1; n <= 3; n++) { c.globalAlpha = 0.8 - n * 0.2; c.fillStyle = l.shy ? '#ffb0e0' : '#d8b8ff'; c.beginPath(); c.arc(x - (l.dir || 0) * n * 17 + Math.sin(t * 4 + n * 2) * 5, y + 20 + n * 8 + Math.cos(t * 3 + n) * 3, 6 - n * 1.4, 0, TAU); c.fill(); }
    c.globalAlpha = 1; c.drawImage(lumeArt(l.shy), x - s / 2, y - s / 2, s, s);
  };
  /** A Fonte Negra e o Lago Espelho: bolhas e anéis. this.used[id] apaga o que já foi usado hoje. */
  P2._voidWater = function (c, p) {
    const t = this.t, x = p.x, off = this.used && this.used[p.id]; if (off) return;
    if (p.art === 'av_font') for (let i = 0; i < 6; i++) { const a = (t * 0.5 + i / 6) % 1; c.fillStyle = `rgba(232,138,208,${((1 - a) * 0.8).toFixed(3)})`; c.beginPath(); c.arc(x + Math.sin(i * 2.4) * 40, BASE - 42 - a * 130, 2 + (1 - a) * 3, 0, TAU); c.fill(); }
    else for (let i = 0; i < 3; i++) { const a = (t * 0.28 + i / 3) % 1; c.strokeStyle = `rgba(216,176,255,${((1 - a) * 0.6).toFixed(3)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(x, BASE - 12, 24 + a * 120, 4 + a * 13, 0, 0, TAU); c.stroke(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
