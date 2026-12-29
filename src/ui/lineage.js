/* Linhagens na interface: escolher e começar o rito (aba Linhagens do Mercado Arcano), a rede de nós (aqui e na Ficha)
 * e a página do guia. A regra vive em src/game/lineage.js; aqui só se mostra o custo e o motivo ANTES de pagar.
 * A rede é desenhada de verdade (linhas entre os nós, como uma constelação), porque cada nó pede UM dos nós ligados antes:
 * uma lista não mostraria que existem dois caminhos até o último. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, P = AoB.Panels, Run = AoB.Run, I = () => AoB.Icons;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const linSel = {};                  // nó selecionado por linhagem (sobrevive ao redesenho do painel)

  /** Começa a luta do rito; ao voltar, o herói reaparece onde estava na rua. */
  P.startRite = async function (linId) {
    if (linId === 'luz') return P.startVigil();
    const state = Run.state, L = D.lineages[linId], ck = Game.canStartRite(state, linId); if (!ck.ok) return;
    const foe = Game.riteFoe(state, linId), cost = Object.keys(L.cost).map(m => Game.matLabel(m, L.cost[m])).join(', ');
    AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.75 });
    const ok = await UI.confirm({ title: L.rite.title, icon: L.icon, yes: 'Começar', no: 'Ainda não', extra: AoB.Panels.foeRead(foe),
      text: `${L.rite.text} ${foe.name}, nível ${foe.level}. ${L.rite.tip} As ${cost} só são gastas se você vencer.` });
    if (!ok) return;
    UI.closeAll(); Run.save(); const at = Run.plazaX;
    const go = f => AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'),
      ret: what => { if (what === 'rematch') go(f); else AoB.Engine.go('plaza', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }); } }, { cx: 0.5, cy: 0.55 });
    go(foe);
  };

  /** O rito da Vigília (src/game/vigil.js): quatro lutas seguidas, do anoitecer ao amanhecer. Quem já é da Vigília refaz sem pagar. */
  P.startVigil = async function () {
    const state = Run.state, hero = state.hero, redo = hero.lineage === 'luz';
    if (!(redo ? Game.canRedoVigil(state) : Game.canStartRite(state, 'luz')).ok) return;
    const L = D.lineages.luz, w = Game.giftTarget(hero), cost = Object.keys(L.cost).map(m => Game.matLabel(m, L.cost[m])).join(', ');
    const hp = Game.hpf ? Math.round(Game.hpf(hero) * 100) : 100;
    AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.75 });
    const ok = await UI.confirm({ title: L.rite.title, icon: L.icon, yes: 'Acender a chama', no: 'Ainda não', text: [L.rite.text,
      Game.nightKey(state) === null ? 'Ainda há sol: você espera o anoitecer no templo.' : '', L.rite.tip,
      w ? `No amanhecer, ${w.name} recebe o Presente do Poupador.` : 'Sem arma que receba a luz (punhos e ossos não recebem): o Presente espera por você na Ficha.',
      redo ? '' : `As ${cost} só são gastas se você vencer.`, hp < 80 ? `Atenção: você entra com ${hp}% da vida.` : ''].filter(Boolean).join(' ') });
    if (!ok) return;
    UI.closeAll(); Run.save(); const at = Run.plazaX;
    AoB.Engine.go('combat', { state, foe: Game.vigilWave(state, Game.vigilRite(state), 1), slot: Run.slot, assist: !!AoB.Settings.get('assist'),
      ret: () => AoB.Engine.go('plaza', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }) }, { cx: 0.5, cy: 0.55 });
  };

  /** O cartão do Presente: esperando uma arma, ou o convite para quem jurou a Vigília antes de o rito mudar. */
  function vigilCard(redraw, where) {
    const state = Run.state, hero = state.hero, card = (title, meta, act) => el('div', { class: 'card row lin-detail lin-gift', style: { '--lin': D.lineages.luz.color } },
      el('span', { class: 'lin-ico', html: I().svg('sun', 24) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, title), el('div', { class: 'item__meta' }, meta)), act);
    if (hero.gift === 'pending') {
      const w = Game.giftTarget(hero);
      return card('O Presente do Poupador espera', w ? `A luz vai para ${w.name}.` : 'Empunhe uma arma: punhos e armas de osso não recebem a luz.',
        UI.btn('Receber', { variant: 'primary', cls: 'btn--sm', icon: 'sun', sfx: 'none', disabled: !w, why: 'Empunhe uma arma primeiro.', onClick: () => {
          const r = Game.grantGift(state); if (!r.id) return;
          AoB.Audio.play('reveal_legend'); UI.banner('Presente do Poupador', D.item(r.id).name, { kind: 'gold', ms: 2200 }); AoB.bus.emit('look-changed'); Run.save(); redraw(); } }));
    }
    if (!Game.canRedoVigil(state).ok) return null;
    return card('O rito da Vigília mudou', 'Atravesse a noite com a chama e a luz consagra a sua arma (Presente do Poupador). Você já é da Vigília: não custa nada.',
      where === 'arcane' ? UI.btn('Refazer o rito', { variant: 'primary', cls: 'btn--sm', icon: 'sun', sfx: 'none', onClick: () => P.startVigil() }) : UI.chip('map', 'No Mercado Arcano'));
  }

  /** A Ordem da Vigília (src/ui/order.js): patente e Lágrimas, com a porta para a loja. */
  function orderCard(redraw) {
    const hero = Run.state.hero; if (hero.lineage !== 'luz' || !Game.orderOf || !P.order) return null;
    const o = Game.orderOf(hero), n = Game.orderTears(hero);
    return el('div', { class: 'card row lin-detail lin-gift', style: { '--lin': D.lineages.luz.color } }, el('span', { class: 'lin-ico', html: I().svg('flame', 24) }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'Ordem da Vigília'), el('div', { class: 'item__meta' }, `Patente ${D.orderRanks[Game.orderRank(o.rounds)].name} · ${n} ${n === 1 ? 'Lágrima' : 'Lágrimas'} · rondas à noite, na praça`)),
      UI.btn('Abrir', { variant: 'ghost', cls: 'btn--sm', icon: 'sun', onClick: () => { const h = P.order(); const prev = h.onClose; h.onClose = () => { if (prev) prev(); redraw(); }; } }));
  }

  // ---------- antes de despertar: as duas linhagens lado a lado ----------
  function choiceBox(redraw, where) {
    const state = Run.state, hero = state.hero, box = el('div', { class: 'stack' });
    box.append(el('p', { class: 'prose muted' }, 'Uma linhagem muda o que você é na arena: um dom fixo, uma fraqueza e uma rede de técnicas que cresce com o seu nível. Só dá para carregar uma. Sangue e Luz despertam num rito do Mercado Arcano; Natureza e Sombras, no Coração da Floresta Ancestral.'));
    const grid = el('div', { class: 'grid cols-2 lin-cards' });
    for (const id of D.lineageOrder) {
      const L = D.lineages[id], ck = Game.canStartRite(state, id), have = Object.keys(L.cost).map(m => [m, hero.mats[m] || 0, L.cost[m]]);
      const card = el('div', { class: 'card lin-card', style: { '--lin': L.color } },
        el('div', { class: 'item' }, el('span', { class: 'lin-ico', html: I().svg(L.icon, 28) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, L.name), el('div', { class: 'item__meta' }, L.oath))),
        el('div', { class: 'lin-line' }, el('span', { html: I().svg(L.gift.icon, 16) }), el('span', null, el('b', null, L.gift.name + ': '), L.gift.text)),
        el('div', { class: 'lin-line is-flaw' }, el('span', { html: I().svg('debuff', 16) }), el('span', null, L.flaw)),
        el('div', { class: 'lin-req' }, ...have.map(([m, n, need]) => UI.chip(D.mats[m].icon, `${Math.min(n, need)}/${need} ${need > 1 ? D.mats[m].plural || D.mats[m].name : D.mats[m].name}`, n >= need ? 'chip--gold' : '')),
          UI.chip(L.rite.where === 'forest' ? 'tree' : L.time === 'day' ? 'sun' : 'moon', L.rite.where === 'forest' ? 'Floresta Ancestral' : L.rite.when.replace('Só ', '').replace('.', '')), UI.chip('star', 'Nível ' + Game.RITE_LEVEL)));
      // as da floresta não têm rito aqui: o Corrompido espera no fundo da Floresta Ancestral (a trilha sai da placa do meio)
      if (where === 'arcane' && L.rite.where === 'forest') card.append(el('div', { class: 'lin-line' }, el('span', { html: I().svg('tree', 16) }), el('span', null, 'Desperta no Coração da Floresta: vença o Corrompido e escolha.')));
      else if (where === 'arcane') card.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } },
        UI.btn(L.rite.title, { variant: 'primary', cls: 'btn--sm', icon: L.icon, sfx: 'none', disabled: !ck.ok, why: ck.why || '', onClick: () => P.startRite(id) })));
      grid.append(card);
    }
    box.append(grid);
    if (where !== 'arcane') box.append(el('p', { class: 'prose muted' }, 'Os ritos de Sangue e Luz acontecem no Mercado Arcano de qualquer cidade (aba Linhagens). Natureza e Sombras: Floresta Ancestral, pela placa do meio da Terra do Meio (Portão → Sair a pé).'));
    else box.append(el('p', { class: 'prose muted' }, 'As Essências Vampíricas caem dos vampiros que andam pela praça à noite. As Seivas Ancestrais, das árvores e dos vultos da Floresta.'));
    return box;
  }

  // ---------- depois: a rede ----------
  // A rede serve à linhagem (4 colunas) e à árvore própria de vertente (Morto-Vivo: 5 colunas, coroas na última). Linhas SVG entre
  // cada nó e os que ele pede (douradas quando os dois lados já foram aprendidos); o nó escolhido abre o cartão de baixo.
  function netView(o) {      // o = { hero, nodes, cols, key, label }
    const hero = o.hero, W = o.cols * 100, H = 150;
    const web = el('div', { class: 'lin-web' + (o.cols > 4 ? ' lin-web--wide' : ''), role: 'group', 'aria-label': o.label }), svg = g.document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'lin-links'); web.append(svg);
    const pos = n => [50 + n.col * 100, 25 + n.row * 50];
    for (const n of o.nodes) for (const r of n.req) {
      const a = pos(D.linNodes[r]), b = pos(n), ln = g.document.createElementNS(SVGNS, 'line'), lit = hero.linNodes.includes(r) && hero.linNodes.includes(n.id), open = hero.linNodes.includes(r);
      ln.setAttribute('x1', a[0]); ln.setAttribute('y1', a[1]); ln.setAttribute('x2', b[0]); ln.setAttribute('y2', b[1]); ln.setAttribute('class', lit ? 'is-lit' : open ? 'is-open' : '');
      svg.append(ln);
    }
    if (!linSel[o.key] || !o.nodes.some(n => n.id === linSel[o.key])) linSel[o.key] = (o.nodes.find(n => Game.linNodeState(hero, n.id) === 'available') || o.nodes[0]).id;
    for (const n of o.nodes) {
      const st = Game.linNodeState(hero, n.id), [x, y] = pos(n), sel = linSel[o.key] === n.id;
      // a coroa tem outro formato (não só outra cor): o ícone num escudo quadrado, com a borda dupla
      const b = el('button', { class: `lin-node is-${st}${n.crown ? ' is-crown' : ''}${sel ? ' is-sel' : ''}`, type: 'button', style: { left: x / W * 100 + '%', top: y / H * 100 + '%' }, 'aria-pressed': String(sel),
        'aria-label': `${n.name}${n.crown ? ' (coroa)' : ''}, ${{ learned: 'aprendido', available: 'pode aprender', poor: 'faltam pontos', locked: 'bloqueado' }[st]}` },
        el('span', { class: 'lin-node__ico', html: I().svg(n.icon, 22) }), el('span', { class: 'lin-node__name' }, n.name), el('span', { class: 'lin-node__cost' }, String(n.cost)));
      b.addEventListener('click', () => { linSel[o.key] = n.id; AoB.Audio.play('ui_tab'); o.redraw(); });
      web.append(b);
    }
    return web;
  }
  /** O cartão do nó escolhido: o que faz, o que pede e o botão. pts = { left, name, hint } diz de onde sai o custo. */
  function nodeCard(redraw, hero, n, pts, banner) {
    const st = Game.linNodeState(hero, n.id), sk = n.skill && D.skills[n.skill];
    const lock = st === 'locked' ? Game.ownNodeLock(hero, n) : null;
    const reqTxt = n.req.length ? 'Pede um destes: ' + n.req.map(r => D.linNodes[r].name).join(' ou ') + '.' : 'Começo da rede.';
    const meta = sk ? [sk.cost && sk.cost.mp ? sk.cost.mp + ' PM' : '', sk.hpCost ? Math.round(sk.hpCost * 100) + '% da vida' : '', sk.cd ? 'recarga ' + sk.cd : '', Array.isArray(sk.range) ? `alcance ${sk.range[0]}–${sk.range[1]}` : ''].filter(Boolean).join(' · ') : n.crown ? 'Coroa (passiva)' : 'Passiva';
    const act = st === 'learned' ? UI.chip('check', 'Aprendido', 'chip--gold')
      : UI.btn(st === 'available' ? `Aprender (${n.cost})` : st === 'poor' ? 'Faltam pontos' : 'Bloqueado', { variant: st === 'available' ? 'primary' : 'ghost', cls: 'btn--sm', icon: st === 'locked' ? 'lock' : 'plus', sfx: 'none',
        disabled: st !== 'available', why: st === 'locked' ? (lock ? lock + '.' : reqTxt) : `Custa ${n.cost} ${pts.name}; você tem ${Math.max(0, pts.left)}. ${pts.hint}`,
        onClick: () => { if (!Game.learnLinNode(hero, n.id)) return; AoB.Audio.play('unlock'); AoB.Audio.play(n.crown ? 'reveal_rare' : 'reveal_uncommon', { delay: 0.1, vol: 0.7 }); UI.banner(n.name, banner, { kind: 'gold', ms: 1300 }); Run.save(); redraw(); } });
    return el('div', { class: 'card row lin-detail' }, el('span', { class: 'lin-ico', html: I().svg(n.icon, 24) }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, n.name, ' ', el('span', { class: 'chip chip--sm' }, sk ? 'Técnica' : n.crown ? 'Coroa' : 'Passiva')), el('div', { class: 'item__meta' }, sk ? sk.desc : n.desc),
        el('div', { class: 'item__meta' }, meta + ' · ' + (lock || reqTxt))), act);
  }
  function webBox(redraw) {
    const hero = Run.state.hero, L = D.lineages[hero.lineage], box = el('div', { class: 'stack lin-web-box', style: { '--lin': L.color } });
    box.append(el('div', { class: 'row wrap' }, UI.chip(L.icon, L.name, 'chip--gold'), L.points ? null : UI.chip('star', `${hero.linPoints} ponto(s) de linhagem`), el('span', { class: 'grow' }),
      UI.btn('Renunciar', { variant: 'ghost', cls: 'btn--sm', icon: 'close', sfx: 'none', tip: L.points ? 'Abandonar a linhagem.' : 'Abandonar a linhagem (os pontos voltam).', onClick: async () => {
        if (!(await UI.confirm({ title: `Renunciar a ${L.name}?`, text: 'O dom, a fraqueza e as técnicas somem. ' + (L.points ? `Os ${L.points.name} são da ${L.name} e se apagam com ela; as Essências do rito não voltam.` : 'Os pontos gastos voltam para uma linhagem futura, mas as Essências do rito não.') + (hero.sub ? ` A vertente ${D.subs[hero.sub].name} cai junto.` : ''), yes: 'Renunciar', no: 'Manter', danger: true }))) return;
        Game.renounceLineage(hero); AoB.Audio.play('debuff', { vol: 0.6 }); AoB.bus.emit('look-changed'); Run.save(); redraw(); } })));
    box.append(el('div', { class: 'lin-line' }, el('span', { html: I().svg(L.gift.icon, 16) }), el('span', null, el('b', null, L.gift.name + ': '), L.gift.text)),
      el('div', { class: 'lin-line is-flaw' }, el('span', { html: I().svg('debuff', 16) }), el('span', null, L.flaw)));
    if (L.points) box.append(...ownTree(redraw, hero, {      // árvore com pontos próprios (a Vigília)
      T: L, key: hero.lineage, icon: L.icon, banner: L.name, total: Game.treePoints(hero, L), left: Game.treeLeft(hero, L), label: 'Árvore da ' + L.name,
      reset: { name: L.points.respecName, icon: 'sun', cost: L.points.respec, ck: Game.canRespec(hero, L), run: () => Game.respec(hero, L),
        text: `Todos os nós da ${L.name} se apagam e as técnicas saem da barra. Os ${L.points.name} voltam inteiros para escolher de novo.`, done: 'Vigília reacesa' } }));
    else {
      box.append(netView({ hero, nodes: L.nodes, cols: 4, key: hero.lineage, label: 'Rede de ' + L.name, redraw }));
      box.append(nodeCard(redraw, hero, D.linNodes[linSel[hero.lineage]], { left: hero.linPoints, name: 'ponto(s) de linhagem', hint: 'Cada nível dá 1.' }, L.name));
    }
    if (D.subs) box.append(subBox(redraw));
    return box;
  }

  // ---------- a vertente (src/game/sublineages.js): desperta, os nós dela; antes, onde fica o rito de cada uma ----------
  function subBox(redraw) {
    const hero = Run.state.hero, subs = (D.subOrder || []).map(id => D.subs[id]).filter(S => S.from.includes(hero.lineage));
    if (!subs.length) return null;
    const S = hero.sub && D.subs[hero.sub];
    if (!S) {
      const box = el('div', { class: 'card stack lin-sub' }, el('div', { class: 'item__name' }, 'Vertentes'),
        el('p', { class: 'prose muted' }, `A partir do nível ${Game.SUB_LEVEL}, uma vertente desta linhagem pode despertar num rito fora da cidade (só uma por herói).`));
      for (const V of subs) box.append(el('div', { class: 'lin-line', style: { '--lin': V.color } }, el('span', { html: I().svg(V.icon, 16), style: { color: V.color } }),
        el('span', null, el('b', null, V.name + ': '), `${V.gift.text} Rito: ${D.regions[V.region].name}. ${V.rite.when}`)));
      return box;
    }
    const box = el('div', { class: 'card stack lin-sub', style: { '--lin': S.color } },
      el('div', { class: 'row', style: { gap: '.5rem', alignItems: 'center' } }, el('span', { class: 'lin-ico', html: I().svg(S.icon, 24), style: { color: S.color } }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Vertente: ${S.name}`), el('div', { class: 'item__meta' }, S.oath)),
        // a linhagem com árvore própria não mostra os pontos de linhagem no alto: eles aparecem aqui, onde são gastos
        !S.points && D.lineages[hero.lineage].points ? UI.chip('star', `${hero.linPoints} ponto(s) de linhagem`) : null),
      el('div', { class: 'lin-line' }, el('span', { html: I().svg(S.gift.icon, 16) }), el('span', null, el('b', null, S.gift.name + ': '), S.gift.text)),
      el('div', { class: 'lin-line is-flaw' }, el('span', { html: I().svg('debuff', 16) }), el('span', null, S.flaw)));
    if (S.points) box.append(...ownTree(redraw, hero, {
      T: S, key: 'sub:' + S.id, icon: 'skull', banner: S.name, total: Game.subPoints(hero), left: Game.subLeft(hero), label: 'Árvore do ' + S.name,
      reset: { name: 'Reenterrar', icon: 'refresh', cost: S.points.rebury, ck: Game.canRebury(hero), run: () => Game.rebury(hero),
        text: `Todos os nós do ${S.name} voltam para a terra e as técnicas saem da barra. Os ${S.points.name} voltam inteiros para escolher de novo.`, done: 'Árvore reenterrada' } }));
    else for (const n of S.nodes) {
      const st = Game.linNodeState(hero, n.id), sk = n.skill && D.skills[n.skill];
      const act = st === 'learned' ? UI.chip('check', 'Aprendido', 'chip--gold') : UI.btn(st === 'available' ? `Aprender (${n.cost})` : st === 'poor' ? `${n.cost} pontos` : 'Bloqueado', { variant: st === 'available' ? 'primary' : 'ghost', cls: 'btn--sm', icon: st === 'locked' ? 'lock' : 'plus', sfx: 'none',
        disabled: st !== 'available', why: st === 'locked' ? 'Pede um dos dois primeiros nós da vertente.' : `Custa ${n.cost} ponto(s); você tem ${hero.linPoints}.`,
        onClick: () => { if (!Game.learnLinNode(hero, n.id)) return; AoB.Audio.play('unlock'); AoB.Audio.play('reveal_rare', { delay: 0.1, vol: 0.6 }); UI.banner(n.name, S.name, { kind: 'gold', ms: 1300 }); Run.save(); redraw(); } });
      box.append(el('div', { class: `item lin-subnode is-${st}` }, el('span', { class: 'item__ico', html: I().svg(n.icon, 22), style: { color: S.color } }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, n.name, ' ', el('span', { class: 'chip chip--sm' }, sk ? 'Técnica' : 'Passiva')), el('div', { class: 'item__meta' }, sk ? sk.desc : n.desc)), act));
    }
    // o voto do Juramentado: qual ação some das lutas (troca a qualquer hora fora da luta)
    if (hero.sub === 'juramentado' && D.vows) {
      const row = el('div', { class: 'row wrap', style: { gap: '.35rem' } }, el('b', null, 'Voto:'));
      for (const v of Object.values(D.vows)) row.append(UI.btn(v.name, { variant: hero.vow === v.id ? 'primary' : 'ghost', cls: 'btn--sm', icon: v.icon, tip: v.text, onClick: () => { Game.setVow(hero, v.id); AoB.Audio.play('equip', { vol: 0.5 }); Run.save(); redraw(); } }));
      box.append(row);
    }
    return box;
  }
  // a árvore própria (Vigília e Morto-Vivo): os pontos dela, o botão de desfazer, a rede 5 × 3 e o cartão do nó.
  // o = { T (linhagem ou vertente), key, icon, banner, total, left, label, reset: { name, icon, cost, ck, run, text, done } }
  function ownTree(redraw, hero, o) {
    const T = o.T, P = T.points, R = o.reset, next = P.from + P.every * (Math.floor(Math.max(0, hero.level - P.from) / P.every) + 1);
    const cost = Object.keys(R.cost).map(m => Game.matLabel(m, R.cost[m])).join(', ');
    const head = el('div', { class: 'row wrap lin-own' }, UI.chip(o.icon, `${Math.max(0, o.left)} de ${o.total} ${P.name}`, o.left > 0 ? 'chip--gold' : ''),
      next <= Game.MAX_LEVEL ? el('span', { class: 'item__meta' }, `+1 no nível ${next}`) : null, el('span', { class: 'grow' }),
      UI.btn(R.name, { variant: 'ghost', cls: 'btn--sm', icon: R.icon, sfx: 'none', disabled: !R.ck.ok, why: R.ck.why || '', tip: `Desaprende a árvore inteira (os pontos voltam) por ${cost}.`, onClick: async () => {
        if (!(await UI.confirm({ title: `${R.name}?`, icon: o.icon, text: `${R.text} Custa ${cost}.`, yes: R.name, no: 'Manter' }))) return;
        if (!R.run()) return; AoB.Audio.play('debuff', { vol: 0.5 }); AoB.Audio.play('ui_back', { delay: 0.15, vol: 0.4 }); UI.toast(`${R.done}: ${o.total} ${P.name} livres.`, { icon: o.icon }); Run.save(); redraw(); } }));
    // a fileira diz o caminho; a coluna da direita, a coroa (texto, não só cor: cada leitura tem palavra)
    const legend = el('div', { class: 'item__meta lin-rows' }, (T.rows || []).map((r, i) => `${['Em cima', 'No meio', 'Embaixo'][i]}: ${r}`).join(' · ') + ` · À direita, as coroas: uma só, com ${P.crownAt} pontos gastos.`);
    const web = netView({ hero, nodes: T.nodes, cols: 5, key: o.key, label: o.label, redraw });
    const card = nodeCard(redraw, hero, D.linNodes[linSel[o.key]], { left: o.left, name: P.name, hint: `+1 a cada ${P.every} níveis.` }, o.banner);
    // meia árvore (src/game/king.js): diz em uma linha o que está fechado e onde se abre, antes da rede (o cadeado do nó repete o motivo)
    const half = P.halfFrom != null && Game.kingHalf && Game.kingHalf(hero) ? el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('crown', 20) }),
      el('div', null, `Meia árvore: da coluna ${P.halfFrom + 1} em diante (Estouro, Sem Dor, Devorar e as coroas) só abre com a bênção do Rei da Cova — vença Zumberlênio na cripta da Necrópole, à noite. O que já foi aprendido fica.`)) : null;
    return [head, legend, half, web, card].filter(Boolean);
  }

  /** Aba Linhagens (Mercado Arcano: where = 'arcane'; Ficha: where = 'sheet'). */
  /** A árvore sorteada de um inimigo (zumbi ou vampiro), para o cartão antes da luta: título curto e um chip por nó (a coroa em ouro).
   *  Ícone + nome em vez de frase: o jogador lê "Mordida · Gemido · Estouro" de relance e já sabe o que vem. */
  P.foeTreeBox = function (def) {
    const i = Game.foeTreeInfo && Game.foeTreeInfo(def); if (!i) return null;
    return el('div', { class: 'stack foe-tree' },
      el('div', { class: 'muted small' }, `${i.title} · ${i.row} · ${i.pts} ${i.pts === 1 ? 'ponto' : 'pontos'} (+${5 * i.pts}% de prêmio)`),
      el('div', { class: 'row wrap' }, ...i.nodes.map(n => UI.chip(n.icon, n.name, n.crown ? 'chip--gold' : ''))));
  };
  P.lineageBox = (redraw, where) => {
    const box = Run.state.hero.lineage ? webBox(redraw) : choiceBox(redraw, where), card = vigilCard(redraw, where), order = orderCard(redraw);
    if (order) box.prepend(order);
    if (card) box.prepend(card);
    return box;
  };

  // ---------- guia ----------
  /** A página de uma árvore com pontos próprios (Vigília, Morto-Vivo): os números saem dos dados, para o guia nunca mentir
   *  depois de um ajuste. reset = o nome do botão que desfaz; cost = o que ele cobra. */
  function treeGuide(T, title, lead, reset, costOf) {
    const P = T.points, cost = Object.keys(costOf).map(m => Game.matLabel(m, costOf[m])).join(', '), all = T.nodes.reduce((a, n) => a + n.cost, 0);
    return { title, intro: `${lead} Árvore própria, paga com ${P.name} (os pontos de linhagem não entram). ${P.base} ao despertar, +1 a cada ${P.every} níveis a partir do ${P.from}. São ${T.nodes.length} nós em três caminhos (${(T.rows || []).join(', ')}), cada nó pede um dos ligados antes dele. As coroas, na ponta de cada caminho, são uma só por herói e pedem ${P.crownAt} pontos já gastos na árvore. A árvore inteira custa ${all}: não dá para tudo, então o caminho é a escolha. ${reset} desaprende tudo e devolve os pontos por ${cost}.`,
      entries: T.nodes.slice().sort((a, b) => a.row - b.row || a.col - b.col).map(n => { const sk = n.skill && D.skills[n.skill];
        return { icon: n.icon, name: n.name, tags: [['star', n.cost + ' ponto(s)'], [n.crown ? 'crown' : sk ? 'bolt' : 'check', n.crown ? 'coroa' : sk ? 'técnica' : 'passiva'], ['flag', n.req.length ? (T.rows || [])[n.row] || '' : 'começo']],
          text: (sk ? sk.desc : n.desc) + (n.req.length ? ' Pede: ' + n.req.map(r => D.linNodes[r].name).join(' ou ') + '.' : '') }; }) };
  }
  AoB.guidePage({ id: 'linhagens', label: 'Linhagens', icon: 'bat', order: 64, build() {
    const sec = [{ title: 'Como despertar', intro: 'Uma linhagem por herói. Sangue e Luz: rito no Mercado Arcano (aba Linhagens). Natureza e Sombras: o Coração da Floresta Ancestral.', steps: [
      { icon: 'drop', name: 'Junte o material', text: 'Essências Vampíricas (8) dos vampiros da praça à noite; Seivas Ancestrais (6) das árvores e dos vultos da Floresta.' },
      { icon: 'star', name: `Chegue ao nível ${Game.RITE_LEVEL}`, text: 'O guardião luta um nível acima de você.' },
      { icon: 'moon', name: 'Na hora certa', text: 'O Ritual de Sangue só funciona à noite. A Vigília começa ao anoitecer e vai até o amanhecer. O Corrompido espera a qualquer hora.' },
      { icon: 'trophy', name: 'Vença o guardião', text: 'O material só é gasto se você vencer. Ganha o dom e 2 pontos de linhagem; depois, +1 por nível (a Vigília tem árvore própria, com Pontos de Vigília). Na Floresta, você escolhe: o coração volta à terra (Natureza) ou fica com você (Sombras).' }] }];
    for (const id of D.lineageOrder) {
      const L = D.lineages[id];
      if (L.points) {
        sec.push(treeGuide(L, L.name, `${L.oath} ${L.gift.name}: ${L.gift.text} ${L.flaw}`, L.points.respecName, L.points.respec));
        sec.push({ title: 'A Chama e a noite', entries: [
          { icon: 'flame', name: 'Chama', text: 'Você começa a luta com 1. Guardar acende mais uma; apanhar acende uma por rodada. No máximo 5 (8 para quem bebeu o Cálice de Seraphiel), e cada uma dá +3% no seu dano e −3% no que você leva. A Lança Solar queima todas; o Amanhecer pede 4.' },
          { icon: 'eye', name: 'Alumiado', text: D.statuses.lit.desc },
          { icon: 'flame', name: 'Velas', text: 'A vela fica na casa onde foi acesa por 4 turnos seus: cura quem a acendeu, a até 1 casa, e queima criatura sombria que chegue perto. Só uma por vez.' },
          { icon: 'moon', name: 'Criaturas sombrias', text: 'Vampiros, mortos-vivos, seres das sombras, lobisomens e quem carrega a linhagem do Sangue ou das Sombras. A vela queima e o Amanhecer atordoa.' },
          { icon: 'sun', name: 'Amanhecer', text: 'O dia nasce dentro da luta: a noite e a lua param de fortalecer o rival, o que o escondia se desfaz e você causa 20% a mais até o fim.' }] });
        if (Game.VIGIL) {                                 // o rito e o Presente (src/game/vigil.js): os números saem das regras
          const V = Game.VIGIL, pc = hp => Math.round((V.SPARE_MIN + V.SPARE_GAIN * (1 - hp) * (1 - hp)) * 100);
          sec.push({ title: 'O rito da Vigília', intro: `Começa ao anoitecer e termina no amanhecer: quatro lutas seguidas. A vida passa de uma para a outra (+${Math.round(V.BREATH * 100)}% entre elas) e a poção gasta não volta. O material só é gasto se você vencer a última.`, entries: [
            { icon: 'flame', name: 'A chama', text: `${V.FLAME} pavios. Só o Sopro Frio das sombras apaga um, e ele é avisado um turno antes: Guardar protege a chama, atordoar interrompe. Sem pavio, o rito acaba.` },
            { icon: 'moon', name: 'Três sombras', text: 'Sombra Rasteira, Carpideira e O Apagador. Cada uma vencida acende uma fileira de velas.' },
            { icon: 'sun', name: 'O amanhecer', text: 'Seraphiel desce com o sol. Vencer desperta a Vigília e consagra a arma que está na sua mão. Quem já jurou a Vigília pode refazer o rito de graça, uma vez, pelo Presente.' }] });
          sec.push({ title: 'Presente do Poupador', intro: 'A arma consagrada aceita todos os encantamentos menos o Pacto Sombrio (quem o tinha passa para a Bênção Solar). Não se vende.', entries: [
            { icon: 'hand', name: 'Poupar', text: `Com a arma na mão, o botão Poupar oferece a desistência. A chance é baixa e cresce quanto menos vida o rival tem: cheia ${pc(1)}%, metade ${pc(0.5)}%, um quinto ${pc(0.2)}%, um décimo ${pc(0.1)}%; chefes e campeões, metade disso. Gasta a vez e tem recarga de ${V.SPARE_CD} turnos.` },
            { icon: 'sparkle', name: 'Cada poupado', text: `+${V.AGI} de agilidade (mesmo acima do máximo) e +${Math.round(V.DARK_DMG * 100)}% de dano contra criaturas sombrias, para sempre.` },
            { icon: 'moon', name: 'Quem não se poupa', text: 'Criaturas sombrias (vampiros, mortos-vivos, seres das sombras, lobisomens e quem carrega Sangue ou Sombras) e quem luta num rito.' }] });
        }
        if (Game.ORDER) {                                 // a Ordem (src/game/order.js): os números saem das regras
          const rank = i => D.orderRanks[i].name;
          sec.push({ title: 'A Ordem da Vigília', intro: `À noite, a Guardiã Hélia espera na praça e dá uma ronda por noite. As três se revezam, e jogar bem vale uma Lágrima a mais. As lutas de ronda não gastam horas. Patentes: ${D.orderRanks.map(r => `${r.name} (${r.at})`).join(', ')} rondas.`, entries: D.orderRoundOrder.map(id => { const r = D.orderRounds[id];
            return { icon: r.icon, name: r.name, tags: [['drop', `${r.tears} Lágrimas`], ['star', `+${Game.ORDER.BONUS} se ${r.bonus}`]], text: r.text }; }) });
          sec.push({ title: 'A loja das Lágrimas', intro: `Na conversa com a Guardiã, ou no botão Ordem da Vigília das Linhagens. As relíquias são peças (equipe na Ficha); as asas são só aparência, e a primeira cor vem de graça na patente ${rank(1)}.`, entries: D.orderRelicOrder.map(id => { const r = D.orderRelics[id];
            return { icon: r.slot === 'ring' ? 'ring' : 'charm', name: r.name, tags: [['drop', `${r.price} Lágrimas`], ['crown', rank(r.rank)]], text: r.desc }; }).concat([{ icon: 'sun', name: 'Asas', text: D.orderWingOrder.map(id => `${D.orderWings[id].name} (${D.orderWings[id].price || 'grátis'}${D.orderWings[id].price ? ' Lágrimas' : ''}, ${rank(D.orderWings[id].rank)})`).join('; ') + '.' }]) });
        }
        continue;
      }
      sec.push({ title: L.name, intro: `${L.oath} ${L.gift.name}: ${L.gift.text} ${L.flaw}`,
        entries: L.nodes.map(n => { const sk = n.skill && D.skills[n.skill]; return { icon: n.icon, name: n.name, tags: [['star', n.cost + ' ponto(s)'], [sk ? 'bolt' : 'check', sk ? 'técnica' : 'passiva']], text: (sk ? sk.desc : n.desc) + (n.req.length ? ' Pede: ' + n.req.map(r => D.linNodes[r].name).join(' ou ') + '.' : '') }; }) });
    }
    sec.push({ title: 'A rede', intro: 'Cada nó pede UM dos nós ligados antes dele: há dois caminhos até o último. Os pontos não dão para tudo cedo, então a ordem é a escolha. Renunciar devolve os pontos gastos.' });
    // vertentes com árvore própria (hoje, o Morto-Vivo)
    for (const id of D.subOrder || []) {
      const S = D.subs[id], P = S.points; if (!P) continue;
      sec.push(treeGuide(S, `Árvore do ${S.name}`, 'A vertente tem árvore própria.', 'Reenterrar', P.rebury));
      if (P.halfFrom != null && Game.KING) { const K = Game.KING;
        sec.push({ title: 'O Rei da Cova', intro: `Zumberlênio, o rei dos mortos, mora numa cripta da Necrópole, ao lado do trono da Rainha. A Rainha dá a cova, mas a árvore inteira é dele: sem a bênção, da coluna ${P.halfFrom + 1} em diante fica fechada (o que já foi aprendido fica).`, entries: [
          { icon: 'skull', name: `Porta 1: ${K.CALL_KILLS} mortos da Necrópole`, text: `Um vivo que derruba ${K.CALL_KILLS} mortos da Necrópole (somados, de dia ou de noite) chama o Rei: a terra treme e ele sai da cova batendo na hora, mesmo com sol (uma luta com ele por dia; se ele já saiu hoje, vem assim que você voltar) — a luta é obrigatória e o primeiro golpe é dele. Não dá para fugir nem se ajoelhar. Perder não transforma: você continua vivo, com a Mordida Real.` },
          { icon: 'crown', name: 'Porta 2: Morto-Vivo sem a bênção', text: 'Quem virou Morto-Vivo (pelo rito da Rainha) e não venceu o Rei tem a tampa aberta toda noite. Uma luta por noite.' },
          { icon: 'sun', name: 'Como vencer', text: `Nível ${K.LEVEL}, com a árvore inteira e 3 técnicas próprias, e luta com uma cópia de osso da sua arma. Acima do nível ${K.MINION_FROM + K.MINION_EVERY - 1}, tira súditos do chão (um a cada ${K.MINION_EVERY} níveis, até ${K.MINION_MAX}). A cura é a arma: depois de uma poção ou feitiço de cura, o dano dele volta para ele no turno seguinte. Vampiro não bebe poção nesta luta.` },
          { icon: 'skull', name: 'Na luta', text: 'Ele sai da terra de mãos nuas; a cópia de osso da sua arma sobe do chão e voa para a mão dele. Os súditos saem entre vocês, um por vez, e levam os golpes de perto no lugar dele. A coroa que ele arremessa acerta na ida e na volta. Com metade da vida, a cabeça sai do pescoço, quica e rola pelo chão.' },
          { icon: 'trophy', name: 'Prêmio e preço', text: `Vencer: a árvore inteira e +${K.BONUS} Pontos de Cova (vivo, também o Pente de Costela). Toda vitória deixa cair a cópia de osso da arma que ele usou (a sua), com Encantamento Fixo: cada vez que o encantamento dela dispara, o alvo ganha uma Marca do Osso que nunca sai na luta (teto de 50% da vida por turno); sem encantamento, a Praga do Rei. Ela não aceita encantamento nem runa nova. Revanche uma vez por semana (outra arma, outra cópia). Vivo que vence não precisa lutar de novo: a cova (árvore inteira, sem rito e sem custo) é dele a qualquer noite, é só pedir na cripta. Perder vivo (ou desistir): você continua vivo e leva a Mordida Real (cura pela metade por ${K.BITE_DAYS} dias); só vira Morto-Vivo quem se ajoelha.` }] });
      }
    }
    // árvores sorteadas: os números vêm de Game.foeTreeRange, a mesma conta que o sorteio usa
    if (Game.foeTreeRange) {
      const ex = lv => { const z = Game.foeTreeRange('zumbi', lv), s = Game.foeTreeRange('sangue', lv); return `nível ${lv}: zumbi ${z[0]}–${z[1]}, vampiro ${s[0]}–${s[1]}`; };
      sec.push({ title: 'Inimigos com árvore', intro: 'Todo morto e todo vampiro inimigo carrega um pedaço da mesma árvore que você pode ter, sorteado para ele. A árvore cresce com o nível e cada um tem um caminho favorito (60% das escolhas), então dá para ler o inimigo: um zumbi da Horda, um vampiro da Névoa.',
        entries: [
          { icon: 'skull', name: 'Quantos pontos', text: `Entre um piso e um teto que sobem com o nível (${ex(10)}; ${ex(40)}; ${ex(75)}). Coroa só em árvore de 12 pontos ou mais (contando a coroa: zumbis do nível 66 em diante); o Senhor da Noite, só com a árvore inteira.` },
          { icon: 'eye', name: 'Onde ver', text: 'O cartão antes da luta mostra cada nó; quem vem correndo (a Necrópole) mostra a árvore numa legenda logo no começo.' },
          { icon: 'coin', name: 'Prêmio', text: 'Cada ponto na árvore do inimigo dá +5% de experiência e ouro: árvore maior, luta mais dura, prêmio maior.' },
          { icon: 'moon', name: 'Vampiros', text: 'A Sede é de todos; a Névoa, que antes salvava todo vampiro com pouca vida, agora só vem com o nó Névoa.' },
          { icon: 'flag', name: 'Sempre o mesmo', text: 'O mesmo morador da Necrópole tem sempre a mesma árvore (só cresce com o nível). Recarregar o jogo não sorteia de novo.' }] });
    }
    sec.push({ title: 'Estados novos', entries: ['lit', 'blind', 'ward', 'root', 'seed', 'regen', 'firm', 'fear', 'silence', 'veil', 'horde', 'armless'].filter(k => D.statuses[k]).map(k => ({ icon: D.statuses[k].icon, name: D.statuses[k].name, text: D.statuses[k].desc })) });
    return sec;
  } });
})(typeof window !== 'undefined' ? window : globalThis);
