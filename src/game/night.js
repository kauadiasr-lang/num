/* Criaturas da noite — vampiros. Puro (roda no Node).
 * Só existem entre 20h e 6h. Cada cidade tem os mesmos dois vampiros a noite inteira (sorteados pela semente do mundo e pela
 * noite, então recarregar não troca quem está na rua); quem você vence some até a próxima noite. De dia, nenhum.
 * O que os diferencia de um duelo comum (verbos próprios, não só números): Sede (cada golpe cura 12% do dano), Névoa (uma vez
 * por luta, com pouca vida, vira névoa e esquiva por 2 turnos) e a Mordida (de perto: cura 45% do dano e pode abrir ferida).
 * Fracos contra sagrado e fogo (D.weakness.vampiro). Vencer dá Essência Vampírica (material do Pacto Sombrio e do ritual). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;

  D.skills.v_bite = { id: 'v_bite', name: 'Mordida', icon: 'fang', kind: 'attack', cost: { mp: 6 }, cd: 2, range: [1, 1], mult: 0.8, hits: 1, drain: 0.45, tags: [],
    status: [{ id: 'bleed', ch: 50, turns: 2, power: 0.06 }], desc: 'Morde de perto: cura 45% do dano causado e pode abrir sangramento.' };

  RULES.cr_vampiro = { name: 'Sede e Névoa', creature: 'vampiro',
    desc: () => 'Cada golpe cura 12% do dano causado. Uma vez por luta, abaixo de 25% de vida, vira névoa e esquiva por 2 turnos.',
    // vampiro com a árvore do Sangue Antigo (os da rua) usa a regra da linhagem: Sede em todos, Névoa só em quem tem o nó.
    // Esta regra fica para quem não tem árvore (o Conde do rito)
    onHit(c) { if (c.f.lineage !== 'sangue' && c.dmg > 0 && c.f.hp > 0) c.B.heal(c.f, Math.max(1, Math.round(c.dmg * 0.12)), 'sede'); },
    onLowHp(c) {
      if (c.f.lineage === 'sangue' || c.f.flags.mist) return; c.f.flags.mist = true;
      c.B.emit({ t: 'ench', id: 'nevoa', side: c.f.side }); c.B.addStatus(c.f, 'evade', 2, { src: c.f }); c.B.text(c.f.side, 'Névoa!', 'moon');
    } };

  D.vampNames = { first: ['Lucan', 'Severine', 'Vesper', 'Isadora', 'Corvin', 'Elsbeth', 'Draven', 'Selka', 'Mireille', 'Astor'],
    epithet: ['da Taça Vazia', 'Sem Sombra', 'das Vielas', 'do Sino Partido', 'de Lábios Frios', 'da Última Vela', 'de Pele de Cera', 'que Não Dorme'] };
  D.vampFem = ['Severine', 'Isadora', 'Elsbeth', 'Selka', 'Mireille', 'Vesper'];    // Vesper é nome de mulher (também no quadro de duelos)
  // Severine no lugar de Morwen: Morwen é a Rainha da Cova (guardiã do Morto-Vivo); um nome, uma pessoa
  D.vampLines = ['A noite é longa, gladiador. Quer gastar um pouco dela comigo?', 'Sinto o cheiro da arena em você. Sangue bom.',
    'Os guardas dormem. Eu não.', 'Uma dança antes do amanhecer? Prometo ser rápido.', 'Você brilha demais para andar sozinho a esta hora.'];

  /** Chave da noite: 20h do dia N até 6h do dia N+1 são a mesma noite (N). De dia, null. */
  Game.nightKey = state => { const w = state.world; return w.time >= 20 ? w.day : w.time < 6 ? w.day - 1 : null; };

  /** Vampiros desta noite nesta cidade (sem os já vencidos). Mesma entrada → mesma lista. */
  Game.nightVampires = function (state) {
    const key = Game.nightKey(state); if (key === null) return [];
    const w = state.world, hero = state.hero, done = w.vamps && w.vamps.night === key ? w.vamps.beaten : [];
    const ci = Math.max(0, D.cityOrder.indexOf(w.city)), out = [];
    // nomes sorteados juntos (os dois da noite nunca repetem o primeiro nome nem o epíteto)
    const rn = AoB.dailyRng(state.seed, key * 31 + ci * 7, 'vampnames'), firsts = D.vampNames.first.slice(), epis = D.vampNames.epithet.slice();
    const names = [0, 1].map(() => `${firsts.splice(rn.int(0, firsts.length - 1), 1)[0]} ${epis.splice(rn.int(0, epis.length - 1), 1)[0]}`);
    for (let i = 0; i < 2; i++) {
      const r = AoB.dailyRng(state.seed, key * 31 + ci * 7 + i, 'vamp'), id = `vamp_${key}_${ci}_${i}`;
      if (done.includes(id)) continue;
      const level = clamp(hero.level + i, 1, Game.MAX_LEVEL), tier = Game.tierOf(level), ramp = Math.min(1, level * 0.14);
      const cls = r.pick(['dagger', 'dagger', 'sword', 'fist']), fem = D.vampFem.includes(names[i].split(' ')[0]);   // o corpo combina com o nome
      // place 'street': a luta é na rua da cidade, onde o vampiro foi encontrado (src/render/arena.js pinta o casario), não no coliseu
      out.push({ id, quick: true, night: true, place: 'street', creature: 'vampiro', name: names[i], title: 'Vampiro',
        league: tier, level, origin: r.pick(['humano', 'elfo']), weapon: `w_${cls}_${tier}`, offhand: null, body: `b_medium_${tier}`, head: null,
        profile: { for: 3, agi: 4, def: 2, pre: 3, int: 1, sor: 1 }, skills: ['v_bite', cls === 'dagger' ? 'deep_cut' : 'power_strike', 'shadow_step'], ai: 'duelista',
        hpMul: +(1 + 0.08 * ramp).toFixed(2), dmgMul: +(1 + 0.05 * ramp).toFixed(2),
        // pele sem sangue, roupa vinho e cabelo escuro: o vampiro se lê pela cor antes do nome
        look: { sex: fem ? 'f' : 'm', skin: r.pick(['#e4dde3', '#d9d0da', '#cfc6d4']), hair: r.pick(['#141016', '#2a1a22', '#e8e2d8']), tint: r.pick(['#5a0f1e', '#3a0c2a', '#2a0f14']), plume: '#8a1020',
          hairStyle: Game.pickHair(r.float(), fem ? 'f' : 'm', 'humano'), beard: 0, scale: r.float(0.98, 1.06), vamp: true },
        reward: null, quickGold: 1.25, quickXp: 0.7, mats: { ess_vamp: [1, 2] },
        line: r.pick(D.vampLines), intro: 'Um vulto pálido entra na arena vazia. A tocha mais próxima se apaga.', defeat: 'Vira cinza antes de tocar o chão.' });
      // a árvore do Sangue Antigo sorteada (src/game/sublineages.js): a Névoa deixou de ser de todo vampiro, é um nó
      if (Game.foeTree) Game.foeTree(state, out[out.length - 1], 'sangue', id);
    }
    return out;
  };
  /** Marca o vampiro como vencido nesta noite (some da rua até a próxima). */
  Game.beatVampire = function (state, id) {
    const w = state.world, k = +String(id).split('_')[1];          // a noite vem no próprio id (a luta pode passar da meia-noite)
    if (!w.vamps || w.vamps.night !== k) w.vamps = { night: k, beaten: [] };
    if (!w.vamps.beaten.includes(id)) w.vamps.beaten.push(id);
  };
})(typeof window !== 'undefined' ? window : globalThis);
