/* Estrada entre cidades — de lado, no mesmo traço da praça e da floresta (cor chapada, contorno escuro).
 * Camadas, de trás para a frente: céu da hora (a paleta muda com a terra), longe (mar, morros, mesas vermelhas, mata, picos com
 * neve: parallax 0,12), perto (colinas com o que cada terra tem: 0,42), chão com a estrada de terra, as coisas da beira (árvores,
 * pedras, muros, cercas...), portões, placas e marcos de légua, e na frente o mato que passa mais rápido (1,25).
 * Nas divisas as duas terras se misturam: as camadas de fundo cruzam aos poucos com a câmera e as coisas da beira são sorteadas
 * pelo peso de cada terra naquele ponto (oliveiras rareiam enquanto os carvalhos aparecem).
 * O caminho é longo (60 000 unidades), então nada é pintado inteiro: cada terra é pintada uma vez por tamanho de tela, aos poucos
 * (uma peça por quadro, antes de a câmera chegar lá), e as coisas da beira são geradas por trecho de 1 200 unidades, guardadas
 * enquanto estão perto e esquecidas quando ficam para trás. Bichos e carroças são desenhados vivos (são poucos e pequenos). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, D = AoB.Data, Game = AoB.Game;

  const INK = '#1f170f', H0 = 540, BASE = 410, ROAD_T = 446, ROAD_B = 508, WALK = 484, NPC_Y = 470, CH = 1200;
  const LEN = Game.ROAD.LEN, GATE = Game.ROAD.GATE;

  // ---------- cor ----------
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };
  const hex = s => { if (s[0] === '#') return s; const m = s.match(/\d+/g); return '#' + m.slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join(''); };
  const sh = (h, k) => { const c = rgb(hex(h)); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  const rnd = seed => { const r = AoB.makeRng(seed); return () => r.next(); };

  // ---------- primitivas no traço do rascunho ----------
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  function blob(c, cx, cy, rx, ry, n, r, jag = 0.18) {
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * 6.283, k = 1 + (i % 2 ? -jag : jag * 0.4) * (0.6 + r() * 0.8), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      if (!i) c.moveTo(x, y); else c.quadraticCurveTo(cx + Math.cos(a - 3.14 / n) * rx * 1.12, cy + Math.sin(a - 3.14 / n) * ry * 1.12, x, y);
    }
    c.closePath();
  }
  function strokes(c, segs, lw, a, col = INK) { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); c.restore(); }
  // tronco que afina para cima, sombra recortada à direita (a luz vem da esquerda, como nos gladiadores), riscos de casca
  function trunk(c, r, w, h, col, lean = 0) {
    const top = w * 0.6, pts = [-w / 2 - w * 0.3, 0, -w / 2, -h * 0.08, -top / 2 + lean, -h, top / 2 + lean, -h, w / 2, -h * 0.08, w / 2 + w * 0.32, 0];
    poly(c, pts); c.fillStyle = col; c.fill();
    c.save(); poly(c, pts); c.clip(); c.fillStyle = sh(col, -0.32); c.fillRect(w * 0.16, -h - 4, w, h + 6); c.restore();
    const segs = []; for (let i = 0; i < Math.round(h / 40); i++) { const y = -10 - r() * (h - 20), x = (r() - 0.5) * w * 0.6; segs.push(x, y, x, y - 12 - r() * 22); }
    strokes(c, segs, 2, 0.3); poly(c, pts); ink(c, null, 3);
  }
  function canopy(c, r, cx, cy, rx, ry, col) {
    blob(c, cx, cy + ry * 0.2, rx * 1.04, ry, 14, r); c.fillStyle = sh(col, -0.3); c.fill();
    blob(c, cx - rx * 0.06, cy, rx, ry * 0.92, 14, r); ink(c, col, 3);
    c.save(); blob(c, cx - rx * 0.06, cy, rx, ry * 0.92, 14, r); c.clip(); c.fillStyle = sh(col, 0.15); c.beginPath(); c.ellipse(cx - rx * 0.4, cy - ry * 0.35, rx * 0.5, ry * 0.4, 0, 0, 6.283); c.fill(); c.restore();
  }
  function rock(c, r, w, h, col, snow) {
    const pts = [-w / 2, 0, -w * 0.46, -h * 0.5, -w * 0.2, -h, w * 0.12, -h * 0.92, w * 0.42, -h * 0.55, w / 2, 0];
    for (let i = 2; i < pts.length - 2; i++) pts[i] += (r() - 0.5) * w * 0.06;
    poly(c, pts); c.fillStyle = col; c.fill();
    c.save(); poly(c, pts); c.clip(); c.fillStyle = sh(col, -0.28); c.beginPath(); c.moveTo(w * 0.06, -h * 1.1); c.lineTo(w * 0.7, -h); c.lineTo(w * 0.7, 4); c.lineTo(-w * 0.05, 4); c.closePath(); c.fill();
    if (snow) { c.fillStyle = '#eef2f6'; c.beginPath(); c.moveTo(-w * 0.5, -h * 0.62); c.quadraticCurveTo(-w * 0.2, -h * 0.82, 0, -h * 0.7); c.quadraticCurveTo(w * 0.25, -h * 0.85, w * 0.5, -h * 0.6); c.lineTo(w * 0.5, -h * 1.2); c.lineTo(-w * 0.5, -h * 1.2); c.closePath(); c.fill(); }
    c.restore(); poly(c, pts); ink(c, null, 3);
    strokes(c, [-w * 0.18, -h * 0.55, -w * 0.05, -h * 0.35, w * 0.2, -h * 0.7, w * 0.28, -h * 0.4], 2, 0.35);
    return pts;
  }

  // ---------- coisas da beira da estrada (pintadas uma vez; 0,0 = pé) ----------
  // [nome, largura, altura, peso no sorteio, pintura]. As árvores pesam mais: a beira tem que ter cara da terra.
  const PROPS = {
    costa: [
      ['oliveira', 320, 300, 3, (c, r, B) => {           // tronco torto que se divide em dois, copa larga prateada
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 6, -60); c.quadraticCurveTo(s * 30, -120, s * 44, -170); c.lineTo(s * 30, -176); c.quadraticCurveTo(s * 14, -120, -s * 8, -64); c.closePath(); ink(c, sh(B.bark, 0.05), 2.6); }
        trunk(c, r, 40, 90, B.bark, -6);
        canopy(c, r, -50, -200, 100, 54, B.leaf); canopy(c, r, 60, -210, 92, 50, sh(B.leaf, 0.08)); canopy(c, r, 4, -246, 104, 50, sh(B.leaf, 0.04));
        c.fillStyle = 'rgba(220,230,200,.55)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(-120 + r() * 240, -280 + r() * 110, 5, 2.4, r() * 3, 0, 6.283); c.fill(); }
      }],
      ['cipreste', 110, 360, 2, (c, r, B) => {
        trunk(c, r, 16, 40, B.bark);
        c.beginPath(); c.moveTo(0, -350); c.bezierCurveTo(30, -300, 44, -150, 30, -40); c.quadraticCurveTo(0, -20, -30, -40); c.bezierCurveTo(-44, -150, -30, -300, 0, -350); ink(c, '#3b5a30', 3);
        c.save(); c.clip(); c.fillStyle = sh('#3b5a30', -0.3); c.fillRect(6, -360, 60, 340); c.restore();
        strokes(c, [-10, -280, 6, -250, 10, -200, -8, -170, -14, -120, 6, -90], 2, 0.3);
      }],
      ['muro', 280, 70, 2, (c, r, B) => {                 // muro de pedra seca, as pedras empilhadas
        for (let row = 0; row < 4; row++) for (let x = -128 + (row % 2) * 14; x < 118 - row * 6; x += 26 + r() * 8) { const y = -row * 14, w = 22 + r() * 9; poly(c, [x, y - 1, x + 2, y - 12 - r() * 2, x + w - 2, y - 13 + r() * 2, x + w, y - 1]); ink(c, sh(B.rock, (r() - 0.5) * 0.22), 2); }
        c.fillStyle = 'rgba(95,138,58,.7)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-110 + r() * 220, -54 + r() * 10, 10 + r() * 8, 4, 0, 0, 6.283); c.fill(); }
      }],
      ['pedra', 140, 80, 1, (c, r, B) => rock(c, r, 130, 64, B.rock)],
    ],
    campos: [
      ['carvalho', 340, 400, 3, (c, r, B) => {
        trunk(c, r, 50, 230, B.bark, 4);
        canopy(c, r, -70, -260, 110, 70, B.leaf); canopy(c, r, 80, -270, 110, 66, sh(B.leaf, 0.06)); canopy(c, r, 0, -330, 150, 78, B.leaf);
      }],
      ['arbusto', 170, 100, 2, (c, r, B) => { blob(c, 0, -42, 76, 44, 12, r); ink(c, sh(B.leaf, 0.08), 3); c.save(); blob(c, 0, -42, 76, 44, 12, r); c.clip(); c.fillStyle = sh(B.leaf, -0.25); c.fillRect(10, -100, 90, 110); c.restore(); }],
      ['cerca', 260, 80, 2, (c, r, B) => {
        for (const x of [-110, -36, 38, 112]) { poly(c, [x - 6, 0, x - 6, -64, x, -72, x + 6, -64, x + 6, 0]); ink(c, '#8a6a44', 2.4); }
        for (const y of [-50, -26]) { poly(c, [-124, y - 6, 124, y - 5, 124, y + 4, -124, y + 4]); ink(c, '#9a7a50', 2.4); }
      }],
      ['feno', 160, 110, 1, (c, r, B) => {
        c.beginPath(); c.moveTo(-72, 0); c.quadraticCurveTo(-80, -100, 0, -104); c.quadraticCurveTo(80, -100, 72, 0); c.closePath(); ink(c, '#d6b55a', 3);
        const s = []; for (let i = 0; i < 22; i++) { const x = -60 + r() * 120, y = -90 + r() * 80; s.push(x, y, x + (r() - 0.5) * 14, y + 14); } strokes(c, s, 2, 0.35, '#8a6a2a');
      }],
    ],
    ermo: [
      ['rocha', 230, 170, 3, (c, r, B) => {
        rock(c, r, 210, 150, B.rock);
        strokes(c, [-90, -40, 80, -46, -96, -80, 70, -88, -70, -118, 40, -124], 2.2, 0.3);   // camadas de pedra
      }],
      ['espinheiro', 150, 100, 2, (c, r, B) => {
        const s = []; const br = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; s.push(x, y, ex, ey); if (d > 0) { br(ex, ey, a - 0.5, l * 0.7, d - 1); br(ex, ey, a + 0.45, l * 0.65, d - 1); } };
        for (let i = 0; i < 5; i++) br(-20 + i * 10, 0, -Math.PI / 2 + (i - 2) * 0.4, 34 + r() * 10, 3); strokes(c, s, 3, 1, '#4a3624');
        c.fillStyle = '#8a8a3a'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(-50 + r() * 100, -70 + r() * 50, 3, 0, 6.283); c.fill(); }
      }],
      ['ossada', 220, 100, 1, (c, r, B) => {               // costelas de um bicho grande meio enterradas
        for (let i = 0; i < 5; i++) { const x = -70 + i * 30; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 18, -70 + i * 4, x + 40, -60 + i * 6); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#e8dcc0'; c.stroke(); }
        c.beginPath(); c.ellipse(80, -18, 26, 20, 0.2, 0, 6.283); ink(c, '#e8dcc0', 3); c.fillStyle = INK; c.beginPath(); c.arc(86, -22, 5, 0, 6.283); c.fill();
      }],
      ['seca', 220, 300, 2, (c, r, B) => {
        const s = []; const br = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; s.push(x, y, ex, ey); if (d > 0) { br(ex, ey, a - 0.55, l * 0.68, d - 1); br(ex, ey, a + 0.5, l * 0.62, d - 1); } };
        trunk(c, r, 30, 150, B.bark, 8); br(4, -146, -Math.PI / 2 - 0.3, 70, 3); br(4, -146, -Math.PI / 2 + 0.4, 64, 3); strokes(c, s, 4, 1, B.bark); strokes(c, s, 1.2, 0.6);
      }],
    ],
    bosque: [
      ['elfica', 300, 500, 3, (c, r, B) => {               // tronco claro e fino, copas em camadas verde-azuladas
        trunk(c, r, 34, 330, '#cfc6a8', 3);
        strokes(c, [-6, -120, 6, -126, -6, -200, 6, -206], 2, 0.4);
        canopy(c, r, -60, -320, 90, 50, B.leaf); canopy(c, r, 60, -360, 90, 48, sh(B.leaf, 0.08)); canopy(c, r, 0, -430, 120, 60, sh(B.leaf, 0.03));
      }],
      ['cogumelo', 130, 140, 1, (c, r, B) => {
        poly(c, [-12, 0, -9, -80, 9, -80, 12, 0]); ink(c, '#efe6cc', 2.6);
        c.beginPath(); c.moveTo(-58, -76); c.quadraticCurveTo(-56, -130, 0, -132); c.quadraticCurveTo(56, -130, 58, -76); c.closePath(); ink(c, '#3f9a8a', 3);
        c.fillStyle = '#bff0e0'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-36 + r() * 72, -118 + r() * 34, 4 + r() * 3, 0, 6.283); c.fill(); }
      }],
      ['samambaia', 170, 110, 2, (c, r, B) => {
        for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.36, ex = Math.cos(a) * 90, ey = Math.sin(a) * 90; c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(ex * 0.5 - 10, ey * 0.5 - 6, ex, ey); c.quadraticCurveTo(ex * 0.5 + 10, ey * 0.5 + 4, 4, 0); ink(c, sh(B.leaf, 0.12 + (k % 2) * 0.06), 2); }
      }],
      ['musgo', 150, 90, 1, (c, r, B) => { rock(c, r, 130, 70, B.rock); c.fillStyle = '#5f9a4a'; blob(c, -10, -60, 50, 14, 10, r); c.fill(); }],
    ],
    serra: [
      ['pinheiro', 180, 400, 3, (c, r, B) => {
        trunk(c, r, 22, 70, B.bark);
        for (let i = 0; i < 4; i++) { const y = -60 - i * 78, w = 82 - i * 16; poly(c, [-w, y, 0, y - 120, w, y]); ink(c, sh(B.leaf, i * 0.04), 3); c.fillStyle = '#eef2f6'; poly(c, [-w * 0.42, y - 70, 0, y - 120, w * 0.34, y - 76]); c.fill(); }
      }],
      ['pinheiro2', 130, 260, 2, (c, r, B) => {
        trunk(c, r, 16, 50, B.bark);
        for (let i = 0; i < 3; i++) { const y = -44 - i * 60, w = 58 - i * 14; poly(c, [-w, y, 0, y - 90, w, y]); ink(c, sh(B.leaf, 0.06 + i * 0.04), 3); }
      }],
      ['rocha_s', 200, 130, 2, (c, r, B) => rock(c, r, 190, 120, B.rock, true)],
      // afloramento de cristal âmbar e veio de minério: o mesmo desenho facetado da mina (R.CaveArt), porque a serra é terra de anão
      // minerador. Antes eram três lápis laranja espetados numa pedra.
      ['cristal', 150, 140, 1, (c, r, B) => {
        rock(c, r, 132, 58, B.rock); const A = R.CaveArt; if (A) A.P.crystals(c, r, 8, -2, 1.05, '#eeaa44');
      }],
      ['veio', 210, 150, 1, (c, r, B) => {
        const pts = rock(c, r, 200, 140, B.rock, true), A = R.CaveArt; if (!A) return;
        c.save(); poly(c, pts); c.clip(); A.orevein(c, r, -92, -52, 78, -70, 'ouro', 3, 1.1); A.orevein(c, r, -84, -24, 92, -18, 'ferro', 2, 1); c.restore(); poly(c, pts); ink(c, null, 3);
      }],
    ],
  };
  // densidade (passo médio entre duas coisas da beira) de cada terra
  const STEP = { costa: 230, campos: 300, ermo: 330, bosque: 170, serra: 220 };

  // ---------- camadas de fundo por terra (tiles que se repetem) ----------
  // longe: o que se vê no horizonte. Tudo que cruza a borda do tile é desenhado duas vezes (x e x ± tw) para emendar sem costura.
  function paintFar(c, tw, B) {
    const r = rnd(AoB.hashStr(B.id + 'far')), haze = sh(B.far, 0.2), wrap = (fn, x) => { fn(x); fn(x - tw); fn(x + tw); };
    if (B.id === 'costa') {
      const gr = c.createLinearGradient(0, BASE - 80, 0, BASE); gr.addColorStop(0, '#7ea6c8'); gr.addColorStop(1, '#5d88b0'); c.fillStyle = gr; c.fillRect(0, BASE - 80, tw, 84);
      c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 40; i++) c.fillRect(r() * tw, BASE - 74 + r() * 70, 18 + r() * 30, 2);
      for (let i = 0; i < 3; i++) { const x = r() * tw, w = 120 + r() * 160; wrap(xx => { c.beginPath(); c.moveTo(xx - w, BASE - 78); c.quadraticCurveTo(xx, BASE - 118 - r() * 10, xx + w, BASE - 78); c.closePath(); c.fillStyle = haze; c.fill(); }, x); }
      // barco ao longe: pequeno e com a linha d'água logo abaixo do horizonte (BASE-78), na faixa de mar que as colinas do meio
      // deixam ver (elas sobem até ~BASE-70 e escondem o resto). Antes ele ficava em BASE-96, acima do horizonte, e parecia
      // flutuar no céu; mais embaixo, só a vela aparecia por cima da grama e parecia um barco em terra.
      const sx = r() * tw, wl = BASE - 72;
      wrap(x => {
        c.fillStyle = 'rgba(40,60,90,.3)'; c.fillRect(x - 10, wl + 0.5, 21, 2.5);                                      // reflexo
        c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - 26, wl + 1, 13, 1.2);                                     // esteira
        poly(c, [x - 12, wl - 5, x + 13, wl - 5, x + 9, wl + 0.5, x - 8, wl + 0.5]); ink(c, '#5a4a3a', 1.2);           // casco
        c.fillStyle = '#3a2e24'; c.fillRect(x + 0.5, wl - 25, 1.6, 20);                                                 // mastro
        poly(c, [x + 3, wl - 24, x + 3, wl - 7, x + 15, wl - 8]); ink(c, '#f4ecd8', 1.1);                              // vela
        poly(c, [x - 1, wl - 19, x - 1, wl - 7, x - 10, wl - 8]); ink(c, '#e6dcc4', 1.1);                              // bujarrona
      }, sx);
      return;
    }
    if (B.id === 'ermo') {        // mesas vermelhas de topo chato, com listras de rocha, e um vulcão apagado
      for (let i = 0; i < 4; i++) { const x = r() * tw, w = 140 + r() * 160, h = 90 + r() * 70; wrap(xx => { poly(c, [xx - w, BASE, xx - w * 0.7, BASE - h, xx + w * 0.7, BASE - h, xx + w, BASE]); c.fillStyle = i % 2 ? B.far : haze; c.fill(); c.fillStyle = 'rgba(0,0,0,.1)'; for (let k = 1; k < 4; k++) c.fillRect(xx - w * 0.75, BASE - h + k * h / 4, w * 1.5, 3); }, x); }
      const vx = r() * tw; wrap(xx => { poly(c, [xx - 260, BASE, xx - 40, BASE - 190, xx + 40, BASE - 190, xx + 260, BASE]); c.fillStyle = sh(B.far, -0.12); c.fill(); }, vx);
      return;
    }
    if (B.id === 'bosque') {      // a mata de longe: copas redondas enevoadas
      for (let layer = 0; layer < 2; layer++) for (let x = 0; x < tw; x += 40 + r() * 50) { const rr = 40 + r() * 40, y = BASE - 60 - layer * 40 - r() * 40; wrap(xx => { c.beginPath(); c.ellipse(xx, y, rr, rr * 1.2, 0, 0, 6.283); c.fillStyle = layer ? haze : B.far; c.fill(); }, x); }
      c.fillStyle = B.far; c.fillRect(0, BASE - 60, tw, 64);
      return;
    }
    // campos (morros azulados) e serra (picos com neve): duas cordilheiras, a de trás mais clara
    const peaks = B.id === 'serra';
    for (let layer = 1; layer >= 0; layer--) {
      const col = layer ? haze : B.far, n = peaks ? 7 : 4, pts = [];
      for (let i = 0; i <= n; i++) pts.push(i / n * tw, BASE - (peaks ? 120 + r() * 140 : 50 + r() * 50) - layer * 40);
      pts[pts.length - 1] = pts[1];                                   // emenda: o último ponto igual ao primeiro
      c.beginPath(); c.moveTo(0, BASE + 4);
      for (let i = 0; i < pts.length; i += 2) { if (peaks) c.lineTo(pts[i], pts[i + 1]); else { const px = i ? pts[i - 2] : 0, py = i ? pts[i - 1] : pts[1]; c.quadraticCurveTo((px + pts[i]) / 2, Math.min(py, pts[i + 1]) - 30, pts[i], pts[i + 1]); } }
      c.lineTo(tw, BASE + 4); c.closePath(); c.fillStyle = col; c.fill();
      if (peaks) { c.save(); c.clip(); c.fillStyle = '#eef2f6'; for (let i = 0; i < pts.length; i += 2) { const x = pts[i], y = pts[i + 1]; poly(c, [x - 40, y + 46, x, y - 2, x + 40, y + 46, x + 14, y + 36, x - 4, y + 52, x - 20, y + 38]); c.fill(); } c.restore(); }
    }
  }
  // perto: colinas da terra com o que nasce nelas, em silhueta
  function paintMid(c, tw, B) {
    const r = rnd(AoB.hashStr(B.id + 'mid')), wrap = (fn, x) => { fn(x); fn(x - tw); fn(x + tw); }, dark = sh(B.mid, -0.22);
    const pts = []; for (let i = 0; i <= 5; i++) pts.push(i / 5 * tw, BASE - 30 - r() * 40); pts[11] = pts[1];
    c.beginPath(); c.moveTo(0, BASE + 4); for (let i = 0; i < pts.length; i += 2) { const px = i ? pts[i - 2] : 0, py = i ? pts[i - 1] : pts[1]; c.quadraticCurveTo((px + pts[i]) / 2, Math.min(py, pts[i + 1]) - 20, pts[i], pts[i + 1]); }
    c.lineTo(tw, BASE + 4); c.closePath(); c.fillStyle = B.mid; c.fill();
    const yAt = x => { const i = Math.min(4, Math.floor(x / tw * 5)), t = (x - pts[i * 2]) / (tw / 5); return lerp(pts[i * 2 + 1], pts[i * 2 + 3], t) + 6; };
    for (let x = 30; x < tw - 30; x += 50 + r() * 90) {
      const y = yAt(x), kind = r();
      wrap(xx => {
        c.fillStyle = dark;
        if (B.id === 'costa') { if (kind < 0.5) { c.beginPath(); c.ellipse(xx, y - 26, 7, 28, 0, 0, 6.283); c.fill(); } else if (kind < 0.7) { c.fillStyle = '#efe6d2'; c.fillRect(xx - 12, y - 16, 24, 16); c.fillStyle = '#b4553a'; poly(c, [xx - 15, y - 16, xx, y - 26, xx + 15, y - 16]); c.fill(); } else { c.beginPath(); c.ellipse(xx, y - 10, 18, 10, 0, 0, 6.283); c.fill(); } }
        else if (B.id === 'campos') { if (kind < 0.45) { c.beginPath(); c.arc(xx, y - 18, 16, 0, 6.283); c.fill(); c.fillRect(xx - 2, y - 6, 4, 8); } else if (kind < 0.55) { c.fillRect(xx - 3, y - 40, 6, 40); c.save(); c.translate(xx, y - 40); c.rotate(r() * 3); c.fillRect(-22, -2, 44, 4); c.fillRect(-2, -22, 4, 44); c.restore(); } else { c.fillStyle = sh(B.mid, 0.12); c.fillRect(xx - 40, y - 2, 80, 4); } }
        else if (B.id === 'ermo') { if (kind < 0.6) { poly(c, [xx - 10, y, xx - 4, y - 30 - r() * 30, xx + 6, y - 24, xx + 10, y]); c.fill(); } else { c.beginPath(); c.ellipse(xx, y - 6, 16, 9, 0, 0, 6.283); c.fill(); } }
        else if (B.id === 'bosque') { c.beginPath(); c.ellipse(xx, y - 38, 26, 40, 0, 0, 6.283); c.fill(); c.fillRect(xx - 3, y - 8, 6, 10); }
        else { poly(c, [xx - 16, y, xx, y - 52 - r() * 20, xx + 16, y]); c.fill(); }
      }, x);
    }
  }
  // chão: beira de trás, a estrada de terra com sulcos de roda, beira da frente com mato
  function paintGround(c, tw, B) {
    const r = rnd(AoB.hashStr(B.id + 'gnd'));
    c.fillStyle = B.ground; c.fillRect(0, BASE, tw, ROAD_T - BASE + 2);
    c.fillStyle = B.road; c.fillRect(0, ROAD_T, tw, ROAD_B - ROAD_T);
    c.fillStyle = B.ground2; c.fillRect(0, ROAD_B, tw, H0 - ROAD_B);
    c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(0, ROAD_T, tw, 3); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, ROAD_B - 3, tw, 3);
    strokes(c, [0, ROAD_T + 18, tw, ROAD_T + 18, 0, ROAD_B - 18, tw, ROAD_B - 18], 3, 0.12);          // sulcos das rodas
    for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; c.beginPath(); c.ellipse(r() * tw, ROAD_T + 8 + r() * (ROAD_B - ROAD_T - 16), 2 + r() * 4, 1.5 + r() * 2, 0, 0, 6.283); c.fill(); }
    const tuft = (x, y, h, col) => { c.fillStyle = col; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * 3 - 2, y); c.quadraticCurveTo(x + k * 5, y - h * 0.6, x + k * 7, y - h); c.lineTo(x + k * 3 + 2, y); c.fill(); } };
    for (let i = 0; i < 26; i++) tuft(r() * tw, BASE + 8 + r() * (ROAD_T - BASE - 6), 8 + r() * 10, B.grass);
    for (let i = 0; i < 20; i++) tuft(r() * tw, ROAD_B + 8 + r() * 24, 10 + r() * 12, sh(B.grass, -0.1));
    if (B.id === 'ermo') { const s = []; for (let i = 0; i < 10; i++) { const x = r() * tw, y = BASE + 8 + r() * 28; s.push(x, y, x + 10, y + 4, x + 10, y + 4, x + 20, y + 1, x + 10, y + 4, x + 13, y + 10); } strokes(c, s, 1.6, 0.28); }
    if (B.id === 'serra') { c.fillStyle = 'rgba(240,244,250,.7)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.ellipse(r() * tw, ROAD_B + 14 + r() * 20, 14 + r() * 20, 4, 0, 0, 6.283); c.fill(); } }
    if (B.id === 'bosque') { const cols = ['#b07a3a', '#8a6a2a', '#a8582a']; for (let i = 0; i < 24; i++) { c.fillStyle = cols[i % 3]; c.beginPath(); c.ellipse(r() * tw, ROAD_T + 4 + r() * (ROAD_B - ROAD_T), 3, 1.6, r() * 3, 0, 6.283); c.fill(); } }
    if (B.id === 'costa') { c.fillStyle = 'rgba(255,250,235,.5)'; for (let i = 0; i < 16; i++) c.fillRect(r() * tw, ROAD_B + 6 + r() * 26, 2, 2); }
  }
  // mato da frente (parallax 1,25): passa mais rápido que a estrada e dá profundidade sem tapar os pés
  function paintFront(c, tw, B) {
    const r = rnd(AoB.hashStr(B.id + 'front')), col = sh(B.id === 'ermo' ? '#5a4a2a' : B.grass, -0.45);
    c.fillStyle = col;
    for (let x = 0; x < tw; x += 50 + r() * 110) {
      if (r() < 0.3) continue;
      if (B.id === 'serra' && r() < 0.4) { poly(c, [x - 30, H0 + 2, x - 18, H0 - 26, x + 8, H0 - 34, x + 30, H0 + 2]); c.fill(); continue; }
      const n = 4 + Math.floor(r() * 4), hh = 22 + r() * 30;
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.38, ex = x + Math.cos(a) * hh * 1.3, ey = H0 + Math.sin(a) * hh; c.beginPath(); c.moveTo(x - 4, H0 + 2); c.quadraticCurveTo((x + ex) / 2 - 7, (H0 + ey) / 2 - 5, ex, ey); c.quadraticCurveTo((x + ex) / 2 + 7, (H0 + ey) / 2 + 4, x + 4, H0 + 2); c.fill(); }
    }
  }

  // ---------- portões, placas e marcos ----------
  // portão da cidade: duas torres, arco, ameias, estandarte na cor da cidade, tochas; o muro segue para FORA da estrada (esquerda)
  function paintGate(c, r, P) {
    c.fillStyle = P.wall2; c.fillRect(-1200, -210, 1120, 210); c.fillStyle = sh(P.wall2, -0.18); c.fillRect(-1200, -210, 1120, 16);
    for (let x = -1200; x < -90; x += 36) { c.fillStyle = P.wall2; c.fillRect(x, -232, 22, 24); }
    c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-1200, -210, 1120, 212);
    for (let y = -180; y < 0; y += 34) strokes(c, [-1200, y, -90, y], 1.6, 0.2);
    for (const s of [-1, 1]) {
      const x0 = s * 92 - 44;
      c.fillStyle = P.wall; c.fillRect(x0, -300, 88, 300); c.fillStyle = sh(P.wall, -0.25); c.fillRect(x0 + 58, -300, 30, 300);
      for (let i = 0; i < 4; i++) { c.fillStyle = P.wall; c.fillRect(x0 - 6 + i * 26, -324, 18, 26); }
      c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x0, -300, 88, 300);
      for (let y = -260; y < 0; y += 40) strokes(c, [x0, y, x0 + 88, y], 1.6, 0.25);
      c.fillStyle = '#2a1f16'; c.fillRect(x0 + 34, -250, 16, 30);
      poly(c, [x0 - 10, -324, x0 + 44, -372, x0 + 98, -324]); ink(c, P.roof, 3);
    }
    c.beginPath(); c.moveTo(-48, 0); c.lineTo(-48, -150); c.quadraticCurveTo(0, -214, 48, -150); c.lineTo(48, 0); c.closePath(); ink(c, '#22180f', 3);
    c.fillStyle = P.wall; c.fillRect(-48, -228, 96, 40); c.strokeStyle = INK; c.strokeRect(-48, -228, 96, 40);
    strokes(c, [-40, -150, -40, -8, -20, -176, -20, -8, 0, -182, 0, -8, 20, -176, 20, -8, 40, -150, 40, -8], 3, 0.45, '#7a6a5a');   // grade
    c.fillStyle = P.accent; poly(c, [-22, -226, 22, -226, 22, -150, 0, -136, -22, -150]); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    for (const s of [-1, 1]) { const x = s * 66; c.fillStyle = '#3a2a1e'; c.fillRect(x - 3, -120, 6, 26); }
  }
  const GATE_TORCH = [[-66, -128], [66, -128]];
  // placa de divisa: poste com duas tábuas em seta (o nome da terra que começa e da cidade de destino)
  function paintSign(c, r, a, b) {
    c.fillStyle = '#6a4c34'; c.fillRect(-6, -150, 12, 150); c.strokeStyle = INK; c.lineWidth = 2.6; c.strokeRect(-6, -150, 12, 150);
    const board = (y, dir, text, col) => {
      c.font = '600 13px Cinzel, serif'; const tw = Math.max(80, c.measureText(text).width + 26), x0 = dir > 0 ? -10 : 10 - tw;
      poly(c, dir > 0 ? [x0, y, x0 + tw, y, x0 + tw + 16, y + 14, x0 + tw, y + 28, x0, y + 28] : [x0 + tw, y, x0, y, x0 - 16, y + 14, x0, y + 28, x0 + tw, y + 28]); ink(c, col, 2.6);
      c.fillStyle = '#2a1f16'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x0 + tw / 2 + dir * 4, y + 15);
    };
    board(-144, 1, b, '#c49a64'); board(-108, -1, a, '#b08454');
  }
  // marco de légua: pedra com o nome do destino e quantas léguas faltam (nome comprido encolhe para caber na pedra)
  function paintMark(c, r, name, n) {
    c.beginPath(); c.moveTo(-26, 0); c.lineTo(-24, -70); c.quadraticCurveTo(0, -92, 24, -70); c.lineTo(26, 0); c.closePath(); ink(c, '#bdb4a0', 3);
    c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(10, -100, 20, 100); c.restore();
    c.fillStyle = '#3a3026'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 26px Cinzel, serif'; c.fillText(String(n), 0, -50);
    const up = name.toUpperCase(); c.font = '600 8px Cinzel, serif'; const tw = c.measureText(up).width;
    if (tw > 42) c.font = `600 ${Math.max(5, 8 * 42 / tw).toFixed(1)}px Cinzel, serif`; c.fillText(up, 0, -24);
  }
  // A encruzilhada da Terra do Meio: o centro do mapa, onde toda estrada se cruza. Uma estrada de terra sai para o fundo e outra
  // vem para a frente, cruzando a principal; na beira de trás, um poste com quatro braços (as outras três cidades e a trilha da
  // floresta) e uma lanterna que acende de noite. Cada braço leva a cor da cidade na ponta: dá para achar o seu de longe.
  // (0, 0) = chão da beira de trás (BASE + 4); a estrada principal vai de y 32 a 94.
  const CROSS_POST = -70, CROSS_LAMP = [CROSS_POST + 30, -58];
  function paintCross(c, r, arms) {
    const B = D.biomes.campos, col = B.road, edge = sh(col, -0.16);
    // estrada do fundo: sai da principal e vai para longe em perspectiva (bordas quase retas que se fecham, um pouco para a direita)
    // e some no capim antes dos morros: o fim é apagado em degradê, não uma ponta (uma ponta fica parecendo tenda)
    const L0 = [14, 38], L1 = [136, -30], R0 = [214, 38], R1 = [154, -30];
    c.beginPath(); c.moveTo(L0[0], L0[1]); c.quadraticCurveTo(62, 2, L1[0], L1[1]); c.lineTo(R1[0], R1[1]); c.quadraticCurveTo(178, 4, R0[0], R0[1]); c.closePath();
    const gb = c.createLinearGradient(0, 38, 0, -30); gb.addColorStop(0, col); gb.addColorStop(1, sh(col, -0.08)); c.fillStyle = gb; c.fill();
    const ge = c.createLinearGradient(0, 38, 0, -24); ge.addColorStop(0, 'rgba(31,23,15,.55)'); ge.addColorStop(1, 'rgba(31,23,15,0)');
    c.strokeStyle = ge; c.lineWidth = 2.4; c.beginPath(); c.moveTo(L0[0], L0[1]); c.quadraticCurveTo(62, 2, L1[0], L1[1]); c.moveTo(R0[0], R0[1]); c.quadraticCurveTo(178, 4, R1[0], R1[1]); c.stroke();
    strokes(c, [92, 32, 140, -10, 150, 32, 148, -10], 2, 0.22, edge);      // marcas de roda
    // apaga o fim aos poucos (nada mais foi pintado nesta tela ainda, então só a estrada do fundo é apagada)
    c.save(); c.globalCompositeOperation = 'destination-out'; const gf = c.createLinearGradient(0, 6, 0, -30); gf.addColorStop(0, 'rgba(0,0,0,0)'); gf.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = gf; c.fillRect(0, -40, 240, 46); c.restore();
    // estrada da frente: sai por baixo da principal e vem alargando na direção de quem olha
    c.beginPath(); c.moveTo(6, 93); c.quadraticCurveTo(-10, 112, -54, 136); c.lineTo(250, 136); c.quadraticCurveTo(216, 112, 204, 93); c.closePath(); c.fillStyle = col; c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(6, 93); c.quadraticCurveTo(-10, 112, -54, 136); c.moveTo(204, 93); c.quadraticCurveTo(216, 112, 250, 136); c.stroke(); c.globalAlpha = 1;
    strokes(c, [56, 98, 30, 134, 154, 98, 176, 134], 2.4, 0.3, edge);
    // pedras no pé do poste e o poste
    for (const [x, w, h] of [[CROSS_POST - 26, 34, 18], [CROSS_POST + 24, 28, 14], [CROSS_POST - 2, 24, 11]]) { c.save(); c.translate(x, 8); rock(c, r, w, h, B.rock); c.restore(); }
    c.beginPath(); c.rect(CROSS_POST - 7, -226, 14, 232); ink(c, '#6a4c34', 2.8);
    c.fillStyle = sh('#6a4c34', -0.25); c.fillRect(CROSS_POST + 2, -224, 4, 228);
    poly(c, [CROSS_POST - 20, -222, CROSS_POST, -246, CROSS_POST + 20, -222]); ink(c, '#7a5232', 2.6);       // o chapéu do poste
    // braços: tábua em seta, nome da cidade e, na ponta, a cor dela (o da floresta, verde-musgo)
    c.font = '700 13px Cinzel, serif'; c.textBaseline = 'middle';
    arms.forEach((a, i) => {
      const y = -212 + i * 38, dir = i % 2 ? -1 : 1, tw = Math.max(96, c.measureText(a.name).width + 40), x0 = dir > 0 ? CROSS_POST - 12 : CROSS_POST + 12 - tw;
      const pts = dir > 0 ? [x0, y, x0 + tw, y, x0 + tw + 18, y + 15, x0 + tw, y + 30, x0, y + 30] : [x0 + tw, y, x0, y, x0 - 18, y + 15, x0, y + 30, x0 + tw, y + 30];
      poly(c, pts); ink(c, i % 2 ? '#b08454' : '#c49a64', 2.6);
      c.save(); poly(c, pts); c.clip(); c.fillStyle = a.col; const tip = dir > 0 ? x0 + tw - 14 : x0 - 18; c.fillRect(tip, y - 2, 32, 34); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x0 - 20, y + 23, tw + 40, 8); c.restore();
      poly(c, pts); ink(c, null, 2.6);
      c.beginPath(); c.arc(dir > 0 ? x0 + 7 : x0 + tw - 7, y + 15, 2.2, 0, 6.283); c.fillStyle = INK; c.fill();       // o prego
      c.fillStyle = '#2a1f16'; c.textAlign = 'center'; c.fillText(a.name, x0 + tw / 2 + dir * -6, y + 16);
    });
    // lanterna num braço curto, abaixo das tábuas (a chama é pintada viva, de noite)
    strokes(c, [CROSS_POST + 6, -70, CROSS_LAMP[0] + 4, -70, CROSS_LAMP[0], -70, CROSS_LAMP[0], -64], 3, 1, '#3a2a1e');
    c.beginPath(); c.rect(CROSS_LAMP[0] - 8, CROSS_LAMP[1] - 6, 16, 22); ink(c, 'rgba(255,214,140,.55)', 2.4);
    poly(c, [CROSS_LAMP[0] - 10, CROSS_LAMP[1] - 6, CROSS_LAMP[0], CROSS_LAMP[1] - 14, CROSS_LAMP[0] + 10, CROSS_LAMP[1] - 6]); ink(c, '#3a2a1e', 2.2);
  }

  // ---------- bichos e carroça (desenhados vivos) ----------
  // Os bichos no traço dos gladiadores. Os anteriores (usuário: "feios e fora do estilo") tinham perna de palito, cabeça miúda,
  // olho de pontinho e riscos finos de pelo: pareciam de outro desenhista. Agora seguem as regras dos bonecos: contorno grosso
  // (3 un.; a perna leva 3 de cada lado), cabeça grande, olho branco com pupila e pálpebra (o olho dos gladiadores), formas cheias
  // e redondas, cor chapada com UMA sombra embaixo e nenhuma hachura. Cada bicho tem um detalhe que se reconhece de longe: as
  // pintas e a galhada do cervo, a pupila deitada e o chifre em anéis da cabra, o rabo de algodão do coelho, a crista de espinhos
  // do lagarto, a corcova e o chifre para a frente do boi. Parados, ficam parados (pastam, mexem orelha e rabo, respiram); só
  // correm as pernas quando fogem.
  // Cores comuns da terra; com rare, a pelagem do bicho raro do encontro (Lebre Dourada, Lagarto Rubro, Cervo Branco, Cabra de Prata).
  const OL = 3;
  const FUR = {
    coelho:  [{ col: '#a88a68', belly: '#f0e4cc', dark: '#6e5640' }, { col: '#e2b23e', belly: '#fff2b8', dark: '#9a6e1a' }],
    lagarto: [{ col: '#7c9446', belly: '#d4cf8e', dark: '#3e4a22' }, { col: '#d0482e', belly: '#f4b070', dark: '#7a2014' }],
    cervo:   [{ col: '#b0723e', belly: '#f2e0c0', dark: '#5e3a1e' }, { col: '#f2eee4', belly: '#ffffff', dark: '#a8b0c0' }],
    cabra:   [{ col: '#9a8468', belly: '#d8c8aa', dark: '#4e4234' }, { col: '#c8ccd6', belly: '#f2f4f8', dark: '#707888' }],
    boi:     [{ col: '#8e6748', belly: '#dcc4a2', dark: '#4a3222' }, { col: '#8e6748', belly: '#dcc4a2', dark: '#4a3222' }],
  };
  // perna por juntas de repouso: pts = [x0,y0, x1,y1, ...] (de cima para o casco), da = giro extra de cada gomo (somado em cadeia).
  // Os comprimentos e ângulos saem do repouso, então parado o casco fica sempre no chão; o andar só gira os gomos.
  function leg(c, pts, da, w0, w1, col, hoof, ol = OL) {
    const n = pts.length / 2 - 1, P = [pts[0], pts[1]]; let x = pts[0], y = pts[1], acc = 0;
    for (let k = 0; k < n; k++) {
      const dx = pts[k * 2 + 2] - pts[k * 2], dy = pts[k * 2 + 3] - pts[k * 2 + 1], l = Math.hypot(dx, dy), a = Math.atan2(dx, dy) + (acc += da[k] || 0);
      x += Math.sin(a) * l; y += Math.cos(a) * l; P.push(x, y);
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    // com casco, o último gomo para antes do fim: a ponta redonda da perna saía por baixo do casco (parecia um casco duplo)
    const lx = P[n * 2] - P[n * 2 - 2], ly = P[n * 2 + 1] - P[n * 2 - 1], cut = hoof ? Math.min(0.9, 4 / Math.max(0.01, Math.hypot(lx, ly))) : 0;
    const ex = P[n * 2] - lx * cut, ey = P[n * 2 + 1] - ly * cut;
    for (const pass of [0, 1]) for (let k = 0; k < n; k++) {
      const w = w0 + (w1 - w0) * (k / Math.max(1, n - 1)), last = k === n - 1;
      c.beginPath(); c.moveTo(P[k * 2], P[k * 2 + 1]); c.lineTo(last ? ex : P[k * 2 + 2], last ? ey : P[k * 2 + 3]); c.lineWidth = pass ? w : w + ol * 2; c.strokeStyle = pass ? col : INK; c.stroke();
    }
    if (hoof) { const hx = P[n * 2], hy = P[n * 2 + 1], hw = w1 * 0.55 + 1; c.beginPath(); c.moveTo(hx - hw, hy - 5); c.lineTo(hx + hw, hy - 5); c.quadraticCurveTo(hx + hw + 2.4, hy + 0.6, hx + hw + 1.2, hy + 0.6); c.lineTo(hx - hw - 0.8, hy + 0.6); c.closePath(); ink(c, hoof, 2.2); }
    return P;
  }
  // o olho dos gladiadores: branco com contorno, pupila olhando para a frente, brilho e a pálpebra de cima mais grossa.
  // o.sclera = cor do branco (amarelo na cabra e no lagarto); o.bar = pupila deitada (cabra); o.slit = pupila em fenda (lagarto)
  function eye(c, x, y, r, o = {}) {
    c.beginPath(); c.ellipse(x, y, r * 0.88, r, 0, 0, 6.283); c.fillStyle = o.sclera || '#fbf6ec'; c.fill();
    c.save(); c.clip(); c.fillStyle = INK;
    if (o.bar) c.fillRect(x - r, y - r * 0.26, r * 2, r * 0.52);
    else if (o.slit) { c.beginPath(); c.ellipse(x + r * 0.15, y, r * 0.24, r * 0.85, 0, 0, 6.283); c.fill(); }
    else { c.beginPath(); c.arc(x + r * 0.28, y + r * 0.08, r * 0.6, 0, 6.283); c.fill(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.08, y - r * 0.3, r * 0.24, 0, 6.283); c.fill(); c.restore();
    c.beginPath(); c.ellipse(x, y, r * 0.88, r, 0, 0, 6.283); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(x, y, r * 0.88, r, 0, 3.55, 5.95); c.lineWidth = 2.3; c.stroke();                // pálpebra
  }
  // contorno + sombra: path() desenha o caminho; shade() pinta por dentro (recortado); o traço refaz o caminho no fim (o que se
  // desenha por dentro do recorte abre caminhos novos — traçar sem refazer pegava o último deles: era um "anel" preto no coelho)
  function hide(c, path, fill, shade, lw = OL) { path(); c.fillStyle = fill; c.fill(); c.save(); path(); c.clip(); shade(); c.restore(); path(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
  function ear(c, x, y, a, rx, ry, col, inner) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, -ry, rx, ry, 0, 0, 6.283); ink(c, col, 2.2); if (inner) { c.fillStyle = inner; c.beginPath(); c.ellipse(rx * 0.12, -ry * 0.95, rx * 0.48, ry * 0.66, 0, 0, 6.283); c.fill(); } c.restore(); }

  /** Bicho da terra. (x, y) = pé; facing ±1; t = relógio; run = correndo (galope/pulo); rare = o bicho raro do encontro. */
  function drawAnimal(c, kind, x, y, s, facing, t, run, rare) {
    const F = (FUR[kind] || FUR.coelho)[rare ? 1 : 0];
    c.save(); c.translate(x, y); c.scale(facing * s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    const big = kind === 'cervo' || kind === 'cabra';
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 1, big ? 32 : kind === 'lagarto' ? 32 : 18, 3.8, 0, 0, 6.283); c.fill();
    // pastar (cabeça baixa) e mexer orelha/rabo saem do relógio: cada bicho tem o seu ritmo (t começa sorteado)
    const graze = run ? 0 : Math.max(0, Math.min(1, (Math.sin(t * 0.55) - 0.1) * 2.2)), flick = Math.max(0, Math.sin(t * 2.3) - 0.9) * 10;
    if (kind === 'coelho') rabbit(c, F, t, run, graze, flick);
    else if (kind === 'lagarto') lizard(c, F, t, run, flick);
    else hoofed(c, F, t, run, graze, flick, kind);
    c.restore();
  }

  // cervo, cabra e boi: o mesmo esqueleto de casco fendido com medidas próprias. B = altura da barriga, T = do lombo; fx/hx = pernas
  // da frente/de trás; r0..ch = anca..peito; lf/lh = grossura das pernas; up = onde a cabeça fica erguida (dn = pastando, rente ao
  // chão); nw = grossura do pescoço; hs = tamanho da cabeça; walk = só anda (o boi da carroça: passo pesado, sem galope)
  const HOOF = {
    cervo: { B: -34, T: -58, fx: 16, hx: -18, r0: -30, ch: 28, lf: [6.5, 4.2], lh: [8.5, 4.2], up: [11, -21], dn: [14, -27], nw: [8.5, 6], hs: 1.25, ph: 11 },
    cabra: { B: -25, T: -46, fx: 14, hx: -15, r0: -27, ch: 25, lf: [8, 5.2], lh: [10, 5.2], up: [8, -12], dn: [11, -21], nw: [10, 7], hs: 1.2, ph: 12 },
    boi:   { B: -30, T: -60, fx: 20, hx: -24, r0: -36, ch: 34, lf: [10, 7.5], lh: [12, 7.5], up: [9, -2], dn: [9, -2], nw: [16, 12], hs: 1.3, ph: 5, walk: true },
  };
  function hoofed(c, F, t, run, graze, flick, kind) {
    const K = HOOF[kind] || HOOF.cervo, deer = kind === 'cervo', goat = kind === 'cabra', ox = kind === 'boi';
    const ph = t * K.ph, g = run ? (K.walk ? 0.4 : 1) : 0, breath = Math.sin(t * 2.1) * 0.5, B = K.B, T = K.T + breath * 0.4;
    if (ox) graze = 0;
    c.translate(0, -(run ? Math.abs(Math.sin(ph)) * (K.walk ? 1.2 : 5) : 0));
    const far = sh(F.col, -0.3), hoof = '#2a1f18';
    // juntas de repouso (casco em y=0): frente = antebraço, canela, quartela; trás = coxa, jarrete para trás, canela, quartela
    const fr = x => [x, B + 2, x + 1, B * 0.5, x, -5, x + 1.6, 0];
    const hd = x => [x, B, x - 5, B * 0.46, x - 3, -5, x - 1.2, 0];
    // galope (ou passo, no boi): pares diagonais; a perna que vai à frente dobra o joelho (frente) ou o jarrete (trás)
    const fd = p => { const a = Math.sin(p) * 0.65 * g, up = Math.max(0, Math.cos(p)) * g; return [a, -up * 1.5, up * 0.6]; };
    const hdd = p => { const a = Math.sin(p) * 0.55 * g, up = Math.max(0, -Math.cos(p)) * g; return [a, up * 1.1, -up * 0.5]; };
    // as quatro pernas antes do corpo: a barriga cobre o topo delas (por cima, o contorno grosso da perna virava um "U" na barriga)
    leg(c, fr(K.fx - 5), fd(ph + Math.PI), K.lf[0], K.lf[1], far, hoof); leg(c, hd(K.hx + 5), hdd(ph), K.lh[0], K.lh[1], far, hoof);
    leg(c, fr(K.fx), fd(ph), K.lf[0], K.lf[1], F.col, hoof); leg(c, hd(K.hx), hdd(ph + Math.PI), K.lh[0], K.lh[1], F.col, hoof);
    // rabo (atrás do corpo): o do cervo é uma bandeira branca que levanta quando ele foge; o da cabra fica em pé; o do boi pende
    const r0 = K.r0, ch = K.ch, mid = (r0 + ch) / 2;
    if (ox) { const sw = Math.sin(t * 1.7) * 3; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(r0 + 2, T + 8); c.quadraticCurveTo(r0 - 6, B, r0 - 3 + sw, B + 14); c.stroke(); c.strokeStyle = F.col; c.lineWidth = 2; c.stroke(); c.beginPath(); c.ellipse(r0 - 3 + sw, B + 17, 2.6, 4.2, 0, 0, 6.283); ink(c, F.dark, 1.8); }
    else { c.save(); c.translate(r0 + 3, T + 5); c.rotate(deer ? (run ? -1.0 : -0.35 - flick * 0.06) : -0.9 - flick * 0.08); c.beginPath(); if (deer) c.ellipse(-2, -6, 4.2, 7.5, 0.2, 0, 6.283); else c.ellipse(0, -5, 3.2, 6, 0, 0, 6.283); ink(c, deer && run ? '#fff' : goat ? F.dark : F.col, 2.4); c.restore(); }
    // corpo: anca redonda, lombo (com a corcova no boi), peito cheio, barriga
    const body = () => { c.beginPath(); c.moveTo(r0 + 8, T + 2);
      if (ox) { c.bezierCurveTo(mid - 8, T - 2, ch - 22, T + 1, ch - 16, T - 6); c.quadraticCurveTo(ch - 10, T - 10, ch - 6, T + 2); }
      else c.bezierCurveTo(mid - 6, T - 3, ch - 18, T + 3, ch - 10, T);
      c.bezierCurveTo(ch + 2, T - 1, ch + 7, B - 6, ch - 4, B + 1);
      c.bezierCurveTo(ch - 16, B + 6, r0 + 18, B + 6, r0 + 10, B + 1);
      c.bezierCurveTo(r0 - 4, B - 2, r0 - 6, T + 8, r0 + 8, T + 2); c.closePath(); };
    hide(c, body, F.col, () => {
      c.fillStyle = sh(F.col, -0.2); c.beginPath(); c.ellipse(mid, B + 3, (ch - r0) * 0.64, (B - T) * 0.44, 0, 0, 6.283); c.fill();     // a sombra (uma só, embaixo)
      c.fillStyle = F.belly; c.beginPath(); c.ellipse(mid + 5, B + 2, (ch - r0) * 0.3, 3.8, 0, 0, 6.283); c.fill();
      if (deer) { c.beginPath(); c.ellipse(r0 + 1, T + 9, 6, 9.5, 0, 0, 6.283); c.fill();                                          // garupa branca
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(r0 + 15 + i * 6.5, T + 5.5 + (i % 2) * 3.2, 1.9, 0, 6.283); c.fill(); } }  // as pintas
      if (goat) { c.fillStyle = F.dark; c.fillRect(r0 - 6, T - 6, ch - r0 - 4, 7.5); }                                              // listra escura do lombo
      if (ox) { c.fillStyle = sh(F.col, 0.14); c.beginPath(); c.ellipse(mid - 4, T + 10, 16, 6, -0.1, 0, 6.283); c.fill(); }      // lombo mais claro
      c.globalAlpha = 0.5; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(K.hx + 3, (B + T) / 2 + 2, (B - T) * 0.4, -1.25, 1.1); c.stroke(); c.globalAlpha = 1;   // a dobra da anca
    });
    // pescoço e cabeça; pastando, a cabeça desce até o capim (a ponta do focinho quase no chão)
    // O pescoço é preenchido e só as duas bordas levam traço: a borda de baixo, traçada inteira, virava uma costura por cima do peito.
    const nb = { x: ch - 8, y: T + 7 }, up = { x: ch + K.up[0], y: T + K.up[1] }, dn = { x: ch + K.dn[0], y: K.dn[1] };
    const hp = { x: up.x + (dn.x - up.x) * graze, y: up.y + (dn.y - up.y) * graze }, w0n = K.nw[0], w1n = K.nw[1];
    const ang = Math.atan2(hp.y - nb.y, hp.x - nb.x), px = -Math.sin(ang), py = Math.cos(ang);
    const q = [nb.x - px * w0n, nb.y - py * w0n, hp.x - px * w1n, hp.y - py * w1n, hp.x + px * w1n, hp.y + py * w1n, nb.x + px * w0n, nb.y + py * w0n];
    poly(c, q); c.fillStyle = F.col; c.fill();
    c.save(); poly(c, q); c.clip(); c.fillStyle = F.belly; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(q[6], q[7]); c.lineTo(q[4], q[5]); c.lineTo(hp.x + px * w1n * 0.2, hp.y + py * w1n * 0.2); c.lineTo(nb.x + px * w0n * 0.3, nb.y + py * w0n * 0.3); c.fill(); c.restore();   // garganta clara
    c.lineWidth = OL; c.strokeStyle = INK; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.moveTo(q[4], q[5]); c.lineTo(q[6], q[7]); c.stroke();
    c.save(); c.translate(hp.x, hp.y); c.rotate(graze * 0.95 + (deer ? 0.1 : 0.05)); c.scale(K.hs, K.hs);
    const L = deer ? 16 : goat ? 14 : 15, lw = OL / K.hs;
    // atrás da cabeça: o chifre em anéis da cabra (curva grossa para trás) e a orelha de longe
    if (goat) { c.beginPath(); c.moveTo(1, -6); c.bezierCurveTo(-3, -21, -19, -22, -18, -7); c.lineTo(-13.5, -8); c.bezierCurveTo(-14, -15, -5, -16, -3, -4); c.closePath(); ink(c, sh(F.dark, 0.45), lw);
      strokes(c, [-2.6, -12, 1.4, -13, -8, -17, -6.5, -13.2, -13.5, -16, -10, -11.5], 1.6, 0.85); }
    ear(c, -1, -5, deer ? -0.75 : goat ? -1.6 : -1.5, deer ? 3.4 : 2.6, deer ? 7 : 5.6, far, null);
    // cabeça: crânio redondo e focinho
    hide(c, () => { c.beginPath(); c.moveTo(-6, -5); c.bezierCurveTo(0, -11, L * 0.6, -8, L * 0.8, -4); c.quadraticCurveTo(L + 2, -1, L + 1, 3); c.quadraticCurveTo(L, 7.5, L - 5, 7.5); c.quadraticCurveTo(2, 8.5, -4, 5.5); c.quadraticCurveTo(-9, 1, -6, -5); c.closePath(); }, F.col, () => {
      c.fillStyle = sh(F.col, -0.18); c.beginPath(); c.ellipse(4, 9, 14, 5, 0, 0, 6.283); c.fill();
      c.fillStyle = ox ? '#c99a86' : F.belly; c.beginPath(); c.ellipse(L - 1.5, 3.5, ox ? 6 : 4.5, ox ? 5 : 3.6, 0, 0, 6.283); c.fill();     // focinho claro (rosado no boi)
    }, lw);
    c.fillStyle = INK; c.beginPath(); c.ellipse(L - (ox ? 0.6 : 0), 1.2, ox ? 1.4 : 2.4, ox ? 1.8 : 2, 0, 0, 6.283); c.fill();       // nariz (narina no boi)
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(L - 1.5, 5.6); c.quadraticCurveTo(L - 4, 6.6, L - 6.5, 5.8); c.stroke();
    eye(c, 3.6, -1.8, 3, goat ? { sclera: '#e9c25a', bar: true } : {});
    ear(c, -2, -5.5, (deer ? -0.4 : goat ? -2.0 : -1.75) - flick * 0.1, deer ? 3.8 : 3, deer ? 8 : 6, F.col, deer ? '#e8b8a4' : sh(F.col, 0.3));
    if (goat) { poly(c, [L - 9, 7, L - 3.5, 7, L - 6, 15.5, L - 8.5, 11]); ink(c, F.dark, lw * 0.75); }                            // barbicha
    if (deer) {       // galhada cor de osso: haste curva com quatro pontas redondas
      for (const [w, col] of [[7, INK], [3.2, '#e6d6ae']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(1, -8); c.quadraticCurveTo(-6, -22, -2, -34); c.moveTo(-3.5, -17); c.lineTo(6, -24); c.moveTo(-4, -26); c.lineTo(4, -33); c.moveTo(-2, -33); c.lineTo(-9, -39); c.stroke(); }
    }
    if (ox) {         // chifres curtos que viram para a frente e um topete
      for (const [w, col] of [[6.5, INK], [3, '#e6d6ae']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-1, -7); c.quadraticCurveTo(-7, -14, 2, -17); c.stroke(); }
      poly(c, [-4, -8, 2, -11, 4, -6]); ink(c, F.dark, lw * 0.7);
    }
    c.restore();
  }

  // coelho: sentado, a pata de trás comprida deitada no chão e a anca redonda por cima; mexe o nariz e uma orelha.
  // Fugindo: pulos esticados (o corpo alonga, as patas de trás empurram para trás).
  function rabbit(c, F, t, run, graze, flick) {
    const ph = t * 13, k = run ? Math.sin(ph) : 0, up = run ? Math.max(0, k) * 15 : 0, st = run ? 0.5 + 0.5 * k : 0;
    c.translate(0, -up); c.rotate(run ? -k * 0.18 : 0);
    const foot = (dx, col) => { c.save(); c.translate(-8 + dx - st * 7, -3.2); c.rotate(st * 0.5); c.beginPath(); c.ellipse(0, 0, 10 + st * 2, 3.8, 0, 0, 6.283); ink(c, col, 2.6); c.restore(); };
    foot(4, sh(F.col, -0.3));
    // corpo: pera deitada, gordinha (alto atrás, mais baixo no peito)
    const body = () => { c.beginPath(); c.moveTo(-18, -6); c.bezierCurveTo(-22, -27, -2, -31, 7, -22); c.bezierCurveTo(13, -17, 13, -6, 7, -3); c.bezierCurveTo(-1, 1, -15, 1, -18, -6); c.closePath(); };
    c.save(); c.scale(1 + st * 0.22, 1 - st * 0.1);
    hide(c, body, F.col, () => {
      c.fillStyle = sh(F.col, -0.2); c.beginPath(); c.ellipse(0, -1, 18, 9, 0, 0, 6.283); c.fill();
      c.fillStyle = F.belly; c.beginPath(); c.ellipse(7, -5, 6, 5, 0, 0, 6.283); c.fill();
    });
    c.save(); c.globalAlpha = 0.5; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(-8, -11, 8.5, -2.0, 0.8); c.stroke(); c.restore();   // a anca
    c.restore();
    foot(0, F.col);
    c.beginPath(); c.arc(-19.5, -13, 5, 0, 6.283); ink(c, '#fbf7f0', 2.4);                        // rabo de algodão
    leg(c, [6, -9, 6.5, 0], [run ? 0.7 * k : 0.06], 4.2, 3.8, F.col, null, 2.5);                 // pata da frente
    // cabeça grande (desce um pouco quando come), olho de gladiador, nariz que mexe, orelhas compridas
    const hy = -23 + graze * 7, hx2 = 9 + graze * 3;
    c.save(); c.translate(hx2, hy); c.rotate(graze * 0.4);
    ear(c, -3.5, -4.5, -0.45 - (run ? 0.7 : 0), 3.2, 9.5, sh(F.col, -0.25), null);
    hide(c, () => { c.beginPath(); c.ellipse(1, 0, 9, 7.8, 0.12, 0, 6.283); }, F.col, () => { c.fillStyle = F.belly; c.beginPath(); c.ellipse(6, 3.5, 4.6, 3.4, 0, 0, 6.283); c.fill(); c.fillStyle = sh(F.col, -0.16); c.beginPath(); c.ellipse(-1, 8, 9, 3.6, 0, 0, 6.283); c.fill(); }, 2.6);
    eye(c, 3.4, -1.6, 3.2);
    c.fillStyle = '#d87a86'; c.beginPath(); c.ellipse(9.6, 1 + Math.sin(t * 9) * 0.5, 1.7, 1.4, 0, 0, 6.283); c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();
    strokes(c, [8.5, 4.5, 14, 3.6, 8.5, 5.6, 13.6, 6.6], 1, 0.6);                                  // bigodes
    ear(c, -1.5, -5.5, -0.15 - flick * 0.12 - (run ? 0.8 : 0), 3.6, 10, F.col, '#e8b0a4');
    c.restore();
  }

  // lagarto: rente ao chão, quatro patas abertas com o cotovelo para cima e dedos, rabo comprido que afina numa ponta, crista de
  // espinhos no lombo; parado faz "flexão" com a cabeça e pisca a língua; fugindo, as patas giram e o corpo serpenteia
  function lizard(c, F, t, run, flick) {
    const ph = t * 16, wv = run ? Math.sin(ph) * 3 : 0, push = run ? 0 : Math.max(0, Math.sin(t * 3) - 0.6) * 5;
    const paw = (x, p, col) => { const a = run ? Math.sin(p) * 0.7 : 0, P = leg(c, [x, -5, x + 3, -10, x + 7, 0], [a * 0.6, -a * 0.3], 3.6, 3, col, null, 2.2);
      strokes(c, [P[4], P[5], P[4] + 3.4, P[5] + 0.4, P[4], P[5], P[4] + 2, P[5] - 2.2, P[4], P[5], P[4] - 2.6, P[5] + 0.2], 1.6, 1, INK); };
    paw(10, ph, sh(F.col, -0.3)); paw(-9, ph + Math.PI, sh(F.col, -0.3));
    // crista: espinhos do pescoço até o meio do rabo (a base fica escondida pelo corpo)
    const SP = [[12, -12.5, 3], [6, -13.2, 3.2], [0, -12.8, 3], [-6, -11.8, 2.8], [-12, -10, 2.5], [-18, -8.2, 2.2], [-24, -6.4, 1.9], [-30, -4.8, 1.6]];
    for (const [x, y, z] of SP) { poly(c, [x - z, y + 2.5, x - z * 0.2, y - z * 1.5, x + z, y + 2.5]); ink(c, F.dark, 1.8); }
    // corpo + rabo numa faixa só: costas por cima, barriga por baixo, a ponta do rabo fina
    const body = () => { c.beginPath(); c.moveTo(20, -10 - push * 0.5); c.bezierCurveTo(10, -14 - push * 0.2, -4, -13, -14, -9 + wv * 0.2); c.bezierCurveTo(-26, -6 - wv * 0.4, -38, -2 + wv, -52, -0.5 + wv * 1.3);
      c.bezierCurveTo(-38, 1 + wv, -26, 0 - wv * 0.4, -14, -0.4); c.bezierCurveTo(-4, 0.4, 10, -0.6, 20, -3 - push * 0.4); c.closePath(); };
    hide(c, body, F.col, () => {
      c.fillStyle = F.belly; c.fillRect(-54, -3.4, 76, 7);
      c.fillStyle = F.dark; for (let i = 0; i < 5; i++) { const x = 12 - i * 10; poly(c, [x + 3, -16, x - 2, -16, x - 5, -9, x - 2, -6, x + 1, -9]); c.fill(); }   // faixas em ponta de flecha
    }, 2.6);
    // cabeça em cunha, olho amarelo de fenda
    c.save(); c.translate(19, -7 - push);
    c.beginPath(); c.moveTo(-4, -5); c.quadraticCurveTo(7, -8, 14, -1.5); c.quadraticCurveTo(13, 3.8, 3, 4.2); c.quadraticCurveTo(-4, 4.2, -4, -5); c.closePath(); ink(c, F.col, 2.6);
    strokes(c, [13, 0.8, 4, 2.2], 1.4, 0.9); c.fillStyle = INK; c.beginPath(); c.arc(11.4, -1.6, 0.8, 0, 6.283); c.fill();
    eye(c, 4, -1.8, 2.7, { sclera: '#f0d050', slit: true });
    if (flick > 0) { c.strokeStyle = '#c84a5a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(14, 0); c.lineTo(17.5, -0.8); c.lineTo(19.5, 1); c.stroke(); }
    c.restore();
    paw(14, ph + Math.PI, F.col); paw(-5, ph, F.col);
  }

  /** Carroça de caravana puxada por um boi: (x, y) = chão no meio da carroça; facing = para onde vai; lit = lanterna acesa. */
  function drawCart(c, x, y, t, facing, col, moving, lit) {
    c.save(); c.translate(x, y); c.scale(facing, 1); c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(30, 4, 170, 9, 0, 0, 6.283); c.fill();
    // boi na frente: o mesmo esqueleto dos bichos, em passo pesado (antes era um oval com pernas de palito)
    c.save(); c.translate(156, 0); c.scale(1.5, 1.5); hoofed(c, FUR.boi[0], t, moving, 0, 0, 'boi'); c.restore();
    strokes(c, [70, -50, 104, -58], 5, 1, INK); strokes(c, [70, -50, 104, -58], 2.6, 1, '#6a4c30');            // varal
    // carroça: caixa de madeira, lona em arco na cor da caravana
    poly(c, [-90, -34, 72, -34, 72, -78, -90, -78]); ink(c, '#8a6a44', 3); strokes(c, [-90, -56, 72, -56, -40, -78, -40, -34, 20, -78, 20, -34], 2, 0.3);
    c.beginPath(); c.moveTo(-86, -78); c.bezierCurveTo(-86, -150, 68, -150, 68, -78); c.closePath(); ink(c, col, 3);
    c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(20, -160, 60, 90); strokes(c, [-50, -78, -46, -138, -10, -78, -10, -146, 30, -78, 26, -140], 2, 0.25); c.restore();
    // lanterna pendurada na frente: é dela o clarão da noite (sem a peça, o brilho parecia uma janela solta por cima da carroça)
    strokes(c, [72, -78, 72, -132, 80, -132, 80, -126], 4.5, 1, INK); strokes(c, [72, -78, 72, -132, 80, -132], 2, 1, '#6a4c30');
    c.beginPath(); c.rect(74.5, -126, 11, 15); ink(c, lit ? '#ffd07a' : '#6a5a44', 2.4); strokes(c, [73, -127, 87, -127], 3.5, 1, INK); strokes(c, [80, -126, 80, -111], 1.6, 0.6, INK);
    // rodas com raios que giram
    for (const wx of [-56, 40]) { c.save(); c.translate(wx, -24); c.beginPath(); c.arc(0, 0, 24, 0, 6.283); ink(c, '#6a4c34', 3); c.rotate(moving ? t * 3 : 0); strokes(c, [-22, 0, 22, 0, 0, -22, 0, 22, -15, -15, 15, 15, -15, 15, 15, -15], 2.4, 0.8); c.restore(); }
    c.restore();
  }
  // um bando de pássaros em V que cruza o céu (gaivota branca, corvo preto, andorinha azul-escura)
  const BIRD = { gaivota: '#f4f2ea', corvo: '#1c1a1e', andorinha: '#2a3448' };
  function drawFlock(c, f, k) {
    c.save(); c.lineWidth = 2.2 * k; c.lineCap = 'round';
    for (let i = 0; i < f.n; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, bx = f.x - row * 22 * k * f.dir, by = f.y + row * 12 * k * side * 0.6 + side * row * 4 * k, fl = Math.sin(f.t * 9 + i) * 6 * k, wl = 9 * k;
      c.strokeStyle = INK; c.beginPath(); c.moveTo(bx - wl, by - fl); c.quadraticCurveTo(bx - wl * 0.4, by - 4 * k, bx, by); c.quadraticCurveTo(bx + wl * 0.4, by - 4 * k, bx + wl, by - fl); c.stroke();
      if (f.kind === 'gaivota') { c.strokeStyle = BIRD.gaivota; c.lineWidth = 1.2 * k; c.stroke(); c.lineWidth = 2.2 * k; }
    }
    c.restore();
  }

  // ---------- morcegos (ambientação: céu da noite na estrada e na floresta, teto dos covis) ----------
  // Silhueta vista de baixo: corpo de rato com orelhas pontudas e asas de membrana com três "dedos" e a borda de trás recortada.
  // A asa bate bem mais rápido que a de pássaro e o voo é aos trancos (sobe, desce e desvia o tempo todo) — é isso que faz ler
  // "morcego" e não "passarinho" de longe. hang = pendurado de cabeça para baixo pelos pés (y = pés no teto), asas fechadas.
  // o: { col, rim (borda clara: lua ou tocha), ph (fase da batida), hang }
  function drawBat(c, x, y, s, t, o = {}) {
    const col = o.col || '#16111a';
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
    if (o.hang) {
      // pendurado: os pés agarrados em cima (y=0), as asas enroladas no corpo como um casulo que afina para cima,
      // a cabeça embaixo com as orelhas apontando para o chão; balança devagar, como se respirasse
      c.rotate(Math.sin(t * 1.2 + (o.ph || 0)) * 0.08);
      strokes(c, [-1.2, -1, -1, 3, 1.2, -1, 1, 3], 1.1, 1, INK);
      c.beginPath(); c.moveTo(-1.6, 2.4); c.quadraticCurveTo(-5.4, 4.2, -5, 9.5); c.quadraticCurveTo(-4.4, 13.6, 0, 14.4); c.quadraticCurveTo(4.4, 13.6, 5, 9.5); c.quadraticCurveTo(5.4, 4.2, 1.6, 2.4); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();
      c.fillStyle = col; poly(c, [-2.6, 13.4, -3, 17.4, -0.6, 14.8, 0.6, 14.8, 3, 17.4, 2.6, 13.4]); c.fill();       // orelhas para baixo (está de ponta-cabeça)
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0.4, 3.4); c.quadraticCurveTo(1.6, 8, 0.4, 12.6); c.stroke();      // a dobra da asa por cima do corpo
      poly(c, [-4.6, 4.2, -5.8, 2.6, -4.2, 3.4]); c.fill(); poly(c, [4.6, 4.2, 5.8, 2.6, 4.2, 3.4]); c.fill();     // o polegar com a garra, no "ombro" da asa
      if (o.rim) { c.strokeStyle = o.rim; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-1.8, 3.2); c.quadraticCurveTo(-4.6, 5, -4.2, 10); c.stroke(); }
      c.restore(); return;
    }
    const f = Math.sin(t * 26 + (o.ph || 0)), tip = -f * 8 - 1, mid = -f * 4;
    c.fillStyle = col;
    for (const sd of [-1, 1]) {
      c.beginPath(); c.moveTo(0, -2); c.lineTo(sd * 6, mid - 2.5); c.lineTo(sd * 15, tip);
      c.quadraticCurveTo(sd * 12.5, tip + 3.5, sd * 10.5, mid + 2.6); c.quadraticCurveTo(sd * 8.5, mid + 1, sd * 6.5, mid + 3.6); c.quadraticCurveTo(sd * 4, mid + 1.6, sd * 2, 2.4); c.closePath(); c.fill();
      if (o.rim) { c.strokeStyle = o.rim; c.lineWidth = 0.7; c.beginPath(); c.moveTo(sd * 1.5, -2); c.lineTo(sd * 6, mid - 2.5); c.lineTo(sd * 15, tip); c.stroke(); }
    }
    c.beginPath(); c.ellipse(0, 0.6, 2.4, 3.8, 0, 0, 6.283); c.fill();
    c.beginPath(); c.arc(0, -3.4, 2, 0, 6.283); c.fill(); poly(c, [-1.8, -4.4, -1.4, -7.4, -0.4, -5, 0.4, -5, 1.4, -7.4, 1.8, -4.4]); c.fill();
    c.restore();
  }
  // Bandos que cruzam o céu à noite (tela, não mundo: ficam no céu como os pássaros). Desenhados DEPOIS da escuridão, como recortes
  // escuros com borda de luar: por baixo dela sumiam no céu noturno escurecido. Sorteio cosmético (não mexe no que cai nas lutas).
  class BatSky {
    constructor() { this.list = []; this.wait = AoB.cosmetic.float(2, 6); }
    /** on = noite sem chuva; skyH = altura do céu em px da tela */
    update(dt, w, skyH, on) {
      const C = AoB.cosmetic;
      if (on && (this.wait -= dt) <= 0) {
        this.wait = C.float(8, 18); const dir = C.float(0, 1) < 0.5 ? 1 : -1, n = 3 + Math.floor(C.float(0, 6)), bats = [];
        for (let i = 0; i < n; i++) bats.push({ ox: -dir * (i * C.float(16, 34)), oy: C.float(-34, 34), ph: C.float(0, 6.283), sp: C.float(0.8, 1.3), s: C.float(0.75, 1.15) });
        this.list.push({ x: dir > 0 ? -60 : w + 60, y: C.float(0.12, 0.62) * skyH, dir, spd: C.float(110, 170), t: 0, bats });
      }
      for (let i = this.list.length - 1; i >= 0; i--) { const f = this.list[i]; f.t += dt; f.x += f.dir * f.spd * dt; if (f.dir > 0 ? f.x > w + 500 : f.x < -500) this.list.splice(i, 1); }
    }
    draw(c, k) {
      for (const f of this.list) for (const b of f.bats) {
        const tt = f.t * b.sp + b.ph, x = f.x + (b.ox + Math.sin(tt * 2.3) * 16) * k, y = f.y + (b.oy + Math.sin(tt * 3.1) * 12 + Math.sin(tt * 7.7) * 4) * k;
        drawBat(c, x, y, b.s * k * 1.15, f.t * b.sp, { rim: 'rgba(170,188,225,.5)', ph: b.ph });
      }
    }
  }

  // ---------- céu por terra (a paleta do céu é a da cidade daquela terra) ----------
  const SKYPAL = id => ({ costa: D.cities.porto.palette, ermo: D.cities.gorkhal.palette, bosque: D.cities.sylvaneth.palette, serra: D.cities.kharzum.palette,
    campos: { skyTop: '#2e5a86', skyMid: '#86aecb', skyLow: '#f0dca6', night: '#0c1626' } }[id]);
  // a mistura sai em #rrggbb: o céu (src/render/sky.js) lê hexadecimal; rgb() virava preto nas divisas
  const mixHex = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + [0, 1, 2].map(i => Math.round(lerp(A[i], B[i], t)).toString(16).padStart(2, '0')).join(''); };
  const mixPal = (a, b, t) => ({ skyTop: mixHex(a.skyTop, b.skyTop, t), skyMid: mixHex(a.skyMid, b.skyMid, t), skyLow: mixHex(a.skyLow, b.skyLow, t), night: mixHex(a.night, b.night, t) });
  /** Primeira linha (em unidades do mundo, de cima) que tem algum desenho num ladrilho de altura hu. Lê linhas de 1 px a cada 4, de cima
   *  para baixo, até achar alfa, e volta 4 px para sobrar margem (os morros descem até o chão, então nada fica solto entre duas leituras).
   *  O canvas mora na memória comum (AoB.canvas), então cada leitura é uma cópia curta; antes, reduzir o ladrilho inteiro custava 5-15 ms.
   *  No celular simulado, pintar o longe e o meio inteiros (o céu transparente incluído) era o que mais pesava na estrada. */
  function contentTop(cv, hu) {
    const x = cv.getContext('2d'), W = cv.width;
    try {
      for (let y = 0; y < cv.height; y += 4) { const d = x.getImageData(0, y, W, 1).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return Math.max(0, (y - 4) / cv.height * hu); }
    } catch (e) { return 0; }
    return 0;
  }
  function glowSprite(col) { const s = AoB.canvas(128, 128), x = s.getContext('2d'), gr = x.createRadialGradient(64, 64, 3, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return s; }

  // largura da mistura de cada camada numa divisa, em unidades do mundo (ver Road._layer). FAR_SEE: até onde, antes da divisa, o longe
  // já mostra a terra seguinte (meia tela + meia rampa, na tela mais larga que se espera): a terra precisa estar pintada antes disso.
  const SKY_DX = 40;                                       // a silhueta da subregião ao longe fica um pouco à direita da boca (atrás da placa)
  const FW = { far: 7000, mid: 4000, ground: 4000, front: 3000 }, FAR_SEE = Math.ceil((1.2 * H0 + FW.far * 0.12 / 2) / 0.12);
  class Road {
    /** o: { layout (Game.roadLayout), seed, time, weather } */
    constructor(o) {
      this.L = o.layout; this.seed = o.seed >>> 0; this.time = o.time === undefined ? 10 : o.time; this.weather = o.weather || 'clear';
      this.w = 0; this.h = 0; this.k = 1; this.t = 0; this.dpr = 1; this.bio = {}; this.fixed = {}; this.chunks = new Map(); this.sky = null; this.skyKey = '';
      // sem destino (antes da placa do meio) não há portão de chegada nem placa de divisa da terra de chegada, e os marcos contam
      // as léguas até a placa; o marco que cairia na placa sai (a placa da encruzilhada fica no lugar dele)
      const CROSS = Game.ROAD.CROSS, open = !this.L.to;
      this.marks = Game.roadMarks(this.L).filter(m => Math.abs(m.x - CROSS) > 400 && (!open || m.x < CROSS)).map(m => (open ? { x: m.x, n: m.n - Game.ROAD.HOURS / 2, at: 'cross' } : m));
      this.signs = this.L.zones.slice(1).map((z, i) => ({ x: Math.round(z.x0) + (i ? 260 : -260), a: D.biomes[this.L.zones[i].biome].name, b: D.biomes[z.biome].name })).filter(sg => sg.a !== sg.b);
      this.gates = [{ id: 'from', city: this.L.from, x: GATE, flip: false }, { id: 'to', city: this.L.to, x: LEN - GATE, flip: true }].filter(G => G.city);
      this.cross = { x: CROSS, arms: D.cityOrder.filter(id => id !== this.L.from).map(id => ({ id, name: Road.short(id), col: D.cities[id].palette.accent })).concat({ id: 'forest', name: 'Floresta', col: '#4f8a3a' }) };
      // as bocas dos covis da viagem (src/game/cave.js): uma por terra; o desenho mora em src/render/cave.js
      this.caves = Game.caveSpots ? Game.caveSpots(this.L.from, this.L.to) : [];
      // as entradas das subregiões (src/game/regions.js): um portão pequeno com placa na beira de trás; o desenho mora em src/render/region.js
      this.regions = Game.regionSpots ? Game.regionSpots(this.L.from, this.L.to) : [];
      this.flocks = []; this.flockT = 3; this.lights = []; this.batSky = new BatSky();
      this._sprites();
      this.wx = new R.Weather({ weather: this.weather, time: this.time, seed: this.seed % 9973, pal: SKYPAL('campos'),
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'road') AoB.Audio.play('thunder', { vol: 0.3 + pw * 0.45, rate: 0.9 + AoB.cosmetic.float(0, 0.16) }); }, d * 1000) });
      this.dark = new R.Darkness({ scroll: true });
      if (AoB.Gfx) AoB.Gfx.track(this);
    }
    _sprites() { this.glow = glowSprite('rgba(255,180,90,.95)'); this.glowF = glowSprite('rgba(220,255,140,.95)'); this.glowW = glowSprite('rgba(255,250,235,.9)'); }
    gfxReset() { this._sprites(); this.wx.gfxReset(); this.dark.gfxReset(); this.sky = null; this.skyKey = ''; if (this.w) this.resize(this.w, this.h, this.dpr); }
    get light() { return R.Sky.light(this.time); }
    setTime(time, weather) { if (time === this.time && weather === this.weather) return; this.time = time; this.weather = weather; this.wx.set(time, weather); }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this.bio = {}; this.fixed = {}; this.skyKey = '';
      for (const G of this.gates) this._mk(this.fixed, 'gate_' + G.id, 1500, 400, 1260, 380, (x, r) => paintGate(x, r, D.cities[G.city].palette));
      this.signs.forEach((s, i) => this._mk(this.fixed, 'sign' + i, 640, 170, 320, 160, (x, r) => paintSign(x, r, s.a, s.b)));
      for (const m of this.marks) this._mk(this.fixed, 'mark' + m.n, 80, 110, 40, 104, (x, r) => paintMark(x, r, m.at === 'cross' ? 'Encruzilhada' : Road.short(this.L.to), m.n));
      this._mk(this.fixed, 'cross', 640, 400, 320, 262, (x, r) => paintCross(x, r, this.cross.arms));
      if (R.CaveArt) for (const cv of this.caves) this._mk(this.fixed, 'cave_' + cv.id, 640, 380, 320, 340, (x, r) => R.CaveArt.paintMouth(x, r, cv.id));
      // o que tranca cada boca (src/render/seals.js): carimbado por cima enquanto a missão do covil não foi feita (this.sealed, da cena)
      if (R.Seals) for (const cv of this.caves) this._mk(this.fixed, 'seal_' + cv.id, 640, 380, 320, 340, (x, r) => R.Seals.paint(x, r, cv.id));
      if (R.RegionMouth) for (const rg of this.regions) this._mk(this.fixed, 'rg_' + rg.id, 360, 250, 130, 232, x => R.RegionMouth(x, rg.id, 0, 0, 0));
      // a subregião ao longe (src/render/regionscape.js): resolução menor (1,25×), é coisa enevoada e distante (~0,9 MB cada, no máximo 6)
      if (R.RegionScape && R.RegionScape.skyline) for (const rg of this.regions) this._mk(this.fixed, 'rgsky_' + rg.id, 640, 340, 320, 330, x => R.RegionScape.skyline(x, rg.id), 1.25);
    }
    // luzes das subregiões ao longe que estão na tela, em coordenadas do mundo (lista e pontos reaproveitados: nada alocado por quadro)
    _skyLights(camX) {
      const out = this._skyL || (this._skyL = []), pool = this._skyP || (this._skyP = []), half = this.w / this.k / 2 + 60, SL = R.RegionScape && R.RegionScape.SKYLINE; out.length = 0; if (!SL) return out;
      for (const rg of this.regions) { const S = SL[rg.id]; if (!S || !S.lights || Math.abs(rg.x + SKY_DX - camX) * 0.42 > half + 320) continue;
        for (const [lx, ly] of S.lights) { const x = camX + (rg.x + SKY_DX + lx - camX) * 0.42; if (Math.abs(x - camX) > half) continue;
          const p = pool[out.length] || (pool[out.length] = {}); p.x = x; p.y = BASE + 4 + ly; p.wisp = !!S.wisp; out.push(p); } }
      return out;
    }
    _canvas(wu, hu, cap = 2) { const s = Math.min(cap, this.k * this.dpr), cv = AoB.canvas(Math.max(1, wu * s), Math.max(1, hu * s)), x = cv.getContext('2d'); x.scale(cv.width / wu, cv.height / hu); x.lineJoin = 'round'; x.lineCap = 'round'; return { cv, x }; }
    _mk(store, key, wu, hu, ax, ay, fn, cap) { const { cv, x } = this._canvas(wu, hu, cap); x.translate(ax, ay); fn(x, rnd(AoB.hashStr(key) ^ this.seed)); store[key] = { cv, wu, hu, ax, ay }; }
    // as peças de uma terra, na ordem em que são pintadas aos poucos
    _pieces(id) {
      const B = D.biomes[id], list = [
        ['far', () => { const o = this._canvas(1600, BASE + 4); paintFar(o.x, 1600, B); return { cv: o.cv, tw: 1600, top: contentTop(o.cv, BASE + 4) }; }],
        ['mid', () => { const o = this._canvas(1400, BASE + 4); paintMid(o.x, 1400, B); return { cv: o.cv, tw: 1400, top: contentTop(o.cv, BASE + 4) }; }],
        ['ground', () => { const o = this._canvas(480, H0 - BASE); o.x.translate(0, -BASE); paintGround(o.x, 480, B); return { cv: o.cv, tw: 480 }; }],
        ['front', () => { const o = this._canvas(900, 80); o.x.translate(0, -(H0 - 80)); paintFront(o.x, 900, B); return { cv: o.cv, tw: 900 }; }]];
      for (const P of PROPS[id]) list.push(['p_' + P[0], () => { const pad = 30, st = {}; this._mk(st, P[0], P[1] + pad * 2, P[2] + 20, P[1] / 2 + pad, P[2] + 10, (x, r) => P[4](x, r, B)); return st[P[0]]; }]);
      return list;
    }
    /** Pinta o que falta de uma terra: tudo (n = Infinity) ou só n peças (pré-carregamento, uma por quadro). */
    _ensure(id, n = Infinity) {
      const b = this.bio[id] || (this.bio[id] = {}); let done = 0;
      for (const [key, fn] of this._pieces(id)) { if (b[key]) continue; if (done >= n) return false; b[key] = fn(); done++; }
      return true;
    }
    // coisas da beira de um trecho: sorteadas com a semente da viagem e o peso de cada terra em cada ponto
    _chunk(i) {
      let ch = this.chunks.get(i); if (ch) return ch;
      const r = rnd((this.seed ^ Math.imul(i + 1, 2654435761)) >>> 0), out = [], x0 = i * CH, x1 = x0 + CH;
      const busy = [[0, GATE + 520], [LEN - GATE - 520, LEN], [this.cross.x - 340, this.cross.x + 320]].concat(this.marks.map(m => [m.x - 130, m.x + 130]), this.signs.map(s => [s.x - 220, s.x + 220]), this.caves.map(cv => [cv.x - 380, cv.x + 380]), this.regions.map(rg => [rg.x - 240, rg.x + 300]));
      for (let x = x0 + r() * 120; x < x1;) {
        const mix = Game.biomeMix(this.L, x), id = mix.length > 1 && r() < mix[1].w ? mix[1].id : mix[0].id, P = PROPS[id];
        if (!busy.some(([a, b]) => x > a && x < b)) {
          let tot = 0; for (const p of P) tot += p[3]; let q = r() * tot, pick = P[0]; for (const p of P) { if ((q -= p[3]) <= 0) { pick = p; break; } }
          const back = r() < 0.4; out.push({ x, id, key: 'p_' + pick[0], w: pick[1], s: (back ? 0.72 : 0.9) + r() * 0.22, flip: r() < 0.5, y: back ? BASE - 8 : BASE + 2 });
        }
        x += STEP[id] * (0.55 + r() * 0.9);
      }
      out.sort((a, b) => a.y - b.y);
      ch = { i, list: out }; this.chunks.set(i, ch);
      if (this.chunks.size > 10) for (const k of this.chunks.keys()) { if (Math.abs(k - i) > 3) this.chunks.delete(k); if (this.chunks.size <= 8) break; }
      return ch;
    }
    _paintSky(camX) {
      const mix = this._skyMix(camX), pal = mix.length > 1 ? mixPal(SKYPAL(mix[0].id), SKYPAL(mix[1].id), mix[1].w) : SKYPAL(mix[0].id);
      const key = `${Math.round(this.time * 20)}|${this.weather}|${mix.map(m => m.id + Math.round(m.w * 20)).join()}|${this.w}x${this.h}`;
      if (key === this.skyKey) return; this.skyKey = key;
      const w = this.w, h = this.h, dpr = this.dpr || 1, cv = this.sky || AoB.canvas(1, 1); this.sky = cv; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr * BASE / H0 + 2);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = this.light, cloudy = this.weather === 'cloud' || this.weather === 'rain', gy = h * BASE / H0, sc = R.Sky.colors(pal, this.time, this.weather);
      const gr = x.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, sc[0]); gr.addColorStop(0.55, sc[1]); gr.addColorStop(1, sc[2]); x.fillStyle = gr; x.fillRect(0, 0, w, gy + 2);
      if (AoB.Gfx) AoB.Gfx.probe('estrada', cv, 2, 2);
      const rr = AoB.makeRng(29);
      if (L.night > 0.4 && !cloudy) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,250,230,${(0.25 + rr.next() * 0.6) * L.night})`; x.fillRect(rr.next() * w, rr.next() * gy * 0.65, 1.5, 1.5); }
      const t = this.time, isDay = L.day > 0.5, f = isDay ? clamp((t - 6) / 13, 0, 1) : clamp(((t + 24 - 19) % 24) / 11, 0, 1);
      const bx = w * (0.12 + f * 0.76), by = gy * (0.7 - Math.sin(f * Math.PI) * 0.5), br = h * 0.045;
      if (!cloudy || !isDay) { x.fillStyle = isDay ? 'rgba(255,240,190,.35)' : 'rgba(220,230,255,.18)'; x.beginPath(); x.arc(bx, by, br * 2.1, 0, 6.283); x.fill(); x.fillStyle = isDay ? '#fff3c8' : '#e8ecf4'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill(); }
      this.wx.pal = pal;
    }
    /** Relógio e o que vive no céu; pré-carrega (uma peça por quadro) a terra que a câmera vai encontrar. */
    update(dt, camX) {
      this.t += dt; this.wx.update(dt);
      if (this.w) {
        let todo = null;
        for (const z of this.L.zones) if (camX > z.x0 - FAR_SEE - 6000 && camX < z.x1 + FAR_SEE + 6000 && !(this.bio[z.biome] && this.bio[z.biome].done)) { todo = z.biome; break; }
        if (todo && this._ensure(todo, 1)) this.bio[todo].done = true;
        // gera o próximo trecho de beira antes de ele aparecer
        const ci = Math.floor((camX + 1500) / CH); if (!this.chunks.has(ci)) this._chunk(ci);
      }
      // bandos de pássaros: de vez em quando um cruza o céu (a ave é a da terra onde a câmera está)
      if ((this.flockT -= dt) <= 0 && this.light.day > 0.3 && this.weather !== 'rain') {
        this.flockT = AoB.cosmetic.float(9, 20); const dir = AoB.cosmetic.float(0, 1) < 0.5 ? 1 : -1, B = D.biomes[Game.biomeAt(this.L, camX)];
        this.flocks.push({ x: dir > 0 ? -60 : this.w + 60, y: AoB.cosmetic.float(0.12, 0.42) * this.h, dir, spd: AoB.cosmetic.float(60, 110), n: 3 + Math.floor(AoB.cosmetic.float(0, 5)), kind: B.bird, t: 0 });
      }
      for (const f of this.flocks) { f.t += dt; f.x += f.dir * f.spd * dt; f.y += Math.sin(f.t * 0.7) * 6 * dt; }
      this.batSky.update(dt, this.w, this.h * BASE / H0, this.light.night > 0.45 && this.weather !== 'rain');      // de noite, morcegos no lugar dos pássaros
      if (this.flocks.length && (this.flocks[0].x < -200 || this.flocks[0].x > this.w + 200)) this.flocks.shift();
    }
    _stamp(c, C, x, y, s = 1, flip = false) {
      if (!C) return;
      if (flip) { c.save(); c.translate(x, y); c.scale(-s, s); c.drawImage(C.cv, -C.ax, -C.ay, C.wu, C.hu); c.restore(); }
      else c.drawImage(C.cv, x - C.ax * s, y - C.ay * s, C.wu * s, C.hu * s);
    }
    /** Uma camada do fundo com as divisas de terra PRESAS NO CENÁRIO (usuário: "a transição entre biomas e os fundos da transição mudam
     *  muito bruscamente"). Antes a camada inteira desbotava de uma terra para a outra conforme a câmera: a serra do longe (paralaxe 0,12)
     *  quase não anda, então virava outra serra no mesmo lugar. Agora a divisa é um ponto da própria camada e anda com ela: a terra nova
     *  aparece primeiro no horizonte, lá na frente, e vai tomando a tela conforme se anda. fw = largura da mistura em unidades do mundo;
     *  em tela vira fw·par·k (numa tela de 1280: a troca do longe atravessa a tela em ~15 000 passos, a do chão em ~5 000). Quando a câmera está na divisa do
     *  jogo, todas as camadas estão com a divisa no meio da tela. */
    _layer(c, key, par, y0, hu, camX, fw) {
      // Cada terra: [entra] corpo [sai]. Na 1ª metade da rampa a terra nova aparece POR CIMA da velha (que segue inteira); na 2ª a
      // nova já está inteira e a velha some POR BAIXO dela. Assim nunca aparece céu entre as duas (o que daria uma faixa clara) e o que
      // a terra velha tem de mais alto que a nova (os picos da serra sobre os morros dos campos) também desbota, em vez de acabar num
      // corte reto. As faixas têm ~8 px de tela no longe (até 72 por rampa): degrau de alfa de ~2%; com 16 faixas largas se viam colunas, e com 14 px ainda
      // se via um listrado leve na mesa vermelha contra o céu.
      const w = this.w, k = this.k, Z = this.L.zones, F = fw * par * k, h2 = F / 2, n = clamp(Math.ceil(h2 / Road.BAND_PX), 6, 72), at = x => w / 2 + (x - camX) * par * k;
      for (let i = 0; i < Z.length; i++) {
        const b0 = i ? at(Z[i].x0) : -Infinity, b1 = i < Z.length - 1 ? at(Z[i].x1) : Infinity;
        if (b1 + h2 < 0 || b0 - h2 > w) continue;
        const T = this.bio[Z[i].biome] && this.bio[Z[i].biome][key]; if (!T) continue;
        this._tiles(c, T, par, y0, hu, camX, b0, b1, 1);
        for (let j = 0; j < n; j++) {
          const u0 = h2 * j / n, u1 = h2 * (j + 1) / n, t = (j + 0.5) / n, a = t * t * (3 - 2 * t);
          if (i) this._tiles(c, T, par, y0, hu, camX, Math.round(b0 - h2 + u0), Math.round(b0 - h2 + u1), a);   // entra
          if (i < Z.length - 1) this._tiles(c, T, par, y0, hu, camX, Math.round(b1 + u0), Math.round(b1 + u1), 1 - a);   // sai
        }
      }
      c.globalAlpha = 1;
    }
    /** Ladrilhos de uma camada só dentro da faixa de tela [xa, xb] (recorte pela origem do drawImage: nenhuma máscara, nenhuma tela a mais). */
    _tiles(c, T, par, y0, hu, camX, xa, xb, a) {
      const w = this.w, k = this.k; xa = Math.max(0, Math.round(xa)); xb = Math.min(w, Math.round(xb)); if (xb - xa < 0.5 || a < 0.01) return;
      const tw = T.tw * k, sc = T.cv.width / tw, x0 = ((-camX * par * k) % tw + tw) % tw - tw;
      // só da primeira linha com desenho para baixo: acima dela o ladrilho é céu transparente, que custa igual para pintar
      const top = T.top || 0, sy = top / hu * T.cv.height, sh = T.cv.height - sy, dy = (y0 + top) * k, dh = (hu - top) * k;
      c.globalAlpha = a;
      for (let x = x0; x < xb; x += tw) {
        // emenda de ladrilho em pixel inteiro e 1 px de sobra (borda fracionária deixava uma linha fina do céu entre dois ladrilhos)
        const L = Math.max(xa, Math.floor(x)), Rr = Math.min(xb, Math.floor(x + tw) + 1); if (Rr <= L) continue;
        const sx = Math.max(0, (L - x) * sc), sw = Math.min(T.cv.width - sx, (Rr - L) * sc); if (sw <= 0) continue;
        c.drawImage(T.cv, sx, sy, sw, sh, L, dy, Rr - L, dh);
      }
    }
    /** Céu: a mistura acompanha o horizonte (janela larga, ±7000 passos da divisa), não a troca curta do chão. */
    _skyMix(camX) {
      const Z = this.L.zones;
      for (let i = 0; i < Z.length - 1; i++) {
        const b = Z[i].x1, half = Math.min(7000, (Z[i].x1 - Z[i].x0) / 2, (Z[i + 1].x1 - Z[i + 1].x0) / 2);
        if (camX >= b + half) continue;
        const t = clamp((camX - b + half) / (2 * half), 0, 1), s = t * t * (3 - 2 * t);
        return s <= 0 ? [{ id: Z[i].biome, w: 1 }] : [{ id: Z[i].biome, w: 1 - s }, { id: Z[i + 1].biome, w: s }];
      }
      return [{ id: Z[Z.length - 1].biome, w: 1 }];
    }
    /** Tudo o que fica ATRÁS dos personagens. camX em unidades do mundo (centro da tela). */
    drawBack(c, camX) {
      const w = this.w, h = this.h, k = this.k;
      if (!w) return;
      for (const z of this.L.zones) if (Math.abs(camX - (z.x0 + z.x1) / 2) < (z.x1 - z.x0) / 2 + FAR_SEE) this._ensure(z.biome);   // toda terra que o longe já mostra
      this._paintSky(camX);
      c.drawImage(this.sky, 0, 0, w, h * BASE / H0 + 2 / (this.dpr || 1));
      this.wx.drawSky(c, w, h, h * BASE / H0, k);
      this._layer(c, 'far', 0.12, 0, BASE + 4, camX, FW.far);
      for (const f of this.flocks) drawFlock(c, f, k);
      this._layer(c, 'mid', 0.42, 0, BASE + 4, camX, FW.mid);
      // a subregião ao longe: no parallax do meio (0,42), presa à boca dela; surge na beira da tela uns 2 mil passos antes e
      // escorrega devagar até ficar atrás do portãozinho quando o herói chega
      for (const rg of this.regions) { const S = this.fixed['rgsky_' + rg.id]; if (!S) continue; const sx = w / 2 + (rg.x + SKY_DX - camX) * 0.42 * k;
        if (sx + (S.wu - S.ax) * k < 0 || sx - S.ax * k > w) continue; c.drawImage(S.cv, sx - S.ax * k, (BASE + 4 - S.ay) * k, S.wu * k, S.hu * k); }
      this._farWindows(c, camX);
      const vl = camX - w / k / 2 - 10, vr = camX + w / k / 2 + 10;
      this._layer(c, 'ground', 1, BASE, H0 - BASE + 1 / k, camX, FW.ground);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      // coisas da beira (só as da tela), portões, placas e marcos
      for (let ci = Math.floor((vl - 200) / CH); ci <= Math.floor((vr + 200) / CH); ci++) {
        if (ci < 0 || ci * CH > LEN) continue;
        for (const p of this._chunk(ci).list) { if (p.x + p.w < vl || p.x - p.w > vr) continue; const B = this.bio[p.id]; if (!B || !B[p.key]) this._ensure(p.id); this._stamp(c, this.bio[p.id][p.key], p.x, p.y, p.s, p.flip); }
      }
      this.signs.forEach((s, i) => { if (s.x + 260 > vl && s.x - 260 < vr) this._stamp(c, this.fixed['sign' + i], s.x, BASE + 4); });
      if (this.cross.x + 320 > vl && this.cross.x - 320 < vr) {
        this._stamp(c, this.fixed.cross, this.cross.x, BASE + 4);
        const lit = Math.max(this.light.night, this.light.dusk, this.weather === 'rain' ? 0.35 : 0);
        if (lit > 0.2 && R.CaveArt) { c.save(); c.globalAlpha = Math.min(1, lit * 1.4); c.translate(this.cross.x + CROSS_LAMP[0], BASE + 4 + CROSS_LAMP[1] + 12); c.scale(0.5, 0.5); R.CaveArt.flame(c, 0, 0, this.t); c.restore(); }      // chama pequena, dentro da lanterna
      }
      for (const m of this.marks) if (m.x + 50 > vl && m.x - 50 < vr) this._stamp(c, this.fixed['mark' + m.n], m.x, BASE + 14);
      for (const G of this.gates) if (G.x + 1300 > vl && G.x - 1300 < vr) this._stamp(c, this.fixed['gate_' + G.id], G.x, BASE + 30, 1, G.flip);
      // bocas dos covis: o morro de pedra na beira de trás; as tochas da entrada acesas do entardecer em diante
      const lit = Math.max(this.light.night, this.light.dusk, this.weather === 'rain' ? 0.35 : 0);
      for (const rg of this.regions) if (rg.x + 240 > vl && rg.x - 160 < vr && this.fixed['rg_' + rg.id]) this._stamp(c, this.fixed['rg_' + rg.id], rg.x, BASE + 2);
      for (const cv of this.caves) if (cv.x + 330 > vl && cv.x - 330 < vr) { this._stamp(c, this.fixed['cave_' + cv.id], cv.x, BASE + 2);
        // trancado: o selo por cima; aberto agora há pouco, o selo some em 0,9 s (a grade sobe, as raízes soltam)
        const fo = this.unsealAt && this.unsealAt[cv.id] != null ? 1 - (this.t - this.unsealAt[cv.id]) / 0.9 : 0;
        if (this.sealed && this.sealed.has(cv.id)) this._stamp(c, this.fixed['seal_' + cv.id], cv.x, BASE + 2);
        else if (fo > 0) { c.globalAlpha = fo; this._stamp(c, this.fixed['seal_' + cv.id], cv.x, BASE + 2 - (1 - fo) * 40); c.globalAlpha = 1; } if (lit > 0.2 && R.CaveArt) for (const [tx, ty] of R.CaveArt.MOUTH_TORCH) { c.globalAlpha = Math.min(1, lit * 1.4); R.CaveArt.flame(c, cv.x + tx, BASE + 2 + ty, this.t); c.globalAlpha = 1; } }
      c.restore();
      this.wx.drawFog(c, w, h, (BASE + 18) * k, k, camX);
    }
    /** Janelas e fogos-fátuos da subregião ao longe: pintados no plano dela, para o que está mais perto (árvore, placa, gente,
     *  carroça e boi) passar na frente. Antes iam por cima de tudo, e a janela aparecia no corpo de quem cruzava. A camada da
     *  noite abre um furo em cada um (drawFront), que é o que os mantém acesos; o brilho é mais forte para compensar. */
    _farWindows(c, camX) {
      const L = this.light, k = this.k, t = this.t, litR = Math.max(L.night, L.dusk * 0.8); if (litR <= 0.2) return;
      const op = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      for (const p of this._skyLights(camX)) {
        const r = (9 + Math.sin(t * (p.wisp ? 2 : 7) + p.x) * (p.wisp ? 2.5 : 1)) * k;
        c.globalAlpha = Math.min(1, (0.75 + Math.sin(t * 1.3 + p.x * 0.1) * 0.1) * litR);
        c.drawImage(p.wisp ? this.glowF : this.glow, this.w / 2 + (p.x - camX) * k - r, p.y * k - r, r * 2, r * 2);
      }
      c.globalAlpha = 1; c.globalCompositeOperation = op;
    }
    /** Luz do dia/noite, mato da frente, brilhos e clima — por cima dos personagens. lights: [{ x, y, r, a }] (lanternas da cena). */
    drawFront(c, camX, focus, lights) {
      const w = this.w, h = this.h, k = this.k, L = this.light, t = this.t;
      if (!w) return;
      const vl = camX - w / k / 2 - 40, vr = camX + w / k / 2 + 40, sx = wx => (wx - camX) * k + w / 2, rain = this.weather === 'rain';
      this._layer(c, 'front', 1.25, H0 - 80, 80, camX, FW.front);
      // a estrada é aberta (como a praça): de noite escurece bem, mas as tochas dos portões e as lanternas recortam o escuro
      const dark = (L.night * 0.62 + (rain ? 0.1 : 0)) * (1 - this.wx.flash * 0.8);
      const dl = camX - w / k * 0.85 - 170, dr = camX + w / k * 0.85 + 170, litR = Math.max(L.night, L.dusk * 0.8);
      if (this.dark.begin(w, h, (this.wx.pal || SKYPAL('campos')).night, dark, 0.3, camX * k)) {     // cor da noite misturada como o céu (antes pulava na divisa)
        for (const G of this.gates) if (G.x > dl - 200 && G.x < dr + 200) for (const [tx, ty] of GATE_TORCH) this.dark.hole(sx(G.x + (G.flip ? -tx : tx)), (BASE + 30 + ty) * k, 170 * k, 0.9, 0.55);
        for (const l of lights || []) if (l.x > dl && l.x < dr) this.dark.hole(sx(l.x), l.y * k, l.r * k, l.a, 0.4);
        if (this.cross.x > dl - 200 && this.cross.x < dr + 200) this.dark.hole(sx(this.cross.x + CROSS_LAMP[0]), (BASE + 4 + CROSS_LAMP[1]) * k, 160 * k, 0.85, 0.5);   // a lanterna da placa
        const lit = Math.max(L.night, L.dusk); if (lit > 0.2 && R.CaveArt) for (const cv of this.caves) if (cv.x > dl - 200 && cv.x < dr + 200) for (const [tx, ty] of R.CaveArt.MOUTH_TORCH) this.dark.hole(sx(cv.x + tx), (BASE + ty - 8) * k, 150 * k, 0.85 * lit, 0.55);
        if (litR > 0.2) for (const p of this._skyLights(camX)) this.dark.hole(sx(p.x), p.y * k, 22 * k, 0.5 * litR, 0);   // furo pequeno: só a janela; maior que isso clareava o corpo de quem passava na frente
        if (focus) this.dark.hole(sx(focus.x), (focus.y - 60) * k, 150 * k, 0.35);
        this.dark.draw(c);
      }
      if (L.dusk > 0.05) { c.fillStyle = `rgba(255,${L.dawn > L.dusk * 0.9 ? 150 : 118},70,${(L.dusk * 0.1).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      if (rain) { c.fillStyle = 'rgba(30,46,52,.14)'; c.fillRect(0, 0, w, h); }
      this.batSky.draw(c, k);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); c.globalCompositeOperation = 'lighter';
      const glow = (img, x, y, r, a) => { if (a <= 0.01 || x + r < vl || x - r > vr) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
      for (const G of this.gates) for (const [tx, ty] of GATE_TORCH) glow(this.glow, G.x + (G.flip ? -tx : tx), BASE + 30 + ty - 6, 40 + Math.sin(t * 11 + tx) * 4, 0.35 + Math.max(L.night, L.dusk) * 0.5);
      for (const l of lights || []) glow(this.glow, l.x, l.y, l.r * 0.3, 0.25 + L.night * 0.5);
      glow(this.glow, this.cross.x + CROSS_LAMP[0], BASE + 4 + CROSS_LAMP[1] + 4, 30 + Math.sin(t * 9) * 3, Math.max(L.night, L.dusk) * 0.6);
      if (R.CaveArt && Math.max(L.night, L.dusk) > 0.2) for (const cv of this.caves) for (const [tx, ty] of R.CaveArt.MOUTH_TORCH) glow(this.glow, cv.x + tx, BASE + ty - 8, 34 + Math.sin(t * 11 + tx) * 3, 0.3 + Math.max(L.night, L.dusk) * 0.45);
      const here = Game.biomeAt(this.L, camX);
      // vagalumes no bosque à noite; poeira dourada no ermo de dia; flocos finos na serra
      if (here === 'bosque' && L.night > 0.2) for (let i = 0; i < 18; i++) { const bx = Math.floor(vl / 300) * 300 + i * 70, x = bx + Math.sin(t * 0.5 + i) * 40, y = 300 + ((i * 53) % 150) + Math.sin(t * 0.8 + i * 1.3) * 20; glow(this.glowF, x, y, 9, L.night * (0.5 + Math.sin(t * 3 + i * 3) * 0.5)); }
      if (here === 'ermo' && L.day > 0.4) for (let i = 0; i < 12; i++) { const x = vl + ((i * 173 + t * 40) % (vr - vl)), y = 300 + ((i * 61) % 150) + Math.sin(t + i) * 10; glow(this.glow, x, y, 5, 0.25 * L.day); }
      if (here === 'serra' && !rain) for (let i = 0; i < 16; i++) { const x = vl + ((i * 131 + t * 18) % (vr - vl)), y = ((i * 97 + t * 30) % 520); glow(this.glowW, x, y, 4, 0.5); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.restore();
      this.wx.drawFront(c, w, h, BASE * k, k);
    }
    /** O que está sob um ponto do mundo (clique/toque): um dos portões ou a boca de um covil. */
    placeAt(wx, wy) {
      for (const G of this.gates) if (Math.abs(wx - G.x) < 90 && wy > BASE - 340 && wy < BASE + 60) return G;
      if (Math.abs(wx - (this.cross.x + CROSS_POST + 20)) < 110 && wy > BASE - 250 && wy < BASE + 30) return { id: 'cross', x: this.cross.x };
      for (const cv of this.caves) if (Math.abs(wx - cv.x) < 110 && wy > BASE - 200 && wy < BASE + 40) return { id: 'cave', cave: cv, x: cv.x };
      for (const rg of this.regions) if (wx > rg.x - 80 && wx < rg.x + 190 && wy > BASE - 190 && wy < BASE + 40) return { id: 'region', rg, x: rg.x };
      return null;
    }
  }
  // nome curto da cidade (marcos de pedra, placas e o HUD da estrada)
  const SHORT = { porto: 'Porto', gorkhal: 'Gorkhal', sylvaneth: 'Sylvaneth', kharzum: 'Kharzum' };
  Road.short = id => SHORT[id] || (D.cities[id] ? D.cities[id].name : id);
  Road.BAND_PX = 8;      // largura de cada faixa das rampas entre terras, em px de tela (ver _layer)
  // toon: as primitivas do traço dos bichos, para as montarias (src/render/mount.js) saírem do mesmo desenhista
  Object.assign(Road, { H0, BASE, WALK, NPC_Y, ROAD_T, ROAD_B, CH, PROPS, drawAnimal, drawCart, drawBat, BatSky, toon: { leg, eye, hide, ear, poly, ink, strokes, sh, mixc, INK, OL } });
  R.Road = Road;
})(typeof window !== 'undefined' ? window : globalThis);
