/* As armas dos Marlenios do Céu. Cada uma conta quem é o dono, e é a mesma em todo lugar: na mão dele na luta dele, no cartão do Coliseu e
 * flutuando em volta de MARLENIOLTZ I. São desenhos registrados em src/render/weapons.js com nome próprio; o boneco pede por look.arm
 * ({ sword: 'mii' }), então o item, o dano e as regras continuam os da liga.
 *   mii   Espada do II       marfim, guarda de asas e um olho no meio: ele "já viu tudo". Os dois veios verdes são o II.
 *   miv   Arco do IV         braços de asa dourada, quatro pedras: ele conta até quatro.
 *   mv    Martelo do V       mármore partido em cinco e colado com ouro. O ouro ainda está quente.
 *   mgoat Machado do GOAT    asas de morcego com fio de prata, chifres de bode e a auréola: o vampiro que o Céu perdoou.
 *   shield Escudo do II      esmalte verde, asas de ouro e o número. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, RW = R && R.Weapons; if (!RW || !RW.kit) return;
  const { shade, INK, TAU, LW, GLD, poly, circ, ell, rr, rect, blade, pc, cel, pole, grip, band, gem, glow } = RW.kit;
  const IVORY = '#f6eeda', EMER = '#2fd08a', LEAF = '#1f6a48', GOLD = '#f2c659', D = d => new Path2D(d), line = (c, p, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(p); };

  // ---------- Espada do II ----------
  const wingD = s => `M3.4,${s * 1} C2.6,${s * 6} 3.4,${s * 11} 9.6,${s * 15.4} L9.2,${s * 12.2} L13.2,${s * 12.6} L11,${s * 9.4} L14.8,${s * 8.8} L12,${s * 6.2} L15,${s * 4.8} L11.4,${s * 3.4} L8.6,${s * 1} Z`;
  RW.add('mii', { tip: 57, draw(c) {
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(-11.6, 0, 3.4, 0, TAU); c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 1.3; c.stroke();        // argola do pomo
    cel(c, pc('m2p', () => circ(-8.6, 0, 2.6)), GOLD, { sh: pc('m2ps', () => rect(-12, 0.5, 8, 3)) }); gem(c, -8.6, 0, 1.2, EMER);
    grip(c, 'm2g', -6.2, 3.8, 1.75, LEAF, GOLD);
    for (const s of [-1, 1]) { cel(c, pc('m2w' + s, () => D(wingD(s))), GOLD, { sh: s > 0 ? pc('m2ws', () => rect(0, 0, 20, 20)) : null, shk: -0.24, ln: pc('m2wl' + s, () => D(`M5.4,${s * 5} L11,${s * 9.2} M6,${s * 8} L9.6,${s * 12} M6.6,${s * 3} L11.6,${s * 6.2}`)), lnw: 0.6 }); }
    const B = pc('m2b', () => blade(7.6, 57, t => t < 0.34 ? 3.9 - 1.1 * Math.sin(t / 0.34 * Math.PI / 2) : t < 0.76 ? 2.8 + 1.15 * Math.sin((t - 0.34) / 0.42 * Math.PI / 2) : 3.95 * Math.pow((1 - t) / 0.24, 0.72), null, 26));
    cel(c, B.out, IVORY, { sh: B.sh, hi: B.hi, shk: -0.2, hik: 0.6 });
    // os dois veios verdes, cercados de ouro
    c.lineCap = 'round'; for (const y of [-1.15, 1.15]) { c.strokeStyle = shade(GOLD, -0.25); c.lineWidth = 1.5; c.beginPath(); c.moveTo(13, y); c.lineTo(44, y); c.stroke(); c.strokeStyle = '#18a869'; c.lineWidth = 0.8; c.stroke(); }
    cel(c, pc('m2r', () => poly([[7.4, -3.7], [12.4, -2.7], [16.6, 0], [12.4, 2.7], [7.4, 3.7]])), GOLD, { sh: pc('m2rs', () => rect(6, 0.3, 12, 5)), lw: LW * 0.85 });
    cel(c, pc('m2e', () => ell(6.6, 0, 3.7, 4.1)), GOLD, { sh: pc('m2es', () => rect(2, 0.8, 10, 4)) }); cel(c, pc('m2ew', () => D('M3.6,0 C4.8,-2.7 8.6,-2.7 9.8,0 C8.6,2.7 4.8,2.7 3.6,0 Z')), '#fffdf0', { lw: LW * 0.8 });
  }, live(c, k) {      // o olho acompanha a luta: de vez em quando ele olha para outro lado e pisca
    const q = k.t * 0.5, a = Math.floor(q), f = q - a, h = Math.sin(a * 12.9898) * 43758.5453, u = h - Math.floor(h), dx = (u - 0.5) * 2.2, blink = f > 0.93;
    if (blink) { c.fillStyle = shade(GOLD, -0.1); c.fill(pc('m2ew', () => null)); c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.moveTo(3.8, 0); c.lineTo(9.6, 0); c.stroke(); return; }
    c.fillStyle = INK; c.beginPath(); c.arc(6.7 + dx, 0, 1.75, 0, TAU); c.fill(); c.fillStyle = EMER; c.beginPath(); c.arc(6.7 + dx, 0, 1.4, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.ellipse(6.7 + dx, 0, 0.42, 1.15, 0, 0, TAU); c.fill(); glow(c, 6.7, 0, 6, '80,255,170', 0.35 + k.glow * 0.5);
  } }, [-16, -17, 2, 17], 5);

  // ---------- Arco do IV ----------
  RW.addBow('miv', { h: 32, col: GOLD, x: t => { const a = Math.abs(t), r = Math.max(0, (a - 0.72) / 0.28); return 2 + 7.6 * (1 - t * t) + 5.4 * r * r; }, w: t => 2.7 - 1.3 * Math.abs(t), tipCol: IVORY, grip: LEAF, arrow: '#f4fff8', fl: '#7fe3a4', str: '#d8ffe8', strGlow: 'rgba(120,255,190,.45)',
    under(c, at) {      // penas saindo do braço para a frente, maiores no meio da asa
      for (const s of [-1, 1]) for (let i = 4; i >= 0; i--) { const t = s * (0.2 + i * 0.165), [x, y] = at(t), l = [9.5, 11, 11.5, 10.5, 8.5][i], a = s * (0.34 + i * 0.13); c.save(); c.translate(x - 0.6, y); c.rotate(a); c.scale(1, s); cel(c, pc('m4f' + i, () => D(`M0,-1.6 C${l * 0.4},-2.7 ${l * 0.85},-1.9 ${l},0.5 C${l * 0.8},1.5 ${l * 0.35},2.1 0,1.8 Z`)), i % 2 ? '#e6f3dc' : IVORY, { sh: pc('m4fs' + i, () => rect(0, 0.4, l, 3)), shk: -0.16, ln: pc('m4fl' + i, () => D(`M1,0.1 L${l * 0.86},0.3`)), lnw: 0.4, lw: LW * 0.8 }); c.restore(); }
    }, over(c, at) { for (const t of [-0.66, -0.3, 0.3, 0.66]) { const [x, y] = at(t); gem(c, x, y, 1.55, EMER); } } }, [-6, -36, 28, 36]);

  // ---------- Martelo do V ----------
  const CH = [[[29.6, -14.2], [40.6, -14.2], [38, -6.4], [29.6, -4.7]], [[42.4, -14.2], [51.4, -14.2], [51.4, -4], [43.8, -2.2], [39.9, -6.8]], [[29.6, -2.9], [38.2, -4.7], [42.2, -0.7], [39.4, 5.4], [29.6, 4]], [[29.6, 5.8], [39, 7.2], [41.2, 14.2], [29.6, 14.2]], [[43.9, -0.4], [51.4, -2.2], [51.4, 14.2], [43, 14.2], [41.1, 6.6]]];
  RW.add('mv', { tip: 52, draw(c) {
    cel(c, pc('m5p', () => circ(-13, 0, 2.7)), GOLD, { sh: pc('m5ps', () => rect(-16, 0.5, 8, 3)) }); pole(c, 'm5h', -11, 31, 2.35, '#4a3346'); grip(c, 'm5g', -8, 9, 2.5, '#2c1c2c', GOLD); for (const x of [12, 20, 26]) band(c, 'm5r' + x, x, 1.8, 2.9, GOLD);
    cel(c, pc('m5o', () => rr(28.8, -15.4, 23.4, 30.8, 1.6)), '#ffab3a', {});                                                // o ouro quente por baixo: aparece nas emendas
    CH.forEach((p, i) => { const q = pc('m5c' + i, () => poly(p)); c.save(); c.clip(q); c.fillStyle = ['#f3ebe1', '#e9ded6', '#f6efe6', '#e4d8d2', '#ddd0cc'][i]; c.fill(q); c.fillStyle = 'rgba(70,40,70,.2)'; c.fillRect(42.4, -16, 12, 32); c.strokeStyle = 'rgba(110,90,110,.35)'; c.lineWidth = 0.45; c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(28 + k * 9 + i, -15); c.quadraticCurveTo(34 + k * 7, i * 3 - 4, 30 + k * 10, 15); } c.stroke(); c.restore(); c.strokeStyle = 'rgba(60,24,10,.85)'; c.lineWidth = 0.5; c.lineJoin = 'round'; c.stroke(q); });
    c.strokeStyle = INK; c.lineWidth = LW; c.stroke(pc('m5o', () => null));
    for (const s of [-1, 1]) cel(c, pc('m5k' + s, () => rr(27.2, s > 0 ? 13.6 : -18, 26.6, 4.4, 1.3)), GOLD, { sh: pc('m5ks', () => rect(42, -20, 14, 40)), ln: pc('m5kl' + s, () => { const p = new Path2D(); for (let x = 29.4; x < 52; x += 3.2) { p.moveTo(x, s > 0 ? 14.8 : -16.8); p.lineTo(x + 1.6, s > 0 ? 16.8 : -14.8); } return p; }), lnw: 0.7 });
    c.fillStyle = '#c9761c'; c.strokeStyle = '#5a2c08'; c.lineWidth = 0.45; const v = pc('m5v', () => poly([[31.4, -1.9], [33, -2.2], [35.2, 2], [37.3, -3.2], [38.7, -3.2], [35.9, 3.9], [34.6, 3.7]])); c.fill(v); c.stroke(v);
  }, live(c, k) {      // o ouro das emendas respira, e uma lasca nunca encosta de novo
    const a = 0.55 + Math.sin(k.t * 2.6) * 0.25 + k.glow * 0.4; c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = `rgba(255,170,70,${a.toFixed(3)})`; c.lineWidth = 1.7; c.stroke(pc('m5s', () => D('M29.4,-3.8 L38.4,-5.6 L41.4,-14.4 M38.4,-5.6 L43.1,-1.3 L51.6,-3.2 M43.1,-1.3 L40.2,6.2 L42.1,14.4 M40.2,6.2 L29.4,4.9'))); c.restore(); glow(c, 41, 0, 13, '255,150,60', 0.3 + k.glow * 0.5);
    c.save(); c.translate(55.4 + Math.sin(k.t * 1.7) * 0.7, -9 + Math.cos(k.t * 2.1) * 0.9); c.rotate(Math.sin(k.t) * 0.3); cel(c, pc('m5q', () => poly([[-1.6, -2], [1.2, -1.4], [1.7, 1], [-0.6, 2]])), '#f3ebe1', { lw: LW * 0.7 }); c.restore();
  } }, [-17, -19, 7, 19], 22);

  // ---------- Machado do GOAT ----------
  const batD = s => `M27.6,${s * 2.4} L29.4,${s * 6.4} C24.4,${s * 9.4} 21.6,${s * 14} 20,${s * 23.4} C24.6,${s * 20.2} 28.4,${s * 20.8} 31,${s * 26.6} C35,${s * 22.6} 40,${s * 23} 43.4,${s * 27.6} C46.4,${s * 22.4} 51,${s * 20.4} 57.6,${s * 20.6} C52.6,${s * 15.6} 50,${s * 9.6} 49,${s * 5.4} L50.6,${s * 2.4} Z`;
  const edgeD = s => `M20,${s * 23.4} C24.6,${s * 20.2} 28.4,${s * 20.8} 31,${s * 26.6} C35,${s * 22.6} 40,${s * 23} 43.4,${s * 27.6} C46.4,${s * 22.4} 51,${s * 20.4} 57.6,${s * 20.6} L51.6,${s * 17.4} C48.4,${s * 18.2} 45.2,${s * 19.4} 43,${s * 22.6} C39.4,${s * 19.2} 35,${s * 18.8} 31.4,${s * 21.2} C28.4,${s * 17.6} 25.4,${s * 17.2} 23,${s * 17.8} Z`;
  RW.add('mgoat', { tip: 58, draw(c) {
    cel(c, pc('mgp', () => poly([[-15.6, 0], [-12.6, -2.6], [-10, 0], [-12.6, 2.6]])), '#d9d3de', { sh: pc('mgps', () => rect(-17, 0.2, 9, 4)) }); pole(c, 'mgh', -11, 50, 2.1, '#2c1620', { grain: false }); grip(c, 'mgg', -8, 10, 2.35, '#7a1626', '#e6b3a8'); for (const x of [12.6, 19, 24]) band(c, 'mgr' + x, x, 1.5, 2.6, '#cfc8d6');
    for (const s of [-1, 1]) { cel(c, pc('mgw' + s, () => D(batD(s))), '#8a1a2e', { sh: s > 0 ? pc('mgws', () => rect(18, 0, 44, 30)) : null, shk: -0.26, ln: pc('mgwl' + s, () => D(`M31,${s * 3} L31,${s * 25} M38,${s * 3} L43.4,${s * 26} M46,${s * 3} L55,${s * 19.6}`)), lnc: '#3f0a18', lnw: 1.2 }); const e = pc('mge' + s, () => D(edgeD(s))); c.fillStyle = s > 0 ? '#c9c2d4' : '#ebe6f0'; c.fill(e); c.strokeStyle = INK; c.lineWidth = LW * 0.75; c.lineJoin = 'round'; c.stroke(e); }
    cel(c, pc('mgt', () => poly([[49.6, -2.5], [58, 0], [49.6, 2.5]])), '#ebe6f0', { sh: pc('mgts', () => rect(48, 0.2, 12, 4)) });
    cel(c, pc('mgc', () => rr(27, -3.9, 23.4, 7.8, 2.2)), '#cfc8d6', { sh: pc('mgcs', () => rect(26, 0.6, 26, 5)) });
    // chifres de bode enrolados por cima do miolo
    for (const s of [-1, 1]) { const p = pc('mgo' + s, () => D(`M34.6,${s * 2} C31,${s * 6} 32.6,${s * 12.2} 38.4,${s * 12.4} C43.6,${s * 12.4} 45,${s * 7} 41.4,${s * 5.6} C39,${s * 4.8} 37.4,${s * 6.8} 38.4,${s * 8.4}`)); c.lineCap = 'round'; line(c, p, INK, 4.4); line(c, p, s > 0 ? '#d3c39c' : '#eadfc0', 2.8); c.save(); c.setLineDash([0.5, 1.7]); c.lineCap = 'butt'; line(c, p, 'rgba(90,60,30,.6)', 2.8); c.restore(); }
    gem(c, 38.6, 0, 2.7, '#ff3a50');
  }, live(c, k) {
    // a auréola fina em volta da ponta, e o sangue que ele jurou não beber escorrendo do fio
    const y = Math.sin(k.t * 1.6) * 0.6; c.save(); c.translate(61.4 + y, 0); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, 2.6, 8.4, 0, 0, TAU); c.stroke(); c.strokeStyle = '#ffdf7a'; c.lineWidth = 1.3; c.stroke(); c.restore(); glow(c, 38.6, 0, 9, '255,60,80', 0.4 + Math.sin(k.t * 3.1) * 0.18 + k.glow * 0.5);
  } }, [-18, -30, 7, 30], 20);

  // ---------- Escudo do II ----------
  const BK = new Map(); AoB.bus.on('gfx-reset', () => BK.clear());
  /** r = meia-altura; sq = largura/altura (na mão ele é visto de lado). Pintado uma vez por estreitamento. */
  function shield(c, r, sq = 0.84) {
    let cv = BK.get(sq); if (!cv) { cv = AoB.canvas(224, 224); paintShield(cv.getContext('2d'), sq); BK.set(sq, cv); }
    const k = r / 100; c.drawImage(cv, -112 * k, -112 * k, 224 * k, 224 * k);
  }
  function paintShield(o, sq) {
    o.translate(112, 112); o.scale(sq, 1); o.lineJoin = o.lineCap = 'round'; const body = D('M0,-100 C34,-96 66,-88 92,-74 C98,-18 78,58 0,102 C-78,58 -98,-18 -92,-74 C-66,-88 -34,-96 0,-100 Z'), inner = D('M0,-82 C28,-79 54,-73 76,-62 C80,-14 63,46 0,82 C-63,46 -80,-14 -76,-62 C-54,-73 -28,-79 0,-82 Z');
    o.lineWidth = 9; o.strokeStyle = INK; o.stroke(body); o.fillStyle = GOLD; o.fill(body); o.save(); o.clip(body); o.fillStyle = shade(GOLD, -0.3); o.fillRect(18, -110, 100, 220); o.fillStyle = shade(GOLD, 0.45); o.fillRect(-100, -110, 22, 160); o.restore();
    o.lineWidth = 5; o.strokeStyle = INK; o.stroke(inner); o.fillStyle = '#1c8a5a'; o.fill(inner); o.save(); o.clip(inner); o.fillStyle = '#146644'; o.fillRect(6, -100, 90, 200);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.196; o.fillStyle = i % 2 ? 'rgba(180,255,214,.14)' : 'rgba(6,40,26,.16)'; o.beginPath(); o.moveTo(0, -10); o.lineTo(Math.cos(a - 0.196) * 130, -10 + Math.sin(a - 0.196) * 130); o.lineTo(Math.cos(a + 0.196) * 130, -10 + Math.sin(a + 0.196) * 130); o.fill(); } o.restore();
    for (const s of [-1, 1]) { const w = D(`M${s * 16},-6 C${s * 22},-30 ${s * 40},-46 ${s * 68},-52 L${s * 62},-40 L${s * 70},-34 L${s * 60},-24 L${s * 65},-16 L${s * 54},-8 L${s * 57},2 L${s * 45},6 L${s * 46},16 L${s * 34},16 L${s * 18},14 Z`); o.lineWidth = 5; o.strokeStyle = INK; o.stroke(w); o.fillStyle = s < 0 ? shade(GOLD, 0.18) : shade(GOLD, -0.12); o.fill(w); o.strokeStyle = 'rgba(90,50,10,.55)'; o.lineWidth = 2.6; o.stroke(D(`M${s * 26},-6 L${s * 58},-38 M${s * 28},2 L${s * 56},-20 M${s * 30},9 L${s * 48},-4`)); }
    o.beginPath(); o.arc(0, -4, 25, 0, TAU); o.lineWidth = 6; o.strokeStyle = INK; o.stroke(); o.fillStyle = shade(GOLD, -0.1); o.fill(); o.beginPath(); o.arc(-2, -6, 20, 0, TAU); o.fillStyle = shade(GOLD, 0.28); o.fill(); o.fillStyle = '#4a2a08'; o.font = '800 27px Cinzel, serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('II', 0, -3);
    o.lineWidth = 4; o.strokeStyle = INK; const j = D('M0,38 L10,51 L0,66 L-10,51 Z'); o.stroke(j); o.fillStyle = EMER; o.fill(j); o.fillStyle = '#c8ffe4'; o.fill(D('M0,40 L-8,51 L0,52 Z'));
    o.fillStyle = INK; for (const [x, y] of [[-80, -66], [80, -66], [0, -91], [0, 92], [-72, 14], [72, 14]]) { o.beginPath(); o.arc(x, y, 5, 0, TAU); o.fill(); o.fillStyle = '#fff3c0'; o.beginPath(); o.arc(x - 1, y - 1, 3, 0, TAU); o.fill(); o.fillStyle = INK; }
  }
  R.SkyArms = { shield, ART: { espada: 'mii', arco: 'miv', martelo: 'mv', machado: 'mgoat' }, NAMES: ['mii', 'miv', 'mv', 'mgoat'] };
  void GLD;
})(typeof window !== 'undefined' ? window : globalThis);
