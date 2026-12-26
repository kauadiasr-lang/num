/* Peças e ferramentas das subregiões — a segunda leva. Puro (roda no Node).
 * Pedido do jogador: "Escolha os 10 melhores e faça" (das 30 ideias de itens e mecânicas, três por subregião). Saiu uma por lugar,
 * cada uma com um verbo que o jogo ainda não tinha:
 *   Vila das Máscaras   Máscara do Espelho   (amuleto) devolve ao rival a técnica que ele acabou de usar em você, uma vez por luta.
 *   Recife dos Piratas  Pistola de Pederneira (arremesso) um tiro só, enorme; recarrega dormindo na taverna; na chuva a pólvora falha.
 *   Feira               Balança Viciada      (ferramenta) na pechincha, o ponteiro treme perto do preço mínimo escondido; se o
 *                                             feirante percebe, você é expulso da banca até amanhã.
 *   Necrópole           Mortalha             (ferramenta, gasta) andando devagar, os mortos que dormem não acordam e os acordados só
 *                                             desconfiam: atacam se você parar perto deles. Correr ou lutar rasga.
 *   Aldeia dos Uivos    Calendário da Anciã  (ferramenta) uma vez por semana, adianta ou atrasa a lua um dia, para o mundo todo.
 *   Vale dos Cogumelos  Ampulheta de Esporos (ferramenta) uma vez por semana, uma luta perdida "não aconteceu"; o Vale fica com um dia.
 *   Posto do Gelo       Caixa de Gelo        (ferramenta) a carga dos pedidos não se perde numa derrota e todo prazo novo ganha um dia.
 *   Mosteiro            Pergaminho do Abade  (ferramenta, gasta) esquece uma técnica de estilo e devolve os pontos.
 *   Desterrados         Mercadoria quente + Saco de Fundo Falso: o roubado fica "quente" por 3 dias; vender numa cidade chama a
 *                                             guarda; procurado, o portão revista e confisca; o saco esconde uma peça; o Receptador esfria.
 *   Altar do Sol        Espelho Solar        (amuleto) de dia, ao ar livre e sem chuva, o rival perde a primeira ação, ofuscado.
 * Ferramenta: coisa que se carrega e funciona sozinha, sem ocupar espaço do corpo (hero.tools = { id: quantidade }).
 * Estado no save: hero.tools, hero.toolWeek { cal, amp } (semana do último uso), hero.gunEmpty (1 = atirou e não dormiu na taverna),
 * hero.hot [{ id, d }] (peça roubada e o último dia em que ainda está quente), world.moonShift (0..7: quantos dias a lua andou). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, { clamp } = AoB;
  const day = state => state.world.day;
  /** Semana do calendário do jogo (dias 0–6, 7–13...). "Uma vez por semana" volta a valer quando ela vira. */
  // a semana é a mesma das ligas e dos covis (Game.weekOf de src/game/side.js: semana 1 = dias 1–7); não redefinir aqui
  const rngOf = (state, salt) => AoB.makeRng((AoB.hashStr(`${state.seed}|${day(state)}|${salt}`) >>> 0) || 1);

  // ---------- as ferramentas ----------
  // max: quantas cabem na bolsa (1 = única). where: onde se consegue (o texto da Ficha e do guia aponta o lugar).
  D.tools = {
    balanca: { id: 'balanca', color: '#d8b25a', name: 'Balança Viciada', icon: 'scale', max: 1, region: 'feira', where: 'Banca do Cambista, na Feira',
      desc: 'Na pechincha da Feira, o ponteiro treme perto do preço mínimo escondido do feirante. Cada oferta com ela no balcão pode ser percebida: quem é pego é expulso da banca até amanhã.' },
    mortalha: { id: 'mortalha', color: '#d9d2bf', name: 'Mortalha', icon: 'shroud', max: 3, region: 'necropole', where: 'grade do Mercado dos Mortos, na Necrópole',
      desc: 'Vestida na entrada da Necrópole: andando devagar, os mortos que dormem não acordam e os acordados só desconfiam — atacam se você parar perto deles. Correr ou lutar rasga.' },
    calendario: { id: 'calendario', color: '#9fb7e8', name: 'Calendário da Anciã', icon: 'calendar', max: 1, region: 'uivos', where: 'Cabana da Anciã, na Aldeia dos Uivos',
      desc: 'Uma vez por semana, adianta ou atrasa a lua um dia para o mundo todo: a cheia dos lobos, a nova do prateiro, a fúria da Fera.' },
    ampulheta: { id: 'ampulheta', color: '#c4a0ff', name: 'Ampulheta de Esporos', icon: 'hourglass', max: 1, region: 'cogumelos', where: 'a Fada do Vale dos Cogumelos',
      desc: 'Uma vez por semana, ao perder uma luta, vire a ampulheta: a luta não aconteceu e você volta para antes dela. Em troca, o Vale fica com um dia inteiro seu.' },
    caixa_gelo: { id: 'caixa_gelo', color: '#8fd3ee', name: 'Caixa de Gelo', icon: 'icebox', max: 1, region: 'gelo', where: 'Cabana do Peleteiro, no Posto do Gelo',
      desc: 'A carga dos pedidos das cidades não se perde quando você cai numa luta, e todo prazo novo de pedido ganha um dia.' },
    pergaminho: { id: 'pergaminho', color: '#e3cf98', name: 'Pergaminho do Abade', icon: 'scroll', max: 3, region: 'mosteiro', where: 'o copista do Salão de Meditação, no Mosteiro',
      desc: 'No Mestre de Estilos (qualquer cidade), esquece a última técnica aprendida de um estilo e devolve os pontos de estilo dela. Some ao usar.' },
    saco: { id: 'saco', color: '#b8925e', name: 'Saco de Fundo Falso', icon: 'bag', max: 1, region: 'desterrados', where: 'o Receptador, na Vila dos Desterrados',
      desc: 'Quando o portão de uma cidade revista quem está no mural, o fundo falso esconde uma peça roubada da bolsa (a mais valiosa). O que está vestido não se esconde.' },
  };
  Game.TOOL_ORDER = ['balanca', 'mortalha', 'calendario', 'ampulheta', 'caixa_gelo', 'pergaminho', 'saco'];
  Game.toolN = (hero, id) => ((hero && hero.tools && hero.tools[id]) | 0);
  Game.toolAdd = function (hero, id, n = 1) { const T = D.tools[id]; if (!T) return false; hero.tools = hero.tools || {}; const cur = Game.toolN(hero, id); if (cur >= T.max) return false; hero.tools[id] = Math.min(T.max, cur + n); return true; };
  Game.toolSpend = function (hero, id) { const n = Game.toolN(hero, id); if (n <= 0) return false; if (n === 1) delete hero.tools[id]; else hero.tools[id] = n - 1; return true; };
  /** Ferramenta de uso semanal: { ready, next } (next: o dia em que volta). */
  Game.toolWeekly = function (state, id) {
    const h = state.hero, k = id === 'calendario' ? 'cal' : 'amp', last = h.toolWeek ? h.toolWeek[k] : undefined, w = Game.weekOf(day(state));
    return { ready: Game.toolN(h, id) > 0 && last !== w, next: Game.nextWeekDay(day(state)), used: last === w };
  };
  function markWeek(state, id) { const h = state.hero; h.toolWeek = h.toolWeek || {}; h.toolWeek[id === 'calendario' ? 'cal' : 'amp'] = Game.weekOf(day(state)); }

  // ---------- as peças (amuletos e a pistola) ----------
  const add = it => { it.excl = it.excl || true; it.rarity = it.rarity || (it.tier >= 4 ? 'legend' : it.tier === 3 ? 'epic' : 'rare'); it.sell = Math.round(it.price * 0.4); D.items[it.id] = it; };
  add({ id: 'xc_espelho', slot: 'charm', tier: 3, name: 'Máscara do Espelho', icon: 'mirror', rule: 'mascara_espelho', price: 2300, excl: 'mascaras', blurb: 'Uma vez por luta, devolve ao rival a técnica que ele acabou de usar em você.' });
  add({ id: 'xc_solar', slot: 'charm', tier: 3, name: 'Espelho Solar', icon: 'sun', rule: 'espelho_solar', price: 2100, excl: 'sol', blurb: 'De dia, ao ar livre e sem chuva: o rival perde a primeira ação, ofuscado.' });
  // a pistola entra no espaço de arremesso (o botão da luta já existe): 1 tiro, não ganha tiros a mais das luvas, falha na chuva.
  // O dano não é o da peça: cresce com o nível de quem atira (Game.gunBase), senão ela valeria demais no nível 10 e nada no 60.
  add({ id: 'xa_pederneira', slot: 'ranged', kind: 'pistola', tier: 3, name: 'Pistola de Pederneira', icon: 'pistol', dmg: 70, range: [1, 6], uses: 1, single: true, wet: true, gun: true,
    pierce: 0.5, acc: 8, status: [], rule: null, pm: 0.6, price: 2400, excl: 'recife', blurb: 'Um tiro por luta, que fura armadura. Recarrega só dormindo num quarto de taverna; na chuva a pólvora molha e o tiro falha.' });
  /** O dano-base do tiro: 2,4× o da arma comum do nível de peça do herói (uma espada do nível 3 tem 33; o tiro, 79). */
  Game.GUN = { MUL: 2.4 };
  Game.gunBase = L => { const w = D.item(`w_sword_${Game.tierOf(L)}`); return Math.round((w ? w.dmg : 33) * Game.GUN.MUL); };

  // regras das peças (ganchos do motor: src/game/combat.js)
  const rival = c => (c.f === c.B.p ? c.B.e : c.B.p);
  Object.assign(RULES, {
    // a técnica volta com a força maior de quem devolve (a mão do herói, ou a magia, se ela bate mais): a máscara copia o movimento.
    // Só ataques (golpe de técnica ou magia que bate); buff, cura, armadilha e passo não têm o que devolver. O alcance é o do espelho:
    // a técnica volta para quem a mandou, perto ou longe.
    mascara_espelho: { name: 'Máscara do Espelho', desc: () => 'Uma vez por luta, quando o rival acerta ou tenta em você uma técnica de ataque, a máscara a devolve na hora, com a sua força. Contra quem só dá golpe comum, não faz nada.',
      onFoeSkill(c) {
        const sk = c.sk, f = c.f; if (f.flags.mirrored || f.hp <= 0 || c.B.over || !sk || sk.kind !== 'attack' || sk.id === 'strike' || sk.special === 'mimic') return;
        f.flags.mirrored = true;
        const magic = f.d.spellBase * (1 + f.d.m.magicMul) > f.d.atk;
        const copy = Object.assign({}, sk, { range: [0, 9], dash: 0, heavy: false, special: null, consume: 0, hpCost: 0, drain: 0, stat: magic ? 'int' : f.d.stat, kind: 'attack', mirrored: true });
        c.B.emit({ t: 'ench', id: 'mascara_espelho', side: f.side, skill: sk.id }); c.B.text(f.side, 'Espelho!', 'mirror');
        c.B.cast(f, copy);
      } },
    espelho_solar: { name: 'Espelho Solar', desc: () => 'De dia, ao ar livre e sem chuva, o primeiro clarão ofusca o rival: ele perde a primeira ação. De noite, na chuva ou dentro de um covil, é só um espelho.',
      onStart(c) {
        const B = c.B; if (B.night || B.rain || B.indoor) return;
        const t = rival(c); B.emit({ t: 'ench', id: 'espelho_solar', side: c.f.side, dst: t.side }); B.addStatus(t, 'stun', 1, { src: c.f }); B.text(t.side, 'Ofuscado!', 'sun');
      } },
  });

  // ---------- Pistola: carregada ou não (fora da luta) ----------
  // O lutador nasce do herói (Game.fighterFromHero): sem tiro guardado, a luta começa com 0 arremessos e o botão diz por quê.
  const ffh0 = Game.fighterFromHero;
  Game.fighterFromHero = function (hero) { const f = ffh0(hero); if (f.d && f.d.thr && f.d.thr.wet) f.thrEmpty = !!hero.gunEmpty; return f; };
  // dormir num quarto da taverna (qualquer cama que não seja a rua) seca a pólvora e recarrega
  const sleep0 = Game.sleepUntilMorning;
  Game.sleepUntilMorning = function (state, kind) { const out = sleep0(state, kind); if ((kind || 'room') !== 'street' && state.hero.gunEmpty) { state.hero.gunEmpty = 0; if (out) out.reloaded = true; } return out; };
  Game.gunState = hero => (hero.equipment && hero.equipment.ranged === 'xa_pederneira' ? (hero.gunEmpty ? 'empty' : 'loaded') : null);

  // ---------- Balança Viciada (Feira) ----------
  // O ponteiro mostra uma faixa de ~2% a ~10% de largura que sempre contém o mínimo escondido (a mesma em cada recarga do jogo).
  // Perceber: 10% na primeira oferta com a balança, depois 18%, 28%, 40% — quem usa a balança em toda oferta acaba pego.
  Game.SCALE = { NOTICE: [0.1, 0.18, 0.28, 0.4] };
  Game.scaleRead = function (state, H) {
    const r = rngOf(state, 'scale|' + H.key);
    return { lo: Math.round(H.floor * (1 - r.float(0.01, 0.05))), hi: Math.round(H.floor * (1 + r.float(0.01, 0.05))) };
  };
  /** Uma oferta feita com a balança no balcão: o feirante percebe? Pego, a banca fecha para você até amanhã. → { caught, chance } */
  Game.scaleNotice = function (state, H) {
    // a conta fica no dia da Feira (rs.did), não na janela: fechar e reabrir a pechincha não zera o risco
    const rs = Game.regionState(state, 'feira'), cnt = rs.did.scale = rs.did.scale || {};
    const n = cnt[H.key] = (cnt[H.key] || 0) + 1, chance = Game.SCALE.NOTICE[Math.min(n - 1, Game.SCALE.NOTICE.length - 1)];
    const caught = rngOf(state, `scalen|${H.key}|${n}`).chance(chance);
    if (caught) { (rs.did.ban = rs.did.ban || []).includes(H.slot) || rs.did.ban.push(H.slot); H.closed = true; H.banned = true; }
    return { caught, chance };
  };
  Game.feiraBanned = (state, slot) => { const rs = Game.regionState(state, 'feira'); return (rs.did.ban || []).includes(slot); };
  const hs0 = Game.haggleStart;
  Game.haggleStart = function (state, slot, itemId) { const H = hs0(state, slot, itemId); if (H && Game.feiraBanned(state, slot)) { H.closed = true; H.banned = true; } return H; };

  // ---------- Mortalha (Necrópole) ----------
  // Vestida na entrada (rs.v.shroud: vale a visita). Andando: quem dorme não acorda; quem está de pé só repara a SEE passos e, como a
  // cena é de lado (não dá para contornar ninguém), repara sem atacar: desconfia por SUSPECT segundos. Andando a 210 px/s, atravessar
  // a janela de 2×SEE leva ~1,5 s — quem passa sem parar passa; quem para perto (ou volta) é descoberto.
  Game.SHROUD = { SEE: 160, SUSPECT: 2.2 };
  Game.shroudOn = state => { const rs = (state.world.regions || {}).necropole; return !!(rs && rs.v && rs.v.shroud); };
  Game.shroudWear = function (state) {
    if (Game.shroudOn(state)) return { ok: false, why: 'Você já está envolto numa mortalha.' };
    if (!Game.toolSpend(state.hero, 'mortalha')) return { ok: false, why: 'Sem mortalha na bolsa.' };
    Game.regionState(state, 'necropole').v.shroud = 1; return { ok: true, left: Game.toolN(state.hero, 'mortalha') };
  };
  Game.shroudTear = function (state, why) { if (!Game.shroudOn(state)) return null; Game.regionState(state, 'necropole').v.shroud = 0; return { torn: true, why }; };
  /** Raio em que um morto acordado nota o herói, e em que um que dorme acorda (o mesmo de sem mortalha quando ela não está vestida). */
  Game.shroudSee = (state, running) => (Game.shroudOn(state) && !running ? Game.SHROUD.SEE : Game.REGION.SEE);
  Game.shroudWake = (state, running) => (Game.shroudOn(state) ? (running ? Game.REGION.WAKE_RUN : 0) : running ? Game.REGION.WAKE_RUN : Game.REGION.WAKE);

  // ---------- Calendário da Anciã (Uivos): a lua do mundo anda ----------
  // Toda conta de lua passa por Game.moonDay (regionverbs, regions, cityquests, sublineages, a janela da Anciã): adiantar um dia faz a
  // cheia chegar um dia antes para os lobos, o prateiro, a Fera e os pedidos de lua — para o mundo inteiro, não só para quem usou.
  Game.moonDay = (state, d) => d + ((state && state.world && state.world.moonShift) | 0);
  Game.moonShiftTry = function (state, dir) {
    if (dir !== 1 && dir !== -1) return { ok: false, why: '—' };
    const wk = Game.toolWeekly(state, 'calendario');
    if (!Game.toolN(state.hero, 'calendario')) return { ok: false, why: 'Sem o Calendário da Anciã.' };
    if (!wk.ready) return { ok: false, why: `A lua já andou esta semana. O calendário volta a girar no dia ${wk.next}.` };
    const w = state.world; w.moonShift = ((((w.moonShift | 0) + dir) % Game.MOON_LEN) + Game.MOON_LEN) % Game.MOON_LEN; markWeek(state, 'calendario');
    return { ok: true, phase: Game.moonPhase(Game.moonDay(state, day(state))), dir };
  };

  // ---------- Ampulheta de Esporos (Cogumelos) ----------
  // Pergunta na derrota (a cena de luta chama antes de aplicar o resultado): virando, nada da derrota acontece — nem ouro, nem fadiga,
  // nem carga perdida, nem poção gasta (a bolsa da luta não é gravada) — e a aposta do convés volta. O relógio anda 24 horas sem
  // cura (o Vale guarda o dia; ninguém dorme nele). As Provas de Gorkhal não contam: lá perder já não custa nada.
  Game.HOURGLASS = { HOURS: 24 };
  Game.hourglassReady = function (state, foe, result) {
    if (result !== 'lose' || !foe || foe.trial) return { ok: false };
    const wk = Game.toolWeekly(state, 'ampulheta'); return { ok: wk.ready, next: wk.next, used: wk.used };
  };
  Game.hourglassTurn = function (state, foe) {
    if (!Game.hourglassReady(state, foe, 'lose').ok) return { ok: false, why: 'A ampulheta não gira agora.' };
    markWeek(state, 'ampulheta'); const out = { ok: true, hours: Game.HOURGLASS.HOURS };
    if (foe.role === 'wager') { const rs = Game.regionState(state, 'recife'); if (rs.v.stake) { state.hero.gold += rs.v.stake; out.refund = rs.v.stake; rs.v.stake = 0; } }
    Game.advanceTime(state, Game.HOURGLASS.HOURS, { fight: true });
    if (Game.cqTick) out.lost = Game.cqTick(state);
    return out;
  };

  // ---------- Caixa de Gelo (Gelo): a regra mora em src/game/cityquests.js (cqLose e o prazo de cada etapa) ----------
  Game.cqKeepsCargo = state => Game.toolN(state.hero, 'caixa_gelo') > 0;
  Game.cqDeadlineBonus = state => (Game.toolN(state.hero, 'caixa_gelo') > 0 ? 1 : 0);

  // ---------- Pergaminho do Abade (Mosteiro): esquecer uma técnica ----------
  // Só a última aprendida de cada estilo (a árvore é uma corrente: tirar uma do meio deixaria as de cima sem base).
  Game.forgetCheck = function (hero, id) {
    const n = D.styleNodes[id]; if (!n || !hero.styleNodes.includes(id)) return { ok: false, why: 'Técnica não aprendida.' };
    if (hero.styleNodes.some(x => { const m = D.styleNodes[x]; return m && m.style === n.style && m.tier > n.tier; })) return { ok: false, why: 'Esqueça primeiro as técnicas de cima deste estilo.' };
    if (!Game.toolN(hero, 'pergaminho')) return { ok: false, why: 'Precisa de um Pergaminho do Abade (copista do Mosteiro).' };
    return { ok: true, refund: n.cost };
  };
  Game.forgetNode = function (hero, id) {
    const c = Game.forgetCheck(hero, id); if (!c.ok) return c;
    Game.toolSpend(hero, 'pergaminho'); hero.styleNodes = hero.styleNodes.filter(x => x !== id); hero.stylePoints += c.refund;
    const known = new Set(Game.knownSkills(hero)); hero.loadout = hero.loadout.filter(s => known.has(s));
    return { ok: true, refund: c.refund, left: Game.toolN(hero, 'pergaminho') };
  };
  // o copista: um pergaminho por dia, para quem já meditou no salão ao menos uma vez
  Game.SCROLL = { PRICE: lv => 220 + 18 * lv };
  Game.copyScrollCheck = function (state) {
    const hero = state.hero, rs = Game.regionState(state, 'mosteiro'), k = Game.regionKeep(state, 'mosteiro'), price = Game.SCROLL.PRICE(hero.level);
    if (!(k.med > 0)) return { ok: false, price, why: 'O copista só escreve para quem já meditou no salão.' };
    if (rs.did.scroll) return { ok: false, price, why: 'O copista já escreveu um pergaminho hoje.' };
    if (Game.toolN(hero, 'pergaminho') >= D.tools.pergaminho.max) return { ok: false, price, why: `Você já carrega ${D.tools.pergaminho.max}.` };
    if (hero.gold < price) return { ok: false, price, why: `Custa ${price} de ouro.` };
    return { ok: true, price };
  };
  Game.copyScroll = function (state) {
    const c = Game.copyScrollCheck(state); if (!c.ok) return c;
    state.hero.gold -= c.price; Game.toolAdd(state.hero, 'pergaminho', 1); Game.regionState(state, 'mosteiro').did.scroll = 1; return { ok: true, price: c.price, n: Game.toolN(state.hero, 'pergaminho') };
  };

  // ---------- Mercadoria quente (Desterrados) ----------
  // O que sai das bancas da vila fica quente por DAYS dias (o último dia conta). Vender numa cidade enquanto quente: o comerciante
  // reconhece e chama a guarda (+1 estrela). Com estrela no mural, o portão da cidade revista: o quente que aparecer é confiscado.
  // O Receptador esfria a peça por COOL do preço dela.
  Game.HOT = { DAYS: 3, COOL: 0.25 };
  const owned = (hero, id) => hero.bag.includes(id) || Object.values(hero.equipment).includes(id);
  /** As peças quentes de agora (as que esfriaram ou saíram da bolsa somem da lista). */
  Game.hotList = function (state) {
    const h = state.hero; if (!h.hot || !h.hot.length) return [];
    h.hot = h.hot.filter(x => x.d >= day(state) && D.item(x.id) && owned(h, x.id)); return h.hot;   // (peça que não existe mais não aparece)
  };
  Game.isHot = (state, id) => Game.hotList(state).some(x => x.id === id);
  function markHot(state, id) { const h = state.hero; h.hot = (h.hot || []).filter(x => x.id !== id); h.hot.push({ id, d: day(state) + Game.HOT.DAYS - 1 }); if (h.hot.length > 12) h.hot.shift(); }
  const st0 = Game.stealTry;
  Game.stealTry = function (state, slot, pos) {
    const out = st0(state, slot, pos); if (!out || !out.ok || out.caught) return out;
    // a banca rica (a de janela menor) às vezes tem uma joia pendurada: anel ou amuleto comum do nível do herói
    if (slot === 2) {
      const r = rngOf(state, 'loot2piece'), hero = state.hero, tier = Game.tierOf(hero.level);
      if (r.chance(0.45) && hero.bag.length < 60) {
        const pool = Object.keys(D.items).filter(id => { const x = D.items[id]; return !x.excl && !x.relic && (x.slot === 'ring' || x.slot === 'charm') && x.tier <= Math.max(1, tier); });
        const it = pool.length ? r.pick(pool) : null; if (it && !owned(hero, it)) { hero.bag.push(it); out.loot.push(it); if (!state.codex.items.includes(it)) state.codex.items.push(it); }
      }
    }
    out.hot = [];
    for (const id of out.loot) { const it = D.item(id); if (it && it.slot !== 'consumable') { markHot(state, id); out.hot.push(id); } }
    return out;
  };
  /** Vender peça quente numa loja de cidade: a venda sai, mas o nome vai para o mural (+1 estrela, até 3). → { hot, bounty } */
  Game.hotSell = function (state, id) {
    if (!Game.isHot(state, id)) return { hot: false };
    const h = state.hero; h.hot = h.hot.filter(x => x.id !== id); h.bounty = Math.min(Game.STEAL.BOUNTY_MAX, (h.bounty || 0) + 1);
    return { hot: true, bounty: h.bounty };
  };
  Game.coolPrice = id => { const it = D.item(id); return Math.max(10, Math.round(((it && it.price) || 100) * Game.HOT.COOL)); };
  Game.coolItem = function (state, id) {
    if (!Game.isHot(state, id)) return { ok: false, why: 'Essa peça não está quente.' };
    const p = Game.coolPrice(id), h = state.hero; if (h.gold < p) return { ok: false, why: `Esfriar custa ${p} de ouro.` };
    h.gold -= p; h.hot = h.hot.filter(x => x.id !== id); return { ok: true, price: p };
  };
  /** A revista do portão (chegando a uma cidade a pé ou de caravana). Só quem tem estrela no mural é revistado.
   *  → null (sem revista) | { found: [ids confiscados], hidden: id escondido no fundo falso | null } */
  Game.gateSearch = function (state) {
    const h = state.hero; if (!(h.bounty > 0)) return null;
    const hot = Game.hotList(state).map(x => x.id), out = { found: [], hidden: null };
    if (Game.toolN(h, 'saco')) {
      const inBag = hot.filter(id => h.bag.includes(id)).sort((a, b) => ((D.item(b) || {}).price || 0) - ((D.item(a) || {}).price || 0));
      if (inBag.length) out.hidden = inBag[0];
    }
    for (const id of hot) {
      if (id === out.hidden) continue;
      const i = h.bag.indexOf(id); if (i >= 0) h.bag.splice(i, 1); else for (const s in h.equipment) if (h.equipment[s] === id) { h.equipment[s] = null; break; }
      Game.forgetItem(h, id); out.found.push(id);
    }
    h.hot = (h.hot || []).filter(x => !out.found.includes(x.id));
    return out;
  };

  // ---------- onde cada coisa se consegue ----------
  // linhas novas nas lojas que já existem (tool: ferramenta; free: o portão da loja não vale para esta linha — o Velho Ossário vende
  // mortalhas pela grade aos vivos, mesmo sem vender o resto)
  D.regionShops.mascareiro.stock.push({ id: 'xc_espelho' });
  D.regionShops.contrabando.stock.push({ id: 'xa_pederneira' });
  D.regionShops.cambio.stock.push({ tool: 'balanca', price: 650 });
  D.regionShops.mortos.stock.push({ tool: 'mortalha', price: 80, free: true });
  D.regionShops.escambo.stock.push({ tool: 'caixa_gelo', cost: { presa: 2, ferro_estrela: 1 } });
  D.regionShops.receptador.stock.push({ tool: 'saco', price: 700 });
  D.regionShops.culto.stock.push({ id: 'xc_solar' });
  // a Anciã e a Fada não têm loja: trocam numa conversa (src/ui/regions.js)
  Game.ELDER_CAL = { price: 1200, cost: { presa: 2 } };
  Game.FAIRY_HOURGLASS = { cost: { po_fada: 3 } };
  Game.buyCalendar = function (state) {
    const h = state.hero, C = Game.ELDER_CAL; if (Game.toolN(h, 'calendario')) return { ok: false, why: 'Você já tem o calendário.' };
    if (h.gold < C.price) return { ok: false, why: `A Anciã pede ${C.price} de ouro.` };
    for (const m in C.cost) if ((h.mats[m] || 0) < C.cost[m]) return { ok: false, why: `Falta ${Game.matLabel(m, C.cost[m] - (h.mats[m] || 0))}.` };
    h.gold -= C.price; for (const m in C.cost) { h.mats[m] -= C.cost[m]; if (!h.mats[m]) delete h.mats[m]; } Game.toolAdd(h, 'calendario'); return { ok: true };
  };
  Game.buyHourglass = function (state) {
    const h = state.hero, C = Game.FAIRY_HOURGLASS; if (Game.toolN(h, 'ampulheta')) return { ok: false, why: 'Você já tem a ampulheta.' };
    for (const m in C.cost) if ((h.mats[m] || 0) < C.cost[m]) return { ok: false, why: `A fada pede ${Game.matLabel(m, C.cost[m])}. Falta ${Game.matLabel(m, C.cost[m] - (h.mats[m] || 0))}.` };
    for (const m in C.cost) { h.mats[m] -= C.cost[m]; if (!h.mats[m]) delete h.mats[m]; } Game.toolAdd(h, 'ampulheta'); return { ok: true };
  };
  // a loja das subregiões aprende a linha de ferramenta (o resto da conta é o de sempre)
  const shop0 = Game.regionShop;
  Game.regionShop = function (state, shopId) {
    const v = shop0(state, shopId); if (!v) return v; const S = D.regionShops[shopId], hero = state.hero;
    v.rows = v.rows.map(row => {
      const e = S.stock[row.key]; if (!e.tool && !e.free) return row;
      const T = e.tool ? D.tools[e.tool] : null, r = Object.assign({}, row, T ? { tool: e.tool, name: T.name, id: null } : {});
      if (e.free) r.free = true;                                   // passa pela grade: a loja trancada vende esta linha a qualquer um
      if (e.free && v.gated) { r.can = true; r.why = ''; }
      if (r.can && e.cost) for (const m in e.cost) if ((hero.mats[m] || 0) < e.cost[m]) { r.can = false; r.why = `Falta ${Game.matLabel(m, e.cost[m] - (hero.mats[m] || 0))}.`; }
      if (r.can && r.price != null && hero.gold < r.price) { r.can = false; r.why = 'Ouro insuficiente.'; }
      if (r.can && T && Game.toolN(hero, e.tool) >= T.max) { r.can = false; r.why = T.max > 1 ? `Você já carrega ${T.max}.` : 'Você já tem.'; }
      return r;
    });
    return v;
  };
  const buy0 = Game.regionBuy;
  Game.regionBuy = function (state, shopId, k) {
    const S = D.regionShops[shopId], e = S && S.stock[k]; if (!e || (!e.tool && !e.free)) return buy0(state, shopId, k);
    const v = Game.regionShop(state, shopId), row = v.rows[k]; if (!row.can) return { ok: false, why: row.why };
    const hero = state.hero;
    if (row.cost) { for (const m in row.cost) hero.mats[m] -= row.cost[m]; for (const m in hero.mats) if (!hero.mats[m]) delete hero.mats[m]; }
    if (row.price) hero.gold -= row.price;
    if (e.tool) { Game.toolAdd(hero, e.tool, 1); return { ok: true, tool: e.tool, shop: S.name }; }
    const it = D.item(e.id); if (it.slot === 'consumable') { hero.inventory[e.id] = (hero.inventory[e.id] || 0) + 1; return { ok: true }; }
    hero.bag.push(e.id); if (!state.codex.items.includes(e.id)) state.codex.items.push(e.id); return { ok: true, shop: S.name };
  };

  // ---------- depois de cada luta ----------
  const afr0 = Game.applyFightResult;
  Game.applyFightResult = function (state, B, foeDef, result, assist) {
    // a mortalha rasga em qualquer luta (a cena da Necrópole já rasga ao começar; aqui é a garantia para lutas de outros caminhos)
    if (foeDef && foeDef.region === 'necropole') Game.shroudTear(state, 'luta');
    const rw = afr0(state, B, foeDef, result, assist);
    if (B && B.p && B.p.flags && B.p.flags.fired) { state.hero.gunEmpty = 1; rw.gunFired = true; }
    return rw;
  };

  // ---------- save ----------
  Game.sanitizeTools = function (out, s) {
    const h = (s && s.hero) || {}, oh = out.hero;
    oh.tools = {}; if (h.tools && typeof h.tools === 'object') for (const id in h.tools) { const T = D.tools[id], n = h.tools[id]; if (T && Number.isInteger(n) && n > 0) oh.tools[id] = Math.min(T.max, n); }
    if (h.toolWeek && typeof h.toolWeek === 'object') { const tw = {}; for (const k of ['cal', 'amp']) if (Number.isInteger(h.toolWeek[k]) && h.toolWeek[k] >= 0) tw[k] = h.toolWeek[k]; if (Object.keys(tw).length) oh.toolWeek = tw; }
    if (h.gunEmpty) oh.gunEmpty = 1;
    oh.hot = Array.isArray(h.hot) ? h.hot.filter(x => x && typeof x.id === 'string' && D.items[x.id] && Number.isInteger(x.d) && x.d >= 0).map(x => ({ id: x.id, d: x.d })).slice(-12) : [];
    const ms = s && s.world && s.world.moonShift; if (Number.isInteger(ms) && ms > 0 && ms < Game.MOON_LEN) out.world.moonShift = ms;
    return out;
  };
  const san0 = Game.sanitize;
  Game.sanitize = function (s) { return Game.sanitizeTools(san0(s), s); };
  // ---------- avisos de primeira vez (src/data/tips.js carrega antes; a tabela só ganha linhas) ----------
  if (D.firstTips) Object.assign(D.firstTips, {
    tools: { icon: 'gear', text: 'Ferramenta nova: ela não ocupa espaço do corpo nem da bolsa. As suas ficam no Inventário, embaixo dos números.', page: 'ferramentas' },
  });
})(typeof window !== 'undefined' ? window : globalThis);
