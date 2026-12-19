/* Configurações — guardadas à parte do progresso (seção 12): apagar um save nunca apaga isto. */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const KEY = 'aob2.settings';

  const DEFAULTS = {
    volMaster: 0.85, volMusic: 0.55, volSfx: 0.9, volAmb: 0.7,
    shake: 100,            // 0–100 (%)
    reduceFlash: false,
    reduceMotion: false,   // inicializado a partir de prefers-reduced-motion
    textScale: 1,          // 0.9 / 1 / 1.15 / 1.3
    toggleRun: false,      // correr vira liga/desliga
    assist: false,         // modo assistido: mais vida e inimigo menos letal; recordes à parte
    captions: true,        // legendas de sons que carregam informação
    fullscreenOnTap: true,
    bindings: null,        // preenchido pelo módulo de input
    seenTips: {},          // dicas de primeira vez, uma vez por jogador
    lastSlot: 0,
    phoneHintSeen: false,
  };

  const Settings = {
    data: null,
    load() {
      let d = {};
      try { const raw = AoB.Storage.get(KEY); if (raw) d = JSON.parse(raw) || {}; } catch (e) { d = {}; }
      this.data = Object.assign(AoB.clone(DEFAULTS), d);
      if (!d || d.reduceMotion === undefined) {
        try { this.data.reduceMotion = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* node */ }
      }
      this.data.textScale = AoB.clamp(AoB.num(this.data.textScale, 1), 0.85, 1.4);
      for (const k of ['volMaster', 'volMusic', 'volSfx', 'volAmb']) this.data[k] = AoB.clamp(AoB.num(this.data[k], DEFAULTS[k]), 0, 1);
      this.data.shake = AoB.clamp(AoB.num(this.data.shake, 100), 0, 100);
      if (typeof this.data.seenTips !== 'object' || !this.data.seenTips) this.data.seenTips = {};
      this.apply();
      return this.data;
    },
    save() { AoB.Storage.set(KEY, JSON.stringify(this.data)); },
    get(k) { return this.data[k]; },
    set(k, v) { this.data[k] = v; this.save(); this.apply(); AoB.bus.emit('settings', { key: k, value: v }); },
    seen(tip) { return !!this.data.seenTips[tip]; },
    markSeen(tip) { if (!this.data.seenTips[tip]) { this.data.seenTips[tip] = 1; this.save(); } },
    apply() {
      const d = this.data;
      if (!g.document) return;
      const root = g.document.documentElement;
      root.style.setProperty('--text-scale', String(d.textScale));
      root.classList.toggle('reduce-motion', !!d.reduceMotion);
      root.classList.toggle('reduce-flash', !!d.reduceFlash);
    },
  };
  Settings.DEFAULTS = DEFAULTS;
  AoB.Settings = Settings;
})(typeof window !== 'undefined' ? window : globalThis);
