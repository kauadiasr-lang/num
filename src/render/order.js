/* Desenho das rondas da Ordem da Vigília (src/scenes/ronda.js), por código, no traço do jogo: contorno grosso, cor chapada com uma
 * sombra só. Os lampiões, a lanterna da Guardiã, os encapuzados, a sombra que um clarão joga na parede, a viela escura e o gato.
 * O que brilha (vidro aceso, marcas) é carimbado DEPOIS da camada da noite; o resto, antes, e leva o escuro da rua por cima. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, INK = R.INK || '#1a120c', TAU = 6.283185;
  let glowCv = null, holeCv = null;

  function glow() {
    if (glowCv) return glowCv;
    glowCv = AoB.canvas(128, 128); const c = glowCv.getContext('2d'), gr = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,190,.95)'); gr.addColorStop(0.35, 'rgba(255,200,100,.38)'); gr.addColorStop(1, 'rgba(255,170,70,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return glowCv;
  }
  function hole() {
    if (holeCv) return holeCv;
    holeCv = AoB.canvas(128, 128); const c = holeCv.getContext('2d'), gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(8,4,14,.82)'); gr.addColorStop(0.6, 'rgba(10,6,18,.5)'); gr.addColorStop(1, 'rgba(10,6,18,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return holeCv;
  }
  function stamp(c, cv, x, y, rx, ry, a) { if (a <= 0.01) return; const a0 = c.globalAlpha; c.globalAlpha = a0 * Math.min(1, a); c.drawImage(cv, x - rx, y - ry, rx * 2, ry * 2); c.globalAlpha = a0; }

  // o corpo da lanterna (armação, vidro, chapéu): o mesmo no poste e na mão da Guardiã
  function box(c, x, y, s, lit, t) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineWidth = 2.4; c.strokeStyle = INK;
    c.fillStyle = lit ? '#ffe7a3' : '#2b2a35'; c.beginPath(); c.moveTo(-9, -12); c.lineTo(9, -12); c.lineTo(7, 11); c.lineTo(-7, 11); c.closePath(); c.fill(); c.stroke();
    if (lit) { const f = 1 + Math.sin(t * 9) * 0.1; c.fillStyle = '#ff9a2e'; c.beginPath(); c.moveTo(0, -8 * f); c.quadraticCurveTo(5, 1, 0, 7); c.quadraticCurveTo(-5, 1, 0, -8 * f); c.fill(); }
    c.beginPath(); c.moveTo(0, -12); c.lineTo(0, 11); c.stroke();
    c.fillStyle = '#b98a2c'; c.beginPath(); c.moveTo(-12, -12); c.lineTo(0, -22); c.lineTo(12, -12); c.closePath(); c.fill(); c.stroke();
    c.fillRect(-9, 11, 18, 4); c.strokeRect(-9, 11, 18, 4);
    c.beginPath(); c.arc(0, -24, 3.2, 0, TAU); c.stroke();
    c.restore();
  }
  /** Lampião da Ordem: um poste baixo com a lanterna dourada no topo. */
  function post(c, x, y, lit, t) {
    c.save(); c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = INK;
    c.fillStyle = 'rgba(20,12,4,.35)'; c.beginPath(); c.ellipse(x, y + 1, 20, 4.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#4a3c30'; c.fillRect(x - 3.5, y - 92, 7, 92); c.strokeRect(x - 3.5, y - 92, 7, 92);
    c.fillStyle = '#6a5642'; c.fillRect(x - 10, y - 7, 20, 7); c.strokeRect(x - 10, y - 7, 20, 7);
    c.restore();
    box(c, x, y - 108, 1.15, lit, t);
    if (!lit) {      // apagado: um fio de fumaça que sobe (se lê sem depender de cor)
      c.save(); c.strokeStyle = 'rgba(200,200,215,.45)'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath();
      const s = Math.sin(t * 2 + x); c.moveTo(x, y - 136); c.quadraticCurveTo(x + 7 * s, y - 148, x - 3 * s, y - 158); c.quadraticCurveTo(x - 9 * s, y - 168, x + 2, y - 176); c.stroke(); c.restore();
    }
  }
  /** Os brilhos do que está aceso: vai por cima da noite, somando luz. */
  function shine(c, x, y, r, a) { const op = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; stamp(c, glow(), x, y, r, r, a); c.globalCompositeOperation = op; }

  const CLOAKS = [['#4a3d57', '#2f2639'], ['#33504c', '#213431'], ['#5a4234', '#3a2a21'], ['#3a4566', '#262d44']];
  function cloakPath(c) {
    c.beginPath(); c.moveTo(-28, 0); c.quadraticCurveTo(-24, -58, -19, -98); c.quadraticCurveTo(-22, -130, -4, -141); c.quadraticCurveTo(12, -146, 18, -132);
    c.quadraticCurveTo(26, -118, 20, -98); c.quadraticCurveTo(26, -56, 30, 0); c.closePath();
  }
  /** Um encapuzado (sem a sombrinha de contato dos bonecos: a sombra é a pergunta da ronda). f: { x, y, facing, i, t } */
  function hooded(c, f) {
    const col = CLOAKS[f.i % CLOAKS.length], bob = Math.sin(f.t * 1.8 + f.i * 2) * 1.6;
    c.save(); c.translate(f.x, f.y); c.scale(f.facing || 1, 1); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = INK;
    c.save(); c.scale(1, 1 + bob * 0.004);
    cloakPath(c); c.fillStyle = col[0]; c.fill();
    c.save(); c.clip(); c.fillStyle = col[1]; c.fillRect(-32, -150, 22, 152); c.restore();
    cloakPath(c); c.stroke();
    c.beginPath(); c.moveTo(-6, -96); c.quadraticCurveTo(2, -48, -2, 0); c.moveTo(12, -92); c.quadraticCurveTo(18, -50, 16, 0); c.lineWidth = 1.8; c.stroke();
    // a abertura do capuz: escura, com dois olhos que piscam
    c.fillStyle = '#15101a'; c.beginPath(); c.ellipse(7, -118, 10, 14, 0.12, 0, TAU); c.fill(); c.lineWidth = 2.4; c.stroke();
    if (Math.sin(f.t * 1.3 + f.i * 4) < 0.95) { c.fillStyle = '#e8e0d0'; c.beginPath(); c.arc(6, -120, 1.8, 0, TAU); c.arc(13, -120, 1.8, 0, TAU); c.fill(); }
    c.restore(); c.restore();
  }
  /** O clarão atrás do encapuzado: um disco de luz na parede e, se for gente, a sombra dele projetada. */
  function wall(c, f, human, a) {
    stamp(c, glow(), f.x + 26, f.y - 120, 150, 150, 0.85 * a);
    if (!human) return;
    c.save(); c.globalAlpha *= 0.72 * a; c.translate(f.x + 58, f.y - 34); c.scale(1.34 * (f.facing || 1), 1.34); cloakPath(c); c.fillStyle = '#0d0910'; c.fill(); c.restore();
  }
  /** A viela escura da escolta: um vão de pedra com o breu lá dentro (tem de se ler como passagem mesmo à noite) e um caixote. */
  function alcove(c, x, y) {
    stamp(c, hole(), x, y - 72, 70, 112, 0.7);
    const arch = (w, h) => { c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h + w); c.arc(x, y - h + w, w, Math.PI, 0); c.lineTo(x + w, y); c.closePath(); };
    c.save(); c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = INK;
    arch(41, 143); c.fillStyle = '#7a6b60'; c.fill(); c.stroke();
    c.lineWidth = 1.6; c.beginPath();                                   // as juntas das pedras do vão
    for (let k = 1; k < 5; k++) { const a = Math.PI + k * Math.PI / 5; c.moveTo(x + Math.cos(a) * 31, y - 102 + Math.sin(a) * 31); c.lineTo(x + Math.cos(a) * 41, y - 102 + Math.sin(a) * 41); }
    for (const h of [30, 66]) { c.moveTo(x - 41, y - h); c.lineTo(x - 31, y - h); c.moveTo(x + 31, y - h); c.lineTo(x + 41, y - h); }
    c.stroke();
    c.lineWidth = 2.6; arch(31, 133); const g2 = c.createLinearGradient(0, y - 133, 0, y); g2.addColorStop(0, '#07040c'); g2.addColorStop(1, '#1b1428'); c.fillStyle = g2; c.fill(); c.stroke();
    c.fillStyle = '#5a452f'; c.lineWidth = 2.4;
    c.fillRect(x + 24, y - 28, 28, 28); c.strokeRect(x + 24, y - 28, 28, 28); c.beginPath(); c.moveTo(x + 24, y - 28); c.lineTo(x + 52, y); c.stroke(); c.restore();
  }
  /** O gato que mora na viela vazia. */
  function cat(c, x, y, t) {
    c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineWidth = 2.2; c.strokeStyle = INK; c.fillStyle = '#2a2630';
    c.beginPath(); c.ellipse(0, -10, 11, 10, 0, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-9, -24); c.lineTo(-7, -37); c.lineTo(-2, -29); c.lineTo(4, -29); c.lineTo(9, -37); c.lineTo(11, -24); c.quadraticCurveTo(1, -14, -9, -24); c.fill(); c.stroke();
    c.lineWidth = 3.4; c.beginPath(); c.moveTo(10, -6); c.quadraticCurveTo(24, -8, 21 + Math.sin(t * 3) * 3, -22); c.stroke();
    c.fillStyle = '#e9d66a'; c.beginPath(); c.arc(-3, -25, 1.7, 0, TAU); c.arc(5, -25, 1.7, 0, TAU); c.fill(); c.restore();
  }
  /** O losango dourado (o mesmo dos pedidos) sobre o que pede atenção. ch: '!' ou '?' */
  function mark(c, x, y, ch) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 21px "Cinzel", Georgia, serif';
    c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x + 13, y); c.lineTo(x, y + 16); c.lineTo(x - 13, y); c.closePath();
    c.fillStyle = '#e8b23a'; c.strokeStyle = '#2a1a08'; c.lineWidth = 3; c.fill(); c.stroke(); c.fillStyle = '#2a1a08'; c.fillText(ch, x, y + 1); c.restore();
  }
  /** O redemoinho escuro de quando a sombra está apagando um lampião (avisa antes de apagar). p: 0 → 1 */
  function swirl(c, x, y, p, t) {
    c.save(); c.translate(x, y); c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const r = 34 - p * 18 + i * 7, a = t * 7 + i * 2.1; c.strokeStyle = `rgba(160,110,255,${(0.35 + 0.5 * p).toFixed(2)})`; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, r, a, a + 1.9); c.stroke(); }
    c.restore();
  }

  R.OrderArt = { post, box, shine, hooded, wall, alcove, cat, mark, swirl };
})(typeof window !== 'undefined' ? window : globalThis);
