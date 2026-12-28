/* Inventário: o herói de corpo inteiro, com um espaço por peça na altura dela no corpo, e a bolsa em grade de quadrados.
 * Por que assim (usuário: "o novo inventário tá horrível e pouco dinâmico, o antigo com quadrados e uma posição para cada peça de
 * armadura era bem mais bonito"): a lista de cartões não mostrava ONDE cada peça vai nem o que ela muda no boneco. Aqui:
 *  - o boneco é o mesmo Puppet da arena, desenhado ao vivo: trocou a arma, ele ataca com ela; trocou a armadura, ele se exibe;
 *  - cada espaço fica do lado da parte do corpo (elmo na altura da cabeça, arma na da mão), como no jogo antigo;
 *  - a bolsa são 60 quadrados (o limite real da bolsa), cor da raridade na borda, seta verde quando a peça é melhor que a vestida;
 *  - arrastar da bolsa para o boneco veste; do boneco para a bolsa, tira. No toque, tocar escolhe e tocar de novo veste.
 * Atualiza só o que mudou (sem recriar o painel), para o boneco não piscar e as animações terminarem. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, el = AoB.el, P = AoB.Panels, Run = AoB.Run, R = AoB.Render, I = () => AoB.Icons, doc = g.document;
  const BAG_MAX = 60;
  // lado e linha de cada espaço no boneco (o herói olha para a direita: a arma fica na mão da frente, do lado direito).
  // Onze espaços em seis linhas, cada um perto da parte do corpo: à esquerda o que se VESTE (cabeça → pés),
  // à direita o que se SEGURA e as joias (pescoço, mão da arma, a secundária nas costas, mão de trás, dedo, cinto do arremesso).
  // A secundária (#116) fica logo embaixo da arma: as duas trocam de lugar na luta, e o olho lê o par junto.
  const SLOTS = [
    { id: 'head', name: 'Elmo', icon: 'helm', col: 1, row: 1 },
    { id: 'body', name: 'Armadura', icon: 'armor', col: 1, row: 2 },
    { id: 'hands', name: 'Luvas', icon: 'glove', col: 1, row: 3 },
    { id: 'legs', name: 'Pernas', icon: 'greaves', col: 1, row: 5 },
    { id: 'feet', name: 'Botas', icon: 'boot', col: 1, row: 6 },
    { id: 'charm', name: 'Amuleto', icon: 'charm', col: 3, row: 1 },
    { id: 'weapon', name: 'Arma', icon: 'sword', col: 3, row: 2 },
    { id: 'alt', name: 'Secundária', icon: 'bow', col: 3, row: 3 },
    { id: 'offhand', name: 'Outra mão', icon: 'shield', col: 3, row: 4 },
    { id: 'ring', name: 'Anel', icon: 'ring', col: 3, row: 5 },
    { id: 'ranged', name: 'Arremesso', icon: 'javelin', col: 3, row: 6 },
  ];
  const SLOT_ORDER = { weapon: 0, ranged: 1, offhand: 2, body: 3, head: 4, hands: 5, legs: 6, feet: 7, charm: 8, ring: 9, consumable: 10 };
  const FILTERS = [
    { id: 'all', name: 'Tudo', icon: 'bag', ok: () => true },
    { id: 'weapon', name: 'Armas', icon: 'sword', ok: it => it.slot === 'weapon' || it.slot === 'ranged' },
    { id: 'def', name: 'Defesa', icon: 'armor', ok: it => ['body', 'head', 'offhand', 'hands', 'legs', 'feet'].includes(it.slot) },
    { id: 'charm', name: 'Joias', icon: 'charm', ok: it => it.slot === 'charm' || it.slot === 'ring' },
    { id: 'cons', name: 'Itens', icon: 'potion', ok: it => it.slot === 'consumable' },
  ];
  const STAT = [['atk', 'Ataque', ''], ['def', 'Defesa', ''], ['dodge', 'Esquiva', '%'], ['hpMax', 'Vida', ''], ['mpMax', 'Mana', ''], ['acc', 'Precisão', '%'], ['crit', 'Crítico', '%']];
  const power = it => !it ? 0 : it.slot === 'weapon' ? it.dmg : it.slot === 'ranged' ? it.dmg * it.uses : (it.armor || 0) + (it.attrs ? it.attrs.int * 2 : 0);
  // seta verde de "melhor": nas peças de verbo (luvas, pernas, botas, arremesso) só compara a mesma peça de nível maior ou um espaço vazio;
  // uma manopla não é "melhor" que uma luva de esgrima, elas fazem coisas diferentes. Joias nunca têm seta.
  const VERB = { hands: 1, legs: 1, feet: 1, ranged: 1 };
  const better = (it, cur) => it.slot === 'consumable' || it.slot === 'charm' || it.slot === 'ring' ? false
    : VERB[it.slot] ? (!cur || (cur.kind === it.kind && it.tier > cur.tier)) : power(it) > power(cur);
  const derived = hero => Game.fighterFromHero(hero).d;
  const svg = (n, s) => el('span', { class: 'ico', html: I().svg(n, s) });

  /** Monta o inventário dentro de host. o.onChange() depois de cada troca (a ficha usa para salvar). */
  P.inventory = function (host, o = {}) {
    const hero = Run.state.hero, touch = AoB.Input && AoB.Input.mode === 'touch';
    let sel = null, filter = 'all', drag = null, lastTap = { k: '', t: 0 };

    // ---------- boneco ----------
    const cv = el('canvas', { class: 'inv__cv', 'aria-hidden': 'true' });
    const fx = el('div', { class: 'inv__fx', 'aria-live': 'polite' });
    const slotEls = {};
    const doll = el('div', { class: 'inv__doll' }, cv);
    for (const s of SLOTS) {
      const b = el('button', { class: 'inv-slot', type: 'button', 'data-slot': s.id, style: { gridColumn: String(s.col), gridRow: String(s.row) } },
        el('span', { class: 'inv-slot__box' }), el('span', { class: 'inv-slot__t' }, s.name));
      b.addEventListener('click', () => pick({ from: 'slot', slot: s.id }));
      b.addEventListener('pointerdown', e => startPress(e, { from: 'slot', slot: s.id }, b));
      slotEls[s.id] = b; doll.append(b);
    }
    // os itens de combate saíram do boneco (agora os dez lugares são peças): a contagem fica no filtro "Itens" da bolsa
    doll.append(fx);
    const sum = el('div', { class: 'inv__sum' });

    // ---------- bolsa ----------
    const chips = el('div', { class: 'inv__filters', role: 'tablist', 'aria-label': 'Filtrar a bolsa' });
    const chipEls = {};
    for (const f of FILTERS) {
      const c = el('button', { class: 'choice inv__chip', type: 'button', role: 'tab', 'data-tip': f.name }, svg(f.icon, 14), el('span', null, f.name));
      c.addEventListener('click', () => { setFilter(f.id); AoB.Audio.play('ui_tab'); }); chipEls[f.id] = c; chips.append(c);
    }
    const sortBtn = el('button', { class: 'choice inv__chip inv__sort', type: 'button', 'data-tip': 'Ordenar: tipo de peça, depois a melhor primeiro' }, svg('swap', 14), el('span', null, 'Ordenar'));
    sortBtn.addEventListener('click', sortBag); chips.append(sortBtn);
    const count = el('div', { class: 'inv__count' });
    const grid = el('div', { class: 'inv__grid', role: 'grid', 'aria-label': 'Bolsa' });
    const detail = el('div', { class: 'inv__detail' });
    const side = el('div', { class: 'inv__side' }, el('div', { class: 'row inv__bar' }, chips, count), grid);
    // o detalhe é filho direto: no computador fica embaixo da grade; no celular deitado vira uma terceira coluna (não cabe embaixo)
    // ferramentas (src/game/regiontools.js): não ocupam espaço do corpo nem da bolsa; aparecem como selos embaixo dos números
    const toolsEl = el('div', { class: 'inv__tools', 'aria-label': 'Ferramentas' });
    const root = el('div', { class: 'inv' + (touch ? ' inv--touch' : '') }, el('div', { class: 'inv__left' }, doll, sum, toolsEl), side, detail);
    host.append(root);

    grid.addEventListener('pointerdown', e => { const c = e.target.closest('.inv-cell'); if (c && c.dataset.k) startPress(e, keyToSel(c.dataset.k), c); });
    grid.addEventListener('click', e => { const c = e.target.closest('.inv-cell'); if (c && c.dataset.k) pick(keyToSel(c.dataset.k)); });
    grid.addEventListener('mouseover', e => { const c = e.target.closest('.inv-cell'); hint(c && c.dataset.k ? keyToSel(c.dataset.k) : null); });
    grid.addEventListener('mouseleave', () => hint(null));
    grid.addEventListener('keydown', gridKeys);

    // ---------- estado → DOM ----------
    function entries() {     // o que aparece na grade, na ordem da bolsa; itens de combate depois do equipamento
      const out = [], F = FILTERS.find(f => f.id === filter);
      hero.bag.forEach((id, i) => { const it = D.item(id); if (it && F.ok(it)) out.push({ k: 'b' + i, id, it }); });
      for (const id in hero.inventory) { const n = hero.inventory[id], it = D.consumables[id]; if (n > 0 && it && F.ok(it)) out.push({ k: 'c' + id, id, it, n }); }
      return out;
    }
    function keyToSel(k) { return k[0] === 'b' ? { from: 'bag', idx: +k.slice(1) } : { from: 'cons', id: k.slice(1) }; }
    function selKey(s) { return !s ? '' : s.from === 'bag' ? 'b' + s.idx : s.from === 'cons' ? 'c' + s.id : 's' + s.slot; }
    function selItem(s) { return !s ? null : s.from === 'bag' ? D.item(hero.bag[s.idx]) : s.from === 'cons' ? D.consumables[s.id] : D.item(hero.equipment[s.slot]); }

    // runa gravada: um pontinho com o ícone da runa na cor da cultura (o nome e o grau ficam na ficha da peça)
    function runeDot(host, id) {
      const r = id && Game.runeOf && Game.runeOf(hero, id); if (!r) return;
      const R = D.runes[r.id], C = D.runeCultures[R.culture];
      host.append(el('span', { class: 'inv-rune', style: { color: C.color }, 'aria-hidden': 'true', html: I().svg(R.icon, 11) }));
    }
    function renderSlots() {
      for (const s of SLOTS) {
        const id = hero.equipment[s.id], it = id ? D.item(id) : null, b = slotEls[s.id], box = b.firstChild, rar = it ? it.rarity || 'common' : '';
        b.className = 'inv-slot' + (it ? ` is-full rar rar--${rar}` : '') + (sel && sel.from === 'slot' && sel.slot === s.id ? ' is-sel' : '');
        box.innerHTML = it ? I().item(it, 28) : I().svg(s.icon, 24);
        runeDot(box, id);
        b.setAttribute('aria-label', `${s.name}: ${it ? it.name : s.id === 'weapon' ? 'punhos (sem arma)' : 'vazio'}`);
        b.dataset.tip = it ? `${s.name}: ${it.name}${s.id === 'alt' ? ' (nas costas: trocar na luta gasta a vez)' : ''}`
          : s.id === 'alt' ? 'Secundária — vazio. Arco, besta ou peça única: trocar na luta gasta a vez' : `${s.name} — ${s.id === 'weapon' ? 'punhos' : 'vazio'}`;
      }
      const nCons = Object.keys(hero.inventory).reduce((a, k) => a + (D.consumables[k] ? hero.inventory[k] : 0), 0);
      const cc = chipEls.cons; let nb = cc.querySelector('.inv__chipn'); if (!nb) { nb = el('b', { class: 'inv__chipn' }); cc.append(nb); } nb.textContent = nCons ? String(nCons) : '';
      const d = derived(hero);
      sum.innerHTML = '';
      for (const [k, name, unit] of STAT.slice(0, 4)) sum.append(el('div', { class: 'inv__stat', 'data-k': k }, el('small', null, name), el('b', null, Math.round(d[k]) + unit)));
    }
    function renderGrid() {
      const list = entries(), sk = selKey(sel), cells = [];
      for (const e of list) {
        const it = e.it, rar = it.rarity || 'common', cur = it.slot !== 'consumable' ? D.item(hero.equipment[it.slot]) : null;
        const up = better(it, cur);
        const c = el('button', { class: `inv-cell rar rar--${rar}${e.k === sk ? ' is-sel' : ''}`, type: 'button', role: 'gridcell', 'data-k': e.k, 'aria-label': it.name + (e.n ? ` ×${e.n}` : ''), 'data-tip': it.name },
          el('span', { class: 'inv-cell__ico', html: I().item(it, 26) }));
        if (up) c.append(el('span', { class: 'inv-cell__up', 'aria-hidden': 'true', html: I().svg('chevron', 12) }));
        if (e.n) c.append(el('b', { class: 'inv-cell__n' }, String(e.n)));
        if (!e.n) runeDot(c, it.id);
        cells.push(c);
      }
      // quadrados vazios até completar a bolsa (só em "Tudo": num filtro, eles não dizem nada)
      const empty = filter === 'all' ? Math.max(0, BAG_MAX - hero.bag.length) : Math.max(0, 12 - cells.length);
      for (let i = 0; i < empty; i++) cells.push(el('span', { class: 'inv-cell inv-cell--empty', 'aria-hidden': 'true' }));
      grid.replaceChildren(...cells);
      count.textContent = `${hero.bag.length}/${BAG_MAX}`; count.classList.toggle('is-full', hero.bag.length >= BAG_MAX);
      for (const f of FILTERS) { chipEls[f.id].classList.toggle('is-on', f.id === filter); chipEls[f.id].setAttribute('aria-selected', String(f.id === filter)); }
    }
    function renderDetail() {
      const it = selItem(sel); detail.innerHTML = '';
      // celular deitado: a coluna do boneco não tem altura para as ferramentas; sem nada selecionado, elas aparecem aqui (só lá, pelo CSS)
      // no celular as ferramentas aparecem aqui, numa cópia; cloneNode não leva a ação, então o botão (Beber o Cálice) repassa o toque
      const toolsHere = () => { if (toolsEl.childElementCount) detail.append(el('div', { class: 'inv__tools inv__tools--detail' }, ...[...toolsEl.children].map(n => { const c = n.cloneNode(true); if (n.tagName === 'BUTTON') c.onclick = () => n.click(); return c; }))); };
      if (!it && !hero.bag.length) { detail.append(el('p', { class: 'inv__hint muted' }, svg('bag', 16), ' Nada na bolsa. Compre equipamento na ferraria e na armaria, ou ganhe peças dos campeões.')); toolsHere(); return; }
      if (!it) {
        detail.append(el('p', { class: 'inv__hint muted' }, svg('hand', 16), touch ? ' Toque numa peça para ver o que ela faz. Toque de novo para vestir.' : ' Clique numa peça para ver o que ela faz. Arraste para o boneco (ou clique duas vezes) para vestir.'));
        toolsHere();
        return;
      }
      const id = sel.from === 'bag' ? hero.bag[sel.idx] : sel.from === 'cons' ? sel.id : hero.equipment[sel.slot];
      detail.append(P.itemRow(id, { compare: sel.from === 'bag' }));
      const acts = el('div', { class: 'row inv__acts' });
      if (sel.from === 'bag') {
        const cur = D.item(hero.equipment[it.slot]);
        acts.append(el('span', { class: 'muted inv__cmp' }, cur ? `No lugar de ${cur.name}` : `Espaço vazio: ${SLOTS.find(s => s.id === it.slot).name}`));
        acts.append(AoB.UI.btn('Vestir', { variant: 'primary', cls: 'btn--sm', icon: 'check', sfx: 'none', onClick: () => equip(sel.idx) }));
        // arco, besta e peça única também vão para as costas (a secundária, #116)
        if (D.altOk(it)) { const ca = D.item(hero.equipment.alt);
          acts.append(AoB.UI.btn('Nas costas', { variant: 'quiet', cls: 'btn--sm', icon: 'bow', sfx: 'none', tip: ca ? `Secundária no lugar de ${ca.name}` : 'Vai para a secundária (trocar na luta gasta a vez)', onClick: () => equip(sel.idx, 'alt') })); }
      } else if (sel.from === 'slot') {
        const full = hero.bag.length >= BAG_MAX;
        acts.append(el('span', { class: 'muted inv__cmp' }, sel.slot === 'alt' ? 'Nas costas: na luta, o botão Trocar a traz para a mão' : 'Vestido agora'));
        if ((sel.slot === 'alt' || sel.slot === 'weapon') && hero.equipment.alt) {
          const okSwap = !hero.equipment.weapon || D.altOk(D.item(hero.equipment.weapon));
          acts.append(AoB.UI.btn('Trocar de mão', { variant: 'quiet', cls: 'btn--sm', icon: 'swap', sfx: 'none', disabled: !okSwap, why: 'A arma da mão não cabe nas costas (lá só vai arco, besta ou peça única).', onClick: swapHands }));
        }
        acts.append(AoB.UI.btn('Tirar', { variant: 'quiet', cls: 'btn--sm', icon: 'bag', sfx: 'none', disabled: full, why: full ? 'A bolsa está cheia (60). Venda algo na ferraria.' : '', onClick: () => unequip(sel.slot) }));
      } else if (it.use && it.use.heal && AoB.Game.drinkOutside) {
        // poção de vida também vale fora da luta: a vida fica de uma luta para a outra (src/game/vitals.js)
        const G = AoB.Game, st = AoB.Run.state, v = G.heroHp(hero), full = G.hpf(hero) >= 1, no = G.potionWhy && G.potionWhy(hero, it);
        acts.append(el('span', { class: 'muted inv__cmp' }, no ? `${no}. Na Destilaria do Vale, pode virar ingrediente.` : `Vida agora: ${v.hp} / ${v.max}. Também serve na luta, pelo botão Itens.`));
        acts.append(AoB.UI.btn('Beber', { variant: 'primary', cls: 'btn--sm', icon: 'potion', sfx: 'none', disabled: full || !!no, why: no || 'A vida já está cheia.', onClick: () => {
          const got = G.drinkOutside(st, sel.id); if (!got) return;
          AoB.Audio.play('potion', { vol: 0.7 }); g.setTimeout(() => AoB.Audio.play('heal', { vol: 0.5 }), 180);
          AoB.UI.toast(`+${G.heroHp(hero).hp - v.hp} de vida (${G.heroHp(hero).hp} / ${v.max}).`, { icon: 'heart' });
          if (!(hero.inventory[sel.id] > 0)) sel = null;
          AoB.Run.save(); AoB.bus.emit('world-changed'); renderAll();
        } }));
      } else {
        acts.append(el('span', { class: 'muted inv__cmp' }, `${it.desc} Usado na luta pelo botão Itens.`));
      }
      detail.append(acts);
    }
    function renderTools() {
      toolsEl.innerHTML = ''; const st = Run.state, gun = Game.gunState ? Game.gunState(hero) : null;
      if (gun) toolsEl.append(el('span', { class: 'inv-tool' + (gun === 'empty' ? ' is-spent' : ''), 'data-tip': gun === 'empty' ? 'Pistola descarregada: recarrega dormindo num quarto (taverna ou estalagem), não na rua.' : 'Pistola carregada: um tiro na próxima luta. Falha na chuva.' }, svg('pistol', 16)));   // vazia = apagada (como ferramenta já usada); o texto fica na dica
      for (const id of Game.TOOL_ORDER || []) {
        const n = Game.toolN(hero, id); if (!n) continue; const T = D.tools[id];
        const wk = id === 'calendario' || id === 'ampulheta' ? Game.toolWeekly(st, id) : null;
        const tipT = `${T.name}${T.max > 1 ? ` (${n}/${T.max})` : ''}: ${T.desc}${wk ? (wk.ready ? ' Pronta esta semana.' : ` Volta no dia ${wk.next}.`) : ''}`;
        toolsEl.append(el('span', { class: 'inv-tool' + (wk && !wk.ready ? ' is-spent' : ''), style: { '--tc': T.color }, 'data-tip': tipT }, svg(T.icon, 16), T.max > 1 ? el('small', null, '×' + n) : ''));
      }
      // o Cálice de Seraphiel não é uma ferramenta das subregiões: é de beber, e por isso é um botão com o nome escrito
      if (AoB.DawnUI && Game.toolN(hero, 'calice') > 0) toolsEl.append(el('button', { type: 'button', class: 'inv-tool inv-tool--drink', style: { '--tc': D.tools.calice.color }, 'data-tip': D.tools.calice.desc, onclick: () => AoB.DawnUI.drink(() => { pup.look = Object.assign({}, pup.look, { wings: hero.look.wings }); renderAll(); if (o.onChange) o.onChange(); }) }, svg('chalice', 16), el('span', null, 'Beber o Cálice')));
      toolsEl.hidden = !toolsEl.childElementCount;
    }
    function renderAll() { renderSlots(); renderGrid(); renderTools(); renderDetail(); }

    // ---------- ações ----------
    function pick(s) {
      if (drag && drag.moved) return;                                      // o clique que termina um arraste não seleciona
      const k = selKey(s), now = performance.now(), again = sel && selKey(sel) === k;
      const dbl = lastTap.k === k && now - lastTap.t < 380; lastTap = { k, t: now };
      if (s.from === 'slot' && !hero.equipment[s.slot]) { sel = null; renderAll(); AoB.Audio.play('ui_tick', { rate: 0.8 }); return; }
      // tocar de novo (toque) ou clicar duas vezes (mouse) veste / tira
      if ((touch && again) || dbl) { if (s.from === 'bag') return equip(s.idx); if (s.from === 'slot') return unequip(s.slot); }
      sel = s; AoB.Audio.play('ui_click', { vol: 0.6 }); renderAll(); hint(s);
    }
    function equip(idx, slot) {
      const id = hero.bag[idx], it = D.item(id); if (!it) return; slot = slot || it.slot;
      const before = derived(hero);
      if (!Game.equip(hero, id, slot)) { deny(slotEls[slot]); return; }
      AoB.Audio.play('equip'); if (slot === 'alt') AoB.Audio.play('bag_rummage', { vol: 0.45, delay: 0.06 });
      sel = { from: 'slot', slot }; changed(before, slot);
    }
    /** A arma da mão e a secundária trocam de lugar (fora da luta não custa nada). */
    function swapHands() {
      const before = derived(hero); if (!Game.swapHands(hero)) { deny(slotEls.alt); return; }
      AoB.Audio.play('equip', { rate: 1.1 }); AoB.Audio.play('bag_rummage', { vol: 0.45, delay: 0.05 });
      sel = { from: 'slot', slot: 'weapon' }; changed(before, 'weapon');
      const b = slotEls.alt; b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop');
    }
    function unequip(slot) {
      if (hero.bag.length >= BAG_MAX) { deny(slotEls[slot]); AoB.UI.toast('A bolsa está cheia (60). Venda algo na ferraria.', { icon: 'lock', kind: 'warn' }); return; }
      const before = derived(hero); if (!Game.unequip(hero, slot)) return;
      AoB.Audio.play('equip', { rate: 0.85 }); AoB.Audio.play('pickup', { vol: 0.4, delay: 0.05 }); sel = { from: 'bag', idx: hero.bag.length - 1 }; changed(before, slot);
    }
    function changed(before, slot) {
      pup.equip = Object.assign(pup.equip, R.equipLook(hero.equipment, hero.enchants, hero.runes));
      if (slot === 'weapon' && hero.equipment.weapon) pup.attack(pup.nextSwing(), {}); else { pup.setState('victory'); idleAt = pup.t + 0.9; }
      const b = slotEls[slot]; b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop');
      renderAll(); floatDeltas(before, derived(hero));
      if (o.onChange) o.onChange();
    }
    function deny(target) { AoB.Audio.play('ui_deny'); if (!target) return; target.classList.remove('is-deny'); void target.offsetWidth; target.classList.add('is-deny'); }
    function floatDeltas(a, b) {
      const out = [];
      for (const [k, name, unit] of STAT) { const d = Math.round(b[k]) - Math.round(a[k]); if (d) out.push({ d, t: `${d > 0 ? '+' : '−'}${Math.abs(d)}${unit} ${name}` }); }
      fx.replaceChildren(...out.slice(0, 4).map((x, i) => el('span', { class: 'inv__delta ' + (x.d > 0 ? 'is-up' : 'is-down'), style: { animationDelay: i * 70 + 'ms' } }, x.t)));
    }
    function setFilter(f) { filter = f; if (sel && sel.from !== 'slot') sel = null; renderAll(); }
    function sortBag() {
      hero.bag.sort((x, y) => { const a = D.item(x), b = D.item(y); return (SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]) || (power(b) - power(a)) || (b.tier - a.tier) || a.name.localeCompare(b.name); });
      sel = null; AoB.Audio.play('ui_tick', { rate: 1.2 }); renderAll(); if (o.onChange) o.onChange();
    }
    function hint(s) {   // passar o mouse numa peça acende o espaço onde ela vai
      const it = s && s.from === 'bag' ? D.item(hero.bag[s.idx]) : null;
      for (const k in slotEls) slotEls[k].classList.toggle('is-hint', !!it && (it.slot === k || (k === 'alt' && D.altOk(it))));
    }

    // ---------- arrastar (mouse e caneta; no toque, tocar escolhe e tocar de novo veste) ----------
    let ghost = null;
    function startPress(e, s, srcEl) {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (s.from === 'cons' || (s.from === 'slot' && !hero.equipment[s.slot])) return;
      drag = { s, x0: e.clientX, y0: e.clientY, moved: false, srcEl };
      g.addEventListener('pointermove', onMove); g.addEventListener('pointerup', onUp, { once: true });
    }
    function onMove(e) {
      if (!drag) return;
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
        drag.moved = true; const it = selItem(drag.s);
        ghost = el('div', { class: `inv-ghost rar rar--${it.rarity || 'common'}`, html: I().item(it, 28) }); doc.body.append(ghost);
        root.classList.add('is-dragging'); drag.srcEl.classList.add('is-lift');
        if (drag.s.from === 'bag') for (const k in slotEls) slotEls[k].classList.toggle('is-target', k === it.slot || (k === 'alt' && D.altOk(it)));
        else grid.classList.add('is-target');
        AoB.Audio.play('ui_tick', { rate: 0.9, vol: 0.6 });
      }
      ghost.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
    }
    function onUp(e) {
      g.removeEventListener('pointermove', onMove);
      const d = drag; if (!d) return;
      if (d.moved) {
        const over = doc.elementFromPoint(e.clientX, e.clientY), it = selItem(d.s);
        if (d.s.from === 'bag') {
          const slotEl = over && over.closest('.inv-slot'), onDoll = over && over.closest('.inv__doll');
          if (slotEl && slotEl.dataset.slot === 'alt' && D.altOk(it)) equip(d.s.idx, 'alt');               // nas costas (secundária)
          else if (slotEl && slotEl.dataset.slot && slotEl.dataset.slot !== it.slot) deny(slotEl);      // espaço errado: avisa
          else if (onDoll) equip(d.s.idx);                                                               // no espaço certo ou em cima do boneco: veste
        } else if (over && over.closest('.inv__side')) unequip(d.s.slot);
        if (ghost) ghost.remove(); ghost = null; root.classList.remove('is-dragging'); grid.classList.remove('is-target'); d.srcEl.classList.remove('is-lift');
        for (const k in slotEls) slotEls[k].classList.remove('is-target');
        setTimeout(() => { drag = null; }, 0);                              // deixa o "click" do fim do arraste passar sem selecionar
      } else drag = null;
    }

    // ---------- teclado: setas andam na grade, Enter escolhe e Enter de novo veste ----------
    function gridKeys(e) {
      const cells = [...grid.querySelectorAll('.inv-cell[data-k]')], i = cells.indexOf(doc.activeElement); if (i < 0) return;
      const cols = Math.max(1, Math.round(grid.clientWidth / cells[0].offsetWidth));
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols }[e.key];
      if (j !== undefined) { e.preventDefault(); const c = cells[Math.max(0, Math.min(cells.length - 1, j))]; c.focus(); AoB.Audio.play('ui_hover', { vol: 0.4 }); hint(keyToSel(c.dataset.k)); return; }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); const s = keyToSel(cells[i].dataset.k);
        if (sel && selKey(sel) === selKey(s) && s.from === 'bag') equip(s.idx); else pick(s);
        const again = grid.querySelector(`[data-k="${selKey(sel)}"]`) || grid.querySelector('.inv-cell[data-k]'); if (again) again.focus();
      }
    }

    // ---------- desenho do boneco (laço próprio enquanto o inventário estiver na tela) ----------
    const pup = new R.Puppet({ look: hero.look, origin: hero.origin, style: hero.styleId, equip: R.equipLook(hero.equipment, hero.enchants, hero.runes), facing: 1 });
    let idleAt = 0, last = performance.now(), raf = 0;
    const ctx = cv.getContext('2d');
    function frame(now) {
      if (!cv.isConnected) { raf = 0; return; }                              // aba trocada ou painel fechado: o laço para sozinho
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const dpr = Math.min(2, g.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      if (idleAt && pup.t >= idleAt) { idleAt = 0; pup.setState('idle'); }
      pup.update(dt);
      // o canvas ocupa o quadro todo, por trás dos espaços: o boneco cresce até a altura do quadro, sem invadir as colunas dos espaços
      const B = pup.bodyB(), side = slotEls.head.offsetWidth || 64;
      pup.scale = Math.max(0.6, Math.min((h - 18) / (158 * B.h), (w - 2 * side - 8) / (86 * B.w))); pup.x = pup.px = pup.tx = w / 2; pup.y = h - 10;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      // pedestal: luz quente no chão, para o boneco não flutuar no painel
      const gr = ctx.createRadialGradient(w / 2, h - 12, 4, w / 2, h - 12, w * 0.42); gr.addColorStop(0, 'rgba(230,191,90,.28)'); gr.addColorStop(1, 'rgba(230,191,90,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, h * 0.55, w, h * 0.45);
      pup.draw(ctx, 1);
    }

    renderAll();
    raf = requestAnimationFrame(frame);
    return { root, refresh: renderAll };
  };
})(typeof window !== 'undefined' ? window : globalThis);
