/* A Ordem da Vigília (src/game/order.js): a ronda desta noite, as relíquias e as asas. Abre na praça, pela Guardiã Hélia, ou na aba
 * de linhagens (ali só para olhar e comprar: a ronda começa na rua, à noite). */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, P = AoB.Panels;
  const I = () => AoB.Icons;

  const tearsChip = n => UI.chip('drop', `${n} ${n === 1 ? D.mats.lagrima.name : 'Lágrimas de Vigília'}`, 'chip--gold');

  /** Desenho pequeno de um par de asas na cor dada (null se a arte não carregou). */
  function preview(id) {
    const V = AoB.Render && AoB.Render.VigilArt; if (!V || !V.wingPreview) return null;
    const cv = V.wingPreview(id); cv.className = 'order-wing'; cv.setAttribute('aria-hidden', 'true'); return cv;
  }

  function header() {
    const hero = AoB.Run.state.hero, o = Game.orderOf(hero), r = Game.orderRank(o.rounds), next = D.orderRanks[r + 1];
    const bar = UI.bar('xp'); bar.classList.add('bar--sm');
    if (next) UI.setBar(bar, o.rounds - D.orderRanks[r].at, next.at - D.orderRanks[r].at, `${o.rounds} de ${next.at} rondas`); else UI.setBar(bar, 1, 1, `${o.rounds} rondas`);
    return el('div', { class: 'card order-head' },
      el('div', { class: 'row', style: { justifyContent: 'space-between', gap: '.5rem', flexWrap: 'wrap' } },
        el('div', null, el('div', { class: 'item__name' }, 'Patente: ' + D.orderRanks[r].name), el('div', { class: 'item__meta' }, next ? `Próxima: ${next.name}, com ${next.at} rondas` : 'A patente mais alta da Ordem')),
        tearsChip(Game.orderTears(hero))), bar);
  }

  function roundTab(opts, close) {
    const state = AoB.Run.state, box = el('div', { class: 'stack' }), cur = state.world.ronda;
    const def = D.orderRounds[cur ? cur.type : Game.rondaType(state.hero)], a = Game.rondaAvailable(state);
    box.append(el('div', { class: 'card stack order-round' },
      el('div', { class: 'item' }, el('span', { class: 'lin-ico', html: I().svg(def.icon, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, def.name), el('div', { class: 'item__meta' }, def.text))),
      el('div', { class: 'row', style: { gap: '.4rem', flexWrap: 'wrap' } }, UI.chip('drop', `+${def.tears} Lágrimas`, 'chip--gold'), UI.chip('star', `+${Game.ORDER.BONUS} se ${def.bonus}`))));
    if (cur) box.append(el('p', { class: 'prose muted' }, 'A ronda está em curso. O rastreador da praça diz o que falta.'));
    else if (!a.ok) box.append(el('p', { class: 'prose muted' }, a.why + (Game.nightKey(state) === null ? ' A Guardiã Hélia aparece na praça das 20h às 6h.' : ' Volte amanhã à noite.')));
    else if (!opts.guardian) box.append(el('p', { class: 'prose muted' }, 'Fale com a Guardiã Hélia na praça para começar. Ela está entre o Mercado Arcano e o Mestre de Estilos.'));
    else box.append(UI.btn('Começar a ronda', { variant: 'primary', icon: 'flame', sfx: 'none', onClick: () => { close(); opts.onStart(); } }));
    box.append(el('p', { class: 'faint', style: { fontSize: '.85rem' } }, 'Uma ronda por noite. As lutas de ronda não gastam horas.'));
    return box;
  }

  const lockChip = it => UI.chip('lock', 'Patente ' + D.orderRanks[it.rank].name);
  function buyButton(it, redraw) {
    const state = AoB.Run.state;
    return UI.btn(it.price ? `Comprar · ${it.price}` : 'Receber', { variant: 'primary', cls: 'btn--sm', icon: 'drop', sfx: 'none', disabled: it.poor, why: 'Faltam Lágrimas.', onClick: () => {
      const r = Game.orderBuy(state, it.id); if (!r.ok) { UI.toast(r.why, { icon: 'lock', kind: 'warn' }); return; }
      AoB.Audio.play(r.kind === 'wing' ? 'reveal_legend' : 'coin', { vol: 0.7 });
      UI.toast(r.kind === 'wing' ? `${it.name}: já nas suas costas.` : `${it.name} está na bolsa. Equipe na Ficha.`, { icon: 'check' });
      if (r.kind === 'wing') AoB.bus.emit('look-changed'); AoB.Run.save(); redraw();
    } });
  }
  function relicTab(redraw) {
    const hero = AoB.Run.state.hero, box = el('div', { class: 'stack' });
    for (const it of Game.orderShop(hero).filter(x => x.kind === 'relic')) {
      box.append(el('div', { class: 'card order-item' + (it.locked ? ' is-locked' : '') },
        el('span', { class: 'item__ico', html: I().svg(it.slot === 'ring' ? 'ring' : 'charm', 24) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name, el('small', { class: 'faint' }, it.slot === 'ring' ? ' · anel' : ' · amuleto')), el('div', { class: 'item__meta' }, it.desc)),
        el('div', { class: 'order-item__act' }, it.owned ? UI.chip('check', 'Já é seu', 'chip--good') : it.locked ? lockChip(it) : buyButton(it, redraw))));
    }
    return box;
  }
  function wingTab(redraw) {
    const state = AoB.Run.state, hero = state.hero, o = Game.orderOf(hero), box = el('div', { class: 'stack' });
    box.append(el('p', { class: 'prose muted' }, 'As asas da Ordem são só aparência: aparecem na praça, na luta e na Ficha.'));
    const wear = id => { Game.orderWear(hero, id); AoB.Audio.play('ui_click', { vol: 0.5 }); AoB.bus.emit('look-changed'); AoB.Run.save(); redraw(); };
    // asas que a Ordem não vende (as do Cálice de Seraphiel, src/game/wrath.js) aparecem só para quem as tem, na frente das outras
    const own = o.wings.filter(id => D.orderWings[id] && !D.orderWingOrder.includes(id)).map(id => ({ id, kind: 'wing', name: D.orderWings[id].name, desc: D.orderWings[id].desc, owned: true, worn: o.wing === id }));
    for (const it of own.concat(Game.orderShop(hero).filter(x => x.kind === 'wing'))) {
      box.append(el('div', { class: 'card order-item' + (it.locked ? ' is-locked' : '') },
        preview(it.id),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('div', { class: 'item__meta' }, it.desc)),
        el('div', { class: 'order-item__act' }, it.worn ? UI.chip('check', 'Em uso', 'chip--good') : it.owned ? UI.btn('Usar', { variant: 'ghost', cls: 'btn--sm', sfx: 'none', onClick: () => wear(it.id) })
          : it.locked ? lockChip(it) : buyButton(it, redraw))));
    }
    if (o.wing !== 'none') box.append(UI.btn('Recolher as asas', { variant: 'quiet', cls: 'btn--sm', sfx: 'none', onClick: () => wear('none') }));
    return box;
  }

  /** o: { guardian: falou com a Guardiã (pode começar a ronda), onStart, tab } */
  P.order = function (o = {}) {
    const box = el('div', { class: 'stack order' }), h = UI.open({ id: 'order', title: 'Ordem da Vigília', icon: 'sun', width: '38rem', body: box, cls: 'panel--tall', theme: 'arcane' });
    let tab = o.tab || 'ronda';
    const draw = () => {
      box.innerHTML = '';
      const redraw = () => { const sc = h.body.scrollTop; draw(); h.body.scrollTop = sc; };
      const tabs = UI.tabs([
        { id: 'ronda', label: 'Ronda', icon: 'flame', render: () => roundTab(o, () => h.close()) },
        { id: 'relics', label: 'Relíquias', icon: 'ring', render: () => relicTab(redraw) },
        { id: 'wings', label: 'Asas', icon: 'sun', render: () => wingTab(redraw) },
      ], { initial: tab, onChange: id => { tab = id; } });
      box.append(header(), tabs);
    };
    draw();
    return h;
  };
})(typeof window !== 'undefined' ? window : globalThis);
