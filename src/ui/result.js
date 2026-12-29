/* Tela de resultado da luta e dicas de primeira vez.
 * Resultado: números sobem contando (som de tique), nível novo ganha faixa própria, o drop revela com a cor da raridade — e a derrota
 * nomeia a CAUSA com uma dica que serve ("aprenda com o erro", nunca só "você perdeu"). */
(function (g) {
  'use strict';
  const AoB = g.AoB, UI = AoB.UI, el = AoB.el, D = AoB.Data, doc = g.document;

  // ---------- avisos de primeira vez (uma vez por jogador; ficam guardados junto das configurações) ----------
  // A tabela é D.firstTips (src/data/tips.js). O que mudou em relação às quatro dicas soltas de antes:
  // - FILA: duas dicas no mesmo instante esperam a vez (antes a segunda apagava a primeira, que já estava marcada como vista e se perdia);
  //   a fila também espera os painéis fecharem, e a dica pedida numa cena e não mostrada fica para a próxima vez (não é marcada).
  // - SAI QUANDO SE FAZ: Tips.done(id) tira a dica da tela quando o jogador faz o que ela pede, e marca como vista se ele fez antes de ver.
  // - O tempo na tela depende do tamanho do texto e PARA enquanto há um painel aberto (a dica some por baixo e volta depois).
  // - Tecla de verdade num keycap (segue o remapeamento); no toque, o texto próprio, sem tecla; botão "Guia" quando há página.
  const Tips = AoB.Tips = {
    _el: null, _cur: null, _q: [], _left: 0, _iv: 0, _pumpT: 0,
    on() { return AoB.Settings.get('tips') !== false; },
    /** Aviso da tabela, uma vez por jogador. vars preenche {n}, {city}… Volta true se entrou na fila. */
    first(id, vars, o) {
      const T = D.firstTips && D.firstTips[id];
      if (!T || !this.on() || AoB.Settings.seen(id) || (this._cur && this._cur.id === id) || this._q.some(q => q.id === id)) return false;
      const q = { id, T, vars: vars || {}, scene: o && o.any ? null : AoB.Engine.sceneId };    // any: vale em qualquer cena
      if (T.now) {     // urgente: fura a fila; o aviso na tela sai logo (fica pelo menos 2,5 s)
        const i = this._q.findIndex(x => !x.T.now); this._q.splice(i < 0 ? this._q.length : i, 0, q);
        const c = this._cur;
        if (c) {
          // um aviso geral volta depois deste; um urgente antigo não (era sobre o que já passou: o encontro de trás, o golpe de antes)
          if (!c.T.now && !c.bumped) { c.bumped = true; this._q.splice(this._q.indexOf(q) + 1, 0, c); }
          this._left = Math.min(this._left, Math.max(0, 2500 - (Date.now() - c.at)));
        }
      } else this._q.push(q);
      this._pump(); return true;
    },
    /** Dica de texto livre (fora da tabela), com as mesmas regras. */
    maybe(id, text, o = {}) {
      if (!this.on() || AoB.Settings.seen(id) || (this._cur && this._cur.id === id) || this._q.some(q => q.id === id)) return false;
      this._q.push({ id, T: { icon: o.icon, text, page: o.page }, vars: {}, scene: AoB.Engine.sceneId }); this._pump(); return true;
    },
    /** O jogador fez o que a dica pede: ela sai da tela (ou da fila) e não aparece mais. */
    done(id) {
      if (this._cur && this._cur.id === id) this.hide();
      const i = this._q.findIndex(q => q.id === id); if (i >= 0) this._q.splice(i, 1);
      if (D.firstTips && D.firstTips[id] && !AoB.Settings.seen(id)) AoB.Settings.markSeen(id);
    },
    /** Texto pronto: {ação} vira keycap com a tecla ligada; {n}/{city}… vêm de vars. Exposto para os testes. */
    render(T, vars) {
      const touch = AoB.Input && AoB.Input.mode === 'touch', src = touch && T.touch ? T.touch : T.text, out = [];
      let last = 0; const re = /\{(\w+)\}/g; let m;
      while ((m = re.exec(src))) {
        if (m.index > last) out.push(src.slice(last, m.index));
        const k = m[1];
        if (vars && vars[k] != null) out.push(String(vars[k]));
        else {     // tecla sem ligação (ou ação que o controle não tem): o nome da ação, para nunca sair "{run}" cru
          const I = AoB.Input, lab = (I && I.label && I.label(k)) || (I && I.LABELS && I.LABELS[k] ? I.LABELS[k].split(' / ')[0] : k);
          out.push({ key: lab });
        }
        last = re.lastIndex;
      }
      if (last < src.length) out.push(src.slice(last));
      return out;
    },
    _pump() {
      g.clearTimeout(this._pumpT);
      if (this._el || !this._q.length) return;
      const scene = AoB.Engine.sceneId;
      // pedidas noutra cena: ficam para a próxima vez (não foram vistas); a que um urgente cortou no meio também volta a valer
      this._q = this._q.filter(q => { const keep = q.scene === null || q.scene === scene; if (!keep && q.bumped && AoB.Settings.data.seenTips[q.id]) { delete AoB.Settings.data.seenTips[q.id]; AoB.Settings.save(); } return keep; });
      if (!this._q.length) return;
      // espera painel, troca de cena e balão de fala (no celular o balão e a dica disputam o mesmo alto da tela); o urgente não espera o balão
      const talking = !this._q[0].T.now && doc.querySelector('.pz-say.is-on');
      if (UI.stack.length || AoB.Engine.busy || talking) { this._pumpT = g.setTimeout(() => this._pump(), 500); return; }
      const q = this._q.shift(); AoB.Settings.markSeen(q.id); q.at = Date.now(); this._show(q);
    },
    _show(q) {
      this.hide(true); this._cur = q;
      const parts = this.render(q.T, q.vars), p = el('p', null);
      for (const x of parts) p.append(typeof x === 'string' ? x : el('kbd', { class: 'keycap' }, x.key));
      const btns = el('div', { class: 'coach__btns' });
      if (q.T.page && AoB.Guide) btns.append(UI.btn('Guia', { variant: 'quiet', icon: 'book', cls: 'btn--sm', onClick: () => { this.hide(); AoB.Guide.open(q.T.page); } }));
      btns.append(UI.btn('Entendi', { variant: 'ghost', cls: 'btn--sm', sfx: 'back', onClick: () => this.hide() }));
      const c = el('div', { class: 'coach', role: 'status', 'data-coach': q.id }, el('span', { html: AoB.Icons.svg(q.T.icon || 'info', 22) }), p, btns);
      (doc.getElementById('hud') || doc.body).append(c); this._el = c; UI.placeToasts();
      requestAnimationFrame(() => c.classList.add('is-in'));
      AoB.Audio.play('ui_toast', { vol: 0.6 });
      // ~55 ms por letra, entre 7 e 15 s; o relógio só anda com a tela livre (sem painel aberto e com a aba visível)
      this._left = AoB.clamp(3500 + p.textContent.length * 55, 7000, 15000);
      g.clearInterval(this._iv);
      this._iv = g.setInterval(() => {
        const held = UI.stack.length > 0; c.classList.toggle('is-held', held);
        if (!held && !doc.hidden) { this._left -= 250; if (this._left <= 0) this.hide(); }
      }, 250);
    },
    /** now: some na hora (troca de cena). A próxima da fila vem depois de uma pausa curta. */
    /** Há um aviso na tela agora (quem ia mostrar uma faixa sobre o mesmo assunto espera: uma coisa para ler por vez). */
    isOpen() { return !!this._cur; },
    hide(now) {
      g.clearInterval(this._iv); const c = this._el; this._cur = null;
      if (c) { this._el = null; c.classList.remove('is-in'); g.setTimeout(() => { c.remove(); UI.placeToasts(); }, now ? 0 : 260); }
      g.clearTimeout(this._pumpT); if (this._q.length) this._pumpT = g.setTimeout(() => this._pump(), now ? 900 : 700);
    },
    /** Esvazia a fila (testes e "Rever dicas"). */
    reset() { this._q = []; this.hide(true); g.clearTimeout(this._pumpT); },
  };

  // ---------- dica de derrota: a causa mais provável, medida pela própria luta ----------
  function defeatTip(B, state, foe, rw) {
    const s = B.stats, hero = state.hero;
    if (B.flameOut) return { icon: 'flame', text: 'Quando a sombra puxar o ar, Guarde: a chama só se apaga se o Sopro Frio passar. Atordoar também corta o sopro.' };
    // prova de Gorkhal: a dica é a da regra (o que a prova pede), não a genérica
    if (foe && foe.trial && D.trialMasters[foe.trial]) return { icon: D.trialMasters[foe.trial].icon, text: D.trialMasters[foe.trial].tip };
    // entrou ferido: a vida fica de uma luta para a outra (src/game/vitals.js), então essa é a primeira coisa a dizer
    const vb = rw && rw.vitals; if (vb && vb.hpBefore < 0.6) return { icon: 'heart', text: `Você entrou na luta com ${Math.round(vb.hpBefore * 100)}% da vida. Durma (quarto da taverna ou o beco, de graça) ou beba uma poção na Bolsa antes da próxima.` };
    if (s.heavyTaken >= 1) return { icon: 'bolt', text: `Você levou ${s.heavyTaken} golpe${s.heavyTaken > 1 ? 's' : ''} pesado${s.heavyTaken > 1 ? 's' : ''} sem se defender. Quando aparecer o aviso vermelho (triângulo "!"), faça um destes: Guardar, sair das casas vermelhas ou atordoar.` };
    if (s.hits < 2 && B.round > 4) return { icon: 'sword', text: 'Quase não acertou nada. Confira as casas douradas: elas mostram até onde a sua arma alcança. Avance ou recue até o rival cair numa delas.' };
    if (!s.blocks && B.round > 6) return { icon: 'guard', text: 'Você não guardou nenhuma vez. Guardar corta o dano e impede críticos — use quando o rival estiver em alcance.' };
    if (s.items === 0 && hero.inventory && Object.keys(hero.inventory).length) return { icon: 'potion', text: 'Você terminou a luta com poções na bolsa. Beba quando a vida chegar perto de 40%, não depois.' };
    return { icon: 'hourglass', text: 'Luta apertada. Treine num duelo rápido para subir de nível, ou melhore o equipamento no ferreiro e no armeiro.' };
  }

  const RESULT_TEXT = {
    win: ['Vitória', 'A arena é sua por hoje.'],
    lose: ['Derrota', 'A areia é fria, mas você ainda respira.'],
    yield: ['Você se rendeu', 'Viver para lutar outro dia também é estratégia.'],
    draw: ['Empate', 'Ninguém caiu. A plateia vaia e cobra uma revanche.'],
  };

  // para onde o botão principal leva: quem lutou na estrada, na floresta ou num covil volta para lá (o botão dizia "praça" sempre)
  const backLabel = (r, foe) => !r.ret ? 'Voltar à praça' : foe.cave ? 'Voltar ao covil' : foe.region || foe.heaven || foe.role === 'wrath' || foe.role === 'colis' ? 'Continuar' : (foe.enc && foe.enc.place === 'road') || (foe.journey && !foe.cave) || foe.unlock ? 'Voltar à estrada' : foe.forest || (foe.enc && foe.enc.place === 'forest') ? 'Voltar à floresta' : 'Voltar à praça';
  AoB.ResultUI = {
    /** show({ state, foe, B, rewards, slot, assist, result, ret }) — ret(action, venceu) recebe 'plaza' | 'rematch' | 'next' (torneio) */
    show(r) {
      const { state, foe, B, rewards: rw, result } = r, win = result === 'win', [title, sub] = RESULT_TEXT[result] || RESULT_TEXT.lose;
      const hero = state.hero, body = el('div', { class: `res res--${win ? 'win' : 'lose'}` });
      const trialSub = foe.trial ? (win ? 'O mestre bate no peito duas vezes. É o jeito orc de dizer "bom".' : (B.foeDef && B.foeDef.trialRule && B.foeDef.trialRule.maxRounds && B.round > B.foeDef.trialRule.maxRounds ? 'A caça escapou. O mestre já está esperando a próxima tentativa.' : 'O mestre cruza os braços. Tentar de novo não custa nada.')) : null;
      body.append(el('div', { class: 'res__head' }, el('h2', { class: 'res__title' }, foe.trial && win ? 'Prova vencida' : title), el('p', { class: 'res__sub' }, trialSub || (B.flameOut ? 'A chama do rito se apagou.' : win ? (foe.defeat || sub) : sub))));
      const stat = (label, icon) => { const b = el('b', null, '0'); return { b, node: el('div', { class: 'res__stat' }, el('span', { html: AoB.Icons.svg(icon, 20) }), b, el('small', null, label)) }; };
      const grid = el('div', { class: 'res__grid' }); const counters = [];
      const add = (label, icon, val, o = {}) => { const s = stat(label, icon); grid.append(s.node); counters.push({ s, val, o }); };
      if (win) { add('Experiência', 'star', rw.xp, { fmt: n => '+' + Math.round(n) }); if (!foe.trial) add('Ouro', 'coin', rw.gold, { fmt: n => '+' + Math.round(n) }); }
      else if (!foe.noPenalty) add('Ouro perdido', 'coin', rw.penalty, { fmt: n => '−' + Math.round(n) });
      if (win && rw.renown) add('Renome', 'flag', rw.renown.total, { fmt: n => '+' + Math.round(n) });
      add('Rodadas', 'hourglass', B.round, {}); add('Dano causado', 'sword', B.stats.damageDealt, {});
      // o Presente do Poupador (src/game/vigil.js): a arma consagrada, ou o aviso de que ele espera
      if (rw.gift && rw.gift.id && D.item(rw.gift.id)) { const it = D.item(rw.gift.id);
        body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': '#f2c94c' } }, el('span', { class: 'item__ico', html: AoB.Icons.item(it, 30) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Presente do Poupador: ${it.name}`), el('div', { class: 'item__meta' }, 'Na luta, o botão Poupar oferece ao rival a chance de desistir. Cada poupado vale agilidade e força contra criaturas sombrias.'),
            rw.gift.turned ? el('div', { class: 'item__meta' }, 'O Pacto Sombrio que estava nela virou Bênção Solar.') : null))); }
      else if (rw.gift && rw.gift.pending) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('sun', 20) }), el('div', null, 'O Presente do Poupador espera por você: empunhe uma arma (punhos e ossos não recebem a luz) e receba na Ficha, aba Linhagem.')));
      if (AoB.DawnUI) AoB.DawnUI.result(body, rw, hero);          // Cova e Aurora, Cálice, imoralidade (src/ui/dawn.js)
      // poupou: o bônus que ficou é a notícia desta luta; antes dos números, para aparecer também no celular
      if (rw.spared) { const V = AoB.Game.VIGIL;
        body.append(el('div', { class: 'res__drop rar--rare', style: { '--rc': '#e8c35a' } }, el('span', { class: 'item__ico', html: AoB.Icons.svg('hand', 26) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, `Poupado (${rw.spared} no total)`), el('div', { class: 'item__meta' }, `+${rw.spared * V.AGI} de agilidade e +${Math.round(rw.spared * V.DARK_DMG * 100)}% de dano contra criaturas sombrias.`)))); }
      // a ronda da Ordem (src/game/order.js): o que ela pagou, o que falta ou que ela se perdeu — antes dos números, como o resto
      if (rw.ronda) { const rv = rw.ronda, D2 = AoB.Data;
        if (rv.tears) body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': '#f2c94c' } }, el('span', { class: 'item__ico', html: AoB.Icons.svg('flame', 28) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, 'Ronda concluída'), el('div', { class: 'item__meta' }, `+${rv.tears} Lágrimas de Vigília${rv.bonus ? ' (com o bônus)' : ''}.`),
          rv.rankUp ? el('div', { class: 'item__meta' }, `Patente nova: ${D2.orderRanks[rv.rank].name}.${rv.wings ? ' A Ordem lhe deu as Asas da Alvorada.' : ''}`) : null)));
        else body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('flame', 20) }), el('div', null, rv.walk ? 'A sombra caiu. Ainda falta levar a pessoa até o Portão.' : 'A ronda desta noite se perdeu. Há outra amanhã.'))); }
      body.append(grid);
      // estudo do rival (src/game/arena.js): a derrota na escada deixa uma marca para a revanche; a tela diz quanto ela vale
      if (rw.study) { const S = AoB.Game.ARENA.STUDY, n = rw.study;
        body.append(el('div', { class: 'res__tip res__study' }, el('span', { html: AoB.Icons.svg('eye', 20) }), el('div', null, el('b', null, `Estudo do rival ${n}/${S.max}`),
          ` · Você viu como ${foe.name} luta. Na revanche, ${foe.look && foe.look.sex === 'f' ? 'ela' : 'ele'} bate ${Math.round(S.dmg * n * 100)}% menos e tem ${Math.round(S.hp * n * 100)}% menos vida. Vencer apaga as marcas.`)));
        Tips.first('study', { n: S.max }, { any: true }); }
      // vida que sobrou (fica para a próxima luta) e fadiga ganha: a barra parte de como você entrou e drena até como saiu
      if (rw.vitals) {
        const v = rw.vitals, G = AoB.Game, mx = G.heroHpMax(hero), bar = UI.bar('hp', { cls: 'bar--sm' }), down = !win && v.fatGained > 0;
        UI.setBar(bar, Math.round(mx * v.hpBefore), mx);
        body.append(el('div', { class: 'res__vit' }, el('span', { class: 'res__vit-l' }, el('span', { html: AoB.Icons.svg('heart', 16) }), down ? 'Carregado para fora' : 'Vida para a próxima luta'), bar,
          v.fatGained ? UI.chip('sleep', `+${v.fatGained} de fadiga · ${v.fatigue}/${G.VITALS.FAT_MAX}`, 'chip--bad', G.fatigueText(v.fatigue)) : v.fatigue ? UI.chip('sleep', `Fadiga ${v.fatigue}/${G.VITALS.FAT_MAX}`, 'chip--bad', G.fatigueText(v.fatigue)) : null));
        g.setTimeout(() => { UI.setBar(bar, Math.max(1, Math.round(mx * v.hpf)), mx); if (v.fatGained) AoB.Audio.play('heartbeat', { vol: 0.45 }); }, 260);
        if (v.fatGained) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('sleep', 20) }), el('div', null, `${G.fatigueText(v.fatigue)}. Dormir tira: o quarto zera, uma noite tranquila no beco também.`)));
      }
      // renome: o que esta cidade aplaudiu (os feitos que ela admira); sem feito, a dica de qual seria
      let tierUp = null;
      if (win && rw.renown) {
        const rn = rw.renown, CF = D.cityFeats[rn.city], before = AoB.Game.renownTier((hero.renown || 0) - rn.total), now = AoB.Game.renownTier(hero.renown || 0);
        if (now.i > before.i) tierUp = now.tier;
        body.append(el('div', { class: 'res__fame' }, el('span', { class: 'res__fame-h' }, `${D.cities[rn.city].name} admira ${rn.taste}:`),
          ...(rn.feats.length ? rn.feats.map(f => UI.chip(f.icon, `${f.name} +${f.n}`, 'chip--gold', AoB.Panels.featHint ? AoB.Panels.featHint(f.id) : '')) : CF.feats.map(f => UI.chip(D.feats[f].icon, D.feats[f].name, 'is-dim', AoB.Panels.featHint ? AoB.Panels.featHint(f) : '')))));
      }
      // Marca de Guerra conquistada (prova de Gorkhal): cartão na cor da marca, com os pontos
      if (rw.trial && D.marks[rw.trial.mark]) { const K = D.marks[rw.trial.mark];
        body.append(el('div', { class: 'res__drop rar--epic', style: { '--rc': K.color } }, el('span', { class: 'item__ico', html: AoB.Icons.svg(K.icon, 28), style: { color: K.color } }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${K.name}: ${K.verb}`), el('div', { class: 'item__meta' }, K.desc), el('div', { class: 'item__meta' }, `+${rw.trial.pts} pontos de atributo (Ficha). Troque as marcas em uso no Mestre de Gorkhal ou na Ficha, aba Fama.`)))); }
      // arena (src/game/arena.js): o público cansado, a experiência que bateu no teto e a que voltou com a liga nova
      if (win && rw.crowd != null && rw.crowd < 1) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('trophy', 20) }), el('div', null, `O público já viu ${rw.crowd > 0.5 ? 'uma luta' : 'duas lutas'} da liga hoje: esta pagou ${Math.round(rw.crowd * 100)}% do ouro e da experiência.`)));
      // coroa da cidade (o chefe caiu): o cartão lendário da coroa e a próxima liga, com o que falta para entrar nela
      if (rw.crown && D.cityLeagues[rw.crown]) { const CL = D.cityLeagues[rw.crown], nx = AoB.Game.nextLeague(state);
        body.append(el('div', { class: 'res__drop rar--legend res__crown' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('crown', 30) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, `${CL.crown}!`), el('div', { class: 'item__meta' }, `A ${CL.name} é sua. ${D.cities[CL.city].name} vai lembrar desse dia.`),
          nx ? el('div', { class: 'item__meta' }, el('b', null, 'Próxima: '), nx.CL ? `${nx.CL.name}, em ${D.cities[nx.city].name} (níveis ${nx.CL.min}–${nx.CL.cap}). ` : `${D.divisions[nx.div].name}, no ${D.cities[nx.city].name}. `,
            nx.gate.ok ? 'Já pode entrar.' : nx.gate.kind === 'level' ? `Faltam ${nx.CL.min - state.hero.level} níveis, e a arena para no ${AoB.Game.arenaCap(state)}: suba pela estrada, floresta, covis, cartaz e torneio.` : nx.gate.why) : null)));
        if (nx && nx.CL && !nx.gate.ok && nx.gate.kind === 'level') Tips.first('crown_next', { city: D.cities[nx.city].name, n: nx.CL.min }, { any: true }); }
      if (rw.banked) { const lg = D.divisions[AoB.Game.unlockedDiv(state)];
        body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('lock', 20) }), el('div', null, `${AoB.fmt(rw.banked.xp)} de experiência ficou guardada: na divisão ${lg.name} a arena não leva além do nível ${rw.banked.cap}. Ela entra quando você abrir a próxima divisão (guardado: ${AoB.fmt(rw.banked.bank)}).`)));
        Tips.first('arena_cap', { n: rw.banked.cap }, { any: true }); }
      if (rw.bankOut) body.append(el('div', { class: 'res__drop rar--rare' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('hourglass', 26) }), el('div', { class: 'grow' },
        el('div', { class: 'item__name' }, `Experiência guardada: +${AoB.fmt(rw.bankOut.xp)}`), el('div', { class: 'item__meta' }, `A divisão nova abriu o teto. ${state.hero.xpBank ? `Ainda guardado: ${AoB.fmt(state.hero.xpBank)}.` : 'Nada mais guardado.'}`))));
      for (const lv of rw.levels) body.append(el('div', { class: 'res__lvl' }, el('span', { html: AoB.Icons.svg('sparkle', 24) }), el('div', null, el('b', null, `Nível ${lv}!`), el('div', { class: 'item__meta' }, '+3 pontos de atributo e +1 ponto de estilo para gastar na Ficha.'))));
      if (rw.drop) {
        const it = D.item(rw.drop) || { name: rw.drop, rarity: 'common', icon: 'bag' };
        if (it.slot && it.slot !== 'consumable' && it.slot !== 'material') Tips.first('loot', null, { any: true });     // aparece depois do resultado, na praça
        body.append(el('div', { class: `res__drop rar--${it.rarity || 'common'}` }, el('span', { class: 'item__ico', html: AoB.Icons.item(it, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('div', { class: 'item__meta' }, `${(D.rarityNames && D.rarityNames[it.rarity]) || it.rarity || ''} · novo no seu baú`))));
      }
      // cartaz de procurado: a recompensa do cartaz, por cima do que a luta pagou (src/game/side.js)
      if (rw.wanted) body.append(el('div', { class: 'res__drop rar--rare' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('scroll', 26) }), el('div', { class: 'grow' },
        el('div', { class: 'item__name' }, `Recompensa do cartaz: +${AoB.fmt(rw.wanted.gold)} de ouro`), el('div', { class: 'item__meta' }, `+${rw.wanted.xp} de experiência. O cartaz da cidade fica carimbado até a semana que vem.`))));
      // jornada da cidade (src/game/journey.js): o capítulo que fechou, o que pagou e o próximo; no fim, a relíquia
      if (rw.journey && D.journeys[rw.journey.city]) { const jv = rw.journey, JD = D.journeys[jv.city], rel = jv.items && jv.items[0] ? D.item(jv.items[0]) : null;
        body.append(el('div', { class: `res__drop ${jv.done ? 'rar--legend' : 'rar--rare'}` }, el('span', { class: 'item__ico', html: AoB.Icons.svg(JD.icon, 26) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, jv.done ? `${JD.name}: jornada completa` : `${JD.name}: capítulo ${jv.ch + 1} de ${AoB.Game.JOURNEY.CH}`),
          el('div', { class: 'item__meta' }, `+${AoB.fmt(jv.gold)} de ouro e +${AoB.fmt(jv.xp)} de experiência.${jv.done && jv.story ? ' ' + jv.story : ''}`),   // o texto da derrota já está no topo; só o fim da jornada é novo
          jv.next ? el('div', { class: 'item__meta' }, el('b', null, 'Próximo: '), jv.next) : null)));
        if (rel) body.append(el('div', { class: 'res__drop rar--legend' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('charm', 28) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, `Relíquia: ${rel.name}`), el('div', { class: 'item__meta' }, `${rel.blurb} Única: não se compra nem se vende. Está na Bolsa.`)))); }
      // covis trancados (src/game/unlocks.js): a etapa que a luta fechou (a senha arrancada, o selo no bolso) ou só o que a luta muda
      if (rw.unlock && D.unlocks && D.unlocks[rw.unlock.unlock]) { const uv = rw.unlock, Q = D.unlocks[uv.unlock], paid = uv.gold || uv.xp;
        body.append(el('div', { class: `res__drop ${paid ? 'rar--rare' : 'rar--uncommon'}` }, el('span', { class: 'item__ico', html: AoB.Icons.svg(Q.icon, 26) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, `${Q.name}: ${uv.name}`),
          el('div', { class: 'item__meta' }, paid ? [uv.gold ? `+${AoB.fmt(uv.gold)} de ouro` : '', uv.xp ? `+${AoB.fmt(uv.xp)} de experiência` : ''].filter(Boolean).join(' e ') + '.' : uv.fled ? 'O barulho acordou o círculo: o dorminhoco fugiu com o osso.' : 'O caminho até Kharzum está livre.'),
          uv.next ? el('div', { class: 'item__meta' }, el('b', null, 'Próximo: '), uv.next) : null))); }
      // com o pedaço do selo no bolso, a derrota fora da arena devolve o selo aos desertores
      if (rw.unlockLost) body.append(el('div', { class: 'res__drop rar--common' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('anvil', 26) }), el('div', { class: 'grow' },
        el('div', { class: 'item__name' }, 'O Selo de Kharzum: o selo foi perdido'), el('div', { class: 'item__meta' }, rw.unlockLost.story), el('div', { class: 'item__meta' }, el('b', null, 'Próximo: '), rw.unlockLost.next))));
      // torneio da semana: o passo em que você está, o prêmio no fim ou a saída
      if (rw.tour) { const t = rw.tour, steps = el('span', { class: 'res__tour' });
        for (let k = 0; k < t.of; k++) steps.append(el('i', { class: k < t.round ? 'on' : t.out && k === t.round ? 'out' : '' }));
        body.append(el('div', { class: `res__drop ${t.won ? 'rar--legend' : 'rar--common'}` }, el('span', { class: 'item__ico', html: AoB.Icons.svg(t.won ? 'crown' : t.out ? 'flag' : 'trophy', 26) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, t.won ? `Campeão do torneio: +${AoB.fmt(t.gold)} de ouro` : t.out ? 'Fora do torneio' : `Torneio: ${t.round} de ${t.of} vencidas`, ' ', steps),
          el('div', { class: 'item__meta' }, t.won ? `+${t.xp} de experiência. O próximo torneio abre na semana que vem.` : t.out ? 'Sem multa: a inscrição fica com a arena. O próximo abre na semana que vem.' : `Próximo: ${t.next.name}, nível ${t.next.level}. A vida não volta entre as lutas.`)))); }
      // espólio: a poção que o rival não chegou a beber (Game.applyFightResult)
      if (rw.loot && D.consumables[rw.loot]) { const it = D.consumables[rw.loot];
        body.append(el('div', { class: 'res__drop rar--common' }, el('span', { class: 'item__ico', html: AoB.Icons.item(it, 30) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Espólio: ${it.name}`), el('div', { class: 'item__meta' }, 'O rival não chegou a beber. Foi para a sua bolsa.')))); }
      // linhagem despertada (rito vencido): o cartão maior da tela, na cor da linhagem
      if (rw.lineage && D.lineages[rw.lineage]) { const L = D.lineages[rw.lineage];
        body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': L.color } }, el('span', { class: 'item__ico', html: AoB.Icons.svg(L.icon, 30), style: { color: L.color } }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `Linhagem despertada: ${L.name}`), el('div', { class: 'item__meta' }, `${L.gift.name}: ${L.gift.text}`), el('div', { class: 'item__meta' }, '2 pontos de linhagem: gaste na Ficha, aba Linhagem.')))); }
      // vertente despertada (rito de uma subregião): o mesmo cartão grande, na cor da vertente
      // (a que árvore própria tem — Morto-Vivo — conta os Pontos de Cova dela; a que veio da derrota para o Rei é maldição, e pela metade)
      if (rw.sub && D.subs && D.subs[rw.sub]) { const S = D.subs[rw.sub], cursed = rw.king && rw.king.sub;
        const pts = S.points ? `${AoB.Game.subPoints(hero)} ${S.points.name} para a árvore própria dela (Ficha, aba Linhagem).` : '+2 pontos de linhagem para os nós da vertente (Ficha, aba Linhagem).';
        body.append(el('div', { class: 'res__drop rar--legend res__lin', style: { '--rc': S.color } }, el('span', { class: 'item__ico', html: AoB.Icons.svg(S.icon, 30), style: { color: S.color } }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, cursed ? `O Rei te pôs na cova: ${S.name}` : `Vertente despertada: ${S.name}`), el('div', { class: 'item__meta' }, S.gift.text), el('div', { class: 'item__meta' }, pts),
            cursed ? el('div', { class: 'item__meta', style: { color: 'var(--pn-acc2, #e6a65a)' } }, 'Meia árvore: Estouro, Sem Dor, Devorar e as coroas só abrem quando você vencer o Rei (a cripta abre para você toda noite).') : null))); }
      // o Rei da Cova (src/game/king.js): a bênção, o pente do vivo, a Mordida Real, a revanche
      if (rw.king) { const kv = rw.king, K = AoB.Game.KING;
        if (kv.won && kv.first) body.append(el('div', { class: 'res__drop rar--legend' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('crown', 30) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, 'A bênção do Rei da Cova'), el('div', { class: 'item__meta' }, `A árvore do Morto-Vivo abre inteira e +${kv.bonus} Pontos de Cova${hero.sub === 'zumbi' ? '.' : '. A cova é sua quando quiser: peça a ele na cripta, qualquer noite, sem lutar de novo.'}`))));
        if (kv.item && D.items[kv.item]) { const it = D.items[kv.item], ru = it.rule && AoB.Game.ITEM_RULES[it.rule];
          body.append(el('div', { class: `res__drop rar--${it.rarity}` }, el('span', { class: 'item__ico', html: AoB.Icons.svg(it.icon, 26) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('div', { class: 'item__meta' }, ru ? ru.desc() : it.blurb)))); }
        // a arma de osso (Encantamento Fixo): a peça nova, ou o ouro quando ela já é sua (ou não coube em lugar nenhum)
        if (kv.bone && !kv.bone.dawn) { const bi = D.item(kv.bone.id), fx = AoB.Game.fixText && AoB.Game.fixText(hero, kv.bone.id);
          if (bi && kv.bone.at) body.append(el('div', { class: 'res__drop rar--legend' }, el('span', { class: 'item__ico', html: AoB.Icons.item(bi, 28) }), el('div', { class: 'grow' },
            el('div', { class: 'item__name' }, bi.name), el('div', { class: 'item__meta' }, `Cópia de osso de ${D.item(bi.boneOf).name}${kv.bone.at === 'vault' ? ' — a bolsa estava cheia: foi para o cofre do banco' : ''}.`),
            fx ? el('div', { class: 'item__meta', style: { color: '#c9e3a8' } }, `Encantamento Fixo (${fx.name}): ${fx.text}`) : null)));
          else if (bi) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('coin', 20) }), el('div', null,
            kv.bone.dup ? `${bi.name} igual a esta você já tem: o Rei pagou ${kv.bone.gold} de ouro por ela.` : `Sem espaço na bolsa nem no cofre: ${bi.name} virou ${kv.bone.gold} de ouro.`))); }
        if (kv.won && !kv.first) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('crown', 20) }), el('div', null, 'Revanche vencida. A tampa da cripta abre de novo na semana que vem — venha com outra arma e leve outra cópia.')));
        if (kv.bite) body.append(el('div', { class: 'res__drop rar--common' }, el('span', { class: 'item__ico', html: AoB.Icons.svg('fang', 26) }), el('div', { class: 'grow' },
          el('div', { class: 'item__name' }, 'Mordida Real'), el('div', { class: 'item__meta' }, `Toda cura que você recebe cai pela metade por ${kv.bite} dias. O Rei volta a sair quando você derrubar mais ${K.CALL_KILLS} dos dele.`))));
        if (!kv.won && kv.door === 'rite') body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('skull', 20) }), el('div', null, 'A meia árvore continua. A tampa abre de novo amanhã à noite.'))); }
      // subregiões: a aposta dos capitães, o palco dos Touros e o caçador de recompensa (src/game/regionverbs.js)
      { const rg = rw.region || {}, rl = rw.regionLost || {}, tip = (icon, text) => body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg(icon, 20) }), el('div', null, text)));
        if (rg.wager) tip('coin', `A aposta de ${rg.wager.stake} pagou ${rg.wager.odds}× por cima: +${rg.wager.pay} de ouro vieram da mesa.`);
        if (rl.wager && rl.wager.stake) tip('coin', `A aposta de ${rl.wager.stake} ficou na mesa dos capitães.`);
        if (rg.stage) tip('mask', `Duelo ${rg.stage} de ${AoB.Game.STAGE.PER_DAY} no palco hoje.`);
        if (rg.bounty != null && rw.region && foe.bounty) tip('scroll', rg.bounty ? `O cartaz perdeu uma estrela: ${'★'.repeat(rg.bounty)} ainda no mural.` : 'Seu nome saiu do mural dos procurados.');
        if (rl.fine != null) tip('scroll', `O caçador levou você ao mural: multa de ${rl.fine} de ouro, e o nome saiu de lá.`);
        if (rw.vowXp) tip('book', `O voto rendeu +${rw.vowXp} de experiência.`); }
      // materiais de criatura (Essência Vampírica...): um cartão por material, na cor dele
      for (const m in rw.mats || {}) { const M = D.mats[m]; if (!M || !rw.mats[m]) continue;
        body.append(el('div', { class: 'res__drop rar--rare', style: { '--rc': M.color } }, el('span', { class: 'item__ico', html: AoB.Icons.svg(M.icon, 26), style: { color: M.color } }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${rw.mats[m]} × ${M.name}`), el('div', { class: 'item__meta' }, M.desc)))); }
      // runa élfica que cresceu com esta vitória (Ateliê de Sylvaneth): cartão na cor da cultura, com o grau novo
      for (const gr of rw.runesGrown || []) { const R = D.runes[gr.id], C = R && D.runeCultures[R.culture], it = D.item(gr.itemId); if (!R) continue;
        body.append(el('div', { class: 'res__drop rar--epic', style: { '--rc': C.color } }, el('span', { class: 'item__ico', html: AoB.Icons.svg(R.icon, 26), style: { color: C.color } }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${R.name} cresceu: grau ${D.runeGrades[gr.g]}`), el('div', { class: 'item__meta' }, `${it ? it.name + ' · ' : ''}${R.desc(gr.g)}`)))); }
      for (const tpl of rw.contractsDone) { const t = D.contractTemplates.find(x => x.id === tpl); body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('scroll', 20) }), el('div', null, el('b', null, 'Contrato cumprido: '), t ? t.name : '', el('div', { class: 'item__meta' }, 'Resgate a recompensa no Quadro da Cidade.')))); }
      if (!win && r.foe && (r.foe.grant || r.foe.vigil)) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('drop', 20) }), el('div', null,
        r.foe.vigil && r.foe.vigil.rite.redo ? 'O rito falhou. Refaça quando quiser, no Mercado Arcano.' : 'O rito falhou, mas as Essências continuam com você. Tente de novo quando quiser.')));
      // Pistola de Pederneira (src/game/regiontools.js): o tiro saiu (ou a pólvora molhou) — só recarrega dormindo num quarto
      if (rw.gunFired) body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg('pistol', 20) }), el('div', null, 'A pistola está vazia. Pólvora e bala nova só num quarto: durma na taverna (a rua não serve).')));
      if (!win) { const tip = defeatTip(B, state, foe, rw); body.append(el('div', { class: 'res__tip' }, el('span', { html: AoB.Icons.svg(tip.icon, 20) }), el('div', null, tip.text))); }
      if (r.assist) body.append(el('p', { class: 'faint', style: { fontSize: '.85rem', textAlign: 'center' } }, 'Modo assistido: o resultado vale para o recorde assistido, separado do normal.'));

      const done = (what) => { h.close(); if (r.ret) r.ret(what, win); else AoB.Engine.go('plaza', { state, slot: r.slot, from: 'combat' }, { cx: 0.5, cy: 0.6 }); };
      // torneio no meio: a próxima luta é o botão principal; voltar à praça tira você do torneio
      const foot = rw.tour && rw.tour.next ? [UI.btn('Próxima luta', { variant: 'primary', icon: 'sword', onClick: () => done('next') }), UI.btn('Sair do torneio', { variant: 'ghost', onClick: () => done('plaza') })]
        : [UI.btn(backLabel(r, foe), { variant: 'primary', onClick: () => done('plaza') })];
      // rival da escada: tentar de novo também gasta uma das lutas da liga do dia (acabou, o botão diz por quê)
      const lc = !foe.quick && AoB.Game.leagueCheck ? AoB.Game.leagueCheck(state) : { ok: true };
      if ((!foe.quick || foe.trial) && !win) foot.unshift(UI.btn('Tentar de novo', { variant: 'ghost', disabled: !lc.ok, why: lc.why, onClick: () => done('rematch') }));
      const h = UI.open({ id: 'result', title: win ? 'Fim da luta' : 'Fim da luta', icon: win ? 'trophy' : 'skull', width: '34rem', body, footer: foot, closable: false, cls: 'panel--result', silent: true });
      AoB.Audio.play(win ? (foe.champion ? 'fanfare_boss' : 'fanfare_win') : 'defeat', { vol: 0.9 });
      // contagem em sequência: um número por vez, para o olho acompanhar
      let t = 350; counters.forEach(c => { g.setTimeout(() => UI.countUp(c.s.b, 0, c.val, 700, { fmt: c.o.fmt || (n => String(Math.round(n))) }), t); t += 420; });
      // manchetes uma de cada vez: a coroa primeiro (a maior), depois o nível, depois o renome
      const crownMs = rw.crown && D.cityLeagues[rw.crown] ? 2300 : 0;
      if (crownMs) g.setTimeout(() => { AoB.Audio.play('reveal_legend', { vol: 0.9 }); UI.banner(D.cityLeagues[rw.crown].crown, `${D.cities[rw.crown].name} é sua`, { kind: 'gold', ms: 2100 }); }, t + 100);
      if (rw.levels.length) g.setTimeout(() => { AoB.Audio.play('levelup', { vol: 1 }); UI.banner(`Nível ${rw.levels[rw.levels.length - 1]}`, 'Você ficou mais forte', { kind: 'gold', ms: 1800 }); }, t + 100 + crownMs);
      if (tierUp) g.setTimeout(() => { AoB.Audio.play('fanfare_boss', { vol: 0.7 }); UI.banner(`Agora você é ${tierUp.name}`, 'O nome corre pelas cidades', { kind: 'gold', ms: 2000 }); }, t + crownMs + (rw.levels.length ? 2000 : 100));
      if (crownMs) { /* a coroa já tocou o som lendário */ }
      else if (rw.trial || (rw.journey && rw.journey.done)) g.setTimeout(() => AoB.Audio.play('reveal_legend'), t + 300);
      else if (rw.lineage || rw.sub) g.setTimeout(() => AoB.Audio.play('reveal_legend'), t + 300);
      else if (rw.drop) g.setTimeout(() => AoB.Audio.play(({ uncommon: 'reveal_uncommon', rare: 'reveal_rare', epic: 'reveal_rare', legend: 'reveal_legend' })[(D.item(rw.drop) || {}).rarity] || 'pickup'), t + 300);
      else if (rw.runesGrown && rw.runesGrown.length) g.setTimeout(() => AoB.Audio.play('reveal_rare'), t + 300);
      else if (rw.mats && Object.keys(rw.mats).length) g.setTimeout(() => AoB.Audio.play('reveal_uncommon'), t + 300);
      else if (rw.loot) g.setTimeout(() => AoB.Audio.play('potion', { vol: 0.7, rate: 1.1 }), t + 300);   // o vidro da poção tilintando na bolsa
      AoB.Engine.crumb('resultado ' + result);
      return h;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
