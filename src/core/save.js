/* Save — dados puros e versionados (seção 12 da régua).
 * - cada slot guarda um objeto { v, ... } só de números/textos/listas/ids, nunca objetos vivos
 * - escrita segura: o save anterior vira backup ANTES de gravar o novo; se o novo estiver quebrado, carrega o backup e avisa
 * - cada versão tem sua função de migração; saves de versões antigas são testados em tests/verify.js
 * - o que carrega é validado (tipos, faixas, ids que não existem mais) porque jogadores editam saves
 * - DUAS casas para cada save: localStorage (rápido, síncrono) e IndexedDB (cópia durável). Motivo (usuário: "o jogo travou e
 *   perdi meu save", o slot voltou VAZIO): no GitHub Pages todos os projetos de kauadiasr-lang.github.io dividem o mesmo
 *   localStorage, com ~5 MB para todos juntos: um projeto que enche esse espaço faz a gravação falhar, e um que chame
 *   localStorage.clear() apaga este save junto. O IndexedDB tem cota própria e não é tocado por esse clear. Ao ler, vale a cópia
 *   válida mais nova entre as quatro (principal e backup de cada casa). Dá também para baixar o herói num arquivo e importar. */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const SLOTS = 3;
  const LEGACY_KEY = 'ArenaOfBlades_SaveSlots'; // formato do jogo anterior (legacy/), mesmo navegador/origem

  // migrações: MIGRATIONS[n] converte a versão n na n+1. A versão 1 é a primeira da reconstrução.
  const MIGRATIONS = {};

  // ---------- cópia durável (IndexedDB): tudo é lido para a memória ao abrir, e gravado em segundo plano ----------
  const IDB = {
    db: null, cache: {}, _ready: null,
    open() {
      if (this._ready) return this._ready;
      this._ready = new Promise(res => {
        const done = ok => { clearTimeout(to); res(ok); }, to = setTimeout(() => res(false), 2500);      // navegador que trava o IndexedDB: segue sem ele
        try {
          const rq = g.indexedDB.open('aob2', 1);
          rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
          rq.onerror = rq.onblocked = () => done(false);
          rq.onsuccess = () => {
            this.db = rq.result;
            const cur = this.db.transaction('kv', 'readonly').objectStore('kv').openCursor();
            cur.onsuccess = () => { const c = cur.result; if (c) { if (typeof c.value === 'string') this.cache[c.key] = c.value; c.continue(); } else done(true); };
            cur.onerror = () => done(false);
          };
        } catch (e) { done(false); }
      });
      return this._ready;
    },
    get(k) { return Object.prototype.hasOwnProperty.call(this.cache, k) ? this.cache[k] : null; },
    set(k, v) { this.cache[k] = v; if (!this.db) return false; try { this.db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); return true; } catch (e) { return false; } },
    remove(k) { delete this.cache[k]; if (this.db) try { this.db.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch (e) { /* ignorado */ } },
  };

  const Save = {
    SLOTS, MIGRATIONS, IDB,
    /** Abre a cópia durável (a tela de título espera isto antes de listar os slots). */
    ready() { return IDB.open(); },
    key: n => `aob2.slot.${n}`,
    bak: n => `aob2.slot.${n}.bak`,

    _parse(raw) {
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object' || typeof s.v !== 'number') throw new Error('save sem versão');
      if (s.v > AoB.SAVE_VERSION) throw new Error('save de uma versão mais nova do jogo');
      let cur = s;
      while (cur.v < AoB.SAVE_VERSION) {
        const m = MIGRATIONS[cur.v]; if (!m) throw new Error(`sem migração a partir da v${cur.v}`);
        cur = m(cur); if (!cur || typeof cur.v !== 'number') throw new Error('migração falhou');
      }
      if (!AoB.Game || !AoB.Game.sanitize) throw new Error('regras do jogo ainda não carregaram');
      const clean = AoB.Game.sanitize(cur); // lança se não der pra salvar a partida
      return clean;
    },

    /** → { state, usedBackup, restored } ou { state:null, error } — nunca lança. Vale a cópia válida mais nova das quatro:
     *  principal e backup do localStorage, principal e backup do IndexedDB (restored = veio da cópia durável). */
    read(n) {
      let err = null, best = null; const seen = new Set();
      const srcs = [['ls', this.key(n), AoB.Storage.get(this.key(n))], ['ls-bak', this.bak(n), AoB.Storage.get(this.bak(n))],
        ['idb', this.key(n), IDB.get(this.key(n))], ['idb-bak', this.bak(n), IDB.get(this.bak(n))]];
      for (const [src, , raw] of srcs) {
        if (!raw || seen.has(raw)) continue; seen.add(raw);
        try { const st = this._parse(raw); if (st && (!best || (st.savedAt || 0) > (best.state.savedAt || 0))) best = { state: st, src }; }
        catch (e) { err = err || e; if (src === 'ls') console.warn('[save] slot', n, 'quebrado:', e.message); }
      }
      if (!best) return { state: null, error: err };
      return { state: best.state, usedBackup: best.src !== 'ls' && best.src !== 'idb', restored: best.src.startsWith('idb') && best.state.savedAt > this._lsAt(n), error: err };
    },
    _lsAt(n) { try { const r = AoB.Storage.get(this.key(n)); return r ? (JSON.parse(r).savedAt || 0) : 0; } catch (e) { return 0; } },
    summary(n) {
      if (!AoB.Game || !AoB.Game.sanitize) return { loading: true, slot: n };
      const r = this.read(n); if (!r.state) return { empty: true, damaged: !!r.error, slot: n };
      const s = r.state, h = s.hero;
      return { empty: false, slot: n, name: h.name, level: h.level, origin: h.origin, style: h.styleId, league: s.ladder.league, day: s.world.day, city: s.world.city,
        gold: h.gold, playSeconds: s.playSeconds, savedAt: s.savedAt, usedBackup: r.usedBackup, finished: !!s.flags.finished };
    },
    /** Grava com backup nas duas casas. Retorna true se ao menos uma gravou; se nenhuma gravou, o jogo segue e avisa ('storage-fail').
     *  Um save que não abre (danificado) nunca é empurrado para fora: vai para a chave .rescue antes de virar backup. */
    write(n, state) {
      if (AoB.Engine && AoB.Engine.halted) return false; // nunca grava a partir de um estado que acabou de falhar
      try {
        state.v = AoB.SAVE_VERSION; state.savedAt = Date.now();
        const json = JSON.stringify(state);
        const key = this.key(n), bak = this.bak(n), prev = AoB.Storage.get(key), prevI = IDB.get(key);
        // o que este jogo acabou de gravar já é bom: só confere (e guarda se não abrir) o que veio de fora, uma vez por slot
        const last = (this._last = this._last || {})[n];
        for (const pv of [prev, prevI]) if (pv && pv !== last && pv !== json && !IDB.get(key + '.rescue')) { try { this._parse(pv); } catch (e) { IDB.set(key + '.rescue', pv); AoB.Storage.set(key + '.rescue', pv, true); } }
        if (prev) AoB.Storage.set(bak, prev, true);
        const lsOk = AoB.Storage.set(key, json, true);
        if (prevI) IDB.set(bak, prevI);
        const idbOk = IDB.set(key, json);
        if (!lsOk && !idbOk) { AoB.bus.emit('storage-fail', new Error('sem espaço para gravar')); return false; }
        if (!lsOk) AoB.bus.emit('storage-full');                      // gravou só na cópia durável: avisa uma vez (diagnóstico)
        if (!this._persistAsked && g.navigator.storage && g.navigator.storage.persist) { this._persistAsked = true; g.navigator.storage.persisted().then(p => { if (!p) g.navigator.storage.persist(); }).catch(() => {}); }
        this._last[n] = json;
        AoB.bus.emit('saved', { slot: n });
        return true;
      } catch (e) { console.error('[save] falha ao gravar', e); AoB.bus.emit('storage-fail', e); return false; }
    },
    delete(n) { for (const k of [this.key(n), this.bak(n)]) { AoB.Storage.remove(k); IDB.remove(k); } },
    firstFreeSlot() { for (let i = 1; i <= SLOTS; i++) if (this.summary(i).empty && !AoB.Storage.get(this.key(i)) && !IDB.get(this.key(i))) return i; return 0; },

    // ---------- cópia em arquivo (o jogador guarda onde quiser) ----------
    /** Texto do arquivo de um slot (o save como está, já validado), ou null. */
    exportText(n) { const r = this.read(n); return r.state ? JSON.stringify(Object.assign({ aob: 'heroi' }, r.state)) : null; },
    /** Baixa o slot num arquivo .json (o navegador pergunta onde guardar no computador; no celular vai para Downloads/Arquivos).
     *  Anota a hora da cópia, fora do save (aob2.copy.N), para o menu de pausa dizer "última cópia: há 3 dias" e lembrar quem nunca fez. */
    download(n, name) {
      const txt = this.exportText(n); if (!txt) return false;
      const d = new Date(), pad = v => String(v).padStart(2, '0'), stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const safe = String(name || 'heroi').normalize('NFD').replace(/[^\w-]+/g, '') || 'heroi', doc = g.document;
      const a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = `arena-${safe}-${stamp}.json`;
      doc.body.append(a); a.click(); g.setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      AoB.Storage.set(`aob2.copy.${n}`, String(Date.now()), true); IDB.set(`aob2.copy.${n}`, String(Date.now()));
      return true;
    },
    /** Hora (ms) da última cópia em arquivo deste slot, ou 0. */
    copyAt(n) { return Math.max(+AoB.Storage.get(`aob2.copy.${n}`) || 0, +IDB.get(`aob2.copy.${n}`) || 0); },
    /** "hoje", "ontem", "há 5 dias" ou "nunca". */
    copyAgo(n) { const t = this.copyAt(n); if (!t) return 'nunca'; const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; },
    /** Lê um arquivo de herói → estado validado (lança com a razão se não for um herói deste jogo). */
    importText(txt) { const o = JSON.parse(txt); if (!o || o.aob !== 'heroi') throw new Error('o arquivo não é um herói do Arena of Blades'); delete o.aob; return this._parse(JSON.stringify(o)); },

    // ---------- importador do jogo anterior ----------
    /** Lê os heróis do jogo anterior guardados neste navegador. Nunca altera nada lá. */
    legacyHeroes() {
      const out = [];
      try {
        const raw = AoB.Storage.get(LEGACY_KEY); if (!raw) return out;
        const arr = JSON.parse(raw); if (!Array.isArray(arr)) return out;
        arr.forEach((entry, i) => {
          const p = entry && entry.data && entry.data.player; if (!p || typeof p.name !== 'string' || !p.baseStats) return;
          out.push({ index: i, name: p.name.slice(0, 18), level: AoB.num(p.level, 1, 1, 99), gold: AoB.num(p.gold, 0, 0, 1e9), wins: AoB.num(p.wins, 0, 0, 1e6),
            race: String(p.race || 'humano'), stats: { str: AoB.num(p.baseStats.str, 4), agi: AoB.num(p.baseStats.agi, 4), int: AoB.num(p.baseStats.int, 4), def: AoB.num(p.baseStats.def, 4), acc: AoB.num(p.baseStats.acc, 4), luk: AoB.num(p.baseStats.luk, 4) } });
        });
      } catch (e) { console.warn('[save] não consegui ler o jogo anterior', e); }
      return out;
    },
  };
  AoB.Save = Save;
})(typeof window !== 'undefined' ? window : globalThis);
