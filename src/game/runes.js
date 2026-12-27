/* Runas — regras de combate (ganchos chamados por src/game/combat.js, mesmo formato das regras de item) e os dois ofícios:
 * a Forja de Kharzum (runas anãs, grau pelo martelo) e o Ateliê de Sylvaneth (runas élficas, grau pelas vitórias). Puro: roda no Node.
 *
 * A runa fica presa à PEÇA (hero.runes[idDaPeça] = { id, g, w }), como o encantamento: trocar de peça e voltar mantém, vender a
 * última cópia leva a runa junto. A mesma runa em duas peças não soma: vale a de grau maior (senão oito peças iguais virariam
 * oito vezes a regra). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const RULES = Game.ITEM_RULES, N = D.runeNums;
  const num = (id, rt) => N[id][Math.max(0, Math.min(2, rt | 0))];
  const ev = (B, id, side, extra) => B.emit(Object.assign({ t: 'ench', id: 'ru_' + id, side }, extra || {}));

  // ---------- regras ----------
  RULES.ru_cerco = { name: D.runes.cerco.name, rune: 'cerco', desc: t => D.runes.cerco.desc(t),
    onBlock(c) {
      if (c.a.hp <= 0 || c.B.over) return;
      const before = c.a.status.tired ? c.a.status.tired.stacks : 0;
      if (!c.B.addStatus(c.a, 'tired', 99, { power: num('cerco', c.rt), src: c.f })) return;
      const st = c.a.status.tired; if (st.stacks > before || before === 0) ev(c.B, 'cerco', c.f.side, { dst: c.a.side, n: st.stacks });
    } };
  RULES.ru_crisol = { name: D.runes.crisol.name, rune: 'crisol', desc: t => D.runes.crisol.desc(t),
    onStatusIn(c) {
      const src = c.o && c.o.src;
      if (!['bleed', 'burn', 'poison'].includes(c.id) || !src || src === c.f || src.hp <= 0 || c.B.over) return false;
      const used = c.f.flags.crisol || 0; if (used >= num('crisol', c.rt)) return false;
      c.f.flags.crisol = used + 1;
      ev(c.B, 'crisol', c.f.side, { dst: src.side, what: c.id, left: num('crisol', c.rt) - used - 1 });
      c.B.addStatus(src, c.id, c.turns, { power: c.o.power, src: c.f });          // volta com a mesma força e a mesma duração
      return true;
    } };
  RULES.ru_mente = { name: D.runes.mente.name, rune: 'mente', desc: t => D.runes.mente.desc(t),
    onTakeHit(c) {
      const f = c.f, floor = f.d.mpMax * 0.5; if (f.mp <= floor) return;
      const take = Math.min(Math.round(c.dmg * num('mente', c.rt)), Math.floor(f.mp - floor)); if (take <= 0) return;
      f.mp -= take; c.B.emit({ t: 'mana', side: f.side, mp: f.mp }); ev(c.B, 'mente', f.side, { n: take });
      return c.dmg - take;
    } };
  RULES.ru_fardo = { name: D.runes.fardo.name, rune: 'fardo', desc: t => D.runes.fardo.desc(t),
    onTakeHit(c) {
      if (!(c.o.heavy || c.o.crit) || c.o.trap) return;
      const f = c.f, part = Math.round(c.dmg * num('fardo', c.rt)); if (part <= 0) return;
      const cur = f.status.burden;
      if (cur) { cur.amount += part; cur.turns = 2; c.B.emit({ t: 'status', side: f.side, id: 'burden', on: true, turns: 2, amount: cur.amount }); }
      else if (!c.B.addStatus(f, 'burden', 2, { amount: part, src: f })) return;     // Protegido/imune: nada fica para depois
      ev(c.B, 'fardo', f.side, { n: part });
      return c.dmg - part;
    } };
  RULES.ru_canto = { name: D.runes.canto.name, rune: 'canto', desc: t => D.runes.canto.desc(t),
    onHit(c) {
      if (c.skill.id !== 'strike' || c.dmg <= 0) return;
      c.f.flags.canto = (c.f.flags.canto || 0) + Math.max(1, Math.round(c.dmg * num('canto', c.rt)));
      if (!c.f.flags.cantoShown) { c.f.flags.cantoShown = true; ev(c.B, 'canto', c.f.side, { arm: true }); }
    },
    onTurn(c) {
      const n = c.f.flags.canto; if (!n || c.t.hp <= 0) return; c.f.flags.canto = 0;
      ev(c.B, 'canto', c.f.side, { dst: c.t.side, n }); c.B.dealDamage(c.f, c.t, n, { kind: 'canto' });
    } };
  RULES.ru_olho = { name: D.runes.olho.name, rune: 'olho', desc: t => D.runes.olho.desc(t),
    forceCrit(c) {
      if (c.skill.id !== 'throw' || !c.f.d.thr) return false;
      const max = c.f.d.thr.range[1], d = c.B.dist(); if (!(d === max || (c.rt >= 2 && d === max - 1))) return false;
      c.critExtra = Math.max(c.critExtra, num('olho', c.rt)); ev(c.B, 'olho', c.f.side, { dst: c.t.side }); return true;
    } };
  RULES.ru_orvalho = { name: D.runes.orvalho.name, rune: 'orvalho', desc: t => D.runes.orvalho.desc(t),
    onTurn(c) {
      const f = c.f, touched = f.flags.touched; f.flags.touched = false;
      if (touched || f.hp >= f.d.hpMax || f.hp <= 0) return;
      const n = Math.max(1, Math.round(f.d.hpMax * num('orvalho', c.rt))); ev(c.B, 'orvalho', f.side, { n }); c.B.heal(f, n, 'orvalho');
    } };
  RULES.ru_espinheiro = { name: D.runes.espinheiro.name, rune: 'espinheiro', desc: t => D.runes.espinheiro.desc(t),
    onFoeAdvance(c) {
      const a = c.a; if (a.hp <= 0) return;
      const n = Math.max(1, Math.round(a.d.hpMax * num('espinheiro', c.rt)));
      ev(c.B, 'espinheiro', c.f.side, { dst: a.side, n });
      c.B.dealDamage(c.f, a, n, { kind: 'thorn' });
      if (!c.B.over && !a.status.slow) c.B.addStatus(a, 'slow', 2, { src: c.f });   // 2: a contagem corre no começo do turno dele
    } };

  // ---------- consultas ----------
  Game.runeCulture = slot => (D.runeCultures.anao.slots.includes(slot) ? 'anao' : D.runeCultures.elfo.slots.includes(slot) ? 'elfo' : null);
  /** Runa gravada numa peça (ou null): { id, g, w }. */
  Game.runeOf = (hero, itemId) => { const r = hero && hero.runes && itemId && hero.runes[itemId]; return r && D.runes[r.id] ? r : null; };
  /** Grau atual (0..2) — a élfica cresce com as vitórias. */
  Game.runeGrade = r => (!r ? 0 : D.runes[r.id].culture === 'elfo' ? (r.w >= D.runeGrowth[1] ? 2 : r.w >= D.runeGrowth[0] ? 1 : 0) : Math.max(0, Math.min(2, r.g | 0)));
  /** Runas ativas do herói (só peças equipadas; a mesma runa em duas peças vale uma vez, com o maior grau). */
  Game.heroRunes = function (hero) {
    const best = {};
    for (const slot in hero.equipment || {}) {
      const id = hero.equipment[slot], r = Game.runeOf(hero, id); if (!r) continue;
      const gr = Game.runeGrade(r); if (!(r.id in best) || gr > best[r.id]) best[r.id] = gr;
    }
    return Object.keys(best).map(id => ({ id, g: best[id] }));
  };
  Game.runePrice = it => D.runePrice[Math.max(0, Math.min(4, (it && it.tier) || 0))];
  Game.runeMat = it => D.runeMatCost[Math.max(0, Math.min(4, (it && it.tier) || 0))];

  /** Pode gravar? { ok, why, price, mat, n } — mostra o motivo exato (cidade, peça, ouro, material). */
  Game.canRune = function (state, itemId, runeId) {
    const hero = state.hero, it = Game.item(itemId), R = D.runes[runeId];
    if (!R) return { ok: false, why: 'Runa desconhecida.' };
    if (it && it.bone) return { ok: false, why: 'Arma de osso do Rei: a runa dela veio do osso e não sai — nada se grava por cima.' };
    const C = D.runeCultures[R.culture];
    if (state.world.city !== C.city) return { ok: false, why: `Só ${C.place === 'Forja de Kharzum' ? 'a' : 'o'} ${C.place} grava esta runa.` };
    if (!it || itemId === 'bare' || !C.slots.includes(it.slot)) return { ok: false, why: R.culture === 'anao' ? 'Runas anãs vão em armaduras: corpo, cabeça, escudo, luvas, pernas ou botas.' : 'Runas élficas vão em arma, arremesso, anel ou amuleto.' };
    const owned = Object.values(hero.equipment).includes(itemId) || hero.bag.includes(itemId); if (!owned) return { ok: false, why: 'Você não tem esta peça.' };
    const cur = Game.runeOf(hero, itemId);
    if (cur && cur.id === runeId && (R.culture === 'elfo' || cur.g >= 2)) return { ok: false, why: R.culture === 'elfo' ? 'Esta runa já cresce nesta peça.' : 'Esta runa já está no grau III.' };
    const price = Game.runePrice(it), n = Game.runeMat(it), mat = C.mat;
    if (hero.gold < price) return { ok: false, why: `Faltam ${price - hero.gold} de ouro.` };
    if ((hero.mats[mat] || 0) < n) return { ok: false, why: `Precisa de ${Game.matLabel ? Game.matLabel(mat, n) : n + ' × ' + D.mats[mat].name} (tem ${hero.mats[mat] || 0}).` };
    return { ok: true, price, mat, n, cur };
  };

  // ---------- ofício de forja ----------
  /** Posto do herói no martelo: { r, name, xp, at (xp do posto), next (xp do próximo, ou null no último) }. */
  Game.forgeRank = function (hero) {
    const xp = Math.max(0, (hero && hero.forgeXp) | 0), R = D.forgeRanks; let r = 0;
    while (r + 1 < R.length && xp >= R[r + 1].xp) r++;
    return { r, name: R[r].name, xp, at: R[r].xp, next: r + 1 < R.length ? R[r + 1].xp : null };
  };
  /** Folga do minijogo pelo posto: multiplica a largura do ponto (zone) e o tempo de ida e volta da marca (period). */
  Game.forgeEase = hero => { const r = Game.forgeRank(hero).r; return { zone: 1 + D.forgeEase.zone * r, period: 1 + D.forgeEase.period * r, r }; };
  /** Experiência de uma sessão: a base (errar também ensina) e a soma das notas das batidas. */
  Game.forgeXpFor = hits => D.forgeXp.base + (hits || []).reduce((a, b) => a + Math.max(0, Math.min(2, b | 0)), 0);

  /** Nota das três batidas do martelo (0 = fora, 1 = no ponto, 2 = no coração do ponto) → grau 0..2. */
  Game.forgeGrade = hits => { const s = (hits || []).reduce((a, b) => a + Math.max(0, Math.min(2, b | 0)), 0); return s >= 5 ? 2 : s >= 3 ? 1 : 0; };

  /**
   * Grava a runa. Anã: `hits` são as três batidas (Game.forgeGrade); forjar de novo a MESMA runa nunca baixa o grau (o martelo
   * ruim de hoje não apaga o bom de ontem). Élfica: nasce no grau I com 0 vitórias. Trocar por outra runa apaga a antiga.
   * Retorna { g, prev, up } ou null.
   */
  Game.engraveRune = function (state, itemId, runeId, hits) {
    const ck = Game.canRune(state, itemId, runeId); if (!ck.ok) return null;
    const hero = state.hero, R = D.runes[runeId], cur = ck.cur;
    hero.gold -= ck.price; hero.mats[ck.mat] -= ck.n; if (!hero.mats[ck.mat]) delete hero.mats[ck.mat];
    hero.runes = hero.runes || {};
    if (R.culture === 'anao') {
      const got = Game.forgeGrade(hits), prev = cur && cur.id === runeId ? cur.g : -1, gr = Math.max(got, prev);
      hero.runes[itemId] = { id: runeId, g: gr, w: 0 };
      // o ofício cresce com cada sessão, boa ou ruim (o martelo de hoje facilita o de amanhã)
      const r0 = Game.forgeRank(hero).r, xp = Game.forgeXpFor(hits); hero.forgeXp = ((hero.forgeXp | 0) + xp);
      const rk = Game.forgeRank(hero);
      return { g: gr, got, prev, up: gr > prev, xp, rank: rk, rankUp: rk.r > r0 };
    }
    hero.runes[itemId] = { id: runeId, g: 0, w: 0 };
    return { g: 0, got: 0, prev: -1, up: true };
  };

  /** Depois de cada vitória: as runas élficas das peças equipadas crescem. Retorna as que mudaram de grau ([{ itemId, id, g }]). */
  Game.growRunes = function (hero) {
    const grown = [], seen = new Set();
    for (const slot in hero.equipment || {}) {
      const id = hero.equipment[slot], r = Game.runeOf(hero, id); if (!r || seen.has(id) || D.runes[r.id].culture !== 'elfo') continue;
      seen.add(id); const before = Game.runeGrade(r); r.w = Math.min(999, (r.w || 0) + 1);
      const after = Game.runeGrade(r); if (after > before) grown.push({ itemId: id, id: r.id, g: after });
    }
    return grown;
  };

  /** Ferro-Estrela de uma vitória de arena: rival novo da escada dá 2; luta rápida, 30% (60% em Kharzum). Criaturas não dão. */
  Game.ferroDrop = function (state, foeDef, rng, firstLadderWin) {
    if (foeDef.night || foeDef.forest || foeDef.creature) return 0;
    if (firstLadderWin) return 2;
    return rng.chance(state.world.city === 'kharzum' ? 0.6 : 0.3) ? 1 : 0;
  };
})(typeof window !== 'undefined' ? window : globalThis);
