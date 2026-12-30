/* Montarias: o bicho com a sela da cidade, o cavaleiro em cima e as rédeas. O desenho do animal em si (silhueta, pernas, crina,
 * rosto, asa) é de src/render/fauna.js, o mesmo dos bichos da estrada; aqui ficam o arreio e a ordem das camadas. A sela e o pano
 * têm as cores da cidade de cada um (azul do Porto, vermelho de Gorkhal, bronze com runas de Kharzum, verde de Sylvaneth).
 *
 * Camadas, para o herói sentar NO bicho (não na frente dele): draw(layer 'back') = sombra e as pernas do lado de lá; depois a perna
 * de longe do herói; draw(layer 'front') = rabo, corpo com as pernas de cá, sela, crina e cabeça; as rédeas; e o resto do herói por
 * cima (a perna de perto cai sobre o flanco). drawRider() faz a sequência inteira.
 * Passo: a fase vem da distância andada (o casco não desliza no chão). Trote em pares diagonais; galope com as duas da frente e as
 * duas de trás quase juntas e o lombo balançando. Parado: respira, abana o rabo, mexe a orelha; o lobo fareja de vez em quando e o
 * cervo levanta a cabeça. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, { clamp, lerp } = AoB;
  const { hide, poly, ink, sh, INK } = R.Road.toon;

  // B = altura da barriga, T = do lombo (y para cima é negativo, o chão é 0); r0..ch = anca..peito; seat = onde fica a pelve do
  // cavaleiro; stride = passos por ciclo (unidades andadas num ciclo de trote; o galope é 1,7 vez mais comprido). Medidas a partir do
  // herói (humano: quadril a 76 do chão, perna de 65): sentado a ~100, o pé do herói cai um palmo abaixo da barriga do cavalo.
  const SPEC = {
    cavalo: { B: -52, T: -91, r0: -66, ch: 62, seat: [-8, -96], stride: 150, col: '#a85c2e', cloth: '#3d7fc0', trim: '#e9c25a', rein: '#4a2a16' },
    lobo: { B: -46, T: -76, r0: -58, ch: 54, seat: [-6, -83], stride: 128, col: '#88817a', cloth: '#a8322c', trim: '#ece2c8', rein: '#3a2a20' },
    carneiro: { B: -42, T: -80, r0: -58, ch: 54, seat: [-6, -87], stride: 112, col: '#efe6d1', cloth: '#c47a2a', trim: '#8fd3ff', rein: '#4a2a16' },
    cervo: { B: -52, T: -86, r0: -56, ch: 52, seat: [-8, -91], stride: 150, col: '#f3eee3', cloth: '#4f8a52', trim: '#e6d6ae', rein: '#5a7a3a' },
    pegaso: { B: -52, T: -91, r0: -66, ch: 62, seat: [-8, -96], stride: 150, col: '#f8f4ec', cloth: '#5b7fd0', trim: '#f6cd58', rein: '#8a6a2a' },
    pantera: { B: -40, T: -66, r0: -60, ch: 56, seat: [-8, -73], stride: 140, col: '#3a2660', cloth: '#7a2a80', trim: '#f09ad0', rein: '#c83a8a', glow: '#c595ff' },
  };

  /** Balanço do corpo num instante: { bob (y), rot (giro do lombo) }. gait: 0 parado, 1 trote, 2 galope; p = fase. */
  function sway(kind, gait, p, t, air) {
    if (air) return { bob: Math.sin(t * 11 - 1.6) * 5, rot: -0.035 + Math.sin(t * 2.3) * 0.02 };      // voando: o corpo sobe a cada batida
    if (gait >= 2) return { bob: -(0.5 + 0.5 * Math.sin(p - 0.9)) * 8, rot: Math.sin(p) * 0.045 };
    if (gait >= 1) return { bob: -Math.abs(Math.sin(p)) * 3.2, rot: Math.sin(p * 2) * 0.008 };
    return { bob: Math.sin(t * 2.1) * 0.6, rot: 0 };
  }
  // ---------- sela e pano (as cores da cidade) ----------
  function saddle(c, kind, K) {
    const sx = K.seat[0], T = K.T, y0 = T + 2, d = Math.min(29, K.B - T - 5);      // d: o quanto o pano desce (baixo nos bichos de barriga alta)
    // pano: cai pelo flanco, com barra e o emblema da cidade no meio
    const cloth = () => { c.beginPath(); c.moveTo(sx - 25, y0 - 2); c.bezierCurveTo(sx - 8, y0 + 2, sx + 6, y0 - 5, sx + 21, y0 - 3); c.quadraticCurveTo(sx + 27, y0 + d * 0.5, sx + 21, y0 + d); c.quadraticCurveTo(sx - 2, y0 + d + 6, sx - 23, y0 + d + 1); c.quadraticCurveTo(sx - 31, y0 + d * 0.5, sx - 25, y0 - 2); c.closePath(); };
    // barrigueira: a correia que passa por baixo da barriga
    c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(sx + 8, y0 + d); c.quadraticCurveTo(sx + 12, (y0 + d + K.B) / 2, sx + 11, K.B - 1); c.stroke(); c.strokeStyle = '#6a4228'; c.lineWidth = 3.4; c.stroke();
    hide(c, cloth, K.cloth, () => {
      c.fillStyle = sh(K.cloth, -0.25); c.beginPath(); c.ellipse(sx - 2, y0 + d + 3, 30, 9, 0, 0, 6.283); c.fill();
      c.strokeStyle = K.trim; c.lineWidth = 2.6; c.beginPath(); c.moveTo(sx - 26, y0 + d - 6); c.quadraticCurveTo(sx - 2, y0 + d - 1, sx + 22, y0 + d - 7); c.stroke();
      emblem(c, kind, sx - 2, y0 + d * 0.45, K);
    }, 2.6);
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

  /** Desenha o animal. (x, y) = chão embaixo do meio do corpo; facing ±1; o = { t, gait (0 parado, 1 trote, 2 galope), p (fase do passo),
   *  layer ('back' | 'front' | 'all'), growl (0..1, lobo), saddle (padrão true), alt (altura do voo, unidades), veil (a pantera no
   *  breu), out (recebe o ponto do freio em coordenadas do aparelho) }. */
  function draw(c, kind, x, y, facing, o = {}) {
    const K = SPEC[kind] || SPEC.cavalo, name = SPEC[kind] ? kind : 'cavalo', t = o.t || 0, gait = o.gait || 0, p = o.p || 0, layer = o.layer || 'all';
    const alt = o.alt || 0, air = alt > 24, sw = sway(name, gait, p, t, air);
    c.save(); c.translate(x, y); c.scale(facing, 1); c.lineJoin = 'round'; c.lineCap = 'round';
    if (layer !== 'front') {     // sombra no chão (encolhe quando o corpo sobe no galope; no voo, fica lá embaixo)
      const k = (1 + sw.bob / 40) * (1 - alt / 340); c.fillStyle = 'rgba(8,5,3,.36)'; c.beginPath(); c.ellipse(-2, 2, (K.ch - K.r0) * 0.62 * k, 7 * k, 0, 0, 6.283); c.fill();
      if (K.glow) for (const [rw, al] of [[0.82, 0.1], [0.58, 0.14]]) { c.fillStyle = `rgba(192,136,255,${al})`; c.beginPath(); c.ellipse(-2, 2, (K.ch - K.r0) * rw, 10 * rw, 0, 0, 6.283); c.fill(); }   // a pantera pisa em luz violeta
    }
    c.translate(0, sw.bob - alt); c.rotate(sw.rot);
    // de vez em quando: o rabo abana; o lobo fareja (cabeça baixa); o cavalo pasta um pouco; o cervo baixa a cabeça
    const F = R.Fauna, idle = gait || air ? 0 : 1, part = (v, n) => Math.round(v * n) / n;
    const swish = part(Math.max(0, Math.sin(t * 0.7) - 0.85) * 6 * idle, 2), flick = part(Math.max(0, Math.sin(t * 2.3 + 1) - 0.88) * 8 * idle, 1);
    const low = part(!idle ? (name === 'lobo' ? 0.3 : 0) : name === 'lobo' ? 0.15 + Math.max(0, Math.sin(t * 0.5) - 0.2) * 0.8 : name === 'cervo' ? Math.max(0, Math.sin(t * 0.4) - 0.7) * 1.2 : 0, 4);
    const growl = part(o.growl || 0, 2), open = name === 'pegaso' ? part(clamp(alt / 60, 0, 1), 2) : 0;
    // a pose é quantizada e carimbada (fauna.posed): voando, o ciclo é a batida das asas; andando, a passada; parado, o respiro
    const ph = open ? F.step(t * 9, 12) : idle ? F.step(t, 24) : F.step(p, 16);
    const fam = [name, o.saddle !== false ? 1 : 0, air ? 1 : 0, gait].join(), key = [fam, open, ph.i, low, growl, flick, swish].join();
    const drawn = F.posed(c, key, F.BOX[name], x => F.beast(x, name, {
      layer, t: idle && !open ? ph.w : ph.w / 7, gait: air ? Math.max(1, gait) : gait, p: ph.w, flap: ph.w, air, growl, flick, swish, low,
      wings: name === 'pegaso' ? open : undefined,
      between: cc => { if (o.saddle !== false) saddle(cc, name, K); if (name === 'pegaso') F.wing(cc, 30, -76, open, ph.w, false); },
    }), fam, layer);
    if (drawn) {
      if (o.out) {
        const m = c.getTransform(), put = (px, py) => ({ x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f });
        o.out.bit = put(drawn.bit[0], drawn.bit[1]); o.out.horn = put(K.seat[0] + 16, K.T - 8);
      }
      if (name === 'pegaso') {         // o aro, como o do povo do Céu, boiando sobre a cabeça
        const hx = drawn.H.x + 6, hy = drawn.H.y - 36 + Math.sin(t * 2) * 2;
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
      // as asas do herói ficam atrás do torso do cavaleiro e na frente do animal (antes, montado, elas não eram desenhadas)
      if (pup.look && pup.look.wings && R.VigilArt) R.VigilArt.wingsOn(c, pup, alpha);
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
