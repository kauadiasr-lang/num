/* Andar montado nas cenas (estrada, praça e Floresta Ancestral) — um controlador por cena. A regra mora em src/game/mount.js e o
 * desenho em src/render/mount.js.
 *  - Montar/apear: {mount} (F, RT no controle, botão "Montar" no toque). Apeado, o animal segue o herói a uns passos; chamado longe,
 *    vem trotando e o herói sobe quando ele chega. Subir é um pulo curto (o boneco sai do chão até a sela), com o grito do bicho.
 *  - Velocidade: trote sem Correr, galope segurando Correr (a cena pede ride.speed(run) no lugar dos 210/370 a pé).
 *  - O passo do bicho vem da distância (o casco acompanha o chão) e o som também: o laço do casco muda de trote para galope e de tom
 *    com a velocidade; o lobo pisa macio (passos de pata, sem laço).
 *  - Ouvidos da estrada: ride.noisy() diz aos carniçais e bandos se o herói "corre" (cavalo sempre, cervo nunca, os outros galopando).
 *  - Faro (lobo): scent() recebe o que está escondido à frente e marca no mundo, com rosnado (uma vez por ameaça).
 *  - Marrada (carneiro): ram() é chamado por quem alcançou o herói; se a marrada da viagem está guardada, o bicho derruba quem
 *    chegou e a luta não acontece.
 *  - Voo (pégaso): galopando ele sobe; o fôlego (barrinha em pé atrás da cauda) acaba e ele desce. Breu (pantera): de noite.
 *    cover() diz às ameaças que não há o que ver nem alcançar.
 * Lugares: 'road', 'plaza', 'forest' e os dois de fora do mundo, 'ceu' (só o pégaso) e 'avesso' (só a pantera).
 * O herói continua sendo o mesmo boneco (hero): montado, hero.draw desenha bicho + cavaleiro (Mount.drawRider) e o estado do boneco
 * é 'ride'. A cena chama ride.step depois de mover o herói e põe ride.pups no desenho (o animal apeado). */
(function (g) {
  'use strict';
  const AoB = g.AoB, { clamp } = AoB;
  const FOLLOW = 110, REACH = 170, HOP = 0.28;
  // grito de cada bicho (montar, chamar) e o som do passo. cervo: sem gravação de cervo nas bibliotecas livres; o bufo do cavalo
  // mais agudo e baixinho fica no lugar (AUDIO.md, "Sons reaproveitados")
  const CRY = { cavalo: ['neigh', 0.5, 1], lobo: ['growl', 0.55, 1], carneiro: ['bleat', 0.55, 1], cervo: ['snort', 0.32, 1.45], pegaso: ['neigh', 0.45, 1.18], pantera: ['growl', 0.42, 0.72] };
  const HOOF = { cavalo: [1, 1], carneiro: [0.7, 1.22], cervo: [0.32, 1.12], pegaso: [0.75, 1.16] };      // [volume, tom] do laço de casco
  const PAW = { lobo: [0.22, 0.15, 1.35], pantera: [0.14, 0.09, 1.12] };                                   // [galope, trote, tom] dos passos de pata
  // o que se ouve ao tentar montar onde o seu bicho não entra, e ao tentar sem ter nenhum
  const LEFT = { ceu: 'Nas nuvens só o Pégaso pisa: o seu bicho ficou lá embaixo.', avesso: 'Deste lado só a Pantera anda: o seu bicho ficou na porta.' };
  const NONE = { ceu: 'Só o Pégaso anda aqui: a Estrebaria das Nuvens vende.', avesso: 'Só a Pantera anda aqui: ela segue quem acende os sete lumes.' };

  /** o = { state, hero, place ('road'|'plaza'|'forest'|'ceu'|'avesso'), y (o chão do animal), save(), toast? } */
  function make(o) {
    const { state, hero, place } = o, Game = AoB.Game, D = AoB.Data, R = AoB.Render, UI = AoB.UI, Au = AoB.Audio, C = AoB.cosmetic;
    let kind = null, on = false, gait = 0, p = 0, t = 0, hop = 0, growl = 0, stepN = 0, call = false, cryT = 0, idleT = C.float(8, 16), bonk = null;
    const pet = { x: hero.x, y: o.y, facing: hero.facing, p: 0, gait: 0, t: C.float(0, 5), height: 120 };
    const sensed = new Map();      // faro: ameaça → { x, y, t } (marca no mundo enquanto estiver perto)
    const orig = hero.draw.bind(hero);
    const flight = { alt: 0, stamina: 1, spent: false }; let landing = false, flapT = 0;
    // no celular o painel do herói é maior em relação à tela: voando na altura cheia o cavaleiro sumia atrás dele
    const altPx = () => { const a = flight.alt; return a * a * (3 - 2 * a) * (g.innerHeight < 520 ? 112 : Game.MOUNT.FLIGHT.H); };   // sobe e pousa macio
    const cover = () => (on ? Game.mountCover(state, flight.alt, place) : null);

    function sync() {
      kind = Game.mountHere(state, place);
      on = !!kind && !!state.hero.riding;
      if (on) { hero.setState('ride'); pet.x = hero.x; } else { if (hero.state === 'ride') hero.setState('idle'); bedsOff(); flight.alt = 0; landing = false; }
      if (kind) { pet.height = R.Mount.box(kind).h; pet.x = on ? hero.x : hero.x - hero.facing * FOLLOW; pet.facing = hero.facing; }
      button();
      return kind;
    }
    function button() {
      const b = g.document && g.document.getElementById('tb-mount'); if (!b) return;
      b.hidden = !kind; b.textContent = on ? 'Apear' : 'Montar'; b.setAttribute('aria-label', on ? 'Apear' : 'Montar');
    }
    function cry(vol) { const c = CRY[kind]; if (c) Au.play(c[0], { vol: c[1] * (vol || 1), rate: c[2] }); }

    function mountUp() {
      on = true; state.hero.riding = true; call = false; hop = HOP; hero.setState('ride'); pet.x = hero.x;
      cry(); Au.play('shuffle', { vol: 0.4, caption: false }); button(); if (o.save) o.save();
      if (AoB.Tips && AoB.Tips.first) g.setTimeout(() => { if (on) AoB.Tips.first('mount'); }, 900);       // o primeiro passeio: como galopar e apear
    }
    function getDown() {
      on = false; state.hero.riding = false; flight.alt = 0; landing = false; hero.setState('idle'); Au.play('step_dirt', { vol: 0.35 }); Au.play('shuffle', { vol: 0.3, caption: false });
      pet.x = hero.x + hero.facing * 6; pet.facing = hero.facing; pet.p = p; sensed.clear(); button(); bedsOff(); if (o.save) o.save();
    }
    /** {mount}: sobe se o bicho está perto; longe, chama (ele vem trotando e o herói sobe quando chegar); montado, apeia. */
    function toggle() {
      if (!kind) {
        const k = Game.mountOf(state);
        if (k && !Game.mountCanRide(k, place) && UI) UI.toast(place === 'forest' ? `${D.mounts[k].short} não entra na mata: ficou esperando na beira da trilha. Só o Cervo Branco anda aqui.` : LEFT[place] || 'Aqui não dá para montar.', { icon: 'leaf' });
        else if (!k && UI) UI.toast(NONE[place] || 'Você não tem montaria. Os estábulos das cidades vendem e alugam.', { icon: 'boot' });
        return false;
      }
      if (on) { if (flight.alt > 0.02) landing = true; else getDown(); return true; }     // no ar: primeiro pousa, depois apeia
      if (Math.abs(pet.x - hero.x) < REACH) { mountUp(); return true; }
      call = true; cry(0.6); return true;          // o bicho responde e vem (o herói sobe quando ele chega)
    }

    /** Velocidade montado (0 = a pé: a cena usa a dela). */
    const speed = run => (on ? Game.mountSpeed(kind, run) : 0);
    /** Depois que a cena moveu o herói: passo, som, estado do boneco e o animal apeado. vx = velocidade deste passo. */
    function step(dt, vx) {
      // o save mudou por fora (comprou, alugou ou trocou no estábulo, pelo guia, por outro painel): acerta sem depender de quem abriu
      { const want = Game.mountHere(state, place); if (want !== kind || (!!want && !!state.hero.riding) !== on) sync(); }
      t += dt; if (hop > 0) hop = Math.max(0, hop - dt); if (growl > 0) growl = Math.max(0, growl - dt * 0.8); if (cryT > 0) cryT -= dt;
      const M = kind && D.mounts[kind];
      if (on) {
        const a = Math.abs(vx); gait = a > M.trot + 1 ? 2 : a > 1 ? 1 : 0;
        if (vx) { const f = Math.sign(vx); if (f !== hero.facing) hero.facing = f; }
        if (hero.state !== 'ride') hero.setState('ride');
        hero.gait = gait; p += R.Mount.phaseStep(kind, a * dt, gait);
        pet.x = hero.x; pet.facing = hero.facing;
        if (M.fly) fly(dt); if (!on) return;
        if (flight.alt > 0.1) bedsOff(); else sound(dt, gait, a);
        if (M.veil && cover() === 'veil' && AoB.Tips && !UI.stack.length) AoB.Tips.first('mount_veil');
        // parado um tempo: o bicho se mexe (bufa, rosna baixo, bale)
        if (!gait && (idleT -= dt) <= 0) { idleT = C.float(10, 22); if (kind === 'cavalo' || kind === 'pegaso') Au.play('snort', { vol: 0.25 }); else if (kind !== 'cervo') cry(0.3); }
        return;
      }
      if (!kind) return;
      bedsOff();
      // apeado: segue o herói a FOLLOW passos (atrás de quem ele olha); chamado, vem até o herói e o herói sobe
      const goal = call ? hero.x : hero.x - hero.facing * FOLLOW, dx = goal - pet.x, far = Math.abs(dx);
      let v = 0;
      if (far > (call ? 18 : 30)) { v = Math.sign(dx) * Math.min(far > 500 || call ? M.gallop : far > 160 ? M.trot : 130, far / dt); pet.x += v * dt; pet.facing = Math.sign(dx) || pet.facing; }
      else if (Math.abs(hero.x - pet.x) < 200 && !call) pet.facing = Math.sign(hero.x - pet.x) || pet.facing;
      const a = Math.abs(v); pet.gait = a > M.trot + 1 ? 2 : a > 1 ? 1 : 0; pet.p += R.Mount.phaseStep(kind, a * dt, pet.gait); pet.t += dt;
      if (call && Math.abs(hero.x - pet.x) < 24) mountUp();
      // longe demais (teleporte de teste, volta da caverna): reaparece perto
      if (far > 2600) pet.x = hero.x - hero.facing * FOLLOW;
    }
    // ---------- voo ----------
    function fly(dt) {
      const before = flight.alt;
      Game.flightStep(flight, dt, gait >= 2 && !landing, place === 'ceu');
      if (flight.alt > 0 && !before) { Au.play('wings', { vol: 0.6 }); flapT = 0.5; if (AoB.Tips && !UI.stack.length) AoB.Tips.first('mount_fly'); }
      else if (flight.alt > 0.2 && (flapT -= dt) <= 0) { flapT = 0.57; Au.play('wings', { vol: 0.2, rate: 0.9 + C.float(-0.05, 0.05), caption: false }); }   // uma batida de asa por vez
      if (!flight.alt && before > 0) { Au.play('step_dirt', { vol: 0.35 }); if (landing) getDown(); }
    }
    // ---------- som do passo ----------
    function sound(dt, gt, a) {
      const W = PAW[kind];
      if (W) {         // pata: passo macio, um por pisada (2 por ciclo), sem laço de casco
        bedsOff(); if (!gt) return;
        const n = Math.floor(p / Math.PI); if (n !== stepN) { stepN = n; Au.play('step_dirt', { vol: gt >= 2 ? W[0] : W[1], rate: W[2] + C.float(-0.06, 0.06), caption: false }); }
        return;
      }
      const H = HOOF[kind] || HOOF.cavalo, M = D.mounts[kind];
      const trot = gt === 1 ? H[0] * 0.55 : 0, gal = gt >= 2 ? H[0] * 0.6 : 0;
      Au.bed('hoof_trot', trot, H[1] * clamp(a / M.trot, 0.75, 1.15));
      Au.bed('hoof_gallop', gal, H[1] * clamp(a / M.gallop, 0.85, 1.12));
    }
    function bedsOff() { if (Au.bed) { Au.bed('hoof_trot', 0); Au.bed('hoof_gallop', 0); } }

    /** Os ouvidos da estrada: true = o herói faz barulho de quem corre. vx = velocidade; running = segurando Correr a pé. */
    function noisy(vx, running) {
      if (!on) return running;
      if (cover()) return false;
      return Game.mountNoisy(kind, Math.abs(vx) > 1, gait >= 2);
    }
    /** Fator do relógio da estrada (montado, o do animal). */
    const hours = () => (on ? Game.mountHours(kind) : 1);

    /** Marrada: alguém alcançou o herói. Gasta a da viagem e devolve true (a cena não abre a luta e derruba quem chegou). */
    function ram(attacker) {
      if (!on || !Game.mountUseRam(state)) return false;
      hop = 0; Au.play('hit_heavy', { vol: 0.8 }); Au.play('bleat', { vol: 0.6, delay: 0.08 }); Au.play('slam', { vol: 0.4, delay: 0.05 });
      bonk = { x: (attacker.x + hero.x) / 2, y: attacker.y - 70, t: 0 };
      if (UI) UI.banner('Marrada!', 'O carneiro derrubou quem chegou. A próxima é só na outra viagem.', { kind: 'gold', ms: 1700 });
      if (AoB.Engine && AoB.Engine.shake) AoB.Engine.shake(0.5);
      if (o.save) o.save();
      return true;
    }
    /** Faro (lobo): list = [{ id, x, y }] do que está escondido. Marca o que estiver no alcance e rosna na primeira vez de cada um. */
    function scent(list) {
      const R0 = Game.mountScent(state); if (!R0) { sensed.clear(); return; }
      const seen = new Set();
      for (const s of list) {
        if (Math.abs(s.x - hero.x) > R0) continue; seen.add(s.id);
        if (!sensed.has(s.id)) {
          sensed.set(s.id, { x: s.x, y: s.y, t: 0 });
          if (cryT <= 0) { cryT = 3; growl = 1; Au.play('growl', { vol: 0.5 }); if (AoB.Tips && AoB.Tips.first) AoB.Tips.first('mount_scent'); }
        } else { const m = sensed.get(s.id); m.x = s.x; m.y = s.y; }
      }
      for (const id of Array.from(sensed.keys())) if (!seen.has(id)) sensed.delete(id);
    }
    /** As marcas do faro (patinha vermelha pulsando em cima de quem espera escondido) e a estrela da marrada. */
    function drawFront(c) {
      if (on && kind === 'pegaso' && place !== 'ceu' && flight.stamina < 0.999) breath(c);
      if (bonk) {                    // a pancada: estrela amarela que cresce e some em meio segundo
        bonk.t += 1 / 60; const k = bonk.t / 0.5; if (k >= 1) bonk = null;
        else { c.save(); c.translate(bonk.x, bonk.y); c.rotate(k * 0.6); c.scale(0.6 + k * 0.9, 0.6 + k * 0.9); c.globalAlpha = 1 - k * k; const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = i % 2 ? 11 : 30; pts.push(Math.cos(a) * r, Math.sin(a) * r); } c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = '#ffe07a'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1f170f'; c.stroke(); c.restore(); }
      }
      if (!sensed.size) return;
      for (const m of sensed.values()) {
        m.t += 1 / 60; const k = 0.85 + Math.sin(t * 5) * 0.12, x = m.x, y = m.y - 66;      // acima do "?" de quem está desconfiado
        c.save(); c.translate(x, y); c.scale(k, k); c.globalAlpha = Math.min(1, m.t * 3);
        c.beginPath(); c.arc(0, 0, 17, 0, 6.283); c.fillStyle = 'rgba(20,12,8,.72)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#d85a44'; c.stroke();
        c.fillStyle = '#f0c64a'; c.beginPath(); c.ellipse(0, 4, 6.5, 5.2, 0, 0, 6.283); c.fill();
        for (const [dx, dy] of [[-7, -3], [-2.5, -7.5], [2.5, -7.5], [7, -3]]) { c.beginPath(); c.ellipse(dx, dy, 2.4, 3, 0, 0, 6.283); c.fill(); }
        c.restore();
      }
    }
    /** O fôlego das asas: uma barrinha em pé atrás da cauda, na altura do bicho (some quando está cheia). Em cima do cavaleiro ela
     *  sumia atrás do painel do herói no celular. */
    function breath(c) {
      const x = hero.x - hero.facing * 128, y = o.y - altPx() - 40, low = flight.spent || flight.stamina < 0.3;
      c.save(); c.lineCap = 'round';
      for (const [w, col, len] of [[13, '#1f170f', 70], [8, 'rgba(60,50,80,.9)', 70], [8, low ? '#ff9a7a' : '#fff3c4', 70 * flight.stamina]]) {
        if (len <= 0.5) continue; c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - len); c.stroke();
      }
      c.restore();
    }
    /** O animal apeado entra na lista de desenho como mais um boneco (ordenado pela profundidade). */
    const petPup = { get x() { return pet.x; }, get y() { return pet.y - 2; }, get height() { return pet.height; }, draw: c => { if (kind && !on) R.Mount.drawAlone(c, kind, pet.x, pet.y, pet.facing, { t: pet.t, gait: pet.gait, p: pet.p }); } };
    function pups(list) { if (kind && !on) list.push(petPup); return list; }

    // montado, o boneco do herói desenha bicho + cavaleiro; o pulo de subir tira o cavaleiro do chão até a sela
    hero.draw = (c, a) => {
      if (!on || !kind) return orig(c, a);
      const lift = hop > 0 ? (hop / HOP) * 60 : 0;
      R.Mount.drawRider(c, hero, a, { kind, x: hero.x, y: o.y, facing: hero.facing, t, gait, p, growl, lift, alt: altPx(), veil: cover() === 'veil' });
    };
    function exit() { bedsOff(); hero.draw = orig; const b = g.document && g.document.getElementById('tb-mount'); if (b) b.hidden = true; }

    sync();
    /** Lá no alto: as cenas não oferecem nada do chão (conversar, entrar) a quem está voando. */
    const aloft = () => on && flight.alt > 0.3;
    return { sync, toggle, speed, step, noisy, hours, ram, scent, cover, aloft, drawFront, pups, exit, get on() { return on; }, get kind() { return kind; }, get gait() { return gait; }, get alt() { return flight.alt; }, flight, pet, mountUp, getDown };
  }
  AoB.Ride = { make };
})(typeof window !== 'undefined' ? window : globalThis);
