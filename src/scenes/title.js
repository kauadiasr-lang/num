/* Cena de título — a primeira impressão. Menu primeiro: os botões funcionam enquanto o resto do jogo ainda carrega por trás. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, UI = AoB.UI, doc = g.document;

  const fmtTime = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${AoB.pad(m, 2)} min` : `${m} min`; };

  AoB.TitleUI = {
    gameReady() { return Promise.all([AoB.gameReady || Promise.resolve(), AoB.Save.ready ? AoB.Save.ready() : null]); },     // regras do jogo + cópia durável do save
    async newGame() {
      await this.gameReady();
      const free = AoB.Save.firstFreeSlot();
      if (free) { AoB.Engine.go('creation', { slot: free }, { cx: 0.2, cy: 0.5 }); return; }
      this.openSlots('new');
    },
    async continueLatest() {
      await this.gameReady();
      let best = null; for (let i = 1; i <= AoB.Save.SLOTS; i++) { const s = AoB.Save.summary(i); if (!s.loading && !s.empty && (!best || s.savedAt > best.savedAt)) best = s; }
      if (best) this.loadSlot(best.slot); else this.newGame();
    },
    loadSlot(n) {
      const r = AoB.Save.read(n);
      if (!r.state) { UI.toast('Este save não pôde ser lido. Tente outro slot.', { icon: 'info', kind: 'bad' }); return; }
      if (r.restored) UI.toast('Este herói foi recuperado da cópia de segurança do navegador.', { icon: 'info', kind: 'good', ms: 6000 });
      else if (r.usedBackup) UI.toast('O save principal estava danificado; carreguei a cópia de segurança.', { icon: 'info', kind: 'warn', ms: 6000 });
      AoB.Settings.set('lastSlot', n); UI.closeAll();
      // salvou no meio de uma viagem a pé: volta para o mesmo ponto da estrada
      AoB.Engine.go(r.state.world.road ? 'road' : 'plaza', { state: r.state, slot: n }, { cx: 0.5, cy: 0.6 });
    },

    /** mode: 'load' | 'new'. 'new' = escolher qual slot sobrescrever. */
    async openSlots(mode) {
      await this.gameReady();
      const body = el('div', { class: 'stack' });
      const draw = () => {
        body.innerHTML = '';
        // navegador que bloqueia o armazenamento do site (janela anônima, "apagar dados ao fechar", bloqueio de cookies):
        // o herói vive só até fechar a aba. Dizer isso aqui, onde o jogador procura o save, e apontar a cópia em arquivo.
        const lsDown = (AoB.Storage.get('aob2.probe'), !AoB.Storage.ok), idbDown = !AoB.Save.IDB.db;
        if (lsDown || idbDown) body.append(el('div', { class: 'card', style: { borderColor: 'var(--warn, #c9a227)' } }, el('p', { class: 'prose' },
          lsDown && idbDown ? 'Este navegador não está deixando o jogo gravar: os heróis somem ao fechar a aba (janela anônima ou bloqueio de dados do site). Baixe uma cópia do herói antes de sair.'
            : 'Uma das duas gravações do navegador está bloqueada; o jogo grava na outra. Para garantir, baixe uma cópia do herói de vez em quando.')));
        for (let i = 1; i <= AoB.Save.SLOTS; i++) {
          const s = AoB.Save.summary(i), card = el('div', { class: 'card slot' + (s.empty ? ' slot--empty' : '') });
          if (s.empty) {
            card.append(el('div', { class: 'row' }, el('span', { class: 'muted grow' }, s.damaged ? `Slot ${i} — danificado e sem cópia` : `Slot ${i} — vazio`),
              mode === 'new' || s.damaged ? UI.btn('Novo herói aqui', { variant: 'primary', cls: 'btn--sm', onClick: async () => {
                // o save danificado não some: Save.write guarda o texto dele na chave .rescue antes de gravar o herói novo
                if (s.damaged && !(await UI.confirm({ title: 'Começar outro herói aqui?', text: 'O save deste slot não abre. Ele fica guardado no navegador para uma recuperação futura, mas o slot passa a ser do herói novo.', yes: 'Começar', danger: true }))) return;
                UI.closeAll(); AoB.Engine.go('creation', { slot: i }, { cx: 0.2, cy: 0.5 }); } }) : null));
          } else {
            const dv = AoB.Data.divisions && AoB.Data.divisions[s.league], dc = dv && AoB.Data.cities[dv.city];   // divisão aberta e a cidade dela
            card.append(el('div', { class: 'row wrap' },
              el('div', { class: 'grow' }, el('div', { class: 'item__name' }, s.name), el('div', { class: 'item__meta' }, `${AoB.Data.origins[s.origin] ? AoB.Data.origins[s.origin].name : s.origin} · ${dv ? `${dv.final ? '' : 'Divisão '}${dv.name}${dc ? ' (' + dc.name + ')' : ''}` : 'Divisão ' + (s.league + 1)} · Dia ${s.day} · ${fmtTime(s.playSeconds)}`),
                el('div', { class: 'faint', style: { fontSize: '.8rem' } }, `Salvo em ${new Date(s.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${s.usedBackup ? ' · da cópia de segurança' : ''}`)),
              UI.chip('star', 'Nv ' + s.level), UI.chip('coin', AoB.fmt(s.gold), 'chip--gold'),
              mode === 'new' ? UI.btn('Sobrescrever', { variant: 'danger', cls: 'btn--sm', onClick: async () => { if (await UI.confirm({ title: 'Sobrescrever herói?', text: `${s.name} (nível ${s.level}) será apagado para começar um novo herói.`, yes: 'Sobrescrever', danger: true })) { AoB.Save.delete(i); UI.closeAll(); AoB.Engine.go('creation', { slot: i }, { cx: 0.2, cy: 0.5 }); } } })
                : UI.btn('Carregar', { variant: 'primary', cls: 'btn--sm', onClick: () => this.loadSlot(i) }),
              mode === 'new' ? null : UI.btn('Baixar', { variant: 'ghost', cls: 'btn--sm', icon: 'scroll', tip: 'Baixar uma cópia deste herói num arquivo (para guardar fora do navegador)', onClick: () => this.exportSlot(i, s.name) }),
              mode === 'new' ? null : UI.iconBtn('close', 'Apagar este herói', async () => { if (await UI.confirm({ title: 'Apagar herói?', text: `${s.name} será apagado para sempre. As configurações são mantidas.`, yes: 'Apagar', danger: true })) { AoB.Save.delete(i); draw(); UI.toast('Herói apagado.', { icon: 'check' }); } }, { size: 16 })));
          }
          body.append(card);
        }
      };
      draw();
      // cópia em arquivo: o jogador guarda o herói fora do navegador (o navegador pode apagar dados do site; outro projeto no
      // mesmo endereço também pode) e traz de volta aqui
      const footer = mode === 'new' ? null : [UI.btn('Importar cópia', { variant: 'ghost', icon: 'scroll', onClick: () => this.importFile(draw) })];
      UI.open({ id: 'slots', title: mode === 'new' ? 'Escolha um slot' : 'Seus heróis', icon: 'book', width: '38rem', body, footer });
    },
    exportSlot(n, name) {
      if (!AoB.Save.download(n, name)) { UI.toast('Este herói não pôde ser lido.', { icon: 'info', kind: 'bad' }); return; }
      UI.toast('Cópia do herói baixada.', { icon: 'check', kind: 'good' });
    },
    importFile(redraw) {
      const inp = el('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } }); g.document.body.append(inp);
      inp.onchange = async () => {
        const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
        let st; try { st = AoB.Save.importText(await f.text()); } catch (e) { UI.toast('Não consegui ler o arquivo: ' + e.message + '.', { icon: 'info', kind: 'bad', ms: 6000 }); return; }
        let slot = AoB.Save.firstFreeSlot();
        if (!slot) { slot = await this.pickSlot(st); if (!slot) return; }        // sem slot livre: o jogador escolhe qual substituir (antes era sempre o 3)
        if (AoB.Save.write(slot, st)) { UI.toast(`${st.hero.name} importado no slot ${slot}.`, { icon: 'check', kind: 'good' }); redraw && redraw(); }
      };
      inp.click();
    },
    /** Todos os slots cheios: mostra os três heróis e o jogador escolhe qual o arquivo substitui (com confirmação). → nº do slot ou 0. */
    pickSlot(st) {
      return new Promise(done => {
        let chosen = 0; const body = el('div', { class: 'stack' }, el('p', { class: 'prose muted' }, `Os três slots estão ocupados. Qual herói ${st.hero.name} (nível ${st.hero.level}) substitui? O herói substituído é apagado.`));
        for (let i = 1; i <= AoB.Save.SLOTS; i++) {
          const s = AoB.Save.summary(i);
          body.append(el('div', { class: 'card row wrap' }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Slot ${i}: ${s.empty ? 'vazio' : s.name}`),
            el('div', { class: 'item__meta' }, s.empty ? '' : `Nível ${s.level} · dia ${s.day} · cópia em arquivo: ${AoB.Save.copyAgo(i)}`)),
            UI.btn('Substituir', { variant: 'danger', cls: 'btn--sm', onClick: async () => {
              if (await UI.confirm({ title: `Substituir o slot ${i}?`, text: `${s.empty ? 'O slot' : s.name} dará lugar a ${st.hero.name}.`, yes: 'Substituir', danger: true })) { chosen = i; h.close(); }
            } })));
        }
        const h = UI.open({ id: 'pickslot', title: 'Onde importar?', icon: 'scroll', width: '34rem', body, onClose: () => done(chosen) });
      });
    },
    async openImport() {
      await this.gameReady();
      const heroes = AoB.Save.legacyHeroes(), body = el('div', { class: 'stack' });
      body.append(el('p', { class: 'prose muted' }, 'Encontrei heróis do jogo anterior neste navegador. Importar cria um herói novo equivalente (nome, origem, nível limitado a 12, ouro e atributos reescalados) e não altera o save antigo.'));
      for (const h of heroes) {
        body.append(el('div', { class: 'card row wrap' }, el('div', { class: 'grow' }, el('div', { class: 'item__name' }, h.name), el('div', { class: 'item__meta' }, `Nível ${h.level} · ${AoB.fmt(h.gold)} de ouro · ${h.wins} vitórias`)),
          UI.btn('Importar', { variant: 'primary', cls: 'btn--sm', onClick: () => {
            const slot = AoB.Save.firstFreeSlot();
            if (!slot) { UI.toast('Libere um slot (apague um herói) para importar.', { icon: 'info', kind: 'warn' }); return; }
            const st = AoB.Game.fromLegacy(h); AoB.Save.write(slot, st); UI.closeAll(); UI.toast(`${h.name} importado para o slot ${slot}.`, { icon: 'check', kind: 'good' }); this.loadSlot(slot);
          } })));
      }
      UI.open({ id: 'import', title: 'Importar herói antigo', icon: 'scroll', width: '36rem', body });
    },
    openCredits() {
      const sec = (t, ...c) => el('div', null, el('h3', { class: 'h-eyebrow' }, t), ...c.map(x => el('p', { class: 'prose muted', style: { fontSize: '.95rem' } }, x)));
      UI.open({ id: 'credits', title: 'Créditos', icon: 'crown', width: '36rem', body: el('div', { class: 'stack' },
        sec('Jogo', 'Arena of Blades — Reborn v' + AoB.VERSION + '. Escrito do zero em HTML5 Canvas e JavaScript, sem dependências.'),
        sec('Fontes', 'Cinzel, Alegreya Sans e Barlow Condensed, sob a Licença SIL Open Font 1.1 (arquivos em assets/fonts).'),
        sec('Efeitos sonoros', 'Gravações reais dos pacotes Kenney (CC0) e da biblioteca Mixkit (licença gratuita, sem crédito obrigatório). Fonte, título e bytes de cada som em AUDIO.md.'),
        sec('Música', 'Gerada em tempo real pelo próprio jogo (lira, aulos, tambores) — um substituto até haver trilhas compostas.'),
        sec('Arte', 'Gladiadores, arenas e interface desenhados por código; ícones SVG próprios. Sem imagens de terceiros.')) });
    },
  };

  /** Emblema do jogo: dois gládios cruzados, escudo e louros (SVG desenhado aqui; nenhuma imagem). */
  function emblem() {
    const leaf = (x, y, a) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.6" ry="2.2" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    let leaves = '';
    for (let i = 0; i < 9; i++) {
      const deg = 112 + i * 14.5, a = deg * Math.PI / 180;
      for (const [r, tilt] of [[42.5, 34], [36.5, -34]]) {
        const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r;
        leaves += leaf(x, y, deg + 90 + tilt) + leaf(100 - x, y, -(deg + 90 + tilt));
      }
    }
    const sword = rot => `<g transform="rotate(${rot} 50 50)"><path d="M50 1 L55 12 L54 66 L46 66 L45 12 Z"/><path d="M50 8 L50 62" stroke="#6d4a1e" stroke-width="1.3" fill="none"/><rect x="38" y="66" width="24" height="5.5" rx="2"/><rect x="46.6" y="71.5" width="6.8" height="15"/><circle cx="50" cy="91" r="5.6"/></g>`;
    return `<svg class="title__emblem" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff3cc"/><stop offset=".5" stop-color="#e3b45d"/><stop offset="1" stop-color="#8d5a1f"/></linearGradient></defs>` +
      `<g fill="url(#tg)" stroke="#2a1608" stroke-width=".9" stroke-linejoin="round">${leaves}${sword(42)}${sword(-42)}` +
      `<circle cx="50" cy="50" r="20"/><circle cx="50" cy="50" r="15" fill="#6e1a20"/><path d="M50 39 L53.4 46.6 L61 50 L53.4 53.4 L50 61 L46.6 53.4 L39 50 L46.6 46.6 Z"/></g></svg>`;
  }

  AoB.Scenes.title = function () {
    const S = { id: 'title' };
    let menu = null, foot = null, static_ = null, L = null, w = 0, h = 0, t = 0, motes = [], embers = [], heroes = [], heroA = 0, swingT = 3.5, swingI = 0, frame = 0;
    const R = AoB.cosmetic;
    const calm = () => !!AoB.Settings.get('reduceMotion');
    const latest = () => { let best = null; for (let i = 1; i <= AoB.Save.SLOTS; i++) { const s = AoB.Save.summary(i); if (!s.loading && !s.empty && (!best || s.savedAt > best.savedAt)) best = s; } return best; };
    // há algo gravado? (dá para saber antes de as regras do jogo carregarem: o menu não pula quando elas chegam)
    const maybeSaved = () => { for (let i = 1; i <= AoB.Save.SLOTS; i++) if (AoB.Storage.get(AoB.Save.key(i))) return true; return false; };

    /** O herói salvo mais recente, com o que está vestindo; sem save, dois gladiadores de exemplo frente a frente. */
    function cast(best) {
      const Rn = AoB.Render, D = AoB.Data, G = AoB.Game;
      const puppet = (hr, equip, facing) => new Rn.Puppet({ look: hr.look, origin: hr.origin, style: hr.styleId, equip: Rn.equipLook(equip, hr.enchants, hr.runes), facing });
      if (best) { const r = AoB.Save.read(best.slot); if (r.state) return [puppet(r.state.hero, r.state.hero.equipment, -1)]; }
      return [['orc', 'colosso', 'm', 'w_axe_3', 'b_heavy_3', 11, 1], ['humano', 'danca', 'f', 'w_sword_3', 'b_medium_3', 5, -1]].map(([origin, styleId, sex, weapon, body, seed, facing]) => {
        const hr = G.newHero({ name: 'Arena', origin, styleId, look: { sex }, seed }).hero, eq = Object.assign({}, hr.equipment);
        if (D.item(weapon)) eq.weapon = weapon; if (D.item(body)) eq.body = body;
        return puppet(hr, eq, facing);
      });
    }

    function place() {
      if (!L) return;
      const solo = heroes.length === 1;
      heroes.forEach((p, i) => { p._layer = null; p.scale = L.heroH / 140 * (solo ? 1 : 0.84); p.x = p.px = p.tx = L.cx + (solo ? 0 : (i ? 1 : -1) * L.heroH * 0.3); p.y = L.floorY; });
    }

    /** O corpo grande é o que mais custa na tela (no celular, 3 a 4 vezes o resto junto). Por isso ele vai para uma camada
     *  própria, refeita 15×/s parado e 30×/s no golpe de treino, com os lutadores se revezando; o quadro só carimba a camada. */
    function figure(c, p, i) {
      const dpr = AoB.Engine.dpr, bw = L.heroH * 1.9, bh = L.heroH * 1.4, x0 = p.x - bw / 2, y0 = p.y - bh + L.heroH * 0.16;
      const every = p.state === 'swing' ? 2 : 4;
      if (!p._layer || frame % every === (i * 2) % every) {
        const cv = p._layer || (p._layer = AoB.canvas(Math.round(bw * dpr), Math.round(bh * dpr))), q = cv.getContext('2d');
        q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, cv.width, cv.height); q.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
        p.draw(q, 1);
      }
      c.drawImage(p._layer, x0, y0, bw, bh);
    }

    S.enter = function () {
      AoB.Input.setTouchLayout('none'); AoB.Music.play('title');
      motes = Array.from({ length: 40 }, () => ({ x: R.float(0, 1), y: R.float(0.1, 0.95), z: R.float(0.3, 1), s: R.float(0.8, 2.4), ph: R.float(0, 6.28) }));
      embers = Array.from({ length: 28 }, (_, i) => ({ k: i % 2, v: R.float(0.12, 0.3), ph: R.float(0, 6.28), o: R.float(0, 1) }));
      const item = (label, desc, o) => { const b = UI.btn(label, o); b.append(el('small', { class: 'title__desc' }, desc)); return b; };
      const cont = UI.btn('Continuar', { variant: 'primary', icon: 'sword', cls: 'tm tm--hero title__cont', onClick: () => AoB.TitleUI.continueLatest() });
      const who = el('small', { class: 'title__sub' }, 'carregando…'), where = el('small', { class: 'title__where' }, ' '); cont.append(who, where);
      const nw = item('Novo jogo', 'Crie um novo gladiador', { variant: 'ghost', icon: 'plus', cls: 'tm', onClick: () => AoB.TitleUI.newGame() });
      const ld = item('Carregar', 'Heróis salvos e cópias em arquivo', { variant: 'ghost', icon: 'book', cls: 'tm', onClick: () => AoB.TitleUI.openSlots('load') });
      const tool = (label, icon, tip, onClick) => UI.btn(label, { variant: 'ghost', icon, iconSize: 16, tip, cls: 'title__tool', onClick });
      const tools = el('div', { class: 'title__tools' },
        tool('Opções', 'gear', 'Configurações', () => AoB.SettingsUI.open()),
        tool('Guia', 'scroll', 'Guia do jogo', async () => { await AoB.TitleUI.gameReady(); AoB.Guide && AoB.Guide.open(); }),
        tool('Créditos', 'crown', 'Créditos', () => AoB.TitleUI.openCredits()));
      const legacy = AoB.Save.legacyHeroes();
      if (legacy.length) tools.append(tool('Antigo', 'refresh', `Importar herói do jogo antigo (${legacy.length})`, () => AoB.TitleUI.openImport()));
      const mark = el('header', { class: 'title__mark' });
      mark.innerHTML = emblem();
      mark.append(el('h1', { class: 'title__word', 'aria-label': 'Arena of Blades Reborn' }, el('span', { class: 'title__a' }, 'Arena'), el('span', { class: 'title__b' }, 'of Blades'), el('span', { class: 'title__rule' }, el('i'), el('em', null, 'Reborn'), el('i'))));
      cont.hidden = !maybeSaved();
      menu = el('div', { class: 'title' }, mark, el('nav', { class: 'title__menu', 'aria-label': 'Menu principal' }, cont, nw, ld, tools));
      [mark, cont, nw, ld, tools].forEach((n, i) => n.style.setProperty('--d', (i * 0.07).toFixed(2) + 's'));
      const key = (k, what) => el('span', null, el('kbd', { class: 'keycap' }, k), what);
      foot = el('div', { class: 'title__foot' }, el('div', { class: 'title__keys' }, key('↑ ↓', 'navegar'), key('Enter', 'escolher'), key('Esc', 'voltar')), el('div', { class: 'title__ver' }, 'Reborn · v' + AoB.VERSION));
      doc.getElementById('hud').append(menu, foot);
      doc.getElementById('btn-pause').hidden = true;
      const first = cont.hidden ? nw : cont;
      if (AoB.Input.mode !== 'touch') first.focus({ preventScroll: true });
      heroes = []; heroA = 0;
      // quando as regras terminam de carregar: preenche o "Continuar" e põe o herói na areia
      AoB.TitleUI.gameReady().then(() => {
        if (!menu || !menu.isConnected) return;
        const best = latest();
        if (best) {
          const city = AoB.Data.cities[best.city];
          cont.hidden = false; who.textContent = `${best.name} · nível ${best.level}`; where.textContent = `${city ? city.name + ' · ' : ''}dia ${best.day} · ${fmtTime(best.playSeconds)}`;
        } else {
          const had = doc.activeElement === cont; cont.hidden = true; nw.classList.remove('btn--ghost'); nw.classList.add('btn--primary', 'tm--hero');
          if (had && AoB.Input.mode !== 'touch') nw.focus({ preventScroll: true });
        }
        heroes = cast(best); place();
      }).catch(() => { who.textContent = 'falha ao carregar'; });
    };
    S.exit = function () { if (menu) { menu.remove(); menu = null; } if (foot) { foot.remove(); foot = null; } heroes = []; };

    // ---------- fundo (pintado uma vez numa tela fora da vista) ----------
    function buildStatic() {
      const dpr = AoB.Engine.dpr, c = static_ || AoB.canvas(1, 1); static_ = c; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (AoB.Gfx) AoB.Gfx.probe('título', c, 2, 2);
      L = AoB.TitleArt.paint(x, w, h); place();
    }
    S.resize = function (W, H) { w = W; h = H; buildStatic(); };
    S.gfxReset = function () { for (const p of heroes) p._layer = null; if (static_) { static_ = null; buildStatic(); } };   // tela nova: a antiga pode ter perdido o contexto
    if (AoB.Gfx) AoB.Gfx.track(S);

    S.update = function (dt) {
      t += dt;
      // setas/WASD/direcional andam pelos itens (o kit só navega dentro de janelas; no título não há nenhuma)
      const In = AoB.Input;
      if (menu && !UI.stack.length) {
        for (const [a, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (In.pressedAlways(a)) UI._moveFocus(menu, dx, dy);
        if (In.mode === 'pad' && In.pressedAlways('confirm') && menu.contains(doc.activeElement)) doc.activeElement.click();
      }
      if (!heroes.length) return;
      heroA = Math.min(1, heroA + dt * 1.8);
      // de tempos em tempos um golpe de treino, para a figura não ficar parada
      if ((swingT -= dt) <= 0 && !calm()) { const p = heroes[swingI++ % heroes.length]; p.attack(p.nextSwing(false), { speed: 0.8 }); swingT = 5 + R.float(0, 3); }
      for (const p of heroes) p.update(dt);
    };
    S.draw = function (c, _alpha, W, H) {
      if (!static_) buildStatic();
      const A = AoB.TitleArt, still = calm(), tm = still ? 0 : t;
      c.drawImage(static_, 0, 0, W, H);
      if (!still) A.birds(c, L, t);
      L.banners.forEach((b, i) => A.banner(c, b, tm, i * 2.4));
      L.braziers.forEach((b, i) => A.flame(c, b, t, i * 2.7));
      if (heroes.length) { frame++; c.globalAlpha = heroA; heroes.forEach((p, i) => figure(c, p, i)); c.globalAlpha = 1; }
      // poeira no ar e brasas subindo dos braseiros
      c.fillStyle = '#ffe1aa'; for (const m of motes) { const px = ((m.x + tm * 0.006 * m.z + Math.sin(tm * 0.4 + m.ph) * 0.01) % 1) * W, py = (m.y + Math.sin(tm * 0.3 + m.ph) * 0.015) * H; c.globalAlpha = 0.1 + 0.28 * m.z * (0.6 + 0.4 * Math.sin(tm + m.ph)); c.fillRect(px, py, m.s, m.s); }
      c.globalCompositeOperation = 'lighter'; c.fillStyle = '#ff9a3c';
      for (const e of embers) { const b = L.braziers[e.k], p = (t * e.v + e.o) % 1; c.globalAlpha = 0.85 * (1 - p); c.fillRect(b.x + Math.sin(t * 1.3 + e.ph) * 24 * b.s * (0.3 + p), b.y - (135 + p * 210) * b.s, 2.2, 2.2); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    };
    return S;
  };

  // estilos próprios do título (kit compartilhado fica em style.css)
  const st = el('style', null, `
  .title { position: absolute; left: max(var(--gutter), 4.5vw); top: 50%; transform: translateY(-50%); width: min(25rem, 44vw); display: flex; flex-direction: column; gap: 1.5rem; pointer-events: none; }
  .title > * { pointer-events: auto; }
  .title__mark, .title__menu > * { animation: title-in .55s var(--ease-out) both; animation-delay: var(--d); }
  @keyframes title-in { from { opacity: 0; translate: -22px 0; } to { opacity: 1; translate: 0 0; } }
  .title__mark { display: flex; align-items: center; gap: .9rem; margin: 0; }
  .title__emblem { flex: none; width: min(6.4rem, 8vw, 17vh); height: auto; filter: drop-shadow(0 4px 5px rgba(0,0,0,.65)) drop-shadow(0 0 18px rgba(224,180,92,.22)); }
  .title__word { margin: 0; display: flex; flex-direction: column; min-width: 0; font: inherit; }
  .title__a, .title__b { font-family: var(--font-title); font-weight: 700; text-transform: uppercase; white-space: nowrap; background: linear-gradient(180deg, #fff6da 6%, #efca78 48%, #a66c27 74%, #e9bf6a 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 3px 0 rgba(0,0,0,.75)); }
  .title__a { font-size: min(4.3rem, 5.6vw, 12vh); line-height: .98; letter-spacing: .09em; }
  .title__b { font-size: min(1.85rem, 2.45vw, 5.2vh); line-height: 1.1; letter-spacing: .3em; }
  .title__rule { display: flex; align-items: center; gap: .7rem; margin-top: .4rem; } .title__rule i { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, var(--bronze-3)); } .title__rule i:last-child { transform: scaleX(-1); }
  .title__rule em { font: 600 .74rem var(--font-title); letter-spacing: .55em; padding-left: .55em; text-transform: uppercase; color: var(--marble); font-style: normal; text-shadow: 0 1px 3px #000; }
  .title__menu { display: flex; flex-direction: column; gap: .55rem; }
  .title .btn.tm { display: grid; grid-template-columns: 2rem minmax(0, 1fr) 1rem; align-items: center; justify-content: stretch; column-gap: .7rem; row-gap: 0; align-content: center; width: 100%; min-height: 3.3rem; padding: .45rem .8rem .45rem .7rem; text-align: left; text-shadow: none; color: var(--marble); border-radius: 4px;
    background: linear-gradient(90deg, rgba(22,13,14,.9), rgba(22,13,14,.56)); border: 1px solid rgba(224,180,92,.24); border-left: 3px solid rgba(224,180,92,.55); box-shadow: 0 6px 16px rgba(0,0,0,.35); transition: transform .18s var(--ease-out), background-color .18s, border-color .18s, box-shadow .18s, filter .18s; }
  .title .btn.tm[hidden] { display: none; }
  .title .btn.tm > .btn__ico { grid-column: 1; grid-row: 1 / span 2; justify-self: center; width: 1.35rem; height: 1.35rem; color: var(--bronze-4); }
  .title .btn.tm > .btn__label { grid-column: 2; font-size: 1rem; letter-spacing: .1em; line-height: 1.25; }
  .title .btn.tm > small { grid-column: 2; font: 500 .8rem var(--font-body); letter-spacing: .01em; text-transform: none; line-height: 1.25; color: var(--marble-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title .btn.tm::after { content: '›'; grid-column: 3; grid-row: 1 / span 2; justify-self: end; font: 400 1.6rem var(--font-body); color: var(--bronze-4); opacity: 0; transform: translateX(-8px); transition: opacity .18s, transform .18s var(--ease-out); }
  .title .btn.tm:hover, .title .btn.tm:focus-visible { transform: translateX(8px); background: linear-gradient(90deg, rgba(116,76,32,.95), rgba(44,26,20,.66)); border-color: rgba(243,213,148,.7); border-left-color: var(--bronze-4); box-shadow: 0 0 24px rgba(224,180,92,.28), 0 8px 18px rgba(0,0,0,.45); outline: none; }
  .title .btn.tm:hover::after, .title .btn.tm:focus-visible::after { opacity: 1; transform: none; }
  .title .btn.tm:active { transform: translateX(8px) scale(.985); }
  .title .btn.tm.tm--hero { min-height: 4.7rem; color: #1d1209; background: linear-gradient(100deg, #f4d590, #d9a452 55%, #a8722f); border-color: #f8e0a8; border-left-color: #fff3d0; }
  .title .btn.tm.tm--hero > .btn__ico { color: #2d1a0b; width: 1.6rem; height: 1.6rem; grid-row: 1 / span 3; }
  .title .btn.tm.tm--hero > .btn__label { font-size: 1.18rem; }
  .title .btn.tm.tm--hero > small { color: #2f1d0d; } .title .btn.tm.tm--hero > .title__where { color: #4a3016; font-size: .76rem; }
  .title .btn.tm.tm--hero::after { color: #2d1a0b; grid-row: 1 / span 3; opacity: .7; transform: none; }
  .title .btn.tm.tm--hero:hover, .title .btn.tm.tm--hero:focus-visible { filter: brightness(1.09); background: linear-gradient(100deg, #f4d590, #d9a452 55%, #a8722f); border-color: #fff3d0; box-shadow: 0 0 30px rgba(243,213,148,.5), 0 8px 18px rgba(0,0,0,.45); }
  .title__tools { display: flex; gap: .45rem; margin-top: .3rem; }
  .title .btn.title__tool { flex: 1; min-width: 0; min-height: 2.5rem; padding: .3rem .4rem; gap: .4rem; font-size: .72rem; letter-spacing: .08em; border-radius: 4px; color: var(--marble-dim); background: rgba(22,13,14,.74); border: 1px solid rgba(224,180,92,.22); box-shadow: none; }
  .title .btn.title__tool:hover, .title .btn.title__tool:focus-visible { color: var(--marble); background: rgba(104,68,30,.85); border-color: var(--bronze-4); transform: translateY(-2px); outline: none; }
  .title__foot { position: absolute; left: max(var(--gutter), 4.5vw); right: var(--gutter); bottom: max(10px, env(safe-area-inset-bottom)); display: flex; justify-content: space-between; align-items: center; gap: 1rem; font-size: .8rem; letter-spacing: .03em; color: var(--marble-dim); text-shadow: 0 1px 3px #000; pointer-events: none; }
  .title__keys { display: flex; gap: 1.1rem; } .title__keys span { display: inline-flex; align-items: center; gap: .4rem; } .title__ver { margin-left: auto; }
  body[data-input='touch'] .title__keys { display: none; }
  .slot--empty { border-style: dashed; } .slot .btn--icon { min-height: 2.2rem; min-width: 2.2rem; }
  body.compact .title { gap: .6rem; width: min(21rem, 46vw); left: max(var(--gutter), 3vw); }
  body.compact .title__mark { gap: .6rem; } body.compact .title__rule { margin-top: .1rem; }
  body.compact .title__menu { gap: .38rem; } body.compact .title__tools { margin-top: .05rem; }
  body.compact .title .btn.tm { min-height: 2.6rem; padding-top: .2rem; padding-bottom: .2rem; }
  body.compact .title .btn.tm > .btn__ico { grid-row: 1; } body.compact .title .btn.tm::after { grid-row: 1; }
  body.compact .title .btn.tm > .title__desc { display: none; }
  body.compact .title .btn.tm.tm--hero { min-height: 3.7rem; } body.compact .title .btn.tm.tm--hero > .btn__ico, body.compact .title .btn.tm.tm--hero::after { grid-row: 1 / span 3; }
  body.compact .title .btn.tm > small { font-size: .74rem; }
  body.compact .title .btn.title__tool { min-height: 2.3rem; }
  body.compact .title__foot { display: none; }
  .reduce-motion .title__mark, .reduce-motion .title__menu > * { animation: none; }
  `); doc.head.append(st);
})(typeof window !== 'undefined' ? window : globalThis);
