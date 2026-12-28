/* Luzes 2D da luta — clarões de golpe e feitiço, brilho das armas encantadas, tochas.
 *
 * Uma luz é um disco macio já pintado (um carimbo por cor), desenhado por cima com transparência comum. Por que não 'lighter' (soma):
 * dois clarões somados estouravam para amarelo puro e escondiam quem lutava. E por que não 'screen': o resultado é quase igual e
 * custa 4× mais sem placa de vídeo (24 discos: +5,4 ms contra +1,3 ms; medido em docs/GRAFICOS.md).
 * Cada luz sai em três passadas, para iluminar o LUGAR e não tapar o lutador:
 *   drawBack   — atrás dos lutadores: o clarão no cenário e a poça de luz na areia;
 *   (camada da noite: cede um pouco enquanto o clarão dura, em Arena.drawFront, senão ele brilharia dentro do escuro)
 *   drawFront  — por cima: só um miolo pequeno e fraco (o "bloom" escolhido a dedo: nada passa por um filtro de tela inteira).
 * Tochas e postes não passam por aqui: a luz deles não se mexe, então já vem pintada no cenário (Arena, _firePool).
 * Desempenho: as luzes são objetos fixos reaproveitados (nada é criado por quadro) e a soma das forças tem teto (BUDGET), então
 * uma luta cheia de feitiços custa e brilha no máximo tanto quanto MAX luzes. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp } = AoB;
  const MAX = 8, STEADY = 6, BUDGET = 1.4, SIZE = 96;

  // ---------- carimbos ----------
  const discs = new Map(); let shadowCv = null;
  AoB.bus.on('gfx-reset', () => { discs.clear(); shadowCv = null; });          // telas prontas perdidas com a placa de vídeo: pinta de novo
  /** '#ffd36b', 'rgb(1,2,3)', 'rgba(...)' ou '255,200,120' → '255,200,120' */
  const RGB = new Map();
  function rgbOf(col) {
    let v = RGB.get(col); if (v) return v; const s = String(col); let m;
    if (s[0] === '#') { const h = s.length === 4 ? s.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : s, n = parseInt(h.slice(1, 7), 16); v = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
    else if ((m = /(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s))) v = `${m[1]},${m[2]},${m[3]}`; else v = '255,240,210';
    if (RGB.size > 200) RGB.clear(); RGB.set(col, v); return v;
  }
  /** Disco de luz de uma cor: miolo claro e queda suave (cai como luz de verdade, não como um círculo chapado). */
  function disc(rgb) {
    let cv = discs.get(rgb); if (cv) return cv;
    cv = AoB.canvas(SIZE, SIZE); const x = cv.getContext('2d'), h = SIZE / 2, gr = x.createRadialGradient(h, h, 0, h, h, h);
    for (const [p, a] of [[0, 1], [0.1, 0.86], [0.25, 0.52], [0.45, 0.23], [0.7, 0.07], [1, 0]]) gr.addColorStop(p, `rgba(${rgb},${a})`);
    x.fillStyle = gr; x.fillRect(0, 0, SIZE, SIZE);
    if (discs.size >= 32) discs.delete(discs.keys().next().value); discs.set(rgb, cv); return cv;
  }
  /** Sombra projetada: escura e estreita nos pés (esquerda), alargando no tronco e sumindo na ponta. 128×32, pintada uma vez. */
  function castShadow() {
    if (shadowCv) return shadowCv; const cv = shadowCv = AoB.canvas(128, 32), x = cv.getContext('2d');
    for (let i = 0; i < 26; i++) {                         // elipses que se somam: a borda fica macia sem borrão por quadro
      const t = i / 25, cx = 14 + t * 88, ry = 6 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * 7.5, a = 0.13 * (1 - t * 0.86);
      const gr = x.createRadialGradient(cx, 16, 0, cx, 16, 20); gr.addColorStop(0, `rgba(8,5,3,${a})`); gr.addColorStop(1, 'rgba(8,5,3,0)');
      x.save(); x.translate(0, 16); x.scale(1, ry / 20); x.translate(0, -16); x.fillStyle = gr; x.fillRect(cx - 20, -4, 40, 40); x.restore();
    }
    return cv;
  }

  /** Bordas vermelhas da vida baixa: pintadas uma vez (antes, um degradê novo a cada quadro) e esticadas na tela. */
  let redCv = null; AoB.bus.on('gfx-reset', () => { redCv = null; });
  function redVignette() {
    if (redCv) return redCv; const W = 160, H = 90, cv = redCv = AoB.canvas(W, H), x = cv.getContext('2d'), gr = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9);
    gr.addColorStop(0, 'rgba(160,0,0,0)'); gr.addColorStop(1, 'rgba(160,0,0,1)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); return cv;
  }

  const blank = () => ({ x: 0, y: 0, r: 0, rgb: '', a: 0, life: 0, max: 0, on: false, p: 0 });
  class Lights {
    constructor() { this.l = Array.from({ length: MAX }, blank); this.s = Array.from({ length: STEADY }, blank); this.ns = 0; this.k = 1; this.amb = 1; }
    clear() { for (const q of this.l) q.on = false; this.ns = 0; }
    /** Clarão que nasce forte e some em `life` segundos. a = força 0..1. Cheio, troca o que está mais perto do fim. */
    flash(x, y, o = {}) {
      let q = null, worst = -1; for (const e of this.l) { if (!e.on) { q = e; break; } const k = e.life / e.max; if (k > worst) { worst = k; q = e; } }
      q.on = true; q.x = x; q.y = y; q.r = o.r || 60; q.rgb = rgbOf(o.color || '255,200,120'); q.a = o.a === undefined ? 0.62 : o.a; q.life = 0; q.max = o.life || 0.35; q.p = q.a; return q;
    }
    /** Luz que fica acesa (arma encantada, mãos de quem conjura): a cena repõe a lista a cada quadro. Não cria objetos. */
    begin() { this.ns = 0; }
    steady(x, y, r, rgb, a) { if (this.ns >= STEADY || a <= 0.01) return; const q = this.s[this.ns++]; q.on = true; q.x = x; q.y = y; q.r = r; q.rgb = rgb; q.p = a; q.life = 0; q.max = 1; }
    update(dt) { for (const q of this.l) if (q.on) { q.life += dt; if (q.life >= q.max) q.on = false; else { const u = 1 - q.life / q.max; q.p = q.a * u * Math.sqrt(u); } } }
    /** Teto do brilho: "menos flashes" corta pela metade; de dia a mesma luz aparece menos (o sol já ilumina). night = 0..1 */
    level(night) {
      let sum = 0; for (const q of this.l) if (q.on) sum += q.p;
      this.amb = 0.62 + 0.38 * night; this.k = (AoB.Settings.get('reduceFlash') ? 0.5 : 1) * this.amb * Math.min(1, BUDGET / Math.max(0.001, sum));
    }
    _grow(q) { return q.r * (0.8 + 0.35 * Math.min(1, q.life / q.max * 1.6)); }
    /** Atrás dos lutadores: o clarão no cenário e a poça de luz no chão (gy). */
    drawBack(c, gy) {
      const a0 = c.globalAlpha;
      for (const L of [this.l, this.s]) for (let i = 0, n = L === this.s ? this.ns : L.length; i < n; i++) {
        const q = L[i]; if (!q.on) continue; const r = this._grow(q) * 1.15, a = q.p * (L === this.s ? this.amb : this.k), cv = disc(q.rgb);
        if (a < 0.04) continue; c.globalAlpha = Math.min(0.85, a); c.drawImage(cv, q.x - r, q.y - r, r * 2, r * 2);
        const f = Math.max(0, 1 - Math.abs(gy - q.y) / (r * 2.2)); if (a * f > 0.05) { const w = r * 1.2, h = r * 0.26; c.globalAlpha = Math.min(0.8, a * f * 1.1); c.drawImage(cv, q.x - w, gy + 4 - h, w * 2, h * 2); }
      }
      c.globalAlpha = a0;
    }
    /** Por cima: só o miolo, pequeno e fraco. Quem está na luz continua legível. */
    drawFront(c) {
      const a0 = c.globalAlpha;
      for (const q of this.l) { if (!q.on) continue; const a = q.p * this.k * 0.42, r = this._grow(q) * 0.5; if (a < 0.03) continue; c.globalAlpha = a; c.drawImage(disc(q.rgb), q.x - r, q.y - r, r * 2, r * 2); }
      c.globalAlpha = a0;
    }
    /** Força do clarão mais forte agora (0..1), já com o teto: a camada da noite cede por ela. */
    peak() { let m = 0; for (const q of this.l) if (q.on && q.p > m) m = q.p; return m * this.k; }
    /** Luz que chega num ponto vinda dos clarões: soma em out { dx (−1..1, para onde a sombra vai), a (força), rgb da mais forte }. */
    at(x, y, out) {
      let best = 0.05; out.fx = 0; out.fa = 0; out.rgb = null;
      for (const q of this.l) { if (!q.on) continue; const dx = x - q.x, d = Math.hypot(dx, y - q.y), rr = q.r * 3.2; if (d > rr) continue; const f = q.p * this.k * (1 - d / rr); out.fx += clamp(dx / 60, -1, 1) * f; out.fa += f; if (f > best) { best = f; out.rgb = q.rgb; } }
      return out;
    }
  }
  R.Lights = Lights; R.lightDisc = disc; R.rgbOf = rgbOf; R.castShadow = castShadow; R.redVignette = redVignette;
})(typeof window !== 'undefined' ? window : globalThis);
