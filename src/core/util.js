/* Arena of Blades — núcleo: utilidades.
 * Roda no navegador (window) e no Node (globalThis) — o motor de combate e os testes usam o mesmo código. */
(function (g) {
  'use strict';
  const AoB = g.AoB = g.AoB || {};
  AoB.VERSION = '2.0.0';
  // Carimbo dos arquivos (tools/stamp.py grava em index.html a cada envio): o GitHub Pages guarda arquivos por ~10 min, e sem isto
  // um jogador podia receber o index novo com scripts ou artes da versão anterior (partes que não se encaixam).
  AoB.BUILD = g.AOB_V || '';
  AoB.v = u => (AoB.BUILD ? u + (u.indexOf('?') >= 0 ? '&' : '?') + 'v=' + AoB.BUILD : u);
  /** Canvas para guardar uma pintura (corpo do lutador, fundo da arena, prédios, céu...), na memória COMUM do computador.
   *  Por quê: um canvas comum pode ficar na memória da placa de vídeo, e quando ela reinicia (computador volta da suspensão,
   *  driver reinicia, falta memória de vídeo) o conteúdo some sem aviso. Nos prints do usuário só sobrava o que é desenhado
   *  direto de imagens (cabelo, arma, escudo, cinto) — imagens ficam na memória comum e o navegador as reenvia sozinho.
   *  willReadFrequently pede exatamente isso: o navegador mantém o canvas na memória comum, e a pintura pronta é enviada à placa
   *  uma vez e reaproveitada, como uma imagem. O contexto é criado aqui, na hora: o primeiro getContext decide onde o canvas mora. */
  /** Registra uma página do guia mesmo antes de src/ui/guide.js carregar (a fila é esvaziada lá). */
  AoB.guidePage = p => { if (AoB.Guide) AoB.Guide.page(p); else (AoB._guideQ = AoB._guideQ || []).push(p); };
  AoB.canvas = (w, h) => {
    const c = g.document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w || 1)); c.height = Math.max(1, Math.ceil(h || 1));
    c.getContext('2d', { willReadFrequently: true }); return c;
  };
  // Ladrilhos lado a lado sem emenda (img a partir da linha sy; px = pixels do aparelho por unidade do desenho). Em posição
  // quebrada cada vizinho cobria só parte do pixel da divisa e o céu vazava numa linha fina, pior no celular. A borda vai para
  // o pixel inteiro e o carimbo opaco avança 1 pixel no vizinho (cobre também a tela tremendo); meio transparente não avança,
  // que marcaria uma faixa.
  AoB.stampRow = (c, img, sy, x0, end, tw, dy, dh, px) => {
    const over = c.globalAlpha >= 1 ? 1 / px : 0, sw = img.width, sh = img.height - sy;
    for (let i = 0, x = x0; x < end; x = x0 + ++i * tw) {
      const a = Math.round(x * px) / px;
      c.drawImage(img, 0, sy, sw, sh, a, dy, Math.round((x0 + (i + 1) * tw) * px) / px - a + over, dh);
    }
  };
  // ---------- jogos de tempo (bicos, armadilha, roubo, forja) ----------
  // Quem aperta reage ao que VIA: o quadro calculado agora só aparece na tela no quadro seguinte, e o toque do celular ainda leva
  // alguns milissegundos para chegar. Por isso vale qualquer posição que esteve na tela nos PRESS_LAG ms antes do aperto.
  AoB.PRESS_LAG = 30;
  AoB.trail = (lag = AoB.PRESS_LAG) => {
    const h = [];                                   // [instante do quadro, posição], do mais antigo ao mais novo
    return {
      push(t, x) { h.push([t, x]); while (h.length > 2 && h[1][0] < t - 500) h.shift(); },
      clear() { h.length = 0; },
      /** Posições na tela entre ts − lag e ts, a mais nova primeiro. */
      seen(ts) {
        const out = [];
        for (let i = h.length - 1; i >= 0; i--) { if (h[i][0] > ts) continue; out.push(h[i][1]); if (h[i][0] <= ts - lag) break; }
        return out;
      },
    };
  };
  AoB.SAVE_VERSION = 6;          // 2: ligas por cidade (Game.migrateLeagues, src/game/progression.js); 3: covis trancados (Game.migrateUnlocks, src/game/unlocks.js); 4: árvore própria do Morto-Vivo (Game.migrateCova, src/game/sublineages.js); 5: árvore nova da Vigília (Game.migrateVigil, src/game/lineage.js); 6: o Juramento vira caminho de locomoção (Game.migrateJur, src/game/juramento.js)

  // ---------- matemática ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  // Aproximação exponencial independente de FPS (seção 1 e 11 da régua de qualidade).
  const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInCubic = t => t * t * t;
  const easeInOutQuad = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const wrap = (v, m) => ((v % m) + m) % m;
  const sign = v => (v < 0 ? -1 : v > 0 ? 1 : 0);
  const round1 = v => Math.round(v * 10) / 10;

  // ---------- aleatoriedade semeada (mulberry32) ----------
  // Toda escolha de jogo usa um gerador semeado passado a quem precisa; o gerador cosmético é separado
  // pra mudar um efeito nunca mudar o que cai (seção 11).
  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    const next = () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rng = {
      next,
      float: (a = 0, b = 1) => a + (b - a) * next(),
      int: (a, b) => a + Math.floor(next() * (b - a + 1)),
      pct: p => next() * 100 < p,        // p em porcentagem (0–100)
      chance: p => next() < p,           // p em fração (0–1)
      pick: arr => arr[Math.floor(next() * arr.length)],
      weighted(items, weightOf) {
        let total = 0; for (const it of items) total += weightOf(it);
        let r = next() * total;
        for (const it of items) { r -= weightOf(it); if (r <= 0) return it; }
        return items[items.length - 1];
      },
      shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      get state() { return s >>> 0; },
      set state(v) { s = (v >>> 0) || 1; },
    };
    return rng;
  }
  function hashStr(str) { // FNV-1a 32 bits
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  // ---------- cor: hex ⇄ matiz/saturação/luz ----------
  // O seletor de pele livre da criação trabalha em HSL (é como as pessoas pensam cor: tom, força, claro/escuro) e o jogo guarda
  // hex (o save só aceita #rrggbb). h em graus 0..360, s e l em 0..100.
  function hsl2hex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12, v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  }
  function hex2hsl(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return { h: 0, s: 0, l: 50 };
    const n = parseInt(m[1], 16), r = (n >> 16 & 255) / 255, gg = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((gg - b) / d) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4; h *= 60; if (h < 0) h += 360; }
    return { h, s: s * 100, l: l * 100 };
  }
  AoB.hsl2hex = hsl2hex; AoB.hex2hsl = hex2hsl;
  // Conteúdo diário: semente vem do dia do mundo (nunca do relógio local), igual em qualquer recarga.
  const dailyRng = (worldSeed, day, salt) => makeRng(hashStr(`${worldSeed}|${day}|${salt}`));
  AoB.cosmetic = makeRng((Date.now() ^ 0x9e3779b9) >>> 0); // brilhos, partículas, jitter de som

  // ---------- armazenamento tolerante a falhas (seção 12) ----------
  const Storage = {
    ok: true,
    _mem: {},
    get(k) {
      try { const v = g.localStorage.getItem(k); return v; }
      catch (e) { this.ok = false; return Object.prototype.hasOwnProperty.call(this._mem, k) ? this._mem[k] : null; }
    },
    // quiet: quem chama decide o aviso (o save tem a cópia durável e só avisa se as duas falharem)
    set(k, v, quiet) {
      try { g.localStorage.setItem(k, v); return true; }
      catch (e) { this.ok = false; this._mem[k] = v; if (!quiet) AoB.bus && AoB.bus.emit('storage-fail', e); return false; }
    },
    remove(k) { try { g.localStorage.removeItem(k); } catch (e) { this.ok = false; } delete this._mem[k]; },
    keys() { try { const out = []; for (let i = 0; i < g.localStorage.length; i++) out.push(g.localStorage.key(i)); return out; } catch (e) { return Object.keys(this._mem); } },
  };

  // ---------- barramento de eventos ----------
  const bus = {
    _h: {},
    on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return () => this.off(ev, fn); },
    off(ev, fn) { const a = this._h[ev]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    emit(ev, data) { const a = this._h[ev]; if (a) for (const fn of a.slice()) { try { fn(data); } catch (e) { console.error('[bus]', ev, e); } } },
  };

  // ---------- diversos ----------
  const clone = o => JSON.parse(JSON.stringify(o));
  const fmt = n => Math.round(n).toLocaleString('pt-BR');
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const isNum = v => typeof v === 'number' && isFinite(v);
  const num = (v, d = 0, lo = -Infinity, hi = Infinity) => (isNum(v) ? clamp(v, lo, hi) : d);
  const el = (tag, attrs, ...kids) => { // só navegador
    const e = g.document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) e.style.setProperty(sk, v[sk]); else e.style[sk] = v[sk]; } }   // variáveis CSS (--sw, --panel-w) só entram com setProperty
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) { if (kid == null || kid === false) continue; e.append(kid.nodeType ? kid : g.document.createTextNode(String(kid))); }
    return e;
  };

  Object.assign(AoB, { clamp, lerp, invLerp, damp, smoothstep, easeOutCubic, easeInCubic, easeInOutQuad, easeOutBack, wrap, sign, round1,
    makeRng, hashStr, dailyRng, Storage, bus, clone, fmt, pad, isNum, num, el });
  AoB.Data = AoB.Data || {};
  AoB.Scenes = AoB.Scenes || {};
})(typeof window !== 'undefined' ? window : globalThis);
