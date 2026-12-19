/* Save — dados puros e versionados (seção 12 da régua).
 * - cada slot guarda um objeto { v, ... } só de números/textos/listas/ids, nunca objetos vivos
 * - escrita segura: o save anterior vira backup ANTES de gravar o novo; se o novo estiver quebrado, carrega o backup e avisa
 * - cada versão tem sua função de migração; saves de versões antigas são testados em tests/verify.js
 * - o que carrega é validado (tipos, faixas, ids que não existem mais) porque jogadores editam saves */
(function (g) {
  'use strict';
  const AoB = g.AoB;
  const SLOTS = 3;
  const LEGACY_KEY = 'ArenaOfBlades_SaveSlots'; // formato do jogo anterior (legacy/), mesmo navegador/origem

  // migrações: MIGRATIONS[n] converte a versão n na n+1. A versão 1 é a primeira da reconstrução.
  const MIGRATIONS = {};

  const Save = {
    SLOTS, MIGRATIONS,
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

    /** → { state, usedBackup } ou { state:null, error } — nunca lança. */
    read(n) {
      let err = null;
      try { const st = this._parse(AoB.Storage.get(this.key(n))); if (st) return { state: st, usedBackup: false }; }
      catch (e) { err = e; console.warn('[save] slot', n, 'quebrado:', e.message); }
      try {
        const st = this._parse(AoB.Storage.get(this.bak(n)));
        if (st) return { state: st, usedBackup: true, error: err };
      } catch (e) { err = err || e; }
      return { state: null, error: err };
    },
    summary(n) {
      if (!AoB.Game || !AoB.Game.sanitize) return { loading: true, slot: n };
      const r = this.read(n); if (!r.state) return { empty: true, damaged: !!r.error, slot: n };
      const s = r.state, h = s.hero;
      return { empty: false, slot: n, name: h.name, level: h.level, origin: h.origin, style: h.styleId, league: s.ladder.league, day: s.world.day, city: s.world.city,
        gold: h.gold, playSeconds: s.playSeconds, savedAt: s.savedAt, usedBackup: r.usedBackup, finished: !!s.flags.finished };
    },
    /** Grava com backup. Retorna true/false; em falha de armazenamento o jogo segue e avisa (evento 'storage-fail'). */
    write(n, state) {
      if (AoB.Engine && AoB.Engine.halted) return false; // nunca grava a partir de um estado que acabou de falhar
      try {
        state.v = AoB.SAVE_VERSION; state.savedAt = Date.now();
        const json = JSON.stringify(state);
        const key = this.key(n), prev = AoB.Storage.get(key);
        if (prev) AoB.Storage.set(this.bak(n), prev);
        const ok = AoB.Storage.set(key, json);
        if (ok) AoB.bus.emit('saved', { slot: n });
        return ok;
      } catch (e) { console.error('[save] falha ao gravar', e); AoB.bus.emit('storage-fail', e); return false; }
    },
    delete(n) { AoB.Storage.remove(this.key(n)); AoB.Storage.remove(this.bak(n)); },
    firstFreeSlot() { for (let i = 1; i <= SLOTS; i++) if (this.summary(i).empty && !AoB.Storage.get(this.key(i))) return i; return 0; },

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
