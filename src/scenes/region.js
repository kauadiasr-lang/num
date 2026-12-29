/* Subregiões — a cena andável (as regras moram em src/game/regions.js e regionverbs.js; o desenho em src/render/region.js; as
 * janelas de cada lugar em src/ui/regions.js). Entra-se pela boca, na beira da estrada (como nos covis), e cada lugar tem UMA regra
 * que muda o jeito de andar nele:
 *  - Necrópole: quem respira é atacado por todo morador acordado (golpeia primeiro). De dia três dormem nas covas e acordam com
 *    passos perto (correndo, de mais longe): dá para passar andando devagar. Morto-Vivo (ou a Máscara de Osso) anda em paz.
 *  - Aldeia dos Uivos: na noite de lua cheia os aldeões viram lobos. Vila das Máscaras: a máscara vestida muda quem fala com você,
 *    e com a Raposa um batedor de carteira tenta a sorte (reflexo: {interact} a tempo pega a mão dele).
 *  - Posto do Gelo: o calor do corpo acaba longe dos braseiros; em zero, o frio tira vida. Altar do Sol: de dia o calor sobe fora
 *    da sombra do obelisco (que anda com a hora). Mosteiro: ninguém corre. Recife: com a maré alta, sair custa o barqueiro.
 *  - Vale dos Cogumelos: quem sai descobre que passaram horas. Desterrados: o dono da banca roubada parte para cima.
 *  - Avesso: anda-se na Pantera (src/scenes/ride.js) e há sete lumes soltos para juntar (src/game/juramento.js).
 * Mesmo jeito de andar da praça, da floresta e dos covis: teclas, joystick ou um toque no destino; usar de perto. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, CHARGE_SPD = 250, CALM_SPD = 58, CAM_EASE = 5;

  AoB.Scenes.region = function () {
    const S = { id: 'region' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    const RG = R.Region, REG = Game.REGION;
    let state, id, Rd, rs, view, hero, folk = [], all = [], drawList = [];
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, time = 0;
    let hud = {}, cleanups = [], say = null, meter = null, pick = null, walked = 0, clockAcc = 0, warned = {}, keeper = null, abbot = null, markT = 0, mark = null, questSig = '';
    let W = 3400, grace = 0;          // grace: segundos de fôlego na volta de uma luta (ninguém pega o herói enquanto a conta da luta fecha)
    let ride = null, lumes = [], lumeDay = 0, bursts = [];

    const tierNow = () => Game.tierOf(state.hero.level);
    const night = () => Game.nightKey(state) !== null;
    // o rosto que o herói mostra aqui: a máscara do varal (Vila das Máscaras) ou a de osso (Necrópole), só nesta visita
    function heroLook() {
      const m = id === 'mascaras' ? Game.maskOf(state) : id === 'necropole' && rs.v.bone ? 'osso' : null;
      return m ? Object.assign({}, state.hero.look, { mask: m }) : state.hero.look;
    }
    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes); }

    // ---------- moradores ----------
    // Cada um anda perto de casa. A regra do lugar (Game.regionHostile) decide quem parte para cima; quem dorme (Necrópole de dia)
    // fica dentro da cova até alguém passar perto.
    function roleOf() { return { necropole: 'morto', uivos: 'wolf', desterrados: 'guard', sol: 'cult', gelo: 'raider' }[id] || null; }
    function foeFor(res) {
      const role = roleOf(); if (!role) return null;
      if (id === 'desterrados') return Game.stealGuard(state, res.i);
      return Game.regionFoe(state, id, res.i, role, { charged: true });
    }
    function makeFolk() {
      folk = []; rs = Game.regionState(state, id);
      const K = D.regionKits[Rd.kit], dead = Game.regionDead(state);
      for (const res of Game.regionCast(state, id)) {
        if (rs.gone.includes(res.i)) continue;
        const hostile = Game.regionHostile(state, id, res), def = hostile ? foeFor(res) : null;
        const look = def ? def.look : res.look, weapon = def ? def.weapon : `w_${res.cls}_${tierNow()}`;
        const pup = new R.Puppet({ look, origin: res.origin, equip: R.equipLook({ weapon, body: def ? def.body : null, head: null, offhand: null }), facing: res.i % 2 ? -1 : 1, scale: look.scale || 1 });
        pup.driven = true; pup.x = pup.px = pup.tx = clamp(res.home, hostile ? safeX() + 240 : 420, W - 160); pup.y = RG.NPC_Y + (res.i % 2) * 8;
        const awake = Game.regionAwake(state, id, res);
        const line = id === 'necropole' && dead ? K.deadLines[(res.i + state.world.day) % K.deadLines.length] : res.line;
        folk.push({ res, pup, def, hostile, sleep: hostile && !awake, rise: hostile && !awake ? 0 : 1, line, goal: pup.x, wait: AoB.cosmetic.float(0, 3), talked: false, stopped: false });
      }
      all = folk.map(f => f.pup).concat([hero]);
    }
    const awakeHostiles = () => folk.filter(f => f.hostile && !f.sleep);
    // o portão é de ninguém: quem ataca não passa dele, e quem acabou de entrar (ou voltou correndo para a saída) tem onde respirar.
    // Sem isso, na Necrópole à noite um morto que passeava perto da entrada pegava o herói antes do primeiro passo.
    const safeX = () => Rd.places[0].x + 360;
    // ---------- quem guarda os pedidos (src/data/cityquests.js, D.cqKeepers) ----------
    // Os moradores mudam todo dia (Game.regionCast); quem guarda os pedidos, não. Fica entre a saída e o primeiro lugar, dentro da
    // faixa do portão (quem ataca não passa dela), e nunca vira inimigo — nem na Necrópole, onde só fala com quem não respira.
    const KEEP_X = 485;
    function makeKeeper() {
      const K = D.cqKeepers && D.cqKeepers[id]; if (!K) return null;
      const pup = new R.Puppet({ look: Object.assign({ hairStyle: 0, beard: 0 }, K.look), origin: K.origin, equip: R.equipLook({ weapon: null, body: null, head: null, offhand: null }), facing: -1, scale: 0.97 });
      pup.driven = true; pup.x = pup.px = pup.tx = KEEP_X; pup.y = RG.NPC_Y + 4;
      return { K, pup, t: AoB.cosmetic.float(2, 5) };
    }
    // o abade (a Cadeira do Abade estava vazia): de pé no estrado; quem abre a janela é o lugar, não ele
    function makeAbbot() {
      const p = Rd.places.find(q => q.kind === 'abbot'); if (!p) return null;
      const pup = new R.Puppet({ look: { sex: 'm', skin: '#d8b08c', hair: '#ece8de', tint: '#7a241e', plume: '#e0b86a', hairStyle: 0, beard: 5, robe: { c: '#e8a83a', m: '#7a241e', g: '#ffe9a0' } }, origin: 'humano', equip: R.equipLook({ weapon: null, body: null, head: null, offhand: null }), facing: -1, scale: 1.02 });
      pup.driven = true; pup.x = pup.px = pup.tx = p.x; pup.y = RG.BASE - 46; return pup;      // em pé: sentado ou de joelhos a túnica torcia (comparado em foto)
    }
    function keeperTalk() {
      const K = keeper.K; stop(keeper.pup.x); keeper.pup.facing = hero.x >= keeper.pup.x ? 1 : -1;
      if (K.dead && !Game.regionDead(state)) { showSay(keeper.pup, K.name, K.deny); AoB.Audio.play('ui_deny', { vol: 0.4 }); return; }
      if (AoB.Tips) AoB.Tips.done('cq_keeper');
      AoB.Audio.play('ui_open', { vol: 0.45 });
      const hd = AoB.CQ && AoB.CQ.talk(state, id, 'keeper', { name: `${K.name}, ${K.title.toLowerCase()}` });
      if (hd) after(hd); else showSay(keeper.pup, K.name, K.line);
      markT = 0;
    }
    function refreshQuests() {
      if (!hud.quests || !AoB.CQ) return; const list = AoB.CQ.tracker(state, id), sig = JSON.stringify(list); if (sig === questSig) return; questSig = sig;
      hud.quests.innerHTML = ''; hud.quests.hidden = !list.length;
      for (const q of list) hud.quests.append(el('div', { class: 'rd-quest' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(q.icon, 16) }), el('div', null, el('b', null, q.name), el('small', null, q.text))));
      if (list.length) hud.quests.classList.remove('is-pop'), void hud.quests.offsetWidth, hud.quests.classList.add('is-pop');
    }

    // ---------- HUD ----------
    function buildHud() {
      const root = el('div', { class: 'pz' });
      hud.name = el('span', null, state.hero.name); hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' });
      const sheetBtn = UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() });
      const bagBtn = UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') });
      hud.vit = AoB.Panels.vitalsHud();
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.35rem' } }, bagBtn, sheetBtn))));
      hud.place = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, Rd.name)), el('div', { class: 'pz-clockrow' }, hud.clock = el('div', { class: 'pz-clock' }), AoB.Panels.mapButton('region')));
      // o medidor do lugar (calor do corpo no Gelo, calor do sol no Altar): cresce da placa do lugar, onde o olho já está
      if (id === 'gelo' || id === 'sol') { hud.meter = UI.bar(id === 'gelo' ? 'cold' : 'heat'); hud.meter.classList.add('bar--sm', 'rg-meter'); hud.place.append(hud.meter); }
      root.append(hud.place);
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'Lugares de ' + Rd.name });
      hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(hud.track); root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); root.append(hud.prompt);
      hud.quests = el('div', { class: 'plate rd-quests rg-quests', 'aria-live': 'polite' }); hud.quests.hidden = true; root.append(hud.quests);   // rastreador dos pedidos
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      hud.alert = el('div', { class: 'pz-prompt rg-alert', 'aria-live': 'assertive' }); root.append(hud.alert);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      buildPins(); refreshHud(true);
    }
    // ---------- os lumes do Avesso ----------
    function makeLumes() {
      lumeDay = state.world.day; bursts = [];
      lumes = id === 'avesso' ? Game.lumeList(state).map(l => Object.assign(l, { y: RG.WALK - l.h, home: l.x, dir: 0 })) : [];
    }
    function takeLume(l) {
      l.got = true; const r = Game.lumeTake(state, l.i); if (!r) return;
      bursts.push({ x: l.x, y: l.y, t: 0 }); AoB.Audio.play('chimes', { vol: 0.3, rate: 1 + r.n * 0.08 }); AoB.Audio.play('pickup', { vol: 0.45 });
      Run.save(); refreshHud(true); buildPins(); syncView();
      if (AoB.Tips && !r.all) AoB.Tips.first('lumes');
      if (!r.all) return;
      AoB.Audio.play('reveal_legend', { vol: 0.8, delay: 0.2 });
      if (r.pantera) { AoB.Audio.play('growl', { vol: 0.7, rate: 0.7, delay: 0.7 }); UI.banner('A Pantera escolheu você', 'Ela anda no Avesso e, lá fora, vai com você. De noite ninguém a vê.', { kind: 'gold', ms: 4200 }); }
      else UI.banner('Os sete lumes', `+1 ${r.mats.map(m => D.mats[m].name).join(' · +1 ')}`, { kind: 'gold', ms: 3000 });
    }
    function stepLumes(dt) {
      if (state.world.day !== lumeDay) { makeLumes(); buildPins(); refreshHud(true); }      // virou o dia: as sete voltam
      const L = Game.LUMES;
      for (const l of lumes) {
        if (l.got) continue; const dx = l.x - hero.x, d = Math.abs(dx); l.dir = 0;
        if (d < L.TOUCH && !UI.stack.length) { takeLume(l); continue; }
        if (!l.shy) continue;
        // a arisca foge, mas não vai além do seu pedaço: encurralada na ponta, dá para pegar
        const goal = d < L.SCARE ? clamp(l.x + (Math.sign(dx) || 1) * L.FLEE * dt, l.home - L.ROAM, l.home + L.ROAM) : d > L.SCARE + 200 ? l.x + clamp(l.home - l.x, -60 * dt, 60 * dt) : l.x;
        l.dir = Math.sign(goal - l.x); l.x = goal;
      }
      for (let i = bursts.length - 1; i >= 0; i--) if ((bursts[i].t += dt) > 0.6) bursts.splice(i, 1);
    }

    function buildPins() {
      const tr = hud.track; if (!tr) return; tr.innerHTML = '';
      const pc = x => (x / W * 100).toFixed(2) + '%';
      for (const l of lumes) if (!l.got) tr.append(el('span', { class: 'pz-map__dot pz-map__dot--lume', style: { left: pc(l.home) }, 'aria-hidden': 'true' }));
      for (const p of Rd.places) {
        if (p.kind === 'deco' || p.kind === 'obelisk') continue;
        const tip = p.kind === 'exit' ? 'Saída para a estrada' : p.kind === 'stall' ? (Game.feiraStalls(state)[p.slot] || {}).name || 'Banca' : p.name;
        const b = el('button', { type: 'button', class: 'pz-map__pin', style: { left: pc(p.x) }, 'aria-label': 'Ir até: ' + tip, 'data-tip': tip, onclick: () => walkTo(p.x + (p.kind === 'exit' ? 60 : -70), { place: p }) });
        b.innerHTML = AoB.Icons.svg(p.kind === 'exit' ? 'gate' : p.kind === 'stall' ? 'coin' : p.icon || 'info', 16); tr.append(b);
      }
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world;
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${wd.day}|${Math.floor(wd.time)}|${Math.round(Game.hpf(hr) * 100)}|${hr.fatigue}|${hr.bounty || 0}|${Game.maskOf(state)}|${lumes.filter(l => l.got).length}`;
      if (!force && sig === shown.sig) return; shown = { sig };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      const t = wd.time; hud.clock.innerHTML = '';
      hud.clock.append(UI.chip(night() || Rd.moon ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`));
      if (lumes.length) { const n = lumes.filter(l => l.got).length; hud.clock.append(UI.chip('sparkle', `Lumes ${n}/${lumes.length}`, n === lumes.length ? 'chip--gold' : '', 'Sete luzes soltas pelo Avesso')); }
      hud.clock.append(UI.chip(Rd.rule.icon, Rd.rule.name, '', Rd.rule.text));
      // o que a regra do lugar quer que você saiba agora (sem frase: ícone e número)
      if (id === 'uivos') { const m = Game.moonNow(state), n = Game.daysToMoon(Game.moonDay(state, wd.day), 'cheia'); hud.clock.append(UI.chip('moon', m.id === 'cheia' ? 'Lua cheia' : `Cheia em ${n}d`, Game.wolfNight(state) ? 'chip--danger' : '', m.name)); }
      if (id === 'recife') { const td = Game.tide(state); hud.clock.append(UI.chip('wave', td.low ? `Baixa até ${td.until}h` : `Alta · baixa ${td.tomorrow ? 'amanhã ' : ''}${td.next}h`, td.low ? 'chip--gold' : '', td.low ? 'Maré baixa: o caminho de pedra está à mostra.' : `Maré alta: sair custa ${Game.boatFare(state)} de ouro ao barqueiro.`)); }
      if (id === 'mascaras') { const m = Game.maskOf(state); hud.clock.append(UI.chip('mask', m ? D.masks[m].name : 'Sem máscara', m ? 'chip--gold' : '')); }
      if (id === 'desterrados' && hr.bounty) hud.clock.append(UI.chip('scroll', '★'.repeat(hr.bounty), 'chip--danger', 'Procurado: caçadores de recompensa esperam nas estradas.'));
      if (id === 'necropole') hud.clock.append(UI.chip('skull', Game.regionDead(state) ? 'Morto' : 'Vivo', Game.regionDead(state) ? 'chip--gold' : 'chip--danger', Game.regionDead(state) ? 'Os mortos tratam você como um deles.' : 'Os mortos sentem o seu cheiro.'));
      if (id === 'necropole' && Game.shroudOn(state)) hud.clock.append(UI.chip('shroud', 'Mortalha', 'chip--gold', 'Andando devagar, os mortos não acordam. Correr rasga.'));
    }
    function refreshMeter() {
      if (!hud.meter) return;
      const v = Math.round(meter.v), cold = id === 'gelo';
      if (hud.meter._shown === v) return; hud.meter._shown = v;
      UI.setBar(hud.meter, v, 100, cold ? `Calor ${v}%` : `Sol ${v}%`);
      hud.meter.classList.toggle('is-danger', cold ? v <= 15 : v >= 85);
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; const hd = P.sheet(tab); after(hd); }
    function after(hd) { if (!hd) return hd; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'region' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = heroLook(); refreshHud(true); syncView(); }; return hd; }
    // clique longe corre sozinho — menos no Mosteiro (calmo) e de Mortalha (correr rasga: só a tecla de correr, de propósito)
    const autoRun = () => !Rd.calm && !(id === 'necropole' && Game.shroudOn(state));
    function walkTo(x, what) { if (UI.stack.length) return; target = Object.assign({ x: clamp(x, 110, W - 110), run: autoRun() && Math.abs(x - hero.x) > 700 }, what || {}); AoB.Audio.play('ui_click', { vol: 0.5 }); }
    function showSay(pup, name, text, sec = 4.4) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = sec; say.classList.add('is-on'); say._h = say.offsetHeight; }
    // sem herói (a cena já saiu, e uma janela pendente — o pedágio do Gelo — respondeu depois): nada a parar
    function stop(faceX) { if (!hero) return; target = null; hero.setState('idle'); if (faceX !== undefined) hero.facing = faceX >= hero.x ? 1 : -1; }
    const ctx = () => ({ state, id, hero, say: (t, who) => showSay(hero, who || state.hero.name, t), fight, calm: s => { grace = Math.max(grace, s); stop(); }, brewed: () => { if (view) view.brewT = view.t; if (hero) hero.attack('use', {}); }, refresh: () => { refreshHud(true); syncView(); buildPins(); }, meter: () => meter, after, setLook: () => { hero.look = heroLook(); }, remake: () => makeFolk() });

    /** Luta saindo daqui. Vencendo, volta onde estava; perdendo, acorda na beira da estrada (o lugar põe você para fora). */
    function fight(def, o = {}) {
      const at = hero.x, sub0 = state.hero.sub; Run.save();
      const go = (f, first) => AoB.Engine.go('combat', { state, foe: first ? f : Object.assign({}, f, { charged: false, ambushed: false }), slot: Run.slot, assist: !!AoB.Settings.get('assist'),
        ret: (what, won) => {
          if (what === 'rematch') { go(f, false); return; }
          // a Ampulheta virou: a luta não aconteceu — volta onde estava, sem ser posto para fora
          if (what === 'rewind') { AoB.Engine.go('region', { state, slot: Run.slot, id, from: 'combat', at }, { cx: 0.5, cy: 0.6 }); return; }
          if (!won && !o.stay) { goOut({ thrown: id }); return; }
          AoB.Engine.go('region', { state, slot: Run.slot, id, from: 'combat', at, won, granted: !sub0 && state.hero.sub ? state.hero.sub : null, foeRole: f.role || null }, { cx: 0.5, cy: 0.6 });
        } }, { cx: 0.5, cy: 0.55 });
      go(def, true);
    }
    // um morador hostil alcançou o herói: a luta é obrigatória e ele golpeia primeiro
    function caught(f) {
      if (UI.stack.length || AoB.Engine.busy || f.locked) return; f.locked = true; stop(f.pup.x);
      showSay(f.pup, f.def.name, f.def.line, 2);
      AoB.Audio.play('telegraph', { vol: 0.6, rate: id === 'uivos' ? 0.7 : 0.9 }); if (id === 'uivos') AoB.Audio.play('growl', { vol: 0.6, rate: 0.75 });
      // um painel aberto nesse meio-segundo (o rito, uma loja) fecha: a luta não começa com uma janela por cima
      g.setTimeout(() => { if (AoB.Engine.sceneId === 'region' && hero) {
        if (id === 'necropole' && Game.kingCalled && Game.kingCalled(state)) { f.locked = false; return; }      // o Rei foi chamado nesse meio-segundo: a luta é dele
        if (UI.stack.length) UI.closeAll(); fight(Object.assign({}, f.def, { charged: true })); } }, 650);
    }
    // o saqueador da noite no Gelo para longe e pede pedágio antes de puxar a arma
    async function toll(f) {
      if (UI.stack.length || AoB.Engine.busy || f.asked) return; f.asked = true; stop(f.pup.x);
      const price = 25 + state.hero.level * 4;
      const pay = await UI.confirm({ title: f.def.name, icon: 'coin', yes: `Pagar ${price}`, no: 'Lutar', text: `"Fogo bom esse seu, forasteiro. Deixa ${price} de ouro e passa a noite inteiro." Ele está sozinho, mas é da terra: aqui as lutas começam com os dois lentos.` });
      if (AoB.Engine.sceneId !== 'region' || !hero) return;
      if (pay && state.hero.gold >= price) { state.hero.gold -= price; rs.v.paid = 1; f.hostile = false; f.locked = true; AoB.Audio.play('coin', { vol: 0.6 }); showSay(f.pup, f.def.name, 'Boa noite, então. Fica perto do fogo.'); Run.save(); refreshHud(true); return; }
      if (pay) showSay(hero, state.hero.name, 'Ouro não dá.');
      caught(f);
    }

    async function leave() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(Rd.places[0].x);
      // Recife: com a maré alta, o caminho de pedra está debaixo d'água — o barqueiro leva, e cobra
      if (id === 'recife' && !rs.v.passo) {
        const fare = Game.boatFare(state);
        if (fare) {
          const td = Game.tide(state);
          const ok = await UI.confirm({ title: 'Maré alta', icon: 'wave', yes: `Pagar ${fare}`, no: 'Esperar', text: `O caminho de pedra está debaixo d'água. O barqueiro leva você por ${fare} de ouro, ou espere a maré baixar (${td.tomorrow ? 'amanhã, ' : ''}às ${td.next}h).` });
          if (!ok || AoB.Engine.sceneId !== 'region') return;
          if (state.hero.gold < fare) { AoB.Audio.play('ui_deny'); showSay(hero, state.hero.name, 'Não tenho o bastante. Melhor esperar a maré.'); return; }
          state.hero.gold -= fare; AoB.Audio.play('coin', { vol: 0.5 });
        }
      }
      const warp = id === 'cogumelos' ? Game.timeWarp(state) : 0;
      AoB.Audio.play('step_stone', { vol: 0.4 });
      if (meter && meter.hurtFx) Game.fxAdd(state.hero, meter.hurtFx, 1);
      if (warp) { Game.advanceTime(state, warp); state.world.road && (state.world.road.warp = warp); }
      goOut({ warp });
    }
    /** Sai do lugar: para a boca dele na estrada ou, se não há viagem por trás (veio por Dar o Passo, ou é o Avesso), para a praça. */
    function goOut(extra) {
      const trip = !!state.world.road; Game.regionLeave(state, id); Run.save();
      if (!trip) AoB.Engine.go('plaza', { state, slot: Run.slot }, { cx: 0.5, cy: 0.6 });
      else AoB.Engine.go('road', Object.assign({ state, slot: Run.slot, from: 'region', at: mouthX() }, extra), { cx: 0.2, cy: 0.6 });
    }
    const mouthX = () => { const tr = state.world.road, sp = tr ? Game.regionSpots(tr.from, tr.to).find(s => s.id === id) : null; return sp ? sp.x + 150 : tr ? tr.x : 0; };

    function use(n) {
      if (!n || UI.stack.length || AoB.Engine.busy) return;
      if (folk.some(f => f.locked && f.hostile && !f.asked)) { AoB.Audio.play('ui_deny'); return; }     // alguém já pulou em cima: não dá tempo
      if (n.kind === 'exit') { leave(); return; }
      if (n.kind === 'folk') { talk(n.f); return; }
      if (n.kind === 'keeper') { keeperTalk(); return; }
      stop(n.p.x);
      AoB.RegionUI.use(ctx(), n.p);
    }
    function talk(f) {
      stop(f.pup.x); f.pup.facing = -hero.facing; f.wait = 3;
      const K = D.regionKits[Rd.kit]; let line = f.line;
      if (id === 'mascaras') { const m = Game.maskOf(state); if (state.hero.sub === 'mascara') line = 'Ah, você é dos nossos. Nem precisa de máscara: ninguém lembra do seu rosto mesmo.'; else if (!m) line = 'Sem máscara? Aqui isso é andar pelado. O varal fica na entrada.'; }
      if (id === 'desterrados' && state.hero.bounty) line = `${'★'.repeat(state.hero.bounty)} no mural... Gente procurada aqui é gente normal.`;
      const duel = id === 'sol' && !f.hostile ? Game.sunDuel(state, f.res.i) : null;
      if (duel) line = 'É o pedido da Áurea? Então pise na areia.';
      showSay(f.pup, `${f.res.name}, ${D.forSex(K.title, f.res.sex).toLowerCase()}`, line);
      if (duel) AoB.RegionUI.sunDuel(ctx(), duel);
      AoB.Audio.play('ui_tick', { vol: 0.4 });
    }
    function openPause() {
      if (UI.stack.length) return; stop(); Run.save();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }),
        UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Mapa do mundo', { variant: 'ghost', icon: 'map', onClick: () => { h2.close(); AoB.Panels.worldMap('region'); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('subregioes') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // o que o desenho precisa saber do estado (covas reviradas, cores dos cogumelos, maré, sombra, bancas fechadas)
    function syncView() {
      if (!view) return; rs = Game.regionState(state, id);
      const nk = Game.nightKey(state), keep = rs.keep || {};
      view.dug = nk !== null && keep['dug' + nk] ? keep['dug' + nk].map(s => +String(s).slice(1)) : [];
      view.ate = rs.did.ate || []; view.chest = !!rs.did.chest;
      view.kingOpen = id === 'necropole' && !!Game.kingWhy && Game.kingWhy(state).ok;
      view.caps = {}; if (id === 'cogumelos') for (const s of Game.shrooms(state)) view.caps[s.slot] = s.hex;
      view.doorOpen = !!Game.jurDest(state.hero); view.used = id === 'avesso' ? { font: rs.did.font, mirror: rs.did.mirror, den: !!(state.hero.mounts && state.hero.mounts.includes('pantera')) } : null;
      view.moon = Game.moonNow(state).n; view.lit = id === 'uivos' && Game.wolfNight(state);
      for (const p of Rd.places) if (p.shop) { const v = Game.regionShop(state, p.shop); view.shut[p.id] = !v || !v.open; }
      const ob = Rd.places.find(p => p.kind === 'obelisk');
      view.shadow = ob && Game.sunOn(state) ? Game.obeliskShadow(state.world.time).map(x => ob.x + x) : null;
    }
    let gustT = 0, wasNight = null;
    function ambience() { AoB.Audio.ambience(Object.assign({}, Rd.amb, night() ? { amb_crickets: Rd.land === 'serra' ? 0 : 0.12 } : {}, gustT > 0 ? { amb_wind: (Rd.amb.amb_wind || 0) + 0.2 } : {})); }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1);
      // sem viagem só se entra por Dar o Passo (src/game/juramento.js): o Último Passo e os lugares já pisados
      if (!D.regions[params.id] || (!state.world.road && !Game.regionState(state, params.id).v.passo)) { g.setTimeout(() => AoB.Engine.go(state.world.road ? 'road' : 'plaza', { state, slot: Run.slot }, { instant: true }), 0); return; }
      id = params.id; Rd = D.regions[id]; W = Rd.W; rs = Game.regionEnter(state, id); grace = params.from === 'combat' ? 1.2 : 0;
      AoB.RegionUI.here = id; if (state.world.road) delete rs.v.passo;                 // onde se está (Dar o Passo); com estrada por trás, a saída é ela
      view = new RG({ id, time: state.world.time, weather: state.world.weather });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = RG.WALK; hero.look = heroLook();
      hero.x = clamp(params.at != null ? params.at : Rd.places[0].x + 150, 110, W - 110); hero.px = hero.tx = hero.x;
      cam.x = cam.px = hero.x;
      // o medidor começa cheio (calor do corpo) ou vazio (sol) a cada visita; voltando de uma luta, de onde parou
      if (id === 'gelo') meter = { v: rs.v.warm != null ? rs.v.warm : Game.COLD.MAX };
      if (id === 'sol') meter = { v: rs.v.heat != null ? rs.v.heat : 0 };
      ride = Rd.ride && AoB.Ride ? AoB.Ride.make({ state, hero, place: Rd.ride, y: RG.WALK, save: () => Run.save() }) : null;
      makeFolk(); keeper = makeKeeper(); abbot = makeAbbot(); makeLumes(); syncView();
      buildHud();
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      AoB.Music.play(Rd.music); ambience();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'region') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); syncView(); if (view) view.setTime(state.world.time, state.world.weather); });
      const offQ = AoB.bus.on('cq', () => { markT = 0; });
      cleanups.push(offP, offW, offQ);
      if (params.from !== 'combat') g.setTimeout(() => { if (AoB.Engine.sceneId === 'region') { UI.banner(Rd.name, Rd.rule.name, { kind: 'gold', ms: 2200 }); AoB.Audio.play('title_hit', { vol: 0.35, rate: 0.8 }); } }, 420);
      if (params.from !== 'combat') g.setTimeout(() => { if (AoB.Engine.sceneId === 'region' && AoB.Tips) AoB.Tips.first('region_' + id, { rule: Rd.rule.name }); }, 2700);
      // primeira coisa na Necrópole: quem respira e tem a Máscara de Osso pode vesti-la (ela racha ao sair)
      // sem máscara (ou recusada), a Mortalha (src/game/regiontools.js) é a segunda chance de entrar sem acordar ninguém
      // os três mortos já estão contados (o Rei ficou devendo a luta de ontem): ele sai assim que o herói pisa aqui — antes da máscara
      if (params.from !== 'combat' && id === 'necropole' && Game.kingCalled && Game.kingCalled(state)) g.setTimeout(() => { if (AoB.Engine.sceneId === 'region') AoB.RegionUI.kingComes(ctx()); }, 1500);
      else if (params.from !== 'combat' && id === 'necropole' && !Game.regionDead(state) && (state.hero.mats.mascara_osso || 0) > 0) g.setTimeout(() => AoB.RegionUI.boneMask(ctx()), 900);
      else if (params.from !== 'combat' && id === 'necropole' && !Game.regionDead(state) && Game.toolN(state.hero, 'mortalha') > 0) g.setTimeout(() => AoB.RegionUI.shroud(ctx()), 900);
      if (params.from === 'combat') g.setTimeout(() => AoB.RegionUI.afterFight(ctx(), params), 450);
      Run.save();
      if (AoB.qa) AoB.qaRegion = { id: () => id, x: () => hero && hero.x, tp: x => { hero.x = hero.px = hero.tx = clamp(x, 110, W - 110); cam.x = cam.px = hero.x; target = null; }, walk: x => { target = { x: clamp(x, 110, W - 110), run: autoRun() }; },
        near: () => near && (near.kind === 'folk' ? 'folk' : near.p ? near.p.id : near.kind), use: () => use(near), keeper: () => keeper && { x: keeper.pup.x, mark, name: keeper.K.name }, meter: () => meter && meter.v, setMeter: v => { if (meter) meter.v = v; },
        folk: () => folk.map(f => ({ i: f.res.i, x: Math.round(f.pup.x), hostile: f.hostile, sleep: f.sleep, name: f.res.name })), lumes: () => lumes.map(l => ({ i: l.i, x: Math.round(l.x), got: l.got, shy: l.shy })), ride: () => ride, state: () => JSON.parse(JSON.stringify(Game.regionState(state, id))), pick: () => pick && pick.t };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (ride) ride.exit(); ride = null; lumes = []; bursts = []; AoB.Audio.bedsStop && AoB.Audio.bedsStop();
      if (meter && rs) { if (id === 'gelo') rs.v.warm = Math.round(meter.v); if (id === 'sol') rs.v.heat = Math.round(meter.v); }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true);
      AoB.RegionUI.here = null; drawList = []; view = null; hero = null; folk = []; all = []; meter = null; pick = null; warned = {}; keeper = null; abbot = null; mark = null; questSig = '';
    };
    S.resize = function (W2, H2) { w = W2; h = H2; k = h / RG.H0; if (view) view.resize(w, h, AoB.Engine.dpr); };

    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      if (pick && pick.t > 0) { grab(); return; }
      const hit = p => Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6;
      for (const f of folk) if (!f.sleep && hit(f.pup)) { walkTo(f.pup.x - 70 * Math.sign(f.pup.x - hero.x || 1), { folk: f }); return; }
      if (keeper && hit(keeper.pup)) { walkTo(keeper.pup.x - 50 * Math.sign(keeper.pup.x - hero.x || 1), { keeper: true }); return; }
      const pl = view.placeAt(wx, wy);
      if (pl) { walkTo(pl.x + (pl.kind === 'exit' ? 60 : -70), { place: pl }); return; }
      if (wy > RG.BASE - 20) walkTo(wx, null);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    // o batedor de carteira (Raposa na Vila das Máscaras): um morador esbarra, a mão vai na bolsa — {interact} a tempo pega a mão dele
    function tryPickpocket(dt) {
      if (id !== 'mascaras' || Game.maskOf(state) !== 'raposa' || pick || UI.stack.length) return;
      const did = rs.did.pick || 0; if (did >= 2 || walked < 900 * (did + 1)) return;
      const f = folk.find(x => Math.abs(x.pup.x - hero.x) < 160 && Math.abs(x.pup.x - hero.x) > 30); if (!f) return;
      pick = { f, t: 0.9 }; f.pup.facing = Math.sign(hero.x - f.pup.x) || 1;
      AoB.Audio.play('whiff', { vol: 0.5, rate: 1.3 });
      hud.alert.innerHTML = ''; hud.alert.append(UI.keycap('interact'), el('b', null, 'Segure a bolsa!')); hud.alert.classList.add('is-on');
      void dt;
    }
    function grab() { if (!pick || pick.t <= 0) return; const p = pick; pick.t = 0; endPick(p, true); }
    function endPick(p, caughtHand) {
      hud.alert.classList.remove('is-on'); pick = null;
      const r = Game.pickpocket(state, caughtHand); Run.save(); refreshHud(true);
      if (r.caught) { AoB.Audio.play('coin', { vol: 0.6 }); showSay(p.f.pup, p.f.res.name, `Ai! Tá bom, tá bom — fica com ${r.gold} pelo susto.`); }
      else { AoB.Audio.play('ui_deny'); showSay(hero, state.hero.name, `A bolsa ficou mais leve: −${r.gold} de ouro. A Raposa chama atenção.`); }
    }

    S.update = function (dt) {
      if (!hero) return;
      time += dt; view.update(dt);
      // sons do lugar (gaivota, corvo, lobo, sino, navio, asas): a vida do cenário pede, a cena toca. A rajada do Gelo não é um
      // arquivo: sobe o laço do vento enquanto passa (o mesmo vento que já toca, mais forte, sem emenda)
      const nn = night(); if (nn !== wasNight) { wasNight = nn; ambience(); }            // grilos entram quando anoitece (antes, só ao chegar)
      for (const sd of view.sounds()) { if (sd.ev === 'gust') { gustT = sd.o.s + 0.6; ambience(); } else AoB.Audio.play(sd.ev, sd.o); }
      if (gustT > 0 && (gustT -= dt) <= 0) ambience();
      const In = AoB.Input, ax = In.axis().x, runKey = In.down('run') && !Rd.calm, pace = Game.jurSpeed(state.hero);
      if (In.down('run') && Rd.calm && !warned.calm && !UI.stack.length) { warned.calm = 1; showSay(hero, 'Monge', 'Devagar. Aqui ninguém corre.'); }
      let vx = 0; const riding = !!(ride && ride.on), spdOf = r => (riding ? ride.speed(r) : (r ? RUN_SPD : WALK_SPD) * pace);      // na Pantera: trote e galope
      if (Math.abs(ax) > 0.15 && !UI.stack.length) { target = null; vx = ax * spdOf(runKey); }
      else if (target) {
        const tx = target.x, dx = tx - hero.x, spd = spdOf((target.run && !Rd.calm) || runKey);
        if (Math.abs(dx) <= spd * dt + 0.5) {
          hero.x = tx; const t0 = target; target = null;
          if (t0.place) use(t0.place.kind === 'exit' ? { kind: 'exit' } : { kind: 'place', p: t0.place });
          else if (t0.folk && folk.includes(t0.folk) && !t0.folk.hostile) use({ kind: 'folk', f: t0.folk });
          else if (t0.keeper && keeper) use({ kind: 'keeper' });
        } else vx = Math.sign(dx) * spd;
      }
      const running = Math.abs(vx) > WALK_SPD * pace + 1;
      hero.update(dt);
      if (vx) {
        const nx = clamp(hero.x + vx * dt, 110, W - 110), moved = Math.abs(nx - hero.x);
        hero.x = nx; hero.tx = hero.x; walked += moved;
        // o relógio anda com os passos, no mesmo ritmo da estrada (a lua, a maré e o sol dependem da hora)
        clockAcc += moved / Game.ROAD.LEN * Game.ROAD.HOURS * (riding ? ride.hours() : 1); if (clockAcc >= 0.02) { const hh = clockAcc; clockAcc = 0; Game.advanceTime(state, hh); view.setTime(state.world.time, state.world.weather); }
        if (!riding) {      // montado, o passo, o som e o boneco ficam com o ride.step
          const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
          if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
          hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);
          const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play(Rd.land === 'serra' || id === 'desterrados' ? 'step_stone' : id === 'recife' ? 'step_wood' : 'step_dirt', { vol: running ? 0.28 : 0.18, rate: 0.92 + AoB.cosmetic.float(-0.08, 0.08) }); }
        }
      } else if (hero.state === 'walk') hero.setState('idle');
      if (ride) ride.step(dt, vx);
      if (In.pressed('mount') && ride && !UI.stack.length) ride.toggle();
      if (lumes.length) stepLumes(dt);

      // Mortalha (src/game/regiontools.js): andando devagar, quem dorme não acorda e quem anda só nota de perto; correr rasga o pano
      if (id === 'necropole' && running && Game.shroudOn(state)) {
        Game.shroudTear(state, 'correu'); Run.save(); AoB.Audio.play('cloth_tear', { vol: 0.8 }); showSay(hero, state.hero.name, 'A mortalha rasgou!', 1.6); refreshHud(true);
      }
      const veiled = id === 'necropole' && Game.shroudOn(state);   // (correr já rasgou acima)
      // Os mortos esperam (pedido do jogador: "lutei contra três zumbis e mesmo assim não fui forçado a lutar contra o ZUMBERLÊNIO").
      // De noite os cinco andam: na volta da 3ª luta, outro morto alcançava o herói durante a entrada do Rei (o tremor de ~2 s), a
      // cena virava a luta com ele e o Rei desistia de sair. Agora, enquanto o Rei está chamado, nenhum morto pega o herói — eles
      // param e olham, a luta é dele; e na volta de qualquer luta há 1,2 s de fôlego (a conta do 3º morto fecha nesse meio-tempo).
      if (grace > 0) grace -= dt;
      const holdOff = grace > 0 || (id === 'necropole' && Game.kingCalled && Game.kingCalled(state));
      const wakeR = id === 'necropole' ? Game.shroudWake(state, running) : running ? REG.WAKE_RUN : REG.WAKE, seeR = id === 'necropole' ? Game.shroudSee(state, running) : REG.SEE;
      // ---------- moradores ----------
      for (const f of folk) {
        const pup = f.pup, dx = hero.x - pup.x, ad = Math.abs(dx);
        if (f.sleep) {
          // quem dorme na cova acorda com passos perto (correndo, de mais longe)
          if (ad < wakeR && !UI.stack.length) { f.sleep = false; f.rising = true; AoB.Audio.play('rubble', { vol: 0.45, rate: 0.8 }); AoB.Audio.play('growl', { vol: 0.35, rate: 0.7 }); showSay(pup, f.def.name, 'Hhh... um vivo...', 1.6); }
          continue;
        }
        if (f.rising) { f.rise = Math.min(1, f.rise + dt * 1.6); if (f.rise >= 1) f.rising = false; pup.update(dt); continue; }
        pup.update(dt);
        if (f.hostile && !f.locked) {
          if (holdOff) { if (pup.state === 'walk') pup.setState('idle'); if (ad < seeR) pup.facing = Math.sign(dx) || -1; continue; }
          const gate = safeX();
          if (hero.x < gate) { if (pup.x < gate + 70) { pup.x = gate + 70; pup.tx = pup.x; } if (pup.state === 'walk') pup.setState('idle'); if (ad < seeR) pup.facing = Math.sign(dx) || -1; continue; }
          if (ad < seeR) {
            pup.facing = Math.sign(dx) || 1;
            if (id === 'gelo' && ad < 230) { if (pup.state !== 'idle') pup.setState('idle'); toll(f); continue; }
            // Mortalha: o morto de pé repara e desconfia ("Hm...?") em vez de atacar; quem segue andando passa, quem para perto é descoberto
            if (veiled && !f.alarmed) {
              if (pup.state !== 'idle') pup.setState('idle');
              if (!f.hm) { f.hm = true; showSay(pup, f.def.name, 'Hm...?', 1.4); AoB.Audio.play('growl', { vol: 0.16, rate: 0.62 }); }
              if ((f.sus = (f.sus || 0) + dt) < Game.SHROUD.SUSPECT) continue;
              f.alarmed = true; showSay(pup, f.def.name, 'Cheiro de vivo!', 1.6);
            }
            if (ad < 64) { if (pup.state !== 'idle') pup.setState('idle'); caught(f); continue; }
            pup.x += Math.sign(dx) * CHARGE_SPD * dt; pup.tx = pup.x; if (pup.state !== 'walk') pup.setState('walk', { dir: 1 }); pup.t += dt * (CHARGE_SPD / WALK_SPD - 1);
            if (!f.yelled) { f.yelled = true; showSay(pup, f.def.name, f.def.line, 2.2); AoB.Audio.play(id === 'uivos' ? 'growl' : 'telegraph', { vol: 0.45, rate: 0.8 }); }
          } else { if (pup.state === 'walk') pup.setState('idle'); if (f.sus) f.sus = Math.max(0, f.sus - dt * 0.5); }   // longe, a desconfiança passa devagar
          continue;
        }
        // calmo: passeia perto de casa, para e olha para quem passa
        if (ad < 150 && !f.hostile) { if (pup.state === 'walk') pup.setState('idle'); if (ad > 14) pup.facing = Math.sign(dx); continue; }
        if ((f.wait -= dt) > 0) { if (pup.state === 'walk') pup.setState('idle'); continue; }
        const gd = f.goal - pup.x;
        if (Math.abs(gd) < 4) { f.wait = AoB.cosmetic.float(1.5, 5); f.goal = clamp(f.res.home + AoB.cosmetic.float(-f.res.roam, f.res.roam), 420, W - 160); continue; }
        pup.x += Math.sign(gd) * CALM_SPD * dt; pup.tx = pup.x; pup.facing = Math.sign(gd); if (pup.state !== 'walk') pup.setState('walk', { dir: 1 }); pup.t -= dt * 0.55;
      }

      // ---------- os medidores do lugar ----------
      if (meter) {
        const hr = state.hero, hpMax = 1;
        if (id === 'gelo') {
          const warm = Rd.places.some(p => p.kind === 'brazier' && Math.abs(p.x - hero.x) < Game.COLD.NEAR);
          meter.v = clamp(meter.v + (warm ? Game.COLD.FILL : -Game.COLD.DRAIN * (running ? Game.COLD.RUN : 1)) * dt, 0, Game.COLD.MAX);
          if (meter.v <= 0) { hr.hpf = Math.max(Game.COLD.FLOOR * hpMax, Game.hpf(hr) - Game.COLD.HURT * dt); meter.hurtFx = 'gelado'; if (!warned.cold) { warned.cold = 1; showSay(hero, hr.name, 'Os dedos não mexem mais... o frio está comendo a vida. Um braseiro, rápido!'); AoB.Audio.play('ice', { vol: 0.4 }); } }
        } else {
          const ob = Rd.places.find(p => p.kind === 'obelisk'), sh = view.shadow, inShade = !!(sh && hero.x > sh[0] && hero.x < sh[1]);
          const sunny = Game.sunOn(state) && !inShade;
          meter.v = clamp(meter.v + (sunny ? Game.HEAT.RISE * Game.heatRate(state) * (running ? 1.5 : 1) : -Game.HEAT.COOL) * dt, 0, Game.HEAT.MAX);
          if (meter.v >= Game.HEAT.MAX) { hr.hpf = Math.max(Game.HEAT.FLOOR, Game.hpf(hr) - Game.HEAT.HURT * dt); meter.hurtFx = 'insolacao'; if (!warned.heat) { warned.heat = 1; showSay(hero, hr.name, 'A cabeça gira... o sol está comendo a vida. A sombra do obelisco, ou o poço!'); AoB.Audio.play('burn', { vol: 0.4 }); } }
          void ob;
        }
        refreshMeter(); if (!(Math.floor(time * 4) % 4)) hud.vit.refresh(false);
      }
      if ((Math.floor(time) % 2 === 0) && !(Math.floor((time - dt)) % 2 === 0)) { syncView(); }

      // ---------- batedor de carteira ----------
      tryPickpocket(dt);
      if (pick) { pick.t -= dt; if ((In.pressed('interact') || In.pressed('confirm'))) grab(); else if (pick && pick.t <= 0) endPick(pick, false); }

      // ---------- o que está ao alcance ----------
      near = null; let best = 1e9;
      for (const p of Rd.places) {
        if (p.kind === 'deco' || p.kind === 'obelisk') continue;
        const d = Math.abs(hero.x - p.x - (p.kind === 'exit' ? 40 : 0)), lim = p.kind === 'exit' ? REG.EXIT - 80 : REG.NEAR;
        if (d < lim && d < best) { best = d; near = p.kind === 'exit' ? { kind: 'exit', p } : { kind: 'place', p }; }
      }
      for (const f of folk) { if (f.hostile || f.sleep) continue; const d = Math.abs(hero.x - f.pup.x); if (d < 70 && d < best) { best = d; near = { kind: 'folk', f }; } }
      if (abbot) abbot.update(dt);
      if (keeper) { const d = Math.abs(hero.x - keeper.pup.x); if (d < 58 && d < best) { best = d; near = { kind: 'keeper' }; } }
      // quem guarda os pedidos: vira para o herói quando ele chega; o sinal e o rastreador se recalculam a cada meio segundo
      if (keeper) {
        keeper.pup.update(dt); const kd = hero.x - keeper.pup.x; if (Math.abs(kd) < 360 && Math.abs(kd) > 12) keeper.pup.facing = Math.sign(kd);
        markT -= dt; if (markT <= 0) { markT = 0.5; mark = AoB.CQ && (!keeper.K.dead || Game.regionDead(state)) ? AoB.CQ.mark(state, id, 'keeper') : null; refreshQuests();
          if (mark && AoB.Tips && !UI.stack.length && Math.abs(kd) < 700) AoB.Tips.first('cq_keeper'); }
      }
      if (!pick && (In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('map') && AoB.Panels.worldMap) AoB.Panels.worldMap('region');
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      cam.px = cam.x; const viewW = w / k;
      let tx = hero.x + hero.facing * (vx ? 90 : 40);
      tx = viewW >= W ? W / 2 : clamp(tx, viewW / 2, W - viewW / 2);
      cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0) { say._t -= dt; if (say._t <= 0) say.classList.remove('is-on'); }
      if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!view || !hero) return;
      const cx = cam.px + (cam.x - cam.px) * alpha;
      view.drawBack(c, cx);
      c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      const vl = cx - w / k / 2 - 80, vr = cx + w / k / 2 + 80;
      drawList.length = 0; for (const f of folk) if (!f.sleep) drawList.push(f.pup); if (keeper) drawList.push(keeper.pup); if (abbot) drawList.push(abbot); drawList.push(hero); if (ride) ride.pups(drawList); drawList.sort((a, b) => a.y - b.y);
      const shrouded = id === 'necropole' && Game.shroudOn(state);
      for (const p of drawList) {
        if (p.x < vl || p.x > vr) continue;
        const f = p === hero ? null : folk.find(x => x.pup === p);
        // quem sai da cova sobe do chão (recorte na linha do chão)
        if (f && f.rise < 1) { c.save(); c.beginPath(); c.rect(p.x - 80, 0, 160, p.y + 6); c.clip(); c.translate(0, (1 - f.rise) * (p.height || 150)); p.draw(c, alpha); c.restore(); continue; }
        // envolto na mortalha: meio apagado, como um morto entre os mortos (o estado aparece no próprio herói)
        if (p === hero && shrouded) { c.globalAlpha = 0.55; p.draw(c, alpha); c.globalAlpha = 1; continue; }
        p.draw(c, alpha);
      }
      for (const l of lumes) if (!l.got && l.x > vl && l.x < vr) view.lume(c, l);
      for (const b of bursts) {      // o lume pego: um anel de faíscas que abre e some
        const a = b.t / 0.6; c.globalAlpha = 1 - a; c.fillStyle = '#f6e0ff';
        for (let i = 0; i < 10; i++) { const g2 = i / 10 * 6.283; c.beginPath(); c.arc(b.x + Math.cos(g2) * (14 + a * 70), b.y + Math.sin(g2) * (14 + a * 70), 4.5 * (1 - a) + 1, 0, 6.283); c.fill(); }
        c.globalAlpha = 1;
      }
      if (ride) ride.drawFront(c);
      // perto da figura o botão "Pedido/Entregar" toma o lugar do sinal (os dois na mesma cabeça se cobriam)
      if (keeper && mark && keeper.pup.x > vl && keeper.pup.x < vr && !(near && near.kind === 'keeper' && !UI.stack.length)) drawMark(c, keeper.pup, mark);
      c.restore();
      view.drawFront(c, cx, hero);
      placeDom(cx);
    };
    // o mesmo losango da praça (src/scenes/plaza.js): "!" pedido novo, "?" pronto para entregar
    function drawMark(c, pup, m) {
      const bob = AoB.Settings.get('reduceMotion') ? 0 : Math.sin(time * 3) * 3, x = pup.x, y = pup.y - pup.height - 30 + bob;
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 22px "Cinzel", Georgia, serif';
      c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 14, y); c.lineTo(x, y + 17); c.lineTo(x - 14, y); c.closePath();
      c.fillStyle = m === '?' ? '#f3cf5a' : '#e8b23a'; c.strokeStyle = '#2a1a08'; c.lineWidth = 3; c.fill(); c.stroke(); c.fillStyle = '#2a1a08'; c.fillText(m, x, y + 1); c.restore();
    }
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length && !pick) {
        let lab, name;
        if (near.kind === 'exit') { lab = 'Sair'; name = state.world.road ? 'Voltar à estrada' : 'Voltar à cidade'; }
        else if (near.kind === 'folk') { lab = 'Conversar'; name = near.f.res.name; }
        else if (near.kind === 'keeper') { lab = mark === '?' ? 'Entregar' : mark ? 'Pedido' : 'Conversar'; name = keeper.K.name; }
        else { const p = near.p; lab = p.verb || 'Usar'; name = p.kind === 'stall' ? (Game.feiraStalls(state)[p.slot] || {}).name || 'Banca' : p.name; if (p.kind === 'stall') lab = 'Pechinchar'; }
        const key = near.kind + lab + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const pup = near.kind === 'folk' ? near.f.pup : near.kind === 'keeper' ? keeper.pup : null, px = pup ? pup.x : near.p.x;
        const ay = pup ? pup.y - pup.height - 16 : RG.BASE - Math.min(260, ((RG.SIZE[near.p.art] || [0, 220])[1]) * 0.8);
        const [sx, sy0] = toS(px, ay), sy = sy0 - (pup && say && say._t > 0 && say._pup === pup ? (say._h || 0) + 8 : 0);
        // tela baixa (celular): o balão de um prédio alto não sobe por cima do painel de vida
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(h < 500 ? 150 : 64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.toggle('is-ready', !!pick); }
      if (pick) { const [sx, sy] = toS(hero.x, hero.y - hero.height - 30); hud.alert.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`; }
      if (say && say._t > 0 && say._pup) { const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      const pct = (hero.x / W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
