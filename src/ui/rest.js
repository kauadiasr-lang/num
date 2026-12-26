/* Vida, fadiga, onde dormir e o banco: o que o jogador VÊ das regras de src/game/vitals.js e src/game/bank.js.
 * - barra de vida + selo de fadiga no topo das cenas andáveis (praça, estrada, floresta);
 * - a cama da taverna (quarto pago, com o curandeiro embutido) e o beco da praça (de graça, com ladrão);
 * - o banco: conta com juros simples e cofre de equipamento.
 * Cada painel diz o custo e o risco ANTES de o jogador decidir; a regra mora em Game.* (puro e testado). */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons, P = AoB.Panels, Run = AoB.Run;
  const V = () => Game.VITALS, pct = f => Math.round(f * 100) + '%';

  // ---------- topo da tela: vida e fadiga ----------
  /** Barra de vida e selo de fadiga para as placas do herói. refresh() só mexe no DOM quando algo mudou. */
  P.vitalsHud = function () {
    const bar = UI.bar('hp', { cls: 'bar--sm' }), fat = el('span', { class: 'pz-fat', hidden: true });
    const root = el('div', { class: 'pz-vit' }, bar, fat); let sig = '';
    const refresh = force => {
      const h = Run.state && Run.state.hero; if (!h) return;
      const v = Game.heroHp(h), n = Game.fatigue(h), s = `${v.hp}|${v.max}|${n}`;
      if (!force && s === sig) return; sig = s;
      UI.setBar(bar, v.hp, v.max, `${v.hp} / ${v.max}`);
      bar.dataset.tip = Game.hpf(h) < 1 ? 'Vida: volta 3% por hora fora da luta, com poção (Bolsa) ou dormindo (taverna ou beco).' : 'Vida cheia.';
      bar.classList.toggle('is-warn', Game.hpf(h) < V().LOW);
      fat.hidden = !n; fat.innerHTML = '';
      if (n) {
        fat.insertAdjacentHTML('beforeend', I().svg('sleep', 14));
        for (let i = 0; i < V().FAT_MAX; i++) fat.append(el('i', { class: i < n ? 'on' : '' }));     // 3 pontos: forma E cor
        fat.dataset.tip = `${Game.fatigueText(n)}. Durma para tirar: o quarto zera, uma noite tranquila na rua também.`;
        fat.setAttribute('aria-label', Game.fatigueText(n));
        fat.classList.remove('bump'); void fat.offsetWidth; fat.classList.add('bump');
      }
    };
    return { el: root, refresh };
  };
  /** Avisos que ficaram para quando o jogador voltar a ver a praça: juros do banco e noites sem dormir. */
  /** Cartão da revista do portão: o que os guardas levaram e o que o fundo falso segurou (src/game/regiontools.js). */
  P.gateSearchCard = function (state, r) {
    AoB.Audio.play('bag_rummage', { vol: 0.8 });
    const stars = '★'.repeat(state.hero.bounty || 0);
    if (!r.found.length && !r.hidden) { UI.toast(`Os guardas do portão reviraram a bolsa (procurado ${stars}). Nada quente.`, { icon: 'bag', ms: 3600 }); return; }
    const body = el('div', { class: 'stack' }, el('p', { class: 'prose' }, `Seu rosto está no mural (${stars}). No portão, dois guardas viram a bolsa de boca para baixo.`));
    if (r.found.length) { body.append(el('div', { class: 'item__name' }, 'Confiscado: mercadoria roubada')); for (const id of r.found) body.append(P.itemRow(id)); }
    if (r.hidden) { body.append(el('div', { class: 'item__name' }, 'O fundo falso segurou')); body.append(P.itemRow(r.hidden)); }
    body.append(el('div', { class: 'res__tip' }, el('span', { html: I().svg('flame', 20) }), el('div', null, r.hidden && !r.found.length ? 'O Saco de Fundo Falso passou. Esfrie a peça com o Receptador (Desterrados) ou limpe o nome no mural da vila.' : 'Peça roubada fica quente por 3 dias. O Receptador esfria; o Saco de Fundo Falso esconde uma; limpar o nome acaba com a revista.')));
    if (r.found.length) AoB.Audio.play('ui_deny', { vol: 0.5, delay: 0.5 }); else AoB.Audio.play('coin', { vol: 0.4, delay: 0.5 });
    UI.open({ id: 'gate-search', title: 'Revista no portão', icon: 'bag', width: '28rem', body, footer: [UI.btn('Seguir', { variant: 'primary', icon: 'check', onClick: () => UI.top().close() })] });
  };
  P.vitalsNews = function (state) {
    const h = state.hero, got = Game.bankTakeNews ? Game.bankTakeNews(h) : 0;
    if (got > 0) { UI.toast(`O banco rendeu +${AoB.fmt(got)} de ouro.`, { icon: 'coin' }); AoB.Audio.play('coin', { vol: 0.5 }); }
    if (h.awakeNews > 0) {
      UI.toast(`Três noites sem dormir: +1 de fadiga (${Game.fatigue(h)}/${V().FAT_MAX}).`, { icon: 'sleep', kind: 'bad', ms: 4800 });
      AoB.Audio.play('heartbeat', { vol: 0.35 }); h.awakeNews = 0;
    }
  };
  /** Cartão de aviso antes de lutar ferido ou cansado (arena, duelos). null se está tudo bem. */
  P.vitalsWarn = function (state) {
    const h = state.hero, f = Game.hpf(h), n = Game.fatigue(h); if (f >= V().LOW && !n) return null;
    const v = Game.heroHp(h), parts = [];
    if (f < V().LOW) parts.push(`Você está com ${v.hp} de ${v.max} de vida (${pct(f)}): a luta começa assim.`);
    if (n) parts.push(Game.fatigueText(n) + '.');
    const pots = ['pot_hp_s', 'pot_hp_m', 'pot_hp_l'].filter(id => h.inventory[id] > 0).length;
    parts.push(pots ? 'Beba uma poção na Bolsa ou durma na taverna antes.' : 'Durma na taverna (ou no beco, de graça) antes.');
    return el('div', { class: 'card card--warn row', role: 'note' }, el('span', { html: I().svg(f < V().LOW ? 'heart' : 'sleep', 22) }), el('p', { class: 'prose', style: { margin: 0 } }, parts.join(' ')));
  };

  // ---------- dormir ----------
  async function sleep(state, kind, h) {
    const hero = state.hero; let res = null;
    await AoB.Engine.fade(0.9, () => { res = Game.sleepUntilMorning(state, kind); });
    AoB.Audio.play(kind === 'street' ? (res && res.robbed ? 'gasp' : 'shuffle') : 'door_open', { vol: 0.5 });
    if (kind !== 'street') UI.banner('Novo dia', `Dia ${state.world.day} · vida cheia${res && res.fat0 ? ', sem fadiga' : ''}`, { kind: 'gold', ms: 1800 });
    else if (res && res.robbed) {
      UI.banner('Roubado!', res.gold ? `Levaram ${AoB.fmt(res.gold)} de ouro da sua bolsa` : 'Reviraram tudo, mas não havia ouro', { kind: 'bad', ms: 2600 });
      UI.toast(`Noite ruim: +${Math.round(V().STREET_BAD_HP * 100)}% de vida, a fadiga continua.`, { icon: 'sleep', kind: 'bad', ms: 4200 });
      if (res.gold) AoB.Audio.play('coin', { vol: 0.4, rate: 0.8 });
    } else {
      UI.banner('Novo dia', `Dia ${state.world.day} · ninguém incomodou`, { kind: 'gold', ms: 1800 });
      UI.toast(`+${Math.round((res ? res.hp - res.hp0 : 0) * 100)}% de vida${res && res.fat0 ? ', fadiga zerada' : ''}.`, { icon: 'heart' });
      AoB.Audio.play('heal', { vol: 0.4 });
    }
    Run.save(); AoB.bus.emit('world-changed'); AoB.bus.emit('gold-changed'); if (h) h.close();
    return res;
  }
  P.sleep = sleep;

  /** Aba "Descansar" da taverna: o quarto (pago) e a lembrança do beco. */
  P.restTab = function (state, h, npc) {
    const hero = state.hero, cost = Game.roomCost(hero), base = Game.restCost(hero), n = Game.fatigue(hero), v = Game.heroHp(hero);
    const box = el('div', { class: 'stack' });
    if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), n ? 'Está com cara de quem apanhou. Cama boa e um caldo resolvem; o curandeiro passa de manhã.' : npc.lines[0]));
    const now = el('div', { class: 'row', style: { gap: '.4rem', flexWrap: 'wrap' } }, UI.chip('heart', `${v.hp} / ${v.max} de vida`, Game.hpf(hero) < V().LOW ? 'chip--bad' : ''), n ? UI.chip('sleep', `Fadiga ${n}/${V().FAT_MAX}`, 'chip--bad', Game.fatigueText(n)) : UI.chip('sleep', 'Sem fadiga', 'chip--good'), UI.chip('sun', `Dia ${state.world.day} · ${AoB.pad(Math.floor(state.world.time), 2)}h`));
    box.append(now);
    const price = el('span', { class: 'price' }, el('span', { html: I().svg('coin', 16) }), String(cost));
    box.append(el('div', { class: 'card' }, el('div', { class: 'item__name' }, 'Quarto até o amanhecer'),
      el('p', { class: 'prose muted' }, `Vida cheia, fadiga zerada e Descansado (+10% de experiência nas 3 próximas lutas). O dia vira: contratos, lojas e duelos mudam.` + (n ? ` O preço inclui o curandeiro: ${base} do quarto + ${cost - base} pela fadiga ${n}.` : '')),
      el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, UI.btn('Dormir no quarto', { variant: 'primary', icon: 'bed', sfx: 'none', disabled: hero.gold < cost, why: `Faltam ${cost - hero.gold} de ouro. O beco no fim da rua é de graça.`, onClick: () => { hero.gold -= cost; AoB.Audio.play('coin'); sleep(state, 'room', h); } }), price)));
    box.append(el('div', { class: 'card row' }, el('span', { html: I().svg('moon', 20) }), el('p', { class: 'prose muted grow', style: { margin: 0 } }, `Sem ouro? O beco, no fim da rua, depois do banco, é de graça: +${Math.round(V().STREET_HP * 100)}% de vida e a fadiga some, se nenhum ladrão aparecer. Guarde o ouro no banco antes.`)));
    return box;
  };

  /** O beco: dormir na rua. Mostra a chance de ladrão (cresce com o ouro carregado) e o que acontece em cada caso. */
  P.street = function () {
    const state = Run.state, hero = state.hero, ch = Game.robChance(hero), b = hero.bank || { gold: 0 }, v = Game.heroHp(hero), n = Game.fatigue(hero);
    const body = el('div', { class: 'stack' },
      el('p', { class: 'prose' }, 'Palha, um cobertor puído e o barulho da rua. Ninguém cobra nada aqui. Ninguém vigia também.'),
      el('div', { class: 'row', style: { gap: '.4rem', flexWrap: 'wrap' } }, UI.chip('heart', `${v.hp} / ${v.max}`, Game.hpf(hero) < V().LOW ? 'chip--bad' : ''), n ? UI.chip('sleep', `Fadiga ${n}/${V().FAT_MAX}`, 'chip--bad') : null, UI.chip('coin', `${AoB.fmt(hero.gold)} na bolsa`, 'chip--gold'), b.gold ? UI.chip('lock', `${AoB.fmt(b.gold)} no banco`, 'chip--good') : null),
      el('div', { class: 'odds' },
        el('div', { class: 'odds__row odds__row--good' }, el('b', null, pct(1 - ch)), el('span', null, `Noite tranquila: +${Math.round(V().STREET_HP * 100)}% de vida e a fadiga some.`)),
        el('div', { class: 'odds__row odds__row--bad' }, el('b', null, pct(ch)), el('span', null, hero.gold > 0 ? `Ladrão: leva ${Math.round(V().ROB_TAKE[0] * 100)}–${Math.round(V().ROB_TAKE[1] * 100)}% do ouro da bolsa, você dorme mal (+${Math.round(V().STREET_BAD_HP * 100)}% de vida) e a fadiga fica.` : `Ladrão: sem ouro na bolsa não leva nada, mas você dorme mal (+${Math.round(V().STREET_BAD_HP * 100)}% de vida) e a fadiga fica.`))),
      el('p', { class: 'prose muted' }, hero.gold > 0 ? 'Quanto mais ouro na bolsa, mais chance de ladrão. O que está no banco ninguém leva.' : 'Bolsa vazia: o ladrão ainda pode aparecer, mas não há o que levar.'));
    const h = UI.open({ id: 'beco', title: 'Beco', icon: 'moon', width: '30rem', cls: 'panel--small', body,
      footer: [UI.btn('Dormir na rua', { variant: 'primary', icon: 'moon', sfx: 'none', onClick: () => sleep(state, 'street', h) }), UI.btn('Voltar', { variant: 'ghost', sfx: 'back', onClick: () => h.close() })] });
    // cartaz de procurado aceito (src/ui/side.js): de noite ele espera aqui; de dia, o aviso de voltar depois das 20h
    const wanted = P.wantedStreet && P.wantedStreet(h); if (wanted) body.prepend(wanted);
    return h;
  };

  // ---------- banco ----------
  P.bank = function () {
    const state = Run.state, hero = state.hero, npc = (D.npcs[state.world.city] || {}).banker;
    const h = UI.open({ id: 'bank', title: 'Banco', icon: 'coin', width: '40rem', body: el('div'), cls: 'panel--tall' });
    let flash = null;                                   // o número que acabou de mudar pisca
    const amounts = (max) => { const out = []; for (const n of [10, 50, 100, 500, 1000]) if (n < max) out.push(n); if (max > 0) out.push(max); return out.slice(-4); };
    const move = (kind, n) => {
      const got = kind === 'dep' ? Game.bankDeposit(state, n) : Game.bankWithdraw(state, n); if (!got) return;
      AoB.Audio.play(kind === 'dep' ? 'coin' : 'coin_big', { vol: 0.6, rate: 1 + AoB.cosmetic.float(-0.06, 0.06) });
      flash = kind; Run.save(); AoB.bus.emit('gold-changed'); draw();
    };
    const draw = () => {
      const b = Game.bankOf(hero), tom = Game.bankTomorrow(hero), cap = Game.bankCap(hero), nxt = Math.min(cap, Math.floor(b.gold * Game.BANK.RATE));
      const account = () => {
        const box = el('div', { class: 'stack' });
        if (npc) box.append(el('p', { class: 'prose' }, el('b', null, npc.name + ': '), npc.lines[b.gold ? 1 : 0]));
        const bal = el('b', { class: 'bank__num' }, AoB.fmt(b.gold)), purse = el('b', { class: 'bank__num bank__num--sm' }, AoB.fmt(hero.gold));
        if (flash) { (flash === 'dep' ? bal : purse).classList.add('bump'); flash = null; }
        box.append(el('div', { class: 'bank__top' },
          el('div', { class: 'bank__cell' }, el('span', { class: 'bank__lbl' }, el('span', { html: I().svg('lock', 15) }), 'No banco'), bal),
          el('div', { class: 'bank__cell' }, el('span', { class: 'bank__lbl' }, el('span', { html: I().svg('bag', 15) }), 'Na bolsa'), purse),
          el('div', { class: 'bank__cell' }, el('span', { class: 'bank__lbl' }, el('span', { html: I().svg('sun', 15) }), 'Amanhã'), el('b', { class: 'bank__num bank__num--sm' + (tom ? ' is-good' : '') }, '+' + AoB.fmt(tom)),
            // guardou hoje: amanhã ainda não rende, mas o dia seguinte sim (sem isso o "+0" parecia defeito)
            nxt > tom ? el('small', { class: 'muted' }, `depois, +${AoB.fmt(nxt)} por dia`) : null)));
        const row = (label, kind, max, icon) => el('div', { class: 'bank__row' }, el('span', { class: 'bank__rowlbl' }, el('span', { html: I().svg(icon, 16) }), label),
          el('div', { class: 'row', style: { gap: '.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' } },
            ...(max > 0 ? amounts(max).map((n, i, a) => UI.btn(i === a.length - 1 ? `Tudo (${AoB.fmt(n)})` : AoB.fmt(n), { variant: i === a.length - 1 ? 'primary' : 'ghost', cls: 'btn--sm', sfx: 'none', onClick: () => move(kind, n) }))
              : [el('span', { class: 'muted' }, kind === 'dep' ? 'Bolsa vazia' : 'Conta vazia')])));
        box.append(row('Guardar', 'dep', hero.gold, 'plus'), row('Sacar', 'wd', b.gold, 'minus'));
        box.append(el('div', { class: 'card row' }, el('span', { html: I().svg('info', 20) }), el('p', { class: 'prose muted grow', style: { margin: 0 } },
          `1% ao dia sobre o que ficou guardado o dia todo (o que você guarda hoje rende a partir de amanhã), até ${cap} por dia. Ninguém rouba o ouro do banco: nem o ladrão do beco, nem a multa de derrota (que leva 5% do ouro da bolsa). A mesma conta vale em todas as cidades.`)));
        if (b.earned) box.append(el('p', { class: 'prose muted', style: { margin: 0 } }, `Juros recebidos até hoje: ${AoB.fmt(b.earned)}.`));
        if (b.log.length) {
          const what = e => e.k === 'dep' ? ['plus', `Guardou ${AoB.fmt(e.g)}`] : e.k === 'wd' ? ['minus', `Sacou ${AoB.fmt(e.g)}`] : e.k === 'int' ? ['coin', `Juros +${AoB.fmt(e.g)}`] : e.k === 'in' ? ['lock', `Cofre: guardou ${(D.item(e.id) || {}).name || 'peça'}`] : ['unlock', `Cofre: retirou ${(D.item(e.id) || {}).name || 'peça'}`];
          box.append(el('div', { class: 'bank__log' }, el('div', { class: 'bank__lbl' }, 'Extrato'), ...b.log.slice().reverse().map(e => { const [ic, t] = what(e); return el('div', { class: 'bank__logrow' + (e.k === 'int' ? ' is-good' : '') }, el('span', { html: I().svg(ic === 'unlock' ? 'lock' : ic, 14) }), el('span', { class: 'grow' }, t), el('small', { class: 'muted' }, `dia ${e.d}`)); })));
        }
        return box;
      };
      const vault = () => {
        const box = el('div', { class: 'stack' }), bagItems = hero.bag.filter(id => D.item(id) && D.item(id).slot !== 'consumable');
        box.append(el('p', { class: 'prose muted' }, `Peças guardadas aqui não ocupam a bolsa (${hero.bag.length}/60) e continuam suas: encantamentos e runas ficam nelas. ${b.vault.length}/${Game.BANK.VAULT} lugares.`));
        const card = (id, act) => { const it = D.item(id); return el('div', { class: 'card row bank__item' }, el('span', { class: 'item__ico', html: I().item(it, 22) }), el('div', { class: 'grow' }, el('div', { class: 'item__name' }, it.name), el('small', { class: 'muted' }, P.statsOf ? P.statsOf(it) : '')), act); };
        const cols = el('div', { class: 'bank__cols' });
        const left = el('div', { class: 'stack' }, el('div', { class: 'bank__lbl' }, el('span', { html: I().svg('lock', 15) }), `No cofre (${b.vault.length})`));
        if (!b.vault.length) left.append(el('p', { class: 'muted' }, 'Vazio.'));
        b.vault.forEach(id => left.append(card(id, UI.btn('Pegar', { variant: 'ghost', cls: 'btn--sm', sfx: 'none', disabled: hero.bag.length >= 60, why: 'A bolsa está cheia.', onClick: () => { if (Game.vaultTake(state, id)) { AoB.Audio.play('unlock', { vol: 0.55 }); Run.save(); draw(); } } }))));
        const right = el('div', { class: 'stack' }, el('div', { class: 'bank__lbl' }, el('span', { html: I().svg('bag', 15) }), `Na bolsa (${bagItems.length})`));
        if (!bagItems.length) right.append(el('p', { class: 'muted' }, 'Nenhuma peça solta na bolsa (as vestidas ficam com você).'));
        bagItems.forEach(id => right.append(card(id, UI.btn('Guardar', { variant: 'ghost', cls: 'btn--sm', sfx: 'none', disabled: b.vault.length >= Game.BANK.VAULT, why: 'O cofre está cheio.', onClick: () => { if (Game.vaultPut(state, id)) { AoB.Audio.play('latch', { vol: 0.55 }); Run.save(); draw(); } } }))));
        cols.append(left, right); box.append(cols); return box;
      };
      const tabs = UI.tabs([{ id: 'conta', label: 'Conta', icon: 'coin', render: account }, { id: 'cofre', label: 'Cofre', icon: 'lock', render: vault }], { initial: h._cur || 'conta', onChange: id => { h._cur = id; } });
      h.body.innerHTML = ''; h.body.append(tabs);
    };
    const off = AoB.bus.on('gold-changed', () => { if (!h.closed) draw(); }); const prev = h.onClose; h.onClose = () => { off && off(); if (prev) prev(); };
    draw(); return h;
  };

  // ---------- guia ----------
  AoB.guidePage({ id: 'vida', label: 'Vida e fadiga', icon: 'heart', order: 18, build() {
    const VV = Game.VITALS, BK = Game.BANK;
    return [
      { title: 'A vida fica de uma luta para a outra', intro: 'A luta começa com a vida que sobrou da anterior. A barra vermelha no topo da tela mostra quanto você tem.', entries: [
        { icon: 'potion', name: 'Poção', text: 'Na Bolsa, fora da luta, a poção de vida também cura (pequena 30%, média 50%, grande 75%).' },
        { icon: 'sun', name: 'Tempo', text: `Fora da luta a vida volta ${Math.round(VV.REGEN_H * 100)}% por hora: viajar cura um pouco. As horas da própria luta não contam.` },
        { icon: 'bed', name: 'Quarto da taverna', text: 'Vida cheia, fadiga zerada e Descansado nas 3 próximas lutas. Custa 10 + 3 por nível, e 15 a mais por nível de fadiga (o curandeiro).' },
        { icon: 'moon', name: 'Beco (dormir na rua)', text: `De graça. Noite tranquila: +${Math.round(VV.STREET_HP * 100)}% de vida e a fadiga some. Com ladrão (${Math.round(VV.ROB_BASE * 100)}% a ${Math.round(VV.ROB_MAX * 100)}%, mais com a bolsa pesada): leva parte do ouro da bolsa e a noite rende pouco.` },
        { icon: 'flame', name: 'Fogueira da estrada', text: `Conta como noite dormida: +${Math.round(VV.FIRE_HP * 100)}% de vida e −1 de fadiga.` }] },
      { title: 'Fadiga', intro: `Cada derrota soma 1 nível de fadiga, até ${VV.FAT_MAX}. Cada nível tira ${Math.round(VV.FAT_STEP * 100)}% da força (dano) e da esquiva.`, entries: [
        { icon: 'skull', name: 'Derrota', text: `Você sai carregado com ${Math.round(VV.LOSE_HP * 100)}% da vida e +1 de fadiga. Desistir não dá fadiga e guarda a vida que sobrou. Provas dos Mestres não ferem nem cansam.` },
        { icon: 'hourglass', name: 'Noites em claro', text: `${VV.AWAKE} noites seguidas sem dormir também somam 1 nível.` },
        { icon: 'sleep', name: 'Como tirar', text: 'Dormir: o quarto zera; uma noite tranquila no beco também; a fogueira tira 1.' }] },
      { title: 'Banco', intro: 'No fim da rua de toda cidade, depois do Quadro da Cidade. Uma conta só, em todas as cidades.', entries: [
        { icon: 'lock', name: 'Ninguém leva', text: 'O ouro guardado não entra na multa de derrota (5% do ouro da bolsa) nem no que o ladrão do beco leva.' },
        { icon: 'coin', name: 'Juros', text: `${Math.round(BK.RATE * 100)}% ao dia sobre o que ficou guardado o dia todo, até ${Math.round(BK.CAP_OF_REST * 100)}% do preço do quarto por dia. O que você guarda hoje rende a partir de amanhã.` },
        { icon: 'bag', name: 'Cofre', text: `${BK.VAULT} lugares para peças que você quer manter sem ocupar a bolsa. Encantamentos e runas ficam nelas.` }] },
    ];
  } });
})(window);
