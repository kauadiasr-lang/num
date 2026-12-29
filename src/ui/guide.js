/* Guia do jogo — tudo que ele mostra é lido das tabelas do próprio jogo (Data.*, Game.ITEM_RULES), nunca copiado à mão:
 * uma habilidade, item ou linhagem nova aparece aqui sozinha, com o número certo. Sistemas novos registram a própria página com
 * AoB.Guide.page({...}) no arquivo deles, então o guia cresce junto com o conteúdo sem este arquivo virar um catálogo manual.
 * A busca procura em TODAS as páginas: quem quer saber "o que é Exposto" não precisa adivinhar em que aba isso mora. */
(function (g) {
  'use strict';
  const AoB = g.AoB, el = AoB.el, I = () => AoB.Icons;
  const D = () => AoB.Data, Game = () => AoB.Game, UI = () => AoB.UI;

  const pages = [];
  const Guide = AoB.Guide = {
    /** page({ id, label, icon, order, build: () => [seção] }); seção = { title, intro?, steps?, entries? } */
    page(p) { const i = pages.findIndex(x => x.id === p.id); if (i >= 0) pages.splice(i, 1, p); else pages.push(p); pages.sort((a, b) => (a.order || 50) - (b.order || 50)); },
    pages: () => pages.slice(),
    open, entriesFor,
  };
  // páginas registradas por arquivos que carregam antes deste (AoB.guidePage em core/util.js guarda na fila)
  for (const p of (AoB._guideQ || []).splice(0)) Guide.page(p);

  // ---------- ajudantes de texto ----------
  const range = r => (r[0] === r[1] ? `${r[0]} casa${r[0] > 1 ? 's' : ''}` : `${r[0]}–${r[1]} casas`);
  const knows = id => { const h = AoB.Run && AoB.Run.state && AoB.Run.state.hero; return !!(h && ((h.skills || []).includes(id) || (Game().loadoutOf && Game().loadoutOf(h).includes(id)))); };
  function skillTags(sk) {
    const t = [];
    if (sk.cost && sk.cost.mp) t.push(['mana', sk.cost.mp + ' de mana']);
    if (sk.cost && sk.cost.res) t.push(['bolt', 'recurso ' + sk.cost.res + '+']);
    if (sk.cd) t.push(['hourglass', 'recarga ' + sk.cd]);
    if (sk.kind === 'attack' || sk.kind === 'cast') t.push(['pin', sk.range === 'weapon' ? 'alcance da arma' : range(sk.range)]);
    if (sk.needs === 'shield') t.push(['shield', 'exige escudo']); if (sk.needs === 'bow') t.push(['bow', 'exige arco']);
    if (sk.stat === 'int') t.push(['book', 'usa Inteligência']);
    return t;
  }
  const attrList = o => Object.keys(o).map(k => `${o[k] > 0 ? '+' : ''}${o[k]} ${D().attrNames[k]}`).join(', ');

  // ---------- páginas do jogo base ----------
  Guide.page({ id: 'inicio', label: 'Começo', icon: 'flag', order: 10, build() {
    const touch = AoB.Input && AoB.Input.mode === 'touch';
    const ctl = (action, name, text) => ({ key: action, name, text });
    return [
      { title: 'O ciclo de um gladiador', intro: 'Cada volta deixa o seu herói mais forte e abre a próxima liga. No topo da Liga Lendária, o Imperador espera.',
        steps: [
          { icon: 'gate', name: 'Praça', text: 'Ande pela cidade, fale com os moradores, compre armas, armaduras, poções e tomos.' },
          { icon: 'sword', name: 'Arena', text: 'A Escada da liga com os campeões, os duelos rápidos e o torneio da semana. Contratos, cartaz de procurado e bicos ficam no Quadro da Cidade.' },
          { icon: 'coin', name: 'Recompensa', text: 'Vencer dá ouro e experiência. Contratos cumpridos pagam a mais. Campeões deixam peças raras.' },
          { icon: 'star', name: 'Evolução', text: 'Cada nível dá 3 pontos de atributo e 1 de estilo. Vença o campeão da liga para subir.' }] },
      { title: 'Controles', intro: touch ? 'No toque: o direcional anda, o botão Usar entra e conversa, e cada ação da luta tem o seu botão. Segure um botão da luta para ler o que ele faz, sem agir; toque num ícone de estado para ver o efeito.' : 'Todas as teclas podem ser trocadas em Configurações → Controles.',
        entries: touch ? [] : [
          ctl('left', 'Andar / Recuar', 'Na praça, anda. Na luta, recua.'), ctl('right', 'Andar / Avançar', 'Na praça, anda. Na luta, avança.'),
          ctl('run', 'Correr', 'Segure para correr pela praça.'), ctl('interact', 'Usar', 'Entra num lugar ou conversa com quem está perto.'),
          ctl('sheet', 'Ficha', 'Atributos, inventário e habilidades.'), ctl('item', 'Bolsa / Itens', 'Na praça abre o inventário; na luta, as poções.'),
          ctl('confirm', 'Golpear', 'Golpe básico com a arma.'), ctl('up', 'Segurar', 'Fica parado: recupera mana e soma recurso de estilo.'),
          ctl('down', 'Guardar', 'Defende o próximo golpe.'), ctl('skill1', 'Habilidades', 'Teclas 1 a 6, na ordem da barra.'), ctl('cancel', 'Pausa', 'Pausa, configurações e este guia.')] },
      { title: 'Tempo, noite e clima', entries: [
        { icon: 'sun', name: 'O relógio', text: 'Cada duelo leva 2 horas, cada viagem 6. A noite vai das 20h às 6h: a praça escurece, as tochas acendem e a música muda.' },
        { icon: 'bed', name: 'Dormir', text: 'O quarto da taverna (pago) ou o beco no fim da rua (de graça, com risco de ladrão) começa um dia novo: contratos, estoque e duelos mudam. A vida e a fadiga ficam de uma luta para a outra: dormir é o que devolve (página Vida e fadiga). O quarto ainda deixa você Descansado: +10% de experiência nas 3 lutas seguintes.' },
        { icon: 'rain', name: 'Clima', text: 'Cada dia sorteia o tempo: céu limpo, nublado, chuva ou vento. A praça e a arena mostram o tempo do dia.' }] },
      { title: 'Seu herói fica guardado', entries: [
        { icon: 'check', name: 'Salva sozinho', text: 'O jogo grava depois de cada luta, compra e descanso, e ao sair da aba. Cada herói tem duas cópias no navegador.' },
        { icon: 'scroll', name: 'Cópia em arquivo', text: 'Pausa → Baixar cópia guarda o herói num arquivo fora do navegador (o navegador pode apagar os dados do site). Entre parênteses, quando foi a última.' },
        { icon: 'book', name: 'Trazer de volta', text: 'No título: Carregar → Importar cópia. Com os três slots cheios, você escolhe qual herói o arquivo substitui. Serve também para levar o herói a outro aparelho.' }] },
    ];
  } });

  Guide.page({ id: 'combate', label: 'Combate', icon: 'sword', order: 20, build() {
    const d = D(), heavy = Object.values(d.skills).filter(s => s.heavy);
    return [
      { title: 'A pista', intro: 'A luta acontece numa pista de 10 casas, em turnos. Você começa na casa 3 e o rival na 8: cinco casas de distância. Toda arma tem um alcance; fora dele, o golpe não sai.',
        entries: [
          { icon: 'pin', name: 'Alcance', text: 'Espada, machado e martelo alcançam 1–2 casas; adaga e punhos, só 1; lança e cajado mais longe; o arco, de longe. Colado numa arma de longe, o golpe sai, mas fraco e impreciso.' },
          { icon: 'retreat', name: 'Distância é defesa', text: 'Sair do alcance do rival vale tanto quanto bloquear. Arcos e lanças recuam 3 casas por turno, os outros 2.' }] },
      { title: 'Ações do turno', entries: [
        { icon: 'sword', name: 'Golpear', text: 'Golpe básico com a arma. Rola precisão contra a esquiva do rival; crítico causa ×1,6.' },
        { icon: 'guard', name: 'Guardar', text: 'Reduz o dano do próximo golpe à metade (escudos e técnicas aumentam) e anula críticos. A resposta certa ao golpe avisado.' },
        { icon: 'advance', name: 'Avançar', text: 'Anda 2 casas para a frente.' },
        { icon: 'retreat', name: 'Recuar', text: 'Anda para trás e sai do alcance de golpes pesados.' },
        { icon: 'hand', name: 'Empurrar', text: `Encostado na borda com o rival colado, Recuar vira Empurrar: ele volta ${AoB.Game.SHOVE} casas e pisa nas suas armadilhas no caminho. Uma vez por luta; quem tem pé firme não sai do lugar.` },
        { icon: 'hold', name: 'Segurar', text: 'Fica parado: recupera um pouco de mana e soma recurso em estilos que gostam de esperar.' },
        { icon: 'bolt', name: 'Habilidades', text: 'Gastam mana ou o recurso do estilo e têm recarga em turnos. Cada uma faz uma coisa diferente: investir, atordoar, armar, curar.' },
        { icon: 'bag', name: 'Itens', text: `Poções e bombas da bolsa. Gasta o turno. Até ${AoB.Game.HEAL_CAP} poções de vida por luta; o rival da arena também leva as dele (as bolinhas verdes no nome), e a que ele não beber vira espólio seu.` },
        { icon: 'bolt', name: 'Age de novo', text: 'Quem tem mais Agilidade às vezes age duas vezes no mesmo turno (até 30%). Só depois de golpe, arremesso, movimento, guarda ou segurar: poção, item e habilidade sempre encerram o turno, para os dois.' },
        { icon: 'flag', name: 'Render', text: 'Encerra a luta. Custa metade da penalidade de uma derrota.' }] },
      { title: 'Feitiços básicos', intro: 'Todo gladiador já sabe: não se compram e não ocupam o lugar das técnicas. Ficam no botão Feitiços da luta (no teclado, Z, X e C lançam direto). Gastam mana e a vez; silêncio e Provas sem técnica travam.',
        entries: [
          { icon: 'evade', name: 'Fuga', tags: [['mana', '12 PM']], text: 'Você vai para a sua ponta da pista. Se isso não abrir 5 casas, o clarão joga o rival para trás até abrir: é a saída de quem ficou encurralado. Boa antes de trocar para o arco. Preso (rede, raiz, gravidade), não sai.' },
          { icon: 'advance', name: 'Salto', tags: [['mana', '12 PM']], text: 'Teleporta até colar no rival. É a resposta a quem atira ou foge.' },
          { icon: 'bow', name: 'Recarregar', tags: [['mana', '10 PM']], text: 'Enche as flechas e os virotes das duas armas. Só aparece para quem leva arco ou besta.' },
          { icon: 'skull', name: 'Os rivais também usam', text: 'Os mais fortes fogem para sacar a arma de longe. Os chefes também saltam em cima de você (nunca nos dois primeiros turnos deles) e recarregam. Colado, o arco e a besta ainda atiram, com menos dano e precisão: contra chefe, quem luta de longe deve guardar mana para a Fuga.' }] },
      { title: 'Arma secundária', intro: 'Um segundo espaço de arma, nas costas (Ficha → Inventário, embaixo da Arma). Nele só entram arco, besta e peças únicas (uma arma de perto fica na mão e o arco nas costas; Trocar inverte): a ideia é abrir a luta de longe e trocar quando o rival chegar, ou o contrário. Os oponentes mais fortes também levam uma e trocam quando vale a pena.',
        entries: [
          { icon: 'swap', name: 'Trocar', tags: [['bolt', 'gasta a vez']], text: 'A arma da mão vai para as costas e a secundária vem para a mão, com o encantamento e a munição de cada uma. Gasta a vez inteira: nem o "Age de novo!" deixa a troca de graça. Fora da luta, trocar de mão no inventário é de graça.' },
          { icon: 'bow', name: 'Arco', tags: [['pin', '2–7'], ['bag', '10 flechas']], text: 'Dez flechas por luta (voltam cheias na próxima). Sem flecha, o arco ainda bate, mas como um porrete fraco e colado no rival.' },
          { icon: 'xbow', name: 'Besta', tags: [['pin', '2–6'], ['bag', '3 virotes']], text: 'Três virotes por luta, cada um vale 1,6 golpe e atravessa 35% da armadura. É um golpe forte para abrir a luta; no meio dela, só o feitiço Recarregar repõe os virotes.' },
          { icon: 'whip', name: 'Chicote', tags: [['pin', '1–3'], ['coin', 'peça única · Gorkhal']], text: 'O golpe que acerta pode arrancar a arma do rival: ele luta de punhos até gastar a vez para pegar do chão. Só uma vez a cada 3 turnos.' },
          { icon: 'torch', name: 'Tocha', tags: [['pin', '1'], ['coin', 'peça única · Porto']], text: 'Acesa na mão diante de uma criatura da noite (vampiro, lobisomem, morto, carniçal, afogado, corrompido), apaga a regra própria da criatura enquanto estiver na mão. O golpe pode queimar.' },
          { icon: 'bow', name: 'Arco do Sopro', tags: [['coin', 'peça única · Sylvaneth']], text: 'Um arco sem aljava: cada tiro custa 10% da mana máxima. A mana volta, as flechas não, mas cada tiro disputa a mana com os feitiços.' },
          { icon: 'hand', name: 'Pegar a arma', text: 'Desarmado pelo chicote, o botão Trocar vira Pegar a arma. Também gasta a vez.' }] },
      { title: 'Golpes avisados', intro: 'Os golpes mais perigosos são anunciados um turno antes, sempre do mesmo jeito: o rival muda de pose e um aviso vermelho aparece. Guardar, sair do alcance ou atordoar anulam o golpe, e errar um golpe grande deixa o rival Exposto. Nenhum golpe tira mais de 40% da vida de uma vez; guardando, a metade disso.',
        entries: heavy.map(s => ({ icon: s.icon, name: s.name, tags: [['pin', range(s.range)]], text: `Aviso: ${s.tell}. ${s.desc}` })) },
      { title: 'A assinatura de cada chefe', intro: 'Chefes de arena, de covil e de rito têm uma regra que é só deles. Ela aparece como um selo antes de você aceitar a luta e num selo verde embaixo da vida dele; o número no selo é a conta até acontecer.',
        entries: Object.keys(AoB.Game.SIG_SEAL).map(id => { const r = AoB.Game.ITEM_RULES[id], seal = d.statuses[AoB.Game.SIG_SEAL[id]]; return { icon: seal.icon, name: `${AoB.Game.sigOwner(id)}: ${r.name}`, text: r.desc() }; }) },
      { title: 'Estados', intro: 'Todo estado aparece com ícone, nome e número de turnos, nunca só com cor.',
        entries: Object.keys(d.statuses).filter(id => !id.startsWith('sg_') || id === 'sg_dormente').map(id => { const s = d.statuses[id]; return { icon: s.icon, name: s.name, tags: [[s.kind === 'good' ? 'check' : 'minus', s.kind === 'good' ? 'bom' : 'ruim']].concat(s.stack > 1 ? [['plus', 'acumula ' + s.stack]] : []), text: s.desc }; }) },
    ];
  } });

  Guide.page({ id: 'estilos', label: 'Estilos', icon: 'crown', order: 30, build() {
    const d = D();
    const out = [{ title: 'Estilos de combate', intro: `Cada estilo tem um recurso próprio que sobe e zera com o que você FAZ na luta, e uma árvore de 6 técnicas paga com pontos de estilo (1 por nível). Trocar de estilo no Mestre de Estilos custa 60 de ouro por nível; as técnicas ficam guardadas para quando você voltar.` }];
    for (const id of d.styleOrder) {
      const s = d.styles[id];
      out.push({ title: s.name, icon: s.icon, intro: `${s.summary} Arma: ${s.needs}.`, entries: [
        { icon: s.res.icon, name: `Recurso: ${s.res.name}`, tags: [['bolt', 'máx. ' + s.res.max]], text: s.res.desc },
        ...s.tree.map(n => { const sk = n.skill && d.skills[n.skill]; return { icon: n.icon, name: n.name, tags: [['star', `técnica ${n.tier} de ${s.tree.length}`], ['book', n.cost + ' ponto' + (n.cost > 1 ? 's' : '')]].concat(n.skill === s.signature ? [['crown', 'assinatura']] : []), text: sk ? sk.desc : n.desc }; })] });
    }
    return out;
  } });

  Guide.page({ id: 'habilidades', label: 'Habilidades', icon: 'bolt', order: 40, build() {
    const d = D(), own = id => (knows(id) ? [['check', 'você conhece']] : []);
    const origins = d.originOrder.map(o => d.origins[o]).filter(o => o.skill && d.skills[o.skill]);
    return [
      { title: 'Tomos do Mercado Arcano', intro: 'Comprados no Mercado Arcano de cada cidade; cada cidade tem os seus tomos em destaque. Aprender é para sempre. Os feitiços (um por dia) têm página própria.',
        entries: d.skillBooks.map(id => { const s = d.skills[id]; return { icon: s.icon, name: s.name, tags: [['coin', (d.bookPrice[id] || '?') + ' de ouro']].concat(skillTags(s), own(id)), text: s.desc }; }) },
      { title: 'Habilidades de origem', intro: 'Todo herói nasce sabendo a técnica do seu povo.',
        entries: origins.map(o => { const s = d.skills[o.skill]; return { icon: s.icon, name: s.name, tags: [[o.icon, o.name]].concat(skillTags(s)), text: s.desc }; }) },
    ];
  } });

  Guide.page({ id: 'feiticos', label: 'Feitiços', icon: 'sparkle', order: 45, build() {
    const d = D(), own = id => (knows(id) ? [['check', 'você conhece']] : []);
    // quando usar: o verbo de cada feitiço em uma linha (o guia ensina a hora, não só o número)
    const when = { blink: 'Contra arqueiros e lanceiros que recuam: aparece colado e ainda golpeia no mesmo turno. Cercado, use para fugir para a ponta.',
      gravity_well: 'Quando o rival foge para longe. Arme um laço antes: ele é puxado por cima da armadilha.',
      arcane_storm: 'Depois de queimar, gelar ou deixar lento. Quanto mais estados ruins no alvo, maior o raio, mas eles somem.',
      time_anchor: 'Logo antes de um golpe avisado ou de uma troca de golpes: o que você perder nos próximos turnos volta.',
      mirror_image: 'Contra golpes pesados e rivais de um golpe só. Golpes múltiplos (Saraivada) gastam as imagens depressa.' };
    return [
      { title: 'Como conseguir', intro: 'Todo dia o Mercado Arcano de cada cidade vende um tomo de feitiço, além dos tomos de técnica. Aprender é para sempre; leve o feitiço na barra de 6 habilidades pela Ficha. Feitiços gastam mana: Inteligência e cajados ajudam.',
        entries: d.spellBooks.map(id => { const s = d.skills[id]; return { icon: s.icon, name: s.name, tags: [['coin', (d.bookPrice[id] || '?') + ' de ouro']].concat(skillTags(s), own(id)), text: s.desc + ' ' + (when[id] || '') }; }) },
      { title: 'Combinações', intro: 'Os feitiços conversam com o resto do jogo.',
        entries: [
          { icon: 'vortex', name: 'Poço + Laço', text: 'Arme o Laço entre você e o rival e puxe: ele pisa na armadilha no caminho e chega preso, sem poder recuar no turno dele.' },
          { icon: 'storm', name: 'Bola de Fogo, Lança de Gelo + Tempestade', text: 'Queimadura e lentidão viram combustível da Tempestade Arcana: dois estados quase dobram o dano.' },
          { icon: 'mirror', name: 'Imagem contra o golpe avisado', text: 'Quando o rival carrega um golpe pesado, as imagens têm boa chance de levar o golpe inteiro.' },
          { icon: 'sparkle', name: 'Lampejo + golpe pesado', text: 'Apareça colado com o Lampejo: você chega com Evasão, o golpe do rival não acerta, e no turno seguinte solta o mais forte que tiver.' }] },
    ];
  } });
  Guide.page({ id: 'equipamento', label: 'Equipamento', icon: 'armor', order: 50, build() {
    const d = D(), rules = Game().ITEM_RULES || {};
    const slot = (icon, name, text) => ({ icon, name, text });
    // peças de verbo: um exemplo de cada tipo (o do meio, nível 2), com a regra no nível 2
    const items = Object.values(d.items), kindOf = (sl) => { const seen = {}; return items.filter(i => i.slot === sl && i.tier === 2 && !seen[i.kind] && (seen[i.kind] = 1)); };
    const ruleTxt = (id, t) => { const r = rules[id]; return r ? `${r.name}: ${typeof r.desc === 'function' ? r.desc(t) : r.desc}` : ''; };
    const KIND = { manoplas: 'Manoplas', bracadeiras: 'Braçadeiras', tiro: 'Luvas de arremessador', esgrima: 'Luvas de esgrima', grevas: 'Grevas', saiote: 'Saiote',
      calcas: 'Calças', sandalias: 'Sandálias', areia: 'Botas de areia', cravadas: 'Botas cravadas', dardos: 'Dardos (pilo)', facas: 'Facas', funda: 'Funda', rede: 'Rede' };
    const verbRules = new Set(items.filter(i => ['hands', 'legs', 'feet', 'ring'].includes(i.slot)).map(i => i.rule));
    return [
      { title: 'Espaços do corpo', intro: 'Dez espaços: à esquerda do boneco o que se veste (cabeça aos pés), à direita o que se segura e as joias. Arraste da bolsa para o boneco, ou dê dois cliques, para vestir. A seta verde na bolsa marca a peça melhor que a vestida (nas luvas, pernas, botas e arremesso, só a mesma peça de nível maior).', entries: [
        slot('sword', 'Arma', 'Define o dano, o alcance e o atributo que soma no golpe. Sem arma, você luta de punhos.'),
        slot('shield', 'Outra mão', 'Escudo (armadura e guarda melhor) ou foco arcano (Inteligência e mana).'),
        slot('armor', 'Armadura', 'Leve, média ou pesada: mais armadura custa esquiva.'),
        slot('helm', 'Elmo', 'Armadura extra.'),
        slot('glove', 'Luvas', 'A pegada: como o golpe sai da mão.'),
        slot('greaves', 'Pernas', 'A base: ficar de pé quando o golpe chega.'),
        slot('boot', 'Botas', 'Os passos: como você anda na pista.'),
        slot('charm', 'Amuleto', 'Não dá números: muda uma regra (ouro, experiência, sorte, vingança...).'),
        slot('ring', 'Anel', 'Muda o jeito de pagar ou de usar os feitiços (o Anel do Imperador rende ouro e experiência).'),
        slot('javelin', 'Arremesso', 'Botão próprio na luta. Não troca a arma da mão, e os arremessos voltam cheios a cada luta.')] },
      { title: 'Luvas, pernas e botas', intro: 'Cada espaço é uma família de escolhas: as peças fazem coisas diferentes, e o nível só deixa a regra mais forte. Metal segura um pouco de dano (nas pernas e nos pés tira 1% de esquiva); couro não segura nada. Vendidas na Armaria. A peça aparece no corpo do lutador.',
        entries: ['hands', 'legs', 'feet'].flatMap(kindOf).map(i => ({ icon: i.icon, name: KIND[i.kind] || i.name, tags: [['armor', i.look === 'metal' ? 'metal' : 'couro']], text: ruleTxt(i.rule, 2) })) },
      { title: 'Arremesso', intro: 'Botão Arremessar na luta (tecla R; no controle, o gatilho direito). A arma da mão continua a mesma; cada peça traz um número de arremessos por luta. Vendido na Ferraria.',
        entries: kindOf('ranged').map(i => ({ icon: i.icon, name: KIND[i.kind] || i.name, tags: [['pin', range(i.range)], ['bolt', i.uses + ' por luta']], text: { dardos: 'Atravessa parte da armadura. Dois por luta: o pilo do legionário.', facas: 'Curtas e rápidas; podem abrir sangramento.', funda: 'A mais longa: pode atordoar quem ainda está longe.', rede: 'Quase não fere, mas sempre prende os pés do rival no turno dele.' }[i.kind] || '' })) },
      { title: 'Anéis', intro: 'Um anel muda como os feitiços são pagos ou usados. A exceção é o Anel do Imperador, que rende ouro e experiência. Vendidos no Mercado Arcano.',
        entries: items.filter(i => i.slot === 'ring').map(i => ({ icon: 'ring', name: i.name, text: ruleTxt(i.rule, i.tier) })) },
      { title: 'Raridade e tier', intro: `Os tiers vão de ${d.tierNames.join(', ')}. A raridade tem cor E forma no ícone; peças raras trazem uma regra própria.`,
        entries: d.rarities.map(r => ({ icon: d.rarityIcon[r], name: d.rarityNames[r], cls: 'rar rar--' + r, text: { common: 'Só números.', uncommon: 'Números melhores.', rare: 'Traz uma regra própria.', epic: 'Regra forte e números altos.', legend: 'Única. Deixada pelos campeões.' }[r] || '' })) },
      { title: 'Armas', entries: Object.keys(d.weaponClasses).map(k => { const c = d.weaponClasses[k]; return { icon: c.icon, name: c.name, tags: [['pin', range(c.range)], ['crown', d.attrNames[c.stat]]].concat(c.acc ? [['eye', (c.acc > 0 ? '+' : '') + c.acc + '% precisão']] : [], c.crit ? [['star', '+' + c.crit + '% crítico']] : []), text: c.desc }; }) },
      { title: 'Regras de itens', intro: 'Peças raras, épicas e lendárias mudam como a luta funciona, não só os números.',
        entries: Object.keys(rules).filter(k => !rules[k].ench && !verbRules.has(k)).map(k => { const r = rules[k]; return { icon: 'sparkle', name: r.name, text: typeof r.desc === 'function' ? r.desc(1) : (r.desc || '') }; }).filter(e => e.text) },
      { title: 'Itens de combate', entries: Object.values(d.consumables).map(c => ({ icon: c.icon, name: c.name, tags: [['coin', c.price + ' de ouro']], text: c.desc })) },
    ];
  } });

  Guide.page({ id: 'mundo', label: 'Mundo', icon: 'gate', order: 60, build() {
    const d = D();
    return [
      { title: 'Origens', entries: d.originOrder.map(id => { const o = d.origins[id]; return { icon: o.icon, name: o.name, tags: [['plus', attrList(o.bonus)]], text: `${o.passive ? o.passive.name + ': ' + o.passive.desc + ' ' : ''}${o.blurb || ''}` }; }) },
      { title: 'Cidades', intro: 'Pelo Portão: a pé até a placa do meio, onde se escolhe a cidade (6 horas de estrada no total), ou de caravana paga, direto. Cada uma tem arena, estoque e tomos próprios.',
        entries: d.cityOrder.map(id => { const c = d.cities[id]; return { icon: d.origins[c.origin] ? d.origins[c.origin].icon : 'gate', name: c.name, tags: [['sword', c.arena]].concat((c.specialty || []).map(s => [d.weaponClasses[s] ? d.weaponClasses[s].icon : 'shield', d.weaponClasses[s] ? d.weaponClasses[s].name : 'Escudos'])), text: c.blurb }; }) },
      { title: 'Ligas', intro: 'Vencer o campeão da liga abre a próxima. A Escada mostra quem falta.',
        steps: d.leagues.map(l => ({ icon: 'crown', name: `${l.name} · níveis ${l.levels[0]}–${l.levels[1]}`, text: l.intro })) },
      { title: 'Contratos do dia', intro: 'Três por dia no Quadro da Cidade. Cumprir paga ouro e experiência extra.',
        entries: d.contractTemplates.map(t => ({ icon: t.icon, name: t.name, text: t.text.replace('{n}', t.n.join('/')) })) },
    ];
  } });

  // ---------- busca e montagem ----------
  function entriesFor(p) {
    const out = [];
    for (const sec of p.build()) for (const e of (sec.entries || []).concat(sec.steps || [])) out.push({ page: p, sec, e });
    return out;
  }
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function entryCard(e, i) {
    const ico = e.key ? AoB.UI.keycap(e.key) : el('span', { class: 'gd-ico', html: I().svg(e.icon || 'info', 20) });
    const tags = (e.tags || []).map(([ic, t]) => el('span', { class: 'gd-tag' }, el('span', { html: I().svg(ic, 12) }), t));
    const card = el('article', { class: `gd-card ${e.cls || ''}`, style: { '--i': Math.min(i, 14) } }, ico,
      el('div', { class: 'gd-card__b' }, el('h4', { class: 'gd-card__n' }, e.name), tags.length ? el('div', { class: 'gd-tags' }, tags) : null, e.text ? el('p', { class: 'gd-card__t' }, e.text) : null));
    return card;
  }
  function section(sec) {
    const box = el('section', { class: 'gd-sec' });
    box.append(el('h3', { class: 'gd-sec__t' }, sec.icon ? el('span', { html: I().svg(sec.icon, 18) }) : null, sec.title));
    if (sec.intro) box.append(el('p', { class: 'gd-sec__i' }, sec.intro));
    if (sec.steps) { const ol = el('ol', { class: 'gd-steps' }); sec.steps.forEach((s, i) => ol.append(el('li', { class: 'gd-step', style: { '--i': i } }, el('span', { class: 'gd-step__ico', html: I().svg(s.icon, 22) }), el('b', null, s.name), el('span', null, s.text)))); box.append(ol); }
    if (sec.entries && sec.entries.length) { const grid = el('div', { class: 'gd-grid' }); sec.entries.forEach((e, i) => grid.append(entryCard(e, i))); box.append(grid); }
    return box;
  }
  function renderPage(p) { const box = el('div', { class: 'gd-page' }); for (const sec of p.build()) box.append(section(sec)); return box; }

  function open(initial) {
    const UIk = UI();
    const ex = UIk.stack.find(s => s.id === 'guide'); if (ex) return ex;
    const search = el('input', { class: 'gd-search__in', type: 'search', placeholder: 'Procurar no guia (ex.: Exposto, arco, sangramento)', 'aria-label': 'Procurar no guia', autocomplete: 'off', spellcheck: 'false' });
    const results = el('div', { class: 'gd-results', hidden: true });
    const tabs = UIk.tabs(pages.map(p => ({ id: p.id, label: p.label, icon: p.icon, render: () => renderPage(p) })), { initial: initial || Guide._last || pages[0].id, onChange: id => { Guide._last = id; } });
    // botão próprio de limpar (o "x" nativo do campo de busca é azul e some no toque); só aparece com texto
    const clear = el('button', { class: 'gd-search__x', type: 'button', 'aria-label': 'Limpar busca', hidden: true, html: I().svg('close', 14), onclick: () => { search.value = ''; search.dispatchEvent(new Event('input')); search.focus(); } });
    const body = el('div', { class: 'gd' }, el('label', { class: 'gd-search' }, el('span', { html: I().svg('search', 16) }), search, clear), results, tabs);
    const h = UIk.open({ id: 'guide', title: 'Guia do jogo', icon: 'book', width: '54rem', cls: 'panel--tall', body });
    let last = '', tickAt = 0;
    search.addEventListener('input', () => {
      const q = norm(search.value.trim());
      if (q === last) return; last = q;
      results.innerHTML = ''; results.hidden = !q; tabs.hidden = !!q; clear.hidden = !q;
      if (!q) return;
      const hits = []; for (const p of pages) for (const r of entriesFor(p)) { const hay = norm([r.e.name, r.e.text, (r.e.tags || []).map(t => t[1]).join(' '), r.sec.title].join(' ')); if (hay.includes(q)) hits.push(r); }
      const now = performance.now(); if (now - tickAt > 90) { tickAt = now; AoB.Audio.play('ui_tick', { vol: 0.35, rate: hits.length ? 1.1 : 0.7 }); }
      if (!hits.length) { results.append(el('p', { class: 'gd-sec__i' }, `Nada encontrado para "${search.value.trim()}". Tente outra palavra.`)); return; }
      results.append(el('p', { class: 'gd-count' }, `${hits.length} resultado${hits.length > 1 ? 's' : ''}`));
      const grid = el('div', { class: 'gd-grid' });
      hits.slice(0, 60).forEach((r, i) => { const c = entryCard(r.e, i); c.prepend(el('span', { class: 'gd-where' }, r.page.label + ' · ' + r.sec.title)); grid.append(c); });
      results.append(grid);
    });
    // Esc com texto limpa a busca; com a busca vazia fecha o guia (o atalho global ignora teclas digitadas num campo de texto)
    search.addEventListener('keydown', e => { if (e.key !== 'Escape') return; e.stopPropagation(); if (search.value) { search.value = ''; search.dispatchEvent(new Event('input')); } else h.close(); });
    return h;
  }
})(typeof window !== 'undefined' ? window : globalThis);
