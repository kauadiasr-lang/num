/* Pedidos das cidades e das subregiões — as janelas. As regras estão em src/game/cityquests.js; os textos em src/data/cityquests.js.
 * Onde o jogador encontra os pedidos:
 *   - falando com quem pede: na praça, um "!" dourado em cima da cabeça é pedido novo e um "?" é pedido pronto para entregar
 *     (src/scenes/plaza.js desenha o sinal); nas subregiões, a figura fixa perto do portão (src/scenes/region.js);
 *   - a aba "Pedidos" da taverna lista os 10 da cidade e diz onde está cada pessoa (com um botão que leva o herói até ela);
 *   - a aba "Pedidos" da Ficha é o diário: o que está aceito, em qualquer lugar, e quantos faltam em cada um;
 *   - o rastreador do canto (praça, estrada, floresta e subregiões) mostra a etapa da vez.
 * Aceitar e entregar só falando com a pessoa: o pedido é de alguém, não de um quadro. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, Run = () => AoB.Run;
  const P = AoB.Panels = AoB.Panels || {};
  const CQ = AoB.CQ = {};
  const THEME = { mascaras: 'mask', recife: 'sea', feira: 'camp', necropole: 'necro', uivos: 'grove', cogumelos: 'grove', gelo: 'snow', mosteiro: 'monk', desterrados: 'beco', sol: 'sun' };
  const placeName = p => (D.cities[p] ? D.cities[p].name : D.regions[p].name);
  const ST = { open: ['scroll', 'Novo'], active: ['hourglass', 'Aceito'], ready: ['check', 'Pronto: entregar'], lost: ['close', 'Perdido'], done: ['check', 'Feito'], locked: ['lock', 'Trancado'] };

  /** Onde mora quem pede (texto curto). */
  function giverWhere(Q) {
    if (!D.cities[Q.place]) return `na entrada de ${D.regions[Q.place].name}`;
    if (Q.by.startsWith('c:')) return 'anda pela rua da praça';
    const PL = AoB.Render && AoB.Render.Plaza && AoB.Render.Plaza.PLACES, p = PL && PL.find(x => x.role === Q.by);
    return p ? `na porta de ${p.name}` : 'na praça';
  }
  CQ.giverWhere = giverWhere;
  // o que falta da etapa de entrega, em fichas
  function missingChips(state, S) {
    return Game.cqGiveMissing(state, S).map(m => {
      const name = m.kind === 'mat' ? D.mats[m.id].name : D.item(m.id).name, icon = m.kind === 'mat' ? D.mats[m.id].icon : 'potion';
      return UI.chip(icon, `${name}: ${m.have}/${m.need}`, m.have >= m.need ? '' : 'chip--bad');
    });
  }
  function payChips(state, id) {
    const p = Game.cqPay(state, id), bits = [UI.chip('star', `+${p.xp} XP`)];
    if (p.gold) bits.push(UI.chip('coin', AoB.fmt(p.gold), 'chip--gold'));
    if (p.item) bits.push(UI.chip(D.item(p.item).slot === 'consumable' ? 'potion' : 'bag', D.item(p.item).name));
    for (const m in p.mats || {}) bits.push(UI.chip(D.mats[m].icon, `+${p.mats[m]} ${D.mats[m].name}`));
    if (p.renown) bits.push(UI.chip('flag', `+${p.renown} de renome`));
    return el('div', { class: 'row', style: { gap: '.3rem', flexWrap: 'wrap' } }, ...bits);
  }

  /** O cartão de um pedido. o.here: está falando com quem pede (mostra Aceitar/Entregar). o.place: mostra de onde é. o.redraw. */
  CQ.card = function (state, id, o = {}) {
    const Q = Game.cqDef(id), r = Game.cqOf(state, id), st = Game.cqStatus(state, id), G = Game.cqGiver(Q), hero = state.hero;
    const cur = r ? (r.d ? Q.steps.length : r.s) : -1;
    const steps = el('ol', { class: 'jor__steps' });
    Q.steps.forEach((S, k) => {
      const s = st === 'done' || cur > k ? 'done' : cur === k && st !== 'lost' ? 'now' : 'next';
      let goal = S.goal;
      if (s === 'now' && (S.n || 1) > 1) goal += ` (${r.p || 0}/${S.n})`;
      if (s === 'now' && r.dl) goal += r.dl === state.world.day ? ' · prazo: hoje' : ` · prazo: ${r.dl - state.world.day + 1} dias`;
      else if (s !== 'done' && S.days != null) goal += S.days ? ` · prazo: ${S.days + 1} dias` : ' · no mesmo dia';
      if (S.when && Game.cqWhenText[S.when] && !goal.includes('(') ) goal += ` · ${Game.cqWhenText[S.when]}`;
      if (S.fragile === 'fail' && s !== 'done') goal += ' · perder uma luta fora da arena estraga';
      steps.append(el('li', { class: `jor__step is-${s}` },
        el('span', { class: 'jor__n', html: s === 'done' ? I().svg('check', 16) : String(k + 1) }),
        el('div', { class: 'grow' }, el('div', { class: 'jor__goal' }, goal), S.on === 'give' && s === 'now' ? el('div', { class: 'row', style: { gap: '.3rem', flexWrap: 'wrap', marginTop: '.25rem' } }, ...missingChips(state, S)) : null)));
    });
    const [sIco, sTxt] = ST[st];
    let text = Q.pitch;
    if (st === 'done') text = Q.done;
    else if (st === 'lost') text = r.why === 'carga' ? 'Você perdeu uma luta com a encomenda nas costas: ela ficou para trás. Dá para aceitar de novo.' : 'O prazo passou. Dá para aceitar de novo, com prazo novo.';
    const head = el('div', { class: 'jor__h' }, el('span', { html: I().svg(Q.icon, 22) }), Q.name, ' ', UI.chip('star', `nível ${Q.lv}`), o.place ? UI.chip('pin', placeName(Q.place)) : null,
      UI.chip(sIco, sTxt, st === 'ready' ? 'chip--gold' : st === 'lost' ? 'chip--bad' : ''));
    const card = el('div', { class: `jor cq${st === 'done' ? ' is-done' : ''}${st === 'locked' ? ' is-locked' : ''}`, 'data-cq': id },
      head, el('p', { class: 'jor__pitch' }, el('b', null, G.name + ': '), text));
    if (st !== 'done') card.append(steps, payChips(state, id));
    // a ação: só com quem pede
    let act = null;
    if (o.here && (st === 'open' || st === 'lost')) {
      const ck = Game.cqCheck(state, id);
      act = UI.btn(st === 'lost' ? 'Aceitar de novo' : 'Aceitar', { variant: 'primary', icon: 'scroll', sfx: 'none', disabled: !ck.ok, why: ck.ok ? '' : ck.why, onClick: () => {
        if (!Game.cqAccept(state, id)) return; Run().save(); AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('ui_tick', { vol: 0.5, delay: 0.15 });
        // sem aviso solto: o cartão vira "Aceito" com a etapa acesa na mesma janela (o aviso no canto cobria a janela no celular)
        if (AoB.Tips) AoB.Tips.first('cq_accept'); if (o.redraw) o.redraw(); } });
    } else if (o.here && st === 'ready') {
      const S = Q.steps[r.s], miss = S && S.on === 'give' ? Game.cqGiveMissing(state, S) : [];
      act = UI.btn(S && S.on === 'give' ? 'Entregar' : 'Contar como foi', { variant: 'primary', icon: 'check', sfx: 'none', disabled: miss.length > 0, why: miss.length ? 'Falta coisa na bolsa.' : '', onClick: () => {
        const rw = Game.cqTurnIn(state, id); if (!rw) return; Run().save(); AoB.bus.emit('gold-changed');
        AoB.Audio.play('coin_big', { vol: 0.6 }); AoB.Audio.play('star', { vol: 0.5, delay: 0.25 }); if (rw.levels && rw.levels.length) AoB.Audio.play('levelup', { vol: 0.7, delay: 0.5 });
        UI.toast(`${Q.name}: feito. +${rw.xp} XP${rw.gold ? `, +${AoB.fmt(rw.gold)} de ouro` : ''}${rw.levels && rw.levels.length ? ` · nível ${state.hero.level}!` : ''}`, { icon: 'check', kind: 'good', ms: 4800 });
        if (o.redraw) o.redraw(); } });
    } else if (!o.here && st !== 'done' && st !== 'locked') act = el('span', { class: 'muted cq__where' }, `${st === 'ready' ? `Entregue ${Game.cqTo(Q)}` : (st === 'active' ? 'Pedido ' + Game.cqWho(Q, 'de') : 'Fale ' + Game.cqWho(Q, 'com'))}, ${giverWhere(Q)}${o.place ? ` (${placeName(Q.place)})` : ''}.`);
    else if (st === 'locked') act = el('span', { class: 'muted cq__where' }, Game.cqCheck(state, id, true).why);
    if (act || o.extra) card.append(el('div', { class: 'row cq__act', style: { gap: '.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' } }, o.extra || null, act));
    return card;
  };

  /** Tem o que falar com essa pessoa? (pedido novo, pronto, perdido, ou um recado endereçado a ela) */
  CQ.has = function (state, place, who) {
    if (Game.cqMark(state, place, who)) return true;
    for (const id in state.world.cq || {}) { const S = Game.cqStep(state, id); if (S && S.on === 'talk' && S.f.place === place && S.f.who === who) return true; }
    return false;
  };
  /** O sinal da cabeça, com um recado pendente contando como "?" (a pessoa tem algo para você). */
  CQ.mark = function (state, place, who) {
    const m = Game.cqMark(state, place, who); if (m === '?') return m;
    for (const id in state.world.cq || {}) { const S = Game.cqStep(state, id); if (S && S.on === 'talk' && S.f.place === place && S.f.who === who) return '?'; }
    return m;
  };

  /** Conversar com quem pede. o: { name, theme, enter: { label, icon, fn } }. Fecha antes os recados para essa pessoa. → handle | null */
  CQ.talk = function (state, place, who, o = {}) {
    const msgs = Game.cqTalk(state, place, who);
    if (msgs.length) { Run().save(); AoB.Audio.play('ui_tick', { vol: 0.5 }); }
    const ids = Game.cqFrom(place, who); if (!ids.length && !msgs.length) return null;
    const isCity = !!D.cities[place], K = !isCity ? D.cqKeepers[place] : null;
    const G = ids.length ? Game.cqGiver(Game.cqDef(ids[0])) : { name: o.name || '—', title: '', icon: 'scroll' };
    if (UI.bannerOff) UI.bannerOff();
    const h = UI.open({ id: 'cq-talk', title: o.name || G.name, icon: G.icon || 'scroll', theme: o.theme || THEME[place], width: '34rem', cls: 'panel--tall', body: el('div'),
      footer: [o.enter ? UI.btn(o.enter.label, { variant: 'ghost', icon: o.enter.icon || 'gate', onClick: () => { h.close(); o.enter.fn(); } }) : null, UI.btn('Até logo', { variant: 'quiet', onClick: () => h.close() })].filter(Boolean) });
    const draw = () => {
      const box = el('div', { class: 'stack' });
      for (const m of msgs) box.append(el('div', { class: 'res__tip cq__msg' }, el('span', { html: I().svg('pin', 20) }), el('div', null, el('b', null, `${Game.cqDef(m.id).name}: `), m.line || 'Recado entregue.')));
      if (K) box.append(el('p', { class: 'prose muted' }, `“${K.line}”`));        // o título já está no cabeçalho da janela
      // os pedidos dessa pessoa: os que dá para ver (feitos, aceitos, abertos) e o próximo trancado, para saber o que vem
      let teased = false;
      for (const id of ids) {
        const st = Game.cqStatus(state, id);
        if (st === 'locked') { if (teased) continue; teased = true; }
        box.append(CQ.card(state, id, { here: true, redraw: draw }));
      }
      h.body.innerHTML = ''; h.body.append(box);
    };
    draw(); return h;
  };

  /** Aba "Pedidos" da taverna: os 10 da cidade, quem pede e onde está. goto(who): leva o herói até a pessoa (a praça decide como). */
  P.cqBox = function (state, place, redraw, goto) {
    const box = el('div', { class: 'stack' }), cnt = Game.cqCount(state, place);
    box.append(el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' } },
      el('p', { class: 'prose muted', style: { margin: 0 } }, `Gente de ${placeName(place)} com trabalho para quem passa. Aceitar e entregar é com a própria pessoa: na praça, procure o sinal dourado em cima da cabeça.`),
      UI.chip('check', `${cnt.done} de ${cnt.total} feitos`, cnt.done === cnt.total ? 'chip--gold' : '')));
    for (const id of Game.cqIds(place)) {
      const Q = Game.cqDef(id), st = Game.cqStatus(state, id);
      const go = goto && st !== 'done' && st !== 'locked' ? UI.btn('Ir até', { variant: 'ghost', icon: 'pin', cls: 'btn--sm', onClick: () => goto(Q.by) }) : null;
      box.append(CQ.card(state, id, { redraw, extra: go }));
    }
    return box;
  };

  /** Aba "Pedidos" da Ficha: o diário. */
  P.cqJournal = function (state, redraw) {
    const box = el('div', { class: 'stack' }), act = Object.keys(state.world.cq || {}).filter(id => { const s = Game.cqStatus(state, id); return s === 'active' || s === 'ready' || s === 'lost'; });
    box.append(el('p', { class: 'prose muted' }, act.length ? `Aceitos agora: ${act.length} (até ${Game.CQ.MAX_ACTIVE} de uma vez).` : 'Nenhum pedido aceito. Nas cidades, quem tem trabalho mostra um sinal dourado em cima da cabeça; nas subregiões, alguém espera perto do portão.'));
    // os prontos primeiro, depois os com prazo, depois o resto
    const rank = id => { const s = Game.cqStatus(state, id), r = Game.cqOf(state, id); return s === 'ready' ? 0 : s === 'lost' ? 3 : r.dl ? 1 : 2; };
    for (const id of act.sort((a, b) => rank(a) - rank(b))) box.append(CQ.card(state, id, { place: true, redraw }));
    const grid = el('div', { class: 'cq-grid' });
    for (const place of Game.CQ.PLACES()) {
      const c = Game.cqCount(state, place), icon = D.cities[place] ? 'gate' : D.regions[place].icon;
      grid.append(el('div', { class: `cq-grid__cell${c.done === c.total ? ' is-full' : ''}` }, el('span', { html: I().svg(icon, 18) }), el('span', { class: 'grow' }, placeName(place)), el('b', null, `${c.done}/${c.total}`)));
    }
    box.append(el('div', { class: 'item__name', style: { marginTop: '.4rem' } }, 'Feitos por lugar'), grid);
    return box;
  };

  /** Rastreador do canto: até 2 pedidos (os deste lugar primeiro, depois os prontos). → [{ icon, name, text }] */
  // Na estrada e na floresta: as etapas que acontecem no caminho, com prazo primeiro (é o que corre contra o relógio).
  CQ.tracker = function (state, place) {
    const all = Game.cqActive(state, place), wild = place === 'road' || place === 'forest';
    const main = wild ? all.filter(q => q.road || (place === 'forest' && q.forest)).sort((a, b) => b.dl - a.dl) : all.filter(q => q.here);
    const rest = all.filter(q => q.ready && !main.includes(q));
    return main.concat(rest).slice(0, 2).map(q => ({ icon: q.icon, name: q.name, text: q.text }));
  };

  // ---------- avisos de progresso (qualquer cena) ----------
  // O motor avisa pelo bus (src/game/cityquests.js). Um aviso por pedido; terminar uma etapa conta a próxima.
  AoB.bus.on('cq', list => {
    for (const x of list) {
      const Q = Game.cqDef(x.id); if (!Q) continue; const G = Game.cqGiver(Q), S = Q.steps[Game.cqOf(Run().state, x.id).s];
      if (x.ready) { UI.toast(`${Q.name}: pronto. ${S && S.on === 'give' ? 'Leve' : 'Volte'} ${Game.cqTo(Q)} (${placeName(Q.place)}).`, { icon: 'check', kind: 'good', ms: 5200 }); AoB.Audio.play('star', { vol: 0.45, delay: 0.1 }); }
      else if (x.moved && S) UI.toast(`${Q.name}: ${S.goal}`, { icon: Q.icon, ms: 5200 });
      else if (x.n > 1) UI.toast(`${Q.name}: ${x.p}/${x.n}`, { icon: Q.icon, ms: 2600 });
    }
  });
  AoB.bus.on('cq-lost', list => {
    for (const x of list) { const Q = Game.cqDef(x.id); if (!Q) continue;
      if (x.lost) { UI.toast(`${Q.name}: a encomenda ficou para trás. Dá para aceitar de novo.`, { icon: 'close', kind: 'warn', ms: 5200 }); AoB.Audio.play('ui_deny', { vol: 0.5, delay: 0.3 }); }
      else if (x.kept) { UI.toast(`${Q.name}: a Caixa de Gelo segurou a encomenda. O pedido continua.`, { icon: 'icebox', ms: 4600 }); AoB.Audio.play('ice', { vol: 0.35, delay: 0.3, rate: 1.3 }); }
      else UI.toast(`${Q.name}: a sequência zerou.`, { icon: 'refresh', kind: 'warn', ms: 3600 }); }
  });

  // ---------- página do guia (lida das tabelas) ----------
  if (AoB.guidePage) AoB.guidePage({ id: 'pedidos', label: 'Pedidos', icon: 'scroll', order: 61.7, build() {
    const verbs = 'Cada pedido pede uma coisa que nenhum outro do mesmo lugar pede: vencer um tipo de luta (sem poção, sem cair abaixo de 60%, em poucos turnos, com um arco, de noite...), chegar a uma cidade sem lutar, levar uma encomenda com prazo (perder uma luta fora da arena estraga a encomenda), três vitórias seguidas, um recado para alguém de outra cidade, uma hora certa ou uma lua, ou uma entrega de material.';
    return [{ title: 'Pedidos das cidades e das subregiões', intro: `${verbs} Nas cidades, quem tem trabalho mostra um "!" dourado em cima da cabeça; um "?" é pedido pronto para entregar. Nas subregiões, quem guarda os pedidos fica perto do portão. A taverna lista os pedidos da cidade e a Ficha guarda o diário. Até ${Game.CQ.MAX_ACTIVE} aceitos de uma vez.`,
      entries: Game.CQ.PLACES().map(place => {
        const ids = Game.cqIds(place), lv = ids.map(id => Game.cqDef(id).lv), who = D.cities[place] ? 'Moradores da praça' : `${D.cqKeepers[place].name}, ${D.cqKeepers[place].title.toLowerCase()}`;
        return { icon: D.cities[place] ? 'gate' : D.regions[place].icon, name: placeName(place), tags: [['scroll', `${ids.length} pedidos`], ['star', `nível ${Math.min(...lv)}–${Math.max(...lv)}`]], text: `${who}. ${ids.map(id => Game.cqDef(id).name).join(' · ')}.` };
      }) }];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
