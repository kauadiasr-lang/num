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
  const BODY = { humano: { h: 1.0, w: 1.0, head: 1.0 }, orc: { h: 1.08, w: 1.3, head: 1.02 }, elfo: { h: 1.07, w: 0.86, head: 0.96 }, anao: { h: 0.84, w: 1.28, head: 1.06 } };
  const FLAIR = { colosso: '#d6483f', danca: '#7fc6ff', muralha: '#e0b45c', predador: '#6dbb8a' };
  const L1 = 17, L2 = 17, T1 = 22, T2 = 22;                                       // braço (2 ossos) e perna (2 ossos)

  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255; if (k < 0) { r *= 1 + k; gg *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; } return `rgb(${r | 0},${gg | 0},${b | 0})`; };

  function ik(ax, ay, tx, ty, l1, l2, dir) {                                       // cotovelo/joelho para uma mão/pé alvo
    let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 0.001; const mx = l1 + l2 - 0.5;
    if (d > mx) { tx = ax + dx / d * mx; ty = ay + dy / d * mx; dx = tx - ax; dy = ty - ay; d = mx; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { kx: ax + dx * a / d - dy / d * hh * dir, ky: ay + dy * a / d + dx / d * hh * dir, x: tx, y: ty };
  }
  function limb(c, ax, ay, J, w1, w2, col) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = INK; c.lineWidth = w1 + 2.6; c.beginPath(); c.moveTo(ax, ay); c.lineTo(J.kx, J.ky); c.lineWidth = w2 + 2.6; c.lineTo(J.x, J.y); c.stroke();
    c.strokeStyle = col; c.lineWidth = w1; c.beginPath(); c.moveTo(ax, ay); c.lineTo(J.kx, J.ky); c.stroke(); c.lineWidth = w2; c.beginPath(); c.moveTo(J.kx, J.ky); c.lineTo(J.x, J.y); c.stroke();
  }

  // ---------- poses: cada estado devolve parâmetros; o Puppet mistura entre eles ----------
  const BASE = { lean: 0.05, crouch: 0, tilt: 0, fx: 15, fy: 7, bx: 9, by: 11, wa: -0.95, phase: 0, stride: 0, stance: 9, ox: 0, oy: 0, rot: 0, glow: 0, flash: 0, draw: 0, shield: 0, shake: 0 };
  const POSE = {
    idle: (t, k) => { const b = Math.sin(t * 2.3); return { lean: 0.05 + b * 0.012, fy: 7 + b * 0.9, by: 11 + b * 0.7, crouch: 0.6 + b * 0.5, tilt: Math.sin(t * 0.9) * 0.02, wa: -0.95 + b * 0.03 }; },
    walk: (t, k, o) => ({ lean: 0.17 * o.dir, phase: t * 9 * o.dir, stride: 13, crouch: 1.2, fx: 12, fy: 8, bx: 6, by: 9, wa: -0.8 }),
    hold: (t) => { const b = Math.sin(t * 3.4); return { lean: -0.02, crouch: 3.5, fx: 17, fy: 2, wa: -0.4, glow: 0.35 + b * 0.15, stance: 12, by: 6 }; },
    guard: (t) => ({ lean: 0.12, crouch: 3.5, fx: 9, fy: -6, wa: -1.55, bx: 17, by: 0, shield: 1, stance: 11, glow: 0 }),
    hurt: (t) => { const k = 1 - clamp(t / 0.34, 0, 1); return { lean: -0.38 * k, ox: -7 * k, fx: 6, fy: 11, wa: -0.2, tilt: -0.3 * k, flash: k, crouch: 2 * k }; },
    dodge: (t) => { const k = Math.sin(clamp(t / 0.4, 0, 1) * Math.PI); return { lean: -0.32 * k, ox: -13 * k, oy: -7 * k, fx: 8, fy: 4, wa: -0.4, crouch: -1 * k, tilt: -0.1 * k }; },
    stun: (t) => ({ lean: 0.2, tilt: Math.sin(t * 9) * 0.22, fx: 6, fy: 16, bx: 3, by: 17, wa: 0.4, crouch: 2 }),
    charge: (t) => { const s = Math.sin(t * 38) * 0.9; return { lean: -0.2, crouch: 4, fx: -9 + s * 0.3, fy: -26, wa: -2.35, bx: -3, by: -22, glow: 0.7 + Math.sin(t * 12) * 0.3, shake: 1.2, stance: 12 }; },
    cast: (t) => { const k = clamp(t / 0.55, 0, 1), s = Math.sin(k * Math.PI); return { lean: -0.05 + 0.15 * k, fx: 15 + 6 * k, fy: -24 * s + 4 * k, bx: 9 + 5 * k, by: -26 * s + 6 * k, wa: -1.2 + 1.1 * k, glow: s, crouch: 1.5 * (1 - k) }; },
    victory: (t) => { const b = Math.abs(Math.sin(t * 4)); return { lean: -0.06, fx: 8, fy: -34, bx: 4, by: -30, wa: -1.4, oy: -b * 2.5, tilt: -0.08 }; },
    dead: (t) => { const k = easeOutCubic(clamp(t / 0.75, 0, 1)); return { rot: -1.52 * k, oy: 9 * k, ox: -10 * k, lean: 0, fx: 4, fy: 20, bx: 4, by: 20, wa: 1.2, crouch: 5 * k, tilt: -0.3 * k }; },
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
      return { fx: 26, fy: -4, bx: lerp(lerp(26, 24, a), 22, s) * (1 - r) + 9 * r - 22 * a * (1 - s) * 0.55, by: -4 * (1 - r) + 11 * r, wa: 0, draw: lerp(a * (1 - s), 0, r), lean: lerp(0.0, -0.1, a) * (1 - s), crouch: 1.5, stance: 10 }; } },
    magic: { dur: 0.7, hitAt: 0.5, f: k => { const a = clamp(k / 0.45, 0, 1), s = clamp((k - 0.45) / 0.14, 0, 1), r = clamp((k - 0.6) / 0.4, 0, 1);
      return { fx: lerp(lerp(15, 10, a), 30, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, -26, a), -2, s) * (1 - r) + 7 * r, bx: lerp(9, 18, s), by: lerp(lerp(11, -28, a), -3, s) * (1 - r) + 11 * r, wa: lerp(-1.1, 0.2, s) * (1 - r) - 0.95 * r, glow: Math.sin(clamp(k / 0.7, 0, 1) * Math.PI), lean: lerp(lerp(0.05, -0.1, a), 0.25, s) * (1 - r) + 0.05 * r }; } },
    throw: { dur: 0.5, hitAt: 0.45, f: k => { const a = clamp(k / 0.35, 0, 1), s = clamp((k - 0.35) / 0.12, 0, 1), r = clamp((k - 0.5) / 0.5, 0, 1);
      return { fx: lerp(lerp(15, -6, a), 26, s) * (1 - r) + 15 * r, fy: lerp(lerp(7, -22, a), -6, s) * (1 - r) + 7 * r, wa: -0.95, lean: lerp(lerp(0.05, -0.2, a), 0.3, s) * (1 - r) + 0.05 * r }; } },
    use: { dur: 0.55, hitAt: 0.4, f: k => { const s = Math.sin(clamp(k, 0, 1) * Math.PI); return { fx: 6, fy: -14 * s + 8, bx: 5, by: -16 * s + 10, wa: -0.4, lean: -0.08 * s, crouch: 2 * s, glow: s * 0.5 }; } },
    dash: { dur: 0.6, hitAt: 0.5, f: k => { const a = clamp(k / 0.4, 0, 1), s = clamp((k - 0.4) / 0.14, 0, 1), r = clamp((k - 0.54) / 0.46, 0, 1);
      return { fx: lerp(lerp(15, -2, a), 30, s) * (1 - r) + 15 * r, fy: 2, wa: lerp(lerp(-0.95, -0.2, a), 0.1, s) * (1 - r) - 0.95 * r, lean: lerp(lerp(0.05, 0.45, a), 0.5, s) * (1 - r) + 0.05 * r, crouch: 3 * a * (1 - r), phase: k * 14, stride: 12 * (1 - r) }; } },
  };
  const ATTACK_KIND = { sword: 'slash', dagger: 'thrust', axe: 'chop', hammer: 'chop', spear: 'thrust', staff: 'slash', bow: 'shoot', fist: 'punch' };

  /** Puppet: um gladiador em cena. Dono do estado, do tempo de animação e da posição interpolada. */
  class Puppet {
    constructor(o) {
      this.look = o.look || {}; this.origin = o.origin || 'humano'; this.style = o.style || null; this.facing = o.facing || 1; this.scale = o.scale || 1;
      this.equip = { cls: 'fist', body: 'light', bodyTier: 0, head: -1, shield: false, wTier: 0, ...(o.equip || {}) };
      this.x = this.px = o.x || 0; this.tx = this.x; this.y = o.y || 0; this.state = 'idle'; this.t = Math.random() * 5; this.stT = 0; this.prev = null; this.mix = 1;
      this.swing = null; this.pose = Object.assign({}, BASE); this.from = Object.assign({}, BASE); this.hitCb = null; this.doneCb = null; this.tip = { x: 0, y: 0, a: 0 };
      this.walkDir = 1; this.dead = false; this.blink = 0; this.champion = !!o.champion; this.auraT = 0; this.statusFx = {};
    }
    setState(s, o = {}) { if (this.dead || this.state === s) return; this.from = Object.assign({}, this.pose); this.state = s; this.stT = 0; this.mix = 0; this.walkDir = o.dir || 1; this.swing = null; }
    /** Ataque com janela de impacto: onHit dispara no quadro em que a arma chega, onDone quando volta à guarda. */
    attack(kind, o = {}) {
      if (this.dead) return; const K = SWING[kind] || SWING.slash, sp = o.speed || 1;
      this.from = Object.assign({}, this.pose); this.state = 'swing'; this.stT = 0; this.mix = 0; this.swing = { K, dur: K.dur / sp, hit: false, kind, heavy: !!o.heavy }; this.hitCb = o.onHit || null; this.doneCb = o.onDone || null;
    }
    kindFor() { return ATTACK_KIND[this.equip.cls] || 'slash'; }
    die() { if (this.dead) return; this.from = Object.assign({}, this.pose); this.state = 'dead'; this.stT = 0; this.mix = 0; this.dead = true; this.swing = null; }
    moveTo(x) { this.tx = x; }
    update(dt) {
      this.px = this.x; this.t += dt; this.stT += dt; this.auraT += dt;
      if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / 0.11);
      const dx = this.tx - this.x; this.x += Math.abs(dx) < 0.3 ? dx : dx * Math.min(1, dt * 9);
      if (this.state === 'walk' && Math.abs(this.tx - this.x) < 1.5 && this.stT > 0.12) this.setState('idle');
      this.blink = this.blink > 0 ? this.blink - dt : (Math.random() < dt * 0.35 ? 0.12 : 0);
      if (this.state === 'swing' && this.swing) {
        const k = this.stT / this.swing.dur;
        if (!this.swing.hit && k >= this.swing.K.hitAt) { this.swing.hit = true; if (this.hitCb) { const f = this.hitCb; this.hitCb = null; f(this); } }
        if (k >= 1) { this.state = 'idle'; this.from = Object.assign({}, this.pose); this.mix = 0; this.stT = 0; const f = this.doneCb; this.swing = null; this.doneCb = null; if (f) f(this); }
      }
      if ((this.state === 'hurt' && this.stT > 0.4) || (this.state === 'dodge' && this.stT > 0.42)) this.setState('idle');
      // pose-alvo
      let tgt;
      if (this.state === 'swing' && this.swing) tgt = this.swing.K.f(clamp(this.stT / this.swing.dur, 0, 1));
      else { const fn = POSE[this.state] || POSE.idle; tgt = fn(this.stT + this.t * 0, 0, { dir: this.walkDir }); if (this.state === 'idle' || this.state === 'hold' || this.state === 'charge' || this.state === 'stun' || this.state === 'walk') tgt = fn(this.t, 0, { dir: this.walkDir }); }
      const P = Object.assign({}, BASE, tgt), m = easeOutCubic(this.mix), out = this.pose;
      for (const key in BASE) out[key] = lerp(this.from[key] === undefined ? BASE[key] : this.from[key], P[key], m);
      // a fase da caminhada precisa continuar de onde estava (não pode interpolar)
      if (this.state === 'walk' || (this.state === 'swing' && this.swing && this.swing.kind === 'dash')) out.phase = P.phase;
    }
    /** Congela a pose de um estado num instante (galeria, prévia da criação, capturas de tela). */
    freeze(state, t = 0.3, swingKind) {
      this.state = state; this.mix = 1; this.stT = t; this.t = t;
      const tgt = swingKind ? SWING[swingKind].f(t) : (POSE[state] || POSE.idle)(t, 0, { dir: 1 });
      this.pose = Object.assign({}, BASE, tgt); this.from = Object.assign({}, this.pose); if (state === 'dead') this.dead = true; return this;
    }
    // ---------- desenho ----------
    draw(c, alpha) {
      const B = BODY[this.origin] || BODY.humano, P = this.pose, sc = this.scale * (this.look.scale || 1) * B.h, face = this.facing;
      const wx = lerp(this.px, this.x, alpha);
      const sh = P.shake ? (Math.random() - 0.5) * P.shake : 0;
      c.save(); c.translate(wx + sh, this.y); c.scale(face * sc, sc);
      this._shadow(c, P);
      c.translate(P.ox, P.oy);
      if (P.rot) { c.translate(0, -4); c.rotate(P.rot); c.translate(0, 4); }
      this._aura(c);
      this._body(c, P, B);
      // posição da ponta da arma no mundo (para faíscas e rastro), a partir da matriz atual
      c.restore();
    }
    _shadow(c, P) {
      const k = clamp(1 + P.oy / 40, 0.5, 1); c.fillStyle = 'rgba(8,5,3,.42)'; c.beginPath(); c.ellipse(0, 1, 26 * k, 5.2 * k, 0, 0, 6.283); c.fill();
    }
    _aura(c) {
      const col = this.style && FLAIR[this.style]; if (!col && !this.champion) return;
      const a = 0.12 + Math.sin(this.auraT * 2.4) * 0.04; c.save(); c.globalAlpha = a; c.fillStyle = this.champion ? '#e6bf5a' : col;
      c.beginPath(); c.ellipse(0, -46, 30, 52, 0, 0, 6.283); c.fill(); c.restore();
    }
    _body(c, P, B) {
      const eq = this.equip, skin = this.look.skin || '#d9a679', hair = this.look.hair || '#2b1d12', tint = this.look.tint || '#8a3b2e', plume = this.look.plume || '#b3262c';
      const mt = METAL[clamp(eq.bodyTier, 0, 4)], mtd = METAL_D[clamp(eq.bodyTier, 0, 4)], wmt = METAL[clamp(eq.wTier, 0, 4)];
      const crouch = P.crouch, hipY = -(T1 + T2) * 0.94 + crouch, sw = 14.5 * B.w, hw = 10 * B.w;
      const leanC = Math.cos(P.lean), leanS = Math.sin(P.lean), torsoL = 29;
      const shX = leanS * torsoL, shY = hipY - leanC * torsoL;                                  // ombros
      const hdX = shX + Math.sin(P.lean + P.tilt) * 15, hdY = shY - Math.cos(P.lean + P.tilt) * 15;
      const skinD = shade(skin, -0.28), skinL = shade(skin, 0.12);
      // pernas (IK com pés no chão, fase de caminhada)
      const sp = Math.sin(P.phase), cp = Math.cos(P.phase), st = P.stance;
      const footF = { x: st + sp * P.stride, y: -Math.max(0, cp) * 5 * (P.stride > 0 ? 1 : 0) }, footB = { x: -st * 0.8 - sp * P.stride, y: -Math.max(0, -cp) * 5 * (P.stride > 0 ? 1 : 0) };
      const legCol = eq.body === 'heavy' ? mtd : shade(skin, -0.12), hipBx = -hw * 0.5, hipFx = hw * 0.5 + 1;
      const jB = ik(hipBx, hipY, footB.x, footB.y, T1, T2, 1), jF = ik(hipFx, hipY, footF.x, footF.y, T1, T2, 1);
      limb(c, hipBx, hipY, jB, 9.2 * B.w, 7.4 * B.w, shade(legCol, -0.15)); this._boot(c, jB, mtd);
      // braço de trás (sem escudo: atrás do torso)
      const bhx = shX + P.bx, bhy = shY + P.by, fhx = shX + P.fx, fhy = shY + P.fy;
      const backShoulder = { x: shX - leanC * 3, y: shY + leanS * 2 };
      const jBA = ik(backShoulder.x, backShoulder.y, bhx, bhy, L1, L2, -1);
      if (!eq.shield) { limb(c, backShoulder.x, backShoulder.y, jBA, 7.8 * B.w, 6.6 * B.w, shade(skin, -0.2)); this._hand(c, jBA.x, jBA.y, skinD); }
      // torso
      this._torso(c, P, B, { hipY, shX, shY, sw, hw, skin, tint, mt, mtd });
      // perna da frente
      limb(c, hipFx, hipY, jF, 9.6 * B.w, 7.6 * B.w, legCol); this._boot(c, jF, mtd);
      // cabeça
      this._head(c, hdX, hdY, P, B, skin, skinD, skinL, hair, plume, mt, mtd);
      // escudo (braço de trás, na frente do torso)
      if (eq.shield) {
        limb(c, backShoulder.x, backShoulder.y, jBA, 7.8 * B.w, 6.6 * B.w, shade(skin, -0.2));
        this._shield(c, jBA.x + 5 + P.shield * 4, jBA.y - 1 + P.shield * -3, mt, mtd, tint, P);
      }
      // braço da frente + arma
      const frontShoulder = { x: shX + leanC * 3, y: shY - leanS * 2 }, jFA = ik(frontShoulder.x, frontShoulder.y, fhx, fhy, L1, L2, -1);
      limb(c, frontShoulder.x, frontShoulder.y, jFA, 8.2 * B.w, 6.8 * B.w, skin);
      if (eq.body !== 'light') this._pauldron(c, frontShoulder.x, frontShoulder.y, mt, mtd, B);
      this._weapon(c, jFA.x, jFA.y, P, wmt, shade(wmt, -0.4), skin, bhx, bhy, shX, shY);
      this._hand(c, jFA.x, jFA.y, skin);
      if (P.flash > 0.02) { c.globalCompositeOperation = 'source-atop'; }   // o flash de dano é feito pela cena (silhueta clara) — aqui só marcamos
    }
    _boot(c, J, col) { c.fillStyle = INK; c.beginPath(); c.ellipse(J.x + 2.4, J.y - 1, 6.4, 3.8, 0, 0, 6.283); c.fill(); c.fillStyle = shade(col, -0.1); c.beginPath(); c.ellipse(J.x + 2.4, J.y - 1.4, 5, 2.8, 0, 0, 6.283); c.fill(); }
    _hand(c, x, y, col) { c.fillStyle = INK; c.beginPath(); c.arc(x, y, 4.6, 0, 6.283); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 3.3, 0, 6.283); c.fill(); }
    _pauldron(c, x, y, mt, mtd, B) {
      c.fillStyle = INK; c.beginPath(); c.ellipse(x, y - 1, 8.4 * B.w, 6.2, -0.2, 0, 6.283); c.fill();
      const gr = c.createLinearGradient(x, y - 7, x, y + 5); gr.addColorStop(0, shade(mt, 0.25)); gr.addColorStop(1, mtd); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y - 1, 7.2 * B.w, 5, -0.2, 0, 6.283); c.fill();
    }
    _torso(c, P, B, o) {
      const eq = this.equip, { hipY, shX, shY, sw, hw, skin, tint, mt, mtd } = o, tw = sw, kind = eq.body;
      const pts = [[shX - tw, shY + 1], [shX + tw, shY + 1], [P.lean * 0 + hw + 1, hipY + 4], [-hw, hipY + 4]];
      const path = new Path2D(); path.moveTo(pts[0][0], pts[0][1]); path.lineTo(pts[1][0], pts[1][1]); path.lineTo(pts[2][0], pts[2][1]); path.lineTo(pts[3][0], pts[3][1]); path.closePath();
      c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3; c.stroke(path);
      const base = kind === 'heavy' ? mt : kind === 'medium' ? '#6a4a2e' : tint;
      const gr = c.createLinearGradient(shX - tw, shY, shX + tw, hipY); gr.addColorStop(0, shade(base, 0.22)); gr.addColorStop(0.55, base); gr.addColorStop(1, shade(base, -0.32));
      c.fillStyle = gr; c.fill(path);
      c.save(); c.clip(path);
      if (kind === 'light') {                                  // túnica: faixa e dobra
        c.fillStyle = shade(tint, -0.35); c.fillRect(-20, hipY - 4, 44, 4);
        c.strokeStyle = shade(tint, 0.25); c.lineWidth = 1.4; c.beginPath(); c.moveTo(shX - tw * 0.6, shY + 3); c.lineTo(hw * 0.4, hipY); c.stroke();
        if (eq.bodyTier >= 2) { c.fillStyle = mt; c.fillRect(shX - 2.5, shY + 1, 5, hipY - shY); }
      } else if (kind === 'medium') {                          // couro com placas e correias
        c.fillStyle = mt; for (let i = 0; i < 3; i++) c.fillRect(shX - tw + 2, shY + 5 + i * 7.5, tw * 2 - 4, 4);
        c.strokeStyle = shade('#6a4a2e', -0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(shX - tw, shY + 2); c.lineTo(hw, hipY + 2); c.stroke();
      } else {                                                 // placa: peitoral, gola e rebites
        c.fillStyle = shade(mt, 0.3); c.fillRect(shX - 2, shY + 1, 4, hipY - shY); c.strokeStyle = mtd; c.lineWidth = 1.2;
        for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(shX - tw, shY + i * 7); c.lineTo(shX + tw, shY + i * 7); c.stroke(); }
      }
      c.restore();
      // cinto e saiote (pteryges) — silhueta clássica de gladiador
      c.fillStyle = INK; c.fillRect(-hw - 1.2, hipY - 1, hw * 2 + 3.6, 5.4); c.fillStyle = kind === 'light' ? shade(tint, -0.4) : '#4a3320'; c.fillRect(-hw, hipY, hw * 2 + 1.4, 3.4);
      c.fillStyle = mt; c.beginPath(); c.arc(0.5, hipY + 1.7, 2.2, 0, 6.283); c.fill();
      for (let i = 0; i < 4; i++) { const sx = -hw + 1 + i * (hw * 2 - 2) / 3.2; c.fillStyle = INK; c.fillRect(sx - 0.2, hipY + 3.2, 4.6, 9.2); c.fillStyle = kind === 'heavy' ? mtd : shade(tint, -0.2); c.fillRect(sx + 0.7, hipY + 3.6, 3, 8); }
      if (this.champion) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(shX - tw, shY + 1); c.lineTo(shX + tw, shY + 1); c.stroke(); }
    }
    _head(c, x, y, P, B, skin, skinD, skinL, hair, plume, mt, mtd) {
      const r = 10.2 * B.head, o = this.origin, eq = this.equip;
      c.save(); c.translate(x, y); c.rotate(P.lean * 0.5 + P.tilt);
      // pescoço
      c.fillStyle = skinD; c.fillRect(-2.6, 4, 5.6, 6);
      // cabelo de trás / barba
      if (o === 'anao') { c.fillStyle = INK; c.beginPath(); c.moveTo(-r * 0.2, 2); c.quadraticCurveTo(r * 1.6, 3, r * 0.8, r * 2.3); c.quadraticCurveTo(0, r * 1.7, -r * 0.6, 4); c.fill(); c.fillStyle = hair; c.beginPath(); c.moveTo(0, 3); c.quadraticCurveTo(r * 1.35, 4, r * 0.7, r * 2); c.quadraticCurveTo(0, r * 1.5, -r * 0.4, 4); c.fill(); }
      // orelha elfa
      if (o === 'elfo') { c.fillStyle = INK; c.beginPath(); c.moveTo(-r * 0.6, -2); c.lineTo(-r * 1.9, -r * 0.8); c.lineTo(-r * 0.4, 3); c.fill(); c.fillStyle = skinD; c.beginPath(); c.moveTo(-r * 0.6, -1.4); c.lineTo(-r * 1.6, -r * 0.75); c.lineTo(-r * 0.5, 2.4); c.fill(); }
      // rosto
      c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, r + 1.4, r * 1.08 + 1.4, 0, 0, 6.283); c.fill();
      const gr = c.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.2); gr.addColorStop(0, skinL); gr.addColorStop(1, skin); c.fillStyle = gr; c.beginPath(); c.ellipse(0, 0, r, r * 1.06, 0, 0, 6.283); c.fill();
      // olho, sobrancelha, boca
      const eyeY = -1.5, blink = this.blink > 0 || this.state === 'dead';
      c.strokeStyle = INK; c.fillStyle = '#fdf6e6'; c.lineWidth = 1.6;
      if (blink) { c.beginPath(); c.moveTo(r * 0.15, eyeY); c.lineTo(r * 0.75, eyeY); c.stroke(); } else { c.beginPath(); c.ellipse(r * 0.45, eyeY, 2.6, 2, 0, 0, 6.283); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(r * 0.55, eyeY + 0.2, 1.15, 0, 6.283); c.fill(); }
      c.lineWidth = 1.9; const angry = this.state === 'swing' || this.state === 'charge' || o === 'orc'; c.beginPath(); c.moveTo(r * 0.0, eyeY - 3.6 + (angry ? -0.2 : 0.6)); c.lineTo(r * 0.85, eyeY - 3 + (angry ? 1.6 : -0.2)); c.stroke();
      c.lineWidth = 1.4; c.beginPath(); const hurt = this.state === 'hurt' || this.state === 'stun';
      if (hurt) { c.moveTo(r * 0.2, 4.8); c.quadraticCurveTo(r * 0.5, 3, r * 0.8, 4.8); } else if (this.state === 'victory') { c.moveTo(r * 0.15, 3.4); c.quadraticCurveTo(r * 0.5, 6.2, r * 0.85, 3.4); } else { c.moveTo(r * 0.2, 4.4); c.lineTo(r * 0.8, 4.2); } c.stroke();
      if (o === 'orc') { c.fillStyle = '#f2ead2'; c.strokeStyle = INK; c.lineWidth = 0.8; for (const dx of [0.28, 0.72]) { c.beginPath(); c.moveTo(r * dx - 1.4, 4.6); c.lineTo(r * dx, 0.6); c.lineTo(r * dx + 1.4, 4.6); c.closePath(); c.fill(); c.stroke(); } }
      // cabelo / capacete
      if (eq.head >= 0) {
        const hm = METAL[clamp(eq.head, 0, 4)], hd = METAL_D[clamp(eq.head, 0, 4)];
        c.fillStyle = INK; c.beginPath(); c.arc(0, -1, r + 2.6, Math.PI * 1.02, Math.PI * 2.02); c.lineTo(r + 2.6, 3); c.lineTo(r * 0.55, 3); c.lineTo(r * 0.55, -0.5); c.lineTo(-r - 2.6, 3); c.closePath(); c.fill();
        const hg = c.createLinearGradient(0, -r - 2, 0, 4); hg.addColorStop(0, shade(hm, 0.3)); hg.addColorStop(1, hd); c.fillStyle = hg; c.beginPath(); c.arc(0, -1, r + 1.2, Math.PI * 1.02, Math.PI * 2.02); c.lineTo(r + 1.2, 3); c.lineTo(r * 0.55 + 1, 3); c.lineTo(r * 0.55 + 1, -0.5); c.lineTo(-r - 1.2, 3); c.closePath(); c.fill();
        // pluma (cor do herói) — reconhecível mesmo de longe
        c.fillStyle = INK; c.beginPath(); c.moveTo(-r * 0.5, -r - 2); c.quadraticCurveTo(-r * 0.2, -r - 15, -r * 2.2, -r - 9); c.quadraticCurveTo(-r * 1.2, -r - 6, -r * 0.1, -r + 1); c.fill();
        c.fillStyle = plume; c.beginPath(); c.moveTo(-r * 0.4, -r - 1.6); c.quadraticCurveTo(-r * 0.2, -r - 13, -r * 2, -r - 8.4); c.quadraticCurveTo(-r * 1.1, -r - 6, -r * 0.1, -r + 0.4); c.fill();
      } else {
        c.fillStyle = INK; c.beginPath(); c.arc(-1, -1.5, r + 1.6, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(-r * 0.2, -r * 0.3); c.fill();
        c.fillStyle = hair; c.beginPath(); c.arc(-1, -1.5, r + 0.4, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(-r * 0.1, -r * 0.45); c.quadraticCurveTo(r * 0.2, -r * 0.1, -r * 0.2, -r * 0.3); c.fill();
        if (o === 'elfo') { c.fillStyle = hair; c.beginPath(); c.moveTo(-r, -2); c.quadraticCurveTo(-r * 2.2, 0, -r * 2.0, r * 1.7); c.quadraticCurveTo(-r * 1.2, r * 0.8, -r * 0.7, 2); c.fill(); }
      }
      c.restore();
    }
    _shield(c, x, y, mt, mtd, tint, P) {
      const r = 15, tier = this.equip.shieldTier || 0, m = METAL[clamp(tier, 0, 4)], d = METAL_D[clamp(tier, 0, 4)];
      c.save(); c.translate(x, y);
      c.fillStyle = INK; c.beginPath(); c.ellipse(0, 0, r * 0.62 + 1.8, r + 1.8, 0, 0, 6.283); c.fill();
      const gr = c.createLinearGradient(-r * 0.6, -r, r * 0.6, r); gr.addColorStop(0, shade(tint, 0.2)); gr.addColorStop(1, shade(tint, -0.35)); c.fillStyle = gr; c.beginPath(); c.ellipse(0, 0, r * 0.62, r, 0, 0, 6.283); c.fill();
      c.strokeStyle = m; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, 0, r * 0.62 - 1.2, r - 1.2, 0, 0, 6.283); c.stroke();
      c.fillStyle = m; c.beginPath(); c.arc(0, 0, 3.8, 0, 6.283); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(0.6, 0.6, 2, 0, 6.283); c.fill();
      c.restore();
    }
    _weapon(c, hx, hy, P, wm, wd, skin, bhx, bhy, shX, shY) {
      const cls = this.equip.cls; c.save(); c.translate(hx, hy); c.rotate(P.wa);
      const blade = (len, wid, tipPt) => { c.fillStyle = INK; c.beginPath(); c.moveTo(-3, -wid - 1.4); c.lineTo(len + 2, 0); c.lineTo(-3, wid + 1.4); c.closePath(); c.fill(); const gr = c.createLinearGradient(0, -wid, 0, wid); gr.addColorStop(0, shade(wm, 0.35)); gr.addColorStop(0.5, wm); gr.addColorStop(1, wd); c.fillStyle = gr; c.beginPath(); c.moveTo(0, -wid); c.lineTo(len - (tipPt ? 0 : 3), -wid * (tipPt ? 0.35 : 0.8)); c.lineTo(len + 0.5, 0); c.lineTo(len - (tipPt ? 0 : 3), wid * (tipPt ? 0.35 : 0.8)); c.lineTo(0, wid); c.closePath(); c.fill(); };
      let tipX = 0;
      if (cls === 'sword') { blade(40, 2.6, true); c.fillStyle = INK; c.fillRect(-2, -6, 5, 12); c.fillStyle = '#c9a24a'; c.fillRect(-1, -5, 3, 10); c.fillStyle = '#4a3320'; c.fillRect(-9, -1.6, 8, 3.2); tipX = 42; }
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
      if (P.glow > 0.05) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = clamp(P.glow, 0, 1) * 0.55; const gr = c.createRadialGradient(tipX * 0.7, 0, 1, tipX * 0.7, 0, 22); gr.addColorStop(0, 'rgba(255,200,110,.9)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(tipX * 0.7 - 22, -22, 44, 44); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
      // guarda a ponta em coordenadas do puppet (antes do transform do corpo): rotação do braço + posição da mão
      this._tipLocal = { x: hx + Math.cos(P.wa) * tipX, y: hy + Math.sin(P.wa) * tipX };
      c.restore();
    }
    /** Ponta da arma e peito em coordenadas de tela (para faíscas, rastros e números flutuantes). Usa a pose atual. */
    anchor(kind, alpha) {
      const B = BODY[this.origin] || BODY.humano, sc = this.scale * (this.look.scale || 1) * B.h, wx = lerp(this.px, this.x, alpha), f = this.facing, P = this.pose;
      let lx, ly;
      if (kind === 'tip' && this._tipLocal) { lx = this._tipLocal.x + P.ox; ly = this._tipLocal.y + P.oy; }
      else if (kind === 'head') { lx = P.ox + 4; ly = -86 * 1 + P.oy; }
      else if (kind === 'feet') { lx = 0; ly = 0; }
      else { lx = P.ox + 4; ly = -56 + P.oy; }
      return { x: wx + lx * sc * f, y: this.y + ly * sc };
    }
    get height() { const B = BODY[this.origin] || BODY.humano; return 98 * this.scale * (this.look.scale || 1) * B.h; }
  }

  R.Puppet = Puppet; R.shade = shade; R.METAL = METAL; R.FLAIR = FLAIR; R.INK = INK;
  /** Converte o equipamento do herói/rival (ids de item) no que o Puppet precisa desenhar. */
  R.equipLook = function (equip) {
    const D = AoB.Data, it = id => (id ? D.item(id) : null), w = it(equip.weapon), b = it(equip.body), h = it(equip.head), o = it(equip.offhand);
    return { cls: w ? w.cls : 'fist', wTier: w ? w.tier : 0, body: b ? b.kind : 'light', bodyTier: b ? b.tier : 0, head: h ? h.tier : -1, shield: !!(o && o.kind === 'shield'), shieldTier: o ? o.tier : 0 };
  };
  R.SWING = SWING; R.ATTACK_KIND = ATTACK_KIND;
})(typeof window !== 'undefined' ? window : globalThis);
