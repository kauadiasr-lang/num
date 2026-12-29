/* Cenário da tela de título: o anfiteatro visto de dentro da arena ao entardecer, com o grande portão.
 * Carrega junto do núcleo (antes do resto do jogo), por isso não depende de nada além de AoB.canvas.
 * O que não se mexe é pintado UMA vez (paint); só fogo, estandartes, brasas e aves são desenhados por quadro, e nenhum
 * gradiente nasce dentro do laço (os brilhos são pintados uma vez e carimbados). */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const TAU = Math.PI * 2;

  // gerador próprio (mesmo cenário a cada visita e a cada redimensionamento)
  function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return `rgb(${A[0] + (B[0] - A[0]) * k | 0},${A[1] + (B[1] - A[1]) * k | 0},${A[2] + (B[2] - A[2]) * k | 0})`; };

  const sprites = {};
  /** Brilho redondo pintado uma vez por cor (depois é só drawImage). */
  function glow(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const cv = AoB.canvas(128, 128), c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.42)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return (sprites[rgb] = cv);
  }
  function stamp(c, rgb, x, y, r, a) { c.globalAlpha = a; c.drawImage(glow(rgb), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

  /** Onde cada coisa fica, em função da tela: o palco (portão e herói) à direita, o menu à esquerda. */
  function layout(w, h) {
    const phone = h < 460, cx = w * (phone ? 0.73 : 0.69), hz = h * 0.6, gw = Math.max(64, Math.min(w * 0.1, h * 0.19));
    return { w, h, phone, cx, hz, gw, gateTop: hz - h * 0.3, floorY: h * 0.9, heroH: h * (phone ? 0.6 : 0.5),
      braziers: [{ x: cx - gw * 2.15, y: h * 0.82, s: h / 620 }, { x: Math.min(w - gw * 0.55, cx + gw * 2.2), y: h * 0.86, s: h / 560 }],
      banners: [{ x: cx - gw * 1.12, y: hz - h * 0.27, w: gw * 0.4, h: h * 0.2 }, { x: cx + gw * 0.72, y: hz - h * 0.27, w: gw * 0.4, h: h * 0.2 }],
      sun: { x: cx - gw * 1.9, y: h * 0.3, r: Math.min(w, h) * 0.07 } };
  }

  function sky(c, L) {
    const { w, h, hz, sun } = L, rnd = lcg(7);
    let gr = c.createLinearGradient(0, 0, 0, hz);
    [[0, '#100d24'], [0.28, '#2a1c44'], [0.55, '#6d3050'], [0.78, '#c4623f'], [1, '#ffc873']].forEach(([p, col]) => gr.addColorStop(p, col));
    c.fillStyle = gr; c.fillRect(0, 0, w, hz + h * 0.08);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,240,215,${0.08 + rnd() * 0.4})`; const r = 0.5 + rnd() * 1.1; c.fillRect(rnd() * w, rnd() * rnd() * hz * 0.6, r, r); }
    // sol: halo largo, disco e um segundo halo curto
    c.globalCompositeOperation = 'lighter'; stamp(c, '255,160,90', sun.x, sun.y, sun.r * 7, 0.55); stamp(c, '255,214,140', sun.x, sun.y, sun.r * 2.6, 0.8); c.globalCompositeOperation = 'source-over';
    gr = c.createLinearGradient(0, sun.y - sun.r, 0, sun.y + sun.r); gr.addColorStop(0, '#fff6d8'); gr.addColorStop(1, '#ffc978'); c.fillStyle = gr; c.beginPath(); c.arc(sun.x, sun.y, sun.r, 0, TAU); c.fill();
    // nuvens em camadas finas: várias elipses transparentes somadas dão a borda macia
    const cloud = (x, y, rx, ry, col, a) => { for (let i = 0; i < 14; i++) { c.globalAlpha = a * (0.35 + rnd() * 0.65); c.fillStyle = col; c.beginPath(); c.ellipse(x + (rnd() - 0.5) * rx * 1.6, y + (rnd() - 0.5) * ry * 1.8, rx * (0.25 + rnd() * 0.6), ry * (0.4 + rnd() * 0.6), 0, 0, TAU); c.fill(); } c.globalAlpha = 1; };
    cloud(w * 0.2, h * 0.13, w * 0.2, h * 0.018, '#4a2c5c', 0.34); cloud(w * 0.78, h * 0.1, w * 0.18, h * 0.016, '#5a3360', 0.34);
    cloud(sun.x + w * 0.05, sun.y + sun.r * 0.45, w * 0.13, h * 0.008, '#8a3a4c', 0.4); cloud(w * 0.52, h * 0.22, w * 0.16, h * 0.012, '#ff9a68', 0.2);
    cloud(w * 0.9, h * 0.27, w * 0.14, h * 0.012, '#ffae74', 0.2);
    // serras ao longe, com um templo no alto
    const ridge = (base, amp, col, seed) => { const r = lcg(seed); c.fillStyle = col; c.beginPath(); c.moveTo(0, hz); let y = base; for (let x = 0; x <= w + 40; x += 40) { y += (r() - 0.5) * amp; y += (base - y) * 0.3; c.lineTo(x, y); } c.lineTo(w, hz); c.closePath(); c.fill(); };
    ridge(h * 0.39, h * 0.075, '#6a3552', 11); temple(c, w * 0.47, h * 0.398, h * 0.055, '#59293f'); ridge(h * 0.435, h * 0.05, '#46233c', 23);
  }
  function temple(c, x, y, s, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(x - s * 1.25, y - s * 0.95); c.lineTo(x, y - s * 1.45); c.lineTo(x + s * 1.25, y - s * 0.95); c.closePath(); c.fill();
    c.fillRect(x - s * 1.15, y - s * 0.95, s * 2.3, s * 0.14);
    for (let i = 0; i < 6; i++) c.fillRect(x - s * 1.05 + i * s * 0.4, y - s * 0.85, s * 0.13, s * 0.85);
    c.fillRect(x - s * 1.35, y, s * 2.7, s * 0.3);
  }

  /** A parede do anfiteatro: baixa ao fundo (no centro do palco) e alta nas bordas, em quatro faixas. */
  function wall(c, L) {
    const { w, h, hz, cx } = L, span = Math.max(cx, w - cx), rnd = lcg(41);
    const u = x => Math.min(1, Math.abs(x - cx) / span);
    const floorY = x => hz + h * 0.055 * u(x) * u(x);
    const wallH = x => h * (0.158 + 0.17 * Math.pow(u(x), 1.7));
    const Y = (x, f) => floorY(x) - wallH(x) * f;
    const quad = (x0, x1, f0, f1, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, Y(x0, f0)); c.lineTo(x1 + 0.7, Y(x1, f0)); c.lineTo(x1 + 0.7, Y(x1, f1)); c.lineTo(x0, Y(x0, f1)); c.closePath(); c.fill(); };
    const line = (x0, x1, f, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, Y(x0, f)); c.lineTo(x1, Y(x1, f)); c.stroke(); };
    const bays = [];
    for (const dir of [1, -1]) { let x = cx; while (dir > 0 ? x < w : x > 0) { const bw = w * (0.026 + 0.04 * u(x)); const nx = x + dir * bw; bays.push(dir > 0 ? [x, nx] : [nx, x]); x = nx; } }
    const tones = ['#e0ab80', '#b8644a', '#ecdcbc', '#7c4444', '#966072', '#d0903e', '#5e3a4e'];
    for (const [x0, x1] of bays) {
      const k = u((x0 + x1) / 2), far = 1 - k;          // perto = escuro e nítido; longe = claro e enevoado
      quad(x0, x1, 0, 0.2, mix('#3a2029', '#8d5446', far));                                   // muro do pódio
      quad(x0, x1, 0.2, 0.58, mix('#261420', '#63374a', far));                                // arquibancada
      for (let r = 0; r < 5; r++) {                                                            // degraus e público
        const f = 0.235 + r * 0.072; line(x0, x1, f - 0.026, `rgba(255,190,130,${0.07 + 0.08 * far})`, 1);
        const n = 3 + (rnd() * 3 | 0), rr = Math.max(0.9, wallH((x0 + x1) / 2) * 0.012);
        for (let i = 0; i < n; i++) { const px = x0 + rnd() * (x1 - x0); c.fillStyle = tones[rnd() * tones.length | 0]; c.globalAlpha = 0.35 + 0.4 * far; c.beginPath(); c.arc(px, Y(px, f + (rnd() - 0.5) * 0.02), rr, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
      }
      quad(x0, x1, 0.58, 0.9, mix('#4a2832', '#99604f', far));                                // galeria de arcos
      const ax0 = x0 + (x1 - x0) * 0.2, ax1 = x1 - (x1 - x0) * 0.2, am = (ax0 + ax1) / 2, ar = (ax1 - ax0) / 2, base = Y(am, 0.6), spring = Y(am, 0.76), ry = Math.min(ar, wallH(am) * 0.1);
      const lit = rnd() < 0.22;
      c.fillStyle = lit ? mix('#6a3220', '#c97a3e', far) : mix('#140a12', '#3a1e2c', far);
      c.beginPath(); c.moveTo(ax0, base); c.lineTo(ax0, spring); c.ellipse(am, spring, ar, ry, 0, Math.PI, 0); c.lineTo(ax1, base); c.closePath(); c.fill();
      c.strokeStyle = `rgba(255,200,140,${0.16 + 0.2 * far})`; c.lineWidth = 1; c.beginPath(); c.ellipse(am, spring, ar, ry, 0, Math.PI, 0); c.stroke();
      c.fillStyle = `rgba(255,205,150,${0.1 + 0.16 * far})`; c.fillRect(x0, Y(x0, 0.9), Math.max(1.5, (x1 - x0) * 0.07), Y(x0, 0.58) - Y(x0, 0.9));       // pilastra com luz
      quad(x0, x1, 0.9, 1, mix('#3a1d28', '#85503f', far));                                   // ático
      line(x0, x1, 1, `rgba(255,200,130,${0.45 + 0.35 * far})`, 1.6); line(x0, x1, 0.9, 'rgba(20,8,10,.55)', 2);
      line(x0, x1, 0.58, `rgba(255,200,130,${0.25 + 0.2 * far})`, 1.4); line(x0, x1, 0.2, `rgba(255,200,130,${0.4 + 0.25 * far})`, 2);
      line(x0, x1, 0.1, 'rgba(20,8,10,.35)', 1); c.strokeStyle = 'rgba(20,8,10,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, Y(x0, 0)); c.lineTo(x0, Y(x0, 0.2)); c.stroke();
      if (rnd() < 0.34) {                                                                       // mastro com flâmula no alto
        const top = Y(x0, 1), ph = wallH(x0) * 0.16;
        c.strokeStyle = '#2a121a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, top); c.lineTo(x0, top - ph); c.stroke();
        c.fillStyle = rnd() < 0.5 ? mix('#7a1f24', '#b4463a', far) : mix('#8a5a1e', '#d79a45', far);
        c.beginPath(); c.moveTo(x0, top - ph); c.lineTo(x0 + ph * 0.9, top - ph * 0.78); c.lineTo(x0, top - ph * 0.55); c.closePath(); c.fill();
      }
    }
    return floorY;
  }

  function gate(c, L) {
    const { cx, hz, gw, gateTop, h } = L, ow = gw * 1.02, base = hz + 2, spring = gateTop + gw * 0.72;
    const stone = (x, y, sw, sh, a, b) => { const gr = c.createLinearGradient(x, y, x + sw, y); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.fillRect(x, y, sw, sh); };
    // corpo do portal, mais alto que a arquibancada
    stone(cx - gw * 0.78, gateTop, gw * 1.56, base - gateTop, '#7d4a44', '#5c3238');
    c.strokeStyle = 'rgba(24,9,12,.4)'; c.lineWidth = 1; for (let y = gateTop + h * 0.028, i = 0; y < base; y += h * 0.028, i++) { c.beginPath(); c.moveTo(cx - gw * 0.78, y); c.lineTo(cx + gw * 0.78, y); c.stroke(); for (let x = cx - gw * 0.78 + (i % 2 ? gw * 0.13 : gw * 0.26); x < cx + gw * 0.78; x += gw * 0.26) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * 0.028); c.stroke(); } }
    // vão: a luz de dentro
    const arch = () => { c.beginPath(); c.moveTo(cx - ow / 2, base); c.lineTo(cx - ow / 2, spring); c.arc(cx, spring, ow / 2, Math.PI, 0); c.lineTo(cx + ow / 2, base); c.closePath(); };
    let gr = c.createRadialGradient(cx, base, 2, cx, base, (base - gateTop) * 1.05); gr.addColorStop(0, '#ffe3a0'); gr.addColorStop(0.4, '#e08a3e'); gr.addColorStop(1, '#3a1612'); c.fillStyle = gr; arch(); c.fill();
    // grade levantada
    c.save(); arch(); c.clip(); c.strokeStyle = '#1d0d0c'; c.lineWidth = Math.max(2, gw * 0.028);
    const bars = spring + (base - spring) * 0.12;
    for (let x = cx - ow / 2 + ow / 14; x < cx + ow / 2; x += ow / 7) { c.beginPath(); c.moveTo(x, gateTop); c.lineTo(x, bars); c.stroke(); c.fillStyle = '#1d0d0c'; c.beginPath(); c.moveTo(x - gw * 0.03, bars); c.lineTo(x, bars + gw * 0.08); c.lineTo(x + gw * 0.03, bars); c.fill(); }
    for (let y = spring - gw * 0.25; y < bars; y += gw * 0.2) { c.beginPath(); c.moveTo(cx - ow / 2, y); c.lineTo(cx + ow / 2, y); c.stroke(); }
    c.restore();
    // arco de pedras e a chave
    c.lineWidth = gw * 0.12; c.strokeStyle = '#94594a'; c.beginPath(); c.arc(cx, spring, ow / 2 + gw * 0.05, Math.PI, 0); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(30,10,12,.6)'; for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 11) { c.beginPath(); c.moveTo(cx + Math.cos(a) * (ow / 2 - gw * 0.01), spring + Math.sin(a) * (ow / 2 - gw * 0.01)); c.lineTo(cx + Math.cos(a) * (ow / 2 + gw * 0.11), spring + Math.sin(a) * (ow / 2 + gw * 0.11)); c.stroke(); }
    c.fillStyle = '#c99a5a'; c.beginPath(); c.moveTo(cx - gw * 0.08, spring - ow / 2 - gw * 0.14); c.lineTo(cx + gw * 0.08, spring - ow / 2 - gw * 0.14); c.lineTo(cx + gw * 0.05, spring - ow / 2 + gw * 0.04); c.lineTo(cx - gw * 0.05, spring - ow / 2 + gw * 0.04); c.closePath(); c.fill();
    // colunas dos lados
    for (const s of [-1, 1]) {
      const x = cx + s * gw * 0.7 - gw * 0.08; stone(x, gateTop + gw * 0.14, gw * 0.16, base - gateTop - gw * 0.14, '#b07a5c', '#6a3a3a');
      c.fillStyle = '#c8966a'; c.fillRect(x - gw * 0.035, gateTop + gw * 0.08, gw * 0.23, gw * 0.08); c.fillRect(x - gw * 0.035, base - gw * 0.09, gw * 0.23, gw * 0.09);
      c.strokeStyle = 'rgba(40,14,16,.45)'; c.lineWidth = 1; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + i * gw * 0.04, gateTop + gw * 0.17); c.lineTo(x + i * gw * 0.04, base - gw * 0.1); c.stroke(); }
    }
    // frontão com coroa de louros
    stone(cx - gw * 0.92, gateTop - gw * 0.02, gw * 1.84, gw * 0.13, '#bd8a62', '#7a4540');
    c.fillStyle = '#8a5047'; c.beginPath(); c.moveTo(cx - gw * 0.82, gateTop - gw * 0.02); c.lineTo(cx, gateTop - gw * 0.44); c.lineTo(cx + gw * 0.82, gateTop - gw * 0.02); c.closePath(); c.fill();
    c.strokeStyle = '#e8b878'; c.lineWidth = Math.max(1.5, gw * 0.018); c.stroke();
    const ly = gateTop - gw * 0.18, lr = gw * 0.11;
    c.fillStyle = '#e8c07a'; for (let i = 0; i < 14; i++) { const a = Math.PI * 0.62 + i * (Math.PI * 1.76 / 13), px = cx + Math.cos(a) * lr, py = ly + Math.sin(a) * lr; c.save(); c.translate(px, py); c.rotate(a + Math.PI / 2); c.beginPath(); c.ellipse(0, 0, lr * 0.3, lr * 0.11, 0, 0, TAU); c.fill(); c.restore(); }
  }

  function floor(c, L, floorY) {
    const { w, h, hz, cx, gw } = L, rnd = lcg(99);
    const edge = () => { c.beginPath(); c.moveTo(0, floorY(0)); for (let x = 0; x <= w + 24; x += 24) c.lineTo(x, floorY(x)); c.lineTo(w + 24, h); c.lineTo(0, h); c.closePath(); };
    let gr = c.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#d79a5a'); gr.addColorStop(0.28, '#b47a45'); gr.addColorStop(0.65, '#7c4e2e'); gr.addColorStop(1, '#3a2216');
    c.fillStyle = gr; edge(); c.fill();
    c.save(); edge(); c.clip();
    for (let i = -18; i <= 18; i++) { c.strokeStyle = `rgba(${i % 2 ? '255,214,160' : '70,36,20'},.09)`; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + i * gw * 0.16, hz - 4); c.lineTo(cx + i * w * 0.14, h + 20); c.stroke(); }    // riscos do rastelo
    for (let i = 0; i < 1500; i++) { const yy = hz + Math.pow(rnd(), 0.8) * (h - hz), sz = 0.8 + (yy - hz) / (h - hz) * 2.6; c.fillStyle = rnd() < 0.5 ? 'rgba(255,224,170,.17)' : 'rgba(52,24,12,.22)'; c.fillRect(rnd() * w, yy, sz * 1.4, sz * 0.7); }
    // o anel marcado na areia onde se luta
    for (const [r, a] of [[1, 0.3], [0.86, 0.14]]) { c.strokeStyle = `rgba(255,226,170,${a})`; c.lineWidth = 2.5; c.beginPath(); c.ellipse(cx, h * 0.87, gw * 2.3 * r, h * 0.085 * r, 0, 0, TAU); c.stroke(); }
    c.globalCompositeOperation = 'lighter'; c.save(); c.translate(cx, hz + h * 0.05); c.scale(1, 0.42); stamp(c, '255,190,110', 0, 0, gw * 2.6, 0.5); c.restore(); c.globalCompositeOperation = 'source-over';
    // sombra ao pé do muro
    for (let i = 0; i < 6; i++) { c.strokeStyle = `rgba(40,16,12,${0.3 - i * 0.047})`; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= w + 24; x += 24) { const y = floorY(x) + 2 + i * 3; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
    c.restore();
  }

  function stand(c, b) {                                  // pé do braseiro (a chama é animada)
    const { x, y, s } = b;
    c.fillStyle = 'rgba(30,12,8,.4)'; c.beginPath(); c.ellipse(x + 12 * s, y + 3 * s, 46 * s, 9 * s, 0, 0, TAU); c.fill();
    const gr = c.createLinearGradient(x - 22 * s, 0, x + 22 * s, 0); gr.addColorStop(0, '#6a4038'); gr.addColorStop(0.45, '#43242a'); gr.addColorStop(1, '#1f0f16'); c.fillStyle = gr;
    c.beginPath(); c.moveTo(x - 25 * s, y); c.lineTo(x - 20 * s, y - 12 * s); c.lineTo(x - 11 * s, y - 18 * s); c.lineTo(x - 8 * s, y - 92 * s); c.lineTo(x - 17 * s, y - 100 * s); c.lineTo(x + 17 * s, y - 100 * s); c.lineTo(x + 8 * s, y - 92 * s); c.lineTo(x + 11 * s, y - 18 * s); c.lineTo(x + 20 * s, y - 12 * s); c.lineTo(x + 25 * s, y); c.closePath(); c.fill();
    c.fillStyle = '#2a1416'; c.beginPath(); c.moveTo(x - 30 * s, y - 122 * s); c.quadraticCurveTo(x - 26 * s, y - 98 * s, x, y - 97 * s); c.quadraticCurveTo(x + 26 * s, y - 98 * s, x + 30 * s, y - 122 * s); c.closePath(); c.fill();
    c.fillStyle = '#b07a44'; c.fillRect(x - 32 * s, y - 127 * s, 64 * s, 6 * s);
  }

  function shade(c, L) {
    const { w, h, cx } = L;
    let gr = c.createLinearGradient(0, 0, w * 0.6, 0); gr.addColorStop(0, 'rgba(12,7,9,.9)'); gr.addColorStop(0.45, 'rgba(12,7,9,.62)'); gr.addColorStop(1, 'rgba(12,7,9,0)'); c.fillStyle = gr; c.fillRect(0, 0, w * 0.6, h);
    gr = c.createRadialGradient(cx, h * 0.56, Math.min(w, h) * 0.45, cx, h * 0.56, Math.max(w, h) * 0.9); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(9,4,6,.68)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  }

  function paint(c, w, h) {
    const L = layout(w, h);
    sky(c, L); const floorY = wall(c, L); gate(c, L); floor(c, L, floorY); L.braziers.forEach(b => stand(c, b)); shade(c, L);
    c.globalCompositeOperation = 'lighter'; stamp(c, '255,176,96', L.cx, L.floorY - L.heroH * 0.55, L.heroH * 0.62, 0.22); c.globalCompositeOperation = 'source-over';     // contraluz atrás da figura
    return L;
  }

  // ---------- o que se mexe ----------
  function flame(c, b, t, k) {
    const { x, s } = b, y = b.y - 125 * s, fl = 1 + Math.sin(t * 11 + k) * 0.1 + Math.sin(t * 17 + k * 2) * 0.07;
    c.globalCompositeOperation = 'lighter'; stamp(c, '255,150,60', x, y - 20 * s, 120 * s * fl, 0.55); c.globalCompositeOperation = 'source-over';
    for (const [r, col, sp, ph] of [[1, '#d8501f', 8, 0], [0.72, '#f79a32', 11, 1.7], [0.42, '#fff0ac', 14, 3.1]]) {
      const tip = y - (58 + Math.sin(t * sp + k + ph) * 9) * s * (0.45 + 0.55 * r) * fl, sw = Math.sin(t * (sp * 0.7) + k + ph) * 7 * s * r, ww = 24 * s * r;
      c.fillStyle = col; c.beginPath(); c.moveTo(x - ww, y);
      c.bezierCurveTo(x - ww * 1.15, y - 24 * s * r, x + sw - ww * 0.2, y - 28 * s * r, x + sw, tip);
      c.bezierCurveTo(x + sw + ww * 0.35, y - 30 * s * r, x + ww * 1.2, y - 22 * s * r, x + ww, y); c.quadraticCurveTo(x, y + 6 * s * r, x - ww, y); c.fill();
    }
  }
  /** Estandarte vermelho com louros; o pano ondula por faixas. */
  function banner(c, b, t, k) {
    const N = 8, wave = i => Math.sin(t * 1.7 + k + i * 0.55) * b.w * 0.09 * (i / N), px = i => b.x + wave(i), py = i => b.y + b.h * i / N;
    c.fillStyle = '#7e1c24'; c.beginPath(); c.moveTo(px(0), py(0));
    for (let i = 1; i <= N; i++) c.lineTo(px(i), py(i));
    c.lineTo(px(N) + b.w / 2, py(N) - b.h * 0.1); c.lineTo(px(N) + b.w, py(N));
    for (let i = N - 1; i >= 0; i--) c.lineTo(px(i) + b.w, py(i));
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(20,4,8,.28)'; c.beginPath(); c.moveTo(px(0) + b.w * 0.55, py(0)); for (let i = 1; i < N; i++) c.lineTo(px(i) + b.w * 0.55, py(i)); for (let i = N - 1; i >= 0; i--) c.lineTo(px(i) + b.w * 0.8, py(i)); c.closePath(); c.fill();
    c.strokeStyle = '#e2b765'; c.lineWidth = 2; for (const off of [0.1, 0.9]) { c.beginPath(); c.moveTo(px(0) + b.w * off, py(0)); for (let i = 1; i < N; i++) c.lineTo(px(i) + b.w * off, py(i)); c.stroke(); }
    const mx = px(3) + b.w / 2, my = py(3), r = b.w * 0.2;
    c.beginPath(); c.arc(mx, my, r, 0.62 * Math.PI, 2.38 * Math.PI); c.stroke();
    c.fillStyle = '#e2b765'; c.beginPath(); c.moveTo(mx, my - r * 0.75); c.lineTo(mx + r * 0.2, my); c.lineTo(mx, my + r * 0.75); c.lineTo(mx - r * 0.2, my); c.closePath(); c.fill();
    c.fillStyle = '#c9984e'; c.fillRect(b.x - b.w * 0.18, b.y - b.h * 0.035, b.w * 1.36, b.h * 0.045);
  }
  function birds(c, L, t) {
    c.strokeStyle = 'rgba(34,14,28,.65)'; c.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const x = ((t * 9 + i * 37 + L.w * 0.42) % (L.w * 0.75)) + L.w * 0.3, y = L.h * (0.17 + i * 0.022) + Math.sin(t * 0.6 + i * 2) * 6, f = Math.sin(t * 6 + i * 1.3) * 3, r = 6 - i;
      c.beginPath(); c.moveTo(x - r, y - f); c.quadraticCurveTo(x - r * 0.4, y - 2, x, y); c.quadraticCurveTo(x + r * 0.4, y - 2, x + r, y - f); c.stroke();
    }
  }

  AoB.TitleArt = { layout, paint, flame, banner, birds, glow, stamp };
})(typeof window !== 'undefined' ? window : globalThis);
