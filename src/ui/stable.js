/* Estábulo da praça: o que o jogador VÊ das regras de src/game/mount.js.
 *  - O animal desta cidade, desenhado no painel (o mesmo desenho do jogo, src/render/mount.js), com o verbo, a regra, as velocidades
 *    e quanto a viagem de 6 h encolhe. Comprar (para sempre) ou alugar por uma viagem (volta sozinho na chegada).
 *  - Os animais que já são seus: escolher qual vai com você, ou ir a pé. Qualquer estábulo guarda os outros.
 *  - A mesma janela serve a Estrebaria das Nuvens (cidade do Céu): só compra, o Pégaso.
 * Cada botão diz o preço e o motivo quando não dá (falta ouro, já tem, já alugou) antes de o jogador apertar. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, P = AoB.Panels, Run = AoB.Run;
  const R = () => AoB.Render;
  // a fala do cavalariço de cada cidade (uma linha, sem morador novo na rua: o animal na porta é quem recebe)
  const KEEPER = {
    porto: ['Tamar, cavalariça', 'Cavalo do porto não tem medo de nada que anda. Tem medo de silêncio: fala com ele no caminho.'],
    gorkhal: ['Urza, mestra dos lobos', 'O lobo escolhe o dono pelo cheiro. Se ele rosnar na estrada, pare. Ele sabe antes de você.'],
    kharzum: ['Borin, pastor da serra', 'Lento? É. Mas quando alguém vem para cima de você, ele baixa a cabeça. Uma vez por viagem, que chifre também cansa.'],
    sylvaneth: ['Ilien, guardiã dos cervos', 'Ele pisa sem barulho e a mata o conhece. Os outros animais esperam na beira da trilha; ele entra.'],
  };

  /** Retrato do animal num canvas pequeno, parado e respirando uma vez (o painel é estático: um quadro basta). */
  function portrait(kind, w = 220, h = 150) {
    const dpr = Math.min(2, g.devicePixelRatio || 1), cv = el('canvas', { class: 'stable__pic', width: Math.round(w * dpr), height: Math.round(h * dpr), 'aria-hidden': 'true' });
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const c = cv.getContext('2d'); if (!c || !R().Mount) return cv;
    const K = R().Mount.box(kind), s = Math.min((h - 14) / K.h, (w - 20) / (K.hw * 2));
    c.setTransform(dpr * s, 0, 0, dpr * s, dpr * w / 2, dpr * (h - 10));
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 0, K.hw * 0.8, 9, 0, 0, 6.283); c.fill();
    R().Mount.drawAlone(c, kind, 0, 0, 1, { t: 0.7 });
    return cv;
  }
  // a tecla de verdade (ou o botão no toque/controle): o painel segue o que o jogador está usando
  const keyTxt = () => { const In = AoB.Input; return !In ? 'F' : In.mode === 'touch' ? 'O botão Montar' : In.mode === 'pad' ? `O ${In.label('mount')}` : `A tecla ${In.label('mount')}`; };
  const hoursOf = kind => { const hr = Game.ROAD ? Game.ROAD.HOURS : 6, v = hr * Game.mountHours(kind); return (Math.round(v * 10) / 10).toLocaleString('pt-BR') + ' h'; };

  /** o = { kind, sky (só compra), title, keeper: [nome, fala] } para um lugar que não é o estábulo de uma cidade. */
  P.stable = function (o = {}) {
    const state = Run.state, hero = state.hero, city = state.world.city, kind = o.kind || D.stableOf[city];
    const h = UI.open({ id: 'stable', title: o.title || 'Estábulo', icon: 'paw', width: '42rem', body: el('div'), cls: 'panel--tall' });
    const draw = () => {
      const body = el('div', { class: 'stack' }), mine = hero.mounts || [], cur = Game.mountOf(state);
      const kp = o.keeper || KEEPER[city]; if (kp) body.append(el('p', { class: 'prose' }, el('b', null, kp[0] + ': '), kp[1]));
      if (kind) {
        const m = D.mounts[kind], price = Game.mountPrice(state, kind), rent = Game.mountRentCost(state), owned = mine.includes(kind), renting = hero.mountRent;
        const why = owned ? 'Você já tem esse animal.' : hero.gold < price ? `Faltam ${AoB.fmt(price - hero.gold)} de ouro.` : '';
        const rwhy = owned ? 'Ele já é seu.' : renting ? `Você já está com ${D.mounts[renting].short.toLowerCase()} alugado.` : hero.gold < rent ? `Faltam ${AoB.fmt(rent - hero.gold)} de ouro.` : '';
        const buy = UI.btn(owned ? 'Já é seu' : `Comprar · ${AoB.fmt(price)}`, { variant: 'primary', icon: 'coin', sfx: 'none', disabled: !!why, why, onClick: () => {
          const r = o.sky ? Game.mountBuySky(state) : Game.mountBuy(state, kind); if (!r.ok) { UI.toast(r.why, { icon: 'info' }); return; }
          const [snd, rate] = { cavalo: ['neigh', 1], lobo: ['growl', 1], carneiro: ['bleat', 1], cervo: ['snort', 1.45], pegaso: ['neigh', 1.18] }[m.id];
          AoB.Audio.play('buy', { vol: 0.6 }); AoB.Audio.play(snd, { vol: 0.5, delay: 0.25, rate });
          Run.save(); AoB.bus.emit('gold-changed'); UI.toast(`${m.name} é seu e já está selado. ${keyTxt()} sobe e apeia.`, { icon: m.icon, kind: 'good' }); draw();
        } });
        const rentB = UI.btn(`Alugar uma viagem · ${AoB.fmt(rent)}`, { variant: 'ghost', icon: 'map', sfx: 'none', disabled: !!rwhy, why: rwhy, onClick: () => {
          const r = Game.mountRent(state); if (!r.ok) { UI.toast(r.why, { icon: 'info' }); return; }
          AoB.Audio.play('coin', { vol: 0.5 }); Run.save(); AoB.bus.emit('gold-changed'); UI.toast(`${m.name} alugado até a próxima cidade.`, { icon: 'map' }); draw();
        } });
        const stat = (icon, label, val) => el('div', { class: 'stable__stat' }, el('span', { html: I().svg(icon, 15) }), el('small', { class: 'muted' }, label), el('b', null, val));
        body.append(el('div', { class: 'card stable__card' },
          portrait(kind),
          el('div', { class: 'stack grow', style: { gap: '.45rem' } },
            el('div', { class: 'row', style: { gap: '.5rem', alignItems: 'baseline', flexWrap: 'wrap' } }, el('h3', { style: { margin: 0 } }, m.name), UI.chip(m.icon, m.verb, 'chip--gold')),
            el('p', { class: 'prose', style: { margin: 0 } }, m.rule),
            el('div', { class: 'stable__stats' }, stat('advance', 'Trote', m.trot), stat('bolt', 'Galope', m.gallop), stat('hourglass', 'Viagem', hoursOf(kind))),
            el('p', { class: 'prose muted', style: { margin: 0 } }, m.desc),
            el('div', { class: 'row', style: { gap: '.4rem', flexWrap: 'wrap' } }, buy, o.sky ? null : rentB))));
      }
      // os seus: qual vai com você (ou nenhum). O alugado aparece junto, marcado.
      const list = el('div', { class: 'stack', style: { gap: '.4rem' } }, el('div', { class: 'bank__lbl' }, el('span', { html: I().svg('paw', 15) }), 'Seus animais'));
      if (!mine.length && !hero.mountRent) list.append(el('p', { class: 'muted', style: { margin: 0 } }, 'Nenhum ainda. A pé, a viagem de cidade a cidade leva 6 horas do relógio.'));
      for (const k of mine) {
        const m = D.mounts[k], on = cur === k && !hero.mountRent;
        list.append(el('div', { class: 'card row stable__mine' + (on ? ' is-on' : '') }, el('span', { class: 'item__ico', html: I().svg(m.icon, 22) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, m.name, ' ', UI.chip(m.icon, m.verb)), el('small', { class: 'muted' }, `Trote ${m.trot} · galope ${m.gallop} · viagem ${hoursOf(k)}`)),
          on ? UI.chip('check', 'Vai com você', 'chip--good') : UI.btn('Levar este', { variant: 'ghost', cls: 'btn--sm', sfx: 'none', disabled: !!hero.mountRent, why: 'Devolva o alugado primeiro: ele volta sozinho na chegada.', onClick: () => { Game.mountPick(state, k); AoB.Audio.play('equip', { vol: 0.5 }); Run.save(); draw(); } })));
      }
      if (hero.mountRent) { const m = D.mounts[hero.mountRent]; list.append(el('div', { class: 'card row stable__mine is-on' }, el('span', { class: 'item__ico', html: I().svg(m.icon, 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, m.name, ' ', UI.chip('map', 'alugado')), el('small', { class: 'muted' }, 'Volta para o estábulo quando você chegar à próxima cidade.')), UI.chip('check', 'Vai com você', 'chip--good'))); }
      if (mine.length && !hero.mountRent) list.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, cur ? UI.btn('Deixar aqui e ir a pé', { variant: 'ghost', cls: 'btn--sm', icon: 'boot', sfx: 'none', onClick: () => { Game.mountPick(state, null); AoB.Audio.play('ui_back', { vol: 0.5 }); Run.save(); draw(); } }) : el('small', { class: 'muted' }, 'Você está a pé: escolha um para levar.')));
      body.append(list);
      body.append(el('div', { class: 'card row' }, el('span', { html: I().svg('info', 20) }), el('p', { class: 'prose muted grow', style: { margin: 0 } },
        `${keyTxt()} sobe e apeia; segurando Correr, galopa. Monta-se na estrada e na praça; na Floresta Ancestral só o cervo entra, na cidade do Céu só o Pégaso, no Avesso só a Pantera. Na luta e nos covis você desce sozinho e volta à sela depois. Apeado, o animal segue você.`)));
      h.body.innerHTML = ''; h.body.append(body);
    };
    const off = AoB.bus.on('gold-changed', () => { if (!h.closed) draw(); }); const prev = h.onClose; h.onClose = () => { off && off(); if (prev) prev(); };
    draw(); return h;
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'montaria', label: 'Montaria', icon: 'paw', order: 61, build() {
    return [
      { title: 'Os animais', intro: 'Cada estábulo vende e aluga o animal da própria cidade. Comprado é seu para sempre; alugado vai por uma viagem e volta sozinho na chegada. Dois são de fora do mundo: o do Céu e o do Avesso. Cada um muda o jeito de atravessar a estrada.', entries: D.mountOrder.map(k => { const m = D.mounts[k], where = m.city ? D.cities[m.city].name : m.world === 'ceu' ? 'Cidade do Céu' : 'O Avesso'; return { icon: m.icon, name: `${m.name} (${where}) · ${m.verb}`, text: `${m.rule} Trote ${m.trot}, galope ${m.gallop}; a viagem de 6 h leva ${hoursOf(k)}. ${m.price ? AoB.fmt(m.price) + ' de ouro.' : 'Não se vende: acenda os sete lumes do Avesso.'}` }; }) },
      { title: 'Montado', intro: 'A pé o herói anda a 210 e corre a 370.', entries: [
        { icon: 'keyboard', name: 'Montar e apear', text: 'Tecla F (RT no controle, botão Montar no toque). Longe do animal, ele vem até você e você sobe quando ele chega.' },
        { icon: 'bolt', name: 'Galope', text: 'Segure Correr. O relógio da estrada anda pela distância vezes o fator do animal: menos horas gastas, mais luz do dia.' },
        { icon: 'sword', name: 'Luta e covil', text: 'Você desce para lutar e para entrar num covil, e volta à sela depois. Na Floresta Ancestral só o Cervo Branco entra; na cidade do Céu, só o Pégaso; no Avesso, só a Pantera.' }] },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
