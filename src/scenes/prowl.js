/* Criaturas da noite na cena — a parte que se vê e se ouve (a regra mora em src/game/prowl.js). Serve à estrada e à Floresta Ancestral.
 * Cada criatura é um boneco no mundo com um modo:
 *  - Carniçal: 'feed' (curvado comendo, de costas para um lado) → 'alert' → 'chase' → 'back' (volta desconfiado: ouve mais por um tempo).
 *  - Afogado: 'hide' (só a poça borbulhando) → 'rise' (sobe da poça) → 'chase' → 'sink' (volta para a poça e afunda).
 *  - Vulto: 'drift' (flutua de um lado para o outro, olhando para onde vai) → 'alert' → 'chase' → 'back'.
 * Alcançou o herói: luta, e a criatura golpeia primeiro (charged). Chegar sem ser notado e usar ({interact}) ataca de surpresa (ambushed).
 * Os sons são reaproveitados (AUDIO.md, "Sons reaproveitados"): ninguém aparece calado — o carniçal mastiga, a poça goteja. */
(function (g) {
  'use strict';
  const AoB = g.AoB, { clamp } = AoB;
  // o aviso de primeira vez de cada bicho (cada nome escrito por inteiro: tests/verify.js procura a chamada de todo aviso)
  const tip = kind => { if (!AoB.Tips) return; if (kind === 'carnical') AoB.Tips.first('prowl_carnical'); else if (kind === 'afogado') AoB.Tips.first('prowl_afogado'); else AoB.Tips.first('prowl_vulto'); };
  const CATCH = 70, BACK_SPD = 140, DRIFT_SPD = 45;
  const BANNER = { carnical: ['O carniçal ouviu você!', 'Ele corre menos que você correndo'], afogado: ['Algo sobe da poça!', 'Ele é lento: corra'], vulto: ['O vulto viu você!', 'Mais rápido que você, mas desiste longe de onde estava'] };
  const LOST = { carnical: 'O carniçal perdeu o seu rastro e voltou para a carniça.', afogado: 'O afogado desistiu e voltou para a poça.', vulto: 'O vulto desistiu e voltou a vagar.' };

  /** Um passo de uma criatura. m = { kind, pup, def, mode, sus, home, react, rise, goal, wait, wary, t }; h = { hero, vx, running, spare(kind), catch(m), alarm(m), lost(m) } */
  function step(m, dt, h) {
    const P = AoB.Data.prowlers[m.kind], p = m.pup, hero = h.hero, dx = hero.x - p.x, d = Math.abs(dx), s = Math.sign(dx) || p.facing;
    const moving = Math.abs(h.vx) > 1, running = h.running;
    m.t += dt; p.update(dt);
    const walk = (dir, spd) => { p.facing = dir || p.facing; if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += dir * spd * dt; p.tx = p.x; p.t += dt * (spd / 210 - 1); };
    // acordou: grita e, depois de um respiro (react), corre; o carniçal acordado com o herói colado salta na hora (passar correndo por ele não escapa)
    const unseen = !!(h.cover && h.cover());        // no ar ou no breu: não há o que ouvir nem alcançar
    if (unseen) {
      m.sus = Math.max(0, m.sus - dt);
      if (m.mode === 'alert' || m.mode === 'chase') { m.mode = m.kind === 'afogado' ? 'sink' : 'back'; m.sus = 0; if (m.kind === 'carnical') m.wary = P.wary; p.setState('idle'); h.lost(m); return; }
      if (m.mode === 'rise') { m.mode = 'sink'; return; }
    }
    const fill = rate => { if (unseen) return; m.sus = clamp(m.sus + rate * dt, 0, 1); if (m.sus >= 1) { m.mode = 'alert'; m.react = P.react; p.setState('idle'); p.facing = s; h.alarm(m); if (P.pounce && d < P.pounce) h.catch(m); } };
    switch (m.mode) {
      case 'feed':
        if (p.state !== 'feed') p.setState('feed');
        if (h.spare && h.spare(m.kind)) return;          // Rei da Cova (Morto-Vivo): o morto que come não levanta a cabeça para outro morto
        if ((m.wait -= dt) <= 0) { m.wait = AoB.cosmetic.float(6, 12); p.facing = -p.facing; }       // vira de vez em quando (de costas não muda nada: ele ouve)
        if (m.wary > 0) m.wary -= dt;
        fill(AoB.Game.prowlSus('carnical', { d, moving, running, mode: m.wary > 0 ? 'wary' : 'feed' }));
        return;
      case 'hide':
        if (d < P.rise && !unseen && !(h.spare && h.spare(m.kind))) { m.mode = 'rise'; m.rise = 0; p.facing = s; p.setState('idle'); h.alarm(m); }
        return;
      case 'rise':
        p.facing = s; m.rise = Math.min(1, m.rise + dt / P.react); if (m.rise >= 1) m.mode = 'chase';
        return;
      case 'drift': {
        if (m.wait > 0) { m.wait -= dt; if (p.state === 'walk') p.setState('idle'); if (m.wait <= 0) m.goal = m.goal > m.home ? m.home - 200 : m.home + 200; }
        else { const gs = Math.sign(m.goal - p.x); walk(gs, DRIFT_SPD); if (Math.abs(m.goal - p.x) < 4) { m.wait = AoB.cosmetic.float(1.5, 3.5); } }
        fill(AoB.Game.prowlSus('vulto', { d, moving, running, behind: dx * p.facing < 0 }));
        return;
      }
      case 'alert':
        p.facing = s; if ((m.react -= dt) <= 0) m.mode = 'chase';
        return;
      case 'chase':
        walk(s, Math.min(P.chase, Math.max(0, d - 50) / dt));
        if (d < CATCH) { h.catch(m); return; }
        if (Math.abs(p.x - m.home) > P.giveUp || d > 1600) { m.mode = m.kind === 'afogado' ? 'sink' : 'back'; m.sus = 0; if (m.kind === 'carnical') m.wary = P.wary; h.lost(m); }
        return;
      case 'down': {                 // a marrada do carneiro: voa para trás, fica tonto e depois volta para casa desconfiado
        p.x += m.kv * dt; p.tx = p.x; m.kv *= Math.exp(-5 * dt);
        if ((m.stun -= dt) <= 0) { m.mode = m.kind === 'afogado' ? 'sink' : 'back'; m.sus = 0; p.setState('idle'); if (m.kind === 'carnical') m.wary = P.wary; }
        return;
      }
      case 'back': case 'sink': {
        const gs = Math.sign(m.home - p.x); if (Math.abs(m.home - p.x) > 6) { walk(gs, BACK_SPD); return; }
        if (m.mode === 'sink') { m.rise = Math.max(0, m.rise - dt / 0.8); if (m.rise <= 0) { m.mode = 'hide'; p.setState('idle'); } return; }
        m.mode = m.kind === 'vulto' ? 'drift' : 'feed'; m.wait = 1; m.goal = m.home + 200;
        return;
      }
    }
  }

  /** Controlador de um lugar. o = { state, hero, G: { NPC_Y }, fight(def), say(pup, name, text), place, ram?(pup) } */
  function make(o) {
    const { hero, G } = o, UI = AoB.UI, R = AoB.Render, EP = R.EncProps, C = AoB.cosmetic;
    let mons = [], t = 0, busy = false, chewT = 0, dripT = 0;
    // o boneco: o Afogado desenha só o que já saiu da poça (recorte no chão); o Vulto é meio transparente
    function wrap(m) {
      const p = m.pup, d0 = p.draw.bind(p);
      p.draw = (c, a) => {
        if (m.kind === 'afogado') { if (m.mode === 'hide') return; const r = m.rise; if (r < 1) { c.save(); c.beginPath(); c.rect(p.x - 160, p.y - 400, 320, 404); c.clip(); c.translate(0, (1 - r) * (p.height + 10)); c.globalAlpha = 0.4 + r * 0.6; d0(c, a); c.restore(); return; } }
        if (m.kind === 'vulto') { c.save(); c.globalAlpha = m.mode === 'chase' ? 0.92 : 0.78; d0(c, a); c.restore(); return; }
        d0(c, a);
      };
    }
    function add(kind, x, def, pup) {
      const p = pup || new R.Puppet({ look: def.look, origin: def.origin, equip: R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: def.offhand }), facing: C.float(0, 1) < 0.5 ? 1 : -1, scale: def.look.scale || 1 });
      if (!pup) { p.driven = true; p.x = p.px = p.tx = x; p.y = G.NPC_Y + 6; }
      const m = { kind, pup: p, def, home: x, sus: 0, react: 0, rise: 0, goal: x + 200, wait: C.float(0.5, 2), wary: 0, t: 0, seen: false, adopted: !!pup,
        mode: kind === 'carnical' ? 'feed' : kind === 'afogado' ? 'hide' : 'drift' };
      wrap(m); mons.push(m); return m;
    }
    // derrubado: velocidade que cai até parar a ~RAM_KNOCK de distância (v0 / 5 por segundo de atrito), tonto por RAM_STUN
    function knock(m) {
      const M = AoB.Game.MOUNT, s = Math.sign(m.pup.x - hero.x) || -hero.facing;
      m.mode = 'down'; m.kv = s * M.RAM_KNOCK * 5; m.stun = M.RAM_STUN; m.pup.facing = -s; m.pup.setState('stun');
    }
    function fight(m, ambush) {
      if (busy || UI.stack.length || AoB.Engine.busy) return; busy = true;
      o.fight(Object.assign({}, m.def, ambush ? { ambushed: true } : { charged: true }));
    }
    const H = {
      hero, vx: 0, running: false,
      // o carniçal e o afogado são mortos: com a coroa do Rei da Cova eles deixam o herói passar (src/game/sublineages.js)
      spare: kind => !!(o.state && AoB.Game.deadSpare && AoB.Game.deadSpare(o.state.hero, kind)),
      // o = { ram(pup) }: montado no carneiro, a marrada da viagem derruba quem alcançou o herói e a luta não acontece
      catch: m => { if (o.ram && o.ram(m.pup)) { knock(m); return; } fight(m, false); },
      cover: o.cover,
      alarm: m => {
        const P = AoB.Data.prowlers[m.kind], B = BANNER[m.kind];
        if (m.kind === 'afogado') { AoB.Audio.play('cave_drip', { vol: 0.6, rate: 0.7 }); AoB.Audio.play('gasp', { vol: 0.4, rate: 0.5, delay: 0.25 }); }
        else { AoB.Audio.play('gasp', { vol: 0.45, rate: m.kind === 'vulto' ? 0.6 : 0.5 }); AoB.Audio.play('telegraph', { vol: 0.5, delay: 0.12 }); }
        o.say(m.pup, m.def.name, m.def.line);
        // o aviso de primeira vez já explica a criatura: com ele aberto, a faixa não entra por cima (um texto por vez no topo)
        tip(m.kind);
        if (!UI.stack.length && !(AoB.Tips && AoB.Tips.isOpen && AoB.Tips.isOpen())) UI.banner(B[0], B[1], { kind: 'red', ms: 1500 });
        void P;
      },
      lost: m => { AoB.Audio.play('ui_back', { vol: 0.3, caption: false }); if (!UI.stack.length) UI.toast(LOST[m.kind], { icon: 'moon' }); },
    };
    function update(dt, vx, running) {
      t += dt; if (UI.stack.length) return;
      H.vx = vx; H.running = running;
      for (const m of mons) {
        step(m, dt, H);
        // primeira vez que uma aparece na tela: o aviso de como ela acha você (uma vez por tipo, para sempre)
        if (!m.seen && Math.abs(hero.x - m.pup.x) < 760) { m.seen = true; tip(m.kind); }
      }
      // ouvir antes de ver: o carniçal mastiga, a poça do afogado goteja (perto, baixinho)
      const fd = mons.find(m => m.mode === 'feed' && Math.abs(hero.x - m.pup.x) < 900), hd = mons.find(m => m.mode === 'hide' && Math.abs(hero.x - m.pup.x) < 700);
      if (fd && (chewT -= dt) <= 0) { chewT = C.float(1.3, 2.6); AoB.Audio.play('hit_flesh', { vol: 0.14 * (1 - Math.abs(hero.x - fd.pup.x) / 900) + 0.03, rate: C.float(0.6, 0.75), caption: false }); }
      if (hd && (dripT -= dt) <= 0) { dripT = C.float(0.9, 1.8); AoB.Audio.play('cave_drip', { vol: 0.18, rate: C.float(0.7, 0.9), caption: false }); }
    }
    /** Some quem ficou longe (sem estar correndo atrás de ninguém). */
    function cull(cx, far) { mons = mons.filter(m => m.adopted || m.mode === 'chase' || m.mode === 'alert' || Math.abs(m.pup.x - cx) < far); }
    function pups(list) { for (const m of mons) if (!m.adopted && !(m.kind === 'afogado' && m.mode === 'hide')) list.push(m.pup); }
    // no chão, atrás de todo mundo: a carniça do carniçal e a poça do afogado (com as bolhas, que avisam)
    function drawBack(c, vl, vr) {
      for (const m of mons) {
        const x = m.home; if (x < vl - 120 || x > vr + 120 || m.adopted) continue;
        if (m.kind === 'carnical') {
          const y = G.NPC_Y + 10, fx = x + m.pup.facing * 44;          // embaixo das mãos (a pose 'feed' curva o tronco para a frente)
          c.fillStyle = 'rgba(8,5,3,.35)'; c.beginPath(); c.ellipse(fx, y + 2, 36, 6, 0, 0, 6.283); c.fill();
          c.fillStyle = '#5a2a22'; c.beginPath(); c.ellipse(fx, y - 5, 26, 8, 0, 0, 6.283); c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#1f170f'; c.stroke();
          c.strokeStyle = '#e8dcc0'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx - 12, y - 9); c.lineTo(fx + 4, y - 15); c.moveTo(fx + 6, y - 7); c.lineTo(fx + 20, y - 12); c.stroke();
        } else if (m.kind === 'afogado') {
          const y = G.NPC_Y + 12;
          c.fillStyle = 'rgba(40,70,90,.7)'; c.beginPath(); c.ellipse(x, y, 58, 10, 0, 0, 6.283); c.fill();
          c.strokeStyle = 'rgba(170,215,235,.5)'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x - 8, y - 2, 34, 4, 0, 3.4, 6); c.stroke();
          if (m.mode === 'hide') for (let i = 0; i < 4; i++) {                       // bolhas subindo e estourando (o aviso)
            const ph = (t * 0.9 + i * 0.27) % 1, bx = x - 30 + i * 19 + Math.sin(i * 7) * 6, r = 2 + ph * 3.5;
            c.globalAlpha = ph < 0.85 ? 0.8 : (1 - ph) / 0.15 * 0.8; c.strokeStyle = 'rgba(200,235,245,1)'; c.lineWidth = 1.4; c.beginPath(); c.arc(bx, y - 2 - ph * 5, r, 0, 6.283); c.stroke();
          }
          c.globalAlpha = 1;
        }
      }
    }
    function drawFront(c, vl, vr) {
      for (const m of mons) {
        const p = m.pup; if (p.x < vl - 60 || p.x > vr + 60 || (m.kind === 'afogado' && m.mode === 'hide')) continue;
        const hy = p.y - p.height - 30;
        if (m.mode === 'alert' || m.mode === 'chase' || m.mode === 'rise') EP.alert(c, p.x, hy, '!', 1, t);
        else if ((m.mode === 'feed' || m.mode === 'drift') && m.sus > 0.08) EP.alert(c, p.x, hy, '?', m.sus, t);
      }
    }
    /** Dá para atacar de surpresa: perto (130), sem ter sido notado, e o Afogado só depois de sair da poça. */
    function near() {
      let best = null, bd = 130;
      for (const m of mons) { if (!(m.mode === 'feed' || m.mode === 'drift') || m.sus >= 1) continue; const d = Math.abs(hero.x - m.pup.x); if (d < bd) { bd = d; best = { kind: 'prowl', m, lab: 'Atacar de surpresa', name: m.def.name, pup: m.pup }; } }
      return best;
    }
    function use(n) { if (n && n.m && mons.includes(n.m)) fight(n.m, true); }
    const chasing = () => mons.some(m => m.mode === 'alert' || m.mode === 'chase' || m.mode === 'rise');
    /** O que ainda não acordou (o faro do lobo marca): carniçal comendo, afogado na poça, vulto vagando. */
    const hidden = () => mons.filter(m => (m.mode === 'feed' || m.mode === 'hide' || m.mode === 'drift') && m.sus < 1).map(m => ({ id: m, x: m.pup.x, y: m.mode === 'hide' ? G.NPC_Y - 30 : m.pup.y - m.pup.height }));
    // remove: quem saiu do lugar (na mata, o vulto vencido ou a noite que virou dia)
    return { add, update, cull, pups, drawBack, drawFront, near, use, chasing, hidden, list: () => mons, remove: m => { mons = mons.filter(x => x !== m); }, reset: () => { busy = false; } };
  }
  AoB.Prowl = { make, step };
})(typeof window !== 'undefined' ? window : globalThis);
