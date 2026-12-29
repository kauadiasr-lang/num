/* Regras base — atributos, estatísticas derivadas, XP, ouro e a construção de lutadores (herói e rivais).
 * Nada aqui toca o DOM: roda no Node (tests/verify.js e tests/bots.js usam exatamente este código). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  const LANE = 10;                 // casas da pista: 0..9
  // ligas por cidade (src/data/world.js D.cityLeagues): Porto 1–15, Clareira 20–35, Câmara de Fogo 40–55, Fosso 60–75
  const MAX_LEVEL = 75;
  const BARE = { id: 'bare', name: 'Punhos nus', slot: 'weapon', cls: 'fist', dmg: 6, range: [1, 1], acc: 0, crit: 0, stat: 'for', rule: null, tier: 0, icon: 'fist' };

  // escala global de dano: calibrada pelos bots para as lutas durarem ~8–16 turnos (antes eram 20–35, cansativas)
  const DMG_SCALE = 1.45; Game.DMG_SCALE = DMG_SCALE;
  Game.LANE = LANE; Game.MAX_LEVEL = MAX_LEVEL; Game.BARE = BARE;
  // Armadura contra nível (ligas por cidade, níveis até 75): a redução é K/(K+defesa). Com K fixo em 100, a defesa (atributo x3 +
  // armadura) cresce mais que o dano e uma luta no nível 60 durava 30–50 turnos (medido, scratch/ligas/scale.js). Até o nível 30
  // K fica em 100 (o equilíbrio medido de antes não muda); acima, cresce com o nível de quem BATE: o golpe de um herói mais
  // forte atravessa melhor a armadura de quem está abaixo.
  const envK = g.process && g.process.env && g.process.env.AOB_ARMK;
  Game.ARMOR_K = envK ? +envK : 6;
  Game.armorK = L => (L > 30 ? 100 + Game.ARMOR_K * (L - 30) : 100);
  // ritmo de subida. xpBase é a curva de antes; cada nível agora pede XP_PACE vezes isso (pedido do jogador: "a evolução ainda está
  // muito rápida, faça upar um pouco mais lento"). As fontes que pagam "uma fração de um nível" (treino, covil, jornada, pedidos:
  // Game.sideXp) contam essa fração sobre xpBase, e as lutas pagam o mesmo número de antes: assim TODA fonte fica 1/1,3 mais lenta
  // por igual (−23% de nível por ação), em vez de umas ficarem mais lentas e outras não. Os rivais estão calibrados por nível
  // (tests/tune.js), então a chance de vitória num nível não muda: só o tempo até chegar nele
  Game.XP_PACE = 1.3;
  Game.xpBase = L => Math.round(40 + 22 * L + 3 * L * L);
  Game.xpToNext = L => Math.round(Game.xpBase(L) * Game.XP_PACE);
  /** Quanto uma fração f da curva de antes vale de um nível de hoje, em % (o que os textos mostram: "25% de um nível"). */
  Game.lvlPct = f => Math.round(f / Game.XP_PACE * 100);
  /** Nível das peças (0 a 4) certo para um nível de herói: a categoria de força (D.leagues) cuja faixa cobre o nível. Antes era
   *  um a cada 6 níveis, com o 4 no 25; com o teto no 75, cada cidade nova abre o nível de peça seguinte (Porto 0–1, Clareira 2,
   *  Câmara de Fogo 3, Fosso 4). Todo oponente gerado (duelos, estrada, floresta, covis, provas) usa esta conta. */
  Game.tierOf = L => { const i = D.leagues.findIndex(l => L <= l.levels[1]); return i < 0 ? D.leagues.length - 1 : i; };
  /** Ouro de uma luta Normal no nível L: a base da categoria, crescendo de 0,8 a 1,4 ao longo da faixa dela. Antes a subida
   *  parava 6 níveis depois do começo da faixa (as faixas tinham 6 níveis); com faixas de 12 a 20 ela vai até o fim. */
  Game.goldAt = L => { const t = Game.tierOf(L), lg = D.leagues[t], span = Math.max(1, lg.levels[1] - lg.levels[0]);
    return [40, 110, 300, 750, 2000][t] * (0.8 + 0.6 * clamp((L - lg.levels[0]) / span, 0, 1)); };
  Game.attrBudget = L => 36 + 3 * (L - 1);
  Game.item = id => (id === 'bare' ? BARE : D.item(id));

  /** Distribui pontos pelo perfil de pesos: base 4 em cada, + bônus da origem, + o que sobra pelos pesos. */
  Game.statsFromProfile = function (profile, level, originId, cultureId) {
    const bonus = Game.originBonus ? Game.originBonus(originId, cultureId) : (D.origins[originId] || D.origins.humano).bonus, a = {};
    let used = 0; for (const k of D.attrs) { a[k] = 4 + (bonus[k] || 0); used += a[k]; }
    const extra = Math.max(0, Game.attrBudget(level) - used), wsum = D.attrs.reduce((s, k) => s + (profile[k] || 0), 0) || 1;
    let given = 0; for (const k of D.attrs) { const n = Math.floor(extra * (profile[k] || 0) / wsum); a[k] += n; given += n; }
    // sobras (arredondamento) vão para o atributo de maior peso
    let top = D.attrs[0]; for (const k of D.attrs) if ((profile[k] || 0) > (profile[top] || 0)) top = k; a[top] += extra - given;
    return a;
  };

  /** Soma os bônus passivos dos nós de estilo aprendidos (o que não é atributo vira flags em `pass`). */
  Game.passives = function (f) {
    const out = { attrs: {} };
    for (const id of f.nodes || []) {
      const n = D.styleNodes[id]; if (!n || !n.passive || n.style !== f.style) continue;      // só vale o estilo ativo
      for (const k in n.passive) {
        if (k === 'attrs') { for (const a in n.passive.attrs) out.attrs[a] = (out.attrs[a] || 0) + n.passive.attrs[a]; }
        else if (typeof n.passive[k] === 'number') out[k] = (out[k] || 0) + n.passive[k]; else out[k] = n.passive[k];
      }
    }
    return out;
  };

  /** Estatísticas derivadas do lutador (sem estados temporários; o combate soma o que for dinâmico). */
  Game.derive = function (f) {
    const pass = Game.passives(f), eq = f.equip || {};
    const W = Game.handWeapon(f), off = Game.item(eq.offhand), body = Game.item(eq.body), head = Game.item(eq.head), charm = Game.item(eq.charm);
    // os cinco espaços que vieram depois (luvas, calças, botas, arremesso, anel): saves e rivais antigos chegam sem eles
    const hands = Game.item(eq.hands), legs = Game.item(eq.legs), feet = Game.item(eq.feet), thrown = Game.item(eq.ranged), ring = Game.item(eq.ring);
    const at = {}; for (const k of D.attrs) at[k] = (f.attrs[k] || 0) + (pass.attrs[k] || 0) + ((off && off.attrs && off.attrs[k]) || 0);
    const rules = [];
    for (const it of [W, off, body, head, charm, hands, legs, feet, ring]) if (it && it.rule && Game.ITEM_RULES[it.rule]) rules.push({ id: it.rule, rt: it.tier || 0, item: it.id });
    // encantamento da arma (src/game/enchant.js): mais uma regra, com o nível da arma
    if (f.enchant && Game.ITEM_RULES['en_' + f.enchant]) rules.push({ id: 'en_' + f.enchant, rt: W.tier || 0, item: W.id, ench: true });
    // arma de osso do Rei da Cova (src/game/king.js) sem encantamento: a Praga do Rei fica no lugar dele
    else if (W.bone && Game.ITEM_RULES.osso_praga) rules.push({ id: 'osso_praga', rt: W.tier || 0, item: W.id, ench: true });
    // criatura (vampiro...) e, mais tarde, linhagem: a regra própria entra como as de item
    // lit: a Tocha de Guerra do oponente está acesa (src/game/arsenal.js) — a regra da criatura da noite some enquanto ela queimar
    if (f.creature && !f.lit && Game.ITEM_RULES['cr_' + f.creature]) rules.push({ id: 'cr_' + f.creature, rt: 0 });
    if (f.lineage && Game.ITEM_RULES['ln_' + f.lineage]) rules.push({ id: 'ln_' + f.lineage, rt: 0 });         // src/game/lineage.js
    // vertente (sublinhagem, src/game/sublineages.js): a regra dela vem por cima da linhagem de onde ela brotou
    if (f.sub && Game.ITEM_RULES['sl_' + f.sub]) rules.push({ id: 'sl_' + f.sub, rt: 0 });
    // efeitos que duram algumas lutas (cogumelo do Vale, sino do Mosteiro, frio do Posto...: src/game/regionverbs.js)
    for (const x of f.fx || []) if (Game.ITEM_RULES['fx_' + x]) rules.push({ id: 'fx_' + x, rt: 0 });
    if (f.blessed && Game.ITEM_RULES.bencao) rules.push({ id: 'bencao', rt: 0 });                                // Bênção da Floresta (src/game/forest.js)
    // cultura humana (src/game/cultures.js): o Portuário não tem regra de combate (a dele é a experiência, logo abaixo)
    const culture = D.cultureOf ? D.cultureOf(f.origin, f.culture) : null;
    if (culture && Game.ITEM_RULES['cu_' + culture.id]) rules.push({ id: 'cu_' + culture.id, rt: 0 });
    // Marcas de Guerra (src/game/trials.js): as que o herói está usando
    for (const id of f.marks || []) if (Game.ITEM_RULES['mk_' + id]) rules.push({ id: 'mk_' + id, rt: 0 });
    // runas (src/game/runes.js): rt é o grau (0..2). Sem `item`: valem também no arremesso (o Olho Fino é justamente do arremesso)
    for (const r of f.runes || []) if (Game.ITEM_RULES['ru_' + r.id]) rules.push({ id: 'ru_' + r.id, rt: r.g | 0, rune: true });
    // regras próprias de um oponente único (o Rei da Cova: src/game/king.js) — vêm do def, não de peça, linhagem ou criatura
    for (const id of f.xrules || []) if (Game.ITEM_RULES[id]) rules.push({ id, rt: 0 });
    const origin = D.origins[f.origin] || {};
    const m = { dodge: 0, acc: 0, crit: 0, pierce: 0, rangeMax: 0, rangeMaxLong: 0, extraAct: 0, goldMul: 0, xpMul: 0, guardBonus: 0, critDmg: 0, critTakenMul: 0, moveRet: 0, moveAdv: 0, magicMul: 0, stunOnce: 0,
      // das peças novas (src/game/itemrules.js): quebra de guarda, aparo, arremessos, crítico preparado, guarda ao segurar, impulso,
      // pé ancorado, pulo para trás, chão firme e as regras de feitiço dos anéis
      breach: 0, parry: 0, throwsBonus: 0, throwRange: 0, primeCrit: 0, holdGuard: 0, charge: 0, noPull: 0, heavyTakenMul: 0, hop: 0, slowImmune: 0, pinShort: 0,
      firstSpellFree: 0, holdMana: 0, bloodMana: 0, spellRange: 0, oath: 0 };
    for (const r of rules) {
      const def = Game.ITEM_RULES[r.id]; if (!def || !def.mods) continue;
      const mm = typeof def.mods === 'function' ? def.mods(r.rt) : def.mods;          // a regra pode crescer com o nível da peça
      for (const k in mm) m[k] = (m[k] || 0) + mm[k];
    }
    const passive = culture ? culture.passive : origin.passive;            // humano: a passiva é a da cultura
    if (passive && passive.id === 'adaptavel') m.xpMul += 0.10;
    if (passive && passive.id === 'pes_de_folha') m.moveRet += 1;
    const armor = ((body && body.armor) || 0) + ((head && head.armor) || 0) + ((off && off.armor) || 0) + ((hands && hands.armor) || 0) + ((legs && legs.armor) || 0) + ((feet && feet.armor) || 0);
    const range = W.range.slice(); range[1] += m.rangeMax + (range[1] >= 4 ? m.rangeMaxLong : 0);
    const shooter = !W.dry && (W.cls === 'bow' || W.cls === 'xbow');      // arco e besta com munição: o tiro (sem munição, é porrete)
    const stat = W.stat || 'for';
    const d = {
      at, W, off, body, head, charm, hands, legs, feet, ring, rules, m, armor, range, stat,
      // a arma secundária (#116) não vale nada enquanto está nas costas: nem regra, nem dano. Fica aqui só para a interface e a IA
      alt: Game.item(eq.alt) || null,
      // arremesso: o dano é o da peça + Precisão (a mão que mira), não o da arma; alcance e quantidade crescem com as luvas certas
      // a pistola (src/game/regiontools.js): um tiro só (luva nenhuma dá outro), dano pelo nível de quem atira, falha na chuva (wet)
      thr: thrown ? { id: thrown.id, kind: thrown.kind, name: thrown.name, range: [thrown.range[0], thrown.range[1] + m.throwRange], uses: thrown.single ? 1 : thrown.uses + m.throwsBonus, wet: !!thrown.wet,
        atk: ((thrown.gun && Game.gunBase ? Game.gunBase(f.level) : thrown.dmg) + (at.pre || 0) * 1.3) * DMG_SCALE, pierce: thrown.pierce || 0, acc: thrown.acc || 0, status: thrown.status || [] } : null,
      hpMax: Math.round(50 + 14 * f.level + at.def * 5 + at.for * 1.5 + (f.hpBonus || 0)),
      mpMax: Math.round(20 + at.int * 3 + f.level * 2 + ((off && off.mp) || 0)),
      mpRegen: 2 + at.int * 0.12,
      dodge: at.agi * 1.1 + ((body && body.dodge) || 0) + ((legs && legs.dodge) || 0) + ((feet && feet.dodge) || 0) + m.dodge,
      def: at.def * 3 + armor,
      acc: 88 + at.pre * 1.2 + (W.acc || 0) + m.acc,
      crit: 5 + at.sor * 0.7 + at.pre * 0.3 + (W.crit || 0) + m.crit,
      atk: ((W.dmg || 0) + (at[stat] || 0) * 1.3) * DMG_SCALE,
      spellBase: (6 + f.level * 1.4 + at.int * 1.6) * DMG_SCALE,
      guardRed: 0.5 + ((off && off.guardBonus) || 0) + m.guardBonus + (pass.guardBonus || 0),
      moveAdv: 2 + m.moveAdv, moveRet: 2 + m.moveRet + (shooter || W.cls === 'spear' ? 1 : 0),   // armas de distância recuam 3: sem isso é impossível "atirar e sair" (todos andam 2)
      pass, isShield: !!(off && off.kind === 'shield'), isBow: W.cls === 'bow' && !W.dry,
      // fraquezas: criaturas da noite e linhagens sofrem +25% do elemento oposto (D.weakness)
      // a vertente pode mudar a fraqueza herdada (a Brasa deixa de temer o fogo; o Morto-Vivo passa a temer): src/game/sublineages.js
      weak: (Game.subWeak ? Game.subWeak(f, (D.weakness && D.weakness[f.creature || (f.lineage && D.lineages && D.lineages[f.lineage] && D.lineages[f.lineage].creature)]) || []) : (D.weakness && D.weakness[f.creature || (f.lineage && D.lineages && D.lineages[f.lineage] && D.lineages[f.lineage].creature)]) || []),
    };
    return d;
  };

  // ---------- construção de lutadores ----------
  const baseFighter = (side, o) => ({ side, name: o.name, level: o.level, origin: o.origin, culture: o.culture || null, attrs: o.attrs, equip: o.equip, style: o.style || null, nodes: o.nodes || [], skills: o.skills || [], look: o.look || null,
    pos: side === 'p' ? 2 : 7, hp: 0, mp: 0, res: 0, stored: 0, status: {}, cd: {}, guard: false, charging: null, flags: {}, bag: o.bag || {}, ai: o.ai || null, dmgMul: o.dmgMul || 1, hpMul: o.hpMul || 1, defMul: 1, aggr: 0, onHitStatus: null, id: o.id || null, champion: !!o.champion, phases: o.phases || [] });
  /** A arma que está NA MÃO agora, como a conta da luta a vê: punhos se o Chicote a arrancou; porrete se o arco/besta ficou sem
   *  munição; a peça única com o dano do nível de quem segura. (src/game/arsenal.js monta o porrete e as peças únicas.) */
  Game.handWeapon = function (f) {
    const W = Game.item(f.equip && f.equip.weapon) || BARE;
    if (f.disarmed) return BARE;
    if (f.dry && D.ammoOf(W) && Game.dryClub) return Game.dryClub(W);
    if (W.scale) return Object.assign({}, W, { dmg: Math.max(W.dmg, Math.round(D.weaponDmg[Game.tierOf(f.level || 1)] * W.scale)) });
    return W;
  };
  /** Refaz a conta no meio da luta (troca de arma, arma arrancada, munição acabou, fase de chefe) sem mexer no resto: a vida que
   *  falta continua faltando, a mana não passa do teto, a esquiva perdida para a fadiga continua perdida e as regras do LUGAR
   *  (covil, subregião, presságio, aliado — empurradas pela cena, place: true) continuam valendo. */
  Game.rederive = function (f) {
    const old = f.d, lost = old.hpMax - f.hp, keep = old.rules.filter(r => r.place);
    f.d = Game.derive(f); f.d.hpMax = Math.round(f.d.hpMax * f.hpMul); f.hp = Math.max(1, f.d.hpMax - lost); f.mp = Math.min(f.mp, f.d.mpMax);
    for (const r of keep) if (!f.d.rules.some(x => x.id === r.id)) f.d.rules.push(r);
    if (f.dodgeK) f.d.dodge *= f.dodgeK;
    return f;
  };
  Game.finalize = function (f) { f.d = Game.derive(f); f.d.hpMax = Math.round(f.d.hpMax * f.hpMul); f.hp = f.hp > 0 ? Math.min(f.hp, f.d.hpMax) : f.d.hpMax; f.mp = f.mp > 0 ? Math.min(f.mp, f.d.mpMax) : f.d.mpMax; return f; };

  Game.fighterFromHero = function (hero) {
    const f = baseFighter('p', { name: hero.name, level: hero.level, origin: hero.origin, culture: hero.culture || null, attrs: AoB.clone(hero.attrs), equip: AoB.clone(hero.equipment), style: hero.styleId, nodes: (hero.styleNodes || []).slice(), skills: Game.loadoutOf(hero), look: hero.look, bag: AoB.clone(hero.inventory || {}) });
    f.hp = 0; f.mp = 0; f.rested = !!(hero.rested > 0);
    f.enchant = Game.enchantOf ? Game.enchantOf(hero, hero.equipment.weapon) : null;
    f.altEnchant = Game.enchantOf && hero.equipment.alt ? Game.enchantOf(hero, hero.equipment.alt) : null;   // vai para a mão na troca (Game.Combat: swap)
    f.runes = Game.heroRunes ? Game.heroRunes(hero) : [];
    f.lineage = hero.lineage || null; f.linNodes = (hero.linNodes || []).slice(); f.blessed = (hero.blessed || 0) > 0;
    f.sub = hero.sub || null; f.fx = (hero.fx || []).map(x => x.id);
    f.vowRule = Game.vowRule ? Game.vowRule(hero) : null;          // voto do Juramentado: trava uma ação, como as Provas (src/game/combat.js)
    f.basics = (D.basics || []).slice();                           // Fuga, Salto e Recarregar: todo herói já sabe (#117)
    f.marks = (hero.trials && hero.trials.marks || []).slice();
    f.xrules = Game.heroXrules ? Game.heroXrules(hero) : [];        // maldições que duram dias (a Mordida Real do Rei da Cova, src/game/king.js)
    f.dawned = !!(hero.dawned && hero.lineage === 'luz');               // Vigília despertada pelo Cálice de Seraphiel (src/game/wrath.js): a Chama vai até 8
    // quem poupa (src/game/vigil.js): cada rival poupado vale +1 de agilidade, mesmo acima do teto
    f.spared = Game.spared ? Game.spared(hero) : 0; if (f.spared) f.attrs.agi += f.spared * Game.VIGIL.AGI;
    Game.finalize(f);
    return Game.applyVitals ? Game.applyVitals(f, hero) : f;      // a vida que sobrou da última luta e o cansaço (src/game/vitals.js)
  };
  /** def pode ser um rival de AoB.Data.rivals ou um oponente gerado (mesmo formato). */
  // Bolsa do oponente da arena (rivais da escada e duelos): poções pela liga. O mago leva também um tônico de mana. Os outros
  // (estrada, floresta, vampiros, provas) não levam nada, a não ser que tragam def.bag. Medido com os bots: com a proposta
  // inicial (até 3 grandes na Lendária) a poção, que cura uma fração da vida MÁXIMA, rendia demais nos tanques (a grande do Titã
  // curava 873) e a luta do bot hábil ia a 47 turnos; com no máximo 2 médias, a luta volta para perto do teto do tuner
  const FOE_POT = ['pot_hp_s', 'pot_hp_s', 'pot_hp_s', 'pot_hp_m', 'pot_hp_m'], FOE_POT_N = [1, 1, 2, 2, 2];
  Game.foeBag = function (def) {
    const bag = foeItems(def);
    // vampiro e morto-vivo não bebem poção comum (src/game/alchemy.js): nem levam uma — senão viraria espólio certo para o jogador
    if (def.lineage === 'sangue' || def.creature === 'vampiro' || def.sub === 'zumbi') for (const id in bag) if (D.consumables[id] && D.consumables[id].pocao) delete bag[id];
    return bag;
  };
  function foeItems(def) {
    if (def.bag) return Object.assign({}, def.bag);
    const rival = !!(D.rivals && D.rivals[def.id] && !def.quick);
    if (!rival && !def.quick) return {};
    const tier = clamp(def.league || 0, 0, 4), n = rival ? FOE_POT_N[tier] : ({ duel_easy: 0, duel_normal: 1, duel_hard: 2 })[def.id] || 0;   // league: a categoria de força (0..4)
    const bag = {}; if (n) bag[FOE_POT[tier]] = n;
    if (def.ai === 'mago' && (rival || def.id === 'duel_hard')) bag.pot_mp_s = 1;
    return bag;
  }
  Game.fighterFromFoe = function (def) {
    // rival da linhagem do Sangue (Krag): árvore sorteada pelo id, igual em todo save (a liga é a mesma para todos)
    if (Game.foeTree && def.lineage === 'sangue' && !def.linNodes && D.rivals && D.rivals[def.id]) def = Game.foeTree(null, Object.assign({}, def, { skills: def.skills.slice() }), 'sangue', def.id);
    const attrs = def.attrs || Game.statsFromProfile(def.profile, def.level, def.origin, def.culture);
    const f = baseFighter('e', { id: def.id, name: def.name, level: def.level, origin: def.origin, culture: def.culture || null, attrs, equip: { weapon: def.weapon, offhand: def.offhand, body: def.body, head: def.head, hands: def.hands || null, legs: def.legs || null, feet: def.feet || null, ranged: def.ranged || null, ring: def.ring || null, charm: def.charm || null,
        // arma secundária: a do def (rivais escolhidos à mão) ou a que o montador sorteia pela força (src/game/arsenal.js); null = nenhuma
        alt: def.alt !== undefined ? def.alt : (Game.autoAlt ? Game.autoAlt(def) : null) }, style: def.style || null,
      nodes: def.nodes || (def.style ? D.styles[def.style].tree.map(n => n.id) : []), skills: def.skills.slice(), look: def.look, ai: def.ai, dmgMul: def.dmgMul, hpMul: def.hpMul, champion: def.champion, phases: def.phases || [], bag: Game.foeBag(def) });
    f.hpBonus = 0; f.enchant = def.enchant || null; f.altEnchant = def.altEnchant || null; f.creature = def.creature || null; f.runes = (def.runes || []).slice();
    // linhagem do rival (o druida da Clareira é da Natureza, a xamã do Fosso das Sombras): só o dom da linhagem (a regra ln_*), sem nós
    f.lineage = def.lineage || null; f.linNodes = (def.linNodes || []).slice();
    f.sub = def.sub || null;          // guardião de rito de vertente (src/game/sublineages.js): a regra sl_* vem com ele
    f.mind = Game.mindOf ? Game.mindOf(def) : null;                                     // nível de inteligência de batalha (src/game/mind.js)
    f.basics = Game.basicsOfFoe ? Game.basicsOfFoe(def, f.mind) : [];
    f.xrules = (def.rules || []).slice(); f.minionCfg = def.minions || null;   // o Rei da Cova: regra própria e os súditos (src/game/king.js)
    { const sig = Game.signatureOf && Game.signatureOf(def); if (sig) f.xrules.push(sig); }   // a assinatura do chefe (src/game/signatures.js)
    return Game.finalize(f);
  };

  // ---------- recompensas ----------
  Game.rewardFor = function (hero, foeDef, B) {
    const L = foeDef.level, diff = clamp(1 + 0.08 * (L - hero.level), 0.4, 1.6);
    const baseXp = 18 + 9 * L + 0.9 * L * L;
    const ruleMods = Game.derive({ level: hero.level, attrs: hero.attrs, equip: hero.equipment, style: hero.styleId, nodes: hero.styleNodes, origin: hero.origin, culture: hero.culture }).m;
    const xp = Math.round(baseXp * diff * (foeDef.reward ? foeDef.reward.xp : 1) * (1 + ruleMods.xpMul) * (hero.rested > 0 ? 1.1 : 1) * (foeDef.quickXp || 1));
    // rival da escada: o ouro vem do nível dele (Game.goldAt) vezes o peso da luta (campeão, chefe da cidade, Imperador). Antes cada
    // rival tinha o ouro escrito à mão; com os rivais mudando de liga e de nível, o número escrito ficava errado
    const RW = foeDef.reward, goldBase = RW && RW.gold != null ? RW.gold
      : Math.round(Game.goldAt(L) * (RW && RW.goldMul ? RW.goldMul : D.rivals && D.rivals[foeDef.id] && !foeDef.quick ? (foeDef.final ? 6 : foeDef.boss ? 4 : foeDef.champion ? 2.6 : 1.3) : 1) * (foeDef.quickGold || 1));
    const gold = Math.round(goldBase * (1 + ruleMods.goldMul) * (1 + ((hero.attrs.sor || 0) * 0.004)));
    return { xp, gold };
  };
  // derrota custa 5% do ouro, mas nunca esvazia a bolsa de quem está começando: abaixo de 60 de ouro não se perde nada (sem espiral de pobreza)
  Game.lossPenalty = hero => (hero.gold < 60 ? 0 : Math.min(hero.gold, Math.round(hero.gold * 0.05)));

  /** Aplica XP: sobe de nível quantas vezes couber. Retorna lista de níveis ganhos (para a tela de resultado). */
  Game.gainXp = function (hero, xp) {
    const levels = []; hero.xp += xp;
    while (hero.level < MAX_LEVEL && hero.xp >= Game.xpToNext(hero.level)) {
      hero.xp -= Game.xpToNext(hero.level); hero.level++; hero.unspent += 3; hero.stylePoints += 1; levels.push(hero.level);
      if (hero.lineage) hero.linPoints = (hero.linPoints || 0) + 1;          // a linhagem cresce com o herói depois de despertada
    }
    if (hero.level >= MAX_LEVEL) hero.xp = Math.min(hero.xp, Game.xpToNext(MAX_LEVEL) - 1);
    return levels;
  };
})(typeof window !== 'undefined' ? window : globalThis);
