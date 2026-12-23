/* Ficha do herói, Mestre de Estilos e arena (escada de ligas + duelos rápidos).
 * Regra de ouro dos três: mostrar o efeito de uma escolha ANTES de pagar por ela (ponto, ouro ou uma luta). */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, P = AoB.Panels, Run = AoB.Run, I = () => AoB.Icons;

  const derived = hero => Game.fighterFromHero(hero).d;

  // ---------- teto da arena (src/game/arena.js): aparece quando pesa — no último nível da liga ou com experiência guardada ----------
  const capChips = state => {
    const hero = state.hero, cap = Game.arenaCap(state), bank = hero.xpBank || 0, lg = D.leagues[Game.unlockedLeague(state)];
    if (cap >= Game.MAX_LEVEL || (hero.level < cap && !bank)) return null;
    const tip = `Na Liga ${lg.name}, a arena (escada e duelos rápidos) não leva além do nível ${cap}. O que passar fica guardado e entra quando você abrir a próxima liga. Treino, bicos, cartaz, torneio e a estrada não têm teto.`;
    return [hero.level >= cap ? UI.chip('lock', `Teto da arena: nível ${cap}`, '', tip) : null, bank ? UI.chip('hourglass', `${AoB.fmt(bank)} XP guardada`, 'chip--gold', tip) : null];
  };
  P.capChips = capChips;
  // na Ficha o teto vai no rótulo da barra de experiência: o cabeçalho do celular é uma linha só e não cabe mais nada nela
  const xpLabel = state => {
    const hero = state.hero, cap = Game.arenaCap(state), bank = hero.xpBank || 0, out = [`${hero.xp} / ${Game.xpToNext(hero.level)} XP`];
    if (cap < Game.MAX_LEVEL && hero.level >= cap) out.push(`teto da arena: nível ${cap}`);
    if (bank) out.push(`${AoB.fmt(bank)} guardada`);
    return out.join(' · ');
  };
  // força do rival em caveiras (1 a 3) e o peso da diferença de nível na escada; a dica diz o número
  const skullChip = (hero, def) => {
    const s = Game.foeStrength(hero, def), edge = Game.levelEdge(def, hero.level, def.level), c = el('span', { class: `chip skulls skulls--${s.skulls}`, role: 'img', 'aria-label': `${s.name}: ${s.skulls} de 3 caveiras` });
    c.dataset.tip = s.tip + (edge ? ` Na escada, a diferença de nível pesa: ${edge > 0 ? 'ele' : 'você'} com +${Math.round(Math.abs(edge) * 100)}% de dano e ${edge > 0 ? 'você' : 'ele'} com −${Math.round(Math.abs(edge) * 100)}%.` : '');
    for (let i = 0; i < 3; i++) c.append(el('i', { class: i < s.skulls ? 'on' : '', html: I().svg('skull', 14) }));
    c.append(el('span', { class: 'chip__t' }, s.name)); return c;
  };
  const edgeText = (hero, def) => { const e = Game.levelEdge(def, hero.level, def.level); return e ? ` · ${e > 0 ? 'ele' : 'você'} +${Math.round(Math.abs(e) * 100)}% de dano` : ''; };

  // ---------- ficha ----------
  P.sheet = function (tab) {
    const state = Run.state, hero = state.hero, h = UI.open({ id: 'sheet', title: hero.name, icon: 'crown', width: '46rem', body: el('div'), cls: 'panel--tall' });
    const head = () => {
      const xpb = UI.bar('xp'); UI.setBar(xpb, hero.xp, Game.xpToNext(hero.level), xpLabel(state));
      const st = D.styles[hero.styleId];
      const C = D.cultureOf(hero.origin, hero.culture), rn = Game.renownTier(hero.renown || 0);
      return el('div', { class: 'stack sheet-head' }, el('div', { class: 'row wrap' }, UI.chip('star', 'Nível ' + hero.level), C ? UI.chip(C.icon, `${C.name}`, '', `${C.passive.name}: ${C.passive.desc}`) : UI.chip(D.origins[hero.origin].icon, D.origins[hero.origin].name), st ? UI.chip(st.icon, st.name) : null, P.coin(hero.gold),
        UI.chip(rn.tier.icon, `${rn.tier.name} · ${hero.renown || 0}`, rn.i >= 3 ? 'chip--gold' : '', 'Renome (aba Fama)'),
        hero.unspent > 0 ? UI.chip('plus', hero.unspent + ' ponto(s) de atributo', 'chip--gold') : null, hero.stylePoints > 0 ? UI.chip('book', hero.stylePoints + ' de estilo') : null, hero.lineage && hero.linPoints > 0 ? UI.chip(D.lineages[hero.lineage].icon, hero.linPoints + ' de linhagem', 'chip--gold') : null, hero.rested > 0 ? UI.chip('bed', 'Descansado ×' + hero.rested) : null), xpb);
    };
    const draw = () => {
      const tabs = UI.tabs([
        { id: 'attrs', label: 'Atributos', icon: 'heart', render: () => attrsTab(draw) },
        { id: 'gear', label: 'Inventário', icon: 'bag', render: () => gearTab() },
        { id: 'skills', label: 'Habilidades', icon: 'bolt', render: () => skillsTab(draw) },
        { id: 'lin', label: 'Linhagem', icon: hero.lineage ? D.lineages[hero.lineage].icon : 'bat', render: () => P.lineageBox(draw, 'sheet') },
        { id: 'fame', label: 'Fama', icon: 'flag', render: () => P.fameBox(draw) }], { initial: h._cur || tab || 'attrs', onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; h.body.append(head(), el('div', { style: { height: '.6rem' } }), tabs);
    };
    function attrsTab(redraw) {
      const d = derived(hero), box = el('div', { class: 'grid cols-2 sheet-grid' }), col = el('div', { class: 'stack' }), stats = el('div', { class: 'stack' });
      for (const k of D.attrs) {
        const row = el('div', { class: 'stat-row', 'data-tip': D.attrHints[k] }, el('span', null, D.attrNames[k]), el('span', { class: 'row' }, el('b', null, String(hero.attrs[k])),
          hero.unspent > 0 ? UI.btn('', { variant: 'ghost', cls: 'btn--sm btn--icon', icon: 'plus', sfx: 'none', tip: `Gastar 1 ponto em ${D.attrNames[k]}`, onClick: () => { if (Game.spendAttr(hero, k)) { AoB.Audio.play('ui_tick', { rate: 1.3 }); AoB.Audio.play('buff', { vol: 0.35 }); Run.save(); redraw(); } } }) : null));
        col.append(row);
      }
      if (hero.unspent === 0) col.append(el('p', { class: 'prose muted', style: { fontSize: '.85rem' } }, 'Cada nível dá 3 pontos de atributo e 1 de estilo.'));
      const line = (name, val, tip) => el('div', { class: 'stat-row', 'data-tip': tip }, el('span', null, name), el('b', null, val));
      const hv = Game.heroHp(hero), fz = Game.fatigue(hero);      // a vida de agora fica entre lutas; a fadiga tira força e esquiva (src/game/vitals.js)
      stats.append(line('Vida', `${hv.hp} / ${d.hpMax}`, 'Vida agora / vida máxima. A luta começa com a vida de agora: durma ou beba uma poção para encher.'), line('Fadiga', fz ? `${fz}/${Game.VITALS.FAT_MAX} · −${Math.round(Game.VITALS.FAT_STEP * fz * 100)}%` : 'nenhuma', fz ? Game.fatigueText(fz) + '. Dormir tira.' : 'Cada derrota soma 1 nível (até 3), e cada nível tira 8% da força e da esquiva.'), line('Mana', d.mpMax, 'Mana máxima.'), line('Ataque', Math.round(d.atk), 'Dano base do golpe com a arma (antes de rolagem e armadura do rival).'), line('Defesa', Math.round(d.def), 'Reduz o dano recebido.'),
        line('Esquiva', Math.round(d.dodge) + '%', 'Chance de evitar um golpe.'), line('Precisão', Math.round(d.acc) + '%', 'Chance base de acertar.'), line('Crítico', Math.round(d.crit) + '%', 'Chance de golpe crítico.'), line('Alcance', d.range[0] === d.range[1] ? d.range[0] : d.range[0] + '–' + d.range[1], 'Casas da pista em que sua arma acerta.'));
      box.append(col, stats); return box;
    }
    function gearTab() {
      // boneco + bolsa em quadrados (src/ui/inventory.js); ele mesmo se atualiza a cada troca, sem recriar a ficha
      const box = el('div');
      P.inventory(box, { onChange: () => Run.save() });
      return box;
    }
    function skillsTab(redraw) {
      const known = Game.knownSkills(hero), load = Game.loadoutOf(hero), box = el('div', { class: 'stack' });
      box.append(el('p', { class: 'prose muted' }, `Escolha até 6 habilidades para levar à luta (${load.length}/6). Elas ocupam as teclas 1 a 6 na ordem em que você as ativa.`));
      for (const id of known) {
        const sk = D.skills[id], on = load.includes(id), full = !on && load.length >= 6;
        const row = el('button', { class: `card card--btn row${on ? ' is-selected' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-disabled': full ? 'true' : 'false', 'data-why': full ? 'Você já levou 6. Desative uma antes.' : '', 'data-sfx': 'tab',
          onclick: () => { Game.setLoadout(hero, on ? load.filter(x => x !== id) : load.concat(id)); Run.save(); redraw(); } },
          el('span', { class: 'item__ico', html: I().svg(sk.icon, 22) }),
          el('div', { class: 'grow' }, el('div', { class: 'item__name' }, sk.name, sk.heavy ? ' ' : '', sk.special ? UI.chip('star', 'Assinatura') : null), el('div', { class: 'item__meta' }, sk.desc),
            el('div', { class: 'item__meta' }, [sk.cost && sk.cost.mp ? sk.cost.mp + ' PM' : '', sk.cost && sk.cost.res ? sk.cost.res + ' de ' + ((D.styles[hero.styleId] || { res: { name: 'recurso' } }).res.name) : '', sk.cd ? 'recarga ' + sk.cd : '', sk.range ? 'alcance ' + (Array.isArray(sk.range) ? sk.range.join('–') : sk.range) : ''].filter(Boolean).join(' · '))),
          UI.chip(on ? 'check' : 'plus', on ? 'Na luta · tecla ' + (load.indexOf(id) + 1) : 'Fora da luta'));
        box.append(row);
      }
      return box;
    }
    draw(); return h;
  };

  // ---------- Mestre de Estilos ----------
  P.school = function (tab) {
    const state = Run.state, hero = state.hero, h = UI.open({ id: 'school', title: 'Mestre de Estilos', icon: 'book', width: '48rem', body: el('div'), cls: 'panel--tall' });
    const npc = (D.npcs[state.world.city] || {}).trainer;
    // Gorkhal: as Provas do Fosso ficam numa aba ao lado dos estilos (o mestre orc ensina pela luta, não pela venda)
    // o treino pago (src/ui/side.js) fica numa aba em toda cidade; em Gorkhal, as Provas do Fosso também
    const draw = () => {
      const defs = [{ id: 'styles', label: 'Estilos', icon: 'book', render: stylesBox }, { id: 'train', label: 'Treino', icon: 'star', render: () => P.trainBox(draw) }];
      if (state.world.city === 'gorkhal') defs.push({ id: 'trials', label: 'Provas do Fosso', icon: 'skull', render: () => P.trialsBox(draw) });
      const tabs = UI.tabs(defs, { initial: h._cur || tab || (state.world.city === 'gorkhal' ? 'trials' : 'styles'), onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; h.body.append(tabs);
    };
    const stylesBox = () => {
      const box = el('div', { class: 'stack' });
      if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), npc.lines[0]));
      box.append(el('div', { class: 'row wrap' }, UI.chip('book', `${hero.stylePoints} ponto(s) de estilo`), P.coin(hero.gold)));
      const cards = el('div', { class: 'grid cols-2' });
      for (const id of Object.keys(D.styles)) {
        const s = D.styles[id], cur = hero.styleId === id, cost = Game.styleSwitchCost(hero);
        cards.append(el('div', { class: `card${cur ? ' is-selected' : ''}` }, el('div', { class: 'item' }, el('span', { class: 'item__ico', html: I().svg(s.icon, 24) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, s.name), el('div', { class: 'item__meta' }, s.needs))),
          el('p', { class: 'prose', style: { margin: '.4rem 0' } }, s.summary), el('div', { class: 'item__meta' }, `${s.res.name}: ${s.res.desc}`),
          el('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '.5rem' } }, cur ? UI.chip('check', 'Seu estilo') : UI.btn(`Trocar (${cost} de ouro)`, { variant: 'ghost', cls: 'btn--sm', icon: 'swap', disabled: hero.gold < cost, why: `Faltam ${cost - hero.gold} de ouro.`, onClick: async () => {
            if (await UI.confirm({ title: `Trocar para ${s.name}?`, text: `Custa ${cost} de ouro. Seus pontos de estilo continuam, mas as técnicas aprendidas ficam guardadas até você voltar a este estilo.`, yes: 'Trocar' })) { if (Game.setStyle(hero, id)) { AoB.Audio.play('unlock'); Run.save(); AoB.bus.emit('gold-changed'); draw(); } } } }))));
      }
      box.append(cards);
      const st = D.styles[hero.styleId];
      if (st) {
        box.append(el('div', { class: 'h-eyebrow' }, `Técnicas de ${st.name}`));
        const tree = el('div', { class: 'stack' });
        for (const n of st.tree) {
          const state2 = Game.nodeState(hero, n.id), sk = n.skill && D.skills[n.skill];
          const label = { learned: 'Aprendida', available: 'Aprender', poor: 'Faltam pontos', locked: 'Bloqueada' }[state2];
          const btn = state2 === 'learned' ? UI.chip('check', 'Aprendida') : UI.btn(label + (state2 === 'available' ? ` (${n.cost})` : ''), { variant: state2 === 'available' ? 'primary' : 'ghost', cls: 'btn--sm', icon: state2 === 'locked' ? 'lock' : null, disabled: state2 !== 'available',
            why: state2 === 'locked' ? 'Aprenda a técnica anterior primeiro.' : `Esta técnica custa ${n.cost} ponto(s) de estilo.`, sfx: 'none', onClick: () => { if (Game.learnNode(hero, n.id)) { AoB.Audio.play('unlock'); AoB.Audio.play('buff', { vol: 0.4 }); UI.toast(`${n.name} aprendida.`, { icon: 'check' }); Run.save(); draw(); } } });
          tree.append(el('div', { class: `card row${state2 === 'learned' ? ' is-selected' : ''}${state2 === 'locked' ? ' is-dim' : ''}` }, el('span', { class: 'item__ico', html: I().svg(n.icon || (sk && sk.icon) || 'star', 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, `${n.tier}. ${n.name}`, n.skill === st.signature ? ' ' : '', n.skill === st.signature ? UI.chip('star', 'Assinatura') : null), el('div', { class: 'item__meta' }, n.desc || (sk ? sk.desc : ''))), btn));
        }
        box.append(tree);
      }
      return box;
    };
    AoB.bus.on('gold-changed', draw); draw(); return h;
  };

  // ---------- Provas do Fosso (Gorkhal) ----------
  P.trialsBox = function (redraw) {
    const state = Run.state, t = state.hero.trials, box = el('div', { class: 'stack' });
    box.append(el('p', { class: 'prose' }, el('b', null, 'Mestre Dorgak: '), 'Em Gorkhal ninguém compra força. Cinco mestres te esperam no Fosso, cada um com uma regra. Vença na regra dele e leve a marca. Perder não custa nada — só orgulho.'));
    box.append(P.marksBox(redraw));
    box.append(el('div', { class: 'h-eyebrow' }, `Os mestres · ${t.done.length}/${D.trialOrder.length}`));
    const list = el('div', { class: 'stack' });
    for (const id of D.trialOrder) {
      const M = D.trialMasters[id], K = D.marks[M.mark], done = Game.trialDone(state, id), chk = Game.trialCheck(state, id);
      const act = done ? UI.chip('check', 'Vencida', 'chip--good') : UI.btn('Desafiar', { variant: chk.ok ? 'primary' : 'ghost', cls: 'btn--sm', icon: chk.ok ? 'sword' : 'lock', disabled: !chk.ok, why: chk.why, sfx: 'none',
        onClick: async () => {
          if (!(await UI.confirm({ title: `${M.name}`, text: `${M.title}. Regra: ${M.ruleText} Perder não custa ouro.`, yes: 'Entrar no Fosso' }))) return;
          AoB.Audio.play('drum_deep', { vol: 0.8 }); startFight(Game.trialFoe(state, id));
        } });
      list.append(el('div', { class: `card trial${done ? ' is-selected' : ''}${!done && !chk.ok ? ' is-dim' : ''}` },
        el('span', { class: 'item__ico', html: I().svg(M.icon, 24) }),
        el('div', { class: 'grow stack', style: { gap: '.25rem' } },
          el('div', { class: 'item__name' }, M.name, el('small', { class: 'muted' }, ' · ' + M.title)),
          el('div', { class: 'trial__rule' }, el('span', { html: I().svg('flag', 14) }), M.ruleText),
          el('div', { class: 'item__meta' }, `Prêmio: +${M.pts} pontos de atributo e a `, el('b', { style: { color: K.color } }, K.name), ` (${K.verb.toLowerCase()})`)),
        act));
    }
    box.append(list);
    return box;
  };
  /** Marcas de Guerra: as que você tem, ligar/desligar (2 espaços; 3 depois do Fosso). Usado no Fosso e na ficha. */
  P.marksBox = function (redraw) {
    const state = Run.state, t = state.hero.trials, slots = Game.markSlots(state);
    const box = el('div', { class: 'stack', style: { gap: '.4rem' } });
    box.append(el('div', { class: 'h-eyebrow' }, `Marcas de Guerra · ${t.marks.length}/${slots} em uso`));
    if (!t.owned.length) { box.append(el('p', { class: 'prose muted', style: { fontSize: '.88rem' } }, 'Nenhuma ainda. Cada mestre do Fosso de Gorkhal dá a sua.')); return box; }
    const grid = el('div', { class: 'grid cols-2' });
    for (const id of D.markOrder) {
      if (!t.owned.includes(id)) continue;
      const K = D.marks[id], on = t.marks.includes(id), full = !on && t.marks.length >= slots;
      grid.append(el('button', { type: 'button', class: `card card--btn mark${on ? ' is-selected' : ''}`, style: { '--mk': K.color }, 'aria-pressed': on ? 'true' : 'false', 'aria-disabled': full ? 'true' : 'false', 'data-why': full ? `Só ${slots} marcas ao mesmo tempo: tire uma antes.` : '', 'data-sfx': 'none',
        onclick: () => { if (Game.toggleMark(state, id)) { AoB.Audio.play(on ? 'ui_toggle' : 'buff', { vol: on ? 0.6 : 0.45 }); Run.save(); redraw(); } } },
        el('span', { class: 'mark__ico', html: I().svg(K.icon, 22) }),
        el('span', { class: 'grow', style: { textAlign: 'left' } }, el('span', { class: 'item__name' }, K.name), el('span', { class: 'item__meta', style: { display: 'block' } }, el('b', null, K.verb + ': '), K.desc)),
        UI.chip(on ? 'check' : 'plus', on ? 'Em uso' : 'Guardada')));
    }
    box.append(grid); return box;
  };

  // ---------- Fama (ficha) ----------
  P.fameBox = function (redraw) {
    const state = Run.state, hero = state.hero, n = hero.renown || 0, rn = Game.renownTier(n), box = el('div', { class: 'stack' });
    const b = UI.bar('xp'); UI.setBar(b, rn.next ? n - rn.tier.at : 1, rn.next ? rn.next.at - rn.tier.at : 1, rn.next ? `${n} / ${rn.next.at} · ${rn.next.name}` : `${n} · o topo`);
    box.append(el('div', { class: 'row wrap', style: { alignItems: 'center' } }, UI.chip(rn.tier.icon, rn.tier.name, rn.i >= 3 ? 'chip--gold' : ''), el('div', { class: 'grow' }, b)));
    const eff = [rn.tier.disc ? `−${Math.round(rn.tier.disc * 100)}% nas lojas` : null, rn.tier.crowd ? `plateia ${Math.round(rn.tier.crowd * 100)}% mais cheia` : null, rn.i >= 2 ? 'o povo da praça te chama pelo nome' : null].filter(Boolean);
    box.append(el('p', { class: 'prose' }, eff.length ? 'Sua fama hoje: ' + eff.join(', ') + '.' : 'Ninguém sabe seu nome ainda. Vença na arena e a cidade começa a reparar.'));
    box.append(el('p', { class: 'prose muted', style: { fontSize: '.88rem' } }, 'Renome só sobe: perder nunca tira o que você conquistou. Cada cidade aplaude mais um jeito de vencer:'));
    const grid = el('div', { class: 'grid cols-2' });
    for (const cid of Object.keys(D.cities)) {
      const CF = D.cityFeats[cid], here = state.world.city === cid;
      grid.append(el('div', { class: `card${here ? ' is-selected' : ''}` }, el('div', { class: 'item__name' }, D.cities[cid].name, el('small', { class: 'muted' }, ` · ${CF.taste}${here ? ' · você está aqui' : ''}`)),
        el('div', { class: 'row wrap', style: { gap: '.3rem', marginTop: '.35rem' } }, ...CF.feats.map(f => UI.chip(D.feats[f].icon, D.feats[f].name, '', featHint(f))))));
    }
    box.append(grid);
    if (hero.trials && hero.trials.owned.length) box.append(P.marksBox(redraw));
    return box;
  };
  const FEAT_HINT = { rapida: 'Vencer em até 6 turnos.', criticos: '3 críticos ou mais.', sem_itens: 'Vencer sem usar item.', por_um_fio: 'Vencer depois de cair abaixo de 30% da vida.', acima: 'Vencer alguém de nível maior.', sem_recuar: 'Vencer sem recuar nenhuma vez.',
    impecavel: 'Vencer sem cair abaixo de 80% da vida.', distancia: '3 acertos de 3 casas ou mais.', certeiro: 'Nenhum golpe errado (3+ acertos).', muralha: '3 bloqueios com Guardar.', contra: '2 contragolpes.', longa: 'Vencer uma luta de 12 turnos ou mais.' };
  const featHint = f => FEAT_HINT[f] || '';
  P.featHint = featHint;

  // ---------- Guia: culturas, provas de Gorkhal e renome ----------
  const attrs = o => Object.keys(o).map(k => `+${o[k]} ${D.attrNames[k]}`).join(', ');
  AoB.guidePage({ id: 'culturas', label: 'Culturas', icon: 'shield', order: 61, build() {
    return [{ title: 'Culturas humanas', intro: 'Todo humano é da mesma espécie, mas cresceu numa cidade com um jeito de lutar. A cultura troca o bônus de atributo (sempre 4 pontos), a passiva e o estilo sugerido. Escolha na criação, no cartão Humano. Rivais e duelistas humanos também têm cultura — leia o nome.',
      entries: D.cultureOrder.map(id => { const C = D.cultures[id]; return { icon: C.icon, name: `${C.name} · ${C.passive.name}`, tags: [['plus', attrs(C.bonus)], [D.styles[C.suggest].icon, D.styles[C.suggest].name]], text: `${C.passive.desc} ${C.blurb}` }; }) }];
  } });
  AoB.guidePage({ id: 'provas', label: 'Provas do Fosso', icon: 'skull', order: 65, build() {
    return [
      { title: 'Os mestres de Gorkhal', intro: 'No Mestre de Estilos de Gorkhal, aba Provas do Fosso. Cada mestre luta com você sob uma regra: os botões que ela proíbe ficam travados, com o motivo. Perder não custa ouro; vencer não paga ouro — paga pontos de atributo e uma Marca de Guerra.',
        entries: D.trialOrder.map(id => { const M = D.trialMasters[id], K = D.marks[M.mark]; return { icon: M.icon, name: `${M.name} · ${M.title}`, tags: [['flag', M.ruleText], ['plus', `+${M.pts} atributos`], [K.icon, K.name]], text: M.tip }; }) },
      { title: 'Marcas de Guerra', intro: 'Use 2 ao mesmo tempo (3 depois de vencer o Mestre do Fosso). Troque quando quiser, na ficha (aba Fama) ou com o mestre.',
        entries: D.markOrder.map(id => { const K = D.marks[id]; return { icon: K.icon, name: K.name, tags: [['bolt', K.verb]], text: K.desc }; }) }];
  } });
  AoB.guidePage({ id: 'renome', label: 'Renome', icon: 'flag', order: 66, build() {
    return [
      { title: 'Renome', intro: 'Um número só, que vale em todas as cidades e nunca desce: perder não tira fama. Vitórias rendem mais quanto mais importante o rival (campeão, rival novo da escada, prova, coração da floresta), e a cidade onde você luta aplaude mais os feitos que ela admira.',
        entries: D.renownTiers.map(t => ({ icon: t.icon, name: `${t.name} · ${t.at}`, tags: [t.disc ? ['coin', `−${Math.round(t.disc * 100)}% nas lojas`] : null, t.crowd ? ['star', `plateia +${Math.round(t.crowd * 100)}%`] : null].filter(Boolean), text: t.id === 'conhecido' ? 'O povo da praça começa a te chamar pelo nome.' : '' })) },
      { title: 'O que cada cidade admira', entries: Object.keys(D.cityFeats).map(c => ({ icon: D.origins[D.cities[c].origin].icon, name: `${D.cities[c].name} · ${D.cityFeats[c].taste}`, tags: D.cityFeats[c].feats.map(f => [D.feats[f].icon, D.feats[f].name]), text: D.cityFeats[c].feats.map(featHint).join(' ') })) }];
  } });

  // ---------- guia: a arena (regras em src/game/arena.js) ----------
  AoB.guidePage({ id: 'arena', label: 'Arena e ligas', icon: 'trophy', order: 61, build() {
    const A = Game.ARENA, pct = f => Math.round(f * 100) + '%';
    return [
      { title: 'A escada da liga', intro: `Quatro rivais por liga; o último é o campeão, e vencê-lo abre a próxima. Cada rival fica uns 2 níveis acima do anterior: no nível recomendado você vence mais do que perde, um ou dois abaixo, quase sempre perde.`, entries: [
        { icon: 'trophy', name: `${A.PER_DAY} lutas por dia`, tags: [['hourglass', 'volta amanhã']], text: 'Vale para a escada (rival novo e revanche), com qualquer resultado. O dia vira dormindo na taverna ou no beco.' },
        { icon: 'flag', name: 'O público cansa', tags: A.CROWD.map((m, i) => ['star', `${i + 1}ª ${pct(m)}`]), text: 'A cada luta da liga no mesmo dia, o ouro e a experiência da vitória caem. Uma por dia paga tudo.' },
        { icon: 'skull', name: 'A diferença de nível pesa', tags: D.leagues.map((l, i) => ['bolt', `${l.name} ${pct(A.EDGE[i])}`]), text: `Só na escada: para cada nível que o rival está acima de você, ele ganha esse tanto de dano e você perde o mesmo (até ${A.EDGE_MAX} níveis). Acima dele, é o contrário.` },
        { icon: 'skull', name: 'Caveiras', tags: [['skull', '1 parelho ou folgado'], ['skull', '2 difícil'], ['skull', '3 muito perigoso']], text: 'No cartão de cada rival e duelo: a força dele comparada à sua. O campeão conta um nível a mais, porque é a muralha da liga.' }] },
      { title: 'Duelos rápidos', intro: `Sem limite por dia e sem público cansado. Pagam bem em ouro, mas só cerca de um quarto da experiência de um rival do mesmo nível.` },
      { title: 'Teto da liga', intro: 'A arena (escada e duelos rápidos) não leva além do último nível da liga aberta. O que passar fica guardado e entra quando você abrir a próxima liga, até o teto dela. Treino, bicos, cartaz, torneio, estrada, floresta e vampiros não têm teto.',
        steps: D.leagues.map(l => ({ icon: 'lock', name: `Liga ${l.name}`, text: l.levels[1] >= Game.MAX_LEVEL ? 'Sem teto: é a última liga.' : `Teto no nível ${l.levels[1]}.` })) },
    ];
  } });

  // ---------- arena: escada e duelos rápidos ----------
  function startFight(foe) {
    const state = Run.state; UI.closeAll();
    const go = f => AoB.Engine.go('combat', { state, foe: f, slot: Run.slot, assist: !!AoB.Settings.get('assist'), ret: what => { if (what === 'rematch') go(f); else AoB.Engine.go('plaza', { state, slot: Run.slot, from: 'combat' }, { cx: 0.5, cy: 0.6 }); } }, { cx: 0.5, cy: 0.55 });
    Run.save(); go(foe);
  }
  P.arena = function () {
    const state = Run.state, hero = state.hero, city = D.cities[state.world.city], npc = (D.npcs[state.world.city] || {}).arena;
    const h = UI.open({ id: 'arena', title: city.arena, icon: 'trophy', width: '46rem', body: el('div'), cls: 'panel--tall' });
    // poções de vida que o oponente leva para a luta (Game.foeBag): aparece no cartão para o jogador planejar antes de entrar
    const potChip = def => { const b = Game.foeBag(def); let n = 0, big = null; for (const id in b) { const c = D.consumables[id]; if (c && c.use.heal) { n += b[id]; big = c; } }
      return n ? UI.chip('potion', `${n} poç${n === 1 ? 'ão' : 'ões'}`, '', `Leva ${n} × ${big.name} (cura ${Math.round(big.use.heal * 100)}% da vida cada). Beber gasta o turno dele; a que sobrar vira espólio seu.`) : null; };
    const draw = () => {
      const tabs = UI.tabs([
        { id: 'ladder', label: 'Escada de ligas', icon: 'trophy', render: () => {
          const box = el('div', { class: 'stack' }), L = Game.unlockedLeague(state), lc = Game.leagueCheck(state), A = Game.ARENA;
          if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), npc.lines[0]));
          // o dia da liga: 3 marcas (cheia = luta que ainda resta hoje) e quanto a próxima paga; o teto aparece quando pesa
          const pips = el('span', { class: 'arena-day__pips', role: 'img', 'aria-label': `Restam ${lc.left} de ${A.PER_DAY} lutas da liga hoje` });
          for (let i = 0; i < A.PER_DAY; i++) pips.append(el('i', { class: i < lc.left ? 'left' : '' }));
          box.append(el('div', { class: `arena-day${lc.ok ? '' : ' is-done'}` }, pips,
            el('span', { class: 'arena-day__t' }, lc.ok ? `Restam ${lc.left} de ${A.PER_DAY} lutas da liga hoje` : 'As lutas da liga de hoje acabaram', el('small', null, lc.ok ? (lc.n ? `O público cansa: a próxima paga ${Math.round(lc.mul * 100)}%` : 'A primeira do dia paga 100%') : 'Volte amanhã. Duelos rápidos e torneio continuam abertos.')),
            capChips(state)));
          for (let li = 0; li <= Math.min(L, D.leagues.length - 1); li++) {
            const lg = D.leagues[li]; box.append(el('div', { class: 'h-eyebrow' }, `Liga ${lg.name} · níveis ${lg.levels[0]}–${lg.levels[1]}`), el('p', { class: 'prose muted', style: { margin: 0 } }, lg.intro));
            for (const id of Game.leagueRivals(li)) {
              const r = D.rivals[id], rs = Game.rivalState(state, id), taught = rs !== 'locked' ? r.taughtBy : 'Vença os outros da liga para desafiar o campeão.';
              const go = rs === 'locked' ? UI.btn('Bloqueado', { variant: 'ghost', cls: 'btn--sm', icon: 'lock', disabled: true, why: 'Derrote os outros gladiadores desta liga primeiro.' })
                : UI.btn(rs === 'beaten' ? 'Revanche' : 'Lutar', { variant: rs === 'beaten' || !lc.ok ? 'ghost' : 'primary', cls: 'btn--sm', icon: 'sword', disabled: !lc.ok, why: lc.why, onClick: () => startFight(r) });
              box.append(el('div', { class: `card row${rs === 'locked' ? ' is-dim' : ''}` }, el('span', { class: 'item__ico', html: I().svg(r.champion ? 'crown' : 'helm', 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, r.name, r.champion ? ' ' : '', r.champion ? UI.chip('crown', 'Campeão') : null, rs === 'beaten' ? UI.chip('check', 'Vencido') : null), el('div', { class: 'item__meta' }, `${r.title} · nível recomendado ${r.level}${rs === 'locked' ? '' : edgeText(hero, r)} `, rs === 'locked' ? null : potChip(r)),
                el('div', { class: 'item__meta' }, taught)), rs === 'locked' ? null : skullChip(hero, r), go));
            }
          }
          if (L < D.leagues.length - 1) box.append(el('p', { class: 'prose muted' }, `Derrote todos da liga ${D.leagues[L].name} para abrir a próxima.`));
          return box; } },
        { id: 'quick', label: 'Duelos rápidos', icon: 'sword', render: () => {
          const box = el('div', { class: 'stack' }), atCap = hero.level >= Game.arenaCap(state) && Game.arenaCap(state) < Game.MAX_LEVEL;
          box.append(el('p', { class: 'prose muted' }, 'Desafiantes do quadro, no seu nível. Sem limite por dia: pagam bem em ouro, mas só um quarto da experiência de um rival da escada. A lista muda depois de cada luta.'),
            atCap ? el('p', { class: 'prose muted' }, `Você está no teto da Liga ${D.leagues[Game.unlockedLeague(state)].name}: a experiência daqui fica guardada até abrir a próxima liga. O ouro vem na hora.`) : null);
          for (const f of Game.quickDuels(state)) {
            const est = Game.rewardFor(hero, f, null), cls = D.weaponClasses[f.weapon.split('_')[1]];
            box.append(el('div', { class: 'card row' }, el('span', { class: 'item__ico', html: I().svg(cls ? cls.icon : 'sword', 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, f.name), el('div', { class: 'item__meta' }, `${f.title} · nível ${f.level} · ${cls ? cls.name : ''}`), el('div', { class: 'row wrap', style: { marginTop: '.25rem' } }, UI.chip('coin', '~' + est.gold, 'chip--gold'), UI.chip('star', '~' + est.xp + ' XP'), potChip(f))), skullChip(hero, f),
              UI.btn('Lutar', { variant: 'primary', cls: 'btn--sm', icon: 'sword', onClick: () => startFight(f) })));
          }
          return box; } },
        { id: 'tour', label: 'Torneio', icon: 'crown', render: () => P.tourBox() }], { initial: h._cur || 'ladder', onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; const warn = P.vitalsWarn && P.vitalsWarn(state); if (warn) h.body.append(warn);      // ferido ou cansado: avisa ANTES de escolher a luta
      h.body.append(tabs);
    };
    draw(); if (AoB.Tips) AoB.Tips.first('league', { n: Game.ARENA.PER_DAY }); return h;
  };
})(typeof window !== 'undefined' ? window : globalThis);
