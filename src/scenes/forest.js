/* Floresta Ancestral — um lugar para andar, como a praça: o herói segue a trilha (teclas, joystick ou um toque no destino) e cada
 * coisa da mata se usa de perto. As Árvores Anciãs que têm Seiva hoje brilham dourado no oco; de dia dois caçadores ficam perto do
 * acampamento, à noite dois vultos saem das árvores; o Espírito da Floresta espera no altar (Bênção em troca de Presas de Lobo); no
 * fundo, o Corrompido guarda o coração podre da mata. Vencê-lo deixa o coração no chão e a escolha com o jogador: entregar ao
 * Espírito (Natureza) ou tomar para si (Sombras). A regra mora em src/game/forest.js; aqui só se anda, se olha e se escolhe. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, CAM_EASE = 5;

  // página do guia (lida das tabelas: o que cada criatura faz, custos, linhagens)
  AoB.guidePage({ id: 'floresta', label: 'Floresta', icon: 'tree', order: 63, build() {
    const D = AoB.Data, Game = AoB.Game, R = Game.ITEM_RULES, nat = D.lineages.natureza, sb = D.lineages.sombras;
    return [
      { title: 'Como chegar', intro: 'A trilha sai da placa do meio da Terra do Meio, no centro do mapa: saia a pé pelo Portão de qualquer cidade e, na placa, escolha a floresta. A trilha leva 1 hora; a volta, também 1 hora, é de novo para a placa, onde você escolhe o caminho.', steps: [
        { icon: 'map', name: 'A placa do meio', text: 'Portão → "Sair a pé" → anda até a placa → "Entrar na trilha".' },
        { icon: 'drop', name: 'Seiva', text: 'Três das sete Árvores Anciãs têm seiva por dia (o oco brilha dourado). Chegue perto e colha: +1 Seiva Ancestral cada.' },
        { icon: 'heart', name: 'O fundo', text: 'O Coração Corrompido fica no fim da trilha. O Corrompido guarda e luta a qualquer hora.' }] },
      { title: 'Quem anda na trilha', intro: 'Os dois de cada dia (ou de cada noite) são sempre os mesmos; vencidos, somem até amanhã.', entries: [
        { icon: 'bow', name: 'Caçador da Trilha (de dia)', text: R.cr_cacador.desc() + ' Deixa 1 Presa de Lobo.' },
        { icon: 'ghost', name: 'Vulto Corrompido (à noite)', text: 'Flutua de um lado para o outro e só enxerga para a frente: passe pelas costas dele e chegue perto para atacar de surpresa. Se ele vir você, vem atrás (mais rápido que você correndo, mas desiste longe de onde estava) e golpeia primeiro. ' + R.cr_corrompido.desc() + ' Deixa 1 ou 2 Seivas. Fraco contra fogo e sagrado.' },
        { icon: 'heart', name: 'O Corrompido', text: `Nível ${Game.RITE_LEVEL} ou mais, ${Game.matLabel('seiva', 6)} e nenhuma linhagem. Prende com raízes, apavora e, na metade da vida, se cobre de raízes de novo. As seivas só são gastas se você vencer.` }] },
      { title: 'O Espírito da Floresta', intro: 'No altar de pedra, no meio da trilha.', entries: [
        { icon: 'leaf', name: 'Bênção da Floresta', text: `${Game.matLabel('presa', Game.BLESS_COST)} por 3 lutas começando com Rebrota (5% de vida por turno, 4 turnos). Vale para qualquer luta, ganha ou perdida.` },
        { icon: 'heart', name: 'A escolha', text: `Depois de vencer o Corrompido: entregar o coração ao Espírito dá a linhagem ${nat.name}; tomar para si dá ${sb.name}. Escolha com calma: o coração espera no chão.` }] },
      { title: nat.name, intro: `${nat.gift.name}: ${nat.gift.text} ${nat.flaw}`, entries: nat.nodes.map(n => ({ icon: n.icon, name: n.name, text: n.skill ? D.skills[n.skill].desc : n.desc })) },
      { title: sb.name, intro: `${sb.gift.name}: ${sb.gift.text} ${sb.flaw}`, entries: sb.nodes.map(n => ({ icon: n.icon, name: n.name, text: n.skill ? D.skills[n.skill].desc : n.desc })) },
    ];
  } });

  AoB.Scenes.forest = function () {
    const S = { id: 'forest' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    const FR = R.Forest, POIS = FR.POIS, SAP = FR.SAP, WORLD_W = FR.WORLD_W, F = D.forest;
    let state, forest, hero, spirit = null, guard = null, foes = [], all = [];
    let ustone = null;
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, moved = false, time = 0, musicNight = null, beatT = -10, fireVol = -1;
    let hud = {}, cleanups = [], say = null, enc = null, drawList = [], prowl = null, ride = null;
    const poi = id => POIS.find(p => p.id === id);
    const isNight = () => Game.nightKey(state) !== null;
    const heartState = () => { const hr = state.hero; return hr.lineage === 'natureza' || hr.lineage === 'sombras' ? hr.lineage : hr.heartWon ? 'won' : 'alive'; };

    // ---------- quem está na mata ----------
    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes); }
    function makeSpirit() {
      // o Espírito: uma elfa de pele verde-musgo com coroa de folhas e cajado de galho (os olhos verdes vêm da coroa: look.leaf)
      const pup = new R.Puppet({ look: { sex: 'f', skin: '#9fcf8a', hair: '#3e7a3a', tint: '#4f7a36', plume: '#6dbb5a', hairStyle: 3, beard: 0, leaf: true, scale: 1.02 }, origin: 'elfo', equip: { cls: 'staff', body: 'light', head: -1, wTier: 2 }, facing: -1, scale: 1 });
      pup.driven = true; pup.x = pup.px = pup.tx = F.altar + 96; pup.y = FR.NPC_Y; spirit = { pup, line: -1, greeted: false };
      forest.spirit = { x: pup.x, y: pup.y };
    }
    // O Corrompido fica de pé na frente da árvore morta enquanto guarda o coração (é ele que se desafia)
    function syncGuard() {
      const st = heartState();
      if (st !== 'alive') { guard = null; }
      else if (!guard) {
        const def = Game.heartFoe(state), pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: null, offhand: null }), facing: -1, scale: 1.08 });
        pup.driven = true; pup.x = pup.px = pup.tx = F.heart - 170; pup.y = FR.WALK - 6; guard = { pup, def, greeted: false };
      }
      forest.heart = st;
    }
    function syncFoes() {
      const list = Game.forestFoes(state), ids = list.map(d => d.id);
      foes = foes.filter(f => ids.includes(f.def.id));
      for (const def of list) {
        if (foes.some(f => f.def.id === def.id)) continue;
        const pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: null, offhand: null }), facing: def.x < hero.x ? 1 : -1, scale: 0.97 });
        pup.driven = true; pup.x = pup.px = pup.tx = def.x; pup.y = def.creature === 'corrompido' ? FR.WALK - 4 : FR.NPC_Y;
        foes.push({ pup, def, greeted: false, nextAct: AoB.cosmetic.float(3, 7) });
      }
      // os vultos da noite andam como os da estrada (src/scenes/prowl.js): flutuam de um lado para o outro e só enxergam para a
      // frente; quem passa pelas costas e chega perto ataca de surpresa; quem é visto é perseguido (e o vulto golpeia primeiro).
      // O boneco continua sendo da mata (adotado): a regra de luta, o nome do dia e a Seiva de prêmio são os de Game.forestFoes.
      if (prowl) {
        for (const m of prowl.list().slice()) if (!foes.some(f => f.pup === m.pup)) prowl.remove(m);
        for (const f of foes) if (f.def.creature === 'corrompido' && !prowl.list().some(m => m.pup === f.pup)) f.prowl = prowl.add('vulto', f.pup.x, f.def, f.pup);
      }
      forest.sapOn = Game.forestSap(state);
      ustone = Game.unlockForestStone ? Game.unlockForestStone(state) : null;     // a terceira pedra do rei (src/game/unlocks.js), se for a vez dela
      forest.shades = foes.filter(f => f.def.creature === 'corrompido').map(f => ({ x: f.pup.x, y: f.pup.y, h: f.pup.height, eye: null, pup: f.pup }));
      syncGuard();
      all = foes.map(f => f.pup).concat(spirit ? [spirit.pup] : [], guard ? [guard.pup] : [], [hero]);
    }

    // ---------- HUD (as mesmas placas da praça) ----------
    function buildHud() {
      const root = el('div', { class: 'pz' });
      hud.name = el('span', null, state.hero.name); hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' });
      const sheetBtn = UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() });
      const bagBtn = UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') });
      hud.vit = AoB.Panels.vitalsHud();       // vida que fica entre lutas + fadiga (src/ui/rest.js)
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.35rem' } }, bagBtn, sheetBtn))));
      hud.place = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, 'Floresta Ancestral')), el('div', { class: 'pz-clockrow' }, hud.clock = el('div', { class: 'pz-clock' }), AoB.Panels.mapButton('forest')));   // o botão do mapa na linha do relógio (src/ui/worldmap.js)
      root.append(hud.place);
      hud.quests = el('div', { class: 'plate rd-quests', 'aria-live': 'polite' }); hud.quests.hidden = true; root.append(hud.quests);
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'Lugares da trilha' });
      hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(hud.track); root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); root.append(hud.prompt);
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      buildPins(); refreshHud(true);
    }
    // trilha do mapa: lugares fixos + o que muda (árvores com seiva hoje, quem está na trilha). Tocar leva o herói até lá.
    function buildPins() {
      const tr = hud.track; if (!tr) return; tr.innerHTML = '';
      const pin = (x, icon, tip, onclick, cls = '') => { const b = el('button', { type: 'button', class: 'pz-map__pin ' + cls, style: { left: (x / WORLD_W * 100).toFixed(2) + '%' }, 'aria-label': 'Ir até: ' + tip, 'data-tip': tip, onclick }); b.innerHTML = AoB.Icons.svg(icon, 18); tr.append(b); };
      for (const p of POIS) pin(p.x, p.icon, p.name, () => walkTo(p.x, p.verb ? { place: p } : null), p.id === 'heart' ? 'pz-map__pin--hero' : '');
      // seiva e quem está na trilha viram pontinhos (dourado e vermelho) na própria linha: perto dos lugares, botões se atropelariam
      const dot = (x, cls, tip) => tr.append(el('span', { class: 'pz-map__dot ' + cls, style: { left: (x / WORLD_W * 100).toFixed(2) + '%' }, title: tip, 'aria-hidden': 'true' }));
      for (const s of forest.sapOn) dot(s.x, 'pz-map__dot--sap', 'Seiva');
      if (ustone) pin(ustone.x, 'key', 'Pedra-marco do rei', () => walkTo(ustone.x, { ustone: true }), 'rd-pin rd-pin--quest');
      for (const f of foes) dot(f.pup.x, 'pz-map__dot--foe', f.def.name);
      if (enc) for (const q of enc.pins()) pin(q.x, q.icon, q.tip, () => walkTo(q.x, { enc: true }), 'rd-pin ' + q.cls);
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    // rastreador do pedido do dia (o mesmo da estrada)
    let questSig = '';
    function refreshQuests() {
      if (!hud.quests || !enc) return; const list = enc.tracker().concat(AoB.CQ ? AoB.CQ.tracker(state, 'forest') : []), om = state.hero.omen, sig = JSON.stringify(list) + (om ? om.id + om.n : '');
      if (sig === questSig) return; questSig = sig; hud.quests.innerHTML = ''; hud.quests.hidden = !list.length && !om;
      for (const q of list) hud.quests.append(el('div', { class: 'rd-quest' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(q.icon, 16) }), el('div', null, el('b', null, q.name), el('small', null, q.text))));
      if (om && D.omens[om.id]) hud.quests.append(el('div', { class: 'rd-quest rd-quest--omen' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(D.omens[om.id].icon, 16) }), el('div', null, el('b', null, D.omens[om.id].name), el('small', null, `${om.n} luta${om.n > 1 ? 's' : ''} · ${D.omens[om.id].text}`))));
      if (list.length || om) hud.quests.classList.remove('is-pop'), void hud.quests.offsetWidth, hud.quests.classList.add('is-pop');
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world;
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${wd.day}|${Math.floor(wd.time)}|${wd.weather}|${hr.mats.seiva || 0}|${hr.mats.presa || 0}|${hr.blessed}|${Math.round(Game.hpf(hr) * 100)}|${hr.fatigue}`;
      refreshQuests(); if (!force && sig === shown.sig) return; shown = { sig };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      const t = wd.time, night = t >= 20 || t < 6, wIco = { rain: 'rain', cloud: 'cloud', wind: 'cloud' }[wd.weather];
      hud.clock.innerHTML = ''; hud.clock.append(UI.chip(night ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`));
      if (wIco) hud.clock.append(UI.chip(wIco, { rain: 'Chuva', cloud: 'Nublado', wind: 'Vento' }[wd.weather]));
      hud.clock.append(UI.chip('drop', String(hr.mats.seiva || 0), 'chip--gold'), UI.chip('fang', String(hr.mats.presa || 0)));
      if (hr.blessed > 0) hud.clock.append(UI.chip('leaf', `Bênção ×${hr.blessed}`, 'chip--gold'));
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; const hd = P.sheet(tab); after(hd); }
    function after(hd) { if (!hd) return; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'forest' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = state.hero.look; refreshHud(true); syncWorld(); }; }
    function walkTo(x, what) { if (UI.stack.length) return; target = Object.assign({ x: clamp(x, 110, WORLD_W - 80), run: Math.abs(x - hero.x) > 700 }, what || {}); AoB.Audio.play('ui_click', { vol: 0.5 }); }
    function showSay(pup, name, text) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = 4.4; say.classList.add('is-on'); say._h = say.offsetHeight; }   // altura lida uma vez (não a cada quadro)
    function stop(faceX) { target = null; hero.setState('idle'); if (faceX !== undefined) hero.facing = faceX >= hero.x ? 1 : -1; }

    // a terceira pedra do rei (missão "O Nome do Rei", src/game/unlocks.js): o mesmo cartão das pedras da estrada
    async function readStone() {
      if (!AoB.Unlock || UI.stack.length) return; stop(ustone.x);
      await AoB.Unlock.readStone(state, 'floresta', { scene: 'forest', save: () => Run.save(), refresh: () => refreshHud(true),
        after: () => { ustone = Game.unlockForestStone(state); buildPins(); } });
    }
    function takeSap(s) {
      stop(s.x);
      if (!Game.takeSap(state, s.i)) return;
      AoB.Audio.play('pickup', { vol: 0.7 }); AoB.Audio.play('reveal_uncommon', { vol: 0.35, delay: 0.08 });
      UI.toast(`+1 ${D.mats.seiva.name} (${state.hero.mats.seiva} na bolsa)`, { icon: 'drop', kind: 'good' });
      Run.save(); forest.sapOn = Game.forestSap(state); buildPins(); refreshHud(true);
    }
    function fight(def) {
      const at = hero.x; Run.save();
      // a revanche não repete a surpresa de nenhum dos lados (emboscada do herói, investida do rival), como na estrada
      const go = f => AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'),
        ret: what => { if (what === 'rematch') go(Object.assign({}, f, { ambushed: false, charged: false })); else AoB.Engine.go('forest', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }); } }, { cx: 0.5, cy: 0.55 });
      go(def);
    }
    async function challenge(f) {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(f.pup.x); f.pup.facing = -hero.facing;
      const d = f.def, hunter = d.creature === 'cacador';
      AoB.Audio.play('telegraph', { vol: 0.5, rate: hunter ? 1 : 0.75 });
      const ok = await UI.confirm({ title: d.name, icon: hunter ? 'bow' : 'ghost', yes: 'Lutar', no: 'Deixar para lá', extra: AoB.Panels.foeRead(d),
        text: `${d.title}, nível ${d.level}. ${Game.ITEM_RULES['cr_' + d.creature].desc()} ${hunter ? 'Vencer dá uma Presa de Lobo.' : 'Fraco contra fogo e sagrado. Vencer dá Seiva Ancestral.'}` });
      if (ok && AoB.Engine.sceneId === 'forest') fight(d);
    }
    async function faceHeart() {
      if (UI.stack.length || AoB.Engine.busy) return;
      const st = heartState(); stop(F.heart);
      if (st === 'won') return choose();
      if (st === 'natureza' || st === 'sombras') { showSay(hero, state.hero.name, st === 'natureza' ? 'O coração voltou para a terra. A árvore morta já tem brotos.' : 'O coração bate comigo agora. A árvore só tem sombra.'); return; }
      const ck = Game.canFaceHeart(state);
      if (!ck.ok) { AoB.Audio.play('ui_deny'); showSay(guard ? guard.pup : hero, guard ? 'O Corrompido' : state.hero.name, state.hero.lineage ? `Você já carrega ${D.lineages[state.hero.lineage].name}. O coração não responde.` : ck.why); return; }
      const def = Game.heartFoe(state), L = D.lineages.natureza;
      AoB.Audio.play('drum_deep', { vol: 0.6 }); AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.65, delay: 0.2 });
      const ok = await UI.confirm({ title: L.rite.title, icon: 'heart', yes: 'Enfrentar', no: 'Ainda não', extra: AoB.Panels.foeRead(def),
        text: `${L.rite.text} ${def.name}, nível ${def.level}. ${L.rite.tip} As ${Game.matLabel('seiva', 6)} só são gastas se você vencer.` });
      if (ok && AoB.Engine.sceneId === 'forest') fight(def);
    }
    // A escolha: dois cartões lado a lado (dom, fraqueza e as técnicas da rede), um botão em cada. O coração espera no chão:
    // fechar a janela não perde nada.
    function choose() {
      if (UI.stack.length) return;
      const box = el('div', { class: 'stack' }), grid = el('div', { class: 'grid cols-2 lin-cards' });
      box.append(el('p', { class: 'prose hide-short' }, 'O coração da floresta ainda bate na sua mão. O Espírito espera no altar; a sombra do Corrompido sussurra do outro lado.'));
      const hd = UI.open({ id: 'heart', title: 'O coração da floresta', icon: 'heart', width: '46rem', body: box });
      for (const id of ['natureza', 'sombras']) {
        const L = D.lineages[id], skills = L.nodes.filter(n => n.skill).map(n => n.name).join(', ');
        grid.append(el('div', { class: 'card lin-card', style: { '--lin': L.color } },
          el('div', { class: 'item' }, el('span', { class: 'lin-ico', html: AoB.Icons.svg(L.icon, 28) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, L.name), el('div', { class: 'item__meta' }, L.oath))),
          el('div', { class: 'lin-line' }, el('span', { html: AoB.Icons.svg(L.gift.icon, 16) }), el('span', null, el('b', null, L.gift.name + ': '), L.gift.text)),
          el('div', { class: 'lin-line is-flaw' }, el('span', { html: AoB.Icons.svg('debuff', 16) }), el('span', null, L.flaw)),
          el('div', { class: 'item__meta' }, 'Técnicas da rede: ' + skills + '.'),
          el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.btn(id === 'natureza' ? 'Entregar ao Espírito' : 'Tomar para si', { variant: 'primary', cls: 'btn--sm', icon: L.icon, sfx: 'none', onClick: () => { hd.close(); awaken(id); } }))));
      }
      box.append(grid);
    }
    function awaken(id) {
      if (!Game.chooseHeart(state, id)) return;
      const L = D.lineages[id]; Run.save();
      hero.look = state.hero.look; syncGuard(); AoB.bus.emit('look-changed');
      AoB.Audio.play('reveal_legend', { vol: 0.8 }); AoB.Audio.play(id === 'natureza' ? 'heal' : 'debuff', { vol: 0.6, delay: 0.25 });
      UI.banner(L.name, L.gift.name, { kind: 'gold', ms: 2200 });
      showSay(id === 'natureza' && spirit ? spirit.pup : hero, id === 'natureza' ? D.forest.spirit.name : state.hero.name,
        id === 'natureza' ? 'A floresta lembra de quem a protege. A rede de técnicas está na sua Ficha.' : 'O medo agora é seu. A rede de técnicas está na sua Ficha.');
    }
    function talkSpirit() {
      if (UI.stack.length || !spirit) return;
      stop(spirit.pup.x); spirit.pup.facing = hero.x >= spirit.pup.x ? 1 : -1;
      const lines = D.forest.spirit.lines; spirit.line = (spirit.line + 1) % lines.length;
      AoB.Audio.play('ui_open', { vol: 0.4 });
      const box = el('div', { class: 'stack' }), hd = UI.open({ id: 'spirit', title: D.forest.spirit.name, icon: 'leaf', width: '36rem', body: box });
      // a Bênção avisa com um toast (um banner cobriria esta janela, que continua aberta)
      const draw = () => {
        box.innerHTML = ''; const hr = state.hero, ck = Game.canBless(state);
        box.append(el('p', { class: 'prose' }, el('b', null, D.forest.spirit.name + ': '), lines[spirit.line]));
        box.append(el('div', { class: 'card row' }, el('span', { class: 'lin-ico', html: AoB.Icons.svg('leaf', 24) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'Bênção da Floresta'), el('div', { class: 'item__meta' }, `As próximas 3 lutas começam com Rebrota (5% da vida por turno, 4 turnos). Custa ${Game.matLabel('presa', Game.BLESS_COST)}; você tem ${hr.mats.presa || 0}.`)),
          hr.blessed > 0 ? UI.chip('check', `Ativa: ${hr.blessed} luta(s)`, 'chip--gold') : UI.btn('Receber', { variant: 'primary', cls: 'btn--sm', icon: 'leaf', sfx: 'none', disabled: !ck.ok, why: ck.why || '', onClick: () => {
            if (!Game.bless(state)) return; AoB.Audio.play('heal', { vol: 0.7 }); AoB.Audio.play('reveal_uncommon', { vol: 0.5, delay: 0.1 }); UI.toast('Bênção da Floresta: 3 lutas começam com Rebrota', { icon: 'leaf', kind: 'good' }); Run.save(); refreshHud(true); draw(); } })));
        const st = heartState();
        const heartTxt = st === 'won' ? 'Você venceu o Corrompido. O coração espera a sua escolha.' : st === 'natureza' ? 'O coração voltou para a terra. Obrigado.' : st === 'sombras' ? 'Você guardou a escuridão. Eu ainda lembro de você.'
          : hr.lineage ? `Você já carrega ${D.lineages[hr.lineage].name}. O coração não chama você.` : `O Corrompido espera no fundo da trilha. ${(Game.canFaceHeart(state).ok ? 'Você está pronto.' : Game.canFaceHeart(state).why)}`;
        box.append(el('div', { class: 'card row' }, el('span', { class: 'lin-ico', html: AoB.Icons.svg('heart', 24) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'O coração da floresta'), el('div', { class: 'item__meta' }, heartTxt)),
          st === 'won' ? UI.btn('Escolher', { variant: 'primary', cls: 'btn--sm', icon: 'heart', onClick: () => { hd.close(); choose(); } }) : null));
      };
      draw(); after(hd);
    }
    // a trilha sai da placa do meio da Terra do Meio (src/scenes/road.js): a saída volta para a placa, onde se escolhe o caminho
    // (a viagem continua guardada em state.world.road). Sem viagem guardada (save antigo), a trilha volta para a cidade, como antes.
    async function leave() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(poi('exit').x);
      const trip = state.world.road, city = D.cities[state.world.city];
      const ok = await UI.confirm(trip ? { title: 'Voltar à encruzilhada?', icon: 'map', yes: 'Voltar', no: 'Ficar', text: 'A trilha até a placa do meio leva 1 hora. Lá você escolhe o caminho.' }
        : { title: 'Voltar à cidade?', icon: 'gate', yes: 'Voltar', no: 'Ficar', text: `A trilha até ${city.name} leva 1 hora.` });
      if (!ok || AoB.Engine.sceneId !== 'forest') return;
      AoB.Audio.play('step_dirt', { vol: 0.4 });
      const led = enc && enc.forestExit();          // o perdido que saiu da mata com você: pago na saída
      if (led) { Run.save(); enc.pay(led, 'Fora da mata'); }
      await AoB.Engine.fade(0.8, () => { Game.advanceTime(state, 1); Game.refreshWorld(state); });
      if (trip && state.world.road) { trip.x = Game.ROAD.CROSS - 140; Run.save(); AoB.Engine.go('road', { state, slot: Run.slot, at: trip.x }, { instant: true }); return; }
      Run.save(); const gate = R.Plaza.PLACES.find(p => p.id === 'gate');
      AoB.Engine.go('plaza', { state, slot: Run.slot, arrive: true, at: gate.x + 170 }, { instant: true });
    }
    function use(n) {
      if (!n) return;
      if (n.kind === 'place' && n.p.id === 'exit' && ((enc && enc.charging()) || (prowl && prowl.chasing()))) { AoB.Audio.play('ui_deny'); UI.toast('Não dá tempo: ele já vem para cima de você.', { icon: 'sword' }); return; }
      if (n.kind === 'place') { if (n.p.id === 'exit') leave(); else if (n.p.id === 'altar') talkSpirit(); else if (n.p.id === 'heart') faceHeart(); }
      else if (n.kind === 'enc' && enc) enc.use(n.n);
      else if (n.kind === 'prowl' && prowl) prowl.use(n.n);
      else if (n.kind === 'ustone') readStone();
      else if (n.kind === 'sap') takeSap(n.s); else if (n.kind === 'foe') challenge(n.f); else if (n.kind === 'spirit') talkSpirit(); else if (n.kind === 'guard') faceHeart();
    }
    function openPause() {
      if (UI.stack.length) return; stop();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }),
        UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Mapa do mundo', { variant: 'ghost', icon: 'map', onClick: () => { h2.close(); AoB.Panels.worldMap('forest'); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('floresta') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // Hora, clima, música e ambiente: pássaros de dia, grilos à noite, vento leve sempre; o fogo do acampamento cresce perto dele
    function syncWorld() {
      const wd = state.world; forest.setTime(wd.time, wd.weather); if (hero) syncFoes(); if (hud.track) buildPins();
      const night = isNight(); if (night !== musicNight) { musicNight = night; AoB.Music.play(night ? 'forest_night' : 'forest_day'); }
      fireVol = -1; ambience();
    }
    function ambience() {
      const wd = state.world, night = isNight(), fv = Math.round(clamp(1 - Math.abs(hero.x - FR.FIRE.x) / 700, 0, 1) * 8) / 8;
      if (fv === fireVol) return; fireVol = fv;
      const amb = { amb_wind: wd.weather === 'wind' ? 0.42 : 0.14 };
      if (night) amb.amb_crickets = wd.weather === 'rain' ? 0.12 : 0.36; else amb.amb_birds = wd.weather === 'rain' ? 0.1 : 0.38;
      if (wd.weather === 'rain') amb.amb_rain = 0.5; if (fv > 0) amb.amb_fire = 0.42 * fv;
      AoB.Audio.ambience(amb);
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1);
      forest = new FR({ time: state.world.time, weather: state.world.weather });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = FR.WALK;
      hero.x = params.at != null ? params.at : poi('exit').x + 170; hero.px = hero.tx = hero.x; hero.facing = 1;
      cam.x = cam.px = hero.x;
      prowl = AoB.Prowl ? AoB.Prowl.make({ state, hero, G: { NPC_Y: FR.NPC_Y }, fight, say: showSay, place: 'forest' }) : null;
      makeSpirit(); syncFoes();
      // o encontro do dia (src/game/encounters.js): um por dia, no trecho entre a última Árvore Anciã e o altar
      if (Game.encForest) Game.encForest(state);
      // pedidos (src/game/cityquests.js): "entre na Floresta Ancestral" conta na entrada, não na volta de uma luta
      if (params.from !== 'combat' && Game.cqEvent) Game.cqEvent(state, 'enter', { where: 'forest' });
      enc = AoB.Enc && Game.encList ? AoB.Enc.make({ state, place: 'forest', hero, G: { WALK: FR.WALK, NPC_Y: FR.NPC_Y, PROP: FR.BASE + 30 }, say: showSay, stop, fight, save: () => Run.save(),
        refresh: () => { refreshHud(true); buildPins(); }, changed: () => { buildPins(); refreshQuests(); }, isNight, after }) : null;
      buildHud();
      // montaria (src/scenes/ride.js): só o Cervo Branco entra na mata; os outros ficam na beira da trilha e voltam na estrada
      ride = AoB.Ride && Game.mountOf ? AoB.Ride.make({ state, hero, place: 'forest', y: FR.WALK, save: () => Run.save() }) : null;
      { const mk = Game.mountOf && Game.mountOf(state); if (params.arrive && mk && !Game.mountCanRide(mk, 'forest')) g.setTimeout(() => { if (AoB.Engine.sceneId === 'forest') UI.toast(`O ${D.mounts[mk].short.toLowerCase()} ficou esperando na beira da trilha: só o Cervo Branco entra na mata.`, { icon: 'leaf' }); }, 2200); }
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      musicNight = null; syncWorld();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'forest') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); syncWorld(); });
      cleanups.push(offP, offW);
      if (params.arrive) g.setTimeout(() => { if (AoB.Engine.sceneId === 'forest') { UI.banner('Floresta Ancestral', isNight() ? 'Os vultos andam' : 'Três árvores têm seiva hoje', { kind: 'gold', ms: 1800 }); AoB.Audio.play('title_hit', { vol: 0.4, rate: 0.8 }); } }, 380);
      // voltou da luta com o Corrompido vencido: a escolha abre sozinha (e fica no altar/coração se fechar)
      if (params.from === 'combat' && state.hero.heartWon) g.setTimeout(() => { if (AoB.Engine.sceneId === 'forest') choose(); }, 700);
      if (params.arrive) g.setTimeout(() => { if (AoB.Engine.sceneId === 'forest' && AoB.Tips) AoB.Tips.first('forest'); }, 2600);     // aviso de primeira vez
      if (params.arrive && Game.discover && AoB.SideUI) AoB.SideUI.discovered(Game.discover(state, 'forest'), 2300);                    // primeira vez na mata: experiência
      Run.save();
      if (AoB.qa) AoB.qaForest = { prowls: () => (prowl ? prowl.list().map(m => ({ kind: m.kind, x: Math.round(m.pup.x), mode: m.mode, sus: +m.sus.toFixed(2), id: m.def.id, facing: m.pup.facing })) : []), heroX: () => hero && hero.x, walk: x => { target = { x, run: true }; }, foes: () => foes.map(f => ({ id: f.def.id, x: f.pup.x, name: f.def.name })), sap: () => forest.sapOn.slice(), near: () => near && near.kind, use: () => use(near), heart: () => forest.heart, tp: x => { hero.x = hero.px = hero.tx = x; cam.x = cam.px = x; target = null; }, enc: () => enc, encNear: () => (near && near.kind === 'enc' ? near.n.kind + ':' + near.n.gr.t : null) };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true);
      if (enc) enc.exit(); enc = null; drawList = [];
      if (ride) ride.exit(); ride = null; AoB.Audio.bedsStop();
      forest = null; hero = null; spirit = null; guard = null; foes = []; all = []; prowl = null;
    };
    S.resize = function (W, H) { w = W; h = H; k = h / FR.H0; if (forest) forest.resize(w, h, AoB.Engine.dpr); };

    // toque/clique: num lugar, árvore, vulto ou caçador, ir até lá e usar; no chão, só ir
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      const hit = p => Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6;
      for (const f of foes) if (hit(f.pup)) { walkTo(f.pup.x - Math.sign(f.pup.x - hero.x) * 56, { foe: f }); return; }
      if (spirit && hit(spirit.pup)) { walkTo(spirit.pup.x - 60, { spirit: true }); return; }
      const ex = enc && enc.hit(wx, wy); if (ex != null) { walkTo(ex - Math.sign(ex - hero.x) * 50, { enc: true }); return; }
      if (guard && hit(guard.pup)) { walkTo(guard.pup.x - 70, { heart: true }); return; }
      const p = forest.placeAt(wx, wy);
      if (p && p.id === 'sap') { walkTo(p.x - 40, { sap: p }); return; }
      if (p) { walkTo(p.x - Math.sign(p.x - hero.x) * 30, { place: p }); return; }
      if (wy > FR.BASE - 20) walkTo(wx, null);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return;
      time += dt; forest.update(dt);
      const In = AoB.Input, ax = In.axis().x, run = In.down('run');
      const pace = Game.jurSpeed(state.hero);      // o Passo Leve do Juramento vale só a pé (src/game/juramento.js)
      const riding = !!(ride && ride.on), spdOf = r => (riding ? ride.speed(r) : (r ? RUN_SPD : WALK_SPD) * pace);      // no cervo: trote e galope
      let vx = 0;
      if (Math.abs(ax) > 0.15) { target = null; vx = ax * spdOf(run); }
      else if (target) {
        const dx = target.x - hero.x, spd = spdOf(target.run || run);
        if (Math.abs(dx) <= spd * dt + 0.5) {
          hero.x = target.x; const t0 = target; target = null;
          if (t0.place) use({ kind: 'place', p: t0.place }); else if (t0.ustone) { if (ustone) readStone(); } else if (t0.sap) { const on = forest.sapOn.find(s => s.i === t0.sap.i); if (on) takeSap(t0.sap); }
          else if (t0.foe && t0.foe.prowl) { const pn = prowl && prowl.near(); if (pn && pn.m === t0.foe.prowl) use({ kind: 'prowl', n: pn }); }
          else if (t0.foe) challenge(t0.foe); else if (t0.spirit) talkSpirit(); else if (t0.heart) faceHeart(); else if (t0.enc && enc) { const en = enc.near(); if (en) use({ kind: 'enc', n: en }); }
        } else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx && riding) { if (!moved) moved = true; hero.x = clamp(hero.x + vx * dt, 110, WORLD_W - 80); hero.tx = hero.x; ambience(); }
      else if (vx) {
        if (!moved) moved = true;
        hero.x = clamp(hero.x + vx * dt, 110, WORLD_W - 80); hero.tx = hero.x;
        const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
        if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);
        const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play(n % 5 ? 'step_dirt' : 'step_grass', { vol: Math.abs(vx) > WALK_SPD * pace ? 0.3 : 0.2, rate: 1 + AoB.cosmetic.float(-0.08, 0.08) }); }
        ambience();
      } else if (hero.state === 'walk') hero.setState('idle');
      if (ride) ride.step(dt, vx);
      const loud = ride ? ride.noisy(vx, Math.abs(vx) > WALK_SPD + 1) : Math.abs(vx) > WALK_SPD * pace + 1;      // o cervo galopa sem barulho

      // caçadores: olham o herói e, de vez em quando, testam o arco/lança. Os vultos andam pelo controlador da noite (prowl)
      for (const f of foes) {
        if (f.prowl) continue;
        f.pup.update(dt);
        const dx = hero.x - f.pup.x; if (Math.abs(dx) < 560 && Math.abs(dx) > 14) f.pup.facing = Math.sign(dx);
        if (f.def.creature === 'cacador' && (f.nextAct -= dt) <= 0 && f.pup.state === 'idle' && Math.abs(dx) > 220) { f.nextAct = AoB.cosmetic.float(4, 8); f.pup.attack(f.pup.nextSwing(), {}); }
        if (Math.abs(dx) < 180 && !f.greeted && !UI.stack.length) { f.greeted = true; showSay(f.pup, f.def.name, f.def.line); if (f.def.creature === 'corrompido') AoB.Audio.play('gasp', { vol: 0.25, rate: 0.6, caption: false }); }
        if (Math.abs(dx) > 620) f.greeted = false;
      }
      if (prowl) prowl.update(dt, vx, loud);
      for (const s2 of forest.shades) { const a = s2.pup.anchor('head', 1); s2.x = s2.pup.x; s2.eye = { x: a.x + s2.pup.facing * 5, y: a.y + 9 }; }      // o escuro recortado e os olhos seguem o vulto
      if (spirit) {
        spirit.pup.update(dt); const dx = hero.x - spirit.pup.x; if (Math.abs(dx) < 400 && Math.abs(dx) > 14) spirit.pup.facing = Math.sign(dx);
        if (Math.abs(dx) < 190 && !spirit.greeted && !UI.stack.length) { spirit.greeted = true; showSay(spirit.pup, D.forest.spirit.name, D.forest.spirit.lines[heartState() === 'won' ? 3 : 0]); }
        if (Math.abs(dx) > 640) spirit.greeted = false;
      }
      if (guard) {
        guard.pup.update(dt); const dx = hero.x - guard.pup.x; if (Math.abs(dx) > 14) guard.pup.facing = Math.sign(dx);
        if (Math.abs(dx) < 260 && !guard.greeted && !UI.stack.length) { guard.greeted = true; showSay(guard.pup, guard.def.name, '...o coração é meu. Venha tirar.'); AoB.Audio.play('drum_deep', { vol: 0.45 }); }
        if (Math.abs(dx) > 900) guard.greeted = false;
      }
      // o coração bate mais alto quanto mais perto (enquanto o Corrompido guarda)
      const hd = Math.abs(hero.x - F.heart);
      if (forest.heart === 'alive' && hd < 1100 && (beatT -= dt) <= 0) {
        // legenda própria (a do som fala da vida do herói, que não é o caso aqui), uma vez por aproximação
        if (beatT < -5 && AoB.Settings.get('captions')) AoB.bus.emit('caption', '[Um coração bate no fundo da mata]');
        beatT = 1.15; AoB.Audio.play('heartbeat', { vol: 0.12 + 0.4 * (1 - hd / 1100), caption: false });
      } else if (hd >= 1100) beatT = -10;

      if (enc) enc.update(dt, vx, loud);
      // o que dá para usar agora (o mais perto ganha)
      near = null; let best = 1e9;
      for (const p of POIS) { if (!p.verb) continue; const d = Math.abs(hero.x - p.x), r = Math.max(90, p.w * 0.3); if (d < r && d < best) { best = d; near = { kind: 'place', p }; } }
      for (const s of forest.sapOn) { const d = Math.abs(hero.x - s.x); if (d < 110 && d < best) { best = d; near = { kind: 'sap', s: SAP[s.i] }; } }
      if (ustone) { const d = Math.abs(hero.x - ustone.x); if (d < 130 && d < best) { best = d; near = { kind: 'ustone' }; } }
      if (spirit) { const d = Math.abs(hero.x - spirit.pup.x); if (d < 110 && d < best) { best = d; near = { kind: 'spirit' }; } }
      if (guard) { const d = Math.abs(hero.x - guard.pup.x); if (d < 130 && d < best) { best = d; near = { kind: 'guard' }; } }
      for (const f of foes) { if (f.prowl) continue; const d = Math.abs(hero.x - f.pup.x); if (d < 90 && d < best * 0.9) { best = d; near = { kind: 'foe', f }; } }
      if (prowl) { const pn = prowl.near(); if (pn && (!near || best > 60)) near = { kind: 'prowl', n: pn }; }
      if (enc && (!near || best > 40)) { const en = enc.near(); if (en) near = { kind: 'enc', n: en }; }
      if ((In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('mount') && ride && !UI.stack.length) ride.toggle();
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('map') && AoB.Panels.worldMap) AoB.Panels.worldMap('forest');
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      cam.px = cam.x; const viewW = w / k;
      let tx = hero.x + hero.facing * (vx ? (Math.abs(vx) > 420 ? 170 : 90) : 40);
      tx = viewW >= WORLD_W ? WORLD_W / 2 : clamp(tx, viewW / 2, WORLD_W - viewW / 2);
      cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      if (say && say._t > 0) { say._t -= dt; if (say._t <= 0) say.classList.remove('is-on'); }
      if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!forest || !hero) return;
      const cx = cam.px + (cam.x - cam.px) * alpha;
      forest.drawBack(c, cx);
      c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      const vl = cx - w / k / 2 - 80, vr = cx + w / k / 2 + 80;
      if (enc) enc.drawBack(c, vl, vr);
      if (ustone && ustone.x > vl && ustone.x < vr) {     // a pedra do rei: a mesma da estrada, com o brilho e o losango de missão
        const EP = R.EncProps, t = time, y = FR.BASE + 30;
        EP.stamp(c, EP.P.marker('bosque'), ustone.x, y); EP.halo(c, ustone.x, y - 60, 100, 'rgba(255,214,120,.8)', 0.18 + 0.1 * Math.sin(t * 2.2));
        EP.alert(c, ustone.x, y - 160 + Math.sin(t * 2.4) * 4, 'quest', 0, t);
      }
      drawList.length = 0; for (const p of all) drawList.push(p); if (enc) enc.pups(cx, drawList); if (ride) ride.pups(drawList);
      drawList.sort((a, b) => a.y - b.y);
      for (const p of drawList) { if (p.x < vl || p.x > vr) continue; p.draw(c, alpha); }
      if (enc) enc.drawFront(c, vl, vr);
      if (prowl) prowl.drawFront(c, vl, vr);
      c.restore();
      forest.drawFront(c, cx, hero);
      placeDom(cx);
    };
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length) {
        const st = heartState();
        const E2 = near.kind === 'enc' || near.kind === 'prowl' ? near.n : null;
        const lab = E2 ? E2.lab : near.kind === 'place' ? (near.p.id === 'heart' ? (st === 'won' ? 'Pegar o coração' : st === 'alive' ? 'Enfrentar' : 'Olhar') : near.p.verb) : near.kind === 'sap' ? 'Colher seiva' : near.kind === 'ustone' ? 'Ler' : near.kind === 'spirit' ? 'Conversar' : near.kind === 'guard' ? 'Enfrentar' : 'Desafiar';
        const name = E2 ? E2.name : near.kind === 'place' ? near.p.name : near.kind === 'sap' ? 'Árvore Anciã' : near.kind === 'ustone' ? 'Pedra-marco do rei' : near.kind === 'spirit' ? D.forest.spirit.name : near.kind === 'guard' ? guard.def.name : near.f.def.name;
        const key = near.kind + lab + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const pup = E2 ? E2.pup || null : near.kind === 'spirit' ? spirit.pup : near.kind === 'guard' ? guard.pup : near.kind === 'foe' ? near.f.pup : null;
        const ax = pup ? pup.x : E2 ? E2.ax : near.kind === 'sap' ? near.s.x : near.kind === 'ustone' ? ustone.x : near.p.x, ay = pup ? pup.y - pup.height - 16 : E2 ? E2.ay : near.kind === 'sap' ? FR.HOLLOW_Y - 50 : near.kind === 'ustone' ? FR.BASE - 130 : FR.BASE - Math.min(near.p.h, 250) - 6;
        const [sx, sy0] = toS(ax, ay), sy = sy0 - (pup && say && say._t > 0 && say._pup === pup ? (say._h || 0) + 8 : 0);   // a fala da mesma pessoa fica embaixo do aviso
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.remove('is-ready'); }
      if (say && say._t > 0 && say._pup) { const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      const pct = (hero.x / WORLD_W * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
