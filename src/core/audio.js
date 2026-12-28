/* Áudio — gravações reais (assets/audio/*.mp3, ver AUDIO.md) mixadas em barramentos separados.
 * Regras da régua (seção 3): variações sorteadas + leve variação de tom, limite global de vozes, limite por som,
 * ambiências em laço por área/hora, tudo pausa quando a aba vai pro fundo, e o áudio NUNCA bloqueia o início do jogo. */
(function (g) {
  'use strict';
  const AoB = g.AoB;

  // Sons que carregam informação ganham legenda (acessibilidade, seção 9d).
  const CAPTIONS = {
    telegraph: '[Aviso: um golpe pesado está sendo preparado]', thunder: '[Trovão]', cheer: '[A multidão vibra]',
    boo: '[A multidão vaia]', gasp: '[A multidão perde o fôlego]', heartbeat: '[Batimentos: sua vida está baixa]',
    trap_trigger: '[Uma armadilha dispara]', wolf_howl: '[Um lobo uiva ao longe]', bell_toll: '[O sino do mosteiro badala]', rooster: '[Um galo canta: é de manhã]', stun: '[Atordoamento]', arrow_whizz: '[Uma flecha corta o ar]',
    levelup: '[Você subiu de nível]', fanfare_win: '[Fanfarra de vitória]', defeat: '[Derrota]', crit_accent: '[Golpe crítico]',
    // os 10 itens das subregiões (src/game/regiontools.js)
    pistol_shot: '[Tiro de pistola]', pistol_click: '[Estalo seco: a pólvora não pegou]', mirror_chime: '[Vidro tilinta: o espelho devolve]', cloth_tear: '[Pano rasgando]',
    hourglass: '[Areia escorrendo de volta]', brew: '[Caldo borbulhando]', bag_rummage: '[Revirando a bolsa]',
  };

  const Audio = {
    ctx: null, master: null, bus: {}, reverb: null,
    buffers: {}, state: { unlocked: false, loaded: {}, loading: {} },
    voices: [], lastPlayed: {}, maxVoices: 24,
    amb: {},              // laços de ambiência: { key: {src, gain, target} }
    duckLevel: 1, _paused: false, marks: {},

    // Chamado no primeiro toque/tecla (política de autoplay; no iOS o contexto nasce suspenso).
    unlock() {
      if (this.state.unlocked) { if (this.ctx && this.ctx.state === 'suspended' && !this._paused) this.ctx.resume(); return; }
      const AC = g.AudioContext || g.webkitAudioContext; if (!AC) return;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
        const ctx = this.ctx;
        this.master = ctx.createGain();
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.under = ctx.createGain(); this.under.connect(this.master);                 // música e ambiência passam por aqui: um golpe forte abre espaço (ver dip)
        for (const b of ['sfx', 'amb', 'music']) { this.bus[b] = ctx.createGain(); this.bus[b].connect(b === 'sfx' ? this.master : this.under); }
        this.reverb = ctx.createGain(); this.reverb.gain.value = 0.28;
        const conv = ctx.createConvolver(); conv.buffer = this._impulse(2.1, 2.6);
        this.reverb.connect(conv); conv.connect(this.master);
        this.musicSend = ctx.createGain(); this.musicSend.gain.value = 0.5; this.musicSend.connect(this.reverb);
        // buffer silencioso destrava o iOS
        const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
        this.state.unlocked = true;
        this.applyVolumes();
        g.document.addEventListener('visibilitychange', () => this._onVisibility());
        AoB.bus.on('settings', () => this.applyVolumes());
        if (ctx.state === 'suspended') ctx.resume();
        AoB.bus.emit('audio-unlocked');
      } catch (e) { console.warn('[audio] indisponível', e); }
    },
    _impulse(seconds, decay) { // reverberação sintetizada: ruído com decaimento exponencial, estéreo
      const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 300 ? i / 300 : 1); }
      return buf;
    },
    applyVolumes() {
      if (!this.ctx) return;
      const S = AoB.Settings, t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(S.get('volMaster'), t, 0.05);
      this.bus.sfx.gain.setTargetAtTime(S.get('volSfx'), t, 0.05);
      this.bus.amb.gain.setTargetAtTime(S.get('volAmb'), t, 0.05);
      this.bus.music.gain.setTargetAtTime(S.get('volMusic') * this.duckLevel, t, 0.12);
    },
    // Música abaixa durante pausa, menus e cinemáticas e volta do mesmo ponto.
    duck(on) { this.duckLevel = on ? 0.35 : 1; this.applyVolumes(); },
    /** Um golpe forte abre espaço: música e multidão cedem por um instante e voltam (k 0..1). Não mexe no volume escolhido nem no `duck` dos menus. */
    dip(k) {
      if (!this.under || this._paused) return; const p = this.under.gain, t = this.ctx.currentTime;
      p.cancelScheduledValues(t); p.setTargetAtTime(1 - 0.5 * AoB.clamp(k, 0, 1), t, 0.012); p.setTargetAtTime(1, t + 0.13, 0.16);
    },
    /** Onde a batida de uma gravação começa (`on`), onde ela é mais forte (`top`), em segundos, e quão forte é (`lvl`). Muitas gravações têm um
     *  sopro antes da batida (até 0,2 s nos golpes, 1 s no fogo): tocadas do começo, o som chega depois da imagem. */
    measure(d, sr) {
      const w = Math.max(1, Math.round(sr * 0.006)), n = Math.max(1, Math.floor(d.length / w)), e = new Float32Array(n); let mx = 0, on = 0, top = 0, lvl = 0, run = 0;
      for (let i = 0; i < n; i++) { let s = 0; for (let j = i * w, z = j + w; j < z; j++) s += d[j] * d[j]; e[i] = s / w; if (e[i] > mx) mx = e[i]; }
      while (on < n - 1 && e[on] < mx * 0.16) on++;                                       // 40% do máximo em amplitude
      for (let i = 0; i < n; i++) { run += e[i] - (i >= 7 ? e[i - 7] : 0); if (run > lvl) { lvl = run; top = i; } }
      return { on: on * w / sr, top: Math.max(on, top - 3) * w / sr, lvl: Math.sqrt(lvl / 7) };
    },
    _onVisibility() {
      if (!this.ctx) return;
      if (g.document.hidden) { this._paused = true; this.ctx.suspend(); }
      else { this._paused = false; this.ctx.resume(); }
    },

    // ---------- carregamento (em grupos, depois que o menu já está na tela) ----------
    async loadGroup(group) {
      const M = AoB.AudioManifest; if (!M || !this.ctx) return;
      if (this.state.loaded[group] || this.state.loading[group]) return this.state.loading[group];
      const keys = []; for (const ev in M) if (M[ev].group === group) keys.push(...M[ev].files);
      this.state.loading[group] = (async () => {
        let i = 0;
        const worker = async () => {
          while (i < keys.length) {
            const key = keys[i++];
            try {
              const res = await fetch(AoB.v(`assets/audio/${key}.mp3`));
              if (!res.ok) throw new Error(res.status);
              this.buffers[key] = await this.ctx.decodeAudioData(await res.arrayBuffer());
            } catch (e) { AoB.missingAudio = (AoB.missingAudio || []).concat(key); }
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        this.state.loaded[group] = true; delete this.state.loading[group];
        AoB.bus.emit('audio-loaded', group);
      })();
      return this.state.loading[group];
    },
    loadAll() { return this.loadGroup('ui').then(() => this.loadGroup('world')).then(() => this.loadGroup('combat')).then(() => this.loadGroup('amb')); },

    // ---------- efeitos ----------
    /** play('hit_blade', { vol, rate, jitter, pan, wet, variant, bus, priority })
     *  hit: true → a batida soa agora (pula o sopro inicial) e as variantes ficam no mesmo volume, então quem manda no volume é o peso do golpe.
     *  peakAt: s → o ponto mais forte cai daqui a s segundos (o corte da arma passa junto com a lâmina, não depois do acerto). */
    play(event, o = {}) {
      const ctx = this.ctx; if (!ctx || ctx.state !== 'running' || this._paused) return null;
      const M = AoB.AudioManifest && AoB.AudioManifest[event]; if (!M) return null;
      const now = ctx.currentTime, gap = o.minGap !== undefined ? o.minGap : 0.04;
      if (now - (this.lastPlayed[event] || -9) < gap) return null;
      this.voices = this.voices.filter(v => v.end > now);
      if (this.voices.length >= this.maxVoices && (o.priority || 1) < 2) return null;
      const files = M.files, key = o.variant !== undefined ? files[o.variant % files.length] : files[Math.floor(AoB.cosmetic.next() * files.length)];
      const buf = this.buffers[key]; if (!buf) return null;
      this.lastPlayed[event] = now;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const jit = o.jitter !== undefined ? o.jitter : 0.06;
      src.playbackRate.value = (o.rate || 1) * (1 + (AoB.cosmetic.next() * 2 - 1) * jit);
      const gain = ctx.createGain(); let vol = o.vol !== undefined ? o.vol : 1, delay = o.delay || 0, off = 0;
      if (o.hit || o.peakAt !== undefined) {
        const K = this.marks[key] || (this.marks[key] = this.measure(buf.getChannelData(0), buf.sampleRate));
        if (o.hit) { off = Math.max(0, K.on - 0.006); vol *= AoB.clamp(0.32 / (K.lvl || 0.32), 0.6, 1.7); }
        else { const late = K.top / src.playbackRate.value - o.peakAt; if (late > 0) off = late * src.playbackRate.value; else delay -= late; }
      }
      gain.gain.value = vol; if (off > 0) { gain.gain.setValueAtTime(0, now + delay); gain.gain.linearRampToValueAtTime(vol, now + delay + 0.005); }      // sem estalo ao entrar no meio
      let node = src; node.connect(gain); node = gain;
      if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = AoB.clamp(o.pan, -1, 1); node.connect(p); node = p; }
      node.connect(this.bus[o.bus || (M.group === 'amb' ? 'amb' : 'sfx')]);
      if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; node.connect(w); w.connect(this.reverb); }
      src.start(now + delay, off);
      const dur = (buf.duration - off) / src.playbackRate.value;
      this.voices.push({ end: now + delay + dur });
      // o.caption: legenda própria (o mesmo som com outro sentido, ex.: subir de posto na forja); false: sem legenda
      if (AoB.Settings.get('captions') && o.caption !== false && (typeof o.caption === 'string' || CAPTIONS[event])) AoB.bus.emit('caption', typeof o.caption === 'string' ? o.caption : CAPTIONS[event]);
      return { stop: () => { try { src.stop(); } catch (e) { /* já parou */ } } };
    },
    // Variante com contagem: star(1..n) sobe de tom a cada estrela.
    playPitched(event, semitones, o = {}) { return this.play(event, Object.assign({}, o, { rate: Math.pow(2, semitones / 12) * (o.rate || 1), jitter: 0.005 })); },

    // ---------- ambiências ----------
    /** ambience({ amb_wind: 0.4, amb_birds: 0.3 }) — volumes alvo; o que não aparece desce a zero. */
    ambience(map) {
      const ctx = this.ctx; if (!ctx) { this._pendingAmb = map; return; }
      const now = ctx.currentTime;
      for (const key in map) {
        let a = this.amb[key];
        const files = AoB.AudioManifest && AoB.AudioManifest[key] && AoB.AudioManifest[key].files;
        if (!a && files && this.buffers[files[0]] && map[key] > 0) {
          const src = ctx.createBufferSource(); src.buffer = this.buffers[files[0]]; src.loop = true;
          const gain = ctx.createGain(); gain.gain.value = 0; src.connect(gain); gain.connect(this.bus.amb);
          src.start(0, AoB.cosmetic.next() * Math.max(0, src.buffer.duration - 1));
          a = this.amb[key] = { src, gain };
        }
        if (a) a.gain.gain.setTargetAtTime(map[key], now, 1.2);
      }
      for (const key in this.amb) if (!(key in map)) this.amb[key].gain.gain.setTargetAtTime(0, now, 0.9);
      this._pendingAmb = null;
    },
    silenceAmbience() { this.ambience({}); },
    /** Laço de efeito com volume e tom controlados a cada quadro (o casco da montaria: trote/galope acompanham a velocidade).
     *  bed('hoof_trot', 0.4, 1.1); volume 0 desce em ~80 ms e o laço continua mudo (barato) até bedsStop() na saída da cena. */
    bed(key, vol, rate = 1) {
      const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
      const beds = this.beds || (this.beds = {}); let b = beds[key];
      if (!b) {
        if (!(vol > 0.001)) return;
        const files = AoB.AudioManifest && AoB.AudioManifest[key] && AoB.AudioManifest[key].files, buf = files && this.buffers[files[0]]; if (!buf) return;
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const gain = ctx.createGain(); gain.gain.value = 0;
        src.connect(gain); gain.connect(this.bus.sfx); src.start(0, AoB.cosmetic.next() * Math.max(0, buf.duration - 1));
        b = beds[key] = { src, gain, vol: 0, rate: 1 };
      }
      // só mexe no áudio quando muda de verdade (chamado a cada quadro)
      if (Math.abs(b.vol - vol) > 0.01) { b.vol = vol; b.gain.gain.setTargetAtTime(Math.max(0, vol), ctx.currentTime, 0.08); }
      if (Math.abs(b.rate - rate) > 0.01) { b.rate = rate; b.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.12); }
    },
    bedsStop() { for (const k in this.beds || {}) { try { this.beds[k].src.stop(); } catch (e) { /* já parou */ } } this.beds = {}; },
  };
  AoB.Audio = Audio;
  AoB.bus.on('audio-loaded', () => { if (Audio._pendingAmb) Audio.ambience(Audio._pendingAmb); });
})(typeof window !== 'undefined' ? window : globalThis);
