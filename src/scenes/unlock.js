/* Covis trancados na estrada — a parte que se vê e se usa (a regra mora em src/game/unlocks.js).
 * Só a etapa da vez de cada missão aceita existe no mundo, no lugar dela:
 *   a enseada: de dia, o poste com o lampião apagado e pegadas; de noite, o lampião aceso e o vigia da maré esperando (paga ou luta);
 *   as pedras-marco do rei (a da estrada da costa e a do pé da placa do meio; a terceira fica na Floresta Ancestral);
 *   as três armadilhas da trilha do bosque (cada uma um minijogo de mão firme: src/ui/unlocks.js);
 *   o acampamento dos desertores com o chefe de pé; com o selo no bolso, o desertor escondido no mato que sai correndo atrás;
 *   o Círculo de Pedras: a sentinela na pedra vira de um lado para o outro e o herói só pode andar quando ela olha para o outro lado.
 * A porta de cada covil (a última etapa) é a boca do covil: a estrada chama door(cv) quando o covil está trancado.
 * Mesmo contrato do controlador de encontros e das jornadas (AoB.Journey.join junta os três). */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const CHARGE_SPD = 520;

  AoB.Unlock = {};
  /** O cartão do que uma etapa pagou (estrada e floresta): a história ou um aviso curto e, depois, o nível novo ou o próximo passo.
   *  scene: a cena que abriu o cartão (se o jogador saiu dela enquanto lia, o resto não aparece por cima da outra). */
  AoB.Unlock.pay = async function (state, p, scene, refresh) {
    const UI = AoB.UI, D = AoB.Data, Au = AoB.Audio; if (!p) return; const bits = [];
    if (p.gold) bits.push(`+${p.gold} ouro`); if (p.xp) bits.push(`+${p.xp} XP`); if (p.renown) bits.push(`+${p.renown} de renome`);
    Au.play('coin_big', { vol: 0.55 }); Au.play(p.opened ? 'reveal_rare' : 'reveal_uncommon', { vol: 0.45, delay: 0.12 });
    if (refresh) refresh();
    if (p.story) await AoB.Enc.ask({ title: p.name, icon: D.unlocks[p.unlock].icon, text: p.story, note: bits.join(' · '), options: [{ id: 'ok', label: 'Seguir', icon: 'advance', primary: true, sfx: 'none' }] });
    else UI.toast(`${p.name}: ${bits.join(' · ')}`, { icon: 'scroll', kind: 'good' });
    if (AoB.Engine.sceneId !== scene) return;
    if (p.levels && p.levels.length) { Au.play('levelup', { vol: 0.7, delay: 0.1 }); UI.banner('Nível ' + state.hero.level, 'Pontos para distribuir na Ficha', { kind: 'gold', ms: 1800 }); }
    else if (p.next) UI.banner(D.unlocks[p.unlock].name, p.next, { kind: 'gold', ms: 2600 });
  };
  /** Ler uma pedra-marco do rei (as duas da estrada e a da floresta): a frase, copiar a sílaba, pagar.
   *  o = { scene, save, refresh, after } — after roda logo depois de salvar (a cena tira a pedra do chão). → true se copiou. */
  AoB.Unlock.readStone = async function (state, sid, o) {
    const D = AoB.Data, Game = AoB.Game, Q = D.unlocks.campos, S = Q.steps[0], st = S.stones[sid], u = Game.unlockOf(state, 'campos'); if (!st || !u) return false;
    AoB.Audio.play('shuffle', { vol: 0.5 }); AoB.Audio.play('reveal_uncommon', { vol: 0.35, delay: 0.1 });
    const ch = await AoB.Enc.ask({ title: 'Pedra-marco do rei', icon: 'skull', text: st.text, note: `${Q.name} · etapa 1 de ${Q.steps.length}. Pedras lidas: ${u.got.length} de 3. A sílaba vai para o caderno da missão.`,
      options: [{ id: 'go', label: `Copiar a sílaba ${st.syl}`, icon: 'scroll', primary: true, sfx: 'none' }] });
    if (ch !== 'go' || AoB.Engine.sceneId !== o.scene) return false;
    const p = Game.unlockStone(state, sid); if (!p) return false; o.save(); if (o.after) o.after();
    AoB.UI.toast(`Sílaba ${p.syl} copiada (${p.found.length}/3).`, { icon: 'scroll', kind: 'good' });
    await AoB.Unlock.pay(state, Object.assign({}, p, { story: null }), o.scene, o.refresh);
    return true;
  };
  /** o = { state, hero, G: { WALK, NPC_Y, PROP }, say, stop, fight, save, refresh, changed, isNight, road, mounted } */
  AoB.Unlock.make = function (o) {
    const { state, hero, G } = o, UI = AoB.UI, D = AoB.Data, Game = AoB.Game, R = AoB.Render, EP = R.EncProps, U = Game.UNLOCK, SN = U.SNEAK;
    const trip = state.world.road, L = Game.roadLayout(trip.from, trip.to), Au = AoB.Audio;
    const rng = AoB.makeRng((AoB.hashStr(`${trip.seed}|sentinela|${state.world.day}`) >>> 0) || 1);
    let groups = [], t = 0, busy = false;

    function pupAt(def, x, y, facing) {
      const p = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: def.offhand }), facing, scale: def.look.scale || 1 });
      p.driven = true; p.x = p.px = p.tx = x; p.y = y; p.setState('idle'); return p;
    }
    // de que lado fica a cidade dona da terra (o herói com o selo vai para lá; a emboscada sai pelas costas dele)
    const cityDir = id => (D.unlocks[id].city === trip.from ? -1 : 1);
    function build() {
      groups = Game.unlockStops(state, trip.from, trip.to).map(s => {
        const Q = D.unlocks[s.id], S = Q.steps[s.step], b = Game.biomeAt(L, s.x), gr = { id: s.id, Q, S, kind: s.kind, sub: s.sub, x: s.x, b, mode: 'calm', greeted: false, react: 0 };
        if (s.kind === 'cove') { const def = Game.unlockFoe(state, s.id, 'cove'); gr.foe = { def, pup: pupAt(def, s.x + 60, G.NPC_Y + 6, -1) }; gr.mode = 'stand'; }
        else if (s.kind === 'camp') { const def = Game.unlockFoe(state, s.id, 'camp'); gr.foe = { def, pup: pupAt(def, s.x, G.NPC_Y + 6, -cityDir(s.id)) }; gr.mode = 'stand'; }
        else if (s.kind === 'ambush') { const def = Game.unlockFoe(state, s.id, 'ambush'); gr.foe = { def, pup: pupAt(def, s.x, G.NPC_Y + 6, cityDir(s.id)) }; gr.mode = 'hide'; }
        else if (s.kind === 'sneak') {
          gr.here = Game.unlockSleeperHere(state);
          if (gr.here) {
            const def = Game.unlockFoe(state, s.id, 'sentinel'), from = hero.x < s.x ? -1 : 1;
            // começa olhando para o lado de onde o herói NÃO vem: dá tempo de entender a regra antes do primeiro giro
            gr.foe = { def, pup: pupAt(def, s.x - 258, G.PROP - 58, -from) }; gr.mode = 'watch'; gr.sus = 0; gr.turnT = rng.float(...SN.away); gr.warn = 0; gr.seen = false;
            const sl = Object.assign({}, def, { look: Object.assign({}, def.look, { sex: def.look.sex }) });
            gr.sleeper = pupAt(sl, s.x + 150, G.NPC_Y + 4, -1); gr.sleeper.setState('stun');
          }
        }
        return gr;
      });
    }
    build();
    const rebuild = () => { build(); o.changed && o.changed(); };
    const stepTag = gr => `${gr.Q.name} · etapa ${gr.S === gr.Q.steps[0] ? 1 : gr.Q.steps.indexOf(gr.S) + 1} de ${gr.Q.steps.length}`;
    const night = () => o.isNight();
    const mounted = () => !!(o.mounted && o.mounted());

    // ---------- passo ----------
    function startFight(def) { if (busy || UI.stack.length || AoB.Engine.busy) return; busy = true; o.fight(def); }
    function spotted(gr, why) {
      if (gr.mode !== 'watch') return;
      Game.unlockSpotted(state); o.save();
      const p = gr.foe.pup; gr.mode = 'alert'; gr.react = 0.55; p.facing = Math.sign(hero.x - p.x) || p.facing;
      Au.play('telegraph', { vol: 0.6 }); Au.play('shuffle', { vol: 0.5, delay: 0.1 }); Au.play('swing_heavy', { vol: 0.3, delay: 0.3 });
      o.say(p, gr.foe.def.name, gr.foe.def.line);
      if (!UI.stack.length) UI.banner('A sentinela viu você!', why || `${gr.S.sleeper} acordou e fugiu com o osso. Volte amanhã.`, { kind: 'red', ms: 2000 });
      if (gr.sleeper) { gr.flee = gr.sleeper; gr.sleeper = null; gr.flee.setState('walk', { dir: 1 }); gr.flee.facing = Math.sign(gr.flee.x - hero.x) || 1; }
    }
    function update(dt, vx, loud) {
      t += dt; if (UI.stack.length) return;
      for (const gr of groups) {
        if (gr.flee) { const f = gr.flee; f.update(dt); f.x += f.facing * 300 * dt; f.tx = f.x; if (Math.abs(f.x - hero.x) > 1600) gr.flee = null; }
        if (gr.sleeper) gr.sleeper.update(dt);
        if (!gr.foe) continue; const p = gr.foe.pup, dx = hero.x - p.x, d = Math.abs(dx), s = Math.sign(dx) || p.facing;
        if (d > 2600 && gr.mode !== 'alert' && gr.mode !== 'charge') continue;
        p.update(dt);
        if (gr.kind === 'cove' && !night()) continue;            // de dia o vigia não está
        if (gr.mode === 'stand') {
          if (d < 700) p.facing = s;
          if (!gr.greeted && d < 520) { gr.greeted = true; o.say(p, gr.foe.def.name, gr.foe.def.line); Au.play('equip', { vol: 0.45, rate: 0.9 }); }
          continue;
        }
        if (gr.mode === 'hide') {                              // o desertor no mato: sai pelas costas de quem vai para Kharzum com o selo
          const cd = cityDir(gr.id);
          if ((dx * cd > 150 && d < 700) || d < 120) {
            gr.mode = 'alert'; gr.react = 0.4; p.facing = s; p.setState('idle');
            Au.play('shuffle', { vol: 0.6 }); Au.play('step_grass', { vol: 0.5, delay: 0.1 }); Au.play('telegraph', { vol: 0.55, delay: 0.15 });
            o.say(p, gr.foe.def.name, gr.foe.def.line); if (!UI.stack.length) UI.banner('Emboscada!', 'Querem o selo de volta: o primeiro golpe é dele', { kind: 'red', ms: 1500 });
          }
          continue;
        }
        if (gr.mode === 'watch') {                             // a sentinela: vira de tempos em tempos; avisa (?) antes de virar
          const range = night() ? SN.rangeNight : SN.range, toward = p.facing === s, moving = Math.abs(vx || 0) > 1;
          if (d < range + 260 && AoB.Tips) AoB.Tips.first('unlock_sneak');
          if (gr.warn > 0) { if ((gr.warn -= dt) <= 0) { p.facing = -p.facing; gr.turnT = rng.float(...(p.facing === s ? SN.look : SN.away)); Au.play('step_stone', { vol: 0.4 }); } }
          else if ((gr.turnT -= dt) <= 0) { gr.warn = SN.warn; Au.play('shuffle', { vol: 0.4, rate: 1.1 }); }
          if (d < range && mounted()) { spotted(gr, 'Montado não dá para chegar escondido. Desça da montaria antes do círculo.'); continue; }
          if (d < range && toward && gr.warn <= 0 && moving) gr.sus = Math.min(1, gr.sus + dt * (loud ? SN.run : SN.fill) * (0.6 + 0.8 * (1 - d / range)));
          else gr.sus = Math.max(0, gr.sus - dt * SN.drain);
          if (gr.sus >= 1) spotted(gr);
          continue;
        }
        p.facing = s;
        if (gr.mode === 'alert') { if ((gr.react -= dt) > 0) continue; gr.mode = 'charge'; }
        if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.y += (G.NPC_Y + 6 - p.y) * Math.min(1, dt * 6);    // a sentinela pula da pedra
        p.x += s * Math.min(CHARGE_SPD * dt, Math.max(0, d - 50)); p.tx = p.x; p.t += dt * 0.7;
        if (d < 70 && !UI.stack.length) startFight(gr.foe.def);
      }
    }
    // a sentinela olha para o herói agora (pegar o osso nessa hora é ser visto)
    const watched = gr => gr.foe && gr.mode === 'watch' && gr.warn <= 0 && gr.foe.pup.facing === (Math.sign(hero.x - gr.foe.pup.x) || 1) && Math.abs(hero.x - gr.foe.pup.x) < (night() ? SN.rangeNight : SN.range);

    // ---------- quem está perto ----------
    function near() {
      const hx = hero.x; let best = null, bd = 1e9;
      const cand = (d, r, n) => { if (d < r && d < bd) { bd = d; best = n; } };
      for (const gr of groups) {
        const k = gr.kind;
        if (k === 'cove') { if (night()) cand(Math.abs(hx - gr.foe.pup.x), 120, { u: true, gr, kind: 'cove', lab: 'Falar', name: gr.foe.def.name, pup: gr.foe.pup }); else cand(Math.abs(hx - gr.x), 150, { u: true, gr, kind: 'coveDay', lab: 'Olhar', name: 'Lampião apagado', ax: gr.x, ay: G.PROP - 190 }); }
        else if (k === 'stone') cand(Math.abs(hx - gr.x), 150, { u: true, gr, kind: 'stone', lab: 'Ler', name: 'Pedra-marco', ax: gr.x, ay: G.PROP - 150 });
        else if (k === 'trap') cand(Math.abs(hx - gr.x), 150, { u: true, gr, kind: 'trap', lab: 'Desarmar', name: gr.S.traps[gr.sub].name, ax: gr.x, ay: G.PROP - 120 });
        else if (k === 'camp' && gr.mode === 'stand') cand(Math.abs(hx - gr.foe.pup.x), 110, { u: true, gr, kind: 'foe', lab: 'Desafiar', name: gr.foe.def.name, pup: gr.foe.pup });
        else if (k === 'sneak') {
          if (gr.sleeper && gr.mode === 'watch') cand(Math.abs(hx - gr.sleeper.x), 90, { u: true, gr, kind: 'take', lab: 'Pegar o osso', name: gr.S.sleeper, pup: gr.sleeper });
          else if (!gr.here) cand(Math.abs(hx - gr.x), 200, { u: true, gr, kind: 'empty', lab: 'Olhar', name: 'Círculo de Pedras', ax: gr.x, ay: G.PROP - 200 });
        }
      }
      return best;
    }
    function hit(wx, wy) {
      for (const gr of groups) {
        const p = gr.foe && gr.mode !== 'hide' && (gr.kind !== 'cove' || night()) ? gr.foe.pup : null;
        if (p && Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6) return p.x;
        if (gr.sleeper && Math.abs(wx - gr.sleeper.x) < 40 && wy > G.NPC_Y - 80 && wy < G.NPC_Y + 10) return gr.sleeper.x;
        if ((gr.kind === 'stone' || gr.kind === 'trap' || gr.kind === 'cove') && Math.abs(wx - gr.x) < 100 && wy > G.PROP - 200 && wy < G.PROP + 30) return gr.x;
      }
      return null;
    }

    // ---------- pagar ----------
    // o que a etapa rendeu: o cartão com a história (é o momento da missão), depois a faixa com o próximo passo
    const pay = p => AoB.Unlock.pay(state, p, 'road', o.refresh);

    // ---------- usar ----------
    async function use(n) {
      if (!n || busy || UI.stack.length || AoB.Engine.busy) return;
      const gr = n.gr; o.stop(n.pup ? n.pup.x : gr.x);
      if (n.kind === 'coveDay') { o.say(hero, state.hero.name, gr.S.day); Au.play('shuffle', { vol: 0.35 }); return; }
      if (n.kind === 'empty') { o.say(hero, state.hero.name, 'Brasas frias, a esteira amassada e ninguém. A sentinela também sumiu. Amanhã o dorminhoco volta.'); return; }
      if (n.kind === 'cove') {
        const d = gr.foe.def, toll = Game.unlockToll(state), can = state.hero.gold >= toll; Au.play('equip', { vol: 0.45 });
        const ch = await AoB.Enc.ask({ title: d.name, icon: 'drop', who: d.name, text: d.line, note: `${stepTag(gr)}. A senha custa ${toll} de ouro, ou uma luta (${d.title}, nível ${d.level}).`,
          options: [{ id: 'pay', label: `Pagar ${toll} de ouro`, icon: 'coin', primary: can, disabled: !can, why: can ? '' : `Você tem ${state.hero.gold}.` },
            { id: 'fight', label: 'Arrancar a senha', icon: 'sword', primary: !can }, { id: 'no', label: 'Agora não', icon: 'retreat', quiet: true }] });
        if (AoB.Engine.sceneId !== 'road') return;
        if (ch === 'fight') return startFight(d);
        if (ch === 'pay') { const p = Game.unlockPayToll(state); if (!p) return; o.save(); rebuild(); await pay(p); }
        return;
      }
      if (n.kind === 'stone') { await AoB.Unlock.readStone(state, gr.sub, { scene: 'road', save: o.save, refresh: o.refresh, after: rebuild }); return; }
      if (n.kind === 'trap') {
        const T = gr.S.traps[gr.sub]; if (!AoB.UnlockUI) return;
        const ok = await AoB.UnlockUI.trapGame(T, gr.sub, state); if (ok == null || AoB.Engine.sceneId !== 'road') return;
        const r = Game.unlockTrap(state, gr.sub, ok); if (!r) return; o.save();
        if (r.snap != null) { Au.play('trap_trigger', { vol: 0.75 }); Au.play('hit_flesh', { vol: 0.45, delay: 0.05 }); if (AoB.Engine.shake) AoB.Engine.shake(0.5); UI.toast(`${T.name} dispara: −${r.snap} de vida. Ainda armada.`, { icon: 'heart', kind: 'bad' }); o.refresh(); return; }
        Au.play('trap_set', { vol: 0.55 }); Au.play('latch', { vol: 0.4, delay: 0.12 }); rebuild(); await pay(r.pay);
        return;
      }
      if (n.kind === 'foe') {
        const d = gr.foe.def; Au.play('equip', { vol: 0.5 });
        const ch = await AoB.Enc.ask({ title: d.name, icon: 'sword', who: d.name, text: d.line, note: `${d.title}, nível ${d.level}. ${stepTag(gr)}: vencer dá o pedaço do selo.`,
          options: [{ id: 'go', label: 'Lutar', icon: 'sword', primary: true }, { id: 'no', label: 'Agora não', icon: 'retreat', quiet: true }] });
        if (ch === 'go' && AoB.Engine.sceneId === 'road') startFight(d);
        return;
      }
      if (n.kind === 'take') {
        if (watched(gr)) return spotted(gr, 'Ela viu você mexendo no cinto do dorminhoco.');
        Au.play('shuffle', { vol: 0.3 }); const p = Game.unlockSneak(state); if (!p) return; o.save(); rebuild(); await pay(p);
      }
    }

    // ---------- a porta do covil ----------
    /** A boca de um covil trancado: o motivo e o que fazer; na etapa da porta, abrir (na cripta, dizer o nome). */
    async function door(cv) {
      const id = cv.id, Q = D.unlocks[id], Cd = D.caves[id]; if (!Q || busy || UI.stack.length) return;
      const u = Game.unlockOf(state, id), S = Game.unlockStep(state, id);
      if (AoB.Tips) AoB.Tips.first('unlock_sealed', { city: D.cities[Q.city].name });
      if (!S || S.kind !== 'door') {
        const how = !u ? `${Q.giver.name}, na taverna de ${D.cities[Q.city].name}, sabe como abrir (missão "${Q.name}", nível ${Q.minLevel}).` : `Missão "${Q.name}": ${Game.unlockGoals(state).find(q => q.id === id).goal}`;
        Au.play('ui_deny', { vol: 0.5 });
        await AoB.Enc.ask({ title: Cd.name, icon: 'lock', text: Q.sealed, note: how, options: [{ id: 'ok', label: 'Seguir viagem', icon: 'advance', primary: true, sfx: 'none' }] });
        return;
      }
      let answer = null;
      if (S.answer) { if (!AoB.UnlockUI) return; answer = await AoB.UnlockUI.nameDoor(state); if (!answer || AoB.Engine.sceneId !== 'road') return; }
      else {
        const ch = await AoB.Enc.ask({ title: Cd.name, icon: Q.icon, text: Q.sealed, note: `${Q.name}: ${S.goal}`, options: [{ id: 'go', label: S.verb, icon: 'key', primary: true, sfx: 'none' }, { id: 'no', label: 'Agora não', icon: 'retreat', quiet: true }] });
        if (ch !== 'go' || AoB.Engine.sceneId !== 'road') return;
      }
      const r = Game.unlockDoor(state, id, answer);
      if (r.wrong) { o.save(); Au.play('cave_drip', { vol: 0.5, rate: 0.7 }); Au.play('hit_heavy', { vol: 0.4 }); UI.toast(`A pedra não cede. Um sopro frio sai das frestas: −${r.hp} de vida.`, { icon: 'skull', kind: 'bad' }); o.refresh(); return; }
      if (!r.open) return;
      o.save();
      if (o.road) { if (o.road.sealed) o.road.sealed.delete(id); o.road.unsealAt = o.road.unsealAt || {}; o.road.unsealAt[id] = o.road.t; }
      Au.play('unlock', { vol: 0.6 }); Au.play('rubble', { vol: 0.45, delay: 0.15 }); Au.play('door_open', { vol: 0.5, delay: 0.35 }); Au.play('reveal_rare', { vol: 0.45, delay: 0.6 }); if (AoB.Engine.shake) AoB.Engine.shake(0.35);
      UI.banner(`${Cd.name}: aberto`, Q.name, { kind: 'gold', ms: 2200 });
      await pay(Object.assign({}, r, { story: `${S.text}\n\n${Q.end}` }));
      o.changed && o.changed();
    }

    // ---------- desenho ----------
    function drawBack(c, vl, vr) {
      for (const gr of groups) {
        const x = gr.x; if (x < vl - 420 || x > vr + 420) continue;
        if (gr.kind === 'cove') { const n = night(); EP.stamp(c, EP.P.lantern(n), x, G.PROP); if (n) EP.halo(c, x + 34, G.PROP - 128, 110, 'rgba(255,210,120,.9)', 0.5 + 0.06 * Math.sin(t * 5)); }
        else if (gr.kind === 'stone') { EP.stamp(c, EP.P.marker(gr.b), x, G.PROP); EP.halo(c, x, G.PROP - 60, 100, 'rgba(255,214,120,.8)', 0.18 + 0.1 * Math.sin(t * 2.2)); EP.sparkle(c, x + 14, G.PROP - 90, t, '#ffe7a0', 0.8); }
        else if (gr.kind === 'trap') { EP.stamp(c, EP.P.trap(gr.sub, gr.b), x, G.PROP + 6); EP.sparkle(c, x - 20, G.PROP - 30, t + gr.sub, '#fff1b0', 0.7); }
        else if (gr.kind === 'camp') { EP.stamp(c, EP.P.camp(gr.b, true), x + 150, G.PROP); EP.flame(c, x + 150, G.PROP - 8, t, 0.85); }
        else if (gr.kind === 'ambush') EP.stamp(c, EP.P.bush(gr.b), x, G.PROP);
        else if (gr.kind === 'sneak') { EP.stamp(c, EP.P.circle(gr.b), x, G.PROP); EP.stamp(c, EP.P.bedroll(gr.b), x + 150, G.PROP + 2); }
      }
    }
    function drawFront(c, vl, vr) {
      for (const gr of groups) {
        if (gr.x < vl - 420 || gr.x > vr + 420) continue;
        if (gr.kind === 'stone' || gr.kind === 'trap') { EP.alert(c, gr.x, G.PROP - (gr.kind === 'stone' ? 160 : 110) + Math.sin(t * 2.4) * 4, 'quest', 0, t); continue; }
        if (gr.kind === 'cove' && !night()) continue;
        if (gr.sleeper) EP.alert(c, gr.sleeper.x + 10, gr.sleeper.y - gr.sleeper.height - 6, 'z', 0, t);
        const p = gr.foe && gr.foe.pup; if (!p || gr.mode === 'hide' || p.x < vl - 60 || p.x > vr + 60) continue;
        const hy = p.y - p.height - 30;
        if (gr.mode === 'alert' || gr.mode === 'charge') EP.alert(c, p.x, hy, '!', 1, t);
        else if (gr.mode === 'watch') { if (gr.sus > 0.02 || gr.warn > 0 || watched(gr)) EP.alert(c, p.x, hy + (gr.warn > 0 ? Math.sin(t * 18) * 3 : 0), '?', gr.sus, t); }
        else if (gr.mode === 'stand') EP.alert(c, p.x, hy + Math.sin(t * 2.4) * 4, 'quest', 0, t);
      }
    }
    function lights(arr) {
      const n = night() || state.world.weather === 'rain';
      for (const gr of groups) { if (gr.kind === 'cove' && night()) arr.push({ x: gr.x + 34, y: G.PROP - 128, r: 220, a: 0.95 }); if (gr.kind === 'camp' && n) arr.push({ x: gr.x + 150, y: G.PROP - 40, r: 230, a: 0.9 }); }
    }
    function pups(hx, out) {
      out = out || [];
      for (const gr of groups) {
        if (gr.foe && gr.mode !== 'hide' && (gr.kind !== 'cove' || night()) && (Math.abs(gr.foe.pup.x - hx) < 2000 || gr.mode === 'charge' || gr.mode === 'alert')) out.push(gr.foe.pup);
        if (gr.sleeper && Math.abs(gr.sleeper.x - hx) < 2000) out.push(gr.sleeper);
        if (gr.flee) out.push(gr.flee);
      }
      return out;
    }
    /** Alfinetes: a parada da vez de cada missão e, na etapa da porta, a boca do covil. */
    function pins() {
      const out = groups.filter(gr => gr.kind !== 'ambush').map(gr => ({ x: gr.x, icon: gr.Q.icon, tip: `Missão: ${gr.S.name}`, cls: 'rd-pin--quest' }));
      for (const sp of Game.caveSpots(trip.from, trip.to)) { const S = Game.unlockStep(state, sp.id); if (S && S.kind === 'door') out.push({ x: sp.x, icon: 'key', tip: `Missão: ${S.name}`, cls: 'rd-pin--quest' }); }
      return out;
    }
    function tracker() { return Game.unlockGoals(state).filter(q => q.here).map(q => ({ icon: q.icon, name: `${q.name} · ${q.step + 1}/${q.of}`, text: q.goal })); }
    const charging = () => groups.some(gr => gr.mode === 'alert' || gr.mode === 'charge');
    const hidden = () => groups.filter(gr => gr.mode === 'hide').map(gr => gr.foe.pup);
    return { update, near, use, hit, pups, charging, hidden, drawBack, drawFront, lights, pins, tracker, rebuild, door, exit() { groups = []; }, get groups() { return groups; }, reset() { busy = false; } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
