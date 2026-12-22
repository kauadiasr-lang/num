/* Música — gerada em tempo real (cosmética: usa o gerador cosmético, nunca o de jogo).
 * Instrumentos: lira dedilhada (Karplus–Strong pré-calculado), pad de cordas detunadas, aulos, baixo e percussão.
 * É uma trilha-base funcional; faixas compostas (ex.: de um gerador de música) podem substituí-la sem tocar no resto. */
(function (g) {
  'use strict';
  const AoB = g.AoB;

  const SCALES = {
    dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], phrygDom: [0, 1, 4, 5, 7, 8, 10],
  };
  const TRACKS = {
    title: { bpm: 66, root: 50, scale: 'dorian', prog: [0, 3, 6, 0], pad: 1, lyre: 'arp', aulos: 1, bass: 'long', drums: 'taiko-sparse', reverb: 0.7 },
    hub_day: { bpm: 90, root: 50, scale: 'mixo', prog: [0, 3, 4, 0], pad: 0.7, lyre: 'strum', melody: 1, bass: 'walk', drums: 'shaker', reverb: 0.45 },
    hub_night: { bpm: 62, root: 45, scale: 'aeolian', prog: [0, 5, 3, 6], pad: 1, lyre: 'sparse', bass: 'long', drums: null, reverb: 0.8 },
    // Floresta: dia em dórico, lento e aberto (lira esparsa, aulos chamando de longe, sem tambor); noite em eólio, quase só pad e baixo
    forest_day: { bpm: 74, root: 52, scale: 'dorian', prog: [0, 6, 3, 0], pad: 0.8, lyre: 'sparse', aulos: 1, melody: 1, bass: 'long', drums: null, reverb: 0.75 },
    forest_night: { bpm: 54, root: 47, scale: 'aeolian', prog: [0, 3, 5, 4], pad: 1, lyre: 'sparse', bass: 'long', drums: 'taiko-sparse', reverb: 0.9 },
    combat: { bpm: 112, root: 50, scale: 'phrygDom', prog: [0, 0, 1, 0], pad: 0.6, lyre: 'drive', bass: 'ostinato', drums: 'war', reverb: 0.35 },
    boss: { bpm: 128, root: 48, scale: 'phrygDom', prog: [0, 1, 0, 4], pad: 0.9, lyre: 'drive', aulos: 1, bass: 'ostinato', drums: 'war-heavy', reverb: 0.4 },
  };
  const MOTIFS = [
    [[0, 0, 4], [4, 2, 2], [6, 1, 2], [8, 0, 4], [12, -1, 4]],
    [[0, 2, 2], [2, 4, 2], [4, 2, 4], [8, 1, 2], [10, 0, 2], [12, -1, 4]],
    [[0, 4, 6], [6, 2, 2], [8, 1, 4], [12, 0, 4]],
    [[0, 0, 2], [2, 1, 2], [4, 2, 2], [6, 4, 2], [8, 2, 8]],
    [[0, 2, 4], [6, 3, 2], [8, 2, 4], [12, 1, 2], [14, 0, 2]],
    [[4, 2, 4], [10, 1, 2], [12, 0, 4]],
  ];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  const Music = {
    cur: null, _pluck: {}, _noise: null, intensity: 0.5,

    _ctx() { return AoB.Audio.ctx; },
    _noiseBuf() {
      if (this._noise) return this._noise;
      const ctx = this._ctx(), b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return (this._noise = b);
    },
    // Karplus–Strong: ruído que circula por uma linha de atraso com perda → corda dedilhada de verdade.
    _pluckBuf(midi) {
      if (this._pluck[midi]) return this._pluck[midi];
      const ctx = this._ctx(), sr = ctx.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 2.4);
      const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
      let prev = 0; for (let i = 0; i < N; i++) { const n = Math.random() * 2 - 1; prev = prev * 0.55 + n * 0.45; ring[i] = prev; } // pré-filtra o ruído: ataque menos áspero
      let idx = 0; const decay = 0.9965 - Math.min(0.004, f / 90000);
      for (let i = 0; i < len; i++) { const cur = ring[idx], nxt = ring[(idx + 1) % N]; d[i] = cur; ring[idx] = (cur + nxt) * 0.5 * decay; idx = (idx + 1) % N; }
      const fade = Math.floor(sr * 0.25); for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
      buf._detune = f / (sr / N);
      return (this._pluck[midi] = buf);
    },

    play(id, opts = {}) {
      const A = AoB.Audio; if (!A.ctx || !TRACKS[id]) { this._pending = id; return; }
      if (this.cur && this.cur.id === id) return;
      this.stop(opts.fade !== undefined ? opts.fade : 1.4);
      const ctx = A.ctx, T = TRACKS[id], out = ctx.createGain(); out.gain.value = 0;
      out.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      out.connect(A.bus.music);
      const wet = ctx.createGain(); wet.gain.value = T.reverb; out.connect(wet); wet.connect(A.musicSend);
      const t = { id, T, out, scale: SCALES[T.scale], step: 0, bar: 0, next: ctx.currentTime + 0.15, rng: AoB.makeRng((Math.random() * 1e9) | 0), phrase: [], timer: null };
      t.timer = g.setInterval(() => this._tick(t), 45);
      this.cur = t; this._pending = null;
    },
    stop(fade = 1.2) {
      const t = this.cur; if (!t) return; this.cur = null;
      const ctx = this._ctx(); g.clearInterval(t.timer);
      t.out.gain.setTargetAtTime(0, ctx.currentTime, fade / 3.5);
      g.setTimeout(() => { try { t.out.disconnect(); } catch (e) { /* ok */ } }, fade * 1000 + 800);
    },
    setIntensity(v) { this.intensity = AoB.clamp(v, 0, 1); },

    _tick(t) {
      const ctx = this._ctx(); if (!ctx || ctx.state !== 'running') { t.next = Math.max(t.next, ctx ? ctx.currentTime : 0); return; }
      const stepDur = 60 / t.T.bpm / 4;
      while (t.next < ctx.currentTime + 0.22) { this._step(t, t.next, stepDur); t.next += stepDur; t.step++; if (t.step % 16 === 0) t.bar++; }
    },
    _note(t, deg) { // grau da escala (pode ser negativo/>6) → nota MIDI
      const s = t.scale, oct = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7;
      return t.T.root + s[i] + 12 * oct;
    },
    _step(t, when, sd) {
      const T = t.T, s16 = t.step % 16, bar4 = t.bar % 4, chordDeg = T.prog[bar4], inten = this.intensity, r = t.rng;
      if (s16 === 0) this._padChord(t, when, sd * 16, chordDeg);
      if (s16 === 0 && bar4 === 0) t.phrase = this._makePhrase(t);
      // lira
      if (T.lyre) this._lyre(t, when, s16, chordDeg, inten, r);
      // melodia (lira aguda ou aulos) — frases de 4 compassos que se repetem com variação
      if ((T.melody || T.aulos) && (inten > 0.35 || T.aulos)) {
        const bar = t.phrase[bar4] || [];
        for (const [st, off, len] of bar) if (st === s16) this._melodyNote(t, when, this._note(t, chordDeg + off + 7), len * sd, T.aulos ? 'aulos' : 'lyre');
      }
      // baixo
      if (T.bass) this._bass(t, when, s16, chordDeg, sd);
      // percussão
      if (T.drums) this._drums(t, when, s16, bar4, inten, sd);
    },
    _makePhrase(t) {
      const r = t.rng, a = r.int(0, 4), b = r.int(0, 4);
      return [MOTIFS[a], MOTIFS[(a + 1) % 6], MOTIFS[a], r.chance(0.5) ? MOTIFS[5] : MOTIFS[b]];
    },
    _padChord(t, when, dur, deg) {
      const ctx = this._ctx(), T = t.T, vol = 0.055 * T.pad * (0.6 + 0.4 * this.intensity);
      for (const k of [0, 2, 4]) {
        const midi = this._note(t, deg + k) + (k === 0 ? 0 : 12), f = mtof(midi);
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + 500 * this.intensity; lp.Q.value = 0.4;
          const gn = ctx.createGain(); gn.gain.setValueAtTime(0, when); gn.gain.linearRampToValueAtTime(vol, when + dur * 0.35); gn.gain.linearRampToValueAtTime(vol * 0.8, when + dur * 0.85); gn.gain.linearRampToValueAtTime(0, when + dur + 0.6);
          o.connect(lp); lp.connect(gn); gn.connect(t.out); o.start(when); o.stop(when + dur + 0.7);
        }
      }
    },
    _lyre(t, when, s16, deg, inten, r) {
      const mode = t.T.lyre, ch = [0, 2, 4, 7, 4, 2];
      let play = false, idx = 0, vel = 0.5;
      if (mode === 'arp') { play = s16 % 2 === 0; idx = (s16 / 2 + (t.bar % 2) * 3) % 6; vel = s16 % 4 === 0 ? 0.62 : 0.42; }
      else if (mode === 'strum') { play = [0, 3, 6, 8, 11, 14].includes(s16) && (s16 === 0 || r.chance(0.8)); idx = [0, 1, 2, 3, 2, 1][[0, 3, 6, 8, 11, 14].indexOf(s16)]; vel = s16 === 0 ? 0.65 : 0.45; }
      else if (mode === 'sparse') { play = (s16 === 0 && r.chance(0.8)) || (s16 === 8 && r.chance(0.55)) || (s16 === 12 && r.chance(0.3)); idx = r.int(0, 5); vel = 0.42; }
      else if (mode === 'drive') { play = inten > 0.25 && s16 % 2 === 0 && (s16 % 4 !== 2 || r.chance(0.55)); idx = [0, 4, 2, 4, 0, 5, 2, 4][(s16 / 2) % 8]; vel = s16 % 4 === 0 ? 0.6 : 0.4; }
      if (!play) return;
      this._pluckPlay(t, when + (r.next() - 0.5) * 0.012, this._note(t, deg + ch[idx]) + 12, vel * 0.55);
    },
    _pluckPlay(t, when, midi, vol) {
      const ctx = this._ctx(), buf = this._pluckBuf(midi), s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = buf._detune;
      const gn = ctx.createGain(); gn.gain.value = vol; s.connect(gn); gn.connect(t.out); s.start(when);
    },
    _melodyNote(t, when, midi, dur, kind) {
      if (kind === 'lyre') { this._pluckPlay(t, when, midi + 12, 0.34); return; }
      const ctx = this._ctx(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), gn = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = o2.frequency.value = mtof(midi + 12);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 5; lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
      lp.type = 'lowpass'; lp.frequency.value = 2400;
      const v = 0.085 * (0.7 + 0.3 * this.intensity);
      gn.gain.setValueAtTime(0, when); gn.gain.linearRampToValueAtTime(v, when + 0.07); gn.gain.setTargetAtTime(0, when + Math.max(0.1, dur * 0.8), 0.12);
      o.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(t.out);
      // sopro: ruído filtrado curto no ataque
      const n = ctx.createBufferSource(); n.buffer = this._noiseBuf(); const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = mtof(midi + 12) * 2; nb.Q.value = 1.4;
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.035, when); ng.gain.setTargetAtTime(0, when + 0.03, 0.05); n.connect(nb); nb.connect(ng); ng.connect(gn);
      o.start(when); o2.start(when); lfo.start(when); n.start(when, 0, 0.3);
      const end = when + dur + 0.7; o.stop(end); o2.stop(end); lfo.stop(end);
    },
    _bass(t, when, s16, deg, sd) {
      const ctx = this._ctx(), mode = t.T.bass; let play = false, midi = this._note(t, deg) - 12, len = sd * 2;
      if (mode === 'long') { play = s16 === 0; len = sd * 14; }
      else if (mode === 'walk') { play = s16 === 0 || s16 === 8; if (s16 === 8) midi = this._note(t, deg + 4) - 12; len = sd * 6; }
      else if (mode === 'ostinato') { play = s16 % 2 === 0 && this.intensity > 0.15; if (s16 % 8 === 6) midi += 12; len = sd * 1.6; }
      if (!play) return;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), gn = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'sine'; o.frequency.value = mtof(midi); o2.frequency.value = mtof(midi);
      lp.type = 'lowpass'; lp.frequency.value = 260 + 380 * this.intensity; const v = mode === 'long' ? 0.16 : 0.15;
      gn.gain.setValueAtTime(0, when); gn.gain.linearRampToValueAtTime(v, when + 0.015); gn.gain.setTargetAtTime(0, when + len * 0.7, len * 0.25 + 0.02);
      o.connect(lp); lp.connect(gn); o2.connect(gn); gn.connect(t.out); o.start(when); o2.start(when); o.stop(when + len + 0.5); o2.stop(when + len + 0.5);
    },
    _drums(t, when, s16, bar4, inten, sd) {
      const kind = t.T.drums, ctx = this._ctx(), A = AoB.Audio;
      const kick = (v) => { const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, when); o.frequency.exponentialRampToValueAtTime(42, when + 0.16); gn.gain.setValueAtTime(v, when); gn.gain.exponentialRampToValueAtTime(0.001, when + 0.5); o.connect(gn); gn.connect(t.out); o.start(when); o.stop(when + 0.55); };
      const skin = (v, f = 210) => { const n = ctx.createBufferSource(); n.buffer = this._noiseBuf(); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.1; const gn = ctx.createGain(); gn.gain.setValueAtTime(v, when); gn.gain.exponentialRampToValueAtTime(0.001, when + 0.22); n.connect(bp); bp.connect(gn); gn.connect(t.out); n.start(when, Math.random() * 0.5, 0.3); };
      const shake = (v) => { const n = ctx.createBufferSource(); n.buffer = this._noiseBuf(); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; const gn = ctx.createGain(); gn.gain.setValueAtTime(v, when); gn.gain.exponentialRampToValueAtTime(0.001, when + 0.07); n.connect(hp); hp.connect(gn); gn.connect(t.out); n.start(when, Math.random() * 0.5, 0.1); };
      if (kind === 'shaker') { if (s16 % 2 === 0) shake(s16 % 4 === 0 ? 0.05 : 0.03); if (s16 === 0 || s16 === 10) skin(0.06, 320); }
      else if (kind === 'taiko-sparse') { if (s16 === 0 && bar4 === 0) { kick(0.5); A.play('drum_deep', { bus: 'music', vol: 0.5, jitter: 0, minGap: 1 }); } if (s16 === 8 && bar4 === 2) kick(0.28); }
      else if (kind === 'war' || kind === 'war-heavy') {
        const heavy = kind === 'war-heavy';
        if (s16 === 0 || (s16 === 6 && bar4 % 2 === 1) || (s16 === 10)) kick(heavy ? 0.7 : 0.55);
        if (s16 === 4 || s16 === 12) skin(heavy ? 0.5 : 0.36, 230);
        if (inten > 0.4 && s16 % 2 === 0) shake(0.03 + 0.03 * inten);
        if (heavy && (s16 === 14 || s16 === 15)) skin(0.3, 340);
        if (s16 === 0 && bar4 === 0) A.play('drum_deep', { bus: 'music', vol: heavy ? 0.7 : 0.45, jitter: 0, minGap: 1 });
      }
    },
  };
  AoB.Music = Music;
  AoB.bus.on('audio-unlocked', () => { if (Music._pending) Music.play(Music._pending); });
})(typeof window !== 'undefined' ? window : globalThis);
