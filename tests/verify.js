/* Verificações determinísticas do motor (Node, sem navegador): cada regra do jogo com um resultado exato ou uma faixa explicada.
 *   node tests/verify.js            todas as seções (uns segundos)
 *   node tests/verify.js feiticos   só as seções cujo nome contém o texto
 * Sai com código 1 se alguma falhar, e lista o que falhou. As lutas usam sementes fixas: o mesmo código dá sempre o mesmo número.
 * O passeio no navegador (cenas, efeitos, tamanhos de tela) fica em tests/walk.mjs; o equilíbrio (minutos de lutas) em tests/balance.js. */
'use strict';
const fs = require('fs'), path = require('path');
const AoB = require('./load.js'), G = AoB.Game, D = AoB.Data, C = G.Combat;
const bots = require('./bots.js');

let pass = 0; const fails = [];
const only = process.argv[2] || '';
function ok(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail === undefined ? '' : ' → ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)))); }
function section(name, fn) {
  if (only && !name.includes(only)) return;
  const n0 = pass + fails.length, t0 = Date.now();
  try { fn(); } catch (e) { fails.push(`${name}: exceção ${e.message} @ ${(e.stack || '').split('\n')[1]}`); }
  console.log(`${name.padEnd(22)} ${String(pass + fails.length - n0).padStart(3)} verificações  ${Date.now() - t0} ms`);
}

// ---------- ajudantes ----------
// herói pronto para lutar, com feitiços e a barra escolhidos, contra o duelo difícil do dia (sementes fixas)
function duel(spells = [], o = {}) {
  const hs = bots.heroAt(o.style || 'danca', o.L || 10, o.heroSeed || 901), h = hs.hero;
  h.skills = Array.from(new Set(h.skills.concat(spells))); h.loadout = spells.concat(h.loadout).slice(0, 6);
  const foe = o.foe ? o.foe(hs) : G.quickDuels(hs)[2];
  const B = C.create({ hero: G.fighterFromHero(h), foe: G.fighterFromFoe(foe), seed: o.seed || 5, foeDef: foe });
  B.out = []; C.begin(B); C.advance(B);
  return B;
}
// joga uma ação do herói AGORA, com posições e mana forçadas pelo teste (a vez é do herói)
function act(B, id, set = {}) {
  if (set.p !== undefined) B.p.pos = set.p; if (set.e !== undefined) B.e.pos = set.e;
  B.p.mp = 999; B.p.cd = {}; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true;
  return C.act(B, id === 'strike' || id === 'guard' || id === 'hold' ? { type: id, id } : { type: 'skill', id });
}
const bad = f => Object.keys(f.status).filter(id => D.statuses[id] && D.statuses[id].kind === 'bad');
// os cinco covis abertos (a missão de cada um já feita: src/game/unlocks.js), para os testes do covil e da jornada por si
const openCaves = st => { st.world.unlock = {}; for (const id of D.unlockOrder) st.world.unlock[id] = { s: D.unlocks[id].steps.length, got: [], carry: 0, cd: 0 }; return st; };
const iconNames = (() => { const src = fs.readFileSync(path.join(__dirname, '..', 'src/core/icons.js'), 'utf8'); return new Set([...src.matchAll(/^\s{4}([a-z_0-9]+): '/gm)].map(m => m[1])); })();

// ======================================================================================================================
section('dados', () => {
  // toda habilidade aponta para estados que existem; todo ícone usado existe no conjunto de ícones
  for (const id in D.skills) {
    const s = D.skills[id];
    for (const st of (s.status || []).concat(s.self || [])) ok(`habilidade ${id}: estado ${st.id} existe`, !!D.statuses[st.id]);
    ok(`habilidade ${id}: ícone ${s.icon}`, iconNames.has(s.icon), s.icon);
  }
  for (const id in D.statuses) ok(`estado ${id}: ícone ${D.statuses[id].icon}`, iconNames.has(D.statuses[id].icon));
  // tomos: técnicas e feitiços têm preço, item e habilidade; nenhum aparece nas duas listas
  for (const id of D.skillBooks.concat(D.spellBooks)) {
    ok(`tomo ${id}: habilidade`, !!D.skills[id]); ok(`tomo ${id}: preço`, D.bookPrice[id] > 0); ok(`tomo ${id}: item`, !!D.items['book_' + id] && D.items['book_' + id].skill === id);
  }
  ok('técnica e feitiço não se repetem', D.skillBooks.every(id => !D.spellBooks.includes(id)));
  ok('5 feitiços, todos marcados spell', D.spellBooks.length === 5 && D.spellBooks.every(id => D.skills[id].spell));
  // estados que prendem os pés: Enraizado e Gravidade (o motor lê pin, não o id)
  ok('pin: root, grav e net', D.statuses.root.pin && D.statuses.grav.pin && D.statuses.net.pin && Object.keys(D.statuses).filter(id => D.statuses[id].pin).length === 3);
  // redes: cada nó pede nós que existem e ensina habilidades que existem
  for (const L of Object.values(D.lineages)) for (const n of L.nodes) {
    for (const r of n.req || []) ok(`linhagem ${L.id} ${n.id}: requisito ${r}`, L.nodes.some(m => m.id === r));
    if (n.skill) ok(`linhagem ${L.id} ${n.id}: habilidade ${n.skill}`, !!D.skills[n.skill]);
    ok(`linhagem ${L.id} ${n.id}: ícone`, iconNames.has(n.icon), n.icon);
  }
  for (const n of Object.values(D.styleNodes)) { if (n.skill) ok(`estilo ${n.id}: habilidade ${n.skill}`, !!D.skills[n.skill]); for (const r of n.req || []) ok(`estilo ${n.id}: requisito ${r}`, !!D.styleNodes[r]); }
  // rivais com equipamento que existe
  for (const id of D.rivalOrder) { const r = D.rivals[id]; for (const k of ['weapon', 'body', 'head', 'offhand', 'hands', 'legs', 'feet', 'ranged', 'ring']) if (r[k]) ok(`rival ${id}: ${k} ${r[k]}`, !!G.item(r[k])); for (const s of r.skills || []) ok(`rival ${id}: habilidade ${s}`, !!D.skills[s]); }
  for (const id of D.enchantOrder) ok(`encantamento ${id}: ícone`, iconNames.has(D.enchants[id].icon), D.enchants[id].icon);
});

section('determinismo', () => {
  // a mesma semente e o mesmo bot dão a mesma luta, evento por evento
  const run = () => { const st = bots.heroAt('danca', 10, 77), foe = G.quickDuels(st)[1]; const B = bots.fight(st, foe, 'skilled'); return [B.result, B.round, B.p.hp, B.e.hp, B.log.length].join(','); };
  const a = run(), b = run(); ok('mesma semente, mesma luta', a === b, [a, b]);
  // loja: o mesmo dia mostra o mesmo estoque
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' });
  ok('estoque do dia estável', JSON.stringify(G.shopStock(st, 'arcane')) === JSON.stringify(G.shopStock(st, 'arcane')));
});

section('feiticos', () => {
  // ---- Lampejo: de longe aparece colado; de perto vai para a ponta; gasta o turno e deixa Evasão; não pisa em armadilha
  let B = duel(['blink']); let ev = act(B, 'blink', { p: 1, e: 8 });
  ok('Lampejo de longe: colado', B.p.pos === 7 && B.e.pos === 8, [B.p.pos, B.e.pos]);
  ok('Lampejo gasta o turno (sem ação livre) e deixa Evasão', !B.waiting && B.turnOf === 'e' && !ev.some(e => e.t === 'initiative') && !!B.p.status.evade, { w: B.waiting, t: B.turnOf, st: Object.keys(B.p.status) });
  ev = act(B, 'blink', { p: 5, e: 6 }); ok('Lampejo de perto: ponta da pista', B.p.pos === 0, B.p.pos);
  B.p.cd = {}; B.p.pos = 0; B.e.pos = 1; ok('Lampejo na ponta e colado: bloqueado', !C.skillLegal(B, B.p, 'blink').ok);
  B.p.cd = {}; B.p.pos = 1; B.e.pos = 8; B.p.status.root = { turns: 2, stacks: 1 }; ok('Lampejo Enraizado: bloqueado', C.skillLegal(B, B.p, 'blink').why === 'Enraizado'); delete B.p.status.root;
  B.traps = [{ cell: 5, owner: 'e', skill: 'set_trap' }]; const hp0 = B.p.hp; act(B, 'blink', { p: 1, e: 8 });
  ok('Lampejo passa por cima do laço', B.p.pos === 7 && B.p.hp === hp0 && B.traps.length === 1);
  // ---- Poço: puxa até colar, pisa no laço do conjurador, prende (Gravidade) e o preso não anda
  let pulled = null;
  for (let s = 0; s < 20 && !pulled; s++) {
    B = duel(['gravity_well'], { seed: 300 + s }); B.traps = [{ cell: 4, owner: 'p', skill: 'set_trap' }];
    ev = act(B, 'gravity_well', { p: 1, e: 7 }); if (ev.some(e => e.t === 'hit' && e.skill === 'gravity_well')) pulled = { B, ev };
  }
  ok('Poço acerta em 20 tentativas', !!pulled);
  if (pulled) {
    const { B: P, ev: e2 } = pulled;
    ok('Poço: puxado até colar (pára no laço)', e2.some(e => e.t === 'move' && e.kind === 'pull') && e2.some(e => e.t === 'trap_trigger'), e2.filter(e => e.t === 'move').map(e => e.from + '>' + e.to));
    ok('Poço: Gravidade aplicada', !!P.e.status.grav);
    const opts = C.options(P, P.e).filter(o => o.ok).map(o => o.type);
    ok('Gravidade: sem avançar nem recuar', !opts.includes('advance') && !opts.includes('retreat'), opts);
  }
  B = duel(['gravity_well'], { seed: 77 }); B.e.status.root = { turns: 5, stacks: 1 };
  for (let k = 0; k < 10; k++) { ev = act(B, 'gravity_well', { p: 1, e: 7 }); if (ev.some(e => e.t === 'hit')) break; }
  ok('Poço não arranca quem está Enraizado', B.e.pos === 7 && ev.some(e => e.t === 'text' && e.text === 'Enraizado'));
  // ---- Tempestade: +45% por estado ruim, e consome os estados (média de 30 sementes: 2 estados ≈ ×1,9)
  // conta só os estados que deram o bônus: um atordoamento que o próprio golpe aplica (crítico da Dança) fica, como deve
  const storm = (sts, seed) => { const T = duel(['arcane_storm'], { seed }); for (const id of sts) T.e.status[id] = { turns: 3, stacks: 1, power: 0.05 }; const e3 = act(T, 'arcane_storm', { p: 1, e: 6 }); const h = e3.find(e => e.t === 'hit' && e.skill === 'arcane_storm'); return h ? { dmg: h.dmg, left: sts.filter(id => T.e.status[id]) } : null; };
  const a0 = [], a2 = []; let leftover = 0;
  for (let s = 0; s < 30; s++) { const x = storm([], 500 + s), y = storm(['burn', 'slow'], 500 + s); if (x) a0.push(x.dmg); if (y) { a2.push(y.dmg); leftover += y.left.length; } }
  const avg = a => a.reduce((p, q) => p + q, 0) / Math.max(1, a.length), ratio = avg(a2) / avg(a0);
  ok('Tempestade: 2 estados dão ×1,6 a ×2,2', ratio > 1.6 && ratio < 2.2, ratio.toFixed(2));
  ok('Tempestade: consome os estados', leftover === 0, leftover);
  // ---- Âncora: no 2º turno a vida volta ao ponto marcado (teto 35% da vida máxima)
  B = duel(['time_anchor'], { seed: 31 }); act(B, 'time_anchor'); const mark = B.p.status.anchor && B.p.status.anchor.amount;
  ok('Âncora marca a vida', mark === B.p.hp, [mark, B.p.hp]);
  B.p.hp = Math.round(B.p.d.hpMax * 0.4); let back = null; const look = es => { const a = es.find(e => e.t === 'ench' && e.id === 'ancora'); if (a && !back) back = a.n; };
  look(C.advance(B)); for (let k = 0; k < 6 && back === null && !B.over; k++) look(C.step(B, { type: 'guard', id: 'guard' }));
  ok('Âncora devolve vida, até 35%', back > 0 && back <= Math.round(B.p.d.hpMax * 0.35), back);
  // ---- Imagem: 2 imagens; cada golpe pode acertar uma (2/3, depois 1/2); some quando acabam
  let absorbed = 0, through = 0;
  for (let s = 0; s < 12; s++) {
    B = duel(['mirror_image'], { seed: 40 + s }); B.e.mind = null; act(B, 'mirror_image');        // mind null: só o instinto (quem pensa espera a Imagem passar)
    if (s === 0) ok('Imagem: 2 imagens por 5 turnos', B.p.status.mirror.stacks === 2 && B.p.status.mirror.turns === 5, B.p.status.mirror);
    const tap = es => { absorbed += es.filter(e => e.t === 'ench' && e.id === 'espelho').length; through += es.filter(e => e.t === 'hit' && e.dst === 'p' && !e.dot).length; };
    tap(C.advance(B)); for (let k = 0; k < 4 && !B.over && B.p.status.mirror; k++) tap(C.step(B, { type: 'guard', id: 'guard' }));
  }
  ok('Imagem absorve golpes (e nem todos)', absorbed >= 6 && through >= 1, { absorbed, through });
});

section('ia', () => {
  // rival com feitiço: usa na hora certa (sem feitiço, nada muda: tests/bots.js idêntico)
  const withSkills = (skills, weapon) => o => { const f = G.quickDuels(o)[2]; return Object.assign({}, f, { skills, weapon: weapon || f.weapon }); };
  let B = duel([], { foe: withSkills(['blink'], 'w_sword_1') }); B.p.pos = 1; B.e.pos = 8; B.e.mp = 99;
  ok('IA corpo a corpo longe: Lampejo', G.AI.choose(B, B.e).id === 'blink', G.AI.choose(B, B.e));
  B = duel([], { foe: withSkills(['mirror_image']) }); B.e.mp = 99; B.p.charging = { skill: 'power_strike' }; B.p.pos = 4; B.e.pos = 5;
  { const a = G.AI.choose(B, B.e); ok('IA vê golpe carregando: Imagem (ou sai do alcance)', a.id === 'mirror_image' || a.type === 'retreat', a); }
  B = duel([], { foe: withSkills(['arcane_storm'], 'w_staff_1') }); B.e.mp = 99; B.p.pos = 1; B.e.pos = 6; B.p.status.burn = { turns: 3, stacks: 1 }; B.p.status.slow = { turns: 2, stacks: 1 };
  ok('IA com 2 estados no alvo: Tempestade', G.AI.choose(B, B.e).id === 'arcane_storm', G.AI.choose(B, B.e));
});

section('loja', () => {
  // um feitiço por dia no Mercado Arcano, nunca um que o herói já sabe; os 3 tomos de técnica não mudaram
  const st = G.newHero({ name: 'T', origin: 'elfo', styleId: 'danca' }); st.hero.level = 6;
  let ones = 0;
  for (let d = 1; d <= 12; d++) { st.world.day = d; const s = G.shopStock(st, 'arcane'), sp = s.filter(x => D.spellBooks.includes(D.items[x.id].skill)), bk = s.filter(x => D.skillBooks.includes(D.items[x.id].skill)); if (sp.length === 1) ones++; ok(`dia ${d}: até 3 técnicas`, bk.length <= 3, bk.length); }
  ok('feitiço do dia em todos os 12 dias', ones === 12, ones);
  st.hero.skills = st.hero.skills.concat(D.spellBooks);
  ok('sabendo todos, nenhum feitiço à venda', [1, 2, 3].every(d => { st.world.day = d; return !G.shopStock(st, 'arcane').some(x => D.spellBooks.includes(D.items[x.id].skill)); }));
  // comprar o tomo ensina e põe na barra se houver espaço
  const s2 = G.newHero({ name: 'U', origin: 'humano', styleId: 'danca' }); s2.hero.gold = 5000;
  ok('tomo ensina o feitiço', G.learnBook(s2.hero, 'blink') && s2.hero.skills.includes('blink') && G.loadoutOf(s2.hero).includes('blink'));
});

section('floresta', () => {
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.time = 12;
  const sap = G.forestSap(st); ok('seiva do dia: 3 pontos', sap.length === 3, sap.length);
  const s0 = sap[0]; ok('colher uma vez só', G.takeSap(st, s0.i) && !G.takeSap(st, s0.i) && st.hero.mats.seiva === 1 && G.forestSap(st).length === 2);
  const day = G.forestFoes(st); ok('de dia: 2 caçadores', day.length === 2 && day.every(f => f.creature === 'cacador' && f.place === 'forest'), day.map(f => f.creature));
  st.world.time = 23; const night = G.forestFoes(st); ok('à noite: 2 vultos corrompidos', night.length === 2 && night.every(f => f.creature === 'corrompido'));
  const n2 = night[1].name; G.beatForestFoe(st, night[0].id); ok('vencer um não renomeia o outro', G.forestFoes(st)[0].name === n2);
  st.world.day++; st.world.time = 2; ok('depois da meia-noite, a mesma noite', G.forestFoes(st).length === 1);
  ok('Coração pede nível 8', /nível 8/.test(G.canFaceHeart(st).why));
  st.hero.level = 8; ok('Coração pede seiva', /Seiva/.test(G.canFaceHeart(st).why)); G.addMat(st.hero, 'seiva', 5);
  ok('Coração liberado', G.canFaceHeart(st).ok);
  const hf = G.heartFoe(st); ok('O Corrompido: chefe com fase', hf.champion && hf.heart && hf.phases && hf.phases.length >= 1);
  ok('vencer o Coração gasta a seiva', G.winHeart(st) && (st.hero.mats.seiva || 0) === 0 && !G.canFaceHeart(st).ok);
  ok('escolher: Sombras', G.chooseHeart(st, 'sombras') && st.hero.lineage === 'sombras' && st.hero.linPoints === 2 && st.hero.look.shade);
  ok('bênção sem presas: não', !G.canBless(st).ok); G.addMat(st.hero, 'presa', 3);
  ok('bênção: 2 presas, 3 lutas', G.bless(st) && st.hero.blessed === 3 && st.hero.mats.presa === 1);
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save guarda linhagem, bênção e floresta', sv.hero.lineage === 'sombras' && sv.hero.blessed === 3 && sv.hero.look.shade && JSON.stringify(sv.world.forest) === JSON.stringify(st.world.forest));
});

section('linhagens', () => {
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.time = 12;
  ok('rito pede nível', /nível/.test(G.canStartRite(st, 'luz').why || ''));
  st.hero.level = G.RITE_LEVEL; G.addMat(st.hero, 'ess_vamp', 8);
  ok('a Vigília começa a qualquer hora (espera o anoitecer no templo); Sangue só à noite', G.canStartRite(st, 'luz').ok && !G.canStartRite(st, 'sangue').ok);
  st.world.time = 22; ok('à noite os dois ritos abrem', G.canStartRite(st, 'sangue').ok && G.canStartRite(st, 'luz').ok);
  const foe = G.riteFoe(st, 'sangue'); ok('o Conde', foe.name === 'Conde Valdric' && foe.creature === 'vampiro' && foe.grant === 'sangue');
  ok('rito em lugar próprio: cripta (Sangue) e templo (Luz)', foe.place === 'crypt' && G.riteFoe(st, 'luz').place === 'temple');
  G.grantLineage(st, 'sangue'); const h = st.hero;
  ok('rito concede linhagem, 2 pontos e gasta as essências', h.lineage === 'sangue' && h.linPoints === 2 && (h.mats.ess_vamp || 0) === 0 && h.look.vamp);
  ok('nó sem requisito: não aprende', !G.learnLinNode(h, 'sg_4'));
  ok('nó de entrada: aprende', G.learnLinNode(h, 'sg_1') && G.linNodeState(h, 'sg_1') === 'learned');
  G.gainXp(h, 1e6); for (const n of D.lineages.sangue.nodes) G.learnLinNode(h, n.id);
  ok('rede completa', h.linNodes.length === D.lineages.sangue.nodes.length, h.linNodes);
  ok('habilidades da linhagem na lista', ['v_bite', 'v_pact', 'v_swarm'].every(s => G.knownSkills(h).includes(s)));
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save guarda a rede', sv.hero.lineage === 'sangue' && sv.hero.linNodes.length === h.linNodes.length && sv.hero.linPoints === h.linPoints);
  // cada linhagem dá regra de combate no lutador
  for (const lin of D.lineageOrder) { const s = G.newHero({ name: 'L', origin: 'humano', styleId: 'danca' }); s.hero.lineage = lin; s.hero.linNodes = []; const f = G.fighterFromHero(s.hero); ok(`linhagem ${lin}: regra no lutador`, f.d.rules.some(r => r.id === 'ln_' + lin), f.d.rules.map(r => r.id)); }
});

section('vampiros', () => {
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' });
  st.world.time = 12; ok('de dia: nenhum vampiro', G.nightVampires(st).length === 0);
  st.world.time = 22; const v = G.nightVampires(st);
  ok('à noite: vampiros na rua', v.length >= 1 && v.every(f => f.creature === 'vampiro' && f.place === 'street'), v.map(f => f.place));
  G.beatVampire(st, v[0].id); ok('vencido some da noite', !G.nightVampires(st).some(f => f.id === v[0].id));
  const f = G.fighterFromFoe(v[1] || v[0]); ok('vampiro tem a regra da Sede e Névoa', f.d.rules.some(r => r.id === 'cr_vampiro'));
});

section('encantamentos', () => {
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); const h = st.hero; h.gold = 99999;
  for (const m in D.mats) G.addMat(h, m, 20);
  const w = h.equipment.weapon; ok('herói começa com arma', !!w, w);
  ok('armadura não se encanta', !G.canEnchant(st, h.equipment.body || 'b_light_0', 'fogo').ok);
  const first = D.enchantOrder.find(id => G.canEnchant(st, w, id).ok);
  ok('algum encantamento liberado na liga 0', !!first);
  if (first) {
    const g0 = h.gold; ok('encantar cobra e grava', G.enchant(st, w, first) && h.gold < g0 && G.enchantOf(h, w) === first);
    ok('o mesmo de novo: não', !G.canEnchant(st, w, first).ok);
    const f = G.fighterFromHero(h); ok('o lutador leva o encantamento', f.enchant === first, f.enchant);
    const sv = G.sanitize(JSON.parse(JSON.stringify(st))); ok('save guarda o encantamento', G.enchantOf(sv.hero, w) === first);
  }
  // pedido do jogador: "Você deve poder fazer ligas mesmo se passar o nível delas, estou bloqueado de fazer encantamentos das
  // sombras só pq cheguei no nível 60 antes de fazer a liga élfica". A força conta, não a ordem.
  const mk = (lvl, porto) => { const s2 = G.newHero({ name: 'Rena', origin: 'humano', styleId: 'danca' }); s2.hero.level = lvl; s2.hero.gold = 99999;
    for (const m in D.mats) G.addMat(s2.hero, m, 20); if (porto) for (const i of D.cityLeagues.porto.divs) for (const id of G.divRivals(i)) s2.ladder.defeated.push(id); return s2; };
  const s60 = mk(60, false), s15 = mk(15, false), s60p = mk(60, true), w60 = s60.hero.equipment.weapon;
  ok('nível 60 sem liga nenhuma: o arcanista faz o Pacto Sombrio e a Bênção Solar (a divisão ainda é a Areia)', G.unlockedDiv(s60) === 0 && G.canEnchant(s60, w60, 'profano').ok && G.canEnchant(s60, w60, 'sagrado').ok);
  const c15 = G.canEnchant(s15, s15.hero.equipment.weapon, 'profano');
  ok('nível 15 sem a Clareira: o Pacto espera, e o motivo diz a divisão OU o nível', !c15.ok && /Raiz/.test(c15.why) && /nível 20/.test(c15.why), c15.why);
  ok('nível 60 com a coroa do Porto: a Raiz abre (liga nunca tranca por nível alto) e os 3 rivais estão de pé para lutar',
    G.divGate(s60p, 3).ok && G.divRivals(3).filter(id => G.rivalState(s60p, id) === 'open').length === 3);
  ok('arena: acima do nível o chip diz "liga aberta" (sem cadeado)', /Acima do nível: liga aberta/.test(fs.readFileSync(path.join(__dirname, '..', 'src/ui/sheet.js'), 'utf8')));
});

section('equipamento', () => {
  // dados: 4 luvas, 3 pernas, 3 botas e 4 arremessos (5 níveis cada) e 6 anéis (os 5 de feitiço e o do Imperador); toda peça de verbo tem regra com texto e ícone que existe
  // as peças de subregião (excl, src/game/regions.js) ficam fora da conta: são um catálogo à parte, com seção própria
  const all = Object.values(D.items).filter(i => !i.excl), by = sl => all.filter(i => i.slot === sl);
  ok('luvas 4×5', by('hands').length === 20, by('hands').length); ok('pernas 3×5', by('legs').length === 15); ok('botas 3×5', by('feet').length === 15);
  ok('arremesso 4×5', by('ranged').length === 20); ok('anéis 6', by('ring').length === 6);
  for (const i of all.filter(i => ['hands', 'legs', 'feet', 'ring'].includes(i.slot))) {
    const r = G.ITEM_RULES[i.rule], txt = r ? (typeof r.desc === 'function' ? r.desc(i.tier) : r.desc) : '';
    ok(`${i.id}: regra ${i.rule} com texto`, !!r && txt.length > 10); ok(`${i.id}: ícone ${i.icon}`, iconNames.has(i.icon));
  }
  for (const i of by('ranged')) ok(`${i.id}: ícone ${i.icon}`, iconNames.has(i.icon));
  // o item leva a regra até o lutador: cada chave de mods(t) chega somada em d.m (a regra tem força pelo nível da peça)
  // herói de prova com espada (os testes desta seção foram medidos com ela; a Dança dos bots passou a usar a adaga)
  const base = (h => { h.equipment.weapon = 'w_sword_1'; return h; })(bots.heroAt('danca', 10, 901).hero), F = eq => { const h = JSON.parse(JSON.stringify(base)); Object.assign(h.equipment, eq); return G.fighterFromHero(h); }, f0 = F({});
  for (const i of all.filter(i => ['hands', 'legs', 'feet', 'ring'].includes(i.slot) && (i.tier === 2 || i.slot === 'ring'))) {
    const def = G.ITEM_RULES[i.rule], mm = typeof def.mods === 'function' ? def.mods(i.tier) : def.mods, f = F({ [i.slot]: i.id });
    ok(`${i.id}: mods chegam ao lutador`, Object.keys(mm).every(k => Math.abs(f.d.m[k] - (f0.d.m[k] + mm[k])) < 1e-9), Object.keys(mm).map(k => [k, f0.d.m[k], f.d.m[k], mm[k]]));
  }
  // metal segura um pouco e pesa nas pernas e pés (−1 de esquiva cada); couro não muda armadura nem esquiva
  const fm = F({ hands: 'lu_manoplas_2', legs: 'gr_grevas_2', feet: 'bo_cravadas_2' }), fl = F({ hands: 'lu_esgrima_2', legs: 'gr_calcas_2', feet: 'bo_areia_2' });
  ok('metal soma armadura', fm.d.def > f0.d.def, [f0.d.def, fm.d.def]); ok('metal nas pernas e pés: −2 de esquiva', Math.abs((f0.d.dodge - fm.d.dodge) - 2) < 1e-9, [f0.d.dodge, fm.d.dodge]);
  ok('couro: mesma armadura e esquiva', fl.d.def === f0.d.def && fl.d.dodge === f0.d.dodge);
  ok('Passo Largo: avançar anda 1 a mais', F({ feet: 'bo_sandalias_2' }).d.moveAdv === f0.d.moveAdv + 1);
  // pernas no boneco (pedido: "as grevas/calça ficam invisíveis nos personagens"): a greva era a MESMA placa lisa que a armadura média/pesada já
  // pinta na canela — comprar grevas não mudava nada — e o bronze do nível 0 sumia na pele. Os pixels estão nas fotos (walk); aqui, a receita
  { const src = fs.readFileSync(path.join(__dirname, '..', 'src/render/body.js'), 'utf8'), gl = fs.readFileSync(path.join(__dirname, '..', 'src/render/gladiator.js'), 'utf8');
    ok('pernas: a peça chega ao boneco (o desenho vem do item, o nível dá o metal)', /legs: pc\(equip\.legs\)/.test(gl) && ['gr_calcas_0', 'gr_grevas_2', 'gr_saiote_4'].every(id => ['leather', 'metal', 'skirt'].includes(D.item(id).art)));
    ok('pernas: o boneco do rival (luta) também leva a peça', G.fighterFromFoe(D.rivals.thalassa).equip.legs === 'gr_grevas_1');
    ok('grevas: desenho próprio (joelheira, forro de couro, correias), não a caneleira lisa da armadura', /function greave\(/.test(src) && /function kneeCop\(/.test(src) && /Lg\.look === 'metal'\) greave\(/.test(src) && !/Lg\.look === 'metal'\) plateSeg\(/.test(src));
    ok('grevas: a joelheira também na peça da coxa (a cúpula fica inteira)', /legs\.look === 'metal'\) kneeCop\(/.test(src));
    ok('saiote: tiras sobre forro escuro (o vão desenha cada tira em qualquer pele)', /function pteruges[\s\S]{0,600}GLOVE_D/.test(src));
    ok('cada combinação de peça das pernas é um atlas próprio (trocar a peça repinta o corpo)', /gk\(gear\.legs\)/.test(src)); }

  // arremesso: botão próprio, conta por luta, volta cheio na luta seguinte; as luvas de arremessador somam arremessos e alcance
  const foeOf = id => G.fighterFromFoe(D.rivals[id]);
  const fight = (eq, foeId = 'thorin', seed = 5) => { const B = C.create({ hero: F(eq), foe: foeOf(foeId), seed, foeDef: D.rivals[foeId] }); B.out = []; C.begin(B); C.advance(B); return B; };
  const now = (B, a, pos) => { if (pos) { B.p.pos = pos[0]; B.e.pos = pos[1]; } B.p.mp = 999; B.p.cd = {}; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; return C.act(B, a); };
  const T = { type: 'throw', id: 'throw' };
  const th = F({ ranged: 'ar_dardos_2', hands: 'lu_tiro_2' });
  ok('dardos 2 + luvas de arremessador (+2 no nível 2) e +1 de alcance', th.d.thr.uses === 4 && th.d.thr.range[1] === 6, th.d.thr);
  let B = fight({ ranged: 'ar_dardos_2', hands: 'lu_tiro_2' });
  ok('a luta começa com os arremessos cheios', B.p.throws === 4);
  ok('opção de arremesso existe', C.options(B, B.p).some(o => o.type === 'throw'));
  B.p.pos = 4; B.e.pos = 5; ok('dardo colado: fora de alcance (mínimo 2)', !C.throwLegal(B, B.p).ok);
  now(B, T, [3, 6]); ok('arremessar gasta um', B.p.throws === 3);
  B.p.throws = 0; B.p.pos = 3; B.e.pos = 6; ok('sem arremessos: ilegal', !C.throwLegal(B, B.p).ok);
  ok('sem peça de arremesso: sem opção', !C.options(fight({}), fight({}).p).some(o => o.type === 'throw'));
  ok('na luta seguinte voltam cheios', fight({ ranged: 'ar_dardos_2', hands: 'lu_tiro_2' }).p.throws === 4);
  // o arremesso não leva a regra da espada (Thorin com espada e escudo: a regra/encantamento da arma não dispara no pilo)
  const evs = []; for (let s = 1; s <= 12; s++) { const b = fight({ weapon: 'w_sword_2', ranged: 'ar_dardos_2' }, 'thorin', s); evs.push(...now(b, T, [3, 6])); }
  ok('pilo não usa regra de arma', !evs.some(e => e.t === 'ench' && e.id === (D.items.w_sword_2.rule || 'x')));
  // rede: quase sem dano, mas prende os pés (Enredado: não anda) — e as botas cravadas encurtam o que prende
  let net = 0, held = 0, short = 0;
  for (let s = 1; s <= 30; s++) {
    const b = fight({ ranged: 'ar_rede_2' }, 'thorin', s); now(b, T, [4, 6]);
    if (b.e.status.net) { net++; const op = C.options(b, b.e); if (!op.find(o => o.type === 'advance').ok && !op.find(o => o.type === 'retreat').ok && op.find(o => o.type === 'advance').why === 'Enredado') held++; }
    const b2 = fight({ ranged: 'ar_rede_2' }, 'dagna', s); now(b2, T, [4, 6]); if (b2.e.status.net && b2.e.status.net.turns === 1) short++;
  }
  ok('rede prende quase sempre (acerto, não chance de estado)', net >= 24, net); ok('enredado não avança nem recua', held === net, [held, net]);
  ok('Chão Firme (Dagna, botas cravadas): a rede dura 1 turno a menos', short >= 20, short);

  // cada regra numa troca real (mesma semente, com e sem a peça)
  const dmgOn = (eq, set) => { const b = fight(eq, 'thorin', 7); set && set(b); const hp = b.e.hp; const ev = now(b, { type: 'strike', id: 'strike' }, [4, 5]); return { d: hp - b.e.hp, ev, b }; };
  // Na Brecha: o rival carregando um golpe pesado leva o golpe comum sem esquivar e com mais dano (mesma semente, com e sem)
  const charge = b => { b.e.charging = { skill: 'h_cleave' }; b.e.d.dodge = 95; };
  const br0 = dmgOn({}, b => { b.e.charging = { skill: 'h_cleave' }; }), br1 = dmgOn({ hands: 'lu_manoplas_4' }, b => { b.e.charging = { skill: 'h_cleave' }; });
  ok('Na Brecha: mais dano em quem está carregando', br1.d > br0.d * 1.3 && br1.ev.some(e => e.t === 'ench' && e.id === 'brecha'), [br0.d, br1.d]);
  let sureHits = 0, plainHits = 0;
  for (let s = 1; s <= 30; s++) {
    const w = fight({ hands: 'lu_manoplas_2' }, 'thorin', s); charge(w); const h0 = w.e.hp; now(w, { type: 'strike', id: 'strike' }, [4, 5]); if (w.e.hp < h0) sureHits++;
    const n = fight({}, 'thorin', s); charge(n); const h1 = n.e.hp; now(n, { type: 'strike', id: 'strike' }, [4, 5]); if (n.e.hp < h1) plainHits++;
  }
  ok('Na Brecha: o golpe não erra (mesmo contra esquiva alta)', sureHits === 30 && plainHits < 30, [sureHits, plainHits]);
  const nb = dmgOn({ hands: 'lu_manoplas_4' }, null);
  ok('Na Brecha só vale contra quem está carregando ou Exposto', !nb.ev.some(e => e.t === 'ench' && e.id === 'brecha'));
  const ex = dmgOn({ hands: 'lu_manoplas_4' }, b => { b.e.status.exposed = { turns: 2 }; });
  ok('Na Brecha castiga quem ficou Exposto depois do pesado', ex.ev.some(e => e.t === 'ench' && e.id === 'brecha'));
  const pa = dmgOn({}, b => { b.e.guard = true; b.e.d.m.parry = 1; });
  ok('Aparar: o golpe guardado escorrega e quem atacou fica Exposto', pa.d === 0 && pa.b.p.status.exposed && pa.ev.some(e => e.t === 'ench' && e.id === 'aparo'), [pa.d, Object.keys(pa.b.p.status)]);
  const hop = dmgOn({}, b => { b.p.d.m.hop = 1; });
  ok('Bater e Sair: depois do golpe, recua 1 casa sozinho', hop.b.p.pos === 3 && hop.ev.some(e => e.t === 'ench' && e.id === 'hop'), hop.b.p.pos);
  const hd = dmgOn({ weapon: 'w_dagger_2' }, b => { b.p.d.m.hop = 1; });
  ok('Bater e Sair não tira a adaga do próprio alcance', hd.b.p.pos === 4 && !hd.ev.some(e => e.t === 'ench' && e.id === 'hop'), hd.b.p.pos);
  const fa = fight({ legs: 'gr_grevas_2' }); const fev = now(fa, { type: 'hold', id: 'hold' }, [3, 6]);
  ok('Falange: segurar posição também guarda', fa.p.guard && fev.some(e => e.t === 'ench' && e.id === 'falange'));
  const pr = fight({ hands: 'lu_esgrima_2' }); now(pr, { type: 'hold', id: 'hold' }, [3, 6]); ok('Golpe Preparado: segurar arma o próximo golpe', pr.p.flags.primed === true);
  const im = fight({ legs: 'gr_calcas_4' }); now(im, { type: 'advance', id: 'advance' }, [3, 6]); const imv = now(im, { type: 'strike', id: 'strike' }, [4, 5]);
  ok('Impulso: avançar e golpear soma dano', imv.some(e => e.t === 'ench' && e.id === 'impulso'));
  // anéis: Eco (1º feitiço grátis), Maré (segurar dá o triplo de mana), Sangue (paga com vida o que falta), Estrela (+2 de alcance), Juramento
  const spell = (eq, o = {}) => { const b = fight(eq); b.p.skills = b.p.skills.concat('fireball'); b.p.mp = o.mp === undefined ? 50 : o.mp; b.p.cd = {}; b.p.pos = 3; b.e.pos = 6; b.turnOf = 'p'; b.turnStarted = true; b.waiting = true; return b; };
  let b1 = spell({ ring: 'an_eco' }); C.act(b1, { type: 'skill', id: 'fireball' }); ok('Eco: o primeiro feitiço não gasta mana', b1.p.mp === 50, b1.p.mp);
  b1.p.cd = {}; b1.turnOf = 'p'; b1.turnStarted = true; b1.waiting = true; const mp1 = b1.p.mp; C.act(b1, { type: 'skill', id: 'fireball' }); ok('Eco: o segundo gasta', b1.p.mp < mp1, [mp1, b1.p.mp]);
  const mh = eq => { const b = spell(eq, { mp: 0 }); C.act(b, { type: 'hold', id: 'hold' }); return b.p.mp; };
  ok('Maré: segurar dá o triplo de mana', Math.abs(mh({ ring: 'an_mare' }) - 3 * mh({})) < 1e-6, [mh({}), mh({ ring: 'an_mare' })]);
  const bs = spell({ ring: 'an_sangue' }, { mp: 0 }), bn = spell({}, { mp: 0 });
  ok('Sem o Anel de Sangue, sem mana não lança', !C.skillLegal(bn, bn.p, 'fireball').ok);
  const hp0 = bs.p.hp; ok('Com ele, lança', C.skillLegal(bs, bs.p, 'fireball').ok); C.act(bs, { type: 'skill', id: 'fireball' }); ok('e paga em vida (2 por ponto de mana)', hp0 - bs.p.hp === 2 * D.skills.fireball.cost.mp, hp0 - bs.p.hp);
  ok('Estrela Distante: +2 no alcance do feitiço', C.skillRange(F({ ring: 'an_estrela' }), D.skills.fireball)[1] === C.skillRange(f0, D.skills.fireball)[1] + 2);
  ok('Estrela não muda golpe de arma', C.skillRange(F({ ring: 'an_estrela' }), D.skills.power_strike).join() === C.skillRange(f0, D.skills.power_strike).join());
  const jb = spell({ ring: 'an_juramento' }); C.act(jb, { type: 'skill', id: 'fireball' }); ok('Juramento: feitiço deixa o golpe jurado', jb.p.flags.oath === 1);
  const jv = now(jb, { type: 'strike', id: 'strike' }, [4, 5]); ok('o golpe cumpre o juramento', jb.p.flags.oath === 0 && jv.some(e => e.t === 'ench' && e.id === 'juramento' && e.n === 0));

  // save: espaços novos existem em save antigo (null), id estranho e id de outro espaço saem, o resto fica
  const st = G.newHero({ name: 'S', origin: 'humano', styleId: 'danca' }), old = JSON.parse(JSON.stringify(st));
  for (const k of ['hands', 'legs', 'feet', 'ranged', 'ring']) delete old.hero.equipment[k];
  const sv = G.sanitize(old); ok('save antigo: os 5 espaços novos aparecem vazios', ['hands', 'legs', 'feet', 'ranged', 'ring'].every(k => sv.hero.equipment[k] === null));
  const odd = JSON.parse(JSON.stringify(st)); Object.assign(odd.hero.equipment, { hands: 'nao_existe', legs: 'w_sword_1', feet: 'bo_areia_2', ranged: 'ar_rede_1', ring: 'lu_tiro_1' });
  const so = G.sanitize(odd).hero.equipment; ok('save editado: só o que é do espaço fica', so.hands === null && so.legs === null && so.feet === 'bo_areia_2' && so.ranged === 'ar_rede_1' && so.ring === null, so);
  // lojas: armaria vende luvas, pernas e botas; ferraria, arremesso; mercado arcano, um anel; o mesmo dia dá o mesmo estoque
  const ls = G.newHero({ name: 'L', origin: 'humano', styleId: 'danca' }); ls.hero.level = 10; ls.world.day = 4;
  const slots = k => G.shopStock(ls, k).map(x => D.items[x.id] && D.items[x.id].slot);
  ok('armaria: luvas, pernas e botas', ['hands', 'legs', 'feet'].every(sl => slots('armorer').includes(sl)), slots('armorer'));
  ok('ferraria: arremesso', slots('smith').includes('ranged')); ok('mercado arcano: anel', slots('arcane').includes('ring'), slots('arcane'));
  ok('estoque do dia é fixo', JSON.stringify(G.shopStock(ls, 'armorer')) === JSON.stringify(G.shopStock(ls, 'armorer')));
  // rivais: Vex joga rede, Cassius lança dois pilos
  ok('Vex: rede', foeOf('vex').d.thr && foeOf('vex').d.thr.kind === 'rede'); ok('Cassius: 2 pilos', foeOf('cassius').d.thr && foeOf('cassius').d.thr.uses === 2);
});

section('runas', () => {
  // dados: cada runa tem nome, ícone, verbo, texto para os 3 graus e a regra de combate com o mesmo id
  for (const id of D.runeOrder) {
    const R = D.runes[id];
    ok(`runa ${id}: regra ru_${id}`, !!G.ITEM_RULES['ru_' + id]); ok(`runa ${id}: ícone ${R.icon}`, iconNames.has(R.icon));
    ok(`runa ${id}: texto nos 3 graus`, [0, 1, 2].every(g => R.desc(g).length > 30) && R.desc(0) !== R.desc(2), R.desc(0));
    ok(`runa ${id}: números nos 3 graus`, D.runeNums[id].length === 3 && D.runeNums[id][0] < D.runeNums[id][2]);
  }
  ok('quatro anãs e quatro élficas', D.runeOrder.filter(id => D.runes[id].culture === 'anao').length === 4 && D.runeOrder.filter(id => D.runes[id].culture === 'elfo').length === 4);
  for (const k of ['tired', 'burden']) ok(`estado ${k}: ícone`, iconNames.has(D.statuses[k].icon));

  // lutas: o rival leva a runa (def.runes), o herói bate; a mesma semente com e sem a runa
  const base = bots.heroAt('danca', 10, 901).hero;
  const H = (eq = {}, runes = {}) => { const h = JSON.parse(JSON.stringify(base)); Object.assign(h.equipment, eq); h.runes = runes; return h; };
  const foe = (id, runes) => Object.assign({}, D.rivals[id], { runes: runes || [] });
  const fight = (h, fd, seed = 5) => { const B = C.create({ hero: G.fighterFromHero(h), foe: G.fighterFromFoe(fd), seed, foeDef: fd }); B.out = []; C.begin(B); C.advance(B); return B; };
  const now = (B, a, pos) => { if (pos) { B.p.pos = pos[0]; B.e.pos = pos[1]; } B.p.mp = 999; B.p.cd = {}; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; return C.act(B, a); };
  const S = { type: 'strike', id: 'strike' }, ench = (ev, id) => ev.filter(e => e.t === 'ench' && e.id === 'ru_' + id);

  // Cerco: golpe que bate na guarda cansa quem bateu (até 3) e o cansado tira menos
  let b = fight(H(), foe('thorin', [{ id: 'cerco', g: 2 }])); b.e.guard = true;
  let ev = now(b, S, [4, 5]);
  ok('Cerco: bater na guarda dá Cansaço', b.p.status.tired && b.p.status.tired.stacks === 1 && ench(ev, 'cerco').length === 1, b.p.status.tired);
  for (let i = 0; i < 4; i++) { b.e.guard = true; if (!b.over) now(b, S, [4, 5]); }
  ok('Cerco: até 3 de Cansaço', b.p.status.tired && b.p.status.tired.stacks === 3);
  const tiredHit = (st) => { const x = fight(H(), foe('thorin')); if (st) x.p.status.tired = { turns: 99, stacks: 3, power: 0.1 }; const h0 = x.e.hp; now(x, S, [4, 5]); return h0 - x.e.hp; };
  ok('Cerco: cansado (3 × 10%) bate ~30% menos', tiredHit(true) < tiredHit(false) * 0.8, [tiredHit(false), tiredHit(true)]);
  b = fight(H(), foe('thorin')); b.e.guard = true; now(b, S, [4, 5]); ok('sem a runa, guarda não cansa', !b.p.status.tired);

  // Crisol: o sangramento volta para quem causou (g → 1/2/3 vezes por luta); estado sem origem pega normal
  b = fight(H(), foe('thorin', [{ id: 'crisol', g: 1 }]));
  b.out = []; b.addStatus(b.e, 'bleed', 3, { power: 0.05, src: b.p }); b.addStatus(b.e, 'burn', 3, { power: 0.05, src: b.p }); b.addStatus(b.e, 'poison', 3, { power: 0.03, src: b.p });
  ok('Crisol II: duas voltam, a terceira pega', b.p.status.bleed && b.p.status.burn && !b.e.status.bleed && !b.e.status.burn && b.e.status.poison && b.e.flags.crisol === 2, [Object.keys(b.p.status), Object.keys(b.e.status)]);
  b = fight(H(), foe('thorin', [{ id: 'crisol', g: 2 }])); b.addStatus(b.e, 'bleed', 3, { power: 0.05 });
  ok('Crisol: sem quem causou, pega normal', b.e.status.bleed && !b.p.status.bleed);
  b = fight(H(), foe('thorin', [{ id: 'crisol', g: 2 }])); b.addStatus(b.e, 'slow', 2, { src: b.p });
  ok('Crisol: só sangramento, queimadura e veneno', b.e.status.slow && !b.p.status.slow);

  // Mente de Pedra: com mais de meia mana, parte do golpe sai da mana (e nunca abaixo da metade)
  const mind = (runes) => { const x = fight(H(), foe('nyx', runes)); x.e.mp = x.e.d.mpMax; const h0 = x.e.hp, m0 = x.e.mp; const e2 = now(x, S, [4, 5]); return { hp: h0 - x.e.hp, mp: m0 - x.e.mp, ev: e2, x }; };
  const m0 = mind(), m2 = mind([{ id: 'mente', g: 2 }]);
  ok('Mente de Pedra: menos vida, mais mana gasta', m2.hp < m0.hp && m2.mp > 0 && ench(m2.ev, 'mente').length === 1, [m0.hp, m2.hp, m2.mp]);
  b = fight(H(), foe('nyx', [{ id: 'mente', g: 2 }])); b.e.mp = b.e.d.mpMax * 0.5; const h5 = b.e.hp; now(b, S, [4, 5]);
  ok('Mente de Pedra: com meia mana ou menos, nada muda', b.e.mp === b.e.d.mpMax * 0.5 && b.e.hp < h5);

  // Fardo: crítico ou pesado vira parcela; paga nos 2 turnos seguintes; guardar quando a parcela chega apaga metade
  const crit = x => { x.p.d.crit = 1000; };
  const fd0 = fight(H(), foe('thorin')); crit(fd0); const a0 = fd0.e.hp; now(fd0, S, [4, 5]);
  const fd = fight(H(), foe('thorin', [{ id: 'fardo', g: 2 }])); crit(fd); const a1 = fd.e.hp; ev = now(fd, S, [4, 5]);
  const owed = fd.e.status.burden && fd.e.status.burden.amount;
  ok('Fardo: o crítico entra pela metade agora', (a1 - fd.e.hp) < (a0 - fd0.e.hp) * 0.6 && owed > 0 && ench(ev, 'fardo').length === 1, [a0 - fd0.e.hp, a1 - fd.e.hp, owed]);
  ok('Fardo: o que entra + o que fica = o golpe inteiro', Math.abs((a1 - fd.e.hp) + owed - (a0 - fd0.e.hp)) <= 1, [a1 - fd.e.hp, owed, a0 - fd0.e.hp]);
  const plain = fight(H(), foe('thorin', [{ id: 'fardo', g: 2 }])); plain.p.d.crit = -1000; now(plain, S, [4, 5]); ok('Fardo: golpe comum (sem crítico) entra inteiro', !plain.e.status.burden);
  // a parcela: rival guardando quando ela chega paga metade (guarda forçada; o resto do turno do rival não importa aqui)
  const pay = (guard) => { const x = fight(H(), foe('thorin', [{ id: 'fardo', g: 2 }])); crit(x); now(x, S, [4, 5]); const left = x.e.status.burden.amount; x.e.guard = guard; x.out = []; x.turnOf = 'e'; x.turnStarted = false;      // sem a ação extra do herói (Agilidade)
    const evs = C.advance(x); const tick = evs.find(e => e.t === 'hit' && e.kind === 'fardo'); return { left, tick: tick ? tick.real : 0, evs }; };
  const pg = pay(true), pn = pay(false);
  ok('Fardo: a primeira parcela é metade do que ficou', Math.abs(pn.tick - Math.ceil(pn.left / 2)) <= 1, [pn.left, pn.tick]);
  ok('Fardo: guardando, a parcela cai pela metade', pg.tick > 0 && pg.tick <= Math.ceil(pn.tick / 2) + 1 && pg.evs.some(e => e.t === 'ench' && e.id === 'fardo_guarda'), [pg.tick, pn.tick]);

  // Canto (herói): o golpe comum que acerta volta a cortar no começo do próximo turno do herói, de qualquer distância
  const cantoH = H({}, {}); cantoH.runes[cantoH.equipment.weapon] = { id: 'canto', g: 0, w: 9 };      // 9 vitórias: grau III
  b = fight(cantoH, foe('thorin')); b.p.d.crit = -1000; let hp0 = b.e.hp; now(b, S, [4, 5]); const hitDmg = hp0 - b.e.hp; ok('Canto: o golpe arma o canto', b.p.flags.canto > 0);
  b.e.pos = 9; b.p.pos = 0; const owedC = b.p.flags.canto; b.out = []; b.turnOf = 'e'; b.turnStarted = false; const ce = C.advance(b);
  const cHit = ce.find(e => e.t === 'hit' && e.kind === 'canto' && e.dst === 'e');
  ok('Canto: corta de novo no turno seguinte, de longe', cHit && Math.abs(owedC - Math.round(hitDmg * 0.45)) <= 1, [hitDmg, owedC, cHit && cHit.dmg]);

  // Olho Fino: arremesso da distância máxima é crítico garantido; mais perto, não
  const olhoH = H({ ranged: 'ar_dardos_2' }, {}); olhoH.runes.ar_dardos_2 = { id: 'olho', g: 0, w: 0 };
  let crits = 0, near = 0;
  for (let s = 1; s <= 12; s++) {
    const x = fight(olhoH, foe('thorin'), s); x.e.d.dodge = -200; const mx = x.p.d.thr.range[1];
    const e1 = now(x, { type: 'throw', id: 'throw' }, [0, mx]); if (e1.some(e => e.t === 'hit' && e.src === 'p' && e.crit)) crits++;
    const y = fight(olhoH, foe('thorin'), s); y.e.d.dodge = -200; y.p.d.crit = -1000; const e2 = now(y, { type: 'throw', id: 'throw' }, [0, mx - 1]); if (ench(e2, 'olho').length) near++;
  }
  ok('Olho Fino: da distância máxima, sempre crítico', crits === 12, crits); ok('Olho Fino I: a 1 casa da máxima, não vale', near === 0, near);

  // Orvalho: sem perder vida desde o último turno, cura; tocado, não
  b = fight(H(), foe('thorin', [{ id: 'orvalho', g: 2 }])); b.e.hp = Math.round(b.e.d.hpMax * 0.5); b.e.flags.touched = false; b.out = [];
  G.ITEM_RULES.ru_orvalho.onTurn({ B: b, f: b.e, t: b.p, rt: 2 }); const heal1 = b.out.find(e => e.t === 'heal');
  b.e.flags.touched = true; b.out = []; G.ITEM_RULES.ru_orvalho.onTurn({ B: b, f: b.e, t: b.p, rt: 2 });
  ok('Orvalho: intocado cura 5%', heal1 && heal1.amount === Math.round(b.e.d.hpMax * 0.05), heal1); ok('Orvalho: tocado, não cura', !b.out.some(e => e.t === 'heal'));
  b = fight(H(), foe('thorin', [{ id: 'orvalho', g: 2 }])); b.e.flags.touched = false; now(b, S, [4, 5]); ok('levar golpe marca "tocado"', b.e.flags.touched === true || b.e.hp === b.e.d.hpMax);

  // Espinheiro: quem avança perde vida e fica Lento (se já estava Lento, só os espinhos)
  b = fight(H(), foe('thorin', [{ id: 'espinheiro', g: 1 }])); hp0 = b.p.hp; ev = now(b, { type: 'advance' }, [1, 8]);
  ok('Espinheiro: avançar custa 4% da vida e deixa Lento', hp0 - b.p.hp === Math.round(b.p.d.hpMax * 0.04) && b.p.status.slow && ench(ev, 'espinheiro').length === 1, [hp0 - b.p.hp, b.p.status.slow]);
  b = fight(H(), foe('thorin')); hp0 = b.p.hp; now(b, { type: 'advance' }, [1, 8]); ok('sem a runa, avançar é de graça', b.p.hp === hp0 && !b.p.status.slow);

  // ---------- ofícios ----------
  const st = G.newHero({ name: 'R', origin: 'anao', styleId: 'muralha', seed: 77 }), hero = st.hero;
  hero.gold = 99999; G.addMat(hero, 'ferro_estrela', 20); G.addMat(hero, 'seiva', 20);
  const body = hero.equipment.body, wpn = hero.equipment.weapon;
  st.world.city = 'porto'; ok('forja só em Kharzum', !G.canRune(st, body, 'cerco').ok && /Kharzum/.test(G.canRune(st, body, 'cerco').why), G.canRune(st, body, 'cerco').why);
  st.world.city = 'kharzum';
  ok('runa anã não vai na arma', !G.canRune(st, wpn, 'cerco').ok); ok('runa anã vai na armadura', G.canRune(st, body, 'cerco').ok);
  ok('élfica não é feita em Kharzum', !G.canRune(st, wpn, 'canto').ok);
  ok('nota do martelo: 2+2+1 = III, 1+1+1 = II, 1+0+1 = I', G.forgeGrade([2, 2, 1]) === 2 && G.forgeGrade([1, 1, 1]) === 1 && G.forgeGrade([1, 0, 1]) === 0);
  const gold0 = hero.gold, fe0 = hero.mats.ferro_estrela; let r = G.engraveRune(st, body, 'cerco', [1, 1, 1]);
  ok('forjar: grau II, paga ouro e Ferro-Estrela', r && r.g === 1 && hero.runes[body].g === 1 && hero.gold === gold0 - G.runePrice(D.item(body)) && hero.mats.ferro_estrela === fe0 - G.runeMat(D.item(body)), [r, hero.gold, hero.mats.ferro_estrela]);
  r = G.engraveRune(st, body, 'cerco', [0, 0, 0]); ok('forjar de novo mal não baixa o grau', r && r.g === 1 && !r.up && hero.runes[body].g === 1, r);
  r = G.engraveRune(st, body, 'cerco', [2, 2, 2]); ok('forjar de novo bem sobe para III', r && r.g === 2 && r.up);
  // ofício de forja (pedido: "faça o minigame ir ficando mais fácil conforme a experiência de forja"): 3 por sessão + as notas
  ok('ofício: 3 sessões (1+1+1, 0+0+0, 2+2+2) dão 6 + 3 + 9 = 18 de experiência', hero.forgeXp === 18, hero.forgeXp);
  ok('ofício: 18 é Malhador (posto 2): ponto 30% maior, marca 20% mais lenta', G.forgeRank(hero).r === 2 && G.forgeRank(hero).name === 'Malhador' && Math.abs(G.forgeEase(hero).zone - 1.3) < 1e-9 && Math.abs(G.forgeEase(hero).period - 1.2) < 1e-9, [G.forgeRank(hero), G.forgeEase(hero)]);
  ok('ofício: o resultado da forja traz a experiência e o posto', r && r.xp === 9 && r.rank && r.rank.r === 2 && r.rankUp === true, r);
  { const s2 = G.newHero({ name: 'F', origin: 'anao', styleId: 'muralha', seed: 78 }), h2 = s2.hero; h2.gold = 99999; G.addMat(h2, 'ferro_estrela', 20); s2.world.city = 'kharzum';
    ok('ofício: herói novo começa Aprendiz, sem folga', h2.forgeXp === 0 && G.forgeRank(h2).r === 0 && G.forgeEase(h2).zone === 1 && G.forgeEase(h2).period === 1);
    const q = G.engraveRune(s2, h2.equipment.body, 'cerco', [0, 0, 0]);
    ok('ofício: errar as três ainda ensina (3) e não sobe de posto', q && q.xp === 3 && !q.rankUp && h2.forgeXp === 3, q);
    h2.forgeXp = 999; ok('ofício: o último posto é Mão de Kharzum (ponto ×1,75, marca ×1,5) e para ali', G.forgeRank(h2).r === 5 && G.forgeRank(h2).next === null && Math.abs(G.forgeEase(h2).zone - 1.75) < 1e-9 && Math.abs(G.forgeEase(h2).period - 1.5) < 1e-9);
    const sv = G.sanitize(JSON.parse(JSON.stringify(s2))); ok('ofício: o save guarda a experiência', sv.hero.forgeXp === 999);
    const old = JSON.parse(JSON.stringify(s2)); delete old.hero.forgeXp; ok('ofício: save antigo começa em 0', G.sanitize(old).hero.forgeXp === 0);
    old.hero.forgeXp = 'xx'; ok('ofício: save editado com lixo vira 0', G.sanitize(old).hero.forgeXp === 0);
    old.hero.forgeXp = -40; ok('ofício: negativo vira 0', G.sanitize(old).hero.forgeXp === 0); }
  { const src = fs.readFileSync(path.join(__dirname, '..', 'src/ui/runes.js'), 'utf8');
    ok('martelo: a batida vale quando o dedo/tecla DESCE (pointerdown/keydown com o carimbo do evento), não no clique', /addEventListener\('pointerdown'/.test(src) && /addEventListener\('keydown'/.test(src) && /press\(e\.timeStamp\)/.test(src));
    ok('martelo: largura e tempo da marca passam pela folga do ofício', /Forge\.ease = Game\.forgeEase\(hero\)/.test(src) && /zone\(i\) \{ return Math\.min\(0\.6, \(this\.ZONE\[i\] \|\| 0\.17\) \* this\.ease\.zone\)/.test(src) && /this\.ease\.period/.test(src)); }
  ok('no grau III não forja mais a mesma', !G.canRune(st, body, 'cerco').ok);
  ok('a runa chega ao lutador', G.fighterFromHero(hero).d.rules.some(x => x.id === 'ru_cerco' && x.rt === 2));
  // a mesma runa em duas peças vale uma vez, com o maior grau
  hero.equipment.head = 'h_1'; G.engraveRune(st, 'h_1', 'cerco', [1, 0, 0]);
  ok('mesma runa em duas peças: uma regra só, grau maior', G.fighterFromHero(hero).d.rules.filter(x => x.id === 'ru_cerco').length === 1 && G.heroRunes(hero).find(x => x.id === 'cerco').g === 2);
  // runa na peça da bolsa não vale; equipada vale
  hero.bag.push('gr_grevas_1'); G.engraveRune(st, 'gr_grevas_1', 'fardo', [2, 2, 2]);
  ok('runa em peça da bolsa não vale na luta', !G.heroRunes(hero).some(x => x.id === 'fardo'));
  hero.equipment.legs = 'gr_grevas_1'; hero.bag.splice(hero.bag.indexOf('gr_grevas_1'), 1); ok('equipada, vale', G.heroRunes(hero).some(x => x.id === 'fardo' && x.g === 2));
  // Ateliê: élfica nasce no grau I e cresce com as vitórias (3 → II, 8 → III)
  st.world.city = 'sylvaneth'; r = G.engraveRune(st, wpn, 'canto');
  ok('ateliê: nasce no grau I e gasta seiva', r && G.runeGrade(hero.runes[wpn]) === 0 && hero.mats.seiva === 20 - G.runeMat(D.item(wpn)));
  const grades = []; for (let i = 0; i < 8; i++) { const gr = G.growRunes(hero); grades.push(gr.length ? gr[0].g : '-'); }
  ok('cresce: grau II na 3ª vitória, III na 8ª', grades.join('') === '--1----2' && G.runeGrade(hero.runes[wpn]) === 2, grades.join(''));
  ok('anã não cresce com vitórias', hero.runes[body].w === 0);
  // venda: a runa vai com a última cópia
  hero.bag.push('b_light_1'); G.engraveRune(Object.assign({}, st, { world: Object.assign({}, st.world, { city: 'kharzum' }) }), 'b_light_1', 'mente', [1, 1, 1]);
  ok('runa em peça da bolsa (Kharzum)', !!hero.runes.b_light_1); G.sell(hero, 'b_light_1'); ok('vender a última cópia leva a runa', !hero.runes.b_light_1);
  // save: as runas voltam iguais; runa anã numa arma (save editado) cai
  hero.runes.w_spear_1 = { id: 'mente', g: 2, w: 0 };
  const back = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save: runas voltam', back.hero.runes[body] && back.hero.runes[body].g === 2 && back.hero.runes[wpn].w === 8);
  ok('save: runa anã em arma cai', !back.hero.runes.w_spear_1);
  const old = JSON.parse(JSON.stringify(st)); delete old.hero.runes; ok('save antigo sem runas: começa vazio', JSON.stringify(G.sanitize(old).hero.runes) === '{}');
  // Ferro-Estrela: rival novo da escada dá 2; criatura não dá
  const rng = AoB.makeRng(3);
  ok('Ferro-Estrela: rival novo dá 2', G.ferroDrop(st, D.rivals.thorin, rng, true) === 2); ok('criatura da noite não dá', G.ferroDrop(st, { night: true }, rng, false) === 0);
  let kz = 0, pt = 0; const r1 = AoB.makeRng(9), r2 = AoB.makeRng(9);
  for (let i = 0; i < 400; i++) { kz += G.ferroDrop({ world: { city: 'kharzum' } }, { quick: true }, r1, false); pt += G.ferroDrop({ world: { city: 'porto' } }, { quick: true }, r2, false); }
  ok('luta rápida: ~60% em Kharzum, ~30% fora', kz > 200 && kz < 280 && pt > 90 && pt < 150, [kz, pt]);
  // rivais com runa: aparecem na luta
  for (const [id, rid] of [['thorin', 'cerco'], ['baldur', 'fardo'], ['isolde', 'espinheiro'], ['eldrin', 'canto'], ['mithras', 'mente']]) ok(`${id}: ${rid}`, G.fighterFromFoe(D.rivals[id]).d.rules.some(x => x.id === 'ru_' + rid));
});

section('culturas', () => {
  const R = G.ITEM_RULES, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  ok('toda cultura soma os mesmos 4 pontos do humano', D.cultureOrder.every(id => sum(D.cultures[id].bonus) === sum(D.origins.humano.bonus)), D.cultureOrder.map(id => sum(D.cultures[id].bonus)));
  ok('cada cultura tem nome, passiva, texto e ícone', D.cultureOrder.every(id => { const c = D.cultures[id]; return c.name && c.passive.name && c.passive.desc && c.blurb && iconNames.has(c.icon) && D.styles[c.suggest]; }));
  const sp = G.newHero({ name: 'E', origin: 'humano', culture: 'esparta', styleId: 'muralha', alloc: { for: 2, agi: 2, int: 1, def: 1, pre: 1, sor: 1 } });
  ok('espartano: bônus da cultura (+2 For, +2 Def), não o do portuário', sp.hero.culture === 'esparta' && sp.hero.attrs.for === 8 && sp.hero.attrs.def === 7 && sp.hero.attrs.pre === 5 && sp.hero.attrs.int === 5, sp.hero.attrs);
  const el = G.newHero({ name: 'L', origin: 'elfo', culture: 'esparta', styleId: 'predador' });
  ok('só humano tem cultura', el.hero.culture === null);
  ok('humano sem cultura escolhida é portuário', G.newHero({ name: 'P', origin: 'humano', styleId: 'danca' }).hero.culture === 'porto');
  ok('sem estilo: o sugerido pela cultura', G.newHero({ name: 'C', origin: 'humano', culture: 'creta' }).hero.styleId === 'predador');
  // saves de antes: humano sem o campo vira portuário; lixo cai
  const old = JSON.parse(JSON.stringify(sp)); delete old.hero.culture; ok('save antigo: humano → portuário', G.sanitize(old).hero.culture === 'porto');
  const junk = JSON.parse(JSON.stringify(sp)); junk.hero.culture = 'marte'; ok('cultura inventada → portuário', G.sanitize(junk).hero.culture === 'porto');
  const orcj = JSON.parse(JSON.stringify(G.newHero({ name: 'O', origin: 'orc', styleId: 'colosso' }))); orcj.hero.culture = 'esparta'; ok('orc com cultura no save → sem cultura', G.sanitize(orcj).hero.culture === null);
  ok('save guarda a cultura', G.sanitize(JSON.parse(JSON.stringify(sp))).hero.culture === 'esparta');
  // regras no lutador: portuário fica com a experiência, os outros com o verbo da cultura
  const fOf = c => G.fighterFromHero(G.newHero({ name: 'X', origin: 'humano', culture: c, styleId: 'danca' }).hero);
  const fp = fOf('porto'); ok('portuário: +10% de experiência e nenhuma regra cu_', fp.d.m.xpMul >= 0.1 && !fp.d.rules.some(r => /^cu_/.test(r.id)));
  for (const c of ['esparta', 'atenas', 'creta', 'tebas']) { const f = fOf(c); ok(`${c}: regra cu_${c} e sem o bônus de experiência`, f.d.rules.some(r => r.id === 'cu_' + c) && !(f.d.m.xpMul >= 0.1)); }
  // Agogê: soma a cada turno sem recuar; recuar zera (e corta o bônus já no mesmo turno)
  { const B = duel([], { foe: hs => G.quickDuels(hs)[1] }); const f = B.p; f.flags.agogeR = undefined; delete f.status.agoge;
    for (let i = 0; i < 4; i++) R.cu_esparta.onTurn({ B, f });
    ok('Agogê: 3 turnos firmes = 3 pilhas', f.status.agoge && f.status.agoge.stacks === 3, f.status.agoge);
    ok('Agogê: +6% de dano', Math.abs(R.cu_esparta.modDamage({ f }) - 1.06) < 1e-9);
    for (let i = 0; i < 6; i++) R.cu_esparta.onTurn({ B, f }); ok('Agogê: teto de 6 pilhas (+12%)', f.status.agoge.stacks === 6);
    f.flags.retreats = (f.flags.retreats || 0) + 1; ok('recuou: o bônus some no mesmo turno', R.cu_esparta.modDamage({ f }) === 1);
    R.cu_esparta.onTurn({ B, f }); ok('recuou: no turno seguinte as pilhas zeram', !f.status.agoge); }
  // Dialética: cada habilidade que já te atingiu bate menos (por conjuração, não por flecha); golpe comum não ensina
  { const B = duel(); const f = B.p, sk = D.skills.power_strike, hit = () => R.cu_atenas.onTakeHit({ B, f, dmg: 100, o: { skill: sk } });
    const seq = []; for (let i = 0; i < 5; i++) { B.log.push('e:skill:power_strike'); seq.push(hit()); }
    ok('Dialética: 100, 80, 60, 40, 40', JSON.stringify(seq) === '[100,80,60,40,40]', seq);
    B.log.push('e:skill:h_volley'); const vol = D.skills.h_volley, v = [1, 2, 3].map(() => R.cu_atenas.onTakeHit({ B, f, dmg: 50, o: { skill: vol } }));
    ok('Dialética: as 3 flechas da mesma saraivada são uma lição só', JSON.stringify(v) === '[50,50,50]', v);
    ok('Dialética: golpe comum não muda', R.cu_atenas.onTakeHit({ B, f, dmg: 70, o: { skill: { id: 'strike' } } }) === undefined); }
  // Salto do Touro: só golpe avisado ou habilidade; o crítico espera um golpe acertar
  { const B = duel(); const f = B.p;
    R.cu_creta.onDodge({ B, f, heavy: false, skill: { id: 'strike' } }); ok('esquivar golpe comum: nada', !f.flags.bull);
    R.cu_creta.onDodge({ B, f, heavy: true, skill: D.skills.h_cleave }); ok('esquivar golpe avisado: salto armado', f.flags.bull === true);
    ok('o próximo acerto é crítico, uma vez', R.cu_creta.forceCrit({ f }) === true && R.cu_creta.forceCrit({ f }) === false); }
  // Batalhão Sagrado: barreira de 5% por bloqueio, até 3 por luta
  { const B = duel(); const f = B.p; delete f.status.barrier; for (let i = 0; i < 5; i++) R.cu_tebas.onBlock({ B, f });
    ok('Batalhão Sagrado: 3 × 5% da vida', f.status.barrier && f.status.barrier.amount === 3 * Math.round(f.d.hpMax * 0.05), f.status.barrier); }
  // lutas inteiras (bot hábil) com cada cultura terminam sem erro
  for (const c of D.cultureOrder) { const hs = bots.heroAt('danca', 8, 77); hs.hero.origin = 'humano'; hs.hero.culture = c; const B = bots.fight(hs, G.quickDuels(hs)[1], 'skilled'); ok(`luta inteira (${c})`, B.over && ['win', 'lose', 'draw'].includes(B.result)); }
  // duelos rápidos: humanos ganham cultura
  const hs = bots.heroAt('danca', 12, 5); let humans = 0, withC = 0;
  for (let d = 1; d <= 30; d++) { hs.world.day = d; for (const q of G.quickDuels(hs)) if (q.origin === 'humano') { humans++; if (D.cultures[q.culture]) withC++; } else ok('não humano sem cultura', !q.culture); }
  ok('todo duelista humano tem cultura', humans > 5 && withC === humans, { humans, withC });
  ok('rivais humanos têm cultura', Object.values(D.rivals).filter(r => r.origin === 'humano').every(r => D.cultures[r.culture]));
  ok('o Imperador é ateniense', D.rivals.valerius.culture === 'atenas');
  // jogo antigo: as "raças" humanas viram culturas
  ok('importador: espartano → Esparta', G.fromLegacy({ name: 'V', race: 'espartano', level: 3, gold: 10, wins: 1, stats: { str: 5, agi: 3, int: 1, def: 4, acc: 2, luk: 1 } }).hero.culture === 'esparta');
});

section('provas', () => {
  const st = G.newHero({ name: 'T', origin: 'orc', styleId: 'colosso' }); st.hero.level = 8; st.world.city = 'gorkhal';
  ok('seis mestres, cada um com marca e regra', D.trialOrder.length === 6 && D.trialOrder.every(id => { const M = D.trialMasters[id]; return D.marks[M.mark] && M.rule && M.ruleText && iconNames.has(M.icon) && iconNames.has(D.marks[M.mark].icon); }));
  ok('Fosso trancado até vencer os outros 5', !G.trialCheck(st, 'fosso').ok && /5 mestres/.test(G.trialCheck(st, 'fosso').why), G.trialCheck(st, 'fosso'));
  const foe = G.trialFoe(st, 'punho');
  ok('o oponente é o próprio mestre orc, com a regra', foe.trial === 'punho' && foe.origin === 'orc' && foe.trialRule.noSpells && foe.noPenalty && foe.reward.gold === 0 && foe.level === 8);
  // regras travam botões (com o motivo escrito) — só para o jogador
  const mk = (id, spells) => duel(spells || [], { L: 8, foe: hs => G.trialFoe(hs, id) });
  { const B = mk('punho', ['fireball', 'mend', 'warcry']); const o = C.options(B, B.p), sk = id => o.find(x => x.type === 'skill' && x.id === id);
    ok('Punho: feitiço e cura travados com motivo', !sk('fireball').ok && /sem magia/.test(sk('fireball').why) && !sk('mend').ok, [sk('fireball'), sk('mend')]);
    ok('Punho: grito de guerra vale', sk('warcry') && !/Prova/.test(sk('warcry').why || ''), sk('warcry'));
    ok('Punho: o mestre não é limitado', !C.options(B, B.e).some(x => /Prova/.test(x.why || ''))); }
  { const B = mk('armas', ['power_strike']); const o = C.options(B, B.p);
    ok('Armas: toda habilidade travada', o.filter(x => x.type === 'skill').every(x => !x.ok && /só golpes/.test(x.why)) && o.some(x => x.type === 'strike')); }
  { const B = mk('forca'); B.p.pos = 3; B.e.pos = 6; const o = C.options(B, B.p), g = t => o.find(x => x.type === t);
    ok('Força: sem guardar e sem recuar', !g('guard').ok && /sem guardar/.test(g('guard').why) && !g('retreat').ok && /sem recuar/.test(g('retreat').why), [g('guard'), g('retreat')]); }
  { const B = mk('fosso'); B.p.bag = { pot_hp_s: 2 }; const o = C.options(B, B.p);
    ok('Fosso: sem itens', o.filter(x => x.type === 'item').every(x => !x.ok && /sem itens/.test(x.why)) && o.some(x => x.type === 'item')); }
  // condições de vitória que mudam: aguentar 8 turnos vence; a caça escapa no 7º
  const holdOut = (id) => { const B = mk(id); B.p.d.hpMax *= 50; B.p.hp = B.p.d.hpMax; let n = 0; while (!B.over && n++ < 200) C.step(B, { type: 'hold', id: 'hold' }); return B; };
  { const B = holdOut('resistencia'); ok('Resistência: de pé no fim do 8º turno = vitória', B.result === 'win' && B.round === 9 && B.e.hp > 0, { r: B.result, round: B.round }); }
  { const B = holdOut('caca'); ok('Caça: 6 turnos sem vencer = prova perdida', B.result === 'lose' && B.round === 7, { r: B.result, round: B.round }); }
  { const B = mk('fosso'); const m0 = B.e.dmgMul; let n = 0; B.p.d.hpMax *= 50; B.p.hp = B.p.d.hpMax; while (!B.over && B.round < 4 && n++ < 50) C.step(B, { type: 'hold', id: 'hold' });
    ok('Fosso: o mestre fica 4% mais forte por turno', B.round === 4 && Math.abs(B.e.dmgMul - m0 * Math.pow(1.04, 3)) < 0.01, { m0, now: B.e.dmgMul, round: B.round }); }
  // prêmio: uma vez; pontos + marca; espaços
  const s2 = G.newHero({ name: 'T', origin: 'orc', styleId: 'colosso' }), u0 = s2.hero.unspent;
  const w = G.winTrial(s2, 'punho'); ok('vencer: +2 pontos e a Marca do Punho já colocada', w && s2.hero.unspent === u0 + 2 && s2.hero.trials.marks.includes('punho'));
  ok('vencer de novo não paga de novo', G.winTrial(s2, 'punho') === null && s2.hero.unspent === u0 + 2);
  G.winTrial(s2, 'armas'); G.winTrial(s2, 'forca');
  ok('2 espaços: a 3ª marca fica guardada', s2.hero.trials.owned.length === 3 && s2.hero.trials.marks.length === 2 && !G.toggleMark(s2, 'forca'));
  ok('troca: tira uma, põe outra', G.toggleMark(s2, 'armas') && G.toggleMark(s2, 'forca') && s2.hero.trials.marks.includes('forca'));
  ok('marca que não tem não liga', !G.toggleMark(s2, 'caca'));
  for (const id of ['resistencia', 'caca']) G.winTrial(s2, id);
  ok('com os 5: o Fosso abre', G.trialCheck(s2, 'fosso').ok); G.winTrial(s2, 'fosso');
  ok('Fosso vencido: 3 espaços e +4 pontos', G.markSlots(s2) === 3 && s2.hero.trials.marks.length === 3 && s2.hero.unspent === u0 + 14, s2.hero.trials);
  // save: limpa marcas não conquistadas, repetidas e acima dos espaços
  const junk = JSON.parse(JSON.stringify(st)); junk.hero.trials = { done: ['punho', 'punho', 'xx'], owned: ['punho', 'fosso', 'zz'], marks: ['fosso', 'punho', 'punho', 'caca'] };
  const sv = G.sanitize(junk).hero.trials; ok('save: só fica o que foi conquistado', JSON.stringify(sv) === '{"done":["punho"],"owned":["punho"],"marks":["punho"]}', sv);
  const old = JSON.parse(JSON.stringify(st)); delete old.hero.trials; ok('save antigo: provas vazias', JSON.stringify(G.sanitize(old).hero.trials) === '{"done":[],"owned":[],"marks":[]}');
  // resultado: perder a prova não custa ouro; vencer não paga ouro (paga experiência, pontos, marca e renome)
  { const s3 = G.newHero({ name: 'T', origin: 'orc', styleId: 'colosso' }); s3.hero.gold = 900; const f3 = G.trialFoe(s3, 'punho');
    const B = C.create({ hero: G.fighterFromHero(s3.hero), foe: G.fighterFromFoe(f3), seed: 3, foeDef: f3 });
    const rl = G.applyFightResult(s3, B, f3, 'lose'); ok('perder a prova: sem multa', rl.penalty === 0 && s3.hero.gold === 900);
    const ry = G.applyFightResult(s3, B, f3, 'yield'); ok('desistir da prova: sem multa', ry.penalty === 0 && s3.hero.gold === 900);
    const rw = G.applyFightResult(s3, B, f3, 'win'); ok('vencer a prova: sem ouro, com xp, pontos e marca', rw.gold === 0 && rw.xp > 0 && rw.trial && rw.trial.mark === 'punho' && s3.hero.gold === 900, rw); }
  // as marcas no lutador
  const withMark = (m, o = {}) => { const hs = bots.heroAt(o.style || 'colosso', 10, 31); hs.hero.trials = { done: [], owned: [m], marks: [m] }; return hs; };
  const begun = (hs, foe) => { const B = C.create({ hero: G.fighterFromHero(hs.hero), foe: G.fighterFromFoe(foe), seed: 4, foeDef: foe }); B.out = []; C.begin(B); return B; };
  { const hs = withMark('caca'); hs.hero.attrs.agi = 1; const foe = G.quickDuels(hs)[2]; foe.attrs = Object.assign(G.statsFromProfile(foe.profile, foe.level, foe.origin), { agi: 40 });
    const B = begun(hs, foe); ok('Marca da Caça: age primeiro mesmo mais lento', B.turnOf === 'p' && B.e.d.at.agi > B.p.d.at.agi + 4, { t: B.turnOf, pa: B.p.d.at.agi, ea: B.e.d.at.agi }); }
  { const hs = withMark('fosso'); const B = begun(hs, G.quickDuels(hs)[1]); ok('Marca do Fosso: o rival começa com Medo', !!B.e.status.fear); }
  { const hs = withMark('armas'); const B = begun(hs, G.quickDuels(hs)[0]); C.advance(B);
    let crit1 = null; for (let i = 0; i < 30 && crit1 === null && !B.over; i++) { const ev = act(B, 'strike', { p: 3, e: 4 }); const h = ev.find(e => e.t === 'hit' && e.src === 'p'); if (h) crit1 = !!h.crit; }
    ok('Marca das Armas: o primeiro golpe que acerta é crítico', crit1 === true, crit1); }
  { const hs = withMark('punho'); const B = begun(hs, G.quickDuels(hs)[0]), f = B.p;
    f.mp = 0; G.ITEM_RULES.mk_punho.onHit({ B, f, skill: { id: 'strike' } }); ok('Marca do Punho: golpe comum devolve 6% da mana', f.mp === Math.max(1, Math.round(f.d.mpMax * 0.06)));
    const m1 = f.mp; G.ITEM_RULES.mk_punho.onHit({ B, f, skill: D.skills.power_strike }); ok('Marca do Punho: habilidade não devolve', f.mp === m1); }
  { const hs = withMark('forca'); const B = begun(hs, G.quickDuels(hs)[0]), f = B.p;
    delete f.status.barrier; for (let i = 0; i < 5; i++) G.ITEM_RULES.mk_forca.onAdvance({ B, f }); ok('Marca da Força: 3 barreiras de 5%', f.status.barrier.amount === 3 * Math.round(f.d.hpMax * 0.05)); }
  { const hs = withMark('cicatriz'); const B = begun(hs, G.quickDuels(hs)[0]), f = B.p;
    G.ITEM_RULES.mk_cicatriz.onLowHp({ B, f }); const t1 = f.status.fury && f.status.fury.turns; delete f.status.fury; G.ITEM_RULES.mk_cicatriz.onLowHp({ B, f });
    ok('Marca da Cicatriz: Fúria uma vez por luta', t1 === 3 && !f.status.fury); }
  { const hs = withMark('forca'); const B = begun(hs, G.quickDuels(hs)[0]); C.advance(B); delete B.p.status.barrier; B.p.flags.mkForca = 0;
    B.p.pos = 0; B.e.pos = 6; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; C.act(B, { type: 'advance', id: 'advance' });
    ok('Marca da Força: avançar de verdade dá a barreira', B.p.status.barrier && B.p.status.barrier.amount > 0); }
  // equilíbrio: o bot hábil passa nas provas no nível em que dá para chegar a Gorkhal; o descuidado sofre (as provas pedem jogar a regra)
  const passRate = (id, bot, L, style) => { let w = 0; for (let sd = 1; sd <= 12; sd++) { const hs = bots.heroAt(style, L, 400 + sd); const B = bots.fight(hs, G.trialFoe(hs, id), bot); if (B.result === 'win') w++; } return +(w / 12).toFixed(2); };
  const rates = {}; for (const id of D.trialOrder) rates[id] = { hab: passRate(id, 'skilled', 10, 'colosso'), desc: passRate(id, 'careless', 10, 'colosso'), hab_danca: passRate(id, 'skilled', 10, 'danca') };
  console.log('    provas (nível 10, 12 sementes):', JSON.stringify(rates));
  // a Caça (vencer em 6 turnos) premia arriscar: ali o descuidado passa mais que o hábil, que joga seguro demais — é o desenho da prova
  ok('toda prova é vencível por algum jeito de jogar (≥ 40%)', D.trialOrder.every(id => Math.max(rates[id].hab, rates[id].hab_danca, rates[id].desc) >= 0.4), rates);
  ok('Resistência pede guarda: o descuidado passa bem menos', rates.resistencia.desc <= rates.resistencia.hab - 0.3, rates.resistencia);
  ok('provas não são de graça (o descuidado não passa em todas)', D.trialOrder.some(id => rates[id].desc < 0.75), rates);
});

section('renome', () => {
  ok('faixas: 0 desconhecido, 40 notado, 1199 aclamado, 1200 lendário', G.renownTier(0).tier.id === 'desconhecido' && G.renownTier(40).tier.id === 'notado' && G.renownTier(1199).tier.id === 'aclamado' && G.renownTier(1200).tier.id === 'lendario' && G.renownTier(5000).next === null);
  ok('progresso até a próxima', Math.abs(G.renownTier(80).into - 0.5) < 1e-9);
  ok('cada cidade admira 3 feitos que existem', Object.keys(D.cities).every(c => D.cityFeats[c] && D.cityFeats[c].feats.length === 3 && D.cityFeats[c].feats.every(f => D.feats[f] && iconNames.has(D.feats[f].icon))));
  ok('faixas com ícone', D.renownTiers.every(t => iconNames.has(t.icon)));
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }), foe = G.quickDuels(st)[1];
  const fakeB = (o) => ({ round: o.round || 10, p: { flags: { retreats: o.ret || 0 } }, stats: Object.assign({ hits: 5, crits: 0, misses: 1, dodges: 0, blocks: 0, counters: 0, items: 1, signature: 0, ranged: 0, minHp: 0.5 }, o.stats || {}) });
  const show = fakeB({ round: 5, stats: { crits: 3, items: 0 } });
  st.world.city = 'porto'; const rp = G.renownFor(st, show, foe, false);
  ok('Porto aplaude espetáculo: rápida, críticos, sem poções', rp.feats.map(f => f.id).join() === 'rapida,criticos,sem_itens' && rp.total > rp.base, rp);
  st.world.city = 'kharzum'; const rk = G.renownFor(st, show, foe, false); ok('a mesma luta em Kharzum: nenhum feito admirado', rk.feats.length === 0 && rk.total === rk.base, rk);
  ok('Kharzum aplaude resistência', G.renownFor(st, fakeB({ round: 14, stats: { blocks: 4, counters: 2 } }), foe, false).feats.length === 3);
  st.world.city = 'gorkhal'; ok('Gorkhal: sem recuar conta; recuar não', G.renownFor(st, fakeB({}), foe, false).feats.some(f => f.id === 'sem_recuar') && !G.renownFor(st, fakeB({ ret: 1 }), foe, false).feats.some(f => f.id === 'sem_recuar'));
  st.world.city = 'gorkhal'; ok('"contra um mais forte" usa o nível de antes da luta', G.renownFor(st, fakeB({}), { quick: true, level: 5 }, false, 4).feats.some(f => f.id === 'acima') && !G.renownFor(st, fakeB({}), { quick: true, level: 5 }, false, 5).feats.some(f => f.id === 'acima'));
  st.world.city = 'porto'; const b = (x, re) => G.renownFor(st, fakeB({}), x, !!re).base;
  ok('importância: campeão > rival novo > duelo; revanche rende pouco', b({ champion: true, league: 0 }) > b({ league: 0 }) && b({ league: 0 }) > b({ quick: true, diff: 'hard' }) && b({ league: 2 }, true) === 2);
  // na luta de verdade: vitória soma, derrota nunca tira
  const s2 = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }), f2 = G.quickDuels(s2)[0];
  const B = C.create({ hero: G.fighterFromHero(s2.hero), foe: G.fighterFromFoe(f2), seed: 9, foeDef: f2 });
  const rw = G.applyFightResult(s2, B, f2, 'win'); const r1 = s2.hero.renown;
  ok('vitória soma renome', r1 > 0 && rw.renown && rw.renown.total === r1, rw.renown);
  G.applyFightResult(s2, B, f2, 'lose'); G.applyFightResult(s2, B, f2, 'yield'); ok('derrota e desistência não tiram renome', s2.hero.renown === r1);
  // efeitos: desconto nas lojas (Lendário −8%) e plateia
  const it = D.item('w_sword_2'); s2.hero.renown = 0; const p0 = G.shopPrice(s2, it); s2.hero.renown = 1200;
  ok('Lendário: −8% nas lojas', Math.abs(G.shopPrice(s2, it) - p0 * 0.92) <= 1, { p0, p1: G.shopPrice(s2, it) });
  ok('plateia cresce com a fama', G.renownCrowd(s2) === 0.3 && G.renownCrowd(G.newHero({ name: 'Z', origin: 'orc' })) === 0);
  const junk = JSON.parse(JSON.stringify(s2)); junk.hero.renown = -40; ok('save: renome negativo vira 0', G.sanitize(junk).hero.renown === 0);
  const old = JSON.parse(JSON.stringify(s2)); delete old.hero.renown; ok('save antigo: renome 0', G.sanitize(old).hero.renown === 0);
  // o povo da praça: ninguém te reconhece até Conhecido; depois, pelo nome
  const first = a => a[0]; s2.hero.renown = 100; ok('Notado: ninguém fala seu nome ainda', G.fameLine(s2, first) === null);
  s2.hero.renown = 130; const fl = G.fameLine(s2, first); ok('Conhecido: o passante diz seu nome', typeof fl === 'string' && fl.includes(s2.hero.name) && !/[{}]/.test(fl), fl);
  s2.hero.renown = 400; s2.world.city = 'kharzum'; ok('a fala usa o gosto da cidade', D.renownTiers.length === 6 && G.fameLine(s2, a => a[1]).includes('resistência'), G.fameLine(s2, a => a[1]));
});

section('estrada', () => {
  const R = G.ROAD;
  ok('cada cidade tem a sua terra, e todas as terras existem', D.cityOrder.every(c => D.biomes[D.cityBiome[c]]) && D.biomeOrder.every(id => D.biomes[id] && iconNames.has(D.biomes[id].icon) && D.biomes[id].people.every(o => D.origins[o])));
  const L = G.roadLayout('porto', 'gorkhal');
  ok('caminho: terra de saída, Campos do Meio, terra de chegada, sem buraco', L.zones.map(z => z.biome).join() === 'costa,campos,ermo' && L.zones[0].x0 === 0 && L.zones[2].x1 === R.LEN && L.zones.every((z, i) => !i || z.x0 === L.zones[i - 1].x1), L.zones);
  ok('o mesmo par de cidades dá o mesmo caminho', JSON.stringify(G.roadLayout('porto', 'gorkhal')) === JSON.stringify(L));
  // a mistura das terras: pesos sempre somam 1, metade-metade na divisa, uma terra só longe dela (a troca é gradual, nunca de repente)
  let sumOk = true, maxJump = 0, prev = null;
  for (let x = 0; x <= R.LEN; x += 50) { const m = G.biomeMix(L, x), s = m.reduce((a, b) => a + b.w, 0); if (Math.abs(s - 1) > 1e-9) sumOk = false; const wc = (m.find(e => e.id === 'campos') || { w: 0 }).w; if (prev != null) maxJump = Math.max(maxJump, Math.abs(wc - prev)); prev = wc; }
  ok('pesos da mistura somam 1 no caminho inteiro', sumOk);
  ok('a troca de terra é gradual (no máximo 3% a cada 50 passos)', maxJump <= 0.03, maxJump.toFixed(4));
  const mid = G.biomeMix(L, L.zones[0].x1); ok('na divisa é metade de cada', mid.length === 2 && Math.abs(mid[0].w - 0.5) < 1e-9, mid);
  ok('longe da divisa é uma terra só', G.biomeMix(L, 5000).length === 1 && G.biomeAt(L, 5000) === 'costa' && G.biomeAt(L, R.LEN - 5000) === 'ermo');
  ok('marcos de légua: 5 a 1, em ordem', G.roadMarks(L).map(m => m.n).join() === '5,4,3,2,1' && G.roadMarks(L).every((m, i, a) => !i || m.x > a[i - 1].x));
  // começar, andar, chegar
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.city = 'porto'; st.world.time = 14;
  ok('não começa para a própria cidade nem para cidade que não existe', G.startRoad(st, 'porto') === null && G.startRoad(st, 'atlantida') === null && !st.world.road);
  const r = G.startRoad(st, 'sylvaneth');
  ok('começa no portão de saída', r && st.world.road === r && r.from === 'porto' && r.to === 'sylvaneth' && r.x > R.GATE && r.x < R.GATE + 400);
  ok('não começa outra com uma em andamento', G.startRoad(st, 'gorkhal') === null && st.world.road.to === 'sylvaneth');
  // andar a viagem inteira em passos de quadro: o relógio anda as mesmas horas da caravana (e vira o dia se passar da meia-noite)
  const t0 = st.world.day * 24 + st.world.time, xs = r.x; let guard = 0; while (st.world.road.x < R.LEN - R.EDGE - 1 && guard++ < 1e5) G.roadWalk(st, 370 / 60);
  const hrs = st.world.day * 24 + st.world.time - t0;
  ok('a viagem inteira leva ~' + R.HOURS + ' h no relógio', Math.abs(hrs - R.HOURS * (R.LEN - R.EDGE - xs) / R.LEN) < 0.025, hrs.toFixed(3));
  ok('não passa do fim da estrada', st.world.road.x === R.LEN - R.EDGE && G.roadWalk(st, 999) === 0);
  ok('andar para trás também conta tempo (o relógio não volta)', (() => { const a = st.world.day * 24 + st.world.time; for (let i = 0; i < 300; i++) G.roadWalk(st, -10); return st.world.day * 24 + st.world.time > a; })());
  ok('progresso 0..1', G.roadProgress(st) > 0.9 && G.roadProgress(st) <= 1);
  const trips0 = st.stats.trips || 0, city = G.arriveRoad(st);
  ok('chegar: cidade nova, visitada, sem estrada, +1 viagem', city === 'sylvaneth' && st.world.city === 'sylvaneth' && st.world.visited.includes('sylvaneth') && !st.world.road && st.stats.trips === trips0 + 1);
  ok('chegar sem estrada não faz nada', G.arriveRoad(st) === null && st.world.city === 'sylvaneth');
  G.startRoad(st, 'kharzum'); G.roadWalk(st, 5000); G.abandonRoad(st);
  ok('voltar: fica na cidade de saída, sem estrada', st.world.city === 'sylvaneth' && !st.world.road && !st.world.visited.includes('kharzum'));
  // save: a viagem em andamento volta no mesmo ponto; dados estranhos são limpos ou descartados
  G.startRoad(st, 'porto'); G.roadWalk(st, 12000); const x = st.world.road.x;
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save guarda a viagem no mesmo ponto', sv.world.road && sv.world.road.x === Math.round(x) && sv.world.road.to === 'porto' && sv.world.city === 'sylvaneth');
  const bad = JSON.parse(JSON.stringify(st)); bad.world.road = { from: 'sylvaneth', to: 'atlantida', x: 5 };
  ok('viagem para cidade que não existe é descartada', !G.sanitize(bad).world.road);
  const odd = JSON.parse(JSON.stringify(st)); odd.world.road.x = 1e9; odd.world.road.seed = 'x';
  const so = G.sanitize(odd).world.road; ok('posição fora da estrada volta para dentro', so && so.x === R.LEN - R.EDGE && so.seed >= 1);
  const old = JSON.parse(JSON.stringify(st)); delete old.world.road; delete old.stats.trips;
  ok('save antigo: sem viagem e 0 viagens', !G.sanitize(old).world.road && G.sanitize(old).stats.trips === 0);
});

section('encruzilhada', () => {
  // Portão → "Sair a pé" sem destino; a placa do meio (CROSS) escolhe a cidade (menos a de saída) ou a floresta (src/game/road.js)
  const R = G.ROAD, mk = (seed = 41, city = 'porto') => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = city; st.world.time = 9; st.hero.level = 8; return st; };
  ok('a placa fica no meio exato da estrada (o centro do mapa radial)', R.CROSS === R.LEN / 2 && G.MAP.HALF === R.CROSS);
  const st = mk(), r = G.startRoad(st);
  ok('sair a pé: viagem sem destino, da cidade atual, no portão', r && r.from === 'porto' && r.to === null && r.x === R.START);
  ok('a placa oferece as outras três cidades e a floresta (nunca a de saída)', G.roadChoices(st).join() === D.cityOrder.filter(c => c !== 'porto').concat('forest').join());
  let g = 0; while (st.world.road.x < R.CROSS && g++ < 1e5) G.roadWalk(st, 370 / 60);
  ok('sem destino, a placa é o fim do caminho', st.world.road.x === R.CROSS && G.roadWalk(st, 500) === 0 && G.roadMax(st.world.road) === R.CROSS);
  ok('sem destino não há chegada', G.arriveRoad(st) === null && st.world.road && st.world.city === 'porto');
  // encontros: só na primeira metade, longe da placa, com o que os pedidos usam também antes dela
  let firstOk = true, capOk = true, coverOk = 0;
  for (let n = 0; n < 60; n++) { const s2 = mk(600 + n, D.cityOrder[n % 4]); G.startRoad(s2); const ev = s2.world.road.ev; if (ev.length > 3) capOk = false; if (ev.length >= 2) coverOk++;
    for (const e of ev) { if (e.x > R.CROSS - R.CROSS_R + 100 || e.k.some(k => k > R.CROSS - 300)) firstOk = false; } }
  ok('sem destino: encontros e coisas dos pedidos só antes da placa (60 viagens)', firstOk);
  ok('sem destino: no máximo 3 paradas, e quase sempre 2 ou mais', capOk && coverOk >= 50, coverOk);
  ok('sem destino: só o covil da terra de saída (a cripta fica depois da placa)', G.caveSpots('porto', null).length === 1 && G.caveSpots('porto', null)[0].x < R.CROSS);
  ok('mapa: sem destino o herói fica no raio da cidade de saída', G.mapSpot('porto', null, R.CROSS).city === 'porto' && G.mapSpot('porto', null, R.CROSS).s === R.CROSS);
  // escolher
  const before = JSON.stringify(st.world.road.ev);
  ok('não escolhe a cidade de saída nem cidade que não existe', G.chooseRoute(st, 'porto') === null && G.chooseRoute(st, 'atlantida') === null && st.world.road.to === null);
  const far = mk(42); G.startRoad(far); G.roadWalk(far, 9000); ok('só escolhe na placa', G.chooseRoute(far, 'gorkhal') === null && far.world.road.to === null);
  const ch = G.chooseRoute(st, 'kharzum');
  ok('escolher: o destino passa a ser a cidade, o caminho segue depois da placa', ch && st.world.road.to === 'kharzum' && G.roadMax(st.world.road) === R.LEN - R.EDGE && G.roadWalk(st, 300) === 0 && st.world.road.x > R.CROSS);
  st.world.road.x = R.CROSS;
  const ev1 = st.world.road.ev, firstHalf = ev1.filter(e => e.x < R.CROSS), second = ev1.filter(e => e.x > R.CROSS);
  ok('escolher não mexe na primeira metade', JSON.stringify(firstHalf) === before);
  ok('escolher planeja a segunda metade (paradas depois da placa, longe dela, e no máximo 6 na viagem)', second.length >= 1 && second.every(e => e.x > R.CROSS + R.CROSS_R - 100 && e.k.every(k => k > R.CROSS)) && ev1.length <= 6, ev1.map(e => e.x));
  ok('a terra da segunda metade é a do destino (perto da chegada)', G.biomeAt(G.roadLayout('porto', 'kharzum'), R.LEN - 3000) === 'serra' && second.some(e => e.b === 'serra' || e.b === 'campos'));
  ok('agora a cripta e o covil da chegada aparecem', G.caveSpots('porto', 'kharzum').length === 3);
  // mesma viagem, mesma escolha → mesmo sorteio (antes de qualquer lembrança de encontro mudar)
  const a1 = mk(77), a2 = mk(77); G.startRoad(a1); G.startRoad(a2); a1.world.road.x = a2.world.road.x = R.CROSS; a2.world.encSeen = a1.world.encSeen.slice();
  G.chooseRoute(a1, 'gorkhal'); G.chooseRoute(a2, 'gorkhal');
  ok('mesma viagem e mesma escolha: mesma segunda metade', JSON.stringify(a1.world.road.ev) === JSON.stringify(a2.world.road.ev));
  // trocar de rumo: o que não começou na segunda metade é replanejado; o começado fica, e o índice do aliado acompanha
  const sw = mk(88); G.startRoad(sw); sw.world.road.x = R.CROSS; G.chooseRoute(sw, 'gorkhal');
  const evs = sw.world.road.ev, i2 = evs.findIndex(e => e.x > R.CROSS);
  if (i2 >= 0) { evs[i2].s = G.ENC.ACTIVE; evs[i2].t = 'ferido'; sw.world.road.ally = { i: i2, n: 2, name: 'Aliado' }; }
  const kept = i2 >= 0 ? JSON.stringify(evs[i2]) : null, n1 = evs.filter(e => e.x < R.CROSS).length;
  ok('trocar de rumo exige voltar à placa', (() => { sw.world.road.x = R.CROSS + 4000; const z = G.chooseRoute(sw, 'kharzum'); sw.world.road.x = R.CROSS; return z === null && sw.world.road.to === 'gorkhal'; })());
  ok('trocar para o mesmo destino não faz nada', G.chooseRoute(sw, 'gorkhal') === null);
  G.chooseRoute(sw, 'sylvaneth'); const ev2 = sw.world.road.ev;
  ok('trocar de rumo: o destino muda e a primeira metade continua', sw.world.road.to === 'sylvaneth' && ev2.filter(e => e.x < R.CROSS).length === n1);
  ok('trocar de rumo: o encontro já começado fica, com o aliado apontando para ele', i2 < 0 || (ev2.some(e => JSON.stringify(e) === kept) && JSON.stringify(ev2[sw.world.road.ally.i]) === kept));
  ok('trocar de rumo: nenhum encontro novo a menos de ' + (R.CROSS_R - 100) + ' da placa e no máximo 6', ev2.every(e => Math.abs(e.x - R.CROSS) >= R.CROSS_R - 100) && ev2.length <= 6, ev2.map(e => e.x));
  // save
  const s3 = mk(55); G.startRoad(s3); G.roadWalk(s3, 8000);
  const sv = G.sanitize(JSON.parse(JSON.stringify(s3))).world.road;
  ok('save: a viagem sem destino volta igual (to = null, mesmo ponto, mesmos encontros)', sv && sv.to === null && sv.x === s3.world.road.x && JSON.stringify(sv.ev) === JSON.stringify(s3.world.road.ev));
  const s4 = JSON.parse(JSON.stringify(s3)); s4.world.road.x = 50000;
  ok('save: sem destino, posição depois da placa volta para a placa', G.sanitize(s4).world.road.x === R.CROSS);
  const s5 = JSON.parse(JSON.stringify(s3)); s5.world.road.to = 'atlantida'; const s6 = JSON.parse(JSON.stringify(s3)); s6.world.road.to = 'porto';
  ok('save: destino inválido ou igual à saída descarta a viagem', !G.sanitize(s5).world.road && !G.sanitize(s6).world.road);
  // mapa e criaturas da noite
  ok('mapa do mundo com viagem sem destino: rota só com a saída, herói na estrada', (() => { const v = G.mapView(s3, 'road'); return v.route && v.route.from === 'porto' && v.route.to === null && v.hero.road && v.hero.city === 'porto'; })());
  ok('mapa do mundo na floresta (viagem guardada): o herói aparece na floresta', (() => { const v = G.mapView(s3, 'forest'); return v.hero.forest && !v.hero.road; })());
  const nt = mk(66); nt.world.time = 23; G.startRoad(nt); let past = 0;
  for (let x = R.START + 3000; x < R.CROSS; x += 400) { const p = G.prowlSpot(nt, x, 1, 1400); if (p != null && (p > R.CROSS - 1200 || p < 0)) past++; }
  ok('criaturas da noite: sem destino, nenhuma nasce depois da placa nem em cima dela', past === 0);
});

section('encontros', () => {
  // encontros da viagem (src/game/encounters.js): planejador sem repetição, pedidos, pagamento uma vez só, regras de luta e save
  const R = G.ROAD, E = G.ENC;
  const trip = (seed, lv = 8, to = 'gorkhal') => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = 'porto'; st.hero.level = lv; st.world.time = 9; G.startRoad(st, to); return st; };
  const kindOf = e => D.encounters[e.t].kind;
  // 1) determinismo: a mesma viagem sorteia os mesmos encontros; chamar de novo não muda nada
  const a = trip(4242), b = trip(4242);
  ok('mesma viagem, mesmos encontros', JSON.stringify(a.world.road.ev) === JSON.stringify(b.world.road.ev) && a.world.road.ev.length > 0);
  const ev0 = JSON.stringify(a.world.road.ev); G.encEnsure(a); ok('planejar de novo não muda a viagem', JSON.stringify(a.world.road.ev) === ev0);
  // 2) 60 viagens seguidas (o mesmo herói, rotas variadas): ritmo, limites e variedade
  const st = G.newHero({ name: 'V', origin: 'humano', styleId: 'danca' }); st.seed = 777; st.hero.level = 8; st.world.time = 8;
  const order = D.cityOrder; let bad = [], seenT = {}, overlap = 0, prev = null, nTrips = 60;
  for (let n = 0; n < nTrips; n++) {
    const to = order[(order.indexOf(st.world.city) + 1 + (n % 3)) % order.length]; G.startRoad(st, to);
    const list = st.world.road.ev, fights = list.filter(e => kindOf(e) === 'fight').length, quests = list.filter(e => kindOf(e) === 'quest').length;
    if (list.length < 4 || list.length > 6) bad.push(`n${n}: ${list.length} encontros`);
    if (fights > 2 || quests > 2) bad.push(`n${n}: ${fights} lutas, ${quests} pedidos`);
    for (let i = 1; i < list.length; i++) { if (list[i].x - list[i - 1].x < 5000) bad.push(`n${n}: perto demais ${list[i - 1].x}→${list[i].x}`); if (kindOf(list[i]) === kindOf(list[i - 1]) && kindOf(list[i]) !== 'meet' && kindOf(list[i]) !== 'find') bad.push(`n${n}: dois ${kindOf(list[i])} seguidos`); }
    for (const e of list) { seenT[e.t] = (seenT[e.t] || 0) + 1; if (e.x < R.START + 3000 || e.x > R.LEN - R.GATE - 2000) bad.push(`n${n}: fora da faixa ${e.t}@${e.x}`);
      for (const k of e.k) { if (k < R.EDGE || k > R.LEN - R.EDGE) bad.push(`n${n}: ponto fora ${k}`); if (list.some(o => o !== e && Math.abs(o.x - k) < 1000)) bad.push(`n${n}: ponto ${e.t} colado em outro encontro`); }
      if (e.t === 'carroca' && e.v === 1 && !(e.k[0] < e.x)) bad.push('roda não está para trás'); if (e.t === 'herbalista' && !e.k.every(k => k > e.x)) bad.push('ervas não estão à frente'); }
    const ids = list.map(e => e.t); if (prev) overlap += ids.filter(t => prev.includes(t)).length; prev = ids;
    G.arriveRoad(st); G.advanceTime(st, 6 + (n % 4));        // a viagem leva horas: a próxima sai em outra hora (às vezes de noite)
  }
  ok('60 viagens: 4–6 encontros, ≤2 lutas e ≤2 pedidos, espaçados, nada colado', !bad.length, bad.slice(0, 5));
  ok(`todos os ${Object.keys(D.encounters).length} tipos de encontro aparecem`, Object.keys(D.encounters).every(t => seenT[t] > 0), seenT);
  // sem repetição: uma viagem divide com a anterior menos de 1,6 tipo em média (o sorteio puro dividiria ~2,2 de 6 entre 15)
  ok('viagens seguidas quase não repetem encontros', overlap / (nTrips - 1) < 1.6, (overlap / (nTrips - 1)).toFixed(2));
  // cada viagem tem 6 de 15 tipos (40% das viagens por tipo, em média); as lutas são só 3 tipos para até 2 vagas, então cada uma
  // aparece em ~2/3 das viagens: nenhum tipo passa de 70% e nenhum fica abaixo de 15%
  ok('nenhum tipo domina nem some (15% a 70% das viagens)', Object.values(seenT).every(c => c <= nTrips * 0.7 && c >= nTrips * 0.15), seenT);
  ok('memória de encontros vistos fica curta (2 viagens)', st.world.encSeen.length <= G.ENC_SEEN_MAX);
  // 3) floresta: um encontro por dia, o mesmo no mesmo dia; outro dia, outro (a menos que um pedido esteja em andamento)
  const fs0 = G.newHero({ name: 'F', origin: 'humano', styleId: 'danca' }); fs0.seed = 31337; fs0.hero.level = 8; fs0.world.time = 10;
  const f1 = JSON.stringify(G.encForest(fs0)); ok('floresta: o mesmo encontro no mesmo dia', JSON.stringify(G.encForest(fs0)) === f1 && fs0.world.fenc.ev.length === 1 && fs0.world.fenc.ev[0].x === G.ENC_FOREST.x);
  let fdiff = 0; for (let d = 0; d < 12; d++) { const before = fs0.world.fenc.ev[0].t; fs0.world.day++; G.encForest(fs0); if (fs0.world.fenc.ev[0].t !== before) fdiff++; }
  ok('floresta: dias seguidos trocam de encontro (≥ 8 de 12)', fdiff >= 8, fdiff);
  fs0.world.fenc.ev[0].s = E.ACTIVE; const keep = JSON.stringify(fs0.world.fenc.ev); fs0.world.day++; G.encForest(fs0); ok('floresta: pedido em andamento atravessa o dia', JSON.stringify(fs0.world.fenc.ev) === keep);
  ok('floresta: só encontros que existem na mata', Object.keys(D.encounters).filter(t => D.encounters[t].places.includes('forest')).every(t => ['tesouro', 'animal', 'herbalista', 'perdido', 'ferido', 'atacado', 'salteador'].includes(t)));
  // 4) um encontro forçado de cada tipo: os pedidos de ponta a ponta
  const force = (list, lv = 8) => { const s = trip(99, lv); s.world.road.ev = list.map((t, n) => { const [id, v] = t.split(':'), x = 6000 + n * 7000; return { t: id, v: +(v || 0), x, b: 'campos', s: 0, n: 0, m: 0, k: id === 'herbalista' ? [x + 1500, x + 2500, x + 3500] : id === 'carroca' ? [x - 2600] : ['mensageiro', 'patrulha', 'perdido'].includes(id) ? [x + 3500] : [] }; }); s.hero.gold = 500; s.hero.inventory.pot_hp_s = 1; return s; };
  let s = force(['carroca:1']); const g0 = s.hero.gold;
  ok('buscar: aceitar', G.encAccept(s, 'road', 0) && s.world.road.ev[0].s === E.ACTIVE);
  ok('buscar: devolver sem a roda não paga', G.encTurnIn(s, 'road', 0) === null);
  ok('buscar: pegar a roda', G.encPick(s, 'road', 0, 0) === 1 && G.encPick(s, 'road', 0, 0) === -1);
  const pb = G.encTurnIn(s, 'road', 0); ok('buscar: devolver paga ouro, xp, poção e renome — uma vez', pb && pb.gold > 0 && pb.xp > 0 && pb.items.length === 1 && pb.renown === 2 && s.hero.gold === g0 + pb.gold && G.encTurnIn(s, 'road', 0) === null, pb);
  s = force(['carroca:0']); const t0 = s.world.time, pf = G.encFixCart(s, 0);
  ok('consertar a roda: meia hora, paga e acaba', pf && pf.gold > 0 && Math.abs(s.world.time - t0 - 0.5) < 1e-6 && s.world.road.ev[0].s === E.DONE && G.encFixCart(s, 0) === null);
  s = force(['herbalista']); G.encAccept(s, 'road', 0); G.encPick(s, 'road', 0, 0); G.encPick(s, 'road', 0, 2);
  ok('colheita: 2 de 3 ervas aparecem no portão', G.encDue(s).length === 1 && G.encDue(s)[0].q === 'coleta');
  G.encPick(s, 'road', 0, 1); let got = G.encArrive(s); ok('colheita: paga no portão (com antídoto se colheu todas) e só uma vez', got.length === 1 && got[0].pay.gold > 0 && got[0].pay.items.includes('antidote') && G.encArrive(s).length === 0, got);
  s = force(['mensageiro']); G.encAccept(s, 'road', 0); const thief = G.encFoe(s, 'road', 0, 'ladrao');
  ok('entrega: a carta conta no portão', G.encDue(s).some(d => d.q === 'entrega'));
  G.encLose(s, thief); ok('entrega: perder para o ladrão perde a carta (e o pedido)', s.world.road.ev[0].s === E.GONE && !G.encDue(s).length);
  s = force(['mensageiro']); G.encAccept(s, 'road', 0); G.encWin(s, G.encFoe(s, 'road', 0, 'ladrao'));
  got = G.encArrive(s); ok('entrega: vencer o ladrão e entregar paga renome 3', got.length === 1 && got[0].pay.renown === 3 && got[0].pay.gold > 0);
  s = force(['mensageiro']); G.encAccept(s, 'road', 0); ok('entrega: dar a carta ao ladrão encerra sem pagar', G.encYieldLetter(s, 0) && !G.encDue(s).length);
  s = force(['perdido']); G.encAccept(s, 'road', 0); got = G.encArrive(s); ok('escolta: chegar junto paga renome 4', got.length === 1 && got[0].q === 'escolta' && got[0].pay.renown === 4);
  s = force(['perdido:1']); G.encAccept(s, 'road', 0); const amb = G.encFoe(s, 'road', 0, 'bandido'); G.encLose(s, amb);
  ok('escolta: perder a emboscada não perde o peregrino', s.world.road.ev[0].s === E.ACTIVE && s.world.road.ev[0].n >= 1);
  s = force(['patrulha:1']); G.encAccept(s, 'road', 0); ok('caçada: sem vencer o procurado, nada no portão', !G.encDue(s).length);
  const wanted = G.encFoe(s, 'road', 0, 'procurado'); G.encLose(s, wanted); ok('caçada: perder deixa tentar de novo', s.world.road.ev[0].s === E.ACTIVE);
  G.encWin(s, wanted); got = G.encArrive(s); const rw1 = G.encReward(s, 1);
  ok('caçada: vencer e chegar paga 1,8× uma luta e renome 5', got.length === 1 && got[0].pay.renown === 5 && Math.abs(got[0].pay.gold - Math.round(rw1.gold * 1.8)) <= 2, [got[0] && got[0].pay.gold, rw1.gold]);
  s = force(['ferido']); const pots = s.hero.inventory.pot_hp_s, rh = G.encHeal(s, 'road', 0, 'potion');
  ok('aliado: a poção sai da bolsa e ele vem junto (2 lutas)', rh && rh.ally && !s.hero.inventory.pot_hp_s && pots === 1 && G.encAlly(s).n === 2);
  const hf = G.fighterFromHero(s.hero); G.encPrepare(s, hf, null); ok('aliado: entra como regra da luta', hf.d.rules.some(r => r.id === 'aliado') && hf.allyName === G.encAlly(s).name);
  G.encAfterFight(s); ok('aliado: gasta uma luta', G.encAlly(s).n === 1); G.encAfterFight(s); ok('aliado: depois de 2 lutas segue só até o portão', !G.encAlly(s) && G.encDue(s).some(d => d.q === 'aliado'));
  s = force(['ferido']); s.hero.inventory = {}; ok('aliado: sem poção não cura', G.encHeal(s, 'road', 0, 'potion') === null && s.world.road.ev[0].s === E.NEW);
  const gH = s.hero.gold, cH = G.encHealCost(s), rg = G.encHeal(s, 'road', 0, 'gold'); ok('curandeiro: custa ouro e dá renome', rg && s.hero.gold === gH - cH + (rg.pay.gold || 0) && rg.pay.renown === 2);
  s = force(['altar']); const gA = s.hero.gold, cA = G.encOfferCost(s);
  ok('altar: oferenda custa ouro e dá o presságio da terra por 2 lutas', G.encOffer(s, 0) && s.hero.gold === gA - cA && s.hero.omen.id === 'campos' && s.hero.omen.n === 2 && !G.encOffer(s, 0));
  const hf2 = G.fighterFromHero(s.hero); G.encPrepare(s, hf2, { ambushed: true }); ok('presságio e emboscada entram como regras', hf2.d.rules.some(r => r.id === 'om_campos') && hf2.d.rules.some(r => r.id === 'emboscada'));
  s = force(['fogueira:1', 'tesouro']); const tR = s.world.time, rr = G.encRest(s, 0);
  ok('fogueira: 1 hora, descansado e (à noite) a pista do achado', Math.abs(s.world.time - tR - 1) < 1e-6 && s.hero.rested >= 2 && rr.tip === 1 && s.world.road.ev[1].r === 1);
  s = force(['ruinas:1']); const sr = G.encSearch(s, 0); ok('ruínas: acorda o saqueador (luta)', sr.fight && sr.fight.enc.role === 'guardiao' && s.world.road.ev[0].s === E.ACTIVE);
  const rx = G.encWin(s, sr.fight); ok('ruínas: vencer abre o baú', rx && rx.gold > 0 && s.world.road.ev[0].s === E.DONE);
  s = force(['ruinas:2']); const sl = G.encSearch(s, 0); ok('ruínas: inscrição dá experiência', sl.lore && sl.pay.xp > 0);
  s = force(['tesouro:2']); ok('brilho no mato: às vezes é isca (luta)', !!G.encLoot(s, 'road', 0).fight);
  s = force(['tesouro:0']); ok('brilho no mato: moedas', G.encLoot(s, 'road', 0).pay.gold > 0 && G.encLoot(s, 'road', 0) === null);
  s = force(['animal']); ok('bicho raro: chegar correndo espanta para sempre', G.encAnimal(s, 'road', 0, true).scared && s.world.road.ev[0].s === E.GONE && G.encAnimal(s, 'road', 0, false) === null);
  s = force(['animal']); ok('bicho raro: chegar andando dá a bênção da terra', G.encAnimal(s, 'road', 0, false).omen === 'campos' && s.hero.omen.n === 2);
  s = force(['mercador:2']); const stock = G.encStock(s, 0), gM = s.hero.gold;
  ok('mercador: 4 coisas (uma peça na variação 2), preços positivos', stock.length === 4 && stock.every(x => x.price > 0) && stock.some(x => x.kind === 'item' && D.items[x.id]));
  ok('mercador: comprar desconta e não vende duas vezes', G.encBuy(s, 0, 0) && s.hero.gold === gM - stock[0].price && !G.encBuy(s, 0, 0) && G.encStock(s, 0)[0].sold);
  s = force(['patrulha:0', 'bandidos']); ok('patrulha: conta onde está a próxima luta (no mapa)', G.encReport(s, 0).tip === 1 && s.world.road.ev[1].r === 1);
  ok('desconfiança: correndo vê de longe, de costas e dormindo bem menos', G.encNoticeR(true, true, false, false) > G.encNoticeR(true, false, false, false) && G.encNoticeR(true, false, false, true) < G.encNoticeR(true, false, false, false) * 0.5 && G.encNoticeR(true, false, true, false) < G.encNoticeR(true, false, false, false) * 0.5);
  // 5) rivais de encontro: ficha completa (nível, nome, título, arma e roupa que existem) e lutador válido para o motor
  s = force(['bandidos', 'duelo', 'atacado', 'ruinas:1', 'patrulha:1', 'mensageiro'], 14);
  const foes = [[0, 'bandido'], [1, 'duelista'], [2, 'bandido'], [2, 'vulto'], [3, 'guardiao'], [4, 'procurado'], [5, 'ladrao']].map(([i, r]) => G.encFoe(s, 'road', i, r));
  const badF = foes.filter(f => { const ff = G.fighterFromFoe(f); return !(f.level >= 1 && typeof f.name === 'string' && f.name && typeof f.title === 'string' && f.title && D.items[f.weapon] && D.items[f.body] && (!f.head || D.items[f.head]) && isFinite(ff.d.hpMax) && ff.d.hpMax > 0 && f.intro && f.line); });
  ok('rivais de encontro: ficha completa e lutador válido', !badF.length, badF.map(f => f.id + ' nv' + f.level + ' ' + f.name));
  ok('rival de encontro: mesmo encontro, mesmo rival', JSON.stringify(G.encFoe(s, 'road', 0, 'bandido')) === JSON.stringify(foes[0]));
  ok('duelo de estrada não custa ouro ao perder', foes[1].noPenalty === true && !foes[0].noPenalty);
  ok('rival na média do herói (procurado acima)', foes[0].level >= 13 && foes[0].level <= 15 && foes[5].level >= foes[0].level, foes.map(f => f.level));
  // 6) luta de verdade: as regras do encontro fazem o que dizem
  s = force(['ferido', 'altar']); G.encHeal(s, 'road', 0, 'potion'); s.hero.omen = { id: 'costa', n: 2 };
  const foeD = Object.assign({}, G.encFoe(s, 'road', 0, 'bandido'), { ambushed: true }), hF = G.fighterFromHero(s.hero); G.encPrepare(s, hF, foeD);
  const BB = C.create({ hero: hF, foe: G.fighterFromFoe(foeD), seed: 3, foeDef: foeD }); BB.out = []; C.begin(BB);
  ok('emboscada: o rival começa Exposto', !!BB.e.status.exposed);
  ok('Favor do Mar: começa com barreira', BB.p.status.barrier && BB.p.status.barrier.amount > 0);
  const hp0 = BB.e.hp; G.ITEM_RULES.aliado.onTurn({ B: BB, f: BB.p, t: BB.e }); const hp1 = BB.e.hp; G.ITEM_RULES.aliado.onTurn({ B: BB, f: BB.p, t: BB.e });
  ok('aliado: golpeia a cada 2 turnos, perto de 5% da vida do rival (×1,25 com Exposto)', hp1 === hp0 && hp0 - BB.e.hp >= Math.round(BB.e.d.hpMax * 0.05) && hp0 - BB.e.hp <= Math.round(BB.e.d.hpMax * 0.05 * 1.3) + 1, [hp0, BB.e.hp, BB.e.d.hpMax]);
  // 7) resultado da luta: o encontro fecha uma vez, pela vitória ou pela derrota
  s = force(['atacado']); const fa = G.encFoe(s, 'road', 0, 'bandido'), Bq = C.create({ hero: G.fighterFromHero(s.hero), foe: G.fighterFromFoe(fa), seed: 4, foeDef: fa }); Bq.out = [];
  const ra = G.applyFightResult(s, Bq, fa, 'win'); ok('defender o viajante: vitória paga o presente e renome', ra.enc && ra.enc.renown === 3 && s.world.road.ev[0].s === E.DONE, ra.enc);
  s = force(['bandidos']); const fb = G.encFoe(s, 'road', 0, 'bandido'); G.applyFightResult(s, Bq, fb, 'lose'); ok('perder para o bando: ele vai embora', s.world.road.ev[0].s === E.GONE);
  s = force(['duelo']); const fd = G.encFoe(s, 'road', 0, 'duelista'), gD = s.hero.gold, rd = G.applyFightResult(s, Bq, fd, 'lose'); ok('perder o duelo: sem multa, duelo encerrado', rd.penalty === 0 && s.hero.gold === gD && s.world.road.ev[0].s === E.DONE);
  s = force(['bandidos']); s.hero.omen = { id: 'campos', n: 1 }; const fc = G.encFoe(s, 'road', 0, 'bandido'), rc = G.applyFightResult(s, Bq, fc, 'win');
  ok('Sorte do Caminho: +25% de ouro na vitória e o presságio acaba', rc.omenGold > 0 && Math.abs(rc.omenGold - Math.round((rc.gold - rc.omenGold) * 0.25)) <= 1 && !s.hero.omen, [rc.gold, rc.omenGold]);
  // 8) save: o que é estranho é limpo sem perder o resto
  s = force(['ferido', 'herbalista']); G.encHeal(s, 'road', 0, 'potion'); G.encAccept(s, 'road', 1); G.encPick(s, 'road', 1, 0); s.world.road.ev[1].fx = 7777;
  const sv = G.sanitize(JSON.parse(JSON.stringify(s))); ok('save: encontros, aliado e pedidos voltam iguais', JSON.stringify(sv.world.road.ev) === JSON.stringify(s.world.road.ev) && sv.world.road.ally && sv.world.road.ally.n === 2);
  const junk = JSON.parse(JSON.stringify(s)); junk.world.road.ev.push({ t: 'dragao', x: 5 }, null, 'x'); junk.world.road.ev[0].x = 1e9; junk.world.road.ev[0].v = 9; junk.hero.omen = { id: 'lua', n: 5 }; junk.world.encSeen = Array(40).fill('altar').concat([3, null]); junk.world.fenc = { day: 'a', ev: [{ t: 'mercador', x: 10 }] };
  const sj = G.sanitize(junk); ok('save: tipo desconhecido sai, posição e variação voltam para a faixa', sj.world.road.ev.length === 2 && sj.world.road.ev[0].x <= R.LEN - R.EDGE && sj.world.road.ev[0].v < D.encounters.ferido.nv);
  ok('save: presságio inválido some, lista de vistos curta e só texto, encontro da mata que não existe lá sai', sj.hero.omen === null && sj.world.encSeen.length <= G.ENC_SEEN_MAX && sj.world.encSeen.every(x => typeof x === 'string') && !sj.world.fenc);
  const oldS = JSON.parse(JSON.stringify(s)); delete oldS.hero.omen; delete oldS.world.encSeen; delete oldS.world.road.ev; delete oldS.world.road.ally;
  const so = G.sanitize(oldS); ok('save antigo (sem encontros): carrega e a viagem ganha encontros na estrada', so.hero.omen === null && Array.isArray(so.world.encSeen) && (G.encEnsure(so), so.world.road.ev.length >= 4));
});

section('vida e fadiga', () => {
  const V = G.VITALS, fresh = () => G.newHero({ name: 'V', origin: 'humano', styleId: 'danca', seed: 41 });
  let s = fresh(), h = s.hero, f0 = G.fighterFromHero(h);
  ok('herói novo: vida cheia, sem fadiga', G.hpf(h) === 1 && G.fatigue(h) === 0 && f0.hp === f0.d.hpMax);
  h.hpf = 0.5; ok('a luta começa com a vida guardada', G.fighterFromHero(h).hp === Math.round(f0.d.hpMax * 0.5));
  h.hpf = 1; h.fatigue = 2; const f2 = G.fighterFromHero(h);
  ok('fadiga 2: −16% de força', Math.abs(f2.dmgMul - f0.dmgMul * 0.84) < 1e-3, [f2.dmgMul, f0.dmgMul]);
  ok('fadiga 2: −16% de esquiva', Math.abs(f2.d.dodge - f0.d.dodge * 0.84) < 1e-6 && f2.fatigue === 2);
  ok('fadiga não mexe na vida máxima', f2.d.hpMax === f0.d.hpMax);
  // fim de luta (B de mentira: só o que vitalsAfterFight lê)
  const B = (hp, max = 100) => ({ p: { hp, d: { hpMax: max } } });
  s = fresh(); h = s.hero;
  let r = G.vitalsAfterFight(s, B(0), {}, 'lose');
  ok('derrota: sai carregado com 20% e +1 de fadiga', h.hpf === V.LOSE_HP && h.fatigue === 1 && r.fatGained === 1 && r.hpBefore === 1);
  for (let i = 0; i < 4; i++) G.vitalsAfterFight(s, B(0), {}, 'lose');
  ok('fadiga para em 3 (como no antigo)', G.fatigue(h) === 3);
  s = fresh(); h = s.hero; G.vitalsAfterFight(s, B(37), {}, 'win'); ok('vitória: guarda a vida que sobrou', h.hpf === 0.37 && h.fatigue === 0);
  G.vitalsAfterFight(s, B(1, 1000), {}, 'win'); ok('vitória por um fio: no mínimo 5%', h.hpf === 0.05);
  s = fresh(); h = s.hero; G.vitalsAfterFight(s, B(44), {}, 'yield'); ok('desistir não cansa e guarda a vida', h.hpf === 0.44 && h.fatigue === 0);
  s = fresh(); h = s.hero; h.hpf = 0.8; G.vitalsAfterFight(s, B(0), { noPenalty: true }, 'lose'); ok('prova perdida não fere nem cansa', h.hpf === 0.8 && h.fatigue === 0);
  s = fresh(); h = s.hero; G.vitalsAfterFight(s, B(0), {}, 'draw'); ok('empate caído conta como derrota', h.fatigue === 1 && h.hpf === V.LOSE_HP);
  // luta de verdade pelo caminho do jogo: a vida do fim fica, as 2 horas da luta não curam
  s = bots.heroAt('danca', 10, 901); const foe = G.quickDuels(s)[1], Bf = bots.fight(s, foe, 'skilled'), endF = Math.max(0.05, Bf.p.hp / Bf.p.d.hpMax);
  const rw = G.applyFightResult(s, Bf, foe, Bf.result);
  ok('resultado traz a vida e a fadiga', rw.vitals && typeof rw.vitals.hpf === 'number' && 'fatGained' in rw.vitals);
  if (Bf.result === 'win') ok('as horas da luta não devolvem vida', Math.abs(s.hero.hpf - +endF.toFixed(4)) < 1e-4, [s.hero.hpf, endF]);
  else ok('derrota real: 20% e fadiga', s.hero.hpf === V.LOSE_HP && s.hero.fatigue === 1);
  // relógio, camas, fogueira, poção
  s = fresh(); h = s.hero; h.hpf = 0.3; s.world.time = 8; G.advanceTime(s, 6); ok('6 horas fora da luta: +18%', Math.abs(h.hpf - 0.48) < 1e-6, h.hpf);
  h.hpf = 0.3; h.fatigue = 2; const day0 = s.world.day; s.world.time = 22; G.sleepUntilMorning(s, 'room');
  ok('quarto: vida cheia, fadiga zero, Descansado, dia seguinte', h.hpf === 1 && h.fatigue === 0 && h.rested === 3 && s.world.day === day0 + 1 && s.world.time === 6);
  h.fatigue = 2; ok('quarto cobra o curandeiro: +15 por nível de fadiga', G.roomCost(h) === G.restCost(h) + 30);
  h.hpf = 0.3; h.fatigue = 2; h.awake = 2; G.campfireVitals(s); ok('fogueira: +25%, −1 de fadiga, conta como noite', Math.abs(h.hpf - 0.55) < 1e-6 && h.fatigue === 1 && h.awake === 0);
  h.hpf = 0.4; h.inventory = { pot_hp_s: 2, pot_mp_s: 1 }; let got = G.drinkOutside(s, 'pot_hp_s');
  ok('poção pequena fora da luta: +30% e gasta uma', Math.abs(got - 0.3) < 1e-6 && h.inventory.pot_hp_s === 1);
  ok('poção de mana não cura vida', G.drinkOutside(s, 'pot_mp_s') === 0 && h.inventory.pot_mp_s === 1);
  h.hpf = 1; ok('vida cheia: não gasta poção', G.drinkOutside(s, 'pot_hp_s') === 0 && h.inventory.pot_hp_s === 1);
  // noites em claro
  s = fresh(); h = s.hero; s.world.time = 10; G.advanceTime(s, 24); G.advanceTime(s, 24); ok('duas noites em claro: ainda nada', h.fatigue === 0 && h.awake === 2);
  G.advanceTime(s, 24); ok('três noites em claro: +1 de fadiga (como no antigo)', h.fatigue === 1 && h.awakeNews === 1 && h.awake === 0);
  G.advanceTime(s, 48); G.sleepUntilMorning(s, 'street'); ok('dormir zera a conta das noites', h.awake === 0);
  // rua: risco cresce com o ouro carregado, a mesma noite dá o mesmo resultado, o banco não é tocado
  s = fresh(); h = s.hero; h.gold = 0; const c0 = G.robChance(h); h.gold = 99999; const cMax = G.robChance(h); h.gold = 100; const cMid = G.robChance(h);
  ok('chance de ladrão: 22% sem ouro, 45% com a bolsa pesada', c0 === V.ROB_BASE && cMax === V.ROB_MAX && cMid > c0 && cMid < cMax, [c0, cMid, cMax]);
  const night = (gold, day) => { const t = fresh(); t.hero.gold = gold; t.hero.hpf = 0.4; t.hero.fatigue = 2; t.world.day = day; t.world.time = 22; G.bankDeposit(t, 0); t.hero.bank = { gold: 500, low: 500, vault: [], log: [], news: 0, earned: 0 }; return { t, r: G.sleepUntilMorning(t, 'street') }; };
  const a1 = night(400, 7), a2 = night(400, 7); ok('mesma noite, mesmo resultado (recarregar não muda)', JSON.stringify(a1.r) === JSON.stringify(a2.r));
  let robbed = 0, okRob = true, okCalm = true, okBank = true; const N = 300;
  for (let d = 1; d <= N; d++) { const { t, r: rr } = night(400, d); okBank = okBank && t.hero.bank.gold >= 500;
    if (rr.robbed) { robbed++; const k = rr.gold / 400; okRob = okRob && k >= 0.25 - 1e-9 && k <= 0.4 + 0.01 && t.hero.fatigue === 2 && Math.abs(t.hero.hpf - 0.5) < 1e-6; }
    else okCalm = okCalm && t.hero.fatigue === 0 && Math.abs(t.hero.hpf - 0.7) < 1e-6; }
  const want = G.robChance(Object.assign({}, fresh().hero, { gold: 400 }));
  ok('ladrão aparece na frequência anunciada (±7 pontos em 300 noites)', Math.abs(robbed / N - want) < 0.07, [robbed / N, want]);
  ok('roubado: leva 25–40% da bolsa, noite ruim (+10%), fadiga fica', okRob); ok('noite tranquila: +30% e a fadiga some', okCalm); ok('o ouro do banco nunca é roubado', okBank);
  const z = night(0, 3); ok('bolsa vazia: nada a levar', z.t.hero.gold === 0 && z.r.gold === 0);
  // save: antigos chegam sem os campos; lixo é limpo; ida e volta mantém
  s = fresh(); const old = JSON.parse(JSON.stringify(s)); delete old.hero.hpf; delete old.hero.fatigue;
  let sv = G.sanitize(old); ok('save de antes: vida cheia, sem fadiga', sv.hero.hpf === 1 && sv.hero.fatigue === 0);
  old.hero.hpf = 7; old.hero.fatigue = 9; old.hero.awake = -3; sv = G.sanitize(old); ok('valores estranhos são limitados', sv.hero.hpf === 1 && sv.hero.fatigue === 3 && sv.hero.awake === 0);
  old.hero.hpf = 0; sv = G.sanitize(old); ok('vida zero no save vira 5% (nunca começa morto)', sv.hero.hpf === 0.05);
  old.hero.hpf = 'x'; sv = G.sanitize(old); ok('vida que não é número vira cheia', sv.hero.hpf === 1);
  s.hero.hpf = 0.42; s.hero.fatigue = 2; sv = G.sanitize(JSON.parse(JSON.stringify(s))); ok('ida e volta no save', sv.hero.hpf === 0.42 && sv.hero.fatigue === 2);
});

section('banco', () => {
  const fresh = (gold = 1000, level = 5) => { const st = G.newHero({ name: 'B', origin: 'humano', styleId: 'danca', seed: 7 }); st.hero.gold = gold; st.hero.level = level; return st; };
  let s = fresh(), h = s.hero;
  ok('guardar move da bolsa para o banco', G.bankDeposit(s, 400) === 400 && h.gold === 600 && h.bank.gold === 400);
  ok('não guarda mais do que carrega, nem lixo', G.bankDeposit(s, 9999) === 600 && h.gold === 0 && G.bankDeposit(s, -5) === 0 && G.bankDeposit(s, 'x') === 0);
  ok('o depósito de hoje não rende hoje', G.bankTomorrow(h) === 0 && G.bankDays(s, 1) === 0);
  ok('no dia seguinte rende 1% (com teto)', G.bankDays(s, 1) === Math.min(G.bankCap(h), 10) && h.bank.gold === 1000 + Math.min(G.bankCap(h), 10));
  s = fresh(0); h = s.hero; h.bank = G.sanitizeBank({ gold: 600, low: 600 }); G.bankWithdraw(s, 500);
  ok('sacar baixa o menor saldo do dia', h.bank.low === 100 && G.bankTomorrow(h) === 1 && h.gold === 500);
  s = fresh(0, 10); h = s.hero; h.bank = G.sanitizeBank({ gold: 1e6, low: 1e6 });
  ok('teto por dia: 60% do quarto', G.bankCap(h) === Math.round(G.restCost(h) * 0.6) && G.bankDays(s, 1) === G.bankCap(h));
  ok('dormir só para render nunca compensa (teto < quarto)', G.bankCap(h) < G.restCost(h));
  // o truque do antigo: guardar à noite, dormir, sacar de manhã
  s = fresh(5000, 10); h = s.hero; s.world.time = 22; G.bankDeposit(s, 4000); G.sleepUntilMorning(s, 'street'); ok('guardar à noite e dormir não rende', h.bank.gold === 4000, h.bank.gold);
  // dias que viram viajando também pagam
  s = fresh(0, 5); h = s.hero; h.bank = G.sanitizeBank({ gold: 800, low: 800 }); s.world.time = 20; G.advanceTime(s, 10);
  ok('viajar e virar o dia paga juros', h.bank.gold === 808 && h.bank.news === 8, h.bank);
  ok('aviso de juros aparece uma vez', G.bankTakeNews(h) === 8 && G.bankTakeNews(h) === 0);
  for (let i = 0; i < 25; i++) { h.gold = 1; G.bankDeposit(s, 1); }
  ok('extrato guarda só as 10 últimas', h.bank.log.length === G.BANK.LOG);
  // a multa de derrota só vê a bolsa
  s = fresh(1000); h = s.hero; const pen0 = G.lossPenalty(h); G.bankDeposit(s, 1000); ok('ouro no banco fora da multa de derrota', pen0 === 50 && G.lossPenalty(h) === 0);
  // cofre
  s = fresh(0); h = s.hero; const wid = Object.keys(D.items).find(id => D.items[id].slot === 'weapon' && D.items[id].tier === 1), cid = 'pot_hp_s';
  h.bag = [wid, wid]; ok('cofre: guarda uma peça da bolsa', G.vaultPut(s, wid) && h.bag.length === 1 && h.bank.vault[0] === wid);
  h.bag.push(cid); ok('cofre recusa consumível', !G.vaultPut(s, cid));
  h.enchants = { [wid]: { id: 'fogo' } }; G.sell(h, wid); ok('vender a última da bolsa não apaga o encantamento da guardada', !!h.enchants[wid] && G.inVault(h, wid));
  ok('pegar do cofre volta para a bolsa', G.vaultTake(s, wid) && h.bag.includes(wid) && !h.bank.vault.length);
  h.bank.vault = Array(G.BANK.VAULT).fill(wid); h.bag = [wid]; ok('cofre cheio (30) recusa', !G.vaultPut(s, wid));
  h.bank.vault = [wid]; h.bag = Array(60).fill(wid); ok('bolsa cheia (60): não tira do cofre', !G.vaultTake(s, wid));
  // save
  const bad = G.sanitizeBank({ gold: -40, low: 99, vault: ['nao_existe', cid, wid], log: [{ k: 'hack', g: 1 }, { k: 'dep', g: 5, d: 2 }], news: 'x' });
  ok('banco estranho no save é limpo', bad.gold === 0 && bad.low === 0 && JSON.stringify(bad.vault) === JSON.stringify([wid]) && bad.log.length === 1 && bad.news === 0, bad);
  s = fresh(); delete s.hero.bank; let sv = G.sanitize(JSON.parse(JSON.stringify(s))); ok('save de antes: conta vazia', sv.hero.bank && sv.hero.bank.gold === 0 && Array.isArray(sv.hero.bank.vault));
  G.bankDeposit(s, 321); sv = G.sanitize(JSON.parse(JSON.stringify(s))); ok('ida e volta no save', sv.hero.bank.gold === 321);
});

section('nome e sexo', () => {
  // o corpo combina com o nome (usuário: "Tem mulher com nome no masculino e vice versa"): duelos, culturas, estrada, moradores, vampiros
  const fem = D.duelNames.f, mal = D.duelNames.m, MASC = /^(o |Ele )|\b(Salteador|Saqueador|Caçador|Desertor|Ladrão|Procurado|Mercador|Mensageiro|Peregrino|Perdido|Gladiador|ferido)\b|O chefe/;
  const FEMW = /^(a |Ela )|\b(Salteadora|Saqueadora|Caçadora|Desertora|Ladra|Procurada|Mercadora|Mensageira|Peregrina|Perdida|Gladiadora|ferida)\b|A chefe/;
  ok('listas de duelo sem nome repetido entre os sexos', !fem.some(n => mal.includes(n)) && fem.length >= 10 && mal.length >= 10);
  ok('forSex: masculino, feminino e palavra neutra', D.forSex('o Manco|a Manca', 'm') === 'o Manco' && D.forSex('o Manco|a Manca', 'f') === 'a Manca' && D.forSex('Sem-Medo', 'f') === 'Sem-Medo');
  ok('culturas com nomes dos dois sexos', D.cultureOrder.every(c => !D.cultures[c].names || (D.cultures[c].names.m.length && D.cultures[c].names.f.length)));
  // 1) quadro de duelos: 40 dias × níveis × origens — o primeiro nome é da lista do sexo do corpo, e o apelido está no gênero dele
  let bad = [], nf = 0, nd = 0;
  for (let d = 0; d < 40; d++) for (const lv of [3, 12]) {
    const hs = bots.heroAt('danca', lv, 9000 + d * 7); hs.world.day = d + 1;
    for (const f of G.quickDuels(hs)) {
      const sx = f.look.sex, first = f.name.split(' ')[0], rest = f.name.split(' ').slice(1).join(' '), C = f.culture && D.cultures[f.culture];
      const list = C && C.names ? C.names[sx] : D.duelNames[sx]; nd++; if (sx === 'f') nf++;
      if (!list.includes(first)) bad.push(`${f.name} (${sx})`);
      if (!D.duelNames.epithet.some(e => D.forSex(e, sx) === rest)) bad.push(`apelido ${f.name} (${sx})`);
      if (sx === 'f' && f.look.beard) bad.push(`barba em ${f.name}`);
    }
  }
  ok(`duelos: nome e apelido no sexo do corpo (${nd} duelos, ${nf} mulheres)`, !bad.length && nf > nd * 0.25 && nf < nd * 0.55, bad.slice(0, 4).join(', '));
  // 2) estrada: 30 viagens, todo papel de rival e todo viajante — nada de "|" cru, nada de palavra do outro gênero
  bad = []; let foesF = 0, npcF = 0;
  for (let n = 0; n < 30; n++) {
    const st = G.newHero({ name: 'S', origin: 'humano', styleId: 'danca' }); st.seed = 5100 + n; st.world.city = D.cityOrder[n % 4]; st.hero.level = 8; st.world.time = 9; G.startRoad(st, D.cityOrder[(n + 1) % 4]);
    st.world.road.ev.forEach((e, i) => {
      for (const role of ['bandido', 'guardiao', 'ladrao', 'procurado', 'duelista']) {
        const f = G.encFoe(st, 'road', i, role), sx = f.look.sex, txt = [f.name, f.title, f.intro, f.defeat].join(' · ');
        if (sx === 'f') foesF++;
        if (/\|/.test(txt)) bad.push(`"|" em ${txt}`);
        if (sx === 'f' && MASC.test(f.title + ' · ' + f.intro + ' · ' + f.defeat + ' · ' + f.name.split(' ').slice(1).join(' '))) bad.push(`mulher no masculino: ${txt}`);
        if (sx === 'm' && FEMW.test(f.title + ' · ' + f.intro + ' · ' + f.defeat + ' · ' + f.name.split(' ').slice(1).join(' '))) bad.push(`homem no feminino: ${txt}`);
      }
      const v = G.encNpc(st, 'road', i); if (v.sex === 'f') npcF++;
      if (/\|/.test(v.role) || (v.sex === 'f' ? MASC : FEMW).test(v.role) || v.look.sex !== v.sex) bad.push(`viajante ${v.name} (${v.sex}): ${v.role}`);
    });
  }
  ok(`estrada: nomes, títulos e textos no gênero de quem luta (${foesF} rivais e ${npcF} viajantes mulheres)`, !bad.length && foesF > 20 && npcF > 5, bad.slice(0, 3).join(' / '));
  // 3) moradores com sexo explícito; os que tinham título na frente do nome (Vigia, Sentinela) são homens
  const npcs = []; for (const c in D.npcs) for (const k in D.npcs[c]) { const v = D.npcs[c][k]; (Array.isArray(v) ? v : [v]).forEach(n => n && n.name && npcs.push(n)); }
  ok(`moradores: todo mundo com look.sex (${npcs.length})`, npcs.length >= 40 && npcs.every(n => n.look && (n.look.sex === 'm' || n.look.sex === 'f')));
  ok('Vigia Ruk, Vigia Dolgrim e Sentinela Faelar são homens', ['Vigia Ruk', 'Vigia Dolgrim', 'Sentinela Faelar'].every(nm => npcs.find(n => n.name === nm).look.sex === 'm'));
  // 4) vampiros da noite: o sexo vem do nome
  bad = []; for (let d = 1; d <= 30; d++) { const st = bots.heroAt('danca', 8, 300 + d); st.world.day = d; st.world.time = 22; for (const v of G.nightVampires(st)) if (D.vampFem.includes(v.name.split(' ')[0]) !== (v.look.sex === 'f')) bad.push(v.name); }
  ok('vampiros: sexo do corpo combina com o nome', !bad.length, bad.slice(0, 3).join(', '));
  // 5) um nome, uma pessoa: o primeiro nome de vampiro de rua não repete chefe nenhum (Morwen virou só a Rainha da Cova)
  const st5 = bots.heroAt('danca', 20, 5), bosses = [];
  for (const id in D.rivals) bosses.push(D.rivals[id].name.split(/[ ,]/)[0]);
  for (const id of D.subOrder) { const f = G.subRiteFoe(st5, id); if (f) bosses.push(f.name.split(' ')[0]); }
  for (const id in D.lineages) { const f = G.riteFoe(st5, id); if (f && f.name) bosses.push(f.name.split(' ')[0]); }
  const clash = D.vampNames.first.filter(n => bosses.includes(n));
  ok(`vampiros: nenhum primeiro nome igual ao de um chefe (${bosses.length} chefes)`, !clash.length && bosses.includes('Morwen') && D.vampFem.every(n => D.vampNames.first.includes(n)), clash.join(', '));
});

section('save', () => {
  // dados estranhos são limpos sem perder o resto (jogadores editam saves)
  const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' });
  st.hero.skills.push('nao_existe', 'blink'); st.hero.loadout = ['nao_existe', 'blink', 'blink']; st.hero.gold = -50; st.hero.mats.seiva = 3;
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('habilidade desconhecida sai', !sv.hero.skills.includes('nao_existe') && sv.hero.skills.includes('blink'));
  ok('barra sem repetidos nem desconhecidos', JSON.stringify(sv.hero.loadout.filter(x => x === 'blink')) === '["blink"]' && !sv.hero.loadout.includes('nao_existe'), sv.hero.loadout);
  ok('ouro negativo vira 0', sv.hero.gold === 0); ok('materiais ficam', sv.hero.mats.seiva === 3);
  let threw = false; try { G.sanitize({}); } catch (e) { threw = true; } ok('save sem herói é recusado', threw);
});

section('save durável', () => {
  // o save mora em duas casas (localStorage e IndexedDB). Aqui as duas são de mentira, para provar as regras sem navegador:
  // vale a cópia mais nova, gravar segue funcionando com uma casa cheia, e um save que não abre nunca é jogado fora.
  const store = {}, ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { if (ls.full) { const e = new Error('cheio'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
  const hadLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true, writable: true });
  try {
    if (!AoB.Save) (0, eval)(require('fs').readFileSync(require('path').join(__dirname, '..', 'src/core/save.js'), 'utf8'));
    const S = AoB.Save, I = S.IDB, put = {};
    I.db = { transaction: () => ({ objectStore: () => ({ put: (v, k) => { put[k] = v; }, delete: k => { delete put[k]; } }) }) };
    const hero = n => { const st = G.newHero({ name: n, origin: 'humano', styleId: 'danca' }); st.hero.gold = 100; return st; };
    const a = hero('Alfa'); ok('grava nas duas casas', S.write(1, a) && !!store['aob2.slot.1'] && !!put['aob2.slot.1'] && I.cache['aob2.slot.1'] === store['aob2.slot.1']);
    // outro projeto do mesmo endereço apaga o localStorage
    for (const k of Object.keys(store)) delete store[k];
    let r = S.read(1); ok('localStorage apagado: volta da cópia durável', r.state && r.state.hero.name === 'Alfa' && r.restored === true, r.error && r.error.message);
    ok('slot não aparece vazio', !S.summary(1).empty && S.firstFreeSlot() !== 1);
    // localStorage cheio: segue gravando na cópia durável e lê a mais nova
    ls.full = true; let full = 0; const off = AoB.bus.on('storage-full', () => full++), offF = AoB.bus.on('storage-fail', () => full += 100);
    a.hero.gold = 555; const w = S.write(1, a); ls.full = false;
    ok('cheio: gravou só na durável, avisou sem dar falha', w === true && full === 1, { w, full });
    store['aob2.slot.1'] = JSON.stringify(Object.assign(hero('Alfa'), { savedAt: 1 }));                   // cópia velha no localStorage
    ok('vale a cópia mais nova', S.read(1).state.hero.gold === 555);
    // nenhuma das casas grava: falha avisada
    const db = I.db; I.db = null; ls.full = true; full = 0; ok('nenhuma casa grava: false + aviso', S.write(1, a) === false && full === 100); ls.full = false; I.db = db; off(); offF();
    // save danificado não some ao gravar por cima
    store['aob2.slot.2'] = '{quebrado'; ok('danificado aparece como danificado', S.summary(2).damaged === true);
    S.write(2, hero('Beta')); ok('danificado guardado em .rescue', store['aob2.slot.2.rescue'] === '{quebrado' && I.cache['aob2.slot.2.rescue'] === '{quebrado');
    // arquivo: exporta, importa, recusa o que não é herói
    const txt = S.exportText(1); let st2 = null; try { st2 = S.importText(txt); } catch (e) { /* falha abaixo */ }
    ok('cópia em arquivo ida e volta', st2 && st2.hero.name === 'Alfa' && st2.hero.gold === 555);
    let why = ''; try { S.importText('{"hero":{}}'); } catch (e) { why = e.message; } ok('arquivo estranho recusado com motivo', /não é um herói/.test(why), why);
    // idade da última cópia em arquivo (o menu de pausa mostra; o lembrete usa): nunca, hoje, ontem, há N dias
    delete store['aob2.copy.3']; delete I.cache['aob2.copy.3']; const ago0 = S.copyAgo(3);
    store['aob2.copy.3'] = String(Date.now() - 1000); const ago1 = S.copyAgo(3);
    store['aob2.copy.3'] = String(Date.now() - 2.5 * 864e5); const ago2 = S.copyAgo(3);
    I.cache['aob2.copy.3'] = String(Date.now() - 1.2 * 864e5); const ago3 = S.copyAgo(3);     // vale a mais nova das duas casas
    ok('idade da cópia: nunca → hoje → há 2 dias → ontem', ago0 === 'nunca' && ago1 === 'hoje' && ago2 === 'há 2 dias' && ago3 === 'ontem', [ago0, ago1, ago2, ago3].join(', '));
    delete store['aob2.copy.3']; delete I.cache['aob2.copy.3'];
    S.delete(1); ok('apagar limpa as duas casas', !store['aob2.slot.1'] && !I.cache['aob2.slot.1'] && !put['aob2.slot.1'] && S.summary(1).empty);
    I.db = null; I.cache = {};
  } finally { if (hadLS) Object.defineProperty(globalThis, 'localStorage', hadLS); else delete globalThis.localStorage; }
});

// ======================================================================================================================
// avisos de primeira vez (src/data/tips.js): cada um bem formado, com tecla de verdade, sem tecla no toque, usado em algum lugar
section('avisos primeira vez', () => {
  const T = D.firstTips, ids = Object.keys(T || {});
  ok('tabela existe e tem os avisos da praça, estrada e luta', ids.length >= 20 && ['move', 'npc', 'night', 'road', 'combat_range', 'combat_telegraph', 'loot'].every(i => T[i]), ids.length);
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const inputSrc = read('src/core/input.js'), actions = new Set(eval(inputSrc.match(/const ACTIONS = (\[[^\]]*\])/)[1]));
  const allSrc = ['src/ui/dawn.js', 'src/scenes/heaven.js', 'src/scenes/skycity.js', 'src/scenes/angelfight.js', 'src/scenes/ltzfight.js', 'src/scenes/plaza.js', 'src/scenes/road.js', 'src/scenes/unlock.js', 'src/ui/unlocks.js', 'src/scenes/forest.js', 'src/scenes/cave.js', 'src/scenes/region.js', 'src/ui/regions.js', 'src/ui/alchemy.js', 'src/ui/cityquests.js', 'src/scenes/combat.js', 'src/scenes/encounters.js', 'src/scenes/prowl.js', 'src/ui/result.js', 'src/ui/side.js', 'src/ui/sheet.js', 'src/ui/worldmap.js', 'src/scenes/ride.js'].map(read).join('\n');
  const jsUnder = d => fs.readdirSync(path.join(__dirname, '..', d)).filter(f => f.endsWith('.js')).map(f => read(d + '/' + f)).join('\n');
  const pages = new Set([...['src/ui', 'src/scenes', 'src/game'].map(jsUnder).join('\n').matchAll(/(?:Guide\.page|guidePage)\(\{ id: '([a-z]+)'/g)].map(m => m[1]));
  const VARS = new Set(['n', 'city', 'weapons', 'res', 'how', 'rule']);       // o que quem chama preenche (o resto vira tecla)
  const holes = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
  const badShape = [], badKey = [], touchKey = [], noTouch = [], badIcon = [], badPage = [], unused = [], long = [];
  for (const id of ids) {
    const t = T[id];
    if (!t || typeof t.text !== 'string' || !t.text.trim() || (t.touch !== undefined && typeof t.touch !== 'string')) { badShape.push(id); continue; }
    for (const h of holes(t.text)) if (!VARS.has(h) && !actions.has(h)) badKey.push(`${id}:{${h}}`);
    if (t.touch) for (const h of holes(t.touch)) if (!VARS.has(h)) touchKey.push(`${id}:{${h}}`);
    if (!t.touch && holes(t.text).some(h => actions.has(h))) noTouch.push(id);       // tem tecla e nenhum texto para o toque
    if (!iconNames.has(t.icon)) badIcon.push(`${id}:${t.icon}`);
    if (t.page && !pages.has(t.page)) badPage.push(`${id}:${t.page}`);
    const used = id.startsWith('city_') ? /first\('city_' \+ city\.id/.test(allSrc) && D.cities[id.slice(5)] : id.startsWith('region_') ? /first\('region_' \+ id/.test(allSrc) && D.regions[id.slice(7)] : new RegExp(`first\\('${id}'|first\\(near\\.p\\.id\\)`).test(allSrc) && (allSrc.includes(`'${id}'`) || ['gate', 'beco', 'bank'].includes(id));
    if (!used) unused.push(id);
    if ((t.touch || t.text).length > 240 || t.text.length > 240) long.push(id);
  }
  ok('todo aviso tem texto (e o do toque é texto)', !badShape.length, badShape);
  ok('{…} no texto é tecla de uma ação ou valor que quem chama preenche', !badKey.length, badKey);
  ok('no toque nenhuma tecla', !touchKey.length, touchKey);
  ok('aviso com tecla tem texto próprio para o toque', !noTouch.length, noTouch);
  ok('ícones existem', !badIcon.length, badIcon);
  ok('página do guia existe', !badPage.length, badPage);
  ok('todo aviso é chamado em algum lugar', !unused.length, unused);
  ok('curtos (até 240 letras: uma ideia por aviso)', !long.length, long);
  ok('cada cidade tem o seu aviso de chegada', D.cityOrder.every(c => T['city_' + c]), D.cityOrder.filter(c => !T['city_' + c]));
  ok('a tabela antiga D.tips saiu (uma fonte só)', D.tips === undefined);
  ok('o texto do recurso vem do próprio estilo (nenhuma habilidade gasta o recurso)', D.styleOrder.every(id => D.styles[id].res && D.styles[id].res.desc && D.styles[id].res.name) && !Object.values(D.skills).some(sk => sk.resCost || sk.spendRes));
});

section('revisao do combate', () => {
  // herói e rival num nível, posições forçadas, vez do herói
  const setup = (style, foeId, o = {}) => {
    const rv = D.rivals[foeId], hs = bots.heroAt(style, o.L || rv.level, o.seed || 501, undefined, true);
    const B = C.create({ hero: G.fighterFromHero(hs.hero), foe: G.fighterFromFoe(o.foeDef || rv), seed: o.seed || 7, foeDef: o.foeDef || rv }); B.out = []; C.begin(B); C.advance(B);
    const turn = (p, e) => { if (p !== undefined) B.p.pos = p; if (e !== undefined) B.e.pos = e; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; B.p.cd = {}; B.p.mp = 999; for (const k of Object.keys(B.p.status)) delete B.p.status[k]; };
    return { B, turn };
  };
  // 1) teto de golpe: rival com dano absurdo nunca tira mais de 40% de uma vez; guardando, no máximo 20%
  { const brute = Object.assign({}, D.rivals.titan, { dmgMul: 40, phases: [] }); let maxHit = 0, maxGuarded = 0, n = 0;
    for (let sd = 1; sd <= 12; sd++) { const { B } = setup('muralha', 'titan', { foeDef: brute, seed: sd }); let k = 0;
      while (!B.over && k++ < 60) { const ev = C.step(B, bots.BOTS.skilled(B)); for (const e of ev) if (e.t === 'hit' && e.dst === 'p' && !e.dot) { n++; const f = e.dmg / B.p.d.hpMax; if (e.guarded) maxGuarded = Math.max(maxGuarded, f); else maxHit = Math.max(maxHit, f); } } }
    ok('teto: nenhum golpe passa de 40% da vida máxima (rival com dano ×40)', n > 10 && G.HIT_CAP === 0.4 && maxHit <= 0.405, { n, maxHit });
    ok('teto antes da guarda: guardando, o golpe enorme fica perto de 20% (a guarda ainda vale a pena)', maxGuarded > 0 && maxGuarded <= 0.21, maxGuarded); }
  // 2) habilidade "da arma" colada: o arqueiro colado acerta (com a penalidade de perto) em vez de sair no ar
  { let whiffs = 0, landed = 0;
    for (let sd = 1; sd <= 10; sd++) { const { B, turn } = setup('predador', 'titan', { seed: sd }); turn(0, 1); B.out = []; const ev = C.act(B, { type: 'skill', id: 'power_strike' }) || B.out;
      if (ev.some(e => e.t === 'whiff' && e.side === 'p')) whiffs++; if (ev.some(e => (e.t === 'hit' || e.t === 'miss') && e.src === 'p')) landed++; }
    ok('Golpe Forte do arco a 1 casa não sai mais no ar', whiffs === 0 && landed === 10, { whiffs, landed });
    const { B, turn } = setup('predador', 'titan'); turn(0, 9); const o = C.options(B, B.p).find(x => x.type === 'skill' && x.id === 'power_strike');
    ok('fora do alcance máximo continua ilegal (9 casas, arco 3–7/8)', o && !o.ok, o && o.why); }
  // 3) Empurrão na borda
  { const { B, turn } = setup('predador', 'orgrim'); turn(0, 1);
    const op = C.options(B, B.p).find(o => o.type === 'retreat');
    ok('na borda com o rival colado, Recuar vira Empurrar (shove) e é permitido', op && op.ok && op.shove, op);
    B.out = []; const ev = C.act(B, { type: 'retreat', id: 'retreat' }) || B.out;
    ok('Empurrar manda o rival 3 casas para trás e não move quem empurra', B.e.pos === 1 + G.SHOVE && B.p.pos === 0 && ev.some(e => e.t === 'shove') && ev.some(e => e.t === 'move' && e.side === 'e' && e.kind === 'push'), { e: B.e.pos, p: B.p.pos });
    ok('Empurrar marca o uso da luta', B.p.flags.kicked === 1, B.p.flags);
    B.turnOf = 'p'; B.waiting = true; B.e.pos = 1; B.round += 20; const op2 = C.options(B, B.p).find(o => o.type === 'retreat');
    ok('um empurrão por luta: 20 turnos depois continua travado, com o motivo', op2 && !op2.ok && /já usado/.test(op2.why), op2);
    const t2 = setup('predador', 'orgrim'); t2.turn(3, 4); const op3 = C.options(t2.B, t2.B.p).find(o => o.type === 'retreat');
    ok('longe da borda, Recuar continua sendo recuo (sem empurrão)', op3 && op3.ok && !op3.shove, op3);
    const t3 = setup('predador', 'orgrim'); t3.turn(0, 3); const op4 = C.options(t3.B, t3.B.p).find(o => o.type === 'retreat');
    ok('na borda com o rival a 3 casas não há empurrão nem recuo, e o botão volta a ser Recuar', op4 && !op4.ok && !op4.shove, op4);
    const t4 = setup('predador', 'orgrim'); t4.turn(0, 1); t4.B.e.d.m.noPull = 1; const op5 = C.options(t4.B, t4.B.p).find(o => o.type === 'retreat');
    ok('quem tem pé firme (Ancorado) não pode ser empurrado', op5 && !op5.ok && /firme/i.test(op5.why), op5);
    const t5 = setup('predador', 'orgrim'); t5.turn(0, 1); t5.B.traps = [{ cell: 3, owner: 'p', skill: 'set_trap' }]; const hp0 = t5.B.e.hp; t5.B.out = [];
    const ev5 = C.act(t5.B, { type: 'retreat', id: 'retreat' }) || t5.B.out;
    ok('o empurrado pisa na armadilha de quem empurrou e para nela', ev5.some(e => e.t === 'trap_trigger' && e.side === 'e') && t5.B.e.pos === 3 && t5.B.e.hp < hp0, { pos: t5.B.e.pos }); }
  // 4) IA: depois de um pesado no ar, o rival luta normal por 2 turnos (sem vaivém de aviso e recuo)
  { let heavies = 0, picks = 0;
    for (let sd = 1; sd <= 40; sd++) { const { B } = setup('colosso', 'orgrim', { seed: sd }); B.turnOf = 'e'; B.e.pos = B.p.pos + 1; B.e.flags.whiffRound = B.round; B.e.flags.lastHeavyRound = B.round - 5; B.e.cd = {};
      const a = G.AI.choose(B, B.e); picks++; if (a.type === 'skill' && D.skills[a.id].heavy) heavies++; }
    ok('IA não avisa outro pesado logo depois de errar um (40 sementes)', picks === 40 && heavies === 0, heavies);
    let later = 0; for (let sd = 1; sd <= 40; sd++) { const { B } = setup('colosso', 'orgrim', { seed: sd }); B.turnOf = 'e'; B.e.pos = B.p.pos + 1; B.e.flags.whiffRound = B.round - 3; B.e.flags.lastHeavyRound = B.round - 5; B.e.cd = {};
      const a = G.AI.choose(B, B.e); if (a.type === 'skill' && D.skills[a.id].heavy) later++; }
    ok('três turnos depois o bruto volta a avisar pesados', later > 5, later); }
  // 5) arma inicial combina com o atributo do estilo; IA dos duelos combina com a arma
  ok('a Dança começa com a adaga (Agilidade) em toda origem', D.originOrder.every(o => G.startKit(o, 'danca').weapon === 'w_dagger_0'));
  ok('os outros estilos mantêm a arma da origem quando ela serve', G.startKit('orc', 'muralha').weapon === 'w_axe_0' && G.startKit('humano', 'muralha').weapon === 'w_sword_0' && G.startKit('elfo', 'predador').weapon === 'w_bow_0' && G.startKit('orc', 'colosso').weapon === 'w_fist_0');
  { const hs = bots.heroAt('colosso', 12, 3); let wrong = 0, n = 0;
    for (let day = 1; day <= 150; day++) { hs.world.day = day; for (const d of G.quickDuels(hs)) { n++; const cls = d.weapon.split('_')[1]; if ((d.ai === 'cacador' && cls !== 'bow') || (d.ai === 'mago' && cls !== 'staff')) wrong++; } }
    ok('duelos: caçador só com arco e mago só com cajado (450 duelos)', n === 450 && wrong === 0, wrong); }
  // 6) calibragem: nenhuma luta de rival passa de ~26 turnos em média (bot hábil, 4 estilos)
  { let worst = 0, who = '';
    for (const id of ['orgrim', 'baldur', 'thorin', 'titan', 'mithras']) { const rv = D.rivals[id]; let t = 0, n = 0;
      for (const st of Object.keys(bots.BUILD)) for (let i = 0; i < 4; i++) { const h = bots.heroAt(st, rv.level, 900 + i, undefined, true), B = bots.fight(h, rv, 'skilled', false); t += B.round; n++; }
      if (t / n > worst) { worst = t / n; who = id; } }
    // com poções dos dois lados cada gole é um turno sem golpe e a cura estica a luta: o teto passou de 28 para 34. O pior é o Baldur
    // (tanque que suga vida): Colosso 25, Dança 24, Predador 29, Muralha 53 turnos — Muralha contra ele já dava 46 antes das poções.
    // O teto ainda pega a volta do vaivém de pesados que este teste nasceu para barrar (Titã 42)
    ok('lutas de rival cabem em ~30 turnos (antes da revisão: Titã 42, Baldur 33)', worst <= 34, { worst: +worst.toFixed(1), who }); }
});

section('inteligencia', () => {
  // ---- os níveis e quem tem qual
  ok('cinco níveis em ordem, com texto, dica e ícone', D.mindOrder.length === 5 && D.mindOrder.every((id, i) => D.minds[id].n === i && D.minds[id].desc.length > 30 && D.minds[id].tip.length > 15 && iconNames.has(D.minds[id].icon)), D.mindOrder);
  ok('todo estilo de luta tem ícone, técnicas e peças que existem', D.buildOrder.every(id => { const b = D.builds[id]; return iconNames.has(b.icon) && b.sk.every(s => D.skills[s]) && b.charm.concat(b.ring || []).every(x => D.items[x]) && b.bag.every(x => D.consumables[x]) && (b.ench || []).every(e => D.enchants[e]); }));
  const st = bots.heroAt('colosso', 40, 5, undefined, true), q = G.quickDuels(st);
  ok('duelos: fácil Social, normal Inteligente, difícil Gladiador', q.map(G.mindOf).join() === 'social,inteligente,gladiador', q.map(G.mindOf));
  const lad = D.rivalOrder.map(id => D.minds[G.mindOf(D.rivals[id])].n);
  ok('escada: começa Social, os chefes de cidade são Boss e a inteligência cresce com a divisão', lad[0] === 1 && D.rivalOrder.filter(id => D.rivals[id].boss || D.rivals[id].final).every(id => G.mindOf(D.rivals[id]) === 'boss') && lad.slice(-12).every(n => n >= 3), lad.join(''));
  // ---- montagem: errada embaixo, com sinergia do meio para cima
  const many = (i, days = 300) => { const o = []; for (let d = 1; d <= days; d++) { st.world.day = d; o.push(G.quickDuels(st)[i]); } return o; };
  const soc = many(0), mid = many(1), hard = many(2), share = (d, a) => d.profile[a] / D.attrs.reduce((s, k) => s + (d.profile[k] || 0), 0);
  ok('Social de nível alto joga pontos fora num atributo que a arma não usa', soc.every(d => d.build && d.build.id === 'solto' && share(d, d.build.waste) >= 0.15), soc[0].build);
  ok('…e às vezes é o orc de machado que subiu Inteligência e leva Bola de Fogo', soc.some(d => d.origin === 'orc' && d.build.waste === 'int' && d.skills.includes('fireball')));
  const uses = { staff: 'int', bow: 'pre', xbow: 'pre' };
  ok('do Inteligente para cima ninguém põe Inteligência em arma que não a usa, e quem usa cajado a tem no topo', mid.concat(hard).every(d => { const c = d.weapon.split('_')[1]; return c === 'staff' ? share(d, 'int') > 0.3 : !(d.profile.int > 0); }));
  ok('…o arqueiro tem Precisão no topo', mid.concat(hard).every(d => { const a = uses[d.weapon.split('_')[1]]; return a !== 'pre' || D.attrs.every(k => (d.profile[k] || 0) <= d.profile.pre + 0.8); }));
  ok('…e toda técnica dele funciona com a arma dele', mid.concat(hard).every(d => d.skills.every(s => { const k = D.skills[s], c = d.weapon.split('_')[1]; return k && (k.needs !== 'bow' || c === 'bow') && (k.needs !== 'shield' || /^s_/.test(d.offhand || '')); })));
  { const of = (o, l) => { const n = {}; l.filter(d => d.origin === o).forEach(d => { n[d.build.id] = (n[d.build.id] || 0) + 1; }); return n; }, orc = of('orc', hard), ks = Object.keys(orc).sort((a, b) => orc[b] - orc[a]), tot = ks.reduce((s, k) => s + orc[k], 0);
    ok('tendência, não repetição: o orc costuma ser Berserk (40% a 80%), e aparecem outros 3 estilos ou mais', ks[0] === 'berserk' && orc.berserk / tot > 0.4 && orc.berserk / tot < 0.8 && ks.length >= 4, orc); }
  ok('Gladiador completa o conjunto (luvas, calças, botas) e leva um item de luta', hard.every(d => d.hands && d.legs && d.feet) && hard.filter(d => Object.keys(G.foeBag(d)).some(id => !D.consumables[id].use.heal)).length > 200);
  ok('o amuleto dele vai mesmo para a luta', hard.filter(d => d.charm).length > 100 && hard.filter(d => d.charm).slice(0, 20).every(d => G.fighterFromFoe(d).equip.charm === d.charm));
  ok('a mesma pessoa tem sempre a mesma montagem', (() => { st.world.day = 9; const a = JSON.stringify(G.quickDuels(st)); G.quickDuels(st); return a === JSON.stringify(G.quickDuels(st)); })());
  ok('vampiro e morto continuam sem poção de vida, por mais espertos que sejam', (() => { const s2 = bots.heroAt('colosso', 60, 5, undefined, true); s2.world.time = 22; return G.nightVampires(s2).every(d => Object.keys(G.foeBag(d)).every(id => !D.consumables[id].use.heal)); })());
  // ---- na luta
  st.world.day = 4; const foeOf = (mind, x = {}) => Object.assign({ id: 'treino', name: 'Treino', level: 30, origin: 'humano', weapon: 'w_sword_2', body: 'b_medium_2', profile: { for: 3, def: 3, pre: 2, agi: 1 }, skills: ['power_strike', 'h_cleave'], ai: 'tatico', league: 2, look: {}, mind }, x);
  const mk = (mind, x, seed = 5) => { const hf = G.fighterFromHero(bots.heroAt('colosso', 30, 5, undefined, true).hero), d = foeOf(mind, x), B = C.create({ hero: hf, foe: G.fighterFromFoe(d), seed, foeDef: d }); C.begin(B); C.advance(B); return B; };
  const acts = (mind, set, n = 200) => { const B = mk(mind), c = {}; for (let i = 0; i < n; i++) { B.e.flags = {}; set(B); const a = G.AI.choose(B, B.e); c[a.type === 'skill' ? a.id : a.type] = (c[a.type === 'skill' ? a.id : a.type] || 0) + 1; } return c; };
  const near = B => { B.p.pos = 4; B.e.pos = 5; };
  ok('Selvagem nunca guarda nem bebe', (() => { const a = acts('selvagem', near); return !a.guard && !a.item; })());
  ok('Boss não gasta golpe na sua guarda (o Selvagem gasta)', (() => { const f = B => { near(B); B.p.guard = true; B.p.guardNo = false; }, hit = a => (a.strike || 0) + (a.power_strike || 0); return hit(acts('boss', f)) < hit(acts('selvagem', f)) * 0.6; })(), [acts('boss', B => { near(B); B.p.guard = true; }), acts('selvagem', B => { near(B); B.p.guard = true; })]);
  { // Revide: segurar um golpe na guarda carrega o próximo
    const B = mk('gladiador'); near(B); B.e.guard = true; B.p.d.acc = 999; B.e.d.dodge = 0; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; C.act(B, { type: 'strike', id: 'strike' });
    ok('Revide: a guarda dele segurou o golpe e o próximo sai mais forte', B.e.status.revide && B.e.status.revide.power === D.minds.gladiador.revide, B.e.status.revide);
    const plain = mk('selvagem'); near(plain); plain.e.guard = true; plain.p.d.acc = 999; plain.turnOf = 'p'; plain.turnStarted = true; plain.waiting = true; C.act(plain, { type: 'strike', id: 'strike' }); ok('…o Selvagem não tem Revide', !plain.e.status.revide); }
  { // decorar: a tela avisa antes, e variar apaga
    const B = mk('gladiador'), ps = { type: 'skill', id: 'power_strike' }, sk = { type: 'strike', id: 'strike' }; B.out = [];
    G.mindSee(B, ps); const one = G.mindReads(B, ps); G.mindSee(B, ps); const two = G.mindReads(B, ps); G.mindSee(B, ps);
    ok('Decorado: a terceira vez do mesmo golpe em cinco ações já é lida (e só ela)', one === 0 && two === D.minds.gladiador.decora && G.mindReads(B, sk) === 0 && B.e.flags.wary === two, [one, two]);
    for (let i = 0; i < 3; i++) G.mindSee(B, { type: 'guard', id: 'guard' }); ok('…três turnos sem ele e o rival esquece', G.mindReads(B, ps) === 0);
    const C2 = mk('social'); for (let i = 0; i < 5; i++) G.mindSee(C2, ps); ok('…Selvagem e Social não decoram', G.mindReads(C2, ps) === 0); }
  { // segurar o pesado: nunca o primeiro, nunca duas vezes o mesmo
    let held = 0, first = 0; for (let s = 1; s <= 60; s++) { const B = mk('boss', {}, s); near(B); B.p.guard = true; B.e.charging = { skill: 'h_cleave' }; if (G.mindHold(B, B.e)) first++; G.mindSee(B, { type: 'guard', id: 'guard' }); G.mindSee(B, { type: 'guard', id: 'guard' }); G.mindSee(B, { type: 'guard', id: 'guard' }); if (G.mindHold(B, B.e)) { held++; if (G.mindHold(B, B.e)) first++; } }
    ok('Golpe segurado: só depois de você guardar o pesado duas vezes, e uma vez por golpe', first === 0 && held > 20 && held < 60, [first, held]); }
  { // esperteza vale: o mesmo corpo, cabeças diferentes, contra o mesmo herói
    const bodies = [{ weapon: 'w_axe_3', ai: 'bruto', profile: { for: 5, sor: 3, pre: 2, def: 2, agi: 1 }, skills: ['power_strike', 'shoulder_charge', 'h_cleave'], hands: 'lu_manoplas_3', body: 'b_medium_3' }, { weapon: 'w_sword_3', offhand: 's_3', ai: 'cauteloso', profile: { def: 5, for: 4, pre: 2, sor: 1 }, skills: ['bash', 'power_strike', 'h_cleave'], body: 'b_heavy_3' }];
    const win = mind => { let w = 0, n = 0; for (const b of bodies) for (const sty of Object.keys(bots.BUILD)) for (let s = 0; s < 10; s++) { const h = bots.heroAt(sty, 40, 700 + s, undefined, true); n++; if (bots.fight(h, foeOf(mind, Object.assign({ level: 40, hpMul: 1.7, dmgMul: 1.8, league: 3 }, b)), 'average').result === 'win') w++; } return w / n; };
    const a = win('selvagem'), z = win('boss'); ok(`o mesmo corpo com cabeça de Boss vence mais que com cabeça de Selvagem (herói vence ${Math.round(z * 100)}% / ${Math.round(a * 100)}%)`, z < a - 0.1, [a, z]); }
});

section('pocoes e turno', () => {
  const R = D.rivals, bag = id => G.foeBag(R[id]);
  ok('bolsa do rival pela liga: Marcus 1 pequena, Thorin 1 pequena, Isolde 2 pequenas, Valerius 2 médias', JSON.stringify(bag('marcus')) === '{"pot_hp_s":1}' && JSON.stringify(bag('thorin')) === '{"pot_hp_s":1}' && JSON.stringify(bag('isolde')) === '{"pot_hp_s":2}' && JSON.stringify(bag('valerius')) === '{"pot_hp_m":2}', [bag('marcus'), bag('thorin'), bag('isolde'), bag('valerius')]);
  ok('rival mago leva também tônico de mana (Nyx, Mithras)', bag('nyx').pot_mp_s === 1 && bag('nyx').pot_hp_s === 2 && bag('mithras').pot_mp_s === 1, [bag('nyx'), bag('mithras')]);
  { const hs = bots.heroAt('colosso', 10, 3), q = G.quickDuels(hs).map(d => G.foeBag(d)), heal = b => Object.keys(b).filter(id => D.consumables[id].use.heal).reduce((n, id) => n + b[id], 0);
    ok('duelos: fácil 0, normal 1, difícil 2 poções de vida', heal(q[0]) === 0 && heal(q[1]) === 1 && heal(q[2]) === 2, q); }
  { const hs = bots.heroAt('colosso', 10, 3); const enc = G.forestFoes ? G.forestFoes(hs)[0] : null; ok('fora da arena (floresta) ninguém leva poção de vida (um item de luta, os mais espertos levam)', !enc || Object.keys(G.foeBag(enc)).every(id => !D.consumables[id].use.heal), enc && G.foeBag(enc)); }
  // limite de 3 poções de vida por luta, para os dois
  { const B = duel([], { style: 'muralha', L: 12 }); B.p.bag = { pot_hp_s: 6 }; let n = 0;
    for (let k = 0; k < 4; k++) { B.p.hp = 10; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; const o = C.options(B, B.p).find(x => x.type === 'item' && x.id === 'pot_hp_s'); if (o && o.ok) { C.act(B, { type: 'item', id: 'pot_hp_s' }); n++; } else { ok('a 4ª poção de vida fica travada com o motivo', k === 3 && /3 poções/.test(o.why), o); } }
    ok('bebe 3 e para', n === 3 && B.p.bag.pot_hp_s === 3, { n, bag: B.p.bag });
    let threw = false; try { B.turnOf = 'p'; B.waiting = true; C.act(B, { type: 'item', id: 'pot_hp_s' }); } catch (e) { threw = /limite/.test(e.message); }
    ok('o motor recusa a 4ª mesmo pedida direto', threw); }
  // poção e habilidade encerram o turno: com Agilidade enorme, golpe às vezes ganha "Age de novo", poção e habilidade nunca
  { let afterPot = 0, afterSkill = 0, afterStrike = 0;
    for (let sd = 1; sd <= 40; sd++) {
      const mk = () => { const B = duel([], { style: 'muralha', L: 12, seed: sd }); B.p.d.at.agi = 999; B.p.d.m.extraAct = 30; B.p.bag = { pot_hp_s: 2 }; B.p.hp = 20; B.p.pos = 3; B.e.pos = 4; B.p.mp = 999; B.p.cd = {}; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; return B; };
      let B = mk(); let ev = C.act(B, { type: 'item', id: 'pot_hp_s' }); if (ev.some(e => e.t === 'initiative')) afterPot++;
      B = mk(); ev = C.act(B, { type: 'skill', id: 'power_strike' }); if (ev.some(e => e.t === 'initiative')) afterSkill++;
      B = mk(); ev = C.act(B, { type: 'strike', id: 'strike' }); if (ev.some(e => e.t === 'initiative')) afterStrike++; }
    ok('Age de novo nunca depois de poção nem de habilidade (40 sementes, 30% de chance)', afterPot === 0 && afterSkill === 0, { afterPot, afterSkill });
    ok('depois do golpe comum continua podendo (≈30%)', afterStrike >= 5 && afterStrike <= 22, afterStrike); }
  // a IA bebe na hora da personalidade e nunca com a vida cheia
  { let lowDrink = 0, fullDrink = 0;
    for (let sd = 1; sd <= 30; sd++) { const B = duel([], { style: 'colosso', L: 13, seed: sd, foe: () => D.rivals.orgrim });
      B.turnOf = 'e'; B.e.cd = {}; B.e.pos = B.p.pos + 1; B.e.hp = Math.round(B.e.d.hpMax * 0.15); if (G.AI.choose(B, B.e).type === 'item') lowDrink++;
      B.e.hp = B.e.d.hpMax; if (G.AI.choose(B, B.e).type === 'item') fullDrink++; }
    ok('rival com 15% de vida bebe quase sempre; com a vida cheia, nunca', lowDrink >= 24 && fullDrink === 0, { lowDrink, fullDrink }); }
  { let cau = 0, bru = 0;
    for (let sd = 1; sd <= 20; sd++) for (const ai of ['cauteloso', 'bruto']) { const B = duel([], { style: 'colosso', L: 13, seed: sd, foe: () => D.rivals.orgrim });
      B.turnOf = 'e'; B.e.cd = {}; B.e.ai = ai; B.e.pos = B.p.pos + 1; B.e.hp = Math.round(B.e.d.hpMax * 0.35); if (G.AI.choose(B, B.e).type === 'item') { if (ai === 'bruto') bru++; else cau++; } }
    ok('a 35% de vida o cauteloso bebe (quase sempre) e o bruto não', cau >= 15 && bru === 0, { cau, bru }); }
  // espólio: a poção que sobrou na bolsa do rival vencido vai para a bolsa do herói
  { const hs = bots.heroAt('colosso', 6, 11, undefined, true); hs.hero.inventory = {}; const rv = D.rivals.brutus;
    const B = C.create({ hero: G.fighterFromHero(hs.hero), foe: G.fighterFromFoe(rv), seed: 3, foeDef: rv }); B.out = []; C.begin(B); C.advance(B); B.e.hp = 0; B.over = true; B.result = 'win';
    const rw = G.applyFightResult(hs, B, rv, 'win', false);
    ok('vitória com poção sobrando: Espólio na bolsa', rw.loot === 'pot_hp_s' && hs.hero.inventory.pot_hp_s === 1, { loot: rw.loot, inv: hs.hero.inventory }); }
});

section('ritmo de subida', () => {
  // cada nível pede 1,3× a curva de antes; as frações de nível (treino, covil, jornada…) contam sobre a curva de antes e as lutas
  // pagam o mesmo número: toda fonte fica 1/1,3 mais lenta por igual
  ok('xpToNext = curva base × 1,3 (níveis 1, 10, 40, 74)', [1, 10, 40, 74].every(L => G.xpToNext(L) === Math.round(G.xpBase(L) * 1.3)) && G.xpBase(10) === 560, [1, 10, 40, 74].map(L => [G.xpBase(L), G.xpToNext(L)]));
  const st = G.newHero({ name: 'Teste', origin: 'anao', styleId: 'danca', seed: 23 }); st.hero.level = 12;     // anão: sem o +10% de experiência do humano
  ok('fração de um nível usa a curva base (25% no nível 12 = 25% de xpBase)', G.sideXp(st.hero, 0.25) === Math.round(G.xpBase(12) * 0.25), G.sideXp(st.hero, 0.25));
  const foe = { level: 12, league: 1, id: 'x', quick: true }, rw = G.rewardFor(st.hero, foe, null);
  ok('luta do mesmo nível paga o número de antes (18 + 9L + 0,9L²): agora ~27% de um nível no 12, era ~35%', rw.xp === Math.round(18 + 9 * 12 + 0.9 * 144) && Math.abs(rw.xp / G.xpToNext(12) - 0.267) < 0.01, [rw.xp, +(rw.xp / G.xpToNext(12)).toFixed(3)]);
  // subir do 1 ao 15 inteiro: 30% a mais de experiência no total
  let a = 0, b = 0; for (let L = 1; L < 15; L++) { a += G.xpBase(L); b += G.xpToNext(L); }
  ok('do 1 ao 15: 30% a mais de experiência no total', Math.abs(b / a - 1.3) < 0.005, [a, b]);
});

section('fora da arena', () => {
  const X = G.SIDE, fresh = (level = 5, gold = 2000) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca', seed: 21 }); st.hero.level = level; st.hero.gold = gold; return st; };
  const lvl = (st, f) => Math.max(1, Math.round(G.xpBase(st.hero.level) * f));     // "um nível" das frações: a curva de antes (rules.js, XP_PACE)
  // treino: paga, passa 6 horas, TRAIN_XP de um nível (22% desde a parte C), uma vez por dia; nível máximo não treina
  { const s = fresh(8), g0 = s.hero.gold, t0 = s.world.time, r = G.train(s);
    ok('treino: cobra 1,5 duelo de ouro, passa 6 h e dá TRAIN_XP de um nível', r && r.cost === X.trainCost(8) && Math.abs(r.cost - 1.5 * G.duelGoldAt(8)) <= 3 && s.hero.gold === g0 - r.cost && s.world.time === t0 + 6 && r.xp === lvl(s, X.TRAIN_XP) && s.hero.xp === r.xp, r);
    // ligas por cidade: o ouro anda com a categoria de força (Game.goldAt), que agora troca a cada cidade e não a cada 6 níveis
    ok('preços acompanham o ouro do duelo (o treino do nível 45 custa >10× o do 5)', X.trainCost(45) > 10 * X.trainCost(5) && X.jobGold(45) > 10 * X.jobGold(5) && X.tourGold(25) > X.tourGold(12) && X.trainCost(70) > X.trainCost(45), [X.trainCost(5), X.trainCost(45), X.jobGold(5), X.jobGold(45)]);
    ok('treino: só uma vez por dia', G.train(s) === null && /hoje/.test(G.trainCheck(s).why));
    G.sleepUntilMorning(s, 'room'); ok('treino: no dia seguinte, de novo', G.trainCheck(s).ok);
    const p = fresh(8, 10); ok('treino: sem ouro, diz quanto falta', !G.trainCheck(p).ok && /Faltam \d+ de ouro/.test(G.trainCheck(p).why));
    const m = fresh(G.MAX_LEVEL); ok('treino: no nível máximo o mestre recusa', !G.trainCheck(m).ok && G.train(m) === null); }
  // bicos: 2 por dia, só de dia; paga por acerto; o minijogo é o mesmo ao recarregar
  { const s = fresh(10); s.world.time = 8; const rr = G.jobRounds(s);
    ok('bico: 5 tentativas, faixa encolhe e ponteiro acelera', rr.length === X.JOB_TRIES && rr.every((r, i) => i === 0 || (r.w < rr[i - 1].w && r.speed > rr[i - 1].speed)) && rr.every(r => r.c - r.w / 2 >= 0 && r.c + r.w / 2 <= 1), rr);
    ok('bico: mesma semente, mesmo minijogo', JSON.stringify(G.jobRounds(s)) === JSON.stringify(rr));
    ok('bico: acerto é dentro da faixa', G.jobHit(rr[0], rr[0].c) && G.jobHit(rr[0], rr[0].c + rr[0].w / 2 - 1e-6) && !G.jobHit(rr[0], rr[0].c + rr[0].w / 2 + 0.01));
    const g0 = s.hero.gold, r = G.jobDone(s, 5);
    ok('bico: 5 acertos pagam 5× o ouro e 5× JOB_XP de um nível, em 3 horas', r.gold === 5 * X.jobGold(10) && s.hero.gold === g0 + r.gold && r.xp === lvl(s, 5 * X.JOB_XP) && s.world.time === 11, r);
    ok('bico: o segundo do dia muda o minijogo', JSON.stringify(G.jobRounds(s)) !== JSON.stringify(rr));
    const z = G.jobDone(s, 0); ok('bico: 0 acerto não paga nada, mas gasta o horário', z.gold === 0 && z.xp === 0 && s.world.time === 14, z);
    ok('bico: o terceiro do dia é recusado', G.jobDone(s, 5) === null && /2 bicos/.test(G.jobCheck(s).why));
    const n = fresh(10); n.world.time = 21; ok('bico: de noite ninguém contrata', !G.jobCheck(n).ok && G.jobCheck(n).night && G.jobDone(n, 5) === null);
    ok('bico: toda cidade tem o seu ofício (com ícone e sons que existem)', D.cityOrder.every(c => D.jobs[c] && iconNames.has(D.jobs[c].icon)), D.cityOrder.filter(c => !D.jobs[c])); }
  // descobertas: uma vez cada, a cidade de origem já conta
  { const s = fresh(6), o = s.world.city, other = D.cityOrder.find(c => c !== o);
    ok('descoberta: a cidade de origem não paga de novo', G.discover(s, 'city:' + o) === null);
    const d = G.discover(s, 'city:' + other); ok('descoberta: cidade nova vale 50% de um nível, uma vez', d && d.xp === lvl(s, 0.5) - 0 && G.discover(s, 'city:' + other) === null, d);
    const b = G.discover(s, 'biome:serra'), f = G.discover(s, 'forest');
    ok('descoberta: terra da estrada 20%, floresta 30%', b && f && b.xp > 0 && f.xp > 0 && G.discover(s, 'biome:serra') === null && G.discover(s, 'forest') === null, { b, f });
    ok('descoberta: lixo não conta', G.discover(s, 'biome:lua') === null && G.discover(s, 'x') === null);
    const L = G.discList(s); ok('descoberta: a lista tem 4 cidades, as terras e a floresta', L.length === D.cityOrder.length + Object.keys(D.biomes).length + 1 && L.filter(x => x.found).length === 4, L.filter(x => x.found).map(x => x.key));
    const old = fresh(6); old.world.visited = D.cityOrder.slice(); delete old.side;
    ok('descoberta: save antigo com as cidades já vistas não paga por elas', D.cityOrder.every(c => G.discover(old, 'city:' + c) === null)); }
  // cartaz: um por semana e por cidade, 2 níveis acima; paga uma vez
  { const s = fresh(9), W = G.wantedOf(s);
    ok('cartaz: aberto, 2 níveis acima, mesma pessoa a semana toda', W.st === 'open' && W.lv === 11 && W.foe.level === 11 && (s.world.time = 22, G.wantedOf(s).foe.name === W.foe.name), W.foe.name);
    ok('cartaz: cada cidade tem o seu', D.cityOrder.map(c => G.wantedOf(s, c).foe.name).filter((n, i, a) => a.indexOf(n) === i).length >= 3);
    { const nm = W.foe.name.split(' ')[0], t = fresh(9); t.hero.name = nm; ok('cartaz: o procurado nunca tem o nome do herói', G.wantedOf(t).foe.name.split(' ')[0] !== nm && G.tourOf(t).foes.every(f => f.name.split(' ')[0] !== nm), nm); }
    ok('cartaz: no beco só depois de aceitar', G.wantedHere(s) === null);
    G.wantedAccept(s); s.world.time = 14; const day = G.wantedHere(s); s.world.time = 22; const night = G.wantedHere(s);
    ok('cartaz aceito: de dia não está, de noite está', day && !day.night && night && night.night);
    s.hero.level = 14; ok('cartaz: o nível fica o do dia em que aceitou', G.wantedOf(s).lv === 11);
    const f = G.wantedOf(s).foe, B = C.create({ hero: G.fighterFromHero(s.hero), foe: G.fighterFromFoe(f), seed: 5, foeDef: f }); B.out = []; C.begin(B); B.e.hp = 0; B.over = true; B.result = 'win';
    const g0 = s.hero.gold, rw = G.applyFightResult(s, B, f, 'win', false);
    ok('cartaz: vencer paga a recompensa por cima da luta, uma vez', rw.wanted && rw.wanted.gold === X.wantedGold(11) && s.hero.gold === g0 + rw.gold + rw.wanted.gold && G.wantedOf(s).st === 'done' && G.wantedWin(s, f) === null, rw.wanted);
    ok('cartaz: não mexe na escada nem nos duelos do dia', !s.ladder.defeated.length);
    s.world.day += 7; ok('cartaz: semana nova, cartaz novo', G.wantedOf(s).st === 'open' && G.wantedOf(s).foe.name !== f.name); }
  // torneio: taxa, 3 lutas seguidas, vida não volta, perder encerra sem multa, prêmio uma vez
  { const s = fresh(12, 3000), T0 = G.tourOf(s);
    ok('torneio: 3 lutas, do seu nível ao +2, a última é o campeão', T0.foes.length === 3 && T0.foes.map(f => f.level).join() === '12,13,14' && T0.foes[2].champion && !T0.foes[0].champion);
    const g0 = s.hero.gold, f1 = G.tourStart(s); ok('torneio: inscrição cobrada uma vez', f1 && s.hero.gold === g0 - T0.fee && G.tourStart(s).id === f1.id && s.hero.gold === g0 - T0.fee);
    const win = (f, hpLeft) => { const B = C.create({ hero: G.fighterFromHero(s.hero), foe: G.fighterFromFoe(f), seed: 9, foeDef: f }); B.out = []; C.begin(B); B.p.hp = Math.round(B.p.d.hpMax * hpLeft); B.e.hp = 0; B.over = true; B.result = 'win'; return G.applyFightResult(s, B, f, 'win', false); };
    const r1 = win(f1, 0.6); ok('torneio: vencer a 1ª leva à 2ª, sem prêmio ainda', r1.tour && r1.tour.round === 1 && r1.tour.next && !r1.tour.won && G.tourOf(s).st === 'on', r1.tour);
    ok('torneio: a vida não volta entre as lutas', Math.abs(G.hpf(s.hero) - 0.6) < 0.01, G.hpf(s.hero));
    const r2 = win(r1.tour.next, 0.4), gb = s.hero.gold, r3 = win(r2.tour.next, 0.3);
    ok('torneio: a 3ª paga o prêmio e 80% de um nível, uma vez', r3.tour.won && r3.tour.gold === X.tourGold(12) && s.hero.gold === gb + r3.gold + r3.tour.gold && G.tourOf(s).st === 'won' && G.tourStart(s) === null, r3.tour);
    const q = fresh(12, 3000), qf = G.tourStart(q), B = C.create({ hero: G.fighterFromHero(q.hero), foe: G.fighterFromFoe(qf), seed: 9, foeDef: qf }); B.out = []; C.begin(B); B.p.hp = 0; B.over = true; B.result = 'lose';
    const gq = q.hero.gold, rq = G.applyFightResult(q, B, qf, 'lose', false);
    ok('torneio: perder encerra, sem multa e sem fadiga', rq.tour && rq.tour.out && G.tourOf(q).st === 'out' && q.hero.gold === gq && G.fatigue(q.hero) === 0 && rq.penalty === 0, rq.tour);
    const z = fresh(12, 3000); G.tourStart(z); ok('torneio: sair no meio encerra (a taxa fica)', G.tourQuit(z) && G.tourOf(z).st === 'out' && !G.tourCheck(z).ok);
    const w = fresh(12, 3000); w.world.day = 7; w.world.time = 23; G.tourStart(w); w.world.day = 8;
    ok('torneio: semana que vira no meio não apaga o torneio', G.tourOf(w).st === 'on' && G.tourOf(w).round === 0);
    const poor = fresh(12, 5); ok('torneio: sem ouro para a inscrição, diz quanto falta', !G.tourCheck(poor).ok && /Faltam/.test(G.tourCheck(poor).why)); }
  // save: estado novo vai e volta; lixo cai
  { const s = fresh(10); s.world.time = 9; G.train(s); G.jobDone(s, 3); G.wantedAccept(s); G.tourStart(s); G.discover(s, 'biome:costa');
    const back = G.sanitize(JSON.parse(JSON.stringify(s)));
    ok('save: treino, bicos, cartaz, torneio e descobertas voltam iguais', JSON.stringify(back.side) === JSON.stringify(s.side), back.side);
    const junk = G.sanitize(Object.assign(JSON.parse(JSON.stringify(s)), { side: { train: 'x', jobs: { day: -4, n: 99 }, disc: ['city:atlantida', 'forest', 'forest', 7], wanted: { lua: { wk: 1, st: 'hunt', lv: 3 }, porto: { st: 'roubado' } }, tour: { st: 'hack', round: 9 } } }));
    ok('save: lixo no estado novo cai', junk.side.train === 0 && junk.side.jobs.n === 9 && junk.side.disc.join() === 'forest' && !Object.keys(junk.side.wanted).length && junk.side.tour === null, junk.side);
    const old = JSON.parse(JSON.stringify(fresh(4))); delete old.side; const ld = G.sanitize(old);
    ok('save: save de antes chega sem e funciona', !ld.side && G.trainCheck(ld).ok && G.side(ld).disc.length === 1); }
});

// ---------- temas dos painéis (css/themes.css) ----------
// Cada lugar tem o seu tema; aqui: todo tema pedido existe com todas as cores, o texto lê bem em todos (4,5:1 contra o chão
// mais claro do tema, já com o brilho do topo somado) e o som de abrir de cada tema existe.
section('arena mais lenta', () => {
  const A = G.ARENA, fresh = (level = 5, seed = 31) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca', seed }); st.hero.level = level; st.hero.gold = 5000; return st; };
  // luta já decidida (o resultado vem do argumento): mede só as regras de recompensa, sem depender do bot
  const decided = (st, def) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: 5, foeDef: def }); B.out = []; C.begin(B); B.over = true; return B; };
  const play = (st, def, res) => G.applyFightResult(st, decided(st, def), def, res, false);
  // limite do dia e público que cansa: só a escada; qualquer resultado conta; o dia seguinte zera
  { const st = fresh(5), rv = D.rivals.dagna, base = G.rewardFor(st.hero, rv, null), pays = [];
    for (let i = 0; i < 3; i++) { const day0 = st.world.day; st.world.time = 8; pays.push(play(st, rv, 'win')); st.world.day = day0; }
    ok('escada: 3 lutas por dia, a 4ª bloqueada com o motivo', G.leagueToday(st) === 3 && !G.leagueCheck(st).ok && /amanhã/.test(G.leagueCheck(st).why), G.leagueCheck(st));
    // a 1ª vence a Dagna (recompensa cheia); a 2ª e a 3ª já são revanche (30%) e o público cobra por cima
    ok('escada: o público cansa (100%, 70%, 40%) no ouro', pays.map(r => r.crowd).join() === A.CROWD.join() && pays[0].gold === base.gold && pays[1].gold === Math.round(base.gold * 0.3 * 0.7) && pays[2].gold === Math.round(base.gold * 0.3 * 0.4), pays.map(r => [r.crowd, r.gold]));
    st.world.day++; ok('escada: dia novo zera o contador', G.leagueToday(st) === 0 && G.leagueCheck(st).ok && G.leagueCheck(st).mul === 1);
    const s2 = fresh(5); play(s2, D.rivals.marcus, 'lose'); ok('escada: derrota também conta', G.leagueToday(s2) === 1); }
  { const st = fresh(5), q = G.quickDuels(st)[1];
    for (let i = 0; i < 5; i++) play(st, G.quickDuels(st)[1], 'win');
    ok('duelo rápido: sem limite e sem público cansado', G.leagueToday(st) === 0 && G.leagueCheck(st).ok);
    ok('duelo rápido: um quarto da experiência de um rival do mesmo nível (antes 0,55)', q.arena && Math.abs(q.quickXp - A.QUICK_XP) < 1e-9 && A.QUICK_XP < 0.3, q.quickXp); }
  // teto: a arena para no último nível da liga, o resto fica guardado; fora da arena sobe; a liga nova solta a reserva
  { const st = fresh(6), cap = G.arenaCap(st); st.hero.xp = G.xpToNext(6) - 30;
    const r = play(st, G.quickDuels(st)[1], 'win');
    ok('teto: Bronze para no nível 6 e a barra fica cheia menos 1', cap === 6 && st.hero.level === 6 && st.hero.xp === G.xpToNext(6) - 1 && !r.levels.length, { lvl: st.hero.level, xp: st.hero.xp, cap });
    ok('teto: o que passou fica guardado, nada se perde', r.banked && r.banked.xp === r.xp - 29 && st.hero.xpBank === r.banked.xp, { banked: r.banked, xp: r.xp });
    const tr = G.train(st); ok('teto: treino (fora da arena) passa do nível da liga', tr && st.hero.level === 7, { lvl: st.hero.level });
    const bank0 = st.hero.xpBank, r2 = play(st, G.quickDuels(st)[1], 'win');
    ok('teto: acima do teto, toda a experiência da arena vai para a reserva', !r2.levels.length && st.hero.xpBank === bank0 + r2.xp && st.hero.level === 7);
    for (const id of ['marcus', 'dagna', 'kael']) st.ladder.defeated.push(id);
    const xp0 = st.hero.xp, lv0 = st.hero.level, r3 = play(st, D.rivals.brutus, 'win');
    ok('teto: vencer o campeão abre a liga e solta a reserva até o teto novo', G.arenaCap(st) === 12 && r3.bankOut && r3.bankOut.xp === bank0 + r2.xp + r3.xp && !st.hero.xpBank && (st.hero.level > lv0 || st.hero.xp > xp0), { out: r3.bankOut, bank: st.hero.xpBank, lvl: st.hero.level });
    const big = fresh(10); big.hero.xpBank = 999999; for (const id of ['marcus', 'dagna', 'kael', 'brutus', 'lyra', 'thorin', 'vex']) big.ladder.defeated.push(id);
    const r4 = play(big, D.rivals.selene, 'win');
    ok('teto: a reserva enorme só enche até o teto da divisão nova (Mármore, 15); o resto continua guardado', big.hero.level === 15 && big.hero.xp === G.xpToNext(15) - 1 && big.hero.xpBank > 0 && r4.bankOut, { lvl: big.hero.level, bank: big.hero.xpBank });
    const vamp = fresh(6); vamp.hero.xp = G.xpToNext(6) - 5; const before = vamp.hero.level, x = G.gainXp(vamp.hero, 50);
    ok('teto: experiência comum (gainXp) não tem teto', vamp.hero.level === before + 1 && x.length === 1); }
  // a diferença de nível pesa só na escada, por liga, nos dois sentidos, até EDGE_MAX níveis
  { const rv = D.rivals.vex, q = Object.assign({}, rv, { quick: true });
    ok('diferença de nível: só na escada', G.levelEdge(rv, rv.level - 2, rv.level) === 2 * A.EDGE[rv.league] && G.levelEdge(q, 1, 30) === 0 && G.levelEdge(G.wantedOf ? { quick: true, wanted: true, level: 9 } : q, 7, 9) === 0);
    ok('diferença de nível: acima do rival vira vantagem e para em EDGE_MAX', G.levelEdge(rv, rv.level + 9, rv.level) === -A.EDGE_MAX * A.EDGE[rv.league] && G.levelEdge(rv, 1, rv.level) === A.EDGE_MAX * A.EDGE[rv.league]);
    ok('diferença de nível: cresce com a liga', A.EDGE.every((e, i) => i === 0 || e > A.EDGE[i - 1]) && A.EDGE.length === D.leagues.length);
    const st = fresh(rv.level - 2), B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(rv), seed: 2, foeDef: rv }), B0 = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(rv), seed: 2, foeDef: null });
    ok('diferença de nível: entra no dano dos dois na luta', Math.abs(B.e.dmgMul / B0.e.dmgMul - (1 + B.edge)) < 1e-3 && Math.abs(B.p.dmgMul / B0.p.dmgMul - (1 - B.edge)) < 1e-3 && B.edge > 0, { edge: B.edge }); }
  // caveiras
  { const h = { level: 10 }, f = (lv, champ) => G.foeStrength(h, { level: lv, champion: champ }).skulls;
    ok('caveiras: 1 folgado/parelho, 2 um acima, 3 dois ou mais acima', f(7) === 1 && f(10) === 1 && f(11) === 2 && f(12) === 3 && f(15) === 3);
    ok('caveiras: campeão conta um nível a mais; duelo rápido (sem o peso do nível) um a menos', f(10, true) === 2 && G.foeStrength(h, { level: 12, quick: true }).skulls === 2 && G.foeStrength(h, { level: 10, champion: true, quick: true }).skulls === 1); }
  // rivais (ligas por cidade): dentro da divisão, 1 a 2 níveis entre um e outro (o chefe pode empatar com o último, no teto); todos
  // dentro da faixa da divisão; a divisão seguinte da mesma cidade começa 1 a 2 acima do campeão anterior; a primeira de cada
  // cidade começa no nível mínimo da liga, 5 acima do teto da anterior (os 5 níveis que vêm de fora da arena)
  { const lv = D.rivalOrder.map(id => D.rivals[id].level), byDiv = D.divisions.map((d, i) => G.divRivals(i).map(id => D.rivals[id]));
    ok('rivais: cada divisão tem 3 rivais e o campeão por último (a Coroa só o Imperador)', byDiv.every((rs, i) => D.divisions[i].final ? rs.length === 1 && rs[0].final : rs.length === 4 && rs[3].champion && rs.slice(0, 3).every(r => !r.champion)), byDiv.map(r => r.length));
    ok('rivais: 1 a 2 níveis entre um e outro dentro da divisão, todos na faixa dela', byDiv.every((rs, i) => rs.every((r, k) => r.level >= D.divisions[i].levels[0] && r.level <= D.divisions[i].levels[1] && (k === 0 || (r.level - rs[k - 1].level >= (r.boss ? 0 : 1) && r.level - rs[k - 1].level <= 2)))), lv);
    ok('rivais: o campeão de cada divisão fica no teto dela', byDiv.every((rs, i) => rs[rs.length - 1].level === D.divisions[i].levels[1]));
    ok('rivais: a divisão seguinte da cidade começa 1 a 2 acima do campeão anterior', D.divisions.every((d, i) => i === 0 || d.city !== D.divisions[i - 1].city || d.final || [1, 2].includes(byDiv[i][0].level - byDiv[i - 1][3].level)));
    ok('rivais: cada cidade começa no nível mínimo da liga, 5 acima do teto da anterior', D.leagueCityOrder.every((c, k) => { const CL = D.cityLeagues[c], first = byDiv[CL.divs[0]][0]; return first.level === CL.min && (k === 0 || CL.min - D.cityLeagues[D.leagueCityOrder[k - 1]].cap === 5); }));
    ok('rivais: cada cidade tem um chefe (boss) no fim, com 2 fases que mudam a regra', D.leagueCityOrder.every(c => { const last = byDiv[D.cityLeagues[c].divs[2]][3]; return last.boss && last.champion && last.phases.length === 2 && last.phases.some(ph => ph.apply.weapon || ph.apply.traps || ph.apply.foe); })); }
  // salto medido com o bot médio (4 estilos): no nível do rival ~60% (campeão ~45%); no nível do rival anterior, bem menos
  { const runs = 6, rate = (rv, L) => { let w = 0, n = 0; for (const s of Object.keys(bots.BUILD)) for (let i = 0; i < runs; i++) { const h = bots.heroAt(s, L, 900 + i, undefined, true), B = bots.fight(h, rv, 'average', false); if (B.result === 'win') w++; n++; } return w / n; };
    // só os pares de 1 a 2 níveis (o chefe empata com o rival antes dele no teto; a primeira luta de cada cidade fica 5 acima),
    // separados pelo tamanho do salto: 1 nível acima pesa menos que 2 (medido com 20 lutas por estilo: 54%→35% e 61%→22%)
    const G2 = { 1: [0, 0, 0], 2: [0, 0, 0] };
    for (let i = 1; i < D.rivalOrder.length; i++) { const rv = D.rivals[D.rivalOrder[i]], pl = D.rivals[D.rivalOrder[i - 1]].level, d = rv.level - pl; if (!G2[d]) continue; G2[d][0] += rate(rv, rv.level); G2[d][1] += rate(rv, pl); G2[d][2]++; }
    const m = d => ({ noNivel: +(G2[d][0] / G2[d][2]).toFixed(2), noAnterior: +(G2[d][1] / G2[d][2]).toFixed(2) });
    // bandas largas (6 lutas por estilo): o número fino está em tests/tune.js
    ok('salto entre rivais: no nível dele ~55%; no nível do anterior ≤ 45% (1 nível abaixo) e ≤ 32% (2 abaixo)', [1, 2].every(d => m(d).noNivel > 0.45 && m(d).noNivel < 0.68) && m(1).noAnterior <= 0.45 && m(2).noAnterior <= 0.32, { um: m(1), dois: m(2) }); }
  // save: o contador do dia e a reserva voltam; lixo cai
  { const st = fresh(6); st.ladder.today = { day: st.world.day, n: 2 }; st.hero.xpBank = 321; const back = G.sanitize(JSON.parse(JSON.stringify(st)));
    ok('save: lutas do dia e experiência guardada voltam', back.ladder.today && back.ladder.today.n === 2 && back.hero.xpBank === 321);
    const junk = G.sanitize(Object.assign(JSON.parse(JSON.stringify(st)), { ladder: { league: 0, defeated: [], today: { day: 'x', n: 99 } } }));
    ok('save: contador estragado cai; reserva negativa vira zero', !junk.ladder.today && G.sanitize(Object.assign(JSON.parse(JSON.stringify(st)), { hero: Object.assign({}, st.hero, { xpBank: -5 }) })).hero.xpBank === undefined); }
});

// ---------- ligas por cidade (src/data/world.js, src/game/progression.js, src/game/arena.js) ----------
// Uma liga por cidade (Porto 1–15 → Sylvaneth 20–35 → Kharzum 40–55 → Gorkhal 60–75) e a Coroa no Porto. Aqui: a ordem e as
// faixas, o nível mínimo, o teto parado entre uma cidade e outra (os 5 níveis vêm de fora da arena), a coroa, a migração do save
// de antes, o ouro e a armadura que acompanham o nível 75, e os verbos novos das fases de chefe
section('ligas por cidade', () => {
  const fresh = (level = 1) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca', seed: 77 }); st.hero.level = level; st.hero.gold = 5000; return st; };
  const decided = (st, def) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: 5, foeDef: def }); B.out = []; C.begin(B); B.over = true; return B; };
  const play = (st, def) => { st.ladder.today = null; return G.applyFightResult(st, decided(st, def), def, 'win', false); };
  const beatDivs = (st, upTo) => { for (let i = 0; i <= upTo; i++) for (const id of G.divRivals(i)) if (!st.ladder.defeated.includes(id)) st.ladder.defeated.push(id); };
  {   // o teto de atributo acompanha o nível: 60 até o 30, 150 no 75 (o 60 fixo deixava pontos sobrando no fim do jogo)
    const st = fresh(75), h = st.hero; h.attrs.pre = 60; h.unspent = 2; const a = G.spendAttr(h, 'pre');
    h.level = 30; const b = G.spendAttr(h, 'pre');
    ok('atributo: teto 60 até o nível 30 e 2 por nível depois (150 no 75)', G.attrMax(1) === 60 && G.attrMax(30) === 60 && G.attrMax(45) === 90 && G.attrMax(75) === 150 && a && !b && h.attrs.pre === 61, { a, b, pre: h.attrs.pre });
  }
  {   // estudo do rival: derrota na escada marca (até 5), vitória apaga; a revanche pega o rival com menos dano e menos vida
    const st = fresh(74), gh = D.rivals.ghora, base = G.fighterFromFoe(gh);
    beatDivs(st, 10); st.hero.level = 74;
    const lose = () => { st.ladder.today = null; return G.applyFightResult(st, decided(st, gh), gh, 'lose', false); };
    const r1 = lose(); for (let i = 0; i < 6; i++) lose();
    const f5 = G.foeFighter(st, gh), n5 = G.studyOf(st, 'ghora');
    const sv = G.sanitize(JSON.parse(JSON.stringify(Object.assign({}, st, { ladder: Object.assign({}, st.ladder, { study: { ghora: 9, marcus: 2, nobody: 3 } }) }))));
    const quick = Object.assign({}, gh, { quick: true }), fq = G.foeFighter(st, quick);
    play(st, gh); const after = G.studyOf(st, 'ghora');
    ok('estudo do rival: cada derrota marca 1 (até 5); a revanche tira 25% do dano e 15% da vida; vencer apaga',
      r1.study === 1 && n5 === 5 && Math.abs(f5.dmgMul - gh.dmgMul * 0.75) < 0.01 && Math.abs(f5.d.hpMax / base.d.hpMax - 0.85) < 0.02 && f5.hp === f5.d.hpMax && after === 0,
      { r1: r1.study, n5, dmg: f5.dmgMul, hp: f5.d.hpMax / base.d.hpMax, after });
    ok('estudo do rival: o save guarda 1 a 5 marcas só de rival que existe e ainda não caiu; duelo rápido não usa marca',
      sv.ladder.study && sv.ladder.study.ghora === 5 && !('marcus' in sv.ladder.study) && !('nobody' in sv.ladder.study) && fq.dmgMul === gh.dmgMul, { study: sv.ladder.study, q: fq.dmgMul });
  }
  ok('ligas: 4 cidades na ordem Porto → Sylvaneth → Kharzum → Gorkhal, 3 divisões cada, e a Coroa no Porto', D.leagueCityOrder.join() === 'porto,sylvaneth,kharzum,gorkhal' && D.leagueCityOrder.every(c => D.cityLeagues[c].divs.length === 3) && D.divisions.length === 13 && D.divisions[12].final && D.divisions[12].city === 'porto');
  ok('ligas: faixas 1–15, 20–35, 40–55, 60–75; cada cidade começa 5 acima do teto da anterior', D.leagueCityOrder.map(c => D.cityLeagues[c].min + '-' + D.cityLeagues[c].cap).join() === '1-15,20-35,40-55,60-75' && G.MAX_LEVEL === 75);
  ok('ligas: a categoria de força (equipamento, preço, poções) troca a cada cidade', [1, 7, 8, 15, 19, 20, 35, 39, 40, 55, 60, 75].map(G.tierOf).join() === '0,0,1,1,1,2,2,2,3,3,4,4' && D.divisions.map(d => d.tier).join() === '0,1,1,2,2,2,3,3,3,4,4,4,4');
  { const st = fresh(15); beatDivs(st, 1);
    ok('ligas: dentro do Porto as divisões abrem em sequência; o teto é o fim da divisão aberta', G.unlockedDiv(st) === 2 && G.arenaCap(st) === 15 && G.divGate(st, 3).kind === 'prev' && /Coroa do Coliseu/.test(G.divGate(st, 3).why), G.divGate(st, 3));
    for (const id of G.divRivals(2).slice(0, 3)) st.ladder.defeated.push(id);
    const r = play(st, D.rivals.thalassa);
    ok('ligas: vencer o chefe do Porto dá a coroa (uma vez) e aponta a Liga da Clareira', r.crown === 'porto' && G.cityCrown(st, 'porto') && G.nextLeague(st).city === 'sylvaneth', { crown: r.crown, next: G.nextLeague(st) && G.nextLeague(st).city });
    ok('ligas: com a coroa e abaixo do nível mínimo, a liga seguinte tranca pelo NÍVEL e o teto fica no 15', G.divGate(st, 3).kind === 'level' && /nível 20/.test(G.divGate(st, 3).why) && G.arenaCap(st) === 15 && G.rivalState(st, 'isolde') === 'locked', { gate: G.divGate(st, 3), cap: G.arenaCap(st) });
    st.hero.xp = G.xpToNext(15) - 30; st.hero.xpBank = 0; const q = play(st, G.quickDuels(st)[1]);
    ok('ligas: no 15 com a coroa, duelo rápido não sobe: a experiência vai para a reserva', st.hero.level === 15 && st.hero.xpBank > 0 && !q.levels.length, { lvl: st.hero.level, bank: st.hero.xpBank });
    G.gainXp(st.hero, 99999); while (st.hero.level < 20) G.gainXp(st.hero, G.xpToNext(st.hero.level));
    ok('ligas: no nível 20 (subido fora da arena) a Clareira abre e o teto vai ao 25', G.divGate(st, 3).ok && G.rivalState(st, 'isolde') === 'open' && G.arenaCap(st) === 25, { lvl: st.hero.level, cap: G.arenaCap(st) }); }
  { const st = fresh(75); beatDivs(st, 11);
    ok('ligas: com as quatro coroas, a Coroa das Quatro Arenas abre no Porto; vencida, não há próxima e o teto some', G.nextLeague(st).div === 12 && G.divGate(st, 12).ok && G.rivalState(st, 'valerius') === 'open' && (play(st, D.rivals.valerius), st.flags.finished && G.nextLeague(st) === null && G.arenaCap(st) === G.MAX_LEVEL)); }
  { const st = fresh(30); beatDivs(st, 1); st.hero.level = 30;
    ok('ligas: pular cidade não vale (sem a coroa do Porto, a Clareira tranca mesmo no nível 30)', G.divGate(st, 3).kind === 'prev' && G.rivalState(st, 'isolde') === 'locked'); }
  // save de antes (versão 1): os 8 rivais da Bronze e da Ferro de antes são as duas primeiras divisões do Porto; o resto volta a ser luta nova
  { const old = JSON.parse(JSON.stringify(fresh(31))); old.v = 1; old.ladder = { league: 4, defeated: ['marcus', 'dagna', 'kael', 'brutus', 'lyra', 'thorin', 'vex', 'selene', 'orgrim', 'isolde', 'nyx', 'ragnar', 'eldrin', 'baldur', 'zara', 'mithras', 'cassius', 'morgana', 'titan', 'valerius'] }; old.flags.finished = true;
    const s2 = G.sanitize(old);
    ok('save v1 → v2: ficam os 8 do Porto, a divisão aberta é o Mármore, o fim de antes vira lembrança', s2.v === AoB.SAVE_VERSION && s2.ladder.defeated.length === 8 && G.unlockedDiv(s2) === 2 && !s2.flags.finished && s2.flags.oldCrown === true && s2.ladder.league === 2, { v: s2.v, n: s2.ladder.defeated.length, div: G.unlockedDiv(s2) });
    ok('save v2 volta igual (a migração não roda de novo)', JSON.stringify(G.sanitize(JSON.parse(JSON.stringify(s2))).ladder) === JSON.stringify(s2.ladder)); }
  // ouro e armadura até o nível 75: o ouro não cai de um nível para o outro; a armadura (K) cresce com o nível do atacante depois do 30
  ok('ouro do nível: nunca cai de um nível para o seguinte e o 75 paga >40× o 1', Array.from({ length: 74 }, (_, i) => G.goldAt(i + 2) >= G.goldAt(i + 1)).every(Boolean) && G.goldAt(75) > 40 * G.goldAt(1));
  ok('armadura: K = 100 até o nível 30 e cresce depois (a luta de nível 70 não dura o triplo)', G.armorK(1) === 100 && G.armorK(30) === 100 && G.armorK(70) > G.armorK(50) && G.armorK(50) > 100);
  // verbos novos de fase: troca de arma (a vida perdida continua perdida), cura, estado no oponente, potência no estado próprio
  { const st = fresh(15), rv = D.rivals.thalassa, B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(rv), seed: 3, foeDef: rv }); B.out = []; C.begin(B);
    const lost = Math.round(B.e.d.hpMax * 0.45); B.e.hp = B.e.d.hpMax - lost; B.out = []; C.checkPhases(B);
    const ev = B.out || [];
    ok('fase de chefe: a Almirante troca o tridente por sabre e broquel, sem curar o que perdeu', B.e.equip.weapon === 'w_sword_1' && B.e.equip.offhand === 's_1' && B.e.d.hpMax - B.e.hp === lost && ev.some(e => e.t === 'swap'), { w: B.e.equip.weapon, lostNow: B.e.d.hpMax - B.e.hp, lost });
  }
  { const rv = D.rivals.thalion, ph = rv.phases[0].apply.self[0];
    ok('fase de chefe: o estado próprio leva potência (a casca do Thalion cura de verdade)', ph.id === 'regen' && ph.power > 0); }
});

section('covis', () => {
  // covis da estrada (src/game/cave.js): lugar na estrada, quem guarda cada sala, semana, baú uma vez, regra do lugar e save
  const K = G.CAVE, R = G.ROAD;
  const mk = (lv = 8, seed = 7171) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = 'porto'; st.hero.level = lv; st.world.day = 3; st.world.time = 9; return openCaves(st); };
  // 1) lugar: um por terra (saída, Campos do Meio, chegada), longe dos portões, em ordem
  const pairs = []; for (const a of D.cityOrder) for (const b of D.cityOrder) if (a !== b) pairs.push([a, b, G.caveSpots(a, b)]);
  const pg = G.caveSpots('porto', 'gorkhal');
  ok('Porto→Gorkhal: Gruta (costa), Cripta (campos) e Covil (ermo), nessa ordem', pg.map(s => s.id).join() === 'costa,campos,ermo' && pg[0].x === Math.round(R.LEN * K.AT_CITY), pg);
  ok('toda rota: 2 ou 3 covis, sem repetir, em ordem e longe dos portões', pairs.every(([a, b, sp]) => sp.length >= 2 && sp.length <= 3 && new Set(sp.map(s => s.id)).size === sp.length && sp.every((s, i) => !i || s.x > sp[i - 1].x) && sp.every(s => s.x > R.GATE + 2000 && s.x < R.LEN - R.GATE - 2000)), pairs.filter(p => p[2].length < 2).map(p => p.slice(0, 2)));
  ok('cada covil tem regra, salas, chefe, falas e cor', Object.keys(D.caves).length === 5 && Object.values(D.caves).every(C => D.caveRules[C.rule] && C.rooms.length === 2 && C.boss && C.lines.length >= 3 && /^#/.test(C.tone.accent)));
  // 2) os encontros da viagem não caem na boca de um covil (nem os pontos de busca)
  { const st = mk(8), bad2 = [], order = D.cityOrder;
    for (let n = 0; n < 40; n++) { const to = order[(order.indexOf(st.world.city) + 1 + (n % 3)) % order.length]; G.startRoad(st, to); const cx = G.caveSpots(st.world.road.from, st.world.road.to).map(s => s.x);
      for (const e of st.world.road.ev) { if (cx.some(x => Math.abs(x - e.x) < 1300)) bad2.push(`${e.t}@${e.x}`); for (const k of e.k) if (cx.some(x => Math.abs(x - k) < 900)) bad2.push(`ponto ${e.t}@${k}`); }
      G.arriveRoad(st); G.advanceTime(st, 6); }
    ok('40 viagens: nenhum encontro nem ponto colado numa boca de covil', !bad2.length, bad2.slice(0, 5)); }
  // 3) quem guarda: o mesmo ao recarregar, nível travado na primeira entrada da semana, chefe um acima, nomes diferentes
  { const s = mk(8); G.caveEnter(s, 'ermo'); const f = [0, 1, 2].map(i => G.caveFoe(s, 'ermo', i));
    ok('mesma semana, mesmos inimigos (chamar de novo não troca)', JSON.stringify(f) === JSON.stringify([0, 1, 2].map(i => G.caveFoe(s, 'ermo', i))));
    ok('salas 1 e 2 no nível do herói; o chefe, um acima e campeão', f[0].level === 8 && f[1].level === 8 && f[2].level === 9 && f[2].champion && !f[0].champion && f[2].hpMul > f[1].hpMul, f.map(x => [x.level, x.hpMul]));
    ok('três salas, três nomes', new Set(f.map(x => x.name.split(' ')[0])).size === 3, f.map(x => x.name));
    ok('luta rápida de covil: lugar, sala e terra certos (o fundo da luta é a sala)', f.every((x, i) => x.quick && x.place === 'cave' && x.cave.room === i && x.biome === 'ermo' && D.item(x.weapon) && D.item(x.body)), f.map(x => [x.weapon, x.body]));
    s.hero.level = 12; ok('subir de nível lá fora não muda quem está lá dentro', G.caveFoe(s, 'ermo', 0).level === 8);
    const t = mk(8, 9191); G.caveEnter(t, 'ermo'); ok('outro save, outros inimigos', G.caveFoe(t, 'ermo', 0).name !== f[0].name || G.caveFoe(t, 'ermo', 1).name !== f[1].name);
    const sexOk = [...Array(30)].every((_, i) => { const u = mk(5, 100 + i); G.caveEnter(u, 'campos'); return [0, 1, 2].every(r => { const x = G.caveFoe(u, 'campos', r); return G.outlawNames(x.origin, x.look.sex).includes(x.name.split(' ')[0]); }); });
    ok('30 saves: o nome de cada um combina com o sexo', sexOk); }
  // 4) vencer limpa a sala; o chefe abre o baú; o baú paga uma vez; a semana nova enche tudo de novo
  { const s = mk(8); G.caveEnter(s, 'serra');
    ok('baú fechado enquanto o chefe vive', G.caveChest(s, 'serra') === null);
    const w0 = G.caveWin(s, G.caveFoe(s, 'serra', 0)); ok('vencer a sala 1: limpa, não é o fim', w0.room === 0 && !w0.cleared && G.caveState(s, 'serra').room === 1);
    G.caveWin(s, G.caveFoe(s, 'serra', 0)); ok('vencer de novo uma sala limpa não pula sala', G.caveState(s, 'serra').room === 1);
    G.caveWin(s, G.caveFoe(s, 'serra', 1)); const w2 = G.caveWin(s, G.caveFoe(s, 'serra', 2)); ok('chefe vencido: covil limpo', w2.cleared && G.caveOpen(s, 'serra'));
    const x0 = s.hero.xp, l0 = s.hero.level, g0 = s.hero.gold, p = G.caveChest(s, 'serra');
    ok('baú: ouro de 2 duelos, 25% de um nível, uma peça e uma poção', p && Math.abs(p.gold - 2 * G.duelGoldAt(8)) <= 5 && p.xp === G.sideXp(Object.assign({}, s.hero, { level: l0 }), K.CHEST.xp) && p.items.length === 2 && p.items.some(i => D.consumables[i]) && s.hero.gold === g0 + p.gold && (s.hero.xp > x0 || s.hero.level > l0), p);
    ok('baú: só uma vez por semana', G.caveChest(s, 'serra') === null && !G.caveOpen(s, 'serra'));
    s.world.day = G.nextWeekDay(s.world.day); ok('semana nova: covil cheio, baú fechado, nível de novo na entrada', G.caveOpen(s, 'serra') && G.caveState(s, 'serra').room === 0 && !G.caveState(s, 'serra').chest && G.caveState(s, 'serra').lv === 0); }
  // 5) a luta: regra do lugar nos dois lados, XP sem o teto da arena, a sala fica limpa pelo resultado
  { const bad3 = [];
    for (const id in D.caves) { const s = mk(10), C2 = D.caves[id], RL = D.caveRules[C2.rule]; G.caveEnter(s, id); const fd = G.caveFoe(s, id, 0), hf = G.cavePrepare(G.fighterFromHero(s.hero), fd);
      const B = C.create({ hero: hf, foe: G.fighterFromFoe(fd), seed: 3, foeDef: fd }), evs = C.begin(B) || [];
      const st = RL.st[0][0]; if (!B.p.status[st] || !B.e.status[st]) bad3.push(`${id}: ${st} p=${!!B.p.status[st]} e=${!!B.e.status[st]}`); if (!evs.some(e => e.t === 'ench' && e.id === 'cave' && e.rule === C2.rule)) bad3.push(id + ': sem aviso'); }
    ok('a regra de cada covil pega os dois lados no começo (e a tela é avisada)', !bad3.length, bad3);
    const s = mk(10); G.caveEnter(s, 'costa'); const fd = G.caveFoe(s, 'costa', 0), hf = G.cavePrepare(G.fighterFromHero(s.hero), fd);
    G.cavePrepare(hf, fd); ok('preparar duas vezes não dobra a regra', hf.d.rules.filter(r => r.id === 'cave_agua').length === 1);
    ok('covil não é XP de arena (sem o teto da arena)', !G.isArenaXp(fd));
    const B = C.create({ hero: hf, foe: G.fighterFromFoe(fd), seed: 3, foeDef: fd }); B.out = []; C.begin(B);
    const rw = G.applyFightResult(s, B, fd, 'win'); ok('vencer a luta limpa a sala (resultado leva o covil)', rw.cave && rw.cave.room === 0 && G.caveState(s, 'costa').room === 1 && rw.xp > 0, rw.cave);
    const fd1 = G.caveFoe(s, 'costa', 1), B1 = C.create({ hero: G.cavePrepare(G.fighterFromHero(s.hero), fd1), foe: G.fighterFromFoe(fd1), seed: 3, foeDef: fd1 }); B1.out = []; C.begin(B1);
    G.applyFightResult(s, B1, fd1, 'lose'); ok('perder não limpa a sala', G.caveState(s, 'costa').room === 1); }
  // 6) quanto rende: um covil inteiro (3 salas + baú) ≈ um nível, do começo ao fim do jogo — a fonte mais forte fora da arena
  { const got = [];
    for (const L of [2, 8, 16, 29]) { const s = mk(L, 500 + L); G.caveEnter(s, 'bosque'); let xp = 0; const need = G.xpBase(L);     // nível da curva base (com o ritmo 1,3: ~0,7 nível de hoje)
      for (let r = 0; r < 3; r++) xp += G.rewardFor(s.hero, G.caveFoe(s, 'bosque', r), { result: 'win', turn: 8, log: [], p: { hp: 50, mhp: 100 }, e: { hp: 0, mhp: 100 } }).xp;
      xp += G.sideXp(s.hero, K.CHEST.xp); got.push(+(xp / need).toFixed(2)); }
    ok('covil inteiro: entre 0,8 e 1,3 nível da curva base em todo o jogo', got.every(v => v >= 0.8 && v <= 1.3), got); }
  // 7) save: guarda, limpa o que não presta, não inventa baú aberto
  { const s = mk(8); G.caveEnter(s, 'campos'); G.caveWin(s, G.caveFoe(s, 'campos', 0));
    const back = G.sanitize(JSON.parse(JSON.stringify(s))); ok('save: o covil volta igual', JSON.stringify(back.world.caves) === JSON.stringify(s.world.caves), back.world.caves);
    const junk = G.sanitizeCaves({ campos: { wk: 2, lv: 999, room: 9, chest: 1 }, xyz: { wk: 1 }, serra: { wk: 2, room: 1, chest: true }, ermo: null });
    ok('save: id estranho sai, números presos, baú aberto só com chefe vencido', !junk.xyz && !('ermo' in junk) && junk.campos.lv === G.MAX_LEVEL && junk.campos.room === 3 && junk.campos.chest === true && junk.serra.chest === false, junk);
    ok('save antigo: sem covis, sem erro', G.sanitize({ hero: s.hero, world: { day: 1, time: 9, city: 'porto' } }).world.caves === undefined); }
});

section('investida', () => {
  // luta obrigatória (foeDef.charged, src/game/combat.js): quem vem para cima chega colado e o primeiro golpe é dele,
  // seja qual for a agilidade — nem a Marca da Caça (firstMove) muda. O salteador da estrada é sempre assim; o bando que alcança também
  const mk = (lv = 8, seed = 4242) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = 'porto'; st.hero.level = lv; st.world.day = 3; st.world.time = 10; return st; };
  const st = mk(); G.startRoad(st, 'gorkhal'); const foe = G.encFoe(st, 'road', 0, 'salteador');
  ok('o salteador vem com a investida marcada', foe.charged === true && /Salteador|Salteadora/.test(foe.title) && foe.enc.role === 'salteador', foe.title);
  const fight = (def, tweak, seed) => { const hf = G.fighterFromHero(st.hero), ff = G.fighterFromFoe(def); if (tweak) tweak(hf, ff); const B = C.create({ hero: hf, foe: ff, seed: seed || 9, foeDef: def }); const ev = C.begin(B); const pos = [B.p.pos, B.e.pos]; const out = C.advance(B); return { B, ev, pos, out }; };
  const fast = hf => { hf.d.at.agi = 999; };
  const mark = hf => { hf.d.at.agi = 999; hf.d.m.firstMove = 1; };
  const r0 = fight(Object.assign({}, foe, { charged: false }), fast), r1 = fight(foe, fast), r2 = fight(foe, mark);
  ok('sem investida: o mais ágil começa (o herói, com agilidade 999)', r0.B.turnOf === 'p' && r0.B.log.length === 0, r0.B.log.slice(0, 2));
  ok('com investida: o rival golpeia primeiro, mesmo contra agilidade 999', /^e:strike/.test(r1.B.log[0] || ''), r1.B.log.slice(0, 3));
  ok('nem a Marca da Caça tira o primeiro golpe de quem veio para cima', /^e:strike/.test(r2.B.log[0] || ''), r2.B.log.slice(0, 3));
  ok('a luta começa colada, dentro do alcance da arma dele', r1.pos[1] - r1.pos[0] >= 1 && r1.pos[1] - r1.pos[0] <= 3 && r1.ev.some(e => e.t === 'text' && e.text === 'Investida!'), r1.pos);
  // armas de todo alcance: o primeiro golpe é legal (nada de "golpe ilegal" com arco ou lança)
  const cls = ['fist', 'dagger', 'sword', 'axe', 'hammer', 'spear', 'staff', 'bow'], bad = [];
  for (const c of cls) { const def = Object.assign({}, foe, { weapon: `w_${c}_1` }); if (!D.item(def.weapon)) continue; try { const r = fight(def, fast, 3); if (!/^e:(strike|throw)/.test(r.B.log[0] || '')) bad.push(c + ':' + r.B.log[0]); } catch (e) { bad.push(c + ' ' + e.message); } }
  ok('investida com qualquer arma: primeiro golpe dele, sem erro', !bad.length, bad);
  // a vez volta ao herói depois do golpe (a investida é UM golpe de graça, não dois)
  ok('depois do golpe de graça, a vez é do herói', r1.B.over || r1.B.waiting === true, r1.B.log);
  // encontro: aparece, paga uma vez e some — ganhando ou perdendo (não volta a atacar em laço)
  const E = D.encounters.salteador; ok('salteador: luta, estrada e floresta, 2 jeitos de chegar', E && E.kind === 'fight' && E.places.includes('road') && E.places.includes('forest') && E.nv === 2 && D.encText.salteador);
  let seen = 0, other = 0; for (let n = 0; n < 60; n++) { const s2 = mk(8, 900 + n); G.startRoad(s2, 'gorkhal'); const ev = s2.world.road.ev; seen += ev.some(e => e.t === 'salteador'); other += ev.filter(e => D.encounters[e.t].kind === 'fight').length > 2; }
  ok('em 60 viagens o salteador aparece (de 15% a 70%) e nunca passa de 2 lutas por viagem', seen >= 9 && seen <= 42 && !other, { seen, other });
  { const s3 = mk(8, 777); let i = -1, tries = 0; while (i < 0 && tries++ < 40) { s3.seed = 777 + tries; G.startRoad(s3, 'gorkhal'); i = s3.world.road.ev.findIndex(e => e.t === 'salteador'); }
    const f3 = G.encFoe(s3, 'road', i, G.encFoeRole(s3, 'road', i)), g0 = s3.hero.gold;
    ok('papel do rival no encontro: salteador', G.encFoeRole(s3, 'road', i) === 'salteador' && f3.charged);
    const rw = G.encWin(s3, f3); ok('vencer o salteador paga uma vez (ouro e experiência) e encerra', rw && rw.gold > 0 && s3.world.road.ev[i].s === G.ENC.DONE && G.encWin(s3, f3) === null, rw);
    const s4 = mk(8, s3.seed); G.startRoad(s4, 'gorkhal'); G.encLose(s4, f3); ok('perder para o salteador também encerra: ele não volta a atacar', s4.world.road.ev[i].s === G.ENC.GONE && G.encFoeRole(s4, 'road', i) === 'salteador');
    void g0; }
  // a cena: ele corre mais que o herói correndo (sem fuga) e o bando que alcança também chega golpeando
  const fs = require('fs'), src = fs.readFileSync(__dirname + '/../src/scenes/encounters.js', 'utf8'), road = fs.readFileSync(__dirname + '/../src/scenes/road.js', 'utf8');
  const num = (re, t) => +((t.match(re) || [])[1] || 0);
  ok('o salteador corre mais que o herói correndo; o bando não (dá para fugir dele)', num(/CHARGE_SPD = (\d+)/, src) > num(/RUN_SPD = (\d+)/, road) && num(/CHASE_SPD = (\d+)/, src) < num(/RUN_SPD = (\d+)/, road), [num(/CHARGE_SPD = (\d+)/, src), num(/RUN_SPD = (\d+)/, road), num(/CHASE_SPD = (\d+)/, src)]);
  ok('o bando que alcança o herói começa a luta com investida', /startFight\(b\[0\]\.def, false, true\)/.test(src));
  ok('em investida, portão, covil e saída da mata esperam a luta', /charging\(\)/.test(road) && /charging\(\)/.test(fs.readFileSync(__dirname + '/../src/scenes/forest.js', 'utf8')));
  ok('revanche não repete a investida', /charged: false/.test(road));
  ok('aviso de primeira vez explica a investida', D.firstTips.road_charge && /primeiro golpe/.test(D.firstTips.road_charge.text));
});

section('covis trancados', () => {
  // cada covil da estrada abre com uma missão da taverna (src/game/unlocks.js); nenhuma repete o verbo de outra
  const R = G.ROAD, U = G.UNLOCK, ids = D.unlockOrder;
  const mk = (lv = 40, city = 'porto', seed = 6161) => { const st = G.newHero({ name: 'Teste', origin: 'anao', styleId: 'danca' }); st.seed = seed; st.world.city = city; st.hero.level = lv; st.hero.xp = 0; st.hero.gold = 50000; st.world.day = 4; st.world.time = 10; return st; };
  const fightOf = (st, fd, res) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(fd), seed: 3, foeDef: fd }); return G.applyFightResult(st, B, fd, res); };
  ok('uma missão por covil, cada uma numa cidade com taverna', ids.length === D.caveOrder.length && D.caveOrder.every(id => D.unlocks[id]) && ids.every(id => D.cities[D.unlocks[id].city]), ids);
  const first = ids.map(id => D.unlocks[id].steps[0].kind);
  ok('nenhuma repete o verbo de outra (a primeira etapa de cada uma é de um tipo só dela)', new Set(first).size === ids.length && first.every(k => ['cove', 'stones', 'traps', 'camp', 'sneak'].includes(k)), first);
  ok('cada uma termina na porta do covil e pede um nível mínimo crescente (um por ato)', ids.every(id => { const S = D.unlocks[id].steps; return S[S.length - 1].kind === 'door'; }) && ids.map(id => D.unlocks[id].minLevel).every((v, i, a) => !i || v > a[i - 1]), ids.map(id => D.unlocks[id].minLevel));
  ok('texto de cada etapa: nome e objetivo; cada covil fechado diz por que e quem sabe abrir', ids.every(id => D.unlocks[id].sealed && D.unlocks[id].pitch && D.unlocks[id].end && D.unlocks[id].steps.every(S => S.name && S.goal && S.xp > 0)));
  // 1) herói novo: tudo fechado; a porta explica; o covil não deixa entrar; a jornada da cidade espera o covil
  { const st = mk(5); const d = G.unlockDoor(st, 'costa');
    ok('herói novo: os cinco covis fechados, a porta explica e o covil não deixa entrar', ids.every(id => !G.caveUnlocked(st, id)) && d.locked && /faroleira/.test(d.why) && G.caveEnter(st, 'costa') === null, d);
    ok('a jornada da cidade não é aceita com o covil dela fechado', G.journeyAccept(st, 'porto') === false && !G.journeyOf(st, 'porto')); }
  // 2) aceitar: na cidade certa, com o nível certo, uma vez
  { const st = mk(2); const a = G.unlockCheck(st, 'costa'); st.hero.level = 3; const b = G.unlockCheck(st, 'costa'), c = G.unlockCheck(st, 'bosque');
    ok('aceitar: nível mínimo e a taverna da cidade certa', !a.ok && /nível 3/.test(a.why) && b.ok && !c.ok && /Sylvaneth/.test(c.why) && G.unlockAccept(st, 'costa') && !G.unlockAccept(st, 'costa'), [a, b, c]);
    ok('missões da taverna: Porto dá a Gruta e a Cripta', JSON.stringify(G.unlockHere(st)) === '["costa","campos"]'); }
  // 3) A Senha da Maré: o vigia só existe de noite; pagar ou lutar; a senha abre a grade
  { const st = mk(6); G.unlockAccept(st, 'costa'); const toll = G.unlockToll(st), g0 = st.hero.gold;
    const day = G.unlockPayToll(st); st.world.time = 22; const night = G.unlockPayToll(st);
    ok('Gruta: de dia o vigia não está; de noite ele vende a senha pelo pedágio (2 duelos de ouro), uma vez', day === null && night && night.toll === toll && st.hero.gold === g0 - toll + night.gold && G.unlockOf(st, 'costa').s === 1 && G.unlockPayToll(st) === null, [toll, night && night.xp]);
    const op = G.unlockDoor(st, 'costa'), rn = op.renown;
    ok('Gruta: a senha abre a grade, paga, dá renome e o covil deixa entrar', op.open && op.opened && rn === 2 && op.xp > 0 && G.caveUnlocked(st, 'costa') && !!G.caveEnter(st, 'costa'), op);
    ok('depois de aberto a jornada do Porto pode ser aceita', G.journeyAccept(st, 'porto') === true);
    const s2 = mk(6); G.unlockAccept(s2, 'costa'); s2.world.time = 23; const fv = G.unlockFoe(s2, 'costa', 'cove'); const lose = fightOf(s2, fv, 'lose');
    ok('Gruta: perder para o vigia não dá a senha', !lose.unlock && G.unlockOf(s2, 'costa').s === 0);
    const win = fightOf(s2, fv, 'win');
    ok('Gruta: vencer o vigia (luta de verdade) arranca a senha', win.unlock && win.unlock.step === 0 && G.unlockOf(s2, 'costa').s === 1 && /Maré de sal/.test(win.unlock.story), win.unlock); }
  // 4) O Nome do Rei: três pedras em três lugares, qualquer ordem; a porta pede as sílabas na ordem certa; errar custa vida
  { const st = mk(9); G.unlockAccept(st, 'campos'); const a = G.unlockStone(st, 'floresta'), b = G.unlockStone(st, 'floresta'), c = G.unlockStone(st, 'costa');
    const early = G.unlockDoor(st, 'campos'), d = G.unlockStone(st, 'meio');
    ok('Cripta: cada pedra paga uma vez, em qualquer ordem; a terceira fecha a etapa', a && a.syl === 'TA' && b === null && c && c.syl === 'MON' && early.locked && d && d.syl === 'AR' && G.unlockOf(st, 'campos').s === 1, [a && a.xp, c && c.xp, d && d.xp]);
    ok('Cripta: o caderno guarda as três sílabas e as frases (a ordem está nas frases)', G.unlockSyllables(st).map(x => x.syl).sort().join() === 'AR,MON,TA' && G.unlockSyllables(st).every(x => x.text && x.where));
    st.hero.hpf = 1; const w = G.unlockDoor(st, 'campos', ['MON', 'TA', 'AR']);
    ok('Cripta: nome na ordem errada não abre e o sopro frio custa 10% da vida', w.wrong && w.hp > 0 && Math.abs(st.hero.hpf - 0.9) < 0.001 && !G.caveUnlocked(st, 'campos'), w);
    st.hero.hpf = 0.05; G.unlockDoor(st, 'campos', ['TA', 'AR', 'MON']); ok('Cripta: errar nunca mata (fica com 1 de vida)', st.hero.hpf > 0, st.hero.hpf);
    const op = G.unlockDoor(st, 'campos', ['AR', 'TA', 'MON']);
    ok('Cripta: AR-TA-MON abre a porta', op.open && op.opened && G.caveUnlocked(st, 'campos') && /Artamon/.test(op.story), op.story);
    ok('pedra da floresta: só existe na vez dela', G.unlockForestStone(st) === null && (() => { const s = mk(9); G.unlockAccept(s, 'campos'); return !!G.unlockForestStone(s) && (G.unlockStone(s, 'floresta'), G.unlockForestStone(s) === null); })()); }
  // 5) As Armadilhas da Trilha: errar dispara (vida) e não conta; as três desarmadas chamam a druida
  { const st = mk(20, 'sylvaneth'); G.unlockAccept(st, 'bosque'); st.hero.hpf = 1;
    const miss = G.unlockTrap(st, 2, false), again = G.unlockTrap(st, 2, false);
    ok('Ruína: armadilha que dispara tira 8% da vida e continua armada', miss.snap > 0 && Math.abs(st.hero.hpf - 0.84) < 0.002 && again.snap > 0 && G.unlockOf(st, 'bosque').got.length === 0, [miss, st.hero.hpf]);
    st.hero.hpf = 0.03; G.unlockTrap(st, 1, false); ok('Ruína: a armadilha nunca mata', st.hero.hpf > 0);
    const t0 = G.unlockTrap(st, 0, true), t0b = G.unlockTrap(st, 0, true), t1 = G.unlockTrap(st, 1, true), t2 = G.unlockTrap(st, 2, true);
    ok('Ruína: cada armadilha paga uma vez; a terceira fecha a etapa', t0.pay && t0.pay.left === 2 && t0b === null && t1.pay.left === 1 && t2.pay && G.unlockOf(st, 'bosque').s === 1, [t0.pay.xp, t2.pay.xp]);
    const bands = D.unlocks.bosque.steps[0].traps.map(T => T.band);
    ok('Ruína: cada armadilha é mais difícil que a anterior (faixa menor, ponteiro mais rápido)', bands.every((b, i) => !i || b < bands[i - 1]) && D.unlocks.bosque.steps[0].traps.every((T, i, A) => !i || T.speed > A[i - 1].speed), bands);
    ok('Ruína: a druida abre as raízes', G.unlockDoor(st, 'bosque').opened && G.caveUnlocked(st, 'bosque')); }
  // 6) O Selo de Kharzum: vencer o chefe dá o selo; perder fora da arena com ele no bolso devolve; entregar só na taverna
  { const st = mk(30, 'kharzum'); G.unlockAccept(st, 'serra'); G.startRoad(st, 'porto'); const chief = G.unlockFoe(st, 'serra', 'camp');
    const w = fightOf(st, chief, 'win'), u = G.unlockOf(st, 'serra');
    ok('Mina: vencer o chefe do acampamento (luta de verdade) põe o selo no bolso', w.unlock && u.s === 1 && u.carry === 1, u);
    ok('Mina: na estrada não se entrega o selo (é na taverna de Kharzum)', G.unlockDeliver(st) === null);
    const stops = G.unlockStops(st, 'kharzum', 'porto').map(p => p.kind);
    ok('Mina: com o selo no bolso, a emboscada da prova espera na estrada da serra', stops.includes('ambush') && !stops.includes('camp'), stops);
    const amb = G.unlockFoe(st, 'serra', 'ambush'); const wa = fightOf(st, amb, 'win');
    ok('Mina: vencer a emboscada não volta nesta viagem e o selo continua no bolso', amb.charged && wa.unlock && wa.unlock.keep && !G.unlockStops(st, 'kharzum', 'porto').some(p => p.kind === 'ambush') && G.unlockOf(st, 'serra').carry === 1);
    const any = { id: 'x', quick: true, level: 30, league: 2, place: 'road', name: 'Salteador', weapon: 'w_sword_2', body: 'b_light_2', profile: { for: 5, def: 3, agi: 3, pre: 3 }, skills: [], look: { sex: 'm' } };
    const ll = fightOf(st, any, 'lose');
    ok('Mina: perder qualquer luta na estrada com o selo devolve o selo ao acampamento', ll.unlockLost && G.unlockOf(st, 'serra').s === 0 && G.unlockOf(st, 'serra').carry === 0, ll.unlockLost);
    const s2 = mk(30, 'kharzum'); G.unlockAccept(s2, 'serra'); fightOf(s2, G.unlockFoe(s2, 'serra', 'camp'), 'win'); const duel = G.quickDuels(s2)[1]; const lq = fightOf(s2, duel, 'lose');
    ok('Mina: perder na arena não tira o selo', !lq.unlockLost && G.unlockOf(s2, 'serra').carry === 1, duel.arena);
    const dv = G.unlockDeliver(s2);
    ok('Mina: na taverna de Kharzum a escrivã troca o selo pela chave de runas', dv && /chave de runas/.test(dv.story) && G.unlockOf(s2, 'serra').s === 2 && G.unlockDoor(s2, 'serra').opened && G.caveUnlocked(s2, 'serra')); }
  // 7) O Osso-Sinete: visto pela sentinela, o dorminhoco foge até amanhã; sem ser visto, o osso abre o portão
  { const st = mk(40, 'gorkhal'); G.unlockAccept(st, 'ermo');
    ok('Ossos: o dorminhoco está no círculo', G.unlockSleeperHere(st));
    G.unlockSpotted(st);
    ok('Ossos: visto pela sentinela, ele some no resto do dia (não dá para pegar o osso)', !G.unlockSleeperHere(st) && G.unlockSneak(st) === null && /amanhã/.test(G.unlockGoals(st)[0].goal));
    const sn = G.unlockFoe(st, 'ermo', 'sentinel'), ws = fightOf(st, sn, 'win');
    ok('Ossos: vencer a sentinela não dá o osso (o barulho já acordou o círculo)', sn.charged && ws.unlock && ws.unlock.fled && G.unlockOf(st, 'ermo').s === 0);
    st.world.day++; const tk = G.unlockSneak(st);
    ok('Ossos: no dia seguinte ele volta a dormir; pegar sem ser visto fecha a etapa', tk && G.unlockOf(st, 'ermo').s === 1 && G.unlockDoor(st, 'ermo').opened && G.caveUnlocked(st, 'ermo')); }
  // 8) onde ficam: lugares fixos (a mesma distância da cidade nos dois sentidos), longe de covis, paradas de jornada, marcos e placas
  { const st = mk(40); for (const id of ids) { st.world.city = D.unlocks[id].city; G.unlockAccept(st, id); } st.world.city = 'porto';
    let fixed = true, clear = true; const bad = [];
    const J = G.JOURNEY;
    for (const a of D.cityOrder) for (const b of D.cityOrder) { if (a === b) continue;
      const xs = G.unlockReserved(st, a, b), caves = G.caveSpots(a, b).map(c => c.x), jx = [a, b].flatMap(c => J.OUT.map(o => (c === a ? o : R.LEN - o)));
      for (const x of xs) if (caves.some(c => Math.abs(c - x) < 1500) || jx.some(j => Math.abs(j - x) < 1500) || [10000, 20000, 40000, 50000, 21340, 38660].some(m => Math.abs(m - x) < 600) || Math.abs(x - R.CROSS) < 900) { clear = false; bad.push([a, b, x]); }
      const rev = G.unlockReserved(st, b, a).map(x => R.LEN - x).filter(x => x !== R.LEN - (R.CROSS - U.MEIO)).sort((p, q) => p - q), fw = xs.filter(x => x !== R.CROSS - U.MEIO).sort((p, q) => p - q);
      if (JSON.stringify(rev) !== JSON.stringify(fw)) { fixed = false; bad.push([a, b, fw, rev]); } }
    ok('cada parada de missão é um lugar: a mesma distância da cidade nos dois sentidos', fixed, bad.slice(0, 2));
    ok('nenhuma parada de missão em cima de covil, parada de jornada, marco, placa ou da própria placa do meio', clear, bad.slice(0, 3));
    ok('a pedra do meio fica ao pé da placa em qualquer estrada; as outras só na estrada da cidade dona', G.unlockStops(st, 'gorkhal', 'kharzum').some(p => p.sub === 'meio' && p.x === R.CROSS - U.MEIO) && !G.unlockStops(st, 'gorkhal', 'kharzum').some(p => p.id === 'costa'));
    let crowd = 0, nev = 0; for (let i = 0; i < 40; i++) { const s = mk(40, 'porto', 900 + i); s.world.unlock = JSON.parse(JSON.stringify(st.world.unlock)); s.world.day = 2 + i; const to = D.cityOrder[1 + (i % 3)]; G.startRoad(s, to);
      const xs = G.unlockReserved(s, 'porto', to), ev = (s.world.road && s.world.road.ev) || []; nev += ev.length; for (const e of ev) if (xs.some(x => Math.abs(x - e.x) < 1000)) crowd++; }
    ok('40 planos de viagem: nenhum encontro em cima de uma parada de missão', crowd === 0 && nev > 40, [crowd, nev]); }
  // 9) quem luta: a mesma pessoa a cada tentativa; quem vem correndo golpeia primeiro
  { const a = mk(30), b = mk(30); const fa = G.unlockFoe(a, 'serra', 'camp'), fb = G.unlockFoe(b, 'serra', 'camp');
    ok('rival de missão: mesma semente, mesma pessoa; o chefe é um nível acima; emboscada e sentinela golpeiam primeiro', fa.name === fb.name && fa.level === 31 && !fa.charged && G.unlockFoe(a, 'serra', 'ambush').charged && G.unlockFoe(a, 'ermo', 'sentinel').charged && !G.unlockFoe(a, 'costa', 'cove').charged); }
  // a faixa de nível da missão: o rival não acompanha o herói para sempre (quem perde pode voltar mais forte)
  { const U = G.UNLOCK, hi = mk(60), Qs = AoB.Data.unlocks;
    ok('rival de missão: no máximo LVL acima do nível mínimo da missão (o chefe, um a mais)', G.unlockFoe(hi, 'serra', 'camp').level === Qs.serra.minLevel + U.LVL + 1 && G.unlockFoe(hi, 'costa', 'cove').level === Qs.costa.minLevel + U.LVL && G.unlockFoe(hi, 'ermo', 'sentinel').level === Qs.ermo.minLevel + U.LVL,
      [G.unlockFoe(hi, 'serra', 'camp').level, G.unlockFoe(hi, 'costa', 'cove').level, G.unlockFoe(hi, 'ermo', 'sentinel').level]); }
  // 10) save: guarda, limpa o que não presta; prova sem bolso volta ao acampamento; migração v2→v3 não tira nada de ninguém
  { const st = mk(40); st.world.unlock = { costa: { s: 1 }, campos: { s: 0, got: ['meio', 'xx', 'meio'] }, bosque: { s: 0, got: [0, 9, 0] }, serra: { s: 1, carry: 0 }, ermo: { s: 99 }, nada: { s: 1 } };
    const out = G.sanitizeUnlocks(st.world.unlock);
    ok('save: etapa, pedras e armadilhas limpas; prova sem bolso volta ao acampamento; etapa demais vira aberto; covil inventado some', out.costa.s === 1 && JSON.stringify(out.campos.got) === '["meio"]' && JSON.stringify(out.bosque.got) === '[0]' && out.serra.s === 0 && out.ermo.s === 2 && !out.nada, out);
    const old = { v: 2, world: { caves: { costa: { wk: 1, lv: 5, room: 1, chest: false } }, journeys: { kharzum: { ch: 1, day: 3 } } } }; G.migrateUnlocks(old);
    ok('migração v2→v3: covil já visitado e covil da jornada aceita chegam abertos; os outros ficam com a missão nova', old.v === 3 && old.world.unlock.costa.s === 2 && old.world.unlock.serra.s === 3 && !old.world.unlock.campos && !old.world.unlock.bosque, old.world.unlock);
    const viaSan = G.sanitize(Object.assign(JSON.parse(JSON.stringify(mk(12))), { v: 2 }));
    ok('a versão do save é a atual (3+); sanitize de um save v2 passa pela migração (covil nenhum tocado: tudo fechado)', AoB.SAVE_VERSION >= 3 && viaSan.v === AoB.SAVE_VERSION && !viaSan.world.unlock && G.unlockGoals(viaSan).length === 0); }
  // 11) rastreador
  { const st = mk(40); G.unlockAccept(st, 'costa'); G.unlockAccept(st, 'campos'); G.unlockStone(st, 'meio'); const gs = G.unlockGoals(st);
    ok('rastreador: uma linha por missão aceita, com a contagem das pedras', gs.length === 2 && gs[0].id === 'costa' && /\(1\/3\)/.test(gs[1].goal), gs.map(x => x.goal)); }
});

section('jornada', () => {
  // jornadas das cidades (src/game/journey.js): 4 capítulos (pista, vigia, emboscada na estrada; o mandante no covil), cada um paga
  // uma fração de um nível uma vez; a relíquia do fim é única, tem regra própria e não se compra nem se vende
  const J = G.JOURNEY, R = G.ROAD, cities = Object.keys(D.journeys);
  const mk = (lv = 8, seed = 5151) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = 'porto'; st.hero.level = lv; st.hero.xp = 0; st.world.day = 3; st.world.time = 10; return openCaves(st); };
  ok('uma jornada por cidade, quatro capítulos cada', cities.length === D.cityOrder.length && cities.every(c => D.journeys[c].ch.length === J.CH && D.cityBiome[c] && D.caves[D.cityBiome[c]]), cities);
  ok('cada capítulo paga de 30% a 50% de um nível', J.XP.length === J.CH && J.XP.every(f => f >= 0.3 && f <= 0.5), J.XP);
  const relics = cities.map(c => D.item(D.journeys[c].relic));
  ok('cada jornada tem uma relíquia: amuleto lendário marcado como relíquia', relics.every((it, i) => it && it.slot === 'charm' && it.relic === cities[i] && it.rarity === 'legend'), relics.map(r => r && r.id));
  const rules = relics.map(it => it.rule), allRules = Object.values(D.items).filter(it => !it.relic).map(it => it.rule).filter(Boolean);
  ok('a regra de cada relíquia existe e não está em nenhuma outra peça', rules.every(r => G.ITEM_RULES[r] && !allRules.includes(r)) && new Set(rules).size === rules.length, rules);
  // paradas: lugares fixos (a mesma distância da cidade nos dois sentidos, como o mapa mostra), entre o portão e o covil da
  // cidade, longe de marcos, placas e covis
  let order = true, clear = true; const bad = [];
  for (const a of D.cityOrder) for (const b of D.cityOrder) { if (a === b) continue; const caves = G.caveSpots(a, b);
    for (const c of [a, b]) { const xs = [0, 1, 2].map(k => G.journeyStop(a, b, c, k)), cv = caves.find(s => s.id === D.cityBiome[c]).x;
      const ds = xs.map(x => (c === a ? x : R.LEN - x)), dc = c === a ? cv : R.LEN - cv;
      if (!(ds.every((d, k) => d === J.OUT[k]) && ds[0] < ds[1] && ds[1] < ds[2] && ds[2] < dc && ds[0] > R.START + 1500)) { order = false; bad.push([a, b, c, xs, cv]); }
      for (const x of xs) if ([10000, 20000, 30000, 40000, 50000, 21340, 38660].some(m => Math.abs(m - x) < 600) || caves.some(s => Math.abs(s.x - x) < 1400)) { clear = false; bad.push([a, b, c, x]); } } }
  ok('cada parada é um lugar: a mesma distância da cidade nos dois sentidos, entre o portão e o covil dela', order, bad.slice(0, 3));
  ok('nenhuma parada em cima de marco, placa da terra ou boca de covil', clear, bad.slice(0, 3));
  ok('estrada que não passa pela cidade não tem parada dela', G.journeyStop('porto', 'gorkhal', 'kharzum', 0) === null);
  // os encontros deixam as paradas livres (as que faltam, todas)
  let near = 0, plans = 0;
  for (let s = 0; s < 60; s++) { const st = mk(8, 900 + s); G.journeyAccept(st, 'porto'); G.journeyAccept(st, 'gorkhal'); G.startRoad(st, 'gorkhal'); const ev = G.encEnsure(st), res = G.journeyReserved(st, 'porto', 'gorkhal'); plans++;
    for (const e of ev) { if (res.some(x => Math.abs(x - e.x) < 1400)) near++; for (const k of e.k || []) if (res.some(x => Math.abs(x - k) < 1000)) near++; } }
  ok(`${plans} planos de viagem com duas jornadas: nenhum encontro (nem o que ele espalha) em cima de uma parada`, near === 0, near);
  // aceitar, a pista, o vigia, a emboscada, o mandante
  const st = mk(); G.startRoad(st, 'gorkhal');
  ok('aceitar uma vez só', G.journeyAccept(st, 'porto') === true && G.journeyAccept(st, 'porto') === false && G.journeyOf(st, 'porto').ch === 0);
  ok('só a parada da vez existe na estrada', JSON.stringify(G.journeyStops(st, 'porto', 'gorkhal')) === JSON.stringify([{ city: 'porto', ch: 0, x: J.OUT[0] }]));
  const f1 = G.journeyFoe(st, 'porto', 1), f2 = G.journeyFoe(st, 'porto', 2);
  ok('vencer fora de ordem não paga', G.journeyWin(st, f1) === null && G.journeyWin(st, f2) === null && G.journeyOf(st, 'porto').ch === 0);
  let need = G.xpBase(st.hero.level), g0 = st.hero.gold; const p0 = G.journeyClue(st, 'porto');
  ok('a pista paga 30% de um nível e ouro, uma vez', p0 && Math.abs(p0.xp / need - J.XP[0]) < 0.01 && st.hero.gold === g0 + p0.gold && p0.gold > 0 && G.journeyClue(st, 'porto') === null, p0 && [p0.xp, need, p0.gold]);
  ok('depois da pista, a parada da vez é o vigia', G.journeyStops(st, 'porto', 'gorkhal')[0].ch === 1 && /Vença/.test(p0.next));
  ok('o vigia luta de desafio; quem embosca vem com investida', !f1.charged && f2.charged === true && f1.journey.ch === 1 && f2.journey.ch === 2 && f1.id !== f2.id);
  ok('quem embosca: o mesmo rival a cada tentativa (mesma semente)', G.journeyFoe(st, 'porto', 2).name === f2.name);
  // o texto de depois da luta acompanha o sexo de quem lutou (a vigia, o vigia)
  let gend = true; for (let s = 0; s < 40; s++) { const q = mk(8, 300 + s); G.startRoad(q, 'gorkhal'); const d = G.journeyFoe(q, 'porto', 1); if ((d.look.sex === 'f') !== /a vigia/.test(d.defeat)) gend = false; }
  ok('texto do vigia no gênero de quem lutou', gend);
  need = G.xpBase(st.hero.level); const p1 = G.journeyWin(st, f1);
  ok('vencer o vigia paga 35% de um nível, uma vez', p1 && Math.abs(p1.xp / need - J.XP[1]) < 0.01 && G.journeyWin(st, f1) === null, p1 && p1.xp);
  const cs = G.caveState(st, 'costa'); cs.room = 3; cs.chest = true;
  need = G.xpBase(st.hero.level); const p2 = G.journeyWin(st, f2);
  ok('vencer a emboscada paga 40% e reabre a sala do chefe (o baú aberto continua aberto)', p2 && Math.abs(p2.xp / need - J.XP[2]) < 0.01 && G.caveState(st, 'costa').room === 2 && G.caveState(st, 'costa').chest === true);
  ok('sem paradas na estrada no capítulo do covil', G.journeyStops(st, 'porto', 'gorkhal').length === 0 && G.journeyReserved(st, 'porto', 'gorkhal').length === 0);
  const boss = G.caveFoe(st, 'costa', 2), V = D.journeys.porto.villain;
  ok('no covil da terra, o chefe é o mandante (nome, sexo, povo, mais duro)', boss.name === V.name && boss.look.sex === V.sex && boss.origin === V.origin && boss.journey && boss.journey.ch === 3 && boss.champion && boss.hpMul > 1.2, [boss.name, boss.origin, boss.hpMul]);
  ok('as duas primeiras salas continuam com a gente de sempre', !G.caveFoe(st, 'costa', 0).journey && !G.caveFoe(st, 'costa', 1).journey);
  ok('o covil de outra terra não muda', !G.caveFoe(st, 'ermo', 2).journey);
  const wk = st.world.day; st.world.day += 7; const bossNext = G.caveFoe(st, 'costa', 2); st.world.day = wk;
  ok('o mandante é a mesma pessoa na semana seguinte (o chefe comum muda)', bossNext.name === boss.name && JSON.stringify(bossNext.look) === JSON.stringify(boss.look) && bossNext.weapon === boss.weapon);
  need = G.xpBase(st.hero.level); const bag0 = st.hero.bag.length, rn0 = st.hero.renown || 0; const p3 = G.journeyWin(st, boss);
  ok('vencer o mandante paga 50% de um nível, a relíquia e renome; a jornada termina', p3 && p3.done && Math.abs(p3.xp / need - J.XP[3]) < 0.01 && p3.items[0] === 'c_garrafa' && st.hero.bag.length === bag0 + 1 && p3.renown === 3 && G.journeyOf(st, 'porto').ch === J.CH, p3 && [p3.xp, need, p3.items]);
  ok('terminada: não paga de novo, e o chefe do covil volta a ser o de sempre', G.journeyWin(st, boss) === null && !G.caveFoe(st, 'costa', 2).journey && st.hero.bag.filter(id => id === 'c_garrafa').length === 1);
  ok('a relíquia não se vende', G.sell(st.hero, 'c_garrafa') === 0 && st.hero.bag.includes('c_garrafa'));
  // a cadeia inteira: soma das frações = 1,55 de um nível (mais o que as lutas pagam), contada em níveis de verdade no nível 8
  ok('a jornada inteira paga 1,55 de um nível em bônus (30+35+40+50%)', Math.abs(J.XP.reduce((a, b) => a + b, 0) - 1.55) < 1e-9);
  // a relíquia não aparece em loja nenhuma, em nenhum dia e em nenhuma cidade (nem com todas as ligas abertas)
  let inShop = 0; const sh = mk(25); sh.ladder.defeated = Object.keys(D.rivals || {});
  for (const c of D.cityOrder) for (let d = 1; d <= 30; d++) { sh.world.city = c; sh.world.day = d; for (const shop of ['smith', 'armorer', 'arcane']) inShop += G.shopStock(sh, shop).filter(s => D.item(s.id || s) && D.item(s.id || s).relic).length; }
  ok('relíquia nunca aparece à venda', inShop === 0, inShop);
  // pagamento pela luta de verdade (applyFightResult): o capítulo fecha junto com a luta
  const s2 = mk(); G.startRoad(s2, 'gorkhal'); G.journeyAccept(s2, 'porto'); G.journeyClue(s2, 'porto'); const fv = G.journeyFoe(s2, 'porto', 1);
  const B2 = C.create({ hero: G.fighterFromHero(s2.hero), foe: G.fighterFromFoe(fv), seed: 3, foeDef: fv }); const rw2 = G.applyFightResult(s2, B2, fv, 'win');
  ok('a luta vencida paga o capítulo (rewards.journey) e conta os níveis', rw2.journey && rw2.journey.ch === 1 && G.journeyOf(s2, 'porto').ch === 2 && Array.isArray(rw2.levels));
  const s3 = mk(); G.startRoad(s3, 'gorkhal'); G.journeyAccept(s3, 'porto'); G.journeyClue(s3, 'porto'); const B3 = C.create({ hero: G.fighterFromHero(s3.hero), foe: G.fighterFromFoe(fv), seed: 3, foeDef: fv });
  const rl = G.applyFightResult(s3, B3, fv, 'lose'); ok('perder não fecha o capítulo (o vigia continua lá)', !rl.journey && G.journeyOf(s3, 'porto').ch === 1);
  // a emboscada é luta obrigatória: chega colada e golpeia primeiro
  const hf = G.fighterFromHero(st.hero), ff = G.fighterFromFoe(f2); hf.d.at.agi = 999; const B4 = C.create({ hero: hf, foe: ff, seed: 5, foeDef: f2 }); C.begin(B4); C.advance(B4);
  ok('a emboscada golpeia primeiro, mesmo contra agilidade 999', /^e:strike/.test(B4.log[0] || ''), B4.log.slice(0, 2));
  // perdeu a emboscada: nesta viagem ele espera de pé (sem investida); na viagem seguinte volta a emboscar
  { const s6 = mk(); G.startRoad(s6, 'gorkhal'); G.journeyAccept(s6, 'porto'); s6.world.journeys.porto.ch = 2; const fa = G.journeyFoe(s6, 'porto', 2);
    const B6 = C.create({ hero: G.fighterFromHero(s6.hero), foe: G.fighterFromFoe(fa), seed: 3, foeDef: fa }); G.applyFightResult(s6, B6, fa, 'lose'); const fb = G.journeyFoe(s6, 'porto', 2);
    ok('perdeu a emboscada: nesta viagem ele luta de frente (sem investida), mesmo rival', G.journeyOf(s6, 'porto').ch === 2 && G.journeyAmbushSpent(s6, 'porto') && !fb.charged && fb.name === fa.name && /de frente/.test(fb.intro));
    ok('a emboscada perdida resiste a salvar e carregar no meio da viagem', JSON.stringify(G.sanitizeRoad(JSON.parse(JSON.stringify(s6.world.road))).jl) === '{"porto":1}' && G.sanitizeRoad(Object.assign({}, s6.world.road, { jl: { xyz: 1 } })).jl === undefined);
    s6.world.road = null; s6.world.city = 'gorkhal'; G.startRoad(s6, 'porto'); ok('na viagem seguinte, a emboscada volta', !G.journeyAmbushSpent(s6, 'porto') && G.journeyFoe(s6, 'porto', 2).charged === true); }
  // objetivos do rastreador: só o que vale na viagem em andamento
  const s5 = mk(); G.journeyAccept(s5, 'porto'); G.journeyAccept(s5, 'kharzum'); G.startRoad(s5, 'gorkhal'); const gl = G.journeyGoals(s5);
  ok('rastreador: a jornada desta estrada marcada "aqui", a de outra cidade não', gl.find(q => q.city === 'porto').here === true && gl.find(q => q.city === 'kharzum').here === false, gl.map(q => q.city + ':' + q.here));
  ok('save: jornadas limpas (cidade que não existe sai, capítulo no limite)', JSON.stringify(G.sanitizeJourneys({ porto: { ch: 9, day: 3 }, atlantida: { ch: 1 }, gorkhal: { ch: '2' } })) === JSON.stringify({ porto: { ch: 4, day: 3 }, gorkhal: { ch: 2, day: 1 } }) && G.sanitizeJourneys(null) === undefined);
  const sv = mk(); G.journeyAccept(sv, 'sylvaneth'); sv.world.journeys.sylvaneth.ch = 2; const L2 = G.sanitize(JSON.parse(JSON.stringify(sv)));
  ok('save ida e volta guarda o capítulo', L2.world.journeys && L2.world.journeys.sylvaneth.ch === 2, L2.world.journeys);
  // relíquias na luta: cada regra dispara do jeito que diz (luta de verdade, eventos contados)
  const rf = (charm, tweak, seed = 11) => { const h = mk(12); G.startRoad(h, 'gorkhal'); h.hero.equipment.charm = charm; const fd = G.journeyFoe(h, 'porto', 1); const a = G.fighterFromHero(h.hero), b = G.fighterFromFoe(fd); if (tweak) tweak(a, b);
    const B = C.create({ hero: a, foe: b, seed, foeDef: fd }), ev = []; ev.push(...(C.begin(B) || [])); if (!B.over && !B.waiting) ev.push(...C.advance(B)); return { B, ev }; };
  const play = (r, action) => { if (r.B.over || !r.B.waiting) return; r.ev.push(...C.step(r.B, typeof action === 'function' ? action(r.B) : action)); };
  const ench = (r, id) => r.ev.filter(e => e.t === 'ench' && e.id === id);
  { const r = rf('c_garrafa', a => { a.bag = { pot_hp_s: 2 }; a.hp = Math.round(a.d.hpMax * 0.5); }), B = r.B, n0 = B.log.length; play(r, { type: 'item', id: 'pot_hp_s' });
    ok('Garrafa: a primeira poção não gasta o turno (o rival não age entre a poção e a próxima ação)', B.waiting && B.p.flags.quickSip === true && B.log.length === n0 + 1 && ench(r, 'gole').length === 1, B.log.slice(n0));
    const n1 = B.log.length; play(r, { type: 'item', id: 'pot_hp_s' });
    ok('Garrafa: a segunda poção gasta o turno como sempre', B.over || B.log.slice(n1 + 1).some(x => /^e:/.test(x)) && ench(r, 'gole').length === 1, B.log.slice(n1)); }
  { let fired = 0, twice = 0; for (let s = 1; s <= 12; s++) { const r = rf('c_chifre', null, s); for (let i = 0; i < 10; i++) play(r, B => (C.strikeLegal(B, B.p).ok ? { type: 'strike' } : C.canAdvance(B, B.p) ? { type: 'advance' } : { type: 'hold' }));
      const n = ench(r, 'chifre').length; if (n >= 1) fired++; if (n > 1) twice++; }
    ok('Chifre: o golpe de oportunidade sai (12 lutas) e nunca duas vezes na mesma luta', fired >= 9 && twice === 0, [fired, twice]); }
  { const r = rf('c_semente', a => { a.hp = Math.round(a.d.hpMax * 0.4); }); for (let i = 0; i < 4; i++) play(r, { type: 'hold' }); const rz = ench(r, 'raiz');
    ok('Semente: ficar no lugar cria raiz e cura um pouco mais a cada turno', rz.length >= 2 && r.B.p.flags.root >= 2, [rz.length, r.B.p.flags.root]); }
  { let broke = 0, stray = 0; for (let s = 1; s <= 40; s++) { const r = rf('c_picareta', null, s);
      for (let i = 0; i < 14; i++) play(r, B => (C.strikeLegal(B, B.p).ok ? { type: 'strike' } : C.canAdvance(B, B.p) ? { type: 'advance' } : { type: 'hold' }));
      for (const e of ench(r, 'lasca')) { const k = r.ev.indexOf(e); if (r.ev.slice(k, k + 3).some(x => x.t === 'charge_broken')) broke++; else stray++; } }
    ok('Picareta: o golpe em quem carrega um golpe pesado desmonta a carga (charge_broken)', broke > 0 && stray === 0, [broke, stray]); }
});

// ---------- mapa do mundo (src/game/worldmap.js) ----------
section('mapa', () => {
  const M = G.MAP, R = G.ROAD;
  const mk = (seed = 4242) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca' }); st.seed = seed; st.world.city = 'porto'; st.world.day = 3; return openCaves(st); };
  const walkAll = st => { for (let i = 0; i < 500 && st.world.road.x < R.LEN - R.EDGE - 1; i++) G.roadWalk(st, 150); };
  const bitsOf = st => Object.assign({}, st.world.map.s);
  // geometria: metade da estrada em cada raio, 30 trechos de 1 000 passos cada
  ok('um raio é meia estrada (30 trechos de 1 000)', M.N * M.SEG === R.LEN / 2 && M.HALF === R.LEN / 2, [M.N, M.SEG, R.LEN]);
  ok('ponto da estrada → raio: antes do meio é o da saída, depois é o da chegada contado do portão dela',
    JSON.stringify(G.mapSpot('porto', 'gorkhal', 12000)) === JSON.stringify({ city: 'porto', s: 12000 }) && JSON.stringify(G.mapSpot('porto', 'gorkhal', 48000)) === JSON.stringify({ city: 'gorkhal', s: 12000 }));
  // sair pelo portão já mostra o começo; andar tudo revela os dois raios inteiros
  { const st = mk(); G.startRoad(st, 'gorkhal'); const b0 = st.world.map.s.porto >>> 0;
    ok('sair pelo portão revela o começo da estrada (trechos 0 e 1)', b0 === 3 && !st.world.map.s.gorkhal, st.world.map.s);
    walkAll(st); const full = (1 << M.N) - 1;
    ok('andar a viagem inteira revela os dois raios inteiros (e nenhum outro)', st.world.map.s.porto === full && st.world.map.s.gorkhal === full && !st.world.map.s.kharzum && !st.world.map.s.sylvaneth, st.world.map.s);
    ok('cobertura: 2 de 4 raios = 50%', Math.abs(G.mapCoverage(st) - 0.5) < 1e-9, G.mapCoverage(st)); }
  // os mesmos lugares nos dois sentidos: ir até o meio de Porto → Gorkhal revela o mesmo que voltar de Gorkhal até o meio
  { const a = mk(), b = mk(); a.world.city = 'porto'; G.startRoad(a, 'kharzum'); for (let i = 0; i < 100; i++) G.roadWalk(a, 150);
    b.world.city = 'kharzum'; G.startRoad(b, 'porto'); b.world.road.x = R.LEN - a.world.road.x; for (let i = 0; i < 100; i++) G.roadWalk(b, 1);
    const pa = G.mapSpot('porto', 'kharzum', a.world.road.x), pb = G.mapSpot('kharzum', 'porto', b.world.road.x);
    ok('o mesmo lugar pelos dois sentidos: mesmo raio, mesma distância do portão', pa.city === pb.city && Math.abs(pa.s - pb.s) <= 100, [pa, pb]); }
  // caravana não revela nada (quem não andou não viu); a cidade visitada aparece
  { const st = mk(); st.world.city = 'kharzum'; st.world.visited.push('kharzum');
    const v = G.mapView(st, 'plaza');
    ok('caravana (trocar de cidade sem andar) não revela estrada', G.mapCoverage(st) === 0 && v.cities.find(c => c.id === 'kharzum').visited && v.hero.city === 'kharzum' && !v.hero.road, v.hero); }
  // covis: vistos só ao passar perto da boca (1 500 passos)
  { const st = mk(); G.startRoad(st, 'gorkhal'); const cx = G.caveSpots('porto', 'gorkhal')[0].x;
    while (st.world.road.x < cx - 1700) G.roadWalk(st, 150);
    const before = G.mapView(st, 'road').caves.find(c => c.id === 'costa').seen;
    while (st.world.road.x < cx - 1300) G.roadWalk(st, 150);
    const after = G.mapView(st, 'road').caves.find(c => c.id === 'costa').seen;
    ok('covil: escondido longe da boca, visto a menos de 1 500 passos', !before && after, [before, after]);
    const mid = G.mapView(st, 'road').caves.find(c => c.id === 'campos');
    ok('o covil da Terra do Meio é o do centro (sem cidade) e ainda não foi visto', mid && mid.city === null && !mid.seen); }
  { const st = mk(); G.caveState(st, 'serra');
    ok('covil em que já entrou conta como visto, mesmo sem trecho andado', G.mapView(st, 'plaza').caves.find(c => c.id === 'serra').seen); }
  // novidades: o que foi revelado desde a última abertura; abrir zera
  { const st = mk(); G.startRoad(st, 'gorkhal'); for (let i = 0; i < 40; i++) G.roadWalk(st, 150);
    const f1 = G.mapFresh(st); G.mapSeen(st); const f2 = G.mapFresh(st); for (let i = 0; i < 20; i++) G.roadWalk(st, 150); const f3 = G.mapFresh(st);
    ok('trechos novos aparecem como novidade uma vez; abrir o mapa zera; andar mais traz só os novos', f1.porto && f1.porto.length >= 6 && !Object.keys(f2).length && f3.porto && f3.porto.every(i => !f1.porto.includes(i)), [f1, f2, f3]); }
  // jornada no mapa: lugar fixo (OUT do portão), o capítulo do covil fica no covil
  { const st = mk(); G.journeyAccept(st, 'porto'); const j0 = G.mapView(st, 'plaza').journeys[0];
    ok('jornada no mapa: o capítulo da vez no raio da cidade, a OUT[ch] do portão', j0 && j0.city === 'porto' && j0.ch === 0 && j0.s === G.JOURNEY.OUT[0] && !j0.cave, j0);
    st.world.journeys.porto.ch = 3; const j3 = G.mapView(st, 'plaza').journeys[0];
    ok('no capítulo do covil a marca vai para o covil da cidade', j3 && j3.cave && j3.s === Math.round(R.LEN * G.CAVE.AT_CITY), j3);
    st.world.journeys.porto.ch = 4; ok('jornada terminada sai do mapa', !G.mapView(st, 'plaza').journeys.length); }
  // save: limpo, e o que é lixo some
  { const bad = { s: { porto: 7, nada: 3, gorkhal: 'x', sylvaneth: 2 ** 31 + 5, kharzum: -1 }, v: [], c: ['costa', 'costa', 'nada', 5] };
    const cl = G.sanitizeMap(bad);
    ok('save do mapa: só cidades que existem, máscara de 30 trechos, covis válidos sem repetição', cl.s.porto === 7 && !('nada' in cl.s) && !('gorkhal' in cl.s) && cl.s.sylvaneth === 5 && cl.s.kharzum === (1 << 30) - 1 && JSON.stringify(cl.c) === '["costa"]' && JSON.stringify(cl.v) === '{}', cl);
    ok('save do mapa: lixo vira nada', G.sanitizeMap(null) === undefined && G.sanitizeMap('x') === undefined);
    const st = mk(); G.startRoad(st, 'gorkhal'); walkAll(st); const before = JSON.stringify(st.world.map);
    const back = G.sanitize(JSON.parse(JSON.stringify(st)));
    ok('o mapa atravessa o save inteiro sem mudar', JSON.stringify(back.world.map) === before, [before, back.world.map]);
    const old = mk(); delete old.world.map; const ob = G.sanitize(JSON.parse(JSON.stringify(old)));
    ok('save de antes do mapa carrega e mostra o mapa vazio', !ob.world.map && G.mapCoverage(ob) === 0 && G.mapView(ob, 'plaza').cities.length === 4); }
  // entrada: tecla e botão de controle próprios, que não colidem
  { const src = fs.readFileSync(path.join(__dirname, '..', 'src/core/input.js'), 'utf8');
    const acts = eval(src.match(/const ACTIONS = (\[[^\]]*\])/)[1]), pad = eval('(' + src.match(/const PAD_MAP = (\{[^}]*\})/)[1] + ')'), keys = eval('(' + src.match(/const DEFAULT_BINDINGS = (\{[\s\S]*?\n  \})/)[1] + ')');
    const used = Object.entries(keys).filter(([a]) => a !== 'map').flatMap(([, ks]) => ks);
    ok('ação Mapa: tecla M (livre), botão LT no controle (LB e RB são Correr)', acts.includes('map') && keys.map[0] === 'KeyM' && !used.includes('KeyM') && pad[6] === 'map' && !pad[4] && Object.values(pad).filter(a => a === 'map').length === 1);
    ok('com painel aberto a tecla do mapa ainda chega (para fechar o mapa)', /a !== 'cancel' && a !== 'map'/.test(src)); }
});

section('criaturas', () => {
  // as criaturas da noite na estrada (src/game/prowl.js): quem mora onde, o medidor de cada uma, o ritmo e a luta
  const R = G.ROAD, PR = G.PROWL;
  const mk = (time = 22) => { const st = G.newHero({ name: 'Teste', origin: 'humano', styleId: 'danca' }); st.seed = 777; st.world.city = 'porto'; st.world.day = 2; st.world.time = time; G.startRoad(st, 'gorkhal'); st.world.road.ev = []; return st; };
  ok('cada terra tem a sua criatura (campos e ermo: carniçal; costa: afogado; bosque e serra: vulto)',
    G.prowlKind('campos') === 'carnical' && G.prowlKind('ermo') === 'carnical' && G.prowlKind('costa') === 'afogado' && G.prowlKind('bosque') === 'vulto' && G.prowlKind('serra') === 'vulto' && G.prowlKind('nada') === null);
  // carniçal: ouve, não vê — andando perto enche devagar (passa em ~4 s), correndo enche em menos de meio segundo; fora do raio esfria
  const walkSus = G.prowlSus('carnical', { d: 200, moving: true }), runSus = G.prowlSus('carnical', { d: 200, moving: true, running: true });
  ok('carniçal: andando enche devagar, correndo enche logo, longe esfria', walkSus > 0 && 1 / walkSus > 3 && 1 / runSus < 0.5 && G.prowlSus('carnical', { d: 900, running: true }) === -PR.COOL, [walkSus, runSus]);
  ok('carniçal desconfiado (já acordou uma vez) ouve melhor', G.prowlSus('carnical', { d: 200, moving: true, mode: 'wary' }) > walkSus);
  // vulto: enxerga para a frente; pelas costas o raio é curto (110) e enche mais devagar
  ok('vulto: de frente enxerga de longe; pelas costas só de pertinho e devagar',
    G.prowlSus('vulto', { d: 300, moving: true }) > 0 && G.prowlSus('vulto', { d: 300, moving: true, behind: true }) < 0 && G.prowlSus('vulto', { d: 80, moving: true, behind: true }) < G.prowlSus('vulto', { d: 80, moving: true }));
  ok('afogado não tem medidor (sobe quando alguém pisa perto)', G.prowlSus('afogado', { d: 10, running: true }) === 0 && D.prowlers.afogado.rise > 0);
  // perseguição: carniçal mais lento que o herói correndo (370) e o vulto mais rápido, mas desiste antes
  ok('carniçal persegue mais devagar que o herói correndo; vulto mais rápido e desiste mais cedo', D.prowlers.carnical.chase < 370 && D.prowlers.vulto.chase > 370 && D.prowlers.vulto.giveUp < D.prowlers.carnical.giveUp);
  // ritmo: só de noite, nunca nas pontas, uma a cada GAP, no máximo MAX por viagem
  { const day = mk(12), st = mk(22), mid = R.LEN / 2;
    ok('de dia não aparece; de noite sim (no meio da estrada)', !G.prowlDue(day, mid) && G.prowlDue(st, mid));
    ok('nunca perto dos portões', !G.prowlDue(st, R.START + 100) && !G.prowlDue(st, R.LEN - R.GATE - 100));
    G.prowlMark(st, mid); ok('depois de uma, a próxima só depois de GAP andado', !G.prowlDue(st, mid + PR.GAP - 10) && G.prowlDue(st, mid + PR.GAP + 10));
    for (let i = 1; i < PR.MAX; i++) G.prowlMark(st, mid + i * PR.GAP * 2);
    ok('no máximo MAX por viagem', st.world.road.prowl.n === PR.MAX && !G.prowlDue(st, R.LEN * 0.2));
    const sp = G.prowlSpot(mk(22), mid, 1, 900), busy = G.encList(st, 'road').map(e => e.x).concat(G.caveSpots(st.world.road.from, st.world.road.to).map(s => s.x));
    ok('o lugar dela fica longe de encontros e de bocas de covil', sp === null || busy.every(b => Math.abs(b - sp) >= PR.CLEAR), [sp]);
    ok('a criatura que aparece fica no save da viagem', !!G.sanitizeRoad(JSON.parse(JSON.stringify(st.world.road))));
  }
  // a mesma viagem e o mesmo número → a mesma criatura; e na luta ela golpeia primeiro quando vem correndo
  { const a = G.prowlFoe(mk(22), 'carnical', 1, 'campos'), b = G.prowlFoe(mk(22), 'carnical', 1, 'campos'), c = G.prowlFoe(mk(22), 'carnical', 2, 'campos');
    ok('mesma viagem e mesmo número: a mesma criatura', JSON.stringify(a) === JSON.stringify(b) && a.id !== c.id);
    ok('criatura com olhos próprios e fundo certo', a.look.eyes === 'ghoul' && G.prowlFoe(mk(22), 'afogado', 1, 'costa').look.eyes === 'drown' && G.prowlFoe(mk(22), 'vulto', 1, 'bosque').place === 'forest');
  }
  ok('regras de luta do carniçal e do afogado existem', !!G.ITEM_RULES.cr_carnical && !!G.ITEM_RULES.cr_afogado && typeof G.ITEM_RULES.cr_carnical.onHit === 'function');
});

section('temas', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), css = read('css/themes.css'), ui = read('src/core/ui.js'), panels = read('src/ui/panels.js');
  const block = s => (/\{([^}]*)\}/.exec(s) || [])[1] || '';
  const ofUi = name => [...block(ui.slice(ui.indexOf(name + ':'))).matchAll(/'([a-z]+)'(?=\s*[,}\s])/g)].map(m => m[1]);
  const wanted = new Set([...[...block(ui.slice(ui.indexOf('THEME_OF:'))).matchAll(/:\s*'([a-z]+)'/g)].map(m => m[1]), ...(() => { const i = panels.indexOf('const SHOPS ='); return [...panels.slice(i, panels.indexOf('\n  };', i)).matchAll(/^\s{4}([a-z]+):\s*\{/gm)].map(m => m[1]); })()]);
  // tokens de cada tema: regras cujo seletor é só o tema (sozinho ou numa lista), sem descendente
  const tok = {};
  for (const m of css.matchAll(/^((?:\[data-theme='[a-z]+'\](?:,\s*)?)+)\s*\{([\s\S]*?)\n?\}/gm)) for (const t of m[1].matchAll(/'([a-z]+)'/g)) {
    tok[t[1]] = tok[t[1]] || {}; for (const v of m[2].matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) tok[t[1]][v[1]] = v[2].trim(); }
  const need = ['pn-bg', 'pn-edge', 'pn-radius', 'pn-acc', 'pn-acc2', 'pn-title', 'pn-rule', 'pn-card', 'pn-card-edge', 'pn-card-hi', 'pn-chip-edge'];
  const miss = [...wanted].map(t => [t, need.filter(k => !(tok[t] || {})[k])]).filter(x => x[1].length);
  ok(`todo tema pedido existe com todas as cores (${wanted.size} temas)`, wanted.size >= 15 && !miss.length, miss);
  const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; const [r, g, b] = c.map(f); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const low = [];
  for (const t of wanted) {
    const T = tok[t] || {}, bg = T['pn-bg'] || '', base = /linear-gradient\(180deg,\s*(#[0-9a-f]{6}),\s*(#[0-9a-f]{6})[^,]*,\s*(#[0-9a-f]{6})/i.exec(bg.split('var(--noise)').pop());
    if (!base) { low.push(t + ': sem chão'); continue; }
    let ground = base.slice(1, 4).map(hex).sort((a, b) => lum(b) - lum(a))[0];
    const glow = /radial-gradient\(([^()]*?)rgba\((\d+),(\d+),(\d+),\.?(\d+)\)/.exec(bg.replace(/\s/g, ''));   // brilho grande (as estrelas de 1px não contam)
    if (glow && !/^\d(\.\d)?px\d/.test(glow[1])) { const al = parseFloat('.' + glow[5]); ground = ground.map((c, i) => Math.round(c + (+glow[i + 2] - c) * al)); }
    for (const [k, c] of [['título', T['pn-title']], ['destaque', T['pn-acc']], ['sobretítulo', T['pn-acc2']], ['texto', '#f1e8d6'], ['texto apagado', '#b9ab91']]) {
      const r = ratio(hex(c), ground); if (r < 4.5) low.push(`${t} ${k} ${r.toFixed(1)}`); }
  }
  ok('texto lê bem em todo tema (4,5:1 ou mais, com o brilho do topo)', !low.length, low);
  const sandbox = {}; new Function('window', read('src/data/audio-manifest.js').replace('(function (g)', '(function (g)'))(sandbox);
  const man = (sandbox.AoB || {}).AudioManifest || {}, sfx = [...block(ui.slice(ui.indexOf('THEME_SFX:'))).matchAll(/([a-z]+):\s*\['([a-z_]+)'/g)].map(m => [m[1], m[2]]);
  ok('som de abrir de cada tema existe', sfx.length >= 12 && sfx.every(([, id]) => man[id]), sfx.filter(([, id]) => !man[id]));
  ok('todo tema com som tem as cores', sfx.every(([t]) => tok[t]), sfx.filter(([t]) => !tok[t]).map(x => x[0]));
  ok('painel sem tema continua igual (regras de base leem --pn-* com o valor antigo de reserva)', /var\(--pn-bg, var\(--noise\), linear-gradient\(180deg, #2b2119/.test(read('css/style.css')) && /var\(--pn-card, rgba\(20,16,13,\.6\)\)/.test(read('css/style.css')));
  ok('o CSS dos temas está no index.html', /css\/themes\.css\?v=/.test(read('index.html')));
});

section('cabelos e barbas', () => {
  // usuário: "Faça mais 50 modelos de cabelo e barba" — 30 penteados novos (6..35) e 20 barbas novas (3..22)
  const H = D.hairStyles, B = D.beards, ORG = D.originOrder;
  ok('catálogo: 36 penteados e 23 barbas', H.length === 36 && B.length === 23, [H.length, B.length]);
  ok('os 6 penteados e as 3 barbas antigos no mesmo lugar (saves de antes)', ['Curto', 'Crista', 'Longo', 'Rabo', 'Careca', 'Chamas'].every((n, i) => H[i].name === n) && ['Sem barba', 'Cavanhaque', 'Barba cheia'].every((n, i) => B[i].name === n));
  ok('nomes sem repetição', new Set(H.map(x => x.name)).size === H.length && new Set(B.map(x => x.name)).size === B.length);
  ok('reserva (base) de cada um aponta para um antigo', H.every(x => x.base >= 0 && x.base <= 5) && B.every(x => x.base >= 0 && x.base <= 2));
  ok('sexo e povos do catálogo existem', H.concat(B).every(x => (!x.sx || x.sx === 'm' || x.sx === 'f') && (!x.org || x.org.every(o => ORG.includes(o)))));
  // os desenhos: cada número tem o seu (src/render/hair.js), e quem cai pelas costas tem a parte de trás
  const art = fs.readFileSync(path.join(__dirname, '..', 'src/render/hair.js'), 'utf8'), blocks = {};
  art.split(/\n  (?=HAIR\[\d+\] = )/).forEach(b => { const m = /^HAIR\[(\d+)\] = /.exec(b); if (m) blocks[m[1]] = b; });
  const noArt = []; for (let i = 6; i < H.length; i++) if (!blocks[i]) noArt.push('h' + i); for (let i = 3; i < B.length; i++) if (!new RegExp(`BEARD\\[${i}\\] = `).test(art)) noArt.push('b' + i);
  ok('todo penteado e toda barba novos têm desenho', !noArt.length, noArt);
  const backBad = []; for (let i = 6; i < H.length; i++) if (blocks[i] && !!H[i].back !== /\bback\(c, ctx/.test(blocks[i])) backBad.push(H[i].name);
  ok('cai pelas costas (back) ⇔ o desenho tem a parte de trás', !backBad.length, backBad);
  // sorteio pesado: determinístico, dentro da faixa, todos alcançáveis, mulher sem barba, anão sempre de barba grande
  ok('pickHair/pickBeard: mesmo número, mesmo resultado', G.pickHair(0.37, 'm', 'orc') === G.pickHair(0.37, 'm', 'orc') && G.pickBeard(0.61, 'm', 'anao') === G.pickBeard(0.61, 'm', 'anao'));
  ok('pickHair/pickBeard: bordas e lixo ficam na faixa', [0, 1, -3, 7, NaN, undefined].every(u => { const h = G.pickHair(u, 'm', 'humano'), b = G.pickBeard(u, 'm', 'humano'); return h >= 0 && h < H.length && b >= 0 && b < B.length; }));
  const seenH = new Set(), seenB = new Set(); let femB = 0, dwSmall = 0, none = 0;
  for (let k = 0; k < 4000; k++) {
    const u = (k + 0.5) / 4000; seenH.add(G.pickHair(u, k % 2 ? 'f' : 'm', ORG[k % 4])); const b = G.pickBeard(u, 'm', ORG[k % 4]); seenB.add(b);
    if (G.pickBeard(u, 'f', ORG[k % 4])) femB++; if (!B[G.pickBeard(u, 'm', 'anao')].big) dwSmall++; if (ORG[k % 4] === 'humano' && b === 0) none++;
  }
  ok('todo penteado e toda barba saem no sorteio', seenH.size === H.length && seenB.size === B.length, [seenH.size, seenB.size]);
  ok('mulher nunca sai de barba; anão sempre de barba grande', femB === 0 && dwSmall === 0, [femB, dwSmall]);
  // "sem barba" continua o mais comum entre os humanos (peso 7 contra 1 de cada barba): entre 15% e 40% dos homens
  ok(`humanos sem barba: ${Math.round(none / 10)}% (faixa 15–40%)`, none > 1000 * 0.15 && none < 1000 * 0.4);
  // npcHair faz os MESMOS sorteios do código antigo (r.int(0,5) e r.int(0,2) só para homem não-anão): o resto da semente não muda
  const same = (sex, org, skip, oldDraws) => { const a = AoB.makeRng(77), b = AoB.makeRng(77); G.npcHair(a, sex, org, skip); oldDraws(b); return a.float() === b.float(); };
  ok('npcHair: mesmo número de sorteios do código antigo', same('m', 'humano', false, b => { b.int(0, 5); b.int(0, 2); }) && same('f', 'elfo', false, b => b.int(0, 5)) && same('m', 'anao', true, b => b.int(0, 5)) && same('m', 'anao', false, b => { b.int(0, 5); b.int(0, 2); }));
  // os NPCs do mundo usam o catálogo inteiro (40 dias de duelos: mais de 15 penteados diferentes, nenhuma mulher de barba)
  const hsSeen = new Set(); let femBeard = 0;
  for (let d = 0; d < 40; d++) { const hs = bots.heroAt('danca', 6, 7000 + d); hs.world.day = d + 1; for (const f of G.quickDuels(hs)) { hsSeen.add(f.look.hairStyle); if (f.look.sex === 'f' && f.look.beard) femBeard++; } }
  ok(`duelos usam o catálogo novo (${hsSeen.size} penteados em 40 dias)`, hsSeen.size > 15 && [...hsSeen].some(i => i >= 6) && femBeard === 0);
  // save: os números novos voltam iguais; número fora do catálogo é preso na faixa
  const st = G.newHero({ name: 'Barbudo', origin: 'humano', styleId: 'danca' }); st.hero.look.hairStyle = 35; st.hero.look.beard = 22;
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save guarda penteado 35 e barba 22', sv.hero.look.hairStyle === 35 && sv.hero.look.beard === 22);
  st.hero.look.hairStyle = 99; st.hero.look.beard = -4; const s2 = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save editado: fora do catálogo fica no limite', s2.hero.look.hairStyle === 35 && s2.hero.look.beard === 0, s2.hero.look);
  // barbeiro da taverna: cobra só se mudou, não cobra sem ouro, mulher não tem barba, cor fora da paleta é ignorada
  const bb = G.newHero({ name: 'Cliente', origin: 'anao', styleId: 'danca' }), h = bb.hero; h.gold = 100; h.level = 1;
  ok('barbeiro: 12 de ouro no nível 1, teto 60', G.barberPrice(h) === 12 && G.barberPrice(Object.assign({}, h, { level: 40 })) === 60);
  const lk0 = Object.assign({}, h.look), r0 = G.barber(bb, { hairStyle: lk0.hairStyle, beard: lk0.beard, hair: lk0.hair });
  ok('barbeiro: nada mudou, nada cobrado', !r0.ok && r0.why === 'same' && h.gold === 100);
  const r1 = G.barber(bb, { hairStyle: 22, beard: 14, hair: '#zzzzzz' });
  ok('barbeiro: trança de guerra + barba trançada por 12', r1.ok && h.gold === 88 && h.look.hairStyle === 22 && h.look.beard === 14 && h.look.hair === lk0.hair, [h.gold, h.look]);
  h.gold = 5; const r2 = G.barber(bb, { hairStyle: 3, beard: 14, hair: h.look.hair });
  ok('barbeiro: sem ouro não corta', !r2.ok && r2.why === 'gold' && h.look.hairStyle === 22 && h.gold === 5);
  const fb = G.newHero({ name: 'Cliente', origin: 'humano', styleId: 'danca', look: { sex: 'f' } }); fb.hero.gold = 50;
  const r3 = G.barber(fb, { hairStyle: 28, beard: 16, hair: D.looks.hair[2] });
  ok('barbeira: mulher troca o cabelo e a cor, barba fica 0', r3.ok && fb.hero.look.hairStyle === 28 && fb.hero.look.beard === 0 && fb.hero.look.hair === D.looks.hair[2]);
});

section('armas desenhadas', () => {
  // usuário: "Melhore o design das armas" — 40 desenhos próprios (src/render/weapons.js). O Node não tem canvas: carrega o arquivo
  // com um contexto de mentira que anota cada chamada, e confere o que dá para conferir sem olhos.
  class P2 { constructor() { this.p = []; } _(x, y) { this.p.push([x, y]); } moveTo(x, y) { this._(x, y); } lineTo(x, y) { this._(x, y); }
    quadraticCurveTo(a, b, x, y) { this._(x, y); } bezierCurveTo(a, b, c, d, x, y) { this._(x, y); } arc(x, y, r) { this._(x - r, y - r); this._(x + r, y + r); }
    ellipse(x, y, rx, ry) { this._(x - rx, y - ry); this._(x + rx, y + ry); } rect(x, y, w, h) { this._(x, y); this._(x + w, y + h); } roundRect(x, y, w, h) { this.rect(x, y, w, h); } closePath() {} }
  const had = typeof globalThis.Path2D !== 'undefined', oldP = globalThis.Path2D, oldR = AoB.Render; globalThis.Path2D = P2;
  AoB.Render = { shade: (c, k) => c + (k > 0 ? '+' : '-') + Math.abs(k), INK: '#14100d' };
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'src/render/weapons.js'), 'utf8'));
  const RW = AoB.Render.Weapons; AoB.Render = oldR;      // o Path2D de mentira fica até o fim da seção: os desenhos criam caminhos ao pintar
  const fake = () => { const log = [], fills = [], bad = []; const c = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => { bad.push(k); return {}; }
      : (...a) => { log.push(k + ':' + a.map(v => typeof v === 'number' ? Math.round(v * 10) : v instanceof P2 ? 'P' + v.p.length : typeof v === 'string' ? v : '').join(',')); if (k === 'fill' && a[0] instanceof P2) fills.push(a[0]); },
    set: (o, k, v) => { if ((k === 'shadowBlur' && v > 0) || (k === 'filter' && v !== 'none')) bad.push(k); log.push(k + '=' + v); o[k] = v; return true; } });
    return { c, log, fills, bad }; };
  const W = Object.values(D.items).filter(i => i.slot === 'weapon');
  ok('48 armas no catálogo (9 tipos × 5 níveis + 3 peças únicas da mão secundária)', W.length === 48, W.length);
  const sigs = new Map(), noArt = [], grad = [], tips = {};
  for (const it of W) {
    const f = fake();
    if (it.cls === 'fist') RW.fist(f.c, it.tier, { x: 0, y: 0, kx: -17, ky: 0 }, false);
    else { const art = it.art || it.cls; if (!RW.has(art, it.tier)) noArt.push(it.id); tips[it.id] = RW.draw(f.c, art, it.tier, { t: 1.3 }, { glow: 0, draw: 0, wa: 0 }); }   // art: desenho próprio da peça única
    if (f.fills.length < 3) noArt.push(it.id + '(' + f.fills.length + ' peças)');
    if (f.bad.length) grad.push(it.id + ':' + f.bad.join('/'));
    const shape = f.fills.map(q => q.p.map(v => v.map(n => Math.round(n * 2)).join(',')).join(' ')).join('|');   // só a forma (pontos dos contornos), sem cor
    sigs.set(shape, (sigs.get(shape) || []).concat(it.id));
    if (it.cls === 'spear') {          // o bug antigo: a ponta de metal ficava na mão e a haste de pau saía para a frente
      const bb = f.fills.map(q => ({ x0: Math.min(...q.p.map(v => v[0])), x1: Math.max(...q.p.map(v => v[0])) })), far = bb.reduce((a, b) => b.x1 > a.x1 ? b : a);
      tips[it.id + ':ponta'] = far;
    }
  }
  ok('toda arma tem desenho próprio com 3+ peças pintadas', noArt.length === 0, noArt);
  ok('48 desenhos diferentes (nenhum repete outro com outra cor)', sigs.size === 48, [...sigs.values()].filter(v => v.length > 1));
  ok('traço do rascunho: nenhum degradê, sombra borrada ou filtro', grad.length === 0, grad);
  const sp = W.filter(i => i.cls === 'spear');
  ok('lança: a peça mais à frente começa depois de x=45 (a ponta de metal no fim da haste, não na mão)', sp.every(i => tips[i.id + ':ponta'].x0 > 45), sp.map(i => tips[i.id + ':ponta']));
  ok('lança: o ponto mais à frente bate com a ponta registrada (brilho e rastro no lugar)', sp.every(i => Math.abs(tips[i.id + ':ponta'].x1 - tips[i.id]) < 1.5), sp.map(i => [tips[i.id + ':ponta'].x1, tips[i.id]]));
  // a cópia de osso do Rei (pedido do jogador: "os raios devem ficar roxos"): no Trovão de Kharzum de osso, o raio gravado volta roxo
  // por cima do osso, e as faíscas e o brilho também; o original continua com raio amarelo e faíscas azuladas
  { const fo = fake(), fb = fake(); RW.draw(fo.c, 'hammer', 4, { t: 1.3 }, { glow: 0 }); RW.draw(fb.c, 'hammer', 4, { t: 1.3, equip: { bone: true, ench: null } }, { glow: 0 });
    const top = fake(); RW._W.hammer_4.boneTop(top.c);
    ok('Trovão de osso: faíscas roxo fundo com contorno preto e brilho roxo (o original segue azulado e amarelo)', fb.log.some(l => l === 'strokeStyle=#8a3cff') && fb.log.some(l => l === 'strokeStyle=#0b0412')
      && fb.log.some(l => /fillStyle=rgb\(110,30,230\)/.test(l)) && fo.log.some(l => /strokeStyle=rgba\(190,225,255/.test(l)) && !fo.log.some(l => /8a3cff|110,30,230/.test(l)));
    // "o roxo deve ser mais forte pro escuro … faça uns detalhes pretos": raio roxo fundo, placa, faces e anéis pretos por cima do osso
    ok('Trovão de osso: raio roxo fundo sobre placa preta, faces e anéis pretos (boneTop)', top.log.some(l => l === 'fillStyle=#6e22d6') && top.log.filter(l => l === 'fillStyle=#17121c').length >= 1 && top.fills.length >= 8, top.fills.length);
    // a troca de tons: ouro vira osso claro, pedra vermelha vira a cor do encantamento preso, o contorno continua tinta
    const px = new Uint8ClampedArray([232, 194, 90, 255, 200, 56, 58, 255, 20, 16, 13, 255, 0, 0, 0, 0]); let put = null;
    RW._boneTone({ canvas: { width: 4, height: 1 }, getImageData: () => ({ data: px }), putImageData: im => { put = im; } }, 'sangue');
    const G = RW._boneGem('sangue'), Pr = RW._boneGem(null), at = i => [px[i], px[i + 1], px[i + 2]].join(',');
    ok('osso: ouro → osso claro, pedra vermelha → cor do encantamento (Sangue), tinta fica tinta, transparente não muda',
      !!put && at(0) === '239,230,204' && at(4) === G.dk.join(',') && at(8) === '20,16,13' && px[15] === 0 && Pr.rgb === '166,224,90', [at(0), at(4), at(8), G, Pr.rgb]); }
  { const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    ok('equipLook marca a cópia de osso (bone) e o desarme a tira (punho)', /bone: !!\(w && w\.bone\)/.test(rd('src/render/gladiator.js')) && /wTier: 0, ench: null, bone: false/.test(rd('src/scenes/combat.js'))); }
  if (had) globalThis.Path2D = oldP; else delete globalThis.Path2D;
  ok('ponta: lança > cajado > espada > adaga (alcance que se vê)', Math.min(...sp.map(i => tips[i.id])) > Math.max(...[0, 1, 2, 3, 4].map(t => tips['w_staff_' + t])) && Math.min(...[0, 1, 2, 3, 4].map(t => tips['w_sword_' + t])) > Math.max(...[0, 1, 2, 3, 4].map(t => tips['w_dagger_' + t])));
  ok('espadas crescem com o nível (gládio de treino o menor)', [0, 1, 2, 3].every(t => tips['w_sword_' + t] <= tips['w_sword_' + (t + 1)]));
  // ligações no desenho do lutador: o desenho novo é o usado, e as armas de punho aparecem nas DUAS mãos
  const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), glad = src('src/render/gladiator.js'), body = src('src/render/body.js'), boot = src('src/boot.js'), ico = src('src/core/icons.js');
  ok('_weapon desenha pelo arquivo novo (pelo desenho da peça, que pode não ser o da classe)', /RW && RW\.has\(art, wt\)\) tipX = RW\.draw\(c, art/.test(glad) && /art = RW && RW\.artOf \? RW\.artOf\(this\)/.test(glad) && /\(a && a\[e\.cls\]\) \|\| e\.wArt \|\| e\.cls/.test(src('src/render/weapons.js')));
  ok('equipLook leva o id da arma (sem arma: mão nua, sem peça de punho)', /wId: w \? w\.id : null/.test(glad) && /eq\.cls === 'fist' && eq\.wId/.test(body));
  ok('peças de punho nos dois antebraços', /n === 'armB_lo' \|\| n === 'armF_lo'/.test(body) && /rig\.hand : rig\.bhand/.test(body));
  const pos = f => boot.indexOf(`'src/render/${f}.js'`), chain = ['hair', 'weapons', 'lights', 'fx', 'arena'].map(pos);
  ok('boot carrega weapons.js depois de hair.js e antes de fx.js (e as luzes antes dos efeitos que as usam)', chain.every((v, i) => v > 0 && (!i || v > chain[i - 1])), chain.join());
  ok('ícone de item: arma usa o desenho, o resto segue com o ícone de linha', /item\(it, size/.test(ico) && /it\.slot === 'weapon'/.test(ico));
  const ui = ['src/ui/panels.js', 'src/ui/inventory.js', 'src/ui/result.js', 'src/ui/runes.js', 'src/ui/rest.js'].map(src).join('\n');
  ok('loja, bolsa, espólio, runas e banco usam o ícone de item', (ui.match(/Icons\.item\(it|I\(\)\.item\(it/g) || []).length >= 8, (ui.match(/Icons\.item\(it|I\(\)\.item\(it/g) || []).length);
});

section('cidade inicial', () => {
  // pedido do usuário: todo personagem novo começa na cidade inicial, qualquer que seja a origem (a origem diz de onde ele vem)
  ok('cidade inicial existe', !!D.cities[D.startCity], D.startCity);
  for (const o of D.originOrder) {
    const st = G.newHero({ name: 'T', origin: o, styleId: 'danca' });
    ok(`origem ${o}: começa em ${D.startCity}`, st.world.city === D.startCity && st.world.visited.length === 1 && st.world.visited[0] === D.startCity, st.world.city);
    ok(`origem ${o}: a origem continua guardada`, st.hero.origin === o);
  }
  const cr = fs.readFileSync(path.join(__dirname, '..', 'src/scenes/creation.js'), 'utf8');
  ok('criação não promete começar na cidade da raça', !/começa em \$\{city\.name\}/.test(cr) && /D\.startCity/.test(cr));
});

section('pele livre', () => {
  // o jogador escolhe QUALQUER cor; os NPCs ficam com os tons do seu povo (pedido do usuário)
  ok('atalhos de pele: as 7 antigas no lugar + tons de fantasia', D.looks.skin.length >= 14 && D.looks.skin[6] === '#6a8a4a' && D.looks.skin[2] === '#c99a73', D.looks.skin.length);
  ok('todo povo tem tons de NPC', D.originOrder.every(o => (D.npcSkins[o] || []).length >= 3));
  // hex ⇄ HSL ida e volta exata nas cores prontas (o seletor parte delas)
  ok('hex → hsl → hex devolve a mesma cor', D.looks.skin.every(c => { const q = AoB.hex2hsl(c); return AoB.hsl2hex(q.h, q.s, q.l) === c; }));
  ok('hsl → hex: vermelho, preto, branco', AoB.hsl2hex(0, 100, 50) === '#ff0000' && AoB.hsl2hex(120, 50, 0) === '#000000' && AoB.hsl2hex(300, 80, 100) === '#ffffff');
  // uma cor fora da lista sobrevive ao save (ex.: pele azul) e ao herói novo
  const st = G.newHero({ name: 'T', origin: 'orc', styleId: 'danca', look: { skin: '#3a66d8' } });
  ok('herói novo guarda a cor livre', st.hero.look.skin === '#3a66d8');
  ok('save guarda a cor livre', G.sanitize(JSON.parse(JSON.stringify(st))).hero.look.skin === '#3a66d8');
  ok('save recusa o que não é cor', G.sanitize(Object.assign(JSON.parse(JSON.stringify(st)), { hero: Object.assign({}, st.hero, { look: Object.assign({}, st.hero.look, { skin: 'url(x)' }) }) })).hero.look.skin === D.looks.skin[2]);
  // NPCs: duelos rápidos e cartazes com a pele do próprio povo, em várias sementes
  let duels = 0, badD = [];
  for (let sd = 1; sd <= 40; sd++) { const s = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca', seed: sd * 7919 }); s.hero.level = 1 + sd % 20; for (const f of G.quickDuels(s)) { duels++; if (!D.npcSkins[f.origin].includes(f.look.skin)) badD.push([f.origin, f.look.skin]); } }
  ok(`duelos rápidos: pele do povo (${duels} duelos)`, duels > 60 && badD.length === 0, badD.slice(0, 4));
  let badW = [];
  for (let sd = 1; sd <= 30; sd++) { const s = G.newHero({ name: 'T', origin: 'elfo', styleId: 'danca', seed: sd * 104729 }); s.world.day = 1 + sd * 7; for (const c of D.cityOrder) { const W = G.wantedOf(s, c); if (W && W.foe && !D.npcSkins[W.foe.origin].includes(W.foe.look.skin)) badW.push([W.foe.origin, W.foe.look.skin]); } }
  ok('cartazes de procurado: pele do povo', badW.length === 0, badW.slice(0, 4));
  const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  ok('nenhum NPC sorteia da lista do jogador', !/skin: r\.pick\(D\.looks\.skin\)/.test(src('src/game/progression.js') + src('src/game/side.js') + src('src/game/encounters.js')));
  const cr = src('src/scenes/creation.js');
  ok('criação: seletor livre (matiz, saturação, luz) no lugar dos atalhos sozinhos', /skinPicker\(\)/.test(cr) && /'Matiz'/.test(cr) && /'Saturação'/.test(cr) && /'Luz'/.test(cr) && !/swatches\('skin'/.test(cr));
});

section('cidade grande', () => {
  // "aumente muito o tamanho das cidades, com casas e composição": a rua mais que dobrou, as lojas seguem na mesma ordem e entre
  // elas há casas, passagens, praça e mobília. src/render/plaza.js não usa canvas ao carregar: dá para ler o traçado aqui.
  const vm = require('vm'), docWas = global.document;
  if (!AoB.Render || !AoB.Render.Plaza) { global.document = global.document || { createElement: () => ({ getContext: () => null }) }; vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src/render/plaza.js'), 'utf8'), { filename: 'plaza.js' }); }
  if (docWas === undefined) delete global.document;
  const P = AoB.Render.Plaza, PL = P.PLACES, H = P.HOUSES, DE = P.DECOR;
  ok(`rua com ${P.WORLD_W} (antes 4140): mais que o dobro`, P.WORLD_W >= 8280);
  // a ordem das lojas é a primeira caminhada do jogo (e PLACES[2], [4] e [5] são lidos pela posição)
  // o estábulo (montaria) entrou no fim da lista, mas na rua é o segundo prédio, logo depois do Portão
  const shops = PL.filter(p => p.id !== 'stable' && !p.city), stb = PL.find(p => p.id === 'stable');
  ok('lojas na mesma ordem e posição crescente', shops.map(p => p.id).join() === 'gate,tavern,smith,armorer,arena,arcane,school,board,bank,beco' && shops.every((p, i) => !i || p.x > shops[i - 1].x));
  ok('estábulo no fim da lista, entre o Portão e a Taverna na rua', PL[PL.length - 1] === stb && stb.x > PL[0].x && stb.x < PL[1].x);
  const casas = H.filter(h => !h.kind || h.kind === 'casa').length;
  // 15 (antes 16): a última casa da rua deu lugar ao Portão do Cais de Porto, no único espaço livre do fim da rua
  ok(`casas de morador na rua (${casas})`, casas >= 15);
  ok('passagens em arco para ruas laterais', H.filter(h => h.kind === 'arco').length >= 3);
  ok('a rua acaba numa muralha (e a câmera para nela)', H.some(h => h.kind === 'muralha' && h.x + h.w / 2 >= P.WORLD_W - 40));
  // fachadas não se atropelam: só a parede de um arco encosta na casa do lado (até 12 de sobra)
  const segs = PL.map(p => [p.id, p.x - p.w / 2, p.x + p.w / 2]).concat(H.map(h => { const w = h.kind === 'arco' ? h.w + 28 : h.w; return [h.kind || 'casa', h.x - w / 2, h.x + w / 2]; })).sort((a, b) => a[1] - b[1]);
  const crash = []; for (let i = 1; i < segs.length; i++) { const g = segs[i][1] - segs[i - 1][2], arco = segs[i][0] === 'arco' || segs[i - 1][0] === 'arco'; if (g < (arco ? -12 : 0)) crash.push([segs[i - 1][0], segs[i][0], g]); }
  ok('nenhuma fachada em cima da outra', crash.length === 0, crash);
  // nada de poste, árvore ou banca na frente da porta de uma loja (a porta é o que o jogador procura)
  const doors = PL.map(p => p.x), inDoor = x => doors.some(d => Math.abs(x - d) < 70);
  ok('postes fora das portas das lojas', P.LAMPS ? !P.LAMPS.some(inDoor) : true);
  ok('mobília da rua fora das portas das lojas', !DE.some(d => inDoor(d.x)), DE.filter(d => inDoor(d.x)));
  ok('a praça central tem o coração da cidade, entre a Armaria e a Arena', DE.some(d => d.kind === 'coracao' && d.x > PL[3].x && d.x < PL[4].x));
  // os vampiros esperam nos vãos escuros, nunca na frente de uma loja (src/scenes/plaza.js vampSpots)
  ok('cantos escuros dos vampiros fora das lojas', P.SHADOWS.length >= 4 && P.SHADOWS.every(x => PL.every(p => Math.abs(x - p.x) > p.w / 2)), P.SHADOWS);
  // mais rua, mais gente: seis passantes por cidade, cada um com nome que combina com o sexo
  ok('seis moradores andando em cada cidade', D.cityOrder.every(c => (D.npcs[c].citizens || []).length >= 6));
  const sc = fs.readFileSync(path.join(__dirname, '..', 'src/scenes/plaza.js'), 'utf8');
  ok('a cena usa os seis e os cantos escuros', /citizens \|\| \[\]\)\.slice\(0, 6\)/.test(sc) && /R\.Plaza\.SHADOWS/.test(sc) && !/1980/.test(sc));
});

section('montaria', () => {
  // ideia 16: um animal por povo, cada um com o próprio verbo (src/game/mount.js). Aqui as regras, sem navegador.
  const M = D.mounts, R = G.ROAD;
  const town = D.mountOrder.filter(k => M[k].city), world = D.mountOrder.filter(k => M[k].world);
  ok('quatro animais de estábulo, um por cidade, e dois de fora do mundo (Céu e Avesso)', D.mountOrder.length === 6 && town.length === 4 && town.every(k => D.stableOf[M[k].city] === k) && Object.keys(D.stableOf).length === 4 && world.join() === 'pegaso,pantera' && M.pegaso.world === 'ceu' && M.pantera.world === 'avesso' && !M.pegaso.city && !M.pantera.city);
  ok('cada animal tem um verbo diferente e um ícone que existe', new Set(D.mountOrder.map(k => M[k].verb)).size === D.mountOrder.length && D.mountOrder.every(k => iconNames.has(M[k].icon)));
  ok('montado é mais rápido que a pé (210 andando, 370 correndo) em todo animal', D.mountOrder.every(k => M[k].trot > 210 && M[k].gallop > 370 && M[k].gallop > M[k].trot));
  ok('entre os de estábulo, o cavalo é o mais rápido e o que menos gasta do relógio; o carneiro o mais lento', town.every(k => M.cavalo.gallop >= M[k].gallop && M.cavalo.hours <= M[k].hours && M.carneiro.gallop <= M[k].gallop));
  ok('todo fator de horas fica entre 0,4 e 1 (montar nunca deixa a viagem mais longa)', D.mountOrder.every(k => M[k].hours >= 0.4 && M[k].hours < 1));
  // a viagem de 6 h: tempo real galopando (60 000 passos) e horas do relógio
  const real = k => (R.LEN / M[k].gallop).toFixed(0), walk = (R.LEN / 210).toFixed(0);
  ok(`viagem galopando: cavalo ${real('cavalo')} s, carneiro ${real('carneiro')} s (a pé ${walk} s)`, R.LEN / M.cavalo.gallop < R.LEN / 210 / 2.5 && R.LEN / M.carneiro.gallop < R.LEN / 210 / 2);
  // onde se monta
  ok('estrada e praça: todos; floresta: só o cervo; covil e luta: nenhum', D.mountOrder.every(k => G.mountCanRide(k, 'road') && G.mountCanRide(k, 'plaza') && !G.mountCanRide(k, 'cave') && !G.mountCanRide(k, 'combat')) && D.mountOrder.filter(k => G.mountCanRide(k, 'forest')).join() === 'cervo');
  ok('no Céu só o Pégaso; no Avesso só a Pantera', D.mountOrder.filter(k => G.mountCanRide(k, 'ceu')).join() === 'pegaso' && D.mountOrder.filter(k => G.mountCanRide(k, 'avesso')).join() === 'pantera');
  // barulho: o que carniçais e bandos ouvem como "correndo"
  ok('cavalo é barulhento até andando; cervo nunca; lobo e carneiro só galopando', G.mountNoisy('cavalo', true, false) && !G.mountNoisy('cavalo', false, false) && !G.mountNoisy('cervo', true, true) && !G.mountNoisy('lobo', true, false) && G.mountNoisy('lobo', true, true) && G.mountNoisy('carneiro', true, true));
  // estábulo: comprar
  const mk = (city, gold, lvl) => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.city = city; st.hero.gold = gold; st.hero.level = lvl || 6; return st; };
  let st = mk('gorkhal', 5000);
  ok('estábulo só vende o animal da própria cidade', !G.mountBuy(st, 'cavalo').ok && st.hero.gold === 5000 && !st.hero.mounts?.length);
  const pr = G.mountPrice(st, 'lobo'), b = G.mountBuy(st, 'lobo');
  ok('comprar: paga, guarda, escolhe e sai montado', b.ok && st.hero.gold === 5000 - pr && st.hero.mounts.join() === 'lobo' && st.hero.mount === 'lobo' && st.hero.riding === true && G.mountOf(st) === 'lobo');
  ok('não compra o mesmo duas vezes', !G.mountBuy(st, 'lobo').ok && st.hero.gold === 5000 - pr);
  ok('sem ouro não compra (e diz quanto falta)', (() => { const s2 = mk('porto', 100), r = G.mountBuy(s2, 'cavalo'); return !r.ok && /Faltam \d+/.test(r.why) && s2.hero.gold === 100; })());
  // alugar: só uma viagem, volta na chegada (e também se voltar para a cidade de saída)
  st = mk('porto', 1000, 5); const rc = G.mountRentCost(st);
  ok(`aluguel no nível 5: ${rc} de ouro (30 + 4 por nível)`, rc === 30 + 4 * 5);
  ok('alugar: paga, sai montado no cavalo do porto', G.mountRent(st).ok && st.hero.gold === 1000 - rc && st.hero.mountRent === 'cavalo' && st.hero.riding && G.mountOf(st) === 'cavalo');
  ok('não aluga dois de uma vez', !G.mountRent(st).ok && st.hero.gold === 1000 - rc);
  G.startRoad(st, 'gorkhal'); G.roadWalk(st, 3000); G.arriveRoad(st);
  ok('chegou: o alugado ficou no estábulo, herói a pé', !st.hero.mountRent && !st.hero.riding && G.mountOf(st) === null && st.world.city === 'gorkhal');
  st = mk('porto', 1000); G.mountRent(st); G.startRoad(st, 'kharzum'); G.roadWalk(st, 2000); G.abandonRoad(st);
  ok('voltou para a cidade: o alugado também fica', !st.hero.mountRent && G.mountOf(st) === null);
  // o alugado vale por cima do seu, e comprar o alugado encerra o aluguel
  st = mk('porto', 5000); G.mountRent(st); G.mountBuy(st, 'cavalo');
  ok('comprou o que tinha alugado: o aluguel acaba ali, o cavalo é seu', !st.hero.mountRent && st.hero.mounts.join() === 'cavalo' && G.mountOf(st) === 'cavalo');
  // relógio: a mesma estrada, montado, gasta menos horas
  const hrs = (kind) => { const s3 = mk('porto', 5000); if (kind) { s3.world.city = M[kind].city; G.mountBuy(s3, kind); s3.world.city = 'porto'; } const t0 = s3.world.day * 24 + s3.world.time; G.startRoad(s3, 'gorkhal'); for (let i = 0; i < 600; i++) G.roadWalk(s3, 50, kind ? G.mountHours(kind) : 1); return s3.world.day * 24 + s3.world.time - t0; };
  const h0 = hrs(null), hc = hrs('cavalo');
  ok(`30 000 passos: a pé ${h0.toFixed(2)} h, a cavalo ${hc.toFixed(2)} h (fator ${M.cavalo.hours})`, Math.abs(hc / h0 - M.cavalo.hours) < 0.01, [h0, hc]);
  // marrada: só o carneiro, só montado, uma por viagem
  st = mk('kharzum', 5000); G.mountBuy(st, 'carneiro');
  ok('sem viagem não há marrada', !G.mountRamReady(st));
  st.world.city = 'kharzum'; G.startRoad(st, 'porto');
  ok('marrada pronta no começo da viagem', G.mountRamReady(st));
  ok('gasta uma vez; a segunda na mesma viagem falha', G.mountUseRam(st) && !G.mountUseRam(st) && st.world.road.ram === 1);
  ok('a marrada gasta fica no save (recarregar não devolve)', G.sanitize(JSON.parse(JSON.stringify(st))).world.road.ram === 1);
  G.abandonRoad(st); G.startRoad(st, 'porto');
  ok('viagem nova, marrada nova', G.mountRamReady(st));
  st.hero.riding = false; ok('a pé não tem marrada', !G.mountRamReady(st));
  const lob = mk('gorkhal', 5000); G.mountBuy(lob, 'lobo'); G.startRoad(lob, 'porto');
  ok('lobo não marra; carneiro não fareja; o lobo fareja montado', !G.mountRamReady(lob) && G.mountScent(lob) === M.lobo.scent && G.mountScent(st) === 0 && (lob.hero.riding = false, G.mountScent(lob) === 0));
  // save: campos limpos, "a pé" com animal no estábulo sobrevive
  const sv = s => G.sanitize(JSON.parse(JSON.stringify(s))).hero;
  st = mk('porto', 9000); G.mountBuy(st, 'cavalo'); st.world.city = 'gorkhal'; G.mountBuy(st, 'lobo'); G.mountPick(st, null);
  const a = sv(st);
  ok('"ir a pé" com dois animais volta do save a pé (não monta no primeiro)', a.mount === null && a.mounts.join() === 'cavalo,lobo' && !a.riding && G.mountOf({ hero: a }) === null);
  G.mountPick(st, 'cavalo'); st.hero.riding = true;
  ok('animal escolhido e montado voltam do save', (h => h.mount === 'cavalo' && h.riding === true)(sv(st)));
  const odd = JSON.parse(JSON.stringify(st)); odd.hero.mounts = ['cavalo', 'unicornio', 'cavalo']; odd.hero.mount = 'unicornio'; odd.hero.mountRent = 'dragao'; odd.hero.riding = 'sim';
  const o2 = G.sanitize(odd).hero;
  ok('save estranho: animal que não existe some, repetido some, escolha cai no primeiro', o2.mounts.join() === 'cavalo' && o2.mount === 'cavalo' && !o2.mountRent && o2.riding === true);
  const old = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); delete old.hero.mounts; delete old.hero.mount; delete old.hero.riding;
  ok('save de antes da montaria: a pé, sem campo novo', (h => !('mounts' in h) && !('mount' in h) && !h.riding && G.mountOf({ hero: h }) === null)(sv(old)));
  // ---------- o Pégaso: voo ----------
  const F = G.MOUNT.FLIGHT;
  const fly = (f, secs, wants, free) => { for (let i = 0; i < Math.round(secs * 60); i++) G.flightStep(f, 1 / 60, wants, free); return f; };
  let fl = fly({ alt: 0, stamina: 1, spent: false }, 1, true);
  ok('galopando, sobe até o alto em menos de meio segundo', fl.alt === 1 && fl.stamina < 1);
  fl = fly({ alt: 0, stamina: 1, spent: false }, F.SECS + 2, true);
  ok(`o fôlego dura ${F.SECS} s; depois desce e não volta a subir enquanto galopa`, fl.alt === 0 && fl.spent && fl.stamina < F.AGAIN, fl);
  fly(fl, F.REFILL * 0.5, false); ok('no chão o fôlego volta e dá para decolar de novo', !fl.spent && fl.stamina > F.AGAIN && fly(fl, 0.5, true).alt > 0.9, fl);
  fl = fly({ alt: 0, stamina: 1, spent: false }, 60, true, true); ok('na cidade do Céu não cansa', fl.alt === 1 && fl.stamina === 1 && !fl.spent);
  // comprar na estrebaria das nuvens
  let sky = mk('porto', 100); ok('Pégaso: sem ouro não compra (e diz quanto falta)', /Faltam \d+/.test(G.mountBuySky(sky).why || '') && !sky.hero.mounts?.length && sky.hero.gold === 100);
  sky = mk('porto', 9000); const price = G.mountPrice(sky, 'pegaso'), bs = G.mountBuySky(sky);
  ok('Pégaso: paga, guarda, escolhe e sai montado', bs.ok && sky.hero.gold === 9000 - price && sky.hero.mounts.join() === 'pegaso' && sky.hero.mount === 'pegaso' && sky.hero.riding === true);
  ok('Pégaso: não se compra duas vezes', !G.mountBuySky(sky).ok && sky.hero.gold === 9000 - price);
  // o que esconde quem está montado
  ok('voando alto nada no chão alcança; baixo, alcança', G.mountCover(sky, 1, 'road') === 'air' && G.mountCover(sky, 0.2, 'road') === null && (sky.hero.riding = false, G.mountCover(sky, 1, 'road') === null));
  const cat = mk('porto', 100); cat.hero.mounts = ['pantera']; cat.hero.mount = 'pantera'; cat.hero.riding = true;
  cat.world.time = 12; const day = G.mountCover(cat, 0, 'road'); cat.world.time = 23; const late = G.mountCover(cat, 0, 'road'); cat.world.time = 4; const dawn = G.mountCover(cat, 0, 'road'); cat.world.time = 12;
  ok('Pantera: de noite esconde; de dia não; no Avesso sempre', day === null && late === 'veil' && dawn === 'veil' && G.mountCover(cat, 0, 'avesso') === 'veil');
  const both = mk('porto', 9000); G.mountBuySky(both); both.hero.mounts.push('pantera'); both.hero.mount = 'pegaso';
  ok('no mundo de cada um anda o animal de lá, mesmo com outro escolhido; na floresta nenhum dos dois', G.mountHere(both, 'avesso') === 'pantera' && G.mountHere(both, 'ceu') === 'pegaso' && G.mountHere(both, 'road') === 'pegaso' && G.mountHere(both, 'forest') === null);
  ok('os dois voltam do save', (h => h.mounts.join() === 'pegaso,pantera' && h.mount === 'pegaso')(sv(both)));
  // ---------- a Pantera: os sete lumes do Avesso ----------
  const L = G.LUMES, lum = mk('gorkhal', 100);
  const list = G.lumeList(lum), again = G.lumeList(lum);
  ok('sete lumes, nos mesmos lugares no mesmo dia, dois ariscos, todos dentro do Avesso', list.length === L.N && L.N === 7 && D.lumes.length === 7 && list.filter(l => l.shy).length === 2 && list.every((l, i) => l.x === again[i].x && l.x > 0 && l.x < D.regions.avesso.W && !l.got && (!l.shy || (l.x - L.ROAM > 0 && l.x + L.ROAM < D.regions.avesso.W))));
  lum.world.day += 1; ok('no dia seguinte eles mudam de lugar', G.lumeList(lum).some((l, i) => l.x !== list[i].x)); lum.world.day -= 1;
  const first = G.lumeTake(lum, 0); ok('um lume conta uma vez só', first.n === 1 && !first.all && G.lumeTake(lum, 0) === null && G.lumeTake(lum, 9) === null && G.lumeList(lum)[0].got);
  let last = null; for (let i = 1; i < 7; i++) last = G.lumeTake(lum, i);
  ok('os sete no mesmo dia: a Pantera escolhe você e sai montada', last.all && last.pantera && lum.hero.mounts.join() === 'pantera' && lum.hero.mount === 'pantera' && lum.hero.riding === true);
  lum.world.day += 1; const p0 = lum.hero.mats.presa || 0, t0 = lum.hero.mats.terra_cova || 0; for (let i = 0; i < 7; i++) last = G.lumeTake(lum, i);
  ok('com ela já sua, os sete dão uma Presa e uma Terra de Cova', last.all && !last.pantera && last.mats.join() === 'presa,terra_cova' && lum.hero.mats.presa === p0 + 1 && lum.hero.mats.terra_cova === t0 + 1 && lum.hero.mounts.length === 1 && D.mats.presa && D.mats.terra_cova);
  // tecla, botão, desenho, cena e estábulo ligados
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const inp = rd('src/core/input.js'), html = rd('index.html'), boot = rd('src/boot.js');
  ok('ação "mount" com tecla F e RT no controle', /'mount'/.test(inp) && /mount:\s*\['KeyF'\]/.test(inp) && /7:\s*'mount'/.test(inp));
  ok('botão Montar no toque', /id="tb-mount"[^>]*data-act="mount"/.test(html));
  ok('desenho, controlador e estábulo carregam (na ordem)', ['src/render/mount.js', 'src/scenes/ride.js', 'src/ui/stable.js'].every(f => boot.includes(f)) && boot.indexOf('src/render/mount.js') < boot.indexOf('src/scenes/ride.js'));
  ok('estrada, praça, floresta, Céu e Avesso usam o controlador', ['src/scenes/road.js', 'src/scenes/plaza.js', 'src/scenes/forest.js', 'src/scenes/skycity.js', 'src/scenes/region.js'].every(f => /AoB\.Ride\.make\(/.test(rd(f)) && /ride\.exit\(\)/.test(rd(f)) && /bedsStop\(\)/.test(rd(f))));
  ok('o estábulo abre pela praça e tem tema e guia', /stable: \(\) => P\.stable\(\)/.test(rd('src/scenes/plaza.js')) && /stable: 'stable'/.test(rd('src/core/ui.js')) && /guidePage\(\{ id: 'montaria'/.test(rd('src/ui/stable.js')));
  const man = (() => { const sb = {}; new Function('window', rd('src/data/audio-manifest.js'))(sb); return sb.AoB.AudioManifest; })();
  ok('sons dos animais existem (relincho, bufo, rosnado, balido, cascos, asas)', ['neigh', 'snort', 'growl', 'bleat', 'hoof_trot', 'hoof_gallop', 'wings', 'step_dirt'].every(k => man[k]));
});

section('subregiões e vertentes', () => {
  // 10 lugares pequenos na beira da estrada (src/game/regions.js) e 4 vertentes que brotam das linhagens (src/game/sublineages.js)
  const R = G.ROAD, RO = D.regionOrder, SO = D.subOrder;
  ok('10 subregiões, cada uma com regra, placa, saída e ícone que existe', RO.length === 10 && RO.every(id => { const X = D.regions[id]; return X.name && X.rule && X.sign && iconNames.has(X.icon) && X.places.some(p => p.kind === 'exit') && D.regionKits[X.kit]; }));
  ok('4 vertentes, cada uma de uma subregião diferente e de linhagens que existem', SO.length === 4 && new Set(SO.map(k => D.subs[k].region)).size === 4 && SO.every(k => D.regions[D.subs[k].region] && D.subs[k].from.length && D.subs[k].from.every(l => D.lineages[l]) && iconNames.has(D.subs[k].icon)));
  // o Morto-Vivo tem árvore própria (seção "árvore do Morto-Vivo"); as outras três seguem com 3 nós pagos com pontos de linhagem
  ok('cada vertente sem árvore própria: 3 nós (2, 2 e 3 pontos), os dois primeiros com técnica que existe, o terceiro pede um deles', SO.filter(k => !D.subs[k].points).length === 3 && SO.filter(k => !D.subs[k].points).every(k => { const N = D.subs[k].nodes; return N.length === 3 && N.map(n => n.cost).join() === '2,2,3' && N.slice(0, 2).every(n => D.skills[n.skill]) && N[2].req.length && N[2].req.every(r => N.slice(0, 2).some(n => n.id === r)) && N.every(n => D.linNodes[n.id] && D.linNodes[n.id].sub === k); }));
  // na estrada: nenhuma subregião em cima da placa do meio nem colada em outra, em toda viagem possível
  const trips = []; for (const a of Object.keys(D.cityBiome)) { trips.push([a, null]); for (const b of Object.keys(D.cityBiome)) if (b !== a) trips.push([a, b]); }
  const badTrip = trips.find(([a, b]) => { const sp = G.regionSpots(a, b); return sp.some((s, i) => s.x < 2000 || s.x > R.LEN - 2000 || Math.abs(s.x - R.CROSS) < R.CROSS_R + 400 || (i && s.x - sp[i - 1].x < 3000)); });
  ok(`viagens (${trips.length}): subregiões longe dos portões, da placa do meio e umas das outras`, !badTrip, badTrip && badTrip.join('→'));
  // a Feira fica antes da placa, em toda viagem; a Necrópole só depois da placa, e só na estrada de Kharzum (route)
  ok('a Feira fica em toda viagem; a Necrópole só depois de escolher destino e só na estrada de Kharzum', trips.every(([a, b]) => G.regionSpots(a, b).some(s => s.id === 'feira') && G.regionSpots(a, b).some(s => s.id === 'necropole') === (!!b && (a === 'kharzum' || b === 'kharzum'))));
  const mk = (lin, lv = 20) => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.city = 'porto'; st.hero.level = lv; st.hero.gold = 9000; st.world.time = 22; st.world.day = 4; st.hero.lineage = lin || null; return st; };
  // a Necrópole (o pedido do usuário): vivo, todos atacam e o mercado não vende; Morto-Vivo, ninguém ataca e o mercado abre
  let st = mk('sangue'); const cast = G.regionCast(st, 'necropole');
  ok('Necrópole: vivo, todo morador é hostil', cast.every(c => G.regionHostile(st, 'necropole', c)));
  const shut = G.regionShop(st, 'mortos');
  // a Mortalha (src/game/regiontools.js) é a exceção de propósito: passa pela grade para qualquer um, vivo ou morto
  ok('Necrópole: vivo, o Mercado dos Mortos não vende nada além da Mortalha (e diz por quê)', shut.gated && shut.rows.filter(r => !r.free).every(r => !r.can && r.why) && !G.regionBuy(st, 'mortos', 0).ok
    && shut.rows.filter(r => r.free).length === 1 && shut.rows.find(r => r.free).tool === 'mortalha' && shut.rows.find(r => r.free).can);
  G.grantSub(st, 'zumbi');
  ok('Morto-Vivo: ninguém ataca, o mercado abre e a compra cobra', cast.every(c => !G.regionHostile(st, 'necropole', c)) && !G.regionShop(st, 'mortos').gated && (g0 => G.regionBuy(st, 'mortos', 3).ok && st.hero.gold < g0)(st.hero.gold));
  // (as que são prêmio — o Pente de Costela do Rei da Cova — não se compram: saem de quem as dá, e dizem quem é)
  // (as peças únicas da mão secundária também são excl — nunca entram em sorteio —, mas têm prateleira própria numa cidade: seção #116)
  ok('as peças "excl" só se compram nas lojas das subregiões (prêmio não se compra em lugar nenhum)', Object.keys(D.items).filter(k => D.items[k].excl && !D.items[k].unique && !D.items[k].relic).every(k => D.items[k].prize ? !Object.values(D.regionShops).some(S => S.stock.some(e => e.id === k)) : Object.values(D.regionShops).some(S => S.stock.some(e => e.id === k))));
  // os dons prometidos no texto
  st = mk('natureza'); st.world.day = (() => { for (let d = 1; d < 40; d++) { st.world.day = d; if (G.wolfNight(st)) return d; } return 1; })();
  const wolves = G.regionCast(st, 'uivos'); const hostileBefore = wolves.some(c => G.regionHostile(st, 'uivos', c));
  G.grantSub(st, 'fera');
  ok('Fera da Lua: em noite de lobo a aldeia ataca, mas não quem é da matilha', hostileBefore && wolves.every(c => !G.regionHostile(st, 'uivos', c)));
  st = mk('sombras'); const p0 = G.regionShop(st, 'mascareiro').rows.find(r => r.price).price; G.grantSub(st, 'mascara');
  ok('Máscara: o mascareiro cobra 10% menos', G.regionShop(st, 'mascareiro').rows.find(r => r.price).price === Math.round(p0 * 0.9) || Math.abs(G.regionShop(st, 'mascareiro').rows.find(r => r.price).price - p0 * 0.9) <= 1);
  st = mk('sangue'); const h0 = G.heatRate(st); G.grantSub(st, 'brasa');
  ok('Brasa: o vampiro que bebeu o sol não esquenta mais no Altar (o Sangue esquentava em dobro)', h0 === 2 && G.heatRate(st) === 0);
  // o rito: nível, linhagem e uma vertente por herói; renunciar devolve os pontos
  ok('rito: pede nível 16, a linhagem certa, e uma vertente só', !G.canStartSubRite(mk('sangue', 15), 'zumbi').ok && /Brota de/.test(G.canStartSubRite(mk('luz'), 'zumbi').why) && /já carrega/.test(G.canStartSubRite(st, 'brasa').why));
  st = mk('natureza'); st.hero.linPoints = 0; G.grantSub(st, 'fera'); G.learnLinNode(st.hero, 'fe_1'); const lp = st.hero.linPoints; G.dropSub(st.hero);
  ok('despertar (vertente de 3 nós) dá 2 pontos; largar devolve o que foi gasto e tira a técnica da barra', lp === 0 && st.hero.linPoints === 2 && !st.hero.sub && !st.hero.loadout.includes(D.linNodes.fe_1.skill));
  // roubo e procurado: o dono pega, vira hostil, sobe uma estrela; pagar o mural zera
  st = mk(null); const W = G.stealWindow(st, 0); const miss = G.stealTry(st, 0, W.a > 0.5 ? 0.02 : 0.98);
  ok('roubo errado: estrela de procurado e o dono da banca vira hostil', miss.caught && st.hero.bounty === 1 && G.regionHostile(st, 'desterrados', G.regionCast(st, 'desterrados')[0]) && !G.stealTry(st, 0, (W.a + W.b) / 2).ok);
  ok('caçador de recompensa não tira o cansaço da derrota (noPenalty) e pagar o mural zera', G.hunterFoe(st, 1).noPenalty && G.payBounty(st).ok && st.hero.bounty === 0);
  // save
  const sv = s => G.sanitize(JSON.parse(JSON.stringify(s)));
  st = mk('sangue'); G.grantSub(st, 'zumbi'); G.regionEnter(st, 'necropole'); st.hero.bounty = 2;
  const a = sv(st);
  ok('vertente, procurado e "já esteve aqui" voltam do save', a.hero.sub === 'zumbi' && a.hero.bounty === 2 && a.world.regions.necropole.seen === 1);
  const odd = JSON.parse(JSON.stringify(st)); odd.hero.lineage = 'luz'; odd.hero.bounty = 99; odd.world.regions.atlantida = { day: 1 }; odd.world.regions.necropole.gone = [1, 1, -3, 'x'];
  const o2 = G.sanitize(odd);
  ok('save estranho: vertente de outra linhagem cai, procurado no máximo 3, lugar que não existe some', o2.hero.sub === null && o2.hero.bounty === 3 && !o2.world.regions.atlantida && o2.world.regions.necropole.gone.join() === '1');
  const old = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); delete old.world.regions; delete old.hero.sub;
  ok('save de antes das subregiões: sem vertente, sem lugares', (o => o.hero.sub === null && !o.world.regions)(sv(old)));
  // ligado no jogo
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), boot = rd('src/boot.js');
  ok('cena, desenho e janelas carregam na ordem', ['src/render/region.js', 'src/ui/regions.js', 'src/scenes/region.js'].every(f => boot.includes(f)) && boot.indexOf('src/render/region.js') < boot.indexOf('src/scenes/region.js'));
  ok('guia "Subregiões" e caixa da vertente na aba Linhagens', /guidePage\(\{ id: 'subregioes'/.test(rd('src/ui/regions.js')) && /function subBox/.test(rd('src/ui/lineage.js')));
  ok('temas novos das janelas existem no CSS', ['necro', 'mask', 'sea', 'snow', 'sun', 'monk'].every(t => new RegExp(`\\[data-theme=['"]?${t}['"]?\\]`).test(rd('css/themes.css'))));
});

section('pedidos das cidades e subregiões', () => {
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const PLACES = G.CQ.PLACES(), ids = G.cqIds();
  const mk = (lv = 1, city = 'porto') => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.city = city; st.hero.level = lv; st.hero.gold = 9000; st.world.time = 10; return st; };
  // ---------- dados ----------
  ok('14 lugares (4 cidades + 10 subregiões), 10 pedidos em cada, 140 ids únicos', PLACES.length === 14 && PLACES.every(p => G.cqIds(p).length >= 10) && new Set(ids).size === ids.length && ids.length === 140, PLACES.map(p => p + ':' + G.cqIds(p).length));
  const ON = ['win', 'enter', 'arrive', 'talk', 'buy', 'verb', 'sleep', 'bank', 'enchant', 'contract', 'give', 'mount'];
  const VERBS = ['haggle', 'dig', 'shroom', 'fairy', 'brazier', 'icechest', 'meditate', 'bell', 'steal', 'bounty', 'well', 'tide', 'oracle', 'mask', 'pick', 'wager', 'elder'];
  const KS = ['any', 'enc', 'cave', 'boss', 'region', 'vamp', 'prowl', 'forest', 'heart', 'ladder', 'arena', 'hunter', 'journey', 'wanted', 'trial', 'stage', 'wager'];
  const WHEN = Object.keys(G.cqWhenText), lands = Object.keys(D.biomes).concat(Object.keys(D.caves));
  const bad = [];
  for (const id of ids) {
    const Q = G.cqDef(id), city = !!D.cities[Q.place], roster = D.npcs[Q.place] || {};
    if (city && !(Q.by.startsWith('c:') ? (roster.citizens || []).some(c => c.name === Q.by.slice(2)) : roster[Q.by])) bad.push(id + ': quem pede não existe');
    if (!city && Q.by !== 'keeper') bad.push(id + ': subregião sem a figura do lugar');
    if (!Q.name || !Q.pitch || !Q.done || !Q.steps.length || !D.icons && !Q.icon) bad.push(id + ': texto');
    if (Q.pay.item && !D.item(Q.pay.item)) bad.push(id + ': item ' + Q.pay.item);
    for (const m in Q.pay.mats || {}) if (!D.mats[m]) bad.push(id + ': mat ' + m);
    Q.steps.forEach((S, k) => {
      const f = S.f || {};
      if (!ON.includes(S.on) || !S.goal) bad.push(`${id}#${k}: tipo/texto`);
      if (S.on === 'give' && k !== Q.steps.length - 1) bad.push(`${id}#${k}: entrega não é a última`);
      if (S.on === 'give') { for (const m in S.mats || {}) if (!D.mats[m]) bad.push(`${id}#${k}: mat ${m}`); for (const it in S.items || {}) if (!D.item(it)) bad.push(`${id}#${k}: item ${it}`); }
      if (S.on === 'verb' && !VERBS.includes(f.id)) bad.push(`${id}#${k}: verbo ${f.id}`);
      if (f.k && !KS.includes(f.k)) bad.push(`${id}#${k}: tipo de luta ${f.k}`);
      if (f.region && !D.regions[f.region]) bad.push(`${id}#${k}: região ${f.region}`);
      if (f.cave && !D.caves[f.cave]) bad.push(`${id}#${k}: covil ${f.cave}`);
      if (f.land && !lands.includes(f.land)) bad.push(`${id}#${k}: terra ${f.land}`);
      if (f.city && !D.cities[f.city]) bad.push(`${id}#${k}: cidade ${f.city}`);
      if (f.from && !D.cities[f.from]) bad.push(`${id}#${k}: origem ${f.from}`);
      if (f.shop && !D.regionShops[f.shop]) bad.push(`${id}#${k}: loja ${f.shop}`);
      if (f.mask && !D.masks[f.mask]) bad.push(`${id}#${k}: máscara ${f.mask}`);
      if (S.when && !WHEN.includes(S.when)) bad.push(`${id}#${k}: hora ${S.when}`);
      if (f.where && !(f.where === 'forest' || (/^region:/.test(f.where) && D.regions[f.where.slice(7)]) || (/^cave:/.test(f.where) && D.caves[f.where.slice(5)]) || (/^city:/.test(f.where) && D.cities[f.where.slice(5)]))) bad.push(`${id}#${k}: lugar ${f.where}`);
      if (S.on === 'talk') { const r2 = D.npcs[f.place] || {}; if (!(f.who.startsWith('c:') ? (r2.citizens || []).some(c => c.name === f.who.slice(2)) : r2[f.who]) || !S.say) bad.push(`${id}#${k}: recado para quem não existe`); }
    });
  }
  ok('todo pedido aponta para gente, lugar, loja, item, material, hora e verbo que existem', !bad.length, bad.slice(0, 8));
  // cada pedido pede uma coisa que nenhum outro do mesmo lugar pede (a assinatura das etapas não se repete dentro do lugar)
  const dup = [];
  for (const p of PLACES) { const seen = {}; for (const id of G.cqIds(p)) { const sig = JSON.stringify(G.cqDef(id).steps.map(S => [S.on, S.f || null, S.n || 1, S.when || null, S.mats || null, S.items || null])); if (seen[sig]) dup.push(`${seen[sig]} = ${id}`); seen[sig] = id; } }
  ok('nenhum pedido repete outro do mesmo lugar', !dup.length, dup);
  // faixa de nível: a da liga da cidade; nas subregiões, a partir do nível do lugar
  const band = { porto: [1, 15], sylvaneth: [16, 35], kharzum: [36, 55], gorkhal: [56, 75] }, lvBad = [];
  for (const id of ids) { const Q = G.cqDef(id), b = band[Q.place]; if (b ? Q.lv < b[0] || Q.lv > b[1] : Q.lv < D.regions[Q.place].lv) lvBad.push(`${id}:${Q.lv}`); }
  ok('níveis dentro da faixa da cidade (Porto 1–15, Sylvaneth 16–35, Kharzum 36–55, Gorkhal 56–75) e da subregião', !lvBad.length, lvBad);
  ok('cada subregião tem quem guarde os pedidos, e o da Necrópole só fala com os mortos', D.regionOrder.every(r => D.cqKeepers[r] && D.cqKeepers[r].name && D.cqKeepers[r].line) && D.cqKeepers.necropole.dead && !!D.cqKeepers.necropole.deny);
  // quem guarda fica entre a saída e o primeiro lugar, sem roubar o alcance de nenhum (src/scenes/region.js: KEEP_X 485, alcance 58)
  const crowd = D.regionOrder.filter(r => D.regions[r].places.some(p => p.kind !== 'exit' && p.kind !== 'deco' && p.kind !== 'obelisk' && Math.abs(p.x - 485) < G.REGION.NEAR + 58) || Math.abs(485 - 270) < G.REGION.EXIT - 80 + 58);
  ok('a figura dos pedidos não fica em cima de nenhum lugar usável', !crowd.length, crowd);
  // ritmo: a soma de XP dos 140 (se fizer todos) fica perto de 17 níveis, e nenhum paga mais que um terço de nível
  const fr = ids.map(id => (G.cqDef(id).pay.xp || 0.15) * G.CQ.XP_MUL), sum = fr.reduce((a, b) => a + b, 0);
  ok('XP: cada pedido paga entre 4% e 20% de um nível; todos somados ~17 níveis', fr.every(x => x >= 0.04 && x <= 0.2) && sum > 14 && sum < 19, sum.toFixed(1));
  // ---------- regras ----------
  let st = mk(1);
  ok('sem nível, trancado; com nível, aberto; o "!" aparece em cima de quem pede', G.cqStatus(st, 'po_beco') === 'locked' && G.cqStatus(st, 'po_agua') === 'open' && G.cqMark(st, 'porto', 'c:Aguadeira') === '!');
  ok('aceitar: começa na etapa 1', G.cqAccept(st, 'po_agua') && G.cqOf(st, 'po_agua').s === 0 && !G.cqAccept(st, 'po_agua'));
  const B0 = { stats: { items: 0, minHp: 1 }, round: 5 }, B1 = { stats: { items: 1, minHp: 1 }, round: 5 };
  const isA = G.isArenaXp; G.isArenaXp = f => !!f.arenaT;
  G.cqEvent(st, 'win', { foe: { id: 'x' }, B: B0, city: 'porto' }); G.cqEvent(st, 'win', { foe: { id: 'a', arenaT: 1 }, B: B1, city: 'porto' });
  const notYet = G.cqStatus(st, 'po_agua') === 'active';
  G.cqEvent(st, 'win', { foe: { id: 'a', arenaT: 1 }, B: B0, city: 'porto' }); G.isArenaXp = isA;
  ok('vitória só conta do jeito pedido (na arena do Porto e sem poção)', notYet && G.cqStatus(st, 'po_agua') === 'ready' && G.cqMark(st, 'porto', 'c:Aguadeira') === '?');
  const g0 = st.hero.gold, x0 = st.hero.xp + st.hero.level * 1e6, rw = G.cqTurnIn(st, 'po_agua');
  ok('entregar paga XP, ouro e o item uma vez só', rw && st.hero.gold > g0 && st.hero.xp + st.hero.level * 1e6 > x0 && st.hero.inventory.pot_hp_s >= 1 && G.cqTurnIn(st, 'po_agua') === null && G.cqStatus(st, 'po_agua') === 'done');
  st.hero.level = 3; G.cqAccept(st, 'po_peixe');
  ok('prazo: a encomenda de peixe vale até amanhã', G.cqOf(st, 'po_peixe').dl === st.world.day + 1);
  G.cqLose(st, { id: 'x' }); const lostCargo = G.cqStatus(st, 'po_peixe') === 'lost' && G.cqOf(st, 'po_peixe').why === 'carga';
  ok('encomenda: perder uma luta fora da arena estraga, e dá para aceitar de novo', lostCargo && G.cqCheck(st, 'po_peixe').ok && G.cqAccept(st, 'po_peixe'));
  G.isArenaXp = f => !!f.arenaT; G.cqLose(st, { id: 'a', arenaT: 1 }); G.isArenaXp = isA;
  ok('perder na arena não estraga a encomenda', G.cqStatus(st, 'po_peixe') === 'active');
  st.world.day += 2; G.cqTick(st);
  ok('o prazo passa: o pedido cai (motivo: prazo)', G.cqStatus(st, 'po_peixe') === 'lost' && G.cqOf(st, 'po_peixe').why === 'prazo');
  G.cqAccept(st, 'po_peixe'); G.regionEnter(st, 'feira');
  ok('entrar na Feira (regionEnter embrulhado) entrega a encomenda', G.cqStatus(st, 'po_peixe') === 'ready');
  st.hero.level = 2; G.cqAccept(st, 'po_beco'); G.sleepUntilMorning(st, 'room'); const roomNo = G.cqStatus(st, 'po_beco') === 'active'; G.sleepUntilMorning(st, 'street');
  ok('dormir no quarto não conta para "durma no beco"; na rua conta', roomNo && G.cqStatus(st, 'po_beco') === 'ready');
  st.hero.level = 6; G.cqAccept(st, 'po_tinta'); G.cqEvent(st, 'enchant', { ench: 'fogo' }); delete st.hero.mats.ess_vamp;
  const noMat = G.cqStatus(st, 'po_tinta') === 'ready' && G.cqTurnIn(st, 'po_tinta') === null; st.hero.mats.ess_vamp = 2;
  ok('entrega: sem o material na bolsa não fecha; com ele, tira só o pedido', noMat && !!G.cqTurnIn(st, 'po_tinta') && st.hero.mats.ess_vamp === 1);
  st.hero.level = 10; G.cqAccept(st, 'po_aco');
  ok('recado: conversar com o ferreiro de Kharzum fecha a etapa (e com outro, não)', !G.cqTalk(st, 'kharzum', 'armorer').length && G.cqTalk(st, 'kharzum', 'smith').length === 1 && G.cqOf(st, 'po_aco').s === 1);
  st = mk(20, 'sylvaneth'); G.cqAccept(st, 'sy_cha');
  ['ouro', 'ouro', 'roxo'].forEach(c => G.cqVerb(st, 'shroom', { color: c, good: true }));
  ok('"cores diferentes": a mesma cor não conta duas vezes', G.cqOf(st, 'sy_cha').p === 2);
  st = mk(44, 'kharzum'); G.cqAccept(st, 'kh_cofre'); G.cqEvent(st, 'bank', { n: 1 });
  const smallDep = G.cqOf(st, 'kh_cofre').s === 0; G.cqEvent(st, 'bank', { n: G.duelGoldAt(44) * 3 });
  G.cqEvent(st, 'win', { foe: { id: 'a' }, B: B0 }); G.cqEvent(st, 'win', { foe: { id: 'a' }, B: B0 }); G.cqLose(st, { id: 'z' });
  ok('banco pede o valor mínimo; sequência: uma derrota zera a conta (sem derrubar o pedido)', smallDep && G.cqOf(st, 'kh_cofre').s === 1 && G.cqOf(st, 'kh_cofre').p === 0 && G.cqStatus(st, 'kh_cofre') === 'active');
  st = mk(24, 'porto'); G.cqAccept(st, 'sy_silencio');
  st.world.road = { from: 'porto', to: 'sylvaneth', x: 100, nf: 1 }; G.arriveRoad(st); const fought = G.cqStatus(st, 'sy_silencio') === 'active';
  st.world.road = { from: 'porto', to: 'sylvaneth', x: 100 }; st.hero.riding = true; G.arriveRoad(st); const rode = G.cqStatus(st, 'sy_silencio') === 'active';
  st.world.road = { from: 'porto', to: 'sylvaneth', x: 100 }; st.hero.riding = false; G.arriveRoad(st);
  ok('chegar sem lutar e a pé: com luta na viagem não conta, montado não conta', fought && rode && G.cqStatus(st, 'sy_silencio') === 'ready');
  st = mk(21); G.cqAccept(st, 'mo_espada'); G.cqVerb(st, 'bell');
  ok('prazo "no mesmo dia" (days 0) vence à meia-noite', G.cqOf(st, 'mo_espada').dl === st.world.day);
  st = mk(40); G.cqAccept(st, 're_lenda'); G.cqVerb(st, 'wager', { capt: 0 }); const other = G.cqOf(st, 're_lenda').p === 0; G.cqVerb(st, 'wager', { capt: 2 });
  ok('aposta contra o capitão certo (Barba-de-Sal) é a única que conta', other && G.cqOf(st, 're_lenda').p === 1);
  // a luta de verdade: applyFightResult embrulhado conta a luta da viagem e a vitória
  st = mk(5, 'porto'); G.cqAccept(st, 'po_costa'); st.world.road = { from: 'porto', to: 'gorkhal', x: 2000 };
  // um rival de verdade (perfil, armas) vestido de encontro da estrada da costa
  const foeE = Object.assign(G.regionFoe(st, 'feira', 0, 'guard'), { id: 'enc_t', enc: { place: 'road', i: 0, role: 'x' }, biome: 'costa', region: null, role: null });
  const BE = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(foeE), seed: 5, foeDef: foeE }); BE.stats.items = 0;
  G.applyFightResult(st, BE, foeE, 'win', false);
  ok('luta na estrada conta para "vença 3 encontros na costa" e para as lutas da viagem', G.cqOf(st, 'po_costa').p === 1 && st.world.road.nf === 1);
  ok('as funções do jogo continuam as mesmas, só ouvidas (embrulhadas uma vez)', ['applyFightResult', 'regionEnter', 'arriveRoad', 'buy', 'regionBuy', 'sleepUntilMorning', 'bankDeposit', 'enchant', 'digGrave', 'eatShroom', 'stealTry', 'tideChest'].every(n => G[n].__cq));
  st = mk(1); for (const id of G.cqIds('porto').concat(G.cqIds('feira'), G.cqIds('mosteiro'))) { st.hero.level = 75; G.cqAccept(st, id); }
  ok(`no máximo ${G.CQ.MAX_ACTIVE} aceitos de uma vez`, Object.values(st.world.cq).filter(r => !r.d && !r.x).length === G.CQ.MAX_ACTIVE);
  // ---------- save ----------
  st = mk(44, 'kharzum'); G.cqAccept(st, 'kh_cofre'); G.cqEvent(st, 'bank', { n: 1e6 }); G.cqEvent(st, 'win', { foe: { id: 'a' }, B: B0 });
  G.cqAccept(st, 'kh_sino'); G.cqVerb(st, 'bell'); G.cqTurnIn(st, 'kh_sino');
  const sv = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save: etapa, contagem e "feito" voltam iguais', sv.world.cq.kh_cofre.s === 1 && sv.world.cq.kh_cofre.p === 1 && sv.world.cq.kh_sino.d === 1);
  const odd = JSON.parse(JSON.stringify(st)); odd.world.cq = { kh_cofre: { s: 99, p: -4, seen: [1, 'a', {}] }, nada: { s: 0 }, po_agua: 'x' };
  const so = G.sanitize(odd).world.cq;
  ok('save estranho: pedido que não existe some, números voltam para a faixa', so && !so.nada && !so.po_agua && so.kh_cofre.s === G.cqDef('kh_cofre').steps.length && so.kh_cofre.p === 0 && so.kh_cofre.seen.length === 1);
  const old = JSON.parse(JSON.stringify(mk(5))); delete old.world.cq;
  ok('save antigo (sem pedidos) carrega e tudo começa aberto', !G.sanitize(old).world.cq && G.cqStatus(G.sanitize(old), 'po_agua') === 'open');
  // ---------- telas ----------
  const boot = rd('src/boot.js'), ld = rd('tests/load.js');
  ok('ordem de carga: textos antes do motor, motor depois das subregiões, janelas depois das janelas das subregiões', boot.indexOf('src/data/cityquests.js') > boot.indexOf('src/game/sublineages.js') && boot.indexOf('src/game/cityquests.js') > boot.indexOf('src/data/cityquests.js') && boot.indexOf('src/ui/cityquests.js') > boot.indexOf('src/ui/regions.js') && ld.includes('src/game/cityquests.js'));
  const ui = rd('src/ui/cityquests.js'), pz = rd('src/scenes/plaza.js'), rg = rd('src/scenes/region.js');
  ok('praça: sinal na cabeça, conversa dos pedidos, "Ir até" da taverna e rastreador', /drawMarks/.test(pz) && /openGiver/.test(pz) && /cq-goto/.test(pz) && /pz-quests/.test(pz));
  ok('subregião: figura dos pedidos, Necrópole só com mortos, rastreador', /makeKeeper/.test(rg) && /K\.dead && !Game\.regionDead/.test(rg) && /rg-quests/.test(rg));
  ok('taverna e Ficha ganham a aba Pedidos; guia tem a página', /P\.cqBox/.test(rd('src/ui/panels.js')) && /P\.cqJournal/.test(rd('src/ui/sheet.js')) && /id: 'pedidos'/.test(ui));
  ok('floresta conta a entrada; estrada e floresta mostram os pedidos no rastreador', /where: 'forest'/.test(rd('src/scenes/forest.js')) && /CQ\.tracker\(state, 'road'\)/.test(rd('src/scenes/road.js')) && /CQ\.tracker\(state, 'forest'\)/.test(rd('src/scenes/forest.js')));
  ok('braseiro e Anciã (verbos só de tela) avisam o pedido', /cqVerb\(ctx\.state, 'brazier'/.test(rd('src/ui/regions.js')) && /cqVerb\(state, 'elder'\)/.test(rd('src/ui/regions.js')));
});

section('sons e silhuetas das subregiões', () => {
  // cada subregião soa como o que se vê nela (src/render/regionscape.js CALLS) e aparece ao longe na estrada (SKYLINE)
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const sc = rd('src/render/regionscape.js'), rg = rd('src/render/region.js'), md = rd('AUDIO.md');
  const man = (() => { const sb = {}; new Function('window', rd('src/data/audio-manifest.js'))(sb); return sb.AoB.AudioManifest; })();
  const block = name => sc.slice(sc.indexOf(`const ${name} = {`), sc.indexOf('\n  };', sc.indexOf(`const ${name} = {`)));
  const calls = [...block('CALLS').matchAll(/\['([a-z_]+)', '(dia|noite|manha|sempre)', (\d+), (\d+)/g)];
  const evs = new Set(calls.map(m => m[1]).concat(['wings', 'bell_toll', 'gull', 'crow']));
  ok(`sons do lugar: ${evs.size} eventos, todos no manifesto e com arquivo`, calls.length >= 10 && [...evs].every(e => man[e] && man[e].group === 'world' && man[e].files.every(f => fs.existsSync(path.join(__dirname, '..', 'assets/audio', f + '.mp3')))));
  ok('cada arquivo novo tem linha no AUDIO.md (biblioteca, página, licença)', [...evs].every(e => man[e].files.every(f => new RegExp('\\| `' + f + '\\.mp3` \\| (Mixkit|Freesound) \\| .*\\[página\\]').test(md))));
  ok('espaçados: nenhum som do lugar volta antes de 9 s, e o máximo é maior que o mínimo', calls.every(m => +m[3] >= 9 && +m[4] > +m[3]));
  ok('9 das 10 subregiões têm som próprio (o Gelo tem a rajada de vento)', D.regionOrder.filter(id => new RegExp('\\n    ' + id + ': \\[\\[').test(block('CALLS'))).length === 9 && /ev: 'gust'/.test(sc) && /gustT/.test(rd('src/scenes/region.js')));
  ok('o sino da aurora toca o sino gravado (antes, um tambor); legendas para uivo, sino e galo', /play\('bell_toll'/.test(rd('src/ui/regions.js')) && ['wolf_howl', 'bell_toll', 'rooster'].every(e => new RegExp(e + ": '\\[").test(rd('src/core/audio.js'))));
  ok('sons correm com "reduzir movimento"; o desenho não toca áudio (a cena toca)', /this\.life\.tick\(/.test(rg) && !/AoB\.Audio/.test(sc) && /view\.sounds\(\)/.test(rd('src/scenes/region.js')));
  ok('a vida sabe a hora desde o começo (parada, sem andar)', /this\.life\.time = o\.time/.test(rg));
  // silhuetas ao longe na estrada
  const sky = block('SKYLINE'), arts = [...sky.matchAll(/\['([a-z_]+)', -?\d+, [\d.]+/g)].map(m => m[1]);
  ok('as 10 subregiões aparecem ao longe na estrada', D.regionOrder.every(id => new RegExp('\\n    ' + id + ': \\{').test(sky)));
  ok(`as ${arts.length} peças das silhuetas existem no desenho dos lugares`, arts.length >= 20 && arts.every(a => new RegExp('\\n    ' + a + '\\(c').test(rg + rd('src/render/mosteiro.js')) || new RegExp('ART\\.' + a + ' = ').test(sc)));
  ok('cada silhueta tem luzes para a noite', D.regionOrder.every(id => new RegExp(id + ': \\{[^\\n]*lights: \\[\\[|' + id + ': \\{ draw[\\s\\S]*?lights: \\[\\[').test(sky)));
  const road = rd('src/render/road.js');
  ok('estrada: silhueta em resolução baixa, no parallax do meio, luzes sem alocar por quadro', /'rgsky_' \+ rg\.id[^\n]*1\.25\)/.test(road) && /\(rg\.x \+ SKY_DX - camX\) \* 0\.42 \* k/.test(road) && /_skyLights\(camX\)/.test(road) && /pool\[out\.length\]/.test(road));
});

section('os 10 itens das subregiões (ferramentas, peças e regras)', () => {
  // src/game/regiontools.js — um item por subregião, cada um com uma regra que nenhum outro tem
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const mk = (lv = 20, seed = 41) => { const st = G.newHero({ name: 'Rui', origin: 'humano', styleId: 'danca', seed }); st.world.city = 'porto'; st.hero.level = lv; st.hero.gold = 20000; st.world.day = 10; st.world.time = 12; return st; };
  const fight = (st, foeDef, o = {}) => { const B = C.create(Object.assign({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(foeDef), seed: o.seed || 5, foeDef }, o)); B.out = []; const ev = C.begin(B); return { B, ev: ev.concat(C.advance(B)) }; };   // advance: se o rival começa, roda a vez dele
  const rival = D.rivals[D.rivalOrder[4]];
  // a semana das ligas e dos covis continua a de sempre (o módulo já a redefiniu por engano: 1-based, dias 1–7 = semana 1)
  ok('Game.weekOf continua o de src/game/side.js (dia 1 e 7 = semana 1, dia 8 = semana 2)', G.weekOf(1) === 1 && G.weekOf(7) === 1 && G.weekOf(8) === 2 && G.nextWeekDay(3) === 8);

  // ---------- dados ----------
  const icons = rd('src/core/icons.js');
  ok('7 ferramentas, cada uma com ícone desenhado, cor, máximo e texto', G.TOOL_ORDER.length === 7 && G.TOOL_ORDER.every(id => { const T = D.tools[id]; return T && new RegExp('\\n    ' + T.icon + ": '").test(icons) && /^#[0-9a-f]{6}$/.test(T.color) && T.max >= 1 && T.desc.length > 40; }));
  ok('3 peças exclusivas: Máscara do Espelho, Pistola e Espelho Solar (uma subregião cada)', ['xc_espelho', 'xa_pederneira', 'xc_solar'].every(id => D.item(id) && typeof D.item(id).excl === 'string') && D.item('xa_pederneira').slot === 'ranged');
  const tools = rd('src/game/regiontools.js');
  ok('cada regra nova tem comentário dizendo de onde veio e por quê', (tools.match(/\/\/ /g) || []).length > 40);

  // ---------- lojas ----------
  { const st = mk(); st.hero.mats.presa = 3; st.hero.mats.ferro_estrela = 2;
    const row = (sh, t) => G.regionShop(st, sh).rows.find(r => r.tool === t);
    ok('ferramentas nas lojas certas: Cambista, Mercado dos Mortos, Peleteiro, Receptador', row('cambio', 'balanca') && row('mortos', 'mortalha') && row('escambo', 'caixa_gelo') && row('receptador', 'saco'));
    ok('a Mortalha passa pela grade: vivo compra, o resto do Mercado dos Mortos continua fechado', row('mortos', 'mortalha').can && G.regionShop(st, 'mortos').rows.filter(r => !r.free).every(r => !r.can));
    const k = G.regionShop(st, 'receptador').rows.findIndex(r => r.tool === 'saco'), g0 = st.hero.gold;
    const b1 = G.regionBuy(st, 'receptador', k), b2 = G.regionBuy(st, 'receptador', k);
    ok('comprar ferramenta: cobra uma vez, vai para hero.tools, a segunda é recusada (máximo 1)', b1.ok && !b2.ok && G.toolN(st.hero, 'saco') === 1 && st.hero.gold === g0 - row('receptador', 'saco').price);
    const km = G.regionShop(st, 'mortos').rows.findIndex(r => r.tool === 'mortalha'); for (let i = 0; i < 5; i++) G.regionBuy(st, 'mortos', km);
    ok('Mortalha: até 3 na bolsa', G.toolN(st.hero, 'mortalha') === 3);
    const ke = G.regionShop(st, 'escambo').rows.findIndex(r => r.tool === 'caixa_gelo'); const p0 = st.hero.mats.presa;
    ok('Caixa de Gelo é troca (presas + ferro-estrela), sem ouro', G.regionBuy(st, 'escambo', ke).ok && st.hero.mats.presa === p0 - 2 && st.hero.mats.ferro_estrela === 1);
    ok('as peças entram no estoque: máscara no Mascareiro, pistola no Contrabando, espelho no Culto', D.regionShops.mascareiro.stock.some(e => e.id === 'xc_espelho') && D.regionShops.contrabando.stock.some(e => e.id === 'xa_pederneira') && D.regionShops.culto.stock.some(e => e.id === 'xc_solar'));
  }

  // ---------- Espelho Solar ----------
  { const st = mk(); st.hero.equipment.charm = 'xc_solar';
    const stun = o => fight(st, rival, o).ev.some(e => e.t === 'ench' && e.id === 'espelho_solar');   // o evento (o atordoamento pode já ter sido gasto na vez do rival)
    ok('Espelho Solar: de dia ao ar livre ofusca; de noite, na chuva ou num covil, não', stun({}) && !stun({ night: true }) && !stun({ rain: true }) && !stun({ indoor: true })); }

  // ---------- Máscara do Espelho ----------
  { let fights = 0, mirrored = 0, twice = 0, strike = 0, errs = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const st = mk(20, seed); st.hero.equipment.charm = 'xc_espelho'; const foe = D.rivals[D.rivalOrder[seed % D.rivalOrder.length]];
      const { B, ev } = fight(st, foe, { seed }); const all = ev.slice();
      try { let n = 0; while (!B.over && n++ < 300) { const ops = C.options(B); const a = ops.find(o => o.type === 'strike' && o.ok) || ops.find(o => o.type === 'advance' && o.ok) || ops.find(o => o.ok); all.push(...C.step(B, { type: a.type, id: a.id })); } } catch (e) { errs++; }
      fights++; const m = all.filter(e => e.t === 'ench' && e.id === 'mascara_espelho'); if (m.length) mirrored++; if (m.length > 1) twice++; if (m.some(e => e.skill === 'strike')) strike++;
    }
    ok(`Máscara do Espelho: ${mirrored}/${fights} lutas devolveram, nunca 2 vezes na mesma luta, nunca o golpe comum, 0 erros`, mirrored >= fights * 0.5 && !twice && !strike && !errs, { mirrored, twice, strike, errs }); }

  // ---------- Pistola de Pederneira ----------
  { const st = mk(10); st.hero.equipment.ranged = 'xa_pederneira'; st.hero.equipment.hands = st.hero.equipment.hands || null;
    const f10 = G.fighterFromHero(st.hero); st.hero.level = 30; const f30 = G.fighterFromHero(st.hero);
    ok('pistola: 1 tiro só, dano cresce com o nível (nv 30 ≥ 1,3× nv 10), meia armadura', f10.d.thr.uses === 1 && f30.d.thr.atk > f10.d.thr.atk * 1.3 && f10.d.thr.wet && D.item('xa_pederneira').pierce === 0.5);
    const { B } = fight(st, rival); const op = C.options(B).find(o => o.type === 'throw');
    ok('pistola carregada: o botão de arremesso tem 1', op && op.left === 1 && B.p.throws === 1);
    const { B: Br } = fight(st, rival, { rain: true }); let ev = []; for (let i = 0; i < 12 && !Br.over; i++) { const o = C.options(Br); const t = o.find(x => x.type === 'throw'); if (t && t.ok) { ev = C.step(Br, { type: 'throw', id: 'throw' }); break; } const a = o.find(x => x.type === 'advance' && x.ok) || o.find(x => x.type === 'hold' && x.ok) || o.find(x => x.ok); C.step(Br, { type: a.type, id: a.id }); }
    ok('na chuva a pólvora molha: o tiro sai como estalo (misfire), sem dano', ev.some(e => e.t === 'attack' && e.misfire) && !ev.some(e => e.t === 'hit' && e.src === 'p'), ev.map(e => e.t));
    const rw = G.applyFightResult(st, Br, rival, 'win');
    ok('depois do tiro (mesmo falho) a pistola fica vazia e o resultado avisa', st.hero.gunEmpty === 1 && rw.gunFired && G.gunState(st.hero) === 'empty');
    const { B: Be } = fight(st, rival); const oe = C.options(Be).find(o => o.type === 'throw');
    ok('vazia: a próxima luta começa sem tiro e o botão diz por quê', Be.p.throws === 0 && oe && !oe.ok && /descarregada/i.test(oe.why));
    G.sleepUntilMorning(st, 'street'); const still = st.hero.gunEmpty === 1; G.sleepUntilMorning(st, 'room');
    ok('dormir na rua não recarrega; num quarto, sim', still && !st.hero.gunEmpty && G.gunState(st.hero) === 'loaded'); }

  // ---------- Balança Viciada ----------
  { const st = mk(); const stall = G.feiraStalls(st)[1], H = G.haggleStart(st, 1, stall.goods[0]), r = G.scaleRead(st, H);
    ok('balança: a faixa sempre contém o mínimo escondido e é estreita (≤ 10%)', r.lo <= H.floor && H.floor <= r.hi && (r.hi - r.lo) <= H.floor * 0.1 + 1);
    let caughtAt = 0; for (let k = 1; k <= 12 && !caughtAt; k++) { const Hk = G.haggleStart(st, 1, stall.goods[0]); if (G.scaleNotice(st, Hk).caught) caughtAt = k; }
    ok(`balança: o risco não zera ao reabrir a pechincha (pego na ${caughtAt}ª oferta) e a banca fecha até amanhã`, caughtAt > 0 && G.feiraBanned(st, 1) && G.haggleStart(st, 1, stall.goods[0]).banned && G.regionState(st, 'feira').did.scale[H.key] === caughtAt); }

  // ---------- Mortalha ----------
  { const st = mk(); G.toolAdd(st.hero, 'mortalha', 2); const R0 = G.REGION;
    const w = G.shroudWear(st);
    ok('mortalha: andando, quem dorme não acorda (0) e quem anda só nota a 160; correndo, vale o raio de quem corre', w.ok && w.left === 1 && G.shroudWake(st, false) === 0 && G.shroudSee(st, false) === 160 && G.shroudWake(st, true) === R0.WAKE_RUN && G.shroudSee(st, true) === R0.SEE);
    ok('vestir de novo na mesma visita é recusado', !G.shroudWear(st).ok && G.toolN(st.hero, 'mortalha') === 1);
    const foe = Object.assign({}, rival, { region: 'necropole' }); const { B } = fight(st, foe); G.applyFightResult(st, B, foe, 'win');
    ok('lutar na Necrópole rasga a mortalha (os raios voltam ao normal)', !G.shroudOn(st) && G.shroudWake(st, false) === R0.WAKE); }

  // ---------- Calendário da Anciã ----------
  { const st = mk(); st.hero.mats.presa = 2; st.world.day = 9;
    ok('calendário: a Anciã cobra ouro + 2 presas', G.buyCalendar(st).ok && G.toolN(st.hero, 'calendario') === 1 && !st.hero.mats.presa);
    const n0 = G.moonNow(st).n, a = G.moonShiftTry(st, 1), b = G.moonShiftTry(st, -1);
    ok('girar a lua adianta um dia para o mundo e só uma vez por semana', a.ok && G.moonNow(st).n === (n0 + 1) % G.MOON_LEN && !b.ok && /dia 15/.test(b.why), b);
    st.world.day = 15; ok('na semana seguinte gira de novo (e volta)', G.moonShiftTry(st, -1).ok && G.moonNow(st).n === G.moonPhase(15).n);
    // a véspera da cheia vira cheia: a Aldeia dos Uivos vira lobo um dia antes
    const s2 = mk(); G.toolAdd(s2.hero, 'calendario'); s2.world.time = 22; let d = 1; while (G.daysToMoon(d, 'cheia') !== 1) d++; s2.world.day = d;
    const before = G.wolfNight(s2); G.moonShiftTry(s2, 1);
    ok('na véspera da cheia, adiantar a lua faz os lobos saírem hoje', !before && G.wolfNight(s2)); }

  // ---------- Ampulheta de Esporos ----------
  { const st = mk(); st.hero.mats.po_fada = 3;
    ok('ampulheta: a fada troca por 3 Pós de Fada', G.buyHourglass(st).ok && G.toolN(st.hero, 'ampulheta') === 1 && !st.hero.mats.po_fada);
    ok('só pergunta na derrota, e não nas Provas de Gorkhal', G.hourglassReady(st, rival, 'lose').ok && !G.hourglassReady(st, rival, 'win').ok && !G.hourglassReady(st, Object.assign({}, rival, { trial: 'x' }), 'lose').ok);
    const g0 = st.hero.gold, t0 = st.world.day * 24 + st.world.time, hp0 = st.hero.hp, r = G.hourglassTurn(st, rival);
    ok('virar: 24 horas passam, nada de ouro perdido, e não gira de novo na semana', r.ok && st.world.day * 24 + st.world.time - t0 === 24 && st.hero.gold === g0 && !G.hourglassReady(st, rival, 'lose').ok);
    ok('o dia do Vale não cura (as 24 horas são de luta, sem descanso)', st.hero.hp === hp0 || hp0 == null, { hp0, hp: st.hero.hp });
    const s3 = mk(); G.toolAdd(s3.hero, 'ampulheta'); G.regionState(s3, 'recife').v.stake = 300; const g3 = s3.hero.gold;
    ok('na aposta do convés (Recife) a aposta volta', G.hourglassTurn(s3, Object.assign({}, rival, { role: 'wager' })).refund === 300 && s3.hero.gold === g3 + 300);
    ok('a cena de luta pergunta antes de gravar a bolsa e a derrota, e a subregião aceita "rewind"', /hourglassReady\(state, P\.foe, B\.result\)[\s\S]{0,200}hourglassAsk\(\); return;[\s\S]{0,60}commitResult\(\)/.test(rd('src/scenes/combat.js')) && /what === 'rewind'/.test(rd('src/scenes/region.js'))); }

  // ---------- Caixa de Gelo ----------
  { const st = mk(8); st.world.city = 'porto'; G.toolAdd(st.hero, 'caixa_gelo');
    const acc = G.cqAccept(st, 'po_peixe'); const r = G.cqOf(st, 'po_peixe');
    ok('Caixa de Gelo: prazo novo de pedido ganha um dia', acc && r && r.dl === st.world.day + 1 + 1, r);
    const road = { id: 'bandido_teste', name: 'Bandido', road: true };     // luta fora da arena (na arena a carga nunca se perde)
    const lost = G.cqLose(st, road);
    ok('cair numa luta fora da arena não estraga a carga (o pedido continua)', lost.some(x => x.id === 'po_peixe' && x.kept) && !G.cqOf(st, 'po_peixe').x);
    delete st.hero.tools.caixa_gelo; const lost2 = G.cqLose(st, road);
    ok('sem a caixa, a carga se perde como antes', lost2.some(x => x.id === 'po_peixe' && x.lost) && G.cqOf(st, 'po_peixe').x === 1); }

  // ---------- Pergaminho do Abade ----------
  { const st = mk(10); const h = st.hero, tree = D.styles[h.styleId].tree; h.styleNodes = []; h.stylePoints = 10; G.learnNode(h, tree[0].id); G.learnNode(h, tree[1].id);
    ok('copista: só para quem já meditou', !G.copyScrollCheck(st).ok);
    G.regionKeep(st, 'mosteiro').med = 1; const c1 = G.copyScroll(st), c2 = G.copyScroll(st);
    ok('copista: um pergaminho por dia, pelo preço do nível', c1.ok && c1.price === G.SCROLL.PRICE(10) && !c2.ok && G.toolN(h, 'pergaminho') === 1);
    const p0 = h.stylePoints;
    ok('esquecer: só a técnica de cima do estilo', !G.forgetCheck(h, tree[0].id).ok && G.forgetCheck(h, tree[1].id).ok);
    const f = G.forgetNode(h, tree[1].id);
    ok('esquecer devolve os pontos, queima o pergaminho e tira a técnica do que está equipado', f.ok && h.stylePoints === p0 + tree[1].cost && !h.styleNodes.includes(tree[1].id) && !G.toolN(h, 'pergaminho') && (h.loadout || []).every(id => G.knownSkills(h).includes(id))); }

  // ---------- Mercadoria quente + Saco de Fundo Falso ----------
  { const st = mk(20); let got = null; const W = G.stealWindow(st, 1); got = G.stealTry(st, 1, (W.a + W.b) / 2);
    ok('roubo bem-sucedido: a peça fica quente por 3 dias', got.ok && !got.caught && got.hot && got.hot.length && G.isHot(st, got.hot[0]));
    const id = got.hot[0], later = JSON.parse(JSON.stringify(st)); later.world.day += 3; ok('esfria sozinha depois de 3 dias', !G.isHot(later, id) && G.isHot(st, id));
    ok('sem estrela no mural, ninguém revista', G.gateSearch(st) === null);
    st.hero.bounty = 1; G.toolAdd(st.hero, 'saco'); const s1 = G.gateSearch(st);
    ok('com o Saco, a peça mais valiosa passa escondida', s1.hidden === id && !s1.found.length && st.hero.bag.includes(id));
    delete st.hero.tools.saco; const s2 = G.gateSearch(st);
    ok('sem o Saco, a revista confisca a peça quente', s2.found.includes(id) && !st.hero.bag.includes(id));
    const s4 = mk(20); s4.hero.bag.push('w_sword_2'); s4.hero.hot = [{ id: 'w_sword_2', d: s4.world.day + 2 }];
    const cp = G.coolPrice('w_sword_2'), g4 = s4.hero.gold;
    ok('o Receptador esfria por 25% do preço', G.coolItem(s4, 'w_sword_2').ok && s4.hero.gold === g4 - cp && !G.isHot(s4, 'w_sword_2'));
    s4.hero.hot = [{ id: 'w_sword_2', d: s4.world.day + 2 }]; const hs = G.hotSell(s4, 'w_sword_2');
    ok('vender quente numa cidade: +1 estrela (no máximo 3)', hs.hot && s4.hero.bounty === 1);
    ok('a venda na cidade pergunta antes e o portão revista ao chegar (conta feita na entrada, gravada)', /hotSell\(Run\.state, id\)/.test(rd('src/ui/panels.js')) && /const search = Game\.gateSearch \? Game\.gateSearch\(state\)/.test(rd('src/scenes/plaza.js'))); }

  // ---------- save ----------
  { const st = mk(); st.hero.tools = { saco: 1, mortalha: 9, nada: 2, balanca: -1, pergaminho: 2 }; st.hero.toolWeek = { cal: 3, amp: 'x' }; st.hero.gunEmpty = 1;
    st.hero.hot = [{ id: 'w_sword_1', d: 12 }, { id: 'inexistente', d: 3 }, null]; st.world.moonShift = 3;
    const b = G.sanitize(JSON.parse(JSON.stringify(st)));
    ok('save: ferramentas válidas ficam (com teto), lixo sai', JSON.stringify(b.hero.tools) === JSON.stringify({ saco: 1, mortalha: 3, pergaminho: 2 }), b.hero.tools);
    ok('save: semana das ferramentas, pistola vazia, peças quentes e a lua girada sobrevivem', b.hero.toolWeek.cal === 3 && b.hero.toolWeek.amp === undefined && b.hero.gunEmpty === 1 && b.hero.hot.length === 1 && b.world.moonShift === 3);
    const old = mk(); delete old.hero.tools; delete old.hero.hot; delete old.world.moonShift; const b2 = G.sanitize(JSON.parse(JSON.stringify(old)));
    ok('save antigo (sem nada disso) carrega com tudo vazio', JSON.stringify(b2.hero.tools) === '{}' && Array.isArray(b2.hero.hot) && !b2.world.moonShift && G.moonNow(b2).n === G.moonPhase(b2.world.day).n);
    st.world.moonShift = 99; ok('save: lua girada fora do ciclo é descartada', !G.sanitize(JSON.parse(JSON.stringify(st))).world.moonShift); }

  // ---------- telas e sons (texto dos arquivos) ----------
  const man = (() => { const sb = {}; new Function('window', rd('src/data/audio-manifest.js'))(sb); return sb.AoB.AudioManifest; })(), md = rd('AUDIO.md'), au = rd('src/core/audio.js');
  const evs = ['pistol_shot', 'pistol_click', 'mirror_chime', 'cloth_tear', 'hourglass', 'page_turn', 'scale_tick', 'bag_rummage'];
  ok('8 sons gravados novos, 2–3 variações cada, todos com arquivo e linha no AUDIO.md', evs.every(e => man[e] && man[e].files.length >= 2 && man[e].files.every(f => fs.existsSync(path.join(__dirname, '..', 'assets', 'audio', f + '.mp3')) && new RegExp('\\| `' + f + '\\.mp3` \\| (Mixkit|Freesound) \\|').test(md))));
  ok('legendas para o tiro, o estalo, o espelho, o pano, a ampulheta e a revista', ['pistol_shot', 'pistol_click', 'mirror_chime', 'cloth_tear', 'hourglass', 'bag_rummage'].every(e => new RegExp(e + ": '\\[").test(au)));
  const reg = rd('src/scenes/region.js'), ui = rd('src/ui/regions.js');
  ok('Necrópole: acordar e notar usam a mortalha; correr rasga; o herói fica meio apagado', /Game\.shroudWake\(state, running\)/.test(reg) && /Game\.shroudSee\(state, running\)/.test(reg) && /shroudTear\(state, 'correu'\)/.test(reg) && /p === hero && shrouded/.test(reg));
  // numa cena de lado não dá para contornar ninguém: de Mortalha, o morto de pé desconfia antes de atacar (medido no navegador:
  // atravessar andando de dia e de noite = 0 lutas; parar ao lado de um acordado = luta em ~3,4 s; sem ela, ~1,9 s)
  ok('Mortalha: o acordado desconfia por SUSPECT s (mais que os ~1,5 s de passar andando) e o clique longe não corre de mortalha', G.SHROUD.SUSPECT > (2 * G.SHROUD.SEE) / 210 && /veiled && !f\.alarmed/.test(reg) && /f\.sus = \(f\.sus \|\| 0\) \+ dt\) < Game\.SHROUD\.SUSPECT/.test(reg) && /autoRun = \(\) => !Rd\.calm && !\(id === 'necropole' && Game\.shroudOn\(state\)\)/.test(reg));
  ok('pechincha com a balança, calendário da Anciã, ampulheta da fada, copista do salão, esfriar no Receptador', /scaleNotice\(state, H\)/.test(ui) && /moonShiftTry\(state, dir\)/.test(ui) && /buyHourglass\(state\)/.test(ui) && /copyScroll\(state\)/.test(ui) && /coolItem\(state, x\.id\)/.test(ui));
  ok('Mestre de Estilos: "Esquecer" na última técnica (com pergaminho); Inventário mostra as ferramentas; guia tem a página', /forgetNode\(hero, n\.id\)/.test(rd('src/ui/sheet.js')) && /renderTools\(\)/.test(rd('src/ui/inventory.js')) && /id: 'ferramentas'/.test(ui));
  const sc = rd('src/scenes/combat.js');
  ok('luta: tiro com clarão e fumaça, estalo na chuva, espelho e sol com efeito próprio; chuva e covil chegam ao motor', /function gunEvent/.test(sc) && /ev\.misfire/.test(sc) && /ev\.id === 'mascara_espelho'/.test(sc) && /ev\.id === 'espelho_solar'/.test(sc) && /rain: \(state\.world \|\| \{\}\)\.weather === 'rain' && !P\.foe\.cave, indoor: !!P\.foe\.cave/.test(sc));
  ok('pistola desenhada no coldre (fica depois do tiro) e bala reta no voo', /k === 'pistola'/.test(rd('src/render/body.js')) && /this\.equip\.thr !== 'pistola'/.test(rd('src/render/body.js')) && /q\.kind === 'pistola'/.test(rd('src/render/fx.js')));
  // a pistola sai do coldre só durante o gesto de mirar: ligada ao próprio gesto (não a um relógio à parte, que acabava antes do tiro
  // quando a cena ia mais devagar — visto na foto: o clarão saía da espada); o clarão nasce na boca do cano ('tip')
  const gl = rd('src/render/gladiator.js'), bd = rd('src/render/body.js');
  ok('pistola na mão: gesto "aim", desenho próprio, coldre vazio enquanto mira, clarão na boca do cano', /\baim: \{/.test(gl) && /gunInHand\(\) \{ return this\.equip\.thr === 'pistola' && this\.state === 'swing'/.test(gl) && /if \(this\.gunInHand\(\)\) return this\._pistol\(/.test(gl) && /gunInHand && this\.gunInHand\(\)\) return;/.test(bd) && /p\.attack\('aim'/.test(sc) && /p\.anchor\('tip', 1\)/.test(sc) && !/gunOut/.test(gl + bd + sc));
  // celular deitado (até 460 px de altura): a coluna do boneco não cabe as ferramentas (medido: passavam 55 px da janela a 844×390)
  const css = rd('css/game.css'), inv = rd('src/ui/inventory.js');
  ok('Inventário no celular: as ferramentas vão para o painel de detalhe (e só lá)', /\.inv__tools--detail \{ display: none; \}/.test(css) && /\.inv__left > \.inv__tools \{ display: none; \} \.inv__tools--detail \{ display: flex;/.test(css) && /inv__tools inv__tools--detail/.test(inv) && /renderTools\(\); renderDetail\(\)/.test(inv));
});

section('árvore do Morto-Vivo (Pontos de Cova)', () => {
  // pedido do usuário: as vertentes com árvores próprias, a do zumbi primeiro. 13 nós em rede 5 × 3, uma coroa só, pontos do nível
  const S = D.subs.zumbi, N = S.nodes, P = S.points, byId = Object.fromEntries(N.map(n => [n.id, n]));
  ok('13 nós, posições únicas na rede 5 × 3, a Mordida sozinha na coluna 0', N.length === 13 && new Set(N.map(n => n.col + ':' + n.row)).size === 13 && N.every(n => n.col >= 0 && n.col <= 4 && n.row >= 0 && n.row <= 2)
    && N.filter(n => !n.req.length).map(n => n.id).join() === 'zb_1' && byId.zb_1.col === 0);
  ok('cada nó pede um nó da própria árvore numa coluna anterior; técnicas e ícones existem', N.every(n => n.req.every(r => byId[r] && byId[r].col < n.col) && (!n.skill || D.skills[n.skill]) && (n.skill || n.desc) && iconNames.has(n.icon) && D.linNodes[n.id] === n && n.sub === 'zumbi'));
  ok('3 coroas na coluna 4 (3 pontos cada); a árvore custa 25 e, com uma coroa, 19', N.filter(n => n.crown).length === 3 && N.filter(n => n.crown).every(n => n.col === 4 && n.cost === 3) && N.reduce((a, n) => a + n.cost, 0) === 25);
  ok('as técnicas novas usam estados que existem (Horda e Sem Braço com desenho e texto)', ['z_moan', 'z_burst', 'z_arm', 'z_feign', 'z_horde', 'z_devour'].every(id => D.skills[id] && D.skills[id].desc && D.skills[id].status.every(x => D.statuses[x.id]))
    && ['horde', 'armless'].every(id => D.statuses[id] && iconNames.has(D.statuses[id].icon) && D.statuses[id].desc));
  const mk = (lv = 16) => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.hero.level = lv; st.hero.lineage = 'sangue'; st.hero.linPoints = 0; st.world.time = 22; G.grantSub(st, 'zumbi'); return st; };
  let st = mk(16); const h = st.hero;
  ok('Pontos de Cova: 3 no rito, +1 a cada 4 níveis (40: 9, 75: 17), mais o bônus do Rei', G.subPoints(h) === 3 && G.subPoints(Object.assign({}, h, { level: 40 })) === 9 && G.subPoints(Object.assign({}, h, { level: 75 })) === 17 && G.subPoints(Object.assign({}, h, { level: 75, subBonus: 2 })) === 19);
  ok('despertar o Morto-Vivo não mexe nos pontos de linhagem (os Pontos de Cova são outros)', h.linPoints === 0 && G.subLeft(h) === 3);
  ok('nó ligado primeiro: o Gemido pede a Mordida', G.linNodeState(h, 'zb_gemido') === 'locked' && G.linNodeState(h, 'zb_1') === 'available');
  G.learnLinNode(h, 'zb_1'); G.learnLinNode(h, 'zb_gemido'); G.learnLinNode(h, 'zb_braco');
  ok('3 nós de 1 ponto gastam os 3 Pontos de Cova, sem tocar nos de linhagem; a técnica entra na barra', h.linPoints === 0 && G.subLeft(h) === 0 && G.linNodeState(h, 'zb_2') === 'poor' && h.loadout.includes('z_moan') && h.loadout.includes('z_arm'));
  ok('atalho: o Fingir de Morto abre o Estouro e o Devorar (cada nó pede UM dos ligados)', byId.zb_estouro.req.includes('zb_fingir') && byId.zb_devorar.req.includes('zb_fingir'));
  st = mk(75); const k = st.hero; st.hero.subBonus = 2; st.hero.king = { beaten: 1 };    // 75 + a bênção do Rei (a árvore inteira abre): 19, com uma coroa
  for (const id of ['zb_1', 'zb_gemido', 'zb_3', 'zb_braco']) G.learnLinNode(k, id);
  ok(`coroa: fechada com menos de ${P.crownAt} gastos, e o motivo diz quanto falta`, G.linNodeState(k, 'zb_peste') === 'locked' && /pede 12 pontos gastos/.test(G.subNodeLock(k, byId.zb_peste)));
  for (const id of ['zb_fingir', 'zb_estouro', 'zb_semdor', 'zb_2', 'zb_horda', 'zb_devorar']) G.learnLinNode(k, id);
  const spent = G.subSpent(k);
  ok('com 12 ou mais gastos, as três coroas abrem', spent >= 12 && ['zb_peste', 'zb_carne', 'zb_rei'].every(id => G.linNodeState(k, id) === 'available'), spent);
  G.learnLinNode(k, 'zb_rei');
  ok('uma coroa só: depois do Rei da Cova, as outras duas fecham e dizem por quê', G.linNodeState(k, 'zb_peste') === 'locked' && /Uma coroa só/.test(G.subNodeLock(k, byId.zb_carne)) && !G.learnLinNode(k, 'zb_carne'));
  ok('Reenterrar: pede 2 Terras de Cova', !G.canRebury(k).ok && /Terra/.test(G.canRebury(k).why));
  k.mats.terra_cova = 3; const sk0 = k.loadout.length;
  ok('Reenterrar: cobra 2 Terras, a árvore volta inteira e as técnicas dela saem da barra', G.rebury(k) && k.mats.terra_cova === 1 && G.subSpent(k) === 0 && !k.linNodes.some(id => D.linNodes[id].sub === 'zumbi') && !k.loadout.some(x => x.startsWith('z_')) && k.loadout.length < sk0);
  st = mk(30); G.learnLinNode(st.hero, 'zb_1'); const lp0 = st.hero.linPoints; G.dropSub(st.hero);
  ok('largar o Morto-Vivo não devolve pontos de linhagem (não foram gastos) e tira a Mordida da barra', st.hero.linPoints === lp0 && !st.hero.sub && !st.hero.loadout.includes('z_bite'));
  // save: o Morto-Vivo de antes (nós pagos com pontos de linhagem) recebe os pontos de volta e mantém os nós
  const old = mk(18); old.hero.linNodes = ['sg_1', 'zb_1', 'zb_2', 'zb_3']; old.hero.linPoints = 1; old.v = 3;
  const viaSan = G.sanitize(JSON.parse(JSON.stringify(old)));
  ok('save v3 → v4 (sanitize direto): os 7 pontos de linhagem dos 3 nós voltam e os nós ficam', viaSan.v === AoB.SAVE_VERSION && viaSan.hero.linPoints === 8 && ['zb_1', 'zb_2', 'zb_3'].every(id => viaSan.hero.linNodes.includes(id)));
  const mig = G.migrateCova(JSON.parse(JSON.stringify(old))), viaMig = G.sanitize(mig);
  ok('save v3 → v4 pela migração do Save: devolve uma vez só (sem pagar em dobro no sanitize)', mig.v === 4 && viaMig.hero.linPoints === 8 && /MIGRATIONS\[3\] = Game\.migrateCova/.test(fs.readFileSync(path.join(__dirname, '..', 'src/game/sublineages.js'), 'utf8')));
  ok('Morto-Vivo antigo no nível 18: 4 de Cova gastos de 3 — os nós ficam, só não entra nó novo', G.subLeft(viaSan.hero) === -1 && G.linNodeState(viaSan.hero, 'zb_braco') === 'poor' && G.linNodeState(viaSan.hero, 'zb_1') === 'learned');
  const vamp = mk(20); vamp.hero.sub = null; vamp.hero.linNodes = ['sg_1']; vamp.hero.linPoints = 2; vamp.v = 3;
  ok('save v3 de quem não é Morto-Vivo: nada muda', G.sanitize(JSON.parse(JSON.stringify(vamp))).hero.linPoints === 2);
  ok('save: bônus de Cova guardado e limitado', G.sanitize(JSON.parse(JSON.stringify(Object.assign(mk(20), { v: 4 }), (k2, v) => k2 === 'subBonus' ? 99 : v))).hero.subBonus === 9 || (s2 => { s2.hero.subBonus = 99; return G.sanitize(s2).hero.subBonus === 9; })(JSON.parse(JSON.stringify(mk(20)))));

  // ---- em luta ----
  const Z = G.ITEM_RULES.sl_zumbi;
  const duel = (nodes, o = {}) => {
    const s1 = mk(o.lv || 40); s1.hero.linNodes = nodes.slice(); s1.hero.loadout = o.loadout || [];
    const foe = Object.assign({}, D.rivals.thalion, { id: 'tz_' + nodes.length, bag: o.bag || {} });
    const B = C.create({ hero: G.fighterFromHero(s1.hero), foe: G.fighterFromFoe(foe), seed: o.seed || 7, foeDef: foe }); B.out = [];
    return B;
  };
  const plague = (B, f, n) => { for (let i = 0; i < n; i++) B.addStatus(f, 'plague', 4, { src: B.p }); return f.status.plague.stacks; };
  let B = duel(['zb_1']);
  ok('Estouro: sem Praga no alvo não sai (e diz por quê)', (B.p.cd = {}, B.p.mp = 99, !C.skillLegal(B, B.p, 'z_burst').ok && /Praga/.test(C.skillLegal(B, B.p, 'z_burst').why)));
  plague(B, B.e, 3); const hp0 = B.e.hp; Z.onHit({ B, f: B.p, t: B.e, dmg: 5, skill: D.skills.z_burst });
  ok('Estouro: colhe as 3 camadas — 21% da vida máxima e a Praga some', !B.e.status.plague && Math.abs((hp0 - B.e.hp) - Math.round(B.e.d.hpMax * 0.21 * B.p.dmgMul)) <= 1, [hp0 - B.e.hp, B.e.d.hpMax]);
  B = duel([]); B.e.hp = Math.round(B.e.d.hpMax * 0.5); B.p.mp = 99; B.p.cd = {};
  ok('Devorar: acima de 25% não sai; abaixo, sai', !C.skillLegal(B, B.p, 'z_devour').ok && /25%/.test(C.skillLegal(B, B.p, 'z_devour').why) && (B.e.hp = Math.round(B.e.d.hpMax * 0.2), B.p.pos = B.e.pos - 1, C.skillLegal(B, B.p, 'z_devour').ok));
  // a cura de quem mata come antes do fim e não passa pelo corte de cura do morto (healMul −50%)
  B = duel(['zb_devorar']); B.e.hp = 1; B.p.hp = Math.round(B.p.d.hpMax * 0.4); const ph = B.p.hp; B.p.mp = 99; B.p.cd = {}; B.p.pos = B.e.pos - 1; B.p.d.acc = 999; B.waiting = true; B.turnStarted = true; B.turnOf = 'p';
  const evD = C.act(B, { type: 'skill', id: 'z_devour' });
  ok('Devorar que mata: cura 30% da vida inteira (sem o corte do morto) antes do fim da luta', B.result === 'win' && B.p.hp - ph === Math.round(B.p.d.hpMax * 0.3) && evD.findIndex(e => e.t === 'heal') < evD.findIndex(e => e.t === 'end'), [B.p.hp - ph, B.result]);
  B = duel([]); B.addStatus(B.e, 'horde', 3, { src: B.p }); const he = B.e.hp; B.turnOf = 'e'; B.turnStarted = false; C.advance(B);
  ok('Horda: no começo do turno do alvo, morde (3% da vida) e deixa uma camada de Praga', B.e.status.plague && B.e.status.plague.stacks >= 1 && he - B.e.hp >= Math.round(B.e.d.hpMax * 0.03) - 1);
  B = duel([]); B.addStatus(B.e, 'root', 2, { src: B.p }); B.p.pos = 0; B.e.pos = 9; const pe = B.e.pos; B.turnOf = 'e'; B.turnStarted = false; C.advance(B);
  ok('Mão da Cova consertada: Enraizar de 2 ainda prende no primeiro turno do alvo (com 1 a raiz sumia antes dele andar)', D.skills.z_grasp.status.find(x => x.id === 'root').turns === 2 && B.e.pos === pe);
  B = duel(['zb_semdor']); const stunOk = B.addStatus(B.p, 'stun', 1, { src: B.e }), fearOk = B.addStatus(B.p, 'fear', 2, { src: B.e }), slowOk = B.addStatus(B.p, 'slow', 2, { src: B.e });
  ok('Sem Dor: Atordoado e Apavorado não pegam (Lento pega); golpe de arma tira 10% menos', !stunOk && !fearOk && slowOk && Z.onTakeHit({ B, f: B.p, a: B.e, dmg: 100, o: { skill: { id: 'strike', mult: 1 } } }) === 90 && Z.onTakeHit({ B, f: B.p, a: B.e, dmg: 100, o: { skill: D.skills.fireball } }) === 100);
  B = duel(['zb_carne']); plague(B, B.e, 2);
  const saves = [0, 1, 2].map(() => !!Z.onLethal({ B, f: B.p, a: B.e }));
  ok('Carne que Não Cai: um golpe mortal segurado por camada de Praga no oponente (2 camadas: 2 vezes)', saves.join() === 'true,true,false');
  B = duel(['zb_peste']); B.addStatus(B.e, 'plague', 4, { src: B.p });
  ok('Peste Andante: a Praga do morto dura 2 turnos a mais', B.e.status.plague.turns === 6);
  B = duel(['zb_peste'], { bag: { pot_hp_s: 2 } }); plague(B, B.e, 3); const opt = C.options(B, B.e).find(x => x.type === 'item' && x.id === 'pot_hp_s');
  ok('Peste Andante: com 3 camadas o vivo não bebe poção de vida (e o botão diz por quê)', opt && !opt.ok && /Peste Andante/.test(opt.why));
  B = duel(['zb_rei']); C.begin(B);
  ok('Rei da Cova: a luta começa com o oponente Enraizado; carniçal e afogado deixam o rei passar (vulto não é morto)', B.e.status.root && B.e.status.root.turns === 2 && G.deadSpare(Object.assign({}, mk(40).hero, { linNodes: ['zb_rei'] }), 'carnical') && !G.deadSpare(Object.assign({}, mk(40).hero, { linNodes: ['zb_rei'] }), 'vulto'));
  B = duel([]); B.p.mp = 99; B.p.cd = {}; B.waiting = true; B.turnStarted = true; B.turnOf = 'p'; C.act(B, { type: 'skill', id: 'z_feign' });
  ok('Fingir de Morto: esquiva o próximo ataque e guarda o crítico que passa pela guarda', B.p.status.evade && B.p.flags.sureCrit === true);
  B = duel([]); B.p.mp = 99; B.p.cd = {}; B.p.pos = 2; B.e.pos = 5; B.waiting = true; B.turnStarted = true; B.turnOf = 'p'; C.act(B, { type: 'skill', id: 'z_arm' });
  ok('Braço Solto: depois do arremesso, Sem Braço — a arma bate 30% mais fraca', B.p.status.armless && Z.modDamage({ B, f: B.p, t: B.e, skill: { id: 'strike', mult: 1 } }) === 0.7 && Z.modDamage({ B, f: B.p, t: B.e, skill: D.skills.z_moan }) === 1);
  B = duel([]); plague(B, B.e, 1); B.addStatus(B.e, 'stun', 0); Z.onHit({ B, f: B.p, t: B.e, dmg: 0, skill: D.skills.z_arm });
  ok('Braço Solto atordoa quem já tem Praga; Gemido piora a Praga de quem já tem', B.e.status.stun && (Z.onHit({ B, f: B.p, t: B.e, dmg: 0, skill: D.skills.z_moan }), B.e.status.plague.stacks === 2));
  // Gemido puxa em vez de Apavorar: com Medo o alvo recuava sozinho e o zumbi gastava o turno seguinte para voltar a colar
  B = duel([]); B.p.mp = 99; B.p.cd = {}; B.p.pos = 0; B.e.pos = 4; B.waiting = true; B.turnStarted = true; B.turnOf = 'p'; const gev = C.act(B, { type: 'skill', id: 'z_moan' });
  ok('Gemido puxa o vivo até colar e não Apavora (o Medo fazia o alvo fugir da Mordida)', Math.abs(B.e.pos - B.p.pos) === 1 && !B.e.status.fear && D.skills.z_moan.pull && !D.skills.z_moan.status.length && gev.some(e => e.t === 'ench' && e.id === 'gemido'), [B.p.pos, B.e.pos]);
  // a IA: com 1 camada o Estouro rende pouco e apaga o bônus da Fome Sem Fim — espera 2; com 3 é o golpe da vez (bot: Praga 39% → 44% no nível 40)
  const aiPick = (stacks, id, d) => { let n = 0; for (let sd = 1; sd <= 40; sd++) { const b = duel(['zb_1', 'zb_gemido', 'zb_estouro'], { loadout: [id], seed: sd }); b.p.ai = 'duelista'; b.p.mp = 99; b.p.cd = {}; b.p.pos = 3; b.e.pos = 3 + d; if (stacks) plague(b, b.e, stacks); if (G.AI.choose(b, b.p).id === id) n++; } return n; };
  const one = aiPick(1, 'z_burst', 1), three = aiPick(3, 'z_burst', 1), far = aiPick(0, 'z_moan', 4);
  // de longe, puxar e andar empatam no peso de sempre do Poço de Gravidade (62): o Gemido sai em boa parte das vezes, não em todas
  ok('IA: o Estouro espera 2 camadas e, com 3, quase sempre sai; o Gemido sai de longe', one <= 8 && three >= 32 && far >= 10, [one, three, far]);
  // a tela: rede 5 × 3 com coroas, Pontos de Cova, Reenterrar e o motivo da coroa; guia com os números dos dados; a cena da luta desenha o que é do zumbi
  const rdz = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), lui = rdz('src/ui/lineage.js'), csc = rdz('src/scenes/combat.js');
  ok('tela e guia da árvore: rede larga, coroa com motivo, Reenterrar, guia "Árvore do"; luta com Gemido, Estouro e dano de Praga/Horda próprios',
    /function ownTree/.test(lui) && /lin-web--wide/.test(lui) && /Game\.ownNodeLock\(hero, n\)/.test(lui) && /Game\.rebury\(hero\)/.test(lui) && /Árvore do \$\{S\.name\}/.test(lui)
    && /gemido\(ev\)/.test(csc) && /estouro\(ev\)/.test(csc) && /ev\.kind === 'plague' \|\| ev\.kind === 'horde'/.test(csc) && /\.lin-node\.is-crown/.test(rdz('css/game.css')));
  // a IA (inimigos zumbis da etapa seguinte): Devorar é a prioridade quando abre; o Estouro sobe com as camadas
  ok('IA: técnicas do Morto-Vivo têm vez (Devorar abaixo de 25%, Estouro com Praga, Fingir de perto)', /sk\.below/.test(fs.readFileSync(path.join(__dirname, '..', 'src/game/ai.js'), 'utf8')) && /sk\.needsFoe/.test(fs.readFileSync(path.join(__dirname, '..', 'src/game/ai.js'), 'utf8')));
});

section('árvores sorteadas dos inimigos (zumbis e vampiros)', () => {
  const Z = D.subs.zumbi, S = D.lineages.sangue, node = (T, id) => T.nodes.find(n => n.id === id);
  // 1) o sorteio: raiz primeiro, cada nó pede um ligado já aprendido, uma coroa só e só com 12 gastos; teto nunca estourado
  let bad = [], crowns = 0, maxPts = 0;
  for (const kind of ['zumbi', 'sangue']) for (const lv of [1, 10, 30, 50, 66, 75]) for (let sd = 1; sd <= 60; sd++) {
    const T = kind === 'zumbi' ? Z : S, def = G.foeTree({ seed: sd }, { id: 'x' + sd, level: lv, skills: ['power_strike', 'h_cleave', 'deep_cut', 'shadow_step'], quickXp: 1, quickGold: 1 }, kind);
    const [low, top] = G.foeTreeRange(kind, lv), seen = [];
    let spent = 0, crownN = 0;
    for (const id of def.linNodes) { const n = node(T, id);
      if (n.req.length && !n.req.some(r => seen.includes(r))) bad.push(`${kind} ${lv}/${sd}: ${id} sem pré-requisito`);
      const crown = n.crown || id === 'sg_6'; if (crown) { crownN++; if (spent < (kind === 'zumbi' ? Z.points.crownAt - 3 : 7)) bad.push(`${kind} ${lv}/${sd}: coroa com ${spent}`); }
      seen.push(id); spent += n.cost; }
    if (def.linNodes[0] !== T.nodes[0].id) bad.push(`${kind} ${lv}/${sd}: não começa pela raiz`);
    if (spent !== def.treePts || spent > top || crownN > 1) bad.push(`${kind} ${lv}/${sd}: ${spent} pontos (teto ${top}), ${crownN} coroas`);
    if (spent < low - 1) bad.push(`${kind} ${lv}/${sd}: ${spent} abaixo do piso ${low}`);
    if (def.skills.length > 6 || !def.skills.includes(kind === 'zumbi' ? 'z_bite' : 'v_bite')) bad.push(`${kind} ${lv}/${sd}: barra ${def.skills}`);
    if (Math.abs(def.quickXp - (1 + 0.05 * spent)) > 0.002 || Math.abs(def.quickGold - (1 + 0.05 * spent)) > 0.002) bad.push(`${kind} ${lv}/${sd}: prêmio ${def.quickXp}`);
    crowns += crownN; maxPts = Math.max(maxPts, spent);
  }
  ok('sorteio: raiz primeiro, pré-requisitos, uma coroa (árvore de 12+ no zumbi / inteira no vampiro), teto, barra ≤ 6, +5% por ponto', !bad.length, bad.slice(0, 3).join(' / '));
  ok(`faixas: zumbi 75 chega a 13 e às vezes tem coroa; nível 10 = 1–2 (coroas vistas: ${crowns}, maior árvore: ${maxPts})`, crowns > 0 && maxPts >= 12 && G.foeTreeRange('zumbi', 10).join() === '1,2' && G.foeTreeRange('sangue', 60).join() === '3,7' && G.foeTreeRange('zumbi', 75).join() === '6,13');
  // 2) fileira favorita: legível (60% das escolhas na mesma fileira) — em média mais da metade dos nós fora da raiz está nela
  let favN = 0, allN = 0; for (let sd = 1; sd <= 80; sd++) { const d = G.foeTree({ seed: sd }, { id: 'f', level: 75, skills: [] }, 'zumbi'), row = Z.rows.indexOf(d.treeRow);
    d.linNodes.slice(1).forEach(id => { allN++; if (node(Z, id).row === row) favN++; }); }
  ok(`fileira favorita pesa (${(100 * favN / allN).toFixed(0)}% dos nós nela)`, favN / allN > 0.5);
  // 3) moradores e vampiros: o mesmo morador tem a mesma árvore em dias diferentes; a Rainha também tem; o Krag (rival do Sangue) também
  const st = bots.heroAt('danca', 40, 7); st.world.time = 22;
  const day = d => { st.world.day = d; return G.regionFoe(st, 'necropole', 3, 'morto', { charged: true }); };
  const a = day(2), b = day(9), v = G.nightVampires(st)[0], mw = G.subRiteFoe(st, 'zumbi'), kg = G.fighterFromFoe(D.rivals.krag);
  ok('mesmo morador, mesma árvore em dias diferentes (a semente é ele, não o dia)', a.id !== b.id && a.linNodes.join() === b.linNodes.join() && a.sub === 'zumbi' && a.treeKind === 'zumbi');
  ok('vampiro da rua, Morwen e Krag carregam a árvore', v.lineage === 'sangue' && v.linNodes.includes('sg_1') && mw.linNodes.includes('zb_1') && mw.treePts >= 1 && kg.linNodes.includes('sg_1') && kg.lineage === 'sangue' && !D.rivals.krag.linNodes);
  // 4) regras: a Praga não vem em dobro (cr_morto calado em quem tem a vertente); a Névoa só com o nó; o Conde (sem árvore) segue com a regra antiga
  const RU = G.ITEM_RULES; let added = 0; const fakeB = { rng: { chance: () => true }, addStatus: () => added++, heal: () => {}, emit: () => {}, text: () => {} };
  RU.cr_morto.onHit({ B: fakeB, f: { sub: 'zumbi' }, t: { hp: 10 }, dmg: 5 }); const zAdds = added; RU.cr_morto.onHit({ B: fakeB, f: { sub: null }, t: { hp: 10 }, dmg: 5 });
  ok('Praga: o morto com árvore não soma a regra da criatura (40%) à da vertente (35%)', zAdds === 0 && added === 1);
  const mist = (lin, nodes) => { const f = { lineage: lin, linNodes: nodes, flags: {}, side: 'e' }; let ev = 0; const B2 = Object.assign({}, fakeB, { addStatus: () => ev++ });
    RU.cr_vampiro.onLowHp({ B: B2, f }); RU.ln_sangue.onLowHp({ B: B2, f }); return ev; };
  ok('Névoa: só quem tem o nó (vampiro com árvore); o Conde sem árvore continua virando névoa', mist('sangue', ['sg_1']) === 0 && mist('sangue', ['sg_1', 'sg_3']) === 1 && mist(null, []) === 1);
  // 5) a luta: bots (herói com a IA duelista) contra moradores e vampiros — a árvore pesa, mas a luta segue vencível
  const winRate = (kind, lv) => { let w = 0; for (let sd = 1; sd <= 24; sd++) { const s2 = bots.heroAt(['danca', 'colosso', 'muralha'][sd % 3], lv, sd * 13 + 5); s2.world.day = sd; s2.world.time = 22;
    const def = kind === 'v' ? G.nightVampires(s2)[0] : G.regionFoe(s2, 'necropole', sd % 5, 'morto', { charged: true });
    const hf = G.fighterFromHero(s2.hero); hf.ai = 'duelista'; hf.hp = hf.d.hpMax; const B3 = C.create({ hero: hf, foe: G.fighterFromFoe(def), seed: sd * 97 + lv, foeDef: def }); B3.out = []; C.begin(B3); C.advance(B3);
    let g2 = 0; while (!B3.over && g2++ < 500) C.step(B3, G.AI.choose(B3, B3.p)); if (B3.result === 'win') w++; } return w / 24; };
  const rates = [winRate('v', 25), winRate('m', 25), winRate('v', 60), winRate('m', 60)];
  // medido com 180 lutas por linha (scratchpad): vampiro 72% / 46%, morto 79% / 69% nos níveis 25 / 60 — aqui 24, então faixa larga
  ok(`bots: lutas vencíveis e não de graça (vitórias ${rates.map(r => (100 * r).toFixed(0) + '%').join(' / ')})`, rates.every(r => r >= 0.25 && r <= 0.95));
  // 6) a tela: cartão do vampiro com os nós; legenda na luta; guia com a seção
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  ok('cartão, legenda e guia mostram a árvore do inimigo', /foeTreeBox\(d\)/.test(rd('src/scenes/plaza.js')) && /foeTreeLine\(P\.foe\)/.test(rd('src/scenes/combat.js')) && /Inimigos com árvore/.test(rd('src/ui/lineage.js')) && /o\.extra/.test(rd('src/core/ui.js')));
});

section('Rei da Cova (Zumberlênio): súditos, Luz da Vida e a cabeça que cai', () => {
  const hero = (lv, o = {}) => { const st = bots.heroAt('danca', lv, 11); st.world.time = 22; if (o.weapon) st.hero.equipment.weapon = o.weapon; if (o.ench) st.hero.enchants[st.hero.equipment.weapon] = o.ench;
    if (o.vamp) st.hero.lineage = 'sangue'; if (o.zumbi) { st.hero.lineage = 'sombras'; st.hero.sub = 'zumbi'; st.hero.linNodes = []; } if (o.bag) st.hero.inventory = Object.assign({}, o.bag); return st; };
  const duel = (lv, o = {}) => { const st = hero(lv, o), def = G.kingFoe(st), B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: o.seed || 5, foeDef: def });
    const ev = C.begin(B); B.ev0 = ev; return B; };
  const myTurn = (B, pos) => { if (pos) { B.p.pos = pos[0]; B.e.pos = pos[1]; } B.p.mp = 999; B.p.cd = {}; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; };
  const kTurn = B => { B.turnOf = 'e'; B.turnStarted = false; B.waiting = false; return C.advance(B); };
  // o oponente: nível 30 fixo, a árvore inteira (13 nós, as 3 coroas), as 8 técnicas do Morto-Vivo + as 3 dele
  const st0 = hero(40), K = G.kingFoe(st0);
  ok('Rei: nível 30, árvore inteira do Morto-Vivo e 11 técnicas (8 da árvore + Pente, Bafo, Coroa)', K.level === 30 && K.linNodes.length === D.subs.zumbi.nodes.length && ['zb_peste', 'zb_carne', 'zb_rei'].every(x => K.linNodes.includes(x)) && K.skills.length === 11 && ['k_comb', 'k_breath', 'k_crown'].every(x => K.skills.includes(x)), K.skills);
  ok('Súditos: 1 a cada 8 níveis acima do 30, até 3', [20, 30, 37, 38, 45, 46, 54, 90].map(G.kingMinions).join() === '0,0,0,1,1,2,3,3', [20, 30, 37, 38, 45, 46, 54, 90].map(G.kingMinions));
  // a arma dele é a do herói (a peça, o encantamento e a runa); mão nua vira soqueira de osso
  const sw = hero(40, { weapon: 'w_sword_2', ench: 'fogo' }); sw.hero.runes.w_sword_2 = { id: Object.keys(D.runes).find(r => D.runeCultures[D.runes[r].culture].slots.includes('weapon')), g: 1, w: 0 };
  const KW = G.kingFoe(sw), bare = hero(40); bare.hero.equipment.weapon = null;
  ok('Arma de osso: a mesma peça, o mesmo encantamento e a mesma runa da arma atual; mão nua vira soqueira de osso', KW.weapon === 'w_sword_2' && KW.enchant === 'fogo' && KW.runes.length === 1 && KW.runes[0].id === sw.hero.runes.w_sword_2.id && G.kingFoe(bare).weapon === 'w_fist_' + G.tierOf(30), [KW.weapon, KW.enchant, KW.runes]);
  // súdito: sai no começo (herói 54 → 3 na conta, um de cada vez), apanha o golpe de perto, deixa passar arremesso/feitiço/flecha
  let B = duel(54);
  ok('Súdito sai da terra no começo da luta (nível 54: 1 de pé, 3 na conta)', B.e.minion && B.e.minion.hp > 0 && B.ev0.some(e => e.t === 'minion' && e.what === 'rise') && B.e.minionCfg.n === 3);
  myTurn(B, [4, 5]); B.p.d.acc = 999; let kh = B.e.hp, mh = B.e.minion.hp; C.act(B, { type: 'strike', id: 'strike' });
  ok('Golpe de perto bate no súdito, não no Rei', B.e.hp === kh && (!B.e.minion || B.e.minion.hp < mh), [kh, B.e.hp, mh, B.e.minion && B.e.minion.hp]);
  B = duel(54); myTurn(B, [3, 5]); B.p.d.acc = 999; if (!B.p.skills.includes('fireball')) B.p.skills.push('fireball'); kh = B.e.hp; mh = B.e.minion.hp; C.act(B, { type: 'skill', id: 'fireball' });
  ok('Feitiço (a 2 casas, onde o golpe pararia no súdito) passa por cima e acerta o Rei', B.e.hp < kh && B.e.minion.hp === mh, [kh, B.e.hp]);
  B = duel(54); B.e.minion.hp = 1; myTurn(B, [4, 5]); B.p.d.acc = 999; let ev = C.act(B, { type: 'strike', id: 'strike' });
  ok('Súdito cai (evento)', !B.e.minion && ev.some(e => e.t === 'minion' && e.what === 'fall'));
  // a janela: no turno do Rei logo depois da queda nada sai (o herói ganha um turno com o Rei descoberto); no seguinte, sai o próximo
  B.e.d.acc = -999; ev = kTurn(B); const none = !ev.some(e => e.t === 'minion' && e.what === 'rise');
  myTurn(B, [4, 5]); C.act(B, { type: 'guard', id: 'guard' }); ev = kTurn(B);
  ok('…o próximo não sai no mesmo turno (janela de um turno com o Rei descoberto) e sai no seguinte (1 de cada vez)', none && ev.some(e => e.t === 'minion' && e.what === 'rise') && B.e.flags.minions === 2, [none, B.e.flags.minions]);
  B = duel(54); B.p.pos = 4; B.e.pos = 5; B.e.d.acc = -999; ev = kTurn(B);
  ok('Súdito morde no fim do turno do Rei', ev.some(e => e.t === 'minion' && e.what === 'bite') && ev.some(e => e.t === 'hit' && e.skill === 'sudito' || e.t === 'miss'));
  // Luz da Vida: beber poção (ou técnica de cura) acende; o próximo golpe do Rei volta para ele; some no fim do turno dele
  B = duel(30, { bag: { pot_hp_m: 3 } }); myTurn(B, [4, 5]); B.p.hp = Math.round(B.p.d.hpMax * 0.5); B.addStatus(B.p, 'plague', 4, { src: B.e }); C.act(B, { type: 'item', id: 'pot_hp_m' });
  ok('Luz da Vida: a poção acende a Luz e queima a Praga de quem bebeu', B.p.status.luz && !B.p.status.plague);
  let ph = B.p.hp; kh = B.e.hp; B.e.d.acc = 999; B.p.pos = 4; B.e.pos = 5; B.e.mind = null; ev = kTurn(B);
  ok('…o dano que o Rei tenta causar volta para ele (o herói não perde vida) e a Luz some no fim do turno dele', B.p.hp >= ph && B.e.hp < kh && ev.some(e => e.t === 'ench' && e.id === 'luz_volta') && !B.p.status.luz, [ph, B.p.hp, kh, B.e.hp]);
  const sm = Object.assign({}, D.skills.mend); B = duel(30); myTurn(B, [2, 7]); B.p.skills.push('mend'); B.p.hp = Math.round(B.p.d.hpMax * 0.5); C.act(B, { type: 'skill', id: 'mend' });
  ok('…a técnica de cura também acende; roubo de vida (Sede) não', B.p.status.luz && (B.removeStatus(B.p, 'luz'), B.heal(B.p, 10, 'sede'), !B.p.status.luz) && sm.kind === 'heal');
  B = duel(30, { vamp: true, bag: { pot_hp_m: 3 } }); myTurn(B, [2, 7]); B.p.hp = Math.round(B.p.d.hpMax * 0.5);
  const potOpt = C.options(B, B.p).find(x => x.type === 'item' && x.id === 'pot_hp_m');
  ok('Vampiro não bebe poção na frente do Rei (e diz por quê)', potOpt && !potOpt.ok && /vampiro/i.test(potOpt.why), potOpt);
  // Bafo Real: +2 camadas de Praga e Silêncio que ainda pega no próximo turno do herói
  B = duel(30); B.p.pos = 4; B.e.pos = 5; B.e.mp = 99; B.e.cd = {}; B.e.d.acc = 999; B.e.skills = ['k_breath']; B.e.ai = 'bruto'; B.e.mind = null; B.p.status = {}; ev = kTurn(B);
  ok('Bafo Real: +2 camadas de Praga e Silêncio que vale no próximo turno do herói', B.p.status.plague && B.p.status.plague.stacks === 2 && B.p.status.silence && ev.some(e => e.t === 'attack' && e.skill === 'k_breath'), [B.p.status.plague, B.p.status.silence, ev.filter(e => e.t === 'attack').map(e => e.skill)]);
  // a Praga dele pega no Morto-Vivo (imune), com metade da força
  B = duel(30, { zumbi: true }); const pz = B.addStatus(B.p, 'plague', 4, { src: B.e }), pw = B.p.status.plague && B.p.status.plague.power;
  const other = G.fighterFromFoe(G.regionFoe(st0, 'necropole', 1, 'morto')); const B2 = C.create({ hero: G.fighterFromHero(hero(30, { zumbi: true }).hero), foe: other, seed: 3 }); C.begin(B2);
  ok('Praga do Rei atravessa a imunidade do Morto-Vivo com metade da força (a de um morto comum não pega)', pz && pw === 0.01 && !B2.addStatus(B2.p, 'plague', 4, { src: B2.e }), [pz, pw]);
  // Perdeu a Cabeça (50%): sem cabeça (imune a Atordoar/Medo/Cegueira/Silêncio), Fúria, sem Bafo e sem Coroa, e mais um súdito
  B = duel(30); B.e.hp = Math.round(B.e.d.hpMax * 0.45); B.out = []; C.checkPhases(B); ev = B.out; B.out = null;
  ok('Perdeu a Cabeça: Sem Cabeça + Fúria, larga Bafo e Coroa e chama um súdito (mesmo no nível 30)', B.e.status.headless && B.e.status.fury && !B.e.skills.includes('k_breath') && !B.e.skills.includes('k_crown') && B.e.minion && B.e.flags.minionBonus === 1 && ev.some(e => e.t === 'phase'), B.e.skills);
  ok('…sem cabeça não é Atordoado nem Silenciado (Lento ainda pega)', !B.addStatus(B.e, 'stun', 1, { src: B.p }) && !B.addStatus(B.e, 'silence', 2, { src: B.p }) && B.addStatus(B.e, 'slow', 2, { src: B.p }));
  // Coroa Bumerangue: 2 golpes (ida e volta) e fica Exposto
  ok('Coroa Bumerangue: 2 a 6 casas, ida e volta, e deixa o Rei Exposto', D.skills.k_crown.hits === 2 && D.skills.k_crown.range.join() === '2,6' && D.skills.k_crown.selfAfter[0].id === 'exposed');
  ok('Pente de Costela limpa e dá Fúria; a IA penteia quando está cheio de coisa ruim', D.skills.k_comb.cleanse && D.skills.k_comb.self[0].id === 'fury' && (() => { const b = duel(30); b.e.cd = {}; b.e.mp = 99; b.e.skills = ['k_comb']; b.p.pos = 4; b.e.pos = 5; b.addStatus(b.e, 'slow', 3, { src: b.p }); b.addStatus(b.e, 'blind', 3, { src: b.p }); b.turnOf = 'e'; return G.AI.choose(b, b.e).id === 'k_comb'; })());
  ok('Técnicas do Rei são só dele (o herói não aprende)', ['k_comb', 'k_breath', 'k_crown'].every(x => D.skills[x].enemyOnly));
  // a bot (rei/sim.js no scratchpad): com cura (3 poções + Bênção) o herói nível 30 vence bem mais que sem — a cura é a arma
  const rate = (cure) => { let w = 0, n = 0; for (const style of ['danca', 'colosso', 'muralha']) for (let s = 1; s <= 8; s++) {
    const st = bots.heroAt(style, 30, s * 13 + 5); for (const k in st.hero.inventory) if (D.consumables[k] && D.consumables[k].use.heal) delete st.hero.inventory[k];
    st.hero.loadout = st.hero.loadout.filter(x => !(D.skills[x] && D.skills[x].kind === 'heal'));
    if (cure) { st.hero.inventory.pot_hp_m = 3; if (!st.hero.skills.includes('mend')) st.hero.skills.push('mend'); st.hero.loadout = ['mend'].concat(st.hero.loadout).slice(0, 6); }
    const def = G.kingFoe(st), hf = G.fighterFromHero(st.hero); hf.ai = 'duelista'; hf.hp = hf.d.hpMax; const b = C.create({ hero: hf, foe: G.fighterFromFoe(def), seed: s * 97 + 30, foeDef: def }); C.begin(b); C.advance(b);
    let g = 0; while (!b.over && g++ < 500) C.step(b, G.AI.choose(b, b.p)); n++; if (b.result === 'win') w++; } return w / n; };
  const rc = rate(true), rn = rate(false);
  // faixas: com cura 35–90% (medido 67% com 14 sementes); sem cura abaixo de 20% (medido 0%) — o Rei é feito para ser vencido com cura
  ok('Bot nível 30: com cura vence 35–90%, sem cura abaixo de 20%', rc >= 0.35 && rc <= 0.9 && rn < 0.2 && rc > rn, [rc, rn]);
  // o Rei copia a arma do herói: TODA arma do jogo tem de dar luta (o chicote quebrava a tela: faltava o estilo de luta dele)
  { const base = Object.values(D.items).filter(x => x.slot === 'weapon').map(x => x.id);
    const all = base.concat(...[G.VIGIL.GIFT, G.WRATH.DAWN, 'ob_'].map(p => base.map(id => p + id))).filter(id => D.item(id)), bad = [];
    for (const id of all) try {
      const st = hero(40, { weapon: id }), def = G.kingFoe(st), B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: 9, foeDef: def });
      B.p.ai = 'duelista'; C.begin(B); C.advance(B); let n = 0; while (!B.over && n++ < 500) C.step(B, G.AI.choose(B, B.p));
      G.kingAfter(st, def, 'win');
      const m = G.mirrorFoe(st); if (m) G.fighterFromFoe(m);                                  // o Lago Espelho copia a arma também
    } catch (e) { bad.push(id + ': ' + e.message); }
    ok(`as ${all.length} armas (comuns, consagradas, Cova e Aurora e de osso) dão luta com o Rei até o prêmio`, !bad.length, bad.slice(0, 4)); }
});

section('Rei da Cova: as duas portas, a meia árvore, a Mordida Real, o prêmio e a revanche', () => {
  // herói pronto: vivo sem linhagem (não pode carregar a Carne Morta), de Sombras (pode) ou já Morto-Vivo; noite às 22h
  const mk = (o = {}) => { const st = bots.heroAt('danca', o.L || 30, 13); st.world.time = o.time == null ? 22 : o.time; const h = st.hero;
    if (o.lin) h.lineage = o.lin; if (o.zumbi) { h.lineage = 'sombras'; h.sub = 'zumbi'; h.linNodes = (o.nodes || []).slice(); } return st; };
  const kill = st => G.regionWin(st, { region: 'necropole', role: 'morto', ri: 0 });
  const kills = (st, n) => { let r = null; for (let i = 0; i < n; i++) r = kill(st); return r; };
  // fechada de dia; de noite conta os mortos do vivo; o 3º chama o Rei (e só o 3º)
  const day = mk({ time: 13 });
  ok('Cripta: de dia a tampa não abre (o Rei dorme)', !G.kingWhy(day).ok && /dia/.test(G.kingWhy(day).why), G.kingWhy(day));
  // pedido do jogador: "eu lutei contra três zumbis e mesmo assim não fui forçado a lutar contra o ZUMBERLÊNIO" — de dia contava 0
  ok('Porta 1: morto vencido de dia CONTA (de dia dois mortos andam; antes não contava)', kill(day).king.kills === 1);
  { const d3 = mk({ time: 13 }); const r = kills(d3, 3);
    ok('Porta 1: três de dia chamam o Rei na hora, mesmo com sol (porta "kills" aberta de dia)', r.king.called && G.kingCalled(d3) && G.kingWhy(d3).ok && G.kingWhy(d3).door === 'kills', [r, G.kingWhy(d3)]);
    const mix = mk({ time: 15 }); kills(mix, 2); mix.world.time = 22; const r2 = kill(mix);
    ok('Porta 1: o caso do jogador — dois de dia + um de noite chamam o Rei', r2.king.called && G.kingCalled(mix), r2);
    const fd = G.kingFight(d3); ok('Porta 1: de dia, o oponente pronto é Zumberlênio (porta "kills")', fd && fd.name === 'Zumberlênio' && fd.door === 'kills', fd && fd.door); }
  const a = mk(); const k2 = kills(a, 2);
  ok('Porta 1: 2 mortos na noite contam, mas não chamam (a tampa diz 2/3)', k2.king.kills === 2 && !k2.king.called && !G.kingWhy(a).ok && /2\/3/.test(G.kingWhy(a).why), [k2, G.kingWhy(a)]);
  const k3 = kill(a);
  ok('Porta 1: o 3º morto da mesma noite chama o Rei (porta "kills")', k3.king.called && G.kingCalled(a) && G.kingWhy(a).door === 'kills', k3);
  const nn = mk(); kills(nn, 2); nn.world.day += 1; const kn = kill(nn);
  ok('Porta 1: a conta SOMA entre noites (2 numa, 1 na seguinte chamam)', kn.king.kills === 3 && kn.king.called, kn);
  { // uma luta com o Rei por jornada (6h–6h): três novos na mesma jornada esperam; na seguinte ele sai assim que o herói pisa na Necrópole
    const w = mk(); kills(w, 3); G.kingAfter(w, G.kingFight(w), 'lose'); const r = kills(w, 3);
    ok('Porta 1: depois da luta, a conta recomeça e três novos na mesma jornada ficam esperando (sem abrir a tampa)', r.king.kills === 3 && r.king.waiting && !r.king.called && !G.kingCalled(w) && !G.kingWhy(w).ok && /6h/.test(G.kingWhy(w).why), [r, G.kingWhy(w)]);
    w.world.day += 1; w.world.time = 3; ok('Porta 1: às 3h da madrugada seguinte ainda é a mesma jornada (espera)', !G.kingCalled(w));
    w.world.time = 10; ok('Porta 1: na jornada seguinte (de dia) o chamado vale: ele vem', G.kingCalled(w) && G.kingWhy(w).door === 'kills');
    const old = mk({ time: 10 }); old.hero.king = { kn: old.world.day - 1, kc: 3, call: old.world.day - 1, last: old.world.day - 3 };
    ok('Porta 1: save da 1ª versão (chamado sem luta) vira chamado pendente e o Rei vem', G.kingCalled(old) && old.hero.king.pend === 1 && !('call' in old.hero.king) && !('kn' in old.hero.king), old.hero.king);
    const sv = G.sanitize(JSON.parse(JSON.stringify(old))); ok('Porta 1: o chamado pendente passa pelo save', sv.hero.king.pend === 1 && sv.hero.king.kc === 3, sv.hero.king);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src/scenes/region.js'), 'utf8');
    // a causa de verdade do relato (achada no navegador): de noite outro morto pegava o herói durante a entrada do Rei e a cena
    // virava a luta com ele; agora os mortos param enquanto o Rei está chamado, e a volta de qualquer luta tem 1,2 s de fôlego
    ok('Porta 1: com o Rei chamado, nenhum morto pega o herói (param e olham); a volta da luta tem fôlego de 1,2 s',
      /const holdOff = grace > 0 \|\| \(id === 'necropole' && Game\.kingCalled && Game\.kingCalled\(state\)\)/.test(src) && /if \(holdOff\) \{ if \(pup\.state === 'walk'\) pup\.setState\('idle'\);/.test(src)
      && /grace = params\.from === 'combat' \? 1\.2 : 0/.test(src) && /Game\.kingCalled\(state\)\) \{ f\.locked = false; return; \}/.test(src));
    ok('Porta 1: chamado pendente + entrar na Necrópole = o Rei sai (antes da máscara)', /id === 'necropole' && Game\.kingCalled && Game\.kingCalled\(state\)\) g\.setTimeout\(\(\) => \{ if \(AoB\.Engine\.sceneId === 'region'\) AoB\.RegionUI\.kingComes\(ctx\(\)\)/.test(src)); }
  ok('Porta 1: o morto vencido por um Morto-Vivo não conta', kill(mk({ zumbi: true })).king === undefined);
  // pedido do jogador: "se você matar 3 zumbis não deveria ser possível negar a luta com ele" — sem Ajoelhar, sem Fugir: ele sai batendo
  ok('Porta 1: não há como recusar (nem Ajoelhar nem Fugir); perder dá Mordida Real (cura pela metade por 3 dias)', G.kingKneel === undefined && !G.kingCanTurn(a.hero));
  { const rsrc = fs.readFileSync(path.join(__dirname, '..', 'src/ui/regions.js'), 'utf8');
    ok('Porta 1: depois do 3º morto o Rei vem direto para a luta, com o primeiro golpe (charged), sem janela de escolha',
      /if \(Game\.kingCalled\(state\)\) \{ kingComes\(ctx\); return; \}/.test(rsrc) && /ctx\.fight\(Object\.assign\(\{\}, foe, \{ charged: true \}\), \{ stay: true \}\)/.test(rsrc)
      && /if \(w\.ok && w\.door === 'kills'\) \{ kingComes\(ctx\); return; \}/.test(rsrc) && !/'Ajoelhar'|'Fugir'/.test(rsrc)); }
  const lose = G.kingAfter(a, G.kingFight(a), 'lose');
  const fb = G.fighterFromHero(a.hero);
  ok('Derrota (vivo, não pode virar): Mordida Real por 3 dias, a cura cai pela metade', lose.bite === 3 && !a.hero.sub && fb.d.rules.some(r => r.id === 'mordida_real') && fb.d.m.healMul <= -0.5, [lose, fb.d.m.healMul]);
  ok('Uma luta por noite: depois dela a tampa só abre na próxima', !G.kingWhy(a).ok && /esta noite/.test(G.kingWhy(a).why), G.kingWhy(a));
  a.world.day += 3; G.refreshWorld(a); const still = G.kingBitten(a.hero); a.world.day += 1; G.refreshWorld(a);
  ok('Mordida Real: ainda vale no 3º dia, passa no 4º', still && !G.kingBitten(a.hero) && !G.fighterFromHero(a.hero).d.rules.some(r => r.id === 'mordida_real'));
  // Morto-Vivo pelo rito da Rainha (sem a bênção do Rei): a meia árvore
  const s = mk({ lin: 'sombras' }); const kn2 = G.grantSub(s, 'zumbi', { free: true }), lockE = G.subNodeLock(s.hero, D.linNodes.zb_estouro), lockC = G.subNodeLock(s.hero, D.linNodes.zb_carne);
  ok('Rito da Rainha (Sombras): vira Morto-Vivo com a meia árvore', kn2 && s.hero.sub === 'zumbi' && G.kingHalf(s.hero), [kn2, s.hero.sub]);
  // pedido do jogador: quem chega pela porta dos 3 mortos e PERDE não vira zumbi — nem quem poderia carregar a Carne Morta
  { const sl = mk({ lin: 'sombras' }); kills(sl, 3); const r = G.kingAfter(sl, G.kingFight(sl), 'lose'), sy = mk({ lin: 'sangue' }); kills(sy, 3); const ry = G.kingAfter(sy, G.kingFight(sy), 'yield');
    ok('Porta 1, derrota (Sombras, que poderia virar): continua vivo, sem vertente e sem meia árvore; leva a Mordida Real', !r.sub && !sl.hero.sub && !G.kingHalf(sl.hero) && r.bite === 3, r);
    ok('Porta 1, desistência (Sangue): também continua vivo, com a Mordida Real', !ry.sub && !sy.hero.sub && ry.bite === 3, ry);
    ok('Porta 1, depois da derrota: a tampa fecha nesta noite e o Rei espera mais 3 mortos', !G.kingWhy(sl).ok && !G.kingCalled(sl)); }
  // pedido do jogador: venceu vivo, não quis a cova, quis depois → não luta de novo (a cova vem de graça, com a árvore inteira)
  { const g = mk({ lin: 'sombras' }); kills(g, 3); const r = G.kingAfter(g, G.kingFight(g), 'win');
    ok('Vitória vivo: continua vivo (a cova não é empurrada) e a oferta fica aberta', r.won && !g.hero.sub && G.kingGiftWhy(g).ok);
    g.world.day += 2; g.world.time = 21;
    g.hero.king.wk = G.weekOf(g.world.day);                                            // a revanche desta semana já foi usada
    ok('Noites depois: a oferta continua sem luta, mesmo com a revanche da semana gasta', G.kingGiftWhy(g).ok && !G.kingWhy(g).ok);
    const last0 = g.hero.king.last, wk0 = g.hero.king.wk;
    const k0 = Object.assign({}, g.hero.mats), gift = G.kingGift(g);
    ok('Receber a cova: Morto-Vivo de graça, com a árvore inteira (coroas sem a trava da meia árvore)', gift && gift.full && g.hero.sub === 'zumbi' && !G.kingHalf(g.hero) && !/Meia árvore/.test(G.subNodeLock(g.hero, D.linNodes.zb_estouro) || '') && JSON.stringify(g.hero.mats) === JSON.stringify(k0), gift);
    ok('Receber a cova não mexe na luta da noite nem na revanche da semana', g.hero.king.last === last0 && g.hero.king.wk === wk0);
    const day = mk({ lin: 'sombras', time: 13 }); day.hero.king = { beaten: 1 };
    ok('De dia: a cova é sua, mas o Rei dorme (pede de noite)', !G.kingGiftWhy(day).ok && /dorme/.test(G.kingGiftWhy(day).why) && G.kingGift(day) === null);
    const nol = mk({}); nol.hero.king = { beaten: 1 };
    ok('Sem Sangue nem Sombras: a oferta espera (diz em que linhagem a Carne pega)', !G.kingGiftWhy(nol).ok && /só pega/.test(G.kingGiftWhy(nol).why));
    const nb = mk({ lin: 'sombras' });
    ok('Quem não venceu: não há cova de presente', !G.kingGiftWhy(nb).ok && G.kingGift(nb) === null); }
  ok('Meia árvore: colunas 3 e 4 fechadas (Estouro, coroas) com o motivo; colunas 0–2 seguem a regra de sempre', /Meia árvore/.test(lockE || '') && /Meia árvore/.test(lockC || '') && G.subNodeLock(s.hero, D.linNodes.zb_fingir) === null && G.linNodeState(s.hero, 'zb_1') === 'available', [lockE, lockC]);
  ok('Meia árvore: nó da coluna 3 não se aprende', !G.learnLinNode(Object.assign(s.hero, { linNodes: ['zb_1', 'zb_braco', 'zb_fingir'] }), 'zb_semdor') && !s.hero.linNodes.includes('zb_semdor'));
  // um Morto-Vivo de antes desta versão, com nó da coluna 3: o nó fica aprendido (só não compra o que falta)
  const old = mk({ zumbi: true, nodes: ['zb_1', 'zb_gemido', 'zb_3', 'zb_estouro'] });
  ok('Meia árvore: nó já aprendido fica (Morto-Vivo de antes)', G.linNodeState(old.hero, 'zb_estouro') === 'learned' && G.knownSkills(old.hero).includes('z_burst'));
  // porta 2: Morto-Vivo sem a bênção — a tampa abre toda noite; perder não muda nada
  s.world.day += 1;
  ok('Porta 2: na noite seguinte a tampa abre para o Morto-Vivo (porta "rite")', G.kingWhy(s).door === 'rite', G.kingWhy(s));
  const lr = G.kingAfter(s, G.kingFight(s), 'lose');
  ok('Porta 2: perder continua pela metade, sem Mordida', !lr.won && !lr.bite && !lr.sub && G.kingHalf(s.hero), lr);
  s.world.day += 1; const pts0 = G.subPoints(s.hero), w1 = G.kingAfter(s, G.kingFight(s), 'win');
  ok('Vitória: a bênção abre a árvore inteira e dá +2 Pontos de Cova (uma vez)', w1.first && w1.bonus === 2 && s.hero.king.beaten === 1 && G.subPoints(s.hero) === pts0 + 2 && G.subNodeLock(s.hero, D.linNodes.zb_estouro) === null, [w1, pts0, G.subPoints(s.hero)]);
  ok('Revanche: na mesma semana a tampa fica fechada', !G.kingWhy(Object.assign(s, { world: Object.assign(s.world, { day: s.world.day + 1 }) })).ok && /semana/.test(G.kingWhy(s).why), G.kingWhy(s));
  s.world.day += 7; const w2 = G.kingAfter(s, G.kingFight(s), 'win');
  ok('Revanche: abre na semana seguinte e não paga a bênção de novo', w2.won && !w2.first && G.subPoints(s.hero) === pts0 + 2, [w2, G.subPoints(s.hero)]);
  // vivo que vence: fica vivo e leva o Pente de Costela; o pente limpa 2+ estados ruins uma vez por luta e dá Fúria
  const v = mk({ lin: 'sombras' }); kills(v, 3); const wv = G.kingAfter(v, G.kingFight(v), 'win');
  ok('Vitória (vivo): fica vivo, leva o Pente de Costela, a bênção espera (+2)', wv.item === 'xc_pente' && v.hero.bag.includes('xc_pente') && !v.hero.sub && v.hero.subBonus === 2 && v.hero.king.beaten === 1, wv);
  ok('Revanche perdida (vivo, com a bênção): não amaldiçoa', (() => { v.world.day += 8; const r = G.kingAfter(v, G.kingFight(v), 'lose'); return !r.bite && !r.sub && !v.hero.sub; })());
  v.hero.equipment.charm = 'xc_pente'; v.hero.bag = v.hero.bag.filter(x => x !== 'xc_pente');
  const PB = C.create({ hero: G.fighterFromHero(v.hero), foe: G.fighterFromFoe(G.kingFoe(v)), seed: 3, foeDef: G.kingFoe(v) }); C.begin(PB);
  PB.addStatus(PB.p, 'bleed', 3, { src: PB.e }); PB.addStatus(PB.p, 'slow', 3, { src: PB.e });
  const rp = G.ITEM_RULES.pente_rei; rp.onTurn({ B: PB, f: PB.p, t: PB.e });
  const cleaned = !PB.p.status.bleed && !PB.p.status.slow && !!PB.p.status.fury;
  PB.addStatus(PB.p, 'bleed', 3, { src: PB.e }); PB.addStatus(PB.p, 'slow', 3, { src: PB.e }); rp.onTurn({ B: PB, f: PB.p, t: PB.e });
  ok('Pente de Costela: tira 2+ estados ruins e dá Fúria — uma vez por luta', cleaned && !!PB.p.status.bleed && G.derive(G.fighterFromHero(v.hero)).rules.some(r => r.id === 'pente_rei'));
  // a luta de verdade passa pelo Game.applyFightResult: a derrota de um vivo de Sombras vira a vertente (com o cartão)
  const r = mk({ lin: 'sombras', L: 22 }); kills(r, 3); const def = G.kingFight(r);
  const RB = C.create({ hero: G.fighterFromHero(r.hero), foe: G.fighterFromFoe(def), seed: 9, foeDef: def }); C.begin(RB); RB.p.hp = 1;
  let guard = 0; while (!RB.over && guard++ < 400) { if (RB.waiting && RB.turnOf === 'p') C.step(RB, { type: 'hold' }); else C.advance(RB); }
  const rw = G.applyFightResult(r, RB, def, RB.result);
  ok('Fim de luta (derrota, Sombras): continua vivo (sem rewards.sub), Mordida Real, sem multa de ouro', RB.result === 'lose' && rw.king && rw.king.bite === 3 && !rw.king.sub && !rw.sub && !r.hero.sub && !rw.penalty, [RB.result, rw.king, rw.penalty]);
  // save: só números; lixo some; volta igual pelo Game.sanitize
  const out = {}; G.sanitizeKing(out, { king: { kn: 'x', kc: 99, beaten: 'sim', wk: 3.4, bite: -5, junk: 1 } });
  ok('Save: lixo some (texto, negativo, campo inventado), números arredondados e limitados', JSON.stringify(out.king) === JSON.stringify({ wk: 3, kc: 9 }), out);
  const rt = G.sanitize(JSON.parse(JSON.stringify(s)));
  const canon = o => JSON.stringify(Object.keys(o || {}).sort().map(k => [k, o[k]]));
  ok('Save: hero.king volta igual pelo Game.sanitize (e save antigo sem ele chega sem)', canon(rt.hero.king) === canon(s.hero.king) && G.sanitize(JSON.parse(JSON.stringify(mk()))).hero.king === undefined, [rt.hero.king, s.hero.king]);
  // o lugar: a Cripta do Rei existe na Necrópole, com desenho, e não encosta nos vizinhos
  const pl = D.regions.necropole.places, kp = pl.find(p => p.kind === 'king');
  ok('Lugar: Cripta do Rei na Necrópole, entre a última cova e o trono, longe o bastante dos dois', kp && kp.art === 'crypt_king' && pl.every(p => p === kp || Math.abs(p.x - kp.x) >= 300), kp);
});

section('Arma de osso do Rei: a cópia, a queda e o Encantamento Fixo', () => {
  // a peça: montada pelo D.item a partir do molde, fora da tabela (lojas e saques não a veem)
  const bi = G.item('ob_w_sword_2'), base = D.items.w_sword_2;
  ok('Peça: ob_w_sword_2 existe — arma, osso, lendária, mesmo dano e alcance do molde, nome "Espada de Osso do Rei"', bi && bi.slot === 'weapon' && bi.bone && bi.boneOf === 'w_sword_2' && bi.rarity === 'legend' && bi.dmg === base.dmg && bi.cls === base.cls && bi.name === 'Espada de Osso do Rei', bi);
  ok('Peça: fora de D.items; osso de osso, de amuleto ou de lixo não existe', !D.items.ob_w_sword_2 && G.item('ob_ob_w_sword_2') === null && G.item('ob_xc_pente') === null && G.item('ob_nada') === null);
  const shop = bots.heroAt('colosso', 40, 5); const stock = ['smith', 'armorer', 'arcane'].flatMap(k => G.shopStock(shop, k));
  ok('Peça: nenhuma loja vende osso', stock.length > 0 && stock.every(id => !String(id.id || id).startsWith('ob_')), stock.slice(0, 4));
  // a queda: a cópia da arma que o Rei usou, com o encantamento e a runa dela; repetida vira ouro; bolsa cheia vai ao cofre
  const mk = () => { const st = bots.heroAt('danca', 30, 21); st.world.time = 22; st.hero.lineage = 'sombras'; const h = st.hero;
    h.equipment.weapon = 'w_sword_2'; h.enchants.w_sword_2 = 'sangue'; h.runes = h.runes || {}; h.runes.w_sword_2 = { id: 'canto', g: 1, w: 7 }; return st; };
  const a = mk(), def = G.kingFoe(a), r1 = G.kingAfter(a, def, 'win');
  ok('Queda: vencer deixa a Espada de Osso na bolsa, com Lâmina Sedenta e a runa élfica (crescimento junto)', r1.bone && r1.bone.at === 'bag' && a.hero.bag.includes('ob_w_sword_2') && a.hero.enchants.ob_w_sword_2 === 'sangue' && a.hero.runes.ob_w_sword_2 && a.hero.runes.ob_w_sword_2.id === 'canto' && a.hero.runes.ob_w_sword_2.w === 7, [r1, a.hero.runes.ob_w_sword_2]);
  const g0 = a.hero.gold, r2 = G.kingAfter(a, def, 'win');
  ok('Queda: a mesma cópia de novo vira ouro (sem segunda peça)', r2.bone && r2.bone.dup && a.hero.gold === g0 + bi.sell && a.hero.bag.filter(x => x === 'ob_w_sword_2').length === 1, r2.bone);
  a.hero.equipment.weapon = 'ob_w_sword_2'; const kw = G.kingWeapon(a.hero);
  ok('Revanche com a arma de osso: o Rei copia o molde (espada comum), com o mesmo encantamento', kw.weapon === 'w_sword_2' && kw.enchant === 'sangue' && !G.item(G.kingFoe(a).weapon).bone, kw);
  const full = mk(); while (full.hero.bag.length < 60) full.hero.bag.push('w_axe_1'); const rv = G.kingAfter(full, G.kingFoe(full), 'win');
  ok('Queda: bolsa cheia → a peça vai para o cofre do banco (e o pente também)', rv.bone.at === 'vault' && G.inVault(full.hero, 'ob_w_sword_2') && rv.itemAt === 'vault', [rv.bone, rv.itemAt]);
  const bare = mk(); bare.hero.equipment.weapon = null; const rb = G.kingAfter(bare, G.kingFoe(bare), 'win');
  ok('Queda: de mãos nuas, o Rei luta e deixa cair punhos de osso (Praga do Rei)', rb.bone && /^ob_w_fist_/.test(rb.bone.id) && !rb.bone.ench && G.fixText(bare.hero, rb.bone.id).tag === 'praga', rb.bone);
  // travada: nem arcanista nem forja
  ok('Travada: o arcanista recusa encantar a arma de osso (com o motivo)', !G.canEnchant(a, 'ob_w_sword_2', 'fogo').ok && /osso/i.test(G.canEnchant(a, 'ob_w_sword_2', 'fogo').why));
  a.world.city = D.runeCultures.elfo.city;
  ok('Travada: o ateliê élfico recusa gravar runa nela (com o motivo)', !G.canRune(a, 'ob_w_sword_2', 'olho').ok && /osso/i.test(G.canRune(a, 'ob_w_sword_2', 'olho').why));
  // o save: as ids de osso passam pela limpeza em todos os lugares onde uma arma pode estar
  a.hero.bank = a.hero.bank || { gold: 0, low: 0, vault: [], log: [], news: 0, earned: 0 }; a.hero.bank.vault.push('ob_w_axe_1');
  const rt = G.sanitize(JSON.parse(JSON.stringify(a))).hero;
  ok('Save: a arma de osso volta vestida, com encantamento e runa; a do cofre também', rt.equipment.weapon === 'ob_w_sword_2' && rt.enchants.ob_w_sword_2 === 'sangue' && rt.runes.ob_w_sword_2 && rt.bank.vault.includes('ob_w_axe_1'), [rt.equipment.weapon, rt.enchants, rt.runes]);
  // a luta: cada encantamento marca quando DISPARA (não a cada golpe); a marca não sai, acumula, e o teto é 50% por turno
  const battle = (weapon, ench) => { const st = mk(), h = st.hero; h.equipment.weapon = weapon; delete h.runes[weapon]; if (ench) h.enchants[weapon] = ench; else delete h.enchants[weapon];
    const foe = G.quickDuels(st)[1]; const B = C.create({ hero: G.fighterFromHero(h), foe: G.foeFighter(st, foe), seed: 77, foeDef: foe }); C.begin(B); return B; };
  const hitWith = (B, rule, o = {}) => G.ITEM_RULES[rule].onHit(Object.assign({ B, f: B.p, t: B.e, dmg: 20, crit: false, guarded: false, rt: 2 }, o));
  const marks = B => (B.e.status.fixmark ? B.e.status.fixmark.stacks : 0);
  const Bf = battle('ob_w_sword_2', 'fogo'); hitWith(Bf, 'en_fogo'); hitWith(Bf, 'en_fogo'); const m2 = marks(Bf); hitWith(Bf, 'en_fogo');
  ok('Fogo fixo: 2 brasas não marcam; o estouro (3ª) marca uma vez', m2 === 0 && marks(Bf) === 1 && Bf.e.status.fixmark.tag === 'fogo', [m2, marks(Bf)]);
  const Bg = battle('ob_w_sword_2', 'gelo'); for (let i = 0; i < 3; i++) hitWith(Bg, 'en_gelo');
  ok('Gelo fixo: o congelamento (3ª geada) marca', marks(Bg) === 1 && Bg.e.status.fixmark.tag === 'gelo');
  const Br = battle('ob_w_sword_2', 'raio'); hitWith(Br, 'en_raio'); const r0 = marks(Br); hitWith(Br, 'en_raio', { crit: true }); hitWith(Br, 'en_raio', { guarded: true });
  ok('Raio fixo: golpe comum não marca; crítico e golpe na guarda marcam', r0 === 0 && marks(Br) === 2, [r0, marks(Br)]);
  for (const [en, rule] of [['sangue', 'en_sangue'], ['veneno', 'en_veneno'], ['sagrado', 'en_sagrado'], ['profano', 'en_profano'], [null, 'osso_praga']]) {
    const B = battle('ob_w_sword_2', en); let i = 0; while (!marks(B) && i++ < 80) { hitWith(B, rule); if (B.e.hp <= 0) B.e.hp = B.e.d.hpMax; if (B.p.hp <= 1) B.p.hp = B.p.d.hpMax; }
    ok(`${en || 'Sem encantamento'} fixo: o disparo marca (tag ${en || 'praga'})`, marks(B) >= 1 && B.e.status.fixmark.tag === (en || 'praga') && B.e.status.fixmark.turns >= 90, B.e.status.fixmark);
  }
  const Bn = battle('ob_w_sword_2', null);
  ok('Sem encantamento: a arma de osso carrega a Praga do Rei no lugar do en_*', Bn.p.d.rules.some(r => r.id === 'osso_praga') && !battle('w_sword_2', null).p.d.rules.some(r => r.id === 'osso_praga'));
  const Bc = battle('w_sword_2', 'fogo'); for (let i = 0; i < 6; i++) hitWith(Bc, 'en_fogo');
  ok('Arma comum: o mesmo encantamento nunca marca', marks(Bc) === 0);
  // o sorteio da marca só acontece com a arma de osso: a semente de uma luta comum segue igual (os bots e as provas não mudam)
  const Bx = battle('w_sword_2', 'profano'), y0 = Bx.rng.next(), Bz = battle('w_sword_2', 'profano'); hitWith(Bz, 'en_profano'); const y1 = Bz.rng.next();
  ok('Arma comum: o profano não gasta sorteio de marca (a luta comum fica igual, semente por semente)', y0 === y1, [y0, y1]);
  // não sai: limpeza e Pente ignoram; Carne Morta segura a de sangue, não a de raio
  const Bs = battle('ob_w_sword_2', 'raio'); hitWith(Bs, 'en_raio', { crit: true }); Bs.e.status.bleed = { turns: 3, stacks: 1, power: 0.06, src: 'p' };
  const cleaned = Object.keys(Bs.e.status).filter(id => D.statuses[id] && D.statuses[id].kind === 'bad' && !D.statuses[id].sticky);
  ok('Marca do Osso: sticky — a limpeza não a enxerga (o sangramento comum, sim)', D.statuses.fixmark.sticky && !cleaned.includes('fixmark') && cleaned.includes('bleed'));
  const Bi = battle('ob_w_sword_2', 'sangue'); Bi.e.d.rules.push({ id: 'sl_zumbi', rt: 0 });
  ok('Imunidade: quem não sangra (Carne Morta) não guarda marca de sangue; a de raio pega', !G.fixMark({ B: Bi, f: Bi.p, t: Bi.e }, 'sangue') && G.fixMark({ B: Bi, f: Bi.p, t: Bi.e }, 'raio'));
  const Bt = battle('ob_w_sword_2', 'sangue'); C.advance(Bt); G.fixMark({ B: Bt, f: Bt.p, t: Bt.e }, 'sangue'); Bt.e.status.fixmark.stacks = 50; Bt.e.status.fixmark.power = 0.05;
  Bt.e.hp = Bt.e.d.hpMax; const outT = C.step(Bt, { type: 'hold' }) || [], tick = outT.filter(e => e.t === 'hit' && e.kind === 'fixmark');
  ok('Teto: 50 marcas a 5% (250%) tiram no máximo 50% da vida num turno', tick.length >= 1 && tick.every(e => e.dmg <= Math.ceil(Bt.e.d.hpMax * 0.5)), [tick.map(e => e.dmg), Bt.e.d.hpMax]);
  // a linha da peça
  const ft = G.fixText(a.hero, 'ob_w_sword_2');
  ok('Texto: a peça diz o encantamento preso e o que cada marca faz', ft && ft.tag === 'sangue' && /Marca do Osso/.test(ft.text) && /50%/.test(ft.text), ft);
  // vender a última cópia leva o encantamento junto (comprar de novo… não dá: osso não se vende em loja)
  const sv = mk(); G.kingAfter(sv, G.kingFoe(sv), 'win'); sv.hero.bag.splice(sv.hero.bag.indexOf('ob_w_sword_2'), 1); G.forgetItem(sv.hero, 'ob_w_sword_2');
  ok('Venda: sem a peça, o encantamento e a runa dela somem', !sv.hero.enchants.ob_w_sword_2 && !sv.hero.runes.ob_w_sword_2);
  // pedido do jogador: "o martelo de osso, se nas costas, volta a ficar normal" — as costas desenhavam a secundária sem o osso
  { const gl = fs.readFileSync(path.join(__dirname, '..', 'src/render/gladiator.js'), 'utf8'), bd = fs.readFileSync(path.join(__dirname, '..', 'src/render/body.js'), 'utf8'),
      cb = fs.readFileSync(path.join(__dirname, '..', 'src/scenes/combat.js'), 'utf8');
    ok('Costas: a secundária leva o osso e o encantamento preso (equipLook.alt.bone/ench; na luta, f.altEnchant)',
      /alt: a \? \{ art: a\.art \|\| a\.cls, t: a\.tier \| 0, bone: !!a\.bone, holy: !!a\.gift, ench: \(enchants && enchants\[equip\.alt\]\) \|\| null \}/.test(gl) && /if \(e\.alt\) e\.alt\.ench = f\.altEnchant \|\| null/.test(cb));
    ok('Costas: os dois desenhos (boneco por código e arte do corpo) pintam a de osso em osso (R.altPup)',
      /R\.altPup = \(pup, a\) => \(a && \(a\.bone \|\| a\.holy\) \? \{ t: pup\.t \|\| 0, equip: \{ bone: !!a\.bone, holy: !!a\.holy, ench: a\.ench \|\| null \} \} : null\)/.test(gl)
      && /RW\.draw\(c, a\.art, a\.t, R\.altPup\(this, a\), null\)/.test(gl) && /RW\.draw\(c, a\.art, a\.t, R\.altPup\(this, a\), null\)/.test(bd)
      && !/RW\.draw\(c, a\.art, a\.t, null, null\)/.test(gl + bd));
    // pedido do jogador: o cabo do arco nas costas saía entre as pernas. A conta (R.altPose) roda aqui com as pontas de cada arma
    const src = /R\.altPose = (\(a, x, waist, sh, k, over\) => \{[\s\S]*?\n  \});/.exec(gl), SP = { bow: [-30, 30], spear: [-30, 60], sword: [-13, 36], axe: [-13, 34], dagger: [-12, 22], xbow: [-15, 20] };
    const pose = src && new Function('R', 'return ' + src[1])({ Weapons: { span: art => SP[art], isBow: art => art === 'bow' } });
    ok('Costas: nenhuma secundária desce abaixo da cintura, e todas aparecem acima do ombro', !!pose && Object.keys(SP).every(art => {
      const waist = -70, sh = -110, k = 1.28, q = pose({ art, t: 2 }, 0, waist, sh, k, 8), sp = SP[art], bow = art === 'bow';
      const ys = sp.map(v => q.y + v * k * (bow ? Math.cos(q.rot) : Math.sin(q.rot)));         // no arco o eixo é o y; nas outras, o x
      return Math.max(...ys) <= waist + 0.01 && Math.min(...ys) <= sh - 8 + 0.01; })); }
});

section('Calor Sem Fim: dá para cumprir de dia, sem ser Vigília (#157)', () => {
  const st = G.newHero({ name: 'Rena', origin: 'humano', styleId: 'danca' }); st.hero.level = 30; st.world.time = 14;
  ok('sem o pedido aceito, nenhum peregrino desafia', G.sunDuel(st, 0) === null);
  ok('o pedido dá para aceitar no nível 30', G.cqAccept(st, 'so_calor'), G.cqCheck(st, 'so_calor'));
  const f = G.sunDuel(st, 0);
  ok('de dia, com o pedido, o peregrino vira oponente (herói sem linhagem)', !!f && f.region === 'sol' && f.role === 'duel' && f.noPenalty && !st.hero.lineage, f);
  st.world.time = 23; ok('de noite não há roda na areia', G.sunDuel(st, 0) === null); st.world.time = 14;
  const B0 = { stats: { items: 0, minHp: 1 }, round: 5 };
  for (let k = 0; k < 2; k++) { G.regionWin(st, f); G.cqEvent(st, 'win', { foe: f, B: B0 }); }
  ok('duas vitórias fecham o pedido; o peregrino continua no lugar e para de desafiar', G.cqStatus(st, 'so_calor') === 'ready' && !G.regionState(st, 'sol').gone.includes(0) && G.sunDuel(st, 0) === null, [G.cqStatus(st, 'so_calor'), G.regionState(st, 'sol').gone]);
});

section('Feitiços básicos: Fuga, Salto e Recarregar (#117)', () => {
  const foeDef = (extra = {}) => Object.assign({ name: 'Treino', level: 20, origin: 'humano', weapon: 'w_sword_2', body: 'b_light_2', profile: { for: 3, agi: 1, def: 3, pre: 2, int: 0, sor: 1 }, skills: [], ai: 'bruto', alt: null }, extra);
  const fight = (eq = {}, extra, seed = 9, agi = 1) => {
    const st = bots.heroAt('danca', 20, 41), h = st.hero; h.attrs.agi = agi; Object.assign(h.equipment, { alt: null }, eq);
    const def = foeDef(extra), B = C.create({ hero: G.fighterFromHero(h), foe: G.fighterFromFoe(def), seed, foeDef: def });
    B.out = []; C.begin(B); C.advance(B); B.out = null; return B;
  };
  const turn = B => { B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; B.p.cd = {}; B.p.mp = B.p.d.mpMax; return B; };
  const op = (B, id) => C.options(B, B.p).find(o => o.type === 'skill' && o.id === id);
  const cast = (B, id) => { B.extraUsed.p = true; return C.act(B, { type: 'skill', id }) || []; };

  let B = turn(fight()); B.p.pos = 4; B.e.pos = 5;
  ok('Herói: Fuga e Salto sem estar na barra de técnicas; sem arco nem besta, não há Recarregar', op(B, 'fuga').ok && op(B, 'salto') && !op(B, 'recarregar') && !B.p.skills.includes('fuga'));
  ok('Salto: colado, fica travado', !op(B, 'salto').ok && op(B, 'salto').why === 'Já está colado');
  const mp = B.p.mp; cast(B, 'fuga');
  ok('Fuga: vai para a ponta mais longe, gasta PM, o turno e entra em recarga; sem Evasão', B.p.pos === 0 && B.p.mp < mp && B.p.cd.fuga > 0 && !B.p.status.evade, [B.p.pos, B.p.mp, B.p.cd.fuga]);
  turn(B); B.p.pos = 0; B.e.pos = 6; ok('Fuga: na ponta e já longe, fica travada', !op(B, 'fuga').ok && op(B, 'fuga').why === 'Já está na ponta');
  turn(B); B.p.pos = 0; B.e.pos = 2; const pushed = cast(B, 'fuga').filter(e => e.t === 'move');
  ok('Fuga encurralado: fica na ponta e o clarão joga o oponente a 5 casas', B.p.pos === 0 && B.e.pos === G.FUGA_GAP && pushed.length === 1 && pushed[0].side === 'e' && pushed[0].skill === 'fuga', [B.p.pos, B.e.pos, pushed]);
  turn(B); B.p.pos = 1; B.e.pos = 2; const both = cast(B, 'fuga').filter(e => e.t === 'move');
  ok('Fuga com pouca pista atrás: vai até a ponta e ainda empurra até completar 5 casas', B.p.pos === 0 && B.e.pos === 5 && both.map(e => e.side).join() === 'p,e', [B.p.pos, B.e.pos, both]);
  turn(B); B.p.pos = 0; B.e.pos = 2; B.e.d.m.noPull = 1;
  ok('Fuga encurralado contra Pé firme: não empurra, então não sai', !op(B, 'fuga').ok && op(B, 'fuga').why === 'Pé firme: não sai do lugar', op(B, 'fuga'));
  B.e.d.m.noPull = 0;
  turn(B); B.p.pos = 1; B.e.pos = 8; cast(B, 'salto'); ok('Salto: aparece colado no oponente', B.p.pos === 7, [B.p.pos, B.e.pos]);
  turn(B); B.p.pos = 3; B.e.pos = 6; B.p.status.root = { turns: 2 };
  ok('Preso (raiz, rede, gravidade): não foge nem salta', !op(B, 'fuga').ok && !op(B, 'salto').ok);
  delete B.p.status.root; B.p.status.silence = { turns: 2 }; ok('Silenciado: os básicos são feitiços, não saem', !op(B, 'fuga').ok && op(B, 'fuga').why === 'Silenciado');
  delete B.p.status.silence;
  B.p.vowRule = { label: 'Voto', noSkills: true }; ok('Voto sem técnica: sem feitiço básico', !op(B, 'fuga').ok && !op(B, 'salto').ok);
  B.p.vowRule = { label: 'Voto', noRetreat: true }; ok('Voto sem recuar: a Fuga conta como recuo; o Salto não', !op(B, 'fuga').ok && op(B, 'salto').ok);
  B.p.vowRule = null;

  B = turn(fight({ weapon: 'w_bow_2', alt: 'w_xbow_2' })); B.p.pos = 1; B.e.pos = 7;
  ok('Recarregar: aparece com arco ou besta, travado com a munição cheia', op(B, 'recarregar') && !op(B, 'recarregar').ok && op(B, 'recarregar').why === 'Munição cheia');
  B.p.ammo = { w: 0, a: 1 }; B.p.dry = true; G.rederive(B.p);
  const dryRange = B.p.d.W.range[1];
  const ev = cast(B, 'recarregar');
  ok('Recarregar: enche as duas armas (10 flechas, 3 virotes) e o porrete volta a ser arco', B.p.ammo.w === 10 && B.p.ammo.a === 3 && !B.p.dry && dryRange === 1 && B.p.d.W.range[1] > 1 && ev.some(e => e.t === 'ammo' && e.full), [B.p.ammo, dryRange, B.p.d.W.range]);

  // Lampejo: o que ele tem a mais que a Fuga e o Salto
  B = turn(fight()); B.p.skills = ['blink']; B.p.pos = 1; B.e.pos = 7; cast(B, 'blink');
  ok('Lampejo: além do salto, deixa Evasão e o clarão para o próximo golpe de arma', B.p.status.evade && B.p.flags.flash === true);
  turn(B); B.e.guard = true; B.e.d.dodge = 0; B.p.d.acc = 999;
  const open = C.estimate(B, B.p, B.e, { id: 'strike', kind: 'attack', mult: 1, hits: 1, range: 'weapon' }, {}).total;
  B.p.flags.flash = false; const closed = C.estimate(B, B.p, B.e, { id: 'strike', kind: 'attack', mult: 1, hits: 1, range: 'weapon' }, {}).total; B.p.flags.flash = true;
  ok('Clarão: o golpe passa pela Guarda e o clarão se gasta', open > closed && (C.act(B, { type: 'strike', id: 'strike' }), B.p.flags.flash === false), [open, closed]);

  // ---- os oponentes ----
  const basics = (extra, mind) => G.basicsOfFoe(Object.assign(foeDef(extra)), mind).join(',');
  ok('Oponentes: o fraco e o médio não sabem; o Gladiador foge; o Boss também salta e recarrega', basics({}, 'selvagem') === '' && basics({}, 'social') === '' && basics({}, 'inteligente') === '' && basics({}, 'gladiador') === 'fuga' && basics({}, 'boss') === 'fuga,salto,recarregar');
  const cold = fight({}, { mind: 'boss' });
  ok('Chefe: o Salto começa a luta recarregando (o dele, não o do herói)', cold.e.cd.salto >= 2 && !cold.p.cd.salto, [cold.e.cd.salto, cold.p.cd.salto]);
  ok('Fora: bichos, o Rei, Seraphiel, o Coliseu do Céu e o rito da Vigília', [{ creature: 'lobo' }, { king: true }, { wrath: true }, { colis: { id: 'ii' } }, { vigil: { wave: 1, of: 3 } }].every(x => basics(x, 'boss') === ''));
  // o forte joga a combinação: colado e com arco nas costas, foge; depois, de longe, troca para o arco
  // (o herói do teste é rápido e age primeiro, então o rival ainda está como nasceu)
  const plays = (mind, extra, setup) => { const n = {}; for (let i = 0; i < 40; i++) { const Bx = fight({}, Object.assign({ mind, ai: 'cacador', alt: 'w_bow_2' }, extra), 100 + i, 90); Bx.p.pos = 3; Bx.e.pos = 4; Bx.e.mp = Bx.e.d.mpMax; Bx.e.cd = {}; if (setup) setup(Bx); Bx.turnOf = 'e'; const c = G.AI.choose(Bx, Bx.e), k = c.type === 'skill' ? c.id : c.type; n[k] = (n[k] || 0) + 1; } return n; };
  const strong = plays('gladiador'), weak = plays('social'), mid = plays('inteligente');
  ok('Gladiador colado com arco nas costas: foge quase sempre', strong.fuga >= 26, strong);
  ok('Médio e fraco nunca fogem nem saltam (não sabem)', !mid.fuga && !mid.salto && !weak.fuga && !weak.salto, [mid, weak]);
  const far = plays('gladiador', {}, Bx => { Bx.p.pos = 0; Bx.e.pos = 9; });
  ok('Gladiador, depois da fuga (longe): troca para o arco', far.swap >= 30, far);
  const commit = plays('gladiador', { alt: 'w_xbow_2' }, Bx => { Bx.p.pos = 2; Bx.e.pos = 9; Bx.e.flags.lastKey = 'skill:fuga'; });
  ok('Gladiador que acabou de fugir: saca a arma de longe na jogada seguinte', commit.swap >= 38, commit);
  const farWeak = plays('social', {}, Bx => { Bx.p.pos = 0; Bx.e.pos = 9; });
  ok('Fraco não pensa em trocar de arma', !farWeak.swap, farWeak);
  const leap = plays('boss', { ai: 'bruto', alt: null }, Bx => { Bx.p.pos = 0; Bx.e.pos = 9; Bx.p.equip.weapon = 'w_bow_2'; G.rederive(Bx.p); Bx.p.ammo = { w: 10, a: null }; });
  ok('Boss de perto contra arqueiro, longe demais para andar: salta', leap.salto >= 24, leap);
  const dry = plays('boss', { weapon: 'w_bow_2', alt: null }, Bx => { Bx.p.pos = 0; Bx.e.pos = 7; Bx.e.ammo = { w: 0, a: null }; Bx.e.dry = true; G.rederive(Bx.e); });
  ok('Boss sem flechas: recarrega', dry.recarregar >= 30, dry);
});

section('Arma secundária: espaço, troca que gasta o turno, munição, peças únicas e os oponentes', () => {
  // ---- dados ----
  ok('Espaço: aceita arco, besta e peça única; recusa espada, martelo, escudo e nada', D.altOk(D.items.w_bow_2) && D.altOk(D.items.w_xbow_0) && D.altOk(D.items.ua_chicote)
    && !D.altOk(D.items.w_sword_2) && !D.altOk(D.items.w_hammer_4) && !D.altOk(D.items.s_1) && !D.altOk(null));
  ok('Munição: arco 10, besta 3; o Arco do Sopro e as armas de perto não contam', D.ammoOf(D.items.w_bow_3) === 10 && D.ammoOf(D.items.w_xbow_2) === 3 && D.ammoOf(D.items.ua_sopro) === null && D.ammoOf(D.items.w_sword_1) === null);
  const xb = [0, 1, 2, 3, 4].map(t => D.items['w_xbow_' + t]);
  ok('Besta: 5 níveis, dano subindo, alcance 2–6, tiro ×1,6 e 35% de perfuração', xb.every(Boolean) && xb.every((it, i) => !i || it.dmg > xb[i - 1].dmg) && xb.every(it => it.range[0] === 2 && it.range[1] === 6 && it.shot === 1.6 && it.pierce === 0.35), xb.map(i => i && i.dmg));
  const U = ['ua_chicote', 'ua_tocha', 'ua_sopro'].map(id => D.items[id]);
  ok('Peças únicas: 3, exclusivas (fora de saque e sorteio), cada uma com cidade, loja e regra próprias', U.every(it => it && it.unique && it.excl && it.alt && it.city && it.shop && G.ITEM_RULES[it.rule]) && new Set(U.map(u => u.rule)).size === 3);

  // ---- save, equipar e lojas ----
  const st0 = bots.heroAt('danca', 20, 31), h0 = st0.hero;
  ok('Herói novo: espaço da secundária vazio', G.newHero({ name: 'Teste', origin: 'humano', alloc: { for: 2, agi: 2, int: 1, def: 1, pre: 1, sor: 1 } }).hero.equipment.alt === null);
  const old = JSON.parse(JSON.stringify(st0)); delete old.hero.equipment.alt;
  ok('Save antigo (sem o espaço): carrega com a secundária vazia', G.sanitize(old).hero.equipment.alt === null);
  h0.equipment.alt = 'w_xbow_2'; ok('Save: a besta nas costas volta igual', G.sanitize(JSON.parse(JSON.stringify(st0))).hero.equipment.alt === 'w_xbow_2');
  h0.equipment.alt = 'w_sword_2'; ok('Save editado: espada nas costas cai (o espaço só leva o que pode)', G.sanitize(JSON.parse(JSON.stringify(st0))).hero.equipment.alt === null);
  h0.equipment.alt = null; h0.bag.push('w_bow_2', 'w_sword_3');
  ok('Equipar: arco vai para as costas; espada não', G.equip(h0, 'w_bow_2', 'alt') && h0.equipment.alt === 'w_bow_2' && !G.equip(h0, 'w_sword_3', 'alt') && h0.bag.includes('w_sword_3'));
  const w0 = h0.equipment.weapon;
  ok('Trocar fora da luta: a da mão só vai para as costas se couber lá', D.altOk(D.item(w0)) ? G.swapHands(h0) : !G.swapHands(h0) && h0.equipment.weapon === w0 && h0.equipment.alt === 'w_bow_2');
  const shopAt = (city, kind, own) => { const s = bots.heroAt('colosso', 40, 5); s.world.city = city; if (own) s.hero.bag.push(own); return G.shopStock(s, kind).map(e => e.id); };
  const gk = shopAt('gorkhal', 'smith'), pt = shopAt('porto', 'smith'), sy = shopAt('sylvaneth', 'arcane');
  ok('Lojas: o Chicote em Gorkhal, a Tocha no Porto, o Sopro no Mercado de Sylvaneth — e só lá', gk.includes('ua_chicote') && !gk.includes('ua_tocha') && pt.includes('ua_tocha') && !pt.includes('ua_chicote') && sy.includes('ua_sopro'), [gk, pt, sy]);
  ok('Lojas: peça única comprada sai da prateleira', !shopAt('gorkhal', 'smith', 'ua_chicote').includes('ua_chicote'));
  ok('Lojas: uma besta por dia na ferraria, depois do estoque de sempre', gk.filter(id => /^w_xbow_/.test(id)).length === 1 && gk.slice(0, 6).every(id => !/^w_xbow_/.test(id)), gk);

  // ---- a luta ----
  // a troca pelo motor (o ajudante act() de cima só conhece golpe, guarda, segurar e habilidade)
  const actSwap = Bx => { Bx.turnOf = 'p'; Bx.turnStarted = true; Bx.waiting = true; return C.act(Bx, { type: 'swap', id: 'swap' }); };
  const fightWith = (eq, foe, seed = 3) => {
    const s = bots.heroAt('danca', 20, 41), h = s.hero; Object.assign(h.equipment, eq); h.enchants = Object.assign({}, h.enchants, eq.ench || {}); delete h.equipment.ench;
    const def = foe || G.quickDuels(s)[1], B = C.create({ hero: G.fighterFromHero(h), foe: G.fighterFromFoe(def), seed, foeDef: def });
    B.out = []; C.begin(B); C.advance(B); B.out = null; return B;
  };
  const mine = () => ({ name: 'Treino', level: 20, origin: 'humano', weapon: 'w_sword_2', body: 'b_light_2', profile: { for: 3, agi: 1, def: 3, pre: 2, int: 0, sor: 1 }, skills: [], ai: 'bruto', alt: null });
  let B = fightWith({ weapon: 'w_sword_2', alt: 'w_bow_2', ench: { w_sword_2: 'fogo' } }, mine());
  const sw = C.options(B, B.p).find(o => o.type === 'swap');
  ok('Luta: com secundária, o botão Trocar aparece e está livre', sw && sw.ok && sw.to === 'w_bow_2', sw);
  const r0 = B.round; B.extraUsed.p = false; B.p.d.m.extraAct = 999;            // Agilidade de sobra: mesmo assim a troca encerra a vez
  let out = actSwap(B) || [];
  ok('Troca: a arco vem para a mão, a espada vai para as costas, e a vez passa (sem "Age de novo!")', B.p.equip.weapon === 'w_bow_2' && B.p.equip.alt === 'w_sword_2' && B.p.d.W.id === 'w_bow_2' && !B.waiting && !out.some(e => e.t === 'initiative'), [B.p.equip, out.map(e => e.t)]);
  ok('Troca: o encantamento viaja com a peça (a espada leva o fogo para as costas)', B.p.enchant === null && B.p.altEnchant === 'fogo', [B.p.enchant, B.p.altEnchant]);
  ok('Troca: a aljava cheia (10) vem com o arco', B.p.ammo.w === 10 && B.p.ammo.a === null, B.p.ammo);
  const noAlt = fightWith({ weapon: 'w_sword_2', alt: null }, mine());
  ok('Sem secundária: nada de botão Trocar', !C.options(noAlt, noAlt.p).some(o => o.type === 'swap'));
  noAlt.p.equip.alt = 'w_bow_1'; noAlt.p.status.stun = { turns: 1, stacks: 1 };
  ok('Atordoado: a troca fica travada (e diz por quê)', !C.swapLegal(noAlt, noAlt.p).ok && /Atordoado/.test(C.swapLegal(noAlt, noAlt.p).why));

  // munição: cada tiro gasta, o último vira porrete
  const shoot = (Bx, n) => { const evs = []; for (let i = 0; i < n && !Bx.over; i++) { Bx.e.hp = Bx.e.d.hpMax; evs.push(...act(Bx, 'strike', { p: 0, e: 4 })); } return evs; };
  B = fightWith({ weapon: 'w_bow_2', alt: 'w_sword_2' }, mine());
  let evs = shoot(B, 9);
  ok('Arco: 9 tiros deixam 1 flecha (o tiro conta mesmo errando)', B.p.ammo.w === 1 && evs.filter(e => e.t === 'ammo').length === 9, B.p.ammo);
  evs = shoot(B, 1);
  ok('Arco: a 10ª flecha esvazia — "Sem flechas!" e a arma vira porrete (1 casa, Força, sem regra de tiro)', B.p.dry && B.p.d.W.dry && B.p.d.range[0] === 1 && B.p.d.range[1] === 1 && B.p.d.W.stat === 'for' && !B.p.d.isBow && evs.some(e => e.t === 'text' && /Sem flechas/.test(e.text)), [B.p.d.range, B.p.d.W.stat]);
  ok('Porrete: 45% do dano do arco', B.p.d.W.dmg === Math.max(1, Math.round(D.items.w_bow_2.dmg * 0.45)));
  ok('Porrete: de longe não atira mais', !C.strikeLegal(B, B.p).ok);
  actSwap(B);
  ok('Arco vazio + troca: a espada volta e o arco vazio vai para as costas (0 flechas guardadas)', B.p.equip.weapon === 'w_sword_2' && !B.p.dry && B.p.ammo.a === 0 && B.p.ammo.w === null, B.p.ammo);
  const X = fightWith({ weapon: 'w_xbow_2', alt: null }, mine());
  shoot(X, 3);
  ok('Besta: 3 virotes e acabou', X.p.ammo.w === 0 && X.p.dry);
  const X2 = fightWith({ weapon: 'w_xbow_2', alt: null }, mine()); X2.e.status = {}; X2.e.hp = X2.e.d.hpMax;
  const hitX = act(X2, 'strike', { p: 0, e: 4 }).find(e => e.t === 'hit' && e.dst === 'e');
  ok('Besta: o tiro sai com a força dela (mult 1,6) e recuo 3', X2.p.d.moveRet === 3 && (!hitX || hitX.skill === 'strike'));

  // Chicote: arranca a arma; pegar do chão gasta a vez
  B = fightWith({ weapon: 'ua_chicote', alt: null }, mine());
  const ctx = { B, f: B.p, t: B.e, dmg: 5, skill: { id: 'strike' }, rt: 0 }; B.out = [];
  G.ITEM_RULES.desarme.onHit(ctx);
  ok('Chicote: golpe que acerta arranca a arma — o outro luta de punhos', B.e.disarmed && B.e.d.W.cls === 'fist' && B.out.some(e => e.t === 'ench' && e.id === 'desarme'), B.e.d.W.id);
  const pick = C.options(B, B.e).find(o => o.type === 'swap');
  ok('Chicote: o botão do desarmado vira "Pegar a arma"', pick && pick.ok && pick.pickup);
  B.e.disarmed = false; G.rederive(B.e); B.out = []; G.ITEM_RULES.desarme.onHit(ctx);
  ok('Chicote: arrancou, espera 3 turnos para arrancar de novo', !B.e.disarmed);
  B.round += 3; G.ITEM_RULES.desarme.onHit(ctx); B.out = null;
  ok('Chicote: 3 turnos depois arranca de novo', B.e.disarmed);
  const fistFoe = Object.assign(mine(), { weapon: 'w_fist_2' }), Bf = fightWith({ weapon: 'ua_chicote', alt: null }, fistFoe);
  G.ITEM_RULES.desarme.onHit({ B: Bf, f: Bf.p, t: Bf.e, dmg: 5, skill: { id: 'strike' }, rt: 0 });
  ok('Chicote: manopla não sai da mão', !Bf.e.disarmed);
  const Bp = fightWith({ weapon: 'w_sword_2', alt: null }, mine()); Bp.p.disarmed = true; G.rederive(Bp.p);
  actSwap(Bp);
  ok('Pegar a arma: a espada volta para a mão e a vez passa', !Bp.p.disarmed && Bp.p.d.W.id === 'w_sword_2' && !Bp.waiting);

  // Tocha: apaga a regra da criatura da noite; contra gente, nada
  const vamp = Object.assign(mine(), { name: 'Vampiro de Treino', creature: 'vampiro' });
  const Bt = fightWith({ weapon: 'ua_tocha', alt: 'w_bow_1' }, vamp);
  ok('Tocha: acesa na mão, o vampiro perde Sede e Névoa', Bt.e.lit && !Bt.e.d.rules.some(r => r.id === 'cr_vampiro'), Bt.e.d.rules.map(r => r.id));
  actSwap(Bt);
  ok('Tocha: guardada nas costas, a regra do vampiro volta', !Bt.e.lit && Bt.e.d.rules.some(r => r.id === 'cr_vampiro'));
  const Bh = fightWith({ weapon: 'ua_tocha', alt: null }, Object.assign(mine(), { creature: 'cacador' }));
  ok('Tocha: o caçador da trilha é gente — os laços dele continuam', !Bh.e.lit && Bh.e.d.rules.some(r => r.id === 'cr_cacador'));

  // Arco do Sopro: a mana no lugar da aljava
  const Bs = fightWith({ weapon: 'ua_sopro', alt: null }, mine()); Bs.p.pos = 0; Bs.e.pos = 4;
  const cost = G.breathCost(Bs.p);
  ok('Sopro: cada tiro custa 10% da mana máxima', cost === Math.max(1, Math.round(Bs.p.d.mpMax * 0.1)) && Bs.p.ammo.w === null, [cost, Bs.p.d.mpMax]);
  Bs.p.mp = cost - 1;
  ok('Sopro: sem mana, não atira (e diz quanto falta)', !C.strikeLegal(Bs, Bs.p).ok && /Sem fôlego/.test(C.strikeLegal(Bs, Bs.p).why));
  Bs.p.mp = cost + 5; Bs.p.cd = {}; Bs.turnOf = 'p'; Bs.turnStarted = true; Bs.waiting = true; Bs.e.hp = Bs.e.d.hpMax; C.act(Bs, { type: 'strike', id: 'strike' });
  ok('Sopro: o tiro paga a mana', Bs.p.mp === 5, Bs.p.mp);

  // rederive: troca não cura nem apaga o lugar
  const Br = fightWith({ weapon: 'w_sword_2', alt: 'w_bow_2' }, mine());
  Br.p.d.rules.push({ id: 'en_fogo', rt: 0, place: true }); Br.p.hp = Br.p.d.hpMax - 30; Br.p.dodgeK = 0.5; const dodge0 = Br.p.d.dodge;
  G.rederive(Br.p);
  ok('Troca: a vida perdida continua perdida, a regra do lugar fica e o cansaço da esquiva também', Br.p.hp === Br.p.d.hpMax - 30 && Br.p.d.rules.some(r => r.place) && Br.p.d.dodge <= dodge0 * 0.5 + 0.01, [Br.p.hp, Br.p.d.hpMax, Br.p.d.dodge, dodge0]);

  // ---- oponentes ----
  const pool = []; for (let i = 0; i < 400; i++) pool.push({ id: 'd' + i, name: 'Duelista ' + i, level: 10 + (i % 60), weapon: ['w_sword_2', 'w_axe_2', 'w_hammer_2', 'w_spear_2'][i % 4], league: i % 5 });
  const byL = [0, 1, 2, 3, 4].map(L => { const g = pool.filter(d => d.league === L); return g.filter(d => G.autoAlt(d)).length / g.length; });
  ok('Oponentes: Bronze nunca leva secundária; quanto mais forte a categoria, mais levam', byL[0] === 0 && byL[1] < byL[2] && byL[2] < byL[3] && byL[3] < byL[4] && byL[4] > 0.6, byL.map(x => x.toFixed(2)));
  ok('Oponentes: a mesma secundária para o mesmo oponente (sem sorteio a cada luta)', pool.every(d => G.autoAlt(d) === G.autoAlt(Object.assign({}, d))));
  ok('Oponentes: só arco ou besta do nível da categoria', pool.every(d => { const a = G.autoAlt(d); return !a || new RegExp(`^w_(bow|xbow)_${d.league}$`).test(a); }));
  ok('Oponentes: criatura, vertente, súdito, arqueiro e mago de cajado não ganham secundária',
    [{ creature: 'vampiro' }, { sub: 'zumbi' }, { minion: true }, { weapon: 'w_bow_3' }, { weapon: 'w_staff_3' }].every(x => G.autoAlt(Object.assign({ id: 'z', name: 'Z', level: 60, weapon: 'w_sword_3', league: 4 }, x)) === null));
  const vex = G.fighterFromFoe(D.rivals.vex);
  ok('Rivais: Vex leva uma besta nas costas (escrita à mão, como as runas)', vex.equip.alt === 'w_xbow_1' && vex.ammo === undefined);
  // a IA troca quando o arco da mão secou e há uma lâmina nas costas
  const dryFoe = Object.assign(mine(), { weapon: 'w_bow_2', alt: 'w_sword_2', ai: 'cauteloso' });
  const Ba = fightWith({ weapon: 'w_sword_2', alt: null }, dryFoe); Ba.e.ammo.w = 0; Ba.e.dry = true; G.rederive(Ba.e); Ba.p.pos = 3; Ba.e.pos = 4;
  ok('IA: arco seco e espada nas costas — ela troca', G.AI.choose(Ba, Ba.e).type === 'swap');
  const Bb = fightWith({ weapon: 'w_sword_2', alt: null }, Object.assign(mine(), { weapon: 'w_hammer_2', alt: 'w_xbow_2', ai: 'cacador' }));
  Bb.p.pos = 0; Bb.e.pos = 6; Bb.e.flags.swapRound = undefined;            // 6 casas: dentro do alcance da besta (2–6)
  { let n = 0; for (let i = 0; i < 40; i++) if (G.AI.choose(Bb, Bb.e).type === 'swap') n++; ok('IA: o caçador de martelo, com o herói longe, troca para a besta (na maior parte das vezes: quem pensa varia)', n >= 22, n); }
  Bb.p.pos = 6; Bb.e.pos = 7;
  ok('IA: colado, ele não troca para a besta (ela não atira a 1 casa)', G.AI.choose(Bb, Bb.e).type !== 'swap');
  // dois arcos (Aelin): colado, com o arco da mão carregado e o das costas seco, ela NÃO troca (o seco é um porrete de 45%)
  { let swaps = 0; for (let k = 0; k < 20; k++) { const Bc = fightWith({ weapon: 'w_sword_2', alt: null }, Object.assign(mine(), { weapon: 'w_bow_2', alt: 'w_bow_2', ai: 'cacador' }));
      Bc.e.ammo = { w: 9, a: 0 }; Bc.p.pos = 5; Bc.e.pos = 6; Bc.e.flags.swapRound = undefined; if (G.AI.choose(Bc, Bc.e).type === 'swap') swaps++; }
    ok('IA: arco carregado na mão e arco seco nas costas, colado — não troca para o seco', swaps === 0, swaps); }
});

section('Arma secundária na tela: espaço no inventário, botão Trocar, munição, tecla, ícones, avisos e a cena', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const inv = read('src/ui/inventory.js'), sc = read('src/scenes/combat.js'), inp = read('src/core/input.js'), css = read('css/game.css');
  // inventário: o espaço fica logo embaixo da Arma, e a grade do boneco tem 6 linhas (no computador e no celular deitado)
  const slots = eval(inv.match(/const SLOTS = (\[[\s\S]*?\n  \]);/)[1]), at = id => slots.find(x => x.id === id);
  ok('Inventário: 11 espaços, a Secundária embaixo da Arma na mesma coluna', slots.length === 11 && at('alt') && at('alt').col === at('weapon').col && at('alt').row === at('weapon').row + 1);
  const cells = new Set(slots.map(x => x.col + ':' + x.row));
  ok('Inventário: nenhum espaço em cima do outro, todos dentro das 6 linhas', cells.size === slots.length && slots.every(x => x.row >= 1 && x.row <= 6));
  ok('Inventário: o CSS do boneco tem 6 linhas nos dois tamanhos', (css.match(/grid-template-rows: repeat\(6, /g) || []).length >= 2 && !/inv__doll[^}]*repeat\(5,/.test(css));
  ok('Inventário: "Nas costas", "Trocar de mão" e soltar no espaço usam as regras do jogo', /equip\(sel\.idx, 'alt'\)/.test(inv) && /Game\.swapHands\(hero\)/.test(inv) && /dataset\.slot === 'alt' && D\.altOk\(it\)/.test(inv));
  // tecla: Q no teclado, L3 no controle, sem colidir com nenhuma outra
  const acts = eval(inp.match(/const ACTIONS = (\[[^\]]*\])/)[1]), pad = eval('(' + inp.match(/const PAD_MAP = (\{[^}]*\})/)[1] + ')'), keys = eval('(' + inp.match(/const DEFAULT_BINDINGS = (\{[\s\S]*?\n  \})/)[1] + ')');
  const others = Object.entries(keys).filter(([a]) => a !== 'swap').flatMap(([, ks]) => ks);
  ok('Tecla: Trocar de arma em Q (livre) e L3 no controle', acts.includes('swap') && keys.swap[0] === 'KeyQ' && !others.includes('KeyQ') && pad[10] === 'swap' && Object.values(pad).filter(a => a === 'swap').length === 1);
  ok('Tecla: a luta lê a ação "swap" (não a tecla crua)', /\['swap', \{ type: 'swap', id: 'swap' \}\]/.test(sc) && !/KeyQ/.test(sc));
  // ícones das peças novas (o botão e a loja usam o ícone da classe)
  ok('Ícones: besta, chicote e tocha existem', ['xbow', 'whip', 'torch'].every(n => iconNames.has(n) && iconNames.has(D.weaponClasses[n].icon)));
  // avisos de primeira vez: trocar, sem munição, desarmado — cada um com a tecla e o texto de toque
  ok('Avisos: trocar, sem munição e desarmado, com a tecla {swap} e o texto de toque', ['combat_swap', 'combat_dry', 'combat_disarmed'].every(id => D.firstTips[id] && /\{swap\}/.test(D.firstTips[id].text) && D.firstTips[id].touch && !/\{/.test(D.firstTips[id].touch)));
  // a cena responde a cada evento novo do motor
  ok('Cena: munição, troca (normal e do chão), desarme, tocha e tiro da besta têm resposta própria',
    /case 'ammo':/.test(sc) && /ev\.pickup/.test(sc) && /ev\.id === 'desarme'/.test(sc) && /ev\.id === 'tocha'/.test(sc) && /SHOOTS\[ev\.cls\] && !ev\.dry/.test(sc) && /xbow: 'arrow_shot'/.test(sc));
  ok('Cena: a troca da fase de chefe (sem alt) continua no caminho antigo', /case 'swap': if \(ev\.alt !== undefined \|\| ev\.pickup\)/.test(sc) && /case 'swap_phase':/.test(sc));
  ok('Cena: sem munição, o golpe vira pancada (som e gesto de porrete)', /const scls = ev\.dry \? 'staff' : ev\.cls/.test(sc) && /W0\.dry \? 'staff'/.test(sc) && /equip\.dry \? 'staff'/.test(read('src/render/gladiator.js')));
  // desenho: a secundária aparece nas costas; o boneco recebe o desenho certo dela (o Sopro é arco nas regras e 'sopro' no desenho)
  const eqSrc = read('src/render/gladiator.js'), bodySrc = read('src/render/body.js');
  ok('Desenho: equipLook leva a secundária (desenho e nível) e os dois bonecos a penduram nas costas',
    /alt: a \? \{ art: a\.art \|\| a\.cls, t: a\.tier \| 0[,}]/.test(eqSrc) && /this\._altArt\(c, J\)/.test(bodySrc) && /this\.equip\.alt/.test(eqSrc));
  ok('Desenho: besta, chicote e tocha têm golpe próprio (não caem no golpe da espada)', ['xbow', 'whip', 'torch'].every(k => new RegExp(k + ": \\['").test(eqSrc)));
  // botão: Golpear vira Atirar com munição, mostra a contagem, e Trocar diz o que vem para a mão
  ok('Botão: Atirar com munição, Pegar a arma quando desarmado, contagem no canto', /label: shooting \? 'Atirar' : 'Golpear'/.test(sc) && /'Pegar a arma'/.test(sc) && /a\.type === 'strike'/.test(sc) && /\.act__n\.is-empty/.test(css));
});

section('Anel do Imperador no espaço de anel, e os fundos sem corte', () => {
  const it = D.item('c_anel');
  ok('Anel do Imperador: é um anel (não um amuleto), com a regra imperial', it.slot === 'ring' && it.icon === 'ring' && it.rule === 'imperial' && it.rarity === 'legend');
  ok('Nenhuma peça chamada "Anel" ocupa o espaço de amuleto', Object.values(D.items).every(x => !(x.slot === 'charm' && /^Anel\b/.test(x.name))));
  const st = G.newHero({ name: 'Tessa', origin: 'humano', styleId: 'danca' });
  st.hero.bag.push('c_anel');
  ok('Veste no anel e não no amuleto', G.equip(st.hero, 'c_anel') && st.hero.equipment.ring === 'c_anel' && !st.hero.equipment.charm);
  const m = G.fighterFromHero(st.hero).d.m;
  ok('No dedo, continua dando +15% de ouro e de experiência', Math.abs(m.goldMul - 0.15) < 1e-9 && m.xpMul >= 0.15 - 1e-9, `${m.goldMul} ${m.xpMul}`);
  // saves de antes: usado como amuleto
  const old = G.newHero({ name: 'Tessa', origin: 'humano', styleId: 'danca' }); old.hero.equipment.charm = 'c_anel';
  const load = s => G.sanitize(JSON.parse(JSON.stringify(s))).hero;
  let h = load(old);
  ok('Save antigo sem anel no dedo: o Imperador passa para o anel e o amuleto fica livre', h.equipment.ring === 'c_anel' && h.equipment.charm === null && !h.bag.includes('c_anel'));
  old.hero.equipment.ring = 'an_eco'; h = load(old);
  ok('Save antigo com outro anel no dedo: o Imperador vai para a bolsa (não some)', h.equipment.ring === 'an_eco' && h.equipment.charm === null && h.bag.filter(x => x === 'c_anel').length === 1);
  const again = G.sanitize(JSON.parse(JSON.stringify(Object.assign({}, old, { hero: h })))).hero;
  ok('Carregar de novo não duplica', again.bag.filter(x => x === 'c_anel').length === 1 && again.equipment.ring === 'an_eco');
  old.hero.bag = Array.from({ length: 60 }, () => 'c_moeda'); h = load(old);
  ok('Bolsa cheia: o anel ainda entra (o limite não o engole)', h.bag[0] === 'c_anel' && h.bag.length === 60);
  // fundos (o desenho não roda aqui: confere o código)
  const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const ar = read('src/render/arena.js');
  ok('Arena e rua: nuvens desenhadas entre o céu e o cenário, sem recorte reto', ar.indexOf('c.drawImage(o.sky') < ar.indexOf('this.wx.drawSky(') && ar.indexOf('this.wx.drawSky(') < ar.indexOf('for (const l of o.layers) c.drawImage(') && !/rect\(0, 0, w, [^)]*\); c\.clip\(\); this\.wx\.drawSky/.test(ar));
  ok('Cenários em ladrilho usam AoB.stampRow (sem fresta entre as cópias)', ['plaza', 'region', 'forest', 'cave'].every(f => /AoB\.stampRow\(/.test(read(`src/render/${f}.js`))));
  ok('A tela do ladrilho é medida pelo tamanho real (sem coluna meio transparente na borda)', ['plaza', 'region', 'forest', 'cave', 'road'].every(f => !/x\.scale\(s, s\)/.test(read(`src/render/${f}.js`))));
});

// ---------- jogos de tempo: o aperto vale pelo que estava na tela ----------
section('jogos de tempo (bicos, armadilha, roubo)', () => {
  const tr = AoB.trail(30);                                     // ponteiro a 1 barra por segundo, um quadro a cada 16 ms
  for (let t = 0; t <= 160; t += 16) tr.push(t, t / 1000);
  const seen = tr.seen(150);
  ok('Vale o que estava na tela nos 30 ms antes do aperto, do mais novo ao mais velho', JSON.stringify(seen) === JSON.stringify([0.144, 0.128, 0.112]), seen);
  ok('Quadro desenhado depois do aperto não conta', !seen.includes(0.16));
  ok('Faixa que o ponteiro deixou há 70 ms já não vale', !tr.seen(150).some(x => x <= 0.08));
  tr.clear(); ok('Rodada nova não herda posição da anterior', tr.seen(150).length === 0);
  for (let t = 0; t < 5000; t += 16) tr.push(t, 0.5);
  ok('O rastro não cresce sem fim', tr.seen(1e9).length === 1 && tr.seen(4600).length > 0 && tr.seen(4000).length === 0);
  // as telas (não rodam aqui: confere o código)
  const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['side', 'unlocks', 'regions']) {
    const src = read(`src/ui/${f}.js`);
    ok(`${f}: o minijogo lê o dedo que DESCE (onPress e pressKeys), não o clique que sai ao soltar`, /UI\.onPress\((btn|go),/.test(src) && /UI\.pressKeys\(/.test(src) && /trail\.seen\(ts\)/.test(src) && !/UI\.btn\('(Agora!|Travar!)'[^)]*onClick/.test(src));
  }
});

section('Vigília: a árvore da Chama, velas, amanhecer e anjo', () => {
  const L = D.lineages.luz, node = id => D.linNodes[id];
  const mk = (lv = 30, nodes = [], o = {}) => { const st = G.newHero({ name: 'Ana', origin: 'humano', styleId: 'muralha', seed: 61 }); st.hero.level = lv; st.hero.lineage = 'luz'; st.hero.linNodes = nodes.slice(); st.hero.linPoints = 0; st.world.time = o.time == null ? 22 : o.time; return st; };
  const learn = (h, ids) => ids.map(id => G.learnLinNode(h, id));
  // ---- a árvore ----
  ok('13 nós: a raiz e três fileiras de 4, cada uma com a sua coroa', L.nodes.length === 13 && [0, 1, 2].every(r => L.nodes.filter(n => n.row === r && n.crown).length === 1));
  ok('todo nó com técnica aponta para uma que existe, e todo requisito para um nó que existe', L.nodes.every(n => (!n.skill || D.skills[n.skill]) && n.req.every(r => node(r))));
  ok('pontos próprios: 3 no nível 8, 5 no 20, 16 no 75', [8, 20, 75].map(lv => G.treePoints(mk(lv).hero, L)).join() === '3,5,16');
  const whole = L.nodes.reduce((a, n) => a + (n.crown && n.id !== 'lz_ac' ? 0 : n.cost), 0);
  ok('no nível máximo não cabe a árvore inteira (cerca de dois caminhos)', whole > G.treePoints(mk(75).hero, L), [whole, 16]);
  let h = mk(20).hero;
  ok('aprender gasta Pontos de Vigília, não os de linhagem', learn(h, ['lz_1', 'lz_a1', 'lz_a2']).every(Boolean) && G.treeLeft(h, L) === 1 && h.linPoints === 0);
  ok('com 1 ponto: entra o que custa 1; o de 2 fica fechado', G.linNodeState(h, 'lz_v1') === 'available' && G.linNodeState(h, 'lz_v2') === 'locked');
  h = mk(75).hero;
  ok('a coroa pede 6 pontos gastos', /6 pontos/.test(G.ownNodeLock(h, node('lz_ac')) || ''));
  learn(h, ['lz_1', 'lz_a1', 'lz_a2', 'lz_a3', 'lz_ac', 'lz_v1', 'lz_v2', 'lz_v3']);
  ok('uma coroa só', h.linNodes.includes('lz_ac') && /Uma coroa só/.test(G.ownNodeLock(h, node('lz_vc')) || '') && !G.learnLinNode(h, 'lz_vc'));
  h.mats.lagrima = 2; h.loadout = ['l_mark', 'l_lance'];
  ok('reacender pede 3 Lágrimas (e diz quantas faltam)', !G.canRespec(h, L).ok && /Falta/.test(G.canRespec(h, L).why));
  h.mats.lagrima = 3;
  ok('reacender devolve todos os pontos e tira as técnicas da barra', G.respec(h, L) && !h.linNodes.length && !h.loadout.length && !h.mats.lagrima && G.treeLeft(h, L) === 16);
  // ---- save v4 → v5 ----
  const old = mk(30); old.v = 4; old.hero.linNodes = ['lz_1', 'lz_2', 'lz_4']; old.hero.linPoints = 1; old.hero.loadout = ['l_smite', 'l_ward'].concat(old.hero.loadout).slice(0, 6);
  const viaSan = G.sanitize(JSON.parse(JSON.stringify(old)));
  ok('save v4 → v5: os pontos pagos voltam (1 + 4), o Castigo fica e os nós antigos saem', viaSan.v === AoB.SAVE_VERSION && viaSan.hero.linPoints === 5 && viaSan.hero.linNodes.join() === 'lz_1' && !viaSan.hero.loadout.includes('l_ward') && viaSan.hero.vigilNews === true);
  const viaMig = G.sanitize(G.migrateVigil(JSON.parse(JSON.stringify(old))));
  ok('pela migração do Save também, sem pagar duas vezes', viaMig.hero.linPoints === 5 && G.sanitize(JSON.parse(JSON.stringify(viaMig))).hero.linPoints === 5 && /MIGRATIONS\[4\] = Game\.migrateVigil/.test(fs.readFileSync(path.join(__dirname, '..', 'src/game/lineage.js'), 'utf8')));
  const sg = mk(30); sg.v = 4; sg.hero.lineage = 'sangue'; sg.hero.linNodes = ['sg_1']; sg.hero.linPoints = 2;
  ok('save v4 de outra linhagem: nada muda', (s2 => s2.hero.linPoints === 2 && !s2.hero.vigilNews)(G.sanitize(sg)));
  // ---- criaturas sombrias ----
  ok('criaturas sombrias: vampiro, zumbi e quem carrega Sombras; gente comum não', G.isDark({ creature: 'vampiro' }) && G.isDark({ sub: 'zumbi' }) && G.isDark({ lineage: 'sombras' }) && !G.isDark({}) && !G.isDark({ lineage: 'natureza' }));
  // ---- em luta ----
  const fight = (nodes, o = {}) => {
    const st = mk(o.lv || 40, nodes); st.hero.loadout = o.loadout || [];
    const foe = Object.assign({}, D.rivals.thalion, o.foe || {}, { id: 'tl_' + nodes.join(''), bag: {} });
    const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(foe), seed: o.seed || 9, foeDef: foe, night: o.night !== false, moon: o.moon || null });
    B.out = []; C.begin(B); C.advance(B); B.p.hp = B.p.d.hpMax = 1000; B.e.hp = B.e.d.hpMax = 5000; return B;
  };
  const R = G.ITEM_RULES.ln_luz, ctx = (B, extra) => Object.assign({ B, f: B.p, t: B.e }, extra);
  let B = fight(['lz_1']);
  ok('a luta começa com 1 de Chama, de 5', B.p.flame === 1 && B.p.flameMax === 5 && !B.e.flameMax);
  ok('cada Chama: +3% no dano e −3% no que leva', Math.abs(R.modDamage(ctx(B)) - 1.03) < 1e-9 && Math.abs(R.onTakeHit({ B, f: B.p, dmg: 100 }) - 97) < 1e-9);
  R.onGuard(ctx(B)); ok('Guardar acende mais uma', B.p.flame === 2);
  B.round = 3; R.onHurt(ctx(B)); R.onHurt(ctx(B)); ok('apanhar acende uma por rodada, não uma por golpe', B.p.flame === 3);
  B = fight(['lz_1', 'lz_v1']); B.p.hp = 500; R.onGuard(ctx(B)); ok('nó Vigília: guardar cura 3% e acende 2', B.p.flame === 3 && B.p.hp === 530);
  B = fight(['lz_1', 'lz_a1', 'lz_a2'], { loadout: ['l_mark', 'l_lance'] }); B.p.mp = 99; B.p.cd = {}; B.p.pos = 3; B.e.pos = 4;
  ok('Lança Solar: pede 2 de Chama', !C.skillLegal(B, B.p, 'l_lance').ok); B.p.flame = 4; let ev = act(B, 'l_lance');
  ok('Lança Solar queima a Chama inteira', ev.some(e => e.t === 'flame' && e.value === 0 && e.d === -4));
  B = fight(['lz_1', 'lz_a1', 'lz_a2', 'lz_a3', 'lz_ac'], { loadout: ['l_dawn'], moon: 'cheia' }); B.p.flame = 3; B.p.mp = 99; B.p.cd = {};
  ok('Amanhecer: pede 4 de Chama', !C.skillLegal(B, B.p, 'l_dawn').ok); B.p.flame = 5; ev = act(B, 'l_dawn', { p: 2, e: 6 });
  ok('Amanhecer: a noite e a lua acabam, o dia fica marcado e o oponente cega', B.night === false && B.moon === null && B.dawnSide === 'p' && !!B.e.status.blind && ev.some(e => e.t === 'dawn'));
  ok('depois do Amanhecer o vigia causa 20% a mais', Math.abs(R.modDamage(ctx(B)) - (1 + 0.03 * B.p.flame) * 1.2) < 1e-9);
  B = fight(['lz_1', 'lz_a1', 'lz_a2', 'lz_a3', 'lz_ac'], { loadout: ['l_dawn'], foe: { creature: 'vampiro' } }); B.p.flame = 5; B.e.flags.stunOnceUsed = true; ev = act(B, 'l_dawn', { p: 2, e: 6 });      // já gastou o "Firme!" do primeiro atordoamento
  ok('Amanhecer atordoa criatura sombria (quando acerta)', !!B.e.status.stun || ev.some(e => (e.t === 'miss' || e.t === 'dodge') && e.src === 'p'), ev.map(e => e.t));
  // velas
  B = fight(['lz_1', 'lz_v1', 'lz_v2'], { loadout: ['l_candle'], foe: { creature: 'vampiro' } }); B.p.hp = 500; B.p.flame = 2; ev = act(B, 'l_candle', { p: 3, e: 4 });
  ok('Acender Vela: gasta 1 de Chama e deixa a vela na casa', B.candles.length === 1 && B.candles[0].cell === 3 && ev.some(e => e.t === 'candle' && e.what === 'lit'));
  B.out = []; B.p.pos = 3; B.e.pos = 4; const hp0 = B.p.hp, e0 = B.e.hp; R.onTurn(ctx(B));
  ok('ao lado da vela: cura 4% e a criatura sombria perde 5%', B.p.hp - hp0 === 40 && e0 - B.e.hp > 0 && B.out.some(e => e.t === 'hit' && e.kind === 'vela'), [B.p.hp - hp0, e0 - B.e.hp]);
  B.p.pos = 8; B.e.pos = 9; const hp1 = B.p.hp; for (let i = 0; i < 4; i++) R.onTurn(ctx(B));
  ok('longe da vela não cura, e ela apaga depois de 4 turnos', B.p.hp === hp1 && B.candles.length === 0 && B.out.some(e => e.t === 'candle' && e.what === 'out'));
  // coroas
  B = fight(['lz_1', 'lz_v1', 'lz_v2', 'lz_v3', 'lz_vc']); B.p.hp = 50; B.out = []; B.dealDamage(B.e, B.p, 9999, {});
  ok('Último Vigia: o golpe mortal deixa de pé com 10% (mais o 1 que sobrou) e a Chama cheia', B.p.hp === 101 && B.p.flame === 5, [B.p.hp, B.p.flame]);
  B.dealDamage(B.e, B.p, 9999, {}); ok('uma vez por luta', B.p.hp === 0);
  B = fight(['lz_1', 'lz_l1', 'lz_l2', 'lz_l3', 'lz_lc']); B.out = []; B.p.pos = 0; B.e.pos = 9; for (let i = 0; i < 6; i++) R.onTurn(ctx(B));
  ok('Anjo Guardião: golpeia a cada 3 turnos, de qualquer distância', B.out.filter(e => e.t === 'ench' && e.id === 'anjo').length === 2);
  // Lanterna: ver o plano e calar
  B = fight(['lz_1', 'lz_l1', 'lz_l2'], { loadout: [] }); ev = C.step(B, { type: 'guard', id: 'guard' });
  ok('Olhos da Vigília: o plano do oponente é anunciado antes de ele agir', ev.some(e => e.t === 'intent' && e.type));
  ok('quem não tem os Olhos não vê plano nenhum', !C.step(fight(['lz_1']), { type: 'guard', id: 'guard' }).some(e => e.t === 'intent'));
  B = fight(['lz_1', 'lz_l1', 'lz_l2', 'lz_l3'], { loadout: ['l_beacon'] }); B.p.flame = 3; ev = act(B, 'l_beacon', { p: 2, e: 6 });
  ok('Farol: cala o oponente (quando acerta) e gasta 2 de Chama', ev.some(e => e.t === 'flame' && e.d === -2) && (!!B.e.status.silence || ev.some(e => (e.t === 'miss' || e.t === 'dodge') && e.src === 'p')));
  // ---- as telas (conferem o código) ----
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), csc = rd('src/scenes/combat.js'), pz = rd('src/scenes/plaza.js'), ar = rd('src/render/arena.js'), css = rd('css/game.css');
  ok('a luta mostra a Chama, as velas, o amanhecer e o plano do oponente', ["case 'flame'", "case 'candle'", "case 'dawn'", "case 'intent'", 'drawCandles(c)', "ev.kind === 'vela'"].every(k => csc.includes(k)) && /dawnTo\(time = 8\)/.test(ar) && /\.cb-flame__p\.on/.test(css) && /\.cb-intent/.test(css));
  ok('as cinco técnicas novas têm som, gesto, cor e palavra próprios', ['l_mark', 'l_lance', 'l_dawn', 'l_candle', 'l_beacon'].every(id => (csc.match(new RegExp(id + ':', 'g')) || []).length >= 3));
  ok('quem já era vigia é avisado uma vez na praça', /hr\.vigilNews/.test(pz) && /delete hr\.vigilNews/.test(pz) && /openSheet\('lin'\)/.test(pz));
});

// ======================================================================================================================
section('vigilia2', () => {
  const V = G.VIGIL;
  const mk = (o = {}) => { const st = G.newHero({ name: 'Ana', origin: 'humano', styleId: 'muralha', seed: 61 }), h = st.hero; h.level = o.L || 20;
    h.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 1, def: 3, pre: 2, sor: 1 }, h.level, 'humano'); h.equipment.weapon = o.w === undefined ? 'w_sword_2' : o.w; st.world.time = o.time == null ? 14 : o.time; return st; };
  const fight = (st, foeDef, o = {}) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(foeDef), seed: o.seed || 9, foeDef, night: !!o.night }); B.out = []; C.begin(B); C.advance(B); return B; };
  const duelOf = st => Object.assign({}, G.quickDuels(st)[1], { bag: {} });
  // ---- o Presente ----
  let st = mk(), h = st.hero; h.enchants.w_sword_2 = 'profano'; h.runes.w_sword_2 = { id: 'x', g: 1, w: 0 };
  let r = G.grantGift(st);
  ok('o Presente consagra a arma da mão e muda o nome', r.id === 'pg_w_sword_2' && h.equipment.weapon === r.id && / do Poupador$/.test(D.item(r.id).name) && D.item(r.id).relic && h.gift === 'given', r);
  ok('quem tinha Pacto Sombrio passa para a Bênção Solar; a runa vai junto', r.turned && h.enchants[r.id] === 'sagrado' && !h.enchants.w_sword_2 && !!h.runes[r.id] && !h.runes.w_sword_2);
  ok('não dá duas vezes', G.grantGift(st).already === true && h.equipment.weapon === 'pg_w_sword_2');
  ok('a consagrada recusa o profano e aceita os outros', !G.canEnchant(st, r.id, 'profano').ok && /Pacto Sombrio/.test(G.canEnchant(st, r.id, 'profano').why) && !/Pacto Sombrio/.test(G.canEnchant(st, r.id, 'fogo').why || ''));
  ok('não se vende', (g0 => { h.bag.push('pg_w_axe_2'); const sold = G.sell(h, 'pg_w_axe_2'); h.bag.pop(); return !sold && h.gold === g0; })(h.gold));
  const st2 = mk({ w: 'ob_w_sword_2' }); ok('arma de osso ou punhos: o Presente espera', G.grantGift(st2).pending && st2.hero.gift === 'pending' && G.grantGift(mk({ w: null })).pending);
  const bad = JSON.parse(JSON.stringify(st)); bad.hero.enchants['pg_w_sword_2'] = 'profano'; const san = G.sanitize(bad);
  ok('o save guarda a arma, o estado do Presente e os poupados; profano editado à mão vira sagrado', san.hero.equipment.weapon === 'pg_w_sword_2' && san.hero.gift === 'given' && san.hero.enchants.pg_w_sword_2 === 'sagrado'
    && G.sanitize(Object.assign(mk(), { hero: Object.assign(mk().hero, { spared: 4 }) })).hero.spared === 4);
  ok('o Rei copia em osso a peça de molde, não a consagrada', G.kingWeapon(h).weapon === 'w_sword_2');
  // ---- poupar ----
  let B = fight(st, duelOf(st)); const ch = hp => { B.e.hp = B.e.d.hpMax * hp; return G.spareChance(B); };
  ok('a chance é baixa e cresce com o dano: cheia 1%, metade 7%, um décimo 20%', Math.abs(ch(1) - 0.01) < 1e-9 && Math.abs(ch(0.5) - 0.07) < 1e-9 && ch(0.1) > 0.2 && ch(0.1) < 0.21);
  B.e.champion = true; ok('chefe e campeão aceitam metade', Math.abs(ch(0.5) - 0.035) < 1e-9); B.e.champion = false;
  const plain = fight(mk(), duelOf(mk()));
  ok('o botão aparece com a arma na mão, e não sem ela', C.options(B, B.p).some(o => o.type === 'spare' && o.ok) && !C.options(plain, plain.p).some(o => o.type === 'spare'));
  const dk = fight(st, Object.assign(duelOf(st), { creature: 'vampiro' }));
  ok('criatura sombria não se poupa', C.options(dk, dk.p).some(o => o.type === 'spare' && !o.ok && /sombrias/.test(o.why)));
  const spareOnce = (seed, hpFrac) => { const b = fight(st, duelOf(st), { seed }); b.e.hp = b.e.d.hpMax * hpFrac; b.turnOf = 'p'; b.turnStarted = true; b.waiting = true; const ev = C.act(b, { type: 'spare', id: 'spare' }); return { b, ev }; };
  let yes = null, no = null; for (let s = 1; s < 200 && !(yes && no); s++) { const t = spareOnce(s, 0.05); const e = t.ev.find(x => x.t === 'spare'); if (e && e.ok) yes = yes || t; else no = no || t; }
  ok('aceito: a luta acaba como vitória, sem morte', yes && yes.b.over && yes.b.result === 'win' && yes.b.spared === true && yes.b.e.hp > 0);
  ok('recusado: gasta o turno e entra em recarga', no && !no.b.spared && no.ev.some(x => x.t === 'spare' && !x.ok) && (no.b.over || !G.spareLegal(no.b, no.b.p).ok));
  const st3 = mk(); st3.hero.equipment.weapon = 'w_sword_2'; G.grantGift(st3); const rw = G.applyFightResult(st3, yes.b, duelOf(st3), 'win');
  ok('a vitória poupada conta', st3.hero.spared === 1 && rw.spared === 1 && st3.stats.wins === 1);
  const a0 = G.fighterFromHero(st3.hero).attrs.agi; st3.hero.spared = 30; const f30 = G.fighterFromHero(st3.hero);
  ok('cada poupado vale +1 de agilidade, mesmo acima do máximo', f30.attrs.agi === a0 + 29 && f30.spared === 30 && st3.hero.attrs.agi <= G.attrMax(st3.hero.level));
  ok('e +2% de dano contra criatura sombria (nada contra gente comum)', Math.abs(G.ITEM_RULES.poupados.modDamage({ f: f30, t: { creature: 'vampiro' } }) - 1.6) < 1e-9 && G.ITEM_RULES.poupados.modDamage({ f: f30, t: {} }) === 1 && G.heroXrules(st3.hero).includes('poupados'));
  // ---- o rito ----
  st = mk({ time: 14 }); h = st.hero; h.level = 20; const L = D.lineages.luz; for (const m in L.cost) h.mats[m] = L.cost[m];
  const rite = G.vigilRite(st), waves = [1, 2, 3, 4].map(n => G.vigilWave(st, rite, n));
  ok('quatro lutas: três sombras e o anjo do amanhecer', waves.slice(0, 3).every(w => w.creature === 'sombra' && !w.grant && !w.night && w.place === 'temple' && w.rules.includes('vigia') && w.quickXp === 0) && waves[3].grant === 'luz' && waves[3].name === 'Seraphiel' && waves[3].look.angel === 'serafim', waves.map(w => w.name));
  ok('o anjo não se cura (nenhuma técnica de cura): a luta não empata no teto de rodadas', waves[3].skills.every(id => { const sk = D.skills[id]; return sk && sk.kind !== 'heal' && !sk.heal; }));
  ok('a noite anda de onda em onda até o amanhecer', waves[0].hour > 19 && waves[1].hour > waves[0].hour && waves[2].hour < 5 && waves[3].hour >= 4 && waves[3].hour < 8);
  B = fight(st, waves[0]); B.out = []; const flames = () => B.out.filter(e => e.t === 'rite_flame');
  B.p.guard = true; G.vigilSnuff(B); ok('guardando, a chama aguenta', rite.flame === 3 && flames().pop().what === 'held');
  B.p.guard = false; G.vigilSnuff(B); ok('sem guardar, apaga um pavio', rite.flame === 2 && flames().pop().what === 'lost' && !B.over);
  G.vigilSnuff(B); G.vigilSnuff(B); ok('sem pavio o rito acaba em derrota', B.over && B.result === 'lose' && B.flameOut === true);
  let used = 0, turns = 0; for (let s = 1; s <= 12; s++) { const rt = G.vigilRite(st), w = G.vigilWave(st, rt, 1), b = fight(st, w, { seed: s });
    for (let i = 0; i < 12 && !b.over; i++) { b.p.hp = b.p.d.hpMax; const ev = C.step(b, { type: 'guard', id: 'guard' }); used += ev.filter(e => e.t === 'telegraph' && e.skill === 'vg_snuff').length; turns++; } }
  ok('a sombra usa o Sopro Frio de verdade, avisado antes', used >= 12, { used, turns });
  B = fight(st, waves[0]); B.p.hp = B.p.d.hpMax * 0.5; ok('entre as ondas: +20% da vida, sem passar de cheia', Math.abs(G.vigilBreath(st, B) - 0.7) < 1e-6 && (B.p.hp = B.p.d.hpMax, G.vigilBreath(st, B) === 1));
  const t0 = st.world.time; G.vigilDawn(st); ok('o rito termina às 6 h', st.world.time === 6 && t0 !== 6);
  st.world.time = 14; B = fight(st, waves[3]); B.over = true; B.result = 'win'; const rw4 = G.applyFightResult(st, B, waves[3], 'win');
  ok('vencer o anjo desperta a Vigília, paga o material e dá o Presente', rw4.lineage === 'luz' && h.lineage === 'luz' && Object.keys(L.cost).every(m => !h.mats[m]) && rw4.gift && rw4.gift.id === 'pg_w_sword_2' && st.world.time === 6, rw4.gift);
  const old = mk(); old.hero.lineage = 'luz'; old.hero.level = 25;
  ok('quem já era da Vigília refaz o rito pelo Presente, sem pagar', G.canRedoVigil(old).ok && G.vigilRite(old).redo === true);
  B = fight(old, G.vigilWave(old, G.vigilRite(old), 4)); B.over = true; B.result = 'win'; const rwO = G.applyFightResult(old, B, B.foeDef, 'win');
  ok('e não repete', rwO.gift && rwO.gift.id && !rwO.lineage && !G.canRedoVigil(old).ok);
  const lost = mk(); for (const m in L.cost) lost.hero.mats[m] = L.cost[m]; B = fight(lost, G.vigilWave(lost, G.vigilRite(lost), 2)); B.over = true; B.result = 'lose'; G.applyFightResult(lost, B, B.foeDef, 'lose');
  ok('perder no meio: nada de linhagem, o material fica e amanhece', !lost.hero.lineage && Object.keys(L.cost).every(m => lost.hero.mats[m] === L.cost[m]) && lost.world.time === 6 && !lost.hero.gift);
  // ---- as telas (conferem o código) ----
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), csc = rd('src/scenes/combat.js'), boot = rd('src/boot.js');
  ok('o jogo carrega as regras e a arte do rito', boot.includes("'src/game/vigil.js'") && boot.includes("'src/render/vigil.js'"));
  ok('a luta mostra a chama, as velas, o anjo descendo, o botão Poupar e passa de onda', ["case 'rite_flame'", "case 'spare'", 'nextWave()', 'R.VigilArt.brazier', 'R.VigilArt.candleRows', 'dawnTo(7)', "find('spare')"].every(k => csc.includes(k)));
});

section('vigilia3', () => {
  const L = D.lineages.luz, K = G.ORDER;
  const mk = (o = {}) => { const st = G.newHero({ name: 'Ana', origin: 'humano', styleId: 'muralha', seed: 61 }), h = st.hero; h.level = o.L || 20;
    h.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 1, def: 3, pre: 2, sor: 1 }, h.level, 'humano'); h.equipment.weapon = 'w_sword_2'; st.world.time = o.time == null ? 22 : o.time;
    h.lineage = o.lin === undefined ? 'luz' : o.lin; G.lineageLook(h); return st; };
  const fight = (st, foeDef, o = {}) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.foeFighter(st, foeDef), seed: o.seed || 9, foeDef, night: true }); B.out = []; C.begin(B); C.advance(B); return B; };
  const end = (st, B, def, res) => { B.over = true; B.result = res; return G.applyFightResult(st, B, def, res); };
  const nextNight = st => { st.world.day++; };
  // ---- dados ----
  ok('três rondas, quatro relíquias, cinco asas, quatro patentes', D.orderRoundOrder.length === 3 && D.orderRelicOrder.length === 4 && D.orderWingOrder.length === 5 && D.orderRanks.map(r => r.at).join() === '0,3,7,12');
  ok('toda relíquia tem peça, regra e ícone, não se sorteia e não se vende', D.orderRelicOrder.every(id => { const it = D.item(id), h = mk().hero; h.bag.push(id); return it && it.excl && it.relic && G.ITEM_RULES[it.rule] && iconNames.has(it.icon) && !G.sell(h, id); }));
  ok('toda ronda tem ícone e recompensa; toda asa tem sete cores', D.orderRoundOrder.every(t => iconNames.has(D.orderRounds[t].icon) && D.orderRounds[t].tears > 0) && D.orderWingOrder.every(id => D.orderWings[id].col.length === 7));
  // ---- quando dá para rondar ----
  ok('só quem jurou a Vigília, só à noite', !G.rondaAvailable(mk({ lin: null })).ok && !G.rondaAvailable(mk({ time: 14 })).ok && G.rondaAvailable(mk()).ok && G.rondaAvailable(mk({ time: 3 })).ok);
  ok('as patentes sobem com as rondas', [0, 2, 3, 6, 7, 11, 12, 40].map(G.orderRank).join() === '0,0,1,1,2,2,3,3');
  // ---- os lampiões ----
  let st = mk(), R = G.rondaStart(st);
  ok('a primeira ronda é a dos lampiões, todos apagados', R.type === 'lampioes' && R.lit.length === K.LAMPS && !R.lit.some(Boolean) && G.rondaStart(st) === R);
  G.rondaLight(st, 0); ok('a sombra apaga um aceso (e o bônus se perde)', G.rondaSnuff(st, 0) && !R.lit[0] && !R.perfect && !G.rondaSnuff(st, 0));
  for (let i = 0; i < K.LAMPS; i++) G.rondaLight(st, i);
  let def = G.rondaFoe(st);
  ok('com os cinco acesos a sombra é encurralada', R.stage === 'fight' && def.creature === 'sombra' && def.place === 'street' && !def.night && G.isDark(G.foeFighter(st, def)), def && def.name);
  let B = fight(st, def); const t0 = st.world.time, tears0 = G.orderTears(st.hero); let rw = end(st, B, def, 'win');
  ok('vencer fecha a ronda e paga as Lágrimas', rw.ronda && rw.ronda.tears === 3 && rw.ronda.bonus === 0 && G.orderTears(st.hero) === tears0 + 3 && !st.world.ronda && st.hero.order.rounds === 1, rw.ronda);
  ok('a luta de ronda não gasta horas', st.world.time === t0);
  ok('uma ronda por noite', !G.rondaAvailable(st).ok && G.rondaStart(st) === null); nextNight(st);
  ok('na noite seguinte há outra', G.rondaAvailable(st).ok);
  // ---- a escolta ----
  R = G.rondaStart(st); ok('a segunda é levar alguém para casa', R.type === 'escolta' && R.spot >= 0 && R.spot < K.SPOTS && !!R.escort);
  const wrong = (R.spot + 1) % K.SPOTS; let c1 = G.rondaCheck(st, wrong);
  ok('olhar a viela errada: nada lá, e o bônus se perde', c1.ok && !c1.found && !R.perfect && R.stage === 'go' && !G.rondaCheck(st, wrong).ok);
  ok('achar a sombra antes: luta sem surpresa', G.rondaCheck(st, R.spot).found && R.stage === 'fight' && !R.surprise && !G.rondaFoe(st).charged);
  def = G.rondaFoe(st); B = fight(st, def); rw = end(st, B, def, 'win');
  ok('depois da luta ainda falta chegar', rw.ronda.walk && st.world.ronda && st.world.ronda.stage === 'arrive' && st.hero.order.rounds === 1);
  const arr = G.rondaArrive(st); ok('chegando, a ronda paga', arr && arr.tears === 3 && st.hero.order.rounds === 2 && !st.world.ronda && G.rondaArrive(st) === null);
  const s2 = mk(); s2.hero.order = { rounds: 1, night: null, wings: [], wing: 'none' }; let R2 = G.rondaStart(s2);
  ok('passar pela viela certa sem olhar: o bote é de surpresa', !G.rondaPass(s2, (R2.spot + 1) % K.SPOTS) && G.rondaPass(s2, R2.spot) && R2.surprise && G.rondaFoe(s2).charged === true);
  // ---- quem não tem sombra ----
  nextNight(st); R = G.rondaStart(st); ok('a terceira é achar quem não tem sombra', R.type === 'reflexo' && R.lines.length === K.HOODS && R.pulses === 2);
  ok('duas falas estranhas: a fala sozinha não entrega', R.lines.filter(l => D.orderTalk.odd.includes(l)).length === 2 && D.orderTalk.odd.includes(R.lines[R.vamp]));
  const human = (R.vamp + 1) % K.HOODS, p1 = G.rondaPulse(st, human);
  ok('o clarão mostra: gente faz sombra', p1.ok && p1.vamp === false && R.pulses === 1 && R.perfect && !G.rondaPulse(st, human).ok);
  ok('o segundo clarão acha o vampiro, e tira o bônus', G.rondaPulse(st, R.vamp).vamp === true && R.pulses === 0 && !R.perfect && !G.rondaPulse(st, (R.vamp + 2) % K.HOODS).ok);
  ok('apontar certo começa a luta com um vampiro', G.rondaAccuse(st, R.vamp).right && R.stage === 'fight');
  def = G.rondaFoe(st);
  ok('o vampiro tem a árvore do Sangue, como os da rua', def.creature === 'vampiro' && def.lineage === 'sangue' && def.look.vamp && D.weakness.vampiro.includes('sagrado'));
  B = fight(st, def); const n0 = st.hero.order.rounds; rw = end(st, B, def, 'win');
  ok('na terceira ronda vira Chama e a Ordem dá as asas', rw.ronda.tears === 4 && rw.ronda.rankUp && rw.ronda.rank === 1 && rw.ronda.wings && st.hero.order.rounds === n0 + 1 && st.hero.order.wing === 'alvorada' && st.hero.look.wings === 'alvorada', rw.ronda);
  const s3 = mk(); s3.hero.order = { rounds: 2, night: null, wings: [], wing: 'none' }; R2 = G.rondaStart(s3); const out = G.rondaAccuse(s3, (R2.vamp + 1) % K.HOODS);
  ok('apontar errado perde a ronda da noite', out.ok && !out.right && !s3.world.ronda && !G.rondaAvailable(s3).ok && s3.hero.order.rounds === 2);
  // ---- perder ----
  const s4 = mk(); R2 = G.rondaStart(s4); for (let i = 0; i < K.LAMPS; i++) G.rondaLight(s4, i); def = G.rondaFoe(s4); B = fight(s4, def); rw = end(s4, B, def, 'lose');
  ok('perder a luta perde a ronda (sem Lágrimas)', rw.ronda.failed && !s4.world.ronda && !G.rondaAvailable(s4).ok && G.orderTears(s4.hero) === 0);
  const s5 = mk(); G.rondaStart(s5); s5.world.time = 10; ok('amanheceu: a ronda ficou para trás', G.rondaCurrent(s5) === null && !s5.world.ronda);
  const s6 = mk(); G.rondaStart(s6); s6.world.city = D.cityOrder[1]; ok('saiu da cidade: idem', G.rondaCurrent(s6) === null && !s6.world.ronda);
  // ---- a loja ----
  ok('relíquia não está na prateleira de nenhuma loja comum (só na da Ordem)', D.orderRelicOrder.every(id => !Object.values(D.regionShops).some(S => S.stock.some(e => e.id === id))));
  const sh = mk(), h = sh.hero;
  ok('sem Lágrimas não compra', !G.orderBuy(sh, 'rl_pavio').ok && /Lágrimas/.test(G.orderBuy(sh, 'rl_pavio').why));
  h.mats.lagrima = 40;
  ok('a patente tranca', !G.orderBuy(sh, 'rl_selo').ok && /patente Chama/.test(G.orderBuy(sh, 'rl_selo').why) && !G.orderBuy(sh, 'prata').ok);
  ok('comprar põe a relíquia na bolsa e cobra', G.orderBuy(sh, 'rl_pavio').ok && h.bag.includes('rl_pavio') && h.mats.lagrima === 32 && !G.orderBuy(sh, 'rl_pavio').ok);
  h.order = { rounds: 7, night: null, wings: ['alvorada'], wing: 'alvorada' };
  ok('cor de asa comprada já é vestida', G.orderBuy(sh, 'rubi').ok && h.order.wing === 'rubi' && h.look.wings === 'rubi' && h.mats.lagrima === 26);
  ok('troca e recolhe as cores que são suas', G.orderWear(h, 'alvorada') && h.look.wings === 'alvorada' && G.orderWear(h, 'none') && !h.look.wings && !G.orderWear(h, 'anil'));
  G.orderWear(h, 'rubi'); G.renounceLineage(h); ok('renunciar guarda as asas', !h.look.wings && !G.orderBuy(sh, 'anil').ok);
  h.lineage = 'luz'; G.lineageLook(h); ok('jurar de novo as devolve', h.look.wings === 'rubi');
  ok('a aparência não muda a força', (() => { const a = G.fighterFromHero(h), d = G.orderWear(h, 'none') && G.fighterFromHero(h); return a.d.hpMax === d.d.hpMax && a.d.atk === d.d.atk; })());
  // ---- as relíquias na luta ----
  const wear = (ids, lin = 'luz') => { const s = mk({ lin }); for (const id of ids) { const it = D.item(id); s.hero.equipment[it.slot] = id; } return s; };
  const plainDef = s => Object.assign({}, G.quickDuels(s)[1], { bag: {} });
  let w = wear(['rl_pavio']); B = fight(w, plainDef(w));
  ok('Pavio Eterno: começa com 3 de Chama (sem ele, 1)', B.p.flame === 3 && fight(mk(), plainDef(mk())).p.flame === 1, B.p.flame);
  w = wear(['rl_selo']); const dk = fight(w, Object.assign(plainDef(w), { creature: 'vampiro' })), lt = fight(w, plainDef(w));
  ok('Selo da Aurora: só a criatura sombria começa Alumiada', !!dk.e.status.lit && dk.e.status.lit.src === 'p' && !lt.e.status.lit);
  w = wear(['rl_rosario']); B = fight(w, plainDef(w)); B.p.hp = 100; const hp0 = B.p.hp; G.ITEM_RULES.rosario.onFlameSpend({ B, f: B.p, n: 3 });
  ok('Rosário de Cera: 4% da vida por Chama gasta', B.p.hp === hp0 + Math.round(B.p.d.hpMax * 0.12), [hp0, B.p.hp]);
  const spendIds = L.nodes.map(n => n.skill).filter(id => id && D.skills[id].flame);
  ok('e a luta chama essa regra quando uma técnica gasta Chama', spendIds.length > 0 && fs.readFileSync(path.join(__dirname, '..', 'src/game/combat.js'), 'utf8').includes('onFlameSpend({ B, f, n: burnt'));
  w = wear(['rl_espelho']); B = fight(w, plainDef(w)); const e0 = B.e.hp; G.ITEM_RULES.espelho_prata.onBlock({ B, f: B.p, a: B.e, dmg: 50 });
  ok('Espelho de Prata: devolve 40% do que passa pela guarda', B.e.hp === e0 - 20, [e0, B.e.hp]);
  // ---- save ----
  const sv = mk(); sv.hero.order = { rounds: 9, night: 4, wings: ['alvorada', 'rubi', 'rubi', 'zzz'], wing: 'rubi' }; sv.world.ronda = null; G.rondaStart(sv);
  let san = G.sanitize(JSON.parse(JSON.stringify(sv)));
  ok('o save guarda a patente, as cores e a ronda em curso', san.hero.order.rounds === 9 && san.hero.order.wings.join() === 'alvorada,rubi' && san.hero.order.wing === 'rubi' && san.hero.look.wings === 'rubi' && san.world.ronda && san.world.ronda.type === sv.world.ronda.type, san.world.ronda);
  const junk = JSON.parse(JSON.stringify(sv)); junk.hero.order = { rounds: -5, night: 'x', wings: 'tudo', wing: 'rubi' }; junk.world.ronda = { type: 'nada' }; san = G.sanitize(junk);
  ok('save mexido à mão não quebra', san.hero.order.rounds === 0 && san.hero.order.wing === 'none' && !san.hero.look.wings && !san.world.ronda);
  // ---- as telas (conferem o código) ----
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), boot = rd('src/boot.js'), plz = rd('src/scenes/plaza.js');
  ok('o jogo carrega as regras, o desenho, a tela e a cena', ["'src/game/order.js'", "'src/render/order.js'", "'src/ui/order.js'", "'src/scenes/ronda.js'"].every(f => boot.includes(f)) && boot.indexOf("'src/scenes/ronda.js'") < boot.indexOf("'src/scenes/plaza.js'"));
  ok('a praça põe a ronda na rua', ['AoB.Ronda.make', 'ronda.update(dt)', 'ronda.drawBack', 'ronda.drawTop', 'ronda.near()', 'ronda.pointer'].every(x => plz.includes(x)));
});

section('Alquimia: Destilaria, elixires, arremessos e quem pode beber', () => {
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const mk = (o = {}) => { const st = G.newHero({ name: 'Ana', origin: 'humano', styleId: 'muralha', seed: 77 }), h = st.hero; h.level = o.L || 10;
    h.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 1, def: 3, pre: 2, sor: 1 }, h.level, 'humano'); h.lineage = o.lin || null; h.sub = o.sub || null; return st; };
  const give = (st, id) => { for (const k in D.recipes[id].mats) st.hero.mats[k] = (st.hero.mats[k] || 0) + D.recipes[id].mats[k]; for (const k in D.recipes[id].items) st.hero.inventory[k] = (st.hero.inventory[k] || 0) + D.recipes[id].items[k]; };
  const dummy = Object.assign({}, G.quickDuels(mk())[1], { bag: {}, lineage: undefined });
  const fight = (st, o = {}) => { const def = Object.assign({}, dummy, o.def); const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: o.seed || 11, foeDef: def }); B.out = []; C.begin(B); C.advance(B); return B; };
  const turn = B => { B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; };
  const use = (B, id) => { turn(B); return C.act(B, { type: 'item', id }); };
  const opt = (B, id) => C.options(B, B.p).find(o => o.type === 'item' && o.id === id);
  // ---- dados ----
  ok('toda receita sai num consumível e pede coisas que existem', D.recipeOrder.every(id => { const R = D.recipes[id]; return D.consumables[R.out] && Object.keys(R.mats).every(m => D.mats[m]) && Object.keys(R.items).every(i => D.consumables[i]) && D.alchRanks[R.rank]; }));
  ok('o que se destila não se compra nem se vende', D.recipeOrder.every(id => { const c = D.consumables[D.recipes[id].out]; return c.excl && c.craft && !c.price && !c.sell; }));
  ok('cada cor de cogumelo é um ingrediente com ícone', D.shroomColors.every(c => D.mats['cog_' + c.id] && iconNames.has(D.mats['cog_' + c.id].icon)));
  ok('todo ícone de elixir e frasco existe', D.recipeOrder.every(id => iconNames.has(D.consumables[D.recipes[id].out].icon)));
  ok('as duas poções de vida avançadas só abrem no último posto', D.recipes.r_essencia.rank === 4 && D.recipes.r_seiva.rank === 4 && D.recipes.r_seiva.mats.seiva === 3 && D.recipes.r_seiva.items.pot_hp_l === 1 && D.recipes.r_essencia.mats.ess_vamp === 1);
  ok('a Seiva cura mais que a poção grande', D.consumables.pot_seiva.use.heal > D.consumables.pot_hp_l.use.heal);
  // ---- colher ----
  let st = mk(); const s0 = G.shrooms(st)[0];
  let r = G.harvestShroom(st, 0);
  ok('colher dá o ingrediente da cor', r.ok && r.mat === 'cog_' + s0.color && st.hero.mats[r.mat] === 1, r);
  ok('a mancha colhida não se colhe nem se come de novo no mesmo dia', !G.harvestShroom(st, 0).ok && !G.eatShroom(st, 0).ok);
  ok('e colher não conta como comer (pedido da cidade)', !Object.keys(G.regionState(st, 'cogumelos').did).includes('eaten'));
  // ---- destilar ----
  st = mk(); let c = G.brewCheck(st, 'r_forca');
  ok('sem ingrediente, diz o que falta', !c.ok && !c.locked && /^Falta/.test(c.why) && c.need.length === 2 && c.need.every(x => x.have === 0), c);
  c = G.brewCheck(st, 'r_essencia'); ok('receita de posto alto aparece trancada com o posto', !c.ok && c.locked && /Mestre-alquimista/.test(c.why), c);
  give(st, 'r_forca'); give(st, 'r_forca'); r = G.brew(st, 'r_forca');
  ok('destilar gasta e entrega; a primeira vez ensina o dobro', r.ok && st.hero.inventory.elx_forca === 1 && st.hero.mats.po_fada === 1 && st.hero.alchXp === D.alchXp.base + D.alchXp.first && st.world.alch.known.includes('r_forca'), [r, st.hero.alchXp]);
  r = G.brew(st, 'r_forca'); ok('a segunda vez dá só o básico', r.ok && !r.first && st.hero.alchXp === D.alchXp.base * 2 + D.alchXp.first && !(st.hero.mats.po_fada > 0));
  give(st, 'r_forca'); st.hero.inventory.elx_forca = 9; const before = st.hero.mats.po_fada;
  ok('com 9 na bolsa não gasta ingrediente', !G.brew(st, 'r_forca').ok && st.hero.mats.po_fada === before);
  st = mk(); st.hero.alchXp = D.alchRanks[1].xp - 1; give(st, 'r_forca'); r = G.brew(st, 'r_forca');
  ok('subir de posto é avisado e abre receitas', r.rankUp === D.alchRanks[1].name && G.alchRank(st.hero).r === 1 && !G.brewCheck(st, 'r_atordoa').locked, r);
  const san = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('o save guarda ofício, receitas, ingredientes e elixires', san.hero.alchXp === st.hero.alchXp && san.world.alch.known.includes('r_forca') && san.hero.inventory.elx_forca === 1);
  const junk = JSON.parse(JSON.stringify(st)); junk.hero.alchXp = 'muito'; junk.world.alch = { known: ['nada', 3] }; const j = G.sanitize(junk);
  ok('save mexido à mão não quebra', j.hero.alchXp === 0 && !j.world.alch && G.brew(j, 'r_forca').why !== undefined, [j.hero.alchXp, j.world.alch]);
  // ---- beber e arremessar na luta ----
  st = mk(); Object.assign(st.hero.inventory, { elx_forca: 1, elx_vento: 1, elx_pedra: 1, po_atordoa: 1, po_enfraquece: 1, frasco_veneno: 1, pot_vigor: 1, pot_seiva: 1, elx_luz: 1, pot_pura: 1, frasco_solar: 1, frasco_cova: 1 });
  let B = fight(st); use(B, 'elx_forca'); ok('Elixir de Força: fúria, e gasta o turno', B.p.status.fury && !B.p.bag.elx_forca);
  B = fight(st); B.p.status.net = { turns: 2 }; use(B, 'elx_vento'); ok('Elixir de Vento: esquiva e solta a rede', B.p.status.evade && !B.p.status.net);
  B = fight(st); use(B, 'elx_pedra'); ok('Elixir de Pedra: barreira de 30% da vida', B.p.status.barrier && Math.abs((B.p.shield || B.p.status.barrier.amount || 0) / B.p.d.hpMax - 0.3) < 0.02, [B.p.shield, B.p.status.barrier]);
  for (const [id, stId] of [['po_atordoa', 'stun'], ['po_enfraquece', 'sapped'], ['frasco_veneno', 'poison'], ['frasco_cova', 'plague']]) {
    B = fight(st); B.e.d.statusResist = 0; const hp = B.e.hp, ev = use(B, id);
    ok(`${D.consumables[id].name}: aplica o estado sem dano direto`, B.e.status[stId] && B.e.hp >= hp - B.e.d.hpMax * 0.2 && ev.some(e => e.t === 'attack' && e.cls === 'throw' && e.item === id), [stId, Object.keys(B.e.status), hp - B.e.hp]);
  }
  B = fight(st); const e0 = B.e.hp; use(B, 'frasco_solar'); ok('Frasco Solar: dano e fogo', B.e.hp < e0 && B.e.status.burn);
  B = fight(st); B.p.hp = 10; use(B, 'pot_vigor'); ok('Poção de Vigor: cura metade e dá fúria', B.p.hp === 10 + Math.round(B.p.d.hpMax * 0.5) && B.p.status.fury && B.p.flags.heals === 1, [B.p.hp, B.p.d.hpMax]);
  B = fight(st); B.p.hp = 10; B.p.status.poison = { turns: 3, power: 0.04 }; B.p.status.burn = { turns: 3, power: 0.08 }; use(B, 'elx_luz'); ok('Elixir de Luz: cura e tira os estados ruins', B.p.hp > 10 && !B.p.status.poison && !B.p.status.burn);
  B = fight(st); B.p.hp = 10; use(B, 'pot_seiva'); ok('Poção de Seiva: 90% da vida', B.p.hp === 10 + Math.round(B.p.d.hpMax * 0.9), [B.p.hp, B.p.d.hpMax]);
  B = fight(st); B.p.flags.heals = G.HEAL_CAP; ok('a Seiva entra no limite de poções de vida', !opt(B, 'pot_seiva').ok);
  B = fight(st); B.p.status.sapped = { turns: 2 };
  const plain = fight(st); const dmgOf = X => { let n = 0; for (let k = 0; k < 40; k++) { X.e.hp = X.e.d.hpMax; X.p.pos = X.e.pos - 1; turn(X); X.p.status = X === B ? { sapped: { turns: 2 } } : {}; C.act(X, { type: 'strike', id: 'strike' }); n += X.e.d.hpMax - X.e.hp; if (X.over) break; } return n; };
  const a1 = dmgOf(B), a0 = dmgOf(plain); ok('Enfraquecido bate menos (mesma semente)', a1 < a0 && a1 > a0 * 0.7, [a1, a0]);
  // ---- quem pode beber ----
  st = mk({ lin: 'sangue' }); Object.assign(st.hero.inventory, { pot_hp_m: 1, pot_essencia: 1, pot_seiva: 1, xp_carne: 1 });
  B = fight(st); B.p.hp = 10;
  ok('vampiro não bebe poção comum nem a de Seiva, e a luta diz por quê', !opt(B, 'pot_hp_m').ok && /Essência/.test(opt(B, 'pot_hp_m').why) && !opt(B, 'pot_seiva').ok);
  ok('vampiro bebe a de Essência', opt(B, 'pot_essencia').ok);
  let threw = ''; try { use(B, 'pot_hp_m'); } catch (e) { threw = e.message; } ok('e forçar a poção é recusado', /item ilegal/.test(threw), threw);
  st.hero.hpf = 0.3; ok('fora da luta também não desce', G.drinkOutside(st, 'pot_hp_m') === 0 && st.hero.inventory.pot_hp_m === 1 && G.drinkOutside(st, 'pot_essencia') > 0);
  st = mk({ sub: 'zumbi' }); Object.assign(st.hero.inventory, { pot_hp_s: 1, pot_essencia: 1, pot_seiva: 1, pot_vigor: 1, xp_carne: 1 });
  B = fight(st); B.p.hp = 10;
  ok('Morto-Vivo não bebe nenhuma poção de cura', ['pot_hp_s', 'pot_essencia', 'pot_seiva', 'pot_vigor'].every(id => !opt(B, id).ok));
  ok('mas come a Carne em Conserva', !D.consumables.xp_carne.pocao && !G.potionWhy(B.p, D.consumables.xp_carne) && opt(B, 'xp_carne').ok, opt(B, 'xp_carne'));
  // ---- rivais vampiros ----
  const mortal = Object.assign({}, dummy, { id: 'duel_hard', quick: true, league: 4, sub: null, creature: null }); delete mortal.bag;
  const vamp = Object.assign({}, mortal, { lineage: 'sangue' }), pots = b => Object.keys(b).filter(id => D.consumables[id].pocao);
  ok('rival vampiro não leva poção de cura; o mortal igual leva', !pots(G.foeBag(vamp)).length && pots(G.foeBag(mortal)).length > 0, [G.foeBag(vamp), G.foeBag(mortal)]);
  // ---- telas (conferem o código) ----
  const boot = rd('src/boot.js'), ui = rd('src/ui/regions.js');
  ok('o jogo carrega as regras e a tela', boot.includes("'src/game/alchemy.js'") && boot.includes("'src/ui/alchemy.js'") && boot.indexOf("'src/ui/regions.js'") < boot.indexOf("'src/ui/alchemy.js'"));
  ok('o Vale tem a Destilaria e a mancha dá para colher', rd('src/game/regions.js').includes("id: 'still'") && ui.includes('Game.harvestShroom') && ui.includes('AoB.AlchemyUI.open'));
  ok('todo cartão de poção de cura do jogo está marcado como poção', Object.values(D.consumables).every(c => !(c.use && c.use.heal) || c.pocao || /^xp_/.test(c.id)), Object.values(D.consumables).filter(c => c.use && c.use.heal && !c.pocao).map(c => c.id));
});

section('Gráficos: luzes da luta (docs/GRAFICOS.md)', () => {
  // o módulo roda aqui com uma tela de mentira: só a conta das luzes importa, não o desenho
  const vm = require('vm'), draws = [], ctx2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
  const set = { reduceFlash: false }, box = { AoB: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), bus: { on() {} }, canvas: (w, h) => ({ width: w, height: h, getContext: () => ctx2d }), Settings: { get: k => set[k] } } };
  box.window = box; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/render/lights.js'), 'utf8'), box); const R = box.AoB.Render, L = new R.Lights(), c = { globalAlpha: 1, drawImage() { draws.push(c.globalAlpha); } };
  const pool = L.l.slice(); for (let i = 0; i < 60; i++) L.flash(i, 0, { r: 80, a: 0.9 });
  ok('60 clarões seguidos reaproveitam as mesmas luzes (nada novo é criado)', L.l.length === pool.length && L.l.every((q, i) => q === pool[i]), L.l.length);
  L.level(1); const sum = L.l.reduce((a, q) => a + (q.on ? q.p : 0), 0) * L.k; ok('a soma do brilho tem teto, por mais clarões que haja', sum <= 1.41, sum);
  L.drawBack(c, 0); L.drawFront(c); ok('nenhum carimbo de luz chega a cobrir quem luta (até 85% atrás, até 45% na frente)', draws.length > 0 && draws.every(a => a <= 0.85) && c.globalAlpha === 1, Math.max(...draws));
  const full = L.k; set.reduceFlash = true; L.level(1); ok('"menos flashes" corta a luz dos clarões pela metade', Math.abs(L.k - full / 2) < 1e-9); set.reduceFlash = false;
  for (let i = 0; i < 60; i++) L.update(1 / 60); ok('todo clarão se apaga sozinho', L.l.every(q => !q.on) && L.peak() === 0);
  L.begin(); for (let i = 0; i < 30; i++) L.steady(0, 0, 10, '1,2,3', 0.5); ok('luzes acesas também têm limite', L.ns === L.s.length && L.ns <= 8, L.ns);
  const o = {}; L.flash(0, 0, { r: 60 }); L.level(1); L.at(40, 0, o); const right = o.fx; L.at(-40, 0, o); ok('a sombra foge do clarão, para o lado oposto', right > 0 && o.fx < 0, [right, o.fx]);
  ok('cores em qualquer escrita viram a mesma luz', R.rgbOf('#ff8000') === '255,128,0' && R.rgbOf('rgba(1,2,3,.5)') === '1,2,3' && R.rgbOf('9,8,7') === '9,8,7' && R.rgbOf('rgba(255,140,60,') === '255,140,60');
});

section('Gráficos: partículas, rastro da lâmina e impacto (docs/GRAFICOS.md)', () => {
  const vm = require('vm'), calls = {}, ctx2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => { calls[k] = (calls[k] || 0) + 1; }, set: (t, k, v) => (t[k] = v, true) });
  const set = {}, src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), lib = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t, cosmetic: { next: Math.random }, bus: { on() {} }, canvas: () => ({ getContext: () => ctx2d }), Settings: { get: k => set[k] } };
  const box = { AoB: lib, performance }; box.window = box; vm.runInNewContext(src('src/render/lights.js'), box); vm.runInNewContext(src('src/render/fx.js'), box); const R = lib.Render, dt = 1 / 60;
  const fx = new R.FX(), same = fx.p.slice(), cols = ['#111', '#222', '#333']; fx.ground = 100;
  for (let i = 0; i < 90; i++) { fx.spark(0, 0, { n: 26, color: cols[i % 3], kind: ['spark', 'puff', 'frag', 'ember'][i % 4] }); fx.update(dt); }
  ok('partículas reaproveitadas: 2.340 faíscas usam sempre os mesmos 320 objetos', fx.count === 320 && fx.p.length === 320 && new Set(fx.p).size === 320 && same.every(q => fx.p.includes(q)), fx.count);
  for (const k in calls) delete calls[k]; fx.drawMatter(ctx2d); fx._drawParticles(ctx2d, true); ok('320 partículas saem em poucos lotes (no máximo 48, eram 320 desenhos)', calls.fill > 0 && calls.fill <= 48, calls.fill);
  for (let i = 0; i < 200; i++) fx.update(dt); ok('todas somem sozinhas', fx.count === 0);
  fx.chips(0, 60, { n: 12, color: '#abc', dir: -1.57 }); let low = 0; for (let i = 0; i < 90 && fx.count; i++) { fx.update(dt); for (let j = 0; j < fx.count; j++) low = Math.max(low, fx.p[j].y); } ok('as lascas quicam e param na areia, nunca atravessam o chão', low > 95 && low <= 116.01, low);
  // rastro
  const r = new R.Ribbon(); r.start('#fff', true); for (let i = 0; i < 12; i++) { r.track({ x: i * 2, y: 0 }, { x: 0, y: 50 }, i * dt, 900); r.update(dt); } ok('arma parada ou devagar não deixa rastro', r.n === 0, r.n);
  for (let i = 0; i < 8; i++) { r.track({ x: 24 + i * 40, y: 0 }, { x: 0, y: 50 }, (12 + i) * dt, 900); r.update(dt); } ok('arma rápida deixa a faixa, que passa pelos pontos da ponta', r.n >= 7 && r.q[r.n - 1].x === 304, r.n);
  for (let i = 0; i < 40; i++) r.update(dt); ok('a faixa some depois do golpe', r.n === 0);
  const eng = src('src/core/engine.js'), csc = src('src/scenes/combat.js');
  ok('o tremor é suave (sem sorteio por quadro) e tem perfil leve, pesado e de feitiço', !/Math\.random/.test(eng.slice(eng.indexOf('_draw() {'), eng.indexOf('_drawIris'))) && ['light', 'heavy', 'special'].every(k => new RegExp(k + ': \\{ f:').test(eng)) && /'special' : heavy \? 'heavy' : 'light'/.test(csc));
  ok('no congelamento a imagem fica no ponto exato (sem voltar um passo)', /const alpha = this\.acc \/ STEP/.test(eng));
  ok('o rastro é desenhado antes dos lutadores e a poeira antes da camada da noite', csc.indexOf('fx.trails.p.draw(c)') < csc.indexOf('p.draw(c, alpha); c.globalAlpha = 1; drawVeil') && csc.indexOf('fx.drawMatter(c)') < csc.indexOf('arena.drawFront(c'));
});

section('Gráficos: planos do cenário e plateia (docs/GRAFICOS.md)', () => {
  const vm = require('vm'), src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), log = [], grad = { addColorStop() {} };
  const mk = cv => new Proxy({ canvas: cv, tx: 0 }, { get: (t, k) => k in t ? t[k] : /Gradient/.test(k) ? () => grad : k === 'translate' ? dx => { t.tx += dx; } : k === 'drawImage' ? (...a) => { if (cv.main) log.push({ cv: a[0], x: a[a.length > 5 ? 5 : 1] + t.tx, w: a[a.length > 5 ? 7 : 3], n: a.length }); } : k === 'getTransform' ? () => ({ a: 1, e: 0 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
  const canvas = (w = 1, h = 1) => { const cv = { width: w, height: h }; cv.getContext = () => cv.c || (cv.c = mk(cv)); return cv; };
  const lib = Object.assign(Object.create(AoB), { canvas, bus: { on() {} }, Gfx: null, Settings: { get: () => false }, Render: {}, cosmetic: AoB.cosmetic || { next: Math.random, float: (a, b) => a + (b - a) * Math.random() } }), box = { AoB: lib, performance, setTimeout, console }; box.window = box;
  for (const f of ['sky', 'lights', 'arena']) vm.runInNewContext(src(`src/render/${f}.js`), box);
  const R = lib.Render, w = 844, h = 390, places = [{}, { place: 'forest' }, { place: 'street' }, { place: 'road', biome: 'serra' }, { place: 'temple' }]; let bare = 0, back = 0, area = 0, fans = 0;
  for (const o of places) {
    const ar = new R.Arena(Object.assign({ theme: 'sand', crowd: 0.8, seed: 5, time: 14, city: AoB.Data.cities[Object.keys(AoB.Data.cities)[0]] }, o)); ar.resize(w, h, 2); if (!o.place) { area = (ar.skyH + ar.layers.reduce((s, l) => s + l.h * l.w / w, 0)) / h; fans = ar.audience.length; }
    for (const z of [1.07, 1.17]) for (const sg of [-1, 1]) {
      const pan = sg * w / 2 * (1 - 1 / z), x0 = w / 2 + pan - w / 2 / z, x1 = w / 2 + pan + w / 2 / z, main = canvas(w, h); main.main = 1; log.length = 0; ar.draw(main.getContext('2d'), 1, pan);
      for (const l of ar.layers.concat({ cv: ar.static_, w })) { const d = log.find(q => q.cv === l.cv); if (!d || (l.w > w - 2 && (d.x > x0 + 0.01 || d.x + d.w < x1 - 1))) bare++; }
    }
    for (let i = 1; i < ar.layers.length; i++) if (ar.layers[i].f < ar.layers[i - 1].f - 1e-9) back++;
  }
  ok('nenhum plano descobre a borda, nem com a câmera no extremo (5 lugares)', bare === 0, bare); ok('os planos vão do mais longe ao mais perto', back === 0, back);
  ok('a arena pinta bem menos que as duas telas cheias de antes', area < 1.45, area.toFixed(2)); ok('só parte da plateia é viva (o resto está pintado no degrau)', fans > 15 && fans < 90, fans);
  const ar = src('src/render/arena.js'), sc = src('src/scenes/combat.js');
  ok('com "reduzir movimento" os planos andam juntos (sem paralaxe)', /panNow = AoB\.Settings\.get\('reduceMotion'\) \? 0 : pan;\s+arena\.draw\(c, 1, panNow\)/.test(sc));
  ok('a beira da estrada não tem luz de tocha (não há tochas lá)', /get torchLit\(\) \{ if \([^)]*this\.place === 'road'/.test(ar));
});

section('Áudio: a batida soa junto com a imagem (docs/GRAFICOS.md)', () => {
  const vm = require('vm'), src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), started = [], gains = [], pans = [], targets = [];
  const node = x => Object.assign({ connect() {} }, x), param = (v, on) => ({ value: v, setTargetAtTime(...z) { if (on) on.push(z); }, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const ctx = { currentTime: 10, state: 'running', createGain: () => { const n = node({ gain: param(1) }); gains.push(n); return n; }, createStereoPanner: () => { const n = node({ pan: param(0) }); pans.push(n); return n; },
    createBufferSource: () => node({ playbackRate: param(1), start(w, off) { started.push([w - 10, off || 0]); }, stop() {} }) };
  // gravação de mentira: sopro fraco, batida, cauda
  const rec = (pre, amp, sr = 8000) => { const d = new Float32Array(sr); for (let i = 0; i < sr; i++) { const s = i / sr; d[i] = (s < pre ? 0.05 : amp * Math.exp(-(s - pre) * 12)) * (i % 2 ? 1 : -1); } return { duration: 1, sampleRate: sr, getChannelData: () => d }; };
  const AoB = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), bus: { on() {}, emit() {} }, Settings: { get: () => 0 }, cosmetic: { next: () => 0.5 }, AudioManifest: { golpe: { group: 'combat', files: ['g1', 'g2'] }, corte: { group: 'combat', files: ['c1'] } } };
  const box = { AoB, console, Math, Float32Array, document: { addEventListener() {} } }; box.window = box; box.globalThis = box; vm.runInNewContext(src('src/core/audio.js'), box);
  const A = AoB.Audio; A.ctx = ctx; A.bus = { sfx: node({}), amb: node({}) }; A.buffers = { g1: rec(0.12, 0.9), g2: rec(0, 0.3), c1: rec(0.3, 0.8) };
  const m = A.measure(A.buffers.g1.getChannelData(0), 8000); ok('acha onde a batida começa depois do sopro', Math.abs(m.on - 0.12) < 0.013, m.on);
  A.play('golpe', { variant: 0, hit: true, vol: 0.5 }); const s0 = started.pop(), v0 = gains[gains.length - 1].gain.value; ok('golpe: pula o sopro e soa já', s0[0] === 0 && Math.abs(s0[1] - 0.114) < 0.013, s0);
  A.play('golpe', { variant: 1, hit: true, vol: 0.5, minGap: 0 }); const s1 = started.pop(), v1 = gains[gains.length - 1].gain.value; ok('gravação que já começa batendo não é cortada', s1[1] < 0.007, s1); ok('a variante mais fraca sobe e a mais forte desce (o peso manda no volume)', v1 > v0, [v0, v1]);
  A.play('golpe', { variant: 0, minGap: 0 }); ok('sem pedir, o som toca do começo e no volume pedido', started.pop()[1] === 0 && gains[gains.length - 1].gain.value === 1);
  A.play('corte', { peakAt: 0.1, jitter: 0 }); const c1 = started.pop(); ok('corte que chegaria tarde entra adiantado', c1[0] === 0 && Math.abs(c1[1] - 0.2) < 0.03, c1);
  A.play('corte', { peakAt: 0.5, jitter: 0, minGap: 0 }); const c2 = started.pop(); ok('corte que chegaria cedo espera', c2[1] === 0 && Math.abs(c2[0] - 0.2) < 0.03, c2);
  A.under = node({ gain: param(1, targets) }); A.dip(1); ok('golpe forte: música cede e volta ao volume cheio', targets.length === 2 && targets[0][0] === 0.5 && targets[1][0] === 1 && targets[1][1] > targets[0][1], targets);
  // na luta: todo som de acerto pede o alinhamento, e a posição sai de uma largura que existe na cena
  const sc = src('src/scenes/combat.js'), hs = sc.slice(sc.indexOf('function hitSound('), sc.indexOf('\n    }\n', sc.indexOf('function hitSound(')));
  ok('todo som de acerto é alinhado', (hs.match(/A\.play\(/g) || []).length === (hs.match(/hit: true/g) || []).length && (hs.match(/A\.play\(/g) || []).length === 5, hs.match(/A\.play\(/g));
  ok('o lado do som usa a largura da cena (w), não um campo que não existe', /const panOf = x => clamp\(\(x - w \/ 2\) \/ \(w \/ 2\)/.test(sc) && /let P, B, hero, foe, pu, arena, fx, w = 960/.test(sc));
  const mf = {}; new Function('window', src('src/data/audio-manifest.js'))(mf); const fl = sc.match(/const FLOOR_SND = \{([^}]*)\}/)[1].match(/step_\w+/g); ok('o som do passo de cada chão existe', fl.length === 8 && fl.every(x => mf.AoB.AudioManifest[x]), fl);
});

section('Gráficos: resolução conforme os quadros reais (docs/GRAFICOS.md)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/core/engine.js'), 'utf8'), N = new Function(src.slice(src.indexOf('  class Nitidez {'), src.indexOf('  const Engine = {')) + '; return Nitidez;')();
  // aparelho de mentira: custo do quadro em função da resolução, preso à taxa da tela
  const run = (cost, sec, o = {}) => { const S = o.S || new N(); let d = o.d || 1.5, t = 0, log = []; S.scene(); while (t < sec) { const gap = cost(d, t); t += gap / 1000; const r = S.step(gap, o.work ? o.work(t) : 5, d); if (r) { log.push([+t.toFixed(1), d, r]); d = r; } } return { d, log, S }; };
  const fast = run(() => 16.7, 30), weak = run(d => 8 + 18 * d * d, 30), mid = run(d => 2 + 11 * d * d, 30);
  ok('aparelho rápido: não mexe', fast.d === 1.5 && !fast.log.length, fast.log); ok('celular fraco (48 ms): desce até 1 em menos de 10 s', weak.d === 1 && weak.log.length === 2 && weak.log[1][0] < 10, weak.log); ok('celular médio: para no nível que basta', mid.d === 1.25 && mid.log.length === 1, mid.log);
  const lock = run(() => 33.3, 60); ok('preso a 30 quadros pela bateria: tenta uma vez, devolve e não insiste', lock.d === 1.5 && lock.log.length === 2, lock.log);
  ok('um soluço de 1 s não baixa a resolução', !run((d, t) => (t > 5 && t < 6 ? 45 : 16.7), 20).log.length); ok('travadas isoladas não contam', !run((d, t) => (Math.floor(t) % 2 && t % 1 < 0.13 ? 180 : 16.7), 20).log.length);
  const again = run(() => 16.7, 20, { S: weak.S, d: 1 }), up = run(() => 16.7, 10, { S: again.S, d: 1 }); ok('folgado por 15 s: sobe um nível na próxima cena, não no meio da luta', again.d === 1 && up.d === 1.25 && up.log.length === 1, [again.log, up.log]);
  let S = weak.S, d = 1, n = 0; for (let i = 0; i < 12; i++) { const r = run(x => (x > 1 ? 40 : 16.7), 20, { S, d }); d = r.d; n += r.log.length; } ok('sem sobe-e-desce: cada nível tem uma segunda chance só', d === 1 && n <= 6, n);
  ok('o jogo passa o quadro real, não só o tempo do código', /this\._adaptDpr\(dt \* 1000, work\)/.test(src) && /doc\.hidden\) return;/.test(src.slice(src.indexOf('_adaptDpr(gap'))));
});

section('Vigília 4: Cova e Aurora, Seraphiel, o Cálice (docs/VIGILIA4.md)', () => {
  const W = G.WRATH, V = G.VIGIL, mk = (o = {}) => { const st = G.newHero({ name: 'V', origin: o.origin || 'humano', styleId: o.style || 'danca', alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: 5 }); st.hero.level = o.level || 40; st.hero.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 0, def: 3, pre: 3, sor: 1 }, st.hero.level, 'humano'); if (o.lin !== null) st.hero.lineage = o.lin || 'luz'; return st; };
  // a arma: toda arma comum tem versão, nenhuma de osso ou já consagrada vira outra
  const base = Object.keys(D.items).filter(id => D.items[id].slot === 'weapon' && id !== 'bare' && !D.items[id].bone && !D.items[id].gift);
  ok('toda arma tem Cova e Aurora, com as duas regras', base.length > 30 && base.every(id => { const i = D.item('ca_' + id); return i && i.bone && i.gift && i.dawn && i.giftOf === id && i.dmg === D.item(id).dmg; }), base.filter(id => !D.item('ca_' + id)));
  ok('não existe Cova e Aurora de osso, de consagrada nem de armadura', !D.item('ca_ob_w_sword_2') && !D.item('ca_pg_w_sword_2') && !D.item('ca_b_light_1') && !D.item('ca_nada'));
  const st = mk(), h = st.hero, pg = V.GIFT + 'w_sword_4'; h.equipment.weapon = pg; h.enchants[pg] = 'fogo'; h.runes = h.runes || {}; h.runes[pg] = { id: 'x', q: 1 };
  const drop = G.boneDrop(st, { boneWeapon: pg });
  ok('Rei vencido com a consagrada: a arma se transforma, sem cópia', drop.dawn && h.equipment.weapon === 'ca_w_sword_4' && !h.bag.some(x => x.startsWith('ob_') || x.startsWith('pg_')) && h.enchants['ca_w_sword_4'] === 'fogo' && h.runes['ca_w_sword_4'].id === 'x' && !h.enchants[pg], [drop, h.bag]);
  ok('com arma comum, continua a cópia de osso', (() => { const s = mk(), d = G.boneDrop(s, { weapon: 'w_axe_3', boneWeapon: 'w_axe_3' }); return d && !d.dawn && String(d.id).startsWith('ob_') && !(s.hero.wrath || {}).pend; })());
  ok('não vende', (() => { const g0 = h.gold; h.bag.push('ca_w_axe_2'); G.sell(h, 'ca_w_axe_2'); const kept = h.bag.includes('ca_w_axe_2'); h.bag = h.bag.filter(x => x !== 'ca_w_axe_2'); return kept && h.gold === g0; })());
  ok('Seraphiel desce na primeira vez', G.wrathWhy(st).ok && G.wrathWhy(st).first && !G.wrathWhy(mk()).ok);
  // a luta
  h.hpf = 0.2; h.fatigue = 3; const foe = G.wrathFight(st); ok('entra inteiro na luta', h.hpf === 1 && !h.fatigue && foe.wrath);
  ok('as falas são as do jogador', foe.line === 'VOCÊ SUJOU O SAGRADO COM ESSA CÓPIA INSTÁVEL! NÃO EXISTE MAIS PIEDADE PARA VOCÊ!', foe.line);
  ok('três fases, no nível do herói, sem piedade', foe.phases.length === 2 && foe.level === 40 && foe.noMercy);
  const mkB = (hero, def, seed = 3) => { const B = C.create({ hero: G.fighterFromHero(hero), foe: G.fighterFromFoe(def), seed, foeDef: def }); B.out = []; C.begin(B); C.advance(B); return B; };
  const B = mkB(h, foe), e = B.e; e.pos = B.p.pos + 1; B.turnOf = 'p';
  ok('contra ela não há Poupar; num rival comum, com a mesma arma, há', !G.spareLegal(B, B.p).ok && (() => { const q = G.quickDuels(st)[0], b2 = mkB(h, q); b2.e.pos = b2.p.pos + 1; return G.spareLegal(b2, b2.p).ok; })());
  // no ar: de perto não alcança; arco, lança e feitiço sim
  const swing = (wid, gap) => { const s = mk(); s.hero.equipment.weapon = wid; const b = mkB(s.hero, G.wrathFoe(s), 8); b.p.pos = 2; b.e.pos = 2 + gap; const near = C.strikeLegal(b, b.p).ok; b.addStatus(b.e, 'voo', 99, { src: b.e }); return [near, C.strikeLegal(b, b.p).ok]; };
  const sw = swing('w_sword_4', 1), bw = swing('w_bow_4', 5), sp = swing('w_spear_4', 2); ok('ela no ar: espada não alcança', sw[0] && !sw[1], sw); ok('ela no ar: arco e lança alcançam', bw[0] && bw[1] && sp[0] && sp[1], [bw, sp]);
  // tonta no ar, cai e fica Exposta
  B.addStatus(e, 'voo', 99, { src: e }); B.addStatus(e, 'stun', 1, { src: B.p }); ok('atordoar no ar derruba', !e.status.voo && !!e.status.exposed, Object.keys(e.status));
  for (const L of [10, 25, 35, 40, 52, 59, 60, 75]) { const F = G.wrathForce(L); ok('força no nível ' + L, F[0] >= 2.5 && F[0] <= 5.5 && F[1] >= 1.7 && F[1] <= 3); }
  // vitória, derrota e revanche
  const lose = G.wrathAfter(st, 'lose'); ok('perder: ela espera, e não desce mais sozinha', !lose.won && G.wrathWhy(st).ok && !G.wrathWhy(st).first);
  const win = G.wrathAfter(st, 'win'); ok('vencer dá um Cálice, uma vez', win.chalice && G.toolN(h, 'calice') === 1 && !G.wrathWhy(st).ok); G.wrathAfter(st, 'win'); ok('nunca dois', G.toolN(h, 'calice') === 1);
  // beber
  ok('o Cálice não entra na lista das sete ferramentas', !G.TOOL_ORDER.includes('calice')); const cap5 = mkB(h, G.quickDuels(st)[0]).p.flameMax;
  const r = G.drinkChalice(st); ok('beber desperta, veste as asas e gasta o Cálice', r.ok && !r.granted && G.dawned(h) && h.look.wings === 'cova_aurora' && G.toolN(h, 'calice') === 0 && G.orderOf(h).wings.includes('cova_aurora'), r);
  const cap8 = mkB(h, G.quickDuels(st)[0]).p.flameMax; ok('Chama: 5 antes, 8 depois', cap5 === 5 && cap8 === 8, [cap5, cap8]);
  ok('as asas do Cálice não estão à venda', !D.orderWingOrder.includes('cova_aurora') && !G.orderShop(h).some(x => x.id === 'cova_aurora'));
  const n = mk({ lin: null }); G.toolAdd(n.hero, 'calice'); const rn = G.drinkChalice(n); ok('sem linhagem, beber jura à Vigília', rn.ok && rn.granted && n.hero.lineage === 'luz' && G.dawned(n.hero), rn);
  const s2 = mk({ lin: 'sangue' }); G.toolAdd(s2.hero, 'calice'); ok('com outra linhagem, não bebe e não perde o Cálice', !G.drinkChalice(s2).ok && G.toolN(s2.hero, 'calice') === 1 && s2.hero.lineage === 'sangue');
  // save
  const back = G.sanitize(JSON.parse(JSON.stringify(st))); ok('o despertar, a arma e as asas passam pelo save', G.dawned(back.hero) && back.hero.equipment.weapon === 'ca_w_sword_4' && back.hero.look.wings === 'cova_aurora' && back.hero.wrath.won, [back.hero.dawned, back.hero.equipment.weapon, back.hero.look.wings, back.hero.wrath]);
  const bad = JSON.parse(JSON.stringify(st)); bad.hero.wrath = { pend: 'x', tries: -4, won: 'sim' }; bad.hero.dawned = { a: 1 }; ok('save mexido não quebra', !!G.sanitize(bad).hero);
});

section('O Céu e a imoralidade celestial (docs/VIGILIA4.md)', () => {
  const K = G.HEAVEN, mk = (day = 3) => { const st = G.newHero({ name: 'C', origin: 'humano', styleId: 'danca', alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: 9 }); st.hero.level = 40; st.hero.lineage = 'luz'; st.hero.dawned = 1; st.world.day = day; return st; };
  const st = mk(); ok('só sobe quem despertou', G.heavenWhy(st).ok && !G.heavenWhy(G.newHero({ name: 'X', origin: 'humano', styleId: 'danca', alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: 1 })).ok);
  const cast = G.heavenCast(st); ok('cinco anjos, a Sentinela primeiro, o portão com espada', cast.length === 5 && cast[0].kind === 'lanca' && cast[4].kind === 'espada' && cast.every((a, i) => !i || a.x > cast[i - 1].x));
  ok('a mesma gente ao recarregar', JSON.stringify(G.heavenFoe(st, 2)) === JSON.stringify(G.heavenFoe(JSON.parse(JSON.stringify(st)), 2)));
  const foes = [0, 1, 2, 3, 4].map(i => G.heavenFoe(st, i)); ok('todo anjo tem técnica, regra e arma que existem', foes.every(f => f.skills.every(s => D.skills[s]) && f.rules.every(r => G.ITEM_RULES[r]) && D.item(f.weapon) && D.item(f.body)));
  ok('no Céu a chance de poupar dobra', foes.every(f => f.mercy === 2));
  let twin = 0; const sd = mk(); for (let d = 1; d <= 400; d++) { sd.world.day = d; if (new Set([0, 1, 2, 3, 4].map(i => G.heavenFoe(sd, i).name)).size < 5) twin++; }
  ok('os cinco anjos do dia têm nomes diferentes (a conta de poupados é por nome)', twin === 0, twin + ' dias com repetido');
  { const s5 = mk(); s5.hero.immoral = { n: 2, spared: [], day: 0 }; for (let i = 0; i < 5; i++) G.immoralSpare(s5.hero, G.heavenFoe(s5, i)); ok('poupar os cinco do dia tira uma marca', G.immoral(s5.hero).n === 1); }
  // imoralidade
  const h = st.hero; let m = G.immoralAdd(h); ok('um anjo morto, um nível', m.now === 1 && m.up && G.immoralChance(h) === 0.2);
  for (let i = 0; i < 6; i++) G.immoralAdd(h); ok('para no 4º nível, 80%', G.immoral(h).n === 4 && Math.abs(G.immoralChance(h) - 0.8) < 1e-9);
  for (const nm of ['a', 'b', 'c', 'd']) G.immoralSpare(h, { name: nm }); ok('quatro diferentes ainda não limpam', G.immoral(h).n === 4 && G.immoral(h).spared.length === 4); ok('o mesmo de novo não conta', G.immoralSpare(h, { name: 'b' }).repeat && G.immoral(h).spared.length === 4);
  const dn = G.immoralSpare(h, { name: 'e' }); ok('o quinto tira um nível e a conta recomeça', dn.down && G.immoral(h).n === 3 && !G.immoral(h).spared.length);
  ok('sem imoralidade, poupar não junta conta', G.immoralSpare(mk().hero, { name: 'z' }) === null);
  // a sorte do dia, em 1500 dias por nível
  for (let lv = 1; lv <= 4; lv++) { let hit = 0, atk = 0; const s = mk(); s.hero.immoral = { n: lv, spared: [], day: 0 }; for (let d = 1; d <= 1500; d++) { s.world.day = d; const t = G.immoralToday(s); if (t) { hit++; if (t.kind === 'attack') atk++; } } ok(`nível ${lv}: ${lv * 20}% dos dias`, Math.abs(hit / 1500 - lv * 0.2) < 0.035 && atk > hit * 0.4 && atk < hit * 0.6, [hit / 1500, atk / hit]); }
  const s3 = mk(); s3.hero.immoral = { n: 4, spared: [], day: 0 }; let dA = 0, dR = 0; for (let d = 1; d < 60 && !(dA && dR); d++) { s3.world.day = d; const t = G.immoralToday(s3); if (t && t.kind === 'attack') dA = dA || d; if (t && t.kind === 'refuse') dR = dR || d; }
  s3.world.day = dA; const z = G.immoralFoe(s3); ok('quem ataca é gente comum, com arma que existe', z && z.immoral && D.item(z.weapon) && z.level < s3.hero.level); G.immoralDone(s3); ok('uma vez por dia', G.immoralToday(s3) === null && G.immoralFoe(s3) === null);
  s3.world.day = dR; const t2 = G.immoralToday(s3); ok('só um mercador recusa', ['smith', 'armorer', 'arcane', 'tavern'].filter(k => G.immoralRefuses(s3, k)).join() === t2.shop && G.immoralLine(s3).length > 10);
  // a oração
  const p = mk(); ok('portão fechado com anjo na passagem', !G.prayWhy(p).ok && G.pray(p) === null); G.heavenDay(p).res = { 0: 'k', 1: 's', 2: 's', 3: 'k', 4: 's' }; p.hero.hpf = 0.3; const t0 = p.hero.mats.lagrima || 0, pr = G.pray(p);
  ok('passagem livre: cura e paga Lágrimas, uma vez', pr && p.hero.hpf === 1 && p.hero.mats.lagrima === t0 + 3 && G.pray(p) === null && G.heavenClear(p)); p.world.day++; ok('amanhã há outros', !G.heavenClear(p) && !G.prayWhy(p).ok);
  // o joelho dentro da luta, com cada anjo: ajoelha uma vez, não luta de joelhos, e o Arqueiro cai do ar
  for (const i of [0, 1, 2]) { const hh = mk().hero; hh.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 0, def: 3, pre: 3, sor: 1 }, 40, 'humano'); const def = G.heavenFoe(st, i), b = C.create({ hero: G.fighterFromHero(hh), foe: G.fighterFromFoe(def), seed: 11 + i, foeDef: def }); b.out = []; C.begin(b); C.advance(b);
    b.addStatus(b.e, 'voo', 9, { src: b.e }); b.e.hp = Math.round(b.e.d.hpMax * 0.2); const hp0 = b.p.hp; b.turnOf = 'e'; b.turnStarted = false; b.waiting = false; b.over = null; C.advance(b); ok(`anjo ${i}: ajoelha com um quarto da vida, cai do ar e não luta`, b.e.flags.knelt && b.e.status.rendido && !b.e.status.voo && b.p.hp >= hp0, [Object.keys(b.e.status), b.p.hp, hp0]); }
  // save
  const sv = mk(); sv.hero.immoral = { n: 2, spared: ['a', 'a', 7, 'b'], day: 2 }; sv.world.heaven = { day: 3, res: { 0: 'k', 1: 'z', 9: 's' }, pray: 1 }; const bk = G.sanitize(JSON.parse(JSON.stringify(sv))); ok('save: limpa o que não existe', bk.hero.immoral.n === 2 && bk.hero.immoral.spared.join() === 'a,b' && Object.keys(bk.world.heaven.res).join() === '0' && bk.world.heaven.pray === 1, [bk.hero.immoral, bk.world.heaven]);
  const bd = mk(); bd.hero.immoral = 'muito'; bd.world.heaven = [1]; ok('save: lixo vira nada', !G.sanitize(bd).hero.immoral && !!G.sanitize(bd).hero);
});

section('A cidade do Céu: portão, sino, Coliseu e Marlene (docs/CEU.md)', () => {
  const K = G.HEAVEN, Q = G.COLIS, mk = (o = {}) => { const st = G.newHero({ name: 'C', origin: 'humano', styleId: 'danca', alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: 9 }), h = st.hero; h.level = o.lv || 40; h.lineage = 'luz'; h.dawned = 1; st.world.day = 3;
    h.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 0, def: 3, pre: 3, sor: 1 }, h.level, 'humano'); h.equipment.weapon = 'pg_w_sword_4'; h.gold = 20000; if (o.in) h.grace = { s: 'in', who: G.graceCast(st) }; if (o.n) h.colis = { n: o.n }; return st; };
  // o portão: poupar os cinco abre; matar um fecha, e só o sino reabre, com a imoralidade em zero
  const day = (st, res) => { let last = null; res.forEach((r, i) => { const who = G.graceCast(st); G.heavenDay(st).res[i] = r; last = G.graceFight(st, r === 's', who) || last; }); return last; };
  const a = mk(); ok('poupar quatro ainda não abre', day(a, ['s', 's', 's', 's']) === null && !G.graced(a.hero)); G.heavenDay(a).res[4] = 's'; ok('poupar os cinco: um deles, para sempre', G.graceFight(a, true, G.graceCast(a)) === 'in' && G.graced(a.hero) && a.hero.grace.who.length === 5 && G.graceFight(a, false) === null && G.graced(a.hero));
  ok('sem morte nenhuma não há perdão a pedir', !G.bellWhy(mk()).ok);
  const b = mk(); ok('matar um: falta', day(b, ['s', 'k']) === 'fault' && !G.graced(b.hero)); ok('e poupar o resto do dia não resolve', day(b, ['s', 'k', 's', 's', 's']) === null && G.graceOf(b.hero) === 'fault');
  b.hero.immoral = { n: 2, spared: [], day: 0 }; ok('o sino não soa com imoralidade', !G.bellWhy(b).ok && G.bellWhy(b).left === 2 && G.bellRing(b) === null); b.hero.immoral = null; const wp = b.hero.equipment.weapon; b.hero.equipment.weapon = 'w_sword_4'; ok('nem sem a arma que poupa', !G.bellWhy(b).ok); b.hero.equipment.weapon = wp;
  const old = G.graceCast(b).map(x => x.n), rg = G.bellRing(b), now = G.graceCast(b).map(x => x.n); ok('com zero, o sino chama outros cinco, na hora', rg && G.graceOf(b.hero) === 'trial' && !Object.keys(G.heavenDay(b).res).length && now.every(n => !old.includes(n)), [old, now]);
  ok('não toca duas vezes', G.bellRing(b) === null); ok('matar na prova: tudo de novo', day(b, ['k']) === 'fault'); G.bellRing(b); ok('poupar os cinco da prova aceita', day(b, ['s', 's', 's', 's', 's']) === 'in' && G.graced(b.hero));
  { let bad = 0; const s = mk(); for (let d = 1; d <= 300; d++) { s.world.day = d; s.world.heaven = null; const o = G.graceCast(s).map(x => x.n); G.heavenDay(s).t = 1; if (G.graceCast(s).some(x => o.includes(x.n))) bad++; } ok('em 300 dias, quem volta para testar nunca é quem caiu', bad === 0, bad); }
  // matar é sempre uma escolha: só o golpe dado na vez do herói, num anjo já de joelhos, mata
  const mkB = (st, def, seed = 5) => { const B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed, foeDef: def }); B.out = []; C.begin(B); C.advance(B); return B; };
  for (const i of [0, 1, 2]) { const st = mk(), B = mkB(st, G.heavenFoe(st, i)); B.e.hp = Math.round(B.e.d.hpMax * 0.3); B.turnOf = 'p'; B.dealDamage(B.p, B.e, 99999, { src: 'teste' }); const one = B.e.hp; B.round += 1; B.turnOf = 'e'; B.dealDamage(B.p, B.e, 99999, { src: 'teste' }); const two = B.e.hp; B.turnOf = 'p'; B.dealDamage(B.p, B.e, 99999, { src: 'teste' });
    ok(`anjo ${i}: o golpe mortal ajoelha, a resposta não mata, o golpe seguinte do herói mata`, one === 1 && two === 1 && B.e.hp <= 0, [one, two, B.e.hp]); }
  // o Coliseu: só os nomes que o jogador pediu, na ordem
  ok('só os quatro pedidos, na ordem', JSON.stringify(Q.ORDER.map(id => Q.CAST[id].name)) === JSON.stringify(['MARLENIO II', 'MARLENIO IV', 'MARLENIO V', 'GOAT MARLENIO']) && Object.keys(Q.CAST).join() === 'm2,m4,m5,goat,ltz' && Q.CAST.ltz.name === 'MARLENIOLTZ I', Object.values(Q.CAST).map(x => x.name));
  const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), green = x => { const [r, g2, b2] = rgb(x); return g2 > r && g2 > b2; }, blond = x => { const [r, g2, b2] = rgb(x); return r > 215 && g2 > 180 && b2 < 190 && r >= g2; };
  ok('todos verdes, loiros, de focinho, nenhum anão, raças variadas; só o GOAT é vampiro', Q.ORDER.every(id => { const c = Q.CAST[id], l = c.look; return green(l.skin) && blond(l.hair) && l.snout && c.origin !== 'anao' && !!l.vamp === (id === 'goat'); }) && new Set(Q.ORDER.map(id => Q.CAST[id].origin)).size >= 3);
  ok('Marlene Abener: de focinho e pele verde, loira, como os Marlenios (exceção da regra do focinho, pedido do jogador)', green(Q.MARLENE.look.skin) && blond(Q.MARLENE.look.hair) && Q.MARLENE.look.snout === true && Q.MARLENE.look.sex === 'f', Q.MARLENE.look);
  ok('regra, prêmio, técnica e desenho existem', Q.ORDER.every(id => { const c = Q.CAST[id], it = D.item(c.prize); return G.ITEM_RULES[c.rule] && it && G.ITEM_RULES[it.rule] && c.skills.every(s => D.skills[s]) && Q.FORCE[id]; }));
  ok('fechado para quem não foi aceito', !G.colisWhy(mk(), 0).ok && G.colisFight(mk(), 0) === null);
  const s0 = mk({ in: 1 }); ok('um de cada vez', G.colisWhy(s0, 0).ok && [1, 2, 3].every(i => !G.colisWhy(s0, i).ok)); s0.hero.hpf = 0.3; const f0 = G.colisFight(s0, 0); ok('a primeira luta começa com a vida cheia, sem piedade nem castigo', s0.hero.hpf === 1 && f0.noMercy && f0.noPenalty && f0.place === 'colis' && f0.level === 40);
  { const B = mkB(s0, f0); B.over = true; B.result = 'win'; const r1 = G.applyFightResult(s0, B, f0, 'win'); ok('vencer: o prêmio e o seguinte', r1.colis.first && r1.colis.prize === 'ml_selo' && r1.colis.next === 'MARLENIO IV' && s0.hero.bag.filter(x => x === 'ml_selo').length === 1 && G.colisWhy(s0, 1).ok);
    s0.hero.hpf = 0.5; const f1 = G.colisFight(s0, 0), r2 = G.applyFightResult(s0, mkB(s0, f1), f1, 'win'); ok('revanche: não cura, não repete o prêmio, paga menos', f1.colis.beaten && !r2.colis.first && !r2.colis.prize && s0.hero.bag.filter(x => x === 'ml_selo').length === 1 && f1.quickGold < f0.quickGold);
    const g0 = s0.hero.gold, f2 = G.colisFight(s0, 1), r3 = G.applyFightResult(s0, mkB(s0, f2), f2, 'lose'); ok('perder não custa ouro nem abre o próximo', s0.hero.gold >= g0 && !r3.colis.first && G.colisWon(s0.hero) === 1); }
  { const s = mk({ in: 1, n: 3 }), f = G.colisFight(s, 3), r = G.applyFightResult(s, mkB(s, f), f, 'win'); ok('o quarto fecha a lista e acorda o líder', r.colis.all && r.colis.next === 'MARLENIOLTZ I' && G.colisWon(s.hero) === 4 && r.colis.prize === 'ml_chifres'); }
  // os truques, dentro da luta
  const st = mk({ in: 1, n: 4 }), foe = i => mkB(st, G.colisFoe(st, i));
  { const B = foe(0), ask = (id, round) => { B.round = round; return G.ITEM_RULES.ml_ii.onTakeHit({ B, f: B.e, a: B.p, o: { skill: { id } }, dmg: 100 }); }; const r = [ask('strike', 1), ask('bash', 2), ask('strike', 3), ask('kick', 4), ask('bash', 5), ask('strike', 6)]; ok('MARLENIO II: repetir um dos dois últimos faz 30%; com três golpes, não', r.join() === [100, 100, 30, 100, 100, 100].join(), r); }
  { const B = foe(2), e = B.e, mul = e.dmgMul; B.turnOf = 'p'; B.dealDamage(B.p, e, 99999, { src: 'teste' }); const after = e.hp / e.d.hpMax; G.ITEM_RULES.ml_v.onHurt({ B, f: e, a: B.p, dmg: 1 }); ok('MARLENIO V: um golpe só quebra um pedaço, e ele bate mais forte', Math.abs(after - 0.8) < 0.01 && e.flags.parts === 4 && e.dmgMul > mul, [after, e.flags.parts]); }
  ok('MARLENIO IV: a Quarta Flecha não erra, atravessa a guarda e avisa', D.skills.ml_quarta.sure && D.skills.ml_quarta.ignoresGuard && D.skills.ml_quarta.heavy && D.skills.ml_quarta.range[0] === 2);
  { const B = foe(3), e = B.e; e.hp = Math.round(e.d.hpMax * 0.5); const h0 = e.hp; G.ITEM_RULES.ml_goat.onHit({ B, f: e, t: B.p, dmg: 100, guarded: true }); const dry = e.hp; B.addStatus(B.p, 'bleed', 3, { power: 0.05, src: e }); G.ITEM_RULES.ml_goat.onHit({ B, f: e, t: B.p, dmg: 100, guarded: true }); ok('GOAT: só bebe de quem sangra', dry === h0 && e.hp > dry, [h0, dry, e.hp]); }
  // toda luta termina, em todo nível, e a vitória não é certa nem impossível no conjunto
  { let end = 0, n = 0, win = 0; for (const lv of [34, 50, 67]) for (let i = 0; i < 4; i++) for (let s = 1; s <= 3; s++) { const q = mk({ in: 1, n: 4, lv }), B = mkB(q, G.colisFoe(q, i), s * 31); let t = 0; while (!B.over && t++ < 500) C.step(B, G.AI.choose(B, B.p)); n++; if (B.over) end++; if (B.result === 'win') win++; } ok('as lutas terminam', end === n, [end, n, win]); }
  // Marlene Abener
  const m = mk({ in: 1 }); m.hero.mats.lagrima = 8; m.hero.gold = 5300; const shop = G.skyShop(m); ok('Marlene: quatro peças, cada uma com regra', shop.length === 4 && shop.every(x => G.ITEM_RULES[D.item(x.id).rule] && D.item(x.id).excl)); const by = G.skyBuy(m, 'ml_sandalias');
  ok('comprar cobra ouro e Lágrimas, uma vez', by.ok && m.hero.gold === 100 && m.hero.mats.lagrima === 2 && m.hero.bag.includes('ml_sandalias') && !G.skyBuy(m, 'ml_sandalias').ok); ok('sem dinheiro, não', !G.skyBuy(m, 'ml_anel').ok && m.hero.gold === 100);
  ok('nada do Céu aparece nas lojas de baixo nem cai de rival comum', Object.keys(D.items).filter(id => id.startsWith('ml_')).length === 9 && Object.keys(D.items).filter(id => id.startsWith('ml_')).every(id => D.items[id].excl && !D.items[id].sell));
  // save
  const sv = mk({ in: 1, n: 3 }); sv.hero.bag.push('ml_selo'); sv.world.heaven = { day: 3, res: { 0: 's' }, t: 2 }; const bk = G.sanitize(JSON.parse(JSON.stringify(sv))); ok('save: aceito, quem aceitou, Coliseu e a volta do sino', G.graced(bk.hero) && bk.hero.grace.who.length === 5 && G.colisWon(bk.hero) === 3 && bk.world.heaven.t === 2 && bk.hero.bag.includes('ml_selo'));
  const bd = mk(); bd.hero.grace = { s: 'rei', who: 7 }; bd.hero.colis = { n: 99 }; const bz = G.sanitize(JSON.parse(JSON.stringify(bd))); ok('save mexido: lixo vira nada, número volta ao limite', !G.graceOf(bz.hero) && G.colisWon(bz.hero) === 5);
});

section('MARLENIOLTZ I: as armas dos quatro, movidas pela mente (src/game/ltz.js)', () => {
  const Q = G.COLIS, L = G.LTZ, W = L.ORDER, mk = (n = 4, lv = 50) => { const st = G.newHero({ name: 'C', origin: 'humano', styleId: 'danca', alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: 9 }), h = st.hero; h.level = lv; h.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 0, def: 3, pre: 3, sor: 1 }, lv, 'humano');
    h.equipment.weapon = 'w_sword_4'; h.grace = { s: 'in', who: [] }; h.colis = { n }; return st; };
  const mkB = (st, seed = 5) => { const def = G.colisFoe(st, 4), B = C.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed, foeDef: def }); B.out = []; C.begin(B); B.out = []; return B; };
  const rule = G.ITEM_RULES.ml_ltz, start = B => { B.out = []; rule.onTurn({ B, f: B.e, t: B.p }); return B.out; }, end = B => { B.out = []; rule.onEnd({ B, f: B.e, t: B.p }); return B.out; };
  const arm = (B, ids, cell = B.p.pos) => { B.blades.aims = ids.map(id => ({ id, cell })); for (const id of ids) { B.blades.list[id].state = 'aim'; B.blades.seen[id] = 1; } };
  ok('só desce para quem venceu os quatro', !G.colisWhy(mk(3), 4).ok && G.colisWhy(mk(4), 4).ok && G.colisFight(mk(3), 4) === null);
  { const c = Q.CAST.ltz, [x, y, z] = [1, 3, 5].map(i => parseInt(c.look.skin.slice(i, i + 2), 16)); ok('verde, loiro, de focinho, e não é anão', y > x && y > z && c.look.snout && c.origin !== 'anao' && c.look.hair === '#ffe27a'); }
  ok('ele não segura arma nenhuma', !G.colisFoe(mk(), 4).weapon && !G.colisFoe(mk(), 4).offhand); ok('é Boss na inteligência', G.mindOf(G.colisFoe(mk(), 4)) === 'boss');
  ok('as quatro armas são as dos quatro, uma de cada', W.length === 4 && W.map(id => D.blades[id].own).join() === Q.ORDER.join() && W.every((id, i) => Q.CAST[Q.ORDER[i]].weapon === D.blades[id].cls), W.map(id => D.blades[id].own + ':' + D.blades[id].cls));
  // cada arma, uma resposta: a certa livra, as outras não
  const ask = (id, set) => { const B = mkB(mk()); B.p.pos = 3; B.e.pos = 7; if (set) set(B); arm(B, [id]); return G.bladesAnswer(B); };
  ok('Espada: guardar', ask('espada').join() === 'guard'); ok('Arco: sair da casa', ask('arco').join() === 'advance,retreat', ask('arco')); ok('Martelo: duas casas para qualquer lado', ask('martelo').join() === 'advance,retreat');
  ok('Martelo: colado nele, só para trás', ask('martelo', B => { B.p.pos = 5; B.e.pos = 6; }).join() === 'retreat'); ok('Machado: só chegar perto', ask('machado').join() === 'advance');
  const land = (id, act, seed = 5) => { const B = mkB(mk(), seed); B.p.pos = 3; B.e.pos = 7; arm(B, [id]); if (act === 'guard') B.p.guard = true; if (act === 'advance') B.p.pos = 5; if (act === 'retreat') B.p.pos = 1; const hp = B.p.hp, m = B.blades.mind; start(B); return { d: hp - B.p.hp, B, m: m - B.blades.mind }; };
  for (const [id, act] of [['arco', 'advance'], ['arco', 'retreat'], ['martelo', 'retreat'], ['machado', 'advance']]) { const x = land(id, act); ok(`${D.blades[id].name}: ${act} não leva nada e gasta a Concentração`, x.d === 0 && x.m > 0, [x.d, x.m]); }
  { let g2 = 0, open = 0; for (let i = 1; i < 30; i++) { g2 += land('espada', 'guard', i).d; open += land('espada', 'stay', i).d; } ok('Espada: guardada só raspa (menos de um terço)', open > 0 && g2 < open * 0.34, [g2, open]); }
  { let through = 0; for (let i = 1; i < 20; i++) through += land('arco', 'guard', i).d > 0 ? 1 : 0; ok('Arco: a guarda não segura a flecha', through === 19, through); }
  { const x = land('martelo', 'stay'); ok('Martelo: acerta e atordoa', x.d > 0 && !!x.B.p.status.stun); const y = land('machado', 'stay'); ok('Machado: dois cortes, sangra, e ele bebe', y.d > 0 && !!y.B.p.status.bleed); }
  // nunca é impossível: em lutas de verdade, todo aviso tem saída, e o turno depois da queda é livre
  { let bad = 0, n = 0, pairs = 0, both = 0, order = null, free = 0, strikes = 0; const kinds = new Set();
    for (let s = 1; s <= 24; s++) { const st = mk(4, 40 + s), B = mkB(st, s * 17), first = []; B.p.hp = B.p.d.hpMax = 60000; let t = 0, seen = null; B.waiting = false; B.turnStarted = false; C.advance(B);
      while (!B.over && t++ < 90) { const T = B.blades, now = T.aims; if (now.length && now !== seen) { seen = now; n++; const an = G.bladesAnswer(B); if (!an.length || an.includes('stay')) bad++; if (T.aims.length > 1) { pairs++; kinds.add(T.aims.map(a => a.id).join('+')); } for (const a of T.aims) if (!first.includes(a.id)) first.push(a.id); }
        const an = G.bladesAnswer(B).filter(x => C.options(B, B.p).some(o => o.type === x && o.ok)), had = T.aims.length > 0, before = T.stage; const out = C.step(B, an.length ? { type: an[t % an.length], id: an[t % an.length] } : { type: 'guard', id: 'guard' }) || [];
        if (had && before === 1 && B.blades.stage === 1 && B.blades.broken <= 0 && B.blades.aims !== now) { strikes++; if (!B.blades.aims.length) free++; }
        if (T.stage === 1 && t === 40) B.e.hp = Math.round(B.e.d.hpMax * 0.55); }
      if (first.slice(0, 4).sort().join() === W.slice().sort().join()) both++; }
    ok('todo aviso tem uma saída, e ficar parado nunca é ela', n > 300 && bad === 0, [n, bad]); ok('na segunda metade vêm duas de uma vez', pairs > 60 && kinds.size >= 3, [pairs, [...kinds]]); ok('as quatro primeiras apresentam uma arma cada', both === 24, both); ok('depois da queda, um turno sem arma apontada', strikes > 40 && free === strikes, [free, strikes]); }
  // a Concentração: no zero cai tudo; pisar devolve ao dono; atordoar derruba na hora
  { const B = mkB(mk()); B.p.pos = 2; B.e.pos = 6; B.blades.mind = 5; rule.onHurt({ B, f: B.e, a: B.p, dmg: 10 }); const T = B.blades, down = W.filter(id => T.list[id].state === 'down'); ok('no zero as quatro caem em casas livres, e ele fica Exposto', down.length === 4 && new Set(down.map(id => T.list[id].cell)).size === 4 && down.every(id => ![B.p.pos, B.e.pos].includes(T.list[id].cell)) && !!B.e.status.exposed);
    ok('sem as armas, ele leva mais dano', rule.onTakeHit({ B, f: B.e, a: B.p, o: {}, dmg: 100 }) === Math.round(100 * (1 + L.BARE))); ok('caído, não aponta nada', end(B).length === 0 && !T.aims.length);
    const c0 = T.list.martelo.cell; B.out = []; C.moveBy(B, B.p, c0 > B.p.pos ? 1 : -1, 'advance'); let g2 = 0; while (T.list.martelo.state === 'down' && g2++ < 9 && B.p.pos !== c0) { const before = B.p.pos; if (c0 > before) C.moveBy(B, B.p, 1, 'advance'); else C.moveBy(B, B.p, -1, 'retreat'); if (B.p.pos === before) { B.p.pos = c0; G.bladesStep(B, B.p, c0); } }
    ok('pisar na arma a devolve ao dono', T.list.martelo.state === 'out' && B.out.some(e => e.t === 'blade' && e.what === 'take' && e.id === 'martelo' && e.own === 'm5')); start(B); B.round++; start(B); ok('ele se levanta com as outras três', T.broken === 0 && T.mind === L.MIND && W.filter(id => T.list[id].state === 'float').length + W.filter(id => T.list[id].state === 'out').length === 4 && T.list.martelo.state === 'out');
    B.round = T.list.martelo.back; start(B); ok('e a devolvida volta depois de um tempo', T.list.martelo.state === 'float'); }
  { const B = mkB(mk()); arm(B, ['martelo']); B.addStatus(B.e, 'stun', 1, { src: B.p }); const hp = B.p.hp; start(B); ok('atordoar derruba as armas antes do golpe', B.p.hp === hp && W.every(id => B.blades.list[id].state === 'down')); }
  { const B = mkB(mk()), hit = () => rule.onTakeHit({ B, f: B.e, a: B.p, o: {}, dmg: 100 }); const r1 = hit(), r2 = hit(); B.round += L.SHIELD_CD; ok('o Escudo do II apara um golpe e leva três rodadas para voltar', r1 === 50 && r2 === 100 && hit() === 50); }
  // o empurrão joga mesmo para longe (a dica prometia e nada movia o herói), e a segunda metade é avisada uma vez só
  { let far = 0, n = 0; for (let i = 1; i < 12; i++) { const B = mkB(mk(), i); B.p.pos = 4; B.e.pos = 6; B.hit(B.e, B.p, D.skills.lt_empurra, { heavy: false }); n++; if (B.p.pos === 4 - L.PUSH) far++; } ok('o Empurrão da Mente joga três casas para trás', far === n, [far, n]); }
  { const B = mkB(mk()); B.e.hp = Math.round(B.e.d.hpMax * 0.5); const a = start(B).filter(e => e.what === 'stage').length, b = start(B).filter(e => e.what === 'stage').length; ok('a segunda metade avisa uma vez', a === 1 && b === 0, [a, b]); }
  // a volta da morte: uma vez
  { const B = mkB(mk()), e = B.e; B.turnOf = 'p'; B.dealDamage(B.p, e, 9e6, { src: 'teste' }); e.hp = Math.min(e.hp, 5); B.blades.shield = 99; for (let i = 0; i < 6 && !B.blades.again; i++) { e.hp = 5; B.dealDamage(B.p, e, 9e6, { src: 'teste' }); } const up = e.hp / e.d.hpMax; e.hp = 5; for (let i = 0; i < 6 && e.hp > 0; i++) B.dealDamage(B.p, e, 9e6, { src: 'teste' }); ok('ele cai, volta da morte uma vez, e só uma', B.blades.again && up > 0.25 && up < 0.4 && e.hp <= 0, [up, e.hp]); }
  { const B = mkB(mk()); let same = 0; for (let i = 0; i < 40; i++) { const m = B.blades.mind, o = B.out.length; G.AI.choose(B, B.e); if (B.blades.mind === m && B.out.length === o) same++; } ok('escolher não mexe na luta (o jogador com Olhos da Vigília vê o plano antes)', same === 40, same); }
  // o prêmio
  { const st = mk(), B0 = mkB(st), f = G.colisFight(st, 4), rw = (B0.over = true, B0.result = 'win', G.applyFightResult(st, B0, f, 'win')); ok('vencer: o quinto nome e a Mente do Primeiro', rw.colis.first && rw.colis.lead && rw.colis.prize === 'ml_mente' && !rw.colis.next && G.colisWon(st.hero) === 5 && st.hero.bag.includes('ml_mente'));
    st.hero.equipment.charm = 'ml_mente'; st.hero.equipment.alt = 'w_bow_4'; const B = mkB(st); let n = 0; const M = G.ITEM_RULES.mente; for (let i = 0; i < 9; i++) { B.out = []; M.onTurn({ B, f: B.p, t: B.e }); if (B.out.some(e => e.t === 'blade' && e.what === 'ally' && e.weapon === 'w_bow_4')) n++; } ok('a Mente do Primeiro: a sua outra arma ataca sozinha a cada três turnos', n === 3 && B.e.hp < B.e.d.hpMax, n); }
});

section('Assinaturas dos chefes: uma regra só de cada um (src/game/signatures.js)', () => {
  const R = G.ITEM_RULES, STRIKE = { id: 'strike', kind: 'attack', range: 'weapon' };
  const mk = (def, seed = 5, style = 'colosso') => { const s = bots.heroAt(style, 30, 77), B = C.create({ hero: G.fighterFromHero(s.hero), foe: G.fighterFromFoe(def), seed, foeDef: def }); B.out = []; C.begin(B); B.out = []; B.p.hp = B.p.d.hpMax = 5000; return B; };
  const of = (id, seed) => mk(D.rivals[id], seed), ctx = (B, o) => Object.assign({ B, f: B.e, t: B.p }, o);
  const at = (B, p, e) => { B.p.pos = p; B.e.pos = e; return B; };
  const cave = id => mk(G.caveFoe(bots.heroAt('colosso', 30, 77), id, 2));
  // quem tem: todo chefe e campeão, e ninguém mais; nenhuma regra se repete
  const owners = ['brutus', 'selene', 'thalion', 'mithras', 'gunnar', 'magna', 'ragnar', 'mokthar', 'thalassa', 'elare', 'thrain', 'urzog', 'valerius'];
  const all = owners.map(id => G.signatureOf(D.rivals[id])).concat(D.caveOrder.map(id => G.signatureOf(G.caveFoe(bots.heroAt('danca', 20, 3), id, 2))), G.signatureOf(G.heartFoe(bots.heroAt('danca', 20, 3))), G.signatureOf(G.riteFoe(bots.heroAt('danca', 20, 3), 'sangue')));
  ok('os vinte chefes têm cada um a sua', all.length === 20 && all.every(x => R[x]) && new Set(all).size === 20, all);
  ok('o gladiador comum e a sala de guarda não têm', !G.signatureOf(D.rivals.marcus) && !G.signatureOf(G.caveFoe(bots.heroAt('danca', 20, 3), 'costa', 0)));
  ok('todo selo tem nome, ícone e texto', Object.keys(G.SIG_SEAL).every(id => { const s = D.statuses[G.SIG_SEAL[id]]; return s && iconNames.has(s.icon) && s.name && R[id].desc() && G.sigOwner(id); }));
  ok('a regra entra na luta junto com o chefe', of('brutus').e.xrules.includes('bs_chifres') && cave('serra').e.xrules.includes('bs_gancho'));
  ok('os campeões não repetem mais a Fúria na virada', ['brutus', 'gunnar', 'magna', 'ragnar'].every(id => !(D.rivals[id].phases || []).some(p => ((p.apply || {}).self || []).some(x => x.id === 'fury'))));
  // Brutus: empurra; na parede, expõe; na guarda, nada
  { const B = at(of('brutus'), 4, 5), hit = g => { B.round++; R.bs_chifres.onHit(ctx(B, { skill: STRIKE, guarded: g, dmg: 10 })); };
    hit(false); ok('Chifres: empurra uma casa', B.p.pos === 3, B.p.pos); hit(true); ok('Chifres: a guarda segura', B.p.pos === 3); B.p.pos = 0; B.e.pos = 1; hit(false); ok('Chifres: na parede, Exposto', !!B.p.status.exposed); }
  // Selene: o golpe pelas costas avisa um turno antes e a guarda anula o bônus
  { const B = of('selene'); B.e.status.evade = { turns: 1, stacks: 1 }; R.bs_emboscada.onEnd(ctx(B)); ok('Emboscada: avisa', B.e.flags.ambush && !!B.e.status.sg_emboscada);
    ok('Emboscada: sem guarda, +70%', R.bs_emboscada.modDamage(ctx(B)) === 1.7); B.p.guard = true; ok('Emboscada: de guarda, nada a mais', R.bs_emboscada.modDamage(ctx(B)) === 1); }
  // Thalion: quebrar a casca tira a regeneração e expõe
  { const B = of('thalion'); B.phaseIdx = 1; delete B.e.status.barrier; B.addStatus(B.e, 'regen', 4, { src: B.e }); R.bs_casca.onHurt(ctx(B, { a: B.p })); ok('Casca: rachada', B.e.flags.cracked && !B.e.status.regen && !!B.e.status.exposed); }
  // Mithras: o primeiro tiro volta, o segundo passa, e o espelho arma de novo
  { const B = at(of('mithras'), 1, 7), sp = Object.values(D.skills).find(x => x.kind === 'cast' || (x.stat === 'int' && x.kind === 'attack')), take = () => R.bs_espelho.onTakeHit(ctx(B, { a: B.p, o: { skill: sp }, dmg: 100 }));
    const hp = B.p.hp, r1 = take(); ok('Espelho: devolve 70% e não leva nada', r1 === 0 && hp - B.p.hp === 70, [r1, hp - B.p.hp]); ok('Espelho: o segundo passa', take() === undefined);
    for (let i = 0; i < 3; i++) R.bs_espelho.onEnd(ctx(B)); ok('Espelho: arma de novo em 3 turnos', !!B.e.status.sg_espelho);
    ok('Espelho: golpe de perto passa', R.bs_espelho.onTakeHit(ctx(B, { a: B.p, o: { skill: STRIKE }, dmg: 100 })) === undefined || B.p.d.W.cls === 'bow'); }
  // Gunnar: esquenta em turnos; de perto queima
  { const B = at(of('gunnar'), 4, 5), seq = []; for (let i = 0; i < 6; i++) { R.bs_brasa.onEnd(ctx(B)); seq.push(B.e.status.sg_brasa ? 1 : 0); } ok('Brasa: um turno em três', seq.join('') === '010010', seq.join(''));
    R.bs_brasa.onEnd(ctx(B)); R.bs_brasa.onEnd(ctx(B)); R.bs_brasa.onEnd(ctx(B)); B.e.status.sg_brasa = { turns: 999, stacks: 1 }; R.bs_brasa.onHurt(ctx(B, { a: B.p, skill: STRIKE })); ok('Brasa: bater de perto queima', !!B.p.status.burn); }
  // Magna: para para reforjar; golpe forte interrompe
  { const B = of('magna'); B.phaseIdx = 1; R.bs_reforja.onEnd(ctx(B)); R.bs_reforja.onEnd(ctx(B)); ok('Reforja: avisa a cada dois turnos', B.e.charging && B.e.charging.skill === 'sg_reforja');
    R.bs_reforja.onHurt(ctx(B, { a: B.p, dmg: 1 })); ok('Reforja: toque fraco não interrompe', !!B.e.charging); R.bs_reforja.onHurt(ctx(B, { a: B.p, dmg: Math.ceil(B.e.d.hpMax * 0.07) })); ok('Reforja: golpe forte interrompe', !B.e.charging); }
  // Ragnar: com o Combo cheio, o golpe sem guarda desarma
  { const B = mk(D.rivals.ragnar, 5, 'muralha'); B.phaseIdx = 1; B.e.res = 3; R.bs_ferro.onEnd(ctx(B)); ok('Mãos de Ferro: avisa', !!B.e.status.sg_ferro); R.bs_ferro.onHit(ctx(B, { guarded: true })); ok('Mãos de Ferro: a guarda salva a arma', !B.p.disarmed);
    R.bs_ferro.onHit(ctx(B, { guarded: false })); ok('Mãos de Ferro: desarma e zera o Combo', B.p.disarmed && B.e.res === 0); }
  // Mok'thar: guardou, o braço dorme
  { const B = of('mokthar'); R.bs_quebra.onHit(ctx(B, { guarded: true })); const g = C.options(B, B.p).find(o => o.type === 'guard'); ok('Quebra-Escudo: sem guarda no turno seguinte', !!B.p.status.sg_dormente && g && !g.ok, g); }
  // Thalassa: a maré na 4ª conta; na parede, Lento
  { const B = at(of('thalassa'), 5, 7), end = () => R.bs_mare.onEnd(ctx(B)); end(); end(); end(); ok('Maré: ainda não', B.p.pos === 5); end(); ok('Maré: empurra 2', B.p.pos === 3, B.p.pos); B.p.pos = 0; end(); end(); end(); end(); ok('Maré: na parede, Lento', !!B.p.status.slow); }
  // Elarë: espinheiro na casa à frente
  { const B = at(of('elare'), 2, 7); for (let i = 0; i < 3; i++) R.bs_espinheiro.onEnd(ctx(B)); ok('Espinheiro: brota na frente', B.traps.some(t => t.cell === 3 && t.owner === 'e'), B.traps); }
  // Thrain: o Abalo só com a segunda metade e com o herói longe
  { const B = at(of('thrain'), 4, 5); B.phaseIdx = 1; for (let i = 0; i < 6; i++) R.bs_abalo.onEnd(ctx(B)); ok('Abalo: quem está colado não é avisado', !B.e.charging); B.p.pos = 2; R.bs_abalo.onEnd(ctx(B)); ok('Abalo: avisa quem está longe', B.e.charging && B.e.charging.skill === 'sg_abalo'); }
  // Urzog: cura enquanto você sangra
  { const B = of('urzog'); B.e.hp = Math.round(B.e.d.hpMax / 2); const h0 = B.e.hp; R.bs_ossos.onTurn(ctx(B)); ok('Coroa de Ossos: sem sangue, nada', B.e.hp === h0); B.addStatus(B.p, 'bleed', 3, { power: 0.05, src: B.e }); R.bs_ossos.onTurn(ctx(B)); ok('Coroa de Ossos: com sangue, cura', B.e.hp > h0); }
  // Valerius: quem bateu menos fica Exposto
  for (const [took, dealt, who] of [[0.3, 0.1, 'e'], [0.05, 0.3, 'p']]) { const B = of('valerius'); R.bs_polegar.onStart(ctx(B)); B.e.flags.took = took; B.e.flags.dealt = dealt; for (let i = 0; i < 4; i++) R.bs_polegar.onEnd(ctx(B)); ok(`Polegar: a multidão julga (${who === 'e' ? 'você venceu a rodada' : 'ele venceu'})`, !!(who === 'e' ? B.e : B.p).status.exposed); }
  // Gruta: o barril estoura no turno seguinte, pega até uma casa, e a guarda corta pela metade
  { const dmg = (move, guard) => { const B = at(cave('costa'), 4, 7); R.bs_barril.onEnd(ctx(B)); R.bs_barril.onEnd(ctx(B)); const m = B.marks.length; B.p.pos += move; B.p.guard = !!guard; const h = B.p.hp; R.bs_barril.onEnd(ctx(B)); return [m, h - B.p.hp, B.marks.length]; };
    const a = dmg(0), b = dmg(1), c = dmg(-2), d = dmg(0, true);
    ok('Barril: marca e depois explode', a[0] === 1 && a[1] > 0 && a[2] === 0, a); ok('Barril: a casa vizinha também leva', b[1] > 0, b); ok('Barril: duas casas escapam', c[1] === 0, c); ok('Barril: guardar corta', d[1] > 0 && d[1] < a[1], [d[1], a[1]]); }
  // Ruína: o teto só pega quem ficou
  { const fall = move => { const B = at(cave('bosque'), 4, 7); for (let i = 0; i < 4; i++) R.bs_desaba.onEnd(ctx(B)); const m = B.marks.length; B.p.pos += move; const h = B.p.hp; R.bs_desaba.onEnd(ctx(B)); return [m, h - B.p.hp, !!B.p.status.slow]; };
    const a = fall(0), b = fall(1); ok('Desabamento: fica, leva e fica Lento', a[0] === 1 && a[1] > 0 && a[2], a); ok('Desabamento: um passo escapa', b[0] === 1 && b[1] === 0, b); }
  // Cripta: a habilidade usada demora mais
  { const B = cave('campos'), sk = D.skills.power_strike; B.p.cd[sk.id] = sk.cd || 0; R.bs_selo.onFoeSkill(ctx(B, { a: B.p, sk })); ok('Selo: recarga maior', B.p.cd[sk.id] === (sk.cd || 0) + 2, B.p.cd[sk.id]); }
  // Covil dos Ossos: só o recuo por vontade é punido
  { const B = at(cave('ermo'), 3, 6); R.bs_honra.onStart(ctx(B)); let h = B.p.hp; B.push(B.p, 1); R.bs_honra.onTurn(ctx(B)); ok('Quem foge apanha: empurrão não conta', B.p.hp === h);
    B.p.pos = 3; B.p.flags.retreats = 1; R.bs_honra.onTurn(ctx(B)); ok('Quem foge apanha: recuar leva a machadinha', B.p.hp < h); h = B.p.hp; R.bs_honra.onTurn(ctx(B)); ok('uma vez por recuo', B.p.hp === h); }
  // Mina: o gancho puxa de longe e descansa 3 turnos
  { const B = at(cave('serra'), 1, 7); R.bs_gancho.onTurn(ctx(B)); ok('Gancho: puxa até colar', B.dist() === 1, B.dist()); B.p.pos = 1; R.bs_gancho.onTurn(ctx(B)); ok('Gancho: descansa', B.p.pos === 1); R.bs_gancho.onTurn(ctx(B)); R.bs_gancho.onTurn(ctx(B)); R.bs_gancho.onTurn(ctx(B)); ok('Gancho: volta depois', B.dist() === 1, B.dist()); }
  // floresta e rito
  { const B = mk(G.heartFoe(bots.heroAt('colosso', 30, 77))); B.e.hp = 100; R.bs_raizes.onTurn(ctx(B)); ok('Raízes: solto, nada', B.e.hp === 100); B.addStatus(B.p, 'root', 2, { src: B.e }); R.bs_raizes.onTurn(ctx(B)); ok('Raízes: enraizado, ele se cura', B.e.hp > 100); }
  { const B = mk(G.riteFoe(bots.heroAt('colosso', 30, 77), 'sangue')); B.e.hp = 100; R.bs_sede.onFoeHeal(ctx(B, { src: 'pot_hp_s' })); ok('Sede: a sua poção o cura', B.e.hp === 100 + Math.round(B.e.d.hpMax * 0.08), [B.e.hp, B.e.d.hpMax]); const h = B.e.hp; R.bs_sede.onFoeHeal(ctx(B, { src: 'regen' })); ok('Sede: magia não', B.e.hp === h); }
  // o aviso do golpe próprio traz o conselho dele, e a luta inteira de cada um termina sem erro
  ok('os avisos novos dizem o que fazer', !!D.skills.sg_abalo.advice && !!D.skills.sg_reforja.advice);
  { let done = 0, n = 0; const seen = new Set(); for (const def of owners.map(id => D.rivals[id]).concat(D.caveOrder.map(id => G.caveFoe(bots.heroAt('danca', 30, 9), id, 2)))) for (const bot of ['skilled', 'careless']) { n++; const r = bots.fight(bots.heroAt('danca', 30, 9), def, bot); if (r && r.over) done++; seen.add(G.signatureOf(def)); }
    ok('as lutas com assinatura terminam', done === n && seen.size === 18, [done, n, seen.size]); }
});

// ======================================================================================================================
section('Juramento: o caminho de locomoção, de qualquer linhagem (src/game/juramento.js)', () => {
  const J = G.JUR, steps = D.juramento.steps;
  const mk = (lin, lv = 20) => { const st = G.newHero({ name: 'T', origin: 'humano', styleId: 'danca' }); st.world.city = 'porto'; st.hero.level = lv; st.hero.gold = 9000; st.world.day = 4; st.world.time = 10; st.hero.lineage = lin || null; return st; };
  const sworn = (lin, dev, lv = 20) => { const st = mk(lin, lv); st.hero.jur = { on: 1, dev, day: 0 }; return st; };
  ok('5 passos em ordem, com ícone, e o último cabe no teto de devoção', steps.length === 5 && steps.every((x, i) => iconNames.has(x.icon) && x.text && (!i || x.at > steps[i - 1].at)) && steps[4].at <= J.MAX);
  ok('quem medita e quem sacrifica: Vigília e Natureza meditam; Sangue e Sombras sacrificam', G.jurPath({ lineage: 'luz' }) === 'med' && G.jurPath({ lineage: 'natureza' }) === 'med' && G.jurPath({ lineage: 'sangue' }) === 'sac' && G.jurPath({ lineage: 'sombras' }) === 'sac' && Object.keys(D.lineages).every(l => G.jurPath({ lineage: l })));
  ok('sem linhagem não há devoção; a prática errada é recusada com o motivo', !G.jurPractice(mk(null), 'med', 'mosteiro').ok && /sacrif/i.test(G.jurCan(mk('sombras'), 'med', 'mosteiro').why) && /meditando/.test(G.jurCan(mk('luz'), 'ouro', 'mosteiro').why));
  let st = mk('natureza'); let r = G.jurPractice(st, 'med', 'mosteiro');
  ok('meditar no Mosteiro vale 2, uma vez por dia', r.ok && r.gain === 2 && G.jurDev(st.hero) === 2 && !G.jurPractice(st, 'med', 'mosteiro').ok);
  st.world.day++; ok('antes do juramento, fora do Mosteiro não conta', !G.jurPractice(st, 'med', 'fora').ok);
  ok('o juramento é sem luta, pede nível 16 e 2 de devoção', !G.jurCanJoin((s => { s.hero.jur = { on: 0, dev: 2, day: 0 }; return s; })(mk('sombras', 15))).ok && !G.jurCanJoin(mk('sombras')).ok && G.jurJoin(st).length === 1 && G.jurStep(st.hero) === 1 && !st.hero.sub);
  r = G.jurPractice(st, 'med', 'fora'); ok('jurado, meditar em qualquer lugar vale 1', r.ok && r.gain === 1 && G.jurDev(st.hero) === 3);
  // o sacrifício cobra de verdade
  st = mk('sangue'); st.hero.hpf = 1; r = G.jurPractice(st, 'sangue', 'mosteiro');
  ok('oferenda de sangue: 35% da vida, 2 de devoção; com pouca vida é recusada', r.ok && Math.abs(G.hpf(st.hero) - 0.65) < 1e-6 && (st.world.day++, st.hero.hpf = 0.44, !G.jurPractice(st, 'sangue', 'mosteiro').ok) && st.hero.hpf === 0.44);
  st = mk('sombras'); const price = G.jurOfferGold(st.hero), g0 = st.hero.gold; r = G.jurPractice(st, 'ouro', 'mosteiro');
  ok('oferenda de ouro: cobra o valor do nível; sem ouro é recusada', price > 0 && r.ok && st.hero.gold === g0 - price && (st.world.day++, st.hero.gold = 0, !G.jurPractice(st, 'ouro', 'mosteiro').ok));
  // os passos abrem na devoção certa e somem sem linhagem (renunciar não apaga a devoção)
  ok('passos: 0/1/2/3/4/5 nas devoções 1/2/5/9/13/18', [1, 2, 5, 9, 13, 18].map(d => G.jurStep(sworn('luz', d).hero)).join() === '0,1,2,3,4,5');
  st = sworn('luz', 18); st.hero.lineage = null; ok('sem linhagem os passos param e a devoção fica', G.jurStep(st.hero) === 0 && G.jurDev(st.hero) === 18 && !G.jurHeaven(st.hero));
  // velocidade
  const sp = d => G.jurSpeed(sworn('luz', d).hero);
  ok('Passo Leve: cresce com a devoção, até +40%', sp(1) === 1 && Math.abs(sp(2) - 1.13) < 1e-9 && sp(9) > sp(5) && sp(30) === 1.4);
  const hours = dev => { const s = dev ? sworn('luz', dev) : mk('luz'); G.startRoad(s, 'gorkhal'); const t0 = s.world.day * 24 + s.world.time; for (let i = 0; i < 40; i++) G.roadWalk(s, 500, 1); return s.world.day * 24 + s.world.time + (s.world.road.acc || 0) - t0; };
  const h0 = hours(0), h1 = hours(18);
  ok('na estrada, o mesmo trecho a pé gasta menos horas', h1 < h0 * 0.73 && h1 > h0 * 0.68, { h0, h1, speed: sp(18) });
  // na luta
  const F = dev => G.fighterFromHero(sworn('luz', dev).hero);
  ok('Passo sem Peso: avança e recua uma casa a mais', F(5).d.moveAdv === F(2).d.moveAdv + 1 && F(5).d.moveRet === F(2).d.moveRet + 1);
  const duel = dev => { const s = sworn('luz', dev), foe = G.quickDuels(s)[0]; const B = C.create({ hero: G.fighterFromHero(s.hero), foe: G.fighterFromFoe(foe), seed: 5, foeDef: foe }); B.out = []; C.begin(B); C.advance(B); return B; };
  let B = duel(9);
  ok('Nada Prende: rede, raiz, gravidade e lentidão não pegam', ['net', 'root', 'grav', 'slow'].every(id => D.statuses[id] && !B.addStatus(B.p, id, 3, { src: B.e }) && !B.p.status[id]));
  let B2 = duel(5); ok('sem o 3º passo, a rede pega', B2.addStatus(B2.p, 'net', 2, { src: B2.e }) !== false && !!B2.p.status.net);
  B = duel(9); B.p.pos = 1; B.e.pos = 8; B.traps.push({ cell: 2, owner: 'e', skill: 'set_trap' }); let hp = B.p.hp; B.turnOf = 'p'; B.turnStarted = true; B.waiting = true; C.act(B, { type: 'advance', id: 'advance' });
  ok('Nada Prende: passa por cima da armadilha sem disparar', B.p.pos > 2 && B.traps.length === 1 && B.p.hp === hp, [B.p.pos, B.traps.length]);
  const shoves = dev => { const b = duel(dev); let n = 0; for (let i = 0; i < 3; i++) { b.p.pos = 0; b.e.pos = 1; b.over = false; b.e.hp = b.e.d.hpMax; b.turnOf = 'p'; b.turnStarted = true; b.waiting = true; const op = C.options(b, b.p).find(o => o.type === 'retreat'); if (!op || !op.ok || !op.shove) break; C.act(b, { type: 'retreat', id: 'retreat' }); n++; } return n; };
  ok('Nada Prende: o Empurrão vale duas vezes por luta (uma sem o passo)', shoves(9) === 2 && shoves(5) === 1, [shoves(9), shoves(5)]);
  // Dar o Passo
  st = sworn('sombras', 13); st.world.visited = ['porto', 'kharzum']; G.regionEnter(st, 'recife');
  const places = G.jurPlaces(st, 'city:porto').map(p => p.kind + ':' + p.id);
  ok('Dar o Passo: só lugares já pisados, menos onde se está', places.join() === 'city:kharzum,region:recife', places);
  ok('Dar o Passo: pede o 4º passo, e não abandona quem anda junto', !G.jurHop(sworn('sombras', 9), { kind: 'city', id: 'porto' }).ok && !G.jurHop(Object.assign(sworn('sombras', 13), {}), { kind: 'city', id: 'sylvaneth' }).ok
    && (s => { s.world.ronda = { type: 'escolta', stage: 'go' }; return !G.jurHopWhy(s).ok; })(sworn('sombras', 13)));
  G.startRoad(st, 'gorkhal'); const t0 = st.world.day * 24 + st.world.time; r = G.jurHop(st, { kind: 'city', id: 'kharzum' });
  ok('Dar o Passo para uma cidade: chega, a viagem acaba, passa 1 hora', r.ok && r.scene === 'plaza' && st.world.city === 'kharzum' && !st.world.road && Math.abs(st.world.day * 24 + st.world.time - t0 - J.HOP_H) < 1e-6, [r, t0, st.world.time]);
  r = G.jurHop(st, { kind: 'region', id: 'recife' }); ok('Dar o Passo para um lugar: entra nele sem estrada', r.ok && r.scene === 'region' && r.id === 'recife' && G.regionState(st, 'recife').v.passo === 1);
  ok('o Último Passo não abre antes do 5º', !G.jurHop(st, { kind: 'final' }).ok);
  // o último passo: o Céu (sem asas, sem guardião) ou o Avesso
  st = sworn('natureza', 18); r = G.jurHop(st, { kind: 'final' });
  ok('quem medita: o Céu sem asas e sem guardião, recebido pelos anjos', r.ok && r.scene === 'heaven' && G.heavenWhy(st).ok && G.welcomed(st.hero) && !G.dawned(st.hero) && G.jurDest(st.hero) === 'ceu');
  st = sworn('sangue', 18); r = G.jurHop(st, { kind: 'final' });
  ok('quem sacrifica: o Avesso (o Céu continua fechado)', r.ok && r.scene === 'region' && r.id === 'avesso' && !G.heavenWhy(st).ok && !G.welcomed(st.hero) && G.regionState(st, 'avesso').v.passo === 1);
  const A = D.regions.avesso;
  ok('o Avesso: fora da estrada, sem ninguém hostil, com saída, fonte, lago e feira', !D.regionOrder.includes('avesso') && A.places.map(p => p.kind).join() === 'exit,blackfont,mirror,shop,den' && A.ride === 'avesso' && D.lumes.every(l => l.x < A.W) && iconNames.has(A.icon) && !!D.regionKits[A.kit] && G.regionCast(st, 'avesso').every(c => !G.regionHostile(st, 'avesso', c)) && D.regionShops.sombrios.stock.every(e => D.mats[e.mat]));
  st.hero.hpf = 0.2; st.hero.fatigue = 2; const e0 = st.hero.mats.ess_vamp || 0;
  ok('Fonte Negra: vida cheia, sem cansaço e uma Essência, uma vez por dia', !!G.blackFont(st) && st.hero.hpf === 1 && st.hero.fatigue === 0 && st.hero.mats.ess_vamp === e0 + 1 && !G.blackFont(st));
  const def = G.mirrorFoe(st), mf = G.fighterFromFoe(def);
  ok('Lago Espelho: o reflexo tem os seus atributos, a sua arma e não custa ouro perder', def.attrs.for === st.hero.attrs.for && def.weapon === st.hero.equipment.weapon && def.noPenalty && mf.d.hpMax > 0);
  G.mirrorDone(st); ok('o reflexo sai uma vez por dia', G.mirrorFoe(st) === null);
  { let done = 0; for (const bot of ['skilled', 'careless']) { const h = bots.heroAt('danca', 24, 9); h.world.day = 7; const fd = G.mirrorFoe(h); const Bx = bots.fight(h, fd, bot); if (Bx.over) done++; } ok('a luta contra o reflexo termina', done === 2); }
  // save: a devoção e o Avesso voltam; o Juramentado antigo vira o caminho
  st = sworn('sombras', 11); G.regionState(st, 'avesso').did.font = 1;
  let back = G.sanitize(JSON.parse(JSON.stringify(st)));
  ok('save: devoção e o que já se fez no Avesso voltam', back.hero.jur.on === 1 && back.hero.jur.dev === 11 && back.world.regions.avesso.did.font === 1);
  const old = mk('luz', 24); old.v = 5; Object.assign(old.hero, { sub: 'juramentado', vow: 'recuo', linNodes: ['jr_1', 'jr_3'], linPoints: 0 }); old.hero.loadout = ['j_aegis'].concat(old.hero.loadout).slice(0, 6);
  old.world.regions = { mosteiro: { day: 3, gone: [], did: {}, v: {}, keep: { med: 7 } } };
  back = G.sanitize(JSON.parse(JSON.stringify(old)));
  ok('save v5 → v6: o Juramentado vira caminho, os pontos voltam (2 + 3) e as meditações viram devoção', back.v === 6 && back.hero.sub === null && !back.hero.vow && back.hero.jur.on === 1 && back.hero.jur.dev === 7 && back.hero.linPoints === 5 && !back.hero.loadout.includes('j_aegis'), [back.hero.jur, back.hero.linPoints]);
  const mig = G.sanitize(G.migrateJur(JSON.parse(JSON.stringify(old))));
  ok('pela migração do Save também, sem pagar duas vezes', mig.hero.linPoints === 5 && G.sanitize(JSON.parse(JSON.stringify(mig))).hero.linPoints === 5);
});

section('Asas na montaria e cache do par de asas', () => {
  // as asas de Cova e Aurora ficavam de fora quando o herói montava (drawRider não chamava o desenho das asas), e o par era
  // girado a cada quadro (o celular engasgava). Aqui: o cavaleiro chama as asas e o par sai do cache, sem giro por quadro.
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const mount = rd('src/render/mount.js'), vig = rd('src/render/vigil.js');
  ok('a montaria desenha as asas entre o animal da frente e o cavaleiro', /R\.VigilArt\.wingsOn\(c, pup, alpha\)/.test(mount) && mount.indexOf("layer: 'front'") < mount.indexOf('R.VigilArt.wingsOn'));
  ok('o par de asas é pintado uma vez por posição (cache PAIR, limitado)', /const PAIR = new Map\(\), PAIR_MAX = \d+/.test(vig) && /PAIR\.clear\(\)/.test(vig) && /PAIR\.size > PAIR_MAX/.test(vig));
  ok('o quadro carimba o par pronto (sem giro por quadro)', /c\.drawImage\(pairFor\(id, flap, down, S\)\.cv, PAIR_BOX\.x, PAIR_BOX\.y, PAIR_BOX\.w, PAIR_BOX\.h\)/.test(vig));
});

console.log(`\n${pass} ok, ${fails.length} falha(s)`);
if (fails.length) { for (const f of fails) console.log('  ✗ ' + f); process.exit(1); }
