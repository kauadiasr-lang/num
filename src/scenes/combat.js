/* Cena de combate — anima o fluxo de eventos do motor puro (Game.Combat) e entrega o turno ao jogador.
 * Regra de ouro: o motor decide TUDO e devolve eventos; esta cena só os apresenta, no ritmo da animação (o golpe só "acerta" no quadro em que
 * a arma chega). O HUD é DOM (nunca treme); a pista, os gladiadores e os efeitos são canvas. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, D = AoB.Data, Game = AoB.Game, UI = AoB.UI, el = AoB.el, doc = g.document, { clamp, lerp, damp } = AoB;
  const C = () => Game.Combat;
  // chefes cuja entrada (faixas, silêncio, cartão) já passou nesta sessão: a revanche e o "tentar de novo" entram direto
  const SEEN_BOSS = new Set();

  // #116: a besta solta o virote com o mesmo estalo de corda do arco (mais grave, ver 'attack'); o chicote corta o ar; a tocha pesa e queima
  const SWING_SND = { sword: 'swing_light', dagger: 'swing_light', spear: 'swing_light', staff: 'swing_light', axe: 'swing_heavy', hammer: 'swing_heavy', fist: 'swing_punch', bow: 'arrow_shot', xbow: 'arrow_shot', whip: 'swing_light', torch: 'swing_heavy', throw: 'swing_light' };
  const HIT_SND = { sword: 'hit_blade', dagger: 'hit_blade', spear: 'hit_blade', staff: 'hit_blunt', axe: 'hit_axe', hammer: 'hit_blunt', fist: 'hit_punch', bow: 'hit_arrow', xbow: 'hit_arrow', whip: 'hit_flesh', torch: 'fire_hit', throw: 'fire_hit' };
  const FLOOR_SND = { crypt: 'step_stone', cave: 'step_stone', temple: 'step_stone', sky: 'step_stone', street: 'step_stone', colis: 'step_stone', trono: 'step_stone', forest: 'step_grass' };      // o resto é areia ou terra
  const SHOOTS = { bow: 1, xbow: 1 };
  const FLASK = { bomb: '#ff9a3a', po_atordoa: '#ffe08a', po_enfraquece: '#8fbf6a', frasco_veneno: '#7ee06a', frasco_solar: '#ffb030', frasco_cova: '#c8c0a0' };   // cor do que cada frasco leva
  const SPELL_SND = { fireball: 'fire', h_inferno: 'fire', frost_lance: 'ice', mend: 'heal', arcane_shield: 'barrier', warcry: 'buff', veil_dance: 'dodge', shadow_step: 'dodge',
    blink: 'whiff', gravity_well: 'drum_deep', arcane_storm: 'thunder', time_anchor: 'ui_tick', mirror_image: 'reveal_uncommon',
    l_mark: 'cast', l_lance: 'fire', l_dawn: 'reveal_rare', l_beacon: 'reveal_uncommon', l_candle: 'fire', sr_rain: 'wings',
    fuga: 'whiff', salto: 'whiff', recarregar: 'bag_rummage' };
  // cor do brilho de quem conjura, por feitiço (o resto usa o dourado de sempre)
  const CAST_GLOW = { frost_lance: '150,210,255', blink: '190,170,255', gravity_well: '120,90,200', arcane_storm: '150,190,255', time_anchor: '240,210,140', mirror_image: '170,220,255' };
  // Gesto de cada habilidade (render/gladiator.js, SWING). O que não está aqui usa os dois golpes da arma, alternando.
  const SKILL_SWING = { k_breath: 'shout', power_strike: 'overhead', feint: 'feint', bash: 'bash', cross_slash: 'xcut', rising_fist: 'uppercut', quake: 'smash', retained_fury: 'release',
    precise_shot: 'aim', patience_shot: 'aim', volley: 'rapid', h_volley: 'rapid', h_cleave: 'spin', h_crush: 'leap', h_pierce: 'lunge', h_knives: 'flurry', h_judgement: 'overhead', v_bite: 'bite',
    fireball: 'incant', frost_lance: 'incant', l_blind: 'incant', nt_seed: 'incant', gravity_well: 'curse', v_swarm: 'curse', sb_fear: 'curse', sb_silence: 'curse', sb_steal: 'curse',
    arcane_storm: 'invoke', h_inferno: 'invoke', l_smite: 'invoke', nt_root: 'ground', l_mark: 'incant', l_lance: 'invoke', l_dawn: 'invoke', l_beacon: 'invoke',
    sr_sentence: 'lunge', sr_rain: 'invoke', sr_burst: 'shout', an_line: 'lunge', an_judge: 'overhead' };
  const CAST_SWING = { warcry: 'shout', nt_regrow: 'ground', l_candle: 'ground' };          // feitiços em si mesmo; o resto usa 'self' (mãos ao peito e abertas para o alto)
  const SPELL_KINDS = new Set(['incant', 'invoke', 'ground', 'curse', 'self', 'magic']);
  // cor de cada feitiço: círculo nas mãos, energia que se junta e a palavra dita
  const SPELL_COL = { fireball: '255,140,60', h_inferno: '255,110,40', frost_lance: '150,210,255', gravity_well: '150,110,230', arcane_storm: '150,190,255', l_smite: '255,236,160', l_blind: '255,246,200', l_ward: '255,236,160',
    nt_root: '130,220,110', nt_seed: '150,230,120', nt_regrow: '130,220,110', sb_fear: '170,110,255', sb_silence: '170,110,255', sb_steal: '140,90,220', sb_veil: '150,120,220', v_swarm: '220,60,80', v_pact: '230,70,80',
    mend: '150,240,170', arcane_shield: '150,200,255', time_anchor: '240,210,140', mirror_image: '170,220,255',
    l_mark: '255,214,120', l_lance: '255,226,120', l_dawn: '255,190,110', l_candle: '255,200,110', l_beacon: '255,244,190', sr_rain: '255,150,60',
    fuga: '150,215,255', salto: '255,190,110', recarregar: '230,220,170' };
  // a palavra que o conjurador diz ao soltar (latim de taverna: curta, para ler de relance)
  const INCANT = { fireball: 'Ignis!', h_inferno: 'Infernum!', frost_lance: 'Glacies!', gravity_well: 'Gravitas!', arcane_storm: 'Tempestas!', l_smite: 'Lux!', l_blind: 'Fulgur!', l_ward: 'Sanctum!',
    nt_root: 'Radix!', nt_seed: 'Germina!', nt_regrow: 'Viresce!', sb_fear: 'Timor!', sb_silence: 'Tace!', sb_steal: 'Umbra!', sb_veil: 'Velum!', v_swarm: 'Volate!', v_pact: 'Sanguis!',
    mend: 'Sana!', arcane_shield: 'Scutum!', time_anchor: 'Mora!', mirror_image: 'Speculum!', warcry: 'Aaargh!',
    l_mark: 'Signum!', l_lance: 'Hasta Solis!', l_dawn: 'Aurora!', l_candle: 'Lumen!', l_beacon: 'Pharus!', sr_rain: 'Plumae!',
    fuga: 'Fuge!', salto: 'Salta!', recarregar: 'Redi!' };
  const BASIC_KEY = { fuga: 'fuga', salto: 'salto', recarregar: 'reload' };                      // a ação (tecla) de cada feitiço básico
  // facho de luz do lançador até o alvo (além do golpe): largura e cor de cada um
  const BEAMS = { l_mark: [5, '#ffd678'], l_lance: [16, '#ffe278'], l_beacon: [11, '#fff4be'] };
  const RES_NAME = { combo: 'Combo', flow: 'Fluxo', stance: 'Postura', tension: 'Tensão' };
  const STATUS_TURNS = {};

  AoB.Scenes.combat = function () {
    const S = { id: 'combat' };
    let P, B, hero, foe, pu, arena, fx, w = 960, h = 540, L = { x0: 0, cell: 0, gy: 0, sc: 1 };
    let snap = false, hitP = null, hitK = 0;     // snap: o próximo evento é o acerto deste golpe; hitP/hitK: quem treme no congelamento, e quanto
    let distShown = -1;                      // a distância escrita na tela
    let hudY = 0, hudYT = -9, lastCast = { side: null, t: -9 };          // base dos painéis de vida na tela (para os textos não sumirem atrás deles)
    let bossIntro = false, bossT = 0, letterbox = null;
    let ag = null, mindArm = null, panNow = 0;   // ag: a luta contra quem tem asas (src/scenes/angelfight.js) ou contra MARLENIOLTZ I (ltzfight.js); null nas outras. mindArm: a Mente do Primeiro do herói
    let riteFx = null;                       // rito da Vigília (src/game/vigil.js): pavios na tela, fileiras de velas e a descida do anjo
    let queue = [], wait = 0, waitFor = null, phase = 'intro', introT = 0, impacted = false, time = 0, cam = { z: 1.07, x: 480 }, hud = {}, disp, busyUntilIdle = false, endT = 0, preview = null, tele = null, hitCount = 0, lastHitAt = -9;
    const cleanups = [];

    // ---------- geometria da pista ----------
    const cellX = i => L.x0 + (i + 0.5) * L.cell;
    // Os corpos são largos: na mesma casa-vizinha eles se sobrepunham como numa luta de agarre. Cada lutador é empurrado um pouco
    // para o seu lado da arena (só no desenho; a lógica continua nas casas), assim a distância 1 ainda mostra os dois inteiros.
    const bodyX = (side, i) => cellX(i) + (side === 'p' ? -1 : 1) * 27 * L.sc;
    const candleX = (side, i) => cellX(i) + (side === 'p' ? 8 : -8) * L.sc;     // a vela fica ao pé de quem a acendeu, do lado de dentro
    const pos = side => (side === 'p' ? B.p.pos : B.e.pos);
    const puppetOf = side => (side === 'p' ? pu.p : pu.e);
    // o Rei da Cova luta com a cópia de osso da arma do herói: as regras usam a peça de molde (src/game/king.js, kingWeapon),
    // e o desenho marca o osso aqui, para a arma dele sair em osso (o Trovão de osso com o raio roxo) e não igual à do herói
    // a secundária leva o encantamento dela (f.altEnchant): a de osso nas costas pinta as pedras na cor do que ficou preso
    const lookOf = (f, isHero) => { const e = R.equipLook(f.equip, null, f.runes); if (!isHero && P.foe.king && e.wId) e.bone = true; if (e.alt) e.alt.ench = f.altEnchant || null; return e; };

    S.enter = function (params) {
      P = params; const state = P.state, hf = Game.fighterFromHero(state.hero), ff = Game.foeFighter(state, P.foe);
      if (Game.encPrepare) Game.encPrepare(state, hf, P.foe);           // encontros da viagem: aliado ao lado, presságio do altar, emboscada
      if (Game.cavePrepare) Game.cavePrepare(hf, P.foe);                // covil (src/game/cave.js): a regra do lugar vale para os dois
      if (Game.regionPrepare) Game.regionPrepare(hf, P.foe);            // subregião (src/game/regions.js): o frio do Posto do Gelo vale para os dois
      hero = hf; foe = ff;
      B = C().create({ hero: hf, foe: ff, seed: Game.nextFightSeed(state), assist: !!P.assist, foeDef: P.foe, night: !!(Game.nightKey && Game.nightKey(state) !== null), moon: Game.moonNow ? Game.moonNow(state).id : null,
        rain: (state.world || {}).weather === 'rain' && !P.foe.cave, indoor: !!P.foe.cave });   // chuva molha a pólvora; covil é lugar fechado (Espelho Solar)
      const league = D.leagues[P.foe.league || 0], city = D.cities[state.world.city];
      // hora e tempo do mundo: lutar às 22h numa noite de chuva é lutar no escuro, com tochas, areia molhada e trovão
      // no rito a hora é a da onda (do anoitecer ao amanhecer), não a do relógio; o anjo chega com o céu limpo
      const vg = P.foe.vigil, wd = P.foe.hour !== undefined ? Object.assign({}, state.world, { time: P.foe.hour }, P.foe.weatherClear || P.foe.look.angel ? { weather: 'clear' } : {}) : state.world || {}, night = wd.time >= 19 || wd.time < 6;
      // lutas fora da arena: clareira na mata (Floresta; no Coração, corrompida), a rua da cidade (vampiro na praça), a cripta do
      // Ritual de Sangue ou o templo da Vigília — sem plateia
      const wild = !!P.foe.place;
      // fama (src/game/renown.js): quanto mais conhecido, mais cheia a arquibancada
      arena = new R.Arena({ theme: league.theme, crowd: wild ? league.crowd : Math.min(1, league.crowd + (Game.renownCrowd ? Game.renownCrowd(state) : 0)), city, seed: AoB.hashStr(P.foe.id || 'duel'), time: wd.time, weather: wd.weather, place: P.foe.place || null, biome: P.foe.biome || null, room: P.foe.cave ? P.foe.cave.room : 0, corrupt: !!P.foe.heart });
      fx = new R.FX();
      // o encantamento brilha na própria arma (o estado se lê no boneco, não num ícone)
      const mk = (f, side, isHero) => new R.Puppet({ fight: true, lit: { side: arena.lit.centre ? 1 : arena.lit.side * (side === 'p' ? 1 : -1), rgb: arena.lit.rgb, a: arena.lit.a }, look: isHero ? state.hero.look : P.foe.look, origin: f.origin, style: f.style, equip: Object.assign(lookOf(f, isHero), { ench: f.enchant || null }), facing: side === 'p' ? 1 : -1, champion: !!f.champion });
      pu = { p: mk(hf, 'p', true), e: mk(ff, 'e', false) };
      riteFx = vg ? { wave: vg.wave, of: vg.of, rows: vg.wave - 1, fresh: 1, flame: vg.rite.flame, max: Game.VIGIL.FLAME, hurt: 0, drop: vg.wave === vg.of ? 0 : -1, dawned: false, won: false } : null;
      // quem tem asas (Seraphiel e os anjos do Céu): a descida, o voo e os golpes de luz moram em src/scenes/angelfight.js
      if (P.foe.look && P.foe.look.angel) R.Angels.warm(P.foe.look.angel, P.foe.wrath ? 3 : 1);
      const mod = (P.foe.wrath || P.foe.heaven) ? AoB.AngelFight : P.foe.colis && P.foe.colis.id === 'ltz' ? AoB.LtzFight : null, hold = s => { wait = Math.max(wait, s); };
      // top(): a altura do mundo logo abaixo dos painéis de vida (as armas que flutuam nunca passam por trás deles)
      ag = mod ? mod({ P, B, L, pu, fx, arena, hud: () => hud.root, hold, chest: chestOf, head: headOf, w: () => w, h: () => h, cell: cellX, body: bodyX, pos, pan: () => panNow, top: () => (hudY ? (hudY + 4 - L.gy) / cam.z + L.gy : L.gy - 210 * L.sc),
        letterbox: () => { const lb = el('div', { class: 'cb-letterbox', 'aria-hidden': 'true' }, el('i'), el('i')); doc.getElementById('hud').append(lb); letterbox = lb; } }) : null;
      // Mente do Primeiro: a secundária sai das costas e flutua ao lado dele
      mindArm = AoB.MindArm && hf.d.rules.some(r => r.id === 'mente') ? AoB.MindArm({ pup: pu.p, f: hf, side: 'p', L, fx, chest: chestOf, head: headOf, hold }) : null; if (mindArm) pu.p.equip.alt = null;
      disp = { p: snapshot(hf), e: snapshot(ff), round: 1, turn: null, candles: [] };
      AoB.Input.setTouchLayout('none'); doc.getElementById('btn-pause').hidden = false;
      // trilha pelo lugar: o Coração corrompido, campeões, a rua do vampiro, a cripta, o templo, a mata; na arena, rodízio de três temas
      // entrada de chefe (chefe da cidade e a final): a primeira vez na sessão é uma cena: faixas de cinema, a arquibancada some num
      // murmúrio, um tambor, e só no cartão de título a música dele entra do primeiro compasso. Na revanche ou no "tentar de novo",
      // entra direto (o jogador já viu)
      bossIntro = !vg && !!(P.foe.boss || P.foe.final) && !SEEN_BOSS.has(P.foe.id); if (bossIntro) SEEN_BOSS.add(P.foe.id);
      const pl = P.foe.place; if (bossIntro || (ag && ag.cine)) AoB.Music.stop(0.6); else AoB.Music.play(P.foe.heart ? 'boss_heart' : P.foe.champion ? 'boss' : pl === 'street' ? 'combat_street' : pl === 'crypt' || pl === 'cave' ? 'combat_crypt' : pl === 'temple' || pl === 'sky' ? 'combat_temple' : pl === 'forest' || pl === 'road' ? 'combat_forest' : 'combat');
      AoB.Music.prefetch('victory'); AoB.Music.prefetch('defeat');   // a vinheta do fim sai na hora
      // cripta: só o crepitar baixo das velas e uma corrente de ar; ao ar livre (mata, rua, templo): pássaros, grilos, vento e chuva da hora
      if (P.foe.place === 'crypt') AoB.Audio.ambience({ amb_fire: 0.2, amb_wind: 0.06 });
      else if (P.foe.place === 'cave') AoB.Audio.ambience(Object.assign({ amb_fire: 0.14, amb_wind: 0.06 }, D.caves[P.foe.biome] && D.caves[P.foe.biome].tone.water ? { amb_sea: 0.12 } : {}));   // as duas tochas, a corrente de ar e (na gruta) o mar lá fora
      else if (wild) AoB.Audio.ambience({ amb_birds: night || wd.weather === 'rain' ? 0 : 0.3, amb_crickets: night && wd.weather !== 'rain' ? 0.3 : 0, amb_wind: wd.weather === 'wind' ? 0.4 : 0.16, amb_rain: wd.weather === 'rain' ? 0.45 : 0 });
      else if (arena.art) AoB.Audio.ambience({ amb_wind: 0.2 });        // o Trono de MARLENIOLTZ: no alto do Céu não há plateia, só vento
      else if (bossIntro) AoB.Audio.ambience({ amb_crowd: 0.14, amb_wind: 0.12 });
      else AoB.Audio.ambience({ amb_crowd: wd.weather === 'rain' ? 0.32 : 0.5, amb_rain: wd.weather === 'rain' ? 0.45 : 0, amb_wind: wd.weather === 'wind' ? 0.34 : 0, amb_crickets: night && wd.weather !== 'rain' ? 0.16 : 0 });
      distShown = -1; buildHud(); resize(AoB.Engine.w, AoB.Engine.h); cam.x = w / 2; cam.z = 1.1;
      pu.p.x = pu.p.px = pu.p.tx = bodyX('p', hf.pos); pu.e.x = pu.e.px = pu.e.tx = bodyX('e', ff.pos); pu.p.y = pu.e.y = L.gy;
      kingArm = null; crownFly = null; mounds.length = 0;
      if (P.foe.king) { pu.e.riseAt(1.15); pu.e.unarmed = true; kingArm = { x: pu.e.x + pu.e.facing * 92 * L.sc, done: {} }; mounds.push({ x: pu.e.x, k: 1.15, t: 0, hold: 1.15 }); AoB.Audio.play('rubble', { vol: 0.7 }); fx.dust(pu.e.x, L.gy, 16); }   // o Rei da Cova sai da cripta, de baixo da terra
      // intro: nome do rival, frase e um respiro antes do primeiro turno (o motor já está pronto)
      phase = 'intro'; introT = 0; arena.roar(0.6);
      // investida (foeDef.charged): a legenda diz por que ele bate primeiro, mesmo quando quem cria a luta não escreveu intro
      const intro = AoB.Engine.sceneParams && (P.foe.intro || (P.foe.charged ? `${P.foe.name} chega correndo e golpeia antes de você firmar o pé.` : '')); if (intro) UI.caption(intro, 'is-low');
      // árvore sorteada (zumbi, vampiro): uma legenda curta depois da entrada, para quem não viu cartão (o morto vem correndo)
      // (o Rei não: a janela da cripta já diz que ele tem a árvore inteira, e a legenda taparia a fala dele)
      if (Game.foeTreeLine && P.foe.treeKind && !P.foe.king) g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') UI.caption(Game.foeTreeLine(P.foe)); }, intro ? 2600 : 400);
      // a assinatura do chefe, contada na entrada (depois da fala e da legenda da árvore, para uma não apagar a outra)
      const sigId = Game.signatureOf && Game.signatureOf(P.foe);
      if (sigId) g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') UI.caption(`Só dele: ${Game.ITEM_RULES[sigId].desc()}`, 'is-low', 4600); }, (intro ? 2500 : 400) + (Game.foeTreeLine && P.foe.treeKind && !P.foe.king ? 2400 : 0));
      if (ff.study) g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') UI.caption(`Estudo do rival ${ff.study}/${Game.ARENA.STUDY.max}: você já viu ${ff.name} lutar`); }, intro ? 2600 : 400);
      if (P.foe.charged && AoB.Tips) AoB.Tips.first('road_charge', null, { any: true });
      // escada (src/game/arena.js): a diferença de nível pesa no dano dos dois, e o título do rival já diz quanto
      const edgeSub = B.edge ? ` · ${B.edge > 0 ? 'ele' : 'você'} +${Math.round(Math.abs(B.edge) * 100)}% de dano (nível)` : '';
      if (ag) ag.enter();
      if (ag && ag.cine) { /* a entrada dela é contada em introT (angelfight.js) */ } else if (bossIntro) {
        const lb = el('div', { class: 'cb-letterbox', 'aria-hidden': 'true' }, el('i'), el('i')); doc.getElementById('hud').append(lb); letterbox = lb;
        AoB.Audio.play('drum_deep', { vol: 0.9 }); arena.roar(0.2);
        bossT = g.setTimeout(() => { if (!hud.root) return;
          AoB.Music.play('boss'); AoB.Audio.play('title_hit', { vol: 1 }); if (!arena.art) AoB.Audio.play('cheer', { vol: 0.7 }); AoB.Audio.ambience(arena.art ? { amb_wind: 0.2 } : { amb_crowd: 0.55 }); arena.roar(1); AoB.Engine.shake(0.35); AoB.Engine.punchZoom(0.8);
          UI.banner(P.foe.name, `${P.foe.final ? 'A final' : 'Chefe de ' + city.name} · ${P.foe.title || ''}${edgeSub}`, { kind: 'crimson', ms: 2300 }); }, 1300);
      } else if (riteFx && riteFx.drop === 0) {      // o anjo: primeiro o sol, depois ela, e só então o nome
        pu.e.lift = 300 * L.sc; AoB.Audio.play('drum_deep', { vol: 0.8, rate: 0.7 });
        bossT = g.setTimeout(() => { if (hud.root) UI.banner(P.foe.name, P.foe.title + edgeSub, { kind: 'gold', ms: 2100, sound: 'fanfare_boss' }); }, 2000);
      } else UI.banner(P.foe.name, (P.foe.title || '') + edgeSub, { kind: P.foe.champion ? 'gold' : 'bronze', ms: 1900, sound: P.foe.champion ? 'fanfare_boss' : riteFx ? 'owl' : 'whistle' });
      if (!wild && !bossIntro) AoB.Audio.play('cheer', { vol: 0.5 }); AoB.Engine.crumb('combate vs ' + (P.foe.id || 'duelo'));
      if (AoB.qa) window.__aob.combat = { B, get phase() { return phase; }, S, pu, fx, get ag() { return ag; }, get minion() { return minionPup; }, get kingArm() { return kingArm; }, get crownFly() { return crownFly; }, act: doAction, play: enqueue };
      // dicas de primeira vez (uma de cada, só quando o jogador pode agir)
      cleanups.push(AoB.bus.on('settings', () => { if (hud.bar) refreshBar(); }));
    };
    S.exit = function () { g.clearTimeout(bossT); if (AoB.Tips) AoB.Tips.hide(true);      // a dica da luta sai com a luta (ficava por cima da cena seguinte)
       if (ag) ag.exit(); ag = mindArm = null; if (letterbox) { letterbox.remove(); letterbox = null; } for (const f of cleanups.splice(0)) f(); if (hud.root) hud.root.remove(); hud = {}; AoB.Audio.ambience({}); AoB.Audio.silenceAmbience(); const t = doc.getElementById('btn-pause'); void t; };

    function setTrialPill(round) { if (!hud.trial) return; hud.trial.innerHTML = AoB.Icons.svg('flag', 14); hud.trial.append(el('span', null, Game.trialShort(P.foe.trialRule, round).join(' · '))); }
    function snapshot(f) { return { hp: f.hp, hpMax: f.d.hpMax, mp: f.mp, mpMax: f.d.mpMax, res: f.res, resMax: (f.style && D.styles[f.style] && D.styles[f.style].res.max) || 0, flame: f.flame || 0, flameMax: f.flameMax || 0, status: {}, charging: null }; }

    // ---------- HUD (DOM) ----------
    function plate(side) {
      const f = side === 'p' ? hero : foe, st = f.style && D.styles[f.style], root = el('div', { class: `plate cb-plate cb-plate--${side}` });
      // fadiga (src/game/vitals.js): o selo fica no nome, com os pontos, para a força menor ter um motivo visível
      const fat = side === 'p' && f.fatigue ? el('span', { class: 'pz-fat cb-fat', 'data-tip': Game.fatigueText(f.fatigue), 'aria-label': Game.fatigueText(f.fatigue), html: AoB.Icons.svg('sleep', 13) + '<i class="on"></i>'.repeat(f.fatigue) + '<i></i>'.repeat(Game.VITALS.FAT_MAX - f.fatigue) }) : null;
      // poções de vida que ainda pode beber nesta luta (o que leva, até o limite de Game.HEAL_CAP): os dois lados mostram, o jogador
      // planeja contra a bolsa do rival. Cada gole apaga uma bolinha no evento 'item' (potsLeft)
      const pn = potsLeft(f), pots = pn ? el('span', { class: 'cb-pots', html: AoB.Icons.svg('potion', 13) + '<i class="on"></i>'.repeat(pn) }) : null;
      if (pots) pots.dataset.tip = potsTip(side, pn);
      const name = el('div', { class: 'plate__name' }, f.name, el('small', null, 'Nv ' + f.level), fat, pots);
      const hp = UI.bar(side === 'p' ? 'hp' : 'foe', { cls: 'bar--lg' }); const parts = [name, hp];
      // a inteligência e o estilo dele (src/ui/mind.js): o que esperar da cabeça de quem está do outro lado
      if (side === 'e' && f.mind && AoB.Panels.mindChip) parts.push(el('div', { class: 'cb-read' }, AoB.Panels.buildChip(P.foe, true), AoB.Panels.mindChip(Object.assign({}, P.foe, { mind: f.mind }), true)));
      let mp = null, res = null, resLabel = null;
      if (side === 'p') { mp = UI.bar('mp', { cls: 'bar--sm' }); parts.push(mp); }
      if (st) { res = UI.bar('res', { cls: 'bar--sm' }); resLabel = el('span', { class: 'cb-reslabel' }, st.res.name); const wrap = el('div', { class: 'cb-res' }, resLabel, res); parts.push(wrap); }
      // Chama (Vigília): cinco labaredas; no rival, o plano dele quando você tem os Olhos da Vigília
      // o painel é montado antes da primeira rodada (a Chama ainda não acendeu): quem tem a regra do vigia já ganha o medidor
      const tends = f.d.rules.some(r => r.id === 'ln_luz') && (side === 'p' || !!(f.linNodes && f.linNodes.length));
      let flame = null;
      if (tends) { flame = el('div', { class: 'cb-flame', role: 'img' }, el('span', { class: 'cb-flame__l' }, 'Chama'), ...Array.from({ length: f.dawned ? Game.WRATH.FLAME : 5 }, () => el('span', { class: 'cb-flame__p', html: AoB.Icons.svg('flame', 16) }))); parts.push(flame); }
      const intent = side === 'e' ? el('div', { class: 'cb-intent', role: 'status', hidden: true }) : null; if (intent) parts.push(intent);
      const sts = el('div', { class: 'cb-status' }); parts.push(sts); root.append(...parts);
      return { root, hp, mp, res, sts, name, pots, flame, intent };
    }
    function potsLeft(f) { let n = 0; for (const id in f.bag) if (D.consumables[id] && D.consumables[id].use.heal && !(Game.potionWhy && Game.potionWhy(f, D.consumables[id]))) n += f.bag[id]; return Math.max(0, Math.min(n, Game.HEAL_CAP - (f.flags.heals || 0))); }
    function potsTip(side, n) { return `${side === 'p' ? 'Você pode' : 'O rival pode'} beber mais ${n} poç${n === 1 ? 'ão' : 'ões'} de vida nesta luta (até ${Game.HEAL_CAP} por luta, para os dois).`; }
    function spendPot(side) {
      const box = (side === 'p' ? hud.pp : hud.pe).pots; if (!box) return; const on = box.querySelectorAll('i.on'); if (!on.length) return;
      on[on.length - 1].classList.remove('on'); box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); box.dataset.tip = potsTip(side, on.length - 1);
    }
    function buildHud() {
      const root = el('div', { class: 'cb' }), pp = plate('p'), pe = plate('e');
      const mid = el('div', { class: 'cb-mid' }), round = el('div', { class: 'cb-round' }), dist = el('div', { class: 'cb-dist' }), tel = el('div', { class: 'cb-tell', hidden: true });
      mid.append(round, dist, tel);
      // prova de Gorkhal: a regra fica escrita no topo a luta inteira (o botão travado repete o motivo)
      const trial = P.foe.trialRule ? el('div', { class: 'cb-trial', role: 'status' }) : null; if (trial) { mid.append(trial); root.classList.add('cb--trial'); }
      // rito da Vigília: a chama fica escrita no topo (no celular o braseiro pode sair do quadro)
      const rite = riteFx ? el('div', { class: 'cb-trial cb-rite', role: 'status' }) : null; if (rite) mid.append(rite);
      const top = el('div', { class: 'cb-top' }, pp.root, mid, pe.root);
      const bar = el('div', { class: 'cb-bar', hidden: true });
      root.append(top, bar); doc.getElementById('hud').append(root);
      hud = { root, pp, pe, round, dist, tel, bar, trial, rite };
      if (trial) setTrialPill(1);
      if (rite) setRitePill();
      syncAll(true);
    }
    function setRitePill(hit) {
      const box = hud.rite; if (!box) return; const v = riteFx;
      box.setAttribute('aria-label', `Chama do rito: ${v.flame} de ${v.max}. ${v.wave < v.of ? `Onda ${v.wave} de ${v.of - 1}` : 'Amanhecer'}`);
      box.innerHTML = ''; box.append(el('span', null, v.wave < v.of ? `Onda ${v.wave}/${v.of - 1} · Chama` : 'Amanhecer · Chama'));
      for (let i = 0; i < v.max; i++) box.append(el('i', { class: 'cb-flame__p' + (i < v.flame ? ' on' : ''), html: AoB.Icons.svg('flame', 15) }));
      if (hit) { box.classList.remove('is-hit'); void box.offsetWidth; box.classList.add('is-hit'); }
    }
    function syncSide(side, first) {
      { const dd = disp[side]; if (dd) puppetOf(side).fear = dd.hp > 0 && dd.hp / Math.max(1, dd.hpMax) < 0.25; }   // vida baixa: rosto de medo (desenho do usuário)
      const d = disp[side], p = side === 'p' ? hud.pp : hud.pe;
      UI.setBar(p.hp, d.hp, d.hpMax); if (p.mp) UI.setBar(p.mp, d.mp, d.mpMax, `${Math.round(d.mp)} PM`);
      if (p.res) UI.setBar(p.res, d.res, d.resMax, `${d.res} / ${d.resMax}`);
      if (p.flame) { p.flame.setAttribute('aria-label', `Chama ${d.flame} de ${d.flameMax}`); p.flame.querySelectorAll('.cb-flame__p').forEach((x, i) => x.classList.toggle('on', i < d.flame)); }
    }
    /** O plano anunciado do rival (Olhos da Vigília): ícone e uma palavra; some quando ele age. */
    function showIntent(ev) {
      const box = hud.pe && hud.pe.intent; if (!box) return;
      if (!ev) { box.hidden = true; return; }
      const sk = ev.type === 'skill' && D.skills[ev.id], it = ev.type === 'item' && D.consumables[ev.id];
      const [icon, word] = sk ? [sk.icon || 'bolt', sk.name + (ev.charging ? ' (golpe pesado)' : '')] : it ? ['potion', it.name]
        : ({ strike: ['sword', 'Golpear'], throw: ['javelin', 'Arremessar'], swap: ['refresh', 'Trocar de arma'], guard: ['guard', 'Guardar'], advance: ['advance', 'Avançar'], retreat: ['retreat', 'Recuar'], hold: ['hold', 'Segurar'], stunned: ['star', 'Atordoado'] })[ev.type] || ['eye', 'Agir'];
      box.innerHTML = ''; box.insertAdjacentHTML('beforeend', AoB.Icons.svg('eye', 14)); box.append(el('span', null, 'Vai:')); box.insertAdjacentHTML('beforeend', AoB.Icons.svg(icon, 14)); box.append(el('b', null, word));
      box.hidden = false; box.classList.remove('is-in'); void box.offsetWidth; box.classList.add('is-in');
    }
    function syncAll(first) { syncSide('p', first); syncSide('e', first); }
    function setStatusIcon(side, id, on, turns, stacks) {
      const d = disp[side]; if (on) d.status[id] = { turns, stacks: stacks || 1 }; else delete d.status[id];
      const box = (side === 'p' ? hud.pp : hud.pe).sts; box.innerHTML = '';
      for (const sid in d.status) {
        const def = D.statuses[sid]; if (!def) continue; const s = d.status[sid];
        const chip = el('span', { class: `status status--${def.kind === 'good' ? 'good' : 'bad'}${s.turns <= 1 && s.turns < 90 ? ' is-ending' : ''}`, 'data-tip': `<b>${def.name}</b><br>${def.desc}` });
        chip.insertAdjacentHTML('beforeend', AoB.Icons.svg(def.icon, 14)); chip.append(el('span', null, (s.stacks > 1 ? '×' + s.stacks + ' ' : '') + (s.turns < 90 ? s.turns : '')));
        box.append(chip);
      }
    }
    function setTelegraph(on, ev) {
      const t = hud.tel; if (!on) { t.hidden = true; tele = null; return; }
      const sk = D.skills[ev.skill]; tele = { skill: ev.skill, range: sk.range, at: time };
      t.classList.toggle('is-snuff', !!sk.snuff); t.classList.toggle('is-held', !!ev.held);
      t.hidden = false; t.innerHTML = ''; t.classList.remove('is-in'); void t.offsetWidth; t.classList.add('is-in');
      t.insertAdjacentHTML('beforeend', AoB.Icons.svg('bolt', 20)); t.append(el('div', { class: 'cb-tell__t' }, el('b', null, ev.held ? `${foe.name} segura ${sk.name}` : `${foe.name} prepara ${sk.name}`), el('span', null, `${ev.held ? 'Esperou você, e o golpe continua armado' : ev.tell || sk.tell} · ${sk.advice || (sk.snuff ? 'Guarde (↓) ou atordoe' : 'Guarde (↓), saia do alcance ou atordoe')}`)));
    }

    // ---------- barra de ações ----------
    function skillSub(sk) { const bits = []; if (sk.cost && sk.cost.mp) bits.push(sk.cost.mp + ' PM'); if (sk.hpCost) bits.push(Math.round(sk.hpCost * 100) + '% vida'); if (sk.cost && sk.cost.res) bits.push(sk.cost.res + ' ' + (RES_NAME[(D.styles[hero.style] || { res: {} }).res.id] || 'rec.')); return bits.join(' · '); }
    /** Munição da arma da mão (#116): arco 10, besta 3 por luta; null para quem não atira (ou para o Arco do Sopro, que gasta mana). */
    function ammoOf(f) {
      const raw = D.item(f.equip && f.equip.weapon), max = raw ? D.ammoOf(raw) : 0;
      return max && f.ammo && f.ammo.w != null && !f.disarmed ? { left: f.ammo.w, max, word: raw.cls === 'xbow' ? 'virotes' : 'flechas' } : null;
    }
    function strikeSub() {
      const wr = B.p.d.range, rng = `alcance ${wr[0] === wr[1] ? wr[0] : wr[0] + '–' + wr[1]}`, am = ammoOf(B.p);
      if (am) return am.left ? `${am.left}/${am.max} ${am.word} · ${rng}` : `sem ${am.word} · porrete`;
      const mc = Game.breathCost ? Game.breathCost(B.p) : 0; return mc ? `${Math.round(mc)} PM · ${rng}` : rng;
    }
    /** O que vem para a mão na troca: o nome curto e a munição que ela ainda tem nesta luta. */
    function swapInfo() {
      const f = B.p; if (f.disarmed) { const w = D.item(f.equip.weapon); return { pickup: true, it: w, label: 'Pegar a arma', sub: w ? 'do chão' : '', icon: w ? w.icon || w.cls : 'fist' }; }
      const a = f.equip.alt, it = a && a !== 'bare' ? D.item(a) : null, max = it ? D.ammoOf(it) : 0, q = f.ammo && f.ammo.a;
      const left = max ? `${q == null ? max : q}/${max}` : '';
      return { it, label: 'Trocar', sub: it ? `${(D.weaponClasses[it.cls] || {}).name || it.name}${left ? ' · ' + left : ''}` : 'punhos', icon: it ? it.cls : 'fist' };
    }
    function swapTip() {
      const f = B.p, si = swapInfo(), cur = D.item(f.equip.weapon);
      if (si.pickup) return `<b>Pegar a arma</b><br>O chicote arrancou ${cur ? cur.name : 'a arma'} da sua mão. Pegar do chão gasta a vez; até lá você luta de punhos.`;
      return `<b>Trocar de arma</b><br>${si.it ? si.it.name : 'Os punhos'} vem para a mão; ${cur ? cur.name : 'a mão vazia'} vai para as costas.${si.it && D.ammoOf(si.it) ? ` Munição: ${si.sub.split(' · ')[1]} nesta luta.` : ''}<br><i>Gasta a vez (nem "Age de novo!" deixa de graça).</i>`;
    }
    function spareSub(op) { const cd = B.p.cd.spare || 0; return cd > 0 ? `recarga ${cd}` : op.chance ? `aceita ${Math.round(op.chance * 100)}%` : 'não aceita'; }
    function throwSub() { const T = B.p.d.thr; return `${B.p.throws}/${T.uses} · alc. ${T.range[0]}–${T.range[1]}`; }
    function throwTip(T) {
      // a pistola (src/game/regiontools.js) não volta cheia: um tiro e só recarrega dormindo num quarto
      if (T.wet) return `Um tiro: dano pelo seu nível, atravessa metade da armadura. Na chuva a pólvora molha e falha.<br><i>${B.p.throws ? 'Carregada.' : 'Descarregada: recarrega dormindo num quarto (taverna).'}</i>${B.rain ? '<br><b>Chovendo agora.</b>' : ''}`;
      const fx = { dardos: 'Atravessa parte da armadura.', facas: 'Pode abrir sangramento.', funda: 'Pode atordoar.', rede: 'Prende as pernas do rival: no próximo turno ele não anda nem dá investidas.' }[T.kind] || '';
      return `Arremessa sem trocar de arma. ${fx}<br><i>${T.uses} por luta; voltam cheios na próxima.</i>`;
    }
    function actBtn(o) {
      const b = el('button', { class: `act ${o.cls || ''}`, type: 'button', 'data-sfx': o.sfx || 'click' });
      b.insertAdjacentHTML('beforeend', AoB.Icons.svg(o.icon, o.big ? 26 : 22, 'act__ico'));
      b.append(el('span', { class: 'act__t' }, o.label)); if (o.sub || (o.action && o.action.type === 'skill')) b.append(el('small', { class: 'act__s' }, o.sub || ''));     // habilidade sempre tem a linha (recarga aparece nela)
      if (o.key) b.append(UI.keycap(o.key));
      b.dataset.tip = o.tip || ''; b.onclick = () => doAction(o.action, b);
      b.onpointerenter = b.onfocus = () => { preview = o.action; }; b.onpointerleave = b.onblur = () => { if (preview === o.action) preview = null; };
      b._o = o; return b;
    }
    function buildBar() {
      const bar = hud.bar; bar.innerHTML = ''; hud.btns = [];
      const opts = C().options(B, B.p), find = (t, id) => opts.find(o => o.type === t && (id === undefined || o.id === id));
      const group = (title, ...kids) => el('div', { class: 'cb-grp' }, el('div', { class: 'cb-grp__t' }, title), el('div', { class: 'cb-grp__b' }, ...kids));
      const mk = (type, id, o) => { const op = find(type, id), b = actBtn(Object.assign({ action: { type, id: id || type } }, o)); b._op = op; hud.btns.push(b); return b; };
      const wr = B.p.d.range; const move = group('Posição', mk('retreat', null, { icon: 'retreat', label: 'Recuar', key: 'left', tip: `Anda ${Math.max(1, B.p.d.moveRet)} casas para trás. Sai do alcance de golpes pesados.` }), mk('advance', null, { icon: 'advance', label: 'Avançar', key: 'right', tip: `Anda ${B.p.d.moveAdv} casas para a frente.` }), mk('hold', null, { icon: 'hold', label: 'Segurar', key: 'up', tip: 'Não faz nada: recupera um pouco de mana e acumula o recurso do seu estilo.' }));
      const am = ammoOf(B.p), shooting = !!am && am.left > 0 || (B.p.d.W.rule === 'sopro' && !B.p.d.W.dry);
      const atk = group('Ataque', mk('strike', null, { icon: B.p.d.W.dry ? 'staff' : B.p.d.W.cls, label: shooting ? 'Atirar' : 'Golpear', key: 'confirm', cls: 'act--hero', big: true, sub: strikeSub(),
        tip: am ? `${am.left ? `Dispara: ${am.left} de ${am.max} ${am.word} nesta luta.` : `Sem ${am.word}: a peça bate como um porrete fraco, colado no rival.`} Troque de arma para voltar ao corpo a corpo.` : 'Golpe básico com a arma. Só acerta se o rival estiver dentro do alcance.' }));
      // arremesso: botão próprio ao lado do golpe (a arma da mão continua a mesma); a linha de baixo conta o que resta nesta luta
      const T = B.p.d.thr;
      if (T) { const it = D.item(T.id); atk.querySelector('.cb-grp__b').append(mk('throw', null, { icon: it.icon, label: T.wet ? 'Atirar' : 'Arremessar', key: 'throw', sub: throwSub(), tip: `<b>${T.name}</b><br>${throwTip(T)}` })); }
      // arma secundária (#116): trocar gasta a vez; com a arma arrancada pelo chicote, o mesmo botão pega do chão
      if (find('swap')) { const si = swapInfo(); const sb = mk('swap', null, { icon: si.icon, label: si.label, key: 'swap', sub: si.sub, tip: swapTip(), cls: si.pickup ? 'act--alert' : '' }); atk.querySelector('.cb-grp__b').append(sb); }
      B.p.skills.forEach((id, i) => { const sk = D.skills[id]; if (!sk || sk.kind === 'passive' || i > 5) return; atk.querySelector('.cb-grp__b').append(mk('skill', id, { icon: sk.icon, label: sk.name, key: 'skill' + (i + 1), sub: skillSub(sk), tip: `<b>${sk.name}</b><br>${sk.desc}${sk.cd ? `<br><i>Recarga: ${sk.cd} turnos</i>` : ''}` })); });
      // Presente do Poupador: oferecer a desistência, com a chance escrita no botão (baixa de propósito)
      { const sp = find('spare'); if (sp) atk.querySelector('.cb-grp__b').append(mk('spare', null, { icon: 'hand', label: 'Poupar', sub: spareSub(sp), cls: 'act--holy',
        tip: '<b>Presente do Poupador</b><br>Oferece ao rival a chance de desistir: quanto menos vida ele tem, mais chance. Gasta a vez. Cada poupado vale +1 de agilidade e mais dano contra criaturas sombrias.' })); }
      const oth = group('Defesa', mk('guard', null, { icon: 'guard', label: 'Guardar', key: 'down', tip: 'Reduz muito o dano do próximo golpe e impede críticos. É a resposta ao golpe pesado avisado.' }), actBtn({ action: { type: 'items' }, icon: 'bag', label: 'Itens', key: 'item', tip: 'Poções e itens de combate.' }), actBtn({ action: { type: 'yield' }, icon: 'flag', label: 'Render', cls: 'act--quiet', tip: 'Encerra a luta. Custa metade da penalidade de uma derrota.' }));
      // feitiços básicos (#117): um botão só, num grupo próprio, para a barra não encher; as teclas Z, X e C lançam direto
      const magic = (B.p.basics || []).length ? group('Feitiços', actBtn({ action: { type: 'spells' }, icon: 'sparkle', label: 'Feitiços', key: 'spells', tip: 'Fuga, Salto e Recarregar. Gastam mana e a vez.' })) : null;
      bar.append(move, atk); if (magic) bar.append(magic); bar.append(oth);
      move.classList.add('cb-grp--move'); oth.classList.add('cb-grp--def'); bar.classList.toggle('is-full', atk.querySelectorAll('.act').length >= 7);      // barra cheia: o celular junta os dois grupos pequenos (game.css)
      for (const g2 of [magic, oth]) if (g2) hud.btns.push(...[...g2.querySelectorAll('.act')].filter(b => !hud.btns.includes(b)));
      refreshBar();
    }
    function refreshBar() {
      if (!hud.btns || phase !== 'input') return; const opts = C().options(B, B.p);
      for (const b of hud.btns) {
        const a = b._o.action; if (a.type === 'items' || a.type === 'yield' || a.type === 'spells') continue;
        const op = opts.find(o => o.type === a.type && (a.type !== 'skill' || o.id === a.id)); b._op = op; const ok = op && op.ok;
        b.setAttribute('aria-disabled', ok ? 'false' : 'true'); b.dataset.why = ok ? '' : ((op && op.why) || 'Indisponível agora');
        // golpe decorado (src/game/mind.js): o olho no botão ANTES de gastar o turno
        if (a.type === 'strike' || a.type === 'skill' || a.type === 'throw') {
          const rd = Game.mindReads ? Game.mindReads(B, a) : 0, had = b.classList.contains('is-read');
          if (rd && !had) { b.insertAdjacentHTML('beforeend', `<span class="act__eye">${AoB.Icons.svg('eye', 15)}</span>`); if (AoB.Tips) AoB.Tips.first('combat_read'); }
          else if (!rd && had) { const y = b.querySelector('.act__eye'); if (y) y.remove(); }
          if (!!rd !== had) { b.classList.toggle('is-read', !!rd); b.dataset.tip = (b._o.tip || '') + (rd ? `<br><b>Decorado:</b> ele tem +${rd} de esquiva contra este golpe. Use outro por uns turnos.` : ''); }
        }
        if (a.type === 'throw') {         // a contagem mora no botão (no celular, num número no canto): sem legenda brigando com "Age de novo!"
          const sub = b.querySelector('.act__s'); if (sub) sub.textContent = throwSub();
          let n = b.querySelector('.act__n'); if (!n) { n = el('b', { class: 'act__n' }); b.append(n); }
          if (n.textContent !== String(B.p.throws)) { if (n.textContent) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } n.textContent = String(B.p.throws); }
        }
        if (a.type === 'strike') {        // munição (#116): número no canto, como no arremesso; some com a arma que não atira
          const am = ammoOf(B.p), sub = b.querySelector('.act__s'); if (sub) sub.textContent = strikeSub();
          let n = b.querySelector('.act__n'); if (am && !n) { n = el('b', { class: 'act__n' }); b.append(n); }
          if (n) { const v = am ? String(am.left) : ''; if (n.textContent !== v) { if (n.textContent && v) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } n.textContent = v; } n.hidden = !am; n.classList.toggle('is-empty', !!am && !am.left); }
        }
        if (a.type === 'retreat') {       // na borda com o rival colado, o mesmo botão empurra: nome, ícone e dica trocam juntos
          const kick = !!(op && op.shove), lab = b.querySelector('.act__t');
          if (lab && lab.textContent !== (kick ? 'Empurrar' : 'Recuar')) {
            lab.textContent = kick ? 'Empurrar' : 'Recuar'; const ico = b.querySelector('.act__ico'); if (ico) ico.outerHTML = AoB.Icons.svg(kick ? 'hand' : 'retreat', 22, 'act__ico');
            b.dataset.tip = kick ? `Encostado na borda: o rival volta ${AoB.Game.SHOVE} casas e pisa nas suas armadilhas no caminho. Uma vez por luta.` : b._o.tip;
            if (kick && ok) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
          }
        }
        if (a.type === 'spare') { const sub = b.querySelector('.act__s'); if (sub && op) sub.textContent = spareSub(op); }
        if (a.type === 'skill') { const cd = B.p.cd[a.id] || 0; const sk = D.skills[a.id]; const sub = b.querySelector('.act__s'); if (sub) sub.textContent = cd > 0 ? `recarga ${cd}` : skillSub(sk); }
      }
    }
    function openItems() {
      if (AoB.Tips) AoB.Tips.done('combat_potion');
      const inv = Object.keys(B.p.bag).filter(id => B.p.bag[id] > 0 && D.consumables[id]); const body = el('div', { class: 'stack' });
      if (!inv.length) body.append(el('p', { class: 'prose muted' }, 'Você não leva nenhum item. Compre poções na taverna da cidade.'));
      else { const used = B.p.flags.heals || 0, cap = Game.HEAL_CAP;     // o limite por luta, com as bolinhas iguais às do nome
        body.append(el('div', { class: 'row cb-potcap' }, el('span', { class: 'cb-pots', html: AoB.Icons.svg('potion', 13) + '<i class="on"></i>'.repeat(cap - used) + '<i></i>'.repeat(used) }),
          el('span', { class: 'prose muted' }, used >= cap ? `Já bebeu ${cap} poções de vida nesta luta.` : `Poções de vida nesta luta: ${cap - used} de ${cap}. Usar um item gasta o turno.`))); }
      const opts = C().options(B, B.p);
      for (const id of inv) { const it = D.consumables[id], op = opts.find(o => o.type === 'item' && o.id === id); const row = el('button', { class: 'card card--btn row', type: 'button', 'aria-disabled': op && op.ok ? 'false' : 'true', 'data-why': (op && op.why) || '' }, el('span', { class: 'item__ico', html: AoB.Icons.item(it, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('div', { class: 'item__meta' }, it.desc)), UI.chip(null, '×' + B.p.bag[id]));
        row.onclick = () => { if (op && op.ok) { UI.closeAll(); doAction({ type: 'item', id }); } }; body.append(row); }
      UI.open({ id: 'cb-items', title: 'Itens de combate', icon: 'bag', width: '30rem', body });
    }

    /** Os três feitiços básicos, com o preço e o motivo de cada um não sair agora. */
    function openSpells() {
      const opts = C().options(B, B.p).filter(o => o.basic), body = el('div', { class: 'stack' });
      for (const op of opts) {
        const sk = D.skills[op.id], cd = B.p.cd[op.id] || 0, meta = cd > 0 ? `recarga ${cd}` : `${sk.cost.mp} PM · recarga de ${sk.cd} turnos`;
        const row = el('button', { class: 'card card--btn row', type: 'button', 'data-spell': op.id, 'aria-disabled': op.ok ? 'false' : 'true', 'data-why': op.why || '' }, el('span', { class: 'item__ico', html: AoB.Icons.svg(sk.icon, 26) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, sk.name), el('div', { class: 'item__meta' }, sk.desc), el('div', { class: 'item__meta' }, op.ok || cd > 0 ? meta : `${meta} · ${op.why}`)), AoB.Input.mode === 'touch' ? null : UI.keycap(BASIC_KEY[op.id]));
        row.onclick = () => { if (op.ok) { UI.closeAll(); doAction({ type: 'skill', id: op.id }); } else { UI.shake(row); AoB.Audio.play('ui_deny'); } }; body.append(row);
      }
      UI.open({ id: 'cb-spells', title: 'Feitiços básicos', icon: 'sparkle', width: '30rem', body });
    }

    // ---------- entrada do jogador ----------
    function doAction(a, btn) {
      if (phase !== 'input') return;
      if (a.type === 'items') { openItems(); return; }
      if (a.type === 'spells') { openSpells(); return; }
      if (a.type === 'yield') { UI.confirm({ title: 'Render-se?', text: P.foe.vigil ? 'O rito acaba aqui: a chama se apaga e você recomeça outra noite. Você perde metade do que perderia numa derrota.' : 'A luta termina agora. Você perde metade do que perderia numa derrota.', yes: 'Render-se', no: 'Continuar lutando', danger: true }).then(ok => { if (ok) submit(a); }); return; }
      const op = C().options(B, B.p).find(o => o.type === a.type && (a.type === 'strike' || a.type === 'guard' || a.type === 'advance' || a.type === 'retreat' || a.type === 'hold' || o.id === a.id));
      if (!op || !op.ok) { if (btn) { UI.shake(btn); AoB.Audio.play('ui_deny'); UI.toast((op && op.why) || 'Não dá para fazer isso agora.', { icon: 'info', kind: 'warn', ms: 1800 }); } return; }
      submit(a);
    }
    function submit(a) {
      if (AoB.Tips) { if (a.type === 'advance' || a.type === 'retreat') AoB.Tips.done('combat_range'); if (a.type === 'retreat') AoB.Tips.done('combat_shove'); if (a.type === 'guard') AoB.Tips.done('combat_telegraph'); }   // fez o que a dica pedia
      phase = 'anim'; hud.bar.classList.add('is-busy'); preview = null;
      const evs = C().step(B, a); enqueue(evs);
    }
    function enqueue(evs) { for (const e of evs) queue.push(e); }

    // ---------- resposta visual aos eventos ----------
    const tipOf = side => puppetOf(side).anchor('tip', 1);
    const chestOf = side => puppetOf(side).anchor('chest', 1);
    // Súdito do Rei da Cova (src/game/king.js, f.minion): sai do chão no meio do caminho entre os dois, leva os golpes no lugar do
    // Rei e cai com o osso partido. Só um de cada vez; quantos ele tem para chamar é a regra (kingMinions). O boneco é desenhado aqui.
    let minionPup = null;
    const minionMid = () => (pu.p.x + pu.e.x) / 2;
    function minionEvent(ev) {
      if (ev.what === 'rise') {
        if (minionPup && !minionPup.dead) return;
        // aparência própria (esboço aprovado): morto cinza-esverdeado, de cabelo escuro, trapos e mãos nuas. Nada vem do look do Rei:
        // o focinho é escolha do jogador (e do Zumberlênio, a pedido), e o súdito não pode herdar isso
        const look = { sex: 'm', skin: '#9aa58a', hair: '#5a5a4a', tint: '#3a3a2e', beard: 0, eyes: 'ghoul', hairStyle: 12, scale: 1 };
        minionPup = new R.Puppet({ fight: true, look, origin: 'humano', equip: R.equipLook({ body: 'b_light_0' }), x: minionMid(), y: L.gy, scale: L.sc, facing: pu.e.facing });
        minionPup.driven = true; minionPup.riseAt(0.9); mounds.push({ x: minionPup.x, k: 1, t: 0, hold: 0.9 }); AoB.Audio.play('rubble', { vol: 0.4 }); fx.dust(minionPup.x, L.gy, 10);
        return;
      }
      if (!minionPup) return;
      if (ev.what === 'hit') {
        minionPup.setState('hurt'); const c0 = minionPup.anchor('chest', 1);
        fx.spark(c0.x, c0.y, { n: 12, color: '#f4ecd4', speed: 130, gravity: 420 }); AoB.Audio.play('bone_crack', { vol: 0.9 });
        fx.text(c0.x, c0.y - 26, String(ev.dmg), { color: ev.crit ? '#ffe08a' : '#f4ecd4', size: ev.crit ? 26 : 20 });
      } else if (ev.what === 'bite') {
        minionPup.attack('lunge', { speed: 1 });
      } else if (ev.what === 'fall') {
        minionPup.die(); AoB.Audio.play('bone_fall', { vol: 0.8 }); fx.dust(minionPup.x, L.gy, 12); minionPup.fadeT = 1.4;
      }
    }
    // Monte de terra de onde alguém (ou a arma do Rei) sai: cresce, fica enquanto a subida dura (hold) e assenta.
    const mounds = [];
    function drawMounds(c) {
      for (const m of mounds) {
        const up = clamp(m.t / 0.18, 0, 1), down = clamp((m.t - m.hold) / 0.7, 0, 1), e = up * (1 - down * down); if (e <= 0.02) continue;
        const u = L.sc * m.k, y = L.gy; c.save(); c.translate(m.x, y); c.scale(u, u * e);
        c.fillStyle = '#3a3226'; c.strokeStyle = R.INK; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-59, 5); c.quadraticCurveTo(-31, -10, 0, -6.5); c.quadraticCurveTo(31, -11, 59, 5); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#57492f'; for (const [x, r] of [[-30, 3], [-9, 2.2], [16, 3.2], [37, 2]]) { c.beginPath(); c.ellipse(x, -1, r * 1.5, r, 0, 0, 6.283); c.fill(); }
        c.restore();
      }
    }
    // A arma do Rei (pedido: "invocada com ossos no início da partida, saindo do chão e rindo até a mão do zumbi"): ele sai da terra de
    // mãos nuas e ergue o braço; a cópia de osso sobe de pé da terra entre os dois, voa para a mão dele, e ele ri. Tempos em segundos de introT.
    const KT = { call: 1.2, up: 1.3, fly: 2.05, grab: 2.4, end: 4.3 };
    let kingArm = null;                                          // { x, done: passos já dados } enquanto a arma está fora da mão
    function kingIntro(dt) {
      const a = kingArm, e = pu.e; if (!a) return;
      const at = (id, t, fn) => { if (introT >= t && !a.done[id]) { a.done[id] = 1; fn(); } }, bits = (y, n) => fx.spark(a.x, y, { n, color: '#e6dcc2', dir: -1.57, spread: 1.6, speed: 170, gravity: 520, life: 0.6 });
      at('call', KT.call, () => { e.attack('invoke', { speed: 0.75 }); mounds.push({ x: a.x, k: 0.62, t: 0, hold: KT.fly - KT.call }); AoB.Audio.play('rubble', { vol: 0.5, rate: 1.15 }); AoB.Engine.shake(0.15); });
      for (let i = 0; i < 3; i++) at('crack' + i, KT.up + 0.12 + i * 0.22, () => { AoB.Audio.play('bone_crack', { vol: 0.55, rate: 0.9 + i * 0.12 }); bits(L.gy - 14 * L.sc, 5); });   // osso por osso
      at('fly', KT.fly, () => { AoB.Audio.play('swing_light', { vol: 0.8, rate: 0.8 }); fx.dust(a.x, L.gy, 8); });
      at('grab', KT.grab, () => {
        e.unarmed = false; e.attack('shout', { speed: 0.6 }); const h = e.anchor('hand', 1); fx.spark(h.x, h.y, { n: 14, color: '#f4ecd4', speed: 180, gravity: 380 }); AoB.Audio.play('equip', { vol: 0.9 });
        AoB.Audio.play('king_laugh', { vol: 1 }); AoB.Engine.punchZoom(0.5);
        if (P.foe.line) fx.text(e.x, e.y - e.height * 1.24, P.foe.line, { color: '#e9d27a', size: clamp(Math.round(18 * L.sc), 16, 25), life: 2.1, kind: 'say' });   // a risada também se lê (som sem imagem não chega a todos)
      });
      if (introT >= KT.grab) kingArm = null;
    }
    function drawKingArm(c) {
      const a = kingArm, e = pu.e; if (!a || introT < KT.up) return;
      const k = e.armScale(), stand = L.gy - 18 * k, up = clamp((introT - KT.up) / (KT.fly - KT.up), 0, 1), q = up * up * (3 - 2 * up);
      if (introT < KT.fly) { c.save(); c.beginPath(); c.rect(a.x - 200 * k, L.gy - 400 * k, 400 * k, 400 * k); c.clip(); e.drawLoose(c, a.x, stand + (1 - q) * 82 * k, -Math.PI / 2); c.restore(); return; }
      const v = clamp((introT - KT.fly) / (KT.grab - KT.fly), 0, 1), z = v * v * (3 - 2 * v), h = e.anchor('hand', 1);
      e.drawLoose(c, a.x + (h.x - a.x) * z, stand + (h.y - stand) * z - Math.sin(Math.PI * v) * 46 * L.sc, -Math.PI / 2 + ((e.pose.wa || 0) + Math.PI / 2) * z - Math.sin(Math.PI * v) * 0.9);
    }
    // Coroa Bumerangue: a coroa sai da cabeça, acerta na ida, passa do alvo, acerta na volta e pousa de novo. A cabeça fica descoberta
    // nesse meio tempo (é o que a regra diz: sem a coroa ele fica Exposto). Os dois 'hit' da fila esperam a coroa chegar.
    const CROWN = { out: 0.32, far: 0.48, back: 0.66, home: 1.02 };
    let crownFly = null;
    function crownEvent(ev, p, side) {
      impacted = false; hitCount = 0; const tg = side === 'p' ? 'e' : 'p';
      p.attack('throw', { onHit: () => { const a = p.anchor('head', 1); p.crownOff = true; crownFly = { p, tg, t: 0, n: 0, x0: a.x, y0: a.y - 10 * L.sc }; AoB.Audio.play('swing_heavy', { vol: 0.8, rate: 1.15 }); } });
      waitFor = () => (crownFly ? crownFly.t >= CROWN.out : p.state !== 'swing');
    }
    function crownPos() {
      const f = crownFly, tg = chestOf(f.tg), dir = f.p.facing, hd = f.p.anchor('head', 1), mix = (a, b, k) => a + (b - a) * k, far = tg.x + dir * 70 * L.sc, up = 26 * L.sc;
      if (f.t < CROWN.out) { const k = f.t / CROWN.out; return [mix(f.x0, tg.x, k), mix(f.y0, tg.y, k) - Math.sin(Math.PI * k) * up]; }
      if (f.t < CROWN.back) { const k = (f.t - CROWN.out) / (CROWN.back - CROWN.out), s = Math.sin(Math.PI * k); return [mix(tg.x, far, s), tg.y - s * up * 0.8]; }
      const k = clamp((f.t - CROWN.back) / (CROWN.home - CROWN.back), 0, 1), z = k * (2 - k); return [mix(tg.x, hd.x, z), mix(tg.y, hd.y - 10 * L.sc, z) - Math.sin(Math.PI * z) * up * 1.4];
    }
    function drawCrownFly(c) {
      if (!crownFly) return; const [x, y] = crownPos(), p = crownFly.p, k = R.Body.U * p.scale * (p.look.scale || 1) * p.bodyB().h;
      c.save(); c.translate(x, y); c.rotate(p.facing * crownFly.t * 21); c.scale(k * p.facing, k); c.translate(0, 45); R.drawBoneCrown(c, 'back'); R.drawBoneCrown(c, 'front'); c.restore();
    }
    // Perdeu a Cabeça: a cabeça do Rei sai do pescoço, quica e rola; o estalo é do pescoço, o baque é quando ela para no chão
    function headFalls(side) {
      const who = puppetOf(side); if (!who || !who.loseHead || who.headOff) return;
      if (crownFly && crownFly.p === who) crownFly = null; who.crownOff = false;   // a coroa que estava no ar cai junto com a cabeça
      who.loseHead(); AoB.Audio.play('bone_crack', { vol: 0.9 });
      g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') AoB.Audio.play('head_thud', { vol: 0.85 }); }, 420);
      // a cabeça fala do chão, já parada: antes disso a faixa "PERDEU A CABEÇA" e o nome do estado ainda estão na tela
      if (side === 'e' && P.foe.headLine) g.setTimeout(() => {
        if (AoB.Engine.sceneId !== 'combat' || !who.headOff || who.dead) return;
        const h = who.anchor('lost', 1); fx.text(h.x + 26 * L.sc, h.y - 40 * L.sc, P.foe.headLine, { up: 8,   // quase parada, colada na cabeça: subindo, parecia fala do corpo
          color: '#e9d27a', size: clamp(Math.round(18 * L.sc), 16, 25), life: 1.9, kind: 'say' }); AoB.Audio.play('growl', { vol: 0.6, rate: 1.25 });
      }, 1400);
    }
    const headOf = side => { const p = puppetOf(side); return { x: p.anchor('chest', 1).x, y: p.y - p.height * 1.08 }; };
    /** Arremesso: o braço lança, o projétil voa até o peito do rival e só então o acerto é resolvido (o dano cai quando ele chega).
     *  As costas ficam vazias quando acabam os arremessos (puppet.thrLeft). */
    function throwEvent(ev, p, side) {
      if (ev.proj === 'pistola') { gunEvent(ev, p, side); return; }
      impacted = false; const tgSide = side === 'p' ? 'e' : 'p', kind = ev.proj, life = kind === 'rede' ? 0.34 : kind === 'funda' ? 0.2 : 0.26;
      AoB.Audio.play(kind === 'funda' ? 'swing_light' : kind === 'rede' ? 'swing_heavy' : 'swing_light', { vol: 0.85, rate: kind === 'facas' ? 1.25 : kind === 'funda' ? 1.4 : 0.9, pan: side === 'p' ? -0.2 : 0.2 });
      let landAt = Infinity; const T = side === 'p' ? B.p.d.thr : B.e.d.thr, col = T ? (R.METAL ? R.METAL[Math.min(4, (D.item(T.id) || {}).tier | 0)] : '#c3cbd5') : '#c3cbd5';
      p.attack('throw', { onHit: () => { const c0 = p.anchor('chest', 1), h = { x: c0.x + p.facing * 34, y: c0.y - 24 }, tg = chestOf(tgSide); fx.projectile(kind, h.x, h.y, tg.x, tg.y, { life, arc: kind === 'funda' ? 18 : kind === 'rede' ? 60 : 36, color: col }); landAt = time + life; p.thrLeft = ev.left; } });
      waitFor = () => time >= landAt; hitCount = 0;
    }
    /** Frasco (a bomba e os arremessos da Destilaria): o braço lança, o vidro gira no ar e estoura no peito na cor do que leva.
     *  Os de fogo estouram em brasa; os outros, numa nuvem da própria cor (o estado aparece no evento seguinte). */
    function flaskEvent(ev, p, side) {
      impacted = false; const tgSide = side === 'p' ? 'e' : 'p', pan = side === 'p' ? -0.2 : 0.2, col = FLASK[ev.item] || '#b06ae0', fire = ev.item === 'bomb' || ev.item === 'frasco_solar', life = 0.36;
      let landAt = Infinity, burst = false;
      AoB.Audio.play('swing_light', { vol: 0.85, rate: 0.8, pan });
      p.attack('throw', { onHit: () => { const c0 = p.anchor('chest', 1), h = { x: c0.x + p.facing * 34, y: c0.y - 24 }, tg = chestOf(tgSide); fx.projectile('frasco', h.x, h.y, tg.x, tg.y, { life, arc: 70, color: col }); landAt = time + life; } });
      waitFor = () => {
        if (time < landAt) return false;
        if (!burst) {
          burst = true; const c1 = chestOf(tgSide);
          AoB.Audio.play('ice', { vol: 0.6, rate: 1.35, pan: -pan }); AoB.Audio.play(fire ? 'fire_hit' : 'debuff', { vol: fire ? 0.85 : 0.5, pan: -pan, delay: 0.05 });
          fx.spark(c1.x, c1.y, { n: 16, color: col, speed: 260, life: 0.5, spread: 6.28 }); fx.ring(c1.x, c1.y, { r1: fire ? 96 : 72, color: col, life: 0.34 });
          for (let i = 0; i < 4; i++) fx.dust(c1.x + (i - 1.5) * 22, c1.y + 10 - (i % 2) * 18, 4, col + '88');
          AoB.Engine.shake(fire ? 0.35 : 0.16);
        }
        return true;
      };
      hitCount = 0;
    }
    /** Pistola de Pederneira: o braço aponta, o cão bate na pederneira e o tiro sai com clarão e fumaça; a bala chega quase na hora.
     *  Na chuva (ev.misfire) só o estalo seco e um fio de fumaça: a pólvora molhou. */
    function gunEvent(ev, p, side) {
      impacted = false; const tgSide = side === 'p' ? 'e' : 'p', pan = side === 'p' ? -0.2 : 0.2; let landAt = Infinity;
      p.attack('aim', { onHit: () => {                           // saca, mira, atira e guarda (render/gladiator.js 'aim', _pistol)
        const h = p.anchor('tip', 1), tg = chestOf(tgSide); p.thrLeft = ev.left;          // o clarão sai da boca do cano
        if (ev.misfire) { AoB.Audio.play('pistol_click', { vol: 0.9, pan }); fx.dust(h.x, h.y, 6, 'rgba(200,200,205,.5)'); landAt = time + 0.35; return; }
        AoB.Audio.play('pistol_shot', { vol: 1, pan }); fx.glow(h.x, h.y, { r: 70, life: 0.14, color: '255,214,140' }); fx.spark(h.x, h.y, { n: 12, color: '#ffd38a', dir: p.facing > 0 ? 0 : Math.PI, spread: 0.7, speed: 420 });
        for (let i = 0; i < 3; i++) fx.dust(h.x + p.facing * i * 18, h.y - i * 6, 12 - i * 2, 'rgba(215,215,220,.55)');
        AoB.Engine.shake(0.32, -p.facing * 0.6, 0); AoB.Engine.punchZoom(0.45); arena.roar(0.5);
        fx.projectile('pistola', h.x, h.y, tg.x, tg.y, { life: 0.08, arc: 0 }); landAt = time + 0.08;
      } });
      waitFor = () => time >= landAt; hitCount = 0;
    }
    function swingKindFor(ev, f, p) {
      const sk = D.skills[ev.skill]; if (sk && sk.dash) return 'dash';
      if (SKILL_SWING[ev.skill]) return SKILL_SWING[ev.skill];
      if (ev.magic || (sk && sk.kind === 'cast')) return 'incant';
      return p && p.nextSwing ? p.nextSwing(!!ev.heavy) : (R.ATTACK_KIND[ev.cls] || 'slash');
    }
    // Rastro de cada golpe: de onde a arma vem (dx para trás, dy) até a ponta, e a curva. Estocadas e socos são um risco reto e curto.
    const TRAIL = { slash: [-70, -38, 0.35], slash_up: [-60, 42, -0.35], xcut: [-60, 42, -0.35], feint: [-70, -38, 0.35], overhead: [-34, -84, 0.4], chop: [-34, -80, 0.4], smash: [-30, -90, 0.45], leap: [-30, -90, 0.45],
      hupper: [-40, 60, -0.4], sweep: [-96, 6, 0.25], spear_sweep: [-80, -30, 0.3], spin: [-112, -12, 0.55], twirl: [-62, -52, 0.5], flick: [-80, 12, 0.3], release: [-80, -30, 0.35] };
    const GROUND_HIT = new Set(['smash', 'leap']);
    /** Efeito no quadro do acerto, conforme o gesto: rastro da arma, flecha, ou a forma do feitiço (raio da mão, coluna do céu, chão, maldição). */
    function swingFx(p, side, kind, ev, heavy, magic) {
      const t = p.anchor('tip', 1), tgS = side === 'p' ? 'e' : 'p', tg = chestOf(tgS), col = (p.spell && p.spell.c) || SPELL_COL[ev.skill] || '191,228,255', bk = p.facing;
      if (ag && ag.swing(ev, side)) return;
      if (magic) {
        const h = p.anchor('hand', 1), feet = puppetOf(tgS).anchor('feet', 1);
        if (kind === 'invoke') { fx.slash(tg.x + 6, tg.y - 300, tg.x, tg.y + 10, { life: 0.26, width: 13, bend: 0.04, color: `rgb(${col})` }); fx.ring(tg.x, tg.y, { r0: 12, r1: 96, color: `rgb(${col})`, life: 0.4, width: 4 }); }
        else if (kind === 'ground') { fx.ring(feet.x, feet.y - 4, { r0: 10, r1: 110, color: `rgb(${col})`, life: 0.45, width: 4 }); fx.spark(feet.x, feet.y - 2, { n: 16, color: `rgb(${col})`, dir: -1.57, spread: 1.1, speed: 300, gravity: 500 }); fx.dust(feet.x, feet.y, 6); }
        else if (kind === 'curse') { fx.ring(tg.x, tg.y, { r0: 100, r1: 8, color: `rgb(${col})`, life: 0.42, width: 4 }); fx.gather(tg.x, tg.y, { n: 12, r: 80, life: 0.3, color: `rgb(${col})` }); }
        else { fx.comet(h.x, h.y, tg.x - bk * 14 * L.sc, tg.y, { width: 13 * L.sc, color: `rgb(${col})` }); fx.spark(tg.x, tg.y, { n: 10, color: `rgb(${col})`, speed: 220, gravity: 200 }); }
        fx.glow(tg.x, tg.y, { r: 70, life: 0.35, color: col }); return;
      }
      if (ev.skill === 'k_breath') {           // Bafo Real: a nuvem verde sai da boca e vai até o alvo, crescendo (não é golpe de arma)
        const m = p.anchor('head', 1), dx = tg.x - m.x; AoB.Audio.play('growl', { vol: 0.7, rate: 0.8 });
        for (let i = 0; i < 9; i++) { const k = i / 8; fx.spark(m.x + bk * 12 * L.sc + dx * 0.85 * k, m.y + 14 * L.sc + (tg.y - m.y - 14 * L.sc) * k, { n: 3, kind: 'puff', color: `rgba(150,200,90,${0.5 - k * 0.22})`, size: (5 + k * 9) * L.sc * 0.7, speed: 55, life: 0.9, gravity: -14, dir: bk > 0 ? 0 : Math.PI, spread: 1.6, drag: 0.95 }); }
        return;
      }
      if (SHOOTS[ev.cls] && !ev.dry) {        // virote da besta: risco mais grosso e claro, poeira no peito (pesa 1,6 golpe)
        const xb = ev.cls === 'xbow'; fx.slash(t.x, t.y, tg.x, tg.y, { life: xb ? 0.11 : 0.14, width: xb ? 6 : kind === 'aim' ? 5 : 3, bend: 0, color: xb ? '#f3e6c4' : undefined });
        if (xb) { fx.spark(tg.x, tg.y, { n: 8, color: '#d6c8a8', speed: 220, gravity: 260 }); AoB.Engine.shake(0.18); } return; }
      const tr = TRAIL[kind];
      if (tr && p.equip.cls !== 'fist' && !p.unarmed) { /* a faixa vem de fx.trails, que segue a arma quadro a quadro */ }
      else if (tr) fx.slash(t.x + bk * tr[0], t.y + tr[1], t.x, t.y + 6, { life: 0.2, width: heavy ? 14 : 9, bend: tr[2], color: '#fff6dc' });
      else fx.slash(t.x - bk * 54, t.y + 2, t.x, t.y, { life: 0.14, width: heavy ? 8 : 5, bend: 0, color: '#fff6dc' });
      if (GROUND_HIT.has(kind) || ev.skill === 'quake') { fx.dust(t.x, p.y, 10); fx.chips(t.x, p.y - 4, { n: 9, color: '#b79a68', dir: -1.57, spread: 2.2, speed: 300, up: 60 }); AoB.Engine.shake(heavy ? 0.4 : 0.22, 0, heavy ? 0.5 : 0.25, heavy ? 'heavy' : 'light'); }
    }
    /** Tempos intermediários de um golpe de vários tempos: cada facada, cada flecha e o primeiro corte do X aparecem e soam. */
    function swingBeat(p, side, kind, ev) {
      const t = p.anchor('tip', 1), tg = chestOf(side === 'p' ? 'e' : 'p'), bk = p.facing;
      if (SHOOTS[ev.cls] && !ev.dry) { fx.slash(t.x, t.y, tg.x, tg.y, { life: 0.14, width: 3, bend: 0 }); AoB.Audio.play('arrow_shot', { vol: 0.7, rate: (ev.cls === 'xbow' ? 0.72 : 0.95) + Math.random() * 0.1 }); return; }
      if (kind === 'xcut') { if (p.equip.cls === 'fist') fx.slash(t.x - bk * 60, t.y - 60, t.x, t.y + 6, { life: 0.2, width: 9, bend: 0.35, color: '#fff6dc' }); }
      else { fx.slash(t.x - bk * 44, t.y + 2, t.x, t.y, { life: 0.12, width: 5, bend: 0, color: '#fff6dc' }); fx.spark(t.x, t.y, { n: 4, speed: 160, life: 0.25 }); }
      AoB.Audio.play(SWING_SND[ev.cls] || 'swing_light', { vol: 0.55, rate: 1.05 + Math.random() * 0.15 });
    }
    /** A palavra sai da boca (na frente do rosto, não em cima da cabeça, onde ficam os números e o "Errou"). */
    function sayWord(p, w, color) { const ch = p.anchor('chest', 1); fx.text(ch.x + p.facing * 58, p.y - p.height * 0.84, w, { color, size: 19, life: 0.95, kind: 'say' }); }
    /** Começo de um feitiço: o círculo acende nas mãos, a energia corre para elas e a palavra sai da boca. */
    function incant(p, side, skill) {
      const col = SPELL_COL[skill] || CAST_GLOW[skill] || '191,228,255'; p.spell = { c: col };
      const ch = p.anchor('chest', 1); fx.gather(ch.x + p.facing * 22, ch.y - 6, { n: 16, r: 70, life: 0.45, color: `rgb(${col})` });
      const w = INCANT[skill]; if (w) sayWord(p, w, `rgb(${col})`);
    }
    function process(ev) {
      // Coroa Bumerangue: o segundo golpe só conta quando a coroa volta e passa pelo alvo de novo
      if (crownFly && (ev.t === 'hit' || ev.t === 'miss') && ev.skill === 'k_crown' && ev.dst === crownFly.tg) {
        if (crownFly.n && crownFly.t < CROWN.back) { queue.unshift(ev); waitFor = () => !crownFly || crownFly.t >= CROWN.back; return; }
        crownFly.n++;
      }
      if (ev.t === 'blade' && ev.what === 'ally') { if (mindArm) mindArm.ally(); return; } if (mindArm && ev.skill === 'lt_sua') ev.wcls = mindArm.cls;
      if (ag && ag.event(ev, queue)) return;
      const side = ev.side || ev.src, p = side ? puppetOf(side) : null;
      switch (ev.t) {
        case 'turn': disp.turn = ev.side; disp.round = ev.round; hud.round.textContent = `Rodada ${ev.round}`; hud.round.dataset.turn = ev.side; setTrialPill(ev.round);
          for (const k of disp.candles) if (k.side === ev.side) k.turns--;        // a vela encurta a cada turno de quem a acendeu
          if (ev.side === 'e') showIntent(null); waitFor = idle; break;
        case 'intent': showIntent(ev); break;
        case 'rite_flame': {
          const v = riteFx; if (!v) break; v.flame = ev.value; setRitePill(ev.what === 'lost');
          const bx = brazierX(), by = L.gy - 52 * L.sc, from = chestOf('e');
          for (let i = 1; i <= 4; i++) fx.glow(from.x + (bx - from.x) * i / 4, from.y + (by - from.y) * i / 4, { r: 26 + i * 6, life: 0.35 + i * 0.05, color: '150,140,210' });   // o sopro atravessa a pista
          AoB.Audio.play('whiff', { vol: 0.9, rate: 0.5 });
          if (ev.what === 'held') { fx.ring(bx, by, { r1: 60 * L.sc, color: '#9fc2e8', life: 0.45 }); fx.text(bx, by - 70 * L.sc, 'Protegida', { color: '#cfe2ff', size: 20 }); AoB.Audio.play('guard', { vol: 0.8 }); wait = 0.55; }
          else {
            v.hurt = 1.4; fx.flash('#2a2450', 0.28, 420); AoB.Engine.shake(0.35); fx.text(bx, by - 70 * L.sc, ev.value ? 'Um pavio se apagou' : 'A chama se apagou', { color: '#c9c2ff', size: 20 });
            AoB.Audio.play('debuff', { vol: 0.9 }); AoB.Audio.play('drum_deep', { vol: 0.6, rate: 0.6 }); wait = ev.value ? 0.7 : 1.1;
          }
          break;
        }
        case 'spare': {
          const pe = puppetOf('e'), hd = headOf('e');
          puppetOf('p').setState('cast'); AoB.Audio.play('chimes', { vol: 0.7 });
          fx.glow(chestOf('e').x, chestOf('e').y, { r: 110 * L.sc, life: 0.8, color: '255,230,160' });
          if (ev.ok) { setTelegraph(false); pe.setState('kneel'); UI.caption(`${foe.name} larga a guarda e se ajoelha.`); wait = 1.0; }
          else { fx.text(hd.x, hd.y - 14, 'Recusou!', { color: '#ffd2c2', size: 22 }); AoB.Audio.play('ui_deny', { vol: 0.8, delay: 0.3 }); wait = 0.8; }
          break;
        }
        case 'flame': {
          const d = disp[ev.side], up = ev.value > d.flame; d.flame = ev.value; d.flameMax = ev.max; syncSide(ev.side);
          const box = (ev.side === 'p' ? hud.pp : hud.pe).flame, pip = up && box && box.querySelectorAll('.cb-flame__p')[ev.value - 1];
          if (pip) { pip.classList.remove('pop'); void pip.offsetWidth; pip.classList.add('pop'); }
          if (up) { const c0 = chestOf(ev.side); fx.spark(c0.x, c0.y + 10, { n: 7, color: '#ffd257', dir: -1.57, spread: 1.2, speed: 150, gravity: -60, life: 0.6 }); AoB.Audio.play('ui_tick', { vol: 0.5, rate: 0.9 + ev.value * 0.12 }); }
          break;
        }
        case 'candle': {
          const x = candleX(ev.side, ev.cell);
          if (ev.what === 'lit') {
            disp.candles = disp.candles.filter(k => k.side !== ev.side); disp.candles.push({ side: ev.side, cell: ev.cell, turns: 4, born: time });
            fx.glow(x, L.gy - 16 * L.sc, { r: 90, life: 0.6, color: '255,200,110' }); fx.spark(x, L.gy - 14 * L.sc, { n: 10, color: '#ffd27a', dir: -1.57, spread: 1, speed: 130, gravity: -50 });
            AoB.Audio.play('fire', { vol: 0.4, rate: 1.5 }); wait = 0.25;
          } else {
            disp.candles = disp.candles.filter(k => k.side !== ev.side); fx.dust(x, L.gy - 10 * L.sc, 6, 'rgba(190,190,200,.55)'); AoB.Audio.play('whiff', { vol: 0.35, rate: 1.4 });
          }
          break;
        }
        case 'dawn': {          // o dia nasce dentro da luta
          const c0 = chestOf(ev.side), night = arena.dawnTo(8);
          fx.flash('#fff2c8', night ? 0.6 : 0.4, 700); fx.glow(c0.x, c0.y - 40, { r: 420, life: 1.4, color: '255,214,140' });
          for (let i = 0; i < 9; i++) { const an = -Math.PI * (0.1 + 0.1 * i); fx.slash(c0.x, c0.y - 30, c0.x + Math.cos(an) * 520, c0.y - 30 + Math.sin(an) * 520, { color: i % 2 ? '#ffe9a8' : '#ffc870', life: 0.7, width: 9, bend: 0 }); }
          UI.banner('Amanhecer', 'O dia nasce na arena', { kind: 'gold', ms: 1800 }); AoB.Audio.play('reveal_rare', { vol: 0.9 }); AoB.Audio.play('drum_deep', { vol: 0.8, rate: 0.8 }); AoB.Audio.play('heal', { vol: 0.7, rate: 0.7, delay: 0.25 });
          AoB.Engine.punchZoom(0.8); wait = 1.1; break;
        }
        // provas de Gorkhal: aguentou (vitória), a caça escapou (fim), o mestre do Fosso cresce
        case 'trial': {
          if (ev.what === 'survived') { UI.banner('Aguentou!', `${ev.n} turnos de pé`, { kind: 'gold', ms: 1600, sound: 'cheer' }); arena.roar(1); }
          else if (ev.what === 'timeup') { UI.banner('A caça escapou', `${ev.n} turnos se passaram`, { kind: 'crimson', ms: 1800, sound: 'boo' }); }
          else if (ev.what === 'ramp') { const hd = headOf('e'); fx.text(hd.x, hd.y - 18, `+${Math.round((P.foe.trialRule.foeRamp || 0) * 100)}%`, { color: '#ff7a5c', size: 20 }); }
          wait = ev.what === 'ramp' ? 0.15 : 0.6; break;
        }
        case 'initiative': fx.text(headOf(ev.side).x, headOf(ev.side).y, 'Age de novo!', { color: '#ffe08a', size: 24 }); AoB.Audio.play('ui_tick', { rate: 1.6 }); wait = 0.25; UI.caption('Ação extra'); break;
        case 'attack': {
          if (ev.cls === 'throw') { (ev.item ? flaskEvent : throwEvent)(ev, p, side); break; }
          if ((D.skills[ev.skill] || {}).crownFx && p.look.crown && !p.headOff && R.drawBoneCrown && R.Body && R.Body.ready) { crownEvent(ev, p, side); break; }
          impacted = false; const E0 = p.equip.ench && D.enchants[p.equip.ench], f = side === 'p' ? hero : foe, kind = swingKindFor(ev, f, p), heavy = !!ev.heavy, sk = D.skills[ev.skill];
          const magic = SPELL_KINDS.has(kind); if (magic) incant(p, side, ev.skill); const scls = ev.dry ? 'staff' : ev.cls;
          const snd = magic ? (SPELL_SND[ev.skill] || 'cast') : (heavy ? 'swing_heavy' : (SWING_SND[scls] || 'swing_light'));
          if (scls === 'xbow') AoB.Audio.play('latch', { vol: 0.55, rate: 1.7 });       // a trava da besta solta antes da corda (som de trinco, agudo)
          if (sk && sk.dash) fx.dust(p.anchor('feet', 1).x, p.y, 8);
          p.attack(kind, { speed: heavy && !SKILL_SWING[ev.skill] && kind !== R.HEAVY_SWING[ev.cls] ? 0.78 : 1, heavy, onDone: () => { p.spell = null; }, onBeat: () => swingBeat(p, side, kind, ev), onHit: () => { impacted = true; swingFx(p, side, kind, ev, heavy, magic); } });
          // o corte no ar passa junto com a lâmina: o ponto mais forte do som cai um instante antes do acerto
          { const hitIn = p.swing ? p.swing.dur * p.swing.K.hitAt : 0.3; AoB.Audio.play(snd, { vol: heavy ? 1 : 0.85, pan: panOf(p.x), rate: scls === 'xbow' ? 0.72 : 1, peakAt: Math.max(0.03, hitIn - (magic || SHOOTS[scls] ? 0 : 0.05)) }); if (magic) AoB.Audio.play('cast', { vol: 0.5 }); }
          fx.trails[side].start(E0 && E0.color, heavy); snap = true;
          waitFor = () => impacted || p.state !== 'swing'; hitCount = 0; break;
        }
        case 'cast': {
          // O feitiço é proferido: as mãos juntam a energia (círculo e palavra), e o efeito sai no quadro em que o gesto se abre.
          // (Antes o som, o gesto e o brilho tinham ficado presos dentro do comentário desta linha e nunca rodavam.)
          const pp = p, skill = ev.skill, gesture = CAST_SWING[skill] || 'self'; lastCast = { side, t: time };   // o estado bom que o feitiço cria não repete o nome em cima dele
          if (gesture !== 'shout') incant(pp, side, skill); else sayWord(pp, INCANT.warcry, '#ffd27a');
          AoB.Audio.play('cast', { vol: 0.45 }); let fired = false;
          pp.attack(gesture, { onDone: () => { pp.spell = null; }, onHit: () => {
            fired = true; const a = pp.anchor('chest', 1), col = SPELL_COL[skill] || CAST_GLOW[skill] || '255,210,120';
            AoB.Audio.play(SPELL_SND[skill] || 'cast', { vol: 0.9 }); fx.glow(a.x, a.y, { r: 90, life: 0.55, color: col }); fx.ring(a.x, a.y - 10, { r0: 10, r1: 84, color: `rgb(${col})`, life: 0.45, width: 3 });
            if (gesture === 'shout') { fx.ring(a.x, a.y - 30, { r0: 20, r1: 140, color: '#ffd27a', life: 0.5, width: 5 }); if (side === 'p') AoB.Engine.shake(0.25); }
            if (skill === 'time_anchor') { fx.ring(a.x, a.y, { r0: 110, r1: 30, color: '#f0d28c', life: 0.6, width: 3 }); AoB.Audio.play('ui_tick', { vol: 0.7, rate: 0.7, delay: 0.25 }); }
            if (skill === 'mirror_image') { for (const dx of [-40, 40]) fx.spark(a.x + dx, a.y, { n: 10, color: '#cfe8ff', spread: 6.28, speed: 140 }); AoB.Audio.play('barrier', { vol: 0.5, rate: 1.4 }); }
            const sk = D.skills[skill]; if (sk) fx.text(headOf(side).x, headOf(side).y - 10, sk.name, { color: '#bfe4ff', size: 22, life: 1.2 });
          } });
          waitFor = () => fired || pp.state !== 'swing'; break; }
        case 'hit': hitEvent(ev); break;
        case 'minion': minionEvent(ev); break;
        case 'miss': {
          const d = puppetOf(ev.dst); if (ev.evaded) { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, 'Esquivou', { color: '#9fd0ff', size: 24 }); } else { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, 'Errou', { color: '#cfc4ad', size: 24 }); }
          d.setState('dodge'); AoB.Audio.play('dodge', { vol: 0.8 }); AoB.Audio.play('whiff', { vol: 0.5 }); fx.dust(d.anchor('feet', 1).x, d.y, 4); wait = 0.22; break;
        }
        case 'shove': {      // Empurrão: braços e escudo à frente (pose de guarda curta), pó e baque no ponto de contato; o rival desliza no 'move' push
          const dst = puppetOf(ev.dst), c = chestOf(ev.dst); p.setState('guard'); p.stT = 0;
          fx.ring(c.x - dst.facing * 10, c.y + 30, { r1: 46, color: '#e8d6b0', life: 0.25, width: 3 }); fx.dust(c.x, dst.y, 7);
          fx.text(headOf(side).x, headOf(side).y, 'Empurrão!', { color: '#f2e2b8', size: 24 }); AoB.Audio.play('guard', { vol: 0.9, rate: 0.8 }); AoB.Audio.play('whiff', { vol: 0.5, rate: 0.9 });
          AoB.Engine.shake(0.12); wait = 0.18; break;
        }
        case 'whiff': { fx.text(headOf(side).x, headOf(side).y, 'No ar!', { color: '#cfc4ad', size: 24 }); AoB.Audio.play('whiff', { vol: 0.9 }); wait = 0.3; setTelegraph(false); break; }
        case 'move': {
          const nx = bodyX(ev.side, ev.to); const mover = puppetOf(ev.side), dir = Math.sign(ev.to - ev.from) * mover.facing;
          if (ev.kind === 'blink') {    // Lampejo, Fuga e Salto: some num estalo e reaparece no outro ponto, sem andar (cada um com a sua cor)
            const col = ev.skill === 'fuga' || ev.skill === 'salto' ? SPELL_COL[ev.skill] : '190,170,255', rgb = `rgb(${col})`;
            const a = mover.anchor('chest', 1); fx.spark(a.x, a.y, { n: 18, color: rgb, spread: 6.28, speed: 260 }); fx.ring(a.x, a.y, { r0: 70, r1: 4, color: rgb, life: 0.25, width: 3 });
            mover.x = mover.px = mover.tx = nx; const b = mover.anchor('chest', 1); fx.ring(b.x, b.y, { r0: 6, r1: 90, color: rgb, life: 0.3, width: 3 }); fx.glow(b.x, b.y, { r: 110, life: 0.4, color: col });
            AoB.Audio.play('dodge', { vol: 0.8, rate: 1.3 }); mover.setState('idle'); wait = 0.3; break;
          }
          if (ev.kind === 'pull' || ev.kind === 'push') { mover.moveTo(nx); mover.setState('hurt'); mover.stT = 0; fx.dust(mover.anchor('feet', 1).x, mover.y, 9); AoB.Audio.play('step_dirt', { vol: 0.9, rate: 0.8 }); waitFor = () => Math.abs(mover.x - nx) < 4; break; }
          mover.moveTo(nx); if (ev.kind !== 'dash') mover.setState('walk', { dir: dir || 1 }); mover.stT = 0;
          if (ev.kind === 'dash') AoB.Audio.play(FLOOR_SND[P.foe.place || arena.place] || 'step_dirt', { vol: 0.7, pan: panOf(mover.x) }); else mover._step = -1;      // andando, cada pisada soa sozinha (update)
          fx.dust(mover.anchor('feet', 1).x, mover.y, 5);
          waitFor = () => Math.abs(mover.x - nx) < 4; if (ev.kind === 'dash') wait = 0.04; break;
        }
        case 'telegraph': {
          puppetOf(side === 'p' ? 'e' : 'p').dread = true;      // quem vai levar o golpe pesado faz cara de medo enquanto ele carrega
          if (side === 'e' || true) { p.setState('charge'); setTelegraph(true, ev); AoB.Audio.play('telegraph', { vol: 1 }); fx.ring(headOf(side).x, headOf(side).y + 20, { r1: 90, color: '#ff6a4a', life: 0.5, width: 4 }); fx.flash('#ff4a2a', 0.14, 160); AoB.Engine.shake(0.18); wait = 0.55; if (ev.second) UI.caption('Segundo golpe a caminho!');
            // segurou o pesado: ele percebeu a sua guarda. Sem susto novo (o golpe é o mesmo), só o aviso de que mudou o tempo
            if (ev.held) { fx.text(headOf(side).x, headOf(side).y - 40, 'Segurou o golpe!', { color: '#ffd36b', size: 21 }); AoB.Audio.play('whiff', { vol: 0.5, rate: 0.7 }); if (AoB.Tips) AoB.Tips.first('combat_held'); } } break;
        }
        case 'release': { setTelegraph(false); puppetOf(side === 'p' ? 'e' : 'p').dread = false; if (p.state === 'charge') p.setState('idle'); wait = 0.04; break; }
        case 'charge_broken': { setTelegraph(false); puppetOf(side === 'p' ? 'e' : 'p').dread = false; p.setState('stun'); fx.text(headOf(side).x, headOf(side).y, 'Interrompido!', { color: '#ffe08a', size: 28 }); AoB.Audio.play('stun'); AoB.Engine.shake(0.3); wait = 0.4; break; }
        case 'stun_skip': { fx.text(headOf(side).x, headOf(side).y, 'Atordoado', { color: '#ffe08a', size: 24 }); p.setState('stun'); AoB.Audio.play('stun', { vol: 0.8 }); wait = 0.5; break; }
        case 'guard': { p.setState('guard'); AoB.Audio.play('guard', { vol: 0.9 }); fx.ring(chestOf(side).x + p.facing * 22, chestOf(side).y, { r1: 38, color: '#9fc2e8', life: 0.3 }); wait = 0.3; break; }
        case 'hold': { if (ev.mare) { const c0 = chestOf(side); fx.spark(c0.x, c0.y + 20, { n: 10, color: '#8fc6f0', speed: 90, gravity: -60, life: 0.7, spread: 6.28 }); AoB.Audio.play('heal', { vol: 0.4, rate: 1.3 }); say(side, 'Maré: +mana', '#8fc6f0'); }
          p.setState('hold'); AoB.Audio.play('ui_tick', { vol: 0.5, rate: 0.7 }); fx.ring(p.anchor('feet', 1).x, p.y - 4, { r0: 30, r1: 6, color: '#b79bea', life: 0.35, width: 2 }); wait = 0.32; break; }
        case 'item': { const it = D.consumables[ev.id]; p.attack('use', {}); if (it && it.use.heal) spendPot(side); if (side === 'e' && it && it.use.heal && AoB.Tips) AoB.Tips.first('combat_foe_potion'); AoB.Audio.play('potion', { vol: 0.9 }); if (it) fx.text(headOf(side).x, headOf(side).y - 8, it.name, { color: '#bfe4ff', size: 20, life: 1.3 }); wait = 0.5; break; }
        case 'heal': { disp[ev.side].hp = ev.hp; syncSide(ev.side); AoB.Audio.play('heal', { vol: 0.9 }); fx.text(headOf(ev.side).x, headOf(ev.side).y, '+' + ev.amount, { color: '#7ee2a0', size: 30, kind: 'heal' }); fx.spark(chestOf(ev.side).x, chestOf(ev.side).y, { n: 12, color: '#9fe0b6', speed: 90, gravity: -80, life: 0.8, size: 3, dir: -1.57, spread: 1.4 }); fx.glow(chestOf(ev.side).x, chestOf(ev.side).y, { r: 70, life: 0.5, color: '140,230,170' }); wait = 0.3; break; }
        case 'mana': disp[ev.side].mp = ev.mp; syncSide(ev.side); break;
        case 'res': { const d = disp[ev.side]; const up = ev.value > d.res; d.res = ev.value; d.resMax = ev.max; syncSide(ev.side); const bar = (ev.side === 'p' ? hud.pp : hud.pe).res; if (bar) { bar.classList.remove('heal'); void bar.offsetWidth; if (up) bar.classList.add('heal'); } if (up && ev.side === 'p') AoB.Audio.play('ui_tick', { vol: 0.5, rate: 0.9 + ev.value * 0.06 }); break; }
        case 'status': { const had = !!disp[ev.side].status[ev.id]; if (ev.id === 'headless' && ev.on) headFalls(ev.side); setStatusIcon(ev.side, ev.id, ev.on, ev.turns, ev.stacks); if (ev.on && !(had && ev.id.startsWith('sg_'))) { const def = D.statuses[ev.id]; if (def && !(def.kind === 'good' && lastCast.side === ev.side && time - lastCast.t < 0.5)) { fx.text(headOf(ev.side).x, headOf(ev.side).y - 8, def.name, { color: def.kind === 'good' ? '#9fe0b6' : '#ff9a8a', size: 20, life: 1.0 }); const snd = { bleed: 'bleed', burn: 'burn', stun: 'stun', barrier: 'barrier', slow: 'debuff', weaken: 'debuff', exposed: 'debuff', marked: 'debuff', fury: 'buff', evade: 'buff', guard: 'guard', rested: 'buff' }[ev.id]; if (snd) AoB.Audio.play(snd, { vol: 0.7 }); } } break; }
        case 'text': fx.text(headOf(side).x, headOf(side).y, ev.text, { color: '#ffe08a', size: 22 }); wait = 0.2; break;
        case 'ench': enchEvent(ev); break;
        case 'selfcost': {    // Pacto de Sangue: a vida paga sai em gotas vermelhas do peito
          disp[ev.side].hp = ev.hp; syncSide(ev.side); const c0 = chestOf(ev.side); p.setState('hurt');
          fx.spark(c0.x, c0.y, { n: 14, color: '#d23a4e', spread: 6.28, speed: 180, gravity: 300 }); fx.glow(c0.x, c0.y, { r: 90, life: 0.4, color: '210,58,78' });
          fx.text(headOf(ev.side).x, headOf(ev.side).y, '−' + ev.n, { color: '#ff6a7a', size: 24 }); AoB.Audio.play('bleed', { vol: 0.8, rate: 0.8 }); AoB.Audio.play('buff', { vol: 0.7, delay: 0.1 }); wait = 0.4; break;
        }
        case 'wave': waveEvent(); break;
        case 'mark': markEvent(ev); break;
        case 'trap_set': { AoB.Audio.play('trap_set', { vol: 0.8 }); fx.dust(cellX(ev.cell), L.gy + 10, 6); wait = 0.25; break; }
        case 'trap_trigger': { AoB.Audio.play('trap_trigger', { vol: 1 }); fx.spark(cellX(ev.cell), L.gy, { n: 14, color: '#d6c8a8', dir: -1.57, speed: 300 }); AoB.Engine.shake(0.3); fx.text(cellX(ev.cell), L.gy - 90, 'Armadilha!', { color: '#ffb36a', size: 26 }); wait = 0.3; break; }
        case 'counter': { if (ev.src === 'anjo' || ev.src === 'chifre') break; fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, 'Contra-ataque!', { color: '#ffe08a', size: 26 }); AoB.Audio.play('clash', { vol: 0.8 }); break; }     // o golpe do Anjo já tem o próprio efeito
        case 'thorns': { disp[ev.dst].hp = ev.hp; syncSide(ev.dst); fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: '#ffb36a', size: 22 }); break; }
        // troca de arma no meio da luta (fase de chefe: a Almirante larga o tridente e saca sabre e broquel): o boneco faz o gesto de usar,
        // a arma nova aparece na mão com um brilho de metal e o som de equipar; o resto do equipamento fica como estava
        // arma secundária (#116): a mão de trás busca a peça nas costas (ou no chão, depois do chicote) e o nome dela sobe curto
        case 'ammo': { const am = ev.max; if (ev.left === 0) p.equip.dry = true; if (ev.full) { p.equip.dry = false; const c0 = chestOf(side); fx.spark(c0.x, c0.y - 20, { n: 14, color: '#f0e6c0', speed: 120, gravity: 260, life: 0.55, spread: 2.2, dir: -1.57 }); AoB.Audio.play('equip', { vol: 0.9, delay: 0.1 }); } if (ev.left > 0 && (am <= 3 || ev.left <= 3)) fx.text(headOf(ev.side).x + p.facing * 34, headOf(ev.side).y - 14, `${ev.left} ${ev.cls === 'xbow' ? (ev.left > 1 ? 'virotes' : 'virote') : (ev.left > 1 ? 'flechas' : 'flecha')}`, { color: '#e6d9b8', size: 15, life: 0.8 }); break; }
        case 'swap': if (ev.alt !== undefined || ev.pickup) {
          const f = ev.side === 'p' ? hero : foe; p.equip = Object.assign(lookOf(f, ev.side === 'p'), { ench: f.enchant || null, dry: !!f.dry }); if (mindArm && ev.side === 'p') p.equip.alt = null;
          p.attack('use', {}); const c0 = chestOf(side), w = D.item(f.equip.weapon);
          fx.spark(c0.x + p.facing * 20, c0.y - 10, { n: 10, color: '#e8eef6', speed: 140, gravity: 220, life: 0.45, spread: 2.6, dir: -1.57 });
          if (ev.pickup) { fx.dust(p.anchor('feet', 1).x + p.facing * 18, p.y, 6); AoB.Audio.play('pickup', { vol: 0.8 }); AoB.Audio.play('equip', { vol: 0.9, delay: 0.12 }); }
          else { AoB.Audio.play('bag_rummage', { vol: 0.55 }); AoB.Audio.play('equip', { vol: 0.95, delay: 0.1 }); }
          const nm = ev.pickup ? 'Pegou a arma' : w ? (D.weaponClasses[w.cls] || {}).name || w.name : 'Punhos';
          fx.text(headOf(side).x, headOf(side).y - 10, nm + (ev.max && ev.ammo != null ? ` ${ev.ammo}/${ev.max}` : ''), { color: '#e8eef6', size: 20 });
          if (side === 'p' && AoB.Tips) AoB.Tips.done('combat_swap');
          wait = 0.5; break;
        } // sem alt/pickup: a troca de fase de chefe (abaixo), que já existia
        // falls through
        case 'swap_phase': { const f = ev.side === 'p' ? hero : foe, ench = p.equip.ench; p.equip = Object.assign(lookOf(f, ev.side === 'p'), { ench });
          p.attack('use', {}); const c0 = chestOf(side); fx.spark(c0.x + p.facing * 26, c0.y, { n: 16, color: '#e8eef6', speed: 160, gravity: 220, life: 0.5, spread: 3.2, dir: -1.57 }); fx.glow(c0.x + p.facing * 26, c0.y, { r: 60, life: 0.4, color: '230,236,246' });
          AoB.Audio.play('equip', { vol: 1 }); AoB.Audio.play('swing_light', { vol: 0.5, rate: 0.85 }); wait = 0.55; break; }
        case 'phase': { setTelegraph(false); UI.banner(ev.banner, ev.sub, { kind: 'crimson', ms: 2400, sound: 'drum_deep' }); fx.flash('#ff3a2a', 0.2, 260); AoB.Engine.shake(0.6); AoB.Engine.punchZoom(1); arena.roar(1); AoB.Audio.play('gasp', { vol: 0.8 }); wait = 1.1; break; }
        case 'lowhp': { AoB.Audio.play('heartbeat', { vol: 0.9 }); UI.caption('Vida baixa'); break; }
        case 'end': finish(ev); break;
        default: break;
      }
    }
    const idle = () => pu.p.state !== 'swing' && pu.e.state !== 'swing' && !(pu.p.state === 'walk' && Math.abs(pu.p.tx - pu.p.x) > 3) && !(pu.e.state === 'walk' && Math.abs(pu.e.tx - pu.e.x) > 3);

    // encantamentos: cada um com cor, som e partícula próprios (a explosão da Brasa, o estalo da Geada, o arco do raio...)
    const ENCH_SND = { fogo: ['fire_hit', 1], gelo: ['ice', 1.1], raio: ['thunder', 2.2], veneno: ['debuff', 0.8], sangue: ['bleed', 1], sagrado: ['heal', 1.3], profano: ['debuff', 0.6] };
    // verbos das linhagens (src/game/lineage.js): cada um com cor, forma e som próprios (sons reaproveitados, ver AUDIO.md)
    const LIN_FX = {
      dispel(ev) {            // Castigo apaga as proteções: anel dourado que se fecha sobre o alvo e o vidro da barreira quebrando
        const c = chestOf(ev.dst); fx.ring(c.x, c.y, { r0: 90, r1: 10, color: '#f2c94c', life: 0.35, width: 4 }); fx.spark(c.x, c.y, { n: 16, color: '#fff1b0', spread: 6.28, speed: 260 });
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 26, 'Dissipado', { color: '#f2c94c', size: 22 }); AoB.Audio.play('barrier', { vol: 0.8, rate: 0.7 }); wait = Math.max(wait, 0.3);
      },
      martir(ev) {            // Mártir: a luz segura a vida em 1 — clarão branco, batida grave e o herói de pé
        const c = chestOf(ev.side); fx.flash('#fff6d8', 0.35, 220); fx.glow(c.x, c.y, { r: 150, life: 0.6, color: '255,236,170' }); fx.ring(c.x, c.y, { r1: 120, color: '#fff1b0', life: 0.5, width: 5 });
        fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, 'Mártir!', { color: '#fff1b0', size: 30 }); AoB.Audio.play('drum_deep', { vol: 0.7 }); AoB.Audio.play('heal', { vol: 0.9, rate: 1.35, delay: 0.08 });
        AoB.Engine.hitstop(90); puppetOf(ev.side).setState('guard'); wait = Math.max(wait, 0.6);
      },
      semente(ev) {           // a Semente Voraz brota: galhos verdes rasgam do peito do alvo e a vida volta para quem plantou
        const c = chestOf(ev.dst); for (let i = 0; i < 5; i++) { const an = -1.57 + (i - 2) * 0.5; fx.slash(c.x, c.y, c.x + Math.cos(an) * 90, c.y + Math.sin(an) * 90, { color: '#6dbb5a', life: 0.4, width: 7, bend: 0.3 }); }
        fx.spark(c.x, c.y, { n: 18, color: '#9be07a', spread: 6.28, speed: 260 }); fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 30, 'Brotou!', { color: '#9be07a', size: 26 });
        AoB.Audio.play('trap_trigger', { vol: 0.6, rate: 1.25 }); AoB.Audio.play('heal', { vol: 0.5, rate: 0.8, delay: 0.15 }); AoB.Engine.shake(0.2); wait = Math.max(wait, 0.35);
      },
      raizes(ev) {            // Coração da Floresta: a cura vira raízes que sobem do chão sob o oponente
        const c = chestOf(ev.dst), x = c.x; for (const dx of [-30, 0, 30]) fx.slash(x + dx, L.gy + 6, x + dx * 0.4, c.y + 10, { color: '#7a5a34', life: 0.35, width: 8, bend: 0.25 });
        fx.dust(x, L.gy, 8); AoB.Audio.play('trap_trigger', { vol: 0.45, rate: 0.8 }); wait = Math.max(wait, 0.2);
      },
      musgo(ev) {             // Pele de Musgo tira um estado ruim: brilho verde e folhinhas subindo
        const c = chestOf(ev.side); fx.glow(c.x, c.y, { r: 100, life: 0.45, color: '109,187,90' }); fx.spark(c.x, c.y + 30, { n: 12, color: '#9be07a', dir: -1.57, spread: 1.2, speed: 160, gravity: -60 });
        fx.text(headOf(ev.side).x, headOf(ev.side).y - 26, 'Musgo', { color: '#9be07a', size: 20 }); AoB.Audio.play('heal', { vol: 0.45, rate: 1.25 });
      },
      emboscada(ev) {         // sair das sombras: fumaça violeta de onde o golpe veio
        const c = chestOf(ev.side); for (let i = 0; i < 3; i++) fx.dust(c.x + (i - 1) * 20, c.y + 20 - i * 20, 9, 'rgba(120,80,190,.6)');
        fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, 'Emboscada!', { color: '#c7a6ff', size: 26 }); AoB.Audio.play('dodge', { vol: 0.7, rate: 0.6 });
      },
      roubo(ev) {             // Roubar Sombra: um fio violeta puxa a proteção do alvo para quem golpeou
        const a = chestOf(ev.dst), b = chestOf(ev.side), st = D.statuses[ev.what]; fx.slash(a.x, a.y, b.x, b.y, { color: '#b77aff', life: 0.45, width: 6, bend: 0.4 });
        fx.spark(b.x, b.y, { n: 12, color: '#c7a6ff', spread: 6.28, speed: 180 }); fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, 'Roubou ' + (st ? st.name : ''), { color: '#c7a6ff', size: 22 });
        AoB.Audio.play('debuff', { vol: 0.7, rate: 1.3 }); wait = Math.max(wait, 0.3);
      },
      bencao(ev) {            // Bênção da Floresta no começo da luta: folhas douradas sobem do lutador abençoado
        const c = chestOf(ev.side); fx.glow(c.x, c.y, { r: 120, life: 0.6, color: '200,230,120' }); fx.spark(c.x, L.gy, { n: 18, color: '#d8f08a', dir: -1.57, spread: 0.9, speed: 220, gravity: -40 });
        fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, 'Bênção da Floresta', { color: '#d8f08a', size: 22 }); AoB.Audio.play('heal', { vol: 0.6 });
      },
      // ---- Morto-Vivo (src/game/sublineages.js) ----
      gemido(ev) {            // Gemido: um bafo verde-pálido sai de quem geme e arrasta o vivo até colar (não é o redemoinho violeta do Poço)
        const c = chestOf(ev.dst), me = headOf(ev.side); fx.ring(me.x, me.y, { r0: 14, r1: 110, color: '#b4c6a2', life: 0.5, width: 3 }); fx.ring(me.x, me.y, { r0: 10, r1: 70, color: '#7f9a6a', life: 0.4, width: 2 });
        fx.slash(c.x, c.y, me.x, me.y + 30, { color: '#9fbf86', life: 0.4, width: 5, bend: -0.2 }); fx.dust(c.x, c.y + 30, 8, 'rgba(150,180,130,.45)');
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 30, 'Puxado!', { color: '#c8dcb4', size: 24 });
        AoB.Audio.play('gasp', { vol: 0.7, rate: 0.45 }); AoB.Audio.play('drum_deep', { vol: 0.6, rate: 0.7, delay: 0.12 }); AoB.Engine.shake(0.2); wait = Math.max(wait, 0.3);
      },
      estouro(ev) {           // Estouro: as camadas de Praga arrebentam juntas — anel verde, respingos que caem e o número de camadas
        const c = chestOf(ev.dst), n = Math.max(1, ev.n || 1); fx.glow(c.x, c.y, { r: 110 + n * 20, life: 0.45, color: '150,200,90' });
        fx.ring(c.x, c.y, { r0: 10, r1: 70 + n * 25, color: '#a8d06a', life: 0.4, width: 5 }); fx.spark(c.x, c.y, { n: 12 + n * 8, color: '#b8e07a', spread: 6.28, speed: 260 + n * 40, gravity: 600 });
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 40, n > 1 ? `Estouro ×${n}` : 'Estouro', { color: '#c8ec8a', size: 22 + n * 2 });
        AoB.Audio.play('hit_blunt', { vol: 0.8, rate: 0.7 }); AoB.Audio.play('debuff', { vol: 0.6, rate: 0.6, delay: 0.05 }); AoB.Engine.shake(0.2 + n * 0.08); AoB.Engine.hitstop(40 + n * 15); wait = Math.max(wait, 0.35);
      },
      // ---- feitiços do Mercado Arcano ----
      gravidade(ev) {         // Poço de Gravidade: um redemoinho escuro abre no alvo e anéis se fecham em direção a quem conjurou
        const c = chestOf(ev.dst), me = chestOf(ev.side); fx.ring(c.x, c.y, { r0: 120, r1: 8, color: '#7a5ac8', life: 0.45, width: 5 }); fx.ring(c.x, c.y, { r0: 80, r1: 4, color: '#3e2a6e', life: 0.35, width: 3 });
        fx.slash(c.x, c.y, me.x, me.y, { color: '#8a6ad8', life: 0.35, width: 5, bend: 0.15 }); fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 30, 'Puxado!', { color: '#b9a2ff', size: 24 });
        AoB.Audio.play('drum_deep', { vol: 0.8, rate: 0.8 }); AoB.Audio.play('debuff', { vol: 0.5, rate: 0.7, delay: 0.1 }); AoB.Engine.shake(0.25); wait = Math.max(wait, 0.25);
      },
      tempestade(ev) {        // Tempestade Arcana: um raio por estado consumido cai no alvo, cada um com o seu estalo
        const c = chestOf(ev.dst), n = Math.max(1, ev.n || 1), top = c.y - 420;
        for (let i = 0; i < n; i++) { const x = c.x + (i - (n - 1) / 2) * 26; fx.slash(x + 30, top, x, c.y + 20, { color: '#bcd6ff', life: 0.35 + i * 0.06, width: 8, bend: 0.35 }); }
        fx.glow(c.x, c.y - 40, { r: 160, life: 0.5, color: '150,190,255' }); fx.spark(c.x, c.y, { n: 12 + n * 8, color: '#dce8ff', spread: 6.28, speed: 320 });
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 40, n > 1 ? `${n} estados consumidos` : 'Estado consumido', { color: '#bcd6ff', size: 22 });
        fx.flash('#cfe0ff', 0.18, 140); AoB.Audio.play('thunder', { vol: 0.6 + n * 0.1, rate: 1.1 }); AoB.Engine.shake(0.2 + n * 0.08); wait = Math.max(wait, 0.35);
      },
      ancora(ev) {            // Âncora do Tempo: anéis dourados giram para dentro e a vida volta ao ponto marcado
        const c = chestOf(ev.side); fx.ring(c.x, c.y, { r0: 30, r1: 130, color: '#f0d28c', life: 0.5, width: 4 }); fx.ring(c.x, c.y, { r0: 130, r1: 20, color: '#fff1c4', life: 0.6, width: 2 });
        fx.text(headOf(ev.side).x, headOf(ev.side).y - 34, ev.n > 0 ? 'O tempo volta' : 'Âncora sem efeito', { color: '#f0d28c', size: 22 });
        AoB.Audio.play('ui_tick', { vol: 0.8, rate: 0.6 }); if (ev.n > 0) AoB.Audio.play('heal', { vol: 0.7, rate: 0.8, delay: 0.12 }); wait = Math.max(wait, 0.4);
      },
      espelho(ev) {           // a imagem leva o golpe: estilhaços azulados onde ela estava, e o lutador de verdade intacto ao lado
        const p = puppetOf(ev.side), c = chestOf(ev.side), x = c.x - p.facing * 36; fx.spark(x, c.y, { n: 22, color: '#cfe8ff', spread: 6.28, speed: 300, gravity: 300 });
        fx.ring(x, c.y, { r1: 70, color: '#9fd0ff', life: 0.3, width: 3 }); fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, ev.left ? 'Imagem!' : 'Última imagem!', { color: '#cfe8ff', size: 24 });
        AoB.Audio.play('block', { vol: 0.7, rate: 1.6 }); AoB.Audio.play('whiff', { vol: 0.5, rate: 1.3 }); AoB.Engine.hitstop(50); wait = Math.max(wait, 0.3);
      },
      anjo(ev) {              // Anjo Guardião: um raio de luz cai do alto sobre o oponente
        const c = chestOf(ev.dst), top = c.y - 460; fx.slash(c.x + 6, top, c.x, c.y + 30, { color: '#fff1b0', life: 0.55, width: 22, bend: 0 }); fx.slash(c.x - 4, top, c.x, c.y + 30, { color: '#f2c94c', life: 0.4, width: 8, bend: 0 });
        fx.glow(c.x, c.y - 60, { r: 170, life: 0.7, color: '255,220,130' }); fx.ring(c.x, c.y + 40, { r1: 110, color: '#fff1b0', life: 0.5, width: 4 }); fx.spark(c.x, c.y + 30, { n: 22, color: '#fff1b0', dir: -1.57, speed: 320 });
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y - 40, 'Anjo!', { color: '#fff1b0', size: 26 }); AoB.Engine.shake(0.25); AoB.Audio.play('cast', { vol: 0.7, rate: 1.4 }); AoB.Audio.play('heal', { vol: 0.5, rate: 1.7, delay: 0.05 });
        wait = Math.max(wait, 0.35);
      },
    };
    // regras das peças novas (luvas, calças, botas, anéis): cada uma com uma palavra curta e um gesto no corpo de quem a usa.
    // Sons: reaproveitados do banco atual (aparo = bloqueio agudo, salto = esquiva, eco = feitiço agudo); gravações próprias na tarefa de sons.
    const say = (side, txt, col, dy = 26) => fx.text(headOf(side).x, headOf(side).y - dy, txt, { color: col, size: 20 });
    Object.assign(LIN_FX, {
      aparo(ev) {            // braçadeiras: a lâmina do rival escorrega; quem atacou fica exposto
        const d = puppetOf(ev.side), c = chestOf(ev.side), x = c.x + d.facing * 30; d.setState('guard');
        fx.spark(x, c.y - 10, { n: 16, color: '#fff1c4', dir: d.facing > 0 ? -0.6 : Math.PI + 0.6, spread: 1.4, speed: 340 }); fx.slash(x - d.facing * 10, c.y - 40, x + d.facing * 26, c.y + 18, { width: 6, life: 0.16 });
        say(ev.side, 'Aparou!', '#ffe08a', 8); AoB.Audio.play('block', { vol: 0.9, rate: 1.3 }); AoB.Audio.play('hit_blade', { vol: 0.4, rate: 1.5 }); AoB.Engine.hitstop(40); wait = Math.max(wait, 0.32);
      },
      hop(ev) { const p = puppetOf(ev.side); fx.dust(p.anchor('feet', 1).x, p.y, 6); say(ev.side, 'Bate e sai', '#bfe4ff'); AoB.Audio.play('dodge', { vol: 0.6, rate: 1.2 }); },
      ancorado(ev) { const p = puppetOf(ev.side); fx.ring(p.anchor('feet', 1).x, p.y - 4, { r0: 60, r1: 20, color: '#c3cbd5', life: 0.3, width: 4 }); fx.dust(p.anchor('feet', 1).x, p.y, 8); say(ev.side, 'Ancorado', '#c3cbd5'); AoB.Audio.play('guard', { vol: 0.7, rate: 0.7 }); wait = Math.max(wait, 0.3); },
      chao_firme(ev) { const p = puppetOf(ev.side); fx.dust(p.anchor('feet', 1).x, p.y, 6); say(ev.side, 'Chão firme', '#c3cbd5'); AoB.Audio.play('step_dirt', { vol: 0.8, rate: 0.7 }); },
      brecha(ev) {           // manoplas: o rival abriu a guarda para carregar; o soco entra no meio do gesto
        const c = chestOf(ev.dst);
        fx.ring(c.x, c.y - 6, { r0: 18, r1: 64, color: '#ffb35c', life: 0.26, width: 5 }); fx.spark(c.x, c.y - 8, { n: 12, color: '#ffd38a', spread: Math.PI * 2, speed: 260 });
        say(ev.side, 'Na brecha!', '#ffb35c'); AoB.Audio.play('hit_blunt', { vol: 0.55, rate: 1.15 }); AoB.Engine.hitstop(50);
      },
      impulso(ev) { const p = puppetOf(ev.side); fx.dust(p.anchor('feet', 1).x - p.facing * 30, p.y, 8); say(ev.side, 'Impulso!', '#ffd38a'); AoB.Audio.play('whiff', { vol: 0.7, rate: 0.8 }); },
      falange(ev) { const p = puppetOf(ev.side), c = chestOf(ev.side); fx.ring(c.x + p.facing * 26, c.y, { r1: 52, color: '#c3cbd5', life: 0.32, width: 4 }); say(ev.side, 'Falange', '#c3cbd5'); AoB.Audio.play('guard', { vol: 0.7, rate: 0.85 }); },
      eco(ev) { const c = chestOf(ev.side); fx.ring(c.x, c.y, { r0: 20, r1: 110, color: '#9fd0ff', life: 0.4, width: 3 }); fx.ring(c.x, c.y, { r0: 10, r1: 70, color: '#cfe8ff', life: 0.3, width: 2 }); say(ev.side, 'Eco: sem custo', '#9fd0ff'); AoB.Audio.play('cast', { vol: 0.5, rate: 1.5 }); },
      juramento(ev) {        // feitiços somam juramento; o próximo golpe de arma o cumpre
        const c = chestOf(ev.side);
        if (ev.n > 0) { fx.glow(c.x, c.y, { r: 60 + ev.n * 14, life: 0.35, color: '240,200,110' }); say(ev.side, `Juramento ${ev.n}`, '#f2c94c'); }
        else { fx.ring(c.x, c.y, { r0: 10, r1: 100, color: '#f2c94c', life: 0.35, width: 4 }); say(ev.side, 'Juramento cumprido', '#f2c94c'); AoB.Audio.play('barrier', { vol: 0.5, rate: 1.2 }); }
      },
    });
    // runas (src/game/runes.js): cada uma com cor, forma e som próprios. Anãs em âmbar e cinza-ferro, élficas em verde-folha.
    const RU_STATUS_COL = { bleed: '#e8594e', burn: '#ff9a3a', poison: '#8be070' };
    Object.assign(LIN_FX, {
      ru_cerco(ev) {         // a guarda cansa o braço de quem bateu: anel cinza no atacante e o número de Cansaço
        const c = chestOf(ev.dst); fx.ring(c.x, c.y, { r0: 70, r1: 24, color: '#b9c2cf', life: 0.3, width: 4 }); fx.dust(c.x, c.y + 10, 5, 'rgba(185,194,207,.5)');
        say(ev.dst, `Cansaço ${ev.n}`, '#b9c2cf'); AoB.Audio.play('debuff', { vol: 0.5, rate: 0.8 });
      },
      ru_crisol(ev) {        // o mal volta por onde veio: um risco na cor do estado, do dono da runa até quem causou
        const a = chestOf(ev.side), b2 = chestOf(ev.dst), col = RU_STATUS_COL[ev.what] || '#ff9a3c';
        fx.ring(a.x, a.y, { r0: 20, r1: 70, color: '#ff9a3c', life: 0.3, width: 3 }); fx.slash(a.x, a.y - 10, b2.x, b2.y - 10, { color: col, life: 0.3, width: 5, bend: 0.25 });
        fx.spark(b2.x, b2.y, { n: 12, color: col, spread: 6.28, speed: 220 }); say(ev.side, 'Crisol: devolvido', '#ffb35c');
        AoB.Audio.play('fire_hit', { vol: 0.5, rate: 1.3 }); AoB.Audio.play('debuff', { vol: 0.4, rate: 1.1, delay: 0.08 }); wait = Math.max(wait, 0.3);
      },
      ru_mente(ev) {         // a mana apara: anel azul no peito e a mana gasta no lugar da vida
        const c = chestOf(ev.side); fx.ring(c.x, c.y, { r0: 30, r1: 74, color: '#7fb8ff', life: 0.28, width: 4 });
        fx.text(headOf(ev.side).x + 30, headOf(ev.side).y + 6, `−${ev.n} mana`, { color: '#7fb8ff', size: 18 }); AoB.Audio.play('barrier', { vol: 0.45, rate: 1.4 });
      },
      ru_fardo(ev) {         // o golpe pesado fica para depois: anel âmbar que se fecha e o tamanho da dívida
        const c = chestOf(ev.side); fx.ring(c.x, c.y, { r0: 80, r1: 16, color: '#d9b38c', life: 0.4, width: 4 });
        say(ev.side, `Fardo ${ev.n}`, '#d9b38c', 52); AoB.Audio.play('drum_deep', { vol: 0.45, rate: 1.2 });
      },
      fardo_guarda(ev) { const c = chestOf(ev.side); fx.ring(c.x + puppetOf(ev.side).facing * 24, c.y, { r1: 46, color: '#d9b38c', life: 0.26 }); say(ev.side, 'Fardo pela metade', '#d9b38c', 52); AoB.Audio.play('guard', { vol: 0.6, rate: 0.9 }); },
      ru_canto(ev) {         // a arma canta (primeiro golpe) e o canto corta de novo no turno seguinte, de qualquer distância
        if (ev.arm) { const p = puppetOf(ev.side), c = chestOf(ev.side); fx.glow(c.x + p.facing * 40, c.y - 10, { r: 50, life: 0.4, color: '127,224,160' }); say(ev.side, 'A arma canta', '#7fe0a0'); AoB.Audio.play('whiff', { vol: 0.4, rate: 1.6 }); return; }
        const c = chestOf(ev.dst); fx.slash(c.x - 50, c.y - 40, c.x + 50, c.y + 30, { color: '#bff5d6', life: 0.28, width: 5, bend: 0.2 }); fx.slash(c.x + 40, c.y - 46, c.x - 36, c.y + 20, { color: '#7fe0a0', life: 0.24, width: 3 });
        say(ev.side, 'Canto!', '#7fe0a0'); AoB.Audio.play('hit_blade', { vol: 0.55, rate: 1.45 }); AoB.Audio.play('whiff', { vol: 0.35, rate: 1.7 }); wait = Math.max(wait, 0.25);
      },
      ru_olho(ev) {          // distância exata: a mira se fecha na cabeça do alvo antes do impacto
        const h = headOf(ev.dst); fx.ring(h.x, h.y + 10, { r0: 56, r1: 8, color: '#7fe0a0', life: 0.3, width: 3 }); say(ev.side, 'Olho fino', '#7fe0a0'); AoB.Audio.play('arrow_whizz', { vol: 0.5, rate: 1.35 });
      },
      ru_orvalho(ev) {       // intocado: gotas caem sobre o dono e a vida volta (o número verde vem do evento de cura)
        const c = chestOf(ev.side); fx.spark(c.x, c.y - 80, { n: 10, color: '#bff5d6', dir: 1.57, spread: 0.9, speed: 70, gravity: 260 }); fx.glow(c.x, c.y, { r: 70, life: 0.35, color: '127,224,160' });
        say(ev.side, 'Orvalho', '#7fe0a0', 50); AoB.Audio.play('heal', { vol: 0.35, rate: 1.45 });
      },
      ru_espinheiro(ev) {    // quem avançou pisou em espinhos: galhos verdes rasgam do chão sob os pés dele
        const p = puppetOf(ev.dst), x = p.anchor('feet', 1).x; for (const dx of [-26, 0, 26]) fx.slash(x + dx, L.gy + 6, x + dx * 0.5, L.gy - 56, { color: '#5f8a3a', life: 0.3, width: 6, bend: 0.3 });
        fx.dust(x, L.gy, 7, 'rgba(95,138,58,.5)'); say(ev.dst, 'Espinhos', '#9be07a', 52); AoB.Audio.play('trap_trigger', { vol: 0.55, rate: 1.25 }); wait = Math.max(wait, 0.25);
      },
    });
    // inteligência do rival (src/game/mind.js)
    Object.assign(LIN_FX, {
      revide(ev) {           // o golpe que ele segurou volta: o aço raspa no escudo dele e o corte sai mais largo
        const c = chestOf(ev.side), t = chestOf(ev.dst), f = puppetOf(ev.side).facing; fx.ring(c.x + f * 26, c.y, { r0: 10, r1: 58, color: '#ffd36b', life: 0.24, width: 4 });
        fx.slash(t.x - f * 74, t.y - 46, t.x + f * 40, t.y + 34, { color: '#ffd36b', life: 0.28, width: 8, bend: 0.35 }); say(ev.side, 'Revide!', '#ffd36b'); AoB.Audio.play('clash', { vol: 0.55, rate: 1.2 }); wait = Math.max(wait, 0.2);
      },
      decorou(ev) {          // leu o golpe repetido: o olhar fecha em cima de quem bateu
        const h = headOf(ev.side), c = chestOf(ev.side === 'e' ? 'p' : 'e'), sk = D.skills[ev.skill]; fx.ring(c.x, c.y, { r0: 84, r1: 20, color: '#8fd0ff', life: 0.36, width: 3 }); fx.glow(h.x, h.y + 6, { r: 34, life: 0.4, color: '143,208,255' });
        say(ev.side, sk ? `Já conheço ${sk.name}!` : 'Já conheço esse golpe!', '#bfe4ff', 34); AoB.Audio.play('mirror_chime', { vol: 0.35, rate: 0.8 }); wait = Math.max(wait, 0.45);
      },
    });
    // encontros da viagem (src/game/encounters.js)
    const OMEN_COL = { costa: ['#8fd0ff', '143,208,255'], campos: ['#f2d36b', '242,211,107'], ermo: ['#ff8a5a', '255,138,90'], bosque: ['#9be07a', '155,224,122'], serra: ['#e0a860', '224,168,96'] };
    Object.assign(LIN_FX, {
      aliado(ev) {           // quem você curou na estrada entra de lado: um corte que vem de trás do herói e o nome dele por cima
        const c = chestOf(ev.dst), me = chestOf(ev.side), dir = ev.side === 'p' ? 1 : -1;
        fx.slash(c.x - dir * 70, c.y - 50, c.x + dir * 30, c.y + 30, { color: '#ffe9b0', life: 0.24, width: 7, bend: 0.4 }); fx.dust(me.x - dir * 60, L.gy, 5, 'rgba(200,180,140,.45)');
        say(ev.side, (ev.name || 'Aliado') + ' ataca!', '#ffd9a0', 64); AoB.Audio.play('swing_light', { vol: 0.5, rate: 1.1 }); wait = Math.max(wait, 0.22);
      },
      emboscada(ev) {        // pego de surpresa: o rival ainda vira quando o golpe chega
        const c = chestOf(ev.dst); fx.flash('#fff1c0', 0.12, 110); fx.ring(c.x, c.y, { r1: 70, color: '#ffd36b', life: 0.3, width: 3 });
        say(ev.dst, 'Surpreso!', '#ffd36b', 56); AoB.Audio.play('telegraph', { vol: 0.5, rate: 1.2 }); puppetOf(ev.dst).setState('stun'); wait = Math.max(wait, 0.45);
      },
      // relíquias das jornadas (src/game/journey.js): cada uma com a sua cor e o seu som (reusados: ver AUDIO.md)
      gole(ev) {             // Garrafa do Contrabandista: o gole foi rápido — anel verde-mar e o lutador já de pé para agir de novo
        const b = chestOf(ev.side); fx.ring(b.x, b.y, { r0: 20, r1: 80, color: '#6fd6c0', life: 0.3, width: 3 }); fx.spark(b.x, b.y, { n: 10, color: '#9ff0dc', spread: 6.28, speed: 160 });
        say(ev.side, 'Gole rápido: age de novo', '#6fd6c0'); AoB.Audio.play('whiff', { vol: 0.5, rate: 1.3 }); wait = Math.max(wait, 0.3);
      },
      chifre(ev) {           // Chifre de Guerra: o toque grave do chifre e a poeira do passo que já vira golpe
        const p = puppetOf(ev.side); fx.dust(p.anchor('feet', 1).x - p.facing * 30, p.y, 12); say(ev.side, 'Chifre de guerra!', '#ff9a5c');
        AoB.Audio.play('drum_deep', { vol: 0.6, rate: 1.1 }); AoB.Engine.shake(0.25);
      },
      raiz(ev) {             // Semente da Raiz-Mãe: raízes finas sobem do chão sob o pé (mais a cada turno parado)
        const p = puppetOf(ev.side), x = p.anchor('feet', 1).x; for (let i = 0; i < ev.n + 1; i++) fx.spark(x + (i - ev.n / 2) * 16, p.y, { n: 4, color: '#8bd06a', spread: 0.8, speed: 120, gravity: -60 });
        if (ev.n >= 3) say(ev.side, 'Raiz funda', '#8bd06a'); AoB.Audio.play('step_grass', { vol: 0.5, rate: 0.8 });
      },
      lasca(ev) {            // Picareta do Capataz: o golpe desmonta a carga do rival — lascas de metal saltam do peito dele
        // ("Interrompido!" em cima da cabeça dele vem do charge_broken logo depois; aqui só o nome da peça, do lado de quem bateu)
        const c = chestOf(ev.dst); fx.spark(c.x, c.y - 6, { n: 12, color: '#c9ced6', spread: 1.8, speed: 300, gravity: 520 });
        say(ev.side, 'Desmonte!', '#c9ced6'); AoB.Audio.play('block', { vol: 0.45, rate: 1.25 }); AoB.Audio.play('rubble', { vol: 0.25, delay: 0.06, rate: 1.4 });
      },
      cave(ev) {             // a regra do covil pega os dois ao mesmo tempo: o nome dela em cima de cada um, na cor da pedra do lugar
        const RL = D.caveRules[ev.rule], C2 = D.caves[P.foe.biome], col = C2 ? C2.tone.accent : '#c8d8ff'; if (!RL) return;
        for (const sd of ['p', 'e']) { const c = chestOf(sd); fx.ring(c.x, c.y, { r1: 80, color: col, life: 0.4, width: 3 }); }
        say('p', RL.name, col, 60); AoB.Audio.play('debuff', { vol: 0.45, rate: 0.85 }); wait = Math.max(wait, 0.45);
      },
      omen(ev) {             // a bênção do altar acende no herói, na cor da terra que a deu
        const O = D.omens && D.omens[ev.omen], col = OMEN_COL[ev.omen] || OMEN_COL.campos, c = chestOf(ev.side);
        fx.glow(c.x, c.y, { r: 120, life: 0.55, color: col[1] }); fx.spark(c.x, c.y + 40, { n: 14, color: col[0], dir: -1.57, spread: 1.2, speed: 160, gravity: -60 });
        say(ev.side, O ? O.name : 'Presságio', col[0], 60); AoB.Audio.play('buff', { vol: 0.6 }); wait = Math.max(wait, 0.35);
      },
    });
    const FIX_COL = { sangue: '#e8594e', veneno: '#8be070', fogo: '#ff9a3a', gelo: '#9fd8ff', raio: '#ffe46a', sagrado: '#ffe9a8', profano: '#b78cff', praga: '#a8d06a' };
    /** A Maré da Almirante: uma crista d'água corre a pista inteira, do lado dela para o seu. */
    let waveAt = -9;
    function waveEvent() {
      waveAt = time;
      AoB.Audio.play('swing_heavy', { vol: 0.9, rate: 0.55 }); AoB.Audio.play('amb_sea', { vol: 0.8 }); AoB.Engine.shake(0.4);
      for (let i = 9; i >= 0; i--) { const x = cellX(i); g.setTimeout(() => { if (AoB.Engine.sceneId !== 'combat') return; fx.spark(x, L.gy - 8, { n: 10, color: '#cfeaff', dir: -1.9, spread: 1.4, speed: 240, gravity: 620 }); fx.dust(x, L.gy + 8, 5, 'rgba(150,200,230,.6)'); }, (9 - i) * 28); }
      wait = Math.max(wait, 0.45);
    }
    // a crista: uma parede d'água chapada que atravessa a pista em meio segundo, com a espuma na frente
    function drawWave(c) {
      const k = (time - waveAt) / 0.55; if (k < 0 || k >= 1) return;
      const s = L.sc, x = cellX(9) + L.cell - (cellX(9) - cellX(0) + L.cell * 2) * k, y = L.gy + 16, tall = 120 * s * Math.min(1, (1 - k) * 2.2, k * 6 + 0.25);
      c.globalAlpha = 0.72; c.fillStyle = '#4f96cf'; c.beginPath(); c.moveTo(x - 30 * s, y); c.quadraticCurveTo(x - 8 * s, y - tall * 1.15, x + 46 * s, y - tall); c.quadraticCurveTo(x + 20 * s, y - tall * 0.7, x + 70 * s, y - tall * 0.5); c.quadraticCurveTo(x + 130 * s, y - tall * 0.2, x + 210 * s, y); c.closePath(); c.fill();
      c.globalAlpha = 0.95; c.strokeStyle = '#e8f6ff'; c.lineWidth = Math.max(2, 5 * s); c.beginPath(); c.moveTo(x - 30 * s, y); c.quadraticCurveTo(x - 8 * s, y - tall * 1.15, x + 46 * s, y - tall); c.quadraticCurveTo(x + 58 * s, y - tall * 0.84, x + 36 * s, y - tall * 0.78); c.stroke(); c.globalAlpha = 1;
    }
    /** Marcas no chão: o barril que o Capitão rola e o teto que racha (B.marks, desenhadas em drawMarks). */
    function markEvent(ev) {
      const x = cellX(ev.cell), barrel = ev.kind === 'barril';
      if (ev.what === 'set') { AoB.Audio.play(barrel ? 'trap_set' : 'rubble', { vol: barrel ? 0.9 : 0.5, rate: barrel ? 0.7 : 1.5 }); fx.dust(x, L.gy + 8, 8); wait = Math.max(wait, 0.3); return; }
      AoB.Audio.play(barrel ? 'fire_hit' : 'rubble', { vol: 1 }); if (barrel) AoB.Audio.play('slam', { vol: 0.8 }); AoB.Engine.shake(barrel ? 0.55 : 0.45);
      if (barrel) { fx.flash('#ff9a3a', 0.22, 180); fx.glow(x, L.gy - 30 * L.sc, { r: 150 * L.sc, life: 0.45, a: 0.8, color: '255,150,60' }); fx.spark(x, L.gy - 20, { n: 34, color: '#ffb03a', spread: 6.28, speed: 420, gravity: 500 }); fx.dust(x, L.gy + 8, 22, 'rgba(60,50,45,.7)'); }
      else { fx.spark(x, L.gy - 120 * L.sc, { n: 16, color: '#9a8f80', dir: 1.57, spread: 0.7, speed: 420, gravity: 700 }); fx.dust(x, L.gy + 8, 24, 'rgba(150,138,120,.75)'); }
      wait = Math.max(wait, 0.4);
    }
    // as marcas ficam no chão até estourarem: casa listrada de aviso e o objeto em cima (sem gradiente: só traço chapado)
    function drawMarks(c) {
      for (const m of B.marks) {
        const x = cellX(m.cell), y = L.gy + 8, s = L.sc * 10, barrel = m.kind === 'barril', blink = 0.5 + 0.5 * Math.sin(time * 7);
        for (let k = barrel ? -1 : 0; k <= (barrel ? 1 : 0); k++) {      // o barril pega as casas vizinhas também
          const cx = m.cell + k; if (cx < 0 || cx > 9) continue;
          const bx = L.x0 + cx * L.cell + 3, bh = Math.max(10, h * 0.034);
          c.globalAlpha = (k ? 0.3 : 0.55) + 0.25 * blink; c.fillStyle = '#e2371f'; c.fillRect(bx, L.gy + 4, L.cell - 6, bh); c.strokeStyle = '#ffd9a0'; c.lineWidth = 2; c.strokeRect(bx, L.gy + 4, L.cell - 6, bh); c.globalAlpha = 1;
        }
        c.strokeStyle = '#14100d'; c.lineWidth = 2;
        if (barrel) {
          c.fillStyle = '#7a4a24'; c.beginPath(); c.moveTo(x - s * 1.1, y); c.quadraticCurveTo(x - s * 1.5, y - s * 1.6, x - s * 1.1, y - s * 3.2); c.lineTo(x + s * 1.1, y - s * 3.2); c.quadraticCurveTo(x + s * 1.5, y - s * 1.6, x + s * 1.1, y); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#4a4a52'; c.fillRect(x - s * 1.28, y - s * 2.5, s * 2.56, s * 0.34); c.fillRect(x - s * 1.28, y - s * 1.0, s * 2.56, s * 0.34);
          c.strokeStyle = '#2a2018'; c.beginPath(); c.moveTo(x, y - s * 3.2); c.quadraticCurveTo(x + s * 0.7, y - s * 4.2, x + s * 1.2, y - s * 3.9); c.stroke();
          c.fillStyle = blink > 0.5 ? '#ffe9a0' : '#ff7a2a'; c.beginPath(); c.arc(x + s * 1.2, y - s * 3.9, s * (0.3 + 0.2 * blink), 0, 6.283); c.fill();
        } else {      // pedras soltas já caindo do teto rachado
          c.fillStyle = '#8a7f70';
          for (let k = 0; k < 5; k++) { const fall = (time * 0.9 + k * 0.29) % 1, px = x + (k - 2) * s * 1.3, py = y - s * 28 + fall * s * 18, r = s * (0.85 + 0.2 * (k % 3)); c.globalAlpha = 1 - fall * 0.6; c.beginPath(); c.moveTo(px - r, py); c.lineTo(px - r * 0.2, py - r); c.lineTo(px + r, py - r * 0.3); c.lineTo(px + r * 0.5, py + r * 0.8); c.closePath(); c.fill(); c.stroke(); }
          c.globalAlpha = 1; c.beginPath(); c.moveTo(x - s * 2, y + 2); c.lineTo(x - s * 0.8, y - s * 0.3); c.lineTo(x, y + 3); c.lineTo(x + s * 1.1, y - s * 0.2); c.lineTo(x + s * 2, y + 3); c.stroke();
        }
      }
    }
    function enchEvent(ev) {
      if (ev.id === 'nevoa') {        // vampiro vira névoa: fumaça cinza-arroxeada subindo do corpo e o som de esquiva, mais grave
        const c0 = chestOf(ev.side); for (let i = 0; i < 3; i++) fx.dust(c0.x + (i - 1) * 22, c0.y + 30 - i * 26, 10, 'rgba(170,150,190,.55)');
        fx.ring(c0.x, c0.y, { r1: 80, color: '#b9a6d6', life: 0.45, width: 3 }); AoB.Audio.play('dodge', { vol: 0.8, rate: 0.6 }); AoB.Audio.play('gasp', { vol: 0.4, rate: 0.7 });
        puppetOf(ev.side).setState('dodge'); wait = Math.max(wait, 0.45); return;
      }
      // Máscara do Espelho: anel de vidro em volta de quem devolve e o nome da técnica que voltou
      if (ev.id === 'mascara_espelho') { const c0 = chestOf(ev.side), sk = D.skills[ev.skill]; fx.ring(c0.x, c0.y, { r1: 96, color: '#cfe8ff', life: 0.4, width: 4 }); fx.glow(c0.x, c0.y, { r: 110, life: 0.35, color: '200,230,255' });
        fx.spark(c0.x, c0.y, { n: 14, color: '#eaf6ff', spread: 6.28, speed: 240 }); AoB.Audio.play('mirror_chime', { vol: 0.8 }); if (sk) fx.text(headOf(ev.side).x, headOf(ev.side).y - 30, sk.name, { color: '#cfe8ff', size: 18 }); wait = Math.max(wait, 0.4); return; }
      // Espelho Solar: um clarão branco-dourado na tela e o rival cobre os olhos
      if (ev.id === 'espelho_solar') { const c0 = chestOf(ev.side), t0 = headOf(ev.dst); fx.flash('#fff6d0', 0.35, 260); fx.glow(c0.x, c0.y, { r: 140, life: 0.5, color: '255,236,170' });
        fx.slash(c0.x, c0.y - 20, t0.x, t0.y, { color: '#fff3c4', life: 0.3 }); AoB.Audio.play('mirror_chime', { vol: 0.7, rate: 1.35 }); puppetOf(ev.dst).setState('hurt'); wait = Math.max(wait, 0.5); return; }
      // MARLENIO V: um dos cinco pedaços da vida quebra. Lascas de ouro, a pedra e o tambor, mais grave a cada pedaço
      if (ev.id === 'pedaco') { const c0 = chestOf(ev.side); fx.ring(c0.x, c0.y, { r1: 130, color: '#ffd76a', life: 0.45, width: 6 }); fx.spark(c0.x, c0.y, { n: 26, color: '#ffe09a', spread: 6.28, speed: 330, gravity: 620 }); fx.dust(c0.x, c0.y + 60, 12, 'rgba(230,214,190,.6)');
        AoB.Audio.play('rubble', { vol: 0.6, rate: 1.25 }); AoB.Audio.play('drum_deep', { vol: 0.8, rate: 0.7 + ev.left * 0.1 }); arena.roar(0.7); puppetOf(ev.side).setState('hurt'); wait = Math.max(wait, 0.55); return; }
      if (LIN_FX[ev.id]) { LIN_FX[ev.id](ev); return; }
      // Chicote (#116): a arma do rival voa da mão; ele luta de punhos até gastar uma vez para pegar do chão
      if (ev.id === 'desarme') { const pt = puppetOf(ev.foe), c0 = chestOf(ev.foe), h0 = headOf(ev.foe), w = D.item(ev.weapon);
        pt.equip = Object.assign({}, pt.equip, { cls: 'fist', wArt: 'fist', wId: null, wTier: 0, ench: null, bone: false }); pt.setState('hurt');
        fx.spark(c0.x, c0.y - 10, { n: 14, color: '#e8eef6', speed: 300, gravity: 420, life: 0.55, spread: 1.4, dir: -1.57 - pt.facing * 0.6 });
        fx.dust(pt.anchor('feet', 1).x - pt.facing * 46, pt.y, 8);
        fx.text(h0.x, h0.y - 30, 'Desarmado!', { color: '#ffb36a', size: 24 }); AoB.Audio.play('clash', { vol: 0.8, rate: 1.2 }); AoB.Audio.play('whiff', { vol: 0.6, delay: 0.05 });
        AoB.Audio.play('rubble', { vol: 0.35, rate: 1.3, delay: 0.32 }); UI.caption((ev.foe === 'p' ? 'Você perdeu ' : 'O rival perdeu ') + (w ? w.name : 'a arma'));
        wait = Math.max(wait, 0.5); return; }
      // Tocha (#116): acesa diante de uma criatura da noite, a criatura recua do fogo e perde a regra dela enquanto a chama estiver na mão
      if (ev.id === 'tocha' || ev.id === 'tocha_off') { const h = puppetOf(ev.side).anchor('tip', 1), c0 = chestOf(ev.foe), on = ev.id === 'tocha';
        if (on) { fx.glow(h.x, h.y, { r: 110, life: 0.6, color: '255,160,70' }); fx.spark(h.x, h.y, { n: 12, color: '#ffb35a', dir: -1.57, spread: 1, speed: 160, gravity: -80 });
          puppetOf(ev.foe).setState('dodge'); fx.text(headOf(ev.foe).x, headOf(ev.foe).y - 26, 'Recua do fogo', { color: '#ffb35a', size: 20 }); AoB.Audio.play('fire', { vol: 0.7 }); AoB.Audio.play('growl', { vol: 0.45, rate: 1.2, delay: 0.1 });
          UI.caption('A criatura perde a força dela perto da chama'); wait = Math.max(wait, 0.45); }
        else { fx.text(c0.x, headOf(ev.foe).y - 26, 'Sem o fogo por perto', { color: '#cfc4ad', size: 16 }); }
        return; }
      // Encantamento Fixo: o disparo deixou mais uma Marca do Osso — anel cor de osso e a contagem acima da cabeça
      if (ev.id === 'fixo') { const t0 = headOf(ev.dst), c0 = chestOf(ev.dst), col = FIX_COL[ev.tag] || '#e6dcc2';
        fx.ring(c0.x, c0.y, { r1: 70, color: '#e6dcc2', life: 0.35, width: 3 }); fx.text(t0.x + 30, t0.y - 34, `Marca ×${ev.n || 1}`, { color: col, size: 16 });
        AoB.Audio.play('rubble', { vol: 0.35, rate: 1.5 }); return; }     // estalo de osso: o cascalho, agudo (som próprio na #122)
      const E = D.enchants[ev.id]; if (!E) return; const dst = ev.dst || (ev.side === 'p' ? 'e' : 'p'), c = chestOf(dst), [snd, rate] = ENCH_SND[ev.id] || ['cast', 1];
      if (ev.cost) { disp[ev.side].hp = ev.hp; syncSide(ev.side); const me = chestOf(ev.side); fx.text(headOf(ev.side).x, headOf(ev.side).y, '−' + ev.cost, { color: E.color, size: 18 }); fx.spark(me.x, me.y, { n: 6, color: E.color, speed: 120, gravity: -40 }); return; }
      AoB.Audio.play(snd, { vol: ev.burst ? 0.85 : 0.55, rate });
      fx.spark(c.x, c.y, { n: ev.burst ? 26 : 10, color: E.color, spread: 6.28, speed: ev.burst ? 380 : 200 });
      if (ev.burst) { fx.ring(c.x, c.y, { r1: 90, color: E.color, life: 0.35, width: 4 }); fx.glow(c.x, c.y, { r: 130, life: 0.4, color: E.glow.slice(5, -1) }); AoB.Engine.shake(0.3); AoB.Engine.hitstop(50); fx.text(headOf(dst).x, headOf(dst).y - 26, { fogo: 'Explosão!', gelo: 'Congelado!', raio: 'Choque!', sangue: 'Ferida reaberta!' }[ev.id] || E.name, { color: E.color, size: 26 }); wait = Math.max(wait, 0.35); }
      else if (ev.arc) { fx.slash(c.x - 40, c.y - 50, c.x + 30, c.y + 20, { color: E.color, life: 0.25 }); }
      else if (ev.id === 'veneno') fx.text(headOf(dst).x, headOf(dst).y - 26, 'Envenenado', { color: E.color, size: 20 });
      else if (ev.feed) fx.glow(chestOf(ev.side).x, chestOf(ev.side).y, { r: 80, life: 0.35, color: '170,110,255' });
    }
    /** Do que é feito o que apanhou: metal solta lascas claras, couro e tecido lascas pardas; pele nua, só um pouco de pó. */
    const CLOTH = '#8a5a34', METAL = '#c9d1da', isMetal = e => e.body === 'heavy' || (e.body === 'medium' && e.bodyTier > 0);
    function hitChips(d, x, y, dir, weight) {
      const e = d.equip, col = isMetal(e) ? METAL : e.body && (e.bodyTier > 0 || e.body !== 'light') ? CLOTH : null, to = dir > 0 ? -0.5 : -2.64;
      if (col) fx.chips(x, y, { n: 2 + Math.round(weight * 7), color: col, dir: to, spread: 1.7, speed: 200 + weight * 180 });
      if (weight > 0.45) fx.dust(d.anchor('feet', 1).x - dir * 8, L.gy, 3 + Math.round(weight * 4));                       // o corpo é empurrado: os pés arrastam
    }
    /** O encantamento da arma aparece em todo acerto, cada um com a sua forma (o disparo dele continua em enchEvent, bem maior). */
    function elementHit(id, E, x, y, a, weight) {
      const n = 3 + Math.round(weight * 5), to = a.facing > 0 ? -0.4 : -2.74;
      if (id === 'fogo') fx.spark(x, y, { n: n + 2, kind: 'ember', color: E.color, dir: -1.57, spread: 2.2, speed: 120, gravity: -170, life: 0.75, size: 4, drag: 0.96 });
      else if (id === 'gelo') fx.chips(x, y, { n, color: '#cdeaff', dir: to, speed: 240, size: 5 });
      else if (id === 'raio') for (let i = 0; i < 2; i++) { const an = Math.random() * 6.283, r = (34 + weight * 26) * L.sc; fx.bolt(x, y, x + Math.cos(an) * r, y + Math.sin(an) * r * 0.8, { color: E.color, width: 2 }); }
      else if (id === 'veneno') fx.spark(x, y, { n, kind: 'puff', color: 'rgba(139,224,112,.5)', dir: -1.57, spread: 2.6, speed: 60, gravity: -20, life: 0.6, size: 4.5, drag: 0.94 });
      else fx.spark(x, y, { n, kind: 'ember', color: E.color, spread: 6.28, speed: 130, gravity: id === 'sangue' ? 500 : -60, life: 0.6, size: 3.4, drag: 0.95 });
    }
    function hitEvent(ev) {
      const d = puppetOf(ev.dst), a = puppetOf(ev.src), dd = disp[ev.dst], sk = D.skills[ev.skill] || { id: 'strike' };
      const W0 = (ev.src === 'p' ? hero : foe).d.W, cls = ev.wcls || (W0.dry ? 'staff' : W0.cls), magic = sk.stat === 'int' || sk.kind === 'cast';
      const frac = ev.real / Math.max(1, dd.hpMax), heavy = !!sk.heavy || frac > 0.2, weight = clamp(frac * 3.2 + (ev.crit ? 0.35 : 0) + (sk.heavy ? 0.3 : 0), 0.15, 1);
      const c = chestOf(ev.dst);
      // multi-golpe: cada golpe extra espera um instante, com sua própria batida
      const gap = performance.now() - lastHitAt; lastHitAt = performance.now();
      dd.hp = ev.hp; syncSide(ev.dst);
      if (ev.kind === 'poison' || ev.kind === 'shock') { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: ev.kind === 'poison' ? '#8be070' : '#ffe46a', size: ev.dot ? 20 : 26 }); AoB.Audio.play(ev.kind === 'poison' ? 'debuff' : 'crit_accent', { vol: 0.6, rate: ev.kind === 'shock' ? 1.4 : 0.8 }); d.setState('hurt'); wait = 0.3; return; }
      if (ev.kind === 'ally') { fx.text(headOf(ev.dst).x - 24, headOf(ev.dst).y - 8, String(ev.dmg), { color: '#ffd9a0', size: 24 }); fx.spark(c.x, c.y, { n: 9, color: '#ffe9b0', spread: 1.8, speed: 240 }); AoB.Audio.play('hit_blade', { vol: 0.5 }); AoB.Audio.play('hit_flesh', { vol: 0.35, delay: 0.03 }); d.setState('hurt'); AoB.Engine.shake(0.12); wait = 0.22; return; }
      if (ev.kind === 'seed' || ev.kind === 'roots') { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: '#9be07a', size: ev.kind === 'seed' ? 28 : 20 }); d.setState('hurt'); wait = 0.18; return; }
      // dano das runas: Fardo (a parcela adiada), Canto (o eco do golpe) e Espinheiro — números próprios, sem o peso de um golpe
      if (ev.kind === 'fardo' || ev.kind === 'canto' || ev.kind === 'thorn') {
        const col = { fardo: '#d9b38c', canto: '#bff5d6', thorn: '#9be07a' }[ev.kind];
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: col, size: ev.kind === 'canto' ? 24 : 20 });
        if (ev.kind === 'fardo') AoB.Audio.play('hit_blunt', { vol: 0.45, rate: 0.75 });
        d.setState('hurt'); wait = Math.max(wait, 0.22); return;
      }
      // Praga, Horda e Estouro: dano de doença, número verde e o corpo encolhe, sem o tranco de um golpe (o Estouro já tem o seu acima)
      if (ev.kind === 'plague' || ev.kind === 'horde' || ev.kind === 'estouro') {
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: ev.kind === 'horde' ? '#c9b98a' : '#a8d06a', size: ev.kind === 'estouro' ? 30 : 20 });
        if (ev.kind === 'horde') fx.dust(c.x, L.gy, 6, 'rgba(120,110,90,.5)'); else fx.spark(c.x, c.y, { n: 5, color: '#a8d06a', spread: 6.28, speed: 90, gravity: 300 });
        if (ev.kind !== 'estouro') AoB.Audio.play('debuff', { vol: 0.35, rate: ev.kind === 'horde' ? 0.6 : 0.85 });
        d.setState('hurt'); wait = Math.max(wait, ev.kind === 'estouro' ? 0.3 : 0.2); return;
      }
      // Marca do Osso (arma de osso do Rei da Cova): número cor de osso com a cor do encantamento preso, poeira de osso, sem tranco
      if (ev.kind === 'fixmark') {
        const col = FIX_COL[ev.tag] || '#e6dcc2';
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: col, size: 20 }); fx.spark(c.x, c.y, { n: 6, color: '#e6dcc2', spread: 6.28, speed: 110, gravity: 320 });
        AoB.Audio.play('debuff', { vol: 0.35, rate: 0.7 }); d.setState('hurt'); wait = Math.max(wait, 0.2); return;
      }
      if (ev.kind === 'vela') { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: '#ffcf6a', size: 20 }); fx.spark(c.x, c.y + 30, { n: 8, color: '#ffd27a', dir: -1.57, spread: 1.1, speed: 140, gravity: -50 }); AoB.Audio.play('burn', { vol: 0.5, rate: 1.3 }); d.setState('hurt'); wait = 0.3; return; }
      if (BEAMS[ev.skill] && !ev.i) { const from = chestOf(ev.src), [wid, col] = BEAMS[ev.skill]; fx.slash(from.x + a.facing * 30, from.y - 8, c.x, c.y - 6, { color: col, life: 0.4, width: wid, bend: 0 }); fx.slash(from.x + a.facing * 30, from.y - 8, c.x, c.y - 6, { color: '#ffffff', life: 0.25, width: wid * 0.35, bend: 0 }); }
      if (ev.kind === 'bleed' || ev.kind === 'burn') { fx.text(headOf(ev.dst).x, headOf(ev.dst).y, String(ev.dmg), { color: ev.kind === 'burn' ? '#ff9a3a' : '#e8594e', size: 20 }); AoB.Audio.play(ev.kind, { vol: 0.6 }); d.setState('hurt'); wait = 0.3; return; }
      if (ev.guarded) {
        AoB.Audio.play('block', { vol: 0.6 + weight * 0.4, pan: panOf(d.x), hit: true }); AoB.Audio.play('guard', { vol: 0.4, pan: panOf(d.x), hit: true }); fx.spark(c.x + d.facing * 24, c.y, { n: 12, color: '#bfd8f4', dir: d.facing > 0 ? 0 : Math.PI, speed: 300 }); if (d.equip.shield) fx.chips(c.x + d.facing * 26, c.y, { n: 3 + Math.round(weight * 5), color: d.equip.shieldTier ? '#c3cbd5' : '#a77b4c', dir: d.facing > 0 ? -0.6 : -2.54, speed: 220 });
        fx.burst(c.x + d.facing * 30 * L.sc, c.y - 4, { r: (16 + weight * 12) * L.sc, n: 4, color: '#cfe2f8', life: 0.09 }); fx.ring(c.x + d.facing * 24, c.y, { r1: 46, color: '#9fc2e8', life: 0.26 });
        fx.text(headOf(ev.dst).x, headOf(ev.dst).y, `Bloqueado ${ev.dmg}`, { color: '#9fc2e8', size: 24 }); AoB.Engine.shake(0.14 + weight * 0.2, a.facing * 0.25, 0, 'light'); AoB.Engine.hitstop(30 + weight * 40); wait = 0.22; return;
      }
      hitSound(cls, magic, sk, ev, d, weight, heavy);
      if (ev.crit) { AoB.Audio.play('crit_accent', { vol: 0.9, hit: true, pan: panOf(d.x) }); fx.flash('#fff1c0', 0.18, 120); AoB.Engine.punchZoom(0.7); arena.roar(0.4); }
      fx.spark(c.x, c.y, { n: 8 + Math.round(weight * 14), color: ev.crit ? '#ffd36b' : magic ? '#bfe4ff' : '#ffe9b0', dir: ev.src === 'p' ? 0 : Math.PI, spread: 2.0, speed: 280 + weight * 260 });
      // leve: estrela pequena e poucas lascas. Pesado: estrela grande, anel, lascas e clarão. Feitiço: tudo na cor dele e a onda lenta do tremor
      const EN = !magic && a.equip.ench && !a.unarmed ? D.enchants[a.equip.ench] : null, spell = magic ? SPELL_COL[ev.skill] || '191,228,255' : null, side0 = c.x - a.facing * 25 * L.sc;      // no lado de quem bateu: a estrela fica entre os dois, longe do rosto
      fx.burst(side0, c.y - 6, { r: (15 + weight * 16 + (magic ? 8 : 0)) * L.sc, n: heavy || magic ? 7 : 4, color: ev.crit ? '#ffd36b' : spell ? `rgb(${spell})` : '#ffe9b0', life: 0.08 + weight * 0.06 });
      if (!magic) hitChips(d, side0, c.y, a.facing, weight); if (EN) elementHit(a.equip.ench, EN, c.x, c.y, a, weight);
      if (heavy || magic) fx.ring(c.x, c.y, { r1: 30 + weight * 50, color: ev.crit ? '#ffd36b' : spell ? `rgb(${spell})` : '#fff', life: 0.22 });
      if (weight > 0.45 || magic) fx.glow(c.x, c.y, { r: 80 + weight * 60, life: 0.3, a: 0.4 + weight * 0.3, color: spell || (EN ? R.rgbOf(EN.color) : '255,214,150') });
      fx.text(headOf(ev.dst).x + (ev.i ? ev.i * 12 : 0), headOf(ev.dst).y - (ev.i || 0) * 14, (ev.crit ? '' : '') + ev.dmg + (ev.crit ? '!' : ''), { color: ev.crit ? '#ffd36b' : ev.dst === 'p' ? '#ff8c7a' : '#ffffff', size: ev.crit ? 40 : 24 + weight * 14, kind: ev.crit ? 'crit' : 'dmg' });
      if (ev.absorbed > 0) fx.text(headOf(ev.dst).x + 36, headOf(ev.dst).y + 20, `(${ev.absorbed} barreira)`, { color: '#9fd0ff', size: 16 });
      d.setState('hurt'); d.stT = 0; if (d.state === 'hurt') d.from = Object.assign({}, d.pose);
      AoB.Engine.shake(0.18 + weight * 0.5, a.facing * (0.3 + weight * 0.45), 0, magic ? 'special' : heavy ? 'heavy' : 'light'); AoB.Engine.hitstop(28 + weight * 70); hitP = d; hitK = weight;
      if (weight > 0.6) { AoB.Engine.punchZoom(0.5 + weight * 0.5); AoB.Input.rumble(0.4 + weight * 0.4, 140); }
      if (ev.dst === 'p' && weight > 0.45) fx.flash('#c01818', 0.16, 180);
      wait = gap < 350 ? 0.16 : 0.12; void gap; hitCount++;
    }
    /** De que lado da tela o som vem: a posição de quem o fez, não o lado em que a pessoa começou a luta. */
    const panOf = x => clamp((x - w / 2) / (w / 2), -1, 1) * 0.4;
    /** Som do acerto, no máximo três camadas: a arma, o material em que pegou e o peso. Golpe de força soma o baque ao som da própria arma
     *  (antes ele o trocava: espada e martelo pesados soavam iguais). O crítico entra no lugar da carne. */
    function hitSound(cls, magic, sk, ev, d, weight, heavy) {
      const A = AoB.Audio, pan = panOf(d.x), vol = 0.45 + weight * 0.5;
      if (magic) A.play(sk.id === 'frost_lance' ? 'ice' : 'fire_hit', { vol, pan, hit: true }); else A.play(HIT_SND[cls] || 'hit_flesh', { vol: heavy ? vol * 0.8 : vol, pan, hit: true });
      if (heavy && !magic) A.play('hit_heavy', { vol: 0.4 + weight * 0.4, pan, hit: true });
      else if (isMetal(d.equip) && !magic && cls !== 'fist') A.play('clash', { vol: 0.16 + weight * 0.3, rate: 1.25, pan, hit: true });
      else if (!ev.crit && !magic) A.play('hit_flesh', { vol: 0.4, pan, hit: true });
      if (heavy || ev.crit) A.dip(0.4 + weight * 0.6);
    }

    // ---------- fim da luta ----------
    function finish(ev) {
      phase = 'ending'; endT = 0; setTelegraph(false); hud.bar.hidden = true; const lose = ev.loser;
      queue.length = 0; const loser = puppetOf(lose), winnerSide = lose === 'p' ? 'e' : 'p';
      if (riteFx && ev.result === 'win') {          // onda vencida: a fileira de velas se acende, vela por vela
        riteFx.rows = riteFx.wave; riteFx.fresh = 0; riteFx.won = true;
        if (riteFx.wave < riteFx.of) {
          loser.die(); puppetOf(winnerSide).setState('victory'); AoB.Engine.punchZoom(0.8); fx.flash('#fff2c8', 0.18, 300);
          if (UI.capEl) UI.capEl.classList.remove('is-in');
          UI.banner(`Onda ${riteFx.wave} vencida`, 'As velas se acendem. A chama ainda está com você.', { kind: 'gold', ms: 2100, sound: 'reveal_uncommon' });
          AoB.Audio.play('fire', { vol: 0.6, rate: 1.4, delay: 0.3 }); AoB.Audio.play('fire', { vol: 0.5, rate: 1.7, delay: 0.7 });
          S.result = ev.result; wait = 0; waitFor = null; return;
        }
        // o anjo não morre: ajoelha, reconhece e volta para a luz (a subida é no update)
        loser.setState('kneel'); puppetOf(winnerSide).setState('victory'); riteFx.rise = 0; AoB.Engine.punchZoom(0.9); fx.flash('#fff2c8', 0.4, 700);
        AoB.Music.play('victory', { fade: 0.5 }); AoB.Audio.play('reveal_legend', { vol: 0.8 }); AoB.Audio.play('wings', { vol: 0.8, delay: 1.1 });
        if (UI.capEl) UI.capEl.classList.remove('is-in');
        UI.banner('Seraphiel se curva', 'A chama atravessou a noite', { kind: 'gold', ms: 2200 });
        S.result = ev.result; wait = 0; waitFor = null; return;
      }
      if (B.spared) {                                 // poupado: ninguém morre — ele fica de joelhos e você baixa a arma
        loser.setState('kneel'); puppetOf(winnerSide).setState('idle'); arena.roar(1);
        AoB.Music.play('victory', { fade: 0.5 }); AoB.Audio.play('heal', { vol: 0.8, rate: 0.8 }); fx.flash('#ffe9b0', 0.2, 500);
        UI.banner('Poupado', `${foe.name} desiste da luta`, { kind: 'gold', ms: 1900 });
        if (!arena.place) AoB.Audio.play('applause', { vol: 0.7 });
      } else if (B.flameOut) {                        // a chama apagou: a luta acaba sem golpe nenhum
        loser.setState('kneel'); puppetOf(winnerSide).setState('victory'); AoB.Music.play('defeat', { fade: 0.5 });
        UI.banner('A chama se apagou', 'O rito recomeça outra noite', { kind: 'violet', ms: 2100, sound: 'drum_deep' });
      } else if (ev.result === 'win' || ev.result === 'lose') {
        loser.die(); AoB.Audio.play('death', { vol: 1 }); puppetOf(winnerSide).setState('victory'); arena.roar(1.4);
        AoB.Music.play(ev.result === 'win' ? 'victory' : 'defeat', { fade: 0.5 });          // a trilha da luta dá lugar à vinheta
        AoB.Engine.slowmo(0.35, 0.9); AoB.Engine.punchZoom(1); AoB.Engine.shake(0.5); fx.flash('#fff', 0.2, 200);
        // Anel do Imperador: o golpe final brilha dourado (o que a peça promete)
        if (ev.result === 'win' && B.p.d.rules.some(r => r.id === 'imperial')) { const h = headOf(lose); fx.flash('#ffd36a', 0.28, 500); fx.ring(h.x, h.y + 40, { r0: 16, r1: 170, color: '#ffd36a', life: 0.6, width: 6 }); fx.spark(h.x, h.y + 30, { n: 34, color: '#ffe08a', speed: 300, gravity: 240 }); }
        if (!arena.place && !arena.art) { AoB.Audio.play(ev.result === 'win' ? 'cheer' : 'boo', { vol: 0.9 }); AoB.Audio.play('applause', { vol: 0.5 }); }   // na mata e no Trono não há plateia
      }
      if (ag) ag.finish(ev.result === 'win');
      S.result = ev.result; wait = 0; waitFor = null; queue.length = 0;
    }
    function toResult() {
      phase = 'over'; const state = P.state;
      if (riteFx && B.result === 'win' && riteFx.wave < riteFx.of) { nextWave(); return; }
      // Ampulheta de Esporos (src/game/regiontools.js): perdeu e ela está pronta — pergunta ANTES de gravar a bolsa e a derrota,
      // assim "não aconteceu" vale de verdade (poções gastas, ouro, fadiga, carga: nada sai)
      const hg = Game.hourglassReady ? Game.hourglassReady(state, P.foe, B.result) : null;
      if (hg && hg.ok) { hourglassAsk(); return; }
      commitResult();
    }
    async function hourglassAsk() {
      const state = P.state;
      const ok = await UI.confirm({ title: 'Virar a Ampulheta de Esporos?', icon: 'hourglass', yes: 'Virar a ampulheta', no: 'Aceitar a derrota',
        text: 'A luta não aconteceu: nada de ouro perdido, fadiga, carga ou poção gasta. Em troca, o Vale fica com um dia inteiro seu (24 horas passam, sem descanso). Uma vez por semana.' });
      if (!ok) { commitResult(); return; }
      const r = Game.hourglassTurn(state, P.foe); AoB.Save.write(P.slot, state);
      AoB.Audio.play('hourglass', { vol: 0.9 }); AoB.Music.stop(0.6);
      fx.flash('#d8c8ff', 0.4, 700); AoB.Engine.punchZoom(0.6);
      UI.banner('A areia volta', r.refund ? `A luta não aconteceu · a aposta de ${r.refund} voltou` : 'A luta não aconteceu · o Vale ficou com um dia', { kind: 'violet', ms: 2200 });
      g.setTimeout(() => { if (P.ret) P.ret('rewind', false); else AoB.Engine.go('plaza', { state, slot: P.slot, from: 'combat' }, { cx: 0.5, cy: 0.6 }); }, 1300);
    }
    /** Entre uma onda e outra não há tela de prêmio: a vida (+20%), as poções gastas e a chama seguem para a próxima. */
    function nextWave() {
      const state = P.state, v = P.foe.vigil;
      Game.commitBag(state.hero, hero); Game.vigilBreath(state, B); AoB.Save.write(P.slot, state);
      AoB.Engine.go('combat', { state, slot: P.slot, assist: P.assist, ret: P.ret, foe: Game.vigilWave(state, v.rite, v.wave + 1) }, { cx: 0.5, cy: 0.6 });
    }
    function commitResult() {
      const state = P.state;
      Game.commitBag(state.hero, hero);
      const rw = Game.applyFightResult(state, B, P.foe, B.result, !!P.assist);
      AoB.Save.write(P.slot, state);
      AoB.ResultUI.show({ state, foe: P.foe, B, rewards: rw, slot: P.slot, assist: !!P.assist, result: B.result, ret: P.ret });
    }

    // ---------- laço ----------
    S.update = function (dt) {
      time += dt; arena.update(dt); fx.update(dt); pu.p.update(dt); pu.e.update(dt);
      if (ag) ag.update(dt); if (mindArm) mindArm.update(dt);
      if (minionPup) {
        minionPup.x = minionPup.tx = minionMid(); minionPup.y = L.gy; minionPup.scale = L.sc; minionPup.update(dt);
        if (minionPup.fadeT > 0 && (minionPup.fadeT -= dt) <= 0) minionPup = null;
      }
      for (const p of [pu.p, pu.e]) {
        if (p.state === 'walk') { const n = Math.floor(p.t * 9 / Math.PI); if (n !== p._step) { p._step = n; AoB.Audio.play(FLOOR_SND[P.foe.place || arena.place] || 'step_dirt', { vol: 0.55, rate: 1 + (p.height > 190 ? -0.12 : 0), pan: panOf(p.x) }); } }
        // passos levantam pó a cada passada e o empurrão risca a areia; quem cai bate no chão quando o corpo chega nele
        const go = Math.abs(p.x - p.px); if (p.lift) p._stride = 0; else if (go > 0.4 && (p.state === 'walk' || p.state === 'hurt')) { p._stride = (p._stride || 0) + go; if (p._stride > (p.state === 'hurt' ? 16 : 40) * L.sc) { p._stride = 0; fx.dust(p.x - Math.sign(p.x - p.px) * 10 * L.sc, p.y, 2); } }
        if (p.state === 'dead' && !p._thud && p.stT > 0.4 && phase === 'ending') { p._thud = true; fx.dust(p.x - p.facing * 40 * L.sc, p.y, 14); fx.dust(p.x - p.facing * 90 * L.sc, p.y, 10); AoB.Engine.shake(0.3, 0, 0.5, 'heavy'); AoB.Audio.play('hit_blunt', { vol: 0.4, rate: 0.6 }); }
      }
      // câmera: acompanha o ponto médio com atraso e aproxima quando os dois estão perto (nunca prende no alvo)
      const mid = (pu.p.x + pu.e.x) / 2, dst = Math.abs(pu.p.x - pu.e.x) / L.cell; cam.x = damp(cam.x, mid, 5, dt); cam.z = damp(cam.z, clamp(1.17 - dst * 0.012, 1.07, 1.17), 3, dt);
      if (riteFx) {
        riteFx.hurt = Math.max(0, riteFx.hurt - dt); if (riteFx.fresh < 1) riteFx.fresh = Math.min(1, riteFx.fresh + dt / 1.4);
        if (riteFx.rise != null) { riteFx.rise += dt; const k = clamp((riteFx.rise - 1.2) / 1.9, 0, 1); pu.e.lift = k * k * 360 * L.sc; if (k > 0 && pu.e.state === 'kneel') pu.e.setState('idle'); }
        if (riteFx.drop >= 0 && riteFx.drop < 1) {          // amanhecer: o céu clareia e Seraphiel desce na luz
          if (!riteFx.dawned && introT > 0.35) { riteFx.dawned = true; arena.dawnTo(7); fx.flash('#fff2c8', 0.35, 900); AoB.Audio.play('reveal_rare', { vol: 0.9 }); AoB.Audio.play('wings', { vol: 0.9, delay: 0.7 }); }
          riteFx.drop = clamp((introT - 0.7) / 1.7, 0, 1); const k = 1 - Math.pow(1 - riteFx.drop, 3);
          pu.e.lift = 300 * L.sc * (1 - k);
          if (riteFx.drop >= 1) { pu.e.lift = 0; fx.dust(pu.e.x, L.gy, 14, 'rgba(255,236,190,.6)'); fx.ring(pu.e.x, L.gy - 10, { r1: 110 * L.sc, color: '#ffe9a8', life: 0.6 }); AoB.Engine.shake(0.25); AoB.Audio.play('slam', { vol: 0.5 }); arena.roar(0.6); }
        }
      }
      for (let i = mounds.length - 1; i >= 0; i--) if ((mounds[i].t += dt) > mounds[i].hold + 0.7) mounds.splice(i, 1);
      if (crownFly && (crownFly.t += dt) >= CROWN.home) { crownFly.p.crownOff = false; crownFly = null; AoB.Audio.play('bone_crack', { vol: 0.3, rate: 1.4 }); }
      if (phase === 'intro') { introT += dt; kingIntro(dt); if (ag && ag.intro(introT) && introT > 0.8 && AoB.Input.pressed('confirm')) { ag.skip(); introT = Math.max(introT, ag.introEnd - 1.5); }
        if (introT > (ag && ag.cine ? ag.introEnd : P.foe.king ? KT.end : bossIntro || (riteFx && riteFx.drop >= 0) ? 3.9 : 1.7)) { phase = 'anim'; if (letterbox) { const lb = letterbox; letterbox = null; lb.classList.add('is-out'); g.setTimeout(() => lb.remove(), 400); } enqueue(C().begin(B)); enqueue(C().advance(B)); } return; }
      if (phase === 'ending') { endT += dt; if (endT > (riteFx && riteFx.won ? (riteFx.wave < riteFx.of ? 2.8 : 3.4) : 2.2) && S.result !== undefined) { toResult(); } return; }
      if (phase === 'over') return;
      // fila de eventos
      if (wait > 0) { wait -= dt; return; }
      // golpe: o acerto (número, faíscas, tranco) sai no MESMO passo em que a arma chega; esperar mais um respiro deixava tudo ~50 ms atrasado
      if (waitFor) { if (!waitFor() ) { return; } waitFor = null; if (snap) snap = false; else { wait = Math.max(wait, 0.02); return; } }
      const ev = queue.shift();
      if (ev) { try { process(ev); } catch (e) { AoB.Engine.fail(e, 'evento ' + ev.t); } return; }
      if (phase === 'anim' && B.waiting && !B.over) { phase = 'input'; hud.bar.hidden = false; hud.bar.classList.remove('is-busy'); if (!hud.btns || !hud.btns.length) buildBar(); else buildBar(); onTurnReady(); }
      else if (phase === 'anim' && B.over) { /* aguarda o evento 'end' já processado */ }
      // entrada
      if (phase === 'input') {
        const I = AoB.Input; if (I.blocked) return;
        const map = [['confirm', { type: 'strike', id: 'strike' }], ['left', { type: 'retreat', id: 'retreat' }], ['right', { type: 'advance', id: 'advance' }], ['up', { type: 'hold', id: 'hold' }], ['down', { type: 'guard', id: 'guard' }], ['throw', { type: 'throw', id: 'throw' }], ['swap', { type: 'swap', id: 'swap' }]];
        for (const [act, a] of map) if (I.pressed(act)) { doAction(a, hud.btns.find(b => b._o.action.type === a.type)); return; }
        B.p.skills.forEach((id, i) => { if (i < 6 && I.pressed('skill' + (i + 1))) doAction({ type: 'skill', id }, hud.btns.find(b => b._o.action.id === id)); });
        if (I.pressed('item')) doAction({ type: 'items' });
        const sb = hud.btns.find(b => b._o.action.type === 'spells');
        if (I.pressed('spells')) doAction({ type: 'spells' });
        for (const id of B.p.basics || []) if (I.pressed(BASIC_KEY[id])) { doAction({ type: 'skill', id }, sb); return; }
      }
    };
    function onTurnReady() {
      // avisos de primeira vez (src/data/tips.js), só quando o jogador pode agir; a fila mostra um por vez
      const T = AoB.Tips;
      if (T) {
        if (riteFx && riteFx.wave < riteFx.of) T.first('combat_rite');
        if (C().options(B, B.p).some(o => o.type === 'spare' && o.ok)) T.first('combat_spare');
        T.first('combat_range');
        if (B.e.charging && !(D.skills[B.e.charging.skill] || {}).snuff) T.first('combat_telegraph');
        if (B.e.status && B.e.status.exposed) T.first('combat_exposed');
        if (B.e.status && B.e.status.revide) T.first('combat_revide');
        // arma secundária (#116): a dica de trocar só quando a troca está valendo; sem munição e desarmado, na hora
        { const sw = C().options(B, B.p).find(o => o.type === 'swap');
          if (B.p.disarmed) T.first('combat_disarmed'); else if (B.p.dry) T.first('combat_dry'); else if (sw && sw.ok && B.round >= 1) T.first('combat_swap'); }
        { const rt = C().options(B, B.p).find(o => o.type === 'retreat'); if (rt && rt.shove && rt.ok) T.first('combat_shove'); }
        const st = B.p.style && D.styles[B.p.style]; if (st && st.res && st.res.max && B.p.res >= st.res.max) T.first('combat_resource', { res: st.res.name, how: st.res.desc });
        // feitiços básicos (#117): o aviso do Salto do rival na hora; o dos três feitiços no segundo turno, para não chegar tudo junto
        if (B.log.includes('e:skill:salto')) T.first('combat_leap');
        if (B.round >= 2 && C().options(B, B.p).some(o => o.basic && o.ok)) T.first('combat_basics');
        const bag = B.p.bag || {};
        const mine = Object.keys(bag).filter(id => bag[id] > 0 && D.consumables[id] && D.consumables[id].use && D.consumables[id].use.heal), no = id => Game.potionWhy && Game.potionWhy(B.p, D.consumables[id]);
        if (mine.some(no)) T.first('undead_potion');                                    // vampiro ou morto-vivo levando poção que não desce
        if (B.p.hp / B.p.d.hpMax < 0.4 && mine.some(id => !no(id))) T.first('combat_potion');
      }
      refreshBar();
      if (AoB.Input.mode !== 'touch') { const hb = hud.bar.querySelector('.act--hero'); if (hb && !doc.activeElement.closest('.cb-bar')) UI.focusQuiet(hb); }
    }

    // ---------- desenho ----------
    function resize(W, H) {
      // lutadores grandes: o rosto e a personalização precisam ser vistos de longe
      w = W; h = H; L.sc = clamp(h / 540 * 1.3, 0.8, 2.4); L.x0 = w * 0.05; L.cell = w * 0.9 / 10; arena.resize(w, h, AoB.Engine.dpr); L.gy = arena.groundY + h * 0.04; fx.ground = L.gy;
      if (pu) { pu.p.y = pu.e.y = L.gy; pu.p.scale = pu.e.scale = L.sc; pu.p.tx = pu.p.x = pu.p.px = bodyX('p', B.p.pos); pu.e.tx = pu.e.x = pu.e.px = bodyX('e', B.e.pos); }
    }
    S.resize = resize;
    const camMap = { z: 1, pan: 0, _o: [0, 0], toS(x, y) { const o = this._o; o[0] = (x - (w / 2 + this.pan)) * this.z + w / 2; o[1] = (y - L.gy) * this.z + L.gy; return o; } };
    S.draw = function (c, alpha, W, H) {
      // O recorte da câmera nunca pode sair da arena (senão aparece uma faixa preta na borda): o deslocamento lateral é limitado pelo que o zoom sobra.
      const maxPan = w / 2 * (1 - 1 / cam.z), pan = clamp((cam.x - w / 2) * 0.55, -maxPan, maxPan);
      const inCam = () => { c.save(); c.translate(w / 2, L.gy); c.scale(cam.z, cam.z); c.translate(-(w / 2 + pan), -L.gy); };
      inCam(); panNow = AoB.Settings.get('reduceMotion') ? 0 : pan;
      arena.draw(c, 1, panNow);
      lightUp(); fx.lights.drawBack(c, L.gy);                       // a luz cai no cenário e no chão, atrás de quem luta
      if (riteFx) R.VigilArt.candleRows(c, w, h, arena.groundY, riteFx.rows, time, riteFx.fresh);
      drawLane(c); if (ag && ag.mid) ag.mid(c);
      if (riteFx) {
        if (riteFx.drop >= 0 && riteFx.drop < 1) R.VigilArt.beam(c, pu.e.x, L.gy, 92 * L.sc, Math.min(1, introT * 1.2) * (1 - Math.max(0, riteFx.drop - 0.7) / 0.3));
        if (riteFx.rise > 0.7) R.VigilArt.beam(c, pu.e.x, L.gy, 92 * L.sc, Math.min(1, (riteFx.rise - 0.7) * 1.6));          // ela volta pela mesma luz
        R.VigilArt.brazier(c, brazierX(), L.gy - 3 * L.sc, L.sc, riteFx.flame, riteFx.max, time, riteFx.hurt);
      }
      if (ag && phase === 'intro') ag.back(c, introT);
      // sombra no chão e gladiadores; quem está mais perto do jogador desenha por cima. Anjo vai atrás: as asas abertas dele cobriam o herói de perto
      const order = pu.e.look.angel ? [pu.e, pu.p] : [pu.p, pu.e], frozen = AoB.Engine.hitstopT > 0 && hitP;
      fx.trails.p.draw(c); fx.trails.e.draw(c); if (mindArm) mindArm.draw(c);                  // atrás dos dois: o rastro nunca tapa um rosto nem um golpe
      for (const p of order) {
        // estados que se veem no corpo: no Véu o lutador vira meio sombra; Enraizado, raízes sobem pelos pés (por cima)
        const st = disp[p === pu.p ? 'p' : 'e'].status;
        if (frozen && p === hitP) { c.save(); c.translate(Math.sin(performance.now() * 0.11) * (1.2 + hitK * 3) * (AoB.Settings.get('reduceMotion') ? 0.3 : 1), 0); }      // quem apanhou vibra enquanto o tempo está parado
        if (st.mirror) drawImages(c, p, st.mirror.stacks || 1);          // Imagem Espelhada: as cópias ficam atrás, meio transparentes
        if (st.veil) { c.globalAlpha = 0.42 + Math.sin(time * 3) * 0.06; p.draw(c, alpha); c.globalAlpha = 1; drawVeil(c, p); } else p.draw(c, alpha);
        if (st.root) drawRoots(c, p);
        if (st.net) drawNet(c, p);
        if (frozen && p === hitP) c.restore();
        if (p.state === 'swing' && !p.unarmed && p.equip.cls !== 'fist') fx.trails[p === pu.p ? 'p' : 'e'].track(p.anchor('tip', alpha), p.anchor('hand', alpha), time + alpha / 60, 950 * L.sc);
      }
      if (minionPup) minionPup.draw(c, alpha);
      drawKingArm(c); drawMounds(c); drawCrownFly(c); if (ag) ag.front(c);
      drawCandles(c);
      drawTraps(c); drawMarks(c); drawWave(c); fx.drawMatter(c);      // as marcas vêm depois dos bonecos: a pedra cai na frente deles
      c.restore();
      // noite + vinheta numa camada só, em espaço de tela: escuridão recortada pelas tochas e pela luz sobre quem luta; a pista
      // fica clara (é informação de jogo). Os efeitos e números vêm DEPOIS, para nunca sumirem no escuro.
      camMap.z = cam.z; camMap.pan = pan;
      // o súdito também recebe luz: ele está na frente do Rei e leva os golpes, então precisa ser lido como os dois lutadores
      const lit = minionPup ? order.concat(minionPup) : order;
      arena.drawFront(c, camMap, disp.candles.length ? lit.concat(disp.candles.map(k => ({ x: candleX(k.side, k.cell), y: L.gy }))) : lit, { y: L.gy - 6, h: Math.max(10, h * 0.034) + 16 }, undefined, fx.lights);
      // a faixa de mundo que cabe na tela (inverso do inCam): os textos de quem está na ponta da pista não saem cortados e, no
      // celular, não sobem para trás dos painéis de vida (a base deles é lida do DOM duas vezes por segundo, não a cada quadro)
      if (time - hudYT > 0.5 && hud.pp) { hudYT = time; const cv = c.canvas.getBoundingClientRect(); hudY = Math.max(hud.pp.root.getBoundingClientRect().bottom, hud.pe.root.getBoundingClientRect().bottom) - cv.top; }
      const toW = sx => (sx - w / 2) / cam.z + w / 2 + pan, toWy = sy => (sy - L.gy) / cam.z + L.gy;
      inCam(); fx.drawWorld(c); fx.drawText(c, { x0: toW(0), x1: toW(w), y0: toWy(hudY + 4) }); c.restore();
      arena.drawWeather(c, W, H);
      fx.drawTop(c, W, H);
      if (B.p.hp / B.p.d.hpMax < 0.25 && !B.over) { c.globalAlpha = 0.18 + Math.sin(time * 6) * 0.08; c.drawImage(R.redVignette(), 0, 0, W, H); c.globalAlpha = 1; }
      // escrever o mesmo texto a cada quadro refazia o layout da página 60 vezes por segundo: só quando o número muda
      const dn = C().dist(B); if (hud.dist && dn !== distShown) { distShown = dn; hud.dist.textContent = `Distância ${dn}`; }
    };
    /** Luz do quadro: a arma encantada de cada um, e o que ela faz com os corpos (para que lado a sombra cai e de que
     *  lado o contorno acende). Um clarão forte vence por um instante: a sombra foge dele e o corpo pega a cor. */
    function lightUp() {
      const Q = fx.lights; Q.begin(); Q.level(arena.place === 'crypt' || arena.place === 'cave' ? 1 : arena.L.night); const lt = arena.lit;
      for (const p of [pu.p, pu.e, minionPup]) {
        if (!p) continue; if (p.litOf !== lt) { p.litOf = lt; p.lit = { side: lt.centre ? 1 : lt.side * p.facing, rgb: lt.rgb, a: lt.a }; } const eq = p.equip, E = eq.ench && !p.unarmed && D.enchants[eq.ench];
        if (E && E.glow) { const t = p.anchor('tip', 1), h0 = p.anchor('hand', 1); Q.steady((t.x + h0.x) / 2, (t.y + h0.y) / 2, 52 * L.sc, R.rgbOf(E.glow), 0.3); }
        if (p.look.angel && !p.dead) { const h2 = p.anchor('chest', 1), ire = p.angelPhase; Q.steady(h2.x, h2.y, 170 * L.sc, ire === 2 ? '230,120,130' : ire ? '255,150,70' : '255,226,160', 0.5); }      // quem é feito de luz ilumina o lugar
        if (p.spell && p.pose.glow > 0.04) { const h1 = p.anchor('hand', 1); Q.steady(h1.x, h1.y, 78 * L.sc, p.spell.c, 0.5 * Math.min(1, p.pose.glow)); }   // conjurando: as mãos iluminam o lugar
        const s = p.shade || (p.shade = { dx: 0, a: 0.4, rx: 0, ry: 0, k: 0, rgb: '', first: true }), m = p.rim || (p.rim = { dx: 0, dy: 0, a: 0, rgb: '' });
        arena.shadeAt(p.x, SH); Q.at(p.x, p.y - p.height * 0.55, SF); const f = Math.min(1, SF.fa * 1.6), e = s.first ? 1 : 0.22; s.first = false;
        s.dx += (SH.dx * (1 - f) + clamp(SF.fx * 1.3, -0.9, 0.9) * f - s.dx) * e; s.a = SH.a;
        const hot = SF.rgb && f > 0.22; m.a = hot ? Math.min(0.85, 0.3 + f * 0.7) : 0; if (hot) { m.rgb = SF.rgb; m.dx = -Math.sign(SF.fx || -p.facing) * p.facing; m.dy = -0.45; }
      }
    }
    const SH = {}, SF = {};
    function brazierX() { return cellX(0) - L.cell * 0.05; }
    function drawImages(c, p, n) {
      for (let i = 0; i < Math.min(2, n); i++) {
        const dx = -p.facing * (36 + i * 30) + Math.sin(time * 2.4 + i * 2) * 5;
        c.save(); c.translate(dx, 0); c.globalAlpha = 0.34 - i * 0.08; p.draw(c, 1); c.restore();
      }
      c.globalAlpha = 1;
    }
    /** Enredado: a rede caída sobre as pernas, com os pesos no chão (some quando o estado acaba). */
    function drawNet(c, p) {
      const x = p.x, y = L.gy + 2, s = p.height / 300, w = 62 * s, h = 120 * s; c.save(); c.lineJoin = 'round';
      const shape = () => { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y - h * 1.05, x, y - h); c.quadraticCurveTo(x + w * 0.6, y - h * 1.05, x + w, y); c.closePath(); };
      shape(); c.save(); c.clip(); c.strokeStyle = 'rgba(191,167,122,.95)'; c.lineWidth = 2.4 * s + 1;
      for (let i = -w * 2; i <= w * 2; i += 14 * s + 4) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + h, y - h); c.stroke(); c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i - h, y - h); c.stroke(); }
      c.restore(); shape(); c.strokeStyle = '#1b130d'; c.lineWidth = 3 * s + 1.4; c.stroke();
      c.fillStyle = '#5a5248'; for (const dx of [-1, -0.4, 0.4, 1]) { c.beginPath(); c.arc(x + dx * w, y - 3, 5 * s + 2, 0, 6.283); c.fill(); c.stroke(); }
      c.restore();
    }
    function drawRoots(c, p) {
      const x = p.x, y = L.gy + 2, s = p.height / 300;
      c.lineCap = 'round';
      for (const [dx, h0, bend] of [[-26, 70, -18], [-10, 96, 14], [8, 84, -12], [24, 66, 16], [0, 58, 0]]) {
        const hh = h0 * s * (0.94 + Math.sin(time * 2 + dx) * 0.04), path = () => { c.beginPath(); c.moveTo(x + dx * s * 1.2, y); c.quadraticCurveTo(x + (dx + bend) * s, y - hh * 0.55, x + dx * s * 0.5, y - hh); };
        c.strokeStyle = '#1f170f'; c.lineWidth = 9 * s; path(); c.stroke(); c.strokeStyle = '#7a5a34'; c.lineWidth = 5 * s; path(); c.stroke();
        c.fillStyle = '#6dbb5a'; c.beginPath(); c.ellipse(x + dx * s * 0.5, y - hh, 5 * s, 3 * s, bend * 0.05, 0, 6.283); c.fill();
      }
    }
    function drawVeil(c, p) {
      const a = p.anchor('head', 1), base = L.gy;
      for (let i = 0; i < 6; i++) {
        const ph = (time * 0.5 + i / 6) % 1, x = p.x + Math.sin(i * 2.1 + time) * 24, y = base - ph * (base - a.y + 30);
        c.globalAlpha = (1 - ph) * 0.4; c.fillStyle = i % 2 ? '#6a4a9e' : '#3e2a5e'; c.beginPath(); c.arc(x, y, 14 + ph * 22, 0, 6.283); c.fill();
      }
      c.globalAlpha = 1;
    }
    function drawLane(c) {
      const y = L.gy + 4, th = Math.max(10, h * 0.034), hp = B.p.pos, ep = B.e.pos;
      const wr = B.p.d.range, myCells = new Set(), foeCells = new Set(), ghost = new Set();
      if (phase === 'input' || phase === 'anim') for (let i = 0; i < 10; i++) { const d = Math.abs(i - hp); if (i !== hp && d >= wr[0] && d <= wr[1]) myCells.add(i); }
      if (tele) { const r = Array.isArray(tele.range) ? tele.range : foe.d.range; for (let i = 0; i < 10; i++) { const d = Math.abs(i - ep); if (i !== ep && d >= r[0] && d <= r[1]) foeCells.add(i); } }
      if (preview && phase === 'input') { const a = preview; if (a.type === 'advance') ghost.add(clamp(hp + Math.sign(ep - hp) * Math.min(B.p.d.moveAdv, Math.abs(ep - hp) - 1), 0, 9)); if (a.type === 'retreat') ghost.add(clamp(hp - Math.sign(ep - hp) * B.p.d.moveRet, 0, 9)); }
      for (let i = 0; i < 10; i++) {
        const x = L.x0 + i * L.cell + 2, cw = L.cell - 4;
        c.fillStyle = 'rgba(255,240,210,.06)'; c.fillRect(x, y, cw, th);
        if (myCells.has(i)) { c.fillStyle = 'rgba(230,191,90,.28)'; c.fillRect(x, y, cw, th); c.fillStyle = '#e6bf5a'; c.fillRect(x, y, cw, 3); }
        if (foeCells.has(i)) { const pulse = 0.35 + Math.sin(time * 9) * 0.12; c.fillStyle = `rgba(214,72,63,${pulse})`; c.fillRect(x, y, cw, th); c.save(); c.beginPath(); c.rect(x, y, cw, th); c.clip(); c.strokeStyle = 'rgba(255,200,180,.55)'; c.lineWidth = 2; for (let k = -th; k < cw; k += 9) { c.beginPath(); c.moveTo(x + k, y + th); c.lineTo(x + k + th, y); c.stroke(); } c.restore(); }
        if (ghost.has(i)) { c.strokeStyle = '#ffffff'; c.setLineDash([5, 4]); c.lineWidth = 2; c.strokeRect(x + 1, y + 1, cw - 2, th - 2); c.setLineDash([]); }
        c.fillStyle = 'rgba(255,240,210,.45)'; c.font = `600 ${Math.max(10, h * 0.022)}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'top';
        if (i !== hp) c.fillText(String(Math.abs(i - hp)), x + cw / 2, y + th + 2);
      }
      // marca "!" sobre o rival que carrega golpe pesado (forma + cor + texto, nunca só cor)
      if (tele) { const hd = puppetOf('e'), px = hd.x, py = hd.y - hd.height - 26 + Math.sin(time * 10) * 3; c.fillStyle = '#14100d'; c.beginPath(); c.moveTo(px, py - 22); c.lineTo(px + 20, py + 12); c.lineTo(px - 20, py + 12); c.closePath(); c.fill(); c.fillStyle = '#ff6a4a'; c.beginPath(); c.moveTo(px, py - 17); c.lineTo(px + 15, py + 9); c.lineTo(px - 15, py + 9); c.closePath(); c.fill(); c.fillStyle = '#14100d'; c.font = '700 20px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', px, py + 2); }
    }
    /** As velas da Vigília no chão: a cera baixa a cada turno, a chama treme e o halo aquece o pé de quem está ali. */
    let halo = null;
    function drawCandles(c) {
      if (!disp.candles.length) return;
      if (!halo) { halo = AoB.canvas(96, 96); const o = halo.getContext('2d'), gr = o.createRadialGradient(48, 48, 4, 48, 48, 48); gr.addColorStop(0, 'rgba(255,214,130,.85)'); gr.addColorStop(0.45, 'rgba(255,170,70,.28)'); gr.addColorStop(1, 'rgba(255,150,40,0)'); o.fillStyle = gr; o.fillRect(0, 0, 96, 96); }
      for (const k of disp.candles) {
        const s = L.sc, x = candleX(k.side, k.cell), base = L.gy + 7 * s, hh = (9 + 13 * clamp(k.turns / 4, 0.15, 1)) * s, ww = 8 * s, top = base - hh;
        const fl = Math.sin(time * 13 + k.cell) * 0.12 + Math.sin(time * 23 + k.cell * 2) * 0.06, grow = clamp((time - k.born) * 4, 0, 1), fh = 13 * s * (1 + fl) * grow, fw = 4 * s * grow;
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55 + fl; const r = 34 * s * grow; c.drawImage(halo, x - r, top - r - 4 * s, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.fillStyle = '#f2e6c4'; c.strokeStyle = '#1f170f'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - ww / 2, base); c.lineTo(x - ww / 2, top); c.quadraticCurveTo(x, top - 2 * s, x + ww / 2, top); c.lineTo(x + ww / 2, base); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#d9c394'; c.fillRect(x + ww * 0.08, top + 1, ww * 0.34, hh - 2);
        c.fillStyle = '#ff9a2e'; c.beginPath(); c.moveTo(x - fw, top - 3 * s); c.quadraticCurveTo(x - fw, top - fh * 0.6, x + fl * 6, top - fh - 2 * s); c.quadraticCurveTo(x + fw, top - fh * 0.5, x + fw, top - 3 * s); c.quadraticCurveTo(x, top + s, x - fw, top - 3 * s); c.fill();
        c.fillStyle = '#ffe9a0'; c.beginPath(); c.ellipse(x, top - 4 * s, fw * 0.45, fh * 0.24, 0, 0, 6.283); c.fill();
      }
    }
    function drawTraps(c) {
      for (const t of B.traps) { const x = cellX(t.cell), y = L.gy + 8, s = L.sc * 8; c.fillStyle = t.owner === 'p' ? '#e6bf5a' : '#ff8a6a'; c.strokeStyle = '#14100d'; c.lineWidth = 2; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * s * 1.2 - s * 0.6, y + 4); c.lineTo(x + k * s * 1.2, y - s * 1.8); c.lineTo(x + k * s * 1.2 + s * 0.6, y + 4); c.closePath(); c.fill(); c.stroke(); } }
    }
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
