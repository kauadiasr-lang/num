/* Inteligência dos inimigos na interface: o selo (antes da luta e na placa do rival), o estilo de luta e a página do Guia.
 * As regras estão em src/game/mind.js (o que cada nível faz) e src/game/builds.js (como cada um se monta).
 * O selo tem sempre ícone, palavra e os cinco traços do nível: a cor sozinha não diz nada a quem não a distingue. */
(function (g) {
  'use strict';
  const AoB = g.AoB, Game = AoB.Game, D = AoB.Data, UI = AoB.UI, el = AoB.el, I = () => AoB.Icons;
  const P = AoB.Panels = AoB.Panels || {};
  const pct = x => Math.round(x * 100) + '%';

  /** Selo do nível: ícone, nome e cinco traços. small: a versão da placa da luta. */
  P.mindChip = function (def, small) {
    const id = Game.mindOf(def), M = D.minds[id]; if (!M) return null;
    const c = el('span', { class: `chip mind mind--${id}${small ? ' mind--sm' : ''}`, role: 'img', 'aria-label': `Inteligência: ${M.name}, ${M.n + 1} de 5`, style: { '--mc': M.color } });
    c.dataset.tip = `<b>Inteligência de batalha: ${M.name}</b><br>${M.desc}<br><i>${M.tip}</i>`;
    c.insertAdjacentHTML('beforeend', I().svg(M.icon, small ? 13 : 15)); c.append(el('span', { class: 'chip__t' }, M.name), el('span', { class: 'mind__n', html: [0, 1, 2, 3, 4].map(i => `<i${i <= M.n ? ' class="on"' : ''}></i>`).join('') }));
    return c;
  };
  /** O estilo de luta (de quem o jogo montou); quem se montou errado também mostra, para dar para aproveitar. */
  P.buildChip = function (def, small) {
    const b = def.build; if (!b) return null; const bad = b.id === 'solto', S = D.builds[b.id];
    return UI.chip(bad ? 'debuff' : S.icon, b.name, `mind-build${bad ? ' is-bad' : ''}${small ? ' mind--sm' : ''}`, `<b>${b.name}</b><br>${b.say}`);
  };
  /** Os itens de luta que ele leva (bomba, fumaça, elixir): a poção de vida já tem o selo dela. */
  P.toolChip = function (def) {
    const bag = Game.foeBag(def), ids = Object.keys(bag).filter(id => bag[id] > 0 && D.consumables[id] && !D.consumables[id].use.heal); if (!ids.length) return null;
    return UI.chip('bag', ids.map(id => D.consumables[id].name).join(', '), 'mind-tool', 'Leva para usar na hora certa. Gasta o turno dele.');
  };
  /** A assinatura do chefe (src/game/signatures.js): a regra que só ele tem, contada antes de aceitar a luta. */
  P.sigChip = function (def) {
    const id = Game.signatureOf && Game.signatureOf(def), r = id && Game.ITEM_RULES[id]; if (!r) return null;
    const seal = D.statuses[Game.SIG_SEAL[id]];
    return UI.chip(seal.icon, r.name, 'mind-sig', `<b>${r.name}</b><br>${r.desc()}`);
  };
  P.foeRead = def => el('div', { class: 'row foe-read' }, P.mindChip(def), P.sigChip(def), P.buildChip(def), P.toolChip(def));

  // ---------- guia ----------
  AoB.guidePage({ id: 'inteligencia', label: 'Inimigos', icon: 'eye', order: 21, build() {
    const M = D.minds, tags = m => [['star', `nível ${m.n + 1} de 5`]].concat(m.revide ? [['guard', `Revide +${pct(m.revide)}`]] : [], m.decora ? [['eye', `decora na ${m.conta}ª vez: +${m.decora} de esquiva`]] : [], m.segura ? [['hourglass', 'segura o golpe pesado']] : []);
    return [
      { title: 'Cinco níveis de inteligência', intro: 'Todo inimigo tem um selo, no cartão antes da luta e na placa durante ela. Quanto mais perto de Boss, melhor ele luta: defende na hora certa, escolhe o golpe pela distância e se adapta ao que você faz.',
        entries: D.mindOrder.map(id => ({ icon: M[id].icon, name: M[id].name, tags: tags(M[id]), text: `${M[id].desc} ${M[id].tip}` })) },
      { title: 'O que muda na sua luta', entries: [
        { icon: 'guard', name: 'Revide', tags: [['shield', 'do Inteligente para cima']], text: 'Bateu na guarda dele? O próximo golpe dele sai mais forte. Use Finta ou outra técnica que ignora guarda, espere o turno passar, ou se guarde logo depois.' },
        { icon: 'eye', name: 'Golpe decorado', tags: [['eye', 'olho no botão']], text: 'Repetir o mesmo golpe faz ele ler você. O botão ganha um olho antes de você gastar o turno: use outro golpe por dois ou três turnos e ele esquece.' },
        { icon: 'hourglass', name: 'Golpe segurado', tags: [['crown', 'Gladiador e Boss']], text: 'Se você sempre responde igual ao golpe pesado, ele espera mais um turno com o golpe armado. O aviso muda para "segura". O primeiro da luta nunca é segurado.' }] },
      { title: 'Estilo de luta', intro: 'Do Inteligente para cima, o povo, a arma, os atributos, as técnicas e as peças combinam entre si. Cada povo tem o seu preferido, mas nem sempre é ele que aparece.',
        entries: D.buildOrder.map(id => { const b = D.builds[id], top = D.attrs.slice().sort((x, y) => (b.prof[y] || 0) - (b.prof[x] || 0)).slice(0, 2); return { icon: b.icon, name: b.name, tags: top.map(a => ['star', D.attrNames[a]]).concat(Object.keys(b.cls).slice(0, 3).map(c => [D.weaponClasses[c].icon, D.weaponClasses[c].name])), text: b.say }; })
          .concat([{ icon: 'debuff', name: 'Sem estilo', tags: [['fang', 'Selvagem e Social']], text: 'Gastou pontos em um atributo que a arma não usa, e às vezes leva um feitiço que não sabe usar. Quanto maior o nível, mais pontos jogados fora.' }]) },
    ];
  } });
})(typeof window !== 'undefined' ? window : globalThis);
