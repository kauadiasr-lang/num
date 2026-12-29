/* Painéis do jogo (lojas, taverna, contratos, portão). Tudo é DOM sobre o canvas; a regra vive em Game.* (puro e testado) —
 * aqui só se mostra, se explica o custo ANTES de pagar e se responde com som e movimento a cada compra. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons;

  // ---------- partida em andamento ----------
  const Run = AoB.Run = {
    state: null, slot: 0, dirtyAt: 0,
    set(state, slot) { this.state = state; this.slot = slot; AoB.Settings.set('lastSlot', slot); },
    /** Grava logo após recompensas e compras (seção 12). Nunca grava de um estado que acabou de falhar (Save.write cuida disso). */
    save() { if (!this.state) return false; const now = performance.now(); this.dirtyAt = now; return AoB.Save.write(this.slot, this.state); },
  };
  // ao sair da aba ou fechar: grava nas cenas andáveis (na luta não: o resultado é que grava, e uma luta pela metade não volta)
  const WALK_SCENES = ['plaza', 'road', 'forest'];
  g.addEventListener('pagehide', () => { if (Run.state && WALK_SCENES.includes(AoB.Engine.sceneId)) Run.save(); });
  g.document.addEventListener('visibilitychange', () => { if (g.document.hidden && Run.state && WALK_SCENES.includes(AoB.Engine.sceneId)) Run.save(); });

  // ---------- cópia do herói em arquivo (o navegador pode apagar os dados do site; usuário já perdeu um save assim) ----------
  /** Botão do menu de pausa: baixa o herói num arquivo .json e diz quando foi a última cópia. */
  Run.backupBtn = function () {
    if (!Run.state || !AoB.Save.download) return null;
    const b = UI.btn(`Baixar cópia (${AoB.Save.copyAgo(Run.slot)})`, { variant: 'ghost', icon: 'scroll', tip: 'Baixa o herói num arquivo para guardar fora do navegador. Entre parênteses: quando foi a última cópia. Para voltar: título → Carregar → Importar cópia.', onClick: () => {
      Run.save(); if (!AoB.Save.download(Run.slot, Run.state.hero.name)) { UI.toast('Não consegui ler o herói para copiar.', { icon: 'info', kind: 'bad' }); return; }
      b.querySelector('.btn__label').textContent = 'Baixar cópia (hoje)'; AoB.Audio.play('latch', { vol: 0.5 }); UI.toast('Cópia do herói baixada.', { icon: 'check', kind: 'good' });
    } });
    return b;
  };
  /** Lembrete, uma vez por sessão: quem já jogou uns dias e nunca copiou (ou faz mais de 7 dias) recebe um aviso que não trava nada. */
  let reminded = false;
  Run.backupNudge = function () {
    if (reminded || !Run.state || !AoB.Save.copyAt || (Run.state.world.day || 1) < 3) return;
    const t = AoB.Save.copyAt(Run.slot); if (t && Date.now() - t < 7 * 864e5) return;
    reminded = true; g.setTimeout(() => UI.toast(t ? 'Sua última cópia do herói tem mais de uma semana. Pausa → Baixar cópia.' : 'Guarde uma cópia do herói fora do navegador: Pausa → Baixar cópia.', { icon: 'scroll', ms: 7000 }), 2500);
  };

  const P = AoB.Panels = {};
  const coin = n => UI.chip('coin', AoB.fmt(n), 'chip--gold');
  P.coin = coin;

  // ---------- descrição de itens (raridade tem forma E cor; a regra do item é sempre dita em texto) ----------
  P.ruleOf = it => { const r = it && it.rule && Game.ITEM_RULES[it.rule]; return r ? { name: r.name, text: typeof r.desc === 'function' ? r.desc(it.tier || 0) : r.desc } : null; };
  P.statsOf = it => {
    if (!it) return '';
    if (it.slot === 'weapon') { const cls = D.weaponClasses && D.weaponClasses[it.cls]; return `Dano ${it.dmg} · alcance ${it.range[0] === it.range[1] ? it.range[0] : it.range[0] + '–' + it.range[1]}${cls ? ' · ' + cls.name : ''}`; }
    if (it.slot === 'body') return `Armadura ${it.armor} · esquiva ${it.dodge >= 0 ? '+' : ''}${it.dodge}`;
    if (it.slot === 'head') return `Armadura ${it.armor}`;
    if (it.slot === 'offhand') return it.kind === 'shield' ? `Armadura ${it.armor} · guarda +${Math.round(it.guardBonus * 100)}%` : `Inteligência +${it.attrs.int} · mana +${it.mp}`;
    // amuleto com regra: a linha da regra (ITEM_RULES, a que vale na luta) já diz tudo — o texto da peça repetia, e em seis
    // deles discordava da regra ("+8% de precisão" contra "+6"); só o amuleto sem regra mostra o texto da peça
    if (it.slot === 'charm') return it.rule && Game.ITEM_RULES[it.rule] ? '' : it.blurb || '';
    if (it.slot === 'hands' || it.slot === 'legs' || it.slot === 'feet') {   // peça de verbo: metal segura um pouco (e pesa nas pernas/pés); couro não segura nada
      const bits = [it.look === 'metal' ? 'Metal' : 'Couro']; if (it.armor) bits.push(`armadura ${it.armor}`); if (it.dodge) bits.push(`esquiva ${it.dodge}`); return bits.join(' · ');
    }
    if (it.slot === 'ranged') {
      const fx = { dardos: `atravessa ${Math.round(it.pierce * 100)}% da armadura`, facas: `sangramento ${it.status[0] ? it.status[0].ch : 0}%`, funda: `atordoa ${it.status[0] ? it.status[0].ch : 0}%`, rede: 'prende os pés (sempre)' }[it.kind];
      return `Arremesso · dano ${it.dmg} · alcance ${it.range[0]}–${it.range[1]} · ${it.uses} por luta${fx ? ' · ' + fx : ''}`;
    }
    if (it.slot === 'ring') return it.rule === 'imperial' ? 'Anel · rende mais em cada vitória' : 'Anel · muda o jeito de pagar ou usar feitiços';
    if (it.slot === 'book') return D.skills[it.skill] && D.skills[it.skill].spell ? 'Ensina um feitiço: ' + D.skills[it.skill].desc : 'Ensina uma habilidade nova';
    if (it.slot === 'consumable') return it.desc;
    return '';
  };
  /** Valor de comparação para o delta na loja ("+4" frente ao que está equipado). */
  const power = it => !it ? 0 : it.slot === 'weapon' ? it.dmg : (it.armor || 0) + (it.attrs ? it.attrs.int * 2 : 0);
  // peças de verbo e joias não têm "+N" na loja: são escolhas, não degraus (o texto da regra diz o que cada uma faz)
  const NO_DELTA = { charm: 1, book: 1, ring: 1, hands: 1, legs: 1, feet: 1, ranged: 1 };
  P.itemRow = function (id, o = {}) {
    const it = D.item(id); if (!it) return el('div');
    const rar = it.rarity || 'common', stats = o.stats !== false ? P.statsOf(it) : '', rule = P.ruleOf(it);
    const cur = o.compare ? Run.state.hero.equipment[it.slot] : null, delta = o.compare && !NO_DELTA[it.slot] ? power(it) - power(D.item(cur)) : null;
    const badge = el('span', { class: `rar-badge rar--${rar}` }, el('span', { html: I().svg((D.rarityIcon && D.rarityIcon[rar]) || 'minus', 12) }), (D.rarityNames && D.rarityNames[rar]) || rar);
    const en = it.slot === 'weapon' && Game.enchantOf(Run.state.hero, id) ? D.enchants[Game.enchantOf(Run.state.hero, id)] : null;
    const main = el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name, ' ', badge), el('div', { class: 'item__meta' }, stats),
      rule ? el('div', { class: 'item__meta', style: { color: 'var(--bronze-4)' } }, `${rule.name}: ${rule.text}`) : null,
      en ? el('div', { class: 'item__meta ench-line', style: { color: en.color } }, el('span', { html: I().svg(en.icon, 13) }), ` ${en.name}: ${en.verb.toLowerCase()}`) : null,
      it.bone && Game.fixText ? (fx => el('div', { class: 'item__meta ench-line', style: { color: '#c9e3a8' } }, el('span', { html: I().svg('skull', 13) }), ` Encantamento Fixo (${fx.name}): ${fx.text}`))(Game.fixText(Run.state.hero, id)) : null,
      P.runeLine ? P.runeLine(id) : null);
    const ico = el('span', { class: 'item__ico', html: I().item(it, 24) });
    const row = el('div', { class: `item rar rar--${rar}${rar === 'legend' ? ' item--legend' : ''}` }, ico, main);
    if (delta !== null && delta !== 0) row.append(el('span', { class: delta > 0 ? 'delta-up' : 'delta-down', 'data-tip': delta > 0 ? 'Melhor que o equipado' : 'Pior que o equipado' }, el('span', { html: I().svg(delta > 0 ? 'chevron' : 'minus', 14) }), (delta > 0 ? '+' : '') + delta));
    return row;
  };

  // ---------- compra e venda ----------
  function buyButton(price, why, onClick) {
    const hero = Run.state.hero, short = hero.gold < price;
    return UI.btn(String(AoB.fmt(price)), { variant: 'primary', cls: 'btn--sm', icon: 'coin', disabled: short || !!why, why: why || (short ? `Faltam ${AoB.fmt(price - hero.gold)} de ouro.` : ''), sfx: 'none', onClick });
  }
  function doBuy(id, price, redraw) {
    const state = Run.state, it = D.item(id);
    if (!Game.buy(state, id, price)) { AoB.Audio.play('ui_deny'); UI.toast('Não consegui comprar: bolsa cheia ou limite do item.', { icon: 'lock', kind: 'warn' }); return; }
    AoB.Audio.play('buy'); AoB.Audio.play(price >= 400 ? 'coin_big' : 'coin', { delay: 0.05 }); AoB.bus.emit('gold-changed');
    UI.toast(it.slot === 'book' ? `Você aprendeu ${D.skills[it.skill].name}.` : `${it.name} comprado${it.slot === 'consumable' ? '' : ' — está na sua bolsa'}.`, { icon: 'check' });
    if (it.rarity === 'legend') AoB.Audio.play('reveal_legend'); else if (it.rarity === 'rare' || it.rarity === 'epic') AoB.Audio.play('reveal_rare'); else if (it.rarity === 'uncommon') AoB.Audio.play('reveal_uncommon');
    Run.save(); redraw();
  }

  function sellList(redraw) {
    const hero = Run.state.hero, box = el('div', { class: 'stack' });
    if (!hero.bag.length) box.append(el('p', { class: 'prose muted' }, 'A bolsa está vazia. O que você comprar e o que cair das lutas aparece aqui.'));
    hero.bag.forEach(id => {
      const it = D.item(id), hotX = Game.hotList ? Game.hotList(Run.state).find(x => x.id === id) : null;
      const row = el('div', { class: 'card row' }, el('div', { class: 'grow' }, P.itemRow(id, { compare: true }), hotX ? UI.chip('flame', `Quente · ${hotX.d - Run.state.world.day + 1}d`, 'chip--danger', 'Roubada: vender numa cidade chama a guarda; com estrela no mural, o portão revista.') : ''),
        UI.btn('Equipar', { variant: 'ghost', cls: 'btn--sm', onClick: () => { if (Game.equip(hero, id)) { AoB.Audio.play('equip'); Run.save(); redraw(); } } }),
        it.relic ? UI.chip('lock', 'Relíquia: não se vende') : UI.btn('Vender ' + it.sell, { variant: 'quiet', cls: 'btn--sm', icon: 'coin', sfx: 'none', onClick: async () => {
          // mercadoria quente (src/game/regiontools.js): o comerciante da cidade reconhece a peça roubada e chama a guarda
          const hot = Game.isHot && Game.isHot(Run.state, id);
          if (hot && !(await UI.confirm({ title: 'Mercadoria quente', icon: 'flame', text: `${it.name} saiu de uma banca dos Desterrados há pouco. O comerciante vai reconhecer e chamar a guarda: +1 estrela de procurado. (O Receptador, na vila, esfria a peça.)`, yes: `Vender mesmo assim (${it.sell})`, no: 'Guardar', danger: true }))) return;
          if (!hot && it.rarity !== 'common' && it.rarity !== 'uncommon' && !(await UI.confirm({ title: 'Vender item raro?', text: `${it.name} vale ${it.sell} de ouro. Vender é definitivo.`, yes: 'Vender', danger: true }))) return;
          const hs = hot ? Game.hotSell(Run.state, id) : null;
          Game.sell(hero, id); AoB.Audio.play('coin'); Run.save(); redraw();
          if (hs && hs.hot) { AoB.Audio.play('whistle', { vol: 0.6, delay: 0.2 }); UI.banner('A guarda foi chamada', `Procurado: ${'★'.repeat(hs.bounty)}`, { kind: 'crimson', ms: 2400 }); } } }));
      box.append(row);
    });
    return box;
  }

  const SHOPS = {
    smith: { title: 'Ferraria', icon: 'anvil', intro: 'Armas forjadas hoje. O estoque muda a cada dia; peças vendidas não voltam até amanhã.' },
    armorer: { title: 'Armaria', icon: 'armor', intro: 'Armaduras, elmos e escudos. Armadura pesada protege mais e deixa você mais lento para esquivar.' },
    arcane: { title: 'Mercado Arcano', icon: 'sparkle', intro: 'Amuletos com regras próprias e livros que ensinam habilidades novas.' },
  };
  P.shop = function (kind) {
    const state = Run.state, def = SHOPS[kind], npc = (D.npcs[state.world.city] || {})[kind];
    const gold = el('div', { class: 'row', style: { justifyContent: 'flex-end' } });
    const upd = () => { gold.innerHTML = ''; gold.append(UI.chip('coin', AoB.fmt(state.hero.gold) + ' de ouro', 'chip--gold')); };
    const h = UI.open({ id: 'shop', title: def.title, icon: def.icon, width: '42rem', body: el('div', { class: 'stack' }), cls: 'panel--tall', theme: kind });
    const draw = () => {
      upd();
      const no = Game.immoralRefuses && Game.immoralRefuses(state, kind);          // imoralidade celestial (src/game/heaven.js): hoje este mercador não vende nada
      const stockBox = () => {
        const box = el('div', { class: 'stack' });
        if (no) { box.append(AoB.DawnUI.refuseBox(npc)); return box; }
        if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), npc.lines[AoB.cosmetic.int(0, npc.lines.length - 1)]));
        box.append(el('p', { class: 'prose muted' }, def.intro));
        const stock = Game.shopStock(state, kind);
        if (!stock.length) box.append(el('p', { class: 'prose' }, 'Hoje não há mais nada. Volte amanhã.'));
        for (const s of stock) {
          const it = D.item(s.id), isBook = it.slot === 'book', known = isBook && Game.knownSkills(state.hero).includes(it.skill);
          const row = el('div', { class: 'card row' }, el('div', { class: 'grow' }, P.itemRow(s.id, { compare: true })));
          if (s.featured) row.prepend(UI.chip('star', 'Raro do dia', 'chip--gold'));
          if (isBook && D.skills[it.skill].spell) row.prepend(UI.chip('sparkle', 'Feitiço do dia', 'chip--gold'));
          row.append(buyButton(s.price, known ? 'Você já sabe esta habilidade.' : (state.hero.bag.length >= 60 && !isBook ? 'Bolsa cheia.' : ''), () => doBuy(s.id, s.price, draw)));
          box.append(row);
        }
        return box;
      };
      const list = [{ id: 'buy', label: 'Comprar', icon: 'coin', render: stockBox }, { id: 'sell', label: 'Bolsa e venda', icon: 'bag', render: () => sellList(draw) }];
      if (kind === 'arcane') list.splice(1, 0, { id: 'ench', label: 'Encantar', icon: 'sparkle', render: () => enchantBox(draw) });
      if (kind === 'arcane' && P.lineageBox) list.splice(2, 0, { id: 'lin', label: 'Linhagens', icon: 'bat', render: () => P.lineageBox(draw, 'arcane') });
      // runas (src/ui/runes.js): cada cidade tem o seu ofício — é um motivo de viajar, não um menu a mais em todo lugar
      if (P.runeBox && kind === 'smith' && state.world.city === D.runeCultures.anao.city) list.splice(1, 0, { id: 'forja', label: 'Forja rúnica', icon: 'anvil', render: () => P.runeBox(draw, 'anao') });
      if (P.runeBox && kind === 'arcane' && state.world.city === D.runeCultures.elfo.city) list.splice(1, 0, { id: 'atelie', label: 'Ateliê', icon: 'leaf', render: () => P.runeBox(draw, 'elfo') });
      const tabs = UI.tabs(no ? list.filter(t => t.id === 'buy' || t.id === 'sell' || t.id === 'lin') : list, { initial: tabs_cur() });
      h.body.innerHTML = ''; h.body.append(gold, tabs); h._tabs = tabs;
    };
    const tabs_cur = () => (h._tabs && h._tabs.current && h._tabs.current()) || 'buy';
    draw(); return h;
  };

  // ---------- encantar (Mercado Arcano) ----------
  // Escolhe a arma (equipada ou na bolsa) e depois o encantamento. Cada um mostra o verbo, o preço e o motivo quando não dá.
  let enchSel = null;
  function enchantBox(redraw) {
    const state = Run.state, hero = state.hero, box = el('div', { class: 'stack' });
    const weapons = [...new Set([hero.equipment.weapon, ...hero.bag].filter(id => id && id !== 'bare' && D.item(id) && D.item(id).slot === 'weapon'))];
    box.append(el('p', { class: 'prose muted' }, 'Um encantamento muda o que a arma FAZ ao acertar, não só o dano. Fica preso à arma: trocar de arma e voltar mantém. Encantar de novo troca o antigo.'));
    if (D.runeCultures) box.append(el('p', { class: 'item__meta' }, el('span', { html: I().svg('anvil', 13) }), ` Runas são outro ofício: a ${D.runeCultures.anao.place} grava as anãs nas armaduras, o ${D.runeCultures.elfo.place} cultiva as élficas em arma, arremesso, anel e amuleto.`));
    if (!weapons.length) { box.append(el('p', { class: 'prose' }, 'Você não tem armas para encantar. Mãos nuas não seguram runas.')); return box; }
    if (!weapons.includes(enchSel)) enchSel = weapons[0];
    const pick = el('div', { class: 'ench-weapons' });
    for (const id of weapons) {
      const it = D.item(id), cur = Game.enchantOf(hero, id), E = cur && D.enchants[cur];
      const b = el('button', { class: 'ench-wpn' + (id === enchSel ? ' is-on' : ''), type: 'button', 'aria-pressed': String(id === enchSel), style: E ? { '--ench': E.color } : null },
        el('span', { class: 'item__ico', html: I().item(it, 22) }), el('span', { class: 'grow' }, el('b', null, it.name), el('small', null, id === hero.equipment.weapon ? 'Equipada' : 'Na bolsa')),
        E ? el('span', { class: 'ench-dot', html: I().svg(E.icon, 16), 'data-tip': E.name }) : null);
      b.addEventListener('click', () => { enchSel = id; AoB.Audio.play('ui_tab'); redraw(); });
      pick.append(b);
    }
    box.append(pick);
    const it = D.item(enchSel), cur = Game.enchantOf(hero, enchSel), price = Game.enchantPrice(it);
    // arma de osso do Rei (src/game/king.js): os botões ficam travados; o motivo vem escrito antes deles, não só na dica do botão
    if (it && it.bone) box.append(el('p', { class: 'item__meta', style: { color: '#c9e3a8' } }, el('span', { html: I().svg('skull', 13) }), ' ' + Game.canEnchant(Run.state, enchSel, D.enchantOrder[0]).why));
    for (const eid of D.enchantOrder) {
      const E = D.enchants[eid], ck = Game.canEnchant(state, enchSel, eid), mats = Object.keys(E.mats || {});
      const card = el('div', { class: 'card row ench-card' + (cur === eid ? ' is-cur' : ''), style: { '--ench': E.color } },
        el('span', { class: 'ench-ico', html: I().svg(E.icon, 26) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, E.name, ' ', el('span', { class: 'chip chip--sm' }, E.verb)), el('div', { class: 'item__meta' }, E.desc),
          mats.length ? el('div', { class: 'item__meta', style: { color: E.color } }, 'Também custa: ' + mats.map(m => `${E.mats[m]} × ${D.mats[m].name} (tem ${hero.mats[m] || 0})`).join(', ')) : null));
      if (cur === eid) card.append(UI.chip('check', 'Na arma', 'chip--gold'));
      else card.append(UI.btn(AoB.fmt(price), { variant: 'primary', cls: 'btn--sm', icon: 'coin', sfx: 'none', disabled: !ck.ok, why: ck.why || '', onClick: async () => {
        if (cur && !(await UI.confirm({ title: 'Trocar o encantamento?', text: `${it.name} perde ${D.enchants[cur].name} e ganha ${E.name}.`, yes: 'Encantar' }))) return;
        if (!Game.enchant(state, enchSel, eid)) { AoB.Audio.play('ui_deny'); return; }
        AoB.Audio.play('forge', { vol: 0.7 }); AoB.Audio.play('reveal_rare', { delay: 0.15 }); AoB.bus.emit('gold-changed');
        UI.banner(E.name, it.name, { kind: 'gold', ms: 1500 }); Run.save(); redraw(); } }));
      box.append(card);
    }
    return box;
  }

  // página do guia: lida das tabelas (D.enchants, D.weakness, D.mats), então um encantamento novo aparece sozinho
  AoB.guidePage({ id: 'encantamentos', label: 'Encantamentos', icon: 'sparkle', order: 55, build() {
    const tierPrice = D.enchantPrice.map((p, i) => `${D.tierNames[i]} ${p}`).join(' · ');
    return [
      { title: 'Como encantar', intro: 'No Mercado Arcano de qualquer cidade, aba Encantar.', steps: [
        { icon: 'sword', name: 'Escolha a arma', text: 'A equipada ou qualquer uma da bolsa. Mãos nuas não aceitam runas (manoplas e cestus aceitam).' },
        { icon: 'sparkle', name: 'Escolha o encantamento', text: 'Cada um muda o que a arma faz ao acertar. Encantar de novo troca o antigo.' },
        { icon: 'coin', name: 'Pague', text: `O preço depende do tier da arma: ${tierPrice}. Alguns pedem material também.` },
        { icon: 'eye', name: 'Veja na luta', text: 'A lâmina brilha na cor do elemento e cada efeito tem som e cor próprios.' }] },
      { title: 'Encantamentos', intro: 'Nenhum é só "mais dano": cada um tem um verbo. Os de liga mais alta só aparecem quando você chega lá.',
        entries: D.enchantOrder.map(id => { const E = D.enchants[id]; return { icon: E.icon, name: E.name, tags: [['bolt', E.verb], ['crown', 'a partir de ' + AoB.Game.tierDiv(E.league).name + ' ou do nível ' + AoB.Game.tierDiv(E.league).levels[0]]].concat(Object.keys(E.mats || {}).map(m => ['drop', `${E.mats[m]} × ${D.mats[m].name}`])), text: E.desc }; }) },
      { title: 'Estados novos', entries: ['ember', 'frost', 'poison'].map(id => ({ icon: D.statuses[id].icon, name: D.statuses[id].name, text: D.statuses[id].desc })) },
      { title: 'Fraquezas', intro: 'Criaturas e linhagens sofrem 25% a mais do elemento oposto. Na primeira vez que acontece, aparece "Fraqueza!" sobre o alvo.',
        entries: Object.keys(D.weakness).map(k => ({ icon: { vampiro: 'bat', sombra: 'moon', luz: 'sun', fera: 'paw', corrompido: 'skull' }[k] || 'skull', name: k[0].toUpperCase() + k.slice(1), text: 'Fraco contra: ' + D.weakness[k].map(e => D.enchants[e].name + ` (${e})`).join(', ') + '.' })) },
      { title: 'Materiais', intro: 'Ficam numa bolsa própria e não ocupam quadrado.', entries: Object.values(D.mats).map(m => ({ icon: m.icon, name: m.name, text: m.desc })) },
    ];
  } });

  // ---------- taverna ----------
  P.tavern = function () {
    const state = Run.state, hero = state.hero, npc = (D.npcs[state.world.city] || {}).tavern;
    const h = UI.open({ id: 'tavern', title: 'Taverna', icon: 'mug', width: '46rem', body: el('div'), cls: 'panel--tall' });
    const draw = () => {
      const tabs = UI.tabs([
        { id: 'rest', label: 'Descansar', icon: 'bed', render: () => P.restTab(state, h, npc) },      // quarto pago + lembrança do beco (src/ui/rest.js)
        { id: 'supply', label: 'Suprimentos', icon: 'potion', render: () => {
          const box = el('div', { class: 'stack' });
          if (Game.immoralRefuses && Game.immoralRefuses(state, 'tavern')) { box.append(AoB.DawnUI.refuseBox(npc)); return box; }
          for (const s of Game.supplyStock(state)) {
            const it = D.consumables[s.id], have = hero.inventory[s.id] || 0;
            box.append(el('div', { class: 'card row' }, el('div', { class: 'grow' }, el('div', { class: 'item' }, el('span', { class: 'item__ico', html: I().item(it, 26) }), el('div', null, el('div', { class: 'item__name' }, it.name, have ? el('small', { class: 'muted' }, ` · você tem ${have}`) : null), el('div', { class: 'item__meta' }, it.desc), Game.potionWhy && Game.potionWhy(hero, it) ? el('div', { class: 'item__meta muted' }, `${Game.potionWhy(hero, it)}: para você, só serve de ingrediente na Destilaria.`) : null))),
              buyButton(s.price, have >= 9 ? 'Limite de 9 por item.' : '', () => doBuy(s.id, s.price, draw))));
          }
          return box; } },
        { id: 'barber', label: 'Barbeiro', icon: 'mirror', render: () => P.barberTab(state, draw) },
        // covis trancados (src/ui/unlocks.js): quem sabe abrir cada covil bebe aqui
        ...(P.unlockBox ? [{ id: 'quests', label: 'Missões', icon: 'key', render: () => P.unlockBox(state, draw) }] : []),
        // pedidos da gente da cidade (src/ui/cityquests.js): quem pede e onde está; "Ir até" leva o herói (a praça ouve 'cq-goto')
        ...(P.cqBox ? [{ id: 'cq', label: 'Pedidos', icon: 'scroll', render: () => P.cqBox(state, state.world.city, draw, who => { h.close(); AoB.bus.emit('cq-goto', who); }) }] : []),
        { id: 'rumor', label: 'Boatos', icon: 'scroll', render: () => {
          const r = AoB.dailyRng(state.seed, state.world.day, 'rumor'), list = D.rumors.slice(), picks = []; for (let i = 0; i < 3; i++) picks.push(list.splice(r.int(0, list.length - 1), 1)[0]);
          return el('div', { class: 'stack' }, el('p', { class: 'prose muted' }, 'A taverna sabe de tudo. Hoje, três conversas ouvidas:'), ...picks.map(t => el('div', { class: 'card row' }, el('span', { html: I().svg('info', 20) }), el('p', { class: 'prose grow', style: { margin: 0 } }, t))));
        } }], { initial: h._cur || 'rest', onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; h.body.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.chip('coin', AoB.fmt(hero.gold) + ' de ouro', 'chip--gold')), tabs);
    };
    AoB.bus.on('gold-changed', draw); draw(); return h;
  };

  /** Barbeiro: o herói no espelho (com o penteado escolhido, sem elmo) e os seletores de penteado, barba e cor. Mexer só muda a
   *  prévia; o ouro sai ao apertar "Cortar" (Game.barber, que não cobra se nada mudou). */
  P.barberTab = function (state, redraw) {
    const R = AoB.Render, hero = state.hero, lk = hero.look, fem = lk.sex === 'f', pick = { hairStyle: lk.hairStyle | 0, beard: lk.beard | 0, hair: lk.hair };
    const cv = el('canvas', { class: 'barber__mirror', 'aria-label': 'Prévia do herói no espelho' });
    const price = Game.barberPrice(hero), same = () => pick.hairStyle === (lk.hairStyle | 0) && pick.beard === (lk.beard | 0) && pick.hair === lk.hair;
    let cutBtn = null, undoBtn = null;
    const refreshBtns = () => {
      const s = same(), short = hero.gold < price;
      if (s || short) cutBtn.setAttribute('aria-disabled', 'true'); else cutBtn.removeAttribute('aria-disabled'); cutBtn.dataset.why = s ? 'Escolha outro penteado, barba ou cor primeiro.' : short ? `Faltam ${AoB.fmt(price - hero.gold)} de ouro.` : '';
      if (!cutBtn.dataset.why) delete cutBtn.dataset.why; undoBtn.hidden = s;
    };
    const steppers = [];
    const row = (label, node) => el('div', { class: 'look-row' }, el('span', { class: 'look-row__l' }, label), node);
    const hs = UI.stepper({ label: 'Penteado', names: D.hairStyles.map(x => x.name), value: pick.hairStyle, cls: 'stepper--hairStyle', onChange: i => { pick.hairStyle = i; refreshBtns(); } }); steppers.push(hs);
    const bd = fem ? null : UI.stepper({ label: 'Barba', names: D.beards.map(x => x.name), value: pick.beard, cls: 'stepper--beard', onChange: i => { pick.beard = i; refreshBtns(); } }); if (bd) steppers.push(bd);
    const sw = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Cor do cabelo' });
    const paintSw = () => { sw.innerHTML = ''; D.looks.hair.forEach((col, i) => { const on = pick.hair === col; sw.append(el('button', { type: 'button', class: 'swatch' + (on ? ' is-on' : ''), style: { '--sw': col }, 'aria-pressed': on, 'aria-label': `Cor ${i + 1}`, 'data-tip': `Cor ${i + 1}`, 'data-sfx': 'none', onclick: () => { pick.hair = col; AoB.Audio.play('ui_click', { rate: 1 + i * 0.04 }); paintSw(); refreshBtns(); } }, on ? el('span', { html: I().svg('check', 14) }) : null)); }); };
    paintSw();
    cutBtn = UI.btn(`Cortar · ${AoB.fmt(price)}`, { variant: 'primary', icon: 'coin', sfx: 'none', onClick: () => {
      if (cutBtn.hasAttribute('aria-disabled')) { AoB.Audio.play('ui_deny'); UI.shake(cutBtn); return; }
      const r = Game.barber(state, pick);
      if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why === 'gold' ? 'Ouro insuficiente para o barbeiro.' : 'Nada mudou.', { icon: 'lock', kind: 'warn' }); return; }
      AoB.Audio.play('barber_snip'); AoB.Audio.play('coin', { delay: 0.12 });
      UI.toast(`Cabelo novo: ${D.hairStyles[lk.hairStyle].name}${fem ? '' : ' · ' + D.beards[lk.beard].name}.`, { icon: 'check' });
      Run.save(); AoB.bus.emit('look-changed'); AoB.bus.emit('gold-changed');
    } });
    undoBtn = UI.btn('Desfazer', { variant: 'ghost', cls: 'btn--sm', icon: 'refresh', onClick: () => { pick.hairStyle = lk.hairStyle | 0; pick.beard = lk.beard | 0; pick.hair = lk.hair; hs.set(pick.hairStyle); if (bd) bd.set(pick.beard); paintSw(); refreshBtns(); } });
    refreshBtns();
    const box = el('div', { class: 'barber' }, el('div', { class: 'barber__glass' }, cv),
      el('div', { class: 'stack barber__ctl' }, el('p', { class: 'prose muted', style: { margin: 0 } }, `O barbeiro corta, apara e tinge. ${AoB.fmt(price)} de ouro, só se mudar alguma coisa.`),
        row('Penteado', hs), bd ? row('Barba', bd) : null, row('Cor', sw), el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'flex-end' } }, undoBtn, cutBtn)));
    // espelho: o herói da cintura para cima, sem elmo (o penteado precisa aparecer), respirando no seu próprio laço
    const eq = R.equipLook(Object.assign({}, hero.equipment, { head: null }), hero.enchants, hero.runes);
    const pup = new R.Puppet({ look: Object.assign({}, lk), origin: hero.origin, style: hero.styleId, equip: eq, facing: 1 });
    const ctx = cv.getContext('2d'); let last = performance.now();
    const frame = now => {
      if (!cv.isConnected) return; g.requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const dpr = Math.min(2, g.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      Object.assign(pup.look, { hairStyle: pick.hairStyle, beard: fem ? 0 : pick.beard, hair: pick.hair }); pup.update(dt);
      // a cabeça ocupa o espelho: escala pela altura do quadro, pés bem abaixo da borda
      const B = pup.bodyB(); pup.scale = h / (58 * B.h); pup.x = pup.px = pup.tx = w / 2 - 6; pup.y = 0;
      const a = pup.anchor('head', 1); pup.y = h * 0.42 - a.y;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); pup.draw(ctx, 1);
    };
    g.requestAnimationFrame(frame);
    box.qa = { pick, pup };
    return box;
  };

  // ---------- quadro de contratos ----------
  P.board = function () {
    const state = Run.state, h = UI.open({ id: 'board', title: 'Quadro da Cidade', icon: 'scroll', width: '40rem', body: el('div'), cls: 'panel--tall' });
    // quatro abas: contratos (de sempre), o cartaz de procurado da semana, os bicos e a jornada da cidade (src/ui/side.js)
    const draw = () => {
      const tabs = UI.tabs([{ id: 'contracts', label: 'Contratos', icon: 'scroll', render: contracts }, { id: 'wanted', label: 'Procurado', icon: 'skull', render: () => P.wantedBox(draw) },
        { id: 'jobs', label: 'Bicos', icon: (D.jobs[state.world.city] || {}).icon || 'hammer', render: () => P.jobsBox(draw) }]
        .concat(P.journeyBox && D.journeys && D.journeys[state.world.city] ? [{ id: 'journey', label: 'Jornada', icon: D.journeys[state.world.city].icon, render: () => P.journeyBox(draw) }] : []), { initial: h._cur || 'contracts', onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; h.body.append(tabs);
    };
    const contracts = () => {
      const box = el('div', { class: 'stack' });
      box.append(el('p', { class: 'prose muted' }, 'Três contratos por dia. Aceite os que combinam com seu jeito de lutar; o progresso conta em qualquer luta, na arena ou nos duelos rápidos.'));
      state.world.contracts.list.forEach((c, i) => {
        const t = D.contractTemplates.find(x => x.id === c.tpl), st = c.state;
        const pct = c.progress / c.n, bar = UI.bar('xp'); UI.setBar(bar, c.progress, c.n, `${c.progress}/${c.n}`);
        const act = st === 'open' ? UI.btn('Aceitar', { variant: 'primary', cls: 'btn--sm', onClick: () => { c.state = 'accepted'; Run.save(); draw(); } })
          : st === 'done' ? UI.btn('Receber', { variant: 'primary', cls: 'btn--sm', icon: 'coin', sfx: 'none', onClick: () => { const r = Game.claimContract(state, i); if (r) { AoB.Audio.play('coin_big'); UI.toast(`+${r.gold} de ouro, +${r.xp} de experiência`, { icon: 'check' }); if (r.levels.length) { AoB.Audio.play('levelup'); UI.banner(`Nível ${r.levels[r.levels.length - 1]}`, 'Você ficou mais forte', { kind: 'gold' }); } Run.save(); AoB.bus.emit('gold-changed'); draw(); } } })
          : st === 'claimed' ? UI.chip('check', 'Recebido') : UI.chip('hourglass', 'Em andamento');
        void pct;
        box.append(el('div', { class: `card${st === 'claimed' ? ' is-dim' : ''}` }, el('div', { class: 'row' }, el('span', { class: 'item__ico', html: I().svg(t ? t.icon : 'scroll', 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, t ? t.name : '?'), el('div', { class: 'item__meta' }, Game.contractText(c))), act),
          st === 'accepted' || st === 'done' ? el('div', { style: { marginTop: '.5rem' } }, bar) : null,
          el('div', { class: 'row', style: { marginTop: '.4rem' } }, coin(c.gold), UI.chip('star', c.xp + ' XP'))));
      });
      return box;
    };
    draw(); return h;
  };

  // ---------- portão: viagem entre as quatro cidades ----------
  P.gate = function () {
    const state = Run.state, hero = state.hero, h = UI.open({ id: 'gate', title: 'Portão da Cidade', icon: 'gate', width: '40rem', body: el('div', { class: 'stack' }) }), box = h.body;
    const cost = 60 + hero.level * 6, npc = (D.npcs[state.world.city] || {}).gate;
    if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), npc.lines[0]));
    // a pé há uma saída só: a estrada até a placa do meio da Terra do Meio, onde se escolhe o caminho (as outras cidades ou a trilha
    // da Floresta Ancestral). O destino não se escolhe aqui: é a placa que decide (src/scenes/road.js). A caravana paga continua
    // levando direto a cada cidade, sem andar (e sem passar pela floresta).
    const others = D.cityOrder.filter(id => id !== state.world.city).map(id => D.cities[id].name);
    box.append(el('div', { class: 'card row gate-foot', style: { borderLeft: '6px solid #c9a24a' } }, el('div', { class: 'grow' },
      el('div', { class: 'item__name' }, 'Sair a pé ', UI.chip('map', 'placa do meio')),
      el('div', { class: 'item__meta' }, `A estrada leva à Terra do Meio. Na placa do meio (uns ${Math.round(Game.ROAD.CROSS / 210 / 60)} minutos andando; o relógio anda junto) você escolhe o caminho: ${others.join(', ')} ou a trilha da Floresta Ancestral.`)),
      UI.btn('Sair a pé', { variant: 'primary', cls: 'btn--sm', icon: 'advance', onClick: () => {
        // a transição do próprio motor monta a estrada com a tela fechada (montar custa ~1 s num celular fraco: medido)
        h.close(); AoB.Audio.play('door_open', { vol: 0.45 });
        if (!Game.startRoad(state)) return; Run.save(); AoB.Engine.go('road', { state, slot: Run.slot, arrive: true }); } })));
    const sky = AoB.DawnUI && AoB.DawnUI.gateCard(() => h.close()); if (sky) box.append(sky);
    const deep = AoB.JurUI && AoB.JurUI.gateCard(() => h.close()); if (deep) box.append(deep);
    box.append(el('p', { class: 'prose muted' }, `A caravana leva direto a outra cidade em 6 horas, sem você andar (${cost} de ouro), e não passa pela floresta. Cada cidade tem estoque, mestres e especialidades próprios; a escada de ligas e o seu herói continuam os mesmos.`));
    // todas as estradas passam pela Terra do Meio: o mapa mostra o caminho (fecha o Portão e abre a carta; Voltar não reabre o Portão)
    if (P.worldMap) box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.btn('Ver o mapa do mundo', { variant: 'ghost', cls: 'btn--sm', icon: 'map', onClick: () => { h.close(); g.setTimeout(() => P.worldMap('plaza'), 200); } })));
    for (const id of D.cityOrder) {
      const c = D.cities[id], here = id === state.world.city, seen = state.world.visited.includes(id), pal = c.palette;
      // caravana: o atalho pago de sempre, direto à cidade (a pé, a saída é uma só: o cartão acima)
      const btn = here ? UI.chip('pin', 'Você está aqui') : UI.btn('Caravana', { variant: 'ghost', cls: 'btn--sm', icon: 'coin', disabled: hero.gold < cost, why: `Faltam ${cost - hero.gold} de ouro.`, tip: `6 horas, ${cost} de ouro`, onClick: async () => {
        hero.gold -= cost; AoB.Audio.play('coin'); h.close();
        let disc = null;          // primeira vez na cidade: experiência de descoberta (src/game/side.js), avisada depois da faixa da cidade
        await AoB.Engine.fade(1.1, () => { state.world.city = id; if (!state.world.visited.includes(id)) state.world.visited.push(id); disc = Game.discover && Game.discover(state, 'city:' + id); Game.advanceTime(state, 6); Game.refreshWorld(state); });
        Run.save(); AoB.Engine.go('plaza', { state, slot: Run.slot, arrive: true }, { instant: true }); if (AoB.SideUI) AoB.SideUI.discovered(disc, 2500); } });
      box.append(el('div', { class: `card row${here ? ' is-selected' : ''}`, style: { borderLeft: `6px solid ${pal.accent}` } }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, c.name, ' ', UI.chip(D.origins[c.origin].icon, D.origins[c.origin].name)), el('div', { class: 'item__meta' }, c.blurb), el('div', { class: 'item__meta' }, `Especialidade: ${c.specialty.map(s => (D.weaponClasses && D.weaponClasses[s] && D.weaponClasses[s].name) || (s === 'shield' ? 'Escudos' : s)).join(', ')}${seen ? '' : ' · nunca visitada'}`),
        // o ofício rúnico da cidade (Forja de Kharzum, Ateliê de Sylvaneth): o motivo de ir até lá
        ...Object.values(D.runeCultures || {}).filter(C => C.city === id).map(C => el('div', { class: 'item__meta', style: { color: C.color } }, el('span', { html: I().svg(C.icon, 13) }), ` ${C.place}: ${C.name.toLowerCase()}`))), el('div', { class: 'row gate-go', style: { gap: '.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' } }, btn)));
    }
    return h;
  };
})(typeof window !== 'undefined' ? window : globalThis);
