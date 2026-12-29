/* Covil da estrada — a cena andável (a regra mora em src/game/cave.js; o desenho em src/render/cave.js). Entra-se pela boca, na
 * beira da estrada; lá dentro, três salas em fila, cada uma com quem a guarda, e o baú no fundo. Quem guarda fica no meio da sala
 * e não deixa passar: para chegar à sala seguinte é preciso vencer (ou sair, beber uma poção, dormir e voltar — a sala vencida fica
 * limpa até a semana virar). A vida que sobra de uma luta é a vida da próxima: a escolha de seguir ou sair é do jogador.
 * Mesmo jeito de andar da praça, da floresta e da estrada: teclas, joystick ou um toque no destino; usar de perto. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, CAM_EASE = 5;

  AoB.Scenes.cave = function () {
    const S = { id: 'cave' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    const CV = R.Cave, ROOMS = CV.ROOMS, EXIT = CV.EXIT, CHEST = CV.CHEST, WORLD_W = CV.WORLD_W;
    let state, id, C, cs, cave, hero, guards = [], all = [];
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, time = 0, dripT = 2, bumped = -1;
    let hud = {}, cleanups = [], say = null, drawList = [];

    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes); }
    // quem guarda cada sala ainda não vencida: de pé no meio dela, virado para a entrada
    function syncGuards() {
      cs = Game.caveState(state, id); guards = [];
      for (let i = cs.room; i < Game.CAVE.ROOMS; i++) {
        const def = Game.caveFoe(state, id, i), boss = i === Game.CAVE.ROOMS - 1;
        const pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: null }), facing: -1, scale: boss ? 1.08 : 1 });
        pup.driven = true; pup.x = pup.px = pup.tx = ROOMS[i]; pup.y = CV.NPC_Y; guards.push({ pup, def, i, boss, greeted: false });
      }
      cave.cleared = [0, 1, 2].map(i => i < cs.room);
      cave.chest = cs.room < Game.CAVE.ROOMS ? 'shut' : cs.chest ? 'open' : 'ready'; if (cs.chest) cave.lid = 1;
      all = guards.map(gd => gd.pup).concat([hero]);
    }
    // até onde dá para ir: o primeiro que ainda guarda a sala não deixa passar
    // (sem ninguém de pé: o baú é o fim — para um passo depois dele, ainda ao alcance de abrir)
    const wall = () => (guards.length ? guards[0].pup.x - 74 : CHEST + 60);

    // ---------- HUD (as mesmas placas da floresta) ----------
    function buildHud() {
      const root = el('div', { class: 'pz' });
      hud.name = el('span', null, state.hero.name); hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' });
      const sheetBtn = UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() });
      const bagBtn = UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') });
      hud.vit = AoB.Panels.vitalsHud();
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.35rem' } }, bagBtn, sheetBtn))));
      hud.place = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, C.name)), el('div', { class: 'pz-clockrow' }, hud.clock = el('div', { class: 'pz-clock' }), AoB.Panels.mapButton('cave')));   // o botão do mapa na linha do relógio (src/ui/worldmap.js)
      root.append(hud.place);
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'Salas do covil' });
      hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(hud.track); root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); root.append(hud.prompt);
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      buildPins(); refreshHud(true);
    }
    function buildPins() {
      const tr = hud.track; if (!tr) return; tr.innerHTML = '';
      const pc = x => (x / WORLD_W * 100).toFixed(2) + '%';
      const pin = (x, icon, tip, onclick, cls = '') => { const b = el('button', { type: 'button', class: 'pz-map__pin ' + cls, style: { left: pc(x) }, 'aria-label': 'Ir até: ' + tip, 'data-tip': tip, onclick }); b.innerHTML = AoB.Icons.svg(icon, 16); tr.append(b); };
      pin(EXIT, 'gate', 'Saída para a estrada', () => walkTo(EXIT + 60, { exit: true }));
      ROOMS.forEach((x, i) => { const done = i < cs.room, boss = i === ROOMS.length - 1; pin(x, done ? 'check' : boss ? 'crown' : 'skull', `${boss ? 'Sala do chefe' : 'Sala ' + (i + 1)}${done ? ' (limpa)' : ''}`, () => walkTo(Math.min(x - 70, wall()), null), done ? 'rd-pin is-done' : boss ? 'pz-map__pin--hero' : ''); });
      pin(CHEST, cs.chest ? 'check' : 'bag', cs.chest ? 'Baú (aberto esta semana)' : 'Baú do fundo', () => walkTo(Math.min(CHEST - 60, wall()), { chest: true }), cs.chest ? 'rd-pin is-done' : '');
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world;
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${wd.day}|${Math.floor(wd.time)}|${cs.room}|${cs.chest}|${Math.round(Game.hpf(hr) * 100)}|${hr.fatigue}`;
      if (!force && sig === shown.sig) return; shown = { sig };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      const t = wd.time, night = t >= 20 || t < 6, RL = D.caveRules[C.rule];
      hud.clock.innerHTML = ''; hud.clock.append(UI.chip(night ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`));
      hud.clock.append(UI.chip('skull', `${Math.min(cs.room, 3)}/3 salas`, cs.room >= 3 ? 'chip--gold' : ''));
      hud.clock.append(UI.chip(RL.icon, RL.name, '', RL.text));
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; const hd = P.sheet(tab); after(hd); }
    function after(hd) { if (!hd) return; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'cave' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = state.hero.look; refreshHud(true); }; }
    function walkTo(x, what) { if (UI.stack.length) return; target = Object.assign({ x: clamp(x, 110, wall()), run: Math.abs(x - hero.x) > 700 }, what || {}); AoB.Audio.play('ui_click', { vol: 0.5 }); }
    function showSay(pup, name, text) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = 4.4; say.classList.add('is-on'); say._h = say.offsetHeight; }
    function stop(faceX) { target = null; hero.setState('idle'); if (faceX !== undefined) hero.facing = faceX >= hero.x ? 1 : -1; }

    function fight(def) {
      const at = hero.x, room0 = cs.room; Run.save();
      const go = f => AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'),
        ret: what => { if (what === 'rematch') go(f); else { const won = Game.caveState(state, id).room > room0; AoB.Engine.go('cave', { state, slot: Run.slot, id, from: 'combat', at: won ? at : Math.max(EXIT + 120, at - 160), cleared: won ? room0 : -1 }, { cx: 0.5, cy: 0.6 }); } } }, { cx: 0.5, cy: 0.55 });
      go(def);
    }
    async function challenge(gd) {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(gd.pup.x); gd.pup.facing = -hero.facing;
      const d = gd.def, RL = D.caveRules[C.rule], hp = Math.round(Game.hpf(state.hero) * 100);
      AoB.Audio.play(gd.boss ? 'drum_deep' : 'telegraph', { vol: 0.5, rate: gd.boss ? 1 : 0.8 });
      const low = hp < 55 ? ` Você está com ${hp}% da vida e ela não volta entre as salas: uma poção (Bolsa) antes ajuda.` : '';
      const ok = await UI.confirm({ title: d.name, icon: gd.boss ? 'crown' : 'skull', yes: 'Lutar', no: 'Ainda não', extra: AoB.Panels.foeRead(d),
        text: `${d.title}, nível ${d.level}${gd.boss ? ', o chefe do covil' : ''}. ${RL.name}: ${RL.text}${low}` });
      if (ok && AoB.Engine.sceneId === 'cave') fight(d);
    }
    function openChest() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(CHEST);
      if (cs.room < Game.CAVE.ROOMS) { AoB.Audio.play('ui_deny'); showSay(hero, state.hero.name, 'O chefe guarda o baú.'); return; }
      if (cs.chest) { showSay(hero, state.hero.name, `Vazio. O covil enche de novo na semana que vem (dia ${Game.nextWeekDay(state.world.day)}).`); return; }
      const p = Game.caveChest(state, id); if (!p) return;
      Run.save(); cave.chest = 'open'; buildPins(); refreshHud(true);
      AoB.Audio.play('chest_open', { vol: 0.7 }); AoB.Audio.play('coin_big', { vol: 0.6, delay: 0.45 }); AoB.Audio.play('reveal_uncommon', { vol: 0.45, delay: 0.6 });
      const bits = [];
      if (p.gold) bits.push(UI.chip('coin', '+' + AoB.fmt(p.gold), 'chip--gold')); if (p.xp) bits.push(UI.chip('star', `+${p.xp} XP`));
      for (const it of p.items) bits.push(UI.chip(D.consumables[it] ? 'potion' : 'bag', D.item(it).name));
      const box = el('div', { class: 'stack' }, el('p', { class: 'prose' }, 'A tampa range e o cheiro de mofo sai junto com o brilho. O que o chefe guardava agora é seu.'),
        el('div', { class: 'row enc-paid', style: { gap: '.35rem', flexWrap: 'wrap' } }, ...bits));
      const lv = p.levels && p.levels.length;
      if (lv) box.append(el('p', { class: 'prose' }, el('b', null, `Nível ${state.hero.level}! `), 'Pontos para distribuir na Ficha.'));
      g.setTimeout(() => {
        if (AoB.Engine.sceneId !== 'cave') return;
        const hd = UI.open({ id: 'cave-chest', title: 'O baú do covil', icon: 'bag', width: '28rem', body: box, footer: [UI.btn('Guardar', { variant: 'primary', icon: 'check', onClick: () => hd.close() })] });
        if (lv) { AoB.Audio.play('levelup', { vol: 0.7, delay: 0.2 }); }
        after(hd);
      }, 520);
    }
    async function leave() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(EXIT);
      const open = cs.room < Game.CAVE.ROOMS || !cs.chest;
      if (open) {
        const ok = await UI.confirm({ title: 'Sair do covil?', icon: 'gate', yes: 'Sair', no: 'Ficar',
          text: cs.room ? `As salas vencidas ficam limpas até a semana virar (dia ${Game.nextWeekDay(state.world.day)}): dá para voltar depois e seguir de onde parou.` : 'Quem está lá dentro continua lá até a semana virar.' });
        if (!ok || AoB.Engine.sceneId !== 'cave') return;
      }
      AoB.Audio.play('step_stone', { vol: 0.4 }); Run.save();
      AoB.Engine.go('road', { state, slot: Run.slot, from: 'cave', at: mouthX() }, { cx: 0.2, cy: 0.6 });
    }
    // a boca deste covil na viagem em andamento (é lá que a estrada continua)
    const mouthX = () => { const tr = state.world.road, sp = tr ? Game.caveSpots(tr.from, tr.to).find(s => s.id === id) : null; return sp ? sp.x + 150 : tr ? tr.x : 0; };
    function use(n) {
      if (!n) return;
      if (n.kind === 'exit') leave(); else if (n.kind === 'guard') challenge(n.g); else if (n.kind === 'chest') openChest();
    }
    function openPause() {
      if (UI.stack.length) return; stop(); Run.save();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }),
        UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Mapa do mundo', { variant: 'ghost', icon: 'map', onClick: () => { h2.close(); AoB.Panels.worldMap('cave'); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('covis') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // lá dentro: o crepitar das tochas e uma corrente de ar; na gruta, o mar batendo na pedra lá fora. As gotas são soltas (update)
    function ambience() { const amb = { amb_fire: 0.16, amb_wind: 0.07 }; if (C.tone.water) amb.amb_sea = 0.14; AoB.Audio.ambience(amb); }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1);
      if (!state.world.road || !D.caves[params.id]) { g.setTimeout(() => AoB.Engine.go(state.world.road ? 'road' : 'plaza', { state, slot: Run.slot }, { instant: true }), 0); return; }
      id = params.id; C = D.caves[id]; Game.caveEnter(state, id);
      cave = new CV({ id, time: state.world.time });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = CV.WALK;
      syncGuards();
      hero.x = clamp(params.at != null ? params.at : EXIT + 140, 110, wall()); hero.px = hero.tx = hero.x; hero.facing = 1;
      cam.x = cam.px = hero.x;
      buildHud();
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      AoB.Music.play('forest_night'); ambience();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'cave') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); if (cave) cave.setTime(state.world.time); });
      cleanups.push(offP, offW);
      if (params.from !== 'combat') g.setTimeout(() => { if (AoB.Engine.sceneId === 'cave') { UI.banner(C.name, D.caveRules[C.rule].name, { kind: 'gold', ms: 2000 }); AoB.Audio.play('title_hit', { vol: 0.35, rate: 0.75 }); } }, 420);
      if (params.from !== 'combat') g.setTimeout(() => { if (AoB.Engine.sceneId === 'cave' && AoB.Tips) AoB.Tips.first('cave', { rule: D.caveRules[C.rule].name }); }, 2600);
      // voltou vencendo: a sala fica limpa (o chefe derruba pedra do teto e o baú fica à mostra)
      if (params.from === 'combat' && params.cleared >= 0) g.setTimeout(() => {
        if (AoB.Engine.sceneId !== 'cave') return;
        if (params.cleared >= Game.CAVE.ROOMS - 1) { UI.banner('Covil limpo', 'O baú do fundo está livre', { kind: 'gold', ms: 2200, sound: 'fanfare_boss' }); AoB.Audio.play('rubble', { vol: 0.75, delay: 0.15 }); AoB.Engine.shake(0.5); }
        else { UI.banner(`Sala ${params.cleared + 1} de 3`, 'A passagem está livre', { kind: 'gold', ms: 1600 }); AoB.Audio.play('door_open', { vol: 0.35, rate: 0.8 }); }
      }, 500);
      Run.save();
      if (AoB.qa) AoB.qaCave = { x: () => hero && hero.x, wall: () => wall(), tp: x => { hero.x = hero.px = hero.tx = clamp(x, 110, wall()); cam.x = cam.px = hero.x; target = null; }, walk: x => { target = { x: clamp(x, 110, wall()), run: true }; }, near: () => near && near.kind, use: () => use(near), guards: () => guards.map(gd => ({ i: gd.i, x: gd.pup.x, name: gd.def.name })), state: () => Object.assign({}, cs), chest: () => cave.chest,
        bats: () => cave.roosts.map(r => ({ x: r.x, state: r.state, n: r.bats.length })) };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true);
      drawList = []; cave = null; hero = null; guards = []; all = [];
    };
    S.resize = function (W, H) { w = W; h = H; k = h / CV.H0; if (cave) cave.resize(w, h, AoB.Engine.dpr); };

    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      const hit = p => Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6;
      for (const gd of guards) if (hit(gd.pup)) { walkTo(gd.pup.x - 74, { guard: gd }); return; }
      const pl = cave.placeAt(wx, wy);
      if (pl && pl.id === 'exit') { walkTo(EXIT + 60, { exit: true }); return; }
      if (pl && pl.id === 'chest') { walkTo(CHEST - 60, { chest: true }); return; }
      if (wy > CV.BASE - 20) walkTo(wx, null);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return;
      time += dt;
      // o bando do teto acordou com o herói chegando perto: bater de asas (um dos três, com tom sorteado)
      if (cave.update(dt, hero.x)) AoB.Audio.play('bat_flap', { vol: AoB.cosmetic.float(0.45, 0.6), rate: AoB.cosmetic.float(0.92, 1.12) });
      const In = AoB.Input, ax = In.axis().x, run = In.down('run'), lim = wall(), pace = Game.jurSpeed(state.hero);
      let vx = 0;
      if (Math.abs(ax) > 0.15) { target = null; vx = ax * (run ? RUN_SPD : WALK_SPD) * pace; }
      else if (target) {
        const tx = Math.min(target.x, lim), dx = tx - hero.x, spd = (target.run || run ? RUN_SPD : WALK_SPD) * pace;
        if (Math.abs(dx) <= spd * dt + 0.5) {
          hero.x = tx; const t0 = target; target = null;
          if (t0.exit) use({ kind: 'exit' }); else if (t0.chest && Math.abs(hero.x - CHEST) < 110) use({ kind: 'chest' }); else if (t0.guard && guards.includes(t0.guard)) use({ kind: 'guard', g: t0.guard });
        } else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx) {
        const nx = clamp(hero.x + vx * dt, 110, lim);
        // encostou em quem guarda a sala: ele fala uma vez (e não deixa passar)
        if (vx > 0 && nx >= lim - 0.5 && guards.length && bumped !== guards[0].i && !UI.stack.length) { bumped = guards[0].i; const gd = guards[0]; showSay(gd.pup, gd.def.name, gd.def.line); AoB.Audio.play('telegraph', { vol: 0.35, rate: 0.7 }); }
        hero.x = nx; hero.tx = hero.x;
        const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
        if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);
        const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play('step_stone', { vol: Math.abs(vx) > WALK_SPD * pace ? 0.28 : 0.18, rate: 0.92 + AoB.cosmetic.float(-0.08, 0.08) }); }
      } else if (hero.state === 'walk') hero.setState('idle');
      // gota d'água na pedra, solta, com tom sorteado (o ambiente da caverna: nunca em laço)
      if ((dripT -= dt) <= 0) { dripT = AoB.cosmetic.float(2.2, 5.5); AoB.Audio.play('cave_drip', { vol: AoB.cosmetic.float(0.18, 0.4), rate: AoB.cosmetic.float(0.8, 1.25), caption: false }); }

      for (const gd of guards) {
        gd.pup.update(dt); const dx = hero.x - gd.pup.x; if (Math.abs(dx) < 520 && Math.abs(dx) > 14) gd.pup.facing = Math.sign(dx);
        if (Math.abs(dx) < 240 && !gd.greeted && !UI.stack.length && gd === guards[0]) { gd.greeted = true; bumped = gd.i; showSay(gd.pup, gd.def.name, gd.def.line); if (gd.boss) AoB.Audio.play('drum_deep', { vol: 0.4 }); }
      }

      near = null; let best = 1e9;
      { const d = Math.abs(hero.x - (EXIT + 40)); if (d < 150) { best = d; near = { kind: 'exit' }; } }
      if (guards.length) { const gd = guards[0], d = Math.abs(hero.x - gd.pup.x); if (d < 120 && d < best) { best = d; near = { kind: 'guard', g: gd }; } }
      { const d = Math.abs(hero.x - CHEST); if (d < 110 && d < best && !guards.length) { best = d; near = { kind: 'chest' }; } }
      if ((In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('map') && AoB.Panels.worldMap) AoB.Panels.worldMap('cave');
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      cam.px = cam.x; const viewW = w / k;
      let tx = hero.x + hero.facing * (vx ? 90 : 40);
      tx = viewW >= WORLD_W ? WORLD_W / 2 : clamp(tx, viewW / 2, WORLD_W - viewW / 2);
      cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0) { say._t -= dt; if (say._t <= 0) say.classList.remove('is-on'); }
      if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!cave || !hero) return;
      const cx = cam.px + (cam.x - cam.px) * alpha;
      cave.drawBack(c, cx);
      c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      const vl = cx - w / k / 2 - 80, vr = cx + w / k / 2 + 80;
      drawList.length = 0; for (const p of all) drawList.push(p); drawList.sort((a, b) => a.y - b.y);
      for (const p of drawList) { if (p.x < vl || p.x > vr) continue; p.draw(c, alpha); }
      c.restore();
      cave.drawFront(c, cx, hero);
      placeDom(cx);
    };
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length) {
        const lab = near.kind === 'exit' ? 'Sair' : near.kind === 'guard' ? 'Desafiar' : cs.chest ? 'Olhar' : 'Abrir';
        const name = near.kind === 'exit' ? 'Voltar à estrada' : near.kind === 'guard' ? near.g.def.name : 'Baú do covil';
        const key = near.kind + lab + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const pup = near.kind === 'guard' ? near.g.pup : null;
        const ax = pup ? pup.x : near.kind === 'exit' ? EXIT : CHEST, ay = pup ? pup.y - pup.height - 16 : near.kind === 'exit' ? CV.BASE - 250 : CV.WALK - 90;
        const [sx, sy0] = toS(ax, ay), sy = sy0 - (pup && say && say._t > 0 && say._pup === pup ? (say._h || 0) + 8 : 0);
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.remove('is-ready'); }
      if (say && say._t > 0 && say._pup) { const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      const pct = (hero.x / WORLD_W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
