/* Pedidos das cidades e das subregiões — o motor. Puro (roda no Node); os textos moram em src/data/cityquests.js.
 * Pedido do jogador: "cada cidade deve ter no mínimo 10 missões secundárias próprias". "Cidade" ali vale para as quatro cidades
 * (Porto, Sylvaneth, Kharzum, Gorkhal) e para as subregiões que o mesmo pedido chama de cidade ("cidade dos zumbis"): são 14
 * lugares, 10 pedidos em cada um.
 * Quem pede: nas cidades, quem já mora na praça (ferreiro, taverneiro, banqueira, passantes...): fala-se com a pessoa, ela conta.
 * Nas subregiões os moradores mudam todo dia (src/game/regions.js, regionCast), então cada lugar tem uma figura fixa que guarda os
 * pedidos do povo dali (D.cqKeepers). Na Necrópole, essa figura só fala com quem não respira — a regra do lugar vale para tudo.
 * Como anda: cada etapa espera um evento do jogo (vencer uma luta de um tipo, entrar num lugar, chegar a uma cidade, comprar,
 * dormir, depositar, encantar, um verbo de subregião...). O motor não mexe nas funções originais: embrulha cada uma (wrap, no fim
 * do arquivo) e avisa o pedido depois que ela deu certo. Assim nada aqui muda o que já funcionava.
 * Verbos que só os pedidos têm (nada disso existe nos pedidos de estrada nem nas jornadas):
 *   days    prazo: a etapa vale até o fim do dia N depois de começar; passou, o pedido cai e precisa ser aceito de novo;
 *   fragile 'fail': carga que se perde — perder uma luta fora da arena com ela derruba o pedido;
 *           true: sequência — qualquer derrota zera a contagem da etapa;
 *   distinct: conta só valores diferentes (três máscaras, três capitães, quatro cores de cogumelo);
 *   when    hora ou lua: noite, dia, aurora, meio-dia, lua cheia, lua nova;
 *   talk    recado: falar com alguém de outra cidade (a etapa fecha na conversa);
 *   give    entrega: a última etapa fecha na mão de quem pediu, se a bolsa tiver o que ele quer.
 * Estado no save: state.world.cq = { [id]: { s: etapa, p: contagem, dl: prazo, x: 1 se caiu, d: 1 se pago, seen: [...] } }. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB;

  // XP e ouro: frações de um nível (Game.sideXp) e de um duelo de ouro (Game.duelGoldAt) do nível de quem entrega — valem o mesmo
  // no nível 3 e no 60. XP_MUL: as frações escritas nos dados somam 27,9 níveis nos 140 pedidos; o ritmo já tinha sido freado
  // (subir de nível ficou ~30% mais lento), então o pedido paga 60% disso: ~17 níveis para quem fizer TODOS, espalhados por 75.
  // MAX_ACTIVE: quantos aceitos ao mesmo tempo (o rastreador mostra só os do lugar; a Ficha mostra todos).
  const CQ = Game.CQ = { MAX_ACTIVE: 12, XP_MUL: 0.6, PLACES: () => D.cityOrder.concat(D.regionOrder) };
  const by5 = n => Math.max(5, Math.round(n / 5) * 5);
  const store = state => (state.world.cq = state.world.cq || {});

  // ---------- índice (montado uma vez, na primeira consulta) ----------
  let IDX = null;
  function idx() {
    if (IDX) return IDX; IDX = { byPlace: {}, list: [] };
    for (const place of CQ.PLACES()) {
      const L = (D.cqData && D.cqData[place]) || [];
      IDX.byPlace[place] = L.map((Q, k) => { Q.place = place; Q.k = k; IDX.list.push(Q.id); return Q.id; });
    }
    D.cq = {}; for (const place in IDX.byPlace) for (const id of IDX.byPlace[place]) D.cq[id] = D.cqData[place].find(Q => Q.id === id);
    return IDX;
  }
  Game.cqIds = place => (place ? idx().byPlace[place] || [] : idx().list);
  Game.cqDef = id => (idx(), D.cq[id] || null);
  Game.cqOf = (state, id) => (state.world.cq && state.world.cq[id]) || null;
  const isCity = place => !!D.cities[place];

  // ---------- tempo e lua ----------
  const night = t => t >= 20 || t < 6;
  function whenOk(state, w) {
    const t = state.world.time;
    if (w === 'night') return night(t);
    if (w === 'day') return !night(t);
    if (w === 'dawn') return t >= 5 && t < 7;
    if (w === 'noon') return t >= 12 && t < 14;
    if (w === 'cheia' || w === 'nova') return !!Game.moonPhase && Game.moonPhase(Game.moonDay ? Game.moonDay(state, state.world.day) : state.world.day).id === w;   // a lua do mundo (o Calendário da Anciã a move)
    return true;
  }
  Game.cqWhenText = { night: 'de noite (20h–6h)', day: 'de dia (6h–20h)', dawn: 'na aurora (5h–7h)', noon: 'ao meio-dia (12h–14h)', cheia: 'em noite de lua cheia', nova: 'na lua nova' };

  // ---------- estado de um pedido ----------
  /** 'locked' (nível ou pedido anterior), 'open' (dá para aceitar), 'active', 'ready' (voltar a quem pediu), 'lost' (prazo/carga), 'done'. */
  Game.cqStatus = function (state, id) {
    const Q = Game.cqDef(id), r = Game.cqOf(state, id); if (!Q) return 'locked';
    if (r) { if (r.d) return 'done'; if (r.x) return 'lost'; return readyAt(Q, r) ? 'ready' : 'active'; }
    return Game.cqCheck(state, id, true).ok ? 'open' : 'locked';
  };
  // pronto: todas as etapas feitas, ou parado na entrega (give), que fecha na mão de quem pediu
  const readyAt = (Q, r) => r.s >= Q.steps.length || (Q.steps[r.s] && Q.steps[r.s].on === 'give');
  Game.cqStep = (state, id) => { const Q = Game.cqDef(id), r = Game.cqOf(state, id); return Q && r && !r.d && !r.x ? Q.steps[r.s] || null : null; };
  /** Dá para aceitar? loose = não exige estar com quem pede (a lista da Ficha e da taverna). */
  Game.cqCheck = function (state, id, loose) {
    const Q = Game.cqDef(id), r = Game.cqOf(state, id), hero = state.hero; if (!Q) return { ok: false, why: '—' };
    if (r && !r.x) return { ok: false, why: r.d ? 'Já feito.' : 'Já aceito.' };
    if (Q.after && !(Game.cqOf(state, Q.after) || {}).d) return { ok: false, why: `Antes: "${Game.cqDef(Q.after).name}".` };
    if (hero.level < Q.lv) return { ok: false, why: `Pede nível ${Q.lv}.` };
    if (Q.need && Q.need(state) !== true) return { ok: false, why: Q.need(state) || 'Ainda não.' };
    if (!loose && Object.values(store(state)).filter(x => !x.d && !x.x).length >= CQ.MAX_ACTIVE) return { ok: false, why: `Já são ${CQ.MAX_ACTIVE} pedidos aceitos: termine algum antes.` };
    return { ok: true };
  };
  Game.cqAccept = function (state, id) {
    if (!Game.cqCheck(state, id).ok) return false;
    const r = store(state)[id] = { s: 0, p: 0 }; enter(state, Game.cqDef(id), r); return true;
  };
  // começar uma etapa: prazo novo (se tiver)
  // days 0 = até o fim de hoje; a Caixa de Gelo (src/game/regiontools.js) dá um dia a mais a todo prazo que começa com ela na bolsa
  function enter(state, Q, r) { delete r.dl; delete r.seen; r.p = 0; const S = Q.steps[r.s]; if (S && S.days != null) r.dl = state.world.day + S.days + (Game.cqDeadlineBonus ? Game.cqDeadlineBonus(state) : 0); }
  function advance(state, Q, r) { r.s++; enter(state, Q, r); }
  /** Prazo: virou o dia depois do último? O pedido cai (o cartão diz por quê e deixa aceitar de novo). → ids que caíram */
  Game.cqTick = function (state) {
    const st = state.world.cq, out = []; if (!st) return out;
    for (const id in st) { const r = st[id]; if (!r.d && !r.x && r.dl && state.world.day > r.dl) { r.x = 1; r.why = 'prazo'; out.push(id); } }
    return out;
  };

  // ---------- os eventos ----------
  // as etiquetas de uma luta (f.k): o que ela é, do ponto de vista dos pedidos
  function tags(foe) {
    const t = ['any'];
    if (foe.enc) t.push('enc'); if (foe.cave) t.push('cave'); if (foe.cave && foe.champion) t.push('boss');
    if (foe.region) t.push('region'); if (foe.night) t.push('vamp'); if (foe.prowl) t.push('prowl'); if (foe.forest) t.push('forest');
    if (foe.heart) t.push('heart'); if (Game.isLadder && Game.isLadder(foe)) t.push('ladder'); if (Game.isArenaXp && Game.isArenaXp(foe)) t.push('arena');
    if (foe.bounty) t.push('hunter'); if (foe.journey) t.push('journey'); if (foe.wanted) t.push('wanted'); if (foe.trial) t.push('trial');
    if (foe.role === 'duel' && foe.region === 'mascaras') t.push('stage'); if (foe.role === 'wager') t.push('wager');
    return t;
  }
  Game.cqTags = tags;
  const num = (a, b) => typeof a === 'number' && a >= b;
  function match(state, S, d) {
    const f = S.f || {}, hero = state.hero;
    switch (S.on) {
      case 'win': {
        const foe = d.foe, B = d.B; if (!foe) return false;
        if (f.k && !tags(foe).includes(f.k)) return false;
        if (f.region && foe.region !== f.region) return false;
        if (f.role && foe.role !== f.role) return false;
        if (f.prowl && foe.prowl !== f.prowl) return false;
        if (f.cave && !(foe.cave && foe.cave.id === f.cave)) return false;
        if (f.creature && foe.creature !== f.creature) return false;
        if (f.city && (d.city !== f.city || d.road)) return false;            // luta dentro da cidade (arena, praça)
        if (f.land && foe.biome !== f.land) return false;                       // terra da estrada ou do covil
        if (f.enc && d.encKind !== f.enc) return false;
        if (f.noItems && !(B && B.stats.items === 0)) return false;
        if (f.flawless && !(B && B.stats.minHp >= 0.6)) return false;
        if (f.turns && !(B && B.round <= f.turns)) return false;
        if (f.cls && d.cls !== f.cls) return false;
        if (f.ench && d.ench !== f.ench) return false;
        if (f.fx && !d.fx) return false;
        if (f.lowHp && !(B && B.stats.minHp <= 0.25)) return false;
        return true;
      }
      case 'enter': return Array.isArray(f.where) ? f.where.includes(d.where) : d.where === f.where && (!f.dead || d.dead) && (!f.mask || d.mask === f.mask);
      case 'arrive': return (!f.city || d.city === f.city) && (!f.from || d.from === f.from) && (!f.noFight || d.fights === 0) && (!f.walk || !d.riding) && (!f.ride || d.riding);
      case 'buy': return (!f.shop || d.shop === f.shop) && (!f.place || d.place === f.place) && (!f.slot || d.slot === f.slot) && (!f.mask || d.mask === f.mask);
      case 'sleep': return !f.kind || d.kind === f.kind;
      case 'bank': return !f.min || d.n >= f.min * Game.duelGoldAt(hero.level);
      case 'enchant': return !f.ench || d.ench === f.ench;
      case 'mount': case 'contract': return true;
      case 'verb': {
        if (d.id !== f.id) return false;
        for (const k in f) { if (k === 'id') continue; if (typeof f[k] === 'number' ? !num(d[k], f[k]) : d[k] !== f[k]) return false; }
        return true;
      }
      default: return false;
    }
  }
  /** Um evento do jogo. → [{ id, s, p, n, ready }] (o que andou). Também avisa a tela (AoB.bus 'cq'), quando existe. */
  Game.cqEvent = function (state, type, d = {}) {
    const st = state.world.cq, out = []; if (!st) return out; Game.cqTick(state);
    if (d.day == null) d.day = state.world.day;            // "em 3 dias diferentes" conta pelo dia (distinct: 'day')
    for (const id in st) {
      const r = st[id], Q = Game.cqDef(id); if (!Q || r.d || r.x || r.s >= Q.steps.length) continue;
      const S = Q.steps[r.s]; if (S.on !== type || (S.when && !whenOk(state, S.when)) || !match(state, S, d)) continue;
      if (S.distinct) { const v = String(d[S.distinct]); r.seen = r.seen || []; if (r.seen.includes(v)) continue; r.seen.push(v); }
      r.p = (r.p || 0) + 1; const n = S.n || 1, at = r.s;
      if (r.p >= n) advance(state, Q, r);
      out.push({ id, step: at, p: Math.min(r.p || n, n), n, moved: r.s !== at, ready: readyAt(Q, r) });
    }
    if (out.length && AoB.bus) AoB.bus.emit('cq', out);
    return out;
  };
  /** Perdeu uma luta: a carga cai (fragile 'fail', fora da arena) e a sequência zera (fragile true). → [{ id, lost | reset }] */
  Game.cqLose = function (state, foe) {
    const st = state.world.cq, out = []; if (!st) return out; const arena = !!(Game.isArenaXp && Game.isArenaXp(foe));
    for (const id in st) {
      const r = st[id], Q = Game.cqDef(id); if (!Q || r.d || r.x) continue; const S = Q.steps[r.s]; if (!S || !S.fragile) continue;
      // a carga na Caixa de Gelo não se perde: o pedido continua (o resultado da luta avisa)
      if (S.fragile === 'fail' && !arena && Game.cqKeepsCargo && Game.cqKeepsCargo(state)) out.push({ id, kept: true });
      else if (S.fragile === 'fail' && !arena) { r.x = 1; r.why = 'carga'; out.push({ id, lost: true }); }
      else if (S.fragile === true && r.p) { r.p = 0; delete r.seen; out.push({ id, reset: true }); }
    }
    if (out.length && AoB.bus) AoB.bus.emit('cq-lost', out);
    return out;
  };

  // ---------- quem pede ----------
  /** O nome de quem pede (cidade: o morador da praça; subregião: a figura do lugar). */
  Game.cqGiver = function (Q) {
    if (!isCity(Q.place)) { const K = D.cqKeepers[Q.place]; return { name: K.name, title: K.title, icon: K.icon, sex: K.sex }; }
    const roster = D.npcs[Q.place] || {};
    if (Q.by.startsWith('c:')) { const c = (roster.citizens || []).find(x => x.name === Q.by.slice(2)); return { name: c ? c.name : Q.by.slice(2), title: '', icon: 'scroll', sex: c && c.look.sex }; }
    const R = D.npcRoles && D.npcRoles[Q.by], n = roster[Q.by];
    return { name: n ? n.name : Q.by, title: R ? R.name : '', icon: R ? R.icon : 'scroll', sex: n && n.look.sex };
  };
  /** "a Nicandro", "ao Mercador de Peixe", "à Aguadeira": passante tem nome de ofício, e ofício leva artigo. */
  //  prep 'a' → "à Aguadeira"/"ao Mercador"/"a Nicandro"; 'de' → "da"/"do"/"de"; 'com' → "com a"/"com o"/"com".
  const ART = { a: ['à ', 'ao ', 'a '], de: ['da ', 'do ', 'de '], com: ['com a ', 'com o ', 'com '] };
  Game.cqWho = function (Q, prep) { const G = Game.cqGiver(Q), A = ART[prep] || ART.a; return (Q.by && Q.by.startsWith('c:') ? A[G.sex === 'f' ? 0 : 1] : A[2]) + G.name; };
  Game.cqTo = Q => Game.cqWho(Q, 'a');
  // quem: na cidade, o papel (smith, tavern...) ou "c:" + nome do passante; na subregião, 'keeper'
  const whoOf = Q => (isCity(Q.place) ? Q.by : 'keeper');
  /** Os pedidos de uma pessoa, na ordem do livro. */
  Game.cqFrom = (place, who) => Game.cqIds(place).filter(id => whoOf(D.cq[id]) === who);
  /** O sinal em cima da cabeça: '?' (tem coisa para entregar), '!' (pedido novo para aceitar), null. */
  Game.cqMark = function (state, place, who) {
    let mark = null;
    for (const id of Game.cqFrom(place, who)) { const s = Game.cqStatus(state, id); if (s === 'ready') return '?'; if (s === 'open' || s === 'lost') mark = '!'; }
    return mark;
  };
  /** Conversar com alguém: fecha os recados (talk) que eram para essa pessoa. → [{ id, ready }] */
  Game.cqTalk = function (state, place, who) {
    const st = state.world.cq, out = []; if (!st) return out; Game.cqTick(state);
    for (const id in st) {
      const r = st[id], Q = Game.cqDef(id); if (!Q || r.d || r.x) continue; const S = Q.steps[r.s];
      if (!S || S.on !== 'talk' || S.f.place !== place || S.f.who !== who || (S.when && !whenOk(state, S.when))) continue;
      advance(state, Q, r); out.push({ id, step: r.s - 1, moved: true, ready: readyAt(Q, r), line: S.say || null });
    }
    if (out.length && AoB.bus) AoB.bus.emit('cq', out);
    return out;
  };
  /** O que falta para a entrega (give): [{ kind: 'mat'|'item', id, have, need }] — vazio se a bolsa tem tudo. */
  Game.cqGiveMissing = function (state, S) {
    const hero = state.hero, out = []; if (!S || S.on !== 'give') return out;
    for (const m in S.mats || {}) if ((hero.mats[m] || 0) < S.mats[m]) out.push({ kind: 'mat', id: m, have: hero.mats[m] || 0, need: S.mats[m] });
    for (const it in S.items || {}) { const have = hero.inventory[it] || 0; if (have < S.items[it]) out.push({ kind: 'item', id: it, have, need: S.items[it] }); }
    return out;
  };
  /** O que o pedido paga no nível de agora. */
  Game.cqPay = function (state, id) {
    const Q = Game.cqDef(id), h = state.hero, P = Q.pay || {};
    return { xp: Game.sideXp(h, (P.xp || 0.15) * CQ.XP_MUL), gold: P.gold ? by5(Game.duelGoldAt(h.level) * P.gold) : 0, item: P.item || null, mats: P.mats || null, renown: P.renown || 0 };
  };
  /** Entregar a quem pediu (só falando com a pessoa). Fecha a entrega (give) e paga, uma vez. → { xp, gold, levels, item, ... } | null */
  Game.cqTurnIn = function (state, id) {
    const Q = Game.cqDef(id), r = Game.cqOf(state, id); if (!Q || !r || r.d || r.x || !readyAt(Q, r)) return null;
    const S = Q.steps[r.s];
    if (S && S.on === 'give') {
      if (Game.cqGiveMissing(state, S).length) return null; const hero = state.hero;
      for (const m in S.mats || {}) { hero.mats[m] -= S.mats[m]; if (!hero.mats[m]) delete hero.mats[m]; }
      for (const it in S.items || {}) { hero.inventory[it] -= S.items[it]; if (!hero.inventory[it]) delete hero.inventory[it]; }
    }
    const pay = Game.cqPay(state, id), hero = state.hero;
    r.s = Q.steps.length; r.d = 1; delete r.dl; delete r.seen; delete r.p;
    hero.gold += pay.gold; state.stats.goldEarned += pay.gold;
    const levels = pay.xp ? Game.gainXp(hero, pay.xp) : [];
    if (pay.renown) hero.renown = (hero.renown || 0) + pay.renown;
    if (pay.mats) for (const m in pay.mats) Game.addMat(hero, m, pay.mats[m]);
    let item = null;
    if (pay.item) { const it = D.item(pay.item); if (it && it.slot === 'consumable') { hero.inventory[pay.item] = Math.min(9, (hero.inventory[pay.item] || 0) + 1); item = pay.item; } else if (it && hero.bag.length < 60) { hero.bag.push(pay.item); if (!state.codex.items.includes(pay.item)) state.codex.items.push(pay.item); item = pay.item; } }
    return Object.assign({ id, name: Q.name, story: Q.done, levels }, pay, { item });
  };
  /** Rastreador: os pedidos aceitos, os deste lugar primeiro. → [{ id, icon, name, text, here, ready }] */
  Game.cqActive = function (state, place) {
    const st = state.world.cq || {}, out = []; Game.cqTick(state);
    for (const id in st) {
      const r = st[id], Q = Game.cqDef(id); if (!Q || r.d || r.x) continue;
      const ready = readyAt(Q, r), S = Q.steps[r.s], G = Game.cqGiver(Q), where = isCity(Q.place) ? D.cities[Q.place].name : D.regions[Q.place].name;
      let text = ready ? (S && S.on === 'give' ? (S.goal.includes(G.name) ? `${S.goal} (${where})` : `${S.goal} Entregue ${Game.cqTo(Q)} (${where}).`) : `Volte ${Game.cqTo(Q)} (${where}).`) : S.goal;
      if (!ready && (S.n || 1) > 1) text += ` (${r.p || 0}/${S.n})`;
      if (!ready && r.dl) text += r.dl === state.world.day ? ' Prazo: hoje.' : ` Prazo: ${r.dl - state.world.day + 1} dias.`;
      const here = Q.place === place || (S && S.f && (S.f.place === place || S.f.region === place || S.f.city === place || S.f.where === 'region:' + place));
      // etapa que acontece no caminho (o rastreador da estrada e da floresta mostra estas): chegar, entrar, lutar fora das cidades
      const f = (S && S.f) || {}, road = !ready && !!S && (S.on === 'arrive' || S.on === 'enter' || (S.on === 'win' && (['enc', 'prowl', 'hunter', 'any', 'cave', 'boss', 'forest'].includes(f.k) || f.land || f.region)));
      out.push({ id, icon: Q.icon, name: Q.name, text, here: !!here, ready, road, dl: !!r.dl, forest: f.k === 'forest' || f.where === 'forest' });
    }
    return out.sort((a, b) => (b.here - a.here) || (b.ready - a.ready));
  };
  /** Contagem por lugar (a Ficha e a taverna): { done, total }. */
  Game.cqCount = (state, place) => { const ids = Game.cqIds(place); return { done: ids.filter(id => (Game.cqOf(state, id) || {}).d).length, total: ids.length }; };

  // ---------- save ----------
  Game.sanitizeCq = function (src) {
    if (!src || typeof src !== 'object') return undefined; const out = {};
    for (const id in src) {
      const Q = Game.cqDef(id), r = src[id]; if (!Q || !r || typeof r !== 'object') continue;
      const o = { s: Number.isInteger(r.s) ? clamp(r.s, 0, Q.steps.length) : 0 };
      if (r.d) { out[id] = { s: Q.steps.length, d: 1 }; continue; }
      const S = Q.steps[o.s]; o.p = Number.isInteger(r.p) && S ? clamp(r.p, 0, (S.n || 1) - 1) : 0;
      if (Number.isInteger(r.dl) && r.dl > 0) o.dl = r.dl;
      if (r.x) { o.x = 1; if (r.why === 'prazo' || r.why === 'carga') o.why = r.why; }
      if (Array.isArray(r.seen)) o.seen = r.seen.filter(v => typeof v === 'string' && v.length < 24).slice(0, 8);
      out[id] = o;
    }
    return Object.keys(out).length ? out : undefined;
  };

  // ---------- os ganchos: embrulhar as funções do jogo (nenhuma muda; o pedido só ouve) ----------
  function wrap(name, after) {
    const f = Game[name]; if (typeof f !== 'function' || f.__cq) return;
    const w = function () { const pre = after.pre ? after.pre.apply(this, arguments) : null; const r = f.apply(this, arguments); try { after.post(r, arguments, pre); } catch (e) { if (g.console) g.console.warn('cq', name, e); } return r; };
    w.__cq = true; Game[name] = w;
  }
  const weaponCls = hero => { const it = hero.equipment.weapon && D.item(hero.equipment.weapon); return it ? it.cls : 'fist'; };
  wrap('applyFightResult', {
    // antes da luta pagar: o que era a luta (a viagem, a cidade, o efeito de cogumelo ainda ativo, o tipo do encontro)
    pre(state, B, foe) {
      const road = state.world.road, hero = state.hero, enc = foe && foe.enc && Game.encList ? (Game.encList(state, foe.enc.place) || [])[foe.enc.i] : null;
      return { foe, B, road: !!road, city: state.world.city, cls: weaponCls(hero), ench: Game.enchantOf ? Game.enchantOf(hero, hero.equipment.weapon) : null, fx: (hero.fx || []).length > 0, encKind: enc ? enc.kind : null };
    },
    post(rw, a, ctx) {
      const [state, , foe, result] = a; if (!rw || !foe) return;
      if (state.world.road) state.world.road.nf = (state.world.road.nf || 0) + 1;     // "chegar sem lutar" conta as lutas da viagem
      if (result === 'win') {
        const ch = Game.cqEvent(state, 'win', ctx);
        if (foe.role === 'wager') ch.push(...Game.cqEvent(state, 'verb', { id: 'wager', capt: +((foe.id.match(/_w(\d+)/) || [0, 0])[1]) % 3 }));
        if (ch.length) rw.cq = ch;
      } else { const l = Game.cqLose(state, foe); if (l.length) rw.cqLost = l; }
    } });
  wrap('regionEnter', { post(r, [state, id]) { Game.cqEvent(state, 'enter', { where: 'region:' + id, dead: Game.regionDead ? Game.regionDead(state) : false, mask: Game.maskOf ? Game.maskOf(state) : null }); } });
  wrap('caveEnter', { post(r, [state, id]) { if (r) Game.cqEvent(state, 'enter', { where: 'cave:' + id }); } });
  wrap('arriveRoad', {
    pre(state) { const r = state.world.road; return r ? { from: r.from, fights: r.nf || 0, riding: !!state.hero.riding } : null; },
    post(city, [state], pre) { if (!city || !pre) return; Game.cqEvent(state, 'arrive', Object.assign({ city }, pre)); Game.cqEvent(state, 'enter', { where: 'city:' + city }); } });
  wrap('buy', { post(ok, [state, id, price]) { if (ok) Game.cqEvent(state, 'buy', { id, place: state.world.city, price, slot: (D.item(id) || {}).slot }); } });
  wrap('regionBuy', {
    pre(state, shopId, k) { const v = Game.regionShop(state, shopId), row = v && v.rows[k]; return row ? { id: row.id || row.mat, shop: shopId, mask: Game.maskOf ? Game.maskOf(state) : null } : null; },
    post(r, [state], pre) { if (r && r.ok && pre) Game.cqEvent(state, 'buy', pre); } });
  wrap('haggleBuy', { post(r, [state, H, price]) { if (r && r.ok) Game.cqEvent(state, 'verb', { id: 'haggle', saved: H.list ? +((H.list - price) / H.list).toFixed(3) : 0 }); } });
  wrap('sleepUntilMorning', { post(r, [state, kind]) { Game.cqEvent(state, 'sleep', { kind: kind || 'room' }); } });
  wrap('bankDeposit', { post(n, [state]) { if (n > 0) Game.cqEvent(state, 'bank', { n }); } });
  wrap('enchant', { post(ok, [state, item, ench]) { if (ok) Game.cqEvent(state, 'enchant', { item, ench }); } });
  wrap('claimContract', { post(c, [state]) { if (c) Game.cqEvent(state, 'contract', {}); } });
  wrap('mountBuy', { post(r, [state, kind]) { if (r && (r === true || r.ok)) Game.cqEvent(state, 'mount', { id: kind }); } });
  /** Verbo que só existe na tela (braseiro, Anciã): a interface avisa por aqui. */
  Game.cqVerb = (state, id, extra) => Game.cqEvent(state, 'verb', Object.assign({ id }, extra));
  // verbos das subregiões (src/game/regionverbs.js)
  const verb = (name, id, okf, extra) => wrap(name, { post(r, a) { if (okf(r, a)) Game.cqEvent(a[0], 'verb', Object.assign({ id }, extra ? extra(r, a) : {})); } });
  const okR = r => !!(r && r.ok);
  verb('tideChest', 'tide', r => !!r);
  verb('maskSet', 'mask', (r, a) => r && !!a[1], (r, a) => ({ mask: a[1] }));
  verb('pickpocket', 'pick', r => !!r, r => ({ caught: !!r.caught }));
  verb('oracle', 'oracle', r => !!r);
  verb('digGrave', 'dig', okR);
  verb('eatShroom', 'shroom', okR, r => ({ good: !!(r.fx && r.fx.good), color: r.p.color }));
  verb('fairyTrade', 'fairy', okR);
  verb('iceChest', 'icechest', okR);
  verb('meditate', 'meditate', okR);
  verb('ringBell', 'bell', okR);
  verb('stealTry', 'steal', okR, (r, a) => ({ caught: !!r.caught, slot: String(a[1]) }));
  verb('payBounty', 'bounty', okR);
  verb('drinkWell', 'well', okR);
})(typeof window !== 'undefined' ? window : globalThis);
