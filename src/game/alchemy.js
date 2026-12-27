/* Alquimia — o ofício da Destilaria do Vale dos Cogumelos. Dados e regras, puro (roda no Node).
 * Spec: docs/superpowers/specs/2026-12-27-alquimia-design.md.
 * O ofício decide O QUE dá para fazer; o ingrediente decide SE dá para fazer agora. O cogumelo COMIDO continua com o efeito sorteado
 * do dia (regionverbs.js); o COLHIDO vira material e tem sempre a mesma propriedade — é o que deixa planejar uma receita. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game;

  // ---------- cogumelos colhidos: um material por cor (D.shroomColors), com propriedade fixa ----------
  const COGS = { rubro: ['Cogumelo Rubro', 'Cogumelos Rubros', 'Força'], anil: ['Cogumelo Anil', 'Cogumelos Anil', 'Vento'], ouro: ['Cogumelo Dourado', 'Cogumelos Dourados', 'Pedra'],
    violeta: ['Cogumelo Violeta', 'Cogumelos Violeta', 'Tontura'], musgo: ['Cogumelo Musgo', 'Cogumelos Musgo', 'Fraqueza'], osso: ['Cogumelo de Osso', 'Cogumelos de Osso', 'Podridão'] };
  for (const col of D.shroomColors) { const [name, plural, prop] = COGS[col.id]; D.mats['cog_' + col.id] = { id: 'cog_' + col.id, name, plural, icon: 'shroom', color: col.hex, desc: `Colhido no Vale dos Cogumelos. Na Destilaria é sempre ${prop}, seja qual for o efeito do dia.` }; }

  // ---------- estado novo: o rival bate mais fraco (Pó Enfraquecedor; a conta mora em combat.js) ----------
  D.statuses.sapped = { name: 'Enfraquecido', icon: 'debuff', kind: 'bad', stack: 1, desc: 'Causa 15% menos dano.' };

  // ---------- o que sai da Destilaria ----------
  // craft: só se faz aqui (nem loja, nem espólio). pocao: poção de cura (vampiro e morto-vivo têm regra própria). vamp: vampiro bebe.
  // Os turnos de um estado contam a partir do começo do SEU turno: para valer nos 2 próximos turnos seus, entra com 3.
  const cons = (id, o) => { D.consumables[id] = Object.assign({ id, slot: 'consumable', tier: 0, rarity: 'uncommon', price: 0, sell: 0, excl: true, craft: true }, o); };
  const AIR = [2, 5];      // o mesmo alcance da bomba
  cons('elx_forca', { name: 'Elixir de Força', icon: 'buff', use: { status: 'fury', turns: 3 }, desc: '+25% de dano nos seus 2 próximos turnos.' });
  cons('elx_vento', { name: 'Elixir de Vento', icon: 'evade', use: { status: 'evade', turns: 2, cleanse: ['slow', 'net', 'grav'] }, desc: 'Esquiva de golpes por 2 turnos e solta Lentidão, Rede e Gravidade.' });
  cons('elx_pedra', { name: 'Elixir de Pedra', icon: 'barrier', use: { barrier: 0.3, cleanse: ['bleed'] }, desc: 'Barreira de 30% da vida e estanca o Sangramento.' });
  cons('po_atordoa', { name: 'Pó Atordoante', icon: 'stun', range: AIR, use: { throw: { status: 'stun', turns: 1 } }, desc: 'Arremesso a 2–5 casas: o rival perde a próxima ação.' });
  cons('po_enfraquece', { name: 'Pó Enfraquecedor', icon: 'debuff', range: AIR, use: { throw: { status: 'sapped', turns: 3 } }, desc: 'Arremesso a 2–5 casas: o rival causa 15% menos dano nos 2 próximos turnos dele.' });
  cons('frasco_veneno', { name: 'Frasco Venenoso', icon: 'drop', range: AIR, use: { throw: { status: 'poison', turns: 3, power: 0.04 } }, desc: 'Arremesso a 2–5 casas: Veneno por 3 turnos (4% da vida por turno, e a cura dele cai pela metade).' });
  cons('pot_vigor', { name: 'Poção de Vigor', icon: 'potion', pocao: true, use: { heal: 0.5, status: 'fury', turns: 3 }, desc: 'Recupera 50% da vida e dá +25% de dano nos 2 próximos turnos.' });
  cons('pot_pura', { name: 'Poção Purificadora', icon: 'potion', pocao: true, use: { heal: 0.5, cleanse: ['bleed', 'burn', 'poison', 'slow'] }, desc: 'Recupera 50% da vida e tira Sangramento, Queimadura, Veneno e Lentidão.' });
  cons('elx_pedra_forte', { name: 'Elixir de Pedra-Estrela', icon: 'barrier', rarity: 'rare', use: { barrier: 0.45, cleanse: ['bleed'] }, desc: 'Barreira de 45% da vida e estanca o Sangramento.' });
  cons('elx_luz', { name: 'Elixir de Luz', icon: 'sun', pocao: true, rarity: 'rare', use: { heal: 0.5, purge: true }, desc: 'Recupera 50% da vida e tira todos os estados ruins.' });
  cons('frasco_solar', { name: 'Frasco Solar', icon: 'sun', range: AIR, rarity: 'rare', use: { throw: { dmg: 1.3, status: 'burn', turns: 3, power: 0.1 } }, desc: 'Arremesso a 2–5 casas: 30% mais dano que a bomba e queimadura forte.' });
  cons('frasco_cova', { name: 'Frasco da Cova', icon: 'skull', range: AIR, rarity: 'rare', use: { throw: { status: 'plague', turns: 4, stacks: 2 } }, desc: 'Arremesso a 2–5 casas: 2 camadas de Praga (4% da vida por turno).' });
  cons('pot_essencia', { name: 'Poção de Essência', icon: 'drop', pocao: true, vamp: true, rarity: 'epic', use: { heal: 0.75 }, desc: 'Recupera 75% da vida. A única poção que um vampiro consegue beber.' });
  cons('pot_seiva', { name: 'Poção de Seiva', icon: 'potion', pocao: true, rarity: 'epic', use: { heal: 0.9 }, desc: 'Recupera 90% da vida, mais que a Poção Grande.' });

  // ---------- o ofício (mesmo molde do ofício de forja, src/data/runes.js) ----------
  D.alchRanks = [{ xp: 0, name: 'Aprendiz' }, { xp: 18, name: 'Oficial' }, { xp: 45, name: 'Mestre' }, { xp: 80, name: 'Grão-mestre' }, { xp: 120, name: 'Mestre-alquimista' }];
  D.alchXp = { base: 3, first: 3 };      // por destilação; a primeira vez de uma receita soma de novo
  D.recipes = {}; D.recipeOrder = [];
  const rec = (id, rank, out, mats, items) => { D.recipes[id] = { id, rank, out, mats, items: items || {} }; D.recipeOrder.push(id); };
  rec('r_forca', 0, 'elx_forca', { po_fada: 1, cog_rubro: 1 });
  rec('r_vento', 0, 'elx_vento', { po_fada: 1, cog_anil: 1 });
  rec('r_pedra', 0, 'elx_pedra', { po_fada: 1, cog_ouro: 1 });
  rec('r_atordoa', 1, 'po_atordoa', { po_fada: 1, cog_violeta: 1 });
  rec('r_enfraquece', 1, 'po_enfraquece', { po_fada: 1, cog_musgo: 1 });
  rec('r_veneno', 1, 'frasco_veneno', { po_fada: 1, cog_osso: 1 });
  rec('r_vigor', 2, 'pot_vigor', { presa: 1 }, { pot_hp_m: 1 });
  rec('r_pura', 2, 'pot_pura', { seiva: 1 }, { pot_hp_m: 1 });
  rec('r_pedra_forte', 3, 'elx_pedra_forte', { po_fada: 1, cog_ouro: 1, ferro_estrela: 1 });
  rec('r_luz', 3, 'elx_luz', { lagrima: 1 }, { pot_hp_m: 1 });
  rec('r_solar', 3, 'frasco_solar', { po_fada: 1, cinza_solar: 1 });
  rec('r_cova', 3, 'frasco_cova', { po_fada: 1, terra_cova: 1 });
  rec('r_essencia', 4, 'pot_essencia', { ess_vamp: 1 }, { pot_hp_m: 1 });
  rec('r_seiva', 4, 'pot_seiva', { seiva: 3 }, { pot_hp_l: 1 });

  /** Posto do alquimista (mesmo formato de Game.forgeRank). */
  Game.alchRank = function (hero) {
    const xp = (hero && hero.alchXp) || 0; let r = 0;
    for (let i = 1; i < D.alchRanks.length; i++) if (xp >= D.alchRanks[i].xp) r = i;
    const next = D.alchRanks[r + 1];
    return { r, name: D.alchRanks[r].name, xp, at: D.alchRanks[r].xp, next: next ? next.xp : null };
  };
  // receitas já feitas: em state.world, não no `did` da subregião (que zera todo dia)
  Game.recipeKnown = (state, id) => !!(state.world.alch && state.world.alch.known.includes(id));

  /** Dá para destilar agora? → { ok, why, locked, need: [{ mat|item, n, have }] } */
  Game.brewCheck = function (state, id) {
    const R = D.recipes[id], hero = state.hero; if (!R) return { ok: false, why: '—', need: [] };
    const need = [];
    for (const m in R.mats) need.push({ mat: m, n: R.mats[m], have: hero.mats[m] || 0 });
    for (const it in R.items) need.push({ item: it, n: R.items[it], have: hero.inventory[it] || 0 });
    const locked = Game.alchRank(hero).r < R.rank, miss = need.find(x => x.have < x.n);
    let why = '';
    if (locked) why = `Só um ${D.alchRanks[R.rank].name} faz isto.`;
    else if (miss) why = `Falta ${miss.mat ? Game.matLabel(miss.mat, miss.n - miss.have) : D.consumables[miss.item].name}.`;
    else if ((hero.inventory[R.out] || 0) >= 9) why = 'Você já tem 9 destes.';
    return { ok: !why, why, locked, need };
  };
  /** Destilar: gasta os ingredientes uma vez, entrega o frasco e dá experiência de ofício. */
  Game.brew = function (state, id) {
    const c = Game.brewCheck(state, id); if (!c.ok) return c;
    const R = D.recipes[id], hero = state.hero, was = Game.alchRank(hero).r;
    for (const m in R.mats) { hero.mats[m] -= R.mats[m]; if (hero.mats[m] <= 0) delete hero.mats[m]; }
    for (const it in R.items) { hero.inventory[it] -= R.items[it]; if (hero.inventory[it] <= 0) delete hero.inventory[it]; }
    hero.inventory[R.out] = (hero.inventory[R.out] || 0) + 1;
    const a = state.world.alch || (state.world.alch = { known: [] }), first = !a.known.includes(id);
    if (first) a.known.push(id);
    const xp = D.alchXp.base + (first ? D.alchXp.first : 0); hero.alchXp = (hero.alchXp || 0) + xp;
    const now = Game.alchRank(hero);
    return { ok: true, out: R.out, xp, first, rankUp: now.r > was ? now.name : null };
  };
  /** Colher em vez de comer: a mancha se gasta do mesmo jeito (uma vez por dia) e o cogumelo vai para a bolsa de materiais. */
  Game.harvestShroom = function (state, slot) {
    const rs = Game.regionState(state, 'cogumelos'), used = (rs.did.ate = rs.did.ate || []);
    if (used.includes(slot)) return { ok: false, why: 'Essa mancha já foi colhida hoje.' };
    const p = Game.shrooms(state)[slot]; if (!p) return { ok: false, why: '—' };
    used.push(slot); Game.addMat(state.hero, 'cog_' + p.color, 1); return { ok: true, p, mat: 'cog_' + p.color };
  };

  // ---------- quem bebe ----------
  // Vampiro (linhagem do Sangue): só a Poção de Essência. Morto-Vivo: nenhuma poção de cura — a Carne em Conserva é comida e continua.
  // Vale para o seu personagem e para os oponentes (a luta pergunta pelo lutador; a bolsa, pelo herói: os dois têm lineage e sub).
  Game.potionWhy = function (who, it) {
    if (!it || !it.pocao || !who) return null;
    if (who.sub === 'zumbi') return 'Morto-Vivo não bebe poção de cura';
    if (who.lineage === 'sangue' && !it.vamp) return 'Vampiro só bebe a Poção de Essência';
    return null;
  };

  Game.sanitizeAlch = function (a) {
    if (!a || typeof a !== 'object' || !Array.isArray(a.known)) return null;
    const known = a.known.filter((id, i) => D.recipes[id] && a.known.indexOf(id) === i);
    return known.length ? { known } : null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
