/* Montagem dos inimigos gerados (duelos, estrada, covis, regiões, jornadas, cartazes, torneio) conforme a inteligência
 * (src/game/mind.js).
 *
 *   Selvagem e Social  montam errado: parte dos pontos vai para um atributo que a arma não usa (o orc de machado que sobe Inteligência),
 *                      e o Social às vezes ainda leva o feitiço que não sabe usar. Quanto maior o nível, mais pontos jogados fora.
 *   Inteligente        escolhe um jeito de lutar que combina com o povo e com a arma: atributos, técnicas e luvas.
 *   Gladiador          o mesmo, até o fim: calças, botas, amuleto, encantamento e um item para usar na hora certa.
 *
 * Tendência, não repetição: cada povo e cada arma puxam para um estilo (o orc de machado costuma ser Berserk), que sai em pouco mais da
 * metade das vezes; o resto se divide pelos outros que também combinam. O sorteio sai do nome da pessoa, à parte dos outros sorteios do
 * jogo: a mesma pessoa tem sempre a mesma montagem, e nenhum save muda de rival. Rivais da escada, chefes, provas e ritos são montados
 * à mão e não passam por aqui. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game;

  /* cls e race: o peso de cada arma e de cada povo no estilo (povo fora da lista: 1). prof: atributos. sk: técnicas na ordem de
   * preferência. As listas de peças são sorteadas; repetir um nome na lista o deixa mais comum. */
  const B = D.builds = {
    executor:   { name: 'Executor', icon: 'axe', say: 'Força e sorte para acabar com a luta em um golpe só.', cls: { axe: 5, hammer: 4, sword: 2 }, race: { orc: 1.3, humano: 1.2 }, ai: 'bruto', prof: { for: 5, sor: 3, pre: 2, def: 2, agi: 1 },
      sk: ['power_strike', 'shoulder_charge', 'warcry'], body: 'medium', hands: ['manoplas', 'manoplas', 'esgrima'], legs: ['calcas', 'grevas'], feet: ['sandalias', 'cravadas'], charm: ['c_dado', 'c_chifre', 'c_pedra'], ench: ['fogo', 'raio', 'fogo'], bag: ['elx_forca', 'bomb'] },
    berserk:    { name: 'Berserk', icon: 'flame', say: 'Quanto mais ferido, mais forte. É o sangue orc usado de propósito.', cls: { axe: 4, fist: 4, hammer: 2 }, race: { orc: 3, humano: 0.4, anao: 0.5, elfo: 0.1 }, ai: 'bruto', prof: { for: 5, def: 3, agi: 2, pre: 1, sor: 1 },
      sk: ['warcry', 'power_strike', 'bull_charge'], body: 'medium', hands: ['manoplas'], legs: ['calcas', 'saiote'], feet: ['sandalias', 'cravadas'], charm: ['c_gota', 'c_chifre'], ench: ['sangue', 'sangue', 'fogo'], bag: ['elx_forca', 'xp_rum'] },
    muralha:    { name: 'Muro de Ferro', icon: 'shield', say: 'Defesa primeiro: aguenta, apara e cobra no Revide.', cls: { sword: 4, hammer: 4, axe: 2 }, race: { anao: 3, humano: 1, elfo: 0.2, orc: 0.6 }, ai: 'cauteloso', shield: true, prof: { def: 5, for: 4, pre: 2, sor: 1 },
      sk: ['bash', 'power_strike', 'shoulder_charge'], body: 'heavy', hands: ['bracadeiras'], legs: ['saiote', 'grevas'], feet: ['cravadas'], charm: ['c_pedra', 'c_cadeia', 'c_semente'], ench: ['gelo', 'sagrado'], bag: ['elx_pedra', 'scroll_barrier'] },
    sangrador:  { name: 'Sangrador', icon: 'drop', say: 'Agilidade e precisão para abrir feridas e deixar o tempo trabalhar.', cls: { dagger: 6, sword: 2, axe: 1 }, race: { elfo: 1.5, humano: 1.2, anao: 0.3, orc: 0.6 }, ai: 'duelista', prof: { agi: 4, pre: 4, for: 2, sor: 2, def: 1 },
      sk: ['deep_cut', 'feint', 'power_strike'], body: 'light', hands: ['esgrima'], legs: ['calcas'], feet: ['sandalias', 'cravadas'], charm: ['c_dado', 'c_ampulheta'], ench: ['veneno', 'sangue', 'veneno'], bag: ['frasco_veneno', 'smoke'] },
    duelista:   { name: 'Duelista', icon: 'sword', say: 'Bate, sai do alcance e volta. Finta quem se esconde atrás da guarda.', cls: { sword: 5, spear: 2, dagger: 2 }, race: { humano: 1.8, elfo: 1.2, orc: 0.4, anao: 0.4 }, ai: 'duelista', prof: { agi: 3, for: 3, pre: 3, def: 2, sor: 2 },
      sk: ['feint', 'power_strike', 'cross_slash'], body: 'medium', hands: ['esgrima', 'bracadeiras'], legs: ['grevas', 'calcas'], feet: ['areia', 'sandalias'], charm: ['c_ampulheta', 'c_dado', 'c_chifre'], ench: ['raio', 'gelo'], bag: ['smoke', 'bomb'] },
    punho:      { name: 'Punho Livre', icon: 'fist', say: 'Força com agilidade: entra colado e não deixa respirar.', cls: { fist: 6 }, race: { orc: 1.2, anao: 1.1 }, ai: 'bruto', prof: { for: 4, agi: 4, def: 2, pre: 2, sor: 1 },
      sk: ['rising_fist', 'bull_charge', 'warcry'], body: 'medium', hands: ['manoplas'], legs: ['calcas'], feet: ['sandalias', 'cravadas'], ranged: 'rede', charm: ['c_ampulheta', 'c_gota'], ench: ['raio', 'fogo'], bag: ['smoke', 'elx_forca'] },
    lanceiro:   { name: 'Lança Fria', icon: 'spear', say: 'Segura você na ponta da lança: nem longe, nem colado.', cls: { spear: 6 }, race: { elfo: 1.4, humano: 1.4 }, ai: 'tatico', prof: { pre: 4, agi: 3, for: 3, def: 2, sor: 1 },
      sk: ['power_strike', 'set_trap', 'feint'], body: 'medium', hands: ['esgrima', 'tiro'], legs: ['grevas'], feet: ['areia', 'sandalias'], ranged: 'rede', charm: ['c_semente', 'c_ampulheta'], ench: ['gelo', 'gelo', 'raio'], bag: ['po_atordoa', 'bomb'] },
    atirador:   { name: 'Atirador', icon: 'bow', say: 'Precisão acima de tudo: quer a pista inteira entre vocês.', cls: { bow: 6, xbow: 6 }, race: { elfo: 2, humano: 1.2, orc: 0.5, anao: 0.6 }, ai: 'cacador', prof: { pre: 5, agi: 3, sor: 2, def: 2, for: 1 },
      sk: ['precise_shot', 'volley', 'shadow_step'], body: 'light', hands: ['tiro'], legs: ['calcas'], feet: ['sandalias', 'cravadas'], ranged: 'rede', charm: ['c_pena', 'c_pena', 'c_dado'], ench: ['veneno', 'raio'], bag: ['smoke', 'po_atordoa'] },
    armadilheiro: { name: 'Armadilheiro', icon: 'trap', say: 'Prende primeiro, bate depois. O chão luta do lado dele.', cls: { bow: 3, spear: 3 }, race: { humano: 1.5, orc: 1.1 }, ai: 'tatico', prof: { pre: 4, agi: 3, def: 3, for: 2, sor: 1 },
      sk: ['set_trap', 'precise_shot', 'power_strike'], body: 'light', hands: ['tiro', 'bracadeiras'], legs: ['grevas'], feet: ['cravadas'], ranged: 'rede', charm: ['c_pedra', 'c_cadeia'], ench: ['veneno', 'gelo'], bag: ['bomb', 'po_atordoa'] },
    arcano:     { name: 'Arcano', icon: 'staff', say: 'Tudo em Inteligência: queima de longe e se cobre com o escudo.', cls: { staff: 6 }, race: { elfo: 1.6, humano: 1.3, orc: 0.3, anao: 0.4 }, ai: 'mago', focus: true, prof: { int: 6, pre: 2, def: 2, sor: 1, agi: 1 },
      sk: ['fireball', 'arcane_shield', 'frost_lance'], body: 'light', hands: ['bracadeiras', 'tiro'], legs: ['grevas'], feet: ['sandalias', 'cravadas'], ring: ['an_eco', 'an_estrela'], charm: ['c_ampulheta', 'c_pedra'], bag: ['pot_mp_s', 'scroll_barrier'] },
    tecelao:    { name: 'Tecelão', icon: 'vortex', say: 'Magia de controle: gelo e gravidade para você nunca chegar.', cls: { staff: 4 }, race: { elfo: 1.6, humano: 1.1, orc: 0.3, anao: 0.5 }, min: 20, ai: 'mago', focus: true, prof: { int: 5, def: 3, pre: 2, agi: 2 },
      sk: ['frost_lance', 'gravity_well', 'arcane_shield'], body: 'light', hands: ['bracadeiras'], legs: ['grevas'], feet: ['cravadas', 'sandalias'], ring: ['an_mare', 'an_eco'], charm: ['c_pedra', 'c_semente'], bag: ['pot_mp_s', 'smoke'] },
  };
  D.buildOrder = Object.keys(B);
  const HEAVY = { sword: 'h_cleave', axe: 'h_cleave', hammer: 'h_crush', dagger: 'h_knives', spear: 'h_pierce', bow: 'h_volley', xbow: 'h_volley', staff: 'h_inferno', fist: 'h_cleave' };
  // o povo puxa a arma: quem pensa escolhe a que o corpo dele usa melhor (só nos duelos e no torneio, onde ninguém viu a pessoa antes)
  const RACE_CLS = { orc: { axe: 5, hammer: 3, fist: 3, sword: 1 }, anao: { hammer: 5, sword: 3, axe: 2 }, elfo: { bow: 5, dagger: 3, staff: 3, spear: 1 }, humano: { sword: 4, spear: 3, dagger: 2, staff: 2, bow: 1, axe: 1 } };
  const TRIM = { 2: [0.92, 0.95], 3: [0.76, 0.9] };              // [vida, dano] de quem é bem montado, por inteligência
  const PET = 0.58;                                             // o quanto a escolha favorita sai

  /** Sorteio com favorita: a de maior peso sai em PET das vezes; o resto divide o que sobra pelo peso. */
  function lean(r, W) {
    const ids = Object.keys(W).filter(k => W[k] > 0).sort((a, b) => W[b] - W[a] || (a < b ? -1 : 1)); if (ids.length < 2) return ids[0];
    if (r.chance(PET)) return ids[0];
    const rest = ids.slice(1), sum = rest.reduce((s, k) => s + W[k], 0); let x = r.float(0, sum); for (const k of rest) { x -= W[k]; if (x <= 0) return k; } return rest[rest.length - 1];
  }
  const clsOf = def => { const it = def.weapon && Game.item(def.weapon); return it ? it.cls : 'fist'; };
  /** Estilos que servem para esta arma e este povo, com o peso de cada um. */
  Game.buildWeights = function (cls, origin, level) {
    const W = {}; for (const id of D.buildOrder) { const b = B[id], c = b.cls[cls]; if (!c || (b.min && level < b.min)) continue; W[id] = c * (b.race && b.race[origin] !== undefined ? b.race[origin] : 1); } return W;
  };

  // atributos que a arma não usa: é para lá que vai o ponto jogado fora
  const USELESS = { staff: ['for', 'agi'], bow: ['int', 'for'], xbow: ['int', 'for'], dagger: ['int'], sword: ['int'], axe: ['int'], hammer: ['int', 'pre'], spear: ['int'], fist: ['int'] };
  function misfit(def, r, n) {
    const cls = clsOf(def), lv = def.level || 1; if (lv < 5 || def.creature === 'lobo') return;                       // no começo quase não há ponto para errar, e bicho não estuda
    const list = USELESS[cls] || ['int'], waste = r.chance(0.7) ? list[0] : r.pick(list.concat(['sor']));
    const prof = Object.assign({}, def.profile), sum = D.attrs.reduce((s, k) => s + (prof[k] || 0), 0) || 1;
    const share = (n === 0 ? 0.3 : 0.2) * Math.min(1, lv / 25); prof[waste] = +((prof[waste] || 0) + sum * share / (1 - share)).toFixed(2); def.profile = prof;
    // o Social que subiu Inteligência carrega o feitiço também: gasta turno e mana numa Bola de Fogo que não queima ninguém
    if (n === 1 && waste === 'int' && cls !== 'staff' && r.chance(0.5) && !def.skills.includes('fireball')) def.skills = def.skills.concat('fireball');
    // o Selvagem perde na cabeça e ganha no corpo: sem isto, com os pontos fora do lugar, ele deixava de ser perigo (99% de vitórias)
    if (n === 0) { const k = Math.min(1, lv / 25); const dead = def.creature === 'morto' || def.creature === 'carnical'; def.hpMul = +((def.hpMul || 1) * (1 + (dead ? 0.1 : 0.06) * k)).toFixed(2); def.dmgMul = +((def.dmgMul || 1) * (1 + (dead ? 0.3 : 0.14) * k)).toFixed(2); }
    def.build = { id: 'solto', name: 'Sem estilo', waste, say: `Gastou pontos em ${D.attrNames[waste]}, que ${waste === 'int' ? 'a arma dele não usa' : 'quase não ajuda a arma dele'}.` };
  }

  /** Monta o oponente conforme a inteligência dele. Só uma vez por oponente. opt.arm: pode trocar a arma (duelo, torneio, cartaz). */
  Game.buildFoe = function (def, opt = {}) {
    if (!def || def.build || !def.weapon || !def.profile || !def.skills) return def;
    const mind = Game.mindOf(def), n = D.minds[mind].n, r = AoB.makeRng(AoB.hashStr(`${def.id}|${def.name}|montagem`) || 1);
    def.mind = mind; if (n <= 1) { misfit(def, r, n); return def; }
    const lv = def.level || 1, tier = Math.max(0, Math.min(4, def.league | 0)), kid = !!def.creature && def.creature !== 'cacador' && def.creature !== 'luz';
    let cls = clsOf(def);
    if (opt.arm && !kid) { cls = lean(r, RACE_CLS[def.origin] || RACE_CLS.humano); def.weapon = `w_${cls}_${tier}`; def.offhand = null; }
    const id = lean(r, Game.buildWeights(cls, def.origin, lv)); if (!id) return def; const b = B[id];
    def.build = { id, name: b.name, say: b.say };
    // atributos: os do estilo, com uma variação pequena de pessoa para pessoa. A criatura mantém o corpo dela e só melhora as peças
    if (!kid) {
      const prof = Object.assign({}, b.prof), ks = Object.keys(prof); prof[r.pick(ks)] += 0.7; const low = r.pick(ks); prof[low] = Math.max(0.5, prof[low] - 0.5); def.profile = prof;
      if (!def.ai || opt.arm || n >= 3) def.ai = b.ai;
      // técnicas: as do estilo que ele já teria aprendido no nível dele, mais o golpe pesado da arma
      const want = lv < 6 ? 1 : lv < 16 ? 2 : n >= 3 ? 3 : 2, shield = b.shield && cls === 'sword', shoots = cls === 'bow' || cls === 'xbow';
      if (shield) def.offhand = `s_${tier}`; if (b.focus && n >= 3) def.offhand = `f_${tier}`;
      const sk = b.sk.filter(s => (s !== 'bash' || shield) && (D.skills[s].needs !== 'bow' || cls === 'bow') && !(s === 'cross_slash' && cls === 'spear') && !(s === 'precise_shot' && !shoots)).slice(0, want), heavy = def.skills.find(s => D.skills[s] && D.skills[s].heavy) || HEAVY[cls];
      if (r.chance(0.3) && sk.length > 1) sk.reverse(); def.skills = sk.concat(opt.arm ? HEAVY[cls] : heavy);
      if (opt.arm || n >= 3) def.body = `b_${b.body}_${tier}`;
    }
    // peças: a chance cresce com o nível de força; o Gladiador completa o conjunto
    const wear = (slot, kinds, pre, p) => { if (kinds && !def[slot] && r.chance(p)) def[slot] = `${pre}_${r.pick(kinds)}_${tier}`; };
    const full = n >= 3 ? 1 : 0.35 + 0.1 * tier; if (lv >= 4) { wear('hands', b.hands, 'lu', Math.min(1, full + 0.3)); if (lv >= 8) { wear('legs', b.legs, 'gr', full); wear('feet', b.feet, 'bo', full); } }
    if (b.ranged && !def.ranged && lv >= 10 && !kid && r.chance(n >= 3 ? 0.6 : 0.25)) def.ranged = `ar_${b.ranged}_${tier}`;
    const fits = l => (l || []).filter(x => D.items[x] && (D.items[x].tier || 0) <= tier);
    if (n >= 3 || (tier >= 3 && r.chance(0.35))) { const c = fits(b.charm), rg = fits(b.ring); if (c.length && !def.charm) def.charm = r.pick(c); if (rg.length && !def.ring) def.ring = r.pick(rg); }
    if (b.ench && !def.enchant && !kid && lv >= (n >= 3 ? 18 : 35) && r.chance(n >= 3 ? 0.85 : 0.5)) def.enchant = r.pick(b.ench);
    if (b.bag && !kid && !def.sub && lv >= 8 && r.chance(n >= 3 ? 1 : 0.4)) def.bag = Object.assign(Game.foeBag(def), { [r.pick(b.bag)]: 1 });
    // montagem boa e cabeça boa já pesam: a vida e o dano crus baixam, senão a luta só ficava mais longa (medido com os robôs)
    const T = TRIM[n], young = lv < 9 ? 0.86 : lv < 15 ? 0.94 : 1;              // cedo, uma técnica e uma peça a mais pesam em dobro
    if (T && !kid && !(def.enc && def.enc.role === 'duelista')) { def.hpMul = +((def.hpMul || 1) * T[0]).toFixed(2); def.dmgMul = +((def.dmgMul || 1) * T[1] * young).toFixed(2); }
    return def;
  };

  // ---------- onde a montagem entra ----------
  // cada fábrica continua como era; a montagem é a última mão. Uma lista só, para ninguém ficar de fora sem querer
  const each = v => (Array.isArray(v) ? v.forEach(x => Game.buildFoe(x)) : v && Game.buildFoe(v), v);
  for (const fn of ['encFoe', 'regionFoe', 'caveFoe', 'journeyFoe', 'unlockFoe', 'prowlFoe', 'wagerFoe', 'stageFoe', 'hunterFoe', 'forestFoes', 'nightVampires']) {
    const old = Game[fn]; if (!old) throw new Error('montagem: fábrica sumiu: ' + fn); Game[fn] = function () { return each(old.apply(this, arguments)); };
  }
  const duels = Game.quickDuels; Game.quickDuels = function () { const l = duels.apply(this, arguments); l.forEach(d => Game.buildFoe(d, { arm: true })); return l; };
  const wanted = Game.wantedOf; Game.wantedOf = function () { const w = wanted.apply(this, arguments); if (w && w.foe) Game.buildFoe(w.foe, { arm: true }); return w; };
  const tour = Game.tourOf; Game.tourOf = function () { const t = tour.apply(this, arguments); if (t && t.foes) t.foes.forEach(d => Game.buildFoe(d, { arm: true })); return t; };
})(typeof window !== 'undefined' ? window : globalThis);
