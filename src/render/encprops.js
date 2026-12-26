/* Desenhos dos encontros de viagem: carroça tombada, banca do mercador, os altares de cada terra, fogueira de viajantes, ruínas, baú,
 * brilho no mato, ervas e cogumelos que brilham, a roda caída e o acampamento dos bandidos. No traço da estrada (contorno escuro,
 * cor chapada com sombra recortada), nas cores da terra onde estão.
 * Cada peça parada é pintada UMA vez numa tela pequena (2× para ficar nítida em tela grande) e só carimbada a cada quadro; o que
 * mexe (chama, brilho, centelhas) é desenhado por cima, barato: um brilho pronto esticado e poucas formas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, D = AoB.Data;
  const INK = '#1f170f', SS = 2;
  const cache = new Map();
  AoB.bus && AoB.bus.on && AoB.bus.on('gfx-reset', () => { cache.clear(); glowCache.clear(); });

  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const poly = (c, p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
  const ink = (c, fill, lw = 2.6) => { if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); };
  const lines = (c, p, lw = 2, a = 1, col = INK) => { c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); c.restore(); };
  const shadow = (c, x, w, y = 2) => { c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y, w, Math.max(4, w * 0.06), 0, 0, 6.283); c.fill(); };
  const bio = b => D.biomes[b] || D.biomes.campos;

  /** Tela pronta de uma peça: w×h em unidades do mundo, âncora (ax, ay) = o ponto do chão sob a peça. */
  function sprite(key, w, h, ax, ay, paint) {
    let s = cache.get(key); if (s) return s;
    const cv = AoB.canvas(Math.ceil(w * SS), Math.ceil(h * SS)), c = cv.getContext('2d');
    c.scale(SS, SS); c.translate(ax, ay); c.lineCap = 'round'; c.lineJoin = 'round'; paint(c);
    s = { cv, w, h, ax, ay }; cache.set(key, s); return s;
  }
  const stamp = (c, s, x, y, flip) => { if (flip) { c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h); c.restore(); } else c.drawImage(s.cv, x - s.ax, y - s.ay, s.w, s.h); };

  // ---------- peças ----------
  function wheel(c, x, y, r, rot, col) { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); c.arc(0, 0, r, 0, 6.283); ink(c, null, 3.2); c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r - 3, 0, 6.283); c.stroke(); c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.lineWidth = 2; c.stroke(); lines(c, [-r + 3, 0, r - 3, 0, 0, -r + 3, 0, r - 3, -r * 0.68, -r * 0.68, r * 0.68, r * 0.68, -r * 0.68, r * 0.68, r * 0.68, -r * 0.68], 2.2); c.beginPath(); c.arc(0, 0, 5, 0, 6.283); ink(c, '#4a3624', 2); c.restore(); }
  function crate(c, x, y, s, col) { poly(c, [x - s, y, x + s, y, x + s, y - s * 1.7, x - s, y - s * 1.7]); ink(c, col, 2.4); lines(c, [x - s, y - s * 0.85, x + s, y - s * 0.85, x - s + 3, y - 3, x + s - 3, y - s * 1.7 + 3], 1.6, 0.4); }
  function sack(c, x, y, s, col) { c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x - s * 1.2, y - s * 1.3, x - s * 0.3, y - s * 1.6); c.lineTo(x + s * 0.3, y - s * 1.6); c.quadraticCurveTo(x + s * 1.2, y - s * 1.3, x + s, y); c.closePath(); ink(c, col, 2.2); lines(c, [x - s * 0.35, y - s * 1.45, x + s * 0.35, y - s * 1.45], 2.4, 0.7); }

  const P = {
    // carroça tombada: caixa inclinada sobre o eixo quebrado, lona torta, uma roda no chão (ou nenhuma: a variação em que ela rolou)
    cart(b, noWheel) {
      return sprite('cart' + b + (noWheel ? 'n' : ''), 360, 200, 170, 186, c => {
        const B = bio(b); shadow(c, 0, 160);
        c.save(); c.translate(40, -24); c.rotate(-0.16);
        poly(c, [-130, -10, 40, -10, 40, -56, -130, -56]); ink(c, '#8a6a44', 3); lines(c, [-130, -33, 40, -33, -80, -56, -80, -10, -20, -56, -20, -10], 2, 0.3);
        c.beginPath(); c.moveTo(-126, -56); c.bezierCurveTo(-120, -128, 30, -120, 36, -56); c.closePath(); ink(c, shade(B.accent, -0.1), 3);
        c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-10, -140, 60, 90); lines(c, [-90, -56, -84, -114, -40, -56, -40, -124, 0, -56, -2, -118], 2, 0.22); c.restore();
        wheel(c, -96, 0, 24, 0.4, '#7a5a3c');
        c.restore();
        lines(c, [60, -6, 96, -30], 4, 1, '#4a3624');                              // eixo partido apoiado no chão
        if (!noWheel) wheel(c, 120, -6, 24, 0, '#7a5a3c');
        crate(c, -150, 0, 14, '#9a7a4e'); sack(c, -118, 0, 12, '#c8b48a'); sack(c, 150, 0, 11, '#b8a47a');
      });
    },
    // carroça consertada: em pé sobre as duas rodas, caixa nivelada, lona reta e o varal pronto para o boi. A roda da frente é a nova
    // (madeira clara, ainda sem a poeira da estrada): é o que o herói fez, à vista de quem passa de novo por ali
    cartFixed(b) {
      return sprite('cartF' + b, 360, 200, 170, 186, c => {
        const B = bio(b); shadow(c, -10, 150);
        lines(c, [70, -42, 150, -10], 4, 1, '#4a3624'); lines(c, [150, -10, 156, 0], 3, 1, '#4a3624');                     // varal apoiado no chão
        poly(c, [-120, -36, 70, -36, 70, -84, -120, -84]); ink(c, '#8a6a44', 3); lines(c, [-120, -60, 70, -60, -70, -84, -70, -36, -10, -84, -10, -36], 2, 0.3);
        c.beginPath(); c.moveTo(-116, -84); c.bezierCurveTo(-110, -158, 60, -154, 66, -84); c.closePath(); ink(c, shade(B.accent, -0.1), 3);
        c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(20, -170, 60, 90); lines(c, [-80, -84, -76, -146, -30, -84, -30, -152, 14, -84, 12, -148], 2, 0.22); c.restore();
        wheel(c, -78, -24, 24, 0.4, '#7a5a3c'); wheel(c, 36, -24, 24, 0.1, '#c49a64');
        crate(c, -150, 0, 14, '#9a7a4e'); sack(c, 104, 0, 11, '#b8a47a');                                                   // a carga que falta subir
      });
    },
    // a roda que rolou para longe, deitada no capim
    wheelLost() { return sprite('wheelLost', 90, 60, 45, 52, c => { shadow(c, 0, 34); c.save(); c.scale(1, 0.42); wheel(c, 0, -26, 26, 0, '#7a5a3c'); c.restore(); }); },
    // banca do mercador: carrinho de mão com toldo listrado na cor da terra, caixotes, panelas penduradas, uma placa
    stall(b) {
      return sprite('stall' + b, 320, 240, 150, 226, c => {
        const B = bio(b), cl = shade(B.accent, 0.1); shadow(c, 0, 140);
        lines(c, [-110, 0, -110, -150, 110, 0, 110, -150], 5, 1, '#5a4430');
        poly(c, [-80, -30, 80, -30, 80, -74, -80, -74]); ink(c, '#8a6a44', 3); lines(c, [-80, -52, 80, -52], 2, 0.3);
        wheel(c, -50, -14, 16, 0.3, '#6a4c34'); wheel(c, 50, -14, 16, 0.9, '#6a4c34');
        c.beginPath(); c.moveTo(-128, -150); c.lineTo(128, -150); c.lineTo(118, -122); for (let i = 0; i < 8; i++) c.quadraticCurveTo(118 - (i + 0.5) * 29.5, -108, 118 - (i + 1) * 29.5, -122); c.closePath(); ink(c, '#f2e6c8', 3);
        c.save(); c.clip(); c.fillStyle = cl; for (let i = 0; i < 9; i += 2) c.fillRect(-128 + i * 29.5, -152, 29.5, 46); c.restore(); c.beginPath(); c.moveTo(-128, -150); c.lineTo(128, -150); c.lineTo(118, -122); for (let i = 0; i < 8; i++) c.quadraticCurveTo(118 - (i + 0.5) * 29.5, -108, 118 - (i + 1) * 29.5, -122); c.closePath(); ink(c, null, 3);
        for (const [px, col] of [[-70, '#b8562e'], [-46, '#5a7a8a'], [-22, '#c8a040']]) { c.beginPath(); c.arc(px, -96, 8, 0, 6.283); ink(c, col, 2); lines(c, [px, -104, px, -118], 1.6); }
        for (const [px, col] of [[-56, '#d0b070'], [-10, '#a8c0a0'], [36, '#c89a6a']]) { c.beginPath(); c.ellipse(px, -80, 12, 7, 0, 0, 6.283); ink(c, col, 2); }
        crate(c, 132, 0, 16, '#9a7a4e'); crate(c, 132, -27, 12, '#a88a5e'); sack(c, -138, 0, 13, '#c8b48a');
      });
    },
    // altares: cada terra reza para um lado (mar, caminho, ossos, folhas, runas)
    altar(b) {
      return sprite('altar' + b, 220, 230, 110, 218, c => {
        const B = bio(b), stone = B.rock; shadow(c, 0, 80);
        if (b === 'costa') {
          poly(c, [-56, 0, 56, 0, 48, -60, -48, -60]); ink(c, '#e8e2d2', 3); lines(c, [-40, -20, 40, -20, -36, -40, 36, -40], 1.6, 0.25);
          poly(c, [-64, -60, 64, -60, 60, -72, -60, -72]); ink(c, '#f2ede0', 3);
          c.beginPath(); c.ellipse(0, -80, 36, 10, 0, 0, 6.283); ink(c, '#cfc6b0', 2.6); c.beginPath(); c.ellipse(0, -81, 28, 6, 0, 0, 6.283); c.fillStyle = '#5fb0e0'; c.fill();
          poly(c, [64, 0, 92, 0, 90, -120, 66, -132]); ink(c, '#e8e2d2', 3); lines(c, [72, -10, 72, -118, 82, -6, 82, -124], 1.6, 0.25);
          c.beginPath(); c.moveTo(-20, -96); c.quadraticCurveTo(0, -126, 20, -96); c.quadraticCurveTo(0, -104, -20, -96); ink(c, '#f0c8b0', 2);
        } else if (b === 'campos') {
          lines(c, [0, 0, 0, -150], 9, 1, INK); lines(c, [0, -2, 0, -148], 6, 1, '#7a5a3c');
          poly(c, [-40, -150, 40, -150, 30, -96, -30, -96]); ink(c, '#8a6a44', 3); poly(c, [-50, -150, 0, -186, 50, -150]); ink(c, shade(B.accent, -0.2), 3);
          poly(c, [-20, -100, 20, -100, 20, -140, -20, -140]); ink(c, '#2a2018', 2); c.beginPath(); c.arc(0, -122, 6, 0, 6.283); c.fillStyle = '#e0c060'; c.fill();
          for (const [px, col] of [[-26, '#e8d060'], [-12, '#e07a6a'], [14, '#f0f0e0'], [26, '#c08ae0']]) { lines(c, [px, 0, px + 2, -18], 1.6, 0.9, '#4a6a2a'); c.beginPath(); c.arc(px + 2, -20, 4.5, 0, 6.283); ink(c, col, 1.4); }
        } else if (b === 'ermo') {
          lines(c, [0, 0, 0, -176], 10, 1, INK); lines(c, [0, -2, 0, -174], 7, 1, '#6a4a32');
          for (const [y, s] of [[-176, 1], [-140, 0.86], [-108, 0.74]]) { c.save(); c.translate(0, y); c.scale(s, s); c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(-22, -30, 0, -32); c.quadraticCurveTo(22, -30, 18, 0); c.lineTo(10, 10); c.lineTo(-10, 10); c.closePath(); ink(c, '#e8dcc0', 2.6); c.fillStyle = INK; c.beginPath(); c.ellipse(-7, -12, 4.5, 5.5, 0, 0, 6.283); c.ellipse(7, -12, 4.5, 5.5, 0, 0, 6.283); c.fill(); lines(c, [-6, 6, -6, 10, 0, 6, 0, 10, 6, 6, 6, 10], 1.6); c.restore(); }
          for (const [x0, col] of [[-6, '#c43a2a'], [6, '#8a2a1e']]) { c.beginPath(); c.moveTo(x0, -84); c.quadraticCurveTo(x0 * 5, -60, x0 * 3, -34); c.lineWidth = 5; c.strokeStyle = col; c.stroke(); }
          for (let i = 0; i < 5; i++) { const a = i / 4 * 3.14 - 3.14; c.beginPath(); c.ellipse(Math.cos(a) * 36, -3, 9, 5, 0.3, 0, 6.283); ink(c, stone, 2); }
        } else if (b === 'bosque') {
          c.beginPath(); c.moveTo(-44, 0); c.quadraticCurveTo(-56, -90, -20, -168); c.quadraticCurveTo(10, -184, 34, -150); c.quadraticCurveTo(54, -80, 44, 0); c.closePath(); ink(c, stone, 3.2);
          c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(10, -190, 60, 200); c.fillStyle = '#5a8a3a'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(-40 + (i * 37) % 80, -10 - (i * 53) % 160, 12, 6, 0.4, 0, 6.283); c.fill(); } c.restore();
          c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(-22, -96, 0, -128); c.quadraticCurveTo(22, -96, 0, -60); c.lineWidth = 3.4; c.strokeStyle = '#3a6a3a'; c.stroke(); lines(c, [0, -64, 0, -124], 2, 1, '#3a6a3a');
          for (const px of [-62, 58]) { c.beginPath(); c.ellipse(px, -8, 20, 12, 0, 3.14, 6.283); ink(c, '#4f7a34', 2); }
        } else {
          poly(c, [-50, 0, 50, 0, 42, -150, 0, -176, -42, -150]); ink(c, stone, 3.2);
          c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(12, -190, 60, 200); c.restore();
          lines(c, [-18, -130, -18, -90, -18, -110, -4, -122, 10, -136, 10, -96, 10, -116, 22, -104, -16, -70, 16, -70, -16, -70, 0, -50, 16, -70, 0, -50], 3, 1, '#7a4a20');
          poly(c, [-62, 0, 62, 0, 56, -14, -56, -14]); ink(c, shade(stone, -0.15), 2.6);
        }
      });
    },
    // fogueira de viajantes: roda de pedras, lenha, tripé com panela, duas esteiras e uma barraca na cor da terra
    camp(b, bandit) {
      return sprite('camp' + b + (bandit ? 'x' : ''), 380, 220, 190, 206, c => {
        const B = bio(b), cloth = bandit ? '#4a3a2e' : shade(B.accent, -0.05); shadow(c, 20, 170);
        // barraca atrás
        c.save(); c.translate(-96, 0); poly(c, [-80, 0, 0, -120, 80, 0]); ink(c, cloth, 3); c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, -130, 90, 140); c.restore();
        poly(c, [-18, 0, 0, -50, 18, 0]); ink(c, '#2a2018', 2.4); lines(c, [0, -120, 0, -136], 3, 1, '#5a4430'); if (bandit) { lines(c, [-60, -20, 60, -20], 2, 0.4); for (let i = 0; i < 3; i++) { c.fillStyle = '#6a2a1e'; poly(c, [-50 + i * 40, -60, -36 + i * 40, -60, -43 + i * 40, -46]); c.fill(); } } c.restore();
        // esteiras
        for (const [x0, col] of [[60, '#8a5a3a'], [128, '#5a6a7a']]) { c.beginPath(); c.ellipse(x0, -4, 30, 7, 0, 0, 6.283); ink(c, col, 2); c.beginPath(); c.ellipse(x0 - 22, -9, 9, 7, 0, 0, 6.283); ink(c, '#d8c8a8', 1.8); }
        // roda de pedras e lenha (a chama é desenhada ao vivo)
        for (let i = 0; i < 8; i++) { const a = i / 7 * 3.14; c.beginPath(); c.ellipse(Math.cos(a) * 34, -2 - Math.sin(a) * 6, 10, 7, 0, 0, 6.283); ink(c, shade(B.rock, -0.1), 2); }
        lines(c, [-22, -6, 18, -14, -16, -14, 22, -4], 7, 1, INK); lines(c, [-22, -6, 18, -14, -16, -14, 22, -4], 4.5, 1, '#6a4428');
        lines(c, [-30, 0, 0, -70, 30, 0, 0, -70, 0, -70, 0, -46], 2.6, 1, '#3a2a1e'); c.beginPath(); c.ellipse(0, -40, 13, 9, 0, 0, 6.283); ink(c, '#4a4a4e', 2.2);
        if (bandit) { lines(c, [170, 0, 162, -80, 182, 0, 176, -84], 3, 1, '#5a4430'); c.beginPath(); c.moveTo(150, -70); c.lineTo(190, -78); c.lineWidth = 3; c.strokeStyle = '#9aa0a8'; c.stroke(); crate(c, 140, 0, 13, '#7a5a3a'); }
      });
    },
    // ruínas da terra: colunas quebradas, bloco caído, um arco pela metade, musgo
    ruins(b) {
      return sprite('ruins' + b, 420, 300, 210, 286, c => {
        const B = bio(b), st = b === 'costa' ? '#e2dccb' : B.rock, sd = shade(st, -0.22); shadow(c, 0, 190);
        const col = (x, h, w) => { poly(c, [x - w, 0, x + w, 0, x + w * 0.86, -h, x + w * 0.2, -h - 10, x - w * 0.6, -h + 4, x - w * 0.86, -h]); ink(c, st, 3); c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + w * 0.3, -h - 20, w, h + 30); c.restore(); lines(c, [x - w * 0.4, -6, x - w * 0.36, -h + 6, x + w * 0.1, -6, x + w * 0.1, -h + 2], 1.6, 0.22); poly(c, [x - w * 1.3, 0, x + w * 1.3, 0, x + w * 1.2, -14, x - w * 1.2, -14]); ink(c, sd, 2.6); };
        // arco pela metade ao fundo
        c.save(); c.globalAlpha = 0.9; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-40, -150); c.quadraticCurveTo(-40, -230, 40, -236); c.lineTo(52, -214); c.quadraticCurveTo(-12, -206, -12, -150); c.lineTo(-12, 0); c.closePath(); ink(c, sd, 3); c.restore();
        col(-140, 190, 22); col(110, 120, 24); col(170, 62, 22);
        c.save(); c.translate(20, -2); c.rotate(0.12); poly(c, [-50, 0, 50, 0, 50, -34, -50, -34]); ink(c, st, 3); lines(c, [-20, -2, -20, -32, 20, -2, 20, -32], 1.6, 0.25); c.restore();
        c.fillStyle = b === 'ermo' ? '#8a7a3e' : '#5a8a3a'; for (let i = 0; i < 18; i++) { c.beginPath(); c.ellipse(-190 + (i * 47) % 380, -4 - (i * 31) % 40 * (i % 3 === 0 ? 3 : 0.4), 10, 5, 0.3, 0, 6.283); c.fill(); }
      });
    },
    chest(open) {
      return sprite('chest' + (open ? 'o' : ''), 110, 100, 55, 92, c => {
        shadow(c, 0, 40); poly(c, [-36, 0, 36, 0, 36, -38, -36, -38]); ink(c, '#8a5a2e', 2.8); lines(c, [-36, -20, 36, -20], 2, 0.35); lines(c, [-26, 0, -26, -38, 26, 0, 26, -38], 4, 1, '#c8a040');
        if (open) { poly(c, [-36, -38, 36, -38, 30, -74, -30, -74]); ink(c, '#6a4424', 2.8); c.fillStyle = '#f2c94c'; c.beginPath(); c.ellipse(0, -38, 30, 6, 0, 0, 6.283); c.fill(); }
        else { c.beginPath(); c.moveTo(-36, -38); c.quadraticCurveTo(0, -64, 36, -38); c.closePath(); ink(c, '#9a6a36', 2.8); poly(c, [-6, -40, 6, -40, 6, -28, -6, -28]); ink(c, '#e0c060', 1.8); }
      });
    },
    // moita na beira do caminho (o brilho por cima é ao vivo)
    bush(b) { return sprite('bush' + b, 150, 90, 75, 84, c => { const B = bio(b); shadow(c, 0, 56); for (const [x, y, r] of [[-30, -22, 26], [10, -34, 32], [40, -18, 22], [-6, -14, 28]]) { c.beginPath(); c.arc(x, y, r, 0, 6.283); ink(c, B.leaf, 2.4); } c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(28, -16, 22, 0, 6.283); c.fill(); }); },
    // erva da herbalista (estrada) / cogumelo que brilha (floresta)
    herb(forest) {
      return sprite('herb' + (forest ? 'f' : ''), 70, 70, 35, 64, c => {
        shadow(c, 0, 22);
        if (forest) for (const [x, h, r] of [[-10, 20, 11], [8, 28, 13], [18, 14, 8]]) { lines(c, [x, 0, x, -h], 5, 1, INK); lines(c, [x, 0, x, -h], 3, 1, '#e8e0cc'); c.beginPath(); c.ellipse(x, -h, r, r * 0.6, 0, 3.14, 6.283); c.closePath(); ink(c, '#7ad0c8', 2); }
        else for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; c.save(); c.rotate(a * 0.5); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -18, 0, -34); c.quadraticCurveTo(8, -18, 0, 0); ink(c, '#6aa84a', 1.8); c.restore(); }
        if (!forest) { c.beginPath(); c.arc(0, -36, 5, 0, 6.283); ink(c, '#f0e070', 1.6); }
      });
    },
    // ---------- covis trancados (src/scenes/unlock.js) ----------
    // poste do vigia da enseada: lampião pendurado num braço, corda enrolada, caixote e pegadas na areia molhada (o vidro aceso de
    // noite; o brilho em volta é ao vivo)
    lantern(lit) {
      return sprite('lantern' + (lit ? 1 : 0), 200, 210, 70, 198, c => {
        shadow(c, 10, 70);
        for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(40,30,20,.22)'; c.beginPath(); c.ellipse(-60 + i * 26, -2 + (i % 2) * 5, 7, 3, 0.2, 0, 6.283); c.fill(); }
        poly(c, [-6, 0, 6, 0, 5, -170, -5, -170]); ink(c, '#6a4c30', 2.6); lines(c, [-2, -10, -2, -160], 1.6, 0.3);
        poly(c, [-4, -164, 40, -164, 40, -156, -4, -156]); ink(c, '#6a4c30', 2.2); lines(c, [0, -140, 28, -160], 3.4, 1, '#6a4c30');
        lines(c, [34, -156, 34, -146], 1.6); poly(c, [26, -146, 42, -146, 44, -140, 24, -140]); ink(c, '#3a3a3e', 2);
        poly(c, [26, -140, 42, -140, 41, -116, 27, -116]); ink(c, lit ? '#ffd76a' : '#4a4a40', 2.2); lines(c, [34, -140, 34, -116], 1.4, 0.6);
        poly(c, [24, -116, 44, -116, 42, -110, 26, -110]); ink(c, '#3a3a3e', 2);
        c.beginPath(); c.ellipse(-34, -6, 18, 7, 0, 0, 6.283); ink(c, '#a88a5a', 2); c.beginPath(); c.ellipse(-34, -10, 11, 4, 0, 0, 6.283); ink(c, null, 1.4);
        crate(c, 70, 0, 18, '#8a6a44');
      });
    },
    // pedra-marco do rei: pedra em pé arredondada, líquen, a coroa e a sílaba gravadas (a sílaba é o que se vai ler)
    marker(b) {
      return sprite('marker' + b, 140, 150, 70, 140, c => {
        const B = bio(b), st = shade(B.rock || '#8d8a80', 0.1); shadow(c, 0, 50);
        c.beginPath(); c.moveTo(-32, 0); c.lineTo(-36, -84); c.quadraticCurveTo(-30, -122, 0, -124); c.quadraticCurveTo(30, -122, 34, -84); c.lineTo(30, 0); c.closePath(); ink(c, st, 3);
        c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(10, -130, 40, 140); c.restore();
        poly(c, [-12, -92, -12, -104, -6, -98, 0, -108, 6, -98, 12, -104, 12, -92]); ink(c, null, 1.8);
        lines(c, [-16, -74, 16, -74, -14, -64, 14, -64, -10, -54, 10, -54], 1.8, 0.45);
        c.beginPath(); c.rect(-14, -42, 28, 22); ink(c, shade(st, -0.12), 1.8);
        c.fillStyle = 'rgba(110,140,60,.6)'; for (const [x, y, r] of [[-26, -20, 9], [-20, -8, 7], [24, -100, 6], [20, -12, 8], [-30, -60, 5]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, 6.283); c.fill(); }
      });
    },
    // as três armadilhas da trilha: mandíbula de ferro, laço de arame com o filhote de cervo branco preso, cova de estacas
    trap(i, b) {
      return sprite('trap' + i + b, 220, 160, 110, 148, c => {
        const B = bio(b); shadow(c, 0, 80);
        const leaves = n => { for (let k = 0; k < n; k++) { const x = -80 + (k * 37) % 160, y = -4 - (k * 13) % 10; c.save(); c.translate(x, y); c.rotate(k); c.beginPath(); c.ellipse(0, 0, 8, 4, 0, 0, 6.283); ink(c, k % 2 ? '#8a6a30' : shade(B.accent, -0.1), 1.4); c.restore(); } };
        if (i === 0) {          // mandíbula aberta: dois semicírculos dentados, a mola e a corrente até a estaca
          for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 26, -8, 26, 10, 0, d < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, d < 0 ? Math.PI * 1.5 : Math.PI * 0.5); ink(c, null, 4); c.strokeStyle = '#7d828a'; c.lineWidth = 2.4; c.stroke();
            for (let k = 0; k < 4; k++) { const a = (d < 0 ? Math.PI * 0.65 : -Math.PI * 0.35) + k * 0.24, x = d * 26 + Math.cos(a) * 26, y = -8 + Math.sin(a) * 10; poly(c, [x - 3, y, x + 3, y, x - d * 2, y - 8]); ink(c, '#9aa0a8', 1.2); } }
          c.beginPath(); c.ellipse(0, -6, 10, 5, 0, 0, 6.283); ink(c, '#5a5e66', 2); lines(c, [52, -6, 80, -2], 3, 1, '#5a5e66');
          poly(c, [78, 2, 86, 2, 84, -20, 80, -20]); ink(c, '#6a4c30', 2); leaves(6);
        } else if (i === 1) {   // laço: galho vergado, o arame e o filhote deitado com a pata presa
          c.beginPath(); c.moveTo(-90, 0); c.quadraticCurveTo(-96, -120, -20, -130); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#6a4c30'; c.stroke();
          lines(c, [-20, -130, 18, -34], 1.6, 0.9, '#c8ccd2');
          c.beginPath(); c.ellipse(20, -16, 40, 15, 0, 0, 6.283); ink(c, '#f2eee4', 2.6);
          for (const x of [-2, 40]) { c.beginPath(); c.ellipse(x, -4, 6, 4, 0, 0, 6.283); ink(c, '#e6e0d2', 1.8); }
          c.beginPath(); c.ellipse(64, -30, 13, 10, -0.3, 0, 6.283); ink(c, '#f2eee4', 2.4); poly(c, [56, -38, 50, -56, 62, -42]); ink(c, '#f2eee4', 2); poly(c, [66, -40, 70, -58, 74, -40]); ink(c, '#f2eee4', 2);
          c.beginPath(); c.arc(68, -32, 2.2, 0, 6.283); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(76, -27, 2, 0, 6.283); c.fill();
          for (const [x, y] of [[0, -22], [26, -10], [10, -6]]) { c.beginPath(); c.arc(x, y, 3, 0, 6.283); c.fillStyle = 'rgba(200,190,170,.8)'; c.fill(); }
          lines(c, [18, -34, 14, -50, 14, -50, 22, -60], 3, 1, INK); lines(c, [18, -34, 14, -50, 14, -50, 22, -60], 1.6, 1, '#f2eee4');
          c.beginPath(); c.arc(20, -58, 5, 0, 6.283); c.lineWidth = 1.4; c.strokeStyle = '#c8ccd2'; c.stroke(); leaves(4);
        } else {                // cova coberta de galhos, as pontas das estacas aparecendo, a linha de disparo rente ao chão
          c.beginPath(); c.ellipse(0, -6, 74, 14, 0, 0, 6.283); ink(c, '#1a120c', 2.6);
          for (let k = 0; k < 6; k++) { const x = -48 + k * 19; poly(c, [x - 4, -4, x + 4, -4, x, -22]); ink(c, '#8a6a44', 1.6); }
          lines(c, [-80, -12, 70, -2, -70, 0, 76, -14, -60, -16, 50, 4], 4, 1, '#6a4c30'); leaves(8);
          lines(c, [-100, -4, 100, -4], 1.2, 0.9, '#d8d2c0'); for (const x of [-100, 100]) { poly(c, [x - 3, 0, x + 3, 0, x + 2, -16, x - 2, -16]); ink(c, '#6a4c30', 1.4); }
        }
      });
    },
    // Círculo de Pedras: menires em roda, a pedra chata onde a sentinela fica (topo a 56 do chão) à esquerda
    circle(b) {
      return sprite('circle' + b, 720, 230, 360, 216, c => {
        const B = bio(b), st = shade(B.rock || '#8a6a50', -0.02); shadow(c, 0, 320);
        const men = (x, h, w, lean) => { c.save(); c.translate(x, 0); c.rotate(lean); poly(c, [-w, 0, -w * 0.9, -h * 0.8, -w * 0.4, -h, w * 0.5, -h * 0.96, w * 0.9, -h * 0.7, w, 0]); ink(c, st, 3); c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(w * 0.2, -h - 4, w, h + 8); c.restore(); c.restore(); };
        men(-120, 150, 26, -0.05); men(-20, 190, 30, 0.02); men(100, 160, 28, 0.06); men(220, 120, 24, -0.04); men(310, 170, 26, 0.03);
        lines(c, [-20, -140, 22, -150, -100, -110, -80, -112], 2, 0.4, '#c84a30');
        // a pedra chata da sentinela (o topo é onde ela pisa)
        poly(c, [-330, 0, -324, -46, -300, -58, -230, -60, -196, -50, -186, 0]); ink(c, shade(st, 0.06), 3); lines(c, [-320, -40, -196, -44], 2, 0.3);
      });
    },
    // esteira de couro do dorminhoco, a fogueira apagada, ossos roídos (o osso-sinete fica no cinto dele, não aqui)
    bedroll(b) {
      return sprite('bedroll' + b, 220, 80, 110, 70, c => {
        shadow(c, 0, 90); c.beginPath(); c.ellipse(-6, -6, 70, 12, 0, 0, 6.283); ink(c, '#7a5232', 2.6); lines(c, [-60, -8, 50, -8], 2, 0.3);
        c.beginPath(); c.ellipse(-62, -12, 16, 10, 0, 0, 6.283); ink(c, '#6a4428', 2);
        for (let i = 0; i < 5; i++) { const a = i / 4 * 3.14; c.beginPath(); c.ellipse(80 + Math.cos(a) * 16, -2 - Math.sin(a) * 4, 6, 4, 0, 0, 6.283); ink(c, '#6a5a50', 1.6); }
        lines(c, [72, -6, 90, -10, 74, -10, 88, -4], 4, 1, '#2a2018');
        for (const [x, a] of [[30, 0.4], [44, -0.3]]) { c.save(); c.translate(x, -4); c.rotate(a); c.beginPath(); c.rect(-10, -2, 20, 4); ink(c, '#e8dcbc', 1.4); c.restore(); }
      });
    },
  };

  // ---------- o que mexe (ao vivo) ----------
  // brilhos prontos (um por cor, pintados uma vez): esticar uma imagem é bem mais barato que um gradiente por quadro
  const glowCache = new Map();
  function glowOf(col) {
    let sp = glowCache.get(col); if (sp) return sp;
    sp = AoB.canvas(96, 96); const x = sp.getContext('2d'), gr = x.createRadialGradient(48, 48, 2, 48, 48, 48); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 96, 96);
    glowCache.set(col, sp); return sp;
  }
  const W = 'rgba(255,240,190,.95)', F = 'rgba(255,150,60,.95)';
  /** Chama de fogueira (x, y = base da lenha). */
  function flame(c, x, y, t, s = 1) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55 + Math.sin(t * 13) * 0.08; c.drawImage(glowOf(F), x - 70 * s, y - 100 * s, 140 * s, 140 * s); c.restore();
    for (const [dx, h, col] of [[-8, 40, '#e8582a'], [6, 52, '#f2a03a'], [-1, 30, '#ffe08a']]) {
      const f = Math.sin(t * 11 + dx) * 4 * s, hh = h * s * (0.9 + Math.sin(t * 9 + dx * 3) * 0.1);
      c.beginPath(); c.moveTo(x + (dx - 10) * s, y); c.quadraticCurveTo(x + (dx - 12) * s + f, y - hh * 0.6, x + dx * s + f * 1.6, y - hh); c.quadraticCurveTo(x + (dx + 12) * s + f, y - hh * 0.6, x + (dx + 10) * s, y); c.closePath(); c.fillStyle = col; c.fill();
    }
  }
  /** Brilho que chama o olho (achado, erva, altar aceso): um halo que pulsa e uma estrela de quatro pontas. */
  function sparkle(c, x, y, t, col = '#fff1b0', s = 1) {
    const p = 0.5 + 0.5 * Math.sin(t * 4);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + p * 0.35; c.drawImage(glowOf(W), x - 34 * s, y - 34 * s, 68 * s, 68 * s);
    c.globalAlpha = 0.6 + p * 0.4; c.fillStyle = col; const r = (8 + p * 6) * s; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.22, y - r * 0.22); c.lineTo(x + r, y); c.lineTo(x + r * 0.22, y + r * 0.22); c.lineTo(x, y + r); c.lineTo(x - r * 0.22, y + r * 0.22); c.lineTo(x - r, y); c.lineTo(x - r * 0.22, y - r * 0.22); c.closePath(); c.fill(); c.restore();
  }
  /** Halo colorido (altar aceso, cogumelo, erva): col em rgba(). */
  function halo(c, x, y, r, col, a) { if (a <= 0.01) return; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.drawImage(glowOf(col), x - r, y - r, r * 2, r * 2); c.restore(); }
  /** Balão de alerta sobre a cabeça: "!" (viu você), "?" (desconfiado, com a fração cheia), "Zz" (dormindo) ou "quest" (parada de
   *  jornada: losango dourado com "!" escuro — forma e cor diferentes do perigo, para não depender só da cor). */
  function alert(c, x, y, kind, fill, t) {
    if (kind === 'quest') {
      c.save(); c.translate(x, y - 16); c.beginPath(); c.moveTo(0, -19); c.lineTo(17, 0); c.lineTo(0, 19); c.lineTo(-17, 0); c.closePath();
      c.fillStyle = '#e9b949'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      c.fillStyle = INK; c.font = '700 22px Oswald, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1); c.restore(); return;
    }
    c.save(); c.translate(x, y); const s = kind === '!' ? 1 + Math.max(0, Math.sin(t * 10)) * 0.08 : 1; c.scale(s, s);
    if (kind === 'z') { c.globalAlpha = 0.85; c.fillStyle = '#f4efe0'; c.strokeStyle = INK; c.lineWidth = 3; c.font = '700 22px Oswald, sans-serif'; const o = Math.sin(t * 2) * 3; c.strokeText('z', 4, -6 + o); c.fillText('z', 4, -6 + o); c.font = '700 16px Oswald, sans-serif'; c.strokeText('z', 18, -22 - o); c.fillText('z', 18, -22 - o); c.restore(); return; }
    c.beginPath(); c.arc(0, -16, 16, 0, 6.283); c.fillStyle = '#f4efe0'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    if (kind === '?') { c.save(); c.beginPath(); c.arc(0, -16, 13, 0, 6.283); c.clip(); c.fillStyle = 'rgba(224,180,60,.75)'; c.fillRect(-14, -3 - 26 * fill, 28, 26 * fill); c.restore(); }
    else { c.beginPath(); c.arc(0, -16, 13, 0, 6.283); c.fillStyle = '#d6483f'; c.fill(); }
    c.fillStyle = kind === '!' ? '#fff' : INK; c.font = '700 22px Oswald, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(kind, 0, -15); c.restore();
  }

  R.EncProps = { P, stamp, flame, sparkle, halo, alert, clear: () => cache.clear(), size: () => cache.size };
})(typeof window !== 'undefined' ? window : globalThis);
