/* Regras de item — o que faz uma peça ser mais que "+x%". Cada regra tem nome e texto (mostrados na loja e no inventário),
 * modificadores estáticos (mods) somados em Game.derive e ganchos de combate chamados por src/game/combat.js.
 * O parâmetro `t` é o nível (0–4) da peça que traz a regra: regras escalam com o equipamento. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game = AoB.Game || {};

  const R = {
    // ----- armas -----
    sangrante:  { name: 'Sangrante', desc: t => `25% de causar sangramento em cada golpe.`, onHit(c) { if (c.dmg > 0 && c.B.rng.chance(0.25)) c.B.addStatus(c.t, 'bleed', 3, { power: 0.07 + 0.01 * c.rt, src: c.f }); } },
    ardente:    { name: 'Ardente', desc: t => `20% de queimar o alvo por 3 turnos.`, onHit(c) { if (c.dmg > 0 && c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'burn', 3, { power: 0.08 + 0.01 * c.rt, src: c.f }); } },
    gelido:     { name: 'Gélido', desc: t => `20% de deixar o alvo lento por 2 turnos.`, onHit(c) { if (c.dmg > 0 && c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'slow', 2, { src: c.f }); } },
    perfurante: { name: 'Perfurante', desc: t => `Ignora 25% da armadura do alvo.`, mods: { pierce: 0.25 } },
    vampirico:  { name: 'Vampírico', desc: t => `Cura 12% do dano causado.`, onHit(c) { if (c.dmg > 0) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * 0.12)), 'vampirico'); } },
    reativo:    { name: 'Reativo', desc: t => `30% de contra-atacar (50% do dano) ao esquivar de um golpe.`, onDodge(c) { if (c.B.inRange(c.f, c.a) && c.B.rng.chance(0.3)) c.B.freeStrike(c.f, c.a, 0.5, 'reativo'); } },
    executor:   { name: 'Executor', desc: t => `+30% de dano contra alvos abaixo de 30% de vida.`, modDamage(c) { return c.t.hp / c.t.d.hpMax < 0.3 ? 1.3 : 1; } },
    longo:      { name: 'Longo', desc: t => `+1 casa de alcance máximo.`, mods: { rangeMax: 1 } },
    veloz:      { name: 'Veloz', desc: t => `+10% de chance de agir duas vezes.`, mods: { extraAct: 10 } },
    ressonante: { name: 'Ressonante', desc: t => `Golpes críticos têm 50% de atordoar.`, onHit(c) { if (c.crit && c.B.rng.chance(0.5)) c.B.addStatus(c.t, 'stun', 1, { src: c.f }); } },
    // ----- armaduras e elmos -----
    espinhos:   { name: 'Espinhos', desc: t => `Quem te atinge de perto sofre ${3 + 3 * t} de dano.`, onHurt(c) { if (c.B.dist() <= 2 && c.dmg > 0) c.B.reflect(c.f, c.a, 3 + 3 * c.rt); } },
    firme:      { name: 'Firme', desc: t => `Ignora o primeiro atordoamento de cada luta.`, mods: { stunOnce: 1 } },
    reforcado:  { name: 'Reforçado', desc: t => `Recebe 20% menos dano de golpes críticos.`, mods: { critTakenMul: -0.2 } },
    pluma:      { name: 'Pluma', desc: t => `Recuar anda 1 casa a mais.`, mods: { moveRet: 1 } },
    reflexo:    { name: 'Reflexo', desc: t => `+6 de esquiva.`, mods: { dodge: 6 } },
    foco:       { name: 'Foco', desc: t => `+10% de dano e cura mágicos.`, mods: { magicMul: 0.1 } },
    olho_de_aguia: { name: 'Olho de Águia', desc: t => `+6 de precisão; armas de longe ganham +1 casa de alcance.`, mods: { acc: 6, rangeMaxLong: 1 } },
    // ----- escudos -----
    escudeiro:  { name: 'Escudeiro', desc: t => `Guardar reduz ${5 + t}% a mais do dano.`, mods: { guardBonus: 0.05 } },
    contra_golpe: { name: 'Contra-golpe', desc: t => `25% de devolver 60% de dano ao bloquear.`, onBlock(c) { if (c.B.inRange(c.f, c.a) && c.B.rng.chance(0.25)) c.B.freeStrike(c.f, c.a, 0.6, 'contra_golpe'); } },
    barreira_inicial: { name: 'Barreira Inicial', desc: t => `Começa a luta com uma barreira de ${8 + 2 * t}% da vida.`, onStart(c) { c.B.addBarrier(c.f, (8 + 2 * c.rt) / 100); } },
    // ----- amuletos -----
    moeda:      { name: 'Moeda do Barqueiro', desc: t => `+25% de ouro por vitória.`, mods: { goldMul: 0.25 } },
    erudito:    { name: 'Estudioso', desc: t => `+25% de experiência por vitória.`, mods: { xpMul: 0.25 } },
    pele_de_pedra: { name: 'Pele de Pedra', desc: t => `Começa cada luta com uma barreira de 15% da vida.`, onStart(c) { c.B.addBarrier(c.f, 0.15); } },
    sangue_frio: { name: 'Sangue Frio', desc: t => `Uma vez por luta, ao cair abaixo de 25% da vida, cura 25%.`, onLowHp(c) { if (!c.f.flags.coldBlood) { c.f.flags.coldBlood = true; c.B.heal(c.f, Math.round(c.f.d.hpMax * 0.25), 'sangue_frio'); } } },
    sorte_de_dado: { name: 'Dado Marcado', desc: t => `Críticos causam +25% de dano.`, mods: { critDmg: 0.25 } },
    vinganca:   { name: 'Vingança', desc: t => `Depois de sofrer um golpe telegrafado, seu próximo golpe causa +40% de dano.`, onHurt(c) { if (c.heavy) c.f.flags.vengeance = true; }, modDamage(c) { if (c.f.flags.vengeance) { c.f.flags.vengeance = false; return 1.4; } return 1; } },
    imperial:   { name: 'Imperial', desc: t => `+15% de ouro e de experiência por vitória.`, mods: { goldMul: 0.15, xpMul: 0.15 } },
  };

  Game.ITEM_RULES = R;
  /** Texto para a interface: { name, desc } ou null. */
  Game.ruleInfo = function (id, tier) { const r = R[id]; return r ? { name: r.name, desc: r.desc(tier || 0) } : null; };
})(typeof window !== 'undefined' ? window : globalThis);
