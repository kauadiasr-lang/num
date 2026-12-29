/* O Céu — desenho do lugar (a regra é src/game/heaven.js, a cena é src/scenes/heaven.js). É o quadro "ceu" do esboço aprovado
 * (docs/VIGILIA4.md): aurora parada, cidadela ao fundo, ilhas quebradas, nuvens de contorno e a ponte de mármore.
 * Tudo aqui tem degradê e borrão, caros por quadro: cada plano é pintado UMA vez numa tela e depois só carimbado, cada um andando
 * num passo diferente da câmera. A mesma tinta serve à luta no Céu (R.HeavenArt.arena, chamada por src/render/arena.js). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, A = R.AngelArt, { P, fs2, clipped, lin, rad, light, feather, GOLD } = A, INK = R.INK || '#1a120c', TAU = 6.283185;
  // U: unidades do jogo por unidade do esboço. BACK/FRONT: a beira de trás e a da frente do piso, em unidades do esboço (750 de altura)
  const H0 = 540, U = 0.72, SH = H0 / U, BACK = 588, FRONT = 654, WALK = 455, SKY = ['#1c2458', '#3c5aa0', '#92a8dc', '#f3c6b0', '#ffdfae', '#fff0d0'], AT = [0, 0.3, 0.55, 0.72, 0.86, 1];
  const rngOf = seed => { const s = AoB.makeRng(seed); return () => s.next(); };

  // ---------- tinta ----------
  function sky(c, W, H, seed = 11) {
    const rnd = rngOf(seed); c.fillStyle = lin(c, 0, 0, 0, H, AT.map((a, i) => [a, SKY[i]])); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const y = rnd() * H * 0.28; c.fillStyle = `rgba(255,250,235,${((1 - y / (H * 0.28)) * (0.3 + rnd() * 0.6)).toFixed(3)})`; c.beginPath(); c.arc(rnd() * W, y, rnd() * 1.4 + 0.3, 0, TAU); c.fill(); }
    light(c, W / 2, H * 0.475, H * 0.58, '255,214,160', 0.42);
    c.save(); c.filter = 'blur(10px)'; c.translate(W / 2, H * 0.46);
    for (const [a, w] of [[-2.75, 46], [-2.3, 24], [-1.9, 60], [-1.3, 34], [-0.9, 55], [-0.45, 28]]) { c.save(); c.rotate(a); c.fillStyle = 'rgba(255,244,214,.13)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.75, -w); c.lineTo(W * 0.75, w); c.fill(); c.restore(); }
    c.restore();
  }
  /** Uma nuvem de contorno. A semente é dela: carimbada na emenda do azulejo (tw de distância), sai igual dos dois lados. */
  function cloud(c, x, y, w, h, top, bot, o = {}) {
    const rnd = rngOf(o.seed || 3), n = Math.max(5, Math.round(w / (h * 0.42))), circ = [];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, hump = Math.sin(u * Math.PI); circ.push([x - w / 2 + u * w + (rnd() - 0.5) * h * 0.25, y - hump * h * 0.4 - rnd() * h * 0.16, h * (0.2 + hump * 0.26 + rnd() * 0.12)]); }
    const p = new Path2D(); for (const [a, b, r] of circ) { p.moveTo(a + r, b); p.arc(a, b, r, 0, TAU); } p.roundRect(x - w / 2 + h * 0.02, y - h * 0.3, w - h * 0.04, h * 0.46, h * 0.23);
    if (o.ink) { c.lineWidth = 3; c.strokeStyle = o.ink; c.stroke(p); }
    c.fillStyle = bot; c.fill(p);
    clipped(c, p, () => {
      c.filter = 'blur(6px)'; for (const [a, b, r] of circ) { c.fillStyle = top; c.beginPath(); c.arc(a - r * 0.1, b - r * 0.22, r * 0.86, 0, TAU); c.fill(); }
      c.filter = 'blur(2px)'; c.strokeStyle = o.hi || 'rgba(255,255,255,.7)'; c.lineWidth = 3; for (const [a, b, r] of circ) { c.beginPath(); c.arc(a, b, r - 3, -2.5, -0.9); c.stroke(); }
      c.filter = 'none';
    });
  }
  const row = (c, tw, list, top, bot, o) => list.forEach(([x, y, w, h], i) => { for (const d of [-tw, 0, tw]) if (x + d + w * 0.7 > 0 && x + d - w * 0.7 < tw) cloud(c, x + d, y, w, h, top, bot, Object.assign({ seed: 31 + i * 7 }, o)); });
  const TW = 1500;
  const farClouds = c => row(c, TW, [[110, 430, 360, 80], [480, 470, 420, 90], [890, 440, 400, 86], [1280, 462, 420, 80]], '#d9c4e0', '#a596c8', { hi: 'rgba(255,232,214,.7)' });
  const midClouds = c => row(c, TW, [[60, 566, 460, 118], [430, 588, 420, 96], [800, 572, 480, 114], [1190, 566, 470, 112]], '#b9a6d0', '#8a7cae', { hi: 'rgba(255,226,206,.8)' });
  const nearClouds = c => row(c, TW, [[120, 754, 340, 78], [400, 762, 300, 62], [670, 757, 360, 74], [950, 764, 320, 64], [1260, 755, 380, 78]], '#fffaf4', '#cdbbd8', { ink: 'rgba(92,72,128,.6)', seed: 0 });

  function citadel(c, cx, base) {
    const INKF = '#6b5a86', WALL = '#f4e6da', WSH = '#c9b4cf', G = '#eec472', GS = '#c48f58';
    const rock = P(`M${cx - 250},${base} L${cx + 250},${base} L${cx + 205},${base + 30} L${cx + 150},${base + 36} L${cx + 110},${base + 82} L${cx + 56},${base + 66} L${cx + 16},${base + 128} L${cx - 30},${base + 76} L${cx - 96},${base + 92} L${cx - 130},${base + 40} L${cx - 212},${base + 30} Z`);
    fs2(c, rock, lin(c, 0, base, 0, base + 120, [[0, '#a68fb6'], [1, '#d9b8bc']]), 1.6, INKF);
    clipped(c, rock, () => { c.fillStyle = 'rgba(90,70,130,.28)'; for (const dx of [-180, -70, 40, 150]) c.fill(P(`M${cx + dx},${base} L${cx + dx + 46},${base} L${cx + dx + 8},${base + 130} Z`)); });
    const win = (x, y, w, h) => fs2(c, P(`M${x - w / 2},${y} L${x - w / 2},${y - h} A${w / 2},${w / 2} 0 0 1 ${x + w / 2},${y - h} L${x + w / 2},${y} Z`), '#ffd994', 1, INKF);
    const tower = (x, w, h, cap) => {
      const b = P(); b.rect(x - w / 2, base - h, w, h); fs2(c, b, WALL, 1.6, INKF); c.fillStyle = WSH; c.fillRect(x - w / 2, base - h, w * 0.34, h);
      const rim = P(); rim.rect(x - w / 2 - 4, base - h - 7, w + 8, 9); fs2(c, rim, G, 1.4, INKF);
      if (cap === 'dome') {
        const d = P(`M${x - w / 2},${base - h - 7} C${x - w / 2 - 4},${base - h - w * 0.8} ${x - 4},${base - h - w * 0.86} ${x},${base - h - w * 1.1} C${x + 4},${base - h - w * 0.86} ${x + w / 2 + 4},${base - h - w * 0.8} ${x + w / 2},${base - h - 7} Z`); fs2(c, d, G, 1.6, INKF);
        clipped(c, d, () => { c.fillStyle = GS; c.fillRect(x - w, base - h - w * 2, w * 0.8, w * 2); c.fillStyle = '#fff0c0'; c.fillRect(x + w * 0.16, base - h - w * 2, 4, w * 2); });
        c.beginPath(); c.moveTo(x, base - h - w * 1.1); c.lineTo(x, base - h - w * 1.5); c.lineWidth = 2; c.strokeStyle = INKF; c.stroke(); light(c, x, base - h - w * 1.5, 7, '255,240,190', 0.6);
      } else {
        const s = P(`M${x - w / 2 - 2},${base - h - 7} L${x},${base - h - w * 2.2} L${x + w / 2 + 2},${base - h - 7} Z`); fs2(c, s, '#9fb6e0', 1.6, INKF);
        clipped(c, s, () => { c.fillStyle = '#7f94c6'; c.fillRect(x - w, base - h - w * 3, w, w * 3); }); light(c, x, base - h - w * 2.2, 7, '255,240,190', 0.6);
      }
      for (let yy = base - h + 30; yy < base - 14; yy += 34) win(x + w * 0.08, yy, w * 0.22, 10);
    };
    tower(cx - 196, 36, 78, 'spire'); tower(cx + 198, 40, 92, 'dome'); tower(cx - 146, 50, 120, 'dome'); tower(cx + 148, 34, 150, 'spire'); tower(cx - 96, 30, 176, 'spire'); tower(cx + 100, 52, 116, 'dome');
    facade(c, cx, base, INKF, true); light(c, cx, base - 60, 90, '255,230,160', 0.22);
  }
  /** A fachada com o portão em arco: a da cidadela ao longe e, maior e com a tinta escura, a do fim da passagem. */
  function facade(c, cx, base, ink, open) {
    const WALL = '#f4e6da', WSH = '#c9b4cf', G = '#eec472', nave = P(`M${cx - 74},${base} L${cx - 74},${base - 128} A74,74 0 0 1 ${cx + 74},${base - 128} L${cx + 74},${base} Z`); fs2(c, nave, WALL, 2, ink); clipped(c, nave, () => { c.fillStyle = WSH; c.fillRect(cx - 74, base - 220, 30, 220); });
    c.lineWidth = 7; c.strokeStyle = G; c.beginPath(); c.arc(cx, base - 128, 66, Math.PI, 0); c.stroke();
    const door = P(`M${cx - 40},${base} L${cx - 40},${base - 90} A40,40 0 0 1 ${cx + 40},${base - 90} L${cx + 40},${base} Z`);
    fs2(c, door, open ? rad(c, cx, base - 56, 90, [[0, '#ffffff'], [0.45, '#fff0b8'], [1, '#f4b85a']]) : lin(c, cx - 40, 0, cx + 40, 0, [[0, '#a8742c'], [0.49, '#e9bb5c'], [0.51, '#a8742c'], [1, '#e2b050']]), 2.2, ink);
    c.lineWidth = 2; c.strokeStyle = open ? 'rgba(180,120,60,.55)' : 'rgba(70,40,14,.6)'; for (const dx of open ? [-24, -12, 0, 12, 24] : [-30, -20, -10, 0, 10, 20, 30]) { c.beginPath(); c.moveTo(cx + dx, base); c.lineTo(cx + dx, base - 90 - Math.sqrt(1600 - dx * dx)); c.stroke(); }
    if (!open) { for (const y of [30, 72]) { c.beginPath(); c.moveTo(cx - 40, base - y); c.lineTo(cx + 40, base - y); c.stroke(); } for (const m of [-1, 1]) { c.beginPath(); c.arc(cx + m * 7, base - 48, 4, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#fff0c0'; c.stroke(); } }
    const rose = P(); rose.arc(cx, base - 160, 17, 0, TAU); fs2(c, rose, open ? '#8fd0f2' : '#6c86b4', 2, ink); c.lineWidth = 1.2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(cx, base - 160); c.lineTo(cx + Math.cos(i * TAU / 8) * 17, base - 160 + Math.sin(i * TAU / 8) * 17); c.stroke(); }
  }
  function isle(c, x, y, s) {                              // ilhota com arco quebrado e um fio de luz caindo
    const I = '#76648e'; c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = lin(c, 0, 0, 0, 200, [[0, 'rgba(255,240,200,.75)'], [1, 'rgba(255,240,200,0)']]); c.fillRect(24, 4, 9, 200); c.fillRect(38, 4, 3, 150);
    fs2(c, P('M-80,0 L80,0 L58,20 L38,22 L20,58 L0,40 L-24,64 L-40,28 L-66,18 Z'), '#b09abb', 1.8, I); c.fillStyle = 'rgba(90,70,130,.3)'; c.fill(P('M-60,0 L-26,0 L-30,50 Z')); c.fill(P('M18,0 L40,0 L22,54 Z'));
    fs2(c, P('M-86,-8 L86,-8 L82,2 L-82,2 Z'), '#f1e4da', 1.8, I);
    for (const [px, h] of [[-58, 74], [-20, 74], [44, 40]]) { fs2(c, P(`M${px - 8},-8 L${px - 8},${-8 - h} L${px + 8},${-8 - h} L${px + 8},-8 Z`), '#f4e8dc', 1.8, I); c.fillStyle = '#c9b4cf'; c.fillRect(px - 7, -7 - h, 5, h - 2); }
    fs2(c, P('M-68,-82 C-64,-118 -14,-118 -10,-82 L-20,-82 C-24,-102 -54,-102 -58,-82 Z'), '#f4e8dc', 1.8, I); fs2(c, P('M36,-48 L52,-48 L48,-56 L42,-52 Z'), '#f4e8dc', 1.6, I);
    c.restore();
  }
  function column(c, x, top, bottom, w, broken) {
    const M = lin(c, x - w / 2, 0, x + w / 2, 0, [[0, '#a99cc0'], [0.45, '#efe7ea'], [0.75, '#fffaf2'], [1, '#d5c6d4']]), l = x - w / 2, r = x + w / 2;
    const sh = broken ? P(`M${l},${bottom} L${l},${top + 26} L${x - w * 0.2},${top + 6} L${x},${top + 30} L${x + w * 0.22},${top} L${r},${top + 20} L${r},${bottom} Z`) : P(`M${l},${bottom} L${l},${top} L${r},${top} L${r},${bottom} Z`);
    fs2(c, sh, M, 2.6); clipped(c, sh, () => { c.fillStyle = 'rgba(110,90,140,.28)'; for (const d of [-0.28, 0, 0.28]) c.fillRect(x + w * d - 2.5, top, 5, bottom - top); });
    if (!broken) {
      fs2(c, P(`M${l - 14},${top - 14} L${r + 14},${top - 14} L${r + 6},${top + 8} L${l - 6},${top + 8} Z`), '#f6efe4', 2.6); fs2(c, P(`M${l - 16},${top - 26} L${r + 16},${top - 26} L${r + 16},${top - 14} L${l - 16},${top - 14} Z`), GOLD, 2.4);
      for (const m of [-1, 1]) { c.beginPath(); c.arc(x + m * (w / 2 + 2), top + 2, 7, 0, TAU); c.fillStyle = GOLD; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    }
    fs2(c, P(`M${l - 10},${bottom} L${r + 10},${bottom} L${r + 4},${bottom - 18} L${l - 4},${bottom - 18} Z`), '#e9ddd6', 2.4);
  }
  // o piso da ponte. Emenda sem costura em WT (balaústre a cada 46, pilar e arco a cada 276): por isso as juntas são tijolo, e não fuga para um ponto
  const WT = 1104;
  function walkway(c, W, H, back = BACK, front = FRONT, fillArch = null) {
    for (let x = 23; x < W + 20; x += 46) fs2(c, P(`M${x - 5},${back} C${x - 12},${back - 12} ${x - 3},${back - 18} ${x - 4},${back - 30} L${x + 4},${back - 30} C${x + 3},${back - 18} ${x + 12},${back - 12} ${x + 5},${back} Z`), '#eadfdc', 1.6, '#4a3a52');
    fs2(c, P(`M-6,${back - 38} L${W + 6},${back - 38} L${W + 6},${back - 29} L-6,${back - 29} Z`), '#fbf4ea', 1.8, '#4a3a52');
    for (let x = 0; x <= W + 20; x += 276) { fs2(c, P(`M${x - 11},${back} L${x - 11},${back - 44} L${x + 11},${back - 44} L${x + 11},${back} Z`), '#f4ebe2', 1.8); const k = P(); k.arc(x, back - 52, 8, 0, TAU); fs2(c, k, GOLD, 1.8); }
    const h = front - back, top = P(); top.rect(-4, back, W + 8, h); c.fillStyle = lin(c, 0, back, 0, front, [[0, '#d9cbd8'], [0.4, '#f1e8e0'], [1, '#fdf6ea']]); c.fill(top);
    c.strokeStyle = 'rgba(120,96,140,.42)'; c.lineWidth = 1.6; const ys = [0, 0.24, 0.56, 1].map(v => back + v * h);
    for (let i = 0; i < 3; i++) { const st = [69, 92, 138][i]; c.beginPath(); for (let x = (i % 2) * st / 2; x <= W; x += st) { c.moveTo(x, ys[i]); c.lineTo(x, ys[i + 1]); } if (i) { c.moveTo(0, ys[i]); c.lineTo(W, ys[i]); } c.stroke(); }
    c.fillStyle = 'rgba(240,189,72,.55)'; c.fillRect(0, back + h * 0.62, W, 7); c.fillStyle = 'rgba(255,250,225,.6)'; c.fillRect(0, back + h * 0.62, W, 2);
    c.lineWidth = 2.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(-4, back); c.lineTo(W + 4, back); c.stroke();
    // corpo da ponte com arcos abertos para o céu
    if (fillArch) { c.fillStyle = fillArch; c.fillRect(-4, front, W + 8, H - front + 4); }
    const body = new Path2D(); body.rect(-10, front, W + 20, H - front + 40);
    for (let x = 138; x < W + 100; x += 276) { body.moveTo(x - 98, H + 60); body.lineTo(x - 98, front + 124); body.arc(x, front + 124, 98, Math.PI, 0); body.lineTo(x + 98, H + 60); body.closePath(); }
    c.fillStyle = lin(c, 0, front, 0, H + 40, [[0, '#e6d8d6'], [1, '#a897ba']]); c.fill(body, 'evenodd'); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(body);
    for (let x = 138; x < W + 100; x += 276) { c.lineWidth = 9; c.strokeStyle = '#f7efe4'; c.beginPath(); c.arc(x, front + 124, 105, Math.PI, 0); c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#4a3a52'; c.beginPath(); c.arc(x, front + 124, 110, Math.PI, 0); c.stroke(); }
    c.fillStyle = '#fbf4e8'; c.fillRect(-4, front, W + 8, 15); c.fillStyle = GOLD; c.fillRect(-4, front + 16, W + 8, 7); c.fillStyle = INK; c.fillRect(-4, front - 1.2, W + 8, 2.4); c.fillRect(-4, front + 14.4, W + 8, 2); c.fillRect(-4, front + 23, W + 8, 2);
  }
  const speck = P('M0,0 C-6,-10 -18,-12 -30,-6 C-22,-6 -20,-3 -24,0 C-17,-1 -15,2 -17,5 C-10,2 -6,4 -3,8 L-5,24 L5,24 L3,8 C6,4 10,2 17,5 C15,2 17,-1 24,0 C20,-3 22,-6 30,-6 C18,-12 6,-10 0,0 Z');   // anjo ao longe

  // ---------- carimbos soltos (penas, brilho, halo caído) ----------
  let S = {};
  function loose(name, w, h, f) { if (S[name]) return S[name]; const d = 2, cv = AoB.canvas(w * d, h * d), x = cv.getContext('2d'); x.scale(d, d); x.translate(w / 2, h / 2); f(x); return (S[name] = { cv, w, h }); }
  const plume = () => loose('pena', 34, 14, c => feather(c, -14, 0, 0, 26, 4.4, '#ffffff', '#cdd6f4', 0.9));
  const mote = () => loose('luz', 16, 16, c => light(c, 0, 0, 8, '255,236,170', 0.95));
  const fallen = () => loose('halo', 150, 40, c => {      // o que fica de um anjo morto: o halo no chão e as penas em volta
    c.save(); c.scale(1, 0.34); c.lineWidth = 9; c.strokeStyle = INK; c.beginPath(); c.arc(4, 8, 21, 0.5, 5.9); c.stroke(); c.lineWidth = 5; c.strokeStyle = '#b98a34'; c.stroke(); c.restore();
    for (const [x, y, a, l] of [[-58, 4, 0.2, 26], [-40, 11, -0.35, 22], [-24, -3, 2.9, 24], [34, 9, 0.1, 26], [58, 2, 2.7, 24], [22, -6, -0.2, 20]]) feather(c, x, y, a, l, 4, '#f4efe6', '#a9a6c0', 1);
  });
  function drift(c, W, H, t, n, still) {                   // penas descendo devagar e luzes subindo: a vida do ar
    const f = plume(), m = mote();
    for (let i = 0; i < n; i++) {
      const s = 0.55 + (i * 37 % 10) / 14, sp = 0.022 + (i * 13 % 7) * 0.004, u = still ? (i * 0.137 + 0.2) % 1 : (i * 0.137 + t * sp) % 1, x = ((i * 0.618) % 1) * W + Math.sin(t * 0.7 + i * 2.1) * 26, y = -20 + u * (H * 0.92);
      c.save(); c.globalAlpha = 0.85 * Math.min(1, (1 - u) * 5); c.translate(x, y); c.rotate(Math.sin(t * 0.9 + i * 1.7) * 0.9 + i); c.scale(s, s); c.drawImage(f.cv, -f.w / 2, -f.h / 2, f.w, f.h); c.restore();
      const v = still ? (i * 0.271) % 1 : (i * 0.271 + t * sp * 0.8) % 1, r = 5 + (i % 4) * 2.4; c.globalAlpha = Math.sin(v * Math.PI) * 0.8; c.drawImage(m.cv, ((i * 0.413 + 0.1) % 1) * W + Math.sin(t * 0.5 + i) * 14 - r, H * 0.86 - v * H * 0.7 - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;
  }

  // ---------- a passagem andável ----------
  class Heaven {
    constructor() { this.W = Game().HEAVEN.W; this.t = 0; this.open = false; this.glow = 0; this.toll = 0; this.knock = 0; this.done = []; if (AoB.Gfx) AoB.Gfx.track(this); }
    gfxReset() { S = {}; if (this.w) this.resize(this.w, this.h, this.dpr); }
    /** Tela de um plano: wu × (y1−y0) em unidades do esboço, nunca acima da resolução da tela. */
    _cv(wu, y0, y1, f) { const s = Math.min(2, this.k * this.dpr) * U, cv = AoB.canvas(Math.max(1, wu * s), Math.max(1, (y1 - y0) * s)), x = cv.getContext('2d'); x.scale(cv.width / wu, cv.height / (y1 - y0)); x.translate(0, -y0); f(x); return { cv, tw: wu * U, y: y0 * U, h: (y1 - y0) * U }; }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr;
      const vw = w / this.k / U, n = Math.min(1, 1.2 / dpr), cv = AoB.canvas(Math.round(w * dpr * n), Math.round(h * dpr * n)), x = cv.getContext('2d'); x.scale(cv.width / vw, cv.height / SH); sky(x, vw, SH); this.sky = cv;    // o céu é todo macio: um pouco menos de resolução não se vê
      this.far = this._cv(TW, 340, 510, farClouds); this.mid = this._cv(TW, 436, 600, midClouds); this.nearC = this._cv(TW, 676, 750, nearClouds); this.bridge = this._cv(WT, BACK - 64, SH, c => walkway(c, WT, SH));
      this.cit = this._cv(580, 90, 550, c => { c.translate(290, 0); citadel(c, 0, 408); });
      this.isl = this._cv(220, 230, 580, c => isle(c, 110, 360, 1));
      this.col = this._cv(110, 150, BACK + 10, c => column(c, 55, 196, BACK + 4, 48, false)); this.brk = this._cv(110, 330, BACK + 10, c => column(c, 55, 380, BACK + 4, 46, true));
      const gate = open => this._cv(400, 100, BACK + 8, c => { if (open) light(c, 200, BACK - 170, 200, '255,232,170', 0.5); column(c, 34, 236, BACK + 4, 40, false); column(c, 366, 236, BACK + 4, 40, false); c.translate(200, BACK + 4); c.scale(2.05, 2.05); facade(c, 0, 0, INK, open); });
      this.gates = [gate(false), gate(true)];
      this.down = this._cv(240, 300, BACK + 8, c => { fs2(c, P('M10,378 C16,300 224,300 230,378 L200,378 C194,330 46,330 40,378 Z'), '#f4e8dc', 2.6); c.lineWidth = 5; c.strokeStyle = GOLD; c.stroke(P('M25,376 C32,314 208,314 215,376')); column(c, 30, 404, BACK + 4, 34, false); column(c, 210, 404, BACK + 4, 34, false); cloud(c, 120, BACK - 6, 150, 60, '#ffffff', '#cdbbd8', { ink: 'rgba(92,72,128,.6)', seed: 5 }); });
      // o Sino do Perdão: um arco baixo de mármore e o sino de ouro, que balança (view.toll) quando o herói pede perdão
      this.arch = this._cv(210, 392, BACK + 10, c => { column(c, 34, 476, BACK + 4, 30, false); column(c, 176, 476, BACK + 4, 30, false); fs2(c, P('M10,452 C40,398 170,398 200,452 L176,452 C150,424 60,424 34,452 Z'), '#f4e8dc', 2.4); c.lineWidth = 4; c.strokeStyle = GOLD; c.stroke(P('M24,448 C54,408 156,408 186,448')); fs2(c, P(`M66,${BACK + 6} L144,${BACK + 6} L136,${BACK - 12} L74,${BACK - 12} Z`), '#efe4dc', 2.2); });
      this.bellS = loose('sino', 84, 108, c => { const b = P('M-30,44 C-22,34 -24,-6 -14,-24 C-8,-34 8,-34 14,-24 C24,-6 22,34 30,44 Z'); fs2(c, P('M-6,-46 A7,7 0 1 1 6,-46 L5,-28 L-5,-28 Z'), '#c98f34', 2.2); fs2(c, b, lin(c, -30, 0, 30, 0, [[0, '#a8742c'], [0.35, '#f0bd48'], [0.6, '#ffe9a8'], [1, '#c98f34']]), 2.6); c.lineWidth = 2; c.strokeStyle = '#8a5a1e'; c.stroke(P('M-25,30 C-12,35 12,35 25,30 M-20,2 C-10,6 10,6 20,2')); const k = P(); k.arc(0, 48, 6, 0, TAU); fs2(c, k, '#c98f34', 2); });
      plume(); mote(); fallen(); loose('longe', 70, 50, c => { c.fillStyle = '#4c3f78'; c.fill(speck); c.beginPath(); c.arc(0, -8, 5, 0, TAU); c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#ffd45a'; c.beginPath(); c.ellipse(0, -17, 6, 2.2, 0, 0, TAU); c.stroke(); });
    }
    update(dt) { this.t += dt; this.toll = Math.max(0, this.toll - dt * 0.26); this.knock = Math.max(0, this.knock - dt); this.glow += ((this.open ? 1 : 0) - this.glow) * Math.min(1, dt * 2); }
    _row(c, o, cx, f, drift0) { const vw = this.w / this.k, tw = o.tw, off = ((cx * f + (drift0 || 0)) % tw + tw) % tw; AoB.stampRow(c, o.cv, 0, -off, vw, tw, o.y, o.h, this.k * this.dpr); }
    /** Fundo e ponte; o chamador desenha os corpos por cima e chama drawFront. cx: centro da câmera, em unidades do mundo. */
    drawBack(c, cx) {
      const w = this.w, h = this.h, k = this.k, vw = w / k, t = this.t, still = AoB.Settings.get('reduceMotion'), mid = (cx - this.W / 2), T = still ? 0 : t, G = Game().HEAVEN.GATE, p = Math.max(0, Math.min(1, (cx - vw / 2) / Math.max(1, this.W - vw))), q = p * p;
      c.drawImage(this.sky, 0, 0, w, h); c.save(); c.scale(k, k);
      this._row(c, this.far, cx, 0.1, T * 2.2);
      // a cidadela cresce com a caminhada e termina atrás do portão: de perto, o portão é o dela
      for (const [d, y, s] of [[-430, 0, 0.62], [440, -26, 0.5], [-820, 16, 0.7], [860, 6, 0.64], [1500, -10, 0.55]]) { const o = this.isl, x = vw / 2 + d - mid * 0.1; c.drawImage(o.cv, x - o.tw * s / 2, 260 + y - (360 * U - o.y) * s, o.tw * s, o.h * s); }
      const b = this.cit, cs = 0.9 + 0.22 * q, bx = vw / 2 + (G - this.W + vw / 2) * q, by = 294 + 30 * q; c.drawImage(b.cv, bx - b.tw * cs / 2, by - (408 * U - b.y) * cs, b.tw * cs, b.h * cs);
      const L = loose('longe', 70, 50), M = mote();
      for (let i = 0; i < 5; i++) { const s = 0.4 + (i % 3) * 0.14, x = ((i * 0.23 + 0.06) * vw * 1.3 + T * (7 + i * 2) - mid * 0.07) % (vw + 80) - 40, y = 120 + (i * 53 % 90) + Math.sin(T * 0.8 + i * 2) * 7, fl = 0.72 + Math.abs(Math.sin(T * 3.1 + i)) * 0.28; c.drawImage(L.cv, x < -40 ? x + vw + 80 : x, y, L.w * s, L.h * s * fl); }
      c.globalAlpha = 0.5 + Math.sin(T * 1.6) * 0.16; c.drawImage(M.cv, bx - 90, by - 134, 180, 180); c.globalAlpha = 1;
      this._row(c, this.mid, cx, 0.34, T * 4);
      // a ponte e as colunas andam junto de quem caminha
      const vl = cx - vw / 2; c.save(); c.translate(-vl, 0);
      for (let i = Math.floor((vl - 100) / 397); i * 397 < vl + vw + 60; i++) { const x = i * 397 + 200; if (x < 380 || x > this.W - 640 || Math.abs(x - Game().HEAVEN.BELL) < 130) continue; const o = i % 3 === 1 ? this.brk : this.col; c.drawImage(o.cv, x - o.tw / 2, o.y, o.tw, o.h); }
      if (vl < 320) c.drawImage(this.down.cv, 150 - this.down.tw / 2, this.down.y, this.down.tw, this.down.h);
      const BX = Game().HEAVEN.BELL; if (vl < BX + 120 && vl + vw > BX - 120) {
        const a = this.arch, b = this.bellS, q = this.toll > 0 ? Math.sin((1 - this.toll) * 34) * 0.62 * this.toll : Math.sin(this.knock * 40) * 0.05 * (this.knock * 2); c.drawImage(a.cv, BX - a.tw / 2, a.y, a.tw, a.h);
        c.save(); c.translate(BX, 326); c.rotate(q); c.drawImage(b.cv, -b.w * 0.36, 0, b.w * 0.72, b.h * 0.72); c.restore();
        if (this.toll > 0) { const u = (1 - this.toll) * 2.2 % 1; c.globalAlpha = (1 - u) * 0.6 * Math.min(1, this.toll * 3); c.lineWidth = 3; c.strokeStyle = '#ffe9a8'; c.beginPath(); c.arc(BX, 372, 30 + u * 150, 0, TAU); c.stroke(); c.globalAlpha = 1; }
      }
      if (vl + vw > G - 200) { const a = this.gates[0], z = this.gates[1]; c.drawImage(a.cv, G - a.tw / 2, a.y, a.tw, a.h); if (this.glow > 0.01) { c.globalAlpha = Math.min(1, this.glow); c.drawImage(z.cv, G - z.tw / 2, z.y, z.tw, z.h); c.globalAlpha = 1; } }
      c.restore(); this._row(c, this.bridge, cx, 1);
      c.save(); c.translate(-vl, 0); if (this.glow > 0.05 && vl + vw > G - 300) { c.globalAlpha = 0.5 * this.glow; c.drawImage(M.cv, G - 190, WALK - 46, 380, 80); c.globalAlpha = 1; }
      const F = fallen(); for (const x of this.done) if (x > vl - 90 && x < vl + vw + 90) c.drawImage(F.cv, x - F.w / 2, WALK - F.h / 2 + 2, F.w, F.h);
      c.restore(); c.restore();
    }
    drawFront(c, cx) {
      const k = this.k, vw = this.w / k, still = AoB.Settings.get('reduceMotion'); c.save(); c.scale(k, k);
      drift(c, vw, H0, this.t, 12, still); this._row(c, this.nearC, cx, 1.18, still ? 0 : this.t * 5); c.restore();
    }
    /** Lugar clicado: 'exit', 'gate' ou null (coordenadas do mundo). */
    placeAt(x, y) { const G = Game().HEAVEN.GATE; if (Math.abs(x - 150) < 80 && y > 280 && y < 430) return 'exit'; if (Math.abs(x - Game().HEAVEN.BELL) < 80 && y > 290 && y < 430) return 'bell'; if (Math.abs(x - G) < 130 && y > 120 && y < 430) return 'gate'; return null; }
  }
  const Game = () => AoB.Game;

  // ---------- a mesma passagem como fundo de luta ----------
  // Cada camada só ocupa a tela onde tem tinta (medido no celular simulado: quatro telas inteiras transparentes, uma sobre a outra,
  // dobravam o tempo do quadro). As nuvens do fundo, que quase não andam, ficam no próprio céu.
  function arena(A0, x, w, h, gy) {
    const s = h / SH, W = w / s, back = (gy - h * 0.03) / s, front = (gy + h * 0.1) / s, dy = back - BACK;
    const on = (y0, y1, f, paint, x0 = 0, x1 = W) => { const c = A0._layer(Math.max(0, y0) * s, y1 * s, f, x0 * s, x1 * s); c.save(); c.scale(s, s); paint(c); c.restore(); };
    const wide = (c, f) => { c.translate((W - TW) / 2, dy); f(c); if (W > TW) for (const m of [-1, 1]) { c.save(); c.translate(m * TW, 0); f(c); c.restore(); } };
    x.save(); x.scale(s, s); sky(x, W, SH); wide(x, farClouds); x.restore();
    on(90 + dy, 550 + dy, 0.2, c => { c.translate(0, dy); citadel(c, W / 2, 408); }, W / 2 - 262, W / 2 + 262);
    for (const [fx, y, sc] of [[0.15, 360, 0.86], [0.86, 320, 0.68]]) on(y + dy - 128 * sc, y + dy + 205 * sc, 0.24, c => { c.translate(0, dy); isle(c, W * fx, y, sc); }, W * fx - 92 * sc, W * fx + 92 * sc);
    on(438 + dy, back + 2, 0.45, c => wide(c, midClouds));
    for (const [fx, top, cw] of [[0.045, 196, 46], [0.955, 170, 50]]) on(top + dy - 32, back - 30, 1, c => column(c, W * fx, top + dy, back + 4, cw, false), Math.max(0, W * fx - cw / 2 - 20), Math.min(W, W * fx + cw / 2 + 20));
    on(back - 64, SH, 1, c => { column(c, W * 0.045, 196 + dy, back + 4, 46, false); column(c, W * 0.955, 170 + dy, back + 4, 50, false); const m = (W / 2 - 138) % 276; c.translate(m - 276, 0); walkway(c, W + 552, SH, back, front, '#ffdfae'); c.translate(276 - m, 0);
      row(c, Math.max(W, 1200), [[W * 0.1, 772, 340, 78], [W * 0.36, 780, 320, 66], [W * 0.64, 774, 360, 78], [W * 0.92, 780, 340, 70]], '#fffaf4', '#cdbbd8', { ink: 'rgba(92,72,128,.6)' }); });
  }
  const live = (c, A0) => drift(c, A0.w, A0.groundY * 1.15, A0.t, 10, AoB.Settings.get('reduceMotion'));
  R.Heaven = Heaven; Object.assign(Heaven, { H0, WALK });
  R.HeavenArt = { sky, cloud, citadel, facade, isle, column, walkway, arena, live };
})(typeof window !== 'undefined' ? window : globalThis);
