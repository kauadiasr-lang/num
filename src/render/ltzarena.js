/* O Trono do Primeiro — a arena de MARLENIOLTZ I: o alto do Céu, onde o Coliseu aparece ao longe. src/render/arena.js chama daqui
 * (place 'trono') no lugar da pintura comum; câmera e passagem de um fundo para outro continuam lá. Usa as peças do Céu
 * (src/render/heaven.js: nuvem, coluna, piso de mármore), para ser o mesmo lugar da luta com os anjos.
 *
 * Regra do desenho: CÉU LIMPO. Muito ar, branco, azul e um pouco de ouro. Poucas peças: o mar de nuvens, o Coliseu pálido no horizonte,
 * o trono vazio no meio, um floco de nuvem para cada um dos quatro e o piso. Nada de plateia, braseiro, pedra voando nem cor pesada:
 * a primeira versão tinha tudo isso e não parecia o Céu.
 *
 * Três momentos (moodTo): 0 manhã; 1 o ouro da tarde, quando ele desce do trono; 2 eclipse, depois que ele volta da morte. São as
 * mesmas peças nos mesmos lugares: só a luz muda. Tudo é pintado uma vez; por quadro, só o halo de luz girando e as penas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, TAU = 6.283185;
  const lin = (c, x0, y0, x1, y1, st) => { const q = c.createLinearGradient(x0, y0, x1, y1); for (const [o, k] of st) q.addColorStop(o, k); return q; };
  const rad = (c, x, y, r0, r1, st) => { const q = c.createRadialGradient(x, y, r0, x, y, r1); for (const [o, k] of st) q.addColorStop(o, k); return q; };
  const P = d => new Path2D(d), path = (c, p, fill, lw, ink) => { c.fillStyle = fill; c.fill(p); if (lw) { c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(p); } };

  const MOODS = [
    { id: 'manha', sky: ['#3f78cf', '#69a2e8', '#a2caf5', '#d6eafc', '#fdf2dd', '#fffdf6'], glow: '255,234,176', cloud: ['#ffffff', '#c2d3f3'], far: ['#f4f8ff', '#bfd0f0'], ink: '#7b80ae', marble: '#f5f1f1', shade: '#c9c6e0', gold: '#e9b94b', goldD: '#b9822f', tint: null, ray: 0.3, sun: null },
    { id: 'ouro', sky: ['#5a66bc', '#8c8ed2', '#c7abd4', '#f5c8ae', '#ffe3a9', '#fff5d9'], glow: '255,203,116', cloud: ['#fff6e6', '#dcaec2'], far: ['#ffeada', '#cda4c6'], ink: '#7a5a8c', marble: '#f8ecdc', shade: '#d6afb6', gold: '#efb445', goldD: '#b4702a', tint: 'rgba(255,172,98,.13)', ray: 0.45, sun: null },
    { id: 'eclipse', sky: ['#130c36', '#2b1858', '#5c2468', '#a63c56', '#ea7a4c', '#ffc37e'], glow: '255,116,72', cloud: ['#c687b2', '#50306c'], far: ['#95609a', '#412860'], ink: '#2a1440', marble: '#d9c3d4', shade: '#8d6d9c', gold: '#ffbe62', goldD: '#a34a28', tint: 'rgba(92,30,112,.4)', ray: 0.7, sun: '#140a20' },
  ];
  const STOPS = [0, 0.2, 0.4, 0.56, 0.72, 0.9];
  // em unidades do esboço do Céu (750 de altura): o sol/halo fica atrás do trono
  const SH = 750, SUN_Y = 318;
  /** Onde os quatro ficam de pé (fração da altura da tela): os de fora mais altos, para não sumirem atrás de quem luta. */
  const SEATS = [0.47, 0.545, 0.545, 0.47], NUM = ['II', 'IV', 'V', 'G'];

  /** Pinta um plano em unidades do esboço: y0/y1 = a faixa que tem tinta (o resto nem ocupa memória). */
  function plane(A, h, y0, y1, f, paint) { const s = h / SH, c = A._layer(y0 * s, y1 * s, f); c.save(); c.scale(s, s); paint(c, A.w / s); c.restore(); }
  /** Nuvem no traço do jogo: duas cores chapadas (a de baixo é a sombra) e um brilho. Sem desfoque: a nuvem macia do Céu (filter blur)
   *  fazia este fundo custar quase 600 ms no celular lento, e ele é repintado no meio da luta quando o jogo baixa a resolução. */
  function cloud(c, x, y, w, ht, col, seed, ink) {
    const rnd = AoB.makeRng(seed || 3), n = Math.max(5, Math.round(w / (ht * 0.42))), circ = [];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, hump = Math.sin(u * Math.PI); circ.push([x - w / 2 + u * w + (rnd.next() - 0.5) * ht * 0.25, y - hump * ht * 0.4 - rnd.next() * ht * 0.16, ht * (0.2 + hump * 0.26 + rnd.next() * 0.12)]); }
    const p = new Path2D(); for (const [a, b, r] of circ) { p.moveTo(a + r, b); p.arc(a, b, r, 0, TAU); } p.rect(x - w / 2 + ht * 0.1, y - ht * 0.28, w - ht * 0.2, ht * 0.44);
    if (ink) { c.lineWidth = 3.4; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(p); }
    c.fillStyle = col[1]; c.fill(p); c.save(); c.clip(p);
    const top = new Path2D(); for (const [a, b, r] of circ) { const cx = a - r * 0.08, cy = b - r * 0.26; top.moveTo(cx + r * 0.9, cy); top.arc(cx, cy, r * 0.9, 0, TAU); } c.fillStyle = col[0]; c.fill(top);
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.lineCap = 'round'; for (const [a, b, r] of circ) { c.beginPath(); c.arc(a, b, r - 4, -2.4, -1.1); c.stroke(); }
    c.restore();
  }

  // ---------- passo 1: o céu ----------
  function sky(A, x, w, h, M) {
    A.audience = [];                                         // no Céu não há arquibancada cheia: quem assiste são os quatro
    const s = h / SH, W = w / s, cx = W / 2; x.save(); x.scale(s, s);
    x.fillStyle = lin(x, 0, 0, 0, 560, STOPS.map((o, i) => [o, M.sky[i]])); x.fillRect(0, 0, W, SH);
    x.fillStyle = rad(x, cx, SUN_Y, 0, 430, [[0, `rgba(${M.glow},.95)`], [0.2, `rgba(${M.glow},.5)`], [0.55, `rgba(${M.glow},.14)`], [1, `rgba(${M.glow},0)`]]); x.fillRect(0, 0, W, SH);
    if (M.sun) {                                             // o eclipse: o disco escuro com a coroa acesa
      const rnd = AoB.makeRng(41); for (let i = 0; i < 60; i++) { const px = rnd.next() * W, py = rnd.next() * 210; x.fillStyle = `rgba(255,246,230,${(0.25 + rnd.next() * 0.5).toFixed(2)})`; x.fillRect(px, py, 1.8, 1.8); }
      x.fillStyle = '#fff2d8'; x.beginPath(); x.arc(cx, SUN_Y, 122, 0, TAU); x.fill(); x.fillStyle = M.sun; x.beginPath(); x.arc(cx + 5, SUN_Y - 4, 117, 0, TAU); x.fill();
    }
    // fiapos de nuvem lá no alto, bem longe dos painéis de vida
    x.globalAlpha = 0.75; for (const [fx, y, cw, ch, seed] of [[0.29, 196, 190, 34, 5], [0.73, 168, 150, 28, 9], [0.06, 300, 240, 46, 13], [0.95, 286, 220, 44, 17]]) cloud(x, W * fx, y, cw, ch, M.far, seed); x.globalAlpha = 1;
    x.restore();
  }

  // ---------- passo 2: o Coliseu ao longe, pálido, com o meio aberto para o trono ----------
  function colosseum(A, _, w, h, M) {
    plane(A, h, 250, 520, 0.25, (c, W) => {
      const cx = W / 2, base = 478, BAY = 56;
      c.globalAlpha = 1;
      for (const side of [-1, 1]) {
        const from = 205, n = Math.ceil((cx - from) / BAY) + 2;
        for (let i = 0; i < n; i++) {
          const a = cx + side * (from + i * BAY), b = a + side * BAY, x0 = Math.min(a, b), ht = 74 + Math.min(1, i / 8) * 46, top = base - ht;
          const wall = new Path2D(); wall.rect(x0, top, BAY, ht); wall.moveTo(x0 + 11, base); wall.lineTo(x0 + 11, top + 40); wall.arc(x0 + BAY / 2, top + 40, BAY / 2 - 11, Math.PI, 0); wall.lineTo(x0 + BAY - 11, base); wall.closePath();
          c.fillStyle = M.marble; c.fill(wall, 'evenodd'); c.lineWidth = 1.5; c.strokeStyle = M.ink; c.stroke(wall);
          c.fillStyle = M.shade; c.fillRect(x0 + 2, top + 16, 7, ht - 16);
          path(c, P(`M${x0 - 3},${top} h${BAY + 6} v-9 h${-BAY - 6} Z`), M.marble, 1.5, M.ink); c.fillStyle = M.gold; c.fillRect(x0 - 3, top - 4, BAY + 6, 3);
        }
        // a torre que fecha a ponta de dentro, com a cúpula dourada
        const tx = cx + side * from;
        path(c, P(`M${tx - 19},${base} v-128 h38 v128 Z`), M.marble, 1.6, M.ink); c.fillStyle = M.shade; c.fillRect(tx - 17, base - 126, 11, 126);
        path(c, P(`M${tx - 23},${base - 128} h46 v-9 h-46 Z`), M.gold, 1.4, M.ink);
        path(c, P(`M${tx - 19},${base - 137} C${tx - 22},${base - 166} ${tx - 3},${base - 170} ${tx},${base - 186} C${tx + 3},${base - 170} ${tx + 22},${base - 166} ${tx + 19},${base - 137} Z`), M.gold, 1.6, M.ink);
        c.fillStyle = M.goldD; for (const y of [92, 58]) { c.beginPath(); c.arc(tx + 3, base - y, 6, Math.PI, 0); c.lineTo(tx + 9, base - y + 12); c.lineTo(tx - 3, base - y + 12); c.fill(); }
      }
      c.globalAlpha = 1;
      // a distância: um véu da cor do horizonte por cima, mais forte no pé
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = lin(c, 0, 290, 0, 480, [[0, `rgba(${M.glow},.04)`], [1, `rgba(${M.glow},.36)`]]); c.fillRect(0, 250, W, 270); c.globalCompositeOperation = 'source-over';
    });
  }

  // ---------- passo 3: o mar de nuvens ----------
  function clouds(A, _, w, h, M) {
    plane(A, h, 400, 620, 0.4, (c, W) => {
      const row = (y, cw, ch, col, step, off, seed) => { for (let i = 0, x = off; x < W + cw / 2; i++, x += step) cloud(c, x, y + ((i * 37) % 3) * 7, cw * (0.85 + ((i * 53) % 5) * 0.07), ch, col, seed + i * 7); };
      row(486, 230, 56, M.far, 176, 10, 31);
      row(528, 300, 78, M.cloud, 232, 90, 101);
      c.fillStyle = M.cloud[1]; c.fillRect(0, 524, W, 96);
      row(586, 260, 70, M.cloud, 214, 0, 201);
    });
  }

  // ---------- passo 4: o trono vazio ----------
  function throne(A, _, w, h, M) {
    plane(A, h, 180, 560, 0.55, (c, W) => {
      const ink = M.ink, x = W / 2, ring = 356;
      // o resplendor inteiro (na cabeça dele está quebrado)
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, l = i % 2 ? 86 : 108; path(c, P(`M${x + Math.cos(a - 0.085) * 66},${ring + Math.sin(a - 0.085) * 66} L${x + Math.cos(a) * l},${ring + Math.sin(a) * l} L${x + Math.cos(a + 0.085) * 66},${ring + Math.sin(a + 0.085) * 66} Z`), i % 2 ? M.goldD : M.gold, 1.8, ink); }
      c.beginPath(); c.arc(x, ring, 64, 0, TAU); c.lineWidth = 10; c.strokeStyle = ink; c.stroke(); c.lineWidth = 6; c.strokeStyle = M.gold; c.stroke();
      // duas asas de pedra branca saindo do encosto
      for (const m of [-1, 1]) [[150, 334, 17], [138, 372, 15], [118, 406, 13], [92, 434, 11]].forEach(([dx, y, t]) => path(c, P(`M${x + m * 36},${420} Q${x + m * dx * 0.5},${y - t * 1.6} ${x + m * dx},${y - t} Q${x + m * dx * 0.72},${y + t * 0.9} ${x + m * 38},${442} Z`), M.marble, 2, ink));
      // encosto, painel verde (a cor da mente dele) e a pedra
      path(c, P(`M${x - 46},468 L${x - 46},352 C${x - 46},320 ${x - 20},306 ${x},292 C${x + 20},306 ${x + 46},320 ${x + 46},352 L${x + 46},468 Z`), M.marble, 2.6, ink);
      c.lineWidth = 5; c.strokeStyle = M.gold; c.stroke(P(`M${x - 39},462 L${x - 39},354 C${x - 39},327 ${x - 16},314 ${x},302 C${x + 16},314 ${x + 39},327 ${x + 39},354 L${x + 39},462`));
      path(c, P(`M${x - 28},456 L${x - 28},362 C${x - 28},340 ${x - 12},330 ${x},322 C${x + 12},330 ${x + 28},340 ${x + 28},362 L${x + 28},456 Z`), lin(c, 0, 322, 0, 456, [[0, '#2f9a6e'], [1, '#1a6448']]), 2, ink);
      path(c, P(`M${x},336 l10,14 l-10,14 l-10,-14 Z`), '#8dffd0', 1.8, ink);
      // braços e assento
      for (const m of [-1, 1]) { path(c, P(`M${x + m * 36},468 v-44 h${m * 20} v44 Z`), M.marble, 2.2, ink); path(c, P(`M${x + m * 32},424 h${m * 28} v-9 h${m * -28} Z`), M.gold, 1.6, ink); c.beginPath(); c.arc(x + m * 46, 406, 9, 0, TAU); c.fillStyle = M.gold; c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke(); }
      path(c, P(`M${x - 36},468 v-26 h72 v26 Z`), M.shade, 2.2, ink); path(c, P(`M${x - 40},442 h80 v-10 h-80 Z`), M.marble, 2, ink);
      // três degraus
      [[62, 468], [86, 483], [110, 498]].forEach(([half, y]) => { path(c, P(`M${x - half},${y + 15} L${x - half + 6},${y} L${x + half - 6},${y} L${x + half},${y + 15} Z`), M.marble, 2, ink); c.fillStyle = M.gold; c.fillRect(x - half + 6, y + 1, half * 2 - 12, 3); });
      // o estrado assenta numa nuvem
      cloud(c, x, 540, 330, 68, M.cloud, 77);
    });
  }

  // ---------- passo 5: um floco de nuvem para cada um dos quatro ----------
  function seats(A, _, w, h, M) {
    plane(A, h, 290, 500, 0.78, (c, W) => {
      (R.Arena.DRAPES || [0.17, 0.39, 0.61, 0.83]).forEach((f, i) => {
        const x = f * W, y = SEATS[i] * SH;
        cloud(c, x, y + 26, 128, 44, M.cloud, 300 + i * 11, M.ink);      // contorno: sem ele o floco sumia no céu claro
        c.beginPath(); c.arc(x, y + 24, 15, 0, TAU); c.fillStyle = M.gold; c.fill(); c.lineWidth = 2.4; c.strokeStyle = M.ink; c.stroke();
        c.beginPath(); c.arc(x, y + 24, 11, 0, TAU); c.lineWidth = 1.2; c.strokeStyle = M.goldD; c.stroke();
        c.fillStyle = '#3a2410'; c.font = '800 14px Cinzel, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(NUM[i], x, y + 25);
      });
    });
  }

  // ---------- passo 6: o piso de mármore do Céu, com uma coluna em cada ponta ----------
  function floor(A, _, w, h, M) {
    const s = h / SH, back = A.groundY / s - SH * 0.03, front = A.groundY / s + SH * 0.1;
    plane(A, h, 160, SH, 1, (c, W) => {
      const H = R.HeavenArt, m = (W / 2 - 138) % 276;
      for (const [fx, top, cw] of [[0.035, 232, 40], [0.965, 232, 40]]) H.column(c, W * fx, top, back + 4, cw, false);
      c.translate(m - 276, 0); H.walkway(c, W + 552, SH, back, front, M.sky[4]); c.translate(276 - m, 0);
      for (const [fx, y, cw, ch, seed] of [[0.1, 772, 340, 78, 401], [0.36, 782, 320, 66, 408], [0.64, 776, 360, 78, 415], [0.9, 782, 340, 70, 422]]) cloud(c, W * fx, y, cw, ch, M.cloud, seed);
      if (M.tint) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = M.tint; c.fillRect(-20, 0, W + 40, SH + 40); c.globalCompositeOperation = 'source-over'; }
    });
  }

  // ---------- o que se mexe ----------
  const CV = new Map(); AoB.bus.on('gfx-reset', () => CV.clear());
  /** Raios de luz saindo de trás do trono: carimbados e girando devagar. */
  const rays = M => { let cv = CV.get(M.id); if (!cv) { cv = AoB.canvas(512, 512); const o = cv.getContext('2d'); o.translate(256, 256); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, d = i % 2 ? 0.055 : 0.1, l = i % 2 ? 200 : 254; o.fillStyle = rad(o, 0, 0, 40, l, [[0, `rgba(${M.glow},.6)`], [1, `rgba(${M.glow},0)`]]); o.beginPath(); o.moveTo(0, 0); o.lineTo(Math.cos(a - d) * l, Math.sin(a - d) * l); o.lineTo(Math.cos(a + d) * l, Math.sin(a + d) * l); o.fill(); } CV.set(M.id, cv); } return cv; };

  R.ThroneArt = {
    MOODS, SEATS, SKY_H: 0.8,
    STEPS: [sky, colosseum, clouds, throne, seats, floor],
    /** A luz do fundo em quem luta: vem de trás, do meio. */
    shade(A, x, out) { const M = MOODS[A.mood || 0], u = Math.max(-1, Math.min(1, (x / (A.w || 1) - 0.5) * 2)); out.dx = u * 0.7; out.a = 0.55; out.rx = -(u || 0.4); out.ry = -0.5; out.rgb = M.glow; out.k = M.sun ? 0.5 : 0.3; return out; },
    /** Entre o céu e o cenário: os raios. m = o momento deste fundo (na passagem os dois são desenhados). */
    back(c, A, m, pan) {
      const M = MOODS[m], s = A.h / SH, cv = rays(M), t = AoB.Settings.get('reduceMotion') ? 0 : A.t, q = 470 * s, a0 = c.globalAlpha;
      c.save(); c.globalAlpha = a0 * M.ray * (0.8 + Math.sin(t * 0.8) * 0.12); c.translate(A.w / 2 + pan * 0.9, SUN_Y * s); c.rotate(t * 0.025); c.drawImage(cv, -q, -q, q * 2, q * 2); c.restore();
    },
    /** Penas descendo e luzes subindo, como no resto do Céu. */
    live(c, A) { if (R.HeavenArt) R.HeavenArt.live(c, A); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
