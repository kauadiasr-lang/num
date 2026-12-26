/* Subregiões — o verbo de cada lugar (lua, maré, máscara, pechincha, cogumelo, frio, meditação, roubo, sol). Puro (roda no Node).
 * Cada função aqui decide uma coisa e devolve o resultado; a cena (src/scenes/region.js) e as janelas (src/ui/regions.js) só mostram.
 * Tudo que é sorteado sai da semente do mundo + o dia (recarregar não muda a maré, as cores dos cogumelos nem a paciência do feirante). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, { clamp } = AoB;
  const day = state => state.world.day, hour = state => state.world.time;
  const night = state => Game.nightKey(state) !== null;
  const rngOf = (state, salt) => AoB.makeRng((AoB.hashStr(`${state.seed}|${day(state)}|${salt}`) >>> 0) || 1);
  const xpFrac = (hero, f) => Math.max(1, Math.round(Game.xpToNext(hero.level) * f));

  // ---------- efeitos que duram algumas lutas (hero.fx) ----------
  // Cada um tem uma regra fx_* que entra na luta como as de item (src/game/rules.js). n = quantas lutas ainda vale.
  Game.fxAdd = function (hero, id, n) { hero.fx = (hero.fx || []).filter(x => x.id !== id); hero.fx.push({ id, n }); };
  Game.fxAfterFight = function (state) { const h = state.hero; if (!h.fx || !h.fx.length) return; for (const x of h.fx) x.n--; h.fx = h.fx.filter(x => x.n > 0); };
  D.fx = {
    cg_forca: { name: 'Cogumelo da Força', icon: 'shroom', good: true, text: '+20% de dano na próxima luta.' },
    cg_pedra: { name: 'Cogumelo de Pedra', icon: 'shroom', good: true, text: 'A próxima luta começa com 20% da vida em Barreira.' },
    cg_vento: { name: 'Cogumelo do Vento', icon: 'shroom', good: true, text: 'Na próxima luta você começa com Evasão e +10 de precisão.' },
    cg_tonto: { name: 'Cogumelo Tonto', icon: 'shroom', good: false, text: 'A próxima luta começa com você Atordoado por 1 turno.' },
    cg_fraco: { name: 'Cogumelo Mole', icon: 'shroom', good: false, text: '−15% de dano na próxima luta.' },
    cg_peste: { name: 'Cogumelo Podre', icon: 'shroom', good: false, text: 'A próxima luta começa com você Envenenado.' },
    sino: { name: 'Bênção do Sino', icon: 'bell', good: true, text: 'As próximas 2 lutas começam com Santuário por 1 turno (nenhum estado ruim pega).' },
    gelado: { name: 'Gelado', icon: 'snow', good: false, text: 'O frio entrou nos ossos: a próxima luta começa com você Lento.' },
    insolacao: { name: 'Insolação', icon: 'sun', good: false, text: 'O sol cozinhou você: a próxima luta começa com Queimadura.' },
  };
  Object.assign(RULES, {
    fx_cg_forca: { name: 'Cogumelo da Força', desc: () => D.fx.cg_forca.text, modDamage() { return 1.2; } },
    fx_cg_pedra: { name: 'Cogumelo de Pedra', desc: () => D.fx.cg_pedra.text, onStart(c) { c.B.addBarrier(c.f, 0.2); } },
    fx_cg_vento: { name: 'Cogumelo do Vento', desc: () => D.fx.cg_vento.text, mods: { acc: 10 }, onStart(c) { c.B.addStatus(c.f, 'evade', 1, { src: c.f }); } },
    fx_cg_tonto: { name: 'Cogumelo Tonto', desc: () => D.fx.cg_tonto.text, onStart(c) { c.B.addStatus(c.f, 'stun', 1, { src: c.f }); } },
    fx_cg_fraco: { name: 'Cogumelo Mole', desc: () => D.fx.cg_fraco.text, modDamage() { return 0.85; } },
    fx_cg_peste: { name: 'Cogumelo Podre', desc: () => D.fx.cg_peste.text, onStart(c) { c.B.addStatus(c.f, 'poison', 3, { src: c.f, power: 0.03 }); } },
    fx_sino: { name: 'Bênção do Sino', desc: () => D.fx.sino.text, onStart(c) { c.B.addStatus(c.f, 'ward', 1, { src: c.f }); } },
    fx_gelado: { name: 'Gelado', desc: () => D.fx.gelado.text, onStart(c) { c.B.addStatus(c.f, 'slow', 2, { src: c.f }); } },
    fx_insolacao: { name: 'Insolação', desc: () => D.fx.insolacao.text, onStart(c) { c.B.addStatus(c.f, 'burn', 2, { src: c.f, power: 0.03 }); } },
  });

  // ---------- a lua (Aldeia dos Uivos): ciclo de 8 dias, o mesmo para todo mundo ----------
  const MOON = [{ id: 'nova', name: 'Lua nova', icon: 'moon' }, { id: 'crescente', name: 'Lua crescente', icon: 'moon' }, { id: 'crescente', name: 'Lua crescente', icon: 'moon' }, { id: 'crescente', name: 'Lua crescente', icon: 'moon' },
    { id: 'cheia', name: 'Lua cheia', icon: 'moon' }, { id: 'minguante', name: 'Lua minguante', icon: 'moon' }, { id: 'minguante', name: 'Lua minguante', icon: 'moon' }, { id: 'minguante', name: 'Lua minguante', icon: 'moon' }];
  Game.MOON_LEN = MOON.length;
  Game.moonPhase = d => { const n = ((d % 8) + 8) % 8; return Object.assign({ n }, MOON[n]); };
  /** A lua desta noite: depois da meia-noite ainda é a noite de ontem (a mesma conta do vampiro, Game.nightKey). */
  // Game.moonDay (src/game/regiontools.js): o Calendário da Anciã adianta ou atrasa a lua do mundo inteiro
  const mday = (state, d) => (Game.moonDay ? Game.moonDay(state, d) : d);
  Game.moonNow = state => Game.moonPhase(mday(state, Game.nightKey(state) !== null ? Game.nightKey(state) : day(state)));
  Game.wolfNight = state => night(state) && Game.moonNow(state).id === 'cheia';
  /** Quantos dias até a fase pedida (0 = hoje). */
  Game.daysToMoon = (d, id) => { for (let k = 0; k < 8; k++) if (Game.moonPhase(d + k).id === id) return k; return 8; };

  // ---------- a maré (Recife dos Piratas): duas janelas de 3 horas por dia, que andam com o dia ----------
  Game.TIDE = { LEN: 3, FARE: lv => 20 + lv * 2 };
  Game.tideStart = d => (d * 5 + 3) % 12;
  /** { low, next, until } — next: a hora em que a próxima maré baixa começa (do dia ou do seguinte). */
  Game.tide = function (state) {
    const d = day(state), t = hour(state), s0 = Game.tideStart(d), wins = [s0, s0 + 12];
    for (const s of wins) if (t >= s && t < s + Game.TIDE.LEN) return { low: true, until: s + Game.TIDE.LEN, next: s };
    const nx = wins.find(s => s > t); return { low: false, next: nx != null ? nx : Game.tideStart(d + 1), tomorrow: nx == null };
  };
  /** O baú da gruta da maré (uma vez por dia, só na maré baixa). */
  Game.tideChest = function (state) {
    const rs = Game.regionState(state, 'recife'); if (rs.did.chest || !Game.tide(state).low) return null;
    rs.did.chest = 1; const r = rngOf(state, 'tidechest'), hero = state.hero, gold = Math.round(Game.goldAt(hero.level) * r.float(1.2, 2.0));
    hero.gold += gold; state.stats.goldEarned += gold;
    const items = []; const pot = r.pick(['pot_hp_m', 'pot_mp_s', 'xp_rum', 'smoke']); if ((hero.inventory[pot] || 0) < 9) { hero.inventory[pot] = (hero.inventory[pot] || 0) + 1; items.push(pot); }
    const xp = xpFrac(hero, 0.06), levels = Game.gainXp(hero, xp); return { gold, xp, items, levels };
  };
  /** Sair com a maré alta: o barqueiro cobra. → preço (0 se a maré está baixa) */
  Game.boatFare = state => (Game.tide(state).low ? 0 : Game.TIDE.FARE(state.hero.level));

  // ---------- apostas (Recife): o capitão diz as odds pela força de quem luta ----------
  // A força é a do oponente gerado contra a do herói (vida × dano, a mesma conta dos bots); odds de 1,3x a 3x.
  Game.WAGER = { STAKES: [0.1, 0.25, 0.5], CAP: lv => 80 + lv * 40, PER_DAY: 3 };
  Game.wagerFoe = function (state, n) {
    const capt = ['Capitão Caolho', 'Capitã Maré-Vermelha', 'Capitão Barba-de-Sal'][n % 3];
    const lv = [0, 2, 4][n % 3];
    return Game.regionFoe(state, 'recife', n % 5, 'wager', { lv, tag: '_w' + n, name: capt, title: 'Capitão Pirata|Capitã Pirata', line: 'Aposta feita. Agora a lâmina conta.', intro: 'O convés vira arena. A tripulação bate nos barris e grita as odds.' });
  };
  Game.wagerOdds = function (state, n) { return +[1.4, 2.0, 2.8][n % 3].toFixed(1); };
  /** Aposta: o ouro sai já (fica na mesa); vencer paga a aposta × odds. → { ok, stake, why } */
  Game.wagerStake = function (state, n, k) {
    const rs = Game.regionState(state, 'recife'), hero = state.hero, done = rs.did.wagers || 0;
    if (done >= Game.WAGER.PER_DAY) return { ok: false, why: 'Os capitães já apostaram demais hoje. Volte amanhã.' };
    const stake = Math.min(Game.WAGER.CAP(hero.level), Math.floor(hero.gold * Game.WAGER.STAKES[k]));
    if (stake < 10) return { ok: false, why: 'Sem ouro para apostar (mínimo 10).' };
    hero.gold -= stake; rs.did.wagers = done + 1; rs.v.stake = stake; rs.v.odds = Game.wagerOdds(state, n); return { ok: true, stake };
  };

  // ---------- máscaras (Vila das Máscaras) ----------
  D.masks = {
    raposa: { id: 'raposa', name: 'Raposa', icon: 'mask', color: '#e07a3a', text: 'As bancas cobram 20% menos de quem parece esperto. Mas os batedores de carteira também acham.' },
    corvo: { id: 'corvo', name: 'Corvo', icon: 'eye', color: '#4a4a6a', text: 'O Adivinho só fala com Corvos: maré, lua, cogumelos e a feira de amanhã.' },
    touro: { id: 'touro', name: 'Touro', icon: 'sword', color: '#b03a2a', text: 'No palco, os Touros desafiam quem usa a mesma máscara: até 3 duelos por dia, sem perder nada se cair.' },
  };
  Game.maskOf = state => { const rs = (state.world.regions || {}).mascaras; return (rs && rs.v && rs.v.mask) || null; };
  Game.maskSet = function (state, id) {
    if (id && !D.masks[id]) return false; const rs = Game.regionState(state, 'mascaras'); rs.v.mask = id || 0;
    // o rito da Máscara (src/game/sublineages.js) pede as três vestidas em dias diferentes
    if (id) { const k = Game.regionKeep(state, 'mascaras'); k.worn = k.worn || []; const tag = id + ':' + day(state); if (!k.worn.some(x => x.split(':')[0] === id)) k.worn.push(tag); }
    return true;
  };
  Game.masksWorn = state => { const k = Game.regionKeep(state, 'mascaras'); return (k.worn || []).map(x => x.split(':')[0]); };
  /** O batedor de carteira (Raposa): quanto ele leva se pegar você (3% a 6% do ouro, com teto). */
  Game.pickpocket = function (state, caught) {
    const hero = state.hero, rs = Game.regionState(state, 'mascaras'); rs.did.pick = (rs.did.pick || 0) + 1;
    if (caught) { const g2 = 10 + hero.level * 3; hero.gold += g2; return { caught: true, gold: g2 }; }
    const r = rngOf(state, 'pick' + rs.did.pick), lost = Math.min(Math.floor(hero.gold * r.float(0.03, 0.06)), 40 + hero.level * 10); hero.gold -= lost; return { caught: false, gold: lost };
  };
  /** O que o Adivinho conta para um Corvo: as outras subregiões ficam mais fáceis de ler. */
  Game.oracle = function (state) {
    const d = day(state), out = [];
    const md = mday(state, d), ph = Game.moonPhase(md), toFull = Game.daysToMoon(md, 'cheia'), toNew = Game.daysToMoon(md, 'nova');
    out.push({ icon: 'moon', text: `${ph.name} hoje. ${toFull ? `Cheia em ${toFull} dia${toFull > 1 ? 's' : ''}` : 'Hoje à noite os uivos começam'}; ${toNew ? `nova em ${toNew}` : 'a prata viaja hoje'}.` });
    const s0 = Game.tideStart(d); out.push({ icon: 'wave', text: `Maré baixa no Recife das ${s0}h às ${s0 + 3}h e das ${s0 + 12}h às ${s0 + 15}h.` });
    const sh = Game.shrooms(state).map(p => `${p.name}: ${D.fx[p.fx].good ? 'bom' : 'ruim'}`); out.push({ icon: 'shroom', text: `No Vale hoje — ${sh.join(', ')}.` });
    const st = Game.feiraStalls(state, d + 1).map(s => s.name); out.push({ icon: 'coin', text: `Amanhã na Feira: ${st.join(', ')}.` });
    out.push({ icon: 'hourglass', text: `Quem sair do Vale hoje perde ${Game.timeWarp(state)} hora${Game.timeWarp(state) > 1 ? 's' : ''}.` });
    return out;
  };
  /** O duelo do palco (Touro): até 3 por dia, cada um um pouco mais forte; perder não custa nada. */
  Game.STAGE = { PER_DAY: 3 };
  Game.stageFoe = function (state) {
    const rs = Game.regionState(state, 'mascaras'), n = rs.did.stage || 0; if (n >= Game.STAGE.PER_DAY) return null;
    return Game.regionFoe(state, 'mascaras', (n + 2) % 6, 'duel', { lv: n, tag: '_s' + n, title: 'Touro do Palco|Touro do Palco', line: 'Mesma máscara, mesmo chifre. Só um sai de pé.', intro: 'O público bate os pés na madeira do palco. Dois Touros, um círculo de giz.' });
  };

  // ---------- a feira (Feira da Encruzilhada) ----------
  // Oito feirantes, um de cada canto; quatro montam banca por dia. Cada um vende três coisas da terra dele, do nível do herói.
  D.feiraMerchants = [
    { id: 'porto', name: 'Banca do Porto', keeper: 'Dona Salina', land: 'costa', icon: 'wave', kinds: ['pot_hp_m', 'pot_mp_s', 'bomb'], slots: ['weapon:sword', 'offhand:shield'] },
    { id: 'kharzum', name: 'Banca de Kharzum', keeper: 'Borin Malho', land: 'serra', icon: 'anvil', kinds: ['scroll_barrier'], slots: ['weapon:hammer', 'body:heavy', 'head'] },
    { id: 'sylvaneth', name: 'Banca de Sylvaneth', keeper: 'Lirael', land: 'bosque', icon: 'leaf', kinds: ['antidote', 'pot_hp_m'], slots: ['weapon:bow', 'body:light'] },
    { id: 'gorkhal', name: 'Banca de Gorkhal', keeper: 'Grasha', land: 'ermo', icon: 'axe', kinds: ['bomb', 'pot_hp_l'], slots: ['weapon:axe', 'body:medium'] },
    { id: 'curandeira', name: 'Curandeira Andarilha', keeper: 'Mãe Erva', land: 'campos', icon: 'potion', kinds: ['pot_hp_s', 'pot_hp_m', 'pot_hp_l', 'antidote'], slots: [] },
    { id: 'arcano', name: 'Arcanista de Passagem', keeper: 'Teodora', land: 'campos', icon: 'sparkle', kinds: ['pot_mp_s', 'scroll_barrier'], slots: ['weapon:staff', 'offhand:focus'] },
    { id: 'ferreiro', name: 'Ferreiro Ambulante', keeper: 'Taurino', land: 'campos', icon: 'anvil', kinds: [], slots: ['weapon:spear', 'weapon:dagger', 'body:medium'] },
    { id: 'contrabandista', name: 'Contrabandista Risonho', keeper: 'Rufo', land: 'costa', icon: 'bag', kinds: ['smoke', 'bomb', 'xp_rum'], slots: ['charm'] },
  ];
  /** As 4 bancas de um dia (mesmo dia → mesmas bancas e mesmas peças). */
  Game.feiraStalls = function (state, d = day(state)) {
    const r = AoB.makeRng((AoB.hashStr(`${state.seed}|${d}|feira`) >>> 0) || 1), pool = D.feiraMerchants.slice(), out = [];
    for (let i = 0; i < 4; i++) { const k = r.int(0, pool.length - 1); out.push(pool.splice(k, 1)[0]); }
    const tier = Game.tierOf(state.hero.level);
    return out.map((M, slot) => {
      const goods = [];
      for (const s of M.slots) {
        const [sl, kind] = s.split(':'), cand = Object.keys(D.items).filter(id => { const it = D.items[id]; return !it.excl && !it.relic && it.slot === sl && (!kind || it.cls === kind || it.kind === kind) && it.tier >= Math.max(0, tier - 1) && it.tier <= Math.min(4, tier + 1) && id !== 'w_fist_0'; });
        if (cand.length) goods.push(r.pick(cand));
      }
      for (const c of M.kinds) if (goods.length < 4 && r.chance(0.7)) goods.push(c);
      return Object.assign({}, M, { slot, goods: goods.slice(0, 4) });
    });
  };
  // Pechincha: o feirante tem um preço mínimo escondido (70% a 88% da placa) e uma paciência (2 a 4 ofertas). Oferta acima do mínimo
  // fecha; abaixo dele, ele contra-oferece no meio do caminho e perde paciência (mais, se a oferta foi um insulto: < 55%).
  Game.HAGGLE = { FLOOR: [0.7, 0.88], PATIENCE: [2, 4], INSULT: 0.55 };
  Game.haggleStart = function (state, slot, itemId) {
    const st = Game.feiraStalls(state)[slot], it = D.item(itemId), rs = Game.regionState(state, 'feira'); if (!st || !it) return null;
    const key = `h${slot}_${itemId}`, done = (rs.did.closed || []).includes(key);
    const r = rngOf(state, 'haggle|' + key), list = Math.round((it.price || 50) * 1.1);
    return { key, slot, id: itemId, list, floor: Math.round(list * r.float(...Game.HAGGLE.FLOOR)), patience: r.int(...Game.HAGGLE.PATIENCE), ask: list, closed: done, log: [] };
  };
  /** Uma oferta. → { deal, price } | { counter, mood } | { walked } */
  Game.haggleOffer = function (state, H, offer) {
    if (H.closed || H.patience <= 0) return { walked: true };
    offer = Math.round(offer); H.log.push(offer);
    if (offer >= H.ask) return { deal: true, price: H.ask };
    if (offer >= H.floor) { H.ask = offer; return { deal: true, price: offer }; }
    const insult = offer < H.list * Game.HAGGLE.INSULT; H.patience -= insult ? 2 : 1;
    if (H.patience <= 0) { H.closed = true; const rs = Game.regionState(state, 'feira'); (rs.did.closed = rs.did.closed || []).push(H.key); return { walked: true }; }
    H.ask = Math.max(H.floor, Math.round((H.ask + Math.max(offer, H.floor)) / 2 + (insult ? H.list * 0.05 : 0)));
    return { counter: H.ask, mood: insult ? 'ofendido' : H.patience <= 1 ? 'impaciente' : 'pensativo' };
  };
  /** Fechou negócio: paga e leva. */
  Game.haggleBuy = function (state, H, price) {
    const hero = state.hero, it = D.item(H.id); if (!it || hero.gold < price) return { ok: false, why: 'Ouro insuficiente.' };
    if (it.slot === 'consumable') { if ((hero.inventory[H.id] || 0) >= 9) return { ok: false, why: 'Bolsa cheia (9).' }; hero.inventory[H.id] = (hero.inventory[H.id] || 0) + 1; }
    else { if (hero.bag.length >= 60) return { ok: false, why: 'Bolsa cheia.' }; hero.bag.push(H.id); if (!state.codex.items.includes(H.id)) state.codex.items.push(H.id); }
    hero.gold -= price; const rs = Game.regionState(state, 'feira'); (rs.did.closed = rs.did.closed || []).push(H.key); H.closed = true;
    rs.did.saved = (rs.did.saved || 0) + Math.max(0, H.list - price); return { ok: true, saved: H.list - price };
  };

  // ---------- a Necrópole: covas que só se cavam de noite ----------
  Game.digGrave = function (state, slot) {
    const rs = Game.regionState(state, 'necropole'), nk = Game.nightKey(state);
    if (nk === null) return { ok: false, why: 'De dia a terra está dura e os mortos dormem nela. Volte de noite (20h–6h).' };
    const tag = 'dug' + nk; rs.keep = rs.keep || {}; const dug = (rs.keep[tag] = rs.keep[tag] || []);
    for (const k in rs.keep) if (/^dug\d+$/.test(k) && k !== tag) delete rs.keep[k];          // só a noite de agora importa
    if (dug.includes('g' + slot)) return { ok: false, why: 'Esta cova já foi revirada esta noite.' };
    dug.push('g' + slot); Game.addMat(state.hero, 'terra_cova', 1); Game.advanceTime(state, 1);
    return { ok: true, n: state.hero.mats.terra_cova };
  };

  // ---------- Vale dos Cogumelos ----------
  D.shroomColors = [{ id: 'rubro', name: 'Rubro', hex: '#e04a4a' }, { id: 'anil', name: 'Anil', hex: '#4a6ae0' }, { id: 'ouro', name: 'Dourado', hex: '#e8c04a' },
    { id: 'violeta', name: 'Violeta', hex: '#a04ae0' }, { id: 'musgo', name: 'Musgo', hex: '#5ab04a' }, { id: 'osso', name: 'Osso', hex: '#ece4d0' }];
  const SHROOM_FX = ['cg_forca', 'cg_pedra', 'cg_vento', 'cg_tonto', 'cg_fraco', 'cg_peste'];
  /** As quatro manchas de hoje: a cor de cada uma e o que a cor faz HOJE (a tabela cor → efeito também muda todo dia). */
  Game.shrooms = function (state) {
    const r = rngOf(state, 'shrooms'), cols = D.shroomColors.slice(), fx = SHROOM_FX.slice();
    for (let i = fx.length - 1; i > 0; i--) { const j = r.int(0, i); [fx[i], fx[j]] = [fx[j], fx[i]]; }
    const map = {}; cols.forEach((c, i) => { map[c.id] = fx[i]; });
    const out = []; for (let s = 0; s < 4; s++) { const c = cols[r.int(0, cols.length - 1)]; out.push({ slot: s, color: c.id, name: c.name, hex: c.hex, fx: map[c.id] }); }
    return out;
  };
  /** Comer da mancha s (uma vez por dia cada): o efeito vale na próxima luta; a cor fica anotada no caderno do dia. */
  Game.eatShroom = function (state, s) {
    const rs = Game.regionState(state, 'cogumelos'), ate = (rs.did.ate = rs.did.ate || []); if (ate.includes(s)) return { ok: false, why: 'Essa mancha já foi colhida hoje.' };
    const p = Game.shrooms(state)[s]; if (!p) return { ok: false, why: '—' };
    ate.push(s); (rs.did.known = rs.did.known || []).includes(p.color) || rs.did.known.push(p.color);
    Game.fxAdd(state.hero, p.fx, 1); return { ok: true, p, fx: D.fx[p.fx] };
  };
  Game.shroomKnown = (state, color) => { const rs = Game.regionState(state, 'cogumelos'); return (rs.did.known || []).includes(color) || !!rs.did.fairy; };
  /** Quantas horas o vale rouba de quem sai hoje (1 a 8). */
  Game.timeWarp = state => rngOf(state, 'warp').int(1, 8);
  /** A fada: uma Seiva vira dois Pós de Fada e ela conta o que cada cor faz hoje (uma vez por dia). */
  Game.fairyTrade = function (state) {
    const rs = Game.regionState(state, 'cogumelos'), hero = state.hero; if (rs.did.fairy) return { ok: false, why: 'A fada já trocou hoje. Ela dorme até amanhã.' };
    if ((hero.mats.seiva || 0) < 1) return { ok: false, why: 'A fada só aceita Seiva Ancestral (da Floresta Ancestral).' };
    hero.mats.seiva--; if (!hero.mats.seiva) delete hero.mats.seiva; Game.addMat(hero, 'po_fada', 2); rs.did.fairy = 1; return { ok: true };
  };

  // ---------- Posto do Gelo ----------
  // calor: 100 cheio; perde DRAIN por segundo longe de braseiro (correr gasta o dobro), enche FILL perto; em 0, o frio tira vida.
  Game.COLD = { MAX: 100, DRAIN: 2.4, RUN: 2, FILL: 30, NEAR: 200, HURT: 0.012, FLOOR: 0.08, CHEST: 40 };
  Game.iceChest = function (state, warmth) {
    const rs = Game.regionState(state, 'gelo'); if (rs.did.chest) return { ok: false, why: 'O baú já foi aberto hoje. O gelo fecha de novo à noite.' };
    if (warmth < Game.COLD.CHEST) return { ok: false, why: `Mãos geladas não quebram gelo: precisa de ${Game.COLD.CHEST}% de calor.` };
    rs.did.chest = 1; const r = rngOf(state, 'icechest'), hero = state.hero, m = r.pick(['ferro_estrela', 'presa', 'po_fada']), n = m === 'ferro_estrela' ? 2 : 1;
    Game.addMat(hero, m, n); const gold = Math.round(Game.goldAt(hero.level) * 0.8); hero.gold += gold; state.stats.goldEarned += gold;
    return { ok: true, mat: m, n, gold, cost: Game.COLD.CHEST };
  };

  // ---------- Mosteiro do Juramento ----------
  Game.MEDITATE = { HOURS: 4, XP: 0.1 };
  Game.meditate = function (state) {
    const rs = Game.regionState(state, 'mosteiro'), hero = state.hero; if (rs.did.med) return { ok: false, why: 'A mente já está quieta por hoje. Volte amanhã.' };
    rs.did.med = 1; const k = Game.regionKeep(state, 'mosteiro'); k.med = (k.med || 0) + 1;
    const fat0 = Game.fatigue(hero); if (fat0 > 0) hero.fatigue = fat0 - 1;
    const xp = xpFrac(hero, Game.MEDITATE.XP), levels = Game.gainXp(hero, xp); Game.advanceTime(state, Game.MEDITATE.HOURS);
    return { ok: true, xp, levels, fatigue: fat0 > 0, count: k.med };
  };
  Game.ringBell = function (state) {
    const rs = Game.regionState(state, 'mosteiro'), t = hour(state);
    if (t < 5 || t >= 7) return { ok: false, why: 'O sino só abençoa na aurora, das 5h às 7h.' };
    if (rs.did.bell) return { ok: false, why: 'O sino já tocou esta manhã.' };
    rs.did.bell = 1; Game.fxAdd(state.hero, 'sino', 2); return { ok: true };
  };

  // ---------- Vila dos Desterrados ----------
  // Roubo: um ponteiro vai e volta; parar dentro da janela (o dono olhando para o outro lado) leva a mercadoria. Fora dela, ele vê.
  // Cada banca uma tentativa por dia. Pego: o dono parte para cima (golpeia primeiro) e o cartaz sobe 1 (até 3).
  Game.STEAL = { WIN: [0.16, 0.22, 0.12], SPEED: [1.1, 1.3, 1.6], BOUNTY_MAX: 3, PAY: lv => 60 + lv * 12 };
  Game.stealWindow = function (state, slot) { const r = rngOf(state, 'steal' + slot), w = Game.STEAL.WIN[slot]; const c = r.float(0.2 + w / 2, 0.8 - w / 2); return { a: c - w / 2, b: c + w / 2, speed: Game.STEAL.SPEED[slot] }; };
  Game.stealTry = function (state, slot, pos) {
    const rs = Game.regionState(state, 'desterrados'), tried = (rs.did.tried = rs.did.tried || []); if (tried.includes(slot)) return { ok: false, why: 'O dono dessa banca já está de olho em você hoje.' };
    tried.push(slot); const W = Game.stealWindow(state, slot), hero = state.hero, r = rngOf(state, 'loot' + slot);
    if (pos >= W.a && pos <= W.b) {
      const loot = [], gold = Math.round(Game.goldAt(hero.level) * r.float(0.5, 0.9) * (slot + 1) / 2);
      hero.gold += gold; state.stats.goldEarned += gold;
      const pick = slot === 0 ? r.pick(['smoke', 'antidote']) : slot === 1 ? null : r.pick(['pot_hp_m', 'pot_hp_l']);
      if (pick && (hero.inventory[pick] || 0) < 9) { hero.inventory[pick] = (hero.inventory[pick] || 0) + 1; loot.push(pick); }
      if (slot === 1) { const tier = Game.tierOf(hero.level), it = r.pick(Object.keys(D.items).filter(id => { const x = D.items[id]; return !x.excl && !x.relic && x.slot === 'weapon' && x.tier === tier && id !== 'w_fist_0'; })); if (it && hero.bag.length < 60) { hero.bag.push(it); loot.push(it); } }
      return { ok: true, caught: false, gold, loot };
    }
    (rs.v.caught = rs.v.caught || []).push(slot);
    hero.bounty = Math.min(Game.STEAL.BOUNTY_MAX, (hero.bounty || 0) + 1);
    return { ok: true, caught: true, bounty: hero.bounty };
  };
  /** O dono da banca que pegou você (o morador do mesmo índice). */
  Game.stealGuard = (state, slot) => Game.regionFoe(state, 'desterrados', slot, 'guard', { tag: '_g', charged: true, title: 'Dono da Banca|Dona da Banca', line: 'Mão na minha mercadoria? Vai deixar a mão aqui.', intro: 'O dono larga tudo e vem para cima antes que você pense em correr.' });
  /** Limpar o nome no mural: paga por estrela de procurado. */
  Game.bountyPrice = state => Game.STEAL.PAY(state.hero.level) * (state.hero.bounty || 0);
  Game.payBounty = function (state) { const hero = state.hero, p = Game.bountyPrice(state); if (!hero.bounty) return { ok: false, why: 'Seu nome não está no mural.' }; if (hero.gold < p) return { ok: false, why: `Limpar o nome custa ${p} de ouro.` }; hero.gold -= p; hero.bounty = 0; return { ok: true, price: p }; };
  /** Caçador de recompensa na estrada (um por estrela, por viagem): vem correndo e golpeia primeiro. */
  Game.hunterFoe = function (state, n) {
    const trip = state.world.road, f = Game.regionFoe(state, 'desterrados', (n + 3) % 6, 'hunter', { lv: 1, tag: '_h' + n + '_' + (trip ? trip.seed : 0), charged: true,
      title: 'Caçador de Recompensa|Caçadora de Recompensa', line: 'Seu rosto vale ouro no mural. Vem comigo.',
      intro: 'Alguém salta da beira da estrada com um cartaz na mão — o seu rosto, mal desenhado.', defeat: 'O cartaz... fica com você...' });
    // luta na estrada onde o herói está (o fundo é o da terra daquele trecho)
    if (trip && Game.biomeAt) f.biome = Game.biomeAt(Game.roadLayout(trip.from, trip.to), trip.x);
    f.region = null; f.bounty = true; f.noPenalty = true; return f;      // a multa do caçador (regionLoseVerb) já é a punição
  };

  // ---------- Altar do Sol Vermelho ----------
  // calor: sobe HEAT por segundo no sol (o dobro em quem carrega Sangue Antigo, que não nasceu para o dia; a Brasa não sente);
  // na sombra do obelisco baixa COOL. Em 100, o sol come a vida. A sombra vai de um lado ao outro do obelisco com a hora.
  Game.HEAT = { MAX: 100, RISE: 2.2, COOL: 12, HURT: 0.012, FLOOR: 0.08, WATER: lv => 4 + Math.round(lv / 6) };
  Game.sunOn = state => { const t = hour(state); return t >= 7 && t < 18; };
  /** A sombra do obelisco agora, em relação ao pé dele: [de, até] (de manhã para o oeste, de tarde para o leste, curta ao meio-dia). */
  Game.obeliskShadow = function (t) { const k = clamp((t - 12.5) / 5.5, -1, 1), len = 120 + Math.abs(k) * 360; return k <= 0 ? [-len - 30, 30] : [-30, len + 30]; };
  Game.heatRate = state => (state.hero.sub === 'brasa' ? 0 : state.hero.lineage === 'sangue' ? 2 : 1);
  Game.drinkWell = function (state) { const hero = state.hero, p = Game.HEAT.WATER(hero.level); if (hero.gold < p) return { ok: false, why: `A água custa ${p} de ouro.` }; hero.gold -= p; return { ok: true, price: p }; };

  // ---------- o que cada luta da região paga ou cobra além do comum ----------
  Game.regionWinVerb = function (state, foe) {
    const out = {}, hero = state.hero;
    if (foe.role === 'wager') { const rs = Game.regionState(state, 'recife'), st = rs.v.stake || 0, odds = rs.v.odds || 1; if (st) { const pay = Math.round(st * (1 + odds)); hero.gold += pay; state.stats.goldEarned += pay; out.wager = { stake: st, pay, odds }; } rs.v.stake = 0; }
    if (foe.role === 'duel' && foe.region === 'mascaras') { const rs = Game.regionState(state, 'mascaras'); rs.did.stage = (rs.did.stage || 0) + 1; out.stage = rs.did.stage; }
    if (foe.role === 'hunter') { hero.bounty = Math.max(0, (hero.bounty || 0) - 1); out.bounty = hero.bounty; }
    return out;
  };
  Game.regionLoseVerb = function (state, foe) {
    const hero = state.hero, out = {};
    if (foe.role === 'wager') { const rs = Game.regionState(state, 'recife'); out.wager = { stake: rs.v.stake || 0, lost: true }; rs.v.stake = 0; }
    if (foe.role === 'duel' && foe.region === 'mascaras') { const rs = Game.regionState(state, 'mascaras'); rs.did.stage = (rs.did.stage || 0) + 1; }
    // o caçador leva você ao mural: paga a multa (20% do ouro) e o nome sai do mural
    if (foe.role === 'hunter') { const fine = Math.floor(hero.gold * 0.2); hero.gold -= fine; hero.bounty = 0; out.fine = fine; }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
