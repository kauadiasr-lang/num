/* Criação do herói — uma tela só, já preenchida: o jogador pode apertar "Começar" na hora (jogando em segundos) ou mexer em
 * origem, estilo, atributos e aparência com a prévia do gladiador mudando ao vivo ao lado. Cada escolha responde com som e
 * com um golpe do boneco, e o que cada opção faz fica escrito antes de escolher. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, UI = AoB.UI, doc = g.document, clamp = AoB.clamp;

  // Padrões por origem: o herói já nasce com personalidade (o jogador só mexe se quiser). A pele aqui é só a primeira sugestão:
  // nenhuma raça tem cor fixa, e a cor que o jogador escolheu fica mesmo trocando de origem (touched.skin).
  const LOOK0 = {
    humano: { skin: 1, hair: 1, hairStyle: 0, beard: 1, tint: 0, plume: 0 },
    orc: { skin: 6, hair: 0, hairStyle: 1, beard: 0, tint: 5, plume: 0 },
    elfo: { skin: 0, hair: 3, hairStyle: 2, beard: 0, tint: 2, plume: 2 },
    anao: { skin: 2, hair: 5, hairStyle: 3, beard: 2, tint: 3, plume: 1 },
  };
  // Distribuição inicial sugerida por estilo (a mesma usada nos bots de balanceamento): soma 8 pontos.
  const ALLOC = {
    colosso: { for: 4, agi: 1, int: 0, def: 2, pre: 0, sor: 1 }, danca: { for: 1, agi: 4, int: 0, def: 1, pre: 1, sor: 1 },
    muralha: { for: 2, agi: 0, int: 0, def: 4, pre: 1, sor: 1 }, predador: { for: 0, agi: 2, int: 0, def: 1, pre: 4, sor: 1 },
  };
  const SIGNS = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);

  AoB.Scenes.creation = function () {
    const S = { id: 'creation' }, R = AoB.Render, Game = AoB.Game, D = AoB.Data;
    let root = null, tabs = null, nameIn = null, startBtn = null, arena = null, pup = null, w = 0, h = 0, t = 0, swingIn = 2.2, slot = 1;
    let m = null, touched = {};                 // m = o herói em construção; touched = campos que o jogador já mexeu (não sobrescrever com padrões)

    const origin = () => D.origins[m.origin];
    const culture = () => D.cultureOf(m.origin, m.culture);              // só humanos têm cultura (src/data/world.js D.cultures)
    const bonusOf = () => Game.originBonus(m.origin, m.culture);
    const suggestOf = () => (culture() || origin()).suggest;
    function applyOriginDefaults() {
      const d = LOOK0[m.origin];
      if (!touched.skin) m.look.skin = D.looks.skin[d.skin];
      if (!touched.hair) m.look.hair = D.looks.hair[d.hair];
      if (!touched.hairStyle) m.look.hairStyle = d.hairStyle;
      if (!touched.beard) m.look.beard = d.beard;
      if (!touched.tint) m.look.tint = D.looks.tint[d.tint];
      if (!touched.plume) m.look.plume = D.looks.plume[d.plume];
      const C = culture(); if (C) { if (!touched.tint) m.look.tint = D.looks.tint[C.tint]; if (!touched.plume) m.look.plume = D.looks.plume[C.plume]; }   // as cores de cada cidade
    }
    function left() { let n = Game.CREATION_POINTS; for (const k of D.attrs) n -= m.alloc[k]; return n; }

    // ---------- prévia ----------
    function rebuildPuppet(swing) {
      const kit = Game.startKit(m.origin, m.styleId);
      const eq = R.equipLook({ weapon: kit.weapon, body: kit.body, head: null, offhand: kit.offhand });
      pup = new R.Puppet({ look: Object.assign({}, m.look), origin: m.origin, style: m.styleId, equip: eq, facing: 1, scale: 1 });
      sizePuppet(); if (swing) pup.attack(pup.nextSwing(), {});
    }
    function sizePuppet() { if (!pup) return; pup.scale = clamp(h / 540 * 2.5, 1.2, 4); pup.x = pup.px = pup.tx = w * (w < 760 ? 0.24 : 0.3); pup.y = arena ? arena.groundY + h * 0.13 : h * 0.85; }
    function refresh(opts = {}) {
      if (!pup) return;
      pup.look = Object.assign({}, m.look); pup.origin = m.origin; pup.style = m.styleId;
      const kit = Game.startKit(m.origin, m.styleId); pup.equip = Object.assign(pup.equip, R.equipLook({ weapon: kit.weapon, body: kit.body, head: null, offhand: kit.offhand }));
      if (opts.swing && pup.state !== 'swing') { pup.attack(pup.nextSwing(), {}); AoB.Audio.play('swing', { vol: 0.5, rate: 1 + AoB.cosmetic.float(-0.1, 0.1) }); }
      if (opts.city) { arena = new R.Arena({ theme: 'dusk', crowd: 0.35, city: D.cities[origin().city], seed: AoB.hashStr(m.origin) }); arena.resize(w, h, AoB.Engine.dpr); sizePuppet(); }
      if (caption) caption.textContent = summaryText();
    }
    let caption = null;
    const summaryText = () => `${culture() ? culture().name : origin().name} · ${D.styles[m.styleId].name}`;

    // ---------- painéis (um por aba) ----------
    function chipsOf(o) { const wrap = el('div', { class: 'row wrap', style: { gap: '.3rem' } }); for (const k of D.attrs) { const v = o.bonus[k]; if (v) wrap.append(el('span', { class: 'chip chip--sm ' + (v > 0 ? 'chip--good' : 'chip--bad') }, `${v > 0 ? '▲' : '▼'} ${SIGNS(v)} ${D.attrNames[k].slice(0, 3)}`)); } return wrap; }
    function tabOrigin() {
      // todo herói novo começa na cidade inicial (D.startCity); a origem diz de onde ele vem
      const box = el('div', { class: 'stack' }, el('p', { class: 'cr__start' }, el('span', { html: AoB.Icons.svg('pin', 15) }), `Toda carreira começa em ${D.cities[D.startCity].name}. A origem diz de onde você vem.`));
      for (const id of D.originOrder) {
        const o = D.origins[id], city = D.cities[o.city], on = id === m.origin;
        // humano escolhido: passiva e bônus mostrados são os da cultura (a escolha fica logo abaixo do cartão)
        const C = on ? culture() : null, pas = C ? C.passive : o.passive;
        const card = el('button', { type: 'button', class: 'pick' + (on ? ' is-on' : ''), 'aria-pressed': on, 'data-sfx': 'none', onclick: () => {
          if (m.origin === id) return; m.origin = id; applyOriginDefaults();
          const keepStyle = touched.style; if (!keepStyle) { m.styleId = suggestOf(); m.alloc = Object.assign({}, ALLOC[m.styleId]); }
          AoB.Audio.play('ui_toggle'); refresh({ swing: true, city: true }); tabs.select('origin', true);
        } },
        el('span', { class: 'pick__ico', html: AoB.Icons.svg(o.icon, 26) }),
        el('span', { class: 'pick__main' }, el('span', { class: 'pick__name' }, o.name, el('small', null, ` · de ${city.name}`)),
          el('span', { class: 'pick__pass' }, el('b', null, pas.name + ': '), pas.desc), chipsOf(C ? { bonus: C.bonus } : o),
          on ? el('span', { class: 'pick__blurb' }, C ? C.blurb : o.blurb) : null),
        on ? el('span', { class: 'pick__check', html: AoB.Icons.svg('check', 18) }) : null);
        box.append(card);
        if (on && id === 'humano') box.append(culturePicker());
      }
      return box;
    }
    // Cultura: a mesma espécie, cinco escolas de luta. Cada botão troca bônus, passiva, cores e o estilo sugerido.
    function culturePicker() {
      const row = el('div', { class: 'choices', role: 'group', 'aria-label': 'Cultura' });
      for (const id of D.cultureOrder) {
        const C = D.cultures[id], on = m.culture === id;
        row.append(el('button', { type: 'button', class: 'choice choice--ico' + (on ? ' is-on' : ''), 'aria-pressed': on, 'data-sfx': 'none', 'data-tip': `${C.passive.name}: ${C.passive.desc}`, onclick: () => {
          if (m.culture === id) return; m.culture = id; applyOriginDefaults();
          if (!touched.style) { m.styleId = C.suggest; m.alloc = Object.assign({}, ALLOC[m.styleId]); }
          AoB.Audio.play('ui_toggle', { rate: 0.94 + D.cultureOrder.indexOf(id) * 0.03 }); refresh({ swing: true }); tabs.select('origin', true);
        } }, el('span', { html: AoB.Icons.svg(C.icon, 15) }), C.name));
      }
      return el('div', { class: 'cult' }, el('span', { class: 'cult__h' }, 'Cultura', el('small', null, ` · de ${culture().from}`)), row);
    }
    function tabStyle() {
      const box = el('div', { class: 'stack' });
      for (const id of Object.keys(D.styles)) {
        const s = D.styles[id], on = id === m.styleId, sug = suggestOf() === id;
        box.append(el('button', { type: 'button', class: 'pick' + (on ? ' is-on' : ''), 'aria-pressed': on, 'data-sfx': 'none', onclick: () => {
          if (m.styleId === id) return; m.styleId = id; touched.style = true; m.alloc = Object.assign({}, ALLOC[id]); AoB.Audio.play('ui_toggle'); refresh({ swing: true }); tabs.select('style', true);
        } },
        el('span', { class: 'pick__ico', html: AoB.Icons.svg(s.icon, 26) }),
        el('span', { class: 'pick__main' }, el('span', { class: 'pick__name' }, s.name, sug ? el('small', { class: 'pick__tag' }, ' · combina com ' + (culture() || origin()).name) : null),
          el('span', { class: 'pick__pass' }, s.summary),
          el('span', { class: 'pick__pass faint' }, el('b', null, s.res.name + ': '), s.res.desc),
          el('span', { class: 'pick__pass faint' }, el('b', null, 'Arma: '), s.needs)),
        on ? el('span', { class: 'pick__check', html: AoB.Icons.svg('check', 18) }) : null));
      }
      return box;
    }
    function tabAttrs() {
      const box = el('div', { class: 'stack' }), rem = left();
      const head = el('div', { class: 'row', style: { justifyContent: 'space-between' } }, el('span', { class: 'chip ' + (rem ? 'chip--gold' : 'chip--good') }, rem ? `${rem} ponto${rem > 1 ? 's' : ''} para distribuir` : 'Todos os pontos usados'),
        UI.btn('Sugerido', { variant: 'ghost', cls: 'btn--sm', icon: 'refresh', tip: 'Volta à distribuição recomendada para o estilo escolhido.', onClick: () => { m.alloc = Object.assign({}, ALLOC[m.styleId]); tabs.select('attrs', true); refreshStart(); } }));
      box.append(head);
      for (const k of D.attrs) {
        const base = 4 + (bonusOf()[k] || 0), v = base + m.alloc[k];
        const row = el('div', { class: 'attr-row' },
          el('div', { class: 'attr-row__l' }, el('b', null, D.attrNames[k]), el('small', null, D.attrHints[k])),
          el('div', { class: 'attr-row__bar', 'aria-hidden': 'true' }, el('i', { style: { width: clamp(v / 14, 0, 1) * 100 + '%' } })),
          UI.iconBtn('minus', `Menos ${D.attrNames[k]}`, () => { if (m.alloc[k] > 0) { m.alloc[k]--; AoB.Audio.play('ui_click'); tabs.select('attrs', true); refreshStart(); } }, { size: 16, disabled: m.alloc[k] <= 0 }),
          el('span', { class: 'attr-row__v' }, String(v)),
          UI.iconBtn('plus', `Mais ${D.attrNames[k]}`, () => { if (left() > 0) { m.alloc[k]++; AoB.Audio.play('ui_click'); tabs.select('attrs', true); refreshStart(); } }, { size: 16, disabled: rem <= 0 }));
        box.append(row);
      }
      return box;
    }
    function swatches(field, list, label) {
      const row = el('div', { class: 'swatches', role: 'group', 'aria-label': label });
      list.forEach((col, i) => {
        const on = m.look[field] === col;
        row.append(el('button', { type: 'button', class: 'swatch' + (on ? ' is-on' : ''), style: { '--sw': col }, 'aria-pressed': on, 'aria-label': `${label} ${i + 1}`, 'data-tip': `${label} ${i + 1}`, 'data-sfx': 'none', onclick: () => {
          m.look[field] = col; touched[field] = true; AoB.Audio.play('ui_click', { rate: 1 + i * 0.04 }); refresh(); tabs.select('look', true);
        } }, on ? el('span', { html: AoB.Icons.svg('check', 14) }) : null));
      });
      return el('div', { class: 'look-row' }, el('span', { class: 'look-row__l' }, label), row);
    }
    // Pele: qualquer cor (pedido do usuário: "as raças não devem ter cores fixas"). Atalhos prontos + matiz, saturação e luz livres.
    // A prévia repinta o corpo inteiro a cada cor nova (um atlas por cor, src/render/body.js), então o arrasto repinta no máximo
    // ~11 vezes por segundo e a cor anda em degraus (matiz de 2 em 2°, saturação e luz de 1 em 1%): o mesmo tom nunca gera dois atlas.
    // O controle é atualizado no lugar (sem refazer a aba), senão o polegar do slider sumiria no meio do arrasto.
    const SK = { h: [0, 358, 2, 'Matiz', v => `${v}°`], s: [0, 100, 1, 'Saturação', v => `${v}%`], l: [6, 94, 1, 'Luz', v => `${v}%`] };
    function skinPicker() {
      const q = AoB.hex2hsl(m.look.skin), cur = { h: Math.round(q.h / 2) * 2 % 360, s: Math.round(q.s), l: clamp(Math.round(q.l), 6, 94) };
      const presets = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Pele: cores prontas' });
      const chip = el('span', { class: 'skin__chip', 'aria-hidden': 'true' }), hex = el('output', { class: 'skin__hex' });
      const inputs = {}, outs = {};
      const tracks = () => {
        const { h, s, l } = cur, hs = [0, 60, 120, 180, 240, 300, 360].map(x => `hsl(${x} ${s}% ${l}%)`).join(',');
        inputs.h.style.setProperty('--track', `linear-gradient(90deg,${hs})`);
        inputs.s.style.setProperty('--track', `linear-gradient(90deg,hsl(${h} 0% ${l}%),hsl(${h} 100% ${l}%))`);
        inputs.l.style.setProperty('--track', `linear-gradient(90deg,hsl(${h} ${s}% 6%),hsl(${h} ${s}% 50%),hsl(${h} ${s}% 94%))`);
      };
      const show = () => {
        const col = m.look.skin; chip.style.setProperty('--sw', col); hex.textContent = col.toUpperCase(); box.style.setProperty('--cur', col);
        for (const b of presets.children) { const on = b.dataset.col === col; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.innerHTML = on ? AoB.Icons.svg('check', 14) : ''; }
        for (const k in SK) { inputs[k].value = cur[k]; outs[k].textContent = SK[k][4](cur[k]); inputs[k].setAttribute('aria-valuetext', SK[k][4](cur[k])); }
        tracks();
      };
      let lastPaint = 0, pend = 0, lastTick = 0;
      const paint = () => { pend = 0; lastPaint = performance.now(); refresh(); };
      const schedule = () => { const dt = performance.now() - lastPaint; if (dt >= 90) paint(); else if (!pend) pend = g.setTimeout(paint, 90 - dt); };
      for (const k in SK) {
        const [mn, mx, st, label] = SK[k];
        outs[k] = el('span', { class: 'skin__v' });
        inputs[k] = el('input', { type: 'range', class: 'skin__r skin__r--' + k, min: mn, max: mx, step: st, value: cur[k], 'aria-label': `Pele: ${label}`, oninput: e => {
          cur[k] = +e.target.value; m.look.skin = AoB.hsl2hex(cur.h, cur.s, cur.l); touched.skin = true; show(); schedule();
          const now = performance.now(); if (now - lastTick > 70) { lastTick = now; AoB.Audio.play('ui_tick', { vol: 0.4, rate: 0.8 + (cur[k] - mn) / (mx - mn) * 0.6 }); }
        } });
      }
      D.looks.skin.forEach((col, i) => presets.append(el('button', { type: 'button', class: 'swatch', 'data-col': col, style: { '--sw': col }, 'aria-label': `Pele pronta ${i + 1}`, 'data-tip': `Pele pronta ${i + 1}`, 'data-sfx': 'none', onclick: () => {
        m.look.skin = col; touched.skin = true; const p = AoB.hex2hsl(col); Object.assign(cur, { h: Math.round(p.h / 2) * 2 % 360, s: Math.round(p.s), l: clamp(Math.round(p.l), 6, 94) });
        AoB.Audio.play('ui_click', { rate: 1 + i * 0.03 }); show(); paint();
      } })));
      const box = el('div', { class: 'skin' }, presets,
        el('div', { class: 'skin__free' },
          el('div', { class: 'skin__now' }, chip, el('span', { class: 'skin__lbl' }, 'Cor livre'), hex),
          ...Object.keys(SK).map(k => el('label', { class: 'skin__row' }, el('span', { class: 'skin__name' }, SK[k][3]), inputs[k], outs[k]))));
      show();
      return el('div', { class: 'look-row look-row--skin' }, el('span', { class: 'look-row__l' }, 'Pele'), box);
    }
    function choices(field, names, label) {
      const row = el('div', { class: 'choices', role: 'group', 'aria-label': label });
      names.forEach((nm, i) => { const on = (m.look[field] | 0) === i; row.append(el('button', { type: 'button', class: 'choice' + (on ? ' is-on' : ''), 'aria-pressed': on, 'data-sfx': 'none', onclick: () => { m.look[field] = i; touched[field] = true; AoB.Audio.play('ui_click', { rate: 1 + i * 0.03 }); refresh({ swing: false }); tabs.select('look', true); } }, nm)); });
      return el('div', { class: 'look-row' }, el('span', { class: 'look-row__l' }, label), row);
    }
    // Penteado e barba: 36 e 23 modelos (D.hairStyles, D.beards) num seletor ‹ nome n/N ›; o boneco ao lado muda a cada passo.
    function lookStepper(field, list, label) {
      const st = UI.stepper({ label, names: list.map(x => x.name), value: m.look[field] | 0, cls: 'stepper--' + field, onChange: i => { m.look[field] = i; touched[field] = true; refresh(); } });
      return el('div', { class: 'look-row' }, el('span', { class: 'look-row__l' }, label), st);
    }
    // Corpo: o desenho muda de verdade (ombros, cintura, quadril, rosto, faixa de busto), não é só um rótulo.
    function bodyChoice() {
      const row = el('div', { class: 'choices', role: 'group', 'aria-label': 'Corpo' });
      [['m', 'Masculino'], ['f', 'Feminino']].forEach(([id, nm]) => {
        const on = (m.look.sex || 'm') === id;
        row.append(el('button', { type: 'button', class: 'choice' + (on ? ' is-on' : ''), 'aria-pressed': on, 'data-sfx': 'none', onclick: () => {
          m.look.sex = id; touched.sex = true; nameForSex();
          if (id === 'f') { m.look.beard = 0; touched.beard = true; if (!touched.hairStyle) m.look.hairStyle = 2; }          // sem barba; cabelo longo como ponto de partida
          AoB.Audio.play('ui_click', { rate: id === 'f' ? 1.06 : 1 }); refresh({ swing: true }); tabs.select('look', true);
        } }, nm));
      });
      return el('div', { class: 'look-row' }, el('span', { class: 'look-row__l' }, 'Corpo'), row);
    }
    function tabLook() {
      const box = el('div', { class: 'stack' });
      box.append(el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.btn('Surpreenda-me', { variant: 'ghost', cls: 'btn--sm', icon: 'sparkle', onClick: () => randomLook() })));
      box.append(bodyChoice(), lookStepper('hairStyle', D.hairStyles, 'Penteado'), ...((m.look.sex || 'm') === 'f' ? [] : [lookStepper('beard', D.beards, 'Barba')]),
        choices('snout', ['Sem', 'Com focinho'], 'Focinho'),          // escolha só do jogador: ninguém do mundo nasce com focinho
        skinPicker(), swatches('hair', D.looks.hair, 'Cabelo'), swatches('tint', D.looks.tint, 'Saiote e faixas'), swatches('plume', D.looks.plume, 'Crista do elmo'));
      return box;
    }
    /** Trocou o corpo: um nome que veio do sorteio (da lista do outro sexo) é trocado por um do sexo novo; o que o jogador digitou fica. */
    function nameForSex() {
      if (!nameIn) return; const sx = m.look.sex === 'f' ? 'f' : 'm', other = D.duelNames[sx === 'f' ? 'm' : 'f'];
      if (other.includes(nameIn.value.trim())) { nameIn.value = AoB.cosmetic.pick(D.duelNames[sx]); refreshStart(); }
    }
    function randomLook() {
      const r = AoB.cosmetic;
      const sex = r.chance(0.5) ? 'f' : 'm';             // o sorteio pesa o que combina com o sexo e a origem (Game.pickHair/pickBeard), sem proibir nada
      Object.assign(m.look, { sex, skin: r.chance(0.6) ? r.pick(D.looks.skin) : AoB.hsl2hex(r.int(0, 179) * 2, r.int(8, 55), r.int(22, 82)), hair: r.pick(D.looks.hair), hairStyle: Game.pickHair(r.float(), sex, m.origin), beard: Game.pickBeard(r.float(), sex, m.origin), tint: r.pick(D.looks.tint), plume: r.pick(D.looks.plume) });
      nameForSex();
      for (const k of ['sex', 'skin', 'hair', 'hairStyle', 'beard', 'tint', 'plume']) touched[k] = true;
      AoB.Audio.play('reveal_rare', { vol: 0.5 }); refresh({ swing: true }); tabs.select('look', true);
    }
    function refreshStart() { if (startBtn) { const ok = !!nameIn.value.trim() && left() === 0; startBtn.toggleAttribute('aria-disabled', !ok); if (ok) delete startBtn.dataset.why; else startBtn.dataset.why = left() ? 'Distribua todos os pontos de atributo (aba Atributos).' : 'Dê um nome ao seu gladiador.'; } }

    function begin() {
      const name = nameIn.value.trim().slice(0, 18);
      if (!Game.validAlloc(m.alloc)) { UI.toast('Distribua os 8 pontos de atributo.', { icon: 'info', kind: 'warn' }); tabs.select('attrs'); return; }
      const st = Game.newHero({ name, origin: m.origin, culture: m.culture, alloc: m.alloc, styleId: m.styleId, look: Object.assign({}, m.look), seed: (AoB.hashStr(name + Date.now()) >>> 0) || 1 });
      const okSave = AoB.Save.write(slot, st);
      if (!okSave) UI.toast('Não consegui gravar no navegador. Você pode jogar, mas o progresso não será salvo.', { icon: 'info', kind: 'bad', ms: 7000 });
      AoB.Run.set(st, slot); AoB.Audio.play('fanfare_win', { vol: 0.5 });
      AoB.Engine.go('plaza', { state: st, slot, arrive: true, first: true }, { cx: 0.3, cy: 0.6 });
    }

    // ---------- ciclo de vida ----------
    S.enter = function (params) {
      slot = params.slot || 1; touched = {}; AoB.Input.setTouchLayout('none'); doc.getElementById('btn-pause').hidden = true; AoB.Music.play('title');
      const o0 = AoB.cosmetic.pick(D.originOrder), c0 = AoB.cosmetic.pick(D.cultureOrder), st0 = (D.cultureOf(o0, c0) || D.origins[o0]).suggest;
      m = { name: AoB.cosmetic.pick(D.duelNames.m), origin: o0, culture: c0, styleId: st0, alloc: Object.assign({}, ALLOC[st0]), look: { sex: 'm' } }; applyOriginDefaults();
      root = el('div', { class: 'cr' });
      nameIn = el('input', { class: 'input', type: 'text', maxlength: 18, value: m.name, 'aria-label': 'Nome do gladiador', placeholder: 'Nome do gladiador', autocomplete: 'off', spellcheck: 'false' });
      nameIn.addEventListener('input', refreshStart); nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!startBtn.hasAttribute('aria-disabled')) begin(); } });
      const dice = UI.iconBtn('sparkle', 'Sortear um nome', () => { nameIn.value = AoB.cosmetic.pick(D.duelNames[m.look.sex === 'f' ? 'f' : 'm']); AoB.Audio.play('ui_click'); refreshStart(); }, { size: 18 });
      tabs = UI.tabs([{ id: 'origin', label: 'Origem', icon: 'crown', render: tabOrigin }, { id: 'style', label: 'Estilo', icon: 'sword', render: tabStyle }, { id: 'attrs', label: 'Atributos', icon: 'bolt', render: tabAttrs }, { id: 'look', label: 'Aparência', icon: 'sparkle', render: tabLook }], { initial: 'origin' });
      startBtn = UI.btn('Começar a jornada', { variant: 'primary', icon: 'sword', onClick: () => { if (startBtn.hasAttribute('aria-disabled')) return; begin(); } });
      const back = UI.btn('Voltar', { variant: 'ghost', icon: 'chevron', cls: 'btn--sm cr__back', onClick: () => AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 }) });
      caption = el('div', { class: 'cr__caption' });
      const panel = el('section', { class: 'cr__panel card', 'aria-label': 'Criação do gladiador' },
        el('div', { class: 'cr__top' }, el('h2', { class: 'h-eyebrow' }, 'Novo gladiador'), el('div', { class: 'row', style: { gap: '.4rem' } }, nameIn, dice)), tabs,
        el('div', { class: 'cr__foot' }, back, startBtn));
      root.append(panel, caption); doc.getElementById('hud').append(root);
      requestAnimationFrame(() => root.classList.add('is-in'));
      w = AoB.Engine.w; h = AoB.Engine.h; arena = new R.Arena({ theme: 'dusk', crowd: 0.35, city: D.cities[origin().city], seed: AoB.hashStr(m.origin) }); arena.resize(w, h, AoB.Engine.dpr);
      rebuildPuppet(false); caption.textContent = summaryText(); refreshStart();
      if (AoB.Input.mode !== 'touch') g.setTimeout(() => nameIn.focus({ preventScroll: true }), 350);
    };
    S.exit = function () { if (root) { root.remove(); root = null; } tabs = null; pup = null; arena = null; };
    S.resize = function (W, H) { w = W; h = H; if (arena) arena.resize(w, h, AoB.Engine.dpr); sizePuppet(); };
    S.update = function (dt) {
      t += dt; if (arena) arena.update(dt); if (pup) pup.update(dt);
      swingIn -= dt; if (swingIn <= 0 && pup && pup.state === 'idle') { swingIn = AoB.cosmetic.float(3.2, 5.5); pup.attack(pup.nextSwing(), {}); AoB.Audio.play('swing', { vol: 0.25 }); }
      if (AoB.Input.pressed('cancel') && !doc.querySelector('.modal')) AoB.Engine.go('title', {}, { cx: 0.2, cy: 0.5 });
    };
    S.draw = function (c, alpha, W, H) { if (arena) arena.draw(c); if (pup) pup.draw(c, alpha); };
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
