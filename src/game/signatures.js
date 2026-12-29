/* A assinatura de cada chefe (#118): uma regra só dele, com um verbo que nenhum outro usa e uma resposta que o jogador aprende.
 * Antes, quatro campeões viravam a luta com a mesma Fúria e os cinco chefes de covil não tinham nada próprio.
 * Cada regra entra como uma "peça" do oponente (Game.ITEM_RULES, pelo mesmo caminho das Provas e do Rei da Cova) e aparece na luta
 * como um selo no painel dele: o nome, o que faz e o que fazer. Quem liga a regra ao chefe é Game.signatureOf, no fim do arquivo. */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, R = Game.ITEM_RULES, LANE = Game.LANE;

  // ---------- os selos (D.statuses) ----------
  // o texto do selo é o que o jogador lê na luta: curto, com a resposta
  const seal = (id, name, icon, desc, o) => { D.statuses[id] = Object.assign({ name, icon, kind: 'good', stack: 1, desc }, o); };
  seal('sg_chifres', 'Chifres', 'advance', 'Golpe dele sem guarda empurra você. Encurralado na parede, você fica Exposto.');
  seal('sg_emboscada', 'Pelas costas', 'eye', 'O próximo golpe dela dói muito mais em quem não estiver de guarda.');
  seal('sg_casca', 'Casca', 'shield', 'Quebre a barreira: ele fica Exposto e para de rebrotar.');
  seal('sg_espelho', 'Espelho', 'mirror', 'Devolve o dano do próximo feitiço, flecha ou arremesso. Golpe de perto passa.');
  seal('sg_brasa', 'Em brasa', 'flame', 'Atacar de perto agora queima você. Bata de longe ou espere esfriar.');
  seal('sg_tempera', 'Têmpera', 'hammer', 'Os golpes dela queimam. O Antídoto tira a queimadura.');
  seal('sg_ferro', 'Mãos de Ferro', 'fist', 'O próximo golpe sem guarda arranca a sua arma. Guarde, ou atordoe-o para zerar o Combo.');
  seal('sg_quebra', 'Quebra-Escudo', 'guard', 'Guardar um golpe dele deixa o seu braço dormente: no turno seguinte não dá para guardar.');
  seal('sg_mare', 'Maré', 'rain', 'Quando a conta acaba, uma onda empurra você 2 casas para longe dela. Na parede, você fica Lento.');
  seal('sg_espinhos', 'Espinheiro', 'leaf', 'Quando a conta acaba, brota um espinheiro na casa à sua frente. O Salto passa por cima.');
  seal('sg_abalo', 'Abalo', 'wave', 'Depois dos Portões ele racha a pista inteira menos a casa colada nele. Quando avisar, cole.');
  seal('sg_ossos', 'Coroa de Ossos', 'skull', 'Enquanto você sangra, ele se cura. Guarde os golpes ou beba o Antídoto.');
  seal('sg_polegar', 'Polegar', 'crown', 'Quando a conta acaba, a multidão julga quem bateu mais desde a última vez. Quem perdeu fica Exposto.');
  seal('sg_barril', 'Barril', 'flame', 'Rola um barril na sua casa. Ele explode no fim do próximo turno dele e pega os dois a até uma casa.');
  seal('sg_selo', 'Selo', 'lock', 'Cada habilidade que você usa demora mais para voltar. Alterne.');
  seal('sg_honra', 'Quem foge apanha', 'sword', 'Recuar andando leva uma machadinha nas costas. A Fuga, que é teleporte, escapa.');
  seal('sg_desaba', 'Desabamento', 'trap', 'O teto racha em cima da sua casa e desaba no fim do próximo turno dele. Saia dela.');
  seal('sg_gancho', 'Gancho', 'swap', 'Pronto: a 3 casas ou mais no começo do turno dele, você é puxado até colar.');
  seal('sg_raizes', 'Raízes Famintas', 'leaf', 'Enquanto você está Enraizado, ele se cura.');
  seal('sg_sede', 'Sede', 'drop', 'Cada poção de vida que você bebe cura 8% da vida dele.');
  seal('sg_dormente', 'Braço dormente', 'guard', 'Não dá para guardar neste turno.', { kind: 'bad', noGuard: true });

  // ---------- os golpes que só existem aqui ----------
  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('sg_reforja', { name: 'Reforja', icon: 'hammer', desc: 'Volta o martelo à forja: depois dela, os golpes queimam.', kind: 'buff', heavy: true, range: [99, 99],
    tell: 'Magna bate o martelo na bigorna outra vez', advice: 'Acerte forte agora (ou atordoe) para interromper', self: [{ id: 'sg_tempera', turns: 4 }] });
  sk('sg_abalo', { name: 'Abalo da Montanha', icon: 'wave', desc: 'O chão racha a pista toda, menos a casa colada nele.', heavy: true, sure: true, range: [2, 12], mult: 1.5,
    tell: 'Thrain ergue o martelo sobre a cabeça: o chão vai rachar', advice: 'Cole nele, ou guarde (↓)' });
  sk('sg_espinho', { name: 'Espinheiro', icon: 'leaf', desc: 'Prende quem pisa.', kind: 'trap', mult: 0.4, status: [{ id: 'root', turns: 2 }] });
  sk('sg_machado', { name: 'Machadinha', icon: 'axe', desc: 'Arremessada nas costas de quem recua.', range: [1, 12], mult: 0.55 });

  // ---------- ajudantes ----------
  // o selo fica a luta inteira (999 turnos); n é o número escrito nele (a conta até a onda, o julgamento...)
  const chip = (c, id, n) => {
    const f = c.f; if (!f.status[id]) f.status[id] = { turns: 999, stacks: 1, amount: 0, power: 0, src: f.side, tag: null };
    c.B.emit({ t: 'status', side: f.side, id, on: true, turns: n == null ? 999 : n, stacks: 1 });
  };
  const unchip = (c, id) => { if (c.f.status[id]) c.B.removeStatus(c.f, id); };
  /** Conta até `every` no fim de cada turno do chefe; mostra quanto falta no selo. true = chegou a vez. */
  const count = (c, key, id, every) => {
    const f = c.f; f.flags[key] = (f.flags[key] || 0) + 1;
    if (f.flags[key] < every) { chip(c, id, every - f.flags[key]); return false; }
    f.flags[key] = 0; chip(c, id, every); return true;
  };
  // marcas no chão (barril, teto rachado): não são armadilhas, não disparam ao passar; estouram na hora delas
  const mark = (B, kind, cell) => { B.marks.push({ kind, cell }); B.emit({ t: 'mark', what: 'set', kind, cell }); };
  function burst(c, m, o) {
    const B = c.B, f = c.f; B.marks.splice(B.marks.indexOf(m), 1); B.emit({ t: 'mark', what: 'boom', kind: m.kind, cell: m.cell });
    for (const x of o.both ? [B.p, f] : [B.p]) {
      if (B.over || x.hp <= 0 || Math.abs(x.pos - m.cell) > o.radius) continue;
      const n = Math.round(x.d.hpMax * o.frac * (x.guard ? 0.5 : 1));      // guardar corta pela metade
      B.dealDamage(f, x, n, { kind: 'mark', trap: true });
      if (o.status && !B.over && x.hp > 0) B.addStatus(x, o.status, 2, { src: f });
    }
  }
  const flying = (B, a, s) => !!s && (s.stat === 'int' || s.kind === 'cast' || s.id === 'throw' || s.id === 'bomb' ||
    ((a.d.W.cls === 'bow' || a.d.W.cls === 'xbow') && !a.d.W.dry && (s.id === 'strike' || s.range === 'weapon') && B.dist() >= 2));
  const rule = (id, name, desc, hooks) => { R[id] = Object.assign({ name, desc: () => desc }, hooks); };

  // ---------- campeões de divisão ----------
  rule('bs_chifres', 'Chifres', 'Cada golpe sem guarda empurra você. Na parede, você fica Exposto. Guarde, e não deixe a parede atrás.', {
    onStart(c) { chip(c, 'sg_chifres'); },
    onHit(c) {
      const B = c.B, t = c.t; if (B.over || c.guarded || t.hp <= 0 || c.skill.id === 'throw' || c.f.flags.gored === B.round) return;
      c.f.flags.gored = B.round;
      if (t.pos === (t.side === 'p' ? 0 : LANE - 1)) { B.addStatus(t, 'exposed', 2, { src: c.f }); B.text(t.side, 'Encurralado!', 'skull'); return; }
      B.push(t, B.phaseIdx ? 2 : 1);
    } });
  rule('bs_emboscada', 'Golpe pelas Costas', 'Quando a sombra dela acaba, o golpe sai pelas costas. O selo avisa um turno antes: guarde.', {
    onEnd(c) {
      const f = c.f;
      if (f.flags.ambush) { f.flags.ambush = false; unchip(c, 'sg_emboscada'); return; }
      if (f.status.evade && f.status.evade.turns <= 1) { f.flags.ambush = true; chip(c, 'sg_emboscada'); c.B.text(f.side, 'Vai sair pelas costas!', 'eye'); }
    },
    modDamage(c) { return c.f.flags.ambush && !c.t.guard ? 1.7 : 1; } });
  rule('bs_casca', 'Casca que Racha', 'Quebre a casca antes que ela se feche: ele fica Exposto e para de rebrotar.', {
    onTurn(c) { if (c.B.phaseIdx && c.f.status.barrier && !c.f.flags.cracked && !c.f.status.sg_casca) chip(c, 'sg_casca'); },
    onHurt(c) {
      const f = c.f, B = c.B; if (!B.phaseIdx || f.flags.cracked || f.status.barrier) return;
      f.flags.cracked = true; unchip(c, 'sg_casca'); B.removeStatus(f, 'regen'); B.addStatus(f, 'exposed', 2, { src: c.a }); B.text(f.side, 'A casca rachou!', 'shield');
    } });
  rule('bs_espelho', 'Espelho', 'O primeiro feitiço, flecha ou arremesso volta em você. O Espelho leva 3 turnos para armar de novo.', {
    onStart(c) { chip(c, 'sg_espelho'); },
    onEnd(c) { const f = c.f; if (!f.status.sg_espelho && --f.flags.mirrorWait <= 0) chip(c, 'sg_espelho'); },
    onTakeHit(c) {
      const f = c.f, B = c.B; if (!f.status.sg_espelho || !c.a || c.a === f || !flying(B, c.a, c.o.skill)) return;
      B.removeStatus(f, 'sg_espelho'); f.flags.mirrorWait = 3; B.text(f.side, 'O Espelho devolve!', 'mirror');
      B.dealDamage(f, c.a, Math.max(1, Math.round(c.dmg * 0.7)), { dot: true, kind: 'espelho' });
      return 0;
    } });
  rule('bs_brasa', 'Bigorna em Brasa', 'O escudo esquenta e esfria em turnos. Atacar de perto enquanto está em brasa queima.', {
    onEnd(c) {
      const f = c.f, B = c.B, k = f.flags.heat = (f.flags.heat || 0) + 1, hot = B.phaseIdx ? k % 2 === 1 : k % 3 === 2;      // 1 turno em 3; na metade, um sim um não
      if (hot && !f.status.sg_brasa) { chip(c, 'sg_brasa'); B.text(f.side, 'O escudo esquenta!', 'flame'); }
      else if (!hot && f.status.sg_brasa) { unchip(c, 'sg_brasa'); B.text(f.side, 'Esfriou.', 'shield'); }
    },
    onHurt(c) { if (c.f.status.sg_brasa && c.B.dist() <= 2 && !flying(c.B, c.a, c.skill)) c.B.addStatus(c.a, 'burn', 2, { power: 0.035, src: c.f }); } });
  rule('bs_reforja', 'Reforja', 'Na metade da vida ela para para reforjar o martelo. Acerte forte nesse turno para interromper.', {
    onEnd(c) {
      const f = c.f, B = c.B; if (!B.phaseIdx || f.charging || f.status.sg_tempera) return;
      f.flags.forge = (f.flags.forge || 0) + 1; if (f.flags.forge < 2) return;
      f.flags.forge = 0; f.charging = { skill: 'sg_reforja', second: true };
      B.emit({ t: 'telegraph', side: f.side, skill: 'sg_reforja', tell: D.skills.sg_reforja.tell });
    },
    onHurt(c) {
      const f = c.f; if (!f.charging || f.charging.skill !== 'sg_reforja' || c.dmg < f.d.hpMax * 0.06) return;
      f.charging = null; f.flags.forge = -1; c.B.emit({ t: 'charge_broken', side: f.side });
    },
    onHit(c) { if (c.f.status.sg_tempera && c.t.hp > 0 && !c.B.over) c.B.addStatus(c.t, 'burn', 3, { power: 0.08, src: c.f }); } });
  rule('bs_ferro', 'Mãos de Ferro', 'Na metade da vida, com o Combo em 3, o golpe dele arranca a sua arma. Guarde, ou atordoe-o para zerar o Combo.', {
    onEnd(c) { if (c.B.phaseIdx && c.f.res >= 3 && !c.B.p.disarmed) chip(c, 'sg_ferro'); else unchip(c, 'sg_ferro'); },
    onHit(c) {
      const f = c.f, B = c.B, t = c.t; if (!B.phaseIdx || B.over || c.guarded || f.res < 3 || t.disarmed || t.hp <= 0) return;
      const W = Game.item(t.equip && t.equip.weapon); if (!W || W.cls === 'fist') return;       // punho e manopla não saem da mão
      t.disarmed = true; Game.rederive(t); B.emit({ t: 'ench', id: 'desarme', side: f.side, foe: t.side, weapon: W.id });
      f.res = 0; B.emit({ t: 'res', side: f.side, id: 'combo', value: 0, max: 10 }); unchip(c, 'sg_ferro');
      if (Game.torchCheck) Game.torchCheck(B);
    } });
  rule('bs_quebra', 'Quebra-Escudo', 'Se você guardar um golpe dele, no turno seguinte o braço não levanta. Guarde só o que importa.', {
    onStart(c) { chip(c, 'sg_quebra'); },
    onHit(c) { if (c.guarded && c.t.hp > 0 && !c.B.over) c.B.addStatus(c.t, 'sg_dormente', 2, { src: c.f }); } });

  // ---------- chefes de cidade e o final ----------
  rule('bs_mare', 'Maré', 'A cada 4 turnos dela, uma onda empurra você 2 casas para trás, em cima das estacas se houver.', {
    onStart(c) { chip(c, 'sg_mare', 4); },
    onEnd(c) {
      const B = c.B, p = B.p;
      if (!count(c, 'tide', 'sg_mare', 4)) { if (c.f.flags.tide === 3) B.text(c.f.side, 'A maré está subindo!', 'rain'); return; }
      B.text(p.side, 'A onda!', 'rain'); B.emit({ t: 'wave' });
      if (p.pos === 0) B.addStatus(p, 'slow', 2, { src: c.f }); else B.push(p, 2);
    } });
  rule('bs_espinheiro', 'Semear Espinhos', 'A cada 3 turnos dela, um espinheiro brota na casa à sua frente. O Salto passa por cima.', {
    onStart(c) { chip(c, 'sg_espinhos', 3); },
    onEnd(c) {
      const B = c.B; if (!count(c, 'sow', 'sg_espinhos', 3)) return;
      const cell = B.p.pos + 1; if (cell >= B.e.pos || B.traps.some(t => t.cell === cell)) return;
      B.traps.push({ cell, owner: 'e', skill: 'sg_espinho' }); B.emit({ t: 'trap_set', side: c.f.side, cell }); B.text(c.f.side, 'Um espinheiro brota!', 'leaf');
    } });
  rule('bs_abalo', 'Abalo', 'Depois dos Portões, ele racha a pista inteira, menos a casa colada nele. Quando ele avisar, cole.', {
    onTurn(c) { if (c.B.phaseIdx && !c.f.status.sg_abalo) chip(c, 'sg_abalo'); },
    onEnd(c) {
      const f = c.f, B = c.B; if (!B.phaseIdx || f.charging) return;
      f.flags.quake = (f.flags.quake || 0) + 1; if (f.flags.quake < (B.phaseIdx >= 2 ? 3 : 4) || B.dist() < 2) return;   // quem está colado já está no lugar certo: ele espera a brecha
      f.flags.quake = 0; f.charging = { skill: 'sg_abalo', second: true };      // second: o Abalo não vem dobrado
      B.emit({ t: 'telegraph', side: f.side, skill: 'sg_abalo', tell: D.skills.sg_abalo.tell });
    } });
  rule('bs_ossos', 'Coroa de Ossos', 'Enquanto você sangra, ele se cura. Golpe guardado não abre ferida; o Antídoto fecha.', {
    onStart(c) { chip(c, 'sg_ossos'); },
    onTurn(c) { const b = c.B.p.status.bleed; if (b) c.B.heal(c.f, Math.round(c.f.d.hpMax * 0.018 * b.stacks), 'ossos'); },
    onHit(c) { if (c.B.phaseIdx && !c.guarded && c.t.hp > 0 && !c.B.over && c.B.rng.chance(0.2)) c.B.addStatus(c.t, 'bleed', 3, { power: 0.05, src: c.f }); } });
  rule('bs_polegar', 'Polegar do Imperador', 'A cada 4 turnos dele, a multidão julga quem bateu mais. Quem perdeu fica Exposto.', {
    onStart(c) { c.f.flags.took = 0; c.f.flags.dealt = 0; chip(c, 'sg_polegar', 4); },
    // cada lado em fração da vida do outro: 100 de dano num rei de 2.000 não valem 100 no herói de 500
    onHurt(c) { c.f.flags.took += c.dmg / c.f.d.hpMax; },
    onHit(c) { c.f.flags.dealt += c.dmg / c.t.d.hpMax; },
    onEnd(c) {
      const f = c.f, B = c.B, p = B.p; if (!count(c, 'thumb', 'sg_polegar', 4)) return;
      const yours = f.flags.took >= f.flags.dealt; f.flags.took = 0; f.flags.dealt = 0;
      if (yours) { B.text(p.side, 'A multidão é sua!', 'crown'); B.addStatus(f, 'exposed', 2, { src: p }); }
      else { B.text(f.side, 'O povo quer o Imperador!', 'crown'); B.addStatus(p, 'exposed', 2, { src: f }); B.addBarrier(f, 0.06); }
    } });

  // ---------- chefes de covil ----------
  rule('bs_barril', 'Barril de Pólvora', 'Rola um barril na sua casa, que explode depois do seu turno e pega os dois a até uma casa.', {
    onStart(c) { chip(c, 'sg_barril'); },
    onEnd(c) {
      const B = c.B, m = B.marks.find(x => x.kind === 'barril'); if (m) { burst(c, m, { radius: 1, frac: 0.16, both: true }); return; }
      c.f.flags.barrel = (c.f.flags.barrel || 0) + 1; if (c.f.flags.barrel < 2) return;
      c.f.flags.barrel = 0; mark(B, 'barril', B.p.pos); B.text(c.f.side, 'Barril!', 'flame');
    } });
  rule('bs_selo', 'Selo da Cripta', 'Cada habilidade que você usa fica selada por mais tempo. Alterne as habilidades e os golpes.', {
    onStart(c) { chip(c, 'sg_selo'); },
    onFoeSkill(c) {
      const s = c.sk, a = c.a; if (!s || s.enemyOnly || a.side !== 'p') return;
      a.cd[s.id] = Math.max(a.cd[s.id] || 0, (s.cd || 0) + 2); c.B.text(a.side, `${s.name}: selada`, 'lock');
    } });
  rule('bs_honra', 'Quem Foge Apanha', 'Recuar andando leva uma machadinha nas costas. A Fuga, que é teleporte, escapa.', {
    onStart(c) { chip(c, 'sg_honra'); },
    onTurn(c) {
      const f = c.f, B = c.B, n = B.p.flags.retreats || 0; if (n <= (f.flags.backs0 || 0)) return;   // só o recuo por vontade: empurrão e medo não contam
      f.flags.backs0 = n; B.text(f.side, 'Quem foge apanha!', 'sword'); B.emit({ t: 'attack', side: f.side, skill: 'throw', cls: 'throw', proj: 'facas' });
      B.hit(f, B.p, D.skills.sg_machado, { free: true, noReact: true });
    } });
  rule('bs_desaba', 'Desabamento', 'O teto racha em cima da sua casa e cai depois do seu turno. Saia da casa marcada.', {
    onStart(c) { chip(c, 'sg_desaba'); },
    onEnd(c) {
      const B = c.B, m = B.marks.find(x => x.kind === 'pedra'); if (m) { burst(c, m, { radius: 0, frac: 0.13, status: 'slow' }); return; }
      c.f.flags.cave = (c.f.flags.cave || 0) + 1; if (c.f.flags.cave < 4) return;
      c.f.flags.cave = 0; mark(B, 'pedra', B.p.pos); B.text(c.f.side, 'O teto racha!', 'trap');
    } });
  rule('bs_gancho', 'Gancho', 'A 3 casas ou mais no começo do turno dele, você é puxado até colar. O gancho leva 3 turnos para voltar.', {
    onStart(c) { chip(c, 'sg_gancho'); },
    onTurn(c) {
      const f = c.f, B = c.B;
      if (f.flags.hook > 0) { if (--f.flags.hook === 0) chip(c, 'sg_gancho'); return; }
      if (B.dist() < 3 || B.p.d.m.noPull || f.status.stun) return;
      f.flags.hook = 3; unchip(c, 'sg_gancho'); B.text(f.side, 'Gancho!', 'swap'); B.emit({ t: 'ench', id: 'gravidade', side: f.side, dst: B.p.side });
      B.pull(B.p, B.dist() - 1);
    } });

  // ---------- floresta e rito ----------
  rule('bs_raizes', 'Raízes Famintas', 'Enquanto você está Enraizado, ele se alimenta e se cura.', {
    onStart(c) { chip(c, 'sg_raizes'); },
    onTurn(c) { if (c.B.p.status.root) c.B.heal(c.f, Math.round(c.f.d.hpMax * 0.05), 'raizes'); } });
  rule('bs_sede', 'Sede do Primeiro', 'Cada poção de vida que você bebe cura 8% da vida dele. Beba só quando precisar, ou cure com magia.', {
    onStart(c) { chip(c, 'sg_sede'); },
    onFoeHeal(c) { if (D.consumables[c.src] && c.f.hp > 0 && c.f.hp < c.f.d.hpMax) { c.B.text(c.f.side, 'Sede!', 'drop'); c.B.heal(c.f, Math.round(c.f.d.hpMax * 0.08), 'sede'); } } });

  // ---------- quem tem o quê ----------
  const BY_ID = { brutus: 'bs_chifres', selene: 'bs_emboscada', thalion: 'bs_casca', mithras: 'bs_espelho', gunnar: 'bs_brasa', magna: 'bs_reforja', ragnar: 'bs_ferro', mokthar: 'bs_quebra',
    thalassa: 'bs_mare', elare: 'bs_espinheiro', thrain: 'bs_abalo', urzog: 'bs_ossos', valerius: 'bs_polegar', rite_sangue: 'bs_sede' };
  const BY_CAVE = { costa: 'bs_barril', campos: 'bs_selo', ermo: 'bs_honra', bosque: 'bs_desaba', serra: 'bs_gancho' };
  // o selo de cada regra: o ícone e o nome que aparecem antes de aceitar a luta (src/ui/mind.js)
  Game.SIG_SEAL = { bs_chifres: 'sg_chifres', bs_emboscada: 'sg_emboscada', bs_casca: 'sg_casca', bs_espelho: 'sg_espelho', bs_brasa: 'sg_brasa', bs_reforja: 'sg_tempera', bs_ferro: 'sg_ferro', bs_quebra: 'sg_quebra',
    bs_mare: 'sg_mare', bs_espinheiro: 'sg_espinhos', bs_abalo: 'sg_abalo', bs_ossos: 'sg_ossos', bs_polegar: 'sg_polegar', bs_barril: 'sg_barril', bs_selo: 'sg_selo', bs_honra: 'sg_honra', bs_desaba: 'sg_desaba', bs_gancho: 'sg_gancho', bs_raizes: 'sg_raizes', bs_sede: 'sg_sede' };
  /** Quem carrega esta assinatura, pelo nome que aparece no guia. */
  Game.sigOwner = function (rule) {
    for (const id in BY_ID) if (BY_ID[id] === rule) return id === 'rite_sangue' ? 'Conde Valdric' : D.rivals[id].name;
    for (const id in BY_CAVE) if (BY_CAVE[id] === rule) return D.caves[id].name;
    return 'Espírito Corrompido';
  };
  /** A regra própria deste oponente, ou null. Os chefes de covil (sala 3) têm nome sorteado: quem manda é o covil. */
  Game.signatureOf = def => !def ? null : BY_ID[def.id] || (def.cave && def.cave.room === 2 ? BY_CAVE[def.cave.id] : null) || (def.heart ? 'bs_raizes' : null);
})(typeof window !== 'undefined' ? window : globalThis);
