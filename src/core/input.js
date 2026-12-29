/* Entrada — o código do jogo lê AÇÕES, nunca teclas cruas (seção 10 da régua).
 * Teclado (teclas físicas, `KeyboardEvent.code`), mouse/toque, gamepad e joystick virtual passam todos por aqui. */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const doc = g.document;

  const ACTIONS = ['left', 'right', 'up', 'down', 'run', 'interact', 'confirm', 'cancel', 'item', 'sheet', 'map', 'throw', 'mount', 'swap',
    'skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill6', 'fuga', 'salto', 'reload', 'spells'];
  const LABELS = {
    left: 'Esquerda / Recuar', right: 'Direita / Avançar', up: 'Cima / Segurar posição', down: 'Baixo / Guardar',
    run: 'Correr', interact: 'Interagir', confirm: 'Confirmar / Golpear', cancel: 'Voltar / Pausar',
    item: 'Itens', sheet: 'Ficha do herói', map: 'Mapa do mundo', throw: 'Arremessar', mount: 'Montar / Apear', swap: 'Trocar de arma',
    skill1: 'Habilidade 1', skill2: 'Habilidade 2', skill3: 'Habilidade 3', skill4: 'Habilidade 4', skill5: 'Habilidade 5', skill6: 'Habilidade 6',
    fuga: 'Feitiço: Fuga', salto: 'Feitiço: Salto', reload: 'Feitiço: Recarregar', spells: 'Abrir os feitiços',
  };
  const DEFAULT_BINDINGS = {
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
    run: ['ShiftLeft', 'ShiftRight'], interact: ['KeyE'], confirm: ['Space', 'Enter'], cancel: ['Escape'],
    item: ['KeyI'], sheet: ['Tab'], map: ['KeyM'], throw: ['KeyR'], mount: ['KeyF'], swap: ['KeyQ'],
    skill1: ['Digit1'], skill2: ['Digit2'], skill3: ['Digit3'], skill4: ['Digit4'], skill5: ['Digit5'], skill6: ['Digit6'],
    fuga: ['KeyZ'], salto: ['KeyX'], reload: ['KeyC'], spells: ['KeyV'],
  };
  const PAD_NAMES = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Select', 9: 'Start', 10: 'L3', 11: 'R3', 12: '↑', 13: '↓', 14: '←', 15: '→' };
  // L3 (aperta o direcional esquerdo) troca de arma: LB e RB já são Correr, e na luta o polegar está no direcional
  const PAD_MAP = { 0: 'confirm', 1: 'cancel', 2: 'interact', 3: 'item', 9: 'cancel', 8: 'sheet', 10: 'swap', 11: 'spells', 5: 'throw', 6: 'map', 7: 'mount', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  const DEADZONE = 0.18;

  const Input = {
    ACTIONS, LABELS, DEFAULT_BINDINGS,
    bindings: AoB.clone(DEFAULT_BINDINGS),
    mode: 'kbd',                 // 'kbd' | 'touch' | 'pad' — decide a legenda dos prompts
    blocked: 0,                  // >0 enquanto um painel/modal está aberto: o mundo não lê o teclado
    _heldCodes: new Set(),
    _queued: new Set(),          // pressionamentos recebidos desde o último passo fixo
    _pressed: new Set(),         // pressionamentos entregues ao passo atual
    _released: new Set(),
    _queuedRel: new Set(),
    _padHeld: new Set(),
    _touchHeld: new Set(),
    _stick: { x: 0, y: 0, id: null },
    _runLatched: false,
    _padAxis: { x: 0, y: 0 },
    _layout: null,               // mapa tecla → caractere do layout do teclado do jogador
    _rebind: null,

    init() {
      const saved = AoB.Settings.get('bindings');
      if (saved && typeof saved === 'object') {
        for (const a of ACTIONS) if (Array.isArray(saved[a]) && saved[a].every(c => typeof c === 'string')) this.bindings[a] = saved[a].slice(0, 3);
      }
      try {
        if (g.navigator.keyboard && g.navigator.keyboard.getLayoutMap) g.navigator.keyboard.getLayoutMap().then(m => { this._layout = m; });
      } catch (e) { /* sem suporte */ }
      doc.addEventListener('keydown', e => this._onKey(e, true), true);
      doc.addEventListener('keyup', e => this._onKey(e, false), true);
      g.addEventListener('blur', () => this.releaseAll());
      doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.releaseAll(); });
      this._initTouch();
    },

    // ---------- teclado ----------
    _actionsFor(code) { const out = []; for (const a of ACTIONS) if (this.bindings[a].includes(code)) out.push(a); return out; },
    _typingTarget(e) {
      const t = e.target; if (!t || !t.tagName) return false;
      const n = t.tagName;
      return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || t.isContentEditable;
    },
    _onKey(e, down) {
      if (this._rebind && down) { this._finishRebind(e); return; }
      if (this._typingTarget(e)) return;
      if (down && !e.repeat) { this.mode = 'kbd'; doc.body && (doc.body.dataset.input = 'kbd'); }
      const acts = this._actionsFor(e.code);
      if (!acts.length) return;
      // Um botão focado já trata Espaço/Enter sozinho: não deixar o jogo agir duas vezes.
      const onButton = e.target && e.target.tagName === 'BUTTON';
      const isActivate = e.code === 'Space' || e.code === 'Enter';
      if (onButton && isActivate) return;
      if (e.code === 'Tab' || acts.includes('confirm') || acts.some(a => /^(left|right|up|down)$/.test(a))) {
        if (!onButton || e.code !== 'Tab') e.preventDefault();
      }
      if (down) {
        if (e.repeat) return;
        this._heldCodes.add(e.code);
        for (const a of acts) { this._queued.add(a); if (a === 'run' && AoB.Settings.get('toggleRun')) this._runLatched = !this._runLatched; }
      } else {
        this._heldCodes.delete(e.code);
        for (const a of acts) this._queuedRel.add(a);
      }
    },
    releaseAll() {
      this._heldCodes.clear(); this._padHeld.clear(); this._touchHeld.clear();
      this._queued.clear(); this._queuedRel.clear(); this._stick.x = this._stick.y = 0; this._stick.id = null;
      const knob = doc && doc.getElementById('stick-knob'); if (knob) knob.style.transform = '';
      AoB.bus.emit('input-blur');
    },

    // ---------- consulta ----------
    _isHeld(a) {
      if (this.blocked > 0 && a !== 'cancel') return false;
      for (const c of this.bindings[a]) if (this._heldCodes.has(c)) return true;
      return this._padHeld.has(a) || this._touchHeld.has(a);
    },
    down(a) { if (a === 'run' && AoB.Settings.get('toggleRun')) return this._runLatched && this.blocked === 0; return this._isHeld(a); },
    pressed(a) { return this.blocked === 0 && this._pressed.has(a); },
    pressedAlways(a) { return this._pressed.has(a); },
    released(a) { return this._released.has(a); },
    // Eixo analógico/teclado com diagonal normalizada (nunca mais rápido que a reta).
    axis() {
      let x = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
      let y = (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
      if (this.blocked === 0) { x += this._padAxis.x + this._stick.x; y += this._padAxis.y + this._stick.y; }
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      return { x, y };
    },
    // Chamado uma vez por passo fixo: entrega os pressionamentos acumulados sem perder nem contar em dobro.
    step() {
      this._pressed = this._queued; this._queued = new Set();
      this._released = this._queuedRel; this._queuedRel = new Set();
      // com painel aberto só passam Voltar e Mapa (a tecla do mapa também o fecha: src/core/ui.js, pollNav); o jogo lê pressed(), que exige blocked 0
      if (this.blocked > 0) { for (const a of Array.from(this._pressed)) if (a !== 'cancel' && a !== 'map') this._pressed.delete(a); }
    },
    consume(a) { this._pressed.delete(a); },
    setBlocked(delta) { this.blocked = Math.max(0, this.blocked + delta); },

    // ---------- gamepad ----------
    poll() {
      let pad = null;
      try { const pads = g.navigator.getGamepads ? g.navigator.getGamepads() : []; for (const p of pads) if (p && p.connected) { pad = p; break; } } catch (e) { /* ignora */ }
      if (!pad) { this._padAxis.x = this._padAxis.y = 0; if (this._padHeld.size) this._padHeld.clear(); return; }
      let x = pad.axes[0] || 0, y = pad.axes[1] || 0;
      const m = Math.hypot(x, y);
      if (m < DEADZONE) { x = y = 0; } else { const s = (m - DEADZONE) / (1 - DEADZONE) / m; x *= s; y *= s; } // zona morta circular reescalada
      this._padAxis.x = x; this._padAxis.y = y;
      const now = new Set();
      for (const idx in PAD_MAP) { const b = pad.buttons[idx]; if (b && b.pressed) now.add(PAD_MAP[idx]); }
      if ((pad.buttons[4] && pad.buttons[4].pressed) || (pad.buttons[5] && pad.buttons[5].pressed)) now.add('run');
      for (const a of now) if (!this._padHeld.has(a)) { this._queued.add(a); this.mode = 'pad'; doc.body.dataset.input = 'pad'; if (a === 'run' && AoB.Settings.get('toggleRun')) this._runLatched = !this._runLatched; }
      for (const a of this._padHeld) if (!now.has(a)) this._queuedRel.add(a);
      this._padHeld = now;
    },
    rumble(strength = 0.5, ms = 120) {
      try {
        const pads = g.navigator.getGamepads ? g.navigator.getGamepads() : [];
        for (const p of pads) if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 });
      } catch (e) { /* sem rumble */ }
    },

    // ---------- toque ----------
    _initTouch() {
      const zone = doc.getElementById('stick-zone'), knob = doc.getElementById('stick-knob');
      const radius = 56;
      const st = this._stick;
      const upd = (e) => {
        const r = zone.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > radius) { dx = dx / len * radius; dy = dy / len * radius; }
        let nx = dx / radius, ny = dy / radius;
        const m = Math.hypot(nx, ny);
        if (m < 0.2) { nx = ny = 0; } else { const s = (m - 0.2) / 0.8 / m; nx *= s; ny *= s; }
        st.x = nx; st.y = ny;
        if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      if (zone) {
        zone.addEventListener('pointerdown', e => { if (st.id !== null) return; st.id = e.pointerId; zone.setPointerCapture(e.pointerId); upd(e); e.preventDefault(); });
        zone.addEventListener('pointermove', e => { if (e.pointerId === st.id) upd(e); });
        const end = e => { if (e.pointerId !== st.id) return; st.id = null; st.x = st.y = 0; if (knob) knob.style.transform = ''; };
        zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
      }
      for (const b of doc.querySelectorAll('[data-act]')) {
        const a = b.dataset.act;
        b.addEventListener('pointerdown', e => {
          e.preventDefault(); b.setPointerCapture(e.pointerId);
          this._touchHeld.add(a); this._queued.add(a);
          if (a === 'run' && AoB.Settings.get('toggleRun')) this._runLatched = !this._runLatched;
          b.classList.add('is-down'); AoB.Audio && AoB.Audio.play('ui_click');
        });
        const up = () => { this._touchHeld.delete(a); this._queuedRel.add(a); b.classList.remove('is-down'); };
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      }
      doc.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch') { this.mode = 'touch'; doc.body.dataset.input = 'touch'; }
        else if (e.pointerType === 'mouse' && this.mode === 'touch') { this.mode = 'kbd'; doc.body.dataset.input = 'kbd'; }
      }, true);
    },
    setTouchLayout(name) { // 'hub' | 'none'
      const root = doc.getElementById('touch-controls'); if (root) root.dataset.layout = name || 'none';
    },

    // ---------- rótulos e remapeamento ----------
    keyLabel(code) {
      if (!code) return '—';
      const map = { Space: 'Espaço', Enter: 'Enter', Escape: 'Esc', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Tab: 'Tab', Backspace: '⌫', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
      if (map[code]) return map[code];
      if (this._layout && this._layout.get(code)) return this._layout.get(code).toUpperCase();
      if (code.startsWith('Key')) return code.slice(3);
      if (code.startsWith('Digit')) return code.slice(5);
      return code;
    },
    label(action) {
      // no controle: o nome do botão como vem impresso nele (antes o direcional saía "B14" e Correr saía vazio)
      if (this.mode === 'pad') { if (action === 'run') return 'LB'; const i = Object.keys(PAD_MAP).find(k => PAD_MAP[k] === action); return i !== undefined ? PAD_NAMES[i] || `B${i}` : ''; }
      const b = this.bindings[action]; return b && b[0] ? this.keyLabel(b[0]) : '';
    },
    startRebind(action, slot, done) { this._rebind = { action, slot, done }; },
    cancelRebind() { this._rebind = null; },
    _finishRebind(e) {
      e.preventDefault(); e.stopPropagation();
      const rb = this._rebind; this._rebind = null;
      if (e.code === 'Escape') { rb.done && rb.done(null); return; }
      const code = e.code, a = rb.action, old = this.bindings[a][rb.slot] || null;
      let swapped = null;
      for (const other of ACTIONS) { // conflito: a outra ação recebe a tecla antiga (troca)
        if (other === a) continue;
        const i = this.bindings[other].indexOf(code);
        if (i >= 0) { if (old) this.bindings[other][i] = old; else this.bindings[other].splice(i, 1); swapped = other; }
      }
      this.bindings[a][rb.slot] = code;
      this.bindings[a] = this.bindings[a].filter(Boolean);
      this._persist();
      rb.done && rb.done({ code, swapped });
    },
    resetBindings() { this.bindings = AoB.clone(DEFAULT_BINDINGS); this._persist(); },
    _persist() { AoB.Settings.set('bindings', AoB.clone(this.bindings)); },
  };
  AoB.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
