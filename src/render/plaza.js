/* Praça — a rua da cidade, de lado, como os gladiadores (a câmera é a mesma da arena: o mundo corre na horizontal).
 * As oito construções são pintadas UMA vez por tamanho de tela numa tela fora da vista e só carimbadas a cada quadro; o que vive
 * (fumaça da forja, chamas, bandeiras, lanternas, chuva) é desenhado por cima. A hora do dia é uma camada só, de tela cheia,
 * depois dos personagens — assim a noite escurece prédios e gente juntos, e as janelas acesas brilham por cima dela.
 * Traço igual ao dos gladiadores: cor chapada, contorno escuro grosso, uma sombra recortada, nada de degradê nas fachadas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, doc = g.document;

  const INK = '#24180f', DARK = '#1c130d', TIMBER = '#6a4426', IRON = '#4b4f57';
  const H0 = 540;          // o mundo tem 540 unidades de altura; 1 unidade = altura da tela / 540 (mesma conta do combate)
  const BASE = 410;        // pé das fachadas (fundo da calçada)
  const WALK = 476;        // linha onde o herói anda
  const NPC_Y = 452;       // moradores ficam um passo atrás da linha do herói (na frente da própria porta)
  const PAD = 58;          // folga ao redor de cada prédio no cache (placas, barris e bandeiras passam da parede)

  // Ordem da rua pensada para a primeira caminhada: quem chega pelo Portão passa por descanso e compras antes da Arena, que fica
  // no centro (é para onde o jogo quer levar o jogador); escola e contratos ficam depois, para quando ele voltar das lutas.
  const PLACES = [
    { id: 'gate', role: 'gate', x: 200, w: 360, h: 350, name: 'Portão da Cidade', icon: 'gate', verb: 'Viajar' },
    { id: 'tavern', role: 'tavern', x: 630, w: 320, h: 330, name: 'Taverna', icon: 'mug', verb: 'Entrar' },
    { id: 'smith', role: 'smith', x: 1030, w: 300, h: 300, name: 'Ferraria', icon: 'anvil', verb: 'Ver armas' },
    { id: 'armorer', role: 'armorer', x: 1420, w: 300, h: 250, name: 'Armaria', icon: 'armor', verb: 'Ver armaduras' },
    { id: 'arena', role: 'arena', x: 1980, w: 620, h: 400, name: 'Arena', icon: 'trophy', verb: 'Entrar na arena' },
    { id: 'arcane', role: 'arcanist', x: 2520, w: 260, h: 370, name: 'Mercado Arcano', icon: 'sparkle', verb: 'Ver o mercado' },
    { id: 'school', role: 'trainer', x: 2915, w: 330, h: 320, name: 'Mestre de Estilos', icon: 'book', verb: 'Treinar' },
    { id: 'board', role: null, x: 3265, w: 190, h: 240, name: 'Quadro de Contratos', icon: 'scroll', verb: 'Ver contratos' },
    // depois do quadro, no fim da rua (sempre ACRESCENTAR no fim: PLACES[2], [4] e [5] são lidos pela posição): o banco, para guardar
    // o ouro antes de dormir na rua ou de arriscar uma luta (src/game/bank.js), e o beco onde se dorme de graça (src/game/vitals.js)
    { id: 'bank', role: 'banker', x: 3600, w: 300, h: 300, name: 'Banco', icon: 'coin', verb: 'Entrar no banco' },
    { id: 'beco', role: null, x: 3930, w: 220, h: 200, name: 'Beco', icon: 'sleep', verb: 'Dormir na rua' },
  ];
  const WORLD_W = 4140;
  const LAMPS = [425, 1620, 2340, 2700, 3125, 3790];          // só nos vãos sem placa pendurada (placa e poste no mesmo vão se atropelavam)

  // ---------- cor ----------
  const rgb = hex => { if (hex[0] === 'r') { const m = hex.match(/[\d.]+/g); return [+m[0], +m[1], +m[2]]; } const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const sh = (hex, k) => { const c = rgb(hex); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- primitivas no traço do rascunho (chapado + contorno) ----------
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  function box(c, x, y, w, h, fill, lw = 3) { c.beginPath(); c.rect(x, y, w, h); ink(c, fill, lw); }
  function archP(c, cx, by, w, h) { const r = w / 2; c.beginPath(); c.moveTo(cx - r, by); c.lineTo(cx - r, by - h + r); c.arc(cx, by - h + r, r, Math.PI, 0); c.lineTo(cx + r, by); c.closePath(); }
  function strokes(c, segs, lw, a, col = INK) { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); c.restore(); }

  // Parede: cor chapada, textura de linhas finas própria de cada cidade, sombra recortada do lado direito e sob o beiral (a luz vem
  // da esquerda, como nos gladiadores) e o contorno grosso por último.
  function wall(c, S, x, y, w, h, o = {}) {
    const col = o.col || S.pal.wall, dk = o.dk || S.pal.wall2;
    c.fillStyle = col; c.fillRect(x, y, w, h);
    const segs = [], r = S.rng;
    if (S.arch === 'stone' || o.blocks) { for (let yy = y + 28, row = 0; yy < y + h - 2; yy += 28, row++) { segs.push(x, yy, x + w, yy); for (let xx = x + (row % 2 ? 26 : 52); xx < x + w - 4; xx += 52) segs.push(xx, yy - 28, xx, yy); } }
    else if (S.arch === 'wood') { for (let xx = x + 15; xx < x + w - 4; xx += 15) segs.push(xx, y + 4, xx, y + h); }
    else if (S.arch === 'rock') { for (let i = 0, n = Math.round(w * h / 5200); i < n; i++) { const px = x + r() * w, py = y + r() * h, l = 8 + r() * 16; segs.push(px, py, px + l * 0.6, py + l * 0.4, px + l * 0.6, py + l * 0.4, px + l * 0.3, py + l); } }
    else { for (let yy = y + h - 30; yy > y + h - 31; yy -= 30) segs.push(x, yy, x + w, yy); }       // mármore: liso, só o rodapé
    if (segs.length) strokes(c, segs, 1.5, 0.2);
    c.fillStyle = dk; c.globalAlpha = 0.6; c.fillRect(x + w * 0.85, y, w * 0.15, h); c.fillRect(x, y, w, 13); c.globalAlpha = 1;
    box(c, x, y, w, h, null, 3.2);
  }
  // Coroamento de muro/torre: cada cidade tem o seu (é o que se reconhece de longe).
  function crown(c, S, x0, x1, y) {
    const w = x1 - x0;
    if (S.arch === 'rock') { const n = Math.max(3, Math.round(w / 30)); for (let i = 0; i <= n; i++) { const sx = x0 + i * w / n; poly(c, [sx - 8, y, sx + 8, y, sx + 1, y - (i % 2 ? 20 : 32)]); ink(c, '#eadfc6', 2.6); } return; }
    if (S.arch === 'wood') { for (let sx = x0 + 6; sx < x1; sx += 26) { c.beginPath(); c.arc(sx, y - 6, 16, Math.PI, 0); ink(c, S.pal.roof, 2.8); } return; }
    const mw = S.arch === 'stone' ? 24 : 18, step = mw * 1.75;
    for (let sx = x0; sx + mw <= x1 + 1; sx += step) { box(c, sx, y - (S.arch === 'stone' ? 22 : 18), mw, S.arch === 'stone' ? 22 : 18, S.pal.wall, 3); }
  }
  // Telhado de cada cidade: frontão de telha (porto), laje com espinhos (orc), copa de folhas (elfo), degraus angulosos (anão).
  function roof(c, S, x0, x1, y, o = {}) {
    const w = x1 - x0, cx = (x0 + x1) / 2, pal = S.pal;
    if (S.arch === 'marble') {
      const ht = o.h || w * 0.2;
      poly(c, [x0 - 16, y, x1 + 16, y, cx, y - ht]); ink(c, pal.roof, 3.4);
      poly(c, [x0 + 12, y - 7, x1 - 12, y - 7, cx, y - ht + 13]); ink(c, pal.wall, 2.4);
      c.fillStyle = pal.wall2; c.globalAlpha = 0.6; poly(c, [cx, y - ht + 13, x1 - 12, y - 7, cx, y - 7]); c.fill(); c.globalAlpha = 1;
      box(c, x0 - 20, y - 5, w + 40, 13, pal.wall2, 3);
    } else if (S.arch === 'rock') {
      box(c, x0 - 12, y - 18, w + 24, 20, pal.roof, 3.4); crown(c, S, x0 - 6, x1 + 6, y - 17);
    } else if (S.arch === 'wood') {
      const ht = o.h || w * 0.24, L = x0 - 24, Rr = x1 + 24, n = Math.max(4, Math.round((Rr - L) / 42));
      c.beginPath(); c.moveTo(L, y + 4); c.quadraticCurveTo(cx, y - ht * 2, Rr, y + 4);
      for (let i = n; i > 0; i--) { const xa = L + (Rr - L) * i / n, xb = L + (Rr - L) * (i - 1) / n; c.quadraticCurveTo((xa + xb) / 2, y + 24, xb, y + 4); }
      c.closePath(); ink(c, pal.roof, 3.4);
      c.save(); c.clip(); c.fillStyle = sh(pal.roof, -0.25); c.fillRect(cx + w * 0.18, y - ht * 2, w, ht * 2 + 30); c.restore();
      c.beginPath(); c.moveTo(L, y + 4); c.quadraticCurveTo(cx, y - ht * 2, Rr, y + 4); ink(c, null, 3.4);
    } else {
      poly(c, [x0 - 16, y, x1 + 16, y, x1 - 6, y - 20, x0 + 6, y - 20]); ink(c, pal.roof, 3.4);
      poly(c, [x0 + 14, y - 20, x1 - 14, y - 20, x1 - 36, y - 42, x0 + 36, y - 42]); ink(c, sh(pal.roof, -0.18), 3.4);
      box(c, cx - 9, y - 36, 18, 10, '#c9a24a', 2.4);                         // runa dourada dos anões
    }
  }
  function door(c, S, cx, by, w, h, o = {}) {
    archP(c, cx, by, w + 18, h + 10); ink(c, o.frame || S.pal.wall2, 3.4);
    archP(c, cx, by, w, h); ink(c, DARK, 2.8);
    // chão de dentro iluminado: a porta parece aberta e convidativa, não uma parede pintada
    c.fillStyle = o.glow || 'rgba(255,190,110,.16)'; c.fillRect(cx - w / 2 + 3, by - 14, w - 6, 12);
  }
  function win(c, S, x, y, w, h, list, round = true) {
    if (round) archP(c, x + w / 2, y + h, w + 10, h + 6); else { c.beginPath(); c.rect(x - 5, y - 4, w + 10, h + 8); }
    ink(c, S.pal.wall2, 3);
    if (round) archP(c, x + w / 2, y + h, w, h); else { c.beginPath(); c.rect(x, y, w, h); }
    ink(c, '#2b1e15', 2.4);
    strokes(c, [x + w / 2, y + 4, x + w / 2, y + h, x, y + h * 0.55, x + w, y + h * 0.55], 2.4, 0.9);
    list.push([x, y, w, h, round]);
  }
  function banner(c, x, y, w, h, col) {
    poly(c, [x - w / 2, y, x + w / 2, y, x + w / 2, y + h, x, y + h - 16, x - w / 2, y + h]); ink(c, col, 3);
    c.fillStyle = sh(col, -0.25); poly(c, [x + w * 0.18, y, x + w / 2, y, x + w / 2, y + h, x + w * 0.18, y + h - 10]); c.fill();
    box(c, x - w / 2 - 5, y - 4, w + 10, 7, TIMBER, 2.4);
    c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(x, y + h * 0.42, w * 0.2, 0, 6.283); c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  }
  function plaque(c, S, cx, cy, icon, w = 52) {
    c.beginPath(); c.roundRect(cx - w / 2, cy - 21, w, 42, 7); ink(c, '#7a5228', 3);
    const im = S.icons[icon]; if (im) c.drawImage(im, cx - 15, cy - 15, 30, 30);
  }
  function sign(c, S, x, y, icon, side) {         // placa pendurada num braço de ferro, como nas ruas antigas
    const bx = x + side * 40;
    strokes(c, [x, y, bx + side * 10, y, bx - 15, y, bx - 15, y + 14, bx + 15, y, bx + 15, y + 14], 3.2, 1);
    plaque(c, S, bx, y + 35, icon, 50);
  }
  function barrel(c, x, by, w = 34, h = 46) {
    c.beginPath(); c.roundRect(x - w / 2, by - h, w, h, 8); ink(c, '#8a5a30', 3);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + w * 0.18, by - h + 3, w * 0.28, h - 6);
    strokes(c, [x - w / 2, by - h * 0.28, x + w / 2, by - h * 0.28, x - w / 2, by - h * 0.72, x + w / 2, by - h * 0.72], 3, 0.9);
  }
  function column(c, S, x, by, ty, w) {
    const a = S.arch, h = by - ty;
    if (a === 'wood') { poly(c, [x - w * 0.62, by, x + w * 0.62, by, x + w * 0.45, ty, x - w * 0.45, ty]); ink(c, '#7a5a38', 3); strokes(c, [x - 4, by - 8, x - 2, ty + 20, x + 5, by - 30, x + 6, ty + 50], 1.8, 0.35); return; }
    if (a === 'rock') { box(c, x - w * 0.62, ty, w * 1.24, h, S.pal.wall2, 3.2); strokes(c, [x - w * 0.62, ty + h * 0.3, x + w * 0.62, ty + h * 0.3, x - w * 0.62, ty + h * 0.7, x + w * 0.62, ty + h * 0.7], 3, 0.8); return; }
    if (a === 'stone') { box(c, x - w * 0.6, ty, w * 1.2, h, S.pal.wall, 3.2); box(c, x - w * 0.25, ty + h * 0.42, w * 0.5, 16, '#c9a24a', 2.2); return; }
    box(c, x - w / 2, ty + 10, w, h - 20, S.pal.wall, 3);
    c.fillStyle = S.pal.wall2; c.globalAlpha = 0.7; c.fillRect(x + w * 0.18, ty + 12, w * 0.3, h - 24); c.globalAlpha = 1;
    strokes(c, [x - w * 0.18, ty + 14, x - w * 0.18, by - 14], 1.8, 0.35);
    box(c, x - w * 0.8, ty, w * 1.6, 12, S.pal.wall, 3); box(c, x - w * 0.75, by - 11, w * 1.5, 11, S.pal.wall, 3);
  }

  // ---------- as oito construções (coordenadas locais: porta em (0,0), prédio para cima) ----------
  const PAINT = {
    gate(c, S, p, wl) {
      const W = p.w / 2, pal = S.pal;
      wall(c, S, -W + 80, -262, 2 * W - 160, 262);
      crown(c, S, -W + 88, W - 88, -262);
      archP(c, 0, 0, 184, 240); ink(c, pal.wall2, 3.4);
      archP(c, 0, 0, 160, 226); ink(c, DARK, 2.8);
      // a estrada lá fora, vista pelo túnel: um retalho de céu e de chão (a viagem começa aqui)
      archP(c, 0, -4, 84, 150); c.save(); c.clip(); c.fillStyle = pal.skyLow; c.fillRect(-50, -160, 100, 160); c.fillStyle = sh(pal.ground, 0.12); c.fillRect(-50, -40, 100, 40); c.fillStyle = sh(pal.ground2, -0.1); poly(c, [-12, -40, 12, -40, 30, 0, -30, 0]); c.fill(); c.restore();
      archP(c, 0, -4, 84, 150); ink(c, null, 2.6);
      for (let x = -66; x <= 66; x += 16.5) { box(c, x - 2.6, -214, 5.2, 34, '#3a3330', 1.8); poly(c, [x - 4, -180, x + 4, -180, x, -170]); ink(c, '#3a3330', 1.6); }
      for (const s of [-1, 1]) {
        const tx = s < 0 ? -W : W - 92;
        wall(c, S, tx, -340, 92, 340); crown(c, S, tx + 4, tx + 88, -340);
        box(c, tx + 40, -292, 12, 44, DARK, 2.4); box(c, tx + 40, -190, 12, 44, DARK, 2.4);
        banner(c, tx + 46, -236, 42, 118, pal.accent);
      }
    },
    tavern(c, S, p, wl) {
      const pal = S.pal;
      wall(c, S, -150, -205, 300, 205);
      wall(c, S, -162, -305, 324, 100, { col: sh(pal.wall, -0.04) });
      // enxaimel: a taverna é a única casa com vigas de madeira à mostra (dá para reconhecer de longe)
      strokes(c, [-162, -205, 162, -205, -162, -305, 162, -305, -95, -305, -95, -205, 95, -305, 95, -205, -162, -305, -95, -205, -95, -305, -162, -205, 162, -305, 95, -205, 95, -305, 162, -205], 6, 1, TIMBER);
      roof(c, S, -162, 162, -305);
      win(c, S, -72, -290, 44, 58, wl); win(c, S, 28, -290, 44, 58, wl);
      box(c, -125, -213, 250, 11, TIMBER, 3);
      for (let x = -120; x <= 120; x += 20) strokes(c, [x, -213, x, -244], 3.4, 1);
      box(c, -125, -248, 250, 7, TIMBER, 2.6);
      door(c, S, 0, 0, 78, 168, { frame: TIMBER });
      win(c, S, -128, -150, 48, 66, wl); win(c, S, 80, -150, 48, 66, wl);
      barrel(c, -102, 0); barrel(c, -66, 0, 30, 40);
      sign(c, S, 150, -176, 'mug', 1);
    },
    smith(c, S, p, wl) {
      const pal = S.pal;
      box(c, 86, -300, 44, 120, '#6b625a', 3.2); box(c, 80, -310, 56, 13, '#55504a', 3);   // chaminé (a fumaça sai daqui)
      wall(c, S, -150, -192, 300, 192);
      roof(c, S, -150, 150, -192);
      archP(c, 0, 0, 160, 160); ink(c, pal.wall2, 3.4);
      archP(c, 0, 0, 140, 150); ink(c, DARK, 2.8);
      box(c, -42, -76, 84, 76, '#4a3a32', 3);
      archP(c, 0, -8, 44, 44); ink(c, '#ff9a3c', 2.6);                                          // boca da fornalha (o brilho vivo vem por cima)
      win(c, S, 92, -150, 40, 50, wl, false);
      box(c, -124, -36, 30, 36, TIMBER, 3);                                                          // bigorna no toco
      poly(c, [-138, -36, -78, -36, -84, -50, -66, -60, -134, -60, -126, -50]); ink(c, IRON, 3);
      sign(c, S, 150, -150, 'anvil', 1);
    },
    armorer(c, S, p, wl) {
      const pal = S.pal;
      wall(c, S, -150, -205, 300, 205);
      roof(c, S, -150, 150, -205);
      door(c, S, 0, 0, 74, 160, { frame: TIMBER });
      // toldo listrado na cor da cidade: a Armaria é a loja "de vitrine"
      const y0 = -178, y1 = -140, x0 = -100, x1 = 100, n = 8;
      for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; poly(c, [a + 6, y0, b + 6, y0, b, y1, a, y1]); ink(c, i % 2 ? '#efe3c8' : pal.accent, 0); }
      poly(c, [x0 + 6, y0, x1 + 6, y0, x1, y1, x0, y1]); ink(c, null, 3);
      for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; c.beginPath(); c.moveTo(a, y1); c.quadraticCurveTo((a + b) / 2, y1 + 14, b, y1); ink(c, i % 2 ? '#efe3c8' : pal.accent, 2.6); }
      plaque(c, S, 0, -194, 'armor', 56);
      for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 122, -150, 23, 0, 6.283); ink(c, s < 0 ? sh(pal.accent, -0.2) : '#8a3a2a', 3); c.beginPath(); c.arc(s * 122, -150, 15, 0, 6.283); ink(c, null, 2); c.beginPath(); c.arc(s * 122, -150, 6, 0, 6.283); ink(c, '#c9a24a', 2); }
      strokes(c, [-130, 0, -108, -108, -108, 0, -130, -108], 3.6, 1, TIMBER);                    // lanças cruzadas
      box(c, 117, -98, 6, 98, TIMBER, 2.4); box(c, 100, -98, 40, 6, TIMBER, 2.4);                 // cavalete com peitoral
      poly(c, [102, -96, 138, -96, 134, -54, 120, -46, 106, -54]); ink(c, '#9aa0a8', 3);
      c.fillStyle = 'rgba(0,0,0,.2)'; poly(c, [122, -94, 138, -96, 134, -54, 122, -48]); c.fill();
    },
    arena(c, S, p, wl) {
      const W = p.w / 2, pal = S.pal;
      wall(c, S, -W + 10, -318, 2 * W - 20, 318, { blocks: S.arch !== 'wood' });
      for (const x of [-265, -190, -115, 115, 190, 265]) { archP(c, x, 0, 64, 142); ink(c, pal.wall2, 3); archP(c, x, 0, 50, 132); ink(c, DARK, 2.6); }
      box(c, -W, -200, 2 * W, 14, pal.wall2, 3.2);
      for (const x of [-255, -170, -85, 0, 85, 170, 255]) { archP(c, x, -204, 52, 92); ink(c, pal.wall2, 3); archP(c, x, -204, 40, 84); ink(c, sh(pal.wall2, -0.35), 2.4); }
      box(c, -W, -318, 2 * W, 14, pal.wall2, 3.2);
      box(c, -W + 16, -346, 2 * W - 32, 30, pal.wall, 3);
      for (let x = -W + 46; x < W - 40; x += 62) box(c, x, -338, 20, 14, DARK, 2);
      crown(c, S, -W + 20, W - 20, -346);
      for (const x of [-270, 0, 270]) strokes(c, [x, -350, x, -405], 3.6, 1);
      // portão principal: o maior vão da rua, com grade levadiça
      archP(c, 0, 0, 170, 214); ink(c, pal.wall2, 3.6);
      archP(c, 0, 0, 146, 200); ink(c, DARK, 3);
      c.save(); archP(c, 0, 0, 146, 200); c.clip(); const sg = [];
      for (let x = -66; x <= 66; x += 22) sg.push(x, -200, x, -60); for (let y = -186; y <= -70; y += 24) sg.push(-73, y, 73, y); strokes(c, sg, 4, 0.85, '#3a3330'); c.restore();
      box(c, -58, -232, 116, 24, '#c9a24a', 3); const im = S.icons.trophy; if (im) c.drawImage(im, -11, -231, 22, 22);
      banner(c, -132, -300, 46, 150, pal.accent); banner(c, 132, -300, 46, 150, pal.accent);
      for (const s of [-1, 1]) { box(c, s * 96 - 4, -136, 8, 30, IRON, 2.4); poly(c, [s * 96 - 10, -140, s * 96 + 10, -140, s * 96 + 6, -126, s * 96 - 6, -126]); ink(c, IRON, 2.4); }
    },
    arcane(c, S, p, wl) {
      const pal = S.pal, V = '#5b4a8f';
      wall(c, S, -96, -268, 192, 268);
      if (S.arch === 'marble') { c.beginPath(); c.moveTo(-108, -266); c.arc(0, -266, 108, Math.PI, 0); c.closePath(); ink(c, V, 3.4); strokes(c, [0, -374, 0, -400], 3.4, 1); c.beginPath(); c.arc(0, -404, 7, 0, 6.283); ink(c, '#e6bf5a', 2.4); }
      else { poly(c, [-114, -266, 114, -266, 0, -400]); ink(c, V, 3.4); c.fillStyle = sh(V, -0.3); poly(c, [0, -400, 114, -266, 34, -266]); c.fill(); poly(c, [-114, -266, 114, -266, 0, -400]); ink(c, null, 3.4); }
      box(c, -112, -272, 224, 12, pal.wall2, 3);
      for (const [x, y] of [[-40, -310], [22, -336], [46, -296]]) { c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(x, y, 3.6, 0, 6.283); c.fill(); }
      c.beginPath(); c.arc(0, -196, 32, 0, 6.283); ink(c, pal.wall2, 3.2); c.beginPath(); c.arc(0, -196, 24, 0, 6.283); ink(c, '#2e2350', 2.6);
      const st = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, a = -Math.PI / 2 + i * Math.PI / 5; st.push(Math.cos(a) * r, -196 + Math.sin(a) * r); } poly(c, st); ink(c, '#e6bf5a', 2);
      wl.push([-24, -220, 48, 48, 'o']);
      door(c, S, 0, 0, 64, 150, { frame: V, glow: 'rgba(180,140,255,.22)' });
      plaque(c, S, 0, -172 + 0, 'sparkle', 46);
      for (const s of [-1, 1]) strokes(c, [s * 96, -150, s * 120, -150, s * 120, -150, s * 120, -136], 3, 1);
      for (const [x, h] of [[-78, 30], [-62, 20], [70, 24]]) { poly(c, [x - 7, 0, x + 7, 0, x + 4, -h, x, -h - 9, x - 4, -h]); ink(c, '#8a6fd0', 2.4); }
    },
    school(c, S, p, wl) {
      const pal = S.pal;
      box(c, -165, -16, 330, 16, pal.wall2, 3); box(c, -150, -32, 300, 16, pal.wall, 3);
      box(c, -140, -222, 280, 190, sh(pal.wall2, -0.12), 3);
      door(c, S, 0, -32, 62, 140, { frame: pal.wall2 });
      for (const x of [-118, -60, 60, 118]) column(c, S, x, -32, -222, 24);
      box(c, -172, -250, 344, 28, pal.wall, 3.2);
      roof(c, S, -168, 168, -250, { h: 74 });
      plaque(c, S, 0, -236, 'book', 50);
    },
    board(c, S, p, wl) {
      const pal = S.pal;
      box(c, -84, -206, 12, 206, TIMBER, 3); box(c, 72, -206, 12, 206, TIMBER, 3);
      poly(c, [-104, -200, 104, -200, 0, -244]); ink(c, pal.roof, 3.2);
      box(c, -78, -176, 156, 114, '#8a5e32', 3.2);
      strokes(c, [-78, -138, 78, -138, -78, -100, 78, -100], 2, 0.35);
      const paper = (x, y, w, h, a, seal) => { c.save(); c.translate(x, y); c.rotate(a); box(c, -w / 2, -h / 2, w, h, '#efe3c8', 2.4); strokes(c, [-w / 2 + 6, -h / 2 + 12, w / 2 - 6, -h / 2 + 12, -w / 2 + 6, -h / 2 + 20, w / 2 - 10, -h / 2 + 20, -w / 2 + 6, -h / 2 + 28, w / 2 - 6, -h / 2 + 28], 1.8, 0.45); if (seal) { c.beginPath(); c.arc(w / 2 - 9, h / 2 - 9, 6, 0, 6.283); ink(c, '#b23a30', 2); } c.restore(); };
      paper(-44, -128, 42, 56, -0.06, true); paper(8, -132, 38, 50, 0.05, false); paper(50, -110, 30, 38, -0.1, true);
      for (const [x, y] of [[-44, -154], [8, -155], [50, -127]]) { c.fillStyle = '#c9a24a'; c.beginPath(); c.arc(x, y, 3.4, 0, 6.283); c.fill(); }
    },
  };

  // Banco: o prédio mais fechado da rua (paredes de bloco, janelas gradeadas, colunas e escadaria): lê-se "cofre" pela silhueta.
  PAINT.bank = function (c, S, p, wl) {
    const pal = S.pal;
    box(c, -150, -14, 300, 14, pal.wall2, 3); box(c, -138, -28, 276, 14, pal.wall, 3);          // escadaria
    wall(c, S, -130, -228, 260, 200, { blocks: true });
    for (const x of [-112, -48, 48, 112]) column(c, S, x, -28, -228, 20);
    for (const x of [-93, 67]) { win(c, S, x, -196, 26, 50, wl, false); strokes(c, [x + 8.7, -196, x + 8.7, -146, x + 17.3, -196, x + 17.3, -146], 2.6, 1); }   // grades
    door(c, S, 0, -28, 56, 118, { frame: pal.wall2, glow: 'rgba(255,214,120,.22)' });
    plaque(c, S, 0, -190, 'coin', 48);
    box(c, -142, -246, 284, 18, pal.wall2, 3.2);
    roof(c, S, -138, 138, -246, { h: 66 });
    // sacos de moedas amarrados ao lado da porta: o ofício antes da placa
    for (const [x, sc] of [[-76, 1], [-56, 0.78], [78, 0.9]]) { const r = 14 * sc, y = -28 - r; c.beginPath(); c.ellipse(x, y, r, r * 1.05, 0, 0, 6.283); ink(c, '#a9884e', 2.6); strokes(c, [x - r * 0.45, y - r * 0.95, x + r * 0.45, y - r * 0.95], 3, 1); c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(x - r * 0.2, y + r * 0.1, r * 0.28, 0, 6.283); c.fill(); }
  };
  // Beco: o vão escuro entre duas paredes, com palha, um cobertor e caixotes. É de graça e é por sua conta.
  PAINT.beco = function (c, S, p, wl) {
    const pal = S.pal;
    wall(c, S, -112, -196, 72, 196); wall(c, S, 40, -172, 72, 172);
    c.beginPath(); c.rect(-40, -156, 80, 156); ink(c, '#1a1410', 3);
    poly(c, [-40, -156, -24, -136, -24, 0, -40, 0]); ink(c, sh(pal.wall2, -0.5), 2.2);
    poly(c, [40, -156, 24, -136, 24, 0, 40, 0]); ink(c, sh(pal.wall2, -0.62), 2.2);
    strokes(c, [-40, -138, 40, -130], 2, 0.85);                                                  // varal
    poly(c, [-26, -137, -6, -135, -8, -106, -24, -110]); ink(c, pal.accent, 2.2);
    poly(c, [4, -134, 20, -132, 18, -114, 6, -116]); ink(c, '#d8cbb0', 2);
    box(c, -106, -46, 46, 46, '#8a6438', 3); strokes(c, [-106, -46, -60, 0, -60, -46, -106, 0], 2, 0.45);
    box(c, -98, -82, 34, 36, '#7a5630', 3); strokes(c, [-98, -64, -64, -64], 2, 0.45);
    c.beginPath(); c.ellipse(30, -9, 54, 13, 0, 0, 6.283); ink(c, '#c9a85a', 2.6);              // palha
    strokes(c, [-14, -11, -22, -18, -2, -13, -6, -22, 52, -9, 62, -17, 70, -7, 80, -14], 2, 0.6);
    poly(c, [6, -11, 60, -16, 64, -3, 4, -1]); ink(c, '#7a3a3a', 2.4);                         // cobertor
    strokes(c, [20, -13, 22, -2, 38, -14, 40, -2], 1.6, 0.4);
    barrel(c, 94, 0, 30, 40);
    strokes(c, [72, -150, 90, -150, 90, -150, 90, -140], 2.6, 1); box(c, 84, -140, 12, 16, '#3a3330', 2);   // lanterna apagada
  };

  // ---------- fundo distante (repete na horizontal; desliza a 30% da câmera) ----------
  function paintFar(c, S, tw) {
    const pal = S.pal, r = AoB.makeRng(AoB.hashStr(S.arch + 'far')), haze = mixc(pal.wall2, pal.skyMid, 0.55), haze2 = mixc(pal.wall2, pal.skyMid, 0.35);
    const ridge = (col, y0, amp, n, jag) => {
      c.beginPath(); c.moveTo(0, BASE); const pts = []; for (let i = 0; i <= n; i++) pts.push(y0 - amp * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + amp))) * (jag && i % 2 ? 0.55 : 1));
      pts[n] = pts[0]; for (let i = 0; i <= n; i++) { const x = tw * i / n; if (jag) c.lineTo(x, pts[i]); else { const px = tw * (i - 0.5) / n; i ? c.quadraticCurveTo(px, pts[i - 1] - amp * 0.3, x, pts[i]) : c.lineTo(x, pts[i]); } }
      c.lineTo(tw, BASE); c.closePath(); c.fillStyle = col; c.fill();
    };
    if (S.arch === 'rock' || S.arch === 'stone') ridge(mixc(pal.wall2, pal.skyMid, 0.7), 210, 120, 12, true);
    else if (S.arch === 'marble') { c.fillStyle = mixc(pal.accent, pal.skyLow, 0.55); c.fillRect(0, 300, tw, BASE - 300); ridge(mixc(pal.wall2, pal.skyMid, 0.68), 300, 70, 6, false); }
    else ridge(mixc(pal.roof, pal.skyMid, 0.55), 220, 90, 8, false);
    // casario distante: cada cidade com o seu telhado, em silhueta enevoada
    for (let x = 10; x < tw - 40; x += 46 + r.next() * 40) {
      const bw = 40 + r.next() * 50, bh = 40 + r.next() * 90, y = BASE - 20 - bh, col = r.next() < 0.5 ? haze : haze2;
      c.fillStyle = col; c.fillRect(x, y, bw, bh + 20);
      if (S.arch === 'marble') { poly(c, [x - 4, y, x + bw + 4, y, x + bw / 2, y - bw * 0.22]); c.fill(); }
      else if (S.arch === 'wood') { c.beginPath(); c.ellipse(x + bw / 2, y, bw * 0.7, bw * 0.4, 0, Math.PI, 0); c.fill(); }
      else if (S.arch === 'rock') { for (let k = 0; k < 3; k++) { poly(c, [x + k * bw / 3, y, x + (k + 1) * bw / 3, y, x + (k + 0.5) * bw / 3, y - 16]); c.fill(); } }
      else { poly(c, [x, y, x + bw, y, x + bw - 10, y - 16, x + 10, y - 16]); c.fill(); }
    }
    c.fillStyle = mixc(pal.wall2, pal.skyMid, 0.2); c.fillRect(0, BASE - 26, tw, 26);
  }
  // ---------- calçada e rua (ladrilho que se repete) ----------
  function paintGround(c, S, tw) {
    const pal = S.pal, r = AoB.makeRng(77);
    c.fillStyle = sh(pal.wall2, -0.08); c.fillRect(0, BASE, tw, 16);
    strokes(c, [0, BASE + 16, tw, BASE + 16], 3, 0.9);
    c.fillStyle = pal.ground; c.fillRect(0, BASE + 16, tw, H0 - BASE - 16);
    // pedras do calçamento: fileiras maiores perto da câmera (um pouco de profundidade sem perspectiva de verdade)
    const segs = []; let y = BASE + 16, row = 0;
    for (const hh of [16, 20, 24, 30, 38]) { const ww = hh * 2.6, off = (row % 2) * ww / 2; for (let x = -off; x < tw; x += ww) { segs.push(x, y, x, y + hh); if (r.next() < 0.3) { c.fillStyle = pal.ground2; c.fillRect(x + 2, y + 2, ww - 4, hh - 4); } } segs.push(0, y + hh, tw, y + hh); y += hh; row++; }
    strokes(c, segs, 2, 0.28);
  }
  // brilho pronto (pintado uma vez; carimbar com 'lighter' custa quase nada)
  function glowSprite(col) { const s = AoB.canvas(128, 128), x = s.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return s; }

  class Plaza {
    constructor(o) {
      this.city = o.city; this.pal = o.city.palette; this.arch = o.city.arch || 'marble';
      this.time = o.time === undefined ? 10 : o.time; this.weather = o.weather || 'clear';
      this.w = 0; this.h = 0; this.k = 1; this.t = 0; this.caches = {}; this.windows = []; this.far = null; this.ground = null; this.sky = null;
      this.icons = {}; this._iconsPainted = false; this.glow = glowSprite('rgba(255,190,110,.9)'); this.glowV = glowSprite('rgba(170,130,255,.9)'); this.glowR = glowSprite('rgba(255,40,60,.95)');
      this.shades = [];      // vultos da noite (vampiros): {x, y, h} — luz fraca para a silhueta ler no escuro e olhos vermelhos por cima
      this._loadIcons();
      // clima vivo (nuvens, chuva, relâmpago, vento, neblina) e a noite recortada pelas luzes: os mesmos da arena (src/render/sky.js)
      this.wx = new R.Weather({ weather: this.weather, time: this.time, seed: AoB.hashStr(this.city.id || 'praça'), pal: this.pal,
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') AoB.Audio.play('thunder', { vol: 0.3 + pw * 0.45, rate: 0.92 + AoB.cosmetic.float(0, 0.16) }); }, d * 1000) });
      this.dark = new R.Darkness({ scroll: true });        // presa ao mundo: andar só desliza a camada, não a refaz
      if (AoB.Gfx) AoB.Gfx.track(this);                        // céu, prédios e chão guardados em canvas: repinta se o contexto gráfico cair
    }
    // numa perda, telas NOVAS: o contexto da antiga pode ter morrido, e repintar nela não faria nada
    gfxReset() { this.glow = glowSprite('rgba(255,190,110,.9)'); this.glowV = glowSprite('rgba(170,130,255,.9)'); this.glowR = glowSprite('rgba(255,40,60,.95)'); this.wx.gfxReset(); this.dark.gfxReset(); this.sky = null; if (this.w) this.resize(this.w, this.h, this.dpr); }
    _loadIcons() {
      const need = ['mug', 'anvil', 'armor', 'trophy', 'sparkle', 'book', 'coin'], loads = [];
      for (const n of need) {
        const svg = AoB.Icons.svg(n, 64).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('stroke="currentColor"', 'stroke="#f6e7c3"').replace('stroke-width="1.7"', 'stroke-width="2.2"');
        const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        loads.push((im.decode ? im.decode() : new Promise(r => { im.onload = r; })).then(() => { this.icons[n] = im; }).catch(() => {}));
      }
      // as placas aparecem quando os ícones decodificam (alguns ms); repinta uma única vez
      this.ready = Promise.all(loads).then(() => { if (this.w) this._paintBuildings(); });
    }
    get light() { return R.Sky.light(this.time); }
    setTime(time, weather) { if (time === this.time && weather === this.weather) return; this.time = time; this.weather = weather; this.wx.set(time, weather); if (this.w) this._paintSky(); }
    resize(w, h, dpr) { this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this._paintSky(); this._paintTiles(); this._paintBuildings(); }
    _canvas(wu, hu) { const s = Math.min(2, this.k * this.dpr), cv = AoB.canvas(wu * s, hu * s), x = cv.getContext('2d'); x.scale(s, s); x.lineJoin = 'round'; x.lineCap = 'round'; return { cv, x }; }
    _S(seed) { const r = AoB.makeRng(seed); return { pal: this.pal, arch: this.arch, icons: this.icons, rng: () => r.next() }; }
    _paintBuildings() {
      this.windows.length = 0;
      for (const p of PLACES) {
        const wl = [], { cv, x } = this._canvas(p.w + PAD * 2, p.h + 90 + 20);
        x.translate(p.w / 2 + PAD, p.h + 90); PAINT[p.id](x, this._S(AoB.hashStr(p.id)), p, wl);
        this.caches[p.id] = { cv, x0: p.x - p.w / 2 - PAD, y0: BASE - p.h - 90, wu: p.w + PAD * 2, hu: p.h + 90 + 20 };
        for (const wv of wl) this.windows.push({ x: p.x + wv[0], y: BASE + wv[1], w: wv[2], h: wv[3], kind: wv[4], place: p.id });
      }
      this._iconsPainted = Object.keys(this.icons).length > 0;
    }
    _paintTiles() {
      const TW = 1400; let o = this._canvas(TW, BASE + 4); paintFar(o.x, this._S(3), TW); this.far = { cv: o.cv, tw: TW };
      const GW = 312; o = this._canvas(GW, H0 - BASE); o.x.translate(0, -BASE); paintGround(o.x, this._S(5), GW); this.ground = { cv: o.cv, tw: GW };
    }
    _paintSky() {
      const w = this.w, h = this.h, dpr = this.dpr || 1, cv = this.sky || AoB.canvas(1, 1); this.sky = cv; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr * BASE / H0 + 2);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = this.light, pal = this.pal, cloudy = this.weather === 'cloud' || this.weather === 'rain', grey = '#7d8590';
      const tone = (col, k) => { let c2 = mixc(col, pal.night, L.night * k); if (cloudy) c2 = mixc(c2, mixc(grey, pal.night, L.night * 0.8), 0.5); return c2; };
      const gy = h * BASE / H0, gr = x.createLinearGradient(0, 0, 0, gy), sc = R.Sky.colors(pal, this.time, this.weather);
      gr.addColorStop(0, sc[0]); gr.addColorStop(0.55, sc[1]); gr.addColorStop(1, sc[2]);
      x.fillStyle = gr; x.fillRect(0, 0, w, gy + 2);
      if (AoB.Gfx) AoB.Gfx.probe('praça', cv, 2, 2);
      const rr = AoB.makeRng(11);
      if (L.night > 0.4 && !cloudy) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,250,230,${(0.25 + rr.next() * 0.6) * L.night})`; x.fillRect(rr.next() * w, rr.next() * gy * 0.7, 1.5, 1.5); }
      // sol ou lua andando pelo céu conforme a hora (a mesma hora que o jogo guarda)
      const t = this.time, isDay = L.day > 0.5, f = isDay ? clamp((t - 6) / 13, 0, 1) : clamp(((t + 24 - 19) % 24) / 11, 0, 1);
      const bx = w * (0.12 + f * 0.76), by = gy * (0.75 - Math.sin(f * Math.PI) * 0.55), br = h * 0.05;
      if (!cloudy || !isDay) { x.fillStyle = isDay ? 'rgba(255,240,190,.35)' : 'rgba(220,230,255,.18)'; x.beginPath(); x.arc(bx, by, br * 2.1, 0, 6.283); x.fill(); x.fillStyle = isDay ? '#fff3c8' : '#e8ecf4'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill(); if (!isDay) { x.fillStyle = tone(pal.skyTop, 0.85); x.beginPath(); x.arc(bx + br * 0.45, by - br * 0.2, br * 0.85, 0, 6.283); x.fill(); } }
    }

    update(dt) { this.t += dt; this.wx.update(dt); }

    /** Tudo o que fica ATRÁS dos personagens. camX em unidades do mundo (centro da tela). */
    drawBack(c, camX) {
      const w = this.w, h = this.h, k = this.k, L = this.light;
      if (!this.sky) return;
      if (!this._iconsPainted && Object.keys(this.icons).length) this._paintBuildings();
      c.drawImage(this.sky, 0, 0, w, h * BASE / H0 + 2 / (this.dpr || 1));
      this.wx.drawSky(c, w, h, h * BASE / H0, k);
      // casario distante (parallax 0.3), em espaço de tela
      const F = this.far, tw = F.tw * k; let x0 = ((-camX * 0.3 * k) % tw + tw) % tw - tw;
      for (let x = x0; x < w; x += tw) c.drawImage(F.cv, x, 0, tw, (BASE + 4) * k);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      const vl = camX - w / k / 2 - 10, vr = camX + w / k / 2 + 10;
      // chão
      const G = this.ground; for (let gx = Math.floor(vl / G.tw) * G.tw; gx < vr; gx += G.tw) c.drawImage(G.cv, gx, BASE, G.tw, H0 - BASE);
      // prédios visíveis (os de fora da câmera nem são carimbados)
      for (const p of PLACES) { const C = this.caches[p.id]; if (!C || C.x0 > vr || C.x0 + C.wu < vl) continue; c.drawImage(C.cv, C.x0, C.y0, C.wu, C.hu); }
      const t = this.t;
      // fumaça da forja (posições calculadas do tempo, sem alocar nada por quadro)
      const sm = PLACES[2]; if (sm.x + 200 > vl && sm.x - 200 < vr) {
        for (let i = 0; i < 7; i++) { const a = ((t * 0.22 + i / 7) % 1), sx = sm.x + 108 + Math.sin(a * 5 + i) * 10 + a * 40 * (this.weather === 'wind' ? 2.4 : 1), sy = BASE - 314 - a * 150, r = 9 + a * 26;
          c.globalAlpha = (1 - a) * 0.5; c.fillStyle = L.night > 0.5 ? '#5a5560' : '#b9b2aa'; c.beginPath(); c.arc(sx, sy, r, 0, 6.283); c.fill(); }
        c.globalAlpha = 1;
      }
      // bandeiras da arena
      const ar = PLACES[4]; if (ar.x + 340 > vl && ar.x - 340 < vr) for (const fx of [-270, 0, 270]) {
        const bx = ar.x + fx, by = BASE - 404, wv = this.weather === 'wind' ? 2 : 1; c.beginPath(); c.moveTo(bx, by);
        for (let i = 1; i <= 6; i++) c.lineTo(bx + i * 9, by + Math.sin(t * 5 * wv - i * 0.9) * 3 * wv + i * 0.5);
        for (let i = 6; i >= 0; i--) c.lineTo(bx + i * 9, by + 24 - i * 1.8 + Math.sin(t * 5 * wv - i * 0.9) * 3 * wv);
        c.closePath(); ink(c, this.pal.accent, 2.6);
      }
      // postes de luz entre as construções
      for (const lx of LAMPS) { if (lx < vl - 30 || lx > vr + 30) continue; box(c, lx - 3, BASE - 150, 6, 152, '#2e2620', 2); box(c, lx - 10, BASE - 2, 20, 8, '#2e2620', 2); strokes(c, [lx, BASE - 150, lx + 14, BASE - 150], 3, 1); box(c, lx + 6, BASE - 150, 18, 24, L.night > 0.35 ? '#ffd07a' : '#3a302a', 2.6); }
      c.restore();
      this.wx.drawFog(c, w, h, (BASE + 18) * k, k, camX);
    }
    /** Luz do dia/noite, janelas acesas, brilhos e clima — por cima dos personagens. */
    drawFront(c, camX, focus) {
      const w = this.w, h = this.h, k = this.k, L = this.light, t = this.t, pal = this.pal;
      if (!this.sky) return;
      const vl = camX - w / k / 2 - 40, vr = camX + w / k / 2 + 40;
      const lit = L.night > 0.3 ? smooth(0.3, 0.7, L.night) : 0, torch = Math.max(L.dusk, L.night);
      const sx = wx => (wx - camX) * k + w / 2, D = this.dark, rain = this.weather === 'rain';
      const dark = (L.night * 0.68 + (rain ? 0.07 : 0) * L.night) * (1 - this.wx.flash * 0.8);
      // luzes da camada da noite: tudo o que cabe na camada (tela + folga dos dois lados), não só o que está à vista — senão cada
      // poste que entra na tela mudaria a assinatura e a camada seria refeita a cada passo
      const dl = camX - w / k * 0.85 - 170, dr = camX + w / k * 0.85 + 170;
      if (D.begin(w, h, pal.night, dark, dark > 0.05 ? 0.3 : 0, camX * k)) {
        const f = 1;   // raio fixo: a chama desenhada tremula, a luz não (a camada da noite só é refeita quando algo muda de verdade)
        if (lit) {   // postes e janelas: buraco de luz + tom quente na própria camada da noite (sem brilho aditivo por cima)
          for (const lx of LAMPS) if (lx > dl && lx < dr) { D.hole(sx(lx + 15), (BASE - 138) * k, 165 * k, lit * 0.95, lit * 0.5); D.hole(sx(lx + 15), (BASE + 40) * k, 120 * k, lit * 0.55); }
          for (const wv of this.windows) if (wv.x < dr && wv.x + wv.w > dl) D.hole(sx(wv.x + wv.w / 2), (wv.y + wv.h / 2) * k, 70 * k, lit * 0.45, wv.kind === 'o' ? 0 : lit * 0.35);
        }
        const sm = PLACES[2]; D.hole(sx(sm.x), (BASE - 30) * k, 190 * k * f, 0.85, 0.5);
        const ac = PLACES[5]; for (const s2 of [-1, 1]) D.hole(sx(ac.x + s2 * 120), (BASE - 128) * k, 95 * k, 0.6);
        if (torch > 0.25) { const ar = PLACES[4]; for (const s2 of [-1, 1]) D.hole(sx(ar.x + s2 * 96), (BASE - 146) * k, 170 * k * f, torch * 0.95, torch * 0.55); }
        // vampiros: luar fraco sobre o vulto (posição arredondada a 24 un., para a camada não ser refeita a cada passo deles)
        for (const v of this.shades) if (v.x > dl && v.x < dr) D.hole(sx(Math.round(v.x / 24) * 24), (v.y - v.h * 0.5) * k, v.h * 0.75 * k, 0.42);
        D.draw(c);
        // o herói nunca some no escuro: um brilho pequeno que anda com ele (fora da camada da noite, senão ela seria refeita a cada passo)
        if (focus && dark > 0.15) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = dark * 0.22; const r = 120 * k; c.drawImage(this.glow, sx(focus.x) - r, (focus.y - 70) * k - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      }
      if (L.dusk > 0.05) { c.fillStyle = `rgba(255,${L.dawn > L.dusk * 0.9 ? 150 : 118},70,${(L.dusk * 0.13).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      if (rain) { c.fillStyle = 'rgba(40,52,72,.17)'; c.fillRect(0, 0, w, h); }
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      if (lit) {
        c.fillStyle = '#ffcf7a'; c.globalAlpha = lit * 0.92;
        for (const wv of this.windows) { if (wv.x > vr || wv.x + wv.w < vl) continue; if (wv.kind === 'o') { c.fillStyle = '#b79bff'; c.beginPath(); c.arc(wv.x + wv.w / 2, wv.y + wv.h / 2, wv.w / 2, 0, 6.283); c.fill(); c.fillStyle = '#ffcf7a'; } else if (wv.kind) { archP(c, wv.x + wv.w / 2, wv.y + wv.h, wv.w - 4, wv.h - 3); c.fill(); } else c.fillRect(wv.x + 2, wv.y + 2, wv.w - 4, wv.h - 4); }
        c.globalAlpha = 1; strokes(c, this._mullions(vl, vr), 2.4, lit * 0.9);
      }
      c.globalCompositeOperation = 'lighter';
      const glow = (img, x, y, r, a) => { if (a <= 0.01) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
      if (lit) for (const wv of this.windows) if (wv.kind === 'o' && wv.x < vr && wv.x + wv.w > vl) glow(this.glowV, wv.x + wv.w / 2, wv.y + wv.h / 2, 46, lit * 0.32);   // só a janela arcana brilha roxo; as outras ganham tom quente na camada da noite
      const sm = PLACES[2]; glow(this.glow, sm.x, BASE - 30, 90 + Math.sin(t * 13) * 6 + Math.sin(t * 7.3) * 4, 0.28 + L.night * 0.35 + Math.sin(t * 11) * 0.05);
      const ac = PLACES[5]; for (const s of [-1, 1]) glow(this.glowV, ac.x + s * 120, BASE - 128, 40, 0.3 + L.night * 0.45 + Math.sin(t * 2 + s) * 0.08);
      // chão molhado: cada poste e tocha se espelha na calçada (faixa alongada para baixo)
      if (rain && lit) for (const lx of LAMPS) if (lx > vl && lx < vr) { c.globalAlpha = lit * 0.32; c.drawImage(this.glow, lx + 15 - 26, BASE + 4, 52, 150); }
      // tochas do portão da arena: acesas do entardecer em diante
      if (torch > 0.25) { const ar = PLACES[4]; for (const s of [-1, 1]) { const tx = ar.x + s * 96, ty = BASE - 146; glow(this.glow, tx, ty, 56, torch * 0.55); } }
      // olhos dos vampiros acima da escuridão: dois pontos vermelhos que piscam devagar (o vulto se anuncia antes do nome)
      for (const v of this.shades) if (v.x > vl && v.x < vr && v.eye) { const bl = Math.sin(t * 1.7 + v.x) > 0.96 ? 0.15 : 1; glow(this.glowR, v.eye.x, v.eye.y, 10, (0.3 + L.night * 0.45) * bl); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      if (torch > 0.25) { const ar = PLACES[4]; for (const s of [-1, 1]) { const tx = ar.x + s * 96, ty = BASE - 140, f = Math.sin(t * 17 + s * 2) * 2; c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(tx - 6, ty); c.quadraticCurveTo(tx - 7, ty - 14, tx + f, ty - 24); c.quadraticCurveTo(tx + 7, ty - 14, tx + 6, ty); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(tx - 3, ty); c.quadraticCurveTo(tx - 3, ty - 8, tx + f * 0.6, ty - 14); c.quadraticCurveTo(tx + 3, ty - 8, tx + 3, ty); c.fill(); } }
      c.restore();
      // clima em espaço de tela (src/render/sky.js)
      this.wx.drawFront(c, w, h, BASE * k, k);
    }
    _mullions(vl, vr) { const s = this._mseg || (this._mseg = []); s.length = 0; for (const wv of this.windows) { if (wv.kind === 'o' || wv.x > vr || wv.x + wv.w < vl) continue; s.push(wv.x + wv.w / 2, wv.y + 4, wv.x + wv.w / 2, wv.y + wv.h, wv.x, wv.y + wv.h * 0.55, wv.x + wv.w, wv.y + wv.h * 0.55); } return s; }
    /** O que está sob um ponto do mundo (clique/toque). */
    placeAt(wx, wy) { for (const p of PLACES) if (Math.abs(wx - p.x) < p.w / 2 && wy > BASE - p.h && wy < BASE + 30) return p; return null; }
  }
  Plaza.PLACES = PLACES; Plaza.WORLD_W = WORLD_W; Plaza.BASE = BASE; Plaza.WALK = WALK; Plaza.NPC_Y = NPC_Y; Plaza.H0 = H0;
  R.Plaza = Plaza;
})(typeof window !== 'undefined' ? window : globalThis);
