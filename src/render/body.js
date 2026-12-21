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
  const PIV = { legB_up: 'hipB', legB_lo: 'knB', legF_up: 'hipF', legF_lo: 'knF', armB_up: 'shB', armB_lo: 'elB', armF_up: 'shF', armF_lo: 'elF', torso: 'pelvis', head: 'neck' };
  const WX = { humano: 1, orc: 1.2, elfo: 0.9, anao: 1.2 };   // alargamento horizontal por origem (o desenho é humano; orc e anão ficam largos, elfo esguio)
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
  const img = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('arte não carregou: ' + src)); im.src = src; });
  /** Carrega as camadas dos dois corpos. Se algo falhar, o jogo segue com o boneco por código (Body.ready fica falso) e avisa uma vez no console. */
  Body.load = function () {
    if (Body._p) return Body._p;
    if (AoB.qa && /[?&]proc=1/.test(g.location.search)) return (Body._p = Promise.resolve(false));      // QA: força o desenho por código (comparar custo e testar a reserva)
    const meta = AoB.BodyMeta;
    Body._p = !meta ? Promise.resolve(false) : Promise.all(['m', 'f'].map(sx => Promise.all(['ink', 'skin', 'cloth'].map(k => img(`assets/art/body_${sx}_${k}.png`)))
      .then(([ink, skin, cloth]) => { Body.sets[sx] = { meta: meta[sx], ink, skin, cloth, mips: new Map() }; prep(sx); })))
      .then(() => { Body.ready = true; return true; })
      .catch(e => { console.warn('[corpo]', e.message, '— usando o desenho por código'); return false; });
    return Body._p;
  };
  /** Esqueleto de repouso em unidades de mundo (pés em y=0, pelve em x=0) e comprimentos/ângulos dos ossos. */
  function prep(sx) {
    const S = Body.sets[sx], J = S.meta.joints, x0 = J.pelvis[0], H = S.meta.h, r = {};
    for (const n in J) r[n] = { x: (J[n][0] - x0) * U, y: (J[n][1] - H) * U };
    const L = (a, b) => Math.hypot(r[b].x - r[a].x, r[b].y - r[a].y), A = (a, b) => Math.atan2(r[b].y - r[a].y, r[b].x - r[a].x);
    r.len = { uaF: L('shF', 'elF'), laF: L('elF', 'haF'), uaB: L('shB', 'elB'), laB: L('elB', 'haB'), ulF: L('hipF', 'knF'), llF: L('knF', 'anF'), ulB: L('hipB', 'knB'), llB: L('knB', 'anB') };
    r.ang = { uaF: A('shF', 'elF'), laF: A('elF', 'haF'), uaB: A('shB', 'elB'), laB: A('elB', 'haB'), ulF: A('hipF', 'knF'), llF: A('knF', 'anF'), ulB: A('hipB', 'knB'), llB: A('knB', 'anB') };
    // O joelho da perna da frente, no desenho, fica ~13 px atrás da reta quadril-tornozelo; com IK que dobra para a frente isso criava um degrau.
    // Solução: comprimentos efetivos cuja soma é a distância de repouso (perna reta no repouso; as peças giram ~5° para endireitar).
    const eff = (a, b, c) => { const D = Math.hypot(r[c].x - r[a].x, r[c].y - r[a].y), l1 = L(a, b), l2 = L(b, c), k = (D + 0.01) / (l1 + l2); return [l1 * k, l2 * k]; };
    r.eff = { F: eff('hipF', 'knF', 'anF'), B: eff('hipB', 'knB', 'anB') };
    S.rest = r; S.height = H * U;
  }

  // ---------- pintura por herói: pele × sombreado, pano × sombreado, traço por cima ----------
  const cache = new Map();
  function tinted(S, col, mask, w, h) {
    const k = doc.createElement('canvas'); k.width = w; k.height = h; const q = k.getContext('2d');
    q.fillStyle = col; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'multiply'; q.drawImage(mask, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0); return k;
  }
  /** Atlas já pintado. lvl 0 = tamanho cheio; 1 e 2 = metade e um quarto (filtrados uma vez, para o desenho em tela pequena não cintilar).
   *  gear = {kind, tb}: a roupa/armadura é "assada" no atlas, peça por peça, DENTRO da silhueta de cada peça do desenho — por isso ela encaixa em qualquer pose
   *  e não custa nenhum desenho extra por quadro. */
  Body.atlas = function (sx, skin, cloth, lvl, gear) {
    const key = sx + skin + cloth + (gear ? gear.kind + gear.tb : ''); let e = cache.get(key);
    if (!e) {
      const S = Body.sets[sx], [w, h] = S.meta.atlas, cv = doc.createElement('canvas'); cv.width = w; cv.height = h; const t = cv.getContext('2d');
      t.drawImage(tinted(S, skin, S.skin, w, h), 0, 0); t.drawImage(tinted(S, cloth, S.cloth, w, h), 0, 0);
      if (gear) t.drawImage(bake(S, sx, gear.kind, gear.tb, cloth), 0, 0);
      t.drawImage(S.ink, 0, 0);
      e = [cv]; cache.set(key, e);
      if (cache.size > 20) cache.delete(cache.keys().next().value);              // no máximo ~20 atlas pintados na memória (≈1 MB cada)
    }
    while (e.length <= lvl) {
      const prev = e[e.length - 1], cv = doc.createElement('canvas'); cv.width = Math.ceil(prev.width / 2); cv.height = Math.ceil(prev.height / 2);
      const t = cv.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(prev, 0, 0, cv.width, cv.height); e.push(cv);
    }
    return e[lvl];
  };

  /** Pinta o corpo de um lutador antes do primeiro desenho (evita um engasgo no primeiro quadro da cena). */
  Body.warm = function (pup) {
    const lk = pup.look || {}, sx = lk.sex === 'f' ? 'f' : 'm';
    const eq = pup.equip || {}; Body.atlas(sx, lk.skin || R.SKIN0[pup.origin] || '#d9a679', lk.tint || '#8a3b2e', 2, { kind: eq.body || 'light', tb: clamp(eq.bodyTier | 0, 0, 4) });
  };

  // ---------- pose → esqueleto ----------
  const ang = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
  /** IK de 2 ossos. Sem folga: no repouso a perna do desenho é praticamente reta, e qualquer folga tirava o pé do chão. dir: lado para onde o joelho/cotovelo dobra. */
  function ik2(ax, ay, tx, ty, l1, l2, dir) {
    let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy) || 0.001; const mx = l1 + l2 - 0.0005;
    if (d > mx) { tx = ax + dx / d * mx; ty = ay + dy / d * mx; dx = tx - ax; dy = ty - ay; d = mx; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    return { kx: ax + dx * a / d - dy / d * hh * dir, ky: ay + dy * a / d + dx / d * hh * dir, x: tx, y: ty };
  }
  /** Converte os parâmetros de pose (os mesmos do boneco por código: lean, crouch, fx/fy, bx/by, stance, phase, stride…) em posição e giro de cada peça. */
  Body.solve = function (pup, P, sx) {
    const S = Body.sets[sx], r = S.rest, eq = pup.equip, rig = pup._rig || (pup._rig = { T: {} }), T = rig.T, dbg = Body.debugRest;
    const lean = dbg ? 0 : (P.lean - 0.05) * 0.85;
    // As pernas do desenho são retas: qualquer encurtamento vira um joelho bem dobrado. Por isso o "respirar" do idle (crouch ~0,6±0,5) só mexe no tronco;
    // agachar de verdade (guarda, carga) só conta acima de 1,0 e é reduzido.
    let drop = dbg ? 0 : Math.max(0, P.crouch - 1.0) * 0.55;
    const bob = dbg ? 0 : clamp(P.crouch, 0, 1.2) * 0.5 - 0.3;
    const st = dbg ? 0 : P.stance - 15, sp = dbg ? 0 : Math.sin(P.phase), cp = dbg ? 1 : Math.cos(P.phase), mv = !dbg && P.stride > 0 ? 1 : 0, sd = dbg ? 0 : P.stride * PS;
    const ankF = { x: r.anF.x + st * 0.8 + sp * sd, y: r.anF.y - Math.max(0, cp) * 5 * mv }, ankB = { x: r.anB.x - st * 0.8 - sp * sd, y: r.anB.y - Math.max(0, -cp) * 5 * mv };
    // se a passada não alcança, o quadril desce (o pé fica plantado em vez de sair do chão com a perna esticada)
    const eF = r.eff.F, eB = r.eff.B, reachF = eF[0] + eF[1], reachB = eB[0] + eB[1];
    const need = (hip, a, reach) => a.y - Math.sqrt(Math.max(0, reach * reach - (a.x - hip.x) * (a.x - hip.x))) - (hip.y + drop);
    drop += Math.max(0, need(r.hipF, ankF, reachF), need(r.hipB, ankB, reachB));
    const Pv = { x: r.pelvis.x, y: r.pelvis.y + drop + bob };
    const rot = (n, k) => { const a = lean * k, cs = Math.cos(a), sn = Math.sin(a), dx = r[n].x - r.pelvis.x, dy = r[n].y - r.pelvis.y; return { x: Pv.x + dx * cs - dy * sn, y: Pv.y + dx * sn + dy * cs }; };       // tronco e quadril giram em torno da pelve
    const SF = rot('shF', 1), SB = rot('shB', 1), NK = rot('neck', 1), hipF = rot('hipF', 0.5), hipB = rot('hipB', 0.5);
    // Lutador destro olhando para a direita: o braço direito dele (lado ESQUERDO da tela, peças "B") é o de PERTO — segura a arma e passa
    // na frente do tronco; o esquerdo (lado para onde ele olha, peças "F") é o de LONGE — fica atrás do tronco, com escudo/arco ou pendurado.
    // A mão da arma mira o mesmo ponto das poses (definidas a partir do ombro "F"). Como o ombro de perto fica ~25 un. mais longe, o alvo recua
    // só o necessário para o braço não esticar à toa (no máximo 14 un.): na guarda, com a mão alta, quase não recua e a espada não cobre o rosto.
    const t0 = { x: SF.x + (P.fx - 15) * PS + 14, y: SF.y + 24 + (P.fy - 7) * PS }, maxD = (r.len.uaB + r.len.laB) * 0.92, dyW = t0.y - SB.y;
    const back = Math.abs(dyW) < maxD ? clamp(t0.x - SB.x - Math.sqrt(maxD * maxD - dyW * dyW), 0, 14) : 14;
    const fh = dbg ? { x: SB.x + r.haB.x - r.shB.x, y: SB.y + r.haB.y - r.shB.y } : { x: t0.x - back, y: t0.y };
    const jW = ik2(SB.x, SB.y, fh.x, fh.y, r.len.uaB, r.len.laB, 1);
    // braço de longe: pendurado ao lado do corpo, a menos que segure escudo/arco ou esteja em pose de ação
    const hang = dbg || (!eq.shield && eq.cls !== 'bow' && (pup.state === 'idle' || pup.state === 'walk' || pup.state === 'hold'));
    const bh = hang ? { x: SF.x + (r.haF.x - r.shF.x) - 1.5 + P.stride * 0.25, y: SF.y + (r.haF.y - r.shF.y) - 1.2 + (dbg ? 0 : Math.sin(pup.t * 2.3 + 1) * 0.9) } : { x: SF.x + (P.bx - 9) * PS + 6, y: SF.y + 26 + (P.by - 11) * PS };
    const jO = ik2(SF.x, SF.y, bh.x, bh.y, r.len.uaF, r.len.laF, 1);
    const lF = ik2(hipF.x, hipF.y + drop, ankF.x, ankF.y, eF[0], eF[1], -1), lB = ik2(hipB.x, hipB.y + drop, ankB.x, ankB.y, eB[0], eB[1], -1);
    const set = (n, x, y, a) => { const t = T[n] || (T[n] = {}); t.x = x; t.y = y; t.a = a; };
    set('torso', Pv.x, Pv.y, lean); set('head', NK.x, NK.y, dbg ? 0 : lean * 0.7 + P.tilt);
    set('armB_up', SB.x, SB.y, ang(SB.x, SB.y, jW.kx, jW.ky) - r.ang.uaB); set('armB_lo', jW.kx, jW.ky, ang(jW.kx, jW.ky, jW.x, jW.y) - r.ang.laB);
    set('armF_up', SF.x, SF.y, ang(SF.x, SF.y, jO.kx, jO.ky) - r.ang.uaF); set('armF_lo', jO.kx, jO.ky, ang(jO.kx, jO.ky, jO.x, jO.y) - r.ang.laF);
    set('legF_up', hipF.x, hipF.y + drop, ang(hipF.x, hipF.y + drop, lF.kx, lF.ky) - r.ang.ulF); set('legF_lo', lF.kx, lF.ky, ang(lF.kx, lF.ky, lF.x, lF.y) - r.ang.llF);
    set('legB_up', hipB.x, hipB.y + drop, ang(hipB.x, hipB.y + drop, lB.kx, lB.ky) - r.ang.ulB); set('legB_lo', lB.kx, lB.ky, ang(lB.kx, lB.ky, lB.x, lB.y) - r.ang.llB);
    rig.hand = jW; rig.bhand = jO; rig.legF = lF; rig.legB = lB; rig.lean = lean; rig.drop = drop; rig.sh = SB; rig.shB = SF; rig.neck = NK;
    return rig;
  };

  /** Desenha uma peça do atlas na posição/giro calculados. */
  function part(c, S, atlas, lvl, T, name) {
    const p = S.meta.parts[name], t = T[name], pv = S.meta.joints[PIV[name]], f = 1 / (1 << lvl);
    c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(U, U);
    c.drawImage(atlas, p.x * f, p.y * f, p.w * f, p.h * f, p.ox - pv[0], p.oy - pv[1], p.w, p.h);
    c.restore();
  }
  /** Abre um quadro em px da figura que gira junto com a peça: o equipamento desenhado ali acompanha o membro. */
  function frame(c, S, T, name, fn) {
    const t = T[name], pv = S.meta.joints[PIV[name]];
    c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(U, U); c.translate(-pv[0], -pv[1]); fn(); c.restore();
  }

  // ---------- formas auxiliares (traço fino, como o rascunho) ----------
  function smooth(pts) {
    const n = pts.length, p = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m0 = mid(pts[n - 1], pts[0]); p.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); } p.closePath(); return p;
  }
  function poly(pts) { const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); p.closePath(); return p; }
  function fs(c, path, fill, lw) { c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = fill; c.fill(path); c.strokeStyle = INK; c.lineWidth = lw || LWP; c.stroke(path); }
  function vgrad(c, y0, y1, m, hi, lo) { const gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, shade(m, hi === undefined ? 0.3 : hi)); gr.addColorStop(0.55, m); gr.addColorStop(1, shade(m, lo === undefined ? -0.32 : lo)); return gr; }
  function hgrad(c, x0, x1, m, hi, lo) { const gr = c.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, shade(m, hi === undefined ? 0.3 : hi)); gr.addColorStop(0.55, m); gr.addColorStop(1, shade(m, lo === undefined ? -0.32 : lo)); return gr; }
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
  // Cada peça: cor chapada com volume suave, uma borda escura nas pontas e no máximo um brilho. Nada de rebites, costuras ou listras.
  const BELT = '#5a3d24', BRASS = '#c9a24a';
  /** Volume suave: luz à esquerda, sombra à direita, atravessando a largura w do membro (normal ao osso a→b). */
  function cyl(q, a, b, col, w) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, g = q.createLinearGradient(a[0] + nx * w, a[1] + ny * w, a[0] - nx * w, a[1] - ny * w);
    g.addColorStop(0, shade(col, 0.22)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.22)); return g;
  }
  /** Trecho do osso a→b entre as frações t0..t1, bem mais largo que o membro (a silhueta recorta o excesso). */
  function seg(q, a, b, t0, t1, fill) { q.fillStyle = fill; q.fill(poly(band(a, b, t0, t1, 90, 90))); }
  /** Linha atravessando o membro na fração t do osso. */
  function cut(q, a, b, t, col, lw) { const e = band(a, b, t, t, 90, 90); q.strokeStyle = col; q.lineWidth = lw; q.lineCap = 'butt'; q.beginPath(); q.moveTo(e[0][0], e[0][1]); q.lineTo(e[3][0], e[3][1]); q.stroke(); }
  /** Um brilho fino no lado da luz (esquerda), a uma distância off do eixo do osso. */
  function shine(q, a, b, t0, t1, off, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * off, ny = dx / L * off;
    q.strokeStyle = col; q.globalAlpha = 0.5; q.lineWidth = 4; q.lineCap = 'round'; q.beginPath(); q.moveTo(a[0] + dx * t0 + nx, a[1] + dy * t0 + ny); q.lineTo(a[0] + dx * t1 + nx, a[1] + dy * t1 + ny); q.stroke(); q.globalAlpha = 1;
  }
  /** Peça de metal em volta de um osso: volume, borda escura nas duas pontas, um brilho e (manica) lâminas finas. */
  function plateSeg(q, a, b, t0, t1, col, w, lames, rims) {
    seg(q, a, b, t0, t1, cyl(q, a, b, col, w));
    for (const t of lames || []) cut(q, a, b, t, shade(col, -0.38), 2.6);
    shine(q, a, b, t0 + (t1 - t0) * 0.12, t1 - (t1 - t0) * 0.12, w * 0.42, shade(col, 0.6));
    for (const t of rims || [t0, t1]) cut(q, a, b, t, INK, 3.8);
  }
  /** Faixa de pano (pulso): cor do herói com borda escura. */
  function wrap(q, a, b, t0, t1, col) { seg(q, a, b, t0, t1, col); cut(q, a, b, t0, INK, 3); cut(q, a, b, t1, INK, 3); }
  const GEAR = {
    torso(q, g) {
      const { J, kind, tb, mt } = g, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis;
      const top = nk[1] + 10, b0 = pv[1] - 34, x0 = sB[0] - 40, x1 = sF[0] + 50;   // a couraça desce até sumir sob o cinto
      if (kind === 'heavy') {                                    // couraça musculada: cor chapada, uma gola escura e o relevo do próprio desenho
        q.fillStyle = hgrad(q, sB[0] + 10, sF[0] + 10, mt, 0.26, -0.26); q.fillRect(x0, top, x1 - x0, b0 - top + 2);
        q.strokeStyle = INK; q.lineWidth = 3.8; q.lineCap = 'butt'; q.beginPath(); q.moveTo(x0, top); q.quadraticCurveTo(nk[0] + 4, top + 16, x1, top); q.stroke();
        q.strokeStyle = shade(mt, 0.6); q.globalAlpha = 0.45; q.lineWidth = 7; q.lineCap = 'round'; q.beginPath(); q.moveTo(sB[0] + 30, top + 30); q.quadraticCurveTo(sB[0] + 26, top + 64, sB[0] + 36, b0 - 20); q.stroke(); q.globalAlpha = 1;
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
      const el = g.J['el' + s], ha = g.J['ha' + s];
      if (!far && g.kind !== 'light') plateSeg(q, el, ha, -0.2, 0.74, g.mt, 28, [0.16, 0.45], [0.74]);              // manica: continua até o pulso
      else wrap(q, el, ha, 0.5, 0.72, dk(g.tint));                                                                    // faixa de pano no pulso
    };
    GEAR['leg' + s + '_up'] = (q, g) => {                      // tanga: o pano cobre o quadril e o alto da coxa, com barra reta (nada de corte cavado)
      const hp = g.J['hip' + s], kn = g.J['kn' + s], t1 = WAIST[g.sx].hem;
      seg(q, hp, kn, -0.8, t1, cyl(q, hp, kn, dk(shade(g.tint, -0.2)), 44)); cut(q, hp, kn, t1, INK, 3.8);
    };
    GEAR['leg' + s + '_lo'] = (q, g) => {
      const kn = g.J['kn' + s], an = g.J['an' + s];
      if (g.kind === 'heavy' || (g.kind === 'medium' && !far)) plateSeg(q, kn, an, -0.1, 0.8, dk(g.mt), 30);       // ocrea: cobre o joelho e a canela (no médio, só a perna de perto)
      const a = mix(kn, an, 0.9), b = mix(kn, an, 1.03), st = far ? '#3b2a1a' : '#6a4a2e'; q.lineCap = 'round';   // sandália: uma tira no tornozelo e um X no peito do pé
      for (const [lw, col] of [[7, INK], [3.6, st]]) { q.strokeStyle = col; q.lineWidth = lw; q.beginPath(); q.moveTo(a[0] - 24, a[1] - 6); q.lineTo(a[0] + 24, a[1] - 6); q.moveTo(a[0] - 16, a[1] - 4); q.lineTo(b[0] + 18, b[1] + 6); q.moveTo(a[0] + 18, a[1] - 4); q.lineTo(b[0] - 14, b[1] + 6); q.stroke(); }
    };
  }
  /** Pinta a camada de roupa de todo o atlas (uma vez por visual de herói): cada peça recebe só o que cabe nela, multiplicado pelo sombreado da pele e recortado pela silhueta. */
  function bake(S, sx, kind, tb, tint) {
    const [w, h] = S.meta.atlas, mk = () => { const k = doc.createElement('canvas'); k.width = w; k.height = h; return k; };
    const L = mk(), q = L.getContext('2d'), g = { J: S.meta.joints, sx, kind, tb, mt: METAL[tb], mtd: METAL_D[tb], tint };
    for (const name in S.meta.parts) {
      const fn = GEAR[name]; if (!fn) continue; const p = S.meta.parts[name];
      q.save(); q.beginPath(); q.rect(p.x, p.y, p.w, p.h); q.clip(); q.translate(p.x - p.ox, p.y - p.oy); q.lineJoin = 'round'; fn(q, g); q.restore();
    }
    const A = mk(); A.getContext('2d').drawImage(L, 0, 0);                  // onde há roupa (multiply pintaria o sombreado também onde não há)
    const sil = mk(), sq = sil.getContext('2d'); sq.drawImage(S.skin, 0, 0); sq.drawImage(S.cloth, 0, 0);
    q.globalCompositeOperation = 'multiply'; q.drawImage(S.skin, 0, 0); q.drawImage(S.cloth, 0, 0);
    q.globalCompositeOperation = 'destination-in'; q.drawImage(A, 0, 0); q.drawImage(sil, 0, 0);
    return L;
  }

  Object.assign(R.Puppet.prototype, {
    /** Corpo feito do desenho do usuário. Mesma assinatura do _body procedural: o resto do Puppet (poses, ataques, âncoras) não muda. */
    _bodyArt(c, P, B) {
      const eq = this.equip, lk = this.look, o = this.origin, sx = lk.sex === 'f' ? 'f' : 'm', S = Body.sets[sx], J = S.meta.joints;
      const skin = lk.skin || R.SKIN0[o] || '#d9a679', hair = lk.hair || '#2b1d12', tint = lk.tint || '#8a3b2e', plume = lk.plume || '#b3262c';
      const tb = clamp(eq.bodyTier, 0, 4), mt = METAL[tb], mtd = METAL_D[tb], wmt = METAL[clamp(eq.wTier, 0, 4)];
      const m = c.getTransform ? c.getTransform() : null, dev = m ? Math.hypot(m.a, m.b) * U : 1, lvl = dev >= 0.75 ? 0 : dev >= 0.38 ? 1 : 2;   // px de tela por px do atlas → qual versão filtrada usar
      const atlas = Body.atlas(sx, skin, tint, lvl, { kind: eq.body || 'light', tb }), rig = Body.solve(this, P, sx), T = rig.T, wx = WX[o] || 1;
      const ctx = { skin, hair, tint, plume, mt, mtd, tb, B, sx, fe: sx === 'f', S, J, rig, T, org: o, kind: eq.body };
      // Ordem de profundidade (ver ORDER): perna e braço de LONGE (o esquerdo do lutador) atrás do tronco; perna e braço de PERTO por cima.
      // O escudo, na mão de longe, vem na frente do peito (depois da cabeça), mas atrás do braço da arma.
      c.save(); c.scale(wx, 1);
      for (const n of ORDER) {
        if (n === 'armF_up') this._backArt(c, ctx);
        if (n === 'torso' && this._hairBack) this._hairBack(c, ctx);
        if (n === 'armB_lo') {                                   // a arma passa POR BAIXO da mão que a segura (o punho cobre o cabo)
          const h = rig.hand; c.save(); c.scale(1 / wx, 1);
          if (eq.cls === 'fist') this._tipLocal = { x: h.x * wx + 6, y: h.y };   // o punho do desenho já está lá: só guardamos a ponta para faíscas e rastros
          else this._weapon(c, h.x * wx, h.y, P, wmt, shade(wmt, -0.4), skin, rig.bhand.x * wx, rig.bhand.y, rig.sh.x * wx, rig.sh.y);
          c.restore();
        }
        part(c, S, atlas, lvl, T, n);
        if (n === 'torso') this._torsoGear(c, ctx);
        else if (n === 'head') { this._headGear(c, ctx, P); if (eq.shield) { const h = rig.bhand; this._shieldArt(c, h.x + 6, h.y - 4, ctx, P); } }
        else if (n === 'armB_up') this._armGear(c, ctx);
      }
      c.restore();
    },

    // ---------- cabeça: cabelo, barba, orelhas, capacete ----------
    _headFrame(c, ctx, fn) {
      const { S, T, sx } = ctx, sk = SKULL[sx], hp = S.meta.parts.head;
      frame(c, S, T, 'head', () => { c.translate(hp.ox + sk[0], hp.oy + sk[1]); fn(); });
    },
    _headGear(c, ctx, P) {
      const lk = this.look, eq = this.equip, org = this.origin, helm = eq.head >= 0, hs = lk.hairStyle | 0, bd = lk.beard | 0, fe = ctx.fe;
      const { hair, plume } = ctx, sw = Math.sin(this.t * 3.2) * 5 + P.lean * -20;
      this._headFrame(c, ctx, () => {
        if (org === 'elfo') { fs(c, poly([[-46, 6], [-96, -26], [-52, 40]]), ctx.skin); c.strokeStyle = shade(ctx.skin, -0.3); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-52, 12); c.lineTo(-84, -14); c.stroke(); }
        if (org === 'orc') { fs(c, poly([[-46, 4], [-80, -16], [-62, 30], [-48, 34]]), ctx.skin); c.fillStyle = '#e6bf5a'; c.beginPath(); c.arc(-60, 30, 5, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); }
        if (!fe && (bd > 0 || org === 'anao')) this._beardArt(c, ctx, org === 'anao' ? Math.max(bd, 2) : bd, sw);
        if (org === 'orc') { c.fillStyle = '#f6efd8'; c.strokeStyle = INK; c.lineWidth = 2.6; for (const [x, y] of [[14, 54], [34, 52]]) { c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y - 24); c.lineTo(x + 6, y); c.closePath(); c.fill(); c.stroke(); } }
        if (!helm) this._hairArt(c, ctx, hs, sw); else this._helmArt(c, ctx, clamp(eq.head, 0, 4), sw);
        if (this.dead || this.state === 'dead') {                // olhos de "X": cobre os olhos bravos do desenho
          const ey = fe ? [[-3, 20], [41, 22]] : [[-6, 18], [41, 21]]; c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round';
          ey.forEach(([x, y], i) => { const r = i ? 9 : 13; c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, r + 3, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); });
        }
      });
    },
    _hairBack(c, ctx) {                                         // cabelo comprido/rabo: cai por trás do tronco, desenhado antes dele
      const hs = this.look.hairStyle | 0; if (this.equip.head >= 0 && hs !== 2 && hs !== 3) return; if (hs !== 2 && hs !== 3) return;
      const { hair } = ctx, sw = Math.sin(this.t * 3.2) * 6 + this.pose.lean * -20;
      this._headFrame(c, ctx, () => {
        if (hs === 2) { fs(c, smooth([[-30, -30], [-58, -4], [-74 + sw, 50], [-70 + sw * 1.4, 118], [-40 + sw, 132], [-22, 60], [-16, 10]]), vgrad(c, -30, 130, hair, 0.18, -0.3)); }
        else { fs(c, smooth([[-46, -20], [-80, -8], [-96 + sw, 36], [-90 + sw * 1.5, 78], [-72 + sw, 82], [-70, 30], [-44, 4]]), vgrad(c, -20, 80, hair, 0.18, -0.3)); c.fillStyle = ctx.plume; c.fillRect(-72, -6, 16, 9); c.strokeStyle = INK; c.lineWidth = 2.6; c.strokeRect(-72, -6, 16, 9); }
      });
    },
    _hairArt(c, ctx, hs, sw) {
      const { hair, plume } = ctx, d = shade(hair, -0.34), l = shade(hair, 0.3);
      const cap = () => { const p = new Path2D(); p.moveTo(-42, 4); p.bezierCurveTo(-62, -10, -60, -54, -20, -60); p.bezierCurveTo(12, -66, 52, -54, 58, -12); p.bezierCurveTo(59, -6, 55, 0, 50, 2); p.bezierCurveTo(38, -14, 12, -22, -8, -14); p.bezierCurveTo(-24, -8, -34, -2, -42, 4); p.closePath(); return p; };
      if (hs === 4) {                                            // careca: só uma faixa na cor do herói, na testa
        const band = new Path2D(); band.moveTo(-50, -8); band.bezierCurveTo(-30, -30, 24, -34, 54, -14); band.lineTo(56, -2); band.bezierCurveTo(26, -22, -28, -18, -50, 6); band.closePath(); fs(c, band, plume); return;
      }
      if (hs === 1) {                                           // espetado
        const sp = new Path2D(); sp.moveTo(-44, 4);
        const xs = [-46, -30, -12, 8, 28, 48]; xs.forEach((x, i) => { const hgt = 66 + (i === 2 || i === 3 ? 18 : 0) + Math.sin(this.t * 6 + i) * 1.5; sp.lineTo(x - 7, -34 - (hgt - 66) * 0.3); sp.lineTo(x + 2, -hgt - 12); });
        sp.lineTo(58, -12); sp.bezierCurveTo(38, -14, 12, -22, -8, -14); sp.bezierCurveTo(-24, -8, -34, -2, -42, 4); sp.closePath(); fs(c, sp, vgrad(c, -90, 0, hair, 0.22, -0.3)); return;
      }
      if (hs === 5) {                                           // crista de fogo
        const f = new Path2D(); f.moveTo(-46, -8); [[-40, -58], [-24, -52], [-30, -92], [-6, -62], [0, -108], [14, -66], [34, -90], [34, -50], [54, -56], [50, -14]].forEach(([x, y], i) => f.lineTo(x + Math.sin(this.t * 7 + i) * 2, y - Math.sin(this.t * 6 + i * 1.7) * 3));
        f.bezierCurveTo(38, -14, 12, -22, -8, -14); f.bezierCurveTo(-24, -8, -34, -2, -42, 4); f.closePath(); fs(c, f, vgrad(c, -108, 0, hair, 0.3, -0.25)); return;
      }
      // curto / franja: calota + mechas que descem pela testa (a sobrancelha brava do desenho continua visível)
      const q = new Path2D(); q.moveTo(-44, 12); q.bezierCurveTo(-62, -8, -60, -54, -20, -60); q.bezierCurveTo(12, -66, 52, -54, 58, -10);
      q.quadraticCurveTo(52, 0, 44, 2); q.quadraticCurveTo(38, -10, 30, -12); q.quadraticCurveTo(24, -2, 14, -2); q.quadraticCurveTo(8, -14, -4, -14);
      q.quadraticCurveTo(-18, -10, -24, -2); q.quadraticCurveTo(-34, 4, -42, 20); q.closePath(); fs(c, q, vgrad(c, -62, 4, hair, 0.22, -0.34));
      c.strokeStyle = l; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-30, -46); c.quadraticCurveTo(0, -58, 34, -42); c.stroke();
      c.strokeStyle = d; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-6, -50); c.quadraticCurveTo(10, -34, 8, -20); c.moveTo(22, -46); c.quadraticCurveTo(34, -34, 38, -22); c.moveTo(-26, -40); c.quadraticCurveTo(-34, -20, -36, 0); c.stroke();
      void cap;
    },
    _beardArt(c, ctx, kind, sw) {
      const { hair } = ctx, d = shade(hair, -0.34), dw = this.origin === 'anao', long = dw && kind >= 2;
      if (kind <= 1 && !dw) {                                    // cavanhaque: só o queixo e um bigode curto
        fs(c, smooth([[0, 56], [22, 60], [42, 52], [46, 66], [32, 84], [10, 80]]), hair, 3.6); return;
      }
      const ln = long ? 110 : kind >= 2 ? 26 : 12;
      // contorno externo acompanha o maxilar (da orelha ao queixo); o interno sobe até a altura da boca nas bochechas e volta por baixo dela
      const out = [[-42, 20], [-48, 46], [-32, 72 + ln * 0.2], [-6, 86 + ln * 0.6], [24, 90 + ln], [46, 76 + ln * 0.6], [54, 52]];
      const inn = [[42, 64], [22, 68], [0, 64], [-20, 58], [-34, 46], [-36, 28]];
      const pts = out.map(([x, y], i) => [x + (i >= 3 ? sw * 0.35 : 0), y]).concat(inn);
      fs(c, smooth(pts), vgrad(c, 30, 96 + ln, hair, 0.12, -0.34), 3.8);
      c.strokeStyle = d; c.lineWidth = 2.2; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-14 + i * 22, 70); c.quadraticCurveTo(-10 + i * 22, 78 + ln * 0.5, -14 + i * 22 + sw * 0.2, 84 + ln * 0.85); c.stroke(); }
      if (long) { c.fillStyle = INK; c.fillRect(-4, 118, 40, 16); c.fillStyle = '#e6bf5a'; c.fillRect(0, 121, 32, 10); }
    },
    /** Capacete ABERTO: a borda da frente fica acima das sobrancelhas (y ≤ -8 em coordenadas do crânio) e só desce atrás do olho, sobre a orelha.
     *  Os olhos bravos do desenho são a personalidade do boneco: nenhum nível pode cobri-los. Um nível = uma silhueta nova
     *  (gorro de couro → elmo com aba → crista curta → crista de murmilão → penacho imperial), não mais enfeites na mesma forma. */
    _helmArt(c, ctx, t, sw) {
      const m = t === 0 ? '#8a6038' : METAL[t], { plume } = ctx, top = ctx.fe ? -50 : -55, gold = t === 4, pd = shade(plume, -0.38);
      // calota única: borda da frente reta acima das sobrancelhas; atrás, a nuca abre num protetor inclinado (galea romana) a partir do nível 1
      const nape = t >= 1 ? (t >= 3 ? 14 : 8) : 0, cap = new Path2D();
      cap.moveTo(-34, -8); cap.lineTo(58, -14); cap.bezierCurveTo(60, top + 14, 30, top - 2, -6, top); cap.bezierCurveTo(-44, top + 2, -66, top + 26, -64, 0);
      cap.lineTo(-64 - nape, 26 + nape * 0.4); cap.quadraticCurveTo(-60 - nape, 34 + nape * 0.4, -48, 30); cap.lineTo(-38, 24); cap.closePath();   // desce só atrás do olho (x < -34): cobre a orelha
      const bristles = (pts) => { c.strokeStyle = pd; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); for (const [x0, y0, x1, y1] of pts) { c.moveTo(x0, y0); c.lineTo(x1, y1); } c.stroke(); };
      // crista de crina (atrás da calota): leque curto (2), barbatana de murmilão (3), penacho que cai para trás (4)
      if (t === 2) { const p = new Path2D(); p.moveTo(-32, top + 10); p.lineTo(-46, top - 12); p.quadraticCurveTo(-8, top - 34, 34, top - 16); p.lineTo(26, top + 6); p.closePath(); fs(c, p, vgrad(c, top - 30, top + 8, plume, 0.25, -0.25), 4);
        bristles([[-28, top + 2, -36, top - 14], [-12, top, -14, top - 22], [6, top, 8, top - 22], [20, top + 2, 24, top - 14]]); }
      if (t === 3) { const p = new Path2D(); p.moveTo(-36, top + 12); p.bezierCurveTo(-70 + sw * 0.3, top - 10, -60, top - 46, -16, top - 40); p.quadraticCurveTo(22, top - 34, 30, top - 6); p.lineTo(20, top + 6); p.closePath(); fs(c, p, vgrad(c, top - 44, top + 10, plume, 0.3, -0.25), 4.2);
        bristles([[-28, top + 4, -50, top - 16], [-12, top, -30, top - 32], [6, top, 0, top - 32], [18, top + 2, 20, top - 18]]); }
      if (t === 4) { const p = new Path2D(); p.moveTo(-34, top + 12); p.bezierCurveTo(-58 + sw * 0.3, top - 30, -40, top - 70, 0, top - 70); p.bezierCurveTo(36, top - 70, 46, top - 34, 30, top + 4); p.closePath();      // penacho alto de crina
        fs(c, p, vgrad(c, top - 70, top + 8, plume, 0.34, -0.26), 4.2); bristles([[-26, top + 4, -40, top - 34], [-12, top, -20, top - 56], [4, top, 2, top - 60], [18, top + 2, 26, top - 40]]);
        fs(c, poly([[-30, top + 8], [26, top + 2], [24, top - 6], [-30, top]]), '#e6bf5a', 3.4); }                                                                                  // suporte dourado da crista
      fs(c, cap, hgrad(c, -60, 56, m, 0.34, -0.26), 4.4);
      if (t === 0) { c.fillStyle = ctx.tint; c.beginPath(); c.moveTo(-34, -8); c.lineTo(56, -14); c.lineTo(57, -26); c.lineTo(-36, -20); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(); return; }   // gorro de couro com faixa na cor do herói
      fs(c, poly([[-34, -8], [62, -14], [64, -24], [-32, -19]]), shade(m, -0.1), 3.6);                                              // reforço da testa: uma faixa na borda, não uma aba de boné
      if (t === 1) { c.fillStyle = m; c.beginPath(); c.arc(-4, top - 3, 7, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(); }  // botão no topo
      if (t >= 3) { c.strokeStyle = shade(m, -0.35); c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -14); c.quadraticCurveTo(-6, top + 2, 40, -18); c.stroke(); }  // aresta da calota
      c.strokeStyle = shade(m, 0.62); c.globalAlpha = 0.55; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-50, -8); c.quadraticCurveTo(-44, top + 10, -14, top + 7); c.stroke(); c.globalAlpha = 1;
      if (gold) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-32, -13); c.lineTo(54, -19); c.stroke(); }
    },

    // ---------- tronco ----------
    /** Só o que se mexe ou passa do contorno: o saiote da armadura pesada (balança sobre as coxas) e a faixa de campeão. O resto está no atlas (ver bake). */
    _torsoGear(c, ctx) {
      const { S, T, J, tint, kind } = ctx, sB = J.shB, sF = J.shF, nk = J.neck, pv = J.pelvis, hB = J.hipB, hF = J.hipF;
      frame(c, S, T, 'torso', () => {
        if (kind !== 'heavy') this._panelArt(c, ctx);
        if (kind === 'heavy') {                                  // saiote de pano na cor do herói: uma forma só, barra reta e duas dobras
          const y0 = pv[1] - 12, len = 64, sw = Math.sin(this.t * 3 + this.x * 0.03) * 3 - this.pose.lean * 30, xa = hB[0] - 16, xb = hF[0] + 16;
          const p = new Path2D(); p.moveTo(xa, y0); p.lineTo(xb, y0); p.lineTo(xb + 12 + sw, y0 + len); p.quadraticCurveTo((xa + xb) / 2 + sw, y0 + len + 8, xa - 12 + sw, y0 + len); p.closePath();
          fs(c, p, hgrad(c, xa, xb, tint, 0.16, -0.26), 4.2);
          c.strokeStyle = shade(tint, -0.4); c.lineWidth = 3; c.lineCap = 'round';
          for (const f of [0.36, 0.66]) { const x = xa + (xb - xa) * f; c.beginPath(); c.moveTo(x, y0 + 8); c.lineTo(x + (f - 0.5) * 16 + sw * 0.8, y0 + len - 12); c.stroke(); }
          c.strokeStyle = shade(tint, -0.45); c.lineWidth = 6; c.beginPath(); c.moveTo(xa - 10 + sw, y0 + len - 7); c.quadraticCurveTo((xa + xb) / 2 + sw, y0 + len + 1, xb + 10 + sw, y0 + len - 7); c.stroke();   // barra mais escura
        }
        this._beltArt(c, ctx);
        if (this.champion) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(sB[0] + 6, sB[1] + 10); c.quadraticCurveTo(nk[0], nk[1] + 4, sF[0] - 6, sF[1] + 6); c.stroke(); }
      });
    },
    // Aba da tanga (subligaculum) na cor do herói: cobre o "V" da sunga cavada do rascunho, que lia como roupa de banho (e deixava o homem
    // com cara de mulher). Desenhada depois do tronco, então tapa o traço da sunga; balança um pouco com o passo e a inclinação.
    _panelArt(c, ctx) {
      const { tint, sx } = ctx, W = WAIST[sx], [a, b, d, e] = W.panel, sw = Math.sin(this.t * 3 + this.x * 0.03) * 2.5 - this.pose.lean * 26;
      const cx = (d[0] + e[0]) / 2 + sw, cy = Math.max(d[1], e[1]) + 6;
      const hem = (k) => { k.moveTo(e[0] + sw - 12, e[1] - 2); k.quadraticCurveTo(cx, cy, d[0] + sw + 12, d[1] - 2); };
      const p = new Path2D(); p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(d[0] + sw, d[1]); p.quadraticCurveTo(cx, cy, e[0] + sw, e[1]); p.closePath();
      c.lineJoin = 'round'; c.lineCap = 'round'; c.fillStyle = vgrad(c, a[1], e[1], tint, -0.22, -0.12); c.fill(p);
      c.save(); c.clip(p);
      c.strokeStyle = shade(tint, -0.4); c.lineWidth = 20; c.beginPath(); hem(c); c.stroke();                       // barra mais escura
      c.strokeStyle = shade(tint, -0.32); c.lineWidth = 3.4; c.beginPath(); c.moveTo(W.cx - 8, a[1] + 10); c.lineTo(W.cx - 10 + sw * 0.7, cy - 22); c.stroke();   // uma dobra
      c.strokeStyle = shade(tint, 0.28); c.globalAlpha = 0.45; c.lineWidth = 4; c.beginPath(); c.moveTo(a[0] + 10, a[1] + 14); c.lineTo(e[0] + 8 + sw * 0.8, e[1] - 18); c.stroke(); c.globalAlpha = 1;
      c.restore();
      c.strokeStyle = INK; c.lineWidth = LWP; c.stroke(p);
    },
    // Cinto largo de couro (balteus) com placa na frente: fecha a cintura fina do desenho num tronco mais reto. Por cima do traço (cobre umbigo e
    // a borda da sunga), por isso não é assado no atlas.
    _beltArt(c, ctx) {
      const { sx, kind, mt } = ctx, W = WAIST[sx], [tl, tr, br, bl] = W.belt, cx = W.cx;
      const ty = (tl[1] + tr[1]) / 2 + 3, by = (bl[1] + br[1]) / 2 + 4;
      const p = new Path2D(); p.moveTo(tl[0], tl[1]); p.quadraticCurveTo(cx, ty + 3, tr[0], tr[1]); p.lineTo(br[0], br[1]); p.quadraticCurveTo(cx, by + 4, bl[0], bl[1]); p.closePath();
      fs(c, p, vgrad(c, ty - 6, by, BELT, 0.24, -0.34), LWP);
      c.strokeStyle = shade(BELT, 0.5); c.globalAlpha = 0.45; c.lineWidth = 3; c.beginPath(); c.moveTo(tl[0] + 9, tl[1] + 6); c.quadraticCurveTo(cx, ty + 9, tr[0] - 9, tr[1] + 6); c.stroke(); c.globalAlpha = 1;
      const pl = kind === 'light' || !kind ? BRASS : mt, h = by - ty + 6;
      const r = new Path2D(); r.roundRect(cx - 15, ty - 3, 30, h, 6); fs(c, r, vgrad(c, ty - 3, ty - 3 + h, pl, 0.36, -0.3), 3.6);
      c.strokeStyle = shade(pl, -0.5); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - 7, ty - 3 + h / 2); c.lineTo(cx + 7, ty - 3 + h / 2); c.stroke();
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
        if (this.style === 'danca') { const pts = [[nk[0] - 6, nk[1] + 12], [nk[0] - 34, nk[1] + 28 + sw], [nk[0] - 58, nk[1] + 52 - sw * 0.6], [nk[0] - 76, nk[1] + 84 + sw * 1.4]]; for (const [lw, col] of [[34, INK], [24, '#7fc6ff']]) for (let i = 0; i < 3; i++) { c.strokeStyle = col; c.lineWidth = lw * (1 - i * 0.22); c.lineCap = 'round'; c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i + 1][0], pts[i + 1][1]); c.stroke(); } }
        if (this.champion) { const n = [nk[0] - 18, nk[1] + 14]; fs(c, smooth([[n[0], n[1]], [n[0] - 40 - sw, n[1] + 70], [n[0] - 36 - sw, n[1] + 190], [n[0] + 10, n[1] + 176], [n[0] + 12, n[1] + 70]]), '#8a1f28', 4); }
      });
    },

    // ---------- membros ----------
    /** Ombreira do braço da arma (médio e pesado): duas lâminas que abraçam o ombro e passam um pouco do contorno, por isso é desenhada por código. */
    _armGear(c, ctx) {
      const { S, T, J, mt, kind } = ctx, sh = J.shB;
      if (kind === 'light') return;
      frame(c, S, T, 'armB_up', () => {
        const big = kind === 'heavy', w = big ? 31 : 27, h = big ? 17 : 14;
        c.save(); c.translate(sh[0] - 10, sh[1] - 2); c.rotate(-0.36);
        const lame = (dy, k) => { const p = new Path2D(); p.moveTo(-w * k, dy + 14); p.quadraticCurveTo(-w * k * 1.05, dy - h * k, 0, dy - h * k); p.quadraticCurveTo(w * k * 1.05, dy - h * k, w * k, dy + 14); p.quadraticCurveTo(0, dy + 22, -w * k, dy + 14); p.closePath(); return p; };
        fs(c, lame(13, 0.9), vgrad(c, -h, 30, shade(mt, -0.08), 0.3, -0.3), 4.2);
        fs(c, lame(0, 1), vgrad(c, -h, 16, mt, 0.36, -0.28), 4.2);
        c.strokeStyle = shade(mt, 0.6); c.globalAlpha = 0.5; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w * 0.62, 2); c.quadraticCurveTo(-w * 0.5, -h * 0.75, -w * 0.08, -h * 0.86); c.stroke(); c.globalAlpha = 1;
        c.restore();
      });
    },

    // ---------- escudo (na mão de trás) ----------
    _shieldArt(c, x, y, ctx, P) {
      const r = 19, tier = this.equip.shieldTier || 0, m = METAL[clamp(tier, 0, 4)], d = METAL_D[clamp(tier, 0, 4)], tint = ctx.tint;
      c.save(); c.translate(x + P.shield * 4, y - P.shield * 3); c.lineWidth = 1.1; c.lineJoin = 'round';
      const e = (rx, ry) => { const p = new Path2D(); p.ellipse(0, 0, rx, ry, 0, 0, 6.283); return p; };
      c.fillStyle = INK; c.fill(e(r * 0.62 + 1.2, r + 1.2));
      const gr = c.createLinearGradient(-r * 0.6, -r, r * 0.6, r); gr.addColorStop(0, shade(tint, 0.2)); gr.addColorStop(1, shade(tint, -0.35)); c.fillStyle = gr; c.fill(e(r * 0.62, r));
      c.strokeStyle = m; c.lineWidth = 1.7; c.stroke(e(r * 0.62 - 1.1, r - 1.1)); c.fillStyle = m; c.beginPath(); c.arc(0, 0, 3.6, 0, 6.283); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(0.5, 0.5, 1.8, 0, 6.283); c.fill();
      c.restore();
    },
  });
  Body.part = part;
})(typeof window !== 'undefined' ? window : globalThis);
