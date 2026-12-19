/* Painel de configurações — abre do título e da pausa. Tudo muda ao vivo (som, texto, tremor) para o jogador ver/ouvir o efeito. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, UI = AoB.UI, S = AoB.Settings, In = AoB.Input;

  function segmented(o) {
    const wrap = el('div', { class: 'field' }, el('span', { class: 'field__label' }, el('span', null, o.label), o.hint ? el('small', null, o.hint) : null));
    const grp = el('div', { class: 'row', role: 'group', 'aria-label': o.label });
    const btns = o.options.map(opt => {
      const b = UI.btn(opt.label, { variant: opt.v === o.value ? 'primary' : 'quiet', cls: 'btn--sm', onClick: () => { o.onChange(opt.v); btns.forEach((x, i) => { x.className = x.className.replace(/btn--(primary|quiet)/, o.options[i].v === opt.v ? 'btn--primary' : 'btn--quiet'); }); } });
      b.setAttribute('aria-pressed', opt.v === o.value ? 'true' : 'false'); return b;
    });
    grp.append(...btns); wrap.append(grp); return wrap;
  }
  const pct = v => Math.round(v * 100) + '%';

  function soundTab() {
    const mk = (key, label) => UI.slider({ label, min: 0, max: 100, value: Math.round(S.get(key) * 100), fmt: v => v + '%',
      onInput: v => { S.set(key, v / 100); AoB.Audio.applyVolumes(); }, onChange: () => { if (key === 'volSfx') AoB.Audio.play('coin'); if (key === 'volAmb') AoB.Audio.play('door_open', { vol: 0.5 }); } });
    return el('div', { class: 'stack' }, mk('volMaster', 'Volume geral'), mk('volMusic', 'Música'), mk('volSfx', 'Efeitos'), mk('volAmb', 'Ambiente'),
      UI.toggle({ label: 'Legendas de sons', hint: 'Mostra uma linha de texto para sons importantes (golpe pesado, trovão, torcida).', value: S.get('captions'), onChange: v => { S.set('captions', v); if (v) UI.caption('Legendas ligadas — aparecem aqui.'); } }));
  }
  function imageTab() {
    const scale = S.get('textScale');
    const list = [
      segmented({ label: 'Tamanho do texto', hint: 'Todos os painéis se ajustam.', value: scale, options: [{ v: 0.9, label: 'Pequeno' }, { v: 1, label: 'Normal' }, { v: 1.15, label: 'Grande' }, { v: 1.3, label: 'Enorme' }], onChange: v => S.set('textScale', v) }),
      UI.slider({ label: 'Intensidade do tremor de tela', min: 0, max: 100, step: 10, value: S.get('shake'), fmt: v => v + '%', onInput: v => S.set('shake', v), onChange: () => AoB.Engine.shake(0.7) }),
      UI.toggle({ label: 'Reduzir flashes', hint: 'Troca clarões de tela por brilhos suaves.', value: S.get('reduceFlash'), onChange: v => S.set('reduceFlash', v) }),
      UI.toggle({ label: 'Reduzir movimento', hint: 'Menos zoom, sem câmera lenta, painéis aparecem sem salto.', value: S.get('reduceMotion'), onChange: v => S.set('reduceMotion', v) }),
    ];
    if (g.document.documentElement.requestFullscreen) {
      list.push(UI.toggle({ label: 'Tela cheia ao tocar', hint: 'No celular, o primeiro toque ocupa a tela toda.', value: S.get('fullscreenOnTap'), onChange: v => S.set('fullscreenOnTap', v) }));
      list.push(el('div', { class: 'row' }, UI.btn('Tela cheia agora', { variant: 'ghost', icon: 'eye', cls: 'btn--sm', onClick: () => { if (g.document.fullscreenElement) g.document.exitFullscreen(); else AoB.Engine.enterFullscreen(); } })));
    }
    return el('div', { class: 'stack' }, list);
  }
  function controlsTab() {
    const root = el('div', { class: 'stack' });
    const draw = () => {
      root.innerHTML = '';
      root.append(UI.toggle({ label: 'Alternar correr', hint: 'Aperte uma vez para correr e outra para parar, em vez de segurar.', value: S.get('toggleRun'), onChange: v => S.set('toggleRun', v) }));
      const list = el('div', { class: 'stack' });
      for (const a of In.ACTIONS) {
        const row = el('div', { class: 'bind' }, el('span', { class: 'bind__name' }, In.LABELS[a]));
        for (let slot = 0; slot < 2; slot++) {
          const code = In.bindings[a][slot];
          const b = UI.btn(code ? In.keyLabel(code) : '—', { variant: 'quiet', cls: 'btn--sm', sfx: 'click', onClick: () => {
            b.querySelector('.btn__label').textContent = 'Pressione…'; b.classList.add('is-listening');
            In.startRebind(a, slot, res => { if (res && res.swapped) UI.toast(`Troquei com “${In.LABELS[res.swapped]}”.`, { icon: 'swap' }); draw(); });
          } });
          row.append(b);
        }
        list.append(row);
      }
      root.append(list, el('div', { class: 'row' }, UI.btn('Restaurar padrão', { variant: 'ghost', icon: 'refresh', cls: 'btn--sm', onClick: () => { In.resetBindings(); draw(); UI.toast('Controles restaurados.', { icon: 'check', kind: 'good' }); } })),
        el('p', { class: 'faint', style: { margin: 0, fontSize: '.85rem' } }, 'Esc cancela uma troca. Se a tecla já estiver em uso, as duas ações trocam de lugar. O controle e o toque funcionam sem configurar.'));
    };
    draw(); return root;
  }
  function gameTab(ctx) {
    return el('div', { class: 'stack' },
      UI.toggle({ label: 'Modo assistido', hint: 'Mais vida, janelas de defesa mais folgadas e inimigos um pouco mais lentos. Recordes ficam em uma lista separada.', value: S.get('assist'), onChange: v => { S.set('assist', v); AoB.bus.emit('assist', v); } }),
      el('div', { class: 'row' }, UI.btn('Rever dicas do tutorial', { variant: 'ghost', icon: 'info', cls: 'btn--sm', onClick: () => { S.data.seenTips = {}; S.save(); UI.toast('As dicas vão aparecer de novo.', { icon: 'check', kind: 'good' }); } })),
      ctx && ctx.extra ? ctx.extra() : null);
  }

  AoB.SettingsUI = {
    open(ctx = {}) {
      const tabs = UI.tabs([
        { id: 'sound', label: 'Som', icon: 'speaker', render: soundTab }, { id: 'image', label: 'Imagem', icon: 'eye', render: imageTab },
        { id: 'controls', label: 'Controles', icon: 'keyboard', render: controlsTab }, { id: 'game', label: 'Jogo', icon: 'gear', render: () => gameTab(ctx) }]);
      let h = null;
      h = UI.open({ id: 'settings', title: 'Configurações', icon: 'gear', width: '40rem', body: tabs, cls: 'panel--tall',
        footer: [UI.btn('Pronto', { variant: 'primary', sfx: 'back', onClick: () => h.close() })], onClose: () => { In.cancelRebind(); S.save(); ctx.onClose && ctx.onClose(); } });
      return h;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
