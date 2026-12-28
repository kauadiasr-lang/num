/* Vigília, parte 2: o rito que atravessa a noite e o Presente do Poupador. Puro (roda no Node: tests/verify.js).
 *
 * Pedido do jogador: "o rito começa ao anoitecer e você protege uma chama contra três ondas de sombras", "o sol nasce no templo e
 * Seraphiel desce", e a recompensa bônus: "a arma principal do jogador recebe uma textura sagrada e fica com uma runa escrito
 * Presente do Poupador, que faz com que você dê a opção pro seu inimigo desistir, quanto menor a vida dele maior a chance de
 * aceitar (faça uma chance baixa); cada inimigo poupado aumenta a agilidade (mesmo que já esteja na máxima) e o dano contra
 * criaturas sombrias (essas não podem ser poupadas)". Na arma transformada o único encantamento proibido é o profano, e quem já o
 * tinha passa para o de luz (Bênção Solar).
 *
 * Decisões daqui, e o porquê:
 *  - as quatro lutas são lutas separadas, ligadas pela cena (a vida e a chama passam de uma para outra): o motor de combate
 *    continua um contra um, sem trocar de inimigo no meio de uma ação;
 *  - a chama tem 3 pavios e só perde um pelo Sopro Frio, avisado um turno antes: Guardar protege, Atordoar interrompe;
 *  - Poupar gasta o turno e tem recarga, para não ser um botão que se aperta de graça até dar certo;
 *  - o bônus dos poupados é do herói, não da arma: não se perde trocando de arma. Já o botão de poupar pede a arma na mão. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;

  const K = Game.VIGIL = { GIFT: 'pg_', FLAME: 3, WAVES: 4, BREATH: 0.2, SPARE_CD: 2, AGI: 1, DARK_DMG: 0.02, SPARE_MIN: 0.01, SPARE_GAIN: 0.24 };

  // ---------- a arma consagrada ----------
  const baseItem = D.item, cache = {};
  const BLURB = 'A luz tocou a sua arma no amanhecer. Na lâmina, uma runa: Presente do Poupador. Na luta, oferece ao rival a chance de desistir (menos vida, mais chance). Aceita qualquer encantamento, menos o Pacto Sombrio. Não se vende.';
  /** A peça de uma id 'pg_…' (cópia consagrada de uma arma, montada uma vez), ou null. */
  Game.giftItem = function (id) {
    if (typeof id !== 'string' || !id.startsWith(K.GIFT)) return null;
    if (cache[id]) return cache[id];
    const base = baseItem(id.slice(K.GIFT.length));
    if (!base || base.slot !== 'weapon' || base.bone || base.gift) return null;
    return (cache[id] = Object.assign({}, base, { id, name: `${base.name} do Poupador`, gift: true, giftOf: base.id, rarity: 'legend', excl: true, relic: true, blurb: `${base.name}, consagrada. ${BLURB}` }));
  };
  D.item = id => baseItem(id) || Game.giftItem(id);

  const owned = h => h.bag.concat(Object.values(h.equipment).filter(Boolean), (h.bank && h.bank.vault) || []);
  // 'pg_' é a consagrada; 'ca_' é a mesma depois de vencer o Rei da Cova (Cova e Aurora, src/game/wrath.js): as duas poupam
  Game.isGift = id => /^(pg|ca)_/.test(String(id || ''));
  Game.giftOwned = hero => owned(hero).find(Game.isGift) || null;
  /** A arma que receberia a luz agora: a da mão, se não for o punho nem o osso do Rei (a cova e a luz não se misturam). */
  Game.giftTarget = function (hero) {
    const id = hero.equipment.weapon, it = id && D.item(id);
    return it && it.slot === 'weapon' && !it.bone && !it.gift ? it : null;
  };
  /** O Presente: a arma da mão vira a versão consagrada, levando o encantamento (profano vira sagrado) e a runa.
   *  → { id, from, turned } | { pending: true } (sem arma que possa receber) | { already: true } */
  Game.grantGift = function (state) {
    const h = state.hero;
    if (Game.giftOwned(h)) { h.gift = 'given'; return { already: true, id: Game.giftOwned(h) }; }
    const it = Game.giftTarget(h); if (!it) { h.gift = 'pending'; return { pending: true }; }
    const from = it.id, id = K.GIFT + from, en = h.enchants && h.enchants[from], rune = h.runes && h.runes[from];
    h.equipment.weapon = id; h.gift = 'given';
    if (en) h.enchants[id] = en === 'profano' ? 'sagrado' : en;
    if (rune) h.runes[id] = Object.assign({}, rune);
    if (Game.forgetItem) Game.forgetItem(h, from);
    if (state.codex && !state.codex.items.includes(id)) state.codex.items.push(id);
    return { id, from, turned: en === 'profano' };
  };

  // ---------- poupar ----------
  /** O botão aparece? Só com a arma consagrada na mão (trocada para as costas ou arrancada, não). */
  Game.spareShown = (B, f) => f.side === 'p' && !f.disarmed && !(B.foeDef && B.foeDef.noMercy) && !!(f.equip && Game.isGift(f.equip.weapon));      // noMercy: Seraphiel em fúria
  /** Chance de o rival aceitar: baixa de propósito. Vida cheia 1%, metade 7%, um quinto 16%, um décimo 20%; chefe e campeão, metade. */
  Game.spareChance = function (B) {
    const t = B.e, miss = clamp(1 - t.hp / t.d.hpMax, 0, 1), def = B.foeDef || {};
    const c = (K.SPARE_MIN + K.SPARE_GAIN * miss * miss) * (def.mercy || 1);      // mercy: no Céu a piedade vale o dobro (src/game/heaven.js)
    return t.champion || def.boss || def.final ? c / 2 : c;
  };
  Game.spareLegal = function (B, f) {
    const def = B.foeDef || {};
    if (!Game.spareShown(B, f)) return { ok: false, why: 'Só com o Presente do Poupador na mão' };
    if (Game.isDark(B.e)) return { ok: false, why: 'Criaturas sombrias não podem ser poupadas' };
    if (def.grant || def.subGrant || def.vigil) return { ok: false, why: 'Isto é um rito: só vencendo' };
    if ((f.cd.spare || 0) > 0) return { ok: false, why: `Recarga: ${f.cd.spare} turno(s)` };
    return { ok: true, chance: Game.spareChance(B) };
  };
  Game.spared = hero => Math.max(0, (hero && hero.spared) | 0);
  Game.onSpared = function (state, rewards) {
    state.hero.spared = Game.spared(state.hero) + 1;
    if (rewards) rewards.spared = state.hero.spared;
  };
  RULES.poupados = { name: 'Poupados', desc: () => `Cada inimigo poupado: +${K.AGI} de agilidade e +${Math.round(K.DARK_DMG * 100)}% de dano contra criaturas sombrias.`,
    modDamage(c) { const n = c.f.spared || 0; return n && Game.isDark(c.t) ? 1 + K.DARK_DMG * n : 1; } };
  const baseX = Game.heroXrules;
  Game.heroXrules = hero => (baseX ? baseX(hero) : []).concat(Game.spared(hero) ? ['poupados'] : []);

  // ---------- o rito: três sombras e o anjo ----------
  D.skills.vg_snuff = { id: 'vg_snuff', name: 'Sopro Frio', icon: 'moon', kind: 'buff', heavy: true, snuff: true, cd: 3, cost: {}, range: 'weapon', mult: 0, hits: 1, status: [], tags: [], enemyOnly: true,
    tell: 'A sombra puxa o ar para apagar a chama!', desc: 'Tenta apagar a chama do rito. Guardar protege; atordoar interrompe.' };
  RULES.vigia = { name: 'Contra a chama', desc: () => 'De tempos em tempos puxa o ar para apagar a chama do rito. Guardar protege a chama; atordoar interrompe.',
    onStart(c) { c.f.cd.vg_snuff = 2; } };            // o primeiro sopro sai no 2º turno dela: dá tempo de ver a chama
  /** O Sopro saiu: guardando, a chama aguenta; senão perde um pavio, e sem pavio o rito acaba. */
  Game.vigilSnuff = function (B) {
    const rite = B.foeDef && B.foeDef.vigil && B.foeDef.vigil.rite; if (!rite) return;
    if (B.p.guard) { B.emit({ t: 'rite_flame', what: 'held', value: rite.flame, max: K.FLAME }); return; }
    rite.flame = Math.max(0, rite.flame - 1);
    B.emit({ t: 'rite_flame', what: 'lost', value: rite.flame, max: K.FLAME });
    if (!rite.flame) { B.flameOut = true; B.endFight('lose'); }
  };

  const SHADE = { skin: '#211c30', hair: '#0d0a14', tint: '#1a1530', plume: '#34285a', beard: 0, shade: true };
  Game.VIGIL_SHADE = SHADE;          // a mesma sombra ronda a praça (src/scenes/ronda.js)
  const WAVES = [
    { name: 'Sombra Rasteira', title: 'Primeira onda', hour: 19.6, origin: 'elfo', w: 'dagger', ai: 'duelista', skills: ['vg_snuff', 'deep_cut', 'feint'],
      profile: { for: 2, agi: 4, def: 1, pre: 3, int: 1, sor: 2 }, hp: 0.55, dmg: 0.7, look: { sex: 'm', hairStyle: 1, scale: 0.96 },
      intro: 'O sol afunda atrás das colunas. Uma sombra se descola do chão e olha para a sua chama.' },
    { name: 'Carpideira', title: 'Segunda onda', hour: 23.5, origin: 'humano', w: 'staff', ai: 'tatico', skills: ['vg_snuff', 'sb_fear', 'sb_silence'],
      profile: { for: 1, agi: 2, def: 2, pre: 3, int: 4, sor: 1 }, hp: 0.6, dmg: 0.7, look: { sex: 'f', hairStyle: 27, scale: 1 },
      intro: 'Meia-noite. O choro dela chega antes do corpo.' },
    { name: 'O Apagador', title: 'Terceira onda', hour: 3, origin: 'orc', w: 'hammer', ai: 'bruto', skills: ['vg_snuff', 'power_strike', 'shoulder_charge'],
      profile: { for: 4, agi: 1, def: 4, pre: 2, int: 1, sor: 1 }, hp: 0.7, dmg: 0.75, look: { sex: 'm', hairStyle: 2, scale: 1.12 },
      intro: 'A hora mais escura. Ele não quer você: quer a luz.' },
  ];
  /** A luta n (1 a 4) do rito. `rite` é o mesmo objeto nas quatro: guarda os pavios que sobraram. */
  Game.vigilWave = function (state, rite, n) {
    const hero = state.hero, level = Math.min(Game.MAX_LEVEL, hero.level), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    const base = { id: 'vigil_' + n, quick: true, champion: false, vigil: { wave: n, of: K.WAVES, rite }, league: tier, level, reward: null, quickGold: 0, quickXp: 0,
      offhand: null, head: null, place: 'temple', night: false, weatherClear: n === K.WAVES };
    if (n < K.WAVES) {
      const W = WAVES[n - 1];
      return Object.assign(base, { name: W.name, title: W.title, hour: W.hour, creature: 'sombra', origin: W.origin, weapon: `w_${W.w}_${tier}`, body: null, profile: W.profile,
        skills: W.skills.slice(), ai: W.ai, rules: ['vigia'], hpMul: +(W.hp * (1 + 0.25 * ramp)).toFixed(2), dmgMul: +(W.dmg * (1 + 0.15 * ramp)).toFixed(2),
        look: Object.assign({}, SHADE, W.look), intro: W.intro });
    }
    // o anjo do amanhecer: sem cura (com ela, um herói de defesa empatava no teto de rodadas e perdia o rito; medido com robôs)
    return Object.assign(base, { name: 'Seraphiel', title: 'Anjo do Amanhecer', champion: true, hour: 5, creature: 'luz', origin: 'elfo',
      grant: 'luz', quickGold: 1.6, quickXp: 1.8, weapon: `w_spear_${tier}`, body: `b_light_${tier}`, profile: { for: 3, agi: 3, def: 3, pre: 3, int: 3, sor: 1 },
      skills: ['l_smite', 'l_blind'], ai: 'duelista', hpMul: +(1 + 0.45 * ramp).toFixed(2), dmgMul: +(1 + 0.35 * ramp).toFixed(2),
      phases: [{ at: 0.5, banner: 'ASAS ABERTAS', sub: 'Seraphiel se cerca de luz: barreira e Santuário', apply: { self: [{ id: 'ward', turns: 2 }], barrier: 0.15 } }],
      look: { sex: 'f', skin: '#f3e6d6', hair: '#f6eed0', tint: '#e9e2cf', plume: '#f2c94c', hairStyle: 28, beard: 0, scale: 1.05, angel: 'serafim' },
      intro: 'O sol nasce atrás do templo. Ela desce com a luz no lugar do rosto.', defeat: 'Você guardou a chama. Agora guarde os outros.' });
  };
  Game.vigilRite = state => ({ flame: K.FLAME, redo: state.hero.lineage === 'luz' });
  /** Quem já é da Vigília (de antes) refaz o rito uma vez pelo Presente, sem pagar Essências. */
  Game.canRedoVigil = function (state) {
    const h = state.hero;
    if (h.lineage !== 'luz') return { ok: false, why: 'Só quem jurou a Vigília.' };
    if (h.gift || Game.giftOwned(h)) return { ok: false, why: 'O Presente já é seu.' };
    return { ok: true };
  };
  /** Entre uma onda e outra: as velas acesas aquecem (+20% da vida). Mana e recargas começam cheias, como em qualquer luta. */
  Game.vigilBreath = function (state, B) {
    const end = B.p.hp / B.p.d.hpMax;
    state.hero.hpf = +clamp(end + K.BREATH, 0.05, 1).toFixed(4);
    return state.hero.hpf;
  };
  /** O rito acabou (vencido ou não): o relógio vai para as 6 h. Uma vigília é uma noite sem dormir, e conta como tal. */
  Game.vigilDawn = function (state) {
    const h = ((6 - state.world.time) % 24 + 24) % 24;
    if (h > 0) Game.advanceTime(state, h, { fight: true });
    state.world.time = 6;
  };

  // ---------- save ----------
  Game.sanitizeVigil = function (out, raw) {
    const n = Math.round(Number(raw.spared) || 0); if (n > 0) out.spared = Math.min(9999, n);
    if (raw.gift === 'pending' || raw.gift === 'given') out.gift = raw.gift;
    // a arma consagrada não guarda Pacto Sombrio (save editado à mão): vira Bênção Solar
    for (const id in out.enchants || {}) if (Game.isGift(id) && out.enchants[id] === 'profano') out.enchants[id] = 'sagrado';
  };
})(typeof window !== 'undefined' ? window : globalThis);
