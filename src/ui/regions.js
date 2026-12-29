/* Subregiões — as janelas de cada lugar (as regras moram em src/game/regions.js, regionverbs.js e sublineages.js; a cena em
 * src/scenes/region.js). Aqui só se mostra: o que custa, o que acontece e por que não dá, ANTES de apertar. Cada lugar abre no
 * material dele (css/themes.css): osso e musgo na Necrópole, laca e ouro na Vila das Máscaras, lona na Feira, gelo no Posto...
 * Os minijogos (pechincha, roubo) são curtos e explicam a regra na própria tela. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, Run = () => AoB.Run;
  const THEME = { mascaras: 'mask', recife: 'sea', feira: 'camp', necropole: 'necro', uivos: 'grove', cogumelos: 'grove', gelo: 'snow', mosteiro: 'monk', desterrados: 'beco', sol: 'sun' };
  const coin = n => UI.chip('coin', AoB.fmt(n), 'chip--gold');
  const save = () => { Run().save(); AoB.bus.emit('gold-changed'); };
  const prose = t => el('p', { class: 'prose' }, t);
  const tip = (icon, text) => el('div', { class: 'res__tip' }, el('span', { html: I().svg(icon, 20) }), el('div', null, text));
  function open(ctx, o) { if (UI.bannerOff) UI.bannerOff(); return ctx.after(UI.open(Object.assign({ theme: THEME[ctx.id], width: '30rem' }, o))); }
  function matRow(m, n) { const M = D.mats[m]; return el('div', { class: 'item rar rar--rare', style: { '--rc': M.color } }, el('span', { class: 'item__ico', html: I().svg(M.icon, 24), style: { color: M.color } }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, n ? `${n} × ${M.name}` : M.name), el('div', { class: 'item__meta' }, M.desc))); }
  /** Calendário da Anciã na cabana: comprar (ouro + presas) ou, já na bolsa, girar a lua um dia para trás ou para a frente. */
  function calendarBox(ctx, reopen) {
    const { state } = ctx, h = state.hero, box = el('div', { class: 'stack', style: { gap: '.4rem', marginTop: '.3rem' } });
    if (!Game.toolN(h, 'calendario')) {
      const C = Game.ELDER_CAL, line = toolRow('calendario', { hero: h });
      line.append(UI.btn(`${AoB.fmt(C.price)} + ${Game.matLabel('presa', C.cost.presa)}`, { variant: 'primary', cls: 'btn--sm', icon: 'coin', disabled: h.gold < C.price || (h.mats.presa || 0) < C.cost.presa, why: h.gold < C.price ? 'Ouro insuficiente.' : `Falta ${Game.matLabel('presa', C.cost.presa - (h.mats.presa || 0))}.`, sfx: 'none', onClick: () => {
        const b = Game.buyCalendar(state); if (!b.ok) { AoB.Audio.play('ui_deny'); UI.toast(b.why, { icon: 'info', kind: 'warn' }); return; }
        AoB.Audio.play('coin_big', { vol: 0.5 }); AoB.Audio.play('page_turn', { vol: 0.6, delay: 0.15 }); save(); ctx.refresh(); if (AoB.Tips) AoB.Tips.first('tools');
        UI.toast('Calendário da Anciã — nas suas ferramentas (Inventário).', { icon: 'calendar' }); reopen(); } }));
      box.append(el('div', { class: 'item__name' }, '"Quer levar o ciclo com você?"'), line); return box;
    }
    const wk = Game.toolWeekly(state, 'calendario');
    box.append(el('div', { class: 'item__name' }, 'Calendário da Anciã'), tip('calendar', wk.ready ? 'Gire a lua um dia — para o mundo inteiro, por toda a semana que vem. Os lobos, o prateiro e a Fera seguem a lua nova.' : `A lua já andou esta semana. O calendário volta a girar no dia ${wk.next}.`));
    const turn = dir => { const r = Game.moonShiftTry(state, dir); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
      AoB.Audio.play('page_turn', { vol: 0.7 }); AoB.Audio.play('chimes', { vol: 0.35, delay: 0.25 }); save(); ctx.refresh(); AoB.bus.emit('world-changed');
      UI.banner(r.phase.name, dir > 0 ? 'A lua adiantou um dia' : 'A lua atrasou um dia', { kind: 'gold', ms: 2000 }); reopen(); };
    box.append(el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'center' } },
      UI.btn('Atrasar', { icon: 'retreat', tip: 'A lua volta um dia, para o mundo todo.', disabled: !wk.ready, why: 'Uma vez por semana.', onClick: () => turn(-1) }),
      UI.btn('Adiantar', { variant: 'primary', icon: 'advance', tip: 'A lua anda um dia, para o mundo todo.', disabled: !wk.ready, why: 'Uma vez por semana.', onClick: () => turn(1) })));
    return box;
  }
  /** Salão do Silêncio para quem já meditou: meditar (4 h) e o copista (Pergaminho do Abade, um por dia). */
  function hallWindow(ctx) {
    const { state } = ctx, rs = Game.regionState(state, 'mosteiro'), body = el('div', { class: 'stack' }); let h;
    const draw = () => {
      body.innerHTML = '';
      body.append(prose('Pedra fria, incenso, ninguém fala. No canto, um monge copia livros à luz de uma vela.'));
      body.append(tip('sleep', rs.did.med ? 'A mente já está quieta por hoje. Volte amanhã.' : 'Meditar: 4 horas sentado. Tira um nível de cansaço e ensina um pouco (uma vez por dia).'));
      const c = Game.copyScrollCheck(state), line = toolRow('pergaminho', { hero: state.hero, text: `${D.tools.pergaminho.desc} O copista escreve um por dia.` });
      line.append(UI.btn(AoB.fmt(c.price), { variant: 'primary', cls: 'btn--sm', icon: 'coin', disabled: !c.ok, why: c.why, sfx: 'none', onClick: () => {
        const r = Game.copyScroll(state); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
        AoB.Audio.play('coin', { vol: 0.6 }); AoB.Audio.play('page_turn', { vol: 0.7, delay: 0.1 }); save(); ctx.refresh(); if (AoB.Tips) AoB.Tips.first('tools');
        UI.toast(`Pergaminho do Abade (${r.n}/${D.tools.pergaminho.max}) — use no Mestre de Estilos, na árvore do estilo.`, { icon: 'scroll' }); draw(); } }));
      body.append(el('div', { class: 'item__name', style: { marginTop: '.2rem' } }, 'O copista'), line);
    };
    draw();
    h = open(ctx, { id: 'rg-hall', title: 'Salão do Silêncio', icon: 'sleep', body, footer: [
      UI.btn('Sair', { variant: 'ghost', onClick: () => h.close() }),
      UI.btn('Meditar', { variant: 'primary', icon: 'sleep', disabled: !!rs.did.med, why: 'Uma vez por dia.', onClick: () => { h.close(); KIND.meditate(ctx, null, { sit: true }); } })] });
  }
  /** Ferramenta (src/game/regiontools.js): ícone, nome, o que faz e quantas estão na bolsa. */
  function toolRow(id, o = {}) {
    const T = D.tools[id], n = Game.toolN(o.hero || {}, id);
    return el('div', { class: 'item rar rar--rare tool-row', style: { '--rc': T.color } }, el('span', { class: 'item__ico', html: I().svg(T.icon, 24), style: { color: T.color } }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, T.name, ' ', UI.chip('gear', 'Ferramenta', 'is-dim', 'Funciona sozinha, sem ocupar espaço do corpo.'), n ? ' ' : '', n ? UI.chip('bag', T.max > 1 ? `${n}/${T.max}` : 'Na bolsa', 'chip--gold') : ''),
        el('div', { class: 'item__meta' }, o.text || T.desc)));
  }
  function rewardChips(p) {
    const bits = [];
    if (p.gold) bits.push(UI.chip('coin', '+' + AoB.fmt(p.gold), 'chip--gold')); if (p.xp) bits.push(UI.chip('star', `+${p.xp} XP`));
    for (const it of p.items || []) bits.push(UI.chip(D.consumables[it] ? 'potion' : 'bag', D.item(it).name));
    if (p.mat) bits.push(UI.chip(D.mats[p.mat].icon, `+${p.n || 1} ${D.mats[p.mat].name}`));
    return el('div', { class: 'row enc-paid', style: { gap: '.35rem', flexWrap: 'wrap' } }, ...bits);
  }
  function levelNote(levels) { if (levels && levels.length) { AoB.Audio.play('levelup', { vol: 0.7, delay: 0.2 }); return prose(`Nível ${Run().state.hero.level}! Pontos para distribuir na Ficha.`); } return null; }

  // ---------- página do guia (lida das tabelas: muda junto com o conteúdo) ----------
  AoB.guidePage({ id: 'subregioes', label: 'Subregiões', icon: 'flag', order: 61.6, build() {
    const sides = id => { const Rg = D.regions[id]; if (Rg.side !== 'city') return Rg.at < Game.ROAD.CROSS ? 'Terra do Meio, antes da placa' : 'Terra do Meio, depois da placa (só com destino)';
      const c = D.cityOrder.find(k => D.cityBiome[k] === Rg.land); return c ? `Perto de ${D.cities[c].name}` : D.biomes[Rg.land].name; };
    return [
      { title: 'Lugares com regra própria', intro: 'Na beira da estrada, um portão pequeno com placa leva a uma subregião: um lugar que se anda como a praça, com gente própria, uma regra que muda o jeito de jogar e uma loja que não existe em outro canto (as peças com a marca do lugar não aparecem em nenhuma outra loja). Entrar não gasta hora; andar lá dentro gasta, como na estrada. Perder uma luta lá dentro joga você de volta na estrada.',
        entries: D.regionOrder.map(id => { const Rg = D.regions[id]; return { icon: Rg.icon, name: Rg.name, tags: [['pin', sides(id)], ['star', `Nível ${Rg.lv}`]], text: `${Rg.rule.name}: ${Rg.rule.text}` }; }) },
      { title: 'Vertentes (sublinhagens)', intro: `Quem já carrega uma linhagem pode despertar UMA vertente dela, a partir do nível ${Game.SUB_LEVEL}. O rito é numa subregião, numa hora certa, e pede material; o guardião luta com virada na metade da vida. A vertente traz um dom, um preço e nós próprios: a maioria tem três na rede da linhagem (2 pontos de presente); o Morto-Vivo tem uma árvore inteira, paga com Pontos de Cova (guia Linhagens). Renunciar à linhagem leva a vertente junto.`,
        entries: D.subOrder.map(id => { const S = D.subs[id]; return { icon: S.icon, name: S.name, tags: [['crown', S.from.map(l => D.lineages[l].name).join(' ou ')], ['pin', D.regions[S.region].name]], text: `${S.gift.name}: ${S.gift.text} Preço: ${S.flaw} Rito: ${S.rite.when}` }; }) },
      { title: 'Procurado', intro: 'Roubar das bancas da Vila dos Desterrados e ser pego põe uma estrela no mural (até 3). Cada estrela manda um caçador de recompensa atrás de você em cada viagem: ele salta da beira da estrada e golpeia primeiro. Vencer tira uma estrela; perder custa 20% do ouro e limpa o nome. O escrivão do mural limpa tudo por ouro. Na Vila das Máscaras, o cartaz não vale (ninguém mostra o rosto).' },
    ];
  } });

  const U = AoB.RegionUI = {};
  U.themeOf = id => THEME[id];
  /** Usar um lugar da subregião (a cena já parou o herói de frente para ele). */
  U.use = function (ctx, p) {
    const fn = KIND[p.kind]; if (fn) fn(ctx, p);
  };

  /** Desafio de dia no Altar do Sol (só com o pedido aceito: Game.sunDuel). Perder não custa nada e o peregrino continua lá. */
  U.sunDuel = async function (ctx, f) {
    if (UI.bannerOff) UI.bannerOff();     // o letreiro da entrada passava por cima da janela
    const ok = await UI.confirm({ theme: THEME.sol, title: 'Duelo sob o sol', icon: 'sun', yes: 'Lutar', no: 'Ainda não', extra: AoB.Panels.foeRead(f), text: `${f.name}, nível ${f.level}, aceita lutar na areia. Vencer conta para o pedido do Altar.` });
    if (ok && AoB.Engine.sceneId === 'region') ctx.fight(f, { stay: true });
  };

  const KIND = {
    // ---------- Vila das Máscaras ----------
    masks(ctx) {
      const { state } = ctx, body = el('div', { class: 'stack' });
      const redraw = () => {
        body.innerHTML = ''; const cur = Game.maskOf(state), worn = Game.masksWorn(state);
        body.append(prose('Na vila ninguém mostra o rosto. Cada máscara abre uma porta diferente — e a vila trata você pela que está no seu rosto.'));
        for (const m of Object.values(D.masks)) {
          const on = cur === m.id;
          body.append(el('div', { class: `card row${on ? ' is-on' : ''}`, style: { gap: '.7rem', alignItems: 'center' } },
            el('span', { class: 'item__ico', html: I().svg(m.icon, 26), style: { color: m.color } }),
            el('div', { class: 'grow' }, el('div', { class: 'item__name' }, m.name, worn.includes(m.id) ? el('small', { class: 'faint' }, ' · já vestida') : null), el('div', { class: 'item__meta' }, m.text)),
            UI.btn(on ? 'Tirar' : 'Vestir', { variant: on ? 'ghost' : 'primary', cls: 'btn--sm', onClick: () => { Game.maskSet(state, on ? null : m.id); AoB.Audio.play('equip', { vol: 0.6 }); ctx.setLook(); save(); ctx.refresh(); redraw(); } })));
        }
        if (state.hero.lineage === 'sombras' && !state.hero.sub) body.append(tip('mask', `Quem carrega as Sombras e veste as três, em dias diferentes, pode pedir o rito do Sem-Rosto no palco (${worn.length}/3).`));
      };
      redraw(); open(ctx, { id: 'rg-masks', title: 'Varal de Máscaras', icon: 'mask', body, footer: [UI.btn('Pronto', { variant: 'primary', icon: 'check', onClick: function () { UI.top().close(); } })] });
    },
    oracle(ctx) {
      const { state } = ctx;
      if (Game.maskOf(state) !== 'corvo') { AoB.Audio.play('ui_deny'); ctx.say('"Só falo com Corvos." A cortina fecha antes de eu chegar perto.'); return; }
      const body = el('div', { class: 'stack' }, prose('O Adivinho segura uma bola de vidro com as duas mãos. O que ele vê, ele conta para quem tem cara de pássaro.'));
      for (const l of Game.oracle(state)) body.append(tip(l.icon, l.text));
      AoB.Audio.play('star', { vol: 0.4 });
      open(ctx, { id: 'rg-oracle', title: 'Tenda do Adivinho', icon: 'eye', body, footer: [UI.btn('Obrigado', { variant: 'primary', onClick: () => UI.top().close() })] });
    },
    async stage(ctx) {
      const { state } = ctx, S = D.subs.mascara;
      // o rito do Sem-Rosto também acontece no palco (é o lugar dele)
      if (state.hero.lineage === 'sombras' && !state.hero.sub && Game.masksWorn(state).length >= 3) { riteCard(ctx, 'mascara'); return; }
      if (Game.maskOf(state) !== 'touro') { AoB.Audio.play('ui_deny'); ctx.say('Os Touros só desafiam quem usa a mesma máscara.'); return; }
      const f = Game.stageFoe(state);
      if (!f) { ctx.say(`Três duelos hoje já. O palco descansa até amanhã.`); return; }
      const n = (Game.regionState(state, 'mascaras').did.stage || 0) + 1;
      if (UI.bannerOff) UI.bannerOff();
      const ok = await UI.confirm({ theme: THEME[ctx.id], title: 'Palco dos Mascarados', icon: 'mask', yes: 'Subir', no: 'Ainda não', extra: AoB.Panels.foeRead(f), text: `Duelo ${n} de ${Game.STAGE.PER_DAY} hoje: ${f.name}, nível ${f.level}. Cair aqui não custa ouro — só orgulho.${S ? '' : ''}` });
      if (ok && AoB.Engine.sceneId === 'region') ctx.fight(f, { stay: true });
    },
    // ---------- Recife dos Piratas ----------
    tidecave(ctx) {
      const { state } = ctx, td = Game.tide(state);
      if (!td.low) { AoB.Audio.play('ui_deny'); ctx.say(`A boca da gruta está debaixo d'água. Maré baixa ${td.tomorrow ? 'amanhã ' : ''}às ${td.next}h.`); return; }
      const p = Game.tideChest(state);
      if (!p) { ctx.say('A gruta já foi revirada hoje. O mar traz coisa nova amanhã.'); return; }
      save(); ctx.refresh(); AoB.Audio.play('chest_open', { vol: 0.7 }); AoB.Audio.play('coin_big', { vol: 0.5, delay: 0.4 });
      open(ctx, { id: 'rg-tide', title: 'Gruta da Maré', icon: 'bag', body: el('div', { class: 'stack' }, prose('Entre as pedras molhadas, um baú que o mar deixou. A água volta daqui a pouco.'), rewardChips(p), levelNote(p.levels)),
        footer: [UI.btn('Guardar', { variant: 'primary', icon: 'check', onClick: () => UI.top().close() })] });
    },
    wager(ctx) {
      const { state } = ctx, rs = Game.regionState(state, 'recife'), body = el('div', { class: 'stack' });
      let pickN = 0, pickK = 0;
      const redraw = () => {
        body.innerHTML = ''; const left = Game.WAGER.PER_DAY - (rs.did.wagers || 0);
        body.append(prose('Os capitães apostam em quem luta. Você aposta em você: a aposta fica na mesa, e vencer paga a aposta de volta e mais as odds. Perder não custa ouro além da aposta.'));
        if (left <= 0) { body.append(tip('coin', 'Os capitães já apostaram demais hoje. Volte amanhã.')); return; }
        const caps = [0, 1, 2].map(n => { const f = Game.wagerFoe(state, n), odds = Game.wagerOdds(state, n);
          return el('button', { type: 'button', class: `card row wager${pickN === n ? ' is-on' : ''}`, style: { gap: '.6rem', alignItems: 'center', textAlign: 'left' }, onclick: () => { pickN = n; AoB.Audio.play('ui_tick'); redraw(); } },
            el('span', { class: 'item__ico', html: I().svg('skull', 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, f.name), el('div', { class: 'item__meta' }, `Nível ${f.level} · ${D.weaponClasses && D.weaponClasses[f.weapon.split('_')[1]] ? D.weaponClasses[f.weapon.split('_')[1]].name : ''}`), AoB.Panels.foeRead(f)),
            el('b', { class: 'wager__odds' }, `${odds}×`)); });
        body.append(el('div', { class: 'stack', style: { gap: '.4rem' } }, ...caps));
        const stakes = Game.WAGER.STAKES.map((f, k) => { const amt = Math.min(Game.WAGER.CAP(state.hero.level), Math.floor(state.hero.gold * f));
          return UI.btn(`${Math.round(f * 100)}% · ${AoB.fmt(amt)}`, { variant: pickK === k ? 'primary' : 'ghost', cls: 'btn--sm', onClick: () => { pickK = k; redraw(); } }); });
        body.append(el('div', { class: 'row', style: { gap: '.4rem', flexWrap: 'wrap' } }, el('span', { class: 'faint' }, 'Aposta:'), ...stakes));
        const amt = Math.min(Game.WAGER.CAP(state.hero.level), Math.floor(state.hero.gold * Game.WAGER.STAKES[pickK])), odds = Game.wagerOdds(state, pickN);
        body.append(tip('coin', `Vencendo: +${AoB.fmt(Math.round(amt * (1 + odds)))} de volta (${left} aposta${left > 1 ? 's' : ''} hoje).`));
      };
      redraw();
      const go = UI.btn('Apostar e lutar', { variant: 'primary', icon: 'sword', onClick: () => {
        const r = Game.wagerStake(state, pickN, pickK); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
        AoB.Audio.play('coin', { vol: 0.6 }); save(); UI.top().close(); ctx.fight(Game.wagerFoe(state, pickN), { stay: true });
      } });
      open(ctx, { id: 'rg-wager', title: 'Mesa dos Capitães', icon: 'coin', body, footer: [go, UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() })] });
    },
    // ---------- lojas (todas as subregiões) ----------
    shop(ctx, p) { shop(ctx, p.shop, p); },
    // ---------- Feira da Encruzilhada ----------
    stall(ctx, p) { stall(ctx, p.slot); },
    // ---------- Necrópole ----------
    grave(ctx, p) {
      const r = Game.digGrave(ctx.state, p.slot);
      if (!r.ok) { AoB.Audio.play('ui_deny'); ctx.say(r.why); return; }
      AoB.Audio.play('step_dirt', { vol: 0.6 }); AoB.Audio.play('rubble', { vol: 0.4, delay: 0.3, rate: 1.2 });
      save(); ctx.refresh(); AoB.bus.emit('world-changed');
      ctx.say(`Uma hora de pá. No fundo, um punhado de Terra de Cova (${r.n} na bolsa).`);
    },
    rite(ctx, p) { riteCard(ctx, p.sub); },
    king(ctx) { kingCard(ctx); },
    // ---------- Aldeia dos Uivos ----------
    elder(ctx) {
      const { state } = ctx, d = Game.moonDay(state, state.world.day), now = Game.moonNow(state), body = el('div', { class: 'stack' });   // d: o dia da lua (o Calendário a move)
      if (Game.cqVerb) { Game.cqVerb(state, 'elder'); Run().save(); }          // pedidos (src/game/cityquests.js): "ouça a Anciã" é só a tela
      body.append(prose(`"${now.name} esta noite. Conte comigo, forasteiro." A anciã desenha o ciclo na terra com um graveto.`));
      const row = el('div', { class: 'row moon-row', style: { gap: '.35rem', justifyContent: 'center' } });
      for (let k = 0; k < Game.MOON_LEN; k++) { const ph = Game.moonPhase(d + k); row.append(el('div', { class: `moon-pip moon-pip--${ph.n}${k === 0 ? ' is-today' : ''}`, 'data-tip': `${k === 0 ? 'Hoje' : `Em ${k} dia${k > 1 ? 's' : ''}`}: ${ph.name}` }, el('i'), el('small', null, k === 0 ? 'hoje' : '+' + k))); }
      body.append(row);
      const full = Game.daysToMoon(d, 'cheia'), nova = Game.daysToMoon(d, 'nova');
      body.append(tip('moon', full ? `Lua cheia em ${full} dia${full > 1 ? 's' : ''}. Nessa noite, os aldeões viram lobos e atacam qualquer um que não seja da matilha.` : 'Lua cheia HOJE. Depois das 20h, ninguém aqui é gente.'));
      body.append(tip('ring', nova ? `Lua nova em ${nova} dia${nova > 1 ? 's' : ''}: o prateiro abre a carroça.` : 'Lua nova hoje: o prateiro está na aldeia.'));
      if (state.hero.lineage === 'natureza' && !state.hero.sub) body.append(tip('paw', `Quem carrega a Natureza pode uivar no Círculo da Lua na noite de lua cheia — com ${Game.matLabel('presa', 2)} na mão.`));
      body.append(calendarBox(ctx, () => { UI.top().close(); KIND.elder(ctx); }));
      open(ctx, { id: 'rg-elder', title: 'Cabana da Anciã', icon: 'moon', body, footer: [UI.btn('Obrigado', { variant: 'primary', onClick: () => UI.top().close() })] });
    },
    // ---------- Vale dos Cogumelos ----------
    shroom(ctx, p) {
      const { state } = ctx, rs = Game.regionState(state, 'cogumelos');
      if ((rs.did.ate || []).includes(p.slot)) { ctx.say('Essa mancha já foi colhida hoje.'); return; }
      const s = Game.shrooms(state)[p.slot], known = Game.shroomKnown(state, s.color), M = D.mats['cog_' + s.color]; let h;
      const prop = { rubro: 'Força', anil: 'Vento', ouro: 'Pedra', violeta: 'Tontura', musgo: 'Fraqueza', osso: 'Podridão' }[s.color];
      const art = AoB.Render.Potions && AoB.Render.Potions.url(M.id, 80);   // o mesmo desenho do ingrediente na Destilaria
      const body = el('div', { class: 'stack' },
        el('div', { class: 'rg-shroom' }, art ? el('img', { src: art, alt: '', draggable: 'false' }) : null,
          prose(known ? `Comido hoje, o ${s.name.toLowerCase()} faz isto: ${D.fx[s.fx].text}` : `Ninguém sabe o que o ${s.name.toLowerCase()} faz hoje se for comido — cada dia as cores mudam de efeito. Vale na próxima luta. (A fada conta, por uma Seiva.)`)),
        tip('potion', `Colhido, é sempre ${prop}: serve de ingrediente na Destilaria do Vale. Você tem ${state.hero.mats[M.id] || 0}.`));
      const eat = () => {
        h.close(); if (AoB.Engine.sceneId !== 'region') return;
        const r = Game.eatShroom(state, p.slot); if (!r.ok) { ctx.say(r.why); return; }
        AoB.Audio.play('pickup', { vol: 0.5 }); AoB.Audio.play(r.fx.good ? 'buff' : 'debuff', { vol: 0.5, delay: 0.3 });
        save(); ctx.refresh(); ctx.say(`${r.fx.good ? 'Hm! ' : 'Argh... '}${r.fx.name}: ${r.fx.text}`);
      };
      const pick = () => {
        h.close(); if (AoB.Engine.sceneId !== 'region') return;
        const r = Game.harvestShroom(state, p.slot); if (!r.ok) { ctx.say(r.why); return; }
        AoB.Audio.play('step_grass', { vol: 0.6 }); AoB.Audio.play('pickup', { vol: 0.6, delay: 0.12 });
        save(); ctx.refresh(); UI.toast(`+1 ${D.mats[r.mat].name} (você tem ${state.hero.mats[r.mat]}).`, { icon: 'shroom' });
      };
      // comer ou colher: a mancha só dá uma coisa por dia
      h = open(ctx, { id: 'rg-shroom', title: `Cogumelo ${s.name}`, icon: 'shroom', width: '31rem', body, footer: [
        UI.btn('Deixar', { variant: 'ghost', sfx: 'back', onClick: () => h.close() }),
        UI.btn('Colher', { variant: 'quiet', icon: 'bag', sfx: 'none', onClick: pick }),
        UI.btn('Comer', { variant: 'primary', icon: 'shroom', sfx: 'none', onClick: eat })] });
    },
    still(ctx) { AoB.AlchemyUI.open(ctx); },
    fairy(ctx) {
      const { state } = ctx, r = Game.fairyTrade(state), hasHg = Game.toolN(state.hero, 'ampulheta') > 0;
      // sem a troca de hoje e com a ampulheta já na bolsa, não há o que fazer no anel: só a frase
      if (!r.ok && hasHg) { AoB.Audio.play('ui_deny'); ctx.say(r.why); return; }
      const body = el('div', { class: 'stack' });
      if (r.ok) {
        AoB.Audio.play('star', { vol: 0.5 }); AoB.Audio.play('reveal_uncommon', { vol: 0.4, delay: 0.2 }); save(); ctx.refresh();
        body.append(prose('Uma luzinha bebe a Seiva de uma vez e devolve dois Pós de Fada. Antes de sumir, ela canta o que cada cor faz hoje:'), matRow('po_fada', 2));
        const seen = new Set(); for (const s of Game.shrooms(state)) { if (seen.has(s.color)) continue; seen.add(s.color); body.append(tip('shroom', `${s.name}: ${D.fx[s.fx].text}`)); }
      } else body.append(prose(`As luzinhas giram sem descer. (${r.why})`));
      // a Ampulheta de Esporos (src/game/regiontools.js): a fada troca por Pó de Fada — o próprio pó que ela dá
      if (!hasHg) {
        const C = Game.FAIRY_HOURGLASS, line = toolRow('ampulheta', { hero: state.hero, text: `${D.tools.ampulheta.desc} A fada troca por ${Game.matLabel('po_fada', C.cost.po_fada)} (você tem ${state.hero.mats.po_fada || 0}).` });
        line.append(UI.btn(Object.keys(C.cost).map(m => Game.matLabel(m, C.cost[m])).join(' + '), { variant: 'primary', cls: 'btn--sm', icon: 'swap', disabled: (state.hero.mats.po_fada || 0) < C.cost.po_fada, why: 'Pó de Fada insuficiente: a fada dá 2 por Seiva Ancestral, uma vez por dia.', sfx: 'none', onClick: () => {
          const b = Game.buyHourglass(state); if (!b.ok) { AoB.Audio.play('ui_deny'); UI.toast(b.why, { icon: 'info', kind: 'warn' }); return; }
          AoB.Audio.play('hourglass', { vol: 0.6 }); AoB.Audio.play('reveal_rare', { vol: 0.5, delay: 0.2 }); save(); ctx.refresh(); if (AoB.Tips) AoB.Tips.first('tools');
          UI.toast('Ampulheta de Esporos — nas suas ferramentas (Inventário).', { icon: 'hourglass' }); UI.top().close(); } }));
        body.append(el('div', { class: 'item__name', style: { marginTop: '.3rem' } }, 'A fada também guarda uma coisa'), line);
      }
      open(ctx, { id: 'rg-fairy', title: 'Anel das Fadas', icon: 'sparkle', body, footer: [UI.btn('Obrigado', { variant: 'primary', onClick: () => UI.top().close() })] });
    },
    // ---------- Posto do Gelo ----------
    brazier(ctx, p) { const m = ctx.meter(); if (m) m.v = Game.COLD.MAX; AoB.Audio.play('fire', { vol: 0.5 }); ctx.say('Mãos no fogo. O calor volta inteiro.', );
      if (Game.cqVerb) { Game.cqVerb(ctx.state, 'brazier', { at: p && p.id }); Run().save(); } },     // "3 braseiros diferentes" conta pelo id do braseiro
    icechest(ctx) {
      const { state } = ctx, m = ctx.meter(), r = Game.iceChest(state, m ? m.v : 0);
      if (!r.ok) { AoB.Audio.play('ui_deny'); ctx.say(r.why); return; }
      if (m) m.v = Math.max(0, m.v - r.cost);
      AoB.Audio.play('ice', { vol: 0.6 }); AoB.Audio.play('chest_open', { vol: 0.6, delay: 0.3 }); save(); ctx.refresh();
      open(ctx, { id: 'rg-ice', title: 'Baú no Gelo', icon: 'bag', body: el('div', { class: 'stack' }, prose(`O gelo racha com o calor das mãos (−${r.cost}% de calor). Lá dentro, o que algum viajante não voltou para buscar.`), rewardChips({ gold: r.gold, mat: r.mat, n: r.n })),
        footer: [UI.btn('Guardar', { variant: 'primary', icon: 'check', onClick: () => UI.top().close() })] });
    },
    // ---------- Mosteiro ----------
    bell(ctx) {
      const r = Game.ringBell(ctx.state);
      if (!r.ok) { AoB.Audio.play('ui_deny'); ctx.say(r.why); return; }
      // o sino de verdade (antes era um tambor grave no lugar): a badalada perto, com eco, e o brilho da bênção por cima
      AoB.Audio.play('bell_toll', { vol: 0.75, wet: 0.35, jitter: 0.01 }); AoB.Audio.play('star', { vol: 0.45, rate: 0.5, delay: 0.25 }); save(); ctx.refresh();
      UI.banner('Bênção do Sino', 'As próximas 2 lutas começam com Santuário', { kind: 'gold', ms: 2200 });
    },
    async meditate(ctx, p, o = {}) {
      const { state } = ctx, rs = Game.regionState(state, 'mosteiro');
      const k = Game.regionKeep(state, 'mosteiro').med || 0;
      // quem já meditou aqui alguma vez conhece o copista: o salão abre uma janela com as duas coisas (meditar e o Pergaminho do Abade)
      if (k > 0 && !o.sit) { hallWindow(ctx); return; }
      if (rs.did.med) { ctx.say('A mente já está quieta por hoje. Volte amanhã.'); return; }
      const ok = await UI.confirm({ theme: THEME[ctx.id], title: 'Salão do Silêncio', icon: 'sleep', yes: 'Meditar', no: 'Agora não', text: `Quatro horas sentado no chão de pedra. Tira um nível de cansaço e ensina um pouco (uma vez por dia).${state.hero.lineage === 'luz' && !state.hero.sub ? ` Quem carrega a Vigília e medita em 3 dias diferentes pode fazer o juramento (${k}/3).` : ''}` });
      if (!ok || AoB.Engine.sceneId !== 'region') return;
      let r; await AoB.Engine.fade(0.9, () => { r = Game.meditate(state); });
      if (!r || !r.ok) { ctx.say(r ? r.why : '—'); return; }
      save(); ctx.refresh(); AoB.bus.emit('world-changed'); AoB.Audio.play('heal', { vol: 0.5 });
      UI.banner('Mente quieta', `+${r.xp} XP${r.fatigue ? ' · −1 cansaço' : ''}`, { kind: 'gold', ms: 2000 });
      if (r.levels && r.levels.length) g.setTimeout(() => { AoB.Audio.play('levelup', { vol: 0.7 }); UI.banner(`Nível ${state.hero.level}`, 'Pontos para distribuir na Ficha', { kind: 'gold', ms: 1800 }); }, 2100);
      if (k === 0) g.setTimeout(() => UI.toast('No canto do salão, um monge copista ergue os olhos: agora ele escreve para você.', { icon: 'scroll', ms: 4200 }), r.levels && r.levels.length ? 4200 : 2300);
    },
    // ---------- Vila dos Desterrados ----------
    steal(ctx, p) { steal(ctx, p.slot); },
    bounty(ctx) {
      const { state } = ctx, body = el('div', { class: 'stack' });
      const redraw = () => {
        body.innerHTML = ''; const b = state.hero.bounty || 0, price = Game.bountyPrice(state);
        body.append(prose('Cartazes pregados uns por cima dos outros. Rostos mal desenhados, valores riscados e reescritos.'));
        body.append(el('div', { class: 'bounty-stars', 'aria-label': `${b} de 3 estrelas` }, ...[0, 1, 2].map(i => el('span', { class: i < b ? 'is-on' : '', html: I().svg('star', 26) }))));
        if (!b) body.append(tip('check', 'Seu rosto não está no mural. Roubar das bancas e ser pego coloca: cada estrela manda um caçador de recompensa atrás de você em cada viagem.'));
        else { body.append(tip('sword', `Cada estrela é um caçador por viagem: ele salta da beira da estrada e golpeia primeiro. Vencer tira uma estrela; perder custa 20% do ouro e limpa o nome.`)); body.append(tip('coin', `Ou pague o escrivão: ${AoB.fmt(price)} de ouro limpam tudo.`)); }
      };
      redraw();
      const pay = UI.btn('Limpar o nome', { variant: 'primary', icon: 'coin', disabled: !(state.hero.bounty || 0), onClick: () => { const r = Game.payBounty(state); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; } AoB.Audio.play('coin_big', { vol: 0.6 }); save(); ctx.refresh(); redraw(); pay.setAttribute('aria-disabled', 'true'); } });
      open(ctx, { id: 'rg-bounty', title: 'Mural dos Procurados', icon: 'scroll', body, footer: [pay, UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() })] });
    },
    // ---------- Altar do Sol Vermelho ----------
    well(ctx) {
      const r = Game.drinkWell(ctx.state);
      if (!r.ok) { AoB.Audio.play('ui_deny'); ctx.say(r.why); return; }
      const m = ctx.meter(); if (m) m.v = 0; AoB.Audio.play('potion', { vol: 0.5 }); save(); ctx.refresh();
      ctx.say(`Água fria por ${r.price} de ouro. O calor some de uma vez.`);
    },
  };

  // ---------- loja de subregião (com quem pode comprar e quando abre) ----------
  function shop(ctx, shopId, p) {
    const { state } = ctx, body = el('div', { class: 'stack' });
    let h;
    const redraw = () => {
      body.innerHTML = ''; const v = Game.regionShop(state, shopId), S = v.S;
      body.append(el('div', { class: 'row', style: { gap: '.6rem', alignItems: 'center' } }, el('span', { class: 'item__ico', html: I().svg(S.icon, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, S.keeper), el('div', { class: 'item__meta' }, v.open ? `"${S.hello}"` : `"${v.why}"`)), coin(state.hero.gold)));
      if (v.gated) body.append(tip('skull', 'Só quem carrega a vertente Morto-Vivo compra aqui. O rito é no Trono da Rainha da Cova, no fundo da Necrópole (de noite, com 3 Terras de Cova).'));
      if (v.gated && v.rows.some(r => r.tool === 'mortalha')) body.append(tip('shroud', 'Mortalha, porém, ele passa pela grade para qualquer um: "Os vivos também morrem. Melhor ir se acostumando."'));
      // Receptador: esfria a mercadoria quente (src/game/regiontools.js) — pouco depois, ela já não tem dono para ninguém
      if (shopId === 'receptador') { const hot = Game.hotList(state);
        if (hot.length) { body.append(el('div', { class: 'item__name', style: { marginTop: '.3rem' } }, 'Esfriar mercadoria quente'));
          for (const x of hot) { const it2 = D.item(x.id), line = AoB.Panels.itemRow(x.id, {}), left = x.d - state.world.day + 1, price = Game.coolPrice(x.id);
            line.querySelector('.item__meta') && line.querySelector('.item__meta').prepend(UI.chip('flame', `quente: ${left} dia${left > 1 ? 's' : ''}`, 'chip--danger'), ' ');
            line.append(UI.btn(AoB.fmt(price), { variant: 'primary', cls: 'btn--sm', icon: 'snow', tip: 'Zé lixa a marca, troca o cabo e some com a história.', disabled: state.hero.gold < price, why: 'Ouro insuficiente.', sfx: 'none', onClick: () => {
              const r = Game.coolItem(state, x.id); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
              AoB.Audio.play('forge', { vol: 0.45 }); AoB.Audio.play('coin', { delay: 0.1 }); UI.toast(`${it2.name} esfriou: ninguém mais reconhece.`, { icon: 'snow' }); save(); ctx.refresh(); redraw(); } }));
            body.append(line); } }
        else body.append(tip('flame', `Mercadoria quente: o que sai das bancas daqui fica ${Game.HOT.DAYS} dias "quente". Vender numa cidade chama a guarda; com estrela no mural, o portão revista. Zé esfria por ${Math.round(Game.HOT.COOL * 100)}% do preço.`)); }
      for (const row of v.rows) {
        const it = row.id ? D.item(row.id) : null;
        const line = it ? AoB.Panels.itemRow(row.id, { compare: it.slot !== 'consumable' }) : row.tool ? toolRow(row.tool, { hero: state.hero }) : matRow(row.mat);
        const label = row.cost ? Object.keys(row.cost).map(m => Game.matLabel(m, row.cost[m])).join(' + ') : AoB.fmt(row.price);
        line.append(UI.btn(label, { variant: 'primary', cls: 'btn--sm', icon: row.cost ? 'swap' : 'coin', disabled: !row.can, why: row.why, sfx: 'none', onClick: () => {
          const r = Game.regionBuy(state, shopId, row.key); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; }
          AoB.Audio.play('buy'); AoB.Audio.play('coin', { delay: 0.05 }); if (it && (it.rarity === 'rare' || it.rarity === 'epic' || it.rarity === 'legend')) AoB.Audio.play('reveal_rare', { delay: 0.1 });
          if (row.tool) { AoB.Audio.play('reveal_uncommon', { delay: 0.12, vol: 0.6 }); if (AoB.Tips) AoB.Tips.first('tools'); }
          UI.toast(`${row.name} — ${row.tool ? 'nas suas ferramentas (Inventário)' : it && it.slot !== 'consumable' ? 'está na sua bolsa' : 'comprado'}.`, { icon: row.tool ? D.tools[row.tool].icon : 'check' }); save(); ctx.refresh(); redraw();
        } }));
        body.append(line);
      }
      if (v.rows.some(r => r.id && D.item(r.id).excl)) body.append(el('p', { class: 'faint', style: { fontSize: '.85rem' } }, 'Peças com a marca deste lugar não aparecem em nenhuma outra loja do mundo.'));
    };
    redraw();
    h = open(ctx, { id: 'rg-shop', title: (p && p.name) || D.regionShops[shopId].name, icon: D.regionShops[shopId].icon, body, width: '34rem', footer: [UI.btn('Sair', { variant: 'ghost', onClick: () => h.close() })] });
    if (Game.regionShop(state, shopId).gated) AoB.Audio.play('ui_deny', { vol: 0.6, delay: 0.2 });
  }

  // ---------- banca da feira e a pechincha ----------
  function stall(ctx, slot) {
    const { state } = ctx, st = Game.feiraStalls(state)[slot]; if (!st) return;
    const body = el('div', { class: 'stack' });
    const redraw = () => {
      body.innerHTML = '';
      body.append(el('div', { class: 'row', style: { gap: '.6rem', alignItems: 'center' } }, el('span', { class: 'item__ico', html: I().svg(st.icon, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, st.keeper), el('div', { class: 'item__meta' }, `De ${D.biomes[st.land] ? D.biomes[st.land].name : 'longe'}. Amanhã a banca é outra.`)), coin(state.hero.gold)));
      for (const id of st.goods) {
        const H = Game.haggleStart(state, slot, id), it = D.item(id);
        const line = AoB.Panels.itemRow(id, { compare: it.slot !== 'consumable' });
        line.append(H.closed ? el('span', { class: 'faint', style: { fontSize: '.85rem' } }, H.banned ? 'Expulso até amanhã' : 'Fechado hoje') : UI.btn(`Placa ${AoB.fmt(H.list)}`, { variant: 'primary', cls: 'btn--sm', icon: 'coin', sfx: 'none', onClick: () => haggle(ctx, H, redraw) }));
        body.append(line);
      }
      const saved = Game.regionState(state, 'feira').did.saved || 0; if (saved) body.append(tip('coin', `Pechinchado hoje: ${AoB.fmt(saved)} de ouro a menos.`));
    };
    redraw();
    open(ctx, { id: 'rg-stall', title: st.name, icon: st.icon, body, width: '34rem', footer: [UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() })] });
  }
  function haggle(ctx, H, done) {
    const { state } = ctx, it = D.item(H.id), body = el('div', { class: 'stack' });
    let offer = Math.round(H.ask * 0.75), h;
    const mood = el('div', { class: 'haggle__mood' }), pips = el('div', { class: 'haggle__pips', 'aria-label': 'Paciência' }), out = el('div', { class: 'haggle__offer' });
    const slider = el('input', { type: 'range', min: String(Math.round(H.list * 0.4)), max: String(H.ask), value: String(offer), class: 'haggle__range', 'aria-label': 'Sua oferta' });
    const paint = (txt) => {
      pips.innerHTML = ''; for (let i = 0; i < 4; i++) pips.append(el('span', { class: i < H.patience ? 'is-on' : '' }));
      slider.max = String(H.ask); if (offer > H.ask) offer = H.ask; slider.value = String(offer);
      out.textContent = `Sua oferta: ${AoB.fmt(offer)} (${Math.round(offer / H.list * 100)}% da placa)`;
      if (txt) mood.textContent = txt;
      askBtn.querySelector('.btn__label').textContent = `Pagar ${AoB.fmt(H.ask)}`;
    };
    slider.addEventListener('input', () => { offer = +slider.value; paint(); AoB.Audio.play('ui_tick', { vol: 0.25 }); });
    const close = () => { if (h) h.close(); done(); };
    // Balança Viciada (src/game/regiontools.js): no balcão, uma faixa dourada no trilho marca onde o mínimo escondido está; cada oferta
    // com ela à vista pode ser percebida (a chance sobe a cada uso no dia) — pego, a banca fecha para você até amanhã
    const hasScale = Game.toolN(state.hero, 'balanca') > 0; let scaleOn = false; const band = el('div', { class: 'haggle__band', hidden: true });
    const scaleRead = el('div', { class: 'haggle__scale', hidden: true });   // o número do ponteiro, além da faixa (não só cor)
    const track = el('div', { class: 'haggle__track' }, slider, band);
    const placeBand = () => { const rd = Game.scaleRead(state, H), lo = +slider.min, hi = +slider.max, f = v => Math.max(0, Math.min(1, (v - lo) / Math.max(1, hi - lo))) * 100;
      band.style.left = f(rd.lo) + '%'; band.style.width = Math.max(1.5, f(rd.hi) - f(rd.lo)) + '%'; band.setAttribute('data-tip', `O ponteiro treme entre ${AoB.fmt(rd.lo)} e ${AoB.fmt(rd.hi)}`);
      scaleRead.innerHTML = ''; scaleRead.append(el('span', { html: I().svg('scale', 14) }), ` O ponteiro treme entre ${AoB.fmt(rd.lo)} e ${AoB.fmt(rd.hi)}`); };
    const scaleBtn = hasScale ? UI.btn('Balança no balcão', { icon: 'scale', cls: 'btn--sm', tip: 'Mostra onde está o mínimo dele. Cada oferta com ela à vista pode ser percebida.', onClick: () => {
      scaleOn = !scaleOn; scaleBtn.classList.toggle('is-on', scaleOn); band.hidden = scaleRead.hidden = !scaleOn; if (scaleOn) placeBand(); AoB.Audio.play('scale_tick', { vol: 0.6 }); } }) : null;
    const buy = price => { const r = Game.haggleBuy(state, H, price); if (!r.ok) { AoB.Audio.play('ui_deny'); UI.toast(r.why, { icon: 'info', kind: 'warn' }); return; } AoB.Audio.play('buy'); AoB.Audio.play('coin', { delay: 0.05 }); save(); ctx.refresh(); UI.toast(`${it.name} por ${AoB.fmt(price)}${r.saved > 0 ? ` (−${AoB.fmt(r.saved)})` : ''}.`, { icon: 'check' }); close(); };
    const offerBtn = UI.btn('Oferecer', { variant: 'primary', icon: 'coin', onClick: () => {
      if (scaleOn) { const n = Game.scaleNotice(state, H); save();
        if (n.caught) { AoB.Audio.play('scale_tick', { vol: 0.8, rate: 0.7 }); AoB.Audio.play('boo', { vol: 0.5, delay: 0.15 }); UI.banner('Pego com a balança!', 'Esta banca fechou para você até amanhã', { kind: 'crimson', ms: 2400 }); close(); return; } }
      const r = Game.haggleOffer(state, H, offer);
      if (r.walked) { AoB.Audio.play('ui_deny'); UI.toast('O feirante cruzou os braços: hoje ele não vende isso para você.', { icon: 'info', kind: 'warn' }); close(); return; }
      if (r.deal) { AoB.Audio.play('coin', { vol: 0.5 }); buy(r.price); return; }
      AoB.Audio.play(r.mood === 'ofendido' ? 'boo' : 'ui_tick', { vol: 0.4 });
      paint({ ofendido: `"Isso é insulto!" Ele baixa só para ${AoB.fmt(r.counter)}.`, impaciente: `"Última vez: ${AoB.fmt(r.counter)}." Ele já olha para o próximo freguês.`, pensativo: `"Hmm... ${AoB.fmt(r.counter)}, e é porque gostei de você."` }[r.mood]);
    } });
    const askBtn = UI.btn(`Pagar ${AoB.fmt(H.ask)}`, { variant: 'ghost', icon: 'check', onClick: () => buy(H.ask) });
    body.append(AoB.Panels.itemRow(H.id), prose('O preço da placa é só o começo. Ofereça menos: acima do mínimo escondido dele, fecha; abaixo, ele contra-oferece e perde paciência (o dobro se a oferta for um insulto).'),
      el('div', { class: 'row', style: { gap: '.5rem', alignItems: 'center' } }, el('span', { class: 'faint' }, 'Paciência'), pips, scaleBtn ? el('span', { class: 'grow' }) : '', scaleBtn || ''), track, scaleRead, out, mood);
    paint('"Pode falar, freguês."');
    if (UI.bannerOff) UI.bannerOff(); h = ctx.after(UI.open({ id: 'rg-haggle', title: 'Pechincha', icon: 'coin', theme: 'camp', width: '28rem', body, footer: [offerBtn, askBtn] }));
  }

  // ---------- roubo nas bancas (Desterrados) ----------
  function steal(ctx, slot) {
    const { state } = ctx, rs = Game.regionState(state, 'desterrados');
    if ((rs.did.tried || []).includes(slot)) { ctx.say('O dono dessa banca já está de olho em você hoje.'); return; }
    const Wn = Game.stealWindow(state, slot), body = el('div', { class: 'stack' }), place = D.regions.desterrados.places.find(p => p.slot === slot);
    const bar = el('div', { class: 'steal', role: 'img', 'aria-label': 'Janela em que o dono olha para o outro lado' }, el('div', { class: 'steal__win', style: { left: (Wn.a * 100) + '%', width: ((Wn.b - Wn.a) * 100) + '%' } }), el('div', { class: 'steal__needle' }));
    const needle = bar.querySelector('.steal__needle');
    body.append(prose(`O dono da banca vira a cabeça de vez em quando. Pare o ponteiro na faixa clara — quando ele está olhando para o outro lado — e a mercadoria é sua. Fora dela, ele vê, você vira procurado e ele parte para cima (golpeia primeiro). Uma tentativa por banca por dia.`), bar,
      tip('scroll', `Procurado agora: ${'★'.repeat(state.hero.bounty || 0) || 'ninguém'} (até 3). Cada estrela é um caçador por viagem.`));
    let pos = 0, dir = 1, raf = 0, last = performance.now(), done = false, h;
    const trail = AoB.trail();
    const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; pos += dir * Wn.speed * dt * 0.9; if (pos >= 1) { pos = 1; dir = -1; } if (pos <= 0) { pos = 0; dir = 1; } needle.style.left = (pos * 100) + '%'; trail.push(now, pos); if (!done) raf = g.requestAnimationFrame(loop); };
    const go = ts => {
      const seen = trail.seen(ts);
      if (done || !seen.length) return; done = true; g.cancelAnimationFrame(raf);
      const at = seen.find(q => q >= Wn.a && q <= Wn.b); if (at !== undefined) { pos = at; needle.style.left = (pos * 100) + '%'; }
      const r = Game.stealTry(state, slot, pos); save(); ctx.refresh();
      if (!r.ok) { h.close(); ctx.say(r.why); return; }
      if (!r.caught) { AoB.Audio.play('whiff', { vol: 0.4 }); AoB.Audio.play('coin', { vol: 0.5, delay: 0.15 }); bar.classList.add('is-ok'); g.setTimeout(() => { h.close(); open(ctx, { id: 'rg-loot', title: 'Ninguém viu', icon: 'hand', body: el('div', { class: 'stack' }, prose('A mão volta cheia e o dono nem pisca.'), rewardChips({ gold: r.gold, items: r.loot }), r.hot && r.hot.length ? tip('flame', `Mercadoria quente por ${Game.HOT.DAYS} dias: vender numa cidade chama a guarda, e com estrela no mural o portão revista. O Receptador esfria.`) : ''), footer: [UI.btn('Guardar', { variant: 'primary', icon: 'check', onClick: () => UI.top().close() })] }); }, 380); return; }
      AoB.Audio.play('telegraph', { vol: 0.6 }); bar.classList.add('is-bad');
      g.setTimeout(() => { h.close(); UI.banner('Pego!', `${'★'.repeat(r.bounty)} no mural`, { kind: 'crimson', ms: 1400 }); ctx.fight(Object.assign({}, Game.stealGuard(state, slot), { charged: true })); }, 520);
    };
    const btn = UI.btn('Agora!', { variant: 'primary', icon: 'hand', key: 'interact' }); UI.onPress(btn, go); UI.onPress(bar, go);
    const offKeys = UI.pressKeys(g, go, e => e.code === 'Space' || e.code === 'Enter' || (AoB.Input.bindings.interact || []).includes(e.code));
    if (UI.bannerOff) UI.bannerOff(); h = ctx.after(UI.open({ id: 'rg-steal', title: place ? place.name : 'Banca', icon: 'hand', theme: 'beco', width: '30rem', body, footer: [btn, UI.btn('Desistir', { variant: 'ghost', onClick: () => { done = true; h.close(); } })],
      onClose: () => { done = true; g.cancelAnimationFrame(raf); offKeys(); } }));
    raf = g.requestAnimationFrame(loop);
  }

  // ---------- o rito de uma vertente ----------
  function riteCard(ctx, subId) {
    const { state } = ctx, S = D.subs[subId], hero = state.hero; if (!S) return;
    const body = el('div', { class: 'stack' }), can = Game.canStartSubRite(state, subId), foe = Game.subRiteFoe(state, subId);
    body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': S.color } }, el('span', { class: 'item__ico', html: I().svg(S.icon, 30), style: { color: S.color } }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Vertente: ${S.name}`), el('div', { class: 'item__meta' }, `"${S.oath}"`), el('div', { class: 'item__meta' }, `${S.gift.name}: ${S.gift.text}`), el('div', { class: 'item__meta', style: { color: 'var(--pn-acc2, #e6a65a)' } }, `O preço: ${S.flaw}`))));
    // o motivo de não dar ainda vem logo embaixo do cartão (no fim da lista ele ficava escondido pela rolagem)
    if (!can.ok && hero.sub !== subId) body.append(tip('lock', can.why));
    body.append(prose(S.rite.text));
    body.append(tip('crown', `Brota de ${S.from.map(l => D.lineages[l].name).join(' ou ')}, a partir do nível ${Game.SUB_LEVEL}. ${S.rite.when} O guardião: ${foe.name}, ${foe.title.toLowerCase()} (nível ${foe.level}, com virada na metade da vida).`));
    body.append(tip('eye', S.rite.tip));
    // a Rainha dá a cova, mas a árvore inteira é do Rei (src/game/king.js)
    if (subId === 'zumbi' && Game.KING && !(hero.king && hero.king.beaten)) body.append(tip('crown', 'A Rainha dá a cova, mas a árvore inteira é do Rei: sem a bênção de Zumberlênio, ela abre pela metade (Estouro, Sem Dor, Devorar e as coroas ficam fechados). A cripta dele, ao lado do trono, abre para você toda noite.'));
    const cost = Object.keys(S.cost).map(m => Game.matLabel(m, S.cost[m])); if (cost.length) body.append(tip('bag', `Custa ${cost.join(' + ')} (só se vencer).`));
    const nodes = Object.values(D.linNodes).filter(n => n.sub === subId);
    if (nodes.length) body.append(el('div', { class: 'stack', style: { gap: '.3rem' } }, el('b', null, 'Os três nós (2 pontos de linhagem de presente):'), ...nodes.map(n => el('div', { class: 'item__meta' }, `• ${n.name} (${n.cost} pts): ${n.desc || (n.skill && D.skills[n.skill] ? D.skills[n.skill].desc : '')}`))));
    if (hero.sub === subId && subId === 'juramentado') body.append(vowPicker(ctx));
    const go = UI.btn(hero.sub === subId ? 'Já desperta' : 'Pedir o rito', { variant: 'primary', icon: 'sword', disabled: !can.ok, why: can.ok ? '' : can.why, onClick: () => { UI.top().close(); AoB.Audio.play('drum_deep', { vol: 0.6 }); ctx.fight(foe, { stay: true }); } });
    open(ctx, { id: 'rg-rite', title: S.rite.title, icon: S.icon, body, width: '32rem', footer: [go, UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() })] });
  }
  // ---------- o Rei da Cova (src/game/king.js) ----------
  // Uma janela só para as três portas (chamado por 3 mortos, Morto-Vivo sem a bênção, revanche): o que muda é a fala dele e o que
  // está em jogo. Fechada, conta por que (dia, já lutou hoje, a contagem da noite). O que perder custa fica escrito antes do botão.
  const KING_SAYS = {
    rite: '"A Rainha te deu a cova sem me perguntar?" A tampa arrasta e o rei verde sai rindo. "A árvore fica pela metade até você me derrubar."',
    rematch: '"De novo? HAHAHA! Uma vez por semana eu deixo." A tampa arrasta e o rei verde sai ajeitando a crista.' };
  /** O vencedor vivo na cripta: a cova de presente (sem luta, árvore inteira) e, se a semana deixar, a revanche. */
  function kingGiftCard(ctx, o = {}) {
    const { state } = ctx, hero = state.hero, K = Game.KING, w = Game.kingWhy(state), S = D.subs.zumbi, body = el('div', { class: 'stack' });
    AoB.Audio.play('growl', { vol: 0.3, rate: 0.8 });
    body.append(prose(o.justWon ? '"HAHA… ai. Você me derrubou." O rei verde levanta, catando os ossos do chão. "Vivo e teimoso. A cova é sua, se quiser — inteira. Se não quiser agora, bata na tampa qualquer noite: não precisa me derrubar de novo."'
      : '"O vencedor voltou!" O rei verde sai ajeitando a crista. "Veio buscar a cova? É sua. Inteira — você já me derrubou uma vez."'));
    body.append(tip('crown', `Morto-Vivo com a árvore inteira, sem rito e sem Terra de Cova (e os +${K.BONUS} Pontos de Cova da bênção).`));
    body.append(tip('skull', S.gift.text));
    body.append(tip('lock', 'Recusar não fecha nada: a oferta fica de pé toda noite, sem luta.'));
    let h;
    const take = UI.btn('Receber a cova', { variant: 'primary', icon: 'skull', onClick: async () => {
      const ok = await UI.confirm({ theme: THEME[ctx.id], title: 'Receber a cova', icon: 'skull', yes: 'Receber', no: 'Voltar', text: 'Você vira Morto-Vivo agora, com a árvore inteira: imune a Sangramento, Veneno e Praga, os mortos viram seus, mas toda cura cai pela metade.' });
      if (!ok || AoB.Engine.sceneId !== 'region') return;
      const r = Game.kingGift(state); if (!r) return; h.close();
      save(); ctx.setLook(); ctx.remake(); ctx.refresh();
      UI.banner('Vertente: Morto-Vivo', 'Árvore inteira: a bênção do Rei', { kind: 'gold', ms: 2600, sound: 'fanfare_boss' });
      ctx.say('"HAHAHA! Bem-vindo à cova — pela porta da frente."', 'Zumberlênio');
    } });
    const foot = [take];
    if (!o.justWon) foot.push(UI.btn('Revanche', { icon: 'sword', disabled: !(w.ok && w.door === 'rematch'), why: w.ok ? '' : w.why, onClick: () => { h.close(); kingCard(ctx, { fight: true }); } }));
    foot.push(UI.btn(o.justWon ? 'Agora não' : 'Sair', { variant: 'ghost', onClick: () => { h.close(); if (o.justWon) ctx.say('"Quando quiser, bata na tampa." Ele volta para a cripta, rindo.', 'Zumberlênio'); } }));
    h = open(ctx, { id: 'rg-king', title: 'Zumberlênio, o Rei da Cova', icon: 'crown', body, footer: foot });
  }
  /** Porta 1 (#120, pedido do jogador: "se você matar 3 zumbis não deveria ser possível negar a luta com ele"): o 3º morto da noite
   *  caiu, a terra treme e o Rei sai da cova batendo — sem janela de escolha (antes: Lutar / Ajoelhar / Fugir). É uma luta obrigatória
   *  como a do morador que alcança o herói: o primeiro golpe é dele (charged), seja qual for a agilidade. Uma janela aberta fecha. */
  function kingComes(ctx) {
    UI.banner('O Rei da Cova', 'A terra treme', { kind: 'gold', ms: 1800, sound: 'drum_deep' });
    AoB.Audio.play('growl', { vol: 0.45, rate: 0.7, delay: 0.4 }); AoB.Audio.play('rubble', { vol: 0.5, rate: 0.8, delay: 0.6 });
    g.setTimeout(() => {
      if (AoB.Engine.sceneId !== 'region' || ctx.id !== 'necropole' || !Game.kingCalled(ctx.state)) return;
      const foe = Game.kingFight(ctx.state); if (!foe) return;
      if (UI.stack.length) UI.closeAll();
      ctx.say(Game.nightKey(ctx.state) === null ? '"HAHAHA! Três dos meus? Nem o sol me segura. Vem!"' : '"HAHAHA! Três dos meus? Então vem!"', 'Zumberlênio');
      g.setTimeout(() => { if (AoB.Engine.sceneId === 'region') ctx.fight(Object.assign({}, foe, { charged: true }), { stay: true }); }, 900);
    }, 1900);
  }
  U.kingComes = kingComes;
  function kingCard(ctx, o = {}) {
    const { state } = ctx, hero = state.hero, K = Game.KING, w = Game.kingWhy(state), body = el('div', { class: 'stack' });
    // chamado e ainda esperando (o herói saiu antes de a terra acabar de tremer): bater na tampa traz o Rei batendo, sem escolha
    if (w.ok && w.door === 'kills') { kingComes(ctx); return; }
    // o vencedor vivo que ainda não pegou a cova: a oferta vem primeiro (a revanche fica num botão dela)
    if (!o.fight && Game.kingGiftWhy && Game.kingGiftWhy(state).ok) { kingGiftCard(ctx); return; }
    if (!w.ok) {
      body.append(prose('Uma cripta baixa e torta. No frontão, uma coroa de ossos entalhada; na tampa, uma fresta de luz verde.'));
      body.append(tip('lock', w.why));
      if (hero.king && hero.king.beaten) { body.append(tip('crown', 'Você tem a bênção do Rei: a árvore do Morto-Vivo abre inteira.'));
        const gw = Game.kingGiftWhy(state); if (hero.sub !== 'zumbi' && gw.why) body.append(tip('skull', `A cova é sua sem luta. ${gw.why}`)); }
      else if (Game.kingHalf(hero)) body.append(tip('skull', 'Sua árvore do Morto-Vivo está pela metade (Estouro, Sem Dor, Devorar e as coroas fechados) até vencê-lo.'));
      AoB.Audio.play('ui_deny', { vol: 0.4 });
      open(ctx, { id: 'rg-king', title: 'Cripta do Rei', icon: 'crown', body, footer: [UI.btn('Sair', { variant: 'ghost', onClick: () => UI.top().close() })] });
      return;
    }
    const foe = Game.kingFight(state), n = Game.kingMinions(hero.level), zumbi = hero.sub === 'zumbi';
    AoB.Audio.play('drum_deep', { vol: 0.5 }); AoB.Audio.play('growl', { vol: 0.35, rate: 0.7, delay: 0.25 });
    body.append(prose(KING_SAYS[w.door]));
    body.append(tip('sword', `Nível ${K.LEVEL}, com a árvore do Morto-Vivo inteira e 3 técnicas próprias. Luta com uma cópia de osso da sua arma.` + (n ? ` Você está no nível ${hero.level}: ele tira ${n} súdito${n > 1 ? 's' : ''} do chão (um por vez, apanha no lugar dele de perto; arremesso e feitiço passam por cima).` : '')));
    body.append(tip('sun', 'A cura é a arma: depois de uma poção ou feitiço de cura, todo dano que ele tentar no turno seguinte volta para ele (Luz da Vida) — e a Praga sai de você.'));
    if (hero.lineage === 'sangue') body.append(tip('fang', 'Vampiro não bebe poção nesta luta: só feitiço cura.'));
    if (zumbi) body.append(tip('skull', 'A Praga dele atravessa a Carne Morta pela metade.'));
    // o que está em jogo, antes do botão
    if (w.door === 'rematch') body.append(tip('coin', 'Revanche: ouro e experiência. Perder não custa nada; a tampa abre de novo na semana que vem.'));
    else {
      body.append(tip('crown', `Vencendo: a bênção — a árvore do Morto-Vivo abre inteira e +${K.BONUS} Pontos de Cova.` + (zumbi ? '' : ' Vivo, você fica vivo e leva o Pente de Costela dele.')));
      body.append(tip('lock', zumbi ? 'Perdendo: a meia árvore continua. Ele volta a abrir amanhã à noite.'
        : `Perdendo (ou desistindo): você continua vivo, mas leva a Mordida Real — toda cura que você recebe cai pela metade por ${K.BITE_DAYS} dias. Ele volta a sair quando você derrubar mais ${K.CALL_KILLS} dos dele.`));
    }
    // a arma de osso: toda vitória deixa cair a cópia que ele usou (src/game/king.js, Game.boneDrop) — dizer qual, e o que ela fixa
    if (foe.weapon.startsWith(Game.VIGIL.GIFT)) { const di = D.item(Game.WRATH.DAWN + D.item(foe.weapon).giftOf); if (di) body.append(tip('sun', `Sua arma é consagrada: vencendo, o osso dele sobe por ela e ela vira ${di.name}. Poupa e marca, mas não aceita mais encantamento nem runa. E alguém lá em cima não vai gostar.`)); }
    else { const bid = K.BONE + foe.weapon, bi = D.item(bid), tag = foe.enchant && D.fixMarks[foe.enchant] ? foe.enchant : 'praga', M = D.fixMarks[tag];
      const own = hero.bag.includes(bid) || Object.values(hero.equipment).includes(bid) || (Game.inVault && Game.inVault(hero, bid));
      if (bi) body.append(tip('skull', own ? `${bi.name} desta arma você já tem: vencendo, ele paga ${bi.sell} de ouro por ela. Venha com outra arma para levar outra cópia.`
        : `Vencendo, ele deixa cair a ${bi.name}: igual à sua, com Encantamento Fixo (${foe.enchant ? D.enchants[foe.enchant].name : 'Praga do Rei'}) — ${M.when} deixa uma marca que nunca sai.`)); }
    let h;
    const fightBtn = UI.btn('Lutar', { variant: 'primary', icon: 'sword', onClick: () => { h.close(); AoB.Audio.play('drum_deep', { vol: 0.6 }); ctx.fight(foe, { stay: true }); } });
    const foot = [fightBtn];
    foot.push(UI.btn('Sair', { variant: 'ghost', onClick: () => h.close() }));
    h = open(ctx, { id: 'rg-king', title: `${foe.name}, ${foe.title}`, icon: 'crown', body, width: '32rem', footer: foot });
  }
  U.kingCard = kingCard;
  /** O voto do Juramentado: qual ação some das lutas. Dá para trocar no Mosteiro (e na Ficha, aba Linhagem). */
  function vowPicker(ctx) {
    const hero = ctx.state.hero, box = el('div', { class: 'stack', style: { gap: '.35rem' } }, el('b', null, 'Seu voto:'));
    const paint = () => { box.querySelectorAll('.vow').forEach(n => n.remove()); for (const v of Object.values(D.vows)) box.append(el('button', { type: 'button', class: `card row vow${hero.vow === v.id ? ' is-on' : ''}`, style: { gap: '.5rem', alignItems: 'center', textAlign: 'left' }, onclick: () => { Game.setVow(hero, v.id); AoB.Audio.play('equip', { vol: 0.5 }); save(); paint(); } }, el('span', { html: I().svg(v.icon, 20) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, v.name), el('div', { class: 'item__meta' }, v.text)))); };
    paint(); return box;
  }
  U.vowPicker = vowPicker;
  U.riteCard = riteCard;

  /** Necrópole: vestir a Máscara de Osso na entrada (os mortos tratam você como um deles nesta visita; ela racha ao sair). */
  U.boneMask = async function (ctx) {
    const { state } = ctx; if (AoB.Engine.sceneId !== 'region' || UI.stack.length) return;
    const ok = await UI.confirm({ theme: THEME[ctx.id], title: 'Máscara de Osso', icon: 'mask', yes: 'Vestir', no: 'Entrar assim', text: 'Com ela, os mortos sentem cheiro de cova em vez de cheiro de vivo: ninguém ataca e o Mercado dos Mortos… continua só para quem é de verdade. Ela racha quando você sair.' });
    if (!ok) { if (AoB.Engine.sceneId === 'region' && Game.toolN(state.hero, 'mortalha') > 0) U.shroud(ctx); return; }
    if (AoB.Engine.sceneId !== 'region') return;
    const rs = Game.regionState(state, 'necropole'); state.hero.mats.mascara_osso--; if (!state.hero.mats.mascara_osso) delete state.hero.mats.mascara_osso;
    rs.v.bone = 1; AoB.Audio.play('equip', { vol: 0.6 }); save(); ctx.setLook(); ctx.remake(); ctx.refresh();
    ctx.say('A máscara encaixa fria no rosto. Os mortos param de farejar.');
  };
  /** Mortalha na entrada da Necrópole: andar devagar não acorda os mortos; correr ou lutar rasga (src/game/regiontools.js). */
  U.shroud = async function (ctx) {
    const { state } = ctx; if (AoB.Engine.sceneId !== 'region' || UI.stack.length || Game.shroudOn(state)) return;
    const n = Game.toolN(state.hero, 'mortalha');
    const ok = await UI.confirm({ theme: THEME[ctx.id], title: 'Mortalha', icon: 'shroud', yes: 'Vestir', no: 'Entrar assim', text: `Envolto no pano de cova, andando devagar, os mortos que dormem não acordam e os acordados só desconfiam — atacam se você parar perto deles. Correr ou lutar rasga, e ela não volta. (${n} na bolsa)` });
    if (!ok || AoB.Engine.sceneId !== 'region') return;
    const r = Game.shroudWear(state); if (!r.ok) { ctx.say(r.why); return; }
    AoB.Audio.play('cloth_tear', { vol: 0.25, rate: 0.6 }); AoB.Audio.play('equip', { vol: 0.4, delay: 0.1 }); save(); ctx.refresh();
    ctx.say('O pano frio cobre a cabeça. Devagar agora.');
  };
  /** Voltou de uma luta: vertente nova (e o voto, se for o Juramentado). */
  U.afterFight = function (ctx, params) {
    const state = ctx.state;
    // porta 1 do Rei: o 3º morto da noite caiu — a terra treme e ele sai (os dois primeiros só contam, para o jogador ver chegando)
    if (ctx.id === 'necropole' && params.won && params.foeRole === 'morto' && Game.kingKill) {
      const ks = state.hero.king || {};
      if (Game.kingCalled(state)) { kingComes(ctx); return; }
      if (state.hero.sub !== 'zumbi' && !ks.beaten) {
        if (ks.pend) ctx.say('Embaixo da terra, o Rei contou três dos seus. Ele já saiu hoje: a partir das 6h, ele vem cobrar.');
        else if (ks.kc > 0) ctx.say(`Embaixo da terra, alguém conta os seus: ${ks.kc} de ${Game.KING.CALL_KILLS}.`);
      }
    }
    if (params.foeRole === 'king' && !params.won && Game.kingBitten(state.hero)) ctx.say('A mão ainda arde onde ele mordeu. Toda cura vai pela metade por uns dias.');
    // venceu o Rei com a arma consagrada: ela virou Cova e Aurora, e Seraphiel desce agora (src/ui/dawn.js). A cova do Rei espera a vez
    if (params.foeRole === 'king' && params.won && AoB.DawnUI) { const w = Game.wrathWhy(state); if (w.ok && w.first) { ctx.calm(8); g.setTimeout(() => { if (AoB.Engine.sceneId === 'region') AoB.DawnUI.descend(ctx); }, 900); return; } }
    if (params.foeRole === 'wrath') ctx.calm(6);          // a luz dela ainda segura os mortos: dá para ler e sair
    if (params.foeRole === 'wrath') ctx.say(params.won ? 'As penas ainda caem. No meio delas, um cálice.' : 'Ela subiu de volta sem olhar para trás. A luz dela ainda arde na sua pele.');
    // venceu o Rei vivo: ele oferece a cova na hora (recusar não fecha: a oferta fica de pé toda noite, sem luta)
    if ((params.foeRole === 'king' && params.won || params.foeRole === 'wrath') && Game.kingGiftWhy && Game.kingGiftWhy(state).ok) g.setTimeout(() => { if (AoB.Engine.sceneId === 'region' && !UI.stack.length) kingGiftCard(ctx, { justWon: params.foeRole === 'king' }); }, params.foeRole === 'king' ? 1200 : 3200);
    if (params.granted && D.subs[params.granted]) {
      const S = D.subs[params.granted];
      // vertente que chegou depois de uma luta com o Rei: é maldição, e pela metade (hoje o Rei não dá vertente na luta; fica para o futuro)
      UI.banner(`Vertente: ${S.name}`, params.foeRole === 'king' ? 'Meia árvore até vencer o Rei' : S.gift.name, { kind: 'gold', ms: 2600, sound: 'fanfare_boss' });
      if (params.granted === 'juramentado') g.setTimeout(() => { if (AoB.Engine.sceneId !== 'region') return; open(ctx, { id: 'rg-vow', title: 'O juramento', icon: 'bell', body: el('div', { class: 'stack' }, prose('O abade espera. Que ação você deixa para trás em toda luta? (Dá para trocar depois, aqui ou na Ficha.)'), vowPicker(ctx)), footer: [UI.btn('Jurar', { variant: 'primary', icon: 'check', onClick: () => UI.top().close() })] }); }, 2700);
    }
  };
  // ---------- página do guia: ferramentas e os 10 itens das subregiões (lida das tabelas) ----------
  if (AoB.guidePage) AoB.guidePage({ id: 'ferramentas', label: 'Ferramentas', icon: 'gear', order: 61.8, build() {
    const where = { balanca: 'Banca do Cambista, na Feira', mortalha: 'pela grade do Mercado dos Mortos (Necrópole), para qualquer um', calendario: 'a Anciã, na Aldeia dos Uivos (ouro e presas)', ampulheta: 'a fada do Vale dos Cogumelos (Pó de Fada)', caixa_gelo: 'Cabana do Peleteiro, no Posto do Gelo (troca)', pergaminho: 'o copista do Salão do Silêncio, no Mosteiro (um por dia, depois de meditar)', saco: 'o Receptador, na Vila dos Desterrados' };
    const pieces = [['xc_espelho', 'Vila das Máscaras'], ['xa_pederneira', 'Recife (contrabando)'], ['xc_solar', 'Altar do Sol Vermelho, à noite']];
    return [{ title: 'Ferramentas', intro: 'Coisas que você carrega sem vestir: não ocupam espaço do corpo nem da bolsa e aparecem no Inventário, embaixo dos números. Cada subregião guarda uma.',
      entries: Game.TOOL_ORDER.map(id => { const T = D.tools[id]; return { icon: T.icon, name: T.name, tags: [['pin', where[id]]].concat(T.max > 1 ? [['bag', `até ${T.max}`]] : []), text: T.desc }; }) },
    { title: 'Peças únicas das subregiões', intro: 'Três peças com regra própria que não aparecem em nenhuma outra loja.',
      entries: pieces.map(([id, at]) => { const it = D.item(id); return { icon: it.icon, name: it.name, tags: [['pin', at], ['coin', AoB.fmt(it.price)]], text: it.rule && Game.ITEM_RULES[it.rule] ? Game.ITEM_RULES[it.rule].desc() : 'Um tiro por luta (o botão de arremesso), com dano pelo seu nível: corta metade da armadura. Na chuva, a pólvora molha e falha. Recarrega só dormindo num quarto.' }; }) },
    { title: 'Mercadoria quente', intro: `O que sai das bancas dos Desterrados fica "quente" por ${Game.HOT.DAYS} dias. Vender numa cidade chama a guarda (+1 estrela). Com estrela no mural, o portão de toda cidade revista a bolsa ao chegar e confisca o que estiver quente. O Receptador esfria uma peça por ${Math.round(Game.HOT.COOL * 100)}% do preço; o Saco de Fundo Falso esconde a mais valiosa.`, entries: [] }];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
