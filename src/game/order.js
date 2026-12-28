/* Vigília, parte 3: a Ordem, as rondas noturnas e a loja das Lágrimas. Puro (roda no Node: tests/verify.js).
 *
 * Proposta aprovada pelo jogador: "Ordem da Vigília: uma guardiã dá rondas noturnas, e as Lágrimas compram relíquias e a cor das
 * asas."
 *
 * Decisões daqui, e o porquê:
 *  - uma ronda por noite, na própria rua da cidade: é o lugar que o jogador conhece, agora com um trabalho a fazer no escuro;
 *  - três rondas com verbos diferentes, em rodízio pelas rondas já concluídas (quem falha repete a mesma): acender e proteger
 *    (os lampiões), acompanhar no passo de quem tem medo (a escolta) e observar e apontar (quem não tem sombra);
 *  - jogar bem vale uma Lágrima a mais (cada ronda diz como);
 *  - as lutas de ronda não gastam horas: senão uma ronda começada tarde acabava ao amanhecer sem o jogador ter feito nada errado;
 *  - as asas são só aparência, e vêm com a segunda patente. As relíquias mudam como se luta, não só os números. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;

  const K = Game.ORDER = { LAMPS: 5, SPOTS: 3, HOODS: 4, PULSES: 2, BONUS: 1 };
  D.orderGuardian = { name: 'Hélia', title: 'Guardiã da Vigília',
    look: { sex: 'f', skin: '#a9764f', hair: '#e8e2d6', tint: '#c99a2e', plume: '#f2c94c', hairStyle: 18, beard: 0, scale: 1 } };

  // ---------- patentes ----------
  D.orderRanks = [{ name: 'Pavio', at: 0 }, { name: 'Chama', at: 3 }, { name: 'Farol', at: 7 }, { name: 'Aurora', at: 12 }];
  Game.orderRank = rounds => { let r = 0; for (let i = 0; i < D.orderRanks.length; i++) if (rounds >= D.orderRanks[i].at) r = i; return r; };
  /** O livro da Ordem do herói (leitura: não cria nada no save). */
  Game.orderOf = hero => Object.assign({ rounds: 0, night: null, wings: [], wing: 'none' }, hero.order || {});
  const book = hero => (hero.order = Game.orderOf(hero));

  // ---------- as asas ----------
  // cada cor: [penas longas (raiz, ponta), cobertura (raiz, ponta), penugem (raiz, ponta), brilho "r,g,b"] — src/render/vigil.js
  D.orderWings = {
    alvorada: { name: 'Asas da Alvorada', rank: 1, price: 0, desc: 'Ouro claro. A Ordem dá quando você vira Chama.', col: ['#fbf3dc', '#eec66a', '#fffaec', '#f6e2ae', '#ffffff', '#fff1cc', '255,226,150'] },
    prata: { name: 'Asas de Prata', rank: 1, price: 4, desc: 'Branco frio, como a lua sobre o templo.', col: ['#eef2f8', '#9fb0c8', '#f7f9fd', '#c7d2e4', '#ffffff', '#e4ebf6', '190,210,255'] },
    anil: { name: 'Asas de Anil', rank: 1, price: 5, desc: 'O azul da hora antes do sol.', col: ['#cfe0ff', '#4763c4', '#dbe8ff', '#7d9ae6', '#f2f6ff', '#c4d6ff', '120,160,255'] },
    rubi: { name: 'Asas de Rubi', rank: 2, price: 6, desc: 'Vermelho de vela votiva.', col: ['#ffd9cf', '#b63444', '#ffe4da', '#dd6d6a', '#fff3ee', '#ffd0c4', '255,130,110'] },
    crepusculo: { name: 'Asas do Crepúsculo', rank: 3, price: 8, desc: 'Violeta na raiz, brasa na ponta. Só quem atravessou muitas noites.', col: ['#cdb4ff', '#f08a3c', '#dcc8ff', '#d98ad0', '#f6efff', '#e6d2ff', '200,140,255'] },
  };
  D.orderWingOrder = ['alvorada', 'prata', 'anil', 'rubi', 'crepusculo'];
  // a aparência acompanha a linhagem (src/game/lineage.js): sem o juramento, as asas somem; voltando, voltam as que eram
  const baseLook = Game.lineageLook;
  Game.lineageLook = function (hero) {
    baseLook(hero);
    const o = Game.orderOf(hero);
    if (hero.lineage === 'luz' && D.orderWings[o.wing] && o.wings.includes(o.wing)) hero.look.wings = o.wing; else delete hero.look.wings;
  };

  // ---------- as relíquias ----------
  D.orderRelicOrder = ['rl_pavio', 'rl_selo', 'rl_rosario', 'rl_espelho'];
  D.orderRelics = {
    rl_pavio: { slot: 'charm', name: 'Pavio Eterno', rank: 0, price: 8, rule: 'pavio', desc: 'Começa cada luta com 3 de Chama em vez de 1.' },
    rl_selo: { slot: 'ring', name: 'Selo da Aurora', rank: 1, price: 10, rule: 'selo_aurora', desc: 'Criaturas sombrias começam a luta Alumiadas (3 turnos): +15% do seu dano nelas, e não se escondem de você.' },
    rl_rosario: { slot: 'ring', name: 'Rosário de Cera', rank: 1, price: 10, rule: 'rosario', desc: 'Cada Chama gasta numa técnica cura 4% da vida.' },
    rl_espelho: { slot: 'charm', name: 'Espelho de Prata', rank: 2, price: 14, rule: 'espelho_prata', desc: 'Guardando, 40% do dano que passa pela guarda volta em luz para quem bateu.' },
  };
  for (const id of D.orderRelicOrder) {
    const r = D.orderRelics[id];
    D.items[id] = { id, slot: r.slot, tier: 3, name: r.name, icon: r.slot === 'ring' ? 'ring' : 'charm', rule: r.rule, blurb: r.desc + ' Relíquia da Ordem da Vigília.', rarity: 'legend', price: 0, sell: 0, excl: true, relic: 'ordem' };
  }
  const foeOf = c => (c.f === c.B.p ? c.B.e : c.B.p);
  RULES.pavio = { name: 'Pavio Eterno', desc: () => D.orderRelics.rl_pavio.desc,
    onStart(c) { c.f.flags.pavio = true; } };                  // a Chama acende na regra da linhagem, que roda depois das peças
  RULES.selo_aurora = { name: 'Selo da Aurora', desc: () => D.orderRelics.rl_selo.desc,
    onStart(c) { const t = foeOf(c); if (Game.isDark(t)) c.B.addStatus(t, 'lit', 3, { src: c.f }); } };
  RULES.rosario = { name: 'Rosário de Cera', desc: () => D.orderRelics.rl_rosario.desc,
    onFlameSpend(c) { if (c.n > 0 && c.f.hp < c.f.d.hpMax) c.B.heal(c.f, Math.max(1, Math.round(c.f.d.hpMax * 0.04 * c.n)), 'rosario'); } };
  RULES.espelho_prata = { name: 'Espelho de Prata', desc: () => D.orderRelics.rl_espelho.desc,
    onBlock(c) { if (c.dmg > 0 && c.a.hp > 0) c.B.dealDamage(c.f, c.a, Math.max(1, Math.round(c.dmg * 0.4)), { dot: true, kind: 'luz' }); } };

  // ---------- a loja ----------
  Game.orderTears = hero => (hero.mats && hero.mats.lagrima) || 0;
  /** O que a Ordem vende agora, com o estado de cada coisa para o herói. */
  Game.orderShop = function (hero) {
    const o = Game.orderOf(hero), rank = Game.orderRank(o.rounds), tears = Game.orderTears(hero);
    const owns = id => hero.bag.includes(id) || Object.values(hero.equipment).includes(id) || !!(hero.bank && hero.bank.vault && hero.bank.vault.includes(id));
    const row = (id, kind, t) => { const owned = kind === 'wing' ? o.wings.includes(id) : owns(id);
      return { id, kind, name: t.name, desc: t.desc, price: t.price, rank: t.rank, slot: t.slot, owned, locked: !owned && rank < t.rank, poor: !owned && tears < t.price, worn: kind === 'wing' && o.wing === id }; };
    return D.orderRelicOrder.map(id => row(id, 'relic', D.orderRelics[id])).concat(D.orderWingOrder.map(id => row(id, 'wing', D.orderWings[id])));
  };
  Game.orderBuy = function (state, id) {
    const hero = state.hero; if (hero.lineage !== 'luz') return { ok: false, why: 'Só quem jurou a Vigília.' };
    const it = Game.orderShop(hero).find(x => x.id === id);
    if (!it) return { ok: false, why: 'A Ordem não tem isso.' };
    if (it.owned) return { ok: false, why: 'Já é seu.' };
    if (it.locked) return { ok: false, why: `Pede a patente ${D.orderRanks[it.rank].name}.` };
    if (it.poor) return { ok: false, why: 'Faltam Lágrimas.' };
    if (it.kind === 'relic' && hero.bag.length >= 60) return { ok: false, why: 'Bolsa cheia.' };
    hero.mats.lagrima -= it.price;
    if (it.kind === 'relic') { hero.bag.push(id); if (state.codex && !state.codex.items.includes(id)) state.codex.items.push(id); }
    else { const o = book(hero); o.wings = o.wings.concat(id); o.wing = id; Game.lineageLook(hero); }
    return { ok: true, kind: it.kind };
  };
  /** Veste (ou guarda, com 'none') uma cor de asa que já é sua. */
  Game.orderWear = function (hero, id) {
    const o = book(hero); if (id !== 'none' && !o.wings.includes(id)) return false;
    o.wing = id; Game.lineageLook(hero); return true;
  };

  // ---------- as rondas ----------
  D.orderRounds = {
    lampioes: { name: 'Os lampiões', icon: 'flame', tears: 3, text: 'Cinco lampiões da Ordem se apagaram. Acenda todos. Uma sombra anda atrás de você apagando: chegue perto dela para afugentar.', bonus: 'nenhum lampião apagado por ela' },
    escolta: { name: 'Levar para casa', icon: 'heart', tears: 3, text: 'Alguém tem medo de atravessar a rua e espera perto da Arena. Leve a pessoa até o Portão, sem se afastar. Numa das vielas há algo esperando: olhe antes de passar.', bonus: 'achar a sombra certa no primeiro olhar' },
    reflexo: { name: 'Quem não tem sombra', icon: 'eye', tears: 4, text: 'Um vampiro se misturou a quatro encapuzados. Converse, e use o clarão da lanterna (dois só): vampiro não faz sombra. Depois aponte.', bonus: 'acertar gastando um clarão só, ou nenhum' },
  };
  D.orderRoundOrder = ['lampioes', 'escolta', 'reflexo'];
  Game.rondaType = hero => D.orderRoundOrder[Game.orderOf(hero).rounds % D.orderRoundOrder.length];
  D.orderEscorts = [
    { name: 'Nara, a padeira', sex: 'f', look: { sex: 'f', skin: '#c98d63', hair: '#5a3421', tint: '#b3563a', hairStyle: 3, beard: 0, scale: 0.98 } },
    { name: 'Velho Ancel', sex: 'm', look: { sex: 'm', skin: '#d6a27c', hair: '#d9d5cc', tint: '#5d6b4a', hairStyle: 1, beard: 2, scale: 0.95 } },
    { name: 'Mirna, a tecelã', sex: 'f', look: { sex: 'f', skin: '#8a5a3c', hair: '#171015', tint: '#3d6a8c', hairStyle: 20, beard: 0, scale: 1 } },
    { name: 'Jonas, o carteiro', sex: 'm', look: { sex: 'm', skin: '#b97f56', hair: '#3b2413', tint: '#8c7a3a', hairStyle: 2, beard: 1, scale: 1.02 } },
  ];
  // falas dos encapuzados. "Estranhas" são suspeitas; uma inocente também usa uma delas, para a fala sozinha não entregar
  D.orderTalk = {
    plain: ['Esperando meu irmão sair da taverna. Faz uma hora.', 'Perdi a chave de casa. De novo.', 'O padeiro começa às quatro. Vim pegar o primeiro pão.', 'Meu cachorro fugiu para este lado. Viu um malhado?',
      'Não durmo. Meu vizinho ronca através da parede.', 'Vim acender uma vela para a minha mãe.'],
    odd: ['Tire essa luz do meu rosto. Ela dói.', 'Não janto há muito tempo. Não faz falta.', 'Conheci esta rua antes de ela ter calçamento.', 'Prefiro ficar deste lado. Do seu lado está claro demais.', 'Que noite curta. São todas curtas, ultimamente.'],
  };

  /** Dá para começar uma ronda agora? */
  Game.rondaAvailable = function (state) {
    const h = state.hero, key = Game.nightKey(state);
    if (h.lineage !== 'luz') return { ok: false, why: 'A Ordem só caminha com quem jurou a Vigília.' };
    if (key === null) return { ok: false, why: 'As rondas são à noite.' };
    if (Game.orderOf(h).night === key) return { ok: false, why: 'A ronda desta noite já foi.' };
    return { ok: true, key };
  };
  /** Sorteia e começa a ronda desta noite (a mesma noite, cidade e semente dão a mesma ronda). */
  Game.rondaStart = function (state) {
    const a = Game.rondaAvailable(state); if (!a.ok || state.world.ronda) return state.world.ronda || null;
    const type = Game.rondaType(state.hero), ci = Math.max(0, D.cityOrder.indexOf(state.world.city)), r = AoB.dailyRng(state.seed, a.key * 31 + ci * 7 + Game.orderOf(state.hero).rounds, 'ronda');
    const R = { type, night: a.key, city: state.world.city, stage: 'go', perfect: true };
    if (type === 'lampioes') R.lit = new Array(K.LAMPS).fill(0);
    else if (type === 'escolta') { const e = r.pick(D.orderEscorts); Object.assign(R, { escort: e.name, sex: e.sex, spot: r.int(0, K.SPOTS - 1), checked: new Array(K.SPOTS).fill(0), surprise: false, x: 0 }); }
    else {
      const plain = D.orderTalk.plain.slice(), odd = D.orderTalk.odd.slice(), take = a2 => a2.splice(r.int(0, a2.length - 1), 1)[0];
      const vamp = r.int(0, K.HOODS - 1), others = [0, 1, 2, 3].filter(i => i !== vamp), decoy = r.pick(others);
      R.vamp = vamp; R.pulses = K.PULSES; R.seen = new Array(K.HOODS).fill(0);
      R.lines = [0, 1, 2, 3].map(i => (i === vamp || i === decoy ? take(odd) : take(plain)));
    }
    state.world.ronda = R; return R;
  };
  /** A ronda em curso nesta cidade e nesta noite (ou null; uma ronda que ficou para trás conta como falhada). */
  Game.rondaCurrent = function (state) {
    const R = state.world.ronda; if (!R) return null;
    if (R.night !== Game.nightKey(state) || R.city !== state.world.city || state.hero.lineage !== 'luz') { Game.rondaFail(state); return null; }
    return R;
  };
  Game.rondaFail = function (state) {
    const R = state.world.ronda; if (!R) return; book(state.hero).night = R.night; delete state.world.ronda;
  };
  /** Ronda concluída: Lágrimas, patente e (na segunda) as asas. → { tears, bonus, rank, rankUp, wings } */
  Game.rondaComplete = function (state) {
    const R = state.world.ronda; if (!R) return null;
    const o = book(state.hero), before = Game.orderRank(o.rounds), def = D.orderRounds[R.type];
    o.rounds++; o.night = R.night; delete state.world.ronda;
    const bonus = R.perfect ? K.BONUS : 0, tears = def.tears + bonus, rank = Game.orderRank(o.rounds), out = { type: R.type, tears, bonus, rank, rankUp: rank > before, wings: false };
    Game.addMat(state.hero, 'lagrima', tears);
    if (rank >= 1 && !o.wings.includes('alvorada')) { o.wings = o.wings.concat('alvorada'); o.wing = 'alvorada'; out.wings = true; Game.lineageLook(state.hero); }
    return out;
  };

  // --- lampiões ---
  Game.rondaLight = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'lampioes' || R.stage !== 'go' || R.lit[i]) return { ok: false };
    R.lit[i] = 1; const all = R.lit.every(Boolean); if (all) R.stage = 'fight';       // o último aceso encurrala a sombra
    return { ok: true, all };
  };
  Game.rondaSnuff = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'lampioes' || R.stage !== 'go' || !R.lit[i]) return false;
    R.lit[i] = 0; R.perfect = false; return true;
  };
  // --- escolta ---
  Game.rondaCheck = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'escolta' || R.stage !== 'go' || R.checked[i]) return { ok: false };
    R.checked[i] = 1;
    if (i !== R.spot) { R.perfect = false; return { ok: true, found: false }; }
    R.stage = 'fight'; return { ok: true, found: true };
  };
  /** A escolta passou pela sombra i: sem olhar antes, o bote é de surpresa (quem ataca começa). */
  Game.rondaPass = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'escolta' || R.stage !== 'go' || i !== R.spot || R.checked[i]) return false;
    R.stage = 'fight'; R.surprise = true; R.perfect = false; return true;
  };
  Game.rondaArrive = function (state) {
    const R = state.world.ronda; return R && R.type === 'escolta' && R.stage === 'arrive' ? Game.rondaComplete(state) : null;
  };
  // --- quem não tem sombra ---
  Game.rondaPulse = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'reflexo' || R.stage !== 'go' || R.seen[i] || R.pulses <= 0) return { ok: false };
    R.pulses--; R.seen[i] = 1; if (K.PULSES - R.pulses > 1) R.perfect = false;
    return { ok: true, vamp: i === R.vamp };
  };
  Game.rondaAccuse = function (state, i) {
    const R = state.world.ronda; if (!R || R.type !== 'reflexo' || R.stage !== 'go' || i < 0 || i >= K.HOODS) return { ok: false };
    if (i !== R.vamp) { Game.rondaFail(state); return { ok: true, right: false }; }
    R.stage = 'fight'; return { ok: true, right: true };
  };

  // --- a luta da ronda ---
  Game.rondaFoe = function (state) {
    const R = state.world.ronda; if (!R || R.stage !== 'fight') return null;
    const hero = state.hero, level = Math.min(Game.MAX_LEVEL, hero.level), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    const base = { id: 'ronda_' + R.type + '_' + R.night, quick: true, ronda: { type: R.type }, place: 'street', level, league: tier, offhand: null, head: null, reward: null, quickGold: 0.8, quickXp: 0.8 };
    if (R.type === 'reflexo') {
      const r = AoB.dailyRng(state.seed, R.night * 31 + R.vamp, 'ronda_vamp'), fem = r.chance(0.5), cls = r.pick(['dagger', 'sword', 'fist']);
      const def = Object.assign(base, { name: 'O Sem Sombra', title: 'Vampiro', creature: 'vampiro', origin: 'humano', weapon: `w_${cls}_${tier}`, body: `b_medium_${tier}`,
        profile: { for: 3, agi: 4, def: 2, pre: 3, int: 1, sor: 1 }, skills: ['v_bite', cls === 'dagger' ? 'deep_cut' : 'power_strike', 'shadow_step'], ai: 'duelista', hpMul: +(1 + 0.04 * ramp).toFixed(2), dmgMul: 1,
        mats: { ess_vamp: [1, 2] },
        look: { sex: fem ? 'f' : 'm', skin: '#d9d0da', hair: '#1a121c', tint: '#3a0c2a', plume: '#8a1020', hairStyle: 2, beard: 0, scale: 1.02, vamp: true },
        intro: 'O capuz cai. Atrás, a parede está iluminada inteira: ele não faz sombra nenhuma.', defeat: 'Vira cinza antes de tocar o chão.' });
      // a árvore do Sangue Antigo, como os vampiros da rua: sem ela valeriam as regras do Conde (cura maior e a Névoa de graça)
      return Game.foeTree ? Game.foeTree(state, def, 'sangue', def.id) : def;
    }
    const shade = Object.assign({}, Game.VIGIL_SHADE, { sex: 'm', hairStyle: 1, scale: 1 });     // a mesma sombra do rito (src/game/vigil.js)
    const surprise = !!R.surprise;
    return Object.assign(base, { name: R.type === 'lampioes' ? 'Sombra dos Lampiões' : 'Sombra da Viela', title: 'Sombra', creature: 'sombra', origin: 'elfo', weapon: `w_${R.type === 'lampioes' ? 'dagger' : 'sword'}_${tier}`, body: null,
      profile: { for: 2, agi: 4, def: 2, pre: 3, int: 1, sor: 2 }, skills: ['deep_cut', 'feint'], ai: 'duelista', hpMul: +(0.75 * (1 + 0.25 * ramp)).toFixed(2), dmgMul: +(0.85 * (1 + 0.15 * ramp)).toFixed(2),
      charged: surprise, look: shade,
      intro: R.type === 'lampioes' ? 'Sem escuro para onde correr, ela vira para você.' : surprise ? 'Ela salta da viela antes que você levante a lanterna.' : 'A lanterna a pega agachada. Ela não tem mais surpresa.',
      defeat: 'A sombra se desfaz como fumaça na luz.' });
  };
  /** Depois da luta da ronda. → o resultado da ronda quando ela termina com a luta, ou null. */
  Game.rondaAfterFight = function (state, foeDef, result) {
    const R = state.world.ronda; if (!R || !foeDef.ronda || foeDef.ronda.type !== R.type) return null;
    if (result !== 'win') { Game.rondaFail(state); return { failed: true }; }
    if (R.type === 'escolta') { R.stage = 'arrive'; return { walk: true }; }      // a pessoa ainda precisa chegar em casa
    return Game.rondaComplete(state);
  };

  // ---------- save ----------
  Game.sanitizeOrder = function (outHero, rawHero, outWorld, rawWorld) {
    const o = rawHero && rawHero.order;
    if (o && typeof o === 'object') {
      const wings = (Array.isArray(o.wings) ? o.wings : []).filter((w, i, a) => D.orderWings[w] && a.indexOf(w) === i);
      outHero.order = { rounds: clamp(Math.round(Number(o.rounds) || 0), 0, 9999), night: Number.isFinite(o.night) ? o.night : null, wings, wing: wings.includes(o.wing) ? o.wing : 'none' };
    }
    Game.lineageLook(outHero);
    const R = rawWorld && rawWorld.ronda;
    if (!outWorld || !R || typeof R !== 'object' || !D.orderRounds[R.type] || !Number.isFinite(R.night) || !D.cities[R.city] || !['go', 'fight', 'arrive'].includes(R.stage)) return;
    const flags = (a, n) => Array.from({ length: n }, (_, i) => (Array.isArray(a) && a[i] ? 1 : 0));
    const int = (v, max) => clamp(Math.round(Number(v) || 0), 0, max);
    const c = { type: R.type, night: R.night, city: R.city, stage: R.stage, perfect: !!R.perfect };
    if (R.type === 'lampioes') c.lit = flags(R.lit, K.LAMPS);
    else if (R.type === 'escolta') Object.assign(c, { escort: String(R.escort || D.orderEscorts[0].name).slice(0, 40), sex: R.sex === 'm' ? 'm' : 'f', spot: int(R.spot, K.SPOTS - 1), checked: flags(R.checked, K.SPOTS), surprise: !!R.surprise, x: clamp(Number(R.x) || 0, 0, 20000) });
    else Object.assign(c, { vamp: int(R.vamp, K.HOODS - 1), pulses: int(R.pulses, K.PULSES), seen: flags(R.seen, K.HOODS), lines: Array.from({ length: K.HOODS }, (_, i) => String((Array.isArray(R.lines) && R.lines[i]) || D.orderTalk.plain[i]).slice(0, 140)) });
    outWorld.ronda = c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
