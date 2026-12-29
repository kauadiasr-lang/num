/* Motor de combate — puro (sem DOM), determinístico dado o gerador semeado. O MESMO código roda no jogo e nos bots de balanceamento.
 * Fluxo: create → begin → loop { advance (processa o que é automático, para quando o jogador deve agir) → act(ação do jogador) }.
 * Tudo que a interface precisa animar sai como lista de EVENTOS ({t:'hit', ...}); a lógica nunca espera animação. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const { clamp } = AoB, LANE = Game.LANE;
  const MAX_ROUNDS = 60;

  const other = (B, f) => (f === B.p ? B.e : B.p);
  const dist = B => Math.abs(B.p.pos - B.e.pos);
  const has = (f, id) => !!f.status[id];
  // estados que prendem os pés (pin: true nos dados — Enraizado, Gravidade): não anda, não recua, não investe
  const pinOf = f => { for (const id in f.status) { const d = D.statuses[id]; if (d && d.pin) return d; } return null; };
  const emit = (B, ev) => { if (B.out) B.out.push(ev); return ev; };
  const dirTo = (B, f) => (other(B, f).pos > f.pos ? 1 : -1);
  // munição das duas armas (a da mão: ammo.w; a das costas: ammo.a). O feitiço Recarregar e o botão dele olham por aqui
  const ammoMax = id => (id ? D.ammoOf(Game.item(id)) : null);
  const usesAmmo = f => !!(f.equip && (ammoMax(f.equip.weapon) || ammoMax(f.equip.alt)));
  const lacksAmmo = f => { const q = f.ammo || {}, w = ammoMax(f.equip && f.equip.weapon), a = ammoMax(f.equip && f.equip.alt); return !!((w && q.w != null && q.w < w) || (a && q.a != null && q.a < a)); };
  // Provas de Gorkhal (src/game/trials.js): a regra da prova vem no oponente e vale só para o jogador
  // a prova de Gorkhal (src/game/trials.js) trava ações; um lutador também pode trazer uma trava própria (f.vowRule);
  // label diz na interface de onde a trava vem ("Prova: sem itens", "Voto: sem recuar")
  const trialOf = (B, f) => (f && f.side === 'p' && B.foeDef && B.foeDef.trialRule) || (f && f.vowRule) || null;
  const magicSkill = sk => isSpell(sk) || sk.kind === 'heal' || !!sk.barrier;      // "sem magia": feitiço, cura e escudo arcano; o grito de guerra vale

  // ---------- consultas de alcance e legalidade ----------
  function weaponRange(f) { return f.d.range; }
  // feitiço = os do Mercado Arcano (spell) e as magias de Inteligência (Bola de Fogo, Inferno...): é o que os anéis mudam
  const isSpell = sk => !!(sk && (sk.spell || sk.stat === 'int'));
  function skillRange(f, sk) {
    if (sk.range === 'weapon') return weaponRange(f);
    if (f.d.m.spellRange && isSpell(sk) && Array.isArray(sk.range)) return [sk.range[0], sk.range[1] + f.d.m.spellRange];   // Anel da Estrela Distante
    return sk.range;
  }
  /** Anéis que pagam o feitiço de outro jeito: o Eco (o primeiro da luta é de graça) e o de Sangue (o que falta sai da vida). */
  function spellCover(f, sk) {
    if (!isSpell(sk) || !sk.cost.mp) return null;
    if (f.d.m.firstSpellFree && !f.flags.ecoUsed) return 'eco';
    if (f.d.m.bloodMana && f.hp > Math.ceil((sk.cost.mp - f.mp) * f.d.m.bloodMana) + 1) return 'sangue';
    return null;
  }
  function inRangeOf(B, f, range) { const d = dist(B); return d >= range[0] && d <= range[1]; }
  /** Regra do OPONENTE que tira a poção de vida da mão (Peste Andante: 3 camadas de Praga). Devolve o motivo, ou null. */
  function potionBan(B, f) {
    const o = other(B, f); if (!o || !o.d) return null;
    for (const r of o.d.rules) { const def = Game.ITEM_RULES[r.id]; const w = def && def.foeNoPotion && def.foeNoPotion({ B, f: o, t: f, rt: r.rt }); if (w) return w; }
    return null;
  }

  function skillLegal(B, f, id) {
    const sk = D.skills[id]; if (!sk) return { ok: false, why: 'Habilidade desconhecida' };
    if (sk.kind === 'passive') return { ok: false, why: 'Passiva' };
    const tr = trialOf(B, f);
    if (tr && tr.noSkills) return { ok: false, why: `${tr.label || 'Prova'}: só golpes comuns` };
    if (tr && tr.noSpells && magicSkill(sk)) return { ok: false, why: 'Prova: sem magia' };
    if (has(f, 'silence')) return { ok: false, why: 'Silenciado' };
    if ((f.cd[id] || 0) > 0) return { ok: false, why: `Recarga: ${f.cd[id]} turno(s)` };
    if (sk.cost.mp && f.mp < sk.cost.mp && !spellCover(f, sk)) return { ok: false, why: 'Mana insuficiente' };
    if (sk.hpCost && f.hp <= Math.ceil(f.d.hpMax * sk.hpCost)) return { ok: false, why: 'Vida insuficiente' };
    if (sk.flame && (f.flame || 0) < sk.flame) return { ok: false, why: `Precisa de ${sk.flame} de Chama` };
    if (sk.cost.res && f.res < sk.cost.res) return { ok: false, why: `Precisa de ${sk.cost.res} de ${(D.styles[f.style] || {}).res ? D.styles[f.style].res.name : 'recurso'}` };
    if (sk.needs === 'shield' && !f.d.isShield) return { ok: false, why: 'Exige escudo' };
    if (sk.needs === 'bow' && !f.d.isBow) return { ok: false, why: 'Exige arco' };
    // técnicas que dependem do estado do alvo (Morto-Vivo, src/game/sublineages.js): o Estouro colhe a Praga, o Devorar só termina
    const tg = other(B, f);
    if (sk.needsFoe && tg && !tg.status[sk.needsFoe]) return { ok: false, why: `Alvo sem ${(D.statuses[sk.needsFoe] || {}).name || sk.needsFoe}` };
    if (sk.below && tg && tg.hp / tg.d.hpMax >= sk.below) return { ok: false, why: `Alvo acima de ${Math.round(sk.below * 100)}% da vida` };
    if (sk.kind === 'attack' || sk.kind === 'cast') {
      const r = skillRange(f, sk), lo = sk.dash || sk.range === 'weapon' ? 1 : r[0];            // com investida (ou arma), estar perto também serve
      if (dist(B) < lo) return { ok: false, why: 'Perto demais' };
      if (dist(B) > r[1]) return { ok: false, why: 'Fora de alcance' };
      const air = airBlock(B, f, r[1], sk); if (air) return { ok: false, why: air, air: true };
      if (veiled(B, f) && !litBy(tg, f)) return { ok: false, why: 'Alvo no Véu' };
      if (sk.dash && dist(B) > r[0] && pinOf(f)) return { ok: false, why: pinOf(f).name };
    }
    if (sk.kind === 'move' && (sk.move || sk.blink || sk.escape || sk.leap) && pinOf(f)) return { ok: false, why: pinOf(f).name };
    if (sk.escape && tr && tr.noRetreat) return { ok: false, why: `${tr.label || 'Prova'}: sem recuar` };
    if (sk.escape && !canFlee(B, f)) return { ok: false, why: dist(B) < FUGA_GAP ? 'Pé firme: não sai do lugar' : 'Já está na ponta' };
    if (sk.leap && dist(B) <= 1) return { ok: false, why: 'Já está colado' };
    if (sk.reload && !lacksAmmo(f)) return { ok: false, why: usesAmmo(f) ? 'Munição cheia' : 'Nada para recarregar' };
    if (sk.blink && dist(B) < 3 && !canRetreat(B, f)) return { ok: false, why: 'Já está na ponta' };      // Lampejo de perto vai para a ponta da pista
    if (sk.kind === 'move' && sk.move < 0 && !canRetreat(B, f)) return { ok: false, why: 'Sem espaço' };
    return { ok: true };
  }
  function canRetreat(B, f) { return f.side === 'p' ? f.pos > 0 : f.pos < LANE - 1; }
  // Fuga: você vai para a sua ponta da pista; se isso não abrir FUGA_GAP casas, o clarão joga o oponente para trás até abrir. Sem o
  // empurrão, o arqueiro ficava sem jogada depois de um Salto: rival a 2 casas, o arco pedindo 3, parede atrás e o Empurrão só valendo
  // colado. Medido (#117, 60 lutas): o estilo de arco contra Valério caía de 100% para 8%; com o empurrão, 43%.
  const FUGA_GAP = 5; Game.FUGA_GAP = FUGA_GAP;
  const ownEnd = f => (f.side === 'p' ? 0 : LANE - 1);
  const canFlee = (B, f) => canRetreat(B, f) || (dist(B) < FUGA_GAP && !other(B, f).d.m.noPull);
  // Empurrão: encostado na borda com o oponente colado, Recuar vira Empurrar — ele volta SHOVE casas (pisa nas suas armadilhas no
  // caminho). Uma vez por luta: é a saída de quem ficou preso, não um jeito de manter o outro longe. Com recarga de 3 turnos o rival
  // de lança, cajado ou arco empurrava a Muralha cerca de 5 vezes por luta, e ela perdia quase todas essas (medido, equipamento inicial
  // nos níveis 3 a 8: 5 de 31 vencidas; com um empurrão só, 45 de 52, o mesmo de antes de ele existir).
  const SHOVE = 3; Game.SHOVE = SHOVE;
  function shoveLegal(B, f) {
    if (canRetreat(B, f)) return { ok: false, why: '' };
    if (dist(B) > 1) return { ok: false, why: 'Sem espaço atrás de você' };
    if ((f.flags.kicked | 0) > (f.d.m.shoves | 0)) return { ok: false, why: 'Empurrão: já usado nesta luta' };
    if (has(f, 'stun')) return { ok: false, why: 'Atordoado' };
    if (other(B, f).d.m.noPull) return { ok: false, why: 'Pé firme: não sai do lugar' };
    return { ok: true };
  }
  function doShove(B, f) {
    const t = other(B, f); f.flags.kicked = (f.flags.kicked | 0) + 1;
    emit(B, { t: 'shove', side: f.side, dst: t.side });
    moveBy(B, t, -SHOVE, 'push');
    f.flags.retreated = true; resEvent(B, f, 'retreat');
  }
  function canAdvance(B) { return dist(B) > 1; }
  // Véu (Sombras): quem está nele não pode ser alvo de 2 casas ou mais — o oponente tem que chegar perto
  const veiled = (B, f) => has(other(B, f), 'veil') && dist(B) >= 2;
  // Voando (Seraphiel e o Arqueiro do Céu, src/game/wrath.js): do chão só chega lá em cima o que alcança 3 casas (arco, besta, cajado,
  // lança), arremesso e feitiço; e quem está no ar também só bate com o que alcança isso, ou com técnica feita para o ar (air).
  // A espada não fica sem jogo: quem voa desce num mergulho avisado e fica Exposto — é esperar, guardar e cobrar
  const AIR_REACH = 3;
  function airBlock(B, f, reach, sk) {
    const t = other(B, f), up = t && has(t, 'voo'), me = has(f, 'voo');
    if (!up && !me) return null;
    if (sk ? sk.air || sk.kind === 'cast' || isSpell(sk) || (reach >= AIR_REACH && !sk.dash) : reach >= AIR_REACH) return null;
    return up ? 'No ar: só quem atira alcança' : 'No ar: precisa descer';
  }
  function strikeLegal(B, f) {
    if (has(f, 'stun')) return { ok: false, why: 'Atordoado' };
    const mc = Game.breathCost ? Game.breathCost(f) : 0;          // Arco do Sopro (src/game/arsenal.js): o tiro custa mana, não flecha
    if (mc && f.mp < mc) return { ok: false, why: `Sem fôlego: o tiro do Sopro pede ${mc} de mana` };
    const r = weaponRange(f);
    if (dist(B) > r[1]) return { ok: false, why: 'Fora de alcance — avance' };
    const air = airBlock(B, f, r[1]); if (air) return { ok: false, why: air, air: true };
    if (veiled(B, f) && !litBy(other(B, f), f)) return { ok: false, why: 'Alvo no Véu — chegue perto' };
    return { ok: true, close: dist(B) < r[0] };            // colado numa arma de longe: vale, mas com dano e precisão reduzidos
  }

  /** Arremesso (dardo, faca, funda, rede): botão próprio, a arma da mão continua a mesma. Arremessos contados por luta. */
  function throwLegal(B, f) {
    const T = f.d.thr; if (!T) return { ok: false, why: 'Sem arma de arremesso' };
    if (has(f, 'stun')) return { ok: false, why: 'Atordoado' };
    if (!(f.throws > 0)) return { ok: false, why: f.thrEmpty ? 'Pistola descarregada: recarrega dormindo num quarto de taverna' : T.wet ? 'O tiro desta luta já saiu' : 'Acabaram os arremessos desta luta' };
    if (dist(B) < T.range[0]) return { ok: false, why: 'Perto demais' };
    if (dist(B) > T.range[1]) return { ok: false, why: 'Fora de alcance' };
    if (veiled(B, f) && !litBy(other(B, f), f)) return { ok: false, why: 'Alvo no Véu' };
    return { ok: true };
  }
  /** Trocar de arma (#116): a da mão vai para as costas e a secundária vem para a mão. Gasta o turno, como no jogo antigo, mas aqui a
   *  troca é uma decisão de posição (a besta abre a luta de longe, a espada fecha) e não um imposto. Com a arma arrancada pelo
   *  Chicote, o mesmo botão vira "Pegar a arma" (pickup). */
  function swapLegal(B, f) {
    if (f.disarmed) return has(f, 'stun') ? { ok: false, why: 'Atordoado' } : { ok: true, pickup: true };
    if (!f.equip || !f.equip.alt) return { ok: false, why: 'Sem arma secundária' };
    if (has(f, 'stun')) return { ok: false, why: 'Atordoado' };
    return { ok: true };
  }
  // braço dormente (src/game/signatures.js): estado que tira a guarda enquanto dura
  const numbArm = f => { for (const id in f.status) if (D.statuses[id] && D.statuses[id].noGuard) return D.statuses[id]; return null; };
  /** Lista de ações para a interface e para os bots, cada uma com { ok, why }. */
  function options(B, f) {
    f = f || B.p; const out = [];
    const s = strikeLegal(B, f); out.push({ type: 'strike', id: 'strike', ok: s.ok, why: s.why });
    if (f.d.thr) { const l = throwLegal(B, f); out.push({ type: 'throw', id: 'throw', ok: l.ok, why: l.why, left: f.throws || 0 }); }
    if (f.disarmed || (f.equip && f.equip.alt)) { const l = swapLegal(B, f); out.push({ type: 'swap', id: 'swap', ok: l.ok, why: l.why, pickup: !!l.pickup, to: l.pickup ? f.equip.weapon : f.equip.alt }); }
    for (const id of f.skills) { const sk = D.skills[id]; if (!sk || sk.kind === 'passive') continue; const l = skillLegal(B, f, id); out.push({ type: 'skill', id, ok: l.ok, why: l.why }); }
    // feitiços básicos: o Recarregar só aparece para quem leva arco ou besta
    for (const id of f.basics || []) { const sk = D.skills[id]; if (!sk || (sk.reload && !usesAmmo(f))) continue; const l = skillLegal(B, f, id); out.push({ type: 'skill', id, basic: true, ok: l.ok, why: l.why }); }
    const tr = trialOf(B, f), numb = numbArm(f);
    out.push({ type: 'guard', id: 'guard', ok: !(tr && tr.noGuard) && !numb, why: tr && tr.noGuard ? `${tr.label || 'Prova'}: sem guardar` : numb ? numb.name : undefined });
    // o Presente do Poupador (src/game/vigil.js): o botão só existe com a arma consagrada na mão
    if (Game.spareShown && Game.spareShown(B, f)) { const l = Game.spareLegal(B, f); out.push({ type: 'spare', id: 'spare', ok: l.ok, why: l.why, chance: l.chance }); }
    const rooted = pinOf(f);
    out.push({ type: 'advance', id: 'advance', ok: canAdvance(B) && !rooted, why: rooted ? rooted.name : 'Já está colado' });
    const sh = shoveLegal(B, f), wall = !canRetreat(B, f);      // na borda e colado, o mesmo botão empurra (shove: a interface troca nome e ícone)
    out.push({ type: 'retreat', id: 'retreat', shove: wall && dist(B) <= 1, ok: (wall ? sh.ok : true) && !rooted && !(tr && tr.noRetreat), why: tr && tr.noRetreat ? `${tr.label || 'Prova'}: sem recuar` : rooted ? rooted.name : sh.why });
    out.push({ type: 'hold', id: 'hold', ok: true });
    for (const id in f.bag) if (f.bag[id] > 0) { const it = D.consumables[id]; if (!it) continue; let ok = true, why; if (tr && tr.noItems) { ok = false; why = `${tr.label || 'Prova'}: sem itens`; } else if (it.use.heal && f.status.feral) { ok = false; why = 'A fera não bebe poção'; } else if (Game.potionWhy && Game.potionWhy(f, it)) { ok = false; why = Game.potionWhy(f, it); } else if (it.use.heal && (f.flags.heals || 0) >= Game.HEAL_CAP) { ok = false; why = `Já bebeu ${Game.HEAL_CAP} poções de vida nesta luta`; } else if (it.use.heal && potionBan(B, f)) { ok = false; why = potionBan(B, f); } else if (it.use.throw && !inRangeOf(B, f, it.range)) { ok = false; why = 'Fora de alcance'; } else if (it.use.throw && veiled(B, f) && !litBy(other(B, f), f)) { ok = false; why = 'Alvo no Véu'; } out.push({ type: 'item', id, ok, why }); }
    return out;
  }

  // ---------- estados ----------
  function addStatus(B, f, id, turns, o = {}) {
    const def = D.statuses[id]; if (!def || f.hp <= 0) return false;
    if (def.kind === 'bad' && has(f, 'ward')) { emit(B, { t: 'text', side: f.side, text: 'Protegido', icon: 'sun' }); return false; }
    // Chão Firme (botas cravadas): Lento não pega; o que prende os pés dura um turno a menos
    if (id === 'slow' && f.d.m.slowImmune) { emit(B, { t: 'ench', id: 'chao_firme', side: f.side }); return false; }
    // Nada Prende (src/game/juramento.js): o que segura os pés ou arrasta o passo não pega
    if ((def.pin || id === 'slow') && f.d.m.freeStep) { emit(B, { t: 'text', side: f.side, text: 'Solto', icon: 'boot' }); return false; }
    if (def.pin && f.d.m.pinShort) turns = Math.max(1, turns - f.d.m.pinShort);
    // a marca do osso (src/game/king.js) é o estado de base com outro nome: quem não sangra não guarda marca de sangue
    const immId = def.base && o.tag && def.base[o.tag] ? def.base[o.tag] : id;
    const immune = f.d.rules.some(r => { const rd = Game.ITEM_RULES[r.id]; return rd && rd.immune && (rd.immune.includes(id) || rd.immune.includes(immId)); });
    // pierce: quem causa o estado passa por cima da imunidade, com metade da força (a Praga do Rei da Cova pega até no Morto-Vivo:
    // foi ele quem a criou). Inteira, o morto que vem cobrar a árvore vencia 2–29%; sem pegar nada, 98–100% (bot, rei/sim.js)
    const pierced = immune && o.src && o.src !== f && o.src.d && o.src.d.rules.some(r => { const rd = Game.ITEM_RULES[r.id]; return rd && rd.pierce && rd.pierce.includes(id); });
    if (immune && !pierced) { emit(B, { t: 'text', side: f.side, text: 'Imune', icon: 'check' }); return false; }
    if (pierced) o = Object.assign({}, o, { power: (o.power || def.basePower || 0.02) * 0.5 });
    // regras que desviam um estado antes de ele pegar (Runa do Crisol: devolve sangramento/queimadura/veneno a quem causou)
    for (const r of f.d.rules) { const rd = Game.ITEM_RULES[r.id]; if (rd && rd.onStatusIn && rd.onStatusIn({ B, f, id, turns, o, rt: r.rt })) return false; }
    // regras de quem CAUSA o estado que mudam a duração (Peste Andante: a Praga do morto dura mais)
    if (o.src && o.src !== f && o.src.d) for (const r of o.src.d.rules) { const rd = Game.ITEM_RULES[r.id]; if (rd && rd.statusTurns) turns = rd.statusTurns({ B, f: o.src, t: f, id, turns, rt: r.rt }); }
    if (id === 'stun') {
      if ((f.flags.stunImmune || 0) > 0 || f.d.pass.stunImmune) { emit(B, { t: 'text', side: f.side, text: 'Imune', icon: 'check' }); return false; }
      if (f.d.m.stunOnce && !f.flags.stunOnceUsed) { f.flags.stunOnceUsed = true; emit(B, { t: 'text', side: f.side, text: 'Firme!', icon: 'shield' }); return false; }
      if (f.origin === 'anao' && B.rng.chance(0.3)) { emit(B, { t: 'text', side: f.side, text: 'Pele de Rocha', icon: 'shield' }); return false; }
      if (f.charging) { f.charging = null; emit(B, { t: 'charge_broken', side: f.side }); if (f.side === 'e') B.stats.counters++; }
    }
    let cur = f.status[id];
    if (cur) { cur.turns = Math.max(cur.turns, turns); if (def.stack > 1 && cur.stacks < def.stack) cur.stacks = Math.min(def.stack, Math.max(cur.stacks + (o.add || 1), o.stacks || 0)); if (o.power) cur.power = Math.max(cur.power || 0, o.power); }
    else cur = f.status[id] = { turns, stacks: Math.min(Math.max(1, def.stack || 1), o.stacks || o.add || 1), power: o.power || 0, amount: o.amount || 0, src: o.src ? o.src.side : null, tag: o.tag || null };
    emit(B, { t: 'status', side: f.side, id, on: true, turns: cur.turns, stacks: cur.stacks, tag: cur.tag || undefined });
    return true;
  }
  // estados que não saem com limpeza (sticky: a marca do osso) e o que devolve o dano a quem bateu (reflect: Luz da Vida)
  const cleansable = id => D.statuses[id] && D.statuses[id].kind === 'bad' && !D.statuses[id].sticky;
  const reflectOf = f => { for (const id in f.status) { const d = D.statuses[id]; if (d && d.reflect) return id; } return null; };
  function removeStatus(B, f, id) { if (!f.status[id]) return; delete f.status[id]; emit(B, { t: 'status', side: f.side, id, on: false }); }
  function addBarrier(B, f, frac) {
    const amt = Math.round(f.d.hpMax * frac); const cur = f.status.barrier;
    if (cur) cur.amount += amt; else f.status.barrier = { turns: 99, stacks: 1, amount: amt, power: 0 };
    emit(B, { t: 'status', side: f.side, id: 'barrier', on: true, turns: 99, amount: f.status.barrier.amount });
  }
  function heal(B, f, n, src) {
    if (f.status.poison) n = Math.floor(n * 0.5);            // veneno (Peçonha): toda cura cai pela metade
    if (f.status.fixmark && f.status.fixmark.tag === 'veneno') n = Math.floor(n * 0.5);    // veneno fixo (arma de osso): a luta inteira
    if (f.d.m.healMul) n = Math.round(n * (1 + f.d.m.healMul));
    n = Math.min(n, f.d.hpMax - f.hp); if (n <= 0 || f.hp <= 0) return 0; f.hp += n;
    emit(B, { t: 'heal', side: f.side, amount: n, src, hp: f.hp });
    for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onHeal && !B.over) def.onHeal({ B, f, t: other(B, f), n, src, rt: r.rt }); }
    // o oponente reage à cura de quem está na frente dele (o Rei da Cova: Luz da Vida, src/game/king.js)
    const o = other(B, f); if (o && o.d) for (const r of o.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onFoeHeal && !B.over) def.onFoeHeal({ B, f: o, t: f, n, src, rt: r.rt }); }
    return n;
  }

  // ---------- Chama (Vigília, src/game/lineage.js) e a marca da aurora ----------
  function addFlame(B, f, n) {
    if (!f.flameMax) return; const v = clamp(f.flame + n, 0, f.flameMax); if (v === f.flame) return;
    const d = v - f.flame; f.flame = v; emit(B, { t: 'flame', side: f.side, value: v, max: f.flameMax, d });
  }
  const litBy = (t, a) => !!(t && t.status.lit && t.status.lit.src === a.side);      // Alumiado por quem bate: não se esconde dele

  // ---------- recurso do estilo (Combo, Fluxo, Postura, Tensão) ----------
  function resEvent(B, f, ev, x = {}) {
    const S = f.style && D.styles[f.style]; if (!S) return; const R = S.res, P = f.d.pass; let changed = false;
    if (R.gain.includes(ev)) {
      let n = 1;
      if (ev === 'hit' && x.crit && P.comboCrit) n += P.comboCrit;
      if (ev === 'hit' && x.skill && x.skill.comboBonus) n += x.skill.comboBonus;
      if (ev === 'hold' && P.holdBonus) n += P.holdBonus;
      if (ev === 'dodged' && f.flags.retreated && P.flowOnRetreatDodge) n += P.flowOnRetreatDodge;
      const before = f.res; f.res = Math.min(R.max, f.res + n); changed = f.res !== before;
    }
    if (R.reset.includes(ev) && f.res > 0) {
      if (ev === 'miss' && P.forgiveFirstMiss && !f.flags.forgave) { f.flags.forgave = true; emit(B, { t: 'text', side: f.side, text: 'Inabalável!', icon: 'star' }); }
      else { f.res = (ev === 'hurt' && P.flowHalf) ? Math.floor(f.res / 2) : 0; changed = true; }
    }
    if (changed) emit(B, { t: 'res', side: f.side, id: R.id, value: f.res, max: R.max });
  }

  // ---------- movimento e armadilhas ----------
  function moveBy(B, f, steps, kind) {
    // steps > 0: aproximar; < 0: afastar. Para ao encostar no oponente, na parede ou numa armadilha inimiga.
    const pin = pinOf(f); if (pin) { emit(B, { t: 'text', side: f.side, text: pin.name, icon: pin.icon }); return 0; }
    const o = other(B, f), dir = steps > 0 ? dirTo(B, f) : -dirTo(B, f), n = Math.abs(steps), from = f.pos; let triggered = null, over = null;
    for (let i = 0; i < n; i++) {
      const nx = f.pos + dir; if (nx < 0 || nx > LANE - 1 || nx === o.pos) break;
      f.pos = nx; if (B.blades && Game.bladesStep) (over || (over = [])).push(nx);
      // quem voa não pisa em armadilha; quem anda pelo Juramento passa por cima sem disparar
      const ti = has(f, 'voo') || f.d.m.freeStep ? -1 : B.traps.findIndex(t => t.cell === nx && t.owner !== f.side);
      if (ti >= 0) { triggered = B.traps.splice(ti, 1)[0]; break; }
    }
    if (f.pos !== from) { emit(B, { t: 'move', side: f.side, from, to: f.pos, kind }); f.flags.moves = (f.flags.moves || 0) + 1; if (steps < 0) f.flags.backs = (f.flags.backs || 0) + 1; }   // backs: o voto "Sem recuar" (src/game/sublineages.js)
    if (over) for (const c of over) Game.bladesStep(B, f, c);          // depois do 'move': a arma sai do chão quando você chega nela
    if (triggered) triggerTrap(B, f, triggered);
    return Math.abs(f.pos - from);
  }
  function triggerTrap(B, f, trap) {
    const owner = trap.owner === 'p' ? B.p : B.e, sk = D.skills[trap.skill];
    emit(B, { t: 'trap_trigger', side: f.side, cell: trap.cell });
    const K = Game.armorK(owner.level); let dmg = owner.d.atk * sk.mult * 0.9 * K / (K + Math.max(0, f.d.def * f.defMul * 0.6)); dmg = Math.max(1, Math.round(dmg * B.rng.float(0.92, 1.08)));
    dealDamage(B, owner, f, dmg, { skill: sk, trap: true });
    if (!B.over) for (const s of sk.status) addStatus(B, f, s.id, s.turns, { power: s.power, src: owner });
  }

  // ---------- dano ----------
  // Teto de golpe: nenhum golpe tira mais que HIT_CAP da vida máxima de uma vez (sangramento e queimadura, que já são pequenos, ficam
  // de fora). Nos golpes de arma e magia o teto entra antes da guarda (resolveHit); aqui fica a rede para armadilhas, bombas e regras. Medido antes do teto: o pesado do Eldrin chegava a 169% da vida do herói e o do Ragnar a 117% — morte de um golpe só,
  // sem aviso que valesse. Com o teto, errar a leitura de um golpe avisado custa caro, mas nunca a luta inteira de uma vez.
  const HIT_CAP = 0.4; Game.HIT_CAP = HIT_CAP;
  function dealDamage(B, a, d, dmg, o = {}) {
    if (!o.dot && dmg > d.d.hpMax * HIT_CAP) dmg = Math.round(d.d.hpMax * HIT_CAP);
    // Luz da Vida (src/game/king.js): o dano que o oponente tenta causar volta inteiro para quem bateu — no súdito, se foi a mordida dele
    if (dmg > 0 && a && a !== d && a.side !== d.side && a.hp > 0 && !o.reflected && reflectOf(d)) {
      emit(B, { t: 'ench', id: 'luz_volta', side: d.side, dst: a.side, n: dmg, minion: !!o.minion });
      if (o.minion && a.minion) hurtMinion(B, d, a, dmg, {}); else dealDamage(B, d, a, dmg, { dot: true, kind: 'luz', reflected: true });
      return null;
    }
    let absorbed = 0; const bar = d.status.barrier;
    if (bar && dmg > 0) { absorbed = Math.min(bar.amount, dmg); bar.amount -= absorbed; dmg -= absorbed; if (bar.amount <= 0) removeStatus(B, d, 'barrier'); else emit(B, { t: 'status', side: d.side, id: 'barrier', on: true, turns: 99, amount: bar.amount }); }
    // regras de quem apanha que mexem no golpe antes da vida (Runa da Mente de Pedra paga com mana; Runa do Fardo adia parte do pesado).
    // Só golpes: sangramento, queimadura e a própria parcela do Fardo (dot) passam direto.
    if (dmg > 0 && !o.dot) for (const r of d.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onTakeHit) { const v = def.onTakeHit({ B, f: d, a, dmg, o, rt: r.rt }); if (typeof v === 'number') dmg = Math.max(0, Math.round(v)); } }
    if (dmg > 0) d.flags.touched = true;              // Runa do Orvalho: perdeu vida desde o último turno
    let saved = 0;
    if (dmg >= d.hp && d.hp > 0) for (const r of d.d.rules) { const def = Game.ITEM_RULES[r.id]; const v = def && def.onLethal && def.onLethal({ B, f: d, a, rt: r.rt }); if (v) { dmg = d.hp - 1; saved = +v || 1; break; } }
    const before = d.hp; d.hp = Math.max(0, d.hp - dmg);
    const ev = emit(B, { t: 'hit', src: a.side, dst: d.side, dmg: dmg + absorbed, real: dmg, absorbed, crit: !!o.crit, guarded: !!o.guarded, skill: o.skill ? o.skill.id : 'strike', hp: d.hp, hpBefore: before, kind: o.kind || null, dot: !!o.dot, trap: !!o.trap, i: o.i || 0 });
    if (d.side === 'p') { B.stats.minHp = Math.min(B.stats.minHp, d.hp / d.d.hpMax); if (dmg > 0) B.stats.damageTaken += dmg; }
    else if (dmg > 0) B.stats.damageDealt += dmg;
    if (d.hp <= 0) {
      // Devorar (Morto-Vivo): quem mata com ele come — a cura vem antes do fim da luta (a vida que sobra segue para a próxima) e
      // não passa pelo corte de cura do morto nem pelo veneno: é carne, não remédio
      const kh = o.skill && o.skill.killHeal; if (kh && a.hp > 0) { const n = Math.min(a.d.hpMax - a.hp, Math.round(a.d.hpMax * kh)); if (n > 0) { a.hp += n; emit(B, { t: 'heal', side: a.side, amount: n, src: o.skill.id, hp: a.hp }); } }
      endFight(B, d.side === 'p' ? 'lose' : 'win'); return ev;
    }
    if (saved) { emit(B, { t: 'ench', id: 'martir', side: d.side }); if (saved > 1) heal(B, d, saved, 'martir'); }
    checkPhases(B); lowHp(B, d);
    return ev;
  }
  function lowHp(B, f) {
    if (f.hp / f.d.hpMax < 0.25) for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onLowHp) def.onLowHp({ B, f, rt: r.rt }); }
    if (f.side === 'p' && f.hp / f.d.hpMax < 0.3 && !f.flags.heartbeat) { f.flags.heartbeat = true; emit(B, { t: 'lowhp', side: 'p' }); }
  }
  function endFight(B, result) {
    if (B.over) return; B.over = true; B.result = result; B.waiting = false;
    emit(B, { t: 'end', result, loser: result === 'win' ? 'e' : 'p' });
  }

  const isClose = (B, a, sk) => (sk.range === 'weapon' || sk.id === 'strike') && dist(B) < weaponRange(a)[0];
  function accOf(B, a, sk) { return a.d.acc + (sk.accBonus || 0) - (B.assist && a.side === 'e' ? 6 : 0) - (isClose(B, a, sk) ? 10 : 0) - (has(a, 'blind') ? 35 : 0); }
  function dodgeOf(B, d) {
    let v = d.d.dodge; const P = d.d.pass;
    if (d.style === 'danca') v += d.res * (4 + (P.flowDodge || 0) * 100);
    if (d.flags.wary) v += d.flags.wary;               // decorou este golpe (src/game/mind.js): quem repete demais erra mais
    if (has(d, 'slow')) v -= 12; if (d.flags.held) v += 6; if (has(d, 'stun') || has(d, 'rendido')) v = -100;
    return v;
  }

  /** Um golpe (uma flecha, um soco). Retorna { hit, dmg }. */
  function resolveHit(B, a, d, sk, o = {}) {
    const A = a.d, P = A.pass; o.i = o.i || 0;
    // Na Brecha (manoplas): quem carrega um golpe pesado, ou ficou Exposto depois de soltá-lo, abriu a guarda: o golpe comum da arma
    // não erra e bate mais forte. Substituiu o Quebra-Guarda (menos guarda contra quem guarda): a IA quase nunca guarda contra golpe
    // comum (medido: 0 golpes em guarda em 160 lutas do herói, fora o Thorin) e, contra o herói, furava justo a guarda do golpe
    // avisado. Só "carregando" também não bastava: o pesado do rival tira mais de 35% da vida, ninguém troca golpe com ele. O
    // Exposto é a janela de castigo que todo pesado já abre: recua do aviso, o golpe passa no vazio, o soco entra certo.
    const breach = A.m.breach && (d.charging || has(d, 'exposed')) && !o.heavy && (sk.id === 'strike' || sk.range === 'weapon') && !o.free && !o.trap;
    const forced = breach || o.noMiss || sk.sure || (a.flags.sure && !o.trap) ||      // sure: a Quarta Flecha e as luvas dela (src/game/coliseum.js)
      sk.special === 'quake' || (sk.special === 'void_rush' && a.res >= 5) || (sk.special === 'patience_shot' && a.res >= 4) || o.free;
    let hit;
    if (forced) hit = true;
    else if (has(d, 'evade') && !litBy(d, a)) hit = false;
    else if (has(d, 'veil') && !litBy(d, a) && B.rng.chance(0.5)) hit = false;      // Véu (Sombras): de perto, metade dos golpes acerta só a sombra
    else hit = B.rng.float(0, 100) < clamp(accOf(B, a, sk) - dodgeOf(B, d), 25, 99);
    if (!hit) {
      emit(B, { t: 'miss', src: a.side, dst: d.side, skill: sk.id, evaded: has(d, 'evade'), i: o.i });
      resEvent(B, a, 'miss'); resEvent(B, d, 'dodged');
      if (a.side === 'p') B.stats.misses++; else B.stats.dodges++;
      if (!o.noReact) for (const r of d.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onDodge) def.onDodge({ B, f: d, a, rt: r.rt, heavy: !!o.heavy, skill: sk }); }
      if (d.flags.retreated && d.d.pass.flowOnRetreatDodge) d.flags.retreated = false;
      return { hit: false, dmg: 0 };
    }
    // Imagem Espelhada: o golpe que acertaria pode acertar uma imagem, que se desfaz — com 2 imagens a chance é 2/3, com 1 é 1/2
    // (o atacante não sabe qual é a verdadeira). Armadilhas e sangramentos não passam por aqui.
    if (has(d, 'mirror') && !o.trap && !litBy(d, a) && B.rng.chance(d.status.mirror.stacks / (d.status.mirror.stacks + 1))) {
      const m = d.status.mirror; m.stacks--;
      if (m.stacks <= 0) removeStatus(B, d, 'mirror'); else emit(B, { t: 'status', side: d.side, id: 'mirror', on: true, turns: m.turns, stacks: m.stacks });
      emit(B, { t: 'ench', id: 'espelho', side: d.side, src: a.side, left: Math.max(0, m.stacks) });
      if (a.side === 'p') B.stats.misses++; else B.stats.dodges++;
      return { hit: false, dmg: 0, image: true };
    }
    // ---- dano ----
    const magic = sk.stat === 'int' || sk.kind === 'cast';
    let dmg = (magic ? A.spellBase * (1 + A.m.magicMul) : (o.atk || A.atk)) * sk.mult * (o.mulMul || 1) * (isClose(B, a, sk) ? 0.7 : 1);
    if (o.flat) dmg += o.flat;
    let bon = 1;
    if (has(a, 'fury')) bon += 0.25;
    if (a.style === 'colosso') bon += a.res * (0.04 + (P.comboDmg || 0));
    if (a.style === 'predador' && dist(B) >= 3) bon += a.res * (0.03 + (P.tensionDmg || 0));
    if (a.origin === 'orc' && a.hp / A.hpMax < 0.5) bon += 0.10;
    if (has(d, 'marked')) bon += 0.15; if (litBy(d, a)) bon += 0.15; if (has(d, 'exposed')) bon += 0.25;
    if (has(a, 'fear')) bon -= 0.2;
    if (has(a, 'sapped')) bon -= 0.15;
    if (has(a, 'tired')) bon -= a.status.tired.stacks * (a.status.tired.power || 0.06);      // Runa do Cerco: o braço cansou na guarda
    // peças novas que carregam o próximo golpe da arma: Impulso (avançou antes), Juramento (feitiços antes). Gastam-se no golpe.
    const weaponHit = (sk.id === 'strike' || sk.range === 'weapon') && !o.free && !o.trap;
    if (weaponHit && a.flags.momentumNow) { bon += A.m.charge; a.flags.momentumNow = false; emit(B, { t: 'ench', id: 'impulso', side: a.side }); }
    if (weaponHit && a.flags.oath) { bon += A.m.oath * a.flags.oath; a.flags.oath = 0; emit(B, { t: 'ench', id: 'juramento', side: a.side, n: 0 }); }
    if (o.heavy && d.d.m.heavyTakenMul) bon += d.d.m.heavyTakenMul;                 // Ancorado: pé firme contra o golpe avisado
    // Revide (src/game/mind.js): quem guardou na hora certa devolve no próximo golpe (uma vez)
    if (has(a, 'revide') && !o.free && !o.trap && !o.minion && !o.i) { bon += a.status.revide.power || 0; removeStatus(B, a, 'revide'); emit(B, { t: 'ench', id: 'revide', side: a.side, dst: d.side }); }
    if (breach) { bon += A.m.breach; emit(B, { t: 'ench', id: 'brecha', side: a.side, dst: d.side }); }
    // Véu (Sombras): o golpe que sai da sombra é uma emboscada (crítico que passa pela guarda) e deixa o alvo Apavorado
    if (has(a, 'veil')) { a.flags.unveil = true; a.flags.sureCrit = true; a.flags.veilStrike = true; }
    dmg *= bon;
    const mc = { B, f: a, t: d, skill: sk, rt: 0, ignoreGuard: false, pierce: 0 };
    // o arremesso é outra peça: a regra e o encantamento da arma que ficou na mão não vão junto (o pilo não sangra porque a espada sangra)
    const notMine = r => (sk.id === 'throw' && (r.ench || r.item === A.W.id)) || !!o.minion;     // a mordida do súdito não carrega a arma do Rei
    for (const r of A.rules) { if (notMine(r)) continue; const def = Game.ITEM_RULES[r.id]; if (def && def.modDamage) { mc.rt = r.rt; dmg *= def.modDamage(mc); } }
    dmg *= B.rng.float(0.9, 1.1);
    const sure = !!a.flags.sureCrit;                    // Emboscada (Sombras): o primeiro golpe que acerta é crítico e passa pela guarda
    const flash = weaponHit && !!a.flags.flash;          // clarão do Lampejo: gasta no primeiro golpe de arma que chega
    if (flash) a.flags.flash = false;
    const guarded = d.guard && !sk.ignoresGuard && !o.trap && !mc.ignoreGuard && !sure && !flash;
    // Aparar (braçadeiras): guardando, de perto, o golpe pode ser desviado inteiro — e quem bateu fica aberto.
    // O sorteio só acontece para quem tem a regra: as lutas de quem não tem continuam idênticas.
    if (guarded && d.d.m.parry && !o.noReact && !o.trap && !magic && dist(B) <= 2 && B.rng.chance(d.d.m.parry)) {
      emit(B, { t: 'ench', id: 'aparo', side: d.side, dst: a.side });
      if (d.side === 'p') B.stats.blocks++;
      resEvent(B, d, 'blocked'); addStatus(B, a, 'exposed', 1, { src: d });
      return { hit: false, dmg: 0, parried: true };
    }
    let primed = 0;
    if (weaponHit && a.flags.primedNow) { primed = A.m.primeCrit; a.flags.primedNow = false; }     // Golpe Preparado: segurou antes
    const critCh = A.crit + (sk.critBonus || 0) + primed + (sk.special === 'patience_shot' && a.res >= 6 ? 100 : 0);
    // regras que garantem o crítico numa condição exata (Runa do Olho Fino: arremesso da distância máxima). Sem sorteio extra:
    // quem não tem a regra vê as lutas idênticas.
    mc.critExtra = 0; let fcrit = false;
    for (const r of A.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.forceCrit) { mc.rt = r.rt; if (def.forceCrit(mc)) fcrit = true; } }
    const crit = sure || fcrit || (!guarded && B.rng.float(0, 100) < critCh);
    if (sure) { a.flags.sureCrit = false; emit(B, { t: 'ench', id: 'emboscada', side: a.side, dst: d.side }); }
    if (crit) { dmg *= 1.6 + A.m.critDmg + (fcrit ? mc.critExtra : 0); dmg *= 1 + d.d.m.critTakenMul; }
    const pierce = clamp(A.m.pierce + (sk.pierce || 0) + mc.pierce, 0, 0.9), defv = Math.max(0, d.d.def * d.defMul * (has(d, 'weaken') ? 0.75 : 1) * (1 - pierce));
    const armK = Game.armorK(a.level); dmg *= armK / (armK + defv);
    // o teto vale para o golpe inteiro ANTES da guarda: guardar contra o golpe gigante ainda corta pela metade (com o teto depois
    // da guarda, guardar contra o pesado do Valerius salvava 39 de vida em 588 e deixava de valer a pena)
    if (dmg * a.dmgMul > d.d.hpMax * HIT_CAP) dmg = d.d.hpMax * HIT_CAP / a.dmgMul;
    let blockedAmt = 0;
    if (guarded) {
      let red = clamp(d.d.guardRed + (B.assist && d.side === 'p' ? 0.1 : 0), 0.3, 0.85);
      if (d.flags.holdGuard) red *= d.flags.holdGuard;                 // Falange: a guarda de quem só segurou é mais fraca
      blockedAmt = dmg * red; dmg *= (1 - red);
    }
    if (d.style === 'muralha') dmg *= (1 - 0.04 * d.res);
    if (B.assist && d.side === 'p') dmg *= 0.8;
    dmg = Math.max(1, Math.round(dmg * a.dmgMul));
    if (guarded) { d.stored = Math.min(d.d.hpMax * 0.6, d.stored + blockedAmt); if (d.mind && Game.mindBlocked && !o.noReact) Game.mindBlocked(B, d); }
    // o Súdito Erguido fica na frente do Rei (src/game/king.js): o golpe de perto bate nele; arremesso, bomba, feitiço e o que vem
    // de 3 casas ou mais (flecha) passam por cima. O súdito não guarda estado nenhum: o resto do golpe (Praga, sangue...) se perde
    if (shielded(B, a, d, sk, o)) {
      hurtMinion(B, a, d, dmg, { crit, skill: sk });
      if (a.side === 'p') { B.stats.hits++; if (crit) B.stats.crits++; }
      resEvent(B, a, 'hit', { crit, skill: sk }); return { hit: true, dmg, crit, minion: true };
    }
    // ---- aplicação ----
    const lit = !!reflectOf(d) && a.side !== d.side;
    dealDamage(B, a, d, dmg, { crit, guarded, skill: sk, i: o.i, kind: o.kind, heavy: !!o.heavy, minion: !!o.minion });
    if (lit) return { hit: true, dmg: 0, reflected: true };          // a Luz devolveu: nada do golpe (Praga, roubo de vida...) chega
    if (B.over && B.result === 'win' && a.side === 'p') { /* golpe final: a interface escolhe o efeito */ }
    if (a.side === 'p') { B.stats.hits++; if (crit) B.stats.crits++; if (dist(B) >= 3) B.stats.ranged++; } else if (crit) B.stats.critsTaken++;
    if (!B.over || d.hp > 0) {
      const ctx = { B, f: a, t: d, dmg, crit, guarded, skill: sk, rt: 0 };
      for (const r of A.rules) { if (notMine(r)) continue; const def = Game.ITEM_RULES[r.id]; if (def && def.onHit && !B.over) { ctx.rt = r.rt; def.onHit(ctx); } }
      // Bater e Sair (botas de areia): depois do golpe que acerta, um passo para trás de graça (uma vez por ação)
      // Bater e Sair só recua se a arma ainda alcança dali: com adaga (alcance 1) o recuo tiraria o lutador do próprio alcance e custaria
      // um turno para voltar (medido: a Dança com essas botas caía de 50% para 20% contra o Vex). A regra nunca pode atrapalhar quem a usa.
      if (!B.over && weaponHit && A.m.hop && !a.flags.hopped && dist(B) + 1 <= A.range[1] && canRetreat(B, a) && !pinOf(a) && B.rng.chance(A.m.hop)) {
        a.flags.hopped = true; emit(B, { t: 'ench', id: 'hop', side: a.side }); moveBy(B, a, -1, 'retreat');
      }
      if (!B.over && sk.drain && dmg > 0) heal(B, a, Math.max(1, Math.round(dmg * sk.drain)), 'drain');     // Mordida e afins: cura parte do dano
      if (!B.over && sk.mpSteal && d.mp > 0) { const n = Math.min(Math.floor(d.mp), sk.mpSteal); d.mp -= n; a.mp = Math.min(a.d.mpMax, a.mp + n); emit(B, { t: 'mana', side: d.side, mp: d.mp }); emit(B, { t: 'mana', side: a.side, mp: a.mp }); }
      if (!B.over && sk.dispel) {                    // Castigo: apaga o que protege o alvo
        const gone = ['barrier', 'fury', 'evade', 'ward', 'mirror'].filter(id => d.status[id]); for (const id of gone) removeStatus(B, d, id);
        if (gone.length) emit(B, { t: 'ench', id: 'dispel', side: a.side, dst: d.side });
      }
      if (!B.over && sk.steal) {                     // Roubar Sombra: a primeira proteção do alvo passa para quem golpeou
        const id = ['fury', 'barrier', 'evade', 'ward', 'regen', 'veil'].find(x => d.status[x]);
        if (id) { const st = d.status[id]; removeStatus(B, d, id); if (id === 'barrier') addBarrier(B, a, st.amount / a.d.hpMax); else addStatus(B, a, id, Math.max(1, st.turns), { power: st.power, src: a }); emit(B, { t: 'ench', id: 'roubo', side: a.side, dst: d.side, what: id }); }
      }
      if (!B.over && sk.pull && d.hp > 0 && dist(B) > 1) {       // Poço de Gravidade: puxa o alvo até colar; pisa nas armadilhas de quem puxou
        emit(B, { t: 'ench', id: sk.pullFx || 'gravidade', side: a.side, dst: d.side });   // pullFx: o Gemido puxa com outro desenho
        if (d.d.m.noPull) emit(B, { t: 'ench', id: 'ancorado', side: d.side }); else moveBy(B, d, dist(B) - 1, 'pull');
      }
      if (a.flags.veilStrike && !B.over && d.hp > 0) { a.flags.veilStrike = false; addStatus(B, d, 'fear', 1, { src: a }); }
      if (!B.over && sk.seed && d.hp > 0) {            // Semente Voraz: o dano é calculado agora e brota no 3º turno do alvo
        // a força da semente é o melhor dos dois (golpe ou magia): a linhagem serve a qualquer estilo, não só a quem tem INT
        const amt = Math.max(1, Math.round(Math.max(A.atk, A.spellBase * (1 + A.m.magicMul)) * sk.seed * Game.armorK(a.level) / (Game.armorK(a.level) + d.d.def * d.defMul * 0.5) * a.dmgMul));
        addStatus(B, d, 'seed', 3, { amount: amt, src: a });
      }
      if (!B.over) for (const s of sk.status) if (B.rng.chance((s.ch || 100) / 100)) addStatus(B, d, s.id, s.turns, { power: s.power, src: a, add: s.add });
      if (!B.over && a.onHitStatus && B.rng.chance((a.onHitStatus.ch || 100) / 100)) addStatus(B, d, a.onHitStatus.id, a.onHitStatus.turns, { src: a, power: a.onHitStatus.power });
      resEvent(B, a, 'hit', { crit, skill: sk }); resEvent(B, d, 'hurt');
      if (guarded) { resEvent(B, d, 'blocked'); if (d.side === 'p') B.stats.blocks++; } else { resEvent(B, d, 'unblockedHit'); if (o.heavy && d.side === 'p') B.stats.heavyTaken++; }
      const hctx = { B, f: d, a, dmg, heavy: !!o.heavy, skill: sk, rt: 0 };
      for (const r of d.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && !B.over) { hctx.rt = r.rt; if (def.onHurt) def.onHurt(hctx); if (guarded && def.onBlock && !o.noReact) def.onBlock(hctx); } }
      if (guarded && !o.noReact && !B.over && d.d.pass.counterBlock && B.rng.chance(d.d.pass.counterBlock) && inRangeOf(B, d, weaponRange(d))) freeStrike(B, d, a, 0.6, 'resposta');
    }
    return { hit: true, dmg, crit, guarded };
  }
  /** Quanto este golpe deve tirar, em média (sem sortear nada nem mexer na luta): é a conta que os inimigos espertos fazem antes de
   *  escolher (src/game/mind.js). Segue resolveHit passo a passo; as regras das peças ficam de fora (várias mudam a luta ao serem
   *  chamadas). o: { dist, guard, atk }. → { hit (0..1), per (um golpe que acerta), total (média da técnica inteira) } */
  function estimate(B, a, d, sk, o = {}) {
    const A = a.d, P = A.pass, dd = o.dist === undefined ? dist(B) : o.dist, weapon = sk.id === 'strike' || sk.range === 'weapon', close = weapon && dd < weaponRange(a)[0];
    let hit;
    if (sk.sure || a.flags.sure || (has(d, 'stun') && dodgeOf(B, d) < 0)) hit = 1;
    else if (has(d, 'evade') && !litBy(d, a)) hit = 0;
    else { hit = clamp(A.acc + (sk.accBonus || 0) - (B.assist && a.side === 'e' ? 6 : 0) - (close ? 10 : 0) - (has(a, 'blind') ? 35 : 0) - dodgeOf(B, d), 25, 99) / 100; if (has(d, 'veil') && !litBy(d, a)) hit *= 0.5; }
    if (has(d, 'mirror') && !litBy(d, a)) hit /= d.status.mirror.stacks + 1;
    const magic = sk.stat === 'int' || sk.kind === 'cast';
    let dmg = (magic ? A.spellBase * (1 + A.m.magicMul) : (o.atk || A.atk)) * sk.mult * (close ? 0.7 : 1), bon = 1;
    if (has(a, 'fury')) bon += 0.25; if (a.style === 'colosso') bon += a.res * (0.04 + (P.comboDmg || 0)); if (a.style === 'predador' && dd >= 3) bon += a.res * (0.03 + (P.tensionDmg || 0));
    if (a.origin === 'orc' && a.hp / A.hpMax < 0.5) bon += 0.10; if (has(d, 'marked')) bon += 0.15; if (litBy(d, a)) bon += 0.15; if (has(d, 'exposed')) bon += 0.25;
    if (has(a, 'fear')) bon -= 0.2; if (has(a, 'sapped')) bon -= 0.15; if (has(a, 'revide')) bon += a.status.revide.power || 0; if (sk.heavy && d.d.m.heavyTakenMul) bon += d.d.m.heavyTakenMul;
    dmg *= bon;
    const guard = (o.guard === undefined ? d.guard : o.guard) && !sk.ignoresGuard && !a.flags.sureCrit && !(a.flags.flash && (sk.id === 'strike' || sk.range === 'weapon'));
    if (a.flags.sureCrit) dmg *= 1.6 + A.m.critDmg; else if (!guard) dmg *= 1 + clamp(A.crit + (sk.critBonus || 0), 0, 100) / 100 * (0.6 + A.m.critDmg);
    const defv = Math.max(0, d.d.def * d.defMul * (has(d, 'weaken') ? 0.75 : 1) * (1 - clamp(A.m.pierce + (sk.pierce || 0), 0, 0.9))), K = Game.armorK(a.level); dmg *= K / (K + defv);
    dmg = Math.min(dmg * a.dmgMul, d.d.hpMax * HIT_CAP); if (guard) dmg *= 1 - clamp(d.d.guardRed, 0.3, 0.85);
    if (d.style === 'muralha') dmg *= 1 - 0.04 * d.res;
    if (has(d, 'barrier') && !o.raw) dmg = Math.max(dmg * 0.35, dmg - d.status.barrier.amount * 0.5);     // a barreira come parte: bater nela ainda vale, mas menos
    return { hit, per: dmg, total: hit * dmg * (sk.hits || 1) };
  }
  /** Contra-golpe/reação: um golpe grátis que nunca erra e não dispara outras reações. */
  function freeStrike(B, f, t, mult, src) {
    if (B.over || t.hp <= 0) return;
    emit(B, { t: 'counter', side: f.side, src });
    resolveHit(B, f, t, { id: 'strike', mult, status: [], kind: 'attack', accBonus: 0 }, { free: true, noReact: true });
  }
  // ---------- Súdito Erguido (o Rei da Cova, src/game/king.js) ----------
  // Um corpo na frente do dono: não tem casa própria nem estados; tem vida, apanha no lugar do dono e morde no fim do turno dele.
  function shielded(B, a, d, sk, o) {
    const m = d.minion; if (!m || m.hp <= 0 || o.trap || o.minion) return false;
    if (sk.id === 'throw' || sk.id === 'bomb' || isSpell(sk) || sk.kind === 'cast') return false;
    return dist(B) <= 2;
  }
  function raiseMinion(B, f, hpFrac) {
    const hpMax = Math.max(1, Math.round(f.d.hpMax / (f.hpMul || 1) * (hpFrac || 1)));
    f.minion = { hp: hpMax, hpMax, n: (f.flags.minions || 0) + 1 }; f.flags.minions = f.minion.n;
    emit(B, { t: 'minion', what: 'rise', side: f.side, hp: hpMax, hpMax, n: f.minion.n });
  }
  function hurtMinion(B, a, d, n, x) {
    const m = d.minion; if (!m) return; m.hp = Math.max(0, m.hp - n);
    emit(B, { t: 'minion', what: 'hit', side: d.side, src: a.side, dmg: n, hp: m.hp, hpMax: m.hpMax, crit: !!(x && x.crit) });
    if (a.side === 'p') B.stats.damageDealt += n;
    if (m.hp <= 0) { d.minion = null; d.flags.minionFell = B.round; emit(B, { t: 'minion', what: 'fall', side: d.side }); }
  }
  function minionBite(B, f) {
    const t = other(B, f), M = f.minionCfg || {};
    if (B.over || t.hp <= 0 || dist(B) > 2) return;
    emit(B, { t: 'minion', what: 'bite', side: f.side, dst: t.side });
    resolveHit(B, f, t, { id: 'sudito', name: 'Súdito', kind: 'attack', mult: M.bite || 0.5, range: [1, 2], hits: 1, status: [{ id: 'plague', ch: 35, turns: 4 }] }, { minion: true, noReact: true });
  }
  function reflect(B, f, a, n) { if (B.over || a.hp <= 0) return; a.hp = Math.max(0, a.hp - n); emit(B, { t: 'thorns', src: f.side, dst: a.side, dmg: n, hp: a.hp }); if (a.hp <= 0) endFight(B, a.side === 'p' ? 'lose' : 'win'); }

  // ---------- fases dos campeões ----------
  function checkPhases(B) {
    const f = B.e; if (!f.phases.length || B.over) return;
    while (B.phaseIdx < f.phases.length && f.hp / f.d.hpMax <= f.phases[B.phaseIdx].at) {
      const ph = f.phases[B.phaseIdx++], ap = ph.apply || {};
      emit(B, { t: 'phase', banner: ph.banner, sub: ph.sub, index: B.phaseIdx });
      if (ap.drop) for (const id of ap.drop) removeStatus(B, f, id);                          // estados que a virada arranca (Seraphiel cai do ar com o halo)
      if (ap.cleanse) for (const id of Object.keys(f.status)) if (cleansable(id)) removeStatus(B, f, id);
      if (ap.self) for (const s of ap.self) addStatus(B, f, s.id, s.turns, { src: f, power: s.power, stacks: s.stacks });
      if (ap.defMul) f.defMul *= ap.defMul; if (ap.aggr) f.aggr += ap.aggr; if (ap.onHitStatus) f.onHitStatus = ap.onHitStatus;
      if (ap.barrier) addBarrier(B, f, ap.barrier); if (ap.doubleTelegraph) f.flags.doubleTelegraph = true;
      if (ap.skillCd !== undefined) for (const k in f.cd) f.cd[k] = ap.skillCd;
      // verbos novos dos chefes das ligas por cidade: a fase muda a REGRA da luta, não só o número
      // troca de arma (a Almirante larga o tridente e saca o sabre): o alcance e o jeito de lutar mudam; a vida que falta continua faltando
      if (ap.weapon !== undefined || ap.offhand !== undefined) {
        if (ap.weapon !== undefined) f.equip.weapon = ap.weapon; if (ap.offhand !== undefined) f.equip.offhand = ap.offhand;
        Game.rederive(f);
        emit(B, { t: 'swap', side: f.side, weapon: f.equip.weapon, offhand: f.equip.offhand });
      }
      if (ap.ai) f.ai = ap.ai;                                                                // muda o jeito de ocupar a pista
      if (ap.skills) for (const id of ap.skills) if (D.skills[id] && !f.skills.includes(id)) f.skills.push(id);   // golpes que só aparecem agora
      if (ap.dropSkills) f.skills = f.skills.filter(id => !ap.dropSkills.includes(id));                              // e os que vão embora (a cabeça caiu com a coroa)
      // um súdito a mais na conta do dono; se não há nenhum de pé, sai agora (senão, quando o da frente cair)
      if (ap.minion) { f.flags.minionBonus = (f.flags.minionBonus || 0) + 1; if (!(f.minion && f.minion.hp > 0)) raiseMinion(B, f, (f.minionCfg && f.minionCfg.hp) || 1); }
      if (ap.heal) { const n = Math.round(f.d.hpMax * ap.heal); f.hp = Math.min(f.d.hpMax, f.hp + n); emit(B, { t: 'heal', side: f.side, amount: n, hp: f.hp }); }
      if (ap.foe) { const o = f.side === 'e' ? B.p : B.e; for (const s of ap.foe) addStatus(B, o, s.id, s.turns, { src: f, power: s.power }); }   // o herói sente a virada
      if (ap.traps) { for (let i = 0; i < ap.traps; i++) { const lo = Math.min(B.p.pos, B.e.pos) + 1, hi = Math.max(B.p.pos, B.e.pos) - 1; if (hi >= lo) { const cell = B.rng.int(lo, hi); if (!B.traps.some(t => t.cell === cell)) { B.traps.push({ cell, owner: 'e', skill: 'set_trap' }); emit(B, { t: 'trap_set', side: 'e', cell }); } } } }
    }
  }

  // ---------- início/fim de turno ----------
  function startTurn(B, f) {
    const wasGuard = f.guard;                          // a guarda vale até aqui: a parcela do Fardo ainda a enxerga
    f.guard = false; f.flags.held = false; f.flags.holdGuard = 0;
    f.mp = Math.min(f.d.mpMax, f.mp + f.d.mpRegen); emit(B, { t: 'turn', side: f.side, round: B.round });
    // dano ao longo do tempo
    // sangramento/queimadura respeitam o ajuste de dano de quem os causou (senão o ajuste fino dos rivais não valeria para DOT)
    const dotMul = (B2, st) => (st.src && B2[st.src] ? B2[st.src].dmgMul : 1);
    const bleed = f.status.bleed, burn = f.status.burn;
    if (bleed) { const n = Math.max(1, Math.round(f.d.hpMax * bleed.power * bleed.stacks * (f.origin === 'anao' ? 0.9 : 1) * dotMul(B, bleed))); dealDamage(B, f === B.p ? B.e : B.p, f, n, { dot: true, kind: 'bleed' }); if (B.over) return 'dead'; }
    if (burn) { const n = Math.max(1, Math.round(f.d.hpMax * burn.power * (f.origin === 'anao' ? 0.9 : 1) * dotMul(B, burn))); dealDamage(B, f === B.p ? B.e : B.p, f, n, { dot: true, kind: 'burn' }); if (B.over) return 'dead'; }
    const poison = f.status.poison;
    if (poison) {             // veneno: pouca vida, mas seca a mana (quem depende de magia sente)
      f.mp = Math.max(0, f.mp - 4); emit(B, { t: 'mana', side: f.side, mp: f.mp });
      const n = Math.max(1, Math.round(f.d.hpMax * (poison.power || 0.035) * dotMul(B, poison))); dealDamage(B, f === B.p ? B.e : B.p, f, n, { dot: true, kind: 'poison' }); if (B.over) return 'dead';
    }
    const plague = f.status.plague;
    if (plague) {             // Praga (mortos da Necrópole, vertente Morto-Vivo): 2% da vida por camada, até 3 — fraca sozinha, cruel acumulada
      const n = Math.max(1, Math.round(f.d.hpMax * (plague.power || 0.02) * plague.stacks * dotMul(B, plague))); dealDamage(B, other(B, f), f, n, { dot: true, kind: 'plague' }); if (B.over) return 'dead';
    }
    const fm = f.status.fixmark;
    if (fm) {                 // Encantamento Fixo (arma de osso, src/game/king.js): cada marca tira um pouco; nunca mais de 50% num turno
      const src = (fm.src && B[fm.src]) || other(B, f), dbl = fm.tag === 'sagrado' && f.d.weak && f.d.weak.includes('sagrado') ? 2 : 1;
      const n = Math.max(1, Math.round(Math.min(f.d.hpMax * 0.5, f.d.hpMax * fm.stacks * (fm.power || 0.02) * dbl * dotMul(B, fm))));
      dealDamage(B, src, f, n, { dot: true, kind: 'fixmark', tag: fm.tag }); if (B.over) return 'dead';
      if (fm.tag === 'profano' && src.hp > 0) heal(B, src, Math.max(1, Math.round(n * 0.5)), 'marca');      // a marca suga para quem a deixou
      if (fm.tag === 'gelo') addStatus(B, f, 'slow', 2, { src });                                           // o frio não sai das juntas
    }
    // estados com tick (D.statuses[id].tick): dano por turno que traz outro estado junto (Horda do Morto-Vivo: morde e passa Praga)
    for (const id of Object.keys(f.status)) {
      const sd = D.statuses[id], st = f.status[id]; if (!sd || !sd.tick || !st) continue;
      const src = (st.src && B[st.src]) || other(B, f), n = Math.max(1, Math.round(f.d.hpMax * sd.tick.dmg * dotMul(B, st)));
      dealDamage(B, src, f, n, { dot: true, kind: id }); if (B.over) return 'dead';
      if (sd.tick.add) addStatus(B, f, sd.tick.add, sd.tick.addTurns || 3, { src });
    }
    const bur = f.status.burden;
    if (bur && bur.amount > 0) {                       // Runa do Fardo: a parte adiada do golpe pesado chega em parcelas iguais
      let n = Math.ceil(bur.amount / Math.max(1, bur.turns)); bur.amount -= n;
      if (wasGuard) { n = Math.ceil(n / 2); emit(B, { t: 'ench', id: 'fardo_guarda', side: f.side, n }); }
      if (bur.amount <= 0) bur.turns = 1;              // a última parcela: o estado sai na contagem logo abaixo
      if (n > 0) { dealDamage(B, other(B, f), f, n, { dot: true, kind: 'fardo' }); if (B.over) return 'dead'; }
    }
    const seed = f.status.seed;
    if (seed && seed.turns <= 1) {                    // a semente brota: dano em quem a carrega, a mesma vida volta para quem plantou
      const src = seed.src && B[seed.src], n = seed.amount; removeStatus(B, f, 'seed');
      emit(B, { t: 'ench', id: 'semente', side: seed.src || other(B, f).side, dst: f.side });
      dealDamage(B, src || other(B, f), f, n, { kind: 'seed' }); if (B.over) return 'dead';
      if (src && src.hp > 0) heal(B, src, n, 'semente');
    }
    const regen = f.status.regen;
    if (regen && f.hp > 0) {
      const n = Math.max(1, Math.round(f.d.hpMax * (regen.power || 0.05))), got = heal(B, f, n, 'rebrota'), over = n - got;
      if (over > 0 && f.d.hpMax - f.hp <= 0) addBarrier(B, f, over / f.d.hpMax);          // vida cheia: o que sobra vira casca
    }
    const anc = f.status.anchor;
    if (anc && anc.turns <= 1 && f.hp > 0) {          // Âncora do Tempo: a vida volta ao ponto marcado ao conjurar (com teto)
      removeStatus(B, f, 'anchor'); const back = Math.max(0, Math.min(anc.amount - f.hp, Math.round(f.d.hpMax * (anc.power || 0.35))));
      emit(B, { t: 'ench', id: 'ancora', side: f.side, n: back });
      if (back > 0) heal(B, f, back, 'ancora');
    }
    for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onTurn) { def.onTurn({ B, f, t: other(B, f), rt: r.rt }); if (B.over) return 'dead'; } }
    if (has(f, 'fear') && canRetreat(B, f) && !pinOf(f)) { emit(B, { t: 'text', side: f.side, text: 'Apavorado!', icon: 'skull' }); moveBy(B, f, -1, 'fear'); }
    for (const k in f.cd) if (f.cd[k] > 0) f.cd[k]--;
    if ((f.flags.stunImmune || 0) > 0) f.flags.stunImmune--;
    const stunned = has(f, 'stun');
    for (const id of Object.keys(f.status)) { const s = f.status[id]; if (id === 'barrier') continue; s.turns--; if (s.turns <= 0) removeStatus(B, f, id); }
    if (stunned) { emit(B, { t: 'stun_skip', side: f.side }); f.flags.stunImmune = 3; f.charging = null; resEvent(B, f, 'stunned'); return 'skip'; }
    if (f.charging) return 'release';
    return 'act';
  }
  function endTurn(B, f) {
    if (f.minion && f.minion.hp > 0 && !B.over) { minionBite(B, f); if (B.over) return; }
    for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onEnd && !B.over) def.onEnd({ B, f, t: other(B, f), rt: r.rt }); }      // fim do turno: MARLENIOLTZ I aponta as armas
    // estados do outro lado que valem "até o fim do próximo turno deste" (Luz da Vida): saem aqui
    { const o = other(B, f); for (const id of Object.keys(o.status)) if (D.statuses[id] && D.statuses[id].untilFoeEnd) removeStatus(B, o, id); }
    B.turnStarted = false; B.turnOf = f.side === 'p' ? 'e' : 'p';
    if (f.side === 'e') {
      B.round++; B.extraUsed = { p: false, e: false };
      const tr = trialOf(B, B.p);
      // Prova da Resistência: aguentou os turnos pedidos de pé — vence. Prova da Caça: o tempo acabou — a prova falha.
      if (tr && tr.survive && B.round > tr.survive) { emit(B, { t: 'trial', what: 'survived', n: tr.survive }); endFight(B, 'win'); return; }
      if (tr && tr.maxRounds && B.round > tr.maxRounds) { emit(B, { t: 'trial', what: 'timeup', n: tr.maxRounds }); endFight(B, 'lose'); return; }
      if (tr && tr.foeRamp) { B.e.dmgMul = +(B.e.dmgMul * (1 + tr.foeRamp)).toFixed(4); emit(B, { t: 'trial', what: 'ramp', mul: B.e.dmgMul }); }
      if (B.round > MAX_ROUNDS) endFight(B, 'draw');
    }
  }
  // "Age de novo!" (Agilidade) só depois de golpe, arremesso, movimento, guarda ou segurar: poção, item e habilidade sempre
  // encerram o turno, para os dois lados. Antes qualquer ação podia ganhar a segunda, e beber e bater no mesmo turno acontecia.
  // A troca de arma (#116) também: "gasta um turno para trocar" — com o "Age de novo!", trocar e atirar na mesma vez a tornaria grátis
  const ENDS_TURN = { item: 1, skill: 1, swap: 1, spare: 1 };
  function afterAction(B, f, noExtra, type) {
    if (B.over) return;
    // Garrafa do Contrabandista (relíquia): o primeiro item da luta não gasta o turno — bebe e age de novo, como o "Age de novo!"
    if (type === 'item' && f.d.m.quickSip && !f.flags.quickSip && !has(f, 'stun')) { f.flags.quickSip = true; emit(B, { t: 'ench', id: 'gole', side: f.side }); return; }
    const o = other(B, f);
    if (!noExtra && !B.extraUsed[f.side]) {
      const ch = clamp((f.d.at.agi - o.d.at.agi) * 1.2 + f.d.m.extraAct, 0, 30);
      if (ch > 0 && B.rng.float(0, 100) < ch && !has(f, 'stun')) { B.extraUsed[f.side] = true; emit(B, { t: 'initiative', side: f.side }); return; }
    }
    endTurn(B, f);
  }

  // ---------- ações ----------
  function doStrike(B, f) {
    const W = f.d.W, t = other(B, f), sk = { id: 'strike', mult: W.shot || 1, pierce: W.pierce || 0, status: [], kind: 'attack', hits: 1 };
    const mc = Game.breathCost ? Game.breathCost(f) : 0; if (mc) { f.mp = Math.max(0, f.mp - mc); emit(B, { t: 'mana', side: f.side, mp: f.mp }); }
    // dry: arco/besta sem munição batendo como porrete (a cena troca o tiro por uma pancada com a peça)
    emit(B, { t: 'attack', side: f.side, skill: 'strike', cls: W.cls, dry: !!W.dry });
    resolveHit(B, f, t, sk, {}); unveil(B, f); spendShot(B, f);
  }
  /** Recarregar: enche a aljava das duas armas. Se a da mão estava seca (porrete), a conta da luta volta a ser a de um tiro. */
  function reload(B, f) {
    f.ammo = { w: ammoMax(f.equip && f.equip.weapon), a: ammoMax(f.equip && f.equip.alt) };
    if (f.dry) { f.dry = false; Game.rederive(f); }
    const raw = Game.item(f.equip && f.equip.weapon), max = D.ammoOf(raw);
    if (max) emit(B, { t: 'ammo', side: f.side, left: max, max, cls: raw.cls, full: true });
    emit(B, { t: 'text', side: f.side, text: 'Recarregado!', icon: 'bow' });
  }
  /** Um disparo a menos (arco 10, besta 3 por luta). O último deixa a peça como porrete: a conta da luta é refeita na hora. */
  function spendShot(B, f) {
    const raw = Game.item(f.equip && f.equip.weapon), max = D.ammoOf(raw);
    if (!max || f.dry || f.disarmed || !f.ammo || f.ammo.w == null) return;
    f.ammo.w = Math.max(0, f.ammo.w - 1);
    emit(B, { t: 'ammo', side: f.side, left: f.ammo.w, max, cls: raw.cls });
    if (f.ammo.w > 0) return;
    f.dry = true; Game.rederive(f);
    emit(B, { t: 'text', side: f.side, text: raw.cls === 'xbow' ? 'Sem virotes!' : 'Sem flechas!', icon: raw.cls === 'xbow' ? 'xbow' : 'bow' });
  }
  /** A troca: arma da mão ↔ secundária, com o encantamento e a munição de cada uma. Mão vazia guarda 'bare' nas costas, para dar para
   *  voltar aos punhos. Com a arma arrancada (Chicote), pega do chão a mesma arma. */
  function doSwap(B, f) {
    if (f.disarmed) {
      f.disarmed = false; Game.rederive(f);
      emit(B, { t: 'swap', side: f.side, weapon: f.equip.weapon, offhand: f.equip.offhand, alt: f.equip.alt || null, pickup: true });
      if (Game.torchCheck) Game.torchCheck(B); return;
    }
    const a = f.equip.alt; f.equip.alt = f.equip.weapon || 'bare'; f.equip.weapon = a === 'bare' ? null : a;
    const e = f.enchant || null; f.enchant = f.altEnchant || null; f.altEnchant = e;
    const q = f.ammo || {}; f.ammo = { w: q.a == null ? null : q.a, a: q.w == null ? null : q.w }; f.dry = f.ammo.w === 0;
    Game.rederive(f);
    f.flags.swaps = (f.flags.swaps || 0) + 1; f.flags.swapRound = B.round;
    emit(B, { t: 'swap', side: f.side, weapon: f.equip.weapon, offhand: f.equip.offhand, alt: f.equip.alt, ammo: f.ammo.w, max: D.ammoOf(Game.item(f.equip.weapon)) });
    if (Game.torchCheck) Game.torchCheck(B);
  }
  function unveil(B, f) { if (f.flags.unveil) { f.flags.unveil = false; f.flags.veilStrike = false; removeStatus(B, f, 'veil'); } }
  function doThrow(B, f) {
    const T = f.d.thr, t = other(B, f); f.throws--;
    // pistola (src/game/regiontools.js): o tiro sai (ou falha) e só volta com uma noite na taverna; na chuva, a pólvora molha
    const misfire = !!(T.wet && B.rain); if (T.wet) f.flags.fired = true;
    emit(B, { t: 'attack', side: f.side, skill: 'throw', cls: 'throw', proj: T.kind, left: f.throws, misfire });
    if (misfire) { emit(B, { t: 'text', side: f.side, text: 'Pólvora molhada!', icon: 'rain' }); unveil(B, f); return; }
    const sk = { id: 'throw', name: T.name, kind: 'attack', mult: 1, range: T.range, accBonus: T.acc, pierce: T.pierce, status: T.status, hits: 1 };
    resolveHit(B, f, t, sk, { atk: T.atk }); unveil(B, f);
  }
  /** Paga a mana do feitiço: normal, de graça (Eco) ou com vida (Anel de Sangue). */
  function payMana(B, f, sk) {
    if (f.mp >= sk.cost.mp && !(f.d.m.firstSpellFree && !f.flags.ecoUsed && isSpell(sk))) { f.mp -= sk.cost.mp; return; }
    const how = spellCover(f, sk);
    if (how === 'eco') { f.flags.ecoUsed = true; emit(B, { t: 'ench', id: 'eco', side: f.side }); return; }
    if (how === 'sangue') {
      const n = Math.ceil((sk.cost.mp - f.mp) * f.d.m.bloodMana); f.mp = 0; f.hp = Math.max(1, f.hp - n);
      emit(B, { t: 'selfcost', side: f.side, n, hp: f.hp, skill: sk.id }); emit(B, { t: 'mana', side: f.side, mp: 0 }); return;
    }
    f.mp -= sk.cost.mp;
  }
  function releaseCharge(B, f) {
    const ch = f.charging; f.charging = null; if (!ch) return; const sk = D.skills[ch.skill];
    emit(B, { t: 'release', side: f.side, skill: sk.id });
    f.cd[sk.id] = sk.cd; castSkill(B, f, sk, { released: true }); if (usesShot(sk)) spendShot(B, f);
    { const t = other(B, f); if (!B.over) for (const r of t.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onFoeSkill && !B.over) def.onFoeSkill({ B, f: t, a: f, sk, rt: r.rt }); } }   // o golpe avisado também volta no Espelho
    // segundo golpe telegrafado em seguida (fases de campeões)
    if (!B.over && f.flags.doubleTelegraph && !ch.second) { const nxt = ch.skill; f.charging = { skill: nxt, second: true }; emit(B, { t: 'telegraph', side: f.side, skill: nxt, tell: D.skills[nxt].tell, second: true }); }
  }
  // técnica que sai pela arma (alcance da arma, golpe ou disparo) gasta um disparo do arco/besta, como o golpe comum
  const usesShot = sk => !!sk && sk.range === 'weapon' && sk.kind !== 'buff' && sk.kind !== 'heal' && sk.kind !== 'move' && sk.kind !== 'trap';
  function castSkill(B, f, sk, o = {}) {
    const t = other(B, f), d0 = dist(B);
    // Imitar (vertente Máscara, src/game/sublineages.js): vira a última habilidade que o oponente usou nesta luta
    if (sk.special === 'mimic') {
      const m = t.flags.lastSkill && D.skills[t.flags.lastSkill];
      if (!m) { emit(B, { t: 'text', side: f.side, text: 'Nada a imitar', icon: 'mask' }); return; }
      emit(B, { t: 'ench', id: 'sl_mimic', side: f.side, skill: m.id }); sk = m; f.flags.mimicRound = B.round;
    } else if (sk.id !== 'strike' && sk.kind !== 'heal') { f.flags.lastSkill = sk.id; f.flags.lastSkillRound = B.round; if (Game.subOnFoeSkill) Game.subOnFoeSkill(B, t); }
    if (sk.id !== 'strike') f.flags.casts = (f.flags.casts || 0) + 1;      // o voto "Sem técnica" quebra com qualquer habilidade
    // Chama: paga antes de sair (a Lança queima a que houver e cresce com ela)
    let burnt = 0; if (sk.flame && f.flameMax) { burnt = sk.flameAll ? f.flame : Math.min(sk.flame, f.flame); addFlame(B, f, -burnt); }
    if (burnt > 0) for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onFlameSpend) def.onFlameSpend({ B, f, n: burnt, rt: r.rt }); }    // Rosário de Cera (src/game/order.js)
    if (sk.kind === 'candle') {
      emit(B, { t: 'cast', side: f.side, skill: sk.id });
      B.candles = B.candles.filter(k => k.owner !== f.side); B.candles.push({ owner: f.side, cell: f.pos, turns: 4 }); emit(B, { t: 'candle', what: 'lit', side: f.side, cell: f.pos }); return;
    }
    if (sk.kind === 'heal') { const n = Math.round(f.d.hpMax * sk.heal * (1 + f.d.m.magicMul) + f.d.at.int * 0.8); emit(B, { t: 'cast', side: f.side, skill: sk.id }); heal(B, f, n, sk.id); return; }
    if (sk.snuff) { emit(B, { t: 'cast', side: f.side, skill: sk.id }); Game.vigilSnuff(B, f); return; }      // Sopro Frio contra a chama do rito
    if (sk.kind === 'buff' && sk.cleanse) for (const id of Object.keys(f.status)) if (cleansable(id)) removeStatus(B, f, id);
    if (sk.kind === 'buff' && sk.mpGain) { f.mp = Math.min(f.d.mpMax, f.mp + sk.mpGain); emit(B, { t: 'mana', side: f.side, mp: f.mp }); }
    if (sk.blink) {                                   // Lampejo: de longe aparece colado no oponente; de perto, na ponta da pista (teleporte: não pisa em armadilha)
      const far = dist(B) >= 3, from = f.pos, to = far ? t.pos - dirTo(B, f) : (f.side === 'p' ? 0 : LANE - 1);
      emit(B, { t: 'cast', side: f.side, skill: sk.id });
      if (to !== from) { f.pos = to; emit(B, { t: 'move', side: f.side, from, to, kind: 'blink' }); f.flags.moves = (f.flags.moves || 0) + 1; }
      // gasta o turno como qualquer habilidade (antes era ação livre e dava para teleportar e bater no mesmo turno); em troca, quem
      // aparece fica com Evasão até o próximo turno dele: o oponente não castiga o pouso
      addStatus(B, f, 'evade', 1, { src: f }); f.flags.retreated = !far; f.flags.flash = true; return;
    }
    if (sk.escape || sk.leap) {                       // Fuga e Salto: teleporte puro (não pisa em armadilha no caminho)
      const from = f.pos, to = sk.leap ? t.pos - dirTo(B, f) : ownEnd(f);
      emit(B, { t: 'cast', side: f.side, skill: sk.id });
      if (to !== from) { f.pos = to; emit(B, { t: 'move', side: f.side, from, to, kind: 'blink', skill: sk.id }); f.flags.moves = (f.flags.moves || 0) + 1; }
      f.flags.retreated = !!sk.escape;
      if (sk.escape && dist(B) < FUGA_GAP && !t.d.m.noPull) { const back = t.pos; t.pos = f.pos + (f.side === 'p' ? FUGA_GAP : -FUGA_GAP); emit(B, { t: 'move', side: t.side, from: back, to: t.pos, kind: 'blink', skill: sk.id }); }
      return;
    }
    if (sk.reload) { emit(B, { t: 'cast', side: f.side, skill: sk.id }); reload(B, f); return; }
    if (sk.kind === 'buff' || (sk.kind === 'move' && !sk.move)) {
      emit(B, { t: 'cast', side: f.side, skill: sk.id }); if (sk.barrier) addBarrier(B, f, sk.barrier * (1 + f.d.m.magicMul) + f.d.at.int * 0.002);
      if (sk.anchor) addStatus(B, f, 'anchor', 2, { src: f, amount: f.hp, power: sk.anchor });
      for (const s of sk.self || []) addStatus(B, f, s.id, s.turns, { src: f, power: s.power, stacks: s.stacks });
      if (sk.sureCrit) f.flags.sureCrit = true;          // Fingir de Morto: o próximo golpe que acertar é crítico e passa pela guarda
      return;
    }
    if (sk.kind === 'move') { emit(B, { t: 'cast', side: f.side, skill: sk.id }); for (const s of sk.self || []) addStatus(B, f, s.id, s.turns, { src: f }); moveBy(B, f, sk.move, 'skill'); f.flags.retreated = true; return; }
    if (sk.kind === 'trap') {
      const dir = dirTo(B, f), cell = clamp(f.pos + dir * sk.trap.ahead, 0, LANE - 1);
      if (cell === t.pos) { emit(B, { t: 'text', side: f.side, text: 'Sem espaço', icon: 'info' }); return; }
      B.traps = B.traps.filter(x => x.cell !== cell); B.traps.push({ cell, owner: f.side, skill: sk.id }); emit(B, { t: 'trap_set', side: f.side, cell }); return;
    }
    // ataques e magias
    if (sk.lands && has(f, 'voo')) removeStatus(B, f, 'voo');            // o mergulho: desce para bater, e fica no chão
    emit(B, { t: 'attack', side: f.side, skill: sk.id, cls: f.d.W.cls, heavy: !!sk.heavy, magic: sk.stat === 'int' });
    if (sk.dash && dist(B) > 1) moveBy(B, f, Math.min(sk.dash, dist(B) - 1), 'dash');
    if (B.over || !B[f.side === 'p' ? 'e' : 'p']) return;
    const r = skillRange(f, sk);
    // habilidade "da arma" colada vale como o golpe comum colado (dano e precisão menores, isClose): antes ela era aceita e saía
    // no ar — o arqueiro colado gastava o turno com o Golpe Forte e o Tiro Preciso sem acertar (medido no Predador contra o Titã)
    const outOf = sk.dash ? dist(B) > Math.max(r[1], 1) : sk.range === 'weapon' ? dist(B) > r[1] : !inRangeOf(B, f, r);
    if (outOf) {
      // o alvo saiu do alcance: golpe passa batido; golpes pesados deixam o atacante exposto
      emit(B, { t: 'whiff', side: f.side, skill: sk.id });
      if (sk.heavy) { addStatus(B, f, 'exposed', 2, { src: f }); f.flags.whiffRound = B.round; if (f.side === 'e') B.stats.counters++; }
      return;
    }
    if (sk.heavy && f.side === 'e' && t.guard) B.stats.counters++;      // guardou na hora certa: golpe telegrafado neutralizado
    // pesado aparado pela guarda também conta como "lido" (whiffRound): a IA respira antes de avisar outro. Sem isso o Titã, que só
    // tem pesados, avisava um a cada 2 turnos e o herói passava metade da luta guardando (46 turnos com o Predador hábil)
    if (sk.heavy && t.guard) f.flags.whiffRound = B.round;
    let mulMul = 1, flat = 0; const spent = f.res;
    if (sk.flameAll) mulMul *= (sk.mult + sk.flameAll * burnt) / sk.mult;
    // Amanhecer: o dia nasce na arena antes do golpe — quem vivia da noite e da lua perde o bônus pelo resto da luta
    if (sk.dawn) { B.night = false; B.moon = null; B.dawned = true; B.dawnSide = f.side; emit(B, { t: 'dawn', side: f.side }); if (t.status.veil) removeStatus(B, t, 'veil'); }
    if (sk.special === 'quake') { mulMul = 1 + 0.25 * spent; f.res = 0; emit(B, { t: 'res', side: f.side, id: 'combo', value: 0, max: 10 }); }
    else if (sk.special === 'void_rush') { mulMul = 1 + 0.2 * spent; f.res = 0; emit(B, { t: 'res', side: f.side, id: 'flow', value: 0, max: 8 }); }
    else if (sk.special === 'retained_fury') { flat = f.stored * 0.7; f.stored = 0; f.res = 0; emit(B, { t: 'res', side: f.side, id: 'stance', value: 0, max: 8 }); }
    else if (sk.special === 'patience_shot') { mulMul = 1 + 0.3 * spent; f.res = 0; emit(B, { t: 'res', side: f.side, id: 'tension', value: 0, max: 8 }); }
    if (sk.special && f.side === 'p') B.stats.signature++;
    const eaten = sk.consume ? Object.keys(t.status).filter(cleansable) : null;
    if (eaten) mulMul *= 1 + sk.consume * eaten.length;
    for (let i = 0; i < (sk.hits || 1) && !B.over; i++) {
      const rr = resolveHit(B, f, t, sk, { i, mulMul, flat, heavy: !!sk.heavy });
      if (rr.hit && i === 0 && eaten && eaten.length && !B.over) { emit(B, { t: 'ench', id: 'tempestade', side: f.side, dst: t.side, n: eaten.length }); for (const id of eaten) removeStatus(B, t, id); }
      // guardou o mergulho: quem desceu do ar crava as asas no chão e perde a vez. É a resposta de quem luta de perto a um rival que voa
      if (sk.lands && rr.guarded && !B.over && t.hp > 0) { addStatus(B, f, 'stun', 1, { src: t }); emit(B, { t: 'text', side: f.side, text: 'Cravou no chão!', icon: 'stun' }); }
      if (rr.hit && i === 0 && sk.dawn && !B.over && Game.isDark && Game.isDark(t)) addStatus(B, t, 'stun', 1, { src: f });
      if (rr.hit && i === 0) { flat = 0; if (sk.special === 'quake' && spent >= 5) addStatus(B, t, 'stun', 1, { src: f }); if (sk.special === 'patience_shot' && spent >= 4 && f.d.pass.markOnPatience) addStatus(B, t, 'marked', 3, { src: f }); }
      if (t.hp <= 0) break;
    }
    // o preço que vem depois do golpe, acertando ou não (Braço Solto: o braço foi junto e a arma fica fraca até ele voltar)
    if (!B.over) for (const s of sk.selfAfter || []) addStatus(B, f, s.id, s.turns, { src: f });
    unveil(B, f);
  }

  function perform(B, f, a) {
    if (f.side === 'p' && Game.mindSee) Game.mindSee(B, a);                // o que o jogador faz: é isto que os inimigos mais espertos aprendem
    B.log.push(f.side + ':' + a.type + (a.id && a.type !== a.id ? ':' + a.id : ''));
    const t = other(B, f);
    // o que a ação anterior deixou carregado vale só para ESTA ação (Impulso depois de avançar, Golpe Preparado depois de segurar)
    f.flags.momentumNow = !!f.flags.momentum; f.flags.momentum = false;
    f.flags.primedNow = !!f.flags.primed; f.flags.primed = false;
    f.flags.hopped = false;
    switch (a.type) {
      case 'strike': { const l = strikeLegal(B, f); if (!l.ok) throw new Error('golpe ilegal: ' + l.why); doStrike(B, f); break; }
      case 'throw': { const l = throwLegal(B, f); if (!l.ok) throw new Error('arremesso ilegal: ' + l.why); doThrow(B, f); break; }
      case 'swap': { const l = swapLegal(B, f); if (!l.ok) throw new Error('troca ilegal: ' + l.why); doSwap(B, f); break; }
      case 'skill': {
        const l = skillLegal(B, f, a.id); if (!l.ok) throw new Error('habilidade ilegal: ' + a.id + ' — ' + l.why);
        const sk = D.skills[a.id];
        if (sk.cost.mp) payMana(B, f, sk);
        if (sk.hpCost) { const n = Math.round(f.d.hpMax * sk.hpCost); f.hp = Math.max(1, f.hp - n); emit(B, { t: 'selfcost', side: f.side, n, hp: f.hp, skill: sk.id }); }
        if (sk.heavy && !a.released) { f.charging = { skill: sk.id }; emit(B, { t: 'telegraph', side: f.side, skill: sk.id, tell: sk.tell }); break; }
        f.cd[sk.id] = sk.cd; castSkill(B, f, sk); if (usesShot(sk)) spendShot(B, f);
        // quem recebeu a técnica reage depois dela (Máscara do Espelho, src/game/regiontools.js: devolve a técnica)
        if (!B.over) for (const r of t.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onFoeSkill && !B.over) def.onFoeSkill({ B, f: t, a: f, sk, rt: r.rt }); }
        if (f.d.m.oath && isSpell(sk) && !B.over) { f.flags.oath = Math.min(3, (f.flags.oath || 0) + 1); emit(B, { t: 'ench', id: 'juramento', side: f.side, n: f.flags.oath }); }
        break;
      }
      case 'guard': if (trialOf(B, f) && trialOf(B, f).noGuard) throw new Error('guarda ilegal: prova'); if (numbArm(f)) throw new Error('guarda ilegal: ' + numbArm(f).name); f.guard = true; emit(B, { t: 'guard', side: f.side }); for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onGuard) def.onGuard({ B, f, rt: r.rt }); } break;
      case 'advance': {
        if (!canAdvance(B)) throw new Error('avanço ilegal'); resEvent(B, f, 'advance'); f.flags.retreated = false;
        const moved = moveBy(B, f, Math.max(1, f.d.moveAdv - (has(f, 'slow') ? 1 : 0)), 'advance'); if (f.d.m.charge) f.flags.momentum = true;
        if (moved > 0 && !B.over) for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onAdvance) def.onAdvance({ B, f, rt: r.rt }); }   // Marca da Força
        // regras de quem é alcançado (Runa do Espinheiro: quem avança pisa em espinhos)
        const t2 = other(B, f); if (moved > 0 && !B.over) for (const r of t2.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onFoeAdvance && !B.over) def.onFoeAdvance({ B, f: t2, a: f, rt: r.rt }); }
        break;
      }
      case 'retreat': {
        if (trialOf(B, f) && trialOf(B, f).noRetreat) throw new Error('recuo ilegal');
        if (!canRetreat(B, f)) { if (!shoveLegal(B, f).ok) throw new Error('recuo ilegal'); doShove(B, f); break; }
        moveBy(B, f, -Math.max(1, f.d.moveRet - (has(f, 'slow') ? 1 : 0)), 'retreat'); f.flags.retreated = true; f.flags.retreats = (f.flags.retreats || 0) + 1; resEvent(B, f, 'retreat'); break;   // retreats: Agogê
      }
      case 'hold': {
        f.flags.held = true; f.mp = Math.min(f.d.mpMax, f.mp + f.d.mpMax * 0.06 * (1 + f.d.m.holdMana));     // Anel da Maré: o triplo
        emit(B, { t: 'hold', side: f.side, mare: !!f.d.m.holdMana }); resEvent(B, f, 'hold');
        if (f.d.m.holdGuard && !numbArm(f) && !(trialOf(B, f) && trialOf(B, f).noGuard)) { f.guard = true; f.flags.holdGuard = f.d.m.holdGuard; emit(B, { t: 'ench', id: 'falange', side: f.side }); }   // Falange
        if (f.d.m.primeCrit) f.flags.primed = true;                                                                                         // Golpe Preparado
        break;
      }
      case 'item': if (trialOf(B, f) && trialOf(B, f).noItems) throw new Error('item ilegal: prova'); useItem(B, f, a.id); break;
      case 'spare': {                                   // oferecer a desistência: gasta o turno, aceite ou não
        const l = Game.spareLegal(B, f); if (!l.ok) throw new Error('poupar ilegal: ' + l.why);
        f.cd.spare = Game.VIGIL.SPARE_CD; const ok = B.rng.chance(l.chance); emit(B, { t: 'spare', side: f.side, ok, chance: l.chance }); if (!ok) f.flags.refused = (f.flags.refused || 0) + 1;
        if (ok) { B.spared = true; endFight(B, 'win'); }
        break;
      }
      case 'yield': endFight(B, 'yield'); break;
      default: throw new Error('ação desconhecida: ' + a.type);
    }
    void t;
  }
  // até HEAL_CAP poções de vida por luta, para os dois lados: sem limite, 18 poções davam de 6 a 30 pontos a mais de vitória e a luta
  // virava "quem tem mais poção" (medido na revisão das mecânicas); o rival agora também leva as dele (Game.foeBag)
  const HEAL_CAP = 3; Game.HEAL_CAP = HEAL_CAP;
  function useItem(B, f, id) {
    const it = D.consumables[id]; if (!it || !(f.bag[id] > 0)) throw new Error('item indisponível: ' + id);
    const no = Game.potionWhy && Game.potionWhy(f, it); if (no) throw new Error('item ilegal: ' + no);
    if (it.use.heal && (f.flags.heals || 0) >= Game.HEAL_CAP) throw new Error('item ilegal: limite de poções');
    if (it.use.heal && potionBan(B, f)) throw new Error('item ilegal: ' + potionBan(B, f));
    if (it.use.heal && f.status.feral) throw new Error('item ilegal: forma de fera');      // Uivo (vertente Fera): garra não segura frasco
    const u = it.use; f.bag[id]--; if (u.heal) f.flags.heals = (f.flags.heals || 0) + 1; if (f.bag[id] <= 0) delete f.bag[id]; B.stats.items++;
    f.flags.items = (f.flags.items || 0) + 1;
    for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onItem) def.onItem({ B, f, id, rt: r.rt }); }
    emit(B, { t: 'item', side: f.side, id });
    // limpa antes de curar: uma poção que tira o Veneno não pode ter a própria cura cortada por ele
    if (u.cleanse) for (const s of u.cleanse) removeStatus(B, f, s);
    if (u.purge) for (const s of Object.keys(f.status)) if (cleansable(s)) removeStatus(B, f, s);
    if (u.heal) heal(B, f, Math.round(f.d.hpMax * u.heal), id);
    if (u.mana) { f.mp = Math.min(f.d.mpMax, f.mp + f.d.mpMax * u.mana); emit(B, { t: 'mana', side: f.side, mp: f.mp }); }
    if (u.status) addStatus(B, f, u.status, u.turns || 1, { src: f });
    if (u.barrier) addBarrier(B, f, u.barrier);
    if (u.throw) {
      // arremesso: dano (se tiver, na escala da bomba) e um estado. Frasco sem dano só leva o estado
      const t = other(B, f), T = u.throw; emit(B, { t: 'attack', side: f.side, skill: 'bomb', cls: 'throw', item: id });
      if (T.dmg) { const dmg = Math.round((14 + f.level * 4) * T.dmg * B.rng.float(0.92, 1.08)); dealDamage(B, f, t, dmg, { skill: { id: 'bomb' } }); }
      if (!B.over && T.status) addStatus(B, t, T.status, T.turns || 1, { src: f, power: T.power, stacks: T.stacks });
    }
  }

  // ---------- API ----------
  function create(o) {
    const B = { rng: o.rng || AoB.makeRng(o.seed || 1), p: o.hero, e: o.foe, turnOf: 'p', round: 1, over: false, result: null, traps: [], marks: [], out: null, log: [], assist: !!o.assist, turnStarted: false, waiting: false,
      extraUsed: { p: false, e: false }, phaseIdx: 0, stats: { hits: 0, crits: 0, misses: 0, dodges: 0, blocks: 0, counters: 0, items: 0, signature: 0, ranged: 0, critsTaken: 0, heavyTaken: 0, minHp: 1, damageTaken: 0, damageDealt: 0 },
      foeDef: o.foeDef || null, arena: o.arena || null, night: !!o.night, moon: o.moon || null, rain: !!o.rain, indoor: !!o.indoor };   // rain/indoor: a pistola e o Espelho Solar
    // escada de ligas (src/game/arena.js): cada nível de diferença pesa no dano dos dois lados. Só na escada; o resto do jogo não muda
    const edge = Game.levelEdge ? Game.levelEdge(B.foeDef, B.p.level, B.e.level) : 0;
    if (edge) { B.edge = edge; B.e.dmgMul = +(B.e.dmgMul * (1 + edge)).toFixed(4); B.p.dmgMul = +(B.p.dmgMul * (1 - edge)).toFixed(4); }
    B.dist = () => dist(B); B.inRange = (f, t) => inRangeOf(B, f, weaponRange(f)); B.addStatus = (f, id, turns, x) => addStatus(B, f, id, turns, x);
    B.heal = (f, n, s) => heal(B, f, n, s); B.addBarrier = (f, fr) => addBarrier(B, f, fr); B.freeStrike = (f, t, m, s) => freeStrike(B, f, t, m, s); B.reflect = (f, a, n) => reflect(B, f, a, n);
    // usados pelos encantamentos e pelas linhagens (src/game/enchant.js, src/game/lineage.js)
    B.emit = e => emit(B, e); B.text = (side, text, icon) => emit(B, { t: 'text', side, text, icon }); B.removeStatus = (f, id) => removeStatus(B, f, id);
    B.dealDamage = (a, d, n, x) => { if (!B.over && d.hp > 0) dealDamage(B, a, d, n, x || {}); };
    B.cast = (f, sk) => { if (!B.over) castSkill(B, f, sk); };          // a Máscara do Espelho lança a técnica copiada
    B.push = (f, n) => { if (!B.over && f.hp > 0 && !f.d.m.noPull) moveBy(B, f, -n, 'push'); };                        // empurra n casas para longe do outro
    B.pull = (f, n) => { if (!B.over && f.hp > 0 && !f.d.m.noPull && n > 0) moveBy(B, f, n, 'pull'); };               // puxa n casas para perto do outro (Gancho)
    B.hit = (a, d, sk, o) => (B.over || d.hp <= 0 ? null : resolveHit(B, a, d, sk, o || {}));      // um golpe que não sai da mão: as armas que flutuam (src/game/ltz.js)
    B.raiseMinion = (f, frac) => raiseMinion(B, f, frac);              // o Rei da Cova chama os súditos (src/game/king.js)
    B.endFight = r => endFight(B, r);                                   // a chama apagada encerra o rito (src/game/vigil.js)
    B.candles = []; B.addFlame = (f, n) => addFlame(B, f, n);          // Vigília: velas no chão e a Chama
    // quem começa: maior agilidade (empate: o jogador). A Marca da Caça (src/game/trials.js) faz começar sempre — se os dois têm, volta à agilidade.
    const fp = B.p.d.m.firstMove > 0, fe = B.e.d.m.firstMove > 0;
    B.turnOf = fp && !fe ? 'p' : fe && !fp ? 'e' : B.e.d.at.agi > B.p.d.at.agi + 4 ? 'e' : 'p';
    // quem veio para cima (foeDef.charged: o bando que alcançou o herói, o salteador da estrada) chega colado, no alcance da própria
    // arma, e o primeiro golpe é dele — seja qual for a agilidade, e nem a Marca da Caça muda (ele já chegou batendo)
    if (B.foeDef && B.foeDef.charged) { B.e.pos = clamp(B.p.pos + clamp(weaponRange(B.e)[0], 1, 3), 0, LANE - 1); B.turnOf = 'e'; B.charged = 1; }
    return B;
  }
  function begin(B) {
    B.out = []; emit(B, { t: 'start' });
    if (B.charged) emit(B, { t: 'text', side: 'e', text: 'Investida!', icon: 'sword' });
    for (const f of [B.p, B.e]) {
      f.throws = f.d.thr && !f.thrEmpty ? f.d.thr.uses : 0;  // os arremessos voltam cheios a cada luta (nada de comprar munição); a pistola só se carrega na taverna
      // flechas e virotes também voltam cheios a cada luta (#116): um contador para a arma da mão (w) e um para a secundária (a)
      f.ammo = { w: D.ammoOf(Game.item(f.equip && f.equip.weapon)), a: D.ammoOf(Game.item(f.equip && f.equip.alt)) }; f.dry = false; f.disarmed = false;
      const pass = f.d.pass; if (pass.startBarrier) addBarrier(B, f, pass.startBarrier);
      // o chefe não salta de cara (#117): dá dois turnos para atirar, armar a armadilha ou trocar para a arma de perto
      if (f.side === 'e' && f.basics && f.basics.includes('salto')) f.cd.salto = 3;
      for (const r of f.d.rules) { const def = Game.ITEM_RULES[r.id]; if (def && def.onStart) def.onStart({ B, f, rt: r.rt }); }
    }
    if (Game.torchCheck) Game.torchCheck(B);          // quem já entra com a Tocha na mão apaga a regra da criatura desde o começo
    const o = B.out; B.out = null; return o;
  }
  // ---------- ver o próximo golpe (Olhos da Vigília) ----------
  // A IA decide na vez do jogador e o oponente mantém o plano se ainda puder: é isso que torna a informação útil (dá para sair do
  // alcance, guardar, calar). A conta é feita como se o turno dele já tivesse começado (mana e recargas) e não deixa rastro nele.
  function peekFoe(B) {
    const e = B.e; B.intent = null;
    if (!B.p.flags.foresee || e.hp <= 0) return;
    let a;
    if (e.charging) a = { type: 'skill', id: e.charging.skill, charging: true };
    else if (has(e, 'stun')) a = { type: 'stunned' };
    else {
      const flags = e.flags, mp = e.mp, cd = e.cd;
      e.flags = Object.assign({}, flags); e.cd = Object.assign({}, cd); e.mp = Math.min(e.d.mpMax, mp + e.d.mpRegen);
      for (const k in e.cd) if (e.cd[k] > 0) e.cd[k]--;
      a = Game.AI.choose(B, e); e.flags = flags; e.mp = mp; e.cd = cd; B.intent = a;
    }
    emit(B, { t: 'intent', type: a.type, id: a.id, charging: !!a.charging });
  }
  /** O plano anunciado, se ainda vale; senão ele escolhe de novo (e a tela diz que mudou). */
  function foeChoice(B, f) {
    const plan = B.intent; B.intent = null;
    if (!plan) return Game.AI.choose(B, f);
    if (options(B, f).some(o => o.type === plan.type && o.id === plan.id && o.ok)) {
      Game.AI.mark(B, f, plan);
      return plan;
    }
    const a = Game.AI.choose(B, f); if (a.type !== plan.type || a.id !== plan.id) emit(B, { t: 'text', side: f.side, text: 'Mudou de ideia', icon: 'eye' });
    return a;
  }
  function advance(B) {
    const out = B.out = [];
    let guardN = 0;
    while (!B.over) {
      if (++guardN > 200) throw new Error('laço de combate sem fim');
      const f = B[B.turnOf];
      if (!B.turnStarted) {
        B.turnStarted = true; const r = startTurn(B, f); if (B.over) break;
        if (r === 'skip') { endTurn(B, f); continue; }
        // quem já viu a sua resposta segura o golpe pesado mais um turno (src/game/mind.js) em vez de soltá-lo no vazio ou na guarda
        if (r === 'release' && f.mind && Game.mindHold && Game.mindHold(B, f)) { endTurn(B, f); continue; }
        if (r === 'release') { releaseCharge(B, f); if (B.over) break; afterAction(B, f, true); continue; }
      }
      if (f.side === 'p') { peekFoe(B); B.waiting = true; break; }
      // a investida: a primeira ação de quem veio para cima é o golpe (a IA poderia guardar ou beber antes)
      const a = B.charged === 1 && f.side === 'e' && strikeLegal(B, f).ok ? { type: 'strike', id: 'strike' } : f.side === 'e' ? foeChoice(B, f) : Game.AI.choose(B, f);
      if (f.side === 'e') B.charged = B.charged && 2; perform(B, f, a); if (B.over) break;
      afterAction(B, f, !!ENDS_TURN[a.type], a.type);
    }
    B.out = null; return out;
  }
  function act(B, action) {
    if (B.over) throw new Error('luta encerrada'); if (!B.waiting) throw new Error('não é a vez do jogador');
    B.waiting = false; B.out = [];
    perform(B, B.p, action);
    if (!B.over) afterAction(B, B.p, !!ENDS_TURN[action.type], action.type);
    const o = B.out; B.out = null; return o;
  }
  /** Para bots e testes: joga a ação e deixa o inimigo responder, devolvendo todos os eventos. */
  function step(B, action) { const ev = act(B, action); if (!B.over) ev.push(...advance(B)); return ev; }

  Game.Combat = { create, begin, advance, act, step, options, strikeLegal, skillLegal, throwLegal, swapLegal, isSpell, weaponRange, skillRange, dist, inRangeOf, estimate, moveBy, emit, canRetreat, canAdvance, shoveLegal, checkPhases, MAX_ROUNDS };   // checkPhases: os testes conferem os verbos de fase sem jogar a luta inteira
})(typeof window !== 'undefined' ? window : globalThis);
