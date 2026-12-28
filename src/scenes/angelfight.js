/* A luta contra quem tem asas: a descida de Seraphiel com a fala dela, o voo, o mergulho, as penas em brasa, o estouro da luz e a
 * troca de fase no corpo e no céu. É a parte visual das regras de src/game/wrath.js e heaven.js; src/scenes/combat.js chama daqui
 * (enter, event, swing, update, back, front, finish), para a cena de luta não carregar o que só estas lutas usam. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, { clamp } = AoB, D = AoB.Data;
  const el = AoB.el, play = (id, o) => AoB.Audio.play(id, o);
  // tempos da descida em segundos de introT; na revanche ela já disse o que tinha a dizer
  const FIRST = { drop: 0.35, land: 1.9, cry1: 2.15, cry2: 3.95, out: 5.9, name: 6.0, end: 7.5 }, AGAIN = { drop: 0.1, land: 1.1, name: 1.2, end: 2.6 };
  const GRADE = [null, ['rgba(176,64,70,.62)', 'rgba(120,30,40,.18)'], ['rgba(112,58,92,.72)', 'rgba(60,16,40,.2)']];   // o céu do templo na fase 2 (brasa) e na 3 (cinza)

  /** x: { P, B, L, pu, fx, arena, hud(), hold(s), chest(side), head(side), letterbox(on), w(), h() } */
  AoB.AngelFight = function (x) {
    const { P, L, pu, fx, arena } = x, foe = P.foe, W = !!foe.wrath, e = pu.e, kind = e.look.angel, first = W && !((P.state.hero.wrath || {}).tries), T = W ? (first ? FIRST : AGAIN) : null;
    const done = {}, falling = []; let air = 0, airV = 5, cry = null, over = 0, shed = 0;
    const at = (id, t, now, fn) => { if (now >= t && !done[id]) { done[id] = 1; fn(); } };
    e.angelPhase = 0;
    // quanto ela sobe: o bastante para ler "não alcanço", sem passar por trás dos painéis de vida
    const top = () => Math.max(40 * L.sc, Math.min(92 * L.sc, L.gy - e.height * 1.52 - x.h() * 0.17));
    const feather = (n, y0) => { const a = e.anchor('chest', 1); for (let i = 0; i < n; i++) falling.push({ x: a.x + (Math.random() - 0.5) * 190 * L.sc, y: y0 === undefined ? a.y - Math.random() * 120 * L.sc : y0, vx: (Math.random() - 0.5) * 34, vy: 24 + Math.random() * 30, r: Math.random() * 6.28, w: 1 + Math.random() * 2, t: 0, max: 2.6 + Math.random(), s: 0.55 + Math.random() * 0.5, pal: e.angelPhase === 1 ? 'ira' : e.angelPhase === 2 ? (i % 2 ? 'cinza' : 'ira') : kind === 'serafim' || kind === 'lanca' ? 'ouro' : 'branca' }); if (falling.length > 60) falling.splice(0, falling.length - 60); };
    const plume = pal => R.Angels.bake('pena|' + pal, [-4, -12, 48, 14], c => { const p = R.AngelArt.WP[pal][0]; R.AngelArt.feather(c, 0, 0, 0, 40, 7, p[0], p[1], 1.2); });
    function say(lines, cls) {
      const root = x.hud(); if (!root) return; if (cry) cry.remove();
      cry = el('div', { class: 'cb-cry' + (cls ? ' ' + cls : ''), role: 'status' }, lines.map(l => el('b', null, l))); root.append(cry);
    }
    const hush = () => { if (cry) { const q = cry; cry = null; q.classList.add('is-out'); g.setTimeout(() => q.remove(), 260); } };

    return {
      get introEnd() { return T ? T.end : 0; }, get cine() { return W; },
      enter() {
        if (kind === 'arco') air = 1;
        if (!W) return; e.lift = 340 * L.sc; AoB.Music.stop(0.5); if (first) { x.letterbox(true); x.hud().classList.add('is-cine'); }
        play('drum_deep', { vol: 0.9, rate: 0.7 }); AoB.Audio.ambience({ amb_wind: 0.3 });
      },
      /** Entrada: a noite fica branca, ela desce pela luz, fala, e só então o nome e a música. */
      intro(t) {
        if (!T) return false;
        at('flash', T.drop, t, () => { fx.flash('#fff6dc', 0.5, 900); play('reveal_rare', { vol: 0.8, rate: 0.8 }); play('wings', { vol: 1, rate: 0.7, delay: 0.3 }); });
        const k = clamp((t - T.drop) / (T.land - T.drop), 0, 1); if (!done.land) e.lift = 340 * L.sc * (1 - k) ** 3;
        at('land', T.land, t, () => { e.lift = 0; e.attack('invoke', { speed: 0.7 }); play('slam', { vol: 0.9, rate: 0.8 }); AoB.Engine.shake(0.5); fx.dust(e.x, L.gy, 18, 'rgba(255,236,190,.6)'); fx.ring(e.x, L.gy - 8, { r1: 190 * L.sc, color: '#ffe9a8', life: 0.7, width: 5 }); feather(12); });
        if (T.cry1) {
          at('cry1', T.cry1, t, () => { say([Game().WRATH_LINE[0]]); play('thunder', { vol: 0.5, rate: 1.2 }); AoB.Engine.shake(0.3); e.setState('charge'); });
          at('cry2', T.cry2, t, () => { say([Game().WRATH_LINE[1]], 'is-hot'); play('drum_deep', { vol: 1 }); AoB.Engine.shake(0.45); AoB.Engine.punchZoom(0.6); fx.flash('#ff5a2a', 0.16, 300); });
          at('out', T.out, t, () => { hush(); e.setState('idle'); });
        }
        at('name', T.name, t, () => { hush(); x.hud().classList.remove('is-cine'); AoB.Music.play('boss_heart'); play('title_hit', { vol: 1 }); AoB.Engine.shake(0.35); AoB.Engine.punchZoom(0.8); AoB.UI.banner(foe.name, foe.title, { kind: 'crimson', ms: 1500 }); });
        return true;
      },
      skip() { for (const id of ['flash', 'cry1', 'cry2', 'out']) done[id] = 1; hush(); if (!done.land) { done.land = 1; e.lift = 0; } e.setState('idle'); },
      /** Eventos do motor que mudam o corpo. true = já resolvido aqui (a cena não faz mais nada com ele). */
      event(ev, queue) {
        if (ev.t === 'status' && ev.side === 'e') {
          if (ev.id === 'voo') { air = ev.on ? 1 : 0; airV = ev.on ? 3.2 : 13; if (ev.on) { play('wings', { vol: 1 }); fx.dust(e.x, L.gy, 12); feather(3); } }
          if (ev.id === 'rendido') { e.kneeling = !!ev.on; if (!ev.on) { e.setState('idle'); play('wings', { vol: 0.6, rate: 1.2 }); } }
        }
        if (ev.t === 'kneel') {
          e.kneeling = true; e.setState('kneel'); play('hit_blunt', { vol: 0.35, rate: 0.6 }); play('chimes', { vol: 0.6 }); feather(8); fx.glow(e.x, L.gy - 60 * L.sc, { r: 150, life: 0.8, color: '255,236,180' });
          const h = x.head('e'); fx.text(h.x, h.y - 6, 'Piedade...', { color: '#fff1c0', size: 26, life: 1.8, kind: 'say' }); if (AoB.Tips) AoB.Tips.first('sky_kneel'); x.hold(0.9); return true;
        }
        if (ev.t === 'phase') {
          const p = foe.phases && foe.phases[ev.index - 1]; if (!p || p.angel === undefined) return false;
          e.angelPhase = p.angel; if (arena.gradeTo && GRADE[p.angel]) arena.gradeTo(GRADE[p.angel]);
          feather(p.angel === 2 ? 26 : 16); const c = x.chest('e'); fx.ring(c.x, c.y, { r0: 20, r1: 260 * L.sc, color: p.angel === 2 ? '#c06a8a' : '#ff8a3a', life: 0.8, width: 7 }); fx.glow(c.x, c.y, { r: 330, life: 1.1, color: p.angel === 2 ? '220,90,120' : '255,120,50' });
          play(p.angel === 2 ? 'bone_crack' : 'fire', { vol: 1, rate: p.angel === 2 ? 0.6 : 0.7 }); play('wings', { vol: 1, rate: 0.6 }); return false;     // a faixa e o tremor seguem na cena
        }
        // uma pena acesa por acerto: o número só aparece quando ela chega (o mesmo truque da Coroa Bumerangue)
        if ((ev.t === 'hit' || ev.t === 'miss') && (D.skills[ev.skill] || {}).featherFx && !ev._pena) {
          ev._pena = 1; queue.unshift(ev); const c = x.chest(ev.dst), a = x.chest('e'), n = shed++ % 3; fx.comet(a.x + (n - 1) * 70 * L.sc, a.y - 120 * L.sc, c.x + (n - 1) * 12 * L.sc, c.y, { width: 12 * L.sc, color: '#ff9a3a' });
          play('arrow_whizz', { vol: 0.7, rate: 0.8 + n * 0.12 }); x.hold(0.16); return true;
        }
        if ((ev.t === 'hit' || ev.t === 'miss') && (D.skills[ev.skill] || {}).lands && !ev._chao) {      // o mergulho bate no chão, acerte ou não
          ev._chao = 1; air = 0; airV = 30; e.lift = 0; fx.dust(e.x, L.gy, 16); fx.chips(e.x, L.gy - 4, { n: 12, color: '#d8cbb0', dir: -1.57, spread: 2.4, speed: 330, up: 70 }); AoB.Engine.shake(0.5); play('slam', { vol: 0.9 }); feather(6);
        }
        return false;
      },
      /** O efeito do golpe no quadro em que ele sai. true = a cena não põe o rastro padrão. */
      swing(ev, side) {
        if (side !== 'e') return false; const sk = D.skills[ev.skill]; if (!sk) return false;
        const t = e.anchor('tip', 1), c = x.chest('p');
        if (sk.featherFx) { const a = x.chest('e'); fx.glow(a.x, a.y - 60 * L.sc, { r: 200, life: 0.5, color: '255,140,50' }); feather(5); return true; }
        if (sk.burstFx) {                                    // o estouro varre a pista inteira, de ponta a ponta: é o que diz que recuar não adianta
          const h = x.head('e'); fx.flash('#fff0d0', 0.55, 420); fx.glow(h.x, h.y, { r: 520, life: 0.9, color: '255,210,150' }); for (let i = 0; i < 3; i++) fx.ring(h.x, h.y + 40 * L.sc, { r0: 20 + i * 30, r1: x.w() * (0.55 + i * 0.2), color: i % 2 ? '#ffd76a' : '#fff6dc', life: 0.55 + i * 0.12, width: 9 - i * 2 });
          fx.slash(0, c.y, x.w(), c.y, { life: 0.3, width: 26, bend: 0, color: '#fff3c8' }); AoB.Engine.shake(0.7, 0, 1, 'heavy'); play('thunder', { vol: 0.9, rate: 1.3 }); play('fire', { vol: 0.8, rate: 0.7 }); return true;
        }
        if (ev.skill === 'sr_sentence' || ev.skill === 'an_line') { fx.slash(t.x - e.facing * 60 * L.sc, t.y, c.x + e.facing * 30 * L.sc, c.y, { life: 0.24, width: 17, bend: 0, color: '#ffe9a8' }); fx.glow(c.x, c.y, { r: 120, life: 0.35, color: '255,226,150' }); play('fire', { vol: 0.4, rate: 1.6 }); return true; }
        return false;
      },
      update(dt) {
        if (done.land || !W) { const to = e.dead ? 0 : air * top(); e.lift += (to - (e.lift || 0)) * (1 - Math.exp(-dt * airV)); if (e.lift < 0.5 && !to) e.lift = 0; }
        if (e.dead || over) over += dt;
        for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.t += dt; if (f.t > f.max) { falling.splice(i, 1); continue; } if (f.y < L.gy - 3) { f.x += (f.vx + Math.sin(f.t * 2.4 + f.r) * 26) * dt; f.y += f.vy * dt; f.r += Math.sin(f.t * 2) * dt * f.w; } }
        // brasas saem das asas dela enquanto há fúria; só enfeite, some no modo de menos movimento
        if (W && e.angelPhase && !e.dead && !AoB.Settings.get('reduceMotion') && Math.random() < dt * 9) { const a = e.anchor('chest', 1); fx.spark(a.x + (Math.random() - 0.5) * 230 * L.sc, a.y - Math.random() * 80 * L.sc, { n: 1, kind: 'ember', color: e.angelPhase === 2 ? '#c46a6a' : '#ff9a3a', speed: 30, gravity: -40, life: 1.2, size: 2.4 }); }
      },
      back(c, t) { if (T && !done.name && t < T.land + 0.7) R.VigilArt.beam(c, e.x, L.gy, 120 * L.sc, Math.min(1, t * 1.6) * (1 - clamp((t - T.land) / 0.7, 0, 1))); },
      front(c) {
        if (!falling.length) return; const a0 = c.globalAlpha, s = L.sc * 0.5;
        for (const f of falling) { const b = plume(f.pal); c.globalAlpha = a0 * clamp((f.max - f.t) / 0.7, 0, 1); c.save(); c.translate(f.x, f.y); c.rotate(f.r); c.scale(s * f.s * 1.5, s * f.s * 1.5); R.Angels.stamp(c, b); c.restore(); }
        c.globalAlpha = a0;
      },
      finish(win) {
        hush(); air = 0; airV = 9;
        if (!win) return;
        if (W) { fx.flash('#fff6dc', 0.5, 900); feather(24); play('reveal_legend', { vol: 0.8, delay: 0.5 }); play('wings', { vol: 0.8, rate: 0.6 }); g.setTimeout(() => { if (x.hud()) AoB.UI.banner('Seraphiel caiu', foe.defeat, { kind: 'gold', ms: 2200 }); }, 700); }
        else feather(16);
      },
      exit() { if (cry) cry.remove(); cry = null; },
    };
  };
  const Game = () => AoB.Game;
})(typeof window !== 'undefined' ? window : globalThis);
