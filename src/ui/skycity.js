/* A cidade do Céu, na interface: o Coliseu, a loja de Marlene Abener, o mirante e os cartões do fim da luta.
 * As regras estão em src/game/coliseum.js; a cena, em src/scenes/skycity.js. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, Run = AoB.Run, I = () => AoB.Icons, R = AoB.Render;
  const U = AoB.SkyUI = {};
  const K = () => Game.COLIS;
  const SLOT = { ring: 'anel', charm: 'amuleto', hands: 'luvas', legs: 'pernas', feet: 'calçado', head: 'cabeça' };

  /** Busto de um lutador, pintado uma vez no cartão. locked = só a silhueta (quem ainda não desceu para a areia). */
  function bust(id, locked) {
    const M = K().CAST[id], cv = el('canvas', { class: 'sky-bust', width: 168, height: 168, 'aria-hidden': 'true' }), c = cv.getContext('2d'), t = Game.tierOf(Run.state.hero.level);
    const pup = new R.Puppet({ look: M.look, origin: M.origin, equip: R.equipLook({ weapon: M.weapon ? `w_${M.weapon}_${t}` : null, body: `b_${M.body}_${t}`, head: null, offhand: null }), facing: 1, scale: 1 }); pup.driven = true; pup.unarmed = true;
    pup.x = pup.px = pup.tx = 0; pup.y = 0; const s = 2.5 / (M.look.scale || 1); c.save(); c.translate(80, 84 + (pup.height - 26) * s); c.scale(s, s); pup.draw(c, 1); c.restore();
    if (locked) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#1d2b52'; c.fillRect(0, 0, 168, 168); }
    return cv;
  }

  /** As quatro armas dele e o que fazer com cada uma: a mesma linha do aviso da luta, para quem quer entrar sabendo. */
  U.answers = () => el('div', { class: 'sky-answers' }, ...Game.LTZ.ORDER.map(id => { const b = D.blades[id]; return el('div', { class: 'sky-answer', style: { '--c': b.color } }, el('i', { html: I().svg(b.icon, 16) }), el('span', null, el('b', null, b.name), ': ', b.how.toLowerCase())); }));

  // ---------- o Coliseu ----------
  /** ctx: { state, fight(i) } */
  U.coliseum = function (ctx) {
    const state = ctx.state, won = Game.colisWon(state.hero), box = el('div', { class: 'stack sky-list' });
    const h = UI.open({ id: 'colis', theme: 'sky', title: 'Coliseu do Céu', icon: 'trophy', width: '42rem', cls: 'panel--tall', body: box });
    box.append(el('p', { class: 'prose' }, won >= K().ORDER.length ? won > K().LTZ ? 'Ninguém aqui está acima de você. As revanches continuam abertas, pagam menos e não curam antes.' : 'Os quatro caíram, e o líder se levantou. As revanches pagam menos e não curam antes.' : 'Um de cada vez, na ordem. Na primeira luta com cada um você entra com a vida cheia, e perder não custa ouro.'));
    K().ORDER.forEach((id, i) => {
      const M = K().CAST[id], beaten = i < won, open = i === won, locked = i > won, it = D.item(M.prize), rule = Game.ITEM_RULES[M.rule];
      box.append(el('div', { class: `card sky-foe${open ? ' is-next' : ''}${locked ? ' is-locked' : ''}` }, bust(id, locked),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, M.name), el('div', { class: 'item__meta' }, `${M.title} · ${D.origins[M.origin].name.toLowerCase()}`), locked ? null : el('div', { class: 'row foe-read' }, AoB.Panels.mindChip({ colis: { id } })),
          locked ? el('div', { class: 'item__meta' }, `Vença ${K().CAST[K().ORDER[i - 1]].name} primeiro.`) : el('div', { class: 'item__meta sky-foe__rule' }, el('b', null, rule.name + ': '), rule.desc()),
          locked ? null : el('div', { class: 'item__meta sky-foe__prize' }, el('span', { html: I().svg(it.icon, 15) }), ` ${beaten ? 'Prêmio recebido' : 'Prêmio'}: ${it.name}`)),
        el('div', { class: 'order-item__act' }, locked ? UI.chip('lock', 'Fechado') : UI.btn(beaten ? 'Revanche' : 'Lutar', { variant: beaten ? 'ghost' : 'primary', cls: 'btn--sm', icon: 'sword', sfx: 'none', onClick: () => { h.close(); ctx.fight(i); } }))));
    });
    // o líder: o nome está na porta desde o primeiro dia, e o rosto só aparece quando os quatro caem
    const L = K().CAST.ltz, i = K().LTZ, ok = won >= i, beaten = won > i, it = D.item(L.prize);
    box.append(el('div', { class: `card sky-foe sky-foe--lead${ok ? '' : ' is-locked'}${ok && !beaten ? ' is-next' : ''}` }, bust('ltz', !ok),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, L.name), el('div', { class: 'item__meta' }, ok ? `${L.title}.` : 'O líder do Coliseu. Voltou da morte só para matar MARLENIOS pelo mundo: para ele, só pode haver um por linhagem.'),
        ok ? el('div', { class: 'row foe-read' }, AoB.Panels.mindChip({ colis: { id: 'ltz' } })) : el('div', { class: 'item__meta' }, 'Ele só desce para quem vencer os quatro.'),
        ok ? el('div', { class: 'item__meta sky-foe__rule' }, 'Não segura arma: puxa com a mente as armas dos outros quatro. Cada uma avisa um turno antes, e cada uma tem uma resposta.') : null,
        ok ? U.answers() : null,
        ok ? el('div', { class: 'item__meta sky-foe__prize' }, el('span', { html: I().svg(it.icon, 15) }), ` ${beaten ? 'Prêmio recebido' : 'Prêmio'}: ${it.name}`) : null),
      el('div', { class: 'order-item__act' }, ok ? UI.btn(beaten ? 'Revanche' : 'Lutar', { variant: beaten ? 'ghost' : 'primary', cls: 'btn--sm', icon: 'sword', sfx: 'none', onClick: () => { h.close(); ctx.fight(i); } }) : UI.chip('lock', 'Fechado'))));
    return h;
  };

  // ---------- Marlene Abener ----------
  U.shop = function (ctx) {
    const state = ctx.state, box = el('div', { class: 'stack sky-list' }), h = UI.open({ id: 'marlene', theme: 'sky', title: 'Marlene Abener', icon: 'charm', width: '40rem', cls: 'panel--tall', body: box });
    const draw = () => {
      box.innerHTML = ''; const hero = state.hero, tears = (hero.mats && hero.mats.lagrima) || 0;
      box.append(el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between', flexWrap: 'wrap' } }, el('p', { class: 'prose grow' }, 'Só existe um de cada, e nenhum desce para as cidades de baixo.'), el('div', { class: 'row', style: { gap: '.35rem' } }, UI.chip('coin', AoB.fmt(hero.gold), 'chip--gold'), UI.chip('drop', `${tears} Lágrimas`, '', 'Lágrimas de Vigília: rezar na fonte da cidade dá algumas por dia'))));
      for (const o of Game.skyShop(state)) { const it = D.item(o.id), why = hero.gold < o.gold ? `Faltam ${AoB.fmt(o.gold - hero.gold)} de ouro.` : `Faltam ${o.tears - tears} Lágrimas.`;
        box.append(el('div', { class: 'card order-item rar rar--legend' }, el('span', { class: 'item__ico', html: I().item(it, 34) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name, el('small', { class: 'faint' }, ' · ' + SLOT[it.slot])), el('div', { class: 'item__meta' }, it.blurb),
          o.owned ? null : el('div', { class: 'row', style: { gap: '.35rem', marginTop: '.3rem' } }, UI.chip('coin', AoB.fmt(o.gold), 'chip--gold'), UI.chip('drop', `${o.tears} Lágrimas`))),
          el('div', { class: 'order-item__act' }, o.owned ? UI.chip('check', 'Já é seu', 'chip--good') : UI.btn('Comprar', { variant: 'primary', cls: 'btn--sm', icon: 'coin', sfx: 'none', disabled: o.poor, why, onClick: () => {
            const r = Game.skyBuy(state, o.id); if (!r.ok) { UI.toast(r.why, { icon: 'lock', kind: 'warn' }); return; } AoB.Audio.play('coin'); AoB.Audio.play('reveal_legend', { vol: 0.6, delay: 0.15 }); Run.save(); AoB.bus.emit('world-changed');
            UI.toast(`${it.name} está na bolsa. Equipe na Ficha.`, { icon: 'check' }); if (ctx.bought) ctx.bought(it); const sc = h.body.scrollTop; draw(); h.body.scrollTop = sc; } })))); }
    };
    draw(); return h;
  };

  // ---------- o mirante ----------
  U.lookout = function (ctx) {
    const state = ctx.state, box = el('div', { class: 'stack sky-list' }), h = UI.open({ id: 'lookout', theme: 'sky', title: 'Mirante', icon: 'eye', width: '34rem', body: box });
    box.append(el('p', { class: 'prose' }, 'Daqui se vê o mundo inteiro. Abra as asas e pouse na cidade que quiser: 1 hora de voo, sem custo.'));
    for (const id of D.cityOrder) { const c = D.cities[id], from = id === state.world.city;
      box.append(el('div', { class: 'card row', style: { borderLeft: `6px solid ${c.palette.accent}` } }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, c.name), el('div', { class: 'item__meta' }, from ? 'De onde você subiu.' : c.blurb)), UI.btn('Descer', { variant: from ? 'ghost' : 'primary', cls: 'btn--sm', icon: 'wings', sfx: 'none', onClick: () => { h.close(); ctx.fly(id); } }))); }
    return h;
  };

  // ---------- fim da luta (cartões, antes dos números) ----------
  const res0 = AoB.DawnUI.result;
  AoB.DawnUI.result = function (body, rw, hero) {
    res0(body, rw, hero); const c = rw.colis; if (!c || !c.first) return; const it = D.item(c.prize);
    body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': '#ffd76a' } }, el('span', { class: 'item__ico', html: I().item(it, 30) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('div', { class: 'item__meta' }, it.blurb), el('div', { class: 'item__meta' }, 'Está na bolsa.'))));
    body.append(el('div', { class: 'res__tip' }, el('span', { html: I().svg(c.all || c.lead ? 'crown' : 'sword', 20) }), el('div', null, c.lead ? 'Só podia haver um. No Coliseu do Céu não sobrou ninguém acima de você.' : c.all ? 'Os quatro caíram. Lá no alto, na cadeira do líder, MARLENIOLTZ I se levantou. Ele espera você no Coliseu.' : `O próximo é ${c.next}.`)));
  };

  // ---------- guia: a página do Céu ganha a cidade ----------
  U.guide = function () {
    const C = K(), L = Game.LTZ, R0 = Game.ITEM_RULES;
    return [{ title: 'O portão e o perdão', steps: [
      { icon: 'hand', name: 'Poupe os cinco', text: 'Poupar os cinco anjos do mesmo dia, sem matar nenhum, faz de você um deles. Eles param de atacar para sempre e o portão se abre.' },
      { icon: 'bell', name: 'Se você matou um', text: 'Tire todas as marcas de imoralidade e toque o Sino do Perdão, perto da descida. Outros cinco vêm testar você: poupe todos e o portão se abre. Matar um deles recomeça tudo.' },
      { icon: 'sword', name: 'Ninguém morre sem querer', text: 'O golpe que mataria um anjo o deixa de joelhos com 1 de vida. Só um segundo golpe seu, na sua vez, termina com ele.' }] },
    { title: 'A cidade do Céu', entries: [
      { icon: 'drop', name: 'Fonte', text: `Rezar enche a vida, tira o cansaço e dá ${Game.HEAVEN.TEARS} Lágrimas de Vigília, uma vez por dia.` },
      { icon: 'charm', name: 'Marlene Abener', text: 'Vende quatro peças que não existem em outro lugar, por ouro e Lágrimas.' },
      { icon: 'home', name: 'Casa dos Aceitos', text: 'Onde vivem os cinco que aceitaram você.' }, { icon: 'eye', name: 'Mirante', text: 'Desça voando em qualquer cidade, de graça, em 1 hora.' }] },
    { title: 'O Coliseu', intro: 'Um de cada vez, na ordem, no seu nível. Na primeira luta com cada um você entra com a vida cheia. Perder não custa ouro. O prêmio é o truque do vencido.', entries: C.ORDER.map(id => { const M = C.CAST[id], it = D.item(M.prize); return { icon: it.icon, name: M.name, tags: [['sparkle', R0[M.rule].name]], text: `${R0[M.rule].desc()} Prêmio, ${it.name}: ${R0[it.rule].desc()}` }; }) },
      { title: 'MARLENIOLTZ I', intro: 'O líder do Coliseu só desce para quem venceu os quatro. Ele não segura arma nenhuma: a mente dele puxa as armas dos outros, e elas flutuam pela arena.', entries: L.ORDER.map(id => { const b = D.blades[id]; return { icon: b.icon, name: b.name, tags: [['guard', b.how]], text: b.tell + '.' }; }).concat([
        { icon: 'eye', name: 'Concentração', text: `A barra dele que não é vida. Acertar um golpe tira ${L.HIT}, responder certo a uma arma tira ${L.ANSWER}, e atordoar tira tudo. No zero as armas caem e ele fica ${L.BROKEN} turnos de joelhos, levando ${Math.round(L.BARE * 100)}% a mais de dano.` },
        { icon: 'retreat', name: 'Arma no chão', text: `Passe por cima de uma arma caída e ela volta para o dono, na arquibancada: fica fora da luta por ${L.OUT} rodadas.` },
        { icon: 'shield', name: 'Escudo do II', text: `Voa na frente dele e corta um golpe pela metade. Depois disso leva ${L.SHIELD_CD} rodadas para voltar.` },
        { icon: 'skull', name: 'Voltou da morte', text: 'Ele já morreu uma vez, e se orgulha disso. Não guarde a espada cedo demais.' },
        { icon: 'charm', name: `Prêmio, ${D.item(C.CAST.ltz.prize).name}`, text: R0.mente.desc() }]) }];
  };
})(typeof window !== 'undefined' ? window : globalThis);
