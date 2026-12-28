/* Céu, luz e clima — o mesmo para a praça e para a arena: a hora e o tempo que o jogo guarda (state.world.time/weather) valem
 * em todo lugar. Se é noite chuvosa na praça, a luta que começa ali também é. Três peças:
 *  - Sky.light(hora): quanto é dia, noite, entardecer e madrugada (curvas suaves, nunca um corte seco).
 *  - Weather: nuvens que andam, chuva em duas camadas com respingos no chão, relâmpago, poeira e folhas no vento, neblina.
 *  - Darkness: a noite como uma camada só, com buracos de luz recortados por tochas, postes e janelas ("a escuridão cortada
 *    pela luz") em vez de um véu escuro por cima de tudo. Pintada em baixa resolução: a borda da luz fica macia de graça.
 * Desempenho: nada aloca por quadro; nuvens e luzes são carimbos prontos; a chuva é um único traço com todas as gotas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp, lerp } = AoB, doc = g.document;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + [0, 1, 2].map(i => Math.round(lerp(A[i], B[i], t)).toString(16).padStart(2, '0')).join(''); };

  const Sky = R.Sky = {
    smooth, mix,
    /** dia 0..1, noite = 1 - dia, entardecer e madrugada como picos em volta das 18h40 e 6h20. */
    light(t) {
      const day = smooth(5.5, 7.5, t) * (1 - smooth(17.6, 20.2, t));
      const dusk = clamp(1 - Math.abs(t - 18.7) / 1.6, 0, 1), dawn = clamp(1 - Math.abs(t - 6.4) / 1.1, 0, 1);
      return { day, night: 1 - day, dusk: Math.max(dusk, dawn * 0.6), dawn };
    },
    /** Cores do céu (topo, meio, horizonte) para a hora e o tempo, partindo da paleta da cidade. */
    colors(pal, t, weather) {
      const L = Sky.light(t), cloudy = weather === 'cloud' || weather === 'rain', grey = weather === 'rain' ? '#5d6570' : '#8a919b';
      const night = pal.night || '#141a2e';
      const tone = (col, k) => { let c = mix(col, night, L.night * k); if (cloudy) c = mix(c, mix(grey, night, L.night * 0.85), weather === 'rain' ? 0.62 : 0.45); return c; };
      const low = L.dusk > 0.2 && !cloudy ? mix(pal.skyLow, L.dawn > L.dusk * 0.9 ? '#ffb38a' : '#ff7a3e', L.dusk * 0.55) : pal.skyLow;
      const mid = L.dusk > 0.2 && !cloudy ? mix(pal.skyMid, '#c4607a', L.dusk * 0.35) : pal.skyMid;
      return [tone(pal.skyTop, 0.88), tone(mid, 0.9), tone(low, 0.86)];
    },
  };

  // ---------- carimbos prontos ----------
  const canvas = (w, h) => AoB.canvas(w, h);          // na memória comum: sobrevive a uma queda da placa de vídeo (ver AoB.canvas)
  const cpu = cv => cv.getContext('2d');               // AoB.canvas já cria o contexto na memória comum
  /** Disco macio (luz/buraco na escuridão): branco no centro, transparente na borda. */
  function softDisc(size = 128) { const s = canvas(size, size), x = cpu(s), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, size, size); return s; }
  /** Nuvem: bolhas sobrepostas com a base achatada, pintada na cor pedida (refeita só quando a hora/tempo muda). */
  // a nuvem maior sobe até ~19 un. acima do topo de 130: com a tela de 130 ela saía com o alto cortado reto (visto nas fotos da estrada).
  // A tela agora tem CLOUD_PAD a mais em cima; os rolos continuam medidos de baixo, então a forma e o lugar de cada nuvem não mudam.
  const CLOUD_PAD = 40;
  function cloudSprite(seed, col, shade) {
    const r = AoB.makeRng(seed), W = 360, H = 130 + CLOUD_PAD, s = canvas(W, H), x = s.getContext('2d');
    const puffs = []; const n = 7 + Math.floor(r.next() * 4);
    for (let i = 0; i < n; i++) { const px = 50 + (i / (n - 1)) * (W - 100) + (r.next() - 0.5) * 30, rad = 26 + Math.sin(i / (n - 1) * Math.PI) * 30 + r.next() * 14; puffs.push([px, H - 30 - rad * 0.55 - r.next() * 10, rad]); }
    x.fillStyle = shade; for (const [px, py, rad] of puffs) { x.beginPath(); x.arc(px, py + rad * 0.18, rad, 0, 6.283); x.fill(); }
    x.fillStyle = col; for (const [px, py, rad] of puffs) { x.beginPath(); x.arc(px - rad * 0.06, py - rad * 0.06, rad * 0.9, 0, 6.283); x.fill(); }
    // base achatada, como nuvem vista de lado, mas ondulada: reta de régua, a nuvem grande de chuva parecia um corte na tela
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(0, H - 22);
    for (let px = 0; px < W;) { const bw = 34 + r.next() * 30; x.quadraticCurveTo(px + bw / 2, H - 12 + r.next() * 14, px + bw, H - 22 - r.next() * 6); px += bw; }
    x.lineTo(W + 70, H + 9); x.lineTo(0, H + 9); x.closePath(); x.fill();
    return s;
  }
  /** Faixa de neblina que se repete (manchas largas e baixas). */
  function fogStrip(col) {
    const W = 512, H = 90, s = canvas(W, H), x = s.getContext('2d'), r = AoB.makeRng(41);
    for (let i = 0; i < 26; i++) { const cx = r.next() * W, cy = H * (0.45 + r.next() * 0.35), rw = 60 + r.next() * 110, rh = 18 + r.next() * 22;
      for (const off of [-W, 0, W]) { const gr = x.createRadialGradient(cx + off, cy, 0, cx + off, cy, rw); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.save(); x.translate(cx + off, cy); x.scale(1, rh / rw); x.translate(-(cx + off), -cy); x.beginPath(); x.arc(cx + off, cy, rw, 0, 6.283); x.fill(); x.restore(); } }
    return s;
  }

  // ---------- clima ----------
  class Weather {
    /** o: { weather, time, seed, pal, onThunder(delayS, power) } */
    constructor(o) {
      this.seed = o.seed || 1; this.pal = o.pal || {}; this.onThunder = o.onThunder || null; this.t = 0; this.flash = 0; this._flashQ = [];
      const r = AoB.makeRng(this.seed);
      this.drops = Array.from({ length: 150 }, (_, i) => ({ x: r.next(), y: r.next(), v: 0.85 + r.next() * 0.5, far: i % 3 === 0 }));
      this.splash = Array.from({ length: 26 }, () => ({ x: r.next(), t: r.next(), z: r.next() }));
      this.dust = Array.from({ length: 34 }, () => ({ x: r.next(), y: r.next(), v: 0.5 + r.next() * 0.9, l: 0.4 + r.next(), ph: r.next() * 6.28 }));
      this.leaves = Array.from({ length: 12 }, () => ({ x: r.next(), y: 0.25 + r.next() * 0.6, v: 0.06 + r.next() * 0.07, ph: r.next() * 6.28 }));
      this.clouds = Array.from({ length: 9 }, (_, i) => ({ x: r.next(), y: r.next(), s: 0.55 + r.next() * 0.7, v: 0.004 + r.next() * 0.006, k: i % 3 }));
      this.nextBolt = 4 + r.next() * 8; this.boltX = 0.5; this.bolt = 0;
      this.set(o.time === undefined ? 12 : o.time, o.weather || 'clear');
    }
    gfxReset() { this._sprites = null; this.set(this.time, this.weather, true); }
    set(time, weather, force) {
      if (!force && time === this.time && weather === this.weather) return;
      const phaseChanged = !this._sprites || Math.abs((this._lt || 0) - time) > 0.75 || weather !== this.weather;
      this.time = time; this.weather = weather; this.L = Sky.light(time);
      if (phaseChanged) {                                    // nuvens repintadas na cor da hora (não por quadro)
        this._lt = time; const L = this.L, rain = weather === 'rain';
        let col = mix('#f7f4ee', '#3d4458', L.night * 0.9); if (L.dusk > 0.25 && !rain) col = mix(col, '#ffb08a', L.dusk * 0.5); if (rain) col = mix(col, '#6d7480', 0.55);
        const shade = mix(col, rain ? '#2c323c' : '#5b6378', rain ? 0.55 : 0.32);
        this._sprites = { clouds: [0, 1, 2].map(i => cloudSprite(this.seed * 7 + i, col, shade)), fog: fogStrip(L.night > 0.5 ? 'rgba(150,160,190,.55)' : 'rgba(235,232,226,.6)'), disc: this._sprites ? this._sprites.disc : softDisc() };
      }
    }
    get cloudCount() { return { clear: this.L.day > 0.4 ? 2 : 0, cloud: 7, rain: 9, wind: 4 }[this.weather] || 0; }
    get fog() { return Math.max(this.L.dawn * 0.85, this.weather === 'rain' ? 0.35 : 0, this.weather === 'cloud' ? 0.15 : 0); }
    update(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt * 3.2); this.bolt = Math.max(0, this.bolt - dt * 4);
      for (let i = this._flashQ.length - 1; i >= 0; i--) { const q = this._flashQ[i]; q.d -= dt; if (q.d <= 0) { this.flash = Math.max(this.flash, q.a); this._flashQ.splice(i, 1); } }
      if (this.weather === 'rain') {
        this.nextBolt -= dt;
        if (this.nextBolt <= 0) {
          const rr = AoB.cosmetic; this.nextBolt = rr.float(9, 20); this.boltX = rr.float(0.1, 0.9); this.bolt = 1; this._boltSeed = rr.int(1, 1e6);
          const pw = rr.float(0.55, 1); this.flash = pw; this._flashQ.push({ d: 0.11, a: pw * 0.7 }, { d: 0.24, a: pw * 0.45 });   // dois piscos, como relâmpago de verdade
          if (this.onThunder) this.onThunder(rr.float(0.5, 1.6), pw);
        }
      }
    }
    /** Nuvens (e relâmpago no céu) — logo depois do céu, antes de prédios e arquibancadas. */
    drawSky(c, w, h, horizon, k) {
      const n = this.cloudCount, S = this._sprites; if (!S) return;
      const wind = this.weather === 'wind' ? 4 : 1;
      for (let i = 0; i < n; i++) {
        const cl = this.clouds[i], img = S.clouds[cl.k], cw = 360 * cl.s * k * (this.weather === 'rain' ? 1.5 : 1.15), ch0 = 130 * cl.s * k * (this.weather === 'rain' ? 1.3 : 1.1), ch = ch0 * (130 + CLOUD_PAD) / 130;
        const x = (((cl.x + this.t * cl.v * wind) % 1.3) - 0.15) * w, y = horizon * (0.05 + cl.y * 0.55) - ch0 * 0.4 - (ch - ch0);
        c.globalAlpha = this.weather === 'clear' ? 0.55 : 0.92; c.drawImage(img, x - cw / 2, y, cw, ch);
      }
      c.globalAlpha = 1;
      if (this.bolt > 0) this._drawBolt(c, w, horizon);
    }
    _drawBolt(c, w, horizon) {
      const r = AoB.makeRng(this._boltSeed || 1); let x = this.boltX * w, y = 0;
      c.strokeStyle = `rgba(235,240,255,${this.bolt.toFixed(3)})`; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y);
      while (y < horizon * 0.92) { y += 10 + r.next() * 18; x += (r.next() - 0.5) * 26; c.lineTo(x, y); }
      c.stroke(); c.lineWidth = 1;
    }
    /** Neblina baixa (madrugada, chuva): em cima do chão, atrás dos personagens da frente. */
    drawFog(c, w, h, groundY, k, camX = 0) {
      const a = this.fog; if (a < 0.03 || !this._sprites) return;
      const img = this._sprites.fog, tw = 512 * k * 1.6, th = 90 * k * 1.6;
      c.globalAlpha = a * 0.75; let x0 = ((-(camX * 0.6 + this.t * 14) * k) % tw + tw) % tw - tw;
      for (let x = x0; x < w; x += tw) c.drawImage(img, x, groundY - th * 0.72, tw, th);
      c.globalAlpha = 1;
    }
    /** Chuva, respingos, poeira, folhas e o clarão do relâmpago — por cima de tudo, em espaço de tela. */
    drawFront(c, w, h, groundY, k) {
      const t = this.t, L = this.L;
      if (this.weather === 'rain') {
        // duas camadas: a de longe mais fina e lenta, a de perto mais grossa e inclinada
        const near = L.night > 0.5 ? 'rgba(170,190,220,.42)' : 'rgba(205,218,236,.5)', far = L.night > 0.5 ? 'rgba(150,170,205,.22)' : 'rgba(200,212,230,.28)';
        for (const layer of [true, false]) {
          c.strokeStyle = layer ? far : near; c.lineWidth = Math.max(1, k * (layer ? 0.8 : 1.3)); c.beginPath();
          const len = (layer ? 11 : 20) * k, sp = layer ? 1.1 : 1.75, slant = layer ? 3 : 6;
          for (const d of this.drops) { if (d.far !== layer) continue; const x = ((d.x * (w + 80) + t * 90 * d.v) % (w + 80)) - 40, y = ((d.y + t * sp * d.v) % 1.08) * h - 0.04 * h; c.moveTo(x, y); c.lineTo(x - slant * k, y + len); }
          c.stroke();
        }
        // respingos na linha do chão: anéis curtos que abrem e somem
        c.strokeStyle = L.night > 0.5 ? 'rgba(170,190,220,.45)' : 'rgba(220,230,240,.55)'; c.lineWidth = Math.max(1, k * 0.9); c.beginPath();
        for (const s of this.splash) { const ph = (s.t + t * 2.2) % 1, x = ((s.x + Math.floor(s.t + t * 2.2) * 0.37) % 1) * w, y = groundY + (8 + s.z * (h - groundY - 12)) , rr = (2 + ph * 9) * k * (0.6 + s.z * 0.6); if (ph > 0.6) continue; c.moveTo(x - rr, y); c.quadraticCurveTo(x, y - rr * 0.9, x + rr, y); }
        c.stroke();
      } else if (this.weather === 'wind') {
        // areia correndo rente ao chão + folhas soltas no ar
        c.strokeStyle = L.night > 0.5 ? 'rgba(150,140,125,.35)' : 'rgba(205,175,120,.45)'; c.lineWidth = Math.max(1, k); c.beginPath();
        for (const d of this.dust) { const x = ((d.x + t * d.v * 0.55) % 1.2) * w - w * 0.1, y = groundY - 30 * k + d.y * (h - groundY + 20 * k) + Math.sin(t * 3 + d.ph) * 3 * k, l = (26 + 40 * d.l) * k; c.moveTo(x, y); c.lineTo(x + l, y - l * 0.04); }
        c.stroke();
        c.fillStyle = L.night > 0.5 ? 'rgba(140,130,110,.6)' : 'rgba(150,118,64,.7)';
        for (const d of this.leaves) { const x = ((d.x + t * d.v) % 1.1) * w - w * 0.05, y = d.y * h + Math.sin(t * 2 + d.ph) * 16 * k, a = t * 3 + d.ph, ca = Math.cos(a) * 4 * k, sa = Math.sin(a) * 4 * k;
          c.beginPath(); c.moveTo(x - ca, y - sa); c.lineTo(x - sa * 0.4, y + ca * 0.4); c.lineTo(x + ca, y + sa); c.lineTo(x + sa * 0.4, y - ca * 0.4); c.fill(); }
      }
      if (this.flash > 0.01) { c.fillStyle = `rgba(225,232,255,${(this.flash * 0.42).toFixed(3)})`; c.fillRect(0, 0, w, h); }
    }
  }
  R.Weather = Weather;

  // ---------- escuridão com luzes recortadas ----------
  // Uma tela pequena (40% do tamanho) com a cor da noite, buracos macios onde há luz e um tom quente perto do fogo, enviada à tela
  // com UM desenho. Medido num celular simulado: desenhar essa camada PARADA custa quase nada, mas cada vez que ela MUDA o envio
  // custa ~6 ms. Por isso:
  //  - as luzes de um quadro viram uma assinatura (posições arredondadas em 3 px, força em 1/32) e a camada só é refeita quando
  //    a assinatura muda, no máximo a cada minMs;
  //  - com { scroll: true } (praça) a camada fica presa ao MUNDO, mais larga que a tela, e a câmera só a desliza: andar não a
  //    refaz; ela só é refeita quando a câmera sai da folga (a cada ~1/4 de tela andada);
  //  - a vinheta é outra imagem, parada, pintada uma vez por tamanho de tela.
  class Darkness {
    constructor(o = {}) { this.s = 0.4; this.w = 0; this.h = 0; this.ops = []; this.minMs = o.minMs === undefined ? 45 : o.minMs; this.scrollable = !!o.scroll; this._mk(); }
    _mk() { this.cv = canvas(4, 4); this.x = cpu(this.cv); this.disc = softDisc(); this.warmDisc = tintDisc('255,150,60'); this.vig = null; this.sig = NaN; this.at = -1e9; this.scroll0 = NaN; }
    gfxReset() { this._mk(); this.w = 0; }
    /** Começa um quadro: cor e opacidade da noite, vinheta 0..1 e (com scroll) a posição da câmera em px de tela.
     *  Depois hole()/rect() para cada luz, em coordenadas de tela do quadro atual, e draw() no fim. */
    begin(w, h, color, alpha, vignette = 0, scroll = 0) {
      if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.M = this.scrollable ? Math.round(w * 0.35) : 0; this.cv.width = Math.max(1, Math.ceil((w + 2 * this.M) * this.s)); this.cv.height = Math.max(1, Math.ceil(h * this.s)); this.vig = null; this.sig = NaN; this.scroll0 = NaN; }
      this.ops.length = 0; this.color = color; this.alpha = alpha > 0.01 ? alpha : 0; this.vigA = vignette > 0.01 ? vignette : 0; this.scroll = scroll;
      this.on = this.alpha > 0 || this.vigA > 0; return this.on;
    }
    /** Buraco de luz (raio em px, força 0..1). warm > 0 pinta um tom de fogo por cima (tochas, lampiões). */
    hole(sx, sy, r, power = 1, warm = 0) { if (this.on && r > 0 && this.alpha > 0) this.ops.push(1, sx, sy, r, 0, power, warm); }
    /** Faixa clareada (ex.: a pista do combate, que é informação de jogo e nunca pode sumir no escuro). */
    rect(x0, y0, w, h, power = 1) { if (this.on && this.alpha > 0) this.ops.push(2, x0, y0, w, h, power, 0); }
    /** Faixa clara que atravessa a tela e se desfaz em cima e embaixo (a borda reta aparecia na areia como um corte). */
    band(y0, h, power = 1) { if (this.on && this.alpha > 0) this.ops.push(3, 0, y0, this.w, h, power, 0); }
    // cada operação ocupa 7 números: [tipo, a, b, c, d, força, quente] (buraco: a,b = centro, c = raio; faixa: a,b,c,d = retângulo)
    _signature(off) {
      let h = (Math.round(this.alpha * 64) * 131) | 0; for (let i = 0; i < this.color.length; i++) h = (h * 31 + this.color.charCodeAt(i)) | 0;
      const o = this.ops; for (let i = 0; i < o.length; i += 7) { h = (h * 31 + o[i]) | 0; h = (h * 31 + Math.round((o[i + 1] + off) / 3)) | 0; for (let j = 2; j <= 4; j++) h = (h * 31 + Math.round(o[i + j] / 3)) | 0; h = (h * 31 + Math.round(o[i + 5] * 32)) | 0; h = (h * 31 + Math.round(o[i + 6] * 32)) | 0; }
      return h;
    }
    _render(off) {
      const x = this.x, W = this.w + 2 * this.M, h = this.h, o = this.ops;
      x.setTransform(this.s, 0, 0, this.s, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, h);
      x.fillStyle = this.color; x.globalAlpha = this.alpha; x.fillRect(0, 0, W, h);
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
      for (let i = 0; i < o.length; i += 7) { x.globalAlpha = clamp(o[i + 5], 0, 1); if (o[i] === 1) { const r = o[i + 3]; x.drawImage(this.disc, o[i + 1] + off - r, o[i + 2] - r, r * 2, r * 2); } else if (o[i] === 3) { const e = o[i + 4]; x.drawImage(bandSprite(), 0, o[i + 2] - e, W, e * 3.4); } else x.fillRect(o[i + 1] + off, o[i + 2], o[i + 3], o[i + 4]); }
      x.globalCompositeOperation = 'source-over';
      for (let i = 0; i < o.length; i += 7) if (o[i] === 1 && o[i + 6] > 0) { const r = o[i + 3] * 0.8; x.globalAlpha = clamp(o[i + 6], 0, 1); x.drawImage(this.warmDisc, o[i + 1] + off - r, o[i + 2] - r, r * 2, r * 2); }
      x.globalAlpha = 1;
    }
    draw(c) {
      if (!this.on) return;
      const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
      if (this.alpha) {
        let force = this.sig !== this.sig;
        if (this.scrollable && (this.scroll0 !== this.scroll0 || Math.abs(this.scroll - this.scroll0) > this.M * 0.8)) { this.scroll0 = this.scroll; force = true; }
        if (!this.scrollable) this.scroll0 = 0;
        const off = this.scroll - this.scroll0 + this.M, sig = this._signature(off), now = performance.now();
        if (force || (sig !== this.sig && now - this.at >= this.minMs)) { this._render(off); this.sig = sig; this.at = now; }
        c.drawImage(this.cv, -this.M + (this.scroll0 - this.scroll), 0, this.w + 2 * this.M, this.h);
      }
      if (this.vigA) { if (!this.vig) this.vig = vigSprite(Math.ceil(this.w * this.s), Math.ceil(this.h * this.s)); const ga = c.globalAlpha; c.globalAlpha = this.vigA; c.drawImage(this.vig, 0, 0, this.w, this.h); c.globalAlpha = ga; }
      c.imageSmoothingEnabled = sm;
    }
  }
  function tintDisc(rgbS) { const s = canvas(64, 64), x = cpu(s), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${rgbS},.55)`); gr.addColorStop(1, `rgba(${rgbS},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return s; }
  /** Vinheta pronta no tamanho exato da tela pequena (pintada uma vez por tamanho de tela, nunca por quadro). */
  function vigSprite(W, H) { const s = canvas(W, H), x = cpu(s), gr = x.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); return s; }
  let bandCv = null; const bandSprite = () => { if (!bandCv) { bandCv = canvas(4, 68); const x = cpu(bandCv), gr = x.createLinearGradient(0, 0, 0, 68); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.29, '#000'); gr.addColorStop(0.59, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 68); } return bandCv; };
  AoB.bus.on('gfx-reset', () => { bandCv = null; });
  R.Darkness = Darkness;

  /* Luz que é do fundo (janela acesa) é pintada depois da camada da noite, para brilhar, mas continua ATRÁS de quem está na
     frente: sem isto a janela aparecia por cima do corpo de quem passava. Só a luz que encosta numa figura passa pelas telas à
     parte (pinta a luz, recorta as figuras, carimba na cena); as outras vão direto, sem custo. As telas à parte têm o tamanho
     da luz, não o da janela do navegador. */
  class Behind {
    constructor() { this.figs = []; this.n = 0; this.gfxReset(); }
    gfxReset() { this.lay = canvas(2, 2); this.cut = canvas(2, 2); }
    /** Começo do quadro: ox e k levam o mundo à tela da cena (px = ox + x*k); c está na matriz da tela; alpha é o do quadro. */
    begin(c, ox, k, alpha) { this.n = 0; this.m = c.getTransform(); this.ox = ox; this.k = k; this.alpha = alpha; }
    /** Quem está na frente: a caixa no mundo e um objeto com draw(ctx, alpha). scenery: poste ou enfeite (parado), não gente. */
    add(x0, y0, x1, y1, who, scenery) { const f = this.figs[this.n] || (this.figs[this.n] = {}); this.n++; f.x0 = x0; f.y0 = y0; f.x1 = x1; f.y1 = y1; f.who = who; f.scenery = !!scenery; }
    _hits(f, x0, y0, x1, y1, people) { return !(people && f.scenery) && f.x0 < x1 && f.x1 > x0 && f.y0 < y1 && f.y1 > y0; }
    covers(x0, y0, x1, y1, people) { for (let i = 0; i < this.n; i++) if (this._hits(this.figs[i], x0, y0, x1, y1, people)) return true; return false; }
    /** Pinta a luz (caixa no mundo) por trás das figuras. fn(ctx, arg) pinta na matriz atual de c. people: só a gente encobre
     *  (lanterna pendurada num enfeite não pode sumir atrás do próprio enfeite). */
    paint(c, x0, y0, x1, y1, fn, arg, people) {
      if (!this.covers(x0, y0, x1, y1, people)) { fn(c, arg); return; }
      const m = this.m, ox = this.ox, k = this.k, cv = c.canvas;
      const rx = Math.max(0, Math.floor(m.a * (ox + x0 * k) + m.e) - 1), ry = Math.max(0, Math.floor(m.d * y0 * k + m.f) - 1);
      const rw = Math.min(cv.width, Math.ceil(m.a * (ox + x1 * k) + m.e) + 1) - rx, rh = Math.min(cv.height, Math.ceil(m.d * y1 * k + m.f) + 1) - ry;
      if (rw <= 0 || rh <= 0) return;
      for (const s of [this.lay, this.cut]) if (s.width < rw || s.height < rh) { s.width = Math.max(s.width, rw); s.height = Math.max(s.height, rh); }
      const q = cpu(this.cut);
      q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, rw, rh);
      for (let i = 0; i < this.n; i++) {
        const f = this.figs[i]; if (!this._hits(f, x0, y0, x1, y1, people)) continue;
        q.save(); q.setTransform(m.a, m.b, m.c, m.d, m.e - rx, m.f - ry); q.translate(ox, 0); q.scale(k, k); f.who.draw(q, this.alpha); q.restore();
      }
      const l = cpu(this.lay), t = c.getTransform();
      l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, rw, rh);
      l.save(); l.setTransform(t.a, t.b, t.c, t.d, t.e - rx, t.f - ry); fn(l, arg); l.restore();
      l.globalCompositeOperation = 'destination-out'; l.drawImage(this.cut, 0, 0, rw, rh, 0, 0, rw, rh); l.globalCompositeOperation = 'source-over';
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(this.lay, 0, 0, rw, rh, rx, ry, rw, rh); c.restore();     // o modo de soma (brilho) de c continua valendo
    }
  }
  R.Behind = Behind;
})(typeof window !== 'undefined' ? window : globalThis);
