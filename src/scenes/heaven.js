/* O Céu — a cena andável (regras: src/game/heaven.js; desenho: src/render/heaven.js). Sobe-se pelo Portão da cidade com as asas do
 * Cálice (src/ui/dawn.js). Uma passagem de mármore, cinco anjos por dia e um portão no fim:
 *  - todo anjo que ainda não foi respondido vem para cima quando vê o herói, e voa mais rápido do que ele corre: não dá para passar
 *    correndo. O Arqueiro espera no alto e desce em mergulho;
 *  - o anjo poupado fica de joelhos onde caiu e fala; do morto sobram as penas e o halo. A escolha de cada luta continua à vista;
 *  - perder é cair: o herói acorda na praça. Sem ninguém na passagem, o portão ouve a oração, que cura e paga em Lágrimas;
 *  - o portão só ABRE para quem os anjos aceitam (src/game/grace.js): poupar os cinco, ou zerar a imoralidade, tocar o Sino do Perdão
 *    e poupar os cinco que voltam para testar. Atrás dele fica a cidade (src/scenes/skycity.js). Aceito, a passagem vira amiga.
 * Mesmo jeito de andar da praça e das subregiões: teclas, joystick ou um toque no destino; usar de perto. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, DIVE_SPD = 440, SEE = 470, TOUCH = 78, CAM_EASE = 5, EXIT_X = 150;
  const HAIL = ['Entre. A casa é sua também.', 'Você voltou. A cidade perguntou por você.', 'Baixe a arma. Aqui ninguém mais levanta a mão contra você.', 'Se precisar de asas emprestadas, chame.'];
  const LIFT = { lanca: 0, espada: 0, arco: 92 };
  const THANKS = ['Você teve a lâmina no meu pescoço. E abriu a mão.', 'Vou contar aos outros que o osso também perdoa.', 'Passe. Ninguém mais vai te parar aqui hoje.', 'Eu não sabia que quem cava também levanta.'];

  AoB.Scenes.heaven = function () {
    const S = { id: 'heaven' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels, K = Game.HEAVEN, HV = R.Heaven, W = K.W;
    let state, view, hero, angels = [], w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, time = 0, grace = 0, plazaAt = null, drop = 0, praying = 0, wind = 0;
    let hud = {}, cleanups = [], say = null, drawList = [], leaving = false, shown = '';

    const heroEquip = () => R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes);
    function makeAngels() {
      angels = []; view.done = [];
      const mine = Game.welcomed(state.hero);
      for (const a of Game.heavenCast(state)) {
        if (a.done === 'k' && !mine) { view.done.push(a.x); continue; }
        const def = Object.assign(Game.heavenFoe(state, a.i), { charged: true }), pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: null, offhand: null }), facing: -1, scale: 1 });
        pup.driven = true; pup.x = pup.px = pup.tx = a.x; pup.y = HV.WALK; const spared = mine || a.done === 's', kneel = spared && !mine;      // aceito: ficam de pé no posto, e ninguém ataca
        pup.kneeling = kneel; if (kneel) pup._knee = 1; pup.lift = spared && !(mine && LIFT[a.kind]) ? 0 : LIFT[a.kind] || 0;
        angels.push({ i: a.i, kind: a.kind, def, pup, spared, friend: mine, home: a.x, seen: false, locked: false });
      }
      view.open = mine; view.wide = mine;
    }

    // ---------- HUD (a mesma placa da praça) ----------
    function buildHud() {
      const root = el('div', { class: 'pz' }), hr = state.hero;
      hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' }); hud.vit = P.vitalsHud();
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, el('span', null, hr.name), hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold,
        el('div', { class: 'row', style: { gap: '.3rem' } }, UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() }), UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') })))));
      hud.left = el('div', { class: 'pz-clock' }); hud.imm = el('div'); root.append(el('div', { class: 'plate pz-city hv-place' }, el('div', { class: 'plate__name' }, el('span', null, 'O Céu')), hud.left, hud.imm));
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'A passagem do Céu' }); hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(hud.track); root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); say = el('div', { class: 'pz-say', role: 'status' }); root.append(hud.prompt, say);
      doc.getElementById('hud').append(root); hud.root = root; requestAnimationFrame(() => root.classList.add('is-in')); buildPins(); refreshHud(true);
    }
    function buildPins() {
      const tr = hud.track; if (!tr) return; tr.innerHTML = '';
      const pin = (x, tip, icon, cls, go) => { const b = el('button', { type: 'button', class: 'pz-map__pin' + (cls ? ' ' + cls : ''), style: { left: (x / W * 100).toFixed(2) + '%' }, 'aria-label': tip, 'data-tip': tip, onclick: go }); b.innerHTML = AoB.Icons.svg(icon, 16); tr.append(b); };
      pin(EXIT_X, 'Descer para a cidade', 'gate', '', () => walkTo(EXIT_X + 40, 'exit'));
      pin(K.BELL, 'O Sino do Perdão', 'bell', Game.graceOf(state.hero) === 'fault' ? 'is-quest' : '', () => walkTo(K.BELL, 'bell'));
      const mine = Game.welcomed(state.hero);
      for (const a of Game.heavenCast(state)) { const A = D.angels[a.kind]; if (mine) { pin(a.x, A.name + ' · amigo', A.icon, 'is-done', () => walkTo(a.x - 60)); continue; } pin(a.x, `${A.name}${a.done === 'k' ? ' · morto' : a.done === 's' ? ' · poupado' : ''}`, a.done === 'k' ? 'skull' : a.done === 's' ? 'hand' : A.icon, a.done ? 'is-done' : 'is-foe', () => walkTo(a.x - 60)); }
      pin(K.GATE, mine ? 'A cidade do Céu' : 'O portão da cidade do Céu', 'sun', mine ? 'is-quest' : '', () => walkTo(K.GATE - 60, 'gate'));
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), left = angels.filter(a => !a.spared).length, m = Game.immoral(hr), sig = [hr.level, hr.xp, hr.gold, Math.round(Game.hpf(hr) * 100), hr.fatigue, left, m.n, m.spared.length].join('|');
      if (!force && sig === shown) return; shown = sig;
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force); hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      hud.left.innerHTML = ''; const gs = Game.graceOf(hr); if (gs !== 'in' && Game.jurHeaven(hr)) hud.left.append(UI.chip('gate', 'Pelo Último Passo', 'chip--gold', 'Os anjos recebem quem chegou andando: ninguém na passagem quer lutar com você.')); else hud.left.append(gs === 'in' ? UI.chip('wings', 'Um dos nossos', 'chip--gold', 'Os anjos aceitaram você. O portão do fim da passagem está aberto.') : UI.chip('wings', left ? `${left === 1 ? '1 anjo' : left + ' anjos'} na passagem` : 'Passagem livre', left ? 'chip--danger' : 'chip--gold'), gs === 'in' ? '' : gs === 'fault' ? UI.chip('bell', 'Falta o perdão', 'chip--danger', 'Você matou um anjo. Zere a imoralidade, toque o Sino do Perdão (perto da descida) e poupe os cinco.') : gs === 'trial' ? UI.chip('bell', 'Em prova', 'chip--gold', 'Poupe os cinco e eles aceitam você. Matar um só desfaz o perdão.') : UI.chip('hand', 'Poupar ×2', 'chip--gold', 'No Céu a chance de poupar vale o dobro. Poupe os cinco sem matar nenhum e o portão se abre.'));
      hud.imm.innerHTML = ''; hud.imm.append(AoB.DawnUI.immoralRow(hr));
    }

    // ---------- ações ----------
    function after(hd) { if (!hd) return hd; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'heaven' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = state.hero.look; refreshHud(true); }; return hd; }
    function openSheet(tab) { if (UI.stack.length || leaving) return; stop(); after(P.sheet(tab)); }
    function walkTo(x, what) { if (UI.stack.length) return; target = { x: clamp(x, 110, W - 110), run: Math.abs(x - hero.x) > 700, what }; AoB.Audio.play('ui_click', { vol: 0.5 }); }
    function showSay(pup, name, text, sec = 4.2) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = sec; say.classList.add('is-on'); say._h = say.offsetHeight; }
    function stop(faceX) { if (!hero) return; target = null; if (hero.state === 'walk') hero.setState('idle'); if (faceX !== undefined) hero.facing = faceX >= hero.x ? 1 : -1; }
    const plaza = extra => AoB.Engine.go('plaza', Object.assign({ state, slot: Run.slot, at: plazaAt != null ? plazaAt : undefined }, extra || {}), { cx: 0.5, cy: 0.6 });
    function leave() {
      if (UI.stack.length || AoB.Engine.busy || leaving) return; leaving = true; stop(); Run.save();
      if (Game.dawned(state.hero)) AoB.Audio.play('wings', { vol: 1, rate: 0.8 }); else AoB.Audio.play('chimes', { vol: 0.6 }); AoB.Audio.play('whiff', { vol: 0.5, rate: 0.6, delay: 0.25 }); plaza();
    }
    /** Um anjo alcançou o herói: a luta é dele, e o primeiro golpe também (a regra de quem vem para cima, em todo o jogo). */
    function caught(a) {
      if (a.locked || AoB.Engine.busy || leaving) return; a.locked = true; stop(a.pup.x); hero.facing = a.pup.x >= hero.x ? 1 : -1;
      AoB.Audio.play('telegraph', { vol: 0.6, rate: 1.1 });
      g.setTimeout(() => { if (AoB.Engine.sceneId !== 'heaven' || !hero) return; if (UI.stack.length) UI.closeAll(); fight(a.def); }, 380);
    }
    function fight(def) {
      const at = hero.x, graced0 = Game.welcomed(state.hero); Run.save();
      AoB.Engine.go('combat', { state, foe: def, slot: Run.slot, assist: !!AoB.Settings.get('assist'), ret: (what, won) => {
        if (what === 'rewind' || won) { AoB.Engine.go('heaven', { state, slot: Run.slot, from: 'combat', at, won: won && what !== 'rewind' ? def.heaven.i : null, accepted: won && what !== 'rewind' && !graced0 && Game.welcomed(state.hero), plazaAt }, { cx: 0.5, cy: 0.6 }); return; }
        plaza({ from: 'combat', fell: true });
      } }, { cx: 0.5, cy: 0.55 });
    }
    /** Os cinco se levantam e o portão se abre: a única hora em que o Céu inteiro olha para o herói. */
    function welcome() {
      for (const a of angels) { a.pup.kneeling = false; a.pup.facing = Math.sign(hero.x - a.pup.x) || 1; } view.open = true; view.wide = true; AoB.Engine.shake && AoB.Engine.shake(0.2);
      AoB.Audio.play('rubble', { vol: 0.6, rate: 0.6 }); AoB.Audio.play('reveal_legend', { vol: 0.9, delay: 0.3 }); AoB.Audio.play('wings', { vol: 0.8, delay: 0.1 });
      if (AoB.Tips) { AoB.Tips.done('sky_first'); AoB.Tips.hide(true); }                       // o aviso de luta não vale mais e tapava o letreiro
      UI.banner('Um dos nossos', 'O portão da cidade do Céu está aberto', { kind: 'gold', ms: 3200 }); const a = angels[angels.length - 1]; if (a) showSay(a.pup, a.def.name, 'Cinco vezes você podia. Cinco vezes você não quis. Entre.', 5);
    }
    function pray() {
      stop(K.GATE); const y = Game.prayWhy(state); if (!y.ok) { AoB.Audio.play('ui_deny', { vol: 0.5 }); showSay(hero, state.hero.name, y.why); return; }
      const r = Game.pray(state); if (!r) return; praying = 1.9; hero.setState('cast'); Run.save();
      AoB.Audio.play('chimes', { vol: 0.8 }); AoB.Audio.play('heal', { vol: 0.6, delay: 0.3 }); AoB.Audio.play('reveal_rare', { vol: 0.7, delay: 0.7 });
      g.setTimeout(() => { if (AoB.Engine.sceneId !== 'heaven') return; UI.banner('O portão ouviu', `Vida cheia · +${r.tears} Lágrimas de Vigília`, { kind: 'gold', ms: 2200 }); refreshHud(true); }, 650);
    }
    /** O sino: pedir perdão traz outros cinco para testar. Sem falta, com marca ou sem a arma certa, ele não soa e diz por quê. */
    function bell() {
      stop(K.BELL + 1); const y = Game.bellWhy(state); if (!y.ok) { AoB.Audio.play('ui_deny', { vol: 0.4 }); view.knock = 0.5; showSay(hero, state.hero.name, y.why, 5.5); return; }
      Game.bellRing(state); Run.save(); praying = 3.1; hero.setState('cast'); view.toll = 1; AoB.Input.vibrate && AoB.Input.vibrate(30); if (AoB.Tips) AoB.Tips.done('sky_fault');
      AoB.Audio.play('bell_toll', { vol: 1, rate: 0.9 }); AoB.Audio.play('chimes', { vol: 0.5, delay: 0.5 }); AoB.Audio.play('wings', { vol: 0.9, rate: 0.8, delay: 1.4 });
      showSay(hero, state.hero.name, 'Eu matei um de vocês. Não peço que esqueçam. Peço que olhem de novo.', 3);
      g.setTimeout(() => { if (AoB.Engine.sceneId !== 'heaven' || !hero) return; for (const kind of new Set(Game.heavenCast(state).map(a => a.kind))) R.Angels.warm(kind, 1); makeAngels(); buildPins(); refreshHud(true); grace = 2.2;
        for (const a of angels) a.fall = 1; UI.banner('Eles vieram olhar', 'Poupe os cinco e o portão se abre', { kind: 'gold', ms: 2600 }); AoB.Audio.play('reveal_rare', { vol: 0.7 }); }, 1700);
    }
    function enterCity() {
      if (AoB.Engine.busy || leaving) return; leaving = true; stop(K.GATE); Run.save(); AoB.Audio.play('chimes', { vol: 0.8 }); AoB.Audio.play('rubble', { vol: 0.35, rate: 0.6 });
      AoB.Engine.go('skycity', { state, slot: Run.slot, plazaAt }, { cx: 0.5, cy: 0.5 });
    }
    function use(n) {
      if (!n || UI.stack.length || AoB.Engine.busy || leaving) return; if (angels.some(a => a.locked)) { AoB.Audio.play('ui_deny'); return; }
      if (n.kind === 'exit') leave(); else if (n.kind === 'bell') bell(); else if (n.kind === 'gate') { if (Game.welcomed(state.hero)) enterCity(); else pray(); }
      else if (n.kind === 'angel') { stop(n.a.pup.x); const L = n.a.friend ? HAIL : THANKS; showSay(n.a.pup, n.a.def.name, L[(n.a.i + state.world.day) % L.length]); AoB.Audio.play('ui_tick', { vol: 0.4 }); }
    }
    function openPause() {
      if (UI.stack.length || leaving) return; stop(); Run.save();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }), UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Descer para a cidade', { variant: 'ghost', icon: 'gate', onClick: () => { h2.close(); leave(); } }), UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('ceu') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); if (UI.saveIcon) UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1); plazaAt = params.plazaAt != null ? params.plazaAt : null; leaving = false; praying = 0;
      if (!Game.heavenWhy(state).ok) { g.setTimeout(() => AoB.Engine.go('plaza', { state, slot: Run.slot }, { instant: true }), 0); return; }
      for (const kind of new Set(Game.heavenCast(state).map(a => a.kind))) R.Angels.warm(kind, 1);
      view = new HV(); hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = HV.WALK; hero.x = hero.px = hero.tx = clamp(params.at != null ? params.at : 330, 110, W - 110); cam.x = cam.px = hero.x;
      grace = params.from === 'combat' ? 1.4 : 1.8; drop = params.arrive && !AoB.Settings.get('reduceMotion') ? 1 : 0;       // chega voando: desce do alto da tela
      const was = Game.graceOf(state.hero), now = Game.graceCheck(state); makeAngels(); buildHud(); if (params.accepted || (now === 'in' && was !== 'in')) view.open = false; AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      AoB.Music.play('hub_sylvaneth'); AoB.Audio.ambience({ amb_wind: 0.16 }); wind = 0;
      cleanups.push(AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'heaven') openPause(); }), AoB.bus.on('world-changed', () => { if (hud.root) refreshHud(true); }));
      const later = (ms, f) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'heaven' && hero) f(); }, ms);
      if (params.from !== 'combat') { later(500, () => { UI.banner(params.step ? 'O Último Passo' : 'O Céu', params.step ? 'Sem asas e sem guardião' : Game.welcomed(state.hero) ? 'Você é um dos nossos' : angels.some(a => !a.spared) ? 'Ninguém aqui quer você' : 'A passagem está livre', { kind: 'gold', ms: 2200 }); AoB.Audio.play(params.step ? 'bell_toll' : 'chimes', { vol: 0.6 }); }); later(3000, () => { if (!AoB.Tips) return; if (Game.graceOf(state.hero) === 'fault') AoB.Tips.first('sky_fault'); else if (!Game.welcomed(state.hero)) AoB.Tips.first('sky_first'); });
        if (now === 'in' && was !== 'in') later(2600, welcome); }
      else if (params.won != null) later(700, () => {
        const a = angels.find(x => x.i === params.won); if (a && a.spared) showSay(a.pup, a.def.name, THANKS[(a.i + state.world.day) % THANKS.length]);
        else if (AoB.Tips) { AoB.Tips.first('sky_immoral'); AoB.Tips.first('sky_fault'); }
        if (params.accepted) later(1600, welcome);
        else if (Game.prayWhy(state).ok) later(1500, () => { AoB.Audio.play('rubble', { vol: 0.5, rate: 0.6 }); AoB.Audio.play('chimes', { vol: 0.7, delay: 0.3 }); UI.banner('O portão ouve', Game.graceOf(state.hero) === 'fault' ? 'Mas não abre: um anjo morreu pela sua mão' : 'Reze no fim da passagem', { kind: 'gold', ms: 2400 }); });
      });
      Run.save();
      if (AoB.qa) AoB.qaHeaven = { x: () => hero && hero.x, tp: x => { hero.x = hero.px = hero.tx = clamp(x, 110, W - 110); cam.x = cam.px = hero.x; target = null; }, walk: x => { target = { x: clamp(x, 110, W - 110), run: true }; }, near: () => near && near.kind, use: () => use(near), angels: () => angels.map(a => ({ i: a.i, kind: a.kind, x: Math.round(a.pup.x), spared: a.spared, seen: a.seen })), open: () => view && view.open, calm: s => { grace = s; } };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null; const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true); view = null; hero = null; angels = []; drawList = []; near = null; target = null; shown = '';
    };
    S.resize = function (W2, H2) { w = W2; h = H2; k = h / HV.H0; if (view) view.resize(w, h, AoB.Engine.dpr); };
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      for (const a of angels) if (a.spared && Math.abs(wx - a.pup.x) < 60 && wy > a.pup.y - 130 && wy < a.pup.y + 8) { target = { x: a.pup.x - 74 * Math.sign(a.pup.x - hero.x || 1), what: a }; return; }
      const pl = view.placeAt(wx, wy); if (pl) { walkTo(pl === 'exit' ? EXIT_X + 40 : pl === 'bell' ? K.BELL : K.GATE - 60, pl); return; }
      if (wy > HV.WALK - 70) walkTo(wx);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return; time += dt; view.update(dt); const In = AoB.Input, ax = In.axis().x, still = leaving || praying > 0 || drop > 0;
      const pace = Game.welcomed(state.hero) ? Game.jurSpeed(state.hero) : 1;      // com anjo hostil, ninguém passa correndo
      if (praying > 0 && (praying -= dt) <= 0) hero.setState('idle');
      if (drop > 0) { drop = Math.max(0, drop - dt * 1.1); if (drop === 0) { AoB.Audio.play('step_stone', { vol: 0.6 }); view.t += 0; } }
      let vx = 0;
      if (!still && Math.abs(ax) > 0.15 && !UI.stack.length) { target = null; vx = ax * (In.down('run') ? RUN_SPD : WALK_SPD) * pace; }
      else if (!still && target) {
        const dx = target.x - hero.x, spd = (target.run || In.down('run') ? RUN_SPD : WALK_SPD) * pace;
        if (Math.abs(dx) <= spd * dt + 0.5) { hero.x = target.x; const t0 = target; target = null; if (t0.what === 'exit') use({ kind: 'exit' }); else if (t0.what === 'gate') use({ kind: 'gate' }); else if (t0.what === 'bell') use({ kind: 'bell' }); else if (t0.what && t0.what.pup) use({ kind: 'angel', a: t0.what }); } else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx) {
        hero.x = clamp(hero.x + vx * dt, 110, W - 110); hero.tx = hero.x; const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f; if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1); const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play('step_stone', { vol: Math.abs(vx) > WALK_SPD * pace + 1 ? 0.28 : 0.18, rate: 1.05 + AoB.cosmetic.float(0, 0.12) }); }
      } else if (hero.state === 'walk') hero.setState('idle');
      if (grace > 0) grace -= dt; if ((wind -= dt) <= 0) { wind = 9 + AoB.cosmetic.float(0, 8); AoB.Audio.play('wings', { vol: 0.12, rate: 0.7 + AoB.cosmetic.float(0, 0.3) }); }      // alguém passa voando ao longe

      // ---------- anjos: esperam no posto, veem, gritam e vêm ----------
      const busy = angels.some(a => a.locked);
      for (const a of angels) {
        const p = a.pup, dx = hero.x - p.x, ad = Math.abs(dx); p.update(dt); if (a.fall > 0) { a.fall = Math.max(0, a.fall - dt * 0.9); p.lift = (LIFT[a.kind] || 0) + 300 * a.fall ** 2; continue; }      // os que vieram pelo sino descem do alto
        if (a.spared) { if (ad > 20) p.facing = Math.sign(dx); if (a.friend && LIFT[a.kind]) p.lift = LIFT[a.kind] + Math.sin(time * 1.7 + a.i) * 5; continue; }
        if (ad > 12) p.facing = Math.sign(dx);
        if (a.locked) { p.lift += (0 - p.lift) * Math.min(1, dt * 9); continue; }
        if (!a.seen && (grace > 0 || busy || leaving || ad > SEE)) { p.lift += ((LIFT[a.kind] || 0) + Math.sin(time * 1.7 + a.i) * 5 * (LIFT[a.kind] ? 1 : 0) - p.lift) * Math.min(1, dt * 4); continue; }
        if (!a.seen) { a.seen = true; a.wait = 0.55; showSay(p, `${a.def.name}, ${a.def.title}`, a.def.line, 2.4); AoB.Audio.play('wings', { vol: 0.8 }); AoB.Audio.play('telegraph', { vol: 0.4, rate: 1.15 }); if (AoB.Tips) AoB.Tips.done('sky_first'); }
        if ((a.wait -= dt) > 0) { p.lift += (46 - p.lift) * Math.min(1, dt * 6); continue; }                  // abre as asas e sai do chão antes de vir: é o aviso
        if (UI.stack.length || busy) continue;
        if (ad < TOUCH) { caught(a); continue; }
        p.x += Math.sign(dx) * DIVE_SPD * dt; p.tx = p.x; p.lift += ((ad < 190 ? 0 : 40) - p.lift) * Math.min(1, dt * 7);
      }

      // ---------- o que está ao alcance ----------
      near = null; let best = 1e9; const cand = (kind, x, lim, o) => { const d = Math.abs(hero.x - x); if (d < lim && d < best) { best = d; near = Object.assign({ kind, x }, o); } };
      cand('exit', EXIT_X + 20, 110); cand('bell', K.BELL, 92); cand('gate', K.GATE, 150); for (const a of angels) if (a.spared) cand('angel', a.pup.x, 96, { a });
      if ((In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('sheet')) openSheet(); if (In.pressed('item')) openSheet('gear'); if (In.pressed('cancel')) openPause();
      cam.px = cam.x; const vw = w / k, tx = vw >= W ? W / 2 : clamp(hero.x + hero.facing * (vx ? 100 : 50), vw / 2, W - vw / 2); cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0 && (say._t -= dt) <= 0) say.classList.remove('is-on'); if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!view || !hero) return; const cx = cam.px + (cam.x - cam.px) * alpha, vl = cx - w / k / 2 - 160, vr = cx + w / k / 2 + 160;
      view.drawBack(c, cx); c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      drawList.length = 0; for (const a of angels) drawList.push(a.pup); drawList.push(hero);                  // o herói por último: as asas dos anjos são largas e passariam na frente dele
      for (const p of drawList) { if (p.x < vl || p.x > vr) continue; if (p === hero && drop > 0) { const e = drop * drop; c.save(); c.translate(-120 * e, -HV.WALK * 1.1 * e); p.draw(c, alpha); c.restore(); } else p.draw(c, alpha); }
      c.restore(); view.drawFront(c, cx); placeDom(cx);
    };
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact'), on = near && !UI.stack.length && !leaving && praying <= 0;
      if (on) {
        const [lab, name] = near.kind === 'exit' ? ['Descer', 'Voltar à cidade'] : near.kind === 'bell' ? ['Tocar', 'Sino do Perdão'] : near.kind === 'gate' ? (Game.welcomed(state.hero) ? ['Entrar', 'A cidade do Céu'] : ['Rezar', 'Portão fechado']) : ['Conversar', near.a.def.name], key = lab + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const [sx, sy0] = toS(near.kind === 'angel' ? near.a.pup.x : near.x, near.kind === 'angel' ? HV.WALK - 168 : near.kind === 'gate' ? 200 : near.kind === 'bell' ? 250 : 236), sy = sy0 - (near.kind === 'angel' && say && say._t > 0 && say._pup === near.a.pup ? (say._h || 0) + 8 : 0);
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
      } else lastPrompt = '';
      hud.prompt.classList.toggle('is-on', !!on); if (ib) ib.classList.toggle('is-ready', !!on);
      if (say && say._t > 0 && say._pup) { const p = say._pup; if (Math.abs(p.x - cx) > w / k / 2 + 30) { say._t = 0; say.classList.remove('is-on'); return pinMe(); } const [sx, sy] = toS(p.x, p.y - (p.kneeling ? 158 : p.height + 34) - (p.lift || 0)); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      pinMe();
    }
    function pinMe() {
      const pct = (hero.x / W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
