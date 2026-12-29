/* Encontros na cena — a parte que se vê e se usa (a regra mora em src/game/encounters.js). Serve à estrada e à Floresta Ancestral.
 * Cada encontro vira um grupo no mundo: a peça parada (carroça, altar, fogueira, ruína), quem está ali (mercador, ferido, bandidos)
 * e o que o pedido espalha (a roda caída, as ervas, o ladrão, o procurado, a emboscada). Nada aparece em janela sozinho: o herói vê
 * de longe, chega perto e escolhe (a janela só abre quando ele usa, e sempre com "seguir viagem").
 * Os bandidos não atacam do nada: enchem um medidor de desconfiança ("?") enquanto o herói está no raio deles — maior correndo,
 * bem menor se estão de costas ou cochilando à noite — e só quando enche ("!") vêm para cima. Dá para fugir correndo (eles desistem
 * longe do acampamento), passar de mansinho quando olham para o outro lado, ou chegar sem ser visto e atacar de surpresa.
 * Já o salteador é luta obrigatória: vem pela estrada direto para o herói (ou sai do mato depois que ele passa), corre mais que ele
 * e não desiste; quem chega atacando golpeia primeiro (foeDef.charged). O bando que alcança o herói também chega golpeando.
 * Corpos: os de gente comum emprestam o elenco da estrada (já pintado); bandidos e rivais são pintados na entrada da cena. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, { clamp } = AoB;
  // CHARGE_SPD: o salteador corre mais que o herói correndo (370): a luta dele não tem fuga
  const FOLLOW_SPD = 240, CHASE_SPD = 300, GIVE_UP = 1300, CHARGE_SPD = 520, COME_SPD = 120;

  // falas (variam por encontro e por momento; o sorteio é cosmético)
  const LINES = {
    carroca: { hi: ['Ei! Uma mão aqui? A roda saiu do eixo.', 'Essa estrada come roda de carroça.', 'Você tem cara de quem levanta peso.'], hi1: ['A carroça virou e a roda reserva rolou ladeira abaixo, lá atrás.'], wait: ['Lá para trás, na beira. Uma roda grande, não tem erro.'], done: ['Que os deuses da estrada paguem o resto.', 'Se for à feira, procure minha banca.'] },
    mercador: { hi: ['Preço de estrada: mais barato que na cidade. Quase.', 'Mercadoria honesta! Ou quase isso.', 'Hoje tenho uma peça rara. Só hoje.'] },
    altar: {},
    fogueira: { hi: ['Senta. O fogo é de todo mundo.', 'Sobrou sopa. Fria, mas sobrou.', 'De noite a estrada conta histórias. Quer ouvir?'] },
    herbalista: { hi: ['Cuidado onde pisa! Ah, desculpe. Procuro ervas.', 'Você tem olho bom? Preciso de alguém com olho bom.'], wait: ['As que brilham na beira, mais adiante.'], done: ['Obrigada! Vão virar poção boa.'] },
    mensageiro: { hi: ['Ai, meu pé... Você vai para o mesmo lado?', 'Torci o tornozelo e a carta tem pressa.'], wait: ['Cuidado: tem gente querendo essa carta.'] },
    perdido: { hi: ['Perdi a caravana. Você vai para onde?', 'Faz horas que ando em círculo.'], forest: ['Me perdi na mata. Já é a terceira vez que passo por esta árvore.'], follow: ['Logo atrás de você.', 'Que bom ter companhia.', 'Essa estrada é longa, hein?'], far: ['Ei! Espera por mim!', 'Não tão rápido!'] },
    ferido: { hi: ['...ainda respiro. Por pouco.', 'Salteadores. Três. Eu derrubei dois.'], follow: ['Minha lâmina é sua até a cidade.', 'Se vierem, deixa o primeiro comigo.'], far: ['Ei! Não me deixe para trás!'] },
    atacado: { thug: ['Passa a bolsa, velho! Rápido!', 'Grita mais alto, ninguém vem.'], victim: ['Socorro! Alguém!', 'Leve tudo, mas me deixe ir!'], thanks: ['Os deuses mandaram você!', 'Nunca vou esquecer isso.'] },
    patrulha: { hi: ['Estrada vigiada. Tudo em ordem?', 'Viajando sozinho? Cuidado com o que dorme no mato.'] },
    duelo: { hi: ['Indo para a arena? Um treino aqui mesmo!', 'Lâmina parada enferruja. Topa?'] },
    bandidos: { alert: ['Ali! Pega!', 'Olha quem veio pagar pedágio!', 'Cerquem!'] },
  };
  const pick = a => a[Math.floor(AoB.cosmetic.float(0, a.length))];

  /** Janela de escolha: texto de quem fala e uma lista de opções (ícone, nome, detalhe). Resolve com o id escolhido ou null. */
  function ask(o) {
    const UI = AoB.UI;
    return new Promise(res => {
      let done = false; const fin = v => { if (!done) { done = true; res(v); } };
      const box = el('div', { class: 'stack enc-ask' });
      if (o.who) box.append(el('p', { class: 'prose' }, el('b', null, o.who + ': '), o.text)); else box.append(el('p', { class: 'prose' }, o.text));
      if (o.note) box.append(el('div', { class: 'item__meta' }, o.note));
      const list = el('div', { class: 'stack enc-opts' });
      for (const op of o.options) {
        const b = UI.btn(op.label, { variant: op.primary ? 'primary' : op.quiet ? 'quiet' : 'ghost', icon: op.icon, disabled: !!op.disabled, why: op.why || '', sfx: op.sfx || undefined, onClick: () => { fin(op.id); h.close(); } });
        list.append(op.sub ? el('div', { class: 'enc-opt' }, b, el('small', { class: 'item__meta' }, op.sub)) : b);
      }
      box.append(list);
      if (UI.bannerOff) UI.bannerOff();           // a faixa da terra não fica por cima da escolha
      const h = UI.open({ id: 'enc', title: o.title, icon: o.icon || 'info', width: '30rem', cls: 'panel--small', body: box, onClose: () => fin(null) });
    });
  }

  AoB.Enc = { ask, LINES };
  /** Controlador dos encontros de um lugar. o = { state, place, hero, G: { WALK, NPC_Y, PROP }, say, stop, fight, save, refresh, body?, isNight, after? } */
  AoB.Enc.make = function (o) {
    const { state, place, hero, G } = o, UI = AoB.UI, D = AoB.Data, Game = AoB.Game, R = AoB.Render, EP = R.EncProps, E = Game.ENC;
    const C = AoB.cosmetic, list = () => Game.encList(state, place);
    let groups = [], t = 0, busy = false;

    // ---------- montar os grupos ----------
    function equipOf(def) { return R.equipLook({ weapon: def.weapon, body: def.body, head: def.head, offhand: def.offhand }); }
    function pupAt(look, origin, equip, x, y, facing, scale) { const p = new R.Puppet({ look, origin, equip, facing: facing || 1, scale: scale || look.scale || 1 }); p.driven = true; p.x = p.px = p.tx = x; p.y = y; return p; }
    function civ(i, x, facing) {
      const body = o.body ? o.body(i) : null, n = Game.encNpc(state, place, i, body ? { origin: body.origin, sex: body.look.sex } : null);
      const look = body ? Object.assign({}, n.look, { sex: body.look.sex, skin: body.look.skin, tint: body.look.tint }) : n.look;
      return { pup: pupAt(look, n.origin, body ? Object.assign({}, body.equip) : { cls: 'staff', body: 'light', head: -1 }, x, G.NPC_Y, facing, 0.94), name: n.name, role: n.role };
    }
    /** Cabelo e barba do comparsa: sai do id do encontro (estável) e nunca é igual ao do chefe. */
    function buddyHair(def, what) {
      const G = AoB.Game, D = AoB.Data, u = ((AoB.hashStr(def.id + '|' + what) >>> 0) % 997) / 997, sex = def.look.sex === 'f' ? 'f' : 'm';
      if (what === 'h') { const v = G.pickHair(u, sex, def.origin); return v === (def.look.hairStyle | 0) ? (v + 1) % D.hairStyles.length : v; }
      if (sex === 'f') return 0;
      const v = G.pickBeard(u, sex, def.origin); return v === (def.look.beard | 0) && def.origin !== 'anao' ? 0 : v;
    }
    function foes(def, x, n, facing) {
      const out = [{ pup: pupAt(def.look, def.origin, equipOf(def), x, G.NPC_Y + 6, facing, def.look.scale), def }];
      // o comparsa usa o MESMO corpo pintado (sexo, pele, roupa e armas): outro cabelo, outra barba, outro tamanho — de graça
      if (n > 1) { const lk = Object.assign({}, def.look, { hairStyle: buddyHair(def, 'h'), beard: buddyHair(def, 'b'), hair: AoB.Data.looks.hair[(AoB.hashStr(def.id) >>> 0) % AoB.Data.looks.hair.length] }); out.push({ pup: pupAt(lk, def.origin, equipOf(def), x + 130 * facing * -1, G.NPC_Y - 4, facing, (def.look.scale || 1) * 0.94), def, mate: true }); }
      // estado do bando (quem é hostil usa: calmo → desconfiado → alerta → voltando)
      out.mode = 'calm'; out.sus = 0; out.turnT = C.float(2, 5); out.cool = 0;
      return out;
    }
    function guardLook(i) {
      const e = list()[i], city = D.cityOrder.find(c => D.cityBiome[c] === e.b) || state.world.city, def = (D.npcs[city] || {}).gate || (D.npcs.porto || {}).gate;
      return { def, origin: { porto: 'humano', gorkhal: 'orc', sylvaneth: 'elfo', kharzum: 'anao' }[city] || 'humano' };
    }
    function build(i) {
      const e = list()[i], gr = { i, e, t: e.t, npc: null, npc2: null, band: null, follow: null, animal: null, picks: [], greeted: false, sus: 0, mode: 'calm', cool: 0, turnT: C.float(2, 5), actT: C.float(1, 4), seen: false, blocked: false };
      const s = e.s, x = e.x, night = o.isNight();
      switch (e.t) {
        // consertada (roda posta ou devolvida): a carroça fica em pé — antes o desenho era sempre o da tombada, e o conserto não aparecia
        case 'carroca': gr.prop = () => (s === E.DONE ? EP.P.cartFixed(e.b) : EP.P.cart(e.b, e.v === 1)); gr.npc = civ(i, x + 150, -1);
          if (e.v === 1 && s === E.ACTIVE && !(e.m & 1)) gr.picks.push({ j: 0, x: e.k[0], kind: 'wheel' }); break;
        case 'mercador': gr.prop = () => EP.P.stall(e.b); gr.npc = civ(i, x + 160, -1); break;
        case 'altar': gr.prop = () => EP.P.altar(e.b); break;
        case 'fogueira': gr.prop = () => EP.P.camp(e.b, false); gr.fire = true; gr.npc = civ(i, x + 100, -1); break;
        case 'ruinas': gr.prop = () => EP.P.ruins(e.b); if (e.v === 1 && s === E.ACTIVE) { gr.band = foes(Game.encFoe(state, place, i, 'guardiao'), x + 90, 1, -1); gr.band.mode = 'stand'; } break;
        case 'tesouro': gr.prop = () => EP.P.bush(e.b); if (s === E.ACTIVE) { gr.band = foes(Game.encFoe(state, place, i, 'bandido'), x + 110, 1, -1); gr.band.mode = 'stand'; } break;
        case 'bandidos': gr.prop = () => EP.P.camp(e.b, true); gr.fire = true; if (s < E.DONE) { gr.band = foes(Game.encFoe(state, place, i, 'bandido'), x - 70, 2, night ? 1 : C.float(0, 1) < 0.5 ? 1 : -1); gr.band.hostile = true; gr.band.home = x; gr.band.sleep = night; } break;
        case 'duelo': if (s < E.DONE) { gr.band = foes(Game.encFoe(state, place, i, 'duelista'), x, 1, -1); gr.band.mode = 'train'; } break;
        case 'animal': if (s === E.NEW) gr.animal = { kind: Game.encRareKind(place, e), x, facing: -1, t: C.float(0, 9), run: 0, nib: 2 }; break;
        case 'patrulha': { const gl = guardLook(i), n = Game.encNpc(state, place, i); if (gl.def) { const eq = { cls: 'spear', body: 'medium', bodyTier: 1, head: 2, shield: true, shieldTier: 1 };
          gr.npc = { pup: pupAt(Object.assign({}, gl.def.look, { hairStyle: 2 }), gl.origin, eq, x - 50, G.NPC_Y, 1, 0.96), name: n.name, role: 'Guarda' };
          gr.npc2 = { pup: pupAt(Object.assign({}, gl.def.look, { hairStyle: 4, beard: 1 }), gl.origin, eq, x + 60, G.NPC_Y - 4, -1, 0.94), name: 'Guarda', role: 'Guarda' }; gr.patrol = { a: x - 180, b: x + 180, goal: x + 180, wait: 1 }; }
          if (e.v === 1 && s === E.ACTIVE && e.n === 0 && e.k[0]) { gr.sub = foes(Game.encFoe(state, place, i, 'procurado'), e.k[0], 2, -1); gr.sub.hostile = true; gr.sub.home = e.k[0]; gr.sub.sleep = night; } break; }
        case 'herbalista': if (s < E.DONE) gr.npc = civ(i, x, -1); if (s === E.ACTIVE) e.k.forEach((kx, j) => { if (!((e.m >> j) & 1)) gr.picks.push({ j, x: kx, kind: 'herb' }); }); break;
        case 'mensageiro': gr.npc = civ(i, x, -1); gr.limp = true; if (s === E.ACTIVE && (e.m & 1) && !(e.n & 2) && e.k[0]) { gr.sub = foes(Game.encFoe(state, place, i, 'ladrao'), e.k[0], 1, -1); gr.sub.mode = 'block'; } break;
        case 'perdido': if (s === E.NEW) gr.npc = civ(i, x, -1); else if (s === E.ACTIVE) { gr.npc = civ(i, e.fx || hero.x - 90, 1); gr.follow = true; }
          if (e.v === 1 && s === E.ACTIVE && e.n === 0 && e.k[0]) { gr.sub = foes(Game.encFoe(state, place, i, 'bandido'), e.k[0], 2, -1); gr.sub.hostile = true; gr.sub.home = e.k[0]; gr.sub.sleep = false; } break;
        case 'ferido': if (s === E.NEW) { gr.npc = civ(i, x, -1); gr.hurt = true; } else if (s === E.ACTIVE && place === 'road') { gr.npc = civ(i, e.fx || hero.x - 90, 1); gr.follow = true; } break;
        case 'salteador': if (e.v === 1) gr.prop = () => EP.P.bush(e.b);
          if (s < E.DONE) { gr.band = foes(Game.encFoe(state, place, i, 'salteador'), x, 1, -1); gr.band.charge = true; gr.band.mode = e.v === 1 ? 'hide' : 'come'; } break;
        case 'atacado': if (s === E.NEW) { gr.npc = civ(i, x - 60, 1); gr.victim = true; gr.band = foes(Game.encFoe(state, place, i, Game.encFoeRole(state, place, i)), x + 60, 1, -1); gr.band.mode = 'threat'; }
          else if (s === E.DONE) gr.npc = civ(i, x - 60, 1); break;
      }
      if (gr.npc) { gr.npc.pup.setState('idle'); if (gr.hurt || gr.limp) gr.npc.pup.setState('stun'); if (gr.victim) gr.npc.pup.setState('guard'); }
      for (const b of [gr.band, gr.sub]) if (b) for (const f of b) f.pup.setState(b.sleep ? 'stun' : 'idle');
      return gr;
    }
    // flash = a peça acabou de mudar na frente do herói (a carroça que levanta): um clarão curto marca a troca do desenho
    function rebuild(i, flash) { const k = groups.findIndex(g2 => g2.i === i); const gr = build(i); if (flash) gr.flashT = t; if (k >= 0) groups[k] = gr; else groups.push(gr); o.changed && o.changed(); }
    function buildAll() { groups = list().map((e, i) => build(i)); }
    buildAll();

    // ---------- quem está perto ----------
    const pupsOf = gr => { const out = []; if (gr.npc) out.push(gr.npc.pup); if (gr.npc2) out.push(gr.npc2.pup); for (const b of [gr.band, gr.sub]) if (b) for (const f of b) out.push(f.pup); return out; };
    // quem corre atrás do herói (salteador em investida) fica sempre na cena, por mais longe que o encontro tenha ficado
    const inView = (gr, x, r) => Math.abs(gr.e.x - x) < r || (gr.band && gr.band.charge && (gr.band.mode === 'alert' || gr.band.mode === 'charge' || gr.band.mode === 'down')) || (gr.follow && gr.npc) || gr.picks.some(p => Math.abs(p.x - x) < r) || (gr.sub && Math.abs(gr.sub[0].pup.x - x) < r);

    // ---------- passo ----------
    function shout(pup, name, text) { o.say(pup, name, text); }
    // ambush: o herói chegou de surpresa (o rival começa Exposto); charged: o rival veio para cima (golpeia primeiro)
    function startFight(def, ambush, charged) {
      if (busy || UI.stack.length || AoB.Engine.busy) return; busy = true;
      const d = Object.assign({}, def, ambush ? { ambushed: true } : {}, charged ? { charged: true } : {});
      o.fight(d);
    }
    function hostileStep(b, dt, vx, running) {
      const lead = b[0].pup, dx = hero.x - lead.x, d = Math.abs(dx), moving = Math.abs(vx) > 1;
      if (d < 900 && b.mode === 'calm' && AoB.Tips) AoB.Tips.first('road_ambush');     // aviso de primeira vez: dá para chegar de surpresa
      const unseen = !!(o.cover && o.cover());        // voando no pégaso ou no breu da pantera (src/scenes/ride.js)
      if (unseen && b.mode === 'alert') { b.mode = 'back'; b.cool = 6; }
      if (b.mode === 'alert') {
        // um respiro entre o "!" e a corrida: dá para ver, decidir e fugir (correndo, o herói é mais rápido que eles)
        if (b.react > 0) { b.react -= dt; for (const f of b) { f.pup.facing = Math.sign(hero.x - f.pup.x) || f.pup.facing; } return; }
        for (const f of b) { const s = Math.sign(hero.x - f.pup.x); f.pup.facing = s || f.pup.facing; if (f.pup.state !== 'walk') f.pup.setState('walk', { dir: 1 }); f.pup.x += s * CHASE_SPD * dt * (f.mate ? 0.92 : 1); f.pup.tx = f.pup.x; f.pup.t += dt * 0.6; }
        if (d < 70 && !UI.stack.length) { if (o.ram && o.ram(lead)) { knock(b, false); return; } startFight(b[0].def, false, true); return; }          // alcançou: chega golpeando (montado no carneiro, leva uma marrada)
        if (Math.abs(lead.x - b.home) > GIVE_UP || d > 1500) { b.mode = 'back'; b.cool = 6; AoB.Audio.play('ui_back', { vol: 0.3, caption: false }); }
        return;
      }
      if (b.mode === 'back') {
        if (b.stun > 0) { if (slide(b, dt)) for (const f of b) f.pup.setState('idle'); return; }
        let home = true; for (const f of b) { const goal = b.home + (f.mate ? 130 : -70), s = Math.sign(goal - f.pup.x); if (Math.abs(goal - f.pup.x) > 6) { home = false; f.pup.facing = s; if (f.pup.state !== 'walk') f.pup.setState('walk', { dir: 1 }); f.pup.x += s * 160 * dt; f.pup.tx = f.pup.x; } else if (f.pup.state === 'walk') f.pup.setState('idle'); }
        b.cool -= dt; if (home && b.cool <= 0) { b.mode = 'calm'; b.sus = 0; } return;
      }
      // calmo: de dia olham para um lado e para o outro; à noite cochilam em volta do fogo
      if (!b.sleep && (b.turnT -= dt) <= 0) { b.turnT = C.float(2.5, 6); lead.facing = -lead.facing; }
      const behind = dx * lead.facing < 0, R0 = Game.encNoticeR(moving, running, b.sleep, behind);
      if (d < R0 && !unseen) b.sus = Math.min(1, b.sus + dt * (0.55 + (1 - d / R0) * 1.9) * (running ? 1.6 : 1));
      else b.sus = Math.max(0, b.sus - dt * 0.35);
      if (b.sus >= 1) {
        b.mode = 'alert'; b.react = 0.8; b.sleep = false; for (const f of b) { f.pup.setState('idle'); }
        AoB.Audio.play('whistle', { vol: 0.5 }); AoB.Audio.play('telegraph', { vol: 0.45, delay: 0.15 });
        shout(lead, b[0].def.name, pick(LINES.bandidos.alert)); if (!UI.stack.length) UI.banner('Emboscada!', 'Lute ou fuja correndo', { kind: 'red', ms: 1300 });
      }
    }
    // marrada do carneiro (o.ram): o bando voa para trás e fica tonto (RAM_STUN); o salteador (final) desiste da emboscada
    function knock(b, final) {
      const M = Game.MOUNT;
      for (const f of b) { const s = Math.sign(f.pup.x - hero.x) || -hero.facing; f.kv = s * M.RAM_KNOCK * 5 * (f === b[0] ? 1 : 0.75); f.pup.facing = -s; f.pup.setState('stun'); }
      b.mode = final ? 'down' : 'back'; b.stun = M.RAM_STUN; b.cool = 8;
    }
    /** Um passo do voo de quem levou a marrada. true quando a tontura acabou. */
    function slide(b, dt) {
      const k = Math.exp(-5 * dt); for (const f of b) { f.pup.x += (f.kv || 0) * dt; f.pup.tx = f.pup.x; f.kv = (f.kv || 0) * k; }
      return (b.stun -= dt) <= 0;
    }
    // salteador: espera (no mato, ou andando pela estrada na sua direção), grita e corre para cima; não desiste nem perde de vista
    function chargeStep(gr, b, dt) {
      const f = b[0], p = f.pup, dx = hero.x - p.x, d = Math.abs(dx), s = Math.sign(dx) || p.facing;
      if (b.mode === 'down') {                       // derrubado pela marrada: levanta e some no mato (a emboscada acabou, sem prêmio)
        if (slide(b, dt) && !UI.stack.length) { Game.encDecline(state, place, gr.i); o.save(); UI.toast(`${f.def.name} levantou tonto e sumiu no mato.`, { icon: 'boot' }); rebuild(gr.i); }
        return;
      }
      const alarm = () => {
        b.mode = 'alert'; b.react = gr.e.v === 1 ? 0.35 : 0.55; p.facing = s; p.setState('idle');
        AoB.Audio.play('telegraph', { vol: 0.55 }); AoB.Audio.play('swing_heavy', { vol: 0.3, delay: 0.12, rate: 0.8 });
        shout(p, f.def.name, f.def.line); if (!UI.stack.length) UI.banner('Atacado!', 'Ele corre mais que você: o primeiro golpe é dele', { kind: 'red', ms: 1500 });
      };
      if (o.cover && o.cover()) {                    // não vê o herói: fica onde está; quem ia correndo para e procura
        if (p.state === 'walk') p.setState('idle'); if (b.mode === 'charge') { b.mode = 'alert'; b.react = 0.5; } return;
      }
      if (b.mode === 'hide') {                       // no mato: sai pelas costas de quem ACABOU de passar (ou de quem chegou perto demais)
        if ((dx > 150 && dx < 700) || d < 120) { AoB.Audio.play('shuffle', { vol: 0.6 }); AoB.Audio.play('step_grass', { vol: 0.5, delay: 0.1 }); alarm(); }
        return;
      }
      if (b.mode === 'come') {                       // vem pela estrada, andando, olhando para o herói
        p.facing = s; if (d < 1300 && d > 60) { if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += s * COME_SPD * dt; p.tx = p.x; }
        if (d < 560) alarm(); return;
      }
      p.facing = s;
      if (b.mode === 'alert') { if ((b.react -= dt) > 0) return; b.mode = 'charge'; }
      if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += s * Math.min(CHARGE_SPD * dt, Math.max(0, d - 50)); p.tx = p.x; p.t += dt * 0.7;
      if (d < 70 && !UI.stack.length) { if (o.ram && o.ram(p)) { knock(b, true); return; } startFight(f.def, false, true); }
    }
    function followStep(gr, dt) {
      const p = gr.npc.pup, goal = hero.x - hero.facing * 90, dx = goal - p.x, far = Math.abs(hero.x - p.x) > 1400;
      if (far) { if (p.state === 'walk') p.setState('idle'); p.facing = Math.sign(hero.x - p.x) || 1; if ((gr.callT = (gr.callT || 0) - dt) <= 0) { gr.callT = 7; shout(p, gr.npc.name, pick(LINES[gr.t].far)); } }
      else if (Math.abs(dx) > 30) { const s = Math.sign(dx); p.facing = s; if (p.state !== 'walk') p.setState('walk', { dir: 1 }); p.x += s * Math.min(FOLLOW_SPD, Math.abs(dx) * 3) * dt; p.tx = p.x; }
      else if (p.state === 'walk') { p.setState('idle'); p.facing = Math.sign(hero.x - p.x) || p.facing; }
      gr.e.fx = Math.round(p.x);
      if ((gr.chatT = (gr.chatT == null ? C.float(14, 24) : gr.chatT) - dt) <= 0) { gr.chatT = C.float(22, 40); if (!far && !UI.stack.length) shout(p, gr.npc.name, pick(LINES[gr.t].follow)); }
    }
    function update(dt, vx, running) {
      t += dt; if (UI.stack.length) return;
      const hx = hero.x;
      for (const gr of groups) {
        if (!inView(gr, hx, 2400)) continue;
        for (const p of pupsOf(gr)) p.update(dt);
        const e = gr.e, d = Math.abs(hx - e.x);
        if (gr.follow && gr.npc) followStep(gr, dt);
        else if (gr.npc && !gr.victim) {
          const p = gr.npc.pup, dn = Math.abs(hx - p.x);
          if (gr.patrol) { const P2 = gr.patrol; if (P2.wait > 0) { P2.wait -= dt; if (P2.wait <= 0) { P2.goal = P2.goal === P2.a ? P2.b : P2.a; } } else { for (const q of [gr.npc.pup, gr.npc2.pup]) { const s = Math.sign(P2.goal - p.x); q.facing = s || q.facing; if (q.state !== 'walk') q.setState('walk', { dir: 1 }); q.x += s * 48 * dt; q.tx = q.x; } if (Math.abs(P2.goal - p.x) < 4) { P2.wait = C.float(2, 4); gr.npc.pup.setState('idle'); gr.npc2.pup.setState('idle'); } } }
          else if (dn < 420 && dn > 14) p.facing = Math.sign(hx - p.x);
          if (gr.hurt && (gr.actT -= dt) <= 0) { gr.actT = C.float(3, 6); p.setState('hurt'); setTimeout(() => { if (gr.npc && gr.npc.pup === p && !p.dead && gr.hurt) p.setState('stun'); }, 420); }
          if (dn < 230 && !gr.greeted) { gr.greeted = true; const L = LINES[e.t] || {}, ln = e.s === E.DONE ? L.done : e.s === E.ACTIVE ? L.wait : place === 'forest' && L.forest ? L.forest : e.t === 'carroca' && e.v === 1 ? L.hi1 : L.hi; if (ln) shout(p, gr.npc.name, Array.isArray(ln) ? pick(ln) : ln); }
          if (dn > 700) gr.greeted = false;
        }
        // atacado: o bandido ameaça, a vítima se encolhe; passou reto, o viajante é roubado
        if (gr.band && gr.band.mode === 'threat') {
          const th = gr.band[0].pup; th.facing = -1; if ((gr.actT -= dt) <= 0 && th.state === 'idle') { gr.actT = C.float(2, 3.4); th.attack(th.nextSwing(), {}); AoB.Audio.play('whiff', { vol: 0.25, caption: false }); }
          if (d < 700 && !gr.seen) { gr.seen = true; shout(gr.npc.pup, gr.npc.name, pick(LINES.atacado.victim)); setTimeout(() => { if (gr.band && groups.includes(gr)) shout(th, gr.band[0].def.name, pick(LINES.atacado.thug)); }, 1700); }
          if (gr.seen && Math.abs(hx - e.x) > 1100 && !UI.stack.length) { Game.encDecline(state, place, gr.i); o.save(); UI.toast('A vítima foi roubada. Quem atacou sumiu no mato.', { icon: 'debuff' }); rebuild(gr.i); continue; }
        }
        if (gr.band && gr.band.mode === 'train') { const p = gr.band[0].pup; if ((gr.actT -= dt) <= 0 && p.state === 'idle') { gr.actT = C.float(2.6, 4.5); p.attack(p.nextSwing(), {}); AoB.Audio.play('swing_light', { vol: 0.25, caption: false }); } const dd = Math.abs(hx - p.x); if (dd < 520 && dd > 14) p.facing = Math.sign(hx - p.x); if (dd < 260 && !gr.greeted) { gr.greeted = true; shout(p, gr.band[0].def.name, pick(LINES.duelo.hi)); } }
        if (gr.band && gr.band.mode === 'stand') { const p = gr.band[0].pup; p.facing = Math.sign(hx - p.x) || -1; }
        for (const b of [gr.band, gr.sub]) if (b && b.hostile) hostileStep(b, dt, vx, running);
        if (gr.band && gr.band.charge) chargeStep(gr, gr.band, dt);
        // o ladrão fica no meio da estrada: quem tenta passar com a carta é parado
        if (gr.sub && gr.sub.mode === 'block') { const th = gr.sub[0].pup, dd = hx - th.x; th.facing = Math.sign(dd) || -1; if (Math.abs(dd) < 200 && !gr.blocked) { gr.blocked = true; thief(gr); } if (Math.abs(dd) > 600) gr.blocked = false; if (dd > 40 && !busy) { hero.x = hero.px = hero.tx = th.x - 70; } }
        // bicho raro: chegar correndo espanta para sempre
        if (gr.animal) { const a = gr.animal; a.t += dt; const da = Math.abs(hx - a.x);
          if (a.run > 0) { a.run -= dt; a.x += a.facing * 360 * dt; if (a.run <= 0) { gr.animal = null; } }
          else if (running && da < 420 && e.s === E.NEW) { a.run = 3; a.facing = a.x >= hx ? 1 : -1; Game.encAnimal(state, place, gr.i, true); o.save(); UI.toast(`${D.rareAnimals[a.kind]} fugiu. Bicho raro se chega andando.`, { icon: 'paw' }); }
          else if ((a.nib -= dt) <= 0) { a.nib = C.float(2, 5); if (da > 200 && C.float(0, 1) < 0.4) a.facing = -a.facing; else a.facing = a.x >= hx ? -1 : 1; } }
      }
    }
    function thief(gr) {
      if (UI.stack.length || busy) return; o.stop(gr.sub[0].pup.x); const def = gr.sub[0].def;
      AoB.Audio.play('telegraph', { vol: 0.45 });
      ask({ title: def.name, icon: 'scroll', who: def.name, text: def.line, options: [{ id: 'fight', label: 'Lutar pela carta', icon: 'sword', primary: true, sub: `${def.title}, nível ${def.level}.` }, { id: 'give', label: 'Entregar a carta', icon: 'scroll', sub: 'O pedido acaba aqui.' }] }).then(ch => {
        if (ch === 'fight') startFight(def); else if (ch === 'give') { Game.encYieldLetter(state, gr.i); o.save(); AoB.Audio.play('ui_back'); UI.toast('A carta ficou com o ladrão.', { icon: 'scroll' }); rebuild(gr.i); o.refresh(); }
      });
    }

    // ---------- o que dá para usar ----------
    function near() {
      const hx = hero.x; let best = null, bd = 1e9;
      const cand = (d, r, n) => { if (d < r && d < bd) { bd = d; best = n; } };
      for (const gr of groups) {
        const e = gr.e; if (!inView(gr, hx, 600)) continue;
        for (const p of gr.picks) cand(Math.abs(hx - p.x), 80, { gr, kind: 'pick', p, lab: 'Pegar', name: p.kind === 'wheel' ? 'Roda reserva' : place === 'forest' ? 'Cogumelo-lua' : 'Erva-de-sol', ax: p.x, ay: G.WALK - 70 });
        if (gr.band && !gr.band.hostile && !gr.band.charge && gr.band.mode !== 'threat') { const p = gr.band[0].pup; cand(Math.abs(hx - p.x), 100, { gr, kind: 'foe', lab: gr.band.mode === 'train' ? 'Duelo' : 'Lutar', name: gr.band[0].def.name, pup: p }); }
        if (gr.band && gr.band.mode === 'threat') { const p = gr.band[0].pup; cand(Math.min(Math.abs(hx - p.x), Math.abs(hx - gr.npc.pup.x)), 150, { gr, kind: 'defend', lab: 'Defender', name: gr.npc.name, pup: p }); }
        for (const b of [gr.band, gr.sub]) if (b && b.hostile && b.mode === 'calm') { const p = b[0].pup; cand(Math.abs(hx - p.x), 130, { gr, kind: 'ambush', b, lab: 'Atacar de surpresa', name: b[0].def.name, pup: p }); }
        if (gr.animal && gr.animal.run <= 0 && e.s === E.NEW) cand(Math.abs(hx - gr.animal.x), 130, { gr, kind: 'animal', lab: 'Chegar devagar', name: D.rareAnimals[gr.animal.kind], ax: gr.animal.x, ay: G.NPC_Y - 110 });
        if (gr.npc && !gr.follow && !gr.victim) cand(Math.abs(hx - gr.npc.pup.x), 95, { gr, kind: 'npc', lab: 'Conversar', name: gr.npc.name, pup: gr.npc.pup });
        if (gr.npc2) cand(Math.abs(hx - gr.npc2.pup.x), 95, { gr, kind: 'npc', lab: 'Conversar', name: 'Patrulha', pup: gr.npc2.pup });
        const PL = { altar: e.s === E.NEW ? 'Oferecer' : 'Olhar', fogueira: e.s === E.NEW ? 'Descansar' : null, ruinas: e.s === E.NEW ? 'Procurar' : null, tesouro: e.s === E.NEW ? 'Pegar' : null, mercador: 'Negociar' }[e.t];
        if (PL) cand(Math.abs(hx - e.x) + 4, e.t === 'ruinas' ? 170 : 120, { gr, kind: 'prop', lab: PL, name: propName(gr), ax: e.x, ay: G.PROP - (e.t === 'ruinas' ? 250 : e.t === 'altar' ? 200 : 120) });
      }
      return best;
    }
    const propName = gr => ({ altar: (D.omens[gr.e.b] || D.omens.campos).shrine, fogueira: 'Fogueira', ruinas: 'Ruínas', tesouro: 'Brilho no mato', mercador: gr.npc ? gr.npc.name : 'Mercador' }[gr.e.t] || D.encounters[gr.e.t].name);
    /** O ponto do mundo sob um clique (gente, peça ou coisa para pegar): devolve o x para andar até lá, ou null. */
    function hit(wx, wy) {
      for (const gr of groups) {
        for (const p of pupsOf(gr)) if (Math.abs(wx - p.x) < 30 && wy > p.y - p.height && wy < p.y + 6) return p.x;
        for (const p of gr.picks) if (Math.abs(wx - p.x) < 40 && wy > G.WALK - 90 && wy < G.WALK + 20) return p.x;
        if (['altar', 'fogueira', 'ruinas', 'tesouro', 'mercador', 'carroca'].includes(gr.e.t) && Math.abs(wx - gr.e.x) < 110 && wy > G.PROP - 220 && wy < G.PROP + 20) return gr.e.x;
      }
      return null;
    }

    // ---------- usar ----------
    function pay(p, title) {
      if (!p) return; const bits = [];
      if (p.gold) bits.push(`+${p.gold} ouro`); if (p.xp) bits.push(`+${p.xp} XP`); for (const id of p.items) bits.push(D.item(id).name);
      for (const m in p.mats) bits.push(Game.matLabel(m, p.mats[m])); if (p.renown) bits.push(`+${p.renown} renome`);
      AoB.Audio.play(p.gold ? 'coin_big' : 'pickup', { vol: 0.6 }); if (p.items.length) AoB.Audio.play('reveal_uncommon', { vol: 0.4, delay: 0.12 });
      UI.toast((title ? title + ': ' : '') + bits.join(' · '), { icon: p.items.length ? 'bag' : 'coin', kind: 'good' });
      if (p.levels && p.levels.length) { AoB.Audio.play('levelup', { vol: 0.7, delay: 0.2 }); UI.banner('Nível ' + state.hero.level, 'Pontos para distribuir na Ficha', { kind: 'gold', ms: 1800 }); }
      o.refresh();
    }
    async function use(n) {
      if (!n || busy || UI.stack.length || AoB.Engine.busy) return;
      const gr = n.gr, e = gr.e, i = gr.i, hr = state.hero;
      if (n.pup) o.stop(n.pup.x); else o.stop(n.ax != null ? n.ax : e.x);
      if (n.kind === 'pick') {
        const c = Game.encPick(state, place, i, n.p.j); if (c < 0) return; o.save();
        AoB.Audio.play('pickup', { vol: 0.7 }); AoB.Audio.play('reveal_uncommon', { vol: 0.3, delay: 0.08 });
        const need = Game.encNeed(e); UI.toast(n.p.kind === 'wheel' ? 'Roda reserva: volte ao mercador' : `${n.name} ${c}/${need}`, { icon: n.p.kind === 'wheel' ? 'search' : 'leaf', kind: 'good' });
        rebuild(i); return;
      }
      if (n.kind === 'ambush') { AoB.Audio.play('dodge', { vol: 0.5 }); startFight(n.b[0].def, true); return; }
      if (n.kind === 'defend') { AoB.Audio.play('telegraph', { vol: 0.5 }); startFight(gr.band[0].def, false); return; }
      if (n.kind === 'foe') {
        const d = gr.band[0].def; AoB.Audio.play('telegraph', { vol: 0.45 });
        const ch = await ask({ title: d.name, icon: e.t === 'duelo' ? 'crown' : 'sword', who: d.name, text: d.line, note: `${d.title}, nível ${d.level}.${d.noPenalty ? ' Treino: perder não custa ouro.' : ''}`,
          options: [{ id: 'go', label: e.t === 'duelo' ? 'Aceitar o duelo' : 'Lutar', icon: 'sword', primary: true }, { id: 'no', label: e.t === 'tesouro' ? 'Largar a moeda e sair' : 'Agora não', icon: 'retreat', quiet: true }] });
        if (ch === 'go') startFight(d); else if (ch === 'no' && e.t === 'tesouro') { Game.encDecline(state, place, i); o.save(); rebuild(i); }
        return;
      }
      if (n.kind === 'animal') {
        const r = Game.encAnimal(state, place, i, false); if (!r) return; o.save(); const Om = D.omens[r.omen];
        AoB.Audio.play('heal', { vol: 0.6 }); AoB.Audio.play('reveal_rare', { vol: 0.5, delay: 0.15 });
        UI.banner(Om.name, Om.text, { kind: 'gold', ms: 2400 }); if (gr.animal) { gr.animal.run = 3; gr.animal.facing = gr.animal.x >= hero.x ? 1 : -1; }
        o.refresh(); return;
      }
      if (n.kind === 'prop' || n.kind === 'npc') return useEvent(gr, n);
    }
    async function useEvent(gr, n) {
      const e = gr.e, i = gr.i, hr = state.hero, who = gr.npc ? gr.npc.name : null, city = D.cities[(state.world.road || {}).to] || null, cityName = city ? city.name : 'a cidade';
      const back = (txt) => shout(gr.npc ? gr.npc.pup : hero, gr.npc ? gr.npc.name : hr.name, txt);
      switch (e.t) {
        case 'carroca': {
          if (e.s === E.DONE) return back(pick(LINES.carroca.done));
          if (e.v === 0 && e.s === E.NEW) {
            const rw = Game.encReward(state, 0.55);
            const ch = await ask({ title: 'Carroça tombada', icon: 'anvil', who, text: 'A roda saiu do eixo e sozinho eu não levanto. Me ajuda? Pago com o que tenho.', options: [{ id: 'fix', label: 'Consertar a roda', icon: 'anvil', primary: true, sub: `Meia hora de trabalho · ~${rw.gold} ouro, ${rw.xp} XP e uma poção.` }, { id: 'no', label: 'Seguir viagem', icon: 'advance', quiet: true }] });
            if (ch !== 'fix') return;
            hero.attack('overhead', {}); AoB.Audio.play('forge', { vol: 0.5 }); AoB.Audio.play('step_wood', { vol: 0.5, delay: 0.35 }); AoB.Audio.play('knock', { vol: 0.45, delay: 0.6 });
            const p = Game.encFixCart(state, i); o.save(); setTimeout(() => { rebuild(i, true); pay(p, 'Roda consertada'); back(pick(LINES.carroca.done)); }, 650); return;
          }
          if (e.s === E.NEW) {
            const ch = await ask({ title: 'Carroça tombada', icon: 'anvil', who, text: 'A carroça virou e a roda reserva rolou ladeira abaixo, lá para trás. Sem ela eu não chego à feira. Traz pra mim?', options: [{ id: 'yes', label: 'Procurar a roda', icon: 'search', primary: true, sub: 'Pedido: achar e devolver. Paga bem.' }, { id: 'no', label: 'Agora não', icon: 'advance', quiet: true }] });
            if (ch === 'yes' && Game.encAccept(state, place, i)) { o.save(); AoB.Audio.play('unlock', { vol: 0.5 }); UI.toast('Pedido: a roda está lá para trás (veja o mapa)', { icon: 'search' }); rebuild(i); }
            return;
          }
          if (e.n >= 1) { const p = Game.encTurnIn(state, place, i); o.save(); hero.attack('overhead', {}); AoB.Audio.play('knock', { vol: 0.45, delay: 0.3 });
            setTimeout(() => { rebuild(i, true); pay(p, 'Roda devolvida'); back(pick(LINES.carroca.done)); }, 650); return; }
          return back(LINES.carroca.wait[0]);
        }
        case 'mercador': return shop(gr);
        case 'altar': {
          const Om = D.omens[e.b] || D.omens.campos;
          if (e.s !== E.NEW) return shout(hero, hr.name, 'A oferenda já queima. O resto é com os deuses.');
          const cost = Game.encOfferCost(state);
          const ch = await ask({ title: Om.shrine, icon: Om.icon, text: `Pedras gastas de tanta mão. Uma oferenda de ${cost} de ouro e o altar lembra de você nas 2 próximas lutas.`, note: `${Om.name}: ${Om.text}`,
            options: [{ id: 'offer', label: `Oferecer ${cost} de ouro`, icon: 'coin', primary: true, disabled: hr.gold < cost, why: hr.gold < cost ? 'Ouro insuficiente.' : '' }, { id: 'pray', label: 'Só rezar', icon: 'sun' }, { id: 'no', label: 'Seguir viagem', icon: 'advance', quiet: true }] });
          if (ch === 'offer' && Game.encOffer(state, i)) { o.save(); AoB.Audio.play('buff', { vol: 0.7 }); AoB.Audio.play('reveal_rare', { vol: 0.5, delay: 0.15 }); UI.banner(Om.name, Om.text, { kind: 'gold', ms: 2400 }); o.refresh(); }
          else if (ch === 'pray') shout(hero, hr.name, { costa: 'O mar responde com uma onda lá longe.', campos: 'O vento passa pelo trigo. Parece um sim.', ermo: 'Os crânios não dizem nada. Mas parecem olhar.', bosque: 'A folha da pedra brilha um instante.', serra: 'As runas esquentam sob a mão.' }[e.b] || 'Nada responde.');
          return;
        }
        case 'fogueira': {
          if (e.s !== E.NEW) return gr.npc && back('Boa viagem. Volte quando o frio apertar.');
          const night = e.v === 1;
          const ch = await ask({ title: 'Fogueira de viajantes', icon: 'flame', who, text: night ? 'Senta aí. A noite é comprida e a estrada conta histórias para quem escuta.' : pick(LINES.fogueira.hi),
            options: [{ id: 'rest', label: night ? 'Descansar e ouvir histórias' : 'Descansar uma hora', icon: 'bed', primary: true, sub: `Conta como noite dormida: +${Math.round(Game.VITALS.FIRE_HP * 100)}% de vida, −1 de fadiga e +10% de experiência nas 2 próximas vitórias.${night ? ' E quem sabe uma pista.' : ''}` }, { id: 'no', label: 'Seguir viagem', icon: 'advance', quiet: true }] });
          if (ch !== 'rest') return;
          AoB.Audio.play('heal', { vol: 0.5 });
          await AoB.Engine.fade(0.6, () => { const r = Game.encRest(state, i); gr.tip = r && r.tip; });
          o.save(); o.refresh(); o.changed && o.changed();
          if (gr.tip != null) { UI.toast('Pista: algo escondido mais adiante (no mapa)', { icon: 'search', kind: 'good' }); back('Dizem que tem coisa escondida mais adiante. Olho aberto.'); }
          else UI.toast(`+${Math.round(Game.VITALS.FIRE_HP * 100)}% de vida, −1 de fadiga e Descansado nas 2 próximas vitórias`, { icon: 'bed', kind: 'good' });
          return;
        }
        case 'ruinas': {
          if (e.s !== E.NEW) return;
          const ch = await ask({ title: 'Ruínas', icon: 'gate', text: 'Colunas caídas, um arco pela metade e marcas de quem já cavou por aqui. Procurar leva uns minutos.', options: [{ id: 'go', label: 'Procurar nas ruínas', icon: 'search', primary: true }, { id: 'no', label: 'Seguir viagem', icon: 'advance', quiet: true }] });
          if (ch !== 'go') return;
          AoB.Audio.play('step_stone', { vol: 0.5 }); AoB.Audio.play('latch', { vol: 0.5, delay: 0.4 });
          const r = Game.encSearch(state, i); o.save(); rebuild(i);
          if (r.fight) { AoB.Audio.play('telegraph', { vol: 0.5 }); const d = r.fight; shout(groups.find(x => x.i === i).band[0].pup, d.name, d.line); return; }
          if (r.lore) { pay(r.pay, 'Inscrição antiga'); shout(hero, hr.name, 'Uma inscrição de batalha. Dá para aprender com os mortos.'); return; }
          AoB.Audio.play('unlock', { vol: 0.5 }); pay(r.pay, 'Baú nas ruínas'); return;
        }
        case 'tesouro': {
          if (e.s !== E.NEW) return;
          const r = Game.encLoot(state, place, i); o.save(); rebuild(i);
          if (r.fight) { AoB.Audio.play('trap_trigger', { vol: 0.5 }); const g2 = groups.find(x => x.i === i); shout(g2.band[0].pup, r.fight.name, r.fight.line); return; }
          pay(r.pay, 'Achado'); return;
        }
        case 'patrulha': {
          if (e.s === E.DONE || (e.s === E.ACTIVE && e.n >= 1)) return back(e.s === E.ACTIVE ? 'Pegou o procurado? A recompensa é no portão.' : 'Estrada vigiada. Siga em paz.');
          if (e.s === E.ACTIVE) return back('O procurado anda mais adiante, na beira da estrada. Cuidado: ele tem companhia.');
          if (e.v === 0) { const r = Game.encReport(state, i); o.save(); o.changed && o.changed(); back(r && r.tip != null ? 'Tem encrenca mais adiante. Marquei no seu mapa: vá preparado.' : 'Estrada tranquila daqui até o portão. Por enquanto.'); AoB.Audio.play('ui_toast', { vol: 0.4 }); return; }
          const def = Game.encFoe(state, place, i, 'procurado');
          const ch = await ask({ title: 'Patrulha', icon: 'shield', who, text: `Procuramos ${def.name}. Anda pela estrada mais adiante, com um comparsa. A recompensa é paga no portão de ${cityName}.`, note: `${def.title}, nível ${def.level}.`,
            options: [{ id: 'yes', label: 'Aceitar a caçada', icon: 'skull', primary: true, sub: 'Pedido: vencer o procurado.' }, { id: 'no', label: 'Não é comigo', icon: 'advance', quiet: true }] });
          if (ch === 'yes' && Game.encAccept(state, place, i)) { o.save(); AoB.Audio.play('unlock', { vol: 0.5 }); UI.toast('Caçada: o procurado está no mapa', { icon: 'skull' }); rebuild(i); }
          return;
        }
        case 'herbalista': {
          if (e.s === E.ACTIVE) {
            if (place === 'forest' && e.n > 0) { const p = Game.encTurnIn(state, place, i); o.save(); pay(p, 'Cogumelos entregues'); back(LINES.herbalista.done[0]); rebuild(i); return; }
            return back(place === 'forest' ? 'Os cogumelos-lua brilham perto das árvores velhas.' : `As ervas que brilham, mais adiante. Me encontre no portão de ${cityName}.`);
          }
          if (e.s !== E.NEW) return;
          const forest = place === 'forest';
          const ch = await ask({ title: 'Herbalista', icon: 'leaf', who, text: forest ? 'Os cogumelos-lua só crescem perto das Árvores Anciãs, e eu já não enxergo bem. Me traz três? Pago por cada um.' : `Erva-de-sol cresce na beira da estrada, mais adiante: três ramos que brilham. Me encontre no portão de ${cityName} e eu pago por ramo.`,
            options: [{ id: 'yes', label: forest ? 'Colher os cogumelos' : 'Colher as ervas', icon: 'leaf', primary: true, sub: forest ? 'Pedido: colher e voltar aqui.' : 'Pedido: colher e entregar no portão.' }, { id: 'no', label: 'Agora não', icon: 'advance', quiet: true }] });
          if (ch === 'yes' && Game.encAccept(state, place, i)) { o.save(); AoB.Audio.play('unlock', { vol: 0.5 }); UI.toast(forest ? 'Colheita: 3 cogumelos (no mapa)' : 'Colheita: 3 ervas adiante (no mapa)', { icon: 'leaf' }); rebuild(i); }
          return;
        }
        case 'mensageiro': {
          if (e.s === E.ACTIVE) return back(e.m & 1 ? LINES.mensageiro.wait[0] : 'A carta... tudo bem. Você tentou.');
          if (e.s !== E.NEW) return back('Obrigado mesmo assim.');
          const ch = await ask({ title: 'Mensageiro', icon: 'scroll', who, text: `Torci o pé e esta carta tem selo da guilda. Leva até o portão de ${cityName}? Pagam bem lá. Só... não mostre para ninguém.`,
            options: [{ id: 'yes', label: 'Levar a carta', icon: 'scroll', primary: true, sub: 'Pedido: entregar no portão. Alguém pode querer tomar.' }, { id: 'no', label: 'Não posso', icon: 'advance', quiet: true }] });
          if (ch === 'yes' && Game.encAccept(state, place, i)) { o.save(); AoB.Audio.play('unlock', { vol: 0.5 }); UI.toast('Entrega: a carta vai com você até o portão', { icon: 'scroll' }); rebuild(i); }
          return;
        }
        case 'perdido': {
          if (e.s !== E.NEW) return;
          const forest = place === 'forest';
          const ch = await ask({ title: forest ? 'Perdido na mata' : 'Viajante perdido', icon: 'flag', who, text: forest ? 'Me perdi. Já passei três vezes por esta árvore. Você sabe sair daqui?' : `Perdi a caravana e não conheço o caminho. Posso seguir com você até ${cityName}?`,
            options: [{ id: 'yes', label: 'Venha comigo', icon: 'flag', primary: true, sub: forest ? 'Pedido: levar até a saída da mata.' : 'Pedido: levar até o portão. Ele anda no seu passo (correndo, fica para trás).' }, { id: 'no', label: 'Não posso agora', icon: 'advance', quiet: true }] });
          if (ch === 'yes' && Game.encAccept(state, place, i)) { e.fx = Math.round(gr.npc.pup.x); o.save(); AoB.Audio.play('unlock', { vol: 0.5 }); rebuild(i); const g2 = groups.find(x => x.i === i); if (g2 && g2.npc) shout(g2.npc.pup, g2.npc.name, 'Obrigado! Eu acompanho.'); }
          return;
        }
        case 'ferido': {
          if (e.s !== E.NEW) return;
          const pots = ['pot_hp_s', 'pot_hp_m', 'pot_hp_l'].reduce((a, id) => a + (hr.inventory[id] || 0), 0), cost = Game.encHealCost(state), forest = place === 'forest';
          const ch = await ask({ title: gr.npc.role, icon: 'heart', who, text: forest ? 'Um lobo me pegou na perna. Uma poção e eu levanto. Tenho presas de lobo para pagar.' : 'Salteadores. Derrubei dois, o terceiro me pegou. Uma poção me põe de pé, e eu luto do seu lado até a cidade.',
            options: [{ id: 'potion', label: 'Dar uma Poção de Vida', icon: 'potion', primary: true, disabled: !pots, why: pots ? '' : 'Nenhuma poção de vida na bolsa.', sub: forest ? `Ele paga com 2 Presas de Lobo. (Você tem ${pots}.)` : `Aliado: ataca o rival a cada 2 turnos nas 2 próximas lutas. (Você tem ${pots}.)` },
              { id: 'gold', label: `Pagar um curandeiro (${cost} de ouro)`, icon: 'coin', disabled: hr.gold < cost, why: hr.gold < cost ? 'Ouro insuficiente.' : '', sub: 'Ele agradece e espalha o seu nome (+renome).' }, { id: 'no', label: 'Deixar', icon: 'advance', quiet: true }] });
          if (!ch || ch === 'no') return;
          const r = Game.encHeal(state, place, i, ch); if (!r) return; o.save();
          AoB.Audio.play(ch === 'potion' ? 'potion' : 'coin', { vol: 0.6 }); AoB.Audio.play('heal', { vol: 0.5, delay: 0.2 });
          rebuild(i); const g2 = groups.find(x => x.i === i);
          if (r.ally) { if (g2 && g2.npc) shout(g2.npc.pup, g2.npc.name, 'De pé! Minha lâmina é sua até a cidade.'); UI.toast(`${(Game.encAlly(state) || {}).name} luta do seu lado nas 2 próximas lutas`, { icon: 'heart', kind: 'good' }); o.refresh(); }
          else pay(r.pay, 'Obrigado');
          return;
        }
        case 'atacado': if (e.s === E.DONE) return back(pick(LINES.atacado.thanks)); return;
        case 'duelo': return;
      }
    }
    function shop(gr) {
      if (UI.bannerOff) UI.bannerOff();
      const i = gr.i, box = el('div', { class: 'stack' }), h = UI.open({ id: 'enc-shop', title: gr.npc ? `Banca de ${gr.npc.name}` : 'Mercador', icon: 'coin', width: '34rem', body: box });
      const draw = () => {
        box.innerHTML = ''; const hr = state.hero;
        box.append(el('p', { class: 'prose hide-short' }, pick(LINES.mercador.hi)), el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.chip('coin', AoB.fmt(hr.gold), 'chip--gold')));
        for (const s of Game.encStock(state, i)) {
          const it = s.kind === 'mat' ? D.mats[s.id] : D.item(s.id), name = it.name, desc = it.desc || '', icon = it.icon || 'bag';
          const why = s.sold ? '' : hr.gold < s.price ? 'Ouro insuficiente.' : '';
          box.append(el('div', { class: 'card row enc-ware' }, el('span', { class: 'lin-ico', html: AoB.Icons.svg(icon, 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, name), el('div', { class: 'item__meta' }, desc)),
            s.sold ? UI.chip('check', 'Vendido', '') : UI.btn(`${s.price}`, { variant: 'primary', cls: 'btn--sm', icon: 'coin', sfx: 'none', disabled: !!why, why, onClick: () => { if (Game.encBuy(state, i, s.j)) { AoB.Audio.play('buy', { vol: 0.6 }); o.save(); o.refresh(); draw(); } else AoB.Audio.play('ui_deny'); } })));
        }
      };
      draw(); o.after && o.after(h);
    }

    // ---------- desenho ----------
    function drawBack(c, vl, vr) {
      const night = o.isNight();
      for (const gr of groups) {
        const e = gr.e, x = e.x;
        if (gr.prop && x > vl - 260 && x < vr + 260) {
          EP.stamp(c, gr.prop(), x, G.PROP);
          if (gr.fire) EP.flame(c, x, G.PROP - 8, t, 0.9);
          if (e.t === 'altar' && e.s === E.NEW) EP.halo(c, x, G.PROP - 120, 110, (D.omens[e.b] ? { costa: 'rgba(110,190,255,.8)', campos: 'rgba(255,220,120,.8)', ermo: 'rgba(255,110,70,.8)', bosque: 'rgba(130,255,150,.8)', serra: 'rgba(255,170,90,.8)' }[e.b] : 'rgba(255,230,160,.8)'), 0.25 + 0.15 * Math.sin(t * 2.4) + (night ? 0.25 : 0));
          if (e.t === 'ruinas' && e.s === E.DONE && e.v !== 2) EP.stamp(c, EP.P.chest(true), x + 70, G.PROP + 6);
          if (e.t === 'ruinas' && e.s === E.NEW) EP.sparkle(c, x - 20, G.PROP - 24, t, '#fff1b0', 0.8);
          if (e.t === 'tesouro' && e.s === E.NEW) EP.sparkle(c, x + 10, G.PROP - 46, t);
          if (e.t === 'carroca' && e.s === E.DONE) EP.sparkle(c, x + 36, G.PROP - 30, t * 0.5, '#fff1b0', 0.01);          // a roda nova
          if (gr.flashT != null && t - gr.flashT < 0.7) EP.halo(c, x, G.PROP - 70, 190, 'rgba(255,236,170,.9)', 0.55 * (1 - (t - gr.flashT) / 0.7));
        }
        for (const p of gr.picks) if (p.x > vl - 80 && p.x < vr + 80) {
          if (p.kind === 'wheel') EP.stamp(c, EP.P.wheelLost(), p.x, G.WALK + 10);
          else { EP.halo(c, p.x, G.WALK - 20, 46, place === 'forest' ? 'rgba(120,230,220,.9)' : 'rgba(255,240,120,.9)', 0.35 + 0.2 * Math.sin(t * 3 + p.x)); EP.stamp(c, EP.P.herb(place === 'forest'), p.x, G.WALK + 6); }
          EP.sparkle(c, p.x, G.WALK - 46, t + p.x, '#fff1b0', 0.7);
        }
        if (gr.animal && gr.animal.x > vl - 100 && gr.animal.x < vr + 100) {
          const a = gr.animal; if (a.run <= 0) EP.halo(c, a.x, G.NPC_Y - 40, 90, 'rgba(255,240,180,.9)', 0.22 + 0.1 * Math.sin(t * 2));
          R.Road.drawAnimal(c, a.kind, a.x, G.NPC_Y - 6, a.kind === 'cervo' || a.kind === 'cabra' ? 1.2 : 1.7, a.facing, a.t, a.run > 0, true);     // bicho raro: maior que os da paisagem e com a pelagem do nome (Lebre Dourada, Cervo Branco...)
          if (a.run <= 0) EP.sparkle(c, a.x + a.facing * 10, G.NPC_Y - (a.kind === 'cervo' || a.kind === 'cabra' ? 120 : 52), t * 0.8 + a.x, '#fff6cf', 0.6);
        }
      }
    }
    function drawFront(c, vl, vr) {
      for (const gr of groups) for (const b of [gr.band, gr.sub]) {
        if (!b || !(b.hostile || b.charge)) continue; const p = b[0].pup; if (p.x < vl - 60 || p.x > vr + 60) continue;
        const hy = p.y - p.height - 30;
        if (b.charge) { if (b.mode === 'alert' || b.mode === 'charge') EP.alert(c, p.x, hy, '!', 1, t); continue; }
        if (b.mode === 'alert') EP.alert(c, p.x, hy, '!', 1, t);
        else if (b.mode === 'calm' && b.sus > 0.08) EP.alert(c, p.x, hy, '?', b.sus, t);
        else if (b.mode === 'calm' && b.sleep) EP.alert(c, p.x + 10, hy + 10, 'z', 0, t);
      }
    }
    function lights(arr) { if (!o.isNight() && state.world.weather !== 'rain') return; for (const gr of groups) if (gr.fire) arr.push({ x: gr.e.x, y: G.PROP - 40, r: 230, a: 0.9 }); }
    function pups(hx, out) { out = out || []; for (const gr of groups) if (inView(gr, hx, 2000)) { if (gr.npc) out.push(gr.npc.pup); if (gr.npc2) out.push(gr.npc2.pup); for (const b of [gr.band, gr.sub]) if (b && b.mode !== 'hide') for (const f of b) out.push(f.pup); } return out; }
    /** Alfinetes do mapa: onde ir agora (coisa de pedido, procurado, quem ficou para trás) e o que a patrulha/fogueira revelou. */
    function pins() {
      const out = [];
      list().forEach((e, i) => {
        const gr = groups.find(x => x.i === i);
        if (e.r && e.s < E.DONE) out.push({ x: e.x, icon: D.encounters[e.t].icon, tip: D.encounters[e.t].name + ' (pista)', cls: 'rd-pin--tip' });
        if (e.s !== E.ACTIVE) return;
        if (gr) for (const p of gr.picks) out.push({ x: p.x, icon: p.kind === 'wheel' ? 'search' : 'leaf', tip: p.kind === 'wheel' ? 'Roda reserva' : place === 'forest' ? 'Cogumelo-lua' : 'Erva-de-sol', cls: 'rd-pin--quest' });
        if (e.t === 'carroca' && e.n >= 1) out.push({ x: e.x + 150, icon: 'anvil', tip: 'Devolver a roda', cls: 'rd-pin--quest' });
        if (e.t === 'herbalista' && place === 'forest' && e.n > 0) out.push({ x: e.x, icon: 'leaf', tip: 'Herbalista', cls: 'rd-pin--quest' });
        if (e.t === 'patrulha' && e.n === 0 && e.k[0]) out.push({ x: e.k[0], icon: 'skull', tip: 'Procurado', cls: 'rd-pin--quest' });
        if (gr && gr.follow && gr.npc && Math.abs(gr.npc.pup.x - hero.x) > 1400) out.push({ x: gr.npc.pup.x, icon: 'flag', tip: gr.npc.name + ' ficou para trás', cls: 'rd-pin--quest' });
      });
      return out;
    }
    function tracker() { return Game.encActive(state, place); }
    function exit() { groups = []; }
    function forestExit() {
      // saiu da mata com quem estava perdido: entregue
      let out = null; list().forEach((e, i) => { if (e.t === 'perdido' && e.s === E.ACTIVE) { const gr = groups.find(x => x.i === i); if (gr && gr.npc && Math.abs(gr.npc.pup.x - hero.x) < 1400) out = Game.encTurnIn(state, place, i); } });
      return out;
    }
    // alguém em investida contra o herói: portão, covil e saída da mata esperam a luta (senão a luta obrigatória vira fuga)
    const charging = () => groups.some(gr => gr.band && gr.band.charge && (gr.band.mode === 'alert' || gr.band.mode === 'charge'));
    /** Quem espera escondido ou parado (o faro do lobo marca): salteador no mato, bando hostil ainda calmo. */
    function hidden() {
      const out = [];
      for (const gr of groups) for (const b of [gr.band, gr.sub]) {
        if (!b || !b[0]) continue; const p = b[0].pup;
        if ((b.charge && b.mode === 'hide') || (b.hostile && b.mode === 'calm')) out.push({ id: b, x: p.x, y: p.y - p.height });
      }
      return out;
    }
    return { update, near, use, hit, pups, charging, hidden, drawBack, drawFront, lights, pins, tracker, exit, rebuild, buildAll, forestExit, pay, get groups() { return groups; }, reset() { busy = false; } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
