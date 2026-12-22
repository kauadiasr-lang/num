/* Culturas humanas — as regras de combate de cada uma (cu_*) e os ajudantes de criação. Puro: roda no Node (tests/verify.js).
 * Os dados (nome, bônus, kit, texto) estão em src/data/world.js (D.cultures). Cada regra entra em Game.derive como as de item,
 * então o combate não tem nenhum "if espartano": só os ganchos de sempre (onTurn, modDamage, onTakeHit, onDodge, forceCrit, onBlock). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game = AoB.Game || {};
  const R = Game.ITEM_RULES;

  // Agogê mostra as pilhas como um estado no herói (a barra de estados já sabe desenhar pilhas): o jogador vê o dano crescer
  D.statuses.agoge = { name: 'Agogê', icon: 'shield', kind: 'good', stack: 6, desc: 'Cada turno sem recuar: +2% de dano (até +12%). Recuar zera.' };

  const SKILLS_THAT_TEACH = id => id && id !== 'strike' && id !== 'throw';

  Object.assign(R, {
    // Espartano: pressão para a frente. Conta no começo do turno se houve recuo desde o último (o medo, que empurra sozinho, não conta:
    // não foi escolha). O primeiro turno só marca o ponto de partida.
    cu_esparta: { name: 'Agogê', desc: () => D.cultures.esparta.passive.desc,
      onTurn(c) {
        const f = c.f, r = f.flags.retreats || 0;
        if (f.flags.agogeR === undefined) { f.flags.agogeR = r; return; }
        if (r !== f.flags.agogeR) { f.flags.agogeR = r; if (f.status.agoge) c.B.removeStatus(f, 'agoge'); return; }
        const n = Math.min(6, ((f.status.agoge && f.status.agoge.stacks) || 0) + 1);
        c.B.addStatus(f, 'agoge', 99, { stacks: n, src: f });
      },
      // recuou e golpeou no mesmo turno (ação extra): o bônus já não vale, mesmo antes de o estado sumir no próximo turno
      modDamage(c) { const s = c.f.status.agoge; return s && (c.f.flags.retreats || 0) === c.f.flags.agogeR ? 1 + 0.02 * s.stacks : 1; } },

    // Ateniense: aprende com o que apanha. Conta por CONJURAÇÃO (a Saraivada tem 3 flechas: é uma lição, não três) — o registro de
    // ações (B.log) só cresce quando alguém age, então todos os golpes de uma mesma habilidade dividem o mesmo número.
    cu_atenas: { name: 'Dialética', desc: () => D.cultures.atenas.passive.desc,
      onTakeHit(c) {
        const sk = c.o && c.o.skill; if (!sk || !SKILLS_THAT_TEACH(sk.id) || c.o.trap) return;
        const seen = c.f.flags.dial || (c.f.flags.dial = {}), k = c.B.log.length, s = seen[sk.id] || (seen[sk.id] = { n: 0, k: -1, learned: 0 });
        if (s.k !== k) { s.learned = Math.min(3, s.n); s.n++; s.k = k; if (s.learned) c.B.text(c.f.side, 'Já vi isso!', 'eye'); }
        return s.learned ? c.dmg * (5 - s.learned) / 5 : c.dmg;           // −20% por lição (inteiro: 100 → 80 → 60 → 40)
      } },

    // Cretense: o salto sobre o touro. Só o que vale a pena esquivar conta (golpe avisado ou habilidade); o crítico fica guardado
    // até um golpe acertar — errar depois do salto não desperdiça.
    cu_creta: { name: 'Salto do Touro', desc: () => D.cultures.creta.passive.desc,
      onDodge(c) { if (c.heavy || (c.skill && SKILLS_THAT_TEACH(c.skill.id))) { if (!c.f.flags.bull) c.B.text(c.f.side, 'Salto do Touro!', 'evade'); c.f.flags.bull = true; } },
      forceCrit(mc) { if (mc.f.flags.bull) { mc.f.flags.bull = false; return true; } return false; } },

    // Tebano: o escudo lembra. Barreira pequena e limitada (3 por luta) para não virar imortalidade contra quem bate fraco e muito.
    cu_tebas: { name: 'Batalhão Sagrado', desc: () => D.cultures.tebas.passive.desc,
      onBlock(c) { if ((c.f.flags.band || 0) >= 3) return; c.f.flags.band = (c.f.flags.band || 0) + 1; c.B.addBarrier(c.f, 0.05); c.B.text(c.f.side, 'Batalhão Sagrado', 'guard'); } },
  });

  /** Bônus de atributo da origem — para humanos, o da cultura (mesmos 4 pontos no total). */
  Game.originBonus = (originId, cultureId) => { const C = D.cultureOf(originId, cultureId); return C ? C.bonus : (D.origins[originId] || D.origins.humano).bonus; };
  /** A passiva que vale (cultura para humanos, origem para os outros). */
  Game.originPassive = (originId, cultureId) => { const C = D.cultureOf(originId, cultureId); return C ? C.passive : (D.origins[originId] || D.origins.humano).passive; };
})(typeof window !== 'undefined' ? window : globalThis);
