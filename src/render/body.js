/* Corpo do gladiador montado a partir do DESENHO DO USUÁRIO (art/src/rascunho-base.png).
 * tools/build-body.py recorta o desenho em 10 peças (cabeça, tronco, 2 braços e 2 pernas em duas partes) com três camadas:
 * traço (tinta), pele (máscara com sombreado suave) e pano (cueca/top). Aqui as peças são pintadas na cor do herói, giradas
 * em torno das juntas por IK de 2 ossos e desenhadas na ordem do desenho. Cabelo, barba, capacete, armadura, escudo e arma
 * continuam sendo desenhados por código por cima, no mesmo traço fino do rascunho (são substitutos declarados, ver ART.md).
 *
 * Sistema de coordenadas: unidades de mundo do Puppet (pés em y=0, pelve em x=0, figura masculina com 140 de altura).
 * Equipamentos de membros/tronco/cabeça são desenhados em "px da figura" (os mesmos do atlas), dentro de um quadro que gira junto com a peça. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, doc = g.document, { clamp, lerp } = AoB;
  const U = 140 / 629;                                    // unidades de mundo por px do atlas: a figura masculina inteira mede 140, a mesma altura do boneco por código (armas e efeitos não mudam de escala)
  const INK = R.INK, shade = R.shade, ik = R.ik, PS = R.PS, METAL = R.METAL, METAL_D = R.METAL_D;
  const Body = R.Body = { ready: false, sets: {}, U, debugRest: false };
  const PIV = { legB_up: 'hipB', legB_lo: 'knB', legF_up: 'hipF', legF_lo: 'knF', armB_up: 'pvB', armB_lo: 'elB', armF_up: 'pvF', armF_lo: 'elF', torso: 'pelvis', head: 'neck' };
  const WX = { humano: 1, orc: 1.2, elfo: 0.9, anao: 1.2 };   // alargamento horizontal por origem (o desenho é humano; orc e anão ficam largos, elfo esguio)
  Body.WX = WX;
  // Olhos de linhagem (vampiro vermelho, Natureza verde, Sombras violeta). Corrigido (usuário: "não troca as pupilas, apenas adiciona
  // uma a mais que fica parada mesmo mudando de expressão"): antes um ponto era pintado em coordenadas medidas uma vez, então a
  // pupila preta do desenho continuava ali e o ponto ficava parado quando a expressão mudava. Agora a PRÓPRIA pupila de cada rosto
  // troca de cor (os pixels de traço cercados pelo branco do olho; ver pupilFace), e acompanha qualquer expressão sozinha.
  // Presas de vampiro (o jogo antigo tinha "hasFangs"; o novo só tinha pele pálida e olhos de brasa). Duas por boca, penduradas no lábio
  // de cima de cada expressão desenhada pelo usuário: [x, y] em px da célula "fronts" (a boca), medidos no atlas. Comprimento e meia
  // largura em unidades da cabeça. Na boca aberta (dor, tonto) elas descem de dentro e passam do lábio de baixo.
  const FANGS = {
    m: { bravo: [[11, 6.5], [22, 8.8]], medo: [[9, 4.5], [17, 5]], dor: [[12, 4.5], [23, 5.5]], tonto: [[28, 18.5], [34, 14]] },
    f: { bravo: [[9, 16.5], [17, 18]], medo: [[8, 4.5], [15, 5]], dor: [[11, 4.5], [22, 5]], tonto: [[22, 6.5], [29, 7.5]] },
  };
  const FANG_LEN = 10, FANG_W = 3.2;
  const EYE_COL = { mente: ['rgba(90,255,180,.13)', '#3dffa8', '#0a6a44'], vamp: ['rgba(255,40,60,.30)', '#ff2a3a', '#8a0a18'], leaf: ['rgba(120,255,140,.3)', '#6dff7a', '#1e6a2a'], shade: ['rgba(170,110,255,.32)', '#b77aff', '#4a2a7a'],
    ghoul: ['rgba(230,210,80,.30)', '#e8d24a', '#6a5a10'], drown: ['rgba(110,230,210,.30)', '#7af0dc', '#1a5a50'],
    // vertentes (src/game/sublineages.js): âmbar de lobo (Fera) e brasa laranja (Brasa); o Morto-Vivo usa o amarelo do carniçal
    wolf: ['rgba(255,190,60,.32)', '#ffb43a', '#7a4a08'], ember: ['rgba(255,110,40,.34)', '#ff6a2a', '#7a1e08'] };       // criaturas da noite (src/game/prowl.js): carniçal, afogado
  // máscaras da Vila (src/game/regions.js): cor de base e o detalhe que diz qual é (Raposa, Corvo, Touro, Lua, Osso)
  const MASK_ART = { raposa: { c: '#e07a3a', ears: true, stripe: '#f6ead6' }, corvo: { c: '#3a3a52', beak: '#2a2a36' }, touro: { c: '#b03a2a', horns: '#efe3c8' },
    lua: { c: '#efe6cf', dot: '#3a5a8a' }, osso: { c: '#ece2c8', cracks: true }, sol: { c: '#fff4cf', full: true, rays: '#f2c94c' } };       // sol: o anjo do rito (src/game/vigil.js)
  const EYE_CACHE = new WeakMap();          // atlas → Map(chave → { cv, dots }) — some sozinho quando o atlas sai do cache de corpos
  /** O rosto (célula do atlas, no nível lvl) com a cor das pupilas trocada, pintado uma vez e guardado.
   *  Cada olho = um grupo de branco (pedaços do mesmo olho cortados pela pupila se juntam) na faixa dos olhos (acima da boca,
   *  para os dentes não contarem). O contorno convexo desse branco é a "tigela" do olho: o traço escuro DENTRO dela é a pupila,
   *  mesmo encostada na pálpebra ou no canto (rosto bravo); o contorno do olho fica do lado de fora. Olhos fechados (tonto) não
   *  têm branco: nada muda. eyeY = linha (px da célula, nível 0) abaixo da qual não é mais olho. */
  function hull(pts) {                       // contorno convexo (cadeia monótona) de [x, y]
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop(); return lo.concat(up);
  }
  const inHull = (H, x, y) => { for (let i = 0, n = H.length; i < n; i++) { const a = H[i], b = H[(i + 1) % n]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < -0.01) return false; } return H.length >= 3; };
  // A procura é feita SEMPRE na versão cheia do atlas: nas menores (o tamanho comum na tela) a pupila tem ~2 px e o suavizado apaga
  // a diferença entre traço, branco e pele. As versões menores do rosto recolorido saem dele pela mesma redução do atlas.
  function pupilFace(atlas, p, lvl, ec, key, eyeY) {
    const base = atlas._mip0 || atlas;
    let m = EYE_CACHE.get(base); if (!m) EYE_CACHE.set(base, m = new Map());
    let out = m.get(key);
    if (out === undefined) { out = pupilFace0(base, p, ec, eyeY); m.set(key, out); }
    if (!out) return null;
    while (out.mips.length <= lvl) {
      const prev = out.mips[out.mips.length - 1], cv = AoB.canvas(Math.max(1, Math.round(prev.width / 2)), Math.max(1, Math.round(prev.height / 2))), t = cv.getContext('2d');
      t.imageSmoothingQuality = 'high'; t.drawImage(prev, 0, 0, cv.width, cv.height); out.mips.push(cv);
    }
    return { cv: out.mips[lvl], dots: out.dots };
  }
  function pupilFace0(atlas, p, ec, eyeY) {
    const f = 1, x0 = Math.round(p.x), y0 = Math.round(p.y), w = Math.max(1, Math.round(p.w)), h = Math.max(1, Math.round(p.h));
    let out = null;
    try {
      const cv = AoB.canvas(w, h), c = cv.getContext('2d'); c.drawImage(atlas, x0, y0, w, h, 0, 0, w, h);
      const img = c.getImageData(0, 0, w, h), d = img.data, n = w * h, cls = new Uint8Array(n);     // 0 fundo, 1 branco, 2 traço, 3 o resto
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        if (d[j + 3] < 140) continue; const mx = Math.max(d[j], d[j + 1], d[j + 2]), mn = Math.min(d[j], d[j + 1], d[j + 2]);
        cls[i] = mn >= 232 ? 1 : mx < 52 ? 2 : 3;
      }
      // manchas de branco (vizinhança de 4) na faixa dos olhos
      const lab = new Int32Array(n).fill(-1), blobs = [], st = [], yMax = Math.min(h, Math.round(eyeY * f));
      for (let i = 0; i < n; i++) {
        if (cls[i] !== 1 || lab[i] >= 0) continue; const B = { pts: [], x0: w, x1: 0, y0: h, y1: 0, sy: 0 }; lab[i] = blobs.length; st.push(i);
        while (st.length) { const q = st.pop(), qx = q % w, qy = (q / w) | 0; B.pts.push([qx, qy]); B.sy += qy; if (qx < B.x0) B.x0 = qx; if (qx > B.x1) B.x1 = qx; if (qy < B.y0) B.y0 = qy; if (qy > B.y1) B.y1 = qy;
          if (qx > 0 && cls[q - 1] === 1 && lab[q - 1] < 0) { lab[q - 1] = lab[i]; st.push(q - 1); } if (qx < w - 1 && cls[q + 1] === 1 && lab[q + 1] < 0) { lab[q + 1] = lab[i]; st.push(q + 1); }
          if (qy > 0 && cls[q - w] === 1 && lab[q - w] < 0) { lab[q - w] = lab[i]; st.push(q - w); } if (qy < h - 1 && cls[q + w] === 1 && lab[q + w] < 0) { lab[q + w] = lab[i]; st.push(q + w); } }
        if (B.sy / B.pts.length < yMax) blobs.push(B);
      }
      // pedaços do mesmo olho (a pupila pode partir o branco em dois) se juntam quando ficam a menos de ~8 px um do outro
      const G = 8 * f + 1, eyes = [];
      for (const B of blobs) {
        const E = eyes.find(e => B.x0 - e.x1 <= G && e.x0 - B.x1 <= G && B.y0 - e.y1 <= G && e.y0 - B.y1 <= G);
        if (E) { E.pts.push(...B.pts); E.x0 = Math.min(E.x0, B.x0); E.x1 = Math.max(E.x1, B.x1); E.y0 = Math.min(E.y0, B.y0); E.y1 = Math.max(E.y1, B.y1); } else eyes.push(B);
      }
      const [cr, cg, cb] = [1, 3, 5].map(o => parseInt(ec[1].substr(o, 2), 16)), [er, eg, eb] = [1, 3, 5].map(o => parseInt(ec[2].substr(o, 2), 16));
      // Pupila colada no contorno (rosto bravo: ela encosta no canto do olho e vira uma mancha só com a linha). O contorno do
      // desenho tem ~5 px; a pupila, ~10. "Núcleo grosso" = traço que sobrevive a uma erosão de raio 3 (o contorno some, a pupila
      // fica); ele, crescido de volta pelo mesmo raio dentro do traço, perto do branco de um olho, também é pupila.
      const rr = Math.max(1, Math.round(3 * f)), disk = [];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dy * dy <= rr * rr + rr) disk.push(dx, dy);
      const core = new Uint8Array(n);
      for (let y = rr; y < h - rr; y++) for (let x = rr; x < w - rr; x++) {
        if (cls[y * w + x] !== 2) continue; let all = true;
        for (let q = 0; q < disk.length && all; q += 2) if (cls[(y + disk[q + 1]) * w + x + disk[q]] !== 2) all = false;
        if (all) core[y * w + x] = 1;
      }
      const thick = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (core[i]) { const x = i % w, y = (i / w) | 0; for (let q = 0; q < disk.length; q += 2) { const xx = x + disk[q], yy = y + disk[q + 1]; if (xx >= 0 && yy >= 0 && xx < w && yy < h && cls[yy * w + xx] === 2) thick[yy * w + xx] = 1; } }
      const dots = []; let cnt = 0;
      for (const E of eyes) {
        if (E.pts.length < 6 * f * f + 2) continue; const H = hull(E.pts); let sx = 0, sy = 0, k = 0;
        const pad = Math.ceil(6 * f) + 1, X0 = Math.max(0, E.x0 - pad), X1 = Math.min(w - 1, E.x1 + pad), Y0 = Math.max(0, E.y0 - pad), Y1 = Math.min(h - 1, E.y1 + pad);
        const near = (x, y) => { for (let yy = Math.max(0, y - pad); yy <= Math.min(h - 1, y + pad); yy++) for (let xx = Math.max(0, x - pad); xx <= Math.min(w - 1, x + pad); xx++) if (cls[yy * w + xx] === 1 && lab[yy * w + xx] >= 0) return true; return false; };
        for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
          const i = y * w + x, t = cls[i]; if (t !== 2 && t !== 3) continue;
          if (!inHull(H, x, y) && !(t === 2 && thick[i] && near(x, y))) continue;
          const j = i * 4;
          if (t === 2) {                       // traço: brasa no meio, borda escura (vizinho que não é traço)
            const edge = cls[i - 1] !== 2 || cls[i + 1] !== 2 || cls[i - w] !== 2 || cls[i + w] !== 2;
            d[j] = edge ? er : cr; d[j + 1] = edge ? eg : cg; d[j + 2] = edge ? eb : cb; sx += x; sy += y; k++;
          } else {                             // cinza suavizado entre pupila e branco: puxa para o vermelho escuro na mesma medida
            const dk = 1 - Math.min(d[j], d[j + 1], d[j + 2]) / 255;
            d[j] = d[j] + (er - d[j]) * dk; d[j + 1] = d[j + 1] + (eg - d[j + 1]) * dk; d[j + 2] = d[j + 2] + (eb - d[j + 2]) * dk;
          }
        }
        if (k) { cnt += k; dots.push([(sx / k + 0.5) / f, (sy / k + 0.5) / f, Math.sqrt(k) / f]); }
      }
      if (cnt) { c.putImageData(img, 0, 0); out = { mips: [cv], dots }; }
    } catch (e) { out = null; }                // atlas que não deixa ler os pixels: o rosto fica como está
    return out;
  }
  Body.pupilFace = pupilFace;               // para o teste (tests/walk.mjs confere que toda expressão de olho aberto troca a pupila)
  const SKULL = { m: [66, 52], f: [60, 48] };              // centro do crânio em px da peça "head" (medido no desenho)
  // Roupa de baixo do gladiador, em px da figura na moldura do tronco (medida no desenho). O cinto (balteus) cobre a cintura fina e a borda de
  // cima da sunga cavada do rascunho; a aba da tanga (subligaculum) cobre o "V" da sunga. belt/panel = [alto-esq, alto-dir, baixo-dir, baixo-esq];
  // cx = frente do corpo (umbigo); hem = onde a faixa de pano termina na coxa (fração do osso quadril→joelho).
  const WAIST = {
    m: { belt: [[100, 239], [185, 232], [196, 268], [94, 277]], cx: 156, panel: [[118, 272], [187, 265], [176, 352], [131, 356]], hem: 0.27 },
    f: { belt: [[97, 238], [177, 234], [186, 254], [85, 260]], cx: 147, panel: [[106, 257], [183, 252], [168, 318], [124, 322]], hem: 0.25 },
  };
  // De longe para perto. O rascunho é de frente: as peças "F" (lado direito da tela) são o lado ESQUERDO do lutador, que fica longe da
  // câmera quando ele olha para a direita; por isso o braço "F" vem antes do tronco e o braço "B" (direito, o da arma) vem por último.
  const ORDER = ['legF_up', 'legF_lo', 'legB_up', 'legB_lo', 'armF_up', 'armF_lo', 'torso', 'head', 'armB_up', 'armB_lo'];
  const LWP = 4.6;                                        // contorno do equipamento em px do atlas (≈1 unidade): o traço do rascunho mede ~5 px

  // ---------- carregamento ----------
  const img = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('arte não carregou: ' + src)); im.src = AoB.v(src); });
  /** Carrega as camadas de todos os corpos (homem, mulher e os homens anão, elfo e orc, cada um do seu desenho). Se algo falhar, o jogo
   *  segue com o boneco por código (Body.ready fica falso) e avisa uma vez no console. */
  Body.load = function () {
    if (Body._p) return Body._p;
    if (AoB.qa && /[?&]proc=1/.test(g.location.search)) return (Body._p = Promise.resolve(false));      // QA: força o desenho por código (comparar custo e testar a reserva)
    const meta = AoB.BodyMeta;
    // 'm' é o rascunho antigo do humano: ficou só como régua (medidas de onde saem as dos outros corpos); as imagens dele não são baixadas
    if (meta) Body.sets.m = { meta: meta.m, ruler: true };
    Body._p = !meta ? Promise.resolve(false) : Promise.all(Object.keys(meta).filter(sx => sx !== 'm').map(sx => Promise.all(['ink', 'skin', 'cloth'].map(k => img(`assets/art/body_${sx}_${k}.png`)))
      .then(([ink, skin, cloth]) => { Body.sets[sx] = { meta: meta[sx], ink, skin, cloth, mips: new Map() }; race(sx); prep(sx); })))
      .then(() => { Body.ready = true; return true; })
      .catch(e => { console.warn('[corpo]', e.message, '— usando o desenho por código'); return false; });
    return Body._p;
  };
  /** Corpos das origens (tools/racas.py): o desenho do usuário já tem o crânio, as orelhas e a largura de cada uma. As medidas que
   *  no humano são escritas à mão aqui (centro e contorno do crânio, cinto e tanga, presas) vêm medidas no desenho dela. */
  function race(k) {
    const M = Body.sets[k].meta; if (!M.race) return;
    SKULL[k] = M.skull; SKR[k] = M.skr; WAIST[k] = M.waist; FANGS[k] = M.fangs;
  }
  /** Qual corpo desenhar: cada homem usa o desenho da origem dele (o do humano foi trocado pelo novo do usuário); a mulher só tem o desenho
   *  humano. Os corpos de origem já têm a largura e a altura certas: nada de alargar (WX) nem de esticar (BODY.h) por cima. */
  Body.keyOf = pup => {
    const lk = pup.look || {}; if (lk.sex === 'f') return 'f';
    return Body.sets[pup.origin] && pup.origin !== 'm' ? pup.origin : 'humano';
  };
  Body.wxOf = pup => { const S = Body.sets[Body.keyOf(pup)]; return S && S.meta.race ? 1 : WX[pup.origin] || 1; };
  // O PÉ (usuário: "tão bugados, não pisam no chão"). No desenho o pé é um pedaço só com a canela e a sola desce de 10° a 13° até os dedos;
  // como a peça gira com a perna, só a ponta dos dedos chegava ao chão, com o calcanhar no ar, e a sola parava ~3 un. acima da sombra.
  // Agora a peça é cortada no tornozelo (cut = linha do corte e px = a borda de trás dele, em px da célula: girando por ali o calcanhar nunca abre fresta) e o pé gira sozinho: parado, a sola fica
  // deitada; andando, o calcanhar sobe atrás e a ponta sobe na frente. slope = inclinação da sola no desenho (graus); low = da linha do corte
  // até a sola já deitada; ball = do corte até a planta. Medidos no desenho de cada corpo.
  const FOOT = {
    humano: { cut: 137, px: 24, slope: 12, low: 62.1, ball: 66 }, f: { cut: 106, px: 24, slope: 10.6, low: 50.2, ball: 60 }, anao: { cut: 90, px: 23, slope: 11, low: 36.3, ball: 50 },
    elfo: { cut: 138, px: 27, slope: 11.9, low: 65.5, ball: 72 }, orc: { cut: 150, px: 26, slope: 13.4, low: 67.5, ball: 78 },
  };
  const SOLE = 2.2, FLAT = 3 * Math.PI / 180, isLo = n => n === 'legF_lo' || n === 'legB_lo';      // altura da sola (o meio da sombra) e o resto de inclinação que o desenho em 3/4 pede
  /** Esqueleto de repouso em unidades de mundo (sola em y = SOLE, pelve em x=0) e comprimentos/ângulos dos ossos. */
  function prep(sx) {
    const twin = twinLegs(Body.sets[sx]);
    const S = Body.sets[sx], J = S.meta.joints, x0 = J.pelvis[0], H = S.meta.h, r = {};
    const ft = twin && FOOT[sx], lo = S.meta.parts.legF_lo; S.foot = ft ? { cut: ft.cut, px: ft.px, a: FLAT - ft.slope * Math.PI / 180, ball: ft.ball * U } : null;
    const down = ft ? SOLE - (lo.oy + ft.cut + ft.low - H) * U : 0;                              // o corpo inteiro desce até a sola encostar
    for (const s of 'BF') J['pv' + s] = J['pv' + s] || J['sh' + s];                               // corpos sem centro próprio giram o braço pelo ombro mesmo
    for (const n in J) r[n] = { x: (J[n][0] - x0) * U, y: (J[n][1] - H) * U + down };
    const L = (a, b) => Math.hypot(r[b].x - r[a].x, r[b].y - r[a].y), A = (a, b) => Math.atan2(r[b].y - r[a].y, r[b].x - r[a].x);
    r.len = { uaF: L('pvF', 'elF'), laF: L('elF', 'haF'), uaB: L('pvB', 'elB'), laB: L('elB', 'haB'), ulF: L('hipF', 'knF'), llF: L('knF', 'anF'), ulB: L('hipB', 'knB'), llB: L('knB', 'anB') };
    r.ang = { uaF: A('pvF', 'elF'), laF: A('elF', 'haF'), uaB: A('pvB', 'elB'), laB: A('elB', 'haB'), ulF: A('hipF', 'knF'), llF: A('knF', 'anF'), ulB: A('hipB', 'knB'), llB: A('knB', 'anB') };
    // O joelho da perna da frente, no desenho, fica ~13 px atrás da reta quadril-tornozelo; com IK que dobra para a frente isso criava um degrau.
    // Solução: comprimentos efetivos cuja soma é a distância de repouso (perna reta no repouso; as peças giram ~5° para endireitar).
    const eff = (a, b, c) => { const D = Math.hypot(r[c].x - r[a].x, r[c].y - r[a].y), l1 = L(a, b), l2 = L(b, c), k = (D + 0.01) / (l1 + l2); return [l1 * k, l2 * k]; };
    r.eff = { F: eff('hipF', 'knF', 'anF'), B: eff('hipB', 'knB', 'anB') };
    // O rascunho é de FRENTE: cada quadril fica ~8,6 un. para um lado da pelve. De perfil isso prendia a perna de perto na beirada de trás
    // da sunga (usuário: "a perna ainda tá muito pra trás — a posição na pélvis"); no meio da pelve ficou "muito pra frente". Fica na metade
    // do caminho: a perna de perto inteira anda ~4,3 un. para a frente, no terço de trás da sunga. A de longe fica onde está.
    const inB = (r.pelvis.x - r.hipB.x) * 0.5;
    for (const n of ['hipB', 'knB', 'anB']) r[n] = { x: r[n].x + inB, y: r[n].y };
    // Pernas gêmeas (ver twinLegs): o desenho da de perto é o da de longe, com o mesmo comprimento e o mesmo joelho. No repouso o pé de
    // longe fica um pouco à frente do quadril; o de perto fica o mesmo tanto ATRÁS do seu (espelho do ângulo, mesma distância). Assim a
    // base fica equilibrada sob a pelve e a perna continua reta, sem esticar (a primeira tentativa mantinha o pé onde o desenho de frente
    // o punha, longe demais: a perna esticava, o pé ficava na ponta e o joelho da outra dobrava).
    if (twin) r.anB = { x: r.hipB.x - (r.anF.x - r.hipF.x), y: r.anF.y };
    S.rest = r; S.height = H * U;
    // âncoras da cabeça e do peito (frações da altura, de baixo): no humano são as do boneco por código (0,915 e 0,69); o anão tem
    // cabeça grande e pernas curtas, então elas saem do desenho (centro do crânio; o peito na mesma fração entre pescoço e pelve)
    if (S.meta.race) {
      const hm = Body.sets.m && Body.sets.m.meta, Jm = hm ? hm.joints : J, k = ((1 - 0.69) * (hm ? hm.h : H) - Jm.neck[1]) / (Jm.pelvis[1] - Jm.neck[1]);
      S.headF = 1 - (S.meta.parts.head.oy + S.meta.skull[1]) / H; S.chestF = 1 - (J.neck[1] + k * (J.pelvis[1] - J.neck[1])) / H;
    }
  }
  /** As duas pernas iguais (pedido do usuário: "deixe as duas pernas iguais"). O rascunho é de frente: a perna "B" (a de perto) tem o pé
   *  virado para a câmera e a barriga da panturrilha para a frente do corpo — de perfil lia como perna torta. A "F" já é de perfil (pé
   *  apontando para onde ele olha, panturrilha atrás). Copia as células da coxa e da canela "F" para o lugar das "B" nas três camadas (traço,
   *  pele, pano) e aponta as peças "B" para a cópia: o quadril "B" fica na mesma altura do "F" (pernas do mesmo tamanho, os dois pés no chão)
   *  e o joelho e o tornozelo vêm da "F". O equipamento é pintado a partir dessas juntas, então segue a cópia (a de longe continua mais
   *  escura e, no médio, a ocrea só na de perto). Devolve false se as células não couberem (aí fica o desenho antigo). */
  function twinLegs(S) {
    const M = S.meta, P = M.parts, J = M.joints, fu = P.legF_up, fl = P.legF_lo, bu = P.legB_up, bl = P.legB_lo, gap = 5;
    const X0 = Math.min(bu.x, bl.x), Y0 = Math.min(bu.y, bl.y), X1 = Math.max(bu.x + bu.w, bl.x + bl.w), Y1 = Math.max(bu.y + bu.h, bl.y + bl.h);
    const nu = { x: X0, y: Y0, w: fu.w, h: fu.h }, nl = { x: X0 + fu.w + gap, y: Y0, w: fl.w, h: fl.h };
    if (nl.x + nl.w > X1 || Math.max(nu.h, nl.h) > Y1 - Y0) return false;
    // nenhuma outra célula (peças, rostos) pode cair na área que vai ser limpa (só a área exata: no corpo masculino a coxa "F" começa 4 px
    // depois dela, e uma margem a mais fazia o teste recusar e deixar o desenho antigo só no homem)
    const hit = c => c.x < X1 && c.x + c.w > X0 && c.y < Y1 && c.y + c.h > Y0, cells = [];
    for (const n in P) if (n !== 'legB_up' && n !== 'legB_lo') cells.push(P[n]);
    for (const k of ['faces', 'fronts']) for (const n in (M[k] || {})) cells.push(M[k][n]);
    if (cells.some(hit)) return false;
    const [w, h] = M.atlas;
    for (const k of ['ink', 'skin', 'cloth']) {
      const cv = AoB.canvas(w, h), q = cv.getContext('2d'); q.drawImage(S[k], 0, 0); q.clearRect(X0, Y0, X1 - X0, Y1 - Y0);
      q.drawImage(S[k], fu.x, fu.y, fu.w, fu.h, nu.x, nu.y, fu.w, fu.h); q.drawImage(S[k], fl.x, fl.y, fl.w, fl.h, nl.x, nl.y, fl.w, fl.h); S[k] = cv;
    }
    const dx = J.hipB[0] - J.hipF[0];
    nu.ox = fu.ox + dx; nu.oy = fu.oy; nl.ox = fl.ox + dx; nl.oy = fl.oy;
    S.meta = Object.assign({}, M, { parts: Object.assign({}, P, { legB_up: nu, legB_lo: nl }),
      joints: Object.assign({}, J, { hipB: [J.hipB[0], J.hipF[1]], knB: [J.knF[0] + dx, J.knF[1]], anB: [J.anF[0] + dx, J.anF[1]] }) });
    return true;
  }

  // ---------- pintura por herói: pele × sombreado, pano × sombreado, traço por cima ----------
  const cache = new Map();
  // perda do contexto gráfico: os atlas pintados voltam em branco; limpar faz cada lutador repintar o seu no próximo quadro
  AoB.bus.on('gfx-reset', () => cache.clear());
  // sonda: o centro do tronco de TODO atlas guardado é sempre pele ou pano opaco; transparente = pintura perdida (AoB.Gfx).
  // Antes só o atlas mais novo era conferido: se ele tinha sido pintado depois da perda, os mais velhos (o herói, os NPCs da
  // praça) ficavam em branco para sempre — era o que os prints mostravam mesmo depois da primeira correção.
  // (cada nível de tamanho também: o lutador desenha o menor que serve, e é esse que aparece na tela)
  if (AoB.Gfx) AoB.Gfx.probe('corpo', () => { const out = []; for (const e of cache.values()) for (let i = 0; i < e.length; i++) out.push([e[i], e.px / (1 << i), e.py / (1 << i)]); return out; });
  const free = cv => { cv.width = cv.height = 0; };          // devolve a memória de vídeo já (o coletor de lixo demora, e são ~2 MB cada)
  function tinted(S, col, mask, w, h) {
    const k = AoB.canvas(w, h), q = k.getContext('2d');
    q.fillStyle = col; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'multiply'; q.drawImage(mask, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0); return k;
  }
  /** Atlas já pintado. lvl 0 = tamanho cheio; 1 e 2 = metade e um quarto (filtrados uma vez, para o desenho em tela pequena não cintilar).
   *  gear = {kind, tb}: a roupa/armadura é "assada" no atlas, peça por peça, DENTRO da silhueta de cada peça do desenho — por isso ela encaixa em qualquer pose
   *  e não custa nenhum desenho extra por quadro. */
  const gk = p => (p ? p.look + p.t : '-');               // luva/calça/bota na chave do atlas: cada combinação é um atlas pintado
  // lit (só na luta): { side: −1|1 no quadro do boneco, rgb, a }: a luz constante do lugar já vem pintada na beirada de cada peça, sem custo por quadro
  Body.atlas = function (sx, skin, cloth, lvl, gear, lit) {
    const key = sx + skin + cloth + (gear ? gear.kind + gear.tb + gk(gear.hands) + gk(gear.legs) + gk(gear.feet) + (gear.regal ? 'R' : '') : '') + (lit ? '|' + lit.side + lit.rgb + lit.a : ''); let e = cache.get(key);
    if (!e) {
      const S = Body.sets[sx], [w, h] = S.meta.atlas, cv = AoB.canvas(w, h), t = cv.getContext('2d');
      for (const k of [tinted(S, skin, S.skin, w, h), tinted(S, cloth, S.cloth, w, h), gear ? bake(S, sx, gear, cloth) : null]) if (k) { t.drawImage(k, 0, 0); free(k); }
      t.drawImage(S.ink, 0, 0);
      if (lit && lit.a > 0.04) { t.globalAlpha = lit.a; t.globalCompositeOperation = 'screen'; t.drawImage(Body.rim(sx, lit.side, lit.rgb), 0, 0, w, h); t.globalAlpha = 1; t.globalCompositeOperation = 'source-over'; }
      const tp = S.meta.parts.torso; e = [cv]; cv._mip0 = cv; e.px = tp.x + tp.w / 2; e.py = tp.y + tp.h / 2; cache.set(key, e);
      if (cache.size > 20) { const old = cache.keys().next().value; cache.get(old).forEach(free); cache.delete(old); }   // no máximo ~20 atlas pintados (≈2,6 MB cada, com as versões menores)
    }
    while (e.length <= lvl) {
      const prev = e[e.length - 1], cv = AoB.canvas(prev.width / 2, prev.height / 2);
      const t = cv.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(prev, 0, 0, cv.width, cv.height); cv._mip0 = e[0]; e.push(cv);   // _mip0: a versão cheia (olhos de linhagem leem dela)
    }
    return e[lvl];
  };

  // ---------- luz de contorno ----------
  // O Canvas 2D não tem "normal map" (relevo que reage à luz pixel a pixel). O equivalente que cabe aqui: duas máscaras prontas por
  // corpo, a beirada esquerda e a direita de cada peça, na cor da luz. A luz constante (sol, lua, fogo) é pintada uma vez no
  // corpo (Body.atlas, lit); num clarão, enquanto ele dura, é um carimbo por membro do lado que a luz bate (o giro do braço conta). Banda dura e estreita, com o traço do desenho por cima: continua cor chapada, como o rascunho.
  // Meia resolução (a faixa tem ~3 px na tela) e no máximo RIM_MAX guardadas (≈0,5 MB cada).
  const rims = new Map(), RIM_MAX = 14;
  AoB.bus.on('gfx-reset', () => rims.clear());
  const TONES = [[255, 196, 120], [255, 120, 60], [176, 204, 255], [140, 226, 130], [186, 120, 255], [255, 246, 220], [255, 70, 70]], toneOf = new Map();
  /** A cor do clarão cai no tom mais próximo da lista: cada tom novo custa uma pintura, então são poucos e já prontos na segunda vez. */
  function tone(rgb) {
    let v = toneOf.get(rgb); if (v) return v; const p = rgb.split(',').map(Number); let bd = 1e9;
    for (const t of TONES) { const d = (t[0] - p[0]) ** 2 + (t[1] - p[1]) ** 2 + (t[2] - p[2]) ** 2; if (d < bd) { bd = d; v = t.join(); } } if (toneOf.size > 200) toneOf.clear(); toneOf.set(rgb, v); return v;
  }
  const maskOf = (sx, side) => {
    const key = sx + side + 'm'; let cv = rims.get(key); if (cv) return cv;
    const S = Body.sets[sx], [w, h] = S.meta.atlas, W = Math.round(w / 2), H = Math.round(h / 2); cv = AoB.canvas(W, H);
    const t = cv.getContext('2d'), sil = AoB.canvas(W, H), q = sil.getContext('2d'), band = AoB.canvas(W, H), b = band.getContext('2d');
    q.drawImage(S.skin, 0, 0, W, H); q.drawImage(S.cloth, 0, 0, W, H); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, W, H);
    for (const [px, a] of [[9, 0.34], [4.5, 0.66]]) {          // uma faixa larga e fraca e uma estreita e forte
      b.clearRect(0, 0, W, H);
      for (const n of ORDER) {                                   // peça por peça: a vizinha no atlas não pode apagar a beirada desta
        const p = S.meta.parts[n], x = p.x / 2, y = p.y / 2, pw = p.w / 2, ph = p.h / 2; b.save(); b.beginPath(); b.rect(x, y, pw, ph); b.clip();
        b.drawImage(sil, x, y, pw, ph, x, y, pw, ph); b.globalCompositeOperation = 'destination-out'; b.drawImage(sil, x, y, pw, ph, x - side * px, y + px * 0.35, pw, ph); b.restore();
      }
      t.globalAlpha = a; t.drawImage(band, 0, 0);
    }
    t.globalAlpha = 1; t.globalCompositeOperation = 'destination-out'; t.drawImage(S.ink, 0, 0, W, H);   // o traço preto do desenho não acende
    free(sil); free(band); rims.set(key, cv); return cv;
  };
  Body.rim = function (sx, side, rgb) {
    const key = sx + side + rgb; let cv = rims.get(key); if (cv) return cv; const m = maskOf(sx, side);
    cv = AoB.canvas(m.width, m.height); const t = cv.getContext('2d'); t.drawImage(m, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = `rgb(${rgb})`; t.fillRect(0, 0, m.width, m.height);
    if (rims.size >= RIM_MAX) for (const [k, old] of rims) if (!k.endsWith('m')) { free(old); rims.delete(k); break; }      // as máscaras ficam; sai a cor mais antiga
    rims.set(key, cv); return cv;
  };
  /** Carimba a luz de contorno numa peça. L = { dx, dy (de onde a luz vem, no quadro do boneco), a, rgb }. */
  function rimPart(c, S, sx, T, name, L) {
    const t = T[name], lx = (L.dx * Math.cos(t.a) + L.dy * Math.sin(t.a)) * Math.sign(t.sx || 1), a = L.a * Math.min(1, Math.abs(lx) * 1.15); if (a < 0.04) return;
    const cv = Body.rim(sx, lx > 0 ? 1 : -1, tone(L.rgb)), a0 = c.globalAlpha, op = c.globalCompositeOperation;
    c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(U * (t.sx || 1), U * (t.sy || 1)); c.globalAlpha = a0 * a; c.globalCompositeOperation = 'screen';
    cell(c, S, cv, 0.5, t, name); c.restore(); c.globalAlpha = a0; c.globalCompositeOperation = op;
  }

  /** Pinta o corpo de um lutador antes do primeiro desenho (evita um engasgo no primeiro quadro da cena). */
  Body.warm = function (pup) {
    const lk = pup.look || {}, sx = Body.keyOf(pup);
    const eq = pup.equip || {}; Body.atlas(sx, lk.skin || R.SKIN0[pup.origin] || '#d9a679', lk.tint || '#8a3b2e', 2, Body.gearOf(eq, lk), pup.lit);
    if (pup.lit) for (const s of [-1, 1]) Body.rim(sx, s, tone('255,196,120'));                                      // e o contorno do clarão de um golpe comum, dos dois lados
  };

  // ---------- pose → esqueleto ----------
  const ang = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
  /** IK de 2 ossos. Sem folga: no repouso a perna do desenho é praticamente reta, e qualquer folga tirava o pé do chão. dir: lado para onde o joelho/cotovelo dobra. */
  function ik2(ax, ay, tx, ty, l1, l2, dir) {
    let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 0.001; const mx = l1 + l2 - 0.0005, mn = Math.abs(l1 - l2) + 0.0005, c = d > mx ? mx : d < mn ? mn : 0;
    // nem longe nem perto demais: mais perto que a diferença entre os ossos, a conta punha o cotovelo para além do braço (ele saía do corpo, feito um toco)
    if (c) { tx = ax + dx / d * c; ty = ay + dy / d * c; dx = tx - ax; dy = ty - ay; d = c; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { kx: ax + dx * a / d - dy / d * hh * dir, ky: ay + dy * a / d + dx / d * hh * dir, x: tx, y: ty };
  }
  /** Converte os parâmetros de pose (os mesmos do boneco por código: lean, crouch, fx/fy, bx/by, stance, phase, stride…) em posição e giro de cada peça. */
  Body.solve = function (pup, P, sx) {
    const S = Body.sets[sx], r = S.rest, eq = pup.equip, rig = pup._rig || (pup._rig = { T: {} }), T = rig.T, dbg = Body.debugRest;
    const lean = dbg ? 0 : (P.lean - 0.05) * 0.85;
    // As pernas do desenho são retas: qualquer encurtamento vira um joelho bem dobrado. Por isso o "respirar" do idle (crouch ~0,6±0,5) só mexe no tronco;
    // agachar de verdade (guarda, carga) só conta acima de 1,0. O fator (1,1) é o dobro do antigo 0,55 porque antes o quadril das pernas descia
    // essa conta DUAS vezes (ver abaixo): assim o joelho da guarda dobra igual a antes, e agora o tronco desce junto com ele.
    let drop = dbg ? 0 : Math.max(0, P.crouch - 1.0) * 1.1;
    const bob = dbg ? 0 : clamp(P.crouch, 0, 1.2) * 0.5 - 0.3;
    const st = dbg ? 0 : P.stance - 15, sp = dbg ? 0 : Math.sin(P.phase), cp = dbg ? 1 : Math.cos(P.phase), mv = !dbg && P.stride > 0 && P.phase ? 1 : 0, sd = dbg ? 0 : P.stride * PS;
    const ankF = { x: r.anF.x + st * 0.8 + sp * sd, y: r.anF.y - Math.max(0, cp) * 5 * mv }, ankB = { x: r.anB.x - st * 0.8 - sp * sd, y: r.anB.y - Math.max(0, -cp) * 5 * mv };
    // passada: atrás o calcanhar descola e o pé empurra com a ponta; na frente ele chega com o calcanhar. O tornozelo sobe o que o giro pede.
    const roll = s => !mv || !S.foot ? 0 : (s < 0 ? -0.42 * s * s * s : -0.2 * s * s * s) * Math.min(1, P.stride / 13), up = a => S.foot ? (a > 0 ? S.foot.ball : 5) * Math.sin(Math.abs(a)) : 0, roF = roll(sp), roB = roll(-sp);
    ankF.y -= up(roF); ankB.y -= up(roB);
    const eF = r.eff.F, eB = r.eff.B, reachF = eF[0] + eF[1], reachB = eB[0] + eB[1];
    // Respirar: o tronco estica um pouco a partir da pelve (ombros e cabeça sobem juntos) e o peito alarga. Passar o peso de um pé ao outro:
    // a pelve anda de lado com os pés plantados (a IK das pernas acompanha). Os dois são pequenos de propósito — lidos de relance, não como mola.
    const br = dbg ? 0 : clamp(P.breath || 0, 0, 1.2), syT = 1 + br * 0.03, sxT = 1 + br * 0.018, sway = dbg ? 0 : (P.sway || 0);
    const Pv = { x: r.pelvis.x + sway, y: r.pelvis.y + drop + bob };
    const rot = (n, k) => { const a = lean * k, cs = Math.cos(a), sn = Math.sin(a), g = k === 1, dx = (r[n].x - r.pelvis.x) * (g ? sxT : 1), dy = (r[n].y - r.pelvis.y) * (g ? syT : 1); return { x: Pv.x + dx * cs - dy * sn, y: Pv.y + dx * sn + dy * cs }; };       // tronco e quadril giram em torno da pelve
    // Se a passada não alcança, o quadril desce SÓ o que falta (o pé fica plantado em vez de sair do chão com a perna esticada).
    // Corrigido (usuário: "a perna traseira parece quebrada na movimentação, joga a panturrilha pra frente"): antes o quadril das pernas era
    // Pv + drop, mas Pv já tinha o drop — descia em dobro. Com a perna curta demais, a IK empurrava o joelho de trás para a frente enquanto o pé
    // ia para trás. A conta agora parte do quadril de verdade (já inclinado, com o sobe-e-desce): a perna que limita a passada fica reta.
    const need = (hip, a, reach) => a.y - Math.sqrt(Math.max(0, reach * reach - (a.x - hip.x) * (a.x - hip.x))) - hip.y;
    const ext = dbg ? 0 : Math.max(0, need(rot('hipF', 0.5), ankF, reachF), need(rot('hipB', 0.5), ankB, reachB));
    drop += ext; Pv.y += ext;
    // sh* = o ombro (mira das mãos, arma, armadura); pv* = o centro por onde o braço gira (só o humano tem os dois separados, ver build-body.py)
    const SF = rot('shF', 1), SB = rot('shB', 1), PF = rot('pvF', 1), PB = rot('pvB', 1), NK = rot('neck', 1), hipF = rot('hipF', 0.5), hipB = rot('hipB', 0.5);
    // montado (P.sit, pose 'ride'): o pé vai para baixo e à frente do quadril, a 88% do alcance — o joelho dobra para a frente,
    // a coxa deita sobre o flanco e a canela desce reta (os pés do desenho ficam um palmo abaixo da barriga do bicho)
    const sit = dbg ? 0 : clamp(P.sit || 0, 0, 1);
    if (sit > 0) {
      const seat = (hip, a, reach) => { a.x = lerp(a.x, hip.x + reach * 0.36, sit); a.y = lerp(a.y, hip.y + reach * 0.8, sit); };
      seat(hipF, ankF, reachF); seat(hipB, ankB, reachB);
    }
    // Lutador destro olhando para a direita: o braço direito dele (lado ESQUERDO da tela, peças "B") é o de PERTO — segura a arma e passa
    // na frente do tronco; o esquerdo (lado para onde ele olha, peças "F") é o de LONGE — fica atrás do tronco, com escudo/arco ou pendurado.
    // A mão da arma mira o mesmo ponto das poses (definidas a partir do ombro "F"). Como o ombro de perto fica ~25 un. mais longe, o alvo recua
    // só o necessário para o braço não esticar à toa (no máximo 14 un.): na guarda, com a mão alta, quase não recua e a espada não cobre o rosto.
    const t0 = { x: SF.x + (P.fx - 15) * PS + 14, y: SF.y + 24 + (P.fy - 7) * PS }, maxD = (r.len.uaB + r.len.laB) * 0.92, dyW = t0.y - PB.y;
    const back = Math.abs(dyW) < maxD ? clamp(t0.x - PB.x - Math.sqrt(maxD * maxD - dyW * dyW), 0, 14) : 14;
    const fh = dbg ? { x: SB.x + r.haB.x - r.shB.x, y: SB.y + r.haB.y - r.shB.y } : { x: t0.x - back, y: t0.y };
    // braços para o alto (P.up, comemoração): cada mão sobe pelo próprio lado, quase esticada. Mirando o ponto antigo, o antebraço cruzava o rosto.
    const high = dbg ? 0 : clamp(P.up || 0, 0, 1), rB = (r.len.uaB + r.len.laB) * 0.95, rF = (r.len.uaF + r.len.laF) * 0.95;
    if (high > 0) { fh.x = lerp(fh.x, PB.x - rB * 0.24, high); fh.y = lerp(fh.y, PB.y - rB * 0.97, high); }
    // arco: a mão vai até onde a empunhadura está desenhada (gladiator.js recua o arco o mesmo tanto)
    if (!dbg && eq.cls === 'bow' && R.Weapons) fh.x += R.Weapons.gripX(R.Weapons.artOf(pup), eq.wTier | 0) * R.WS / Body.wxOf(pup) * (1 - high);
    const jW = ik2(PB.x, PB.y, fh.x, fh.y, r.len.uaB, r.len.laB, 1);
    // braço de longe: pendurado ao lado do corpo, a menos que segure escudo/arco ou esteja em pose de ação
    // (na luta, quem luta de punhos mantém os dois erguidos na guarda; fora dela o braço fica solto)
    const hang = dbg || (!eq.shield && eq.cls !== 'bow' && !(eq.cls === 'fist' && pup.fight) && (pup.state === 'idle' || pup.state === 'walk' || pup.state === 'hold'));
    let bh = hang ? { x: SF.x + (r.haF.x - r.shF.x) - 1.5 + P.stride * 0.25, y: SF.y + (r.haF.y - r.shF.y) - 1.2 + (dbg ? 0 : Math.sin(pup.t * 2.3 + 1) * 0.9) } : { x: SF.x + (P.bx - 9) * PS + 6, y: SF.y + 26 + (P.by - 11) * PS };
    if (high > 0) { bh.x = lerp(bh.x, PF.x + rF * 0.3, high); bh.y = lerp(bh.y, PF.y - rF * 0.95, high); }
    // armas de duas mãos: a mão de longe vai ao cabo, um palmo à frente da mão da arma, ao longo da haste (P.wa); grip 0..1 mistura com a pose
    const gp = dbg || eq.shield || eq.cls === 'bow' || eq.cls === 'fist' ? 0 : clamp(P.grip || 0, 0, 1);
    if (gp > 0) {
      // Com o martelo no ombro o ponto de sempre (13 un.) caía quase em cima do ombro de longe: a mão escorrega mais para a cabeça da arma,
      // até o braço ter onde dobrar (é a raiz de d² + 2(q·u)d + q² = min², com q = mão da arma − ombro)
      const ux = Math.cos(P.wa) / Body.wxOf(pup), uy = Math.sin(P.wa), qx = fh.x - PF.x, qy = fh.y - PF.y, uu = ux * ux + uy * uy, qu = qx * ux + qy * uy, min = (r.len.uaF + r.len.laF) * 0.4;
      const disc = qu * qu - uu * (qx * qx + qy * qy - min * min), d = clamp(disc > 0 ? (Math.sqrt(disc) - qu) / uu : 13, 13, 30);
      bh = { x: bh.x + (fh.x + ux * d - bh.x) * gp, y: bh.y + (fh.y + uy * d - bh.y) * gp };
    }
    // O cotovelo de longe dobra para baixo. Com a mão atrás do ombro (martelo e machado no ombro) a conta antiga jogava ele para CIMA, e o antebraço
    // aparecia do lado do rosto; e: 0 = mão à frente do ombro, 1 = atrás. No meio do caminho ele passa pela reta, sem estalo.
    // O mesmo com a mão erguida atrás do ombro (preparando o golpe), com ou sem as duas mãos na arma.
    const e = Math.max(gp * clamp((PF.x - bh.x) / 9, 0, 1), clamp((PF.x - bh.x) / 3, 0, 1) * clamp((PF.y - bh.y) / 9, 0, 1)), jO = ik2(PF.x, PF.y, bh.x, bh.y, r.len.uaF, r.len.laF, 1);
    if (e > 0) { const q = ik2(PF.x, PF.y, bh.x, bh.y, r.len.uaF, r.len.laF, -1); jO.kx += (q.kx - jO.kx) * e; jO.ky += (q.ky - jO.ky) * e; }
    const lF = ik2(hipF.x, hipF.y, ankF.x, ankF.y, eF[0], eF[1], -1), lB = ik2(hipB.x, hipB.y, ankB.x, ankB.y, eB[0], eB[1], -1);
    const set = (n, x, y, a) => { const t = T[n] || (T[n] = {}); t.x = x; t.y = y; t.a = a; };
    set('torso', Pv.x, Pv.y, lean); T.torso.sx = sxT; T.torso.sy = syT; set('head', NK.x, NK.y, dbg ? 0 : lean * 0.7 + P.tilt);
    set('armB_up', PB.x, PB.y, ang(PB.x, PB.y, jW.kx, jW.ky) - r.ang.uaB); set('armB_lo', jW.kx, jW.ky, ang(jW.kx, jW.ky, jW.x, jW.y) - r.ang.laB);
    set('armF_up', PF.x, PF.y, ang(PF.x, PF.y, jO.kx, jO.ky) - r.ang.uaF); set('armF_lo', jO.kx, jO.ky, ang(jO.kx, jO.ky, jO.x, jO.y) - r.ang.laF);
    set('legF_up', hipF.x, hipF.y, ang(hipF.x, hipF.y, lF.kx, lF.ky) - r.ang.ulF); set('legF_lo', lF.kx, lF.ky, ang(lF.kx, lF.ky, lF.x, lF.y) - r.ang.llF);
    set('legB_up', hipB.x, hipB.y, ang(hipB.x, hipB.y, lB.kx, lB.ky) - r.ang.ulB); set('legB_lo', lB.kx, lB.ky, ang(lB.kx, lB.ky, lB.x, lB.y) - r.ang.llB);
    if (S.foot) for (const [n, ro] of [['legF_lo', roF], ['legB_lo', roB]]) {                      // o pé: preso à canela na linha do corte, com giro próprio
      const t = T[n], p = S.meta.parts[n], pv = S.meta.joints[PIV[n]], dx = (p.ox + S.foot.px - pv[0]) * U, dy = (p.oy + S.foot.cut - pv[1]) * U, cs = Math.cos(t.a), sn = Math.sin(t.a), f = t.ft || (t.ft = {});
      f.x = t.x + dx * cs - dy * sn; f.y = t.y + dx * sn + dy * cs; f.a = dbg ? t.a : S.foot.a + ro;
    }
    rig.hand = jW; rig.bhand = jO; rig.legF = lF; rig.legB = lB; rig.lean = lean; rig.drop = drop; rig.sh = SB; rig.shB = SF; rig.neck = NK;
    return rig;
  };

  /** Desenha uma peça do atlas na posição/giro calculados. */
  function part(c, S, atlas, lvl, T, name) {
    const t = T[name]; c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(U * (t.sx || 1), U * (t.sy || 1)); cell(c, S, atlas, 1 / (1 << lvl), t, name); c.restore();
  }
  /** Carimba a célula da peça (já no quadro dela). A canela sai em dois pedaços: o pé, com o giro dele, e a canela por cima da emenda. */
  function cell(c, S, img, f, t, name) {
    const p = S.meta.parts[name], pv = S.meta.joints[PIV[name]], x = p.ox - pv[0], y = p.oy - pv[1];
    if (!S.foot || !t.ft || !isLo(name)) { c.drawImage(img, p.x * f, p.y * f, p.w * f, p.h * f, x, y, p.w, p.h); return; }
    const F = S.foot, d = t.ft.a - t.a, o = d > 0 ? 12 : 1, k = F.cut - o;                        // com a ponta para baixo a frente do corte abre: o pé entra 12 px por baixo da canela. Com a ponta para cima ele já entra sozinho, e a sobra espetaria atrás do calcanhar
    c.save(); c.translate(x + F.px, y + F.cut); c.rotate(d); c.drawImage(img, p.x * f, (p.y + k) * f, p.w * f, (p.h - k) * f, -F.px, -o, p.w, p.h - k); c.restore();
    c.drawImage(img, p.x * f, p.y * f, p.w * f, F.cut * f, x, y, p.w, F.cut);
  }
  /** Cotovelo dobrado: o braço vira uma junta redonda, da grossura que ele tem ali. Um disco de pele por baixo fecha o vão que a dobra abre; cada peça
   *  é recortada para não passar do disco (a ponta cortada de uma saía para fora como pele sem contorno e cobria o risco da outra); e o bico do
   *  cotovelo, do lado de fora, é riscado por cima das duas. Perto do ângulo do desenho as peças já casam e nada disto é feito (null). */
  function elbowGeo(g, s) {
    const { T, rig } = g, un = 'arm' + s + '_up', ln = 'arm' + s + '_lo', u = T[un], l = T[ln], h = s === 'B' ? rig.hand : rig.bhand;
    let d = l.a - u.a; d -= Math.round(d / 6.2832) * 6.2832; if (Math.abs(d) < 0.3) return null;
    const M = g.S.meta, J = M.joints, el = 'el' + s, at = (t, pv, p) => { const x = (p[0] - pv[0]) * U, y = (p[1] - pv[1]) * U, cs = Math.cos(t.a), sn = Math.sin(t.a); return [t.x + x * cs - y * sn, t.y + x * sn + y * cs]; };
    const P = [at(u, J[PIV[un]], J[el + 'u0']), at(u, J[PIV[un]], J[el + 'u1']), at(l, J[PIV[ln]], J[el + 'l0']), at(l, J[PIV[ln]], J[el + 'l1'])];
    const out = (px, py) => { const m = Math.hypot(l.x - px, l.y - py) || 1; return [(l.x - px) / m, (l.y - py) / m]; };     // continuação de cada osso para além do cotovelo
    const du = out(u.x, u.y), dl = out(h.x, h.y), k = 11 * M.scale * U;                                                   // as marcas estão a 11 px do desenho da junta
    return {
      x: (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4 + (du[0] + dl[0]) * k / 2, y: (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4 + (du[1] + dl[1]) * k / 2,
      r: (Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]) + Math.hypot(P[2][0] - P[3][0], P[2][1] - P[3][1])) / 4, du, dl,
    };
  }
  const ELBOW_LW = 4.8 * U;
  /** Recorte de uma peça do braço: o lado de cá do cotovelo mais o disco da junta. d = continuação do osso dessa peça. */
  function elbowClip(c, E, d) {
    const [dx, dy] = d, nx = -dy, ny = dx, { x, y } = E, R = 400;
    c.beginPath(); c.moveTo(x + nx * R, y + ny * R); c.lineTo(x + (nx - dx) * R, y + (ny - dy) * R); c.lineTo(x - (nx + dx) * R, y - (ny + dy) * R); c.lineTo(x - nx * R, y - ny * R); c.closePath();
    c.moveTo(x + E.r + ELBOW_LW / 2, y); c.arc(x, y, E.r + ELBOW_LW / 2, 0, 6.2832); c.clip();                            // mesma volta do polígono: a soma dos dois
  }
  /** O bico do cotovelo: o arco de fora, da borda do braço até a borda do antebraço. O meio dele aponta para onde os dois ossos continuam; quanto
   *  mais dobrado o braço, mais comprido (meia volta com o antebraço dobrado todo para trás, onde o lado de "fora" de cada osso sozinho não se decide). */
  function elbowArc(c, E) {
    const [ax, ay] = E.du, [bx, by] = E.dl, m = Math.atan2(ay + by, ax + bx), half = (Math.PI - Math.acos(clamp(ax * bx + ay * by, -1, 1))) / 2 + 0.14;
    c.beginPath(); c.arc(E.x, E.y, E.r, m - half, m + half); c.strokeStyle = INK; c.lineWidth = ELBOW_LW; c.lineCap = 'round'; c.stroke();
  }
  /** Abre um quadro em px da figura que gira junto com a peça: o equipamento desenhado ali acompanha o membro. */
  function frame(c, S, T, name, fn) {
    const t = T[name], pv = S.meta.joints[PIV[name]];
    c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(U * (t.sx || 1), U * (t.sy || 1)); c.translate(-pv[0], -pv[1]); fn(); c.restore();
  }

  // ---------- formas auxiliares (traço fino, como o rascunho) ----------
  function smooth(pts) {
    const n = pts.length, p = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]); p.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } p.closePath(); return p;
  }
  function poly(pts) { const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); p.closePath(); return p; }
  const fpoly = pts => poly(FIT ? pts.map(FIT) : pts), at = p => (FIT ? FIT(p) : p), raw = fn => { const F = FIT, I = INNER, H = HOLE; FIT = INNER = HOLE = null; try { fn(); } finally { FIT = F; INNER = I; HOLE = H; } };      // polígono e ponto que também vão para a cabeça certa (as barbas)
  function fs(c, path, fill, lw) { c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = fill; c.fill(path); c.strokeStyle = INK; c.lineWidth = lw || LWP; c.stroke(path); }
  // ---------- cabelo e barba presos ao desenho ----------
  // Raio do contorno do crânio (borda de FORA do traço) medido no desenho a cada 10°, de -180° (nuca) a 0° (testa); -90° é o topo.
  // Cabelo = esse contorno + uma espessura. Por isso ele assenta na cabeça dos dois corpos (a feminina tem a nuca mais curta,
  // a testa do mesmo tamanho) e a mecha da frente termina em cima do contorno da testa, sem sobrar para fora do rosto.
  const SKR = {
    m: [53.5, 53.8, 55.2, 56.5, 57.2, 56, 55.2, 54.2, 53.8, 52.8, 53.8, 52.5, 51.8, 52, 51.2, 50.8, 50, 51.8, 52.8],
    f: [47, 47.5, 48.8, 49.5, 49.8, 49.8, 49.5, 48.8, 49.8, 48.8, 49.8, 50, 50.8, 51.2, 51.2, 51.8, 51, 51.8, 50.8]
  };
  function onSkull(sx, deg, add) {
    const T = SKR[sx], f = clamp((deg + 180) / 10, 0, T.length - 1), i = Math.min(T.length - 2, Math.floor(f)), r = T[i] + (T[i + 1] - T[i]) * (f - i) + (add || 0) + (LOFT && add > 2 ? loft(deg) * Math.min(1, (add - 2) / 2.5) : 0), a = deg * Math.PI / 180;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  /** Arco do contorno do crânio de d0 a d1 graus, afastado add(t) (t vai de 0 a 1 ao longo do arco). */
  function skullArc(sx, d0, d1, add) {
    const n = Math.max(2, Math.ceil(Math.abs(d1 - d0) / 9)), pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(onSkull(sx, d0 + (d1 - d0) * t, typeof add === 'function' ? add(t) : add || 0)); }
    return pts;
  }
  /** Perfil de espessura ao longo de um arco: valores igualmente espaçados em t (0..1). */
  function ramp(v) { return t => { const f = clamp(t, 0, 1) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(f)); return v[i] + (v[i + 1] - v[i]) * (f - i); }; }
  /** Caminho fechado feito de trechos suaves (Catmull-Rom). Onde um trecho acaba e o próximo começa fica uma quina:
   *  é assim que as pontas das mechas saem afiadas enquanto o resto do contorno fica redondo. */
  function runs(list) {
    if (FIT) list = list.map(pts => pts.map(FIT));
    const p = new Path2D(); p.moveTo(list[0][0][0], list[0][0][1]);
    for (const pts of list) for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i - 1] || pts[i], b = pts[i], q = pts[i + 1], d = pts[i + 2] || q;
      p.bezierCurveTo(b[0] + (q[0] - a[0]) / 6, b[1] + (q[1] - a[1]) / 6, q[0] - (d[0] - b[0]) / 6, q[1] - (d[1] - b[1]) / 6, q[0], q[1]);
    }
    p.closePath(); return p;
  }
  // ---------- cabelo e barba ENCAIXADOS na cabeça (usuário: "as barbas e cabelos estão encaixando mal, tirando a crista") ----------
  // 1. No rascunho o traço grosso é só da silhueta; dentro do rosto as linhas são finas. Com o traço grosso na linha do cabelo e na costeleta, o
  //    cabelo parecia uma touca e a barba uma alça de capacete (a crista não tinha isso: ela fica quase toda fora da cabeça). INNER é tudo o
  //    que está FORA do rosto: ali o contorno é grosso, dentro dele é fino.
  // 2. Os penteados colavam no crânio. LOFT afasta o contorno do cabelo dele, mais no alto do que na testa e na nuca.
  // 3. A barba de cada raça era a do humano esticada numa conta só, e o maxilar do elfo e do orc começa mais para dentro e tem o queixo mais
  //    alto: a quina da frente saía da bochecha e a barba ficava pendurada no ar. FIT leva cada ponto da barba humana ao lugar dele na outra
  //    cabeça, a partir de pontos medidos nos dois desenhos (orelha, maxilar, queixo, bochecha, olho, boca).
  const LOFTS = { 1: 0, 4: 0, 5: 0, 6: 0, 13: 0, 14: 3, 22: 2, 30: 0, 35: 0 };      // as cristas, o raspado e a careca não ganham volume
  const LWI = 2.3; let INNER = null, FIT = null, LOFT = 0, HOLE = null;      // HOLE: o focinho, que recorta a barba (a borda do corte também leva traço)
  const loft = deg => { const u = clamp((-deg - 14) / 150, 0, 1); return LOFT * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1)), 0.8); };
  /** Pontos medidos (quadro do crânio): os mesmos lugares do rosto em cada cabeça. */
  const FACE_PT = {
    humano: [[-40, -2], [-30, -2], [-36, 18], [-35, 37], [-32.5, 50], [-20, 60], [3, 71.5], [29, 70], [33.5, 64], [46, 38], [53, 20], [-21, 30], [2, 34], [-3, 47], [19, 53], [13, 108], [3, 168], [-35, 108], [45, 108]],
    m: [[-46, -1], [-35, -1], [-45, 18], [-45, 37], [-45, 49], [-30, 59.5], [0, 72], [28.5, 71.5], [33, 64], [45, 36], [50, 20], [-26, 30], [0, 35], [-14, 45], [14, 54], [10, 110], [0, 170], [-45, 110], [45, 110]],
    elfo: [[-33, -4], [-23, -4], [-33, 14], [-32, 33], [-32, 43], [-20, 48], [5, 58], [31, 57], [35, 51], [45, 37], [50, 25], [-19, 23], [3, 27], [0, 38], [19, 44], [15, 96], [5, 156], [-34, 96], [46, 96]],
    orc: [[-38, -4], [-27, -4], [-39, 16], [-38, 30], [-34, 46], [-22, 54], [5, 64], [39, 63], [43, 58], [49.5, 42], [50, 26], [-20, 25], [4, 28], [-7, 43], [38, 50], [17, 104], [7, 164], [-36, 104], [50, 104]],
  };
  const JAW = [[52, 6], [50, 20], [45, 36], [33, 64], [28.5, 71.5], [0, 72], [-30, 59.5], [-45, 49], [-45, 37], [-50, 6]];      // o maxilar do humano, por fora do traço
  /** Interpolação lisa que leva cada ponto de A ao seu par em B (placa fina): longe deles vira uma conta simples, então a ponta de uma barba comprida não entorta. */
  function plate(A, B) {
    const n = A.length, N = n + 3, U2 = (dx, dy) => { const r = dx * dx + dy * dy; return r < 1e-6 ? 0 : r * Math.log(r); }, M = Array.from({ length: N }, () => new Float64Array(N + 2));
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] = U2(A[i][0] - A[j][0], A[i][1] - A[j][1]); M[i][i] += 40; M[i][n] = M[n][i] = 1; M[i][n + 1] = M[n + 1][i] = A[i][0]; M[i][n + 2] = M[n + 2][i] = A[i][1]; M[i][N] = B[i][0]; M[i][N + 1] = B[i][1]; }      // +40: não precisa passar cravado em cada ponto, e assim o contorno sai sem calombo
    for (let k = 0; k < N; k++) { let p = k; for (let i = k + 1; i < N; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i; [M[k], M[p]] = [M[p], M[k]]; for (let i = 0; i < N; i++) if (i !== k) { const q = M[i][k] / M[k][k]; if (q) for (let j = k; j < N + 2; j++) M[i][j] -= q * M[k][j]; } }
    const W = M.map((r, i) => [r[N] / r[i], r[N + 1] / r[i]]);
    return ([x, y]) => {
      const cx = clamp(x, -120, 120), cy = clamp(y, -80, 240); let X = W[n][0] + W[n + 1][0] * cx + W[n + 2][0] * cy, Y = W[n][1] + W[n + 1][1] * cx + W[n + 2][1] * cy;
      for (let i = 0; i < n; i++) { const u = U2(cx - A[i][0], cy - A[i][1]); X += W[i][0] * u; Y += W[i][1] * u; } return [X + x - cx, Y + y - cy];
    };
  }
  /** Contorno de toda barba cheia: a costeleta nasce em cunha debaixo do cabelo, desce rente à orelha, passa por cima da boca (bigode) e sobe afinando
   *  pela bochecha de longe, colada na beirada do rosto. Antes ela era cortada reta ali e a quina sobrava para fora. mid = [da bochecha de longe para
   *  baixo, ..., até atrás do maxilar]: só o que muda de uma barba para a outra. */
  Body.fullBeard = function (mid) {
    const m = mid.slice(), z = m.length - 1; m[0] = [[46, 22], [49, 30], [47, 41], [43.5, 51]].concat(m[0]); m[z] = m[z].concat([[-49, 30], [-48.5, 14], [-47, 2]]);
    return runs([[[-47, 2], [-44.5, -5], [-41, -11]], [[-41, -11], [-37.5, 4], [-34, 20], [-28, 33], [-19, 40]], [[-19, 40], [-10, 38.5], [0, 38.5], [10, 40.5], [17, 45], [20, 52]], [[20, 52], [28, 53.5], [35, 48], [41, 37], [46, 22]]].concat(m));
  };
  /** Contorno do focinho e da boca em cada cabeça (quadro do crânio): é só isto que volta por cima da barba. A peça 'fronts' do desenho era um pedaço
   *  grande de pele no humano (abria um buraco na barba) e só as linhas nas outras raças (a barba aparecia dentro do focinho). */
  const SNOUT_PT = {
    humano: [[4, 46], [9, 43], [11, 38], [8, 31], [16, 21], [27, 18], [36, 21], [41, 30], [42, 42], [40, 54], [36, 64], [27, 68], [15, 69], [7, 64], [3, 55]],
    elfo: [[5, 37], [10, 33], [13, 28], [10, 21], [17, 12], [26, 9], [34, 12], [39, 18], [41, 30], [40, 42], [37, 50], [29, 54], [18, 55], [10, 50], [6, 44]],
    orc: [[3, 42], [8, 36], [13, 33], [10, 25], [17, 13], [28, 11], [37, 13], [43, 22], [45, 32], [44, 46], [41, 55], [34, 59], [23, 62], [14, 61], [7, 54], [3, 48]],
    anao: [[5, 46], [10, 43], [12, 38], [9, 31], [17, 21], [28, 18], [37, 21], [42, 30], [43, 42], [41, 54], [37, 64], [28, 68], [16, 69], [8, 64], [4, 55]],
  };
  const snouts = new Map(), snoutOf = sx => { let p = snouts.get(sx); if (!p && SNOUT_PT[sx]) snouts.set(sx, p = runs([SNOUT_PT[sx].concat([SNOUT_PT[sx][0]])])); return p; };
  const stamps = new Map(), HB = { x: -112, y: -118, w: 216, h: 270 };      // carimbos de cabelo e barba; HB = a caixa em volta do crânio que cabe qualquer um deles
  const LIVE_HAIR = new Set([1, 4, 5, 12, 13, 21, 28, 31]), LIVE_BEARD = new Set([1, 9, 10, 12, 13, 14, 15, 16, 19, 20, 21]);
  AoB.bus.on('gfx-reset', () => stamps.clear());
  const fits = new Map(), inners = new Map();
  /** Como levar a barba do humano à cabeça sx (null: é a do humano). O anão é o humano um pouco maior: serve a conta simples do desenho. */
  function fitOf(sx, M) {
    if (sx === 'm' || !M.race) return null; let f = fits.get(sx); if (f) return f;
    if (FACE_PT[sx]) f = plate(FACE_PT.m, FACE_PT[sx]); else { const b = M.beard || [1, 0, 0, 1, 0, 0], k = M.skullK || 1; f = ([x, y]) => [(b[0] * x + b[2] * y + b[4]) / k, (b[1] * x + b[3] * y + b[5]) / k]; }
    fits.set(sx, f); return f;
  }
  /** Tudo o que fica fora do rosto (um retângulo grande com o buraco da cabeça, 3 unidades para dentro do traço). */
  function innerOf(sx, M) {
    let p = inners.get(sx); if (p) return p; const f = fitOf(sx, M) || (q => q), E = sx === 'f' ? 0.94 : 1, head = skullArc(sx, -180, 0, -2.6), jaw = JAW.map(q => { const v = f([q[0] * (E < 1 ? 0.96 : 1), q[1] * (E < 1 ? 0.95 : 1)]), l = Math.hypot(v[0], v[1] - 10) || 1; return [v[0] - v[0] / l * 2.6, v[1] - (v[1] - 10) / l * 2.6]; });
    p = new Path2D(); p.rect(-400, -400, 800, 900); p.moveTo(head[0][0], head[0][1]); for (const q of head.concat(jaw)) p.lineTo(q[0], q[1]); p.closePath(); inners.set(sx, p); return p;
  }
  /** Desenha com o encaixe ligado (e desliga sempre, mesmo se o desenho falhar: elmo, chifre e coroa usam as mesmas funções sem ele). */
  function fitted(sx, M, o, fn) {
    INNER = innerOf(sx, M); FIT = o.lip ? lipOf(sx) : o.beard ? fitOf(sx, M) : TEMPLE[sx] ? templeOf(sx) : null; LOFT = o.loft || 0; HOLE = o.hole || null;
    try { fn(); } finally { INNER = FIT = HOLE = null; LOFT = 0; }
  }
  // A orelha do elfo e do orc nasce mais para a frente: a costeleta e a borda do cabelo chegam para a frente dela (antes caíam em cima da orelha).
  const TEMPLE = { elfo: 10, orc: 7, humano: 8 }, temples = {};
  const templeOf = sx => temples[sx] || (temples[sx] = ([x, y]) => [x + TEMPLE[sx] * clamp((y + 14) / 12, 0, 1) * clamp((x + 62) / 16, 0, 1) * clamp((-8 - x) / 18, 0, 1), y]);
  // Com focinho, o bigode fica embaixo do nariz, na linha da boca do focinho (no lugar de sempre ele sumia atrás do nariz e sobrava meia ponta na bochecha).
  const LIP = { humano: [21, 56], elfo: [21, 44.5], orc: [25, 51.5], anao: [21, 57] }, lips = {};
  const lipOf = sx => lips[sx] || (lips[sx] = ([x, y]) => [LIP[sx][0] + (x - 2) * 0.82, LIP[sx][1] + (y - 45) * 0.86]);

  /** Contorno de cabelo solto, em mechas: da testa (d0) à nuca (d1), n mechas penteadas para trás, cada uma com a ponta por cima do começo da seguinte.
   *  O contorno liso fazia qualquer cabelo parecer capacete; a crista ficava boa justamente porque é toda de mechas. h = altura das pontas. */
  const LOCK_W = [1, 1.35, 0.85, 1.2, 0.9, 1.3, 1], LOCK_H = [0.75, 1.1, 0.7, 1.15, 0.8, 1, 0.65];
  function mane(sx, d0, d1, f, n = 6, h = 4) {
    const w = []; let sum = 0; for (let i = 0; i < n; i++) { w.push(LOCK_W[i % 7]); sum += w[i]; }
    const at = (d, a) => { const v = f((d - d0) / (d1 - d0)); return onSkull(sx, d, v + (a < 0 ? a * Math.min(1, v / 4) : a)); }, out = []; let a = d0;
    for (let i = 0; i < n; i++) {
      const b = i === n - 1 ? d1 : a + (d1 - d0) * w[i] / sum, m = (b - a), H = h * LOCK_H[i % 7], last = i === n - 1;
      if (last) { out.push([at(a, -1.2), at(a + m * 0.35, H * 0.55), at(a + m * 0.7, H * 0.35), at(b, 0)]); break; }
      const tip = at(b + m * 0.1, H * 1.9); out.push([at(a, -1.2), at(a + m * 0.3, H * 0.5), at(a + m * 0.7, H * 0.95), tip], [tip, at(b - m * 0.03, H * 0.7), at(b, -1.2)]); a = b;
    }
    return out;
  }
  /** Sombra do cabelo em mechas (era uma linha reta de cima a baixo): entra em pontas no lado claro, no sentido em que o fio cai. */
  function comb(E) {
    const P = (x, y) => [x * E, y];
    return runs([[P(-2, -100), P(-20, -66), P(-14, -45)], [P(-14, -45), P(-24, -50), P(-31, -47)], [P(-31, -47), P(-27, -36), P(-17, -27)], [P(-17, -27), P(-28, -28), P(-37, -31)],
      [P(-37, -31), P(-35, -20), P(-27, -9)], [P(-27, -9), P(-36, -12), P(-43, -17)], [P(-43, -17), P(-44, -2), P(-39, 14), P(-42, 80)], [P(-42, 80), [-400, 80]], [[-400, 80], [-400, -100]]]);
  }
  /** Brilho em três fios ao longo do alto da cabeça (era uma placa clara, como em metal). k = largura do maior. */
  function gleam(sx, k) {
    const p = new Path2D(); for (const [d0, d1, r, w] of [[-96, -52, -8, 1], [-88, -60, -14.5, 0.62], [-116, -100, -9, 0.55]]) {
      const q = u => Math.sin(Math.PI * u) * k * 0.5 * w; p.addPath(runs([skullArc(sx, d0, d1, u => r + q(u)), skullArc(sx, d1, d0, u => r - q(u))])); }
    return p;
  }
  /** Região à esquerda (atrás) de uma curva: é onde cai a sombra, com a luz vindo do alto e da frente. */
  function behind(cv) { const a = cv[0], z = cv[cv.length - 1]; return runs([cv, [z, [-400, z[1]]], [[-400, z[1]], [-400, a[1]]]]); }
  /** Faixa que acompanha uma curva de 3 pontos; hw(t) dá a meia-largura. */
  function strip(pts, hw) {
    const [a, m, b] = FIT ? pts.map(FIT) : pts, cx = 2 * m[0] - (a[0] + b[0]) / 2, cy = 2 * m[1] - (a[1] + b[1]) / 2, L = [], R = [], n = 12;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * cx + t * t * b[0], y = u * u * a[1] + 2 * u * t * cy + t * t * b[1];
      const dx = 2 * u * (cx - a[0]) + 2 * t * (b[0] - cx), dy = 2 * u * (cy - a[1]) + 2 * t * (b[1] - cy), l = Math.hypot(dx, dy) || 1, w = hw(t);
      L.push([x - dy / l * w, y + dx / l * w]); R.push([x + dy / l * w, y - dx / l * w]);
    }
    return poly(L.concat(R.reverse()));
  }
  /** Traço de pincel (grosso no meio, fino nas pontas), como as linhas de dentro da orelha e da sobrancelha do rascunho. */
  function taper(c, pts, w) { c.fillStyle = INK; c.fill(strip(pts, t => w * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.7))); }
  /** Pintura do rascunho: cor chapada + UMA sombra dura (+ no máximo um brilho), linhas finas por dentro e contorno grosso por cima.
   *  Sem degradê: o desenho do usuário não tem nenhum, e o degradê era o que fazia o cabelo parecer de outro jogo. */
  function cel(c, path, col, o) {
    c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = col; c.fill(path);
    if (o && (o.shadow || o.hi || o.lines)) {
      c.save(); c.clip(path);
      if (o.shadow) { c.fillStyle = shade(col, -0.3); c.fill(o.shadow); }
      if (o.hi) { c.fillStyle = shade(col, 0.24); c.fill(o.hi); }
      if (o.lines) for (const s of o.lines) taper(c, s, o.lw || 2.6);
      c.restore();
    }
    c.strokeStyle = INK; if (HOLE) { c.save(); c.clip(path); c.lineWidth = LWP; c.stroke(HOLE); c.restore(); }
    if (!INNER) { c.lineWidth = LWP; c.stroke(path); return; }
    c.lineWidth = LWI; c.stroke(path); c.save(); c.clip(INNER, 'evenodd'); c.lineWidth = LWP; c.stroke(path); c.restore();
  }
  /** Faixa ao longo de um osso (a→b, em px da figura) entre as frações t0..t1, com meia-largura w0..w1. */
  function band(a, b, t0, t1, w0, w1) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const p0 = [a[0] + dx * t0, a[1] + dy * t0], p1 = [a[0] + dx * t1, a[1] + dy * t1];
    return [[p0[0] + nx * w0, p0[1] + ny * w0], [p1[0] + nx * w1, p1[1] + ny * w1], [p1[0] - nx * w1, p1[1] - ny * w1], [p0[0] - nx * w0, p0[1] - ny * w0]];
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // ---------- roupa e armadura "assadas" no atlas ----------
  // Tudo aqui é pintado em px da figura, na pose de repouso, uma peça por vez, e depois recortado pela silhueta (pele + pano) daquela peça:
  // o couro/metal nunca passa do contorno do membro e não deixa vão. O traço do rascunho (músculos, joelhos) continua por cima, como relevo.
  // Direção: equipamento de gladiador romano, ASSIMÉTRICO e com poucas peças grandes (o que dá personalidade e não polui):
  //   leve   = tanga de gladiador (faixa no quadril + aba na frente) + cinto largo + faixas nos pulsos + sandálias;
  //   médio  = + manica (braço da arma em lâminas) + ombreira + uma caneleira (perna da frente);
  //   pesado = + couraça musculada (o músculo do desenho vira o relevo) + saiote + duas caneleiras.
  // Cada peça no traço do rascunho: cor chapada, UMA sombra dura no lado de trás (a luz vem do alto e da frente, como no cabelo),
  // no máximo um brilho sólido, bordas e lâminas em tinta preta. Sem degradê, rebites, costuras ou listras.
  const BELT = '#5a3d24', BRASS = '#c9a24a';
  const GLOVE = '#7a5533', GLOVE_D = '#4a3322', BOOT = '#523720';     // couros das peças novas: luva e bota
  // a calça é da cor do herói, bem mais escura: um marrom fixo sumia na pele escura; a cor do herói nunca é parecida com pele
  // rolo de rede das costas (arremesso), pintado uma vez: 100×80 com a origem do desenho no ponto (50, 40)
  let _netRoll = null;
  function netRoll() {
    if (_netRoll) return _netRoll;
    const k = AoB.canvas(100, 80), c = k.getContext('2d'); c.translate(50, 40);
    const body = smooth([[-34, -22], [30, -28], [40, 16], [-30, 26]]);
    fs(c, body, '#bfa77a', 4); c.save(); c.clip(body); c.strokeStyle = 'rgba(70,52,30,.8)'; c.lineWidth = 2.4;
    for (let i = -60; i <= 60; i += 13) { c.beginPath(); c.moveTo(i, -40); c.lineTo(i + 40, 40); c.stroke(); c.beginPath(); c.moveTo(i + 40, -40); c.lineTo(i, 40); c.stroke(); }
    c.restore(); fs(c, poly([[-6, -30], [4, -30], [4, 30], [-6, 30]]), '#5a3d24', 3);   // a tira que amarra o rolo
    return (_netRoll = k);
  }
  const trouser = (g, dk) => dk(shade(g.tint, -0.38));
  /** Pteruges: tiras penduradas (saiote). As tiras de metal ficam sobre um forro de couro escuro que aparece nos vãos entre elas:
   *  com a tira chapada (como era), o bronze do nível 0 sumia na pele morena; o vão escuro desenha cada tira em qualquer pele. */
  function pteruges(q, a, b, t0, t1, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, p0 = mix(a, b, t0), p1 = mix(a, b, t1 + 0.04);
    seg(q, a, b, t0, t1 + 0.04, shade(GLOVE_D, -0.1));                             // forro (um pouco mais comprido: a barra de couro sob as pontas)
    q.lineJoin = 'round';
    for (let o = -72; o < 72; o += 24) {                                           // seis tiras; as de trás (lado da sombra) mais escuras
      const u0 = o + 3.5, u1 = o + 20.5, back = o + 12 > 12, c = back ? shade(col, -0.32) : col;
      const P = poly([[p0[0] + nx * u0, p0[1] + ny * u0], [p0[0] + nx * u1, p0[1] + ny * u1], [p1[0] + nx * u1 - dx / L * 4, p1[1] + ny * u1 - dy / L * 4], [p1[0] + nx * u0 - dx / L * 4, p1[1] + ny * u0 - dy / L * 4]]);
      q.fillStyle = c; q.fill(P); q.strokeStyle = INK; q.lineWidth = 2.4; q.stroke(P);
    }
    shine(q, a, b, t0 + 0.05, t1 - 0.08, -30, shade(col, 0.4));
    cut(q, a, b, t1 + 0.04, INK, 3.4);
  }
  /** Fáscias: faixas que enrolam a perna, em diagonais finas (o relevo da calça de gladiador). */
  function fasciae(q, a, b, t0, t1, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; q.strokeStyle = col; q.lineWidth = 2.4; q.lineCap = 'round';
    for (let t = t0; t <= t1; t += 0.12) { const p = [a[0] + dx * t, a[1] + dy * t]; q.beginPath(); q.moveTo(p[0] - nx * 60, p[1] - ny * 60 - 10); q.lineTo(p[0] + nx * 60, p[1] + ny * 60 + 10); q.stroke(); }
  }
  /** Lado de trás de um trecho do osso a→b (a normal à esquerda do osso aponta para as costas nos braços e pernas em repouso e para baixo
   *  no antebraço deitado): de "off" para fora; a silhueta recorta o excesso. */
  function side(q, a, b, t0, t1, off, fill) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, p0 = [a[0] + dx * t0, a[1] + dy * t0], p1 = [a[0] + dx * t1, a[1] + dy * t1];
    q.fillStyle = fill; q.fill(poly([[p0[0] + nx * off, p0[1] + ny * off], [p1[0] + nx * off, p1[1] + ny * off], [p1[0] + nx * 90, p1[1] + ny * 90], [p0[0] + nx * 90, p0[1] + ny * 90]]));
  }
  /** Trecho do osso a→b entre as frações t0..t1, bem mais largo que o membro (a silhueta recorta o excesso). */
  function seg(q, a, b, t0, t1, fill) { q.fillStyle = fill; q.fill(poly(band(a, b, t0, t1, 90, 90))); }
  /** Linha atravessando o membro na fração t do osso. */
  function cut(q, a, b, t, col, lw) { const e = band(a, b, t, t, 90, 90); q.strokeStyle = col; q.lineWidth = lw; q.lineCap = 'butt'; q.beginPath(); q.moveTo(e[0][0], e[0][1]); q.lineTo(e[3][0], e[3][1]); q.stroke(); }
  /** Um brilho fino e sólido a uma distância off do eixo do osso (off negativo = lado da frente, o da luz). */
  function shine(q, a, b, t0, t1, off, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * off, ny = dx / L * off;
    q.strokeStyle = col; q.lineWidth = 3.4; q.lineCap = 'round'; q.beginPath(); q.moveTo(a[0] + dx * t0 + nx, a[1] + dy * t0 + ny); q.lineTo(a[0] + dx * t1 + nx, a[1] + dy * t1 + ny); q.stroke();
  }
  /** Peça de metal em volta de um osso: cor chapada, sombra dura atrás, um brilho na frente, lâminas e bordas em tinta. */
  function plateSeg(q, a, b, t0, t1, col, w, lames, rims) {
    seg(q, a, b, t0, t1, col);
    side(q, a, b, t0, t1, w * 0.28, shade(col, -0.3));
    shine(q, a, b, t0 + (t1 - t0) * 0.14, t1 - (t1 - t0) * 0.14, -w * 0.5, shade(col, 0.45));
    for (const t of lames || []) cut(q, a, b, t, INK, 2.6);
    for (const t of rims || [t0, t1]) cut(q, a, b, t, INK, 3.8);
  }
  /** Grevas (a peça das pernas, metal). Antes eram a MESMA placa lisa da caneleira que a armadura média/pesada já pinta sozinha
   *  (pedido: "as grevas/calça ficam invisíveis nos personagens"): com armadura média ou pesada, comprar grevas não mudava nada no
   *  boneco, e com a leve o bronze do nível 0 sumia na pele morena. Agora a greva tem o desenho dela, que a caneleira não tem:
   *  joelheira em cúpula, forro de couro escuro aparecendo nas bordas (separa o metal da pele em qualquer cor e nível),
   *  crista no meio da canela e duas correias atrás da panturrilha. */
  function greave(q, kn, an, col, dk) {
    const lin = dk(GLOVE_D), back = shade(col, -0.32);
    seg(q, kn, an, -0.02, 0.9, lin);                                               // forro: a faixa escura que sobra embaixo da placa
    seg(q, kn, an, 0.03, 0.84, col); side(q, kn, an, 0.03, 0.84, 8, back);           // placa da canela, sombra dura atrás
    shine(q, kn, an, 0.12, 0.74, -24, shade(col, 0.5));
    const dx = an[0] - kn[0], dy = an[1] - kn[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    q.strokeStyle = INK; q.lineWidth = 2.6; q.lineCap = 'round';                   // crista: o vinco da frente da canela
    q.beginPath(); q.moveTo(kn[0] + dx * 0.1 - nx * 9, kn[1] + dy * 0.1 - ny * 9); q.lineTo(kn[0] + dx * 0.78 - nx * 9, kn[1] + dy * 0.78 - ny * 9); q.stroke();
    for (const t of [0.3, 0.62]) {                                                 // correias de couro atrás da panturrilha (a frente é toda metal)
      const p0 = mix(kn, an, t), p1 = mix(kn, an, t + 0.07);
      const P = poly([[p0[0] + nx * 10, p0[1] + ny * 10], [p1[0] + nx * 10, p1[1] + ny * 10], [p1[0] + nx * 90, p1[1] + ny * 90], [p0[0] + nx * 90, p0[1] + ny * 90]]);
      q.fillStyle = dk(BELT); q.fill(P); q.strokeStyle = INK; q.lineWidth = 2.4; q.stroke(P);
    }
    cut(q, kn, an, 0.03, INK, 3.6); cut(q, kn, an, 0.84, INK, 3.6); cut(q, kn, an, 0.9, INK, 3);
    kneeCop(q, kn, an, col);
  }
  /** Joelheira: cúpula de metal sobre o joelho, um pouco para a frente (o lado da luz). Pintada nas duas peças da perna (coxa e canela),
   *  cada uma recortada pela própria silhueta: a cúpula fica inteira qualquer que seja a peça que desenha por cima. */
  function kneeCop(q, kn, an, col) {
    const dx = an[0] - kn[0], dy = an[1] - kn[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, cx = kn[0] - nx * 6, cy = kn[1] - ny * 6;
    const r = Math.max(24, L * 0.15), ang = Math.atan2(dy, dx);
    q.beginPath(); q.ellipse(cx, cy, r * 1.05, r * 0.92, ang, 0, Math.PI * 2);
    q.fillStyle = col; q.fill(); q.strokeStyle = INK; q.lineWidth = 3.4; q.stroke();
    q.beginPath(); q.ellipse(cx, cy, r * 0.62, r * 0.5, ang, Math.PI * 0.9, Math.PI * 1.45); q.strokeStyle = shade(col, 0.5); q.lineWidth = 3.2; q.stroke();   // brilho da cúpula
  }
  /** Faixa de pano (pulso): cor do herói com borda escura. */
  function wrap(q, a, b, t0, t1, col) { seg(q, a, b, t0, t1, col); cut(q, a, b, t0, INK, 3); cut(q, a, b, t1, INK, 3); }
  const GEAR = {
    torso(q, g) {
      const { J, kind, tb, mt } = g, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis;
      const top = nk[1] + 10, b0 = pv[1] - 34, x0 = sB[0] - 40, x1 = sF[0] + 50;   // a couraça desce até sumir sob o cinto
      if (kind === 'heavy') {                                    // couraça musculada: cor chapada, sombra dura nas costas, um brilho no peito; o relevo é o próprio traço do desenho
        // decote em U com aro de reforço: a pele do pescoço e da clavícula aparece acima dele. Sem isso a couraça lia como pele pintada,
        // porque as bordas dela coincidiam com o contorno do corpo.
        const neck = (dy) => { q.beginPath(); q.moveTo(x0, sB[1] - 8 + dy); q.quadraticCurveTo(nk[0] + 6, nk[1] + 44 + dy, x1, sF[1] - 10 + dy); };
        q.save(); neck(0); q.lineTo(x1, b0 + 2); q.lineTo(x0, b0 + 2); q.closePath(); q.clip();
        q.fillStyle = mt; q.fillRect(x0, top, x1 - x0, b0 - top + 2);
        q.fillStyle = shade(mt, -0.3); q.beginPath(); q.moveTo(x0, top); q.lineTo(sB[0] + 30, top); q.quadraticCurveTo(sB[0] + 16, (top + b0) / 2, sB[0] + 28, b0 + 2); q.lineTo(x0, b0 + 2); q.closePath(); q.fill();
        q.strokeStyle = shade(mt, 0.45); q.lineWidth = 6; q.lineCap = 'round'; q.beginPath(); q.moveTo(sF[0] - 20, sF[1] + 8); q.quadraticCurveTo(sF[0] - 4, sF[1] + 34, sF[0] - 16, sF[1] + 64); q.stroke();
        q.strokeStyle = shade(mt, -0.18); q.lineWidth = 9; neck(5); q.stroke();      // aro
        q.restore();
        q.strokeStyle = INK; q.lineWidth = 4.2; q.lineCap = 'butt'; neck(0); q.stroke();
      }
      // o cinto não é assado: o traço do rascunho (umbigo, borda da sunga) ficaria por cima dele. Ver _waistArt.
    },
  };
  for (const s of ['B', 'F']) {
    const far = s === 'F', dk = c => far ? shade(c, -0.22) : c;                  // F = lado de longe (atrás do tronco), mais escuro
    GEAR['arm' + s + '_up'] = (q, g) => {
      const sh = g.J['sh' + s], el = g.J['el' + s];
      if (!far && g.kind !== 'light') plateSeg(q, sh, el, -0.5, 1.02, g.mt, 30, [0.3, 0.56, 0.82], [1.02]);          // manica no braço da arma (o de perto): lâminas do ombro ao cotovelo
    };
    GEAR['arm' + s + '_lo'] = (q, g) => {
      const el = g.J['el' + s], ha = g.J['ha' + s], H = g.hands;
      if (!far && g.kind !== 'light') plateSeg(q, el, ha, -0.2, H ? 0.5 : 0.74, g.mt, 28, [0.16, 0.45], [H ? 0.5 : 0.74]);   // manica: continua até o pulso
      else if (!H) wrap(q, el, ha, 0.5, 0.72, dk(g.tint));                                                             // faixa de pano no pulso
      if (H) {     // luvas nas DUAS mãos (o lado de longe mais escuro): metal = braçadeira em lâminas + mão de couro escuro; couro = luva até o meio do antebraço
        if (H.look === 'metal') { const col = dk(METAL[H.t]); seg(q, el, ha, 0.86, 1.7, dk(GLOVE_D)); plateSeg(q, el, ha, 0.46, 0.88, col, 28, [0.67], [0.46, 0.88]); }
        else { const col = dk(GLOVE); seg(q, el, ha, 0.5, 1.7, col); side(q, el, ha, 0.5, 1.7, 8, shade(col, -0.3)); cut(q, el, ha, 0.5, INK, 3.6); cut(q, el, ha, 0.62, shade(col, -0.45), 2.4); }
      }
    };
    GEAR['leg' + s + '_up'] = (q, g) => {                      // tanga: o pano cobre o quadril e o alto da coxa, com barra reta (nada de corte cavado)
      const hp = g.J['hip' + s], kn = g.J['kn' + s], t1 = WAIST[g.sx].hem;
      const cl = dk(shade(g.tint, -0.2));
      if (g.legs && g.legs.look === 'leather') { const lc = trouser(g, dk); seg(q, hp, kn, t1, 1.2, lc); side(q, hp, kn, t1, 1.2, 12, shade(lc, -0.3)); fasciae(q, hp, kn, t1 + 0.08, 1.05, shade(lc, -0.42)); }   // calças: do quadril ao joelho
      seg(q, hp, kn, -0.8, t1, cl); side(q, hp, kn, -0.8, t1, 14, shade(cl, -0.26)); cut(q, hp, kn, t1, INK, 3.8);
      if (g.legs && g.legs.look === 'skirt') pteruges(q, hp, kn, t1 - 0.06, 0.62, dk(METAL[g.legs.t]));   // saiote: tiras de metal sobre a coxa
      if (g.legs && g.legs.look === 'metal') kneeCop(q, kn, g.J['an' + s], dk(METAL[g.legs.t]));        // grevas: a joelheira também na peça da coxa
    };
    GEAR['leg' + s + '_lo'] = (q, g) => {
      const kn = g.J['kn' + s], an = g.J['an' + s], Lg = g.legs, F = g.feet;
      // a peça das pernas manda na canela: grevas de metal nas duas, ou a calça de couro até o tornozelo; sem ela, a ocrea da armadura (como antes)
      if (Lg && Lg.look === 'metal') greave(q, kn, an, dk(METAL[Lg.t]), dk);
      else if (Lg && Lg.look === 'leather') { const lc = trouser(g, dk); seg(q, kn, an, -0.3, 0.86, lc); side(q, kn, an, -0.3, 0.86, 10, shade(lc, -0.3)); fasciae(q, kn, an, 0.05, 0.8, shade(lc, -0.42)); cut(q, kn, an, 0.86, INK, 3.2); }
      else if (g.kind === 'heavy' || (g.kind === 'medium' && !far)) plateSeg(q, kn, an, -0.1, 0.8, dk(g.mt), 30);       // ocrea: cobre o joelho e a canela (no médio, só a perna de perto)
      if (F && F.look === 'sandal') {      // sandália de gladiador: tiras cruzadas do tornozelo até o meio da canela (a pele aparece entre elas)
        const col = dk(shade(BOOT, 0.18)); q.lineCap = 'round';
        for (const [lw, c2] of [[8.4, INK], [4.6, col]]) { q.strokeStyle = c2; q.lineWidth = lw; q.beginPath();
          for (let t = 0.52; t < 0.9; t += 0.11) { const a0 = mix(kn, an, t), a1 = mix(kn, an, t + 0.11); q.moveTo(a0[0] - 22, a0[1]); q.lineTo(a1[0] + 22, a1[1]); q.moveTo(a0[0] + 22, a0[1]); q.lineTo(a1[0] - 22, a1[1]); }
          q.stroke(); }
      }
      // Bota = cáliga (a bota-sandália do legionário): cano do meio da canela até o tornozelo e tiras grossas sobre o pé.
      // Pintar o pé inteiro deixava os dedos do desenho aparecendo por cima: lia como pé pintado, não como calçado.
      if (F && F.look !== 'sandal') {
        const col = F.look === 'metal' ? dk(METAL[F.t]) : dk(BOOT);
        seg(q, kn, an, 0.68, 0.97, col); side(q, kn, an, 0.68, 0.97, 9, shade(col, -0.32)); cut(q, kn, an, 0.68, INK, 3.8); cut(q, kn, an, 0.97, INK, 3.4);
        if (F.look === 'metal') { shine(q, kn, an, 0.72, 0.92, -12, shade(col, 0.45)); cut(q, kn, an, 0.82, INK, 2.6); } else cut(q, kn, an, 0.8, shade(col, -0.45), 2.4);
      }
      const a = mix(kn, an, 0.9), b = mix(kn, an, 1.03), st = F ? dk(F.look === 'metal' ? '#4a3322' : shade(BOOT, 0.12)) : far ? '#3b2a1a' : '#6a4a2e', sw = F ? 6.4 : 3.6; q.lineCap = 'round';   // sandália (ou as tiras da cáliga): uma no tornozelo e um X no peito do pé
      for (const [lw, col] of [[sw + 3.4, INK], [sw, st]]) { q.strokeStyle = col; q.lineWidth = lw; q.beginPath(); q.moveTo(a[0] - 24, a[1] - 6); q.lineTo(a[0] + 24, a[1] - 6); q.moveTo(a[0] - 16, a[1] - 4); q.lineTo(b[0] + 18, b[1] + 6); q.moveTo(a[0] + 18, a[1] - 4); q.lineTo(b[0] - 14, b[1] + 6); if (F) { q.moveTo(b[0] - 26, b[1] + 2); q.lineTo(b[0] + 30, b[1] + 4); } q.stroke(); }
    };
  }
  /** Pinta a camada de roupa de todo o atlas (uma vez por visual de herói): cada peça recebe só o que cabe nela, multiplicado pelo sombreado da pele e recortado pela silhueta. */
  /** O que é assado no atlas: armadura (tipo e nível) e as peças de luva, calça e bota. */
  Body.gearOf = (eq, look) => ({ kind: eq.body || 'light', tb: clamp(eq.bodyTier | 0, 0, 4), hands: eq.hands || null, legs: eq.legs || null, feet: eq.feet || null, regal: !!(look && look.regal) });
  function bake(S, sx, gear, tint) {
    const [w, h] = S.meta.atlas, mk = () => AoB.canvas(w, h), { kind, tb } = gear;
    const L = mk(), q = L.getContext('2d'), g = { J: S.meta.joints, sx, kind, tb, mt: METAL[tb], mtd: METAL_D[tb], tint, hands: gear.hands, legs: gear.legs, feet: gear.feet };
    for (const name in S.meta.parts) {
      const fn = GEAR[name], top = gear.regal && R.Regal && R.Regal.GEAR[name]; if (!fn && !top) continue; const p = S.meta.parts[name];   // top: as peças de ouro do chefe, por cima
      q.save(); q.beginPath(); q.rect(p.x, p.y, p.w, p.h); q.clip(); q.translate(p.x - p.ox, p.y - p.oy); q.lineJoin = 'round'; if (fn) fn(q, g); if (top) top(q, g); q.restore();
    }
    const A = mk(); A.getContext('2d').drawImage(L, 0, 0);                  // onde há roupa (multiply pintaria o sombreado também onde não há)
    const sil = mk(), sq = sil.getContext('2d'); sq.drawImage(S.skin, 0, 0); sq.drawImage(S.cloth, 0, 0);
    q.globalCompositeOperation = 'multiply'; q.drawImage(S.skin, 0, 0); q.drawImage(S.cloth, 0, 0);
    q.globalCompositeOperation = 'destination-in'; q.drawImage(A, 0, 0); q.drawImage(sil, 0, 0);
    free(A); free(sil);
    return L;
  }

  /** Chifres de bode (look.horns: o GOAT MARLENIO; equip.horns: o prêmio dele na cabeça do herói). No quadro do crânio: o de longe vai atrás
   *  da cabeça e o de perto por cima do cabelo. Grossos na raiz, dobram para trás e para baixo, com anéis. */
  function drawGoatHorns(c, layer) {
    const back = layer === 'back', ox = back ? 26 : -2, oy = back ? -40 : -34, k = back ? 0.92 : 1; c.save(); c.translate(ox, oy); c.scale(k, k); c.lineJoin = 'round';
    const p = new Path2D('M-15,2 C-20,-38 -46,-66 -84,-60 C-116,-54 -126,-18 -108,8 C-104,14 -98,12 -99,5 C-106,-16 -96,-34 -78,-34 C-56,-34 -36,-16 14,-8 C20,-6 10,8 -15,2 Z');
    c.fillStyle = back ? '#8d6b45' : '#c79a62'; c.fill(p); c.save(); c.clip(p); c.fillStyle = back ? 'rgba(50,28,20,.35)' : 'rgba(96,58,34,.42)'; c.fill(new Path2D('M-30,10 C-40,-22 -62,-40 -84,-38 C-104,-34 -108,-10 -98,14 L-130,14 L-130,-20 C-104,-54 -70,-50 -30,10 Z'));
    c.strokeStyle = 'rgba(60,34,20,.6)'; c.lineWidth = 3; for (const [x0, y0, x1, y1] of [[-20, -30, 4, -12], [-32, -46, -14, -22], [-48, -57, -34, -28], [-66, -62, -56, -34], [-86, -62, -78, -34], [-106, -52, -92, -28], [-120, -32, -100, -16], [-122, -10, -102, -4]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + 5, (y0 + y1) / 2 - 3, x1, y1); c.stroke(); }
    if (!back) { c.strokeStyle = 'rgba(255,236,196,.75)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-24, -34); c.quadraticCurveTo(-46, -60, -82, -55); c.stroke(); } c.restore();
    c.lineWidth = 4.2; c.strokeStyle = INK; c.stroke(p); c.restore();
  }
  R.drawGoatHorns = drawGoatHorns;
  const NECK_CUT = [0, -0.8, 5];                           // centro e meia largura do corte do pescoço, a partir da junta (unidades do boneco)
  R.drawBoneCrown = drawBoneCrown;
  /** Coroa de ossos do Rei da Cova (look.crown === 'osso'), no quadro do crânio, como no esboço aprovado: aro escuro com dois filetes
   *  de ouro e uma pedra verde, torto na cabeça, com dedos de osso de alturas diferentes. Duas camadas: 'back' (os dedos de trás) vai
   *  antes da cabeça e 'front' depois do cabelo, e a crista amarela passa entre as duas. A mesma peça serve na cabeça do boneco, na
   *  cabeça que rola e na coroa que voa (Coroa Bumerangue, src/scenes/combat.js). */
  function drawBoneCrown(c, layer) {
    c.save(); c.translate(0.25, -32.5); c.rotate(-0.18); c.scale(5.93, 5.93); c.lineJoin = 'round';
    const bone = (x, y, len, tilt, col) => {                   // um dedo de osso: haste, dois nós na ponta, sombra de um lado e uma junta
      c.save(); c.translate(x, y); c.rotate(tilt);
      const p = new Path2D(); p.moveTo(-0.95, 0); p.lineTo(-0.95, -len); p.arc(-0.72, -len - 0.25, 1.1, Math.PI * 0.5, Math.PI * 1.75); p.arc(0.72, -len - 0.25, 1.1, Math.PI * 1.25, Math.PI * 0.5); p.lineTo(0.95, -len); p.lineTo(0.95, 0); p.closePath();
      c.fillStyle = col; c.fill(p); c.save(); c.clip(p); c.fillStyle = 'rgba(120,100,70,0.35)'; c.fillRect(0.15, -len - 2, 1.9, len + 2); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(-1, -len * 0.52, 2, 0.35); c.restore();
      c.lineWidth = 0.7; c.strokeStyle = INK; c.stroke(p); c.restore();
    };
    if (layer === 'back') for (const [x, len] of [[-5.5, 4.6], [-1.5, 6.2], [2.8, 5.4]]) bone(x, -2.4, len, x * 0.03, '#c4b796');
    else {
      for (const [x, len] of [[-7, 4.2], [-3.6, 6.4], [0, 8.6], [3.6, 6.0], [7, 4.6]]) bone(x, -2.3 + Math.abs(x) * 0.02, len, x * 0.045, '#e6dcc2');
      const W = 8.6, arc = (y0, yc) => { c.beginPath(); c.moveTo(-W + 0.5, y0); c.quadraticCurveTo(0, yc, W - 0.5, y0); c.stroke(); };
      const band = new Path2D(); band.moveTo(-W, -3.4); band.quadraticCurveTo(0, -2.3, W, -3.4); band.lineTo(W, 0.3); band.quadraticCurveTo(0, 1.7, -W, 0.3); band.closePath();
      c.fillStyle = '#3e3128'; c.fill(band); c.strokeStyle = '#c9a040'; c.lineWidth = 0.7; arc(-2.75, -1.75); arc(-0.15, 1.15);
      c.lineWidth = 0.85; c.strokeStyle = INK; c.stroke(band);
      c.beginPath(); c.ellipse(0, -0.85, 1.25, 1.0, 0, 0, 6.283); c.fillStyle = '#7fbf5a'; c.fill(); c.lineWidth = 0.6; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(-0.55, -1.4, 0.5, 0.4);
    }
    c.restore();
  }

  Object.assign(R.Puppet.prototype, {
    /** Corpo feito do desenho do usuário. Mesma assinatura do _body procedural: o resto do Puppet (poses, ataques, âncoras) não muda. */
    _bodyArt(c, P, B) {
      const eq = this.equip, lk = this.look, o = this.origin, sx = Body.keyOf(this), S = Body.sets[sx], J = S.meta.joints;
      const skin = lk.skin || R.SKIN0[o] || '#d9a679', hair = lk.hair || '#2b1d12', tint = lk.tint || '#8a3b2e', plume = lk.plume || '#b3262c';
      const tb = clamp(eq.bodyTier, 0, 4), mt = METAL[tb], mtd = METAL_D[tb], wmt = METAL[clamp(eq.wTier, 0, 4)];
      const m = c.getTransform ? c.getTransform() : null, dev = m ? Math.hypot(m.a, m.b) * U : 1, lvl = dev >= 0.75 ? 0 : dev >= 0.38 ? 1 : 2;   // px de tela por px do atlas → qual versão filtrada usar
      const atlas = Body.atlas(sx, skin, tint, lvl, Body.gearOf(eq, this.look), this.lit), rig = Body.solve(this, P, sx), T = rig.T, wx = Body.wxOf(this);
      const ctx = { skin, hair, tint, plume, mt, mtd, tb, B, sx, fe: sx === 'f', S, J, rig, T, org: o, kind: eq.body, atlas, lvl, dev };
      // Ordem de profundidade (ver ORDER): perna e braço de LONGE (o esquerdo do lutador) atrás do tronco; perna e braço de PERTO por cima.
      // O escudo, na mão de longe, vem na frente do peito (depois da cabeça), mas atrás do braço da arma.
      c.save(); c.scale(wx, 1);
      // _only/_skip: montado, a perna de longe sai antes do corpo do bicho e o resto depois (src/render/mount.js, puppetPart)
      const only = this._only, skip = this._skip, rim = this.rim && this.rim.a > 0.04 ? this.rim : null;   // rim: a luta diz de onde vem a luz
      const EL = { F: elbowGeo(ctx, 'F'), B: elbowGeo(ctx, 'B') };
      const regal = this.look.regal && R.Regal;           // MARLENIOLTZ: o manto vai atrás de tudo, até das pernas (src/render/regal.js)
      if (regal && !only) regal.cape(this, c, ctx);
      for (const n of ORDER) {
        if ((only && !only.includes(n)) || (skip && skip.includes(n))) continue;
        if (n === 'armF_up') this._backArt(c, ctx);
        if (n === 'torso' && regal) regal.halo(this, c, ctx);
        if (n === 'torso' && this._hairBack) this._hairBack(c, ctx);
        if (n === 'armB_lo') {                                   // a arma passa POR BAIXO da mão que a segura (o punho cobre o cabo)
          const h = rig.hand; c.save(); c.scale(1 / wx, 1);
          if (eq.cls === 'fist') { this._tipLocal = { x: h.x * wx + 6, y: h.y }; this._auraW = null; }   // o punho do desenho já está lá: só guardamos a ponta para faíscas e rastros
          else this._weapon(c, h.x * wx, h.y, P, wmt, shade(wmt, -0.4), skin, rig.bhand.x * wx, rig.bhand.y, rig.sh.x * wx, rig.sh.y);
          c.restore();
        }
        if (n === 'head' && this.headOff) {                      // a cabeça caiu: quem rola é outro desenho (loseHead); aqui fica o corte do pescoço
          c.save(); c.translate(T.head.x, T.head.y); c.rotate(T.head.a || 0); c.beginPath(); c.ellipse(NECK_CUT[0], NECK_CUT[1], NECK_CUT[2], 1.8, 0, 0, 6.283); c.fillStyle = shade(skin, -0.38); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
          c.beginPath(); c.ellipse(NECK_CUT[0], NECK_CUT[1], 2, 1.1, 0, 0, 6.283); c.fillStyle = '#e6dcc2'; c.fill(); c.lineWidth = 0.7; c.stroke(); c.restore(); continue;
        }
        if (n === 'head') { this._boneCrownArt(c, ctx, 'back'); this._hornArt(c, ctx, 'back'); }  // os dedos de trás ficam atrás da cabeça e da crista
        const am = n.startsWith('arm') && n[3], E = am && EL[am], up = E && n.endsWith('up');
        if (up) { c.beginPath(); c.arc(E.x, E.y, E.r, 0, 6.2832); c.fillStyle = shade(am === 'B' && ctx.kind && ctx.kind !== 'light' ? mt : skin, -0.1); c.fill(); }
        if (E) { c.save(); elbowClip(c, E, up ? E.du : E.dl); }
        part(c, S, atlas, lvl, T, n); if (rim && n !== 'head') rimPart(c, S, sx, T, n, rim);
        if (E) { c.restore(); if (!up) elbowArc(c, E); }
        // armas de punho (manoplas, garras...): por cima das DUAS mãos do desenho, logo depois de cada antebraço; sem arma, mão nua
        if ((n === 'armB_lo' || n === 'armF_lo') && eq.cls === 'fist' && eq.wId && R.Weapons && !this.unarmed) {
          const E = eq.ench && AoB.Data.enchants && AoB.Data.enchants[eq.ench];
          const w = R.Weapons.fist(c, eq.wTier, n === 'armB_lo' ? rig.hand : rig.bhand, n === 'armF_lo', E ? { glow: E.glow, id: E.id, t: this.t } : null, eq.holy, eq.bone ? eq.ench || 'praga' : null);
          if (w && n === 'armB_lo') { w.x *= wx; this._auraW = w; }
        }
        if (n === 'torso') this._torsoGear(c, ctx);
        else if (n === 'head') { this._faceArt(c, ctx, 'faces'); if (rim) rimPart(c, S, sx, T, n, rim); if (this.look.mask) this._mask(c, ctx); this._headGear(c, ctx, P); if (this.look.halo) this._halo(c, ctx); if (this.look.leaf) this._leafCrown(c, ctx); if (this.look.shade) this._wisps(c, ctx); if (eq.shield) { const h = rig.bhand; this._shieldArt(c, h.x + 6, h.y - 4, ctx, P); } }
        else if (n === 'armB_up') this._armGear(c, ctx);
      }
      c.restore();
    },

    // ---------- rosto: desenhos do usuário (art/src/rostos), peças do atlas por cima da cabeça sem rosto ----------
    /** Qual rosto: dor ao apanhar, tonto atordoado ou caído, medo na esquiva, com a vida baixa ou diante de um golpe pesado
     *  carregando; bravo no resto. O orc tem o próprio rosto (focinho) e as expressões vêm por cima dele. */
    _faceKey() {
      // golpeando, carregando ou comemorando a cara é sempre brava (a luta pode acabar com um golpe pesado ainda no ar)
      const st = this.state, calm = st === 'swing' || st === 'charge' || st === 'victory';
      const k = (this.dead || st === 'dead' || st === 'stun') ? 'tonto' : st === 'hurt' ? 'dor'
        : (st === 'dodge' || (!calm && (this.dread || this.fear))) ? 'medo' : 'bravo';
      // Focinho: escolha do jogador na criação (look.snout). Corrigido (usuário: "nenhum ser originalmente deve ter o focinho de porco,
      // nem os pelos"): antes todo orc, até NPC e rival, usava o rosto de focinho; agora só quem escolheu, de qualquer origem.
      return this.look.snout ? (k === 'bravo' ? 'orc' : 'orc_' + k) : k;
    },
    /** kind 'faces' = a zona do rosto inteira (logo depois da cabeça); 'fronts' = o que volta por cima da barba (boca; no orc, o focinho). */
    _faceArt(c, ctx, kind, only) {
      const { S, T, atlas, lvl } = ctx, cells = S.meta[kind]; if (!cells) return;
      const fk = this._faceKey(), key = cells[fk] ? fk : 'bravo', p = cells[key]; if (!p) return; const f = 1 / (1 << lvl);
      // olhos de linhagem: a pupila do desenho vira uma brasa (vermelha no vampiro, verde na Natureza, violeta nas Sombras)
      // a vertente vem por cima da linhagem (o Morto-Vivo que veio do Sangue tem olho de carniçal, não de vampiro)
      const lk = this.look, eid = EYE_COL[lk.subEyes] ? lk.subEyes : lk.vamp ? 'vamp' : lk.leaf ? 'leaf' : lk.shade ? 'shade' : EYE_COL[lk.eyes] ? lk.eyes : null;
      // faixa dos olhos: até 34 unidades abaixo do centro do crânio (a boca e os dentes começam em ~36; ver tools/rostos.py EYE_Z)
      const eyeY = (S.meta.race ? S.meta.eyeBand : S.meta.parts.head.oy + SKULL[ctx.sx][1] + 34) - p.oy;      // (mesmo espaço do _headFrame; na origem, medida no desenho)
      const pf = eid ? pupilFace(atlas, p, lvl, EYE_COL[eid], `${kind}|${key}|${eid}`, eyeY) : null;
      frame(c, S, T, 'head', () => {
        if (only) { const M = S.meta, sk = SKULL[ctx.sx], K = M.race ? M.skullK : 1, X = M.parts.head.ox + sk[0], Y = M.parts.head.oy + sk[1]; c.translate(X, Y); c.scale(K, K); c.clip(only); c.scale(1 / K, 1 / K); c.translate(-X, -Y); }
        if (pf) {
          c.drawImage(pf.cv, 0, 0, pf.cv.width, pf.cv.height, p.ox, p.oy, p.w, p.h);
          if (kind === 'faces') { c.fillStyle = EYE_COL[eid][0]; for (const [dx, dy, r] of pf.dots) { c.beginPath(); c.arc(p.ox + dx, p.oy + dy, r * 1.25 + 3, 0, 6.283); c.fill(); } }   // brilho em volta, um por pupila
        } else c.drawImage(atlas, p.x * f, p.y * f, p.w * f, p.h * f, p.ox, p.oy, p.w, p.h);
        if (lk.vamp && !lk.snout) this._fangs(c, S, key, ctx.sx);  // também na volta da boca por cima da barba ('fronts')
      });
    },
    /** Duas presas brancas com contorno, no lábio de cima da boca atual (ver FANGS). Desenhadas no espaço da cabeça, dentro do frame dela. */
    _fangs(c, S, key, sx) {
      const pts = (FANGS[sx] || {})[key], fr = S.meta.fronts && S.meta.fronts[key]; if (!pts || !fr) return;
      c.fillStyle = '#fbf7f2'; c.strokeStyle = '#1a1014'; c.lineWidth = 1.6; c.lineJoin = 'round';
      for (const [x, y] of pts) {
        const hx = fr.ox + x, hy = fr.oy + y;
        c.beginPath(); c.moveTo(hx - FANG_W, hy); c.lineTo(hx + FANG_W, hy); c.lineTo(hx + 0.6, hy + FANG_LEN); c.closePath(); c.fill(); c.stroke();
      }
    },

    /** Coroa de folhas (Natureza): um ramo na testa com folhas alternadas, no traço do rascunho (chapado + contorno). */
    _leafCrown(c, ctx) {
      const { S, T } = ctx, hp = S.meta.parts.head, cx = hp.ox + hp.w * 0.5, cy = hp.oy + 22;
      frame(c, S, T, 'head', () => {
        c.strokeStyle = '#4a3220'; c.lineWidth = 4; c.beginPath(); c.ellipse(cx, cy, 58, 15, -0.08, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (1.08 + i * 0.14), x = cx + Math.cos(a) * 58, y = cy + Math.sin(a) * 15, up = i % 2 ? -1 : 1, r = a + Math.PI / 2 * up;
          c.save(); c.translate(x, y); c.rotate(r * 0.5 - 0.6 * up);
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(9, -9 * up, 22, -3 * up); c.quadraticCurveTo(9, 5 * up, 0, 0);
          c.fillStyle = i % 3 ? '#6dbb5a' : '#9bd46a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.restore();
        }
      });
    },
    /** Fumaça nos ombros (Sombras): três tufos violeta escuros que sobem e somem em ciclo (calculados do tempo, sem alocar). */
    _wisps(c, ctx) {
      const { S, T } = ctx, hp = S.meta.parts.head, cx = hp.ox + hp.w * 0.5, by = hp.oy + hp.h + 10, t = this.t || 0;
      frame(c, S, T, 'head', () => {
        const a0 = c.globalAlpha;
        for (let i = 0; i < 5; i++) {
          const ph = (t * 0.45 + i / 5) % 1, side = i % 2 ? 1 : -1, x = cx + side * (34 + ph * 30) + Math.sin(t * 2 + i) * 6, y = by - ph * 120, r = 10 + ph * 18;
          c.globalAlpha = a0 * (1 - ph) * 0.62; c.fillStyle = i % 2 ? '#6a4a9e' : '#4a2e74'; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
        }
        c.globalAlpha = a0;
      });
    },
    /** Meia-máscara (Vila das Máscaras e o Sem-Rosto): cobre a faixa dos olhos com dois furos onde as pupilas do desenho estão
     *  (achadas no próprio rosto, como as pupilas de linhagem), então o olhar e a expressão continuam aparecendo pelos furos. */
    _mask(c, ctx) {
      const { S, T, atlas, lvl } = ctx, cells = S.meta.faces; if (!cells) return;
      const fk = this._faceKey(), key = cells[fk] ? fk : 'bravo', p = cells[key]; if (!p) return;
      const eyeY = (S.meta.race ? S.meta.eyeBand : S.meta.parts.head.oy + SKULL[ctx.sx][1] + 34) - p.oy;
      const pf = pupilFace(atlas, p, lvl, EYE_COL.vamp, `faces|${key}|vamp`, eyeY); if (!pf || !pf.dots.length) return;
      const M = MASK_ART[this.look.mask] || MASK_ART.lua, ds = pf.dots;
      let x0 = 1e9, x1 = -1e9, ys = 0; for (const [dx, dy] of ds) { x0 = Math.min(x0, dx); x1 = Math.max(x1, dx); ys += dy; }
      const cx = p.ox + (x0 + x1) / 2, cy = p.oy + ys / ds.length, hw = Math.max(26, (x1 - x0) / 2 + 22), hh = 17;
      if (M.full) { frame(c, S, T, 'head', () => this._lightFace(c, M, cx, cy, hw, hh)); return; }
      frame(c, S, T, 'head', () => {
        // orelhas da raposa e chifres do touro saem por trás da borda de cima
        c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3;
        if (M.horns) for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(cx + sd * hw * 0.7, cy - hh * 0.6); c.quadraticCurveTo(cx + sd * (hw + 18), cy - hh * 1.2, cx + sd * (hw + 10), cy - hh * 2.6); c.quadraticCurveTo(cx + sd * (hw + 2), cy - hh * 1.4, cx + sd * hw * 0.45, cy - hh * 0.8); c.closePath(); c.fillStyle = M.horns; c.fill(); c.stroke(); }
        if (M.ears) for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(cx + sd * hw * 0.82, cy - hh * 0.5); c.lineTo(cx + sd * hw * 0.95, cy - hh * 2.1); c.lineTo(cx + sd * hw * 0.35, cy - hh * 0.9); c.closePath(); c.fillStyle = M.c; c.fill(); c.stroke(); }
        c.beginPath();
        c.moveTo(cx - hw, cy - hh * 0.5); c.quadraticCurveTo(cx, cy - hh * 1.5, cx + hw, cy - hh * 0.5);
        c.quadraticCurveTo(cx + hw * 1.04, cy + hh * 0.7, cx + hw * 0.45, cy + hh * 0.9);
        c.quadraticCurveTo(cx + 6, cy + hh * 0.8, cx, cy + hh * 0.3); c.quadraticCurveTo(cx - 6, cy + hh * 0.8, cx - hw * 0.45, cy + hh * 0.9);
        c.quadraticCurveTo(cx - hw * 1.04, cy + hh * 0.7, cx - hw, cy - hh * 0.5); c.closePath();
        for (const [dx, dy, r] of ds) { const ex = p.ox + dx, ey = p.oy + dy, rx = Math.max(9, r * 1.9), ry = Math.max(7, r * 1.45); c.moveTo(ex + rx, ey); c.ellipse(ex, ey, rx, ry, 0, 0, 6.283); }
        c.fillStyle = M.c; c.fill('evenodd'); c.stroke();
        // o desenho de cada máscara: faixa da raposa, bico do corvo, rachaduras do osso, lua pintada
        if (M.stripe) { c.save(); c.clip('evenodd'); c.fillStyle = M.stripe; c.fillRect(cx - hw, cy + hh * 0.15, hw * 2, hh); c.restore(); c.stroke(); }
        if (M.beak) { c.beginPath(); c.moveTo(cx - 9, cy + hh * 0.2); c.quadraticCurveTo(cx + 2, cy + hh * 2.2, cx + 4, cy + hh * 2.6); c.quadraticCurveTo(cx + 8, cy + hh * 1.4, cx + 9, cy + hh * 0.2); c.closePath(); c.fillStyle = M.beak; c.fill(); c.stroke(); }
        if (M.cracks) { c.lineWidth = 1.8; c.beginPath(); c.moveTo(cx - hw * 0.2, cy - hh * 1.0); c.lineTo(cx - hw * 0.05, cy - hh * 0.4); c.lineTo(cx - hw * 0.2, cy - hh * 0.1); c.moveTo(cx + hw * 0.7, cy - hh * 0.3); c.lineTo(cx + hw * 0.55, cy + hh * 0.3); c.stroke(); }
        if (M.dot) { c.fillStyle = M.dot; c.beginPath(); c.arc(cx, cy - hh * 0.75, 4, 0, 6.283); c.fill(); }
      });
    },
    /** O rosto de luz de Seraphiel: raios atrás, uma placa lisa da testa ao queixo, dois olhos em fenda acesos e nada de boca. */
    _lightFace(c, M, cx, cy, hw, hh) {
      const t = this.t || 0, V = R.VigilArt, w = hw * 0.98, top = cy - hh * 1.7, bot = cy + hh * 3.3, mid = (top + bot) / 2, a0 = c.globalAlpha;
      if (V) { c.globalAlpha = a0 * (0.75 + Math.sin(t * 2.2) * 0.12); c.drawImage(V.glow(), cx - w * 2.6, mid - w * 2.6, w * 5.2, w * 5.2); c.globalAlpha = a0; }
      c.lineJoin = 'round'; c.strokeStyle = M.rays; c.lineCap = 'round';
      for (let k = 0; k < 9; k++) { const a = -Math.PI * (1.02 - k * 0.13), r0 = w * 1.05, r1 = w * (1.45 + (k % 2) * 0.28) + Math.sin(t * 3 + k) * 2;
        c.lineWidth = k % 2 ? 4 : 6; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke(); }
      c.lineCap = 'butt'; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx - w, cy - hh * 0.5); c.quadraticCurveTo(cx - w * 0.85, top - 6, cx, top - 6); c.quadraticCurveTo(cx + w * 0.85, top - 6, cx + w, cy - hh * 0.5);
      c.quadraticCurveTo(cx + w * 0.82, cy + hh * 2.4, cx, bot); c.quadraticCurveTo(cx - w * 0.82, cy + hh * 2.4, cx - w, cy - hh * 0.5); c.closePath();
      c.fillStyle = M.c; c.fill(); c.stroke();
      c.strokeStyle = M.rays; c.lineWidth = 2.4; c.beginPath(); c.moveTo(cx, top + 2); c.lineTo(cx, cy - hh * 0.5); c.moveTo(cx - w * 0.6, cy + hh * 1.2); c.quadraticCurveTo(cx - w * 0.2, cy + hh * 2.4, cx, bot - 5); c.moveTo(cx + w * 0.6, cy + hh * 1.2); c.quadraticCurveTo(cx + w * 0.2, cy + hh * 2.4, cx, bot - 5); c.stroke();
      for (const sd of [-1, 1]) { const ex = cx + sd * w * 0.43;          // os olhos: fendas de luz
        c.fillStyle = 'rgba(255,190,60,.45)'; c.beginPath(); c.ellipse(ex, cy, w * 0.34, hh * 0.52, sd * -0.18, 0, 6.283); c.fill();
        c.fillStyle = '#ffffff'; c.strokeStyle = '#a86a10'; c.lineWidth = 2; c.beginPath(); c.ellipse(ex, cy, w * 0.24, hh * 0.24, sd * -0.18, 0, 6.283); c.fill(); c.stroke(); }
    },
    /** Auréola da Vigília: anel dourado acima da cabeça (gira com ela). Dois traços, sem sombra borrada (barato no celular). */
    _halo(c, ctx) {
      const { S, T } = ctx, hp = S.meta.parts.head, cx = hp.ox + hp.w * 0.5, cy = hp.oy - 18, t = (this.t || 0);
      frame(c, S, T, 'head', () => {
        const a0 = c.globalAlpha, pulse = 0.85 + Math.sin(t * 2.4) * 0.15;
        c.globalAlpha = a0 * 0.35 * pulse; c.strokeStyle = '#fff1b0'; c.lineWidth = 12; c.beginPath(); c.ellipse(cx, cy, 46, 12, -0.08, 0, 6.283); c.stroke();
        c.globalAlpha = a0 * pulse; c.strokeStyle = '#f2c94c'; c.lineWidth = 5; c.beginPath(); c.ellipse(cx, cy, 46, 12, -0.08, 0, 6.283); c.stroke();
        c.globalAlpha = a0;
      });
    },

    // ---------- cabeça: cabelo, barba, orelhas, capacete ----------
    /** Quadro do crânio: origem no centro dele, 1 unidade = 1 px do crânio humano. Na cabeça de uma origem, o cabelo e o capacete
     *  crescem com o crânio dela (skullK; o contorno SKR já vem dividido por ele) e a barba vai pela afim medida no desenho (beard),
     *  que leva o maxilar, o queixo e a boca do humano aos dela. */
    _headFrame(c, ctx, fn, fit) {
      const { S, T, sx } = ctx, sk = SKULL[sx], hp = S.meta.parts.head, M = S.meta;
      frame(c, S, T, 'head', () => {
        c.translate(hp.ox + sk[0], hp.oy + sk[1]);
        if (M.race) c.scale(M.skullK, M.skullK);
        if (fit) fitted(sx, M, fit, fn); else fn();
      });
    },
    /** Cabelo e barba parados saem prontos de um carimbo (um por aparência e tamanho na tela), em vez de refazer dezenas de curvas por quadro e por
     *  pessoa. Só fica ao vivo o que balança (LIVE_HAIR, LIVE_BEARD). */
    _headStamp(c, ctx, key, fit, fn) {
      const q = ctx.dev > 1.15 ? 2 : ctx.dev > 0.5 ? 1 : 0.5, M = ctx.S.meta, K = M.race ? M.skullK : 1, id = key + '|' + ctx.sx + '|' + q; let v = stamps.get(id);
      if (v) { stamps.delete(id); stamps.set(id, v); }              // o mais usado vai para o fim da fila
      else {
        const r = K * q, big = AoB.canvas(Math.ceil(HB.w * r), Math.ceil(HB.h * r)), g2 = big.getContext('2d'); g2.scale(r, r); g2.translate(-HB.x, -HB.y); fitted(ctx.sx, M, fit, () => fn(g2));
        // só o pedaço pintado é guardado (a caixa cabe o maior de todos; um corte curto usa um terço dela)
        const W = big.width, H = big.height, px = g2.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (px[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < x0) { x0 = y0 = 0; x1 = y1 = 0; }
        const cv = AoB.canvas(x1 - x0 + 1, y1 - y0 + 1); cv.getContext('2d').drawImage(big, -x0, -y0); v = { cv, x: HB.x + x0 / r, y: HB.y + y0 / r, w: cv.width / r, h: cv.height / r };
        stamps.set(id, v); if (stamps.size > 72) stamps.delete(stamps.keys().next().value);
      }
      this._headFrame(c, ctx, () => c.drawImage(v.cv, v.x, v.y, v.w, v.h));
    },
    _headGear(c, ctx, P) {
      const lk = this.look, eq = this.equip, org = this.origin, helm = eq.head >= 0, hs = lk.hairStyle | 0, bd = lk.beard | 0, fe = ctx.fe;
      const sw = Math.sin(this.t * 3.2) * 5 + P.lean * -20, beard = !fe && (bd > 0 || org === 'anao');
      const drawn = !!ctx.S.meta.race;                                 // orelhas já estão no desenho da origem
      if (!drawn) this._headFrame(c, ctx, () => {
        // orelha das elfas e orcs (o corpo feminino é um só): a mesma curva da orelha desenhada nos corpos masculinos, com a dobra de dentro
        const ear = org === 'elfo' ? [[-38, -6], [-60, -17], [-94, -36], [-80, -4], [-62, 24], [-48, 37], [-39, 31]] : org === 'orc' ? [[-38, -6], [-58, -14], [-84, -26], [-76, 2], [-62, 26], [-48, 38], [-39, 31]] : null;
        if (ear) {
          const [a, b, tip, d, e, g2, h] = ear;
          cel(c, runs([[a, b, tip], [tip, d, e, g2, h], [h, a]]), ctx.skin, { shadow: runs([[[tip[0], tip[1]], [-66, -2], [-52, 14], [-44, 34]], [[-44, 34], [-60, 44]], [[-60, 44], [-110, 0]], [[-110, 0], [tip[0], tip[1]]]]) });
          taper(c, [[tip[0] + 14, tip[1] + 11], [-62, -5], [-47, 3]], 3); taper(c, [[-60, 6], [-52, 12], [-49, 22]], 3);
          if (org === 'orc') { c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(-56, 35, 4.6, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); }
        }
      });
      if (beard) {
        const kd = org === 'anao' ? Math.max(bd, 2) : bd, fit = { beard: true, hole: lk.snout && snoutOf(ctx.sx) };
        if (LIVE_BEARD.has(kd) || (org === 'anao' && kd === 2)) this._headFrame(c, ctx, () => this._beardArt(c, ctx, kd, sw), fit);
        else this._headStamp(c, ctx, `b${kd}|${ctx.hair}|${lk.snout ? 1 : 0}`, fit, g2 => this._beardArt(g2, ctx, kd, 0));
      }
      // A boca do rosto atual (no orc: o focinho, que é do desenho do usuário) volta por cima da barba.
      // Os olhos em "X" de quem cai saíram: o rosto "tonto" desenhado pelo usuário faz esse papel.
      if (beard) { const sn = lk.snout && snoutOf(ctx.sx); this._faceArt(c, ctx, sn ? 'faces' : 'fronts', sn || null); const A = sn && Body.BEARD[org === 'anao' ? Math.max(bd, 2) : bd]; if (A && A.mu) this._headFrame(c, ctx, () => A.mu.call(this, c, ctx, sw), { lip: true }); }
      // o cabelo fica por baixo da coroa de ossos (o Rei tem a crista loira e a coroa vai por cima dela, não no lugar)
      if (!helm) {
        const fit = { loft: LOFTS[hs] === undefined ? 6 : LOFTS[hs] };
        if (LIVE_HAIR.has(hs)) this._headFrame(c, ctx, () => this._hairArt(c, ctx, hs, sw), fit);
        else this._headStamp(c, ctx, `h${hs}|${ctx.hair}|${ctx.plume}|${ctx.skin}|${!fe && Body.cheekBeard(this) ? 1 : 0}`, fit, g2 => this._hairArt(g2, ctx, hs, 0));
      }
      else this._headFrame(c, ctx, () => this._helmArt(c, ctx, clamp(eq.head, 0, 4), sw));
      this._boneCrownArt(c, ctx, 'front'); this._hornArt(c, ctx, 'front');
    },
    /** A cabeça solta ("Perdeu a Cabeça"): a mesma cabeça do corpo, com rosto, barba, cabelo e coroa, com o centro do crânio na origem
     *  (gira em torno dele ao rolar). Devolve false sem a arte carregada: aí quem desenha é a reserva do gladiator.js. */
    _lostHeadArt(c) {
      if (!Body.ready || this.proc) return false;
      const eq = this.equip, lk = this.look, sx = Body.keyOf(this), S = Body.sets[sx], pv = S.meta.joints[PIV.head], hp = S.meta.parts.head, sk = SKULL[sx];
      const skin = lk.skin || R.SKIN0[this.origin] || '#d9a679', hair = lk.hair || '#2b1d12', tint = lk.tint || '#8a3b2e', plume = lk.plume || '#b3262c', tb = clamp(eq.bodyTier, 0, 4);
      const m = c.getTransform ? c.getTransform() : null, dev = m ? Math.hypot(m.a, m.b) * U : 1, lvl = dev >= 0.75 ? 0 : dev >= 0.38 ? 1 : 2;
      const atlas = Body.atlas(sx, skin, tint, lvl, Body.gearOf(eq, this.look), this.lit), T = { head: { x: (pv[0] - hp.ox - sk[0]) * U, y: (pv[1] - hp.oy - sk[1]) * U, a: 0 } };
      const ctx = { skin, hair, tint, plume, mt: METAL[tb], mtd: METAL_D[tb], tb, sx, fe: sx === 'f', S, J: S.meta.joints, T, org: this.origin, kind: eq.body, atlas, lvl, dev };
      this._boneCrownArt(c, ctx, 'back'); part(c, S, atlas, lvl, T, 'head'); this._faceArt(c, ctx, 'faces'); this._headGear(c, ctx, { lean: 0 });
      return true;
    },
    _hornArt(c, ctx, layer) { if (this.look.horns || this.equip.horns) this._headFrame(c, ctx, () => drawGoatHorns(c, layer)); },
    _boneCrownArt(c, ctx, layer) { if (this.look.crown && !this.crownOff && this.equip.head < 0) this._headFrame(c, ctx, () => drawBoneCrown(c, layer)); },
    _hairBack(c, ctx) {                                         // cabelo comprido e rabo de cavalo: caem por trás do tronco, desenhados antes dele
      let hs = this.look.hairStyle | 0;
      const { hair, sx } = ctx, E = ctx.fe ? 0.9 : 1, sw = Math.sin(this.t * 3.2) * 6 + this.pose.lean * -20, X = (x, y) => [x * E, y];
      if (hs >= 6) {                                            // os novos: só os que caem pelas costas; preso no alto (helm: false) some sob o elmo
        const A = Body.HAIR[hs];
        if (A) { if (A.back && !(A.helm === false && this.equip.head >= 0)) this._headFrame(c, ctx, () => A.back.call(this, c, ctx, sw), { loft: 4 }); return; }
        hs = ((AoB.Data.hairStyles || [])[hs] || {}).base | 0;
      }
      if (hs !== 2 && hs !== 3) return;
      this._headFrame(c, ctx, () => {
        if (hs === 2) {                                         // cai atrás da orelha e do pescoço até as costas e termina em três pontas
          const p = runs([[X(-30, -24), onSkull(sx, -160, 9), X(-70 + sw * 0.3, 16), X(-73 + sw, 66), X(-66 + sw * 1.3, 112), X(-58 + sw * 1.4, 134)],
            [X(-58 + sw * 1.4, 134), X(-52 + sw, 116)], [X(-52 + sw, 116), X(-42 + sw * 1.2, 128)], [X(-42 + sw * 1.2, 128), X(-36 + sw * 0.8, 108)],
            [X(-36 + sw * 0.8, 108), X(-30 + sw * 0.6, 118)], [X(-30 + sw * 0.6, 118), X(-26, 84), X(-24, 30), X(-30, -24)]]);
          cel(c, p, hair, { shadow: behind([X(-50, -40), X(-56 + sw * 0.5, 30), X(-54 + sw, 90), X(-50 + sw * 1.3, 150)]), lines: [[X(-60, 24), X(-62 + sw * 0.8, 70), X(-56 + sw * 1.2, 112)], [X(-40, 40), X(-42 + sw * 0.6, 80), X(-40 + sw, 112)]] });
        } else {                                                // rabo de cavalo: nasce do laço na nuca e balança com o passo
          const p = runs([[X(-50, -42), X(-68, -42), X(-86 + sw * 0.5, -28), X(-98 + sw, 4), X(-100 + sw * 1.3, 44), X(-90 + sw * 1.5, 90)],
            [X(-90 + sw * 1.5, 90), X(-84 + sw * 1.1, 52), X(-80 + sw * 0.6, 14), X(-68, -14), X(-52, -22)]]);
          cel(c, p, hair, { shadow: behind([X(-64, -50), X(-88 + sw * 0.6, -14), X(-94 + sw * 1.1, 40), X(-90 + sw * 1.5, 100)]), lines: [[X(-72, -30), X(-88 + sw * 0.8, 4), X(-92 + sw * 1.2, 46)]] });
        }
      });
    },
    /** Cabelo da frente, todo medido a partir do crânio (SKR) e das feições do desenho:
     *  - a franja para em y ≤ -8: a sobrancelha brava começa em y≈0 e é a personalidade do boneco;
     *  - a mecha da frente termina EM CIMA do contorno da testa (o traço do cabelo continua o do crânio);
     *  - atrás, o cabelo assenta sobre a orelha (y≈-2); a costeleta desce na frente dela e para antes do olho (x < -30). */
    _hairArt(c, ctx, hs, sw) {
      if (hs >= 6) { const A = Body.HAIR[hs]; if (A) { A.front.call(this, c, ctx, sw); return; } hs = ((AoB.Data.hairStyles || [])[hs] || {}).base | 0; }
      const { hair, plume, sx } = ctx, E = ctx.fe ? 0.9 : 1, t = this.t, X = (x, y) => [x * E, y];
      const bearded = !ctx.fe && Body.cheekBeard(this);
      const F = onSkull(sx, -22), cap = comb(E);
      // borda de baixo, comum aos penteados curtos: da nuca, por cima da orelha, até a têmpora (com costeleta se não houver barba)
      const lower = (tb) => {
        const B = onSkull(sx, -172, tb), r = [[B, X(-52, -3), X(-46, -1)]];
        if (bearded) r.push([X(-46, -1), X(-40, 3), X(-34, -2)]);  // com barba, a costeleta é a própria barba: o cabelo só encosta nela
        else r.push([X(-46, -1), X(-45, 10), X(-41, 22)], [X(-41, 22), X(-36, 10), X(-34, -2)]);
        return r;
      };
      // franja de três mechas penteadas para a frente; cada ponta é uma quina
      const locks = () => [[X(-34, -2), X(-31, -11), X(-21, -17), X(-9, -19)], [X(-9, -19), X(-3, -14), X(5, -7)], [X(5, -7), X(6, -14), X(9, -20)],
        [X(9, -20), X(17, -14), X(27, -7)], [X(27, -7), X(27, -14), X(30, -21)], [X(30, -21), X(37, -15), X(46, -10)], [X(46, -10), X(49, -15), F]];
      const shine = k => gleam(sx, k);
      if (hs === 4) {                                            // careca: faixa na cor do herói em volta da cabeça, com as pontas do nó soltas atrás
        const K = onSkull(sx, -166, -3);
        for (const [dy, len] of [[-3, 1], [4, 0.8]]) {
          const a = [K[0], K[1] + dy], m = [K[0] - 13 * len + sw * 0.4, K[1] + dy + 4], b = [K[0] - 26 * len + sw, K[1] + dy + 12 + len * 4];
          cel(c, strip([a, m, b], u => 3.4 * (1 - u * 0.45)), plume);
        }
        const band = runs([[[56, -23], [0, -31], [-62, -21]], [[-62, -21], [-62, -9]], [[-62, -9], [0, -20], [58, -12]], [[58, -12], [56, -23]]]);
        const head = poly(skullArc(sx, -186, 6, -4));          // por dentro do traço do crânio: o contorno do desenho fica inteiro por cima das pontas da faixa
        c.save(); c.clip(head); cel(c, band, plume, { shadow: runs([[[-70, -13], [0, -23.5], [70, -15]], [[70, -15], [70, 0]], [[70, 0], [-70, 0]]]) }); c.restore();
        c.fillStyle = plume; c.beginPath(); c.arc(K[0] + 1, K[1], 5.2, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke();
        return;
      }
      if (hs === 1) {                                            // crista: seis espetos jogados para trás, maiores no alto da cabeça
        const L = [14, 24, 30, 30, 24, 16], r = [[F, onSkull(sx, -26, 1), onSkull(sx, -30, 2)]];
        for (let i = 0; i < 6; i++) {
          const a = -30 - 23 * i, b = a - 23, len = L[i] + Math.sin(t * 6 + i) * 1.2, tip = onSkull(sx, a - 25, 2 + len);
          r.push([onSkull(sx, a, 2), onSkull(sx, a - 9, 2 + len * 0.58), tip], [tip, onSkull(sx, b + 1, 2 + len * 0.42), onSkull(sx, b, 2)]);
        }
        r.push([onSkull(sx, -168, 2), onSkull(sx, -172, 4)]);
        const lw = lower(4); lw[0][0] = onSkull(sx, -172, 4);
        const p = runs(r.concat(lw, locks()));
        const sp = (i, k) => onSkull(sx, -30 - 23 * i - 4 - 16 * k, L[i] * k);
        cel(c, p, hair, { shadow: cap, lines: [[sp(2, 0.05), sp(2, 0.4), sp(2, 0.75)], [sp(3, 0.05), sp(3, 0.4), sp(3, 0.75)]] });
        return;
      }
      if (hs === 5) {                                            // chamas: moicano de cinco línguas de fogo sobre o meio da cabeça; os lados ficam raspados
        const L = [20, 32, 42, 34, 22], r = [[onSkull(sx, -40, -7), onSkull(sx, -40, 1)]], inner = [];
        for (let i = 0; i < 5; i++) {
          const a = -40 - 23 * i, b = a - 23, len = L[i] + Math.sin(t * 7 + i * 1.7) * 2.5, tip = onSkull(sx, a - 32, len);
          r.push([onSkull(sx, a, 1), onSkull(sx, a - 12, len * 0.55), tip], [tip, onSkull(sx, b - 6, len * 0.4), onSkull(sx, b, 1)]);
          inner.push(runs([[onSkull(sx, a - 6, 0), onSkull(sx, a - 13, len * 0.4), onSkull(sx, a - 26, len * 0.68)], [onSkull(sx, a - 26, len * 0.68), onSkull(sx, b - 2, len * 0.22), onSkull(sx, b + 2, 0)]]));
        }
        r.push([onSkull(sx, -155, 1), onSkull(sx, -155, -7)], skullArc(sx, -155, -40, -7));
        const p = runs(r), hi = new Path2D(); inner.forEach(q => hi.addPath(q));
        cel(c, p, hair, { shadow: behind([[-20, -120], [-36, -60], [-40, -30]]), hi });
        return;
      }
      if (hs === 2) {                                            // comprido: cobre a orelha e desce até o maxilar; o resto cai por trás (ver _hairBack)
        const p = runs([...mane(sx, -22, -172, ramp([0, 5, 8, 9, 10, 10]), 6, 4), [onSkull(sx, -172, 10), X(-66, 8), X(-65, 34), X(-60, 54)],
          [X(-60, 54), X(-54, 44)], [X(-54, 44), X(-47, 58)], [X(-47, 58), X(-41, 46), X(-36, 28), X(-34, 8), X(-34, -2)]].concat(locks()));
        cel(c, p, hair, { shadow: cap, hi: shine(4), lines: [[[-18, -44], [-4, -34], [2, -22]], [[6, -50], [20, -42], [26, -28]], [X(-52, -2), X(-54, 22), X(-50, 44)]] });
        return;
      }
      if (hs === 3) {                                            // rabo de cavalo: puxado para trás, sem franja, preso por um laço na nuca
        const p = runs([skullArc(sx, -22, -172, ramp([0, 3, 4, 4.5, 4.5, 4]))].concat(lower(4), [[X(-34, -2), X(-30, -10), [-14, -17], [12, -21], [30, -21], F]]));
        cel(c, p, hair, { shadow: cap, hi: shine(2.6), lines: [[[34, -30], [10, -42], [-16, -42]], [[22, -22], [0, -30], [-26, -28]]] });
        const k = onSkull(sx, -152, 3); c.save(); c.translate(k[0], k[1]); c.rotate(-0.45);
        const tie = new Path2D(); tie.roundRect ? tie.roundRect(-5, -7.5, 10, 15, 3) : tie.rect(-5, -7.5, 10, 15);
        cel(c, tie, plume); c.restore();
        return;
      }
      // curto: calota rente ao crânio, franja de três mechas e costeleta
      const p = runs([...mane(sx, -22, -172, ramp([0, 5, 7, 7.5, 7, 5]), 6, 5)].concat(lower(5), locks()));
      cel(c, p, hair, { shadow: cap, hi: shine(4), lines: [[[-18, -44], [-4, -34], [2, -22]], [[6, -50], [20, -42], [26, -28]]] });
    },
    /** Barba presa ao maxilar medido no desenho (crânio masculino): boca de (-14,44) a (14,53); olho de perto termina em y≈34;
     *  maxilar da orelha (-46,45) ao queixo (20,71); frente do rosto em x≈42..46 (y 15..43). A barba acompanha essas linhas com
     *  poucas unidades de volume e nunca passa por cima dos olhos; a boca do rosto atual volta por cima (_faceArt 'fronts'). */
    _beardArt(c, ctx, kind, sw) {
      const lk = this.look;
      if (kind !== 2) { const A = Body.BEARD[kind]; if (A) { if (A.draw) A.draw.call(this, c, ctx, sw); if (A.mu && !lk.snout) A.mu.call(this, c, ctx, sw); return; } kind = ((AoB.Data.beards || [])[kind] || {}).base | 0; if (!kind) return; }
      const { hair } = ctx, dw = this.origin === 'anao', long = dw && kind >= 2;
      const s1 = sw * 0.2, s2 = sw * 0.35;
      const out = long ? [[46, 64], [45, 87], [37 + s1, 113], [20 + s2, 150]] : [[42, 61], [37, 71], [29, 79], [18, 83], [8, 82]];
      const back = long ? [[20 + s2, 150], [6 + s1, 116], [-10, 94], [-26, 77], [-40, 62], [-49, 47]] : [[8, 82], [-6, 78], [-20, 71.5], [-34, 63], [-45, 54], [-49, 47]];
      const p = Body.fullBeard([out, back]);
      const lines = [[[-41, 8], [-39, 26], [-32, 42]], [[-20, 52], [-14, 62], [-6, 72]], [[12, 56], [16, 66], [18, 76]], [[36, 52], [33, 62], [26, 71]]];
      if (long) lines.push([[24, 90], [26 + s1, 110], [22 + s2, 136]], [[4, 90], [8 + s1, 106], [10 + s2, 128]]);
      const shadow = long ? fpoly([[-70, 24], [-36, 54], [-10, 66], [2, 84], [12 + s2, 156], [-70, 160]]) : runs([[[-70, 26], [-36, 52], [-10, 64], [14, 68], [34, 62], [56, 50]], [[56, 50], [56, 120]], [[56, 120], [-70, 120]]]);
      cel(c, p, hair, { shadow, lines, lw: 2.4 });
      if (long) {                                                // presilha de ouro do anão: um anel em volta da ponta da barba
        const cl = runs([[[1 + s1, 108], [20 + s1, 111], [40 + s1, 108]], [[40 + s1, 108], [35 + s1, 127]], [[35 + s1, 127], [20 + s1, 129], [6 + s1, 127]], [[6 + s1, 127], [1 + s1, 108]]]);
        cel(c, cl, '#e6bf5a', { shadow: fpoly([[-10, 120], [60, 120], [60, 140], [-10, 140]]), lines: [[[6 + s1, 117], [20 + s1, 119.5], [37 + s1, 117]]], lw: 1.8 });
      }
    },
    /** Capacete ABERTO, assentado no contorno medido do crânio (SKR), no traço do rascunho (cor chapada, uma sombra dura, um brilho, tinta preta):
     *  a borda da frente fica acima das sobrancelhas (y ≤ -8) e só desce atrás do olho, sobre a orelha. Os olhos bravos do desenho são a
     *  personalidade do boneco: nenhum nível pode cobri-los. Um nível = uma silhueta nova (gorro de couro → galea com botão → crista curta →
     *  barbatana de murmilão → penacho imperial), não mais enfeites na mesma forma. */
    _helmArt(c, ctx, t, sw) {
      const m = t === 0 ? '#8a6038' : METAL[t], { plume, sx } = ctx, E = ctx.fe ? 0.9 : 1, X = (x, y) => [x * E, y], gold = t === 4;
      const nape = t >= 1 ? (t >= 3 ? 14 : 8) : 0, back = behind([[-2, -130], [-24, -56], [-30, -20], [-34, 10], [-40, 70]]);
      const bristle = (as, r0, r1, bend) => as.map(a => [onSkull(sx, a, r0), onSkull(sx, a - bend * 0.5, (r0 + r1) / 2), onSkull(sx, a - bend, r1)]);
      // crista de crina atrás da calota (a base fica escondida sob ela)
      if (t === 2) {                                             // leque curto e reto
        const p = runs([skullArc(sx, -58, -134, 3), [onSkull(sx, -134, 3), onSkull(sx, -137, 21)], skullArc(sx, -137, -58, u => 21 + 5 * Math.sin(Math.PI * u)), [onSkull(sx, -58, 21), onSkull(sx, -58, 3)]]);
        cel(c, p, plume, { shadow: back, lines: bristle([-74, -90, -106, -122], 8, 22, 2), lw: 2.4 });
      } else if (t === 3) {                                      // barbatana de murmilão: baixa na testa, alta e jogada para trás na nuca
        const k = sw * 0.3, p = runs([[onSkull(sx, -50, 3), onSkull(sx, -62, 22), onSkull(sx, -90, 40), onSkull(sx, -122, 47), onSkull(sx, -150, 38), (q => [q[0] + k, q[1]])(onSkull(sx, -174, 22))],
          [(q => [q[0] + k, q[1]])(onSkull(sx, -174, 22)), onSkull(sx, -166, 3)], skullArc(sx, -166, -50, 3)]);
        cel(c, p, plume, { shadow: back, lines: bristle([-78, -102, -126, -150], 9, 34, 6), lw: 2.4 });
      } else if (t === 4) {                                      // penacho alto de crina que cai para trás e balança
        const k = sw * 0.45, p = runs([[onSkull(sx, -68, 4), onSkull(sx, -72, 40), onSkull(sx, -88, 66), onSkull(sx, -110, 72), onSkull(sx, -132, 62), (q => [q[0] + k, q[1]])(onSkull(sx, -152, 40))],
          [(q => [q[0] + k, q[1]])(onSkull(sx, -152, 40)), onSkull(sx, -138, 14), onSkull(sx, -128, 4)], skullArc(sx, -128, -68, 4)]);
        cel(c, p, plume, { shadow: back, lines: bristle([-82, -100, -118], 12, 58, 14), lw: 2.4 });
      }
      // calota: casca rente ao crânio; a borda da testa é uma reta acima das sobrancelhas; atrás desce sobre a orelha e abre na nuca (galea)
      const F = onSkull(sx, -12, 4), cap = runs([skullArc(sx, -12, -176, ramp([4, 6, 7, 7, 6.5, 6])), [onSkull(sx, -176, 6), X(-64 - nape, 22 + nape * 0.4)],
        [X(-64 - nape, 22 + nape * 0.4), X(-60 - nape * 0.7, 32 + nape * 0.4), X(-48, 30)], [X(-48, 30), X(-38, 24), X(-34, 8), X(-32, -8)], [X(-32, -8), F]]);
      const hi = poly(skullArc(sx, -118, -52, u => -1 + 4.5 * Math.sin(Math.PI * u)).concat(skullArc(sx, -52, -118, u => -1 - 0.8 * Math.sin(Math.PI * u))));
      cel(c, cap, m, { shadow: back, hi, lines: t >= 3 ? [[X(-28, -18), [-4, -44], [34, -24]]] : null, lw: 2.8 });
      // faixa da testa: no gorro, pano na cor do herói; no metal, um reforço (dourado no imperial). Recortada pela calota: nunca passa dela.
      const band = poly([X(-34, -7.5), [56, -10.6], [54, -22], X(-32, -18)]);
      c.save(); c.clip(cap); cel(c, band, t === 0 ? ctx.tint : gold ? '#e6bf5a' : shade(m, -0.12)); c.restore();
      if (t === 1) { const k = onSkull(sx, -96, 10); c.fillStyle = m; c.beginPath(); c.arc(k[0], k[1], 6.5, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); }   // botão no topo
      if (gold) cel(c, poly([onSkull(sx, -72, 5), onSkull(sx, -73, 13), onSkull(sx, -124, 13), onSkull(sx, -125, 5)]), '#e6bf5a');                                            // suporte dourado do penacho
    },

    // ---------- tronco ----------
    /** Só o que se mexe ou passa do contorno: o saiote da armadura pesada (balança sobre as coxas) e a faixa de campeão. O resto está no atlas (ver bake). */
    _torsoGear(c, ctx) {
      const { S, T, J, tint, kind } = ctx, sB = J.shB, sF = J.shF, nk = J.neck, pv = J.pelvis, hB = J.hipB, hF = J.hipF;
      frame(c, S, T, 'torso', () => {
        if (this.look.robe) { this._robeArt(c, ctx); return; }          // morador do Céu: túnica no lugar da tanga e do cinto
        if (this.look.regal && R.Regal) { R.Regal.torso(this, c, ctx); return; }      // o traje de MARLENIOLTZ no lugar da tanga
        if (kind !== 'heavy') this._panelArt(c, ctx);
        if (kind === 'heavy') {                                  // saiote de pano na cor do herói: uma forma só, barra reta e duas dobras
          const y0 = pv[1] - 12, len = 64, sw = Math.sin(this.t * 3 + this.x * 0.03) * 3 - this.pose.lean * 30, xa = hB[0] - 16, xb = hF[0] + 16;
          const p = new Path2D(); p.moveTo(xa, y0); p.lineTo(xb, y0); p.lineTo(xb + 12 + sw, y0 + len); p.quadraticCurveTo((xa + xb) / 2 + sw, y0 + len + 8, xa - 12 + sw, y0 + len); p.closePath();
          const folds = [0.36, 0.66].map(f => { const x = xa + (xb - xa) * f, x1 = x + (f - 0.5) * 16 + sw * 0.8; return [[x, y0 + 8], [(x + x1) / 2, y0 + len / 2], [x1, y0 + len - 12]]; });
          cel(c, p, tint, { shadow: behind([[xa + (xb - xa) * 0.3, y0 - 10], [xa + (xb - xa) * 0.26 + sw * 0.6, y0 + len / 2], [xa + (xb - xa) * 0.22 + sw, y0 + len + 20]]), lines: folds, lw: 2.6 });
          c.save(); c.clip(p); c.strokeStyle = shade(tint, -0.45); c.lineWidth = 8; c.beginPath(); c.moveTo(xa - 14 + sw, y0 + len - 3); c.quadraticCurveTo((xa + xb) / 2 + sw, y0 + len + 5, xb + 14 + sw, y0 + len - 3); c.stroke(); c.restore();   // barra mais escura
          c.strokeStyle = INK; c.lineWidth = LWP; c.stroke(p);
          // ptérugos: tiras de couro penduradas do cinto sobre o saiote, o que se reconhece de longe como armadura romana
          const [, , br, bl] = WAIST[ctx.sx].belt, n = 5;
          for (let i = 0; i < n; i++) {
            const a = mix(bl, br, (i + 0.1) / n), b = mix(bl, br, (i + 0.9) / n), L = 30 + (i % 2) * 5, k = sw * (0.5 + i * 0.1), mid = [(a[0] + b[0]) / 2 + k, Math.max(a[1], b[1]) + L + 4];
            const tab = runs([[a, b], [b, [b[0] + k, b[1] + L]], [[b[0] + k, b[1] + L], mid, [a[0] + k, a[1] + L]], [[a[0] + k, a[1] + L], a]]);
            cel(c, tab, shade(BELT, 0.14), { shadow: poly([[a[0] - 30, a[1] + L * 0.6], [b[0] + 30, b[1] + L * 0.6], [b[0] + 30, b[1] + L + 30], [a[0] - 30, a[1] + L + 30]]) });
          }
        }
        this._beltArt(c, ctx);
        if (this.champion) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(sB[0] + 6, sB[1] + 10); c.quadraticCurveTo(nk[0], nk[1] + 4, sF[0] - 6, sF[1] + 6); c.stroke(); }
      });
    },
    /** Túnica comprida com manto (look.robe = { c: pano, m: manto, g: barra }): a roupa de quem mora na cidade do Céu. Vai dos ombros ao tornozelo e
     *  acompanha as juntas do corpo, então serve em toda origem; andando, a barra abre com o passo. Os braços passam por fora dela. */
    _robeArt(c, ctx) {
      const { J } = ctx, R0 = this.look.robe, sB = J.shB, sF = J.shF, nk = J.neck, hB = J.hipB, hF = J.hipF, sw = Math.sin(this.t * 1.6 + this.x * 0.03) * 3 - this.pose.lean * 30;
      // a barra vai de um pé ao outro, e o joelho dobrado empurra o pano: a perna nunca sai de dentro. (O quadro daqui é o do tronco, que inclina
      // com o passo; por isso as juntas das pernas são trazidas para ele antes de medir.)
      const { legF: lF, legB: lB } = ctx.rig, tt = ctx.T.torso, cs = Math.cos(tt.a), sn = Math.sin(tt.a), loc = (x, y) => [((x - tt.x) * cs + (y - tt.y) * sn) / U + J.pelvis[0], ((y - tt.y) * cs - (x - tt.x) * sn) / U + J.pelvis[1]];
      const f1 = loc(lF.x, lF.y), f2 = loc(lB.x, lB.y), k1 = loc(lF.kx, lF.ky), k2 = loc(lB.kx, lB.ky), L0 = f1[0] < f2[0] ? f1 : f2, L1 = L0 === f1 ? f2 : f1, wy = hB[1] - 34, hl = L0[1] - 22, hr = L1[1] - 22, hem = (hl + hr) / 2;
      const xl = Math.min(k1[0], k2[0], L0[0]) - 24 + Math.min(0, sw), xr = Math.max(k1[0] + 6, k2[0] + 6, L1[0]) + 30 + Math.max(0, sw), wl = hB[0] - 28, wr = hF[0] + 24, mid = (xl + xr) / 2, gold = R0.g || '#e0ad3f', hy = f => hl + (hr - hl) * f, kx = Math.max(k1[0], k2[0]) + 34;
      const p = new Path2D(); p.moveTo(nk[0] - 26, nk[1] + 4); p.quadraticCurveTo(sB[0] + 8, sB[1] - 26, sB[0] - 8, sB[1] + 2); p.quadraticCurveTo(sB[0] + 6, sB[1] + 50, wl, wy); p.bezierCurveTo(wl - 14, wy + 80, xl + 10, hl - 110, xl, hl);
      for (let i = 0; i < 4; i++) { const a = xl + (xr - xl) * i / 4, b = xl + (xr - xl) * (i + 1) / 4; p.quadraticCurveTo((a + b) / 2, hy((i + 0.5) / 4) + 15, b, hy((i + 1) / 4) + (i === 3 ? 0 : 2)); }
      p.bezierCurveTo(Math.max(xr - 8, kx), hr - 110, Math.max(wr + 18, kx - 10), wy + 80, wr, wy); p.quadraticCurveTo(sF[0] + 2, sF[1] + 44, sF[0] + 6, sF[1] - 4); p.quadraticCurveTo(sF[0] - 6, sF[1] - 30, nk[0] + 26, nk[1] + 4); p.quadraticCurveTo(nk[0] + 6, nk[1] + 40, nk[0] - 26, nk[1] + 4); p.closePath();
      const folds = [0.24, 0.46, 0.7, 0.88].map(f => [[wl + (wr - wl) * f, wy + 20], [mix([wl, 0], [wr, 0], f)[0] * 0.5 + (xl + (xr - xl) * f) * 0.5, (wy + hem) / 2], [xl + (xr - xl) * f + sw * 0.4, hem - 16]]);
      cel(c, p, R0.c, { shadow: behind([[wl + (wr - wl) * 0.3, nk[1] - 10], [wl + (wr - wl) * 0.24, wy], [xl + (xr - xl) * 0.26, (wy + hem) / 2], [xl + (xr - xl) * 0.2, hem + 30]]), lines: folds, lw: 2.8 });
      c.save(); c.clip(p); c.strokeStyle = gold; c.lineWidth = 13; c.beginPath(); c.moveTo(xl - 10, hl - 12); c.quadraticCurveTo(mid, hem - 2, xr + 10, hr - 12); c.stroke();
      c.lineWidth = 9; c.beginPath(); c.moveTo(nk[0] - 28, nk[1] + 4); c.quadraticCurveTo(nk[0] + 6, nk[1] + 42, nk[0] + 28, nk[1] + 4); c.stroke();
      // manto: do ombro de longe até o quadril de perto, com a ponta caindo na frente
      const q = new Path2D(); q.moveTo(sF[0] + 10, sF[1] - 26); q.bezierCurveTo(sF[0] - 6, sF[1] + 50, wl + 60, wy - 14, wl - 10, wy + 18); q.lineTo(wl - 16, wy + 66); q.bezierCurveTo(wl + 50, wy + 58, wr - 30, wy + 30, wr + 6, wy + 14); q.lineTo(wr + 14 + sw, hem - 96); q.lineTo(wr - 22 + sw, hem - 78); q.lineTo(wr - 30, wy + 34); q.bezierCurveTo(wr - 10, wy - 30, sF[0] + 10, sF[1] + 40, sF[0] + 20, sF[1] - 6); q.closePath();
      cel(c, q, R0.m, { shadow: behind([[wl + 30, wy - 60], [wl + 34, wy + 20], [wl + 20, wy + 90]]), lines: [[[sF[0] - 4, sF[1] + 6], [wr - 46, wy - 22], [wl + 14, wy + 34]], [[wr - 12, wy + 40], [wr - 8 + sw * 0.5, (wy + hem) / 2 - 20], [wr - 6 + sw, hem - 92]]], lw: 2.6 });
      c.strokeStyle = INK; c.lineWidth = LWP * 0.8; c.stroke(q); c.restore(); c.strokeStyle = INK; c.lineWidth = LWP; c.stroke(p);
      const b = new Path2D(); b.arc(sF[0] - 2, sF[1] + 2, 11, 0, 6.283); c.fillStyle = gold; c.fill(b); c.lineWidth = 3.6; c.stroke(b);      // broche
    },
    // Aba da tanga (subligaculum) na cor do herói: cobre o "V" da sunga cavada do rascunho, que lia como roupa de banho (e deixava o homem
    // com cara de mulher). Desenhada depois do tronco, então tapa o traço da sunga; balança um pouco com o passo e a inclinação.
    _panelArt(c, ctx) {
      const { tint, sx } = ctx, W = WAIST[sx], [a, b, d, e] = W.panel, sw = Math.sin(this.t * 3 + this.x * 0.03) * 2.5 - this.pose.lean * 26;
      const cx = (d[0] + e[0]) / 2 + sw, cy = Math.max(d[1], e[1]) + 6;
      const hem = (k) => { k.moveTo(e[0] + sw - 12, e[1] - 2); k.quadraticCurveTo(cx, cy, d[0] + sw + 12, d[1] - 2); };
      const p = new Path2D(); p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(d[0] + sw, d[1]); p.quadraticCurveTo(cx, cy, e[0] + sw, e[1]); p.closePath();
      c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = shade(tint, -0.08); c.fill(p);                      // cor chapada
      c.save(); c.clip(p);
      c.strokeStyle = shade(tint, -0.4); c.lineWidth = 20; c.beginPath(); hem(c); c.stroke();                       // barra mais escura (a única sombra)
      taper(c, [[W.cx - 8, a[1] + 10], [W.cx - 9 + sw * 0.35, (a[1] + cy) / 2 - 6], [W.cx - 10 + sw * 0.7, cy - 22]], 2.6);   // uma dobra, em tinta
      c.restore();
      c.strokeStyle = INK; c.lineWidth = LWP; c.stroke(p);
    },
    // Cinto largo de couro (balteus) com placa na frente: fecha a cintura fina do desenho num tronco mais reto. Por cima do traço (cobre umbigo e
    // a borda da sunga), por isso não é assado no atlas.
    _beltArt(c, ctx) {
      const { sx, kind, mt } = ctx, W = WAIST[sx], [tl, tr, br, bl] = W.belt, cx = W.cx;
      const ty = (tl[1] + tr[1]) / 2 + 3, by = (bl[1] + br[1]) / 2 + 4;
      const p = new Path2D(); p.moveTo(tl[0], tl[1]); p.quadraticCurveTo(cx, ty + 3, tr[0], tr[1]); p.lineTo(br[0], br[1]); p.quadraticCurveTo(cx, by + 4, bl[0], bl[1]); p.closePath();
      const low = (y) => { const k = new Path2D(); k.moveTo(-400, y); k.quadraticCurveTo(cx, y + 6, 400, y); k.lineTo(400, 900); k.lineTo(-400, 900); k.closePath(); return k; };   // metade de baixo, à sombra
      cel(c, p, BELT, { shadow: low((ty + by) / 2 + 1) });
      const pl = kind === 'light' || !kind ? BRASS : mt, h = by - ty + 6;
      const r = new Path2D(); r.roundRect(cx - 15, ty - 3, 30, h, 6); cel(c, r, pl, { shadow: low(ty - 3 + h * 0.58), lines: [[[cx - 8, ty - 3 + h / 2], [cx, ty - 3 + h / 2 + 0.5], [cx + 8, ty - 3 + h / 2]]], lw: 2.6 });
      // runa anã gravada: o sinal da forja acende na placa do cinto, pulsando como brasa (um traço por quadro)
      if (this.equip.runes && this.equip.runes.anao) {
        const pul = 0.6 + Math.sin(this.t * 2.4) * 0.3, my = ty - 3 + h / 2;
        c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,160,70,' + pul.toFixed(3) + ')'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(cx - 6, my + 8); c.lineTo(cx - 6, my - 8); c.lineTo(cx + 5, my - 2); c.lineTo(cx - 6, my + 2); c.lineTo(cx + 6, my + 8); c.stroke(); c.restore();
      }
    },
    _backArt(c, ctx) {                                          // aljava, cachecol e capa ficam atrás do tronco
      const { S, T, J, plume, tint } = ctx, P = this.pose, nk = J.neck, sw = Math.sin(this.t * 4.2 + this.x * 0.02) * 6;
      frame(c, S, T, 'torso', () => {
        if (this.equip.cls === 'bow' || this.style === 'predador') {
          c.save(); c.translate(J.shB[0] + 10, J.shB[1] + 40); c.rotate(-0.5);
          fs(c, poly([[-16, -10], [16, -10], [14, 110], [-14, 110]]), '#6a4a2e', 4); c.fillStyle = tint; c.fillRect(-14, 28, 28, 14);
          for (const dx of [-8, 0, 8]) { c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(dx, -10); c.lineTo(dx * 1.5, -44); c.stroke(); c.strokeStyle = '#efe6cf'; c.lineWidth = 3; c.stroke(); c.fillStyle = plume; c.beginPath(); c.moveTo(dx * 1.5 - 7, -34); c.lineTo(dx * 1.5, -54); c.lineTo(dx * 1.5 + 7, -34); c.fill(); }
          c.restore();
        }
        if (this.equip.thr) this._thrArt(c, J);
        if (this.equip.alt) this._altArt(c, J);
        if (this.style === 'danca') { const pts = [[nk[0] - 6, nk[1] + 12], [nk[0] - 34, nk[1] + 28 + sw], [nk[0] - 58, nk[1] + 52 - sw * 0.6], [nk[0] - 76, nk[1] + 84 + sw * 1.4]]; for (const [lw, col] of [[34, INK], [24, '#7fc6ff']]) for (let i = 0; i < 3; i++) { c.strokeStyle = col; c.lineWidth = lw * (1 - i * 0.22); c.lineCap = 'round'; c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke(); } }
        if (this.champion && !this.look.regal) { const n = [nk[0] - 18, nk[1] + 14]; fs(c, smooth([[n[0], n[1]], [n[0] - 40 - sw, n[1] + 70], [n[0] - 36 - sw, n[1] + 190], [n[0] + 10, n[1] + 176], [n[0] + 12, n[1] + 70]]), this.look.cape || '#8a1f28', 4); }
      });
    },

    /** Arma secundária nas costas (#116), no quadro do tronco: rente às costas, da cintura para cima, a ponta saindo por cima do
     *  ombro de trás (R.altPose, em render/gladiator.js). O rival lê o que vem antes da troca. A escala sai do quadro do tronco
     *  (U) para a das armas na mão (WS): o mesmo desenho, do mesmo tamanho, só que pendurado. */
    _altArt(c, J) {
      const RW = R.Weapons, a = this.equip.alt; if (!RW || !a || !RW.has(a.art, a.t)) return;
      const k = R.WS / U, q = R.altPose(a, J.shB[0] + 78, J.pelvis[1] - 60, J.shB[1], k, 40);
      c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.scale(k, k);
      RW.draw(c, a.art, a.t, R.altPup(this, a), null);         // de osso nas costas continua de osso (R.altPup)
      c.restore();
    },

    /** Arma de arremesso nas costas (atrás do tronco, no quadro dele): o oponente vê o que vem antes de vir.
     *  Dardos = dois pilos cruzando as costas; facas = bainha com três cabos no cinto; funda = tira e bolsa penduradas; rede = rolo de corda.
     *  Só quando ainda há arremesso: na luta, quem gastou tudo fica com as costas vazias (this.thrLeft, posto pela cena). */
    _thrArt(c, J) {
      if (this.thrLeft === 0 && this.equip.thr !== 'pistola') return;       // a pistola não some depois do tiro: fica no coldre, descarregada
      if (this.gunInHand && this.gunInHand()) return;                       // na mão (o tiro): o coldre fica vazio
      const k = this.equip.thr, mt = METAL[clamp(this.equip.thrTier | 0, 0, 4)], pv = J.pelvis, sb = J.shB;
      c.save();
      if (k === 'dardos') {
        c.translate(sb[0] + 2, sb[1] + 70); c.rotate(-0.42);
        for (const dx of [-7, 7]) {
          c.strokeStyle = INK; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(dx, 40); c.lineTo(dx, -170); c.stroke();
          c.strokeStyle = '#a77b4c'; c.lineWidth = 5; c.stroke();
          fs(c, poly([[dx - 6, -168], [dx, -205], [dx + 6, -168]]), mt, 3);                 // ponta de ferro do pilo
        }
      } else if (k === 'facas') {
        c.translate(pv[0] - 64, pv[1] - 52); c.rotate(-0.25);
        fs(c, poly([[-26, -8], [26, -8], [22, 34], [-22, 34]]), '#5a3d24', 4);
        for (const dx of [-14, 0, 14]) { fs(c, poly([[dx - 4, -8], [dx + 4, -8], [dx + 4, -34], [dx - 4, -34]]), '#2f2219', 3); fs(c, poly([[dx - 6, -36], [dx + 6, -36], [dx + 6, -42], [dx - 6, -42]]), mt, 2.4); }
      } else if (k === 'funda') {
        c.translate(pv[0] - 58, pv[1] - 48);
        c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-14, 50, 4, 88); c.stroke();
        c.strokeStyle = '#8a6440'; c.lineWidth = 3.4; c.stroke();
        fs(c, smooth([[-10, 80], [16, 78], [20, 100], [-8, 104]]), '#6a4a2e', 3.4);           // a bolsa das pedras
      } else if (k === 'pistola') {
        // pistola de pederneira no coldre do quadril, cabo para trás: cano de ferro, coronha de madeira curva, o cão da pederneira em cima
        // atrás do quadril e inclinada para trás: a coronha sai pela silhueta das costas, onde o oponente a vê (dentro do corpo, sumia)
        c.translate(pv[0] - 62, pv[1] - 30); c.rotate(-0.55);
        fs(c, poly([[-13, -6], [15, -6], [11, 50], [-9, 50]]), '#4a3220', 3.4);                 // coldre de couro
        fs(c, poly([[-6, 44], [6, 44], [6, 82], [-6, 82]]), mt, 3);                              // o cano saindo por baixo
        fs(c, smooth([[-8, -4], [8, -6], [20, -26], [14, -52], [0, -56], [-6, -30]]), '#7a4d2b', 3.6);   // a coronha
        fs(c, poly([[8, -10], [18, -18], [15, -4]]), '#2b2b30', 2.6);                             // o cão
      } else if (k === 'rede') {
        // o rolo de rede são ~20 traços; pintado uma vez numa imagem e carimbado (medido: +37 beginPath por quadro ao vivo)
        c.translate(sb[0] - 6, sb[1] + 84); c.rotate(-0.2); c.drawImage(netRoll(), -50, -40);
      }
      c.restore();
    },

    // ---------- membros ----------
    /** Ombreira do braço da arma (médio e pesado): duas lâminas que abraçam o ombro e passam um pouco do contorno, por isso é desenhada por código. */
    _armGear(c, ctx) {
      const { S, T, J, mt, kind } = ctx, sh = J.shB;
      if (kind === 'light') return;
      const t = T.armB_up;                                              // a ombreira é presa no ombro: acompanha só metade do giro do braço (girando inteira, com a arma erguida ela ia parar debaixo da axila)
      frame(c, S, { armB_up: { x: t.x, y: t.y, a: t.a * 0.5 } }, 'armB_up', () => {
        const big = kind === 'heavy', w = big ? 31 : 27, h = big ? 17 : 14;
        c.save(); c.translate(sh[0] - 10, sh[1] - 2); c.rotate(-0.36);
        const lame = (dy, k) => { const p = new Path2D(); p.moveTo(-w * k, dy + 14); p.quadraticCurveTo(-w * k * 1.05, dy - h * k, 0, dy - h * k); p.quadraticCurveTo(w * k * 1.05, dy - h * k, w * k, dy + 14); p.quadraticCurveTo(0, dy + 22, -w * k, dy + 14); p.closePath(); return p; };
        const under = (dy) => runs([[[-60, dy + 3], [0, dy + 9], [60, dy + 3]], [[60, dy + 3], [60, dy + 50]], [[60, dy + 50], [-60, dy + 50]]]);   // sombra dura na barra de baixo de cada lâmina
        cel(c, lame(13, 0.9), shade(mt, -0.08), { shadow: under(15) });
        cel(c, lame(0, 1), mt, { shadow: under(2), hi: strip([[-w * 0.62, 2], [-w * 0.5, -h * 0.72], [-w * 0.08, -h * 0.86]], u => 2.4 * Math.sin(Math.PI * u)) });
        c.restore();
      });
    },

    // ---------- escudo (na mão de trás) ----------
    _shieldArt(c, x, y, ctx, P) {
      const r = 19, tier = this.equip.shieldTier || 0, m = METAL[clamp(tier, 0, 4)], d = METAL_D[clamp(tier, 0, 4)], tint = ctx.tint;
      c.save(); c.translate(x + P.shield * 4, y - P.shield * 3); c.lineWidth = 1.1; c.lineJoin = 'round';
      if (this.look.arm && this.look.arm.shield && R.SkyArms) { R.SkyArms.shield(c, r * 1.12, 0.64); c.restore(); return; }
      const e = (rx, ry) => { const p = new Path2D(); p.ellipse(0, 0, rx, ry, 0, 0, 6.283); return p; };
      // traço do rascunho: contorno preto, face chapada na cor do herói com UMA sombra em crescente (luz do alto e da frente), aro e umbo de metal
      const face = e(r * 0.62, r);
      c.fillStyle = INK; c.fill(e(r * 0.62 + 1.2, r + 1.2));
      c.fillStyle = shade(tint, -0.3); c.fill(face);
      c.save(); c.clip(face); c.fillStyle = tint; c.beginPath(); c.ellipse(1.6, -2.4, r * 0.62, r, 0, 0, 6.283); c.fill(); c.restore();
      c.strokeStyle = m; c.lineWidth = 2; c.stroke(e(r * 0.62 - 1.2, r - 1.2)); c.strokeStyle = INK; c.lineWidth = 0.6; c.stroke(e(r * 0.62 - 2.4, r - 2.4));   // aro
      c.fillStyle = m; c.beginPath(); c.arc(0, 0, 3.8, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke();                      // umbo
      c.fillStyle = shade(m, 0.5); c.beginPath(); c.arc(0.9, -1.2, 1.2, 0, 6.283); c.fill(); void d;
      c.restore();
    },
  });
  Body.part = part;
  // os penteados e barbas novos (src/render/hair.js) usam as mesmas formas e o mesmo contorno do crânio
  Body.kit = { raw, mane, comb, gleam, fpoly, at, onSkull, skullArc, ramp, runs, behind, strip, taper, cel, poly, smooth, fs, mix, INK, shade, LWP };
  Body.HAIR = Body.HAIR || {}; Body.BEARD = Body.BEARD || {};
  // 1 Cavanhaque: tufo no queixo (draw) + bigode logo acima da boca (mu: separado porque, com focinho, ele vai para baixo do nariz)
  Body.BEARD[1] = {
    draw(c, ctx, sw) { cel(c, runs([[[-2, 57], [12, 59], [27, 61], [32, 70], [24 + sw * 0.15, 91]], [[24 + sw * 0.15, 91], [12, 78], [2, 66], [-2, 57]]]), ctx.hair, { shadow: behind([[8, 50], [10, 70], [18, 100]]), lines: [[[12, 64], [16, 72], [20, 82]]], lw: 2.2 }); },
    mu(c, ctx) { cel(c, runs([[[-17, 47], [-12, 39], [0, 38], [14, 41], [22, 47], [24, 56]], [[24, 56], [14, 49], [0, 45.5], [-10, 43], [-17, 47]]]), ctx.hair, { shadow: runs([[[-30, 44], [0, 44], [30, 50]], [[30, 50], [30, 70]], [[30, 70], [-30, 70]]]) }); },
  };
  /** A barba cobre a costeleta? (então o cabelo não desenha a dele: a costeleta é a própria barba) */
  Body.cheekBeard = function (pup) {
    const b = pup.look.beard | 0;
    if (pup.origin === 'anao') return true; if (b < 3) return b === 2;      // o cavanhaque (1) não tem costeleta: quem fecha a têmpora é o cabelo
    const B = Body.BEARD[b]; return !!(B && B.cheek);
  };
  // as ferramentas de desenho que o traje de MARLENIOLTZ reusa (src/render/regal.js)
  R.BodyKit = { frame, fs, cel, poly, mix, shade, seg, cut, plateSeg, WAIST, INK };
})(typeof window !== 'undefined' ? window : globalThis);
