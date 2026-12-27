/* Covis trancados — telas (a regra mora em src/game/unlocks.js; a estrada em src/scenes/unlock.js).
 * - Taverna, aba "Missões": quem pede, o que pede (as etapas, cada uma com o que paga), aceitar; na de Kharzum, entregar o pedaço
 *   do selo; na missão da Cripta, o caderno com as sílabas e as frases das pedras já lidas.
 * - O minijogo da armadilha: o mesmo ponteiro dos bicos (src/ui/side.js), mas UMA tentativa por vez e com custo: errar dispara.
 * - A porta da Cripta: montar o nome do rei com as sílabas do caderno, na ordem que as frases contam.
 * - A página do guia. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, P = AoB.Panels, Run = AoB.Run;
  const UU = AoB.UnlockUI = {};
  const goldOf = (hero, f) => (f ? Math.max(5, Math.round(Game.duelGoldAt(hero.level) * f / 5) * 5) : 0);

  // ---------- taverna: aba Missões ----------
  /** O cartão de uma missão: quem pede, a história, as etapas (feita / a da vez / depois) e a ação. */
  function questCard(state, id, redraw) {
    const Q = D.unlocks[id], hero = state.hero, u = Game.unlockOf(state, id), open = Game.caveUnlocked(state, id), cur = u ? u.s : -1, ck = Game.unlockCheck(state, id);
    const steps = el('ol', { class: 'jor__steps' });
    Q.steps.forEach((S, k) => {
      const st = open || cur > k ? 'done' : cur === k ? 'now' : 'next';
      let goal = S.goal;
      if (st === 'now' && S.kind === 'stones') goal += ` (${u.got.length}/3)`;
      if (st === 'now' && S.kind === 'traps') goal += ` (${u.got.length}/${S.traps.length})`;
      if (st === 'now' && S.kind === 'sneak' && !Game.unlockSleeperHere(state)) goal = 'A sentinela viu você: o dorminhoco volta a dormir no Círculo de Pedras amanhã.';
      steps.append(el('li', { class: `jor__step is-${st}` },
        el('span', { class: 'jor__n', html: st === 'done' ? I().svg('check', 16) : String(k + 1) }),
        el('div', { class: 'grow' }, el('div', { class: 'jor__name' }, S.name), el('div', { class: 'jor__goal' }, goal)),
        el('div', { class: 'jor__pay' }, UI.chip('star', `+${Game.sideXp(hero, S.xp)} XP`), S.gold ? UI.chip('coin', AoB.fmt(goldOf(hero, S.gold)), 'chip--gold') : null)));
    });
    const card = el('div', { class: `jor${open ? ' is-done' : ''}` },
      el('div', { class: 'jor__h' }, el('span', { html: I().svg(Q.icon, 22) }), Q.name, ' ', UI.chip('lock', D.caves[id].name), ' ', UI.chip('star', `nível ${Q.minLevel}`)),
      el('p', { class: 'jor__pitch' }, el('b', null, Q.giver.name + ': '), open ? Q.end : Q.pitch), steps,
      open ? el('div', { class: 'wanted__stamp' }, 'Aberto') : u ? el('div', { class: 'wanted__stamp wanted__stamp--hunt' }, 'Aceita') : null);
    // o caderno da Cripta: as sílabas e as frases (a ordem está nas frases)
    if (id === 'campos' && u && !open) {
      const sy = Game.unlockSyllables(state);
      card.append(el('div', { class: 'card stack unl__notes' }, el('div', { class: 'item__name' }, 'Caderno do escriba'),
        sy.length ? el('div', { class: 'stack' }, ...sy.map(x => el('div', { class: 'row' }, el('b', { class: 'unl__syl' }, x.syl), el('span', { class: 'item__meta grow' }, `${x.where}: “${x.text.match(/"([^"]+)"/) ? x.text.match(/"([^"]+)"/)[1] : x.text}”`))))
          : el('p', { class: 'prose muted' }, 'Nenhuma pedra lida ainda.')));
    }
    let act;
    if (open) act = el('span', { class: 'muted' }, `O ${D.caves[id].name} está aberto.`);
    else if (!u) act = UI.btn('Aceitar a missão', { variant: 'primary', icon: 'scroll', sfx: 'none', disabled: !ck.ok, why: ck.ok ? '' : ck.why, onClick: () => {
      if (!Game.unlockAccept(state, id)) return; Run.save(); AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('latch', { vol: 0.4, delay: 0.2 });
      UI.toast(`${Q.name}: ${Q.steps[0].goal}`, { icon: Q.icon, ms: 5200 }); if (AoB.Tips) AoB.Tips.first('unlock_quest'); redraw(); } });
    else if (Q.steps[cur] && Q.steps[cur].kind === 'carry' && u.carry && state.world.city === Q.city) act = UI.btn('Entregar o pedaço do selo', { variant: 'primary', icon: 'anvil', sfx: 'none', onClick: async () => {
      const p = Game.unlockDeliver(state); if (!p) return; Run.save(); AoB.bus.emit('gold-changed'); AoB.Audio.play('coin_big', { vol: 0.55 }); AoB.Audio.play('reveal_uncommon', { vol: 0.45, delay: 0.12 });
      if (AoB.Enc) await AoB.Enc.ask({ title: p.name, icon: Q.icon, text: p.story, note: `+${p.xp} XP · +${p.gold} de ouro`, options: [{ id: 'ok', label: 'Seguir', icon: 'advance', primary: true, sfx: 'none' }] });
      if (p.levels && p.levels.length) UI.banner('Nível ' + state.hero.level, 'Pontos para distribuir na Ficha', { kind: 'gold', ms: 1800 });
      redraw(); } });
    else act = el('span', { class: 'muted' }, Q.steps[cur] ? Q.steps[cur].goal : '');
    card.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, act));
    return card;
  }
  /** A aba Missões da taverna: as missões que se pegam aqui e, numa linha, onde está cada uma das cinco. */
  P.unlockBox = function (state, redraw) {
    const box = el('div', { class: 'stack' }), here = Game.unlockHere(state);
    box.append(el('p', { class: 'prose muted' }, here.length ? 'Os covis da estrada estão trancados. Quem sabe abrir cada um bebe nas tavernas. Sem prazo; só a etapa da vez aparece no caminho.'
      : 'Ninguém aqui tem trabalho assim. As missões que abrem os covis ficam nas tavernas do Porto, de Sylvaneth, de Kharzum e de Gorkhal.'));
    for (const id of here) box.append(questCard(state, id, redraw));
    const all = D.unlockOrder.map(id => { const u = Game.unlockOf(state, id), open = Game.caveUnlocked(state, id), Q = D.unlocks[id];
      return UI.chip(open ? 'check' : u ? Q.icon : 'lock', `${D.caves[id].name}: ${open ? 'aberto' : u ? `etapa ${u.s + 1} de ${Q.steps.length}` : `${D.cities[Q.city].name}, nível ${Q.minLevel}`}`); });
    box.append(el('div', { class: 'row', style: { gap: '.35rem', flexWrap: 'wrap' } }, ...all));
    return box;
  };

  // ---------- a armadilha ----------
  /** Uma tentativa: o ponteiro vai e volta; parar na faixa trava a mola. → Promise<true | false | null (afastou-se)> */
  UU.trapGame = function (T, i, state) {
    return new Promise(res => {
      const assist = !!AoB.Settings.get('assist'), w = T.band * (assist ? 1.5 : 1), r = AoB.makeRng((AoB.hashStr(`${state.seed}|armadilha|${i}|${state.world.day}|${state.hero.hpf}`) >>> 0) || 1);
      const c = +(r.float(0.25, 0.75)).toFixed(3);
      const zone = el('div', { class: 'job__zone' }), needle = el('div', { class: 'job__needle' }), track = el('div', { class: 'job__track' }, zone, needle);
      const note = el('p', { class: 'prose muted job__note' }, 'Espere o ponteiro entrar na faixa e trave.');
      zone.style.left = ((c - w / 2) * 100) + '%'; zone.style.width = (w * 100) + '%';
      let p = 0, dir = 1, last = performance.now(), raf = 0, done = false, wait = 0.6;
      const trail = AoB.trail();
      const fin = v => { if (done) return; done = true; g.cancelAnimationFrame(raf); res(v); };
      const go = UI.btn('Travar!', { variant: 'primary', icon: 'hand', sfx: 'none' }); UI.onPress(go, ts => press(ts));
      const back = UI.btn('Afastar-se', { variant: 'quiet', icon: 'retreat', onClick: () => { fin(null); h.close(); } });
      const h = UI.open({ id: 'trap', title: T.name, icon: 'leaf', width: '30rem', cls: 'panel--small', closable: false,
        body: el('div', { class: 'stack job' }, el('p', { class: 'prose' }, T.text), track, note), footer: [back, go] });
      function frame(now) {
        if (!track.isConnected) return fin(null); raf = g.requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now; if (done) return;
        if (wait > 0) { wait -= dt; return; }
        p += dir * T.speed * 2 * dt; if (p >= 1) { p = 2 - p; dir = -1; } else if (p <= 0) { p = -p; dir = 1; }
        needle.style.left = (p * 100) + '%'; trail.push(now, p);
      }
      function press(ts) {
        const seen = trail.seen(ts);
        if (done || wait > 0 || !seen.length) return;
        const at = seen.find(q => Math.abs(q - c) <= w / 2), ok = at !== undefined; if (ok) needle.style.left = (at * 100) + '%';
        zone.classList.add(ok ? 'is-hit' : 'is-miss'); wait = 99;
        note.textContent = ok ? 'A mola trava. Desarmada.' : 'A mola escapa!';
        AoB.Audio.play(ok ? 'latch' : 'trap_trigger', { vol: ok ? 0.6 : 0.7 });
        g.setTimeout(() => { h.close(); fin(ok); }, ok ? 500 : 380);
      }
      UI.pressKeys(h.el, press); UI.onPress(track, press);
      raf = g.requestAnimationFrame(frame);
    });
  };

  // ---------- a porta da Cripta ----------
  /** Montar o nome: as sílabas do caderno viram botões; tocar na ordem, "Dizer o nome". → Promise<['AR','TA','MON'] | null> */
  UU.nameDoor = function (state) {
    return new Promise(res => {
      const sy = Game.unlockSyllables(state), pick = [], N = D.unlocks.campos.steps[1].answer.length;
      let done = false; const fin = v => { if (!done) { done = true; res(v); } };
      const slots = el('div', { class: 'row unl__slots' }), btns = el('div', { class: 'row unl__keys' });
      const notes = el('div', { class: 'stack' }, ...sy.map(x => el('div', { class: 'item__meta' }, el('b', null, x.syl + ' · '), x.text.match(/"([^"]+)"/) ? `“${x.text.match(/"([^"]+)"/)[1]}”` : x.text)));
      const say = UI.btn('Dizer o nome', { variant: 'primary', icon: 'skull', sfx: 'none', onClick: () => { if (pick.length === N) { fin(pick.slice()); h.close(); } } });
      const clear = UI.btn('Apagar', { variant: 'quiet', icon: 'close', onClick: () => { pick.length = 0; draw(); } });
      function draw() {
        slots.innerHTML = ''; for (let k = 0; k < N; k++) slots.append(el('span', { class: 'unl__slot' + (pick[k] ? ' is-set' : '') }, pick[k] || '·'));
        btns.innerHTML = ''; for (const x of sy) btns.append(UI.btn(x.syl, { variant: 'ghost', disabled: pick.includes(x.syl) || pick.length >= N, onClick: () => { pick.push(x.syl); AoB.Audio.play('step_stone', { vol: 0.4, rate: 1 + pick.length * 0.08 }); draw(); } }));
        if (pick.length === N) say.removeAttribute('aria-disabled'); else say.setAttribute('aria-disabled', 'true');
      }
      const h = UI.open({ id: 'kingname', title: 'A porta sem fechadura', icon: 'skull', width: '30rem', cls: 'panel--small', onClose: () => fin(null),
        body: el('div', { class: 'stack' }, el('p', { class: 'prose' }, '"Diga meu nome e a pedra cede." Errar a ordem solta um sopro frio das frestas.'), notes, slots, btns), footer: [clear, say] });
      draw();
    });
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'chaves', label: 'Covis trancados', icon: 'lock', order: 61.4, build() {
    const U = Game.UNLOCK, pct = f => Math.round(f * 100) + '%';
    return [
      { title: 'Por que estão fechados', intro: 'Cada covil da estrada tem um motivo para estar fechado: uma grade, uma porta sem fechadura, raízes, um selo partido, um portão de ossos. Alguém na taverna da cidade daquela terra sabe como abrir (aba Missões). Cada missão pede um nível mínimo e não tem prazo.',
        entries: D.unlockOrder.map(id => { const Q = D.unlocks[id]; return { icon: Q.icon, name: `${D.caves[id].name}: ${Q.name}`, tags: [['pin', `Taverna de ${D.cities[Q.city].name}`], ['star', `Nível ${Q.minLevel}`]], text: Q.sealed }; }) },
      { title: 'O que cada uma pede', intro: 'Nenhuma se repete: cada missão tem um jeito próprio de resolver.', steps: [
        { icon: 'drop', name: 'A Senha da Maré', text: 'De noite (20h às 6h), o vigia da enseada vende a senha da grade. Pague ou lute por ela.' },
        { icon: 'skull', name: 'O Nome do Rei', text: `Três pedras-marco em três lugares (estrada da costa, pé da placa do meio, Floresta Ancestral) guardam uma sílaba cada e uma pista da ordem. Errar o nome na porta custa ${pct(U.WRONG)} da vida.` },
        { icon: 'leaf', name: 'As Armadilhas da Trilha', text: `Pare o ponteiro na faixa para travar a mola. Cada armadilha é mais difícil; a que dispara tira ${pct(U.SNAP)} da vida e continua armada.` },
        { icon: 'anvil', name: 'O Selo de Kharzum', text: 'Vença o chefe dos desertores e leve o pedaço do selo até a taverna de Kharzum. Um desertor vem buscar no caminho, e perder qualquer luta fora da arena com o selo no bolso devolve o selo ao acampamento.' },
        { icon: 'flame', name: 'O Osso-Sinete', text: 'Ande só quando a sentinela olhar para o outro lado; parado, ela não vê você. Correndo, ela percebe mais rápido; de noite, enxerga menos longe. Montado, não dá para chegar escondido. Vista, o dorminhoco foge até o dia seguinte.' }] },
      { title: 'O que rende', intro: 'Cada etapa paga uma parte de um nível e ouro, uma vez; abrir o covil paga mais e dá +2 de renome. A jornada de cada cidade termina no covil dela, então só pode ser aceita no Quadro com o covil aberto. A Floresta Ancestral e as construções das cidades não têm tranca.' },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
