/* Os anjos em cena: Seraphiel (nas três fases) e os três ofícios do Céu, montados por peças que se mexem.
 * Um boneco com `look.angel` não usa o corpo do rascunho: as poses (respirar, golpear, apanhar, conjurar) vêm do mesmo Puppet, e só o
 * desenho muda. As peças vêm de src/render/angelart.js e são pintadas uma vez por aparência (Angels.warm, na entrada da cena); por
 * quadro só se carimba, e as mangas, que ligam o ombro à mão na arma, são riscadas ao vivo — são elas que fazem o golpe parecer golpe. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, A = R.AngelArt, TAU = 6.283185, RAD = Math.PI / 180, lerp = AoB.lerp, clamp = AoB.clamp;
  const Q = 2.2, AK = 0.745;                             // Q: nitidez das peças; AK: o desenho tem 200 de altura, o boneco 140
  const bank = new Map(); AoB.bus.on('gfx-reset', () => bank.clear());

  /** Pinta `draw` numa imagem do tamanho exato do que foi pintado (a caixa é folgada; o que sobrar vazio é cortado). */
  function bake(key, box, draw) {
    let b = bank.get(key); if (b) return b;
    const [x0, y0, x1, y1] = box, W = Math.ceil((x1 - x0) * Q), H = Math.ceil((y1 - y0) * Q), t = AoB.canvas(W, H), c = t.getContext('2d', { willReadFrequently: true });
    c.scale(Q, Q); c.translate(-x0, -y0); c.lineJoin = 'round'; draw(c);
    const px = c.getImageData(0, 0, W, H).data; let l = W, r = 0, u = H, d = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 3) { if (x < l) l = x; if (x > r) r = x; if (y < u) u = y; if (y > d) d = y; }
    l = Math.max(0, l - 2); u = Math.max(0, u - 2); r = Math.min(W, r + 3); d = Math.min(H, d + 3);
    const cv = AoB.canvas(Math.max(1, r - l), Math.max(1, d - u)); cv.getContext('2d').drawImage(t, -l, -u); t.width = t.height = 0;
    b = { cv, x: x0 + l / Q, y: y0 + u / Q, w: cv.width / Q, h: cv.height / Q }; bank.set(key, b); return b;
  }
  const stamp = (c, b) => c.drawImage(b.cv, b.x, b.y, b.w, b.h);

  // ---------- aparência ----------
  // [x do ombro, y, tamanho, quanto está erguida, giro, batida]: seis asas fazem dela maior que qualquer anjo
  const SIX = [[10, -138, 0.98, 1, 0.34, 1], [10, -112, 0.7, 0, -0.62, 0.7], [12, -132, 1.08, 0.34, 0, 0.85]];
  const LOOKS = {
    serafim: [
      { wings: SIX, pals: ['ouro', 'ouro', 'ouro'], sash: '#4a78c8', hair: '#ffe2a0' },
      { wings: SIX, pals: ['ira', 'ira', 'ira'], sash: '#a81e1e', hair: '#fff0c4', angry: true },
      { wings: SIX, pals: [['ira', 'cinza'], ['cinza', 'ira'], ['ira', 'cinza']], sash: '#3a1420', hair: '#fff0c4', angry: true, broken: true }],
    lanca: [{ wings: [[10, -132, 0.74, 0.18, -0.12, 1]], pals: ['ouro'], sash: '#4a78c8', hair: '#ffe2a0' }],
    espada: [{ wings: [[10, -136, 0.82, 0.9, 0.1, 1]], pals: ['branca'], sash: '#c8463a', hair: '#ffe2a0' }],
    arco: [{ wings: [[10, -134, 0.8, 0.55, 0.05, 1]], pals: ['branca'], sash: '#5aa878', hair: '#ffe2a0' }],
  };
  const HALO_Y = { serafim: -206, espada: -228, lanca: -216, arco: -206 };
  const lookOf = pup => { const L = LOOKS[pup.look.angel] || LOOKS.lanca; return L[clamp(pup.angelPhase | 0, 0, L.length - 1)]; };

  // ---------- armas ----------
  // cada pose: onde fica o punho (x, y) e o ângulo da arma em graus (180 = para a frente, 270 = para cima, 90 = para baixo)
  const W = {
    serafim: { tip: 132, hands: [35, -35], idle: [-12, -142, 148], guard: [-34, -126, 258], cast: [-16, -158, 266], stun: [-14, -112, 118], back: [16, -150, 172], hit: [-50, -130, 181], up: [4, -176, 238], down: [-44, -118, 142], dive: [-30, -120, 128] },
    lanca: { tip: 143, hands: [0, null], idle: [38, -107, 269], guard: [-30, -108, 262], cast: [22, -128, 268], stun: [30, -98, 250], back: [34, -122, 192], hit: [-22, -122, 180], up: [16, -160, 246], down: [-28, -116, 146], dive: [-14, -116, 140] },
    espada: { tip: 104, hands: [8, -9], idle: [-34, -168, 220], guard: [-42, -126, 262], cast: [-14, -190, 268], stun: [-26, -100, 112], back: [-2, -178, 290], hit: [-56, -128, 176], up: [2, -190, 306], down: [-50, -112, 142], dive: [-44, -120, 150] },
    arco: { tip: 124, hands: [0, 0], idle: [-72, -150, 180], guard: [-60, -132, 180], cast: [-52, -176, 200], stun: [-44, -112, 150], back: [-72, -152, 180], hit: [-72, -150, 180], up: [-70, -160, 190], down: [-76, -146, 176], dive: [-60, -130, 160] },
  };
  const CAST = new Set(['incant', 'invoke', 'ground', 'curse', 'self', 'shout']), CHOP = new Set(['overhead', 'smash', 'sweep', 'slash', 'spear_sweep', 'chop', 'leap', 'release', 'xcut', 'spin']);
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], ph = (k, a, b) => clamp((k - a) / (b - a), 0, 1), eo = k => 1 - (1 - k) ** 3;
  /** Onde a arma devia estar agora. O golpe tem três tempos presos ao quadro do impacto (hitAt): recua, bate, volta. */
  function weaponAt(pup) {
    const T = W[pup.look.angel] || W.lanca, s = pup.swing;
    if (pup.state === 'swing' && s) {
      const k = pup.stT / s.dur, h = s.K.hitAt, a = eo(ph(k, 0, h * 0.72)), b = ph(k, h * 0.72, h) ** 2, r = ph(k, Math.min(0.92, h + 0.1), 1), cast = CAST.has(s.kind), chop = CHOP.has(s.kind) || (s.kind === 'dash' && s.heavy);
      const from = cast ? T.cast : chop ? T.up : T.back, to = cast ? T.back : chop ? T.down : T.hit;
      return mix3(mix3(mix3(T.idle, from, a), to, b), T.idle, r * r * (3 - 2 * r));
    }
    return pup.state === 'guard' ? T.guard : pup.state === 'charge' ? T.up : pup.state === 'stun' ? T.stun : pup.state === 'hurt' ? mix3(T.idle, T.stun, 0.5) : pup.state === 'cast' || pup.state === 'victory' ? T.cast : T.idle;
  }

  // ---------- peças ----------
  const wingArt = (pal, r) => bake(`asa|${pal}|${r}`, [-240, -250, 60, 140], c => A.wing(c, pal, r));
  function parts(kind, L) {
    const id = `${kind}|${L.sash}|${L.hair}`;
    return {
      body: bake(`corpo|${id}`, [-64, -214, 64, 18], c => {
        A.hair(c, L.hair, '#d9a84e', kind === 'serafim' ? 0.9 : 1); A.robe(c, L.sash);
        if (kind === 'espada' || kind === 'serafim') A.armor(c);
        A.collar(c); if (kind === 'espada' || kind === 'serafim') { A.pauldron(c, -1); A.pauldron(c, 1); }
      }),
      hang: bake('pes|ar', [-30, -20, 30, 18], A.feet), stand: bake('pes|chao', [-32, -20, 30, 12], A.stand),
      head: bake(`rosto|${kind}|${!!L.angry}`, [-50, -240, 50, -130], c => { A.head(c, { angry: L.angry }); if (kind === 'lanca') A.hood(c); if (kind === 'espada') A.helm(c); }),
      halo: bake(`halo|${!!L.angry}|${!!L.broken}|${kind === 'serafim'}`, [-60, -60, 60, 60], c => A.halo(c, 0, 0, kind === 'serafim' ? 26 : 18, L.broken, L.angry ? '#ff9a2a' : '#ffd45a', L.angry ? '255,110,40' : '255,220,120')),
      aura: bake(`aura|${!!L.angry}`, [-140, -140, 140, 140], c => { c.fillStyle = A.rad(c, 0, 0, 138, L.angry ? [[0, 'rgba(255,130,50,.55)'], [1, 'rgba(255,60,20,0)']] : [[0, 'rgba(255,240,200,.42)'], [1, 'rgba(255,236,190,0)']]); c.fillRect(-140, -140, 280, 280); }),
      arm: kind === 'arco' ? bake('arco', [-50, -80, 40, 80], bowArt) : kind === 'espada' ? bake('espada', [-50, -60, 130, 60], c => A.sword(c, 0, 0, 0, 104)) : bake(`lanca|${kind}`, [-120, -40, 170, 40], c => A.spear(c, kind === 'serafim' ? -65 : -101, 0, kind === 'serafim' ? 96 : 107, 0)),
    };
  }
  // o arco de luz, com o punho em 0,0 e a frente para a esquerda; a corda é riscada ao vivo, porque estica
  function bowArt(c) {
    const p = A.P('M20,-58 C-12,-38 -16,20 20,58'); c.lineCap = 'round';
    c.lineWidth = 13; c.strokeStyle = 'rgba(255,212,90,.22)'; c.stroke(p); c.lineWidth = 8; c.strokeStyle = R.INK; c.stroke(p); c.lineWidth = 5; c.strokeStyle = '#ffd45a'; c.stroke(p); c.lineWidth = 1.5; c.strokeStyle = '#fffbe2'; c.stroke(p);
    for (const m of [-1, 1]) { c.beginPath(); c.arc(20, 58 * m, 4, 0, TAU); c.fillStyle = '#fff6c8'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = R.INK; c.stroke(); }
  }
  const kneelArt = (kind, L) => bake(`joelho|${kind}|${L.sash}|${!!L.broken}`, [-190, -220, 190, 90], c => A.kneel(c, 0, 0, 1, kind === 'serafim' ? { pal: L.angry ? 'cinza' : 'ouro', sash: L.sash, arm: 'lanca' } : { pal: L.pals[0], sash: L.sash, arm: kind }));
  /** Pinta tudo o que este anjo vai usar na luta (todas as fases), para nenhum quadro da luta pagar por isso. */
  function warm(kind, n = 9) { for (const L of (LOOKS[kind] || []).slice(0, n)) { L.wings.forEach((w, i) => [].concat(L.pals[i]).forEach(p => wingArt(p, w[3]))); parts(kind, L); kneelArt(kind, L); } }

  // ---------- desenho ----------
  function drawAngel(c, pup, P) {
    const kind = pup.look.angel, L = lookOf(pup), S = parts(kind, L), t = pup.t, air = (pup.lift || 0) > 20 || pup._glide > 0.5, a0 = c.globalAlpha;
    const down = pup.dead || pup.state === 'dead', knee = down || pup.kneeling || pup.state === 'kneel';
    pup._knee = clamp((pup._knee || 0) + (knee ? 0.07 : -0.09), 0, 1);
    c.save(); c.scale(-AK, AK);                           // o desenho olha para a esquerda; o boneco, para a direita
    if (pup._knee > 0.45) {                               // de joelhos: uma peça só, que desce e assenta
      const q = ph(pup._knee, 0.45, 1), bow = down ? 0.1 * q : Math.sin(t * 1.4) * 0.012;
      c.globalAlpha = a0 * 0.8; c.drawImage(S.aura.cv, -80, -150, 160, 160); c.globalAlpha = a0;
      c.translate(0, -10 * (1 - eo(q)) + 2); c.rotate(-bow); c.scale(1.18, 1.18 * (0.96 + 0.04 * eo(q))); stamp(c, kneelArt(kind, L));
      pup._tipLocal = { x: 0, y: -90 * AK }; pup._handLocal = pup._tipLocal; c.restore(); return;
    }
    const sink = pup._knee / 0.45, gl = (pup.lift || 0) > 20 ? 1 : pup._glide || 0, hov = Math.sin(t * 2.1) * (0.7 + 1.7 * gl) - (pup.lift > 20 ? 0 : 13 * gl);      // parado ele pisa; para andar, sai do chão e desliza
    c.translate(0, hov + sink * 42); c.rotate(-(P.lean - 0.05) * 0.5);
    c.globalAlpha = a0 * (0.75 + Math.sin(t * 2.4) * 0.12); c.drawImage(S.aura.cv, -140, -250, 280, 280); c.globalAlpha = a0;
    // asas: batem devagar no chão, com força no ar; no golpe abrem, e no mergulho fecham
    const swing = pup.state === 'swing', dive = swing && pup.swing && pup.swing.kind === 'dash', f = air ? 5.6 : 1.7, amp = dive ? 0.04 : air ? 0.26 : 0.055, open = dive ? -0.5 : swing ? 0.1 : pup.state === 'charge' ? 0.2 : pup.state === 'stun' || pup.state === 'hurt' ? -0.28 : 0;
    L.wings.forEach(([x, y, s, r, rot, k], i) => {
      const pal = [].concat(L.pals[i]), beat = Math.sin(t * f - i * 0.5) * amp * k + open * k * (i === 1 ? -0.6 : 1);
      for (const m of [1, -1]) { const b = wingArt(pal[m > 0 ? 0 : pal.length - 1], r); c.save(); c.translate(x * m, y); c.scale(m * s, s); c.rotate(rot + beat); stamp(c, b); c.restore(); }
    });
    if (air) stamp(c, S.hang); else { c.save(); c.translate(0, -hov); stamp(c, S.stand); c.restore(); }      // o manto respira; os pés ficam onde pisaram
    stamp(c, S.body);
    c.save(); c.translate(0, -152); c.rotate(-(P.tilt || 0) * 0.7 - (pup.state === 'hurt' ? 0.16 : 0)); c.translate(0, 152); stamp(c, S.head); c.restore();
    // arma e braços
    const T = W[kind] || W.lanca, w = pup._aw || (pup._aw = weaponAt(pup).slice()), ang = w[2] * RAD, ux = Math.cos(ang), uy = Math.sin(ang);
    if (kind === 'arco') {
      const k = swing && pup.swing ? pup.stT / pup.swing.dur : 0, h = swing && pup.swing ? pup.swing.K.hitAt : 1, pull = !swing ? 0.72 : k < h ? 0.72 + 0.28 * eo(ph(k, 0, h * 0.85)) : k < h + 0.12 ? 0 : 0.72 * ph(k, h + 0.12, 1);
      c.save(); c.translate(w[0], w[1]); c.rotate(ang - Math.PI);
      const sx = 20 + 62 * pull; c.lineWidth = 1.5; c.strokeStyle = '#fff6c8'; c.beginPath(); c.moveTo(20, -58); c.lineTo(sx, -1); c.lineTo(20, 58); c.stroke();
      if (pull > 0.3) { c.lineWidth = 4.5; c.strokeStyle = R.INK; c.beginPath(); c.moveTo(sx, -1); c.lineTo(-38, 0); c.stroke(); c.lineWidth = 2.2; c.strokeStyle = '#fff3b8'; c.stroke(); A.fs2(c, A.P('M-54,0 L-36,-7 L-39,0 L-36,7 Z'), '#fff6c8', 1.4); }
      stamp(c, S.arm); c.restore();
      const hx = w[0] + sx * Math.cos(ang - Math.PI), hy = w[1] + sx * Math.sin(ang - Math.PI);
      A.sleeve(c, [-20, -143], [w[0], w[1]]); A.hand(c, w[0], w[1]); A.sleeve(c, [20, -143], [hx, hy]); A.hand(c, hx, hy);
    } else {
      c.save(); c.translate(w[0], w[1]); c.rotate(ang); stamp(c, S.arm); c.restore();
      if (kind === 'lanca') {                             // uma mão na haste; a outra pende e vai à lança quando ela desce para o golpe
        const j = clamp((262 - w[2]) / 60, 0, 1), lx = lerp(-28, w[0] + ux * 34, j), ly = lerp(-92, w[1] + uy * 34, j);
        A.sleeve(c, [-20, -143], [lx, ly], j < 0.4); A.hand(c, lx, ly); A.sleeve(c, [20, -143], [w[0], w[1] - 1]); A.hand(c, w[0], w[1]);
      } else [[-20, T.hands[0]], [20, T.hands[1]]].forEach(([sx, d]) => { const x = w[0] + ux * d, y = w[1] + uy * d; A.sleeve(c, [sx, -143], [x, y]); A.hand(c, x, y); });
    }
    c.save(); c.translate(0, HALO_Y[kind] + Math.sin(t * 1.9 + 1) * 1.6); if (L.broken) c.rotate(Math.sin(t * 3.1) * 0.05); stamp(c, S.halo); c.restore();
    c.restore();
    // ponta e punho nas medidas do boneco, para faíscas, rastros e o círculo do feitiço (a cena pergunta por anchor)
    const at = d => ({ x: -(w[0] + ux * d) * AK, y: (w[1] + uy * d + hov) * AK }); pup._tipLocal = at(T.tip); pup._handLocal = at(0);
  }

  const proto = R.Puppet.prototype, draw = proto.draw, update = proto.update;
  proto.update = function (dt) {
    update.call(this, dt); if (!this.look.angel) return;
    this._glide = clamp((this._glide || 0) + (Math.abs(this.x - this.px) > 0.4 || this.state === 'walk' ? dt * 6 : -dt * 4), 0, 1);
    const w = weaponAt(this), k = this.state === 'swing' ? 1 - Math.exp(-dt * 60) : 1 - Math.exp(-dt * 11); this._aw = this._aw ? mix3(this._aw, w, k) : w.slice();
  };
  proto.draw = function (c, alpha) {
    if (!this.look.angel) return draw.call(this, c, alpha);
    const P = this.pose, sc = this.scale * (this.look.scale || 1) * this.bodyB().h, sh = P.shake ? (Math.random() - 0.5) * P.shake : 0;
    c.save(); c.translate(lerp(this.px, this.x, alpha) + sh, this.y); c.scale(this.facing * sc, sc);
    this._shadow(c, P); if (this.lift) c.translate(0, -this.lift / sc);
    c.translate(P.ox, P.oy); if (P.rot && !this.dead && this.state !== 'dead') c.rotate(P.rot * 0.4);
    drawAngel(c, this, P); if (this.emb.length) this._embDraw(c); if (this.spell && P.glow > 0.04) this._spellCircle(c, P);
    c.restore();
  };

  // no ar, tudo o que a cena mira nela (golpes, números, faíscas) sobe junto; só os pés ficam onde a sombra está
  const anchor = proto.anchor;
  proto.anchor = function (kind, alpha) { const a = anchor.call(this, kind, alpha); if (this.look.angel && this.lift && kind !== 'feet') a.y -= this.lift; return a; };

  R.Angels = { warm, LOOKS, wingArt, stamp, bake, AK };
})(typeof window !== 'undefined' ? window : globalThis);
