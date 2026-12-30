/* Arte do rito da Vigília, por código: as asas de Seraphiel, a chama que o herói protege e as fileiras de velas do templo.
 * As asas e os brilhos são pintados uma vez e carimbados (girar uma imagem é barato no celular; gradiente por quadro, não). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, INK = R.INK || '#1a120c', TAU = 6.283185;
  const W = 166, H = 206, RX = 148, RY = 124, K = 2;     // asa: tamanho, raiz (ombro) e folga de nitidez (a pena mais alta sobe 114 da raiz: com 104 a ponta dela saía cortada)
  let glowCv = null; const wingCvs = {}, halos = {};
  // o par de Seraphiel (e o padrão): ouro claro. As outras cores são as da Ordem (D.orderWings, src/game/order.js)
  const SERAPH = ['#fbf3dc', '#eec66a', '#fffaec', '#f6e2ae', '#ffffff', '#fff1cc', '255,226,150'];
  const palette = id => { const D = AoB.Data; return (typeof id === 'string' && D.orderWings && D.orderWings[id] && D.orderWings[id].col) || SERAPH; };

  function glow() {
    if (glowCv) return glowCv;
    glowCv = AoB.canvas(128, 128); const c = glowCv.getContext('2d'), gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,236,170,.85)'); gr.addColorStop(0.45, 'rgba(255,214,120,.32)'); gr.addColorStop(1, 'rgba(255,200,90,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return glowCv;
  }
  // uma pena: folha afilada da raiz até a ponta, na direção `a`
  function feather(c, a, from, len, wid, c0, c1) {
    const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, x0 = RX + dx * from, y0 = RY + dy * from, x1 = RX + dx * len, y1 = RY + dy * len;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, gr = c.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx * wid, my + ny * wid, x1, y1); c.quadraticCurveTo(mx - nx * wid * 0.62, my - ny * wid * 0.62, x0, y0); c.closePath();
    c.fillStyle = gr; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 0.8; c.strokeStyle = 'rgba(150,110,40,.45)'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx * wid * 0.14, my + ny * wid * 0.14, x1 - dx * 4, y1 - dy * 4); c.stroke();
  }
  function wing(id) {
    const key = typeof id === 'string' ? id : 'seraph'; if (wingCvs[key]) return wingCvs[key];
    const col = palette(id), wingCv = wingCvs[key] = AoB.canvas(W * K, H * K), c = wingCv.getContext('2d'); c.scale(K, K); c.lineJoin = 'round';
    const rad = d => d * Math.PI / 180;
    // três camadas: as longas (contorno da asa), as de cobertura e a penugem do ombro. De baixo para cima, para as de cima cobrirem
    for (let i = 11; i >= 0; i--) feather(c, rad(238 - i * 10), 14, 134 - i * 6.2, 17 - i * 0.4, col[0], col[1]);
    for (let i = 8; i >= 0; i--) feather(c, rad(236 - i * 11.5), 8, 80 - i * 4, 14, col[2], col[3]);
    for (let i = 5; i >= 0; i--) feather(c, rad(232 - i * 15), 2, 40 - i * 2, 11, col[4], col[5]);
    return wingCv;
  }
  // Asas de Cova e Aurora (o Cálice de Seraphiel): uma de ouro e uma de osso, abertas uma para cada lado. O traço é o do esboço aprovado
  // (src/render/angelart.js); r = quanto abrem. Cada uma é pintada uma vez
  const DW = 250, DH = 262, DX = 236, DY = 178, dawnCvs = {};
  function dawnWing(kind) {
    if (dawnCvs[kind]) return dawnCvs[kind];
    const cv = dawnCvs[kind] = AoB.canvas(DW * K, DH * K), c = cv.getContext('2d'); c.scale(K, K); c.translate(DX, DY); c.lineJoin = 'round';
    if (kind === 'osso') R.AngelArt.boneWing(c, 0.62); else R.AngelArt.wing(c, 'ouro', 0.55); return cv;
  }
  const isDawn = id => { const D = AoB.Data; return typeof id === 'string' && !!(D.orderWings && D.orderWings[id] && D.orderWings[id].bone); };
  AoB.bus.on('gfx-reset', () => { for (const o of [wingCvs, halos, dawnCvs]) for (const k in o) delete o[k]; glowCv = null; PAIR.clear(); });
  function halo(id) {
    if (typeof id !== 'string') return glow(); if (halos[id]) return halos[id];
    const rgb = palette(id)[6], cv = halos[id] = AoB.canvas(128, 128), c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},.7)`); gr.addColorStop(0.45, `rgba(${rgb},.24)`); gr.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return cv;
  }
  /** O par de asas parado, para a loja da Ordem. */
  function wingPreview(id) {
    const cv = AoB.canvas(220, 160), c = cv.getContext('2d'), art = wing(id);
    c.drawImage(halo(id), 30, 0, 160, 160); c.translate(110, 100); c.scale(0.7, 0.7);
    if (isDawn(id)) { c.scale(0.8, 0.8); c.translate(0, 18); for (const f of [1, -1]) { c.save(); c.scale(f, 1); c.translate(-5, 0); c.drawImage(dawnWing(f > 0 ? 'ouro' : 'osso'), -DX, -DY, DW, DH); c.restore(); } return cv; }
    for (const f of [1, -1]) { c.save(); c.scale(f, 1); c.translate(-4, 0); c.drawImage(art, -RX, -RY, W, H); c.restore(); }
    return cv;
  }
  // Cache do par de asas por posição do bater. Girar as duas imagens grandes a cada quadro é o que engasga (a rasterização de
  // imagem girada). Cada posição (passo de 0,04 rad, para baixo ou para cima, escala da tela) é pintada uma vez e carimbada sem giro.
  // Cada entrada tem uns 0,5 a 1 MB, por isso o cache é curto (as mais antigas saem).
  const PAIR = new Map(), PAIR_MAX = 10, PAIR_BOX = { x: -210, y: -250, w: 420, h: 310 };
  // o par de asas no espaço do boneco (depois do giro e do 0,74 do herói): a de luz atrás, a de osso na frente, como antes
  function pairDraw(c, id, flap, down) {
    if (isDawn(id)) {
      for (const [f, kind, sc, al] of [[-1, 'osso', 0.72, 0.94], [1, 'ouro', 0.84, 1]]) { c.save(); c.translate(-f * 4, -92); c.scale(f * sc, sc); c.rotate(-flap * 0.9 - down + (f < 0 ? 0.16 : 0)); c.globalAlpha = al; c.drawImage(dawnWing(kind), -DX, -DY, DW, DH); c.restore(); }
      return;
    }
    const art = wing(id);
    for (const [dx, ang, sc, al] of [[9, 0.5 + flap, 0.84, 0.8], [-5, -flap * 0.8, 1, 1]]) { c.save(); c.translate(dx, -90); c.rotate(ang - down); c.scale(sc, sc); c.globalAlpha = al; c.drawImage(art, -RX, -RY, W, H); c.restore(); }
  }
  function pairFor(id, flap, down, S) {
    const q = Math.round(flap / 0.04), key = id + '|' + q + '|' + down + '|' + S;
    let e = PAIR.get(key); if (e) { PAIR.delete(key); PAIR.set(key, e); return e; }
    const cv = AoB.canvas(Math.ceil(PAIR_BOX.w * S), Math.ceil(PAIR_BOX.h * S)), c = cv.getContext('2d');
    c.setTransform(S, 0, 0, S, -PAIR_BOX.x * S, -PAIR_BOX.y * S); pairDraw(c, id, q * 0.04, down);
    e = { cv }; PAIR.set(key, e); if (PAIR.size > PAIR_MAX) PAIR.delete(PAIR.keys().next().value);
    return e;
  }
  /** As duas asas, no quadro do boneco (pés em 0,0; olhando para +x). A de longe vai primeiro, um pouco menor e mais apagada.
   *  A auréola pulsa a cada quadro (barata: sem giro); o par vem do cache acima. */
  function wings(c, pup) {
    const t = pup.t || 0, down = pup.dead ? 0.95 : 0, flap = pup.dead ? 0 : Math.sin(t * 1.7) * 0.09 - (pup.state === 'swing' ? 0.14 : 0);
    const id = pup.look.wings, a0 = c.globalAlpha, aura = halo(id);
    c.globalAlpha = a0 * (pup.dead ? 0.15 : (typeof id === 'string' ? 0.34 : 0.55) + Math.sin(t * 2.1) * 0.08); c.drawImage(aura, -112, -184, 190, 190);
    const m = c.getTransform(), S = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 8) / 8);   // escala da tela: a imagem do cache sai na mesma resolução
    c.globalAlpha = a0; c.drawImage(pairFor(id, flap, down, S).cv, PAIR_BOX.x, PAIR_BOX.y, PAIR_BOX.w, PAIR_BOX.h); c.globalAlpha = a0;
  }
  /** As asas no lugar do herói, com o mesmo transform do corpo (usado pelo boneco e pela montaria, que desenha o cavaleiro à parte). */
  function wingsOn(c, pup, alpha) {
    const P = pup.pose, sc = pup.scale * (pup.look.scale || 1) * pup.bodyB().h;
    c.save(); c.translate(AoB.lerp(pup.px, pup.x, alpha), pup.y - (pup.lift || 0)); c.scale(pup.facing * sc, sc); c.translate(P.ox || 0, P.oy || 0);
    if (P.rot) { c.translate(0, -4); c.rotate(P.rot); c.translate(0, 4); }
    // as asas do herói (cor da Ordem) são menores que as do anjo: não tapam o rival nem os painéis
    if (typeof pup.look.wings === 'string') { c.translate(0, -90); c.scale(0.74, 0.74); c.translate(0, 90); }
    wings(c, pup); c.restore();
  }
  const draw = R.Puppet.prototype.draw;
  R.Puppet.prototype.draw = function (c, alpha) {
    if (this.look && this.look.wings) wingsOn(c, this, alpha);
    return draw.call(this, c, alpha);
  };

  // uma língua de fogo que treme
  function tongue(c, x, y, w, h, t, col) {
    const s = Math.sin(t) * w * 0.22, up = 1 + Math.sin(t * 1.7) * 0.08;
    c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x - w * 0.62, y - h * 0.45, x + s, y - h * up); c.quadraticCurveTo(x + w * 0.62, y - h * 0.45, x + w / 2, y); c.quadraticCurveTo(x, y + w * 0.22, x - w / 2, y); c.closePath();
    c.fillStyle = col; c.fill();
  }
  /** A chama do rito: pedestal de pedra, bacia de prata e o fogo, que encolhe a cada pavio perdido. s = escala da cena. */
  function brazier(c, x, y, s, lit, max, t, hurt) {
    const k = lit / max, a0 = c.globalAlpha;
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = INK;
    if (lit > 0) { c.globalAlpha = a0 * (0.35 + 0.45 * k + Math.sin(t * 7) * 0.04); const r = 34 + 46 * k; c.drawImage(glow(), -r, -58 - r, r * 2, r * 2); c.globalAlpha = a0; }
    c.fillStyle = 'rgba(20,12,4,.35)'; c.beginPath(); c.ellipse(0, 2, 22, 5, 0, 0, TAU); c.fill();
    c.fillStyle = '#b7ad9a'; c.beginPath(); c.moveTo(-15, 0); c.lineTo(-7, -34); c.lineTo(7, -34); c.lineTo(15, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d9dde6'; c.beginPath(); c.moveTo(-22, -46); c.quadraticCurveTo(-18, -31, 0, -30); c.quadraticCurveTo(18, -31, 22, -46); c.closePath(); c.fill(); c.stroke();
    if (lit > 0) {
      const big = 0.45 + 0.55 * k;
      tongue(c, -7 * big, -46, 13 * big, 30 * big, t * 6, '#f08a2a'); tongue(c, 7 * big, -46, 12 * big, 26 * big, t * 7 + 2, '#f08a2a');
      tongue(c, 0, -46, 17 * big, 46 * big, t * 5 + 1, '#ffb63c'); tongue(c, 0, -45, 9 * big, 28 * big, t * 8 + 4, '#fff1b0');
    }
    if (lit <= 0 || hurt > 0) {                                  // fumaça: pavio perdido agora, ou a chama apagada de vez
      c.fillStyle = '#9a96a8';
      for (let i = 0; i < 6; i++) { const ph = (t * 0.55 + i / 6) % 1; c.globalAlpha = a0 * (1 - ph) * (lit <= 0 ? 0.6 : Math.min(1, hurt) * 0.7); c.beginPath(); c.arc(Math.sin(t * 2 + i * 2) * 9 * ph, -52 - ph * 70, 5 + ph * 10, 0, TAU); c.fill(); }
      c.globalAlpha = a0;
    }
    // os pavios: quantas chances ainda há
    for (let i = 0; i < max; i++) {
      const px = (i - (max - 1) / 2) * 15; c.lineWidth = 2; c.fillStyle = i < lit ? '#ffcf5a' : '#3b3348';
      c.beginPath(); c.moveTo(px, -112); c.quadraticCurveTo(px + 7, -101, px, -96); c.quadraticCurveTo(px - 7, -101, px, -112); c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }
  /** Fileiras de velas ao fundo do templo: uma por onda vencida. `fresh` (0..1) faz a última acender vela por vela. */
  function candleRows(c, w, h, gy, rows, t, fresh) {
    if (!rows) return;
    const s = h / 540, a0 = c.globalAlpha, halo = glow();
    for (let row = 0; row < rows; row++) {
      const y = gy - h * (0.155 - row * 0.042), n = 17, last = row === rows - 1 ? fresh : 1;
      for (let i = 0; i < n; i++) {
        if (row === rows - 1 && i / n > last) continue;
        const x = w * (0.06 + 0.88 * (i + (row % 2) * 0.5) / n), hh = (11 + (i * 7 + row * 3) % 5) * s, fl = Math.sin(t * 8 + i * 1.9 + row * 4) * 1.2 * s;
        c.globalAlpha = a0 * 0.55; c.drawImage(halo, x - 16 * s, y - hh - 21 * s, 32 * s, 32 * s); c.globalAlpha = a0;
        c.fillStyle = '#f4ead2'; c.fillRect(x - 2.4 * s, y - hh, 4.8 * s, hh); c.lineWidth = 1.2 * s; c.strokeStyle = INK; c.strokeRect(x - 2.4 * s, y - hh, 4.8 * s, hh);
        tongue(c, x, y - hh - s, 5 * s, 9 * s + fl, t * 6 + i, '#ffb63c');
      }
    }
    c.globalAlpha = a0;
  }

  /** A coluna de luz por onde o anjo desce (só na chegada). */
  function beam(c, x, gy, wid, a) {
    if (a <= 0) return;
    const gr = c.createLinearGradient(x - wid / 2, 0, x + wid / 2, 0);
    gr.addColorStop(0, 'rgba(255,240,190,0)'); gr.addColorStop(0.5, 'rgba(255,244,205,.6)'); gr.addColorStop(1, 'rgba(255,240,190,0)');
    const a0 = c.globalAlpha; c.globalAlpha = a0 * a; c.fillStyle = gr; c.fillRect(x - wid / 2, -40, wid, gy + 40);
    c.drawImage(glow(), x - wid * 0.7, gy - wid * 0.28, wid * 1.4, wid * 0.56); c.globalAlpha = a0;
  }

  R.VigilArt = { wings, wingsOn, wingPreview, brazier, candleRows, beam, glow };
})(typeof window !== 'undefined' ? window : globalThis);
