/* Arena — fundo da luta. Cada liga muda hora do dia, plateia e iluminação; cada cidade muda pedra, bandeiras e cores.
 * A camada estática (céu, arquibancada, muro, areia) é pintada uma vez numa tela fora da vista; só tochas, plateia e poeira se mexem. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, doc = g.document;

  // por liga: céu de cima→baixo, cor da areia, tochas acesas, estrelas
  const THEMES = {
    sand:  { sky: ['#6fa0d0', '#b5cfe0', '#f0dcb4'], sand: ['#d9bf8c', '#b89a66'], wall: ['#9c8662', '#6d5b40'], torch: false, stars: 0, light: 'rgba(255,240,200,.10)' },
    dusk:  { sky: ['#3b3a78', '#b86a6a', '#f0a868'], sand: ['#c9a574', '#9d7c52'], wall: ['#6e5048', '#3e2c2c'], torch: true, stars: 0, light: 'rgba(255,170,110,.12)' },
    torch: { sky: ['#14122c', '#2d2250', '#6a3a4c'], sand: ['#b58f5f', '#8a6a42'], wall: ['#4a3430', '#241816'], torch: true, stars: 40, light: 'rgba(255,150,70,.14)' },
    moon:  { sky: ['#070b1c', '#14224a', '#2c3e6e'], sand: ['#a2a08a', '#767864'], wall: ['#3a4256', '#1a2030'], torch: true, stars: 90, light: 'rgba(150,190,255,.12)', moon: true },
    gold:  { sky: ['#2a1432', '#7a3a4a', '#e8a85a'], sand: ['#d9b46a', '#a8843e'], wall: ['#7a5a2e', '#3e2c14'], torch: true, stars: 20, light: 'rgba(255,214,120,.16)', gold: true },
  };

  class Arena {
    constructor(o) {
      this.theme = THEMES[o.theme] || THEMES.sand; this.city = o.city || { palette: {} }; this.crowdK = o.crowd === undefined ? 0.6 : o.crowd; this.groundY = 0; this.w = 0; this.h = 0; this.t = 0; this.static_ = null; this.seed_ = o.seed || 7; this.rng = AoB.makeRng(this.seed_);
      this.audience = []; this.cheer = 0; this.dust = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2, v: 0.01 + Math.random() * 0.03, ph: Math.random() * 6.28 }));
      this.banner = o.banner || null;
      if (AoB.Gfx) AoB.Gfx.track(this);                        // fundo guardado num canvas: repinta se o contexto gráfico cair
    }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr; this.groundY = h * 0.735; const c = this.static_ || doc.createElement('canvas'); this.static_ = c; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); this._paint(x, w, h);
      if (AoB.Gfx) AoB.Gfx.probe('arena', c, 2, 2);            // o céu no canto é sempre opaco
    }
    gfxReset() { if (this.static_ && this.w) { this.rng = AoB.makeRng(this.seed_ || 1); this.resize(this.w, this.h, this.dpr || 1); } }
    _paint(x, w, h) {
      const T = this.theme, hz = h * 0.5, gy = this.groundY, P = this.city.palette || {};
      let gr = x.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.6, T.sky[1]); gr.addColorStop(1, T.sky[2]); x.fillStyle = gr; x.fillRect(0, 0, w, hz + 4);
      const r = this.rng; for (let i = 0; i < T.stars; i++) { x.fillStyle = `rgba(255,255,240,${0.3 + r.next() * 0.6})`; x.fillRect(r.next() * w, r.next() * hz * 0.7, 1.4, 1.4); }
      if (T.moon) { const mx = w * 0.78, my = h * 0.16, mr = h * 0.055; const mg = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4); mg.addColorStop(0, 'rgba(220,235,255,.5)'); mg.addColorStop(1, 'rgba(220,235,255,0)'); x.fillStyle = mg; x.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8); x.fillStyle = '#e8f0ff'; x.beginPath(); x.arc(mx, my, mr, 0, 6.283); x.fill(); }
      if (T.gold) { const sx = w * 0.5, sy = hz * 0.95, sr = h * 0.07; const sg = x.createRadialGradient(sx, sy, sr * 0.3, sx, sy, sr * 5); sg.addColorStop(0, 'rgba(255,230,160,.85)'); sg.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = sg; x.fillRect(0, 0, w, hz); }
      // arquibancadas: três degraus de pedra com arcos escuros
      const wallTop = hz - h * 0.13, tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const y0 = wallTop + t * (gy - h * 0.1 - wallTop) / tiers, hh = (gy - h * 0.1 - wallTop) / tiers + 2, tg = x.createLinearGradient(0, y0, 0, y0 + hh);
        tg.addColorStop(0, T.wall[0]); tg.addColorStop(1, T.wall[1]); x.fillStyle = tg; x.fillRect(0, y0, w, hh);
        x.fillStyle = 'rgba(0,0,0,.35)'; const n = 14 + t * 2, aw = w / n; for (let i = 0; i < n; i++) { const ax = i * aw + aw * 0.2, bw = aw * 0.6; x.beginPath(); x.moveTo(ax, y0 + hh); x.lineTo(ax, y0 + hh * 0.5); x.arc(ax + bw / 2, y0 + hh * 0.5, bw / 2, Math.PI, 0); x.lineTo(ax + bw, y0 + hh); x.fill(); }
        x.fillStyle = 'rgba(255,230,180,.16)'; x.fillRect(0, y0, w, 2);
      }
      // plateia: posições fixas por semente (cada cabeça balança sozinha no desenho dinâmico)
      this.audience = []; const rows = 5, per = Math.round(34 * this.crowdK + 6), y0 = wallTop + 6, y1 = gy - h * 0.13, cols = ['#d6483f', '#e6bf5a', '#6dbb8a', '#5b8fd6', '#9a7bd0', '#f1e8d6', '#c98a5a', '#b9ab91'];
      for (let rI = 0; rI < rows; rI++) for (let i = 0; i < per; i++) { if (r.next() > this.crowdK + 0.25) continue; this.audience.push({ x: (i + r.next() * 0.8) / per * w, y: y0 + (rI + r.next() * 0.4) / rows * (y1 - y0), c: cols[Math.floor(r.next() * cols.length)], s: 3.4 + rI * 0.55, ph: r.next() * 6.28 }); }
      // bandeiras da cidade
      const ac = P.accent || '#d6483f'; for (let i = 0; i < 4; i++) { const bx = w * (0.12 + i * 0.26), by = wallTop - h * 0.02; x.fillStyle = '#1a120d'; x.fillRect(bx - 1.5, by - h * 0.08, 3, h * 0.2); x.fillStyle = ac; x.beginPath(); x.moveTo(bx + 1.5, by - h * 0.075); x.lineTo(bx + h * 0.075, by - h * 0.04); x.lineTo(bx + 1.5, by - h * 0.005); x.closePath(); x.fill(); }
      // muro da arena e areia
      const wl = x.createLinearGradient(0, gy - h * 0.1, 0, gy); wl.addColorStop(0, T.wall[0]); wl.addColorStop(1, T.wall[1]); x.fillStyle = wl; x.fillRect(0, gy - h * 0.1, w, h * 0.1);
      x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, gy - h * 0.1, w, 3); x.fillStyle = 'rgba(255,230,180,.22)'; x.fillRect(0, gy - h * 0.1 + 3, w, 2);
      const bw = w / 18; for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i * bw, gy - h * 0.1 + 6, 1.5, h * 0.1 - 6); }
      gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, T.sand[0]); gr.addColorStop(1, T.sand[1]); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.strokeStyle = 'rgba(80,55,30,.22)'; x.lineWidth = 1; for (let i = 0; i < 46; i++) { const yy = gy + 6 + r.next() * (h - gy - 8), xx = r.next() * w, ll = 20 + r.next() * 80; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + ll, yy + (r.next() - 0.5) * 3); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, gy - 4, w, 5);                    // sombra do muro na areia
      this._staticDone = true;
    }
    update(dt) { this.t += dt; this.cheer = Math.max(0, this.cheer - dt * 0.6); }
    /** Aplausos: a plateia salta mais por um tempo. */
    roar(k = 1) { this.cheer = Math.min(1.4, this.cheer + k); }
    draw(c, torchScale = 1) {
      if (!this.static_) return; c.drawImage(this.static_, 0, 0, this.w, this.h);
      // plateia (agrupada por cor para poucos fillStyle)
      const t = this.t, amp = 0.8 + this.cheer * 3.2, byColor = {};
      for (const a of this.audience) (byColor[a.c] = byColor[a.c] || []).push(a);
      for (const col in byColor) { c.fillStyle = col; c.beginPath(); for (const a of byColor[col]) { const yy = a.y - Math.abs(Math.sin(t * (2.4 + this.cheer * 2) + a.ph)) * amp * (a.s / 4); c.moveTo(a.x + a.s, yy); c.arc(a.x, yy, a.s, 0, 6.283); } c.fill(); }
      // corpos escuros por baixo das cabeças dão massa à plateia
      c.fillStyle = 'rgba(8,5,4,.38)'; c.fillRect(0, this.groundY - this.h * 0.205, this.w, this.h * 0.012);
      if (this.theme.torch) for (const tx of [this.w * 0.06, this.w * 0.94, this.w * 0.5]) this._torch(c, tx, this.groundY - this.h * 0.125, torchScale);
      // luz ambiente
      c.fillStyle = this.theme.light; c.fillRect(0, 0, this.w, this.h * 0.5);
      // poeira
      c.fillStyle = 'rgba(255,240,210,.22)'; for (const d of this.dust) { const x = ((d.x + t * d.v) % 1) * this.w, y = this.groundY - this.h * 0.4 + d.y * this.h * 0.4 + Math.sin(t * 0.8 + d.ph) * 6; c.fillRect(x, y, d.s, d.s); }
    }
    _torch(c, x, y, k) {
      const f = 0.85 + Math.sin(this.t * 13 + x) * 0.1 + Math.sin(this.t * 7.3 + x * 0.3) * 0.08;
      c.fillStyle = '#1a120d'; c.fillRect(x - 3, y, 6, this.h * 0.06);
      c.globalCompositeOperation = 'lighter'; const gr = c.createRadialGradient(x, y, 2, x, y, this.h * 0.22 * f); gr.addColorStop(0, 'rgba(255,190,90,.5)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gr; c.fillRect(x - this.h * 0.25, y - this.h * 0.25, this.h * 0.5, this.h * 0.5); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#ff9a3a'; c.beginPath(); c.moveTo(x - 6 * k, y + 2); c.quadraticCurveTo(x - 7 * k, y - 12 * f, x, y - 22 * f); c.quadraticCurveTo(x + 7 * k, y - 12 * f, x + 6 * k, y + 2); c.fill();
      c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(x - 3 * k, y + 1); c.quadraticCurveTo(x - 3.5 * k, y - 6 * f, x, y - 11 * f); c.quadraticCurveTo(x + 3.5 * k, y - 6 * f, x + 3 * k, y + 1); c.fill();
    }
  }
  R.Arena = Arena; R.ARENA_THEMES = THEMES;
})(typeof window !== 'undefined' ? window : globalThis);
