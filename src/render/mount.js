/* Montarias desenhadas — cavalo, lobo, carneiro e cervo, no traço dos gladiadores (o mesmo dos bichos da estrada, src/render/road.js:
 * contorno grosso, cor chapada com UMA sombra embaixo, olho branco com pupila e pálpebra, nenhuma hachura). Cada um tem uma silhueta
 * que se lê de longe, no escuro: o pescoço comprido e a crina trançada com fita azul do cavalo; a juba eriçada, as presas e o rabo
 * cheio do lobo; a lã em cachos e o chifre enrolado do carneiro; a galhada grande com folhas do cervo branco. A sela e o pano têm as
 * cores da cidade de cada um (azul do Porto, vermelho de Gorkhal, bronze com runas de Kharzum, verde de Sylvaneth).
 * As duas de fora: o pégaso (o cavalo em branco e ouro, asas que dobram sobre o flanco e abrem no voo, um aro sobre a cabeça) e a
 * pantera (lombo baixo, duas caudas de fumaça, listras e olhos acesos — sem a luz, um bicho preto sumia no chão do Avesso).
 *
 * Camadas, para o herói sentar NO bicho (não na frente dele): draw(layer 'back') = sombra e as pernas do lado de lá; depois a perna
 * de longe do herói; draw(layer 'front') = pernas de cá, rabo, corpo, sela, pescoço e cabeça; as rédeas; e o resto do herói por cima
 * (a perna de perto cai sobre o flanco). drawRider() faz a sequência inteira.
 * Passo: a fase vem da distância andada (o casco não desliza no chão). Trote em pares diagonais; galope com as duas da frente e as
 * duas de trás quase juntas e o lombo balançando. Parado: respira, abana o rabo, mexe a orelha; de vez em quando o cavalo bate o
 * casco, o lobo fareja, o carneiro rumina e o cervo levanta a cabeça. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, { clamp, lerp } = AoB;
  const { leg, eye, hide, ear, poly, ink, strokes, sh, INK, OL } = R.Road.toon;

  // B = altura da barriga, T = do lombo (y para cima é negativo, o chão é 0); r0..ch = anca..peito; fx/hx = pernas da frente/de trás;
  // lf/lh = grossura das pernas (em cima, embaixo); seat = onde fica a pelve do cavaleiro; stride = passos por ciclo (unidades andadas
  // num ciclo de trote; o galope é 1,7 vez mais comprido). Medidas a partir do herói (humano: quadril a 76 do chão, perna de 65):
  // sentado a ~100, o pé do herói cai um palmo abaixo da barriga do cavalo, como numa sela de verdade.
  const SPEC = {
    cavalo: { B: -56, T: -95, r0: -66, ch: 60, fx: 40, hx: -46, lf: [12, 7], lh: [17, 7], seat: [-10, -100], stride: 150, hs: 1.15,
      col: '#9c5f36', dark: '#3a2416', belly: '#c99263', hoof: '#2a1f18', cloth: '#3d7fc0', trim: '#e9c25a', rein: '#4a2a16' },
    lobo: { B: -46, T: -80, r0: -58, ch: 54, fx: 36, hx: -42, lf: [12, 8], lh: [15, 8], seat: [-6, -86], stride: 128, hs: 1.1,
      col: '#7e7973', dark: '#3a3632', belly: '#d2cbbf', cloth: '#a8322c', trim: '#ece2c8', rein: '#3a2a20' },
    carneiro: { B: -40, T: -74, r0: -54, ch: 48, fx: 30, hx: -36, lf: [14, 9], lh: [17, 9], seat: [-6, -80], stride: 112, hs: 1.28,
      col: '#ece3ce', dark: '#4a3c30', belly: '#cfc1a2', hoof: '#2a1f18', cloth: '#c47a2a', trim: '#8fd3ff', rein: '#4a2a16' },
    cervo: { B: -52, T: -88, r0: -56, ch: 52, fx: 36, hx: -40, lf: [9, 5.5], lh: [13, 5.5], seat: [-8, -93], stride: 150, hs: 1.15,
      col: '#f1ece2', dark: '#8a90a2', belly: '#ffffff', hoof: '#4a4038', cloth: '#4f8a52', trim: '#e6d6ae', rein: '#5a7a3a' },
    pegaso: { B: -56, T: -95, r0: -66, ch: 60, fx: 40, hx: -46, lf: [12, 7], lh: [17, 7], seat: [-10, -100], stride: 150, hs: 1.15,
      col: '#f7f3ea', shade: '#d3cce6', dark: '#e8b442', belly: '#ffffff', hoof: '#c99a3a', cloth: '#5b7fd0', trim: '#f6cd58', rein: '#8a6a2a' },
    pantera: { B: -42, T: -76, r0: -60, ch: 56, fx: 38, hx: -44, lf: [13, 9], lh: [18, 9], seat: [-8, -82], stride: 140, hs: 1.15,
      col: '#33224f', shade: '#1e1233', dark: '#140c24', belly: '#4e3876', cloth: '#7a2a80', trim: '#f09ad0', rein: '#c83a8a', glow: '#c088ff' },
  };
  /** Quem anda de pata (a frente reta, o pé redondo) em vez de casco. */
  const PAWS = { lobo: 1, pantera: 1 };

  /** Balanço do corpo num instante: { bob (y), rot (giro do lombo) }. gait: 0 parado, 1 trote, 2 galope; p = fase. */
  function sway(kind, gait, p, t, air) {
    if (air) return { bob: Math.sin(t * 11 - 1.6) * 5, rot: -0.035 + Math.sin(t * 2.3) * 0.02 };      // voando: o corpo sobe a cada batida
    if (gait >= 2) return { bob: -(0.5 + 0.5 * Math.sin(p - 0.9)) * 8, rot: Math.sin(p) * 0.045 };
    if (gait >= 1) return { bob: -Math.abs(Math.sin(p)) * 3.2, rot: Math.sin(p * 2) * 0.008 };
    return { bob: Math.sin(t * 2.1) * 0.6, rot: 0 };
  }
  // perna q: posição no ciclo (0..2π). Apoio de q=0 a π (o pé no chão vai para trás), voo de π a 2π (sobe e vai para a frente).
  // A = quanto a perna gira para a frente/trás, U = quanto o joelho dobra no voo. Três gomos (casco) ou dois (pata).
  const swingF = (q, A, U) => { const a = Math.cos(q) * A, up = Math.max(0, -Math.sin(q)) * U; return [a, -up * 1.45, up * 0.7]; };
  const swingH = (q, A, U) => { const a = Math.cos(q) * A * 0.9, up = Math.max(0, -Math.sin(q)) * U; return [a - up * 0.25, up * 1.2, -up * 0.6]; };

  // juntas de repouso (do alto para o chão). Casco: frente = antebraço, canela, quartela; trás = coxa, jarrete (para trás), canela.
  const hoofF = (x, B) => [x, B + 4, x + 2, B * 0.44, x, -11, x + 3, 0];
  const hoofH = (x, B) => [x, B, x - 11, B * 0.42, x - 6, -11, x - 3, 0];
  // pata (lobo): a frente reta até o punho, a de trás com o jarrete alto; o pé redondo desenhado depois
  const pawF = (x, B) => [x, B + 4, x + 1, -16, x + 5, -3];
  const pawH = (x, B) => [x, B, x - 12, -22, x - 6, -3];

  // no ar as pernas param de galopar: as da frente dobradas junto ao peito, as de trás soltas para trás
  const AIR_F = [0.55, -1.35, 0.5], AIR_H = [-0.6, 0.75, -0.3];
  function legs(c, kind, K, near, gait, p, far, air, t) {
    const A = gait >= 2 ? 0.62 : gait >= 1 ? 0.38 : 0, U = gait >= 2 ? 1.15 : gait >= 1 ? 0.8 : 0;
    // galope: as duas da frente quase juntas, as duas de trás meio ciclo depois; trote: pares diagonais
    const qNF = p, qFF = gait >= 2 ? p + 0.55 : p + Math.PI, qNH = gait >= 2 ? p + Math.PI : p + Math.PI, qFH = gait >= 2 ? p + Math.PI + 0.5 : p;
    const col = far ? sh(K.col, kind === 'carneiro' ? -0.12 : -0.3) : K.col, lcol = kind === 'carneiro' ? (far ? sh(K.dark, -0.25) : K.dark) : col;
    const dx = far ? -5 : 0, paw = !!PAWS[kind];
    const fly = (base, s) => base.map((v, i) => v + Math.sin(t * 3 + i + s) * 0.07);
    const one = (pts, sw, w, foot) => {
      const da = air ? fly(pts.hind ? AIR_H : AIR_F, far ? 2 : 0) : sw;
      const P = leg(c, pts, da, w[0], w[1], foot ? lcol : lcol, paw ? null : K.hoof);
      if (paw) { const n = P.length - 2, x = P[n], y = P[n + 1]; c.beginPath(); c.ellipse(x + 3, y + 0.5, 7.5, 4, 0, 0, 6.283); ink(c, lcol, 2.4); strokes(c, [x + 4, y - 2, x + 4.5, y + 3, x + 7, y - 1.5, x + 7.5, y + 3], 1.3, 0.7); }
      return P;
    };
    const hind = pts => { pts.hind = 1; return pts; };
    if (far) { one((paw ? pawF : hoofF)(K.fx + dx, K.B), swingF(qFF, A, U), K.lf); one(hind((paw ? pawH : hoofH)(K.hx + dx, K.B)), swingH(qFH, A, U), K.lh); }
    else { one((paw ? pawF : hoofF)(K.fx, K.B), swingF(qNF, A, U), K.lf); one(hind((paw ? pawH : hoofH)(K.hx, K.B)), swingH(qNH, A, U), K.lh); }
  }

  // ---------- corpos ----------
  function bodyPath(c, kind, K) {
    const { B, T, r0, ch } = K, mid = (r0 + ch) / 2;
    c.beginPath();
    if (kind === 'lobo') {       // ombro alto, lombo que desce até a anca (o lobo anda "para a frente")
      c.moveTo(r0 + 8, T + 6); c.bezierCurveTo(mid - 10, T + 2, ch - 30, T - 8, ch - 12, T - 6);
      c.bezierCurveTo(ch + 4, T - 4, ch + 8, B - 8, ch - 6, B + 2); c.bezierCurveTo(ch - 20, B + 8, mid, B + 2, r0 + 16, B - 2);
      c.bezierCurveTo(r0 - 6, B - 4, r0 - 8, T + 12, r0 + 8, T + 6);
    } else if (kind === 'pantera') {   // felina: anca alta e redonda, lombo que cede, ombro forte e a barriga recolhida
      c.moveTo(r0 + 6, T + 9); c.bezierCurveTo(r0 + 20, T - 7, mid - 14, T + 5, mid + 2, T + 7); c.bezierCurveTo(mid + 20, T + 7, ch - 28, T - 7, ch - 11, T - 5);
      c.bezierCurveTo(ch + 8, T - 1, ch + 10, B - 8, ch - 6, B + 2); c.bezierCurveTo(ch - 20, B + 8, mid + 12, B - 7, mid - 6, B - 5);
      c.bezierCurveTo(r0 + 32, B - 2, r0 + 22, B + 7, r0 + 9, B + 1); c.bezierCurveTo(r0 - 10, B - 7, r0 - 8, T + 18, r0 + 6, T + 9);
    } else {                     // cavalo, pégaso e cervo: cernelha (o calombo atrás do pescoço), lombo, garupa redonda, peito cheio
      c.moveTo(r0 + 8, T + 2); c.bezierCurveTo(mid - 8, T - 2, ch - 26, T + 3, ch - 16, T - 3);
      c.quadraticCurveTo(ch - 10, T - 6, ch - 6, T + 1);
      c.bezierCurveTo(ch + 6, T + 2, ch + 9, B - 8, ch - 4, B + 1);
      c.bezierCurveTo(ch - 18, B + 7, r0 + 20, B + 7, r0 + 10, B + 1);
      c.bezierCurveTo(r0 - 6, B - 3, r0 - 8, T + 8, r0 + 8, T + 2);
    }
    c.closePath();
  }
  // lã: um contorno de cachos (arcos) em volta de uma elipse — o carneiro se lê pela borda fofa
  function woolPath(c, cx, cy, rx, ry, n, bump) {
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * 6.283, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      if (!i) { c.moveTo(x, y); continue; }
      const am = (i - 0.5) / n * 6.283, k = 1 + bump; c.quadraticCurveTo(cx + Math.cos(am) * rx * k, cy + Math.sin(am) * ry * k, x, y);
    }
    c.closePath();
  }

  function tail(c, kind, K, t, gait, swish) {
    const { r0, T, B } = K, sw = Math.sin(t * 1.6) * 3 + swish * 6, fly = gait >= 2 ? 1 : gait >= 1 ? 0.5 : 0;
    c.save();
    if (kind === 'pantera') {     // duas caudas que sobem em curva e se desfazem em fumaça
      for (const [i, lift] of [[1, 0.55], [0, 1]]) {
        const w1 = Math.sin(t * 1.7 + i * 2.4) * 8, w2 = Math.sin(t * 2.3 + i * 1.3) * 11, x0 = r0 + 8, y0 = T + 12;
        const pts = [[x0, y0], [x0 - 34 - i * 6, y0 + 8 - fly * 10], [x0 - 40 - fly * 14 + w1, y0 - 40 * lift], [x0 - 20 - fly * 30 + w2, y0 - 58 * lift - 4]];
        const at = u => { const v = 1 - u; return [v * v * v * pts[0][0] + 3 * v * v * u * pts[1][0] + 3 * v * u * u * pts[2][0] + u * u * u * pts[3][0], v * v * v * pts[0][1] + 3 * v * v * u * pts[1][1] + 3 * v * u * u * pts[2][1] + u * u * u * pts[3][1]]; };
        for (const pass of [0, 1]) for (let n = 1; n <= 16; n++) { const a = at((n - 1) / 16), b = at(n / 16), w = 12 - n * 0.5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = pass ? w : w + 5; c.strokeStyle = pass ? (n > 11 ? K.glow : i ? K.shade : K.col) : INK; c.stroke(); }
        const e = at(1); for (let j = 0; j < 3; j++) { const a = (t * 0.8 + j / 3 + i * 0.5) % 1; c.fillStyle = `rgba(192,136,255,${((1 - a) * 0.55).toFixed(3)})`; c.beginPath(); c.arc(e[0] - a * 14 + Math.sin(t * 3 + j) * 4, e[1] - a * 22, 5 * (1 - a) + 1.5, 0, 6.283); c.fill(); }
      }
    } else if (kind === 'cavalo' || kind === 'pegaso') {     // rabo comprido, que sobe e esvoaça no galope
      const tx = r0 - 16 - fly * 18 + sw, ty = B + 22 - fly * 26;
      c.beginPath(); c.moveTo(r0 + 6, T + 4); c.bezierCurveTo(r0 - 12, T + 2, r0 - 20 - fly * 10, B - 6, tx - 4, ty);
      c.quadraticCurveTo(tx + 2, ty + 6, tx + 8, ty - 2); c.bezierCurveTo(r0 - 6, B - 4, r0 - 4, T + 16, r0 + 8, T + 12); c.closePath(); ink(c, K.dark, OL);
      strokes(c, [r0 - 4, T + 10, tx + 2, ty - 4, r0 - 8, T + 14, tx - 1, ty - 2], 1.4, 0.35, '#fff');
    } else if (kind === 'lobo') { // rabo cheio, cai em curva e balança; a ponta é escura
      c.translate(r0 + 6, T + 8); c.rotate(-0.35 + fly * 0.5 + Math.sin(t * 1.3) * 0.08 + swish * 0.12);
      const path = () => { c.beginPath(); c.moveTo(0, -5); c.bezierCurveTo(-20, -4, -30, 14, -26, 34); c.quadraticCurveTo(-22, 42, -16, 34); c.bezierCurveTo(-12, 18, -4, 8, 4, 5); c.closePath(); };
      hide(c, path, K.col, () => { c.fillStyle = K.dark; c.beginPath(); c.ellipse(-22, 35, 9, 9, 0, 0, 6.283); c.fill(); c.fillStyle = sh(K.col, -0.2); c.beginPath(); c.ellipse(-8, 20, 6, 16, 0.3, 0, 6.283); c.fill(); });
    } else if (kind === 'carneiro') { // um tufo curto
      c.translate(r0 + 2, T + 14); c.rotate(0.3 + Math.sin(t * 2.2) * 0.15 + swish * 0.2); woolPath(c, -4, 6, 6, 9, 6, 0.3); ink(c, sh(K.col, -0.06), 2.4);
    } else {                     // cervo: a bandeira branca, que levanta no galope
      c.translate(r0 + 3, T + 5); c.rotate(gait >= 2 ? -1.0 : -0.35 - swish * 0.08); c.beginPath(); c.ellipse(-2, -7, 5, 9, 0.2, 0, 6.283); ink(c, '#fff', 2.4);
    }
    c.restore();
  }

  function body(c, kind, K) {
    const { B, T, r0, ch } = K, mid = (r0 + ch) / 2;
    if (kind === 'carneiro') {   // lã em cachos, com a sombra embaixo e três caracóis por dentro
      const p = () => woolPath(c, mid - 2, (B + T) / 2 + 1, (ch - r0) / 2 + 4, (B - T) / 2 + 4, 16, 0.16);
      hide(c, p, K.col, () => {
        c.fillStyle = K.belly; c.beginPath(); c.ellipse(mid, B + 4, (ch - r0) * 0.55, (B - T) * 0.36, 0, 0, 6.283); c.fill();
        strokes(c, [], 1, 0);
        c.globalAlpha = 0.45; c.strokeStyle = INK; c.lineWidth = 1.8;
        for (const [x, y] of [[r0 + 18, T + 14], [mid + 4, T + 10], [ch - 16, T + 18], [mid - 12, B - 10]]) { c.beginPath(); c.arc(x, y, 4, 0.6, 4.6); c.stroke(); }
        c.globalAlpha = 1;
      });
      return;
    }
    hide(c, () => bodyPath(c, kind, K), K.col, () => {
      c.fillStyle = K.shade || sh(K.col, kind === 'cervo' ? -0.1 : -0.2); c.beginPath(); c.ellipse(mid, B + 3, (ch - r0) * 0.62, (B - T) * 0.42, 0, 0, 6.283); c.fill();   // a sombra (uma só)
      c.fillStyle = K.belly; c.beginPath(); c.ellipse(mid + 6, B + 1, (ch - r0) * 0.28, 4.5, 0, 0, 6.283); c.fill();
      if (kind === 'lobo') {     // o dorso mais escuro (a "sela" do lobo) e a juba começando no ombro
        c.fillStyle = K.dark; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(mid - 4, T + 4, (ch - r0) * 0.42, 9, -0.06, 0, 6.283); c.fill(); c.globalAlpha = 1;
      }
      if (kind === 'pantera') {       // listras acesas no flanco e a luz de cima no lombo (o que separa o bicho do escuro)
        c.strokeStyle = K.glow; c.lineWidth = 3.4; c.globalAlpha = 0.9; c.beginPath();
        for (const [x, l] of [[r0 + 20, 1], [mid - 8, 0.8], [ch - 30, 0.9]]) { c.moveTo(x, T + 2); c.quadraticCurveTo(x + 11, T + 14 * l, x + 3, T + 24 * l); }
        c.stroke(); c.globalAlpha = 0.55; c.lineWidth = 6; c.beginPath(); c.moveTo(r0 + 4, T + 12); c.bezierCurveTo(r0 + 22, T - 4, mid - 14, T + 9, mid + 2, T + 10); c.bezierCurveTo(mid + 20, T + 10, ch - 28, T - 4, ch - 8, T - 1); c.stroke(); c.globalAlpha = 1;
      }
      if (kind === 'cervo') { c.fillStyle = '#ffffff'; c.globalAlpha = 0.7; c.beginPath(); c.ellipse(mid - 6, T + 9, (ch - r0) * 0.3, 5, -0.05, 0, 6.283); c.fill(); c.globalAlpha = 1; }   // o brilho prateado do lombo
      c.globalAlpha = 0.45; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.arc(K.hx + 4, (B + T) / 2 + 2, (B - T) * 0.42, -1.25, 1.1); c.stroke();   // a dobra da anca
      c.beginPath(); c.arc(K.fx + 2, (B + T) / 2 + 6, (B - T) * 0.34, 1.9, 3.9); c.stroke(); c.globalAlpha = 1;                                                 // o ombro
    });
  }

  // ---------- sela e pano (as cores da cidade) ----------
  function saddle(c, kind, K) {
    const sx = K.seat[0], T = K.T + (kind === 'lobo' ? -2 : 0), y0 = T + 2;
    // pano: cai pelo flanco, com barra e o emblema da cidade no meio
    const cloth = () => { c.beginPath(); c.moveTo(sx - 26, y0 - 2); c.lineTo(sx + 22, y0 - 3); c.quadraticCurveTo(sx + 25, y0 + 14, sx + 20, y0 + 27); c.quadraticCurveTo(sx - 2, y0 + 33, sx - 24, y0 + 28); c.quadraticCurveTo(sx - 30, y0 + 13, sx - 26, y0 - 2); c.closePath(); };
    hide(c, cloth, K.cloth, () => {
      c.fillStyle = sh(K.cloth, -0.25); c.beginPath(); c.ellipse(sx - 2, y0 + 30, 30, 9, 0, 0, 6.283); c.fill();
      c.strokeStyle = K.trim; c.lineWidth = 2.6; c.beginPath(); c.moveTo(sx - 25, y0 + 22); c.quadraticCurveTo(sx - 2, y0 + 27, sx + 21, y0 + 21); c.stroke();
      emblem(c, kind, sx - 2, y0 + 13, K);
    }, 2.6);
    // barrigueira: a correia que passa por baixo da barriga
    c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(sx + 8, y0 + 28); c.lineTo(sx + 11, K.B + 5); c.stroke(); c.strokeStyle = '#6a4228'; c.lineWidth = 3.4; c.stroke();
    // sela de couro: patilha atrás, cabeçote na frente, assento fundo no meio
    const seat = () => { c.beginPath(); c.moveTo(sx - 22, y0); c.quadraticCurveTo(sx - 24, y0 - 13, sx - 15, y0 - 12); c.quadraticCurveTo(sx - 2, y0 - 4, sx + 11, y0 - 9); c.quadraticCurveTo(sx + 18, y0 - 18, sx + 20, y0 - 8); c.quadraticCurveTo(sx + 20, y0 + 1, sx + 12, y0 + 3); c.lineTo(sx - 18, y0 + 4); c.closePath(); };
    hide(c, seat, kind === 'lobo' ? '#4a3226' : kind === 'pegaso' ? '#e8b442' : kind === 'pantera' ? '#4a2458' : '#7a4524', () => { c.fillStyle = 'rgba(255,230,190,.25)'; c.beginPath(); c.ellipse(sx - 4, y0 - 7, 12, 3, 0, 0, 6.283); c.fill(); }, 2.6);
    if (kind === 'lobo') { c.fillStyle = '#efe6d0'; for (const x of [sx - 18, sx + 14]) { poly(c, [x - 3, y0 - 8, x + 3, y0 - 8, x, y0 - 20]); ink(c, '#efe6d0', 2); } }    // dois espinhos de osso na sela orc
  }
  function emblem(c, kind, x, y, K) {
    c.save(); c.translate(x, y); c.fillStyle = K.trim; c.strokeStyle = K.trim; c.lineWidth = 2;
    if (kind === 'cavalo') { c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-8, -3 + i * 4); c.quadraticCurveTo(-4, -6 + i * 4, 0, -3 + i * 4); c.quadraticCurveTo(4, i * 4, 8, -3 + i * 4); } c.stroke(); }   // ondas do mar
    else if (kind === 'lobo') { poly(c, [-6, -5, 6, -5, 0, 7]); c.fill(); c.fillStyle = K.cloth; c.beginPath(); c.arc(0, -1, 2, 0, 6.283); c.fill(); }   // presa
    else if (kind === 'carneiro') { c.lineWidth = 2.4; c.beginPath(); c.moveTo(-6, 5); c.lineTo(0, -6); c.lineTo(6, 5); c.moveTo(-3, 0); c.lineTo(3, 0); c.stroke(); for (const sx of [-12, 12]) { c.beginPath(); c.arc(sx, 0, 2.2, 0, 6.283); c.fill(); } }   // runa e cravos
    else if (kind === 'pegaso') { c.beginPath(); c.arc(0, 0, 3.6, 0, 6.283); c.fill(); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; c.moveTo(Math.cos(a) * 5.6, Math.sin(a) * 5.6); c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); } c.stroke(); }   // sol
    else if (kind === 'pantera') { c.beginPath(); c.arc(0, 0, 7.5, 0.7, 5.6); c.quadraticCurveTo(-1, 0, 5.8, 4.8); c.fill(); }   // lua minguante
    else { c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(7, 0, 0, 7); c.quadraticCurveTo(-7, 0, 0, -7); c.fill(); c.strokeStyle = K.cloth; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 5); c.stroke(); }   // folha
    c.restore();
  }

  // ---------- pescoço e cabeça ----------
  // hp = onde a cabeça se prende; ang = giro da cabeça. O pescoço é um quadrilátero preenchido com as duas bordas traçadas.
  function neck(c, nb, hp, w0, w1, col, belly) {
    const a = Math.atan2(hp.y - nb.y, hp.x - nb.x), px = -Math.sin(a), py = Math.cos(a);
    const q = [nb.x - px * w0, nb.y - py * w0, hp.x - px * w1, hp.y - py * w1, hp.x + px * w1, hp.y + py * w1, nb.x + px * w0, nb.y + py * w0];
    poly(c, q); c.fillStyle = col; c.fill();
    if (belly) { c.save(); poly(c, q); c.clip(); c.fillStyle = belly; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(q[6], q[7]); c.lineTo(q[4], q[5]); c.lineTo(hp.x + px * w1 * 0.25, hp.y + py * w1 * 0.25); c.lineTo(nb.x + px * w0 * 0.3, nb.y + py * w0 * 0.3); c.fill(); c.restore(); }
    c.lineWidth = OL; c.strokeStyle = INK; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.moveTo(q[4], q[5]); c.lineTo(q[6], q[7]); c.stroke();
    return q;
  }

  // Cada cabeça desenha no próprio espaço (origem na nuca, olhando para +x) e devolve o ponto do freio (onde as rédeas prendem).
  function horseHead(c, K, o) {
    const lw = OL / K.hs;
    ear(c, -2, -8, -0.25 - o.flick * 0.12, 3.6, 8.5, sh(K.col, -0.3), null);
    hide(c, () => { c.beginPath(); c.moveTo(-9, -6); c.bezierCurveTo(4, -15, 26, -8, 38, 3); c.quadraticCurveTo(46, 9, 42, 17); c.quadraticCurveTo(37, 23, 27, 21);
      c.quadraticCurveTo(14, 20, 8, 17); c.bezierCurveTo(-2, 22, -14, 14, -9, -6); c.closePath(); }, K.col, () => {
      c.fillStyle = sh(K.col, -0.2); c.beginPath(); c.ellipse(4, 18, 16, 6, 0, 0, 6.283); c.fill();
      c.fillStyle = '#f4ead8'; c.beginPath(); c.moveTo(6, -10); c.quadraticCurveTo(22, -6, 36, 6); c.lineTo(32, 9); c.quadraticCurveTo(20, 0, 5, -6); c.closePath(); c.fill();   // a frente branca (estrela e lista)
      c.fillStyle = sh(K.col, -0.35); c.beginPath(); c.ellipse(40, 13, 7, 7, 0, 0, 6.283); c.fill();                                                          // focinho escuro
    }, lw);
    c.fillStyle = INK; c.beginPath(); c.ellipse(40.5, 9.5, 2, 2.6, 0.3, 0, 6.283); c.fill();                                                                   // narina
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(42, 17.5); c.quadraticCurveTo(37, 19.5, 31, 18); c.stroke();
    c.beginPath(); c.arc(4, 8, 8, 0.5, 2.4); c.globalAlpha = 0.5; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;                                              // a bochecha
    eye(c, 5, -2, 3.6);
    ear(c, 1, -9, -0.05 - o.flick * 0.18, 4, 9.5, K.col, sh(K.col, 0.3));
    c.beginPath(); c.moveTo(-6, -10); c.quadraticCurveTo(4, -14, 10, -6); c.quadraticCurveTo(4, -4, -2, -4); c.closePath(); ink(c, K.dark, lw * 0.8);              // o topete
    // cabeçada: a correia da face, a focinheira e a argola do freio
    c.strokeStyle = INK; c.lineWidth = 4.4; c.beginPath(); c.moveTo(-3, -6); c.lineTo(24, 16); c.moveTo(27, 3); c.quadraticCurveTo(25, 13, 27, 21); c.stroke();
    c.strokeStyle = K.rein; c.lineWidth = 2.2; c.stroke(); c.beginPath(); c.moveTo(-3, -6); c.lineTo(24, 16); c.stroke();
    c.beginPath(); c.arc(28, 18, 3.4, 0, 6.283); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); c.strokeStyle = K.trim; c.lineWidth = 1.3; c.stroke();
    return [28, 18];
  }
  // orelha de lobo: triângulo em pé (a elipse do coelho/cervo fazia o lobo parecer um burro)
  function pointy(c, x, y, a, w, h, col, inner) {
    c.save(); c.translate(x, y); c.rotate(a); poly(c, [-w, 0, w * 0.9, 0, w * 0.15, -h]); ink(c, col, 2.4);
    if (inner) { poly(c, [-w * 0.45, -1, w * 0.45, -1, w * 0.1, -h * 0.62]); c.fillStyle = inner; c.fill(); } c.restore();
  }
  function wolfHead(c, K, o) {
    const lw = OL / K.hs, op = o.growl * 0.32;
    pointy(c, -4, -9, -0.3 - o.flick * 0.1, 6, 15, sh(K.col, -0.3), null);
    // maxilar de baixo (abre ao rosnar), por baixo da cabeça
    c.save(); c.translate(6, 10); c.rotate(op);
    hide(c, () => { c.beginPath(); c.moveTo(-8, -2); c.lineTo(28, -2); c.quadraticCurveTo(30, 4, 24, 5); c.quadraticCurveTo(6, 8, -6, 4); c.closePath(); }, sh(K.col, 0.1), () => {}, lw);
    if (o.growl > 0.05) { c.fillStyle = '#fff'; for (const x of [10, 18]) { poly(c, [x, -2, x + 4, -2, x + 2, -8]); c.fill(); } }
    c.restore();
    hide(c, () => { c.beginPath(); c.moveTo(-12, -8); c.bezierCurveTo(-2, -17, 16, -14, 24, -6); c.lineTo(40, -2); c.quadraticCurveTo(45, 2, 41, 6);
      c.lineTo(26, 9); c.quadraticCurveTo(12, 13, 0, 13); c.quadraticCurveTo(-14, 9, -12, -8); c.closePath(); }, K.col, () => {
      c.fillStyle = K.belly; c.beginPath(); c.moveTo(10, 4); c.quadraticCurveTo(24, 2, 40, 4); c.lineTo(36, 12); c.lineTo(8, 14); c.closePath(); c.fill();     // focinho e bochecha claros
      c.fillStyle = K.dark; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(4, -10, 14, 5, -0.2, 0, 6.283); c.fill(); c.globalAlpha = 1;                       // a máscara escura da testa
    }, lw);
    c.fillStyle = INK; c.beginPath(); c.ellipse(41, 0.5, 3.4, 2.8, 0, 0, 6.283); c.fill();                                                                   // nariz
    c.fillStyle = '#fff'; poly(c, [27, 8, 31, 8, 29, 14.5 + op * 6]); c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke();                          // a presa que sai do lábio
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(4, -5); c.lineTo(14, -2); c.stroke();                                                    // sobrancelha franzida
    eye(c, 8, 0, 3.2, { sclera: '#f0c64a' });
    pointy(c, 3, -10, -0.05 - o.flick * 0.2, 7, 17, K.col, '#b08070');
    c.strokeStyle = INK; c.lineWidth = 4.2; c.beginPath(); c.moveTo(-10, 6); c.quadraticCurveTo(-2, 12, 6, 12); c.stroke(); c.strokeStyle = K.cloth; c.lineWidth = 2; c.stroke();   // focinheira de couro vermelho
    return [-6, 9];
  }
  function ramHead(c, K, o) {
    const lw = OL / K.hs, chew = o.chew;
    hide(c, () => { c.beginPath(); c.moveTo(-8, -8); c.bezierCurveTo(4, -13, 18, -7, 25, 2); c.quadraticCurveTo(29, 10, 23, 16 + chew); c.quadraticCurveTo(12, 19 + chew, 2, 14); c.quadraticCurveTo(-10, 6, -8, -8); c.closePath(); }, K.dark, () => {
      c.fillStyle = sh(K.dark, 0.25); c.beginPath(); c.ellipse(20, 10, 7, 6, 0, 0, 6.283); c.fill();
    }, lw);
    c.fillStyle = INK; c.beginPath(); c.ellipse(25, 7, 1.8, 2.2, 0.3, 0, 6.283); c.fill();
    eye(c, 7, -1, 3.2, { sclera: '#e9c25a', bar: true });
    ear(c, -6, -2, -2.1 - o.flick * 0.1, 3, 7, K.dark, sh(K.dark, 0.35));
    woolPath(c, 0, -9, 9, 5, 7, 0.35); ink(c, K.col, 2.2);                                                                                                  // o topete de lã
    // o chifre: espiral grossa que nasce na testa, dá a volta pela orelha e termina apontando para a frente; anéis por cima
    const pts = []; for (let i = 0; i <= 26; i++) { const a = -1.9 - i / 26 * 5.6, r = 17 - i / 26 * 9.5; pts.push([-4 + Math.cos(a) * r, 1 + Math.sin(a) * r * 0.95]); }
    c.lineCap = 'round';
    for (const pass of [0, 1]) for (let i = 1; i < pts.length; i++) { const w = 11 - i / pts.length * 6.5; c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.lineWidth = pass ? w : w + 5; c.strokeStyle = pass ? '#c9ad78' : INK; c.stroke(); }
    c.globalAlpha = 0.5; c.strokeStyle = '#6a5434'; c.lineWidth = 1.6;
    for (let i = 3; i < pts.length - 2; i += 3) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i + 1], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, w = 5 - i / pts.length * 2.5; c.beginPath(); c.moveTo(pts[i][0] - dy / l * w, pts[i][1] + dx / l * w); c.lineTo(pts[i][0] + dy / l * w, pts[i][1] - dx / l * w); c.stroke(); }
    c.globalAlpha = 1;
    c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(6, -6); c.lineTo(14, 15); c.moveTo(13, 6); c.lineTo(24, 5); c.stroke(); c.strokeStyle = K.cloth; c.lineWidth = 2; c.stroke();   // cabresto bronze
    return [15, 14];
  }
  function stagHead(c, K, o) {
    const lw = OL / K.hs;
    // a galhada atrás da cabeça: duas hastes grandes com pontas e folhinhas élficas (a 78%: inteira, passava de duas cabeças de altura)
    c.save(); c.translate(0, -8); c.scale(0.78, 0.78); c.translate(0, 8);
    for (const [w, col] of [[7.5, INK], [3.6, K.trim]]) {
      c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath();
      c.moveTo(0, -10); c.bezierCurveTo(-8, -30, -18, -38, -14, -60); c.moveTo(-6, -24); c.lineTo(10, -34); c.moveTo(-11, -38); c.lineTo(2, -52); c.moveTo(-13, -48); c.lineTo(-26, -58); c.moveTo(-14, -60); c.lineTo(-6, -70);
      c.moveTo(-3, -16); c.lineTo(-20, -24); c.lineTo(-30, -20); c.stroke();
    }
    for (const [x, y, a] of [[10, -34, -0.4], [2, -52, -0.6], [-26, -58, -2.3], [-6, -70, -0.9], [-30, -20, -2.8]]) {
      c.save(); c.translate(x, y); c.rotate(a + Math.sin(o.t * 1.4 + x) * 0.1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -5, 12, 0); c.quadraticCurveTo(6, 5, 0, 0); ink(c, '#7cc46a', 1.8); c.restore();
    }
    c.restore();
    ear(c, -3, -7, -0.85, 4.4, 9.5, sh(K.col, -0.12), null);
    hide(c, () => { c.beginPath(); c.moveTo(-8, -6); c.bezierCurveTo(2, -13, 16, -9, 24, -3); c.quadraticCurveTo(34, 1, 33, 7); c.quadraticCurveTo(32, 12, 26, 12); c.quadraticCurveTo(10, 13, 0, 10); c.quadraticCurveTo(-11, 4, -8, -6); c.closePath(); }, K.col, () => {
      c.fillStyle = sh(K.col, -0.12); c.beginPath(); c.ellipse(6, 13, 15, 5, 0, 0, 6.283); c.fill();
      c.fillStyle = K.dark; c.beginPath(); c.ellipse(31, 6, 5, 4.6, 0, 0, 6.283); c.fill();                                                                // focinho cinza-azulado
    }, lw);
    c.fillStyle = INK; c.beginPath(); c.ellipse(32, 3.6, 2.2, 2, 0, 0, 6.283); c.fill();
    eye(c, 7, -1.5, 3.4);
    ear(c, -2, -7, -0.5 - o.flick * 0.12, 4.8, 10, K.col, '#e8b8a4');
    c.strokeStyle = INK; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-2, -4); c.quadraticCurveTo(10, 6, 20, 10); c.stroke(); c.strokeStyle = K.rein; c.lineWidth = 1.8; c.stroke();   // o laço de cipó
    return [20, 10];
  }
  function pantherHead(c, K, o) {
    const lw = OL / K.hs, op = o.growl * 0.3;
    pointy(c, -7, -10, -0.45 - o.flick * 0.1, 6, 13, K.dark, null);
    c.save(); c.translate(6, 9); c.rotate(op);
    hide(c, () => { c.beginPath(); c.moveTo(-9, -3); c.lineTo(20, -2); c.quadraticCurveTo(21, 6, 12, 7); c.quadraticCurveTo(0, 9, -7, 4); c.closePath(); }, K.belly, () => {}, lw);
    c.restore();
    hide(c, () => { c.beginPath(); c.moveTo(-13, -3); c.bezierCurveTo(-11, -19, 13, -20, 22, -9); c.quadraticCurveTo(33, -6, 33, 2); c.quadraticCurveTo(32, 11, 22, 11); c.bezierCurveTo(10, 17, -12, 14, -13, -3); c.closePath(); }, K.col, () => {
      c.fillStyle = K.belly; c.beginPath(); c.ellipse(25, 5, 9, 6.5, 0, 0, 6.283); c.fill();
      c.strokeStyle = K.glow; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-3, -16); c.quadraticCurveTo(2, -11, 1, -7); c.moveTo(5, -17); c.quadraticCurveTo(8, -12, 8, -9); c.moveTo(-11, 1); c.lineTo(-3, 4); c.stroke();
    }, lw);
    poly(c, [29, -3, 35, -2, 32, 2.5]); ink(c, '#d86ab0', 1.6);                                                                  // nariz
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(32, 2.5); c.lineTo(31, 6); c.quadraticCurveTo(26, 10, 20, 8); c.stroke();
    c.fillStyle = '#fff'; for (const x of [21.5, 27.5]) { poly(c, [x, 8.4, x + 3.4, 8, x + 1.6, 13.5 + op * 5]); c.fill(); c.lineWidth = 0.9; c.stroke(); }   // presas
    c.fillStyle = 'rgba(232,150,255,.28)'; c.beginPath(); c.arc(9, -4, 9, 0, 6.283); c.fill();                                      // o olho acende
    c.beginPath(); c.moveTo(3, -4); c.quadraticCurveTo(10, -10, 17, -5); c.quadraticCurveTo(10, 0, 3, -4); c.closePath(); ink(c, '#f6b8ff', 1.8);
    c.fillStyle = INK; c.beginPath(); c.ellipse(11, -4.4, 1.3, 3.4, 0, 0, 6.283); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(1, -9); c.lineTo(18, -8); c.stroke();
    pointy(c, 2, -13, 0.1 - o.flick * 0.2, 6.5, 15, K.col, '#c86ab8');
    c.strokeStyle = '#e6d8ff'; c.lineWidth = 1; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(25, 4); c.quadraticCurveTo(34, 1, 43, 3); c.moveTo(25, 6); c.quadraticCurveTo(34, 6, 42, 11); c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = INK; c.lineWidth = 4.6; c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-1, 13, 9, 13); c.stroke(); c.strokeStyle = K.rein; c.lineWidth = 2.4; c.stroke();   // a coleira
    return [-4, 11];
  }
  /** Asa do pégaso, apontada para trás: open 0 = dobrada sobre o flanco; 1 = aberta, batendo (phase). */
  function wing(c, K, open, phase, far) {
    const a = lerp(0.3, 1.08 + Math.sin(phase) * 0.62, open), wid = lerp(0.6, 1.2, open), L = lerp(96, 138, open);
    const col = far ? K.shade : '#ffffff', gold = far ? sh(K.dark, -0.18) : K.dark;
    c.save(); c.translate(K.ch - 30 - (far ? 9 : 0), K.T + 13 - (far ? 6 : 0)); c.rotate(a); c.scale(1, wid);
    const path = (len, bulge, drop) => {
      c.beginPath(); c.moveTo(9, 3); c.bezierCurveTo(-len * 0.16, -24, -len * 0.62, -bulge, -len, -9);
      const n = 6, edge = u => [lerp(-len, -5, u), lerp(-9, 15, u) + Math.sin(u * Math.PI) * drop];
      for (let i = 1; i <= n; i++) { const m = edge((i - 0.5) / n), e = edge(i / n); c.quadraticCurveTo(m[0] - 7, m[1] + 13, e[0], e[1]); }
      c.closePath();
    };
    hide(c, () => path(L, 30, 19), col, () => { c.fillStyle = gold; c.beginPath(); c.ellipse(-L + 6, -2, L * 0.24, 26, 0, 0, 6.283); c.fill(); }, 2.8);
    c.strokeStyle = INK; c.lineWidth = 1.6; c.globalAlpha = 0.5; c.beginPath(); for (let i = 1; i <= 4; i++) { const x = -L * 0.16 * i; c.moveTo(x + 2, -4); c.quadraticCurveTo(x - 12, 9, x - 24, 14); } c.stroke(); c.globalAlpha = 1;
    hide(c, () => path(L * 0.56, 24, 9), far ? sh(K.shade, 0.08) : '#eef0ff', () => {}, 1.8);
    c.strokeStyle = gold; c.lineWidth = 3; c.beginPath(); c.moveTo(6, -1); c.bezierCurveTo(-L * 0.16, -21, -L * 0.55, -25, -L * 0.82, -15); c.stroke();
    c.restore();
  }
  const HEADS = { cavalo: horseHead, lobo: wolfHead, carneiro: ramHead, cervo: stagHead, pegaso: horseHead, pantera: pantherHead };
  // pescoço: base (no corpo), ponta (cabeça erguida) e a grossura; o lobo leva a cabeça baixa, para a frente (fareja)
  const NECK = {
    cavalo: { nb: [-12, 12], up: [22, -42], dn: [30, -6], w: [19, 12.5], ha: 0.62 },
    lobo: { nb: [-8, 14], up: [16, -12], dn: [24, 10], w: [17, 13], ha: 0.18 },
    carneiro: { nb: [-8, 14], up: [12, -14], dn: [16, 10], w: [16, 12], ha: 0.42 },
    cervo: { nb: [-10, 10], up: [16, -36], dn: [22, -4], w: [12, 8], ha: 0.45 },
    pegaso: { nb: [-12, 12], up: [22, -42], dn: [30, -6], w: [19, 12.5], ha: 0.62 },
    pantera: { nb: [-10, 14], up: [17, -15], dn: [24, 8], w: [18, 13], ha: 0.16 },
  };

  function mane(c, kind, K, q, t, gait) {
    // q = quadrilátero do pescoço (borda de cima: q[0..3]). O cavalo: crina escura em mechas com fitas azuis do porto;
    // o lobo: juba eriçada que cobre a base do pescoço; o cervo: o babado branco da garganta.
    if (kind === 'pegaso') {          // crina de ouro: mechas compridas que saem da nuca e correm para trás
      const fl = gait >= 2 ? 15 : gait >= 1 ? 8 : 3;
      for (let i = 5; i >= 0; i--) {
        const k = i / 5, x = lerp(q[0], q[2], k), y = lerp(q[1], q[3], k), wv = Math.sin(t * 5 + i * 1.5) * (1.5 + fl * 0.25);
        const tx = x - 25 - fl - (i % 2) * 5, ty = y + 9 - fl * 0.55 + wv;
        c.beginPath(); c.moveTo(x + 7, y + 3); c.bezierCurveTo(x - 3, y - 11, x - 17, y - 5 - wv, tx, ty); c.bezierCurveTo(x - 15, y + 5 + wv * 0.4, x - 7, y + 4, x - 3, y + 11); c.closePath();
        ink(c, i % 2 ? '#ffe08a' : K.dark, 2.2);
      }
    } else if (kind === 'pantera') {   // fumaça na nuca: línguas violeta que sobem do pescoço
      for (let i = 0; i < 5; i++) {
        const k = i / 5, x = lerp(q[0], q[2], k), y = lerp(q[1], q[3], k), h = 12 + Math.sin(t * 4.5 + i * 2.1) * 5 + gait * 3;
        c.fillStyle = i % 2 ? 'rgba(192,136,255,.75)' : 'rgba(122,74,190,.85)'; c.beginPath(); c.moveTo(x - 6, y + 4); c.quadraticCurveTo(x - 10, y - h * 0.5, x - 9 - gait * 6 + Math.sin(t * 3 + i) * 3, y - h); c.quadraticCurveTo(x + 2, y - h * 0.45, x + 8, y + 3); c.closePath(); c.fill();
      }
    } else if (kind === 'cavalo') {
      const n = 6, fl = gait >= 2 ? 6 : gait >= 1 ? 3 : 1.5;
      c.beginPath(); c.moveTo(q[0] + 4, q[1] + 2);
      for (let i = 0; i <= n; i++) { const k = i / n, x = lerp(q[0], q[2], k), y = lerp(q[1], q[3], k), wv = Math.sin(t * 6 + i) * fl * 0.4; c.lineTo(x - 7 - fl - wv, y - 3 + (i % 2) * 5); }
      c.lineTo(q[2] + 2, q[3] + 6); c.closePath(); ink(c, K.dark, 2.6);
      for (let i = 1; i < n; i += 2) { const k = i / n, x = lerp(q[0], q[2], k), y = lerp(q[1], q[3], k); c.fillStyle = K.cloth; c.beginPath(); c.ellipse(x - 2, y + 1, 3.2, 2.2, 0.6, 0, 6.283); c.fill(); c.lineWidth = 1.3; c.strokeStyle = INK; c.stroke(); }
    } else if (kind === 'lobo') {
      c.beginPath(); const cx = (q[0] + q[6]) / 2 + 6, cy = (q[1] + q[7]) / 2 - 2;
      for (let i = 0; i <= 14; i++) { const a = -2.6 + i / 14 * 4.2, r = i % 2 ? 14 : 22; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9; if (!i) c.moveTo(x, y); else c.lineTo(x, y); }
      c.closePath(); ink(c, sh(K.col, -0.12), 2.6);
    } else if (kind === 'cervo') {
      c.beginPath(); const x0 = q[6], y0 = q[7], x1 = q[4], y1 = q[5];
      c.moveTo(x0, y0); for (let i = 1; i <= 5; i++) { const k = i / 5; c.lineTo(lerp(x0, x1, k) + 5 + (i % 2) * 4, lerp(y0, y1, k) + 3); } c.lineTo(x1, y1); c.closePath(); ink(c, '#ffffff', 2.2);
    }
  }

  /** Desenha o animal. (x, y) = chão embaixo do meio do corpo; facing ±1; o = { t, gait (0 parado, 1 trote, 2 galope), p (fase do passo),
   *  layer ('back' | 'front' | 'all'), growl (0..1, lobo), saddle (padrão true), alt (altura do voo, unidades), veil (a pantera no
   *  breu), out (recebe o ponto do freio em coordenadas do aparelho) }. */
  function draw(c, kind, x, y, facing, o = {}) {
    const K = SPEC[kind] || SPEC.cavalo, t = o.t || 0, gait = o.gait || 0, p = o.p || 0, layer = o.layer || 'all';
    const alt = o.alt || 0, air = alt > 24, sw = sway(kind, gait, p, t, air), wingOpen = clamp(alt / 60, 0, 1);
    c.save(); c.translate(x, y); c.scale(facing, 1); c.lineJoin = 'round'; c.lineCap = 'round';
    if (layer !== 'front') {     // sombra no chão (encolhe quando o corpo sobe no galope; no voo, fica lá embaixo)
      const k = (1 + sw.bob / 40) * (1 - alt / 340); c.fillStyle = 'rgba(8,5,3,.36)'; c.beginPath(); c.ellipse(-2, 2, (K.ch - K.r0) * 0.62 * k, 7 * k, 0, 0, 6.283); c.fill();
      if (K.glow) for (const [rw, al] of [[0.82, 0.1], [0.58, 0.14]]) { c.fillStyle = `rgba(192,136,255,${al})`; c.beginPath(); c.ellipse(-2, 2, (K.ch - K.r0) * rw, 10 * rw, 0, 0, 6.283); c.fill(); }   // a pantera pisa em luz violeta
    }
    c.translate(0, sw.bob - alt); c.rotate(sw.rot);
    if (layer !== 'front') { if (kind === 'pegaso') wing(c, K, wingOpen, t * 11 - 0.5, true); legs(c, kind, K, false, gait, p, true, air, t); }
    if (layer !== 'back') {
      legs(c, kind, K, true, gait, p, false, air, t);
      // de vez em quando: o cavalo bate o casco e abana o rabo; o lobo fareja (cabeça baixa); o carneiro rumina; o cervo ergue a cabeça
      const idle = gait ? 0 : 1, swish = Math.max(0, Math.sin(t * 0.7) - 0.85) * 6 * idle, flick = Math.max(0, Math.sin(t * 2.3 + 1) - 0.88) * 8;
      tail(c, kind, K, t, gait, swish);
      body(c, kind, K);
      if (o.saddle !== false) saddle(c, kind, K);
      if (kind === 'pegaso') wing(c, K, wingOpen, t * 11, false);
      const N = NECK[kind], low = kind === 'lobo' ? (gait ? 0.35 : 0.35 + Math.max(0, Math.sin(t * 0.5)) * 0.5) : kind === 'cervo' ? (gait ? 0 : Math.max(0, Math.sin(t * 0.4) - 0.6) * 1.4) : 0;
      const nb = { x: K.ch + N.nb[0], y: K.T + N.nb[1] }, up = { x: K.ch + N.up[0], y: K.T + N.up[1] }, dn = { x: K.ch + N.dn[0], y: K.T + N.dn[1] };
      const lift = gait >= 2 ? Math.sin(p + 0.6) * 3 : 0, hp = { x: lerp(up.x, dn.x, low), y: lerp(up.y, dn.y, low) + lift };
      const q = neck(c, nb, hp, N.w[0], N.w[1], K.col, kind === 'carneiro' ? null : K.belly);
      mane(c, kind, K, q, t, gait);
      c.save(); c.translate(hp.x, hp.y); c.rotate(N.ha + low * 0.5 - (gait >= 2 ? 0.12 : 0)); c.scale(K.hs, K.hs);
      const bit = HEADS[kind](c, K, { t, flick, growl: o.growl || 0, chew: kind === 'carneiro' && !gait ? Math.max(0, Math.sin(t * 5)) * 1.6 : 0 });
      if (o.out) { const m = c.getTransform(); o.out.bit = { x: m.a * bit[0] + m.c * bit[1] + m.e, y: m.b * bit[0] + m.d * bit[1] + m.f }; }
      c.restore();
      if (o.out) { const m = c.getTransform(), sx = K.seat[0] + 16, sy = K.T - 8; o.out.horn = { x: m.a * sx + m.c * sy + m.e, y: m.b * sx + m.d * sy + m.f }; }
      if (kind === 'pegaso') {         // o aro, como o do povo do Céu, boiando sobre a cabeça
        const hx = hp.x + 6, hy = hp.y - 36 + Math.sin(t * 2) * 2;
        for (const [w, col] of [[5.5, INK], [2.6, K.trim]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.ellipse(hx, hy, 15, 4.6, -0.12, 0, 6.283); c.stroke(); }
      }
      if (o.veil) for (let i = 0; i < 9; i++) {      // no breu: faíscas miúdas subindo em volta (nada de fiapo por cima do corpo: lia como tinta escorrendo)
        const a = (t * 0.5 + i * 0.37) % 1, wx = K.r0 - 14 + (i / 8) * (K.ch - K.r0 + 44) + Math.sin(t * 2 + i) * 5, wy = -2 - a * 96, r = 2.6 * (1 - a) + 0.8;
        c.fillStyle = `rgba(198,150,255,${(Math.sin(a * 3.1416) * 0.75).toFixed(3)})`; c.beginPath(); c.arc(wx, wy, r, 0, 6.283); c.fill();
      }
    }
    c.restore();
    return sw;
  }

  // ---------- o cavaleiro ----------
  const LEG_F = ['legF_up', 'legF_lo'];
  /** Pinta só algumas peças do boneco (only) ou todas menos algumas (skip), na mesma transformação do Puppet.draw, sem a sombra
   *  (quem faz sombra é o animal). Sem o desenho do usuário carregado, o boneco por código sai inteiro (a perna de longe aparece). */
  function puppetPart(c, pup, alpha, only, skip) {
    const B = pup.bodyB(), P = pup.pose, sc = pup.scale * (pup.look.scale || 1) * B.h, wx = lerp(pup.px, pup.x, alpha);
    c.save(); c.translate(wx, pup.y); c.scale(pup.facing * sc, sc); c.translate(P.ox, P.oy);
    pup._only = only || null; pup._skip = skip || null;
    try { pup._body(c, P, B); } finally { pup._only = pup._skip = null; }
    if (!only && pup.emb && pup.emb.length) pup._embDraw(c);
    c.restore();
  }
  /** Onde a mão de longe do boneco está no aparelho (para as rédeas): calculado do esqueleto do quadro atual. */
  function handAt(c, pup, alpha) {
    const rig = pup._rig; if (!rig || !rig.bhand) return null;
    const B = pup.bodyB(), P = pup.pose, sc = pup.scale * (pup.look.scale || 1) * B.h, wxs = R.Body && R.Body.wxOf ? R.Body.wxOf(pup) : 1;
    const x = lerp(pup.px, pup.x, alpha) + pup.facing * sc * (P.ox + rig.bhand.x * wxs), y = pup.y + sc * (P.oy + rig.bhand.y), m = c.getTransform();
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
  }
  function rein(c, a, b, col, slack, zoom) {
    if (!a || !b) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = 'round';
    const mx = (a.x + b.x) / 2, my = Math.max(a.y, b.y) + slack * zoom;
    for (const [w, k] of [[3.6, INK], [1.8, col]]) { c.lineWidth = w * zoom; c.strokeStyle = k; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke(); }
    c.restore();
  }
  /** Altura do quadril do boneco acima dos pés (unidades de mundo), medida do esqueleto (anão é baixo, orc é alto). */
  function hipOf(pup) {
    const rig = pup._rig, B = pup.bodyB(), sc = pup.scale * (pup.look.scale || 1) * B.h;
    if (rig && rig.T && rig.T.legB_up) return -rig.T.legB_up.y * sc;
    return 76 * sc;
  }
  /** Animal + cavaleiro na ordem certa. r = { kind, x, y, facing, t, gait, p, growl, lift }; pup = o boneco do herói (estado 'ride').
   *  O boneco é posto no assento só durante o desenho (pup.x/y voltam ao que eram: a cena continua mandando nele). */
  function drawRider(c, pup, alpha, r) {
    const K = SPEC[r.kind] || SPEC.cavalo, f = r.facing, out = {};
    const alt = r.alt || 0, sw = sway(r.kind, r.gait, r.p, r.t, alt > 24);
    // o assento acompanha o lombo (balanço e giro); o cavaleiro amortece metade do sobe-e-desce do galope
    const cs = Math.cos(sw.rot), sn = Math.sin(sw.rot), sx = K.seat[0] * cs - K.seat[1] * sn, sy = K.seat[0] * sn + K.seat[1] * cs + sw.bob * 0.85;
    const ox = pup.x, opx = pup.px, oy = pup.y, of = pup.facing, dx = f * sx;
    pup.facing = f; pup.x = ox + dx; pup.px = opx + dx; pup.y = r.y + sy - alt + hipOf(pup) + (r.lift || 0);      // lift: o pulo de subir (vem de baixo até a sela)
    const ro = { t: r.t, gait: r.gait, p: r.p, growl: r.growl || 0, alt, veil: !!r.veil, out };
    try {
      draw(c, r.kind, r.x, r.y, f, Object.assign({}, ro, { layer: 'back' }));
      puppetPart(c, pup, alpha, LEG_F, null);
      draw(c, r.kind, r.x, r.y, f, Object.assign({}, ro, { layer: 'front' }));
      const m = c.getTransform(), zoom = Math.hypot(m.a, m.b);
      rein(c, out.bit, handAt(c, pup, alpha), K.rein, 6, zoom);
      puppetPart(c, pup, alpha, null, LEG_F);
    } finally { pup.x = ox; pup.px = opx; pup.y = oy; pup.facing = of; }
  }
  /** Animal sem ninguém (seguindo o herói a pé, ou no estábulo): as rédeas caídas do freio ao cabeçote da sela. */
  function drawAlone(c, kind, x, y, facing, o = {}) {
    const out = {}, K = SPEC[kind] || SPEC.cavalo;
    draw(c, kind, x, y, facing, Object.assign({}, o, { layer: 'all', out }));
    if (o.saddle !== false) { const m = c.getTransform(); rein(c, out.bit, out.horn, K.rein, 16, Math.hypot(m.a, m.b)); }
  }
  /** Quanto a fase do passo anda em dx unidades (o casco acompanha o chão). */
  const phaseStep = (kind, dx, gait) => { const K = SPEC[kind] || SPEC.cavalo; return Math.abs(dx) / (K.stride * (gait >= 2 ? 1.7 : 1)) * 6.283; };
  /** Caixa do animal (para recortes e para saber se está na tela): meia-largura e altura. */
  const box = kind => { const K = SPEC[kind] || SPEC.cavalo; return { hw: (K.ch - K.r0) / 2 + (K.glow ? 62 : 50), h: -K.T + (kind === 'pegaso' ? 86 : 70) }; };

  R.Mount = { SPEC, draw, drawRider, drawAlone, phaseStep, sway, box, puppetPart, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
