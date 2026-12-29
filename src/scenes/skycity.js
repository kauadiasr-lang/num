/* A cidade do Céu — a cena andável atrás do portão (desenho: src/render/skycity.js; regras: src/game/grace.js e coliseum.js).
 * Pedido do jogador: "atrás do portão vamos ter a cidade mais bonita do jogo até agora, com um coliseu". Só entra quem foi aceito.
 *  portão (volta à passagem) · fonte (a oração do dia) · loja de Marlene Abener · Casa dos Aceitos (os cinco que aceitaram você) ·
 *  Coliseu (os Marlenios, e os vencidos passeando na frente dele) · estrebaria das nuvens (o Pégaso) · mirante (descer voando)
 * Aqui ninguém ataca ninguém: a única luta é a que o herói pede no Coliseu. Mesmo jeito de andar das outras cenas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, CAM_EASE = 5;
  const PLACE = {
    gate: { lab: 'Sair', name: 'A passagem dos anjos', icon: 'gate', y: 196 }, fountain: { lab: 'Rezar', name: 'Fonte da cidade', icon: 'drop', y: 216 }, shop: { lab: 'Comprar', name: 'Marlene Abener', icon: 'charm', y: 0 },
    house: { lab: 'Bater', name: 'Casa dos Aceitos', icon: 'home', y: 232 }, colis: { lab: 'Entrar', name: 'Coliseu do Céu', icon: 'trophy', y: 250 }, stable: { lab: 'Ver', name: 'Estrebaria das Nuvens', icon: 'wings', y: 224 }, view: { lab: 'Olhar', name: 'Mirante', icon: 'eye', y: 220 } };
  const KEEPER = ['Uriel, da estrebaria', 'Ele só leva quem subiu por conta própria. Lá embaixo o fôlego acaba; aqui as nuvens seguram.'];
  const TALK = {
    angel: ['Fui eu quem abriu a porta. Os outros dizem que foram eles.', 'Eu guardo a sua lâmina na memória: parada, a um dedo de mim.', 'Aqui a noite não cai. No começo a gente estranha.', 'Os sinos de baixo chegam até aqui. Baixinho.', 'Você podia ter terminado. Eu também não entendi, no começo.'],
    citizen: ['Dizem que MARLENIO V já caiu quatro vezes. Ele conta para todo mundo.', 'A Marlene me vendeu uma nuvem. Era só uma sandália, mas eu juro que era uma nuvem.', 'Se MARLENIO IV começar a contar, corra para perto dele.', 'Ninguém senta na cadeira do líder. Nem para limpar.', 'O GOAT bebe da fonte à noite, quando acha que ninguém vê.', 'Você tem o queixo dos MARLENIOS. Não diga isso perto do Coliseu.'],
    marlene: ['Entre, entre! Não olhe o preço antes de olhar a peça.', 'Abener. Com A. Os do Coliseu são MARLENIOS, eu sou MARLENE: não é parente, é azar.', 'Tudo aqui caiu do lado certo da nuvem.'],
    bought: ['Ficou melhor em você do que no gancho.', 'Leve. E volte inteiro, que freguês morto não elogia.'],
    beaten: { m2: 'Reli a nossa luta inteira. Você ainda me surpreende na mesma página.', m4: 'Eu parei no três. Pense nisso: no três.', m5: 'Cinco pedaços, e você achou todos. Estou colando.', goat: 'Se um dia a sede vencer, quero que seja você na porta.', ltz: 'Morri duas vezes. A segunda foi por sua conta. Agora trate de continuar vivo: alguém precisa ser o primeiro.' } };

  AoB.Scenes.skycity = function () {
    const S = { id: 'skycity' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels, HV = R.SkyCity, W = HV.W, AT = HV.AT;
    let state, view, hero, folk = [], w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, time = 0, plazaAt = null, praying = 0, fly = 0, chime = 6;
    let hud = {}, cleanups = [], say = null, leaving = false, shown = '', drawList = [], probe = null, ride = null; const pets = [];

    const heroEquip = () => R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes);
    const bare = { cls: 'fist', body: 'light', head: -1 };
    function person(kind, id, name, look, origin, equip, x, o = {}) {
      const pup = new R.Puppet({ look, origin, equip, facing: o.face || -1, scale: o.scale || 0.96 }); pup.driven = true; pup.x = pup.px = pup.tx = x; pup.y = HV.WALK + (o.dy || 0); if (o.lift) pup.lift = o.lift;
      folk.push({ kind, id, name, pup, home: x, goal: x, wait: AoB.cosmetic.float(1, 5), spd: AoB.cosmetic.float(58, 82), walk: o.walk || 0, lift: o.lift || 0, ph: folk.length * 1.7 });
    }
    /** Quem mora aqui: Marlene no balcão, os cinco que aceitaram o herói, quatro moradores e os Marlenios já vencidos. */
    function makeFolk() {
      folk = []; const r = AoB.dailyRng(state.seed, state.world.day, 'ceu_povo'), hero0 = state.hero, wh = (hero0.grace && hero0.grace.who) || [];
      person('marlene', 'marlene', 'Marlene Abener', { sex: 'f', skin: '#edbd96', hair: '#f3cf52', tint: '#2f8f5b', plume: '#f0bd48', hairStyle: 27, beard: 0, scale: 1, halo: true, robe: { c: '#fff6e6', m: '#2f9a5f' } }, 'humano', bare, AT.shop + 128, { face: -1, dy: -10 });
      const spots = [AT.house - 230, AT.house + 40, AT.house + 250, 1130, 3860];
      wh.forEach((a, i) => { const A = D.angels[a.k], fl = a.k === 'arco'; person('angel', i, a.n, { sex: a.sex, skin: '#f3dcc6', hair: a.hair, tint: '#f7f1e8', plume: '#f0bd48', hairStyle: [2, 27, 28][i % 3], beard: 0, scale: 1.12, angel: a.k }, 'elfo', R.equipLook({ weapon: `w_${A.cls}_${Game.tierOf(hero0.level)}`, body: `b_${A.body}_${Game.tierOf(hero0.level)}`, head: null, offhand: null }), spots[i], { face: i % 2 ? 1 : -1, scale: 1, dy: -8, lift: fl ? 78 : 0 }); });
      const names = r.shuffle ? r.shuffle(['Noêmia', 'Teodoro', 'Isaura', 'Baltasar', 'Celeste', 'Horácio']) : ['Noêmia', 'Teodoro', 'Isaura', 'Baltasar'], fem = { 'Noêmia': 1, Isaura: 1, Celeste: 1 };
      [520, 1810, 2420, 3760].forEach((x, i) => { const n = names[i], o = ['humano', 'elfo', 'orc', 'humano'][i], sex = fem[n] ? 'f' : 'm';
        person('citizen', i, n, { sex, skin: r.pick(D.npcSkins[o]), hair: r.pick(D.looks.hair), tint: ['#f4ead8', '#cfe0f6', '#f6d9dc', '#dcecd2'][i], plume: '#f0bd48', ...Game.npcHair(r, sex, o), scale: 1, halo: true, robe: [{ c: '#fffaf0', m: '#6f97da' }, { c: '#dfeafc', m: '#f0c25a' }, { c: '#fdeee9', m: '#d9688c' }, { c: '#f3f7e8', m: '#8a78cc' }][i] }, o, bare, x, { walk: 190, dy: -4 + (i % 2) * 6 }); });
      const n = Game.colisWon(hero0), t = Game.tierOf(hero0.level);
      Game.COLIS.ORDER.concat('ltz').slice(0, n).forEach((id, i) => { const M = Game.COLIS.CAST[id]; person('beaten', id, M.name, M.look, M.origin, R.equipLook({ weapon: M.weapon ? `w_${M.weapon}_${t}` : null, body: `b_${M.body}_${t}`, head: null, offhand: M.offhand ? `${M.offhand}_${t}` : null }), [2540, 2670, 3210, 2400, 2820][i], { face: i < 2 || i === 4 ? 1 : -1, scale: 1, dy: i % 2 ? 4 : -6 }); });
    }

    // ---------- HUD (a mesma placa da praça) ----------
    function buildHud() {
      const root = el('div', { class: 'pz pz--sky' }), hr = state.hero;
      hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' }); hud.vit = P.vitalsHud();
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, el('span', null, hr.name), hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold,
        el('div', { class: 'row', style: { gap: '.3rem' } }, UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() }), UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') })))));
      hud.info = el('div', { class: 'pz-clock' }); root.append(el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, 'Cidade do Céu')), hud.info));
      hud.track = el('div', { class: 'pz-map__track' }); root.append(el('nav', { class: 'pz-map', 'aria-label': 'Cidade do Céu' }, hud.track));
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); say = el('div', { class: 'pz-say', role: 'status' }); root.append(hud.prompt, say);
      doc.getElementById('hud').append(root); hud.root = root; requestAnimationFrame(() => root.classList.add('is-in')); buildPins(); refreshHud(true);
    }
    function buildPins() {
      const tr = hud.track; tr.innerHTML = '';
      for (const id in AT) { const p = PLACE[id], quest = id === 'colis' && Game.colisWon(state.hero) <= Game.COLIS.LTZ || id === 'fountain' && Game.prayWhy(state).ok, b = el('button', { type: 'button', class: 'pz-map__pin' + (quest ? ' is-quest' : ''), style: { left: (AT[id] / W * 100).toFixed(2) + '%' }, 'aria-label': p.name, 'data-tip': p.name, onclick: () => walkTo(AT[id], id) }); b.innerHTML = AoB.Icons.svg(p.icon, 16); tr.append(b); }
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), tears = (hr.mats && hr.mats.lagrima) || 0, n = Game.colisWon(hr), sig = [hr.level, hr.xp, hr.gold, tears, n, Math.round(Game.hpf(hr) * 100), hr.fatigue].join('|'); if (!force && sig === shown) return; shown = sig;
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force); hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      hud.info.innerHTML = ''; hud.info.append(UI.chip('trophy', `Coliseu ${n}/${Game.COLIS.LTZ + 1}`, 'chip--gold', 'Quantos do Coliseu você já venceu'), UI.chip('drop', String(tears), '', 'Lágrimas de Vigília'));
    }

    // ---------- ações ----------
    function after(hd) { if (!hd) return hd; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'skycity' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = state.hero.look; refreshHud(true); }; return hd; }
    function openSheet(tab) { if (UI.stack.length || leaving) return; stop(); after(P.sheet(tab)); }
    function walkTo(x, what) { if (UI.stack.length || leaving) return; target = { x: clamp(x, 110, W - 110), run: Math.abs(x - hero.x) > 700, what }; AoB.Audio.play('ui_click', { vol: 0.5 }); }
    function showSay(pup, name, text, sec = 4.6) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = sec; say.classList.add('is-on'); say._h = say.offsetHeight; }
    function stop(faceX) { if (!hero) return; target = null; if (hero.state === 'walk') hero.setState('idle'); if (faceX !== undefined && Math.abs(faceX - hero.x) > 4) hero.facing = faceX >= hero.x ? 1 : -1; }
    const riding = () => !!(ride && ride.on);
    const plaza = extra => AoB.Engine.go('plaza', Object.assign({ state, slot: Run.slot, at: plazaAt != null ? plazaAt : undefined }, extra || {}), { cx: 0.5, cy: 0.6 });
    function toPassage() { if (UI.stack.length || AoB.Engine.busy || leaving) return; leaving = true; stop(); Run.save(); AoB.Audio.play('chimes', { vol: 0.6 }); AoB.Engine.go('heaven', { state, slot: Run.slot, from: 'city', at: Game.HEAVEN.GATE - 120, plazaAt }, { cx: 0.5, cy: 0.5 }); }
    function flyTo(id) {
      if (leaving) return; leaving = true; stop(); fly = 0.001; if (!riding()) hero.setState('victory'); AoB.Audio.play('wings', { vol: 1, rate: 0.8 }); AoB.Audio.play('whiff', { vol: 0.5, rate: 0.6, delay: 0.3 });
      const same = id === state.world.city;
      g.setTimeout(async () => { if (AoB.Engine.sceneId !== 'skycity') return; let disc = null; const w0 = state.world; w0.city = id; if (!w0.visited.includes(id)) w0.visited.push(id); if (!same) disc = Game.discover && Game.discover(state, 'city:' + id); Game.advanceTime(state, 1); Game.refreshWorld(state); Run.save(); plaza(same ? {} : { at: undefined, arrive: true }); if (AoB.SideUI && disc) AoB.SideUI.discovered(disc, 2500); }, AoB.Settings.get('reduceMotion') ? 200 : 900);
    }
    function fight(i) {
      const f = Game.colisFight(state, i); if (!f || AoB.Engine.busy || leaving) return; leaving = true; stop(AT.colis); Run.save(); AoB.Audio.play('drum_deep', { vol: 0.7 }); AoB.Audio.play('cheer', { vol: 0.5, delay: 0.2 });
      AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'), ret: (what, ok) => AoB.Engine.go('skycity', { state, slot: Run.slot, from: 'combat', at: AT.colis, won: ok && what !== 'rewind' ? f.colis.id : null, first: !f.colis.beaten, plazaAt }, { cx: 0.5, cy: 0.6 }) }, { cx: 0.5, cy: 0.5 });
    }
    function pray() {
      stop(AT.fountain); const y = Game.prayWhy(state); if (!y.ok) { AoB.Audio.play('ui_deny', { vol: 0.5 }); showSay(hero, state.hero.name, y.why); return; }
      if (riding()) ride.getDown();                  // para rezar, apeia
      const r = Game.pray(state); if (!r) return; praying = 1.9; hero.setState('cast'); Run.save(); AoB.Audio.play('chimes', { vol: 0.8 }); AoB.Audio.play('heal', { vol: 0.6, delay: 0.3 }); AoB.Audio.play('reveal_rare', { vol: 0.7, delay: 0.7 });
      g.setTimeout(() => { if (AoB.Engine.sceneId !== 'skycity') return; UI.banner('A fonte ouviu', `Vida cheia · +${r.tears} Lágrimas de Vigília`, { kind: 'gold', ms: 2200 }); buildPins(); refreshHud(true); }, 650);
    }
    const line = (L, n) => L[(n + state.world.day + (S._n = (S._n || 0) + 1)) % L.length];
    function talk(f) {
      stop(f.pup.x); f.wait = 5; f.goal = f.pup.x; f.pup.facing = Math.sign(hero.x - f.pup.x) || 1; AoB.Audio.play('ui_tick', { vol: 0.4 });
      showSay(f.pup, f.name, f.kind === 'beaten' ? TALK.beaten[f.id] : line(TALK[f.kind], f.kind === 'angel' ? f.id : 0));
    }
    const marlene = () => folk.find(f => f.kind === 'marlene');
    function use(n) {
      if (!n || UI.stack.length || AoB.Engine.busy || leaving || praying > 0) return;
      if (n.kind === 'folk') { if (n.f.kind === 'marlene') return use({ kind: 'shop' }); return talk(n.f); }
      const id = n.kind; stop(AT[id]);
      if (id === 'gate') toPassage(); else if (id === 'fountain') pray();
      else if (id === 'shop') { talk(marlene()); after(AoB.SkyUI.shop({ state, bought: () => { const m = marlene(); g.setTimeout(() => { if (hero && m) showSay(m.pup, m.name, line(TALK.bought, 0)); }, 250); } })); }
      else if (id === 'house') { const a = folk.filter(f => f.kind === 'angel').sort((x, y) => Math.abs(x.pup.x - hero.x) - Math.abs(y.pup.x - hero.x))[0]; AoB.Audio.play('chimes', { vol: 0.5 }); if (a) talk(a); }
      else if (id === 'colis') after(AoB.SkyUI.coliseum({ state, fight })); else if (id === 'view') after(AoB.SkyUI.lookout({ state, fly: flyTo }));
      else if (id === 'stable') { const hd = P.stable({ kind: 'pegaso', sky: true, title: 'Estrebaria das Nuvens', keeper: KEEPER }); after(hd); const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (ride && hero) ride.sync(); }; }
    }
    function openPause() {
      if (UI.stack.length || leaving) return; stop(); Run.save();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }), UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn(`Descer para ${D.cities[state.world.city].name}`, { variant: 'ghost', icon: 'gate', onClick: () => { h2.close(); leaving = true; Run.save(); AoB.Audio.play('wings', { vol: 1, rate: 0.8 }); plaza(); } }), UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('ceu') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); if (UI.saveIcon) UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1); plazaAt = params.plazaAt != null ? params.plazaAt : null; leaving = false; praying = 0; fly = 0;
      if (!Game.heavenWhy(state).ok || !Game.welcomed(state.hero)) { g.setTimeout(() => AoB.Engine.go('plaza', { state, slot: Run.slot }, { instant: true }), 0); return; }
      for (const kind of new Set(((state.hero.grace && state.hero.grace.who) || []).map(a => a.k))) R.Angels.warm(kind, 1);
      view = new HV(); hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = HV.WALK; hero.x = hero.px = hero.tx = clamp(params.at != null ? params.at : AT.gate + 70, 110, W - 110); cam.x = cam.px = hero.x;
      makeFolk(); buildHud(); AoB.Input.setTouchLayout('hub');
      ride = AoB.Ride && Game.mountOf ? AoB.Ride.make({ state, hero, place: 'ceu', y: HV.WALK, save: () => Run.save() }) : null; doc.getElementById('btn-pause').hidden = false; AoB.Music.play('hub_sylvaneth'); AoB.Audio.ambience({ amb_birds: 0.14, amb_wind: 0.06, amb_sea: 0.05 });
      cleanups.push(AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'skycity') openPause(); }), AoB.bus.on('world-changed', () => { if (hud.root) refreshHud(true); }));
      const later = (ms, f) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'skycity' && hero) f(); }, ms);
      if (params.from !== 'combat') { later(500, () => { UI.banner('Cidade do Céu', Game.colisWon(state.hero) ? 'Bem-vindo de volta' : 'Os portões se fecham atrás de quem precisa descansar', { kind: 'gold', ms: 2600 }); AoB.Audio.play('chimes', { vol: 0.7 }); }); later(3400, () => { if (AoB.Tips) AoB.Tips.first('sky_city'); }); }
      else if (params.won) later(600, () => { const f = folk.find(x => x.kind === 'beaten' && x.id === params.won); if (f) { stop(f.pup.x); showSay(f.pup, f.name, params.first ? Game.COLIS.CAST[params.won].defeat : TALK.beaten[params.won], 5); } if (params.first && Game.colisWon(state.hero) === Game.COLIS.ORDER.length) later(2600, () => { AoB.Audio.play('rubble', { vol: 0.5, rate: 0.6 }); AoB.Audio.play('bell_toll', { vol: 0.6, rate: 0.7 }); UI.banner('MARLENIOLTZ I', 'Alguém se levantou na cadeira do líder', { kind: 'gold', ms: 3000 }); }); if (params.first && params.won === 'ltz') later(2800, () => { AoB.Audio.play('bell_toll', { vol: 0.6 }); AoB.Audio.play('cheer', { vol: 0.6, delay: 0.3 }); UI.banner('Só pode haver um', 'O Coliseu do Céu é seu', { kind: 'gold', ms: 3000 }); }); });
      Run.save();
      if (AoB.qa) AoB.qaSky = { x: () => hero && hero.x, tp: x => { hero.x = hero.px = hero.tx = clamp(x, 110, W - 110); cam.x = cam.px = hero.x; target = null; }, walk: x => { target = { x: clamp(x, 110, W - 110), run: true }; }, near: () => near && (near.f ? near.f.name : near.kind), use: () => use(near), go: id => use({ kind: id }), folk: () => folk.map(f => ({ kind: f.kind, name: f.name, x: f.pup.x })), ride: () => ride, AT };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (ride) ride.exit(); ride = null; AoB.Audio.bedsStop && AoB.Audio.bedsStop();
      if (hud.root) hud.root.remove(); hud = {}; say = null; const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true); view = null; hero = null; folk = []; drawList = []; near = null; target = null; shown = '';
    };
    S.resize = function (W2, H2) { w = W2; h = H2; k = h / HV.H0; if (view) view.resize(w, h, AoB.Engine.dpr); };
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0 || leaving) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      for (const f of folk) if (Math.abs(wx - f.pup.x) < 46 && wy > f.pup.y - f.lift - 140 && wy < f.pup.y + 8) { target = { x: clamp(f.pup.x - 72 * Math.sign(f.pup.x - hero.x || 1), 110, W - 110), run: Math.abs(f.pup.x - hero.x) > 700, folk: f }; f.wait = Math.max(f.wait, 4); f.goal = f.pup.x; return; }
      const pl = view.placeAt(wx, wy); if (pl) { walkTo(AT[pl], pl); return; } if (wy > HV.WALK - 70) walkTo(wx);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return; time += dt; view.update(dt); const In = AoB.Input, ax = In.axis().x, still = leaving || praying > 0, pace = Game.jurSpeed(state.hero);
      if (praying > 0 && (praying -= dt) <= 0) hero.setState('idle'); if (fly > 0) fly = Math.min(1, fly + dt * 1.15);
      let vx = 0; const spdOf = run => (riding() ? ride.speed(run) : (run ? RUN_SPD : WALK_SPD) * pace);      // montado: trote e galope (que voa)
      if (!still && Math.abs(ax) > 0.15 && !UI.stack.length) { target = null; vx = ax * spdOf(In.down('run')); }
      else if (!still && target) {
        const dx = target.x - hero.x, spd = spdOf(target.run || In.down('run'));
        if (Math.abs(dx) <= spd * dt + 0.5) { hero.x = target.x; const t0 = target; target = null; if (t0.folk) use({ kind: 'folk', f: t0.folk }); else if (t0.what) use({ kind: t0.what }); } else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx && riding()) { hero.x = clamp(hero.x + vx * dt, 110, W - 110); hero.tx = hero.x; }      // o passo, o som e o boneco ficam com o ride.step
      else if (vx) {
        hero.x = clamp(hero.x + vx * dt, 110, W - 110); hero.tx = hero.x; const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f; if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1); const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play('step_stone', { vol: Math.abs(vx) > WALK_SPD * pace + 1 ? 0.28 : 0.18, rate: 1.05 + AoB.cosmetic.float(0, 0.12) }); }
      } else if (hero.state === 'walk') hero.setState('idle');
      if (ride) ride.step(dt, leaving ? 0 : vx);
      if (In.pressed('mount') && ride && !UI.stack.length && !leaving && praying <= 0) ride.toggle();
      if ((chime -= dt) <= 0) { chime = 14 + AoB.cosmetic.float(0, 12); AoB.Audio.play(AoB.cosmetic.chance && AoB.cosmetic.chance(0.5) ? 'wings' : 'chimes', { vol: 0.09, rate: 0.8 + AoB.cosmetic.float(0, 0.3) }); }

      // ---------- moradores: passeiam em volta de casa, param e olham quem chega perto; quem voa flutua ----------
      for (const f of folk) {
        const p = f.pup; if (Math.abs(p.x - cam.x) > w / k / 2 + 260) continue; p.update(dt); const d = hero.x - p.x; if (f.lift) p.lift = f.lift + Math.sin(time * 1.6 + f.ph) * 6;
        if (!f.walk || Math.abs(d) < 90) { if (Math.abs(d) < 170 && Math.abs(d) > 14) p.facing = Math.sign(d); if (p.state === 'walk') p.setState('idle'); f.wait = Math.max(f.wait, 0.8); continue; }
        if (f.wait > 0) { f.wait -= dt; if (p.state === 'walk') p.setState('idle'); if (f.wait <= 0) f.goal = clamp(f.home + AoB.cosmetic.float(-f.walk, f.walk), 120, W - 120); continue; }
        const gx = f.goal - p.x; if (Math.abs(gx) < 3) { f.wait = AoB.cosmetic.float(2, 6); continue; } const s = Math.sign(gx); p.facing = s; if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += s * f.spd * dt; p.tx = p.x; p.t += dt * (f.spd / WALK_SPD - 1);
      }

      // ---------- o que está ao alcance: gente encostada ganha do lugar ----------
      near = null; let best = 1e9; const cand = (kind, x, lim, o) => { const d = Math.abs(hero.x - x); if (d < lim && d < best) { best = d; near = Object.assign({ kind, x }, o); } };
      for (const id in AT) cand(id, AT[id], id === 'colis' ? 150 : 110); for (const f of folk) if (f.kind !== 'marlene') { const d = Math.abs(hero.x - f.pup.x); if (d < 74 && d < best - 20) cand('folk', f.pup.x, 74, { f }); }
      if (ride && ride.aloft()) near = null;
      if ((In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('sheet')) openSheet(); if (In.pressed('item')) openSheet('gear'); if (In.pressed('cancel')) openPause();
      cam.px = cam.x; const vw = w / k, tx = vw >= W ? W / 2 : clamp(hero.x + hero.facing * (vx ? 100 : 50), vw / 2, W - vw / 2); cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0 && (say._t -= dt) <= 0) say.classList.remove('is-on'); if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    /** Morador em carimbo: cada um é pintado numa telinha e repintado 9 vezes por segundo (14 andando), um ou dois por quadro; entre uma
     *  pintura e outra só a posição anda. Medido no celular simulado: sete bonecos inteiros por quadro custavam metade do tempo da rua.
     *  A primeira pintura numa telinha grande acha o tamanho real do desenho; dali em diante só esse recorte (com folga) vai para a tela. */
    const FOLGA = 14;
    function paintFolk(f) {
      const p = f.pup, s = Math.min(2, k * AoB.Engine.dpr), wide = 210, up = 360; let o = f.stamp;
      if (!o || o.s !== s) {
        const b = probe || (probe = AoB.canvas(210, 197)), x = b.getContext('2d', { willReadFrequently: true }); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 210, 197); x.setTransform(0.5, 0, 0, 0.5, (wide - p.x) / 2, (up - p.y) / 2);
        const px = p.px; p.px = p.x; p.draw(x, 1); p.px = px; const d = x.getImageData(0, 0, 210, 197).data; let x0 = 210, y0 = 197, x1 = 0, y1 = 0;
        for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i]) { const a = n % 210, c = n / 210 | 0; if (a < x0) x0 = a; if (a > x1) x1 = a; if (c < y0) y0 = c; if (c > y1) y1 = c; }
        const l = Math.max(wide - x0 * 2, x1 * 2 + 2 - wide) + FOLGA;                             // simétrico: vale para os dois lados que ele pode olhar
        o = f.stamp = { s, l, up: up - y0 * 2 + FOLGA, t: -1 }; o.cv = AoB.canvas(Math.ceil(l * 2 * s), Math.ceil((o.up + Math.max(8, y1 * 2 + 4 - up)) * s)); o.x = o.cv.getContext('2d');
      }
      o.t = time; o.face = p.facing; o.st = p.state; const x = o.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, o.cv.width, o.cv.height); x.setTransform(s, 0, 0, s, (o.l - p.x) * s, (o.up - p.y) * s);
      const px = p.px; p.px = p.x; p.draw(x, 1); p.px = px;
    }
    /** Quem pintar neste quadro: primeiro quem ainda não tem telinha (o que está para entrar na tela vem antes de aparecer), depois a mais velha. */
    function refreshFolk(vl, vr) {
      let best = null, age = 0, fresh = 0;
      for (const f of folk) {
        const p = f.pup, o = f.stamp; if (p.x < vl - 420 || p.x > vr + 420) { f.stamp = null; continue; }              // longe: a telinha volta para a memória
        const on = p.x > vl && p.x < vr; if (!o || o.s !== Math.min(2, k * AoB.Engine.dpr)) { if (on || !fresh) { fresh++; paintFolk(f); } continue; }
        if (!on) continue; const a = o.face !== p.facing || o.st !== p.state ? 9 : (time - o.t) * (p.state === 'walk' ? 1.6 : 1); if (a > 0.11 && a > age) { age = a; best = f; }
      }
      if (best && !fresh) paintFolk(best);
    }
    function stampFolk(c, f, org) { const p = f.pup, o = f.stamp, d = AoB.Engine.dpr, z = k * d / o.s, X = Math.round(org + (p.x - o.l) * k * d), Y = Math.round((p.y - o.up) * k * d); if (z === 1) c.drawImage(o.cv, X, Y); else c.drawImage(o.cv, X, Y, o.cv.width * z, o.cv.height * z); }
    S.draw = function (c, alpha) {
      if (!view || !hero) return; const cx = cam.px + (cam.x - cam.px) * alpha, vl = cx - w / k / 2 - 160, vr = cx + w / k / 2 + 160;
      view.drawBack(c, cx); c.save(); c.translate(view.origin(cx) / AoB.Engine.dpr, 0); c.scale(k, k);
      refreshFolk(vl, vr); drawList.length = 0; for (const f of folk) if (f.stamp && f.pup.x > vl && f.pup.x < vr) drawList.push(f); drawList.sort((a, b) => a.pup.y - b.pup.y);
      const org = view.origin(cx), kd = k * AoB.Engine.dpr, row = back => { c.save(); c.scale(1 / kd, 1 / kd); c.translate(-org, 0); for (const f of drawList) if (f.pup.y <= hero.y === back) stampFolk(c, f, org); c.restore(); };
      row(true);
      // na estrebaria: o Pégaso à venda ou, já sendo seu, o potro que ficou
      if (R.Mount && AT.stable > vl && AT.stable < vr) {
        const own = !!(state.hero.mounts && state.hero.mounts.includes('pegaso')), s = own ? 0.55 : 0.92;
        c.save(); c.translate(AT.stable + (own ? 30 : -6), HV.WALK - 16); c.scale(s, s); R.Mount.drawAlone(c, 'pegaso', 0, 0, own ? -1 : 1, { t: time, saddle: false }); c.restore();
      }
      if (ride) { pets.length = 0; for (const p of ride.pups(pets)) p.draw(c); }
      if (fly > 0) { const e = fly * fly; c.save(); c.translate(160 * e, -HV.WALK * 1.2 * e); hero.draw(c, alpha); c.restore(); } else hero.draw(c, alpha);
      row(false); if (ride) ride.drawFront(c);
      c.restore(); view.drawFront(c, cx); placeDom(cx);
    };
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact'), on = near && !UI.stack.length && !leaving && praying <= 0;
      if (on) {
        const f = near.f, q = PLACE[near.kind], lab = f ? 'Conversar' : q.lab, name = f ? f.name : q.name, key = lab + name; if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const who = f || (near.kind === 'shop' ? marlene() : null), talking = say && say._t > 0 && who && say._pup === who.pup;
        const [sx, sy0] = who ? toS(who.pup.x, who.pup.y - who.pup.height - 28 - who.lift) : toS(near.x, q.y), sy = sy0 - (talking ? (say._h || 0) + 14 : 0);
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
      } else lastPrompt = '';
      hud.prompt.classList.toggle('is-on', !!on); if (ib) ib.classList.toggle('is-ready', !!on);
      if (say && say._t > 0 && say._pup) { const p = say._pup; if (Math.abs(p.x - cx) > w / k / 2 + 30) { say._t = 0; say.classList.remove('is-on'); } else { const [sx, sy] = toS(p.x, p.y - p.height - 30 - (p.lift || 0)); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(100, sy))}px) translate(-50%, -100%)`; } }
      const pct = (hero.x / W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
