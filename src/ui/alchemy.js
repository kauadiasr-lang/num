/* Destilaria do Vale — a janela do ofício de alquimia (regras em src/game/alchemy.js) e a página do guia. Cada receita mostra o que
 * faz e o que pede ANTES de apertar; a de posto mais alto fica à vista, trancada, para dar o que perseguir e o que juntar. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons;
  const save = () => { AoB.Run.save(); AoB.bus.emit('gold-changed'); };
  const count = (hero, x) => (x.mat ? hero.mats[x.mat] : hero.inventory[x.item]) || 0;
  const thing = x => (x.mat ? D.mats[x.mat] : D.consumables[x.item]);
  const needChip = (hero, x) => { const T = thing(x), have = count(hero, x); return UI.chip(T.icon || 'potion', `${T.name} ${Math.min(have, 999)}/${x.n}`, 'chip--sm ' + (have >= x.n ? 'is-ok' : 'is-miss')); };

  function xpBar(rk) {
    const span = rk.next == null ? 1 : rk.next - rk.at, fill = rk.next == null ? 1 : (rk.xp - rk.at) / span;
    return el('div', { class: 'alch__xpbar', role: 'img', 'aria-label': 'Experiência de alquimia' }, el('i', { style: { width: Math.round(fill * 100) + '%' } }));
  }
  function head(hero) {
    const rk = Game.alchRank(hero);
    return el('div', { class: 'alch__head' },
      el('div', { class: 'row', style: { gap: '.5rem', flexWrap: 'wrap', alignItems: 'center' } }, UI.chip('potion', rk.name, 'alch__rank'),
        el('span', { class: 'grow faint' }, rk.next == null ? 'O ofício está completo.' : `${rk.xp - rk.at} de ${rk.next - rk.at} para ${D.alchRanks[rk.r + 1].name}`),
        UI.chip(D.mats.po_fada.icon, `${hero.mats.po_fada || 0} ${D.mats.po_fada.name}`, 'chip--sm chip--mat', 'A Fada do Vale dá 2 por Seiva Ancestral, uma vez por dia.')),
      xpBar(rk));
  }
  function row(state, id, ask) {
    const R = D.recipes[id], out = D.consumables[R.out], c = Game.brewCheck(state, id), hero = state.hero, have = hero.inventory[R.out] || 0;
    const r = el('div', { class: `alch__row item rar rar--${out.rarity}${c.locked ? ' is-locked' : ''}`, 'data-recipe': id },
      el('span', { class: 'item__ico alch__ico', html: I().svg(c.locked ? 'lock' : out.icon, 24) }),
      el('div', { class: 'grow' },
        el('div', { class: 'item__name' }, out.name, have ? el('small', { class: 'muted' }, ` · você tem ${have}`) : null,
          !c.locked && !Game.recipeKnown(state, id) ? UI.chip('star', 'nova', 'chip--sm alch__new', 'A primeira vez ensina o dobro.') : null),
        el('div', { class: 'item__meta' }, out.desc),
        el('div', { class: 'row alch__need' }, ...c.need.map(x => needChip(hero, x)))));
    if (!c.locked) r.append(UI.btn('Destilar', { variant: 'primary', cls: 'btn--sm', icon: 'potion', disabled: !c.ok, why: c.why, sfx: 'none', onClick: () => ask(id) }));
    return r;
  }

  const U = AoB.AlchemyUI = {};
  U.open = function (ctx) {
    const { state } = ctx, hero = state.hero, body = el('div', { class: 'alch stack' }); let h;
    const draw = () => {
      const sc = body.parentElement, y = sc ? sc.scrollTop : 0, rk = Game.alchRank(hero);
      body.innerHTML = '';
      body.append(head(hero));
      if ((hero.lineage === 'sangue' || hero.sub === 'zumbi') && UI) body.append(el('div', { class: 'res__tip' }, el('span', { html: I().svg(hero.sub === 'zumbi' ? 'skull' : 'bat', 20) }),
        el('div', null, hero.sub === 'zumbi' ? 'Morto-Vivo não bebe poção de cura. O que sair daqui com cura serve para a bolsa, não para você.' : 'Vampiro só bebe a Poção de Essência. As outras poções servem de ingrediente.')));
      D.alchRanks.forEach((R, i) => {
        const ids = D.recipeOrder.filter(id => D.recipes[id].rank === i); if (!ids.length) return;
        const locked = rk.r < i;
        body.append(el('div', { class: 'alch__sec' + (locked ? ' is-locked' : '') }, el('b', null, R.name), locked ? el('small', null, `faltam ${R.xp - rk.xp} de ofício`) : null));
        for (const id of ids) body.append(row(state, id, ask));
      });
      if (sc) sc.scrollTop = y;
    };
    // a prévia: o que sai e o que se gasta, antes de gastar
    const ask = id => {
      const R = D.recipes[id], out = D.consumables[R.out], c = Game.brewCheck(state, id);
      UI.confirm({ title: out.name, icon: out.icon, yes: 'Destilar', no: 'Voltar', text: out.desc,
        extra: el('div', { class: 'stack', style: { gap: '.35rem' } }, el('div', { class: 'item__meta' }, 'Vai gastar:'),
          el('div', { class: 'row alch__need' }, ...c.need.map(x => UI.chip(thing(x).icon || 'potion', `${x.n} × ${thing(x).name}`, 'chip--sm')))) }).then(yes => { if (yes) brew(id); });
    };
    const brew = id => {
      if (AoB.Engine.sceneId !== 'region') return;
      const r = Game.brew(state, id); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
      const out = D.consumables[r.out];
      AoB.Audio.play('brew', { vol: 0.8 }); AoB.Audio.play('potion', { vol: 0.35, rate: 1.25, delay: 0.55 });
      if (r.first) AoB.Audio.play('reveal_uncommon', { vol: 0.45, delay: 0.8 });
      save(); ctx.refresh(); ctx.brewed(); draw();
      const done = body.querySelector(`[data-recipe="${id}"]`); if (done) done.classList.add('is-brewed');
      UI.toast(`+1 ${out.name} (você tem ${hero.inventory[r.out]}). +${r.xp} de ofício${r.first ? ', receita aprendida' : ''}.`, { icon: out.icon });
      if (r.rankUp) { AoB.Audio.play('levelup', { vol: 0.7, delay: 1.1, caption: 'Subiu de posto na alquimia' }); UI.banner(r.rankUp, 'Receitas novas na Destilaria', { kind: 'gold', ms: 2200 }); }
    };
    draw();
    if (UI.bannerOff) UI.bannerOff();
    h = ctx.after(UI.open({ id: 'rg-still', theme: 'grove', title: 'Destilaria do Vale', icon: 'potion', width: '36rem', body, footer: [UI.btn('Sair', { variant: 'ghost', sfx: 'back', onClick: () => h.close() })] }));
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
