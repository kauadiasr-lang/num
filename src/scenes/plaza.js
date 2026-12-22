/* Praça — a cidade é um lugar, não um menu. O herói anda pela rua (teclas, joystick ou um toque no destino), cada construção tem o
 * seu morador na porta e "Usar" abre o painel daquele lugar. A regra fica toda em Game.* e nos painéis; aqui só se anda, se olha
 * e se escolhe onde entrar. Moradores vivem sozinhos (o ferreiro martela, o mestre treina, os passantes vão e vêm). */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370;          // unidades/s: a rua inteira leva ~16 s andando e ~9 s correndo ("nada longe demais")
  const CAM_EASE = 5;

  // Equipamento que cada morador segura: o ofício se lê pela silhueta, antes de qualquer placa.
  const ROLE_EQUIP = {
    smith: { cls: 'hammer', body: 'light' }, armorer: { cls: 'sword', body: 'medium', bodyTier: 2, head: 1, shield: true, shieldTier: 2 },
    tavern: { cls: 'fist', body: 'light' }, arcanist: { cls: 'staff', body: 'light', wTier: 3 }, trainer: { cls: 'spear', body: 'medium', bodyTier: 1 },
    gate: { cls: 'spear', body: 'medium', bodyTier: 1, head: 2, shield: true, shieldTier: 1 }, arena: { cls: 'fist', body: 'light', bodyTier: 3 },
  };
  const ORIGIN_OF = { porto: 'humano', gorkhal: 'orc', sylvaneth: 'elfo', kharzum: 'anao' };
  const STEP_SND = { marble: 'step_stone', stone: 'step_stone', rock: 'step_dirt', wood: 'step_grass' };

  AoB.Scenes.plaza = function () {
    const S = { id: 'plaza' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    const PL = R.Plaza.PLACES, WORLD_W = R.Plaza.WORLD_W;
    let state, city, plaza, hero, npcs = [], walkers = [], all = [];
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, lastNear = null, stepN = 0, moved = false, time = 0, nightMusic = null;
    let hud = {}, cleanups = [], say = null;

    const placeById = id => PL.find(p => p.id === id);
    const isNight = () => { const t = state.world.time; return t >= 20 || t < 6; };

    // ---------- moradores ----------
    function npcLook(base, name) {
      const hsh = AoB.hashStr(name), first = name.split(' ')[0].replace(/[^a-zà-ú]/gi, '');
      const fem = /a$/i.test(first) && !/^Zugga$/i.test(first);
      return Object.assign({ sex: fem ? 'f' : 'm', hairStyle: [0, 2, 3, 0, 1, 5][hsh % 6], beard: fem ? 0 : (hsh >> 3) % 3, plume: base.tint }, base);
    }
    function makeNpcs() {
      const roster = D.npcs[city.id] || {}, origin = ORIGIN_OF[city.id] || 'humano';
      npcs = []; walkers = [];
      for (const p of PL) {
        const def = p.role && roster[p.role]; if (!def) continue;
        const pup = new R.Puppet({ look: npcLook(def.look, def.name), origin, equip: Object.assign({ head: -1 }, ROLE_EQUIP[p.role] || {}), facing: -1, scale: 0.96 });
        pup.driven = true; pup.x = pup.px = pup.tx = p.x + p.w * (p.id === 'arena' ? 0.3 : 0.36); pup.y = R.Plaza.NPC_Y;
        npcs.push({ pup, def, place: p, nextAct: AoB.cosmetic.float(2, 6), greeted: false });
      }
      // passantes: andam devagar entre pontos da rua, param, olham em volta (nunca bloqueiam uma porta por muito tempo)
      const cits = (roster.citizens || []).slice(0, 3);
      cits.forEach((def, i) => {
        const pup = new R.Puppet({ look: npcLook(def.look, def.name), origin, equip: { cls: 'fist', body: 'light', head: -1 }, facing: i % 2 ? -1 : 1, scale: 0.94 });
        pup.driven = true; pup.x = pup.px = pup.tx = 500 + i * 1100 + AoB.cosmetic.float(-120, 120); pup.y = R.Plaza.WALK + 8 + i * 5;
        walkers.push({ pup, def, goal: pup.x, wait: AoB.cosmetic.float(0.5, 3), spd: AoB.cosmetic.float(70, 95), line: i });
      });
      all = npcs.map(n => n.pup).concat(walkers.map(n => n.pup), [hero]);
    }
    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants); }

    // ---------- HUD ----------
    function buildHud() {
      const root = el('div', { class: 'pz' });
      hud.name = el('span', null, state.hero.name); hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm');
      hud.gold = el('span', { class: 'pz-gold' });
      const sheetBtn = UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() });
      // o inventário (equipado + bolsa + poções) mora na aba da ficha; ganha botão e tecla próprios porque é o que o jogador procura
      const bagBtn = UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') });
      hud.alert = el('span', { class: 'pz-dot', hidden: true, 'aria-label': 'Pontos para gastar' });
      sheetBtn.append(hud.alert);
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.35rem' } }, bagBtn, sheetBtn))));
      hud.city = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, city.name)), hud.clock = el('div', { class: 'pz-clock' }));
      root.append(hud.city);
      // mapa da rua: a praça inteira numa trilha, com o herói andando nela. Tocar num lugar leva o herói até lá.
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'Lugares da praça' });
      const track = el('div', { class: 'pz-map__track' }); hud.map.append(track);
      for (const p of PL) {
        const b = el('button', { type: 'button', class: 'pz-map__pin', style: { left: (p.x / WORLD_W * 100).toFixed(2) + '%' }, 'aria-label': `Ir até: ${p.name}`, 'data-tip': p.name, onclick: () => goTo(p, true) });
        b.innerHTML = AoB.Icons.svg(p.icon, 18); if (p.id === 'arena') b.classList.add('pz-map__pin--hero'); track.append(b);
      }
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); track.append(hud.me);
      root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' });
      root.append(hud.prompt);
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      refreshHud(true);
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world;
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${hr.unspent}|${hr.stylePoints}|${wd.day}|${Math.floor(wd.time)}|${wd.weather}`;
      if (!force && sig === shown.sig) return;
      const goldUp = shown.gold !== undefined && hr.gold !== shown.gold;
      shown = { sig, gold: hr.gold };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold')); if (goldUp) { hud.gold.classList.remove('bump'); void hud.gold.offsetWidth; hud.gold.classList.add('bump'); }
      hud.alert.hidden = !(hr.unspent > 0 || hr.stylePoints > 0);
      const t = wd.time, night = t >= 20 || t < 6, wIco = { rain: 'rain', cloud: 'cloud', wind: 'cloud' }[wd.weather];
      hud.clock.innerHTML = ''; hud.clock.append(UI.chip(night ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`)); if (wIco) hud.clock.append(UI.chip(wIco, { rain: 'Chuva', cloud: 'Nublado', wind: 'Vento' }[wd.weather]));
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; const hd = P.sheet(tab); afterPanel(hd, null); }
    function afterPanel(hd, place) {
      if (!hd) return; const prev = hd.onClose;
      hd.onClose = () => {
        if (prev) prev();
        if (AoB.Engine.sceneId !== 'plaza' || !hero) return;
        hero.equip = Object.assign(hero.equip, heroEquip());          // trocou de arma/armadura? o boneco muda na hora
        refreshHud(true); syncWorld();
        if (place && place.id !== 'board') AoB.Audio.play('door_close', { vol: 0.45 });
      };
    }
    const OPEN = { gate: () => P.gate(), tavern: () => P.tavern(), smith: () => P.shop('smith'), armorer: () => P.shop('armorer'), arena: () => P.arena(), arcane: () => P.shop('arcane'), school: () => P.school(), board: () => P.board() };
    function openPlace(p) {
      if (UI.stack.length || AoB.Engine.busy) return;
      target = null; hero.setState('idle'); hero.facing = p.x >= hero.x ? 1 : -1;
      AoB.Audio.play(p.id === 'board' ? 'shuffle' : 'door_open', { vol: 0.5, rate: 1 + AoB.cosmetic.float(-0.05, 0.05) });
      if (AoB.Tips) AoB.Tips.hide();
      afterPanel(OPEN[p.id](), p);
    }
    function talk(n) {
      const lines = n.def.lines || []; if (!lines.length) return;
      n.line = ((n.line === undefined ? -1 : n.line) + 1) % lines.length;
      showSay(n.pup, n.def.name, lines[n.line]); n.pup.facing = hero.x >= n.pup.x ? 1 : -1; n.wait = Math.max(n.wait || 0, 3.5);
      AoB.Audio.play('ui_click', { vol: 0.35, rate: 0.8 });
    }
    function showSay(pup, name, text) {
      say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = 4.2;
      say.classList.add('is-on');
    }
    function goTo(p, open) {
      if (UI.stack.length) return;
      const dx = p.x - hero.x; if (Math.abs(dx) < 40) { if (open) openPlace(p); return; }
      target = { x: p.x - Math.sign(dx) * 24, place: open ? p : null, run: Math.abs(dx) > 700 };
      AoB.Audio.play('ui_click', { vol: 0.5 });
    }
    function openPause() {
      if (UI.stack.length) return;
      hero.setState('idle'); target = null;
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }),
        UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open() }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // Hora, clima, música e ambiente acompanham o estado do mundo (dormir na taverna ou viajar mudam tudo de uma vez).
    function syncWorld() {
      const wd = state.world; plaza.setTime(wd.time, wd.weather);
      const night = isNight();
      if (night !== nightMusic) { nightMusic = night; AoB.Music.play(night ? 'hub_night' : (city.music || 'hub_day')); }
      const amb = {}; for (const a of city.ambience || []) amb[a] = a === 'amb_crowd' ? (night ? 0.08 : 0.22) : 0.32;
      if (night) amb.amb_crickets = 0.3; else if (city.arch === 'wood') amb.amb_birds = Math.max(amb.amb_birds || 0, 0.25);
      if (wd.weather === 'rain') amb.amb_rain = 0.5; if (wd.weather === 'wind') amb.amb_wind = Math.max(amb.amb_wind || 0, 0.38);
      AoB.Audio.ambience(amb);
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1);
      city = D.cities[state.world.city] || D.cities[D.cityOrder[0]];
      plaza = new R.Plaza({ city, time: state.world.time, weather: state.world.weather });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = R.Plaza.WALK;
      // de onde o herói aparece: chegando de viagem, pelo Portão; voltando de uma luta, na porta da Arena; ao carregar, perto dela
      const arena = placeById('arena'), gate = placeById('gate');
      hero.x = params.arrive ? gate.x + 250 : params.from === 'combat' ? arena.x + 30 : arena.x - 180;
      hero.px = hero.tx = hero.x; hero.facing = params.from === 'combat' ? -1 : 1;
      cam.x = cam.px = hero.x;
      makeNpcs(); buildHud();
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      nightMusic = null; syncWorld();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'plaza') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); syncWorld(); });
      cleanups.push(offP, offW);
      if (params.arrive) {
        g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') { UI.banner(city.name, `Dia ${state.world.day}`, { kind: 'gold', ms: 1800 }); AoB.Audio.play('title_hit', { vol: 0.45 }); } }, 380);
      }
      if (params.first) g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza' && !moved && AoB.Tips) AoB.Tips.maybe('move', AoB.Input.mode === 'touch' ? 'Arraste o direcional para andar, ou toque num lugar do mapa lá embaixo.' : D.tips.move, { icon: 'advance', ms: 60000 }); }, 2300);
      if (!params.first) Run.save();
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none');
      if (AoB.Tips) AoB.Tips.hide(true);
      plaza = null; hero = null; npcs = []; walkers = []; all = [];
    };
    S.resize = function (W, H) { w = W; h = H; k = h / R.Plaza.H0; if (plaza) plaza.resize(w, h, AoB.Engine.dpr); };

    // toque/clique na rua: ir até lá; num prédio ou morador, ir e entrar
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
      const wx = (sx - w / 2) / k + cam.x, wy = sy / k;
      for (const n of walkers) if (Math.abs(wx - n.pup.x) < 30 && wy > n.pup.y - n.pup.height && wy < n.pup.y + 6) { target = { x: n.pup.x - Math.sign(n.pup.x - hero.x) * 50, talk: n }; return; }
      const p = plaza.placeAt(wx, wy) || (npcs.find(n => Math.abs(wx - n.pup.x) < 32 && wy > n.pup.y - n.pup.height && wy < n.pup.y + 6) || {}).place;
      if (p) { goTo(p, true); return; }
      if (wy > R.Plaza.BASE - 20) target = { x: clamp(wx, 90, WORLD_W - 60), place: null };
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return;
      time += dt; plaza.update(dt);
      const In = AoB.Input, ax = In.axis().x, run = In.down('run');
      let vx = 0;
      if (Math.abs(ax) > 0.15) { target = null; vx = ax * (run ? RUN_SPD : WALK_SPD); }
      else if (target) {
        const dx = target.x - hero.x, spd = target.run || run ? RUN_SPD : WALK_SPD;
        if (Math.abs(dx) <= spd * dt + 0.5) { hero.x = target.x; const t0 = target; target = null; if (t0.place) openPlace(t0.place); else if (t0.talk) talk(t0.talk); }
        else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx) {
        if (!moved) { moved = true; if (AoB.Tips) AoB.Tips.hide(); }
        hero.x = clamp(hero.x + vx * dt, 90, WORLD_W - 60); hero.tx = hero.x;
        const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
        if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);             // a passada acompanha a velocidade (correr não desliza os pés)
        const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play(STEP_SND[city.arch] || 'step_stone', { vol: Math.abs(vx) > WALK_SPD ? 0.3 : 0.2, rate: 1 + AoB.cosmetic.float(-0.08, 0.08) }); }
      } else if (hero.state === 'walk') hero.setState('idle');

      // moradores de porta: viram para o herói quando ele chega perto, cumprimentam uma vez e fazem o seu ofício de vez em quando
      for (const n of npcs) {
        n.pup.update(dt);
        const dx = hero.x - n.pup.x, closeBy = Math.abs(dx) < 300;
        const want = closeBy ? Math.sign(dx) || 1 : (n.place.x < 1980 ? 1 : -1); if (want !== n.pup.facing && Math.abs(dx) > 14) n.pup.facing = want;
        n.nextAct -= dt;
        if (n.nextAct <= 0 && n.pup.state === 'idle') {
          n.nextAct = AoB.cosmetic.float(3.5, 7);
          if (n.place.role === 'smith') { n.pup.facing = -1; n.pup.attack('chop', { onHit: () => { if (Math.abs(hero.x - n.pup.x) < 700) AoB.Audio.play('forge', { vol: 0.22 }); } }); }
          else if (n.place.role === 'trainer' && !closeBy) n.pup.attack('thrust', {});
        }
        if (Math.abs(dx) < 150 && !n.greeted && !UI.stack.length) { n.greeted = true; showSay(n.pup, n.def.name, n.def.lines[0]); }
        if (Math.abs(dx) > 520) n.greeted = false;
      }
      // passantes
      for (const n of walkers) {
        n.pup.update(dt);
        if (n.wait > 0) { n.wait -= dt; if (n.pup.state === 'walk') n.pup.setState('idle'); if (n.wait <= 0) n.goal = clamp(n.pup.x + AoB.cosmetic.float(-520, 520), 140, WORLD_W - 140); continue; }
        const dx = n.goal - n.pup.x;
        if (Math.abs(dx) < 4) { n.wait = AoB.cosmetic.float(1.5, 5); continue; }
        const v = Math.sign(dx) * n.spd; n.pup.x += v * dt; n.pup.tx = n.pup.x; n.pup.facing = Math.sign(v);
        if (n.pup.state !== 'walk') n.pup.setState('walk', { dir: 1 });
        n.pup.t += dt * (n.spd / WALK_SPD - 1);
      }

      // o que dá para usar agora (o mais perto ganha)
      near = null; let best = 1e9;
      for (const p of PL) { const d = Math.abs(hero.x - p.x), r = Math.max(84, p.w * 0.34); if (d < r && d < best) { best = d; near = { kind: 'place', p }; } }
      for (const n of walkers) { const d = Math.abs(hero.x - n.pup.x); if (d < 64 && d < best * 0.8) { best = d; near = { kind: 'talk', n }; } }
      if (near && near.kind === 'place' && AoB.Tips && moved) AoB.Tips.maybe('npc', AoB.Input.mode === 'touch' ? 'Toque em Usar para entrar ou conversar.' : D.tips.npc, { icon: 'hand', ms: 60000 });
      if ((In.pressed('interact') || In.pressed('confirm')) && near) { if (near.kind === 'place') openPlace(near.p); else talk(near.n); }
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      // câmera: segue com folga e olha um pouco para onde o herói anda
      cam.px = cam.x; const viewW = w / k;
      let tx = hero.x + hero.facing * (vx ? 90 : 40);
      tx = viewW >= WORLD_W ? WORLD_W / 2 : clamp(tx, viewW / 2, WORLD_W - viewW / 2);
      cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0) { say._t -= dt; if (say._t <= 0) say.classList.remove('is-on'); }
      if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!plaza || !hero) return;
      const cx = cam.px + (cam.x - cam.px) * alpha;
      plaza.drawBack(c, cx);
      c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      const vl = cx - w / k / 2 - 80, vr = cx + w / k / 2 + 80;
      all.sort((a, b) => a.y - b.y);
      for (const p of all) { if (p.x < vl || p.x > vr) continue; p.draw(c, alpha); }
      c.restore();
      plaza.drawFront(c, cx, hero);
      placeDom(cx);
    };
    // prompt e fala acompanham o mundo (posição em tela calculada do mundo, nunca chumbada)
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k];
      const ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length) {
        const label = near.kind === 'place' ? near.p.verb : 'Conversar', name = near.kind === 'place' ? near.p.name : near.n.def.name;
        const key = near.kind + label + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, label), el('span', null, name)); }
        const ax = near.kind === 'place' ? near.p.x : near.n.pup.x, ay = near.kind === 'place' ? R.Plaza.BASE - Math.min(near.p.h, 250) - 6 : near.n.pup.y - near.n.pup.height - 16;
        const [sx, sy] = toS(ax, ay);
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.remove('is-ready'); }
      if (say && say._t > 0 && say._pup) { const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      const pct = (hero.x / WORLD_W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
