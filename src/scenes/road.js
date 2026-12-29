/* Estrada entre cidades — a viagem a pé, como a praça e a floresta: o herói anda (teclas, joystick ou um toque no destino), corre,
 * e o mundo passa: as terras mudam devagar, o relógio anda com os passos, gente vai e vem (viajantes que cumprimentam, caravanas
 * com boi, guardas nos portões) e os bichos de cada terra pastam na beira e fogem de quem chega correndo.
 * A regra mora em src/game/road.js (caminho, terras, relógio, chegada); o desenho em src/render/road.js. Aqui só se anda e se olha.
 * Tudo que é só paisagem (quem passa, que bicho aparece) usa o sorteio cosmético: muda a cada visita sem mexer no jogo. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370, CAM_EASE = 5;
  const ORIGIN_OF = { porto: 'humano', gorkhal: 'orc', sylvaneth: 'elfo', kharzum: 'anao' };
  const GATE_EQUIP = { cls: 'spear', body: 'medium', bodyTier: 1, head: 2, shield: true, shieldTier: 1 };
  const SKINS = AoB.Data.npcSkins;   // viajantes e caravanas: os tons de cada povo (só o jogador tem pele livre)
  const KIT = [{ cls: 'staff', body: 'light' }, { cls: 'fist', body: 'light' }, { cls: 'sword', body: 'light' }, { cls: 'spear', body: 'medium' }, { cls: 'bow', body: 'light' }, { cls: 'hammer', body: 'medium' }];

  // página do guia (lida das tabelas: terras, tempo, distância)
  AoB.guidePage({ id: 'estrada', label: 'Estrada', icon: 'advance', order: 59, build() {
    const D = AoB.Data, Game = AoB.Game, R = Game.ROAD;
    return [
      { title: 'Viajar a pé', intro: `Pelo Portão: "Sair a pé" leva você à estrada. Toda estrada passa pela Terra do Meio: na placa do meio (uns ${Math.round(R.CROSS / 210 / 60)} minutos andando) você escolhe para onde segue, uma das outras cidades ou a trilha da Floresta Ancestral. A viagem inteira até outra cidade leva uns ${Math.round(R.LEN / 210 / 60)} minutos andando, menos de ${Math.ceil(R.LEN / 370 / 60)} correndo. O relógio do mundo anda com os passos (as mesmas ${R.HOURS} horas da caravana), então dá para sair de tarde e chegar de noite. A caravana do Portão continua lá para quem só quer chegar.`, steps: [
        { icon: 'advance', name: 'Andar e correr', text: 'Teclas ou joystick; segure Correr. Um toque no chão ou num ponto do mapa leva até lá.' },
        { icon: 'map', name: 'A placa do meio', text: 'Os braços da placa apontam as outras três cidades e a floresta. Escolhido o caminho, dá para voltar à placa e trocar de rumo.' },
        { icon: 'flag', name: 'Marcos de légua', text: 'Pedras na beira dizem quantas léguas faltam até a placa ou até a cidade escolhida (cada légua é uma hora de caminhada).' },
        { icon: 'gate', name: 'Voltar', text: 'O portão de saída continua lá atrás: dá para desistir e voltar para a cidade de onde saiu.' },
        { icon: 'pause', name: 'Salvar no caminho', text: 'O jogo guarda onde você parou. Continuar do título volta para o mesmo ponto da estrada.' }] },
      { title: 'As terras do caminho', intro: 'Toda viagem atravessa três terras: a da cidade de saída, a Terra do Meio (com a placa da encruzilhada no centro) e a do destino. Nas divisas elas se misturam devagar (há uma placa).',
        entries: D.biomeOrder.map(id => { const B = D.biomes[id], city = D.cityOrder.find(c => D.cityBiome[c] === id); return { icon: B.icon, name: B.name, tags: [city ? ['gate', D.cities[city].name] : ['leaf', 'no meio de toda viagem'], ['paw', { coelho: 'Coelhos', lagarto: 'Lagartos', cervo: 'Cervos', cabra: 'Cabras' }[B.animal]]], text: B.lines[0] }; }) },
    ];
  } });

  AoB.Scenes.road = function () {
    const S = { id: 'road' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    const RR = R.Road, LEN = Game.ROAD.LEN, GATE = Game.ROAD.GATE, EDGE = Game.ROAD.EDGE, CROSS = Game.ROAD.CROSS;
    let state, trip, L, road, hero, guards = [], walkers = [], animals = [], carts = [], all = [], lights = [], cast = [], driver = null, prowl = null, prowlT = 2, ride = null, scentT = 0;
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, stepN = 0, time = 0, music = null, zone = null, zoneT = 0, saveT = 0, spawnT = { walker: 2, cart: 14, animal: 3 };
    let hud = {}, cleanups = [], say = null, shownHour = -1, enc = null, drawList = [], crossAsk = false, hunter = null, huntWalk = 0, huntNeed = 2600;
    const C = () => AoB.cosmetic;
    const isNight = () => { const t = state.world.time; return t >= 20 || t < 6; };
    const viewW = () => w / k;
    // sem destino a placa do meio é o fim do caminho (a linha do mapa embaixo também acaba nela)
    const maxX = () => Game.roadMax(trip), TRK = () => (trip.to ? LEN : CROSS);

    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes); }
    function npcLook(base, name, origin) {
      // o sexo vem do dado (D.npcs: look.sex); o palpite pelo nome só fica para um morador novo que ainda não tenha.
      // Penteado e barba saem do nome (o mesmo morador tem sempre o mesmo cabelo), pesados pelo que combina com o sexo e o povo.
      const hsh = AoB.hashStr(name) >>> 0, first = name.split(' ')[0].replace(/[^a-zà-ú]/gi, ''), fem = base.sex ? base.sex === 'f' : /a$/i.test(first), sex = fem ? 'f' : 'm';
      return Object.assign({ sex, hairStyle: Game.pickHair((hsh % 997) / 997, sex, origin), beard: Game.pickBeard(((hsh >>> 10) % 991) / 991, sex, origin), plume: base.tint }, base);
    }
    // ---------- guardas dos portões (o vigia de cada cidade fica do lado de fora, andando de um lado para o outro) ----------
    function makeGuards() {
      guards = [];
      for (const [cityId, gx, dir] of [[trip.from, GATE, 1], [trip.to, LEN - GATE, -1]]) {
        const def = cityId && (D.npcs[cityId] || {}).gate; if (!def) continue;          // sem destino ainda: só o vigia da saída
        const pup = new R.Puppet({ look: npcLook(def.look, def.name, ORIGIN_OF[cityId]), origin: ORIGIN_OF[cityId], equip: GATE_EQUIP, facing: dir, scale: 0.96 });
        // a ronda fica fora da área do portão (até 260 passos dele): perto do portão, "usar" é sempre entrar ou voltar
        pup.driven = true; pup.x = pup.px = pup.tx = gx + dir * 420; pup.y = RR.NPC_Y;
        guards.push({ pup, def, city: cityId, a: gx + dir * 380, b: gx + dir * 820, goal: gx + dir * 820, wait: 1.5, greeted: false, home: cityId === trip.to });
      }
    }
    // ---------- quem passa: viajantes, caravanas e bichos (aparecem fora da tela, somem quando ficam longe) ----------
    // ---------- elenco: os corpos dos viajantes são pintados na entrada da cena (atrás da transição), não no meio da caminhada ----------
    // Pintar um corpo novo (R.Body.warm) custa ~25 ms num computador e ~100 ms num celular fraco: medido, era o único engasgo da estrada.
    // A pintura cara depende só de sexo + pele + roupa + equipamento; cabelo, barba, penacho e tamanho são desenhados a cada quadro.
    // Então cada viajante que aparece reusa um corpo do elenco com cabelo, barba e tamanho sorteados de novo: parece outra pessoa, de graça.
    const CAST_N = 5;
    function makeCast() {
      const peoples = [];
      for (const z of L.zones) for (const o of D.biomes[z.biome].people) if (!peoples.includes(o)) peoples.push(o);
      cast = [];
      for (let i = 0; i < CAST_N; i++) {
        const origin = peoples[i % peoples.length], sex = i % 3 === 1 ? 'f' : 'm';
        const look = { sex, skin: C().pick(SKINS[origin]), hair: C().pick(D.looks.hair), tint: C().pick(D.looks.tint), plume: C().pick(D.looks.plume), hairStyle: 0, beard: 0 };
        const pup = new R.Puppet({ look, origin, equip: Object.assign({ head: -1 }, KIT[i % KIT.length]), facing: 1, scale: 0.94 }); pup.driven = true;
        cast.push({ pup, origin, busy: false });
      }
      const B = D.biomes[L.zones[1].biome], origin = C().pick(B.people);
      driver = new R.Puppet({ look: { sex: 'm', skin: C().pick(SKINS[origin]), hair: C().pick(D.looks.hair), tint: C().pick(D.looks.tint), hairStyle: 1, beard: 1 }, origin, equip: { cls: 'staff', body: 'light', head: -1 }, facing: 1, scale: 0.94 });
      driver.driven = true;
    }
    function makeWalker() {
      const vw = viewW(), side = C().float(0, 1) < 0.6 ? hero.facing : -hero.facing, x = clamp(cam.x + side * (vw / 2 + 260), GATE + 700, LEN - GATE - 700);
      if (Math.abs(x - hero.x) < vw / 2) return;
      const B = D.biomes[Game.biomeAt(L, x)], free = cast.filter(m => !m.busy); if (!free.length) return;
      const m = free.find(f => B.people.includes(f.origin) && C().float(0, 1) < 0.8) || C().pick(free), pup = m.pup, lk = pup.look;
      m.busy = true; lk.hair = C().pick(D.looks.hair); lk.plume = C().pick(D.looks.plume); lk.hairStyle = Game.pickHair(C().float(0, 1), lk.sex, m.origin); lk.beard = Game.pickBeard(C().float(0, 1), lk.sex, m.origin);
      const dir = C().float(0, 1) < 0.5 ? 1 : -1; pup.scale = C().float(0.88, 0.98); pup.facing = dir;
      pup.x = pup.px = pup.tx = x; pup.y = RR.WALK - 10 + C().float(-6, 6); pup.setState('walk', { dir: 1 });
      walkers.push({ pup, m, dir, spd: C().float(62, 92), line: C().pick(B.lines.concat(D.roadLines)), greeted: false, pause: 0 });
    }
    function makeCart(at) {            // at: só o QA, para pôr a carroça num ponto conhecido
      // a carroça aparece à frente de quem anda (indo ou vindo): uma que surgisse atrás nunca seria alcançada a 52 passos por segundo
      const vw = viewW(), dir = C().float(0, 1) < 0.5 ? 1 : -1, x = at != null ? at : clamp(cam.x + hero.facing * (vw / 2 + 420), GATE + 900, LEN - GATE - 900);
      if (at == null && Math.abs(x - hero.x) < vw / 2 + 200) return;
      const cityCol = D.cities[C().pick(D.cityOrder)].palette.accent, pup = driver;
      pup.look.plume = cityCol; pup.look.hair = C().pick(D.looks.hair); pup.facing = dir; pup.y = RR.WALK + 6; pup.setState('walk', { dir: 1 });
      carts.push({ x, dir, spd: 52, col: cityCol, pup, y: RR.WALK - 2, greeted: false, line: C().pick(['Mercadoria para a feira. Abra caminho, por favor!', 'Esse boi anda no tempo dele.', 'Viu bandidos por aí? Pago bem por uma escolta... um dia.']) });
    }
    // fileira da frente logo abaixo da estrada (512–520 de 540): mais baixo que isso o bicho saía cortado pela borda da tela
    function makeAnimal() {
      const vw = viewW(), x = cam.x + (C().float(0, 1) < 0.7 ? hero.facing : -hero.facing) * C().float(vw * 0.55, vw * 0.95);
      if (x < GATE + 900 || x > LEN - GATE - 900) return;
      const B = D.biomes[Game.biomeAt(L, x)], back = C().float(0, 1) < 0.6, kind = B.animal;
      animals.push({ kind, x, y: back ? RR.BASE + 22 + C().float(0, 10) : RR.ROAD_B + 4 + C().float(0, 8), facing: C().float(0, 1) < 0.5 ? 1 : -1, t: C().float(0, 9), run: 0, s: kind === 'cervo' || kind === 'cabra' ? 0.95 : 1.1, nibble: C().float(1, 4) });
    }
    // gente comum dos encontros (mercador, herbalista, ferido...) usa um corpo do elenco já pintado: povo da terra, se houver
    function castBody(i) {
      const e = Game.encList(state, 'road')[i], B = D.biomes[e.b] || D.biomes.campos, pool = cast.filter(m => B.people.includes(m.origin)), list = pool.length ? pool : cast;
      const m = list[(AoB.hashStr(e.t + '|' + i + '|' + trip.seed) >>> 0) % list.length]; return { origin: m.origin, look: m.pup.look, equip: m.pup.equip };
    }
    // luta de encontro: volta para o mesmo ponto da estrada (a revanche não repete a emboscada)
    function fight(def) {
      const at = hero.x; Run.save();
      const go = (f, first) => AoB.Engine.go('combat', { state, foe: first ? f : Object.assign({}, f, { ambushed: false, charged: false }), slot: Run.slot, assist: !!AoB.Settings.get('assist'),
        ret: what => { if (what === 'rematch') go(f, false); else AoB.Engine.go('road', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }); } }, { cx: 0.5, cy: 0.55 });
      go(def, true);
    }
    // ---------- caçador de recompensa (src/game/regionverbs.js): um por estrela no mural, por viagem ----------
    // Salta da beira da estrada à frente do herói depois de um trecho andado, grita o cartaz e corre: a luta é obrigatória e o
    // primeiro golpe é dele. Vencer tira uma estrela; perder custa 20% do ouro e limpa o nome. trip.hunt conta os desta viagem.
    const HUNT_SPD = 330;
    function spawnHunter() {
      const dir = hero.facing || 1, x = clamp(hero.x + dir * (viewW() / 2 + 160), EDGE + 300, maxX() - 300);
      if (Math.abs(x - hero.x) < 420) return;                      // encostado na ponta da estrada: espera o herói andar
      const def = Game.hunterFoe(state, trip.hunt || 0);
      const pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: def.offhand }), facing: -dir, scale: def.look.scale || 1 });
      pup.driven = true; pup.x = pup.px = pup.tx = x; pup.y = RR.NPC_Y + 6; hunter = { pup, def, t: 0, locked: false };
      AoB.Audio.play('whistle', { vol: 0.45 }); AoB.Audio.play('telegraph', { vol: 0.5, delay: 0.3 });
      showSay(pup, def.name, def.line); if (AoB.Tips) AoB.Tips.first('road_hunter');
    }
    function stepHunter(dt) {
      const p = hunter.pup, dx = hero.x - p.x; p.update(dt); hunter.t += dt;
      if (hunter.locked) return;
      if (ride && ride.cover()) { if (p.state === 'walk') p.setState('idle'); return; }     // no ar ou no breu: perde você de vista
      if (Math.abs(dx) < 64) {                                     // alcançou: a luta começa com o golpe dele
        hunter.locked = true; stop(p.x); trip.hunt = (trip.hunt || 0) + 1; huntWalk = 0;
        g.setTimeout(() => { if (AoB.Engine.sceneId === 'road' && hunter) fight(Object.assign({}, hunter.def, { charged: true })); }, 450);
        return;
      }
      p.facing = Math.sign(dx); p.x += Math.sign(dx) * HUNT_SPD * dt; p.tx = p.x; if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.t += dt * (HUNT_SPD / WALK_SPD - 1);
    }
    function rebuildAll() { all = guards.map(n => n.pup).concat(walkers.map(n => n.pup), carts.map(n => n.pup), [hero]); }

    // ---------- HUD ----------
    function buildHud() {
      const root = el('div', { class: 'pz' });
      hud.name = el('span', null, state.hero.name); hud.lvl = el('small'); hud.xp = UI.bar('xp'); hud.xp.classList.add('bar--sm'); hud.gold = el('span', { class: 'pz-gold' });
      const sheetBtn = UI.btn('Ficha', { variant: 'ghost', cls: 'btn--sm', icon: 'crown', key: 'sheet', onClick: () => openSheet() });
      const bagBtn = UI.btn('Bolsa', { variant: 'ghost', cls: 'btn--sm', icon: 'bag', key: 'item', onClick: () => openSheet('gear') });
      hud.vit = AoB.Panels.vitalsHud();       // vida que fica entre lutas + fadiga (src/ui/rest.js)
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.3rem' } }, bagBtn, sheetBtn))));
      hud.zone = el('span'); hud.route = el('small');
      hud.place = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, hud.zone, hud.route), el('div', { class: 'pz-clockrow' }, hud.clock = el('div', { class: 'pz-clock' }), AoB.Panels.mapButton('road')));   // o botão do mapa na linha do relógio (src/ui/worldmap.js)
      root.append(hud.place);
      hud.quests = el('div', { class: 'plate rd-quests', 'aria-live': 'polite' }); hud.quests.hidden = true; root.append(hud.quests);
      hud.map = el('nav', { class: 'pz-map rd-map', 'aria-label': 'Caminho da viagem' });
      hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(hud.track); root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' }); root.append(hud.prompt);
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      buildPins(); refreshHud(true); refreshQuests();
    }
    // a linha do mapa é o caminho inteiro: cada terra com a sua cor (misturadas nas divisas), os dois portões e os marcos de légua
    function buildPins() {
      const tr = hud.track; if (!tr) return; tr.innerHTML = '';
      // sem destino a linha vai do portão de saída até a placa do meio; escolhido o caminho, é a estrada inteira
      const T = TRK(), pc = x => (x / T * 100).toFixed(2) + '%', B = id => D.biomes[id].accent, Z = L.zones, bl = Game.ROAD.BLEND;
      tr.style.background = trip.to ? `linear-gradient(90deg, ${B(Z[0].biome)} 0%, ${B(Z[0].biome)} ${pc(Z[0].x1 - bl)}, ${B(Z[1].biome)} ${pc(Z[1].x0 + bl)}, ${B(Z[1].biome)} ${pc(Z[1].x1 - bl)}, ${B(Z[2].biome)} ${pc(Z[2].x0 + bl)}, ${B(Z[2].biome)} 100%)`
        : `linear-gradient(90deg, ${B(Z[0].biome)} 0%, ${B(Z[0].biome)} ${pc(Z[0].x1 - bl)}, ${B(Z[1].biome)} ${pc(Z[1].x0 + bl)}, ${B(Z[1].biome)} 100%)`;
      const pin = (x, icon, tip, onclick, cls = '') => { const b = el('button', { type: 'button', class: 'pz-map__pin ' + cls, style: { left: pc(x) }, 'aria-label': 'Ir até: ' + tip, 'data-tip': tip, onclick }); b.innerHTML = AoB.Icons.svg(icon, 16); tr.append(b); return b; };
      pin(GATE, 'gate', D.cities[trip.from].name + ' (voltar)', () => walkTo(GATE + 120, { gate: 'from' }));
      if (trip.to) { pin(LEN - GATE, 'flag', D.cities[trip.to].name, () => walkTo(LEN - GATE - 120, { gate: 'to' }), 'pz-map__pin--hero'); pin(CROSS, 'map', 'Placa da encruzilhada (trocar de rumo)', () => walkTo(CROSS - 60, { cross: true }), 'rd-pin'); }
      else pin(CROSS, 'map', 'Placa da encruzilhada: escolher o caminho', () => walkTo(CROSS - 60, { cross: true }), 'pz-map__pin--hero');
      for (const m of road.marks) tr.append(el('span', { class: 'pz-map__dot rd-mark', style: { left: pc(m.x) }, title: `${m.n} légua${m.n > 1 ? 's' : ''}${m.at === 'cross' ? ' até a placa' : ''}`, 'aria-hidden': 'true' }));
      if (enc) for (const q of enc.pins()) if (q.x < T) pin(q.x, q.icon, q.tip, () => walkTo(q.x, { enc: true }), 'rd-pin ' + q.cls);
      // covis (src/game/cave.js): o vazio da semana aparece apagado
      for (const cv of road.caves) { const Cd = D.caves[cv.id], shut = Game.caveUnlocked && !Game.caveUnlocked(state, cv.id), open = !shut && Game.caveOpen(state, cv.id);
        pin(cv.x, shut ? 'lock' : Cd.icon, `${Cd.name}${shut ? ' (trancado)' : open ? '' : ' (vazio esta semana)'}`, () => walkTo(cv.x + 60, { cave: cv }), 'rd-pin rd-pin--cave' + (open ? '' : ' is-done')); }
      // subregiões (src/game/regions.js): a cor e o ícone de cada uma; a que o herói já conhece diz a regra no balão
      for (const rg of road.regions) { const Rd = D.regions[rg.id], rs = (state.world.regions || {})[rg.id];
        pin(rg.x + 40, Rd.icon, rs && rs.seen ? `${Rd.name} — ${Rd.rule.name}` : Rd.name, () => walkTo(rg.x + 40, { region: rg }), 'rd-pin rd-pin--region').style.setProperty('--pin', Rd.color); }
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); tr.append(hud.me);
    }
    // rastreador de pedidos (canto, abaixo do relógio): ícone, nome do pedido e o que falta
    let questSig = '';
    function refreshQuests() {
      if (!hud.quests || !enc) return; const list = enc.tracker().concat(AoB.CQ ? AoB.CQ.tracker(state, 'road') : []), a = Game.encAlly(state), om = state.hero.omen;   // + pedidos das cidades (src/ui/cityquests.js)
      const sig = JSON.stringify(list) + (a ? a.n : '') + (om ? om.id + om.n : ''); if (sig === questSig) return; questSig = sig;
      hud.quests.innerHTML = ''; hud.quests.hidden = !list.length && !om;
      for (const q of list) hud.quests.append(el('div', { class: 'rd-quest' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(q.icon, 16) }), el('div', null, el('b', null, q.name), el('small', null, q.text))));
      if (om && D.omens[om.id]) hud.quests.append(el('div', { class: 'rd-quest rd-quest--omen' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(D.omens[om.id].icon, 16) }), el('div', null, el('b', null, D.omens[om.id].name), el('small', null, `${om.n} luta${om.n > 1 ? 's' : ''} · ${D.omens[om.id].text}`))));
      if (list.length || om) hud.quests.classList.remove('is-pop'), void hud.quests.offsetWidth, hud.quests.classList.add('is-pop');
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world, z = Game.biomeAt(L, hero ? hero.x : trip.x);
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${wd.day}|${Math.floor(wd.time)}|${wd.weather}|${z}|${Math.round(Game.hpf(hr) * 100)}|${hr.fatigue}`;
      refreshQuests(); if (!force && sig === shown.sig) return; shown = { sig };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold'));
      hud.zone.textContent = D.biomes[z].name; hud.route.textContent = '';
      const t = wd.time, night = t >= 20 || t < 6, wIco = { rain: 'rain', cloud: 'cloud', wind: 'cloud' }[wd.weather];
      hud.clock.innerHTML = ''; hud.clock.append(UI.chip(night ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`));
      if (wIco) hud.clock.append(UI.chip(wIco, { rain: 'Chuva', cloud: 'Nublado', wind: 'Vento' }[wd.weather]));
      const end = trip.to ? LEN - GATE : CROSS, left = Math.max(0, (end - (hero ? hero.x : trip.x)) / LEN * Game.ROAD.HOURS);
      hud.clock.append(UI.chip(trip.to ? 'flag' : 'map', `${trip.to ? RR.short(trip.to) : 'Placa do meio'} · ${left < 0.15 ? 'chegando' : `${left < 1 ? '<1' : Math.round(left)} légua${left >= 1.5 ? 's' : ''}`}`));
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; const hd = P.sheet(tab); after(hd); }
    function after(hd) { if (!hd) return; const prev = hd.onClose; hd.onClose = () => { if (prev) prev(); if (AoB.Engine.sceneId !== 'road' || !hero) return; hero.equip = Object.assign(hero.equip, heroEquip()); hero.look = state.hero.look; refreshHud(true); }; }
    function walkTo(x, what) {
      if (UI.stack.length) return;
      // sem destino, um toque depois da placa leva até ela e abre a escolha (o caminho acaba ali)
      if (!trip.to && x > CROSS - 80) what = Object.assign({}, what, { cross: true });
      target = Object.assign({ x: clamp(x, EDGE, maxX()), run: Math.abs(x - hero.x) > 700 }, what || {}); AoB.Audio.play('ui_click', { vol: 0.5 });
    }
    function showSay(pup, name, text) { say.innerHTML = ''; say.append(el('b', null, name), el('span', null, text)); say._pup = pup; say._t = 4.4; say.classList.add('is-on'); say._h = say.offsetHeight; }   // altura lida uma vez (não a cada quadro)
    function stop(faceX) { target = null; hero.setState('idle'); if (faceX !== undefined) hero.facing = faceX >= hero.x ? 1 : -1; }
    function talk(n, name, line) { stop(n.x); n.facing = hero.x >= n.x ? 1 : -1; showSay(n, name, line); AoB.Audio.play('ui_open', { vol: 0.3 }); }

    async function arrive() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(LEN - GATE);
      // quem você escolta ficou para trás: esperar ou entrar sem ele (o pedido se perde)
      const left = enc ? enc.groups.filter(gr => gr.follow && gr.npc && Math.abs(gr.npc.pup.x - hero.x) > 1400) : [];
      if (left.length) {
        const ok = await UI.confirm({ title: `${left[0].npc.name} ficou para trás`, icon: 'flag', yes: 'Entrar sem esperar', no: 'Esperar', text: 'Quem segue você está longe, na estrada. Entrando agora, o pedido se perde.' });
        if (!ok || AoB.Engine.sceneId !== 'road') return;
        for (const gr of left) { Game.encDecline(state, 'road', gr.i); if (gr.e.t === 'ferido' && state.world.road) delete state.world.road.ally; }
      }
      const due = Game.encDue(state);
      if (due.length) { await payDue(); if (AoB.Engine.sceneId !== 'road') return; }
      // a cidade nova é montada com a tela fechada (transição do motor), e a viagem só conta depois que a troca foi aceita
      AoB.Audio.play('door_open', { vol: 0.5 });
      const gate = R.Plaza.PLACES.find(p => p.id === 'gate'), ok = AoB.Engine.go('plaza', { state, slot: Run.slot, arrive: true, at: gate.x + 170 }, { cx: 0.62, cy: 0.62 });
      Game.arriveRoad(state);
      const disc = Game.discover && Game.discover(state, 'city:' + state.world.city);      // primeira vez na cidade: avisa depois da faixa dela
      Run.save(); if (AoB.SideUI) AoB.SideUI.discovered(disc, 2500); await ok;
    }
    // "Pedidos cumpridos": cada pedido entregue no portão, com o que pagou (paga uma vez só: o pedido vira resolvido)
    function payDue() {
      const got = Game.encArrive(state); Run.save(); if (!got.length) return Promise.resolve();
      if (UI.bannerOff) UI.bannerOff();
      AoB.Audio.play('coin_big', { vol: 0.6 }); AoB.Audio.play('reveal_uncommon', { vol: 0.4, delay: 0.15 });
      const box = el('div', { class: 'stack' }), Q = D.quests, names = { coleta: 'A herbalista paga pelas ervas.', entrega: 'A guilda recebe a carta.', escolta: 'Chegou são e salvo.', cacada: 'A guarda paga a recompensa.', aliado: 'Despede-se no portão.' };
      got.forEach((g2, n) => {
        const p = g2.pay, bits = [];
        if (p.gold) bits.push(UI.chip('coin', '+' + AoB.fmt(p.gold), 'chip--gold')); if (p.xp) bits.push(UI.chip('star', `+${p.xp} XP`)); if (p.renown) bits.push(UI.chip('crown', `+${p.renown} renome`));
        for (const id of p.items) bits.push(UI.chip('bag', D.item(id).name)); for (const m in p.mats) bits.push(UI.chip('leaf', Game.matLabel(m, p.mats[m])));
        const row = el('div', { class: 'card row enc-paid', style: { animationDelay: (n * 90) + 'ms' } }, el('span', { class: 'lin-ico', html: AoB.Icons.svg(Q[g2.q].icon, 22) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, Q[g2.q].name), el('div', { class: 'item__meta' }, names[g2.q] || ''), el('div', { class: 'row', style: { gap: '.3rem', flexWrap: 'wrap', marginTop: '.3rem' } }, ...bits)));
        box.append(row);
      });
      const lv = got.some(g2 => g2.pay.levels && g2.pay.levels.length);
      if (lv) box.append(el('p', { class: 'prose' }, el('b', null, `Nível ${state.hero.level}! `), 'Pontos para distribuir na Ficha.'));
      return new Promise(res => { const hd = UI.open({ id: 'enc-due', title: 'Pedidos cumpridos', icon: 'check', width: '30rem', body: box, footer: [UI.btn('Entrar na cidade', { variant: 'primary', icon: 'gate', onClick: () => hd.close() })], onClose: () => res() }); if (lv) AoB.Audio.play('levelup', { vol: 0.7, delay: 0.3 }); });
    }
    async function goBack() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(GATE);
      const from = D.cities[trip.from];
      const ok = await UI.confirm({ title: `Voltar para ${from.name}?`, icon: 'gate', yes: 'Voltar', no: 'Seguir viagem', text: 'A viagem acaba aqui; o caminho já andado não volta o relógio.' });
      if (!ok || AoB.Engine.sceneId !== 'road' || AoB.Engine.busy) return;
      AoB.Audio.play('door_open', { vol: 0.45 });
      const gate = R.Plaza.PLACES.find(p => p.id === 'gate'), go = AoB.Engine.go('plaza', { state, slot: Run.slot, arrive: true, at: gate.x + 170 }, { cx: 0.38, cy: 0.62 });
      Game.abandonRoad(state); Run.save(); await go;
    }
    // boca de um covil: o que tem lá dentro, a regra do lugar e quanto já foi feito na semana; entrar não gasta hora
    async function enterCave(cv) {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(cv.x);
      // trancado: a missão da taverna abre (src/scenes/unlock.js mostra o motivo ou, na etapa da porta, abre)
      if (Game.caveUnlocked && !Game.caveUnlocked(state, cv.id)) { if (enc && enc.un) await enc.un.door(cv); return; }
      const Cd = D.caves[cv.id], RL = D.caveRules[Cd.rule], cs = Game.cavePeek(state, cv.id);
      if (!Game.caveOpen(state, cv.id)) { showSay(hero, state.hero.name, `${Cd.name}: vazio esta semana. Enche de novo no dia ${Game.nextWeekDay(state.world.day)}.`); return; }
      AoB.Audio.play('cave_drip', { vol: 0.35, rate: 0.9 });
      const prog = cs.room >= Game.CAVE.ROOMS ? ' O chefe já caiu esta semana: falta abrir o baú.' : cs.room ? ` Você já limpou ${cs.room} de 3 salas esta semana.` : '';
      const ok = await UI.confirm({ title: Cd.name, icon: Cd.icon, yes: 'Entrar', no: 'Seguir viagem',
        text: `${Cd.text} Três salas, um chefe e um baú; a vida não volta entre as salas.${prog} ${RL.name}: ${RL.text}` });
      if (!ok || AoB.Engine.sceneId !== 'road' || AoB.Engine.busy) return;
      trip.x = hero.x; Run.save(); AoB.Audio.play('step_stone', { vol: 0.5 });
      AoB.Engine.go('cave', { state, slot: Run.slot, id: cv.id }, { cx: 0.5, cy: 0.62 });
    }
    // entrada de uma subregião: o nome, a regra do lugar e o nível que ele pede; entrar não gasta hora (andar lá dentro gasta)
    async function enterRegion(rg) {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(rg.x + 40);
      const Rd = D.regions[rg.id], rs = (state.world.regions || {})[rg.id], low = state.hero.level < Rd.lv;
      AoB.Audio.play('ui_open', { vol: 0.4 });
      const ok = await UI.confirm({ title: Rd.name, icon: Rd.icon, yes: 'Entrar', no: 'Seguir viagem', theme: AoB.RegionUI && AoB.RegionUI.themeOf ? AoB.RegionUI.themeOf(rg.id) : undefined,
        text: `${rs && rs.seen ? '' : Rd.sign + ' '}${Rd.rule.name}: ${Rd.rule.text}${low ? ` (Lugar de nível ${Rd.lv}; você é nível ${state.hero.level}.)` : ''}` });
      if (!ok || AoB.Engine.sceneId !== 'road' || AoB.Engine.busy) return;
      trip.x = hero.x; Run.save(); AoB.Audio.play('step_stone', { vol: 0.5 });
      AoB.Engine.go('region', { state, slot: Run.slot, id: rg.id }, { cx: 0.5, cy: 0.62 });
    }
    // ---------- a placa do meio ----------
    // Os braços da placa: as outras cidades (menos a de onde se veio) e a trilha da floresta. Escolher uma cidade desenha e planeja
    // a segunda metade (a cena é montada de novo, com a tela fechada); a floresta leva à trilha (1 hora) e a volta é por esta placa.
    function openCross() {
      if (UI.stack.length || AoB.Engine.busy) return;
      stop(CROSS); crossAsk = true;
      const box = el('div', { class: 'stack' }), hr = state.hero;
      box.append(el('p', { class: 'prose' }, trip.to ? `Seu rumo é ${D.cities[trip.to].name}. Dá para trocar aqui: os encontros que ainda não começaram ficam para trás.` : 'Toda estrada passa por aqui. Escolha o caminho.',
        el('span', { class: 'muted' }, ` ${D.cities[trip.from].name} fica para trás: o portão de saída continua lá, se quiser voltar.`)));
      const hd = UI.open({ id: 'cross', title: 'Encruzilhada da Terra do Meio', icon: 'map', width: '36rem', body: box, theme: 'map' });
      for (const id of Game.roadChoices(state)) {
        if (id === 'forest') {
          const f = hr.mats.seiva || 0, lin = hr.lineage ? '' : ` ${Game.matLabel('seiva', 6)} e nível ${Game.RITE_LEVEL} para enfrentar o Corrompido (você tem ${f}).`;
          box.append(el('div', { class: 'card row', style: { borderLeft: '6px solid #6dbb5a' } }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, 'Floresta Ancestral ', UI.chip('tree', 'trilha · 1 hora')),
            el('div', { class: 'item__meta' }, 'Árvores com Seiva, caçadores de dia, vultos à noite, o Espírito da Floresta e, no fundo, o Coração Corrompido.' + lin)),
            UI.btn('Entrar na trilha', { variant: 'primary', cls: 'btn--sm', icon: 'tree', onClick: () => { hd.close(); toForest(); } })));
          continue;
        }
        const c = D.cities[id], cur = id === trip.to, seen = state.world.visited.includes(id);
        box.append(el('div', { class: `card row${cur ? ' is-selected' : ''}`, style: { borderLeft: `6px solid ${c.palette.accent}` } }, el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, c.name, ' ', UI.chip(D.origins[c.origin].icon, D.origins[c.origin].name)),
          el('div', { class: 'item__meta' }, el('b', null, `${D.biomes[D.cityBiome[id]].name} · 3 léguas${seen ? '' : ' · nunca visitada'}`)), el('div', { class: 'item__meta' }, c.blurb)),
          cur ? UI.chip('flag', 'Seu rumo') : UI.btn('Seguir', { variant: trip.to ? 'ghost' : 'primary', cls: 'btn--sm', icon: 'advance', onClick: () => { hd.close(); chooseCity(id); } })));
      }
      AoB.Audio.play('ui_open', { vol: 0.35 });
    }
    function chooseCity(id) {
      if (AoB.Engine.busy || AoB.Engine.sceneId !== 'road') return;
      trip.x = hero.x;
      if (!Game.chooseRoute(state, id)) return;
      Run.save(); AoB.Audio.play('step_dirt', { vol: 0.45 });
      // a cena é montada de novo com o destino (a segunda metade, o portão de chegada, os marcos) com a tela fechada
      AoB.Engine.go('road', { state, slot: Run.slot, at: hero.x, routed: true }, { cx: 0.55, cy: 0.62 });
    }
    async function toForest() {
      if (AoB.Engine.busy || AoB.Engine.sceneId !== 'road') return;
      trip.x = hero.x; AoB.Audio.play('step_grass', { vol: 0.45 });
      await AoB.Engine.fade(0.8, () => { Game.advanceTime(state, 1); Game.refreshWorld(state); });
      Run.save(); AoB.Engine.go('forest', { state, slot: Run.slot, arrive: true }, { instant: true });
    }
    function use(n) {
      if (!n) return;
      if ((n.kind === 'gate' || n.kind === 'cave' || n.kind === 'cross' || n.kind === 'region') && enc && enc.charging()) { AoB.Audio.play('ui_deny'); UI.toast('Não dá tempo: ele já vem para cima de você.', { icon: 'sword' }); return; }
      if (n.kind === 'gate') { if (n.id === 'to') arrive(); else goBack(); }
      else if (n.kind === 'cross') openCross();
      else if (n.kind === 'cave') enterCave(n.cv);
      else if (n.kind === 'region') enterRegion(n.rg);
      else if (n.kind === 'guard') talk(n.g.pup, n.g.def.name, n.g.home ? `Bem-vindo a ${D.cities[n.g.city].name}. O portão está aberto.` : n.g.def.lines[1] || n.g.def.lines[0]);
      else if (n.kind === 'walker') { n.n.pause = 3.5; n.n.pup.setState('idle'); talk(n.n.pup, 'Viajante', n.n.line); }
      else if (n.kind === 'cart') talk(n.n.pup, 'Caravaneiro', n.n.line);
      else if (n.kind === 'enc' && enc) { if (AoB.Tips) AoB.Tips.done('road_enc'); enc.use(n.n); }
      else if (n.kind === 'prowl' && prowl) prowl.use(n.n);
    }
    function openPause() {
      if (UI.stack.length) return; stop(); Run.save();
      const h2 = UI.open({ id: 'pause', title: 'Pausa', icon: 'pause', width: '24rem', cls: 'panel--small', body: el('div', { class: 'stack' },
        UI.btn('Continuar', { variant: 'primary', icon: 'advance', onClick: () => h2.close() }),
        UI.btn('Ficha do herói', { variant: 'ghost', icon: 'crown', onClick: () => { h2.close(); openSheet(); } }),
        UI.btn('Mapa do mundo', { variant: 'ghost', icon: 'map', onClick: () => { h2.close(); AoB.Panels.worldMap('road'); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open('estrada') }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // música e som de fundo da terra onde o herói está (de noite, a mesma música tensa para todas)
    function syncWorld() {
      const wd = state.world; road.setTime(wd.time, wd.weather);
      const z = Game.biomeAt(L, hero.x), want = isNight() ? 'road_night' : 'road_' + z;
      if (want !== music) { music = want; AoB.Music.play(want); }
      ambience(true);
    }
    let ambSig = '';
    function ambience(force) {
      const wd = state.world, night = isNight(), mix = Game.biomeMix(L, hero.x), amb = {};
      for (const m of mix) for (const id in D.biomes[m.id].amb) amb[id] = (amb[id] || 0) + D.biomes[m.id].amb[id] * m.w;
      if (night) { delete amb.amb_birds; amb.amb_crickets = wd.weather === 'rain' ? 0.12 : 0.34; }
      if (wd.weather === 'rain') { amb.amb_rain = 0.5; if (amb.amb_birds) amb.amb_birds *= 0.3; }
      if (wd.weather === 'wind') amb.amb_wind = Math.max(amb.amb_wind || 0, 0.42);
      for (const id in amb) amb[id] = Math.round(amb[id] * 16) / 16;
      const sig = JSON.stringify(amb); if (!force && sig === ambSig) return; ambSig = sig; AoB.Audio.ambience(amb);
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1);
      trip = state.world.road;
      if (!trip) { g.setTimeout(() => AoB.Engine.go('plaza', { state, slot: Run.slot }, { instant: true }), 0); return; }
      L = Game.roadLayout(trip.from, trip.to);
      road = new RR({ layout: L, seed: trip.seed, time: state.world.time, weather: state.world.weather });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = RR.WALK;
      hero.x = params.at != null ? params.at : trip.x; trip.x = hero.x; hero.px = hero.tx = hero.x;
      cam.x = cam.px = hero.x; zone = Game.biomeAt(L, hero.x); shownHour = Math.floor(state.world.time);
      makeGuards(); makeCast();
      if (Game.encEnsure) Game.encEnsure(state);
      // covis trancados (src/game/unlocks.js): o selo por cima de cada boca ainda fechada
      road.sealed = new Set(road.caves.filter(cv => Game.caveUnlocked && !Game.caveUnlocked(state, cv.id)).map(cv => cv.id));
      const encO = { state, place: 'road', hero, road, mounted: () => !!(ride && ride.on), cover: () => !!(ride && ride.cover()), G: { WALK: RR.WALK, NPC_Y: RR.NPC_Y, PROP: RR.ROAD_T + 4 }, say: showSay, stop, fight, save: () => Run.save(),
        refresh: () => { refreshHud(true); buildPins(); }, changed: () => { buildPins(); refreshQuests(); }, body: castBody, isNight, after, ram: p => !!(ride && ride.ram(p)) };
      enc = AoB.Enc && Game.encList ? AoB.Enc.make(encO) : null;
      // jornadas das cidades (src/scenes/journey.js): as paradas da vez entram junto com os encontros, no mesmo controlador
      // … e as missões que abrem os covis (src/scenes/unlock.js): a etapa da vez de cada uma
      if (enc && AoB.Journey && Game.journeyStops) enc = AoB.Journey.join(enc, AoB.Journey.make(encO), AoB.Unlock && Game.unlockStops ? AoB.Unlock.make(encO) : null);
      // criaturas da noite (src/scenes/prowl.js): aparecem andando pela estrada, cada uma acha o herói de um jeito
      prowl = AoB.Prowl ? AoB.Prowl.make({ state, hero, G: { NPC_Y: RR.NPC_Y }, fight, say: showSay, place: 'road', ram: p => !!(ride && ride.ram(p)), cover: () => !!(ride && ride.cover()) }) : null; prowlT = 2;
      // montaria (src/scenes/ride.js): montado ou apeado com o bicho seguindo; volta da luta e da caverna como estava
      ride = AoB.Ride && Game.mountOf ? AoB.Ride.make({ state, hero, place: 'road', y: RR.WALK, save: () => Run.save() }) : null;
      rebuildAll(); buildHud();
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      music = null; syncWorld();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'road') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); syncWorld(); });
      cleanups.push(offP, offW);
      // avisos de primeira vez: a estrada em si (só na saída da cidade) e a noite nela
      const goal = trip.to ? D.cities[trip.to].name : 'a placa do meio, na Terra do Meio, onde você escolhe o caminho';
      g.setTimeout(() => { if (AoB.Engine.sceneId !== 'road' || !AoB.Tips) return; if (params.arrive) AoB.Tips.first('road', { city: goal }); if (isNight()) AoB.Tips.first('road_night'); }, params.arrive ? 2600 : 1200);
      if (params.arrive || params.routed) g.setTimeout(() => { if (AoB.Engine.sceneId === 'road') { UI.banner(params.routed ? 'Encruzilhada' : D.biomes[zone].name, `${D.cities[trip.from].name} → ${trip.to ? D.cities[trip.to].name : 'Terra do Meio'}`, { kind: 'gold', ms: 1900 }); AoB.Audio.play('title_hit', { vol: 0.4, rate: 0.9 }); } }, 500);
      // voltou de uma subregião: expulso depois de perder lá dentro, ou com o relógio adiantado pelos cogumelos do vale
      if (params.from === 'region') g.setTimeout(() => { if (AoB.Engine.sceneId !== 'road') return; const Rd = D.regions[params.thrown] || null;
        if (Rd) { UI.banner('Jogado na estrada', `${Rd.name} não quer você lá dentro agora`, { kind: 'crimson', ms: 2200 }); showSay(hero, state.hero.name, 'Acordo na beira da estrada, dolorido. Lá dentro ninguém teve pena.'); }
        else if (params.warp) { UI.banner('O tempo correu', `Você saiu do vale ${Math.round(params.warp)} hora${Math.round(params.warp) > 1 ? 's' : ''} depois`, { kind: 'gold', ms: 2400 }); if (state.world.road) delete state.world.road.warp; } }, 500);
      crossAsk = !!params.routed || Math.abs(hero.x - CROSS) < 500;       // voltou da floresta ou acabou de escolher: a placa não abre sozinha de novo
      { const disc = Game.discover && Game.discover(state, 'biome:' + zone); if (disc && AoB.SideUI) AoB.SideUI.discovered(disc, params.arrive ? 2500 : 600); }   // a terra da saída também conta
      Run.save();
      // tp (só nos testes) cancela uma caminhada pedida antes: sem isso o herói teleportado voltava andando para o alvo velho
      if (AoB.qa) AoB.qaRoad = { x: () => hero && hero.x, ride: () => ride, tp: x => { hero.x = hero.px = hero.tx = clamp(x, EDGE, maxX()); trip.x = hero.x; cam.x = cam.px = hero.x; target = null; }, walk: x => { target = { x, run: true }; }, near: () => near && near.kind, use: () => use(near),
        cross: () => ({ open: !trip.to, max: maxX(), asked: crossAsk, arms: road.cross.arms.map(a => a.id) }), choose: id => chooseCity(id), forest: () => toForest(), cart: dx => { carts.length = 0; makeCart(hero.x + dx); rebuildAll(); },
        prowls: () => (prowl ? prowl.list().map(m => ({ kind: m.kind, x: Math.round(m.pup.x), mode: m.mode, sus: +m.sus.toFixed(2) })) : []), trip: () => trip,
        prowlAdd: (kind, dx) => { const at = hero.x + dx, b = Game.biomeAt(L, at); return prowl.add(kind, at, Game.prowlFoe(state, kind, 90 + prowl.list().length, b)).mode; },      // QA: uma criatura num ponto conhecido
        animal: (kind, dx, back) => { animals.push({ kind, x: hero.x + dx, y: back ? RR.BASE + 26 : RR.ROAD_B + 8, facing: -Math.sign(dx) || 1, t: 0, run: 0, s: kind === 'cervo' || kind === 'cabra' ? 0.95 : 1.1, nibble: 3 }); },      // QA: um bicho num ponto conhecido (foto dos bichos no jogo)
        counts: () => ({ walkers: walkers.length, carts: carts.length, animals: animals.length, guards: guards.length, chunks: road.chunks.size, biomes: Object.keys(road.bio) }), road: () => road, zone: () => zone, enc: () => enc, encNear: () => (near && near.kind === 'enc' ? near.n.kind + ':' + (near.n.j ? 'jornada' + near.n.gr.ch : near.n.gr.t) : null),
        unl: () => (enc && enc.un ? enc.un.groups.map(gr => ({ id: gr.id, kind: gr.kind, sub: gr.sub, x: gr.x, mode: gr.mode, sus: gr.sus != null ? +gr.sus.toFixed(2) : null, warn: gr.warn || 0, here: gr.here, fx: gr.foe ? Math.round(gr.foe.pup.x) : null, face: gr.foe ? gr.foe.pup.facing : 0, sleeper: !!gr.sleeper })) : []),
        door: id => { const cv = road.caves.find(c => c.id === id); return cv && enc && enc.un ? enc.un.door(cv) : null; }, sealed: () => [...(road.sealed || [])],
        unlNear: () => (near && near.kind === 'enc' && near.n.u ? near.n.kind + ':' + near.n.gr.id : null),
        jor: () => (enc && enc.jr ? enc.jr.groups.map(gr => ({ city: gr.city, ch: gr.ch, x: gr.x, mode: gr.mode, fx: gr.foe ? Math.round(gr.foe.pup.x) : null })) : []) };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none'); if (AoB.Tips) AoB.Tips.hide(true);
      if (enc) enc.exit(); enc = null; prowl = null; drawList = [];
      if (ride) ride.exit(); ride = null; AoB.Audio.bedsStop();
      road = null; hero = null; guards = []; walkers = []; animals = []; carts = []; all = []; cast = []; driver = null;
    };
    S.resize = function (W, H) { w = W; h = H; k = h / RR.H0; if (road) road.resize(w, h, AoB.Engine.dpr); };

    // toque/clique: num portão, guarda ou viajante, ir até lá e usar; no chão, só ir
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), wx = (e.clientX - r.left - w / 2) / k + cam.x, wy = (e.clientY - r.top) / k;
      const hit = p => Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6;
      for (const gd of guards) if (hit(gd.pup)) { walkTo(gd.pup.x - Math.sign(gd.pup.x - hero.x) * 60, { guard: gd }); return; }
      for (const n of walkers) if (hit(n.pup)) { walkTo(n.pup.x - Math.sign(n.pup.x - hero.x) * 60, { walker: n }); return; }
      const ex = enc && enc.hit(wx, wy); if (ex != null) { walkTo(ex - Math.sign(ex - hero.x) * 50, { enc: true }); return; }
      const G = road.placeAt(wx, wy); if (G && G.cave) { walkTo(G.x + 60, { cave: G.cave }); return; } if (G && G.rg) { walkTo(G.x + 40, { region: G.rg }); return; } if (G && G.id === 'cross') { walkTo(CROSS - 60, { cross: true }); return; } if (G) { walkTo(G.x + (G.id === 'to' ? -110 : 110), { gate: G.id }); return; }
      if (wy > RR.BASE - 10) walkTo(wx, null);
    }
    AoB.Engine.canvas && AoB.Engine.canvas.addEventListener('pointerdown', onPointer);
    cleanups.push(() => AoB.Engine.canvas.removeEventListener('pointerdown', onPointer));

    S.update = function (dt) {
      if (!hero) return;
      time += dt;
      const In = AoB.Input, ax = In.axis().x, run = In.down('run'), x0 = hero.x;
      // montado, o passo é o do bicho (trote; Correr galopa); a pé, andar e correr
      const pace = Game.jurSpeed(state.hero);      // o Passo Leve do Juramento vale só a pé (src/game/juramento.js)
      const riding = !!(ride && ride.on), spdOf = r => (riding ? ride.speed(r) : (r ? RUN_SPD : WALK_SPD) * pace);
      let vx = 0;
      if (Math.abs(ax) > 0.15) { target = null; vx = ax * spdOf(run); }
      else if (target) {
        const dx = target.x - hero.x, spd = spdOf(target.run || run);
        if (Math.abs(dx) <= spd * dt + 0.5) {
          hero.x = target.x; const t0 = target; target = null;
          if (t0.cave) use({ kind: 'cave', cv: t0.cave }); else if (t0.region) use({ kind: 'region', rg: t0.region }); else if (t0.cross) use({ kind: 'cross' }); else if (t0.gate) use({ kind: 'gate', id: t0.gate }); else if (t0.guard) use({ kind: 'guard', g: t0.guard }); else if (t0.walker && walkers.includes(t0.walker)) use({ kind: 'walker', n: t0.walker }); else if (t0.enc && enc) { const en = enc.near(); if (en) use({ kind: 'enc', n: en }); }
        } else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx && riding) { hero.x = clamp(hero.x + vx * dt, EDGE, maxX()); hero.tx = hero.x; }       // montado: o passo, o som e o boneco ficam com o ride.step
      else if (vx) {
        hero.x = clamp(hero.x + vx * dt, EDGE, maxX()); hero.tx = hero.x;
        const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
        if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);
        const z = Game.biomeAt(L, hero.x), snd = z === 'serra' || z === 'ermo' ? 'step_stone' : z === 'bosque' || z === 'campos' ? 'step_grass' : 'step_dirt';
        const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play(n % 4 ? 'step_dirt' : snd, { vol: Math.abs(vx) > WALK_SPD * pace ? 0.3 : 0.2, rate: 1 + C().float(-0.08, 0.08) }); }
      } else if (hero.state === 'walk') hero.setState('idle');
      if (ride) ride.step(dt, vx);
      // ouvidos da estrada: a pé, correr faz barulho; montado, depende do bicho (cavalo sempre, cervo nunca, os outros no galope)
      const loud = ride ? ride.noisy(vx, Math.abs(vx) > WALK_SPD + 1) : Math.abs(vx) > WALK_SPD * pace + 1;
      // sem destino, andar contra a placa abre a escolha (uma vez por chegada: afastar-se dela arma de novo)
      if (!trip.to && vx > 0 && hero.x >= maxX() - 1 && !crossAsk && !UI.stack.length) openCross();
      // o relógio anda com os passos (a regra decide quanto); salva a cada ~8 s de caminhada
      const moved = hero.x - x0;
      if (moved) {
        const rolled = Game.roadWalk(state, moved, ride ? ride.hours() : 1); trip.x = hero.x; saveT += dt;
        if (rolled) { refreshHud(true); syncWorld(); }
        if (saveT > 8) { saveT = 0; Run.save(); }
      }
      if (!hunter && (state.hero.bounty || 0) > (trip.hunt || 0) && moved && !UI.stack.length && !AoB.Engine.busy && !(enc && enc.charging())) { huntWalk += Math.abs(moved); if (huntWalk > huntNeed) spawnHunter(); }
      if (hunter) stepHunter(dt);
      const hr = Math.floor(state.world.time); if (hr !== shownHour) { shownHour = hr; syncWorld(); refreshHud(true); if (isNight() && AoB.Tips) AoB.Tips.first('road_night'); }
      road.setTime(state.world.time, state.world.weather);
      // mudou de terra: faixa com o nome (uma vez por divisa; ida e volta com folga para não piscar)
      const z = Game.biomeAt(L, hero.x); zoneT -= dt;
      if (z !== zone && zoneT <= 0) { zone = z; zoneT = 6; const B = D.biomes[z]; if (!UI.stack.length) UI.banner(B.name, B.lines[0], { kind: 'gold', ms: 2200 }); AoB.Audio.play('title_hit', { vol: 0.3, rate: 1.1 }); refreshHud(true); syncWorld();
        // primeira vez nesta terra: experiência de descoberta, avisada quando a faixa sai (uma faixa por vez)
        const disc = Game.discover && Game.discover(state, 'biome:' + z); if (disc) { Run.save(); AoB.SideUI.discovered(disc, 2300); } }
      ambience(false);

      // quem passa
      const vw = viewW(), far = vw / 2 + 900;
      if ((spawnT.walker -= dt) <= 0) { spawnT.walker = C().float(7, 15); if (walkers.length < 3) { makeWalker(); rebuildAll(); } }
      if ((spawnT.cart -= dt) <= 0) { spawnT.cart = C().float(35, 70); if (!carts.length) { makeCart(); rebuildAll(); } }
      if ((spawnT.animal -= dt) <= 0) { spawnT.animal = C().float(6, 14); if (animals.length < 3 && C().float(0, 1) < 0.75) makeAnimal(); }
      for (const n of walkers) {
        n.pup.update(dt);
        if (n.pause > 0) { n.pause -= dt; n.pup.facing = hero.x >= n.pup.x ? 1 : -1; if (n.pause <= 0) { n.pup.facing = n.dir; n.pup.setState('walk', { dir: 1 }); } continue; }
        n.pup.x += n.dir * n.spd * dt; n.pup.tx = n.pup.x;
        const d = Math.abs(hero.x - n.pup.x);
        if (d < 150 && !n.greeted && !UI.stack.length) { n.greeted = true; showSay(n.pup, 'Viajante', n.line); }
      }
      for (const c of carts) {
        c.x += c.dir * c.spd * dt; c.pup.x = c.pup.tx = c.x + c.dir * 230; c.pup.update(dt);
        if (Math.abs(hero.x - c.x) < 220 && !c.greeted && !UI.stack.length) { c.greeted = true; showSay(c.pup, 'Caravaneiro', c.line); }
      }
      for (const a of animals) {
        a.t += dt; const d = Math.abs(hero.x - a.x), fleeR = loud ? 300 : vx ? 170 : 90;
        if (d < fleeR && a.run <= 0) { a.run = C().float(2.2, 3.4); a.facing = a.x >= hero.x ? 1 : -1; }
        if (a.run > 0) { a.run -= dt; a.x += a.facing * (a.kind === 'lagarto' ? 260 : 330) * dt; }
        else if ((a.nibble -= dt) <= 0) { a.nibble = C().float(2, 6); if (C().float(0, 1) < 0.3) a.facing = -a.facing; }
      }
      for (const gd of guards) {
        gd.pup.update(dt); const dx = hero.x - gd.pup.x;
        if (gd.wait > 0) { gd.wait -= dt; if (Math.abs(dx) < 260) gd.pup.facing = Math.sign(dx) || gd.pup.facing; if (gd.wait <= 0) { gd.goal = gd.goal === gd.a ? gd.b : gd.a; gd.pup.setState('walk', { dir: 1 }); } }
        else { const s = Math.sign(gd.goal - gd.pup.x); gd.pup.facing = s || gd.pup.facing; gd.pup.x += s * 55 * dt; gd.pup.tx = gd.pup.x; if (Math.abs(gd.goal - gd.pup.x) < 4) { gd.wait = C().float(2, 4); gd.pup.setState('idle'); } }
        if (Math.abs(dx) < 170 && !gd.greeted && !UI.stack.length) { gd.greeted = true; showSay(gd.pup, gd.def.name, gd.home ? `${D.cities[gd.city].name} logo ali. Bem-vindo.` : gd.def.lines[0]); }
        if (Math.abs(dx) > 900) gd.greeted = false;
      }
      // quem ficou longe some (e o lugar fica livre para outro)
      const nW = walkers.length, nC = carts.length;
      walkers = walkers.filter(n => { const keep = Math.abs(n.pup.x - cam.x) < far + 400; if (!keep) n.m.busy = false; return keep; }); carts = carts.filter(c => Math.abs(c.x - cam.x) < far + 900); animals = animals.filter(a => Math.abs(a.x - cam.x) < far);
      if (walkers.length !== nW || carts.length !== nC) rebuildAll();
      lights.length = 0; if (isNight() || state.world.weather === 'rain') for (const c of carts) lights.push({ x: c.x + c.dir * 80, y: RR.WALK - 120, r: 170, a: 0.8 });
      if (enc) { enc.update(dt, vx, loud); enc.lights(lights); }
      if (prowl) {
        // de noite, uma criatura por trecho: nasce à frente, fora da tela, na terra de onde ela é (a regra decide quando e onde)
        if ((prowlT -= dt) <= 0) {
          prowlT = 1.5; const dir = vx ? Math.sign(vx) : hero.facing;
          if (Game.prowlDue(state, hero.x)) {
            const at = Game.prowlSpot(state, hero.x, dir, vw / 2 + C().float(700, 1100)), b = at != null ? Game.biomeAt(L, at) : null, kind = b ? Game.prowlKind(b) : null;
            if (kind) { const n = Game.prowlMark(state, hero.x); prowl.add(kind, at, Game.prowlFoe(state, kind, n, b)); }
          }
        }
        prowl.update(dt, vx, loud); prowl.cull(cam.x, far + 1500);
      }
      // faro do lobo: 4 vezes por segundo, o que espera escondido à frente (o ride marca e rosna; sem lobo, não faz nada)
      if (ride && ride.on && (scentT -= dt) <= 0) {
        scentT = 0.25; const hid = enc && enc.hidden ? enc.hidden() : [];
        ride.scent(prowl ? hid.concat(prowl.hidden()) : hid);
      }

      // o que dá para usar agora (o mais perto ganha)
      near = null; let best = 1e9;
      for (const gd of guards) { const d = Math.abs(hero.x - gd.pup.x); if (d < 90 && d < best) { best = d; near = { kind: 'guard', g: gd }; } }
      for (const n of walkers) { const d = Math.abs(hero.x - n.pup.x); if (d < 80 && d < best) { best = d; near = { kind: 'walker', n }; } }
      for (const c of carts) { const d = Math.abs(hero.x - c.pup.x); if (d < 90 && d < best) { best = d; near = { kind: 'cart', n: c }; } }
      if (enc) { const en = enc.near(); if (en) near = { kind: 'enc', n: en }; }       // um encontro ganha de quem só está passando
      if (prowl) { const pn = prowl.near(); if (pn) near = { kind: 'prowl', n: pn }; }
      if (near && near.kind === 'enc' && near.n.kind !== 'ambush' && AoB.Tips && !UI.stack.length) AoB.Tips.first('road_enc');
      for (const cv of road.caves) if (Math.abs(hero.x - (cv.x + 40)) < 150) { near = { kind: 'cave', cv }; if (AoB.Tips && !UI.stack.length) { const sh = road.sealed && road.sealed.has(cv.id); AoB.Tips.first(sh ? 'unlock_sealed' : 'road_cave', sh ? { city: D.cities[D.unlocks[cv.id].city].name } : null); } }
      for (const rg of road.regions) if (Math.abs(hero.x - (rg.x + 40)) < 140) { near = { kind: 'region', rg }; if (AoB.Tips && !UI.stack.length) AoB.Tips.first('road_region'); }
      // pisou na Terra do Meio pela primeira vez: a hora de mostrar que existe um mapa com ela no centro
      if (hero.x > LEN * 0.36 && hero.x < LEN * 0.64 && AoB.Tips && !UI.stack.length) AoB.Tips.first('mapkey');
      if (Math.abs(hero.x - (CROSS - 60)) < 180) { near = { kind: 'cross' }; } else if (hero.x < CROSS - 500) crossAsk = false;      // a placa ganha de quem passa
      for (const G of road.gates) if (Math.abs(hero.x - (G.x + (G.id === 'to' ? -90 : 90))) < 170) near = { kind: 'gate', id: G.id };   // o portão ganha de quem estiver perto
      if (ride && ride.aloft()) near = null;      // voando, nada do chão está ao alcance (nem o botão de conversar)
      if ((In.pressed('interact') || In.pressed('confirm')) && near) use(near);
      if (In.pressed('mount') && ride && !UI.stack.length) ride.toggle();
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('map') && AoB.Panels.worldMap) AoB.Panels.worldMap('road');
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      cam.px = cam.x;
      let tx = hero.x + hero.facing * (vx ? (Math.abs(vx) > 420 ? 200 : 110) : 40);      // no galope a câmera olha mais à frente
      tx = clamp(tx, -700 + vw / 2, LEN + 700 - vw / 2);       // nas pontas a câmera mostra o muro da cidade (nunca o vazio além dele)
      cam.x += (tx - cam.x) * (1 - Math.exp(-CAM_EASE * dt));
      road.update(dt, cam.x);
      if (say && say._t > 0) { say._t -= dt; if (say._t <= 0) say.classList.remove('is-on'); }
      if (!(Math.floor(time * 4) % 2)) refreshHud(false);
    };

    S.draw = function (c, alpha) {
      if (!road || !hero) return;
      const cx = cam.px + (cam.x - cam.px) * alpha;
      road.drawBack(c, cx);
      c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k);
      const vl = cx - w / k / 2 - 260, vr = cx + w / k / 2 + 260;
      // bichos da beira de trás antes de todo mundo; carroças e gente em ordem de profundidade; bichos da beira da frente por último
      for (const a of animals) if (a.y < RR.WALK - 20 && a.x > vl && a.x < vr) RR.drawAnimal(c, a.kind, a.x, a.y, a.s, a.facing, a.t, a.run > 0);
      if (enc) enc.drawBack(c, vl, vr);
      if (prowl) prowl.drawBack(c, vl, vr);
      const lamp = isNight() || state.world.weather === 'rain';
      for (const cr of carts) if (cr.x > vl - 200 && cr.x < vr + 200) RR.drawCart(c, cr.x, cr.y, time, cr.dir, cr.col, true, lamp);
      drawList.length = 0; for (const p of all) drawList.push(p); if (enc) enc.pups(cx, drawList); if (prowl) prowl.pups(drawList); if (ride) ride.pups(drawList); if (hunter) drawList.push(hunter.pup);
      drawList.sort((a, b) => a.y - b.y);
      for (const p of drawList) { if (p.x < vl || p.x > vr) continue; p.draw(c, alpha); }
      if (enc) enc.drawFront(c, vl, vr);
      if (prowl) prowl.drawFront(c, vl, vr);
      if (ride) ride.drawFront(c);
      for (const a of animals) if (a.y >= RR.WALK - 20 && a.x > vl && a.x < vr) RR.drawAnimal(c, a.kind, a.x, a.y, a.s, a.facing, a.t, a.run > 0);
      c.restore();
      road.drawFront(c, cx, hero, lights);
      placeDom(cx);
    };
    let lastPrompt = '';
    // o que a boca do covil oferece: trancado (Olhar, ou o verbo da porta na última etapa da missão), aberto (Entrar), vazio (Olhar)
    const caveLab = id => { if (Game.caveUnlocked && !Game.caveUnlocked(state, id)) { const S = Game.unlockStep(state, id); return S && S.kind === 'door' ? S.verb : 'Olhar'; } return Game.caveOpen(state, id) ? 'Entrar' : 'Olhar'; };
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k], ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length) {
        const E2 = near.kind === 'enc' || near.kind === 'prowl' ? near.n : null;
        const lab = E2 ? E2.lab : near.kind === 'cross' ? (trip.to ? 'Trocar de rumo' : 'Escolher o caminho') : near.kind === 'gate' ? (near.id === 'to' ? 'Entrar' : 'Voltar') : near.kind === 'cave' ? caveLab(near.cv.id) : near.kind === 'region' ? 'Entrar' : 'Conversar';
        const name = E2 ? E2.name : near.kind === 'cross' ? 'Encruzilhada' : near.kind === 'gate' ? D.cities[near.id === 'to' ? trip.to : trip.from].name : near.kind === 'cave' ? D.caves[near.cv.id].name : near.kind === 'region' ? D.regions[near.rg.id].name : near.kind === 'guard' ? near.g.def.name : near.kind === 'cart' ? 'Caravaneiro' : 'Viajante';
        const key = near.kind + lab + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, lab), el('span', null, name)); }
        const pup = E2 ? E2.pup || null : near.kind === 'guard' ? near.g.pup : near.kind === 'walker' || near.kind === 'cart' ? near.n.pup : null;
        const ax = pup ? pup.x : E2 ? E2.ax : near.kind === 'cross' ? CROSS - 60 : near.kind === 'cave' ? near.cv.x : near.kind === 'region' ? near.rg.x + 20 : near.id === 'to' ? LEN - GATE : GATE, ay = pup ? pup.y - pup.height - 16 : E2 ? E2.ay : near.kind === 'cross' ? RR.BASE - 250 : near.kind === 'cave' ? RR.BASE - 140 : near.kind === 'region' ? RR.BASE - 190 : RR.BASE - 220;
        const [sx, sy0] = toS(ax, ay), sy = sy0 - (pup && say && say._t > 0 && say._pup === pup ? (say._h || 0) + 8 : 0);   // a fala da mesma pessoa fica embaixo do aviso
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.remove('is-ready'); }
      if (say && say._t > 0 && say._pup) {
        const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22);
        if (sx < -40 || sx > w + 40) { say._t = 0; say.classList.remove('is-on'); }      // quem falou ficou para trás: a fala não fica presa na borda
        else say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`;
      }
      const pct = (Math.min(1, hero.x / TRK()) * 100).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
