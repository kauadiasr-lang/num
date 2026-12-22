/* Provas dos Mestres de Gorkhal e Marcas de Guerra — regras puras (rodam no Node). Dados em src/data/trials.js.
 * A prova é uma luta de verdade contra o mestre; a regra dela (o que fica travado, a condição de vitória) vai no foeDef.trialRule
 * e o motor (src/game/combat.js: trialOf) a aplica só ao jogador. Vencer uma vez: pontos de atributo + a Marca do mestre. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const R = Game.ITEM_RULES;

  // ---------- Marcas de Guerra (regras mk_*; entram em Game.derive pela lista hero.trials.marks) ----------
  Object.assign(R, {
    mk_punho: { name: 'Marca do Punho', desc: () => D.marks.punho.desc,
      onHit(c) { if (!c.skill || c.skill.id !== 'strike' || c.f.mp >= c.f.d.mpMax) return; const n = Math.max(1, Math.round(c.f.d.mpMax * 0.06)); c.f.mp = Math.min(c.f.d.mpMax, c.f.mp + n); c.B.emit({ t: 'mana', side: c.f.side, mp: c.f.mp }); } },
    mk_armas: { name: 'Marca das Armas', desc: () => D.marks.armas.desc,
      // o forceCrit só é consultado depois que o golpe acertou (errar não gasta a marca)
      forceCrit(mc) { if (!mc.skill || mc.skill.id !== 'strike' || mc.f.flags.firstBlood) return false; mc.f.flags.firstBlood = true; mc.B.text(mc.f.side, 'Primeiro sangue!', 'axe'); return true; } },
    mk_forca: { name: 'Marca da Força', desc: () => D.marks.forca.desc,
      onAdvance(c) { if ((c.f.flags.mkForca || 0) >= 3) return; c.f.flags.mkForca = (c.f.flags.mkForca || 0) + 1; c.B.addBarrier(c.f, 0.05); } },
    mk_cicatriz: { name: 'Marca da Cicatriz', desc: () => D.marks.cicatriz.desc,
      onLowHp(c) { if (c.f.flags.scar || c.f.hp <= 0) return; c.f.flags.scar = true; c.B.addStatus(c.f, 'fury', 3, { src: c.f }); c.B.text(c.f.side, 'De pé por um fio!', 'heart'); } },
    mk_caca: { name: 'Marca da Caça', desc: () => D.marks.caca.desc, mods: { firstMove: 1 } },
    mk_fosso: { name: 'Marca do Fosso', desc: () => D.marks.fosso.desc,
      onStart(c) { const t = c.f.side === 'p' ? c.B.e : c.B.p; c.B.addStatus(t, 'fear', 2, { src: c.f }); } },
  });

  const T = s => s.hero.trials;
  /** Quantas marcas dá para usar ao mesmo tempo: 2; vencer o Mestre do Fosso abre a 3ª. */
  Game.markSlots = state => (T(state).done.includes('fosso') ? 3 : 2);
  Game.trialDone = (state, id) => T(state).done.includes(id);
  /** Pode tentar? (motivo em texto quando não pode — vai no botão travado) */
  Game.trialCheck = function (state, id) {
    const M = D.trialMasters[id]; if (!M) return { ok: false, why: 'Mestre desconhecido' };
    if (Game.trialDone(state, id)) return { ok: false, why: 'Prova vencida' };
    if (M.needsAll) { const left = D.trialOrder.filter(x => x !== id && !Game.trialDone(state, x)).length; if (left) return { ok: false, why: `Vença os outros ${left} mestres` }; }
    return { ok: true };
  };
  /** O oponente da prova: o próprio mestre, no nível do herói (+lv), com equipamento da faixa do herói. Não paga ouro e não cobra. */
  Game.trialFoe = function (state, id) {
    const M = D.trialMasters[id], hero = state.hero;
    const level = Math.min(Game.MAX_LEVEL, hero.level + M.lv), tier = Math.min(4, Math.floor((hero.level - 1) / 6)), ramp = Math.min(1, level * 0.14);
    const heavy = M.body === 'heavy' ? 'heavy' : M.body === 'light' ? 'light' : 'medium';
    return { id: 'trial_' + id, trial: id, trialRule: Object.assign({}, M.rule), quick: true, champion: !!M.champion, noPenalty: true,
      name: M.name, title: M.title, origin: 'orc', level, league: tier, weapon: `w_${M.weapon}_${tier}`, offhand: null, body: `b_${heavy}_${tier}`, head: tier > 0 ? `h_${tier - 1}` : null,
      profile: M.profile, skills: M.skills.slice(), ai: M.ai, look: Object.assign({}, M.look), reward: { xp: 1.25, gold: 0 },
      hpMul: +(1 + (M.hp - 1) * Math.max(0.35, ramp)).toFixed(2), dmgMul: +(1 + (M.dm - 1) * Math.max(0.35, ramp)).toFixed(2),
      intro: M.line, ruleText: M.ruleText };
  };
  /** Aplica a vitória numa prova (uma vez): pontos de atributo, a marca e — se houver espaço — já a coloca. */
  Game.winTrial = function (state, id) {
    const M = D.trialMasters[id], t = T(state); if (!M || t.done.includes(id)) return null;
    t.done.push(id); state.hero.unspent += M.pts;
    if (!t.owned.includes(M.mark)) t.owned.push(M.mark);
    if (t.marks.length < Game.markSlots(state) && !t.marks.includes(M.mark)) t.marks.push(M.mark);
    return { pts: M.pts, mark: M.mark };
  };
  /** Rótulos curtos da regra (a pílula no topo da luta). round: rodada atual, para as provas de tempo. */
  Game.trialShort = function (rule, round) {
    const out = [];
    if (rule.noSpells) out.push('Sem magia');
    if (rule.noSkills) out.push('Só golpes comuns');
    if (rule.noRetreat && rule.noGuard) out.push('Sem recuar nem guardar'); else { if (rule.noRetreat) out.push('Sem recuar'); if (rule.noGuard) out.push('Sem guardar'); }
    if (rule.noItems) out.push('Sem itens');
    if (rule.survive) out.push(`Aguente ${Math.min(round || 1, rule.survive)}/${rule.survive}`);
    if (rule.maxRounds) out.push(`Vença até o turno ${rule.maxRounds} (agora ${Math.min(round || 1, rule.maxRounds)})`);
    if (rule.foeRamp) out.push(`Ele +${Math.round(rule.foeRamp * 100)}% por turno`);
    return out;
  };
  /** Liga/desliga uma marca. Devolve false (e não muda nada) se não tiver a marca ou os espaços estiverem cheios. */
  Game.toggleMark = function (state, id) {
    const t = T(state); if (!t.owned.includes(id)) return false;
    const i = t.marks.indexOf(id); if (i >= 0) { t.marks.splice(i, 1); return true; }
    if (t.marks.length >= Game.markSlots(state)) return false;
    t.marks.push(id); return true;
  };
  /** Limpa o que veio do save (marcas que não existem, repetidas, acima dos espaços). */
  Game.sanitizeTrials = function (raw) {
    const t = raw && typeof raw === 'object' ? raw : {}, uniq = (a, ok) => (Array.isArray(a) ? a.filter((x, i) => ok(x) && a.indexOf(x) === i) : []);
    const done = uniq(t.done, x => !!D.trialMasters[x]);
    const owned = uniq(t.owned, x => !!D.marks[x] && done.some(d => D.trialMasters[d].mark === x));
    const slots = done.includes('fosso') ? 3 : 2;
    return { done, owned, marks: uniq(t.marks, x => owned.includes(x)).slice(0, slots) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
