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
  // ---- Lampejo: de longe aparece colado; de perto vai para a ponta; não gasta o turno; não pisa em armadilha
  let B = duel(['blink']); let ev = act(B, 'blink', { p: 1, e: 8 });
  ok('Lampejo de longe: colado', B.p.pos === 7 && B.e.pos === 8, [B.p.pos, B.e.pos]);
  ok('Lampejo: ação livre (ainda é a vez do herói)', B.waiting && B.turnOf === 'p' && ev.some(e => e.t === 'initiative' && e.free));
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
    B = duel(['mirror_image'], { seed: 40 + s }); act(B, 'mirror_image');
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
  ok('IA vê golpe carregando: Imagem', G.AI.choose(B, B.e).id === 'mirror_image', G.AI.choose(B, B.e));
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
  ok('Vigília só de dia', G.canStartRite(st, 'luz').ok && !G.canStartRite(st, 'sangue').ok);
  st.world.time = 22; ok('Sangue só à noite', G.canStartRite(st, 'sangue').ok && !G.canStartRite(st, 'luz').ok);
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
});

section('equipamento', () => {
  // dados: 4 luvas, 3 pernas, 3 botas e 4 arremessos (5 níveis cada) e 5 anéis; toda peça de verbo tem regra com texto e ícone que existe
  const all = Object.values(D.items), by = sl => all.filter(i => i.slot === sl);
  ok('luvas 4×5', by('hands').length === 20, by('hands').length); ok('pernas 3×5', by('legs').length === 15); ok('botas 3×5', by('feet').length === 15);
  ok('arremesso 4×5', by('ranged').length === 20); ok('anéis 5', by('ring').length === 5);
  for (const i of all.filter(i => ['hands', 'legs', 'feet', 'ring'].includes(i.slot))) {
    const r = G.ITEM_RULES[i.rule], txt = r ? (typeof r.desc === 'function' ? r.desc(i.tier) : r.desc) : '';
    ok(`${i.id}: regra ${i.rule} com texto`, !!r && txt.length > 10); ok(`${i.id}: ícone ${i.icon}`, iconNames.has(i.icon));
  }
  for (const i of by('ranged')) ok(`${i.id}: ícone ${i.icon}`, iconNames.has(i.icon));
  // o item leva a regra até o lutador: cada chave de mods(t) chega somada em d.m (a regra tem força pelo nível da peça)
  const base = bots.heroAt('danca', 10, 901).hero, F = eq => { const h = JSON.parse(JSON.stringify(base)); Object.assign(h.equipment, eq); return G.fighterFromHero(h); }, f0 = F({});
  for (const i of all.filter(i => ['hands', 'legs', 'feet', 'ring'].includes(i.slot) && (i.tier === 2 || i.slot === 'ring'))) {
    const def = G.ITEM_RULES[i.rule], mm = typeof def.mods === 'function' ? def.mods(i.tier) : def.mods, f = F({ [i.slot]: i.id });
    ok(`${i.id}: mods chegam ao lutador`, Object.keys(mm).every(k => Math.abs(f.d.m[k] - (f0.d.m[k] + mm[k])) < 1e-9), Object.keys(mm).map(k => [k, f0.d.m[k], f.d.m[k], mm[k]]));
  }
  // metal segura um pouco e pesa nas pernas e pés (−1 de esquiva cada); couro não muda armadura nem esquiva
  const fm = F({ hands: 'lu_manoplas_2', legs: 'gr_grevas_2', feet: 'bo_cravadas_2' }), fl = F({ hands: 'lu_esgrima_2', legs: 'gr_calcas_2', feet: 'bo_areia_2' });
  ok('metal soma armadura', fm.d.def > f0.d.def, [f0.d.def, fm.d.def]); ok('metal nas pernas e pés: −2 de esquiva', Math.abs((f0.d.dodge - fm.d.dodge) - 2) < 1e-9, [f0.d.dodge, fm.d.dodge]);
  ok('couro: mesma armadura e esquiva', fl.d.def === f0.d.def && fl.d.dodge === f0.d.dodge);
  ok('Passo Largo: avançar anda 1 a mais', F({ feet: 'bo_sandalias_2' }).d.moveAdv === f0.d.moveAdv + 1);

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

console.log(`\n${pass} ok, ${fails.length} falha(s)`);
if (fails.length) { for (const f of fails) console.log('  ✗ ' + f); process.exit(1); }
