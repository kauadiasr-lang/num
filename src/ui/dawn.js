/* Vigília, parte 4, na interface: a descida de Seraphiel depois do Rei, chamá-la de novo, o Cálice, a subida ao Céu e os cartões do fim
 * da luta (a arma que virou Cova e Aurora, o Cálice ganho, a imoralidade celestial). As regras estão em src/game/wrath.js e heaven.js. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, P = AoB.Panels, Run = AoB.Run, I = () => AoB.Icons;
  const lin = () => D.lineages.luz.color;
  const card = (icon, title, metas, act) => el('div', { class: 'card row lin-detail lin-gift', style: { '--lin': lin() } }, el('span', { class: 'lin-ico', html: I().svg(icon, 24) }),
    el('div', { class: 'grow' }, el('div', { class: 'item__name' }, title), ...[].concat(metas).filter(Boolean).map(m => el('div', { class: 'item__meta' }, m))), act);
  const U = AoB.DawnUI = {};

  // ---------- Seraphiel ----------
  /** Depois da vitória sobre o Rei: a terra ainda treme e a noite fica branca. Sem janela de escolha — ela vem com raiva. Enquanto a luz
   *  desce, os mortos param (ctx.calm): antes um morador alcançava o herói nesses segundos e a luta com ele tomava o lugar da dela. */
  U.descend = function (ctx) {
    UI.banner('A noite fica branca', 'Alguém viu o que você fez', { kind: 'gold', ms: 1900, sound: 'reveal_legend' });
    AoB.Audio.play('wings', { vol: 0.9, rate: 0.6, delay: 0.5 }); AoB.Audio.play('drum_deep', { vol: 0.7, rate: 0.7, delay: 1.1 });
    ctx.say('A arma ainda está quente. Lá em cima, alguma coisa abriu seis asas.');
    const light = el('div', { class: 'dawn-fall', 'aria-hidden': 'true' }); document.getElementById('hud').before(light); g.setTimeout(() => light.remove(), 3000);
    g.setTimeout(() => {
      if (AoB.Engine.sceneId !== 'region') return; const foe = Game.wrathFight(ctx.state); if (!foe) return;
      if (UI.stack.length) UI.closeAll(); ctx.fight(foe, { stay: true });
    }, 2100);
  };
  /** Chamar de novo quem já derrubou você (Ficha, aba Linhagem). Volta para a praça. */
  U.challenge = async function () {
    const state = Run.state, w = Game.wrathWhy(state); if (!w.ok) return;
    AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.7 });
    const n = (state.hero.wrath || {}).tries || 0;
    const ok = await UI.confirm({ title: 'Chamar Seraphiel', icon: 'wings', yes: 'Chamar', no: 'Ainda não', danger: true,
      text: `A luta mais dura do jogo${n ? ` (ela já derrubou você ${n === 1 ? 'uma vez' : n + ' vezes'})` : ''}. Ela luta no seu nível, em três fases, e não pode ser poupada. No ar, só alcança quem atira, arremessa, usa lança ou feitiço; quando ela mergulhar, Guarde: ela crava no chão e perde a vez. No fim, a luz estoura pela pista inteira: Guarde também. Você entra com a vida cheia, e perder não custa ouro.` });
    if (!ok) return; const foe = Game.wrathFight(state); if (!foe) return;
    const at = Run.plazaX; UI.closeAll(); Run.save();
    const go = f => AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'), ret: what => { if (what === 'rematch') { const f2 = Game.wrathFight(state); if (f2) { go(f2); return; } } AoB.Engine.go('plaza', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }); } }, { cx: 0.5, cy: 0.55 });
    go(foe);
  };

  // ---------- o Cálice ----------
  U.drink = async function (done) {
    const state = Run.state, hero = state.hero, ck = Game.chaliceWhy(hero);
    if (!ck.ok) { AoB.Audio.play('ui_deny'); UI.toast(ck.why, { icon: 'lock', kind: 'warn' }); return false; }
    const ok = await UI.confirm({ title: 'Cálice de Seraphiel', icon: 'chalice', yes: 'Beber', no: 'Guardar', text: (ck.grants ? 'Você não tem linhagem: beber jura você à Vigília. ' : '')
      + `A Chama passa a guardar até ${Game.WRATH.FLAME} (em vez de 5), um par de asas abre nas suas costas, uma de osso e uma de luz, e o Portão da cidade ganha um caminho para cima. Só há um Cálice, e a bebida não se desfaz.` });
    if (!ok) return false;
    const r = Game.drinkChalice(state); if (!r.ok) { UI.toast(r.why, { icon: 'lock', kind: 'warn' }); return false; }
    AoB.Audio.play('potion', { vol: 0.8 }); AoB.Audio.play('reveal_legend', { delay: 0.35 }); AoB.Audio.play('wings', { vol: 1, rate: 0.75, delay: 0.8 });
    UI.banner('Vigília desperta', 'Asas de Cova e Aurora', { kind: 'gold', ms: 2800 }); AoB.bus.emit('look-changed'); AoB.bus.emit('world-changed'); Run.save();
    if (AoB.Tips) AoB.Tips.first('dawn_awake', null, { any: true });
    if (done) done(); return true;
  };

  // ---------- a imoralidade ----------
  /** Losangos cheios = níveis; a conta de poupados e a chance de hoje em palavras (a cor sozinha não diz nada). */
  U.immoralRow = function (hero, o = {}) {
    const K = Game.HEAVEN, m = Game.immoral(hero), pips = el('span', { class: 'imm__pips', 'aria-hidden': 'true' }); for (let i = 0; i < K.MAX; i++) pips.append(el('i', { class: i < m.n ? 'on' : '' }));
    return el('div', { class: `imm${m.n ? ' is-on' : ''}${o.cls ? ' ' + o.cls : ''}`, role: 'group', 'aria-label': `Imoralidade celestial ${m.n} de ${K.MAX}`,
      'data-tip': `<b>Imoralidade celestial</b><br>+1 por anjo morto. Cada nível dá ${Math.round(K.STEP * 100)}% de chance por dia de alguém atacar você na rua ou de um mercador não vender. Poupar ${K.CLEAN} seres diferentes tira um nível.` },
      el('b', null, 'Imoralidade celestial'), pips, el('span', { class: 'imm__t' }, m.n ? `poupou ${m.spared.length}/${K.CLEAN} · por dia: ${Math.round(Game.immoralChance(hero) * 100)}%` : 'nenhuma'));
  };

  /** O balcão de quem não vende hoje: o motivo, quanto falta e que amanhã é outra sorte. */
  U.refuseBox = function (npc) {
    const state = Run.state, hero = state.hero; if (AoB.Tips) AoB.Tips.done('sky_immoral');
    return el('div', { class: 'stack' }, el('p', { class: 'prose' }, npc ? el('b', null, npc.name + ': ') : null, Game.immoralLine(state)), el('div', { class: 'card stack gate-sky' }, el('div', { class: 'item__meta' }, 'Hoje este mercador não vende nada a você. Amanhã é outra sorte, e poupar gente diferente tira a marca de vez.'), U.immoralRow(hero)));
  };

  // ---------- cartões da aba Linhagem ----------
  U.cards = function (redraw) {
    const state = Run.state, hero = state.hero, out = [];
    const w = Game.wrathWhy(state);
    if (Game.toolN(hero, 'calice') > 0) { const ck = Game.chaliceWhy(hero);
      out.push(card('chalice', D.tools.calice.name, D.tools.calice.desc, UI.btn('Beber', { variant: 'primary', cls: 'btn--sm', icon: 'chalice', sfx: 'none', disabled: !ck.ok, why: ck.why, onClick: () => U.drink(redraw) }))); }
    if (w.ok) out.push(card('wings', 'Seraphiel espera por você', 'Ela não perdoou a arma que o osso do Rei tocou. Vencê-la dá o Cálice: a Vigília desperta e um par de asas.', UI.btn('Chamar', { variant: 'primary', cls: 'btn--sm', icon: 'sword', sfx: 'none', onClick: () => U.challenge() })));
    if (Game.dawned(hero)) out.push(card('wings', 'Vigília desperta', `A Chama guarda até ${Game.WRATH.FLAME}. As asas de osso e luz sobem ao Céu pelo Portão da cidade.`, UI.chip('check', 'Desperta', 'chip--gold')));
    if (Game.immoral(hero).n) out.push(U.immoralRow(hero, { cls: 'card' }));
    return out;
  };
  const box0 = P.lineageBox;
  P.lineageBox = (redraw, where) => { const box = box0(redraw, where); box.prepend(...U.cards(redraw)); return box; };

  // ---------- fim da luta ----------
  const drop = (cls, icon, name, metas, col) => el('div', { class: `res__drop ${cls}`, style: col ? { '--rc': col } : {} }, el('span', { class: 'item__ico', html: icon }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, name), ...metas.filter(Boolean).map(m => el('div', { class: 'item__meta' }, m))));
  const tip = (icon, text) => el('div', { class: 'res__tip' }, el('span', { html: I().svg(icon, 20) }), el('div', null, text));
  /** Chamado por src/ui/result.js antes dos números: são a notícia da luta. */
  U.result = function (body, rw, hero) {
    const b = rw.king && rw.king.bone;
    if (b && b.dawn) { const it = D.item(b.id), fx = Game.fixText && Game.fixText(hero, b.id);
      body.append(drop('rar--legend res__lin', I().item(it, 30), it.name, ['O osso do Rei subiu pela sua arma consagrada e a luz não saiu dela. É a mesma arma: continua poupando e, agora, marca.', fx ? `Encantamento Fixo (${fx.name}): ${fx.text}` : null], '#f2c94c')); }
    if (rw.wrath && rw.wrath.chalice) body.append(drop('rar--legend res__lin', I().svg('chalice', 30), 'Cálice de Seraphiel', [D.tools.calice.desc, 'Está no Inventário e na Ficha, aba Linhagem. Beba quando quiser.'], '#ffd76a'));
    if (rw.wrath && !rw.wrath.won) body.append(tip('wings', 'Ela não vai embora. Quando quiser tentar de novo, chame Seraphiel na Ficha, aba Linhagem. A vida volta cheia e perder não custa ouro.'));
    if (rw.grace === 'in') body.append(drop('rar--legend res__lin', I().svg('wings', 30), 'Um dos nossos', ['Você poupou os cinco. Os anjos param de atacar você para sempre, e o portão no fim da passagem está aberto: atrás dele há uma cidade.'], '#ffd76a'));
    if (rw.grace === 'fault') body.append(tip('bell', 'O portão do Céu não abre para quem mata um anjo. Tire todas as marcas de imoralidade, toque o Sino do Perdão e poupe os cinco que vierem testar você.'));
    if (rw.immoral) { const m = rw.immoral, K = Game.HEAVEN;
      if (m.kill) body.append(drop('rar--epic', I().svg('wings', 26), m.up ? `Imoralidade celestial: ${m.now} de ${K.MAX}` : `Imoralidade celestial no máximo (${K.MAX})`, [`Sangue dourado não sai fácil. Cada dia: ${Math.round(m.now * K.STEP * 100)}% de chance de alguém atacar você na rua, ou de um mercador não vender. Poupe ${K.CLEAN} seres diferentes para tirar um nível.`], '#c9527a'));
      else if (m.down) body.append(drop('rar--rare', I().svg('hand', 26), 'Um nível de imoralidade se foi', [`${K.CLEAN} seres diferentes vivem porque você deixou. Agora: ${m.now} de ${K.MAX}.`], '#e8c35a'));
      else if (m.repeat) body.append(tip('hand', `Este você já tinha poupado: a conta da imoralidade só anda com gente diferente (${m.spared}/${K.CLEAN}).`));
      else body.append(tip('hand', `Conta da imoralidade: ${m.spared} de ${K.CLEAN} seres diferentes poupados.`)); }
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'ceu', label: 'O Céu', icon: 'wings', order: 65, build() {
    const K = Game.WRATH, H = Game.HEAVEN, pct = x => Math.round(x * 100) + '%', R = Game.ITEM_RULES, rule = id => R[id].desc();
    return [
      { title: 'O caminho até lá', steps: [
        { icon: 'sun', name: 'Uma arma consagrada', text: 'O rito da Vigília, no Mercado Arcano, consagra a arma que está na sua mão.' },
        { icon: 'skull', name: 'O Rei da Cova', text: 'Vença Zumberlênio com ela na mão. O osso dele sobe pela arma e ela vira Cova e Aurora: poupa como antes, marca como arma de osso, leva junto o encantamento e a runa que tinha e não aceita outros. Quem já o venceu consegue na revanche.' },
        { icon: 'wings', name: 'Seraphiel desce', text: 'Logo depois do Rei, e furiosa. Se você cair, chame-a de novo na Ficha, aba Linhagem: a vida volta cheia e perder não custa ouro.' },
        { icon: 'chalice', name: 'O Cálice', text: `${D.tools.calice.desc} Beba pelo Inventário ou pela Ficha, aba Linhagem.` },
        { icon: 'gate', name: 'O Portão da cidade', text: 'Com as asas, o Portão ganha o cartão "Abrir as asas".' }] },
      { title: 'Seraphiel, a Ira da Aurora', intro: 'Luta no seu nível e não pode ser poupada. Fogo, luz e lança.', entries: [
        { icon: 'javelin', name: '1 · O julgamento', text: D.skills.sr_sentence.desc + ' O aviso vem um turno antes: recue ou Guarde.' },
        { icon: 'wings', name: '2 · Seis asas em brasa', text: 'No ar, só alcança quem atira, arremessa, usa lança ou feitiço. ' + D.skills.sr_dive.desc + ' Atordoar no ar também a derruba.' },
        { icon: 'sun', name: '3 · Aurora partida', text: 'Não voa mais. ' + D.skills.sr_burst.desc }] },
      { title: 'Os anjos', intro: `${H.ANGELS} por dia, em postos ao longo da passagem. Todos vêm para cima e dão o primeiro golpe. Perder derruba você de volta na praça. Sem ninguém na passagem, o portão do fim ouve: rezar enche a vida, tira o cansaço e dá ${H.TEARS} Lágrimas de Vigília, uma vez por dia. Ele só se abre para quem foi aceito.`,
        entries: ['lanca', 'espada', 'arco'].map(k => ({ icon: D.angels[k].icon, name: D.angels[k].name, tags: [['sparkle', R[D.angels[k].rule].name]], text: rule(D.angels[k].rule) })).concat([{ icon: 'hand', name: 'De joelhos', text: rule('anjo_joelho') + ` No Céu, a chance de poupar vale ${H.MERCY === 2 ? 'o dobro' : H.MERCY + '×'}.` }]) },
      ...(AoB.SkyUI ? AoB.SkyUI.guide() : []),
      { title: 'Imoralidade celestial', intro: `Cada anjo morto é um nível, até ${H.MAX}.`, entries: [
        { icon: 'skull', name: 'O preço', text: `Por dia, ${pct(H.STEP)} de chance por nível (no máximo ${pct(H.MAX * H.STEP)}) de uma de duas coisas: alguém da cidade parte para cima de você na praça, ou um mercador (Ferraria, Armaria, Mercado Arcano ou Taverna) não vende nada naquele dia. Descansar e vender continuam valendo.` },
        { icon: 'hand', name: 'Como tirar', text: `Poupe ${H.CLEAN} seres diferentes, no Céu ou fora dele: um nível se vai e a conta recomeça. O mesmo rival poupado duas vezes conta uma.` }] },
      ...(Game.dawned(Run.state && Run.state.hero) ? [] : [{ title: 'Quem pode subir', intro: `Só a Vigília desperta (a Chama vai até ${K.FLAME}). Quem não tem linhagem é jurado à Vigília ao beber; quem tem outra precisa renunciar antes.` }]),
    ];
  } });

  // ---------- o Céu ----------
  U.ascend = function () {
    const state = Run.state; if (!Game.heavenWhy(state).ok) return; const at = Run.plazaX, wings = Game.dawned(state.hero);
    if (AoB.Tips) AoB.Tips.done('dawn_awake');          // o aviso manda ir ao Portão: quem já foi não precisa dele
    UI.closeAll(); Run.save(); if (wings) AoB.Audio.play('wings', { vol: 1, rate: 0.7 }); else AoB.Audio.play('chimes', { vol: 0.8 }); AoB.Audio.play('reveal_rare', { vol: 0.6, delay: 0.25 });
    AoB.Engine.go('heaven', { state, slot: Run.slot, arrive: wings, step: !wings, plazaAt: at }, { cx: 0.5, cy: 0.35 });
  };
  /** O cartão no Portão (src/ui/panels.js). null para quem não tem as asas. */
  U.gateCard = function (close) {
    const state = Run.state, hero = state.hero; if (!Game.heavenWhy(state).ok) return null;
    const left = Game.heavenCast(state).filter(a => !a.done).length, gs = Game.graceCheck(state);
    // pelo Último Passo (sem as asas): os anjos recebem, e o cartão diz isso
    if (!Game.dawned(hero)) return el('div', { class: 'card stack gate-sky' }, el('div', { class: 'row' }, el('span', { class: 'lin-ico', html: I().svg('gate', 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'O Último Passo'), el('div', { class: 'item__meta' }, 'O Céu se abre daqui mesmo: sem asas, sem guardião. Os anjos recebem quem chegou andando.')),
      UI.btn('Subir ao Céu', { variant: 'primary', cls: 'btn--sm', icon: 'gate', sfx: 'none', onClick: () => { close(); U.ascend(); } })), U.immoralRow(hero));
    return el('div', { class: 'card stack gate-sky' }, el('div', { class: 'row' }, el('span', { class: 'lin-ico', html: I().svg('wings', 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'Abrir as asas'),
      el('div', { class: 'item__meta' }, gs === 'in' ? 'Os anjos são seus amigos, e o portão da cidade do Céu está aberto.' : gs === 'fault' ? 'Falta o perdão: imoralidade em zero, o sino e os cinco poupados.' : left ? `O Céu tem ${left === 1 ? '1 anjo' : left + ' anjos'} na passagem hoje, e todos atacam. Lá a chance de poupar vale o dobro.` : 'A passagem de hoje está livre. Amanhã há outros anjos.')),
      UI.btn('Subir ao Céu', { variant: 'primary', cls: 'btn--sm', icon: 'wings', sfx: 'none', onClick: () => { close(); U.ascend(); } })), U.immoralRow(hero));
  };
})(typeof window !== 'undefined' ? window : globalThis);
