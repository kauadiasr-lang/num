/* Mapa do mundo — o desenho, no traço do jogo: cor chapada, contorno de nanquim grosso e sombra recortada do lado direito (a luz
 * vem da esquerda, como na estrada, nos portões e nos gladiadores). A Terra do Meio é o círculo do centro; cada cidade tem a sua
 * terra em volta e uma estrada até o centro (toda viagem é cidade → Terra do Meio → cidade; a regra mora em src/game/worldmap.js).
 * A primeira versão era uma carta de pergaminho (bege sobre bege, aquarela, rosa dos ventos, rota tracejada): o jogador achou feia
 * e com cara de gerada; nada nela tinha o traço do resto do jogo. Esta usa as mesmas regras de desenho da estrada.
 * Camadas: a base (terras, mar, estradas, árvores, montes) é pintada uma vez por tamanho; as nuvens (o que ainda não foi andado)
 * são outra tela, refeita só quando algo muda ou enquanto um trecho novo se abre; por cima, a cada quadro, o que se mexe ou depende
 * do jogo (cidades, placas, covis, jornada, herói, rota). Tudo em unidades de desenho (1000 × 625), escalado para a tela.
 * Os enfeites saem de um sorteio de semente fixa: o mapa é o mesmo em todo jogo. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, D = AoB.Data, Game = AoB.Game, { clamp, lerp } = AoB;
  const W = 1000, H = 625, CX = 500, CY = 318, SQ = 0.86;       // SQ: visto um pouco de cima (os círculos saem achatados)
  // cantos: Sylvaneth (bosque) a noroeste, Kharzum (serra) a nordeste, Porto (costa) a sudoeste, junto ao mar, Gorkhal (ermo) a sudeste
  const POS = { sylvaneth: [196, 140], kharzum: [804, 140], porto: [204, 488], gorkhal: [800, 494] };
  const FOREST = [500, 74];                         // Floresta Ancestral: no alto, fora das estradas (a trilha sai de todo portão)
  const MID_R = 116;                                // raio da Terra do Meio
  const SEA_LABEL = [150, 612], SHIP = [66, 548];       // no fundo do mar, longe da praia
  const MID_CAVE = [CX + 70, CY + 8];
  // subregiões da Terra do Meio (src/game/regions.js): a Feira à esquerda da praça (fica antes da placa, para quem sai), a Necrópole
  // em cima (depois da placa, para quem chega)
  const MID_REGION = { feira: [CX - 72, CY + 6], necropole: [CX + 30, CY - 58] };                // covil da Terra do Meio: à direita da praça (embaixo fica a placa, nas diagonais as estradas)
  const INK = '#1f170f';
  const REG_OFF = 34;                               // distância do desenho da subregião até a estrada (a trilha liga os dois)
  const REG_NUDGE = { uivos: [32, 0] };             // a paliçada encostava no nome do Santuário no celular (lá o nome e o desenho crescem)
  // a cor de cada terra vem da paleta da estrada (D.biomes), um pouco mais viva: vista de cima, a terra é o chão e o mato juntos
  const LAND = { costa: '#c4b46e', campos: '#a2bb5c', ermo: '#c47b4b', bosque: '#5f9452', serra: '#94918a', forest: '#3f6c46' };
  const SEA = '#4a86bd', SHALLOW = '#8cc3e6', SAND = '#ead7a0', ROAD = '#ecdcb0', PAVE = '#dccfae', WOOD = '#c99a5e';
  // espessura do nanquim: 1 na carta do desktop; na carta pequena do celular (~450 px para 1000 unidades) cresce, senão as linhas somem
  let LW = 1;

  // ---------- cores e ruído ----------
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const css = a => `rgb(${a.map(v => Math.round(clamp(v, 0, 255))).join(',')})`;
  const sh = (h, k) => { const c = rgbOf(h); return css(k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (255 - v) * k)); };
  function noise2(seed) {
    const h = (x, y) => { let n = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), xf), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), xf), yf); };
  }
  const N1 = noise2(11), N2 = noise2(29);

  // ---------- geometria: a estrada de cada cidade até o centro ----------
  // curva suave (Bézier quadrática) com um desvio fixo por cidade: estrada nunca é régua
  const BEND = { sylvaneth: 26, kharzum: -22, porto: -24, gorkhal: 20 };
  function ctrl(city) {
    const [x0, y0] = POS[city], mx = (x0 + CX) / 2, my = (y0 + CY) / 2, dx = CX - x0, dy = CY - y0, L = Math.hypot(dx, dy) || 1;
    return [mx - dy / L * BEND[city], my + dx / L * BEND[city]];
  }
  /** Ponto da estrada da cidade a s passos do portão dela (0 = portão, HALF = centro). */
  function roadPt(city, s) {
    const t = clamp(s / Game.MAP.HALF, 0, 1), [x0, y0] = POS[city], [qx, qy] = ctrl(city), u = 1 - t;
    return [u * u * x0 + 2 * u * t * qx + t * t * CX, u * u * y0 + 2 * u * t * qy + t * t * CY];
  }
  R.worldMapGeo = { W, H, POS, CENTER: [CX, CY], FOREST, roadPt };

  // ---------- as terras: fatias em volta do centro ----------
  // cada terra é uma fatia (em graus, y para baixo) com a divisa torta; a floresta é a fatia de cima, entre o bosque e a serra
  const DEG = Math.PI / 180;
  const SECT = { bosque: [180, 238], forest: [238, 302], serra: [302, 360], ermo: [0, 90], costa: [90, 180] };
  const once = {};
  const pt = (a, r) => [CX + Math.cos(a) * r, CY + Math.sin(a) * r * SQ];
  function border(deg) {
    const key = 'b' + deg; if (once[key]) return once[key];
    const out = [];
    for (let r = MID_R - 24; r <= 830; r += 12) { const a = deg * DEG + (N1(r / 80 + deg, deg * 0.37) - 0.5) * 0.36 * Math.min(1, r / 240); out.push(pt(a, r)); }
    return (once[key] = out);
  }
  function sectorPath(c, d0, d1) {
    const A = border(d0 % 360), B = border(d1 % 360);
    c.beginPath(); c.moveTo(A[0][0], A[0][1]); for (const p of A) c.lineTo(p[0], p[1]);
    for (let d = d0; d <= d1; d += 4) { const p = pt(d * DEG, 830); c.lineTo(p[0], p[1]); }
    for (let i = B.length - 1; i >= 0; i--) c.lineTo(B[i][0], B[i][1]);
    c.closePath();
  }
  function midPath(c, grow = 0) {
    c.beginPath();
    for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, k = 1 + (N2(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5) - 0.5) * 0.14, p = pt(a, MID_R * k + grow); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
    c.closePath();
  }
  // a costa: o mar fica no canto de baixo à esquerda, junto do Porto
  const COAST = [[-20, 286], [30, 318], [62, 372], [84, 430], [104, 488], [132, 532], [176, 562], [246, 584], [330, 600], [420, 616], [520, 650]];
  function coast() {
    if (once.coast) return once.coast; const out = [];
    for (let i = 0; i < COAST.length - 1; i++) {
      const [x0, y0] = COAST[i], [x1, y1] = COAST[i + 1], L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      for (let t = 0; t < L; t += 5) { const x = x0 + (x1 - x0) * t / L, y = y0 + (y1 - y0) * t / L, n = (N1(x / 26, y / 26) - 0.5) * 16 + (N2(x / 9, y / 9) - 0.5) * 5; out.push([x + nx * n, y + ny * n]); }
    }
    out.push(COAST[COAST.length - 1]); return (once.coast = out);
  }
  const coastY = x => { for (let i = 0; i < COAST.length - 1; i++) { const [x0, y0] = COAST[i], [x1, y1] = COAST[i + 1]; if (x <= x1) return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0), 0, 1); } return 1e9; };
  const seaAt = (x, y) => x < 520 && y > coastY(x) - 10;
  function seaPath(c) { const C = coast(); c.beginPath(); c.moveTo(-30, 260); for (const p of C) c.lineTo(p[0], p[1]); c.lineTo(540, 690); c.lineTo(-30, 690); c.closePath(); }
  function coastLine(c) { const C = coast(); c.beginPath(); C.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); }
  const regionOf = (x, y) => {
    if (seaAt(x, y)) return 'sea';
    if (Math.hypot(x - CX, (y - CY) / SQ) < MID_R - 8) return 'campos';
    const d = ((Math.atan2((y - CY) / SQ, x - CX) / DEG) + 360) % 360;
    for (const k in SECT) if (d >= SECT[k][0] && d < SECT[k][1]) return k;
    return 'ermo';
  };

  // ---------- primitivas no traço do jogo ----------
  function ink(c, fill, lw = 1.7) { if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = lw * LW; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  /** Pinta a metade direita do caminho `path` mais escura (a sombra recortada do jogo). */
  function shadeRight(c, path, col, x0) { c.save(); path(); c.clip(); c.fillStyle = col; c.fillRect(x0, -400, 800, 800); c.restore(); }
  function blob(c, cx, cy, rx, ry, n, r, jag = 0.16) {
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * 6.283, k = 1 + (i % 2 ? -jag : jag * 0.4) * (0.6 + r() * 0.8), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      if (!i) c.moveTo(x, y); else c.quadraticCurveTo(cx + Math.cos(a - 3.14 / n) * rx * 1.12, cy + Math.sin(a - 3.14 / n) * ry * 1.12, x, y);
    }
    c.closePath();
  }
  const foot = (c, w) => { c.fillStyle = 'rgba(20,14,8,.2)'; c.beginPath(); c.ellipse(w * 0.12, 0, w * 0.62, w * 0.17, 0, 0, 6.283); c.fill(); };

  // desenhos de cada terra (0,0 = pé; s = tamanho em unidades). r = sorteio próprio do desenho (o mesmo em todo jogo)
  const GL = {
    tree(c, s, r, leaf) {
      foot(c, s); poly(c, [-s * 0.1, 0, -s * 0.07, -s * 0.6, s * 0.07, -s * 0.6, s * 0.1, 0]); ink(c, '#6b4a2e', 1.4);
      const cp = () => blob(c, 0, -s * 0.95, s * 0.62, s * 0.55, 10, r);
      cp(); c.fillStyle = leaf; c.fill(); shadeRight(c, cp, sh(leaf, -0.28), s * 0.08);
      c.fillStyle = sh(leaf, 0.2); c.beginPath(); c.ellipse(-s * 0.22, -s * 1.16, s * 0.2, s * 0.13, -0.4, 0, 6.283); c.fill(); cp(); ink(c, null);
    },
    elm(c, s, r) {                                    // árvore élfica: tronco claro e alto, copa verde-azulada em duas camadas
      foot(c, s); poly(c, [-s * 0.09, 0, -s * 0.05, -s * 1.0, s * 0.05, -s * 1.0, s * 0.09, 0]); ink(c, '#d8ceb0', 1.4);
      for (const [y, k] of [[-s * 0.95, 0.5], [-s * 1.35, 0.42]]) { const cp = () => blob(c, 0, y, s * k * 1.15, s * k * 0.75, 10, r); cp(); c.fillStyle = '#4f9a78'; c.fill(); shadeRight(c, cp, '#3a7a5e', s * 0.06); cp(); ink(c, null); }
    },
    pine(c, s, r, leaf, snow) {
      foot(c, s * 0.8); c.fillStyle = '#5a3e28'; c.fillRect(-s * 0.06, -s * 0.3, s * 0.12, s * 0.3);
      for (let i = 0; i < 2; i++) { const y = -s * 0.25 - i * s * 0.48, w = s * (0.5 - i * 0.12), p = [-w, y, 0, y - s * 0.8, w, y];
        poly(c, p); c.fillStyle = leaf; c.fill(); shadeRight(c, () => poly(c, p), sh(leaf, -0.3), 0);
        if (snow) { c.fillStyle = '#eef2f6'; poly(c, [-w * 0.3, y - s * 0.56, 0, y - s * 0.8, w * 0.26, y - s * 0.58]); c.fill(); }
        poly(c, p); ink(c, null, 1.5); }
    },
    mount(c, s, r, snow) {                            // monte da serra: pico torto, sombra do lado direito, neve no topo
      const w = s * 1.9, h = s * (1.3 + r() * 0.5), top = (r() - 0.5) * w * 0.16;
      const p = [-w / 2, 0, -w * 0.2, -h * 0.66, top, -h, w * 0.2, -h * 0.72, w / 2, 0];
      c.fillStyle = 'rgba(20,14,8,.2)'; c.beginPath(); c.ellipse(w * 0.08, 0, w * 0.55, w * 0.1, 0, 0, 6.283); c.fill();
      poly(c, p); c.fillStyle = '#9d9aa0'; c.fill();
      c.save(); poly(c, p); c.clip(); c.fillStyle = '#76747e'; poly(c, [top, -h, w * 0.2, -h * 0.72, w / 2, 0, top + w * 0.06, 0]); c.fill();
      if (snow) { c.fillStyle = '#f1f4f8'; poly(c, [-w * 0.26, -h * 0.6, -w * 0.12, -h * 0.66, top - w * 0.02, -h * 0.58, top + w * 0.08, -h * 0.66, w * 0.2, -h * 0.62, w * 0.26, -h * 0.75, top, -h * 1.1]); c.fill(); }
      c.restore(); poly(c, p); ink(c, null, 1.9);
      c.strokeStyle = 'rgba(31,23,15,.35)'; c.lineWidth = 1.2 * LW; c.beginPath(); c.moveTo(top, -h); c.lineTo(top + w * 0.06, -h * 0.4); c.stroke();
    },
    crys(c, s) { foot(c, s); for (const [x, h, a] of [[-s * 0.3, s * 1.0, -0.25], [s * 0.05, s * 1.3, 0.05], [s * 0.38, s * 0.8, 0.35]]) { c.save(); c.translate(x, 0); c.rotate(a); poly(c, [-s * 0.16, 0, -s * 0.16, -h * 0.8, 0, -h, s * 0.16, -h * 0.8, s * 0.16, 0]); ink(c, '#f2b24a', 1.3); c.restore(); } },
    tooth(c, s, r) {                                  // pedra-dente do ermo, vermelha, com camadas
      const p = [-s * 0.45, 0, -s * 0.36, -s * 1.2, -s * 0.06, -s * (1.5 + r() * 0.3), s * 0.3, -s * 1.15, s * 0.46, 0];
      foot(c, s); poly(c, p); c.fillStyle = '#b8603e'; c.fill(); shadeRight(c, () => poly(c, p), '#8f4530', s * 0.02);
      c.strokeStyle = 'rgba(31,23,15,.35)'; c.lineWidth = 1.1 * LW; c.beginPath(); for (const y of [0.4, 0.8]) { c.moveTo(-s * 0.4, -s * y); c.lineTo(s * 0.38, -s * (y + 0.06)); } c.stroke();
      poly(c, p); ink(c, null);
    },
    dune(c, s) {
      const path = () => { c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s * 0.35, -s * 0.62, s * 0.1, -s * 0.5); c.quadraticCurveTo(s * 0.62, -s * 0.38, s, 0); c.closePath(); };
      path(); c.fillStyle = '#dca06a'; c.fill(); shadeRight(c, path, '#c07f4e', s * 0.08); path(); ink(c, null, 1.4);
    },
    dead(c, s, r) {
      const segs = []; const br = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; segs.push(x, y, ex, ey); if (d > 0) { br(ex, ey, a - 0.55, l * 0.66, d - 1); br(ex, ey, a + 0.5, l * 0.6, d - 1); } };
      br(0, 0, -Math.PI / 2 + (r() - 0.5) * 0.3, s * 0.6, 2); c.lineCap = 'round';
      for (const [col, lw] of [[INK, 3.4], ['#6a4a30', 1.6]]) { c.strokeStyle = col; c.lineWidth = lw * LW; c.beginPath(); for (let i = 0; i < segs.length; i += 4) { c.moveTo(segs[i], segs[i + 1]); c.lineTo(segs[i + 2], segs[i + 3]); } c.stroke(); }
    },
    olive(c, s, r) {                                  // oliveira: tronco torto, copa larga e prateada
      foot(c, s); poly(c, [-s * 0.12, 0, -s * 0.02, -s * 0.5, s * 0.1, -s * 0.5, s * 0.08, 0]); ink(c, '#6e5a44', 1.3);
      const cp = () => blob(c, 0, -s * 0.78, s * 0.72, s * 0.38, 12, r); cp(); c.fillStyle = '#8fa66a'; c.fill(); shadeRight(c, cp, '#71884f', s * 0.1);
      c.fillStyle = 'rgba(235,240,215,.7)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(-s * 0.5 + r() * s, -s * 0.95 + r() * s * 0.3, s * 0.07, s * 0.035, 0, 0, 6.283); c.fill(); }
      cp(); ink(c, null);
    },
    cypr(c, s) {
      const path = () => { c.beginPath(); c.moveTo(0, -s * 1.7); c.bezierCurveTo(s * 0.34, -s * 1.3, s * 0.36, -s * 0.4, s * 0.2, -s * 0.12); c.quadraticCurveTo(0, 0, -s * 0.2, -s * 0.12); c.bezierCurveTo(-s * 0.36, -s * 0.4, -s * 0.34, -s * 1.3, 0, -s * 1.7); };
      foot(c, s * 0.6); path(); c.fillStyle = '#3f6334'; c.fill(); shadeRight(c, path, '#2e4b26', s * 0.04); path(); ink(c, null, 1.5);
    },
    field(c, s, r) {                                  // roça vista de cima: um retângulo torto com sulcos
      const rot = (r() - 0.5) * 0.9, col = r() < 0.5 ? '#e1c56a' : '#b4cc6a', w = s * 1.4, h = s * 0.85;
      c.save(); c.rotate(rot); poly(c, [-w / 2, -h / 2, w / 2, -h / 2 - 2, w / 2 + 2, h / 2, -w / 2, h / 2 + 1]); c.fillStyle = col; c.fill();
      c.strokeStyle = sh(col, -0.25); c.lineWidth = 1.1 * LW; c.beginPath(); for (let x = -w / 2 + 4; x < w / 2; x += 4.5) { c.moveTo(x, -h / 2 + 1); c.lineTo(x, h / 2 - 1); } c.stroke();
      poly(c, [-w / 2, -h / 2, w / 2, -h / 2 - 2, w / 2 + 2, h / 2, -w / 2, h / 2 + 1]); ink(c, null, 1.3); c.restore();
    },
    hay(c, s) { foot(c, s); c.beginPath(); c.moveTo(-s * 0.6, 0); c.quadraticCurveTo(-s * 0.66, -s * 0.9, 0, -s * 0.92); c.quadraticCurveTo(s * 0.66, -s * 0.9, s * 0.6, 0); c.closePath(); ink(c, '#e2bf5a', 1.4); },
    mush(c, s) { foot(c, s); poly(c, [-s * 0.14, 0, -s * 0.1, -s * 0.6, s * 0.1, -s * 0.6, s * 0.14, 0]); ink(c, '#efe6cc', 1.2);
      c.beginPath(); c.moveTo(-s * 0.62, -s * 0.56); c.quadraticCurveTo(-s * 0.6, -s * 1.08, 0, -s * 1.1); c.quadraticCurveTo(s * 0.6, -s * 1.08, s * 0.62, -s * 0.56); c.closePath(); ink(c, '#3f9a8a', 1.4);
      c.fillStyle = '#c4f2e4'; for (const [x, y] of [[-0.3, -0.8], [0.12, -0.92], [0.34, -0.7]]) { c.beginPath(); c.arc(s * x, s * y, s * 0.08, 0, 6.283); c.fill(); } },
    wave(c, s) { c.lineCap = 'round'; c.strokeStyle = 'rgba(20,40,70,.55)'; c.lineWidth = 1.5 * LW; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s * 0.5, -s * 0.55, 0, 0); c.quadraticCurveTo(s * 0.5, -s * 0.55, s, 0); c.stroke();
      c.strokeStyle = 'rgba(236,246,255,.85)'; c.lineWidth = 1.2 * LW; c.beginPath(); c.moveTo(-s * 0.8, -s * 0.22); c.quadraticCurveTo(-s * 0.5, -s * 0.48, -s * 0.2, -s * 0.24); c.stroke(); },
    ship(c, s) {
      c.beginPath(); c.moveTo(-s, -s * 0.15); c.lineTo(s, -s * 0.15); c.lineTo(s * 0.7, s * 0.3); c.lineTo(-s * 0.72, s * 0.3); c.closePath(); ink(c, '#7a5536', 1.5);
      c.strokeStyle = INK; c.lineWidth = 1.5 * LW; c.beginPath(); c.moveTo(0, -s * 0.15); c.lineTo(0, -s * 1.6); c.stroke();
      c.beginPath(); c.moveTo(s * 0.05, -s * 1.5); c.quadraticCurveTo(s * 0.8, -s * 1.0, s * 0.05, -s * 0.35); c.closePath(); ink(c, '#f4efe2', 1.4);
      poly(c, [0, -s * 1.6, s * 0.4, -s * 1.5, 0, -s * 1.4]); ink(c, '#c0392b', 1.1);
    },
  };
  // o que cresce em cada terra, com o peso no sorteio, e o tamanho de cada desenho
  const KINDS = {
    bosque: [['elm', 5], ['tree', 3], ['mush', 1]],
    forest: [['pineD', 4], ['treeD', 3]],
    serra: [['mount', 6], ['pine', 3], ['crys', 1]],
    ermo: [['tooth', 4], ['dune', 3], ['dead', 2]],
    costa: [['olive', 4], ['cypr', 3], ['field', 1]],
    campos: [['field', 3], ['tree', 2], ['hay', 1]],
  };
  const SIZE = { elm: 16, tree: 14, mush: 8, pineD: 15, treeD: 16, mount: 30, pine: 14, crys: 9, tooth: 14, dune: 17, dead: 13, olive: 14, cypr: 11, field: 15, hay: 8 };
  const COUNT = { bosque: 30, forest: 34, serra: 22, ermo: 24, costa: 22, campos: 14 };
  // placas das terras (o desenho deixa o lugar delas livre)
  const LP = { bosque: [116, 262], serra: [884, 262], costa: [118, 396], ermo: [884, 404], forest: [FOREST[0], FOREST[1] + 40] };

  function roadPts() { if (!once.rs) { once.rs = []; for (const city of D.cityOrder) for (let s = 0; s <= Game.MAP.HALF; s += 700) once.rs.push(roadPt(city, s)); } return once.rs; }
  function farFromRoads(x, y, m) { const m2 = m * m; for (const p of roadPts()) { const dx = p[0] - x, dy = p[1] - y; if (dx * dx + dy * dy < m2) return false; } return true; }
  /** Onde fica cada desenho: sorteio de semente fixa, em moitas (ruído), longe das estradas, cidades, placas e uns dos outros.
   *  Anda em passos de até `budget` tentativas (o aquecimento ocioso faz um passo por fatia; glyphs() termina de uma vez). */
  const REGS = Object.keys(KINDS);
  function glyphStep(budget) {
    if (once.glyphs) return true;
    const gs = once.gs || (once.gs = { ri: 0, rng: AoB.makeRng(1234), out: [], tries: 0, got: 0 }), rng = gs.rng, out = gs.out;
    while (gs.ri < REGS.length && budget > 0) {
      const reg = REGS[gs.ri], n = COUNT[reg], dense = reg === 'forest' || reg === 'bosque' ? 0.34 : 0.42;
      if (gs.got >= n || gs.tries >= n * 80) { gs.ri++; gs.tries = 0; gs.got = 0; continue; }
      gs.tries++; budget--;
      pick: {                                        // uma tentativa: qualquer regra que falhe descarta o lugar (break pick)
        let x, y;
        if (reg === 'campos') { const a = rng.float(0, 6.283), rr = rng.float(44, MID_R - 16); [x, y] = pt(a, rr); }
        else { const [d0, d1] = SECT[reg], a = rng.float(d0 + 4, d1 - 4) * DEG, rr = rng.float(MID_R + 22, reg === 'forest' ? 300 : 560); [x, y] = pt(a, rr); }
        const kind = rng.weighted(KINDS[reg], k => k[1])[0], s = SIZE[kind] * rng.float(0.85, 1.15);
        if (x < 20 || x > W - 20 || y < 26 + s || y > H - 10) break pick;
        if (regionOf(x, y) !== reg || (reg !== 'campos' && Math.hypot(x - CX, (y - CY) / SQ) < MID_R + 14)) break pick;
        if (N1(x / 70 + 3, y / 70 + 7) < dense) break pick;                           // moitas: lugares cheios e clareiras
        if (!farFromRoads(x, y, 14 + s * 0.7)) break pick;
        if (D.cityOrder.some(c => Math.hypot(POS[c][0] - x, POS[c][1] - y) < 70)) break pick;
        if (Object.values(LP).some(([lx, ly]) => Math.abs(lx - x) < 82 && y > ly - 16 - s * 0.4 && y < ly + 30 + s * 1.2)) break pick;
        if (Math.hypot(x - CX, y - CY) < 56 || Math.hypot(x - FOREST[0], y - FOREST[1]) < 34 || Math.hypot(x - MID_CAVE[0], y - MID_CAVE[1]) < 26 + s * 0.5) break pick;   // a encruzilhada, a placa da floresta, o covil do meio
        if (regionSpots().some(([rx, ry]) => Math.abs(rx - x) < 22 + s * 0.5 && y > ry - 34 && y < ry + 8 + s)) break pick;   // o desenho de cada subregião (aparece quando é vista)
        if (out.some(o => Math.hypot(o.x - x, o.y - y) < (o.s + s) * 0.58)) break pick;
        out.push({ x, y, kind, s, seed: rng.int(1, 1e9), reg }); gs.got++;
      }
    }
    if (gs.ri < REGS.length) return false;
    once.glyphs = out.sort((a, b) => a.y - b.y); once.gs = null; return true;
  }
  function glyphs() { glyphStep(Infinity); return once.glyphs; }
  // onde fica o desenho de cada subregião: fixo pelos dados (mesma conta do mapView), para as árvores e pedras não nascerem em cima
  function regionSpots() {
    if (once.rspots) return once.rspots; const out = [];
    for (const id of D.regionOrder || []) { const Rg = D.regions[id], city = Rg.side === 'city' ? D.cityOrder.find(c => D.cityBiome[c] === Rg.land) || null : null;
      out.push(WorldMap.prototype.regionPt({ id, city, s: city ? Rg.at : 0 })); }
    return (once.rspots = out);
  }
  function paintGlyph(c, o) {
    const r = AoB.makeRng(o.seed), rn = () => r.next(), s = o.s;
    c.save(); c.translate(o.x, o.y);
    switch (o.kind) {
      case 'tree': GL.tree(c, s, rn, o.reg === 'campos' ? '#5f8f3e' : '#4f8a4c'); break;
      case 'treeD': GL.tree(c, s, rn, '#2f5a38'); break;
      case 'pineD': GL.pine(c, s, rn, '#2b4f36'); break;
      case 'pine': GL.pine(c, s, rn, '#365a44', o.reg === 'serra'); break;
      case 'mount': GL.mount(c, s, rn, true); break;
      default: GL[o.kind](c, s, rn);
    }
    c.restore();
  }

  // ---------- a base ----------
  function paintBase(c) {
    // 1) as terras, cada uma na sua cor, com uma borda mais escura por dentro da divisa (papel recortado)
    for (const reg in SECT) { const [d0, d1] = SECT[reg]; sectorPath(c, d0, d1); c.fillStyle = LAND[reg]; c.fill(); }
    c.save(); c.lineJoin = 'round';
    for (const d of [0, 90, 180, 238, 302]) { const B = border(d); c.beginPath(); B.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.strokeStyle = 'rgba(20,14,8,.16)'; c.lineWidth = 9; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2 * LW; c.stroke(); }
    c.restore();
    // 2) o mar: azul chapado, a faixa clara do raso, a praia de areia e a costa a nanquim
    seaPath(c); c.fillStyle = SEA; c.fill();
    c.save(); seaPath(c); c.clip(); coastLine(c); c.strokeStyle = SHALLOW; c.lineWidth = 22; c.stroke(); c.strokeStyle = sh(SHALLOW, 0.3); c.lineWidth = 8; c.stroke(); c.restore();
    c.save(); seaPath(c); c.rect(-50, -50, W + 100, H + 100); c.clip('evenodd'); coastLine(c); c.strokeStyle = SAND; c.lineWidth = 15; c.stroke(); c.restore();
    coastLine(c); c.strokeStyle = INK; c.lineWidth = 2.4 * LW; c.lineJoin = 'round'; c.stroke();
    // 3) a Terra do Meio: o círculo do centro, mais claro, com borda
    midPath(c, 6); c.fillStyle = 'rgba(20,14,8,.16)'; c.fill();
    midPath(c); c.fillStyle = LAND.campos; c.fill(); c.save(); midPath(c); c.clip(); c.fillStyle = sh(LAND.campos, 0.12); c.beginPath(); c.ellipse(CX - 22, CY - 20, MID_R * 0.8, MID_R * 0.55, 0, 0, 6.283); c.fill(); c.restore();
    midPath(c); ink(c, null, 2.4);
    // 4) estradas: faixa de terra batida com borda de nanquim; o cais do Porto
    const P0 = POS.porto; c.save(); c.lineCap = 'round';
    c.beginPath(); c.moveTo(P0[0] - 14, P0[1] + 16); c.lineTo(150, 552); c.strokeStyle = INK; c.lineWidth = 10 + 2 * LW; c.stroke(); c.strokeStyle = '#a57a4c'; c.lineWidth = 9; c.stroke();
    for (const city of D.cityOrder) { const [x0, y0] = POS[city], [qx, qy] = ctrl(city); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, CX, CY); c.strokeStyle = INK; c.lineWidth = 11 + 2.6 * LW; c.stroke(); }
    for (const city of D.cityOrder) { const [x0, y0] = POS[city], [qx, qy] = ctrl(city); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, CX, CY); c.strokeStyle = ROAD; c.lineWidth = 11; c.stroke();
      c.setLineDash([3, 9]); c.strokeStyle = 'rgba(120,90,50,.4)'; c.lineWidth = 1.4; c.stroke(); c.setLineDash([]); }
    c.restore();
    // a encruzilhada: uma praça de pedra onde as quatro estradas se encontram
    c.beginPath(); c.ellipse(CX, CY, 24, 24 * SQ, 0, 0, 6.283); ink(c, PAVE, 2.2);
    c.strokeStyle = 'rgba(31,23,15,.3)'; c.lineWidth = 1.1; c.beginPath(); for (const [a, b] of [[-14, -6], [-4, 8], [8, -10], [12, 6], [-10, 10]]) { c.moveTo(CX + a, CY + b); c.lineTo(CX + a + 6, CY + b + 1); } c.stroke();
    // 5) árvores, montes, pedras e roças (de cima para baixo: o que está mais perto cobre o de trás)
    for (const o of glyphs()) paintGlyph(c, o);
    for (const w of waves()) { c.save(); c.translate(w[0], w[1]); GL.wave(c, w[2]); c.restore(); }
    c.save(); c.translate(SHIP[0], SHIP[1]); GL.ship(c, 12); c.restore();
  }
  function waves() {
    if (once.waves) return once.waves; const r = AoB.makeRng(77), out = [];
    for (let i = 0; i < 400 && out.length < 12; i++) { const x = r.float(10, 470), y = r.float(330, 615), s = r.float(6, 9);
      if (y < coastY(x) + 22 || out.some(o => Math.hypot(o[0] - x, o[1] - y) < 40) || Math.hypot(x - SHIP[0], y - SHIP[1]) < 30 || (Math.abs(x - SEA_LABEL[0]) < 70 && Math.abs(y - SEA_LABEL[1]) < 18)) continue; out.push([x, y, s]); }
    return (once.waves = out);
  }

  // ---------- nuvens: o que ainda não foi andado ----------
  // nuvens desenhadas (bolas brancas com contorno, sombra azulada embaixo) e não uma névoa: no jogo tudo tem contorno. Cada bola
  // some quando um lugar visto fica perto dela; as que somem por causa de trechos novos encolhem durante a revelação.
  const CLEAR_ROAD = 80, CLEAR_CITY = 118, CLEAR_FOREST = 124;
  function puffs() {
    if (once.puffs) return once.puffs; const r = AoB.makeRng(4242), out = [];
    for (let row = 0, y = -24; y < H + 44; y += 40, row++) for (let x = -24 + (row % 2) * 22; x < W + 44; x += 44) { const px = x + r.float(-9, 9), py = y + r.float(-7, 7); out.push({ x: px, y: py, r: r.float(30, 44), reg: regionOf(px, py) }); }
    return (once.puffs = out.sort((a, b) => a.y - b.y));
  }
  // uma bola de nuvem pronta (o azulado, o branco puxado para cima e a borda de baixo), pintada uma vez por escala e carimbada em
  // cada lugar: as ~450 bolas pintadas uma a uma custavam ~150 ms por vez no celular simulado (CPU 4×)
  const PUFF_R = 44;
  function puffSprite(s, lw) {
    const key = s.toFixed(4) + '|' + lw; if (once.spr && once.spr.key === key) return once.spr;
    const R = PUFF_R, half = R + 2, px = Math.ceil(half * 2 * s), cv = AoB.canvas(px, px), c = cv.getContext('2d');
    c.setTransform(px / (half * 2), 0, 0, px / (half * 2), 0, 0); c.translate(half, half);
    c.fillStyle = '#c2cddb'; c.beginPath(); c.arc(0, 0, R, 0, 6.2832); c.fill();
    c.fillStyle = '#eef2f7'; c.beginPath(); c.arc(-R * 0.08, -R * 0.17, R * 0.83, 0, 6.2832); c.fill();
    c.lineWidth = 1.5 * lw; c.lineCap = 'round'; c.strokeStyle = '#8fa2bb'; c.beginPath(); c.arc(0, 0, R - 0.8, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
    return (once.spr = { key, cv, half });
  }

  // ---------- placas e marcas (desenhadas a cada quadro, por cima das nuvens) ----------
  function plaque(c, text, x, y, size, o = {}) {
    c.save(); c.font = `700 ${size}px Cinzel, Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const tw = c.measureText(text).width, w = tw + size * 1.3, h = size * 1.55, x0 = x - w / 2, y0 = y - h / 2;
    if (o.post) { c.fillStyle = '#7a5536'; c.fillRect(x - size * 0.16, y0 + h - 1, size * 0.32, o.post); c.strokeStyle = INK; c.lineWidth = 1.4 * LW; c.strokeRect(x - size * 0.16, y0 + h - 1, size * 0.32, o.post); }
    c.fillStyle = 'rgba(20,14,8,.28)'; c.fillRect(x0 + 2.5, y0 + 3, w, h);
    c.beginPath(); c.moveTo(x0 + 3, y0); c.lineTo(x0 + w - 3, y0); c.lineTo(x0 + w, y0 + 3); c.lineTo(x0 + w, y0 + h - 3); c.lineTo(x0 + w - 3, y0 + h); c.lineTo(x0 + 3, y0 + h); c.lineTo(x0, y0 + h - 3); c.lineTo(x0, y0 + 3); c.closePath();
    c.fillStyle = o.dim ? '#a99a83' : WOOD; c.fill();
    c.fillStyle = o.dim ? 'rgba(255,255,255,.1)' : 'rgba(255,236,200,.28)'; c.fillRect(x0 + 2, y0 + 2, w - 4, h * 0.3);
    c.lineWidth = 1.6 * LW; c.strokeStyle = INK; c.stroke();
    c.fillStyle = o.dim ? '#4a3f33' : '#2a1c0e'; c.fillText(text, x, y + size * 0.06);
    c.restore();
    return { w, h };
  }

  // ---------- a carta inteira ----------
  class WorldMap {
    constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.ts = 1; this.view = null; this.fresh = {}; this.t = 0; this.reveal = 1; this.px = 0; this.base = null; this.cloud = null; this.dirty = true; this.focus = null; this.lw = 1; }
    setView(view, fresh) { this.view = view; this.fresh = fresh || {}; this.reveal = Object.keys(this.fresh).length ? 0 : 1; this.dirty = true; }
    /** Ajusta a tela ao tamanho na página (CSS) e refaz os caches se o tamanho mudou. */
    resize() {
      const w = Math.max(200, this.cv.clientWidth || 800), dpr = Math.min(2, g.devicePixelRatio || 1), pw = Math.round(w * dpr), ph = Math.round(pw * H / W);
      if (pw === this.px) return; this.px = pw; this.cv.width = pw; this.cv.height = ph; this.scale = pw / W;
      // carta pequena (celular deitado: ~450 px de largura): letras, cidades e nanquim crescem para continuar legíveis
      this.ts = Math.max(1, 0.66 / (w / W)); this.lw = Math.max(1, 0.72 / (w / W));
      // base e nuvens em até 1,5× (o contorno fica firme; 2× dobrava o custo de pintar sem ganho visível), guardadas por tamanho
      // na memória comum (AoB.canvas: sobrevivem a uma queda da placa de vídeo): reabrir o mapa não repinta nada.
      const bw = Math.round(w * Math.min(dpr, 1.5));
      if (!once.base || once.base.width !== bw) { const cv = AoB.canvas(bw, Math.round(bw * H / W)), bc = cv.getContext('2d'); bc.setTransform(bw / W, 0, 0, bw / W, 0, 0); LW = this.lw; paintBase(bc); once.base = cv; }
      // as nuvens também ficam guardadas (com a chave do que estava revelado): reabrir sem ter andado não repinta nada
      if (!once.cloudCv || once.cloudCv.width !== bw) { once.cloudCv = AoB.canvas(bw, once.base.height); once.cloudKey = null; }
      this.base = once.base; this.cloud = once.cloudCv; this.dirty = true;
    }
    /** Refaz as nuvens: o que foi andado, as cidades visitadas e a floresta (se achada) ficam livres; os trechos novos abrem com
     *  `reveal` (0 → 1): as bolas encolhem até sumir. Estrada andada até o fim abre a terra inteira dela (o mar vai junto com a
     *  costa, e a Terra do Meio com a primeira estrada inteira): com tudo andado o mapa fica todo limpo, senão metade da carta
     *  ficava para sempre debaixo das nuvens e 100% não parecia completo. */
    carve() {
      const v = this.view, M = Game.MAP, src = [], FULL = (2 ** M.N) - 1, land = {};
      const opened = (reg, k) => { land[reg] = Math.max(land[reg] || 0, k); };
      for (const city of D.cityOrder) if ((v.seg[city] >>> 0) === FULL) {
        const k = (this.fresh[city] || []).length ? this.reveal : 1, b = D.cityBiome[city];
        opened(b, k); opened('campos', k); if (b === 'costa') opened('sea', k);
      }
      if (v.forest) opened('forest', 1);
      for (const city of D.cityOrder) {
        const bits = v.seg[city] >>> 0, nw = this.fresh[city] || [];
        for (let i = 0; i < M.N; i++) if (bits & (1 << i)) { const p = roadPt(city, (i + 0.5) * M.SEG); src.push(p[0], p[1], CLEAR_ROAD, nw.includes(i) ? this.reveal : 1); }
      }
      for (const ct of v.cities) if (ct.visited) src.push(POS[ct.id][0], POS[ct.id][1], CLEAR_CITY, 1);
      if (v.forest) src.push(FOREST[0], FOREST[1] + 16, CLEAR_FOREST, 1);
      const key = [this.cloud.width, this.lw, D.cityOrder.map(ct => v.seg[ct] >>> 0).join(','), v.cities.map(ct => +ct.visited).join(''), +v.forest].join('|');
      if (this.reveal >= 1 && once.cloudKey === key) { this.dirty = false; return; }
      const list = [];
      for (const p of puffs()) {
        let cover = 1 - (land[p.reg] || 0);
        for (let k = 0; k < src.length && cover > 0; k += 4) { const dx = p.x - src[k], dy = p.y - src[k + 1]; if (dx * dx + dy * dy < src[k + 2] * src[k + 2]) cover = Math.min(cover, 1 - src[k + 3]); }
        if (cover > 0.04) list.push(p, cover < 1 ? 1 - Math.pow(1 - cover, 2) : 1);
      }
      const cv = this.cloud, c = cv.getContext('2d'), s = cv.width / W, lw = 2.4 * this.lw;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(s, 0, 0, s, 0, 0);
      // sombra no chão e o contorno de nanquim saem num caminho só (a borda de fora do conjunto). Depois cada bola, de cima para
      // baixo: o azulado, o branco puxado para cima e a borda de baixo. A bola da frente cobre a de trás, então o miolo também
      // fica com cara de nuvem (bolas empilhadas), e não de papel em branco como na primeira tentativa
      const union = (fill, dx, dy, add) => { c.beginPath(); for (let i = 0; i < list.length; i += 2) { const p = list[i], rr = p.r * list[i + 1] + add; c.moveTo(p.x + dx + rr, p.y + dy); c.arc(p.x + dx, p.y + dy, rr, 0, 6.2832); } c.fillStyle = fill; c.fill(); };
      union('rgba(16,24,40,.24)', 5, 8, 0);
      union(INK, 0, 0, lw);
      const spr = puffSprite(s, this.lw);
      for (let i = 0; i < list.length; i += 2) { const p = list[i], hh = spr.half * p.r * list[i + 1] / PUFF_R; c.drawImage(spr.cv, p.x - hh, p.y - hh, hh * 2, hh * 2); }
      once.cloudKey = this.reveal >= 1 ? key : null;
      this.dirty = false;
    }
    /** Onde fica cada coisa (unidades de desenho): a janela põe um botão em cima de cada um. */
    spots() {
      const v = this.view, out = [];
      for (const ct of v.cities) out.push({ kind: 'city', id: ct.id, x: POS[ct.id][0], y: POS[ct.id][1] - 6 });
      for (const cv of v.caves) if (cv.seen) { const p = this.cavePt(cv); out.push({ kind: 'cave', id: cv.id, x: p[0], y: p[1] - 6 }); }
      for (const j of v.journeys) { const p = this.journeyPt(j); out.push({ kind: 'journey', id: j.city, x: p[0], y: p[1] }); }
      for (const rg of v.regions || []) if (rg.seen) { const p = this.regionPt(rg); out.push({ kind: 'region', id: rg.id, x: p[0], y: p[1] - 10 }); }
      out.push({ kind: 'forest', id: 'forest', x: FOREST[0], y: FOREST[1] });
      const h = v.hero; let hp;
      if (h.road) hp = roadPt(h.city, h.s); else if (h.forest) hp = [FOREST[0] + 34, FOREST[1] + 6]; else hp = [POS[h.city][0] + (POS[h.city][0] < CX ? -46 : 46), POS[h.city][1] - 12];   // do lado de fora: a estrada e a jornada saem para o centro
      out.push({ kind: 'hero', id: 'hero', x: hp[0], y: hp[1] });
      return out;
    }
    cavePt(cv) { if (!cv.city) return MID_CAVE; const p = roadPt(cv.city, cv.s), q = roadPt(cv.city, cv.s + 600), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [p[0] - dy / L * 22, p[1] + dx / L * 22]; }
    // do outro lado da estrada em relação ao covil (o covil fica à esquerda de quem anda; a subregião, à direita)
    regionPt(rg) { if (!rg.city) return MID_REGION[rg.id] || [CX, CY]; const p = roadPt(rg.city, rg.s), q = roadPt(rg.city, rg.s + 600), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; const n = REG_NUDGE[rg.id] || [0, 0]; return [p[0] + dy / L * REG_OFF + n[0], p[1] - dx / L * REG_OFF + n[1]]; }
    // a trilha de terra que sai da estrada até o lugar (as subregiões ficam fora da estrada, como na cena da estrada: a placa na beira e o lugar mais adentro)
    drawSpur(c, rg) {
      if (!rg.city) return; const a = roadPt(rg.city, rg.s), b = this.regionPt(rg);
      c.save(); c.lineCap = 'round'; c.setLineDash([0.1, 5 * LW]); c.lineWidth = 4.2 * LW; c.strokeStyle = INK; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1] + 2); c.stroke();
      c.lineWidth = 2.4 * LW; c.strokeStyle = ROAD; c.stroke(); c.restore();
    }
    journeyPt(j) { if (j.cave) { const p = this.cavePt({ city: j.city, s: j.s }); return [p[0] + 14, p[1] - 30]; } const p = roadPt(j.city, j.s); return [p[0], p[1] - 16]; }
    update(dt) {
      this.t += dt;
      if (this.reveal < 1) { this.reveal = Math.min(1, this.reveal + dt / 1.3); this.dirty = true; }
    }
    draw() {
      if (!this.view || !this.base) return; if (this.dirty) this.carve();
      const c = this.c, s = this.scale, v = this.view, rm = AoB.Settings && AoB.Settings.get('reduceMotion'), t = rm ? 0 : this.t;
      LW = this.lw;
      c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(this.base, 0, 0, this.cv.width, this.cv.height);
      c.setTransform(s, 0, 0, s, 0, 0);
      if (v.route) this.drawRoute(c, v.route, t);                 // debaixo das nuvens: o caminho só aparece onde já foi andado
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.cloud, 0, 0, this.cv.width, this.cv.height); c.setTransform(s, 0, 0, s, 0, 0);
      this.drawLabels(c);
      for (const cv of v.caves) if (cv.seen) this.drawCave(c, cv);
      for (const rg of v.regions || []) if (rg.seen) this.drawSpur(c, rg);
      for (const rg of v.regions || []) if (rg.seen) { const [x, y] = this.regionPt(rg); regionMark(c, rg.id, x, y, Math.min(1.4, this.ts), AoB.Data.regions[rg.id].color); }
      for (const ct of v.cities) this.drawCity(c, ct);
      for (const j of v.journeys) this.drawJourney(c, j, t);
      this.drawHero(c, t);
      if (this.focus) this.drawFocus(c, t);
    }
    /** A viagem em curso: brilho dourado por baixo da estrada e setas andando do portão de saída ao de chegada. */
    drawRoute(c, r, t) {
      // sem destino (antes da placa do meio): só o raio da cidade de saída, com as setas indo até o centro
      const HALF = Game.MAP.HALF, at = u => (u <= HALF ? roadPt(r.from, u) : roadPt(r.to, 2 * HALF - u)), endU = r.to ? 2 * HALF - 900 : HALF - 300;
      c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,206,92,.55)'; c.lineWidth = 19;
      for (const city of [r.from, r.to]) { if (!city) continue; const [x0, y0] = POS[city], [qx, qy] = ctrl(city); c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, CX, CY); c.stroke(); }
      const step = 2600, off = (t * 1800) % step;
      for (let u = off + 900; u < endU; u += step) {
        const p = at(u), q = at(u + 200), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        c.save(); c.translate(p[0], p[1]); c.rotate(a); poly(c, [-3, -5, 3, 0, -3, 5, -1, 0]); c.fillStyle = '#f2c14e'; c.fill(); c.lineWidth = 1.1 * LW; c.strokeStyle = INK; c.stroke(); c.restore();
      }
      c.restore();
    }
    drawLabels(c) {
      const v = this.view, B = D.biomes, ts = this.ts, fs = Math.min(15, 11 * ts);
      for (const city of D.cityOrder) { const b = D.cityBiome[city]; if (v.lands[b]) plaque(c, B[b].name, LP[b][0], LP[b][1], fs); }
      // o mar: letra branca com contorno, deitada na água (só depois de ver a costa: em cima das nuvens o nome boiava no nada)
      if (v.lands.costa) { c.save(); c.font = `italic 700 ${Math.min(16, 12 * ts)}px 'Alegreya Sans', sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round';
      c.lineWidth = 3.5 * LW; c.strokeStyle = 'rgba(20,40,70,.75)'; c.strokeText('Mar Helênico', SEA_LABEL[0], SEA_LABEL[1]); c.fillStyle = '#eaf4fb'; c.fillText('Mar Helênico', SEA_LABEL[0], SEA_LABEL[1]); c.restore(); }
      // a floresta: placa num poste (todo portão tem a trilha; quem ainda não foi vê só a placa saindo das nuvens)
      this.drawGrove(c, v.forest);
      plaque(c, 'Floresta Ancestral', LP.forest[0], LP.forest[1], fs, { dim: !v.forest });
      // a encruzilhada: a placa de quatro braços no meio da praça e o nome da Terra do Meio
      this.drawSignpost(c, CX, CY + 4);
      const midKnown = v.lands.campos || D.cityOrder.some(ct => (v.seg[ct] >>> 0) & (1 << (Game.MAP.N - 1)));     // já pisou no centro
      plaque(c, 'Terra do Meio', CX, CY + 30 + 6 * Math.min(1.4, ts), Math.min(16, 12 * ts), { dim: !midKnown });
    }
    drawGrove(c, known) {
      // três pinheiros escuros em volta da placa: a floresta aparece mesmo debaixo das nuvens (todo mundo sabe que ela existe)
      if (known) return; const k = Math.min(1.3, this.ts);
      for (const [dx, dy, s] of [[-26, 8, 15], [24, 6, 17], [0, -6, 19]]) { c.save(); c.translate(FOREST[0] + dx * k, FOREST[1] + 14 + dy * k); GL.pine(c, s * k, () => 0.5, '#2b4f36'); c.restore(); }
    }
    drawSignpost(c, x, y) {
      const k = Math.min(1.4, this.ts);
      c.save(); c.translate(x, y); c.scale(k, k);
      c.fillStyle = 'rgba(20,14,8,.25)'; c.beginPath(); c.ellipse(2, 1, 9, 3, 0, 0, 6.283); c.fill();
      poly(c, [-2.2, 0, -2.2, -34, 2.2, -34, 2.2, 0]); ink(c, '#7a5536', 1.4);
      // quatro braços: dois para cada lado, um mais alto que o outro (as quatro cidades)
      for (const [dir, y0, col] of [[-1, -31, '#d4a86a'], [1, -27, '#c99a5e'], [-1, -21, '#c4945a'], [1, -16, '#d4a86a']]) {
        const x0 = dir > 0 ? 1 : -1, x1 = x0 + dir * 15; poly(c, [x0, y0, x1, y0, x1 + dir * 4, y0 + 2.6, x1, y0 + 5.2, x0, y0 + 5.2]); ink(c, col, 1.2);
      }
      c.restore();
    }
    drawCity(c, ct) {
      const [x, y] = POS[ct.id], P = D.cities[ct.id].palette, arch = D.cities[ct.id].arch, ts = this.ts, gs = Math.min(1.5, ts), nm = D.cities[ct.id].name;
      const fs = Math.min(16, 12 * ts);
      if (!ct.visited) {      // cidade onde nunca foi: só a placa num poste, saindo das nuvens
        plaque(c, nm, x, y - 6, fs, { dim: true, post: 16 * gs });
        c.save(); c.font = `italic 700 ${Math.min(14, 10.5 * ts)}px 'Alegreya Sans', sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3 * LW; c.strokeStyle = 'rgba(243,246,250,.95)';
        c.strokeText('nunca foi', x, y + 26 * gs); c.fillStyle = '#3a3026'; c.fillText('nunca foi', x, y + 26 * gs); c.restore();
        return;
      }
      c.save(); c.translate(x, y + 8); c.scale(gs, gs);
      c.fillStyle = 'rgba(20,14,8,.24)'; c.beginPath(); c.ellipse(3, 2, 38, 8, 0, 0, 6.283); c.fill();
      const wall = P.wall, roof = P.roof, acc = P.accent;
      if (arch === 'wood') {
        // Sylvaneth: a cidade dentro de uma árvore enorme, com janelas acesas e a porta no tronco
        poly(c, [-10, 0, -7, -26, 7, -26, 10, 0]); ink(c, '#cfc6a8', 1.8); shadeRight(c, () => poly(c, [-10, 0, -7, -26, 7, -26, 10, 0]), '#a99f80', 2);
        c.beginPath(); c.moveTo(-4, 0); c.lineTo(-4, -8); c.arc(0, -8, 4, Math.PI, 0); c.lineTo(4, 0); c.closePath(); ink(c, '#3a2a1c', 1.2);
        const r = AoB.makeRng(5), rn = () => r.next();
        for (const [cx, cy, rx, ry, col] of [[-16, -30, 18, 12, '#4f9a78'], [16, -32, 18, 12, '#5aa884'], [0, -46, 24, 15, '#62b08c']]) { const cp = () => blob(c, cx, cy, rx, ry, 10, rn); cp(); c.fillStyle = col; c.fill(); shadeRight(c, cp, sh(col, -0.25), cx + 2); cp(); ink(c, null, 1.8); }
        c.fillStyle = '#ffe9a0'; for (const [lx, ly] of [[-14, -30], [10, -36], [0, -48], [18, -28]]) { c.beginPath(); c.arc(lx, ly, 1.9, 0, 6.283); c.fill(); }
      } else if (arch === 'stone') {
        // Kharzum: o portão talhado no pé da montanha, com o brilho da forja lá dentro
        const p = [-36, 0, -18, -34, -6, -28, 8, -48, 24, -30, 36, 0];
        poly(c, p); c.fillStyle = wall; c.fill(); c.save(); poly(c, p); c.clip(); c.fillStyle = sh(wall, -0.25); poly(c, [8, -48, 24, -30, 36, 0, 10, 0]); c.fill(); c.fillStyle = '#eef2f6'; poly(c, [2, -40, 8, -48, 14, -41, 8, -38]); c.fill(); c.restore(); poly(c, p); ink(c, null, 1.9);
        c.beginPath(); c.moveTo(-9, 0); c.lineTo(-9, -12); c.arc(0, -12, 9, Math.PI, 0); c.lineTo(9, 0); c.closePath(); ink(c, '#2d2622', 1.6);
        c.fillStyle = acc; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-6, -11); c.arc(0, -11, 6, Math.PI, 0); c.lineTo(6, 0); c.closePath(); c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1;
        poly(c, [-14, -14, -11, -18, 11, -18, 14, -14]); ink(c, sh(wall, -0.1), 1.2);
      } else {
        // Porto (mármore, telhado vermelho) e Gorkhal (rocha, paliçada de pontas): muro com duas torres e o estandarte da cidade
        const spiky = arch === 'rock';
        poly(c, [-30, 0, -30, -16, 30, -16, 30, 0]); c.fillStyle = wall; c.fill(); shadeRight(c, () => poly(c, [-30, 0, -30, -16, 30, -16, 30, 0]), sh(wall, -0.2), 12); poly(c, [-30, 0, -30, -16, 30, -16, 30, 0]); ink(c, null, 1.8);
        if (spiky) { c.beginPath(); for (let k2 = -30; k2 < 30; k2 += 6) { c.moveTo(k2, -16); c.lineTo(k2 + 3, -22); c.lineTo(k2 + 6, -16); } ink(c, '#6a4a30', 1.3); }
        else { c.fillStyle = wall; for (let k2 = -28; k2 < 28; k2 += 8) c.fillRect(k2, -20, 5, 4); c.strokeStyle = INK; c.lineWidth = 1.2 * LW; for (let k2 = -28; k2 < 28; k2 += 8) c.strokeRect(k2, -20, 5, 4); }
        for (const tx of [-30, 18]) {
          const tp = [tx, 0, tx, -32, tx + 12, -32, tx + 12, 0]; poly(c, tp); c.fillStyle = wall; c.fill(); shadeRight(c, () => poly(c, tp), sh(wall, -0.22), tx + 7); poly(c, tp); ink(c, null, 1.8);
          poly(c, spiky ? [tx - 2, -32, tx + 6, -46, tx + 14, -32] : [tx - 3, -32, tx + 6, -42, tx + 15, -32]); ink(c, roof, 1.6);
          c.fillStyle = '#2a1f16'; c.fillRect(tx + 4.5, -26, 3, 5);
        }
        if (!spiky) {      // Porto: um templo branco atrás do muro
          poly(c, [-12, -16, -12, -28, 12, -28, 12, -16]); ink(c, sh(wall, 0.1), 1.4);
          c.strokeStyle = 'rgba(31,23,15,.45)'; c.lineWidth = 1 * LW; c.beginPath(); for (const cx of [-7, -2, 3, 8]) { c.moveTo(cx, -27); c.lineTo(cx, -17); } c.stroke();
          poly(c, [-15, -28, 0, -37, 15, -28]); ink(c, roof, 1.5);
        } else { poly(c, [-12, -16, -12, -27, 12, -27, 12, -16]); ink(c, sh(wall, -0.1), 1.4); poly(c, [-15, -27, 0, -38, 15, -27]); ink(c, roof, 1.5); }
        c.beginPath(); c.moveTo(-6, 0); c.lineTo(-6, -7); c.arc(0, -7, 6, Math.PI, 0); c.lineTo(6, 0); c.closePath(); ink(c, '#2a1f16', 1.4);
        // estandarte no alto da torre da esquerda
        c.strokeStyle = INK; c.lineWidth = 1.3 * LW; c.beginPath(); c.moveTo(-24, -42); c.lineTo(-24, -58); c.stroke(); poly(c, [-24, -58, -12, -55, -24, -51]); ink(c, acc, 1.1);
      }
      c.restore();
      plaque(c, nm, x, y + 22 * gs, fs);
    }
    drawCave(c, cv) { const [x, y] = this.cavePt(cv); caveIcon(c, x, y, Math.min(1.4, this.ts), cv.cleared, cv.locked); }
    drawJourney(c, j, t) { const [x, y] = this.journeyPt(j); journeyIcon(c, x, y + Math.sin(t * 3) * 2, Math.min(1.4, this.ts)); }
    drawHero(c, t) { const sp = this.spots().find(o => o.kind === 'hero'); heroIcon(c, sp.x, sp.y, Math.min(1.4, this.ts), t, true); }
    drawFocus(c, t) {
      const f = this.focus, k = Math.min(1.4, this.ts), rr = (f.kind === 'city' ? 40 : 20) * k;
      c.save(); c.lineWidth = 4.2 * LW; c.strokeStyle = INK; c.beginPath(); c.ellipse(f.x, f.y, rr, rr * 0.8, 0, 0, 6.283); c.stroke();
      c.lineWidth = 2.2 * LW; c.strokeStyle = '#f2c14e'; c.setLineDash([6, 4]); c.lineDashOffset = -t * 12; c.stroke(); c.restore();
    }
  }
  // ---------- as marcas (soltas: a legenda da janela desenha as mesmas) ----------
  function caveIcon(c, x, y, k, cleared, locked) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = 'rgba(20,14,8,.22)'; c.beginPath(); c.ellipse(2, 1, 15, 4, 0, 0, 6.283); c.fill();
    const p = () => { c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-14, -17, 0, -18); c.quadraticCurveTo(14, -17, 15, 0); c.closePath(); };
    p(); c.fillStyle = '#9a8a70'; c.fill(); shadeRight(c, p, '#7a6c56', 3); p(); ink(c, null, 1.7);
    c.beginPath(); c.moveTo(-6.5, 0); c.lineTo(-6.5, -6); c.arc(0, -6, 6.5, Math.PI, 0); c.lineTo(6.5, 0); c.closePath(); ink(c, '#17120d', 1.2);
    if (cleared) { c.beginPath(); c.arc(12, -15, 6.5, 0, 6.283); ink(c, '#3f8a3e', 1.4); c.strokeStyle = '#f4f0e0'; c.lineWidth = 1.8 * LW; c.lineCap = 'round'; c.beginPath(); c.moveTo(9, -15); c.lineTo(11.4, -12.6); c.lineTo(15.2, -17.4); c.stroke(); }
    // trancado: um cadeado de ferro no canto (forma, não só cor: quem não distingue o verde do cinza vê a alça)
    if (locked) {
      c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3.4 * LW; c.beginPath(); c.arc(12, -17, 3.8, Math.PI, 0); c.stroke();
      c.strokeStyle = '#c9c2b0'; c.lineWidth = 1.6 * LW; c.beginPath(); c.arc(12, -17, 3.8, Math.PI, 0); c.stroke();
      c.beginPath(); c.rect(6.5, -17, 11, 8.5); ink(c, '#6a5f52', 1.3); c.fillStyle = INK; c.fillRect(11.2, -14.6, 1.6, 3.4);
    }
    c.restore();
  }
  /** Subregião: o desenho do próprio lugar em miniatura, no traço da carta (antes era a mesma bandeirola para as dez — não dava
   *  para saber qual era qual sem passar o ponteiro). Pé em (x, y); uns 30 de altura. */
  const MARK = {
    mascaras(c) { poly(c, [-14, 0, -4, -24, 4, -24, 14, 0]); ink(c, '#3a2a5a', 1.4); const p = () => poly(c, [-14, 0, -4, -24, 4, -24, 14, 0]); shadeRight(c, p, 'rgba(0,0,0,.25)', 0);
      c.beginPath(); c.ellipse(0, -12, 6.5, 7.5, 0, 0, 6.283); ink(c, '#f4ecdc', 1.2); c.fillStyle = INK; c.beginPath(); c.ellipse(-2.4, -13, 1.6, 1.3, 0, 0, 6.283); c.ellipse(2.4, -13, 1.6, 1.3, 0, 0, 6.283); c.fill();
      c.beginPath(); c.arc(0, -10, 2.4, 0.2, Math.PI - 0.2); c.lineWidth = 1 * LW; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.4 * LW; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, -31); c.stroke(); poly(c, [0, -31, 8, -28.5, 0, -26]); ink(c, '#d0507a', 1); },
    recife(c) { c.beginPath(); c.ellipse(0, -1, 18, 5, 0, 0, 6.283); ink(c, SHALLOW, 1.2); c.strokeStyle = '#ffffff'; c.lineWidth = 1.2 * LW; c.beginPath(); c.moveTo(-14, -1); c.quadraticCurveTo(-10, -3, -6, -1); c.moveTo(8, 0); c.quadraticCurveTo(12, -2, 15, 0); c.stroke();
      c.beginPath(); c.moveTo(-12, -6); c.quadraticCurveTo(-9, 0, 0, 0); c.quadraticCurveTo(9, 0, 12, -7); c.closePath(); ink(c, '#6a4a2e', 1.4);
      c.lineWidth = 1.4 * LW; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, -3); c.lineTo(0, -28); c.stroke(); poly(c, [-9, -24, 0, -26, 0, -9, -9, -8]); ink(c, '#f2ead8', 1.2); poly(c, [0, -28, 9, -26, 0, -23]); ink(c, '#1a1a1a', 1); },
    feira(c) { for (const s of [-1, 1]) { c.fillStyle = INK; c.fillRect(s * 11 - 1, -18, 2, 18); } c.beginPath(); c.rect(-12, -9, 24, 9); ink(c, '#a87a4a', 1.4);
      for (let i = 0; i < 4; i++) { poly(c, [-14 + i * 7, -22, -7 + i * 7, -22, -7 + i * 7, -16, -10.5 + i * 7, -14, -14 + i * 7, -16]); ink(c, i % 2 ? '#e0a83a' : '#f4ecdc', 1); }
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-7 + i * 7, -10, 2.6, Math.PI, 0); ink(c, ['#c84a3a', '#6a9a4a', '#e8c04a'][i], 0.9); } },
    necropole(c) { poly(c, [-12, 0, -12, -16, 12, -16, 12, 0]); ink(c, '#a8a89c', 1.4); const p = () => poly(c, [-12, 0, -12, -16, 12, -16, 12, 0]); shadeRight(c, p, 'rgba(0,0,0,.2)', 3);
      poly(c, [-15, -16, 0, -26, 15, -16]); ink(c, '#8a8a80', 1.4); c.beginPath(); c.moveTo(-4, 0); c.lineTo(-4, -8); c.arc(0, -8, 4, Math.PI, 0); c.lineTo(4, 0); ink(c, '#17120d', 1);
      c.fillStyle = '#8fae7a'; c.beginPath(); c.arc(0, -21, 1.8, 0, 6.283); c.fill(); c.lineWidth = 1.4 * LW; c.strokeStyle = INK; c.beginPath(); c.moveTo(17, 0); c.lineTo(17, -11); c.moveTo(13.5, -7.5); c.lineTo(20.5, -7.5); c.stroke(); },
    uivos(c) { for (let i = 0; i < 5; i++) { const x = -12 + i * 6, h = 18 + (i % 2) * 4; poly(c, [x - 2.8, 0, x - 2.8, -h, x, -h - 4, x + 2.8, -h, x + 2.8, 0]); ink(c, '#8a6238', 1.1); }
      c.beginPath(); c.arc(9, -30, 5.5, 0, 6.283); ink(c, '#f2e6b0', 1); },
    cogumelos(c) { c.beginPath(); c.moveTo(-3.5, 0); c.quadraticCurveTo(-5, -10, -2.5, -18); c.lineTo(3, -18); c.quadraticCurveTo(5, -10, 3.5, 0); c.closePath(); ink(c, '#f2ead8', 1.3);
      c.beginPath(); c.ellipse(0, -18, 15, 10, 0, Math.PI, 0); c.closePath(); ink(c, '#b06ad0', 1.5); c.fillStyle = '#f8f0ff'; for (const [x, y] of [[-7, -21], [1, -25], [8, -20]]) { c.beginPath(); c.arc(x, y, 1.9, 0, 6.283); c.fill(); }
      c.beginPath(); c.moveTo(10, 0); c.lineTo(10, -6); c.stroke(); c.beginPath(); c.ellipse(10, -6, 5, 3.4, 0, Math.PI, 0); c.closePath(); ink(c, '#4ab0c8', 1.1); },
    gelo(c) { c.beginPath(); c.rect(-12, -13, 24, 13); ink(c, '#8a6238', 1.4); poly(c, [-15, -13, 0, -24, 15, -13]); ink(c, '#f2f6f8', 1.4); c.fillStyle = '#f2cf72'; c.fillRect(3, -9, 5, 5);
      c.beginPath(); c.moveTo(17, 0); c.lineTo(17, -7); c.stroke(); poly(c, [13, -7, 21, -7, 19.5, -10, 14.5, -10]); ink(c, '#5a5652', 1); c.beginPath(); c.moveTo(14.5, -10); c.quadraticCurveTo(15, -16, 17, -19); c.quadraticCurveTo(19, -16, 19.5, -10); ink(c, '#f2a03a', 0.9); },
    mosteiro(c) { c.beginPath(); c.rect(-9, -11, 18, 11); ink(c, '#e0d4bc', 1.3); poly(c, [-15, -11, 0, -18, 15, -11]); ink(c, '#a8402e', 1.3); c.beginPath(); c.rect(-5.5, -24, 11, 7); ink(c, '#e0d4bc', 1.2); poly(c, [-10, -24, 0, -31, 10, -24]); ink(c, '#a8402e', 1.2);
      c.fillStyle = '#c8902a'; c.beginPath(); c.arc(0, -20.5, 2.2, Math.PI, 0); c.fill(); c.fillStyle = INK; c.fillRect(-2, -5.5, 4, 5.5); },
    desterrados(c) { c.lineCap = 'round'; c.lineWidth = 4 * LW; c.strokeStyle = INK; c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -28); c.lineTo(9, -28); c.moveTo(-8, -21); c.lineTo(-2, -28); c.stroke();
      c.lineWidth = 2.2 * LW; c.strokeStyle = '#8a6238'; c.stroke(); c.lineWidth = 1.2 * LW; c.strokeStyle = '#d8b878'; c.beginPath(); c.moveTo(7, -28); c.lineTo(7, -18); c.stroke(); c.beginPath(); c.arc(7, -16, 2.4, 0, 6.283); c.stroke();
      c.beginPath(); c.rect(2, -8, 14, 8); ink(c, '#9a7a52', 1.2); poly(c, [0, -8, 9, -13, 18, -8]); ink(c, '#7a6a5a', 1.1); },
    // o Altar: pirâmide de degraus clara com o sol vermelho em cima (um obelisco escuro sumia entre as pedras pontudas do ermo)
    sol(c) { for (const [w, y0, col] of [[16, 0, '#d8a070'], [11.5, -6, '#e0ae7e'], [7, -12, '#e8bc8c']]) { c.beginPath(); c.rect(-w, y0 - 6, w * 2, 6); ink(c, col, 1.2); }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, -18, 16, 18); c.beginPath(); c.arc(0, -25, 5.5, 0, 6.283); ink(c, '#e0503a', 1.2);
      c.lineWidth = 1.3 * LW; c.strokeStyle = '#e8a03a'; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI; c.beginPath(); c.moveTo(Math.cos(a) * 8, -25 + Math.sin(a) * 8); c.lineTo(Math.cos(a) * 11, -25 + Math.sin(a) * 11); c.stroke(); } },
  };
  function regionMark(c, id, x, y, k, col) {
    const fn = MARK[id]; if (!fn) return regionIcon(c, x, y, k, col);
    c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round';
    c.fillStyle = 'rgba(20,14,8,.22)'; c.beginPath(); c.ellipse(2, 1, 16, 4, 0, 0, 6.283); c.fill();
    fn(c); c.restore();
  }
  /** Subregião sem desenho próprio: uma bandeirola num mastro, na cor do lugar. */
  function regionIcon(c, x, y, k, col) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = 'rgba(20,14,8,.22)'; c.beginPath(); c.ellipse(1, 1, 7, 2.4, 0, 0, 6.283); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.8 * LW; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, 0); c.lineTo(-5, -24); c.stroke();
    poly(c, [-5, -24, 11, -20, 4, -16, 11, -12, -5, -12]); ink(c, col || '#c0392b', 1.5);
    c.fillStyle = '#fbf3e4'; c.beginPath(); c.arc(1, -18, 1.9, 0, 6.283); c.fill(); c.restore();
  }
  function journeyIcon(c, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k);
    poly(c, [0, -10, 9, 0, 0, 10, -9, 0]); ink(c, '#f2c14e', 1.7);
    c.fillStyle = INK; c.fillRect(-1.3, -5.5, 2.6, 6.5); c.fillRect(-1.3, 2.8, 2.6, 2.6); c.restore();
  }
  function heroIcon(c, x, y, k, t, ring) {
    const ph = (t * 0.8) % 1, bob = Math.sin(t * 2.6) * 1.5;
    c.save(); c.translate(x, y);
    if (ring) { c.strokeStyle = `rgba(242,193,78,${0.85 * (1 - ph)})`; c.lineWidth = 2.4 * LW; c.beginPath(); c.ellipse(0, 0, (8 + ph * 20) * k, (8 + ph * 20) * k * SQ, 0, 0, 6.283); c.stroke(); }
    c.scale(k, k); c.fillStyle = 'rgba(20,14,8,.3)'; c.beginPath(); c.ellipse(1, 1, 7, 2.6, 0, 0, 6.283); c.fill();
    c.translate(0, bob);
    // o escudo do herói num mastro: vermelho com borda dourada, a espada branca no meio
    c.strokeStyle = INK; c.lineWidth = 1.6 * LW; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -10); c.stroke();
    const sp2 = () => { c.beginPath(); c.moveTo(-9, -30); c.lineTo(9, -30); c.lineTo(9, -20); c.quadraticCurveTo(8, -12, 0, -8); c.quadraticCurveTo(-8, -12, -9, -20); c.closePath(); };
    sp2(); c.fillStyle = '#f2c14e'; c.fill(); c.lineWidth = 1.8 * LW; c.stroke();
    c.save(); c.translate(0, -19.5); c.scale(0.74, 0.74); c.translate(0, 19.5); sp2(); c.restore(); c.fillStyle = '#c0392b'; c.fill();
    c.strokeStyle = '#fbf3e4'; c.lineWidth = 1.8 * LW; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -27); c.lineTo(0, -14); c.moveTo(-3.5, -18); c.lineTo(3.5, -18); c.stroke();
    c.restore();
  }
  R.WorldMap = WorldMap;
  /** Desenha uma marca do mapa numa telinha da legenda (o mesmo desenho da carta, e não um ícone parecido).
   *  kind: 'hero' | 'cave' | 'cleared' | 'locked' | 'journey' | 'cloud'. */
  R.worldMapKey = function (cv, kind) {
    const c = cv.getContext('2d'), s = cv.height / 36; LW = 1.2;
    c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, cv.width / s, 36); const mx = cv.width / s / 2;
    if (kind === 'hero') heroIcon(c, mx, 33, 1, 0, false);
    else if (kind === 'cave' || kind === 'cleared' || kind === 'locked') caveIcon(c, mx - (kind !== 'cave' ? 3 : 0), 30, 1.2, kind === 'cleared', kind === 'locked');
    else if (kind === 'journey') journeyIcon(c, mx, 18, 1.3);
    else if (kind === 'region') regionMark(c, 'feira', mx, 33, 1.1, '#e0a83a');
    else {
      const ps = [[mx - 11, 21, 10], [mx + 1, 15, 12], [mx + 12, 22, 9]];
      c.beginPath(); for (const [x, y, r] of ps) { c.moveTo(x + r + 2, y); c.arc(x, y, r + 2, 0, 6.283); } c.fillStyle = INK; c.fill();
      for (const [x, y, r] of ps) { c.fillStyle = '#c2cddb'; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); c.fillStyle = '#eef2f7'; c.beginPath(); c.arc(x - r * 0.08, y - r * 0.17, r * 0.83, 0, 6.283); c.fill(); }
    }
  };
  /** Adianta o que não depende do tamanho (a costa, as divisas, as nuvens, onde fica cada desenho) até `until` (performance.now()),
   *  aos pedaços. Devolve true quando terminou. src/ui/worldmap.js chama nos momentos ociosos. */
  const WARM = [coast, () => border(0), () => border(90), () => border(180), () => border(238), () => border(302), puffs, waves];
  R.worldMapWarm = function (until) {
    const now = () => (g.performance ? g.performance.now() : Date.now());
    while (once.warm === undefined || once.warm < WARM.length) { once.warm = once.warm || 0; WARM[once.warm++](); if (now() >= until) return false; }
    while (!glyphStep(120)) if (now() >= until) return false;
    return true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
