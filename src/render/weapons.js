/* Armas desenhadas uma a uma (8 tipos × 5 níveis = 40). Antes, as cinco espadas eram o mesmo triângulo com outra cor de metal (o
 * mesmo para machados, martelos...), a lança tinha a ponta de metal na mão e o cabo para a frente, e as armas de punho não apareciam.
 * Agora cada arma tem a silhueta do próprio nome (o Gládio de Treino é de madeira, o Machado de Guerra tem barba, o Fendedor é de
 * dois gumes, o Cajado de Cristal segura um cristal...), e o nível se lê de longe: bronze e madeira → ferro → aço → mithril → ouro.
 *
 * Traço do rascunho, como o corpo, o cabelo e a armadura: cor chapada, UMA sombra dura (a metade de baixo da lâmina, o lado de
 * trás da haste), no máximo um brilho sólido (o fio de cima), contorno de tinta. Sem degradê; o que brilha de verdade (cristal,
 * runa, raio) soma luz com dois círculos, sem gradiente por quadro.
 *
 * Quadro da arma (o mesmo de antes, em src/render/gladiator.js _weapon): origem no meio do punho que segura, +x para a ponta,
 * já na escala WS. O punho do desenho cobre de x≈-3 a x≈3: a guarda fica logo depois (x≈4) e o pomo logo antes (x≈-7), à vista.
 * Na luta de duas mãos, a mão de trás segura a 13 unidades: ali é sempre cabo.
 * Os contornos são pré-calculados uma vez por arma (Path2D em cache); por quadro só se pinta. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render;
  if (!R || !R.shade) return;
  const shade = R.shade, INK = R.INK || '#14100d', TAU = Math.PI * 2;
  const LW = 0.95;                                     // contorno em unidades da arma (×WS ≈ o traço do corpo)

  // ---------- paleta ----------
  const BRZ = '#c08a48', IRN = '#9aa1a9', STL = '#cfd6de', MTH = '#9fd3ee', GLD = '#e8c25a';
  const WOOD = '#9a6a3c', WOOD_L = '#b9895a', WOOD_D = '#6b4526', LEATH = '#6a4428', WRAP = '#3b2a1e';
  const RED = '#c8383a', EMER = '#3fcf8a', AMBER = '#f2a43a', CYAN = '#8be8f6', VIOL = '#a37ae0', BONE = '#e6dcc2', DARK = '#474b58';

  // ---------- geometria ----------
  const cache = new Map(), pc = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };
  function poly(pts) { const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); p.closePath(); return p; }
  const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const ell = (x, y, rx, ry) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return p; };
  function rr(x, y, w, h, r) { const p = new Path2D(); if (p.roundRect) p.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else p.rect(x, y, w, h); return p; }
  const rect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
  /** Curva de Bézier quadrática a→c→b em n pontos (sem o primeiro): para montar contornos com curvas e quinas onde se quer. */
  function Q(a, cc, b, n = 8) { const o = []; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * cc[0] + t * t * b[0], u * u * a[1] + 2 * u * t * cc[1] + t * t * b[1]]); } return o; }
  /** Faixa junto de uma borda (o fio afiado do machado): a borda e a mesma borda puxada d unidades na direção de (cx, cy). */
  function bevel(edge, cx, cy, d) {
    const inner = edge.map(([x, y]) => { const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy) || 1; return [x + dx / l * d, y + dy / l * d]; });
    return poly(edge.concat(inner.reverse()));
  }
  /** Lâmina de x0 até a ponta x1: hw(t) é a meia-largura (t de 0 a 1), cy(t) o meio (lâmina curva). Devolve o contorno, a metade
   *  de baixo (sombra do fio), uma faixa fina junto da borda de cima (o brilho) e as bordas, para quem quiser enfeitar. */
  function blade(x0, x1, hw, cy, n = 18) {
    cy = cy || (() => 0);
    const top = [], bot = [], mid = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = cy(t), w = i === n ? 0 : Math.max(0, hw(t)); top.push([x, y - w]); bot.push([x, y + w]); mid.push([x, y]); }
    const out = poly(top.concat(bot.slice(0, n).reverse()));
    const sh = poly(mid.concat(bot.slice(0, n).reverse()));
    const k = Math.round(n * 0.82), ht = top.slice(1, k), hin = ht.map((q, i) => [q[0], q[1] + Math.min(0.8, (mid[i + 1][1] - q[1]) * 0.42)]);
    return { out, sh, hi: poly(ht.concat(hin.reverse())), top, bot, mid };
  }
  /** Perfis de lâmina: folha (larga no meio), reta afinando e a ponta (fração final que fecha em ponta). */
  const leaf = (w, peak = 0.4) => t => w * (t < peak ? 0.55 + 0.45 * Math.sin(t / peak * Math.PI / 2) : Math.cos((t - peak) / (1 - peak) * Math.PI / 2) ** 0.8);
  const straight = (w0, w1, tipF = 0.16) => t => { const w = w0 + (w1 - w0) * Math.min(1, t / (1 - tipF)); return t < 1 - tipF ? w : w * Math.pow(Math.max(0, (1 - t) / tipF), 0.85); };

  // ---------- pintura ----------
  /** Cor chapada, sombra dura e brilho recortados pela peça, linhas finas por dentro, contorno de tinta por cima. */
  function cel(c, path, col, o) {
    o = o || {}; const rule = o.eo ? 'evenodd' : 'nonzero';
    c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = col; c.fill(path, rule);
    if (o.sh || o.hi || o.ln) {
      c.save(); c.clip(path, rule);
      if (o.sh) { c.fillStyle = shade(col, o.shk || -0.3); c.fill(o.sh); }
      if (o.hi) { c.fillStyle = shade(col, o.hik || 0.34); c.fill(o.hi); }
      if (o.ln) { c.strokeStyle = o.lnc || shade(col, -0.45); c.lineWidth = o.lnw || 0.5; c.stroke(o.ln); }
      c.restore();
    }
    c.strokeStyle = INK; c.lineWidth = o.lw || LW; c.stroke(path);
  }
  /** Haste de madeira (machado, martelo, lança, cajado): o lado de baixo na sombra, um veio claro em cima e veios escuros. */
  function pole(c, key, x0, x1, hw, col, o) {
    o = o || {};
    const g = pc(key, () => {
      const ln = new Path2D(); if (o.grain !== false) for (let x = x0 + 6; x < x1 - 6; x += 11) { ln.moveTo(x, -hw * 0.25); ln.lineTo(x + 6, -hw * 0.1); }
      return { p: rr(x0, -hw, x1 - x0, hw * 2, hw * 0.9), sh: rect(x0, hw * 0.2, x1 - x0, hw), hi: rect(x0 + 1, -hw * 0.72, x1 - x0 - 2, hw * 0.34), ln };
    });
    cel(c, g.p, col, { sh: g.sh, hi: g.hi, hik: 0.22, ln: g.ln, lnw: 0.4 });
  }
  /** Cabo enrolado (couro, corda, fio de prata): as voltas são riscos inclinados. */
  function grip(c, key, x0, x1, hw, col, wrapCol) {
    const g = pc(key, () => { const ln = new Path2D(); for (let x = x0 + 0.9; x < x1 - 0.3; x += 1.45) { ln.moveTo(x, -hw); ln.lineTo(x + 1.1, hw); } return { p: rr(x0, -hw, x1 - x0, hw * 2, hw * 0.7), sh: rect(x0, hw * 0.2, x1 - x0, hw), ln }; });
    cel(c, g.p, col, { sh: g.sh, ln: g.ln, lnc: wrapCol, lnw: 0.55 });
  }
  /** Anel/braçadeira em volta da haste. */
  function band(c, key, x, w, hw, col) { const g = pc(key, () => ({ p: rr(x, -hw, w, hw * 2, 0.6), sh: rect(x, hw * 0.2, w, hw) })); cel(c, g.p, col, { sh: g.sh, lw: LW * 0.85 }); }
  /** Pedra preciosa: cor, sombra, e o ponto de luz branco. */
  function gem(c, x, y, r, col) {
    cel(c, pc(`gem${x},${y},${r}`, () => circ(x, y, r)), col, { sh: pc(`gems${x},${y},${r}`, () => circ(x + r * 0.45, y + r * 0.45, r * 0.85)), lw: LW * 0.8 });
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, TAU); c.fill();
  }
  /** Luz somada (cristal, runa, brasa): dois círculos, sem gradiente. a = 0..1. fixed: a cor vale mesmo na cópia de osso
   *  (o raio roxo do Trovão de osso); sem ela, na cópia de osso a luz sai na cor do encantamento preso (liveRGB, abaixo). */
  let liveRGB = null;
  function glow(c, x, y, r, rgb, a, fixed) {
    if (a <= 0.01) return; if (liveRGB && !fixed) rgb = liveRGB;
    c.save(); c.globalCompositeOperation = 'lighter';
    c.globalAlpha = Math.min(1, a) * 0.22; c.fillStyle = `rgb(${rgb})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.globalAlpha = Math.min(1, a) * 0.45; c.beginPath(); c.arc(x, y, r * 0.5, 0, TAU); c.fill();
    c.restore();
  }
  /** Fenda do meio da lâmina (o "sulco"): um risco escuro afinando nas pontas. */
  function fuller(c, x0, x1, y, w, col) { c.strokeStyle = shade(col, -0.4); c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  /** Cabeça de machado/martelo para o lado que LIDERA o golpe. No golpe a arma gira de "erguida atrás da cabeça" (ângulo −2,6) para
   *  "embaixo, à frente" (+1,05): o lado +y do quadro vai na frente, e é ali que fica o gume. Os desenhos foram feitos com a lâmina
   *  para cima (−y, mais fácil de pensar), então são espelhados aqui; sem isso o gume apontava para a cabeça de quem segura. */
  const fore = (c, fn) => { c.save(); c.scale(1, -1); fn(); c.restore(); };
  const lam = (c, key, col, mk) => { const B = pc(key, mk); cel(c, B.out, col, { sh: B.sh, hi: B.hi }); return B; };

  // ---------- as armas ----------
  // Cada uma: tip (onde fica a ponta, para brilho, faíscas e rastro), draw(c) com o que é PARADO (vira um carimbo, abaixo) e, se
  // tiver, live(c, k) com o que se mexe (brilho, faísca, fita, runa), pintado por cima a cada quadro; k = { t, glow, draw, wa }.
  const W = {};

  // ===== espadas =====
  W.sword_0 = { tip: 36, draw(c) {           // Gládio de Treino: de madeira, cintura de gládio, guarda redonda e cabo de corda
    cel(c, pc('s0p', () => circ(-7.4, 0, 2.5)), WOOD_D, { sh: pc('s0ps', () => rect(-10, 0.4, 6, 3)) });
    grip(c, 's0g', -5.6, 4, 1.55, '#c9b07a', '#8a6a3a');
    cel(c, pc('s0x', () => ell(4.9, 0, 1.6, 4.2)), WOOD_D, { sh: pc('s0xs', () => rect(3, 0.6, 4, 5)) });
    lam(c, 's0b', WOOD_L, () => blade(6.2, 36, t => t < 0.78 ? 2.9 - 0.45 * Math.sin(Math.PI * t / 0.78) : 2.9 * Math.pow((1 - t) / 0.22, 0.6)));
    c.strokeStyle = shade(WOOD_L, -0.28); c.lineWidth = 0.4; c.beginPath(); c.moveTo(9, -1.1); c.quadraticCurveTo(20, -0.4, 30, -1.2); c.moveTo(12, 1.2); c.quadraticCurveTo(22, 1.8, 29, 1); c.stroke();
  } };
  W.sword_1 = { tip: 41, draw(c) {           // Espada Ferrada: lâmina de ferro com sulco, guarda reta, pomo de disco
    cel(c, pc('s1p', () => ell(-7.6, 0, 1.8, 2.9)), shade(IRN, -0.12), { sh: pc('s1ps', () => rect(-10, 0.4, 5, 3)) });
    grip(c, 's1g', -5.8, 3.8, 1.5, LEATH, WRAP);
    cel(c, pc('s1x', () => rr(3.6, -6.2, 2.6, 12.4, 1)), shade(IRN, -0.15), { sh: pc('s1xs', () => rect(3, 0.4, 4, 7)) });
    lam(c, 's1b', IRN, () => blade(6.2, 41, straight(2.75, 2.25, 0.15)));
    fuller(c, 8.5, 30, 0, 0.75, IRN);
  } };
  W.sword_2 = { tip: 45, draw(c) {           // Espada de Aço Temperado: mais longa, guarda de braços curvados para a lâmina, linha da têmpera
    cel(c, pc('s2p', () => poly([[-10.2, 0], [-7.6, -2.5], [-5.2, 0], [-7.6, 2.5]])), STL, { sh: pc('s2ps', () => poly([[-10.2, 0], [-5.2, 0], [-7.6, 2.5]])) });
    grip(c, 's2g', -5.4, 3.8, 1.6, '#2e2622', '#d8dee6');
    cel(c, pc('s2x', () => poly([[3.4, -1.5], [3.8, -6.4], [6.8, -8.6], [6.3, -6], [5.9, -1.5], [5.9, 1.5], [6.3, 6], [6.8, 8.6], [3.8, 6.4], [3.4, 1.5]])), shade(STL, -0.18), { sh: pc('s2xs', () => rect(3, 0.3, 5, 9)) });
    lam(c, 's2b', STL, () => blade(6.2, 45, straight(2.95, 2.35, 0.14)));
    c.strokeStyle = shade(STL, 0.42); c.lineWidth = 0.45; c.beginPath();
    for (let x = 8; x <= 37; x += 0.8) { const y = 1.25 + Math.sin(x * 0.9) * 0.35; x === 8 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();   // hamon: a linha ondulada da têmpera
  } };
  W.sword_3 = { tip: 47, draw(c) {           // Lâmina Élfica de Mithril: fina e curva, guarda de duas folhas, esmeralda
    cel(c, pc('s3p', () => { const p = new Path2D(); p.moveTo(-5, 0); p.quadraticCurveTo(-8, -2.8, -11, 0); p.quadraticCurveTo(-8, 2.8, -5, 0); return p; }), '#7cc48a', {});
    grip(c, 's3g', -5.6, 3.8, 1.3, '#ebe3cb', '#6aa878');
    const lf = s => pc('s3l' + s, () => { const p = new Path2D(); p.moveTo(3.6, s * 0.8); p.quadraticCurveTo(4.6, s * 6.6, 10, s * 7.6); p.quadraticCurveTo(7.6, s * 3, 6, s * 0.6); p.closePath(); return p; });
    for (const s of [-1, 1]) cel(c, lf(s), '#7cc48a', { sh: s > 0 ? lf(s) : null, shk: -0.22 });
    lam(c, 's3b', MTH, () => blade(5.6, 47, t => t < 0.82 ? 2.3 - 0.7 * t : 1.73 * Math.pow((1 - t) / 0.18, 0.7), t => -2.8 * t * t));
    gem(c, 4.8, 0, 1.5, EMER);
  } };
  const S4B = () => blade(7, 48, straight(3.4, 2.6, 0.15));
  W.sword_4 = { tip: 48, draw(c) {        // Aurora do Imperador: lâmina larga clara com veio de ouro, guarda de sol, rubis
    cel(c, pc('s4p', () => circ(-8.2, 0, 2.9)), GLD, { sh: pc('s4ps', () => rect(-12, 0.6, 8, 3)) });
    gem(c, -8.2, 0, 1.25, RED);
    grip(c, 's4g', -5.6, 3.6, 1.7, '#7a1f24', GLD);
    const rays = pc('s4r', () => { const p = []; for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i / 15 * Math.PI, r = i % 2 ? 4.4 : 8.2; p.push([5 + Math.cos(a) * r * 0.55, Math.sin(a) * r]); } return poly([[3.6, -4]].concat(p, [[3.6, 4]])); });
    cel(c, rays, GLD, { sh: pc('s4rs', () => rect(0, 0.5, 12, 9)) });
    lam(c, 's4b', '#eef2f5', S4B);
    const inl = pc('s4f', () => poly([[9, -0.75], [34, -0.4], [36, 0], [34, 0.4], [9, 0.75]]));     // veio de ouro no meio da lâmina
    c.fillStyle = GLD; c.fill(inl); c.strokeStyle = shade(GLD, -0.4); c.lineWidth = 0.35; c.stroke(inl);
    gem(c, 5.2, 0, 1.5, RED);
  }, live(c, k) {
    const ph = (k.t * 0.4) % 1, B = pc('s4b', S4B);      // um lampejo que corre a lâmina, devagar
    if (ph < 0.5) { const x = 9 + ph / 0.5 * 34; c.save(); c.clip(B.out); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.sin(ph / 0.5 * Math.PI) * 0.7; c.fillStyle = '#fff6d8'; c.beginPath(); c.moveTo(x - 1.6, -4); c.lineTo(x + 0.6, -4); c.lineTo(x + 1.6, 4); c.lineTo(x - 0.6, 4); c.fill(); c.restore(); }
  } };

  // ===== adagas =====
  W.dagger_0 = { tip: 21, draw(c) {          // Adaga de Arena: folha de bronze, cabo de madeira
    cel(c, pc('d0p', () => circ(-7, 0, 2.1)), WOOD_D, { sh: pc('d0ps', () => rect(-10, 0.3, 6, 3)) });
    grip(c, 'd0g', -5.4, 3, 1.4, WOOD, WRAP);
    cel(c, pc('d0x', () => rr(3, -3.6, 1.9, 7.2, 0.8)), shade(BRZ, -0.2), {});
    lam(c, 'd0b', BRZ, () => blade(4.6, 21, leaf(2.9, 0.42)));
  } };
  W.dagger_1 = { tip: 23, draw(c) {          // Punhal Ferrado: triangular, guarda reta, pomo de argola
    cel(c, pc('d1p', () => { const p = circ(-8.2, 0, 2.6); p.arc(-8.2, 0, 1.1, 0, TAU, true); return p; }), shade(IRN, -0.12), { eo: true });
    grip(c, 'd1g', -5.6, 3, 1.45, LEATH, WRAP);
    cel(c, pc('d1x', () => rr(3, -4.8, 2, 9.6, 0.8)), shade(IRN, -0.18), {});
    lam(c, 'd1b', IRN, () => blade(5, 23, t => 2.9 * Math.pow(1 - t, 0.9)));
  } };
  W.dagger_2 = { tip: 26, draw(c) {          // Estilete de Aço: agulha comprida, guarda fina com bolinhas
    cel(c, pc('d2p', () => circ(-7.4, 0, 2)), STL, { sh: pc('d2ps', () => rect(-10, 0.3, 6, 3)) });
    grip(c, 'd2g', -5.6, 3.2, 1.3, '#26222a', '#d8dee6');
    cel(c, pc('d2x', () => rr(3.2, -5.4, 1.4, 10.8, 0.6)), shade(STL, -0.2), {});
    for (const s of [-1, 1]) cel(c, pc('d2b' + s, () => circ(3.9, s * 5.8, 1.15)), shade(STL, -0.1), { lw: LW * 0.8 });
    lam(c, 'd2b', STL, () => blade(4.6, 26, t => 1.35 * Math.pow(1 - t, 0.7)));
  } };
  W.dagger_3 = { tip: 22, draw(c) {          // Lâmina-Sussurro: aço escuro curvado como garra, fio violeta
    cel(c, pc('d3p', () => { const p = circ(-7.6, 0, 2.2); p.arc(-7.6, 0, 0.9, 0, TAU, true); return p; }), DARK, { eo: true });
    grip(c, 'd3g', -5.4, 3, 1.4, '#1f1c24', '#6a4aa0');
    cel(c, pc('d3x', () => ell(3.8, 0, 1.2, 3.4)), shade(DARK, -0.15), {});
    const B = lam(c, 'd3b', DARK, () => blade(4.4, 22, t => t < 0.75 ? 2.6 - 0.6 * t : 2.15 * Math.pow((1 - t) / 0.25, 0.75), t => 4.2 * t * t));
    c.strokeStyle = VIOL; c.lineWidth = 0.6; c.beginPath(); for (let i = 3; i < B.bot.length - 1; i++) { const q = B.bot[i]; i === 3 ? c.moveTo(q[0], q[1] - 0.45) : c.lineTo(q[0], q[1] - 0.45); } c.stroke();
  } };
  W.dagger_4 = { tip: 25, draw(c) {          // Presa da Víbora Dourada: kris ondulado de ouro, guarda de cabeça de cobra
    cel(c, pc('d4p', () => { const p = circ(-7.8, 0, 2.4); return p; }), GLD, { sh: pc('d4ps', () => rect(-11, 0.5, 7, 3)) });
    c.strokeStyle = shade(GLD, -0.45); c.lineWidth = 0.45; c.beginPath(); c.arc(-7.8, 0, 1.2, 0.4, 5.4); c.stroke();
    grip(c, 'd4g', -5.6, 3, 1.45, '#1f3a26', GLD);
    lam(c, 'd4b', GLD, () => blade(5.2, 25, t => t < 0.82 ? 2.4 - 0.7 * t : 1.83 * Math.pow((1 - t) / 0.18, 0.7), t => 1.1 * Math.sin(t * Math.PI * 3)));
    cel(c, pc('d4h', () => { const p = new Path2D(); p.moveTo(3, 3.2); p.quadraticCurveTo(2.4, -4.6, 7.6, -4.4); p.quadraticCurveTo(9.4, -3.4, 7.4, -1.8); p.quadraticCurveTo(5.2, -0.6, 5.4, 3.2); p.closePath(); return p; }), '#3f8a4a', { sh: pc('d4hs', () => rect(2, 0.5, 8, 4)) });
    gem(c, 5.9, -3, 0.95, EMER);
  } };

  // ===== machados =====
  W.axe_0 = { tip: 31, draw(c) {             // Machadinha: cabo curto, cunha pequena de bronze
    pole(c, 'a0h', -7, 29, 1.6, WOOD);
    fore(c, () => {
      const edge = pc('a0e', () => [[19.6, -9.8]].concat(Q([19.6, -9.8], [25.2, -12.8], [30.8, -10.2])));
      const head = pc('a0o', () => poly([[22.6, 2.6], [22.6, -2], ...edge, [28.6, -2], [28.6, 2.6]]));
      cel(c, head, BRZ, { sh: pc('a0s', () => rect(25.6, -14, 8, 18)), hi: pc('a0b', () => bevel(edge, 25, -2, 1.5)) });
    });
  } };
  W.axe_1 = { tip: 37, draw(c) {             // Machado de Guerra: barba comprida (o gume desce em direção ao cabo)
    pole(c, 'a1h', -9, 36, 1.8, WOOD_D);
    grip(c, 'a1g', -6, 3, 1.95, LEATH, WRAP);
    fore(c, () => {
      const edge = pc('a1e', () => [[36.6, -16.4]].concat(Q([36.6, -16.4], [30, -20.6], [20.4, -15.6])));
      const head = pc('a1o', () => poly([[27.6, 2.8], [33.8, 2.8], [33.8, -2.4], [35.6, -8], ...edge, [25, -9], [28.2, -2.4]]));
      cel(c, head, IRN, { sh: pc('a1s', () => poly([[20, -16], [26, -6], [28.2, 3], [24, 3]])), hi: pc('a1b', () => bevel(edge, 30, -4, 1.7)) });
    });
    band(c, 'a1r', 27.4, 1.2, 2.9, shade(IRN, -0.2));
  } };
  W.axe_2 = { tip: 44, draw(c) {             // Machado do Carrasco: lâmina enorme em meia-lua, com furo, cabo com anéis
    pole(c, 'a2h', -11, 40, 2, WOOD_D);
    band(c, 'a2r1', 8, 1.4, 2.3, shade(IRN, -0.15)); band(c, 'a2r2', 18, 1.4, 2.3, shade(IRN, -0.15));
    fore(c, () => {
      // meia-lua: frente quase reta, gume largo e curvo, e a barba que volta curvada até o alvado (não um losango de pá)
      const edge = pc('a2e', () => [[45.6, -22.6]].concat(Q([45.6, -22.6], [39, -33], [19.2, -24.6], 12)));
      const head = pc('a2o', () => { const p = poly([[30.4, 3], [37, 3], [37, -2.6], ...Q([37, -2.6], [41.6, -9], [45.6, -22.6], 6), ...edge.slice(1), ...Q([19.2, -24.6], [30.6, -18.4], [30.4, -2.6], 8)]); p.moveTo(39.2, -14.5); p.arc(36.6, -14.5, 2.6, 0, TAU); return p; });
      cel(c, head, STL, { eo: true, sh: pc('a2s', () => poly([[18, -25], [26, -18], [31, -8], [30.4, 3], [24, 3]])), hi: pc('a2b', () => bevel(edge, 35, -10, 2.1)) });
    });
  } };
  W.axe_3 = { tip: 42, draw(c) {             // Fendedor de Mithril: dois gumes (lábris) e um espigão na ponta
    pole(c, 'a3h', -10, 38, 1.8, '#c9b48a');
    for (const x of [4, 20]) band(c, 'a3r' + x, x, 1.2, 2.1, STL);
    for (const s of [-1, 1]) {
      const edge = pc('a3e' + s, () => [[24, s * 15.6]].concat(Q([24, s * 15.6], [32.5, s * 12.4], [41, s * 15.6])));
      const wing = pc('a3o' + s, () => poly([[29.8, s * 2.4], ...Q([29.8, s * 2.4], [25.2, s * 9], [24, s * 15.6]), ...edge.slice(1), ...Q([41, s * 15.6], [39, s * 9], [35.2, s * 2.4])]));
      cel(c, wing, MTH, { sh: s > 0 ? wing : null, shk: -0.18, hi: pc('a3b' + s, () => bevel(edge, 32.5, 0, 1.6)) });
    }
    cel(c, pc('a3k', () => poly([[29.4, -2.9], [35.6, -2.9], [35.6, -1.7], [42.4, 0], [35.6, 1.7], [35.6, 2.9], [29.4, 2.9]])), shade(MTH, -0.12), { sh: pc('a3ks', () => rect(29, 0, 14, 3)) });
  } };
  W.axe_4 = { tip: 43, draw(c) {             // Devorador de Escudos: gume de dentes, gancho atrás, ferro negro com ouro e rubi
    pole(c, 'a4h', -10, 40, 2.1, '#3a2a22');
    for (const x of [-4, 10, 24]) band(c, 'a4r' + x, x, 1.3, 2.4, GLD);
    fore(c, () => {
      const teeth = [[43.2, -21], [40.6, -22.4], [38.6, -25.6], [35.6, -23.6], [32.8, -26.8], [29.8, -24], [26.8, -26.4], [24.6, -22.8], [21.4, -23]];
      const head = pc('a4o', () => poly([[30.4, 2.8], [37, 2.8], [37, -2.6], [40.6, -9], ...teeth, ...Q([21.4, -23], [26.6, -10], [30.4, -2.6], 6)]));
      cel(c, head, '#4a4650', { sh: pc('a4s', () => poly([[21, -23], [28, -8], [30.4, 3], [25, 3]])), hi: pc('a4b', () => bevel(teeth, 33, -10, 1.8)), hik: 0.5 });
      cel(c, pc('a4k', () => { const p = new Path2D(); p.moveTo(31, 2.6); p.quadraticCurveTo(33, 9, 27, 13.2); p.quadraticCurveTo(35, 9, 36.8, 2.6); p.closePath(); return p; }), '#4a4650', { sh: pc('a4ks', () => rect(32, 0, 8, 14)) });
      c.strokeStyle = GLD; c.lineWidth = 0.7; c.beginPath(); c.moveTo(30.6, -3); c.lineTo(36.8, -3); c.stroke();
      gem(c, 32.6, -12.4, 1.7, RED);
    });
  } };

  // ===== martelos =====
  W.hammer_0 = { tip: 38, draw(c) {          // Maça de Madeira: porrete engrossando, nós e cravos de ferro
    const club = pc('h0o', () => poly([[-8, -1.8], [10, -2.3], [24, -4.6], ...Q([24, -4.6], [31, -7.2], [35, -5.2], 5), ...Q([35, -5.2], [39.6, 0], [35, 5.2], 6), ...Q([35, 5.2], [31, 7.2], [24, 4.6], 5), [10, 2.3], [-8, 1.8], ...Q([-8, 1.8], [-10, 0], [-8, -1.8], 3)]));
    cel(c, club, WOOD, { sh: pc('h0s', () => poly([[-10, 0.6], [40, 1.2], [40, 9], [-10, 9]])), hi: pc('h0h', () => poly([[4, -1.5], [24, -3.4], [32, -5], [24, -2.4], [4, -0.8]])) });
    c.fillStyle = shade(WOOD, -0.4); for (const [x, y] of [[16, -0.5], [27, 1.6]]) { c.beginPath(); c.ellipse(x, y, 1.4, 0.7, 0, 0, TAU); c.fill(); }
    for (const [x, y] of [[28.4, -4], [33.4, 2.2], [30, 3.6], [35, -2.6], [26, 0.4]]) gem(c, x, y, 1, IRN);
  } };
  W.hammer_1 = { tip: 32, draw(c) {          // Martelo de Forja: cabeça de ferreiro, face larga e pena arredondada
    pole(c, 'h1h', -8, 27, 1.6, WOOD);
    fore(c, () => {
      const head = pc('h1o', () => { const p = new Path2D(); p.moveTo(22.6, -10); p.lineTo(31.4, -10); p.lineTo(31.4, -6.4); p.lineTo(30.2, -4.6); p.lineTo(30.2, 3.8); p.quadraticCurveTo(30, 8.8, 27, 9.2); p.quadraticCurveTo(24, 8.8, 23.8, 3.8); p.lineTo(23.8, -4.6); p.lineTo(22.6, -6.4); p.closePath(); return p; });
      cel(c, head, IRN, { sh: pc('h1s', () => rect(27, -11, 6, 22)), hi: pc('h1h2', () => rect(22, -10, 10, 1.8)) });
    });
  } };
  W.hammer_2 = { tip: 45, draw(c) {          // Martelo de Cerco: marreta enorme com cintas de ferro
    pole(c, 'h2h', -12, 32, 2.1, WOOD_D);
    grip(c, 'h2g', -8, 4, 2.25, LEATH, WRAP);
    const head = pc('h2o', () => rr(30, -12, 14.4, 24, 1.8));
    cel(c, head, STL, { sh: pc('h2s', () => rect(37.6, -13, 8, 26)), hi: pc('h2hh', () => rect(30, -12, 14.4, 2)) });
    for (const y of [-6.6, 5.2]) { cel(c, pc('h2b' + y, () => rect(29.4, y, 15.6, 1.6)), shade(STL, -0.35), { lw: LW * 0.8 }); }
    c.fillStyle = INK; for (const [x, y] of [[32, -10], [42.4, -10], [32, 10], [42.4, 10]]) { c.beginPath(); c.arc(x, y, 0.6, 0, TAU); c.fill(); }
  } };
  const H3U = () => { const p = new Path2D(); p.moveTo(36.5, -6); p.lineTo(36.5, 6); p.moveTo(36.5, -3); p.lineTo(39.4, -6); p.moveTo(36.5, 1); p.lineTo(33.6, -2); p.moveTo(36.5, 4); p.lineTo(39.4, 6.4); return p; };
  W.hammer_3 = { tip: 43, draw(c) {       // Martelo Rúnico: cabeça anã de quinas cortadas, runas acesas
    pole(c, 'h3h', -11, 31, 2, '#4a3426');
    for (const x of [-6, 6, 22]) band(c, 'h3r' + x, x, 1.3, 2.3, STL);
    const head = pc('h3o', () => poly([[30.5, -8.5], [33.5, -11.5], [39.5, -11.5], [42.5, -8.5], [42.5, 8.5], [39.5, 11.5], [33.5, 11.5], [30.5, 8.5]]));
    cel(c, head, '#7fa3bd', { sh: pc('h3s', () => rect(36.5, -12, 7, 24)), hi: pc('h3hh', () => poly([[33.5, -11.5], [39.5, -11.5], [40.5, -10], [32.5, -10]])) });
    const runes = pc('h3u', H3U);
    c.save(); c.lineCap = 'round'; c.strokeStyle = '#1d3a52'; c.lineWidth = 1.5; c.stroke(runes); c.strokeStyle = shade(CYAN, -0.25); c.lineWidth = 0.75; c.stroke(runes); c.restore();
  }, live(c, k) {                            // as runas acendem e apagam devagar (luz somada por cima do risco)
    const pul = 0.65 + Math.sin(k.t * 3.2) * 0.25 + k.glow * 0.4;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = CYAN; c.lineWidth = 0.75; c.globalAlpha *= Math.min(1, pul); c.stroke(pc('h3u', H3U)); c.restore();
    glow(c, 36.5, 0, 8, '120,220,255', pul * 0.5);
  } };
  W.hammer_4 = { tip: 46, draw(c) {       // Trovão de Kharzum: ouro e pedra escura, raio gravado e faíscas
    pole(c, 'h4h', -11, 31, 2.1, '#2e2a28');
    for (const x of [-7, 4, 16, 26]) band(c, 'h4r' + x, x, 1.4, 2.4, GLD);
    cel(c, pc('h4o', () => rr(30.4, -10.4, 14.8, 20.8, 1.2)), GLD, { sh: pc('h4s', () => rect(38, -11, 8, 22)), hi: pc('h4hh', () => rect(30.4, -10.4, 14.8, 1.8)) });
    for (const s of [-1, 1]) cel(c, pc('h4f' + s, () => rr(29.4, s > 0 ? 10 : -13.4, 16.8, 3.4, 1)), '#5a5866', { sh: pc('h4fs' + s, () => rect(38, -14, 8, 28)) });
    const bolt = pc('h4z', () => poly([[39.4, -8], [34.4, 0.6], [37.6, 0.6], [35.4, 8], [40.8, -1.2], [37.6, -1.2]]));
    c.fillStyle = '#fff2b0'; c.fill(bolt); c.strokeStyle = shade(GLD, -0.5); c.lineWidth = 0.5; c.stroke(bolt);
  }, boneTop(c) {
    // cópia de osso. Pedidos do jogador: "os raios devem ficar roxos" e depois "o roxo deve ser mais forte pro escuro, deve passar
    // a mesma imponência [do Trovão], faça uns detalhes pretos". O ouro do original vira osso, e o que dava peso ao Trovão (pedra
    // escura nas faces, anéis no cabo, a placa do raio) volta em PRETO por cima: osso e preto, com o raio roxo fundo no meio.
    const INKB = '#17121c';
    for (const x of [-7, 4, 16, 26]) band(c, 'h4r' + x, x, 1.4, 2.4, INKB);                       // anéis pretos no cabo de osso
    for (const s of [-1, 1]) cel(c, pc('h4f' + s, () => rr(29.4, s > 0 ? 10 : -13.4, 16.8, 3.4, 1)), INKB, { sh: pc('h4fs' + s, () => rect(38, -14, 8, 28)) });
    const plate = pc('h4bp', () => rr(32.4, -9, 10.8, 18, 1.4));                                     // a placa preta onde o raio é cravado
    c.fillStyle = INKB; c.fill(plate); c.strokeStyle = INK; c.lineWidth = LW * 0.8; c.stroke(plate);
    c.strokeStyle = '#3d1873'; c.lineWidth = 0.4; c.beginPath(); if (c.roundRect) c.roundRect(33.3, -8.1, 9, 16.2, 1); else c.rect(33.3, -8.1, 9, 16.2); c.stroke();
    c.fillStyle = INKB;                                                                              // rebites pretos nas quinas do osso
    for (const [x, y] of [[31.4, -8.6], [44.2, -8.6], [31.4, 8.6], [44.2, 8.6]]) { c.beginPath(); c.arc(x, y, 0.62, 0, TAU); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = 0.4; c.lineCap = 'round'; c.lineJoin = 'round';              // a placa racha o osso em volta
    c.beginPath(); c.moveTo(43.2, -4); c.lineTo(44.2, -3.2); c.lineTo(44, -1.8); c.moveTo(32.4, 4.6); c.lineTo(31.4, 5.6); c.lineTo(31.7, 6.8); c.stroke();
    const bolt = pc('h4z', () => poly([[39.4, -8], [34.4, 0.6], [37.6, 0.6], [35.4, 8], [40.8, -1.2], [37.6, -1.2]]));
    c.fillStyle = '#6e22d6'; c.fill(bolt); c.strokeStyle = '#0b0412'; c.lineWidth = 0.7; c.stroke(bolt);
    c.strokeStyle = '#a66bff'; c.lineWidth = 0.42;                                                   // o fio do raio: roxo claro, nunca branco
    c.beginPath(); c.moveTo(38.6, -6); c.lineTo(36, 0); c.lineTo(37.4, 0.4); c.lineTo(36.4, 5.4); c.stroke();
  }, live(c, k) {
    // faíscas: 2 estalos curtos que mudam 12 vezes por segundo em volta da cabeça. Na cópia de osso são roxo fundo com contorno
    // preto (desenho por cima, não luz somada): luz somada de um roxo escuro some no fundo escuro, e o roxo tem de pesar
    const f = Math.floor(k.t * 12); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const pass = [k.bone ? ['source-over', '#0b0412', 1.5] : null, k.bone ? ['source-over', '#8a3cff', 0.75] : ['lighter', 'rgba(190,225,255,.9)', 0.7]].filter(Boolean);
    for (const [op, col, lw] of pass) { c.globalCompositeOperation = op; c.strokeStyle = col; c.lineWidth = lw;
      for (let i = 0; i < 2; i++) { const h = Math.sin((f + i * 7) * 12.9898) * 43758.5453, u = h - Math.floor(h), a = u * TAU, x = 37.8 + Math.cos(a) * 11, y = Math.sin(a) * 15;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 2.4 + 1.2, y + Math.sin(a) * 2.4 - 1); c.lineTo(x + Math.cos(a) * 3.6 - 1, y + Math.sin(a) * 3.6 + 1); c.lineTo(x + Math.cos(a) * 5.6, y + Math.sin(a) * 5.6); c.stroke(); } }
    c.restore();
    glow(c, 37.8, 0, 10, k.bone ? '110,30,230' : '255,230,140', (k.bone ? 0.42 : 0.25) + k.glow * 0.55, true);
  } };

  // ===== lanças (a ponta de metal fica NA FRENTE, no fim da haste) =====
  W.spear_0 = { tip: 66, draw(c) {           // Lança de Caça: folha de bronze, travessa de javali, amarração
    pole(c, 'l0h', -16, 51, 1.5, WOOD);
    grip(c, 'l0w', 45.6, 50.4, 1.75, '#c9b07a', '#8a6a3a');
    cel(c, pc('l0x', () => rr(50.2, -5, 1.7, 10, 0.7)), shade(BRZ, -0.15), {});
    cel(c, pc('l0k', () => poly([[50.6, -1.9], [53.6, -1.3], [53.6, 1.3], [50.6, 1.9]])), shade(BRZ, -0.1), {});
    lam(c, 'l0b', BRZ, () => blade(53.2, 66, leaf(3.3, 0.35)));
  } };
  W.spear_1 = { tip: 67, draw(c) {           // Lança Ferrada: ponta triangular de ferro, alvado com anéis
    pole(c, 'l1h', -16, 51, 1.5, WOOD_D);
    cel(c, pc('l1k', () => poly([[49.2, -1.9], [54.2, -1.4], [54.2, 1.4], [49.2, 1.9]])), shade(IRN, -0.15), { ln: pc('l1kl', () => { const p = new Path2D(); p.moveTo(51, -1.8); p.lineTo(51, 1.8); p.moveTo(52.6, -1.6); p.lineTo(52.6, 1.6); return p; }) });
    lam(c, 'l1b', IRN, () => blade(54, 67, t => 3.2 * Math.pow(1 - t, 0.95)));
  } };
  W.spear_2 = { tip: 70, draw(c) {           // Lança de Falange: ponta de folha longa e o espigão de bronze no pé da haste
    pole(c, 'l2h', -20, 51, 1.55, '#a07a4a');
    cel(c, pc('l2t', () => poly([[-19.6, -1.9], [-23, -1.6], [-28, 0], [-23, 1.6], [-19.6, 1.9]])), BRZ, { sh: pc('l2ts', () => rect(-29, 0, 10, 3)) });
    cel(c, pc('l2k', () => poly([[50.2, -1.9], [54.4, -1.3], [54.4, 1.3], [50.2, 1.9]])), shade(STL, -0.18), {});
    lam(c, 'l2b', STL, () => blade(54, 70, leaf(3.5, 0.33)));
    fuller(c, 56, 64, 0, 0.5, STL);
  } };
  W.spear_3 = { tip: 73, draw(c) {           // Lança de Mithril: ponta fina e longa com dois ganchos, haste clara com anéis de prata
    pole(c, 'l3h', -16, 51, 1.45, '#d8c090');
    for (const x of [20, 35, 47]) band(c, 'l3r' + x, x, 1, 1.75, STL);
    for (const s of [-1, 1]) cel(c, pc('l3f' + s, () => poly([[54.6, s * 1.2], [57.6, s * 1.4], [53.2, s * 5.6], [53.4, s * 3.6]])), MTH, {});
    cel(c, pc('l3k', () => poly([[50.6, -1.8], [55.4, -1.3], [55.4, 1.3], [50.6, 1.8]])), shade(MTH, -0.15), {});
    lam(c, 'l3b', MTH, () => blade(55, 73, leaf(2.3, 0.3)));
  } };
  W.spear_4 = { tip: 71, draw(c) {           // Lança do Sol Poente: ponta de ouro em chama, disco de sol atrás, fita vermelha ao vento
    pole(c, 'l4h', -16, 51, 1.55, '#6e2e22');
    for (const x of [-12, 20, 46]) band(c, 'l4r' + x, x, 1.2, 1.85, GLD);
    cel(c, pc('l4d', () => { const p = circ(53, 0, 5.4); p.arc(53, 0, 3.4, 0, TAU, true); return p; }), '#f08a3a', { eo: true, sh: pc('l4ds', () => rect(48, 1, 12, 6)) });
    lam(c, 'l4b', GLD, () => blade(54.6, 71, t => Math.max(0, leaf(3.7, 0.3)(t) + (t < 0.85 ? 0.55 * Math.sin(t * Math.PI * 4) : 0))));
  }, live(c, k) {                            // a fita presa no disco balança ao vento
    const sw = Math.sin(k.t * 4.2) * 1.4, sw2 = Math.sin(k.t * 4.2 - 1) * 2;
    const rib = (dy, a) => { const p = new Path2D(); p.moveTo(50, 1.6); p.quadraticCurveTo(45, 4 + dy + sw, 40, 7 + dy + sw2 * a); p.lineTo(41.2, 8.6 + dy + sw2 * a); p.quadraticCurveTo(46, 5 + dy + sw, 50.6, 3); p.closePath(); return p; };
    cel(c, rib(2.4, 1.3), shade(RED, -0.2), {}); cel(c, rib(0, 1), RED, {});
    glow(c, 53, 0, 9, '255,170,80', 0.3 + k.glow * 0.5);
  } };

  // ===== cajados =====
  W.staff_0 = { tip: 52, draw(c) {        // Cajado de Carvalho: madeira torta com nós, galhos que prendem uma luz verde, folhas
    pole(c, 't0h', -14, 43, 1.9, WOOD_D);
    c.fillStyle = shade(WOOD_D, -0.35); for (const [x, y] of [[8, -1.7], [26, 1.6]]) { c.beginPath(); c.ellipse(x, y, 1.6, 0.8, 0, 0, TAU); c.fill(); }
    cel(c, pc('t0o', () => circ(48, 0, 2.2)), '#8fe07a', { lw: LW * 0.8 });
    c.lineCap = 'round';
    for (const [col, w] of [[INK, 2.8], [WOOD_D, 1.4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(42, -1.2); c.quadraticCurveTo(48, -6.4, 53, -1.4); c.moveTo(42, 1.2); c.quadraticCurveTo(47.6, 6.2, 52.4, 2); c.moveTo(43, 0); c.quadraticCurveTo(50, -2, 52.4, 2); c.stroke(); }
    for (const [x, y, a] of [[44, -3.6, -2.2], [46.6, 4.2, 2.4]]) { c.save(); c.translate(x, y); c.rotate(a); cel(c, pc('t0l', () => { const p = new Path2D(); p.moveTo(0, 0); p.quadraticCurveTo(2.2, -1.6, 4.6, 0); p.quadraticCurveTo(2.2, 1.6, 0, 0); return p; }), '#5fae4a', { lw: LW * 0.75 }); c.restore(); }
  }, live(c, k) { glow(c, 48, 0, 7, '140,230,120', 0.6 + Math.sin(k.t * 3) * 0.2 + k.glow * 0.6); } };
  W.staff_1 = { tip: 53, draw(c) {        // Cajado Gravado: espiral entalhada, forquilha segurando um âmbar
    pole(c, 't1h', -14, 44, 1.8, WOOD, { grain: false });
    c.strokeStyle = shade(WOOD, -0.42); c.lineWidth = 0.55; c.beginPath(); for (let x = 6; x < 41; x += 3.4) { c.moveTo(x, -1.7); c.lineTo(x + 2.4, 1.7); } c.stroke();
    band(c, 't1f', -14.4, 2.4, 2.1, BRZ);
    c.lineCap = 'round'; for (const [col, w] of [[INK, 3], [WOOD, 1.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(43, 0); c.quadraticCurveTo(46, -4.4, 52, -3.6); c.moveTo(43, 0); c.quadraticCurveTo(46, 4.4, 52, 3.6); c.stroke(); }
    cel(c, pc('t1o', () => ell(49, 0, 3.1, 2.6)), AMBER, { sh: pc('t1os', () => rect(46, 0.6, 7, 3)), hi: pc('t1oh', () => ell(48, -1.2, 1.4, 0.6)), hik: 0.5 });
  }, live(c, k) { glow(c, 49, 0, 7, '255,180,80', 0.55 + Math.sin(k.t * 3.4) * 0.2 + k.glow * 0.6); } };
  W.staff_2 = { tip: 60, draw(c) {        // Cajado de Cristal: garras de aço segurando um cristal comprido de seis faces
    pole(c, 't2h', -14, 44, 1.7, '#4e3a2a');
    band(c, 't2r', 40, 3, 2.1, STL);
    const cr = pc('t2c', () => poly([[45, 0], [47.6, -3.4], [55.6, -3.4], [60, 0], [55.6, 3.4], [47.6, 3.4]]));
    cel(c, cr, CYAN, { sh: pc('t2cs', () => poly([[45, 0], [60, 0], [55.6, 3.4], [47.6, 3.4]])), hi: pc('t2ch', () => poly([[47.6, -3.4], [55.6, -3.4], [56.6, -2], [48.4, -2]])), hik: 0.5 });
    c.strokeStyle = shade(CYAN, -0.35); c.lineWidth = 0.4; c.beginPath(); c.moveTo(47.6, -3.4); c.lineTo(49, 0); c.lineTo(47.6, 3.4); c.moveTo(55.6, -3.4); c.lineTo(54.2, 0); c.lineTo(55.6, 3.4); c.moveTo(49, 0); c.lineTo(54.2, 0); c.stroke();
    c.lineCap = 'round'; for (const [col, w] of [[INK, 2.6], [STL, 1.2]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(43, -1.4); c.quadraticCurveTo(45, -4.8, 49.4, -4.2); c.moveTo(43, 1.4); c.quadraticCurveTo(45, 4.8, 49.4, 4.2); c.stroke(); }
  }, live(c, k) { glow(c, 52.5, 0, 11, '130,230,250', 0.6 + Math.sin(k.t * 2.6) * 0.2 + k.glow * 0.7); } };
  W.staff_3 = { tip: 57, draw(c) {        // Cajado Rúnico: anel de prata com uma pedra-runa flutuando e runas girando em volta
    pole(c, 't3h', -14, 43, 1.75, '#3c2c22');
    for (const x of [-4, 10, 24, 38]) band(c, 't3r' + x, x, 1.2, 2.05, STL);
    cel(c, pc('t3a', () => { const p = circ(49.4, 0, 6.6); p.arc(49.4, 0, 4.7, 0, TAU, true); return p; }), STL, { eo: true, sh: pc('t3as', () => rect(42, 1, 16, 8)) });
  }, live(c, k) {                            // a pedra flutua no anel e três runas giram em volta
    const by = Math.sin(k.t * 2.2) * 0.6, pul = 0.6 + Math.sin(k.t * 3) * 0.2 + k.glow * 0.6;
    glow(c, 49.4, by, 7, '120,180,255', pul);
    c.save(); c.translate(49.4, by); cel(c, pc('t3s', () => poly([[0, -3], [2.4, 0], [0, 3], [-2.4, 0]])), '#7fb4ff', { sh: pc('t3ss', () => poly([[2.4, 0], [0, 3], [-2.4, 0]])) });
    c.strokeStyle = '#e8f4ff'; c.lineWidth = 0.45; c.beginPath(); c.moveTo(0, -1.6); c.lineTo(0, 1.6); c.moveTo(0, -0.4); c.lineTo(1, -1.2); c.stroke(); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(150,200,255,.85)';
    for (let i = 0; i < 3; i++) { const a = k.t * 1.6 + i * 2.094, x = 49.4 + Math.cos(a) * 8.8, y = Math.sin(a) * 8.8; c.fillRect(x - 0.45, y - 1.2, 0.9, 2.4); c.fillRect(x - 0.45, y - 1.2, 1.6, 0.7); }
    c.restore();
  } };
  W.staff_4 = { tip: 58, draw(c) {        // Cajado do Eclipse: lua crescente de ouro abraçando um sol negro com coroa violeta
    pole(c, 't4h', -14, 43, 1.75, '#26222c');
    for (const x of [-10, 18, 40]) band(c, 't4r' + x, x, 1.3, 2.05, GLD);
    cel(c, pc('t4o', () => circ(51.6, 0, 3.5)), '#17121f', { hi: pc('t4oh', () => circ(50.4, -1.2, 1)), hik: 0.6 });
    const moon = pc('t4m', () => { const p = new Path2D(); p.arc(49.6, 0, 7.6, 0.75, TAU - 0.75, false); p.arc(52.4, 0, 6.2, TAU - 1.05, 1.05, true); p.closePath(); return p; });
    cel(c, moon, GLD, { sh: pc('t4ms', () => rect(40, 1, 20, 9)) });
  }, live(c, k) {                            // a coroa do eclipse respira em volta do sol negro
    const pul = 0.6 + Math.sin(k.t * 2.4) * 0.25 + k.glow * 0.6;
    glow(c, 51.6, 0, 9, '170,110,240', pul);
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(190,140,255,${(0.35 + 0.3 * pul).toFixed(3)})`; c.lineWidth = 1.1; c.beginPath(); c.arc(51.6, 0, 4.2 + Math.sin(k.t * 5) * 0.3, -0.9, 0.9); c.stroke(); c.restore();
  } };

  // ===== arcos (ficam em pé: a mão segura no meio; a corda puxa com k.draw) =====
  // shape(t), t de -1 (ponta de cima) a 1 (ponta de baixo): x do arco; w(t): meia-espessura do braço.
  const kitW = {};                                       // as mesmas ferramentas, para quem registra arma de fora deste arquivo (src/render/skyarms.js)
  const BOWS = {
    bow_0: { h: 27, col: WOOD, x: t => 2 + 6.6 * (1 - t * t), w: t => 2.3 - 1.1 * Math.abs(t), tipCol: WOOD_D, grip: LEATH, arrow: BRZ, fl: '#d8c9a2' },
    bow_1: { h: 27, col: '#7a4a28', x: t => { const r = Math.max(0, (Math.abs(t) - 0.7) / 0.3); return 2 + 7 * (1 - t * t) + 3.6 * r * r; }, w: t => 2.4 - 1.2 * Math.abs(t), tipCol: '#2a1e18', grip: WRAP, arrow: IRN, fl: RED },
    bow_2: { h: 27, col: BONE, x: t => { const r = Math.max(0, (Math.abs(t) - 0.62) / 0.38); return 2 + 7.4 * (1 - t * t) + 5 * r * r; }, w: t => 2.8 - 1.4 * Math.abs(t), tipCol: '#5a4030', grip: LEATH, arrow: STL, fl: '#3a3a3a', bands: true },
    bow_3: { h: 31, col: '#dccba2', x: t => { const r = Math.max(0, (Math.abs(t) - 0.75) / 0.25); return 2 + 6.8 * (1 - t * t) + 2.6 * r * r; }, w: t => 2.1 - 1.1 * Math.abs(t), tipCol: '#5fae4a', grip: '#cfd6de', arrow: MTH, fl: '#5fae4a', leaf: true },
    // Arco do Sopro (peça única de Sylvaneth, item.art = 'sopro'): madeira clara de vento, recurvo duplo, sem flecha de verdade —
    // a "flecha" puxada é de ar (ciano translúcido) e espirais de vento correm pelos braços
    sopro_3: { h: 30, col: '#d9eef2', x: t => { const a = Math.abs(t), r = Math.max(0, (a - 0.55) / 0.45); return 2 + 5.4 * (1 - t * t) + 6.2 * r * r - 1.8 * Math.sin(a * Math.PI) * (a < 0.55 ? 1 : 0); }, w: t => 2.2 - 1.1 * Math.abs(t), tipCol: '#7fd8e8', grip: '#5f8ea3', arrow: 'rgba(160,240,255,.85)', fl: 'rgba(220,250,255,.8)', wind: true },
    bow_4: { h: 29, col: '#d4dce4', x: t => { const r = Math.max(0, (Math.abs(t) - 0.7) / 0.3); return 2 + 7.2 * (1 - t * t) + 3.4 * r * r; }, w: t => 2.4 - 1.2 * Math.abs(t), tipCol: GLD, grip: GLD, arrow: GLD, fl: '#fff2c0', sun: true },
  };
  function bowDraw(id) {
    const B = BOWS[id];
    return { tip: 30, bow: true, grip: B.x(0), draw(c, k) {                       // já em pé: quem chama desfaz o giro da mão (o arco não gira com o braço)
      const pull = (k.draw || 0) * 15, h = B.h, bend = pull * 0.18;   // puxada, o meio do arco recua um pouco
      const g = pc(id + 'L' + Math.round(pull * 2), () => {          // o braço muda pouco ao puxar: guarda poucos desenhos (de meia em meia unidade)
        const N = 20, X = t => B.x(t) - bend * (1 - t * t), L = [], Rr = [], M = [];
        for (let i = 0; i <= N; i++) { const t = -1 + 2 * i / N, x = X(t), y = t * h, dx = X(Math.min(1, t + 0.01)) - X(Math.max(-1, t - 0.01)), dy = 0.02 * h, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, w = B.w(t);
          L.push([x + nx * w, y + ny * w]); Rr.push([x - nx * w, y - ny * w]); M.push([x, y]); }
        return { out: poly(L.concat(Rr.slice().reverse())), sh: poly(M.concat(Rr.slice().reverse())) };   // sombra: a metade de dentro (lado da corda)
      });
      const tx = B.x(1), sx = tx - pull;
      // corda (atrás do braço) e flecha
      c.lineCap = 'round'; c.strokeStyle = B.str || (B.sun ? '#fff6d8' : B.wind ? '#bdf4ff' : '#efe6cf'); c.lineWidth = 0.8; c.beginPath(); c.moveTo(tx, -h); c.lineTo(sx, 0); c.lineTo(tx, h); c.stroke();
      if (B.sun || B.strGlow) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = B.strGlow || 'rgba(255,230,160,.35)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(tx, -h); c.lineTo(sx, 0); c.lineTo(tx, h); c.stroke(); c.restore(); }
      if (B.under) B.under(c, t => [B.x(t) - bend * (1 - t * t), t * h], kitW);          // penas atrás do braço (Arco do IV)
      cel(c, g.out, B.col, { sh: g.sh, shk: -0.26 }); if (B.over) B.over(c, t => [B.x(t) - bend * (1 - t * t), t * h], kitW);
      if (B.wind) { c.strokeStyle = '#7fb8c8'; c.lineWidth = 0.6; c.beginPath(); for (const t of [-0.62, -0.3, 0.3, 0.62]) { const x = B.x(t) - bend * (1 - t * t), y = t * h; c.moveTo(x - 1.2, y - 1.6); c.quadraticCurveTo(x + 1.6, y, x - 1.2, y + 1.6); } c.stroke(); }
      if (B.bands) { c.strokeStyle = shade(B.col, -0.5); c.lineWidth = 0.7; c.beginPath(); for (const t of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) { const x = B.x(t) - bend * (1 - t * t), y = t * h, w = B.w(t); c.moveTo(x - w, y); c.lineTo(x + w, y); } c.stroke(); }
      // pontas
      for (const s of [-1, 1]) {
        const x = B.x(s), y = s * h;
        if (B.leaf) { c.save(); c.translate(x, y); c.rotate(s * 0.6 - 0.3); cel(c, pc('bLf', () => { const p = new Path2D(); p.moveTo(0, 0); p.quadraticCurveTo(1.8, -1.4, 4, 0); p.quadraticCurveTo(1.8, 1.4, 0, 0); return p; }), B.tipCol, { lw: LW * 0.75 }); c.restore(); }
        else cel(c, pc(id + 'tp' + s, () => circ(x, y, 1.25)), B.tipCol, { lw: LW * 0.8 });
      }
      // empunhadura no meio
      const gx = B.x(0) - bend;
      cel(c, rr(gx - 2.1, -3.4, 4.2, 6.8, 1.4), B.grip, { sh: rect(gx, -4, 3, 8) });
      if (B.sun) { c.save(); c.translate(gx, 0); cel(c, pc('b4s', () => { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 2.4 : 4; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return poly(p); }), GLD, {}); gem(c, 0, 0, 1.2, RED); c.restore(); }
      if (k.draw > 0.05) {
        c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(sx, 0); c.lineTo(34, 0); c.stroke(); c.strokeStyle = '#d8c9a2'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(sx, 0); c.lineTo(34, 0); c.stroke();
        cel(c, poly([[33.4, -2.4], [40.4, 0], [33.4, 2.4], [34.6, 0]]), B.arrow, { lw: LW * 0.8 });
        for (const s of [-1, 1]) cel(c, poly([[sx + 0.4, 0], [sx + 4.6, 0], [sx + 2.2, s * 2.4], [sx - 0.6, s * 2.2]]), B.fl, { lw: LW * 0.7 });
      }
    } };
  }
  for (const id in BOWS) W[id] = bowDraw(id);

  // ===== bestas (arma secundária, #116): seguradas como uma arma de punho, a coronha atrás da mão e o arco atravessado na frente =====
  // Quadro igual ao das outras armas: a mão no meio da empunhadura (x≈0), +x para a frente. O arco (a "verga") fica em pé na ponta
  // da coronha, curvado para a frente; a corda vem das pontas até a noz armada; o virote deitado em cima. Lê-se de longe pela
  // silhueta em T, que nenhuma outra arma tem. O nível se lê como nas outras: madeira → ferro → aço de cerco → mithril → dragão negro.
  const XBOWS = [
    { tip: 31, stock: WOOD, prod: WOOD_D, pw: 1.5, ph: 11, px: 22, string: '#efe6cf', head: BRZ, fl: '#d8c9a2', wrap: '#c9b07a' },                         // de Caça
    { tip: 32, stock: '#6a4a30', prod: IRN, pw: 1.4, ph: 12, px: 23, string: '#e6dccb', head: IRN, fl: RED, bands: [IRN, -4, 9, 17] },                   // Ferrada
    { tip: 34, stock: WOOD_D, prod: STL, pw: 2.1, ph: 13.5, px: 24, string: '#dcd2c0', head: STL, fl: '#3a3a3a', bands: [STL, -6, 6, 15], stirrup: true, crank: true },   // de Cerco
    { tip: 33, stock: '#dccba2', prod: MTH, pw: 1.2, ph: 12.5, px: 23.5, string: '#e8fff4', head: MTH, fl: '#5fae4a', leaf: true, gemc: EMER },          // de Mithril
    { tip: 35, stock: '#2e2a28', prod: '#474b58', pw: 1.7, ph: 13, px: 24, string: '#f2e6c8', head: GLD, fl: '#c8383a', bands: [GLD, -5, 8, 16], dragon: true },   // do Dragão Negro
  ];
  function xbowDraw(i) {
    const X = XBOWS[i], id = 'xbow_' + i;
    return { tip: X.tip, draw(c) {
      // coronha: um bloco atrás da mão que desce (encosta no ombro) e a haste fina até a verga
      cel(c, pc(id + 'b', () => poly([[-13.5, -1.6], [-4, -2.2], [-4, 2.2], [-9.5, 5.8], [-13.8, 5.2]])), X.stock, { sh: pc(id + 'bs', () => rect(-14, 2, 11, 5)) });
      cel(c, pc(id + 'h', () => rr(-4.6, -1.9, X.px - 0.5 + 4.6, 3.8, 1)), X.stock, { sh: pc(id + 'hs', () => rect(-5, 0.5, X.px + 6, 2)), hi: pc(id + 'hh', () => rect(-3, -1.9, X.px, 0.7)), hik: 0.2 });
      grip(c, id + 'g', -3.2, 3.2, 2.15, X.wrap || LEATH, WRAP);
      // gatilho: alavanca longa por baixo, o jeito antigo
      c.strokeStyle = INK; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(5.6, 1.6); c.quadraticCurveTo(3.4, 6.6, -2.8, 7.4); c.stroke();
      c.strokeStyle = shade(X.prod, 0.1); c.lineWidth = 0.6; c.stroke();
      if (X.bands) for (const x of X.bands.slice(1)) band(c, id + 'r' + x, x, 1.2, 2.2, X.bands[0]);
      if (X.crank) {                                  // manivela de cerco (o carretel que arma a corda) na coronha
        cel(c, pc(id + 'k', () => circ(-8.6, -3.6, 2.2)), STL, { sh: pc(id + 'ks', () => rect(-9, -3.4, 4, 3)) });
        c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-8.6, -3.6); c.lineTo(-12.6, -7.4); c.stroke();
      }
      // a verga: dois braços curvos saindo da ponta da haste, as pontas para trás
      const prod = pc(id + 'p', () => { const L = [], Rr = [], M = [], N = 16;
        for (let k = 0; k <= N; k++) { const t = -1 + 2 * k / N, x = X.px + 2.2 * (1 - t * t) - 0.4, y = t * X.ph, w = X.pw * (1 - 0.45 * Math.abs(t)); L.push([x + w, y]); Rr.push([x - w, y]); M.push([x, y]); }
        return { out: poly(L.concat(Rr.slice().reverse())), sh: poly(M.concat(Rr.slice().reverse())) }; });
      // corda (atrás da verga) armada na noz
      const nut = X.px - 13;
      c.strokeStyle = X.string; c.lineWidth = 0.75; c.beginPath(); c.moveTo(X.px - 0.4, -X.ph); c.lineTo(nut, 0); c.lineTo(X.px - 0.4, X.ph); c.stroke();
      cel(c, prod.out, X.prod, { sh: prod.sh, shk: -0.28 });
      for (const sgn of [-1, 1]) {
        if (X.leaf) { c.save(); c.translate(X.px - 0.4, sgn * X.ph); c.rotate(sgn * 1.9); cel(c, pc('xbLf', () => { const p = new Path2D(); p.moveTo(0, 0); p.quadraticCurveTo(1.6, -1.2, 3.6, 0); p.quadraticCurveTo(1.6, 1.2, 0, 0); return p; }), '#5fae4a', { lw: LW * 0.75 }); c.restore(); }
        else cel(c, pc(id + 'tp' + sgn, () => circ(X.px - 0.4, sgn * X.ph, X.dragon ? 1.5 : 1.1)), X.dragon ? GLD : shade(X.prod, -0.25), { lw: LW * 0.8 });
      }
      cel(c, pc(id + 'n', () => rr(nut - 1.4, -2.6, 2.8, 2.4, 0.8)), X.dragon ? GLD : IRN, { lw: LW * 0.8 });
      // o virote deitado em cima da haste: haste, penas e a ponta passando a verga
      c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(nut, -2.6); c.lineTo(X.tip - 4, -2.6); c.stroke();
      c.strokeStyle = '#cdb88a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(nut, -2.6); c.lineTo(X.tip - 4, -2.6); c.stroke();
      cel(c, pc(id + 'vf', () => poly([[nut + 0.4, -2.6], [nut + 4.4, -2.6], [nut + 2.2, -5.2], [nut - 0.4, -4.8]])), X.fl, { lw: LW * 0.7 });
      cel(c, pc(id + 'vh', () => poly([[X.tip - 4.6, -4.6], [X.tip, -2.6], [X.tip - 4.6, -0.6], [X.tip - 3.6, -2.6]])), X.head, { lw: LW * 0.8 });
      if (X.stirrup) cel(c, pc(id + 'st', () => { const p = new Path2D(); p.moveTo(X.px + 1.6, -2.4); p.quadraticCurveTo(X.px + 7.4, -3.4, X.px + 7.4, 0); p.quadraticCurveTo(X.px + 7.4, 3.4, X.px + 1.6, 2.4); p.lineTo(X.px + 1.6, 1.1); p.quadraticCurveTo(X.px + 5.8, 1.8, X.px + 5.8, 0); p.quadraticCurveTo(X.px + 5.8, -1.8, X.px + 1.6, -1.1); p.closePath(); return p; }), STL, {});
      if (X.gemc) gem(c, 1, -3.6, 1.2, X.gemc);
      if (X.dragon) {                                 // cabeça de dragão na ponta da haste, debaixo do virote, com olho de rubi
        cel(c, pc(id + 'dg', () => poly([[X.px - 2, -1.6], [X.px + 5.6, -0.4], [X.px + 7.4, 1.4], [X.px + 4.6, 2.2], [X.px + 5.8, 3.6], [X.px + 1.6, 3.2], [X.px - 2, 2.2]])), '#2e2a28', { sh: pc(id + 'dgs', () => rect(X.px - 3, 1.4, 12, 3)) });
        gem(c, X.px + 2.6, 0.6, 0.8, RED);
      }
    }, live: XBOWS[i].dragon ? (c, k) => {           // a boca do dragão solta brasa devagar
      const pul = 0.45 + Math.sin(k.t * 3.6) * 0.2 + k.glow * 0.5; glow(c, XBOWS[4].px + 7, 1.8, 5, '255,120,60', pul);
    } : null };
  }
  for (let i = 0; i < 5; i++) W['xbow_' + i] = xbowDraw(i);

  // ===== peças únicas da mão secundária =====
  // Chicote do Domador (Gorkhal): cabo trançado com pomo de nó e a tira de couro caída em S, afinando até o estalo da ponta.
  // A tira é desenhada parada (carimbo): balançar por quadro custava refazer o contorno a cada quadro e não lia melhor de longe.
  const WHIP_PATH = () => { const P = [[8, 0], [15, -2.6], [21, 0.4], [26.5, 4.8], [31, 3.2], [34.6, -1.2]]; const top = [], bot = [], N = 30;
    const at = u => { const f = u * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    for (let k = 0; k <= N; k++) { const u = k / N, q = at(u), q2 = at(Math.min(1, u + 0.02)), q1 = at(Math.max(0, u - 0.02)), dx = q2[0] - q1[0], dy = q2[1] - q1[1], l = Math.hypot(dx, dy) || 1, w = 1.35 * (1 - u) + 0.25;
      top.push([q[0] + dy / l * w, q[1] - dx / l * w]); bot.push([q[0] - dy / l * w, q[1] + dx / l * w]); }
    return { out: poly(top.concat(bot.reverse())), sh: poly(bot.slice()) }; };
  W.whip_2 = { tip: 36, draw(c) {
    const L = pc('wpL', WHIP_PATH); cel(c, L.out, '#6a4428', { lw: LW * 0.85 });
    cel(c, pc('wpp', () => circ(-8.2, 0, 2.3)), '#3b2a1e', { sh: pc('wpps', () => rect(-11, 0.4, 6, 3)) });
    grip(c, 'wpg', -6.2, 6.6, 1.75, '#8a6038', '#3b2a1e');
    cel(c, pc('wpk', () => rr(6.2, -2.1, 2.6, 4.2, 1)), '#3b2a1e', {});          // o nó onde o cabo vira tira
    cel(c, pc('wpt', () => poly([[34, -1.8], [37.4, -2.8], [35.2, -0.4]])), '#d8c9a2', { lw: LW * 0.7 });   // a ponteira (o estalo)
  } };
  // Tocha de Guerra (Porto): cabo de madeira, gaiola de ferro e pano de piche; o fogo é ao vivo (tremula e ilumina)
  W.torch_1 = { tip: 34, draw(c) {
    pole(c, 'tcH', -9, 22, 1.6, WOOD);
    grip(c, 'tcG', -4.5, 4.5, 1.8, LEATH, WRAP);
    cel(c, pc('tcR', () => rr(20.4, -3.4, 7.4, 6.8, 2.4)), '#3a2c24', { sh: pc('tcRs', () => rect(20, 0.6, 9, 4)), ln: pc('tcRl', () => { const p = new Path2D(); for (const x of [22, 24.2, 26.4]) { p.moveTo(x, -3.4); p.lineTo(x + 1, 3.4); } return p; }), lnw: 0.5 });
    cel(c, pc('tcC', () => { const p = new Path2D(); p.rect(19.2, -4, 1.6, 8); p.rect(27.2, -3.6, 1.4, 7.2); return p; }), IRN, { lw: LW * 0.8 });   // gaiola: dois aros (um caminho só; addPath falta em navegador antigo)
  }, live(c, k) {
    // três línguas de fogo (laranja, amarela, miolo claro) que mudam de altura no tempo — luz somada, sem degradê
    const f = (a, b) => 0.5 + 0.5 * Math.sin(k.t * a + b);
    c.save(); c.globalCompositeOperation = 'lighter';
    const tongue = (len, w, col, ph) => { c.fillStyle = col; c.beginPath(); c.moveTo(27.4, -w); c.quadraticCurveTo(27.4 + len * 0.55, -w * 1.4 + Math.sin(k.t * 9 + ph) * 1.2, 27.4 + len, Math.sin(k.t * 7 + ph) * 1.6); c.quadraticCurveTo(27.4 + len * 0.55, w * 1.4 + Math.sin(k.t * 8 + ph) * 1.2, 27.4, w); c.closePath(); c.fill(); };
    tongue(8 + f(6, 0) * 3, 3.6, 'rgba(240,110,40,.8)', 0); tongue(6 + f(8, 1) * 2.4, 2.4, 'rgba(255,190,70,.85)', 1.7); tongue(3.6 + f(11, 2) * 1.6, 1.3, 'rgba(255,245,200,.9)', 3.1);
    c.restore();
    glow(c, 30, 0, 14, '255,150,60', 0.45 + f(5, 0.4) * 0.2 + k.glow * 0.4);
  } };

  // ===== punhos (por cima das mãos do desenho; quadro do antebraço, em unidades do mundo) =====
  // origem no meio do punho fechado, +x do cotovelo para os nós dos dedos; o punho do desenho vai de x≈-5 a x≈4.5, y≈-5..5.
  /** Luva de couro cobrindo o punho inteiro e o pulso: a base das manoplas (o punho fechado do desenho some por baixo). */
  function glove(c, dk, col, cuff) {
    cel(c, rr(-8.6, -4.5, 5.2, 9, 1.4), dk(cuff || shade(col, -0.18)), { sh: rect(-9, 1, 6, 5) });
    cel(c, rr(-4.6, -5.2, 9.6, 10.4, 3.4), dk(col), { sh: rect(-5, 1.4, 11, 5), hi: rect(-3, -5.2, 6, 1.3), hik: 0.2 });
  }
  const FISTS = [
    (c, dk) => {          // Manoplas de Couro: luva de couro com duas tiras enroladas nos nós dos dedos
      glove(c, dk, '#8a6038', LEATH);
      c.strokeStyle = dk(shade(LEATH, -0.35)); c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); for (const x of [0.4, 2.8]) { c.moveTo(x, -4.8); c.lineTo(x + 0.6, 4.8); } c.stroke();
    },
    (c, dk) => {          // Punhos de Ferro: luva de couro e a placa de ferro nos nós dos dedos, com três calombos
      glove(c, dk, LEATH);
      const p = rr(1.4, -5.6, 3.8, 11.2, 1.4); for (const y of [-3.7, 0, 3.7]) { p.moveTo(5.2, y - 1.3); p.arc(5.2, y, 1.3, -Math.PI / 2, Math.PI / 2); }
      cel(c, p, dk(IRN), { sh: rect(3.3, -6, 4, 12), hi: rect(1.4, -5.6, 3.8, 1.6) });
    },
    (c, dk) => {          // Garras de Aço: luva de couro, placa nas costas da mão e três lâminas curvas saindo dos nós dos dedos
      for (const y of [-3.4, -0.6, 2.2]) { const b = pc('fc' + y, () => blade(1.6, 13.4, t => 1.1 * Math.pow(1 - t, 0.8), t => y + 2 * t * t, 10)); cel(c, b.out, dk(STL), { sh: b.sh, hi: b.hi }); }
      glove(c, dk, '#3e3030');
      cel(c, rr(-3.6, -5.2, 7, 4.4, 1.4), dk(STL), { sh: rect(-4, -2.4, 8, 3), hi: rect(-3.6, -5.2, 7, 1.2) });
    },
    (c, dk) => {          // Luvas de Mithril: manopla de placas, punho largo
      cel(c, poly([[-10.4, -5.2], [-3.6, -4.2], [-3.6, 4.2], [-10.4, 5.2]]), dk(shade(MTH, -0.12)), { sh: rect(-11, 1, 8, 5), hi: rect(-10.4, -5.2, 7, 1.4) });
      const l = new Path2D(); for (const x of [0.6, 2.8]) { l.moveTo(x, -5.2); l.lineTo(x, 5.2); }
      cel(c, rr(-4.6, -5.4, 9.8, 10.8, 3.2), dk(MTH), { sh: rect(-5, 1.6, 11, 5), hi: rect(-4.6, -5.4, 9.8, 1.6), ln: l, lnw: 0.6 });
    },
    (c, dk) => {          // Punhos do Colosso: manopla de ouro enorme com espetos e rubi no punho
      for (const y of [-3.8, 0, 3.8]) cel(c, poly([[5.4, y - 1.5], [10.6, y], [5.4, y + 1.5]]), dk(STL), { sh: poly([[5.4, y], [10.6, y], [5.4, y + 1.5]]) });
      cel(c, poly([[-11.6, -6.2], [-4.6, -5], [-4.6, 5], [-11.6, 6.2]]), dk(shade(GLD, -0.12)), { sh: rect(-12, 1, 8, 6), hi: rect(-11.6, -6.2, 7, 1.4) });
      cel(c, rr(-5.6, -6.2, 11.6, 12.4, 3.6), dk(GLD), { sh: rect(-6, 1.8, 13, 6), hi: rect(-5.6, -6.2, 11.6, 1.8) });
      gem(c, -8.2, 0, 1.6, RED);
    },
  ];

  // ---------- carimbo ----------
  // Uma lendária tem 20+ peças, cada uma com recorte para a sombra; repintar tudo a cada quadro custava ~0,5 ms a mais por quadro
  // num celular simulado (CPU ×4, duas lendárias). A parte parada é pintada UMA vez numa imagem, no tamanho em que aparece na tela,
  // e depois só carimbada (um drawImage, girado junto com o braço); o que se mexe vai ao vivo por cima.
  // Tamanhos em degraus de √2 (a imagem nunca é menor que a tela, então não borra): uma arma que cresce ou encolhe com a câmera
  // gera no máximo uns 3 carimbos, não um por quadro. Canvas na memória comum (AoB.canvas): ver src/core/util.js.
  const BB = { sword: [-13, -11, 2, 11], dagger: [-12, -8, 2, 8], axe: [-13, -18, 2, 36], hammer: [-14, -16, 3, 16], spear: [-30, -8, 2, 8], staff: [-16, -10, 2, 10], bow: [-6, -36, 16, 36], sopro: [-6, -36, 16, 36], xbow: [-15, -15, 3, 15], whip: [-11, -7, 3, 7], torch: [-10, -5, -4, 5], fist: [-13, -8, 14.5, 9] };   // [x0, y0, x1, y1]; x1 a contar da ponta (menos arco e punho)
  const BAKED = new Map();
  let useStamp = !!(g.document && AoB.canvas);
  function stamp(c, key, bb, paint) {
    const m = c.getTransform(), sc = Math.hypot(m.a, m.b) || 1;
    const q = Math.min(16, Math.pow(2, Math.ceil(Math.log2(Math.max(0.5, sc)) * 2) / 2)), id = key + '@' + q;
    let im = BAKED.get(id);
    if (!im) {
      const [x0, y0, x1, y1] = bb, cv = AoB.canvas((x1 - x0) * q, (y1 - y0) * q), o = cv.getContext('2d');
      o.scale(q, q); o.translate(-x0, -y0); paint(o);
      // só a parte pintada vai para a tela: cada pixel transparente da caixa também custa no carimbo
      const W = cv.width, H = cv.height, a = o.getImageData(0, 0, W, H).data; let l = W, t = H, r = -1, btm = -1;
      for (let y = 0; y < H; y++) for (let x = 0, i = y * W * 4 + 3; x < W; x++, i += 4) if (a[i]) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > btm) btm = y; }
      if (r < 0) { l = t = 0; r = btm = 0; }
      im = { cv, sx: l, sy: t, sw: r - l + 1, sh: btm - t + 1, x0: x0 + l / q, y0: y0 + t / q, w: (r - l + 1) / q, h: (btm - t + 1) / q }; BAKED.set(id, im);
      if (BAKED.size > 64) BAKED.delete(BAKED.keys().next().value);       // o mais antigo sai (na luta são 2 armas; a praça tem mais)
    }
    c.drawImage(im.cv, im.sx, im.sy, im.sw, im.sh, im.x0, im.y0, im.w, im.h);
  }

  // ---------- osso: a cópia que o Rei da Cova tira do chão (src/game/king.js, id 'ob_…') ----------
  // Folha "Armas de Osso" aprovada pelo jogador: a cópia troca o MATERIAL, não só a cor (um filtro deixava a arma desbotada).
  // A arma é pintada como sempre e cada pixel vira um de 3 tons de osso pela luz (o traço chapado do jogo: claro, médio, sombra);
  // o contorno continua tinta e as pedras e cristais (cores fortes fora do dourado) viram a cor do encantamento preso — sem
  // encantamento, o verde da Praga do Rei. Por cima: linhas de crescimento, poros, uma rachadura, o cabo de vértebras e o nó de
  // articulação atrás do pomo. Tudo dentro do carimbo: a conta pixel a pixel roda uma vez por arma e tamanho, não por quadro.
  // A arma pode trazer boneTop(c), o que volta por cima do osso (o raio roxo do Trovão de Kharzum).
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const BONE_T = [[140, 123, 88], [203, 188, 149], [239, 230, 204]], INK_RGB = hex(INK);
  function boneGem(tag) {
    const E = tag && AoB.Data && AoB.Data.enchants && AoB.Data.enchants[tag], m = E && /(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(E.glow || '');
    const c = m ? [+m[1], +m[2], +m[3]] : [166, 224, 90];
    return { rgb: c.join(','), lt: c.map(v => Math.round(v + (255 - v) * 0.25)), dk: c.map(v => Math.round(v * 0.55)) };
  }
  /** Tons de osso no canvas inteiro de o (em pixels: ignora a transformação; o canvas só tem a arma). */
  function boneTone(o, tag) {
    const Wd = o.canvas.width, Ht = o.canvas.height; if (!Wd || !Ht) return;
    const im = o.getImageData(0, 0, Wd, Ht), px = im.data, G = boneGem(tag);
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue; const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0);
      const lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255, sat = (mx - mn) / 255;
      let hue = 0; if (mx !== mn) { hue = mx === r0 ? ((g0 - b0) / (mx - mn)) % 6 : mx === g0 ? (b0 - r0) / (mx - mn) + 2 : (r0 - g0) / (mx - mn) + 4; hue = (hue * 60 + 360) % 360; }
      const c = lum < 0.11 ? INK_RGB : sat > 0.35 && lum > 0.28 && (hue < 14 || hue > 70) ? (lum > 0.55 ? G.lt : G.dk) : BONE_T[lum < 0.4 ? 0 : lum < 0.6 ? 1 : 2];
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
    o.putImageData(im, 0, 0);
  }
  /** Marcas do osso no quadro da arma (o já transformado): só por cima do que tem tinta (source-atop), nunca fora da silhueta. */
  function boneMarks(o, cls, d, tier) {
    let seed = tier * 31 + cls.length * 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    o.save(); o.globalCompositeOperation = 'source-atop'; o.lineCap = 'round';
    const pore = n => { o.fillStyle = 'rgba(100,84,58,0.75)'; for (let i = 0; i < n.n; i++) { o.beginPath(); o.arc(n.x(), n.y(), 0.22 + rnd() * 0.12, 0, TAU); o.fill(); } };
    if (d.bow) {
      o.strokeStyle = 'rgba(120,102,70,0.55)'; o.lineWidth = 0.28;
      for (const xx of [-1, 1]) { o.beginPath(); o.moveTo(xx, -30); for (let y = -30; y <= 30; y += 2) o.lineTo(xx + Math.sin(y * 0.3) * 0.3 + Math.abs(y) * 0.12, y); o.stroke(); }
      pore({ n: 14, x: () => -2 + rnd() * 8, y: () => (rnd() - 0.5) * 60 });
    } else {
      const x0 = 6, xe = Math.max(x0 + 6, d.tip - 3);
      o.strokeStyle = 'rgba(120,102,70,0.5)'; o.lineWidth = 0.3;          // linhas de crescimento, compridas no sentido do osso
      for (let i = 0; i < 9; i++) { const yy = (rnd() - 0.5) * 3.6 + (i % 3 === 0 ? (rnd() < 0.5 ? -6 : 6) : 0), xs = x0 + rnd() * (xe - x0) * 0.8, len = 4 + rnd() * 7;
        o.beginPath(); o.moveTo(xs, yy); o.quadraticCurveTo(xs + len / 2, yy + (rnd() - 0.5) * 1.2, xs + len, yy + (rnd() - 0.5) * 0.8); o.stroke(); }
      o.fillStyle = 'rgba(140,123,88,0.35)'; o.beginPath(); o.ellipse(xe - 2, 0, 3.2, 1.1, 0, 0, TAU); o.fill();
      pore({ n: 18, x: () => x0 + rnd() * (xe - x0), y: () => (rnd() - 0.5) * 14 });
      const cx = x0 + (xe - x0) * 0.58; o.strokeStyle = INK; o.lineWidth = 0.38; o.lineJoin = 'round';   // a rachadura
      o.beginPath(); o.moveTo(cx, -3); o.lineTo(cx + 0.8, -1.2); o.lineTo(cx - 0.3, 0.2); o.lineTo(cx + 0.6, 1.6); o.stroke();
      for (const x of [-3.2, -1.1, 1.0]) {                                // cabo de vértebras (a mão cobre o meio; as pontas aparecem)
        o.fillStyle = '#ddd1ae'; o.strokeStyle = INK; o.lineWidth = 0.32; o.beginPath(); if (o.roundRect) o.roundRect(x, -3.2, 1.75, 6.4, 0.8); else o.rect(x, -3.2, 1.75, 6.4); o.fill(); o.stroke();
        o.fillStyle = 'rgba(120,102,70,0.5)'; o.fillRect(x + 0.3, -0.35, 1.15, 0.7); }
    }
    o.restore();
    if (!d.bow) {                                                         // o nó de articulação (a ponta de um fêmur) atrás do pomo
      const kx = cls === 'spear' ? -27 : cls === 'staff' ? -14 : -9;
      o.save(); o.globalCompositeOperation = 'destination-over'; o.fillStyle = '#e4d9b8'; o.strokeStyle = INK; o.lineWidth = 0.7;
      for (const yy of [-1.5, 1.5]) { o.beginPath(); o.arc(kx - 1.4, yy, 1.7, 0, TAU); o.fill(); o.stroke(); }
      o.restore();
    }
  }
  /** A arma parada em osso, no quadro dela (o transformado): o desenho, os tons, as marcas e o que volta por cima. */
  function boneArt(o, d, cls, tier, tag, k) { d.draw(o, k); boneTone(o, tag); boneMarks(o, cls, d, tier); if (d.boneTop) d.boneTop(o); }

  // ---------- a arma consagrada: o Presente do Poupador (src/game/vigil.js, id 'pg_…') ----------
  // Como no osso, troca o MATERIAL e não só a cor: o metal vira marfim claro, a madeira e o couro viram ouro velho, as pedras acendem
  // em âmbar. Por cima, um filete dourado, a runa (um sol com a mão aberta, lida pelo nome da peça) e a escrita miúda ao lado dela.
  const HOLY_T = [[188, 160, 108], [226, 207, 158], [255, 249, 228]];
  function holyTone(o) {
    const Wd = o.canvas.width, Ht = o.canvas.height; if (!Wd || !Ht) return;
    const im = o.getImageData(0, 0, Wd, Ht), px = im.data;
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue; const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0);
      const lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255, sat = (mx - mn) / 255;
      let hue = 0; if (mx !== mn) { hue = mx === r0 ? ((g0 - b0) / (mx - mn)) % 6 : mx === g0 ? (b0 - r0) / (mx - mn) + 2 : (r0 - g0) / (mx - mn) + 4; hue = (hue * 60 + 360) % 360; }
      const c = lum < 0.11 ? INK_RGB : sat <= 0.22 ? HOLY_T[lum < 0.3 ? 0 : lum < 0.55 ? 1 : 2] : hue >= 8 && hue <= 48 && lum < 0.5 ? (lum < 0.3 ? [142, 104, 48] : [196, 154, 74]) : (lum < 0.45 ? [196, 140, 40] : [255, 212, 90]);
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
    o.putImageData(im, 0, 0);
  }
  /** Onde a runa fica: na lâmina ou na cabeça de cada família ([x, y] no quadro da arma). */
  function holyAt(cls, d) {
    const tip = (d && d.tip) || 20;
    return { sword: [10, 0], dagger: [8, 0], spear: [tip - 8, 0], axe: [tip - 8, 5], hammer: [tip - 7, 0], staff: [tip - 7, 0], torch: [tip - 9, 0], xbow: [8, 0], whip: [2, 0], bow: [3, 0] }[cls] || [8, 0];
  }
  function holyMarks(o, cls, d) {
    const [rx, ry] = holyAt(cls, d), tip = (d && d.tip) || 20;
    o.save(); o.globalCompositeOperation = 'source-atop'; o.lineCap = 'round'; o.lineJoin = 'round';
    if (!d.bow) { o.strokeStyle = '#d99a2b'; o.lineWidth = 0.55; o.beginPath(); o.moveTo(5, 0); o.lineTo(tip - 3, 0); o.stroke(); }
    // a escrita miúda: traços de runa em fila, seguindo a peça
    o.strokeStyle = '#8a5a12'; o.lineWidth = 0.42;
    const glyph = [[[0, -1.5], [0, 1.5], [1, 0.2]], [[0, 1.5], [0.5, -1.5], [1, 1.5]], [[0, -1.5], [1, -0.4], [0, 0.4], [1, 1.5]], [[0.5, -1.5], [0.5, 1.5]], [[0, -1], [1, 1], [0, 1], [1, -1]]];
    for (let i = 0; i < 6 && cls !== 'dagger'; i++) {          // a adaga é fina demais: só o sinal e o filete
      const x = rx + 3.6 + i * 1.9; if (!d.bow && x > tip - 3.5) break;
      o.beginPath(); for (const [gx, gy] of glyph[i % glyph.length]) o.lineTo(d.bow ? rx - 0.5 + gx : x + gx, d.bow ? 6 + i * 3.4 + gy : ry + gy); o.stroke();
    }
    o.restore();
    // o sinal: um sol pequeno, com o miolo claro (por cima, mesmo onde a lâmina é estreita)
    o.fillStyle = '#ffd35a'; o.strokeStyle = INK; o.lineWidth = 0.45; o.beginPath(); o.arc(rx, ry, 2.1, 0, TAU); o.fill(); o.stroke();
    o.strokeStyle = '#fff6cf'; o.lineWidth = 0.5; o.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; o.moveTo(rx - Math.cos(a) * 1.5, ry - Math.sin(a) * 1.5); o.lineTo(rx + Math.cos(a) * 1.5, ry + Math.sin(a) * 1.5); } o.stroke();
    o.fillStyle = '#fffdf0'; o.beginPath(); o.arc(rx, ry, 0.65, 0, TAU); o.fill();
  }
  function holyArt(o, d, cls, k) { d.draw(o, k); holyTone(o); holyMarks(o, cls, d); }
  /** A runa respira: um brilho por cima, a cada quadro (carimbo de um brilho já pintado; sem gradiente). */
  function holyGlow(c, cls, d, t, at) {
    const V = R.VigilArt; if (!V) return; const [rx, ry] = at || holyAt(cls, d), a0 = c.globalAlpha, op = c.globalCompositeOperation, s = 9 + Math.sin(t * 2.6) * 1.6;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a0 * 0.75; c.drawImage(V.glow(), rx - s, ry - s, s * 2, s * 2); c.globalAlpha = a0; c.globalCompositeOperation = op;
  }

  // ---------- Cova e aurora: a consagrada que venceu o Rei (src/game/wrath.js, id 'ca_…') ----------
  // Esboço B aprovado pelo jogador ("Cova e aurora ficou legal"): metade osso rachado, metade ouro com a escrita do sol, e entre as
  // duas um veio de luz do cabo à ponta. No esboço o veio era uma conta para a espada e outra para o martelo; aqui ele sai do
  // desenho de cada peça: em cada coluna da imagem, o meio da silhueta, suavizado. Assim vale para as 40 armas e para as únicas.
  // No arco (de pé), o osso é o braço de cima e o ouro, o de baixo.
  const GOLD_T = [[164, 112, 28], [226, 169, 44], [255, 215, 102]], AMBER_G = { lt: [255, 194, 60], dk: [196, 102, 26] };
  function dawnArt(o, cls, d, tier, tag, box, paint) {
    const m = o.getTransform(), q = Math.max(2, Math.min(16, Math.hypot(m.a, m.b))), [x0, y0, x1, y1] = box, Wd = Math.ceil((x1 - x0) * q), Ht = Math.ceil((y1 - y0) * q);
    const cv = AoB.canvas ? AoB.canvas(Wd, Ht) : document.createElement('canvas'); cv.width = Wd; cv.height = Ht; const a = cv.getContext('2d', { willReadFrequently: true });
    a.scale(q, q); a.translate(-x0, -y0); paint(a);
    const im = a.getImageData(0, 0, Wd, Ht), px = im.data, bow = !!(d && d.bow), fist = cls === 'fist', tip = fist ? 11 : (d && d.tip) || 20;
    // o veio: meio da silhueta por coluna → média móvel de ~3 unidades
    const mid = new Float32Array(Wd), top = new Float32Array(Wd), bot = new Float32Array(Wd); let last = -y0 * q;
    for (let x = 0; x < Wd; x++) { let t = -1, b = -1; for (let y = 0, i = x * 4 + 3; y < Ht; y++, i += Wd * 4) if (px[i] > 120) { if (t < 0) t = y; b = y; } if (t >= 0) last = (t + b) / 2; mid[x] = last; top[x] = t < 0 ? last : t; bot[x] = b < 0 ? last : b; }
    const R0 = Math.round(q * 1.6), seamPx = new Float32Array(Wd); for (let x = 0; x < Wd; x++) { let n = 0, v = 0; for (let k = -R0; k <= R0; k++) { const xx = Math.min(Wd - 1, Math.max(0, x + k)); v += mid[xx]; n++; } seamPx[x] = v / n + Math.sin((x / q + x0) * 0.4) * Math.min(0.9, (bot[x] - top[x]) / q * 0.09) * q; }
    const col = u => Math.min(Wd - 1, Math.max(0, Math.round((u - x0) * q))), seam = u => (bow ? 0 : seamPx[col(u)] / q + y0), hi = u => top[col(u)] / q + y0, lo = u => bot[col(u)] / q + y0;
    const G = tag && tag !== 'praga' ? boneGem(tag) : AMBER_G;                 // as pedras acendem em âmbar, ou na cor do encantamento preso
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue; const r0 = px[i], g0 = px[i + 1], b0 = px[i + 2], mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0), lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255, sat = (mx - mn) / 255;
      let hue = 0; if (mx !== mn) { hue = mx === r0 ? ((g0 - b0) / (mx - mn)) % 6 : mx === g0 ? (b0 - r0) / (mx - mn) + 2 : (r0 - g0) / (mx - mn) + 4; hue = (hue * 60 + 360) % 360; }
      const n = i / 4, x = n % Wd, y = (n - x) / Wd, gold = bow ? y / q + y0 > 0 : y > seamPx[x], T = gold ? GOLD_T : BONE_T;
      const c = lum < 0.11 ? INK_RGB : sat > 0.35 && lum > 0.28 && (hue < 14 || hue > 70) ? (lum > 0.55 ? G.lt : G.dk) : T[lum < 0.4 ? 0 : lum < 0.6 ? 1 : 2];
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
    a.putImageData(im, 0, 0);
    // ---- as marcas, só por cima da peça ----
    let seed = tier * 53 + cls.length * 11 + 5; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const line = (pts, w, c) => { a.strokeStyle = c; a.lineWidth = w; a.lineCap = 'round'; a.lineJoin = 'round'; a.beginPath(); pts.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y))); a.stroke(); };
    const from = fist ? -8 : 5.5, to = Math.max(from + 6, tip - 2), len = to - from;
    a.save(); a.globalCompositeOperation = 'source-atop';
    if (bow) {
      a.fillStyle = 'rgba(100,84,58,0.75)'; for (let i = 0; i < 14; i++) { a.beginPath(); a.arc(-2 + rnd() * 9, -3 - rnd() * 27, 0.24, 0, TAU); a.fill(); }
      for (const y of [-9, -17, -24]) line([[-3, y], [1.4, y + 0.9], [5, y - 0.6], [11, y + 0.8]], 0.34, INK);
      for (let i = 0; i < 6; i++) { const y = 7 + i * 3.6, x = 1.4 + Math.abs(y) * 0.1; line([[x - 1.2, y - 0.9], [x + 0.6, y + 0.2], [x - 0.8, y + 1.2]], 0.42, '#5c3804'); }
      line([[-6, 0], [14, 0]], 1.1, '#6a4610'); line([[-6, 0], [14, 0]], 0.6, '#ffe27a');
    } else {
      // osso (de cima): linhas de crescimento, poros e rachaduras que descem até o veio
      const up = u => (hi(u) + seam(u)) / 2, half = u => Math.max(0.2, (seam(u) - hi(u)) / 2);
      for (let i = 0; i < 7; i++) { const x = from + rnd() * len * 0.8, y = up(x) + (rnd() - 0.5) * half(x); line([[x, y], [x + 3 + rnd() * 5, y + rnd() - 0.5]], 0.28, 'rgba(120,102,70,0.5)'); }
      a.fillStyle = 'rgba(100,84,58,0.75)'; for (let i = 0; i < 16; i++) { const x = from + rnd() * len; a.beginPath(); a.arc(x, up(x) + (rnd() - 0.5) * half(x) * 1.6, 0.2 + rnd() * 0.12, 0, TAU); a.fill(); }
      const main = []; for (let x = from + 1; x <= to; x += len / (fist ? 5 : 9)) main.push([x, up(x) + (rnd() - 0.5) * half(x) * 0.9]);
      line(main, 0.34, INK);
      main.forEach(([x, y], i) => { if (i % 2 && i < main.length - 1) line([[x, y], [x + 1.2, (y + hi(x)) / 2], [x + 0.5, hi(x) - 0.5]], 0.32, INK); else if (i && half(x) > 2.4) line([[x, y], [x - 1.4, y + half(x) * 0.5], [x - 0.6, y + half(x) * 0.95]], 0.32, INK); });
      // aurora (de baixo): a escrita do sol, no tamanho da metade em que cabe
      const gl = [[[0, -1.5], [0, 1.5], [1, 0.2]], [[0, 1.5], [0.5, -1.5], [1, 1.5]], [[0, -1.5], [1, -0.4], [0, 0.4], [1, 1.5]], [[0.5, -1.5], [0.5, 1.5]], [[0, -1], [1, 1], [0, 1], [1, -1]]];
      for (let i = 0, x = from + 4; x < to - 1 && !fist; i++) { const h = lo(x) - seam(x), sc = Math.min(1.5, h * 0.24); if (h > 1.5) { const y = (lo(x) + seam(x)) / 2 + 0.12; line(gl[i % 5].map(([gx, gy]) => [x + gx * sc * 1.1, y + gy * sc]), Math.max(0.3, 0.34 * sc), '#5c3804'); } x += Math.max(1.7, 1.9 * Math.min(1.5, sc + 0.4)); }
      // o veio de luz
      const pts = []; for (let x = fist ? -10 : 3; x <= tip + 1; x += 0.7) pts.push([x, seam(x)]);
      line(pts, 0.95, '#6a4610'); line(pts, 0.52, '#ffe27a'); line(pts, 0.16, '#fffbe2');
      if (!fist) for (const x of [-3.2, -1.1, 1.0]) {                          // cabo de vértebras, com o miolo de ouro
        a.fillStyle = '#ddd1ae'; a.strokeStyle = INK; a.lineWidth = 0.32; a.beginPath(); if (a.roundRect) a.roundRect(x, -3.2, 1.75, 6.4, 0.8); else a.rect(x, -3.2, 1.75, 6.4); a.fill(); a.stroke(); a.fillStyle = '#e2a92c'; a.fillRect(x + 0.3, -0.45, 1.15, 0.9); }
    }
    a.restore();
    if (!bow && !fist) {                                                       // o nó de fêmur atrás do pomo
      // nas hastes o fim do cabo muda de uma arma para outra: o nó encosta na primeira coluna com tinta no eixo (senão flutuava atrás da Lança do Sol Poente)
      let butt = null; if (cls === 'spear' || cls === 'staff') { const ya = Math.round(-y0 * q); for (let x = 0; x < Wd && butt === null; x++) if (px[(ya * Wd + x) * 4 + 3] > 120) butt = x / q + x0; }
      const kx = butt === null ? -10.4 : butt - 0.5; a.save(); a.globalCompositeOperation = 'destination-over'; a.fillStyle = '#e8ddba'; a.strokeStyle = INK; a.lineWidth = 0.7;
      for (const y of [-1.6, 1.6]) { a.beginPath(); a.arc(kx, y, 1.75, 0, TAU); a.fill(); a.stroke(); } a.restore();
    }
    // o sol na guarda (ou no meio da cabeça da arma)
    if (!fist) { const [sx, sy] = dawnAt(cls, d), y = bow ? sy : seam(sx), r = cls === 'sword' || cls === 'dagger' || cls === 'whip' ? 1.6 : 2.1;
      for (let k = 0; k < 8; k++) { const an = k * TAU / 8 + TAU / 16, p = [[sx + Math.cos(an) * r * 1.2, y + Math.sin(an) * r * 1.2], [sx + Math.cos(an) * r * 1.75, y + Math.sin(an) * r * 1.75]]; line(p, 0.85, INK); line(p, 0.42, '#ffd35a'); }
      a.fillStyle = '#ffc93c'; a.strokeStyle = INK; a.lineWidth = 0.45; a.beginPath(); a.arc(sx, y, r, 0, TAU); a.fill(); a.stroke(); a.fillStyle = '#fff6d0'; a.beginPath(); a.arc(sx, y, r * 0.45, 0, TAU); a.fill(); }
    // o contorno de luz do esboço entra na imagem (sombra desfocada é cara por quadro; aqui, uma vez só)
    o.save(); if (!fist) { o.shadowColor = 'rgba(255,214,110,0.85)'; o.shadowBlur = 1.5 * q; } o.drawImage(cv, x0, y0, Wd / q, Ht / q); o.restore();
  }
  /** Onde o sol fica na Cova e aurora: a guarda da espada e da adaga, o meio da cabeça das outras. */
  function dawnAt(cls, d) { return cls === 'sword' || cls === 'dagger' || cls === 'whip' ? [5, 0] : cls === 'bow' || cls === 'sopro' ? [8.6, 0] : cls === 'xbow' ? [9, 0] : holyAt(cls, d); }
  const dawnBox = b => [b[0] - 4, b[1] - 3, b[2] + 3, b[3] + 3];

  // ---------- aura do encantamento ----------
  // Antes era um traço reto no eixo da arma: no machado corria pelo cabo e deixava a lâmina de fora, no arco ficava solto no ar.
  // Agora a aura sai do desenho de cada peça: a silhueta da lâmina ou da cabeça vira (1) um halo no formato exato dela, atrás, e
  // (2) um contorno em volta, por onde a energia corre e de onde saem as partículas. Tudo é calculado uma vez por arma e cor;
  // por quadro é um carimbo e poucos traços.
  const AURA_FROM = { sword: 3.5, dagger: 2.5, axe: 17, hammer: 20, spear: 36, staff: 33, whip: 1, torch: 14 };   // onde começa: a lâmina, não o cabo na mão (sem entrada: a peça toda)
  const AURA_Q = 4, AURA_PAD = 9, AURA = new Map();
  const rgbOf = g => { const m = /(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(g || ''); return m ? `${m[1]},${m[2]},${m[3]}` : '255,220,140'; };
  /** Contorno de fora (lista de pixels, em ordem) da maior mancha da máscara. */
  function traceLoop(mask, W0, H0) {
    const lab = new Int32Array(W0 * H0), stack = []; let best = 0, bestN = 0, id = 0;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || lab[i]) continue; let n = 0; lab[i] = ++id; stack.push(i);
      while (stack.length) { const p = stack.pop(); n++; for (const q of [p - 1, p + 1, p - W0, p + W0]) if (q >= 0 && q < mask.length && mask[q] && !lab[q]) { lab[q] = id; stack.push(q); } }
      if (n > bestN) { bestN = n; best = id; }
    }
    if (!best) return [];
    let s = 0; while (lab[s] !== best) s++;
    const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], at = (x, y) => x >= 0 && y >= 0 && x < W0 && y < H0 && lab[y * W0 + x] === best;
    const sx = s % W0, sy = (s / W0) | 0, out = [[sx, sy]]; let x = sx, y = sy, back = 4;
    for (let step = 0; step < 8000; step++) {
      let found = -1; for (let i = 1; i <= 8; i++) { const d = (back + i) % 8; if (at(x + D8[d][0], y + D8[d][1])) { found = d; break; } }
      if (found < 0) break; x += D8[found][0]; y += D8[found][1]; back = (found + 4) % 8;
      if (x === sx && y === sy) break; out.push([x, y]);
    }
    return out;
  }
  /** { halo, x, y, w, h, pts: [{x, y, nx, ny}], bow } em unidades do quadro da arma, ou null (peça sem desenho).
   *  glow: a cor do encantamento ('rgba(r,g,b,'); bone: a cópia de osso do Rei (o contorno é o do osso). */
  function aura(cls, tier, glow, bone) {
    const t = Math.max(0, Math.min(4, tier | 0)), isFist = cls === 'fist', d = isFist ? null : W[`${cls}_${t}`], b = BB[cls];
    if (!useStamp || !b || (isFist ? !FISTS[t] : !d)) return null;
    const rgb = rgbOf(glow), key = `${cls}_${t}:${bone || ''}:${rgb}`; if (AURA.has(key)) return AURA.get(key);
    const x0 = b[0] - AURA_PAD, y0 = b[1] - AURA_PAD, x1 = (d && !d.bow ? d.tip + b[2] : b[2]) + AURA_PAD, y1 = b[3] + AURA_PAD, Wd = Math.ceil((x1 - x0) * AURA_Q), Ht = Math.ceil((y1 - y0) * AURA_Q);
    const art = AoB.canvas(Wd, Ht), o = art.getContext('2d', { willReadFrequently: true });
    o.scale(AURA_Q, AURA_Q); o.translate(-x0, -y0);
    if (isFist) FISTS[t](o, x => x); else if (bone) boneArt(o, d, cls, t, bone, K0); else d.draw(o, K0);
    const img = o.getImageData(0, 0, Wd, Ht), px = img.data, from = AURA_FROM[cls];
    if (from !== undefined) for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) {      // o brilho entra aos poucos a partir da guarda
      const i = (y * Wd + x) * 4 + 3, u = x / AURA_Q + x0; if (px[i]) px[i] = u < from ? 0 : u < from + 5 ? Math.round(px[i] * (u - from) / 5) : px[i];
    }
    o.setTransform(1, 0, 0, 1, 0, 0); o.putImageData(img, 0, 0);
    // o contorno: a silhueta engordada um tiquinho (junta as frestas e a energia corre por fora do traço)
    const R0 = Math.round(1.3 * AURA_Q), disk = []; for (let y = -R0; y <= R0; y++) for (let x = -R0; x <= R0; x++) if (x * x + y * y <= R0 * R0) disk.push([x, y]);
    const solid = new Uint8Array(Wd * Ht), mask = new Uint8Array(Wd * Ht);
    for (let i = 0; i < solid.length; i++) solid[i] = px[i * 4 + 3] > 90 ? 1 : 0;
    for (let y = 1; y < Ht - 1; y++) for (let x = 1; x < Wd - 1; x++) {
      const i = y * Wd + x; if (!solid[i]) continue; mask[i] = 1;
      if (solid[i - 1] && solid[i + 1] && solid[i - Wd] && solid[i + Wd]) continue;
      for (const [dx, dy] of disk) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < Wd && Y < Ht) mask[Y * Wd + X] = 1; }
    }
    const loop = traceLoop(mask, Wd, Ht); if (loop.length < 12) return null;
    // um ponto a cada ~1,4 unidade, alisado
    const raw = []; let acc = 0, last = loop[0]; raw.push(last);
    for (const p of loop) { acc += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; if (acc >= 1.4 * AURA_Q) { raw.push(p); acc = 0; } }
    let q = raw.map(p => [x0 + (p[0] + 0.5) / AURA_Q, y0 + (p[1] + 0.5) / AURA_Q]);
    for (let k = 0; k < 2; k++) q = q.map((p, i) => { const a = q[(i - 1 + q.length) % q.length], z = q[(i + 1) % q.length]; return [(a[0] + p[0] * 2 + z[0]) / 4, (a[1] + p[1] * 2 + z[1]) / 4]; });
    let area = 0; q.forEach((p, i) => { const z = q[(i + 1) % q.length]; area += p[0] * z[1] - z[0] * p[1]; });
    const sg = area >= 0 ? 1 : -1;
    const pts = q.map((p, i) => { const a = q[(i - 2 + q.length) % q.length], z = q[(i + 2) % q.length], tx = z[0] - a[0], ty = z[1] - a[1], L = Math.hypot(tx, ty) || 1; return { x: p[0], y: p[1], nx: sg * ty / L, ny: -sg * tx / L }; });
    // o halo: só a sombra borrada da silhueta (desenhada fora da tela, a sombra volta para o lugar); uma passada larga e duas
    // justas. Em meia resolução (é borrado mesmo) e recortado: cada pixel transparente também custa no carimbo de cada quadro
    const hw = Math.ceil(Wd / 2), hh = Math.ceil(Ht / 2), full = AoB.canvas(hw, hh), h = full.getContext('2d', { willReadFrequently: true }); h.shadowColor = `rgb(${rgb})`; h.shadowOffsetX = hw * 2;
    h.shadowBlur = 12; h.drawImage(art, -hw * 2, 0, hw, hh); h.drawImage(art, -hw * 2, 0, hw, hh); h.shadowBlur = 4; h.drawImage(art, -hw * 2, 0, hw, hh); h.drawImage(art, -hw * 2, 0, hw, hh);
    const hd = h.getImageData(0, 0, hw, hh).data; let l = hw, tp = hh, r = 0, bt = 0;
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) if (hd[(y * hw + x) * 4 + 3] > 7) { if (x < l) l = x; if (x > r) r = x; if (y < tp) tp = y; if (y > bt) bt = y; }
    if (r < l) return null;
    const halo = AoB.canvas(r - l + 1, bt - tp + 1); halo.getContext('2d').drawImage(full, -l, -tp);
    // o fio fixo em volta da peça vai junto no halo: traçá-lo a cada quadro custava mais que o halo inteiro
    const hk = AURA_Q / 2, o2 = halo.getContext('2d'); o2.setTransform(hk, 0, 0, hk, -x0 * hk - l, -y0 * hk - tp); o2.strokeStyle = `rgba(${rgb},0.5)`; o2.lineWidth = 1.1; o2.lineJoin = 'round';
    o2.beginPath(); for (const p of pts) o2.lineTo(p.x, p.y); o2.closePath(); o2.stroke();
    const A = { halo, x: x0 + l / hk, y: y0 + tp / hk, w: halo.width / hk, h: halo.height / hk, pts, rgb, bow: !!(d && d.bow) };
    AURA.set(key, A); if (AURA.size > 40) AURA.delete(AURA.keys().next().value);
    return A;
  }
  /** O halo, atrás da arma (no quadro dela; wa = o ângulo do braço, que o arco desfaz para ficar em pé). */
  function auraBack(c, A, t, wa) {
    c.save(); if (A.bow) c.rotate(-wa - 0.02);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.68 + 0.22 * Math.sin(t * 4.2); c.drawImage(A.halo, A.x, A.y, A.w, A.h); c.restore();
  }
  const hash = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  /** Um cometa que dá a volta na arma: a cauda em três trechos, cada vez mais forte, e a cabeça clara. */
  function comet(c, pts, head, len, rgb, wid) {
    const n = pts.length, i0 = Math.floor(head) - len;
    for (let part = 0; part < 3; part++) {
      c.strokeStyle = `rgba(${rgb},${[0.18, 0.4, 0.75][part]})`; c.lineWidth = wid * [0.45, 0.65, 0.9][part]; c.beginPath();
      for (let k = Math.floor(len * part / 3); k <= Math.floor(len * (part + 1) / 3); k++) { const p = pts[((i0 + k) % n + n) % n]; c.lineTo(p.x, p.y); }
      c.stroke();
    }
    const h = pts[((i0 + len) % n + n) % n]; c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(h.x, h.y, wid * 0.4, 0, TAU); c.fill();
  }
  let FLAME = null;
  /** A labareda, pintada uma vez (laranja por fora, amarela por dentro), com a base embaixo no meio. */
  function flameSprite() {
    if (FLAME) return FLAME; const cv = AoB.canvas(20, 40), o = cv.getContext('2d');
    for (const [col, k] of [['rgba(255,110,30,0.62)', 1], ['rgba(255,214,110,0.78)', 0.55]]) {
      const w = 10 * k, h = 40 * k; o.fillStyle = col; o.beginPath(); o.moveTo(10 - w, 40); o.quadraticCurveTo(10 - w, 40 - h * 0.45, 10, 40 - h); o.quadraticCurveTo(10 + w, 40 - h * 0.3, 10 + w, 40); o.quadraticCurveTo(10, 40 + w * 0.2, 10 - w, 40); o.fill();
    }
    return (FLAME = cv);
  }
  /** A energia em volta da arma, por cima do desenho. id: o encantamento (cada um se mexe do seu jeito); wa: o ângulo do braço. */
  function auraFront(c, A, t, id, wa) {
    const pts = A.pts, n = pts.length, rgb = A.rgb, rot = A.bow ? -0.02 : wa;
    c.save(); if (A.bow) c.rotate(-wa - 0.02);
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    const len = Math.min(24, Math.max(7, Math.round(n * 0.24)));
    if (id === 'raio') {                              // arcos quebrados que saltam de um trecho a outro do contorno
      const beat = Math.floor(t * 14);
      for (let k = 0; k < 3; k++) {
        const s = Math.floor(hash(beat + k * 17.3) * n), L = 7 + Math.floor(hash(beat * 3 + k) * 7), path = [];
        for (let i = 0; i <= L; i += 2) { const p = pts[(s + i) % n], j = (hash(beat + i * 5.7 + k * 31) - 0.35) * 4.6; path.push([p.x + p.nx * j, p.y + p.ny * j]); }
        for (const [col, wid] of [[`rgba(${rgb},0.9)`, 1.5], ['rgba(255,255,255,0.9)', 0.6]]) { c.strokeStyle = col; c.lineWidth = wid; c.beginPath(); for (const q of path) c.lineTo(q[0], q[1]); c.stroke(); }
      }
    } else if (id === 'fogo') {                       // labaredas que sobem do contorno (para cima na tela, seja qual for o ângulo)
      const up = -rot, ca = Math.cos(up), sa = Math.sin(up), N = Math.max(6, Math.round(n / 8)), img = flameSprite();
      c.save(); c.rotate(up);
      for (let k = 0; k < N; k++) {
        const p = pts[Math.floor((k / N + t * 0.09) * n) % n], H = 3.6 + 5.2 * Math.abs(Math.sin(t * 9 + k * 2.3)) * (0.6 + 0.4 * hash(k));
        const x = p.x * ca + p.y * sa + Math.sin(t * 7 + k) * 0.7, y = -p.x * sa + p.y * ca;             // o ponto no quadro "em pé"
        c.drawImage(img, x - 2, y - H + 0.4, 4, H);
      }
      c.restore();
      comet(c, pts, t * 30, len, rgb, 1.8);
    } else if (id === 'gelo') {                       // agulhas de geada presas em volta, e um brilho frio que passa devagar
      const N = Math.max(7, Math.round(n / 6));
      c.fillStyle = `rgba(215,244,255,${(0.6 + 0.2 * Math.sin(t * 3)).toFixed(3)})`; c.beginPath();
      for (let k = 0; k < N; k++) {
        const p = pts[Math.floor(k * n / N)], H = 1.8 + 3 * hash(k + 3);
        c.moveTo(p.x - p.ny * 0.9, p.y + p.nx * 0.9); c.lineTo(p.x + p.nx * H, p.y + p.ny * H); c.lineTo(p.x + p.ny * 0.9, p.y - p.nx * 0.9);
      }
      c.fill();
      comet(c, pts, t * 16, len, rgb, 2.2);
    } else {                                          // os outros: duas correntes dando a volta na peça
      const sp = id === 'veneno' || id === 'sangue' ? 15 : id === 'profano' ? 20 : 28;
      for (let k = 0; k < 2; k++) comet(c, pts, t * sp + k * n / 2, len, rgb, id === 'sagrado' ? 2.4 : 2.1);
    }
    c.restore();
  }

  // ---------- interface ----------
  const has = (cls, tier) => !!W[`${cls}_${tier | 0}`];
  const K0 = { t: 0, glow: 0, draw: 0, wa: 0 };
  /** Desenha a arma no quadro da arma (já transladado, girado e em escala WS). Devolve onde fica a ponta (x).
   *  pup.equip.bone (a cópia de osso do Rei): pinta em osso, com a cor do encantamento preso (pup.equip.ench) nas pedras. */
  function draw(c, cls, tier, pup, P) {
    const t = Math.max(0, Math.min(4, tier | 0)), id = `${cls}_${t}`, d = W[id]; if (!d) return 0;
    const tag = pup && pup.equip && pup.equip.bone ? (pup.equip.ench || 'praga') : null, dawn = tag && pup.equip.holy ? tag : null;      // osso e luz juntos: Cova e aurora
    const bone = dawn ? null : tag, holy = !tag && !!(pup && pup.equip && pup.equip.holy);
    const k = { t: pup ? pup.t || 0 : 0, glow: P ? P.glow || 0 : 0, draw: P ? P.draw || 0 : 0, wa: P ? P.wa || 0 : 0, bone };
    c.save();
    if (d.bow) c.rotate(-k.wa - 0.02);                                      // o arco fica sempre em pé
    const b = BB[cls], box = b && [b[0], b[1], d.bow ? b[2] : d.tip + b[2], b[3]];
    // o osso precisa do carimbo (a troca de tons é por pixel); arco de osso sendo puxado mostra o carimbo parado
    if (dawn && box && useStamp) stamp(c, id + ':aurora:' + dawn, dawnBox(box), o => dawnArt(o, cls, d, t, dawn, dawnBox(box), a => d.draw(a, K0)));
    else if (bone && box && useStamp) stamp(c, id + ':osso:' + bone, box, o => boneArt(o, d, cls, t, bone, K0));
    else if (holy && box && useStamp) stamp(c, id + ':luz', box, o => holyArt(o, d, cls, K0));
    else if (useStamp && !(d.bow && k.draw > 0.01)) stamp(c, id, box, o => d.draw(o, K0));
    else d.draw(c, k);                                                      // arco sendo puxado: a forma muda a cada quadro
    if (d.live) { liveRGB = bone ? boneGem(bone).rgb : holy || dawn ? '255,226,140' : null; d.live(c, k); liveRGB = null; }
    if (holy || dawn) holyGlow(c, cls, d, k.t, dawn ? dawnAt(cls, d) : null);
    c.restore();
    return d.tip;
  }
  /** Peças das armas de punho por cima da mão do desenho (as duas mãos; a de longe mais escura). Chamado por render/body.js
   *  logo depois de pintar o antebraço; h = a mão (rig.hand ou rig.bhand, com kx/ky do cotovelo). */
  function fist(c, tier, h, far, ench, holy, bone) {         // bone: a etiqueta do osso (a cópia do Rei da Cova); troca o couro e o ferro por osso
    const t = Math.max(0, Math.min(4, tier | 0)), f = FISTS[t]; if (!f || !h) return null;
    const a = Math.atan2(h.y - h.ky, h.x - h.kx), dk = far ? col => shade(col, -0.22) : col => col, A = ench ? aura('fist', t, ench.glow) : null;
    c.save(); c.translate(h.x, h.y); c.rotate(a);
    if (A) auraBack(c, A, ench.t, a);
    if (useStamp) stamp(c, `fist_${t}${far ? 'f' : ''}${bone && holy ? ':aurora:' + bone : bone ? ':osso:' + bone : holy ? ':luz' : ''}`, BB.fist, o => { if (bone && holy) { dawnArt(o, 'fist', null, t, bone, BB.fist, a => f(a, dk)); return; } f(o, dk); if (bone) boneTone(o, bone); else if (holy) holyTone(o); }); else f(c, dk);
    if (A) auraFront(c, A, ench.t + (far ? 0.37 : 0), ench.id, a);
    c.restore();
    return A ? { pts: A.pts, x: h.x, y: h.y, a, k: 1 } : null;
  }

  // ---------- ícones (loja, inventário, espólio): a própria arma, na diagonal ----------
  // Arma comprida inteira numa caixa de 45 px vira um risco fino; o ícone mostra a parte que diz o que ela é (a cabeça do machado,
  // a ponta da lança, o topo do cajado) e deixa o cabo sair pela quina de baixo, como nos ícones de loja de RPG.
  const ICON_FROM = { sword: -11, dagger: -10, axe: 13, hammer: 11, xbow: -14, whip: -10, torch: 8 }, ICON_TIP = { spear: 30, staff: 27 };   // janela: de x até a ponta (ou as últimas N unidades)
  const ICONS = new Map();
  /** URL de imagem da arma do item (id = 'w_sword_2'...) para um <img> de px CSS (a imagem tem px × a densidade da tela). */
  function iconURL(id, px) {
    let m = /^w_([a-z]+)_(\d)$/.exec(id || ''), bone = null;
    let holy = false, dawn = false; if (!m && /^sky:/.test(id || '')) m = [id, id.slice(4), '4'];      // as armas dos Marlenios (src/render/skyarms.js)
    if (!m) { const it = AoB.Data && AoB.Data.item && AoB.Data.item(id); if (it && it.slot === 'weapon' && (it.unique || it.bone || it.gift)) m = [id, it.art || it.cls, String(it.tier | 0)];   // peças únicas (#116)
      holy = !!(it && it.gift); dawn = !!(it && it.gift && it.bone);
      if (it && it.bone) bone = (AoB.Run && AoB.Run.state && AoB.Run.state.hero.enchants && AoB.Run.state.hero.enchants[id]) || 'praga'; }   // cópia de osso do Rei: o ícone em osso
    if (!m) return null;
    const cls = m[1], t = +m[2], d = W[`${cls}_${t}`];
    if (cls === 'fist' ? !FISTS[t] : !d) return null;
    const key = id + '@' + px + (bone ? ':' + bone : ''); if (ICONS.has(key)) return ICONS.get(key);
    let url = null;
    try {
      const S = 640, tmp = document.createElement('canvas'); tmp.width = tmp.height = S; const c = tmp.getContext('2d', bone || holy ? { willReadFrequently: true } : undefined);   // osso: a troca de tons lê os pixels (mais 2 leituras)
      const k0 = { t: 0, glow: 0, draw: 0, wa: 0, bone };
      // a arma parada (em osso, se for a cópia do Rei) e o que se mexe por cima, parado no primeiro quadro
      const art = () => { const b = BB[cls], box = b && dawnBox([b[0], b[1], d.bow ? b[2] : d.tip + b[2], b[3]]);
        if (dawn) { k0.bone = null; dawnArt(c, cls, d, t, bone, box, a => d.draw(a, k0)); if (d.live) { liveRGB = '255,226,140'; d.live(c, k0); liveRGB = null; } return; }
        if (bone) boneArt(c, d, cls, t, bone, k0); else if (holy) holyArt(c, d, cls, k0); else d.draw(c, k0); if (d.live) { liveRGB = bone ? boneGem(bone).rgb : holy ? '255,226,140' : null; d.live(c, k0); liveRGB = null; } };
      let paint;
      if (cls === 'fist') paint = () => { c.scale(11, 11); c.rotate(-0.55); c.translate(-1, 0);      // um punho fechado de pele, com a peça por cima
        cel(c, rr(-12, -3.8, 9, 7.6, 2), '#8a6448', { sh: rect(-13, 0.8, 10, 4) }); cel(c, rr(-5, -5, 9.6, 10, 3.6), '#a77d5c', { sh: rect(-6, 1.4, 12, 5) }); if (dawn) { dawnArt(c, 'fist', null, t, bone, BB.fist, a => FISTS[t](a, x => x)); return; } FISTS[t](c, x => x); if (bone) boneTone(c, bone); else if (holy) holyTone(c); };
      else if (d.bow) paint = () => { c.scale(6.4, 6.4); c.rotate(Math.PI / 4 - 0.02); art(); };     // sem flecha: o arco enche a diagonal e se lê melhor
      else { const x0 = ICON_TIP[cls] ? d.tip - ICON_TIP[cls] : (ICON_FROM[cls] || 0), len = d.tip - x0 + 4;
        paint = clip => { c.rotate(-Math.PI / 4); c.scale(380 / len, 380 / len); c.translate(-(x0 + d.tip) / 2, 0); if (clip) { c.beginPath(); c.rect(x0, -40, 200, 80); c.clip(); } art(); }; }
      // 1ª passada (só a janela) mede o quadro; 2ª pinta a arma inteira, e o cabo que passar da janela sai pela quina
      const pass = clip => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2); paint(clip); c.restore(); };
      pass(true);
      const data = c.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
      for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (data[(y * S + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      if (cls !== 'fist' && !d.bow) pass(false);
      const side = Math.max(x1 - x0, y1 - y0) / 0.9, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const dpr = Math.min(3, Math.max(2, g.devicePixelRatio || 1)), N = Math.round(px * dpr), out = document.createElement('canvas'); out.width = out.height = N;
      const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
      o.drawImage(tmp, cx - side / 2, cy - side / 2, side, side, 0, 0, N, N);
      url = out.toDataURL('image/png');
    } catch (e) { url = null; }
    ICONS.set(key, url); return url;
  }

  /** As duas pontas da peça, no eixo dela: [cabo, ponta] (no arco, as duas pontas do braço). Para pendurar nas costas. */
  function span(cls, tier) { const d = W[`${cls}_${tier | 0}`], b = BB[cls]; return !d ? null : d.bow ? [-30, 30] : [b ? b[0] : -14, d.tip]; }
  Object.assign(kitW, { shade, INK, TAU, LW, GLD, poly, circ, ell, rr, rect, Q, bevel, blade, leaf, straight, pc, cel, pole, grip, band, gem, glow, fuller, lam });
  /** Registra uma arma com nome próprio (não é tipo de item: é o desenho que look.arm pede). box = [x0, y0, x1, y1], x1 a contar da ponta (menos no arco). */
  function add(name, def, box, from) { for (let t = 0; t < 5; t++) W[`${name}_${t}`] = def; BB[name] = box; if (from !== undefined) { AURA_FROM[name] = from; ICON_FROM[name] = from - 6; } }
  const addBow = (name, B, box) => { BOWS[name] = B; add(name, bowDraw(name), box || BB.bow); };     // box: quando há enfeite além da madeira
  const isBow = (cls, tier) => { const d = W[`${cls}_${tier | 0}`]; return !!(d && d.bow); };
  /** O desenho que este boneco usa na mão: look.arm troca o de um tipo ({ sword: 'mii' }) sem mexer no item nem nas regras. */
  const artOf = pup => { const e = pup.equip, a = pup.look && pup.look.arm; return (a && a[e.cls]) || e.wArt || e.cls; };
  /** Arco: a quantos passos à frente da origem fica a empunhadura (nas unidades da arma). Quem desenha recua isso para o punho cair nela. */
  const gripX = (cls, tier) => { const d = W[`${cls}_${Math.max(0, Math.min(4, tier | 0))}`]; return (d && d.grip) || 0; };
  R.Weapons = { add, addBow, isBow, artOf, kit: kitW, has, draw, fist, span, gripX, iconURL, aura, auraBack, auraFront, ids: () => Object.keys(W), _W: W, _boneTone: boneTone, _boneGem: boneGem, set stamp(v) { useStamp = !!v && !!(g.document && AoB.canvas); }, get stamp() { return useStamp; }, _baked: BAKED };
})(typeof window !== 'undefined' ? window : globalThis);
