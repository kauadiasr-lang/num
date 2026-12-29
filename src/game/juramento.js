/* O Juramento — o caminho de locomoção do Mosteiro. Puro (roda no Node em tests/verify.js).
 * Pedido do jogador: "abra a vertente para qualquer tipo de linhagem [...] vamos focar essa vertente em locomoção, quanto mais
 * meditação ou sacrifício dependendo da linhagem principal melhor, sendo o último benefício ir para o céu/ algum outro lugar para
 * os sombrios/ vampiros/zumbis etc, sem precisar de asas no nivel máximo ou lutar contra algum guardião".
 * Fica fora de hero.sub de propósito: quem já é Morto-Vivo, Fera, Brasa ou Sem-Rosto também faz o juramento.
 *   Devoção: Vigília e Natureza meditam; Sangue Antigo e Sombras sacrificam (sangue ou ouro). Uma prática por dia; no Mosteiro vale 2.
 *   Cinco passos, todos de movimento (D.juramento.steps). O quinto abre o Céu (quem medita) ou o Avesso (quem sacrifica).
 * Estado no save: hero.jur = { on: 0|1, dev, day } (day = último dia praticado; on = fez o juramento). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, { clamp } = AoB;

  const J = Game.JUR = {
    LEVEL: 16,                       // o mesmo nível das vertentes (Game.SUB_LEVEL): é quando o herói começa a achar as subregiões
    JOIN: 2,                         // uma prática no Mosteiro já basta para jurar
    MOSTEIRO: 2, FORA: 1,            // quanto vale a prática do dia em cada lugar: ir até lá rende o dobro
    MAX: 30,
    SPEED: 0.10, SPEED_DEV: 0.015, SPEED_MAX: 0.40,   // Passo Leve: +10% e +1,5% por devoção, até +40%
    BLOOD: 0.35, BLOOD_MIN: 0.45,    // oferenda de sangue: 35% da vida máxima, só com 45% ou mais (nunca derruba ninguém)
    GOLD: 1.5,                       // oferenda de ouro, em duelos do nível (Game.goldAt)
    HOP_H: 1,                        // Dar o Passo gasta uma hora do relógio
  };

  D.juramento = {
    steps: [
      { id: 'leve', at: 2, name: 'Passo Leve', icon: 'boot', text: 'A pé, você anda e corre mais rápido e as viagens gastam menos horas. Cresce com cada ponto de devoção, até +40%.' },
      { id: 'peso', at: 5, name: 'Passo sem Peso', icon: 'advance', text: 'Na luta, avança e recua uma casa a mais.' },
      { id: 'solto', at: 9, name: 'Nada Prende', icon: 'swap', text: 'Rede, raiz, gravidade, lentidão e puxão não pegam. Armadilha não dispara sob os seus pés. Encurralado, o Empurrão vale duas vezes por luta.' },
      { id: 'atalho', at: 13, name: 'Caminho Encurtado', icon: 'map', text: 'Dar o Passo: ir direto a uma cidade ou a um lugar que você já pisou, em 1 hora.' },
      { id: 'ultimo', at: 18, name: 'O Último Passo', icon: 'gate', text: 'A passagem se abre sem asas e sem guardião. Quem medita vai ao Céu; quem sacrifica, ao Avesso.' },
    ],
  };

  // ---------- quem é e quanto já andou ----------
  // o caminho sai da linhagem principal: luz e mato se calam; sangue e sombra pagam
  const PATH = { luz: 'med', natureza: 'med', sangue: 'sac', sombras: 'sac' };
  Game.jurPath = hero => (hero && hero.lineage && PATH[hero.lineage]) || null;
  Game.jurDev = hero => (hero && hero.jur ? hero.jur.dev : 0) || 0;
  /** Fez o juramento e ainda tem linhagem: renunciar a ela guarda a devoção, mas os passos ficam parados. */
  Game.jurOn = hero => !!(hero && hero.jur && hero.jur.on && Game.jurPath(hero));
  /** Quantos passos estão abertos (0 a 5). */
  Game.jurStep = function (hero) { if (!Game.jurOn(hero)) return 0; const d = Game.jurDev(hero); let n = 0; for (const s of D.juramento.steps) if (d >= s.at) n++; return n; };      // sem alocar: as cenas perguntam a cada quadro
  /** Fator de velocidade a pé (1 sem o juramento). As cenas multiplicam o andar e o correr por ele. */
  Game.jurSpeed = hero => (Game.jurStep(hero) < 1 ? 1 : 1 + Math.min(J.SPEED_MAX, J.SPEED + J.SPEED_DEV * Game.jurDev(hero)));
  /** Para onde o Último Passo leva: 'ceu', 'avesso' ou null (ainda não). */
  Game.jurDest = hero => (Game.jurStep(hero) >= 5 ? (Game.jurPath(hero) === 'med' ? 'ceu' : 'avesso') : null);
  Game.jurHeaven = hero => Game.jurDest(hero) === 'ceu';
  /** O Céu recebe sem luta: quem os anjos aceitaram (src/game/grace.js) ou quem chegou pelo Último Passo. */
  Game.welcomed = hero => !!(Game.graced && Game.graced(hero)) || Game.jurHeaven(hero);

  // ---------- a devoção ----------
  const no = why => ({ ok: false, why });
  Game.jurOfferGold = hero => Math.round(Game.goldAt(hero.level) * J.GOLD / 10) * 10;
  /** how: 'med' (meditar), 'sangue' ou 'ouro' (sacrificar); where: 'mosteiro' ou 'fora'. → { ok, why } */
  Game.jurCan = function (state, how, where) {
    const hero = state.hero, path = Game.jurPath(hero);
    if (!path) return no('Sem linhagem, a devoção não tem para onde ir. Desperte uma primeiro.');
    if ((how === 'med') !== (path === 'med')) return no(path === 'med' ? 'A sua linhagem cresce meditando, não com oferenda.' : 'A sua linhagem cresce com sacrifício: só silêncio não basta.');
    if (where !== 'mosteiro' && !(hero.jur && hero.jur.on)) return no('Antes do juramento, a devoção só conta no Mosteiro.');
    if (hero.jur && hero.jur.day === state.world.day) return no('A devoção de hoje já foi paga. Volte amanhã.');
    if (Game.jurDev(hero) >= J.MAX) return no('A devoção está completa.');
    if (how === 'sangue' && Game.hpf(hero) < J.BLOOD_MIN) return no('Não há sangue sobrando: é preciso pelo menos 45% da vida.');
    if (how === 'ouro' && hero.gold < Game.jurOfferGold(hero)) return no('Ouro insuficiente para a oferenda.');
    return { ok: true };
  };
  /** Pratica: cobra a oferenda, soma a devoção do dia. → { ok, gain, dev, steps: passos que acabaram de abrir } */
  Game.jurPractice = function (state, how, where) {
    const c = Game.jurCan(state, how, where); if (!c.ok) return c;
    const hero = state.hero, before = Game.jurStep(hero), j = hero.jur || (hero.jur = { on: 0, dev: 0, day: 0 });
    if (how === 'sangue') hero.hpf = +(Game.hpf(hero) - J.BLOOD).toFixed(4);
    if (how === 'ouro') hero.gold -= Game.jurOfferGold(hero);
    const gain = Math.min(where === 'mosteiro' ? J.MOSTEIRO : J.FORA, J.MAX - j.dev);
    j.dev += gain; j.day = state.world.day;
    return { ok: true, gain, dev: j.dev, steps: D.juramento.steps.slice(before, Game.jurStep(hero)) };
  };
  Game.jurCanJoin = function (state) {
    const hero = state.hero;
    if (hero.jur && hero.jur.on) return no('Você já fez o juramento.');
    if (!Game.jurPath(hero)) return no('O abade só ouve quem carrega uma linhagem. Qualquer uma serve.');
    if (hero.level < J.LEVEL) return no(`O juramento pede nível ${J.LEVEL}.`);
    if (Game.jurDev(hero) < J.JOIN) return no(Game.jurPath(hero) === 'med' ? 'Antes, medite no Salão do Silêncio.' : 'Antes, faça uma oferenda no Poço.');
    return { ok: true };
  };
  /** Jurar (sem luta). Devolve os passos que já nascem abertos, ou null. */
  Game.jurJoin = function (state) {
    if (!Game.jurCanJoin(state).ok) return null;
    state.hero.jur.on = 1; return D.juramento.steps.slice(0, Game.jurStep(state.hero));
  };

  // ---------- na luta ----------
  RULES.jur_peso = { name: 'Passo sem Peso', desc: () => D.juramento.steps[1].text, mods: { moveAdv: 1, moveRet: 1 } };
  RULES.jur_solto = { name: 'Nada Prende', desc: () => D.juramento.steps[2].text, mods: { freeStep: 1, shoves: 1, noPull: 1 } };
  Game.jurRules = function (hero) { const n = Game.jurStep(hero), out = []; if (n >= 2) out.push('jur_peso'); if (n >= 3) out.push('jur_solto'); return out; };

  // ---------- Dar o Passo (4º e 5º passos) ----------
  /** Os lugares já pisados: cidades visitadas e subregiões vistas, menos onde se está (here: 'city:id' | 'region:id'). */
  Game.jurPlaces = function (state, here) {
    const w = state.world, out = [];
    for (const id of D.cityOrder) if (w.visited.includes(id) && here !== 'city:' + id) out.push({ kind: 'city', id, name: D.cities[id].name });
    for (const id of D.regionOrder) if (w.regions && w.regions[id] && w.regions[id].seen && here !== 'region:' + id) out.push({ kind: 'region', id, name: D.regions[id].name });
    return out;
  };
  Game.jurHopWhy = function (state) {
    if (Game.jurStep(state.hero) < 4) return no('Dar o Passo vem no 4º passo do juramento.');
    if (state.world.road && Game.encDue && Game.encDue(state).length) return no('Alguém conta com você nesta viagem: termine no portão antes.');
    const R = state.world.ronda; if (R && R.type === 'escolta' && R.stage === 'go') return no('Alguém anda ao seu lado com medo: leve para casa antes.');
    return { ok: true };
  };
  /** Dar o Passo. dest: { kind: 'city'|'region', id } ou { kind: 'final' } (Céu ou Avesso). A viagem em curso acaba. → { ok, scene } */
  Game.jurHop = function (state, dest) {
    const why = Game.jurHopWhy(state); if (!why.ok) return why;
    const end = dest.kind === 'final' ? Game.jurDest(state.hero) : null;
    if (dest.kind === 'final' && !end) return no('O Último Passo ainda não se abriu.');
    if (dest.kind !== 'final' && !Game.jurPlaces(state).some(p => p.kind === dest.kind && p.id === dest.id)) return no('Você ainda não pisou lá.');
    if (state.world.road) Game.abandonRoad(state);
    if (dest.kind === 'city') state.world.city = dest.id;
    // um lugar fora da cidade não tem estrada por trás: a saída dele volta para a cidade onde o passo foi dado (src/scenes/region.js)
    else if (dest.kind === 'region') Game.regionState(state, dest.id).v.passo = 1;
    else if (end === 'avesso') Game.regionState(state, 'avesso').v.passo = 1;
    if (Game.advanceTime) Game.advanceTime(state, J.HOP_H);
    if (Game.refreshWorld) Game.refreshWorld(state);
    return { ok: true, scene: dest.kind === 'city' ? 'plaza' : dest.kind === 'region' || end === 'avesso' ? 'region' : 'heaven', id: end === 'avesso' ? 'avesso' : dest.id };
  };

  // ---------- o Avesso ----------
  // o outro lado, para quem sacrifica: uma subregião que não fica em estrada nenhuma (fora de D.regionOrder) e onde ninguém ataca
  D.regions.avesso = {
    name: 'O Avesso', land: 'ermo', side: 'passo', at: 0, icon: 'moon', color: '#e08ac0', lv: 16, W: 3900, hour: 1, moon: true, dim: 0.2,
    rule: { name: 'Do outro lado', icon: 'moon', text: 'O mundo de cabeça para baixo. Ninguém ataca quem chegou. A Fonte Negra fecha as feridas, o Lago devolve você mesmo para um duelo, a Feira vende o que a noite guarda e sete lumes andam soltos.' },
    sign: 'O AVESSO — aqui o chão é o céu',
    pal: { skyTop: '#4a2468', skyMid: '#8c3a80', skyLow: '#f08a9c', night: '#0a0412', far: '#2c1838', mid: '#3c2446', ground: '#2a1e34', accent: '#e08ac0' },
    music: 'forest_night', amb: { amb_wind: 0.14 },
    places: [
      { id: 'exit', x: 230, kind: 'exit', art: 'av_door' },
      { id: 'font', x: 980, kind: 'blackfont', art: 'av_font', name: 'Fonte Negra', icon: 'drop', verb: 'Beber' },
      { id: 'mirror', x: 1750, kind: 'mirror', art: 'av_mirror', name: 'Lago Espelho', icon: 'mirror', verb: 'Olhar' },
      { id: 'shop', x: 2550, kind: 'shop', shop: 'sombrios', art: 'av_stall', name: 'Feira dos Sombrios', icon: 'bag', verb: 'Comprar' },
      { id: 'den', x: 3420, kind: 'den', art: 'av_den', name: 'Toca da Pantera', icon: 'ghost', verb: 'Entrar' }],
    pop: 4, kit: 'sombra', ride: 'avesso' };
  { const R = D.regions.avesso; R.place = id => R.places.find(p => p.id === id); }
  D.regionKits.sombra = { origins: ['humano', 'elfo', 'orc', 'anao'], weapons: ['dagger', 'staff', 'spear'], tint: ['#3a2450', '#2a1a3a', '#4a2040'], title: 'Sombra|Sombra',
    skins: ['#b7a8c8', '#a898bc', '#c0b4cc'], eyes: 'ghoul', creature: null,
    lines: ['Você chegou pelo lado de dentro.', 'Aqui o sol nunca achou o caminho.', 'Cuidado com o Lago. Ele sabe o que você sabe.', 'Quem paga com sangue não precisa de porteiro.'] };
  D.regionShops.sombrios = { name: 'Feira dos Sombrios', keeper: 'Dona Névoa', icon: 'moon', theme: 'necro', hello: 'O que o dia joga fora, a noite vende.',
    stock: [{ mat: 'terra_cova', price: 90 }, { mat: 'presa', price: 110 }, { mat: 'cinza_solar', price: 200 }, { mat: 'ess_vamp', price: 220 }] };

  /** Fonte Negra: uma vez por dia, vida cheia, sem cansaço e uma Essência Vampírica. */
  Game.blackFont = function (state) {
    const rs = Game.regionState(state, 'avesso'); if (rs.did.font) return null;
    rs.did.font = 1; state.hero.hpf = 1; state.hero.fatigue = 0; Game.addMat(state.hero, 'ess_vamp', 1); return { mat: 'ess_vamp' };
  };
  /** O reflexo do Lago: o próprio herói (atributos, peças, técnicas), uma vez por dia. Perder não custa nada. */
  Game.mirrorFoe = function (state) {
    const hero = state.hero, rs = Game.regionState(state, 'avesso'); if (rs.did.mirror) return null;
    const e = hero.equipment, know = new Set(Game.knownSkills(hero));
    return { id: `avesso_reflexo_${state.world.day}`, quick: true, noDrop: true, noPenalty: true, mirror: 1, role: 'mirror', name: hero.name, title: 'Seu Reflexo',
      level: hero.level, league: Game.tierOf(hero.level), origin: hero.origin, culture: hero.culture || null, attrs: AoB.clone(hero.attrs),
      weapon: e.weapon, offhand: e.offhand || null, body: e.body || null, head: e.head || null, hands: e.hands || null, legs: e.legs || null, feet: e.feet || null, ring: e.ring || null, charm: e.charm || null,
      alt: null, style: hero.styleId, nodes: (hero.styleNodes || []).slice(), skills: hero.loadout.filter(id => know.has(id)),
      lineage: hero.lineage, linNodes: (hero.linNodes || []).slice(), sub: hero.sub || null, bag: {}, ai: 'duelista', hpMul: 1, dmgMul: 0.95, quickGold: 1.2, quickXp: 1, reward: null,
      place: 'crypt', biome: 'ermo', night: true, look: Object.assign(AoB.clone(hero.look), { tint: '#2a1a3a', eyes: 'ghoul' }),
      line: 'Eu sei o que você vai fazer.', intro: 'A água para. O seu reflexo sai dela, seco, com as suas armas.', defeat: 'Volte amanhã. Vou ter aprendido.' };
  };
  Game.mirrorDone = state => { Game.regionState(state, 'avesso').did.mirror = 1; };

  // ---------- os lumes ----------
  // Sete luzes soltas pelo Avesso, todo dia em lugares um pouco diferentes; as ariscas (shy) fogem de quem chega perto. Pegar as sete:
  // na primeira vez a Pantera escolhe o herói (é o único jeito de tê-la, src/game/mount.js); depois, o que elas deixam cair.
  D.lumes = [{ x: 620, h: 70 }, { x: 1270, h: 92 }, { x: 1520, h: 58, shy: 1 }, { x: 2180, h: 80 }, { x: 2900, h: 62, shy: 1 }, { x: 3080, h: 96 }, { x: 3700, h: 66 }];
  Game.LUMES = { N: D.lumes.length, TOUCH: 46, SCARE: 230, FLEE: 250, ROAM: 260 };
  Game.lumeList = function (state) {
    const rs = Game.regionState(state, 'avesso'), got = rs.did.lumes || [], r = AoB.dailyRng(state.seed, state.world.day, 'lumes');
    return D.lumes.map((l, i) => ({ i, x: l.x + r.int(-70, 70), h: l.h, shy: !!l.shy, got: got.includes(i) }));
  };
  /** Pega o lume i. → null (já pego) | { n, all, pantera? (ela escolheu você agora), mats? } */
  Game.lumeTake = function (state, i) {
    const rs = Game.regionState(state, 'avesso'), got = rs.did.lumes || [];
    if (!(i >= 0 && i < Game.LUMES.N) || got.includes(i)) return null;
    rs.did.lumes = got.concat(i);
    const out = { n: rs.did.lumes.length, all: rs.did.lumes.length === Game.LUMES.N };
    if (!out.all) return out;
    const h = state.hero; h.mounts = h.mounts || [];
    if (!h.mounts.includes('pantera')) { h.mounts.push('pantera'); h.mount = 'pantera'; h.riding = true; delete h.mountRent; out.pantera = true; }
    else { out.mats = ['presa', 'terra_cova']; for (const m of out.mats) Game.addMat(h, m, 1); }
    return out;
  };

  // ---------- save ----------
  Game.sanitizeJur = function (out, h) {
    const j = h && h.jur; if (!j || typeof j !== 'object') return;
    const n = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), lo, hi) : lo);
    out.jur = { on: j.on ? 1 : 0, dev: n(j.dev, 0, J.MAX), day: n(j.day, 0, 1e6) };
  };
  const san = Game.sanitize;
  Game.sanitize = function (s) { const out = san(s); if (out && s && s.hero) Game.sanitizeJur(out.hero, s.hero); return out; };
  /** v5 → v6: o Juramentado antigo (vertente da Vigília com voto e três nós) vira o caminho novo. Os pontos dos nós voltam (dois
   *  se nenhum foi gasto ficam: eram o presente do despertar) e as meditações já feitas no Mosteiro viram devoção, nunca menos que
   *  o 2º passo — quem já venceu o rito não começa do zero. */
  Game.refundOath = function (h, world) {
    if (!h || h.sub !== 'juramentado') return false;
    const cost = { jr_1: 2, jr_2: 2, jr_3: 3 }, had = Array.isArray(h.linNodes) ? h.linNodes : [];
    h.linPoints = (h.linPoints || 0) + had.reduce((a, id) => a + (cost[id] || 0), 0);
    h.linNodes = had.filter(id => !cost[id]);
    h.loadout = (h.loadout || []).filter(id => id !== 'j_aegis' && id !== 'j_faith');
    const kept = world && world.regions && world.regions.mosteiro && world.regions.mosteiro.keep;
    h.jur = { on: 1, dev: clamp((kept && kept.med) || 0, D.juramento.steps[1].at, J.MAX), day: 0 };
    h.sub = null; delete h.vow;
    return true;
  };
  Game.migrateJur = function (s) { if (s && typeof s === 'object') { Game.refundOath(s.hero, s.world); s.v = 6; } return s; };
  if (AoB.Save && AoB.Save.MIGRATIONS) AoB.Save.MIGRATIONS[5] = Game.migrateJur;
})(typeof window !== 'undefined' ? window : globalThis);
