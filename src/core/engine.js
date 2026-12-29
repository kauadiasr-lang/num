/* Motor — passo fixo de 60 Hz com desenho interpolado, gerenciador de cenas com transição em íris,
 * tremor/zoom/hit-stop do mundo (o HUD é DOM e nunca treme), medição de desempenho e o cartão de erro.
 * Um erro dentro de update/draw/enter NUNCA congela o jogo: vira um cartão amigável com tentar de novo / menu / copiar detalhes. */
(function (g) {
  'use strict';
  const AoB = g.AoB, doc = g.document;
  const STEP = 1 / 60, MAX_STEPS = 5;
  // perfis do tremor: f = velocidade da vibração (rad/s), x/y = alcance em px no máximo, decay = quão rápido some (por segundo)
  const SHAKE = { light: { f: 88, x: 11, y: 8, decay: 3 }, heavy: { f: 52, x: 17, y: 13, decay: 1.7 }, special: { f: 27, x: 13, y: 11, decay: 1.3 } }, SH = { x: 0, y: 0 };

  /** Decide a resolução do desenho pelos quadros que o jogador vê, não só pelo tempo do código: num celular fraco o código leva 5 ms e a placa,
   *  40. Olha janelas de 1 s. Três travas: um soluço não conta (três janelas lentas seguidas); se baixar não ajudou (aparelho em economia de
   *  bateria, preso a 30 quadros), devolve e não insiste; se depois ficou folgado, cada nível tem uma segunda chance, só na troca de cena. */
  class Nitidez {
    constructor() { this.t = this.n = this.sum = this.work = this.slow = this.calm = this.wait = 0; this.trial = null; this.off = false; this.top = 0; this.again = {}; this.up = 0; }
    /** Cena nova: os primeiros instantes montam telas, não contam. */
    scene() { this.t = this.n = this.sum = this.work = this.slow = 0; this.wait = 1.5; if (this.calm >= 15) this.up = 1; this.calm = 0; }
    /** Um quadro. Devolve a nova resolução, ou 0 para não mexer. */
    step(gap, work, dpr) {
      if (!this.top) this.top = dpr; const s = gap / 1000;
      if (this.wait > 0) { this.wait -= s; return 0; }
      if (this.up && !this.off) { this.up = 0; const to = Math.min(this.top, dpr + 0.25); if (to > dpr && !this.again[to]) { this.again[to] = 1; this.wait = 1; return to; } }
      if (gap > 120) return 0;                                                          // uma travada isolada (decodificar, trocar de aba) não diz nada da resolução
      this.t += s; this.n++; this.sum += gap; this.work += work; if (this.t < 1) return 0;
      const g = this.sum / this.n, w = this.work / this.n; this.t = this.n = this.sum = this.work = 0;
      if (this.trial) { const T = this.trial; this.trial = null; if (g > T.g * 0.92 && w > T.w * 0.92) { this.off = true; this.wait = 0.5; return T.dpr; } }
      const bad = g > 22 || w > 12; this.calm = bad || g > 18 ? 0 : this.calm + 1; this.slow = bad ? this.slow + 1 : 0;
      if (this.off || this.slow < 3 || dpr <= 1) return 0;
      this.slow = 0; this.wait = 0.7; this.trial = { g, w, dpr }; return Math.max(1, dpr - 0.25);
    }
  }

  const Engine = {
    STEP,
    canvas: null, ctx: null, w: 960, h: 540, dpr: 1, maxDpr: 2,
    scene: null, sceneId: null, sceneParams: null,
    time: 0, frame: 0, acc: 0, _last: 0, _raf: 0,
    halted: false, busy: false,            // halted: erro em andamento; busy: transição em andamento
    _pauseReasons: new Set(),
    trauma: 0, kickX: 0, kickY: 0, kickVX: 0, kickVY: 0, _sh: null, _shT: 0, punch: 0, hitstopT: 0, timeScale: 1, _slowT: 0,
    crumbs: [], lastError: null, errorCount: 0,
    perf: { work: [], gaps: [], worst: 0, lastWorstAt: 0, dprDrops: 0 },
    iris: null, _tick: 0,
    qa: false,

    init() {
      this.canvas = doc.getElementById('stage'); this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.qa = /[?&]qa=1/.test(g.location.search); AoB.qa = this.qa;
      if (this.qa) { g.__aob = AoB; this._qaOverlay(); }
      this.sharp = new Nitidez(); this.maxDpr = g.matchMedia && g.matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
      this.resize(); g.addEventListener('resize', () => this.resize());
      if (g.visualViewport) g.visualViewport.addEventListener('resize', () => this.resize());
      doc.addEventListener('visibilitychange', () => {
        if (doc.hidden) { this._pauseReasons.add('hidden'); AoB.bus.emit('background'); }
        else { this._pauseReasons.delete('hidden'); this._last = performance.now(); }
      });
      g.addEventListener('pagehide', () => AoB.bus.emit('background'));
      // contexto gráfico perdido e devolvido: os canvases guardados voltam em branco (ver Gfx, abaixo)
      this.canvas.addEventListener('contextrestored', () => Gfx.reset('contexto restaurado'));
      const look = () => setTimeout(() => Gfx.check('volta à aba'), 350);
      doc.addEventListener('visibilitychange', () => { if (!doc.hidden) look(); }); g.addEventListener('focus', look); g.addEventListener('pageshow', look);
      const mq = g.matchMedia && g.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 820px)');
      if (mq) { const f = () => { if (mq.matches) this._pauseReasons.add('rotate'); else this._pauseReasons.delete('rotate'); this._last = performance.now(); }; (mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener(f)); f(); }
      g.addEventListener('error', e => this.fail(e.error || new Error(e.message), 'janela'));
      g.addEventListener('unhandledrejection', e => this.fail(e.reason instanceof Error ? e.reason : new Error(String(e.reason)), 'promessa'));
      // primeiro toque/tecla: libera o áudio e (no celular) entra em tela cheia
      const first = e => {
        AoB.Audio.unlock();
        if (e.type === 'pointerdown' && e.pointerType === 'touch' && AoB.Settings.get('fullscreenOnTap')) this.enterFullscreen();
      };
      doc.addEventListener('pointerdown', first, true); doc.addEventListener('keydown', first, true);
      doc.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch' && AoB.Settings.get('fullscreenOnTap') && !doc.fullscreenElement) this.enterFullscreen();
      }, true);
      this._last = performance.now(); this._raf = requestAnimationFrame(t => this._loop(t));
    },
    enterFullscreen() {
      const r = doc.documentElement; if (!r.requestFullscreen || doc.fullscreenElement) return;
      try { const p = r.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignorado */ }
      try { const o = g.screen && g.screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* ignorado */ }
    },
    crumb(msg) { this.crumbs.push(`${Math.round(this.time)}s ${msg}`); if (this.crumbs.length > 24) this.crumbs.shift(); },

    // ---------- tela ----------
    resize() {
      const root = doc.getElementById('app'), r = root.getBoundingClientRect();
      this.w = Math.max(320, Math.round(r.width)); this.h = Math.max(200, Math.round(r.height));
      const cap = Math.min(g.devicePixelRatio || 1, this.maxDpr); if (!this._dprCap || this._dprCap > cap) this._dprCap = cap; this.dpr = Math.min(cap, this._dprCap);
      this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.h * this.dpr);
      this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
      doc.body.classList.toggle('compact', this.h < 460 || this.w < 700);
      if (this.scene && this.scene.resize) this.scene.resize(this.w, this.h);
      AoB.bus.emit('resize', this.w, this.h);
    },
    /** Pausa/retoma o mundo por um motivo nomeado (painel de pausa, cartão de girar o celular...). */
    setPaused(reason, on) { if (on) this._pauseReasons.add(reason); else this._pauseReasons.delete(reason); },
    get paused() { return this._pauseReasons.size > 0; },

    // ---------- feedback global ----------
    /** Tremor de câmera: trauma ao quadrado, vence o maior (max, nunca soma). kx, ky: empurrão na direção do golpe.
     *  kind: 'light' (vibra rápido e some logo), 'heavy' (balanço grave), 'special' (feitiço: onda lenta). Sem dizer, sai do tamanho. */
    shake(amount, kx = 0, ky = 0, kind) {
      const k = AoB.Settings.get('shake') / 100; if (k <= 0) return; const t = Math.min(1, amount * k);
      if (t >= this.trauma) { this.trauma = t; this._sh = SHAKE[kind] || (amount < 0.3 ? SHAKE.light : SHAKE.heavy); }
      if (kx || ky) { const m = 660 * k; this.kickVX = AoB.clamp(this.kickVX + kx * m, -1000, 1000); this.kickVY = AoB.clamp(this.kickVY + ky * m, -1000, 1000); }   // velocidade, não posição: a câmera é empurrada e volta como mola
    },
    /** Deslocamento do tremor agora. Ruído SUAVE no tempo real (senos que não se repetem juntos): antes era um sorteio por quadro, que
     *  parecia chuvisco e mudava de cara entre telas de 60 e de 120 Hz. */
    _shakeXY(out) {
      const tr = this.trauma * this.trauma, S = this._sh || SHAKE.heavy, t = this._shT * S.f, n = (a, b, p) => Math.sin(t * a + p) * 0.62 + Math.sin(t * b + p * 2.3) * 0.38;
      out.x = n(1, 1.73, 0.4) * tr * S.x + this.kickX; out.y = n(1.13, 1.91, 2.1) * tr * S.y + this.kickY; return out;
    },
    punchZoom(a) { if (AoB.Settings.get('reduceMotion')) return; this.punch = Math.max(this.punch, a); },
    /** Congela o mundo por alguns milissegundos num impacto. Só o mundo: UI e sons seguem em tempo real. */
    hitstop(ms) { if (AoB.Settings.get('reduceMotion')) ms *= 0.4; this.hitstopT = Math.max(this.hitstopT, ms / 1000); },
    slowmo(scale, sec) { if (AoB.Settings.get('reduceMotion')) return; this.timeScale = scale; this._slowT = sec; },

    // ---------- cenas ----------
    /** Troca de cena com íris. cx/cy (0..1) = de onde a íris fecha/abre (ex.: o prédio em que se entrou). */
    go(id, params, o = {}) {
      return new Promise(resolve => {
        if (this.busy) { resolve(false); return; }
        const factory = AoB.Scenes[id]; if (!factory) { this.fail(new Error('Cena inexistente: ' + id), 'go'); resolve(false); return; }
        this.crumb('cena → ' + id); this.busy = true;
        const swap = () => {
          try {
            if (this.scene && this.scene.exit) this.scene.exit();
            const sc = typeof factory === 'function' ? factory() : factory;
            this.scene = sc; this.sceneId = id; this.sceneParams = params; this.trauma = 0; this.kickX = this.kickY = this.kickVX = this.kickVY = 0; this.hitstopT = 0; this.timeScale = 1;
            AoB.Input.releaseAll(); AoB.Input.blocked = 0 + AoB.UI.stack.length;
            if (AoB.qa && AoB.qaThrow === 'enter') { AoB.qaThrow = null; throw new Error('QA: erro proposital ao entrar na cena'); }
            if (sc.enter) sc.enter(params || {}, this);
            if (sc.resize) sc.resize(this.w, this.h);
            this.sharp.scene(); doc.body.dataset.scene = id; AoB.bus.emit('scene', id);
          } catch (e) { this.fail(e, 'entrada da cena ' + id); }
        };
        if (o.instant || !this.scene) { swap(); this.busy = false; this.iris = null; resolve(true); return; }
        const quick = AoB.Settings.get('reduceMotion');
        this.iris = { phase: 'close', t: 0, dur: quick ? 0.12 : (o.dur || 0.34), cx: o.cx === undefined ? 0.5 : o.cx, cy: o.cy === undefined ? 0.5 : o.cy, fade: quick,
          done: () => { swap(); this.iris = { phase: 'open', t: 0, dur: quick ? 0.12 : (o.dur || 0.34) * 1.15, cx: o.cx === undefined ? 0.5 : o.cx, cy: o.cy === undefined ? 0.5 : o.cy, fade: quick, done: () => { this.iris = null; this.busy = false; resolve(true); } }; } };
        AoB.Audio.play(o.sound || 'swing_light', { vol: 0.32, rate: 0.7 });
      });
    },

    /** Escurece, roda `mid` (troca de dia, de cidade…) no escuro e clareia. Resolve quando a tela voltou. */
    fade(dur, mid) {
      return new Promise(resolve => {
        if (this.busy) { try { mid && mid(); } catch (e) { this.fail(e, 'transição'); } resolve(false); return; }
        this.busy = true; const half = Math.max(0.1, (AoB.Settings.get('reduceMotion') ? 0.25 : dur) / 2);
        this.iris = { phase: 'close', t: 0, dur: half, cx: 0.5, cy: 0.5, fade: true, done: () => {
          try { mid && mid(); } catch (e) { this.fail(e, 'transição'); }
          this.iris = { phase: 'open', t: 0, dur: half, cx: 0.5, cy: 0.5, fade: true, done: () => { this.iris = null; this.busy = false; resolve(true); } };
        } };
      });
    },

    // ---------- laço ----------
    _loop(now) {
      this._raf = requestAnimationFrame(t => this._loop(t));
      let dt = (now - this._last) / 1000; this._last = now; if (!(dt > 0)) return; if (dt > 0.25) dt = 0.25;
      const t0 = performance.now();
      try {
        Gfx.tick(now);
        AoB.Input.poll();
        if (!this.halted) this._advance(dt);
        // mudar o tamanho apaga a tela: trocar depois do desenho mostrava um quadro preto a cada queda de resolução, bem no aparelho mais fraco
        if (this._dprNext) { this._dprCap = this._dprNext; this._dprNext = 0; this.resize(); }
        this._draw();
      } catch (e) { this.fail(e, 'laço'); }
      const work = performance.now() - t0; this._perf(work, dt * 1000);
      this._adaptDpr(dt * 1000, work);
    },
    _advance(dt) {
      this.frame++;
      // UI e efeitos em tempo real: continuam durante hit-stop e câmera lenta
      this.trauma = Math.max(0, this.trauma - dt * (this._sh || SHAKE.heavy).decay); this.punch = Math.max(0, this.punch - dt * 1.8); this._shT += dt;
      // empurrão como mola amortecida: passa um pouco do ponto e assenta. Em passos curtos para dar igual em qualquer taxa de quadros
      if (this.kickX || this.kickY || this.kickVX || this.kickVY) {
        for (let left = Math.min(dt, 0.1); left > 1e-6;) { const s = Math.min(left, 1 / 240); left -= s; this.kickVX += (-620 * this.kickX - 30 * this.kickVX) * s; this.kickVY += (-620 * this.kickY - 30 * this.kickVY) * s; this.kickX += this.kickVX * s; this.kickY += this.kickVY * s; }
        if (Math.abs(this.kickX) + Math.abs(this.kickY) < 0.05 && Math.abs(this.kickVX) + Math.abs(this.kickVY) < 2) this.kickX = this.kickY = this.kickVX = this.kickVY = 0;
      }
      if (this._slowT > 0) { this._slowT -= dt; if (this._slowT <= 0) this.timeScale = 1; }
      if (this.iris) this._stepIris(dt);
      if (this._pauseReasons.size) { AoB.Input.step(); AoB.UI.pollNav(); return; }
      if (this.hitstopT > 0) { this.hitstopT -= dt; AoB.Input.step(); AoB.UI.pollNav(); return; }
      this.acc += dt * this.timeScale;
      let n = 0;
      while (this.acc >= STEP && n < MAX_STEPS) {
        AoB.Input.step(); AoB.UI.pollNav();
        this.time += STEP; this.acc -= STEP; n++;
        if (this.scene && this.scene.update && !this.busy) {
          if (AoB.qa && AoB.qaThrow === 'update') { AoB.qaThrow = null; throw new Error('QA: erro proposital no update'); }
          this.scene.update(STEP, this);
        }
        if (this.halted) return;
      }
      if (n === MAX_STEPS) this.acc = 0;               // depois de uma pausa longa, descarta o atraso
    },
    _stepIris(dt) {
      const i = this.iris; i.t += dt;
      if (i.t >= i.dur) { const d = i.done; i.t = i.dur; if (d) { i.done = null; d(); } }
    },
    _draw() {
      const c = this.ctx, w = this.w, h = this.h;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.fillStyle = '#14100d'; c.fillRect(0, 0, w, h);
      if (this.scene && this.scene.draw && !this.halted) {
        // no congelamento do impacto e na pausa `acc` fica parado, então a imagem congela no ponto exato (voltar para 0 dava um tranco para trás)
        const alpha = this.acc / STEP, q = this._shakeXY(SH), sx = q.x, sy = q.y;
        const zoom = 1 + this.punch * 0.035 + 2.1 * Math.max(Math.abs(sx) / w, Math.abs(sy) / h);      // só o zoom que cobre a borda descoberta pelo tremor
        c.save(); c.translate(w / 2 + sx, h / 2 + sy); c.scale(zoom, zoom); c.translate(-w / 2, -h / 2);
        if (AoB.qa && AoB.qaThrow === 'draw') { AoB.qaThrow = null; c.restore(); throw new Error('QA: erro proposital no draw'); }
        this.scene.draw(c, alpha, w, h, this);
        c.restore();
      }
      if (this.iris) this._drawIris(c, w, h);
    },
    _drawIris(c, w, h) {
      const i = this.iris, k = AoB.clamp(i.t / i.dur, 0, 1), e = i.phase === 'close' ? AoB.easeInCubic(k) : 1 - AoB.easeOutCubic(k);   // e: 0 = aberto, 1 = fechado
      if (i.fade) { c.globalAlpha = e; c.fillStyle = '#0b0806'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; return; }
      const cx = i.cx * w, cy = i.cy * h, far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.02, r = far * (1 - e);
      c.fillStyle = '#0b0806'; c.beginPath(); c.rect(0, 0, w, h); if (r > 0.5) c.arc(cx, cy, r, 0, Math.PI * 2, true); c.fill('evenodd');
      if (r > 0.5 && r < far) { c.strokeStyle = 'rgba(224,180,92,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); }   // aro de bronze na borda
    },

    // ---------- desempenho ----------
    _perf(work, gap) {
      const p = this.perf; p.work.push(work); p.gaps.push(gap); if (p.work.length > 600) { p.work.shift(); p.gaps.shift(); }
      if (work > p.worst) { p.worst = work; p.lastWorstAt = this.time; }
      if (this.qa && this._qaEl && (++this._tick % 20 === 0)) {
        const s = this.stats(); this._qaEl.textContent = `quadro ${s.medianWork.toFixed(1)} ms · p99 ${s.p99Work.toFixed(1)} · pior ${s.worstWork.toFixed(1)} · dpr ${this.dpr} · cena ${this.sceneId} · seed ${AoB.runSeed || '-'} · erros ${this.errorCount}`;
      }
    },
    stats() {
      const w = this.perf.work.slice().sort((a, b) => a - b), n = w.length || 1;
      const q = f => w[Math.min(n - 1, Math.floor(n * f))] || 0;
      const gaps = this.perf.gaps; const avgGap = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
      return { frames: w.length, medianWork: q(0.5), p99Work: q(0.99), worstWork: w[n - 1] || 0, avgFrame: avgGap, dpr: this.dpr, dprDrops: this.perf.dprDrops };
    },
    resetStats() { this.perf.work.length = 0; this.perf.gaps.length = 0; this.perf.worst = 0; },
    /** Baixa ou devolve a resolução do desenho conforme os quadros reais (ver Nitidez). A UI é DOM e continua nítida. */
    _adaptDpr(gap, work) {
      if (this.busy || this.halted || this._pauseReasons.size || doc.hidden) return;
      const d = this.sharp.step(gap, work, this.dpr); if (!d) return;
      this._dprNext = d; this.perf.dprDrops++; this.crumb('resolução → ' + d);
    },
    _qaOverlay() { this._qaEl = AoB.el('div', { id: 'qa-overlay' }); doc.body.append(this._qaEl); },

    // ---------- erro ----------
    fail(err, where) {
      this.errorCount++;
      const info = { message: String(err && err.message || err), stack: String(err && err.stack || '').split('\n').slice(0, 6).join('\n'), where,
        version: AoB.VERSION, scene: this.sceneId, seed: AoB.runSeed || null, time: Math.round(this.time), crumbs: this.crumbs.slice(-12), ua: g.navigator.userAgent };
      this.lastError = info; try { console.error('[AoB]', where, err); } catch (e) { /* ignorado */ }
      if (this.halted) return;
      this.halted = true; this.busy = false; this.iris = null;
      AoB.Audio.silenceAmbience && AoB.Audio.silenceAmbience(); AoB.Music && AoB.Music.stop(0.4);
      this._showErrorCard(info);
    },
    _showErrorCard(info) {
      const card = doc.getElementById('error-card'); if (!card) return;
      card.querySelector('.err__msg').textContent = 'Algo deu errado nesta tela. Seu progresso salvo está intacto.';
      card.querySelector('.err__where').textContent = `${info.where} · ${info.message}`.slice(0, 180);
      card.hidden = false; requestAnimationFrame(() => card.classList.add('is-open'));
      const btnRetry = card.querySelector('[data-err=retry]'), btnMenu = card.querySelector('[data-err=menu]'), btnCopy = card.querySelector('[data-err=copy]');
      btnRetry.onclick = () => this._recover(false); btnMenu.onclick = () => this._recover(true);
      btnCopy.onclick = () => {
        const txt = JSON.stringify(this.lastError, null, 2);
        const done = () => { btnCopy.querySelector('.btn__label').textContent = 'Copiado'; };
        if (g.navigator.clipboard && g.navigator.clipboard.writeText) g.navigator.clipboard.writeText(txt).then(done, () => this._fallbackCopy(txt, done));
        else this._fallbackCopy(txt, done);
      };
      btnRetry.focus();
    },
    _fallbackCopy(txt, done) { const t = AoB.el('textarea', { style: { position: 'fixed', opacity: 0 } }); t.value = txt; doc.body.append(t); t.select(); try { doc.execCommand('copy'); done(); } catch (e) { /* ignorado */ } t.remove(); },
    async _recover(toMenu) {
      const card = doc.getElementById('error-card'); card.classList.remove('is-open'); card.hidden = true;
      this.halted = false; this.busy = false; this.iris = null; AoB.UI.closeAll(); AoB.Input.releaseAll(); AoB.Input.blocked = 0; this._pauseReasons.clear();
      const id = toMenu || !this.sceneId ? 'title' : this.sceneId, params = toMenu ? {} : this.sceneParams; this.scene = null;
      try { await this.go(id, params, { instant: true }); } catch (e) { this.fail(e, 'recuperação'); }
      if (this.halted && id !== 'title') { this.halted = false; this.scene = null; await this.go('title', {}, { instant: true }); }
    },
  };
  AoB.Engine = Engine; AoB.Nitidez = Nitidez;

  // ---------- imagens guardadas fora da tela ----------
  /* Corpo dos lutadores (atlas pintado), fundo da arena, céu e prédios da praça são pintados UMA vez num canvas fora da tela.
   * Quando o navegador perde o contexto gráfico (GPU reiniciada, computador saindo da suspensão, falta de memória de vídeo),
   * esses canvases voltam EM BRANCO e nada avisa o jogo: os lutadores ficavam só com cabelo, ombreira, cinto e arma, e a arena
   * escura (prints do usuário). Quem guarda canvas se registra aqui e repinta tudo numa perda.
   * Duas formas de perceber: o evento de contexto restaurado do canvas principal, e uma sonda de 1 px num canvas guardado que
   * precisa estar opaco (o evento não existe em todo navegador e não cobre memória esgotada). */
  const Gfx = {
    resets: 0, _subs: [], _probes: {}, _last: 0, _scratch: null, _nextCheck: 0, _suspect: null,
    /** obj.gfxReset() é chamado numa perda. Guarda referência fraca: a cena que acabou não fica presa na memória. */
    track(obj) { this._subs = this._subs.filter(r => r.deref ? r.deref() : r); this._subs.push(g.WeakRef ? new g.WeakRef(obj) : obj); return obj; },
    /** Um pixel (x, y) de um canvas guardado que precisa estar opaco. Uma sonda por nome; a mais nova substitui.
     *  cv pode ser uma função que devolve [canvas, x, y] na hora da sonda (para caches cujo conteúdo muda, como os atlas do corpo). */
    probe(name, cv, x, y) { this._probes[name] = typeof cv === 'function' ? { fn: cv } : { ref: g.WeakRef ? new g.WeakRef(cv) : cv, x: x | 0, y: y | 0 }; },
    /** true se alguma sonda voltou transparente (e então já repintou tudo). */
    check(why) {
      const sc = this._scratch || (this._scratch = AoB.canvas(1, 1)), q = sc.getContext('2d');
      for (const k in this._probes) {
        const pr = this._probes[k];
        let list;
        if (pr.fn) { const got = pr.fn(); list = !got ? [] : Array.isArray(got[0]) ? got : [got]; }       // a função pode devolver um alvo ou uma lista
        else { const cv = pr.ref.deref ? pr.ref.deref() : pr.ref; if (!cv) { delete this._probes[k]; continue; } list = [[cv, pr.x, pr.y]]; }
        for (const [cv, x, y] of list) {
          if (!cv || !cv.width || !cv.height) continue;
          let blank;
          // um canvas cujo contexto morreu pode recusar a leitura: isso também conta como perdido (antes a sonda só esperava a próxima vez)
          try { q.clearRect(0, 0, 1, 1); q.drawImage(cv, x | 0, y | 0, 1, 1, 0, 0, 1, 1); blank = q.getImageData(0, 0, 1, 1).data[3] === 0; } catch (e) { blank = true; }
          if (blank) {
            // confere duas vezes (0,4 s depois) antes de repintar: logo após uma queda da placa de vídeo a leitura pode falhar por
            // um instante mesmo com a pintura intacta, e repintar tudo à toa é um engasgo
            if (this._suspect !== k) { this._suspect = k; this._nextCheck = performance.now() + 400; return false; }
            this._suspect = null; this.reset(why + ': ' + k + ' em branco'); return true;
          }
        }
      }
      this._suspect = null;
      return false;
    },
    reset(why) {
      const now = performance.now(); if (now - this._last < 800) return; this._last = now; this.resets++;
      console.warn('[gráficos] repintando imagens guardadas (' + why + ')'); Engine.crumb('gfx reset: ' + why);
      AoB.bus.emit('gfx-reset');
      this._subs = this._subs.filter(r => { const o = r.deref ? r.deref() : r; if (o && o.gfxReset) { try { o.gfxReset(); } catch (e) { console.error('[gráficos]', e); } } return !!o; });
    },
    /** Chamado pelo laço: uma sonda a cada 3 s (custa uma leitura de 1 px). */
    tick(now) { if (now < this._nextCheck) return; this._nextCheck = now + 3000; this.check('sonda'); },
  };
  AoB.Gfx = Gfx;

  /** Carregador de scripts em sequência (o título aparece antes do resto do jogo terminar de carregar). */
  AoB.loadScripts = function (list) {
    return list.reduce((p, src) => p.then(() => new Promise((res, rej) => {
      const s = doc.createElement('script'); s.src = AoB.v(src); s.async = false; s.onload = res; s.onerror = () => rej(new Error('Falha ao carregar ' + src)); doc.head.append(s);
    })), Promise.resolve());
  };
})(typeof window !== 'undefined' ? window : globalThis);
