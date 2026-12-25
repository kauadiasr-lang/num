/* O que fecha a boca de cada covil enquanto a missão dele não foi feita (src/game/unlocks.js). Desenhado por cima da boca
 * (R.CaveArt.paintMouth), no mesmo quadro: origem no chão, no meio da boca, y para cima negativo. Cada um conta o motivo de estar
 * fechado sem uma palavra: a grade com o cadeado-âncora dos contrabandistas, a laje lisa com o lintel que pede o nome, as raízes
 * que se fecharam sobre o arco, as tábuas com o selo do Conselho partido e o portão de fêmures amarrados com couro.
 * Pintado uma vez numa tela própria (a estrada carimba por cima da boca enquanto o covil estiver trancado). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {};
  const INK = '#1f170f';
  const poly = (c, p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
  const ink = (c, fill, lw = 3) => { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
  const seg = (c, pts, lw, col, a = 1) => { c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 4) { c.moveTo(pts[i], pts[i + 1]); c.lineTo(pts[i + 2], pts[i + 3]); } c.stroke(); c.restore(); };

  // grossa com contorno: o traço de tinta por baixo e a cor por cima (raízes, cordas, tábuas finas)
  function thick(c, path, w, col, hi) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    path(); c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke();
    path(); c.lineWidth = w; c.strokeStyle = col; c.stroke();
    if (hi) { c.translate(-w * 0.18, -w * 0.18); path(); c.lineWidth = Math.max(2, w * 0.22); c.strokeStyle = hi; c.globalAlpha = 0.55; c.stroke(); }
    c.restore();
  }

  const SEALS = {
    // Gruta dos Contrabandistas: grade de barras com ferrugem escorrendo, corrente passada em duas barras e o cadeado do tamanho de
    // uma âncora (a âncora gravada nele: é dos contrabandistas, não da guarda)
    costa(c) {
      const hole = [-82, 12, -86, -96, -60, -150, -12, -170, 40, -160, 76, -112, 82, 12];
      c.save(); poly(c, hole); c.clip();
      for (let x = -78; x <= 80; x += 22) { c.beginPath(); c.rect(x - 4, -176, 8, 192); ink(c, '#4f545c', 2.2); seg(c, [x - 1, -170, x - 1, 10], 1.6, '#8d939c', 0.6); seg(c, [x + 2, -120 + (x % 3) * 9, x + 2, -96 + (x % 3) * 9], 2.4, '#8a4a2a', 0.7); }
      for (const y of [-128, -40]) { c.beginPath(); c.rect(-90, y - 5, 180, 10); ink(c, '#454a52', 2.2); for (let x = -78; x <= 80; x += 22) { c.beginPath(); c.arc(x, y, 2.4, 0, 6.283); c.fillStyle = '#2a2d32'; c.fill(); } }
      c.restore(); poly(c, hole); ink(c, null, 3);
      // a corrente: elos alternando de frente e de lado, de uma barra à outra, caindo no meio
      for (let i = 0; i <= 10; i++) { const u = i / 10, x = -44 + u * 88, y = -96 + Math.sin(u * Math.PI) * 18;
        c.beginPath(); if (i % 2) c.ellipse(x, y, 6, 3, 0.25, 0, 6.283); else c.ellipse(x, y, 4, 6, 0.25, 0, 6.283); ink(c, null, 2.2); c.strokeStyle = '#7d828a'; c.lineWidth = 1.4; c.stroke(); }
      // o cadeado: arco grosso, corpo de ferro escuro, a âncora gravada e o buraco da chave
      c.beginPath(); c.arc(0, -80, 15, Math.PI, 0); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#6a6f78'; c.stroke();
      c.beginPath(); c.moveTo(-24, -78); c.lineTo(24, -78); c.quadraticCurveTo(30, -50, 22, -30); c.lineTo(-22, -30); c.quadraticCurveTo(-30, -50, -24, -78); c.closePath(); ink(c, '#3b3f46', 3);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-18, -74, 8, 38);
      seg(c, [0, -70, 0, -40, -9, -64, 9, -64], 2.4, '#b8a070'); c.beginPath(); c.arc(0, -44, 9, 0.15, Math.PI - 0.15); c.lineWidth = 2.4; c.strokeStyle = '#b8a070'; c.stroke();
      c.beginPath(); c.arc(0, -72, 2.6, 0, 6.283); c.fillStyle = '#b8a070'; c.fill();
    },
    // Cripta do Rei Sem Nome: uma laje lisa que tapa a porta inteira, sem fechadura nem argola; no meio, a coroa gasta e três
    // marcas vazias (as três sílabas que faltam)
    campos(c) {
      const door = [-56, 12, -56, -152, 56, -152, 56, 12]; poly(c, door);
      const gr = c.createLinearGradient(-56, 0, 56, 0); gr.addColorStop(0, '#7d786a'); gr.addColorStop(0.5, '#a39e8e'); gr.addColorStop(1, '#827d6f'); c.fillStyle = gr; c.fill(); ink(c, null, 3);
      seg(c, [-50, -146, 50, -146, -50, 6, 50, 6], 2, '#c8c2b0', 0.5);
      // a coroa gasta
      poly(c, [-22, -104, -22, -122, -12, -112, 0, -128, 12, -112, 22, -122, 22, -104]); ink(c, 'rgba(60,54,44,.25)', 2);
      // as três marcas das sílabas: vazias, esperando o nome
      for (const x of [-30, 0, 30]) { c.beginPath(); c.rect(x - 11, -80, 22, 22); ink(c, 'rgba(40,36,30,.22)', 2); seg(c, [x - 6, -69, x + 6, -69], 2, INK, 0.25); }
      seg(c, [-36, -40, 36, -40, -30, -30, 30, -30, -24, -20, 24, -20], 1.8, INK, 0.25);
      // uma rachadura fina e o musgo no pé
      seg(c, [30, -152, 22, -126, 22, -126, 34, -100, 34, -100, 26, -84], 1.6, INK, 0.5);
      c.fillStyle = 'rgba(80,110,50,.55)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(-48 + i * 12, 8 - (i % 3) * 3, 8, 5, 0, 0, 6.283); c.fill(); }
    },
    // Ruína das Raízes: raízes grossas que se fecharam sobre o arco em nó, com folhas novas (a druida pede, elas soltam)
    bosque(c) {
      const W = '#5e4630', H = '#9a7a52';
      const R1 = () => { c.beginPath(); c.moveTo(-96, 14); c.bezierCurveTo(-60, -60, 30, -110, 64, -196); };
      const R2 = () => { c.beginPath(); c.moveTo(98, 14); c.bezierCurveTo(60, -70, -30, -100, -60, -192); };
      const R3 = () => { c.beginPath(); c.moveTo(-90, -118); c.bezierCurveTo(-30, -96, 30, -140, 92, -108); };
      const R4 = () => { c.beginPath(); c.moveTo(-84, -40); c.bezierCurveTo(-20, -70, 20, -20, 88, -52); };
      const R5 = () => { c.beginPath(); c.moveTo(-40, 14); c.bezierCurveTo(-30, -60, 20, -60, 10, -170); };
      thick(c, R5, 9, W, H); thick(c, R4, 11, W, H); thick(c, R1, 17, W, H); thick(c, R2, 16, W, H); thick(c, R3, 12, W, H);
      // nós onde elas se cruzam e folhas novas brotando
      for (const [x, y] of [[0, -102], [-36, -58], [40, -62], [-10, -148]]) { c.beginPath(); c.ellipse(x, y, 10, 8, 0.4, 0, 6.283); ink(c, '#6d543a', 2.4); }
      for (const [x, y, a] of [[-70, -90, -0.6], [62, -120, 0.5], [20, -170, -0.2], [-52, -150, 0.8], [70, -30, 0.3], [-20, -20, -0.5]]) {
        c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(9, -9, 0, -20); c.quadraticCurveTo(-9, -9, 0, 0); ink(c, '#6aa84a', 2); c.restore(); }
    },
    // Mina Esquecida: tábuas pregadas em cruz tapando o portal e, no meio, o selo de runas do Conselho partido em dois
    serra(c) {
      const plank = (x0, y0, x1, y1, w) => { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
        c.save(); c.translate(x0, y0); c.rotate(a); c.beginPath(); c.rect(0, -w / 2, L, w); ink(c, '#86603a', 3); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, w / 6, L, w / 3);
        seg(c, [12, -w / 4, L * 0.4, -w / 4, L * 0.55, w / 6, L - 14, w / 6], 1.4, INK, 0.35);
        for (const u of [8, L - 8]) { c.beginPath(); c.arc(u, 0, 2.6, 0, 6.283); c.fillStyle = '#2a2420'; c.fill(); }
        c.restore(); };
      plank(-90, -180, 90, 6, 26); plank(90, -184, -90, 2, 26); plank(-94, -122, 94, -118, 22); plank(-94, -52, 94, -56, 22);
      // o selo: um disco de pedra com runas, rachado em zigue-zague, as duas metades desencontradas; as runas apagadas
      const half = (dx, dy, side) => { c.save(); c.translate(dx, dy); c.beginPath();
        if (side < 0) { c.moveTo(4, -116); c.arc(0, -88, 28, -Math.PI / 2 + 0.14, Math.PI / 2 + 0.14, true); c.lineTo(-6, -64); c.lineTo(6, -76); c.lineTo(-4, -88); c.lineTo(8, -100); c.closePath(); }
        else { c.moveTo(4, -116); c.arc(0, -88, 28, -Math.PI / 2 + 0.14, Math.PI / 2 + 0.14, false); c.lineTo(-6, -64); c.lineTo(6, -76); c.lineTo(-4, -88); c.lineTo(8, -100); c.closePath(); }
        ink(c, '#8a8a90', 3); c.restore(); };
      half(-3, 2, -1); half(4, -3, 1);
      seg(c, [-18, -96, -12, -84, -16, -80, -8, -78, 14, -100, 20, -92, 12, -80, 22, -76], 2.2, '#4a4a52', 0.8);
      c.beginPath(); c.arc(0, -88, 20, 0, 6.283); c.lineWidth = 1.6; c.strokeStyle = 'rgba(31,23,15,.4)'; c.stroke();
    },
    // Covil dos Ossos: portão de fêmures em pé amarrados com tiras de couro, um crânio pendurado no meio (é dos sem-clã)
    ermo(c) {
      const bone = (x, y0, y1, w) => {
        c.beginPath(); c.rect(x - w / 2, y1, w, y0 - y1); ink(c, '#e8dcbc', 2.4);
        for (const y of [y0, y1]) for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * w * 0.45, y, w * 0.55, 0, 6.283); ink(c, '#e8dcbc', 2.4); }
        c.fillStyle = '#e8dcbc'; c.fillRect(x - w / 2 + 1.4, y1 + 2, w - 2.8, y0 - y1 - 4);
        seg(c, [x + w * 0.2, y1 + 8, x + w * 0.2, y0 - 8], 1.4, '#b8a888', 0.8);
      };
      const tops = [-118, -146, -160, -156, -138, -112];
      for (let i = 0; i < 6; i++) bone(-62 + i * 24.8, 8, tops[i], 13);
      for (const y of [-96, -34]) { c.beginPath(); c.moveTo(-80, y); c.quadraticCurveTo(0, y + 8, 80, y - 2); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6.5; c.strokeStyle = '#6a4428'; c.stroke();
        for (let i = 0; i < 6; i++) { const x = -62 + i * 24.8; seg(c, [x - 6, y - 5, x + 6, y + 5], 2, '#3a2414', 0.8); } }
      // o crânio pendurado por uma tira
      seg(c, [0, -96, 0, -76], 3, '#6a4428');
      c.beginPath(); c.arc(0, -64, 15, Math.PI * 0.9, Math.PI * 2.1); c.lineTo(10, -48); c.lineTo(-10, -48); c.closePath(); ink(c, '#efe4c8', 2.4);
      c.fillStyle = INK; c.beginPath(); c.ellipse(-6, -64, 4, 5, 0, 0, 6.283); c.ellipse(6, -64, 4, 5, 0, 0, 6.283); c.fill(); seg(c, [-5, -50, -5, -46, 0, -50, 0, -46, 5, -50, 5, -46], 1.6, INK);
    },
  };
  /** Pinta o que fecha a boca do covil id (no quadro da boca: origem no chão, no meio). */
  function paintSeal(c, r, id) { const f = SEALS[id]; if (f) { c.save(); c.lineJoin = 'round'; f(c, r); c.restore(); } }
  R.Seals = { paint: paintSeal, has: id => !!SEALS[id] };
  if (R.CaveArt) R.CaveArt.paintSeal = paintSeal;
})(typeof window !== 'undefined' ? window : globalThis);
