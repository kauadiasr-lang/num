/* Floresta Ancestral — a trilha fora da cidade, de lado, com a mesma câmera e o mesmo traço da praça (cor chapada, contorno escuro).
 * Camadas, de trás para a frente: céu da hora, morros enevoados (parallax 0,2), troncos do meio da mata (0,5), chão de terra
 * batida, árvores perto da trilha, os quatro lugares (saída, acampamento dos caçadores, altar do Espírito e o Coração Corrompido)
 * e as Árvores Anciãs que dão Seiva. Tudo isso é pintado UMA vez por tamanho de tela e só carimbado a cada quadro. O que vive (fogo
 * do acampamento, runas do altar, o coração pulsando, a seiva dourada, vagalumes, folhas, raios de sol) é desenhado por cima.
 * A mata é mais escura que a rua: de dia a copa já faz sombra (a camada da noite nunca zera), à noite só as luzes recortam o escuro,
 * e perto do Coração tudo puxa para o violeta. Céu, clima e escuridão vêm de src/render/sky.js — os mesmos da praça e da arena. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, F = AoB.Data.forest;

  const INK = '#1f170f';
  const H0 = 540, BASE = 410, WALK = 476, NPC_Y = 452;
  const WORLD_W = F.length;
  const PAL = { skyTop: '#2c5476', skyMid: '#88b3ae', skyLow: '#efdb9e', night: '#08121d', wall2: '#3e5a3c', accent: '#6dbb5a' };
  const BARK = ['#5d4330', '#4c3626', '#6a4c34'], LEAF = ['#2f5a2c', '#3b6b34', '#27492a'];
  // Os lugares da trilha (as posições moram em D.forest: o desenho e a regra leem a mesma tabela)
  const POIS = [
    { id: 'exit', x: F.exit, w: 250, h: 280, name: 'Trilha de volta', icon: 'gate', verb: 'Voltar' },          // volta para a placa do meio (ou para a cidade, num save antigo)
    { id: 'camp', x: F.camp, w: 440, h: 230, name: 'Acampamento dos Caçadores', icon: 'flame', verb: null },
    { id: 'altar', x: F.altar, w: 380, h: 330, name: 'Altar do Espírito', icon: 'leaf', verb: 'Falar com o Espírito' },
    { id: 'heart', x: F.heart, w: 560, h: 480, name: 'Coração Corrompido', icon: 'heart', verb: 'Enfrentar' },
  ];
  const SAP = F.sap.map((x, i) => ({ id: 'sap', i, x, w: 250, h: 470, name: 'Árvore Anciã', icon: 'drop', verb: 'Colher seiva' }));
  const HOLLOW_Y = BASE - 168;           // altura do oco da Árvore Anciã (onde a seiva brilha)
  const FIRE = { x: F.camp - 40, y: BASE + 46 };
  const HEART_C = { x: F.heart + 10, y: BASE - 200 };

  // ---------- cor ----------
  const rgb = h => { if (h[0] !== "#") { const m = h.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; } const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };   // aceita rgb() também (sh de sh)
  const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };
  const sh = (hex, k) => { const c = rgb(hex); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- primitivas no traço do rascunho ----------
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  function blob(c, cx, cy, rx, ry, n, r, jag = 0.18) {        // massa de folhas: contorno ondulado em volta de uma elipse
    c.beginPath();
    for (let i = 0; i <= n; i++) { const a = i / n * 6.283, k = 1 + (i % 2 ? -jag : jag * 0.4) * (0.6 + r() * 0.8), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; i ? c.quadraticCurveTo(cx + Math.cos(a - 3.14 / n) * rx * 1.12, cy + Math.sin(a - 3.14 / n) * ry * 1.12, x, y) : c.moveTo(x, y); }
    c.closePath();
  }
  function strokes(c, segs, lw, a, col = INK) { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); c.restore(); }

  // Tronco: cor chapada que afina para cima, sombra recortada à direita (a luz vem da esquerda, como nos gladiadores), riscos de
  // casca, raízes abertas no pé e o contorno grosso por último. (0,0) = pé do tronco no chão.
  function trunk(c, r, w, h, col, o = {}) {
    const top = w * 0.62, lean = o.lean || 0;
    const pts = [-w / 2 - w * 0.35, 0, -w / 2, -h * 0.08, -top / 2 + lean, -h, top / 2 + lean, -h, w / 2, -h * 0.08, w / 2 + w * 0.38, 0];
    poly(c, pts); c.fillStyle = col; c.fill();
    c.save(); poly(c, pts); c.clip(); c.fillStyle = sh(col, -0.32); c.fillRect(w * 0.18, -h - 4, w, h + 6); c.restore();
    const segs = []; for (let i = 0; i < Math.round(h / 34); i++) { const y = -10 - r() * (h - 20), x = (r() - 0.5) * w * 0.7, l = 14 + r() * 30; segs.push(x, y, x + (r() - 0.5) * 4, y - l); }
    strokes(c, segs, 2, 0.32);
    poly(c, pts); ink(c, null, 3);
    // raízes que somem no chão
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * w * 0.3, -6); c.quadraticCurveTo(s * w * 0.75, -4, s * w * (0.9 + r() * 0.3), 6); c.lineTo(s * w * 0.55, 6); c.closePath(); ink(c, sh(col, -0.12), 2.4); }
  }
  function canopy(c, r, cx, cy, rx, ry, col) {
    blob(c, cx, cy + ry * 0.2, rx * 1.04, ry, 14, r); c.fillStyle = sh(col, -0.3); c.fill();
    blob(c, cx - rx * 0.06, cy, rx, ry * 0.92, 14, r); ink(c, col, 3);
    c.save(); blob(c, cx - rx * 0.06, cy, rx, ry * 0.92, 14, r); c.clip(); c.fillStyle = sh(col, 0.14); c.beginPath(); c.ellipse(cx - rx * 0.4, cy - ry * 0.35, rx * 0.5, ry * 0.4, 0, 0, 6.283); c.fill(); c.restore();
  }

  // ---------- árvore comum perto da trilha (4 formas; 0,0 = pé) ----------
  function paintTree(c, v) {
    const r = (s => () => s.next())(AoB.makeRng(91 + v * 17)), w = [46, 58, 40, 64][v], h = 430, col = BARK[v % 3], leaf = LEAF[v % 3];
    // galho saindo do tronco para o lado
    const s = v % 2 ? 1 : -1; c.beginPath(); c.moveTo(s * 8, -250); c.quadraticCurveTo(s * 60, -290, s * (90 + v * 8), -340); c.lineTo(s * (84 + v * 8), -350); c.quadraticCurveTo(s * 50, -300, s * 2, -278); c.closePath(); ink(c, sh(col, -0.1), 2.6);
    trunk(c, r, w, h, col, { lean: (v - 1.5) * 4 });
    // copa no alto (passa da borda de cima da tela: a mata vista de baixo)
    canopy(c, r, s * (96 + v * 8), -350, 70, 42, leaf);
    canopy(c, r, -s * 30, -440, 130, 64, leaf);
    canopy(c, r, s * 40, -470, 110, 50, sh(leaf, 0.06));
    // um nó escuro e musgo no pé
    c.fillStyle = sh(col, -0.45); c.beginPath(); c.ellipse(-w * 0.12, -160 - v * 20, 5, 8, 0, 0, 6.283); c.fill();
    c.fillStyle = '#5f8a3a'; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(-w * 0.28, -12, w * 0.22, 7, 0, 0, 6.283); c.fill(); c.globalAlpha = 1;
  }
  // ---------- Árvore Anciã (dá Seiva): tronco enorme, raízes altas, um oco onde a seiva brilha ----------
  function paintAncient(c, v) {
    const r = (s => () => s.next())(AoB.makeRng(311 + v * 7)), col = v ? '#5a4232' : '#64493a', leaf = v ? '#2e5a30' : '#355f2e';
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {          // raízes altas, em arco, que saem do chão
      const x0 = s * (40 + k * 26), x1 = s * (110 + k * 40 + r() * 20);
      c.beginPath(); c.moveTo(x0, -90 + k * 30); c.quadraticCurveTo(s * (90 + k * 30), -60 + k * 20, x1, 8); c.lineTo(x1 - s * 22, 8); c.quadraticCurveTo(s * (70 + k * 20), -40, x0 - s * 6, -60 + k * 30); c.closePath(); ink(c, sh(col, -0.1 - k * 0.08), 2.8);
    }
    trunk(c, r, 118, 470, col, { lean: v ? 6 : -6 });
    // musgo pendurado e anéis de casca grossa
    c.fillStyle = '#6f9a42'; for (let i = 0; i < 4; i++) { const x = -40 + i * 24, y = -300 - r() * 120; c.beginPath(); c.moveTo(x - 10, y); c.quadraticCurveTo(x, y + 40 + r() * 30, x + 10, y); c.fill(); }
    strokes(c, [-50, -230, 30, -236, -46, -330, 34, -326], 2.4, 0.35);
    // o oco: escuro por dentro, borda de casca grossa (a seiva é desenhada viva por cima quando há)
    const oy = HOLLOW_Y - BASE; c.beginPath(); c.ellipse(-4, oy, 20, 30, 0, 0, 6.283); ink(c, '#1a120c', 3.4);
    c.strokeStyle = sh(col, 0.15); c.lineWidth = 4; c.beginPath(); c.ellipse(-6, oy - 2, 23, 33, 0, Math.PI * 0.75, Math.PI * 1.45); c.stroke();
    // marca dos caçadores de seiva: três talhos antigos na casca
    strokes(c, [26, oy + 50, 38, oy + 70, 32, oy + 48, 44, oy + 68, 38, oy + 46, 50, oy + 66], 2.6, 0.5, '#2a1a10');
    canopy(c, r, -80, -420, 150, 70, leaf); canopy(c, r, 90, -450, 150, 66, sh(leaf, 0.05)); canopy(c, r, 0, -500, 200, 70, leaf);
  }

  // ---------- os lugares (pintados uma vez; 0,0 = centro do pé) ----------
  const PAINT = {
    // saída: arco de troncos amarrados com uma placa e uma lanterna (a trilha de volta, para a esquerda)
    exit(c, r) {
      for (const s of [-1, 1]) { c.save(); c.translate(s * 82, 0); trunk(c, r, 26, 250, '#6a4c34'); c.restore(); }
      c.beginPath(); c.moveTo(-104, -236); c.quadraticCurveTo(0, -272, 104, -236); c.lineTo(104, -218); c.quadraticCurveTo(0, -252, -104, -218); c.closePath(); ink(c, '#7a5638', 3);
      strokes(c, [-60, -238, -60, -228, 0, -250, 0, -240, 60, -238, 60, -228], 3, 0.6);
      // placa com seta para a trilha de volta
      poly(c, [-150, -150, -66, -150, -66, -118, -150, -118, -168, -134]); ink(c, '#b08454', 3);
      strokes(c, [-140, -134, -84, -134, -140, -134, -128, -142, -140, -134, -128, -126], 3, 0.8);
      c.fillStyle = INK; c.fillRect(-106, -118, 6, 118);
      // lanterna pendurada no arco (a luz é viva)
      strokes(c, [56, -222, 56, -190], 2, 0.9); poly(c, [44, -190, 68, -190, 64, -160, 48, -160]); ink(c, '#3a302a', 2.6);
    },
    // acampamento: barraca de lona, varal de peles, troncos de sentar, um arco apoiado e o círculo de pedras da fogueira
    camp(c, r) {
      poly(c, [60, 0, 150, -170, 240, 0]); ink(c, '#a8916a', 3.2);
      poly(c, [150, -170, 240, 0, 196, 0]); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill();
      poly(c, [128, 0, 150, -84, 172, 0]); ink(c, '#2a1f16', 2.6);
      strokes(c, [150, -170, 150, -196, 60, 0, 30, 10, 240, 0, 270, 10], 3, 0.9);
      // varal de peles
      strokes(c, [-200, 0, -200, -150, -60, 0, -60, -150, -210, -144, -50, -144], 4, 1, '#4a3420');
      for (const [x, wdt, col] of [[-176, 34, '#8a6a4a'], [-134, 40, '#6a5040'], [-92, 30, '#a08060']]) { c.beginPath(); c.moveTo(x - wdt / 2, -144); c.lineTo(x + wdt / 2, -144); c.quadraticCurveTo(x + wdt / 2 + 4, -100, x + 6, -76); c.quadraticCurveTo(x - 6, -92, x - wdt / 2, -144); ink(c, col, 2.4); }
      // tronco de sentar e o arco apoiado nele
      c.beginPath(); c.ellipse(10, 30, 46, 12, 0, 0, 6.283); ink(c, '#6a4c34', 2.8); c.beginPath(); c.ellipse(54, 30, 8, 12, 0, 0, 6.283); ink(c, '#a07850', 2.4);
      c.strokeStyle = '#3a2614'; c.lineWidth = 4; c.beginPath(); c.moveTo(-14, 26); c.quadraticCurveTo(-40, -40, -2, -96); c.stroke(); strokes(c, [-14, 26, -2, -96], 1.4, 0.9, '#e8dcc0');
      // pedras da fogueira (o fogo é vivo)
      const fx = FIRE.x - F.camp, fy = FIRE.y - BASE;
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.05 + i * 0.15); c.beginPath(); c.ellipse(fx + Math.cos(a) * 30, fy + 4 - Math.sin(a) * 6, 9, 6, 0, 0, 6.283); ink(c, '#7a766e', 2); }
      strokes(c, [fx - 18, fy, fx + 14, fy - 10, fx - 14, fy - 10, fx + 18, fy], 5, 1, '#3a2614');
    },
    // altar: arco de pedra coberto de musgo, pedras em pé e uma bacia de pedra com água (as runas brilham vivas)
    altar(c, r) {
      for (const [x, hh] of [[-160, 120], [-110, 160], [120, 150], [168, 110]]) { poly(c, [x - 18, 0, x - 14, -hh, x + 14, -hh - 8, x + 18, 0]); ink(c, '#8a8a80', 3); c.fillStyle = '#6f9a42'; c.fillRect(x - 15, -hh + 2, 26, 8); }
      for (const s of [-1, 1]) { poly(c, [s * 50 - 20, 0, s * 50 - 18, -230, s * 50 + 18, -230, s * 50 + 20, 0]); ink(c, '#9a988c', 3.2); }
      c.beginPath(); c.moveTo(-74, -226); c.quadraticCurveTo(0, -320, 74, -226); c.lineTo(74, -204); c.quadraticCurveTo(0, -292, -74, -204); c.closePath(); ink(c, '#9a988c', 3.2);
      c.fillStyle = '#6f9a42'; c.beginPath(); c.moveTo(-74, -226); c.quadraticCurveTo(0, -320, 74, -226); c.quadraticCurveTo(0, -300, -74, -214); c.fill();
      for (let i = 0; i < 6; i++) { const x = -60 + i * 24; c.beginPath(); c.moveTo(x - 6, -240 - Math.sin(i) * 20); c.quadraticCurveTo(x, -190 - i * 6, x + 6, -240 - Math.sin(i) * 20); c.fill(); }
      // bacia
      poly(c, [-40, -60, 40, -60, 28, -20, -28, -20]); ink(c, '#8a8a80', 3); poly(c, [-14, -20, 14, -20, 18, 0, -18, 0]); ink(c, '#7a7a70', 3);
      c.beginPath(); c.ellipse(0, -60, 38, 7, 0, 0, 6.283); ink(c, '#3d6a7a', 2.4);
      // runas talhadas (riscos escuros; o brilho verde é desenhado vivo por cima)
      strokes(c, [-56, -170, -44, -150, -44, -170, -56, -150, 44, -160, 56, -160, 50, -170, 50, -146, -56, -110, -44, -96, 44, -110, 56, -98], 2.4, 0.6);
    },
    // Coração Corrompido: uma árvore morta gigante, casca negra-violeta, veias roxas, raízes que rasgam o chão e um oco no peito
    heart(c, r) {
      const col = '#3a2a3c';
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const x1 = s * (150 + k * 60 + r() * 30); c.beginPath(); c.moveTo(s * (40 + k * 10), -120 + k * 30); c.quadraticCurveTo(s * (120 + k * 40), -80 + k * 20, x1, 10); c.lineTo(x1 - s * 26, 10); c.quadraticCurveTo(s * (90 + k * 30), -50, s * (30 + k * 10), -90 + k * 30); c.closePath(); ink(c, sh(col, -0.1 - k * 0.06), 3);
      }
      trunk(c, r, 160, 480, col, { lean: 10 });
      // galhos secos e retorcidos (sem folha)
      for (const [s, y, l] of [[-1, -330, 170], [1, -380, 190], [-1, -440, 120], [1, -270, 130]]) { c.beginPath(); c.moveTo(s * 20, y); c.quadraticCurveTo(s * l * 0.5, y - 40, s * l, y - 90); c.lineTo(s * (l - 10), y - 96); c.quadraticCurveTo(s * l * 0.45, y - 30, s * 10, y + 16); c.closePath(); ink(c, sh(col, -0.08), 2.8);
        strokes(c, [s * l * 0.7, y - 62, s * (l * 0.7 + 30), y - 110, s * l * 0.55, y - 46, s * (l * 0.55 - 10), y - 90], 4, 1, sh(col, -0.08)); }
      // veias roxas pela casca (o pulso é um brilho vivo por cima)
      c.strokeStyle = '#8a3ad0'; c.lineWidth = 3.4; c.globalAlpha = 0.85; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const a = -1.4 + i * 0.35, x0 = HEART_C.x - F.heart, y0 = HEART_C.y - BASE; c.beginPath(); c.moveTo(x0, y0); let x = x0, y = y0; for (let k = 0; k < 4; k++) { x += Math.cos(a + (r() - 0.5) * 0.8) * (30 + r() * 20) * (i % 2 ? 1 : -1); y += Math.sin(a) * 30 + (r() - 0.3) * 30; c.lineTo(x, y); } c.stroke(); }
      c.globalAlpha = 1;
      // o oco do peito (escuro; o coração é desenhado vivo)
      c.beginPath(); c.ellipse(HEART_C.x - F.heart, HEART_C.y - BASE, 34, 48, 0, 0, 6.283); ink(c, '#120a14', 3.6);
      c.strokeStyle = sh(col, 0.18); c.lineWidth = 5; c.beginPath(); c.ellipse(HEART_C.x - F.heart - 3, HEART_C.y - BASE - 3, 38, 52, 0, Math.PI * 0.7, Math.PI * 1.5); c.stroke();
    },
  };

  // ---------- fundo distante: morros enevoados com pinheiros e copas (repete; parallax 0,2) ----------
  function paintFar(c, tw) {
    const r = AoB.makeRng(17), haze = mixc(PAL.wall2, PAL.skyMid, 0.62), haze2 = mixc(PAL.wall2, PAL.skyMid, 0.45);
    const ridge = (col, y0, amp, n) => { c.beginPath(); c.moveTo(0, BASE); const pts = []; for (let i = 0; i <= n; i++) pts.push(y0 - amp * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.9 + amp)))); pts[n] = pts[0];
      for (let i = 0; i <= n; i++) { const x = tw * i / n; i ? c.quadraticCurveTo(tw * (i - 0.5) / n, pts[i - 1] - amp * 0.3, x, pts[i]) : c.lineTo(x, pts[i]); } c.lineTo(tw, BASE); c.closePath(); c.fillStyle = col; c.fill(); };
    ridge(mixc(PAL.wall2, PAL.skyMid, 0.75), 230, 110, 7);
    for (let x = 0; x < tw; x += 22 + r.next() * 26) {           // pinheiros e copas em silhueta enevoada
      const hh = 60 + r.next() * 90, y = 330 - r.next() * 40, col = r.next() < 0.5 ? haze : haze2; c.fillStyle = col;
      if (r.next() < 0.55) { for (let k = 0; k < 3; k++) { const ww = (22 - k * 5) * (hh / 90); poly(c, [x - ww, y - k * hh * 0.28, x + ww, y - k * hh * 0.28, x, y - (k + 1) * hh * 0.34 - 10]); c.fill(); } c.fillRect(x - 2, y, 4, BASE - y); }
      else { c.beginPath(); c.ellipse(x, y - hh * 0.4, hh * 0.38, hh * 0.42, 0, 0, 6.283); c.fill(); c.fillRect(x - 2, y, 4, BASE - y); }
    }
    c.fillStyle = mixc(PAL.wall2, PAL.skyMid, 0.35); c.fillRect(0, BASE - 30, tw, 34);
  }
  // ---------- meio da mata: troncos finos escuros e a copa fechando o alto (parallax 0,5) ----------
  function paintMid(c, tw) {
    const r = (s => () => s.next())(AoB.makeRng(29)), col = mixc('#2a3626', PAL.skyMid, 0.22), leaf = mixc('#24402a', PAL.skyMid, 0.18);
    for (let x = 30; x < tw - 30; x += 70 + r() * 90) { const w = 14 + r() * 16; c.fillStyle = col; poly(c, [x - w / 2, BASE, x - w * 0.3, 40, x + w * 0.3, 40, x + w / 2, BASE]); c.fill(); }
    c.fillStyle = leaf; for (let x = -40; x < tw + 40; x += 90 + r() * 60) { blob(c, x, 40 + r() * 50, 90 + r() * 50, 60 + r() * 30, 12, r, 0.22); c.fill(); }
    c.fillRect(0, 0, tw, 30);
    c.fillStyle = mixc('#2e3a26', PAL.skyMid, 0.25); c.fillRect(0, BASE - 18, tw, 22);
  }
  // ---------- chão: capim na borda, terra batida da trilha, pedrinhas e raízes (ladrilho que repete) ----------
  function paintGround(c, tw) {
    const r = AoB.makeRng(53);
    c.fillStyle = '#3e5a2e'; c.fillRect(0, BASE, tw, H0 - BASE);
    c.fillStyle = '#6b5638'; c.beginPath(); c.moveTo(0, 438); for (let x = 0; x <= tw; x += 24) c.lineTo(x, 436 + Math.sin(x * 0.07) * 3); for (let x = tw; x >= 0; x -= 24) c.lineTo(x, 512 + Math.sin(x * 0.05 + 1) * 4); c.closePath(); c.fill();
    c.fillStyle = '#5a482f'; c.fillRect(0, 470, tw, 8);
    strokes(c, [0, BASE + 1, tw, BASE + 1], 3, 0.8);
    // tufos de capim (riscos curtos, mais escuros na sombra da borda)
    const segs = []; for (let i = 0; i < 70; i++) { const x = r.next() * tw, y = r.next() < 0.5 ? BASE + 4 + r.next() * 26 : 514 + r.next() * 22; if (x < 6 || x > tw - 6) continue; segs.push(x, y, x - 3, y - 9, x, y, x + 2, y - 11, x, y, x + 6, y - 8); }
    strokes(c, segs, 2, 0.55, '#24361c');
    // pedrinhas e uma raiz atravessando a trilha
    for (let i = 0; i < 6; i++) { const x = 20 + r.next() * (tw - 40), y = 446 + r.next() * 60; c.beginPath(); c.ellipse(x, y, 5 + r.next() * 6, 3 + r.next() * 3, 0, 0, 6.283); ink(c, '#8a8070', 1.6); }
    c.strokeStyle = '#4a3624'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(tw * 0.3, 440); c.quadraticCurveTo(tw * 0.38, 470, tw * 0.5, 476); c.stroke();
    strokes(c, [tw * 0.3, 440, tw * 0.5, 476], 1.6, 0.4);
  }
  // ---------- samambaias na frente (silhueta escura na borda de baixo; parallax 1,25) ----------
  function paintFerns(c, tw) {
    const r = AoB.makeRng(71); c.fillStyle = '#1d2e18';
    for (let x = 0; x < tw; x += 60 + r.next() * 90) {
      if (r.next() < 0.35) continue; const n = 4 + Math.floor(r.next() * 3), hh = 26 + r.next() * 30;
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.42, ex = x + Math.cos(a) * hh * 1.5, ey = H0 + Math.sin(a) * hh;
        c.beginPath(); c.moveTo(x - 4, H0 + 2); c.quadraticCurveTo((x + ex) / 2 - 8, (H0 + ey) / 2 - 6, ex, ey); c.quadraticCurveTo((x + ex) / 2 + 8, (H0 + ey) / 2 + 4, x + 4, H0 + 2); c.fill(); }
    }
  }
  // brilhos prontos (pintados uma vez; carimbar com 'lighter' custa quase nada)
  function glowSprite(col) { const s = AoB.canvas(128, 128), x = s.getContext('2d'), gr = x.createRadialGradient(64, 64, 3, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return s; }
  function shaftSprite() { const s = AoB.canvas(64, 256), x = s.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,244,200,.55)'); gr.addColorStop(1, 'rgba(255,244,200,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(20, 0); x.lineTo(44, 0); x.lineTo(64, 256); x.lineTo(0, 256); x.closePath(); x.fill(); return s; }

  // árvores comuns ao longo da trilha: posições fixas (semente), longe dos lugares e das Anciãs
  const TREES = (() => {
    const r = AoB.makeRng(4021), out = [], busy = POIS.map(p => [p.x - p.w / 2 - 50, p.x + p.w / 2 + 50]).concat(SAP.map(s => [s.x - 150, s.x + 150]));
    for (let x = 300; x < WORLD_W - 120; x += 150 + r.next() * 150) { if (busy.some(([a, b]) => x > a && x < b)) continue; out.push({ x, v: Math.floor(r.next() * 4), s: 0.86 + r.next() * 0.24, flip: r.next() < 0.5 }); }
    return out;
  })();
  const SHAFTS = [480, 1180, 1900, 2520, 3260];
  const FLIES = Array.from({ length: 34 }, (_, i) => ({ x: (i + 0.5) / 34 * WORLD_W, y: 250 + ((i * 97) % 200), ph: i * 1.7, r: 30 + (i * 13) % 50 }));
  const LEAVES = Array.from({ length: 12 }, (_, i) => ({ x: i / 12, ph: i * 2.1, v: 0.6 + (i % 4) * 0.2 }));

  class Forest {
    constructor(o) {
      this.time = o.time === undefined ? 10 : o.time; this.weather = o.weather || 'clear';
      this.w = 0; this.h = 0; this.k = 1; this.t = 0; this.caches = {}; this.far = null; this.mid = null; this.ground = null; this.ferns = null; this.sky = null;
      this.sapOn = [];         // árvores com seiva hoje: [{ i, x }]
      this.shades = [];        // vultos da noite: { x, y, h, eye, pup } — olhos violeta acima do escuro
      this.heart = 'alive';    // 'alive' (o Corrompido guarda) | 'won' (coração no chão) | 'natureza' | 'sombras' (já escolhido)
      this.spirit = null;      // { x, y } — luz verde fraca em volta do Espírito
      this._sprites();
      this.wx = new R.Weather({ weather: this.weather, time: this.time, seed: 9001, pal: PAL,
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'forest') AoB.Audio.play('thunder', { vol: 0.3 + pw * 0.45, rate: 0.9 + AoB.cosmetic.float(0, 0.16) }); }, d * 1000) });
      this.dark = new R.Darkness({ scroll: true });
      if (AoB.Gfx) AoB.Gfx.track(this);
    }
    _sprites() { this.glow = glowSprite('rgba(255,180,90,.95)'); this.glowG = glowSprite('rgba(150,255,140,.9)'); this.glowV = glowSprite('rgba(170,90,255,.95)'); this.glowS = glowSprite('rgba(255,214,110,.95)'); this.glowF = glowSprite('rgba(214,255,120,1)'); this.shaft = shaftSprite(); }
    gfxReset() { this._sprites(); this.wx.gfxReset(); this.dark.gfxReset(); this.sky = null; if (this.w) this.resize(this.w, this.h, this.dpr); }
    get light() { return R.Sky.light(this.time); }
    setTime(time, weather) { if (time === this.time && weather === this.weather) return; this.time = time; this.weather = weather; this.wx.set(time, weather); if (this.w) this._paintSky(); }
    resize(w, h, dpr) { this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this._paintSky(); this._paintTiles(); this._paintProps(); }
    _canvas(wu, hu) { const s = Math.min(2, this.k * this.dpr), cv = AoB.canvas(wu * s, hu * s), x = cv.getContext('2d'); x.scale(s, s); x.lineJoin = 'round'; x.lineCap = 'round'; return { cv, x }; }
    _paintProps() {
      const mk = (key, wu, hu, ax, ay, fn) => { const { cv, x } = this._canvas(wu, hu); x.translate(ax, ay); fn(x); this.caches[key] = { cv, wu, hu, ax, ay }; };
      for (let v = 0; v < 4; v++) mk('tree' + v, 440, 520, 220, 500, x => paintTree(x, v));
      for (let v = 0; v < 2; v++) mk('anc' + v, 440, 560, 220, 540, x => paintAncient(x, v));
      for (const p of POIS) { const pad = 140; mk(p.id, p.w + pad * 2, p.h + 160, p.w / 2 + pad, p.h + 90, x => PAINT[p.id](x, (s => () => s.next())(AoB.makeRng(AoB.hashStr(p.id))))); }
    }
    _paintTiles() {
      let o = this._canvas(1400, BASE + 4); paintFar(o.x, 1400); this.far = { cv: o.cv, tw: 1400 };
      o = this._canvas(1200, BASE + 4); paintMid(o.x, 1200); this.mid = { cv: o.cv, tw: 1200 };
      o = this._canvas(360, H0 - BASE); o.x.translate(0, -BASE); paintGround(o.x, 360); this.ground = { cv: o.cv, tw: 360 };
      o = this._canvas(900, 80); o.x.translate(0, -(H0 - 80)); paintFerns(o.x, 900); this.ferns = { cv: o.cv, tw: 900 };
    }
    _paintSky() {
      const w = this.w, h = this.h, dpr = this.dpr || 1, cv = this.sky || AoB.canvas(1, 1); this.sky = cv; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr * BASE / H0 + 2);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = this.light, cloudy = this.weather === 'cloud' || this.weather === 'rain', gy = h * BASE / H0, sc = R.Sky.colors(PAL, this.time, this.weather);
      const gr = x.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, sc[0]); gr.addColorStop(0.55, sc[1]); gr.addColorStop(1, sc[2]); x.fillStyle = gr; x.fillRect(0, 0, w, gy + 2);
      if (AoB.Gfx) AoB.Gfx.probe('floresta', cv, 2, 2);
      const rr = AoB.makeRng(23);
      if (L.night > 0.4 && !cloudy) for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,250,230,${(0.25 + rr.next() * 0.6) * L.night})`; x.fillRect(rr.next() * w, rr.next() * gy * 0.6, 1.5, 1.5); }
      const t = this.time, isDay = L.day > 0.5, f = isDay ? clamp((t - 6) / 13, 0, 1) : clamp(((t + 24 - 19) % 24) / 11, 0, 1);
      const bx = w * (0.12 + f * 0.76), by = gy * (0.7 - Math.sin(f * Math.PI) * 0.5), br = h * 0.045;
      if (!cloudy || !isDay) { x.fillStyle = isDay ? 'rgba(255,240,190,.35)' : 'rgba(220,230,255,.18)'; x.beginPath(); x.arc(bx, by, br * 2.1, 0, 6.283); x.fill(); x.fillStyle = isDay ? '#fff3c8' : '#e8ecf4'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill(); if (!isDay) { x.fillStyle = sc[0]; x.beginPath(); x.arc(bx + br * 0.4, by - br * 0.2, br * 0.85, 0, 6.283); x.fill(); } }
    }
    update(dt) {
      this.t += dt; this.wx.update(dt);
      // morcegos cruzando a copa à noite (o desenho mora em road.js, que carrega depois deste arquivo: cria na primeira atualização)
      if (R.Road && R.Road.BatSky && this.w) (this.batSky || (this.batSky = new R.Road.BatSky())).update(dt, this.w, this.h * BASE / H0, this.light.night > 0.45 && this.weather !== 'rain');
    }
    _stamp(c, key, x, y, s = 1, flip = false) {
      const C = this.caches[key]; if (!C) return;
      if (flip) { c.save(); c.translate(x, y); c.scale(-s, s); c.drawImage(C.cv, -C.ax, -C.ay, C.wu, C.hu); c.restore(); }
      else c.drawImage(C.cv, x - C.ax * s, y - C.ay * s, C.wu * s, C.hu * s);
    }

    /** Tudo o que fica ATRÁS dos personagens. camX em unidades do mundo (centro da tela). */
    drawBack(c, camX) {
      const w = this.w, h = this.h, k = this.k, L = this.light, t = this.t;
      if (!this.sky) return;
      c.drawImage(this.sky, 0, 0, w, h * BASE / H0 + 2 / (this.dpr || 1));
      this.wx.drawSky(c, w, h, h * BASE / H0, k);
      const layer = (T, par) => { const tw = T.tw * k; let x0 = ((-camX * par * k) % tw + tw) % tw - tw; for (let x = x0; x < w; x += tw) c.drawImage(T.cv, x, 0, tw, (BASE + 4) * k); };
      layer(this.far, 0.2); layer(this.mid, 0.5);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      const vl = camX - w / k / 2 - 10, vr = camX + w / k / 2 + 10;
      const G = this.ground; for (let gx = Math.floor(vl / G.tw) * G.tw; gx < vr; gx += G.tw) c.drawImage(G.cv, gx, BASE, G.tw, H0 - BASE);
      // mato fechado nas duas pontas: a trilha acaba de verdade (não numa parede invisível)
      c.fillStyle = '#1e2e1a'; if (vl < 40) c.fillRect(vl - 10, 0, 40 - vl + 10, H0); if (vr > WORLD_W - 30) c.fillRect(WORLD_W - 30, 0, vr - WORLD_W + 40, H0);
      for (const tr of TREES) if (tr.x + 200 > vl && tr.x - 200 < vr) this._stamp(c, 'tree' + tr.v, tr.x, BASE, tr.s, tr.flip);
      for (const s of SAP) if (s.x + 240 > vl && s.x - 240 < vr) this._stamp(c, 'anc' + (s.i % 2), s.x, BASE, 1, s.i % 2 === 1);
      for (const p of POIS) { const C = this.caches[p.id]; if (!C || p.x - C.ax > vr || p.x - C.ax + C.wu < vl) continue; this._stamp(c, p.id, p.x, BASE); }
      // fumaça da fogueira (posições do tempo, sem alocar)
      if (FIRE.x + 260 > vl && FIRE.x - 200 < vr) { for (let i = 0; i < 6; i++) { const a = (t * 0.25 + i / 6) % 1, sx = FIRE.x + Math.sin(a * 5 + i) * 8 + a * 30 * (this.weather === 'wind' ? 2.4 : 1), sy = FIRE.y - 30 - a * 150, r = 7 + a * 22; c.globalAlpha = (1 - a) * 0.4; c.fillStyle = L.night > 0.5 ? '#4a4650' : '#b0aaa2'; c.beginPath(); c.arc(sx, sy, r, 0, 6.283); c.fill(); } c.globalAlpha = 1; this._fire(c, FIRE.x, FIRE.y); }
      // o coração no oco da árvore morta: pulsa roxo enquanto o Corrompido guarda; depois, conforme a escolha
      if (HEART_C.x + 200 > vl && HEART_C.x - 200 < vr) this._heart(c);
      c.restore();
      this.wx.drawFog(c, w, h, (BASE + 18) * k, k, camX);
    }
    _fire(c, x, y) {
      const t = this.t, f = 0.85 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.08, wv = this.weather === 'wind' ? Math.sin(t * 3) * 6 : 0;
      c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(x - 16, y - 4); c.quadraticCurveTo(x - 18, y - 30 * f, x + wv, y - 54 * f); c.quadraticCurveTo(x + 18, y - 30 * f, x + 16, y - 4); c.fill();
      c.fillStyle = '#ffd77a'; c.beginPath(); c.moveTo(x - 8, y - 4); c.quadraticCurveTo(x - 9, y - 18 * f, x + wv * 0.6, y - 30 * f); c.quadraticCurveTo(x + 9, y - 18 * f, x + 8, y - 4); c.fill();
    }
    _heart(c) {
      const t = this.t, x = HEART_C.x, y = HEART_C.y, st = this.heart;
      if (st === 'alive' || st === 'won') {
        const beat = Math.pow(Math.max(0, Math.sin(t * (st === 'won' ? 2.2 : 3.4))), 6), s = 1 + beat * 0.14, col = st === 'won' ? '#6ad06a' : '#8a3ad0';
        c.save(); c.translate(x, y + (st === 'won' ? 170 : 0)); c.scale(s, s);
        c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-30, -2, -22, -30, 0, -16); c.bezierCurveTo(22, -30, 30, -2, 0, 18); ink(c, col, 3);
        c.fillStyle = sh(col, 0.4); c.beginPath(); c.ellipse(-8, -12, 5, 3, -0.5, 0, 6.283); c.fill(); c.restore();
      } else if (st === 'natureza') {          // o coração voltou para a terra: brotos verdes saem do oco e das raízes
        c.fillStyle = '#7ac85a'; for (let i = 0; i < 7; i++) { const bx = x - 30 + i * 10, by = y + 30 - (i % 3) * 8, sw = Math.sin(t * 1.6 + i) * 2; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + sw - 6, by - 14, bx + sw, by - 22); c.quadraticCurveTo(bx + sw + 6, by - 12, bx, by); c.fill(); }
      }
    }

    /** Luz do dia/noite, brilhos e clima — por cima dos personagens. */
    drawFront(c, camX, focus) {
      const w = this.w, h = this.h, k = this.k, L = this.light, t = this.t;
      if (!this.sky) return;
      const vl = camX - w / k / 2 - 40, vr = camX + w / k / 2 + 40, sx = wx => (wx - camX) * k + w / 2, rain = this.weather === 'rain';
      // samambaias da frente: parallax 1,25 (passam mais rápido que a trilha, dão profundidade sem tapar os pés)
      const Fn = this.ferns, ftw = Fn.tw * k; let fx0 = ((-camX * 1.25 * k) % ftw + ftw) % ftw - ftw; for (let x = fx0; x < w; x += ftw) c.drawImage(Fn.cv, x, h - 80 * k, ftw, 80 * k);
      // raios de sol entre as copas (só de dia; nublado, quase nada)
      const sun = L.day * (rain ? 0.15 : this.weather === 'cloud' ? 0.4 : 1) * (1 - L.dusk * 0.5);
      if (sun > 0.05) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < SHAFTS.length; i++) { const x = SHAFTS[i]; if (x + 300 < vl || x - 200 > vr) continue; c.globalAlpha = sun * (0.32 + Math.sin(t * 0.4 + i) * 0.08); c.save(); c.translate(sx(x), 0); c.rotate(-0.22); c.drawImage(this.shaft, -60 * k, -20 * k, 150 * k, 520 * k); c.restore(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      // folhas caindo devagar (mais com vento)
      const wind = this.weather === 'wind' ? 2.6 : 1; c.fillStyle = L.night > 0.5 ? '#3a4a30' : '#9a8a3a';
      for (const lf of LEAVES) { const yy = ((t * 18 * lf.v + lf.ph * 60) % 560) - 20, xx = ((lf.x * w + t * 14 * wind * lf.v + Math.sin(t * 1.3 + lf.ph) * 30) % (w + 40)) - 20, a = t * 2 + lf.ph, ca = Math.cos(a) * 4 * k, sa = Math.sin(a) * 4 * k, yy2 = yy * k;
        c.beginPath(); c.moveTo(xx - ca, yy2 - sa); c.lineTo(xx - sa * 0.4, yy2 + ca * 0.4); c.lineTo(xx + ca, yy2 + sa); c.lineTo(xx + sa * 0.4, yy2 - ca * 0.4); c.fill(); }
      // a mata é escura: a copa já faz sombra de dia, à noite só as luzes recortam o escuro
      const D = this.dark, dark = (0.12 + L.night * 0.66 + (rain ? 0.08 : 0)) * (1 - this.wx.flash * 0.8);
      const dl = camX - w / k * 0.85 - 170, dr = camX + w / k * 0.85 + 170;
      if (D.begin(w, h, PAL.night, dark, 0.34, camX * k)) {
        if (FIRE.x > dl && FIRE.x < dr) D.hole(sx(FIRE.x), (FIRE.y - 30) * k, 210 * k, 0.95, 0.6);
        const ex = POIS[0].x + 56; if (ex > dl && ex < dr) D.hole(sx(ex), (BASE - 175) * k, 110 * k, 0.6 * Math.max(L.night, L.dusk), 0.4);
        if (F.altar > dl && F.altar < dr) D.hole(sx(F.altar), (BASE - 140) * k, 190 * k, 0.7);
        if (HEART_C.x > dl && HEART_C.x < dr && this.heart !== 'sombras') D.hole(sx(HEART_C.x), HEART_C.y * k, 200 * k, 0.6);
        for (const s of this.sapOn) if (s.x > dl && s.x < dr) D.hole(sx(s.x), HOLLOW_Y * k, 120 * k, 0.6, 0.15);
        for (const v of this.shades) if (v.x > dl && v.x < dr) D.hole(sx(Math.round(v.x / 24) * 24), (v.y - v.h * 0.5) * k, v.h * 0.7 * k, 0.38);
        D.draw(c);
        if (focus && dark > 0.15) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = dark * 0.2; const r = 120 * k; c.drawImage(this.glow, sx(focus.x) - r, (focus.y - 70) * k - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      }
      // perto do Coração tudo puxa para o violeta (some quando o coração já foi devolvido à terra)
      const corrupt = smooth(F.heart - 1500, F.heart - 300, camX) * (this.heart === 'natureza' ? 0 : this.heart === 'alive' ? 0.2 : 0.1);
      if (corrupt > 0.01) { c.fillStyle = `rgba(60,18,84,${corrupt.toFixed(3)})`; c.fillRect(0, 0, w, h); }
      if (L.dusk > 0.05) { c.fillStyle = `rgba(255,${L.dawn > L.dusk * 0.9 ? 150 : 118},70,${(L.dusk * 0.1).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      if (rain) { c.fillStyle = 'rgba(30,46,52,.16)'; c.fillRect(0, 0, w, h); }
      if (this.batSky) this.batSky.draw(c, k);
      // brilhos por cima da escuridão (carimbos prontos, modo 'lighter')
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); c.globalCompositeOperation = 'lighter';
      const glow = (img, x, y, r, a) => { if (a <= 0.01 || x + r < vl || x - r > vr) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
      glow(this.glow, FIRE.x, FIRE.y - 30, 90 + Math.sin(t * 13) * 6, 0.3 + L.night * 0.4);
      glow(this.glow, POIS[0].x + 56, BASE - 175, 34, Math.max(L.night, L.dusk) * 0.7);
      for (let i = 0; i < 4; i++) glow(this.glowG, F.altar + [-50, 50, -50, 50][i], BASE - [160, 154, 104, 104][i], 18, 0.35 + L.night * 0.4 + Math.sin(t * 2 + i) * 0.1);
      glow(this.glowG, F.altar, BASE - 64, 46, 0.18 + L.night * 0.25);
      if (this.spirit) { const sp = this.spirit; glow(this.glowG, sp.x, sp.y - 90, 70, 0.22 + L.night * 0.3); for (let i = 0; i < 6; i++) { const a = (t * 0.3 + i / 6) % 1; glow(this.glowG, sp.x + Math.sin(t + i * 2) * 40, sp.y - 20 - a * 160, 7, (1 - a) * 0.8); } }
      if (this.heart === 'alive' || this.heart === 'won') { const beat = Math.pow(Math.max(0, Math.sin(t * (this.heart === 'won' ? 2.2 : 3.4))), 6); glow(this.heart === 'won' ? this.glowG : this.glowV, HEART_C.x, HEART_C.y + (this.heart === 'won' ? 170 : 0), 70 + beat * 40, 0.35 + beat * 0.4); }
      else if (this.heart === 'sombras') glow(this.glowV, HEART_C.x, HEART_C.y, 40, 0.18);
      // seiva dourada escorrendo do oco das Anciãs que têm seiva hoje (some quando colhida)
      for (const s of this.sapOn) { const x = s.x - 4, y = HOLLOW_Y; glow(this.glowS, x, y, 46 + Math.sin(t * 2.4 + s.i) * 5, 0.55); const d = (t * 0.6 + s.i * 0.3) % 1; glow(this.glowS, x + 6, y + 26 + d * 60, 6, 1 - d); }
      // vagalumes à noite (posições do tempo; só os da tela)
      const fl = L.night * (rain ? 0.2 : 1);
      if (fl > 0.05) for (const f of FLIES) { if (f.x < vl - 60 || f.x > vr + 60) continue; const x = f.x + Math.sin(t * 0.5 + f.ph) * f.r, y = f.y + Math.sin(t * 0.8 + f.ph * 1.3) * 26, bl = 0.5 + Math.sin(t * 3 + f.ph * 3) * 0.5; glow(this.glowF, x, y, 9, fl * bl * 0.9); }
      // olhos violeta dos vultos acima do escuro
      for (const v of this.shades) if (v.eye) { const bl = Math.sin(t * 1.5 + v.x) > 0.96 ? 0.15 : 1; glow(this.glowV, v.eye.x, v.eye.y, 11, (0.4 + L.night * 0.45) * bl); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.restore();
      this.wx.drawFront(c, w, h, BASE * k, k);
    }
    /** O que está sob um ponto do mundo (clique/toque): um lugar ou uma Árvore Anciã. */
    placeAt(wx, wy) {
      for (const p of POIS) if (p.verb && Math.abs(wx - p.x) < p.w / 2 && wy > BASE - p.h && wy < BASE + 40) return p;
      for (const s of SAP) if (Math.abs(wx - s.x) < 70 && wy > BASE - 360 && wy < BASE + 30) return s;
      return null;
    }
  }
  Object.assign(Forest, { POIS, SAP, WORLD_W, BASE, WALK, NPC_Y, H0, HOLLOW_Y, FIRE, HEART_C, PAL });
  R.Forest = Forest;
})(typeof window !== 'undefined' ? window : globalThis);
