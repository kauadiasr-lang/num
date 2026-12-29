/* As telas do Juramento (as regras moram em src/game/juramento.js): no Mosteiro, a Cadeira do Abade, o Poço das Oferendas e a Porta
 * sem Chave; no Avesso, a Fonte Negra e o Lago Espelho; na Ficha, a devoção, os cinco passos e o Dar o Passo.
 * Cada janela diz ANTES de apertar o que custa, o que abre e quanto falta. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, Run = () => AoB.Run, J = Game.JUR, R = AoB.RegionUI, P = AoB.Panels;
  const U = AoB.JurUI = {};
  const prose = t => el('p', { class: 'prose' }, t);
  const tip = (icon, text) => el('div', { class: 'res__tip' }, el('span', { html: I().svg(icon, 20) }), el('div', null, text));
  const save = () => { Run().save(); AoB.bus.emit('gold-changed'); AoB.bus.emit('world-changed'); };
  const deny = why => { AoB.Audio.play('ui_deny'); UI.toast(why, { icon: 'info', kind: 'warn' }); };
  function open(ctx, o) { if (UI.bannerOff) UI.bannerOff(); const h = UI.open(Object.assign({ theme: 'monk', width: '31rem' }, o)); return ctx ? ctx.after(h) : h; }
  const close = () => UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() });
  const destName = hero => (Game.jurPath(hero) === 'med' ? 'o Céu' : 'o Avesso');
  const pathLine = hero => {
    const L = D.lineages[hero.lineage], med = Game.jurPath(hero) === 'med';
    return tip(med ? 'sleep' : 'drop', `${L.name}: a sua devoção cresce ${med ? 'meditando, no Salão do Silêncio' : 'com sacrifício, no Poço das Oferendas'} (no Mosteiro vale ${J.MOSTEIRO}; fora, ${J.FORA}). No fim do caminho: ${destName(hero)}.`);
  };
  /** A devoção de 0 a 30, com a marca de cada passo: onde se está e onde abre o próximo, de relance. */
  function meter(hero) {
    const dev = Game.jurDev(hero), bar = el('div', { class: 'jur-bar', role: 'img', 'aria-label': `Devoção ${dev} de ${J.MAX}` }, el('i', { style: { width: (dev / J.MAX * 100) + '%' } }));
    for (const s of D.juramento.steps) bar.append(el('span', { class: dev >= s.at ? 'is-on' : '', style: { left: (s.at / J.MAX * 100) + '%' } }));
    return el('div', { class: 'jur-meter' }, el('b', null, `Devoção ${dev}/${J.MAX}`), bar);
  }
  /** Os cinco passos: aberto aceso, o próximo com quanto falta, os outros com o número em que abrem. short: só o próximo explicado (na Ficha). */
  function steps(hero, short) {
    const n = Game.jurStep(hero), dev = Game.jurDev(hero), on0 = Game.jurOn(hero), box = el('div', { class: 'jur-steps' });
    D.juramento.steps.forEach((s, i) => {
      const on = i < n, next = on0 && i === n;
      box.append(el('div', { class: `jur-step${on ? ' is-on' : next ? ' is-next' : ''}` }, el('span', { class: 'jur-step__ico', html: I().svg(on ? s.icon : 'lock', 18) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${i + 1}. ${s.name}`, on && s.id === 'leve' ? el('small', null, ` +${Math.round((Game.jurSpeed(hero) - 1) * 100)}%`) : null), short && !next ? null : el('div', { class: 'item__meta' }, s.text)),
        on ? UI.chip('check', 'Aberto', 'chip--gold') : UI.chip('star', next ? `faltam ${Math.max(0, s.at - dev)}` : String(s.at))));
    });
    return box;
  }
  /** Depois de uma prática: quanto somou e, se abriu passo, o nome dele grande. */
  U.gained = function (r) {
    UI.toast(`+${r.gain} de devoção (${r.dev}/${J.MAX})`, { icon: 'boot' });
    const s = r.steps[r.steps.length - 1];
    if (s) g.setTimeout(() => { UI.banner(s.name, 'Um passo do Juramento se abriu', { kind: 'gold', ms: 2600 }); AoB.Audio.play('reveal_rare', { vol: 0.7 }); }, 700);
  };
  function practice(state, how, where) {
    const r = Game.jurPractice(state, how, where); if (!r.ok) { deny(r.why); return null; }
    if (how === 'sangue') AoB.Audio.play('hit_flesh', { vol: 0.5, rate: 0.7 }); else if (how === 'ouro') AoB.Audio.play('coin_big', { vol: 0.5 });
    AoB.Audio.play('chimes', { vol: 0.5, delay: 0.2 }); save(); U.gained(r); return r;
  }

  // ---------- no Mosteiro ----------
  U.abbot = function (ctx) {
    const { state } = ctx, hero = state.hero, on = !!(hero.jur && hero.jur.on), body = el('div', { class: 'stack' }); let h;
    body.append(prose(on ? '"Você já jurou. Agora é andar: um pouco todo dia vale mais que muito de uma vez."'
      : '"Aqui o sangue não pergunta de onde veio: gente, vampiro, morto, sombra. Quem jura, anda. E quem anda o bastante sai por aquela porta sem asas e sem brigar com ninguém."'));
    body.append(Game.jurPath(hero) ? pathLine(hero) : tip('lock', 'O juramento pede uma linhagem, qualquer uma: é dela que sai o caminho.'));
    const why = on ? null : Game.jurCanJoin(state); if (why && !why.ok) body.append(tip('lock', why.why));
    body.append(meter(hero), steps(hero));
    const foot = [];
    if (!on) foot.push(UI.btn('Jurar', { variant: 'primary', icon: 'bell', disabled: !why.ok, why: why.why || '', sfx: 'none', onClick: () => {
      const got = Game.jurJoin(state); if (!got) return; h.close(); save(); ctx.refresh();
      AoB.Audio.play('bell_toll', { vol: 0.7 }); AoB.Audio.play('reveal_legend', { vol: 0.6, delay: 0.4 });
      UI.banner('O Juramento', got.length ? `${got[got.length - 1].name} aberto` : 'Jurado. Agora é andar.', { kind: 'gold', ms: 2600 }); } }));
    else if (Game.jurStep(hero) >= 4) foot.push(UI.btn('Dar o Passo', { variant: 'primary', icon: 'map', onClick: () => { h.close(); U.places(); } }));
    foot.push(close());
    h = open(ctx, { id: 'rg-abbot', title: 'Cadeira do Abade', icon: 'book', body, footer: foot });
  };
  U.offering = function (ctx) {
    const { state } = ctx, hero = state.hero, path = Game.jurPath(hero), body = el('div', { class: 'stack' }); let h;
    body.append(prose('Um poço de pedra com fitas vermelhas e velas. O fundo é escuro demais para ser só água.'));
    if (!path) body.append(tip('lock', 'Sem linhagem, o poço não tem o que guardar.'));
    else if (path === 'med') body.append(tip('sleep', 'O poço não é para você: a sua linhagem cresce meditando, no Salão do Silêncio.'));
    else body.append(pathLine(hero), meter(hero), tip('info', `Uma oferenda por dia. A de sangue nunca derruba: pede ${Math.round(J.BLOOD_MIN * 100)}% da vida ou mais.`));
    const foot = [];
    if (path === 'sac') for (const [how, label, icon] of [['sangue', `Sangue −${Math.round(J.BLOOD * 100)}%`, 'drop'], ['ouro', `${AoB.fmt(Game.jurOfferGold(hero))} ouro`, 'coin']]) {
      const c = Game.jurCan(state, how, 'mosteiro');
      foot.push(UI.btn(label, { variant: how === 'sangue' ? 'primary' : undefined, icon, disabled: !c.ok, why: c.why || '', sfx: 'none', onClick: () => { if (practice(state, how, 'mosteiro')) { h.close(); ctx.refresh(); } } }));
    }
    foot.push(close());
    h = open(ctx, { id: 'rg-offering', title: 'Poço das Oferendas', icon: 'drop', body, footer: foot });
  };
  U.threshold = function (ctx) {
    const { state } = ctx, hero = state.hero, dest = Game.jurDest(hero), body = el('div', { class: 'stack' }); let h;
    const last = D.juramento.steps[D.juramento.steps.length - 1];
    if (!dest) {
      body.append(prose('Uma porta de pedra sem chave, sem puxador e sem guarda. Não há o que quebrar: ela só abre para quem já andou o caminho inteiro.'));
      body.append(tip('lock', !Game.jurOn(hero) ? 'O caminho começa no juramento, na Cadeira do Abade.' : `Falta ${Math.max(0, last.at - Game.jurDev(hero))} de devoção para o Último Passo.`));
      if (Game.jurPath(hero)) body.append(meter(hero));
      AoB.Audio.play('ui_deny', { vol: 0.35 });
    } else body.append(prose(dest === 'ceu' ? 'A porta está aberta. Do outro lado, a luz da passagem do Céu. Nada de asas, nada de guardião: é só andar.'
      : 'A porta abre para baixo. Do outro lado, o Avesso: um céu que nunca amanhece. Nada de asas, nada de guardião: é só andar.'));
    const foot = [];
    if (dest) foot.push(UI.btn('Atravessar', { variant: 'primary', icon: 'gate', sfx: 'none', onClick: () => { h.close(); U.hop(state, { kind: 'final' }); } }));
    foot.push(close());
    h = open(ctx, { id: 'rg-door', title: 'Porta sem Chave', icon: 'gate', body, footer: foot });
  };

  // ---------- Dar o Passo ----------
  /** Só da praça, da estrada ou de uma subregião: do meio de uma caverna ou de uma luta, não. → o motivo, ou null. */
  U.hopFrom = () => (['plaza', 'road', 'region'].includes(AoB.Engine.sceneId) ? null : 'Só da praça, da estrada ou de uma subregião.');
  U.hop = function (state, dest) {
    if (AoB.Engine.busy) return false;
    const where = U.hopFrom(); if (where) { deny(where); return false; }
    const from = AoB.Engine.sceneId === 'region' ? R.here : null;
    const r = Game.jurHop(state, dest); if (!r.ok) { deny(r.why); return false; }
    if (from && from !== r.id) Game.regionLeave(state, from);
    UI.closeAll(); Run().save();
    AoB.Audio.play('whiff', { vol: 0.5, rate: 0.6 }); AoB.Audio.play('chimes', { vol: 0.7, delay: 0.15 });
    const slot = Run().slot;
    if (r.scene === 'plaza') AoB.Engine.go('plaza', { state, slot, arrive: true }, { cx: 0.5, cy: 0.6 });
    else if (r.scene === 'region') AoB.Engine.go('region', { state, slot, id: r.id }, { cx: 0.5, cy: 0.6 });
    else AoB.Engine.go('heaven', { state, slot, step: true }, { cx: 0.5, cy: 0.35 });
    return true;
  };
  /** A lista de onde se pode ir num passo: o fim do caminho primeiro, depois os lugares já pisados. */
  U.places = function () {
    const state = Run().state, sc = AoB.Engine.sceneId, here = sc === 'plaza' ? 'city:' + state.world.city : sc === 'region' ? 'region:' + R.here : null;
    const w = Game.jurHopWhy(state), why = U.hopFrom() || (w.ok ? null : w.why), body = el('div', { class: 'stack jur-places' }); let h;
    body.append(tip(why ? 'lock' : 'map', why || `Um passo gasta ${J.HOP_H} hora.${state.world.road ? ' A viagem em curso acaba aqui.' : ''}`));
    const row = (name, icon, meta, dest, gold) => body.append(el('div', { class: `card row${gold ? ' is-on' : ''}`, style: { gap: '.6rem', alignItems: 'center' } }, el('span', { class: 'item__ico', html: I().svg(icon, 22) }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, name), el('div', { class: 'item__meta' }, meta)),
      UI.btn('Ir', { variant: 'primary', cls: 'btn--sm', icon: 'advance', disabled: !!why, why: why || '', sfx: 'none', onClick: () => { U.hop(state, dest); } })));
    const end = Game.jurDest(state.hero);
    if (end) row(end === 'ceu' ? 'O Céu' : 'O Avesso', end === 'ceu' ? 'sun' : 'moon', 'O Último Passo', { kind: 'final' }, true);
    const list = Game.jurPlaces(state, here);
    for (const p of list) row(p.name, p.kind === 'city' ? 'gate' : D.regions[p.id].icon, p.kind === 'city' ? 'Cidade' : 'Subregião', { kind: p.kind, id: p.id });
    if (!list.length && !end) body.append(prose('Você ainda não pisou em outro lugar. Ande até lá uma vez; depois é um passo.'));
    h = open(null, { id: 'jur-places', title: 'Dar o Passo', icon: 'map', width: '28rem', body, footer: [UI.btn('Voltar', { variant: 'ghost', onClick: () => h.close() })] });
  };

  // ---------- no Avesso ----------
  U.blackfont = function (ctx) {
    const r = Game.blackFont(ctx.state);
    if (!r) { AoB.Audio.play('ui_deny'); ctx.say('A Fonte está rasa. Volte amanhã.'); return; }
    AoB.Audio.play('potion', { vol: 0.7 }); AoB.Audio.play('reveal_rare', { vol: 0.5, delay: 0.25 }); save(); ctx.refresh();
    UI.banner('Fonte Negra', `Vida cheia · sem cansaço · +1 ${D.mats[r.mat].name}`, { kind: 'gold', ms: 2400 });
  };
  U.mirror = async function (ctx) {
    const { state } = ctx, foe = Game.mirrorFoe(state);
    if (!foe) { AoB.Audio.play('ui_deny'); ctx.say('A água não devolve ninguém de novo hoje.'); return; }
    if (UI.bannerOff) UI.bannerOff();
    const ok = await UI.confirm({ theme: 'necro', title: 'Lago Espelho', icon: 'mirror', yes: 'Lutar', no: 'Desviar o olhar', extra: P.foeRead(foe), text: 'A água para. O que está lá embaixo tem o seu corpo, as suas armas e as suas técnicas. Perder não custa nada.' });
    if (ok && AoB.Engine.sceneId === 'region') ctx.fight(foe, { stay: true });
  };
  // a Toca da Pantera: antes dos sete lumes, só os olhos; depois, chama a Pantera para quem está a pé
  U.den = function (ctx) {
    const { state } = ctx, has = !!(state.hero.mounts && state.hero.mounts.includes('pantera')), n = Game.lumeList(state).filter(l => l.got).length;
    if (!has) { AoB.Audio.play('growl', { vol: 0.45, rate: 0.7 }); ctx.say(n ? `Os olhos acompanham as luzes que você traz. ${Game.LUMES.N - n === 1 ? 'Falta um.' : `Faltam ${Game.LUMES.N - n}.`}` : 'Dois olhos abrem no escuro. Ela só segue quem acende o caminho: há sete lumes soltos por aqui.', 'Na toca'); return; }
    if (state.hero.riding) { ctx.say('A toca está quente. É para cá que ela volta quando você vai embora.', 'Na toca'); return; }
    state.hero.riding = true; AoB.Audio.play('growl', { vol: 0.5, rate: 0.72 }); save(); ctx.refresh();
  };
  Object.assign(R.KIND, { den: ctx => U.den(ctx), abbot: ctx => U.abbot(ctx), offering: ctx => U.offering(ctx), threshold: ctx => U.threshold(ctx), blackfont: ctx => U.blackfont(ctx), mirror: ctx => U.mirror(ctx) });

  // ---------- na Ficha (aba Linhagem) e no Portão ----------
  U.card = function (redraw) {
    const state = Run().state, hero = state.hero; if (!Game.jurPath(hero)) return null;
    const on = Game.jurOn(hero), box = el('div', { class: 'card stack jur-card' });
    box.append(el('div', { class: 'row', style: { gap: '.5rem', alignItems: 'center' } }, el('span', { class: 'lin-ico', style: { '--lin': '#e0b86a', color: '#e0b86a' }, html: I().svg('boot', 24) }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, on ? 'O Juramento' : 'Juramento do Mosteiro'),
        el('div', { class: 'item__meta' }, on ? `Um caminho de locomoção. O Último Passo leva ${destName(hero).replace('o ', 'ao ')}.` : `Um caminho só de locomoção, para qualquer linhagem. Faz-se no Mosteiro do Juramento, do nível ${J.LEVEL} em diante.`))));
    if (!on) return box;
    box.append(meter(hero));
    const acts = el('div', { class: 'row wrap', style: { gap: '.4rem' } });
    const outside = (how, label, icon) => { const c = Game.jurCan(state, how, 'fora'); acts.append(UI.btn(label, { cls: 'btn--sm', icon, disabled: !c.ok, why: c.why || '', sfx: 'none', tip: `Vale ${J.FORA} de devoção aqui; no Mosteiro, ${J.MOSTEIRO}.`, onClick: () => { if (practice(state, how, 'fora')) redraw(); } })); };
    if (Game.jurPath(hero) === 'med') outside('med', `Meditar (+${J.FORA})`, 'sleep');
    else { outside('sangue', `Oferecer sangue (+${J.FORA})`, 'drop'); outside('ouro', `Oferecer ${AoB.fmt(Game.jurOfferGold(hero))} (+${J.FORA})`, 'coin'); }
    if (Game.jurStep(hero) >= 4) acts.append(UI.btn('Dar o Passo', { variant: 'primary', cls: 'btn--sm', icon: 'map', onClick: () => U.places() }));
    box.append(acts, steps(hero, true));          // as ações antes da lista: o Dar o Passo fica à mão
    return box;
  };
  // quem já jurou vê o quadro no alto (o Dar o Passo fica à mão); quem não jurou, no fim, sem empurrar a árvore
  const box0 = P.lineageBox;
  P.lineageBox = (redraw, where) => { const box = box0(redraw, where), c = U.card(redraw); if (c) box[Game.jurOn(Run().state.hero) ? 'prepend' : 'append'](c); return box; };
  /** No Portão da cidade (src/ui/panels.js): o Avesso, para quem sacrificou até o fim (o Céu tem o cartão dele em src/ui/dawn.js). */
  U.gateCard = function (shut) {
    const state = Run().state; if (Game.jurDest(state.hero) !== 'avesso') return null;
    return el('div', { class: 'card row gate-foot', style: { borderLeft: '6px solid #e08ac0' } }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'O Último Passo'), el('div', { class: 'item__meta' }, 'O Avesso se abre daqui mesmo: sem asas, sem guardião.')),
      UI.btn('Atravessar', { variant: 'primary', cls: 'btn--sm', icon: 'moon', sfx: 'none', onClick: () => { shut(); U.hop(state, { kind: 'final' }); } }));
  };

  // ---------- guia ----------
  if (AoB.guidePage) AoB.guidePage({ id: 'juramento', label: 'Juramento', icon: 'boot', order: 64.5, build() {
    return [
      { title: 'O caminho de quem anda', intro: `No Mosteiro do Juramento, do nível ${J.LEVEL} em diante, qualquer linhagem pode jurar, sem lutar. Não ocupa a vertente: Morto-Vivo, Fera ou Sem-Rosto juram do mesmo jeito. Renunciar à linhagem guarda a devoção, mas para os passos.`,
        steps: [{ icon: 'sleep', name: 'Vigília e Natureza meditam', text: `Uma vez por dia. No Salão do Silêncio vale ${J.MOSTEIRO} de devoção; pela Ficha, em qualquer lugar, ${J.FORA}.` },
          { icon: 'drop', name: 'Sangue Antigo e Sombras sacrificam', text: `No Poço das Oferendas (${J.MOSTEIRO}) ou pela Ficha (${J.FORA}): ${Math.round(J.BLOOD * 100)}% da vida, ou ouro.` },
          { icon: 'bell', name: 'Jurar', text: `Uma prática no Mosteiro já basta. A Cadeira do Abade mostra o que falta.` }] },
      { title: 'Os cinco passos', intro: `A devoção vai até ${J.MAX}. Cada passo abre sozinho quando ela chega lá.`, entries: D.juramento.steps.map(s => ({ icon: s.icon, name: s.name, tags: [['star', `devoção ${s.at}`]], text: s.text })) },
      { title: 'Onde o caminho acaba', intro: 'A Porta sem Chave, no fundo do Mosteiro, o Portão da cidade e o Dar o Passo levam até lá. Sem asas e sem luta.', entries: [
        { icon: 'sun', name: 'O Céu (quem medita)', tags: [], text: 'Os anjos recebem como um dos seus: a passagem fica livre e o portão da cidade do Céu, aberto.' },
        { icon: 'moon', name: 'O Avesso (quem sacrifica)', tags: [], text: `${D.regions.avesso.rule.text}` }] },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
