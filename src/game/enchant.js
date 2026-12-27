/* Encantamentos — regras de combate (mesmo formato das regras de item: ganchos chamados por src/game/combat.js) e o serviço do
 * arcanista. Puro: roda no Node. O encantamento fica preso à PEÇA (hero.enchants[idDaArma]): trocar de arma e voltar mantém. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const RULES = Game.ITEM_RULES;
  const ev = (c, id, extra) => c.B.emit(Object.assign({ t: 'ench', side: c.f.side, dst: c.t ? c.t.side : null, id }, extra || {}));
  const weakTo = (t, el) => !!(t.d.weak && t.d.weak.includes(el));
  // fraqueza (vampiro × sagrado, fera × fogo...): +25%, mostrada no número para o jogador aprender a tabela jogando
  const weakMul = (c, el) => { if (!weakTo(c.t, el)) return 1; if (!c.f.flags['weakShown_' + el]) { c.f.flags['weakShown_' + el] = true; c.B.text(c.t.side, 'Fraqueza!', 'bolt'); } return 1.25; };
  // Encantamento Fixo (arma de osso do Rei da Cova, src/game/king.js): cada vez que o encantamento DISPARA, uma marca a mais no alvo.
  // Com arma comum não faz nada (nem gasta sorteio: as outras lutas continuam iguais, semente por semente)
  const fix = (c, tag, ch) => Game.fixMark && Game.fixMark(c, tag, ch);

  RULES.en_fogo = { name: 'Brasa Viva', ench: 'fogo', desc: () => D.enchants.fogo.desc,
    modDamage(c) { return weakMul(c, 'fogo'); },
    onHit(c) {
      if (c.dmg <= 0 || c.t.hp <= 0) return;
      c.B.addStatus(c.t, 'ember', 3, { src: c.f });
      const st = c.t.status.ember; if (!st || st.stacks < 3) return;
      c.B.removeStatus(c.t, 'ember'); ev(c, 'fogo', { burst: true }); fix(c, 'fogo');
      const n = Math.max(1, Math.round((8 + 6 * c.rt + c.f.level * 1.5) * Game.DMG_SCALE * (weakTo(c.t, 'fogo') ? 1.25 : 1) * c.f.dmgMul));
      c.B.dealDamage(c.f, c.t, n, { kind: 'burn' }); if (!c.B.over) c.B.addStatus(c.t, 'burn', 2, { power: 0.06, src: c.f });
    } };
  RULES.en_gelo = { name: 'Geada Eterna', ench: 'gelo', desc: () => D.enchants.gelo.desc,
    onHit(c) {
      if (c.dmg <= 0 || c.t.hp <= 0) return;
      c.B.addStatus(c.t, 'frost', 3, { src: c.f });
      const st = c.t.status.frost; if (!st || st.stacks < 3) return;
      c.B.removeStatus(c.t, 'frost'); ev(c, 'gelo', { burst: true });
      c.B.addStatus(c.t, 'stun', 1, { src: c.f }); fix(c, 'gelo');
    } };
  RULES.en_raio = { name: 'Faísca Rúnica', ench: 'raio', desc: () => D.enchants.raio.desc,
    onHit(c) {
      if (c.t.hp <= 0) return;
      if (c.guarded) {          // a guarda vira condutor: o choque devolve parte do que foi bloqueado e quebra a defesa
        ev(c, 'raio', { burst: true }); c.B.dealDamage(c.f, c.t, Math.max(1, Math.round(c.dmg * 0.5 + 2 + c.rt * 2)), { kind: 'shock' });
        if (!c.B.over) c.B.addStatus(c.t, 'weaken', 2, { src: c.f }); fix(c, 'raio');
      } else if (c.crit) { ev(c, 'raio', { arc: true }); c.B.dealDamage(c.f, c.t, Math.max(1, Math.round(c.dmg * 0.4)), { kind: 'shock' }); fix(c, 'raio'); }
    } };
  RULES.en_veneno = { name: 'Peçonha', ench: 'veneno', desc: () => D.enchants.veneno.desc,
    onHit(c) { if (c.dmg > 0 && c.t.hp > 0 && c.B.rng.chance(0.35)) { if (c.B.addStatus(c.t, 'poison', 3, { power: 0.035, src: c.f })) { ev(c, 'veneno'); fix(c, 'veneno'); } } } };
  RULES.en_sangue = { name: 'Lâmina Sedenta', ench: 'sangue', desc: () => D.enchants.sangue.desc,
    onHit(c) {
      if (c.dmg <= 0 || c.t.hp <= 0) return;
      const b = c.t.status.bleed;
      if (b) {                  // reabre: o que ainda ia sangrar sai num golpe só (e o sangramento acaba)
        const n = Math.max(1, Math.round(c.t.d.hpMax * b.power * b.stacks * Math.max(1, b.turns) * 0.8));
        c.B.removeStatus(c.t, 'bleed'); ev(c, 'sangue', { burst: true }); c.B.dealDamage(c.f, c.t, n, { kind: 'bleed' }); fix(c, 'sangue');
      } else if (c.B.rng.chance(0.2) && c.B.addStatus(c.t, 'bleed', 3, { power: 0.06, src: c.f })) fix(c, 'sangue');
    } };
  RULES.en_sagrado = { name: 'Bênção Solar', ench: 'sagrado', desc: () => D.enchants.sagrado.desc,
    modDamage(c) { return weakMul(c, 'sagrado'); },
    onHit(c) {
      if (c.t.hp <= 0 || !c.B.rng.chance(0.35)) return;
      fix(c, 'sagrado');
      const k = ['barrier', 'fury', 'evade'].find(id => c.t.status[id]); if (!k) return;
      c.B.removeStatus(c.t, k); ev(c, 'sagrado', { dispel: k }); c.B.text(c.t.side, 'Dissipado', 'sun');
    } };
  RULES.en_profano = { name: 'Pacto Sombrio', ench: 'profano', desc: () => D.enchants.profano.desc,
    modDamage(c) { return 1.3 * weakMul(c, 'profano'); },
    onHit(c) {
      if (c.dmg <= 0) return;
      fix(c, 'profano', 0.3);             // o pacto vale em todo golpe: a marca, só em 30% deles
      const f = c.f, low = f.hp / f.d.hpMax < 0.3;
      if (low) { c.B.heal(f, Math.max(1, Math.round(c.dmg * 0.2)), 'profano'); ev(c, 'profano', { feed: true }); }
      else { const cost = Math.min(f.hp - 1, Math.round(f.d.hpMax * 0.03)); if (cost > 0) { f.hp -= cost; ev(c, 'profano', { cost, hp: f.hp }); } }   // nunca mata quem paga
    } };

  /** Encantamento da arma equipada (ou null). */
  Game.enchantOf = (hero, itemId) => (hero && hero.enchants && itemId && D.enchants[hero.enchants[itemId]] ? hero.enchants[itemId] : null);
  Game.enchantPrice = (it) => D.enchantPrice[Math.max(0, Math.min(4, (it && it.tier) || 0))];
  /** O arcanista faz este encantamento? Pela divisão aberta OU pelo nível do herói (o nível em que essa divisão começa).
   *  Pedido do jogador: "estou bloqueado de fazer encantamentos das sombras só pq cheguei no nível 60 antes de fazer a liga
   *  élfica". A força conta, não a ordem: quem subiu fora da arena (estrada, covis, floresta) não fica preso esperando a liga. */
  Game.enchantOpen = function (state, E) {
    if (!E) return false; if (Game.openTier(state) >= E.league) return true;
    return (state.hero.level | 0) >= Game.tierDiv(E.league).levels[0];
  };
  /** Pode encantar? { ok, why } — mostra o motivo exato (liga ou nível, ouro, material). */
  Game.canEnchant = function (state, itemId, enchId) {
    const hero = state.hero, it = Game.item(itemId), E = D.enchants[enchId];
    if (!it || it.slot !== 'weapon' || itemId === 'bare') return { ok: false, why: 'Só armas podem ser encantadas.' };
    if (!E) return { ok: false, why: 'Encantamento desconhecido.' };
    if (it.bone) return { ok: false, why: 'Arma de osso do Rei: o encantamento dela é fixo — nem o arcanista mexe.' };
    if (it.gift && enchId === 'profano') return { ok: false, why: 'A arma consagrada recusa o Pacto Sombrio.' };
    if (!Game.enchantOpen(state, E)) { const dv = Game.tierDiv(E.league); return { ok: false, why: `O arcanista só faz este para quem chegou à divisão ${dv.name} (${D.cityLeagues[dv.city].name}) ou ao nível ${dv.levels[0]}.` }; }
    if (Game.enchantOf(hero, itemId) === enchId) return { ok: false, why: 'Esta arma já tem este encantamento.' };
    const price = Game.enchantPrice(it); if (hero.gold < price) return { ok: false, why: `Faltam ${price - hero.gold} de ouro.` };
    for (const m in E.mats || {}) if ((hero.mats[m] || 0) < E.mats[m]) return { ok: false, why: `Precisa de ${E.mats[m]} × ${D.mats[m].name} (tem ${hero.mats[m] || 0}).` };
    return { ok: true, price };
  };
  Game.enchant = function (state, itemId, enchId) {
    const ck = Game.canEnchant(state, itemId, enchId); if (!ck.ok) return false;
    const hero = state.hero, E = D.enchants[enchId]; hero.gold -= ck.price;
    for (const m in E.mats || {}) hero.mats[m] -= E.mats[m];
    hero.enchants[itemId] = enchId; return true;
  };
  Game.addMat = (hero, id, n) => { if (!D.mats[id]) return; hero.mats[id] = Math.min(999, (hero.mats[id] || 0) + n); };
})(typeof window !== 'undefined' ? window : globalThis);
