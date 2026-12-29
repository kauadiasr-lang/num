/* Kit de interface (DOM) — painéis, botões, toasts, faixas, barras, navegação por teclado/gamepad.
 * Todo elemento tem entrada, mudança e saída animadas e um som próprio (seção 9c da régua). */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, I = () => AoB.Icons;

  const UI = {
    stack: [],            // modais abertos (o de cima recebe foco/Esc)
    _toasts: [],
    _tipEl: null,
    root: null, panels: null,

    init() {
      this.root = doc.getElementById('app'); this.panels = doc.getElementById('panels');
      this.toasts = doc.getElementById('toasts'); this.capEl = doc.getElementById('caption'); this.bannerEl = doc.getElementById('banner');
      this._tipEl = el('div', { id: 'tooltip', role: 'tooltip' }); doc.body.append(this._tipEl);
      // sons de botão por delegação: vale para tudo que for criado depois
      let lastHover = null;
      doc.addEventListener('pointerover', e => {
        const b = e.target.closest && e.target.closest('.btn,[data-sfx]');
        if (!b || b === lastHover || e.pointerType === 'touch') return; lastHover = b;
        if (!b.disabled && b.dataset.sfx !== 'none') AoB.Audio.play('ui_hover', { vol: 0.7, minGap: 0.05 });
      });
      doc.addEventListener('pointerout', e => { if (lastHover && !lastHover.contains(e.relatedTarget)) lastHover = null; });
      doc.addEventListener('click', e => {
        if (this._held && this._held.contains(e.target)) { this._held = null; e.preventDefault(); e.stopImmediatePropagation(); return; }   // segurou para ler: soltar não age
        const b = e.target.closest && e.target.closest('.btn,[data-sfx]'); if (!b) return;
        if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); e.stopImmediatePropagation(); AoB.Audio.play('ui_deny'); this.shake(b); const why = b.dataset.why; if (why) this.toast(why, { icon: 'lock', kind: 'warn' }); return; }
        const sfx = b.dataset.sfx; if (sfx === 'none') return;
        AoB.Audio.play(sfx ? 'ui_' + sfx : 'ui_click', { vol: 0.9 });
      }, true);
      doc.addEventListener('focusin', e => { if (!this._quiet && !(doc.body.dataset.input === 'touch' && this._inFightBar(e.target))) this._tipFor(e.target); }); doc.addEventListener('focusout', () => this.hideTip());
      doc.addEventListener('pointerover', e => { if (e.pointerType !== 'touch' || !this._inFightBar(e.target)) this._tipFor(e.target); });
      doc.addEventListener('pointerout', e => { if (!(e.pointerType === 'touch' && this._tipStays(e.target)) && (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-tip]'))) this.hideTip(); });
      this._touchTips();
      AoB.bus.on('caption', t => this.caption(t));
      // gravação recusada pelo navegador (as duas casas do save): o aviso fica bastante tempo e diz o que fazer
      AoB.bus.on('storage-fail', () => { if (!this._warnedStorage) { this._warnedStorage = true; this.toast('O navegador recusou gravar o jogo: o progresso desta sessão pode se perder. Use "Baixar cópia" em Seus heróis (título) para guardar o herói num arquivo.', { icon: 'info', kind: 'bad', ms: 14000 }); } });
      AoB.bus.on('storage-full', () => { if (!this._warnedFull) { this._warnedFull = true; this.toast('O espaço comum do site está cheio (outros projetos no mesmo endereço). O herói foi gravado na cópia de segurança do navegador.', { icon: 'info', kind: 'warn', ms: 9000 }); } });
      AoB.bus.on('saved', () => this.saveIcon());
    },

    // ---------- botões e blocos ----------
    btn(label, o = {}) {
      const b = el('button', { class: `btn ${o.variant ? 'btn--' + o.variant : ''} ${o.cls || ''}`, type: 'button', 'data-sfx': o.sfx || null, 'aria-disabled': o.disabled ? 'true' : null, 'data-why': o.why || null, 'data-tip': o.tip || null, title: null, onclick: o.onClick });
      if (o.icon) b.insertAdjacentHTML('beforeend', I().svg(o.icon, o.iconSize || 18, 'btn__ico'));
      b.append(el('span', { class: 'btn__label' }, label));
      if (o.key) b.append(this.keycap(o.key));
      return b;
    },
    iconBtn(icon, label, onClick, o = {}) {
      const b = el('button', { class: `btn btn--icon ${o.cls || ''}`, type: 'button', 'aria-label': label, 'data-tip': label, 'data-sfx': o.sfx || null, onclick: onClick });
      b.innerHTML = I().svg(icon, o.size || 20); return b;
    },
    // ---------- jogos de tempo ----------
    /** Aperto que vale quando o dedo DESCE. O 'click' só sai quando ele sobe (~100 ms depois), e a essa altura o ponteiro já saiu
     *  da faixa. fn(ts) recebe o carimbo do próprio evento. */
    onPress(node, fn) {
      node.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); fn(e.timeStamp); });
      node.addEventListener('click', e => { if (e.detail === 0) fn(e.timeStamp); });   // sem ponteiro: leitor de tela, teste
    },
    /** Teclas de um jogo de tempo: valem na descida, e a subida é engolida (o Espaço "clicaria" no botão em foco). → desliga() */
    pressKeys(target, fn, match = e => e.code === 'Space' || e.code === 'Enter') {
      const on = e => { if (!match(e)) return; e.preventDefault(); if (e.type === 'keydown' && !e.repeat) fn(e.timeStamp); };
      target.addEventListener('keydown', on); target.addEventListener('keyup', on);
      return () => { target.removeEventListener('keydown', on); target.removeEventListener('keyup', on); };
    },
    /** Legenda da tecla vinculada à ação (some no toque, vira botão do pad no controle). */
    keycap(action) {
      const k = el('kbd', { class: 'keycap', 'data-action': action }); k.textContent = AoB.Input.label(action); return k;
    },
    refreshKeycaps(root = doc) { for (const k of root.querySelectorAll('kbd[data-action]')) k.textContent = AoB.Input.label(k.dataset.action); },
    chip(icon, text, cls = '', tip) { const c = el('span', { class: `chip ${cls}` }); if (tip) c.dataset.tip = tip; if (icon) c.insertAdjacentHTML('beforeend', I().svg(icon, 15)); c.append(el('span', { class: 'chip__t' }, text)); return c; },
    shake(node) { node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); },

    // ---------- painéis modais ----------
    /** open({ id, title, icon, body: Node|string, footer: Node[], width, closable, onClose, cls }) → { el, body, close } */
    /** Tema do painel pelo id (css/themes.css): cada lugar com o seu material, para os menus não serem todos a mesma tela.
     *  d.theme manda; sem tema, o mármore e bronze de sempre (pausa, slots, créditos, resultado). */
    THEME_OF: { tavern: 'tavern', board: 'board', job: 'board', school: 'school', arena: 'arena', bank: 'bank', gate: 'gate', beco: 'beco', stable: 'stable',
      forge: 'forge', sprout: 'sprout', heart: 'grove', spirit: 'grove', sheet: 'sheet', guide: 'guide', enc: 'camp', 'enc-shop': 'camp', 'enc-due': 'camp', worldmap: 'map' },
    /** Som de abrir de cada tema (todos reaproveitados): a porta da taverna, o papel do quadro, a bigorna... Sem entrada, o 'ui_open'. */
    THEME_SFX: { tavern: ['door_open', 0.45], board: ['shuffle', 0.55], smith: ['forge', 0.3], armorer: ['equip', 0.5], arcane: ['star', 0.4],
      school: ['swing_light', 0.35], arena: ['drum_deep', 0.45], bank: ['coin', 0.4], gate: ['latch', 0.5], beco: ['step_stone', 0.45], stable: ['snort', 0.35],
      sheet: ['equip', 0.35], guide: ['shuffle', 0.45], grove: ['step_grass', 0.45], camp: ['step_dirt', 0.4], map: ['shuffle', 0.5],
      necro: ['rubble', 0.3], mask: ['shuffle', 0.4], sea: ['door_open', 0.35], snow: ['step_stone', 0.4], sun: ['fire', 0.35], monk: ['latch', 0.3] },
    open(d) {
      if (d.id) { const ex = this.stack.find(s => s.id === d.id); if (ex) return ex; }
      const theme = d.theme || this.THEME_OF[d.id] || '';
      const body = el('div', { class: 'panel__body' });
      if (typeof d.body === 'string') body.innerHTML = d.body; else if (d.body) body.append(d.body);
      const head = el('header', { class: 'panel__head' },
        d.icon ? el('span', { class: 'panel__icon', html: I().svg(d.icon, 22) }) : null,
        el('h2', { class: 'panel__title' }, d.title || ''),
        d.closable === false ? null : this.iconBtn('close', 'Fechar', () => h.close(), { sfx: 'back', size: 18 }));
      const foot = d.footer && d.footer.length ? el('footer', { class: 'panel__foot' }, d.footer) : null;
      const panel = el('section', { class: `panel ${d.cls || ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': d.title || 'Painel', style: d.width ? { '--panel-w': d.width } : null }, head, body, foot);
      const wrap = el('div', { class: 'modal', 'data-id': d.id || '' }, panel);
      if (theme) wrap.dataset.theme = theme;
      wrap.addEventListener('pointerdown', e => { if (e.target === wrap && d.closable !== false && d.dismissOutside !== false) h.close(); });
      this.panels.append(wrap);
      const h = { id: d.id, el: panel, wrap, body, theme, closable: d.closable !== false, onClose: d.onClose, closed: false,
        close: () => this.close(h), setTitle: t => { head.querySelector('.panel__title').textContent = t; } };
      this.stack.push(h);
      AoB.Input.setBlocked(+1); doc.body.classList.add('has-modal'); AoB.Audio.duck(true);
      if (!d.silent) { const sx = !d.inherit && this.THEME_SFX[theme]; AoB.Audio.play(sx ? sx[0] : 'ui_open', sx ? { vol: sx[1] } : undefined); }
      requestAnimationFrame(() => { wrap.classList.add('is-open'); this.focusFirst(panel); });
      return h;
    },
    close(h) {
      if (!h || h.closed) return; h.closed = true;
      const i = this.stack.indexOf(h); if (i >= 0) this.stack.splice(i, 1);
      h.wrap.classList.remove('is-open'); h.wrap.classList.add('is-closing');
      AoB.Input.setBlocked(-1); AoB.Audio.play('ui_close', { vol: 0.8 });
      if (!this.stack.length) { doc.body.classList.remove('has-modal'); AoB.Audio.duck(false); }
      g.setTimeout(() => h.wrap.remove(), AoB.Settings.get('reduceMotion') ? 0 : 180);
      if (h.onClose) h.onClose();
      const top = this.stack[this.stack.length - 1]; if (top) this.focusFirst(top.el);
    },
    closeAll() { for (const h of this.stack.slice().reverse()) this.close(h); },
    top() { return this.stack[this.stack.length - 1] || null; },
    focusFirst(root) {
      const f = root.querySelector('[autofocus],.btn--primary:not([aria-disabled="true"]),.btn:not([aria-disabled="true"]):not(.btn--icon),input,button');
      if (f && AoB.Input.mode !== 'touch') this.focusQuiet(f);
    },
    confirm(o) {
      return new Promise(res => {
        let done = false; const fin = v => { if (!done) { done = true; res(v); } };
        const yes = this.btn(o.yes || 'Confirmar', { variant: o.danger ? 'danger' : 'primary', onClick: () => { fin(true); h.close(); } });
        const no = this.btn(o.no || 'Cancelar', { variant: 'ghost', sfx: 'back', onClick: () => { fin(false); h.close(); } });
        // a pergunta usa o tema do painel de baixo ("Vender item raro?" na Ferraria continua na Ferraria), com o som comum
        const under = this.top();
        const h = this.open({ title: o.title, icon: o.icon || 'info', width: '26rem', body: o.extra ? el('div', { class: 'stack' }, el('p', { class: 'prose' }, o.text), o.extra) : el('p', { class: 'prose' }, o.text), footer: o.danger ? [no, yes] : [yes, no], onClose: () => fin(false), cls: 'panel--small', theme: o.theme || (under && under.theme), inherit: true });
      });
    },
    // Navegação espacial: setas/direcional movem o foco; no controle, "confirmar" aciona; "voltar" fecha o painel.
    pollNav() {
      const In = AoB.Input, top = this.top();
      if (In.pressedAlways('cancel') && top && top.closable) { In.consume('cancel'); top.close(); return; }
      if (top && top.id === 'worldmap' && In.pressedAlways('map')) { In.consume('map'); top.close(); return; }   // a tecla que abre o mapa também fecha
      if (!top) return;
      for (const [a, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (In.pressedAlways(a)) this._moveFocus(top.el, dx, dy);
      if (In.mode === 'pad' && In.pressedAlways('confirm') && doc.activeElement && top.el.contains(doc.activeElement)) doc.activeElement.click();
    },
    _moveFocus(root, dx, dy) {
      const items = Array.from(root.querySelectorAll('button,[tabindex="0"],input[type=range],input[type=checkbox]')).filter(e => !e.disabled && e.offsetParent !== null);
      if (!items.length) return;
      const cur = doc.activeElement && root.contains(doc.activeElement) ? doc.activeElement : null;
      if (!cur) { items[0].focus(); return; }
      if (cur.type === 'range' && dy === 0) return; // setas ajustam o slider
      if (cur._step && dx) { if (AoB.Input.mode === 'pad') cur._step(dx); return; }   // o seletor troca de item (o teclado já trocou no keydown)
      const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bs = Infinity;
      for (const it of items) {
        if (it === cur) continue; const q = it.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy;
        const along = dx ? x * dx : y * dy, across = dx ? Math.abs(y) : Math.abs(x);
        if (along <= 2) continue; const s = along + across * 2.2; if (s < bs) { bs = s; best = it; }
      }
      if (best) { best.focus({ preventScroll: false }); AoB.Audio.play('ui_tick', { vol: 0.5, minGap: 0.03 }); }
    },

    // ---------- avisos ----------
    /** A coluna de avisos (canto de cima à direita) começa abaixo do que estiver nela: a placa do lugar, o botão de pausa e a dica
     *  de primeira vez (no celular ela é larga e entra na coluna). Medido na hora: a placa muda de altura com o clima. */
    placeToasts() {
      const box = this.toasts, par = box && box.offsetParent; if (!par) return;
      const pr = par.getBoundingClientRect(), right = box.getBoundingClientRect().right;
      const w = Math.max(220, ...this._toasts.map(t => t.offsetWidth)), left = right - w;
      let bottom = 0;
      for (const n of doc.querySelectorAll('.pz-city, #btn-pause, .coach')) {
        if (!n.offsetParent) continue; const r = n.getBoundingClientRect();
        if (r.height && r.left < right && r.right > left) bottom = Math.max(bottom, r.bottom - pr.top);
      }
      box.style.top = bottom ? `${Math.round(bottom + 8)}px` : '';
    },
    toast(text, o = {}) {
      const t = el('div', { class: `toast toast--${o.kind || 'info'}`, role: 'status' });
      if (o.icon) t.insertAdjacentHTML('beforeend', I().svg(o.icon, 18)); t.append(el('span', null, text));
      this.toasts.append(t); this._toasts.push(t); this.placeToasts();
      while (this._toasts.length > 3) { const old = this._toasts.shift(); old.remove(); }
      AoB.Audio.play('ui_toast', { vol: 0.7, minGap: 0.2 });
      requestAnimationFrame(() => t.classList.add('is-in'));
      g.setTimeout(() => { t.classList.remove('is-in'); g.setTimeout(() => { t.remove(); const i = this._toasts.indexOf(t); if (i >= 0) this._toasts.splice(i, 1); }, 260); }, o.ms || 3200);
      return t;
    },
    /** Faixa grande no centro (turno, fase, liga). Só uma por vez: a nova substitui a anterior. */
    banner(title, sub, o = {}) {
      const b = this.bannerEl; b.className = `banner banner--${o.kind || 'gold'}`; b.innerHTML = '';
      b.append(el('div', { class: 'banner__title' }, title)); if (sub) b.append(el('div', { class: 'banner__sub' }, sub));
      void b.offsetWidth; b.classList.add('is-in');
      g.clearTimeout(this._bt); this._bt = g.setTimeout(() => b.classList.remove('is-in'), o.ms || 1500);
      if (o.sfx !== false && o.sound) AoB.Audio.play(o.sound);
    },
    /** Tira a faixa da tela na hora (um painel de escolha abriu: a faixa da terra não fica por cima dele). */
    bannerOff() { g.clearTimeout(this._bt); if (this.bannerEl) this.bannerEl.classList.remove('is-in'); },
    caption(text, cls, ms) {       // cls: 'is-low' na entrada da luta, para a frase ficar ABAIXO da faixa com o nome do rival (css/game.css)
      const c = this.capEl; if (!c || !AoB.Settings.get('captions')) return; c.textContent = text; c.classList.toggle('is-low', cls === 'is-low'); c.classList.add('is-in');
      g.clearTimeout(this._ct); this._ct = g.setTimeout(() => c.classList.remove('is-in'), ms || 2200);
    },
    saveIcon() {
      let s = doc.getElementById('save-ico'); if (!s) { s = el('div', { id: 'save-ico', 'aria-hidden': 'true', html: I().svg('book', 16) + '<span>Salvo</span>' }); doc.body.append(s); }
      s.classList.remove('is-on'); void s.offsetWidth; s.classList.add('is-on');
    },

    // ---------- números e barras ----------
    countUp(node, from, to, ms = 700, o = {}) {
      const fmt = o.fmt || AoB.fmt, reduce = AoB.Settings.get('reduceMotion');
      if (reduce || from === to) { node.textContent = fmt(to); return; }
      const t0 = performance.now(); let lastTick = 0;
      const step = now => {
        const k = Math.min(1, (now - t0) / ms), e = AoB.easeOutCubic(k), v = from + (to - from) * e;
        node.textContent = fmt(v);
        if (o.sound !== false && now - lastTick > 55 && k < 1) { lastTick = now; AoB.Audio.play('ui_tick', { vol: 0.45, rate: 0.9 + 0.5 * k, minGap: 0.04 }); }
        if (k < 1) requestAnimationFrame(step); else { node.textContent = fmt(to); node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); if (o.done) o.done(); }
      };
      requestAnimationFrame(step);
    },
    /** Barra com trecho "fantasma": o que foi perdido pisca, segura ~0,3 s e então drena. */
    bar(kind, o = {}) {
      const b = el('div', { class: `bar bar--${kind} ${o.cls || ''}`, role: 'progressbar', 'aria-valuemin': '0' },
        el('div', { class: 'bar__ghost' }), el('div', { class: 'bar__fill' }), el('div', { class: 'bar__ticks' }),
        el('div', { class: 'bar__text' }));
      b._v = null; return b;
    },
    setBar(b, v, max, text) {
      const p = AoB.clamp(v / Math.max(1, max), 0, 1) * 100, fill = b.querySelector('.bar__fill'), ghost = b.querySelector('.bar__ghost');
      if (b._v === null) { fill.style.width = ghost.style.width = p + '%'; }
      else if (v < b._v) { fill.style.width = p + '%'; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); g.clearTimeout(b._gt); b._gt = g.setTimeout(() => { ghost.style.width = p + '%'; }, 320); }
      else { ghost.style.width = fill.style.width = p + '%'; if (v > b._v) { b.classList.remove('heal'); void b.offsetWidth; b.classList.add('heal'); } }
      b._v = v; b.classList.toggle('is-low', p <= 25 && p > 0);
      b.setAttribute('aria-valuenow', Math.round(v)); b.setAttribute('aria-valuemax', Math.round(max));
      b.querySelector('.bar__text').textContent = text !== undefined ? text : `${Math.ceil(v)} / ${Math.ceil(max)}`;
    },

    // ---------- dicas flutuantes ----------
    _tipFor(t) {
      const n = t && t.closest && t.closest('[data-tip]'); if (!n || !n.dataset.tip) return;
      const tip = this._tipEl; tip.innerHTML = n.dataset.tip.includes('<') ? n.dataset.tip : ''; if (!tip.innerHTML) tip.textContent = n.dataset.tip;
      tip.classList.add('is-on');
      const r = n.getBoundingClientRect(), tr = tip.getBoundingClientRect();
      let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 10; if (y < 6) y = r.bottom + 10;
      x = AoB.clamp(x, 6, g.innerWidth - tr.width - 6); tip.style.transform = `translate(${x}px, ${y}px)`;
    },
    hideTip() { g.clearTimeout(this._tipOff); this._tipEl.classList.remove('is-on'); },
    _inFightBar(t) { return !!(t && t.closest && t.closest('.cb-bar button')); },
    /** Dica que continua depois que o dedo sai: a de quem só informa (ícone de estado, selo) e a da barra de luta. Nos outros botões
     *  vale o de sempre. */
    _tipStays(t) { const n = t && t.closest && t.closest('[data-tip]'); return !!n && (!n.closest('button') || this._inFightBar(n)); },
    /** No dedo não existe "passar por cima". Tocar num botão da luta AGE, e a dica que abria junto ficava tapando o golpe: agora ali
     *  tocar age calado e SEGURAR lê sem agir. Num ícone de estado, num selo ou num botão travado da luta, o toque mostra a dica e
     *  ela fica até o próximo toque (antes, no ícone, sumia no instante em que o dedo saía). */
    _touchTips() {
      doc.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'touch') return;
        g.clearTimeout(this._holdT); g.clearTimeout(this._tipOff); this._held = null;
        const n = e.target.closest && e.target.closest('[data-tip]'); if (!n || !n.dataset.tip) { this.hideTip(); return; }
        if (!this._tipStays(n)) return;
        if (this._inFightBar(n) && n.getAttribute('aria-disabled') !== 'true') { this.hideTip(); this._holdT = g.setTimeout(() => { this._held = n; this._tipFor(n); }, 420); return; }
        this._tipFor(n); this._tipOff = g.setTimeout(() => this.hideTip(), 6000);
      }, true);
      doc.addEventListener('pointerup', () => {
        g.clearTimeout(this._holdT); if (!this._held) return;
        const n = this._held; this.hideTip(); g.setTimeout(() => { if (this._held === n) this._held = null; }, 350);   // sem 'click' depois, a trava se desfaz sozinha
      }, true);
      doc.addEventListener('pointercancel', () => { g.clearTimeout(this._holdT); this._held = null; this.hideTip(); }, true);   // o dedo virou rolagem
      doc.addEventListener('contextmenu', e => { if (this._inFightBar(e.target)) e.preventDefault(); });   // segurar não abre o menu do navegador
    },
    /** Foco dado pelo jogo (não pelo jogador) não deve abrir dica: ela cobriria a tela sem ninguém ter pedido. */
    focusQuiet(node) { this._quiet = true; try { node.focus({ preventScroll: true }); } finally { this._quiet = false; } },
    tipHtml(node, html) { node.dataset.tip = html; return node; },

    // ---------- controles de configuração ----------
    slider(o) {
      const out = el('output', { class: 'slider__val' }, o.fmt ? o.fmt(o.value) : String(o.value));
      const inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value, 'aria-label': o.label,
        oninput: e => { const v = +e.target.value; out.textContent = o.fmt ? o.fmt(v) : String(v); o.onInput && o.onInput(v); const now = performance.now(); if (now - (inp._lt || 0) > 70) { inp._lt = now; AoB.Audio.play('ui_tick', { vol: 0.5, rate: 0.8 + (v - o.min) / (o.max - o.min) * 0.6 }); } },
        onchange: e => o.onChange && o.onChange(+e.target.value) });
      return el('label', { class: 'field field--slider' }, el('span', { class: 'field__label' }, o.label), inp, out);
    },
    /** Seletor de lista longa (36 penteados não cabem em botões soltos): ‹ nome n/N ›. As setas do teclado trocam quando ele
     *  tem o foco; no controle, esquerda/direita trocam (ver _moveFocus). Dá a volta no fim da lista. */
    stepper(o) {
      const N = o.names.length; let i = Math.max(0, Math.min(N - 1, o.value | 0));
      const name = el('span', { class: 'stepper__name' }), count = el('span', { class: 'stepper__n' });
      const mid = el('div', { class: 'stepper__mid', tabindex: 0, role: 'spinbutton', 'aria-label': o.label, 'aria-valuemin': 1, 'aria-valuemax': N });
      const show = d => {
        name.textContent = o.names[i]; count.textContent = `${i + 1}/${N}`; mid.setAttribute('aria-valuenow', i + 1); mid.setAttribute('aria-valuetext', o.names[i]);
        if (d) { name.classList.remove('step-l', 'step-r'); void name.offsetWidth; name.classList.add(d > 0 ? 'step-r' : 'step-l'); }
      };
      const step = d => { i = (i + d + N) % N; show(d); AoB.Audio.play('ui_click', { rate: 0.9 + (i / Math.max(1, N - 1)) * 0.3, minGap: 0.03 }); o.onChange && o.onChange(i); };
      mid._step = step;
      mid.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
      mid.append(name, count); show(0);
      const node = el('div', { class: 'stepper' + (o.cls ? ' ' + o.cls : '') },
        this.iconBtn('chevronL', `${o.label}: anterior`, () => step(-1), { size: 16, sfx: 'none', cls: 'stepper__b' }), mid,
        this.iconBtn('chevron', `${o.label}: próximo`, () => step(1), { size: 16, sfx: 'none', cls: 'stepper__b' }));
      node.set = v => { i = Math.max(0, Math.min(N - 1, v | 0)); show(0); }; node.value = () => i;
      return node;
    },
    toggle(o) {
      const inp = el('input', { type: 'checkbox', role: 'switch', checked: o.value ? true : null, 'data-sfx': 'none',
        onchange: e => { AoB.Audio.play('ui_toggle', { rate: e.target.checked ? 1 : 0.85 }); o.onChange && o.onChange(e.target.checked); } });
      inp.checked = !!o.value;
      return el('label', { class: 'field field--toggle' }, el('span', { class: 'field__label' }, el('span', null, o.label), o.hint ? el('small', null, o.hint) : null), inp, el('span', { class: 'switch', 'aria-hidden': 'true' }));
    },
    tabs(defs, o = {}) {
      const bar = el('div', { class: 'tabs', role: 'tablist' }), ind = el('span', { class: 'tabs__ind' }), content = el('div', { class: 'tabs__content', role: 'tabpanel' });
      let cur = null; const btns = {};
      const select = (id, silent) => {
        const d = defs.find(x => x.id === id); if (!d) return; cur = id;
        for (const k in btns) { btns[k].classList.toggle('is-on', k === id); btns[k].setAttribute('aria-selected', k === id); }
        const b = btns[id]; ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`;
        content.classList.remove('swap'); void content.offsetWidth; content.classList.add('swap');
        content.innerHTML = ''; const c = d.render(); if (c) content.append(c);
        if (!silent) AoB.Audio.play('ui_tab');
        o.onChange && o.onChange(id);
      };
      for (const d of defs) { btns[d.id] = el('button', { class: 'tab', type: 'button', role: 'tab', 'data-sfx': 'none', title: d.label, 'aria-label': d.label, onclick: () => select(d.id) }, d.icon ? el('span', { html: I().svg(d.icon, 16) }) : null, el('span', { class: 'tab__label' }, d.label)); bar.append(btns[d.id]); }
      bar.append(ind);
      const node = el('div', { class: 'tabset' }, bar, content);
      node.select = select; node.current = () => cur;
      // Aba que não cabe some para fora da janela (a barra rola sem barra visível): primeiro aperta o espaço entre as letras;
      // se ainda não couber, as abas de fora mostram só o ícone (o nome fica no title e na leitura de tela) e a aberta mostra o nome.
      const fit = () => {
        if (!bar.clientWidth) return; bar.classList.remove('is-tight', 'is-icons');
        if (bar.scrollWidth > bar.clientWidth + 1) bar.classList.add('is-tight');
        if (bar.scrollWidth > bar.clientWidth + 1 && defs.every(d => d.icon)) bar.classList.add('is-icons');
      };
      node.fit = () => { fit(); if (cur) { const b = btns[cur]; ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; } };
      g.requestAnimationFrame(() => { fit(); select(o.initial || defs[0].id, true); });
      return node;
    },
  };
  AoB.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
