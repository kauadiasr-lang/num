/* Os cinco covis com cara própria: dentro (parede, teto, chão, a frente e a boca vista de dentro) e a entrada na estrada.
 * Até aqui os cinco usavam a MESMA pedra genérica trocando só a cor, e a entrada era o mesmo morro com um buraco (usuário:
 * "Você não mudou o cenário de todas as cavernas/estruturas entre as cidades"). Agora cada um conta de onde é:
 *  - Gruta dos Contrabandistas (Costa): caverna do mar. Rocha em camadas gasta pela água, buracos que o mar cavou, a marca da
 *    maré com cracas e mexilhões, estrela-do-mar, algas penduradas, argolas de amarrar bote e o chão de água rasa (a regra
 *    dela: água pela canela). Lá fora, o mar. Na estrada: falésia em camadas, praia, poça de maré, bote puxado na areia.
 *  - Cripta do Rei Sem Nome (Campos): construída. Blocos lavrados, abóbada com nervuras, friso com rosetas, pilastras, nichos
 *    de ossuário e a estátua do rei sem rosto, teias, piso de lajes. Sai por uma escada. Na estrada: fachada de pedra
 *    enterrada num morro de grama, frontão, portão de ferro aberto, degraus descendo, lápides e árvore seca.
 *  - Covil dos Ossos (Ermo): rocha vermelha em lascas, rachaduras em brasa (a regra dela: calor), mãos pintadas, lanças,
 *    escudos de couro e chocalhos de osso. Na estrada: duas presas gigantes em arco, crânio de chifres, paliçada, estandarte.
 *  - Ruína das Raízes (Bosque): nichos élficos em arco de ponta (com a árvore entalhada, raízes entrando ou cogumelos), raízes
 *    enormes atravessando a parede, musgo, fachos de luz pelos buracos do teto. Na estrada: árvore enorme montada no arco.
 *  - Mina Esquecida (Serra): escoramento (esteios, viga, pranchas), marcas de picareta, veios, painéis de runas anãs, trilho
 *    no chão. Na estrada: portal anão de pedra com o rosto de barba entalhado em cima, trilho saindo, vagonete, lenha.
 * Nenhum nicho, arco ou escoramento chega ao chão com um vão escuro: parede de covil não tem porta pintada (era a queixa das
 * "portas falsas"); as passagens de verdade são as de src/render/cave.js.
 * Pintado uma vez por tamanho de tela (src/render/cave.js e o fundo da luta, src/render/arena.js, chamam daqui); as paredes
 * emendam na ponta do tile (o que encosta numa ponta é desenhado também do outro lado, com o mesmo sorteio). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { lerp } = AoB;
  const A = R.CaveArt; if (!A) return;
  const { poly, ink, rock, stalactite, strokes, sh, mixc, crystal, orevein, nugget, METAL, P } = A;
  const INK = '#1f170f', H0 = 540;

  // ---------- ajudantes ----------
  function grad(c, x0, y0, w, y1, top, bot) { const gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, top); gr.addColorStop(1, bot); c.fillStyle = gr; c.fillRect(x0, y0, w, y1 - y0); }
  // borda ondulada que emenda na ponta do tile (as frequências cabem um número inteiro de vezes no tile)
  function wave(tw, y0, amp, k, ph) { const f = k * 6.283185 / tw; return x => y0 + Math.sin(ph + x * f) * amp + Math.sin(ph * 1.7 + x * f * 3) * amp * 0.35; }
  function edge(c, tw, fy, step = 14) { c.moveTo(0, fy(0)); for (let x = step; x < tw; x += step) c.lineTo(x, fy(x)); c.lineTo(tw, fy(tw)); }
  // gerador pequeno a partir de uma semente: desenha a mesma coisa duas vezes (a cópia que emenda do outro lado do tile)
  function sub(seed) { let a = (seed >>> 0) || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; }; }
  function W3(tw, x, m, r, fn) { const s = (r() * 4294967295) >>> 0; fn(x, sub(s)); if (x - m < 0) fn(x + tw, sub(s)); if (x + m > tw) fn(x - tw, sub(s)); }
  // fileiras de blocos lavrados que fecham certinho no tile (larguras sorteadas que somam a largura do tile)
  function courses(c, tw, y0, y1, hh, wAvg, r, fn) {
    for (let y = y0, row = 0; y < y1 - 4; y += hh, row++) {
      const n = Math.max(3, Math.round(tw / wAvg)), ws = []; let s = 0; for (let i = 0; i < n; i++) { const w = 0.7 + r() * 0.6; ws.push(w); s += w; }
      let x = r() * tw / n; const h = Math.min(hh, y1 - y);
      for (let i = 0; i < n; i++) { const w = ws[i] / s * tw, x0 = x; W3(tw, x0 + w / 2, w / 2, r, (cx, rr) => fn(cx - w / 2, y, w, h, row, rr)); x += w; }
    }
  }
  // bloco lavrado: aresta de cima pega luz, a de baixo faz sombra, junta escura; às vezes uma trinca
  function block(c, x, y, w, h, col, rr, crack = 0) {
    c.fillStyle = col; c.fillRect(x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = sh(col, 0.16); c.fillRect(x + 3, y + 3, w - 6, 3);
    c.fillStyle = sh(col, -0.24); c.fillRect(x + 3, y + h - 6, w - 6, 3);
    c.lineWidth = 2; c.strokeStyle = INK; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (rr() < crack) strokes(c, [x + w * 0.3, y + 3, x + w * 0.42, y + h * 0.55, x + w * 0.42, y + h * 0.55, x + w * 0.34, y + h - 3], 1.4, 0.6);
  }
  // teto de pedra com bicos; wet = gota brilhando na ponta (a gruta)
  function ceiling(c, tw, T, r, n = 16, wet = false, col) {
    const base = col || sh(T.wall, -0.35), f = wave(tw, 40, 9, 3, r() * 6.28);
    c.beginPath(); c.moveTo(0, 0); edge(c, tw, f); c.lineTo(tw, 0); c.closePath(); c.fillStyle = base; c.fill();
    c.beginPath(); edge(c, tw, f); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < n; i++) {
      const x = (i + r() * 0.6) * tw / n, w = 14 + r() * 20, h = 30 + r() * 64, top = f(x) - 6, col2 = sh(T.wall, -0.15 + (i % 3) * 0.05);
      W3(tw, x, w, r, xx => { stalactite(c, xx, top, w, h, col2); if (wet) { c.fillStyle = 'rgba(210,240,255,.85)'; c.beginPath(); c.ellipse(xx + w * 0.03, top + h + 2, 1.8, 2.6, 0, 0, 6.283); c.fill(); } });
    }
  }
  // alga pendurada (para baixo, a partir de y)
  function kelp(c, rr, x, y, n, len, col = '#4a6a38') {
    c.save(); c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const vx = x + (i - (n - 1) / 2) * 7, l = len * (0.6 + rr() * 0.5), sw = (rr() - 0.5) * 16;
      c.beginPath(); c.moveTo(vx, y); c.bezierCurveTo(vx + 8 + sw, y + l * 0.35, vx - 8 + sw, y + l * 0.7, vx + sw * 0.5, y + l);
      c.lineWidth = 6.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = i % 2 ? col : sh(col, 0.15); c.stroke();
    }
    c.restore();
  }
  // tufo para cima no pé de uma pedra (alga, capim)
  function weed(c, rr, x, y, n, col = '#3e5a30') { c.save(); c.lineCap = 'round'; for (let i = 0; i < n; i++) { const vx = x + i * 8, l = 14 + rr() * 18, sw = (rr() - 0.5) * 14; c.beginPath(); c.moveTo(vx, y); c.quadraticCurveTo(vx + sw, y - l * 0.6, vx + sw * 0.4, y - l); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.2; c.strokeStyle = col; c.stroke(); } c.restore(); }
  // seixo grande gasto pela água: domo liso, brilho molhado em cima, sombra embaixo à direita
  function pebble(c, x, base, w, h, col, wet = true) {
    const path = () => { c.beginPath(); c.moveTo(x - w / 2, base); c.bezierCurveTo(x - w / 2, base - h * 0.9, x - w * 0.2, base - h, x + w * 0.05, base - h); c.bezierCurveTo(x + w * 0.38, base - h, x + w / 2, base - h * 0.6, x + w / 2, base); c.closePath(); };
    path(); c.fillStyle = col; c.fill(); c.save(); path(); c.clip(); c.fillStyle = sh(col, -0.28); c.beginPath(); c.ellipse(x + w * 0.25, base, w * 0.45, h * 0.6, 0, 0, 6.283); c.fill();
    if (wet) { c.fillStyle = 'rgba(220,240,255,.3)'; c.beginPath(); c.ellipse(x - w * 0.15, base - h * 0.72, w * 0.18, h * 0.1, -0.3, 0, 6.283); c.fill(); }
    c.restore(); path(); ink(c, null, 2.6);
  }
  // pedra em lascas (o covil): polígono de pontas, uma face clara e uma escura
  function shard(c, rr, x, base, w, h, col) {
    const p = [x - w / 2, base, x - w * 0.42, base - h * (0.4 + rr() * 0.2), x - w * 0.12, base - h, x + w * (0.1 + rr() * 0.2), base - h * (0.7 + rr() * 0.2), x + w / 2, base - h * (0.2 + rr() * 0.2), x + w / 2, base];
    poly(c, p); c.fillStyle = col; c.fill(); c.fillStyle = sh(col, 0.14); poly(c, [p[0], p[1], p[2], p[3], p[4], p[5], x - w * 0.05, base]); c.fill();
    c.fillStyle = sh(col, -0.3); poly(c, [p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11], x + w * 0.05, base]); c.fill(); poly(c, p); ink(c, null, 2.6);
  }
  function star(c, x, y, R0, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? R0 * 0.42 : R0, t = i / 10 * 6.283 - 1.571; c.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); } c.closePath(); ink(c, '#e07038', 1.8); c.fillStyle = '#ffc890'; for (let i = 0; i < 5; i++) { const t = i / 5 * 6.283 - 1.571; c.beginPath(); c.arc(Math.cos(t) * R0 * 0.55, Math.sin(t) * R0 * 0.55, 1.1, 0, 6.283); c.fill(); } c.restore(); }
  function ring(c, x, y) { c.beginPath(); c.rect(x - 6, y - 8, 12, 14); ink(c, '#3c3836', 2); c.beginPath(); c.arc(x, y + 14, 9, 0, 6.283); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#6a6460'; c.stroke(); }
  // teia no canto (flip = espelhada)
  function web(c, x, y, s, flip) {
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.strokeStyle = 'rgba(235,235,225,.42)'; c.lineWidth = 1.1; c.beginPath();
    for (let i = 0; i <= 4; i++) { const a = i / 4 * 1.571; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); }
    for (let k = 1; k <= 4; k++) { const d = k * 10.5; c.moveTo(d, 0); for (let i = 1; i <= 4; i++) { const a = i / 4 * 1.571, a0 = (i - 0.5) / 4 * 1.571; c.quadraticCurveTo(Math.cos(a0) * d * 0.8, Math.sin(a0) * d * 0.8, Math.cos(a) * d, Math.sin(a) * d); } }
    c.stroke(); c.restore();
  }
  // mão pintada na pedra (palma e cinco dedos)
  function hand(c, x, y, s, a, col) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 7, 8, 0, 0, 6.283); c.fill();
    for (const [fx, fy, fa, fl] of [[-6, -6, -0.5, 7], [-2.5, -9, -0.15, 9], [1.5, -9.5, 0.05, 9.5], [5, -8, 0.3, 8], [8, 1, 1.1, 6]]) { c.save(); c.translate(fx, fy); c.rotate(fa); c.beginPath(); c.ellipse(0, -fl / 2, 1.9, fl / 2, 0, 0, 6.283); c.fill(); c.restore(); }
    c.restore();
  }
  // rachadura em brasa: brilho largo, o risco escuro e o fio quente por dentro
  function ember(c, pts, k = 1) {
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    const path = () => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); };
    path(); c.strokeStyle = 'rgba(255,110,40,.15)'; c.lineWidth = 16 * k; c.stroke(); c.lineWidth = 8 * k; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 4.2 * k; c.stroke(); c.strokeStyle = '#ff8a30'; c.lineWidth = 2.2 * k; c.stroke(); c.strokeStyle = '#ffe090'; c.lineWidth = 0.9 * k; c.stroke();
    c.restore();
  }
  function zig(rr, x, y, len, n = 6) { const p = [x, y]; for (let i = 1; i <= n; i++) p.push(x + (rr() - 0.5) * 30 + i * 3, y + i * len / n); return p; }
  // raiz grossa: contorno, a madeira e um fio de luz do lado da tocha
  function root(c, x0, y0, x1, y1, w, bend, col = '#5e4630') {
    const path = dx => { c.beginPath(); c.moveTo(x0 + dx, y0); c.bezierCurveTo(x0 + bend + dx, lerp(y0, y1, 0.35), x1 - bend + dx, lerp(y0, y1, 0.7), x1 + dx, y1); };
    c.save(); c.lineCap = 'round'; path(0); c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke();
    path(-w * 0.22); c.lineWidth = Math.max(1.4, w * 0.2); c.strokeStyle = sh(col, 0.24); c.stroke(); c.restore();
  }
  function shroom(c, x, y, s, col = '#5ad0c0') {
    c.beginPath(); c.moveTo(x - 2.5 * s, y); c.lineTo(x - 1.8 * s, y - 10 * s); c.lineTo(x + 1.8 * s, y - 10 * s); c.lineTo(x + 2.5 * s, y); c.closePath(); ink(c, '#e8e0c8', 1.6);
    c.beginPath(); c.moveTo(x - 9 * s, y - 9 * s); c.quadraticCurveTo(x, y - 22 * s, x + 9 * s, y - 9 * s); c.closePath(); ink(c, col, 1.8);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - 3 * s, y - 13 * s, 1.3 * s, 0, 6.283); c.arc(x + 3.5 * s, y - 12 * s, 1 * s, 0, 6.283); c.fill();
  }
  // tufo de musgo: bolinhas juntas, mais claro em cima (sem contorno: é textura da pedra)
  function moss(c, rr, x, y, w) {
    c.fillStyle = '#3e6a32'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(x + (rr() - 0.5) * w, y + (rr() - 0.5) * w * 0.35, w * (0.18 + rr() * 0.14), w * (0.12 + rr() * 0.08), 0, 0, 6.283); c.fill(); }
    c.fillStyle = '#6a9a48'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + (rr() - 0.5) * w * 0.8, y - w * 0.08 + (rr() - 0.5) * w * 0.2, w * 0.1, w * 0.05, 0, 0, 6.283); c.fill(); }
  }
  // arco em ponta (élfico)
  function lancet(c, x, top, w, base) { const hw = w / 2, sp = top + w * 0.85; c.beginPath(); c.moveTo(x - hw, base); c.lineTo(x - hw, sp); c.quadraticCurveTo(x - hw, top + w * 0.2, x, top); c.quadraticCurveTo(x + hw, top + w * 0.2, x + hw, sp); c.lineTo(x + hw, base); c.closePath(); }
  // samambaia (leque de folhas pontudas)
  function fern(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); for (let i = -3; i <= 3; i++) { c.save(); c.rotate(i * 0.32); c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(-7, -26, 0, -44 + Math.abs(i) * 5); c.quadraticCurveTo(7, -26, 3, 0); c.closePath(); ink(c, i % 2 ? col : sh(col, 0.12), 2); c.restore(); } c.restore(); }
  // a rocha bruta do fundo (a mina guarda a pedra; os outros covis trocaram por paredes próprias)
  function rawRock(c, tw, H, T, r, n = 9) { for (let i = 0; i < n; i++) { const x = r() * tw, w = 160 + r() * 220, h = 160 + r() * 200, col = sh(T.wall2, -0.1 + r() * 0.12); W3(tw, x, w / 2 + 6, r, (xx, rr) => rock(c, rr, xx, H, w, h, col, 2.4)); } }
  const night = (col, L, k = 0.7) => mixc(col, '#0c1220', clamp01(L.night) * k);
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // =================================================================================================================
  // GRUTA DOS CONTRABANDISTAS (costa)
  // =================================================================================================================
  const gruta = {
    far(c, tw, H, T, r) {
      grad(c, 0, 0, tw, H, mixc(T.wall2, '#000000', 0.5), T.wall2);
      // camadas de rocha deitadas (sedimento gasto pela água): faixas onduladas, cada uma com o lábio claro de cima
      let y = 26; while (y < H - 100) {
        const fy = wave(tw, y, 5 + r() * 6, 1 + Math.floor(r() * 3), r() * 6.28), col = sh(T.wall2, -0.06 + r() * 0.17);
        c.beginPath(); edge(c, tw, fy); c.lineTo(tw, H); c.lineTo(0, H); c.closePath(); c.fillStyle = col; c.fill();
        c.save(); c.translate(0, 3.5); c.beginPath(); edge(c, tw, fy); c.globalAlpha = 0.5; c.lineWidth = 2.4; c.strokeStyle = sh(col, 0.32); c.stroke(); c.restore();
        c.beginPath(); edge(c, tw, fy); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); y += 44 + r() * 46;
      }
      // buracos que o mar cavou
      for (let i = 0; i < 4; i++) { const x = r() * tw, yy = 70 + r() * (H - 210), rx = 7 + r() * 15, ry = rx * (0.5 + r() * 0.3);
        W3(tw, x, rx + 3, r, xx => { c.beginPath(); c.ellipse(xx, yy, rx, ry, 0, 0, 6.283); ink(c, sh(T.wall2, -0.5), 2); c.fillStyle = sh(T.wall2, 0.2); c.beginPath(); c.ellipse(xx, yy + ry * 0.62, rx * 0.75, ry * 0.22, 0, 0, 3.1416); c.fill(); }); }
      // escorridos molhados
      c.fillStyle = 'rgba(200,232,255,.06)'; for (let i = 0; i < 4; i++) c.fillRect(r() * (tw - 10), 50 + r() * 120, 3 + r() * 4, 100 + r() * 160);
      // argolas de amarrar bote (contrabandista entra de barco) e as algas que pendem das beiradas
      ring(c, 300 + r() * 80, H - 124);
      for (let i = 0; i < 3; i++) { const x = r() * tw, y0 = 80 + r() * (H - 240), n = 2 + Math.floor(r() * 2), len = 30 + r() * 46; W3(tw, x, 30, r, (xx, rr) => kelp(c, rr, xx, y0, n, len)); }
      // a marca da maré: musgo do mar escuro, franja de alga, cracas, mexilhões e uma estrela-do-mar
      const tide = wave(tw, H - 78, 5, 5, r() * 6.28);
      c.beginPath(); edge(c, tw, tide, 10); c.lineTo(tw, H); c.lineTo(0, H); c.closePath(); c.fillStyle = '#33402e'; c.fill();
      c.beginPath(); edge(c, tw, tide, 10); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
      c.fillStyle = '#4e6a38'; for (let x = 6; x < tw - 6; x += 16 + r() * 12) { const yy = tide(x); c.beginPath(); c.moveTo(x - 3, yy); c.lineTo(x, yy + 7 + r() * 7); c.lineTo(x + 3, yy); c.fill(); }
      for (let i = 0; i < 16; i++) { const x = r() * tw, yy = H - 64 + r() * 56, rad = 1.8 + r() * 1.6; W3(tw, x, 5, r, xx => { c.beginPath(); c.arc(xx, yy, rad, 0, 6.283); ink(c, '#c9c3ae', 1.1); c.fillStyle = INK; c.beginPath(); c.arc(xx, yy, rad * 0.35, 0, 6.283); c.fill(); }); }
      for (let i = 0; i < 3; i++) { const x = r() * tw, yy = H - 38 + r() * 28; W3(tw, x, 16, r, xx => { for (let j = 0; j < 4; j++) { c.save(); c.translate(xx + (j - 1.5) * 5, yy + (j % 2) * 3); c.rotate(-0.6 + j * 0.35); c.beginPath(); c.ellipse(0, 0, 3, 6.5, 0, 0, 6.283); ink(c, '#262c3c', 1.2); c.fillStyle = 'rgba(160,180,220,.5)'; c.beginPath(); c.ellipse(-1, -2, 0.9, 2.6, 0, 0, 6.283); c.fill(); c.restore(); } }); }
      star(c, 140 + r() * 600, H - 48 - r() * 26, 10, r() * 1.2);
    },
    near(c, tw, H, T, r) {
      ceiling(c, tw, T, r, 10, true);
      for (let i = 0; i < 3; i++) { const x = r() * tw, y0 = 34 + r() * 16, len = 26 + r() * 40; W3(tw, x, 30, r, (xx, rr) => kelp(c, rr, xx, y0, 3, len)); }
      // seixos grandes gastos pelo mar, encostados na parede, com alga no pé
      for (let i = 0; i < 4; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 4, w = 90 + r() * 80, hh = 34 + r() * 30, col = sh(T.wall, -0.06 + r() * 0.12); W3(tw, x, w / 2 + 6, r, (xx, rr) => { pebble(c, xx, H, w, hh, col); weed(c, rr, xx - w * 0.36, H, 3); }); }
    },
    // o chão é água rasa por cima de areia e seixos (a regra da gruta), com a espuma no pé da parede
    ground(c, tw, y0, y1, T, r) {
      grad(c, 0, y0, tw, y1, '#6a6a5a', '#3a3c36');
      for (let i = 0; i < 34; i++) { c.fillStyle = sh('#5a5a4c', -0.3 + r() * 0.4); c.beginPath(); c.ellipse(10 + r() * (tw - 20), y0 + 18 + r() * (y1 - y0 - 22), 3 + r() * 8, 1.6 + r() * 3, 0, 0, 6.283); c.fill(); }
      const wl = y0 + 10, g2 = c.createLinearGradient(0, wl, 0, y1); g2.addColorStop(0, 'rgba(90,160,190,.55)'); g2.addColorStop(1, 'rgba(14,50,70,.62)'); c.fillStyle = g2; c.fillRect(0, wl, tw, y1 - wl);
      c.fillStyle = 'rgba(8,20,30,.25)'; c.fillRect(0, wl + 2, tw, 12);                                          // a parede refletida
      c.fillStyle = 'rgba(200,236,255,.22)'; for (let i = 0; i < 24; i++) c.fillRect(r() * (tw - 50), wl + 16 + r() * (y1 - wl - 20), 14 + r() * 36, 2);
      const fy = wave(tw, wl, 1.6, 6, r() * 6.28); c.beginPath(); edge(c, tw, fy, 10); c.lineWidth = 2.2; c.strokeStyle = 'rgba(232,246,250,.75)'; c.stroke();
    },
    front(c, tw, T, r) { for (let i = 0; i < 5; i++) { const x = (i + r() * 0.7) * tw / 5, w = 90 + r() * 70, hh = 32 + r() * 26; W3(tw, x, w / 2 + 6, r, (xx, rr) => { pebble(c, xx, H0 + 8, w, hh, sh(T.wall2, -0.42), false); weed(c, rr, xx - w * 0.3, H0 - 4, 3, '#22301c'); }); } },
    // lá fora, o mar
    view(c, L, r) {
      c.fillStyle = night('#4a88b4', L); c.fillRect(-160, -100, 320, 120);
      c.fillStyle = night('#cfe4ee', L, 0.8); c.fillRect(-160, -101, 320, 3);
      strokes(c, [-110, -76, -70, -76, 20, -60, 70, -60, -60, -40, -10, -40, 50, -24, 110, -24], 2, 0.5, night('#e8f4f8', L, 0.8));
      poly(c, [26, -104, 40, -136, 42, -104]); ink(c, night('#f4eee0', L), 1.6);                                   // uma vela ao longe
      c.fillStyle = night('#d4bc88', L); c.beginPath(); c.moveTo(-160, 10); c.quadraticCurveTo(-20, -20, 160, -6); c.lineTo(160, 12); c.lineTo(-160, 12); c.fill();
    },
    // na estrada: falésia do mar em camadas, praia, poça de maré, bote puxado, rede secando, caixotes
    mouth(c, r, T) {
      const cliff = [-306, 12, -300, -70, -268, -156, -206, -216, -124, -254, -30, -272, 62, -264, 152, -238, 232, -182, 288, -100, 304, 12];
      poly(c, cliff); c.fillStyle = T.wall; c.fill();
      c.save(); poly(c, cliff); c.clip();
      for (let k = 0; k < 7; k++) { const y = -262 + k * 40 + r() * 10, col = sh(T.wall, -0.1 + (k % 2) * 0.14 + r() * 0.05), fy = x => y + Math.sin(x * 0.012 + k) * 6;
        c.beginPath(); c.moveTo(-320, fy(-320)); for (let x = -300; x <= 320; x += 20) c.lineTo(x, fy(x)); c.lineTo(320, 20); c.lineTo(-320, 20); c.closePath(); c.fillStyle = col; c.fill();
        c.beginPath(); c.moveTo(-320, fy(-320)); for (let x = -300; x <= 320; x += 20) c.lineTo(x, fy(x)); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke(); }
      for (let i = 0; i < 9; i++) { const x = -260 + r() * 520, y = -220 + r() * 170, rx = 6 + r() * 10; c.beginPath(); c.ellipse(x, y, rx, rx * 0.6, 0, 0, 6.283); ink(c, sh(T.wall, -0.5), 1.8); }
      c.fillStyle = '#33402e'; c.fillRect(-320, -34, 640, 50); c.beginPath(); c.moveTo(-320, -34); for (let x = -300; x <= 320; x += 14) c.lineTo(x, -34 + Math.sin(x * 0.3) * 3); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      for (let i = 0; i < 30; i++) { c.beginPath(); c.arc(-290 + r() * 580, -26 + r() * 30, 1.8 + r() * 1.4, 0, 6.283); ink(c, '#c9c3ae', 1); }
      c.restore(); poly(c, cliff); ink(c, null, 3);
      // a boca: arco largo e baixo, a água entrando lá dentro
      const hole = [-82, 12, -86, -96, -60, -150, -12, -170, 40, -160, 76, -112, 82, 12];
      poly(c, hole); let gr = c.createLinearGradient(0, -170, 0, 12); gr.addColorStop(0, '#040608'); gr.addColorStop(1, '#10202a'); c.fillStyle = gr; c.fill();
      c.save(); poly(c, hole); c.clip(); c.fillStyle = 'rgba(70,140,170,.5)'; c.fillRect(-90, -16, 180, 30); strokes(c, [-60, -8, -20, -8, 10, 2, 50, 2], 2, 0.5, '#bfe4f0'); c.restore();
      poly(c, hole); ink(c, null, 3);
      for (let i = 0; i < 3; i++) kelp(c, r, -62 + i * 58, -150 + Math.abs(i - 1) * 16, 2, 26 + r() * 20);
      // praia e poça de maré
      c.fillStyle = '#c8b484'; c.beginPath(); c.moveTo(-310, 14); c.quadraticCurveTo(-200, -4, -90, 6); c.lineTo(90, 6); c.quadraticCurveTo(200, -6, 310, 14); c.lineTo(310, 22); c.lineTo(-310, 22); c.fill();
      c.beginPath(); c.ellipse(-170, 12, 56, 7, 0, 0, 6.283); ink(c, 'rgba(70,140,170,.8)', 2); strokes(c, [-200, 11, -170, 11], 1.6, 0.7, '#e0f2f8'); star(c, -150, 12, 6, 0.4);
      // o bote puxado na areia, com os remos
      c.save(); c.translate(196, 10);
      c.beginPath(); c.moveTo(-64, -28); c.quadraticCurveTo(-56, 2, -20, 2); c.lineTo(40, 2); c.quadraticCurveTo(62, 0, 70, -32); c.lineTo(-64, -28); c.closePath(); ink(c, '#7a5232', 3);
      c.beginPath(); c.rect(-62, -34, 130, 7); ink(c, '#9a6e42', 2.4); strokes(c, [-50, -14, 56, -16], 2, 0.4);
      strokes(c, [-30, -46, 30, -20, 10, -50, 54, -22], 7, 1, INK); strokes(c, [-30, -46, 30, -20, 10, -50, 54, -22], 4, 1, '#b08a5a'); c.restore();
      // rede secando em duas varas e os caixotes do contrabando
      for (const x of [-276, -206]) { c.beginPath(); c.rect(x - 3, -110, 6, 120); ink(c, '#6a4a2e', 2); }
      c.save(); c.strokeStyle = '#b89c70'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 6; i++) { const x = -273 + i * 11; c.moveTo(x, -104); c.quadraticCurveTo(x + 2, -70, x - 1, -36); } for (let j = 0; j < 6; j++) { const y = -100 + j * 12; c.moveTo(-273, y); c.quadraticCurveTo(-240, y + 10, -209, y); } c.stroke(); c.restore();
      P.crate(c, r, 120, 12, 0.7); P.barrel(c, r, 262, 12, 0.7);
    },
  };

  // =================================================================================================================
  // CRIPTA DO REI SEM NOME (campos)
  // =================================================================================================================
  const ST_CR = '#6e665a';      // pedra lavrada da cripta (mais clara que rocha: é construção)
  function pilaster(c, x, y0, y1, st) {
    c.beginPath(); c.rect(x - 20, y0 + 14, 40, y1 - y0 - 30); c.fillStyle = sh(st, 0.08); c.fill(); c.fillStyle = sh(st, -0.18); c.fillRect(x + 6, y0 + 14, 14, y1 - y0 - 30); c.beginPath(); c.rect(x - 20, y0 + 14, 40, y1 - y0 - 30); ink(c, null, 2.4);
    strokes(c, [x - 8, y0 + 24, x - 8, y1 - 24], 1.6, 0.35);
    for (const [yy, hh] of [[y0, 14], [y1 - 16, 16]]) { c.beginPath(); c.rect(x - 28, yy, 56, hh); ink(c, sh(st, 0.14), 2.4); }
  }
  // nichos do ossuário: 3 x 2 buracos com crânios, ossos, urna e toco de vela
  function ossuary(c, r, x, H) {
    for (let j = 0; j < 1; j++) for (let i = 0; i < 3; i++) {
      const nx = x + (i - 1) * 64, ny = H - 214, w = 52, h = 42;
      c.beginPath(); c.rect(nx - w / 2, ny, w, h); c.fillStyle = '#16110d'; c.fill(); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(nx - w / 2, ny, w, 8); c.beginPath(); c.rect(nx - w / 2, ny, w, h); ink(c, null, 2.4);
      c.beginPath(); c.rect(nx - w / 2 - 4, ny + h, w + 8, 6); ink(c, sh(ST_CR, 0.12), 2);
      const k = Math.floor(r() * 4);
      if (k === 0) { P.skull(c, r, nx - 12, ny + h, 0.7); P.skull(c, r, nx + 10, ny + h, 0.7); P.skull(c, r, nx - 1, ny + h - 14, 0.7); }
      else if (k === 1) { for (let b = 0; b < 3; b++) { c.save(); c.translate(nx, ny + h - 4 - b * 5); c.rotate((b - 1) * 0.12); c.beginPath(); c.rect(-18, -2.2, 36, 4.4); ink(c, '#e4d8bc', 1.4); c.restore(); } P.skull(c, r, nx + 8, ny + h - 14, 0.62); }
      else if (k === 2) P.urn(c, r, nx, ny + h, 0.6);
      else { P.skull(c, r, nx - 6, ny + h, 0.75); c.beginPath(); c.rect(nx + 10, ny + h - 14, 7, 14); ink(c, '#e8dcc0', 1.4); c.fillStyle = '#e8dcc0'; c.beginPath(); c.ellipse(nx + 13.5, ny + h, 7, 2, 0, 0, 6.283); c.fill(); }
    }
  }
  // o nicho grande com a estátua do rei: coroa, manto, as mãos na espada — e o rosto liso, sem feição (é o Rei Sem Nome)
  function kingNiche(c, x, H) {
    const top = H - 306, base = top + 202;
    // o altar maciço embaixo: o nicho fica na altura do peito, não desce até o chão (não pode parecer uma porta)
    c.beginPath(); c.rect(x - 64, base, 128, H - base + 2); ink(c, sh(ST_CR, 0.04), 2.6); c.fillStyle = sh(ST_CR, -0.2); c.fillRect(x + 20, base + 2, 42, H - base - 2);
    c.beginPath(); c.rect(x - 40, base + 22, 80, H - base - 40); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(x, base + 22 + (H - base - 40) / 2, 9, 0, 6.283); c.stroke();
    c.beginPath(); c.moveTo(x - 56, base); c.lineTo(x - 56, top + 56); c.arc(x, top + 56, 56, Math.PI, 0); c.lineTo(x + 56, base); c.closePath(); ink(c, sh(ST_CR, 0.1), 2.6);
    c.beginPath(); c.moveTo(x - 44, base); c.lineTo(x - 44, top + 60); c.arc(x, top + 60, 44, Math.PI, 0); c.lineTo(x + 44, base); c.closePath(); c.fillStyle = '#1e1913'; c.fill(); ink(c, null, 2.2);
    const st = '#958c7c';
    poly(c, [x - 28, base - 4, x - 18, top + 116, x + 18, top + 116, x + 28, base - 4]); ink(c, st, 2.4); c.fillStyle = sh(st, -0.22); poly(c, [x + 4, top + 116, x + 18, top + 116, x + 28, base - 4, x + 8, base - 4]); c.fill();
    strokes(c, [x - 8, top + 130, x - 12, base - 10, x + 6, top + 130, x + 8, base - 10], 1.6, 0.45);
    c.beginPath(); c.rect(x - 2.5, top + 120, 5, 78); ink(c, '#a8a8a0', 1.8); c.beginPath(); c.rect(x - 13, top + 128, 26, 6); ink(c, '#a8a8a0', 1.8);                     // a espada de pé
    c.beginPath(); c.ellipse(x, top + 120, 12, 6, 0, 0, 6.283); ink(c, st, 2);                                                                                          // as mãos no punho
    c.beginPath(); c.ellipse(x, top + 96, 14, 17, 0, 0, 6.283); ink(c, sh(st, 0.08), 2.4);                                                                               // o rosto liso
    poly(c, [x - 14, top + 84, x - 16, top + 66, x - 8, top + 76, x, top + 62, x + 8, top + 76, x + 16, top + 66, x + 14, top + 84]); ink(c, '#b89a4a', 2);                    // a coroa
    c.beginPath(); c.rect(x - 34, base - 6, 68, 10); ink(c, sh(ST_CR, 0.14), 2.2);
  }
  const cripta = {
    far(c, tw, H, T, r) {
      grad(c, 0, 0, tw, H, '#241f19', '#3a342c');
      courses(c, tw, 98, H, 52, 150, r, (x, y, w, h, row, rr) => block(c, x, y, w, h, sh(ST_CR, -0.1 + rr() * 0.07 - row * 0.008), rr, 0.06));
      // a abóbada: nervuras em arco de uma pilastra à outra, por cima dos blocos do teto
      courses(c, tw, 0, 64, 32, 120, r, (x, y, w, h, row, rr) => block(c, x, y, w, h, sh(ST_CR, -0.38 + rr() * 0.05), rr, 0));
      for (let b = 0; b < 4; b++) { const x0 = b * tw / 4, x1 = x0 + tw / 4, mx = (x0 + x1) / 2; for (const [lw, col] of [[11, INK], [7, sh(ST_CR, -0.05)]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(x0, 66); c.quadraticCurveTo(mx, -40, x1, 66); c.stroke(); } }
      // friso entalhado com rosetas
      c.fillStyle = sh(ST_CR, 0.04); c.fillRect(0, 64, tw, 34); strokes(c, [0, 64, tw, 64, 0, 98, tw, 98, 0, 70, tw, 70, 0, 92, tw, 92], 2, 1); strokes(c, [0, 70, tw, 70, 0, 92, tw, 92], 1, 0.5, sh(ST_CR, 0.3));
      for (let x = 55; x < tw; x += 110) { c.beginPath(); c.arc(x, 81, 8, 0, 6.283); ink(c, sh(ST_CR, 0.12), 1.8); c.fillStyle = sh(ST_CR, -0.3); for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.571) * 4, 81 + Math.sin(k * 1.571) * 4, 2.6, 1.6, k * 1.571, 0, 6.283); c.fill(); } }
      // as pilastras e, nos vãos, ossuário ou o nicho do rei
      for (let b = 0; b < 4; b++) { const px = b * tw / 4, mx = px + tw / 8; if (b === 1) kingNiche(c, mx, H); else ossuary(c, r, mx, H); }      // um rei só por parede
      for (let b = 0; b < 4; b++) { const px = b * tw / 4; W3(tw, px, 30, r, xx => { pilaster(c, xx, 98, H, ST_CR); if (b % 2) web(c, xx + 28, 112, 0.9); }); }
    },
    near(c, tw, H, T, r) {
      // a abóbada já está na parede; aqui só as teias penduradas e o entulho no pé da parede (blocos caídos, ossos)
      c.strokeStyle = 'rgba(235,235,225,.3)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 4; i++) { const x = r() * tw, l = 20 + r() * 50; c.moveTo(x, 64); c.quadraticCurveTo(x + 6, 64 + l * 0.6, x + 2, 64 + l); } c.stroke();
      for (let i = 0; i < 4; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 4; W3(tw, x, 70, r, (xx, rr) => {
        for (let k = 0; k < 3; k++) { c.save(); c.translate(xx + (k - 1.5) * 24 + (rr() - 0.5) * 8, H - 8 - (k % 2) * 6); c.rotate((rr() - 0.5) * 0.7); c.beginPath(); c.rect(-15, -10, 30, 20); ink(c, sh(ST_CR, -0.14 + rr() * 0.12), 2.2); c.restore(); }
        if (rr() < 0.5) P.bones(c, rr, xx + 40, H, 0.7); }); }
    },
    // piso de lajes: fileiras mais altas perto da câmera, juntas desencontradas, poeira e ossinhos
    ground(c, tw, y0, y1, T, r) {
      grad(c, 0, y0, tw, y1, '#4a443a', '#2a2620');
      const rows = [y0 + 4, y0 + 20, y0 + 42, y0 + 72, y0 + 110, y1 + 2];
      for (let i = 0; i < rows.length - 1; i++) {
        const ya = rows[i], yb = rows[i + 1], n = 3 + (i % 2), off = r() * tw / n;
        c.fillStyle = sh('#5e574a', -i * 0.05 + r() * 0.05); c.fillRect(0, ya, tw, yb - ya);
        c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, ya + 2, tw, 2);
        c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, ya); c.lineTo(tw, ya); for (let k = 0; k < n; k++) { const x = (off + k * tw / n) % tw; c.moveTo(x, ya); c.lineTo(x + (x - tw / 2) * 0.04, yb); } c.stroke();
      }
      strokes(c, [60, y0 + 50, 90, y0 + 62, 90, y0 + 62, 84, y0 + 80, 300, y0 + 30, 330, y0 + 36], 1.4, 0.5);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(30 + r() * (tw - 60), y0 + 30 + r() * 80); c.rotate(r() * 3); c.beginPath(); c.rect(-9, -1.6, 18, 3.2); ink(c, '#d8ccb0', 1.2); c.restore(); }
    },
    front(c, tw, T, r) { for (let i = 0; i < 4; i++) { const x = (i + r() * 0.7) * tw / 4, col = sh(ST_CR, -0.6), w = 60 + r() * 50, h = 26 + r() * 30, rot = (r() - 0.5) * 0.3; W3(tw, x, w, r, xx => { c.save(); c.translate(xx, H0 + 6); c.rotate(rot); c.beginPath(); c.rect(-w / 2, -h, w, h + 10); ink(c, col, 2.6); c.restore(); }); } },
    // sai por uma porta de pedra com degraus subindo para a luz
    hole: [-92, 8, -92, -236, 92, -236, 92, 8],
    // a escada subindo para a luz: degraus em perspectiva, cada vez mais estreitos e mais claros perto da boca lá em cima
    view(c, L, r) {
      c.fillStyle = '#1e1a15'; c.fillRect(-100, -240, 200, 250);
      c.fillStyle = night('#f2ead0', L, 0.6); c.fillRect(-38, -240, 76, 52);
      const n = 8, y0 = 8, y1 = -188;
      for (let i = 0; i < n; i++) {
        const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n), ha = lerp(92, 38, i / n), hb = lerp(92, 38, (i + 1) / n), k = (i + 1) / n;
        c.fillStyle = mixc('#2a251e', night('#9a907c', L), k * 0.85); poly(c, [-ha, ya, ha, ya, hb, yb + 6, -hb, yb + 6]); c.fill();       // espelho do degrau
        c.fillStyle = mixc('#3a342a', night('#d8ceb4', L), k * 0.9); poly(c, [-hb, yb + 6, hb, yb + 6, hb, yb, -hb, yb]); c.fill();         // o piso, que pega a luz
        strokes(c, [-hb, yb, hb, yb], 1.6, 0.6);
      }
      for (const d of [-1, 1]) { c.fillStyle = 'rgba(0,0,0,.35)'; poly(c, [d * 100, 10, d * 92, 8, d * 38, -188, d * 38, -240, d * 100, -240]); c.fill(); }       // as paredes do poço da escada
    },
    frame(c, T, r) {
      courses(c, 520, -420, 20, 38, 92, r, (x, y, w, h, row, rr) => block(c, x - 260, y, w, h, sh(ST_CR, -0.2 + rr() * 0.1), rr, 0.15));
      for (const d of [-1, 1]) { c.beginPath(); c.rect(d * 92 - (d < 0 ? 22 : 0), -236, 22, 244); ink(c, sh(ST_CR, 0.06), 2.6); }
      c.beginPath(); c.rect(-120, -272, 240, 36); ink(c, sh(ST_CR, 0.1), 2.8); P.skull(c, r, 0, -244, 1);
    },
    // na estrada: morro de grama com a fachada de pedra enterrada, frontão, portão aberto, degraus descendo, lápides
    mouth(c, r, T) {
      // o morro (a cripta fica DENTRO dele)
      const mound = () => { c.beginPath(); c.moveTo(-312, 12); c.bezierCurveTo(-270, -150, -130, -252, 0, -252); c.bezierCurveTo(130, -252, 272, -150, 312, 12); c.closePath(); };
      mound(); c.fillStyle = '#6a5a40'; c.fill(); c.save(); mound(); c.clip();
      c.fillStyle = '#6f8a4a'; c.beginPath(); c.moveTo(-320, -60); for (let x = -320; x <= 320; x += 20) c.lineTo(x, -212 + Math.abs(x) * 0.5 + Math.sin(x * 0.2) * 6); c.lineTo(320, -400); c.lineTo(-320, -400); c.fill();
      c.fillStyle = '#58703a'; for (let i = 0; i < 24; i++) { const x = -260 + r() * 520, y = -230 + Math.abs(x) * 0.5; c.beginPath(); c.moveTo(x - 4, y + 6); c.lineTo(x, y - 6); c.lineTo(x + 4, y + 6); c.fill(); }
      strokes(c, [-240, -40, -200, -70, 210, -50, 250, -80, -150, -120, -120, -150], 3, 0.5, '#4a3a26'); c.restore(); mound(); ink(c, null, 3);
      // a fachada de blocos
      c.save(); c.beginPath(); c.rect(-152, -198, 304, 210); c.clip(); for (let y = -198, row = 0; y < 12; y += 30, row++) for (let x = -152 - (row % 2) * 30; x < 152; x += 60) block(c, x, y, 60, 30, sh(ST_CR, -0.04 + ((x * 7 + y) % 5) * 0.02), r, 0.1); c.restore();
      c.beginPath(); c.rect(-152, -198, 304, 210); ink(c, null, 3);
      c.beginPath(); c.rect(-166, -214, 332, 18); ink(c, sh(ST_CR, 0.12), 2.8); poly(c, [-170, -214, 0, -262, 170, -214]); ink(c, sh(ST_CR, 0.06), 3);
      c.beginPath(); c.arc(0, -228, 11, 0, 6.283); ink(c, sh(ST_CR, 0.16), 2); P.skull(c, r, 0, -219, 0.62);
      for (const d of [-1, 1]) P.column(c, r, d * 132, 12, 0.6, 330);
      // a porta: escura, com os degraus descendo e o portão de ferro (uma folha fechada, a outra aberta para fora)
      const door = [-54, 12, -54, -150, 54, -150, 54, 12]; poly(c, door); let gr = c.createLinearGradient(0, -150, 0, 12); gr.addColorStop(0, '#050404'); gr.addColorStop(1, '#1e1a14'); c.fillStyle = gr; c.fill();
      for (let i = 0; i < 4; i++) { const y = -8 - i * 14, w = 50 - i * 8; strokes(c, [-w, y, w, y], 2, 0.5 - i * 0.1, '#8a806e'); }
      poly(c, door); ink(c, null, 3); c.beginPath(); c.rect(-64, -166, 128, 18); ink(c, sh(ST_CR, 0.14), 2.6); strokes(c, [-40, -157, 40, -157], 1.6, 0.6);
      c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 4; i++) { const x = -48 + i * 13; c.moveTo(x, 10); c.lineTo(x, -142); } c.moveTo(-50, -100); c.lineTo(-6, -100); c.moveTo(-50, -30); c.lineTo(-6, -30); c.stroke();
      c.strokeStyle = '#4a4a50'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 4; i++) { const x = 60 + i * 9; c.moveTo(x, 12 + i * 3); c.lineTo(x, -140 + i * 6); } c.moveTo(58, -98); c.lineTo(90, -92); c.moveTo(58, -28); c.lineTo(90, -20); c.stroke(); c.strokeStyle = '#4a4a50'; c.lineWidth = 2; c.stroke();
      // lápides, a árvore seca, urna e velas no degrau
      for (const [x, s, a] of [[-238, 1, -0.06], [-196, 0.8, 0.12], [222, 0.95, 0.08], [266, 0.75, -0.1]]) { c.save(); c.translate(x, 12); c.rotate(a); c.scale(s, s); c.beginPath(); c.moveTo(-18, 0); c.lineTo(-18, -44); c.quadraticCurveTo(0, -64, 18, -44); c.lineTo(18, 0); c.closePath(); ink(c, '#8a8478', 2.6); strokes(c, [-9, -38, 9, -38, -9, -28, 9, -28, -9, -18, 6, -18], 1.4, 0.5); c.restore(); }
      c.save(); c.lineCap = 'round'; for (const [lw, col] of [[11, INK], [7, '#4e3e2e']]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(-282, 12); c.lineTo(-284, -110); c.moveTo(-284, -80); c.lineTo(-310, -120); c.moveTo(-284, -104); c.lineTo(-262, -150); c.moveTo(-270, -130); c.lineTo(-248, -134); c.stroke(); } c.restore();
      P.urn(c, r, 82, 12, 0.7); P.candles(c, r, -84, 12);
    },
  };

  // =================================================================================================================
  // COVIL DOS OSSOS (ermo)
  // =================================================================================================================
  function spear(c, x, y, len, a) { c.save(); c.translate(x, y); c.rotate(a); c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -len); c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#7a5632'; c.stroke(); poly(c, [-6, -len + 2, 0, -len - 22, 6, -len + 2]); ink(c, '#8a8478', 2); strokes(c, [-5, -len + 10, 5, -len + 6, -5, -len + 16, 5, -len + 12], 2, 1, '#c84a2a'); c.restore(); }
  function hideShield(c, x, y, s = 1) { c.beginPath(); c.arc(x, y, 30 * s, 0, 6.283); ink(c, '#b08858', 3); c.beginPath(); c.arc(x, y, 30 * s, 0, 6.283); c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + 8 * s, y - 30 * s, 24 * s, 60 * s); c.restore(); strokes(c, [x - 28 * s, y, x + 28 * s, y, x, y - 28 * s, x, y + 28 * s], 2.4, 0.8, '#5a3a22');
    c.fillStyle = '#c03a2a'; poly(c, [x - 14 * s, y - 10 * s, x - 4 * s, y + 12 * s, x + 2 * s, y - 2 * s, x + 14 * s, y - 12 * s, x + 6 * s, y + 14 * s]); c.fill(); c.beginPath(); c.arc(x, y, 30 * s, 0, 6.283); ink(c, null, 3); }
  function hornSkull(c, r, x, y, s = 1) { for (const d of [-1, 1]) { for (const [lw, col] of [[9 * s, INK], [5 * s, '#e8dcbc']]) { c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + d * 8 * s, y - 20 * s); c.quadraticCurveTo(x + d * 34 * s, y - 30 * s, x + d * 30 * s, y - 56 * s); c.stroke(); } } P.skull(c, r, x, y, 1.5 * s); }
  function boneChime(c, r, x, y0, len) { strokes(c, [x, y0, x, y0 + len], 1.6, 0.9, '#8a6a4a'); for (let i = 1; i <= 3; i++) { const y = y0 + i * len / 4; c.save(); c.translate(x, y); c.rotate((i % 2 ? 0.2 : -0.2)); c.beginPath(); c.rect(-14, -2.4, 28, 4.8); ink(c, '#e4d8bc', 1.4); c.restore(); } P.skull(c, r, x, y0 + len + 18, 0.75); }
  const covil = {
    far(c, tw, H, T, r) {
      grad(c, 0, 0, tw, H, mixc(T.wall2, '#000000', 0.5), T.wall2);
      // rocha em lascas: malha torta de pontos; cada quadrado vira dois triângulos de tons diferentes (a face de cima pega luz)
      const cols = Math.round(tw / 230), rows = 3, gx = tw / cols, gy = (H - 30) / rows, J = [];
      for (let j = 0; j <= rows; j++) { J[j] = []; for (let i = 0; i < cols; i++) J[j][i] = [i * gx + (r() - 0.5) * gx * 0.55, 30 + j * gy + (j && j < rows ? (r() - 0.5) * gy * 0.5 : 0)]; J[j][cols] = [J[j][0][0] + tw, J[j][0][1]]; }
      const tri = (a, b, d, col) => { for (const o of [0, -tw]) { if (o && Math.max(a[0], b[0], d[0]) <= tw) continue; poly(c, [a[0] + o, a[1], b[0] + o, b[1], d[0] + o, d[1]]); c.fillStyle = col; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(31,23,15,.55)'; c.stroke(); } };
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = J[j][i], b = J[j][i + 1], d = J[j + 1][i + 1], e = J[j + 1][i]; tri(a, b, e, sh(T.wall2, 0.04 + r() * 0.07)); tri(b, d, e, sh(T.wall2, -0.1 + r() * 0.06)); }
      // pinturas: mãos (vermelho e osso), zigue-zagues e círculos com ponto
      for (let i = 0; i < 2; i++) { const x = 100 + i * 520 + r() * 200, y = 170 + r() * 120, col = i === 0 ? 'rgba(196,58,42,.8)' : 'rgba(232,220,196,.75)'; for (let k = 0; k < 2 + Math.floor(r() * 2); k++) hand(c, x + k * 20 + (r() - 0.5) * 6, y + (r() - 0.5) * 12, 1.1, (r() - 0.5) * 0.6, col); }
      for (let i = 0; i < 1; i++) { const x = 40 + r() * (tw - 160), y = 110 + r() * 80, col = i % 2 ? 'rgba(232,220,196,.7)' : 'rgba(196,58,42,.75)'; c.save(); c.strokeStyle = col; c.lineWidth = 3.4; c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + k * 14, y + (k % 2) * 12); c.stroke(); c.beginPath(); c.arc(x + 100, y + 6, 9, 0, 6.283); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(x + 100, y + 6, 3, 0, 6.283); c.fill(); c.restore(); }
      // rachaduras em brasa (a regra do covil: calor)
      for (let i = 0; i < 2; i++) { const x = 160 + i * 540 + r() * 120, y = 60 + r() * 120, p = zig(r, x, y, 90 + r() * 110); ember(c, p); }
      // troféus: lanças encostadas, escudos de couro, crânio de chifres, chocalhos de osso pendurados do teto
      spear(c, 180 + r() * 60, H + 2, 230, 0.16);
      hideShield(c, 900 + r() * 40, H - 190);
      hornSkull(c, r, 560 + r() * 80, H - 250);
      boneChime(c, r, 360 + r() * 60, 60, 80 + r() * 40);
    },
    near(c, tw, H, T, r) {
      // teto em dentes afiados (a rocha do ermo racha em lascas, não pinga)
      const base = sh(T.wall, -0.42), f = wave(tw, 34, 6, 2, r() * 6.28);
      c.beginPath(); c.moveTo(0, 0); edge(c, tw, f); c.lineTo(tw, 0); c.closePath(); c.fillStyle = base; c.fill();
      for (let i = 0; i < 12; i++) { const x = (i + r() * 0.5) * tw / 12, w = 16 + r() * 22, h = 24 + r() * 56, top = f(x) - 4, col = sh(T.wall, -0.3 + r() * 0.12); W3(tw, x, w, r, xx => { poly(c, [xx - w / 2, top, xx + w / 2, top, xx + w * 0.1, top + h]); ink(c, col, 2.4); c.fillStyle = sh(col, -0.3); poly(c, [xx, top, xx + w / 2, top, xx + w * 0.1, top + h]); c.fill(); }); }
      // correntes com gancho
      for (let i = 0; i < 1; i++) { const x = 620 + r() * 80, len = 70 + r() * 60; c.save(); for (let y = 30; y < 30 + len; y += 9) { c.beginPath(); c.ellipse(x, y, (y / 9) % 2 < 1 ? 3 : 1.4, 5.5, 0, 0, 6.283); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#5a5652'; c.stroke(); } c.beginPath(); c.arc(x + 6, 36 + len, 7, 3.4, 1.6, true); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#6a6460'; c.stroke(); c.restore(); }
      // pedras em lascas e ossadas no pé da parede
      for (let i = 0; i < 4; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 4, w = 80 + r() * 70, hh = 40 + r() * 46, col = sh(T.wall, -0.1 + r() * 0.12); W3(tw, x, w / 2 + 50, r, (xx, rr) => { shard(c, rr, xx, H, w, hh, col); if (rr() < 0.6) P.bones(c, rr, xx + w * 0.6, H + 2, 0.8); }); }
    },
    ground(c, tw, y0, y1, T, r) {
      grad(c, 0, y0, tw, y1, '#5a3426', '#2c1a12');
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y0, tw, 6);
      for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(160,150,140,.16)'; c.beginPath(); c.ellipse(20 + r() * (tw - 40), y0 + 30 + r() * 90, 20 + r() * 30, 4 + r() * 4, 0, 0, 6.283); c.fill(); }      // cinza
      for (let i = 0; i < 3; i++) { const x = 30 + r() * (tw - 160), y = y0 + 24 + r() * 70, p = [x, y]; for (let k = 1; k < 6; k++) p.push(x + k * 22, y + (r() - 0.5) * 14); ember(c, p, 0.6); }
      for (let i = 0; i < 5; i++) { c.save(); c.translate(20 + r() * (tw - 40), y0 + 30 + r() * 90); c.rotate(r() * 3); c.beginPath(); c.rect(-10, -1.8, 20, 3.6); ink(c, '#d8ccb0', 1.2); c.restore(); }
    },
    front(c, tw, T, r) {
      for (let i = 0; i < 5; i++) { const x = (i + r() * 0.7) * tw / 5, w = 70 + r() * 60, hh = 36 + r() * 40, tusk = r() < 0.3; W3(tw, x, w, r, (xx, rr) => { shard(c, rr, xx, H0 + 8, w, hh, sh(T.wall2, -0.45));
        if (tusk) { for (const [lw, col] of [[10, INK], [6, '#8a7e64']]) { c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); c.moveTo(xx + w * 0.4, H0 + 4); c.quadraticCurveTo(xx + w * 0.7, H0 - 40, xx + w * 0.4, H0 - 70); c.stroke(); } } }); }
    },
    view(c, L, r) {
      c.fillStyle = night('#c46a42', L); for (const [x, w, h] of [[-120, 90, 50], [30, 120, 70], [110, 70, 40]]) { c.beginPath(); c.moveTo(x - w / 2 - 10, -40); c.lineTo(x - w / 2, -40 - h); c.lineTo(x + w / 2, -40 - h); c.lineTo(x + w / 2 + 10, -40); c.fill(); }
      c.fillStyle = night('#d08a52', L); c.fillRect(-160, -42, 320, 60); strokes(c, [-120, -20, -60, -20, 30, -6, 90, -6], 2, 0.35);
    },
    frame(c, T, r) {
      for (let i = 0; i < 4; i++) shard(c, r, -190 + (i % 2) * 40, 12, 150, 300 - i * 50, sh(T.wall, -0.05 - i * 0.05));
      for (let i = 0; i < 4; i++) shard(c, r, 190 - (i % 2) * 40, 12, 150, 290 - i * 50, sh(T.wall, -0.08 - i * 0.05));
      c.fillStyle = sh(T.wall, -0.32); c.beginPath(); c.moveTo(-220, -240); for (let x = -200; x <= 220; x += 26) c.lineTo(x, -300 + (x % 52 === 0 ? 28 : 0) + Math.abs(x) * 0.25); c.lineTo(220, -420); c.lineTo(-220, -420); c.closePath(); c.fill();
      hornSkull(c, r, 0, -282, 1.1);
    },
    // na estrada: rocha vermelha em lascas, as presas gigantes em arco, crânio de chifres, paliçada, estandarte, fogueira
    mouth(c, r, T) {
      const body = [-300, 12, -290, -90, -240, -170, -170, -220, -80, -262, 10, -276, 100, -250, 190, -214, 260, -140, 300, -40, 306, 12];
      poly(c, body); c.fillStyle = T.wall; c.fill(); c.save(); poly(c, body); c.clip();
      for (let i = 0; i < 26; i++) { const x = -300 + r() * 600, y = -280 + r() * 290, s = 50 + r() * 60; poly(c, [x, y, x + s * (0.4 + r() * 0.6), y + s * (0.2 + r() * 0.5), x + s * (r() - 0.3), y + s * (0.6 + r() * 0.5)]); c.fillStyle = sh(T.wall, -0.18 + r() * 0.3); c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); }
      ember(c, zig(r, -220, -180, 120), 0.8); ember(c, zig(r, 220, -150, 110), 0.8);
      for (let i = 0; i < 3; i++) hand(c, 150 + i * 22, -110 + (i % 2) * 8, 1.2, 0.2, 'rgba(196,58,42,.85)');
      c.restore(); poly(c, body); ink(c, null, 3);
      const hole = [-74, 12, -78, -90, -60, -128, -40, -118, -24, -150, 0, -136, 22, -158, 42, -126, 64, -134, 78, -88, 74, 12];
      poly(c, hole); let gr = c.createLinearGradient(0, -160, 0, 12); gr.addColorStop(0, '#060302'); gr.addColorStop(1, '#2a120a'); c.fillStyle = gr; c.fill(); ink(c, null, 3);
      // as presas: duas meias-luas grossas de osso saindo do chão e se encontrando por cima da boca
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 170, 12); c.quadraticCurveTo(d * 150, -170, d * 26, -232); c.quadraticCurveTo(d * 120, -150, d * 132, 12); c.closePath(); ink(c, '#e8dcbc', 3); c.save(); c.clip(); c.fillStyle = 'rgba(120,96,60,.35)'; c.beginPath(); c.moveTo(d * 170, 12); c.quadraticCurveTo(d * 156, -150, d * 26, -232); c.lineTo(d * 60, -200); c.quadraticCurveTo(d * 150, -130, d * 158, 12); c.fill(); c.restore(); strokes(c, [d * 160, -40, d * 136, -42, d * 152, -100, d * 126, -96, d * 124, -160, d * 100, -150], 2, 0.6); }
      hornSkull(c, r, 0, -228, 1.2);
      // paliçada de estacas, estandarte, crânios nas lanças, fogueira de pedras
      for (let i = 0; i < 6; i++) { const x = -296 + i * 17, h = 70 + (i % 3) * 14; poly(c, [x - 7, 14, x - 7, -h + 12, x, -h, x + 7, -h + 12, x + 7, 14]); ink(c, sh('#7a5632', (i % 2) * 0.08), 2.4); }
      strokes(c, [-300, -30, -196, -30], 3, 0.8, '#5a3a22');
      c.beginPath(); c.rect(252, -170, 7, 184); ink(c, '#6a4a2e', 2.2); poly(c, [259, -166, 300, -160, 296, -100, 278, -110, 259, -96]); ink(c, '#a8322a', 2.4); c.fillStyle = '#e8dcbc'; poly(c, [270, -150, 288, -146, 280, -118]); c.fill();
      for (const x of [-180, 208]) { c.beginPath(); c.rect(x - 2.5, -120, 5, 134); ink(c, '#6a4a2e', 2); P.skull(c, r, x, -112, 1.1); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; rock(c, r, 120 + Math.cos(a) * 26, 14 + Math.sin(a) * 4, 16, 12, '#5a4a40', 1.8); } strokes(c, [102, 4, 138, -4, 104, -4, 136, 4], 6, 1, '#4a2e1c'); c.fillStyle = '#ff8a30'; c.beginPath(); c.ellipse(120, 0, 12, 5, 0, 0, 6.283); c.fill();
      P.bones(c, r, -140, 14, 0.8);
    },
  };

  // =================================================================================================================
  // RUÍNA DAS RAÍZES (bosque)
  // =================================================================================================================
  const ST_RU = '#8e9682';      // pedra élfica, clara e puxada para o verde
  // nicho élfico em arco de ponta, ACIMA do chão (com peitoril): a árvore entalhada, raízes entrando ou cogumelos no peitoril
  function elfNiche(c, rr, x, H, kind) {
    const top = 120, base = H - 96;
    lancet(c, x, top - 10, 118, base + 8); ink(c, sh(ST_RU, 0.06), 2.6);
    lancet(c, x, top, 96, base); const gr = c.createLinearGradient(0, top, 0, base); gr.addColorStop(0, '#141a12'); gr.addColorStop(1, '#243020'); c.fillStyle = gr; c.fill(); ink(c, null, 2.2);
    c.save(); lancet(c, x, top, 96, base); c.clip();
    if (kind === 0) {           // a árvore da vida entalhada na pedra do fundo do nicho
      const tc = '#55624c'; c.fillStyle = tc; c.beginPath(); c.moveTo(x - 6, base); c.lineTo(x - 4, base - 70); c.lineTo(x + 4, base - 70); c.lineTo(x + 6, base); c.fill();
      for (const [dx, dy, rx] of [[0, -120, 34], [-22, -100, 22], [22, -102, 22], [0, -92, 20]]) { c.beginPath(); c.ellipse(x + dx, base + dy, rx, rx * 0.8, 0, 0, 6.283); c.fill(); }
      c.fillStyle = 'rgba(200,230,180,.14)'; c.beginPath(); c.ellipse(x - 10, base - 132, 16, 9, 0, 0, 6.283); c.fill();
    } else if (kind === 1) {    // raízes entrando pelo nicho
      root(c, x - 20, top - 10, x - 10, base + 6, 9, 30); root(c, x + 16, top, x + 30, base + 6, 6, -24);
    } else { c.fillStyle = 'rgba(120,230,200,.12)'; c.beginPath(); c.ellipse(x, base, 50, 40, 0, 0, 6.283); c.fill(); }
    c.restore();
    c.beginPath(); c.rect(x - 64, base, 128, 10); ink(c, sh(ST_RU, 0.12), 2.4);                     // peitoril
    if (kind === 2) for (let i = 0; i < 5; i++) shroom(c, x - 36 + i * 18, base, 0.8 + (i % 2) * 0.4);
    strokes(c, [x - 20, top + 30, x - 12, top + 22, x - 12, top + 22, x - 4, top + 28, x + 4, top + 28, x + 12, top + 20], 1.6, 0.4, sh(ST_RU, 0.3));
  }
  const ruina = {
    far(c, tw, H, T, r) {
      grad(c, 0, 0, tw, H, '#1a2218', '#2c3626');
      courses(c, tw, 58, H, 72, 170, r, (x, y, w, h, row, rr) => block(c, x, y, w, h, sh(ST_RU, -0.24 + rr() * 0.06), rr, 0.08));
      // friso de letras élficas (curvas e luas) entre duas molduras
      c.fillStyle = sh(ST_RU, -0.1); c.fillRect(0, 60, tw, 30); strokes(c, [0, 60, tw, 60, 0, 90, tw, 90], 2.2, 1);
      c.save(); c.strokeStyle = sh(ST_RU, -0.38); c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (let x = 12; x < tw - 12; x += 22) { const k = Math.floor(r() * 3); if (k === 0) { c.moveTo(x, 68); c.bezierCurveTo(x + 10, 68, x - 4, 82, x + 8, 82); } else if (k === 1) { c.moveTo(x + 8, 68); c.arc(x + 4, 75, 7, -1, 2.2); } else { c.moveTo(x, 82); c.lineTo(x + 4, 68); c.lineTo(x + 9, 82); } } c.stroke(); c.restore();
      // os nichos e as colunetas entre eles
      for (let i = 0; i < 3; i++) { const x = (i + 0.5) * tw / 3, kind = i % 3; W3(tw, x, 70, r, (xx, rr) => elfNiche(c, rr, xx, H, kind)); }
      for (let i = 0; i < 3; i++) { const x = i * tw / 3; W3(tw, x, 16, r, xx => { c.beginPath(); c.rect(xx - 8, 96, 16, H - 96); ink(c, sh(ST_RU, 0.1), 2.2); c.fillStyle = sh(ST_RU, -0.2); c.fillRect(xx + 2, 98, 5, H - 100); poly(c, [xx - 16, 96, xx + 16, 96, xx + 8, 112, xx - 8, 112]); ink(c, sh(ST_RU, 0.16), 2); for (const d of [-1, 1]) { c.fillStyle = '#5f8f44'; c.beginPath(); c.ellipse(xx + d * 12, 104, 7, 3.4, d * 0.5, 0, 6.283); c.fill(); } }); }
      // musgo subindo do pé e descendo do friso
      for (let i = 0; i < 6; i++) { const x = r() * tw, top = r() < 0.5; W3(tw, x, 40, r, (xx, rr) => moss(c, rr, xx, top ? 96 + rr() * 14 : H - 10 - rr() * 30, 40 + rr() * 40)); }
      // as raízes enormes que atravessam a parede, de cima até o chão
      for (let i = 0; i < 2; i++) { const x = 300 + i * 520 + r() * 60, x1 = x + (r() - 0.5) * 160, w = 16 + r() * 8, b = (r() - 0.5) * 140, x2 = x + 40 + r() * 40; W3(tw, Math.min(x, x1), 160, r, (xx) => { const dx = xx - Math.min(x, x1); root(c, x + dx, 0, x1 + dx, H + 4, w, b); root(c, x + dx + 4, 140, x2 + dx, 260, w * 0.45, -40); }); }
      // fachos de luz entrando pelos buracos do teto
      c.fillStyle = 'rgba(230,255,200,.07)'; for (let i = 0; i < 2; i++) { const x = 200 + i * 520 + r() * 80; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x + 220, H); c.lineTo(x + 120, H); c.closePath(); c.fill(); }
    },
    near(c, tw, H, T, r) {
      // teto partido: buracos com a luz verde do bosque e folhas; raízes e cipós pendurados
      const base = '#3a4434', f = wave(tw, 40, 8, 3, r() * 6.28);
      c.beginPath(); c.moveTo(0, 0); edge(c, tw, f); c.lineTo(tw, 0); c.closePath(); c.fillStyle = base; c.fill(); c.beginPath(); edge(c, tw, f); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
      for (let i = 0; i < 2; i++) { const x = 200 + i * 500 + r() * 60, w = 70 + r() * 40; c.beginPath(); c.ellipse(x, 14, w / 2, 16, 0, 0, 6.283); c.fillStyle = '#b8d890'; c.fill(); c.fillStyle = '#6a9a48'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x - w / 2 + k * w / 5, 6 + (k % 2) * 8, 10, 6, 0, 0, 6.283); c.fill(); } c.beginPath(); c.ellipse(x, 14, w / 2, 16, 0, 0, 6.283); ink(c, null, 2.4); }
      for (let i = 0; i < 3; i++) { const x = r() * tw; W3(tw, x, 50, r, (xx, rr) => P.vines(c, rr, xx, 34, 2, 70 + rr() * 50)); }
      for (let i = 0; i < 2; i++) { const x = r() * tw, l = 60 + r() * 60; W3(tw, x, 40, r, xx => root(c, xx, 30, xx + 20, 30 + l, 5, 16)); }
      // tambores de coluna caídos, montes de musgo, samambaias
      for (let i = 0; i < 4; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 4, k = r(); W3(tw, x, 80, r, (xx, rr) => {
        if (k < 0.45) { c.beginPath(); c.rect(xx - 44, H - 34, 88, 34); ink(c, sh(ST_RU, -0.1), 2.6); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(xx + 14, H - 34, 30, 34); c.beginPath(); c.ellipse(xx - 44, H - 17, 8, 17, 0, 0, 6.283); ink(c, sh(ST_RU, 0.06), 2.2); moss(c, rr, xx, H - 34, 50); }
        else if (k < 0.75) { pebble(c, xx, H, 100, 36, '#3e5a30', false); moss(c, rr, xx - 10, H - 30, 60); }
        else fern(c, xx, H + 2, 1.1, '#4e7a3a'); }); }
    },
    ground(c, tw, y0, y1, T, r) {
      grad(c, 0, y0, tw, y1, '#4e5440', '#262a1e');
      const rows = [y0 + 4, y0 + 22, y0 + 46, y0 + 80, y1 + 2];
      for (let i = 0; i < rows.length - 1; i++) { const ya = rows[i], yb = rows[i + 1], n = 4, off = r() * tw / n; c.fillStyle = sh('#6e7460', -i * 0.06 + r() * 0.05); c.fillRect(0, ya, tw, yb - ya);
        c.strokeStyle = '#3e6a32'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, ya); c.lineTo(tw, ya); for (let k = 0; k < n; k++) { const x = (off + k * tw / n) % tw; c.moveTo(x, ya); c.lineTo(x, yb); } c.stroke();
        c.strokeStyle = INK; c.lineWidth = 1.2; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1; }
      for (let i = 0; i < 4; i++) { const x = 10 + r() * (tw - 30); weed(c, r, x, y0 + 30 + r() * 90, 2, '#4e7a3a'); }
      for (let i = 0; i < 6; i++) { c.fillStyle = ['#b8862e', '#8a5a2a', '#a8a03a'][i % 3]; c.beginPath(); c.ellipse(10 + r() * (tw - 20), y0 + 20 + r() * 100, 4, 2, r() * 3, 0, 6.283); c.fill(); }
    },
    front(c, tw, T, r) { for (let i = 0; i < 5; i++) { const x = (i + r() * 0.7) * tw / 5, k = r() < 0.6; W3(tw, x, 70, r, (xx, rr) => { if (k) fern(c, xx, H0 + 10, 1.5, '#1e2c18'); else pebble(c, xx, H0 + 8, 110, 36, '#1e2618', false); }); } },
    hole: [-104, 8, -104, -170, -86, -238, -40, -284, 0, -300, 40, -284, 86, -238, 104, -170, 104, 8],
    view(c, L, r) {
      c.fillStyle = night('#7aa05a', L); c.fillRect(-120, -60, 240, 80);
      for (const [x, w, col] of [[-80, 16, '#4a3a2a'], [-20, 22, '#5a4632'], [56, 18, '#4a3a2a']]) { c.fillStyle = night(col, L); c.fillRect(x - w / 2, -240, w, 200); }
      c.fillStyle = night('#4e7a3a', L); for (const [x, y, rx] of [[-80, -200, 70], [0, -250, 80], [70, -190, 66]]) { c.beginPath(); c.ellipse(x, y, rx, rx * 0.6, 0, 0, 6.283); c.fill(); }
      c.fillStyle = 'rgba(255,250,210,.25)'; c.fillRect(-120, -300, 240, 300);
    },
    frame(c, T, r) {
      c.fillStyle = '#2c3626'; c.fillRect(-260, -420, 520, 440);
      for (let y = -400; y < 20; y += 72) for (let x = -260 + ((y / 72) % 2 ? 0 : 60); x < 260; x += 140) block(c, x, y, 140, 72, sh(ST_RU, -0.3 + ((x + y) % 7) * 0.012), r, 0.2);
      lancet(c, 0, -318, 240, 20); c.lineWidth = 22; c.strokeStyle = INK; c.stroke(); c.lineWidth = 16; c.strokeStyle = sh(ST_RU, 0.04); c.stroke();
      P.vines(c, r, -40, -300, 4, 130); root(c, 120, -420, 100, 20, 14, -40);
    },
    // na estrada: uma árvore enorme montada em cima do arco élfico, as raízes descendo pelos lados até o chão
    mouth(c, r, T) {
      rock(c, r, 0, 12, 440, 180, '#4e5a44'); rock(c, r, -190, 12, 200, 120, '#46523e'); rock(c, r, 196, 12, 220, 130, '#4a5640');
      // o tronco e a copa (inteira dentro do desenho)
      poly(c, [-40, -170, -30, -270, 34, -270, 50, -170]); ink(c, '#5e4630', 3); c.fillStyle = 'rgba(0,0,0,.2)'; poly(c, [10, -270, 34, -270, 50, -170, 22, -170]); c.fill();
      for (const [x, y, rx, ry, col] of [[-90, -280, 90, 46, '#3e6a32'], [80, -284, 96, 48, '#3e6a32'], [0, -298, 120, 40, '#4e7a3a'], [-150, -250, 60, 32, '#46723a'], [150, -252, 64, 30, '#46723a']]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.283); ink(c, col, 3); c.fillStyle = '#6a9a48'; c.beginPath(); c.ellipse(x - rx * 0.3, y - ry * 0.3, rx * 0.3, ry * 0.25, 0, 0, 6.283); c.fill(); }
      // o arco élfico (pedra clara entalhada) com a boca escura
      lancet(c, 0, -228, 210, 12); ink(c, ST_RU, 3); lancet(c, 0, -196, 150, 12); let gr = c.createLinearGradient(0, -196, 0, 12); gr.addColorStop(0, '#060805'); gr.addColorStop(1, '#16200f'); c.fillStyle = gr; c.fill(); ink(c, null, 3);
      strokes(c, [-90, -60, -78, -70, -90, -110, -78, -120, 90, -60, 78, -70, 90, -110, 78, -120, -40, -206, -20, -214, 20, -214, 40, -206], 1.8, 0.5);
      // as raízes abraçando o arco e o morro
      root(c, -30, -176, -130, 12, 16, -60); root(c, 36, -176, 132, 12, 15, 60); root(c, -20, -176, -230, 6, 10, -90); root(c, 30, -176, 236, 8, 10, 90); root(c, 0, -176, -60, -120, 7, -20);
      for (let i = 0; i < 9; i++) moss(c, r, -200 + r() * 400, -150 + r() * 150, 40);
      P.vines(c, r, 0, -190, 5, 110);
      // estátua quebrada, tambor de coluna caído, cogumelos que brilham
      P.statue(c, r, -250, 12, 0.6); c.beginPath(); c.rect(190, -22, 80, 34); ink(c, ST_RU, 2.6); c.beginPath(); c.ellipse(190, -5, 8, 17, 0, 0, 6.283); ink(c, sh(ST_RU, 0.08), 2.2); moss(c, r, 230, -22, 50);
      for (let i = 0; i < 6; i++) shroom(c, -150 + i * 20 + (i > 2 ? 250 : 0), 12, 0.9 + (i % 2) * 0.4);
    },
  };

  // =================================================================================================================
  // MINA ESQUECIDA (serra)
  // =================================================================================================================
  // painel de runas anãs: pedra alisada com moldura e runas de traços retos
  function runes(c, rr, x, y, w, h) {
    c.beginPath(); c.rect(x - w / 2, y, w, h); ink(c, '#6a6a72', 2.6); c.beginPath(); c.rect(x - w / 2 + 6, y + 6, w - 12, h - 12); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
    c.save(); c.strokeStyle = '#2a2a30'; c.lineWidth = 2.4; c.lineCap = 'square'; c.beginPath();
    const n = Math.floor((w - 24) / 18); for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const gx = x - w / 2 + 14 + i * 18, gy = y + 14 + row * (h - 24) / 2, s = (h - 36) / 2; const k = Math.floor(rr() * 5);
      c.moveTo(gx + 6, gy); c.lineTo(gx + 6, gy + s); if (k === 0) { c.moveTo(gx + 6, gy); c.lineTo(gx + 12, gy + s * 0.4); } else if (k === 1) { c.moveTo(gx, gy + s * 0.3); c.lineTo(gx + 12, gy + s * 0.6); } else if (k === 2) { c.moveTo(gx + 6, gy + s * 0.5); c.lineTo(gx, gy + s); c.moveTo(gx + 6, gy + s * 0.5); c.lineTo(gx + 12, gy + s); } else if (k === 3) { c.moveTo(gx, gy); c.lineTo(gx + 12, gy); } else { c.moveTo(gx + 6, gy + s * 0.3); c.lineTo(gx + 12, gy); } }
    c.stroke(); c.restore();
    c.fillStyle = 'rgba(140,200,255,.1)'; c.fillRect(x - w / 2 + 7, y + 7, w - 14, h - 14);
  }
  // esteio de madeira (de cima a baixo) com cinta de ferro
  function post(c, x, y0, y1, w = 26) { c.beginPath(); c.rect(x - w / 2, y0, w, y1 - y0); ink(c, '#7a5632', 3); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 2, y0 + 2, w / 2 - 3, y1 - y0 - 4); strokes(c, [x - w * 0.25, y0 + 20, x - w * 0.22, y1 - 30], 1.4, 0.3); c.fillStyle = '#48423e'; for (const yy of [y0 + 30, y1 - 44]) c.fillRect(x - w / 2 - 1, yy, w + 2, 6); }
  const mina = {
    far(c, tw, H, T, r) {
      grad(c, 0, 0, tw, H, mixc(T.wall2, '#000000', 0.55), T.wall2);
      rawRock(c, tw, H, T, r, 5);
      // camadas inclinadas e marcas de picareta (a pedra foi cavada, não gasta pela água)
      const s1 = []; for (let i = 0; i < 7; i++) { const x = r() * tw, y = 110 + r() * (H - 160); s1.push(x, y, x + 80 + r() * 60, y - 30 - r() * 20); } strokes(c, s1, 2, 0.3);
      const s2 = []; for (let i = 0; i < 6; i++) { const x = 20 + r() * (tw - 60), y = 120 + r() * (H - 170); for (let k = 0; k < 3; k++) s2.push(x + k * 7, y, x + k * 7 + 6, y + 12); } strokes(c, s2, 2, 0.45);
      const m = ['ferro', 'ouro', 'prata']; for (let i = 0; i < 3; i++) { const x = 120 + (i + r() * 0.6) * (tw - 240) / 3, y = 170 + r() * 150; orevein(c, r, x - 70, y, x + 70, y + (r() - 0.5) * 40, m[i], 2, 0.9); }
      for (let i = 0; i < 2; i++) { const x = 250 + i * 520 + r() * 60, y = H - 30 - r() * 40; for (let k = 0; k < 3; k++) crystal(c, x + (k - 1) * 10, y, 8, 18 + k * 6, (k - 1) * 0.4, '#86c4ee', 1.6); }
      runes(c, r, tw / 4 + tw / 8, 150, 128, 70);
      // o escoramento: pranchas deitadas no teto, a viga-mestra correndo a galeria e os esteios a cada vão (sem vão escuro entre eles)
      for (let y = 4; y < 62; y += 14) { c.fillStyle = sh('#5e4228', ((y / 14) % 2) * 0.06); c.fillRect(0, y, tw, 13); strokes(c, [0, y, tw, y], 1.6, 0.8); }
      for (let x = 50; x < tw; x += 100) strokes(c, [x, 4, x, 62], 1.4, 0.4);
      c.beginPath(); c.rect(-10, 62, tw + 20, 28); ink(c, '#86603a', 3); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, 76, tw, 14);
      for (let b = 0; b < 4; b++) { const x = b * tw / 4 + 40; W3(tw, x, 80, r, xx => { post(c, xx, 90, H + 2); for (const d of [-1, 1]) { strokes(c, [xx + d * 12, 150, xx + d * 60, 92], 11, 1, INK); strokes(c, [xx + d * 12, 150, xx + d * 60, 92], 7, 1, '#6a4a2a'); } }); }
    },
    near(c, tw, H, T, r) {
      // corrente com roldana e balde, e no pé da parede: minério caído, pranchas empilhadas e sacos
      for (let i = 0; i < 1; i++) { const x = 720 + r() * 60, len = 90 + r() * 60; strokes(c, [x, 90, x, 90 + len], 2, 0.9, '#8a7a5a'); c.beginPath(); c.arc(x, 96, 9, 0, 6.283); ink(c, '#5a5652', 2.2); poly(c, [x - 14, 90 + len, x + 14, 90 + len, x + 11, 116 + len, x - 11, 116 + len]); ink(c, '#6a4a2e', 2.2); strokes(c, [x - 13, 100 + len, x + 13, 100 + len], 2.4, 1, '#48423e'); }
      for (let i = 0; i < 4; i++) { const x = (i + 0.2 + r() * 0.6) * tw / 4, k = r(); W3(tw, x, 80, r, (xx, rr) => {
        if (k < 0.45) P.orepile(c, rr, xx, H, 1, rr() < 0.5 ? 'ferro' : 'ouro');
        else if (k < 0.75) { for (let j = 0; j < 4; j++) { c.beginPath(); c.rect(xx - 60 + j * 4, H - 10 - j * 10, 120 - j * 8, 10); ink(c, sh('#6a4a2c', (j % 2) * 0.08), 2); } }
        else for (let j = 0; j < 2; j++) { c.beginPath(); c.ellipse(xx + j * 34, H - 20, 20, 22, 0, 0, 6.283); ink(c, '#a08a62', 2.4); strokes(c, [xx + j * 34 - 6, H - 40, xx + j * 34 + 6, H - 40], 3, 1, '#6a5a3a'); } }); }
    },
    ground(c, tw, y0, y1, T, r) {
      grad(c, 0, y0, tw, y1, sh(T.floor, -0.2), sh(T.floor, -0.5));
      for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(0.06 + r() * 0.1).toFixed(3)})`; c.beginPath(); c.ellipse(r() * tw, y0 + 10 + r() * (y1 - y0 - 12), 1.5 + r() * 3, 1 + r() * 1.6, 0, 0, 6.283); c.fill(); }
      // o trilho corre a galeria inteira: dormentes de madeira e os dois trilhos (emendam na ponta: 12 dormentes por tile)
      const ry = y0 + 22; for (let i = 0; i < 12; i++) { const x = i * tw / 12; c.beginPath(); c.rect(x + 4, ry - 6, 16, 16); ink(c, '#5a3e24', 1.8); }
      for (const [yy, lw] of [[ry - 2, 4], [ry + 8, 5]]) { strokes(c, [0, yy, tw, yy], lw + 3, 1, INK); strokes(c, [0, yy, tw, yy], lw, 1, '#7a7670'); strokes(c, [0, yy - lw * 0.3, tw, yy - lw * 0.3], 1, 0.7, '#b8b4ac'); }
      for (let i = 0; i < 4; i++) nugget(c, r, 20 + r() * (tw - 40), y0 + 50 + r() * 70, 3 + r() * 2, METAL[['ferro', 'ouro', 'cobre', 'prata'][i]]);
    },
    front(c, tw, T, r) { for (let i = 0; i < 5; i++) { const x = (i + r() * 0.7) * tw / 5, w = 80 + r() * 60, hh = 26 + r() * 28; W3(tw, x, w / 2 + 6, r, (xx, rr) => rock(c, rr, xx, H0 + 6, w, hh, sh(T.wall2, -0.45))); } },
    view(c, L, r) {
      c.fillStyle = night('#8a96aa', L); poly(c, [-160, -40, -100, -170, -40, -90, 20, -210, 90, -110, 160, -180, 160, -40]); c.fill();
      c.fillStyle = night('#f2f4f8', L, 0.5); poly(c, [-118, -140, -100, -170, -84, -140]); c.fill(); poly(c, [-4, -160, 20, -210, 44, -160]); c.fill(); poly(c, [136, -150, 160, -180, 160, -150]); c.fill();
      c.fillStyle = night('#dde4ee', L, 0.6); c.fillRect(-160, -42, 320, 60);
    },
    frame(c, T, r) {
      rock(c, r, -190, 12, 170, 340, T.wall); rock(c, r, 190, 12, 170, 320, sh(T.wall, -0.06)); c.fillStyle = sh(T.wall, -0.3); c.fillRect(-260, -420, 520, 130);
      post(c, -150, -300, 12, 34); post(c, 150, -300, 12, 34); c.beginPath(); c.rect(-196, -330, 392, 34); ink(c, '#86603a', 3); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(-196, -312, 392, 16);
    },
    // na estrada: portal anão de pedra entalhado na montanha, com o rosto de barba em cima; trilho saindo para o vagonete
    mouth(c, r, T) {
      const mt = [-312, 12, -300, -110, -250, -200, -170, -262, -60, -300, 40, -306, 140, -276, 230, -214, 290, -120, 310, 12];
      poly(c, mt); c.fillStyle = T.wall; c.fill(); c.save(); poly(c, mt); c.clip();
      const sl = []; for (let i = 0; i < 16; i++) { const x = -300 + r() * 600, y = -280 + r() * 280; sl.push(x, y, x + 70, y - 26); } strokes(c, sl, 2, 0.35);
      c.fillStyle = '#eef2f6'; c.beginPath(); c.moveTo(-200, -230); c.lineTo(-170, -262); c.lineTo(-60, -300); c.lineTo(40, -306); c.lineTo(140, -276); c.lineTo(200, -236); for (let x = 200; x >= -200; x -= 25) c.lineTo(x, -236 - (x % 50 === 0 ? 0 : 14) + Math.abs(x) * -0.05); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      orevein(c, r, -260, -120, -170, -100, 'ferro', 2, 0.8); orevein(c, r, 180, -160, 270, -140, 'ouro', 2, 0.8);
      c.restore(); poly(c, mt); ink(c, null, 3);
      const stn = '#8a8a90';
      // os pilares quadrados entalhados com divisas, a verga com runas e o rosto de barba em cima
      for (const d of [-1, 1]) { const x0 = d < 0 ? -140 : 82; c.beginPath(); c.rect(x0, -196, 58, 208); ink(c, stn, 3); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x0 + 34, -196, 24, 208); c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); for (let k = 0; k < 4; k++) { const y = -170 + k * 44; c.moveTo(x0 + 8, y); c.lineTo(x0 + 29, y - 14); c.lineTo(x0 + 50, y); } c.stroke(); c.beginPath(); c.rect(x0 - 6, -12, 70, 24); ink(c, sh(stn, 0.1), 2.4); }
      c.beginPath(); c.rect(-166, -236, 332, 42); ink(c, sh(stn, 0.06), 3); runes(c, r, 0, -232, 300, 34);
      // o rosto: elmo de abas, sobrancelha pesada, olhos fundos, nariz largo e a barba em degraus descendo sobre a verga
      c.beginPath(); c.rect(-40, -302, 80, 66); ink(c, stn, 3); poly(c, [-52, -300, 0, -326, 52, -300]); ink(c, sh(stn, 0.1), 3);
      c.beginPath(); c.rect(-34, -284, 68, 10); ink(c, sh(stn, -0.1), 2.2); c.fillStyle = '#141416'; c.fillRect(-24, -272, 14, 8); c.fillRect(10, -272, 14, 8); poly(c, [-8, -270, 8, -270, 12, -252, -12, -252]); ink(c, sh(stn, 0.08), 2);
      for (let k = 0; k < 4; k++) { const w = 74 - k * 14, y = -248 + k * 14; poly(c, [-w / 2, y, w / 2, y, w / 2 - 6, y + 14, -w / 2 + 6, y + 14]); ink(c, sh(stn, -0.04 + (k % 2) * 0.08), 2.2); }
      // a boca da galeria: escura, com um esteio lá dentro (dá a fundura) e o trilho saindo
      const hole = [-82, 12, -82, -194, 82, -194, 82, 12]; poly(c, hole); let gr = c.createLinearGradient(0, -194, 0, 12); gr.addColorStop(0, '#040405'); gr.addColorStop(1, '#18181c'); c.fillStyle = gr; c.fill();
      c.save(); poly(c, hole); c.clip(); c.globalAlpha = 0.45; post(c, -46, -150, 12, 14); post(c, 46, -150, 12, 14); c.beginPath(); c.rect(-60, -162, 120, 14); ink(c, '#5a4024', 2); c.restore(); poly(c, hole); ink(c, null, 3);
      P.rails(c, r, 140, 16, 300); P.cart(c, r, 226, 16);
      // lenha empilhada, lanterna no poste, cristal no pé da pedra
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) { c.beginPath(); c.arc(-260 + i * 22 + j * 11, 2 - j * 20, 10, 0, 6.283); ink(c, '#8a6a44', 2.2); c.beginPath(); c.arc(-260 + i * 22 + j * 11, 2 - j * 20, 4, 0, 6.283); c.lineWidth = 1.2; c.strokeStyle = '#5a3e24'; c.stroke(); }
      c.beginPath(); c.rect(-196, -120, 6, 132); ink(c, '#5a4024', 2); strokes(c, [-193, -116, -176, -116], 4, 1, '#3a3430'); c.beginPath(); c.rect(-182, -112, 14, 18); ink(c, '#e8c060', 2);
      P.crystals(c, r, -150, 12, 0.5, '#86c4ee');
    },
  };

  R.CaveKinds = { gruta, cripta, covil, ruina, mina };
})(typeof window !== 'undefined' ? window : globalThis);
