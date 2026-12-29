/* O que o jogador VÊ das fontes de experiência fora da escada (regras em src/game/side.js):
 * - Mestre de Estilos, aba "Treino": paga, passa 6 horas, 30% de um nível, uma vez por dia;
 * - Quadro, aba "Procurado": o cartaz da semana, com o retrato pintado de quem se procura; aceito, ele espera no beco de noite;
 * - Quadro, aba "Bicos": minijogo de ritmo (parar o ponteiro na faixa), 2 por dia, de dia;
 * - Arena, aba "Torneio": 3 lutas seguidas sem descanso, uma vez por semana;
 * - descobertas: um aviso com a experiência na primeira vez em cada cidade, terra da estrada e na floresta.
 * Cada painel diz custo, tempo e prêmio ANTES de o jogador decidir. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, P = AoB.Panels, Run = AoB.Run, R = () => AoB.Render;
  const S = () => Game.SIDE, doc = g.document;
  const SideUI = AoB.SideUI = {};

  // nível novo vindo de fora da luta: a mesma faixa e o mesmo som da tela de resultado
  function levelUp(levels, delay) {
    if (!levels || !levels.length) return;
    g.setTimeout(() => { AoB.Audio.play('levelup', { vol: 1 }); UI.banner(`Nível ${levels[levels.length - 1]}`, 'Você ficou mais forte', { kind: 'gold', ms: 1800 }); AoB.bus.emit('world-changed'); }, delay || 0);
  }
  SideUI.levelUp = levelUp;

  // ---------- descobertas ----------
  /** Aviso de descoberta (null não faz nada). delay: espera a faixa da cidade ou da terra sair primeiro (uma faixa por vez). */
  // Se a cena mudou durante a espera (entrou numa luta logo ao chegar), sai só o aviso pequeno, com o nível nele: a dica de primeira
  // vez e a faixa de nível no meio da apresentação do rival tampavam o nome dele (e a dica ficava valendo na luta).
  SideUI.discovered = function (d, delay) {
    if (!d) return;
    const scene = AoB.Engine.sceneId;
    g.setTimeout(() => {
      const same = AoB.Engine.sceneId === scene, lv = d.levels && d.levels.length ? ` · Nível ${d.levels[d.levels.length - 1]}` : '';
      UI.toast((d.xp ? `Descoberta: ${d.name} · +${d.xp} de experiência` : `Descoberta: ${d.name}`) + (same ? '' : lv), { icon: d.icon, kind: 'good', ms: 4200 });
      AoB.Audio.play('reveal_uncommon', { vol: 0.55 }); AoB.bus.emit('world-changed');
      if (!same) return;
      if (AoB.Tips) AoB.Tips.first('discovery');
      levelUp(d.levels, 900);
    }, delay == null ? 0 : delay);
  };

  // ---------- lutar a partir de um painel (procurado, torneio) ----------
  function fightNow(foe, back) {
    const state = Run.state; UI.closeAll(); Run.save();
    return AoB.Engine.go('combat', { state, foe, slot: Run.slot, assist: !!AoB.Settings.get('assist'), ret: back }, { cx: 0.5, cy: 0.55 });
  }
  const toPlaza = at => AoB.Engine.go('plaza', { state: Run.state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 });
  const placeX = id => { const p = R().Plaza.PLACES.find(q => q.id === id); return p ? p.x : undefined; };

  // ---------- treino com o mestre ----------
  P.trainBox = function (redraw) {
    const state = Run.state, hero = state.hero, c = Game.trainCheck(state), box = el('div', { class: 'stack' });
    const npc = (D.npcs[state.world.city] || {}).trainer;
    box.append(el('p', { class: 'prose' }, npc ? el('b', null, npc.name + ': ') : null, 'Seis horas no pátio, só nós dois. Você sai sabendo o que fez de errado nas últimas lutas.'));
    const need = Game.xpToNext(hero.level), bar = UI.bar('xp'); UI.setBar(bar, hero.xp, need, `${hero.xp} / ${need} XP`);
    box.append(el('div', { class: 'card stack' },
      el('div', { class: 'row' }, el('span', { class: 'item__ico', html: I().svg('book', 24) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'Treino particular'), el('div', { class: 'item__meta' }, `Uma vez por dia. Passa ${S().TRAIN_HOURS} horas. Vale ${Game.lvlPct(S().TRAIN_XP)}% de um nível.`)),
        UI.chip('coin', AoB.fmt(c.cost), 'chip--gold'), UI.chip('star', `+${c.xp} XP`), UI.chip('hourglass', `${S().TRAIN_HOURS} h`)),
      el('div', null, bar)));
    const go = UI.btn('Treinar', { variant: 'primary', icon: 'book', sfx: 'none', disabled: !c.ok, why: c.why, onClick: () => {
      const r = Game.train(state); if (!r) return;
      AoB.Audio.play('swing_heavy', { vol: 0.6 }); AoB.Audio.play('clash', { vol: 0.45, delay: 0.25 }); AoB.Audio.play('coin', { vol: 0.5, delay: 0.5 });
      Run.save(); AoB.bus.emit('gold-changed'); AoB.bus.emit('world-changed');
      UI.toast(`Treino: −${r.cost} de ouro, +${r.xp} de experiência. Agora são ${AoB.pad(Math.floor(state.world.time), 2)}h.`, { icon: 'book', kind: 'good' });
      levelUp(r.levels, 300); redraw();
    } });
    box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, c.ok ? null : el('span', { class: 'muted grow' }, c.why), go));
    box.append(el('p', { class: 'prose muted' }, 'O preço acompanha o que um duelo do seu nível paga. Uma vez por dia; a arena continua sem limite.'));
    return box;
  };

  // ---------- cartaz de procurado ----------
  // retrato pintado uma vez (sem laço): o mesmo boneco que vai aparecer na luta
  function posterFace(foe) {
    const cv = el('canvas', { class: 'wanted__face', width: 220, height: 190, 'aria-hidden': 'true' });
    g.requestAnimationFrame(() => {
      if (!cv.isConnected) return; const c = cv.getContext('2d'), dpr = Math.min(2, g.devicePixelRatio || 1), w = cv.clientWidth || 110, h = cv.clientHeight || 95;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const f = Game.fighterFromFoe(foe), pup = new (R().Puppet)({ look: foe.look, origin: foe.origin, style: f.style, equip: R().equipLook(f.equip, null, null), facing: 1 });
      // só a cabeça e os ombros, como num cartaz: o boneco grande e a metade de baixo fora do quadro
      pup.scale = h / 58; pup.x = pup.px = pup.tx = w / 2; pup.y = h * 2.35; pup.update(0);
      c.fillStyle = '#d9c29a'; c.fillRect(0, 0, w, h); pup.draw(c, 1);
      c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(150,110,60,.38)'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    });
    return cv;
  }
  P.wantedBox = function (redraw) {
    const state = Run.state, W = Game.wantedOf(state), box = el('div', { class: 'stack' }), foe = W.foe, ela = foe.sex === 'f';
    box.append(el('p', { class: 'prose muted' }, `Um cartaz por semana em cada cidade. Quem aceita encontra ${ela ? 'a procurada' : 'o procurado'} no beco, depois das 20h. O cartaz vale até o dia ${W.until}.`));
    const cls = D.weaponClasses[foe.weapon.split('_')[1]];
    const stamp = W.st === 'done' ? el('div', { class: 'wanted__stamp' }, 'Pago') : W.st === 'hunt' ? el('div', { class: 'wanted__stamp wanted__stamp--hunt' }, 'Aceito') : null;
    box.append(el('div', { class: `wanted${W.st === 'done' ? ' is-done' : ''}` },
      el('div', { class: 'wanted__h' }, ela ? 'Procurada' : 'Procurado'), posterFace(foe),
      el('div', { class: 'wanted__name' }, foe.name),
      el('div', { class: 'wanted__crime' }, `Por ${W.crime}. Nível ${W.lv} · ${cls ? cls.name : 'arma'}.`), P.foeRead(foe),
      el('div', { class: 'wanted__pay' }, el('span', { html: I().svg('coin', 18) }), `${AoB.fmt(W.gold)} de recompensa`, el('small', null, `+${Game.sideXp(state.hero, S().WANTED_XP)} XP, além do que a luta paga`)),
      stamp));
    let act;
    if (W.st === 'open') act = UI.btn('Aceitar o cartaz', { variant: 'primary', icon: 'scroll', sfx: 'none', onClick: () => {
      Game.wantedAccept(state); Run.save(); AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('latch', { vol: 0.4, delay: 0.2 });
      UI.toast(`Cartaz aceito. ${ela ? 'Ela' : 'Ele'} aparece no beco depois das 20h.`, { icon: 'moon' }); if (AoB.Tips) AoB.Tips.first('wanted'); redraw(); } });
    else if (W.st === 'hunt') act = el('span', { class: 'muted' }, 'No beco, no fim da rua, depois das 20h.');
    else act = el('span', { class: 'muted' }, `Recompensa paga. Novo cartaz no dia ${W.until}.`);
    box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, act));
    return box;
  };
  // ---------- jornada da cidade (aba do Quadro; a regra mora em src/game/journey.js) ----------
  /** A carta da jornada desta cidade: o pedido, os quatro capítulos (feito, da vez, por vir), o que cada um paga e a relíquia do fim. */
  P.journeyBox = function (redraw) {
    const state = Run.state, city = state.world.city, JD = D.journeys[city], J = Game.JOURNEY, box = el('div', { class: 'stack' });
    if (!JD) { box.append(el('p', { class: 'prose muted' }, 'Esta cidade não tem jornada.')); return box; }
    const j = Game.journeyOf(state, city), cur = j ? j.ch : -1, hero = state.hero, relic = D.item(JD.relic);
    const gold = k => Math.max(5, Math.round(Game.duelGoldAt(hero.level) * J.GOLD[k] / 5) * 5);
    box.append(el('p', { class: 'prose muted' }, 'Uma história por cidade, em quatro capítulos: três na estrada que sai daqui (ou chega aqui) e o último no covil desta terra. Sem prazo; só a parada da vez aparece no caminho.'));
    const steps = el('ol', { class: 'jor__steps' });
    JD.ch.forEach((C, k) => {
      const st = cur > k ? 'done' : cur === k ? 'now' : 'next';
      steps.append(el('li', { class: `jor__step is-${st}` },
        el('span', { class: 'jor__n', html: st === 'done' ? I().svg('check', 16) : String(k + 1) }),
        el('div', { class: 'grow' }, el('div', { class: 'jor__name' }, C.name), el('div', { class: 'jor__goal' }, C.goal)),
        el('div', { class: 'jor__pay' }, UI.chip('star', `${Game.lvlPct(J.XP[k])}% de nível`), UI.chip('coin', AoB.fmt(gold(k)), 'chip--gold'))));
    });
    const done = cur >= J.CH;
    box.append(el('div', { class: `jor${done ? ' is-done' : ''}` },
      el('div', { class: 'jor__h' }, el('span', { html: I().svg(JD.icon, 22) }), JD.name),
      el('p', { class: 'jor__pitch' }, el('b', null, JD.giver + ': '), JD.pitch), steps,
      relic ? el('div', { class: 'jor__relic rar--legend' }, el('span', { class: 'item__ico', html: I().svg('charm', 24) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Relíquia: ${relic.name}`), el('div', { class: 'item__meta' }, relic.blurb))) : null,
      done ? el('div', { class: 'wanted__stamp' }, 'Feita') : cur >= 0 ? el('div', { class: 'wanted__stamp wanted__stamp--hunt' }, 'Aceita') : null));
    let act;
    // a jornada termina no covil da cidade: com ele trancado (src/game/unlocks.js), o botão diz de quem é a missão que abre
    const cid = D.cityBiome[city], shut = !!Game.caveUnlocked && !Game.caveUnlocked(state, cid) && !!D.unlocks[cid];
    const why = shut ? `O último capítulo é no fundo do ${D.caves[cid].name}, que está trancado. Quem abre: missão "${D.unlocks[cid].name}", na taverna de ${D.cities[D.unlocks[cid].city].name}.` : '';
    if (!j && shut) box.append(el('p', { class: 'prose muted' }, why));
    if (!j) act = UI.btn('Aceitar a jornada', { variant: 'primary', icon: 'scroll', sfx: 'none', disabled: shut, why, onClick: () => {
      if (!Game.journeyAccept(state, city)) return; Run.save(); AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('latch', { vol: 0.4, delay: 0.2 });
      UI.toast(`${JD.name}: a primeira pista fica na estrada que sai daqui.`, { icon: JD.icon }); if (AoB.Tips) AoB.Tips.first('journey'); redraw(); } });
    else if (done) act = el('span', { class: 'muted' }, JD.end);
    else act = el('span', { class: 'muted' }, cur < J.ROAD_CH ? 'Na estrada que sai daqui (para qualquer cidade) ou que chega aqui: a parada fica antes do covil desta terra.' : `No fundo do ${D.caves[D.cityBiome[city]].name}.`);
    box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, act));
    // as outras jornadas, em uma linha: onde cada uma parou
    const others = D.cityOrder.filter(c => c !== city && D.journeys[c]).map(c => { const o = Game.journeyOf(state, c); return UI.chip(o && o.ch >= J.CH ? 'check' : D.journeys[c].icon, `${D.cities[c].name}: ${!o ? 'não aceita' : o.ch >= J.CH ? 'feita' : `capítulo ${o.ch + 1} de ${J.CH}`}`, o && o.ch >= J.CH ? 'chip--gold' : ''); });
    if (others.length) box.append(el('div', { class: 'row', style: { gap: '.35rem', flexWrap: 'wrap' } }, ...others));
    return box;
  };
  /** O cartão do procurado dentro do beco (só com o cartaz aceito). */
  P.wantedStreet = function (h) {
    const state = Run.state, here = Game.wantedHere(state); if (!here) return null;
    const W = here.W, foe = W.foe, ela = foe.sex === 'f';
    if (!here.night) return el('div', { class: 'card row' }, el('span', { class: 'item__ico', html: I().svg('skull', 22) }),
      el('p', { class: 'prose muted grow', style: { margin: 0 } }, `${foe.name} não está aqui de dia. Volte depois das 20h.`));
    const go = UI.btn('Enfrentar', { variant: 'danger', cls: 'btn--sm', icon: 'sword', onClick: () => { if (h) h.close(); const at = placeX('beco'); fightNow(foe, () => toPlaza(at)); } });
    return el('div', { class: 'card row wanted-here' }, el('span', { class: 'item__ico', html: I().svg('skull', 24) }),
      el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${foe.name} está ${ela ? 'encostada' : 'encostado'} na parede`), el('div', { class: 'item__meta' }, `Nível ${foe.level}. Recompensa do cartaz: ${AoB.fmt(W.gold)} de ouro.`), P.foeRead(foe)), go);
  };

  // ---------- bicos (minijogo) ----------
  P.jobsBox = function (redraw) {
    const state = Run.state, hero = state.hero, J = D.jobs[state.world.city], c = Game.jobCheck(state), box = el('div', { class: 'stack' });
    if (!J) { box.append(el('p', { class: 'prose muted' }, 'Ninguém contrata nesta cidade.')); return box; }
    const best = Game.jobReward(hero, S().JOB_TRIES);
    box.append(el('div', { class: 'card stack' },
      el('div', { class: 'row' }, el('span', { class: 'item__ico', html: I().svg(J.icon, 24) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, J.name), el('div', { class: 'item__meta' }, J.text)),
        UI.chip('hourglass', `${S().JOB_HOURS} h`)),
      el('div', { class: 'row', style: { flexWrap: 'wrap', gap: '.35rem' } },
        UI.chip('coin', `${S().jobGold(hero.level)} por acerto`, 'chip--gold'), UI.chip('star', `até +${best.xp} XP`), UI.chip('check', `${S().JOB_TRIES} tentativas`),
        UI.chip('sun', c.left ? `${c.left} de ${S().JOBS_PER_DAY} hoje` : 'Nenhum hoje', c.left ? '' : 'is-dim'))));
    const why = c.ok ? null : c.why;
    box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, why ? el('span', { class: 'muted grow' }, why) : null,
      UI.btn('Trabalhar', { variant: 'primary', icon: J.icon, disabled: !!why, why, onClick: () => P.jobGame(redraw) })));
    box.append(el('p', { class: 'prose muted' }, 'Pare o ponteiro dentro da faixa dourada: botão, espaço ou um toque. A faixa encolhe e o ponteiro acelera a cada tentativa. Paga por acerto.'));
    return box;
  };
  /** O minijogo: 5 tentativas, ponteiro que vai e volta; o resultado chama Game.jobDone. */
  P.jobGame = function (redraw) {
    const state = Run.state, J = D.jobs[state.world.city], rounds = Game.jobRounds(state), assist = !!AoB.Settings.get('assist');
    if (assist) for (const r of rounds) r.w = +(r.w * 1.5).toFixed(3);            // modo assistido: faixa 50% mais larga
    const zone = el('div', { class: 'job__zone' }), needle = el('div', { class: 'job__needle' }), track = el('div', { class: 'job__track' }, zone, needle);
    const pips = el('div', { class: 'job__pips' }), note = el('p', { class: 'prose muted job__note' }, 'Espere o ponteiro entrar na faixa.');
    for (let i = 0; i < rounds.length; i++) pips.append(el('i'));
    const btn = UI.btn('Agora!', { variant: 'primary', icon: J.icon, sfx: 'none' }); UI.onPress(btn, ts => press(ts));
    const h = UI.open({ id: 'job', title: J.name, icon: J.icon, width: '30rem', cls: 'panel--small', closable: false, body: el('div', { class: 'stack job' }, track, pips, note), footer: [btn] });
    let i = 0, hits = 0, p = 0, dir = 1, last = performance.now(), wait = 0.5, raf = 0, done = false;
    const trail = AoB.trail();
    const setZone = () => { const r = rounds[i]; trail.clear(); zone.style.left = ((r.c - r.w / 2) * 100) + '%'; zone.style.width = (r.w * 100) + '%'; zone.classList.remove('is-hit', 'is-miss'); };
    setZone();
    function frame(now) {
      if (!track.isConnected) return; raf = g.requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (done) return;                                        // acabou: o ponteiro para (não há rodada 6 para ler)
      if (wait > 0) { wait -= dt; return; }
      p += dir * rounds[i].speed * 2 * dt;                    // speed: idas e voltas por segundo
      if (p >= 1) { p = 2 - p; dir = -1; } else if (p <= 0) { p = -p; dir = 1; }
      needle.style.left = (p * 100) + '%'; trail.push(now, p);
    }
    function press(ts) {
      const seen = trail.seen(ts);
      if (done || wait > 0 || !seen.length) return;
      const r = rounds[i], at = seen.find(q => Game.jobHit(r, q)), ok = at !== undefined;
      if (ok) { p = at; needle.style.left = (p * 100) + '%'; }   // o ponteiro para onde valeu: o que se vê é o que foi julgado
      pips.children[i].classList.add(ok ? 'is-hit' : 'is-miss'); zone.classList.add(ok ? 'is-hit' : 'is-miss');
      AoB.Audio.play(ok ? J.hit : J.miss, { vol: ok ? 0.7 : 0.5, rate: ok ? 1 + i * 0.04 : 0.9 });
      if (ok) { hits++; AoB.Audio.play('coin', { vol: 0.35, delay: 0.08 }); }
      note.textContent = ok ? 'Na marca!' : 'Fora da faixa.';
      i++; wait = 0.55;
      if (i >= rounds.length) { done = true; g.setTimeout(finish, 600); return; }
      g.setTimeout(() => { if (track.isConnected) { setZone(); note.textContent = `Tentativa ${i + 1} de ${rounds.length}.`; } }, 500);
    }
    function finish() {
      g.cancelAnimationFrame(raf); const r = Game.jobDone(state, hits); h.close(); if (!r) return;
      Run.save(); AoB.bus.emit('gold-changed'); AoB.bus.emit('world-changed');
      AoB.Audio.play(r.gold ? 'coin_big' : 'ui_deny', { vol: 0.6 });
      UI.toast(r.hits ? `${r.hits} de ${S().JOB_TRIES} acertos: +${r.gold} de ouro, +${r.xp} de experiência.` : 'Nenhum acerto: o patrão não pagou. As horas passaram do mesmo jeito.', { icon: r.hits ? 'coin' : 'close', kind: r.hits ? 'good' : 'bad', ms: 4200 });
      levelUp(r.levels, 400); if (redraw) redraw();
    }
    UI.pressKeys(h.el, press); UI.onPress(track, press);
    raf = g.requestAnimationFrame(frame);
    return h;
  };

  // ---------- torneio da semana ----------
  function tourFight(foe) {
    const back = what => {
      const T = Game.tourOf(Run.state);
      if (what === 'next' && T.st === 'on') return tourFight(T.foes[T.round]);
      if (T.st === 'on' && Game.tourQuit(Run.state)) { Run.save(); UI.toast('Você saiu do torneio. A inscrição fica com a arena.', { icon: 'flag' }); }
      return toPlaza();
    };
    return fightNow(foe, back);
  }
  P.tourBox = function () {
    const state = Run.state, hero = state.hero, c = Game.tourCheck(state), T = c.T, box = el('div', { class: 'stack' });
    box.append(el('p', { class: 'prose muted' }, `Uma vez por semana. Três lutas seguidas: a vida não volta entre elas (as poções valem). Perder uma tira você do torneio, sem multa. Abre de novo no dia ${T.until}.`));
    const list = el('div', { class: 'tour' });
    T.foes.forEach((f, k) => {
      const cls = D.weaponClasses[f.weapon.split('_')[1]], st = T.st === 'won' || k < T.round ? 'won' : T.st === 'on' && k === T.round ? 'now' : T.st === 'out' && k === T.round ? 'lost' : 'next';
      list.append(el('div', { class: `tour__step is-${st}` }, el('span', { class: 'tour__n' }, st === 'won' ? el('span', { html: I().svg('check', 16) }) : String(k + 1)),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, f.name, f.champion ? ' ' : '', f.champion ? UI.chip('crown', 'Campeão', 'chip--gold') : null),
          el('div', { class: 'item__meta' }, `Nível ${f.level} · ${cls ? cls.name : 'arma'}`), P.foeRead(f))));
    });
    box.append(list);
    box.append(el('div', { class: 'row', style: { flexWrap: 'wrap', gap: '.35rem' } }, UI.chip('coin', `Inscrição ${AoB.fmt(T.fee)}`), UI.chip('trophy', `Prêmio ${AoB.fmt(T.gold)} de ouro`, 'chip--gold'), UI.chip('star', `+${T.xp} XP no fim`)));
    const label = c.resume ? `Próxima luta (${T.round + 1} de ${Game.TOUR_ROUNDS})` : 'Inscrever-se';
    box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, c.ok ? null : el('span', { class: 'muted grow' }, c.why),
      UI.btn(label, { variant: 'primary', icon: 'trophy', disabled: !c.ok, why: c.why, onClick: () => {
        const f = Game.tourStart(state); if (!f) return;
        if (!c.resume) { AoB.Audio.play('coin', { vol: 0.6 }); AoB.bus.emit('gold-changed'); if (AoB.Tips) AoB.Tips.first('tour'); }
        tourFight(f);
      } })));
    void hero; return box;
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'fora', label: 'Fora da arena', icon: 'star', order: 62, build() {
    const X = S(), pct = f => Game.lvlPct(f) + '%';
    return [
      { title: 'Experiência fora da arena', intro: 'Os duelos rápidos não têm limite; estes têm (por dia ou por semana), mas pagam bem pelo tempo que tomam e não têm o teto da liga: é por aqui que se passa do nível dela. Os valores são uma fração de um nível, então valem o mesmo no começo e no fim.', entries: [
        { icon: 'star', name: 'Treino com o mestre', tags: [['hourglass', `${X.TRAIN_HOURS} h`], ['star', pct(X.TRAIN_XP) + ' de um nível']], text: 'Mestre de Estilos, aba Treino. Uma vez por dia. Custa uma vez e meia o ouro de um duelo Normal do seu nível.' },
        { icon: 'hammer', name: 'Bicos', tags: [['hourglass', `${X.JOB_HOURS} h`], ['check', `${X.JOBS_PER_DAY} por dia`]], text: `Quadro da Cidade, aba Bicos. Pare o ponteiro na faixa dourada ${X.JOB_TRIES} vezes: cada acerto paga ouro e ${pct(X.JOB_XP)} de um nível. Só de dia (6h às 20h). Cada cidade tem o seu ofício.` },
        { icon: 'skull', name: 'Cartaz de procurado', tags: [['scroll', 'um por semana em cada cidade'], ['star', pct(X.WANTED_XP) + ' de um nível']], text: 'Quadro da Cidade, aba Procurado. Aceite e procure no Beco depois das 20h. A pessoa do cartaz é 2 níveis acima de você. A recompensa vem por cima do que a luta paga.' },
        { icon: 'crown', name: 'Torneio da semana', tags: [['trophy', '3 lutas'], ['star', pct(X.TOUR_XP) + ' de um nível no fim']], text: 'Arena, aba Torneio. Inscrição paga, três lutas seguidas (do seu nível ao nível +2) e a vida não volta entre elas. Perder tira você do torneio sem multa. Uma vez por semana.' },
        { icon: 'flag', name: 'Descobertas', tags: [['pin', 'cidade ' + pct(X.DISC.city)], ['flag', 'terra da estrada ' + pct(X.DISC.biome)], ['tree', 'floresta ' + pct(X.DISC.forest)]], text: 'A primeira vez em cada cidade, em cada terra da estrada e na Floresta Ancestral. A lista abaixo mostra o que falta.' }] },
    ].concat(Run.state ? [{ title: 'Suas descobertas', intro: `${Game.discList(Run.state).filter(d => d.found).length} de ${Game.discList(Run.state).length} lugares.`,
      entries: Game.discList(Run.state).map(d => ({ icon: d.found ? d.icon : 'lock', name: d.found ? d.name : '???', cls: d.found ? '' : 'is-dim', tags: [[d.found ? 'check' : 'search', d.found ? 'visto' : 'falta']] })) }] : []);
  } });
})(typeof window !== 'undefined' ? window : globalThis);
