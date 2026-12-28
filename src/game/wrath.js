/* Vigília, parte 4: a arma Cova e Aurora, a fúria de Seraphiel e o Cálice. Puro (roda no Node: tests/verify.js).
 *
 * Pedido do jogador: "um esboço da arma de osso misturada com a textura sagrada" (escolheu a versão "Cova e aurora"); depois, "após
 * derrotar o ZUMBERLÊNIO o vigília ficar com muita raiva: VOCÊ SUJOU O SAGRADO COM ESSA CÓPIA INSTÁVEL! NÃO EXISTE MAIS PIEDADE PARA
 * VOCÊ!", "uma Boss battle agora sem ser um teste", "o Boss mais forte até agora", e quem vencer "ganha uma poção única que além de
 * despertar sua linhagem também te dá um par de asas e com ele você consegue acessar um novo cenário, o céu".
 *
 * Decisões daqui, e o porquê:
 *  - quem vence o Rei com a arma consagrada NA MÃO não leva uma cópia de osso: a própria arma vira Cova e Aurora. Ela poupa (é a
 *    consagrada) e marca (é osso do Rei), e fica travada para encantamento e runa como toda arma de osso;
 *  - Seraphiel vem na hora, e cura o herói antes: quem acabou de lutar com o Rei entraria morto numa luta que já é a mais dura;
 *  - perder não custa ouro: ela espera no Templo da Vigília (Ficha, aba Linhagem) e pode ser chamada de novo;
 *  - três fases, cada uma muda a regra: sem piedade (o botão Poupar some), no ar (só quem atira alcança; o mergulho é avisado e a
 *    deixa Exposta) e a aurora partida (não voa mais, e o estouro pega a pista inteira: não há para onde recuar, só guardar). */
(function (g) {
  'use strict';
  const AoB = g.AoB, D = AoB.Data, Game = AoB.Game, RULES = Game.ITEM_RULES, clamp = AoB.clamp;

  // FLAME: Chama máxima de quem bebeu o Cálice. AIR_GAP: rodadas no chão entre um voo e outro.
  // FORCE: [nível, vida ×, dano ×], reta entre um ponto e outro. Um número só não servia: medido com os robôs (docs/VIGILIA4.md), a
  // mesma força dava 17% de vitória no nível 40 (o herói acabou de trocar de liga) e 88% no 68
  const K = Game.WRATH = { DAWN: 'ca_', FLAME: 8, AIR_GAP: 3, FORCE: [[10, 3.15, 2.2], [25, 3.2, 2.2], [35, 3.8, 2.4], [40, 2.85, 1.8], [52, 3.05, 1.85], [59, 3.2, 2], [60, 4.9, 2.6], [75, 5.3, 2.75]] };
  const forceAt = L => { const F = K.FORCE; if (L <= F[0][0]) return F[0].slice(1); for (let i = 1; i < F.length; i++) if (L <= F[i][0]) { const a = F[i - 1], b = F[i], t = (L - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return F[F.length - 1].slice(1); };
  Game.wrathForce = forceAt;

  // ---------- a arma Cova e Aurora ----------
  const baseItem = D.item, cache = {};
  const BLURB = 'O osso do Rei subiu pela arma consagrada e a luz não saiu dela: metade cova, metade aurora. Poupa quem a luz poupa, e o que o encantamento dela deixa no alvo vira Marca do Osso, que não sai mais na luta. Não aceita encantamento nem runa nova. Não se vende.';
  /** A peça de uma id 'ca_…' (montada uma vez), ou null. bone + gift: as regras das duas valem sem código próprio. */
  Game.dawnItem = function (id) {
    if (typeof id !== 'string' || !id.startsWith(K.DAWN)) return null;
    if (cache[id]) return cache[id];
    const base = baseItem(id.slice(K.DAWN.length));
    if (!base || base.slot !== 'weapon' || base.bone || base.gift) return null;
    return (cache[id] = Object.assign({}, base, { id, name: `${base.name} de Cova e Aurora`, bone: true, boneOf: base.id, gift: true, giftOf: base.id, dawn: true,
      rarity: 'legend', excl: true, relic: true, prize: 'rei_cova', blurb: `${base.name}. ${BLURB}` }));
  };
  D.item = id => baseItem(id) || Game.dawnItem(id);

  /** A arma consagrada vira Cova e Aurora, levando encantamento e runa. → { id, from, ench, rune } ou null (não está mais com o herói). */
  Game.dawnFuse = function (state, from) {
    const h = state.hero, it = D.item(from); if (!it || !it.gift || it.bone) return null;
    const id = K.DAWN + it.giftOf; if (!D.item(id)) return null;
    let slot = null; for (const s in h.equipment) if (h.equipment[s] === from) slot = s;
    const vault = (h.bank && h.bank.vault) || [];
    if (slot) h.equipment[slot] = id; else if (h.bag.includes(from)) h.bag[h.bag.indexOf(from)] = id; else if (vault.includes(from)) vault[vault.indexOf(from)] = id; else return null;
    const en = h.enchants && h.enchants[from], rune = h.runes && h.runes[from];
    if (en) h.enchants[id] = en; if (rune) h.runes[id] = Object.assign({}, rune);
    if (Game.forgetItem) Game.forgetItem(h, from);
    if (state.codex && !state.codex.items.includes(id)) state.codex.items.push(id);
    return { id, from, ench: en || null, rune: rune ? rune.id : null };
  };
  // a queda do Rei (src/game/king.js chama Game.boneDrop em toda vitória): com a consagrada na mão, não cai cópia — a arma se transforma
  const baseDrop = Game.boneDrop;
  Game.boneDrop = function (state, def) {
    if (def && typeof def.boneWeapon === 'string' && def.boneWeapon.startsWith(Game.VIGIL.GIFT)) {
      const f = Game.dawnFuse(state, def.boneWeapon);
      if (f) { const w = wst(state.hero); if (!w.won) w.pend = 1; return Object.assign({ dawn: true, at: 'hand' }, f); }
    }
    return baseDrop(state, def);
  };

  // ---------- Seraphiel, a Ira da Aurora ----------
  // hero.wrath: pend = ela está à sua espera; tries = quantas vezes você caiu; won = vencida; news = ainda não desceu pela primeira vez
  const wst = hero => (hero.wrath = hero.wrath || {});
  D.statuses.voo = { name: 'No ar', icon: 'wings', kind: 'good', stack: 1, desc: 'Só alcança quem atira, arremessa, usa lança ou feitiço. Quem luta de perto espera o mergulho.' };

  const sk = (id, o) => { D.skills[id] = Object.assign({ id, cd: 0, cost: {}, range: 'weapon', mult: 1, hits: 1, kind: 'attack', status: [], tags: [], enemyOnly: true }, o); };
  sk('sr_sentence', { name: 'Sentença', icon: 'javelin', heavy: true, cd: 3, range: [1, 3], mult: 1.9, status: [{ id: 'marked', ch: 100, turns: 3 }],
    tell: 'A lança dela para no ar, apontada para o seu peito: SENTENÇA!', desc: 'Golpe avisado de lança, até 3 casas. Quem é atingido fica Marcado.' });
  sk('sr_rain', { name: 'Penas em Brasa', icon: 'flame', air: true, range: [1, 9], mult: 0.36, hits: 3, cd: 2, featherFx: true, accBonus: 8, status: [{ id: 'burn', ch: 45, turns: 2, power: 0.025 }],
    desc: 'Três penas acesas que caem em qualquer casa da pista. Podem queimar.' });
  sk('sr_dive', { name: 'Mergulho da Aurora', icon: 'wings', heavy: true, air: true, lands: true, dash: 9, range: [1, 9], mult: 2.1, selfAfter: [{ id: 'exposed', turns: 2 }],
    tell: 'Ela fecha as seis asas lá no alto: vai MERGULHAR!', desc: 'Desce do ar em cima de você, onde quer que esteja. Guardar corta e faz ela cravar as asas no chão: perde a vez, Exposta.' });
  sk('sr_burst', { name: 'Aurora Partida', icon: 'sun', heavy: true, range: [1, 9], mult: 1.85, cd: 3, burstFx: true, status: [{ id: 'blind', ch: 100, turns: 2 }],
    tell: 'O halo partido racha mais: a luz vai ESTOURAR pela pista inteira!', desc: 'Um estouro que pega a pista toda: recuar não adianta. Guardar corta. Cega.' });

  RULES.ira_aurora = { name: 'Ira da Aurora',
    desc: () => 'Sem piedade: não pode ser poupada. Com menos de dois terços da vida ela voa: só quem atira, arremessa, usa lança ou feitiço alcança. O mergulho é avisado: quem guarda faz ela cravar as asas no chão e perder a vez. Atordoar no ar a derruba. No último terço, o halo parte e a luz estoura pela pista inteira.',
    immune: ['fear'],
    // quase não desvia: enfrenta. Com a esquiva comum dela, quem bate forte e devagar (o Colosso) errava um golpe em três e nunca vencia
    // depois do nível 60 (0 de 12), enquanto a Dança vencia sempre
    mods: { dodge: -44 },
    onTurn(c) {
      const f = c.f, B = c.B; if (!f.skills.includes('sr_dive')) return;      // só na fase do voo
      if (f.status.voo) { f.flags.air = (f.flags.air || 0) + 1; return; }
      f.flags.ground = (f.flags.ground || 0) + 1;
      if (f.flags.ground > K.AIR_GAP && !f.charging && !f.status.stun) takeOff(B, f);
    },
    // tonta no ar, cai: é o prêmio de quem guardou o atordoamento (ou a flecha certa) para este momento
    onStatusIn(c) {
      if (c.id === 'voo') { c.f.flags.air = 0; c.f.flags.ground = 0; }
      if (c.id === 'stun' && c.f.status.voo && !(c.f.flags.stunImmune > 0)) { c.B.removeStatus(c.f, 'voo'); c.f.flags.ground = 0; c.B.addStatus(c.f, 'exposed', 2, { src: c.t || null }); c.B.text(c.f.side, 'Derrubada!', 'stun'); }
      return false;
    } };
  function takeOff(B, f) { B.addStatus(f, 'voo', 99, { src: f }); B.text(f.side, 'No ar!', 'wings'); }

  // a fala é do jogador, palavra por palavra
  Game.WRATH_LINE = ['VOCÊ SUJOU O SAGRADO COM ESSA CÓPIA INSTÁVEL!', 'NÃO EXISTE MAIS PIEDADE PARA VOCÊ!'];
  Game.wrathFoe = function (state) {
    const hero = state.hero, level = hero.level, F = forceAt(hero.level), tier = Game.tierOf(hero.level), ramp = Math.min(1, level * 0.14);
    return { id: 'ira_aurora', role: 'wrath', quick: true, champion: true, wrath: true, noMercy: true, noPenalty: true, name: 'Seraphiel', title: 'A Ira da Aurora', level, league: tier,
      creature: 'luz', origin: 'elfo', weapon: `w_spear_${tier}`, body: `b_medium_${tier}`, offhand: null, head: null, alt: null, enchant: 'sagrado',
      profile: { for: 4, agi: 3, def: 3, pre: 3, int: 3, sor: 1 }, skills: ['l_smite', 'l_blind', 'sr_sentence'], ai: 'duelista', rules: ['ira_aurora'],
      hpMul: +(1 + (F[0] - 1) * ramp).toFixed(2), dmgMul: +(1 + (F[1] - 1) * ramp).toFixed(2), quickGold: 4, quickXp: 3, reward: null, place: 'temple', night: false, region: null, hour: 0.5, bossDrum: true,
      phases: [
        { at: 0.66, banner: 'SEIS ASAS EM BRASA', sub: 'Ela sobe: só quem atira alcança. Guarde o mergulho: ela crava no chão e perde a vez', angel: 1,
          apply: { cleanse: true, self: [{ id: 'voo', turns: 99 }], skills: ['sr_rain', 'sr_dive'], dropSkills: ['l_smite'], skillCd: 0 } },
        { at: 0.33, banner: 'AURORA PARTIDA', sub: 'O halo quebra e ela não voa mais. A luz estoura pela pista inteira: guarde', angel: 2,
          apply: { cleanse: true, drop: ['voo'], self: [{ id: 'fury', turns: 4 }], skills: ['sr_burst', 'l_smite'], dropSkills: ['sr_dive', 'sr_sentence'], defMul: 0.85, ai: 'bruto', skillCd: 0 } }],
      look: { sex: 'f', skin: '#f3e6d6', hair: '#f6eed0', tint: '#e9e2cf', plume: '#f2c94c', hairStyle: 28, beard: 0, scale: 1.15, angel: 'serafim' },
      intro: 'A noite fica branca. Seis asas abrem sobre você, e a voz vem antes do rosto.', line: Game.WRATH_LINE.join(' '), defeat: 'A luz... escolheu... você.' };
  };
  /** Ela está à espera? → { ok, why, first } (first: ainda não desceu; vem sozinha depois da luta com o Rei). */
  Game.wrathWhy = function (state) {
    const w = state.hero.wrath || {};
    if (w.won) return { ok: false, why: 'Seraphiel já caiu.' };
    if (!w.pend) return { ok: false, why: 'Ninguém desceu. Dizem que ela só perde a calma se o osso do Rei da Cova tocar uma arma consagrada.' };
    return { ok: true, first: !w.tries };
  };
  /** A luta, com o herói inteiro: ela fecha as feridas para a sentença valer. */
  Game.wrathFight = function (state) {
    if (!Game.wrathWhy(state).ok) return null;
    state.hero.hpf = 1; if (state.hero.fatigue) state.hero.fatigue = 0;
    return Game.wrathFoe(state);
  };
  Game.wrathAfter = function (state, result) {
    const w = wst(state.hero);
    if (result === 'win') { const first = !w.won; w.won = 1; delete w.pend; if (first) Game.toolAdd(state.hero, 'calice'); return { won: true, chalice: first }; }
    w.tries = Math.min(99, (w.tries || 0) + 1); w.pend = 1; return { won: false, tries: w.tries };
  };

  // ---------- o Cálice de Seraphiel ----------
  // mora com as ferramentas (não ocupa bolsa, não se vende e não aparece entre os itens da luta), mas fora de Game.TOOL_ORDER: aquela
  // lista é a das sete das subregiões, e esta é de beber uma vez, com calma (Inventário)
  D.tools.calice = { id: 'calice', color: '#ffd76a', name: 'Cálice de Seraphiel', icon: 'chalice', max: 1, region: null, where: 'só com Seraphiel, a Ira da Aurora', use: 'Beber',
    desc: `Poção única. Desperta a Vigília (a Chama vai até ${K.FLAME} em vez de 5) e abre um par de asas, uma de osso e uma de luz. Com elas você sobe ao Céu.` };
  // as asas moram com as da Ordem (mesma roupa, mesma troca), mas não estão à venda: não entram em D.orderWingOrder
  K.WINGS = 'cova_aurora';
  D.orderWings[K.WINGS] = { name: 'Asas de Cova e Aurora', rank: 0, price: 0, unique: true, bone: true, desc: 'Uma de osso, uma de luz. Vieram no Cálice de Seraphiel e abrem o Céu.', col: ['#fff6d4', '#e2a836', '#fffaea', '#f6d478', '#ffffff', '#ffedb8', '255,216,130'] };
  Game.dawned = hero => !!(hero && hero.dawned && hero.lineage === 'luz');
  Game.chaliceWhy = function (hero) {
    if (Game.toolN(hero, 'calice') <= 0) return { ok: false, why: 'O Cálice não está com você.' };
    if (hero.lineage && hero.lineage !== 'luz') return { ok: false, why: `A luz não divide o corpo com ${D.lineages[hero.lineage].name}. Renuncie a ela antes de beber.` };
    return { ok: true, grants: !hero.lineage };
  };
  /** Beber: desperta (e jura, se não havia linhagem) e veste as asas. → { ok, granted, wings } */
  Game.drinkChalice = function (state) {
    const h = state.hero, ck = Game.chaliceWhy(h); if (!ck.ok) return ck;
    let granted = false;
    if (!h.lineage) { granted = !!Game.grantLineage(state, 'luz', { paid: true, free: true }); if (h.lineage !== 'luz') return { ok: false, why: 'A luz não pegou.' }; }
    Game.toolSpend(h, 'calice'); h.dawned = 1;
    const o = Game.orderOf(h); o.wings = o.wings.includes(K.WINGS) ? o.wings : o.wings.concat(K.WINGS); h.order = o; Game.orderWear(h, K.WINGS);
    return { ok: true, granted, wings: K.WINGS };
  };

  // ---------- a luta entra e sai do save ----------
  const afr = Game.applyFightResult;
  Game.applyFightResult = function (state, B, foeDef, result, assist) {
    const rw = afr(state, B, foeDef, result, assist);
    if (foeDef && foeDef.wrath) rw.wrath = Game.wrathAfter(state, result);
    return rw;
  };
  Game.sanitizeWrath = function (out, s) {
    const h = (s && s.hero) || {}, oh = out.hero, w = h.wrath;
    if (w && typeof w === 'object') { const o = {}; if (w.won) o.won = 1; else if (w.pend) o.pend = 1; const n = Math.round(Number(w.tries) || 0); if (n > 0) o.tries = Math.min(99, n); if (Object.keys(o).length) oh.wrath = o; }
    if (h.dawned) oh.dawned = 1;
    return out;
  };
  const san = Game.sanitize;
  Game.sanitize = s => Game.sanitizeWrath(san(s), s);
  void clamp;
})(typeof window !== 'undefined' ? window : globalThis);
