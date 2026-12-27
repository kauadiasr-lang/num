/* Destilaria do Vale — a janela do ofício de alquimia (regras em src/game/alchemy.js) e a página do guia. À esquerda a estante: um
 * frasco por receita, numa prateleira por posto (os trancados em silhueta, para dar o que perseguir). À direita a folha da receita
 * escolhida: o que sai, o que se gasta e o que falta, desenhado, e o botão logo abaixo — nada se gasta sem estar à vista. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons;
  const save = () => { AoB.Run.save(); AoB.bus.emit('gold-changed'); };
  const count = (hero, x) => (x.mat ? hero.mats[x.mat] : hero.inventory[x.item]) || 0;
  const thing = x => (x.mat ? D.mats[x.mat] : D.consumables[x.item]);
  // o desenho do frasco ou do ingrediente (src/render/potions.js); sem desenho, o ícone de linha
  function art(id, px, icon) {
    const url = AoB.Render && AoB.Render.Potions && AoB.Render.Potions.url(id, px);
    return url ? el('img', { src: url, alt: '', draggable: 'false' }) : el('span', { html: I().svg(icon || 'potion', Math.round(px * 0.5)) });
  }
  const calm = () => !!(AoB.Settings && AoB.Settings.get('reduceMotion'));
  let lastSel = null;      // a receita que estava aberta, para a janela voltar nela

  function top(hero) {
    const rk = Game.alchRank(hero), R = D.alchRanks;
    const pips = el('div', { class: 'alch__pips', role: 'img', 'aria-label': 'Experiência de alquimia' },
      ...R.slice(1).map((next, i) => el('span', null, el('i', { style: { width: Math.round(AoB.clamp((rk.xp - R[i].xp) / (next.xp - R[i].xp), 0, 1) * 100) + '%' } }))));
    return el('div', { class: 'alch__top' },
      el('div', { class: 'alch__rankbox' }, el('b', { class: 'alch__rankname' }, rk.name), el('small', null, rk.next == null ? 'O ofício está completo.' : `${rk.next - rk.xp} para ${R[rk.r + 1].name}`), pips),
      el('div', { class: 'alch__purse', title: 'Pó de Fada: a Fada do Vale dá 2 por Seiva Ancestral, uma vez por dia.', 'aria-label': `${hero.mats.po_fada || 0} Pó de Fada` }, art('po_fada', 34, 'sparkle'), el('b', { class: 'num' }, String(hero.mats.po_fada || 0))));
  }
  // o estado de uma receita para a estante: trancada, pronta para destilar ou faltando ingrediente
  function stateOf(state, id) { const c = Game.brewCheck(state, id); return { c, key: c.locked ? 'is-locked' : c.ok ? 'is-ready' : 'is-miss' }; }
  const WORD = { 'is-locked': 'trancada', 'is-ready': 'dá para destilar', 'is-miss': 'falta ingrediente' };
  function bottle(state, id, sel, pick) {
    const R = D.recipes[id], out = D.consumables[R.out], st = stateOf(state, id), have = state.hero.inventory[R.out] || 0;
    return el('button', { class: `alch__bottle ${st.key}${sel === id ? ' is-sel' : ''}`, type: 'button', 'data-recipe': id, title: out.name, 'aria-pressed': sel === id ? 'true' : 'false',
      'aria-label': `${out.name}, ${WORD[st.key]}${have ? `, você tem ${have}` : ''}`, onclick: () => pick(id) },
      art(R.out, 64, out.icon),
      st.key === 'is-locked' ? el('span', { class: 'alch__lock', html: I().svg('lock', 18) }) : null,
      st.key === 'is-ready' ? el('i', { class: 'alch__ready', html: I().svg('check', 11) }) : null,
      st.key !== 'is-locked' && !Game.recipeKnown(state, id) ? el('i', { class: 'alch__dot' }) : null,
      have ? el('i', { class: 'alch__have' }, String(have)) : null);
  }
  function slot(hero, x) {
    const T = thing(x), have = count(hero, x), ok = have >= x.n, id = x.mat || x.item;
    return el('div', { class: 'alch__slot ' + (ok ? 'is-ok' : 'is-miss'), 'data-need': id, title: `${T.name}: você tem ${have}, a receita pede ${x.n}` },
      el('span', { class: 'alch__orb' }, art(id, 52, T.icon)), el('b', { class: 'num' }, `${Math.min(have, 999)}/${x.n}`), el('span', null, T.name));
  }
  function bench(state, id, brew) {
    const R = D.recipes[id], out = D.consumables[R.out], st = stateOf(state, id), c = st.c, hero = state.hero, have = hero.inventory[R.out] || 0, locked = st.key === 'is-locked';
    const box = el('div', { class: 'alch__bench', 'data-bench': id },
      el('div', { class: 'alch__hero' + (locked ? ' is-locked' : '') }, art(R.out, 128, out.icon)),
      el('div', { class: 'alch__name' }, out.name),
      el('div', { class: 'alch__tags' }, !locked && !Game.recipeKnown(state, id) ? el('span', { class: 'is-new', title: 'A primeira vez ensina o dobro.' }, 'Receita nova') : null, el('span', null, have ? `Na bolsa: ${have}` : 'Nenhum na bolsa')),
      el('div', { class: 'alch__desc' }, out.desc),
      Game.potionWhy && Game.potionWhy(hero, out) ? el('div', { class: 'alch__why' }, `${Game.potionWhy(hero, out)}: para você, só serve de ingrediente.`) : null,
      el('div', { class: 'alch__slots' }, ...c.need.map(x => slot(hero, x))));
    if (locked) box.append(el('div', { class: 'alch__why' }, `Abre no posto ${D.alchRanks[R.rank].name}: faltam ${D.alchRanks[R.rank].xp - Game.alchRank(hero).xp} de ofício.`));
    else box.append(UI.btn('Destilar', { variant: 'primary', icon: 'potion', disabled: !c.ok, why: c.why, sfx: 'none', onClick: () => brew(id) }));
    return box;
  }
  // os ingredientes saem das bolinhas e entram no frasco (só enfeite: a conta já foi feita)
  function fly(root, from) {
    if (calm()) return;
    const hero = root.querySelector('.alch__hero'), base = root.getBoundingClientRect(), to = hero && hero.getBoundingClientRect(); if (!to) return;
    from.forEach((f, i) => {
      const n = el('img', { class: 'alch__fly', src: f.src, alt: '' }); Object.assign(n.style, { left: (f.r.left - base.left) + 'px', top: (f.r.top - base.top) + 'px', width: f.r.width + 'px', height: f.r.height + 'px' }); root.append(n);
      const dx = to.left + to.width / 2 - f.r.left - f.r.width / 2, dy = to.top + to.height / 2 - f.r.top - f.r.height / 2;
      if (!n.animate) { n.remove(); return; }
      n.animate([{ transform: 'translate(0,0) scale(1.1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 34}px) scale(.95) rotate(${i % 2 ? 24 : -24}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0 }],
        { duration: 520, delay: i * 70, easing: 'ease-in', fill: 'forwards' }).onfinish = () => n.remove();
    });
  }

  const U = AoB.AlchemyUI = {};
  U.open = function (ctx) {
    const { state } = ctx, hero = state.hero, body = el('div', { class: 'alch stack' }); let h;
    let sel = D.recipes[lastSel] ? lastSel : D.recipeOrder.find(id => Game.brewCheck(state, id).ok) || D.recipeOrder.find(id => !Game.brewCheck(state, id).locked) || D.recipeOrder[0];
    const pick = id => {
      sel = lastSel = id;
      for (const b of body.querySelectorAll('.alch__bottle')) { const on = b.dataset.recipe === id; b.classList.toggle('is-sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      body.querySelector('.alch__bench').replaceWith(bench(state, sel, brew));
    };
    const draw = () => {
      const sc = body.parentElement, y = sc ? sc.scrollTop : 0, rk = Game.alchRank(hero), shelf = el('div', { class: 'alch__shelf' });
      body.innerHTML = '';
      body.append(top(hero));
      D.alchRanks.forEach((R, i) => {
        const ids = D.recipeOrder.filter(id => D.recipes[id].rank === i); if (!ids.length) return;
        const locked = rk.r < i;
        shelf.append(el('div', { class: 'alch__tier' + (locked ? ' is-locked' : '') }, el('div', { class: 'alch__tname' }, R.name, locked ? el('small', null, `faltam ${R.xp - rk.xp}`) : null), ...ids.map(id => bottle(state, id, sel, pick))));
      });
      body.append(el('div', { class: 'alch__grid' }, shelf, bench(state, sel, brew)));
      if (sc) sc.scrollTop = y;
    };
    const brew = id => {
      if (AoB.Engine.sceneId !== 'region') return;
      const from = [...body.querySelectorAll('.alch__slot img')].map(n => ({ src: n.src, r: n.getBoundingClientRect() }));
      const r = Game.brew(state, id); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
      const out = D.consumables[r.out];
      AoB.Audio.play('brew', { vol: 0.8 }); AoB.Audio.play('potion', { vol: 0.35, rate: 1.25, delay: 0.55 });
      if (r.first) AoB.Audio.play('reveal_uncommon', { vol: 0.45, delay: 0.8 });
      save(); ctx.refresh(); ctx.brewed(); draw();
      for (const n of body.querySelectorAll(`.alch__bench, .alch__bottle[data-recipe="${id}"]`)) n.classList.add('is-brewed');
      fly(body, from);
      const again = body.querySelector('.alch__bench .btn'); if (again && !again.disabled) again.focus({ preventScroll: true });
      UI.toast(`+1 ${out.name} (você tem ${hero.inventory[r.out]}). +${r.xp} de ofício${r.first ? ', receita aprendida' : ''}.`, { icon: out.icon });
      if (r.rankUp) { AoB.Audio.play('levelup', { vol: 0.7, delay: 1.1, caption: 'Subiu de posto na alquimia' }); UI.banner(r.rankUp, 'Receitas novas na Destilaria', { kind: 'gold', ms: 2200 }); }
    };
    draw();
    if (UI.bannerOff) UI.bannerOff();
    h = ctx.after(UI.open({ id: 'rg-still', theme: 'grove', title: 'Destilaria do Vale', icon: 'potion', width: '48rem', body, footer: [UI.btn('Sair', { variant: 'ghost', sfx: 'back', onClick: () => h.close() })] }));
    if (AoB.Tips) AoB.Tips.first('alchemy');
  };

  AoB.guidePage({ id: 'alquimia', label: 'Alquimia', icon: 'potion', order: 61.7, build() {
    const needText = R => Object.keys(R.items).map(k => `${R.items[k]} × ${D.consumables[k].name}`).concat(Object.keys(R.mats).map(m => Game.matLabel(m, R.mats[m]))).join(' + ');
    return [
      { title: 'A Destilaria do Vale', intro: 'No meio do Vale dos Cogumelos. O ofício decide o que dá para fazer; o ingrediente decide se dá para fazer agora.', steps: [
        { icon: 'shroom', name: 'Colha', text: 'Em cada mancha, escolha: comer (o efeito muda todo dia) ou colher. Colhido, o cogumelo tem sempre a mesma propriedade.' },
        { icon: 'sparkle', name: 'Junte', text: 'Pó de Fada (a Fada dá 2 por Seiva Ancestral, uma vez por dia) e os materiais de outros cantos do mundo.' },
        { icon: 'potion', name: 'Destile', text: `Cada destilação dá ${D.alchXp.base} de ofício; a primeira vez de uma receita dá mais ${D.alchXp.first}.` }] },
      ...D.alchRanks.map((R, i) => ({ title: R.name, intro: i ? `A partir de ${R.xp} de ofício.` : 'O posto de quem chega.',
        entries: D.recipeOrder.filter(id => D.recipes[id].rank === i).map(id => { const o = D.consumables[D.recipes[id].out]; return { icon: o.icon, name: o.name, tags: [['bag', needText(D.recipes[id])]], text: o.desc }; }) })),
      { title: 'Quem bebe', entries: [
        { icon: 'bat', name: 'Vampiros', text: 'Não bebem poção de cura comum, em luta nenhuma, nem você nem os vampiros que você enfrenta. Só a Poção de Essência (e os feitiços).' },
        { icon: 'skull', name: 'Morto-Vivo', text: 'Não bebe poção de cura nenhuma. Continua com a Carne em Conserva (é comida) e os feitiços.' },
        { icon: 'potion', name: 'Limite', text: `Toda poção de cura conta no limite de ${Game.HEAL_CAP} por luta.` }] },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
