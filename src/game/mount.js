/* Montaria — um animal por povo, cada um com o próprio verbo. Puro (roda no Node em tests/verify.js); o desenho mora em
 * src/render/mount.js e o andar montado em src/scenes/ride.js.
 *
 * O jogo antigo tinha um cavalo só, alugado a cada viagem (40% da caravana): cortava as etapas de 6 para 4 e poupava cansaço.
 * Era um desconto, não um jeito de viajar. Aqui o animal é do herói e muda COMO a estrada se joga:
 *  - Cavalo do Porto (Galope): o mais rápido (640/s galopando, mais que qualquer coisa da estrada) e o que menos gasta do relógio,
 *    mas o casco se ouve de longe — montado, andar já conta como correr para carniçais e bandos.
 *  - Lobo de Guerra de Gorkhal (Faro): rosna e marca quem espera escondido (salteador no mato, afogado na poça, bando dormindo,
 *    carniçal comendo) antes de você chegar perto.
 *  - Carneiro da Serra de Kharzum (Marrada): o mais lento, mas uma vez por viagem derruba quem alcançar você (criatura da noite,
 *    bando ou salteador) e você segue sem lutar.
 *  - Cervo Branco de Sylvaneth (Passo leve): galope sem barulho, bicho raro não foge, e é o único que entra na Floresta Ancestral.
 * Cada estábulo vende o animal da própria cidade (comprar é para sempre; os seus vão com você e se trocam em qualquer estábulo) e
 * aluga o mesmo animal por uma viagem, para quem ainda não tem ouro: o alugado volta sozinho na chegada.
 * Montado não se luta (o herói apeia para a luta e volta à sela depois) nem se entra em covil. A viagem de 60 000 passos leva
 * ~4 min 46 s andando; galopando, de 1 min 34 s (cavalo) a 2 min 8 s (carneiro). O relógio do mundo anda pela distância vezes o
 * fator de horas do animal: a viagem de 6 h vira 2,7 h a cavalo (a caravana paga continua levando 6 h). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game;

  // trot: velocidade montado sem correr; gallop: segurando Correr (o herói a pé faz 210 e 370). hours: fator do relógio montado.
  // price: medido pelos bots (tests/bots.js): até o nível 5 o herói ganha ~1 300 de ouro, até o 10 ~5 200; o animal custa o que se
  // junta entre o nível 6 e o 8, depois das primeiras peças. rent: fração do preço de uma viagem a mais na conta (ver mountRentCost).
  D.mounts = {
    cavalo: { id: 'cavalo', name: 'Cavalo do Porto', short: 'Cavalo', city: 'porto', price: 900, trot: 320, gallop: 640, hours: 0.45, loud: true,
      verb: 'Galope', icon: 'boot', color: '#8a5a3a',
      rule: 'O mais rápido: galopando, nada da estrada alcança. A viagem gasta menos da metade das horas. Mas o casco se ouve de longe: montado, até andando conta como correr.',
      desc: 'Pernas compridas, crina trançada com fita azul do porto. Não gosta de lama nem de silêncio.' },
    lobo: { id: 'lobo', name: 'Lobo de Guerra', short: 'Lobo', city: 'gorkhal', price: 1100, trot: 300, gallop: 540, hours: 0.6, scent: 1300,
      verb: 'Faro', icon: 'eye', color: '#5a5650',
      rule: 'Fareja quem espera escondido — salteador no mato, afogado na poça, bando dormindo, carniçal comendo — e rosna antes de você chegar perto.',
      desc: 'Os orcs criam os lobos junto com os filhos. Este morde estranhos e lambe a mão de quem lhe dá carne.' },
    carneiro: { id: 'carneiro', name: 'Carneiro da Serra', short: 'Carneiro', city: 'kharzum', price: 800, trot: 280, gallop: 470, hours: 0.7, ram: 1,
      verb: 'Marrada', icon: 'shield', color: '#cfc4ae',
      rule: 'O mais lento, mas uma vez por viagem derruba quem alcançar você — criatura da noite, bando ou salteador — e você segue sem lutar.',
      desc: 'Chifres enrolados duas vezes e pé de cabra na pedra. Os anões juram que ele sabe o caminho de volta sozinho.' },
    cervo: { id: 'cervo', name: 'Cervo Branco', short: 'Cervo', city: 'sylvaneth', price: 1000, trot: 320, gallop: 560, hours: 0.55, quiet: true, forest: true,
      verb: 'Passo leve', icon: 'leaf', color: '#ece6da',
      rule: 'Galopa sem barulho: carniçais e bandos só ouvem você andando. Bicho raro não foge dele. O único que entra na Floresta Ancestral.',
      desc: 'Os elfos não vendem os cervos brancos: emprestam para sempre. Ele escolhe ficar.' },
  };
  D.mountOrder = ['cavalo', 'lobo', 'carneiro', 'cervo'];
  /** O animal de cada estábulo (a cidade vende o próprio). */
  D.stableOf = { porto: 'cavalo', gorkhal: 'lobo', kharzum: 'carneiro', sylvaneth: 'cervo' };
  const M = Game.MOUNT = { RENT_BASE: 30, RENT_LVL: 4, RAM_KNOCK: 420, RAM_STUN: 3 };

  /** Preço de compra (com o desconto da fama, como nas lojas). */
  Game.mountPrice = (state, kind) => { const m = D.mounts[kind]; return m ? Math.round(m.price * (1 - (Game.renownDiscount ? Game.renownDiscount(state) : 0))) : 0; };
  /** Aluguel por uma viagem: 30 + 4 por nível (no nível 1, 34; a caravana custa 66 e não deixa andar). */
  Game.mountRentCost = state => M.RENT_BASE + M.RENT_LVL * state.hero.level;
  /** O animal que o herói usa agora: o alugado vale por cima do escolhido (null: nenhum). */
  Game.mountOf = function (state) {
    const h = state.hero; if (h.mountRent && D.mounts[h.mountRent]) return h.mountRent;
    return h.mount && D.mounts[h.mount] && (h.mounts || []).includes(h.mount) ? h.mount : null;
  };
  /** Pode estar montado num lugar? 'road' e 'plaza' sim; 'forest' só o cervo; 'cave' (covis) e a luta nunca. */
  Game.mountCanRide = function (kind, place) {
    const m = D.mounts[kind]; if (!m) return false;
    if (place === 'road' || place === 'plaza') return true;
    if (place === 'forest') return !!m.forest;
    return false;
  };
  /** Velocidade montado: trote, ou galope segurando Correr. */
  Game.mountSpeed = (kind, run) => { const m = D.mounts[kind]; return m ? (run ? m.gallop : m.trot) : 0; };
  /** Fator do relógio na estrada montado (1 a pé). */
  Game.mountHours = kind => (D.mounts[kind] ? D.mounts[kind].hours : 1);
  /** O que os ouvidos da estrada (carniçal, bando) percebem: true = como alguém correndo. A pé é correr de verdade; o cavalo é
   *  barulhento em qualquer passo; o cervo nunca; os outros, só galopando. */
  Game.mountNoisy = function (kind, moving, galloping) {
    const m = D.mounts[kind]; if (!m) return galloping;
    if (m.quiet) return false; if (m.loud) return moving; return galloping;
  };

  // ---------- estábulo ----------
  /** Comprar o animal do estábulo desta cidade. → { ok, why } */
  Game.mountBuy = function (state, kind) {
    const h = state.hero, m = D.mounts[kind];
    if (!m) return { ok: false, why: 'Esse animal não existe.' };
    if (D.stableOf[state.world.city] !== kind) return { ok: false, why: 'Este estábulo não vende esse animal.' };
    h.mounts = h.mounts || []; if (h.mounts.includes(kind)) return { ok: false, why: 'Você já tem esse animal.' };
    const p = Game.mountPrice(state, kind); if (h.gold < p) return { ok: false, why: `Faltam ${p - h.gold} de ouro.` };
    h.gold -= p; h.mounts.push(kind); h.mount = kind; h.riding = true;          // sai do estábulo montado
    if (h.mountRent === kind) delete h.mountRent;           // comprou o que tinha alugado: o aluguel acaba ali
    return { ok: true, price: p };
  };
  /** Alugar o animal desta cidade por uma viagem (volta sozinho na chegada). → { ok, why } */
  Game.mountRent = function (state) {
    const h = state.hero, kind = D.stableOf[state.world.city];
    if (!kind) return { ok: false, why: 'Aqui não há estábulo.' };
    if ((h.mounts || []).includes(kind)) return { ok: false, why: 'Você já tem esse animal.' };
    if (h.mountRent) return { ok: false, why: 'Você já está com um animal alugado.' };
    const p = Game.mountRentCost(state); if (h.gold < p) return { ok: false, why: `Faltam ${p - h.gold} de ouro.` };
    h.gold -= p; h.mountRent = kind; h.riding = true; return { ok: true, price: p };
  };
  /** Trocar o animal que vai com você (entre os seus; qualquer estábulo guarda os outros). null = ir a pé. */
  Game.mountPick = function (state, kind) {
    const h = state.hero;
    if (kind === null) { h.mount = null; h.riding = false; return true; }
    if (!(h.mounts || []).includes(kind)) return false;
    h.mount = kind; return true;
  };
  /** Viagem acabou (chegou ou voltou): o alugado fica no estábulo de onde veio. → o id devolvido, ou null. */
  Game.mountReturnRent = function (state) {
    const h = state.hero, k = h.mountRent; if (!k) return null;
    delete h.mountRent; if (!Game.mountOf(state)) h.riding = false; return k;
  };

  // ---------- os verbos na estrada ----------
  /** Marrada: disponível nesta viagem? (uma por viagem: guardada em state.world.road.ram) */
  Game.mountRamReady = function (state) {
    const k = Game.mountOf(state); if (!k || !D.mounts[k].ram || !state.hero.riding) return false;
    const r = state.world.road; return !!r && !r.ram;
  };
  /** Gasta a marrada da viagem. */
  Game.mountUseRam = function (state) { if (!Game.mountRamReady(state)) return false; state.world.road.ram = 1; return true; };
  /** Faro: até onde o lobo sente quem está escondido (0 = não fareja). */
  Game.mountScent = state => { const k = Game.mountOf(state); return k && state.hero.riding && D.mounts[k].scent ? D.mounts[k].scent : 0; };

  /** Save: campos novos do herói (saves de antes chegam sem: a pé, sem animal). */
  Game.sanitizeMount = function (out, h) {
    out.mounts = Array.isArray(h.mounts) ? h.mounts.filter((k, i, a) => D.mounts[k] && a.indexOf(k) === i) : [];
    // null escolhido no estábulo = deixar os animais lá e andar a pé; id que sumiu cai no primeiro que tiver
    out.mount = out.mounts.includes(h.mount) ? h.mount : h.mount === null ? null : (out.mounts[0] || null);
    if (D.mounts[h.mountRent] && !out.mounts.includes(h.mountRent)) out.mountRent = h.mountRent;
    out.riding = !!h.riding && !!(out.mountRent || out.mount);
    // "a pé" (null) com animais no estábulo é uma escolha: fica salvo como null (sem ele, a volta do save montava no primeiro)
    if (!out.mounts.length) { delete out.mounts; delete out.mount; }
    if (!out.riding) delete out.riding;
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
