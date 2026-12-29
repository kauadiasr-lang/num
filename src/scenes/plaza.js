/* Praça — a cidade é um lugar, não um menu. O herói anda pela rua (teclas, joystick ou um toque no destino), cada construção tem o
 * seu morador na porta e "Usar" abre o painel daquele lugar. A regra fica toda em Game.* e nos painéis; aqui só se anda, se olha
 * e se escolhe onde entrar. Moradores vivem sozinhos (o ferreiro martela, o mestre treina, os passantes vão e vêm). */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, doc = g.document, { clamp } = AoB;
  const WALK_SPD = 210, RUN_SPD = 370;          // unidades/s: a rua (9000) leva ~43 s andando e ~24 s correndo; um toque no mapa corre sozinho
  const CAM_EASE = 5;

  // Equipamento que cada morador segura: o ofício se lê pela silhueta, antes de qualquer placa.
  const ROLE_EQUIP = {
    smith: { cls: 'hammer', body: 'light' }, armorer: { cls: 'sword', body: 'medium', bodyTier: 2, head: 1, shield: true, shieldTier: 2 },
    tavern: { cls: 'fist', body: 'light' }, arcanist: { cls: 'staff', body: 'light', wTier: 3 }, trainer: { cls: 'spear', body: 'medium', bodyTier: 1 },
    gate: { cls: 'spear', body: 'medium', bodyTier: 1, head: 2, shield: true, shieldTier: 1 }, arena: { cls: 'fist', body: 'light', bodyTier: 3 },
    banker: { cls: 'fist', body: 'light', bodyTier: 2 },
  };
  const ORIGIN_OF = { porto: 'humano', gorkhal: 'orc', sylvaneth: 'elfo', kharzum: 'anao' };
  const STEP_SND = { marble: 'step_stone', stone: 'step_stone', rock: 'step_dirt', wood: 'step_grass' };

  // página do guia dos vampiros (lida das tabelas: fraquezas, Mordida, materiais)
  AoB.guidePage({ id: 'vampiros', label: 'Vampiros', icon: 'bat', order: 62, build() {
    const D = AoB.Data, bite = D.skills.v_bite, weak = (D.weakness.vampiro || []).map(e => D.enchants[e].name).join(' e ');
    return [
      { title: 'Quando aparecem', intro: 'Só à noite, das 20h às 6h. Em cada cidade há dois por noite, parados no escuro entre as construções. De dia, nenhum.', steps: [
        { icon: 'moon', name: 'Anoitece', text: 'Os olhos vermelhos aparecem nos vãos da rua. A mesma noite tem sempre os mesmos dois.' },
        { icon: 'hand', name: 'Chegue perto', text: 'Eles falam uma vez. Aperte Interagir para desafiar; a janela mostra o nível e o que ele faz.' },
        { icon: 'sword', name: 'A luta', text: 'Na arena vazia, à noite. Duas horas passam, como numa luta comum.' },
        { icon: 'drop', name: 'Vencer', text: 'Ouro, experiência e 1 ou 2 Essências Vampíricas. O vencido some até a próxima noite.' }] },
      { title: 'O que eles fazem', intro: 'Mais difíceis que um duelo normal; o segundo da noite é um nível acima.', entries: [
        { icon: 'heart', name: 'Sede', text: 'Cada golpe que o vampiro acerta cura 12% do dano causado. Bater forte e rápido vale mais que trocar golpes.' },
        { icon: bite.icon, name: bite.name, tags: [['pin', 'alcance 1'], ['mana', bite.cost.mp + ' de mana']], text: bite.desc },
        { icon: 'moon', name: 'Névoa', text: 'Uma vez por luta, abaixo de 25% de vida, vira névoa e esquiva por 2 turnos. Guarde o golpe forte para depois.' },
        { icon: 'bolt', name: 'Fraqueza', text: `Sofre 25% a mais de ${weak} (encantamentos do Mercado Arcano).` }] },
      { title: 'Para que serve a Essência', entries: [
        { icon: 'moon', name: D.enchants.profano.name, text: `O encantamento profano pede ${D.enchants.profano.mats.ess_vamp} Essências além do ouro.` }].concat(D.lineageUses ? D.lineageUses('ess_vamp') : []) },
    ];
  } });

  AoB.Scenes.plaza = function () {
    const S = { id: 'plaza' }, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, Run = AoB.Run, P = AoB.Panels;
    let PL = R.Plaza.PLACES;      // os lugares desta cidade (ver S.enter: o Portão do Cais é só de Porto)
    const WORLD_W = R.Plaza.WORLD_W;
    let state, city, plaza, hero, npcs = [], walkers = [], vamps = [], all = [];
    let w = 960, h = 540, k = 1, cam = { x: 0, px: 0 }, target = null, near = null, lastNear = null, stepN = 0, moved = false, time = 0, nightMusic = null;
    let hud = {}, cleanups = [], say = null, ride = null, stock = null, ronda = null, pinSig = ''; const dl = [];

    const placeById = id => PL.find(p => p.id === id);
    const isNight = () => { const t = state.world.time; return t >= 20 || t < 6; };

    // ---------- moradores ----------
    function npcLook(base, name, origin) {
      // o sexo vem do dado (D.npcs: look.sex); o palpite pelo nome só fica para um morador novo que ainda não tenha.
      // Penteado e barba saem do nome (o mesmo morador tem sempre o mesmo cabelo), pesados pelo que combina com o sexo e o povo.
      const hsh = AoB.hashStr(name) >>> 0, first = name.split(' ')[0].replace(/[^a-zà-ú]/gi, ''), fem = base.sex ? base.sex === 'f' : /a$/i.test(first), sex = fem ? 'f' : 'm';
      return Object.assign({ sex, hairStyle: Game.pickHair((hsh % 997) / 997, sex, origin), beard: Game.pickBeard(((hsh >>> 10) % 991) / 991, sex, origin), plume: base.tint }, base);
    }
    function makeNpcs() {
      const roster = D.npcs[city.id] || {}, origin = ORIGIN_OF[city.id] || 'humano';
      npcs = []; walkers = [];
      for (const p of PL) {
        const def = p.role && roster[p.role]; if (!def) continue;
        const pup = new R.Puppet({ look: npcLook(def.look, def.name, origin), origin, equip: Object.assign({ head: -1 }, ROLE_EQUIP[p.role] || {}), facing: -1, scale: 0.96 });
        pup.driven = true; pup.x = pup.px = pup.tx = p.x + p.w * (p.id === 'arena' ? 0.3 : 0.36); pup.y = R.Plaza.NPC_Y;
        npcs.push({ pup, def, place: p, nextAct: AoB.cosmetic.float(2, 6), greeted: false });
      }
      // passantes: andam devagar entre pontos da rua, param, olham em volta (nunca bloqueiam uma porta por muito tempo). A rua
      // cresceu, então são seis, espalhados por ela (cada um começa num trecho, e passeia em volta dele)
      const cits = (roster.citizens || []).slice(0, 6);
      cits.forEach((def, i) => {
        const pup = new R.Puppet({ look: npcLook(def.look, def.name, origin), origin, equip: { cls: 'fist', body: 'light', head: -1 }, facing: i % 2 ? -1 : 1, scale: 0.94 });
        pup.driven = true; pup.x = pup.px = pup.tx = WORLD_W * (i + 0.5) / cits.length + AoB.cosmetic.float(-160, 160); pup.y = R.Plaza.WALK + 8 + (i % 3) * 6;
        walkers.push({ pup, def, goal: pup.x, wait: AoB.cosmetic.float(0.5, 3), spd: AoB.cosmetic.float(70, 95), line: i, home: WORLD_W * (i + 0.5) / cits.length });
      });
      all = npcs.map(n => n.pup).concat(walkers.map(n => n.pup), [hero]);
    }
    function heroEquip() { return R.equipLook(state.hero.equipment, state.hero.enchants, state.hero.runes); }

    // ---------- vampiros (só à noite) ----------
    // Os dois da noite ficam parados nos vãos entre as construções (nunca na frente de uma porta), do anoitecer ao amanhecer.
    // A lista vem de Game.nightVampires (mesma semente → mesmos vampiros); quem foi vencido some, e de dia não há nenhum.
    function vampSpots() {
      if (R.Plaza.SHADOWS && R.Plaza.SHADOWS.length) return R.Plaza.SHADOWS;          // as passagens e os cantos escuros da rua
      const xs = PL.map(p => p.x).sort((a, b) => a - b), gaps = [];
      for (let i = 0; i < xs.length - 1; i++) if (xs[i + 1] - xs[i] > 360) gaps.push((xs[i] + xs[i + 1]) / 2);
      return gaps.length ? gaps : [WORLD_W * 0.3, WORLD_W * 0.7];
    }
    function syncVamps() {
      const list = Game.nightVampires ? Game.nightVampires(state) : [], ids = list.map(d => d.id), spots = vampSpots();
      vamps = vamps.filter(v => ids.includes(v.def.id));
      for (const def of list) {
        if (vamps.some(v => v.def.id === def.id)) continue;
        // cada um num vão diferente (o segundo do outro lado da rua), nunca os dois juntos
        const i = +def.id.split('_')[3] || 0, base = AoB.hashStr(def.id.split('_').slice(0, 3).join('_')), x = spots[(base + i * Math.max(1, Math.floor(spots.length / 2))) % spots.length];
        const pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: null, offhand: null }), facing: x < hero.x ? 1 : -1, scale: 0.97 });
        pup.driven = true; pup.x = pup.px = pup.tx = x; pup.y = R.Plaza.WALK - 4;
        vamps.push({ pup, def, greeted: false });
      }
      all = npcs.map(n => n.pup).concat(walkers.map(n => n.pup), vamps.map(v => v.pup), zeal && zeal.on ? [zeal.pup] : [], [hero]);
      plaza.shades = vamps.map(v => ({ x: v.pup.x, y: v.pup.y, h: v.pup.height, eye: null, pup: v.pup }));
    }
    async function challenge(v) {
      if (AoB.Tips) AoB.Tips.done('night');
      if (UI.stack.length || AoB.Engine.busy) return;
      target = null; hero.setState('idle'); hero.facing = v.pup.x >= hero.x ? 1 : -1; v.pup.facing = -hero.facing;
      const d = v.def, weak = (D.weakness.vampiro || []).map(e => D.enchants[e].name).join(' e ');
      AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.8 });
      // o texto segue a árvore sorteada dele (src/game/sublineages.js): a Névoa só aparece em quem tem o nó
      const has = id => (d.linNodes || []).includes(id);
      const ok = await UI.confirm({ title: d.name, icon: 'bat', yes: 'Lutar', no: 'Deixar para lá', extra: AoB.el('div', { class: 'stack' }, AoB.Panels.foeRead(d), AoB.Panels.foeTreeBox ? AoB.Panels.foeTreeBox(d) : null),
        text: `Vampiro, nível ${d.level}. Sede: cada golpe que acerta cura um pouco.${has('sg_1') ? ' Presas: de perto, a mordida cura muito.' : ''}${has('sg_3') ? ' Névoa: com pouca vida, some por 2 turnos.' : ''}${has('sg_5') ? ' Carne da Noite: cura um pouco a cada turno.' : ''} Fraco contra ${weak}. Vencer dá Essência Vampírica.` });
      if (!ok || AoB.Engine.sceneId !== 'plaza') return;
      startFight(d);
    }
    // ---------- quem perde a cabeça com a imoralidade celestial (src/game/heaven.js) ----------
    // Um por dia, sorteado pelo dia do mundo. Entra pela rua, longe do herói, grita e vem correndo: a luta é obrigatória. Espera
    // painel fechado e alguns segundos de praça; não corre atrás de quem está montado (a montaria é mais rápida: alcança quando ele desce)
    let zeal = null;
    function syncZeal(wait) {
      if (zeal || !Game.immoralFoe || !hero) return; const def = Game.immoralFoe(state); if (!def) return;
      const side = hero.x > WORLD_W / 2 ? -1 : 1, pup = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: null, offhand: null }), facing: -side, scale: 0.98 });
      pup.driven = true; pup.x = pup.px = pup.tx = clamp(hero.x + side * 900, 140, WORLD_W - 140); pup.y = R.Plaza.WALK - 2; zeal = { def, pup, t: wait, on: false };
    }
    function zealStep(dt) {
      if (!zeal) return; const p = zeal.pup;
      if (!zeal.on) { if (UI.stack.length || AoB.Engine.busy || (zeal.t -= dt) > 0) return; zeal.on = true; p.x = p.px = p.tx = clamp(hero.x + (p.x >= hero.x ? 1 : -1) * Math.max(620, w / k / 2 + 60), 140, WORLD_W - 140); all.push(p); AoB.Audio.play('gasp', { vol: 0.5 }); }
      p.update(dt); const dx = hero.x - p.x, ad = Math.abs(dx); if (ad > 12) p.facing = Math.sign(dx); if (zeal.locked) return;
      if (UI.stack.length || AoB.Engine.busy) { if (p.state === 'walk') p.setState('idle'); return; }
      if (ad < 520 && !zeal.yell) { zeal.yell = true; showSay(p, `${zeal.def.name}, ${zeal.def.title.toLowerCase()}`, zeal.def.line); AoB.Audio.play('telegraph', { vol: 0.5, rate: 0.9 }); if (AoB.Tips) AoB.Tips.done('sky_immoral'); }
      if (ad < 66 && !(ride && ride.on)) { zeal.locked = true; target = null; hero.setState('idle'); hero.facing = -p.facing; p.setState('idle'); g.setTimeout(() => { if (AoB.Engine.sceneId !== 'plaza' || !hero) return; if (UI.stack.length) UI.closeAll(); startFight(zeal.def); }, 520); return; }
      if (ad < 60) { if (p.state === 'walk') p.setState('idle'); return; }
      p.x += Math.sign(dx) * 400 * dt; p.tx = p.x; if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.t += dt * (400 / WALK_SPD - 1);
    }
    /** Luta que começa na rua (vampiro da noite, ronda da Ordem): volta para o mesmo ponto da praça. */
    function startFight(foe) {
      const at = hero.x; target = null; Run.save();
      AoB.Engine.go('combat', { state, foe, slot: Run.slot, assist: !!AoB.Settings.get('assist'),
        ret: () => AoB.Engine.go('plaza', { state, slot: Run.slot, from: 'combat', at }, { cx: 0.5, cy: 0.6 }) }, { cx: 0.5, cy: 0.55 });
    }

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
      hud.vit = P.vitalsHud();       // vida que fica entre lutas + fadiga (src/ui/rest.js)
      root.append(el('div', { class: 'plate pz-hero' }, el('div', { class: 'plate__name' }, hud.name, hud.lvl), hud.vit.el, hud.xp, el('div', { class: 'row', style: { gap: '.5rem', justifyContent: 'space-between' } }, hud.gold, el('div', { class: 'row', style: { gap: '.35rem' } }, bagBtn, sheetBtn))));
      hud.city = el('div', { class: 'plate pz-city' }, el('div', { class: 'plate__name' }, el('span', null, city.name)), el('div', { class: 'pz-clockrow' }, hud.clock = el('div', { class: 'pz-clock' }), AoB.Panels.mapButton('plaza')));   // o botão do mapa na linha do relógio (src/ui/worldmap.js)
      root.append(hud.city);
      // mapa da rua: a praça inteira numa trilha, com o herói andando nela. Tocar num lugar leva o herói até lá.
      hud.map = el('nav', { class: 'pz-map', 'aria-label': 'Lugares da praça' });
      const track = hud.track = el('div', { class: 'pz-map__track' }); hud.map.append(track); pinSig = '';
      for (const p of PL) {
        const b = el('button', { type: 'button', class: 'pz-map__pin', style: { left: mapPct(p.x).toFixed(2) + '%' }, 'aria-label': `Ir até: ${p.name}`, 'data-tip': p.name, onclick: () => goTo(p, true) });
        b.innerHTML = AoB.Icons.svg(p.icon, 18); if (p.id === 'arena') b.classList.add('pz-map__pin--hero'); track.append(b);
      }
      hud.me = el('span', { class: 'pz-map__me', 'aria-hidden': 'true' }); track.append(hud.me);
      root.append(hud.map);
      hud.prompt = el('div', { class: 'pz-prompt', 'aria-live': 'polite' });
      root.append(hud.prompt);
      // rastreador dos pedidos (o mesmo do caminho): a etapa da vez dos pedidos desta cidade
      hud.quests = el('div', { class: 'plate rd-quests pz-quests', 'aria-live': 'polite' }); hud.quests.hidden = true; root.append(hud.quests);
      say = el('div', { class: 'pz-say', role: 'status' }); root.append(say);
      doc.getElementById('hud').append(root); hud.root = root;
      requestAnimationFrame(() => root.classList.add('is-in'));
      refreshHud(true);
    }
    // Posição na trilha do mapa. Com a rua de 9000, Ferraria e Armaria ficaram a 4% da trilha uma da outra e os botões se
    // atropelavam no celular (um botão ocupa ~7% dela). Os botões guardam a ordem e um vão mínimo; entre dois botões a posição
    // é proporcional, e o herói usa a mesma conta, então passa por cima do botão quando chega à porta.
    const MAP_GAP = 7.5, mapAnchors = (() => {
      const xs = PL.map(p => p.x).sort((a, b) => a - b), ps = xs.map(x => x / WORLD_W * 100);
      for (let i = 1; i < ps.length; i++) ps[i] = Math.max(ps[i], ps[i - 1] + MAP_GAP);
      ps[ps.length - 1] = Math.min(ps[ps.length - 1], 100 - 2); for (let i = ps.length - 2; i >= 0; i--) ps[i] = Math.min(ps[i], ps[i + 1] - MAP_GAP);
      return [[0, 0]].concat(xs.map((x, i) => [x, ps[i]]), [[WORLD_W, 100]]);
    })();
    function mapPct(x) {
      for (let i = 1; i < mapAnchors.length; i++) { const [x1, p1] = mapAnchors[i]; if (x <= x1) { const [x0, p0] = mapAnchors[i - 1]; return p0 + (p1 - p0) * (x1 > x0 ? (x - x0) / (x1 - x0) : 0); } }
      return 100;
    }
    let questSig = '';
    function refreshQuests() {
      if (!hud.quests || !AoB.CQ) return; const list = (ronda ? ronda.tracker() : []).concat(AoB.CQ.tracker(state, city.id)), sig = JSON.stringify(list); if (sig === questSig) return; questSig = sig;
      hud.quests.innerHTML = ''; hud.quests.hidden = !list.length;
      for (const q of list) hud.quests.append(el('div', { class: 'rd-quest' }, el('span', { class: 'rd-quest__ico', html: AoB.Icons.svg(q.icon, 16) }), el('div', null, el('b', null, q.name), el('small', null, q.text))));
      if (list.length) hud.quests.classList.remove('is-pop'), void hud.quests.offsetWidth, hud.quests.classList.add('is-pop');
    }
    /** As coisas da ronda na trilha do mapa (o que está fora da tela também se acha). */
    function refreshPins() {
      const pins = ronda ? ronda.pins() : [], sig = pins.join(); if (sig === pinSig || !hud.track) return; pinSig = sig;
      for (const n of hud.track.querySelectorAll('.pz-map__dot')) n.remove();
      for (const x of pins) hud.track.append(el('span', { class: 'pz-map__dot pz-map__dot--ronda', style: { left: mapPct(x).toFixed(2) + '%' }, 'aria-hidden': 'true' }));
    }
    let shown = {};
    function refreshHud(force) {
      const hr = state.hero, need = Game.xpToNext(hr.level), wd = state.world;
      const sig = `${hr.level}|${hr.xp}|${hr.gold}|${hr.unspent}|${hr.stylePoints}|${wd.day}|${Math.floor(wd.time)}|${wd.weather}|${Math.round(Game.hpf(hr) * 100)}|${hr.fatigue}`;
      if (!force && sig === shown.sig) return;
      const goldUp = shown.gold !== undefined && hr.gold !== shown.gold;
      shown = { sig, gold: hr.gold };
      hud.lvl.textContent = 'Nível ' + hr.level; UI.setBar(hud.xp, hr.xp, need, `${hr.xp} / ${need} XP`); hud.vit.refresh(force);
      hud.gold.innerHTML = ''; hud.gold.append(UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold')); if (goldUp) { hud.gold.classList.remove('bump'); void hud.gold.offsetWidth; hud.gold.classList.add('bump'); }
      hud.alert.hidden = !(hr.unspent > 0 || hr.stylePoints > 0);
      const t = wd.time, night = t >= 20 || t < 6, wIco = { rain: 'rain', cloud: 'cloud', wind: 'cloud' }[wd.weather];
      hud.clock.innerHTML = ''; hud.clock.append(UI.chip(night ? 'moon' : 'sun', `Dia ${wd.day} · ${AoB.pad(Math.floor(t), 2)}h`)); if (wIco) hud.clock.append(UI.chip(wIco, { rain: 'Chuva', cloud: 'Nublado', wind: 'Vento' }[wd.weather]));
      if (Game.immoral && Game.immoral(state.hero).n) { const im = Game.immoral(state.hero); hud.clock.append(UI.chip('wings', `◆${im.n} · ${Math.round(Game.immoralChance(state.hero) * 100)}%`, 'chip--danger', `<b>Imoralidade celestial ${im.n} de ${Game.HEAVEN.MAX}</b><br>A chance de hoje de alguém atacar você na rua, ou de um mercador não vender. Poupou ${im.spared.length} de ${Game.HEAVEN.CLEAN} seres diferentes.`)); }
    }

    // ---------- ações ----------
    function openSheet(tab) { if (UI.stack.length) return; hero.setState('idle'); target = null; if (AoB.Tips) AoB.Tips.done('points'); const hd = P.sheet(tab); afterPanel(hd, null); }
    function afterPanel(hd, place) {
      if (!hd) return; const prev = hd.onClose;
      hd.onClose = () => {
        if (prev) prev();
        if (AoB.Engine.sceneId !== 'plaza' || !hero) return;
        hero.equip = Object.assign(hero.equip, heroEquip());          // trocou de arma/armadura? o boneco muda na hora
        if (ride) ride.sync();                                          // comprou, alugou ou trocou de animal no estábulo
        refreshHud(true); syncWorld();
        if (place && place.id !== 'board' && place.id !== 'beco') AoB.Audio.play('door_close', { vol: 0.45 });
      };
    }
    const OPEN = { gate: () => P.gate(), tavern: () => P.tavern(), smith: () => P.shop('smith'), armorer: () => P.shop('armorer'), arena: () => P.arena(), arcane: () => P.shop('arcane'), school: () => P.school(), board: () => P.board(), bank: () => P.bank(), beco: () => P.street(), stable: () => P.stable() };
    /** Portão do Cais (só em Porto): a estrada do lado oposto leva ao Recife. A maré manda como na estrada: com a alta, o barqueiro
     *  cobra a travessia. Entrando sem viagem por trás, a saída da região volta para cá (Dar o Passo: v.passo). */
    async function goRecife() {
      if (UI.stack.length || AoB.Engine.busy) return;
      const fare = Game.boatFare(state);
      if (fare) {
        const td = Game.tide(state);
        const ok = await UI.confirm({ title: 'Maré alta', icon: 'wave', yes: `Pagar ${fare}`, no: 'Esperar', text: `O caminho de pedra está debaixo d'água. O barqueiro leva você por ${fare} de ouro, ou espere a maré baixar (${td.tomorrow ? 'amanhã, ' : ''}às ${td.next}h).` });
        if (!ok) return;
        if (state.hero.gold < fare) { AoB.Audio.play('ui_deny'); return; }
        state.hero.gold -= fare; AoB.Audio.play('coin', { vol: 0.5 });
      }
      Game.regionState(state, 'recife').v.passo = 1;
      AoB.Engine.go('region', { state, slot: Run.slot, id: 'recife' }, { cx: 0.5, cy: 0.6 });
    }
    function openPlace(p) {
      if (UI.stack.length || AoB.Engine.busy) return;
      target = null; hero.setState('idle'); hero.facing = p.x >= hero.x ? 1 : -1; Run.plazaX = hero.x;     // o rito (Mercado Arcano) volta para cá
      AoB.Audio.play(p.id === 'board' || p.id === 'beco' ? 'shuffle' : 'door_open', { vol: 0.5, rate: 1 + AoB.cosmetic.float(-0.05, 0.05) });
      if (AoB.Tips) AoB.Tips.done('npc');
      if (p.id === 'cais') { goRecife(); return; }
      afterPanel(OPEN[p.id](), p);
    }
    // fama (src/game/renown.js): a primeira conversa com cada passante, a partir de Conhecido, é de reconhecimento — pelo seu nome
    function talk(n) {
      if (openGiver(n)) return;                        // tem pedido (ou recado) para você: abre a conversa dos pedidos
      const lines = n.def.lines || []; if (!lines.length) return;
      if (AoB.Tips) AoB.Tips.done('npc');
      const fame = !n.famed && Game.fameLine && Game.fameLine(state, a => AoB.cosmetic.pick(a));
      if (fame) { n.famed = true; showSay(n.pup, n.def.name, fame); n.pup.facing = hero.x >= n.pup.x ? 1 : -1; n.wait = Math.max(n.wait || 0, 3.5); AoB.Audio.play('ui_click', { vol: 0.35, rate: 0.9 }); return; }
      n.line = ((n.line === undefined ? -1 : n.line) + 1) % lines.length;
      showSay(n.pup, n.def.name, lines[n.line]); n.pup.facing = hero.x >= n.pup.x ? 1 : -1; n.wait = Math.max(n.wait || 0, 3.5);
      AoB.Audio.play('ui_click', { vol: 0.35, rate: 0.8 });
    }
    // ---------- pedidos (src/ui/cityquests.js) ----------
    // quem: o posto do morador de porta (smith, tavern...) ou "c:" + o nome do passante — a mesma chave dos dados
    const whoOf = n => (n.place ? n.place.role : 'c:' + n.def.name);
    const hasCq = n => !!(AoB.CQ && AoB.CQ.has(state, city.id, whoOf(n)));
    /** Conversa dos pedidos com um morador (de porta ou passante). O de porta ganha um botão para a casa dele. → true se abriu */
    function openGiver(n) {
      if (!hasCq(n) || UI.stack.length || AoB.Engine.busy) return false;
      target = null; hero.setState('idle'); hero.facing = n.pup.x >= hero.x ? 1 : -1; n.pup.facing = -hero.facing; n.wait = Math.max(n.wait || 0, 4);
      if (AoB.Tips) { AoB.Tips.done('npc'); AoB.Tips.done('cq_mark'); }
      AoB.Audio.play('ui_open', { vol: 0.45 });
      const p = n.place, hd = AoB.CQ.talk(state, city.id, whoOf(n), { name: n.def.name, enter: p ? { label: p.verb || p.name, icon: p.icon, fn: () => openPlace(p) } : null });
      afterPanel(hd, null); marksAt = 0; return !!hd;
    }
    // o sinal em cima da cabeça: "!" pedido novo, "?" pronto para entregar (recalculado a cada meio segundo, não a cada quadro)
    let marks = new Map(), marksAt = 0;
    function refreshMarks() {
      marks = new Map(); if (!AoB.CQ) return;
      for (const n of npcs.concat(walkers)) { const m = AoB.CQ.mark(state, city.id, whoOf(n)); if (m) marks.set(n.pup, m); }
    }
    function drawMarks(c, vl, vr) {
      if (!marks.size) return; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 22px "Cinzel", Georgia, serif';
      for (const [pup, m] of marks) {
        if (pup.x < vl || pup.x > vr) continue;
        if (near && near.kind === 'giver' && near.n.pup === pup && !UI.stack.length) continue;     // perto: o botão "Pedido/Entregar" toma o lugar do sinal
        const bob = AoB.Settings.get('reduceMotion') ? 0 : Math.sin(time * 3 + pup.x * 0.01) * 3, x = pup.x, y = pup.y - pup.height - 30 + bob;
        // losango dourado com contorno escuro: lê em qualquer fundo (dia, noite, chuva) e não some atrás do balão de fala
        c.beginPath(); c.moveTo(x, y - 17); c.lineTo(x + 14, y); c.lineTo(x, y + 17); c.lineTo(x - 14, y); c.closePath();
        c.fillStyle = m === '?' ? '#f3cf5a' : '#e8b23a'; c.strokeStyle = '#2a1a08'; c.lineWidth = 3; c.fill(); c.stroke();
        c.fillStyle = '#2a1a08'; c.fillText(m, x, y + 1);
      }
      c.restore();
    }
    // a taverna (aba Pedidos, "Ir até"): anda até a pessoa e abre a conversa ao chegar
    function goToGiver(who) {
      const n = npcs.concat(walkers).find(x => whoOf(x) === who); if (!n) return;
      const dx = n.pup.x - hero.x; target = { x: n.pup.x - Math.sign(dx || 1) * 46, giver: n, run: Math.abs(dx) > 700 };
    }

    // saudação de quem tem posto na praça: o mestre de Gorkhal chama para as Provas; o lojista conhecido dá o desconto da fama
    function greetOf(n) {
      const role = n.place.role, t = state.hero.trials, disc = Game.renownDiscount ? Game.renownDiscount(state) : 0;
      if (role === 'trainer' && state.world.city === 'gorkhal' && t && t.done.length < D.trialOrder.length)
        return t.done.length ? `${t.done.length} de ${D.trialOrder.length} provas. O Fosso ainda tem fome.` : 'Cinco mestres esperam no Fosso, cada um com uma regra. Venha falar comigo.';
      if (disc > 0 && (role === 'smith' || role === 'armorer' || role === 'arcane')) return `${state.hero.name}! Para você, ${Math.round(disc * 100)}% a menos. A fama abre portas.`;
      return n.def.lines[0];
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
        UI.btn('Mapa do mundo', { variant: 'ghost', icon: 'map', onClick: () => { h2.close(); AoB.Panels.worldMap('plaza'); } }),
        UI.btn('Configurações', { variant: 'ghost', icon: 'gear', onClick: () => AoB.SettingsUI.open() }), Run.backupBtn(),
        AoB.Guide ? UI.btn('Guia do jogo', { variant: 'ghost', icon: 'book', onClick: () => AoB.Guide.open() }) : null,
        UI.btn('Salvar e voltar ao título', { variant: 'quiet', icon: 'flag', onClick: () => { Run.save(); UI.saveIcon && UI.saveIcon(); UI.closeAll(); AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }); } })) });
    }
    // Hora, clima, música e ambiente acompanham o estado do mundo (dormir na taverna ou viajar mudam tudo de uma vez).
    function syncWorld() {
      const wd = state.world; plaza.setTime(wd.time, wd.weather); if (hero) { syncVamps(); syncZeal(2.5); }
      const night = isNight();
      if (night && vamps.length && AoB.Tips) AoB.Tips.first('night');
      if (night && AoB.Tips && state.hero.lineage === 'luz' && Game.orderOf && !Game.orderOf(state.hero).rounds) AoB.Tips.first('order');
      if (night !== nightMusic) { nightMusic = night; AoB.Music.play(night ? 'hub_night' : (city.music || 'hub_day')); AoB.Music.prefetch('combat'); }   // a próxima luta já tem a trilha baixada
      const amb = {}; for (const a of city.ambience || []) amb[a] = a === 'amb_crowd' ? (night ? 0.08 : 0.22) : 0.32;
      if (night) amb.amb_crickets = 0.3; else if (city.arch === 'wood') amb.amb_birds = Math.max(amb.amb_birds || 0, 0.25);
      if (wd.weather === 'rain') amb.amb_rain = 0.5; if (wd.weather === 'wind') amb.amb_wind = Math.max(amb.amb_wind || 0, 0.38);
      AoB.Audio.ambience(amb);
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      state = params.state; Run.set(state, params.slot || Run.slot || 1); Run.backupNudge();
      city = D.cities[state.world.city] || D.cities[D.cityOrder[0]];
      PL = R.Plaza.PLACES.filter(p => !p.city || p.city === city.id);
      plaza = new R.Plaza({ city, time: state.world.time, weather: state.world.weather });
      hero = new R.Puppet({ look: state.hero.look, origin: state.hero.origin, style: state.hero.styleId, equip: heroEquip(), facing: 1 });
      hero.driven = true; hero.y = R.Plaza.WALK;
      // de onde o herói aparece: chegando de viagem, pelo Portão; voltando de uma luta, na porta da Arena; ao carregar, perto dela
      const arena = placeById('arena'), gate = placeById('gate');
      hero.x = params.at != null ? params.at : params.arrive ? gate.x + 250 : params.from === 'combat' ? arena.x + 30 : arena.x - 180;
      hero.px = hero.tx = hero.x; hero.facing = params.from === 'combat' ? -1 : 1;
      cam.x = cam.px = hero.x;
      zeal = null; makeNpcs(); syncVamps(); buildHud(); if (!params.first) syncZeal(params.arrive ? 6 : 4);
      // as rondas da Ordem da Vigília (src/scenes/ronda.js): a Guardiã de noite e o que a ronda põe na rua
      questSig = ''; ronda = AoB.Ronda && Game.rondaStart ? AoB.Ronda.make({ state, hero, say: showSay, fight: startFight, save: () => Run.save(), refresh: () => { refreshHud(true); marksAt = 0; },
        openPanel: o => { if (!UI.stack.length) afterPanel(P.order(o), null); } }) : null;
      // montaria (src/scenes/ride.js) e o animal do estábulo na porta (o da cidade: o que se compra e se aluga aqui)
      ride = AoB.Ride && Game.mountOf ? AoB.Ride.make({ state, hero, place: 'plaza', y: R.Plaza.WALK, save: () => Run.save() }) : null;
      { const st = placeById('stable'), kind = D.stableOf && D.stableOf[city.id];
        stock = st && kind && R.Mount ? { kind, x: st.x + 6, y: R.Plaza.NPC_Y - 8, facing: -1, t: AoB.cosmetic.float(0, 5), height: R.Mount.box(kind).h,
          draw(c) { if (Game.mountOf(state) !== this.kind) R.Mount.drawAlone(c, this.kind, this.x, this.y, this.facing, { t: this.t, saddle: false }); } } : null; }
      AoB.Input.setTouchLayout('hub'); doc.getElementById('btn-pause').hidden = false;
      nightMusic = null; syncWorld();
      const offP = AoB.bus.on('pause-request', () => { if (AoB.Engine.sceneId === 'plaza') openPause(); });
      const offW = AoB.bus.on('world-changed', () => { refreshHud(true); syncWorld(); });
      const offG = AoB.bus.on('cq-goto', who => { if (AoB.Engine.sceneId === 'plaza') goToGiver(who); });       // aba Pedidos da taverna: "Ir até"
      const offQ = AoB.bus.on('cq', () => { marksAt = 0; });
      cleanups.push(offP, offW, offG, offQ);
      if (params.arrive) {
        g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') { UI.banner(city.name, `Dia ${state.world.day}`, { kind: 'gold', ms: 1800 }); AoB.Audio.play('title_hit', { vol: 0.45 }); } }, 380);
        // revista do portão (src/game/regiontools.js): quem está no mural é revistado ao chegar. A conta é feita aqui, na entrada,
        // e gravada logo abaixo — recarregar o jogo não escapa dela; o cartão só mostra o que já aconteceu
        const search = Game.gateSearch ? Game.gateSearch(state) : null;
        // depois do letreiro da cidade (entra a 0,38 s, fica 1,8 s e some): o cartão não abre por cima dele
        if (search) g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') P.gateSearchCard(state, search); }, 2700);
      }
      if (params.first) g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza' && !moved && AoB.Tips) AoB.Tips.first('move'); }, 2300);
      if (!params.first) Run.save();
      g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') P.vitalsNews(state); }, params.arrive ? 2300 : 700);      // juros do banco, noites em claro
      // avisos de primeira vez do que o herói tem agora (src/data/tips.js); a fila mostra um por vez e guarda o resto para a próxima praça
      g.setTimeout(() => {
        if (AoB.Engine.sceneId !== 'plaza' || !AoB.Tips || params.first) return;
        const hr = state.hero, T = AoB.Tips;
        if (params.arrive) T.first('city_' + city.id, { weapons: (city.specialty || []).map(k => (D.weaponClasses[k] ? D.weaponClasses[k].name : 'Escudo').toLowerCase() + 's').join(' e ') });
        // a árvore da Vigília foi refeita (src/game/lineage.js, save v5): quem já era vigia fica sabendo uma vez e pode abrir a nova
        if (hr.vigilNews && hr.lineage === 'luz' && !UI.stack.length) {
          delete hr.vigilNews; Run.save(); const L = D.lineages.luz, n = Game.treeLeft(hr, L);
          UI.confirm({ title: 'A Vigília mudou', text: `A árvore antiga deu lugar a uma nova, movida pela Chama: Aurora (ataque), Vela (defesa) e Lanterna (controle). Os pontos de linhagem que você tinha gastado voltaram, e você tem ${n} Ponto(s) de Vigília para a árvore nova.`, yes: 'Ver a árvore', no: 'Depois' })
            .then(ok => { if (ok && AoB.Engine.sceneId === 'plaza') openSheet('lin'); });
          return;          // os outros avisos esperam a próxima praça
        }
        if (hr.unspent > 0) T.first('points', { n: hr.unspent });
        if (Game.fatigue && Game.fatigue(hr) > 0) T.first('fatigue', { n: Game.fatigue(hr) });
        if (Game.hpf && Game.hpf(hr) < 0.5) T.first('wounded');
      }, params.arrive ? 3200 : 1500);
      // QA (?qa=1): onde estão os vampiros e o herói, e um atalho para andar até um ponto
      if (AoB.qa) AoB.qaPlaza = { zeal: () => zeal && { x: Math.round(zeal.pup.x), on: zeal.on, name: zeal.def.name }, vamps: () => vamps.map(v => ({ id: v.def.id, x: v.pup.x, name: v.def.name })), heroX: () => hero && hero.x, walk: x => { target = { x, place: null, run: true }; },
        crowd: x => { const n = walkers[0]; if (n) n.pup.x = n.pup.px = n.pup.tx = x; return !!n; }, tp: x => { target = null; hero.x = hero.px = hero.tx = x; cam.x = cam.px = clamp(x, w / k / 2, WORLD_W - w / k / 2); }, ronda: () => ronda && ronda.qa(), rondaStart: () => ronda && ronda.start(), cache: () => plaza.cacheInfo(), paintCost: () => plaza.paintCost(), walkers: () => walkers.map(n => Math.round(n.pup.x)), ride: () => ride && { on: ride.on, kind: ride.kind, pose: hero.state } };
    };
    S.exit = function () {
      for (const f of cleanups.splice(0)) { try { typeof f === 'function' && f(); } catch (e) { /* já removido */ } }
      if (hud.root) hud.root.remove(); hud = {}; say = null;
      const ib = doc.getElementById('tb-interact'); if (ib) ib.classList.remove('is-ready');
      AoB.Audio.ambience({}); AoB.Input.setTouchLayout('none');
      if (AoB.Tips) AoB.Tips.hide(true);
      if (ride) ride.exit(); ride = null; stock = null; ronda = null; dl.length = 0; AoB.Audio.bedsStop();
      plaza = null; hero = null; npcs = []; walkers = []; vamps = []; all = []; zeal = null;
    };
    S.resize = function (W, H) { w = W; h = H; k = h / R.Plaza.H0; if (plaza) plaza.resize(w, h, AoB.Engine.dpr); };

    // toque/clique na rua: ir até lá; num prédio ou morador, ir e entrar
    function onPointer(e) {
      if (!hero || UI.stack.length || AoB.Input.blocked || e.button > 0) return;
      const r = AoB.Engine.canvas.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
      const wx = (sx - w / 2) / k + cam.x, wy = sy / k;
      for (const n of walkers) if (Math.abs(wx - n.pup.x) < 30 && wy > n.pup.y - n.pup.height && wy < n.pup.y + 6) { target = { x: n.pup.x - Math.sign(n.pup.x - hero.x) * 50, talk: n }; return; }
      for (const v of vamps) if (Math.abs(wx - v.pup.x) < 30 && wy > v.pup.y - v.pup.height && wy < v.pup.y + 6) { target = { x: v.pup.x - Math.sign(v.pup.x - hero.x) * 56, vamp: v }; return; }
      { const r = ronda && ronda.pointer(wx, wy); if (r) { target = { x: r.x, ronda: r, run: Math.abs(r.x - hero.x) > 700 }; return; } }
      { const gv = npcs.find(n => marks.has(n.pup) && Math.abs(wx - n.pup.x) < 32 && wy > n.pup.y - n.pup.height - 50 && wy < n.pup.y + 6); if (gv) { target = { x: gv.pup.x - Math.sign(gv.pup.x - hero.x || 1) * 40, giver: gv }; return; } }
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
      const pace = Game.jurSpeed(state.hero);      // o Passo Leve do Juramento vale só a pé (src/game/juramento.js)
      const riding = !!(ride && ride.on), spdOf = r => (riding ? ride.speed(r) : (r ? RUN_SPD : WALK_SPD) * pace);      // montado: trote e galope
      let vx = 0;
      if (Math.abs(ax) > 0.15) { target = null; vx = ax * spdOf(run); }
      else if (target) {
        // quem pede e anda pela rua (a Aguadeira, o Mercador de Peixe) sai do lugar: o alvo segue a pessoa, parando ao lado dela
        if (target.giver && target.giver.pup) target.x = target.giver.pup.x - Math.sign(target.giver.pup.x - hero.x || 1) * 46;
        const dx = target.x - hero.x, spd = spdOf(target.run || run);
        if (Math.abs(dx) <= spd * dt + 0.5) { hero.x = target.x; const t0 = target; target = null; if (t0.place) openPlace(t0.place); else if (t0.talk) talk(t0.talk); else if (t0.giver) { if (!openGiver(t0.giver)) talk(t0.giver); } else if (t0.vamp) challenge(t0.vamp); else if (t0.ronda && !UI.stack.length) t0.ronda.act(); }
        else vx = Math.sign(dx) * spd;
      }
      hero.update(dt);
      if (vx && riding) { hero.x = clamp(hero.x + vx * dt, 90, WORLD_W - 60); hero.tx = hero.x; if (!moved) { moved = true; if (AoB.Tips) AoB.Tips.done('move'); } }
      else if (vx) {
        if (!moved) { moved = true; if (AoB.Tips) AoB.Tips.done('move'); }
        hero.x = clamp(hero.x + vx * dt, 90, WORLD_W - 60); hero.tx = hero.x;
        const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f;
        if (hero.state !== 'walk') hero.setState('walk', { dir: 1 });
        hero.t += dt * (Math.abs(vx) / WALK_SPD - 1);             // a passada acompanha a velocidade (correr não desliza os pés)
        const n = Math.floor(hero.t * 9 / Math.PI); if (n !== stepN) { stepN = n; AoB.Audio.play(STEP_SND[city.arch] || 'step_stone', { vol: Math.abs(vx) > WALK_SPD * pace ? 0.3 : 0.2, rate: 1 + AoB.cosmetic.float(-0.08, 0.08) }); }
      } else if (hero.state === 'walk') hero.setState('idle');
      if (ride) ride.step(dt, vx);
      if (stock) stock.t += dt;
      if (ronda) ronda.update(dt);
      if (!hero) return;
      zealStep(dt);

      // moradores de porta: viram para o herói quando ele chega perto, cumprimentam uma vez e fazem o seu ofício de vez em quando
      const arenaX = placeById('arena').x;
      for (const n of npcs) {
        n.pup.update(dt);
        const dx = hero.x - n.pup.x, closeBy = Math.abs(dx) < 300;
        const want = closeBy ? Math.sign(dx) || 1 : (n.place.x < arenaX ? 1 : -1);          // de longe, olham para a Arena if (want !== n.pup.facing && Math.abs(dx) > 14) n.pup.facing = want;
        n.nextAct -= dt;
        if (n.nextAct <= 0 && n.pup.state === 'idle') {
          n.nextAct = AoB.cosmetic.float(3.5, 7);
          if (n.place.role === 'smith') { n.pup.facing = -1; n.pup.attack('chop', { onHit: () => { if (Math.abs(hero.x - n.pup.x) < 700) AoB.Audio.play('forge', { vol: 0.22 }); } }); }
          else if (n.place.role === 'trainer' && !closeBy) n.pup.attack('thrust', {});
        }
        if (Math.abs(dx) < 150 && !n.greeted && !UI.stack.length) { n.greeted = true; showSay(n.pup, n.def.name, greetOf(n)); }
        if (Math.abs(dx) > 520) n.greeted = false;
      }
      // passantes
      for (const n of walkers) {
        n.pup.update(dt);
        if (n.wait > 0) { n.wait -= dt; if (n.pup.state === 'walk') n.pup.setState('idle'); if (n.wait <= 0) n.goal = clamp(n.home + AoB.cosmetic.float(-700, 700), 140, WORLD_W - 140); continue; }   // passeia em volta do seu trecho
        const dx = n.goal - n.pup.x;
        if (Math.abs(dx) < 4) { n.wait = AoB.cosmetic.float(1.5, 5); continue; }
        const v = Math.sign(dx) * n.spd; n.pup.x += v * dt; n.pup.tx = n.pup.x; n.pup.facing = Math.sign(v);
        if (n.pup.state !== 'walk') n.pup.setState('walk', { dir: 1 });
        n.pup.t += dt * (n.spd / WALK_SPD - 1);
      }

      marksAt -= dt; if (marksAt <= 0) { marksAt = 0.5; refreshMarks(); refreshQuests(); refreshPins();
        if (marks.size && moved && AoB.Tips && !UI.stack.length) for (const pup of marks.keys()) if (Math.abs(pup.x - hero.x) < 700) { AoB.Tips.first('cq_mark'); break; } }
      // vampiros: parados no escuro, acompanham o herói com o olhar; de perto, uma frase (uma vez por aproximação)
      for (const v of vamps) {
        v.pup.update(dt);
        const dx = hero.x - v.pup.x; if (Math.abs(dx) < 520 && Math.abs(dx) > 14) v.pup.facing = Math.sign(dx);
        if (Math.abs(dx) < 170 && !v.greeted && !UI.stack.length) { v.greeted = true; showSay(v.pup, v.def.name, v.def.line); AoB.Audio.play('gasp', { vol: 0.25, rate: 0.7 }); }
        if (Math.abs(dx) > 600) v.greeted = false;
      }
      for (const s2 of plaza.shades) { const a = s2.pup.anchor('head', 1); s2.eye = { x: a.x + s2.pup.facing * 5, y: a.y + 9 }; }
      // o que dá para usar agora (o mais perto ganha)
      near = null; let best = 1e9;
      for (const p of PL) { const d = Math.abs(hero.x - p.x), r = Math.max(84, p.w * 0.34); if (d < r && d < best) { best = d; near = { kind: 'place', p }; } }
      for (const n of walkers) { const d = Math.abs(hero.x - n.pup.x); if (d < 64 && d < best * 0.8) { best = d; near = { kind: 'talk', n }; } }
      // morador de porta com pedido: bem ao lado dele a conversa vence a porta (no meio da porta, continua a porta)
      for (const n of npcs) { if (!marks.has(n.pup)) continue; const d = Math.abs(hero.x - n.pup.x); if (d < 46 && d < best) { best = d; near = { kind: 'giver', n }; } }
      for (const v of vamps) { const d = Math.abs(hero.x - v.pup.x); if (d < 80 && d < best * 0.9) { best = d; near = { kind: 'vamp', v }; } }
      // a ronda pesa mais que quem passa: a Guardiã e os lampiões não podem perder o botão para um morador que cruza a frente
      // a Ordem ganha de quem só conversa: o morador para para falar, e parado ali ele segurava o botão da Guardiã
      { const r = ronda && ronda.near(); if (r && (r.d * 0.35 < best || near.kind === 'talk')) { best = r.d * 0.35; near = { kind: 'ronda', r }; } }
      if (ride && ride.aloft()) near = null;      // voando, portas e conversas ficam lá embaixo
      if (near && near.kind === 'place' && AoB.Tips && moved && !UI.stack.length) {
        AoB.Tips.first('npc');
        if (near.p.id === 'gate' || near.p.id === 'beco' || near.p.id === 'bank' || near.p.id === 'stable') AoB.Tips.first(near.p.id);
      }
      if (In.pressed('mount') && ride && !UI.stack.length) ride.toggle();
      if ((In.pressed('interact') || In.pressed('confirm')) && near && !UI.stack.length) { if (near.kind === 'ronda') near.r.act(); else if (near.kind === 'place') openPlace(near.p); else if (near.kind === 'vamp') challenge(near.v); else if (near.kind === 'giver') openGiver(near.n); else talk(near.n); }
      if (In.pressed('sheet')) openSheet();
      if (In.pressed('map') && AoB.Panels.worldMap) AoB.Panels.worldMap('plaza');
      if (In.pressed('item')) openSheet('gear');
      if (In.pressed('cancel')) openPause();

      // câmera: segue com folga e olha um pouco para onde o herói anda
      cam.px = cam.x; const viewW = w / k;
      let tx = hero.x + hero.facing * (vx ? (Math.abs(vx) > 420 ? 170 : 90) : 40);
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
      if (ronda) ronda.drawBack(c, vl, vr);
      dl.length = 0; for (const p of all) dl.push(p); if (stock) dl.push(stock); if (ride) ride.pups(dl); if (ronda) ronda.pups(dl);
      dl.sort((a, b) => a.y - b.y);
      for (const p of dl) { if (p.x < vl || p.x > vr) continue; p.draw(c, alpha); }
      drawMarks(c, vl, vr);
      c.restore();
      plaza.fronts(c, cx, alpha, dl, ride && ride.on ? hero : null);   // quem encobre as janelas acesas e as luzes ao longe
      plaza.extra = ronda ? ronda.lights() : null;
      plaza.drawFront(c, cx, hero);
      if (ronda) { c.save(); c.translate(w / 2 - cx * k, 0); c.scale(k, k); ronda.drawTop(c, vl, vr); c.restore(); }
      placeDom(cx);
    };
    // prompt e fala acompanham o mundo (posição em tela calculada do mundo, nunca chumbada)
    let lastPrompt = '';
    function placeDom(cx) {
      const toS = (wx, wy) => [(wx - cx) * k + w / 2, wy * k];
      const ib = doc.getElementById('tb-interact');
      if (near && !UI.stack.length && !(zeal && zeal.yell)) {          // alguém vem correndo: a fala dele, sem convite por baixo
        const R2 = near.kind === 'ronda' ? near.r : null;
        const label = R2 ? R2.label : near.kind === 'place' ? near.p.verb : near.kind === 'vamp' ? 'Desafiar' : near.kind === 'giver' ? (marks.get(near.n.pup) === '?' ? 'Entregar' : 'Pedido') : 'Conversar', name = R2 ? R2.name : near.kind === 'place' ? near.p.name : near.kind === 'vamp' ? near.v.def.name : near.n.def.name;
        const key = near.kind + label + name;
        if (key !== lastPrompt) { lastPrompt = key; hud.prompt.innerHTML = ''; hud.prompt.append(UI.keycap('interact'), el('b', null, label), el('span', null, name)); }
        const np = near.kind === 'vamp' ? near.v.pup : near.n && near.n.pup;
        const ax = R2 ? R2.x : near.kind === 'place' ? near.p.x : np.x, ay = R2 ? R2.top : near.kind === 'place' ? R.Plaza.BASE - Math.min(near.p.h, 250) - 6 : np.y - np.height - 16;
        const [sx, sy] = toS(ax, ay);
        hud.prompt.style.transform = `translate(${Math.round(clamp(sx, 90, w - 90))}px, ${Math.round(Math.max(64, sy))}px) translate(-50%, -100%)`;
        hud.prompt.classList.add('is-on'); if (ib) ib.classList.add('is-ready');
      } else { hud.prompt.classList.remove('is-on'); lastPrompt = ''; if (ib) ib.classList.remove('is-ready'); }
      // o balão de quem fala sobe acima do botão quando os dois estão na mesma cabeça (antes um cobria o outro)
      const lift = near && !UI.stack.length && say && say._pup && near.kind !== 'place' && near.kind !== 'ronda' && (near.kind === 'vamp' ? near.v.pup : near.n.pup) === say._pup ? 44 / k : 0;
      if (say && say._t > 0 && say._pup) { const [sx, sy] = toS(say._pup.x, say._pup.y - say._pup.height - 22 - lift); say.style.transform = `translate(${Math.round(clamp(sx, 140, w - 140))}px, ${Math.round(Math.max(70, sy))}px) translate(-50%, -100%)`; }
      const pct = mapPct(hero.x).toFixed(1); if (hud.me && hud.me._p !== pct) { hud.me._p = pct; hud.me.style.left = pct + '%'; hud.me.classList.toggle('is-left', hero.facing < 0); }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
