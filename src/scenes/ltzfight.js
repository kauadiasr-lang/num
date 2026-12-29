/* A luta contra MARLENIOLTZ I: as armas dos quatro flutuando pela arena, puxadas pela mente dele. É a parte visual das regras de
 * src/game/ltz.js; src/scenes/combat.js chama daqui (enter, event, swing, update, back, mid, front, finish), no mesmo encaixe da luta
 * de quem tem asas (angelfight.js).
 *
 * O que a cena precisa dizer sem ninguém ler nada:
 *  - ele não segura arma: um fio liga a cabeça dele a cada uma, e as quatro mudam de lugar pela arena o tempo todo;
 *  - qual arma vai cair, onde, e o que não vai ser atingido: a arma sai do fundo, aponta, e as casas dela acendem do chão para cima
 *    (no celular a barra de ações tapa o chão; a coluna de luz passa por cima dela);
 *  - a Concentração acabou: os fios somem, tudo despenca, ele cai de joelhos;
 *  - de quem é cada arma: os quatro assistem da arquibancada, atrás do próprio estandarte, de mãos vazias.
 * No fim do arquivo está a Mente do Primeiro, o prêmio: a mesma arma flutuando, agora do lado do herói e em qualquer luta. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, D = AoB.Data, { clamp, lerp } = AoB, el = AoB.el, play = (id, o) => AoB.Audio.play(id, o), Game = () => AoB.Game;
  const HALF = Math.PI / 2, ease = k => 1 - (1 - k) ** 3, soft = k => k * k * (3 - 2 * k), calm = () => AoB.Settings.get('reduceMotion');
  const near = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };      // caminho mais curto entre dois ângulos

  const SOLO = { t: 0 };                                     // R.Weapons pede um boneco para as armas de osso e sagradas; esta não tem dono

  // ---------- pinturas prontas: o brilho em volta da arma e a coluna de luz das casas marcadas (nada de degradê por quadro) ----------
  const CV = new Map(); AoB.bus.on('gfx-reset', () => CV.clear());
  function baked(key, w, h, paint) { let cv = CV.get(key); if (!cv) { cv = AoB.canvas(w, h); paint(cv.getContext('2d')); CV.set(key, cv); } return cv; }
  const halo = rgb => baked('h' + rgb, 96, 96, o => { const q = o.createRadialGradient(48, 48, 3, 48, 48, 48); q.addColorStop(0, `rgba(${rgb},.85)`); q.addColorStop(0.45, `rgba(${rgb},.3)`); q.addColorStop(1, `rgba(${rgb},0)`); o.fillStyle = q; o.fillRect(0, 0, 96, 96); });
  const column = rgb => baked('c' + rgb, 4, 96, o => { const q = o.createLinearGradient(0, 0, 0, 96); q.addColorStop(0, `rgba(${rgb},0)`); q.addColorStop(0.6, `rgba(${rgb},.22)`); q.addColorStop(1, `rgba(${rgb},.62)`); o.fillStyle = q; o.fillRect(0, 0, 4, 96); });

  /** Uma arma solta no ar: gira em volta do próprio meio, não do cabo (é o que a faz parecer pendurada em nada). */
  function paint(c, a, x, y, rot, k, flip, draw) {
    const W = R.Weapons; if (!W || !W.has(a.art, a.t)) return; const bow = a.art === 'bow' || a.art === 'sopro', sp = W.span(a.art, a.t), mid = bow ? 8 : (sp[0] + sp[1]) / 2;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, flip ? -k : k); c.translate(-mid, 0); W.draw(c, a.art, a.t, R.altPup(SOLO, a), { wa: bow ? -0.02 : 0, glow: 0, draw: draw || 0 }); c.restore();
  }
  /** O Escudo do II: madeira verde em gomos, aro cravejado, umbo e o número do dono. Pintado uma vez; r = 40 na pintura. */
  const shieldArt = (metal, dark) => baked('escudo' + metal, 192, 208, o => {
    o.scale(2, 2); o.translate(48, 52); const oval = (rx, ry) => { o.beginPath(); o.ellipse(0, 0, rx, ry, 0, 0, 6.283); };
    oval(39, 46); o.fillStyle = '#14100d'; o.fill(); oval(37, 44); o.fillStyle = metal; o.fill(); o.save(); oval(37, 44); o.clip(); o.fillStyle = dark; o.beginPath(); o.ellipse(-7, -8, 37, 44, 0, 0, 6.283); o.rect(60, -60, -120, 120); o.fill('evenodd'); o.restore();
    oval(30, 37); o.fillStyle = '#14100d'; o.fill(); o.save(); oval(28.6, 35.6); o.clip(); o.fillStyle = '#1f6a42'; o.fillRect(-40, -50, 80, 100); o.fillStyle = '#2f8f5b'; o.beginPath(); o.ellipse(-5, -6, 28, 35, 0, 0, 6.283); o.fill();
    o.strokeStyle = 'rgba(16,40,26,.55)'; o.lineWidth = 1.2; o.beginPath(); for (const x of [-18, -6, 6, 18]) { o.moveTo(x, -40); o.lineTo(x, 40); } o.stroke(); o.fillStyle = 'rgba(255,255,255,.14)'; o.beginPath(); o.ellipse(-13, -18, 9, 13, 0.5, 0, 6.283); o.fill(); o.restore();
    o.fillStyle = '#14100d'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = Math.cos(a) * 33.6, y = Math.sin(a) * 40.4; o.beginPath(); o.arc(x, y, 2.3, 0, 6.283); o.fill(); } o.fillStyle = '#fff3c8'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; o.beginPath(); o.arc(Math.cos(a) * 33.6 - 0.5, Math.sin(a) * 40.4 - 0.6, 1.3, 0, 6.283); o.fill(); }
    o.beginPath(); o.arc(0, 0, 13, 0, 6.283); o.fillStyle = '#14100d'; o.fill(); o.beginPath(); o.arc(0, 0, 11.4, 0, 6.283); o.fillStyle = '#e6b84a'; o.fill(); o.beginPath(); o.arc(-1.4, -1.6, 9.2, 0, 6.283); o.fillStyle = '#ffd97a'; o.fill(); o.fillStyle = '#3a2408'; o.font = '700 13px Cinzel, serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('II', 0, 1);
  });
  function arrowArt(c, a, sc) {
    const l = 44 * sc; c.save(); c.translate(a.x, a.y); c.rotate(a.r); c.lineCap = 'round'; c.strokeStyle = '#14100d'; c.lineWidth = 5 * sc; c.beginPath(); c.moveTo(-l, 0); c.lineTo(-4 * sc, 0); c.stroke(); c.strokeStyle = '#e9dcb4'; c.lineWidth = 2.4 * sc; c.stroke();
    c.fillStyle = '#eaf2f6'; c.strokeStyle = '#14100d'; c.lineWidth = 1.4 * sc; c.beginPath(); c.moveTo(4 * sc, 0); c.lineTo(-8 * sc, -5 * sc); c.lineTo(-5 * sc, 0); c.lineTo(-8 * sc, 5 * sc); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = a.c; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-l + 13 * sc, 0); c.lineTo(-l + 2 * sc, s * 6 * sc); c.lineTo(-l - 4 * sc, s * 5 * sc); c.lineTo(-l + 3 * sc, 0); c.closePath(); c.fill(); c.stroke(); }
    c.restore();
  }

  // tempos da entrada em segundos de introT; quem já viu nesta sessão vai direto ao nome
  const FIRST = { shake: 0.5, tear: 1.5, gap: 0.24, cry1: 3.1, cry2: 5.0, out: 6.7, name: 6.8, end: 8.3 }, AGAIN = { tear: 0.05, gap: 0.07, name: 0.55, end: 2 };
  const SEEN = new Set(), SMALL = 0.4;                       // SMALL: tamanho de quem está na arquibancada, perto de quem está na areia
  // sete lugares da arena por onde as armas passam; a conta (i·2 + turno·3) mod 7 nunca põe duas no mesmo
  const SX = [0.14, 0.27, 0.4, 0.52, 0.64, 0.76, 0.87], SY = [0.5, 0.05, 0.75, 0.2, 0.95, 0, 0.6];

  /** x: { P, B, L, pu, fx, arena, hud(), hold(s), chest(side), head(side), pos(side), cell(i), body(side, i), top(), pan(), letterbox(on), w(), h() } */
  AoB.LtzFight = function (x) {
    const { P, B, L, pu, fx, arena } = x, G = Game(), Q = G.LTZ, foe = P.foe, e = pu.e, hero = pu.p, first = !SEEN.has(foe.id), T = first ? FIRST : AGAIN, tier = foe.league | 0;
    const W = {}, done = {}, arrows = [], cracks = [], stand = []; let time = 0, turn = 0, round = 1, aims = [], broken = false, dying = null, cry = null, box = null, meter = null, mind = Q.MIND, turnOf = 0, standW = 0, loose = 'sword', over = false, snapped = 0, heldMind = null;
    Q.ORDER.forEach((id, i) => { const b = D.blades[id]; W[id] = { id, i, b, art: b.cls, t: tier, rgb: R.rgbOf(b.color), state: 'home', x: 0, y: 0, r: -HALF, s: SMALL, d: 0, a: 1, flip: false, act: null, ghosts: [], ph: i * 1.7, cell: null, since: 0 }; });
    const all = Q.ORDER.map(id => W[id]), sh = { on: true, back: 0, a: 1, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, fly: 0 };
    const at = (id, t, now, fn) => { if (now >= t && !done[id]) { done[id] = 1; fn(); } };
    const spot = i => x.body('p', i);                        // o meio do corpo do herói naquela casa: é nele que a arma cai, não no meio da casa
    const dir = () => (hero.x < e.x ? -1 : 1);               // de que lado dele está o herói
    const big = () => e.armScale() * 0.94, flying = w => w.state === 'float' || w.state === 'aim';
    const roof = () => Math.max(x.top() + 46 * L.sc, L.gy - 250 * L.sc);          // logo abaixo dos painéis de vida

    // ---------- os quatro na arquibancada ----------
    // pintados uma vez cada: são plateia, não lutadores (quatro bonecos vivos custariam mais que a luta inteira)
    function seat() {
      standW = x.w(); const q = Math.min(2, AoB.Engine.dpr || 1) * 1.15, s = L.sc * SMALL; stand.length = 0;
      Q.ORDER.forEach((id, i) => {
        const M = G.COLIS.CAST[D.blades[id].own], pup = new R.Puppet({ look: M.look, origin: M.origin, equip: R.equipLook({ weapon: null, body: `b_${M.body}_${tier}`, head: null, offhand: null }), facing: i < 2 ? 1 : -1, scale: s }); pup.driven = true; pup.x = pup.px = pup.tx = 0; pup.y = 0; pup.freeze('idle', 0.6);
        const hh = pup.height * 1.16, ww = pup.height * 0.86, cv = AoB.canvas(Math.ceil(ww * q), Math.ceil(hh * q)), c = cv.getContext('2d'); c.scale(q, q); c.translate(ww / 2, hh - 4); pup.draw(c, 1);
        const h0 = pup.anchor('hand', 1); stand.push({ cv, q, ww, hh, tall: pup.height, hx: h0.x, hy: h0.y, hop: 0, face: pup.facing, name: M.name });
      });
    }
    const railY = () => arena.groundY - x.h() * 0.1;
    function seatPos(i) { const s = stand[i], y = railY() + s.tall * 0.4; return { x: (R.Arena.DRAPES || [0.17, 0.39, 0.61, 0.83])[i] * x.w() + x.pan() * 0.22, y: y - s.hop * 9 * L.sc * Math.abs(Math.sin(time * 9 + i)) - Math.max(0, Math.sin(time * 1.5 + i * 2)) * 1.4 * L.sc }; }

    // ---------- onde cada arma quer estar ----------
    const G0 = { x: 0, y: 0, r: 0, s: 1 };
    function goal(w) {
      const o = G0; o.s = 1; const f = dir(), sc = L.sc;
      if (w.state === 'home') { const p = seatPos(w.i), s = stand[w.i]; o.x = p.x + s.hx; o.y = p.y + s.hy - 4 * sc; o.r = -HALF + s.face * 0.22; o.s = SMALL; return o; }
      if (w.state === 'down') { o.x = spot(w.cell); o.y = L.gy - 10 * sc; o.r = w.id === 'arco' ? HALF + 0.08 : w.i % 2 ? Math.PI - 0.12 : 0.12; return o; }      // o arco deita ao comprido: o eixo dele é o da flecha
      if (w.state === 'aim') {
        const t = time - w.since, c = x.chest('p'), shiver = calm() ? 0 : Math.sin(time * 38 + w.ph) * 0.02;
        if (w.id === 'espada') { o.x = c.x - f * 118 * sc; o.y = Math.max(roof(), c.y - 104 * sc + Math.sin(time * 5) * 5 * sc); o.r = Math.atan2(c.y - o.y, c.x - o.x) + shiver; }
        else if (w.id === 'arco') { const tx = spot(w.cell), ty = L.gy - 40 * sc; o.x = lerp(e.x, tx, 0.62); o.y = roof() + 12 * sc; o.r = Math.atan2(ty - o.y, tx - o.x) + shiver; w.d = Math.min(1, t * 1.6); }
        else if (w.id === 'martelo') { o.x = spot(w.cell); o.y = roof() + (10 + Math.sin(time * 4) * 5) * sc; o.r = -HALF - f * -0.35 + shiver * 2; }
        else { o.x = e.x + f * 150 * sc; o.y = Math.max(roof() + 20 * sc, L.gy - 178 * sc) + Math.sin(time * 4) * 4 * sc; o.r = w.r + 0.3; }      // o machado já começa a girar: a volta dele acelera (update)
        return o;
      }
      const j = (w.i * 2 + turn * 3) % 7; o.x = x.w() * SX[j] + Math.sin(time * 0.6 + w.ph) * 12 * sc; o.y = lerp(roof(), Math.max(roof() + 30 * sc, L.gy - 128 * sc), SY[j]) + Math.sin(time * 1.4 + w.ph) * 7 * sc;
      if (Math.abs(o.x - sh.x) < 84 * sc && sh.a > 0.3) { o.x = sh.x + f * 112 * sc; o.y = Math.min(o.y, sh.y - 24 * sc); }      // nunca atrás do escudo
      o.r = -HALF + (w.i % 2 ? 0.55 : -0.55) + Math.sin(time * 0.9 + w.ph) * 0.22; return o;
    }

    // ---------- movimentos marcados ----------
    /** f(t, w) põe a arma no lugar em cada instante; cues = [[segundo, função]]. O número do golpe sai no mesmo passo do acerto. */
    function act(w, dur, f, cues, end) { w.act = { t: 0, dur, f, cues: cues || [], ci: 0, end }; w.ghosts.length = 0; }
    function fly(w, state, dur, o = {}) {          // voo em arco de onde está até o lugar do novo estado
      const p = { x: w.x, y: w.y, r: w.r, s: w.s }, spin = o.spin || 0, up = (o.up === undefined ? 60 : o.up) * L.sc; w.state = state; w.since = time; if (o.cell !== undefined) w.cell = o.cell; w.d = 0;
      act(w, dur, t => { const k = o.fall ? Math.min(1, t / dur) ** 2 : soft(Math.min(1, t / dur)), q = goal(w); w.x = lerp(p.x, q.x, o.fall ? Math.min(1, t / dur) : k); w.y = lerp(p.y, q.y, k) - Math.sin(Math.min(1, t / dur) * Math.PI) * up; w.r = p.r + near(p.r, q.r) * k + spin * (1 - k) * Math.min(1, t * 6); w.s = lerp(p.s, q.s, k); }, o.cues, o.end);
    }
    const tear = (w, d = 0.8) => { play('swing_heavy', { vol: 0.6, rate: 0.75 + w.i * 0.12 }); if (stand[w.i]) stand[w.i].hop = 0.5; fx.spark(w.x, w.y, { n: 8, color: w.b.color, spread: 6.28, speed: 170 }); fly(w, 'float', d, { spin: 9, up: 40 }); };

    // ---------- legenda do aviso e medidor ----------
    function tell() {
      if (!box) return; if (!aims.length) { box.hidden = true; return; } box.innerHTML = ''; box.hidden = false; box.classList.remove('is-in'); void box.offsetWidth; box.classList.add('is-in');
      for (const a of aims) { const b = W[a.id].b; box.append(el('div', { class: 'cb-mindrow', style: { '--c': b.color } }, el('i', { html: AoB.Icons.svg(b.icon, 20) }), el('div', { class: 'cb-tell__t' }, el('b', null, `${b.name}: ${b.how.toLowerCase()}`), el('span', null, b.tell)))); }
    }
    function setMind(v, why) {
      const d = mind - v; mind = v; if (meter) { AoB.UI.setBar(meter.bar, v, Q.MIND, `${Math.round(v)}`); meter.root.setAttribute('aria-label', `Concentração dele: ${Math.round(v)} de ${Q.MIND}`); if (d > 0) { meter.root.classList.remove('is-hit'); void meter.root.offsetWidth; meter.root.classList.add('is-hit'); } }
      if (why === 'answer' && v > 0) { const h = x.head('e'); fx.text(h.x, h.y - 12 * L.sc, 'Perdeu o foco', { color: '#ffe9b0', size: 21, life: 1 }); play('mirror_chime', { vol: 0.4, rate: 0.7 }); }
    }
    function say(line, hot) { const root = x.hud(); if (!root) return; if (cry) cry.remove(); cry = el('div', { class: 'cb-cry' + (hot ? ' is-hot' : ''), role: 'status' }, el('b', null, line)); root.append(cry); }
    const hush = () => { if (cry) { const q = cry; cry = null; q.classList.add('is-out'); g.setTimeout(() => q.remove(), 260); } };
    const clearAim = () => { aims = []; tell(); };
    const gesture = (kind, w, sp) => { e.spell = { c: w ? w.rgb : '255,226,150' }; e.attack(kind, { speed: sp || 1.1, onDone: () => { e.spell = null; } }); };

    // ---------- as quedas ----------
    const strike = {
      espada(w, ev) {
        const p = { x: w.x, y: w.y, r: w.r }, c = x.chest('p'), a = Math.atan2(c.y - p.y, c.x - p.x), cx = Math.cos(a), cy = Math.sin(a), I = 0.26, far = 130 * L.sc; play('swing_light', { vol: 0.9, rate: 0.85, peakAt: I - 0.05 });
        act(w, 0.8, t => {
          if (t < 0.1) { const k = t / 0.1; w.x = p.x - cx * 30 * L.sc * k; w.y = p.y - cy * 30 * L.sc * k; w.r = p.r + near(p.r, a) * k; }
          else if (t < I) { const k = (t - 0.1) / (I - 0.1); w.x = lerp(p.x - cx * 30 * L.sc, c.x - cx * 34 * L.sc, k * k); w.y = lerp(p.y - cy * 30 * L.sc, c.y - cy * 34 * L.sc, k * k); w.r = a; }
          else { const k = ease((t - I) / (0.8 - I)); if (ev.guarded) { w.x = c.x - cx * 34 * L.sc - cx * far * 1.1 * k; w.y = c.y - (60 * k + Math.sin(k * 3.14) * 60) * L.sc; w.r = a + k * 9; } else { w.x = c.x + cx * far * k; w.y = c.y + (cy * 40 * k - 120 * k * k) * L.sc; w.r = a - k * 2.2; } }
        }, [[I, () => { if (ev.guarded) { play('clash', { vol: 0.9 }); fx.burst(c.x - cx * 26 * L.sc, c.y, { r: 30 * L.sc, n: 6, color: '#ffe9a8' }); } else fx.slash(c.x - cx * 90 * L.sc, c.y - cy * 90 * L.sc, c.x + cx * 70 * L.sc, c.y + cy * 70 * L.sc, { life: 0.16, width: 7, bend: 0.1, color: w.b.color }); }]]);
        return I;
      },
      arco(w, ev) {
        const c = ev.hit ? x.chest('p') : { x: spot(ev.cell), y: L.gy - 2 }, r = Math.atan2(c.y - w.y, c.x - w.x), y0 = w.y; w.r = r; play('arrow_shot', { vol: 1, rate: 0.8 }); play('arrow_whizz', { vol: 0.8, rate: 0.9, delay: 0.03 });
        arrows.push({ x0: w.x, y0: w.y, x1: c.x, y1: c.y, x: w.x, y: w.y, r, t: 0, dur: 0.17, stay: ev.hit ? 0 : 1.6, c: w.b.color }); fx.slash(w.x, w.y, c.x, c.y, { life: 0.24, width: 7, bend: 0, color: w.b.color });
        act(w, 0.5, t => { w.d = Math.max(0, 1 - t * 14); w.y = y0 - Math.sin(Math.min(1, t * 4) * 3.14) * 12 * L.sc; });
        return 0.17;
      },
      martelo(w, ev) {
        const p = { x: w.x, y: w.y, r: w.r }, cx = spot(ev.cell), k0 = big(), sp = R.Weapons.span('hammer', tier), end = L.gy - ((sp[1] - sp[0]) / 2 - 5) * k0, I = 0.28, f = dir(); play('swing_heavy', { vol: 1, rate: 0.7, peakAt: I - 0.06 });
        act(w, 0.95, t => {
          if (t < 0.12) { const k = ease(t / 0.12); w.x = lerp(p.x, cx, k); w.y = p.y - 26 * L.sc * k; w.r = p.r + near(p.r, -HALF - f * 0.7) * k; }
          else if (t < I) { const k = (t - 0.12) / (I - 0.12); w.x = cx; w.y = lerp(p.y - 26 * L.sc, end, k * k); w.r = lerp(-HALF - f * 0.7, f > 0 ? HALF : -HALF - Math.PI, k); }
          else if (t > 0.66) { const k = soft((t - 0.66) / 0.29); w.y = end - 90 * L.sc * k; w.r = (f > 0 ? HALF : -HALF - Math.PI) - f * k * 1.2; }
          else { w.x = cx; w.y = end + Math.sin(t * 70) * 1.5 * Math.max(0, 0.45 - t) * 6; }
        }, [[I, () => {
          play('slam', { vol: 1, rate: 0.8 }); play('rubble', { vol: 0.8, rate: 0.9 }); AoB.Engine.shake(0.65, 0, 1, 'heavy'); AoB.Engine.punchZoom(0.6); cracks.push({ x: cx, t: 0 }); if (cracks.length > 3) cracks.shift();
          fx.dust(cx, L.gy, 16); fx.dust(cx - L.cell, L.gy, 9); fx.dust(cx + L.cell, L.gy, 9); fx.chips(cx, L.gy - 4, { n: 16, color: '#d8c39a', dir: -HALF, spread: 2.6, speed: 380, up: 90 }); fx.ring(cx, L.gy - 6, { r0: 14, r1: L.cell * 1.6, color: w.b.color, life: 0.45, width: 7 }); fx.glow(cx, L.gy - 20 * L.sc, { r: 190, life: 0.4, color: w.rgb }); }]]);
        return I;
      },
      machado(w, ev) {
        // sai de perto dele por cima (quem chegou perto vê a lâmina passar sobre a cabeça), desce a partir da terceira casa e volta
        const f = dir(), xs = e.x + f * 80 * L.sc, xe = f < 0 ? x.cell(0) - L.cell * 0.3 : x.cell(9) + L.cell * 0.3, A = 0.16, D1 = 0.4, p = { x: w.x, y: w.y, r: w.r }, low = L.gy - 74 * L.sc, high = Math.max(roof(), L.gy - 226 * L.sc), k = clamp((hero.x - xs) / (xe - xs), 0, 1);
        const yAt = px => lerp(high, low, soft(clamp((Math.abs(px - e.x) / L.cell - 1.9) / 1.1, 0, 1))); w.n = 0; w.t2 = A + D1 + D1 * (1 - k); play('swing_heavy', { vol: 1, rate: 0.85, delay: 0.08 });
        act(w, A + D1 * 2 + 0.1, t => { const q = t < A ? 0 : t < A + D1 ? (t - A) / D1 : Math.max(0, 1 - (t - A - D1) / D1), tx = lerp(xs, xe, q); if (t < A) { const z = ease(t / A); w.x = lerp(p.x, xs, z); w.y = lerp(p.y, high, z); } else { w.x = tx; w.y = yAt(tx); } w.r += f * 0.5; },
          [[A + D1, () => { play('swing_heavy', { vol: 1, rate: 1.05 }); fx.dust(xe, L.gy, 8); }]]);
        return ev.hit ? A + D1 * k : A + D1 * 2;
      },
    };
    /** Um golpe comum de arma livre: vem de onde estiver, acerta e volta. */
    function lash(w) {
      const c = x.chest('p'), p = { x: w.x, y: w.y, r: w.r }; if (w.id === 'arco') { w.r = Math.atan2(c.y - w.y, c.x - w.x); const r0 = w.r; act(w, 0.62, t => { w.r = r0; w.d = t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) * 14); }, [[0.18, () => { play('arrow_shot', { vol: 0.8 }); arrows.push({ x0: w.x, y0: w.y, x1: c.x, y1: c.y, x: w.x, y: w.y, r: r0, t: 0, dur: 0.14, stay: 0, c: w.b.color }); }]]); return 0.32; }
      const a = Math.atan2(c.y - p.y, c.x - p.x), I = 0.34, spins = w.id === 'espada' ? 0 : w.id === 'machado' ? 11 : 6, reach = (w.id === 'espada' ? 34 : 24) * L.sc, tx = c.x - Math.cos(a) * reach, ty = c.y - Math.sin(a) * reach; play(w.id === 'martelo' || w.id === 'machado' ? 'swing_heavy' : 'swing_light', { vol: 0.8, peakAt: I - 0.05 });
      act(w, 0.85, t => { if (t < I) { const k = t / I, q = k < 0.3 ? -0.12 * soft(k / 0.3) : lerp(-0.12, 1, ((k - 0.3) / 0.7) ** 1.7); w.x = lerp(p.x, tx, q); w.y = lerp(p.y, ty, q); w.r = p.r + near(p.r, a) * Math.min(1, k * 2) + spins * Math.max(0, k - 0.3); } else { const k = soft((t - I) / (0.85 - I)); w.x = lerp(tx, p.x, k); w.y = lerp(ty, p.y, k) - Math.sin(k * 3.14) * 40 * L.sc; w.r += spins ? 0.12 : 0.05; } },
        [[I, () => fx.slash(p.x, p.y, c.x, c.y, { life: 0.16, width: 9, bend: 0.12, color: w.b.color })]]); return I;
    }
    function dropAll(drops) {
      aims = []; tell(); snapped = 0.5; sh.on = false; sh.fly = 1.2; sh.vx = -dir() * 60; sh.vy = -120; sh.vr = 6;
      drops.forEach((q, i) => { const w = W[q.id]; fly(w, 'down', 0.42 + i * 0.07, { cell: q.cell, fall: true, up: 26, spin: 5, end: () => { play('clash', { vol: 0.55, rate: 0.7 + i * 0.12 }); play('bone_fall', { vol: 0.35, rate: 0.8 + i * 0.1 }); fx.dust(w.x, L.gy, 7); fx.spark(w.x, L.gy - 6, { n: 6, color: '#fff1c0', dir: -HALF, spread: 1.6, speed: 190 }); AoB.Engine.shake(0.12); } }); });
    }

    // ---------- a volta da morte ----------
    function fallDead() {
      dying.t = 0; clearAim(); e.die(); AoB.Music.stop(0.25); AoB.Audio.ambience({}); play('death', { vol: 0.9, rate: 0.8 }); fx.flash('#fff', 0.2, 200); AoB.Engine.shake(0.5);
      all.forEach((w, i) => { if (flying(w)) fly(w, 'down', 0.5 + i * 0.06, { cell: [1, 3, 9, 7][i], fall: true, up: 20, spin: 4, end: () => { play('clash', { vol: 0.4, rate: 0.6 + i * 0.1 }); fx.dust(w.x, L.gy, 6); } }); }); sh.on = false; sh.a = 0;
    }
    function rise() {
      dying.up = true; e.dead = false; e.mixDur = 0.75; e.setState('cast'); e.spell = { c: '255,120,110' }; kneel(false); if (heldMind !== null) { setMind(heldMind); heldMind = null; }
      fx.flash('#ff3a2a', 0.3, 420); fx.glow(e.x, L.gy - 110 * L.sc, { r: 460, life: 1.2, color: '255,90,70' }); fx.ring(e.x, L.gy - 60 * L.sc, { r0: 20, r1: x.w() * 0.6, color: '#ffd76a', life: 0.8, width: 9 }); fx.dust(e.x, L.gy, 22); play('thunder', { vol: 1, rate: 0.8 }); play('growl', { vol: 0.9, rate: 0.6 }); AoB.Engine.shake(0.7); AoB.Engine.punchZoom(1);
      if (arena.gradeTo) arena.gradeTo(['rgba(132,44,62,.55)', 'rgba(60,10,30,.12)']); AoB.Music.play('boss_heart'); all.forEach(w => { if (w.state === 'down') fly(w, 'float', 0.6, { spin: 7, up: 70 }); else if (w.state === 'home') tear(w, 0.7); }); sh.on = true; sh.a = 0; sh.back = 0;
      AoB.UI.banner('Eu já morri uma vez', 'SÓ PODE HAVER UM', { kind: 'crimson', ms: 1900 }); g.setTimeout(() => { e.mixDur = 0; e.spell = null; if (e.state === 'cast') e.setState('idle'); }, 1100);
    }
    function kneel(on) { broken = on; e.kneeling = on; if (on) e.setState('kneel'); else if (e.state === 'kneel') e.setState('idle'); }

    const EV = {
      rise() { for (const w of all) if (w.state === 'home' && !w.act) tear(w, 0.6); return true; },
      mind(ev) { if (dying && !dying.up) heldMind = ev.value; else setMind(ev.value, ev.why); return true; },
      stage() { play('drum_deep', { vol: 1 }); play('thunder', { vol: 0.5, rate: 1.1 }); gesture('invoke', null, 0.9); AoB.Engine.shake(0.4); AoB.UI.banner('Só pode haver um', 'Agora ele aponta duas armas de uma vez', { kind: 'crimson', ms: 1900 }); x.hold(1.1); return true; },
      aim(ev) {
        aims = ev.list.map(a => ({ id: a.id, cell: a.cell })); for (const a of aims) { const w = W[a.id]; w.state = 'aim'; w.cell = a.cell; w.since = time; w.act = null; w.d = 0; fx.glow(w.x, w.y, { r: 120, life: 0.4, color: w.rgb }); }
        turnOf = turn; gesture('curse', W[aims[0].id], 1.2); tell(); play('telegraph', { vol: 0.9 }); play('creak', { vol: 0.5, rate: 0.7 }); if (AoB.Tips) { AoB.Tips.first('ltz_aim'); if (aims.length > 1) AoB.Tips.first('ltz_pair'); } hero.dread = true; x.hold(ev.first.length ? 0.85 : 0.5); return true;
      },
      strike(ev) { const w = W[ev.id]; if (AoB.Tips) { AoB.Tips.done('ltz_aim'); AoB.Tips.done('ltz_pair'); } aims = aims.filter(a => a.id !== ev.id); tell(); if (!aims.length) hero.dread = false; w.state = 'float'; gesture('magic', w, 1.5); x.hold(strike[ev.id](w, ev)); return true; },
      break(ev) {
        dropAll(ev.drops); hero.dread = false; kneel(true); play('mirror_chime', { vol: 0.9, rate: 0.5 }); play('drum_deep', { vol: 0.8 }); arena.roar(0.8); fx.ring(x.head('e').x, x.head('e').y + 30, { r0: 90, r1: 6, color: '#ffe9b0', life: 0.4, width: 5 });
        AoB.UI.banner('Ele perdeu o controle', 'Bata agora, ou pise numa arma para devolvê-la ao dono', { kind: 'gold', ms: 2100 }); if (AoB.Tips) AoB.Tips.first('ltz_break'); x.hold(1.15); return true;
      },
      take(ev) {
        const w = W[ev.id], s = stand[w.i]; play('pickup', { vol: 0.9 }); play('whiff', { vol: 0.6, rate: 0.8 }); play('cheer', { vol: 0.6, delay: 0.5 }); fx.spark(w.x, L.gy - 10, { n: 12, color: w.b.color, dir: -HALF, spread: 1.4, speed: 260 });
        fly(w, 'home', 0.8, { spin: 8, up: 90, end: () => { const p = seatPos(w.i); if (s) { s.hop = 2.4; fx.text(p.x, p.y - s.tall * 1.1, s.name, { color: w.b.color, size: 18, life: 1.5 }); fx.spark(w.x, w.y, { n: 8, color: w.b.color, spread: 6.28, speed: 130 }); } } }); if (AoB.Tips) AoB.Tips.done('ltz_break'); x.hold(0.35); return true;
      },
      lift(ev) { kneel(false); play('whiff', { vol: 0.8, rate: 0.6 }); play('chimes', { vol: 0.4, rate: 0.7 }); gesture('invoke', null, 1.1); for (const q of ev.list) { const w = W[q.id]; if (q.from === 'out') tear(w); else { fx.dust(w.x, L.gy, 5); fly(w, 'float', 0.7, { spin: 4, up: 40 }); } } if (flying(W.espada)) { sh.on = true; sh.a = 0; sh.back = 0; sh.fly = 0; } x.hold(0.75); return true; },
      shield() { sh.on = false; sh.back = round + Q.SHIELD_CD; sh.fly = 1.1; sh.vx = -dir() * 330; sh.vy = -330; sh.vr = 17; play('block', { vol: 1 }); play('clash', { vol: 0.5, rate: 0.8 }); fx.burst(sh.x, sh.y, { r: 34 * L.sc, n: 7, color: '#cfe2f8' }); fx.text(sh.x + dir() * 26 * L.sc, sh.y - 60 * L.sc, 'Aparou', { color: '#cfe2f8', size: 20 }); return true; },
      again(ev) { dying = { hp: ev.hp, t: -1, up: false }; return true; },
      ally() { return false; },
    };

    return {
      get introEnd() { return T.end; }, cine: true,
      enter() {
        SEEN.add(foe.id); seat(); const root = x.hud(), pl = root && root.querySelector('.cb-plate--e'), mid = root && root.querySelector('.cb-mid');
        if (pl) { const bar = AoB.UI.bar('res', { cls: 'bar--sm' }); meter = { bar, root: el('div', { class: 'cb-mind', role: 'img', 'data-tip': 'Concentração: bater nele e responder certo às armas gastam. No zero, elas caem.' }, el('i', { html: AoB.Icons.svg('eye', 16) }), el('span', null, 'Concentração'), bar) }; pl.insertBefore(meter.root, pl.querySelector('.cb-status')); setMind(Q.MIND); }
        if (mid) { box = el('div', { class: 'cb-tell cb-tell--mind', role: 'status', hidden: true }); mid.append(box); }
        for (const w of all) { const q = goal(w); w.x = q.x; w.y = q.y; w.r = q.r; w.s = q.s; } sh.a = 0;
        AoB.Music.stop(0.5); if (first) { x.letterbox(true); root.classList.add('is-cine'); play('drum_deep', { vol: 0.9, rate: 0.6 }); AoB.Audio.ambience({ amb_wind: 0.2 }); }
      },
      /** Entrada: a arquibancada cala, as armas dos quatro tremem e são arrancadas uma a uma; só então ele fala. */
      intro(t) {
        if (T.shake) at('shake', T.shake, t, () => { play('creak', { vol: 0.8, rate: 0.6 }); play('rubble', { vol: 0.5, rate: 0.7 }); });
        all.forEach((w, i) => at('tear' + i, T.tear + i * T.gap, t, () => { if (!i) gesture('invoke', null, 0.6); if (w.state === 'home') tear(w, first ? 1.05 : 0.6); if (i === 3) { AoB.Engine.shake(0.4); sh.on = true; } }));
        if (T.cry1) {
          const li = foe.line.split('. ');
          at('cry1', T.cry1, t, () => { say(li[0] + '.'); play('thunder', { vol: 0.45, rate: 1.2 }); AoB.Engine.shake(0.25); });
          at('cry2', T.cry2, t, () => { say(li.slice(1).join('. '), true); play('drum_deep', { vol: 1 }); play('growl', { vol: 0.6, rate: 0.6 }); AoB.Engine.shake(0.45); AoB.Engine.punchZoom(0.6); e.setState('charge'); });
          at('out', T.out, t, () => { hush(); e.setState('idle'); });
        }
        at('name', T.name, t, () => { hush(); const r = x.hud(); if (r) r.classList.remove('is-cine'); AoB.Audio.ambience({ amb_crowd: 0.5 }); arena.roar(1); AoB.Music.play('boss_heart'); play('title_hit', { vol: 1 }); play('cheer', { vol: 0.7 }); AoB.Engine.shake(0.35); AoB.Engine.punchZoom(0.8); AoB.UI.banner(foe.name, foe.title, { kind: 'crimson', ms: 1500 }); });
        return true;
      },
      skip() { for (const id of ['shake', 'cry1', 'cry2', 'out']) done[id] = 1; hush(); e.setState('idle'); },
      /** Eventos do motor. true = resolvido aqui. */
      event(ev, queue) {
        if (ev.t === 'turn') { round = ev.round; if (ev.side === 'e' && !broken) turn++; if (!sh.on && sh.back && round >= sh.back && flying(W.espada)) { sh.on = true; sh.a = 0; sh.back = 0; play('equip', { vol: 0.4 }); } return false; }
        if (ev.t === 'blade') return (EV[ev.what] || (() => false))(ev);
        if (ev.t === 'ench' && ev.id === 'martir' && ev.side === 'e' && dying) { if (dying.t < 0) fallDead(); x.hold(2.6); return true; }
        if (ev.t === 'hold' && ev.side === 'e' && broken) { x.hold(0.3); return true; }           // de joelhos ele não "segura": só respira
        if (ev.t === 'attack' && ev.side === 'e' && ev.skill === 'lt_solta') { const free = all.filter(w => w.state === 'float' && !w.act), w = free[(turn + round) % free.length] || all.find(flying); gesture('magic', w, 1.3); if (w) { loose = w.art; w.state = 'float'; x.hold(lash(w)); } return true; }
        if (ev.t === 'attack' && ev.side === 'e' && ev.skill === 'lt_empurra') {
          gesture('magic', null, 1.4); const c = x.chest('e'), q = x.chest('p'); play('whiff', { vol: 1, rate: 0.5 }); play('thunder', { vol: 0.4, rate: 1.6 }); AoB.Engine.shake(0.25);
          for (let i = 0; i < 3; i++) fx.ring(lerp(c.x, q.x, 0.25 + i * 0.3), c.y, { r0: (14 + i * 10) * L.sc, r1: (60 + i * 26) * L.sc, color: i % 2 ? '#ffd76a' : '#fff6dc', life: 0.3 + i * 0.07, width: 6 - i }); x.hold(0.22); return true;
        }
        if ((ev.t === 'hit' || ev.t === 'miss') && ev.dst === 'p' && /^lt_/.test(ev.skill || '')) {
          ev.wcls = ev.skill === 'lt_solta' ? loose : (D.blades[ev.skill.slice(3)] || {}).cls || 'fist'; const w = W.machado;
          // o segundo corte do machado é o da volta: o número espera a lâmina passar de novo
          if (ev.skill === 'lt_machado' && w.act && !ev._volta) { ev._volta = 1; if (w.n++ && w.act.t < w.t2) { queue.unshift(ev); x.hold(w.t2 - w.act.t); return true; } }
        }
        return false;
      },
      swing() { return false; },
      update(dt) {
        time += dt; snapped = Math.max(0, snapped - dt); if (!e.dead) e.fallFwd = dir() < 0 ? x.pos('e') > 4 : x.pos('e') < 5;      // sem espaço atrás ele cai de bruços: de costas a cabeça saía da tela
        if (standW !== x.w()) seat();
        if (dying && dying.t >= 0 && !dying.up) { const t0 = dying.t; dying.t += dt; for (const b of [0.9, 1.35, 1.7]) if (t0 < b && dying.t >= b) { play('heartbeat', { vol: 0.9, rate: 0.8 }); AoB.Engine.shake(0.08); } if (dying.t > 2) rise(); }
        if (broken && !e.dead && e.state === 'idle') e.setState('kneel');
        for (const s of stand) s.hop = Math.max(0, s.hop - dt);
        const tremble = first && !done.tear0 && time > T.shake;
        for (const w of all) {
          if (w.act) {
            const a = w.act; w.ghosts.push([w.x, w.y, w.r, w.s, w.flip]); if (w.ghosts.length > 6) w.ghosts.shift(); a.t += dt; while (a.ci < a.cues.length && a.t >= a.cues[a.ci][0]) a.cues[a.ci++][1](); a.f(Math.min(a.t, a.dur), w); if (a.t >= a.dur && w.act === a) { w.act = null; w.ghosts.length = 0; if (a.end) a.end(); }
          } else {
            const q = goal(w), k = 1 - Math.exp(-dt * (w.state === 'aim' ? 6.5 : w.state === 'float' ? 1.7 : 30)); w.x += (q.x - w.x) * k; w.y += (q.y - w.y) * k; w.s += (q.s - w.s) * k;
            if (w.state === 'aim' && w.id === 'machado') w.r += dt * dir() * Math.min(16, 3 + (time - w.since) * 5); else w.r += near(w.r, q.r) * k; if (w.state !== 'aim') w.d = Math.max(0, w.d - dt * 4);
            if (tremble && w.state === 'home') { w.x += Math.sin(time * 60 + w.ph) * 1.6 * L.sc; w.r += Math.sin(time * 47 + w.ph) * 0.05; }
          }
          const cs = Math.cos(w.r); if (cs < -0.3) w.flip = true; else if (cs > 0.3) w.flip = false;           // com folga: na vertical ela não fica virando de lado
        }
        // escudo: na frente do peito dele; aparou, voa longe girando
        if (sh.fly > 0) { sh.fly -= dt; sh.x += sh.vx * L.sc * dt * 0.8; sh.y += sh.vy * L.sc * dt * 0.8; sh.vy += 620 * dt; sh.r += sh.vr * dt; sh.a = clamp(sh.fly * 1.6, 0, 1); if (sh.y > L.gy - 16 * L.sc) { sh.y = L.gy - 16 * L.sc; sh.vy *= -0.35; sh.vx *= 0.5; } }
        else { const c = x.chest('e'), f = dir(); sh.x = c.x + f * (74 + Math.sin(time * 1.7) * 4) * L.sc; sh.y = c.y + (16 + Math.sin(time * 2.1) * 6) * L.sc; sh.r = Math.sin(time * 1.3) * 0.12; sh.a = sh.on && !e.dead ? Math.min(1, sh.a + dt * 2.4) : 0; }
        for (let i = arrows.length - 1; i >= 0; i--) { const a = arrows[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.x = lerp(a.x0, a.x1, k); a.y = lerp(a.y0, a.y1, k); if (k >= 1 && !a.hit) { a.hit = 1; if (a.stay) { play('hit_arrow', { vol: 0.8 }); fx.dust(a.x, L.gy, 7); fx.chips(a.x, L.gy - 3, { n: 5, color: '#d8c39a', dir: -HALF, speed: 190 }); } } if (a.t > a.dur + a.stay) arrows.splice(i, 1); }
        for (let i = cracks.length - 1; i >= 0; i--) if ((cracks[i].t += dt) > 2.6) cracks.splice(i, 1);
      },
      back() { /* nada por trás da entrada: a cena é a arquibancada, desenhada em mid */ },
      /** Entre a pista e os lutadores: os quatro, as casas marcadas, os fios e tudo o que flutua sem estar apontado. */
      mid(c) {
        const sc = L.sc, a0 = c.globalAlpha, rail = railY();
        stand.forEach((s, i) => { const p = seatPos(i), top = p.y - s.hh + 4, vis = clamp((rail - top) / s.hh, 0, 1); c.drawImage(s.cv, 0, 0, s.cv.width, s.cv.height * vis, p.x - s.ww / 2, top, s.ww, s.hh * vis); });
        for (const q of cracks) crackArt(c, q); marks(c);
        const from = x.head('e'); from.y += 34 * sc;
        if (!e.dead && !over) for (const w of all) if (flying(w)) thread(c, from, w); else if (snapped > 0 && w.state === 'down') { c.globalAlpha = snapped * 1.6; thread(c, from, w); c.globalAlpha = a0; }
        for (const w of all) { if (w.state === 'aim' || (w.act && w.state !== 'home')) continue; if (w.state === 'down' && !(dying && !dying.up)) fallen(c, w); one(c, w); }
      },
      /** Na frente dos lutadores: o que aponta, o que ataca, o escudo e as flechas. */
      front(c) {
        for (const w of all) if (w.state === 'aim' || (w.act && w.state !== 'home')) { if (w.state === 'aim' && w.id === 'arco') sight(c, w); one(c, w); }
        if (sh.a > 0.02) { c.save(); c.globalAlpha = sh.a; c.translate(sh.x, sh.y); c.rotate(sh.r); const k = 0.74 * L.sc, m = R.METAL ? R.METAL[tier] : '#8fbfe0', d = R.METAL_D ? R.METAL_D[tier] : '#5a88a8'; c.drawImage(shieldArt(m, d), -48 * k, -52 * k, 96 * k, 104 * k); c.restore(); }
        for (const a of arrows) arrowArt(c, a, L.sc);
      },
      finish(win) {
        over = true; hush(); clearAim(); hero.dread = false; e.kneeling = false; broken = false; sh.on = false;
        if (win) { if (arena.grade) arena.gradeTo(null); play('reveal_legend', { vol: 0.8, delay: 0.6 }); arena.roar(1); all.forEach((w, i) => { if (w.state !== 'home') g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat' && stand[i]) { fly(w, 'home', 0.9, { spin: 7, up: 80, end: () => { stand[i].hop = 3; } }); } }, 500 + i * 160); }); g.setTimeout(() => { if (x.hud()) AoB.UI.banner(`${foe.name} caiu`, foe.defeat, { kind: 'gold', ms: 2000 }); }, 650); }
        else all.forEach((w, i) => { if (w.state !== 'home') { w.act = null; w.state = 'float'; turn += 1; } void i; });
      },
      exit() { if (cry) cry.remove(); cry = null; stand.length = 0; arrows.length = 0; },
      get qa() { return { W, aims, sh, stand, broken, dying, turnOf }; },
    };

    // ---------- desenho ----------
    function one(c, w) {
      const k = big() * w.s, a0 = c.globalAlpha, hot = w.state === 'aim', gl = halo(w.rgb), r = (hot ? 92 + Math.sin(time * 9) * 8 : 66) * L.sc * w.s;
      if (w.state !== 'home') { c.globalAlpha = a0 * (hot ? 0.95 : w.state === 'down' ? 0.35 : 0.6); c.drawImage(gl, w.x - r, w.y - r, r * 2, r * 2); }
      if (w.ghosts.length && !calm()) for (let i = 0; i < w.ghosts.length; i += 2) { const q = w.ghosts[i]; c.globalAlpha = a0 * (0.06 + i * 0.045); paint(c, w, q[0], q[1], q[2], big() * q[3], q[4], 0); }
      c.globalAlpha = a0; paint(c, w, w.x, w.y, w.r, k, w.flip, w.d);
    }
    /** O fio da mente: uma linha fina que ondula, com pulsos de luz correndo dele para a arma. */
    function thread(c, from, w) {
      const sc = L.sc, mx = (from.x + w.x) / 2 + Math.sin(time * 1.1 + w.ph) * 26 * sc, my = Math.min(from.y, w.y) - 24 * sc + Math.sin(time * 1.7 + w.ph) * 14 * sc, hot = w.state === 'aim', a0 = c.globalAlpha;
      c.beginPath(); c.moveTo(from.x, from.y); c.quadraticCurveTo(mx, my, w.x, w.y); c.strokeStyle = hot ? 'rgba(46,16,34,.6)' : 'rgba(46,16,34,.3)'; c.lineWidth = (hot ? 5 : 3.4) * sc; c.stroke(); c.strokeStyle = `rgba(${w.rgb},${hot ? 1 : 0.8})`; c.lineWidth = (hot ? 2.6 : 1.5) * sc; c.stroke();      // borda escura: no mármore claro a linha sozinha sumia
      c.fillStyle = '#fffbe8'; c.beginPath(); for (let i = 0; i < 3; i++) { const t = (time * (hot ? 1.1 : 0.45) + i / 3 + w.i * 0.13) % 1, u = 1 - t, px = u * u * from.x + 2 * u * t * mx + t * t * w.x, py = u * u * from.y + 2 * u * t * my + t * t * w.y, s = (hot ? 2.6 : 1.7) * sc; c.moveTo(px + s, py); c.arc(px, py, s, 0, 6.283); } c.globalAlpha = a0 * 0.8; c.fill(); c.globalAlpha = a0;
    }
    /** Arma no chão: um aro na cor dela e a seta que chama ("pise aqui"). */
    function fallen(c, w) {
      const sc = L.sc, y = L.gy + 4 * sc, bob = Math.sin(time * 5 + w.ph) * 4 * sc, ty = L.gy - 44 * sc + bob;
      c.strokeStyle = w.b.color; c.lineWidth = 2.4 * sc; c.beginPath(); c.ellipse(w.x, y, 34 * sc, 8 * sc, 0, 0, 6.283); c.stroke();
      c.fillStyle = w.b.color; c.strokeStyle = '#14100d'; c.lineWidth = 2 * sc; c.beginPath(); c.moveTo(w.x - 10 * sc, ty - 10 * sc); c.lineTo(w.x + 10 * sc, ty - 10 * sc); c.lineTo(w.x, ty + 5 * sc); c.closePath(); c.stroke(); c.fill();
    }
    /** A linha de mira do arco até a casa marcada. */
    function sight(c, w) {
      const tx = spot(w.cell), ty = L.gy; c.save(); c.setLineDash([7 * L.sc, 7 * L.sc]); c.lineDashOffset = -time * 40; c.strokeStyle = `rgba(${w.rgb},.7)`; c.lineWidth = 1.8 * L.sc; c.beginPath(); c.moveTo(w.x + Math.cos(w.r) * 40 * L.sc, w.y + Math.sin(w.r) * 40 * L.sc); c.lineTo(tx, ty); c.stroke(); c.restore();
    }
    /** As casas de cada arma apontada: faixa riscada no chão, coluna de luz e um sinal com forma própria (não só cor). */
    function marks(c) {
      if (!aims.length) return; const y = L.gy + 4, th = Math.max(10, x.h() * 0.034), sc = L.sc, pp = x.pos('p'), ep = x.pos('e'), a0 = c.globalAlpha, n = aims.length;
      aims.forEach((a, k) => {
        const w = W[a.id], rgb = w.rgb, cells = G.bladesCells(a, pp, ep), pu0 = 0.72 + Math.sin(time * 7 + k * 1.6) * 0.2, hh = x.h() * (k ? 0.12 : 0.2), y0 = y + th / n * k, t1 = th / n;
        for (const i of cells) {
          const cx = L.x0 + i * L.cell + 2, cw = L.cell - 4; c.globalAlpha = a0 * pu0; c.drawImage(column(rgb), cx, y - hh, cw, hh); c.globalAlpha = a0; c.fillStyle = `rgba(${rgb},${0.34 + pu0 * 0.2})`; c.fillRect(cx, y0, cw, t1); c.fillStyle = w.b.color; c.fillRect(cx, y0, cw, 3);
          c.save(); c.beginPath(); c.rect(cx, y0, cw, t1); c.clip(); c.strokeStyle = 'rgba(20,12,8,.5)'; c.lineWidth = 2; c.beginPath(); const lean = w.i % 2 ? 1 : -1, gap = 9 + w.i * 2; for (let q = -t1; q < cw + t1; q += gap) { c.moveTo(cx + q, y0 + t1); c.lineTo(cx + q + t1 * lean, y0); } c.stroke(); c.restore();
        }
        const gx = a.id === 'espada' ? hero.x : spot(a.cell), gy = L.gy + 2 * sc; c.strokeStyle = w.b.color; c.lineWidth = 3 * sc; c.lineJoin = 'round';
        if (a.id === 'espada') { const r = (36 + Math.sin(time * 8) * 3) * sc; c.beginPath(); c.ellipse(gx, gy, r, r * 0.26, 0, 0, 6.283); c.stroke(); c.beginPath(); for (let i = 0; i < 4; i++) { const q = time * 1.6 + i * HALF, ux = Math.cos(q), uy = Math.sin(q) * 0.26; c.moveTo(gx + ux * r * 0.78, gy + uy * r * 0.78); c.lineTo(gx + ux * r * 1.25, gy + uy * r * 1.25); } c.stroke(); }
        else if (a.id === 'arco') { const r = 26 * sc; c.beginPath(); c.ellipse(gx, gy, r, r * 0.28, 0, 0, 6.283); c.moveTo(gx + r * 0.4, gy); c.ellipse(gx, gy, r * 0.4, r * 0.12, 0, 0, 6.283); c.moveTo(gx - r * 1.5, gy); c.lineTo(gx - r * 0.7, gy); c.moveTo(gx + r * 0.7, gy); c.lineTo(gx + r * 1.5, gy); c.stroke(); }
        else if (a.id === 'martelo') { const r = L.cell * 1.42, q = 0.55 + ((time * 0.9) % 1) * 0.45; c.beginPath(); c.ellipse(gx, gy, r, r * 0.13, 0, 0, 6.283); c.stroke(); c.globalAlpha = a0 * (1 - q) * 1.6; c.beginPath(); c.ellipse(gx, gy, r * (1.55 - q), r * 0.13 * (1.55 - q), 0, 0, 6.283); c.stroke(); c.globalAlpha = a0; }
        else { const f = dir(), run = (time * 1.3) % 1; c.beginPath(); for (const i of cells) { const cx = spot(i) + f * (run - 0.5) * L.cell * 0.5, z = 9 * sc; c.moveTo(cx - f * z * 0.6, gy - z); c.lineTo(cx + f * z * 0.6, gy - z * 0.2); c.lineTo(cx - f * z * 0.6, gy + z * 0.6); } c.stroke(); }
      });
    }
    function crackArt(c, q) {
      const s = L.sc, a0 = c.globalAlpha, y = L.gy + 6 * s; c.globalAlpha = a0 * clamp((2.6 - q.t) / 0.8, 0, 1) * 0.75; c.strokeStyle = '#3a2618'; c.lineCap = 'round'; c.lineWidth = 3 * s; c.beginPath();
      for (const [dx, dy, ex, ey] of [[-30, -3, -78, 2], [28, -4, 74, -8], [-14, 6, -44, 13], [16, 6, 52, 12], [4, -6, 12, -13]]) { c.moveTo(q.x, y); c.lineTo(q.x + dx * s, y + dy * s); c.lineTo(q.x + ex * s, y + ey * s); } c.stroke(); c.fillStyle = '#4a3220'; c.beginPath(); c.ellipse(q.x, y, 17 * s, 4.5 * s, 0, 0, 6.283); c.fill(); c.globalAlpha = a0;
    }
  };

  // ---------- Mente do Primeiro: o prêmio, em qualquer luta ----------
  /** A secundária flutua atrás do ombro de quem usa o amuleto e ataca sozinha no evento 'ally'. Sem secundária, é a sombra da arma da mão. */
  AoB.MindArm = function (x) {
    const { pup, f, L, fx } = x, eq = f.equip || {}, main = !eq.alt || eq.alt === 'bare', it = D.item(main ? eq.weapon : eq.alt), a = it ? { art: it.art || it.cls, t: it.tier | 0, bone: !!it.bone, holy: !!it.gift, ench: main ? f.enchant : f.altEnchant } : null, side = x.side;
    const w = { x: 0, y: 0, r: -HALF, act: null, d: 0, on: false }; let time = 0;
    const home = () => { const c = x.chest(side); return { x: c.x - pup.facing * 62 * L.sc, y: c.y - (74 + Math.sin(time * 1.8) * 6) * L.sc }; };
    return {
      cls: it ? it.cls : 'fist',
      ally() {
        const c = x.chest(side === 'p' ? 'e' : 'p'), p = { x: w.x, y: w.y, r: w.r }, ang = Math.atan2(c.y - p.y, c.x - p.x), bow = a && (a.art === 'bow' || a.art === 'sopro' || a.art === 'xbow'), I = 0.3, h = x.head(side); fx.text(h.x, h.y - 10, 'Mente do Primeiro', { color: '#ffe9b0', size: 18, life: 0.9 });
        play(bow ? 'arrow_shot' : 'swing_light', { vol: 0.8, peakAt: bow ? undefined : I - 0.05, delay: bow ? 0.16 : 0 });
        w.act = { t: 0, f: t => { if (bow) { w.r = p.r + near(p.r, ang) * Math.min(1, t * 8); w.d = t < 0.16 ? t / 0.16 : 0; if (t > 0.16 && !w.shot) { w.shot = 1; fx.slash(w.x, w.y, c.x, c.y, { life: 0.18, width: 5, bend: 0, color: '#fff1c0' }); } return; } const k = t < I ? (t / I) ** 1.8 : 1 - soft((t - I) / 0.4); w.x = lerp(p.x, c.x - Math.cos(ang) * 32 * L.sc, k); w.y = lerp(p.y, c.y - Math.sin(ang) * 32 * L.sc, k); w.r = p.r + near(p.r, ang) * Math.min(1, t * 9); }, dur: 0.7 }; w.shot = 0; x.hold(I);
      },
      update(dt) { time += dt; const q = home(); if (!w.on) { w.on = true; w.x = q.x; w.y = q.y; } if (w.act) { w.act.t += dt; w.act.f(Math.min(w.act.t, w.act.dur)); if (w.act.t >= w.act.dur) w.act = null; return; } const k = 1 - Math.exp(-dt * 5); w.x += (q.x - w.x) * k; w.y += (q.y - w.y) * k; w.r += near(w.r, -HALF + pup.facing * 0.5 + Math.sin(time) * 0.12) * k; },
      draw(c) { if (!a || pup.dead) return; const g0 = halo('255,226,150'), r = 52 * L.sc, a0 = c.globalAlpha; c.globalAlpha = a0 * 0.6; c.drawImage(g0, w.x - r, w.y - r, r * 2, r * 2); c.globalAlpha = a0 * (main ? 0.62 : 1); paint(c, a, w.x, w.y, w.r, pup.armScale() * 0.85, Math.cos(w.r) < 0, w.d); c.globalAlpha = a0; },
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
