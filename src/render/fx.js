/* Efeitos visuais — partículas em pool (limite fixo), números flutuantes, anéis, rastros de golpe e brilhos de tela.
 * Tudo usa o relógio da simulação (dt do passo fixo) e o RNG cosmético, nunca o de gameplay.
 * Respeita as opções de acessibilidade: "menos flashes" limita o brilho de tela, "menos movimento" reduz partículas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, rnd = () => AoB.cosmetic.next();
  const MAX_P = 320, MAX_T = 26;

  class FX {
    constructor() { this.p = []; this.txt = []; this.rings = []; this.slashes = []; this.flashes = []; this.lastFlash = []; this.glows = []; this.proj = []; }
    clear() { this.p.length = 0; this.txt.length = 0; this.rings.length = 0; this.slashes.length = 0; this.flashes.length = 0; this.glows.length = 0; this.proj.length = 0; }
    /** Projétil de arremesso voando da mão ao alvo num arco curto: dardo (aponta na direção do voo), faca (gira), pedra (com rastro),
     *  rede (abre enquanto voa). `life` é o tempo de voo; a cena espera esse tempo antes do acerto, então o dano cai quando ele chega. */
    projectile(kind, x0, y0, x1, y1, o = {}) { this.proj.push({ kind, x0, y0, x1, y1, life: 0, max: o.life || 0.24, arc: o.arc === undefined ? 40 : o.arc, col: o.color || '#c3cbd5' }); }
    _scale() { return AoB.Settings.get('reduceMotion') ? 0.5 : 1; }
    spark(x, y, o = {}) {
      const n = Math.round((o.n || 10) * this._scale()), sp = o.speed || 260, col = o.color || '#ffe9b0';
      for (let i = 0; i < n; i++) {
        if (this.p.length >= MAX_P) this.p.shift();
        const a = (o.dir !== undefined ? o.dir + (rnd() - 0.5) * (o.spread || 2.2) : rnd() * 6.283), v = sp * (0.35 + rnd() * 0.75);
        this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), life: 0, max: (o.life || 0.45) * (0.6 + rnd() * 0.6), g: o.gravity === undefined ? 700 : o.gravity, s: (o.size || 3) * (0.6 + rnd() * 0.8), c: col, kind: o.kind || 'spark', drag: o.drag || 0.9 });
      }
    }
    /** Energia se juntando: partículas nascem num anel em volta de (x, y) e correm para o centro em `life` segundos (conjuração). */
    gather(x, y, o = {}) {
      const n = Math.round((o.n || 14) * this._scale()), R0 = o.r || 64, life = o.life || 0.42, col = o.color || '#bfe4ff';
      for (let i = 0; i < n; i++) {
        if (this.p.length >= MAX_P) this.p.shift();
        const a = rnd() * 6.283, r = R0 * (0.7 + rnd() * 0.5), L = life * (0.75 + rnd() * 0.35), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        this.p.push({ x: px, y: py, vx: (x - px) / L, vy: (y - py) / L, life: 0, max: L, g: 0, s: (o.size || 2.4) * (0.7 + rnd() * 0.6), c: col, kind: 'spark', drag: 1 });
      }
    }
    dust(x, y, n = 6, col = 'rgba(214,190,150,.55)') { this.spark(x, y, { n, speed: 70, life: 0.7, gravity: -18, size: 6, color: col, kind: 'puff', spread: 3.2, dir: -1.57, drag: 0.94 }); }
    text(x, y, str, o = {}) {
      if (this.txt.length >= MAX_T) this.txt.shift();
      // vários números de uma vez abrem em leque em vez de se sobrepor
      let fan = 0; for (const t of this.txt) if (t.life < 0.25 && Math.abs(t.x0 - x) < 40) fan++;
      this.txt.push({ x0: x + (fan % 2 ? 1 : -1) * fan * 16, y0: y - fan * 10, s: String(str), c: o.color || '#fff', size: o.size || 26, fan, life: 0, max: o.life || 1.1, vx: (rnd() - 0.5) * 50, kind: o.kind || 'dmg', icon: o.icon || null, up: o.up === undefined ? 70 : o.up });   // up: quanto sobe
    }
    ring(x, y, o = {}) { this.rings.push({ x, y, r0: o.r0 || 6, r1: o.r1 || 70, life: 0, max: o.life || 0.4, c: o.color || '#fff', w: o.width || 3 }); }
    /** Rastro do golpe: arco entre dois pontos da arma, desenhado com brilho que some. */
    slash(x0, y0, x1, y1, o = {}) { this.slashes.push({ x0, y0, x1, y1, life: 0, max: o.life || 0.22, c: o.color || '#fff6dc', w: o.width || 9, bend: o.bend === undefined ? 0.35 : o.bend }); }
    glow(x, y, o = {}) { this.glows.push({ x, y, r: o.r || 60, life: 0, max: o.life || 0.35, c: o.color || '255,200,120' }); }
    /** Brilho de tela. Com "menos flashes": no máximo 1 por segundo e metade da intensidade (limite de 3/s do guia de acessibilidade). */
    flash(color, a = 0.3, ms = 160) {
      const now = performance.now(); this.lastFlash = this.lastFlash.filter(t => now - t < 1000);
      const reduce = AoB.Settings.get('reduceFlash'); if (this.lastFlash.length >= (reduce ? 1 : 3)) return;
      this.lastFlash.push(now); this.flashes.push({ c: color, a: reduce ? a * 0.45 : a, life: 0, max: ms / 1000 });
    }
    update(dt) {
      for (let i = this.p.length - 1; i >= 0; i--) { const q = this.p[i]; q.life += dt; if (q.life >= q.max) { this.p.splice(i, 1); continue; } q.vy += q.g * dt; q.vx *= Math.pow(q.drag, dt * 60); q.vy *= q.kind === 'puff' ? Math.pow(q.drag, dt * 60) : 1; q.x += q.vx * dt; q.y += q.vy * dt; }
      for (let i = this.txt.length - 1; i >= 0; i--) { const t = this.txt[i]; t.life += dt; if (t.life >= t.max) this.txt.splice(i, 1); }
      for (const arr of [this.rings, this.slashes, this.flashes, this.glows, this.proj]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].life += dt; if (arr[i].life >= arr[i].max) arr.splice(i, 1); }
    }
    drawWorld(c) {
      for (const gl of this.glows) { const k = gl.life / gl.max; c.globalCompositeOperation = 'lighter'; const gr = c.createRadialGradient(gl.x, gl.y, 1, gl.x, gl.y, gl.r * (0.6 + k * 0.6)); gr.addColorStop(0, `rgba(${gl.c},${0.55 * (1 - k)})`); gr.addColorStop(1, `rgba(${gl.c},0)`); c.fillStyle = gr; c.fillRect(gl.x - gl.r * 1.3, gl.y - gl.r * 1.3, gl.r * 2.6, gl.r * 2.6); c.globalCompositeOperation = 'source-over'; }
      for (const s of this.slashes) {
        const k = s.life / s.max, a = 1 - k, mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, nx = -(s.y1 - s.y0), ny = s.x1 - s.x0;
        c.globalAlpha = a; c.strokeStyle = s.c; c.lineCap = 'round'; c.lineWidth = s.w * (1 - k * 0.6);
        c.beginPath(); c.moveTo(s.x0, s.y0); c.quadraticCurveTo(mx + nx * s.bend, my + ny * s.bend, s.x1, s.y1); c.stroke();
        c.lineWidth = s.w * 0.35 * (1 - k); c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1;
      }
      for (const r of this.rings) { const k = r.life / r.max; c.globalAlpha = 1 - k; c.strokeStyle = r.c; c.lineWidth = r.w * (1 - k * 0.6); c.beginPath(); c.arc(r.x, r.y, lerp(r.r0, r.r1, 1 - Math.pow(1 - k, 3)), 0, 6.283); c.stroke(); c.globalAlpha = 1; }
      for (const q of this.p) {
        const k = q.life / q.max; c.globalAlpha = clamp(1 - k * k, 0, 1);
        if (q.kind === 'puff') { c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * (1 + k * 1.6), 0, 6.283); c.fill(); }
        else { c.strokeStyle = q.c; c.lineWidth = q.s * (1 - k * 0.5); c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 0.035, q.y - q.vy * 0.035); c.stroke(); }
      }
      for (const q of this.proj) this._drawProj(c, q);
      c.globalAlpha = 1;
    }
    _drawProj(c, q) {
      const k = q.life / q.max, at = t => [lerp(q.x0, q.x1, t), lerp(q.y0, q.y1, t) - q.arc * 4 * t * (1 - t)];
      const [x, y] = at(k), [xa, ya] = at(Math.max(0, k - 0.08)), ang = Math.atan2(y - ya, x - xa), dir = Math.sign(q.x1 - q.x0) || 1;
      c.save(); c.translate(x, y); c.lineCap = 'round'; c.lineJoin = 'round';
      if (q.kind === 'dardos') {             // pilo: haste de madeira e ponta de ferro, alinhado ao voo
        c.rotate(ang); c.strokeStyle = '#1b130d'; c.lineWidth = 6; c.beginPath(); c.moveTo(-58, 0); c.lineTo(10, 0); c.stroke();
        c.strokeStyle = '#a77b4c'; c.lineWidth = 3; c.stroke(); c.fillStyle = q.col; c.strokeStyle = '#1b130d'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(8, -5); c.lineTo(26, 0); c.lineTo(8, 5); c.closePath(); c.fill(); c.stroke();
      } else if (q.kind === 'facas') {      // faca: gira duas voltas no ar
        c.rotate(k * 12.6 * dir); c.fillStyle = q.col; c.strokeStyle = '#1b130d'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-4, -3); c.lineTo(18, 0); c.lineTo(-4, 3); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#3a281a'; c.fillRect(-14, -3, 10, 6); c.strokeRect(-14, -3, 10, 6);
      } else if (q.kind === 'funda') {      // pedra com rastro de poeira
        c.rotate(ang); c.globalAlpha = 0.5; c.strokeStyle = 'rgba(214,190,150,.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-40, 0); c.lineTo(-6, 0); c.stroke(); c.globalAlpha = 1;
        c.fillStyle = '#8b8378'; c.strokeStyle = '#1b130d'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, 6.5, 0, 6.283); c.fill(); c.stroke();
      } else if (q.kind === 'pistola') {   // bala de chumbo: risco claro e reto (sai rápido demais para fazer arco)
        c.rotate(ang); c.globalAlpha = 0.75; c.strokeStyle = 'rgba(255,236,190,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-70, 0); c.lineTo(-4, 0); c.stroke(); c.globalAlpha = 1;
        c.fillStyle = '#5b5e66'; c.strokeStyle = '#1b130d'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 3.6, 0, 6.283); c.fill(); c.stroke();
      } else if (q.kind === 'frasco') {     // frasco de vidro com o caldo na cor dele, girando, com um rastro curto
        c.rotate(ang); c.globalAlpha = 0.45; c.strokeStyle = q.col; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-36, 0); c.lineTo(-10, 0); c.stroke(); c.globalAlpha = 1; c.rotate(k * 9 * dir - ang); c.scale(1.45, 1.45);
        c.fillStyle = 'rgba(225,240,250,.85)'; c.strokeStyle = '#1b130d'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 2, 8.5, 0, 6.283); c.fill(); c.stroke();
        c.fillStyle = q.col; c.beginPath(); c.arc(0, 2, 6, 0, Math.PI); c.closePath(); c.fill();
        c.fillStyle = '#8a6238'; c.fillRect(-3.5, -12, 7, 7); c.strokeRect(-3.5, -12, 7, 7);
      } else if (q.kind === 'rede') {       // rede: abre de um rolo a uma malha larga enquanto voa
        const r = 8 + 46 * Math.min(1, k * 1.3); c.strokeStyle = '#1b130d'; c.lineWidth = 3.4; c.beginPath(); c.ellipse(0, 0, r, r * 0.7, 0, 0, 6.283); c.stroke();
        c.save(); c.beginPath(); c.ellipse(0, 0, r, r * 0.7, 0, 0, 6.283); c.clip(); c.strokeStyle = '#bfa77a'; c.lineWidth = 1.8;
        for (let i = -r; i <= r; i += 9) { c.beginPath(); c.moveTo(i, -r); c.lineTo(i + r, r); c.stroke(); c.beginPath(); c.moveTo(i + r, -r); c.lineTo(i, r); c.stroke(); }
        c.restore(); c.fillStyle = '#5a5248'; for (const a of [0, 1.57, 3.14, 4.71]) { c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 3.2, 0, 6.283); c.fill(); }   // os pesos da borda
      }
      c.restore();
    }
    /** Números e brilhos ficam por cima de tudo, fora do zoom/tremor da câmera. */
    drawTop(c, w, h) {
      for (const f of this.flashes) { const k = f.life / f.max; c.globalAlpha = f.a * (1 - k); c.fillStyle = f.c; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
    }
    /** bounds (opcional): faixa visível {x0, x1, y0} no mesmo espaço do texto; textos perto da borda (ou subindo para baixo do painel
     *  de vida) param na beirada em vez de cortar ou sumir atrás do HUD. */
    drawText(c, bounds) {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      for (const t of this.txt) {
        const k = t.life / t.max, pop = k < 0.12 ? 0.5 + (k / 0.12) * 0.75 : k < 0.2 ? 1.25 - (k - 0.12) / 0.08 * 0.25 : 1, rise = t.up * (1 - Math.pow(1 - Math.min(1, k * 1.3), 3)), a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        c.globalAlpha = a; const fs = t.size * pop; c.font = `${t.kind === 'say' ? 'italic ' : ''}700 ${fs}px "Barlow Condensed", system-ui, sans-serif`;   // 'say': palavra dita por quem conjura
        let x = t.x0 + t.vx * k * 0.5, y = t.y0 - rise;
        if (bounds) { const hw = c.measureText(t.s).width / 2 + 6; x = Math.min(bounds.x1 - hw, Math.max(bounds.x0 + hw, x)); if (bounds.y0 !== undefined) y = Math.max(bounds.y0 + fs * (0.6 + t.fan * 0.95), y); }   // o leque continua na beirada
        c.lineWidth = Math.max(4, fs * 0.2); c.strokeStyle = 'rgba(12,8,5,.95)'; c.strokeText(t.s, x, y); c.fillStyle = t.c; c.fillText(t.s, x, y);
      }
      c.globalAlpha = 1;
    }
  }
  R.FX = FX;
})(typeof window !== 'undefined' ? window : globalThis);
