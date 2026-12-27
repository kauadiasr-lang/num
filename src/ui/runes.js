/* Runas na interface: a aba "Forja rúnica" da Ferraria de Kharzum, a aba "Ateliê" do Mercado Arcano de Sylvaneth, o minijogo do
 * martelo, o broto do ateliê e a página do guia. A regra vive em src/game/runes.js (pura e testada); aqui só se mostra, se explica
 * o custo ANTES de pagar e se responde com som e movimento.
 *
 * O minijogo usa um botão só ("Bater") e o deixa com o foco: Espaço/Enter acionam o botão focado (src/core/input.js não age em
 * dobro), o "confirmar" do controle também (UI.pollNav) e o toque é um toque. Assim ele respeita qualquer tecla que o jogador
 * tenha trocado, sem ler tecla crua nenhuma. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, P = AoB.Panels, Run = AoB.Run;
  const reduce = () => AoB.Settings.get('reduceMotion');

  // ---------- faíscas (DOM): saem do ponto onde o martelo bateu ----------
  function sparks(host, x, n, color) {
    if (reduce()) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + AoB.cosmetic.float(-1.2, 1.2), d = AoB.cosmetic.float(28, 70);
      const s = el('i', { class: 'forge__spark', style: { left: (x * 100) + '%', '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d + 'px', background: color } });
      host.append(s); g.setTimeout(() => s.remove(), 600);
    }
  }

  /** Posto no ofício de forja, com a folga que ele dá (a dica explica o que muda). */
  function rankChip(rk) {
    const z = Math.round(D.forgeEase.zone * rk.r * 100), p = Math.round(D.forgeEase.period * rk.r * 100);
    return UI.chip('anvil', rk.name, 'chip--sm forge__rank', rk.r ? `Ofício de forja: o ponto dourado ${z}% maior e a marca ${p}% mais lenta. Cada forja ensina mais.` : 'Ofício de forja: cada forja ensina, e o martelo fica mais fácil a cada posto.');
  }

  const Forge = AoB.Forge = {
    // Largura do "ponto" e tempo de ida e volta de cada batida: o metal esfria, o ponto encolhe e a marca acelera.
    // Medido no meio da barra (onde a marca é mais rápida): o ponto dura ~150, ~100 e ~70 ms; o miolo, metade disso.
    // No modo assistido (Ajustes) a marca anda 35% mais devagar: a nota continua vindo da mão do jogador, só com mais folga.
    // O ofício de forja (Game.forgeEase, src/game/runes.js) dá folga por posto: ponto mais largo, marca mais lenta.
    ZONE: [0.26, 0.21, 0.17], PERIOD: [1.8, 1.5, 1.25],
    ease: { zone: 1, period: 1 },
    zone(i) { return Math.min(0.6, (this.ZONE[i] || 0.17) * this.ease.zone); },
    period(i) { return (this.PERIOD[i] || 1.25) * this.ease.period * (AoB.Settings.get('assist') ? 1.35 : 1); },
    /** Nota de uma batida: distância da marca ao centro do ponto (frações da barra). Miolo = metade do meio do ponto. */
    score(x, center, w) { const d = Math.abs(x - center); return d <= w / 4 ? 2 : d <= w / 2 ? 1 : 0; },

    /** Minijogo do martelo. onDone(hits) grava a runa e devolve { g, got, prev, up }; a tela mostra o resultado. */
    hammer(o) {
      return new Promise(resolve => {
        const R = D.runes[o.rune], C = D.runeCultures.anao, hits = [], hero = o.hero || (AoB.Run.state && AoB.Run.state.hero);
        const rk0 = Game.forgeRank(hero); Forge.ease = Game.forgeEase(hero);
        const zone = el('div', { class: 'forge__zone' }, el('div', { class: 'forge__core' })), mark = el('div', { class: 'forge__mark' });
        const bar = el('div', { class: 'forge__bar', 'aria-hidden': 'true' }, el('div', { class: 'forge__heat' }), zone, mark);
        const pips = el('div', { class: 'forge__pips', 'aria-label': 'Batidas' }, ...[0, 1, 2].map(() => el('span', { class: 'forge__pip' })));
        const touch = AoB.Input.mode === 'touch';
        const tip = el('p', { class: 'prose forge__tip' }, touch ? 'Toque em Bater quando a marca passar pelo ponto dourado. O centro vale mais.' : 'Bata quando a marca passar pelo ponto dourado. O centro vale mais.');
        const strike = UI.btn('Bater', { variant: 'primary', icon: 'hammer', key: 'confirm', cls: 'forge__strike', sfx: 'none' });    // as batidas: logo abaixo (press)
        const head = el('div', { class: 'forge__head' }, el('span', { class: 'ench-ico', html: I().svg(R.icon, 26) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, R.name), el('div', { class: 'item__meta' }, `${o.item.name}${o.prev >= 0 ? ` · hoje no grau ${D.runeGrades[o.prev]}` : ''}`)),
          rankChip(rk0));
        const wrap = el('div', { class: 'forge', style: { '--rc': C.color } }, head, pips, bar, tip, strike);
        const h = UI.open({ id: 'forge', title: 'Forja de Kharzum', icon: 'anvil', width: '30rem', body: wrap, closable: false, silent: true, cls: 'panel--small' });
        AoB.Audio.play('fire', { vol: 0.35 });
        let i = 0, t0 = performance.now(), zc = 0.5, raf = 0, done = false, qaX = null;
        const place = () => { const w = Forge.zone(i); zc = AoB.cosmetic.float(0.2 + w / 2, 0.92 - w / 2); zone.style.left = ((zc - w / 2) * 100) + '%'; zone.style.width = (w * 100) + '%'; t0 = performance.now(); };
        // a marca vai e volta num cosseno: devagar nas pontas, rápida no meio (onde o ponto costuma estar)
        const pos = now => { if (qaX !== null) return qaX; const p = Forge.period(i), ph = (((now - t0) / 1000) % p) / p; return 0.5 - 0.5 * Math.cos(ph * 2 * Math.PI); };
        const tick = now => { if (done) return; const x = pos(now); mark.style.left = (x * 100) + '%'; bar.style.setProperty('--heat', x.toFixed(3)); raf = g.requestAnimationFrame(tick); };
        // A batida vale no instante em que o dedo DESCE (ou a tecla desce), pelo carimbo de tempo do próprio evento. Antes valia o
        // 'click', que no toque só sai quando o dedo sobe e, no Espaço de um botão com foco, quando a tecla sobe: ~70–100 ms depois,
        // o bastante para a marca da terceira batida atravessar o ponto inteiro (no meio da barra ele dura ~70 ms).
        let lastPress = -1e9;
        const press = ts => { lastPress = performance.now(); hit(ts); };
        strike.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); press(e.timeStamp); });
        strike.addEventListener('keydown', e => { if (e.repeat || !(e.code === 'Space' || e.code === 'Enter' || (AoB.Input.bindings.confirm || []).includes(e.code))) return; e.preventDefault(); press(e.timeStamp); });
        strike.onclick = () => { if (performance.now() - lastPress > 400) hit(); };      // clique sem toque nem tecla (leitor de tela, teste)
        function hit(ts) {
          if (done || i >= 3) return;
          const now = performance.now(), at = ts && ts <= now && now - ts < 250 ? ts : now;
          const x = pos(at), sc = Forge.score(x, zc, Forge.zone(i)); qaX = null;
          hits.push(sc);
          const pip = pips.children[i]; pip.classList.add(['is-miss', 'is-good', 'is-best'][sc]); pip.innerHTML = I().svg(['close', 'check', 'star'][sc], 14);
          AoB.Audio.play('forge', { vol: 0.9, rate: [0.78, 1, 1.12][sc] }); if (sc === 2) AoB.Audio.play('clash', { vol: 0.4, rate: 1.35 }); if (sc === 0) AoB.Audio.play('hit_blunt', { vol: 0.5, rate: 0.7 });
          sparks(bar, x, [3, 8, 16][sc], ['#a0a0a0', '#ffb04a', '#fff0a0'][sc]);
          bar.classList.remove('is-hit'); void bar.offsetWidth; bar.classList.add('is-hit');
          i++;
          if (i < 3) { place(); tip.textContent = i === 1 ? 'De novo. O metal esfria: a marca corre mais.' : 'Último golpe!'; }
          else finish();
        }
        function finish() {
          done = true; g.cancelAnimationFrame(raf);
          const r = o.onDone(hits.slice()) || { g: Game.forgeGrade(hits), got: Game.forgeGrade(hits), prev: -1, up: true, xp: Game.forgeXpFor(hits), rank: rk0, rankUp: false };
          bar.remove(); tip.remove(); strike.remove();
          const kept = r.prev > r.got;
          const res = el('div', { class: `forge__res is-g${r.g}` }, el('span', { class: 'forge__glyph', html: I().svg(R.icon, 40) }),
            el('b', { class: 'forge__grade' }, `Grau ${D.runeGrades[r.g]}`),
            el('div', { class: 'item__meta' }, kept ? `As batidas de hoje dariam o grau ${D.runeGrades[r.got]}: a runa fica no ${D.runeGrades[r.g]}, que já tinha.` : R.desc(r.g)));
          const ok = UI.btn('Pronto', { variant: 'primary', onClick: () => { h.close(); resolve(r); } });
          // o ofício: quanto a sessão ensinou, a barra até o próximo posto e, se subiu, o que muda na próxima forja
          const rk = r.rank || Game.forgeRank(hero), span = rk.next == null ? 1 : rk.next - rk.at, fill = rk.next == null ? 1 : (rk.xp - rk.at) / span;
          const craft = el('div', { class: 'forge__craft' + (r.rankUp ? ' is-up' : '') },
            el('div', { class: 'row' }, el('span', { html: I().svg('anvil', 15) }), el('b', null, `+${r.xp || 0} de ofício`),
              el('span', { class: 'grow faint' }, rk.next == null ? `${rk.name} · o ofício está completo` : `${rk.name} · ${rk.xp - rk.at} de ${span} para ${D.forgeRanks[rk.r + 1].name}`)),
            el('div', { class: 'forge__xpbar' }, el('i', { style: { width: Math.round(fill * 100) + '%' } })),
            r.rankUp ? el('div', { class: 'item__meta forge__up' }, `Agora você é ${rk.name}: o ponto dourado fica ${Math.round(D.forgeEase.zone * rk.r * 100)}% maior e a marca ${Math.round(D.forgeEase.period * rk.r * 100)}% mais lenta.`) : null);
          if (r.rankUp) { const old = head.querySelector('.forge__rank'), nu = rankChip(rk); nu.classList.add('bump'); if (old) old.replaceWith(nu); }   // o posto novo já no alto
          wrap.append(res, craft, ok); ok.focus();
          AoB.Audio.play(['reveal_uncommon', 'reveal_rare', 'reveal_legend'][r.g], { delay: 0.12 });
          if (r.rankUp) AoB.Audio.play('levelup', { vol: 0.7, delay: 0.75, caption: 'Subiu de posto na forja' });
        }
        place(); raf = g.requestAnimationFrame(tick);
        g.requestAnimationFrame(() => strike.focus());
        // ?qa=1: o passeio de testes põe a marca num ponto exato (aim) e bate; sem isso o teste dependeria da velocidade da máquina.
        // A marca fica PARADA no ponto até a batida: entre a mira e a tecla Espaço do teste passam dezenas de milissegundos, e na
        // terceira batida (a marca mais rápida) isso bastava para sair do miolo (medido: 3 falhas em 7 passeios no celular)
        if (AoB.qa) Forge._qa = { hit, hits, zone: () => zc, width: () => Forge.zone(i), period: () => Forge.period(i), pos: () => pos(performance.now()),
          aim(x) { qaX = Math.min(1, Math.max(0, x)); } };
      });
    },

    /** Ateliê: a semente da runa brota (sem sorteio). onDone() grava; a tela mostra o grau I e o quanto falta para crescer. */
    sprout(o) {
      return new Promise(resolve => {
        const R = D.runes[o.rune], C = D.runeCultures.elfo, r = o.onDone() || { g: 0 };
        const leaves = el('div', { class: 'sprout__leaves', 'aria-hidden': 'true' }, ...[0, 1, 2, 3, 4].map(k => el('i', { style: { '--k': k } })));
        const res = el('div', { class: 'forge__res is-g0' }, el('span', { class: 'forge__glyph', html: I().svg(R.icon, 40) }), el('b', { class: 'forge__grade' }, 'Grau I'),
          el('div', { class: 'item__meta' }, R.desc(0)), el('div', { class: 'item__meta' }, `Cresce com as vitórias usando ${o.item.name}: grau II com ${D.runeGrowth[0]}, grau III com ${D.runeGrowth[1]}.`));
        const ok = UI.btn('Pronto', { variant: 'primary', onClick: () => { h.close(); resolve(r); } });
        const wrap = el('div', { class: 'forge sprout', style: { '--rc': C.color } }, leaves, res, ok);
        const h = UI.open({ id: 'sprout', title: 'Ateliê de Sylvaneth', icon: 'leaf', width: '28rem', body: wrap, closable: false, silent: true, cls: 'panel--small' });
        AoB.Audio.play('step_grass', { vol: 0.6 }); AoB.Audio.play('heal', { vol: 0.5, rate: 1.25, delay: 0.25 }); AoB.Audio.play('reveal_uncommon', { delay: 0.7 });
        g.requestAnimationFrame(() => ok.focus());
      });
    },
  };

  // ---------- aba da forja / do ateliê ----------
  const sel = {};
  /** Linha de runa de uma peça (lista de itens, inventário): ícone, nome, grau e verbo, na cor da cultura. */
  P.runeLine = function (id) {
    const r = Game.runeOf(Run.state.hero, id); if (!r) return null;
    const R = D.runes[r.id], C = D.runeCultures[R.culture], gr = Game.runeGrade(r);
    return el('div', { class: 'item__meta ench-line', style: { color: C.color } }, el('span', { html: I().svg(R.icon, 13) }), ` ${R.name} ${D.runeGrades[gr]}: ${R.verb.toLowerCase()}`);
  };
  P.runeBox = function (redraw, cult) {
    const state = Run.state, hero = state.hero, C = D.runeCultures[cult], M = D.mats[C.mat], box = el('div', { class: 'stack' });
    box.append(el('p', { class: 'prose muted' }, C.how + (cult === 'anao' ? ' Forjar de novo a mesma runa nunca baixa o grau.' : ' Trocar por outra runa recomeça o crescimento.') + ' A mesma runa em duas peças vale uma vez só (a de grau maior).'));
    // o ofício de forja aparece na própria forja: o posto e quanto falta para o próximo (o martelo fica mais fácil a cada um)
    if (cult === 'anao') { const rk = Game.forgeRank(hero); box.append(el('div', { class: 'row forge__office' }, rankChip(rk),
      el('span', { class: 'faint', style: { fontSize: '.82rem' } }, rk.next == null ? 'Ofício completo: o martelo dá toda a folga que pode.' : `${rk.xp - rk.at} de ${rk.next - rk.at} de ofício para ${D.forgeRanks[rk.r + 1].name}. Cada forja ensina, mesmo a ruim.`))); }
    box.append(el('div', { class: 'row' }, UI.chip(M.icon, `${hero.mats[C.mat] || 0} × ${M.name}`, 'chip--mat'), el('span', { class: 'faint', style: { fontSize: '.82rem' } }, M.desc.split('.').slice(1, 2).join('.').trim() || '')));
    const pieces = [...new Set([...Object.values(hero.equipment), ...hero.bag].filter(id => id && id !== 'bare' && D.item(id) && C.slots.includes(D.item(id).slot)))];
    if (!pieces.length) { box.append(el('p', { class: 'prose' }, cult === 'anao' ? 'Você não tem armaduras para gravar.' : 'Você não tem arma, arremesso, anel ou amuleto para cultivar.')); return box; }
    if (!pieces.includes(sel[cult])) sel[cult] = pieces[0];
    const pick = el('div', { class: 'ench-weapons' });
    for (const id of pieces) {
      const it = D.item(id), r = Game.runeOf(hero, id), R = r && D.runes[r.id], RC = R && D.runeCultures[R.culture];
      const b = el('button', { class: 'ench-wpn' + (id === sel[cult] ? ' is-on' : ''), type: 'button', 'aria-pressed': String(id === sel[cult]), 'data-piece': id, style: R ? { '--ench': RC.color } : null },
        el('span', { class: 'item__ico', html: I().item(it, 22) }), el('span', { class: 'grow' }, el('b', null, it.name), el('small', null, Object.values(hero.equipment).includes(id) ? 'Equipada' : 'Na bolsa')),
        R ? el('span', { class: 'ench-dot', html: I().svg(R.icon, 16), 'data-tip': `${R.name} ${D.runeGrades[Game.runeGrade(r)]}` }) : null);
      b.addEventListener('click', () => { sel[cult] = id; AoB.Audio.play('ui_tab'); redraw(); });
      pick.append(b);
    }
    box.append(pick);
    const pid = sel[cult], it = D.item(pid), cur = Game.runeOf(hero, pid), price = Game.runePrice(it), n = Game.runeMat(it);
    box.append(el('p', { class: 'item__meta' }, `Gravar em ${it.name} custa ${AoB.fmt(price)} de ouro e ${Game.matLabel ? Game.matLabel(C.mat, n) : n + ' × ' + M.name}.`));
    for (const rid of D.runeOrder.filter(x => D.runes[x].culture === cult)) {
      const R = D.runes[rid], ck = Game.canRune(state, pid, rid), isCur = !!cur && cur.id === rid, gNow = isCur ? Game.runeGrade(cur) : 0;
      const grow = isCur && cult === 'elfo' && gNow < 2 ? `Vitórias com a peça: ${cur.w} de ${D.runeGrowth[gNow]} para o grau ${D.runeGrades[gNow + 1]}.` : null;
      const card = el('div', { class: 'card row ench-card' + (isCur ? ' is-cur' : ''), 'data-rune': rid, style: { '--ench': C.color } },
        el('span', { class: 'ench-ico', html: I().svg(R.icon, 26) }),
        el('div', { class: 'grow' }, el('div', { class: 'item__name' }, R.name, ' ', el('span', { class: 'chip chip--sm' }, R.verb)), el('div', { class: 'item__meta' }, R.desc(gNow)),
          grow ? el('div', { class: 'item__meta', style: { color: C.color } }, grow) : null));
      if (isCur) card.append(UI.chip('check', `Na peça · grau ${D.runeGrades[gNow]}`, 'chip--gold'));
      if (!isCur || (cult === 'anao' && gNow < 2)) {
        const label = cult === 'anao' ? (isCur ? 'Forjar de novo' : 'Forjar') : 'Cultivar';
        card.append(UI.btn(label, { variant: 'primary', cls: 'btn--sm', icon: cult === 'anao' ? 'hammer' : 'leaf', sfx: 'none', disabled: !ck.ok, why: ck.why || '', onClick: async () => {
          if (cur && cur.id !== rid && !(await UI.confirm({ title: 'Trocar a runa?', text: `${it.name} perde ${D.runes[cur.id].name} (grau ${D.runeGrades[Game.runeGrade(cur)]}) e ganha ${R.name}.`, yes: label }))) return;
          if (!Game.canRune(state, pid, rid).ok) { AoB.Audio.play('ui_deny'); return; }
          if (cult === 'anao') await Forge.hammer({ rune: rid, item: it, prev: isCur ? cur.g : -1, onDone: hits => Game.engraveRune(state, pid, rid, hits) });
          else await Forge.sprout({ rune: rid, item: it, onDone: () => Game.engraveRune(state, pid, rid) });
          AoB.bus.emit('gold-changed'); Run.save(); redraw();
        } }));
      }
      box.append(card);
    }
    return box;
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'runas', label: 'Runas', icon: 'anvil', order: 56, build() {
    const A = D.runeCultures.anao, E = D.runeCultures.elfo;
    // os três graus num rótulo só (o texto descreve o grau I; o rótulo mostra até onde cresce)
    const nums = id => (id === 'crisol' ? '1 · 2 · 3 vezes' : D.runeNums[id].map(n => Math.round(n * 100) + '%').join(' · '));
    const entry = id => { const R = D.runes[id]; return { icon: R.icon, name: R.name, tags: [['bolt', R.verb], ['star', `I · II · III: ${nums(id)}`]], text: R.desc(0) }; };
    return [
      { title: 'Dois ofícios', intro: 'A runa é o terceiro verbo de uma peça: a regra diz o que a peça faz, o encantamento muda o que a arma faz ao acertar, a runa muda a luta de outro jeito. Fica presa à peça (vender a última cópia leva a runa).', steps: [
        { icon: A.icon, name: A.place, text: `${A.how} Custa ouro e Ferro-Estrela. Forjar de novo a mesma runa nunca baixa o grau.` },
        { icon: E.icon, name: E.place, text: `${E.how} Grau II com ${D.runeGrowth[0]} vitórias, III com ${D.runeGrowth[1]}. Custa ouro e Seiva Ancestral.` },
        { icon: 'anvil', name: 'Ofício de forja', text: (() => { const R = D.forgeRanks, Z = D.forgeEase; return `Cada forja ensina: ${D.forgeXp.base} de ofício, mais as notas das três batidas (errar todas ainda conta). Seis postos, de ${R[0].name} a ${R[R.length - 1].name} (${R[R.length - 1].xp} de ofício); cada posto deixa o ponto dourado ${Math.round(Z.zone * 100)}% maior e a marca ${Math.round(Z.period * 100)}% mais lenta. A batida vale no instante em que o dedo ou a tecla desce.`; })() },
        { icon: 'star', name: 'Ferro-Estrela', text: D.mats.ferro_estrela.desc },
        { icon: 'swap', name: 'Uma de cada', text: 'Até oito runas diferentes ao mesmo tempo, uma por peça. A mesma runa em duas peças vale uma vez, com o grau maior.' }] },
      { title: 'Runas anãs (armaduras)', intro: 'Esperar o inimigo cansar.', entries: D.runeOrder.filter(id => D.runes[id].culture === 'anao').map(entry) },
      { title: 'Runas élficas (arma, arremesso, anel, amuleto)', intro: 'A distância e o tempo certos.', entries: D.runeOrder.filter(id => D.runes[id].culture === 'elfo').map(entry) },
      { title: 'Estados novos', entries: ['tired', 'burden'].map(id => ({ icon: D.statuses[id].icon, name: D.statuses[id].name, text: D.statuses[id].desc })) },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
