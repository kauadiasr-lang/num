/* Subregiões — o desenho (as regras moram em src/game/regions.js e regionverbs.js; a cena andável em src/scenes/region.js).
 * Mesmo traço da praça, da floresta e dos covis: cor chapada, contorno escuro, luz vindo da esquerda.
 * Camadas, de trás para a frente: céu da hora (a paleta é a do lugar: D.regions[id].pal), o fundo longe da terra (mar e ilhas na
 * costa, morros nos campos, mata enevoada no bosque, picos nevados na serra, mesas vermelhas no ermo; parallax 0,2), o fundo do meio
 * próprio de cada lugar (ciprestes secos e lápides na Necrópole, toldos na Feira, paliçada na Aldeia, cogumelos gigantes no Vale...;
 * parallax 0,5), o chão e os lugares de usar (cada um com o seu desenho: varal de máscaras, palco, gruta da maré, navio, covas,
 * mausoléu, trono, círculo de pedras, braseiros, sino, obelisco...). Tudo pintado UMA vez por tamanho de tela e carimbado.
 * O que vive é desenhado por cima: chamas, lanternas, a maré subindo, a sombra do obelisco andando com a hora, neve, névoa, brilhos.
 * Céu, clima e escuridão vêm de src/render/sky.js — os mesmos da estrada e da arena. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB;

  const INK = '#1f170f', H0 = 540, BASE = 410, WALK = 476, NPC_Y = 452;
  const TOPS = {};                                    // onde começa a tinta de cada camada do fundo, por lugar (ver Region._top)
  const NONE = Object.freeze([]);                     // lista vazia fixa: quadro sem som pedido não cria lista nova

  // ---------- cor e primitivas (as mesmas da floresta) ----------
  const rgb = h => { if (h[0] !== '#') { const m = h.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; } const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const css = a => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return css([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); };
  const sh = (hex, k) => { const c = rgb(hex); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function ink(c, fill, lw = 3) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } }
  function strokes(c, segs, lw, a, col = INK) { c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); c.restore(); }
  function box(c, x, y, w, h, col, lw = 3) { c.beginPath(); c.rect(x, y, w, h); ink(c, col, lw); }
  function glowSprite(col) { const s = AoB.canvas(128, 128), x = s.getContext('2d'), gr = x.createRadialGradient(64, 64, 3, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return s; }
  // telhado de duas águas por cima de uma caixa (x = meio)
  function roof(c, x, y, w, h, col) { poly(c, [x - w / 2 - 14, y, x, y - h, x + w / 2 + 14, y]); ink(c, col, 3); c.save(); poly(c, [x - w / 2 - 14, y, x, y - h, x + w / 2 + 14, y]); c.clip(); c.fillStyle = sh(col, -0.25); c.fillRect(x, y - h, w, h); c.restore(); poly(c, [x - w / 2 - 14, y, x, y - h, x + w / 2 + 14, y]); ink(c, null, 3); }
  // casa simples: paredes, porta e janela acesa ou não (0,0 = meio do pé)
  function house(c, r, w, h, wall, rf, o = {}) {
    box(c, -w / 2, -h, w, h, wall); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(w * 0.12, -h, w * 0.38, h);
    roof(c, 0, -h, w, o.roofH || h * 0.55, rf);
    box(c, -14, -56, 28, 56, o.door || '#5a3a22', 2.4);
    if (o.win !== false) { box(c, w * 0.2, -h * 0.72, 22, 20, o.lit ? '#f2cf72' : '#3a3026', 2.2); strokes(c, [w * 0.2 + 11, -h * 0.72, w * 0.2 + 11, -h * 0.72 + 20], 2, 0.8); }
  }
  // toldo listrado sobre um balcão (banca de feira)
  function stall(c, r, w, cA, cB, goods) {
    box(c, -w / 2, -64, w, 64, '#8a6238'); strokes(c, [-w / 2, -40, w / 2, -40], 2, 0.4);
    for (const s of [-1, 1]) box(c, s * (w / 2 - 6) - 4, -170, 8, 106, '#6a4a2e', 2.4);
    const n = 6; for (let i = 0; i < n; i++) { const x0 = -w / 2 - 14 + i * (w + 28) / n; poly(c, [x0, -176, x0 + (w + 28) / n, -176, x0 + (w + 28) / n, -150, x0 + (w + 28) / n / 2, -140, x0, -150]); ink(c, i % 2 ? cA : cB, 2.4); }
    poly(c, [-w / 2 - 14, -176, w / 2 + 14, -176, w / 2 + 4, -200, -w / 2 - 4, -200]); ink(c, cA, 2.6);
    for (let i = 0; i < (goods || 4); i++) { const gx = -w / 2 + 20 + i * (w - 40) / Math.max(1, (goods || 4) - 1); c.beginPath(); c.ellipse(gx, -72, 10 + r() * 6, 8, 0, Math.PI, 0); ink(c, ['#c84a3a', '#e8c04a', '#6a9a4a', '#4a6ac8', '#a86ad0'][i % 5], 2); }
  }
  // tenda de lona (cone baixo)
  function tent(c, r, w, h, col, trim) {
    poly(c, [-w / 2, 0, -w * 0.12, -h, w * 0.12, -h, w / 2, 0]); ink(c, col, 3);
    c.save(); poly(c, [-w / 2, 0, -w * 0.12, -h, w * 0.12, -h, w / 2, 0]); c.clip(); c.fillStyle = sh(col, -0.22); c.fillRect(0, -h, w, h); c.fillStyle = trim; for (let i = 0; i < 3; i++) c.fillRect(-w, -h * (0.3 + i * 0.22), w * 2, 5); c.restore();
    poly(c, [-w / 2, 0, -w * 0.12, -h, w * 0.12, -h, w / 2, 0]); ink(c, null, 3);
    poly(c, [-22, 0, 0, -h * 0.5, 22, 0]); ink(c, '#1a1210', 2.4);
    box(c, -3, -h - 26, 6, 28, '#6a4a2e', 2); poly(c, [3, -h - 26, 26, -h - 20, 3, -h - 14]); ink(c, trim, 2);
  }
  function stoneArch(c, w, h, col) { poly(c, [-w / 2, 0, -w / 2, -h * 0.7, -w / 2 + 10, -h, w / 2 - 10, -h, w / 2, -h * 0.7, w / 2, 0, w / 2 - 34, 0, w / 2 - 34, -h * 0.66, 0, -h + 34, -w / 2 + 34, -h * 0.66, -w / 2 + 34, 0]); ink(c, col, 3); }

  // ---------- os lugares de usar: um desenho para cada art (0,0 = meio do pé, na linha do chão) ----------
  // tamanho do carimbo: w × h acima do chão (+ 40 abaixo)
  const SIZE = { stage: [420, 300], pirate_ship: [520, 420], tide_cave: [380, 300], mausoleum: [320, 320], crypt_queen: [380, 360], crypt_king: [290, 270], stone_circle: [440, 260], 
    obelisk: [140, 460], altar_sun: [320, 260], wagon_silver: [320, 240], tavern_ship: [380, 300], cabin_trapper: [320, 290], hut_elder: [300, 270], hut_lodge: [340, 290],
    shack_fence: [300, 260], fairy_ring: [320, 200], board_wanted: [200, 240], still: [430, 400] };
  const ART = {
    // portões de entrada (a saída, à esquerda)
    arch_lantern(c, r, P) { for (const s of [-1, 1]) { box(c, s * 80 - 10, -260, 20, 260, '#8a4a3a'); } box(c, -100, -270, 200, 22, '#b03a2a'); box(c, -86, -240, 172, 12, '#b03a2a', 2); for (let i = 0; i < 4; i++) { const x = -60 + i * 40; strokes(c, [x, -228, x, -210], 1.6, 0.9); c.beginPath(); c.ellipse(x, -198, 9, 12, 0, 0, 6.283); ink(c, ['#e05050', '#e0a83a', '#d0507a', '#50a0e0'][i], 2); } },
    causeway(c, r) { for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(-90 + i * 36, -6 + (i % 2) * 3, 22, 9, 0, 0, 6.283); ink(c, '#8a8478', 2.4); } box(c, -8, -150, 12, 150, '#6a4a2e', 2.4); poly(c, [4, -150, 70, -136, 4, -120]); ink(c, '#1a1a1a', 2.4); },
    arch_banner(c, r) { for (const s of [-1, 1]) box(c, s * 90 - 9, -250, 18, 250, '#7a5632'); box(c, -110, -262, 220, 18, '#8a6238'); for (let i = 0; i < 5; i++) { poly(c, [-90 + i * 45, -244, -60 + i * 45, -244, -75 + i * 45, -200]); ink(c, ['#e0a83a', '#c84a3a', '#4a8ac8', '#6a9a4a', '#a86ad0'][i], 2); } },
    gate_iron(c, r) { for (const s of [-1, 1]) { box(c, s * 96 - 16, -200, 32, 200, '#6a6a60'); c.beginPath(); c.arc(s * 96, -212, 16, 0, 6.283); ink(c, '#7a7a70', 2.4); } for (let i = 0; i < 7; i++) { const x = -66 + i * 22; strokes(c, [x, 0, x + (i === 3 ? 18 : 0), -180 - (i % 2) * 14], 4, 1, '#2a2a2a'); poly(c, [x - 5, -184 - (i % 2) * 14, x, -198 - (i % 2) * 14, x + 5, -184 - (i % 2) * 14]); ink(c, '#2a2a2a', 1.6); } strokes(c, [-80, -60, 80, -66, -80, -140, 80, -132], 4, 1, '#2a2a2a'); },
    palisade_gate(c, r) { for (let i = 0; i < 9; i++) { const x = -150 + i * 34, hh = 230 + (i % 3) * 14; if (i === 3 || i === 4 || i === 5) continue; poly(c, [x - 15, 0, x - 15, -hh, x, -hh - 20, x + 15, -hh, x + 15, 0]); ink(c, '#7a5a3a', 2.6); } box(c, -70, -250, 140, 16, '#6a4a2e'); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-40 + i * 40, -234); c.quadraticCurveTo(-46 + i * 40, -214, -40 + i * 40, -200); c.lineWidth = 4; c.strokeStyle = '#e8dcc0'; c.stroke(); } },
    arch_roots(c, r) { c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 110, 0); c.quadraticCurveTo(s * 120, -160, s * 20, -260); c.lineWidth = 30; c.strokeStyle = INK; c.stroke(); c.lineWidth = 24; c.strokeStyle = '#5a4030'; c.stroke(); } for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-60 + i * 30, -250 - (i % 2) * 14, 16, 10, 0, Math.PI, 0); ink(c, ['#b06ad0', '#e07ab0', '#7ab0e0'][i % 3], 2); } },
    ice_gate(c, r) { for (const s of [-1, 1]) { poly(c, [s * 70, 0, s * 96, -150, s * 84, -260, s * 60, -150, s * 52, 0]); ink(c, '#cfe6f2', 2.6); } box(c, -100, -250, 200, 18, '#6a4a2e'); for (let i = 0; i < 8; i++) { poly(c, [-90 + i * 26, -232, -84 + i * 26, -212 - (i % 3) * 6, -78 + i * 26, -232]); ink(c, '#e8f4fa', 1.4); } },
    gallows_gate(c, r) { box(c, -100, -280, 14, 280, '#6a4a2e'); box(c, -100, -290, 120, 14, '#6a4a2e'); strokes(c, [-90, -250, -60, -280], 8, 1, '#5a3a22'); c.beginPath(); c.moveTo(6, -276); c.lineTo(6, -200); c.lineWidth = 3; c.strokeStyle = '#c8a878'; c.stroke(); c.beginPath(); c.ellipse(6, -190, 10, 12, 0, 0, 6.283); c.stroke(); box(c, 60, -120, 70, 120, '#7a5a3a'); poly(c, [52, -120, 95, -150, 138, -120]); ink(c, '#8a6a44', 2.4); },
    arch_sun(c, r) { for (const s of [-1, 1]) { poly(c, [s * 100, 0, s * 88, -230, s * 64, -230, s * 76, 0]); ink(c, '#a85a38', 2.8); } box(c, -110, -246, 220, 20, '#8a3a24'); c.beginPath(); c.arc(0, -276, 26, 0, 6.283); ink(c, '#e0503a', 3); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; strokes(c, [Math.cos(a) * 32, -276 + Math.sin(a) * 32, Math.cos(a) * 44, -276 + Math.sin(a) * 44], 3, 1, '#e8a03a'); } },
    // Vila das Máscaras
    mask_rack(c, r) { box(c, -110, -200, 12, 200, '#6a4a2e'); box(c, 98, -200, 12, 200, '#6a4a2e'); box(c, -116, -210, 232, 12, '#7a5632'); const M = [['#e07a3a', 'raposa'], ['#3a3a52', 'corvo'], ['#b03a2a', 'touro']];
      M.forEach(([col, k], i) => { const x = -70 + i * 70; strokes(c, [x, -198, x, -176], 2, 0.9); c.beginPath(); c.ellipse(x, -150, 26, 26, 0, 0, 6.283); ink(c, col, 2.6); c.fillStyle = '#120c0a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 10, -154, 6, 5, 0, 0, 6.283); c.fill(); }
        if (k === 'raposa') for (const s of [-1, 1]) { poly(c, [x + s * 12, -172, x + s * 22, -190, x + s * 24, -160]); ink(c, col, 2); } if (k === 'corvo') { poly(c, [x - 6, -146, x, -112, x + 6, -146]); ink(c, '#2a2a36', 2); } if (k === 'touro') for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 20, -164); c.quadraticCurveTo(x + s * 40, -170, x + s * 36, -196); c.lineWidth = 5; c.strokeStyle = '#efe3c8'; c.stroke(); } }); },
    stall_mask(c, r) { stall(c, r, 220, '#d0507a', '#f2e0c8', 0); for (let i = 0; i < 4; i++) { const x = -75 + i * 50; c.beginPath(); c.ellipse(x, -98, 16, 14, 0, 0, 6.283); ink(c, ['#ece2c8', '#e07a3a', '#3a3a52', '#b03a2a'][i], 2); c.fillStyle = '#120c0a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 6, -100, 3.5, 3, 0, 0, 6.283); c.fill(); } } },
    tent_oracle(c, r) { tent(c, r, 260, 230, '#3a2a5a', '#e8c04a'); c.beginPath(); c.arc(0, -64, 16, 0, 6.283); ink(c, 'rgba(180,220,255,.85)', 2); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-90 + i * 45, -236 + Math.abs(i - 2) * 22, 3, 0, 6.283); c.fillStyle = '#f2e0a0'; c.fill(); } },
    stage(c, r) { box(c, -200, -70, 400, 70, '#7a5632'); for (let i = 0; i < 8; i++) strokes(c, [-200 + i * 50, -70, -200 + i * 50, 0], 2, 0.35); box(c, -210, -80, 420, 12, '#8a6238'); for (const s of [-1, 1]) box(c, s * 190 - 8, -290, 16, 210, '#6a4a2e');
      c.beginPath(); c.moveTo(-200, -280); c.quadraticCurveTo(-120, -240, -130, -86); c.lineTo(-200, -86); c.closePath(); ink(c, '#a82a3a', 2.6); c.beginPath(); c.moveTo(200, -280); c.quadraticCurveTo(120, -240, 130, -86); c.lineTo(200, -86); c.closePath(); ink(c, '#a82a3a', 2.6);
      box(c, -205, -296, 410, 20, '#8a2a32'); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(0, -40, 120, 18, 0, 0, 6.283); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke(); },
    // Recife dos Piratas
    tide_cave(c, r) { poly(c, [-180, 0, -170, -150, -110, -250, -20, -290, 80, -270, 160, -200, 180, 0]); ink(c, '#5a6268', 3); c.save(); poly(c, [-180, 0, -170, -150, -110, -250, -20, -290, 80, -270, 160, -200, 180, 0]); c.clip(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(40, -300, 200, 300); c.restore();
      c.beginPath(); c.moveTo(-90, 0); c.quadraticCurveTo(-90, -160, 0, -170); c.quadraticCurveTo(90, -160, 90, 0); c.closePath(); ink(c, '#0c1418', 3); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-140 + i * 70, -30 - (i % 2) * 40, 14, 8, 0.4, 0, 6.283); ink(c, '#2a4a3a', 1.6); } },
    tavern_ship(c, r) { c.beginPath(); c.moveTo(-180, -90); c.quadraticCurveTo(-150, 0, 0, 0); c.quadraticCurveTo(150, 0, 180, -90); c.closePath(); ink(c, '#6a4a2e', 3); strokes(c, [-170, -60, 170, -60, -150, -30, 150, -30], 2, 0.4);
      house(c, r, 220, 140, '#8a6a4a', '#5a3a22', { lit: true }); c.save(); c.translate(0, -90); c.restore(); box(c, 120, -230, 8, 140, '#5a3a22', 2); poly(c, [128, -230, 180, -214, 128, -196]); ink(c, '#1a1a1a', 2); },
    stall_crates(c, r) { box(c, -120, -60, 240, 60, '#7a5632'); const CA = R.CaveArt && R.CaveArt.P; if (CA) { CA.crate(c, r, -80, -60, 0.9); CA.barrel(c, r, -10, -60, 0.8); CA.crate(c, r, 60, -60, 0.7); CA.barrel(c, r, 110, 0, 0.9); } box(c, -130, -190, 10, 130, '#5a3a22', 2); box(c, 120, -190, 10, 130, '#5a3a22', 2); c.beginPath(); c.moveTo(-136, -190); c.quadraticCurveTo(0, -150, 136, -190); c.lineTo(136, -176); c.quadraticCurveTo(0, -136, -136, -176); c.closePath(); ink(c, '#4a5a5a', 2.4); },
    pirate_ship(c, r) { c.beginPath(); c.moveTo(-250, -150); c.quadraticCurveTo(-200, -20, 0, -20); c.quadraticCurveTo(180, -20, 250, -170); c.lineTo(200, -150); c.lineTo(-210, -140); c.closePath(); ink(c, '#4a3020', 3); strokes(c, [-220, -110, 220, -116, -200, -80, 200, -80], 2.4, 0.45);
      for (const mx of [-60, 80]) { box(c, mx - 6, -400, 12, 260, '#5a3a22', 2.4); c.beginPath(); c.moveTo(mx - 90, -370); c.quadraticCurveTo(mx, -330, mx + 90, -370); c.lineTo(mx + 80, -210); c.quadraticCurveTo(mx, -190, mx - 80, -210); c.closePath(); ink(c, '#e8dcc0', 2.6); }
      poly(c, [80, -400, 140, -390, 80, -380]); ink(c, '#1a1a1a', 2); c.fillStyle = '#e8e0d0'; c.beginPath(); c.arc(100, -391, 3, 0, 6.283); c.fill(); },
    // Feira
    stall(c, r) { stall(c, r, 220, '#c84a3a', '#f2e8d0', 5); },
    tent_exchange(c, r) { tent(c, r, 240, 200, '#2a6a5a', '#e8c04a'); box(c, -60, -50, 120, 50, '#8a6238'); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(-40 + i * 16, -54 - (i % 2) * 4, 7, 3, 0, 0, 6.283); ink(c, '#e8c04a', 1.4); } },
    // Necrópole
    grave(c, r) { c.beginPath(); c.moveTo(-26, 0); c.lineTo(-26, -70); c.quadraticCurveTo(0, -100, 26, -70); c.lineTo(26, 0); c.closePath(); ink(c, '#8a8a80', 2.6); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(4, -88, 22, 88); strokes(c, [-10, -60, 10, -60, 0, -74, 0, -40], 3, 0.7); c.beginPath(); c.ellipse(0, 18, 60, 12, 0, 0, 6.283); ink(c, '#5a4a36', 2); },
    mausoleum(c, r) { for (let i = 0; i < 3; i++) box(c, -150 + i * 8, -i * 12 - 12, 300 - i * 16, 12, '#7a7a70', 2.2); box(c, -120, -250, 240, 214, '#8a8a7e'); for (const s of [-1, 1]) box(c, s * 96 - 12, -250, 24, 214, '#9a9a8e', 2.4); poly(c, [-136, -250, 0, -310, 136, -250]); ink(c, '#7a7a70', 3);
      c.beginPath(); c.moveTo(-40, -36); c.lineTo(-40, -150); c.quadraticCurveTo(0, -190, 40, -150); c.lineTo(40, -36); c.closePath(); ink(c, '#1a1612', 3); c.fillStyle = '#8fae7a'; c.beginPath(); c.arc(0, -282, 8, 0, 6.283); c.fill(); },
    crypt_queen(c, r) { for (let i = 0; i < 4; i++) box(c, -170 + i * 14, -i * 14 - 14, 340 - i * 28, 14, '#6a6a60', 2.2); const CA = R.CaveArt && R.CaveArt.P; c.save(); c.translate(0, -56); if (CA) CA.throne(c, r, 0, 0, 1.4); c.restore();
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + i * 0.1); c.beginPath(); c.ellipse(Math.cos(a) * 160, -200 + Math.sin(a) * 120, 9, 12, 0, 0, 6.283); ink(c, '#e8dcc0', 1.8); }
      if (CA) { CA.candles(c, r, -150, -56); CA.candles(c, r, 150, -56); CA.bones(c, r, 0, 0, 1.2); } },
    // a cripta do Rei da Cova: baixa, larga e torta (ele é rei de quem já caiu), com a coroa de ossos dele entalhada no frontão
    // e uma fresta verde na tampa — a fresta acende quando a tampa vai abrir (o brilho mora em _glows, abaixo)
    crypt_king(c, r) { for (let i = 0; i < 2; i++) box(c, -138 + i * 12, -i * 12 - 12, 276 - i * 24, 12, '#6a6a60', 2.2);
      for (const s of [-1, 1]) { box(c, s * 104 - 12, -168, 24, 144, '#8e8e82', 2.4); c.beginPath(); c.ellipse(s * 104, -180, 13, 12, 0, 0, 6.283); ink(c, '#e6dcc2', 2); c.fillStyle = '#1a1612'; for (const e of [-1, 1]) { c.beginPath(); c.arc(s * 104 + e * 4.5, -181, 2.6, 0, 6.283); c.fill(); } }
      box(c, -92, -164, 184, 140, '#7e7e72'); poly(c, [-118, -164, -4, -218, 118, -168]); ink(c, '#6e6e64', 3);
      box(c, -48, -146, 96, 122, '#5a5a52', 2.6); strokes(c, [-48, -104, 48, -104, -48, -62, 48, -62], 1.6, 0.35);
      c.fillStyle = 'rgba(143,174,122,.9)'; c.fillRect(-2, -144, 4, 118);
      for (let i = 0; i < 5; i++) { const x = -30 + i * 15, hh = i === 2 ? 26 : i % 2 ? 16 : 20; poly(c, [x - 5.5, -170, x, -170 - hh, x + 5.5, -170]); ink(c, i % 2 ? '#c4b796' : '#e6dcc2', 1.6); }
      box(c, -36, -174, 72, 9, '#3e3128', 1.6); c.fillStyle = '#c9a040'; c.fillRect(-34, -171, 68, 2); c.beginPath(); c.arc(0, -169.5, 3.4, 0, 6.283); c.fillStyle = '#7fbf5a'; c.fill();
      const CA = R.CaveArt && R.CaveArt.P; if (CA) { CA.bones(c, r, -70, 0, 0.8); CA.bones(c, r, 74, 0, 0.7); } },
    // Aldeia dos Uivos
    hut_elder(c, r) { house(c, r, 200, 130, '#7a5a3a', '#4a5a30', { lit: true, roofH: 90 }); for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-90 + i * 45, -130); c.lineTo(-92 + i * 45, -112); c.lineWidth = 2; c.strokeStyle = '#e8dcc0'; c.stroke(); } c.fillStyle = '#e8e0c0'; c.beginPath(); c.arc(0, -236, 14, 0, 6.283); c.fill(); c.fillStyle = '#7a5a3a'; c.beginPath(); c.arc(6, -238, 12, 0, 6.283); c.fill(); },
    hut_lodge(c, r) { house(c, r, 250, 150, '#6a4a2e', '#3a2a1a', { lit: true, roofH: 80 }); box(c, -150, -150, 26, 150, '#5a3a22', 2); for (let i = 0; i < 3; i++) { poly(c, [70 + i * 22, -110, 80 + i * 22, -90, 90 + i * 22, -110]); ink(c, '#a87a4a', 1.6); } c.save(); c.translate(-80, -110); poly(c, [-16, 0, 0, -26, 16, 0, 0, 30]); ink(c, '#a8784a', 2); c.restore(); },
    wagon_silver(c, r) { box(c, -130, -150, 220, 100, '#3a3a52'); roof(c, -20, -150, 210, 40, '#2a2a3a'); for (const wx of [-90, 50]) { c.beginPath(); c.arc(wx, -36, 34, 0, 6.283); ink(c, '#6a4a2e', 3); strokes(c, [wx - 30, -36, wx + 30, -36, wx, -66, wx, -6], 2, 0.8); } box(c, 90, -90, 70, 10, '#6a4a2e', 2); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-100 + i * 30, -120, 6, 0, 6.283); ink(c, '#d8dce8', 1.6); } },
    stone_circle(c, r) { for (let i = 0; i < 7; i++) { const t = i / 6, x = -190 + t * 380, hh = 110 + Math.sin(t * Math.PI) * 60 + (r() - 0.5) * 20, w = 36 + r() * 12; poly(c, [x - w / 2, 0, x - w / 2 + 4, -hh, x + w / 2 - 6, -hh - 8, x + w / 2, 0]); ink(c, '#7a7a74', 2.8); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, -hh, w / 2, hh); strokes(c, [x - 6, -hh * 0.6, x + 4, -hh * 0.45], 2, 0.5, '#c8c0a0'); } c.beginPath(); c.ellipse(0, 6, 120, 14, 0, 0, 6.283); ink(c, '#5a5a4a', 2); },
    // Vale dos Cogumelos
    shrooms(c, r) { for (let i = 0; i < 6; i++) { const x = -80 + i * 32 + (r() - 0.5) * 10, hh = 26 + r() * 40, rw = 16 + r() * 14; box(c, x - 4, -hh, 8, hh, '#efe6d0', 2); c.beginPath(); c.ellipse(x, -hh, rw, rw * 0.55, 0, Math.PI, 0); c.closePath(); ink(c, '#cfc6b0', 2.2); } },
    fairy_ring(c, r) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, x = Math.cos(a) * 130, y = Math.sin(a) * 22; if (y < -4) continue; box(c, x - 3, y - 18, 6, 18, '#efe6d0', 1.6); c.beginPath(); c.ellipse(x, y - 18, 11, 7, 0, Math.PI, 0); c.closePath(); ink(c, '#e8d0f0', 1.8); } },
    // a Destilaria: a oficina do alquimista dentro de um cogumelo gigante — porta e janela acesa no talo, chaminé no chapéu,
    // lampiões e ervas pendurados nas lamelas, o alambique de cobre à esquerda, a estante de frascos à direita, tudo sobre um piso
    // de pedra (nada solto no ar). O fogo, o vapor, a fumaça, a gota e a luz dos lampiões são vivos, desenhados por _still.
    still(c, r) {
      const shade = (path, fill, from) => { path(); c.fillStyle = fill; c.fill(); c.save(); path(); c.clip(); c.fillStyle = sh(fill, -0.2); c.fillRect(from, -520, 640, 540); c.restore(); path(); ink(c, null, 3.2); };
      const disc = (x, y, rx, ry, col, lw = 2.4, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 6.283); ink(c, col, lw); };
      const mush = (x, h, w, col) => { box(c, x - w * 0.22, -h, w * 0.44, h, '#efe6d0', 1.8); c.beginPath(); c.ellipse(x, -h, w, w * 0.62, 0, Math.PI, 0); c.closePath(); ink(c, col, 2.2); disc(x - w * 0.3, -h - w * 0.28, w * 0.16, w * 0.12, '#f4e8dc', 0); };
      // piso de pedra
      poly(c, [-240, 4, -228, -13, 232, -13, 244, 4]); ink(c, '#948c7c', 2.6); c.fillStyle = 'rgba(255,245,220,.2)'; c.fillRect(-227, -12, 458, 4);
      for (let i = 0; i < 9; i++) { const x = -196 + i * 49 + (r() - 0.5) * 12; strokes(c, [x, -12, x - 5, 3], 2, 0.5); }
      // o talo, com a sombra que o chapéu faz nele
      const stem = () => { c.beginPath(); c.moveTo(-96, -9); c.bezierCurveTo(-74, -40, -70, -90, -68, -140); c.lineTo(-76, -244); c.lineTo(86, -244); c.bezierCurveTo(74, -160, 76, -62, 104, -9); c.quadraticCurveTo(62, -22, 42, -8); c.lineTo(-42, -8); c.quadraticCurveTo(-70, -22, -96, -9); c.closePath(); };
      shade(stem, '#ecdfc0', 34);
      c.save(); stem(); c.clip(); c.fillStyle = 'rgba(80,35,55,.26)'; c.fillRect(-110, -250, 230, 54); c.restore();
      strokes(c, [-54, -188, -52, -158, -50, -66, -54, -34, 60, -116, 58, -88, -46, -128, -46, -112], 2.4, 0.32);
      // por baixo do chapéu: as lamelas
      c.beginPath(); c.ellipse(4, -244, 200, 34, 0, 0, Math.PI); c.closePath(); ink(c, '#e0bccb', 3);
      for (let i = 1; i < 22; i++) { const g0 = i / 22 * Math.PI; strokes(c, [4 + Math.cos(g0) * 74, -242 + Math.sin(g0) * 6, 4 + Math.cos(g0) * 192, -243 + Math.sin(g0) * 31], 1.8, 0.45, '#7a3457'); }
      // o chapéu: sombra do lado direito, aba escura, brilho e pintas
      const cap = () => { c.beginPath(); c.moveTo(-200, -244); c.bezierCurveTo(-210, -306, -122, -396, 4, -396); c.bezierCurveTo(130, -396, 218, -306, 208, -244); c.quadraticCurveTo(110, -262, 4, -258); c.quadraticCurveTo(-102, -262, -200, -244); c.closePath(); };
      cap(); c.fillStyle = '#a0416e'; c.fill(); c.save(); cap(); c.clip();
      c.fillStyle = '#80305a'; c.beginPath(); c.ellipse(168, -268, 156, 132, -0.45, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(60,15,45,.34)'; c.fillRect(-220, -270, 440, 30);
      c.fillStyle = '#bd5a85'; c.beginPath(); c.ellipse(-78, -348, 74, 25, -0.45, 0, 6.283); c.fill();
      for (const [x, y, rx, ry, g0] of [[-138, -304, 23, 15, -0.6], [-58, -366, 19, 11, -0.2], [26, -326, 29, 18, 0.1], [104, -356, 17, 11, 0.4], [156, -292, 21, 13, 0.7], [-14, -282, 12, 8, 0], [-98, -274, 11, 7, -0.3], [82, -278, 10, 6, 0.2], [-168, -270, 8, 6, -0.7]]) disc(x, y, rx, ry, x > 70 ? '#dcc3c6' : '#f5e7dc', 2.2, g0);
      c.restore(); cap(); ink(c, null, 3.6);
      // chaminé torta saindo do chapéu
      poly(c, [96, -362, 101, -408, 122, -406, 120, -354]); ink(c, '#77645a', 3); strokes(c, [99, -390, 121, -388, 100, -376, 120, -373], 2, 0.5); poly(c, [91, -406, 111, -426, 133, -402]); ink(c, '#4c4642', 3);
      // janela redonda e porta em arco
      c.beginPath(); c.arc(4, -164, 29, 0, 6.283); ink(c, '#8a6238', 3.2); c.beginPath(); c.arc(4, -164, 21, 0, 6.283); ink(c, '#ffd87a', 2.4); strokes(c, [4, -185, 4, -143, -17, -164, 25, -164], 3.2, 0.9);
      const door = m => { c.beginPath(); c.moveTo(-28 - m, -10); c.lineTo(-28 - m, -82); c.arc(4, -82, 32 + m, Math.PI, 0); c.lineTo(36 + m, -10); c.closePath(); };
      door(7); ink(c, '#8a6238', 3); door(0); ink(c, '#62401f', 2.6); strokes(c, [-12, -109, -12, -10, 4, -114, 4, -10, 20, -109, 20, -10], 2, 0.55);
      box(c, -28, -80, 40, 7, '#4a4440', 1.6); box(c, -28, -36, 40, 7, '#4a4440', 1.6); disc(27, -54, 4.5, 4.5, '#e8b84a', 2);
      poly(c, [-44, 0, -38, -13, 46, -13, 52, 0]); ink(c, '#b0a690', 2.4);
      // pendurados nas lamelas: dois lampiões e maços de ervas
      const lantern = (x, y) => { strokes(c, [x, y, x, y + 30], 2.4, 1); poly(c, [x - 14, y + 37, x - 7, y + 28, x + 7, y + 28, x + 14, y + 37]); ink(c, '#4a4440', 2.4); box(c, x - 11, y + 37, 22, 26, '#ffd87a', 2.4); strokes(c, [x, y + 37, x, y + 63], 2, 0.55); box(c, x - 14, y + 63, 28, 6, '#4a4440', 2); };
      const herbs = (x, y, col) => { strokes(c, [x, y, x, y + 16], 2, 1); for (const g0 of [-0.55, -0.18, 0.18, 0.55]) disc(x + Math.sin(g0) * 17, y + 31, 5, 15, col, 1.8, -g0); box(c, x - 6, y + 13, 12, 6, '#c8a05a', 1.6); };
      herbs(-124, -221, '#7a9c4c'); herbs(-98, -216, '#9c6cb4'); herbs(108, -217, '#c8864a'); lantern(-196, -241); lantern(184, -233);
      const Pt = R.Potions;
      // a estante de frascos, com os pés no chão
      for (const x of [112, 212]) box(c, x - 4, -124, 8, 116, '#6a4a2e', 2.4);
      for (const [y, ids] of [[-62, ['pot_hp_m', 'elx_forca', 'frasco_veneno']], [-114, ['pot_pura', 'elx_luz', 'pot_essencia']]]) { box(c, 102, y, 120, 8, '#8a6238', 2.4); if (Pt) ids.forEach((id, i) => Pt.draw(c, id, 108 + i * 36, y - 36, 39)); }
      box(c, 128, -38, 68, 28, '#7a5632', 2.4); strokes(c, [128, -24, 196, -24, 150, -38, 150, -10, 174, -38, 174, -10], 1.8, 0.55);
      for (const [x, col] of [[144, '#e0554a'], [162, '#e8c04a'], [180, '#5a7ae0']]) { c.beginPath(); c.ellipse(x, -40, 11, 8, 0, Math.PI, 0); c.closePath(); ink(c, col, 2); }
      // o alambique: fornalha de pedra, panela de cobre, pescoço de cisne até a tina com a serpentina e o frasco que recebe
      poly(c, [-216, -8, -211, -70, -119, -70, -114, -8]); ink(c, '#8c8474', 3); strokes(c, [-214, -48, -188, -48, -142, -48, -117, -48, -212, -26, -190, -26, -140, -26, -116, -26, -188, -70, -188, -48, -140, -48, -140, -26], 2, 0.5);
      c.beginPath(); c.moveTo(-189, -9); c.lineTo(-189, -34); c.quadraticCurveTo(-165, -62, -141, -34); c.lineTo(-141, -9); c.closePath(); ink(c, '#2a140c', 2.6);
      const pot = () => { c.beginPath(); c.ellipse(-165, -106, 48, 39, 0, 0, 6.283); };
      shade(pot, '#c2723c', -148); c.beginPath(); c.ellipse(-184, -118, 10, 16, -0.5, 0, 6.283); c.fillStyle = 'rgba(255,228,196,.55)'; c.fill();
      c.save(); pot(); c.clip(); box(c, -220, -103, 112, 9, '#8a4c28', 2); c.restore(); for (let i = 0; i < 6; i++) disc(-200 + i * 14, -98.5, 2.2, 2.2, '#e8b07a', 0);
      box(c, -180, -154, 30, 13, '#a85a30', 2.6); c.beginPath(); c.ellipse(-165, -155, 22, 18, 0, Math.PI, 0); c.closePath(); ink(c, '#cc8048', 2.8); disc(-165, -175, 5, 5, '#e8b84a', 2.2);
      c.lineCap = 'round'; for (const [w, col] of [[13, INK], [7, '#cc8048']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-157, -170); c.bezierCurveTo(-134, -200, -88, -176, -86, -70); c.stroke(); }
      const tub = () => { c.beginPath(); c.moveTo(-112, -66); c.lineTo(-60, -66); c.lineTo(-64, -9); c.lineTo(-108, -9); c.closePath(); };
      shade(tub, '#90663a', -84); for (const y of [-56, -24]) box(c, -112, y, 52, 7, '#4a4440', 1.8); strokes(c, [-96, -64, -95, -10, -76, -64, -77, -10], 1.6, 0.45);
      disc(-86, -66, 26, 7, '#6ab4d8', 2.4); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-86, -70 - i * 6, 13, 4.5, 0, 0, 6.283); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#cc8048'; c.stroke(); }
      for (const [w, col] of [[9, INK], [5, '#cc8048']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-63, -40); c.quadraticCurveTo(-46, -46, -46, -34); c.stroke(); }
      disc(-46, -22, 12, 12, 'rgba(225,240,250,.85)', 2.2); c.beginPath(); c.arc(-46, -22, 9, 0.05, Math.PI - 0.05); c.closePath(); c.fillStyle = '#b06ae0'; c.fill(); box(c, -50, -41, 8, 9, '#d8d0c0', 1.6);
      // cogumelinhos no pé de tudo
      mush(-232, 22, 13, '#e0554a'); mush(-219, 12, 8, '#ece4d0'); mush(228, 27, 15, '#5a7ae0'); mush(241, 13, 8, '#e8c04a'); mush(60, 17, 10, '#a04ae0'); mush(74, 10, 7, '#a04ae0'); mush(-30 - r() * 4, 8, 6, '#5ab04a');
    },
    // Posto do Gelo
    brazier(c, r) { const CA = R.CaveArt && R.CaveArt.P; if (CA) CA.brazier(c, r, 0, 0); else box(c, -20, -60, 40, 60, '#5a5652'); },
    cabin_trapper(c, r) { house(c, r, 230, 140, '#6a4a2e', '#e8eef2', { lit: true, roofH: 70 }); for (let i = 0; i < 4; i++) strokes(c, [-115, -130 + i * 34, 115, -130 + i * 34], 2, 0.35); box(c, 70, -250, 22, 70, '#5a5652', 2); const CA = R.CaveArt && R.CaveArt.P; if (CA) CA.hide(c, r, -150, 230); },
    ice_chest(c, r) { poly(c, [-60, 0, -66, -60, -40, -96, 20, -104, 62, -70, 60, 0]); ink(c, 'rgba(200,230,245,.9)', 2.6); box(c, -36, -56, 72, 40, '#7a4e2a', 2.4); strokes(c, [-24, -56, -24, -16, 24, -56, 24, -16], 4, 1, '#3a3430'); strokes(c, [-50, -70, -20, -90, 30, -96, 50, -60], 2, 0.6, '#ffffff'); },
    // Vila dos Desterrados
    // banca do saque: de noite o dono pendura um lampião no poste da direita (a única luz da vila, fora a fogueira do receptador)
    stall_loot(c, r) { stall(c, r, 200, '#6a4a3a', '#a89070', 4); strokes(c, [94, -150, 94, -138], 1.6, 0.9); box(c, 87, -138, 14, 18, '#f2cf72', 1.8); strokes(c, [87, -129, 101, -129], 1.2, 0.5); },
    shack_fence(c, r) { house(c, r, 200, 130, '#7a6a52', '#5a5a5a', { lit: true, roofH: 40 }); for (let i = 0; i < 6; i++) strokes(c, [-100, -120 + i * 20, 100, -118 + i * 20], 2, 0.3); box(c, -150, -70, 40, 70, '#6a4a2e', 2); },
    board_wanted(c, r) { box(c, -70, -200, 10, 200, '#5a3a22'); box(c, 60, -200, 10, 200, '#5a3a22'); box(c, -86, -210, 172, 120, '#8a6238'); for (let i = 0; i < 3; i++) { box(c, -72 + i * 52, -196 + (i % 2) * 8, 40, 52, '#efe3c8', 2); c.beginPath(); c.arc(-52 + i * 52, -176 + (i % 2) * 8, 8, 0, 6.283); ink(c, '#5a4a3a', 1.4); } },
    // Altar do Sol Vermelho
    well(c, r) { c.beginPath(); c.ellipse(0, -40, 60, 16, 0, 0, 6.283); ink(c, '#8a6a4a', 2.6); box(c, -60, -40, 120, 40, '#a87a5a'); for (const s of [-1, 1]) box(c, s * 50 - 5, -140, 10, 100, '#6a4a2e', 2.4); box(c, -60, -148, 120, 10, '#6a4a2e', 2.4); strokes(c, [0, -140, 0, -80], 2, 0.9); box(c, -10, -80, 20, 18, '#7a5632', 2); },
    obelisk(c, r) { poly(c, [-36, 0, -24, -380, 0, -420, 24, -380, 36, 0]); ink(c, '#2a2026', 3); c.fillStyle = 'rgba(255,255,255,.08)'; poly(c, [-36, 0, -24, -380, 0, -420, 0, 0]); c.fill(); c.beginPath(); c.arc(0, -400, 16, 0, 6.283); ink(c, '#d87a3a', 2.4); for (let i = 0; i < 4; i++) strokes(c, [-14, -300 + i * 60, 14, -300 + i * 60], 2, 0.4, '#e0503a'); },
    tent_cult(c, r) { tent(c, r, 260, 220, '#8a2a1a', '#e8a03a'); box(c, -70, -44, 140, 44, '#6a3a22'); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-48 + i * 32, -48, 10, 6, 0, Math.PI, 0); ink(c, '#e0703a', 1.6); } },
    altar_sun(c, r) { for (let i = 0; i < 3; i++) box(c, -150 + i * 16, -i * 16 - 16, 300 - i * 32, 16, '#a85a38', 2.2); box(c, -90, -100, 180, 52, '#8a3a24'); c.beginPath(); c.arc(0, -180, 50, 0, 6.283); ink(c, '#b85a2a', 3); c.beginPath(); c.arc(0, -180, 34, 0, 6.283); ink(c, '#e0703a', 2.4); },
    deco() {},
  };

  // ---------- fundos por terra (longe, parallax 0,2) e por lugar (meio, 0,5) ----------
  function paintFar(c, tw, P, land, r, id) {
    const S = R.RegionScape; if (S && S.FAR && S.FAR[id]) { S.FAR[id](c, tw, P, r); return; }
    c.fillStyle = P.far;
    if (land === 'costa') { c.fillStyle = mixc(P.far, P.skyLow, 0.35); c.fillRect(0, BASE - 120, tw, 124); c.fillStyle = sh(P.far, -0.1); for (let i = 0; i < 3; i++) { const x = r() * tw, w = 140 + r() * 200; c.beginPath(); c.ellipse(x, BASE - 120, w / 2, 30 + r() * 30, 0, Math.PI, 0); c.fill(); } strokes(c, [0, BASE - 90, tw, BASE - 90, 0, BASE - 50, tw, BASE - 50], 2, 0.25, '#ffffff'); return; }
    const pts = [0, BASE + 4];
    for (let x = 0; x <= tw; x += 40) { const y = land === 'serra' ? BASE - 150 - Math.abs(Math.sin(x / tw * Math.PI * 4 + 1)) * 140 - r() * 20 : land === 'ermo' ? BASE - 90 - (Math.sin(x / tw * Math.PI * 3) > 0.4 ? 110 : 20) - r() * 8 : BASE - 80 - Math.sin(x / tw * Math.PI * 2 + 0.6) * 40 - r() * 14; pts.push(x, y); }
    pts.push(tw, BASE + 4); poly(c, pts); c.fill();
    if (land === 'serra') { c.fillStyle = 'rgba(255,255,255,.75)'; for (let x = 0; x < tw; x += 160) { const y = BASE - 150 - Math.abs(Math.sin(x / tw * Math.PI * 4 + 1)) * 140; poly(c, [x - 30, y + 34, x, y - 4, x + 30, y + 34]); c.fill(); } }
  }
  // o cenário de src/render/regionscape.js entra antes do fundo de sempre, no lugar da fileira genérica (Vila, Feira) e depois dele
  function paintMid(c, tw, P, id, r) {
    const S = R.RegionScape;
    if (S && S.MID_BACK[id]) S.MID_BACK[id](c, tw, P, r);
    if (S && S.MID[id]) S.MID[id](c, tw, P, r); else paintMidBase(c, tw, P, id, r);
    if (S && S.MID_FRONT[id]) S.MID_FRONT[id](c, tw, P, r);
  }
  function paintMidBase(c, tw, P, id, r) {
    const m = P.mid;
    const cypress = (x, hh, dead) => { if (dead) { strokes(c, [x, BASE, x, BASE - hh, x, BASE - hh * 0.6, x - 26, BASE - hh * 0.8, x, BASE - hh * 0.4, x + 22, BASE - hh * 0.62], 6, 1, sh(m, -0.3)); return; } c.beginPath(); c.ellipse(x, BASE - hh / 2, 18, hh / 2, 0, 0, 6.283); ink(c, m, 2.4); };
    if (id === 'necropole') { for (let x = 30; x < tw; x += 70 + r() * 60) cypress(x, 140 + r() * 80, r() < 0.5); for (let x = 50; x < tw; x += 50 + r() * 50) { c.beginPath(); c.moveTo(x - 10, BASE); c.lineTo(x - 10, BASE - 26); c.quadraticCurveTo(x, BASE - 38, x + 10, BASE - 26); c.lineTo(x + 10, BASE); c.closePath(); ink(c, sh(m, 0.2), 1.8); } return; }
    if (id === 'cogumelos') {
      const list = []; for (let x = 40; x < tw; x += 160 + r() * 120) list.push([x, 120 + r() * 120, 60 + r() * 50, ['#7a4a8a', '#4a5a8a', '#8a4a5a'][Math.floor(r() * 3)]]);
      // quem passa da beira do ladrilho é pintado de novo do outro lado: sem isso o chapéu saía cortado numa linha reta
      for (const dx of [-tw, 0, tw]) for (const [x0, hh, rw, col] of list) {
        const x = x0 + dx; if (x + rw < 0 || x - rw > tw) continue;
        box(c, x - 10, BASE - hh, 20, hh, sh(m, 0.3), 2);
        c.beginPath(); c.ellipse(x, BASE - hh, rw, rw * 0.5, 0, Math.PI, 0); c.closePath(); ink(c, col, 2.4);
        c.fillStyle = sh(col, 0.28); for (const [ox, oy, sr] of [[-0.52, 0.2, 0.11], [-0.06, 0.34, 0.14], [0.42, 0.22, 0.09]]) { c.beginPath(); c.ellipse(x + ox * rw, BASE - hh - oy * rw * 0.9, sr * rw, sr * rw * 0.6, 0, 0, 6.283); c.fill(); }
        c.beginPath(); c.ellipse(x, BASE - hh, rw * 0.9, rw * 0.11, 0, 0, Math.PI); c.closePath(); ink(c, sh(col, -0.3), 1.8);
      }
      return;
    }
    if (id === 'uivos') { for (let x = 0; x < tw; x += 28) { const hh = 150 + (x % 84 === 0 ? 14 : 0); poly(c, [x, BASE, x, BASE - hh, x + 13, BASE - hh - 16, x + 26, BASE - hh, x + 26, BASE]); ink(c, sh(m, 0.1), 2); } return; }
    if (id === 'gelo') { for (let x = 30; x < tw; x += 90 + r() * 70) { const hh = 120 + r() * 70; for (let j = 0; j < 4; j++) { const y = BASE - hh * (0.3 + j * 0.22), w = 46 - j * 9; poly(c, [x - w, y + 24, x, y - 30, x + w, y + 24]); ink(c, '#5a7a7a', 2); c.fillStyle = 'rgba(255,255,255,.8)'; poly(c, [x - w * 0.6, y + 6, x, y - 30, x + w * 0.6, y + 6]); c.fill(); } } return; }
    if (id === 'sol') { for (let x = 0; x < tw; x += 220 + r() * 140) { c.beginPath(); c.ellipse(x, BASE + 10, 180, 46, 0, Math.PI, 0); ink(c, sh(m, 0.25), 0); } for (let x = 100; x < tw; x += 300) strokes(c, [x, BASE, x, BASE - 90, x, BASE - 60, x - 20, BASE - 80, x, BASE - 50, x + 18, BASE - 70], 4, 1, sh(m, -0.3)); return; }
    if (id === 'desterrados') { for (let x = 40; x < tw; x += 140 + r() * 90) { const w = 70 + r() * 40, hh = 60 + r() * 30; box(c, x - w / 2, BASE - hh, w, hh, sh(m, 0.1), 2); poly(c, [x - w / 2 - 8, BASE - hh, x + w / 2 + 8, BASE - hh - 18, x + w / 2 + 8, BASE - hh + 4]); ink(c, sh(m, -0.2), 2); } return; }
    if (id === 'recife') { c.fillStyle = mixc(P.far, '#1e5a8a', 0.5); c.fillRect(0, BASE - 60, tw, 64); for (let x = 60; x < tw; x += 120 + r() * 90) { poly(c, [x - 30, BASE, x - 18, BASE - 40 - r() * 30, x + 14, BASE - 30, x + 30, BASE]); ink(c, sh(m, 0.1), 2); } return; }
    // vilas (Máscaras, Feira): casas e toldos lá atrás
    for (let x = 40; x < tw; x += 150 + r() * 80) { const w = 90 + r() * 40, hh = 90 + r() * 50, col = mixc(m, ['#d0b0a0', '#a0b0c0', '#c0c0a0'][Math.floor(r() * 3)], 0.5); box(c, x - w / 2, BASE - hh, w, hh, col, 2); roof(c, x, BASE - hh, w, 40, sh(P.accent, -0.2)); }
    if (id === 'mascaras') for (let x = 0; x < tw; x += 200) { c.beginPath(); c.moveTo(x, BASE - 230); c.quadraticCurveTo(x + 100, BASE - 190, x + 200, BASE - 230); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  }
  function paintGround(c, tw, P, id, r) {
    const gcol = P.ground; c.fillStyle = gcol; c.fillRect(0, BASE, tw, H0 - BASE);
    c.fillStyle = sh(gcol, -0.12); c.fillRect(0, BASE, tw, 10);
    c.fillStyle = sh(gcol, -0.08); for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(r() * tw, BASE + 20 + r() * 110, 8 + r() * 26, 2 + r() * 3, 0, 0, 6.283); c.fill(); }
    if (id === 'recife' || id === 'mascaras') { c.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(r() * tw, BASE + 30 + r() * 90, 1.5 + r() * 2, 0, 6.283); c.fill(); } }
    if (id === 'gelo') { c.fillStyle = 'rgba(160,190,210,.35)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(r() * tw, BASE + 30 + r() * 90, 20 + r() * 30, 4, 0, 0, 6.283); c.fill(); } }
    if (id === 'necropole' || id === 'cogumelos') { c.fillStyle = 'rgba(40,60,30,.25)'; for (let i = 0; i < 18; i++) { c.beginPath(); c.ellipse(r() * tw, BASE + 14 + r() * 100, 14 + r() * 20, 3, 0, 0, 6.283); c.fill(); } }
    const S = R.RegionScape; if (S && S.GROUND[id]) S.GROUND[id](c, tw, P, r);
    strokes(c, [0, BASE, tw, BASE], 3, 0.6);
  }

  // ---------- o renderizador ----------
  class Region {
    constructor(o) {
      this.id = o.id; this.R = AoB.Data.regions[o.id]; this.P = this.R.pal; this.W = this.R.W; this.land = this.R.land;
      // o Avesso não tem relógio no céu: hora fixa, sem chuva, lua própria (R.hour, R.moon, R.dim em src/game/juramento.js)
      this.time = this.R.hour != null ? this.R.hour : o.time; this.weather = this.R.hour != null ? 'clear' : o.weather || 'clear'; this.t = 0; this.caches = {};
      // o que a cena conta para o desenho: covas cavadas, cogumelos colhidos, baú aberto, bancas fechadas, maré, sombra do obelisco
      this.dug = []; this.ate = []; this.kingOpen = false; this.chest = false; this.shut = {}; this.tide = 1; this.shadow = null; this.lit = 0;
      const pal = { skyTop: this.P.skyTop, skyMid: this.P.skyMid, skyLow: this.P.skyLow, night: this.P.night, wall2: this.P.mid, accent: this.P.accent };
      this.skyPal = pal; this._sprites();
      // enfeites entre os lugares e a vida do lugar (src/render/regionscape.js)
      const S = R.RegionScape; this.deco = S ? S.decoSpots(this.id, this.R) : []; this.life = S ? new S.Life(this.id, this.R, this.deco) : null;
      if (this.life) this.life.time = o.time;           // a hora desde o começo (setTime só chega quando o relógio anda: parado, os sons e o sono dos pássaros não sabiam a hora)
      this.heroX = this.R.places[0].x; this.camX = this.heroX; this.viewW = 1000;
      this.wx = new R.Weather({ weather: this.land === 'serra' && this.id === 'gelo' ? 'snow' : this.weather, time: this.time, seed: AoB.hashStr(o.id) % 9000, pal,
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'region') AoB.Audio.play('thunder', { vol: 0.3 + pw * 0.4 }); }, d * 1000) });
      this.dark = new R.Darkness({ scroll: true });
      if (AoB.Gfx) AoB.Gfx.track(this);
    }
    _sprites() { this.glow = glowSprite('rgba(255,180,90,.95)'); this.glowA = glowSprite(this.P.accent); this.glowG = glowSprite('rgba(170,255,140,.9)'); this.glowV = glowSprite('rgba(210,150,255,.95)'); this.glowW = glowSprite('rgba(230,240,255,.9)'); }
    gfxReset() { this._sprites(); this.wx.gfxReset(); this.dark.gfxReset(); this.sky = null; if (this.w) this.resize(this.w, this.h, this.dpr); }
    get light() { return R.Sky.light(this.time); }
    setTime(time, weather) { if (this.life) this.life.time = time; if (this.R.hour != null) return; if (time === this.time && weather === this.weather) return; this.time = time; this.weather = weather; this.wx.set(time, this.id === 'gelo' ? 'snow' : weather); if (this.w) this._paintSky(); }
    resize(w, h, dpr) { this.w = w; this.h = h; this.k = h / H0; this.dpr = dpr; this._paintSky(); this._paintTiles(); this._paintProps(); }
    _canvas(wu, hu) { const s = Math.min(2, this.k * this.dpr), cv = AoB.canvas(Math.max(1, wu * s), Math.max(1, hu * s)), x = cv.getContext('2d'); x.scale(cv.width / wu, cv.height / hu); x.lineJoin = 'round'; x.lineCap = 'round'; return { cv, x }; }
    // primeira linha com tinta de uma camada do fundo, em unidades. Essas camadas são transparentes em cima (ali aparece o céu) e
    // carimbar a altura toda pintava à toa metade da tela por camada, três camadas por quadro (névoa, longe, meio). Lê a imagem uma
    // vez, em faixas de cima para baixo, e para na primeira com tinta.
    _top(o, hu, key) {
      const ck = this.id + '|' + key; if (TOPS[ck] != null) return TOPS[ck];          // em unidades: não muda com o tamanho da tela
      return (TOPS[ck] = this._scanTop(o, hu));
    }
    _scanTop(o, hu) {
      const cv = o.cv, W = cv.width, Hh = cv.height, step = Math.max(8, Math.ceil(Hh / 16));
      try { for (let y = 0; y < Hh; y += step) { const d = o.x.getImageData(0, y, W, Math.min(step, Hh - y)).data;
        for (let i = 3; i < d.length; i += 4) if (d[i]) return Math.max(0, y + Math.floor((i >> 2) / W) - 2) / Hh * hu; } } catch (e) { return 0; }
      return hu;
    }
    _rng(key) { const s = AoB.makeRng((AoB.hashStr(this.id + '|' + key) >>> 0) || 1); return () => s.next(); }
    _paintTiles() {
      let o = this._canvas(1400, BASE + 4); paintFar(o.x, 1400, this.P, this.land, this._rng('far'), this.id); this.far = { cv: o.cv, tw: 1400, top: this._top(o, BASE + 4, 'far') };
      o = this._canvas(1200, BASE + 4); paintMid(o.x, 1200, this.P, this.id, this._rng('mid')); this.mid = { cv: o.cv, tw: 1200, top: this._top(o, BASE + 4, 'mid') };
      o = this._canvas(840, H0 - BASE); o.x.translate(0, -BASE); paintGround(o.x, 840, this.P, this.id, this._rng('ground')); this.ground = { cv: o.cv, tw: 840 };
      const S = R.RegionScape; this.haze = null; this.front = null; this.vista = this.mid0 = this.cap = null;
      const V = S && S.VISTA && S.VISTA[this.id], C = S && S.CAP && S.CAP[this.id];       // a vista da chegada e a ponta da esquerda (só quem tem: src/render/mascaras.js)
      if (V) { o = this._canvas(V.w, V.h); o.x.translate(V.w / 2, V.h); V.paint(o.x, this.P, this._rng('vista')); this.vista = { cv: o.cv, V };
        if (V.mid0) { o = this._canvas(1200, BASE + 4); V.mid0(o.x, 1200, this.P, this._rng('mid')); this.mid0 = o.cv; } }
      if (C) { o = this._canvas(C.w, C.h); o.x.translate(C.ax, C.h - 18); C.paint(o.x, this.P); this.cap = { cv: o.cv, C }; }
      if (S && S.HAZE[this.id]) { o = this._canvas(1600, BASE + 4); S.HAZE[this.id](o.x, 1600, this.P, this._rng('haze')); this.haze = { cv: o.cv, tw: 1600, top: this._top(o, BASE + 4, 'haze') }; }
      if (S) { o = this._canvas(1400, S.FRONT_H); o.x.translate(0, -(H0 - S.FRONT_H)); S.paintFront(o.x, 1400, this.P, this.id, this._rng('front')); this.front = { cv: o.cv, tw: 1400 }; }
    }
    _paintProps() {
      for (const p of this.R.places) {
        const fn = ART[p.art]; if (!fn || p.art === 'deco' && !ART[p.art]) continue;
        const [sw, shh] = SIZE[p.art] || [300, 300], pad = 40;
        const { cv, x } = this._canvas(sw + pad * 2, shh + pad + 50); x.translate(sw / 2 + pad, shh + pad); fn(x, this._rng(p.id), this.P);
        this.caches[p.id] = { cv, wu: sw + pad * 2, hu: shh + pad + 50, ax: sw / 2 + pad, ay: shh + pad };
      }
      const S = R.RegionScape;
      if (S) for (const d of this.deco) { const key = 'deco:' + d.kind + ':' + d.v; if (this.caches[key]) continue; const A = S.DECO_ART[d.kind]; if (!A) continue;
        const [sw, shh] = S.DECO_SIZE, pad = 30, { cv, x } = this._canvas(sw + pad * 2, shh + pad + 30); x.translate(sw / 2 + pad, shh + pad); A.draw(x, this._rng(key), this.P);
        this.caches[key] = { cv, wu: sw + pad * 2, hu: shh + pad + 30, ax: sw / 2 + pad, ay: shh + pad }; }
      // mancha de terra revirada (cova cavada esta noite) e cogumelo colhido
      { const { cv, x } = this._canvas(160, 40); x.translate(80, 14); x.beginPath(); x.ellipse(0, 6, 64, 12, 0, 0, 6.283); ink(x, '#3a2c1e', 2); x.fillStyle = '#5a4430'; for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(-40 + i * 16, 2 - (i % 2) * 4, 9, 5, 0, 0, 6.283); x.fill(); } this.caches.dug = { cv, wu: 160, hu: 40, ax: 80, ay: 14 }; }
    }
    _paintSky() {
      const w = this.w, h = this.h, dpr = this.dpr || 1, cv = this.sky || AoB.canvas(1, 1); this.sky = cv; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr * BASE / H0 + 2);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = this.light, cloudy = this.weather === 'cloud' || this.weather === 'rain', gy = h * BASE / H0, P0 = this.R.pal, sc = this.R.moon ? [P0.skyTop, P0.skyMid, P0.skyLow] : R.Sky.colors(this.skyPal, this.time, this.weather);   // o Avesso tem o céu dele, não o da noite
      const gr = x.createLinearGradient(0, 0, 0, gy); gr.addColorStop(0, sc[0]); gr.addColorStop(0.55, sc[1]); gr.addColorStop(1, sc[2]); x.fillStyle = gr; x.fillRect(0, 0, w, gy + 2);
      if (AoB.Gfx) AoB.Gfx.probe('subregião', cv, 2, 2);
      const rr = AoB.makeRng(41);
      if (L.night > 0.4 && !cloudy) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,250,230,${(0.25 + rr.next() * 0.6) * L.night})`; x.fillRect(rr.next() * w, rr.next() * gy * 0.6, 1.5, 1.5); }
      const t = this.time, isDay = L.day > 0.5, f = isDay ? clamp((t - 6) / 13, 0, 1) : clamp(((t + 24 - 19) % 24) / 11, 0, 1);
      const bx = w * (0.12 + f * 0.76), by = gy * (0.7 - Math.sin(f * Math.PI) * 0.5), br = h * (this.id === 'sol' && isDay ? 0.07 : 0.045);
      if (this.R.moon) {                                   // a lua enorme do Avesso, parada no mesmo lugar
        const mx = w * 0.72, my = gy * 0.3, mr = h * 0.13;
        x.fillStyle = 'rgba(255,220,245,.16)'; x.beginPath(); x.arc(mx, my, mr * 1.6, 0, 6.283); x.fill(); x.fillStyle = '#f6e4f4'; x.beginPath(); x.arc(mx, my, mr, 0, 6.283); x.fill();
        x.fillStyle = 'rgba(150,90,150,.28)'; for (const [dx, dy, k2] of [[-0.3, -0.2, 0.22], [0.28, 0.1, 0.16], [-0.1, 0.42, 0.12]]) { x.beginPath(); x.arc(mx + dx * mr, my + dy * mr, k2 * mr, 0, 6.283); x.fill(); }
        for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(255,230,250,${0.2 + rr.next() * 0.6})`; x.fillRect(rr.next() * w, rr.next() * gy * 0.75, 1.6, 1.6); }
      } else if (!cloudy || !isDay) {
        x.fillStyle = isDay ? (this.id === 'sol' ? 'rgba(255,120,60,.35)' : 'rgba(255,240,190,.35)') : 'rgba(220,230,255,.18)'; x.beginPath(); x.arc(bx, by, br * 2.1, 0, 6.283); x.fill();
        x.fillStyle = isDay ? (this.id === 'sol' ? '#ff7a4a' : '#fff3c8') : '#e8ecf4'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill();
        // a lua de verdade (Aldeia dos Uivos): a fase do dia, a mesma conta das regras (src/game/regionverbs.js)
        if (!isDay) { const ph = this.moon != null ? this.moon : 4, k2 = Math.cos(ph / 8 * 6.283); if (ph !== 4) { x.fillStyle = sc[0]; x.beginPath(); x.arc(bx + br * 0.9 * (ph < 4 ? -1 : 1) * (1 + k2) * 0.5 + (ph === 0 ? 0 : 0), by, br * (ph === 0 ? 1.02 : 0.95), 0, 6.283); x.fill(); } }
      }
    }
    update(dt) {
      this.t += dt; this.wx.update(dt); if (!this.life) return;
      // os sons do lugar correm sempre; o movimento (pássaros, folhas, rajada) para com "reduzir movimento"
      this.life.tick(dt, this.camX, this.viewW, !!this.lit);
      if (!(AoB.Settings && AoB.Settings.get('reduceMotion'))) this.life.update(dt, this.heroX, this.camX, this.viewW);
    }
    /** Sons que a vida do lugar pediu neste quadro: [{ ev, o }] para AoB.Audio.play (a cena toca). */
    sounds() { return this.life && this.life.out.length ? this.life.sounds() : NONE; }
    _stamp(c, key, x, y) { const C = this.caches[key]; if (C) c.drawImage(C.cv, x - C.ax, y - C.ay, C.wu, C.hu); }
    /** Onde o meio da vista da chegada está na tela, em unidades a partir da beira esquerda. */
    _vistaX(camX) { const V = this.vista.V; return V.at * this.viewW - (camX - this.viewW / 2) * V.par; }
    _vista(c, camX, live) {
      const { cv, V } = this.vista, k = this.k, mid = this._vistaX(camX), x = (mid - V.w / 2) * k;
      if (x > this.w || x + V.w * k < 0) return;
      c.drawImage(cv, x, (BASE - V.h) * k, V.w * k, V.h * k);
      // o que se mexe na vista (cachoeira, lanternas subindo): unidades da vista, (0,0) = meio da base
      if (live && V.live) { c.save(); c.translate(mid * k, BASE * k); c.scale(k, k); V.live(c, this.t, this.light); c.restore(); }
    }

    drawBack(c, camX) {
      const w = this.w, h = this.h, k = this.k, t = this.t, L = this.light;
      if (!this.sky) return;
      c.drawImage(this.sky, 0, 0, w, h * BASE / H0 + 2 / (this.dpr || 1));
      if (!this.R.moon) this.wx.drawSky(c, w, h, h * BASE / H0, k);
      // só a parte com tinta de cada camada (T.top: ver _top)
      // first: um primeiro ladrilho diferente dos outros (a chegada não tem nada alto na frente da vista)
      const layer = (T, par, first) => { const top = T.top || 0, hu = BASE + 4 - top; if (hu <= 0) return; const tw = T.tw * k, sy = top / (BASE + 4) * T.cv.height; let x0 = ((-camX * par * k) % tw + tw) % tw - tw;
        if (first) { const s = -camX * par * k; if (s + tw > 0) AoB.stampRow(c, first, sy, s, s + 1, tw, top * k, hu * k, this.dpr); x0 = s + tw * Math.max(1, Math.floor(-s / tw)); }
        AoB.stampRow(c, T.cv, sy, x0, w, tw, top * k, hu * k, this.dpr); };
      this.camX = camX; this.viewW = w / k;
      const calm = AoB.Settings && AoB.Settings.get('reduceMotion'), life = calm ? null : this.life;
      // a névoa some no céu da noite (pintada com a cor do dia; sem isso viraria uma faixa clara no escuro)
      if (this.haze) { c.globalAlpha = 1 - L.night * 0.55; layer(this.haze, 0.1); c.globalAlpha = 1; }
      layer(this.far, 0.2); if (this.vista) this._vista(c, camX, !calm); layer(this.mid, 0.5, this.mid0);
      if (life) life.foam(c, camX, k, w, t);
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k);
      const vl = camX - w / k / 2 - 10, vr = camX + w / k / 2 + 10;
      if (life) life.sky(c, camX, vl, vr, L, t);
      const G = this.ground; AoB.stampRow(c, G.cv, 0, Math.floor(vl / G.tw) * G.tw, vr, G.tw, BASE, H0 - BASE, k * this.dpr);
      for (const d of this.deco) { if (d.x < vl - 140 || d.x > vr + 140) continue; this._stamp(c, 'deco:' + d.kind + ':' + d.v, d.x, d.y); }
      // as duas pontas fecham de verdade (mato, rocha ou água — a cor do fundo do meio, escurecida)
      // (um degradê de 120 unidades, não uma faixa chapada: a ponta escurece como mata fechada em vez de parecer tela cortada)
      const endC = sh(this.P.mid, -0.45), ev = rgb(endC), ea = a => `rgba(${ev[0] | 0},${ev[1] | 0},${ev[2] | 0},${a})`;
      if (this.cap) { const C = this.cap.C; if (vl < C.w - C.ax) c.drawImage(this.cap.cv, -C.ax, BASE + 18 - C.h, C.w, C.h); }
      else if (vl < 120) { const gr = c.createLinearGradient(0, 0, 120, 0); gr.addColorStop(0, endC); gr.addColorStop(0.35, ea(0.85)); gr.addColorStop(1, ea(0)); c.fillStyle = endC; if (vl < 0) c.fillRect(vl - 10, 0, -vl + 10 + 1 / (k * this.dpr), H0); c.fillStyle = gr; c.fillRect(0, 0, 120, H0); }
      if (vr > this.W - 120) { const gr = c.createLinearGradient(this.W, 0, this.W - 120, 0); gr.addColorStop(0, endC); gr.addColorStop(0.35, ea(0.85)); gr.addColorStop(1, ea(0)); c.fillStyle = endC; if (vr > this.W) c.fillRect(this.W - 1 / (k * this.dpr), 0, vr - this.W + 10, H0); c.fillStyle = gr; c.fillRect(this.W - 120, 0, 120, H0); }
      // a maré (Recife): água rasa cobrindo o chão; sobe e desce com a hora (a cena conta 0 = baixa, 1 = alta)
      if (this.id === 'recife' && this.tide > 0.02) { c.fillStyle = `rgba(40,110,150,${(0.25 + this.tide * 0.45).toFixed(3)})`; const top = BASE + 90 - this.tide * 70; c.fillRect(vl, top, vr - vl, H0 - top); c.strokeStyle = 'rgba(230,245,255,.5)'; c.lineWidth = 2; c.beginPath(); for (let x = Math.floor(vl / 60) * 60; x < vr; x += 60) { c.moveTo(x, top + Math.sin(t * 1.4 + x * 0.05) * 3); c.lineTo(x + 34, top + Math.sin(t * 1.4 + x * 0.05 + 1) * 3); } c.stroke(); }
      // a sombra do obelisco no chão (anda com a hora; a cena manda [de, até] em x do mundo)
      if (this.shadow) { const [a, b] = this.shadow; c.fillStyle = 'rgba(20,8,6,.34)'; c.beginPath(); c.moveTo(a, BASE + 34); c.lineTo(b, BASE + 34); c.lineTo(b + (b > a ? -10 : 10), BASE + 74); c.lineTo(a, BASE + 74); c.closePath(); c.fill(); }
      for (const p of this.R.places) {
        const C = this.caches[p.id]; if (!C || p.x - C.ax > vr || p.x - C.ax + C.wu < vl) continue;
        this._stamp(c, p.id, p.x, BASE);
        if (p.kind === 'grave' && this.dug.includes(p.slot)) this._stamp(c, 'dug', p.x, BASE + 18);
        if (p.kind === 'shroom') this._caps(c, p);
        if (p.kind === 'still') this._still(c, p);
        if (p.kind === 'threshold' && this.doorOpen) this._door(c, p);
        if (p.kind === 'blackfont' || p.kind === 'mirror') this._voidWater(c, p);
        if (p.kind === 'den') this._den(c, p);
        if (p.kind === 'icechest' && this.chest) { c.fillStyle = 'rgba(255,230,140,.8)'; c.beginPath(); c.ellipse(p.x, BASE - 56, 30, 5, 0, 0, 6.283); c.fill(); }
        if (p.kind === 'tidecave' && this.tide > 0.5) { c.fillStyle = 'rgba(40,110,150,.7)'; c.fillRect(p.x - 90, BASE - 60 * this.tide, 180, 60 * this.tide); }
      }
      if (life) life.back(c, camX, vl, vr, L, t);
      // chamas vivas: braseiros (Posto do Gelo, Mosteiro), velas do trono, o poço do culto
      const FL = R.CaveArt && R.CaveArt.flame;
      if (FL) for (const p of this.R.places) { if (p.x < vl - 60 || p.x > vr + 60) continue; if (p.art === 'brazier') FL(c, p.x, BASE - 64, t + p.x); }
      // lanternas penduradas (Vila das Máscaras e Feira à noite): bolinhas de cor que balançam
      if (this.id === 'mascaras' || this.id === 'feira') { const n = Math.ceil(this.W / 70); for (let i = 0; i < n; i++) { const x = i * 70 + 20; if (x < vl - 20 || x > vr + 20) continue; const y = BASE - 238 + Math.sin(i * 0.9) * 10 + Math.sin(t * 1.3 + i) * 2; c.fillStyle = ['#e05050', '#e0a83a', '#d0507a', '#50a0e0'][i % 4]; c.beginPath(); c.ellipse(x, y, 6, 8, 0, 0, 6.283); c.fill(); } }
      c.restore();
      this.wx.drawFog(c, w, h, (BASE + 18) * k, k, camX);
    }
    // a Destilaria trabalhando: fogo na boca da fornalha, vapor do capitel, a gota que cai no frasco. Logo depois de destilar
    // (this.brewT, a cena marca a hora) o alambique ferve mais forte por alguns segundos
    _still(c, p) {
      const t = this.t, x = p.x, hot = this.brewT != null && t - this.brewT < 2.4 ? 1 - (t - this.brewT) / 2.4 : 0, night = this.light.night;
      // lampiões e janela: o brilho tremula e cresce de noite
      c.save(); for (const [lx, ly, rad] of [[-196, -191, 40], [184, -183, 40], [4, -164, 46]]) { c.globalAlpha = 0.16 + night * 0.34 + Math.sin(t * 7 + lx) * 0.03 + hot * 0.3; c.drawImage(this.glow, x + lx - rad, BASE + ly - rad, rad * 2, rad * 2); } c.restore();
      // fogo na boca da fornalha
      for (let i = 0; i < 3; i++) { const fx = x - 176 + i * 11, fh = 14 + Math.sin(t * 9 + i * 2) * 4 + hot * 12; c.beginPath(); c.moveTo(fx - 7, BASE - 10); c.quadraticCurveTo(fx - 3, BASE - 10 - fh, fx, BASE - 16 - fh); c.quadraticCurveTo(fx + 5, BASE - 10 - fh, fx + 7, BASE - 10); c.closePath(); c.fillStyle = i === 1 ? '#ffd860' : '#ff8a2a'; c.fill(); }
      // vapor do capitel e fumaça da chaminé
      const n = 4 + Math.round(hot * 8);
      for (let i = 0; i < n; i++) { const a = (t * (0.35 + hot * 0.5) + i / n) % 1; c.fillStyle = `rgba(240,230,250,${((1 - a) * 0.34).toFixed(3)})`; c.beginPath(); c.arc(x - 165 + Math.sin(t * 2 + i * 1.7) * 7 - a * 16, BASE - 184 - a * 62, 4 + a * 9, 0, 6.283); c.fill(); }
      for (let i = 0; i < 5; i++) { const a = (t * 0.22 + i / 5) % 1; c.fillStyle = `rgba(${hot > 0 ? '214,160,255' : '224,214,226'},${((1 - a) * 0.3).toFixed(3)})`; c.beginPath(); c.arc(x + 112 + a * 26 + Math.sin(t + i) * 5, BASE - 432 - a * 56, 6 + a * 13, 0, 6.283); c.fill(); }
      // a gota que cai no frasco
      const d = (t * (0.9 + hot)) % 1; c.fillStyle = '#b06ae0'; c.beginPath(); c.arc(x - 46, BASE - 33 + d * d * 12, 2.6, 0, 6.283); c.fill();
      // logo depois de destilar: bolhas de luz sobem do frasco
      if (hot > 0) for (let i = 0; i < 10; i++) { const a = (t * 1.5 + i / 10) % 1; c.strokeStyle = `rgba(255,220,255,${(hot * (1 - a)).toFixed(3)})`; c.lineWidth = 1.8; c.beginPath(); c.arc(x - 46 + Math.sin(i * 2.3 + t * 3) * 16, BASE - 30 - a * 90, 2 + a * 4, 0, 6.283); c.stroke(); }
    }
    // os chapéus dos cogumelos na cor do dia (a cena conta as cores: this.caps[slot] = hex); colhidos ficam baixos e apagados
    _caps(c, p) {
      const col = (this.caps && this.caps[p.slot]) || '#cfc6b0', ate = this.ate.includes(p.slot), r = this._rng('cap' + p.slot);
      for (let i = 0; i < 6; i++) { const x = p.x - 80 + i * 32 + (r() - 0.5) * 10, hh = (26 + r() * 40) * (ate ? 0.4 : 1), rw = 16 + r() * 14; c.beginPath(); c.ellipse(x, BASE - hh, rw, rw * 0.55, 0, Math.PI, 0); c.closePath(); ink(c, ate ? sh(col, -0.5) : col, 2.2); if (!ate) { c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x - rw * 0.3, BASE - hh - rw * 0.25, 3, 0, 6.283); c.fill(); } }
    }

    drawFront(c, camX, focus) {
      const w = this.w, h = this.h, k = this.k, L = this.light, t = this.t;
      if (!this.sky) return;
      const vl = camX - w / k / 2 - 40, vr = camX + w / k / 2 + 40, sx = wx => (wx - camX) * k + w / 2, rain = this.weather === 'rain';
      const D = this.dark, dark = this.R.dim != null ? this.R.dim : (0.04 + L.night * 0.6 + (this.R.dark || 0) + (rain ? 0.08 : 0)) * (1 - this.wx.flash * 0.8);
      const dl = camX - w / k * 0.85 - 170, dr = camX + w / k * 0.85 + 170;
      if (focus) this.heroX = focus.x;
      const S = R.RegionScape, calm = AoB.Settings && AoB.Settings.get('reduceMotion');
      // frente: as silhuetas da borda de baixo (parallax 1,3) e a vida que passa na frente das figuras — tudo debaixo da escuridão
      if (this.front) { const F = this.front, fh = S.FRONT_H * k, tw = F.tw * k; let x0 = ((-camX * 1.3 * k) % tw + tw) % tw - tw; AoB.stampRow(c, F.cv, 0, x0, w, tw, h - fh, fh, this.dpr); }
      if (this.life && !calm) { c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); this.life.front(c, camX, vl, vr, L, t); c.restore(); }
      if (D.begin(w, h, this.P.night, dark, 0.3, camX * k)) {
        for (const p of this.R.places) { if (p.x < dl || p.x > dr) continue;
          if (p.art === 'brazier') D.hole(sx(p.x), (BASE - 80) * k, 220 * k, 0.95, 0.6);
          else if (p.kind === 'shop' || p.kind === 'stall' || p.kind === 'oracle' || p.kind === 'elder' || p.kind === 'meditate') D.hole(sx(p.x), (BASE - 110) * k, 170 * k, 0.7, 0.5);
          else if (p.kind === 'rite' || p.kind === 'fairy' || p.kind === 'shroom' || p.kind === 'offering') D.hole(sx(p.x), (BASE - 90) * k, 150 * k, 0.55, 0.1);
          else if (p.kind === 'threshold' || p.kind === 'blackfont' || p.kind === 'mirror') D.hole(sx(p.x), (BASE - 130) * k, 210 * k, 0.8, 0.2);
          else if (p.kind === 'still') D.hole(sx(p.x - 20), (BASE - 120) * k, 250 * k, 0.8, 0.4);
          // o lampião da banca só abre luz de noite e sem tom de fogo no furo (o brilho por cima já é quente): cada furo é pintado de novo
          // a cada quadro em que o herói anda, e 3 furos quentes de dia custavam ~0,8 ms por quadro no celular (medido, CPU 4×)
          if (p.art === 'stall_loot' && L.night > 0.2) D.hole(sx(p.x + 94), (BASE - 128) * k, 120 * k, 0.75 * L.night, 0); }
        if ((this.id === 'mascaras' || this.id === 'feira') && L.night > 0.3) for (let x = Math.floor(dl / 140) * 140 + 20; x < dr; x += 140) D.hole(sx(x), (BASE - 236) * k, 90 * k, 0.55, 0.5);
        if (S) for (const d of this.deco) { const A = S.DECO_ART[d.kind]; if (A && A.light && d.x > dl && d.x < dr) D.hole(sx(d.x + A.light[0]), (d.y + A.light[1]) * k, 110 * k, 0.7, 0.5); }
        if (focus) D.hole(sx(focus.x), (focus.y - 60) * k, 140 * k, 0.4);
        D.draw(c);
      }
      if (this.life && this.life.fog.length && !calm) { c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); this.life.mist(c, vl, vr, L); c.restore(); }
      if (L.dusk > 0.05) { c.fillStyle = `rgba(255,${L.dawn > L.dusk * 0.9 ? 150 : 118},70,${(L.dusk * 0.1).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      // calor do Altar (de dia): tremor alaranjado na tela inteira, mais forte ao meio-dia
      if (this.id === 'sol' && L.day > 0.5) { const hot = clamp(1 - Math.abs(this.time - 13) / 6, 0, 1); if (hot > 0.05) { c.fillStyle = `rgba(255,110,40,${(hot * 0.1).toFixed(3)})`; c.fillRect(0, 0, w, h); } }
      // brilhos por cima da escuridão
      c.save(); c.translate(w / 2 - camX * k, 0); c.scale(k, k); c.globalCompositeOperation = 'lighter';
      const glow = (img, x, y, r, a) => { if (a <= 0.01 || x + r < vl || x - r > vr) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - r, y - r, r * 2, r * 2); };
      // as janelas da montanha da chegada acendem de noite (andam junto com a vista)
      if (this.vista && L.night > 0.25) { const mid = camX - w / k / 2 + this._vistaX(camX); for (const [lx, ly] of this.vista.V.lights) glow(this.glow, mid + lx, BASE + ly, 17, L.night * 0.6); }
      for (const p of this.R.places) {
        if (p.x < vl - 200 || p.x > vr + 200) continue;
        if (p.art === 'brazier') glow(this.glow, p.x, BASE - 80, 90 + Math.sin(t * 11 + p.x) * 6, 0.35 + L.night * 0.4);
        if (p.art === 'crypt_queen') { glow(this.glowG, p.x, BASE - 140, 110, 0.18 + L.night * 0.3); glow(this.glow, p.x - 150, BASE - 90, 30, 0.5); glow(this.glow, p.x + 150, BASE - 90, 30, 0.5); }
        if (p.art === 'mausoleum') glow(this.glowG, p.x, BASE - 282, 30, 0.35 + L.night * 0.4);
        // a fresta da tampa: quase apagada fechada, viva e pulsando quando o Rei espera (a cena manda this.kingOpen)
        if (p.art === 'crypt_king') glow(this.glowG, p.x, BASE - 90, this.kingOpen ? 84 + Math.sin(t * 3) * 8 : 40, this.kingOpen ? 0.5 + L.night * 0.3 : 0.08 + L.night * 0.12);
        if (p.art === 'fairy_ring') for (let i = 0; i < 8; i++) { const a = (t * 0.3 + i / 8) % 1; glow(this.glowV, p.x - 100 + i * 28 + Math.sin(t + i) * 10, BASE - 20 - a * 140, 8, (1 - a) * (0.5 + L.night * 0.4)); }
        if (p.kind === 'shroom' && !this.ate.includes(p.slot)) glow(this.glowA, p.x, BASE - 40, 70, 0.12 + L.night * 0.3);
        if (p.art === 'tent_oracle') glow(this.glowW, p.x, BASE - 64, 30, 0.4 + Math.sin(t * 2) * 0.1);
        if (p.art === 'obelisk') glow(this.glow, p.x, BASE - 400, 26, 0.4);
        if (p.art === 'altar_sun') glow(this.glow, p.x, BASE - 180, 70, 0.2 + (this.time >= 12 && this.time < 14 ? 0.4 : 0));
        if (p.art === 'stone_circle') glow(this.glowW, p.x, BASE - 60, 130, this.lit ? 0.35 : 0.06);
        if (p.art === 'stall_loot') glow(this.glow, p.x + 94, BASE - 128, 34 + Math.sin(t * 7 + p.x) * 2, L.night * 0.55);   // aceso só de noite
        if (p.art === 'mo_well') glow(this.glow, p.x, BASE - 56, 60, 0.18 + L.night * 0.3);
        if (p.art === 'mo_abbot') glow(this.glow, p.x, BASE - 140, 100, 0.1 + L.night * 0.3);
        if (p.kind === 'threshold' && this.doorOpen) glow(this.glow, p.x, BASE - 150, 170, 0.3 + Math.sin(t * 2) * 0.08);
        if (p.art === 'av_door') glow(this.glowW, p.x, BASE - 110, 130, 0.3);
        if (p.art === 'av_font' && !(this.used && this.used.font)) glow(this.glowV, p.x, BASE - 160, 70, 0.4 + Math.sin(t * 2.4) * 0.12);
        if (p.art === 'av_mirror') glow(this.glowV, p.x, BASE - 168, 110, 0.16 + Math.sin(t * 1.4) * 0.06);
        if (p.art === 'av_stall') for (const s of [-1, 1]) glow(this.glowV, p.x + s * 92, BASE - 124, 44, 0.45);
        if (p.art === 'av_den') glow(this.glowV, p.x, BASE - 60, 90, 0.3);
        if (p.art === 'still') { glow(this.glow, p.x - 88, BASE - 18, 46 + Math.sin(t * 8) * 4, 0.3 + L.night * 0.4); glow(this.glowV, p.x + 96, BASE - 26, 30, 0.25 + L.night * 0.35); }
        if ((p.kind === 'shop' || p.kind === 'stall' || p.kind === 'elder' || p.kind === 'meditate') && !this.shut[p.id]) glow(this.glow, p.x, BASE - 120, 60, L.night * 0.4);
      }
      if (S) for (const d of this.deco) { const A = S.DECO_ART[d.kind]; if (A && A.light) glow(this.glow, d.x + A.light[0], d.y + A.light[1], 40, 0.1 + L.night * 0.5); }
      if (this.id === 'mascaras' || this.id === 'feira') { const n = Math.ceil(this.W / 70); for (let i = 0; i < n; i++) { const x = i * 70 + 20; glow(this.glow, x, BASE - 238 + Math.sin(i * 0.9) * 10, 22, 0.2 + L.night * 0.5); } }
      // vagalumes no Vale e na Aldeia à noite; brasas no Altar à noite
      const fl = L.night * (rain ? 0.2 : 1);
      if (fl > 0.05 && (this.id === 'cogumelos' || this.id === 'uivos' || this.id === 'necropole')) for (let i = 0; i < 26; i++) { const fx = (i * 137) % this.W, x = fx + Math.sin(t * 0.5 + i) * 40, y = BASE - 60 - ((i * 53) % 200) + Math.sin(t * 0.8 + i * 1.3) * 24; glow(this.id === 'necropole' ? this.glowG : this.glowA, x, y, 6, fl * (0.5 + Math.sin(t * 3 + i * 3) * 0.5)); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.restore();
      if (this.id === 'recife' && this.mid) this._beacon(c, camX, Math.max(L.night, L.dusk * 0.7), t, calm);
      this.wx.drawFront(c, w, h, BASE * k, k);
    }
    // o farol do rochedo (MID_BACK do Recife em regionscape.js: camada do meio, parallax 0,5, x = 520 da peça de 1200): de noite acende
    // e o facho gira devagar — quando aponta para quem olha, a lâmpada brilha mais; quando aponta de lado, o facho se estica sobre o
    // mar. Em tela, por cima da escuridão.
    _beacon(c, camX, lit, t, calm) {
      if (lit < 0.15) return;
      const k = this.k, tw = this.mid.tw * k, x0 = ((-camX * 0.5 * k) % tw + tw) % tw - tw, y = (BASE - 272) * k, ph = calm ? 0 : Math.cos(t * 0.9);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let x = x0 + 520 * k; x < this.w + 40 * k; x += tw) {
        if (x < -440 * k) continue;
        const len = ph * 420 * k, a = lit * 0.24 * Math.abs(ph);
        if (a > 0.01) { const gr = c.createLinearGradient(x, y, x + len, y); gr.addColorStop(0, `rgba(255,240,190,${a.toFixed(3)})`); gr.addColorStop(1, 'rgba(255,240,190,0)');
          c.fillStyle = gr; c.beginPath(); c.moveTo(x, y - 4 * k); c.lineTo(x + len, y - 26 * k); c.lineTo(x + len, y + 26 * k); c.lineTo(x, y + 4 * k); c.closePath(); c.fill(); }
        const r = (18 + (1 - Math.abs(ph)) * 16) * k; c.globalAlpha = Math.min(1, lit * (0.45 + (1 - Math.abs(ph)) * 0.45)); c.drawImage(this.glowW, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
      }
      c.restore();
    }
    /** O lugar sob um ponto do mundo (clique/toque). */
    placeAt(wx, wy) {
      for (const p of this.R.places) { if (p.kind === 'deco' || p.kind === 'obelisk') continue; const [sw, shh] = SIZE[p.art] || [300, 300]; if (Math.abs(wx - p.x) < Math.min(150, sw / 2) && wy > BASE - shh && wy < BASE + 50) return p; }
      return null;
    }
  }
  Object.assign(Region, { H0, BASE, WALK, NPC_Y, ART, SIZE, kit: { poly, ink, strokes, box, roof, house, sh, mixc, rgb, INK } });
  R.Region = Region;
  // a boca da subregião na beira da estrada (src/render/road.js): placa + portal no desenho do lugar, em miniatura
  R.RegionMouth = function (c, id, x, y, t) {
    const Rg = AoB.Data.regions[id]; if (!Rg) return;
    const ex = Rg.places[0], fn = ART[ex.art]; c.save(); c.translate(x, y); c.scale(0.62, 0.62); if (fn) fn(c, (s => () => s.next())(AoB.makeRng(AoB.hashStr(id))), Rg.pal); c.restore();
    // placa com o nome e o ícone do lugar
    // o nome cabe na placa: uma linha se couber em 128 unidades; senão quebra no espaço mais perto do meio (duas linhas menores)
    c.save(); c.translate(x + 120, y); c.font = '700 13px "Cinzel", serif';
    const MAXW = 128, words = Rg.name.split(' '); let lines = [Rg.name], fs = 13;
    if (c.measureText(Rg.name).width > MAXW && words.length > 1) { let best = 1, bd = 1e9; for (let i = 1; i < words.length; i++) { const d = Math.abs(c.measureText(words.slice(0, i).join(' ')).width - c.measureText(words.slice(i).join(' ')).width); if (d < bd) { bd = d; best = i; } } lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')]; fs = 12; }
    c.font = `700 ${fs}px "Cinzel", serif`; const wid = Math.max(...lines.map(l => c.measureText(l).width)); if (wid > MAXW) fs = Math.max(9, Math.floor(fs * MAXW / wid));
    const bh = lines.length > 1 ? 46 : 34, top = -116 - bh;
    box(c, -5, -120, 10, 120, '#6a4a2e', 2.4); box(c, -74, top, 150, bh, '#e8dcc0', 2.6); c.fillStyle = Rg.color; c.fillRect(-70, top + 4, 7, bh - 8);
    c.fillStyle = INK; c.font = `700 ${fs}px "Cinzel", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, 5, top + bh / 2 + (lines.length > 1 ? (i - 0.5) * (fs + 3) : 0))); c.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
