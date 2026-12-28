/* Efeitos visuais — partículas reaproveitadas (limite fixo, nenhum objeto novo por faísca), rastro que segue a lâmina, números flutuantes, anéis, rastros de golpe e brilhos de tela.
 * Tudo usa o relógio da simulação (dt do passo fixo) e o RNG cosmético, nunca o de gameplay.
 * Respeita as opções de acessibilidade: "menos flashes" limita o brilho de tela, "menos movimento" reduz partículas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, rnd = () => AoB.cosmetic.next();
  const MAX_P = 320, MAX_T = 26, STEP = 1 / 60;
  // Desenho em lotes: partículas da mesma cor, do mesmo tipo e com transparência parecida (4 degraus) viram UM caminho só. Com 320
  // partículas eram ~275 traços por quadro; em lotes são umas dezenas. head/next = listas encadeadas em vetores fixos (nada é criado).
  const KIND = { spark: 0, puff: 1, frag: 2, ember: 3 }, COLS = 96, LV = 4, head = new Int16Array(COLS * 4 * LV), next = new Int16Array(MAX_P), used = new Int16Array(COLS * 4 * LV), palette = [], colId = new Map();
  function colorId(col) { let i = colId.get(col); if (i === undefined) { if (palette.length >= COLS) return COLS - 1; i = palette.length; palette.push(col); colId.set(col, i); } return i; }
  const blankP = () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, g: 0, s: 1, c: 0, k: 0, drag: 1, a: 0, va: 0, b: 0, fy: 1e9 });

  /** Rastro da arma: guarda por onde a ponta e o meio da lâmina passaram nos últimos décimos de segundo e pinta a faixa entre os dois.
   *  Antes era um arco inventado perto da ponta, que não batia com o gesto. Duas formas chapadas (cor e fio claro), que afinam na cauda. */
  const RN = 20;
  class Ribbon {
    constructor() { this.q = Array.from({ length: RN }, () => ({ x: 0, y: 0, bx: 0, by: 0, t: 0 })); this.n = 0; this.t = 0; this.col = '#fff6dc'; this.k = 1; this.live = 0.15; }
    clear() { this.n = 0; }
    /** Chamado a cada quadro do golpe com a ponta e a mão já desenhadas. Só vira faixa quando a ponta anda rápido (minV px/s): armar o
     *  golpe e voltar à guarda não deixam rastro, e cada tempo de um golpe de vários tempos deixa o seu. */
    track(tip, hand, now, minV) {
      const L = this.last, dt = now - this.lt; if (L && dt < 1e-4) return;
      if (L && dt < 0.12 && Math.hypot(tip.x - L.x, tip.y - L.y) / dt > minV) { if (!this.n || this.t - this.q[this.n - 1].t > 0.05) { this.n = 0; this.add(L, this.lh); } this.add(tip, hand); }
      this.last = tip; this.lh = hand; this.lt = now;
    }
    /** Novo golpe: cor (do encantamento) e força (golpe pesado = faixa mais larga e que dura mais). */
    start(col, heavy) { this.n = 0; this.last = null; this.lt = 0; this.col = col || '#fff6dc'; this.k = heavy ? 1 : 0.72; this.live = heavy ? 0.2 : 0.14; }
    /** tip = ponta da arma; hand = mão. A faixa começa a um terço da lâmina: perto da mão ela quase não anda. */
    add(tip, hand) {
      const last = this.n ? this.q[this.n - 1] : null; if (last && Math.abs(last.x - tip.x) + Math.abs(last.y - tip.y) < 1.5) { last.t = this.t; return; }
      if (this.n === RN) { const f = this.q[0]; for (let i = 1; i < RN; i++) this.q[i - 1] = this.q[i]; this.q[RN - 1] = f; this.n--; }
      const e = this.q[this.n++], u = 0.34 + (1 - this.k) * 0.5; e.x = tip.x; e.y = tip.y; e.bx = hand.x + (tip.x - hand.x) * u; e.by = hand.y + (tip.y - hand.y) * u; e.t = this.t;
    }
    update(dt) { if (!this.n) return; this.t += dt; let d = 0; while (d < this.n && this.t - this.q[d].t > this.live) d++; if (d) { for (let i = 0; i < d; i++) this.q.push(this.q.shift()); this.n -= d; } }
    _path(c, w) {
      const q = this.q, n = this.n; c.beginPath(); c.moveTo(q[0].x, q[0].y);
      for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + q[i + 1].x) / 2, (q[i].y + q[i + 1].y) / 2); c.lineTo(q[n - 1].x, q[n - 1].y);
      for (let i = n - 1; i > 0; i--) { const u = Math.pow(i / (n - 1), 0.7) * w, v = Math.pow((i - 0.5) / (n - 1), 0.7) * w, a = q[i], b = q[i - 1], ax = a.x + (a.bx - a.x) * u, ay = a.y + (a.by - a.y) * u; if (i === n - 1) c.lineTo(ax, ay); c.quadraticCurveTo(ax, ay, (ax + b.x + (b.bx - b.x) * v) / 2, (ay + b.y + (b.by - b.y) * v) / 2); }
      c.closePath(); c.fill();
    }
    draw(c) {
      if (this.n < 3) return; const a0 = c.globalAlpha, f = clamp(1 - (this.t - this.q[this.n - 1].t) / this.live, 0, 1);
      c.globalAlpha = a0 * 0.5 * f; c.fillStyle = this.col; this._path(c, 1); c.globalAlpha = a0 * 0.85 * f; c.fillStyle = '#fffdf4'; this._path(c, 0.3); c.globalAlpha = a0;
    }
  }
  R.Ribbon = Ribbon;

  class FX {
    constructor() { palette.length = 0; colId.clear();      // uma luta nova começa com a paleta limpa
      this.p = Array.from({ length: MAX_P }, blankP); this.np = 0; this.cur = 0; this.ground = 1e9; this.stars = []; this.bolts = []; this.comets = []; this.trails = { p: new Ribbon(), e: new Ribbon() }; this.txt = []; this.rings = []; this.slashes = []; this.flashes = []; this.lastFlash = []; this.lights = new R.Lights(); this.proj = []; }
    clear() { this.np = 0; this.stars.length = 0; this.bolts.length = 0; this.comets.length = 0; this.trails.p.clear(); this.trails.e.clear(); this.txt.length = 0; this.rings.length = 0; this.slashes.length = 0; this.flashes.length = 0; this.lights.clear(); this.proj.length = 0; }
    /** Projétil de arremesso voando da mão ao alvo num arco curto: dardo (aponta na direção do voo), faca (gira), pedra (com rastro),
     *  rede (abre enquanto voa). `life` é o tempo de voo; a cena espera esse tempo antes do acerto, então o dano cai quando ele chega. */
    projectile(kind, x0, y0, x1, y1, o = {}) { this.proj.push({ kind, x0, y0, x1, y1, life: 0, max: o.life || 0.24, arc: o.arc === undefined ? 40 : o.arc, col: o.color || '#c3cbd5' }); }
    _scale() { return AoB.Settings.get('reduceMotion') ? 0.5 : 1; }
    /** Uma partícula livre. Cheio (MAX_P), a mais antiga cede o lugar: uma explosão nova nunca deixa de aparecer. */
    _p() { if (this.np < MAX_P) return this.p[this.np++]; this.cur = (this.cur + 1) % MAX_P; return this.p[this.cur]; }
    get count() { return this.np; }
    /** kind: 'spark' (risco), 'puff' (fumaça), 'frag' (lasca que gira, quica no chão e para), 'ember' (ponto que sobe e balança). */
    spark(x, y, o = {}) {
      const n = Math.round((o.n || 10) * this._scale()), sp = o.speed || 260, col = colorId(o.color || '#ffe9b0'), k = KIND[o.kind] || 0;
      for (let i = 0; i < n; i++) {
        const a = (o.dir !== undefined ? o.dir + (rnd() - 0.5) * (o.spread || 2.2) : rnd() * 6.283), v = sp * (0.35 + rnd() * 0.75), q = this._p();
        q.x = x; q.y = y; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v - (o.up || 0); q.life = 0; q.max = (o.life || 0.45) * (0.6 + rnd() * 0.6); q.g = o.gravity === undefined ? 700 : o.gravity;
        q.s = (o.size || 3) * (0.6 + rnd() * 0.8); q.c = col; q.k = k; q.drag = o.drag || 0.9; q.a = rnd() * 6.283; q.va = k === 2 ? (rnd() - 0.5) * 26 : 0;
        // chão com profundidade: cada uma cai numa linha um pouco diferente. Lascas quicam duas vezes; faíscas, uma
        q.b = k === 2 ? 2 : 1; q.fy = Math.max(y, this.ground + rnd() * 16);
      }
    }
    /** Lascas do que foi atingido (metal, couro, madeira, gelo): dizem no que o golpe bateu. */
    chips(x, y, o = {}) { this.spark(x, y, { n: o.n || 6, color: o.color, dir: o.dir, spread: o.spread || 1.9, speed: o.speed || 260, up: o.up === undefined ? 120 : o.up, life: o.life || 0.85, gravity: 1050, size: o.size || 4.5, kind: 'frag', drag: 0.985 }); }
    /** Energia se juntando: partículas nascem num anel em volta de (x, y) e correm para o centro em `life` segundos (conjuração). */
    gather(x, y, o = {}) {
      const n = Math.round((o.n || 14) * this._scale()), R0 = o.r || 64, life = o.life || 0.42, col = colorId(o.color || '#bfe4ff');
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, r = R0 * (0.7 + rnd() * 0.5), L = life * (0.75 + rnd() * 0.35), q = this._p();
        q.x = x + Math.cos(a) * r; q.y = y + Math.sin(a) * r; q.vx = (x - q.x) / L; q.vy = (y - q.y) / L; q.life = 0; q.max = L; q.g = 0; q.s = (o.size || 2.4) * (0.7 + rnd() * 0.6); q.c = col; q.k = 0; q.drag = 1; q.va = 0; q.b = 0; q.fy = 1e9;
      }
    }
    /** Estrela de impacto, no traço do jogo (forma chapada com contorno): aparece no quadro do acerto e fica parada durante o congelamento. */
    burst(x, y, o = {}) { if (this.stars.length >= 6) this.stars.shift(); this.stars.push({ x, y, r: o.r || 26, n: o.n || 5, c: o.color || '#ffe9b0', a: o.dir === undefined ? rnd() * 6.283 : o.dir, life: 0, max: o.life || 0.11 }); }
    /** Feitiço atirado: cometa que sai fino da mão e chega grosso no alvo, com brasas na cor dele pelo caminho. */
    comet(x0, y0, x1, y1, o = {}) {
      if (this.comets.length >= 4) this.comets.shift(); const col = o.color || '#bfe4ff'; this.comets.push({ x0, y0, x1, y1, c: col, w: o.width || 17, life: 0, max: o.life || 0.26 });
      for (let i = 1; i < 6; i++) { const t = i / 6; this.spark(lerp(x0, x1, t), lerp(y0, y1, t), { n: 2, kind: 'ember', color: col, spread: 6.28, speed: 70, gravity: -50, life: 0.55, size: 3.6, drag: 0.94 }); }
    }
    _comet(c, m) {
      const k = m.life / m.max, a = Math.atan2(m.y1 - m.y0, m.x1 - m.x0), nx = -Math.sin(a), ny = Math.cos(a), t0 = k * k * 0.85, sx = lerp(m.x0, m.x1, t0), sy = lerp(m.y0, m.y1, t0);
      for (let i = 0; i < 2; i++) { const w = m.w * (1 - k * 0.7) * (i ? 0.42 : 1); c.globalAlpha = (i ? 1 : 0.8) * (1 - k * k); c.fillStyle = i ? '#fffdf0' : m.c; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo((sx + m.x1) / 2 + nx * w * 0.3, (sy + m.y1) / 2 + ny * w * 0.3, m.x1 + nx * w, m.y1 + ny * w); c.arc(m.x1, m.y1, w, a + 1.571, a - 1.571, true); c.quadraticCurveTo((sx + m.x1) / 2 - nx * w * 0.3, (sy + m.y1) / 2 - ny * w * 0.3, sx, sy); c.fill(); }
      c.globalAlpha = 1;
    }
    /** Raio em zigue-zague entre dois pontos (encantamento de raio). */
    bolt(x0, y0, x1, y1, o = {}) {
      if (this.bolts.length >= 8) this.bolts.shift(); const pts = [], n = 6, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
      for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (rnd() - 0.5) * L * 0.34 : 0; pts.push(x0 + dx * t - dy / L * j, y0 + dy * t + dx / L * j); }
      this.bolts.push({ pts, c: o.color || '#ffe46a', w: o.width || 3, life: 0, max: o.life || 0.13 });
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
    /** Clarão: vira uma luz de verdade (src/render/lights.js), que ilumina o cenário, o chão e quem está perto. */
    glow(x, y, o) { return this.lights.flash(x, y, o); }
    /** Brilho de tela. Com "menos flashes": no máximo 1 por segundo e metade da intensidade (limite de 3/s do guia de acessibilidade). */
    flash(color, a = 0.3, ms = 160) {
      const now = performance.now(); this.lastFlash = this.lastFlash.filter(t => now - t < 1000);
      const reduce = AoB.Settings.get('reduceFlash'); if (this.lastFlash.length >= (reduce ? 1 : 3)) return;
      this.lastFlash.push(now); this.flashes.push({ c: color, a: reduce ? a * 0.45 : a, life: 0, max: ms / 1000 });
    }
    update(dt) {
      // o passo do jogo é fixo (1/60 s), então o atrito é a própria constante; Math.pow só se alguém chamar com outro passo
      const P = this.p, fixed = Math.abs(dt - STEP) < 1e-6;
      for (let i = this.np - 1; i >= 0; i--) {
        const q = P[i]; q.life += dt; if (q.life >= q.max) { const z = --this.np; P[i] = P[z]; P[z] = q; continue; }
        const d = q.drag === 1 ? 1 : fixed ? q.drag : Math.pow(q.drag, dt * 60); q.vy += q.g * dt; q.vx *= d; if (q.k === 1 || q.k === 3) q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
        if (q.g > 0 && q.vy > 0 && q.y >= q.fy) { q.y = q.fy; if (q.b > 0) { q.b--; q.vy *= -0.34; q.vx *= 0.55; q.va *= 0.5; } else { q.vy = 0; q.g = 0; q.vx *= 0.2; q.va = 0; q.drag = 0.8; } }   // bateu na areia: quica, depois para
      }
      this.trails.p.update(dt); this.trails.e.update(dt);
      for (let i = this.txt.length - 1; i >= 0; i--) { const t = this.txt[i]; t.life += dt; if (t.life >= t.max) this.txt.splice(i, 1); }
      this.lights.update(dt);
      for (const arr of [this.rings, this.slashes, this.flashes, this.proj, this.stars, this.bolts, this.comets]) for (let i = arr.length - 1; i >= 0; i--) { arr[i].life += dt; if (arr[i].life >= arr[i].max) arr.splice(i, 1); }
    }
    drawWorld(c) {
      this.lights.drawFront(c);
      for (const s of this.slashes) {
        const k = s.life / s.max, a = 1 - k, mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, nx = -(s.y1 - s.y0), ny = s.x1 - s.x0;
        c.globalAlpha = a; c.strokeStyle = s.c; c.lineCap = 'round'; c.lineWidth = s.w * (1 - k * 0.6);
        c.beginPath(); c.moveTo(s.x0, s.y0); c.quadraticCurveTo(mx + nx * s.bend, my + ny * s.bend, s.x1, s.y1); c.stroke();
        c.lineWidth = s.w * 0.35 * (1 - k); c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1;
      }
      for (const r of this.rings) { const k = r.life / r.max; c.globalAlpha = 1 - k; c.strokeStyle = r.c; c.lineWidth = r.w * (1 - k * 0.6); c.beginPath(); c.arc(r.x, r.y, lerp(r.r0, r.r1, 1 - Math.pow(1 - k, 3)), 0, 6.283); c.stroke(); c.globalAlpha = 1; }
      this._drawParticles(c, true);
      for (const m of this.comets) this._comet(c, m);
      for (const b of this.bolts) {
        const k = b.life / b.max, p = b.pts; c.globalAlpha = 1 - k * k; c.lineJoin = 'miter'; c.lineCap = 'butt'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
        c.strokeStyle = b.c; c.lineWidth = b.w * 2.2; c.stroke(); c.strokeStyle = '#fffef0'; c.lineWidth = b.w * 0.8; c.stroke();
      }
      for (const s of this.stars) {
        const k = s.life / s.max, r = s.r * (1.06 - 0.5 * k), n = s.n * 2; c.globalAlpha = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;      // nasce no tamanho cheio (é o quadro que fica parado no congelamento) e encolhe
       
        for (let m = 0; m < 2; m++) { const rr = m ? r * 0.56 : r; c.beginPath(); for (let i = 0; i < n; i++) { const a = s.a + i / n * 6.283, d = i % 2 ? rr * 0.4 : rr * (0.78 + 0.22 * Math.sin(i * 2.4 + s.a * 3)); c.lineTo(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d); } c.closePath(); if (!m) { c.lineJoin = 'round'; c.strokeStyle = 'rgba(27,19,13,.55)'; c.lineWidth = 2.6; c.stroke(); } c.fillStyle = m ? '#fffdf0' : s.c; c.fill(); }
      }
      c.globalAlpha = 1;
      for (const q of this.proj) this._drawProj(c, q);
      c.globalAlpha = 1;
    }
    /** Matéria (poeira e lascas): desenhada junto com os lutadores, ANTES da camada da noite, então escurece com o lugar. Faíscas e brasas são
     *  luz e vêm depois dela (drawWorld). Antes a poeira da areia brilhava no escuro. */
    drawMatter(c) { this._drawParticles(c, false); }
    _drawParticles(c, light) {
      const P = this.p, n = this.np; if (!n) return; let nu = 0;
      for (let i = 0; i < n; i++) { const q = P[i]; if ((q.k === 0 || q.k === 3) !== light) continue; const k = q.life / q.max, lv = Math.min(LV - 1, (k * k * LV) | 0), b = (q.c * 4 + q.k) * LV + lv; if (!head[b]) used[nu++] = b; next[i] = head[b]; head[b] = i + 1; }
      for (let u = 0; u < nu; u++) {
        const b = used[u], lv = b % LV, kind = ((b - lv) / LV) % 4, col = palette[(((b - lv) / LV) - kind) / 4]; c.globalAlpha = 1 - (lv + 0.35) / LV; c.fillStyle = col; c.beginPath();
        for (let i = head[b]; i; i = next[i - 1]) {
          const q = P[i - 1], k = q.life / q.max;
          if (kind === 1) { const r = q.s * (0.8 + k * 1.5), u = r * 0.72, y = q.y + r * 0.3; c.moveTo(q.x + r, q.y); c.arc(q.x, q.y, r, 0, 6.283); c.moveTo(q.x - r * 0.3, y); c.arc(q.x - r, y, u, 0, 6.283); c.moveTo(q.x + r + u * 0.8, y); c.arc(q.x + r, y, u * 0.8, 0, 6.283); }     // nuvenzinha de três gomos
          else if (kind === 3) { const r = q.s * (1 - k * 0.6), x = q.x + Math.sin(q.a + q.life * 9) * 5; c.moveTo(x, q.y - r * 1.7); c.lineTo(x + r, q.y); c.lineTo(x, q.y + r); c.lineTo(x - r, q.y); c.closePath(); }      // chaminha: losango mais alto em cima
          else if (kind === 2) { const s = q.s, ca = Math.cos(q.a) * s, sa = Math.sin(q.a) * s; c.moveTo(q.x + ca, q.y + sa); c.lineTo(q.x - sa * 0.55, q.y + ca * 0.55); c.lineTo(q.x - ca * 0.8, q.y - sa * 0.8); c.lineTo(q.x + sa * 0.45, q.y - ca * 0.45); c.closePath(); }
          else {                                             // faísca: gota esticada para trás, grossa na frente e fina na cauda
            const v = Math.hypot(q.vx, q.vy) || 1, w = q.s * (1 - k * 0.5) * 0.6, nx = -q.vy / v * w, ny = q.vx / v * w, tx = q.vx / v * w, ty = q.vy / v * w;
            c.moveTo(q.x + nx, q.y + ny); c.lineTo(q.x + tx, q.y + ty); c.lineTo(q.x - nx, q.y - ny); c.lineTo(q.x - q.vx * 0.045 - tx, q.y - q.vy * 0.045 - ty); c.closePath();
          }
        }
        if (kind === 2) { c.lineJoin = 'round'; c.lineWidth = 1.6; c.strokeStyle = 'rgba(27,19,13,.8)'; c.stroke(); } c.fill(); head[b] = 0;
      }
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
