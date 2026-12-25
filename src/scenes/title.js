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

  AoB.Scenes.title = function () {
    const S = { id: 'title' };
    let menu = null, static_ = null, w = 0, h = 0, t = 0, motes = [], embers = [], sway = 0;
    const R = AoB.cosmetic;

    S.enter = function () {
      AoB.Input.setTouchLayout('none'); AoB.Music.play('title');
      motes = Array.from({ length: 46 }, () => ({ x: R.float(0, 1), y: R.float(0.1, 0.95), z: R.float(0.3, 1), s: R.float(0.8, 2.4), ph: R.float(0, 6.28) }));
      embers = Array.from({ length: 26 }, () => ({ x: R.pick([0.47, 0.94]), y: R.float(0.5, 0.9), v: R.float(0.02, 0.07), ph: R.float(0, 6.28) }));
      menu = el('div', { class: 'title' });
      const mark = el('div', { class: 'title__mark' }, el('div', { class: 'title__a' }, 'Arena'), el('div', { class: 'title__b' }, 'of Blades'), el('div', { class: 'title__rule' }, el('span'), el('em', null, 'Reborn')));
      const cont = UI.btn('Continuar', { variant: 'primary', icon: 'sword', cls: 'title__cont', onClick: () => AoB.TitleUI.continueLatest() });
      const contSub = el('small', { class: 'title__sub' }, 'carregando…'); cont.append(contSub);
      const nw = UI.btn('Novo jogo', { variant: 'ghost', icon: 'plus', onClick: () => AoB.TitleUI.newGame() });
      const ld = UI.btn('Carregar', { variant: 'ghost', icon: 'book', onClick: () => AoB.TitleUI.openSlots('load') });
      const tools = el('div', { class: 'title__tools' },
        UI.iconBtn('gear', 'Configurações', () => AoB.SettingsUI.open(), { sfx: 'click' }),
        UI.iconBtn('book', 'Guia do jogo', async () => { await AoB.TitleUI.gameReady(); AoB.Guide && AoB.Guide.open(); }),
        UI.iconBtn('crown', 'Créditos', () => AoB.TitleUI.openCredits()));
      const legacy = AoB.Save.legacyHeroes();
      if (legacy.length) tools.append(UI.iconBtn('scroll', `Importar herói do jogo antigo (${legacy.length})`, () => AoB.TitleUI.openImport()));
      const keys = el('div', { class: 'title__keys muted' }, 'Setas ou WASD navegam · Enter confirma · Esc volta');
      menu.append(mark, el('div', { class: 'title__menu' }, cont, nw, ld, tools), keys);
      doc.getElementById('hud').append(menu);
      doc.getElementById('btn-pause').hidden = true;
      requestAnimationFrame(() => menu.classList.add('is-in'));
      // preenche o "Continuar" quando as regras terminarem de carregar
      AoB.TitleUI.gameReady().then(() => {
        if (!menu || !menu.isConnected) return;
        let best = null; for (let i = 1; i <= AoB.Save.SLOTS; i++) { const s = AoB.Save.summary(i); if (!s.loading && !s.empty && (!best || s.savedAt > best.savedAt)) best = s; }
        if (best) contSub.textContent = `${best.name} · nível ${best.level}`;
        else { cont.setAttribute('aria-disabled', 'true'); cont.dataset.why = 'Ainda não há herói salvo. Comece um novo jogo.'; contSub.textContent = 'nenhum herói'; nw.className = nw.className.replace('btn--ghost', 'btn--primary'); const f = nw; if (AoB.Input.mode !== 'touch') f.focus({ preventScroll: true }); }
      }).catch(() => { contSub.textContent = 'falha ao carregar'; });
      if (AoB.Input.mode !== 'touch') cont.focus({ preventScroll: true });
    };
    S.exit = function () { if (menu) { menu.remove(); menu = null; } };

    // ---------- fundo estático (céu, sol, coliseu, areia) numa tela fora da vista ----------
    function buildStatic() {
      const dpr = AoB.Engine.dpr, c = static_ || AoB.canvas(1, 1); static_ = c; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (AoB.Gfx) AoB.Gfx.probe('título', c, 2, 2);
      const hz = h * 0.66;
      let gr = x.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#1d1a38'); gr.addColorStop(0.38, '#5a3a52'); gr.addColorStop(0.7, '#c9703c'); gr.addColorStop(1, '#f2b25a');
      x.fillStyle = gr; x.fillRect(0, 0, w, hz + 2);
      // sol baixo
      const sx = w * 0.7, sy = hz * 0.8, sr = Math.min(w, h) * 0.12;
      gr = x.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 5); gr.addColorStop(0, 'rgba(255,236,170,.95)'); gr.addColorStop(0.12, 'rgba(255,196,110,.55)'); gr.addColorStop(1, 'rgba(255,150,70,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, hz);
      x.fillStyle = '#fff1c4'; x.beginPath(); x.arc(sx, sy, sr, 0, 6.283); x.fill();
      // nuvens finas e suaves
      for (let i = 0; i < 5; i++) { const cy = hz * (0.16 + i * 0.12), cw = w * (0.35 + (i % 3) * 0.12), cx = ((i * 0.41) % 1) * w; x.save(); x.translate(cx, cy); x.scale(1, 0.05); const cg = x.createRadialGradient(0, 0, 0, 0, 0, cw * 0.5); cg.addColorStop(0, 'rgba(255,170,120,.28)'); cg.addColorStop(1, 'rgba(255,170,120,0)'); x.fillStyle = cg; x.fillRect(-cw, -cw, cw * 2, cw * 2); x.restore(); }
      // coliseu: três camadas de arcos recortados (evenodd) — o céu aparece por dentro dos arcos
      const tiers = [{ y: hz - h * 0.42, ht: h * 0.12, n: 18, c0: '#3a2230', c1: '#26151f' }, { y: hz - h * 0.30, ht: h * 0.14, n: 16, c0: '#4b2c35', c1: '#2d1a22' }, { y: hz - h * 0.16, ht: h * 0.16, n: 14, c0: '#5e3a3a', c1: '#33201f' }];
      for (const T of tiers) {
        x.fillStyle = '#12090a'; x.fillRect(0, T.y, w, T.ht);                       // interior escuro
        const aw = w / T.n, p = new Path2D(); p.rect(0, T.y, w, T.ht);
        for (let i = 0; i < T.n; i++) { const ax = i * aw + aw * 0.16, bw = aw * 0.68, r = bw / 2; p.moveTo(ax, T.y + T.ht); p.lineTo(ax, T.y + T.ht * 0.46); p.arc(ax + r, T.y + T.ht * 0.46, r, Math.PI, 0); p.lineTo(ax + bw, T.y + T.ht); p.closePath(); }
        const lg = x.createLinearGradient(0, T.y, 0, T.y + T.ht); lg.addColorStop(0, T.c0); lg.addColorStop(1, T.c1); x.fillStyle = lg; x.fill(p, 'evenodd');
        x.fillStyle = 'rgba(255,190,120,.35)'; x.fillRect(0, T.y, w, 2);                // cornija iluminada
      }
      x.fillStyle = '#3b2430'; x.fillRect(0, hz - h * 0.04, w, h * 0.04);             // muro do pódio
      x.fillStyle = 'rgba(255,190,120,.4)'; x.fillRect(0, hz - h * 0.04, w, 2);
      // areia
      gr = x.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#b98a52'); gr.addColorStop(0.5, '#8c6438'); gr.addColorStop(1, '#4a3320'); x.fillStyle = gr; x.fillRect(0, hz, w, h - hz);
      x.strokeStyle = 'rgba(255,225,170,.09)'; x.lineWidth = 1; for (let i = 0; i < 26; i++) { const yy = hz + (h - hz) * Math.pow(i / 26, 1.7); x.beginPath(); x.moveTo(0, yy); x.lineTo(w, yy); x.stroke(); }
      // reflexo do sol na areia
      gr = x.createRadialGradient(sx, hz, 0, sx, hz, w * 0.4); gr.addColorStop(0, 'rgba(255,214,140,.45)'); gr.addColorStop(1, 'rgba(255,214,140,0)'); x.save(); x.scale(1, 0.28); x.translate(0, hz / 0.28 - hz); x.fillStyle = gr; x.fillRect(0, hz / 0.28 - hz * 0.0, w, h); x.restore();
      // vinheta
      gr = x.createRadialGradient(w * 0.55, h * 0.5, Math.min(w, h) * 0.35, w * 0.55, h * 0.5, Math.max(w, h) * 0.85); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,4,3,.72)'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      S._hz = hz; S._sun = { x: sx, y: sy, r: sr };
    }
    S.resize = function (W, H) { w = W; h = H; buildStatic(); };
    S.gfxReset = function () { if (static_) { static_ = null; buildStatic(); } };   // tela nova: a antiga pode ter perdido o contexto       // fundo guardado em canvas: repinta se o contexto gráfico cair
    if (AoB.Gfx) AoB.Gfx.track(S);

    // silhueta de gladiador: peças simples, contra o sol (sombra pura + fio de luz bronze na lâmina)
    function figure(c, px, py, s, dir, ph) {
      const br = Math.sin(t * 1.7 + ph) * 0.8 * s;
      c.save(); c.translate(px, py); c.scale(dir, 1); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0a0605'; c.fillStyle = '#0a0605';
      c.lineWidth = 9 * s; c.beginPath(); c.moveTo(-3 * s, -34 * s); c.lineTo(-13 * s, -2 * s); c.moveTo(3 * s, -34 * s); c.lineTo(17 * s, -2 * s); c.stroke();        // pernas
      c.lineWidth = 15 * s; c.beginPath(); c.moveTo(0, -35 * s); c.lineTo(2 * s, -62 * s + br); c.stroke();                                              // tronco
      c.fillStyle = '#0a0605'; c.beginPath(); c.arc(3 * s, -73 * s + br, 7.5 * s, 0, 6.283); c.fill();                                                  // cabeça
      c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-3 * s, -80 * s + br); c.quadraticCurveTo(-9 * s, -92 * s + br, -17 * s, -84 * s + br); c.stroke();      // crista do elmo
      c.lineWidth = 7 * s; c.beginPath(); c.moveTo(2 * s, -60 * s + br); c.lineTo(22 * s, -56 * s + br); c.lineTo(38 * s, -66 * s + br); c.stroke();          // braço da espada
      c.lineWidth = 3.2 * s; c.beginPath(); c.moveTo(38 * s, -66 * s + br); c.lineTo(72 * s, -96 * s + br); c.stroke();                                   // lâmina
      c.strokeStyle = 'rgba(243,213,148,.8)'; c.lineWidth = 1 * s; c.beginPath(); c.moveTo(39 * s, -68 * s + br); c.lineTo(72 * s, -97 * s + br); c.stroke();
      c.fillStyle = '#0a0605'; c.beginPath(); c.arc(-9 * s, -52 * s + br, 14 * s, 0, 6.283); c.fill();                                                    // escudo
      c.strokeStyle = 'rgba(224,180,92,.45)'; c.lineWidth = 1.4 * s; c.beginPath(); c.arc(-9 * s, -52 * s + br, 13 * s, -2.4, 0.4); c.stroke();
      c.restore();
    }
    function torch(c, x, y, s) {
      c.fillStyle = '#120a08'; c.fillRect(x - 7 * s, y - 120 * s, 14 * s, 120 * s); c.fillRect(x - 13 * s, y - 126 * s, 26 * s, 10 * s);
      const fl = 1 + Math.sin(t * 11 + x) * 0.12 + Math.sin(t * 17 + x * 2) * 0.08;
      const gl = c.createRadialGradient(x, y - 148 * s, 2, x, y - 148 * s, 90 * s * fl); gl.addColorStop(0, 'rgba(255,200,110,.55)'); gl.addColorStop(1, 'rgba(255,140,50,0)');
      c.fillStyle = gl; c.fillRect(x - 100 * s, y - 250 * s, 200 * s, 200 * s);
      for (const [r, col] of [[1, '#e0682a'], [0.72, '#f6a53a'], [0.4, '#fff0b0']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - 9 * s * r, y - 128 * s); c.quadraticCurveTo(x - 12 * s * r * fl, y - 150 * s, x + Math.sin(t * 9 + x) * 3 * s, y - 176 * s * (0.8 + 0.2 * r) * fl); c.quadraticCurveTo(x + 12 * s * r * fl, y - 150 * s, x + 9 * s * r, y - 128 * s); c.fill(); }
    }

    S.update = function (dt) { t += dt; sway = Math.sin(t * 0.22) * 6; };
    S.draw = function (c, alpha, W, H) {
      if (!static_) buildStatic();
      const hz = S._hz, sc = Math.min(W / 960, H / 540) * 1.15;
      c.drawImage(static_, 0, 0, W, H);
      // pulso do sol
      const pu = 0.85 + Math.sin(t * 0.7) * 0.15, sn = S._sun; const gr = c.createRadialGradient(sn.x, sn.y, 0, sn.x, sn.y, sn.r * 4.5); gr.addColorStop(0, `rgba(255,230,160,${0.28 * pu})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
      c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(sn.x - sn.r * 5, sn.y - sn.r * 5, sn.r * 10, sn.r * 10); c.globalCompositeOperation = 'source-over';
      // figuras de frente uma para a outra, com sombra longa pela areia
      const fy = hz + (H - hz) * 0.5, fx = W * 0.66;
      c.fillStyle = 'rgba(20,10,6,.35)'; c.beginPath(); c.ellipse(fx - 80 * sc, fy + 3 * sc, 150 * sc, 8 * sc, 0, 0, 6.283); c.fill();
      figure(c, fx - 85 * sc + sway * 0.4, fy, 1.5 * sc, 1, 0); figure(c, fx + 70 * sc - sway * 0.4, fy + 6 * sc, 1.6 * sc, -1, 2.1);
      torch(c, W * 0.47, H * 0.9, sc * 1.1); torch(c, W * 0.94, H * 0.96, sc * 1.3);
      // poeira e brasas
      c.fillStyle = 'rgba(255,225,170,.5)'; for (const m of motes) { const px = ((m.x + t * 0.006 * m.z + Math.sin(t * 0.4 + m.ph) * 0.01) % 1) * W, py = (m.y + Math.sin(t * 0.3 + m.ph) * 0.015) * H; c.globalAlpha = 0.15 + 0.35 * m.z * (0.6 + 0.4 * Math.sin(t + m.ph)); c.fillRect(px, py, m.s, m.s); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
      for (const e of embers) { const yy = ((e.y - t * e.v) % 1 + 1) % 1; const px = e.x * W + Math.sin(t * 1.3 + e.ph) * 14 * sc; c.fillStyle = `rgba(255,${150 + (e.ph * 20 | 0)},60,${0.8 * (1 - yy)})`; c.fillRect(px, (0.35 + yy * 0.6) * H, 2, 2); }
      c.globalCompositeOperation = 'source-over';
    };
    return S;
  };

  // estilos próprios do título (kit compartilhado fica em style.css)
  const st = el('style', null, `
  .title { position: absolute; left: max(var(--gutter), 5vw); top: 50%; transform: translate(-30px, -50%); opacity: 0; width: min(21rem, 46vw); display: flex; flex-direction: column; gap: 1.6rem; pointer-events: none; transition: transform .7s var(--ease-out), opacity .6s; }
  .title.is-in { transform: translateY(-50%); opacity: 1; } .title > * { pointer-events: auto; }
  .title__mark { text-align: left; filter: drop-shadow(0 4px 0 rgba(0,0,0,.6)) drop-shadow(0 0 28px rgba(224,180,92,.25)); }
  .title__a, .title__b { font-family: var(--font-title); font-weight: 700; text-transform: uppercase; line-height: .95; background: linear-gradient(180deg, #fff2c8 8%, #e0b45c 52%, #8c5e22 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .title__a { font-size: clamp(2.6rem, 9vw, 5rem); letter-spacing: .1em; } .title__b { font-size: clamp(1.2rem, 4vw, 2.1rem); letter-spacing: .34em; padding-left: .2em; margin-top: .15rem; }
  .title__rule { display: flex; align-items: center; gap: .8rem; margin-top: .6rem; } .title__rule span { flex: 1; height: 1px; background: linear-gradient(90deg, var(--bronze-3), transparent); }
  .title__rule em { font: 600 .8rem var(--font-title); letter-spacing: .5em; text-transform: uppercase; color: var(--marble); font-style: normal; text-shadow: 0 1px 3px #000; }
  .title__menu { display: flex; flex-direction: column; gap: .7rem; }
  .title__menu > .btn { justify-content: flex-start; padding-left: 1.1rem; }
  .title__cont { flex-wrap: wrap; row-gap: 0; } .title__sub { flex-basis: 100%; margin: -.1rem 0 0 calc(18px + .5em); font: 500 .8rem var(--font-body); letter-spacing: .02em; text-transform: none; opacity: .85; }
  .title__tools { display: flex; gap: .5rem; margin-top: .2rem; } .title__keys { font-size: .8rem; letter-spacing: .04em; }
  body[data-input='touch'] .title__keys { display: none; }
  .slot--empty { border-style: dashed; } .slot .btn--icon { min-height: 2.2rem; min-width: 2.2rem; }
  .btn--primary .title__sub, .btn--primary small { color: inherit; }
  body.compact .title { gap: .9rem; width: min(19rem, 44vw); } body.compact .title__a { font-size: clamp(2rem, 8vw, 3.2rem); } body.compact .title__menu { gap: .5rem; } body.compact .title__rule { margin-top: .3rem; }
  body.compact .title__menu .btn { min-height: 2.35rem; } body.compact .title__keys { display: none; }
  @media (max-width: 640px) { .title { width: 52vw; } }
  `); doc.head.append(st);
})(typeof window !== 'undefined' ? window : globalThis);
