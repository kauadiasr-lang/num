/* Progressão — herói novo, save limpo (sanitize), importador do jogo antigo, loja do dia, contratos, escada de ligas, resultado de luta.
 * Puro: sem DOM. Tudo o que vira save é número/texto/lista/id (seção 12 da régua). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp, num } = AoB;

  const WEATHERS = ['clear', 'clear', 'clear', 'cloud', 'rain', 'wind'];
  D.looks = {
    // pele do JOGADOR: qualquer cor (pedido do usuário: "as raças não devem ter cores fixas"). Esta lista é só o atalho de cores
    // prontas da criação; o seletor livre (matiz, saturação, luz) cobre o resto. As 7 primeiras ficam no lugar: são os padrões e
    // o que saves antigos guardaram. As de depois são tons de fantasia que qualquer raça pode usar.
    skin: ['#f0d2b0', '#e0bd9b', '#c99a73', '#a77550', '#7c5638', '#5a3d28', '#6a8a4a', '#93a95e', '#4c6a3c', '#9aa2a6', '#687c96', '#8a74a6', '#a84c3c', '#e4ddd2'],
    hair: ['#1a1410', '#4a3a2a', '#8a5a2a', '#c8a050', '#b8b0a0', '#a8302a', '#6a3a7a'],
    tint: ['#8a2a2a', '#2a4a8a', '#2a6a4a', '#8a6a2a', '#5a2a6a', '#3a3a3a'],
    plume: ['#d6483f', '#e6bf5a', '#6dbb8a', '#5b8fd6', '#9a7bd0', '#f1e8d6'],
  };
  // pele dos NPCs: cada povo com os seus tons de sempre (só o jogador escolhe cor livre). Duelos rápidos, cartazes, encontros
  // da estrada e caravanas sorteiam daqui; antes os duelos sorteavam da lista do jogador e saía humano verde e orc rosado.
  D.npcSkins = { humano: ['#f0d2b0', '#e0bd9b', '#c99a73', '#a77550', '#7c5638'], orc: ['#6a8a4a', '#7a9a52', '#5a7a40'], elfo: ['#f0d2b0', '#e8cdb0', '#e0bd9b'], anao: ['#e0bd9b', '#c99a73', '#a77550'] };
  // Penteados e barbas. O número guardado no save é a posição na lista: os 6 penteados e as 3 barbas do começo são os antigos,
  // na mesma ordem (saves velhos continuam iguais). O desenho de cada um fica em src/render/hair.js.
  //   base = o antigo mais parecido: o boneco de reserva (desenhado por código, quando a arte não carrega) só conhece os primeiros;
  //   sx   = para quem o mundo sorteia mais (o jogador escolhe qualquer um; quem é do outro sexo ainda aparece, só que menos);
  //   org  = povos que usam mais;  back = cai por trás das costas (aparece por baixo do elmo, como o longo e o rabo);
  //   big  = barba farta (a do anão: ele nunca anda de rosto limpo).
  D.hairStyles = [
    { name: 'Curto', base: 0 }, { name: 'Crista', base: 1, sx: 'm', org: ['orc'] }, { name: 'Longo', base: 2, sx: 'f', org: ['elfo'], back: true },
    { name: 'Rabo', base: 3, back: true }, { name: 'Careca', base: 4, sx: 'm' }, { name: 'Chamas', base: 5, sx: 'm', org: ['orc'] },
    { name: 'Raspado', base: 0, sx: 'm', org: ['orc', 'humano'] }, { name: 'Corte César', base: 0, sx: 'm', org: ['humano'] },
    { name: 'Cachos curtos', base: 0, org: ['humano'] }, { name: 'Topete', base: 0, sx: 'm' }, { name: 'Penteado para trás', base: 0 },
    { name: 'Repartido', base: 0 }, { name: 'Desgrenhado', base: 0, sx: 'm', org: ['orc', 'anao'] }, { name: 'Espetado', base: 1, org: ['orc'] },
    { name: 'Laterais raspadas', base: 0, org: ['orc', 'humano'] }, { name: 'Entradas', base: 0, sx: 'm', org: ['anao', 'humano'] },
    { name: 'Coroa de monge', base: 4, sx: 'm', org: ['anao'] }, { name: 'Coque alto', base: 3, sx: 'f' }, { name: 'Coque grego', base: 3, sx: 'f', org: ['humano'] },
    { name: 'Rabo alto', base: 3, sx: 'f', back: true }, { name: 'Trança', base: 3, org: ['anao', 'elfo'], back: true },
    { name: 'Duas tranças', base: 2, sx: 'f', org: ['anao'], back: true }, { name: 'Trança de guerra', base: 5, org: ['orc', 'anao'], back: true },
    { name: 'Coroa de tranças', base: 0, sx: 'f', org: ['elfo'] }, { name: 'Meio preso', base: 2, sx: 'f', org: ['elfo'], back: true },
    { name: 'Chanel', base: 2, sx: 'f' }, { name: 'Curtinho de lado', base: 0, sx: 'f' }, { name: 'Ondulado', base: 2, org: ['humano'], back: true },
    { name: 'Cascata', base: 2, sx: 'f', org: ['elfo'], back: true }, { name: 'Cachos longos', base: 2, sx: 'f', back: true }, { name: 'Black power', base: 0, org: ['humano'] },
    { name: 'Dreads', base: 2, org: ['orc', 'humano'], back: true }, { name: 'Fita grega', base: 0, org: ['humano'] }, { name: 'Coques duplos', base: 3, sx: 'f' },
    { name: 'Tigela', base: 0, org: ['anao'] }, { name: 'Moicano', base: 5, sx: 'm', org: ['orc'] },
  ];
  D.beards = [
    { name: 'Sem barba', base: 0 }, { name: 'Cavanhaque', base: 1 }, { name: 'Barba cheia', base: 2, big: true },
    { name: 'Bigode', base: 1 }, { name: 'Bigodão', base: 1, org: ['anao'] }, { name: 'Bigode torcido', base: 1, org: ['humano'] },
    { name: 'Por fazer', base: 0, org: ['humano', 'orc'] }, { name: 'Costeletas', base: 0, org: ['humano'] }, { name: 'Contorno', base: 1 },
    { name: 'Barbicha', base: 1, org: ['elfo'] }, { name: 'Cavanhaque fechado', base: 1 }, { name: 'Barba curta', base: 2 },
    { name: 'Barba de bode', base: 1, org: ['elfo', 'orc'] }, { name: 'Bifurcada', base: 2, big: true, org: ['anao'] }, { name: 'Trançada', base: 2, big: true, org: ['anao', 'orc'] },
    { name: 'Duas tranças', base: 2, big: true, org: ['anao'] }, { name: 'Barba de mago', base: 2, big: true, org: ['anao', 'elfo'] }, { name: 'Quadrada', base: 2, big: true, org: ['anao'] },
    { name: 'Cacheada', base: 2, big: true, org: ['humano'] }, { name: 'Desgrenhada', base: 2, big: true, org: ['orc', 'anao'] }, { name: 'Bigode caído', base: 1, org: ['orc'] },
    { name: 'Âncora', base: 1, org: ['humano'] }, { name: 'Suíças', base: 0, org: ['humano', 'anao'] },
  ];
  /** Penteado sorteado para um morador/inimigo: u em [0,1) (um único número do sorteio, para não mudar o resto da sequência).
   *  Quem é do outro sexo do penteado aparece 1/4 das vezes; os povos que usam mais, 2,5 vezes. */
  Game.pickHair = function (u, sex, origin) {
    const w = D.hairStyles.map(s => (s.sx && s.sx !== sex ? 0.25 : 1) * (s.org && s.org.includes(origin) ? 2.5 : 1));
    return pickW(w, u);
  };
  /** Barba sorteada: mulher nunca tem; o anão só sorteia as fartas; quem passa ganha "sem barba" em 1/4 das vezes. */
  Game.pickBeard = function (u, sex, origin) {
    if (sex === 'f') return 0;
    const w = D.beards.map((b, i) => (origin === 'anao' ? (b.big ? 1 : 0) : i === 0 ? 7 : 1) * (b.org && b.org.includes(origin) ? 2.5 : 1));
    return pickW(w, u);
  };
  /** Penteado e barba de um NPC sorteado com o gerador r da sua semente. Faz o MESMO número de sorteios do código antigo (um para o
 * cabelo; um para a barba só onde havia sorteio — homem e, se skipBeardDraw, não anão), para que tudo o mais que a mesma semente
 * escolhe depois (nomes, armas, rotas, saques) continue igual nos saves de antes. Sem o sorteio, a barba sai do mesmo número do cabelo. */
Game.npcHair = function (r, sex, origin, skipBeardDraw) {
  const u = r.float(), hairStyle = Game.pickHair(u, sex, origin);
  const beard = sex === 'f' ? 0 : Game.pickBeard(skipBeardDraw ? (u * 7.919) % 1 : r.float(), sex, origin);
  return { hairStyle, beard };
};
function pickW(w, u) { let t = 0; for (const x of w) t += x; let r = clamp(+u || 0, 0, 0.999999) * t; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; } return w.length - 1; }
  const LEAGUE_UNLOCK_BONUS = 1;
  void LEAGUE_UNLOCK_BONUS;

  const ids = o => Object.keys(o);
  const valid = { origin: id => !!D.origins[id], city: id => !!D.cities[id], style: id => !!D.styles[id], skill: id => !!D.skills[id] && D.skills[id].kind !== 'passive', item: id => !!D.item(id), rival: id => !!D.rivals[id] };

  // ---------- criação ----------
  /** Kit inicial: a arma da origem só vale se combinar com o estilo escolhido. Um orc que escolhe Predador começa com arco, não com machado;
   * um Colosso luta de punhos. Assim, qualquer combinação origem × estilo nasce jogável e a primeira luta já mostra a mecânica do estilo. */
  Game.startKit = function (originId, styleId) {
    const O = D.origins[originId] || D.origins.humano, S = D.styles[styleId] || D.styles[O.suggest], cls = O.weapon.split('_')[1];
    // a arma da origem só fica se bate com o atributo da arma principal do estilo: a Dança humana recebia a espada (Força) e quem
    // seguia o estilo punha os pontos em Agilidade, que a espada não usa (medido, bot médio no nível 4 contra duelo normal: 17% com
    // a espada, 50% com a adaga). A arma principal de cada estilo é a primeira da lista dele.
    const statOf = c => { const w = D.items[`w_${c}_0`]; return (w && w.stat) || 'for'; };
    const own = S.weapon.includes(cls) && statOf(cls) === statOf(S.weapon[0]);
    return { weapon: own ? O.weapon : `w_${S.weapon[0]}_0`, offhand: S.offhand === 'shield' ? 's_0' : null, body: O.body };
  };
  Game.newHero = function (o) {
    const origin = D.origins[o.origin] || D.origins.humano, seed = (o.seed >>> 0) || (AoB.hashStr(String(o.name) + Date.now()) >>> 0) || 1;
    // humano: o bônus e a passiva são os da cultura (src/data/world.js D.cultures); os outros não têm cultura
    const culture = origin.id === 'humano' ? (D.cultures[o.culture] ? o.culture : 'porto') : null, bonus = Game.originBonus(origin.id, culture);
    const attrs = {}; for (const k of D.attrs) attrs[k] = 4 + (bonus[k] || 0) + (o.alloc && o.alloc[k] || 0);
    const style = valid.style(o.styleId) ? o.styleId : culture ? D.cultures[culture].suggest : origin.suggest, kit = Game.startKit(origin.id, style);
    const known = [origin.skill, 'power_strike'].filter((v, i, a) => a.indexOf(v) === i);
    const st = {
      v: AoB.SAVE_VERSION, seed, rngState: seed, createdAt: Date.now(), savedAt: Date.now(), playSeconds: 0,
      hero: { name: String(o.name || 'Gladiador').trim().slice(0, 18) || 'Gladiador', origin: origin.id, culture, look: Object.assign({ sex: 'm', skin: D.looks.skin[2], hair: D.looks.hair[1], hairStyle: 0, beard: origin.id === 'anao' ? 2 : 0, tint: D.looks.tint[0], plume: D.looks.plume[0] }, o.look || {}),
        level: 1, xp: 0, attrs, unspent: 0, styleId: style, stylePoints: 1, styleNodes: [], skills: known, loadout: known.slice(0, 6), gold: 120,
        inventory: { pot_hp_s: 3 }, equipment: { weapon: kit.weapon, offhand: kit.offhand, body: kit.body, head: null, charm: null, hands: null, legs: null, feet: null, ranged: null, ring: null, alt: null }, bag: [], rested: 0,
        hpf: 1, fatigue: 0, awake: 0,          // vida entre lutas e fadiga (src/game/vitals.js)
        enchants: {}, runes: {}, forgeXp: 0, alchXp: 0, mats: {}, lineage: null, linPoints: 0, linNodes: [], blessed: 0, heartWon: false, omen: null,
        renown: 0, trials: { done: [], owned: [], marks: [] } },
      world: { day: 1, time: 8, city: D.startCity, weather: 'clear', contracts: { day: 0, list: [] }, sold: { day: 0, ids: [] }, visited: [D.startCity], duelSeq: 0, encSeen: [] },
      ladder: { league: 0, defeated: [] },
      stats: { wins: 0, losses: 0, yields: 0, quickWins: 0, goldEarned: 0, signature: 0, counters: 0, fights: 0, bestTurns: 0, trips: 0 },
      flags: { finished: false, assistUsed: false, imported: false }, codex: { rivals: [], items: [kit.weapon, kit.body].concat(kit.offhand ? [kit.offhand] : []), styles: [style] },
      records: { normal: { fewestTurns: 0, flawless: 0 }, assist: { fewestTurns: 0, flawless: 0 } },
    };
    Game.refreshWorld(st); return st;
  };
  /** Total de pontos livres na criação (aloca-se 8 entre os seis atributos). */
  Game.CREATION_POINTS = 8;
  Game.validAlloc = (alloc) => { let n = 0; for (const k of D.attrs) { const v = (alloc && alloc[k]) || 0; if (!Number.isInteger(v) || v < 0 || v > 8) return false; n += v; } return n === Game.CREATION_POINTS; };

  // ---------- importador do jogo antigo ----------
  const LEGACY_RACE = { humano: 'humano', espartano: 'humano', ateniense: 'humano', cretense: 'humano', tebano: 'humano', orc: 'orc', elfo: 'elfo', anao: 'anao' };
  // as "raças" humanas do jogo antigo viram culturas (a mesma gente, agora com o verbo de luta de cada cidade)
  const LEGACY_CULTURE = { espartano: 'esparta', ateniense: 'atenas', cretense: 'creta', tebano: 'tebas' };
  Game.fromLegacy = function (h) {
    const origin = LEGACY_RACE[h.race] || 'humano', level = clamp(Math.round(h.level), 1, 12);
    const st = Game.newHero({ name: h.name, origin, culture: LEGACY_CULTURE[h.race] || 'porto', alloc: { for: 2, agi: 2, int: 1, def: 1, pre: 1, sor: 1 } });
    const hero = st.hero; hero.level = level;
    hero.attrs = Game.statsFromProfile({ for: h.stats.str, agi: h.stats.agi, int: h.stats.int, def: h.stats.def, pre: h.stats.acc, sor: h.stats.luk }, level, origin, hero.culture);
    hero.stylePoints = level; hero.gold = clamp(Math.round(h.gold), 0, 5000); hero.xp = 0; hero.unspent = 0;
    st.flags.imported = true; st.stats.wins = Math.min(h.wins, 999);
    return st;
  };

  // ---------- validação de save (jogadores editam saves; ids podem sumir entre versões) ----------
  function cleanId(v, ok, fb) { return typeof v === 'string' && ok(v) ? v : fb; }
  Game.sanitize = function (s) {
    if (!s || typeof s !== 'object' || !s.hero || typeof s.hero !== 'object') throw new Error('save sem herói');
    // save v3 chamado direto (testes, importação): a árvore própria do Morto-Vivo devolve os pontos de linhagem antes da leitura
    // deles. Só mexe no herói (a versão fica para as checagens de v1/v2 lá embaixo); pelo Save, a MIGRATIONS[3] já fez e s.v é 4
    if ((+s.v || 1) < 4 && Game.refundCova) Game.refundCova(s.hero);
    if ((+s.v || 1) < 5 && Game.refundVigil) Game.refundVigil(s.hero);       // idem para a árvore nova da Vigília
    const h = s.hero, origin = cleanId(h.origin, valid.origin, 'humano'), O = D.origins[origin];
    const out = { v: AoB.SAVE_VERSION, seed: num(s.seed, 1, 1, 4294967295) | 0 || 1, rngState: num(s.rngState, 1, 1, 4294967295) | 0 || 1, createdAt: num(s.createdAt, Date.now()), savedAt: num(s.savedAt, Date.now()), playSeconds: num(s.playSeconds, 0, 0, 1e9) };
    const attrs = {}; for (const k of D.attrs) attrs[k] = Math.round(num(h.attrs && h.attrs[k], 4, 1, 99));
    const slotOk = (slot) => id => { const it = D.item(id); return !!it && it.slot === slot; };
    const eq = h.equipment || {}; const equipment = {
      weapon: eq.weapon === null ? null : cleanId(eq.weapon, slotOk('weapon'), O.weapon), offhand: eq.offhand === null ? null : cleanId(eq.offhand, slotOk('offhand'), null),
      body: eq.body === null ? null : cleanId(eq.body, slotOk('body'), O.body), head: eq.head === null ? null : cleanId(eq.head, slotOk('head'), null), charm: eq.charm === null ? null : cleanId(eq.charm, slotOk('charm'), null) };
    // os cinco espaços novos (luvas, calças, botas, arremesso, anel): saves de antes chegam sem eles e começam vazios
    for (const k of ['hands', 'legs', 'feet', 'ranged', 'ring']) equipment[k] = cleanId(eq[k], slotOk(k), null);
    // o Anel do Imperador era amuleto: quem o usava passa a usá-lo no dedo; com outro anel lá, ele vai para a bolsa (não some)
    let movedRing = null;
    if (eq.charm === 'c_anel') { if (equipment.ring) movedRing = 'c_anel'; else equipment.ring = 'c_anel'; }
    // arma secundária (#116): saves de antes chegam sem ela e começam vazios; uma espada posta ali na mão (save editado) cai
    equipment.alt = cleanId(eq.alt, id => D.altOk(D.item(id)), null);
    const styleId = h.styleId === null ? null : cleanId(h.styleId, valid.style, O.suggest);
    const nodes = Array.isArray(h.styleNodes) ? h.styleNodes.filter((n, i, a) => typeof n === 'string' && D.styleNodes[n] && a.indexOf(n) === i) : [];
    const skills = Array.isArray(h.skills) ? h.skills.filter((n, i, a) => typeof n === 'string' && valid.skill(n) && !D.skills[n].enemyOnly && a.indexOf(n) === i) : [O.skill, 'power_strike'];
    const loadout = Array.isArray(h.loadout) ? h.loadout.filter((n, i, a) => typeof n === 'string' && valid.skill(n) && a.indexOf(n) === i).slice(0, 6) : skills.slice(0, 6);
    const inv = {}; if (h.inventory && typeof h.inventory === 'object') for (const id in h.inventory) if (D.consumables[id]) { const n = Math.round(num(h.inventory[id], 0, 0, 99)); if (n > 0) inv[id] = n; }
    const look = h.look && typeof h.look === 'object' ? h.look : {};
    const hexOr = (v, fb) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);
    out.hero = { name: String(h.name || 'Gladiador').slice(0, 18), origin, look: { sex: look.sex === 'f' ? 'f' : 'm', skin: hexOr(look.skin, D.looks.skin[2]), hair: hexOr(look.hair, D.looks.hair[1]), tint: hexOr(look.tint, D.looks.tint[0]), plume: hexOr(look.plume, D.looks.plume[0]), hairStyle: Math.round(num(look.hairStyle, 0, 0, D.hairStyles.length - 1)), beard: Math.round(num(look.beard, 0, 0, D.beards.length - 1)), snout: look.snout ? 1 : 0 },   // focinho: só por escolha do jogador (save antigo: sem)
      level: Math.round(num(h.level, 1, 1, Game.MAX_LEVEL)), xp: Math.round(num(h.xp, 0, 0, 1e9)), attrs, unspent: Math.round(num(h.unspent, 0, 0, 999)), styleId, stylePoints: Math.round(num(h.stylePoints, 0, 0, 999)), styleNodes: nodes,
      skills, loadout, gold: Math.round(num(h.gold, 0, 0, 1e9)), inventory: inv, equipment, bag: (movedRing ? [movedRing] : []).concat(Array.isArray(h.bag) ? h.bag.filter(id => typeof id === 'string' && D.item(id) && D.item(id).slot !== 'consumable') : []).slice(0, 60), rested: Math.round(num(h.rested, 0, 0, 9)),
      // encantamentos (arma → id) e materiais: campos novos; saves antigos chegam sem eles e começam vazios
      enchants: {}, mats: {} };
    if (h.enchants && typeof h.enchants === 'object') for (const id in h.enchants) { const it = D.item(id); if (it && it.slot === 'weapon' && D.enchants[h.enchants[id]]) out.hero.enchants[id] = h.enchants[id]; }
    // runas (src/game/runes.js): peça → { id, g, w }. Saves antigos chegam sem elas; runa na peça errada (anã numa arma) cai
    out.hero.runes = {};
    if (h.runes && typeof h.runes === 'object') for (const id in h.runes) {
      const it = D.item(id), r = h.runes[id], R = r && D.runes && D.runes[r.id];
      if (!it || !R || !D.runeCultures[R.culture].slots.includes(it.slot)) continue;
      out.hero.runes[id] = { id: r.id, g: Math.round(num(r.g, 0, 0, 2)), w: Math.round(num(r.w, 0, 0, 999)) };
    }
    out.hero.forgeXp = Math.round(num(h.forgeXp, 0, 0, 99999));      // ofício de forja (src/game/runes.js); saves antigos começam em 0
    out.hero.alchXp = Math.round(num(h.alchXp, 0, 0, 99999));        // ofício de alquimia (src/game/alchemy.js), igual
    if (h.mats && typeof h.mats === 'object') for (const id in h.mats) if (D.mats[id]) { const n = Math.round(num(h.mats[id], 0, 0, 999)); if (n > 0) out.hero.mats[id] = n; }
    // linhagem (src/game/lineage.js): saves antigos chegam sem ela; nós de outra linhagem ou repetidos caem
    out.hero.lineage = D.lineages && D.lineages[h.lineage] ? h.lineage : null; out.hero.linPoints = Math.round(num(h.linPoints, 0, 0, 999));
    // vertente (src/game/sublineages.js) antes dos nós: os dela ficam só se ela ainda brota da linhagem salva
    if (Game.sanitizeSub) Game.sanitizeSub(out.hero, h); else out.hero.sub = null;
    out.hero.linNodes = out.hero.lineage && Array.isArray(h.linNodes) ? h.linNodes.filter((n, i, a) => D.linNodes[n] && (D.linNodes[n].sub ? D.linNodes[n].sub === out.hero.sub : D.linNodes[n].lineage === out.hero.lineage) && a.indexOf(n) === i) : [];
    if (Game.lineageLook) Game.lineageLook(out.hero);
    if (h.vigilNews && out.hero.lineage === 'luz') out.hero.vigilNews = true;
    out.hero.vigilBonus = Math.round(num(h.vigilBonus, 0, 0, 4));
    // Floresta (src/game/forest.js): bênção restante e o coração vencido à espera da escolha
    out.hero.blessed = Math.round(num(h.blessed, 0, 0, 3)); out.hero.heartWon = !!h.heartWon && !out.hero.lineage;
    // cultura (humanos), renome e provas de Gorkhal: saves de antes chegam sem eles — humano vira Portuário (o humano de sempre)
    out.hero.culture = origin === 'humano' ? (D.cultures[h.culture] ? h.culture : 'porto') : null;
    out.hero.renown = Math.round(num(h.renown, 0, 0, 1e7));
    out.hero.trials = Game.sanitizeTrials(h.trials);
    // presságio de altar/bicho raro (src/game/encounters.js): vale por 2 lutas; saves de antes chegam sem
    out.hero.omen = Game.sanitizeOmen ? Game.sanitizeOmen(h.omen) : null;
    // vida entre lutas, cansaço e banco (saves de antes chegam sem: vida cheia, descansado, conta vazia)
    if (Game.sanitizeVitals) Game.sanitizeVitals(out.hero, h);
    out.hero.bank = Game.sanitizeBank ? Game.sanitizeBank(h.bank) : undefined; if (!out.hero.bank) delete out.hero.bank;
    // montaria (src/game/mount.js): os animais comprados, o que vai junto, o alugado e se está na sela; saves de antes chegam a pé
    if (Game.sanitizeMount) Game.sanitizeMount(out.hero, h);
    // o Rei da Cova (src/game/king.js): a contagem da noite, a bênção, a revanche da semana e a Mordida Real; saves de antes chegam sem
    if (Game.sanitizeKing) Game.sanitizeKing(out.hero, h);
    if (Game.sanitizeVigil) Game.sanitizeVigil(out.hero, h);
    const w = s.world || {};
    const contracts = w.contracts && Array.isArray(w.contracts.list) ? { day: Math.round(num(w.contracts.day, 0, 0, 1e6)), list: w.contracts.list.filter(c => c && D.contractTemplates.some(t => t.id === c.tpl)).slice(0, 3).map(c => ({ tpl: c.tpl, n: Math.round(num(c.n, 1, 1, 99)), progress: Math.round(num(c.progress, 0, 0, 999)), state: ['open', 'accepted', 'done', 'claimed'].includes(c.state) ? c.state : 'open', gold: Math.round(num(c.gold, 50, 0, 1e6)), xp: Math.round(num(c.xp, 20, 0, 1e6)) })) } : { day: 0, list: [] };
    out.world = { day: Math.round(num(w.day, 1, 1, 1e6)), time: num(w.time, 8, 0, 23.99), city: cleanId(w.city, valid.city, O.city), weather: WEATHERS.includes(w.weather) ? w.weather : 'clear', contracts,
      sold: { day: Math.round(num(w.sold && w.sold.day, 0, 0, 1e6)), ids: Array.isArray(w.sold && w.sold.ids) ? w.sold.ids.filter(x => typeof x === 'string').slice(0, 80) : [] }, visited: Array.isArray(w.visited) ? w.visited.filter(valid.city) : [O.city], duelSeq: Math.round(num(w.duelSeq, 0, 0, 1e6)) };
    // viagem a pé em andamento (src/game/road.js): durante a estrada a cidade é sempre a de origem
    const road = Game.sanitizeRoad && Game.sanitizeRoad(w.road); if (road) { out.world.road = road; out.world.city = road.from; }
    // covis da estrada (src/game/cave.js): salas vencidas e baú aberto da semana; saves de antes chegam sem
    const caves = Game.sanitizeCaves && Game.sanitizeCaves(w.caves); if (caves) out.world.caves = caves;
    // jornadas das cidades (src/game/journey.js): o capítulo de cada uma; saves de antes chegam sem
    const jrn = Game.sanitizeJourneys && Game.sanitizeJourneys(w.journeys); if (jrn) out.world.journeys = jrn;
    // covis trancados (src/game/unlocks.js): a etapa de cada missão; saves de antes chegam pela migração v3
    const unl = Game.sanitizeUnlocks && Game.sanitizeUnlocks(w.unlock); if (unl) out.world.unlock = unl;
    // subregiões (src/game/regions.js): moradores vencidos no dia, covas cavadas, máscara vestida, progresso dos ritos
    const rgs = Game.sanitizeRegions && Game.sanitizeRegions(w.regions); if (rgs) out.world.regions = rgs;
    const cqs = Game.sanitizeCq && Game.sanitizeCq(w.cq); if (cqs) out.world.cq = cqs;                 // pedidos (src/game/cityquests.js)
    const alc = Game.sanitizeAlch && Game.sanitizeAlch(w.alch); if (alc) out.world.alch = alc;          // receitas já destiladas
    if (Game.sanitizeOrder) Game.sanitizeOrder(out.hero, h, out.world, w);                             // Ordem da Vigília (src/game/order.js)
    const map = Game.sanitizeMap && Game.sanitizeMap(w.map); if (map) out.world.map = map;     // o que já saiu das nuvens no mapa do mundo (src/game/worldmap.js)
    if (w.forest && typeof w.forest === 'object') out.world.forest = { day: Math.round(num(w.forest.day, 0, 0, 1e6)), sap: Array.isArray(w.forest.sap) ? w.forest.sap.filter((x, i, a) => Number.isInteger(x) && x >= 0 && x < 7 && a.indexOf(x) === i) : [],
      beaten: Array.isArray(w.forest.beaten) ? w.forest.beaten.filter(x => typeof x === 'string' && /^f[hv]_\d+_\d$/.test(x)).slice(0, 12) : [] };
    // encontros: o da Floresta Ancestral de hoje e o que apareceu nas últimas viagens (para não repetir)
    const fenc = Game.sanitizeForestEnc && Game.sanitizeForestEnc(w.fenc); if (fenc) out.world.fenc = fenc;
    out.world.encSeen = Array.isArray(w.encSeen) ? w.encSeen.filter(x => typeof x === 'string' && x.length < 40).slice(-(Game.ENC_SEEN_MAX || 24)) : [];
    if (w.vamps && typeof w.vamps === 'object') out.world.vamps = { night: Math.round(num(w.vamps.night, 0, -1, 1e6)), beaten: Array.isArray(w.vamps.beaten) ? w.vamps.beaten.filter(x => typeof x === 'string' && /^vamp_/.test(x)).slice(0, 12) : [] };
    if ((+s.v || 1) < 2) Game.migrateLeagues(s);          // sanitize chamado direto (testes, importação) com save da versão 1
    if ((+s.v || 1) < 3 && Game.migrateUnlocks) Game.migrateUnlocks(s);   // … e da versão 2 (covis trancados, src/game/unlocks.js)
    const l = s.ladder || {}; out.ladder = { league: Math.round(num(l.league, 0, 0, D.divisions.length - 1)), defeated: Array.isArray(l.defeated) ? l.defeated.filter((id, i, a) => valid.rival(id) && a.indexOf(id) === i) : [] };
    // lutas da escada de hoje e experiência guardada pelo teto (src/game/arena.js); saves de antes chegam sem
    const today = Game.sanitizeToday && Game.sanitizeToday(l.today); if (today) out.ladder.today = today;
    // estudo do rival: só rivais que existem e ainda não caíram, 1 a 5 marcas
    if (l.study && typeof l.study === 'object') { const sd = {}; for (const id in l.study) { const n = Math.round(num(l.study[id], 0, 0, 5)); if (n > 0 && valid.rival(id) && !out.ladder.defeated.includes(id)) sd[id] = n; } if (Object.keys(sd).length) out.ladder.study = sd; }
    const bank = Math.round(num(h.xpBank, 0, 0, 1e9)); if (bank > 0) out.hero.xpBank = bank;
    const st = s.stats || {}; out.stats = {}; for (const k of ['wins', 'losses', 'yields', 'quickWins', 'goldEarned', 'signature', 'counters', 'fights', 'bestTurns', 'trips']) out.stats[k] = Math.round(num(st[k], 0, 0, 1e9));
    // fontes de experiência fora da escada (src/game/side.js): treino, bicos, descobertas, cartaz, torneio. Saves de antes chegam sem
    const side = Game.sanitizeSide && Game.sanitizeSide(s.side); if (side) out.side = side;
    const fl = s.flags || {}; out.flags = { finished: !!fl.finished, assistUsed: !!fl.assistUsed, imported: !!fl.imported };
    if (fl.oldCrown) out.flags.oldCrown = true;           // venceu o Imperador antigo (nível 30): fica registrado
    const cx = s.codex || {}; out.codex = { rivals: Array.isArray(cx.rivals) ? cx.rivals.filter(valid.rival) : [], items: Array.isArray(cx.items) ? cx.items.filter(valid.item) : [], styles: Array.isArray(cx.styles) ? cx.styles.filter(valid.style) : [] };
    const rc = s.records || {}; const rec = r => ({ fewestTurns: Math.round(num(r && r.fewestTurns, 0, 0, 999)), flawless: Math.round(num(r && r.flawless, 0, 0, 9999)) }); out.records = { normal: rec(rc.normal), assist: rec(rc.assist) };
    // coerência: a divisão guardada (o rótulo do espaço do save) é sempre a que os rivais derrotados abrem: nem acima (save editado)
    // nem abaixo (save da versão 1, que a migração zera antes de saber quais rivais continuam vencidos)
    out.ladder.league = Game.unlockedDiv(out);
    if (out.hero.level > 1 || out.hero.xp) { /* o nível já foi validado */ }
    return out;
  };

  // ---------- nível, pontos, estilos ----------
  // teto de um atributo: 60 até o nível 30 (o jogo antigo parava no 30) e 2 por nível depois (150 no 75). O 60 fixo travava o
  // arqueiro do nível 31 em diante: precisão parada em 60, pontos sobrando, e os rivais (que não têm teto) seguiam crescendo
  Game.attrMax = level => Math.max(60, 2 * (level | 0));
  Game.spendAttr = function (hero, k) { if (hero.unspent <= 0 || !D.attrs.includes(k) || hero.attrs[k] >= Game.attrMax(hero.level)) return false; hero.attrs[k]++; hero.unspent--; return true; };
  Game.nodeState = function (hero, id) {
    const n = D.styleNodes[id]; if (!n) return 'locked'; if (hero.styleNodes.includes(id)) return 'learned';
    const prev = D.styles[n.style].tree.find(x => x.tier === n.tier - 1); if (prev && !hero.styleNodes.includes(prev.id)) return 'locked';
    return hero.stylePoints >= n.cost ? 'available' : 'poor';
  };
  Game.learnNode = function (hero, id) {
    if (Game.nodeState(hero, id) !== 'available') return false; const n = D.styleNodes[id];
    hero.stylePoints -= n.cost; hero.styleNodes.push(id);
    if (n.skill && !hero.loadout.includes(n.skill) && hero.loadout.length < 6) hero.loadout.push(n.skill);
    return true;
  };
  Game.styleSwitchCost = hero => 60 * hero.level;
  Game.setStyle = function (hero, id) { if (!D.styles[id] || hero.styleId === id) return false; const c = Game.styleSwitchCost(hero); if (hero.gold < c && hero.styleId) return false; if (hero.styleId) hero.gold -= c; hero.styleId = id; return true; };
  Game.knownSkills = hero => {
    const out = new Set(hero.skills); for (const id of hero.styleNodes) { const n = D.styleNodes[id]; if (n && n.skill && n.style === hero.styleId) out.add(n.skill); }
    const S = D.styles[hero.styleId]; if (S && hero.styleNodes.includes(S.tree[4].id)) out.add(S.signature);
    if (Game.lineageSkills) for (const id of Game.lineageSkills(hero)) out.add(id);
    return Array.from(out).filter(id => D.skills[id] && D.skills[id].kind !== 'passive');
  };
  Game.loadoutOf = hero => { const known = new Set(Game.knownSkills(hero)); return hero.loadout.filter(id => known.has(id)).slice(0, 6); };
  Game.learnBook = function (hero, skillId) { if (hero.skills.includes(skillId)) return false; hero.skills.push(skillId); if (hero.loadout.length < 6) hero.loadout.push(skillId); return true; };
  Game.setLoadout = function (hero, list) { const known = new Set(Game.knownSkills(hero)); hero.loadout = list.filter((id, i, a) => known.has(id) && a.indexOf(id) === i).slice(0, 6); };

  // ---------- equipamento e dinheiro ----------
  /** Veste a peça da bolsa no espaço dela. slot = 'alt' manda um arco, uma besta ou uma peça única para a mão secundária (#116). */
  Game.equip = function (hero, itemId, slot) {
    const it = D.item(itemId), i = hero.bag.indexOf(itemId); if (!it || i < 0 || it.slot === 'consumable' || it.slot === 'book') return false;
    slot = slot || it.slot;
    if (slot === 'alt' ? !D.altOk(it) : slot !== it.slot) return false;
    const cur = hero.equipment[slot]; hero.bag.splice(i, 1); if (cur) hero.bag.push(cur); hero.equipment[slot] = itemId; return true;
  };
  /** Troca a arma da mão com a secundária fora da luta (sem custo: o turno só pesa na luta). A da mão só vai para as costas se couber
   *  lá (arco, besta, peça única); senão a troca não sai. Mão vazia: a secundária vem para a mão e as costas ficam vazias. */
  Game.swapHands = function (hero) {
    const eq = hero.equipment, a = eq.alt, w = eq.weapon; if (!a) return false;
    if (w && !D.altOk(D.item(w))) return false;
    eq.weapon = a; eq.alt = w || null; return true;
  };
  Game.unequip = function (hero, slot) { const cur = hero.equipment[slot]; if (!cur) return false; hero.equipment[slot] = null; hero.bag.push(cur); return true; };
  Game.canAfford = (hero, price) => hero.gold >= price;
  /** Barbeiro da taverna: o herói já criado troca penteado, barba e cor do cabelo (antes só dava na criação). Preço pequeno que
   *  sobe devagar com o nível (12 no nível 1, teto 60): um luxo, não um imposto. Só cobra se algo mudou; mulher não tem barba. */
  Game.barberPrice = function (hero) { return Math.min(60, 12 + 2 * Math.max(0, (hero.level | 0) - 1)); };
  Game.barber = function (state, pick) {
    const hero = state.hero, lk = hero.look, sex = lk.sex === 'f' ? 'f' : 'm';
    const hs = Math.round(clamp(+pick.hairStyle || 0, 0, D.hairStyles.length - 1)), bd = sex === 'f' ? 0 : Math.round(clamp(+pick.beard || 0, 0, D.beards.length - 1));
    const hair = D.looks.hair.includes(pick.hair) ? pick.hair : lk.hair, cost = Game.barberPrice(hero);
    if (hs === (lk.hairStyle | 0) && bd === (lk.beard | 0) && hair === lk.hair) return { ok: false, why: 'same', cost };
    if (hero.gold < cost) return { ok: false, why: 'gold', cost };
    hero.gold -= cost; lk.hairStyle = hs; lk.beard = bd; lk.hair = hair;
    return { ok: true, cost };
  };
  Game.buy = function (state, itemId, price) {
    const hero = state.hero, it = D.item(itemId); if (!it || hero.gold < price) return false;
    if (it.slot === 'consumable') { if ((hero.inventory[itemId] || 0) >= 9) return false; hero.inventory[itemId] = (hero.inventory[itemId] || 0) + 1; }
    else if (it.slot === 'book') { if (!Game.learnBook(hero, it.skill)) return false; }
    else { if (hero.bag.length >= 60) return false; hero.bag.push(itemId); }
    hero.gold -= price; if (it.slot !== 'consumable' && !state.codex.items.includes(itemId)) state.codex.items.push(itemId);
    if (it.slot !== 'consumable') state.world.sold.ids.push(itemId); return true;
  };
  /** Uma peça saiu de vez (vendida, roubada): o encantamento e a runa vão junto com a última cópia (comprar a mesma arma de novo
   *  não traz o encantamento de graça). Confere bolsa, todos os espaços vestidos e o cofre do banco. */
  Game.forgetItem = function (hero, itemId) {
    const kept = hero.bag.includes(itemId) || Object.values(hero.equipment).includes(itemId) || (Game.inVault && Game.inVault(hero, itemId));
    if (kept) return;
    if (hero.enchants && hero.enchants[itemId]) delete hero.enchants[itemId];
    if (hero.runes && hero.runes[itemId]) delete hero.runes[itemId];
  };
  Game.sell = function (hero, itemId) {
    const i = hero.bag.indexOf(itemId), it = D.item(itemId); if (i < 0 || !it || it.relic) return 0; hero.bag.splice(i, 1); hero.gold += it.sell;   // relíquia de jornada: única, não se vende
    Game.forgetItem(hero, itemId);
    return it.sell;
  };
  Game.commitBag = (hero, f) => { hero.inventory = {}; for (const id in f.bag) if (f.bag[id] > 0) hero.inventory[id] = f.bag[id]; };

  // ---------- tempo, dia, lojas e contratos ----------
  // o.fight: as horas da própria luta não devolvem vida (src/game/vitals.js); os dias que viram pagam o banco (src/game/bank.js)
  Game.advanceTime = function (state, hours, o) {
    const w = state.world; w.time += hours; let rolled = 0;
    while (w.time >= 24) { w.time -= 24; w.day++; rolled++; }
    if (!(o && o.fight) && Game.vitalsRegen) Game.vitalsRegen(state, hours);
    if (rolled && Game.bankDays) Game.bankDays(state, rolled);
    if (rolled && Game.vitalsDays) Game.vitalsDays(state, rolled);
    if (rolled) Game.refreshWorld(state); return rolled;
  };
  /** Dormir até o amanhecer. kind: 'room' (quarto pago: tudo de volta + Descansado) ou 'hall' (salão comum, grátis). */
  // → o que aconteceu na noite (rua: roubado ou não), para a tela mostrar
  Game.sleepUntilMorning = function (state, kind) {
    const w = state.world, night = w.day; let rolled = 0; if (w.time >= 6) { w.day++; rolled = 1; } w.time = 6;
    if (rolled && Game.bankDays) Game.bankDays(state, 1);
    Game.refreshWorld(state);
    if (Game.restVitals) return Game.restVitals(state, kind || 'room', night);
    state.hero.rested = 3; return { kind: 'room' };
  };
  Game.refreshWorld = function (state) {
    const w = state.world; const r = AoB.dailyRng(state.seed, w.day, 'weather'); w.weather = r.pick(WEATHERS);
    if (w.contracts.day !== w.day) w.contracts = { day: w.day, list: Game.rollContracts(state) };
    if (w.sold.day !== w.day) w.sold = { day: w.day, ids: [] };
    if (Game.kingRefresh) Game.kingRefresh(state);           // a Mordida Real passa quando os dias dela acabam (src/game/king.js)
  };
  Game.rollContracts = function (state) {
    const r = AoB.dailyRng(state.seed, state.world.day, 'contracts'), tier = D.divisions[Game.unlockedDiv(state)].tier, goldBase = [60, 150, 400, 900, 2200][tier], list = [];
    const pool = D.contractTemplates.filter(t => t.id !== 'ranged' || true), used = new Set();
    while (list.length < 3) {
      const t = r.pick(pool); if (used.has(t.id)) continue; used.add(t.id);
      const n = r.pick(t.n); list.push({ tpl: t.id, n, progress: 0, state: 'open', gold: Math.round(goldBase * (0.8 + 0.12 * (t.n.indexOf(n) + 1)) * (t.id === 'flawless' ? 1.4 : 1)), xp: Math.round((18 + 9 * state.hero.level) * 1.5) });
    }
    return list;
  };
  Game.contractText = c => { const t = D.contractTemplates.find(x => x.id === c.tpl); return t ? t.text.replace('{n}', c.n) : '?'; };
  Game.shopPrice = (state, it) => { const city = D.cities[state.world.city], spec = city && it.cls && city.specialty.includes(it.cls) || (it.kind && city.specialty.includes(it.kind)); return Math.round(it.price * (spec ? 0.9 : 1) * (1 - (Game.renownDiscount ? Game.renownDiscount(state) : 0))); };   // fama: até −8%
  Game.shopStock = function (state, shop) {
    const w = state.world, city = D.cities[w.city], r = AoB.dailyRng(state.seed, w.day, 'shop:' + shop + ':' + w.city), lg = D.divisions[Game.unlockedDiv(state)].tier, maxT = Math.min(4, lg + 1), all = D.items;   // a categoria da divisão aberta + 1
    const sold = new Set(w.sold.ids), picks = [];
    // excl: peças de subregião (src/game/regions.js) só se compram lá — nunca aparecem nas lojas da cidade
    const poolOf = filter => Object.keys(all).filter(id => filter(all[id]) && !all[id].excl && !sold.has(id));
    const take = (pool, n, tierFn) => { const left = pool.slice(); for (let i = 0; i < n && left.length; i++) { const id = r.weighted(left, x => tierFn(all[x])); left.splice(left.indexOf(id), 1); picks.push(id); } };
    const tierW = it => (it.tier === lg ? 4 : it.tier === lg - 1 ? 3 : it.tier === lg + 1 ? 1.2 : it.tier < lg - 1 ? 0.5 : 0.1);
    if (shop === 'smith') take(poolOf(it => it.slot === 'weapon' && it.cls !== 'xbow' && it.tier <= maxT && it.id !== 'w_fist_0'), 6, it => tierW(it) * (city.specialty.includes(it.cls) ? 2 : 1));
    else if (shop === 'armorer') { take(poolOf(it => it.slot === 'body' && it.tier <= maxT), 3, tierW); take(poolOf(it => it.slot === 'head' && it.tier <= maxT), 2, tierW); take(poolOf(it => it.slot === 'offhand' && it.tier <= maxT), 3, it => tierW(it) * (city.specialty.includes(it.kind) ? 2 : 1)); }
    else if (shop === 'arcane') {
      const unknown = list => list.map(b => 'book_' + b).filter(id => !sold.has(id) && !state.hero.skills.includes(all[id].skill) && !(Game.knownSkills(state.hero).includes(all[id].skill)));
      take(poolOf(it => it.slot === 'charm' && !it.relic && it.tier <= maxT + 1), 2, it => 1); take(unknown(D.skillBooks), 3, it => (city.bookSpecialty.includes(it.skill) ? 3 : 1));
      take(unknown(D.spellBooks), 1, it => 1);          // o feitiço do dia vem depois (o sorteio dos tomos de antes não muda)
    }
    // item "raro do dia": um passo acima da liga, mais caro
    const stock = picks.map(id => ({ id, price: Game.shopPrice(state, all[id]) }));
    if (shop === 'smith' || shop === 'armorer') {
      const rare = poolOf(it => (shop === 'smith' ? it.slot === 'weapon' && it.cls !== 'xbow' : it.slot === 'body') && it.tier === Math.min(4, lg + 1) && !stock.some(s => s.id === it.id)); if (rare.length) { const id = r.pick(rare); stock.push({ id, price: Math.round(all[id].price * 1.25), featured: true }); }
    }
    // Peças dos espaços novos: sorteio com um gerador à parte, DEPOIS de tudo, para o estoque de sempre do dia não mudar
    // (os saves em andamento veem as mesmas armas e armaduras; só ganham as prateleiras novas).
    const r2 = AoB.dailyRng(state.seed, w.day, 'shop2:' + shop + ':' + w.city), more = [];
    const take2 = (pool, n, tierFn) => { const left = pool.slice(); for (let i = 0; i < n && left.length; i++) { const id = r2.weighted(left, x => tierFn(all[x])); left.splice(left.indexOf(id), 1); more.push(id); } };
    if (shop === 'smith') take2(poolOf(it => it.slot === 'ranged' && it.tier <= maxT), 2, tierW);
    // bestas (#116): uma por dia na ferraria, com o gerador à parte e DEPOIS do resto (o estoque de sempre do dia não muda)
    if (shop === 'smith') { const r3 = AoB.dailyRng(state.seed, w.day, 'shop3:' + w.city); const pool = poolOf(it => it.cls === 'xbow' && it.tier <= maxT); if (pool.length) more.push(r3.weighted(pool, x => tierW(all[x]))); }
    else if (shop === 'armorer') for (const sl of ['hands', 'legs', 'feet']) take2(poolOf(it => it.slot === sl && it.tier <= maxT), 2, tierW);
    else if (shop === 'arcane') take2(poolOf(it => it.slot === 'ring' && it.tier <= maxT + 1), 1, () => 1);
    for (const id of more) stock.push({ id, price: Game.shopPrice(state, all[id]) });
    // peça única da mão secundária desta cidade (Chicote em Gorkhal, Tocha no Porto, Sopro em Sylvaneth): sempre na prateleira, até ser
    // comprada (uma por herói: vendida, volta)
    const h = state.hero, owned = id => h.bag.includes(id) || Object.values(h.equipment).includes(id);
    for (const id in all) { const it = all[id]; if (it.unique && it.city === w.city && it.shop === shop && !owned(id)) stock.push({ id, price: Game.shopPrice(state, it) }); }
    return stock.sort((a, b) => all[a.id].tier - all[b.id].tier || all[a.id].price - all[b.id].price);
  };
  Game.supplyStock = (state) => ['pot_hp_s', 'pot_hp_m', 'pot_hp_l', 'pot_mp_s', 'antidote', 'smoke', 'scroll_barrier', 'bomb'].map(id => ({ id, price: D.consumables[id].price }));

  // ---------- escada de ligas e duelos ----------
  // Ligas por cidade (src/data/world.js D.divisions): as divisões se abrem em ordem, uma depois da outra, atravessando as cidades.
  // `div` é o índice da divisão do rival; `league` dele continua sendo a categoria de força (0..4), como em todo oponente.
  Game.divRivals = i => D.rivalOrder.filter(id => D.rivals[id].div === i);
  Game.leagueRivals = Game.divRivals;
  Game.divCleared = (state, i) => Game.divRivals(i).every(id => state.ladder.defeated.includes(id));
  /** A divisão aberta agora: a primeira que ainda tem rival de pé (a última, se todas caíram). */
  Game.unlockedDiv = function (state) { let i = 0; while (i < D.divisions.length - 1 && Game.divCleared(state, i)) i++; return i; };
  Game.unlockedLeague = Game.unlockedDiv;
  // categoria de força (0..4) da divisão aberta: é ela que manda nas lojas, contratos, encantamentos e poções do rival; e a primeira
  // divisão que chega a uma categoria (para dizer "a partir de onde" um serviço abre)
  Game.openTier = state => D.divisions[Game.unlockedDiv(state)].tier;
  Game.tierDiv = t => D.divisions.find(d => d.tier >= t) || D.divisions[D.divisions.length - 1];
  /** Todas as divisões vencidas (o Imperador caiu). */
  Game.allLeaguesDone = state => D.divisions.every((d, i) => Game.divCleared(state, i));
  /** Coroa de uma cidade: as 3 divisões da liga dela vencidas. */
  Game.cityCrown = (state, city) => !!D.cityLeagues[city] && D.cityLeagues[city].divs.every(i => Game.divCleared(state, i));
  /** Pode lutar na divisão i? → { ok, kind, why }. kind: 'prev' (falta a divisão/coroa anterior) ou 'level' (falta o nível mínimo
   *  da liga da cidade). Onde a luta acontece (a arena da cidade) a tela cuida: a escada de uma cidade só aparece na arena dela. */
  Game.divGate = function (state, i) {
    const d = D.divisions[i], u = Game.unlockedDiv(state), CL = D.cityLeagues[d.city];
    if (i > u) {
      const p = D.divisions[i - 1], pc = D.cityLeagues[p.city];
      return { ok: false, kind: 'prev', why: p.city !== d.city || d.final ? `Antes, a ${pc.crown} (${pc.name}, em ${D.cities[p.city].name}).` : `Antes, vença a divisão ${p.name}.` };
    }
    if (!d.final && state.hero.level < CL.min) return { ok: false, kind: 'level', why: `A ${CL.name} só aceita gladiador do nível ${CL.min} em diante. Você é ${state.hero.level}: suba fora da arena (estrada, floresta, covis, cartaz, torneio).` };
    return { ok: true, kind: '', why: '' };
  };
  Game.rivalState = function (state, id) {
    const r = D.rivals[id], done = state.ladder.defeated.includes(id);
    if (done) return 'beaten';
    if (!Game.divGate(state, r.div).ok) return 'locked';
    if (r.champion) { const mates = Game.divRivals(r.div).filter(x => !D.rivals[x].champion); if (!mates.every(x => state.ladder.defeated.includes(x))) return 'locked'; }
    return 'open';
  };
  // a liga de cada cidade só luta na arena dela: os rivais da Clareira esperam em Sylvaneth. A próxima liga é a da primeira cidade
  // (na ordem do mundo) sem coroa; com as quatro coroas, a Coroa das Quatro Arenas no Porto; depois dela, null
  Game.leagueHere = state => D.cityLeagues[state.world.city] || null;
  Game.nextLeague = function (state) {
    for (const c of D.leagueCityOrder) if (!Game.cityCrown(state, c)) { const CL = D.cityLeagues[c]; return { city: c, CL, div: CL.divs[0], gate: Game.divGate(state, CL.divs[0]) }; }
    const fi = D.divisions.length - 1; if (Game.divCleared(state, fi)) return null;
    return { city: D.divisions[fi].city, CL: null, div: fi, gate: Game.divGate(state, fi) };
  };
  /** Saves de antes das ligas por cidade (versão 1): os rivais da Bronze e da Ferro de antes são as duas primeiras divisões do
   *  Porto (mesmos rivais, mesma ordem) e continuam vencidos. Os outros mudaram de cidade e de nível: voltam a ser lutas novas (o
   *  códex lembra deles). O fim de jogo de antes (o Imperador no nível 30) não é mais o fim: a Coroa agora vem depois do Fosso. */
  Game.migrateLeagues = function (s) {
    if (!s || typeof s !== 'object') return s;
    const l = s.ladder; if (l && Array.isArray(l.defeated)) l.defeated = l.defeated.filter(id => D.rivals[id] && D.rivals[id].div <= 1);
    if (l) l.league = 0;
    if (s.flags) { if (s.flags.finished) s.flags.oldCrown = true; s.flags.finished = false; }
    s.v = 2; return s;
  };
  if (AoB.Save && AoB.Save.MIGRATIONS) AoB.Save.MIGRATIONS[1] = Game.migrateLeagues;
  /** Três duelos rápidos do dia (semente = dia + sequência), na faixa de nível do herói. */
  Game.quickDuels = function (state) {
    const w = state.world, r = AoB.dailyRng(state.seed, w.day * 100 + w.duelSeq, 'duels'), hero = state.hero, out = [];
    const rc = AoB.dailyRng(state.seed, w.day * 100 + w.duelSeq, 'cultures');      // à parte: saves antigos veem os mesmos duelos de antes
    const diffs = [{ id: 'easy', name: 'Fácil', dl: -2, mul: 0.8, hp: 1.0, dm: 0.9 }, { id: 'normal', name: 'Normal', dl: 0, mul: 1, hp: 1.2, dm: 1.15 }, { id: 'hard', name: 'Difícil', dl: 2, mul: 1.3, hp: 1.4, dm: 1.3 }];
    const styleW = ['bruto', 'cauteloso', 'cacador', 'duelista', 'mago', 'tatico'];
    for (const df of diffs) {
      const level = clamp(hero.level + df.dl, 1, Game.MAX_LEVEL), ramp = Math.min(1, level * 0.14), tier = Game.tierOf(level), originId = r.pick(D.originOrder);
      const cls = r.pick(['sword', 'axe', 'hammer', 'dagger', 'spear', 'bow', 'staff', 'fist']), kind = r.pick(['light', 'medium', 'heavy']), ai0 = cls === 'bow' ? 'cacador' : cls === 'staff' ? 'mago' : r.pick(styleW);
      // o jeito de lutar combina com a arma: martelo "caçador" fugia em vez de chegar perto e lança "maga" esperava magias que não tinha.
      // Troca sem novo sorteio (o resto do duelo do dia fica igual): caçador sem arco vira tático, mago sem cajado vira cauteloso.
      const ai = ai0 === 'cacador' && cls !== 'bow' ? 'tatico' : ai0 === 'mago' && cls !== 'staff' ? 'cauteloso' : ai0;
      const prof = { for: r.int(1, 4), agi: r.int(1, 4), def: r.int(1, 4), pre: r.int(1, 3), int: cls === 'staff' ? 5 : 0, sor: r.int(0, 2) };
      const skills = []; if (cls === 'staff') skills.push('fireball', 'arcane_shield'); else if (cls === 'bow') skills.push('volley'); else if (cls === 'dagger') skills.push('deep_cut'); else skills.push('power_strike');
      const heavies = { sword: 'h_cleave', axe: 'h_cleave', hammer: 'h_crush', dagger: 'h_knives', spear: 'h_pierce', bow: 'h_volley', staff: 'h_inferno', fist: 'h_cleave' }; skills.push(heavies[cls]);
      // o sexo sai primeiro e o nome e o apelido vêm da lista desse sexo (antes eram sorteados à parte e não combinavam)
      const sex = r.chance(0.4) ? 'f' : 'm';
      out.push({ id: 'duel_' + df.id, quick: true, name: `${r.pick(D.duelNames[sex])} ${D.forSex(r.pick(D.duelNames.epithet), sex)}`, title: `Duelo ${df.name}`, league: Math.min(4, tier), level, origin: originId, weapon: `w_${cls}_${tier}`, offhand: cls === 'sword' && r.chance(0.5) ? `s_${tier}` : null,
        body: `b_${kind}_${tier}`, head: tier > 0 ? `h_${tier - 1}` : null, profile: prof, skills, ai, hpMul: +(1 + (df.hp - 1) * ramp).toFixed(2), dmgMul: +(1 + (df.dm - 1) * ramp).toFixed(2),
        look: { sex, skin: r.pick(D.npcSkins[originId]), hair: r.pick(D.looks.hair), tint: r.pick(D.looks.tint), plume: r.pick(D.looks.plume), ...Game.npcHair(r, sex, originId), scale: r.float(0.95, 1.08) }, reward: null, quickGold: df.mul * 1.15, quickXp: df.mul * (Game.ARENA ? Game.ARENA.QUICK_XP : 0.55), arena: true, diff: df.id, intro: 'Um desafiante do quadro de duelos entra na areia.', defeat: 'Boa luta.', taughtBy: 'Duelo rápido: sem história, só prática.' });
      // humano: ganha uma cultura (e o nome de lá), sorteada à parte — o resto do duelo fica idêntico ao de antes
      if (originId === 'humano') { const dd = out[out.length - 1], C = D.cultures[rc.pick(D.cultureOrder)]; dd.culture = C.id; if (C.names) dd.name = `${rc.pick(C.names[sex])} ${dd.name.split(' ').slice(1).join(' ')}`; }
    }
    return out;
  };

  // ---------- resultado de uma luta (aplicado ao save exatamente uma vez) ----------
  Game.applyFightResult = function (state, B, foeDef, result, assist) {
    const hero = state.hero, st = state.stats, rewards = { xp: 0, gold: 0, levels: [], drop: null, penalty: 0, contractsDone: [], result }, level0 = hero.level;
    st.fights++; const rec = assist ? state.records.assist : state.records.normal;
    if (assist) state.flags.assistUsed = true;
    // contratos: andam com qualquer resultado (menos "vitória"), só vencendo
    const bump = (metric, n) => { for (const c of state.world.contracts.list) { const t = D.contractTemplates.find(x => x.id === c.tpl); if (c.state === 'accepted' && t && t.metric === metric && c.progress < c.n) { c.progress = Math.min(c.n, c.progress + n); if (c.progress >= c.n) { c.state = 'done'; rewards.contractsDone.push(c.tpl); } } } };
    // escada de ligas (src/game/arena.js): conta a luta do dia com qualquer resultado; a vitória paga o que o público ainda dá
    const ladder = !!(Game.isLadder && Game.isLadder(foeDef)), crowd = ladder ? Game.leagueCount(state) : 1, league0 = Game.unlockedDiv(state);
    if (ladder) rewards.crowd = crowd;
    st.signature += B.stats.signature; st.counters += B.stats.counters; bump('counters', B.stats.counters); bump('signature', B.stats.signature); bump('ranged', B.stats.ranged);
    if (result === 'win') {
      st.wins++; if (foeDef.quick) st.quickWins++;
      if (B.spared && Game.onSpared) Game.onSpared(state, rewards);      // poupado conta como vitória, e fica na conta (src/game/vigil.js)
      const rw = Game.rewardFor(hero, foeDef, B), rematch = !foeDef.quick && state.ladder.defeated.includes(foeDef.id);
      rewards.xp = Math.round(rw.xp * (rematch ? 0.3 : 1) * crowd); rewards.gold = Math.round(rw.gold * (rematch ? 0.3 : 1) * crowd); hero.gold += rewards.gold; st.goldEarned += rewards.gold;
      // o voto do Juramentado (src/game/sublineages.js): lutar preso a ele ensina mais (+20% de experiência)
      if (Game.subXpMul) { const m = Game.subXpMul(hero); if (m !== 1) { const ex = Math.round(rewards.xp * (m - 1)); rewards.xp += ex; rewards.vowXp = ex; } }
      // arena (escada e duelo rápido): até o teto da liga; o que passa fica guardado para a liga seguinte
      // o teto pode ter subido desde a última luta (o herói passou do nível mínimo da liga seguinte fora da arena): a reserva entra antes
      if (Game.isArenaXp && Game.isArenaXp(foeDef) && Game.releaseBank) { const b0 = Game.releaseBank(state); if (b0) rewards.bankOut = b0; }
      if (Game.isArenaXp && Game.isArenaXp(foeDef)) { const ax = Game.gainArenaXp(state, rewards.xp); if (rewards.bankOut) ax.levels = rewards.bankOut.levels.concat(ax.levels); rewards.levels = ax.levels; if (ax.banked) rewards.banked = { xp: ax.banked, cap: Game.arenaCap(state), bank: hero.xpBank }; }
      else rewards.levels = Game.gainXp(hero, rewards.xp);
      if (hero.rested > 0) hero.rested--;
      // espólio: uma poção de vida que o oponente não chegou a beber vai para a sua bolsa (a maior; até 9 por tipo). Vencer rápido rende mais
      const left = Object.keys(B.e.bag || {}).filter(id => B.e.bag[id] > 0 && D.consumables[id] && D.consumables[id].use.heal).sort((x, y) => D.consumables[y].use.heal - D.consumables[x].use.heal);
      if (left.length && (hero.inventory[left[0]] || 0) < 9) { hero.inventory[left[0]] = (hero.inventory[left[0]] || 0) + 1; rewards.loot = left[0]; }
      if (!foeDef.quick && !rematch) {
        state.ladder.defeated.push(foeDef.id); if (!state.codex.rivals.includes(foeDef.id)) state.codex.rivals.push(foeDef.id);
        const dr = foeDef.drop; if (dr && B.rng.chance(dr.chance)) { rewards.drop = dr.item; const it = D.item(dr.item); if (it.slot === 'book') { if (!Game.learnBook(hero, it.skill)) { hero.gold += it.sell; rewards.drop = null; } } else { hero.bag.push(dr.item); if (!state.codex.items.includes(dr.item)) state.codex.items.push(dr.item); } }
        if (foeDef.final) state.flags.finished = true;
        state.ladder.league = Math.min(Game.unlockedDiv(state), D.divisions.length - 1);
        // divisão nova: a experiência guardada pelo teto entra agora, até o teto novo
        if (Game.unlockedDiv(state) > league0 && Game.releaseBank) { const bo = Game.releaseBank(state); if (bo) { rewards.bankOut = rewards.bankOut ? { xp: rewards.bankOut.xp + bo.xp, levels: rewards.bankOut.levels.concat(bo.levels) } : bo; rewards.levels = rewards.levels.concat(bo.levels); } }
        // coroa da cidade: a última divisão dela caiu agora (a tela de resultado mostra a coroa e aponta a próxima liga)
        const dv = D.divisions[foeDef.div]; if (dv && !dv.final && Game.divCleared(state, foeDef.div) && Game.cityCrown(state, dv.city)) rewards.crown = dv.city;
      }
      bump('wins', 1);
      if (B.stats.minHp >= 0.6) { bump('flawless', 1); rec.flawless++; }
      if (B.round <= 12) for (const c of state.world.contracts.list) { const t = D.contractTemplates.find(x => x.id === c.tpl); if (c.state === 'accepted' && t.metric === 'quick' && B.round <= c.n) { c.progress = c.n; c.state = 'done'; rewards.contractsDone.push(c.tpl); } }
      if (B.stats.items === 0) bump('noitems', 1);
      // criaturas: materiais (Essência Vampírica...) e o vampiro vencido some da rua até a próxima noite
      // Ferro-Estrela (Forja de Kharzum): rival novo da escada dá 2; luta rápida de arena tem chance (o dobro em Kharzum)
      const ferro = Game.ferroDrop ? Game.ferroDrop(state, foeDef, B.rng, !foeDef.quick && !rematch) : 0;
      if (ferro) { Game.addMat(hero, 'ferro_estrela', ferro); (rewards.mats = rewards.mats || {}).ferro_estrela = ferro; }
      // runas élficas das peças equipadas crescem com a vitória
      if (Game.growRunes) { const grown = Game.growRunes(hero); if (grown.length) rewards.runesGrown = grown; }
      if (foeDef.mats) { rewards.mats = rewards.mats || {}; for (const m in foeDef.mats) { const [lo, hi] = foeDef.mats[m], n = B.rng.int(lo, hi); Game.addMat(hero, m, n); rewards.mats[m] = n; } }
      if (foeDef.night && Game.beatVampire) Game.beatVampire(state, foeDef.id);
      if (foeDef.night && hero.lineage === 'luz') { Game.addMat(hero, 'lagrima', 1); (rewards.mats = rewards.mats || {}).lagrima = 1; }   // a Vigília colhe uma Lágrima de cada vampiro
      if (foeDef.grant && Game.grantLineage && Game.grantLineage(state, foeDef.grant)) rewards.lineage = foeDef.grant;
      if (foeDef.forest && !foeDef.heart && Game.beatForestFoe) Game.beatForestFoe(state, foeDef.id);       // some da trilha até amanhã (ou até a próxima noite)
      if (foeDef.heart && Game.winHeart && Game.winHeart(state)) rewards.heart = true;                       // a escolha (Natureza ou Sombras) acontece na floresta
      if (foeDef.trial && Game.winTrial) rewards.trial = Game.winTrial(state, foeDef.trial);                // Provas de Gorkhal: pontos + Marca (uma vez)
      // encontros de viagem (src/game/encounters.js): o encontro se resolve e paga o que guardava (baú, presente do viajante)
      if (foeDef.enc && Game.encWin) { const ex = Game.encWin(state, foeDef); if (ex) rewards.enc = ex; }
      // covis (src/game/cave.js): a sala fica limpa até a semana virar; o chefe libera o baú
      if (foeDef.cave && Game.caveWin) { const cv = Game.caveWin(state, foeDef); if (cv) rewards.cave = cv; }
      // jornada da cidade (src/game/journey.js): vigia, emboscada ou o mandante no covil — o capítulo fecha e paga, uma vez
      if (foeDef.journey && Game.journeyWin) { const jv = Game.journeyWin(state, foeDef); if (jv) { rewards.journey = jv; rewards.levels = rewards.levels.concat(jv.levels); } }
      // covis trancados (src/game/unlocks.js): vigia da enseada, chefe dos desertores, emboscada da prova, sentinela
      if (foeDef.unlock && Game.unlockWin) { const uv = Game.unlockWin(state, foeDef); if (uv) { rewards.unlock = uv; if (uv.levels) rewards.levels = rewards.levels.concat(uv.levels); } }
      // subregiões (src/game/regions.js): o morador vencido some até amanhã; a aposta paga; o caçador de recompensa tira uma estrela
      if ((foeDef.region || foeDef.bounty) && Game.regionWin) { const rg = Game.regionWin(state, foeDef); if (rg) { rewards.region = rg; if (rg.mats) { rewards.mats = rewards.mats || {}; for (const m in rg.mats) rewards.mats[m] = (rewards.mats[m] || 0) + rg.mats[m]; } } }
      // o guardião do rito de uma vertente (src/game/sublineages.js): vencer desperta a sublinhagem (paga o custo, +2 pontos)
      if (foeDef.grantSub && Game.grantSub && Game.grantSub(state, foeDef.grantSub)) rewards.sub = foeDef.grantSub;
      // cartaz de procurado (src/game/side.js): a recompensa do cartaz vem por cima do ouro da luta, uma vez
      if (foeDef.wanted && Game.wantedWin) { const wv = Game.wantedWin(state, foeDef); if (wv) { rewards.wanted = wv; rewards.levels = rewards.levels.concat(wv.levels); } }
      if (hero.omen && hero.omen.id === 'campos' && rewards.gold > 0) { const b = Math.round(rewards.gold * 0.25); hero.gold += b; st.goldEarned += b; rewards.gold += b; rewards.omenGold = b; }
      // renome (src/game/renown.js): só sobe; a cidade onde você está aplaude os feitos que ela admira
      if (Game.renownFor) { const rn = Game.renownFor(state, B, foeDef, rematch, level0); hero.renown += rn.total; rewards.renown = rn; }
      if (!rec.fewestTurns || B.round < rec.fewestTurns) rec.fewestTurns = B.round;
    } else if (result === 'lose' || result === 'draw') { st.losses++; rewards.penalty = result === 'lose' && !foeDef.noPenalty ? Game.lossPenalty(hero) : 0; hero.gold -= rewards.penalty; }
    else if (result === 'yield') { st.yields++; rewards.penalty = foeDef.noPenalty ? 0 : Math.round(Game.lossPenalty(hero) * 0.5); hero.gold -= rewards.penalty; }   // prova: tentar de novo não custa nada
    if (result !== 'win' && foeDef.enc && Game.encLose) Game.encLose(state, foeDef);       // o bando leva o que quis; o viajante é roubado
    if (result !== 'win' && (foeDef.region || foeDef.bounty) && Game.regionLose) { const rl = Game.regionLose(state, foeDef); if (rl) rewards.regionLost = rl; }   // aposta perdida, multa do caçador
    // estudo do rival (src/game/arena.js): a derrota na escada deixa uma marca para a revanche; a vitória apaga
    if (ladder && Game.studyAfter) { const n0 = Game.studyOf(state, foeDef.id), n = Game.studyAfter(state, foeDef, result); if (n > n0) rewards.study = n; }
    if (result !== 'win' && foeDef.journey && Game.journeyLose) Game.journeyLose(state, foeDef);   // a emboscada perdida não se repete na mesma viagem
    // o Rei da Cova decide aqui, vencido ou não: a bênção e a arma de osso, ou a Mordida Real do vivo que perde (perder não transforma)
    if (foeDef.king && Game.kingAfter) { const kv = Game.kingAfter(state, foeDef, result); if (kv) { rewards.king = kv; if (kv.sub) rewards.sub = kv.sub; } }
    // com o pedaço do selo no bolso, perder fora da arena devolve o selo aos desertores (src/game/unlocks.js)
    if (result !== 'win' && Game.unlockLose) { const ul = Game.unlockLose(state, foeDef); if (ul) rewards.unlockLost = ul; }
    // torneio da semana: vitória passa à próxima luta (a 3ª paga o prêmio); qualquer outro resultado tira você do torneio
    if (foeDef.tour && Game.tourAfter) { const tv = Game.tourAfter(state, foeDef, result); if (tv) { rewards.tour = tv; if (tv.levels) rewards.levels = rewards.levels.concat(tv.levels); } }
    if (hero.blessed > 0) hero.blessed--;                   // a Bênção da Floresta vale por luta, vencida ou não
    if (Game.encAfterFight) Game.encAfterFight(state);      // o aliado e o presságio também valem por luta
    if (Game.fxAfterFight) Game.fxAfterFight(state);        // cogumelo, sino, frio, insolação: valem por luta (src/game/regionverbs.js)
    // a vida que sobrou fica para a próxima luta; derrota sai carregado e cansado (src/game/vitals.js)
    if (Game.vitalsAfterFight) rewards.vitals = Game.vitalsAfterFight(state, B, foeDef, result);
    // a ronda da Ordem (src/game/order.js): a luta fecha, avança ou perde a ronda; e não gasta horas (senão amanhecia no meio dela)
    if (foeDef.ronda && Game.rondaAfterFight) { const rv = Game.rondaAfterFight(state, foeDef, result); if (rv) rewards.ronda = rv; }
    Game.advanceTime(state, foeDef.ronda ? 0 : 2, { fight: true }); state.world.duelSeq++; Game.refreshWorld(state);
    // o rito da Vigília acabou (vencido no amanhecer, ou perdido no meio): o Presente, se venceu, e o sol nasce de qualquer jeito
    if (foeDef.vigil && Game.vigilDawn) {
      if (result === 'win' && foeDef.vigil.wave === foeDef.vigil.of) rewards.gift = Game.grantGift(state);
      Game.vigilDawn(state);
    }
    return rewards;
  };
  Game.claimContract = function (state, idx) { const c = state.world.contracts.list[idx]; if (!c || c.state !== 'done') return null; c.state = 'claimed'; state.hero.gold += c.gold; state.stats.goldEarned += c.gold; const levels = Game.gainXp(state.hero, c.xp); return { gold: c.gold, xp: c.xp, levels }; };
  /** Semente de luta: sai do gerador do jogo e o estado volta pro save (recarregar não re-sorteia). */
  Game.nextFightSeed = function (state) { const r = AoB.makeRng(1); r.state = state.rngState; const seed = r.int(1, 2147483646); state.rngState = r.state; return seed; };
})(typeof window !== 'undefined' ? window : globalThis);
