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
    { id: 'board', role: null, x: 3265, w: 190, h: 240, name: 'Quadro da Cidade', icon: 'scroll', verb: 'Contratos, procurado e bicos' },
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
// ---------- horizonte (parallax 0.3) e muralha (parallax 0.55): o fundo de cada povo ----------
  // Pedido: "a cidade da costa não tem uma praia no fundo, a cidade dos anões, orks, humanos não tem muros atrás". Antes as quatro
  // cidades tinham o mesmo fundo (uma serra e um casario enevoado, só trocando a cor). Agora cada uma tem o seu horizonte e, numa
  // camada do meio, a sua muralha, pintados uma vez em tiles que se repetem (nada disso custa por quadro além de dois carimbos).
  // Tudo que cruza a borda do tile é desenhado também em x ± tw, para emendar sem costura.
  // lights: o que acende à noite (farol, braseiros, janelas), em unidades do tile; o drawFront brilha por cima da camada da noite.
  // Recortes, para não carimbar pixel que nunca aparece (medido num celular simulado: as duas camadas inteiras subiram o quadro
  // mediano de 50 para 67–100 ms; o custo era a área transparente, não o código): o horizonte só vai até o topo da cortina da
  // muralha (abaixo disso a muralha cobre tudo, ela é contínua), e da muralha só a faixa da cortina e os retângulos das torres.
  // far: [topo, pé] do horizonte; wall: topo das torres, topo da faixa da cortina e quanto a torre ocupa para cada lado do centro.
  const BACK = {
    marble: { far: [40, BASE - 118], top: BASE - 342, strip: BASE - 138, l: 62, r: 62 },
    rock: { far: [0, BASE - 196], top: BASE - 370, strip: BASE - 244, l: 66, r: 94 },
    stone: { far: [0, BASE - 248], top: BASE - 372, strip: BASE - 277, l: 70, r: 70 },
    wood: { far: [0, BASE - 140], top: BASE - 382, strip: BASE - 190, l: 46, r: 46 },
  };
  function paintFar(c, S, tw, lights) {
    const pal = S.pal, R0 = AoB.makeRng(AoB.hashStr(S.arch + 'far')), r = () => R0.next();
    const wrap = (fn, x) => { fn(x); fn(x - tw); fn(x + tw); }, haze = (col, k) => mixc(col, pal.skyMid, k);
    // serra: a última ponta igual à primeira para o tile emendar; devolve as alturas (as pares são os picos quando jag)
    const ridge = (col, y0, amp, n, jag, ph) => {
      const pts = []; for (let i = 0; i <= n; i++) pts.push(y0 - amp * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + ph))) * (jag && i % 2 ? 0.55 : 1));
      pts[n] = pts[0]; c.beginPath(); c.moveTo(0, BASE + 4);
      for (let i = 0; i <= n; i++) { const x = tw * i / n; if (jag || !i) c.lineTo(x, pts[i]); else c.quadraticCurveTo(tw * (i - 0.5) / n, Math.min(pts[i - 1], pts[i]) - amp * 0.3, x, pts[i]); }
      c.lineTo(tw, BASE + 4); c.closePath(); c.fillStyle = col; c.fill(); return pts;
    };
    if (S.arch === 'marble') {           // Porto Helênico: o mar com ilhas e barcos, um promontório com farol e a praia
      const HZ = BASE - 320, SH = BASE - 185;
      // mar em faixas chapadas (o traço do jogo não usa degradê): enevoado no horizonte, fundo no meio, verde-água no raso
      const band = (col, y, amp, ph) => { c.beginPath(); c.moveTo(0, SH + 4); for (let x = 0; x <= tw; x += 20) c.lineTo(x, y + Math.sin(x / tw * 6.283 * 7 + ph) * amp); c.lineTo(tw, SH + 4); c.closePath(); c.fillStyle = col; c.fill(); };
      band(mixc(pal.accent, pal.skyLow, 0.42), HZ, 0, 0); band(mixc(pal.accent, pal.skyMid, 0.28), HZ + 20, 1.5, 1);
      band(sh(pal.accent, -0.04), HZ + 58, 2.5, 2); band(mixc(pal.accent, '#5fc4b6', 0.5), SH - 26, 3, 3);
      strokes(c, [0, HZ, tw, HZ], 1.5, 0.25);
      // ilhas no horizonte
      for (let i = 0; i < 3; i++) { const x = 420 + i * 330 + r() * 90, w = 70 + r() * 100, h = 9 + r() * 14; wrap(xx => { c.beginPath(); c.moveTo(xx - w, HZ + 1); c.quadraticCurveTo(xx - w * 0.3, HZ - h * 1.4, xx, HZ - h); c.quadraticCurveTo(xx + w * 0.45, HZ - h * 0.8, xx + w, HZ + 1); c.closePath(); c.fillStyle = haze('#6f8466', 0.62); c.fill(); }, x); }
      // brilhos na água: pequenos perto do horizonte, compridos perto da praia
      c.fillStyle = 'rgba(255,255,255,.42)';
      for (let i = 0; i < 80; i++) { const f = r(), y = HZ + 5 + f * f * (SH - HZ - 34), l = 5 + (y - HZ) / (SH - HZ) * 26; c.fillRect(r() * (tw - l), y, l, 1.4 + f); }
      const boat = (x, wl, s) => {
        c.fillStyle = 'rgba(20,40,70,.25)'; c.fillRect(x - 10 * s, wl + 0.5 * s, 21 * s, 2.5 * s);
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x - 28 * s, wl + s, 14 * s, 1.3 * s);
        poly(c, [x - 12 * s, wl - 5 * s, x + 13 * s, wl - 5 * s, x + 9 * s, wl + 0.5 * s, x - 8 * s, wl + 0.5 * s]); ink(c, '#6a4a32', 1.3);
        c.fillStyle = '#3a2e24'; c.fillRect(x, wl - 25 * s, 1.8 * s, 20 * s);
        poly(c, [x + 3 * s, wl - 24 * s, x + 3 * s, wl - 7 * s, x + 15 * s, wl - 8 * s]); ink(c, '#f4ecd8', 1.1);
        poly(c, [x - s, wl - 19 * s, x - s, wl - 7 * s, x - 10 * s, wl - 8 * s]); ink(c, '#e6dcc4', 1.1);
      };
      boat(760, HZ + 13, 0.5); boat(1210, HZ + 40, 0.8);
      // promontório: penhasco, capim no topo, casinhas brancas de cúpula azul, ciprestes e o farol na ponta
      const hx = 240, top = [[hx - 170, BASE - 262], [hx - 60, BASE - 284], [hx + 60, BASE - 270], [hx + 200, BASE - 244], [hx + 290, BASE - 212]];
      c.beginPath(); c.moveTo(hx - 190, SH + 2); c.lineTo(top[0][0], top[0][1]); c.quadraticCurveTo(hx - 120, BASE - 290, top[1][0], top[1][1]); c.quadraticCurveTo(hx, BASE - 280, top[2][0], top[2][1]);
      c.quadraticCurveTo(hx + 140, BASE - 262, top[3][0], top[3][1]); c.quadraticCurveTo(hx + 250, BASE - 232, top[4][0], top[4][1]); c.quadraticCurveTo(hx + 360, BASE - 190, hx + 430, SH + 2); c.closePath(); ink(c, haze('#a38d68', 0.3), 2);
      strokes(c, [hx - 150, BASE - 250, hx - 140, BASE - 215, hx - 100, BASE - 262, hx - 92, BASE - 228, hx + 240, BASE - 205, hx + 250, BASE - 192], 1.5, 0.25);
      c.beginPath(); c.moveTo(top[0][0], top[0][1]); c.quadraticCurveTo(hx - 120, BASE - 290, top[1][0], top[1][1]); c.quadraticCurveTo(hx, BASE - 280, top[2][0], top[2][1]); c.quadraticCurveTo(hx + 140, BASE - 262, top[3][0], top[3][1]); c.quadraticCurveTo(hx + 250, BASE - 232, top[4][0], top[4][1]);
      c.lineWidth = 9; c.strokeStyle = haze('#7d9a58', 0.3); c.stroke(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      for (const [x, y, w, dome] of [[hx - 20, BASE - 280, 22, 1], [hx + 14, BASE - 277, 18, 0], [hx + 52, BASE - 272, 24, 0], [hx + 96, BASE - 266, 18, 1], [hx + 138, BASE - 258, 22, 0], [hx + 178, BASE - 248, 18, 0], [hx + 226, BASE - 234, 20, 1]]) {
        const hh = 13 + (w % 5); box(c, x - w / 2, y - hh, w, hh, haze('#f6f0e2', 0.15), 1.4); c.fillStyle = '#3a3a48'; c.fillRect(x - 2, y - hh * 0.6, 4, 5);
        if (dome) { c.beginPath(); c.arc(x, y - hh, w * 0.32, Math.PI, 0); c.closePath(); ink(c, haze(pal.accent, 0.15), 1.3); }
      }
      for (const x of [hx - 120, hx - 95, hx + 118, hx + 262]) { const y = x < hx ? BASE - 284 : x < hx + 200 ? BASE - 260 : BASE - 226; c.beginPath(); c.ellipse(x, y - 15, 5, 17, 0, 0, 6.283); ink(c, haze('#3d5a3a', 0.28), 1.2); }
      const lx = hx - 150, ly = BASE - 268;
      poly(c, [lx - 9, ly, lx + 9, ly, lx + 6, ly - 66, lx - 6, ly - 66]); ink(c, haze('#f4eee0', 0.12), 1.6);
      for (const yy of [ly - 20, ly - 46]) { c.fillStyle = haze(pal.roof, 0.12); c.fillRect(lx - 7.5, yy, 15, 8); }
      box(c, lx - 10, ly - 70, 20, 5, '#4b4038', 1.3); box(c, lx - 6, ly - 84, 12, 14, '#ffe6a0', 1.4); poly(c, [lx - 8, ly - 84, lx + 8, ly - 84, lx, ly - 94]); ink(c, haze(pal.roof, 0.1), 1.3);
      lights.push({ u: lx, y: ly - 77, r: 70, a: 1 }, { u: lx, y: ly - 77, r: 22, a: 1 });
      for (const [x, y, w] of [[hx + 20, BASE - 276, 22], [hx + 96, BASE - 262, 18], [hx + 178, BASE - 244, 18]]) lights.push({ u: x, y: y - 8, r: 16, a: 0.7 });
      // galera perto da praia: casco comprido, remos, faixa pintada e vela quadrada listrada
      const gx = 900, wl = SH - 34, s = 1.2;
      c.fillStyle = 'rgba(20,40,70,.25)'; c.fillRect(gx - 42 * s, wl + s, 84 * s, 3 * s);
      const oars = []; for (let i = -4; i <= 4; i++) oars.push(gx + i * 7 * s, wl - 4 * s, gx + i * 7 * s - 5 * s, wl + 5 * s); strokes(c, oars, 1.4, 0.9);
      c.beginPath(); c.moveTo(gx - 40 * s, wl - 9 * s); c.lineTo(gx + 34 * s, wl - 9 * s); c.quadraticCurveTo(gx + 44 * s, wl - 12 * s, gx + 46 * s, wl - 21 * s); c.quadraticCurveTo(gx + 41 * s, wl - 2 * s, gx + 30 * s, wl); c.lineTo(gx - 34 * s, wl); c.quadraticCurveTo(gx - 40 * s, wl - 3 * s, gx - 40 * s, wl - 9 * s); c.closePath(); ink(c, '#7a4a2a', 1.6);
      c.fillStyle = pal.accent; c.fillRect(gx - 36 * s, wl - 7 * s, 68 * s, 2 * s);
      c.fillStyle = '#3a2e24'; c.fillRect(gx - s, wl - 46 * s, 2 * s, 37 * s);
      c.beginPath(); c.rect(gx - 15 * s, wl - 44 * s, 30 * s, 25 * s); c.fillStyle = '#efe3c8'; c.fill(); c.fillStyle = sh(pal.roof, 0.05); c.fillRect(gx - 15 * s, wl - 36 * s, 30 * s, 7 * s); c.beginPath(); c.rect(gx - 15 * s, wl - 44 * s, 30 * s, 25 * s); ink(c, null, 1.4);
      // praia: areia clara, faixa molhada e a espuma da onda (período que fecha o tile)
      c.fillStyle = mixc(pal.ground, '#f6e8c4', 0.5); c.fillRect(0, SH, tw, BASE + 4 - SH);
      c.beginPath(); c.moveTo(0, SH - 2); for (let x = 0; x <= tw; x += 14) c.lineTo(x, SH + 8 + Math.sin(x / tw * 6.283 * 9) * 3); c.lineTo(tw, SH - 2); c.closePath(); c.fillStyle = mixc(pal.ground, '#8fb6b0', 0.35); c.fill();
      c.beginPath(); for (let x = 0; x <= tw; x += 10) { const y = SH + 1 + Math.sin(x / tw * 6.283 * 13) * 2; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 40; i++) c.fillRect(r() * tw, SH - 6 + r() * 5, 3 + r() * 6, 1.4);
      // na areia: barcos de pesca puxados, pedras, redes secando
      for (const [x, fl] of [[600, 1], [1080, -1]]) { const y = BASE - 150; poly(c, [x - 22 * fl, y - 10, x + 22 * fl, y - 13, x + 16 * fl, y, x - 18 * fl, y]); ink(c, '#7d5536', 1.5); c.fillStyle = haze(pal.accent, 0.1); c.fillRect(Math.min(x - 20 * fl, x + 20 * fl), y - 9, 40, 2); }
      for (let i = 0; i < 9; i++) { const x = r() * tw, y = BASE - 160 + r() * 22, rr = 3 + r() * 5; c.beginPath(); c.ellipse(x, y, rr * 1.3, rr, 0, Math.PI, 0); c.closePath(); ink(c, haze('#8f8a80', 0.2), 1.2); }
      for (const x of [700, 1300]) { strokes(c, [x, BASE - 140, x, BASE - 176, x + 46, BASE - 140, x + 46, BASE - 176], 2.4, 1, '#5a4030'); c.beginPath(); c.moveTo(x, BASE - 172); c.quadraticCurveTo(x + 23, BASE - 150, x + 46, BASE - 172); c.lineWidth = 1.2; c.strokeStyle = 'rgba(60,50,40,.7)'; c.stroke(); }
      return;
    }
    if (S.arch === 'rock') {             // Gorkhal: picos vermelhos, um vulcão aceso e fortes de vigia nas cristas
      ridge(haze(pal.wall2, 0.72), BASE - 300, 90, 12, true, 0.7);
      const vx = 860;
      c.beginPath(); c.moveTo(vx - 380, BASE + 4); c.lineTo(vx - 48, BASE - 384); c.lineTo(vx + 48, BASE - 384); c.lineTo(vx + 400, BASE + 4); c.closePath(); c.fillStyle = haze(sh(pal.wall2, -0.18), 0.48); c.fill();
      strokes(c, [vx - 20, BASE - 382, vx - 44, BASE - 330, vx - 44, BASE - 330, vx - 32, BASE - 290, vx + 14, BASE - 382, vx + 40, BASE - 320, vx + 40, BASE - 320, vx + 70, BASE - 280], 3, 0.75, '#ff8a3a');
      c.beginPath(); c.ellipse(vx, BASE - 384, 46, 6, 0, 0, 6.283); c.fillStyle = '#ffb054'; c.fill();
      for (let i = 0; i < 9; i++) { c.globalAlpha = 0.8 - i * 0.06; c.beginPath(); c.arc(vx + i * 16 + i * i * 2.5, BASE - 398 - i * 15, 13 + i * 5, 0, 6.283); c.fillStyle = haze('#6a5a58', 0.25); c.fill(); }
      c.globalAlpha = 1; lights.push({ u: vx, y: BASE - 386, r: 90, a: 0.85 });
      const pts = ridge(haze(pal.wall2, 0.4), BASE - 255, 70, 9, true, 2.1);
      for (const i of [2, 6]) { const x = Math.round(tw * i / 9), y = pts[i] + 4;
        wrap(xx => { box(c, xx - 22, y - 30, 44, 32, haze(pal.wall, 0.42), 1.6); for (let k2 = 0; k2 < 4; k2++) { poly(c, [xx - 22 + k2 * 11, y - 30, xx - 11 + k2 * 11, y - 30, xx - 16.5 + k2 * 11, y - 44]); ink(c, haze('#e8dcc4', 0.3), 1.2); }
          c.fillStyle = '#2a1a14'; c.fillRect(xx - 4, y - 20, 8, 10); c.fillStyle = '#2a1d16'; c.fillRect(xx + 18, y - 64, 2, 36); poly(c, [xx + 20, y - 64, xx + 36, y - 60, xx + 20, y - 52]); ink(c, pal.accent, 1); }, x);
        lights.push({ u: x, y: y - 15, r: 24, a: 0.8 });
      }
      return;
    }
    if (S.arch === 'stone') {            // Kharzum: picos nevados e um salão escavado na montanha, com estátuas e janelas acesas
      const n = 10, back = ridge(haze(pal.wall2, 0.7), BASE - 310, 100, n, true, 0.4), dx = tw / n, f = 0.34, snow = mixc('#f4f6fa', pal.skyMid, 0.22);
      for (let i = 0; i < n; i += 2) { const x = dx * i, y = back[i], yl = back[(i + n - 1) % n], yr = back[i + 1];
        wrap(xx => { poly(c, [xx, y, xx + dx * f, y + (yr - y) * f, xx + dx * f * 0.62, y + (yr - y) * f * 0.72, xx + dx * f * 0.3, y + (yr - y) * f * 1.02, xx, y + (yr - y) * f * 0.66, xx - dx * f * 0.3, y + (yl - y) * f * 0.98, xx - dx * f * 0.62, y + (yl - y) * f * 0.74, xx - dx * f, y + (yl - y) * f]); c.fillStyle = snow; c.fill(); }, x); }
      const mx = 760, mt = BASE - 372, col = haze(pal.wall2, 0.42);
      c.beginPath(); c.moveTo(mx - 420, BASE + 4); c.lineTo(mx - 230, mt + 10); c.lineTo(mx - 150, mt); c.lineTo(mx + 160, mt); c.lineTo(mx + 250, mt + 14); c.lineTo(mx + 440, BASE + 4); c.closePath(); c.fillStyle = col; c.fill();
      // fachada lavrada: colunas, frontão, porta grande, duas estátuas de anão com machado, fileira de janelas
      const fy = BASE - 250, ft = BASE - 356; box(c, mx - 130, ft, 260, fy - ft, haze(pal.wall, 0.36), 1.8);
      poly(c, [mx - 142, ft, mx + 142, ft, mx + 112, ft - 14, mx - 112, ft - 14]); ink(c, haze(pal.wall, 0.3), 1.6);
      strokes(c, [mx - 112, ft + 6, mx - 112, fy, mx + 112, ft + 6, mx + 112, fy, mx - 130, ft + 22, mx + 130, ft + 22], 1.6, 0.4);
      c.beginPath(); c.moveTo(mx - 30, fy); c.lineTo(mx - 30, fy - 46); c.lineTo(mx - 18, fy - 62); c.lineTo(mx + 18, fy - 62); c.lineTo(mx + 30, fy - 46); c.lineTo(mx + 30, fy); c.closePath(); ink(c, '#1d1a20', 1.6);
      for (const sx of [-1, 1]) { const x = mx + sx * 70; box(c, x - 12, fy - 52, 24, 52, haze(pal.wall2, 0.3), 1.4); poly(c, [x - 12, fy - 52, x + 12, fy - 52, x, fy - 30]); ink(c, haze('#c9b49a', 0.3), 1.2); box(c, x - 9, fy - 70, 18, 18, haze(pal.wall2, 0.3), 1.4);
        poly(c, [x - 10, fy - 70, x + 10, fy - 70, x + 8, fy - 78, x - 8, fy - 78]); ink(c, haze('#7a7a86', 0.3), 1.2); strokes(c, [x + sx * 16, fy - 8, x + sx * 16, fy - 66], 2.4, 0.9); poly(c, [x + sx * 16, fy - 66, x + sx * 28, fy - 70, x + sx * 28, fy - 54, x + sx * 16, fy - 58]); ink(c, haze('#9a9aa6', 0.2), 1.2); }
      for (let i = -2; i <= 2; i++) { c.fillStyle = '#1d1a20'; c.fillRect(mx + i * 34 - 5, ft + 34, 10, 14); lights.push({ u: mx + i * 34, y: ft + 41, r: 18, a: 0.75 }); }
      lights.push({ u: mx, y: fy - 28, r: 62, a: 0.9 });
      for (const vx of [mx - 190, mx + 200]) { box(c, vx - 7, mt - 30, 14, 34, haze(pal.wall2, 0.3), 1.4); for (let i = 0; i < 6; i++) { c.globalAlpha = 0.75 - i * 0.1; c.beginPath(); c.arc(vx + i * 9, mt - 40 - i * 14, 8 + i * 3.5, 0, 6.283); c.fillStyle = haze('#9a96a0', 0.2); c.fill(); } c.globalAlpha = 1; }
      return;
    }
    // Sylvaneth: colinas e árvores gigantes com casas nos galhos e pontes de corda entre elas
    ridge(haze(pal.roof, 0.6), BASE - 235, 70, 7, false, 0.3);
    const huts = [];
    for (let i = 0; i < 4; i++) {
      const x = 150 + i * 340 + r() * 70, tw2 = 44 + r() * 18, cb = 150 + r() * 34, bark = haze('#6e5438', 0.42), leafA = haze(pal.roof, 0.42), leafB = haze(sh(pal.roof, 0.12), 0.46);
      poly(c, [x - tw2 / 2 - 14, BASE + 4, x - tw2 / 2, BASE - 120, x - tw2 * 0.34, cb, x + tw2 * 0.34, cb, x + tw2 / 2, BASE - 120, x + tw2 / 2 + 14, BASE + 4]); ink(c, bark, 1.6);
      strokes(c, [x - 6, BASE - 30, x - 4, cb + 30, x + 8, BASE - 60, x + 7, cb + 50], 1.4, 0.3);
      strokes(c, [x, cb + 26, x - 62, cb - 18, x, cb + 40, x + 66, cb - 8], 7, 1, bark);
      for (let k2 = 0; k2 < 8; k2++) { const a = k2 / 8 * 6.283, cx = x + Math.cos(a) * (58 + r() * 26), cy = cb - 52 + Math.sin(a) * 34 - r() * 20; c.beginPath(); c.arc(cx, cy, 42 + r() * 26, 0, 6.283); ink(c, k2 % 2 ? leafA : leafB, 1.4); }
      c.beginPath(); c.arc(x, cb - 70, 56, 0, 6.283); c.fillStyle = leafB; c.fill();
      const hx = x + (i % 2 ? -1 : 1) * (tw2 / 2 + 10), hy = BASE - 205 - r() * 24; huts.push([hx, hy]);
      box(c, hx - 15, hy - 18, 30, 18, haze(pal.wall, 0.36), 1.4); poly(c, [hx - 20, hy - 17, hx + 20, hy - 17, hx, hy - 36]); ink(c, haze(pal.roof, 0.3), 1.3); box(c, hx - 18, hy, 36, 4, bark, 1.2);
      c.fillStyle = '#2b2a1e'; c.fillRect(hx - 4, hy - 13, 8, 8); lights.push({ u: hx, y: hy - 9, r: 26, a: 0.85 });
    }
    for (let i = 0; i < huts.length - 1; i++) { const [ax, ay] = huts[i], [bx, by] = huts[i + 1]; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + 28, bx, by); c.lineWidth = 2; c.strokeStyle = haze('#5a4632', 0.3); c.stroke(); }
  }
  // Muralha: opaca (pintada chapada, sem transparência), um pouco de céu na cor para ficar atrás dos prédios sem competir com eles,
  // traço mais fino que o das fachadas (está mais longe). Torres em quatro trechos iguais do tile, nunca na borda.
  function paintWall(c, S, TW, lights) {
    const pal = S.pal, R0 = AoB.makeRng(AoB.hashStr(S.arch + 'muro')), r = () => R0.next(), fog = (col, k = 0.08) => mixc(col, pal.skyMid, k), LW = 2.2, P = TW / 4;
    const towers = []; for (let i = 0; i < 4; i++) towers.push(Math.round(P * i + P * (0.35 + r() * 0.3)));
    const flame = (x, y, s) => { c.beginPath(); c.moveTo(x - 6 * s, y); c.quadraticCurveTo(x - 7 * s, y - 10 * s, x, y - 20 * s); c.quadraticCurveTo(x + 7 * s, y - 10 * s, x + 6 * s, y); c.closePath(); c.fillStyle = '#ff9a3c'; c.fill(); c.beginPath(); c.moveTo(x - 3 * s, y); c.quadraticCurveTo(x - 3 * s, y - 6 * s, x, y - 11 * s); c.quadraticCurveTo(x + 3 * s, y - 6 * s, x + 3 * s, y); c.closePath(); c.fillStyle = '#ffe08a'; c.fill(); };
    if (S.arch === 'marble') {           // Porto: muralha baixa de mármore (para a praia aparecer por cima), torres de telha e estandartes
      const top = BASE - 120, col = fog(pal.wall), dk = fog(pal.wall2), mer = 24;
      c.fillStyle = col; c.fillRect(0, top, TW, BASE + 4 - top);
      const segs = []; for (let y = top + 34; y < BASE; y += 26) segs.push(0, y, TW, y); strokes(c, segs, 1.2, 0.16);
      c.fillStyle = dk; c.fillRect(0, top, TW, 7);
      for (let x = 0; x < TW; x += mer) box(c, x + 4.5, top - 15, mer - 9, 16, col, LW);
      strokes(c, [0, top, TW, top], LW, 1);
      for (const tx of towers) {
        const w = 78, y0 = BASE - 280;
        box(c, tx - w / 2, y0, w, BASE + 4 - y0, col, LW); c.fillStyle = dk; c.fillRect(tx + w / 2 - 14, y0 + 2, 12, BASE + 2 - y0);
        for (const yy of [y0 + 26, y0 + 176]) { c.fillStyle = '#2a2420'; c.fillRect(tx - 3, yy, 6, 22); }
        poly(c, [tx - w / 2 - 8, y0 + 2, tx + w / 2 + 8, y0 + 2, tx, y0 - 34]); ink(c, fog(pal.roof, 0.16), LW);
        strokes(c, [tx - 22, y0 - 4, tx - 6, y0 - 26, tx + 22, y0 - 4, tx + 6, y0 - 26, tx, y0 - 2, tx, y0 - 28], 1.4, 0.3);
        c.fillStyle = '#3a2e24'; c.fillRect(tx - 1, y0 - 58, 2.4, 26); poly(c, [tx + 1.4, y0 - 58, tx + 20, y0 - 53, tx + 1.4, y0 - 47]); ink(c, fog(pal.accent, 0.1), 1.2);
        const bx = tx - 15, by = y0 + 58; poly(c, [bx, by, bx + 30, by, bx + 30, by + 78, bx + 15, by + 68, bx, by + 78]); ink(c, fog(pal.accent, 0.1), LW);
        c.fillStyle = '#f4ecd8'; c.fillRect(bx, by + 10, 30, 4); c.beginPath(); c.arc(bx + 15, by + 36, 8, 0, 6.283); c.strokeStyle = '#f4ecd8'; c.lineWidth = 2.4; c.stroke();
        strokes(c, [tx - w / 2, y0 + 156, tx - w / 2 - 12, y0 + 156], 2.4, 1, IRON); box(c, tx - w / 2 - 18, y0 + 158, 11, 14, '#3a302a', 1.4);
        lights.push({ u: tx - w / 2 - 12.5, y: y0 + 165, r: 44, a: 0.9, flick: 1 });
      }
      return towers;
    }
    if (S.arch === 'rock') {             // Gorkhal: base de pedra bruta, paliçada de troncos apontados, caveiras, torres de vigia
      const st = BASE - 120, pt = BASE - 225, wood = fog('#7a5434'), wood2 = fog('#5a3c26'), stone = fog(pal.wall2), stone2 = fog(pal.wall);
      for (const tx of towers) {
        const pl = BASE - 270, w = 100;
        for (const dx of [-40, 40]) box(c, tx + dx - 5, pl, 10, pt - pl + 30, wood2, 1.8);
        strokes(c, [tx - 40, pl + 12, tx + 40, pt + 20, tx + 40, pl + 12, tx - 40, pt + 20], 4, 0.9, fog('#4a3020'));
        box(c, tx - w / 2, pl - 6, w, 14, wood, 1.8);
        box(c, tx - 34, pl - 50, 68, 44, wood2, 1.8); c.fillStyle = '#1e140e'; c.fillRect(tx - 20, pl - 40, 40, 14);
        poly(c, [tx - 46, pl - 48, tx + 46, pl - 48, tx, pl - 86]); ink(c, fog('#4b3a30'), 1.8);
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(tx + s * 38, pl - 52); c.quadraticCurveTo(tx + s * 62, pl - 60, tx + s * 58, pl - 86); c.quadraticCurveTo(tx + s * 52, pl - 66, tx + s * 28, pl - 58); c.closePath(); ink(c, '#efe6d0', 1.5); }
        c.fillStyle = '#2a1d16'; c.fillRect(tx + 52, pl - 96, 3, 96);
        poly(c, [tx + 55, pl - 94, tx + 86, pl - 88, tx + 79, pl - 72, tx + 88, pl - 56, tx + 55, pl - 60]); ink(c, fog(pal.accent, 0.1), 1.6);
        c.beginPath(); c.arc(tx + 70, pl - 76, 7, 0.4, 2.7); c.lineWidth = 3; c.strokeStyle = '#f1e8d2'; c.stroke();
        poly(c, [tx - 40, pl - 6, tx - 22, pl - 6, tx - 25, pl - 14, tx - 37, pl - 14]); ink(c, IRON, 1.3); flame(tx - 31, pl - 13, 0.9);
        lights.push({ u: tx - 31, y: pl - 22, r: 54, a: 1, flick: 1 });
      }
      c.fillStyle = stone; c.fillRect(0, st, TW, BASE + 4 - st);
      // pedra bruta em fiadas: cada fiada fecha exatamente no tile e cada pedra é desenhada também em x - TW (emenda sem costura)
      for (let y = st, row = 0; y < BASE + 4; y += 24, row++) { const o = row % 2 ? 22 : 0; let x = o;
        while (x < TW + o - 1) { let w = 30 + r() * 28; if (TW + o - (x + w) < 30) w = TW + o - x; const p = [x + 1.5, y + 1.5 + r() * 3, x + w - 1.5, y + 1 + r() * 3, x + w - 1 - r() * 3, y + 23, x + 1 + r() * 3, y + 23], fill = r() < 0.3 ? stone2 : stone;
          for (const off of [0, -TW]) { c.save(); c.translate(off, 0); poly(c, p); ink(c, fill, 1.5); c.restore(); } x += w; } }
      for (let x = 0, i = 0; x < TW; x += 20, i++) { const h = pt - r() * 16; c.beginPath(); c.moveTo(x, st + 6); c.lineTo(x, h + 10); c.lineTo(x + 10, h); c.lineTo(x + 20, h + 10); c.lineTo(x + 20, st + 6); c.closePath(); ink(c, i % 3 ? wood : wood2, 1.8);
        if (i % 9 === 4) { c.beginPath(); c.arc(x + 10, h + 4, 6.5, 0, 6.283); ink(c, '#ebe2cc', 1.4); c.fillStyle = '#2a1d16'; c.fillRect(x + 6.5, h + 2.5, 2.6, 2.6); c.fillRect(x + 11, h + 2.5, 2.6, 2.6); } }
      for (const y of [pt + 40, st - 24]) { c.fillStyle = wood2; c.fillRect(0, y, TW, 9); strokes(c, [0, y, TW, y, 0, y + 9, TW, y + 9], 1.8, 1); }
      const rope = []; for (let x = 10; x < TW; x += 40) rope.push(x, pt + 38, x + 4, pt + 51, x, st - 26, x + 4, st - 13); strokes(c, rope, 2, 0.8, '#c9b28a');
      strokes(c, [0, st + 2, TW, st + 2], 1.8, 1);
      return towers;
    }
    if (S.arch === 'stone') {            // Kharzum: blocos lavrados enormes, faixa de runas, ameias largas, torres com braseiros
      const top = BASE - 250, col = fog(pal.wall), dk = fog(pal.wall2), bw = 66, bh = 34;
      const blockLines = (x0, x1, y0) => { const dark = [], lite = []; for (let y = y0, row = 0; y < BASE + 4; y += bh, row++) { const o = row % 2 ? bw / 2 : 0; dark.push(x0, y, x1, y); for (let x = x0 + o - bw; x <= x1; x += bw) { if (x > x0) dark.push(x, y, x, Math.min(BASE + 4, y + bh)); lite.push(Math.max(x0, x + 3), y + 3, Math.min(x1, x + bw - 4), y + 3); if (x + 3 > x0) lite.push(x + 3, y + 3, x + 3, y + bh - 4); } } strokes(c, dark, 2, 0.32); strokes(c, lite, 2, 0.16, '#ffffff'); };
      c.fillStyle = col; c.fillRect(0, top, TW, BASE + 4 - top); blockLines(0, TW, top + 10);
      const rb = top + 64; c.fillStyle = dk; c.fillRect(0, rb, TW, 24); strokes(c, [0, rb, TW, rb, 0, rb + 24, TW, rb + 24], 1.8, 0.9);
      const G = [[0, 0, 0, 14, 0, 4, 8, 0], [0, 0, 8, 14, 8, 0, 0, 14], [0, 7, 8, 7, 4, 0, 4, 14], [0, 0, 8, 0, 4, 0, 4, 14], [0, 14, 4, 0, 4, 0, 8, 14]], rs = [];
      for (let x = 14, i = 0; x < TW; x += 44, i++) { const gl = G[(i * 7 + (i >> 2)) % G.length]; for (let j = 0; j < gl.length; j += 4) rs.push(x + gl[j], rb + 5 + gl[j + 1], x + gl[j + 2], rb + 5 + gl[j + 3]); }
      strokes(c, rs, 2.4, 0.95, fog(pal.accent, 0.06));
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, top, TW, 8);
      for (let x = 13; x < TW; x += 66) box(c, x, top - 24, 40, 25, col, LW);
      strokes(c, [0, top, TW, top], LW, 1);
      for (const tx of towers) {
        const w = 116, y0 = BASE - 315;
        box(c, tx - w / 2, y0, w, BASE + 4 - y0, col, LW); blockLines(tx - w / 2, tx + w / 2, y0 + 10);
        c.fillStyle = dk; c.fillRect(tx + w / 2 - 16, y0 + 2, 14, BASE + 2 - y0);
        box(c, tx - w / 2 - 8, y0 - 14, w + 16, 16, col, LW);
        for (let i = 0; i < 4; i++) box(c, tx - w / 2 - 8 + i * 36, y0 - 36, 24, 22, col, LW);
        const bx = tx - 18, by = y0 + 44; poly(c, [bx, by, bx + 36, by, bx + 36, by + 94, bx + 18, by + 82, bx, by + 94]); ink(c, fog('#2c2a34', 0.14), LW);
        poly(c, [bx + 6, by + 28, bx + 30, by + 28, bx + 27, by + 36, bx + 22, by + 37, bx + 24, by + 50, bx + 12, by + 50, bx + 14, by + 37, bx + 8, by + 35]); ink(c, fog(pal.accent, 0.08), 1.2);
        for (const s of [-1, 1]) { const fx = tx + s * (w / 2 - 4), fy = y0 - 36; poly(c, [fx - 9, fy, fx + 9, fy, fx + 6, fy + 8, fx - 6, fy + 8]); ink(c, IRON, 1.3); flame(fx, fy + 1, 0.85); lights.push({ u: fx, y: fy - 8, r: 50, a: 1, flick: 1 }); }
      }
      return towers;
    }
    // Sylvaneth: cerca viva — sebe por trás, arcos de madeira clara na frente, cipó por cima, torres-agulha com telhado de folha
    const top = BASE - 165, wood = fog(pal.wall), wood2 = fog(pal.wall2), leaf = fog(pal.roof, 0.2), leaf2 = fog(sh(pal.roof, 0.15), 0.2);
    for (const tx of towers) {
      const w = 56, y0 = BASE - 300;
      poly(c, [tx - w / 2, BASE + 4, tx - w / 2 + 7, y0, tx + w / 2 - 7, y0, tx + w / 2, BASE + 4]); ink(c, wood, LW);
      strokes(c, [tx - 10, y0 + 20, tx - 12, BASE, tx + 6, y0 + 40, tx + 8, BASE], 1.4, 0.25);
      c.fillStyle = wood2; c.fillRect(tx + w / 2 - 17, y0 + 2, 10, BASE + 2 - y0);
      c.beginPath(); c.arc(tx, y0 + 52, 9, 0, 6.283); ink(c, '#2b2a1e', 1.6); lights.push({ u: tx, y: y0 + 52, r: 34, a: 0.8 });
      box(c, tx - w / 2 - 8, y0 + 92, w + 16, 8, wood2, 1.6);
      strokes(c, [tx + w / 2 + 2, y0 + 100, tx + w / 2 + 2, y0 + 118], 1.4, 1); box(c, tx + w / 2 - 3, y0 + 118, 10, 13, '#3a3424', 1.3); lights.push({ u: tx + w / 2 + 2, y: y0 + 125, r: 38, a: 0.85, flick: 1 });
      c.beginPath(); c.moveTo(tx - w / 2 - 12, y0 + 6); c.quadraticCurveTo(tx - w / 2 - 6, y0 - 34, tx, y0 - 78); c.quadraticCurveTo(tx + w / 2 + 6, y0 - 34, tx + w / 2 + 12, y0 + 6); c.closePath(); ink(c, leaf, LW);
      strokes(c, [tx, y0 + 2, tx, y0 - 64, tx, y0 - 20, tx - 18, y0 - 6, tx, y0 - 38, tx + 16, y0 - 26], 1.4, 0.4);
    }
    c.fillStyle = leaf; c.fillRect(0, top + 20, TW, BASE + 4 - top - 20);
    for (let x = 0, i = 0; x < TW; x += 24, i++) { const y = top + 24 + Math.sin(i * 1.9) * 4, rr = 16 + (i % 3) * 2; for (const off of x < 30 ? [0, TW] : x > TW - 30 ? [0, -TW] : [0]) { c.beginPath(); c.arc(x + off, y, rr, 0, 6.283); ink(c, i % 2 ? leaf : leaf2, 1.4); } }
    c.fillStyle = leaf; c.fillRect(0, top + 26, TW, 40);
    c.fillStyle = fog('#a49a80'); c.fillRect(0, BASE - 58, TW, 62); strokes(c, [0, BASE - 58, TW, BASE - 58], 1.8, 1);
    const cs = []; for (let x = 0, row = 0; row < 3; row++) for (x = row % 2 ? 18 : 0; x <= TW; x += 36) cs.push(x, BASE - 58 + row * 20, x, BASE - 38 + row * 20); strokes(c, cs, 1.2, 0.25);
    strokes(c, [0, BASE - 38, TW, BASE - 38, 0, BASE - 18, TW, BASE - 18], 1.2, 0.25);
    for (let x = 0; x <= TW; x += 60) {
      c.beginPath(); c.moveTo(x + 5, top + 74); c.quadraticCurveTo(x + 30, top + 8, x + 55, top + 74); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = wood; c.stroke();
      box(c, x - 5, top - 6, 10, BASE - 58 - top + 6, wood, 1.8); c.beginPath(); c.ellipse(x, top - 12, 5, 9, 0, 0, 6.283); ink(c, leaf2, 1.3);
    }
    c.beginPath(); for (let x = 0; x <= TW; x += 8) { const y = top + 4 + Math.sin(x / TW * 6.283 * 11) * 7; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.lineWidth = 3; c.strokeStyle = fog('#4f6e3e', 0.1); c.stroke();
    for (let x = 6, i = 0; x < TW; x += 17, i++) { const y = top + 4 + Math.sin(x / TW * 6.283 * 11) * 7; c.beginPath(); c.ellipse(x, y + (i % 2 ? 5 : -5), 3.5, 6, i % 2 ? 0.6 : -0.6, 0, 6.283); ink(c, i % 3 ? leaf2 : '#8fb86a', 1); }
    return towers;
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
      this.w = 0; this.h = 0; this.k = 1; this.t = 0; this.caches = {}; this.windows = []; this.far = null; this.wall = null; this.farLights = []; this.wallLights = []; this.ground = null; this.sky = null;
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
      this.farLights = []; this.wallLights = [];
      const B = BACK[this.arch] || BACK.marble, TW = 1400, f0 = B.far[0], f1 = B.far[1];
      let o = this._canvas(TW, f1 - f0); o.x.translate(0, -f0); paintFar(o.x, this._S(3), TW, this.farLights); this.far = { cv: o.cv, tw: TW, y0: f0, y1: f1 };
      const MW = 1320, m0 = B.top; o = this._canvas(MW, BASE + 4 - m0); o.x.translate(0, -m0); const towers = paintWall(o.x, this._S(7), MW, this.wallLights);
      // pedaços carimbados da muralha (unidades do tile): a faixa da cortina inteira + um retângulo por torre acima dela
      const parts = [[0, B.strip, MW, BASE + 4 - B.strip]]; for (const tx of towers) parts.push([Math.max(0, tx - B.l), m0, Math.min(MW, tx + B.r) - Math.max(0, tx - B.l), B.strip - m0]);
      this.wall = { cv: o.cv, tw: MW, y0: m0, parts };
      // perspectiva aérea: uma névoa da cor do céu por cima de tudo o que foi pintado (contorno incluído), mais forte no que está mais
      // longe; sem ela muralha e prédios tinham a mesma cor e as torres pareciam grudadas nas fachadas
      const mist = (cv, a) => { const x = cv.getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = this.pal.skyMid; x.fillRect(0, 0, cv.width, cv.height); x.restore(); };
      mist(this.far.cv, 0.2); mist(this.wall.cv, 0.3);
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
      // horizonte (parallax 0.3) e muralha (parallax 0.55), em espaço de tela: o que está mais longe anda mais devagar
      const F = this.far, tw = F.tw * k; let x0 = ((-camX * 0.3 * k) % tw + tw) % tw - tw;
      for (let x = x0; x < w; x += tw) c.drawImage(F.cv, x, F.y0 * k, tw, (F.y1 - F.y0) * k);
      const M = this.wall, mw = M.tw * k, sc = M.cv.width / M.tw; let x1 = ((-camX * 0.55 * k) % mw + mw) % mw - mw;
      for (let x = x1; x < w; x += mw) for (let i = 0; i < M.parts.length; i++) { const q = M.parts[i], dx = x + q[0] * k, dw = q[2] * k; if (dx > w || dx + dw < 0) continue;
        c.drawImage(M.cv, q[0] * sc, (q[1] - M.y0) * sc, q[2] * sc, q[3] * sc, dx, q[1] * k, dw, q[3] * k); }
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
      // luzes do fundo (farol, braseiros das torres, janelas do salão anão e das casas nas árvores): brilho aditivo por cima da
      // camada da noite, cada um na parallax da sua camada; fora da camada da noite para ela não ser refeita quando a câmera anda
      const bl = Math.max(lit, torch > 0.25 ? torch : 0);
      if (bl > 0.05) { c.globalCompositeOperation = 'lighter'; this._bgGlow(c, camX, this.farLights, 0.3, this.far.tw, bl); this._bgGlow(c, camX, this.wallLights, 0.55, this.wall.tw, bl); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
      // clima em espaço de tela (src/render/sky.js)
      this.wx.drawFront(c, w, h, BASE * k, k);
    }
    _bgGlow(c, camX, L, par, tw, a) {
      if (!L || !L.length) return; const k = this.k, w = this.w, t = this.t, twk = tw * k;
      for (let x0 = ((-camX * par * k) % twk + twk) % twk - twk; x0 < w; x0 += twk) for (let i = 0; i < L.length; i++) {
        const l = L[i], sx = x0 + l.u * k; if (sx < -120 * k || sx > w + 120 * k) continue;
        const fl = l.flick ? 1 + Math.sin(t * 9 + l.u * 0.37) * 0.08 + Math.sin(t * 23 + l.u) * 0.04 : 1, r = l.r * k * fl;
        c.globalAlpha = Math.min(1, a * l.a * fl); c.drawImage(this.glow, sx - r, l.y * k - r, r * 2, r * 2);
      }
    }
    _mullions(vl, vr) { const s = this._mseg || (this._mseg = []); s.length = 0; for (const wv of this.windows) { if (wv.kind === 'o' || wv.x > vr || wv.x + wv.w < vl) continue; s.push(wv.x + wv.w / 2, wv.y + 4, wv.x + wv.w / 2, wv.y + wv.h, wv.x, wv.y + wv.h * 0.55, wv.x + wv.w, wv.y + wv.h * 0.55); } return s; }
    /** O que está sob um ponto do mundo (clique/toque). */
    placeAt(wx, wy) { for (const p of PLACES) if (Math.abs(wx - p.x) < p.w / 2 && wy > BASE - p.h && wy < BASE + 30) return p; return null; }
  }
  Plaza.PLACES = PLACES; Plaza.WORLD_W = WORLD_W; Plaza.BASE = BASE; Plaza.WALK = WALK; Plaza.NPC_Y = NPC_Y; Plaza.H0 = H0;
  R.Plaza = Plaza;
})(typeof window !== 'undefined' ? window : globalThis);
