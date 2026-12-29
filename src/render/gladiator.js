/* Gladiador procedural — esqueleto de 2 ossos por membro (IK), poses por estado e equipamento visível.
 * Tudo é desenhado por código (sem imagens): é o substituto declarado até haver arte pintada (ver ART.md).
 * O Puppet guarda estado/animação; draw() recebe o fator de interpolação do passo fixo. As animações têm janela de impacto (hitAt):
 * o efeito de acerto só dispara no quadro em que a arma realmente chega, como pede a regra "o efeito acompanha a arte". */
(function (g) {
  'use strict';
  const AoB = g.AoB, { clamp, lerp, easeOutCubic, easeInOutQuad } = AoB;
  const R = AoB.Render = AoB.Render || {};
  const INK = '#14100d';
  const METAL = ['#a9783d', '#8d939b', '#c3cbd5', '#86c1e6', '#e6bf5a'];            // bronze, ferro, aço, mithril, imperial (por nível do equipamento)
  const METAL_D = ['#6e4a22', '#555b63', '#7d8794', '#4c86ad', '#a8822a'];
  const BODY = { humano: { h: 1.0, w: 1.0, head: 1.0 }, orc: { h: 1.07, w: 1.3, head: 0.95 }, elfo: { h: 1.1, w: 0.84, head: 0.98 }, anao: { h: 0.9, w: 1.28, head: 1.1 } };
  // Corpo masculino/feminino: largura do tronco, ombros, quadril e espessura dos membros (o feminino tem ombro e cintura estreitos e quadril largo)
  const SEXB = { m: { tw: 0.8, sh: 1, hip: 1, lm: 1 }, f: { tw: 0.72, sh: 0.86, hip: 1.18, lm: 0.9 } };
  const L1 = 21, L2 = 21, T1 = 31, T2 = 31, TS = 1.12, PS = 1.18, WS = 1.28, LS = 1.0;     // ficha de proporções do rascunho: pernas quase metade da altura, tronco enxuto, membros esguios (antes: pernas curtas e grossas = visual 'compacto')
  const SKIN0 = { humano: '#e0bd9b', orc: '#6a8a4a', elfo: '#f0d2b0', anao: '#c99a73' };
  // perfil do rosto (x para a frente, y para baixo): testa, sobrancelha, nariz, boca, queixo, mandíbula. Cada origem tem o seu.
  const FACE = {
    humano: [[4, -9], [8.8, -5.4], [9.2, -2.4], [12.9, 1.8], [10.2, 3.4], [10.4, 4.9], [9.8, 6.8], [9.2, 9.6], [4, 11], [-3, 9]],
    orc: [[4, -9], [9.8, -5.8], [9.8, -3], [12.6, 1.4], [10.8, 3.4], [11.4, 5], [12.4, 7.2], [11.6, 10.8], [4, 12], [-3, 9.8]],
    elfo: [[4, -9], [8.4, -5.2], [8.8, -2.6], [13.8, 2], [9.8, 3.4], [9.6, 4.9], [8.8, 6.6], [7.8, 9.8], [3, 11], [-3, 8.6]],
    anao: [[4, -9], [9.2, -5.4], [9.6, -2.6], [13.6, 2.8], [10.8, 4.4], [10.6, 5.8], [9.8, 7.2], [8.8, 9.6], [3, 10.8], [-3, 9.2]],
  };                                       // braço (2 ossos) e perna (2 ossos)

  const shade = (hex, k) => { let r, gg, b; if (hex[0] === 'r') { const m = hex.match(/\d+/g); r = +m[0]; gg = +m[1]; b = +m[2]; } else { const n = parseInt(hex.slice(1), 16); r = n >> 16; gg = (n >> 8) & 255; b = n & 255; } if (k < 0) { r *= 1 + k; gg *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; } return `rgb(${r | 0},${gg | 0},${b | 0})`; };

  function ik(ax, ay, tx, ty, l1, l2, dir) {                                       // cotovelo/joelho para uma mão/pé alvo
    let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 0.001; const mx = l1 + l2 - 0.5;
    if (d > mx) { tx = ax + dx / d * mx; ty = ay + dy / d * mx; dx = tx - ax; dy = ty - ay; d = mx; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { kx: ax + dx * a / d - dy / d * hh * dir, ky: ay + dy * a / d + dx / d * hh * dir, x: tx, y: ty };
  }
  /** Braços e pernas: tubos afunilados com contorno. Todos os contornos saem primeiro e depois os preenchimentos,
   * assim a emenda entre as duas partes (cotovelo, joelho) fica lisa em vez de mostrar um risco. list: [ax,ay,ar, bx,by,br, cor, {bl,br}] */
  function tubeSet(c, list) {
    const shapes = [];
    for (const [ax, ay, ar, bx, by, br, col, o] of list) {
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, ang = Math.atan2(ny, nx), mx = (ax + bx) / 2, my = (ay + by) / 2, mr = (ar + br) / 2, bl = (o && o.bl) || 0, bR = (o && o.br) || 0;
      const p = new Path2D(); p.moveTo(ax + nx * ar, ay + ny * ar); p.quadraticCurveTo(mx + nx * (mr + bl), my + ny * (mr + bl), bx + nx * br, by + ny * br);
      p.arc(bx, by, br, ang, ang - Math.PI, true); p.quadraticCurveTo(mx - nx * (mr + bR), my - ny * (mr + bR), ax - nx * ar, ay - ny * ar); p.arc(ax, ay, ar, ang + Math.PI, ang, true); p.closePath();
      const sg = ny < 0 ? 1 : -1, gr = c.createLinearGradient(mx + nx * mr * sg, my + ny * mr * sg, mx - nx * mr * sg, my - ny * mr * sg);
      gr.addColorStop(0, shade(col, 0.18)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, -0.3)); shapes.push([p, gr]);
    }
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.4; for (const [p] of shapes) c.stroke(p);
    for (const [p, gr] of shapes) { c.fillStyle = gr; c.fill(p); }
  }
  /** Mecha de cabelo: contorno de curva suave passando pelos pontos, com brilho. */
  function hairShape(c, hair, pts, line) {
    const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p = new Path2D(), m0 = mid(pts[n - 1], pts[0]); p.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } p.closePath();
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(p);
    const ys = pts.map(q => q[1]), g = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys)); g.addColorStop(0, shade(hair, 0.24)); g.addColorStop(0.5, hair); g.addColorStop(1, shade(hair, -0.3)); c.fillStyle = g; c.fill(p);
    if (line) { c.strokeStyle = shade(hair, -0.4); c.lineWidth = 0.9; c.beginPath(); c.moveTo(pts[1][0] - 1, pts[1][1] + 2); c.quadraticCurveTo(pts[2][0], pts[2][1] + 4, pts[3][0] + 2, pts[3][1]); c.stroke(); }
  }
  function limb(c, ax, ay, J, w1, w2, col) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = INK; c.lineWidth = w1 + 2.6; c.beginPath(); c.moveTo(ax, ay); c.lineTo(J.kx, J.ky); c.lineWidth = w2 + 2.6; c.lineTo(J.x, J.y); c.stroke();
    c.strokeStyle = col; c.lineWidth = w1; c.beginPath(); c.moveTo(ax, ay); c.lineTo(J.kx, J.ky); c.stroke(); c.lineWidth = w2; c.beginPath(); c.moveTo(J.kx, J.ky); c.lineTo(J.x, J.y); c.stroke();
  }

  // ---------- poses: cada estado devolve parâmetros; o Puppet mistura entre eles ----------
  // breath: o peito enche (0..1, o tronco estica a partir da pelve); sway: o peso passa de um pé ao outro (unidades de mundo);
  // grip: a mão de longe vai ao cabo (armas de duas mãos). Os três ficam em 0 nos golpes que não os pedem.
  const BASE = { lean: 0.05, crouch: 0, tilt: 0, fx: 15, fy: 7, bx: 9, by: 11, wa: -0.95, phase: 0, stride: 0, stance: 15, ox: 0, oy: 0, rot: 0, glow: 0, flash: 0, draw: 0, shield: 0, shake: 0, breath: 0, sway: 0, grip: 0, sit: 0, up: 0 };
  // Respiração de lutador: inspira em ~1,4 s e solta em ~2 s (a curva assimétrica é o que faz parecer respiração, não mola)
  const breathe = t => { const ph = ((t / 3.4) % 1 + 1) % 1; return ph < 0.42 ? easeInOutQuad(ph / 0.42) : 1 - easeInOutQuad((ph - 0.42) / 0.58); };
  // Guarda de cada arma: onde a mão da arma fica, o ângulo da arma, se a outra mão vai ao cabo e se o lutador quica na ponta dos pés.
  // Martelo descansa no ombro; lança aponta para o rival; cajado fica em pé; adaga e punhos ficam baixos e leves, quicando.
  const STANCE = {
    sword: { fx: 15, fy: 7, wa: -0.95 },
    dagger: { fx: 20, fy: 12, wa: -0.3, bounce: 1 },
    axe: { fx: 14, fy: 13, wa: -0.6, grip: 1 },
    hammer: { fx: 2, fy: -8, wa: -2.8, grip: 1, heavy: 1 },
    spear: { fx: 21, fy: 5, wa: -0.2, grip: 1 },
    staff: { fx: 13, fy: 4, wa: -1.42, grip: 1 },
    bow: { fx: 16, fy: 9, wa: -0.9 },
    fist: { fx: 20, fy: -5, bx: 19, by: -3, wa: 0, bounce: 1 },
  };
  R.STANCE = STANCE;
  const POSE = {
    idle: (t, k, o = {}) => {
      // fora da luta (praça, floresta) ninguém fica de punhos erguidos nem quicando: só a postura da arma e a respiração
      const S = (o.fight || o.cls !== 'fist' ? STANCE[o.cls] : null) || STANCE.sword, br = breathe(t * (S.heavy ? 0.82 : 1)), sw = Math.sin(t * 1.05), bo = S.bounce && o.fight ? Math.abs(Math.sin(t * 4.4)) : 0, sh = Math.sin(t * 1.7);
      return { lean: 0.05 + br * 0.025 + sw * 0.012, breath: br, sway: sw * 1.6, fx: S.fx + br * 0.7, fy: S.fy - br * 1.8 + bo * 1.6, bx: S.bx === undefined ? 9 : S.bx + bo, by: (S.by === undefined ? 11 : S.by) - br * 1.2 + bo * 1.4,
        crouch: S.bounce ? 1.05 + bo * 1.2 : 0.6, tilt: Math.sin(t * 0.9) * 0.02 - br * 0.025, wa: S.wa + sh * 0.045 + br * 0.04, grip: S.grip || 0 };
    },
    walk: (t, k, o) => ({ lean: 0.17 * o.dir, phase: t * 9 * o.dir, stride: 13, crouch: 1.2, fx: 12, fy: 8, bx: 6, by: 9, wa: -0.8 }),
    // montado (src/render/mount.js): sit = 1 dobra os joelhos com o pé embaixo e à frente do quadril (Body.solve); as duas mãos vão
    // à frente, baixas, nas rédeas; o tronco inclina com o passo do bicho (o.gait: 0 parado, 1 trote, 2 galope) e a arma fica em pé
    ride: (t, k, o) => { const g = o.gait || 0, br = breathe(t); return { sit: 1, lean: 0.08 + g * 0.08, crouch: 0.6, fx: 19, fy: 15 - br * 0.8, bx: 17, by: 14, wa: -1.2 + g * 0.12, breath: br * 0.6, stance: 15 }; },
    hold: (t) => { const b = Math.sin(t * 3.4), br = breathe(t * 1.3); return { lean: -0.02, crouch: 3.5, fx: 17, fy: 2 - br, wa: -0.4, glow: 0.35 + b * 0.15, stance: 16, by: 6, breath: br * 0.8 }; },
    guard: (t) => { const br = breathe(t * 1.5); return { lean: 0.12, crouch: 3.5, fx: 9, fy: -6 - br * 0.8, wa: -1.55, bx: 17, by: 0 - br * 0.6, shield: 1, stance: 15, glow: 0, breath: br * 0.6 }; },
    hurt: (t) => { const k = 1 - clamp(t / 0.34, 0, 1); return { lean: -0.38 * k, ox: -7 * k, fx: 6, fy: 11, wa: -0.2, tilt: -0.3 * k, flash: k, crouch: 2 * k }; },
    dodge: (t) => { const k = Math.sin(clamp(t / 0.4, 0, 1) * Math.PI); return { lean: -0.32 * k, ox: -13 * k, oy: -7 * k, fx: 8, fy: 4, wa: -0.4, crouch: -1 * k, tilt: -0.1 * k }; },
    kneel: (t) => { const k = easeOutCubic(clamp(t / 0.6, 0, 1)), br = breathe(t); return { lean: 0.34 * k, tilt: 0.2 * k, crouch: 2 + 15 * k, fx: 10, fy: 14 + 10 * k + br * 0.5, bx: 4, by: 20, wa: 1.25 * k, stride: 11 * k }; },
    stun: (t) => ({ lean: 0.2, tilt: Math.sin(t * 9) * 0.22, fx: 6, fy: 16, bx: 3, by: 17, wa: 0.4, crouch: 2 }),
    // curvado sobre o chão, as mãos lá embaixo, a cabeça subindo e descendo (o carniçal comendo na estrada: src/scenes/prowl.js).
    // A primeira versão (lean 0,46, crouch 6, mãos na altura do peito) parecia alguém de pé em cima da carniça: comparadas 4 variações
    // na tela, esta (tronco quase deitado, joelhos dobrados, as duas mãos descendo até a carniça) é a que se lê como "comendo"
    feed: (t) => { const b = Math.sin(t * 5); return { lean: 0.95, crouch: 16, fx: 30, fy: 54 + b * 2, bx: 24, by: 56 - b * 2, wa: 1.3, tilt: 0.34 + b * 0.07 }; },
    charge: (t) => { const s = Math.sin(t * 38) * 0.9; return { lean: -0.2, crouch: 4, fx: -9 + s * 0.3, fy: -26, wa: -2.35, bx: -3, by: -22, glow: 0.7 + Math.sin(t * 12) * 0.3, shake: 1.2, stance: 16 }; },
    cast: (t) => { const k = clamp(t / 0.55, 0, 1), s = Math.sin(k * Math.PI); return { lean: -0.05 + 0.15 * k, fx: 15 + 6 * k, fy: -24 * s + 4 * k, bx: 9 + 5 * k, by: -26 * s + 6 * k, wa: -1.2 + 1.1 * k, glow: s, crouch: 1.5 * (1 - k) }; },
    victory: (t) => { const b = Math.abs(Math.sin(t * 4)); return { lean: -0.06, fx: 8, fy: -34, bx: 4, by: -30, wa: -1.4, oy: -b * 2.5, tilt: -0.08, up: 1 }; },   // up: braços erguidos ao lado do corpo (body.js), sem passar na frente do rosto
    dead: (t, _k, o) => { const k = easeOutCubic(clamp(t / 0.75, 0, 1)), d = o && o.fwd ? -1 : 1; return { rot: -1.52 * k * d, oy: 9 * k, ox: -10 * k * d, lean: 0, fx: 4, fy: 20, bx: 4, by: 20, wa: 1.2, crouch: 5 * k, tilt: -0.3 * k }; },
  };

  // ---------- ataques: arco de 3 fases — antecipação (recua), golpe (chega), recuperação. hitAt = fração em que a arma encontra o alvo ----------
  const SWING = {
    slash: { dur: 0.52, hitAt: 0.42, f: k => { const a = clamp(k / 0.3, 0, 1), s = clamp((k - 0.3) / 0.16, 0, 1), r = clamp((k - 0.46) / 0.54, 0, 1);
      const w = lerp(lerp(-0.95, -2.3, easeOutCubic(a)), 0.55, easeOutCubic(s)); return { fx: lerp(lerp(15, -7, a), 25, s), fy: lerp(lerp(7, -19, a), 5, s), wa: lerp(w, -0.95, easeInOutQuad(r)), lean: lerp(lerp(0.05, -0.15, a), 0.4, s) * (1 - r) + 0.05 * r, ox: 7 * s * (1 - r), crouch: 2 * a * (1 - s) }; } },
    chop: { dur: 0.62, hitAt: 0.5, f: k => { const a = clamp(k / 0.38, 0, 1), s = clamp((k - 0.38) / 0.14, 0, 1), r = clamp((k - 0.52) / 0.48, 0, 1);
      const w = lerp(lerp(-0.95, -2.6, easeOutCubic(a)), 1.05, easeOutCubic(s)); return { fx: lerp(lerp(15, -4, a), 21, s), fy: lerp(lerp(7, -28, a), 10, s), wa: lerp(w, -0.95, easeInOutQuad(r)), lean: lerp(lerp(0.05, -0.25, a), 0.5, s) * (1 - r) + 0.05 * r, ox: 6 * s * (1 - r), crouch: 3 * a * (1 - s) }; } },
    thrust: { dur: 0.46, hitAt: 0.4, f: k => { const a = clamp(k / 0.3, 0, 1), s = clamp((k - 0.3) / 0.12, 0, 1), r = clamp((k - 0.42) / 0.58, 0, 1);
      return { fx: lerp(lerp(15, -2, a), 33, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, 3, a), -2, s) * (1 - r) + 7 * r, wa: lerp(lerp(-0.95, -0.12, a), 0, s) * (1 - r) - 0.95 * r, lean: lerp(lerp(0.05, -0.1, a), 0.34, s) * (1 - r) + 0.05 * r, ox: 9 * s * (1 - r), crouch: 2 * a * (1 - r) }; } },
    punch: { dur: 0.36, hitAt: 0.38, f: k => { const a = clamp(k / 0.28, 0, 1), s = clamp((k - 0.28) / 0.12, 0, 1), r = clamp((k - 0.4) / 0.6, 0, 1);
      return { fx: lerp(lerp(15, 4, a), 31, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, 5, a), 0, s) * (1 - r) + 7 * r, wa: 0, lean: lerp(lerp(0.05, -0.12, a), 0.36, s) * (1 - r) + 0.05 * r, ox: 8 * s * (1 - r), crouch: 2 * a * (1 - r) }; } },
    shoot: { dur: 0.72, hitAt: 0.55, f: k => { const a = clamp(k / 0.5, 0, 1), s = clamp((k - 0.5) / 0.08, 0, 1), r = clamp((k - 0.6) / 0.4, 0, 1);
      return { fx: 26, fy: -4, bx: lerp(lerp(26, 24, a), 22, s) * (1 - r) + 9 * r - 22 * a * (1 - s) * 0.55, by: -4 * (1 - r) + 11 * r, wa: 0, draw: lerp(a * (1 - s), 0, r), lean: lerp(0.0, -0.1, a) * (1 - s), crouch: 1.5, stance: 14 }; } },
    magic: { dur: 0.7, hitAt: 0.5, f: k => { const a = clamp(k / 0.45, 0, 1), s = clamp((k - 0.45) / 0.14, 0, 1), r = clamp((k - 0.6) / 0.4, 0, 1);
      return { fx: lerp(lerp(15, 10, a), 30, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, -26, a), -2, s) * (1 - r) + 7 * r, bx: lerp(9, 18, s), by: lerp(lerp(11, -28, a), -3, s) * (1 - r) + 11 * r, wa: lerp(-1.1, 0.2, s) * (1 - r) - 0.95 * r, glow: Math.sin(clamp(k / 0.7, 0, 1) * Math.PI), lean: lerp(lerp(0.05, -0.1, a), 0.25, s) * (1 - r) + 0.05 * r }; } },
    throw: { dur: 0.5, hitAt: 0.45, f: k => { const a = clamp(k / 0.35, 0, 1), s = clamp((k - 0.35) / 0.12, 0, 1), r = clamp((k - 0.5) / 0.5, 0, 1);
      return { fx: lerp(lerp(15, -6, a), 26, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, -22, a), -6, s) * (1 - r) + 7 * r, wa: -0.95, lean: lerp(lerp(0.05, -0.2, a), 0.3, s) * (1 - r) + 0.05 * r }; } },
    // pistola: saca do coldre, estica o braço na altura do ombro, o coice joga a mão para cima e o corpo para trás, e guarda
    aim: { dur: 0.74, hitAt: 0.5, f: k => { const a = clamp(k / 0.3, 0, 1), kick = clamp((k - 0.5) / 0.05, 0, 1) * (1 - clamp((k - 0.55) / 0.2, 0, 1)), r = clamp((k - 0.8) / 0.2, 0, 1);
      return { fx: (lerp(15, 30, a) - 5 * kick) * (1 - r) + 15 * r, fy: (lerp(7, -7, a) - 7 * kick) * (1 - r) + 7 * r, wa: (lerp(-0.95, 0, a) - 0.42 * kick) * (1 - r) - 0.95 * r, lean: (lerp(0.05, -0.03, a) - 0.12 * kick) * (1 - r) + 0.05 * r, stance: 10 * a * (1 - r) }; } },
    use: { dur: 0.55, hitAt: 0.4, f: k => { const s = Math.sin(clamp(k, 0, 1) * Math.PI); return { fx: 6, fy: -14 * s + 8, bx: 5, by: -16 * s + 10, wa: -0.4, lean: -0.08 * s, crouch: 2 * s, glow: s * 0.5 }; } },
    dash: { dur: 0.6, hitAt: 0.5, f: k => { const a = clamp(k / 0.4, 0, 1), s = clamp((k - 0.4) / 0.14, 0, 1), r = clamp((k - 0.54) / 0.46, 0, 1);
      return { fx: lerp(lerp(15, -2, a), 30, s) * (1 - r) + 15 * r, fy: 2, wa: lerp(lerp(-0.95, -0.2, a), 0.1, s) * (1 - r) - 0.95 * r, lean: lerp(lerp(0.05, 0.45, a), 0.5, s) * (1 - r) + 0.05 * r, crouch: 3 * a * (1 - r), phase: k * 14, stride: 12 * (1 - r) }; } },
  };
  // ---------- golpes próprios de cada arma e de cada habilidade ----------
  // ph(k, a, b): progresso 0..1 de uma fase entre as frações a e b. Cada golpe tem antecipação, golpe e recuperação; o que muda é o caminho.
  const ph = (k, a, b) => clamp((k - a) / (b - a), 0, 1), E = easeOutCubic, Q = easeInOutQuad;
  const pulse = (k, a, b) => Math.sin(ph(k, a, b) * Math.PI);      // vai e volta dentro da janela [a, b]
  Object.assign(SWING, {
    // espada, golpe de baixo para cima (revés): alterna com o corte descendente
    slash_up: { dur: 0.5, hitAt: 0.42, f: k => { const a = ph(k, 0, 0.3), s = ph(k, 0.3, 0.46), r = ph(k, 0.46, 1);
      return { fx: lerp(lerp(15, 6, E(a)), 27, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, 20, E(a)), -16, E(s)) * (1 - r) + 7 * r, wa: lerp(lerp(-0.95, 1.05, E(a)), -2.1, E(s)) * (1 - Q(r)) - 0.95 * Q(r),
        lean: lerp(lerp(0.05, 0.22, a), 0.3, s) * (1 - r) + 0.05 * r, crouch: 2.4 * a * (1 - s), ox: 6 * s * (1 - r) }; } },
    // espada pesada / Golpe Poderoso: sobe a lâmina atrás da cabeça e desce com o corpo todo
    overhead: { dur: 0.66, hitAt: 0.52, f: k => { const a = ph(k, 0, 0.4), s = ph(k, 0.4, 0.54), r = ph(k, 0.6, 1);
      return { fx: lerp(lerp(15, 1, E(a)), 27, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, -31, E(a)), 13, E(s)) * (1 - r) + 7 * r, wa: lerp(lerp(-0.95, -2.75, E(a)), 0.95, E(s)) * (1 - Q(r)) - 0.95 * Q(r),
        lean: lerp(lerp(0.05, -0.24, a), 0.5, s) * (1 - r) + 0.05 * r, crouch: lerp(lerp(0, 1.5, a), 4, s) * (1 - r), ox: lerp(-3 * a, 10, s) * (1 - r), oy: -2 * a * (1 - s), grip: 0.6 * (1 - r) }; } },
    // adaga: duas estocadas rápidas no mesmo gesto (o acerto conta na segunda)
    stab2: { dur: 0.46, hitAt: 0.6, beats: [0.22], f: k => { const p1 = pulse(k, 0.08, 0.36), p2 = pulse(k, 0.4, 0.78), a = ph(k, 0, 0.12);
      return { fx: 20 - 6 * a + 15 * p1 + 19 * p2, fy: 12 - 6 * p1 - 9 * p2, wa: -0.3 + 0.2 * p1 + 0.25 * p2, lean: 0.05 + 0.24 * p1 + 0.34 * p2, ox: 5 * p1 + 9 * p2, crouch: 1.6 + 0.8 * p2, stance: 15 + 3 * p2 }; } },
    // adaga: corte baixo de mão invertida, varrendo de trás para a frente
    flick: { dur: 0.42, hitAt: 0.45, f: k => { const a = ph(k, 0, 0.3), s = ph(k, 0.3, 0.48), r = ph(k, 0.48, 1);
      return { fx: lerp(lerp(20, 2, E(a)), 30, E(s)) * (1 - r) + 20 * r, fy: lerp(lerp(12, 16, a), 10, s) * (1 - r) + 12 * r, wa: lerp(lerp(-0.3, 2.2, E(a)), 0.5, E(s)) * (1 - Q(r)) - 0.3 * Q(r),
        lean: lerp(lerp(0.05, -0.05, a), 0.42, s) * (1 - r) + 0.05 * r, crouch: 2.6 * (1 - r), ox: 8 * s * (1 - r), oy: -3 * pulse(k, 0.25, 0.6) }; } },
    // várias facadas alternando as mãos (Dança de Facas)
    flurry: { dur: 0.95, hitAt: 0.74, beats: [0.16, 0.34, 0.52], f: k => { const ps = [pulse(k, 0.06, 0.26), pulse(k, 0.24, 0.44), pulse(k, 0.42, 0.62), pulse(k, 0.62, 0.86)];
      return { fx: 18 + 17 * (ps[0] + ps[2]) + 22 * ps[3], fy: 10 - 7 * (ps[0] + ps[2] + ps[3]), bx: 12 + 20 * ps[1], by: 6 - 6 * ps[1], wa: -0.3, lean: 0.12 + 0.3 * Math.max(...ps), ox: 4 + 7 * ps[3], crouch: 2.2, stance: 17 }; } },
    // machado: varredura horizontal larga — a lâmina vai bem para trás e atravessa na altura do peito
    sweep: { dur: 0.64, hitAt: 0.5, f: k => { const a = ph(k, 0, 0.4), s = ph(k, 0.4, 0.54), r = ph(k, 0.56, 1);
      return { fx: lerp(lerp(14, -9, E(a)), 30, E(s)) * (1 - r) + 14 * r, fy: lerp(lerp(13, 1, a), 3, s) * (1 - r) + 13 * r, wa: lerp(lerp(-0.6, -2.95, E(a)), 0.45, E(s)) * (1 - Q(r)) - 0.6 * Q(r),
        lean: lerp(lerp(0.05, -0.28, a), 0.45, s) * (1 - r) + 0.05 * r, crouch: 2.5 * (1 - r), ox: lerp(-4 * a, 9, s) * (1 - r), stance: 15 + 4 * a * (1 - r), grip: 1 }; } },
    // martelo: sobe acima da cabeça na ponta dos pés e esmaga até o chão (fica um instante no chão antes de voltar)
    smash: { dur: 0.8, hitAt: 0.5, f: k => { const a = ph(k, 0, 0.42), s = ph(k, 0.42, 0.52), h = ph(k, 0.52, 0.66), r = ph(k, 0.66, 1);
      return { fx: lerp(lerp(2, -1, E(a)), 25, E(s)) * (1 - r) + 2 * r, fy: lerp(lerp(-8, -36, E(a)), 24, E(s)) * (1 - r) - 8 * r, wa: lerp(lerp(-2.8, -3.05, E(a)), 1.45, E(s)) * (1 - Q(r)) - 2.8 * Q(r),
        lean: lerp(lerp(0.05, -0.3, a), 0.62, s) * (1 - r) + 0.05 * r, crouch: lerp(lerp(0.6, 0, a), 5.5, s) * (1 - r), oy: -4 * a * (1 - s), ox: 9 * s * (1 - r), shake: 1.2 * s * (1 - h), grip: 1 }; } },
    // martelo: golpe de baixo para cima, curto
    hupper: { dur: 0.58, hitAt: 0.46, f: k => { const a = ph(k, 0, 0.34), s = ph(k, 0.34, 0.5), r = ph(k, 0.5, 1);
      return { fx: lerp(lerp(2, 8, a), 24, E(s)) * (1 - r) + 2 * r, fy: lerp(lerp(-8, 22, E(a)), -18, E(s)) * (1 - r) - 8 * r, wa: lerp(lerp(-2.8, 1.4, E(a)), -1.9, E(s)) * (1 - Q(r)) - 2.8 * Q(r),
        lean: lerp(lerp(0.05, 0.32, a), 0.18, s) * (1 - r) + 0.05 * r, crouch: 4 * a * (1 - s), ox: 6 * s * (1 - r), grip: 1 }; } },
    // lança: passo à frente e investida longa com as duas mãos no cabo
    lunge: { dur: 0.56, hitAt: 0.44, f: k => { const a = ph(k, 0, 0.32), s = ph(k, 0.32, 0.46), r = ph(k, 0.5, 1);
      return { fx: lerp(lerp(21, 6, E(a)), 40, E(s)) * (1 - r) + 21 * r, fy: lerp(lerp(5, 7, a), 1, s) * (1 - r) + 5 * r, wa: lerp(-0.2, -0.05, s), lean: lerp(lerp(0.05, -0.14, a), 0.42, s) * (1 - r) + 0.05 * r,
        ox: lerp(-4 * a, 17, E(s)) * (1 - E(r)), stance: lerp(15, 21, s) * (1 - r) + 15 * r, crouch: lerp(1.5 * a, 3.5, s) * (1 - r), grip: 1 }; } },
    // lança: varre de lado com o cabo, mais curta
    spear_sweep: { dur: 0.58, hitAt: 0.48, f: k => { const a = ph(k, 0, 0.36), s = ph(k, 0.36, 0.52), r = ph(k, 0.54, 1);
      return { fx: lerp(lerp(21, 4, E(a)), 30, E(s)) * (1 - r) + 21 * r, fy: lerp(lerp(5, -10, a), 9, s) * (1 - r) + 5 * r, wa: lerp(lerp(-0.2, -2.2, E(a)), 0.7, E(s)) * (1 - Q(r)) - 0.2 * Q(r),
        lean: lerp(lerp(0.05, -0.18, a), 0.38, s) * (1 - r) + 0.05 * r, crouch: 2.2 * (1 - r), ox: 7 * s * (1 - r), grip: 1 }; } },
    // cajado: gira uma volta inteira no ar antes de bater
    twirl: { dur: 0.7, hitAt: 0.58, f: k => { const a = ph(k, 0, 0.46), s = ph(k, 0.46, 0.6), r = ph(k, 0.62, 1);
      return { fx: lerp(lerp(13, 18, a), 28, E(s)) * (1 - r) + 13 * r, fy: lerp(lerp(4, -6, a), 6, s) * (1 - r) + 4 * r, wa: (lerp(-1.42, -1.42 - Math.PI * 2, Q(a)) + 2.3 * E(s)) * (1 - Q(r)) - 1.42 * Q(r),
        lean: lerp(lerp(0.05, -0.08, a), 0.36, s) * (1 - r) + 0.05 * r, crouch: 1.8 * (1 - r), ox: 8 * s * (1 - r), grip: 0.7 * (1 - a) * (1 - s) }; } },
    // punhos: jab rápido com a mão de perto…
    jab: { dur: 0.3, hitAt: 0.42, f: k => { const p = pulse(k, 0.12, 0.72), a = ph(k, 0, 0.12);
      return { fx: 20 - 4 * a + 16 * p, fy: -5 + 3 * p, bx: 19, by: -3, wa: 0, lean: 0.06 + 0.22 * p, ox: 5 * p, crouch: 1.2 }; } },
    // …e o direto com a mão de longe, girando o ombro
    cross: { dur: 0.38, hitAt: 0.46, f: k => { const p = pulse(k, 0.18, 0.8), a = pulse(k, 0, 0.3);
      return { fx: 14 - 4 * p, fy: -6, bx: 19 + 22 * p - 4 * a, by: -3 + 2 * p, wa: 0, lean: 0.06 + 0.36 * p - 0.08 * a, ox: 9 * p, crouch: 1.6 + 1.2 * p, stance: 15 + 3 * p }; } },
    // gancho de baixo para cima (Soco Ascendente): agacha e sobe saindo do chão
    uppercut: { dur: 0.5, hitAt: 0.46, f: k => { const a = ph(k, 0, 0.32), s = ph(k, 0.32, 0.48), r = ph(k, 0.5, 1);
      return { fx: lerp(lerp(20, 12, a), 25, E(s)) * (1 - r) + 20 * r, fy: lerp(lerp(-5, 18, E(a)), -30, E(s)) * (1 - r) - 5 * r, bx: 17, by: -3, wa: 0, lean: lerp(lerp(0.06, 0.3, a), -0.12, s) * (1 - r) + 0.06 * r,
        crouch: lerp(5 * a, 0, s) * (1 - r), oy: -9 * s * (1 - E(r)), ox: 6 * s * (1 - r), tilt: -0.15 * s * (1 - r) }; } },
    // Finta: ameaça o golpe, recua e entra de verdade
    feint: { dur: 0.66, hitAt: 0.66, f: k => { const f1 = pulse(k, 0, 0.36), b = pulse(k, 0.3, 0.55), s = ph(k, 0.55, 0.68), r = ph(k, 0.7, 1);
      return { fx: 15 + 9 * f1 - 8 * b + 15 * E(s) * (1 - r), fy: 7 - 6 * f1 + 2 * b, wa: -0.95 + 0.6 * f1 - 0.4 * b + 1.2 * E(s) * (1 - r), lean: 0.05 + 0.18 * f1 - 0.16 * b + 0.36 * s * (1 - r), ox: 5 * f1 - 4 * b + 10 * s * (1 - r), crouch: 1.5 + b }; } },
    // Pancada de Escudo: o ombro e o escudo empurram juntos
    bash: { dur: 0.5, hitAt: 0.42, f: k => { const a = ph(k, 0, 0.3), s = ph(k, 0.3, 0.44), r = ph(k, 0.48, 1);
      return { fx: 9, fy: -2, wa: -1.55, bx: lerp(lerp(17, 8, a), 34, E(s)) * (1 - r) + 17 * r, by: lerp(lerp(0, 3, a), -2, s), shield: 1, lean: lerp(lerp(0.12, -0.12, a), 0.5, s) * (1 - r) + 0.12 * r,
        ox: lerp(-4 * a, 15, E(s)) * (1 - E(r)), crouch: 3.5, stance: 15 + 4 * s * (1 - r) }; } },
    // Corte Cruzado: dois cortes em X (desce e sobe); o acerto é no segundo
    xcut: { dur: 0.72, hitAt: 0.62, beats: [0.24], f: k => { const s1 = ph(k, 0.12, 0.3), m = ph(k, 0.3, 0.5), s2 = ph(k, 0.5, 0.66), r = ph(k, 0.7, 1), a = ph(k, 0, 0.12);
      const fy = lerp(lerp(lerp(7, -24, E(a)), 16, E(s1)), -18, E(s2)), wa = lerp(lerp(lerp(-0.95, -2.5, E(a)), 0.9, E(s1)), -2.2, E(s2));
      return { fx: (15 + 12 * s1 - 6 * m + 12 * s2) * (1 - r) + 15 * r, fy: fy * (1 - r) + 7 * r, wa: wa * (1 - Q(r)) - 0.95 * Q(r), lean: (0.05 + 0.35 * s1 - 0.1 * m + 0.3 * s2) * (1 - r) + 0.05 * r, ox: (6 * s1 + 4 * s2) * (1 - r), crouch: 2 * (1 - r) }; } },
    // salto e esmagamento (Esmagar)
    leap: { dur: 0.86, hitAt: 0.54, f: k => { const a = ph(k, 0, 0.2), u = ph(k, 0.2, 0.44), s = ph(k, 0.44, 0.56), r = ph(k, 0.66, 1);
      return { fx: lerp(lerp(15, 3, a), 26, E(s)) * (1 - r) + 15 * r, fy: lerp(-32 * E(u), 22, E(s)) * (1 - r) + 7 * r * 0 + 7 * r, wa: lerp(lerp(-0.95, -2.9, E(u)), 1.4, E(s)) * (1 - Q(r)) - 0.95 * Q(r), lean: lerp(lerp(0.05, -0.25, u), 0.6, s) * (1 - r) + 0.05 * r,
        crouch: (4 * a * (1 - u) + 5.5 * s) * (1 - r), oy: -30 * Math.sin(ph(k, 0.18, 0.56) * Math.PI) * (1 - s * 0.6), ox: lerp(0, 18, ph(k, 0.18, 0.56)) * (1 - E(r)), grip: 1 }; } },
    // giro largo (Golpe Devastador): a arma dá a volta por trás do corpo
    spin: { dur: 0.86, hitAt: 0.66, f: k => { const a = ph(k, 0, 0.3), sp = ph(k, 0.3, 0.68), r = ph(k, 0.72, 1);
      return { fx: (15 - 10 * a + 26 * Math.sin(sp * Math.PI * 1.5)) * (1 - r) + 15 * r, fy: (7 - 4 * a) * (1 - r) + 7 * r, wa: lerp(lerp(-0.95, -3.0, E(a)), -3.0 + Math.PI * 1.25, Q(sp)) * (1 - Q(r)) - 0.95 * Q(r),
        lean: (0.05 - 0.25 * a + 0.55 * sp) * (1 - r) + 0.05 * r, crouch: 3 * (1 - r), ox: 12 * sp * (1 - r), stance: 15 + 5 * (1 - r), grip: 0.8 }; } },
    // arco: mira longa (Tiro Preciso / Tiro da Paciência)
    aim: { dur: 1.0, hitAt: 0.76, f: k => { const a = ph(k, 0, 0.62), s = ph(k, 0.7, 0.76), r = ph(k, 0.78, 1);
      return { fx: 26, fy: -4, bx: (22 - 13 * E(a)) * (1 - s) + 22 * s * (1 - r) + 9 * r, by: -4 * (1 - r) + 11 * r, wa: 0, draw: E(a) * (1 - s), lean: -0.12 * a * (1 - s), crouch: 2.5 * a * (1 - r), stance: 14, tilt: 0.06 * a * (1 - s) }; } },
    // arco: três tiros seguidos (Rajada / Saraivada)
    rapid: { dur: 0.9, hitAt: 0.29, beats: [0.59, 0.88], f: k => { const d = [pulse(k, 0, 0.3), pulse(k, 0.3, 0.6), pulse(k, 0.6, 0.9)], dr = Math.max(...d);
      return { fx: 26, fy: -4, bx: 22 - 12 * dr, by: -4, wa: 0, draw: dr, lean: 0.04 - 0.06 * dr, crouch: 1.5, stance: 14 }; } },
    // Fúria Retida: treme agachado e explode para a frente
    release: { dur: 0.7, hitAt: 0.6, f: k => { const a = ph(k, 0, 0.5), s = ph(k, 0.5, 0.62), r = ph(k, 0.64, 1);
      return { fx: lerp(lerp(15, 2, a), 32, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, -10, a), 4, s) * (1 - r) + 7 * r, wa: lerp(lerp(-0.95, -2.4, a), 0.6, E(s)) * (1 - Q(r)) - 0.95 * Q(r), lean: lerp(lerp(0.05, -0.2, a), 0.55, s) * (1 - r) + 0.05 * r,
        crouch: (4.5 * a) * (1 - s), shake: 1.4 * a * (1 - s), glow: a * (1 - r), ox: 14 * s * (1 - r) }; } },
    // Mordida: o vampiro mergulha baixo com a cabeça à frente
    bite: { dur: 0.56, hitAt: 0.48, f: k => { const a = ph(k, 0, 0.36), s = ph(k, 0.36, 0.5), r = ph(k, 0.56, 1);
      return { fx: lerp(15, 22, s) * (1 - r) + 15 * r, fy: lerp(7, 14, s), bx: lerp(9, 24, s) * (1 - r) + 9 * r, by: lerp(11, 2, s), lean: lerp(lerp(0.05, -0.15, a), 0.62, E(s)) * (1 - r) + 0.05 * r, tilt: 0.3 * s * (1 - r), crouch: lerp(3 * a, 4, s) * (1 - r), ox: lerp(-3 * a, 20, E(s)) * (1 - E(r)) }; } },
    // ---------- feitiços: as mãos juntam a energia, a palavra é dita, a magia sai ----------
    // projétil: as duas mãos se juntam diante do peito e empurram para a frente
    incant: { dur: 0.92, hitAt: 0.62, f: k => { const a = ph(k, 0, 0.5), s = ph(k, 0.52, 0.64), r = ph(k, 0.68, 1), w = Math.sin(k * 30) * 0.6 * a * (1 - s);
      return { fx: lerp(lerp(15, 9, E(a)), 30, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, -4 + w, E(a)), -3, s) * (1 - r) + 7 * r, bx: lerp(lerp(9, 11, E(a)), 30, E(s)) * (1 - r) + 9 * r, by: lerp(lerp(11, -2 - w, E(a)), -1, s) * (1 - r) + 11 * r,
        wa: lerp(-0.95, -1.4, a) * (1 - s) + 0.1 * s, lean: lerp(lerp(0.05, -0.12, a), 0.3, s) * (1 - r) + 0.05 * r, crouch: 1.5 * a * (1 - r), glow: Math.max(a, 1 - r) * (1 - r * r), ox: 6 * s * (1 - r) }; } },
    // do céu: braços sobem, a energia junta no alto e desce sobre o rival
    invoke: { dur: 1.0, hitAt: 0.64, f: k => { const a = ph(k, 0, 0.52), s = ph(k, 0.54, 0.66), r = ph(k, 0.7, 1);
      return { fx: lerp(lerp(15, 10, a), 26, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, -36, E(a)), 6, E(s)) * (1 - r) + 7 * r, bx: lerp(lerp(9, 4, a), 22, E(s)) * (1 - r) + 9 * r, by: lerp(lerp(11, -36, E(a)), 4, E(s)) * (1 - r) + 11 * r,
        wa: lerp(-0.95, -1.9, a) * (1 - s) + 0.4 * s, lean: lerp(lerp(0.05, -0.2, a), 0.32, s) * (1 - r) + 0.05 * r, tilt: -0.2 * a * (1 - s), oy: -2 * a * (1 - s), glow: Math.max(a, 1 - r) * (1 - r * r) }; } },
    // da terra: agacha e bate a palma no chão
    ground: { dur: 0.92, hitAt: 0.6, f: k => { const a = ph(k, 0, 0.46), s = ph(k, 0.48, 0.6), r = ph(k, 0.68, 1);
      return { fx: lerp(lerp(15, 10, a), 14, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, -16, E(a)), 30, E(s)) * (1 - r) + 7 * r, bx: lerp(lerp(9, 6, a), 24, E(s)) * (1 - r) + 9 * r, by: lerp(lerp(11, -14, E(a)), 32, E(s)) * (1 - r) + 11 * r,
        wa: -1.3, lean: lerp(lerp(0.05, -0.1, a), 0.7, E(s)) * (1 - r) + 0.05 * r, crouch: lerp(1 * a, 6, s) * (1 - r), glow: Math.max(a, 1 - r) * (1 - r * r), shake: 0.6 * s * (1 - r) }; } },
    // maldição: a mão de longe agarra o ar diante do rival e puxa
    curse: { dur: 0.9, hitAt: 0.62, f: k => { const a = ph(k, 0, 0.46), s = ph(k, 0.5, 0.64), r = ph(k, 0.7, 1);
      return { fx: 10, fy: 5, bx: lerp(lerp(9, 30, E(a)), 12, E(s)) * (1 - r) + 9 * r, by: lerp(lerp(11, -10, E(a)), 2, s) * (1 - r) + 11 * r, wa: -1.2, lean: lerp(lerp(0.05, 0.3, a), -0.16, s) * (1 - r) + 0.05 * r,
        tilt: 0.12 * a * (1 - s) - 0.1 * s * (1 - r), crouch: 2 * a * (1 - r), glow: Math.max(a, 1 - r) * (1 - r * r), shake: 0.5 * a * (1 - s) }; } },
    // em si mesmo (bênção, escudo, véu…): mãos ao peito e depois abertas para o alto
    self: { dur: 0.86, hitAt: 0.58, f: k => { const a = ph(k, 0, 0.44), s = ph(k, 0.46, 0.62), r = ph(k, 0.68, 1);
      return { fx: lerp(lerp(15, 6, E(a)), 18, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, 0, E(a)), -24, E(s)) * (1 - r) + 7 * r, bx: lerp(lerp(9, 7, a), 2, s) * (1 - r) + 9 * r, by: lerp(lerp(11, 1, E(a)), -24, E(s)) * (1 - r) + 11 * r,
        wa: lerp(-0.95, -1.5, a), lean: lerp(lerp(0.05, 0.12, a), -0.12, s) * (1 - r) + 0.05 * r, tilt: -0.16 * s * (1 - r), crouch: 1.4 * a * (1 - s), glow: Math.max(a, 1 - r) * (1 - r * r), breath: s * (1 - r) }; } },
    // Grito de Guerra: enche o peito, abre os braços e grita para o alto
    shout: { dur: 0.9, hitAt: 0.5, f: k => { const a = ph(k, 0, 0.38), s = ph(k, 0.38, 0.5), r = ph(k, 0.72, 1);
      return { fx: lerp(lerp(15, 9, a), 22, E(s)) * (1 - r) + 15 * r, fy: lerp(lerp(7, 4, a), -14, E(s)) * (1 - r) + 7 * r, bx: lerp(lerp(9, 8, a), -4, E(s)) * (1 - r) + 9 * r, by: lerp(lerp(11, 6, a), -12, E(s)) * (1 - r) + 11 * r,
        wa: lerp(-0.95, -2.2, s), lean: lerp(lerp(0.05, 0.25, a), -0.2, s) * (1 - r) + 0.05 * r, tilt: lerp(0.1 * a, -0.34, s) * (1 - r), breath: lerp(a, 1, s) * (1 - r), crouch: 2.5 * a * (1 - s), shake: 0.9 * s * (1 - ph(k, 0.5, 0.72)) }; } },
  });
  const ATTACK_KIND = { sword: 'slash', dagger: 'thrust', axe: 'chop', hammer: 'chop', spear: 'thrust', staff: 'slash', bow: 'shoot', xbow: 'shoot', whip: 'flick', torch: 'slash', fist: 'punch' };
  // Golpe comum: cada arma tem dois e alterna (corte descendo e subindo, varredura e machadada…); o pesado é o golpe de força da arma.
  // besta atira como o arco (mira e solta); chicote estala (flick, o golpe de pulso da adaga); tocha bate e varre como espada curta (#116)
  const CLASS_SWINGS = { sword: ['slash', 'slash_up'], dagger: ['stab2', 'flick'], axe: ['sweep', 'chop'], hammer: ['smash', 'hupper'], spear: ['lunge', 'spear_sweep'], staff: ['twirl', 'slash'], bow: ['shoot', 'shoot'], xbow: ['shoot', 'shoot'], whip: ['flick', 'sweep'], torch: ['slash', 'slash_up'], fist: ['jab', 'cross'] };
  const HEAVY_SWING = { sword: 'overhead', dagger: 'flurry', axe: 'sweep', hammer: 'smash', spear: 'lunge', staff: 'twirl', bow: 'aim', xbow: 'aim', whip: 'flick', torch: 'overhead', fist: 'uppercut' };
  R.CLASS_SWINGS = CLASS_SWINGS; R.HEAVY_SWING = HEAVY_SWING;

  /** Puppet: um gladiador em cena. Dono do estado, do tempo de animação e da posição interpolada. */
  class Puppet {
    constructor(o) {
      this.look = o.look || {}; this.origin = o.origin || 'humano'; this.style = o.style || null; this.facing = o.facing || 1; this.scale = o.scale || 1;
      this.equip = { cls: 'fist', body: 'light', bodyTier: 0, head: -1, shield: false, wTier: 0, ...(o.equip || {}) };
      this.x = this.px = o.x || 0; this.tx = this.x; this.y = o.y || 0; this.state = 'idle'; this.t = Math.random() * 5; this.stT = 0; this.prev = null; this.mix = 1;
      this.swing = null; this.pose = Object.assign({}, BASE); this.from = Object.assign({}, BASE); this.hitCb = null; this.doneCb = null; this.tip = { x: 0, y: 0, a: 0 };
      this.walkDir = 1; this.dead = false; this.blink = 0; this.champion = !!o.champion; this.statusFx = {};
      this.rise = 1; this.riseDur = 0; this.headOff = null; this.fadeT = 0;   // rise: 1 = inteiro; sai do chão em riseAt(); headOff: cabeça que caiu (loseHead)
      this.unarmed = false; this.crownOff = false;                             // a arma ainda vem voando (drawLoose); a coroa foi arremessada
      this.fight = !!o.fight; this.lit = o.lit || null; this.emb = [];   // lit: luz constante do lugar, pintada no corpo (só na luta)
      this.embT = 0; this.spell = null;   // emb: partículas do encantamento da arma; spell: cor do feitiço sendo proferido
      if (R.Body && R.Body.ready) R.Body.warm(this);                                  // pinta o corpo agora (≈6 ms), não no primeiro quadro da luta
      const E = this.equip.ench && AoB.Data.enchants && AoB.Data.enchants[this.equip.ench];   // e a aura da arma encantada, pelo mesmo motivo
      if (E && R.Weapons && R.Weapons.aura) R.Weapons.aura(this.equip.cls === 'fist' ? 'fist' : this.equip.wArt || this.equip.cls, this.equip.wTier, E.glow, this.equip.bone ? this.equip.ench : null);
    }
    setState(s, o = {}) { if (this.dead || this.state === s) return; this.from = Object.assign({}, this.pose); this.state = s; this.stT = 0; this.mix = 0; this.walkDir = o.dir || 1; this.swing = null; }
    /** Ataque com janela de impacto: onHit dispara no quadro em que a arma chega, onDone quando volta à guarda. */
    attack(kind, o = {}) {
      if (this.dead) return; const K = SWING[kind] || SWING.slash, sp = o.speed || 1;
      this.from = Object.assign({}, this.pose); this.state = 'swing'; this.stT = 0; this.mix = 0; this.swing = { K, dur: K.dur / sp, hit: false, kind, heavy: !!o.heavy, bi: 0 }; this.hitCb = o.onHit || null; this.doneCb = o.onDone || null; this.beatCb = o.onBeat || null;
    }
    kindFor() { return ATTACK_KIND[this.equip.cls] || 'slash'; }
    /** A pistola está na mão enquanto dura o gesto de mirar (o tempo do gesto é o da cena, que pode ir mais devagar). */
    gunInHand() { return this.equip.thr === 'pistola' && this.state === 'swing' && !!this.swing && this.swing.kind === 'aim'; }
    /** Próximo golpe comum da arma: alterna as duas variantes (nunca o mesmo gesto duas vezes seguidas). heavy: o golpe de força. */
    nextSwing(heavy) { const cls = this.equip.dry ? 'staff' : this.equip.cls; if (heavy) return HEAVY_SWING[cls] || 'overhead'; this.combo = ((this.combo | 0) + 1) % 2; return (CLASS_SWINGS[cls] || CLASS_SWINGS.sword)[this.combo]; }
    die() { if (this.dead) return; this.from = Object.assign({}, this.pose); this.state = 'dead'; this.stT = 0; this.mix = 0; this.dead = true; this.swing = null; }
    moveTo(x) { this.tx = x; }
    update(dt) {
      this.px = this.x; this.t += dt; this.stT += dt;
      if (this.riseDur) { this.rise = Math.min(1, this.rise + dt / this.riseDur); if (this.rise >= 1) this.riseDur = 0; }
      if (this.headOff) this._headStep(dt);
      if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / (this.mixDur || 0.11));      // mixDur: quem se levanta da morte não salta de pé (ltzfight.js)
      // driven = quem move é a cena (a praça anda em velocidade constante); sem isso o boneco desliza até tx e volta sozinho ao repouso
      if (!this.driven) {
        const dx = this.tx - this.x; this.x += Math.abs(dx) < 0.3 ? dx : dx * Math.min(1, dt * 9);
        if (this.state === 'walk' && Math.abs(this.tx - this.x) < 1.5 && this.stT > 0.12) this.setState('idle');
      }
      this.blink = this.blink > 0 ? this.blink - dt : (Math.random() < dt * 0.35 ? 0.12 : 0);
      if (this.state === 'swing' && this.swing) {
        const k = this.stT / this.swing.dur;
        const bt = this.swing.K.beats; while (bt && this.swing.bi < bt.length && k >= bt[this.swing.bi]) { const i = this.swing.bi++; if (this.beatCb) this.beatCb(i, this); }   // tempos de um golpe de vários tempos (facadas, flechas)
        if (!this.swing.hit && k >= this.swing.K.hitAt) { this.swing.hit = true; if (this.hitCb) { const f = this.hitCb; this.hitCb = null; f(this); } }
        if (k >= 1) { this.state = 'idle'; this.from = Object.assign({}, this.pose); this.mix = 0; this.stT = 0; const f = this.doneCb; this.swing = null; this.doneCb = null; if (f) f(this); }
      }
      if ((this.state === 'hurt' && this.stT > 0.4) || (this.state === 'dodge' && this.stT > 0.42)) this.setState('idle');
      this._embUpdate(dt);
      // pose-alvo
      let tgt;
      if (this.state === 'swing' && this.swing) tgt = this.swing.K.f(clamp(this.stT / this.swing.dur, 0, 1));
      else { const fn = POSE[this.state] || POSE.idle, o = { dir: this.walkDir, cls: this.equip.cls, fight: this.fight, gait: this.gait || 0, fwd: this.fallFwd }; tgt = fn(this.stT, 0, o); if (this.state === 'idle' || this.state === 'hold' || this.state === 'guard' || this.state === 'charge' || this.state === 'stun' || this.state === 'walk' || this.state === 'ride') tgt = fn(this.t, 0, o); }
      const P = Object.assign({}, BASE, tgt), m = easeOutCubic(this.mix), out = this.pose;
      for (const key in BASE) out[key] = lerp(this.from[key] === undefined ? BASE[key] : this.from[key], P[key], m);
      // a fase da caminhada precisa continuar de onde estava (não pode interpolar)
      if (this.state === 'walk' || (this.state === 'swing' && this.swing && this.swing.kind === 'dash')) out.phase = P.phase;
    }
    /** Congela a pose de um estado num instante (galeria, prévia da criação, capturas de tela). */
    freeze(state, t = 0.3, swingKind) {
      this.state = state; this.mix = 1; this.stT = t; this.t = t;
      const tgt = swingKind ? SWING[swingKind].f(t) : (POSE[state] || POSE.idle)(t, 0, { dir: 1, cls: this.equip.cls, fight: this.fight });
      this.pose = Object.assign({}, BASE, tgt); this.from = Object.assign({}, this.pose); if (state === 'dead') this.dead = true; return this;
    }
    // ---------- desenho ----------
    draw(c, alpha) {
      const B = this.bodyB(), P = this.pose, sc = this.scale * (this.look.scale || 1) * B.h, face = this.facing;
      const wx = lerp(this.px, this.x, alpha);
      const sh = P.shake ? (Math.random() - 0.5) * P.shake : 0;
      c.save(); c.translate(wx + sh, this.y); c.scale(face * sc, sc);
      if (this.rise < 1) {                                  // saindo da terra: só o que está acima do chão aparece
        const e = this.rise * this.rise * (3 - 2 * this.rise); c.beginPath(); c.rect(-600, -600, 1200, 600); c.clip(); c.translate(0, (1 - e) * 150);
      }
      this._shadow(c, P);
      if (this.lift) c.translate(0, -this.lift / sc);       // descendo do céu: a sombra fica no chão
      c.translate(P.ox, P.oy);
      if (P.rot) { c.translate(0, -4); c.rotate(P.rot); c.translate(0, 4); }
      this._body(c, P, B);
      if (this.headOff) this._drawLostHead(c);
      if (this.emb.length) this._embDraw(c);
      if (this.spell && P.glow > 0.04) this._spellCircle(c, P);
      // posição da ponta da arma no mundo (para faíscas e rastro), a partir da matriz atual
      c.restore();
    }
    /** Sai da terra: o boneco sobe de baixo do chão em `dur` segundos (suavizado). Só desenho; a cena manda o som e a poeira. */
    riseAt(dur) { this.rise = 0; this.riseDur = dur; }
    /** Escala da arma na tela (a mesma da mão): serve para desenhá-la solta no mundo e para medir quanto dela está fora do chão. */
    armScale() { return this.scale * (this.look.scale || 1) * this.bodyB().h * WS; }
    /** A arma deste boneco solta no mundo, com o cabo em (x, y) e a ponta em `rot` (−π/2 = de pé, ponta para cima). Devolve o comprimento. */
    drawLoose(c, x, y, rot) {
      const RW = R.Weapons, art = this.equip.wArt || this.equip.cls, wt = this.equip.wTier | 0; if (!RW) return 0;
      if (this.equip.cls === 'fist') {                        // soqueira: não tem cabo; sobe a luva, com os dedos para cima
        const f = this.armScale() * 1.15; c.save(); c.translate(x, y); c.scale(this.facing * f, f); c.rotate(rot); RW.fist(c, wt, { x: 0, y: 0, kx: -1, ky: 0 }, false, null, this.equip.holy, this.equip.bone ? this.equip.ench || 'praga' : null); c.restore(); return 12 * f;
      }
      if (!RW.has(art, wt)) return 0;
      const k = this.armScale(); c.save(); c.translate(x, y); c.scale(this.facing * k, k); c.rotate(rot);
      const tip = RW.draw(c, art, wt, this, { wa: rot, glow: 0, draw: 0 }); c.restore(); return tip * k;
    }
    /** Perdeu a Cabeça (o Rei da Cova): a cabeça sai do pescoço, voa para trás, quica no chão e rola até parar. Só desenho; a regra
     *  está em king.js (estado headless). As unidades são as do boneco: 140 de altura, cabeça a ~0,915 da base. */
    loseHead() {
      if (this.headOff) return;
      const S = this._artSet(), H = this._bodyH();
      this.headOff = { x: 6, y: -((S && S.headF) || 0.915) * H, vx: -30, vy: -170, rot: 0, vr: -5.5, bounces: 0 };
    }
    _headStep(dt) {
      const h = this.headOff, r = 13, g = 520;
      h.vy += g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt;
      if (h.y >= -r) {                                       // no chão: quica duas ou três vezes e depois rola freando
        h.y = -r;
        if (Math.abs(h.vy) > 40 && h.bounces < 3) { h.vy = -h.vy * 0.38; h.vx *= 0.6; h.vr *= 0.5; h.bounces++; }
        else {                                               // rolando: termina de pé, meio tombada (ela continua mandando na luta)
          h.vy = 0; h.vx *= Math.max(0, 1 - dt * 3.2); h.vr = 0;
          h.rot += (Math.round(h.rot / 6.2832) * 6.2832 - 0.28 - h.rot) * Math.min(1, dt * 5);
        }
      }
    }
    /** A cabeça que rola: a própria cabeça do boneco (body.js, _lostHeadArt). Sem a arte carregada, a reserva: crânio liso, olhos e coroa. */
    _drawLostHead(c) {
      const h = this.headOff, k = (R.Body && R.Body.U) || 140 / 629, skin = this.look.skin || '#b4c6a2';
      c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
      if (this._lostHeadArt && this._lostHeadArt(c)) { c.restore(); return; }
      c.scale(k, k);
      c.fillStyle = skin; c.strokeStyle = R.INK || '#17121c'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, 50, 55, 0, 0, 6.283); c.fill(); c.stroke();
      c.fillStyle = '#f7e35a'; c.lineWidth = 3;
      for (const ex of [-19, 19]) { c.beginPath(); c.ellipse(ex, -6, 8, 6, 0, 0, 6.283); c.fill(); c.stroke(); }
      if (this.look.crown && R.drawBoneCrown) R.drawBoneCrown(c, 'front');
      c.restore();
    }
    _shadow(c, P) {
      // caído: a mancha estica e vai para baixo do corpo inteiro (antes ficava sozinha onde os pés estavam)
      if (this.dead && Math.abs(P.rot) > 0.2) { const q = Math.min(1, Math.abs(P.rot) / 1.5), d = P.rot > 0 ? 1 : -1; c.fillStyle = 'rgba(8,5,3,.42)'; c.beginPath(); c.ellipse(d * 66 * q, 3, 40 + 44 * q, 6.8 + 1.6 * q, 0, 0, 6.283); c.fill(); return; }
      const k = clamp(1 + P.oy / 40, 0.5, 1), S = this.shade;
      // S (a luta preenche): { dx: para que lado e quão longe a sombra cai, -1..1 em px de tela; a: força }. A sombra projetada sai dos pés
      // para o lado oposto da luz; o oval de contato embaixo dos pés encolhe um pouco, senão as duas viravam uma mancha só
      if (S && R.castShadow) {
        const d = S.dx * this.facing, len = Math.abs(d);
        if (len > 0.06) { const L = (62 + 104 * len) * k; c.save(); if (d < 0) c.scale(-1, 1); c.globalAlpha *= Math.min(1, S.a * 1.5) * (1 - len * 0.2); c.drawImage(R.castShadow(), -15, -8.5 * k, L, 19 * k); c.restore(); }
        const u = Math.min(1, len * 2), w = (40 - 11 * u) * k; c.fillStyle = 'rgba(8,5,3,.38)'; c.beginPath(); c.ellipse(0, 1, w, (6.8 - 1.2 * u) * k, 0, 0, 6.283); c.fill(); return;
      }
      c.fillStyle = 'rgba(8,5,3,.42)'; c.beginPath(); c.ellipse(0, 1, 40 * k, 6.8 * k, 0, 0, 6.283); c.fill();
    }
    // Desenho no estilo "Swords and Sandals" visto de perfil: contorno grosso, cores chapadas com uma sombra só, torso em V,
    // membros grossos e afunilados, sandálias com tiras, rosto com expressão. Cada peça de equipamento muda a silhueta.
    _body(c, P, B) {
      if (R.Body && R.Body.ready && !this.proc) return this._bodyArt(c, P, B);       // com a arte do usuário carregada, o corpo vem dela; o desenho por código fica de reserva
      const eq = this.equip, lk = this.look, o = this.origin;
      const skin = lk.skin || SKIN0[o] || '#d9a679', hair = lk.hair || '#2b1d12', tint = lk.tint || '#8a3b2e', plume = lk.plume || '#b3262c';
      const tb = clamp(eq.bodyTier, 0, 4), mt = METAL[tb], mtd = METAL_D[tb], wmt = METAL[clamp(eq.wTier, 0, 4)];
      const fe = lk.sex === 'f', sx = SEXB[fe ? 'f' : 'm'], k = B.w * sx.lm, tk = B.w * sx.tw, hipY = -(T1 + T2) * 0.96 - 4 + P.crouch * 1.1, lean = P.lean - 0.075, lc = Math.cos(lean), ls = Math.sin(lean);
      const Wp = (lx, ly) => { lx *= TS; ly *= TS; return { x: lx * lc - ly * ls, y: hipY + lx * ls + ly * lc }; };          // ponto do quadro do torso → mundo
      const mid = Wp(0, -27), nearS = Wp(6.5 * sx.sh, -24.5), farS = Wp(-7 * sx.sh, -25.5), hd = Wp(3.4, -46);
      hd.x += Math.sin(P.tilt) * 11; hd.y += (Math.cos(P.tilt) - 1) * 11;
      const ctx = { skin, hair, tint, plume, mt, mtd, k, tk, B, tb, sx, fe };
      // pernas: pés no chão, fase de caminhada
      const sp = Math.sin(P.phase), cp = Math.cos(P.phase), st = P.stance, mv = P.stride > 0 ? 1 : 0;
      const sd = P.stride * PS, ankF = { x: st * 1.6 + sp * sd, y: -5 - Math.max(0, cp) * 8 * mv }, ankB = { x: -st * 1.05 - sp * sd, y: -5 - Math.max(0, -cp) * 8 * mv };   // passada larga: perna da frente quase reta, como no rascunho
      const hw = 4.4 * B.w * sx.hip, hipB = { x: -hw, y: hipY + 2 }, hipF = { x: hw + 0.5, y: hipY + 2 };      // o topo da coxa fica escondido sob o cinto (antes aparecia uma 'bola' acima dele)
      const jB = ik(hipB.x, hipB.y, ankB.x, ankB.y, T1, T2, -1), jF = ik(hipF.x, hipF.y, ankF.x, ankF.y, T1, T2, -1);   // joelho dobra para a frente
      this._leg(c, hipB, jB, ctx, true);
      // braço de trás (com escudo, fica na frente do torso)
      let bhx = mid.x + P.bx * PS + 13, bhy = mid.y + P.by * PS - 2; const fhx = mid.x + P.fx * PS + 18, fhy = mid.y + P.fy * PS - 2;
      if (!eq.shield && eq.cls !== 'bow' && (this.state === 'idle' || this.state === 'walk' || this.state === 'hold')) { bhx = mid.x + 6 - P.stride * 0.3; bhy = mid.y + 33 + Math.sin(this.t * 2.3 + 1) * 0.9; }   // braço livre pendurado ao lado do corpo (some atrás do torso): equilíbrio, sem uma 'corcunda' escura nas costas      // mão um pouco mais à frente e acima: cotovelo dobrado, antebraço erguido
      const jBA = ik(farS.x, farS.y, bhx, bhy, L1, L2, 1);   // cotovelo dobra para baixo
      if (!eq.shield) this._arm(c, farS, jBA, ctx, true);
      this._back(c, P, ctx, Wp);
      this._torso(c, P, ctx, hipY);
      this._leg(c, hipF, jF, ctx, false);
      this._skirt(c, P, ctx, hipY);
      // pescoço e cabeça
      const nk = Wp(1.5, -29); tubeSet(c, [[nk.x, nk.y, 6.2 * k, hd.x - 1.5, hd.y + 8, 4.9 * k, shade(skin, -0.1)]]);
      if (!this.headOff) this._head(c, hd.x, hd.y, P, B, ctx);
      if (eq.shield) { this._arm(c, farS, jBA, ctx, true); this._shield(c, jBA.x + 5 + P.shield * 4, jBA.y - 1 - P.shield * 3, mt, mtd, tint, P); }
      // braço da frente + arma
      const jFA = ik(nearS.x, nearS.y, fhx, fhy, L1, L2, 1);
      this._arm(c, nearS, jFA, ctx, false);
      this._weapon(c, jFA.x, jFA.y, P, wmt, shade(wmt, -0.4), skin, bhx, bhy, mid.x, mid.y);
      this._hand(c, jFA.x, jFA.y, skin, k);
    }
    _hand(c, x, y, col, k = 1) {
      c.fillStyle = INK; c.beginPath(); c.arc(x, y, 5.5 * k, 0, 6.283); c.fill();
      const gr = c.createRadialGradient(x - 1.2, y - 1.6, 0.4, x, y, 4.6 * k); gr.addColorStop(0, shade(col, 0.2)); gr.addColorStop(1, shade(col, -0.18)); c.fillStyle = gr; c.beginPath(); c.arc(x, y, 4.2 * k, 0, 6.283); c.fill();
      c.strokeStyle = shade(col, -0.45); c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + 0.8, y - 2.6); c.lineTo(x + 1.2, y + 2.4); c.moveTo(x + 2.4, y - 1.8); c.lineTo(x + 2.6, y + 1.8); c.stroke();
    }
    _arm(c, S, J, o, far) {
      const { skin, k, mt, mtd, tint, tb } = o, eq = this.equip, col = far ? shade(skin, -0.1) : skin, kind = eq.body;
      tubeSet(c, [[S.x, S.y, 5.4 * k * LS, J.kx, J.ky, 4.3 * k * LS, col, { bl: 3.4 * k }], [J.kx, J.ky, 4.3 * k * LS, J.x, J.y, 3.4 * k * LS, col, { bl: 2.6 * k }]]);
      // músculo: linha do bíceps e do antebraço
      c.strokeStyle = shade(col, -0.4); c.lineWidth = 1.1; c.lineCap = 'round';
      const mx = (S.x + J.kx) / 2, my = (S.y + J.ky) / 2; c.beginPath(); c.moveTo(mx - 2, my - 1); c.quadraticCurveTo(mx + 2.5, my + 2.5, mx + 1, my + 5.5); c.stroke();
      if (kind === 'light' && !far) { c.fillStyle = INK; this._wrap(c, J, o, '#efe6cf'); }
      if (kind !== 'light') this._bracer(c, J, o, far);
      if (kind !== 'light' || tb >= 2) this._pauldron(c, S, o, far);
    }
    _wrap(c, J, o, col) {           // faixas de pano no antebraço (cor do herói)
      const ang = Math.atan2(J.y - J.ky, J.x - J.kx); c.save(); c.translate(J.kx * 0.35 + J.x * 0.65, J.ky * 0.35 + J.y * 0.65); c.rotate(ang);
      for (let i = 0; i < 3; i++) { c.fillStyle = INK; c.fillRect(i * 3.4 - 5.4, -4.8 * o.k, 3.4, 9.6 * o.k); c.fillStyle = i % 2 ? shade(o.tint, 0.1) : o.tint; c.fillRect(i * 3.4 - 5, -4.2 * o.k, 2.6, 8.4 * o.k); } c.restore();
    }
    _bracer(c, J, o, far) {
      const m = far ? shade(o.mt, -0.25) : o.mt, ang = Math.atan2(J.y - J.ky, J.x - J.kx); c.save(); c.translate(J.kx * 0.4 + J.x * 0.6, J.ky * 0.4 + J.y * 0.6); c.rotate(ang);
      c.fillStyle = INK; c.fillRect(-7, -5.2 * o.k, 14, 10.4 * o.k); const g = c.createLinearGradient(0, -5, 0, 5); g.addColorStop(0, shade(m, 0.3)); g.addColorStop(1, o.mtd); c.fillStyle = g; c.fillRect(-6, -4.3 * o.k, 12, 8.6 * o.k);
      c.fillStyle = shade(o.mtd, -0.2); for (const dx of [-3, 3]) { c.beginPath(); c.arc(dx, 0, 1.1, 0, 6.283); c.fill(); }
      if (o.tb >= 2) { c.fillStyle = INK; c.beginPath(); c.moveTo(-2, -4.8 * o.k); c.lineTo(0, -9 * o.k); c.lineTo(2, -4.8 * o.k); c.fill(); }   // espigão
      c.restore();
    }
    _pauldron(c, S, o, far) {
      const big = this.equip.body === 'heavy', m = far ? shade(o.mt, -0.25) : o.mt, k = o.k, rx = (big ? 11 : 8.6) * k * o.sx.sh, ry = big ? 8 : 6.4;
      c.save(); c.translate(S.x - 0.5, S.y - 0.5); c.rotate(-0.15);
      c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, rx + 1.6, ry + 1.6, 0, Math.PI, 0); c.lineTo(rx + 1.6, 3.4); c.lineTo(-rx - 1.6, 3.4); c.closePath(); c.fill();
      const g = c.createLinearGradient(0, -ry, 0, 3); g.addColorStop(0, shade(m, 0.35)); g.addColorStop(0.55, m); g.addColorStop(1, o.mtd); c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 0, rx, ry, 0, Math.PI, 0); c.lineTo(rx, 2.2); c.lineTo(-rx, 2.2); c.closePath(); c.fill();
      c.strokeStyle = o.mtd; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-rx * 0.5, -ry * 0.9); c.lineTo(-rx * 0.5, 2); c.moveTo(rx * 0.5, -ry * 0.9); c.lineTo(rx * 0.5, 2); c.stroke();
      if (this.equip.bodyTier >= 2 || big) { c.fillStyle = INK; for (const dx of [-0.5, 0.3]) { c.beginPath(); c.moveTo(dx * rx - 2.4, -ry + 1.2); c.lineTo(dx * rx - 3.4, -ry - (big ? 6 : 4.4)); c.lineTo(dx * rx + 2.4, -ry + 1.2); c.fill(); } c.fillStyle = shade(m, 0.4); for (const dx of [-0.5, 0.3]) { c.beginPath(); c.moveTo(dx * rx - 1.3, -ry + 1.2); c.lineTo(dx * rx - 2.8, -ry - (big ? 4.4 : 3)); c.lineTo(dx * rx + 1.3, -ry + 1.2); c.fill(); } }
      if (this.style === 'muralha') { c.strokeStyle = '#e6bf5a'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, rx - 1, ry - 1, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
      c.restore();
    }
    _leg(c, hip, J, o, far) {
      const { skin, k, mt, mtd, tint, tb } = o, eq = this.equip, col = far ? shade(skin, -0.1) : skin, kind = eq.body;
      tubeSet(c, [[hip.x, hip.y, 6.9 * k * LS, J.kx, J.ky, 4.8 * k * LS, col, { bl: 2.8 * k }], [J.kx, J.ky, 4.8 * k * LS, J.x, J.y, 3.2 * k * LS, col, { bl: 3.4 * k }]]);
      c.strokeStyle = shade(col, -0.4); c.lineWidth = 1.1; c.lineCap = 'round'; const tx = (hip.x + J.kx) / 2, ty = (hip.y + J.ky) / 2; c.beginPath(); c.moveTo(tx + 1, ty - 4); c.quadraticCurveTo(tx + 4, ty, tx + 1.5, ty + 4); c.stroke();
      if (kind !== 'light') {                      // coxote: couro com cintas (médio) ou placa (pesado) — a coxa não fica nua
        const f = (u, v, q) => u + (v - u) * q, ax = f(hip.x, J.kx, 0.08), ay = f(hip.y, J.ky, 0.08), bx = f(hip.x, J.kx, 0.94), by = f(hip.y, J.ky, 0.94);
        const cc = kind === 'heavy' ? (far ? shade(mt, -0.25) : mt) : (far ? '#5a3d28' : '#7b5436');
        tubeSet(c, [[ax, ay, 7.6 * k * LS, bx, by, 5.9 * k * LS, cc, { bl: 1.8 * k }]]);
        c.strokeStyle = kind === 'heavy' ? mtd : '#3a2615'; c.lineWidth = 1.3; c.lineCap = 'round';
        for (const q of [0.32, 0.62]) { const cx = f(hip.x, J.kx, q), cy = f(hip.y, J.ky, q), r = (7.0 - q * 1.3) * k, ang = Math.atan2(J.ky - hip.y, J.kx - hip.x) + Math.PI / 2; c.beginPath(); c.moveTo(cx - Math.cos(ang) * r * 0.9, cy - Math.sin(ang) * r * 0.9); c.lineTo(cx + Math.cos(ang) * r * 0.9, cy + Math.sin(ang) * r * 0.9); c.stroke(); }
      }
      if (kind !== 'light' || tb >= 3) {           // caneleira: ferro/aço por cima da perna
        const m = far ? shade(mt, -0.25) : mt, ang = Math.atan2(J.y - J.ky, J.x - J.kx); c.save(); c.translate(J.kx * 0.45 + J.x * 0.55, J.ky * 0.45 + J.y * 0.55); c.rotate(ang);
        c.fillStyle = INK; c.fillRect(-10, -5.4 * k, 20, 10.8 * k); const g = c.createLinearGradient(0, -5, 0, 5); g.addColorStop(0, shade(m, 0.3)); g.addColorStop(1, mtd); c.fillStyle = g; c.fillRect(-9.1, -4.5 * k, 18.2, 9 * k);
        c.strokeStyle = mtd; c.lineWidth = 1; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.stroke(); c.restore();
      }
      if (kind === 'heavy') {                       // joelheira
        c.fillStyle = INK; c.beginPath(); c.arc(J.kx + 3, J.ky - 1, 5.8 * k, 0, 6.283); c.fill(); c.fillStyle = far ? shade(mt, -0.25) : mt; c.beginPath(); c.arc(J.kx + 3, J.ky - 1, 4.4 * k, 0, 6.283); c.fill(); c.fillStyle = shade(mt, 0.45); c.beginPath(); c.arc(J.kx + 2, J.ky - 2.2, 1.8, 0, 6.283); c.fill();
      }
      this._foot(c, J, o, far);
    }
    _foot(c, J, o, far) {                           // sandália de gladiador: sola grossa, tiras cruzadas, dedos de fora
      const { skin, k, mt, mtd } = o, col = far ? shade(skin, -0.1) : skin, boot = this.equip.body === 'heavy', lea = far ? '#3b2a1a' : '#5a3d24';
      c.save(); c.translate(J.x, J.y);
      const sole = new Path2D(); sole.moveTo(-6.5 * k, 2.5); sole.lineTo(14.5 * k, 2.5); sole.quadraticCurveTo(17 * k, 3.6, 15.5 * k, 6); sole.lineTo(-6 * k, 6); sole.closePath();
      const foot = new Path2D(); foot.moveTo(-4.8 * k, -4.2); foot.lineTo(3 * k, -5.2); foot.quadraticCurveTo(6 * k, -1.6, 11 * k, -1.6); foot.quadraticCurveTo(16.2 * k, -0.4, 15.4 * k, 2.8); foot.lineTo(-6 * k, 2.8); foot.quadraticCurveTo(-7.4 * k, -1.5, -4.8 * k, -4.2); foot.closePath();
      c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3; c.stroke(foot); c.stroke(sole);
      c.fillStyle = boot ? (far ? shade(mtd, -0.2) : mtd) : col; c.fill(foot);
      c.fillStyle = INK; c.fill(sole); c.fillStyle = lea; c.fillRect(-5.8 * k, 3.1, 20.4 * k, 2.2);
      if (!boot) {
        c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-3 * k, 2.5); c.lineTo(4 * k, -4.5); c.moveTo(1 * k, 2.5); c.lineTo(8 * k, -2); c.moveTo(-5 * k, -3.4); c.lineTo(3 * k, -4.4); c.stroke();
        c.strokeStyle = lea; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-3 * k, 2.5); c.lineTo(4 * k, -4.5); c.moveTo(1 * k, 2.5); c.lineTo(8 * k, -2); c.moveTo(-5 * k, -3.4); c.lineTo(3 * k, -4.4); c.stroke();
        c.strokeStyle = shade(col, -0.45); c.lineWidth = 0.8; for (const dx of [11.4, 13.2]) { c.beginPath(); c.moveTo(dx * k, -0.6); c.lineTo(dx * k + 0.4, 2.4); c.stroke(); }
      } else { c.fillStyle = shade(mt, 0.2); c.fillRect(-5 * k, -3.6, 8 * k, 1.8); }
      c.restore();
    }
    /** Coisas penduradas nas costas: aljava (arco), cachecol do estilo Dança, pano de campeão. Ficam atrás do torso. */
    _back(c, P, o, Wp) {
      const b = Wp(-8.5 * o.tk, -17), sw = Math.sin(this.t * 4.2 + this.x * 0.02) * 2.2;
      // secundária pendurada nas costas (#116); o desenho do usuário faz o mesmo em render/body.js (_altArt)
      { const RW = R.Weapons, a = this.equip.alt; if (RW && a && RW.has(a.art, a.t)) { const waist = Wp(-1, -4), q = R.altPose(a, waist.x, waist.y, b.y - 9, WS, 8);
        c.save(); c.translate(q.x, q.y); c.rotate(P.lean + q.rot); c.scale(WS, WS); RW.draw(c, a.art, a.t, R.altPup(this, a), null); c.restore(); } }
      if (this.equip.cls === 'bow' || this.style === 'predador') {
        c.save(); c.translate(b.x, b.y); c.rotate(P.lean - 0.45);
        c.fillStyle = INK; c.beginPath(); c.roundRect(-5.2, -4, 10.4, 25, 3); c.fill(); c.fillStyle = '#6a4a2e'; c.beginPath(); c.roundRect(-4, -3, 8, 23, 2.4); c.fill(); c.fillStyle = shade(o.tint, 0.05); c.fillRect(-4, 4, 8, 3.4);
        for (const dx of [-2.6, 0, 2.6]) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(dx, -3); c.lineTo(dx * 1.4, -10); c.stroke(); c.strokeStyle = '#efe6cf'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(dx, -3); c.lineTo(dx * 1.4, -9.6); c.stroke(); c.fillStyle = o.plume; c.beginPath(); c.moveTo(dx * 1.4 - 2.2, -8); c.lineTo(dx * 1.4, -13.5); c.lineTo(dx * 1.4 + 2.2, -8); c.fill(); }
        c.restore();
      }
      if (this.style === 'danca') {              // cachecol: três trechos que afinam e balançam com o vento da corrida
        const n = Wp(-1, -29), pts = [[n.x, n.y], [n.x - 8, n.y + 3 + sw], [n.x - 14, n.y + 9 - sw * 0.6], [n.x - 18, n.y + 16 + sw * 1.4]];
        for (const [lw, col, w] of [[9.2, INK, 0], [6, '#7fc6ff', 1]]) for (let i = 0; i < 3; i++) { c.strokeStyle = col; c.lineWidth = lw * (1 - i * 0.22) - (w ? 0 : 0); c.lineCap = 'round'; c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke(); }
      }
      if (this.champion) { c.fillStyle = INK; const n = Wp(-6, -29); c.beginPath(); c.moveTo(n.x, n.y); c.quadraticCurveTo(n.x - 16 - sw, n.y + 16, n.x - 14 - sw, n.y + 44); c.lineTo(n.x - 2, n.y + 40); c.quadraticCurveTo(n.x - 4, n.y + 20, n.x + 4, n.y + 2); c.fill();
        c.fillStyle = '#8a1f28'; c.beginPath(); c.moveTo(n.x, n.y + 1); c.quadraticCurveTo(n.x - 14 - sw, n.y + 16, n.x - 12.4 - sw, n.y + 41); c.lineTo(n.x - 3.4, n.y + 38); c.quadraticCurveTo(n.x - 5, n.y + 20, n.x + 2.6, n.y + 3); c.fill(); }
    }
    _torso(c, P, o, hipY) {
      const eq = this.equip, { skin, tint, mt, mtd, tk: k, tb, fe } = o, kind = eq.body;
      c.save(); c.translate(0, hipY); c.rotate(P.lean - 0.075); c.scale(TS, TS);
      // silhueta em V: costas largas, peito saliente, cintura fina
      const path = new Path2D();
      if (fe) {                                             // feminino: ombro estreito, busto, cintura fina e quadril largo
        path.moveTo(-10.4 * k, 5); path.bezierCurveTo(-8.6 * k, -3, -12.4 * k, -14, -11.4 * k, -24.5); path.quadraticCurveTo(-8 * k, -29.5, -3, -31);
        path.lineTo(5, -31); path.quadraticCurveTo(10 * k, -29.5, 13.4 * k, -23); path.quadraticCurveTo(19.6 * k, -19, 15.4 * k, -11.6); path.quadraticCurveTo(9.6 * k, -9.4, 8.4 * k, -3.6); path.quadraticCurveTo(9 * k, 1.4, 11.2 * k, 5); path.closePath();
      } else {
        path.moveTo(-8.5 * k, 4); path.bezierCurveTo(-12.5 * k, -4, -15.5 * k, -16, -12.5 * k, -24.5); path.quadraticCurveTo(-8 * k, -29.5, -3, -31);
        path.lineTo(5, -31); path.quadraticCurveTo(10.6 * k, -29, 15.4 * k, -20.5); path.quadraticCurveTo(17.4 * k, -14, 12 * k, -10.4); path.quadraticCurveTo(9.4 * k, -5, 9 * k, 4); path.closePath();
      }
      c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(path);
      const g = c.createLinearGradient(-12 * k, -20, 14 * k, 0); g.addColorStop(0, shade(skin, -0.34)); g.addColorStop(0.42, skin); g.addColorStop(0.8, shade(skin, 0.1)); g.addColorStop(1, shade(skin, -0.1));
      c.fillStyle = g; c.fill(path);
      c.save(); c.clip(path);
      if (kind === 'light') {                             // peito nu: peitoral, abdômen e uma correia de couro
        c.strokeStyle = shade(skin, -0.5); c.lineWidth = 2; c.lineCap = 'round';
        if (fe) {                                         // abdômen suave + faixa de busto (strophium) na cor do herói
          c.lineWidth = 1.4; c.beginPath(); c.moveTo(4.6 * k, -9); c.lineTo(4.8 * k, 3); c.stroke(); c.beginPath(); c.moveTo(1.6 * k, -4); c.quadraticCurveTo(5 * k, -3, 8.4 * k, -4.4); c.stroke();
          const bandPath = () => { c.beginPath(); c.moveTo(-13 * k, -25.6); c.quadraticCurveTo(0, -27.4, 12 * k, -25); c.lineTo(22 * k, -14.6); c.quadraticCurveTo(10 * k, -10.6, -13 * k, -14.4); c.closePath(); };
          bandPath(); c.fillStyle = INK; c.fill(); c.lineWidth = 3.2; c.strokeStyle = INK; c.stroke();
          const bg2 = c.createLinearGradient(0, -26, 0, -13); bg2.addColorStop(0, shade(tint, 0.2)); bg2.addColorStop(1, shade(tint, -0.3)); bandPath(); c.fillStyle = bg2; c.fill();
          c.strokeStyle = shade(tint, -0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(-9 * k, -22.4); c.lineTo(13 * k, -19.4); c.stroke();
        } else {
        c.beginPath(); c.moveTo(16 * k, -18.5); c.quadraticCurveTo(9 * k, -9.5, -1, -15); c.stroke();                // sob o peitoral
        c.beginPath(); c.moveTo(2, -27); c.quadraticCurveTo(6.4, -20, 3.4, -13); c.stroke();                          // esterno
        c.lineWidth = 1.7; for (const y of [-10, -5, 0]) { c.beginPath(); c.moveTo(2.4 * k, y); c.quadraticCurveTo(7 * k, y + 1, 10.6 * k, y - 0.6); c.stroke(); } c.beginPath(); c.moveTo(4.6 * k, -13); c.lineTo(4.8 * k, 3); c.stroke();   // abdômen
        }
        c.fillStyle = shade(skin, 0.26); c.beginPath(); c.ellipse(10 * k, -21, 5, 3, -0.45, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(-8 * k, -22, 3.4, 5, 0.3, 0, 6.283); c.fill();   // brilho do peitoral e do dorso
        c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-11 * k, -26); c.lineTo(10.4 * k, 1); c.stroke(); c.strokeStyle = '#5a3d24'; c.lineWidth = 3.6; c.beginPath(); c.moveTo(-11 * k, -26); c.lineTo(10.4 * k, 1); c.stroke();
        c.fillStyle = tb >= 2 ? mt : shade(tint, 0.1); c.beginPath(); c.arc(2.4, -13, 2.6, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke();
      } else if (kind === 'medium') {                     // couraça de couro com placas e rebites
        const lg = c.createLinearGradient(-12 * k, 0, 14 * k, 0); lg.addColorStop(0, '#4e3320'); lg.addColorStop(0.5, '#7b5436'); lg.addColorStop(1, '#8c6340'); c.fillStyle = lg; c.fillRect(-16 * k, -31, 34 * k, 33);
        c.strokeStyle = '#3a2615'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-14 * k, -22 + i * 6.6); c.quadraticCurveTo(0, -20 + i * 6.6, 16 * k, -22.6 + i * 6.6); c.stroke(); }
        c.fillStyle = mt; c.fillRect(-14 * k, -4.6, 31 * k, 3.6); c.fillStyle = shade(mt, 0.4); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-10 * k + i * 5.6 * k, -2.8, 1, 0, 6.283); c.fill(); }
        c.fillStyle = mt; c.beginPath(); c.arc(8 * k, -17, 2.2, 0, 6.283); c.arc(8 * k, -11, 2.2, 0, 6.283); c.fill();
        c.fillStyle = shade(tint, -0.1); c.fillRect(-14 * k, -31, 34 * k, 3.4);
      } else {                                            // couraça de placas: peitoral polido com crista central e rebites
        const mg = c.createLinearGradient(-12 * k, -26, 14 * k, 0); mg.addColorStop(0, shade(mt, -0.25)); mg.addColorStop(0.35, shade(mt, 0.35)); mg.addColorStop(0.6, mt); mg.addColorStop(1, mtd); c.fillStyle = mg; c.fillRect(-16 * k, -31, 34 * k, 34);
        c.strokeStyle = mtd; c.lineWidth = 1.3; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-14 * k, -9 + i * 4.4); c.lineTo(16 * k, -9.8 + i * 4.4); c.stroke(); }
        c.beginPath(); c.moveTo(3, -29); c.quadraticCurveTo(7, -18, 4.6, -10); c.stroke();
        c.fillStyle = shade(mt, 0.55); for (const [x, y] of [[-8, -24], [-8, -16], [11, -22], [10, -15]]) { c.beginPath(); c.arc(x * k, y, 1.3, 0, 6.283); c.fill(); }
        c.fillStyle = shade(tint, 0.0); c.fillRect(-16 * k, -31, 34 * k, 3);
      }
      c.restore();
      if (this.champion) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-11 * k, -25); c.quadraticCurveTo(0, -29, 5, -30); c.stroke(); }
      c.restore();
    }
    /** Cinto e saiote de tiras: desenhados DEPOIS das pernas, senão a coxa nua aparecia por cima do pano, como se estivesse fora do corpo. */
    _skirt(c, P, o, hipY) {
      const eq = this.equip, { tint, mt, mtd, tk: k0, tb, sx } = o, kind = eq.body, k = k0 * sx.hip;
      c.save(); c.translate(0, hipY); c.rotate(P.lean - 0.075); c.scale(TS, TS);
      // cinto e saiote de tiras (pteryges) na cor do herói; metal nas armaduras pesadas
      c.fillStyle = INK; c.fillRect(-11 * k, -3.2, 22.4 * k, 8.4); const bg = c.createLinearGradient(0, -2, 0, 4); bg.addColorStop(0, '#6a4a2e'); bg.addColorStop(1, '#3a2615'); c.fillStyle = bg; c.fillRect(-10 * k, -2.2, 20.4 * k, 6.4);
      c.fillStyle = tb >= 1 || kind !== 'light' ? mt : '#c9a24a'; c.beginPath(); c.roundRect(2.4, -2.6, 6.6, 7, 1.6); c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
      c.save(); c.translate(0, 4); c.rotate(-P.lean * 0.75 + Math.sin(this.t * 3 + this.x * 0.03) * 0.04);
      const n = 5, wd = (17 * k) / n;
      for (let i = 0; i < n; i++) {
        const sx = -8.5 * k + i * wd, len = 10.5 + (i === 2 ? 2 : 0) - Math.abs(i - 2) * 1.2 + (kind === 'heavy' ? 1 : 0), sway = Math.sin(this.t * 3 + i) * 0.7;
        c.fillStyle = INK; c.beginPath(); c.moveTo(sx - 0.6, -0.4); c.lineTo(sx + wd + 0.6, -0.4); c.lineTo(sx + wd - 0.4 + sway, len + 1.4); c.quadraticCurveTo(sx + wd / 2 + sway, len + 3.4, sx + 0.4 + sway, len + 1.4); c.closePath(); c.fill();
        const tg = c.createLinearGradient(0, 0, 0, len); const base = kind === 'heavy' ? mt : tint; tg.addColorStop(0, shade(base, 0.12)); tg.addColorStop(1, shade(base, -0.36)); c.fillStyle = tg;
        c.beginPath(); c.moveTo(sx + 0.3, 0); c.lineTo(sx + wd - 0.3, 0); c.lineTo(sx + wd - 0.9 + sway, len); c.quadraticCurveTo(sx + wd / 2 + sway, len + 2, sx + 0.9 + sway, len); c.closePath(); c.fill();
        c.fillStyle = kind === 'heavy' ? mtd : mt; c.beginPath(); c.arc(sx + wd / 2, 2.6, 1, 0, 6.283); c.fill();
      }
      c.restore();
      c.restore();
    }
    _head(c, x, y, P, B, o) {
      const { skin, hair, plume, mt, mtd } = o, org = this.origin, eq = this.equip, lk = this.look, hs = R.hairBase(lk.hairStyle), bd = R.beardBase(lk.beard), s = B.head * 1.2, fe = !!o.fe;
      const skinD = shade(skin, -0.3), skinL = shade(skin, 0.16), helm = eq.head >= 0, ht = clamp(eq.head, 0, 4);
      const angry = this.state === 'swing' || this.state === 'charge' || this.state === 'guard' || org === 'orc', hurt = this.state === 'hurt' || this.state === 'stun', dead = this.state === 'dead' || this.dead, shout = this.state === 'victory' || (this.state === 'swing' && this.swing && this.swing.heavy);
      c.save(); c.translate(x, y); c.rotate(P.lean * 0.5 + P.tilt); c.scale(s, s);
      const sw = Math.sin(this.t * 3.2) * 1.4 + P.lean * -6;
      // ---- cabelo por trás do rosto ----
      if (!helm || hs === 2 || hs === 3) {
        if (hs === 2) { hairShape(c, hair, [[-5, -9], [-14, -4], [-17 + sw, 8], [-16 + sw * 1.4, 22], [-9 + sw, 24], [-4, 10]], true); }
        if (hs === 3) { c.strokeStyle = INK; c.lineWidth = 8.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-9, -3); c.bezierCurveTo(-18, -4, -22 + sw, 4, -23 + sw * 1.6, 14); c.stroke(); c.strokeStyle = hair; c.lineWidth = 5.4; c.beginPath(); c.moveTo(-9, -3); c.bezierCurveTo(-18, -4, -22 + sw, 4, -23 + sw * 1.6, 14); c.stroke(); c.strokeStyle = shade(hair, 0.25); c.lineWidth = 1; c.beginPath(); c.moveTo(-10, -4); c.bezierCurveTo(-18, -5, -21 + sw, 3, -22 + sw * 1.6, 12); c.stroke(); }
      }
      // ---- orelha ----
      const ear = () => {
        if (org === 'elfo') { c.fillStyle = INK; c.beginPath(); c.moveTo(-3.6, -3.6); c.lineTo(-19, -10.5); c.lineTo(-4.4, 3.4); c.closePath(); c.fill(); c.fillStyle = skin; c.beginPath(); c.moveTo(-3.8, -2.4); c.lineTo(-16.6, -9.2); c.lineTo(-4.6, 2.2); c.closePath(); c.fill(); c.strokeStyle = skinD; c.lineWidth = 1; c.beginPath(); c.moveTo(-5, -1.4); c.lineTo(-13, -7); c.stroke(); }
        else if (org === 'orc') { c.fillStyle = INK; c.beginPath(); c.moveTo(-3, -4); c.lineTo(-11.5, -9); c.lineTo(-8, 1); c.lineTo(-4, 4); c.closePath(); c.fill(); c.fillStyle = skin; c.beginPath(); c.moveTo(-3.4, -3); c.lineTo(-9.6, -7); c.lineTo(-6.8, 0.6); c.lineTo(-4.2, 2.6); c.closePath(); c.fill(); c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(-6.6, 3.4, 1.6, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke(); }
        else { c.fillStyle = INK; c.beginPath(); c.ellipse(-3.4, 1.6, 3.4, 4.6, 0.12, 0, 6.283); c.fill(); c.fillStyle = skin; c.beginPath(); c.ellipse(-3.2, 1.6, 2.4, 3.6, 0.12, 0, 6.283); c.fill(); c.strokeStyle = skinD; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-3.8, -0.2); c.quadraticCurveTo(-2.6, 1.6, -3.6, 3.4); c.stroke(); }
      };
      // ---- crânio + rosto (contorno primeiro, depois o preenchimento: o traço fica contínuo) ----
      const F0 = FACE[org] || FACE.humano, F = fe ? F0.map(([fx, fy], i) => (i >= 5 ? [fx * 0.92, fy - 0.5] : [fx, fy])) : F0, face = new Path2D(); face.moveTo(F[0][0], F[0][1]); for (let i = 1; i < F.length; i++) face.lineTo(F[i][0], F[i][1]); face.closePath();
      const skull = new Path2D(); skull.ellipse(-1.4, -1.6, 10.4, 10.8, 0, 0, 6.283);
      c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.6; c.stroke(skull); c.stroke(face);
      const hg = c.createRadialGradient(-2, -5, 2, 2, 1, 16); hg.addColorStop(0, skinL); hg.addColorStop(0.65, skin); hg.addColorStop(1, shade(skin, -0.18)); c.fillStyle = hg; c.fill(skull); c.fill(face);
      ear();
      // bochecha e linha do maxilar
      c.strokeStyle = shade(skin, -0.32); c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(F[F.length - 2][0] - 1, F[F.length - 2][1] - 3.6); c.quadraticCurveTo(F[F.length - 3][0] - 5, F[F.length - 3][1] + 0.4, -2.4, 6.6); c.stroke();
      if (org === 'orc') { c.strokeStyle = shade(skin, -0.45); c.lineWidth = 1.2; c.beginPath(); c.moveTo(4.6, -6.6); c.lineTo(5.6, -0.4); c.stroke(); }          // cicatriz
      // ---- olho, sobrancelha, nariz, boca ----
      const ex = org === 'elfo' ? 5.6 : 6, ey = -1.7;
      if (dead) { c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(ex - 2.4, ey - 2.2); c.lineTo(ex + 2.4, ey + 2.2); c.moveTo(ex + 2.4, ey - 2.2); c.lineTo(ex - 2.4, ey + 2.2); c.stroke(); }
      else if (hurt || this.blink > 0) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(ex - 3, ey + 0.6); c.quadraticCurveTo(ex, ey - 1.2 + (hurt ? 1.8 : 0), ex + 3.4, ey + 0.6); c.stroke(); }
      else {
        const erx = org === 'elfo' ? 4.9 : 4.5, ery = angry ? 3.1 : 3.6, rot = angry ? 0.18 : 0.08;
        c.fillStyle = INK; c.beginPath(); c.ellipse(ex, ey, erx + 0.9, ery + 0.9, rot, 0, 6.283); c.fill();
        c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(ex, ey, erx, ery, rot, 0, 6.283); c.fill();
        c.fillStyle = org === 'elfo' ? '#2f8f6a' : org === 'orc' ? '#b8321f' : fe ? '#3f6f8f' : '#3a2a1c'; c.beginPath(); c.arc(ex + 1.5, ey + 0.2, 2.3, 0, 6.283); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(ex + 1.9, ey + 0.2, 1.3, 0, 6.283); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + 1, ey - 0.9, 0.8, 0, 6.283); c.fill();
        if (fe) { c.strokeStyle = INK; c.lineWidth = 1.3; c.lineCap = 'round'; for (const [dx, dy] of [[-6.8, -3.6], [-7.2, -1.6]]) { c.beginPath(); c.moveTo(ex - 4, ey - 1.2 + (dy + 3.6) * 0.5); c.lineTo(ex + dx + 1, ey + dy); c.stroke(); } }          // cílios
      }
      const bw = org === 'orc' ? 3.4 : org === 'anao' ? 3.2 : fe ? 2 : 2.8; c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = bw;
      const inner = angry ? 3.4 : hurt ? -1.2 : 1.8, outer = angry ? -1.8 : -0.8 - (hurt ? -2.6 : 0); c.beginPath(); c.moveTo(ex - 5.2, ey - 4 + inner); c.lineTo(ex + 4.4, ey - 4 + outer); c.stroke();
      c.strokeStyle = shade(skin, -0.45); c.lineWidth = 1.2; c.beginPath(); const nt = F[3]; c.moveTo(nt[0] - 2.6, nt[1] + 1.6); c.quadraticCurveTo(nt[0] - 1, nt[1] + 2.6, nt[0] - 3.2, nt[1] + 2.4); c.stroke();
      const my = org === 'orc' ? 6.2 : 5.4; c.strokeStyle = INK; c.lineWidth = 1.7;
      if (shout) { c.fillStyle = '#5a1710'; c.beginPath(); c.ellipse(8.4, my + 1.6, 3, 3.1, 0, 0, 6.283); c.fill(); c.stroke(); c.fillStyle = '#f4ecd6'; c.fillRect(6.4, my - 1.2, 4.2, 1.3); }
      else if (hurt) { c.beginPath(); c.moveTo(6.4, my + 1.4); c.quadraticCurveTo(8.6, my - 1.2, 10.6, my + 1.2); c.stroke(); }
      else if (angry) { c.beginPath(); c.moveTo(6.4, my + 0.6); c.quadraticCurveTo(8.8, my + 1.8, 10.6, my + 0.4); c.stroke(); }
      else { if (fe) { c.strokeStyle = '#8c3a36'; c.lineWidth = 2.2; } c.beginPath(); c.moveTo(6.6, my); c.quadraticCurveTo(8.8, my + 0.9, 10.4, my - 0.2); c.stroke(); }
      if (org === 'orc') { c.fillStyle = '#f6efd8'; c.strokeStyle = INK; c.lineWidth = 1; for (const [dx, h] of [[7.2, 6.8], [10.8, 7.6]]) { c.beginPath(); c.moveTo(dx - 1.5, my + 1.2); c.lineTo(dx + 0.3, my - h * 0.55); c.lineTo(dx + 1.6, my + 1.2); c.closePath(); c.fill(); c.stroke(); } }   // presas
      // ---- barba ----
      if (!fe && (bd > 0 || org === 'anao')) this._beard(c, hair, org === 'anao' ? Math.max(bd, 1) + (bd === 0 ? 1 : 0) : bd, F, org, sw);
      // ---- cabelo na frente / capacete ----
      if (!helm) this._hair(c, hair, hs, org, sw, plume);
      else this._helm(c, ht, o, P, org, sw);
      c.restore();
    }
    _beard(c, hair, kind, F, org, sw) {
      const long = org === 'anao' && kind >= 2, ln = long ? 20 : kind >= 2 ? 10 : 6, d = shade(hair, -0.3);
      const p = new Path2D(); p.moveTo(-3, 3.6); p.quadraticCurveTo(2, 9, 8.6, 6.8); p.lineTo(11.4, 6.2); p.quadraticCurveTo(12.6, 10 + ln * 0.3, 8 + (long ? 1.5 : 0), 12 + ln); p.quadraticCurveTo(2 + sw * 0.1, 13 + ln + (long ? 3 : 0), -1, 7 + ln * 0.2); p.quadraticCurveTo(-3.6, 5.4, -3, 3.6);
      if (kind === 1 && !long) { const g = new Path2D(); g.moveTo(8.4, 6.6); g.lineTo(11.2, 6.4); g.quadraticCurveTo(12.4, 12, 7.6, 15); g.quadraticCurveTo(5.8, 11, 8.4, 6.6); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3; c.stroke(g); c.fillStyle = hair; c.fill(g); return; }
      c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(p); const bg = c.createLinearGradient(0, 4, 0, 14 + ln); bg.addColorStop(0, hair); bg.addColorStop(1, d); c.fillStyle = bg; c.fill(p);
      c.strokeStyle = d; c.lineWidth = 0.9; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(1 + i * 3.4, 6.5); c.quadraticCurveTo(2.6 + i * 3.2, 9 + ln * 0.5, 2.2 + i * 3.4, 11 + ln * 0.8); c.stroke(); }
      if (long) { c.fillStyle = INK; c.fillRect(2.4, 17.4, 8.4, 3.6); c.fillStyle = '#e6bf5a'; c.fillRect(3.2, 18.1, 6.8, 2.2); }
    }
    _hair(c, hair, hs, org, sw, plume) {
      const d = shade(hair, -0.3), l = shade(hair, 0.28); c.lineJoin = 'round';
      const fill = (pts, line = true) => hairShape(c, hair, pts, line);
      if (hs === 4) { c.fillStyle = plume; c.fillRect(-11, -8.6, 21, 2.6); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(-11, -8.6, 21, 2.6); return; }       // careca: só uma faixa na cor do herói
      if (hs === 1) { for (let i = 0; i < 6; i++) { const bx = 7 - i * 3.4, tx = bx - 3.5 - i * 0.5 + sw * 0.06 * i, ty = -22 - (i === 2 || i === 3 ? 3.4 : 0); c.fillStyle = INK; c.beginPath(); c.moveTo(bx + 3, -10.6 + i * 0.4); c.lineTo(tx, ty - 1.6); c.lineTo(bx - 3.4, -10 + i * 0.5); c.closePath(); c.fill(); c.fillStyle = i % 2 ? hair : l; c.beginPath(); c.moveTo(bx + 2, -10.4 + i * 0.4); c.lineTo(tx, ty); c.lineTo(bx - 2.4, -10 + i * 0.5); c.closePath(); c.fill(); }
        c.fillStyle = d; c.beginPath(); c.ellipse(-1, -10, 9, 2.4, -0.12, Math.PI, 0); c.fill(); return; }
      if (hs === 5) { const tips = [[9, -19], [4, -26], [-2, -22], [-9, -24], [-14, -15], [-15, -8]]; c.fillStyle = INK; c.beginPath(); c.moveTo(9.6, -6); tips.forEach(([x, y], i) => { const px = i ? tips[i - 1][0] : 9, py = i ? tips[i - 1][1] : -6; c.lineTo((px + x) / 2 + 1.6, (py + y) / 2 + 3); c.lineTo(x + Math.sin(this.t * 7 + i) * 0.9, y - 1.4 - (i % 2) * 2.2 - Math.sin(this.t * 6 + i * 1.7) * 1.2); }); c.lineTo(-12, 2); c.lineTo(-5, -2); c.closePath(); c.fill();
        c.fillStyle = hair; c.beginPath(); c.moveTo(8.8, -6.4); tips.forEach(([x, y], i) => { const px = i ? tips[i - 1][0] : 9, py = i ? tips[i - 1][1] : -6; c.lineTo((px + x) / 2 + 1.2, (py + y) / 2 + 3.2); c.lineTo(x + Math.sin(this.t * 7 + i) * 0.9, y + 0.2 - (i % 2) * 2.2 - Math.sin(this.t * 6 + i * 1.7) * 1.2); }); c.lineTo(-11, 1.4); c.lineTo(-5, -2.6); c.closePath(); c.fill();
        c.fillStyle = l; c.beginPath(); c.moveTo(4, -9); c.lineTo(2, -18); c.lineTo(-3, -9); c.fill(); return; }
      // curto / longo / rabo: calota de cabelo + franja
      fill([[10.2, -5.6], [9, -10.4], [3, -13.6], [-4, -13.2], [-10.4, -8.6], [-12, -1], [-9.6, 5.4], [-6.2, 2], [-4.6, -4.6], [0, -8.2], [5, -7.4]]);
      c.strokeStyle = l; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, -11.6); c.quadraticCurveTo(1, -13.4, 6.4, -10); c.stroke();
    }
    _helm(c, t, o, P, org, sw) {
      const m = METAL[t], md = METAL_D[t], plume = o.plume, L = t === 4 ? '#e6bf5a' : m;
      const outline = (fn) => { c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.4; fn(); c.stroke(); };
      const dome = new Path2D(); dome.moveTo(10.2, -5.4); dome.bezierCurveTo(9.4, -13.6, 1, -15.4, -5.4, -14.4); dome.bezierCurveTo(-12, -12.6, -13, -4, -11.2, 3.4); dome.lineTo(-6.8, 1.6); dome.lineTo(-5.4, -5.2); dome.closePath();
      if (t === 0) {                      // capuz de couro com faixa na cor do herói
        c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(dome); const lg = c.createLinearGradient(0, -14, 0, 3); lg.addColorStop(0, '#9a6e44'); lg.addColorStop(1, '#5a3d24'); c.fillStyle = lg; c.fill(dome);
        c.fillStyle = plume; c.fillRect(-11, -8.6, 21.4, 3.2); c.strokeStyle = INK; c.lineWidth = 0.9; c.strokeRect(-11, -8.6, 21.4, 3.2);
        c.strokeStyle = '#3a2615'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-3, -14); c.lineTo(-4, -3); c.stroke();
      } else {
        outline(() => c.stroke(dome)); const g = c.createLinearGradient(-8, -15, 8, 2); g.addColorStop(0, shade(L, 0.4)); g.addColorStop(0.5, L); g.addColorStop(1, md); c.fillStyle = g; c.fill(dome);
        c.strokeStyle = md; c.lineWidth = 1.4; c.beginPath(); c.moveTo(9.6, -6.4); c.lineTo(-10.6, -4.6); c.stroke();                       // aba da testa
        // protetor de bochecha e nasal
        const ck = new Path2D(); ck.moveTo(-5, 1.6); ck.lineTo(3.4, 2.2); ck.lineTo(3, 7); ck.quadraticCurveTo(0.4, 10.2, -3.6, 8.6); ck.closePath();
        if (t >= 1) { c.strokeStyle = INK; c.lineWidth = 3; c.stroke(ck); c.fillStyle = shade(L, -0.05); c.fill(ck); c.fillStyle = shade(L, 0.5); c.beginPath(); c.arc(-0.6, 5, 1, 0, 6.283); c.fill(); }
        if (t >= 3) { c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-10.6, -4.6); c.lineTo(-11, 3.4); c.stroke(); c.strokeStyle = L; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-10.6, -4.6); c.lineTo(-11, 3.4); c.stroke(); }   // nuqueira
        // crista (pluma) na cor do herói: a peça que mais aparece de longe
        const hgt = t === 1 ? 5 : t === 2 ? 11 : t === 3 ? 13 : 17;
        c.fillStyle = INK; c.beginPath(); c.moveTo(9, -8.4); c.bezierCurveTo(7, -14 - hgt, -3, -15 - hgt, -12 + sw * 0.2, -9 - hgt * 0.35 + sw * 0.15); c.lineTo(-11 + sw * 0.2, -3.6); c.bezierCurveTo(-4, -10, 4, -11, 9, -8.4); c.fill();
        const pg = c.createLinearGradient(0, -15 - hgt, 0, -8); pg.addColorStop(0, shade(plume, 0.3)); pg.addColorStop(1, shade(plume, -0.25)); c.fillStyle = pg;
        c.beginPath(); c.moveTo(8, -9.2); c.bezierCurveTo(6, -13.6 - hgt, -2.6, -14.2 - hgt, -11 + sw * 0.2, -8.6 - hgt * 0.35 + sw * 0.15); c.lineTo(-10.2 + sw * 0.2, -4.4); c.bezierCurveTo(-4, -10.6, 4, -11.4, 8, -9.2); c.fill();
        c.strokeStyle = shade(plume, -0.4); c.lineWidth = 0.9; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(5 - i * 4, -10.6); c.lineTo(3.4 - i * 4.4 + sw * 0.1, -12.4 - hgt * (0.55 - i * 0.08)); c.stroke(); }
        if (t === 4) { c.fillStyle = INK; for (const x of [-6, -1, 4]) { c.beginPath(); c.moveTo(x - 2.4, -12.6); c.lineTo(x, -19); c.lineTo(x + 2.4, -12.6); c.fill(); } c.fillStyle = '#ffe9a0'; for (const x of [-6, -1, 4]) { c.beginPath(); c.moveTo(x - 1.3, -12.8); c.lineTo(x, -17.4); c.lineTo(x + 1.3, -12.8); c.fill(); } }
      }
    }
    _shield(c, x, y, mt, mtd, tint, P) {
      const r = 19, tier = this.equip.shieldTier || 0, m = METAL[clamp(tier, 0, 4)], d = METAL_D[clamp(tier, 0, 4)];
      c.save(); c.translate(x, y);
      c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, r * 0.62 + 1.8, r + 1.8, 0, 0, 6.283); c.fill();
      const gr = c.createLinearGradient(-r * 0.6, -r, r * 0.6, r); gr.addColorStop(0, shade(tint, 0.2)); gr.addColorStop(1, shade(tint, -0.35)); c.fillStyle = gr; c.beginPath(); c.ellipse(0, 0, r * 0.62, r, 0, 0, 6.283); c.fill();
      c.strokeStyle = m; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, 0, r * 0.62 - 1.2, r - 1.2, 0, 0, 6.283); c.stroke();
      c.fillStyle = m; c.beginPath(); c.arc(0, 0, 3.8, 0, 6.283); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(0.6, 0.6, 2, 0, 6.283); c.fill();
      c.restore();
    }
    _weapon(c, hx, hy, P, wm, wd, skin, bhx, bhy, shX, shY) {
      if (this.gunInHand()) return this._pistol(c, hx, hy, P);
      if (this.unarmed) { this._auraW = null; this._tipLocal = { x: hx, y: hy }; this._handLocal = { x: hx, y: hy }; return; }   // a arma ainda não chegou à mão (drawLoose)
      // O arco é desenhado com a empunhadura à frente da origem: a origem recua essa distância, para o punho fechar nela. Antes o arco
      // ficava 12 unidades à frente da mão, solto no ar (body.js estica a mão o mesmo tanto, então o arco fica no lugar de sempre).
      const cls = this.equip.cls, grip = R.Weapons ? R.Weapons.gripX(this.equip.wArt || cls, this.equip.wTier | 0) * WS : 0, handX = hx; hx -= grip;
      c.save(); c.translate(hx, hy); c.rotate(P.wa); c.scale(WS, WS);
      const blade = (len, wid, tipPt) => { c.fillStyle = INK; c.beginPath(); c.moveTo(-3, -wid - 1.4); c.lineTo(len + 2, 0); c.lineTo(-3, wid + 1.4); c.closePath(); c.fill(); const gr = c.createLinearGradient(0, -wid, 0, wid); gr.addColorStop(0, shade(wm, 0.35)); gr.addColorStop(0.5, wm); gr.addColorStop(1, wd); c.fillStyle = gr; c.beginPath(); c.moveTo(0, -wid); c.lineTo(len - (tipPt ? 0 : 3), -wid * (tipPt ? 0.35 : 0.8)); c.lineTo(len + 0.5, 0); c.lineTo(len - (tipPt ? 0 : 3), wid * (tipPt ? 0.35 : 0.8)); c.lineTo(0, wid); c.closePath(); c.fill(); };
      let tipX = 0;
      // as 40 armas desenhadas uma a uma (src/render/weapons.js); o desenho simples abaixo fica de reserva (e para os punhos do boneco por código)
      const RW = R.Weapons, wt = this.equip.wTier | 0;
      const art = this.equip.wArt || cls;                 // peça única com desenho próprio (o Arco do Sopro é arco nas regras, não no desenho)
      // a aura sai do desenho da peça: halo atrás, energia em volta pelo contorno (src/render/weapons.js)
      const E = this.equip.ench && AoB.Data.enchants && AoB.Data.enchants[this.equip.ench];
      const A = E && RW && RW.aura ? RW.aura(art, wt, E.glow, this.equip.bone ? this.equip.ench : null) : null;
      this._auraW = A ? { pts: A.pts, x: hx, y: hy, a: A.bow ? -0.02 : P.wa, k: WS } : null;
      if (A) RW.auraBack(c, A, this.t, P.wa);
      if (RW && RW.has(art, wt)) tipX = RW.draw(c, art, wt, this, P);
      else if (cls === 'sword') { blade(40, 2.6, true); c.fillStyle = INK; c.fillRect(-2, -6, 5, 12); c.fillStyle = '#c9a24a'; c.fillRect(-1, -5, 3, 10); c.fillStyle = '#4a3320'; c.fillRect(-9, -1.6, 8, 3.2); tipX = 42; }
      else if (cls === 'dagger') { blade(21, 2.2, true); c.fillStyle = INK; c.fillRect(-1, -4.4, 4, 8.8); c.fillStyle = '#c9a24a'; c.fillRect(0, -3.6, 2.2, 7.2); c.fillStyle = '#4a3320'; c.fillRect(-7, -1.5, 6, 3); tipX = 23; }
      else if (cls === 'axe' || cls === 'hammer') {
        c.fillStyle = INK; c.fillRect(-9, -2.8, 44, 5.6); c.fillStyle = '#6a4a2e'; c.fillRect(-8, -1.8, 42, 3.6);
        if (cls === 'axe') { c.fillStyle = INK; c.beginPath(); c.moveTo(24, -1); c.quadraticCurveTo(30, -17, 42, -12); c.quadraticCurveTo(38, -2, 42, 10); c.quadraticCurveTo(30, 12, 24, 1); c.fill(); const gr = c.createLinearGradient(24, -12, 42, 10); gr.addColorStop(0, shade(wm, 0.3)); gr.addColorStop(1, wd); c.fillStyle = gr; c.beginPath(); c.moveTo(25, -1); c.quadraticCurveTo(30, -14, 40, -10.5); c.quadraticCurveTo(36.5, -1.5, 40, 8); c.quadraticCurveTo(30, 10, 25, 1); c.fill(); tipX = 40; }
        else { c.fillStyle = INK; c.fillRect(25, -10.5, 17, 21); const gr = c.createLinearGradient(25, -9, 42, 9); gr.addColorStop(0, shade(wm, 0.3)); gr.addColorStop(1, wd); c.fillStyle = gr; c.fillRect(26.2, -9.3, 14.6, 18.6); c.fillStyle = shade(wm, 0.4); c.fillRect(26.2, -9.3, 14.6, 3); tipX = 41; }
      }
      else if (cls === 'spear') { c.fillStyle = INK; c.fillRect(-16, -2.5, 66, 5); c.fillStyle = '#7a5530'; c.fillRect(-15, -1.5, 64, 3); blade(18, 4.4, true); c.save(); c.translate(48, 0); c.restore(); tipX = 66; }
      else if (cls === 'staff') { c.fillStyle = INK; c.fillRect(-14, -2.6, 58, 5.2); c.fillStyle = '#5f4528'; c.fillRect(-13, -1.6, 56, 3.2); const pulse = 0.7 + Math.sin(this.t * 4) * 0.2 + P.glow * 0.5; c.fillStyle = INK; c.beginPath(); c.arc(48, 0, 7.4, 0, 6.283); c.fill(); const gr = c.createRadialGradient(47, -1.5, 1, 48, 0, 6.2); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(0.5, '#8fd0ff'); gr.addColorStop(1, '#3a76c8'); c.fillStyle = gr; c.globalAlpha = clamp(pulse, 0, 1); c.beginPath(); c.arc(48, 0, 6, 0, 6.283); c.fill(); c.globalAlpha = 1; tipX = 52; }
      else if (cls === 'bow') {
        c.rotate(-P.wa); c.rotate(-0.02);                                 // arco sempre vertical
        const h = 27, pull = P.draw * 15; c.strokeStyle = INK; c.lineWidth = 6.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(2, -h); c.quadraticCurveTo(15 - pull * 0.2, 0, 2, h); c.stroke();
        c.strokeStyle = '#7a5530'; c.lineWidth = 4; c.beginPath(); c.moveTo(2, -h); c.quadraticCurveTo(15 - pull * 0.2, 0, 2, h); c.stroke();
        c.strokeStyle = '#efe6cf'; c.lineWidth = 1; c.beginPath(); c.moveTo(2, -h); c.lineTo(2 - pull, 0); c.lineTo(2, h); c.stroke();
        if (P.draw > 0.05) { c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(2 - pull, 0); c.lineTo(34, 0); c.stroke(); c.strokeStyle = '#d8c9a2'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(2 - pull, 0); c.lineTo(34, 0); c.stroke(); c.fillStyle = wm; c.beginPath(); c.moveTo(34, -2.6); c.lineTo(41, 0); c.lineTo(34, 2.6); c.fill(); }
        tipX = 30;
      }
      else if (cls === 'fist') { c.fillStyle = INK; c.beginPath(); c.arc(1, 0, 6.8, 0, 6.283); c.fill(); c.fillStyle = shade(wm, -0.1); c.beginPath(); c.arc(1, 0, 5.4, 0, 6.283); c.fill(); c.fillStyle = shade(wm, 0.4); for (let i = -1; i <= 1; i++) c.fillRect(5, i * 3 - 0.8, 2.6, 1.8); tipX = 8; }
      if (A) RW.auraFront(c, A, this.t, E.id, P.wa);
      else if (E && tipX) this._enchGlow(c, tipX);        // reserva: peça sem desenho próprio
      if (this.equip.runes && this.equip.runes.elfo && tipX) this._runeGlint(c, tipX, A || (RW && RW.aura ? RW.aura(art, wt, 'rgba(140,240,170,') : null), P.wa);
      if (P.glow > 0.05) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = clamp(P.glow, 0, 1) * 0.55; const gr = c.createRadialGradient(tipX * 0.7, 0, 1, tipX * 0.7, 0, 22); gr.addColorStop(0, 'rgba(255,200,110,.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(tipX * 0.7 - 22, -22, 44, 44); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
      // guarda a ponta em coordenadas do puppet (antes do transform do corpo): rotação do braço + posição da mão
      this._tipLocal = { x: hx + Math.cos(P.wa) * tipX * WS, y: hy + Math.sin(P.wa) * tipX * WS }; this._handLocal = { x: handX, y: hy };
      c.restore();
    }
    /** Pistola de pederneira na mão durante o tiro (a arma volta depois): cano de ferro para a frente, coronha curva para baixo,
     *  o cão em cima. A boca do cano vira a "ponta" (_tipLocal), de onde a cena solta o clarão e a fumaça. */
    _pistol(c, hx, hy, P) {
      this._auraW = null;
      const tipX = 30, k = WS * 0.72; c.save(); c.translate(hx, hy); c.rotate(P.wa); c.scale(k, k); c.lineJoin = 'round';   // do tamanho de uma faca
      c.fillStyle = INK; c.beginPath(); c.roundRect(-4, -4.6, tipX + 3, 7.4, 2); c.fill();                       // contorno do cano
      c.fillStyle = '#7d8088'; c.fillRect(-3, -3.4, tipX + 1, 5); c.fillStyle = '#b9bcc4'; c.fillRect(-3, -3.4, tipX + 1, 1.6);   // o ferro e o brilho de cima
      c.fillStyle = INK; c.fillRect(tipX - 2, -5.4, 4, 9);                                                              // a boca
      c.fillStyle = INK; c.beginPath(); c.moveTo(-6, -3); c.quadraticCurveTo(-14, 4, -12, 14); c.lineTo(-3, 15); c.quadraticCurveTo(-2, 6, 4, 2); c.closePath(); c.fill();
      c.fillStyle = '#7a4d2b'; c.beginPath(); c.moveTo(-5, -1.6); c.quadraticCurveTo(-11.6, 4.4, -10, 12.6); c.lineTo(-4.4, 13.4); c.quadraticCurveTo(-3.6, 5.6, 2.6, 1.4); c.closePath(); c.fill();   // a coronha
      c.fillStyle = INK; c.beginPath(); c.moveTo(1, -3.6); c.lineTo(5, -10); c.lineTo(8, -8.6); c.lineTo(6, -3.6); c.closePath(); c.fill();   // o cão da pederneira
      c.fillStyle = '#3a3a42'; c.fillRect(2.4, -6.4, 2.4, 2.6);
      c.restore();
      this._tipLocal = { x: hx + Math.cos(P.wa) * tipX * k, y: hy + Math.sin(P.wa) * tipX * k }; this._handLocal = { x: hx, y: hy };
    }
    /** Reserva (peça sem desenho próprio; as outras usam a aura no contorno): dois traços somados (sem gradiente por quadro), pulsando devagar, na cor do elemento. */
    _enchGlow(c, tipX) {
      const E = AoB.Data.enchants && AoB.Data.enchants[this.equip.ench]; if (!E) return;
      const pul = 0.75 + Math.sin(this.t * 5 + tipX) * 0.25, x0 = this.equip.cls === 'fist' ? -4 : tipX * 0.3;
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      c.strokeStyle = E.glow + (0.22 * pul).toFixed(3) + ')'; c.lineWidth = this.equip.cls === 'fist' ? 16 : 11; c.beginPath(); c.moveTo(x0, 0); c.lineTo(tipX, 0); c.stroke();
      c.strokeStyle = E.glow + (0.5 * pul).toFixed(3) + ')'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x0, 0); c.lineTo(tipX, 0); c.stroke();
      c.restore();
    }
    /** Runa élfica: um brilho verde que dá a volta na arma, devagar (A: o contorno dela; sem ele, um traço do cabo à ponta). */
    _runeGlint(c, tipX, A, wa) {
      if (A) {
        const n = A.pts.length, head = Math.floor(this.t * 0.4 * n);
        c.save(); if (A.bow) c.rotate(-wa - 0.02); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(140,240,170,0.75)'; c.lineWidth = 1.6; c.beginPath(); for (let k = 0; k < 7; k++) { const p = A.pts[(head + k) % n]; c.lineTo(p.x, p.y); } c.stroke(); c.restore(); return;
      }
      const ph = (this.t * 0.45) % 1, x0 = this.equip.cls === 'fist' ? -4 : tipX * 0.25, x = x0 + (tipX - x0) * ph, a = Math.sin(ph * Math.PI);
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = 'rgba(140,240,170,' + (0.55 * a).toFixed(3) + ')'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(x - 5, 0); c.lineTo(x + 5, 0); c.stroke(); c.restore();
    }
    // ---------- partículas do encantamento ----------
    // Cada elemento solta a própria coisa ao longo da lâmina, sem parar: fogo solta brasas que sobem, gelo cristais que caem cintilando,
    // raio estalos curtos, veneno e sangue gotas que pingam, sagrado pó dourado que flutua, profano fumaça violeta. Pool próprio de no
    // máximo 26 partículas por lutador, em coordenadas do boneco (seguem o lutador; no golpe, as que ficaram para trás desenham o rastro).
    _embUpdate(dt) {
      const E = this.equip.ench && AoB.Data.enchants && AoB.Data.enchants[this.equip.ench], arr = this.emb;
      for (let i = arr.length - 1; i >= 0; i--) { const q = arr[i]; q.life += dt; if (q.life >= q.max) { arr.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
      if (!E || !this._tipLocal || this.dead) return;
      const swinging = this.state === 'swing', rate = (swinging ? 46 : 15) * (AoB.Settings.get('reduceMotion') ? 0.4 : 1);
      this.embT += dt * rate;
      while (this.embT >= 1) {
        this.embT -= 1; if (arr.length >= 26) arr.shift();
        const P = this.pose, r = () => Math.random() - 0.5, id = E.id, W = this._auraW;
        let x, y, edge = null;
        if (W) {        // nascem do contorno da arma; o que pinga sai da parte de baixo
          const ca = Math.cos(W.a), sa = Math.sin(W.a), drip = id === 'veneno' || id === 'sangue';
          let p; for (let k = 0; k < 4; k++) { p = W.pts[(Math.random() * W.pts.length) | 0]; if (!drip || p.nx * sa + p.ny * ca > 0.2) break; }
          x = W.x + (p.x * ca - p.y * sa) * W.k + P.ox; y = W.y + (p.x * sa + p.y * ca) * W.k + P.oy; edge = Math.atan2(p.nx, -p.ny) + W.a;
        } else {
          const h = this._handLocal || this._tipLocal, t = this._tipLocal, u = this.equip.cls === 'fist' ? Math.random() : 0.35 + Math.random() * 0.65;
          x = h.x + (t.x - h.x) * u + P.ox; y = h.y + (t.y - h.y) * u + P.oy;
        }
        const q = { x, y, vx: r() * 14, vy: 0, g: 0, life: 0, max: 0.7 + Math.random() * 0.5, s: 1.6 + Math.random() * 1.6, id, c: E.color };
        if (id === 'fogo') { q.vy = -26 - Math.random() * 30; q.vx = r() * 22; q.g = -14; q.c = Math.random() < 0.4 ? '#ffd27a' : E.color; }
        else if (id === 'gelo') { q.vy = 6 + Math.random() * 10; q.g = 10; q.max += 0.3; q.c = Math.random() < 0.5 ? '#ffffff' : E.color; }
        else if (id === 'raio') { q.max = 0.12 + Math.random() * 0.1; q.s = 5 + Math.random() * 7; q.a = edge === null ? Math.random() * 6.28 : edge + r() * 0.9; }
        else if (id === 'veneno' || id === 'sangue') { q.vy = 4; q.vx = r() * 4; q.g = 160; q.max = 0.55 + Math.random() * 0.3; q.s = 1.8 + Math.random() * 1.2; if (Math.random() < 0.55) continue; }
        else if (id === 'sagrado') { q.vy = -10 - Math.random() * 10; q.vx = r() * 16; q.g = -4; q.max += 0.5; }
        else if (id === 'profano') { q.vy = -12 - Math.random() * 10; q.vx = r() * 10; q.g = -6; q.s = 3 + Math.random() * 3; q.c = Math.random() < 0.5 ? '#7a4ad0' : '#2a1640'; }
        arr.push(q);
      }
    }
    _embDraw(c) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (const q of this.emb) {
        const k = q.life / q.max, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        if (q.id === 'raio') {                    // estalo em zigue-zague
          c.globalAlpha = a; c.strokeStyle = q.c; c.lineWidth = 1.4; const ca = Math.cos(q.a), sa = Math.sin(q.a), L = q.s;
          c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + ca * L * 0.4 - sa * 2.5, q.y + sa * L * 0.4 + ca * 2.5); c.lineTo(q.x + ca * L * 0.65 + sa * 2.5, q.y + sa * L * 0.65 - ca * 2.5); c.lineTo(q.x + ca * L, q.y + sa * L); c.stroke();
        } else if (q.id === 'profano') {          // fumaça: não soma luz, escurece
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = a * 0.45; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * (1 + k), 0, 6.283); c.fill(); c.globalCompositeOperation = 'lighter';
        } else if (q.id === 'veneno' || q.id === 'sangue') {   // gota alongada na queda
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.strokeStyle = q.c; c.lineWidth = q.s; c.beginPath(); c.moveTo(q.x, q.y - Math.min(6, q.vy * 0.03)); c.lineTo(q.x, q.y); c.stroke(); c.globalCompositeOperation = 'lighter';
        } else if (q.id === 'gelo') {             // cristal que cintila (pisca)
          c.globalAlpha = a * (0.55 + 0.45 * Math.sin(q.life * 26)); c.strokeStyle = q.c; c.lineWidth = 1.1; const s = q.s;
          c.beginPath(); c.moveTo(q.x - s, q.y); c.lineTo(q.x + s, q.y); c.moveTo(q.x, q.y - s); c.lineTo(q.x, q.y + s); c.stroke();
        } else { c.globalAlpha = a; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * (1 - k * 0.5), 0, 6.283); c.fill(); }
      }
      c.restore();
    }
    /** Círculo do feitiço sendo proferido: dois anéis girando ao contrário com runas, entre as mãos, crescendo com a carga (P.glow).
     *  Só traços (sem gradiente), para custar pouco. A cena define this.spell = {c:'r,g,b'} antes do gesto e limpa depois. */
    _spellCircle(c, P) {
      const rig = this._rig, wx = R.Body && R.Body.ready && !this.proc ? R.Body.wxOf(this) : 1, g = clamp(P.glow, 0, 1), col = this.spell.c, t = this.t;
      let x, y; if (rig && rig.hand && rig.bhand && R.Body && R.Body.ready && !this.proc) { x = (rig.hand.x + rig.bhand.x) / 2 * wx; y = (rig.hand.y + rig.bhand.y) / 2; } else if (this._handLocal) { x = this._handLocal.x; y = this._handLocal.y; } else return;
      x += 6; const r = 7 + 15 * g;
      c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      c.globalAlpha = 0.25 * g; c.fillStyle = `rgb(${col})`; c.beginPath(); c.arc(0, 0, r * 0.75, 0, 6.283); c.fill();
      c.globalAlpha = 0.85 * g; c.strokeStyle = `rgb(${col})`; c.lineWidth = 1.6;
      c.save(); c.rotate(t * 2.2); c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.stroke();
      for (let i = 0; i < 6; i++) { c.rotate(1.047); c.beginPath(); c.moveTo(r + 2, -2.2); c.lineTo(r + 4.5, 0); c.lineTo(r + 2, 2.2); c.stroke(); }   // runas na borda
      c.restore(); c.save(); c.rotate(-t * 3.1); c.lineWidth = 1.1; c.beginPath(); c.arc(0, 0, r * 0.62, 0.3, 2.6); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.62, 3.4, 5.8); c.stroke();
      c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; c.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); } c.closePath(); c.stroke(); c.restore();
      c.globalAlpha = g; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 1.6 + 1.8 * g, 0, 6.283); c.fill();
      c.restore();
    }
    /** Ponta da arma e peito em coordenadas de tela (para faíscas, rastros e números flutuantes). Usa a pose atual. */
    anchor(kind, alpha) {
      const B = this.bodyB(), S = this._artSet(), sc = this.scale * (this.look.scale || 1) * B.h, wx = lerp(this.px, this.x, alpha), f = this.facing, P = this.pose;
      let lx, ly;
      if (kind === 'tip' && this._tipLocal) { lx = this._tipLocal.x + P.ox; ly = this._tipLocal.y + P.oy; }
      else if (kind === 'hand' && this._handLocal) { lx = this._handLocal.x + P.ox; ly = this._handLocal.y + P.oy; }
      else if (kind === 'head') { lx = P.ox + 6; ly = -((S && S.headF) || 0.915) * this._bodyH() + P.oy; }
      else if (kind === 'feet') { lx = 0; ly = 0; }
      else if (kind === 'lost' && this.headOff) { lx = this.headOff.x; ly = this.headOff.y; }   // a cabeça que rolou para longe do pescoço
      else { lx = P.ox + 6; ly = -((S && S.chestF) || 0.69) * this._bodyH() + P.oy; }
      return { x: wx + lx * sc * f, y: this.y + ly * sc };
    }
    /** Altura da figura em unidades do boneco: 140 no desenho por código; com a arte do usuário, a mulher é um pouco mais baixa que o homem (como no rascunho). */
    _bodyH() { const S = this._artSet(); return S ? S.height : 140; }
    /** O corpo desenhado (render/body.js) quando a arte está carregada: o da origem (anão, elfo, orc) ou o do sexo. */
    _artSet() { const Bd = R.Body; return Bd && Bd.ready && !this.proc ? Bd.sets[Bd.keyOf(this)] : null; }
    /** Proporções da origem. O corpo desenhado da origem já tem a altura e a largura dela: aí não se estica nada por cima
     *  (w só diz quanto ele é mais largo que o humano, para quem enquadra o boneco num painel). */
    bodyB() {
      const S = this._artSet();
      if (S && S.meta.race) return S.B || (S.B = { h: 1, w: S.meta.w / R.Body.sets.m.meta.w, head: 1 });
      return BODY[this.origin] || BODY.humano;
    }
    get height() { return this._bodyH() * this.scale * (this.look.scale || 1) * this.bodyB().h; }
  }

  R.Puppet = Puppet; R.shade = shade; R.METAL = METAL; R.INK = INK;
  // usados por render/body.js (corpo montado a partir do desenho do usuário): mesma matemática de IK, mesmas proporções de mira e de arma
  R.ik = ik; R.METAL_D = METAL_D; R.PS = PS; R.WS = WS; R.BODY = BODY; R.SKIN0 = SKIN0; R.POSE = POSE;
  /** Converte o equipamento do herói/rival (ids de item) no que o Puppet precisa desenhar. */
  /** enchants (opcional): hero.enchants — a arma encantada brilha também na praça e no boneco do inventário, não só na luta. */
  // O boneco de reserva (desenhado por código, quando a arte do corpo não carrega) só conhece os 6 penteados e as 3 barbas antigos:
  // os novos usam o antigo mais parecido (base, no catálogo de src/game/progression.js).
  R.hairBase = i => { i = i | 0; const L = AoB.Data.hairStyles; return i < 6 ? i : ((L && L[i]) || {}).base | 0; };
  R.beardBase = i => { i = i | 0; const L = AoB.Data.beards; return i < 3 ? i : ((L && L[i]) || {}).base | 0; };
  /** O "boneco" que R.Weapons.draw lê para a secundária nas costas: só a de osso precisa (pinta em osso, pedras na cor do
   *  encantamento preso); as outras seguem paradas como antes (null). */
  /** Onde pendurar a secundária nas costas: a tiracolo, em diagonal. A ponta de BAIXO fica escondida atrás do tronco, acima da
   *  cintura: antes o cabo (ou a ponta do arco) descia até o meio das pernas, e o jogador viu duplo sentido. A de cima sai por
   *  trás do ombro de trás, pelo menos `over` acima dele (arma curta fica alta nas costas; a comprida apoia na cintura). Quem
   *  chama dá, nas unidades dele: x (o meio das costas), waist e sh (altura da cintura e do ombro de trás) e k (unidade de arma →
   *  unidade de quem chama). */
  R.altPose = (a, x, waist, sh, k, over) => {
    const sp = R.Weapons.span(a.art, a.t), bow = a.art === 'bow' || a.art === 'sopro', lean = bow ? 0.45 : sp[1] - sp[0] > 75 ? 0.75 : 0.55;   // rad: a ponta pende para trás (a lança, mais deitada: não passa tanto da cabeça)
    const rot = bow ? -lean : -Math.PI / 2 - lean, len = (sp[1] - sp[0]) * k, low = Math.min(waist, sh - over + len * Math.cos(lean));
    const d = sp[0] * k;      // no arco o eixo é o y (sp[0] é a ponta de CIMA); nas outras é o x (sp[0] é o cabo)
    return bow ? { rot, x: x + d * Math.sin(-rot), y: low + d * Math.cos(rot) } : { rot, x: x - d * Math.cos(rot), y: low - d * Math.sin(rot) };
  };
  R.altPup = (pup, a) => (a && (a.bone || a.holy) ? { t: pup.t || 0, equip: { bone: !!a.bone, holy: !!a.holy, ench: a.ench || null } } : null);
  R.equipLook = function (equip, enchants, runes) {
    const D = AoB.Data, it = id => (id ? D.item(id) : null), w = it(equip.weapon), b = it(equip.body), h = it(equip.head), o = it(equip.offhand);
    const pc = id => { const x = it(id); return x ? { look: x.art || x.look || 'leather', t: x.tier | 0 } : null; }, th = it(equip.ranged), a = it(equip.alt);
    return { cls: w ? w.cls : 'fist', wArt: w ? w.art || w.cls : 'fist', wTier: w ? w.tier : 0, wId: w ? w.id : null, body: b ? b.kind : 'light', bodyTier: b ? b.tier : 0, head: h && !h.horns ? h.tier : -1, horns: !!(h && h.horns), shield: !!(o && o.kind === 'shield'), shieldTier: o ? o.tier : 0,
      hands: pc(equip.hands), legs: pc(equip.legs), feet: pc(equip.feet), thr: th ? th.kind : null, thrTier: th ? th.tier : 0,     // peças dos espaços novos: aparecem no corpo
      ench: (enchants && equip.weapon && enchants[equip.weapon]) || null, runes: runeLook(equip, runes),
      // secundária (#116): pendurada nas costas, o rival vê o que vem. bone/ench: a arma de osso do Rei continua de osso nas costas
      // (pedido do jogador: "o martelo de osso, se nas costas, volta a ficar normal" — o desenho das costas não sabia do osso)
      alt: a ? { art: a.art || a.cls, t: a.tier | 0, bone: !!a.bone, holy: !!a.gift, ench: (enchants && enchants[equip.alt]) || null } : null,
      bone: !!(w && w.bone),      // cópia de osso do Rei da Cova: src/render/weapons.js pinta em osso (raio roxo no Trovão)
      holy: !!(w && w.gift) };    // o Presente do Poupador: marfim, ouro e a runa
  };
  /** runes: hero.runes (peça → runa) ou a lista de um rival ([{ id, g }]). Vira só "tem runa anã / élfica": a anã brilha na placa do
   *  cinto, a élfica na arma (o desenho não muda por runa: o que importa na luta é o efeito, com cor e som próprios). */
  function runeLook(equip, runes) {
    const D = AoB.Data; if (!runes || !D.runes) return null;
    const ids = Array.isArray(runes) ? runes.map(r => r.id) : Object.values(equip || {}).map(id => id && runes[id] && runes[id].id).filter(Boolean);
    const cult = id => D.runes[id] && D.runes[id].culture, out = { anao: ids.some(id => cult(id) === 'anao'), elfo: ids.some(id => cult(id) === 'elfo') };
    return out.anao || out.elfo ? out : null;
  }
  R.SWING = SWING; R.ATTACK_KIND = ATTACK_KIND;
})(typeof window !== 'undefined' ? window : globalThis);
