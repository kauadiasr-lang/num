/* Jornadas na estrada — a parte que se vê e se usa (a regra mora em src/game/journey.js).
 * Só o capítulo da vez existe no mundo, no ponto dele: a pista é uma peça parada na beira da estrada (carroça, acampamento frio,
 * marco derrubado, baú arrombado) com um brilho dourado; o vigia espera de pé no meio da estrada, com a fogueira atrás, e só
 * luta se for desafiado; o capanga da emboscada fica escondido no mato e sai correndo pelas costas de quem passou (luta
 * obrigatória: ele golpeia primeiro, como o salteador). O mandante não aparece aqui: espera no fundo do covil (src/scenes/cave.js).
 * Mesmo contrato do controlador de encontros (src/scenes/encounters.js), para a estrada usar os dois como se fossem um só
 * (AoB.Journey.join): update, near, use, hit, pups, charging, drawBack, drawFront, lights, pins, tracker, exit. */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const CHARGE_SPD = 520;          // o mesmo fôlego do salteador: corre mais que o herói correndo (370)

  AoB.Journey = {};
  /** o = { state, hero, G: { WALK, NPC_Y, PROP }, say, stop, fight, save, refresh, changed, isNight } */
  AoB.Journey.make = function (o) {
    const { state, hero, G } = o, UI = AoB.UI, D = AoB.Data, Game = AoB.Game, R = AoB.Render, EP = R.EncProps, J = Game.JOURNEY;
    const trip = state.world.road, L = Game.roadLayout(trip.from, trip.to);
    let groups = [], t = 0, busy = false;

    function pupAt(def, x, facing) {
      const p = new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: def.offhand }), facing, scale: def.look.scale || 1 });
      p.driven = true; p.x = p.px = p.tx = x; p.y = G.NPC_Y + 6; p.setState('idle'); return p;
    }
    const PROPS = { cart: b => EP.P.cart(b, true), camp: b => EP.P.camp(b, true), ruins: b => EP.P.ruins(b), chest: () => EP.P.chest(true) };
    function build() {
      groups = Game.journeyStops(state, trip.from, trip.to).map(s => {
        const JD = D.journeys[s.city], C = JD.ch[s.ch], b = Game.biomeAt(L, s.x), gr = { city: s.city, ch: s.ch, x: s.x, JD, C, b, foe: null, mode: 'calm', greeted: false, react: 0 };
        if (s.ch === 0) gr.prop = () => (PROPS[C.prop] || PROPS.ruins)(b);
        else if (s.ch === 1) { const def = Game.journeyFoe(state, s.city, 1); gr.foe = { def, pup: pupAt(def, s.x, -1) }; gr.camp = () => EP.P.camp(b, true); gr.mode = 'stand'; }
        else { const def = Game.journeyFoe(state, s.city, 2), spent = Game.journeyAmbushSpent(state, s.city);   // perdeu a emboscada nesta viagem: ele espera de pé
          gr.foe = { def, pup: pupAt(def, s.x, -1) }; gr.prop = () => EP.P.bush(b); gr.mode = spent ? 'stand' : 'hide'; gr.greeted = spent; }
        return gr;
      });
    }
    build();
    const rebuild = () => { build(); o.changed && o.changed(); };
    const shout = (pup, name, text) => o.say(pup, name, text);
    const chap = gr => `${gr.JD.name} · capítulo ${gr.ch + 1} de ${J.CH}`;

    // ---------- passo ----------
    function startFight(def) {
      if (busy || UI.stack.length || AoB.Engine.busy) return; busy = true; o.fight(def);
    }
    function update(dt) {
      t += dt; if (UI.stack.length) return;
      for (const gr of groups) {
        if (!gr.foe) continue; const p = gr.foe.pup, dx = hero.x - p.x, d = Math.abs(dx), s = Math.sign(dx) || p.facing;
        if (d > 2600 && gr.mode !== 'alert' && gr.mode !== 'charge') continue;
        p.update(dt);
        if (gr.mode === 'stand') {                  // o vigia: olha para quem chega e avisa uma vez, de longe
          if (d < 700) p.facing = s;
          // o vigia só firma o pé e mostra a arma (equip): o som de aviso de golpe pesado ficaria mentindo, ele não ataca sozinho
          if (!gr.greeted && d < 520) { gr.greeted = true; shout(p, gr.foe.def.name, gr.C.line); AoB.Audio.play('equip', { vol: 0.45, rate: 0.9 }); AoB.Audio.play('step_dirt', { vol: 0.35, delay: 0.1 }); }
          continue;
        }
        if (gr.mode === 'hide') {                   // no mato: sai pelas costas de quem acabou de passar (ou de quem chegou perto demais)
          if ((dx > 150 && dx < 700) || d < 120) {
            gr.mode = 'alert'; gr.react = 0.4; p.facing = s; p.setState('idle');
            AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('step_grass', { vol: 0.5, delay: 0.1 }); AoB.Audio.play('telegraph', { vol: 0.55, delay: 0.15 }); AoB.Audio.play('swing_heavy', { vol: 0.3, delay: 0.25, rate: 0.8 });
            shout(p, gr.foe.def.name, gr.C.line); if (!UI.stack.length) UI.banner('Emboscada!', `${gr.JD.name}: o primeiro golpe é dele`, { kind: 'red', ms: 1500 });
          }
          continue;
        }
        p.facing = s;
        if (gr.mode === 'alert') { if ((gr.react -= dt) > 0) continue; gr.mode = 'charge'; }
        if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += s * Math.min(CHARGE_SPD * dt, Math.max(0, d - 50)); p.tx = p.x; p.t += dt * 0.7;
        if (d < 70 && !UI.stack.length) startFight(gr.foe.def);
      }
    }

    // ---------- quem está perto ----------
    function near() {
      const hx = hero.x; let best = null, bd = 1e9;
      const cand = (d, r, n) => { if (d < r && d < bd) { bd = d; best = n; } };
      for (const gr of groups) {
        if (gr.ch === 0) cand(Math.abs(hx - gr.x), 150, { j: true, gr, kind: 'clue', lab: 'Examinar', name: gr.C.name, ax: gr.x, ay: G.PROP - 130 });
        if (gr.foe && gr.mode === 'stand') cand(Math.abs(hx - gr.foe.pup.x), 110, { j: true, gr, kind: 'foe', lab: 'Desafiar', name: gr.foe.def.name, pup: gr.foe.pup });
      }
      return best;
    }
    function hit(wx, wy) {
      for (const gr of groups) {
        if (gr.foe && gr.mode !== 'hide') { const p = gr.foe.pup; if (Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6) return p.x; }
        if (gr.ch === 0 && Math.abs(wx - gr.x) < 110 && wy > G.PROP - 200 && wy < G.PROP + 20) return gr.x;
      }
      return null;
    }

    // ---------- usar ----------
    function pay(p) {
      if (!p) return; const bits = [];
      if (p.gold) bits.push(`+${p.gold} ouro`); if (p.xp) bits.push(`+${p.xp} XP`); for (const id of p.items) bits.push(D.item(id).name);
      AoB.Audio.play('coin_big', { vol: 0.55 }); AoB.Audio.play('reveal_uncommon', { vol: 0.4, delay: 0.12 });
      UI.toast(`${p.name}: ${bits.join(' · ')}`, { icon: 'scroll', kind: 'good' });
      if (p.levels && p.levels.length) { AoB.Audio.play('levelup', { vol: 0.7, delay: 0.2 }); UI.banner('Nível ' + state.hero.level, 'Pontos para distribuir na Ficha', { kind: 'gold', ms: 1800 }); }
      else if (p.next) UI.banner(`Capítulo ${p.ch + 2} de ${J.CH}`, p.next, { kind: 'gold', ms: 2400 });
      o.refresh();
    }
    async function use(n) {
      if (!n || busy || UI.stack.length || AoB.Engine.busy) return;
      const gr = n.gr; o.stop(n.pup ? n.pup.x : gr.x);
      if (n.kind === 'clue') {
        AoB.Audio.play('shuffle', { vol: 0.5 }); AoB.Audio.play('reveal_uncommon', { vol: 0.35, delay: 0.1 });
        const ch = await AoB.Enc.ask({ title: gr.C.name, icon: gr.JD.icon, text: gr.C.text, note: `${chap(gr)}. Paga ${Game.lvlPct(J.XP[0])}% de um nível e ouro.`,
          options: [{ id: 'go', label: 'Seguir a pista', icon: 'search', primary: true, sfx: 'none' }] });
        if (ch !== 'go' || AoB.Engine.sceneId !== 'road') return;
        const p = Game.journeyClue(state, gr.city); if (!p) return; o.save(); rebuild(); pay(p);
        return;
      }
      if (n.kind === 'foe') {
        const d = gr.foe.def; AoB.Audio.play('equip', { vol: 0.5 });
        const ch = await AoB.Enc.ask({ title: d.name, icon: 'sword', who: d.name, text: d.line, note: `${d.title}, nível ${d.level}. ${chap(gr)}: vencer paga ${Game.lvlPct(J.XP[gr.ch])}% de um nível, além da luta.`,
          options: [{ id: 'go', label: 'Lutar', icon: 'sword', primary: true }, { id: 'no', label: 'Agora não', icon: 'retreat', quiet: true }] });
        if (ch === 'go' && AoB.Engine.sceneId === 'road') startFight(d);
      }
    }

    // ---------- desenho ----------
    function drawBack(c, vl, vr) {
      for (const gr of groups) {
        const x = gr.x; if (x < vl - 300 || x > vr + 300) continue;
        if (gr.camp) { EP.stamp(c, gr.camp(), x + 130, G.PROP); EP.flame(c, x + 130, G.PROP - 8, t, 0.85); }
        if (gr.prop) EP.stamp(c, gr.prop(), x, G.PROP);
        if (gr.ch === 0) { EP.halo(c, x, G.PROP - 60, 120, 'rgba(255,214,120,.8)', 0.22 + 0.12 * Math.sin(t * 2.2)); EP.sparkle(c, x + 18, G.PROP - 70, t, '#ffe7a0', 0.9); }
      }
    }
    function drawFront(c, vl, vr) {
      for (const gr of groups) {
        if (gr.ch === 0) { if (gr.x > vl - 60 && gr.x < vr + 60) EP.alert(c, gr.x, G.PROP - 170 + Math.sin(t * 2.4) * 4, 'quest', 0, t); continue; }
        const p = gr.foe && gr.foe.pup; if (!p || p.x < vl - 60 || p.x > vr + 60) continue;
        const hy = p.y - p.height - 30;
        if (gr.mode === 'alert' || gr.mode === 'charge') EP.alert(c, p.x, hy, '!', 1, t);
        else if (gr.mode === 'stand') EP.alert(c, p.x, hy + Math.sin(t * 2.4) * 4, 'quest', 0, t);
      }
    }
    function lights(arr) { if (!o.isNight() && state.world.weather !== 'rain') return; for (const gr of groups) if (gr.camp) arr.push({ x: gr.x + 130, y: G.PROP - 40, r: 230, a: 0.9 }); }
    function pups(hx, out) { out = out || []; for (const gr of groups) if (gr.foe && gr.mode !== 'hide' && (Math.abs(gr.foe.pup.x - hx) < 2000 || gr.mode === 'charge' || gr.mode === 'alert')) out.push(gr.foe.pup); return out; }
    /** Alfinetes: a parada da vez de cada jornada e, no capítulo do covil, a boca do covil onde o mandante espera. */
    function pins() {
      const out = groups.map(gr => ({ x: gr.x, icon: gr.JD.icon, tip: `Jornada: ${gr.C.name}`, cls: 'rd-pin--quest' }));
      for (const city of [trip.from, trip.to]) {
        const j = Game.journeyOf(state, city); if (!j || j.ch !== J.CH - 1) continue;
        const sp = Game.caveSpots(trip.from, trip.to).find(s => s.id === D.cityBiome[city]); if (sp) out.push({ x: sp.x, icon: 'crown', tip: `Jornada: ${D.journeys[city].villain.name} espera no fundo do covil`, cls: 'rd-pin--quest' });
      }
      return out;
    }
    function tracker() { return Game.journeyGoals(state).filter(q => q.here).map(q => ({ icon: q.icon, name: `${q.name} · ${q.ch + 1}/${J.CH}`, text: q.goal })); }
    // o capanga em investida: portão e covil esperam a luta (a emboscada não vira fuga)
    const charging = () => groups.some(gr => gr.mode === 'alert' || gr.mode === 'charge');
    return { update, near, use, hit, pups, charging, drawBack, drawFront, lights, pins, tracker, rebuild, exit() { groups = []; }, get groups() { return groups; }, reset() { busy = false; } };
  };

  /** Os encontros, as jornadas e as missões dos covis trancados (src/scenes/unlock.js) da estrada como um controlador só (a cena
   *  chama um, todos respondem). O resto do controlador de encontros (rebuild, split, groups… que a cena e os testes usam) continua
   *  igual: o objeto herda dele. As paradas das jornadas e das missões ficam longe dos encontros (reservadas no plano da viagem). */
  AoB.Journey.join = function (enc, jr, un) {
    const xs = [jr, un].filter(Boolean);
    return Object.assign(Object.create(enc), {
      update: (dt, vx, run) => { enc.update(dt, vx, run); for (const x of xs) x.update(dt, vx, run); },
      near: () => { for (const x of xs) { const n = x.near(); if (n) return n; } return enc.near(); },
      use: n => (n && n.u && un ? un.use(n) : n && n.j && jr ? jr.use(n) : enc.use(n)),
      hit: (wx, wy) => { for (const x of xs) { const a = x.hit(wx, wy); if (a != null) return a; } return enc.hit(wx, wy); },
      pups: (hx, out) => { out = enc.pups(hx, out); for (const x of xs) out = x.pups(hx, out); return out; },
      charging: () => enc.charging() || xs.some(x => x.charging()),
      hidden: () => xs.reduce((a, x) => (x.hidden ? a.concat(x.hidden()) : a), enc.hidden()),
      drawBack: (c, vl, vr) => { enc.drawBack(c, vl, vr); for (const x of xs) x.drawBack(c, vl, vr); },
      drawFront: (c, vl, vr) => { enc.drawFront(c, vl, vr); for (const x of xs) x.drawFront(c, vl, vr); },
      lights: arr => { enc.lights(arr); for (const x of xs) x.lights(arr); },
      pins: () => xs.reduce((a, x) => a.concat(x.pins()), []).concat(enc.pins()),
      tracker: () => xs.reduce((a, x) => a.concat(x.tracker()), []).concat(enc.tracker()),
      exit: () => { enc.exit(); for (const x of xs) x.exit(); },
      reset: () => { enc.reset(); for (const x of xs) x.reset(); },
      enc, jr, un,
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
