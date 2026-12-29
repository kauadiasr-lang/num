/* Passeio automático pelo jogo num navegador sem janela (Playwright): cada tela e cada modo, em tamanho de computador e de celular.
 *   node tests/walk.mjs                                   1280×720 e 844×390 (celular, toque)
 *   node tests/walk.mjs --sizes 1920x1080,1366x768        outros tamanhos
 *   node tests/walk.mjs --shots /tmp/fotos                guarda uma foto de cada passo para olhar
 *   node tests/walk.mjs --only feiticos                   só os passos cujo nome contém o texto
 *   node tests/walk.mjs --part 1/2                       só a metade 1 dos passos (rode as partes em processos separados, ao mesmo tempo)
 *   node tests/walk.mjs --dsf 2 --shots /tmp/fotos        fotos em escala 2 (o padrão é 1)
 * Sobe o próprio servidor (porta livre), então não depende de nada rodando. Falha (código 1) se houver erro de página, erro no
 * console, arquivo faltando (HTTP 4xx/5xx), cena que não abriu ou texto saindo da borda de um painel.
 * Navegador: o Chromium do Playwright; PW_CHROME=/caminho/chrome escolhe outro. */
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { createRequire } from 'module'; import { execSync } from 'child_process';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SIZES = arg('sizes', '1280x720,844x390').split(',').map(s => s.split('x').map(Number));
const SHOTS = arg('shots', null), ONLY = arg('only', ''), DSF = +arg('dsf', 1), [PART, PARTS] = arg('part', '1/1').split('/').map(Number);       // --dsf 2: fotos nítidas para mostrar a alguém
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

// ---------- Playwright: local, senão o instalado globalmente ----------
function playwright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch (e) { /* segue */ }
  const g = execSync('npm root -g', { encoding: 'utf8' }).trim();
  return createRequire(path.join(g, 'noop.js'))('playwright');
}
const { chromium } = playwright();

// ---------- servidor estático (os ?v= de versão são ignorados) ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ico': 'image/x-icon' };
const server = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html', file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${server.address().port}/index.html?qa=1`;

// ---------- ajudantes que rodam na página ----------
// layout quebrado dentro dos painéis (o defeito mais comum no celular). Dentro de uma área com rolagem, rolar para baixo é de propósito;
// sobrar para o lado não é. Conta: painel fora da tela, rolagem lateral, texto vazando do próprio botão, caixa saindo da área que a contém.
// Exceção: faixas feitas para rolar de lado (abas no celular), marcadas em HSCROLL.
const OFF_PANEL = () => {
  const HSCROLL = '.tabs, [role=tablist]', out = [], name = el => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 26)}"`;
  for (const P of document.querySelectorAll('.panel')) {
    const pr = P.getBoundingClientRect(); if (!pr.width) continue;
    if (pr.right > innerWidth + 1 || pr.bottom > innerHeight + 1 || pr.left < -1 || pr.top < -1) out.push('painel fora da tela');
    for (const sc of P.querySelectorAll('*')) { const cs = getComputedStyle(sc); if (/auto|scroll/.test(cs.overflowX) && sc.scrollWidth > sc.clientWidth + 2 && !sc.matches(HSCROLL)) out.push('rola para o lado: ' + name(sc)); }
    for (const el of P.querySelectorAll('button, .btn, .chip, h2, h3, p, .tab, label, .slot')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest(HSCROLL)) continue;
      const cs = getComputedStyle(el);
      if (cs.overflow === 'visible' && cs.display !== 'inline' && el.scrollWidth > el.clientWidth + 2) out.push('texto vaza de ' + name(el));
      let a = el.parentElement, box = P, vert = true;
      while (a && a !== P) { const ac = getComputedStyle(a); if (/auto|scroll|hidden/.test(ac.overflowX + ac.overflowY)) { box = a; vert = false; break; } a = a.parentElement; }
      const br = box.getBoundingClientRect(); if (r.right > br.right + 1 || r.left < br.left - 1 || (vert && r.bottom > br.bottom + 1)) out.push('sai da área: ' + name(el));
    }
  }
  return [...new Set(out)].slice(0, 6);
};
// joga a luta com um bot simples pelos atalhos de teclado até acabar (lado de quem está testando: a cena real)
// win: a conferência seguinte precisa da vitória. O rival inteligente guarda e bebe poção mesmo com 1 de vida, então deixar a vida dele
// em 1 uma vez só não garante mais nada: a cada turno o herói está inteiro e o rival por um golpe
async function fightToEnd(p, max = 500, win = false) {
  for (let i = 0; i < max; i++) {
    const s = await p.evaluate(() => { const c = window.__aob && __aob.combat; return c ? { phase: c.phase, over: c.B.over } : { gone: true }; });
    if (s.gone || s.over) return true;
    if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
    if (i % 15 === 14) await closeTips(p);
    if (win) await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });
    const opts = await p.evaluate(() => { const B = __aob.combat.B; return __aob.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
    await p.keyboard.press(opts.includes('strike') ? 'Space' : opts.includes('advance') ? 'KeyD' : 'KeyS'); await p.waitForTimeout(90);
  }
  return false;
}
// fecha as dicas pelo "Entendi" (o botão "Guia" da mesma dica abre o Guia por cima da cena e segura a luta)
const closeTips = p => p.evaluate(() => { for (const t of document.querySelectorAll('.tip-card button, .coach button')) if (!/Guia/.test(t.textContent)) t.click(); });
const newRun = (p, o) => p.evaluate(o => {
  const G = AoB.Game, st = G.newHero({ name: 'Lia', origin: o.origin || 'humano', styleId: o.style || 'danca', look: { sex: 'f' } }), h = st.hero;
  h.level = o.level || 10; h.attrs = G.statsFromProfile(o.prof || { for: 3, agi: 4, int: 2, def: 3, pre: 3, sor: 1 }, h.level, h.origin); h.equipment.weapon = 'w_sword_2';
  st.world.time = o.time == null ? 14 : o.time; if (o.weather) st.world.weather = o.weather; for (const m in o.mats || {}) G.addMat(h, m, o.mats[m]);
  if (o.spells) { h.skills = Array.from(new Set(h.skills.concat(o.spells))); h.loadout = o.spells.slice(0, 6); }
  Object.assign(h.equipment, o.equip || {}); h.bag.push(...(o.bag || []));
  if (o.city) st.world.city = o.city; if (o.renown) h.renown = o.renown; if (o.trials) h.trials = o.trials;
  // os covis começam abertos nos passos antigos (covil, jornada, mapa); o passo "chaves" pede locked e abre um por um
  if (!o.locked) { st.world.unlock = {}; for (const id of AoB.Data.unlockOrder) st.world.unlock[id] = { s: AoB.Data.unlocks[id].steps.length, got: [], carry: 0, cd: 0 }; }
  AoB.Save.write(1, st); window.__st = st; AoB.Run.set(st, 1); return true;
}, o);
// o passo anterior pode acabar no meio de uma transição, e o Engine.go ignora pedidos nesse meio: espera antes de pedir
const go = async (p, scene, foeExpr) => {
  await p.waitForFunction(() => !AoB.Engine.busy, null, { timeout: 8000 });
  return p.evaluate(([scene, foeExpr]) => {
    const st = window.__st, foe = foeExpr ? new Function('G', 'return ' + foeExpr)(AoB.Game) : null;
    return AoB.Engine.go(scene, foe ? { state: st, foe, slot: 1, ret: () => {} } : { state: st, slot: 1 }, { instant: true });
  }, [scene, foeExpr]);
};

// ---------- os passos ----------
const STEPS = [
  ['inicio', async (p, t) => {
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => window.AoB && AoB.Engine && AoB.Engine.sceneId === 'title', null, { timeout: 20000 });
    await p.evaluate(() => AoB.gameReady); await p.waitForTimeout(500); await t.shot('titulo');
    await p.click('text=Novo jogo'); await t.scene('creation'); await p.waitForTimeout(700); await t.shot('criacao');
    // humano + cultura (Espartano): o seletor aparece logo abaixo do cartão Humano e troca bônus, passiva e estilo sugerido
    await p.click('.pick:has-text("Humano")'); await p.waitForTimeout(300); await p.click('.cult .choice:has-text("Espartano")'); await p.waitForTimeout(400);
    await t.layout('criação/cultura'); await t.shot('cultura');
    t.check('passiva do espartano no cartão', await p.locator('.pick.is-on .pick__pass:has-text("Agogê")').count() === 1);
    await p.click('.tab:has-text("Aparência")'); await p.waitForTimeout(300);
    // 36 penteados e 23 barbas num seletor ‹ nome n/N ›: 7 para a frente no penteado (Curto → Corte César), 2 para trás na barba (dá a volta)
    const hs0 = await p.evaluate(() => +document.querySelector('.stepper--hairStyle .stepper__mid').getAttribute('aria-valuenow'));
    for (let i = 0; i < 7; i++) await p.click('.stepper--hairStyle .stepper__b >> nth=1');
    for (let i = 0; i < 2; i++) await p.click('.stepper--beard .stepper__b >> nth=0');
    const stp = await p.evaluate(() => ({ h: document.querySelector('.stepper--hairStyle .stepper__name').textContent, n: document.querySelector('.stepper--hairStyle .stepper__n').textContent, b: document.querySelector('.stepper--beard .stepper__name').textContent }));
    t.check(`seletor de penteado anda (${stp.h} ${stp.n}) e a barba dá a volta (${stp.b})`, hs0 === 1 && stp.n === '8/36' && stp.h === 'Corte César' && stp.b === 'Suíças');
    // pele livre: matiz/saturação/luz dão qualquer cor (aqui um azul), e nenhum atalho fica marcado
    await p.evaluate(() => { for (const [k, v] of [['h', 214], ['s', 62], ['l', 46]]) { const i = document.querySelector('.skin__r--' + k); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } });
    await p.waitForTimeout(250);
    t.check('pele livre: o seletor dá um azul e solta os atalhos', await p.evaluate(() => document.querySelector('.skin__hex').textContent === '#2D6CBE' && !document.querySelector('.skin .swatch.is-on')));
    await p.waitForTimeout(250); await t.layout('criação/aparência'); await t.shot('aparencia');
    await p.click('.tab:has-text("Atributos")'); await p.waitForTimeout(300); await t.layout('criação/atributos');
    await p.click('text=Começar a jornada'); await t.scene('plaza'); await p.waitForTimeout(2000); await t.shot('praca');
    t.check('herói criado espartano', await p.evaluate(() => AoB.Run.state.hero.culture) === 'esparta');
    t.check('a pele escolhida foi para o herói e começa na cidade inicial', await p.evaluate(() => AoB.Run.state.hero.look.skin === '#2d6cbe' && AoB.Run.state.world.city === AoB.Data.startCity));
    t.check('penteado e barba escolhidos no seletor foram para o herói', await p.evaluate(() => AoB.Run.state.hero.look.hairStyle === 7 && AoB.Run.state.hero.look.beard === 22));
    const x0 = await p.evaluate(() => AoB.Run.state.world.time);
    await p.keyboard.down('KeyD'); await p.waitForTimeout(1200); await p.keyboard.up('KeyD');
    t.check('jogo salvo ao entrar na praça', await p.evaluate(() => !!AoB.Save.summary(AoB.Run.slot).name));
    t.check('relógio do mundo existe', typeof x0 === 'number');
  }],
  ['lojas', async (p, t) => {
    const order = ['gate', 'tavern', 'smith', 'armorer', 'arena', 'arcane', 'school', 'board'];
    for (const id of ['smith', 'tavern', 'arcane', 'board', 'arena']) {
      await p.locator('.pz-map__pin').nth(order.indexOf(id)).click();
      await p.waitForFunction(() => AoB.UI.stack.length > 0, null, { timeout: 25000 }); await p.waitForTimeout(450);
      await t.layout('painel ' + id); await t.shot('loja_' + id);
      if (id === 'smith') { const a = await p.evaluate(() => [...document.querySelectorAll('.panel .item__ico img.ico--art')].filter(im => im.complete && im.naturalWidth >= 96).length);
        t.check('ferreiro: armas à venda com o próprio desenho', a >= 5, a); }
      if (id !== 'arena') { await p.keyboard.press('Escape'); await p.waitForTimeout(350); }
    }
    await p.click('.tab:has-text("Duelos rápidos")'); await p.waitForTimeout(250); await t.layout('arena/duelos');
    await p.locator('.panel .btn:has-text("Lutar")').first().click(); await t.scene('combat'); await p.waitForTimeout(1500); await closeTips(p); await t.shot('duelo');
    t.check('duelo termina', await fightToEnd(p)); await p.waitForTimeout(900); await t.layout('resultado'); await t.shot('resultado');
    await p.locator('.panel .btn--primary:visible').last().click();
    await t.scene('plaza', 15000); await p.waitForTimeout(1200);          // a praça ignora teclas durante a transição
  }],
  ['barbeiro', async (p, t) => {
    // aba Barbeiro da taverna: o herói no espelho, os seletores e o corte pago (só se mudou algo)
    await p.evaluate(() => { const h = AoB.Run.state.hero; h.gold = Math.max(h.gold, 200); AoB.Panels.tavern(); });
    await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'tavern'), null, { timeout: 15000 }); await p.waitForTimeout(350);
    await p.click('.tab:has-text("Barbeiro")'); await p.waitForTimeout(450);
    const b0 = await p.evaluate(() => { const h = AoB.Run.state.hero; return { gold: h.gold, hs: h.look.hairStyle, bd: h.look.beard, price: AoB.Game.barberPrice(h) }; });
    t.check('barbeiro: "Cortar" travado enquanto nada mudou', await p.locator('.barber .btn--primary[aria-disabled="true"]').count() === 1);
    for (let i = 0; i < 3; i++) await p.click('.barber .stepper--hairStyle .stepper__b >> nth=1');
    await p.click('.barber .stepper--beard .stepper__b >> nth=1');
    await p.waitForTimeout(300); await t.layout('barbeiro'); await t.shot('barbeiro');
    const mirror = await p.evaluate(() => { const c = document.querySelector('.barber__mirror'); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++; return n; });
    t.check('espelho desenha o herói', mirror > 500, mirror);
    await p.click('.barber .btn--primary'); await p.waitForTimeout(500);
    const b1 = await p.evaluate(() => { const h = AoB.Run.state.hero; return { gold: h.gold, hs: h.look.hairStyle, bd: h.look.beard }; });
    t.check(`barbeiro cobra ${b0.price} e troca o cabelo (${b0.hs}→${b1.hs}, barba ${b0.bd}→${b1.bd})`, b1.gold === b0.gold - b0.price && b1.hs === (b0.hs + 3) % 36 && b1.bd === (b0.bd + 1) % 23);
    await p.keyboard.press('Escape'); await p.waitForTimeout(350);
  }],
  ['origens', async (p, t) => {
    // corpos do anão, do elfo e do orc (desenhos do usuário, tools/racas.py): cada homem usa o seu, a mulher usa o humano;
    // os oito rostos existem, as pernas gêmeas valeram, a altura segue o desenho (anão < humano < elfo < orc) e o corpo pinta de verdade
    const r = await p.evaluate(() => {
      const R = AoB.Render, B = R.Body, out = {}, cv = AoB.canvas(320, 420), c = cv.getContext('2d');
      for (const o of ['humano', 'anao', 'elfo', 'orc']) {
        const m = new R.Puppet({ origin: o, look: { sex: 'm', skin: '#9a7a5a' }, equip: { cls: 'sword', head: -1 }, x: 160, y: 400, facing: 1, scale: 2 });
        const f = new R.Puppet({ origin: o, look: { sex: 'f', skin: '#9a7a5a' }, equip: { cls: 'sword', head: -1 }, x: 160, y: 400, facing: 1, scale: 2 });
        const S = B.sets[B.keyOf(m)], P = S.meta.parts;
        c.clearRect(0, 0, 320, 420); m.look.snout = true; m.freeze('hurt', 0.2); m.draw(c, 1);
        const d = c.getImageData(0, 0, 320, 420).data; let px = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) px++;
        out[o] = { key: B.keyOf(m), fkey: B.keyOf(f), faces: Object.keys(S.meta.faces || {}).length, fronts: Object.keys(S.meta.fronts || {}).length,
          twin: P.legB_up.w === P.legF_up.w && P.legB_lo.w === P.legF_lo.w, h: m.height, wx: B.wxOf(m), fwx: B.wxOf(f), px };
      }
      return out;
    });
    for (const o of ['anao', 'elfo', 'orc']) {
      const x = r[o];
      t.check(`${o}: homem com o corpo próprio, mulher com o humano`, x.key === o && x.fkey === 'f' && x.wx === 1 && x.fwx !== 1, x);
      t.check(`${o}: 8 rostos e 8 bocas por cima da barba`, x.faces === 8 && x.fronts === 8, x);
      t.check(`${o}: pernas gêmeas`, x.twin, x);
    }
    t.check('alturas do desenho: anão < humano < elfo < orc', r.anao.h < r.humano.h && r.humano.h < r.elfo.h && r.elfo.h < r.orc.h, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v.h)])));
    t.check('todo corpo pinta (com focinho, apanhando)', Object.values(r).every(v => v.px > 4000), Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.px])));
  }],
  ['banco e descanso', async (p, t) => {
    // a vida fica entre lutas (src/game/vitals.js): a barra no topo, o banco no fim da rua e o beco para dormir de graça
    t.check('barra de vida no topo da praça', await p.locator('.pz-hero .pz-vit .bar--hp').count() === 1);
    t.check('vida guardada depois do duelo', await p.evaluate(() => typeof AoB.Run.state.hero.hpf === 'number' && AoB.Run.state.hero.hpf > 0 && AoB.Run.state.hero.hpf <= 1));
    await p.locator('.pz-map__pin').nth(8).click(); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'bank'), null, { timeout: 25000 }); await p.waitForTimeout(450);
    await t.layout('banco'); await t.shot('banco');
    const g0 = await p.evaluate(() => AoB.Run.state.hero.gold);
    if (g0 > 0) { await p.locator('.panel .bank__row').first().locator('.btn').last().click(); await p.waitForTimeout(300); }
    t.check('guardar tudo no banco', await p.evaluate(g0 => AoB.Run.state.hero.gold === 0 && AoB.Run.state.hero.bank.gold === g0, g0));
    await p.click('.tab:has-text("Cofre")'); await p.waitForTimeout(300); await t.layout('banco/cofre');
    await p.click('.tab:has-text("Conta")'); await p.waitForTimeout(250);
    if (g0 > 0) { await p.locator('.panel .bank__row').last().locator('.btn').last().click(); await p.waitForTimeout(300); }
    t.check('sacar tudo de volta', await p.evaluate(g0 => AoB.Run.state.hero.gold === g0 && AoB.Run.state.hero.bank.gold === 0, g0));
    await p.keyboard.press('Escape'); await p.waitForTimeout(350);
    await p.locator('.pz-map__pin').nth(9).click(); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'beco'), null, { timeout: 25000 }); await p.waitForTimeout(450);
    await t.layout('beco'); await t.shot('beco');
    await p.locator('.panel .btn:has-text("Dormir na rua")').click(); await p.waitForTimeout(2800);
    t.check('dormir na rua leva ao amanhecer', await p.evaluate(() => AoB.Run.state.world.time === 6 && AoB.Run.state.hero.awake === 0));
    await t.shot('beco_depois'); await p.waitForTimeout(600);
  }],
  ['ficha', async (p, t) => {
    await p.keyboard.press('Tab'); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'sheet'), null, { timeout: 5000 }); await p.waitForTimeout(400);
    const tabs = await p.$$eval('.panel .tab', x => x.map(y => y.textContent.trim()));
    for (let i = 0; i < tabs.length; i++) { await p.locator('.panel .tab').nth(i).click(); await p.waitForTimeout(300); await t.layout('ficha/' + tabs[i]); await t.shot('ficha_' + i); }
    t.check('ficha tem abas', tabs.length >= 3, tabs);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }],
  ['continuar', async (p, t) => {
    await p.reload(); await p.waitForFunction(() => window.AoB && AoB.Engine && AoB.Engine.sceneId === 'title', null, { timeout: 20000 }); await p.evaluate(() => AoB.gameReady); await p.waitForTimeout(500);
    t.check('título com Continuar', await p.locator('.title__cont').count() === 1, await p.evaluate(() => AoB.Engine.sceneId));
    await p.locator('.title__cont').click({ timeout: 8000 }); await t.scene('plaza'); await p.waitForTimeout(1200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(450); await t.layout('pausa'); await t.shot('pausa');
    await p.click('text=Guia do jogo'); await p.waitForTimeout(600);
    const pages = await p.$$eval('.panel .tab', x => x.map(y => y.textContent.trim()));
    t.check('guia com página de Feitiços', pages.some(x => /Feitiços/.test(x)), pages);
    for (let i = 0; i < pages.length; i++) { await p.locator('.panel .tab').nth(i).click(); await p.waitForTimeout(250); await t.layout('guia/' + pages[i]); if (/Feitiços|Linhagens|Floresta/.test(pages[i])) await t.shot('guia_' + i); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  }],
  ['feiticos', async (p, t) => {
    const SP = ['blink', 'gravity_well', 'arcane_storm', 'time_anchor', 'mirror_image', 'fireball'];
    await newRun(p, { level: 12, origin: 'elfo', prof: { for: 2, agi: 3, int: 5, def: 2, pre: 3, sor: 1 }, spells: SP });
    await go(p, 'combat', "Object.assign(G.quickDuels(window.__st)[2], { weapon: 'w_bow_2', ai: 'cacador', offhand: null })"); await t.scene('combat'); await p.waitForTimeout(1800); await closeTips(p);
    const want = { blink: s => s.d >= 3, fireball: s => s.d >= 2, arcane_storm: s => s.bad >= 1, mirror_image: () => true, time_anchor: () => true, gravity_well: s => s.d >= 3 }, seen = {};
    for (let i = 0; i < 400 && Object.keys(seen).length < SP.length; i++) {
      if (i % 15 === 14) await closeTips(p);          // dica de primeira vez no meio da luta segura as teclas
      const s = await p.evaluate(() => { const c = __aob.combat, B = c.B; B.p.hp = Math.max(B.p.hp, B.p.d.hpMax * 0.9 | 0); B.e.hp = Math.max(B.e.hp, B.e.d.hpMax * 0.95 | 0); B.p.mp = B.p.d.mpMax;
        return { phase: c.phase, over: B.over, d: __aob.Game.Combat.dist(B), bad: Object.keys(B.e.status).filter(id => AoB.Data.statuses[id] && AoB.Data.statuses[id].kind === 'bad').length }; });
      if (s.over) break; if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
      const opts = await p.evaluate(() => { const B = __aob.combat.B; return __aob.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
      // a Tempestade espera um estado ruim no alvo; se for o último que falta, vai assim mesmo (é legal sem estados)
      const left = SP.filter(w => !seen[w]), id = SP.find(w => !seen[w] && opts.includes(w) && (want[w](s) || left.length === 1));
      // o que falta pede distância e os dois estão colados: recuar, em vez de trocar golpes até o fim das tentativas
      const far = !id && s.d < 3 && left.every(w => w === 'blink' || w === 'gravity_well' || w === 'fireball' || w === 'arcane_storm') && opts.includes('retreat');
      await p.keyboard.press(far ? 'KeyA' : id ? 'Digit' + (SP.indexOf(id) + 1) : opts.includes('strike') ? 'Space' : opts.includes('advance') ? 'KeyD' : 'KeyA');
      if (id) { seen[id] = 1; await p.waitForTimeout(500); await t.shot('feitico_' + id); } else await p.waitForTimeout(100);
    }
    t.check('os 6 feitiços usados na cena real', Object.keys(seen).length === SP.length, { usados: Object.keys(seen), estado: await p.evaluate(() => { const c = __aob.combat, B = c.B; return { fase: c.phase, fim: B.over, rodada: B.round, dist: __aob.Game.Combat.dist(B), mp: B.p.mp, cd: B.p.cd, opcoes: __aob.Game.Combat.options(B, B.p).filter(o => !o.ok && o.id).map(o => o.id + ':' + o.why) }; }) });
  }],
  ['rua', async (p, t) => {
    await newRun(p, { time: 22, weather: 'rain', level: 40 });
    // o cartão antes da luta com a árvore sorteada do vampiro (o mesmo bloco que a praça põe no confirmar)
    const nodes = await p.evaluate(() => { const d = AoB.Game.nightVampires(window.__st)[0];
      AoB.UI.confirm({ title: d.name, icon: 'bat', yes: 'Lutar', no: 'Deixar para lá', extra: AoB.Panels.foeTreeBox(d), text: `Vampiro, nível ${d.level}.` }); return d.linNodes.length; });
    await p.waitForTimeout(500);
    t.check('cartão do vampiro mostra um chip por nó da árvore', await p.evaluate(() => document.querySelectorAll('.foe-tree .chip').length) === nodes && nodes >= 2, { nodes });
    await t.layout('cartao_vampiro'); await t.shot('cartao_vampiro');
    await p.evaluate(() => { const b = [...document.querySelectorAll('.panel button')].find(x => /Deixar/.test(x.textContent)); if (b) b.click(); }); await p.waitForTimeout(300);
    await go(p, 'combat', 'G.nightVampires(window.__st)[0]'); await t.scene('combat'); await p.waitForTimeout(1800); await closeTips(p);
    t.check('vampiro luta na rua', await p.evaluate(() => __aob.combat.S && __aob.combat.S.arena ? __aob.combat.S.arena.place : window.__st && AoB.Game.nightVampires(window.__st)[0].place) === 'street');
    await t.shot('rua'); t.check('luta de rua termina', await fightToEnd(p));
  }],
  ['floresta', async (p, t) => {
    await newRun(p, { level: 9, time: 10, mats: { seiva: 4, presa: 2 } });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    // a trilha sai da placa do meio: Portão → "Sair a pé" → anda até a placa → "Entrar na trilha"
    await p.evaluate(() => AoB.Panels.gate()); await p.waitForTimeout(400); await t.layout('portão');
    await p.click('.panel button:has-text("Sair a pé")'); await t.scene('road', 8000); await p.waitForTimeout(1200);
    await p.evaluate(() => AoB.qaRoad.tp(AoB.Game.ROAD.CROSS - 150)); await p.waitForTimeout(800); await closeTips(p);
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForSelector('.panel button:has-text("Entrar na trilha")', { timeout: 4000 });
    await p.click('.panel button:has-text("Entrar na trilha")'); await t.scene('forest', 8000); await p.waitForTimeout(1600); await t.shot('floresta');
    const sap = await p.evaluate(() => AoB.qaForest.sap()); t.check('seiva no chão', sap.length >= 1, sap);
    // a volta da trilha é para a placa, com a viagem ainda sem destino
    await closeTips(p); await p.evaluate(() => AoB.qaForest.tp(AoB.qaForest.heroX() - 170)); await p.waitForTimeout(500);
    await p.evaluate(() => AoB.qaForest.use()); await p.waitForSelector('.panel button:has-text("Voltar")', { timeout: 4000 }); await p.click('.panel button:has-text("Voltar")');
    await t.scene('road', 8000); await p.waitForTimeout(900);
    const back = await p.evaluate(() => ({ x: AoB.qaRoad.x(), to: AoB.Run.state.world.road && AoB.Run.state.world.road.to, near: AoB.qaRoad.near() }));
    t.check('saindo da floresta: de volta à placa, ainda sem destino', back.to === null && Math.abs(back.x - (60000 / 2 - 140)) < 2 && back.near === 'cross', back);
    await newRun(p, { level: 12, time: 23 });
    await go(p, 'combat', 'G.forestFoes(window.__st)[0]'); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p); await t.shot('floresta_luta');
    t.check('luta da floresta termina', await fightToEnd(p));
    // os vultos da noite andam na mata como os da estrada (src/scenes/prowl.js): flutuam, só enxergam para a frente e, vendo
    // o herói, vêm atrás e golpeiam primeiro
    await newRun(p, { level: 12, time: 23 });
    await p.evaluate(() => AoB.Engine.go('forest', { state: window.__st, slot: 1, at: 1300 }, { instant: true })); await t.scene('forest', 8000); await p.waitForTimeout(1200); await closeTips(p);
    const pv = await p.evaluate(() => AoB.qaForest.prowls());
    t.check('à noite, os dois vultos da mata andam (flutuando)', pv.length === 2 && pv.every(m => m.kind === 'vulto' && m.mode === 'drift'), pv);
    await p.evaluate(x => AoB.qaForest.tp(x - 260), pv[0].x); await t.shot('floresta_vulto');
    await p.waitForFunction(() => AoB.Engine.sceneId === 'combat', null, { timeout: 15000 }).catch(() => {});
    const vf = await p.evaluate(() => ({ sc: AoB.Engine.sceneId, f: AoB.Engine.sceneParams && AoB.Engine.sceneParams.foe && { id: AoB.Engine.sceneParams.foe.id, charged: !!AoB.Engine.sceneParams.foe.charged } }));
    t.check('vulto que vê o herói vem atrás e golpeia primeiro (o da mata, com a Seiva de prêmio)', vf.sc === 'combat' && vf.f && vf.f.charged && /^fv_/.test(vf.f.id), vf);
    if (vf.sc === 'combat') { await p.waitForTimeout(1200); await closeTips(p); t.check('luta com o vulto termina', await fightToEnd(p)); }
  }],
  ['estrada', async (p, t) => {
    // Portão → "Sair a pé" → a estrada sem destino: o relógio anda com os passos, o jogo guarda o ponto, a placa do meio para o
    // herói e oferece as outras cidades e a floresta; escolhida a cidade, o portão do fim entra nela
    await newRun(p, { level: 8, time: 16 });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.gate()); await p.waitForTimeout(400); await t.layout('portão (sair a pé e caravana)'); await t.shot('portao');
    const btns = await p.evaluate(() => [...document.querySelectorAll('.panel .btn')].map(b => b.textContent.trim()));
    t.check('portão: uma saída a pé, caravana para as outras 3 cidades, sem trilha da floresta', btns.filter(b => b === 'Sair a pé').length === 1 && btns.filter(b => b === 'Caravana').length === 3 && !btns.some(b => /floresta|^A pé$/i.test(b)), btns);
    await p.locator('.panel button:has-text("Sair a pé")').first().click(); await t.scene('road', 8000); await p.waitForTimeout(1800);
    t.check('a viagem a pé começou sem destino', await p.evaluate(() => { const r = AoB.Run.state.world.road; return !!r && r.to === null; }));
    await t.shot('estrada');
    const a = await p.evaluate(() => ({ x: AoB.qaRoad.x(), t: AoB.Run.state.world.time }));
    await p.keyboard.down('KeyD'); await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(3200); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyD'); await p.waitForTimeout(300);
    const b = await p.evaluate(() => ({ x: AoB.qaRoad.x(), t: AoB.Run.state.world.time }));
    t.check('o herói anda pela estrada', b.x - a.x > 700, [a.x, b.x]);
    t.check('o relógio anda com os passos', b.t > a.t, [a.t, b.t]);
    // no meio do caminho: a terra muda devagar, e o "Continuar" do título volta para o mesmo ponto
    await p.evaluate(() => AoB.qaRoad.tp(AoB.Game.ROAD.LEN * 0.36)); await p.waitForTimeout(1500); await t.shot('estrada_divisa');
    await p.evaluate(() => AoB.Run.save());
    const saved = await p.evaluate(() => AoB.Save.read(1).state.world.road.x);
    await p.reload(); await p.waitForFunction(() => window.AoB && AoB.Engine && AoB.Engine.sceneId === 'title', null, { timeout: 20000 }); await p.evaluate(() => AoB.gameReady); await p.waitForTimeout(400);
    await p.click('.title__cont'); await t.scene('road', 8000); await p.waitForTimeout(900);
    t.check('continuar volta para a estrada no mesmo ponto', Math.abs(await p.evaluate(() => AoB.qaRoad.x()) - saved) < 2, saved);
    // a placa do meio: andar contra ela abre a escolha (e o herói não passa dela sem escolher)
    await p.evaluate(() => AoB.qaRoad.tp(AoB.Game.ROAD.CROSS - 300)); await p.waitForTimeout(900); await closeTips(p);
    await p.keyboard.down('KeyD'); await p.waitForTimeout(2400); await p.keyboard.up('KeyD');
    await p.waitForSelector('.panel button:has-text("Seguir")', { timeout: 4000 }); await p.waitForTimeout(400);
    t.check('a placa segura o herói até escolher', await p.evaluate(() => AoB.qaRoad.x()) === 30000);
    const names = await p.evaluate(() => [...document.querySelectorAll('.panel .card .item__name')].map(e => e.textContent));
    const want = await p.evaluate(() => AoB.Data.cityOrder.filter(c => c !== AoB.Run.state.world.city).map(c => AoB.Data.cities[c].name));
    t.check('a placa oferece as 3 outras cidades e a floresta', names.length === 4 && want.every(n => names.some(x => x.includes(n))) && names.some(x => x.includes('Floresta')), names);
    await t.layout('encruzilhada'); await t.shot('encruzilhada');
    const to = await p.evaluate(() => AoB.Data.cityOrder.find(c => c !== AoB.Run.state.world.city)), toName = await p.evaluate(id => AoB.Data.cities[id].name, to);
    await p.locator('.panel .card', { hasText: toName }).locator('button:has-text("Seguir")').click();
    await p.waitForFunction(id => AoB.Run.state.world.road && AoB.Run.state.world.road.to === id && AoB.Engine.sceneId === 'road' && !AoB.Engine.busy, to, { timeout: 8000 }); await p.waitForTimeout(1200);
    t.check('escolheu: a viagem tem destino e a estrada segue depois da placa', await p.evaluate(() => { AoB.qaRoad.walk(30600); return AoB.qaRoad.cross().max; }) > 30000);
    await p.waitForTimeout(1600); t.check('passa da placa depois de escolher', await p.evaluate(() => AoB.qaRoad.x()) > 30200); await t.shot('estrada_rumo');
    // o fim: portão da cidade escolhida, entrar → praça de lá
    await p.evaluate(() => AoB.qaRoad.tp(AoB.Game.ROAD.LEN - 520)); await p.waitForTimeout(900);
    t.check('portão de chegada ao alcance', await p.evaluate(() => AoB.qaRoad.near()) === 'gate');
    await t.shot('estrada_chegada');
    await p.keyboard.press('KeyE'); await t.scene('plaza', 8000); await p.waitForTimeout(1200);
    const end = await p.evaluate(() => { const w = AoB.Run.state.world; return { city: w.city, road: !!w.road, seen: w.visited, trips: AoB.Run.state.stats.trips }; });
    t.check('chegou na cidade escolhida', end.city === to && !end.road && end.seen.includes(to) && end.trips === 1, end);
  }],
  ['ligas', async (p, t) => {
    // ligas por cidade: a trilha das 4 ligas na arena do Porto, o cartão do chefe, a entrada dele (faixas de cinema), a troca de arma
    // na fase (o boneco segura o sabre), a coroa no resultado e, em Sylvaneth sem o nível, a liga trancada com o motivo
    const prep = lvl => p.evaluate(lvl => { const G = AoB.Game, st = AoB.Run.state, h = st.hero; h.level = lvl; h.attrs = G.statsFromProfile({ for: 4, agi: 4, int: 1, def: 4, pre: 3, sor: 1 }, lvl, h.origin);
      for (const i of [0, 1]) for (const id of G.divRivals(i)) st.ladder.defeated.push(id); for (const id of G.divRivals(2).slice(0, 3)) st.ladder.defeated.push(id); st.ladder.today = null; AoB.Save.write(1, st); }, lvl);
    await newRun(p, { level: 15, time: 14, city: 'porto' }); await prep(15);
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    await p.evaluate(() => AoB.Panels.arena()); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'arena'), null, { timeout: 15000 }); await p.waitForTimeout(500); await closeTips(p);
    const tr = await p.evaluate(() => ({ n: document.querySelectorAll('.league-track__stop').length, here: !!document.querySelector('.league-track__stop.is-here.is-open'), boss: !!document.querySelector('.card--boss'), head: (document.querySelector('.league-head__name') || {}).textContent }));
    t.check('arena do Porto: trilha com as 4 ligas e a Coroa, a daqui aberta, o chefe com o cartão vermelho', tr.n === 5 && tr.here && tr.boss && /Coliseu/.test(tr.head), tr);
    await t.layout('arena/liga do porto'); await t.shot('liga_porto');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Engine.go('combat', { state: st, foe: AoB.Data.rivals.thalassa, slot: 1, ret: () => AoB.Engine.go('plaza', { state: st, slot: 1, from: 'combat' }) }, { instant: true }); });
    await t.scene('combat'); await p.waitForTimeout(700);
    t.check('entrada de chefe: faixas de cinema na primeira vez', await p.evaluate(() => !!document.querySelector('.cb-letterbox')));
    await t.shot('chefe_entrada');
    await p.waitForFunction(() => __aob.combat && __aob.combat.phase !== 'intro', null, { timeout: 9000 }); await p.waitForTimeout(500); await closeTips(p);
    t.check('as faixas saem quando a luta começa', await p.evaluate(() => !document.querySelector('.cb-letterbox:not(.is-out)')));
    // a fase da ABORDAGEM: põe a Almirante logo acima de 60% e luta até a fase disparar (o motor troca a arma; o boneco tem de trocar)
    await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = Math.round(B.e.d.hpMax * 0.62); B.p.hp = B.p.d.hpMax; });
    let sw = null;
    for (let i = 0; i < 300 && !sw; i++) {
      const s = await p.evaluate(() => { const c = __aob.combat; return c ? { phase: c.phase, over: c.B.over, ph: c.B.phaseIdx, cls: c.pu.e.equip.cls, w: c.B.e.equip.weapon } : { gone: true }; });
      if (s.gone || s.over) break; if (s.ph >= 1 && s.cls === 'sword' && s.phase === 'input') { sw = s; break; }
      if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
      await p.evaluate(() => { const B = __aob.combat.B; B.p.hp = B.p.d.hpMax; });
      const opts = await p.evaluate(() => { const B = __aob.combat.B; return AoB.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
      await p.keyboard.press(opts.includes('strike') ? 'Space' : opts.includes('advance') ? 'KeyD' : 'KeyS'); await p.waitForTimeout(90);
    }
    t.check('fase do chefe: a Almirante troca o tridente pelo sabre, no motor e no boneco', !!sw && sw.w === 'w_sword_1', sw);
    await t.shot('chefe_fase');
    await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });
    t.check('luta com o chefe termina', await fightToEnd(p, 500, true));
    // a queda do chefe tem câmera lenta e o resultado vem depois (no duelo comum 0,9 s basta; aqui não)
    await p.waitForSelector('.res__title', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2600);
    t.check('vitória sobre o chefe: a Coroa do Coliseu no resultado e a próxima liga apontada', await p.evaluate(() => { const c = document.querySelector('.res__crown'); return !!c && /Coroa do Coliseu/.test(c.textContent) && /Clareira/.test(c.textContent); }));
    await t.layout('resultado/coroa'); await t.shot('coroa');
    await p.locator('.panel .btn--primary:visible').last().click(); await t.scene('plaza', 15000); await p.waitForTimeout(900);
    // Sylvaneth no nível 15 com a coroa do Porto: a liga da Clareira tranca pelo nível e diz de onde vêm os 5 níveis
    await p.evaluate(() => { const st = AoB.Run.state; st.world.city = 'sylvaneth'; if (!st.world.visited.includes('sylvaneth')) st.world.visited.push('sylvaneth'); AoB.Save.write(1, st); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    await p.evaluate(() => AoB.Panels.arena()); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'arena'), null, { timeout: 15000 }); await p.waitForTimeout(500); await closeTips(p);
    const lk = await p.evaluate(() => ({ locked: !!document.querySelector('.league-head.is-locked'), why: (document.querySelector('.league-head') || {}).textContent || '', crown: !!document.querySelector('.league-track__stop.is-crown') }));
    t.check('arena de Sylvaneth sem o nível: a liga tranca, diz o nível 20 e a coroa do Porto aparece na trilha', lk.locked && /nível 20/.test(lk.why) && lk.crown, lk);
    await t.layout('arena/liga trancada'); await t.shot('liga_trancada');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }],
  ['montaria', async (p, t) => {
    // ideia 16: o estábulo da praça (o último lugar da lista, o segundo da rua), comprar o animal da cidade, sair montado,
    // apear e montar com F, e galopar na estrada (mais rápido que correndo a pé)
    await newRun(p, { level: 8, time: 14, city: 'porto' }); await p.evaluate(() => { AoB.Run.state.hero.gold = 2000; });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    const pins = await p.locator('.pz-map__pin').count();
    await p.locator('.pz-map__pin').nth(pins - 1).click(); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'stable'), null, { timeout: 25000 }); await p.waitForTimeout(500);
    t.check('estábulo abre com o tema dele e o cavalo do porto', await p.evaluate(() => !!document.querySelector('.modal[data-theme="stable"]') && /Cavalo do Porto/.test(document.querySelector('.modal .panel').textContent)));
    const pic = await p.evaluate(() => { const c = document.querySelector('.stable__pic'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 200) n++; return n; });
    t.check('retrato do animal desenhado no painel', pic > 800, pic);
    await t.layout('estábulo'); await t.shot('estabulo');
    await p.locator('.panel button:has-text("Comprar")').click(); await p.waitForTimeout(400);
    const h = await p.evaluate(() => { const h = AoB.Run.state.hero; return { mounts: h.mounts, gold: h.gold, riding: h.riding }; });
    t.check('comprou o cavalo e saiu montado', h.mounts && h.mounts.join() === 'cavalo' && h.gold === 2000 - 900 && h.riding === true, h);
    await t.layout('estábulo (comprado)'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); await closeTips(p);
    t.check('na praça, montado', await p.evaluate(() => { const r = AoB.qaPlaza.ride(); return r && r.on && r.kind === 'cavalo' && r.pose === 'ride'; }));
    await p.keyboard.press('KeyF'); await p.waitForTimeout(400);
    t.check('F apeia', await p.evaluate(() => !AoB.qaPlaza.ride().on && !AoB.Run.state.hero.riding));
    await p.keyboard.press('KeyF'); await p.waitForTimeout(400);
    t.check('F monta de novo (o cavalo estava do lado)', await p.evaluate(() => AoB.qaPlaza.ride().on && AoB.Run.state.hero.riding === true));
    await p.keyboard.down('KeyD'); await p.waitForTimeout(800); await p.keyboard.up('KeyD'); await p.waitForTimeout(200); await closeTips(p); await t.shot('praca_montado');
    // estrada: galopar 2 s anda bem mais que correr a pé (370/s)
    await p.evaluate(() => AoB.Panels.gate()); await p.waitForTimeout(400);
    await p.locator('.panel button:has-text("Sair a pé")').first().click(); await t.scene('road', 8000); await p.waitForTimeout(1500); await closeTips(p);
    const a = await p.evaluate(() => AoB.qaRoad.x());
    await p.keyboard.down('KeyD'); await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(2000); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyD');
    const b = await p.evaluate(() => AoB.qaRoad.x());
    t.check(`galope na estrada: ${Math.round(b - a)} passos em 2 s (correndo a pé seriam ~740)`, b - a > 1050, [a, b]);
    await t.shot('estrada_galope');
  }],
  ['encontros', async (p, t) => {
    // Encontros da estrada: cada um está no chão (não é pop-up). Chega perto de cada encontro sem luta da viagem, usa, e confere
    // que a conversa abre e cabe no painel; os de luta só são vistos de longe (chegar perto faz o bando agir).
    await newRun(p, { level: 6, time: 10 });
    await p.evaluate(() => { const st = AoB.Run.state, to = AoB.Data.cityOrder.find(c => c !== st.world.city); AoB.Game.startRoad(st, to); AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1500);
    // o salteador é luta obrigatória (vem para cima ao chegar perto): tem passo próprio ("investida"); aqui ele vai embora
    await p.evaluate(() => { const E = AoB.qaRoad.enc(), st = AoB.Run.state; for (const g of E.groups.slice()) if (g.t === 'salteador') { AoB.Game.encDecline(st, 'road', g.i); E.rebuild(g.i); } });
    const list = await p.evaluate(() => AoB.qaRoad.enc().groups.map(g => ({ i: g.i, t: g.t, kind: AoB.Data.encounters[g.t].kind, x: Math.round(g.npc ? g.npc.pup.x : g.e.x) })));
    t.check('a viagem tem de 4 a 6 encontros', list.length >= 4 && list.length <= 6, list.map(e => e.t));
    let opened = 0;
    for (const e of list) {
      if (e.kind === 'fight') { await p.evaluate(x => AoB.qaRoad.tp(x - 900), e.x); await p.waitForTimeout(500); continue; }
      await p.evaluate(x => AoB.qaRoad.tp(x - 70), e.x); await p.waitForTimeout(700);
      const nm = await p.evaluate(() => AoB.qaRoad.encNear()); if (!nm) continue;
      await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(500);
      if (await p.evaluate(() => AoB.UI.stack.length)) { opened++; await t.layout('encontro ' + e.t); if (opened === 1) await t.shot('encontro'); await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(250); }
    }
    t.check('as conversas dos encontros abrem', opened >= 1, list.map(e => e.t + ':' + e.kind));
    t.check('sem pop-up: nenhum painel aberto ao andar entre eles', await p.evaluate(() => AoB.UI.stack.length) === 0);
  }],
  ['carroca', async (p, t) => {
    // Carroça tombada (src/scenes/encounters.js): consertar a roda, ou devolver a roda que rolou, deixa a carroça EM PÉ — o desenho
    // muda na hora da martelada e continua consertado quando o herói volta a passar por ali
    await newRun(p, { level: 6, time: 10, city: 'porto' });
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.startRoad(st, 'gorkhal'); const ev = st.world.road.ev, E = AoB.Game.ENC;
      Object.assign(ev[1], { t: 'carroca', v: 0, s: E.NEW, k: [], n: 0, m: 0, r: 0 });
      Object.assign(ev[2], { t: 'carroca', v: 1, s: E.ACTIVE, k: [ev[2].x - 3000], n: 1, m: 1, r: 0 });
      AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1200); await closeTips(p);
    const fixed = i => p.evaluate(i => { const g = AoB.qaRoad.enc().groups.find(g => g.i === i), EP = AoB.Render.EncProps; return { s: g.e.s, up: g.prop() === EP.P.cartFixed(g.e.b), down: g.prop() === EP.P.cart(g.e.b, g.e.v === 1) }; }, i);
    const x1 = await p.evaluate(() => AoB.Run.state.world.road.ev[1].x);
    await p.evaluate(x => AoB.qaRoad.tp(x + 60), x1); await p.waitForTimeout(900);
    t.check('antes: a carroça está tombada', (await fixed(1)).down);
    await t.shot('carroca_tombada');
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(500);
    await p.locator('.btn:has-text("Consertar a roda")').first().click(); await p.waitForTimeout(1300);
    const f1 = await fixed(1); t.check('consertar a roda põe a carroça em pé', f1.up && f1.s === await p.evaluate(() => AoB.Game.ENC.DONE), f1);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(400); await t.shot('carroca_consertada');
    // a roda que rolou: devolver também levanta a carroça
    const x2 = await p.evaluate(() => AoB.Run.state.world.road.ev[2].x);
    await p.evaluate(x => AoB.qaRoad.tp(x + 60), x2); await p.waitForTimeout(900);
    t.check('a da roda perdida está tombada e sem a roda', (await fixed(2)).down);
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(1300);
    t.check('devolver a roda põe a carroça em pé', (await fixed(2)).up);
    // salvar, voltar e passar de novo: continua consertada
    await p.evaluate(() => { AoB.Run.save(); AoB.Engine.go('road', { state: AoB.Run.state, slot: 1 }, { instant: true }); }); await p.waitForTimeout(1500);
    t.check('passando de novo, as duas continuam em pé', (await fixed(1)).up && (await fixed(2)).up);
  }],
  ['investida', async (p, t) => {
    // Luta obrigatória: o salteador vem andando pela estrada, vê o herói, grita e corre mais que ele; fugir não adianta (nem o
    // portão nem a boca do covil deixam passar) e, quando ele chega, a luta começa colada e com o golpe DELE, seja qual for a agilidade.
    await newRun(p, { level: 6, time: 10, city: 'porto' });
    // o aviso de primeira vez é um por jogador: a luta com o vulto da floresta (seção anterior) já pode tê-lo mostrado
    await p.evaluate(() => { delete AoB.Settings.data.seenTips.road_charge; AoB.Settings.save(); });
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.startRoad(st, 'gorkhal'); const e = st.world.road.ev[1]; e.t = 'salteador'; e.v = 0; e.s = 0; e.k = []; AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1200); await closeTips(p);
    const ex = await p.evaluate(() => AoB.Run.state.world.road.ev[1].x);
    // o do evento 1, que o teste preparou: o sorteio da estrada pode pôr outro salteador antes dele (escondido no mato)
    const band = () => p.evaluate(() => { const g = AoB.qaRoad.enc().groups.find(g => g.t === 'salteador' && g.i === 1); return g && g.band ? { mode: g.band.mode, x: Math.round(g.band[0].pup.x), hx: Math.round(AoB.qaRoad.x()) } : null; });
    await p.evaluate(x => AoB.qaRoad.tp(x - 1150), ex); await p.waitForTimeout(1600);
    const b0 = await band();
    t.check('de longe, ele vem andando pela estrada na sua direção', b0 && b0.mode === 'come' && b0.x < ex - 20, b0);
    await t.shot('salteador_vem');
    // fugir correndo para trás: ele grita, corre mais e alcança
    await p.evaluate(x => AoB.qaRoad.tp(x - 520), b0.x); await p.waitForTimeout(250);
    const b1 = await band(); t.check('perto, ele grita e parte para cima', b1 && (b1.mode === 'alert' || b1.mode === 'charge'), b1);
    await t.shot('salteador_grita');
    // o susto dá meio segundo de vantagem a quem foge; depois ele ganha 150 por segundo (520 contra 370)
    await p.evaluate(() => AoB.qaRoad.walk(AoB.qaRoad.x() - 4000)); await p.waitForTimeout(900);
    const b2 = await band(); await p.waitForTimeout(1500); const b3 = await band();
    t.check('fugindo, a distância diminui (ele corre mais que você)', b2 && b3 && b3.mode === 'charge' && Math.abs(b3.x - b3.hx) < Math.abs(b2.x - b2.hx) - 120, { b2, b3 });
    await t.scene('combat', 9000); await p.waitForTimeout(400);
    const cap = await p.evaluate(() => (document.getElementById('caption') || {}).textContent || '');
    const c = await p.evaluate(() => { const B = window.__aob.combat.B; return { charged: !!(B.foeDef && B.foeDef.charged), first: B.log[0] || null, dist: B.e.pos - B.p.pos, agiP: B.p.d.at.agi, agiE: B.e.d.at.agi }; });
    t.check('alcançou: a luta começa sozinha, marcada como investida', c.charged, c);
    t.check('a luta começa colada (dentro do alcance da arma dele)', c.dist >= 1 && c.dist <= 3, c);
    await p.waitForTimeout(2600); await t.shot('investida_luta');
    const tip = await p.evaluate(() => (document.querySelector('.coach[data-coach="road_charge"]') || {}).textContent || '');
    const c2 = await p.evaluate(() => window.__aob.combat.B.log.slice(0, 2));
    t.check('o primeiro golpe é dele', /^e:strike/.test(c2[0] || ''), c2);
    t.check('a tela diz por quê: legenda da investida e o aviso de primeira vez', /golpeia antes/.test(cap) && /primeiro golpe/.test(tip), { cap, tip });
  }],
  ['covil', async (p, t) => {
    // Covil da estrada: a boca na beira do caminho, entrar (a regra do lugar antes), quem guarda não deixa passar, a luta na sala
    // (o fundo é a sala daquele covil), voltar com a sala limpa, o chefe, o baú uma vez só, sair pela mesma boca.
    await newRun(p, { level: 8, time: 10, city: 'porto' });
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.startRoad(st, 'gorkhal'); AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1200);
    const cx = await p.evaluate(() => AoB.Game.caveSpots('porto', 'gorkhal').find(s => s.id === 'campos').x);
    await p.evaluate(x => AoB.qaRoad.tp(x + 40), cx); await p.waitForTimeout(1400); await closeTips(p);
    t.check('a boca do covil fica ao alcance', await p.evaluate(() => AoB.qaRoad.near()) === 'cave');
    t.check('o mapa da viagem mostra os covis', await p.locator('.pz-map .rd-pin--cave').count() === 3);
    await t.shot('boca');
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(500); await t.layout('entrar no covil'); await t.shot('boca_regra');
    await p.locator('.panel button:has-text("Entrar")').first().click(); await t.scene('cave', 8000); await p.waitForTimeout(2800); await closeTips(p);
    await t.shot('dentro');
    // andar até o fundo: quem guarda a primeira sala segura
    await p.evaluate(() => AoB.qaCave.walk(5000)); await p.waitForTimeout(2600);
    const w = await p.evaluate(() => ({ x: AoB.qaCave.x(), wall: AoB.qaCave.wall(), near: AoB.qaCave.near(), g: AoB.qaCave.guards() }));
    t.check('quem guarda a sala não deixa passar', w.x <= w.wall + 1 && w.x < w.g[0].x && w.near === 'guard', w);
    await t.shot('guarda');
    let fights = 0;
    for (let room = 0; room < 3; room++) {
      await p.evaluate(() => AoB.qaCave.walk(5000)); await p.waitForTimeout(2400);
      if (await p.evaluate(() => AoB.qaCave.near()) !== 'guard') { t.check(`sala ${room + 1}: guarda ao alcance`, false); break; }
      await p.evaluate(() => AoB.qaCave.use()); await p.waitForTimeout(450); if (room === 2) await t.layout('desafiar o chefe');
      await p.locator('.panel button:has-text("Lutar")').first().click(); await t.scene('combat', 8000); await p.waitForTimeout(1800);
      if (room === 0 || room === 2) await t.shot('luta_sala' + (room + 1));
      await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });   // o teste quer o caminho da vitória
      t.check(`luta da sala ${room + 1} termina`, await fightToEnd(p, 500, true)); fights++;
      await p.waitForSelector('.panel--result', { timeout: 8000 }); await p.waitForTimeout(600);
      t.check('o botão volta para o covil', await p.locator('.panel--result button:has-text("Voltar ao covil")').count() === 1);
      await p.locator('.panel--result button:has-text("Voltar ao covil")').first().click(); await t.scene('cave', 8000); await p.waitForTimeout(900);
      t.check(`sala ${room + 1} limpa`, await p.evaluate(() => AoB.qaCave.state().room) === room + 1);
    }
    t.check('três lutas, covil limpo', fights === 3 && await p.evaluate(() => AoB.qaCave.chest()) === 'ready');
    await p.waitForTimeout(1600); await t.shot('limpo');
    const g0 = await p.evaluate(() => AoB.Run.state.hero.gold);
    await p.evaluate(() => AoB.qaCave.walk(5000)); await p.waitForTimeout(2200);
    t.check('o baú ao alcance', await p.evaluate(() => AoB.qaCave.near()) === 'chest');
    await p.evaluate(() => AoB.qaCave.use()); await p.waitForTimeout(1300); await t.layout('baú do covil'); await t.shot('bau');
    t.check('o baú pagou', await p.evaluate(() => AoB.Run.state.hero.gold) > g0 && await p.evaluate(() => AoB.qaCave.chest()) === 'open');
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(300);
    await p.evaluate(() => AoB.qaCave.use()); await p.waitForTimeout(300);
    t.check('o baú não paga duas vezes', await p.evaluate(() => AoB.Run.state.hero.gold) > g0 && await p.evaluate(() => AoB.UI.stack.length) === 0);
    // sair: a mesma boca, na mesma viagem; o covil aparece vazio na semana
    await p.evaluate(() => AoB.qaCave.tp(300)); await p.waitForTimeout(500); t.check('a saída ao alcance', await p.evaluate(() => AoB.qaCave.near()) === 'exit');
    await p.evaluate(() => AoB.qaCave.use()); await t.scene('road', 8000); await p.waitForTimeout(900);
    const back = await p.evaluate(() => ({ x: AoB.qaRoad.x(), near: AoB.qaRoad.near() }));
    t.check('de volta à estrada na boca do covil', Math.abs(back.x - cx) < 400 && back.near === 'cave', [back, cx]);
    t.check('o covil vazio aparece apagado no mapa', await p.locator('.pz-map .rd-pin--cave.is-done').count() === 1);
  }],
  ['jornada', async (p, t) => {
    // Jornada da cidade: aceitar no Quadro (os 4 capítulos e o que pagam), a pista na beira da estrada, o vigia que se desafia,
    // a emboscada que salta do mato (investida), o mandante no covil, a relíquia que não se vende.
    await newRun(p, { level: 8, time: 10, city: 'porto' });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(700); await closeTips(p);
    await p.evaluate(() => AoB.Panels.board()); await p.waitForTimeout(400);
    await p.click('.tab:has-text("Jornada")'); await p.waitForTimeout(350); await t.layout('quadro/jornada'); await t.shot('quadro_jornada');
    t.check('o Quadro mostra a jornada: 4 capítulos, o que cada um paga e a relíquia', await p.locator('.jor__step').count() === 4 && await p.locator('.jor__relic').count() === 1);
    await p.click('button:has-text("Aceitar a jornada")'); await p.waitForTimeout(400); await t.shot('quadro_aceita');
    t.check('aceita: capítulo 1 da vez', await p.evaluate(() => AoB.Game.journeyOf(AoB.Run.state, 'porto').ch) === 0 && await p.locator('.jor__step.is-now').count() === 1);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.startRoad(st, 'gorkhal'); AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1200); await closeTips(p);
    const J = await p.evaluate(() => AoB.Game.JOURNEY);
    t.check('o mapa da viagem marca a parada da jornada', await p.locator('.pz-map .rd-pin--quest').count() >= 1);
    // 1) a pista
    await p.evaluate(x => AoB.qaRoad.tp(x + 30), J.OUT[0]); await p.waitForTimeout(1200); await closeTips(p);
    t.check('a pista fica ao alcance (Examinar)', await p.evaluate(() => AoB.qaRoad.encNear()) === 'clue:jornada0');
    await t.shot('pista');
    const g0 = await p.evaluate(() => AoB.Run.state.hero.gold);
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(500); await t.layout('pista'); await t.shot('pista_janela');
    await p.click('.panel button:has-text("Seguir a pista")'); await p.waitForTimeout(900); await t.shot('pista_paga');
    t.check('a pista pagou e o capítulo andou', await p.evaluate(() => AoB.Game.journeyOf(AoB.Run.state, 'porto').ch) === 1 && await p.evaluate(() => AoB.Run.state.hero.gold) > g0);
    // 2) o vigia: de pé no meio da estrada, avisa de longe e só luta se for desafiado
    await p.evaluate(x => AoB.qaRoad.tp(x - 600), J.OUT[1]); await p.waitForTimeout(1600);
    const v0 = await p.evaluate(() => AoB.qaRoad.jor()[0]);
    t.check('o vigia espera de pé (não ataca sozinho)', v0 && v0.ch === 1 && v0.mode === 'stand', v0);
    await p.evaluate(x => AoB.qaRoad.tp(x - 70), J.OUT[1]); await p.waitForTimeout(600);
    t.check('perto do vigia: Desafiar', await p.evaluate(() => AoB.qaRoad.encNear()) === 'foe:jornada1');
    await t.shot('vigia');
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(450); await t.layout('desafiar o vigia');
    await p.locator('.panel button:has-text("Lutar")').first().click(); await t.scene('combat', 8000); await p.waitForTimeout(1600); await t.shot('vigia_luta');
    await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });
    t.check('a luta do vigia termina', await fightToEnd(p, 500, true));
    await p.waitForSelector('.panel--result', { timeout: 8000 }); await p.waitForTimeout(900); await t.layout('resultado/jornada'); await t.shot('vigia_resultado');
    const rtxt = await p.evaluate(() => document.querySelector('.panel--result').textContent);
    t.check('o resultado mostra o capítulo e o próximo passo', /capítulo 2 de 4/.test(rtxt) && /Próximo/.test(rtxt), rtxt.slice(0, 200));
    t.check('o botão volta para a estrada', await p.locator('.panel--result button:has-text("Voltar à estrada")').count() === 1);
    await p.locator('.panel--result button:has-text("Voltar à estrada")').first().click(); await t.scene('road', 8000); await p.waitForTimeout(900);
    t.check('capítulo 3 da vez', await p.evaluate(() => AoB.Game.journeyOf(AoB.Run.state, 'porto').ch) === 2);
    // 3) a emboscada: escondido no mato, sai pelas costas de quem passou e vem correndo (o primeiro golpe é dele)
    const a0 = await p.evaluate(() => AoB.qaRoad.jor()[0]); t.check('o capanga está escondido', a0 && a0.ch === 2 && a0.mode === 'hide', a0);
    await p.evaluate(x => AoB.qaRoad.tp(x - 500), J.OUT[2]); await p.waitForTimeout(500);
    await p.evaluate(x => AoB.qaRoad.walk(x + 3000), J.OUT[2]); await p.waitForTimeout(1500);
    const a1 = await p.evaluate(() => AoB.qaRoad.jor()[0]); t.check('passou do mato: ele sai e vem', a1 && (a1.mode === 'alert' || a1.mode === 'charge'), a1);
    await t.shot('emboscada');
    await t.scene('combat', 9000); await p.waitForTimeout(2400); await t.shot('emboscada_luta');
    const c = await p.evaluate(() => { const B = window.__aob.combat.B; return { charged: !!(B.foeDef && B.foeDef.charged), first: B.log[0] || null, j: B.foeDef.journey }; });
    t.check('a emboscada é investida: o primeiro golpe é dele', c.charged && /^e:strike/.test(c.first || '') && c.j && c.j.ch === 2, c);
    await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });
    t.check('a luta da emboscada termina', await fightToEnd(p, 500, true));
    await p.waitForSelector('.panel--result', { timeout: 8000 }); await p.waitForTimeout(700);
    await p.locator('.panel--result button:has-text("Voltar à estrada")').first().click(); await t.scene('road', 8000); await p.waitForTimeout(900);
    t.check('capítulo 4 da vez: sem paradas na estrada, o covil marcado', await p.evaluate(() => AoB.Game.journeyOf(AoB.Run.state, 'porto').ch) === 3 && await p.evaluate(() => AoB.qaRoad.jor().length) === 0 && await p.locator('.pz-map .rd-pin--quest').count() === 1);
    // 4) o mandante espera no fundo do covil; vencido, a relíquia é dele — e não se vende
    const boss = await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.caveEnter(st, 'costa'); const b = AoB.Game.caveFoe(st, 'costa', 2); return { name: b.name, v: AoB.Data.journeys.porto.villain.name }; });
    t.check('o chefe do covil da costa é o mandante', boss.name === boss.v, boss);
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.journeyWin(st, AoB.Game.caveFoe(st, 'costa', 2)); st.world.road = null; AoB.Run.save(); window.__st = st; });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(600); await closeTips(p);
    await p.evaluate(() => AoB.Panels.shop('smith')); await p.waitForTimeout(400); await p.click('.tab:has-text("Bolsa e venda")'); await p.waitForTimeout(350);
    await t.layout('bolsa com relíquia'); await t.shot('reliquia_bolsa');
    t.check('a relíquia na bolsa, com "não se vende" no lugar do botão', await p.evaluate(() => AoB.Run.state.hero.bag.includes('c_garrafa')) && await p.locator('.chip:has-text("Relíquia: não se vende")').count() === 1);
    await p.evaluate(() => AoB.UI.closeAll()); await p.evaluate(() => AoB.Panels.board()); await p.waitForTimeout(300); await p.click('.tab:has-text("Jornada")'); await p.waitForTimeout(300);
    await t.layout('quadro/jornada feita'); await t.shot('quadro_feita');
    t.check('o Quadro marca a jornada como feita', await p.locator('.jor.is-done').count() === 1 && await p.locator('.jor__step.is-done').count() === 4);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);   // o próximo passo começa sem painel aberto
  }],
  ['chaves', async (p, t) => {
    // Covis trancados: a aba Missões da taverna, a porta trancada na estrada, a enseada de noite (luta pela senha e o cartão do
    // resultado), a porta que abre, a armadilha (ponteiro), a sentinela do Círculo de Pedras e a porta da Cripta (o nome do rei).
    await newRun(p, { level: 16, time: 22, city: 'porto', locked: true });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(700); await closeTips(p);
    await p.evaluate(() => AoB.Panels.tavern()); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'tavern'), null, { timeout: 15000 });
    await p.click('.tab:has-text("Missões")'); await p.waitForTimeout(400); await t.layout('taverna/missões'); await t.shot('taverna_missoes');
    t.check('a taverna do Porto oferece as duas missões dela (Gruta e Cripta), com etapas e o que pagam', await p.locator('.panel .jor').count() === 2 && await p.locator('.panel .jor__step').count() === 4);
    await p.locator('.panel button:has-text("Aceitar a missão")').first().click(); await p.waitForTimeout(400); await t.shot('taverna_aceita');
    t.check('aceita: a Senha da Maré na etapa 1', await p.evaluate(() => (AoB.Game.unlockOf(AoB.Run.state, 'costa') || {}).s) === 0);
    await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.board(); }); await p.waitForTimeout(350); await p.click('.tab:has-text("Jornada")'); await p.waitForTimeout(300);
    t.check('a jornada do Porto espera o covil abrir (botão travado, com o motivo)', await p.locator('.panel button[aria-disabled="true"]:has-text("Aceitar a jornada")').count() === 1);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);
    // mapa do mundo: cadeado nos covis e a legenda
    await p.keyboard.press('KeyM'); await p.waitForSelector('.wmap__cv', { timeout: 4000 }); await p.waitForTimeout(900);
    t.check('o mapa do mundo marca os covis trancados (legenda)', await p.locator('.wmap__key:has-text("Covil trancado")').count() === 1);
    await t.shot('mapa_trancado'); await p.keyboard.press('KeyM'); await p.waitForTimeout(350);
    // a estrada, de noite: a boca do covil com a grade e o cadeado
    await p.evaluate(() => { const st = AoB.Run.state; AoB.Game.startRoad(st, 'gorkhal'); st.world.road.ev = []; AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1200); await closeTips(p);
    t.check('na estrada, o covil da costa está selado', await p.evaluate(() => AoB.qaRoad.sealed().includes('costa')));
    const cx = await p.evaluate(() => AoB.Game.caveSpots('porto', 'gorkhal').find(c => c.id === 'costa').x);
    await p.evaluate(x => AoB.qaRoad.tp(x + 40), cx); await p.waitForTimeout(1300); await closeTips(p); await t.shot('covil_trancado');
    await p.evaluate(id => { AoB.qaRoad.door(id); }, 'costa'); await p.waitForTimeout(500); await t.layout('porta trancada'); await t.shot('covil_porta');
    t.check('a porta trancada diz o que falta', /enseada/i.test(await p.evaluate(() => document.querySelector('.panel').textContent)));
    await p.click('.panel button:has-text("Seguir viagem")'); await p.waitForTimeout(300);
    // a enseada: o vigia só de noite; arrancar a senha na luta
    const cove = await p.evaluate(() => AoB.qaRoad.unl().find(g => g.kind === 'cove'));
    t.check('de noite, o vigia está na enseada', !!cove && cove.fx != null, cove);
    await p.evaluate(x => AoB.qaRoad.tp(x - 20), cove.fx); await p.waitForTimeout(900); await closeTips(p);
    t.check('perto do vigia: a senha', await p.evaluate(() => AoB.qaRoad.unlNear()) === 'cove:costa'); await t.shot('enseada_noite');
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForTimeout(450); await t.layout('o vigia da enseada');
    await p.click('.panel button:has-text("Arrancar a senha")'); await t.scene('combat', 8000); await p.waitForTimeout(1500);
    await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = 1; B.p.hp = B.p.d.hpMax; });
    t.check('a luta pela senha termina', await fightToEnd(p, 500, true));
    await p.waitForSelector('.panel--result', { timeout: 8000 }); await p.waitForTimeout(900); await t.layout('resultado/senha'); await t.shot('senha_resultado');
    const rt = await p.evaluate(() => document.querySelector('.panel--result').textContent);
    t.check('o resultado mostra a missão, o que pagou e o próximo passo', /A Senha da Maré/.test(rt) && /Próximo/.test(rt), rt.slice(0, 240));
    await p.locator('.panel--result button:has-text("Voltar à estrada")').first().click(); await t.scene('road', 8000); await p.waitForTimeout(900); await closeTips(p);
    // a porta: dizer a senha (a grade cai)
    await p.evaluate(x => AoB.qaRoad.tp(x + 40), cx); await p.waitForTimeout(700);
    await p.evaluate(id => { AoB.qaRoad.door(id); }, 'costa'); await p.waitForTimeout(450);
    await p.click('.panel button:has-text("Dizer a senha")'); await p.waitForTimeout(700); await t.shot('covil_abrindo');
    await p.click('.panel button:has-text("Seguir")'); await p.waitForTimeout(500);
    t.check('a Gruta abriu: some o selo e a boca do covil volta a ser entrada', await p.evaluate(() => AoB.Game.caveUnlocked(AoB.Run.state, 'costa') && !AoB.qaRoad.sealed().includes('costa')));
    await p.waitForTimeout(800); await t.shot('covil_aberto');
    // a armadilha (missão de Sylvaneth): o ponteiro, uma tentativa; parar dentro da faixa trava a mola
    await p.evaluate(() => { const st = AoB.Run.state, G = AoB.Game; G.abandonRoad(st); st.world.city = 'sylvaneth'; st.world.time = 11; G.unlockAccept(st, 'bosque'); G.startRoad(st, 'porto'); st.world.road.ev = []; AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1100); await closeTips(p);
    const trap = await p.evaluate(() => AoB.qaRoad.unl().find(g => g.kind === 'trap'));
    t.check('a primeira armadilha está na trilha', !!trap, trap);
    await p.evaluate(x => AoB.qaRoad.tp(x - 30), trap.x); await p.waitForTimeout(800); await closeTips(p); await t.shot('armadilha_trilha');
    await p.evaluate(() => AoB.qaRoad.use()); await p.waitForSelector('.job__track', { timeout: 4000 }); await p.waitForTimeout(400); await t.layout('armadilha'); await t.shot('armadilha');
    // trava quando o ponteiro está dentro (no próprio quadro, para não depender da latência do teste)
    await p.evaluate(() => new Promise(res => { const z = document.querySelector('.job__zone'), n = document.querySelector('.job__needle'), tr = document.querySelector('.job__track'), t0 = performance.now();
      (function f() { const a = z.getBoundingClientRect(), b = n.getBoundingClientRect(), m = b.left + b.width / 2; if (m > a.left + 3 && m < a.right - 3) { tr.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return res(true); } if (performance.now() - t0 > 8000) return res(false); requestAnimationFrame(f); })(); }));
    await p.waitForTimeout(1200);
    t.check('dentro da faixa: a armadilha fica desarmada', await p.evaluate(i => AoB.Game.unlockOf(AoB.Run.state, 'bosque').got.includes(i), trap.sub));
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(300);
    // a sentinela (missão de Gorkhal): no alto da pedra, vira de tempos em tempos; o "?" enche se você se mexe na frente dela
    await p.evaluate(() => { const st = AoB.Run.state, G = AoB.Game; G.abandonRoad(st); st.hero.level = 36; st.world.city = 'gorkhal'; st.world.time = 15; G.unlockAccept(st, 'ermo'); G.startRoad(st, 'porto'); st.world.road.ev = []; AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1100); await closeTips(p);
    const sn = await p.evaluate(() => AoB.qaRoad.unl().find(g => g.kind === 'sneak'));
    t.check('o Círculo de Pedras: sentinela e dorminhoco', !!sn && sn.sleeper, sn);
    await p.evaluate(x => AoB.qaRoad.tp(x - 520), sn.x); await p.waitForTimeout(1600); await closeTips(p); await t.shot('sentinela');
    // a terceira pedra do rei fica dentro da Floresta Ancestral (as outras duas, na estrada)
    await p.evaluate(() => { const st = AoB.Run.state, G = AoB.Game; G.abandonRoad(st); st.world.city = 'porto'; G.unlockAccept(st, 'campos'); for (const k of ['costa', 'meio']) G.unlockStone(st, k); AoB.Run.save();
      AoB.Engine.go('forest', { state: st, slot: 1, at: 1300 }, { instant: true }); });
    await t.scene('forest', 8000); await p.waitForTimeout(1000); await closeTips(p);
    const fx = await p.evaluate(() => AoB.Game.unlockForestStone(AoB.Run.state).x);
    await p.evaluate(x => AoB.qaForest.tp(x - 40), fx); await p.waitForTimeout(900); await closeTips(p);
    t.check('na floresta, a pedra do rei fica ao alcance (Ler)', await p.evaluate(() => AoB.qaForest.near()) === 'ustone'); await t.shot('pedra_floresta');
    await p.evaluate(() => AoB.qaForest.use()); await p.waitForTimeout(500); await t.layout('pedra do rei');
    await p.click('.panel button:has-text("Copiar a sílaba")'); await p.waitForTimeout(700);
    t.check('a sílaba da floresta foi para o caderno (3 de 3: a etapa passa para a porta)', await p.evaluate(() => { const u = AoB.Game.unlockOf(AoB.Run.state, 'campos'); return u.got.length === 3 || u.s === 1; }));
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);
    // a Cripta: com as três sílabas no caderno, montar o nome na porta
    await p.evaluate(() => { const st = AoB.Run.state, G = AoB.Game; G.abandonRoad(st); st.world.city = 'porto'; G.startRoad(st, 'gorkhal'); st.world.road.ev = []; AoB.Run.save(); AoB.Engine.go('road', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('road', 8000); await p.waitForTimeout(1100); await closeTips(p);
    await p.evaluate(id => { AoB.qaRoad.door(id); }, 'campos'); await p.waitForSelector('.unl__slot', { timeout: 4000 }); await p.waitForTimeout(350);
    await t.layout('porta da cripta'); await t.shot('cripta_nome');
    for (const sy of ['AR', 'TA', 'MON']) await p.click(`.unl__keys button:has-text("${sy}")`);
    await p.waitForTimeout(200); await t.shot('cripta_nome_montado');
    await p.click('.panel button:has-text("Dizer o nome")'); await p.waitForTimeout(900);
    await p.click('.panel button:has-text("Seguir")'); await p.waitForTimeout(400);
    t.check('o nome certo abre a Cripta', await p.evaluate(() => AoB.Game.caveUnlocked(AoB.Run.state, 'campos')));
    await p.evaluate(() => AoB.UI.closeAll()); await p.mouse.move(1, 1); await p.waitForTimeout(200);
  }],
  ['mapa', async (p, t) => {
    // Mapa do mundo: a Terra do Meio no centro, as nuvens que saem por onde se anda, covis e jornada marcados, aberto pela tecla,
    // pelo botão do HUD, pela pausa e pelo Portão; a mesma tecla fecha.
    await newRun(p, { level: 8, time: 10, city: 'porto' });
    await p.evaluate(() => { const st = window.__st, G = AoB.Game; G.journeyAccept(st, 'porto'); G.startRoad(st, 'gorkhal'); st.world.road.ev = []; for (let i = 0; i < 150; i++) G.roadWalk(st, 150); AoB.Run.save(); });   // sem encontros: um salteador que alcança o herói abriria uma luta no meio do passo
    await go(p, 'road'); await t.scene('road', 8000); await p.waitForTimeout(1000); await closeTips(p);
    // o ponteiro vai para o canto: parado sobre um alfinete da carta, ele troca a linha de baixo pela do lugar (o passo anterior
    // termina clicando no meio da tela, e no celular o alfinete de Gorkhal cai ali)
    await p.mouse.move(1, 1);
    await p.keyboard.press('KeyM'); await p.waitForSelector('.wmap__cv', { timeout: 4000 }); await p.waitForTimeout(1700);
    await t.layout('mapa do mundo'); await t.shot('mapa');
    const m = await p.evaluate(() => {
      const cv = document.querySelector('.wmap__cv'), c = cv.getContext('2d'), d = c.getImageData(0, 0, cv.width, cv.height).data, cols = new Set();
      let n = 0, white = 0;
      for (let k = 0; k < d.length; k += 4 * 97) { cols.add((d[k] >> 4) + ',' + (d[k + 1] >> 4) + ',' + (d[k + 2] >> 4)); n++; if (d[k] > 225 && d[k + 1] > 230 && d[k + 2] > 235) white++; }
      const kinds = [...document.querySelectorAll('.wmap__pin')].map(b => b.className.split('--')[1]);
      const keys = [...document.querySelectorAll('.wmap__key canvas')].map(k => { const e = k.getContext('2d').getImageData(0, 0, k.width, k.height).data; let o = 0; for (let i = 3; i < e.length; i += 4) if (e[i] > 0) o++; return o; });
      return { cols: cols.size, cloud: white / n, keys, kinds, info: document.querySelector('.wmap__info').textContent, pct: document.querySelector('.wmap__pct').textContent };
    });
    t.check('a carta está pintada (muitas cores, não um retângulo liso)', m.cols > 40, m.cols);
    // meia viagem andada: parte da carta ainda nas nuvens (brancas), parte já de fora
    t.check('nuvens onde ainda não andou, terra onde já andou', m.cloud > 0.2 && m.cloud < 0.9, m.cloud.toFixed(2));
    // a subregião entra na legenda quando a boca dela já foi vista (meia viagem andada passa por uma)
    t.check('a legenda mostra os desenhos da carta (escudo, covil, covil limpo, jornada, subregião vista, nuvem)', (m.keys.length === 5 || m.keys.length === 6) && m.keys.every(o => o > 40), m.keys);
    t.check('marcas: 4 cidades, o herói, a floresta, o covil visto e a jornada', m.kinds.filter(k => k === 'city').length === 4 && m.kinds.includes('hero') && m.kinds.includes('forest') && m.kinds.includes('cave') && m.kinds.includes('journey'), m.kinds);
    t.check('a linha de baixo diz onde o herói está', /Na estrada de Porto Helênico para Fortaleza de Gorkhal/.test(m.info) && /Falta/.test(m.info), m.info);
    t.check('a parte andada aparece em números', /^\d+% das estradas andadas$/.test(m.pct.trim()), m.pct);
    await p.locator('.wmap__pin--city').nth(2).focus(); await p.waitForTimeout(250);
    const inf2 = await p.evaluate(() => document.querySelector('.wmap__info').textContent); t.check('marca com foco: a linha diz o que é', /Kharzum|Sylvaneth|Gorkhal|Porto/.test(inf2) && inf2 !== m.info, inf2);
    await p.keyboard.press('KeyM'); await p.waitForTimeout(350);
    t.check('a mesma tecla fecha o mapa', await p.evaluate(() => !document.querySelector('.wmap__cv') && AoB.UI.stack.length === 0));
    // pela pausa
    await p.keyboard.press('Escape'); await p.waitForTimeout(350); await p.click('.panel button:has-text("Mapa do mundo")'); await p.waitForSelector('.wmap__cv', { timeout: 4000 }); await p.waitForTimeout(400);
    t.check('a pausa abre o mapa', await p.evaluate(() => AoB.UI.top() && AoB.UI.top().id === 'worldmap'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(350);
    t.check('Voltar fecha o mapa', await p.evaluate(() => AoB.UI.stack.length === 0));
    // na praça: o botão do HUD e o Portão
    await p.evaluate(() => { const st = AoB.Run.state; st.world.road = null; AoB.Run.save(); window.__st = st; });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(800); await closeTips(p);
    await p.locator('.pz-mapbtn').click(); await p.waitForSelector('.wmap__cv', { timeout: 4000 }); await p.waitForTimeout(700); await t.shot('mapa_praca');
    t.check('na praça o herói está na cidade', /Em Porto Helênico/.test(await p.evaluate(() => document.querySelector('.wmap__info').textContent)));
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(250);
    await p.evaluate(() => AoB.Panels.gate()); await p.waitForTimeout(400); await p.click('.panel button:has-text("Ver o mapa do mundo")'); await p.waitForSelector('.wmap__cv', { timeout: 4000 }); await p.waitForTimeout(400);
    t.check('o Portão abre o mapa (e se fecha)', await p.evaluate(() => AoB.UI.stack.length === 1 && AoB.UI.top().id === 'worldmap'));
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);   // o próximo passo começa sem painel aberto
  }],
  ['pecas', async (p, t) => {
    // os 10 espaços: o boneco mostra as peças, a bolsa veste uma peça nova, e na luta o botão Arremessar lança e conta o que resta
    await newRun(p, { level: 12, equip: { hands: 'lu_esgrima_2', legs: 'gr_calcas_2', feet: 'bo_sandalias_2', ranged: 'ar_rede_2', ring: 'an_eco' }, bag: ['lu_manoplas_2', 'ar_dardos_2', 'w_spear_3'] });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.sheet('gear')); await p.waitForTimeout(500); await t.layout('inventário 11 espaços'); await t.shot('inventario');
    t.check('11 espaços no boneco (com a Secundária)', await p.locator('.inv-slot[data-slot]').count() === 11);
    // armas com o próprio desenho (src/render/weapons.js) no boneco e na bolsa; luvas e dardos seguem com o ícone de linha
    const art = await p.evaluate(() => { const ok = im => !!im && im.complete && im.naturalWidth >= 96; const k = 'b' + AoB.Run.state.hero.bag.indexOf('w_spear_3');
      return { slot: ok(document.querySelector('.inv-slot[data-slot="weapon"] img.ico--art')), bag: ok(document.querySelector(`.inv-cell[data-k="${k}"] img.ico--art`)),
        hands: !document.querySelector('.inv-slot[data-slot="hands"] img') && !!document.querySelector('.inv-slot[data-slot="hands"] svg') }; });
    t.check('arma no boneco e lança na bolsa com o próprio desenho (luvas com ícone)', art.slot && art.bag && art.hands, art);
    const k = await p.evaluate(() => 'b' + AoB.Run.state.hero.bag.indexOf('lu_manoplas_2'));
    await p.locator(`.inv-cell[data-k="${k}"]`).dblclick(); await p.waitForTimeout(400);
    t.check('dois cliques vestem as manoplas', await p.evaluate(() => AoB.Run.state.hero.equipment.hands) === 'lu_manoplas_2');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await go(p, 'combat', "G.quickDuels(window.__st)[1]"); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p);
    await p.waitForFunction(() => __aob.combat && __aob.combat.phase === 'input', null, { timeout: 15000 }); await p.waitForTimeout(200);   // a barra nasce na vez do jogador
    t.check('botão Arremessar na barra', await p.locator('.act:has-text("Arremessar")').count() === 1, await p.locator('.act').count());
    for (let i = 0; i < 8; i++) {      // chega na distância da rede (1–3) e arremessa pela tecla/botão
      const s = await p.evaluate(() => { const c = __aob.combat, B = c.B; return { phase: c.phase, ok: __aob.Game.Combat.throwLegal(B, B.p).ok, d: __aob.Game.Combat.dist(B) }; });
      if (s.phase !== 'input') { await p.waitForTimeout(80); i--; continue; }
      if (s.ok) break; await p.keyboard.press(s.d > 3 ? 'KeyD' : 'KeyA'); await p.waitForTimeout(150);
    }
    const before = await p.evaluate(() => __aob.combat.B.p.throws);
    await p.locator('.act:has-text("Arremessar")').click(); await p.waitForTimeout(420); await t.shot('arremesso');
    await p.waitForFunction(() => __aob.combat.phase === 'input' || __aob.combat.B.over, null, { timeout: 15000 });
    t.check('arremessar gasta um', await p.evaluate(() => __aob.combat.B.p.throws) === before - 1);
    t.check('luta com peças termina', await fightToEnd(p));
  }],
  ['secundaria', async (p, t) => {
    // a arma secundária (#116): besta para as costas pela bolsa, "Trocar de mão" só quando a da mão também cabe nas costas,
    // e na luta o botão Trocar (tecla Q) gasta a vez e vira Atirar com os virotes contados
    const btns = () => p.evaluate(() => [...document.querySelectorAll('.inv__acts button')].map(b => b.textContent.trim() + (b.disabled || b.getAttribute('aria-disabled') === 'true' ? '·off' : '')));
    await newRun(p, { level: 12, bag: ['w_xbow_2', 'w_bow_1'] });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    await p.evaluate(() => AoB.Panels.sheet('gear')); await p.waitForTimeout(500);
    t.check('espaço Secundária no boneco', await p.locator('.inv-slot[data-slot="alt"]').count() === 1);
    const kx = await p.evaluate(() => 'b' + AoB.Run.state.hero.bag.indexOf('w_xbow_2'));
    await p.locator(`.inv-cell[data-k="${kx}"]`).click(); await p.waitForTimeout(300);
    t.check('besta na bolsa: Vestir e Nas costas', (await btns()).includes('Vestir') && (await btns()).includes('Nas costas'), await btns());
    await p.locator('.inv__acts button:has-text("Nas costas")').click(); await p.waitForTimeout(400);
    t.check('Nas costas: a besta vai para a secundária', await p.evaluate(() => AoB.Run.state.hero.equipment.alt) === 'w_xbow_2');
    await p.locator('.inv-slot[data-slot="alt"]').click(); await p.waitForTimeout(300);
    await t.layout('inventário/secundária'); await t.shot('secundaria_inventario');
    t.check('Trocar de mão fechado com espada na mão (espada não vai às costas)', (await btns()).includes('Trocar de mão·off'), await btns());
    const kb = await p.evaluate(() => 'b' + AoB.Run.state.hero.bag.indexOf('w_bow_1'));
    await p.locator(`.inv-cell[data-k="${kb}"]`).dblclick(); await p.waitForTimeout(400);
    await p.locator('.inv-slot[data-slot="alt"]').click(); await p.waitForTimeout(300);
    await p.locator('.inv__acts button:has-text("Trocar de mão")').click(); await p.waitForTimeout(400);
    t.check('Trocar de mão: besta na mão, arco nas costas', await p.evaluate(() => { const e = AoB.Run.state.hero.equipment; return e.weapon === 'w_xbow_2' && e.alt === 'w_bow_1'; }));
    // de volta: espada na mão e besta nas costas, para a luta
    await p.evaluate(() => { const h = AoB.Run.state.hero; h.equipment.weapon = 'w_sword_2'; h.equipment.alt = 'w_xbow_2'; AoB.UI.closeAll(); });
    await go(p, 'combat', "G.quickDuels(window.__st)[1]"); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p);
    await p.waitForFunction(() => __aob.combat && __aob.combat.phase === 'input', null, { timeout: 15000 }); await p.waitForTimeout(200);
    t.check('botão Trocar na barra, dizendo Besta e os virotes', await p.locator('.act:has-text("Trocar"):has-text("Besta")').count() === 1);
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(500); await t.shot('secundaria_troca');
    await p.waitForFunction(() => __aob.combat.phase === 'input' || __aob.combat.B.over, null, { timeout: 15000 }); await p.waitForTimeout(200);
    t.check('Q troca (gasta a vez): besta na mão e o golpe vira Atirar', await p.evaluate(() => { const B = __aob.combat.B; return B.p.d.W.cls === 'xbow'; }) && await p.locator('.act:has-text("Atirar")').count() === 1);
    await closeTips(p); await t.layout('luta/besta na mão');
    t.check('luta com a besta termina', await fightToEnd(p));
  }],
  ['basicos', async (p, t) => {
    // feitiços básicos (#117): um botão na barra abre os três; Z, X e C lançam direto. Barra cheia: 6 técnicas, arremesso e troca
    const phaseIn = () => p.waitForFunction(() => __aob.combat && (__aob.combat.phase === 'input' || __aob.combat.B.over), null, { timeout: 20000 });
    const B = f => p.evaluate(f);
    await newRun(p, { level: 30, spells: ['power_strike', 'feint', 'bash', 'warcry', 'fireball', 'mend'], equip: { alt: 'w_bow_2', ranged: 'ar_rede_1' } });
    await go(p, 'combat', "G.quickDuels(window.__st)[1]"); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p); await phaseIn(); await p.waitForTimeout(200);
    await B(() => { const B = __aob.combat.B; B.e.hp = B.e.d.hpMax = 9999; B.p.hp = B.p.d.hpMax = 9999; B.e.basics = []; B.e.skills = []; });
    t.check('botão Feitiços na barra, num grupo próprio', await p.locator('.cb-grp:has(.cb-grp__t:text-is("Feitiços")) .act').count() === 1);
    const fit = await p.evaluate(() => { const r = document.querySelector('.cb-bar').getBoundingClientRect(), a = [...document.querySelectorAll('.cb-bar .act')].map(b => b.getBoundingClientRect()); return { l: r.left, r: r.right, h: r.height, w: innerWidth, H: innerHeight, out: a.filter(q => q.left < -1 || q.right > innerWidth + 1).length, rows: new Set(a.map(q => Math.round(q.bottom / 20))).size }; });
    t.check('barra cheia cabe na tela, sem botão cortado', fit.out === 0 && fit.l >= -1 && fit.r <= fit.w + 1 && fit.h < fit.H * 0.37, fit);
    await t.shot('basicos_barra');
    await p.locator('.act:has-text("Feitiços")').click(); await p.waitForTimeout(400);
    t.check('a janela mostra Fuga, Salto e Recarregar', await p.locator('[data-spell]').count() === 3, await p.locator('[data-spell]').allInnerTexts());
    await t.layout('feitiços básicos'); await t.shot('basicos_janela');
    await B(() => { const B = __aob.combat.B; B.p.pos = 4; B.e.pos = 5; B.p.mp = B.p.d.mpMax; });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); await phaseIn();
    await p.keyboard.press('KeyZ'); await p.waitForTimeout(550); await t.shot('basicos_fuga'); await phaseIn(); await p.waitForTimeout(200);
    t.check('Z foge para a ponta e gasta a vez', await B(() => __aob.combat.B.log.includes('p:skill:fuga')), await B(() => __aob.combat.B.log.slice(-4)));
    // encurralado (o herói acabou de fugir para a ponta, de verdade), a Fuga joga o oponente para trás. O boneco dele parte de um lugar
    // falso (-999): só a cena pode trazê-lo de volta.
    // Atordoado, o rival não anda depois; e sem "Pé firme", que alguns sorteados têm e recusa o empurrão (o verify.js cobre)
    await B(() => { const C = __aob.combat, B = C.B; B.e.pos = 2; B.p.mp = B.p.d.mpMax; B.p.cd = {}; B.p.status = {}; B.e.status = { stun: { turns: 1 } }; B.e.d.m.noPull = 0; C.pu.e.x = C.pu.e.px = C.pu.e.tx = -999; });
    await p.keyboard.press('KeyZ'); await p.waitForTimeout(550); await t.shot('basicos_empurra'); await phaseIn(); await p.waitForTimeout(400);
    const push = await B(() => ({ pos: __aob.combat.B.e.pos, x: __aob.combat.pu.e.x, hero: __aob.combat.B.p.pos, hx: __aob.combat.pu.p.x, log: __aob.combat.B.log.slice(-3) }));
    t.check('Fuga encurralado: o rival é jogado a 5 casas, e o boneco vai junto', push.pos === 5 && push.x > 0 && push.hero === 0 && push.hx < push.x, push);
    await B(() => { const B = __aob.combat.B; B.p.pos = 1; B.e.pos = 8; B.p.mp = B.p.d.mpMax; B.p.cd = {}; B.p.status = {}; });
    await p.keyboard.press('KeyX'); await p.waitForTimeout(550); await t.shot('basicos_salto'); await phaseIn(); await p.waitForTimeout(200);
    t.check('X salta para colar no rival', await B(() => __aob.combat.B.log.includes('p:skill:salto')));
    // Recarregar pelo botão da janela, com a aljava seca
    await B(() => { const B = __aob.combat.B; B.p.mp = B.p.d.mpMax; B.p.cd = {}; B.p.status = {}; B.p.ammo = { w: B.p.ammo.w, a: 0 }; });
    await p.locator('.act:has-text("Feitiços")').click(); await p.waitForTimeout(400);
    await p.locator('[data-spell="recarregar"]').click(); await p.waitForTimeout(550); await phaseIn(); await p.waitForTimeout(200);
    t.check('Recarregar enche as flechas das costas', await B(() => __aob.combat.B.p.ammo.a === 10), await B(() => __aob.combat.B.p.ammo));
    await closeTips(p); t.check('luta termina', await fightToEnd(p, 500, true));
  }],
  ['desafios', async (p, t) => {
    // Palco dos Mascarados e apostas do Recife: as duas janelas mostram quem é o rival antes da luta (já quebraram as duas com um nome
    // não declarado, e nenhum passo as abria)
    const abre = (id, kind) => p.evaluate(async ([id, kind]) => {
      const st = window.__st, errs = [], on = e => errs.push(String(e.reason)); addEventListener('unhandledrejection', on); AoB.UI.closeAll();
      try { AoB.RegionUI.use({ state: st, id, say: () => {}, after: x => x, refresh: () => {}, fight: () => {}, setLook: () => {}, hero: null }, { kind }); } catch (e) { errs.push(String(e)); }
      await new Promise(r => setTimeout(r, 600)); removeEventListener('unhandledrejection', on);
      return { errs, leitura: document.querySelectorAll('.panel .foe-read').length };
    }, [id, kind]);
    await newRun(p, { level: 20 }); await p.evaluate(() => { window.__st.hero.gold = 5000; AoB.Game.maskSet(window.__st, 'touro'); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    const a = await abre('mascaras', 'stage'); await t.layout('palco'); await t.shot('desafio_palco');
    t.check('Palco dos Mascarados: o desafio abre e mostra o rival', !a.errs.length && a.leitura === 1, a);
    const b = await abre('recife', 'wager'); await t.layout('apostas'); await t.shot('desafio_apostas');
    t.check('Apostas do Recife: os três capitães aparecem', !b.errs.length && b.leitura === 3, b);
    await p.evaluate(() => AoB.UI.closeAll());
  }],
  ['altar', async (p, t) => {
    // "Calor Sem Fim" (#157): com o pedido aceito, de dia, falar com um peregrino oferece o duelo; vencer conta
    await newRun(p, { level: 30, time: 14 }); await p.evaluate(() => { AoB.Game.cqAccept(window.__st, 'so_calor'); AoB.Save.write(1, window.__st); });
    await p.evaluate(() => { const st = window.__st; AoB.Game.startRoad(st, 'gorkhal'); AoB.Engine.go('region', { state: st, slot: 1, id: 'sol' }, { instant: true }); });
    await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p);
    const who = await p.evaluate(() => AoB.qaRegion.folk()[0]);
    await p.evaluate(x => AoB.qaRegion.tp(x), who.x); await p.waitForTimeout(500); await closeTips(p);
    t.check('o peregrino fica ao alcance', await p.evaluate(() => AoB.qaRegion.near()) === 'folk', who);
    await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(600); await t.layout('altar/duelo'); await t.shot('altar_duelo');
    t.check('o desafio abre, com o rival à mostra', await p.locator('.panel .foe-read').count() === 1);
    await p.locator('.panel button:has-text("Lutar")').click(); await t.scene('combat', 8000); await p.waitForTimeout(1600); await closeTips(p);
    t.check('a luta no Altar termina em vitória', await fightToEnd(p, 500, true));
    const contou = await p.waitForFunction(() => AoB.Game.cqOf(AoB.Run.state, 'so_calor').p === 1, null, { timeout: 12000 }).then(() => true, () => false);    // conta quando a tela do resultado abre
    t.check('a vitória conta para o pedido (1 de 2)', contou);
  }],
  ['runas', async (p, t) => {
    // Forja de Kharzum: aba só lá, minijogo de 3 batidas (mira por ?qa=1, bate pelo botão e pela tecla), runa gravada e paga
    await newRun(p, { level: 12, mats: { ferro_estrela: 4, seiva: 4 } });
    await p.evaluate(() => { const st = window.__st; st.world.city = 'kharzum'; st.hero.gold = 3000; AoB.Save.write(1, st); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.shop('smith')); await p.waitForTimeout(400);
    await p.click('.panel .tab:has-text("Forja rúnica")'); await p.waitForTimeout(400); await t.layout('forja rúnica'); await t.shot('forja');
    await p.click('.ench-card[data-rune="cerco"] .btn'); await p.waitForTimeout(400); await t.layout('minijogo do martelo'); await t.shot('forja_martelo');
    for (let k = 0; k < 3; k++) {     // miolo, borda do ponto, miolo pela tecla (o botão está com o foco)
      if (k === 2) { await p.evaluate(() => { const q = AoB.Forge._qa; q.aim(q.zone()); }); await p.keyboard.press('Space'); }
      else await p.evaluate(k => { const q = AoB.Forge._qa; q.aim(q.zone() + (k === 1 ? AoB.Forge.ZONE[k] * 0.4 : 0)); document.querySelector('.forge__strike').click(); }, k);
      await p.waitForTimeout(150);
    }
    t.check('batidas 2·1·2', JSON.stringify(await p.evaluate(() => AoB.Forge._qa.hits)) === '[2,1,2]', await p.evaluate(() => AoB.Forge._qa.hits));
    await p.waitForTimeout(400); await t.layout('resultado da forja'); await t.shot('forja_grau');
    await p.click('.forge .btn:has-text("Pronto")'); await p.waitForTimeout(300);
    const h1 = await p.evaluate(() => { const h = AoB.Run.state.hero; return { r: h.runes[h.equipment.body], gold: h.gold, fe: h.mats.ferro_estrela }; });
    t.check('Cerco grau III na armadura', h1.r && h1.r.id === 'cerco' && h1.r.g === 2, JSON.stringify(h1)); t.check('forja cobrou ouro e ferro', h1.gold < 3000 && h1.fe < 4, JSON.stringify(h1));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // Ateliê de Sylvaneth: sem sorteio, grau I na arma
    await p.evaluate(() => { const st = AoB.Run.state; st.world.city = 'sylvaneth'; });
    await p.evaluate(() => AoB.Panels.shop('arcane')); await p.waitForTimeout(400);
    await p.click('.panel .tab:has-text("Ateliê")'); await p.waitForTimeout(400); await t.layout('ateliê'); await t.shot('atelie');
    await p.click('.ench-card[data-rune="canto"] .btn'); await p.waitForTimeout(900); await t.layout('broto do ateliê');
    await p.click('.forge .btn:has-text("Pronto")'); await p.waitForTimeout(300);
    t.check('Canto grau I na arma', await p.evaluate(() => { const h = AoB.Run.state.hero, r = h.runes[h.equipment.weapon]; return !!r && r.id === 'canto' && r.g === 0; }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => AoB.Panels.sheet('gear')); await p.waitForTimeout(500);
    t.check('pontinhos de runa no boneco', await p.locator('.inv-slot .inv-rune').count() === 2);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // luta contra um rival com runas: os efeitos novos passam pela cena sem erro
    await go(p, 'combat', "Object.assign(G.quickDuels(window.__st)[1], { runes: [{ id: 'espinheiro', g: 2 }, { id: 'orvalho', g: 2 }, { id: 'mente', g: 1 }] })"); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p);
    t.check('luta com runas termina', await fightToEnd(p));
  }],
  ['rito', async (p, t) => {
    await newRun(p, { level: 10, time: 22, mats: { ess_vamp: 9 } });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.shop('arcane')); await p.waitForTimeout(400);
    await p.click('.panel .tab:has-text("Linhagens")'); await p.waitForTimeout(400); await t.layout('linhagens'); await t.shot('linhagens');
    await p.click('.lin-card .btn:has-text("Ritual de Sangue")'); await p.waitForTimeout(500); await t.layout('confirmar rito');
    await p.click('.panel button:has-text("Começar")'); await t.scene('combat', 10000); await p.waitForTimeout(1800); await closeTips(p); await t.shot('rito');
    t.check('o guardião é o Conde', await p.evaluate(() => __aob.combat.B.e.name) === 'Conde Valdric');
    t.check('o rito do Sangue é na cripta', await p.evaluate(() => AoB.Game.riteFoe(window.__st || AoB.Run.state, 'sangue').place) === 'crypt');
  }],
  ['cova', async (p, t) => {
    // árvore própria do Morto-Vivo (Ficha → Linhagem): Pontos de Cova, rede 5 × 3, coroa fechada com o motivo, aprender e Reenterrar
    await newRun(p, { level: 40, time: 22, mats: { terra_cova: 6 } });    // o rito gasta 3; sobram 3 para Reenterrar (custa 2)
    await p.evaluate(() => { const G = AoB.Game, st = window.__st, h = st.hero; h.lineage = 'sangue'; h.linPoints = 3; G.grantSub(st, 'zumbi');
      h.king = Object.assign(h.king || {}, { beaten: true });    // árvore inteira (a meia árvore sem a bênção do Rei tem o passo 'rei')
      for (const id of ['zb_1', 'zb_gemido', 'zb_3', 'zb_braco', 'zb_fingir']) G.learnLinNode(h, id); AoB.Save.write(1, st); AoB.Run.set(st, 1); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.sheet('lin')); await p.waitForTimeout(500);
    t.check('rede do Morto-Vivo: 13 nós, 3 coroas', await p.locator('.lin-web--wide .lin-node').count() === 13 && await p.locator('.lin-web--wide .lin-node.is-crown').count() === 3);
    t.check('Pontos de Cova à mostra (2 de 9 no nível 40)', /2 de 9 Pontos de Cova/.test(await p.locator('.lin-own').innerText()));
    await p.locator('.lin-web--wide .lin-node:has-text("Peste Andante")').click(); await p.waitForTimeout(300);
    t.check('coroa fechada diz quanto falta', /pede 12 pontos gastos/.test(await p.locator('.lin-sub .lin-detail').innerText()));
    await t.layout('arvore do morto'); await p.locator('.lin-sub .lin-web').scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await t.shot('cova_arvore');
    await p.locator('.lin-web--wide .lin-node:has-text("Estouro")').click(); await p.waitForTimeout(300);
    await p.locator('.lin-sub .lin-detail .btn:has-text("Aprender")').click(); await p.waitForTimeout(500);
    t.check('aprender gasta Pontos de Cova (0 de 9) e o Estouro fica aprendido', /0 de 9/.test(await p.locator('.lin-own').innerText()) && await p.evaluate(() => AoB.Run.state.hero.linNodes.includes('zb_estouro')));
    await p.locator('.lin-own .btn:has-text("Reenterrar")').click(); await p.waitForTimeout(400); await t.layout('confirmar reenterrar');
    await p.click('.panel button:has-text("Reenterrar") >> nth=-1'); await p.waitForTimeout(500);
    t.check('Reenterrar: 9 de 9 livres e 1 Terra de Cova sobrando', /9 de 9/.test(await p.locator('.lin-own').innerText()) && await p.evaluate(() => AoB.Run.state.hero.mats.terra_cova === 1));
    await p.locator('.lin-sub .lin-web').scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await t.shot('cova_reenterrada');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    // uma luta de zumbi de verdade: o herói joga pela IA (Gemido puxa, Estouro colhe, Horda morde) e a cena desenha cada um sem erro
    await p.evaluate(() => { const G = AoB.Game, h = window.__st.hero; for (const id of ['zb_1', 'zb_gemido', 'zb_2', 'zb_horda', 'zb_3', 'zb_braco', 'zb_fingir', 'zb_estouro']) G.learnLinNode(h, id);
      h.loadout = ['z_moan', 'z_burst', 'z_horde', 'z_bite', 'z_grasp', 'z_feign']; AoB.Save.write(1, window.__st); });
    await go(p, 'combat', 'G.quickDuels(window.__st)[1]'); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p);
    const used = new Set(); let over = false;
    for (let i = 0; i < 1500 && !over; i++) {
      const s = await p.evaluate(() => { const c = window.__aob && __aob.combat; if (!c || c.B.over) return { over: true }; if (c.phase !== 'input') return {}; c.B.p.mp = c.B.p.d.mpMax;
        const a = AoB.Game.AI.choose(c.B, Object.assign(c.B.p, { ai: 'duelista' })); c.act(a); return { id: a.id || a.type }; });
      if (s.over) over = true; else if (s.id) used.add(s.id); await p.waitForTimeout(s.id ? 120 : 60); if (i % 20 === 19) await closeTips(p);
    }
    t.check('luta de zumbi termina e usa técnicas do Morto-Vivo (' + [...used].filter(x => /^z_/.test(x)).join(', ') + ')', over && [...used].filter(x => /^z_/.test(x)).length >= 2);
  }],
  ['provas', async (p, t) => {
    // Gorkhal: aba Provas do Fosso no Mestre de Estilos; desafia o Mestre do Punho (sem magia), a regra fica no topo, joga até o fim
    await newRun(p, { level: 10, origin: 'orc', style: 'colosso', city: 'gorkhal', renown: 140, spells: ['fireball', 'power_strike'], trials: { done: ['armas'], owned: ['armas'], marks: ['armas'] } });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900);
    await p.evaluate(() => AoB.Panels.school()); await p.waitForTimeout(450); await t.layout('provas'); await t.shot('provas');
    t.check('seis mestres na aba', await p.locator('.panel .trial').count() === 6);
    t.check('Fosso trancado', await p.locator('.panel .trial').last().locator('.btn[aria-disabled], .btn[disabled]').count() >= 1);
    await p.locator('.panel .trial').first().locator('.btn:has-text("Desafiar")').click(); await p.waitForTimeout(400); await t.layout('confirmar prova');
    await p.click('.panel button:has-text("Entrar no Fosso")'); await t.scene('combat', 10000); await p.waitForTimeout(1800); await closeTips(p);
    await p.waitForFunction(() => __aob.combat && __aob.combat.phase === 'input', null, { timeout: 15000 }); await p.waitForTimeout(300); await t.shot('prova_luta');
    t.check('regra da prova escrita no topo', /Sem magia/.test(await p.locator('.cb-trial').textContent()));
    t.check('Bola de Fogo travada pela prova', await p.evaluate(() => { const B = __aob.combat.B, o = __aob.Game.Combat.options(B, B.p).find(x => x.id === 'fireball'); return o && !o.ok && /Prova/.test(o.why); }));
    t.check('prova termina', await fightToEnd(p)); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'result'), null, { timeout: 15000 }); await p.waitForTimeout(2600);
    await t.layout('resultado da prova'); await t.shot('prova_resultado');
    const won = await p.evaluate(() => AoB.Run.state.hero.trials.done.includes('punho'));
    const btns = await p.$$eval('.panel button', x => x.map(y => y.textContent.trim()));
    t.check(won ? 'marca do punho no resultado' : 'botão tentar de novo na prova', won ? await p.locator('.panel .res__drop:has-text("Marca do Punho")').count() === 1 : btns.some(x => /tentar de novo/i.test(x)), btns);
    await p.locator('.panel .btn--primary:visible').last().click(); await t.scene('plaza', 15000); await p.waitForTimeout(1200);
    // ficha: aba Fama (faixa, o que cada cidade admira, marcas)
    await p.evaluate(() => AoB.Panels.sheet('fame')); await p.waitForTimeout(450); await t.layout('ficha/fama'); await t.shot('fama');
    t.check('aba Fama com as 4 cidades', await p.locator('.panel .card:has-text("admira"), .panel .card .item__name').count() >= 4);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }],
  ['pedidos', async (p, t) => {
    // Pedidos das cidades e subregiões (src/game/cityquests.js): o sinal na praça, a conversa, a aba da taverna, a Ficha,
    // a figura de uma subregião e o "só com os mortos" da Necrópole.
    await newRun(p, { level: 6, time: 10, city: 'porto' });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    t.check('o Nicandro tem o sinal "!" (pedido novo)', await p.evaluate(() => AoB.CQ.mark(AoB.Run.state, 'porto', 'tavern')) === '!');
    await p.evaluate(() => AoB.CQ.talk(AoB.Run.state, 'porto', 'tavern', { name: 'Nicandro' })); await p.waitForTimeout(450);
    await t.layout('conversa dos pedidos'); await t.shot('pedido_conversa');
    await p.locator('.panel .cq button:has-text("Aceitar")').first().click(); await p.waitForTimeout(400);
    t.check('aceitar põe o pedido na etapa 1', await p.evaluate(() => (AoB.Game.cqOf(AoB.Run.state, 'po_beco') || {}).s) === 0);
    await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.tavern(); }); await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'tavern'), null, { timeout: 15000 });
    await p.click('.tab:has-text("Pedidos")'); await p.waitForTimeout(400); await t.layout('taverna/pedidos'); await t.shot('taverna_pedidos');
    t.check('a aba Pedidos lista os 10 do Porto', await p.locator('.panel .jor.cq').count() === 10);
    t.check('as abas da taverna cabem na janela (nenhuma escondida)', await p.evaluate(() => { const b = document.querySelector('.panel .tabs'); return b.scrollWidth <= b.clientWidth + 1; }));
    await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.sheet('cq'); }); await p.waitForTimeout(450); await t.layout('ficha/pedidos'); await t.shot('ficha_pedidos');
    t.check('a Ficha mostra os 14 lugares', await p.locator('.panel .cq-grid__cell').count() === 14);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);
    // subregião: a Feira (Dona Ágata) e a Necrópole (vivo: ela não fala)
    for (const [id, dead] of [['feira', false], ['necropole', true]]) {
      await p.evaluate(id => { const st = AoB.Run.state; st.hero.level = 30; AoB.Game.startRoad(st, 'gorkhal'); AoB.Engine.go('region', { state: st, slot: 1, id }, { instant: true }); }, id);
      await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p);
      await p.evaluate(() => AoB.qaRegion.tp(470)); await p.waitForTimeout(700); await closeTips(p);
      t.check(`${id}: a figura dos pedidos fica ao alcance logo depois da entrada`, await p.evaluate(() => AoB.qaRegion.near()) === 'keeper');
      await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(500);
      if (dead) t.check('Necrópole: vivo, o Velho Ossário vira o rosto (sem janela)', await p.evaluate(() => !AoB.UI.stack.some(s => s.id === 'cq-talk')));
      else { await t.layout('feira/dona ágata'); await t.shot('feira_pedidos'); t.check('Feira: a conversa mostra os pedidos dela', await p.locator('.panel .jor.cq').count() >= 8); }
      await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(200);
    }
  }],
  ['ferramentas', async (p, t) => {
    // Os 10 itens das subregiões (src/game/regiontools.js): cada tela onde um deles é comprado ou usado, a revista no portão e o tiro.
    await newRun(p, { level: 22, time: 11, city: 'porto', mats: { presa: 2, seiva: 1, po_fada: 1 } });
    const AoB_MOON = await p.evaluate(() => AoB.Game.MOON_LEN);
    const click = re => p.evaluate(re => { const b = [...document.querySelectorAll('.panel button')].find(x => new RegExp(re).test(x.textContent.trim()) && !x.disabled); if (b) b.click(); return !!b; }, re);
    const reg = async (id, x, prep) => {
      await p.evaluate(([id, prep]) => { const st = window.__st, G = AoB.Game; st.hero.gold = 9000; st.world.time = 11; st.world.weather = 'clear'; G.startRoad(st, 'gorkhal'); new Function('st', 'G', prep || '')(st, G);
        AoB.UI.closeAll(); AoB.Engine.go('region', { state: st, slot: 1, id }, { instant: true }); }, [id, prep]);
      await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p); await p.evaluate(() => AoB.UI.closeAll());
      await p.evaluate(x => AoB.qaRegion.tp(x), x); await p.waitForTimeout(700); await closeTips(p); await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(500);
    };
    // Feira: a Balança mostra a faixa do mínimo escondido
    await reg('feira', 1400, `G.toolAdd(st.hero, 'balanca');`); await click('^Placa'); await p.waitForTimeout(400);
    t.check('Feira: a pechincha tem o botão da Balança', await click('Balança no balcão')); await p.waitForTimeout(350);
    t.check('Feira: com a Balança, a faixa e o "ponteiro treme entre X e Y" aparecem', await p.evaluate(() => { const b = document.querySelector('.haggle__band'), r = document.querySelector('.haggle__scale'); return !!b && !b.hidden && !!r && !r.hidden && /treme entre/.test(r.textContent); }));
    await t.layout('feira/balança'); await t.shot('ferr_balanca');
    // Vale dos Uivos: a Anciã vende o Calendário; ele gira a lua um dia
    await reg('uivos', 800); await t.layout('uivos/anciã'); t.check('Uivos: a Anciã vende o Calendário (ouro + 2 presas)', await click('Presa'));
    await p.waitForTimeout(600); const moon = () => p.evaluate(() => AoB.Run.state.world.moonShift | 0), m0 = await moon();
    t.check('Uivos: "Adiantar" anda a lua um dia', await click('^Adiantar') && await moon() === (m0 + 1) % AoB_MOON); await p.waitForTimeout(500);
    await t.layout('uivos/calendário'); await t.shot('ferr_calendario');
    // Bosque dos Cogumelos: a fada troca a Ampulheta de Esporos por Pó de Fada
    await reg('cogumelos', 3100); await t.layout('cogumelos/fada'); await t.shot('ferr_fada');
    t.check('Cogumelos: a fada troca a Ampulheta por Pó de Fada', await click('Pós? de Fada$') && await p.evaluate(() => AoB.Game.toolN(AoB.Run.state.hero, 'ampulheta') === 1));
    // Mosteiro: o copista do Salão do Silêncio (depois de meditar)
    await reg('mosteiro', 1600, `G.regionKeep(st, 'mosteiro').med = 2;`); await t.layout('mosteiro/salão'); await t.shot('ferr_copista');
    t.check('Mosteiro: o copista vende o Pergaminho do Abade', await p.locator('.panel :text("Pergaminho do Abade")').count() > 0);
    // Desterrados: o Receptador esfria a mercadoria quente
    await reg('desterrados', 2500, `st.hero.bag.push('w_axe_2', 'w_dagger_1'); st.hero.hot = [{ id: 'w_axe_2', d: st.world.day + 2 }, { id: 'w_dagger_1', d: st.world.day }];`);
    await t.layout('desterrados/receptador'); await t.shot('ferr_receptador');
    t.check('Receptador: esfriar tira a peça da lista quente', await p.evaluate(() => { const b = [...document.querySelectorAll('.panel button')].find(x => x.querySelector('svg') && /^[\d.]+$/.test(x.textContent.trim()) && x.closest('.item')); if (!b) return false; b.click(); return AoB.Game.hotList(AoB.Run.state).length === 1; }));
    await p.evaluate(() => AoB.UI.closeAll());
    // Inventário: as ferramentas aparecem (no celular, no painel de detalhe) e cabem na janela
    await p.evaluate(() => { const st = AoB.Run.state, G = AoB.Game; for (const k of ['mortalha', 'caixa_gelo', 'pergaminho', 'saco']) G.toolAdd(st.hero, k); st.hero.equipment.ranged = 'xa_pederneira'; AoB.Panels.sheet('gear'); });
    await p.waitForTimeout(700); await t.layout('inventário/ferramentas'); await t.shot('ferr_inventario');
    t.check('Inventário: os ícones das ferramentas aparecem dentro da janela', await p.evaluate(() => { const ic = [...document.querySelectorAll('.inv-tool')].filter(e => e.getBoundingClientRect().width > 0), P = document.querySelector('.panel').getBoundingClientRect();
      return ic.length >= 8 && ic.every(e => { const r = e.getBoundingClientRect(); return r.top >= P.top && r.bottom <= P.bottom && r.left >= P.left && r.right <= P.right; }); }));
    await p.evaluate(() => AoB.UI.closeAll());
    // Mestre de Estilos: "Esquecer" só na última técnica aprendida
    await p.evaluate(() => { const h = AoB.Run.state.hero, G = AoB.Game, tr = AoB.Data.styles[h.styleId].tree; h.styleNodes = []; h.stylePoints = 10; G.learnNode(h, tr[0].id); G.learnNode(h, tr[1].id); AoB.Panels.school(); });
    await p.waitForTimeout(600); await t.layout('mestre de estilos/esquecer');
    t.check('Mestre de Estilos: um único "Esquecer" (na última técnica)', await p.locator('.panel button:has-text("Esquecer")').count() === 1);
    await p.evaluate(() => AoB.UI.closeAll());
    // Revista no portão: estrela no mural + peça quente; o Saco de Fundo Falso segura uma
    await p.evaluate(() => { const st = AoB.Run.state; st.hero.bounty = 1; st.hero.hot = [{ id: 'w_axe_2', d: st.world.day + 2 }]; st.hero.bag.push('w_axe_2'); AoB.Engine.go('plaza', { state: st, slot: 1, arrive: true }, { instant: true }); });
    await t.scene('plaza'); await p.waitForFunction(() => AoB.UI.stack.some(s => /Revista/.test((s.el || document).textContent || '')) || document.querySelector('.panel h2') && /Revista/.test(document.querySelector('.panel h2').textContent), null, { timeout: 6000 }).catch(() => {});
    t.check('Portão: com estrela no mural, a revista acha a peça quente (o Saco segurou)', await p.evaluate(() => /Revista no portão/i.test(document.body.textContent) && /fundo falso segurou/i.test(document.body.textContent)));
    await t.layout('portão/revista'); await t.shot('ferr_revista'); await p.evaluate(() => AoB.UI.closeAll());
    // Tiro: a pistola sai do coldre só no gesto de mirar, e a luta segue
    await p.evaluate(() => { const st = AoB.Run.state; st.hero.equipment.ranged = 'xa_pederneira'; st.hero.gunEmpty = 0; });
    await go(p, 'combat', "Object.assign({}, AoB.Data.rivals[AoB.Data.rivalOrder[3]])"); await t.scene('combat');
    for (let i = 0; i < 80 && await p.evaluate(() => window.__aob.combat.phase) !== 'input'; i++) { await closeTips(p); await p.waitForTimeout(150); }
    await p.evaluate(() => { window.__gun = false; const pu = window.__aob.combat.pu.p, f = () => { if (pu.gunInHand()) window.__gun = true; if (!window.__gunDone) requestAnimationFrame(f); }; f(); });
    t.check('Tiro: "Atirar" está entre as opções', await p.evaluate(() => { const c = window.__aob.combat; return AoB.Game.Combat.options(c.B, c.B.p).some(o => o.type === 'throw' && o.ok); }));
    await p.evaluate(() => window.__aob.combat.act({ type: 'throw', id: 'throw' })); await p.waitForTimeout(1500); await p.evaluate(() => { window.__gunDone = true; });
    t.check('Tiro: a pistola apareceu na mão durante o gesto e voltou ao coldre', await p.evaluate(() => window.__gun && !window.__aob.combat.pu.p.gunInHand()));
    t.check('Tiro: a luta termina depois do tiro', await fightToEnd(p));
  }],
  ['rei', async (p, t) => {
    // O Rei da Cova (src/game/king.js): a cripta fechada (conta 0/3), os 3 mortos da noite chamando o Rei — a volta da luta traz o
    // Rei batendo, direto para a luta (pedido do jogador: não dá para recusar), com o primeiro golpe dele; depois, o Morto-Vivo pelo
    // rito da Rainha (meia árvore), a porta 2 na noite seguinte e a luta começando.
    await newRun(p, { level: 30, time: 22, city: 'porto', equip: { weapon: 'w_hammer_4' } });   // a estrada sai do Porto para Gorkhal; o Trovão: o Rei luta com a cópia de osso dele
    const enter = (at, extra) => p.evaluate(([at, extra]) => { const st = window.__st, G = AoB.Game; st.hero.lineage = 'sombras'; G.startRoad(st, 'gorkhal');
      G.regionState(st, 'necropole').v.bone = 1;                         // a máscara: os mortos não atacam enquanto a câmera olha a cripta
      AoB.UI.closeAll(); AoB.Engine.go('region', Object.assign({ state: st, slot: 1, id: 'necropole', at }, extra || {}), { instant: true }); }, [at, extra]);
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    await enter(2790); await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p); await p.evaluate(() => AoB.UI.closeAll());
    await p.evaluate(() => AoB.qaRegion.tp(2790)); await p.waitForTimeout(700); await closeTips(p);
    t.check('Cripta do Rei ao alcance (lugar "king")', await p.evaluate(() => AoB.qaRegion.near()) === 'king');
    await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(500);
    t.check('Cripta fechada: diz a contagem da noite (0/3)', await p.locator('.panel :text("0/3")').count() > 0);
    await t.layout('necrópole/cripta fechada'); await t.shot('rei_cripta_fechada');
    // 3 mortos na noite → a volta da luta traz o Rei direto para a luta (o caminho de verdade: U.afterFight → kingComes)
    await p.evaluate(() => { const st = window.__st; for (let i = 0; i < 3; i++) AoB.Game.regionWin(st, { region: 'necropole', role: 'morto', ri: i }); AoB.UI.closeAll(); });
    await enter(2600, { from: 'combat', won: true, foeRole: 'morto' }); await t.scene('region', 8000);
    await p.waitForTimeout(1300); await t.shot('rei_chamado');
    t.check('3º morto da noite: nenhuma janela com Ajoelhar ou Fugir', await p.evaluate(() => ![...document.querySelectorAll('.panel button')].some(b => ['Ajoelhar', 'Fugir'].includes(b.textContent.trim()))));
    await t.scene('combat', 12000); await p.waitForTimeout(1200);
    t.check('3º morto da noite: o Rei vem batendo — luta com Zumberlênio, primeiro golpe dele', await p.evaluate(() => { const c = window.__aob && window.__aob.combat, B = c && c.B; return !!(B && B.e && B.e.name === 'Zumberlênio' && B.foeDef && B.foeDef.charged); }));
    // a arma do Rei é a cópia de osso da arma do herói: as regras usam a peça de molde, o boneco dele sai em osso (raio roxo no Trovão)
    t.check('Rei segura o Trovão em osso; o herói, o Trovão de ouro', await p.evaluate(() => { const c = window.__aob.combat; return c.pu.e.equip.wId === 'w_hammer_4' && c.pu.e.equip.bone === true && c.pu.p.equip.wId === 'w_hammer_4' && !c.pu.p.equip.bone; }));
    await t.shot('rei_vem_batendo');
    // sai da luta (render) e vira Morto-Vivo pelo rito da Rainha (meia árvore) para ver a faixa e a porta 2
    await p.evaluate(() => { const st = window.__st; AoB.Game.grantSub(st, 'zumbi', { free: true }); st.hero.king.last = AoB.Game.nightKey(st); AoB.Engine.go('plaza', { state: st, slot: 1 }, { instant: true }); });
    await t.scene('plaza', 8000); await p.waitForTimeout(600);
    t.check('Rito da Rainha: Morto-Vivo com a meia árvore', await p.evaluate(() => { const h = AoB.Run.state.hero; return h.sub === 'zumbi' && AoB.Game.kingHalf(h) && /Meia árvore/.test(AoB.Game.subNodeLock(h, AoB.Data.linNodes.zb_estouro) || ''); }));
    // a árvore mostra a faixa da meia árvore
    await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.sheet('lin'); }); await p.waitForTimeout(700);
    t.check('Ficha/Linhagem: a faixa "Meia árvore" aparece', await p.locator('.panel :text("Meia árvore")').count() > 0);
    await t.layout('ficha/meia árvore'); await t.shot('rei_meia_arvore'); await p.evaluate(() => AoB.UI.closeAll());
    // porta 2: noite seguinte, a tampa abre para o Morto-Vivo; Lutar começa a luta com o Rei
    await p.evaluate(() => { const st = window.__st; st.world.day += 1; st.world.time = 22; });
    await enter(2790); await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p); await p.evaluate(() => AoB.UI.closeAll());
    await p.evaluate(() => AoB.qaRegion.tp(2790)); await p.waitForTimeout(600); await closeTips(p); await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(500);
    t.check('Porta 2: a tampa abre para o Morto-Vivo (Lutar e Sair, sem Ajoelhar)', await p.evaluate(() => { const b = [...document.querySelectorAll('.panel button')].map(x => x.textContent.trim()); return b.includes('Lutar') && b.includes('Sair') && !b.includes('Ajoelhar'); }));
    await t.layout('necrópole/porta 2'); await t.shot('rei_porta2');
    await p.evaluate(() => [...document.querySelectorAll('.panel button')].find(b => b.textContent.trim() === 'Lutar').click());
    await t.scene('combat', 10000); await p.waitForTimeout(2500);
    t.check('Lutar: a luta com Zumberlênio começa (súdito de pé no nível 30? não: só acima do 37)', await p.evaluate(() => { const c = window.__aob && window.__aob.combat, B = c && c.B; return !!(B && B.e && B.e.name === 'Zumberlênio' && !B.e.minion); }));
    await t.shot('rei_luta');
  }],
  ['reicova', async (p, t) => {
    // Venceu o Rei vivo (src/game/king.js, Game.kingGift): ele oferece a cova na volta da luta; "Agora não" não fecha a porta — numa
    // noite seguinte, a cripta oferece de novo, sem luta, e a cova vem com a árvore inteira
    await newRun(p, { level: 30, time: 22, city: 'porto' });
    const enter = (at, extra) => p.evaluate(([at, extra]) => { const st = window.__st, G = AoB.Game; st.hero.lineage = 'sombras'; G.startRoad(st, 'gorkhal');
      G.regionState(st, 'necropole').v.bone = 1; AoB.UI.closeAll(); AoB.Engine.go('region', Object.assign({ state: st, slot: 1, id: 'necropole', at }, extra || {}), { instant: true }); }, [at, extra]);
    const btns = () => p.evaluate(() => [...document.querySelectorAll('.panel button')].map(b => b.textContent.trim()));
    const click = label => p.evaluate(l => [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === l).pop().click(), label);
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    // a vitória pelo caminho de verdade (Game.applyFightResult), depois a volta para a Necrópole como a cena de luta faz
    await p.evaluate(() => { const st = window.__st, G = AoB.Game; st.hero.lineage = 'sombras'; for (let i = 0; i < 3; i++) G.regionWin(st, { region: 'necropole', role: 'morto', ri: i });
      const def = G.kingFight(st), B = G.Combat.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(def), seed: 4, foeDef: def }); G.Combat.begin(B); B.over = true; B.result = 'win'; G.applyFightResult(st, B, def, 'win'); });
    await enter(2790, { from: 'combat', won: true, foeRole: 'king' }); await t.scene('region', 8000);
    await p.waitForFunction(() => AoB.UI.stack.some(s => s.id === 'rg-king'), null, { timeout: 8000 }).catch(() => {});
    const b1 = await btns(); t.check('venceu vivo: o Rei oferece a cova na hora (Receber a cova / Agora não), sem empurrar', b1.includes('Receber a cova') && b1.includes('Agora não') && await p.evaluate(() => !AoB.Run.state.hero.sub), b1);
    await t.layout('necrópole/oferta do Rei'); await t.shot('reicova_oferta');
    await click('Agora não'); await p.waitForTimeout(500);
    t.check('"Agora não": continua vivo', await p.evaluate(() => !AoB.Run.state.hero.sub));
    // noite seguinte: a cripta oferece de novo, sem luta
    await p.evaluate(() => { const st = window.__st; st.world.day += 1; st.world.time = 22; });
    await enter(2790); await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p); await p.evaluate(() => AoB.UI.closeAll());
    await p.evaluate(() => AoB.qaRegion.tp(2790)); await p.waitForTimeout(600); await closeTips(p); await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(500);
    const b2 = await btns(); t.check('noite seguinte: a cripta oferece a cova sem luta (e a revanche num botão à parte)', b2.includes('Receber a cova') && b2.includes('Revanche') && !b2.includes('Lutar'), b2);
    await t.layout('necrópole/a cova de presente'); await t.shot('reicova_cripta');
    await click('Receber a cova'); await p.waitForTimeout(450); await click('Receber'); await p.waitForTimeout(900);
    t.check('Receber a cova: Morto-Vivo com a árvore inteira, sem luta', await p.evaluate(() => { const h = AoB.Run.state.hero; return h.sub === 'zumbi' && !AoB.Game.kingHalf(h) && !AoB.Game.subNodeLock(h, AoB.Data.linNodes.zb_estouro); }));
    await t.shot('reicova_recebeu');
  }],
  ['aurora', async (p, t) => {
    // Vigília 4 (docs/VIGILIA4.md): o Rei vencido com a arma consagrada, a arma que se transforma, Seraphiel que desce, o Cálice e o despertar
    await newRun(p, { level: 40, time: 22, city: 'porto' });
    const click = re => p.evaluate(re => { const b = [...document.querySelectorAll('button')].reverse().find(x => new RegExp(re).test(x.textContent.trim()) && !x.disabled && x.offsetWidth); if (b) b.click(); return !!b; }, re);
    const win = def => p.evaluate(def => { const st = window.__st, G = AoB.Game, foe = G[def](st), B = G.Combat.create({ hero: G.fighterFromHero(st.hero), foe: G.fighterFromFoe(foe), seed: 4, foeDef: foe }); G.Combat.begin(B); B.over = true; B.result = 'win'; const rw = G.applyFightResult(st, B, foe, 'win'); return JSON.parse(JSON.stringify({ king: rw && rw.king, wrath: rw && rw.wrath })); }, def);
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'luz'; h.equipment.weapon = 'pg_w_sword_4'; h.enchants['pg_w_sword_4'] = 'fogo'; AoB.Game.startRoad(st, 'gorkhal'); });
    await win('kingFoe');
    t.check('Rei vencido com a consagrada: a arma na mão virou Cova e Aurora, com o encantamento', await p.evaluate(() => { const h = window.__st.hero; return h.equipment.weapon === 'ca_w_sword_4' && h.enchants['ca_w_sword_4'] === 'fogo' && !h.bag.some(i => /^(ob_|pg_)/.test(i)); }));
    await p.evaluate(() => AoB.Engine.go('region', { state: window.__st, slot: 1, id: 'necropole', at: 1200, from: 'combat', won: true, foeRole: 'king' }, { instant: true })); await t.scene('region', 8000);
    await p.waitForSelector('.dawn-fall', { state: 'attached', timeout: 6000 }).catch(() => {}); await p.waitForTimeout(700); await t.shot('aurora_noite');
    t.check('os mortos param enquanto a luz desce', await p.evaluate(() => AoB.Engine.sceneId === 'region' && !AoB.UI.stack.length));
    await t.scene('combat', 9000); await p.waitForTimeout(3200); await t.shot('aurora_desce');
    t.check('Seraphiel desce sozinha, sem piedade, com a fala do jogador', await p.evaluate(() => { const B = window.__aob.combat.B; return B.foeDef.wrath && B.foeDef.noMercy && /VOCÊ SUJOU O SAGRADO/.test(B.foeDef.line); }));
    await p.waitForFunction(() => window.__aob.combat && window.__aob.combat.phase === 'input', null, { timeout: 25000 }).catch(() => {}); await closeTips(p); await t.layout('aurora/luta'); await t.shot('aurora_luta');
    // perdeu: chama de novo na Linhagem; venceu: o Cálice
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(700); await closeTips(p); await p.evaluate(() => { AoB.Game.wrathAfter(window.__st, 'lose'); AoB.UI.closeAll(); AoB.Panels.sheet('lin'); }); await p.waitForTimeout(500);
    t.check('quem caiu tem o botão Chamar na aba Linhagem', await p.locator('.panel button:has-text("Chamar")').count() === 1); await t.layout('linhagem/Seraphiel espera');
    const rw = await win('wrathFoe'); t.check('vencer dá o Cálice', !!(rw.wrath && rw.wrath.chalice), rw);
    await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.sheet('gear'); }); await p.waitForTimeout(600); t.check('o Cálice está no Inventário', await click('^Beber')); await p.waitForTimeout(500); await t.layout('cálice/confirmar'); await t.shot('aurora_calice');
    await click('^Beber$'); await p.waitForTimeout(900); await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(700); await t.shot('aurora_asas');
    t.check('beber desperta e veste as asas', await p.evaluate(() => { const h = window.__st.hero; return AoB.Game.dawned(h) && h.look.wings === 'cova_aurora' && !AoB.Game.toolN(h, 'calice'); }));
    await p.evaluate(() => AoB.Panels.gate()); await p.waitForTimeout(500); await t.layout('portão/abrir as asas'); t.check('o Portão ganhou o caminho para o Céu', await click('Subir ao Céu')); await t.scene('heaven', 9000); await p.waitForTimeout(2600); await closeTips(p); await t.layout('céu/chegada'); await t.shot('aurora_ceu');
  }],
  ['ceu', async (p, t) => {
    // O Céu andável e a imoralidade: o anjo que ataca, o poupado de joelhos, o portão, a loja que recusa e o devoto na praça
    await newRun(p, { level: 40, time: 12, city: 'porto' });
    const heaven = (o = {}) => p.evaluate(o => AoB.Engine.go('heaven', Object.assign({ state: window.__st, slot: 1 }, o), { instant: true }), o);
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'luz'; h.dawned = 1; h.look.wings = 'cova_aurora'; h.equipment.weapon = 'ca_w_sword_4'; });
    await heaven({ arrive: true }); await t.scene('heaven', 8000); await p.waitForTimeout(2600); await closeTips(p); await t.layout('céu/ponte');
    t.check('cinco anjos esperam', await p.evaluate(() => AoB.qaHeaven.angels().length === 5));
    await p.evaluate(() => AoB.qaHeaven.walk(1000)); await t.scene('combat', 14000); await p.waitForFunction(() => window.__aob.combat && window.__aob.combat.phase === 'input', null, { timeout: 20000 }).catch(() => {}); await closeTips(p);
    t.check('o anjo alcançou o herói e golpeou primeiro, no Céu', await p.evaluate(() => { const B = window.__aob.combat.B; return !!(B.foeDef.heaven && B.foeDef.place === 'sky' && B.foeDef.charged); })); await t.layout('céu/luta'); await t.shot('ceu_luta');
    await p.evaluate(() => { const st = window.__st; st.world.heaven = { day: st.world.day, res: { 0: 's', 1: 'k', 2: 's', 3: 'k' } }; st.hero.immoral = { n: 2, spared: ['a', 'b'], day: 0 }; });
    await heaven({ from: 'combat', at: 1050, won: 0 }); await t.scene('heaven', 8000); await p.waitForTimeout(1500); await closeTips(p); await t.shot('ceu_poupado'); await t.layout('céu/com imoralidade');
    await p.evaluate(() => { window.__st.world.heaven.res[4] = 's'; window.__st.hero.hpf = 0.4; }); await heaven({ from: 'combat', at: 4900, won: 4 }); await t.scene('heaven', 8000); await p.waitForTimeout(2600); await closeTips(p);
    await p.evaluate(() => AoB.qaHeaven.tp(5150)); await p.waitForTimeout(500); await p.evaluate(() => AoB.qaHeaven.use()); await p.waitForTimeout(700); await t.shot('ceu_portao');
    t.check('o portão abre sem anjos na passagem e a oração cura', await p.evaluate(() => window.__st.hero.hpf === 1 && window.__st.world.heaven.pray === 1 && window.__st.hero.mats.lagrima >= 3));
    // o dia em que a ferraria recusa e o dia em que alguém ataca (sorteio do próprio dia)
    const days = await p.evaluate(() => { const G = AoB.Game, st = window.__st; st.hero.immoral = { n: 4, spared: ['a'], day: 0 }; let dR = 0, dA = 0; for (let d = st.world.day + 1; d < 400 && !(dR && dA); d++) { st.world.day = d; const x = G.immoralToday(st); if (x && x.kind === 'refuse' && x.shop === 'smith') dR = dR || d; if (x && x.kind === 'attack') dA = dA || d; } st.world.day = dR; return [dR, dA]; });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p); await t.layout('praça/com imoralidade'); await p.evaluate(() => { AoB.UI.closeAll(); AoB.Panels.shop('smith'); }); await p.waitForTimeout(500);
    t.check('hoje a ferraria não vende, mas compra', await p.evaluate(() => !!document.querySelector('.panel .imm') && !document.querySelector('.panel .shop-item, .panel .btn--buy') && /Venda|venda/.test(document.querySelector('.panel').textContent))); await t.layout('ferraria/recusa'); await t.shot('ceu_recusa');
    await p.evaluate(d => { AoB.UI.closeAll(); window.__st.world.day = d; }, days[1]); await go(p, 'plaza'); await t.scene('plaza'); await closeTips(p); await p.waitForFunction(() => { const z = AoB.qaPlaza.zeal(); return z && z.on; }, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(900); await t.shot('ceu_devoto');
    await t.scene('combat', 14000); await p.waitForTimeout(900); t.check('o devoto alcança o herói na praça e a luta é obrigatória', await p.evaluate(() => !!(window.__aob.combat && window.__aob.combat.B.foeDef.immoral)));
    await p.evaluate(() => { const st = window.__st, G = AoB.Game; G.immoralDone(st); }); await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(700); t.check('um por dia', await p.evaluate(() => !AoB.qaPlaza.zeal()));
  }],
  // Os pés pisam (usuário: "tão bugados, não pisam no chão"). Mede o desenho pronto, sem a sombra: a linha mais baixa pintada tem de cair dentro
  // da sombra (centro em y=1, meia altura 6,8) em todo corpo, parado e em cada instante da passada. Antes do conserto ela parava entre -0,75 e 0,25.
  ['pés no chão', async p => {
    const bad = await p.evaluate(() => {
      const R = AoB.Render, out = [], Z = 4, W = 160, TOP = -12, H = 24, cv = AoB.canvas(W * Z, H * Z), c = cv.getContext('2d', { willReadFrequently: true });
      const measure = q => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(Z, 0, 0, Z, W / 2 * Z, -TOP * Z); q.x = q.px = 0; q.y = 0; q.draw(c, 1);
        const d = c.getImageData(0, 0, cv.width, cv.height).data; let low = -1; const n = y => { let k = 0; for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 128) k++; return k; };
        for (let y = cv.height - 1; y >= 0 && low < 0; y--) if (n(y) > 3) low = y; return low < 0 ? -99 : low / Z + TOP; };
      for (const [o, sex] of [['humano', 'm'], ['humano', 'f'], ['anao', 'm'], ['elfo', 'm'], ['orc', 'm']]) for (const st of ['idle', 'walk']) {
        const q = new R.Puppet({ look: { sex, skin: '#c98d62', hair: '#2b1d12' }, origin: o, equip: { cls: 'none', wTier: 1, body: 'light', bodyTier: 1 }, facing: 1, scale: 1 }); q.driven = true; q._shadow = () => {}; q.setState(st);
        const lows = []; for (let i = 0; i < 100; i++) { q.update(1 / 60); if (i >= 30 && i % 4 === 0) lows.push(measure(q)); }
        const lo = Math.min(...lows), hi = Math.max(...lows); if (lo < (st === 'idle' ? 1 : -1.5) || hi > 5) out.push(`${o} ${sex} ${st}: sola de ${lo} a ${hi}`);
      }
      return out;
    });
    if (bad.length) throw new Error('pés fora do chão: ' + bad.join(' · '));
  }],
  // Baixar a resolução no meio do jogo não pode mostrar um quadro preto: no fim de cada volta do laço a tela tem de estar pintada.
  ['resolução', async p => {
    const r = await p.evaluate(() => new Promise(done => {
      const E = AoB.Engine, own = E._adaptDpr, step = E.sharp.step, w0 = E.canvas.width, c = E.canvas.getContext('2d'); let n = 0, black = 0;
      const to = Math.max(0.5, E.dpr - 0.25);
      E._adaptDpr = function (...a) {
        n++; E.sharp.step = () => (n === 3 ? to : 0); own.apply(this, a);
        if (!c.getImageData(E.canvas.width >> 1, E.canvas.height >> 1, 1, 1).data[3]) black++;
        if (n === 8) { E._adaptDpr = own; E.sharp.step = step; const w1 = E.canvas.width; E._dprCap = 9; E.resize(); done({ black, w0, w1 }); }
      };
    }));
    if (r.black) throw new Error(`tela preta em ${r.black} quadro(s) na troca de resolução`);
    if (r.w1 >= r.w0) throw new Error(`a resolução não baixou (${r.w0} → ${r.w1})`);
  }],
  ['cidade', async (p, t) => {
    // O que há atrás do portão: o sino, a aceitação, a cidade e seus lugares, a compra, e uma luta do Coliseu até a volta para a rua
    await newRun(p, { level: 40, time: 12, city: 'porto' });
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'luz'; h.dawned = 1; h.look.wings = 'cova_aurora'; h.equipment.weapon = 'ca_w_sword_4'; h.gold = 20000; h.mats.lagrima = 30; h.grace = { s: 'fault', who: [] }; });
    const enter = (id, o = {}) => p.evaluate(([id, o]) => AoB.Engine.go(id, Object.assign({ state: window.__st, slot: 1 }, o), { instant: true }), [id, o]);
    await enter('heaven', { arrive: true }); await t.scene('heaven', 8000); await p.waitForTimeout(1200); await closeTips(p); await p.evaluate(() => AoB.qaHeaven.tp(640)); await p.waitForTimeout(500);
    const old = await p.evaluate(() => AoB.Game.graceCast(window.__st).map(x => x.n)); await p.evaluate(() => AoB.qaHeaven.use()); await p.waitForTimeout(2600);
    t.check('o sino chama outros cinco para o teste', await p.evaluate(old => window.__st.hero.grace.s === 'trial' && AoB.Game.graceCast(window.__st).every(x => !old.includes(x.n)) && AoB.qaHeaven.angels().length === 5, old)); await t.shot('cidade_sino'); await t.layout('céu/sino');
    // poupou os cinco: a volta da última luta abre o portão, e os anjos não atacam mais
    await p.evaluate(() => { const st = window.__st, G = AoB.Game, who = G.graceCast(st); st.world.heaven.res = { 0: 's', 1: 's', 2: 's', 3: 's', 4: 's' }; G.graceFight(st, true, who); });
    await enter('heaven', { from: 'combat', at: 4900, won: 4, accepted: true }); await t.scene('heaven', 8000); await p.waitForTimeout(2600); await closeTips(p); await p.evaluate(() => AoB.qaHeaven.tp(5150)); await p.waitForTimeout(600); await t.shot('cidade_portao');
    await p.evaluate(() => AoB.qaHeaven.use()); t.check('o portão leva para a cidade', await t.scene('skycity', 9000).then(() => true, () => false)); await p.waitForTimeout(3000); await closeTips(p); await t.layout('cidade/portão'); await t.shot('cidade_rua');
    t.check('Marlene, os cinco que aceitaram e moradores na rua', await p.evaluate(() => { const f = AoB.qaSky.folk(); return f.some(x => x.name === 'Marlene Abener') && f.filter(x => x.kind === 'angel').length === 5 && f.filter(x => x.kind === 'citizen').length >= 4; }));
    const at = async (x, id) => { await p.evaluate(x => { AoB.UI.closeAll(); AoB.qaSky.tp(x); }, x); await p.waitForTimeout(350); if (id) { await p.evaluate(id => AoB.qaSky.go(id), id); await p.waitForTimeout(700); } };
    await p.evaluate(() => { window.__st.hero.hpf = 0.4; delete window.__st.world.heaven.pray; }); await at(860, 'fountain'); await p.waitForTimeout(900); t.check('a fonte cura', await p.evaluate(() => window.__st.hero.hpf === 1 && window.__st.world.heaven.pray === 1)); await p.waitForTimeout(1500);
    await at(1480, 'shop'); await t.layout('cidade/Marlene'); await t.shot('cidade_marlene'); await p.evaluate(() => document.querySelector('.panel .btn--primary').click()); await p.waitForTimeout(500);
    t.check('comprou da Marlene', await p.evaluate(() => window.__st.hero.bag.includes('ml_sandalias') && window.__st.hero.gold === 14800)); await at(2090, 'house'); await t.shot('cidade_casa');
    await at(4060, 'view'); await t.layout('cidade/mirante'); await at(2960, 'colis'); await t.layout('cidade/Coliseu'); await t.shot('cidade_coliseu');
    t.check('quatro lutadores e o líder, nesta ordem', await p.evaluate(() => [...document.querySelectorAll('.sky-foe .item__name')].map(x => x.textContent).join() === 'MARLENIO II,MARLENIO IV,MARLENIO V,GOAT MARLENIO,MARLENIOLTZ I'));
    await p.evaluate(() => document.querySelector('.sky-foe.is-next .btn').click()); await t.scene('combat', 14000); await p.waitForFunction(() => window.__aob.combat && window.__aob.combat.phase === 'input', null, { timeout: 25000 }).catch(() => {}); await closeTips(p); await t.layout('cidade/luta'); await t.shot('cidade_luta');
    await p.evaluate(() => { const B = window.__aob.combat.B; B.p.hp = B.p.d.hpMax; B.e.hp = 1; B.e.guard = 0; B.p.pos = 4; B.e.pos = 5; for (const k of Object.keys(B.e.status)) delete B.e.status[k]; window.__iv = setInterval(() => { const c = window.__aob.combat; if (!c || !c.B || c.B.over) return clearInterval(window.__iv); if (c.phase === 'input') { c.B.e.hp = 1; c.B.p.hp = c.B.p.d.hpMax; c.B.e.guard = 0; c.B.p.pos = 4; c.B.e.pos = 5; c.act({ type: 'strike' }); } }, 350); });
    await p.waitForSelector('.res .btn--primary, .panel .btn--primary', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2600); await t.layout('cidade/resultado'); await t.shot('cidade_resultado');
    t.check('venceu MARLENIO II: o prêmio está na bolsa', await p.evaluate(() => window.__st.hero.bag.includes('ml_selo') && AoB.Game.colisWon(window.__st.hero) === 1));
    for (let i = 0; i < 5 && await p.evaluate(() => AoB.Engine.sceneId === 'combat'); i++) { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => /Continuar|Voltar/.test(x.textContent) && x.offsetParent).pop(); b && b.click(); }); await p.waitForTimeout(1500); }
    await t.scene('skycity', 9000); await p.waitForTimeout(1500); t.check('de volta à rua, com o vencido passeando nela', await p.evaluate(() => AoB.qaSky.folk().some(f => f.name === 'MARLENIO II'))); await t.shot('cidade_volta');
    // descer voando em outra cidade
    await at(4060, 'view'); await p.evaluate(() => [...document.querySelectorAll('.sky-list .btn--primary')].pop().click()); await t.scene('plaza', 12000); t.check('desceu voando em outra cidade', await p.evaluate(() => window.__st.world.city !== 'porto'));
  }],
  ['marlenioltz', async (p, t) => {
    // O líder do Coliseu (src/game/ltz.js, src/scenes/ltzfight.js): o cartão abre depois dos quatro, as armas saem da mão deles, a cena
    // mostra a cada turno o mesmo que a regra (arma por arma), ele cai, volta uma vez, e o prêmio flutua ao lado do herói na luta seguinte
    await newRun(p, { level: 40, time: 12, city: 'porto' });
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'luz'; h.dawned = 1; h.look.wings = 'cova_aurora'; h.equipment.weapon = 'ca_w_sword_4'; h.grace = { s: 'in', who: AoB.Game.graceCast(st) }; h.colis = { n: 4 }; });
    await p.evaluate(() => AoB.Engine.go('skycity', { state: window.__st, slot: 1, at: 2760 }, { instant: true })); await t.scene('skycity', 9000); await p.waitForTimeout(700); await closeTips(p);
    await p.evaluate(() => AoB.qaSky.go('colis')); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('.sky-foe--lead').scrollIntoView({ block: 'end' })); await t.layout('Coliseu/líder'); await t.shot('ltz_cartao');
    t.check('o cartão do líder diz a resposta de cada arma', await p.locator('.sky-foe--lead.is-next .sky-answer').count() === 4);
    await p.locator('.sky-foe--lead .btn').click(); await t.scene('combat', 14000); await p.waitForTimeout(300);
    t.check('na entrada as armas estão com os donos, na arquibancada', await p.evaluate(() => Object.values(__aob.combat.ag.qa.W).every(w => w.state === 'home') && __aob.combat.ag.qa.stand.length === 4));
    await p.waitForSelector('.cb-cry', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(400); await t.shot('ltz_fala'); t.check('ele fala antes da luta', await p.locator('.cb-cry').count() === 1);
    await p.waitForFunction(() => __aob.combat.phase === 'input', null, { timeout: 25000 }); await p.waitForTimeout(400); await closeTips(p); await t.layout('líder/luta'); await t.shot('ltz_flutua');
    await p.evaluate(() => {
      const G = AoB.Game, log = window.__ltz = { bad: [], turns: 0, aims: 0, breaks: 0, again: false, win: null }; let n = 0;
      const iv = setInterval(() => {
        const c = window.__aob.combat; if (!c || !c.B || !c.ag) return clearInterval(iv); const B = c.B; if (B.over) { AoB.Engine.timeScale = 1; log.win = B.result; return clearInterval(iv); }
        AoB.Engine.timeScale = 4; for (const b of document.querySelectorAll('.coach button')) if (!/Guia/.test(b.textContent)) b.click(); if (c.phase !== 'input') return;
        const Q = c.ag.qa, T = B.blades, note = w => { if (log.bad.length < 6) log.bad.push(`${w} (rodada ${B.round})`); }; log.turns++; log.breaks = T.breaks; log.again = T.again; if (T.aims.length) log.aims++;
        for (const id in T.list) { const a = T.list[id].state; if ((a === 'out' ? 'home' : a) !== Q.W[id].state) note(`${id}: regra ${a}, cena ${Q.W[id].state}`); }
        if ((T.broken > 0) !== Q.broken) note('joelhos'); if ((T.aims.length > 0) === document.querySelector('.cb-tell--mind').hidden) note('aviso'); if (+document.querySelector('.cb-mind .bar__text').textContent !== Math.round(T.mind)) note('medidor');
        B.p.hp = B.p.d.hpMax;                       // o herói do teste não cai: a prova é da cena (com 60% ele às vezes caía numa rodada só, com duas armas e um golpe seguidos)
        const o = G.Combat.options(B, B.p), ok = k => o.find(x => x.type === k && x.ok), an = T.aims.length && ++n % 4 ? G.bladesAnswer(B)[0] : null, a = (an && ok(an.type || an)) || ok('strike') || ok('advance') || ok('guard') || o.find(x => x.ok); c.act({ type: a.type, id: a.id });
      }, 40);
    });
    await p.waitForFunction(() => window.__ltz.win, null, { timeout: 120000, polling: 100 }).catch(() => {}); const log = await p.evaluate(() => window.__ltz);
    t.check('a cena mostra o mesmo que a regra em todos os turnos', log.turns > 8 && !log.bad.length, log); t.check('ele apontou armas, perdeu o controle e voltou da morte uma vez', log.aims > 2 && log.breaks > 0 && log.again, log); t.check('o herói venceu', log.win === 'win', log.win);
    await p.waitForTimeout(700); await t.shot('ltz_cai'); await p.waitForSelector('.panel--result', { timeout: 15000 }); await p.waitForTimeout(1500); await t.layout('líder/resultado'); await t.shot('ltz_resultado');
    t.check('o prêmio está na bolsa e o Coliseu completo', await p.evaluate(() => window.__st.hero.bag.includes('ml_mente') && AoB.Game.colisWon(window.__st.hero) === 5) && !/null|undefined/.test(await p.locator('.panel--result').innerText()));
    // o prêmio, numa luta comum: a secundária sai das costas e flutua
    await p.evaluate(() => { const h = window.__st.hero; AoB.UI.closeAll(); h.hpf = 1; h.equipment.charm = 'ml_mente'; h.equipment.alt = 'w_axe_4'; }); await go(p, 'combat', 'G.quickDuels(window.__st)[0]'); await p.waitForFunction(() => __aob.combat && !__aob.combat.ag && __aob.combat.phase === 'input', null, { timeout: 25000 }).catch(() => {}); await closeTips(p); await p.waitForTimeout(300); await t.shot('ltz_premio');
    t.check('com o amuleto a secundária não está mais nas costas', await p.evaluate(() => !__aob.combat.pu.p.equip.alt && __aob.combat.B.p.equip.alt === 'w_axe_4'));
  }],
  ['ronda', async (p, t) => {
    // a Ordem da Vigília (src/scenes/ronda.js): a Guardiã de noite, a ronda dos lampiões até o pagamento, a loja e o clarão
    await newRun(p, { level: 24, time: 22, prof: { for: 4, agi: 3, int: 1, def: 4, pre: 3, sor: 1 } });
    await p.evaluate(() => { const h = window.__st.hero; h.lineage = 'luz'; AoB.Game.lineageLook(h); AoB.Save.write(1, window.__st); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    const q = () => p.evaluate(() => AoB.qaPlaza.ronda());
    const use = async x => { await p.evaluate(x => AoB.qaPlaza.tp(x), x); await p.waitForTimeout(250); await p.keyboard.press('KeyE'); await p.waitForTimeout(350); };
    let Q = await q(); t.check('um morador colado no herói', await p.evaluate(x => AoB.qaPlaza.crowd(x), Q.guard - 46));      // ele não pode levar o botão da Guardiã
    await use(Q.guard - 46);
    t.check('a Guardiã abre o painel da Ordem', await p.locator('.order').count() === 1); await t.layout('ordem/ronda'); await t.shot('ordem');
    await p.locator('.order button:has-text("Começar a ronda")').click(); await p.waitForTimeout(900); await closeTips(p);
    Q = await q(); t.check('começa pela ronda dos lampiões', !!Q.ronda && Q.ronda.type === 'lampioes', Q.ronda);
    for (const x of Q.lamps) await use(x - 30);
    await t.shot('lampioes'); await t.scene('combat', 12000); await p.waitForTimeout(1200); await closeTips(p);
    for (let i = 0; i < 300; i++) {
      const s = await p.evaluate(() => { const c = window.__aob && __aob.combat; return c ? { phase: c.phase, over: c.B.over } : { gone: true }; });
      if (s.gone || s.over) break; if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
      if (i % 15 === 14) await closeTips(p);
      const opts = await p.evaluate(() => { const B = __aob.combat.B; B.p.hp = B.p.d.hpMax; B.e.hp = Math.min(B.e.hp, B.e.d.hpMax * 0.2); return __aob.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
      await p.keyboard.press(opts.includes('strike') ? 'Space' : opts.includes('advance') ? 'KeyD' : 'KeyS'); await p.waitForTimeout(90);
    }
    await p.waitForSelector('.panel--result', { timeout: 10000 }); await p.waitForTimeout(900); await t.layout('resultado/ronda'); await t.shot('resultado');
    t.check('o resultado conta a ronda', /Ronda concluída/.test(await p.locator('.panel--result').innerText()));
    await p.locator('.panel--result .btn--primary').last().click(); await t.scene('plaza', 8000); await p.waitForTimeout(900); await closeTips(p);
    t.check('a ronda pagou Lágrimas e contou', await p.evaluate(() => { const h = AoB.Run.state.hero; return (h.mats.lagrima || 0) >= 3 && h.order.rounds === 1 && !AoB.Run.state.world.ronda; }));
    // a loja: as três abas, comprar uma cor e vestir
    await p.evaluate(() => { const h = AoB.Run.state.hero; h.mats.lagrima = 40; h.order.rounds = 7; AoB.Panels.order(); }); await p.waitForTimeout(500);
    for (const tab of ['Relíquias', 'Asas']) { await p.locator(`.order [role="tab"]:has-text("${tab}")`).click(); await p.waitForTimeout(350); await t.layout('ordem/' + tab); await t.shot('ordem_' + tab); }
    await p.locator('.order .order-item:has-text("Rubi") button').click(); await p.waitForTimeout(400);
    t.check('a cor comprada é vestida', await p.evaluate(() => AoB.Run.state.hero.look.wings) === 'rubi');
    // a terceira ronda: o clarão nos encapuzados e a acusação certa levam à luta
    await p.evaluate(() => { AoB.UI.closeAll(); const st = AoB.Run.state; st.hero.order.rounds = 8; st.world.day++; st.world.time = 22; AoB.Engine.go('plaza', { state: st, slot: 1 }, { instant: true }); });
    await p.waitForTimeout(900); await closeTips(p); Q = await q(); await use(Q.guard - 46);
    await p.locator('.order button:has-text("Começar a ronda")').click(); await p.waitForTimeout(900); await closeTips(p);
    Q = await q(); t.check('a de número 9 é a dos encapuzados', !!Q.ronda && Q.ronda.type === 'reflexo', Q.ronda);
    await use(Q.hoods[Q.ronda.vamp] - 46); await t.layout('encapuzado'); await t.shot('encapuzado');
    await p.locator('.panel button:has-text("Clarão da lanterna")').click(); await p.waitForTimeout(500); await t.shot('clarao');
    await use(Q.hoods[Q.ronda.vamp] - 46); await p.locator('.panel button:has-text("É o vampiro")').click(); await t.scene('combat', 12000);
  }],
  ['reiluta', async (p, t) => {
    // A luta com o Rei da Cova em cena (src/render/gladiator.js, body.js; src/scenes/combat.js): o Rei sai da terra, a coroa de ossos
    // está na cabeça, o súdito sai do chão no meio do caminho (o nível 38 já chama um), leva os golpes no lugar dele e a cabeça
    // que rola após "Perdeu a Cabeça" aparece no chão. Nada disso é texto: são as peças desenhadas e o estado da luta.
    await newRun(p, { level: 38, time: 22, city: 'porto', equip: { weapon: 'w_hammer_4' } });
    await p.evaluate(() => { const h = window.__st.hero; h.lineage = 'sombras'; AoB.Save.write(1, window.__st); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(700); await closeTips(p);
    await go(p, 'combat', 'G.kingFoe(window.__st, { door: "kills" })'); await t.scene('combat', 12000);
    await p.waitForTimeout(350); await t.shot('surge');
    t.check('o Rei sai da terra no começo (subida em andamento)', await p.evaluate(() => { const e = __aob.combat.pu.e; return e.rise < 1 && e.riseDur > 0; }));
    // pedido do jogador: a arma é "invocada com ossos no início da partida, saindo do chão e rindo até a mão do zumbi"
    t.check('o Rei sai da terra de mãos nuas (a arma ainda não chegou)', await p.evaluate(() => { const c = __aob.combat; return c.pu.e.unarmed === true && !!c.kingArm; }));
    await p.waitForFunction(() => __aob.combat.kingArm && __aob.combat.kingArm.done.crack2, null, { timeout: 8000, polling: 30 }).catch(() => {}); await p.waitForTimeout(120); await t.shot('arma_sobe');
    t.check('a arma sobe do chão antes de chegar à mão', await p.evaluate(() => { const c = __aob.combat; return c.phase === 'intro' && !!c.kingArm && c.pu.e.unarmed; }));
    const grabbed = await p.waitForFunction(() => !__aob.combat.kingArm && !__aob.combat.pu.e.unarmed, null, { timeout: 6000, polling: 30 }).then(() => true, () => false); await p.waitForTimeout(350); await t.shot('gostou_e_sua');
    t.check('a arma de osso chega à mão dele ainda na abertura', grabbed && await p.evaluate(() => __aob.combat.phase === 'intro' && __aob.combat.pu.e.equip.bone === true));
    await p.waitForFunction(() => __aob.combat.minion, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(700); await closeTips(p);
    t.check('o Rei tem a coroa de ossos (look.crown)', await p.evaluate(() => __aob.combat.pu.e.look.crown === 'osso'));
    t.check('um súdito saiu do chão no meio do caminho', await p.evaluate(() => { const m = __aob.combat.minion; return !!m && m.x > Math.min(__aob.combat.pu.e.x, __aob.combat.pu.p.x) && m.x < Math.max(__aob.combat.pu.e.x, __aob.combat.pu.p.x); }));
    // regra do jogador: focinho é escolha do herói; o Zumberlênio é a única exceção, e o súdito não herda isso dele
    t.check('o Rei tem focinho e crista; o súdito não tem focinho nem coroa', await p.evaluate(() => { const c = __aob.combat, k = c.pu.e.look, m = c.minion && c.minion.look; return k.snout === true && k.hairStyle === 1 && !!m && !m.snout && !m.crown; }));
    await t.shot('sudito');
    // o súdito só apanha golpes de perto (duas casas, src/game/combat.js shielded): as raízes do Rei prendem o herói a cinco casas,
    // então o teste põe o herói na casa ao lado do Rei; o resto é a luta de verdade
    await p.evaluate(() => { const B = __aob.combat.B; B.p.pos = B.e.pos - 1; });
    // golpes do herói até o súdito cair ou a vida do Rei acabar (o primeiro golpe pega o súdito, que está na frente)
    let minionHit = false, last = null, iters = 0;
    for (let i = 0; i < 160; i++) {
      iters = i;
      const s = await p.evaluate(() => { const c = window.__aob && __aob.combat; return c ? { phase: c.phase, over: c.B.over, hp: c.B.e.minion ? c.B.e.minion.hp : null, max: c.B.e.minion ? c.B.e.minion.hpMax : null, fell: !!c.B.e.flags.minionFell } : { gone: true }; });
      if (s.gone || s.over) break;
      last = s;
      if (s.hp != null && s.hp < s.max) minionHit = true;
      if (s.fell) break;
      if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
      await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = Math.max(B.e.hp, B.e.d.hpMax * 0.5); });   // o Rei não cai antes do súdito (a prova é o súdito)
      // uma dica aberta come as teclas (a dica de alcance abre logo no primeiro turno): fecha e espera ela sair da tela antes do golpe
      await closeTips(p); await p.waitForFunction(() => !document.querySelector('.tip-card, .coach'), null, { timeout: 1500, polling: 50 }).catch(() => {});
      const opts = await p.evaluate(() => { const B = __aob.combat.B; return __aob.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
      // age por doAction, com as mesmas checagens da tecla. Com a tecla não dava: o teste muda a posição do herói por dentro, a barra só
      // se refaz no turno seguinte, e o "Golpear" focado (ainda travado pela distância antiga) engolia o Espaço. Jogando, a barra está em dia
      const tipo = opts.includes('strike') ? 'strike' : opts.includes('advance') ? 'advance' : 'guard';
      await p.evaluate(tipo => __aob.combat.act({ type: tipo }), tipo); await p.waitForTimeout(90);
    }
    t.check('o súdito leva os golpes no lugar do Rei', minionHit || await p.evaluate(() => !!__aob.combat.B.e.flags.minionFell), { iters, ultimo: last });
    await p.waitForTimeout(900); await t.shot('sudito_golpe');
    // Coroa Bumerangue: a coroa sai da cabeça, voa e volta (o desenho; a regra dos dois golpes está em king.js). Os eventos são os da regra.
    await p.waitForFunction(() => __aob.combat.phase !== 'anim' && !__aob.combat.crownFly, null, { timeout: 12000, polling: 50 }).catch(() => {});
    await p.evaluate(() => { const c = __aob.combat; c.pu.e.crownOff = false; c.play([{ t: 'attack', side: 'e', skill: 'k_crown', cls: 'sword' }]); });
    const flew = await p.waitForFunction(() => __aob.combat.crownFly && __aob.combat.crownFly.t > 0.12 && __aob.combat.pu.e.crownOff, null, { timeout: 5000, polling: 16 }).then(() => true, () => false); await t.shot('coroa_voa');
    const home = await p.waitForFunction(() => !__aob.combat.crownFly && !__aob.combat.pu.e.crownOff, null, { timeout: 5000, polling: 30 }).then(() => true, () => false);
    t.check('a coroa arremessada voa e volta para a cabeça', flew && home, { flew, home });
    // "Perdeu a Cabeça": a cabeça sai do pescoço e rola (o desenho; a regra é a do estado headless)
    // pelo evento do jogo (não chamando o desenho direto): é por ele que saem o som e a fala da cabeça
    await p.evaluate(() => __aob.combat.play([{ t: 'status', side: 'e', id: 'headless', on: true, turns: 99 }]));
    await p.waitForFunction(() => __aob.combat.pu.e.headOff, null, { timeout: 4000, polling: 16 }).catch(() => {}); await p.waitForTimeout(260); await t.shot('cabeca_caindo');
    const said = await p.waitForFunction(() => __aob.combat.fx.txt.some(x => x.s === 'MINHA CRISTA!' && x.life > 0.35), null, { timeout: 5000, polling: 50 }).then(() => true, () => false);
    t.check('a cabeça reclama do chão: "MINHA CRISTA!"', said); await t.shot('minha_crista');
    // espera a cabeça parar (quica até três vezes e depois rola freando): a amostra fixa pegava um pulo no meio do caminho
    const settled = await p.waitForFunction(() => { const h = __aob.combat.pu.e.headOff; return !!h && h.vy === 0 && Math.abs(h.vx) < 1; }, null, { timeout: 6000, polling: 100 }).then(() => true, () => false);
    const rest = await p.evaluate(() => { const h = __aob.combat.pu.e.headOff; return h ? { x: Math.round(h.x), y: h.y } : null; });
    t.check('a cabeça do Rei rolou para o chão e parou perto do corpo', settled && rest && rest.y === -13 && Math.abs(rest.x) < 90, { settled, rest });
    await t.shot('cabeca_rolou');
    await t.layout('luta com o Rei'); 
    await fightToEnd(p);
  }],
  ['dedo', async (p, t) => {
    // A dica na barra da luta (src/core/ui.js, _touchTips): no dedo, tocar age sem abrir nada, segurar lê sem agir e ícone de
    // estado mostra o efeito. No computador, passar o mouse e o teclado continuam abrindo. E os números das barras finas cabem.
    await newRun(p, { level: 12, time: 14, city: 'porto' });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(500); await closeTips(p);
    await go(p, 'combat', 'G.quickDuels(window.__st)[0]'); await t.scene('combat', 8000);
    const myTurn = async () => { await p.waitForFunction(() => __aob.combat.phase === 'input', null, { timeout: 30000 }); await p.waitForTimeout(350); await closeTips(p); await p.waitForTimeout(150); };
    await myTurn(); await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = B.e.d.hpMax = 4000; B.p.hp = B.p.d.hpMax = 4000; });   // a prova é da dica: ninguém pode cair no meio
    const open = () => p.evaluate(() => document.getElementById('tooltip').classList.contains('is-on'));
    const round = () => p.evaluate(() => __aob.combat.B.round);
    const guard = p.locator('.cb-bar .act:has-text("Guardar")'), mid = async () => { const r = await guard.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    t.check('o texto das barras finas cabe dentro da barra', await p.evaluate(() => [...document.querySelectorAll('.plate .bar--sm')].every(b => b.clientHeight >= parseFloat(getComputedStyle(b.querySelector('.bar__text')).fontSize))));
    if (await p.evaluate(() => navigator.maxTouchPoints > 0)) {
      const cdp = await p.context().newCDPSession(p), [x, y] = await mid(), r0 = await round();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(800);
      t.check('segurar o dedo mostra a explicação', await open()); await t.shot('segurando');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(600);
      t.check('e soltar não gasta o turno', await round() === r0 && await p.evaluate(() => __aob.combat.phase) === 'input' && !await open(), await round());
      await p.touchscreen.tap(...await mid()); await p.waitForTimeout(500);
      // agiu = a vez saiu de mim (ou já voltou, numa rodada nova); o número da rodada sozinho só muda depois do golpe do rival
      const after = await p.evaluate(() => ({ phase: __aob.combat.phase, round: __aob.combat.B.round }));
      t.check('tocar age, sem abrir explicação por cima da luta', !await open() && (after.phase !== 'input' || after.round > r0), after); await t.shot('tocou');
      await myTurn(); await p.evaluate(() => __aob.combat.play([{ t: 'status', side: 'p', id: 'bleed', on: true, turns: 3, stacks: 1 }])); await p.waitForTimeout(700); await myTurn();
      await p.locator('.plate .status').first().tap(); await p.waitForTimeout(500);
      t.check('tocar num ícone de estado explica o efeito', await open()); await t.shot('icone');
      await p.touchscreen.tap(Math.round(p.viewportSize().width / 2), Math.round(p.viewportSize().height * 0.45)); await p.waitForTimeout(300);
      t.check('tocar fora fecha', !await open());
    } else {
      await guard.hover(); await p.waitForTimeout(300); t.check('passar o mouse ainda mostra a explicação', await open()); await t.shot('mouse');
      await p.mouse.move(5, 300); await p.waitForTimeout(300); t.check('e tirar o mouse fecha', !await open());
      await p.keyboard.press('Shift'); await guard.focus(); await p.waitForTimeout(200); t.check('o foco pelo teclado também explica', await open());
    }
  }],
  ['osso', async (p, t) => {
    // A arma de osso do Rei (src/game/king.js, Encantamento Fixo): a linha da peça no inventário, o arcanista recusando, a luta
    // com marcas e o cartão de resultado de uma vitória sobre o Rei (pelo caminho de verdade: Game.applyFightResult).
    await newRun(p, { level: 30, time: 14, city: 'porto' });
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'sombras'; h.equipment.weapon = 'ob_w_sword_2'; h.enchants.ob_w_sword_2 = 'sangue'; AoB.Save.write(1, st); });
    await go(p, 'plaza'); await t.scene('plaza'); await p.waitForTimeout(900); await closeTips(p);
    await p.evaluate(() => AoB.Panels.sheet('gear')); await p.waitForTimeout(500);
    await p.click('.inv-slot[data-slot="weapon"]'); await p.waitForTimeout(350);
    t.check('Inventário: a Espada de Osso do Rei mostra o Encantamento Fixo', await p.locator('.panel :text("Encantamento Fixo")').count() > 0 && await p.locator('.panel :text("Espada de Osso do Rei")').count() > 0);
    await t.layout('inventário/arma de osso'); await t.shot('osso_inventario'); await p.evaluate(() => AoB.UI.closeAll());
    await p.evaluate(() => AoB.Panels.shop('arcane')); await p.waitForTimeout(450); await p.click('.panel .tab:has-text("Encantar")'); await p.waitForTimeout(400);
    t.check('Arcanista: com a arma de osso, nenhum encantamento se compra', await p.evaluate(() => { const bs = [...document.querySelectorAll('.panel .ench-card .btn, .panel .ench-card button')]; return bs.length > 0 && bs.every(b => b.disabled || b.getAttribute('aria-disabled') === 'true'); }));
    await t.layout('arcanista/arma de osso'); await t.shot('osso_arcanista'); await p.evaluate(() => AoB.UI.closeAll());
    // luta com a arma de osso: as marcas aparecem e a luta termina sem erro. Brasa Viva marca sem sorteio (o estouro da 3ª brasa),
    // então a prova não depende da semente do rival do dia; a Lâmina Sedenta (20%) ficou só nas fotos acima
    await p.evaluate(() => { const h = window.__st.hero; h.enchants.ob_w_sword_2 = 'fogo'; AoB.Save.write(1, window.__st); });
    await go(p, 'combat', 'G.quickDuels(window.__st)[0]'); await t.scene('combat', 8000); await p.waitForTimeout(1200); await closeTips(p);
    let marked = false;
    for (let i = 0; i < 400 && !marked; i++) {
      const s = await p.evaluate(() => { const c = window.__aob && __aob.combat; return c ? { phase: c.phase, over: c.B.over, mk: !!(c.B.e.status.fixmark) } : { gone: true }; });
      if (s.gone || s.over) break; if (s.mk) { marked = true; break; }
      if (s.phase !== 'input') { await p.waitForTimeout(60); continue; }
      await p.evaluate(() => { const B = __aob.combat.B; B.e.hp = B.e.d.hpMax; });      // o rival não cai antes da 3ª brasa (a prova é a marca)
      if (i % 15 === 14) await closeTips(p);
      const opts = await p.evaluate(() => { const B = __aob.combat.B; return __aob.Game.Combat.options(B, B.p).filter(o => o.ok).map(o => o.id || o.type); });
      await p.keyboard.press(opts.includes('strike') ? 'Space' : opts.includes('advance') ? 'KeyD' : 'KeyS'); await p.waitForTimeout(90);
    }
    t.check('Luta: a arma de osso deixa Marca do Osso no rival', marked);
    await p.waitForTimeout(500); await t.shot('osso_luta_marca');
    t.check('Luta: termina com a arma de osso', await fightToEnd(p));
    // vitória sobre o Rei: o cartão mostra a bênção, o pente e a arma de osso nova
    await p.evaluate(() => { AoB.UI.closeAll(); const st = window.__st, G = AoB.Game, h = st.hero; h.equipment.weapon = 'w_axe_2'; h.enchants.w_axe_2 = 'fogo'; st.world.time = 22;
      const def = G.kingFoe(st, { door: 'kills' }), B = G.Combat.create({ hero: G.fighterFromHero(h), foe: G.fighterFromFoe(def), seed: 5, foeDef: def }); G.Combat.begin(B);
      B.over = true; B.result = 'win'; B.e.hp = 0; const rw = G.applyFightResult(st, B, def, 'win');
      AoB.ResultUI.show({ state: st, foe: def, B, rewards: rw, slot: 1, result: 'win', ret: () => {} }); });
    await p.waitForTimeout(2500);
    t.check('Resultado: a vitória sobre o Rei mostra o Machado de Osso do Rei com Encantamento Fixo', await p.locator(':text("Machado de Osso do Rei")').count() > 0 && await p.locator(':text("Encantamento Fixo")').count() > 0);
    await t.layout('resultado/rei vencido'); await t.shot('osso_resultado');
  }],
  ['alquimia', async (p, t) => {
    // A Destilaria do Vale (src/game/alchemy.js): colher em vez de comer, destilar com e sem ingrediente, a receita trancada,
    // o elixir e o frasco na luta, e o vampiro que não bebe a poção comum.
    await newRun(p, { level: 12, time: 11, city: 'porto', mats: { po_fada: 2 } });
    const click = re => p.evaluate(re => { const b = [...document.querySelectorAll('.panel button')].reverse().find(x => new RegExp(re).test(x.textContent.trim()) && !x.disabled); if (b) b.click(); return !!b; }, re);
    const at = async x => { await p.evaluate(x => AoB.qaRegion.tp(x), x); await p.waitForTimeout(700); await closeTips(p); await p.evaluate(() => AoB.qaRegion.use()); await p.waitForTimeout(600); await closeTips(p); };
    await p.waitForFunction(() => !AoB.Engine.busy, null, { timeout: 8000 });          // o passo anterior pode acabar no meio de uma transição
    await p.evaluate(() => { const st = window.__st; AoB.Game.startRoad(st, 'gorkhal'); AoB.Engine.go('region', { state: st, slot: 1, id: 'cogumelos' }, { instant: true }); });
    await t.scene('region', 8000); await p.waitForTimeout(1100); await closeTips(p); await p.evaluate(() => AoB.UI.closeAll());
    await at(800); await t.layout('cogumelos/mancha'); await t.shot('mancha');
    t.check('a mancha dá para comer ou colher', await p.locator('.panel button:has-text("Comer")').count() === 1 && await p.locator('.panel button:has-text("Colher")').count() === 1);
    await click('^Colher'); await p.waitForTimeout(400);
    t.check('colher dá o cogumelo como ingrediente', await p.evaluate(() => Object.keys(window.__st.hero.mats).some(k => k.startsWith('cog_') && window.__st.hero.mats[k] === 1)));
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(250);
    // a cor da mancha é sorteada: tira o que foi colhido, para a conferência de "falta ingrediente" não depender da sorte
    await p.evaluate(() => { const m = window.__st.hero.mats; for (const k in m) if (k.startsWith('cog_')) delete m[k]; });
    await at(1680); await t.layout('destilaria/sem ingrediente'); await t.shot('destilaria_vazia');
    t.check('Destilaria: um frasco por receita numa prateleira por posto, as de cima trancadas', await p.locator('.alch__bottle').count() === 14 && await p.locator('.alch__bottle.is-locked').count() === 11 && await p.locator('.alch__tier').count() === 5, await p.locator('.alch__bottle').count());
    t.check('os frascos e ingredientes são desenhados', await p.evaluate(() => [...document.querySelectorAll('.alch__bottle img, .alch__hero img')].every(i => i.src.startsWith('data:image/png') && i.naturalWidth > 0) && document.querySelectorAll('.alch__bottle img').length === 14));
    await p.click('.alch__bottle[data-recipe="r_vento"]'); await p.waitForTimeout(250); await t.layout('destilaria/falta');
    t.check('sem ingrediente o Destilar não age e o que falta aparece', await p.evaluate(() => { const b = document.querySelector('.alch__bench[data-bench="r_vento"]'); return !!b && !!b.querySelector('.alch__slot.is-miss[data-need="cog_anil"]') && b.querySelector('.btn').getAttribute('aria-disabled') === 'true'; }));
    await p.click('.alch__bottle[data-recipe="r_seiva"]'); await p.waitForTimeout(250); await t.layout('destilaria/trancada'); await t.shot('destilaria_trancada');
    t.check('receita trancada mostra o que pede e o posto, sem botão', await p.evaluate(() => { const b = document.querySelector('.alch__bench'); return b.querySelectorAll('.alch__slot').length === 2 && !b.querySelector('.btn') && /Mestre-alquimista/.test(b.textContent); }));
    await p.evaluate(() => AoB.UI.closeAll()); await p.evaluate(() => { const h = window.__st.hero; h.mats.cog_rubro = 1; h.mats.po_fada = 2; }); await p.waitForTimeout(300);
    await at(1680);
    await p.click('.alch__bottle[data-recipe="r_forca"]'); await p.waitForTimeout(250); await t.layout('destilaria/pronta'); await t.shot('destilaria_pronta');
    await p.click('.alch__bench .btn'); await p.waitForTimeout(260); await t.shot('destilaria_voando'); await p.waitForTimeout(900); await t.shot('destilaria_feita'); await t.layout('destilaria/feita');
    t.check('destilar entrega o elixir e gasta o ingrediente', await p.evaluate(() => { const h = window.__st.hero; return h.inventory.elx_forca === 1 && !(h.mats.cog_rubro > 0) && h.mats.po_fada === 1 && h.alchXp > 0; }), await p.evaluate(() => window.__st.hero.inventory));
    await p.evaluate(() => AoB.UI.closeAll()); await p.evaluate(() => AoB.Guide.open('alquimia')); await p.waitForTimeout(500); await t.layout('guia/alquimia'); await t.shot('guia');
    t.check('o guia tem a página de alquimia', await p.locator('.panel :text("A Destilaria do Vale")').count() > 0);
    await p.evaluate(() => AoB.UI.closeAll()); await p.waitForTimeout(250);
    // na luta: o elixir de força e o frasco
    const myTurn = async () => { await p.waitForFunction(() => __aob.combat && __aob.combat.phase === 'input', null, { timeout: 30000 }); await p.waitForTimeout(350); await closeTips(p); await p.waitForTimeout(150); };
    await p.evaluate(() => { const h = window.__st.hero; h.inventory.frasco_veneno = 1; });
    await go(p, 'combat', 'G.quickDuels(window.__st)[1]'); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p); await myTurn();
    await p.keyboard.press('KeyI'); await p.waitForTimeout(400); await t.layout('luta/itens'); await t.shot('luta_itens');
    await p.click('.panel .card--btn:has-text("Elixir de Força")'); await p.waitForFunction(() => __aob.combat.B.p.status.fury, null, { timeout: 8000 }).catch(() => {});
    t.check('beber o elixir dá Fúria', await p.evaluate(() => !!__aob.combat.B.p.status.fury));
    // o frasco vai de 2 a 5 casas, e o rival pode ter andado no turno dele
    await myTurn(); await p.evaluate(() => { const B = __aob.combat.B; B.e.d.statusResist = 0; B.p.pos = 3; B.e.pos = 6; }); await p.keyboard.press('KeyI'); await p.waitForTimeout(400);
    await p.click('.panel .card--btn:has-text("Frasco Venenoso")'); await p.waitForTimeout(650); await t.shot('frasco');
    await p.waitForFunction(() => __aob.combat.B.e.status.poison || __aob.combat.B.over, null, { timeout: 8000 }).catch(() => {});
    t.check('o frasco envenena o rival', await p.evaluate(() => !!__aob.combat.B.e.status.poison));
    // o vampiro: a comum aparece apagada com o motivo, a de Essência vale
    await p.evaluate(() => { const st = window.__st, h = st.hero; h.lineage = 'sangue'; h.inventory = { pot_hp_m: 2, pot_essencia: 1 }; h.hpf = 1; });
    await go(p, 'combat', 'G.quickDuels(window.__st)[1]'); await t.scene('combat'); await p.waitForTimeout(1600); await closeTips(p); await myTurn();
    await p.keyboard.press('KeyI'); await p.waitForTimeout(450); await t.layout('luta/vampiro'); await t.shot('vampiro_itens');
    const vamp = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.panel .card--btn')].map(c => [c.textContent.includes('Essência') ? 'ess' : 'comum', [c.getAttribute('aria-disabled'), c.dataset.why]])));
    t.check('vampiro: a poção comum fica apagada com o motivo e a de Essência não', vamp.comum && vamp.comum[0] === 'true' && /Essência/.test(vamp.comum[1]) && vamp.ess && vamp.ess[0] === 'false', vamp);
    await p.evaluate(() => AoB.UI.closeAll());
  }],
];

// ---------- execução ----------
const browser = await chromium.launch({ headless: true, executablePath: process.env.PW_CHROME || undefined, args: ['--no-sandbox'] });
let failures = 0; const t0 = Date.now();
// --part: do início ao "continuar" os passos usam a MESMA partida, um depois do outro, então ficam juntos na parte 1; os seguintes
// criam a própria partida (newRun) e se dividem em rodízio, com a parte 1 por último porque já leva a corrente
const CHAIN = STEPS.findIndex(x => x[0] === 'continuar') + 1;
const partOf = name => { const i = STEPS.findIndex(x => x[0] === name); return i < CHAIN ? 1 : ((i - CHAIN + 1) % PARTS) + 1; };
for (const [W, H] of SIZES) {
  const phone = W < 1000;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('erro: ' + e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('response', r => { if (r.status() >= 400) errs.push(`HTTP ${r.status()} ${r.url().replace(BASE.split('index')[0], '')}`); });
  await p.goto(BASE); await p.waitForFunction(() => window.AoB && AoB.gameReady, null, { timeout: 30000 }); await p.evaluate(() => AoB.gameReady);
  console.log(`\n${W}×${H}${phone ? ' (celular, toque)' : ''}`);
  for (const [name, fn] of STEPS) {
    if (ONLY && !name.includes(ONLY)) continue;
    if (partOf(name) !== PART) continue;
    const probs = [], e0 = errs.length, s0 = Date.now();
    const t = {
      check: (what, cond, detail) => { if (!cond) probs.push(what + (detail === undefined ? '' : ' → ' + JSON.stringify(detail).slice(0, 160))); },
      scene: (id, ms = 6000) => p.waitForFunction(id => AoB.Engine.sceneId === id, id, { timeout: ms }).catch(async () => probs.push(`cena ${id} não abriu (está em ${await p.evaluate(() => AoB.Engine.sceneId)})`)),
      layout: async where => { const o = await p.evaluate(OFF_PANEL); if (o.length) probs.push(`fora do painel em ${where}: ${o.join('; ')}`); },
      shot: n => SHOTS ? p.screenshot({ path: path.join(SHOTS, `${W}x${H}_${name}_${n}.png`) }) : null,
    };
    try { await fn(p, t); } catch (e) { probs.push('parou: ' + e.message.split('\n')[0]); await t.shot('falha'); }
    for (const e of errs.slice(e0)) probs.push(e);
    console.log(`  ${probs.length ? '✗' : '✓'} ${name.padEnd(10)} ${((Date.now() - s0) / 1000).toFixed(1)} s`);
    for (const x of probs) console.log('      ' + x);
    failures += probs.length;
  }
  await ctx.close();
}
await browser.close(); server.close();
console.log(`\n${failures ? failures + ' problema(s)' : 'tudo certo'} em ${((Date.now() - t0) / 1000).toFixed(0)} s` + (SHOTS ? ` · fotos em ${SHOTS}` : ''));
process.exit(failures ? 1 : 0);
