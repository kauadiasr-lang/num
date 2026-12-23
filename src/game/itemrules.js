/* Regras de item — o que faz uma peça ser mais que "+x%". Cada regra tem nome e texto (mostrados na loja e no inventário),
 * modificadores estáticos (mods) somados em Game.derive e ganchos de combate chamados por src/game/combat.js.
 * O parâmetro `t` é o nível (0–4) da peça que traz a regra: regras escalam com o equipamento. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game = AoB.Game || {};

  // Chifre de Guerra (relíquia de Gorkhal): o golpe de oportunidade — vale para o passo de qualquer um dos dois
  function hornStrike(B, f) {
    const t = B.p === f ? B.e : B.p, d = Math.abs(B.p.pos - B.e.pos), rg = f.d.range || [1, 1];
    if (f.flags.chifre || B.over || d < rg[0] || d > rg[1] || t.hp <= 0 || f.hp <= 0) return;
    f.flags.chifre = true; B.emit({ t: 'ench', id: 'chifre', side: f.side, dst: t.side }); B.freeStrike(f, t, 0.7, 'chifre');
  }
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
    // ----- relíquias das jornadas (src/game/journey.js): um verbo que nenhuma outra peça tem -----
    // Garrafa: o primeiro item de cada luta não gasta o turno (desde a parte A, beber custa o turno inteiro: aqui custa nada)
    gole_rapido: { name: 'Gole Rápido', desc: t => `O primeiro item de cada luta (poção, tônico) não gasta o turno: bebe e ainda age.`, mods: { quickSip: 1 } },
    // Chifre: quem pisa no alcance da sua arma leva o golpe na hora — você avançando ou o rival chegando (uma vez por luta)
    chifre: { name: 'Chifre de Guerra', desc: t => `Uma vez por luta, no primeiro passo à frente (seu ou do rival) que deixa o rival no alcance da sua arma, você golpeia na hora, com 70% da força.`,
      onAdvance(c) { hornStrike(c.B, c.f); }, onFoeAdvance(c) { hornStrike(c.B, c.f); } },
    // Semente: ficar no lugar cria raiz (a cura cresce a cada turno parado); qualquer mudança de casa — andar, ser empurrado — arranca
    raiz: { name: 'Raiz', desc: t => `Turno que começa na mesma casa do anterior cura 2% da vida, depois 4%, depois 6% por turno; sair do lugar (ou ser movido) arranca a raiz.`,
      onTurn(c) { const f = c.f, fl = f.flags;
        if (fl.rootPos === f.pos) { fl.root = Math.min(3, (fl.root || 0) + 1); if (f.hp < f.d.hpMax) { c.B.emit({ t: 'ench', id: 'raiz', side: f.side, n: fl.root }); c.B.heal(f, Math.max(1, Math.round(f.d.hpMax * 0.02 * fl.root)), 'raiz'); } }
        else fl.root = 0;
        fl.rootPos = f.pos; } },
    // Picareta: o golpe de arma que acerta quem está carregando um golpe pesado (o avisado) desmonta a carga — sem precisar atordoar
    lasca: { name: 'Desmonte', desc: t => `Golpe de arma que acerta quem está carregando um golpe pesado desmonta a carga: o golpe avisado não sai.`,
      onHit(c) { const sk = c.skill, t = c.t; if (!t.charging || t.hp <= 0 || sk.id === 'throw' || !(sk.id === 'strike' || sk.range === 'weapon')) return;
        t.charging = null; c.B.emit({ t: 'ench', id: 'lasca', side: c.f.side, dst: t.side }); c.B.emit({ t: 'charge_broken', side: t.side }); if (t.side === 'e') c.B.stats.counters++; } },

    // ----- luvas: a pegada (mods pode ser uma função do nível: a regra cresce com a peça) -----
    na_brecha:       { name: 'Na Brecha', desc: t => `Golpe comum em quem está carregando um golpe pesado ou Exposto: não erra e causa +${25 + 5 * t}% de dano.`, mods: t => ({ breach: 0.25 + 0.05 * t }) },
    aparar:          { name: 'Aparar', desc: t => `Guardando, ${20 + 3 * t}% de aparar um golpe de perto: dano zero, e o atacante fica Exposto.`, mods: t => ({ parry: 0.2 + 0.03 * t }) },
    arremessador:    { name: 'Arremessador', desc: t => `+${1 + Math.floor(t / 2)} arremesso(s) por luta e +1 casa de alcance no arremesso.`, mods: t => ({ throwsBonus: 1 + Math.floor(t / 2), throwRange: 1 }) },
    golpe_preparado: { name: 'Golpe Preparado', desc: t => `Depois de Segurar, o próximo golpe tem +${25 + 5 * t}% de chance de crítico.`, mods: t => ({ primeCrit: 25 + 5 * t }) },
    // ----- calças e grevas: a base -----
    falange:  { name: 'Falange', desc: t => `Segurar também levanta a guarda, com ${50 + 5 * t}% da força.`, mods: t => ({ holdGuard: 0.5 + 0.05 * t }) },
    ancorado: { name: 'Ancorado', desc: t => `Não pode ser puxado nem empurrado; golpes pesados (os avisados) causam ${12 + 3 * t}% menos dano.`, mods: t => ({ noPull: 1, heavyTakenMul: -(0.12 + 0.03 * t) }) },
    impulso:  { name: 'Impulso', desc: t => `Depois de Avançar, o próximo golpe causa +${15 + 3 * t}% de dano.`, mods: t => ({ charge: 0.15 + 0.03 * t }) },
    // ----- botas: os passos -----
    passo_largo:  { name: 'Passo Largo', desc: t => `Avançar anda 1 casa a mais${t >= 3 ? '; recuar também' : ''}.`, mods: t => ({ moveAdv: 1, moveRet: t >= 3 ? 1 : 0 }) },
    bater_e_sair: { name: 'Bater e Sair', desc: t => `${30 + 10 * t}% de recuar 1 casa de graça depois de um golpe que acerta, se a arma ainda alcança dali (não serve para adaga nem punhos, de alcance 1).`, mods: t => ({ hop: 0.3 + 0.1 * t }) },
    chao_firme:   { name: 'Chão Firme', desc: t => `Imune a Lento; o que prende os pés dura 1 turno a menos.`, mods: { slowImmune: 1, pinShort: 1 } },
    // ----- anéis: a magia (feitiço = os do Mercado Arcano e as magias de Inteligência) -----
    eco:         { name: 'Eco', desc: t => `O primeiro feitiço de cada luta não custa mana.`, mods: { firstSpellFree: 1 } },
    mare:        { name: 'Maré', desc: t => `Segurar recupera o triplo de mana.`, mods: { holdMana: 2 } },
    anel_sangue: { name: 'Pacto do Anel', desc: t => `Sem mana bastante, o feitiço sai assim mesmo: cada ponto que falta custa 2 de vida.`, mods: { bloodMana: 2 } },
    estrela:     { name: 'Estrela Distante', desc: t => `Feitiços de ataque alcançam 2 casas a mais.`, mods: { spellRange: 2 } },
    juramento:   { name: 'Juramento', desc: t => `Cada feitiço lançado deixa o próximo golpe da arma +20% de dano (acumula até 3).`, mods: { oath: 0.2 } },
  };

  Game.ITEM_RULES = R;
  /** Texto para a interface: { name, desc } ou null. */
  Game.ruleInfo = function (id, tier) { const r = R[id]; return r ? { name: r.name, desc: r.desc(tier || 0) } : null; };
})(typeof window !== 'undefined' ? window : globalThis);
