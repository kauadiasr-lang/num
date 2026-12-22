/* Música — faixas gravadas por cenário (assets/audio/music, lista em data/music-manifest.js) e, de reserva, a trilha gerada em tempo real.
 * Gravadas: baixadas inteiras (fetch), decodificadas a 32 kHz (metade da memória; o MP3 de 96 kb/s já corta acima de ~16 kHz) e tocadas
 * por AudioBufferSourceNode com loopStart/loopEnd — o laço é exato na amostra, sem o soluço do <audio loop>. Ao trocar de cena a faixa
 * nova entra em crossfade por cima da velha; cada faixa volta de onde parou se a cena voltar em até 10 min (a praça não recomeça a cada luta).
 * Reserva: se o arquivo não chega em 3 s (rede lenta) ou falha, toca a trilha gerada (lira Karplus–Strong, pad, aulos, baixo e percussão)
 * e troca para a gravada quando ela ficar pronta. */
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

  // cena sem trilha gerada própria usa a mais próxima
  const PROC_OF = { hub_porto: 'hub_day', hub_gorkhal: 'hub_day', hub_sylvaneth: 'hub_day', hub_kharzum: 'hub_day', combat_forest: 'combat', combat_street: 'boss', combat_crypt: 'boss', combat_temple: 'boss', boss_heart: 'boss',
    road_costa: 'forest_day', road_campos: 'forest_day', road_ermo: 'forest_day', road_bosque: 'forest_day', road_serra: 'forest_day', road_night: 'forest_night' };   // estrada: a reserva gerada é a da floresta
  const KEEP_DECODED = 1;            // faixas decodificadas guardadas além da que toca (32 kHz estéreo: ~15 MB por minuto; no celular cada MB conta)

  const Music = {
    cur: null, _pluck: {}, _noise: null, intensity: 0.5, _bytes: {}, _dec: [], _pos: {}, _rot: {}, _want: null,

    /** Faixas gravadas de uma cena (várias = rodízio, uma por vez). */
    _variants(id) { const M = AoB.MusicManifest; return (M && M.tracks && M.tracks[id]) || null; },
    _url(file) { const M = AoB.MusicManifest; return (M.base || 'assets/audio/music/') + file + (g.AOB_V ? '?v=' + g.AOB_V : ''); },
    _fetch(file) {
      if (!this._bytes[file]) {
        this._bytes[file] = g.fetch(this._url(file)).then(r => { if (!r.ok) throw new Error('música ' + file + ': ' + r.status); return r.arrayBuffer(); });
        // guarda no máximo 6 MP3 baixados (~5 MB): uma sessão longa não junta as 26 faixas na memória; a repetida volta do cache do navegador
        const ks = Object.keys(this._bytes); if (ks.length > 6) delete this._bytes[ks[0]];
      }
      this._bytes[file].catch(() => { delete this._bytes[file]; });                     // tenta de novo na próxima vez
      return this._bytes[file];
    },
    /** Baixa (sem decodificar) as faixas de uma cena que vem a seguir, para a troca ser instantânea. */
    prefetch(id) { const v = this._variants(id); if (!v || !g.fetch) return; const k = this._rot[id] || 0; this._fetch(v[k % v.length].f).catch(() => {}); },
    _decode(file) {
      const hit = this._dec.find(d => d.file === file); if (hit) { this._dec.splice(this._dec.indexOf(hit), 1); this._dec.push(hit); return hit.p; }
      const p = this._fetch(file).then(ab => {
        const copy = ab.slice(0), OAC = g.OfflineAudioContext || g.webkitOfflineAudioContext;
        let off = null; try { off = OAC ? new OAC(2, 1, 32000) : null; } catch (e) { off = null; }
        const ctx = off || this._ctx();
        return new Promise((res, rej) => { const q = ctx.decodeAudioData(copy, res, rej); if (q && q.then) q.then(res, rej); });
      });
      this._dec.push({ file, p }); while (this._dec.length > KEEP_DECODED) this._dec.shift();   // a mais antiga sai da memória (quem toca guarda a própria referência)
      p.catch(() => { const i = this._dec.findIndex(d => d.file === file); if (i >= 0) this._dec.splice(i, 1); });
      return p;
    },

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

    /** Toca a trilha de uma cena: a gravada (rodízio entre as variantes), ou a gerada enquanto ela não chega. */
    play(id, opts = {}) {
      const A = AoB.Audio; if (!A.ctx) { this._pending = id; return; }
      if (this._want && this._want.id === id) return;
      const vs = this._variants(id);
      if (!vs || !g.fetch) { this._want = { id }; return this._procPlay(PROC_OF[id] || id, opts, id); }
      const k = this._rot[id] || 0; this._rot[id] = k + 1; const V = vs[k % vs.length], want = this._want = { id, V };
      // até a gravada ficar pronta a faixa anterior continua; se nada toca e a rede demora, entra a gerada
      const fallback = g.setTimeout(() => { if (this._want === want && (!this.cur || this.cur.id !== id)) this._procPlay(PROC_OF[id] || id, opts, id); }, this.cur ? 3000 : 1500);
      this._decode(V.f).then(buf => { g.clearTimeout(fallback); if (this._want === want) this._recPlay(id, V, buf, opts); })
        .catch(err => { g.clearTimeout(fallback); if (AoB.Engine && AoB.Engine.crumb) AoB.Engine.crumb(String(err && err.message || err)); if (this._want === want && (!this.cur || this.cur.id !== id)) this._procPlay(PROC_OF[id] || id, opts, id); });
      this._pending = null;
    },
    _recPlay(id, V, buf, opts) {
      const A = AoB.Audio, ctx = A.ctx; this._stopCur(opts.fade !== undefined ? opts.fade : 1.6);
      const L0 = V.loop ? V.loop[0] : 0, L1 = V.loop && V.loop[1] ? Math.min(V.loop[1], buf.duration) : buf.duration;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !V.once; if (!V.once) { src.loopStart = L0; src.loopEnd = L1; }
      const out = ctx.createGain(), now = ctx.currentTime; out.gain.value = 0; out.gain.setTargetAtTime(V.gain || 1, now, 0.55);
      src.connect(out); out.connect(A.bus.music);
      const P = this._pos[V.f], off = !V.once && P && Date.now() - P.at < 600000 ? P.off : L0;   // volta de onde parou (até 10 min depois); senão do começo do laço
      src.start(now + 0.02, off); this.cur = { id, rec: true, V, src, out, t0: now + 0.02, off, L0, L1 }; this._pending = null;
    },
    _procPlay(tid, opts, id) {
      const A = AoB.Audio; if (!TRACKS[tid]) return;
      if (this.cur && this.cur.id === id) return;
      this._stopCur(opts.fade !== undefined ? opts.fade : 1.4);
      const ctx = A.ctx, T = TRACKS[tid], out = ctx.createGain(); out.gain.value = 0;   // tid: a trilha gerada (id é a cena, ex. hub_porto, que não tem trilha gerada própria)
      out.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      out.connect(A.bus.music);
      const wet = ctx.createGain(); wet.gain.value = T.reverb; out.connect(wet); wet.connect(A.musicSend);
      const t = { id: id || tid, T, out, scale: SCALES[T.scale], step: 0, bar: 0, next: ctx.currentTime + 0.15, rng: AoB.makeRng((Math.random() * 1e9) | 0), phrase: [], timer: null };
      t.timer = g.setInterval(() => this._tick(t), 45);
      this.cur = t; this._pending = null;
    },
    /** Para a música (cartão de erro, etc.); a próxima play() da mesma cena volta a tocar. */
    stop(fade = 1.2) { this._want = null; this._stopCur(fade); },
    _stopCur(fade = 1.2) {
      const t = this.cur; if (!t) return; this.cur = null;
      const ctx = this._ctx();
      if (t.rec && t.V.once) { t.out.gain.setTargetAtTime(0, ctx.currentTime, fade / 3.5); try { t.src.stop(ctx.currentTime + fade + 0.4); } catch (e) { /* ok */ } return; }
      if (t.rec) {                                                       // guarda a posição dentro do laço para voltar dali
        const el = ctx.currentTime - t.t0 + t.off, pos = el < t.L1 ? el : t.L0 + ((el - t.L0) % (t.L1 - t.L0));
        this._pos[t.V.f] = { off: Math.max(0, pos), at: Date.now() };
        t.out.gain.setTargetAtTime(0, ctx.currentTime, fade / 3.5); try { t.src.stop(ctx.currentTime + fade + 0.4); } catch (e) { /* ok */ }
        g.setTimeout(() => { try { t.out.disconnect(); } catch (e) { /* ok */ } }, fade * 1000 + 800); return;
      }
      g.clearInterval(t.timer);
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
  AoB.bus.on('audio-unlocked', () => { if (Music._pending) { const id = Music._pending; Music._want = null; Music.play(id); } });
})(typeof window !== 'undefined' ? window : globalThis);
