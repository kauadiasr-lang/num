/* As rondas da Ordem da Vigília na praça: a Guardiã (só de noite) e as três rondas. A regra fica em src/game/order.js; aqui se
 * anda, se olha e se aperta. A praça (src/scenes/plaza.js) chama update/figs/drawBack/drawTop/near e não sabe o que é uma ronda. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, el = AoB.el, { clamp } = AoB;
  const GUARD_X = 5120;                                  // entre o Mercado Arcano e o Mestre de Estilos
  const LAMP_X = [2750, 3420, 4060, 4840, 5700];
  const HOOD_X = [3300, 4100, 4950, 5860];
  const SPOT_X = [2900, 1470, 900], ESC_FROM = 3300, ESC_TO = 450;
  const SHADE_SPD = 170, SNUFF_T = 1.4, FLEE_AT = 140, ESC_SPD = 140, ESC_NEAR = 420;

  function make(o) {
    const { state, hero, say, fight, save } = o, R = AoB.Render, P = R.Plaza, Art = R.OrderArt, UI = AoB.UI;
    const figs = [];
    let t = 0, R_ = null, pend = null, shade = null, esc = null, hoods = [], flash = 0, hidden = 3, night = null, warnT = 0;
    const isNight = () => Game.nightKey(state) !== null;
    const member = () => state.hero.lineage === 'luz';
    const sfx = (id, opt) => AoB.Audio.play(id, opt);

    // ---------- a Guardiã ----------
    const guard = (() => {
      const G = D.orderGuardian, pup = new R.Puppet({ look: G.look, origin: 'humano', equip: { cls: 'fist', body: 'medium', bodyTier: 1, head: -1 }, facing: -1, scale: 0.97 });
      pup.driven = true; pup.x = pup.px = pup.tx = GUARD_X; pup.y = P.NPC_Y; return pup;
    })();
    const speaker = pup => ({ x: pup.x, y: pup.y, height: pup.height });
    const gName = () => `${D.orderGuardian.name}, ${D.orderGuardian.title}`;

    function shadePup(x) {
      const pup = new R.Puppet({ look: Object.assign({ sex: 'm', hairStyle: 1, scale: 1 }, Game.VIGIL_SHADE), origin: 'elfo', equip: AoB.Render.equipLook({ weapon: `w_dagger_${Game.tierOf(state.hero.level)}`, body: null, head: null, offhand: null }), facing: hero.x >= x ? 1 : -1, scale: 0.95 });
      pup.driven = true; pup.x = pup.px = pup.tx = x; pup.y = P.WALK - 4; return pup;
    }
    function escortPup(x) {
      const E = D.orderEscorts.find(e => e.name === R_.escort) || D.orderEscorts[0];
      const pup = new R.Puppet({ look: Object.assign({ scale: 1 }, E.look), origin: 'humano', equip: { cls: 'fist', body: 'light', head: -1 }, facing: -1, scale: 0.93 });
      pup.driven = true; pup.x = pup.px = pup.tx = x; pup.y = P.WALK + 6; return pup;
    }

    // ---------- montar a ronda em curso ----------
    function build() {
      R_ = Game.rondaCurrent(state); night = Game.nightKey(state);
      shade = null; esc = null; hoods = []; pend = null; hidden = 3; flash = 0;
      if (!R_) return;
      if (R_.type === 'escolta') { esc = { pup: escortPup(R_.x || ESC_FROM), passed: SPOT_X.map(x => (R_.x || ESC_FROM) <= x), cats: [] }; }
      if (R_.type === 'reflexo') hoods = HOOD_X.map((x, i) => ({ x, y: P.NPC_Y + 8, i, t: i, facing: i % 2 ? -1 : 1, height: 146, draw(c) { Art.hooded(c, this); } }));
      // recarregou no meio do aperto: a sombra ainda está ali, e a luta volta sozinha
      if (R_.stage === 'fight') { if (R_.type !== 'reflexo') shade = { pup: shadePup(hero.x + 240), mode: 'wait' }; engage(1.6); }
    }
    function engage(delay) {
      pend = { t: delay };
      const def = Game.rondaFoe(state); if (!def) { pend = null; return; }
      sfx('telegraph', { vol: 0.55, rate: 0.8, caption: false });        // o balão da própria sombra já diz
      const who = R_.type === 'reflexo' ? hoods[R_.vamp] : shade && shade.pup;
      if (who) say(speaker(who), def.name, def.intro);
    }
    const shadeAppear = x => { shade = { pup: shadePup(x), mode: 'wait' }; sfx('whoosh', { vol: 0.45, rate: 0.6 }); };

    // ---------- começar ----------
    function start() {
      const r = Game.rondaStart(state); if (!r) return;
      save(); build();
      const G = D.orderGuardian, lines = {
        lampioes: 'Cinco lampiões, rua abaixo e rua acima. Acenda todos. Se vir a sombra, vá para cima dela.',
        escolta: `${R_.escort} está perto da Arena, sem coragem de atravessar. Leve até o Portão. Olhe as vielas antes de passar.`,
        reflexo: 'Quatro encapuzados. Um deles não devia estar vivo. Você tem dois clarões: gente faz sombra, ele não.',
      };
      say(speaker(guard), G.name, lines[R_.type]); sfx('reveal', { vol: 0.5 });
      UI.banner(D.orderRounds[R_.type].name, 'Ronda da Ordem', { kind: 'gold', ms: 1500 });
    }
    function talkGuardian() {
      if (AoB.Tips) AoB.Tips.done('order');              // o aviso de primeira vez já cumpriu o papel
      hero.setState('idle'); hero.facing = guard.x >= hero.x ? 1 : -1; guard.facing = -hero.facing;
      if (!member()) { say(speaker(guard), D.orderGuardian.name, 'A Ordem só caminha com quem atravessou a noite do rito. O templo fica no Mercado Arcano.'); sfx('ui_click', { vol: 0.4, rate: 0.8 }); return; }
      sfx('ui_open', { vol: 0.45 });
      o.openPanel({ guardian: true, onStart: start });
    }

    // ---------- conclusão ----------
    function celebrate(out) {
      if (!out || !out.tears) return;
      sfx('reveal_legend', { vol: 0.7 });
      UI.banner('Ronda concluída', `+${out.tears} Lágrimas de Vigília`, { kind: 'gold', ms: 2200 });
      if (out.rankUp) g.setTimeout(() => { if (AoB.Engine.sceneId === 'plaza') { UI.banner('Patente: ' + D.orderRanks[out.rank].name, out.wings ? 'A Ordem lhe deu asas' : 'A loja da Ordem cresceu', { kind: 'gold', ms: 2400 }); sfx('level_up', { vol: 0.6 }); } }, 2500);
      save(); o.refresh();
    }

    // ---------- ações de cada ronda ----------
    function light(i) {
      const res = Game.rondaLight(state, i); if (!res.ok) return;
      hero.setState('idle'); hero.facing = LAMP_X[i] >= hero.x ? 1 : -1; hero.attack('thrust', { speed: 1.2 });
      sfx('fire', { vol: 0.5, rate: 1.1 + i * 0.06 }); flash = 0.5; save();
      if (res.all) { shadeAppear(clamp(hero.x + (hero.x > 4500 ? -260 : 260), 200, P.WORLD_W - 200)); engage(1.4); }
    }
    function check(i) {
      const res = Game.rondaCheck(state, i); if (!res.ok) return;
      hero.setState('idle'); hero.facing = SPOT_X[i] >= hero.x ? 1 : -1; flash = 0.6; save();
      if (res.found) { shadeAppear(SPOT_X[i] - 20); engage(1.3); }
      else { sfx('ui_click', { vol: 0.5, rate: 1.5 }); say({ x: SPOT_X[i], y: P.WALK - 4, height: 60 }, 'Viela', 'Miau. Só o gato.'); }
    }
    function pulse(i) {
      const res = Game.rondaPulse(state, i); if (!res.ok) return false;
      flash = 0.7; sfx('dawn', { vol: 0.4, rate: 1.6 }); save();
      say({ x: hoods[i].x, y: hoods[i].y, height: hoods[i].height + 64 }, 'O clarão', res.vamp ? 'A parede fica inteira iluminada atrás do capuz. Nenhuma sombra.' : 'A sombra do capuz aparece na parede. É gente.');
      return true;
    }
    function accuse(i) {
      const res = Game.rondaAccuse(state, i); if (!res.ok) return;
      save();
      if (res.right) { engage(1.5); return; }
      sfx('ui_deny', { vol: 0.6 }); UI.banner('Era gente', 'O vampiro fugiu na confusão. A ronda desta noite se perdeu.', { kind: 'bad', ms: 2400 });
      say(speaker(hoods[i]), 'Encapuzado', 'Eu?! Vim só buscar pão. Olhe lá: alguém acabou de pular o muro!');
      hoods = []; R_ = null;
    }
    /** A conversa com um encapuzado: ouvir, gastar um clarão ou apontar. */
    function hoodPanel(i) {
      hero.setState('idle'); hero.facing = hoods[i].x >= hero.x ? 1 : -1; hoods[i].facing = -hero.facing;
      sfx('ui_open', { vol: 0.45 });
      const box = el('div', { class: 'stack' }); let h = null;
      const draw = () => {
        if (!R_) return;
        box.innerHTML = '';
        box.append(el('p', { class: 'prose' }, '“' + R_.lines[i] + '”'));
        if (R_.seen[i]) box.append(el('p', { class: 'ronda-seen' }, UI.chip(i === R_.vamp ? 'skull' : 'check', i === R_.vamp ? 'Sem sombra na parede' : 'Fez sombra na parede', i === R_.vamp ? 'chip--bad' : 'chip--good')));
        box.append(el('div', { class: 'row ronda-act' },
          UI.btn(`Clarão da lanterna (${R_.pulses})`, { variant: 'ghost', icon: 'sun', sfx: 'none', disabled: !!R_.seen[i] || R_.pulses <= 0, why: R_.seen[i] ? 'Este você já viu.' : 'Acabaram os clarões.', onClick: () => { h.close(); pulse(i); } }),
          UI.btn('É o vampiro', { variant: 'danger', icon: 'fang', onClick: () => { h.close(); accuse(i); } })));
      };
      h = UI.open({ id: 'ronda_hood', title: 'Encapuzado', icon: 'eye', width: '28rem', cls: 'panel--small', body: box }); draw();
    }

    // ---------- o que dá para usar ----------
    /** O alvo da ronda mais perto do herói, ou null. → { d, label, name, x, top, act } */
    function near() {
      if (pend) return null;
      let best = null; const offer = (d, max, x, top, label, name, act) => { if (d < max && (!best || d < best.d)) best = { d, x, top, label, name, act }; };
      if (isNight()) offer(Math.abs(hero.x - guard.x), 84, guard.x, guard.y - guard.height - 16, 'Falar', gName(), talkGuardian);
      if (R_ && R_.stage === 'go') {
        if (R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (!R_.lit[i]) offer(Math.abs(hero.x - x), 80, x, P.WALK - 150, 'Acender', 'Lampião da Ordem', () => light(i)); });
        if (R_.type === 'escolta') SPOT_X.forEach((x, i) => { if (!R_.checked[i] && !esc.passed[i]) offer(Math.abs(hero.x - x), 90, x, P.WALK - 150, 'Iluminar', 'Viela escura', () => check(i)); });
        if (R_.type === 'reflexo') hoods.forEach((f, i) => offer(Math.abs(hero.x - f.x), 70, f.x, f.y - f.height - 14, 'Falar', 'Encapuzado', () => hoodPanel(i)));
      }
      return best;
    }
    /** Toque/clique na rua: um alvo da ronda sob o dedo → { x, act } (a praça anda até lá e aciona), ou null. */
    function pointer(wx, wy) {
      if (pend) return null;
      const hit = (x, y, h, act, gap) => (Math.abs(wx - x) < 40 && wy > y - h - 30 && wy < y + 10 ? { x: x - Math.sign(x - hero.x || 1) * gap, act } : null);
      if (isNight()) { const h = hit(guard.x, guard.y, guard.height, talkGuardian, 50); if (h) return h; }
      if (!R_ || R_.stage !== 'go') return null;
      let out = null;
      if (R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (!out && !R_.lit[i]) out = hit(x, P.WALK, 130, () => light(i), 44); });
      if (R_.type === 'escolta') SPOT_X.forEach((x, i) => { if (!out && !R_.checked[i] && !esc.passed[i]) out = hit(x, P.WALK, 120, () => check(i), 50); });
      if (R_.type === 'reflexo') hoods.forEach((f, i) => { if (!out) out = hit(f.x, f.y, f.height, () => hoodPanel(i), 46); });
      return out;
    }

    // ---------- passo ----------
    function stepShade(dt) {
      if (R_.type !== 'lampioes' || R_.stage !== 'go') return;
      if (!shade) {
        hidden -= dt; if (hidden > 0) return;
        const lit = LAMP_X.map((x, i) => i).filter(i => R_.lit[i]); if (!lit.length) return;
        const i = lit.sort((a, b) => Math.abs(LAMP_X[b] - hero.x) - Math.abs(LAMP_X[a] - hero.x))[0];
        const side = LAMP_X[i] >= hero.x ? 1 : -1;
        shade = { pup: shadePup(LAMP_X[i] + side * 380), mode: 'walk', i, p: 0, a: 0 };
        sfx('gasp', { vol: 0.3, rate: 0.55, caption: '[Uma sombra vem atrás de um lampião aceso]' });
        return;
      }
      const s = shade, pup = s.pup;
      if (s.mode === 'flee') { s.p += dt; s.a = Math.max(0, 1 - s.p / 0.4); if (s.p >= 0.4) { shade = null; hidden = 3.5; } return; }
      s.a = Math.min(1, s.a + dt * 3);
      if (Math.abs(hero.x - pup.x) < FLEE_AT) { s.mode = 'flee'; s.p = 0; sfx('whoosh', { vol: 0.5, rate: 1.3 }); return; }
      if (s.mode === 'walk') {
        const dx = LAMP_X[s.i] - pup.x; pup.facing = Math.sign(dx) || 1;
        if (Math.abs(dx) > 34) { pup.x += Math.sign(dx) * SHADE_SPD * dt; pup.tx = pup.x; if (pup.state !== 'walk') pup.setState('walk', { dir: 1 }); }
        else { s.mode = 'snuff'; s.p = 0; pup.setState('idle'); sfx('telegraph', { vol: 0.4, rate: 1.25, caption: '[A sombra sopra um lampião]' }); }
      } else if (s.mode === 'snuff') {
        s.p += dt; if (s.p < SNUFF_T) return;
        if (Game.rondaSnuff(state, s.i)) { sfx('whoosh', { vol: 0.55, rate: 0.55 }); say({ x: LAMP_X[s.i], y: P.WALK, height: 120 }, 'Lampião', 'A sombra apagou.'); save(); }
        s.mode = 'flee'; s.p = 0;
      }
    }
    function stepEscort(dt) {
      const pup = esc.pup, gap = Math.abs(hero.x - pup.x);
      const going = !pend && R_.stage !== 'fight' && gap < ESC_NEAR && pup.x > ESC_TO;
      if (going) { pup.x -= ESC_SPD * dt; pup.tx = pup.x; pup.facing = -1; if (pup.state !== 'walk') pup.setState('walk', { dir: 1 }); pup.t += dt * (ESC_SPD / 210 - 1); R_.x = pup.x; }
      else if (pup.state === 'walk') pup.setState('idle');
      warnT -= dt;
      if (!going && R_.stage !== 'fight' && pup.x > ESC_TO && gap > ESC_NEAR + 80 && warnT <= 0) { warnT = 7; say(speaker(pup), R_.escort, 'Não me deixe aqui no escuro!'); sfx('gasp', { vol: 0.3, caption: false }); }
      if (R_.stage === 'go') SPOT_X.forEach((x, i) => {
        if (pend || esc.passed[i] || pup.x > x + 40) return;
        esc.passed[i] = true;
        if (Game.rondaPass(state, i)) { shadeAppear(pup.x - 120); save(); engage(1.2); say(speaker(pup), R_.escort, 'Ali! Na viela!'); }
      });
      if (R_.stage === 'arrive' && pup.x <= ESC_TO) {
        const name = R_.escort, sex = R_.sex; R_.x = pup.x; const out = Game.rondaArrive(state);
        say(speaker(pup), name, `Cheguei. ${sex === 'f' ? 'Obrigada' : 'Obrigado'}. Acendo uma vela por você.`); R_ = null; esc.done = 4; celebrate(out);
      }
    }
    function update(dt) {
      t += dt; flash = Math.max(0, flash - dt);
      if (isNight()) guard.update(dt);
      if (Math.abs(hero.x - guard.x) < 420 && Math.abs(hero.x - guard.x) > 14) guard.facing = Math.sign(hero.x - guard.x);
      // a noite virou (dormiu na taverna) ou a ronda ficou para trás
      if (R_ && (Game.nightKey(state) !== night || !Game.rondaCurrent(state))) { build(); if (!R_) UI.toast && UI.toast('A ronda daquela noite ficou para trás.', { icon: 'moon', kind: 'warn' }); }
      if (R_) {
        stepShade(dt);
        if (R_ && esc) stepEscort(dt);
        for (const f of hoods) f.t += dt;
      }
      if (esc) { esc.pup.update(dt); if (esc.done !== undefined) { esc.done -= dt; if (esc.done <= 0) esc = null; } }
      if (shade) { shade.pup.update(dt); if (shade.mode === 'wait') shade.pup.facing = Math.sign(hero.x - shade.pup.x) || 1; }
      if (pend) {
        pend.t -= dt;
        if (pend.t <= 0 && !UI.stack.length && !AoB.Engine.busy) { pend = null; const def = Game.rondaFoe(state); if (def) fight(def); }
      }
    }

    // ---------- desenho ----------
    /** Quem entra na lista de bonecos da praça (ordenada pela altura do pé). */
    function pups(list) {
      figs.length = 0;
      if (isNight()) figs.push(guard);
      if (esc) figs.push(esc.pup);
      for (const f of hoods) figs.push(f);
      if (shade && shade.mode !== 'flee') figs.push(shade.pup);
      for (const f of figs) list.push(f);
    }
    /** Antes dos bonecos (leva o escuro da noite por cima): vielas, lampiões, a sombra na parede. */
    function drawBack(c, vl, vr) {
      if (!R_) return;
      const see = x => x > vl - 120 && x < vr + 120;
      if (R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (see(x)) Art.post(c, x, P.WALK - 16, !!R_.lit[i], t); });
      if (R_.type === 'escolta') SPOT_X.forEach((x, i) => { if (!see(x)) return; Art.alcove(c, x, P.WALK - 18); if (R_.checked[i] && i !== R_.spot) Art.cat(c, x - 14, P.WALK - 20, t); });
      if (R_.type === 'reflexo') hoods.forEach((f, i) => { if (see(f.x) && R_.seen[i]) Art.wall(c, f, i !== R_.vamp, 1); });
    }
    /** Depois da noite: o que brilha e os sinais. */
    function drawTop(c, vl, vr) {
      const see = x => x > vl - 120 && x < vr + 120, bob = AoB.Settings.get('reduceMotion') ? 0 : Math.sin(t * 3) * 3;
      if (isNight() && see(guard.x)) {
        const hx = guard.x + guard.facing * 24, hy = guard.y - guard.height * 0.42;
        Art.box(c, hx, hy, 0.8, true, t); Art.shine(c, hx, hy, 56, 0.6);
        if (member() && Game.rondaAvailable(state).ok && !state.world.ronda) Art.mark(c, guard.x, guard.y - guard.height - 34 + bob, '!');
      }
      if (R_) {
        if (R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (!see(x)) return; if (R_.lit[i]) Art.shine(c, x, P.WALK - 124, 74 + Math.sin(t * 8 + i) * 4, 0.75); else if (R_.stage === 'go') Art.mark(c, x, P.WALK - 196 + bob, '!'); });
        if (R_.type === 'escolta') { SPOT_X.forEach((x, i) => { if (see(x) && R_.stage === 'go' && !R_.checked[i] && !esc.passed[i]) Art.mark(c, x, P.WALK - 176 + bob, '?'); });
          if (see(esc.pup.x) && Math.abs(hero.x - esc.pup.x) > ESC_NEAR) Art.mark(c, esc.pup.x, esc.pup.y - esc.pup.height - 30 + bob, '!'); }
      }
      if (shade && shade.mode === 'snuff') Art.swirl(c, LAMP_X[shade.i], P.WALK - 124, shade.p / SNUFF_T, t);
      if (shade && shade.mode !== 'flee' && see(shade.pup.x)) { const a = shade.pup.anchor('head', 1); Art.shine(c, a.x + shade.pup.facing * 6, a.y + 8, 13, 0.55); }
      if (flash > 0) Art.shine(c, hero.x + hero.facing * 60, hero.y - 90, 240 * (1 - flash * 0.4), flash);
    }
    /** Buracos de luz que a ronda abre na camada da noite da praça (src/render/plaza.js). */
    const lightsBuf = [];
    function lights() {
      lightsBuf.length = 0;
      if (isNight()) lightsBuf.push({ x: GUARD_X, y: P.NPC_Y - 60, r: 130, a: 0.7 });
      if (R_ && R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (R_.lit[i]) lightsBuf.push({ x, y: P.WALK - 90, r: 150, a: 0.9 }); });
      if (R_ && R_.type === 'reflexo') hoods.forEach((f, i) => { if (R_.seen[i]) lightsBuf.push({ x: f.x + 26, y: f.y - 100, r: 170, a: 0.96 }); });
      return lightsBuf;
    }
    /** Linha do rastreador da praça. */
    function tracker() {
      if (!R_) return [];
      const def = D.orderRounds[R_.type];
      const text = R_.type === 'lampioes' ? (R_.stage === 'go' ? `Lampiões acesos: ${R_.lit.filter(Boolean).length} de ${R_.lit.length}` : 'A sombra está encurralada')
        : R_.type === 'escolta' ? (R_.stage === 'arrive' ? `Leve ${R_.escort} até o Portão` : `Leve ${R_.escort} até o Portão · olhe as vielas`)
          : `Clarões: ${R_.pulses} · descubra quem não tem sombra`;
      return [{ icon: def.icon, name: 'Ronda: ' + def.name, text }];
    }
    /** Onde estão as coisas da ronda (pontos na trilha do mapa da praça). */
    function pins() {
      const out = []; if (isNight() && member() && !state.world.ronda && Game.rondaAvailable(state).ok) out.push(GUARD_X);
      if (R_ && R_.type === 'lampioes') LAMP_X.forEach((x, i) => { if (!R_.lit[i]) out.push(x); });
      if (R_ && R_.type === 'escolta' && esc) out.push(Math.round(esc.pup.x / 60) * 60);
      if (R_ && R_.type === 'reflexo') HOOD_X.forEach(x => out.push(x));
      return out;
    }

    build();
    return { update, pups, drawBack, drawTop, lights, near, pointer, tracker, pins, start,
      qa: () => ({ ronda: state.world.ronda, guard: GUARD_X, lamps: LAMP_X, hoods: HOOD_X, spots: SPOT_X, shade: shade && { x: shade.pup.x, mode: shade.mode }, escort: esc && esc.pup.x, pend: pend && pend.t }) };
  }

  AoB.Ronda = { make, GUARD_X };
})(typeof window !== 'undefined' ? window : globalThis);
