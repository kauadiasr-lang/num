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
  const SKULL = { m: [66, 52], f: [60, 48] };               // centro do crânio em px da peça "head" (medido no desenho)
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
    // braço da frente: mão em relação ao ombro (mesma convenção das poses de ataque)
    const fh = dbg ? { x: SF.x + r.haF.x - r.shF.x, y: SF.y + r.haF.y - r.shF.y } : { x: SF.x + (P.fx - 15) * PS + 14, y: SF.y + 24 + (P.fy - 7) * PS };
    const jF = ik2(SF.x, SF.y, fh.x, fh.y, r.len.uaF, r.len.laF, 1);
    // braço de trás: pendurado ao lado do corpo, a menos que segure escudo/arco ou esteja em pose de ação
    const hang = dbg || (!eq.shield && eq.cls !== 'bow' && (pup.state === 'idle' || pup.state === 'walk' || pup.state === 'hold'));
    const bh = hang ? { x: SB.x + (r.haB.x - r.shB.x) + 1.5 - P.stride * 0.25, y: SB.y + (r.haB.y - r.shB.y) - 1.2 + (dbg ? 0 : Math.sin(pup.t * 2.3 + 1) * 0.9) } : { x: SB.x + (P.bx - 9) * PS + 20, y: SB.y + 26 + (P.by - 11) * PS };
    const jB = ik2(SB.x, SB.y, bh.x, bh.y, r.len.uaB, r.len.laB, 1);
    const lF = ik2(hipF.x, hipF.y + drop, ankF.x, ankF.y, eF[0], eF[1], -1), lB = ik2(hipB.x, hipB.y + drop, ankB.x, ankB.y, eB[0], eB[1], -1);
    const set = (n, x, y, a) => { const t = T[n] || (T[n] = {}); t.x = x; t.y = y; t.a = a; };
    set('torso', Pv.x, Pv.y, lean); set('head', NK.x, NK.y, dbg ? 0 : lean * 0.7 + P.tilt);
    set('armF_up', SF.x, SF.y, ang(SF.x, SF.y, jF.kx, jF.ky) - r.ang.uaF); set('armF_lo', jF.kx, jF.ky, ang(jF.kx, jF.ky, jF.x, jF.y) - r.ang.laF);
    set('armB_up', SB.x, SB.y, ang(SB.x, SB.y, jB.kx, jB.ky) - r.ang.uaB); set('armB_lo', jB.kx, jB.ky, ang(jB.kx, jB.ky, jB.x, jB.y) - r.ang.laB);
    set('legF_up', hipF.x, hipF.y + drop, ang(hipF.x, hipF.y + drop, lF.kx, lF.ky) - r.ang.ulF); set('legF_lo', lF.kx, lF.ky, ang(lF.kx, lF.ky, lF.x, lF.y) - r.ang.llF);
    set('legB_up', hipB.x, hipB.y + drop, ang(hipB.x, hipB.y + drop, lB.kx, lB.ky) - r.ang.ulB); set('legB_lo', lB.kx, lB.ky, ang(lB.kx, lB.ky, lB.x, lB.y) - r.ang.llB);
    rig.hand = jF; rig.bhand = jB; rig.legF = lF; rig.legB = lB; rig.lean = lean; rig.drop = drop; rig.sh = SF; rig.shB = SB; rig.neck = NK;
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
  // o couro/metal nunca passa do contorno do membro e não deixa vão. O traço do rascunho (músculos, joelhos) continua por cima, como relevo da armadura.
  const LEA = '#7b5436', LEA_D = '#5a3d28', STITCH = '#3a2615', STRAP = '#6a4a2e', GOLD = '#c9a24a';
  /** Pintura em cilindro: luz à esquerda, sombra à direita, atravessando a largura w do membro (normal ao osso a→b). */
  function cyl(q, a, b, col, w) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, g = q.createLinearGradient(a[0] + nx * w, a[1] + ny * w, a[0] - nx * w, a[1] - ny * w);
    g.addColorStop(0, shade(col, 0.3)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.3)); return g;
  }
  /** Trecho do osso a→b entre as frações t0..t1, bem mais largo que o membro (a silhueta recorta o excesso). */
  function seg(q, a, b, t0, t1, fill) { q.fillStyle = fill; q.fill(poly(band(a, b, t0, t1, 90, 90))); }
  /** Linha atravessando o membro na fração t do osso. */
  function cut(q, a, b, t, col, lw) { const e = band(a, b, t, t, 90, 90); q.strokeStyle = col; q.lineWidth = lw; q.lineCap = 'butt'; q.beginPath(); q.moveTo(e[0][0], e[0][1]); q.lineTo(e[3][0], e[3][1]); q.stroke(); }
  /** Faixa de brilho no lado da luz (esquerda), a uma distância off do eixo do osso. */
  function shine(q, a, b, t0, t1, off, col, w) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * off, ny = dx / L * off;
    q.strokeStyle = col; q.globalAlpha = 0.55; q.lineWidth = w || 6; q.lineCap = 'round'; q.beginPath(); q.moveTo(a[0] + dx * t0 + nx, a[1] + dy * t0 + ny); q.lineTo(a[0] + dx * t1 + nx, a[1] + dy * t1 + ny); q.stroke(); q.globalAlpha = 1;
  }
  /** Peça rígida de armadura em volta de um osso: corpo em cilindro, duas bordas escuras e um brilho. */
  function plateSeg(q, a, b, t0, t1, col, w, lines, lineCol) {
    seg(q, a, b, t0, t1, cyl(q, a, b, col, w)); cut(q, a, b, t0, INK, 3.8); cut(q, a, b, t1, INK, 3.8); shine(q, a, b, t0 + (t1 - t0) * 0.1, t1 - (t1 - t0) * 0.1, w * 0.45, shade(col, 0.55), 5);
    for (const t of lines || []) cut(q, a, b, t, lineCol || shade(col, -0.42), 3);
  }
  /** Quanto cada tipo de roupa cobre. Lado de trás (B) fica mais escuro, como o braço e a perna que estão longe da luz. */
  const GEAR = {
    torso(q, g) {
      const { J, kind, tb, mt, mtd, tint } = g, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis, hB = J.hipB, hF = J.hipF;
      const top = nk[1] + 8, b0 = pv[1] - 34, b1 = pv[1] - 8, x0 = sB[0] - 40, x1 = sF[0] + 50, mid = (sB[0] + sF[0]) / 2;
      const sheet = (y0, y1, f) => { q.fillStyle = f; q.fillRect(x0, y0, x1 - x0, y1 - y0); };
      const line = (y, col, lw, bow) => { q.strokeStyle = col; q.lineWidth = lw; q.lineCap = 'round'; q.beginPath(); q.moveTo(x0, y); q.quadraticCurveTo(mid, y + bow, x1, y); q.stroke(); };
      if (kind === 'light') {                                    // peito nu: uma correia de couro atravessando o peito
        const A = [sB[0] + 22, sB[1] - 10], B = [pv[0] + 34, b0 + 8], st = band(A, B, 0, 1, 11, 11);       // termina por baixo do cinto
        q.fillStyle = STRAP; q.fill(poly(st)); q.strokeStyle = INK; q.lineWidth = 3.4; q.lineCap = 'butt';
        q.beginPath(); q.moveTo(st[0][0], st[0][1]); q.lineTo(st[1][0], st[1][1]); q.moveTo(st[3][0], st[3][1]); q.lineTo(st[2][0], st[2][1]); q.stroke();
        const c = mix(A, B, 0.5); q.fillStyle = tb >= 2 ? mt : GOLD; q.beginPath(); q.arc(c[0], c[1], 9, 0, 6.283); q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      } else {
        const heavy = kind === 'heavy', col = heavy ? mt : LEA, lo = heavy ? mtd : STITCH;
        sheet(top, b0, hgrad(q, sB[0] + 6, sF[0] + 14, col, heavy ? 0.4 : 0.2, heavy ? -0.34 : -0.3));
        for (let y = top + (heavy ? 30 : 36); y < b0 - 6; y += heavy ? 24 : 30) line(y, lo, 3.2, heavy ? 5 : 7);              // placas/costuras acompanhando o peito
        if (heavy) { q.strokeStyle = lo; q.lineWidth = 3; q.beginPath(); q.moveTo(mid + 4, top + 12); q.quadraticCurveTo(mid + 16, (top + b0) / 2, mid + 6, b0 - 4); q.stroke(); }
        q.fillStyle = heavy ? shade(mt, 0.55) : mt; for (const [x, y] of heavy ? [[sB[0] + 30, top + 34], [sF[0] - 14, top + 36], [sB[0] + 26, top + 82], [sF[0] - 10, top + 84]] : [[mid - 14, top + 30], [mid + 14, top + 32]]) { q.beginPath(); q.arc(x, y, heavy ? 3.4 : 4.6, 0, 6.283); q.fill(); }
                sheet(b1, b1 + 120, heavy ? shade(mt, -0.12) : LEA_D);                                                                    // fraldão sobre a cueca
        q.strokeStyle = lo; q.lineWidth = 3; q.lineCap = 'round'; for (const dx of [-30, -4, 24]) { q.beginPath(); q.moveTo(pv[0] + dx, b1); q.lineTo(pv[0] + dx - 3, b1 + 70); q.stroke(); }
        q.fillStyle = tint; q.beginPath(); q.moveTo(nk[0] - 70, top - 8); q.lineTo(nk[0] + 70, top - 8); q.lineTo(nk[0] + 70, top + 12); q.lineTo(nk[0], top + 36); q.lineTo(nk[0] - 70, top + 12); q.closePath(); q.fill();
        q.strokeStyle = INK; q.lineWidth = 3.4; q.beginPath(); q.moveTo(nk[0] - 70, top + 12); q.lineTo(nk[0], top + 36); q.lineTo(nk[0] + 70, top + 12); q.stroke();     // gola na cor do herói
      }
      // cinto (todas as roupas) com fivela
      sheet(b0, b1, '#5a3d24'); q.strokeStyle = INK; q.lineWidth = 3.6; q.lineCap = 'butt'; for (const y of [b0, b1]) { q.beginPath(); q.moveTo(x0, y); q.lineTo(x1, y); q.stroke(); }
      q.fillStyle = kind !== 'light' || tb >= 1 ? mt : GOLD; q.beginPath(); q.roundRect(pv[0] + 6, b0 + 2, 28, b1 - b0 - 4, 4); q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke();
      q.fillStyle = INK; q.fillRect(pv[0] + 17, b0 + 9, 6, b1 - b0 - 18);
    },
  };
  for (const s of ['B', 'F']) {
    const far = s === 'B', dk = c => far ? shade(c, -0.22) : c;
    GEAR['arm' + s + '_up'] = (q, g) => {
      const sh = g.J['sh' + s], el = g.J['el' + s];
      if (g.kind === 'heavy') plateSeg(q, sh, el, -0.45, 0.97, dk(g.mt), 30, [0.3, 0.6]);       // começa antes do ombro: cobre também a emenda que fica por baixo do tronco
      else if (g.kind === 'medium') { seg(q, sh, el, 0.5, 0.64, dk(g.tint)); cut(q, sh, el, 0.5, INK, 3.2); cut(q, sh, el, 0.64, INK, 3.2); }
    };
    GEAR['arm' + s + '_lo'] = (q, g) => {
      const el = g.J['el' + s], ha = g.J['ha' + s];
      if (g.kind === 'light') { for (let i = 0; i < 3; i++) { const t0 = 0.2 + i * 0.17; seg(q, el, ha, t0, t0 + 0.11, dk(i % 2 ? shade(g.tint, 0.1) : g.tint)); cut(q, el, ha, t0, INK, 2.8); cut(q, el, ha, t0 + 0.11, INK, 2.8); } }
      else plateSeg(q, el, ha, 0.06, 0.78, dk(g.mt), 28, [0.46]);
    };
    GEAR['leg' + s + '_up'] = (q, g) => {
      const hip = g.J['hip' + s], kn = g.J['kn' + s];
      if (g.kind === 'heavy') plateSeg(q, hip, kn, 0.12, 0.9, dk(g.mt), 40, [0.36, 0.64]);
      else if (g.kind === 'medium') plateSeg(q, hip, kn, 0.12, 0.9, dk(LEA), 40, [0.36, 0.64], STITCH);
    };
    GEAR['leg' + s + '_lo'] = (q, g) => {
      const kn = g.J['kn' + s], an = g.J['an' + s];
      if (g.kind !== 'light' || g.tb >= 3) plateSeg(q, kn, an, 0.2, 0.84, dk(g.kind === 'light' ? g.mt : g.kind === 'medium' ? shade(g.mt, -0.05) : g.mt), 32, [0.5]);
      if (g.kind !== 'heavy') {                                  // tiras da sandália de gladiador
        const a = mix(kn, an, 0.86), b = mix(kn, an, 1.02); q.lineCap = 'round';
        for (const [lw, col] of [[8, INK], [4.2, far ? '#3b2a1a' : STRAP]]) { q.strokeStyle = col; q.lineWidth = lw; q.beginPath(); q.moveTo(a[0] - 20, a[1] - 14); q.lineTo(b[0] + 20, b[1] + 2); q.moveTo(a[0] + 20, a[1] - 14); q.lineTo(b[0] - 20, b[1] + 2); q.stroke(); }
        q.strokeStyle = INK; q.lineWidth = 8; q.beginPath(); q.moveTo(a[0] - 22, a[1] - 14); q.lineTo(a[0] + 22, a[1] - 14); q.stroke(); q.strokeStyle = far ? '#3b2a1a' : STRAP; q.lineWidth = 4.2; q.stroke();
      }
    };
  }
  /** Pinta a camada de roupa de todo o atlas (uma vez por visual de herói): cada peça recebe só o que cabe nela, multiplicado pelo sombreado da pele e recortado pela silhueta. */
  function bake(S, sx, kind, tb, tint) {
    const [w, h] = S.meta.atlas, mk = () => { const k = doc.createElement('canvas'); k.width = w; k.height = h; return k; };
    const L = mk(), q = L.getContext('2d'), g = { J: S.meta.joints, kind, tb, mt: METAL[tb], mtd: METAL_D[tb], tint };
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
      const late = !!eq.shield || eq.cls === 'bow';                 // com escudo/arco o braço de trás vem por cima do tronco
      const order = S.meta.order.filter(n => late ? !n.startsWith('armB') : true); if (late) order.splice(order.indexOf('head') + 1, 0, 'armB_up', 'armB_lo');
      c.save(); c.scale(wx, 1);
      for (const n of order) {
        if (n === 'armB_up' && !late) this._backArt(c, ctx);
        if (n === 'torso' && this._hairBack) this._hairBack(c, ctx);
        part(c, S, atlas, lvl, T, n);
        if (n === 'legB_lo') this._legGear(c, ctx, 'B'); else if (n === 'legF_lo') this._legGear(c, ctx, 'F');
        else if (n === 'armB_lo') this._armGear(c, ctx, 'B'); else if (n === 'armF_lo') this._armGear(c, ctx, 'F');
        else if (n === 'torso') this._torsoGear(c, ctx);
        else if (n === 'head') this._headGear(c, ctx, P);
        if (late && n === 'armB_lo') { const h = rig.bhand; if (eq.shield) this._shieldArt(c, h.x + 6, h.y - 4, ctx, P); }
      }
      c.restore();
      const h = rig.hand;
      if (eq.cls === 'fist') this._tipLocal = { x: h.x * wx + 6, y: h.y };            // o punho do desenho já está lá: só guardamos a ponta para faíscas e rastros
      else this._weapon(c, h.x * wx, h.y, P, wmt, shade(wmt, -0.4), skin, rig.bhand.x * wx, rig.bhand.y, rig.sh.x * wx, rig.sh.y);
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
    _helmArt(c, ctx, t, sw) {
      const m = METAL[t], md = METAL_D[t], { plume } = ctx, L = t === 4 ? '#e6bf5a' : m;
      const dome = new Path2D(); dome.moveTo(-50, 14); dome.bezierCurveTo(-68, -30, -40, -70, 0, -70); dome.bezierCurveTo(40, -70, 66, -40, 62, -6); dome.lineTo(56, 2); dome.lineTo(-40, -6); dome.closePath();
      if (t === 0) {                                             // capuz de couro
        fs(c, dome, vgrad(c, -70, 2, '#8a6038', 0.2, -0.3)); c.fillStyle = plume; c.fillRect(-52, -22, 112, 14); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(-52, -22, 112, 14); return;
      }
      const hgt = t === 1 ? 24 : t === 2 ? 50 : t === 3 ? 58 : 74;
      const cr = new Path2D(); cr.moveTo(40, -62); cr.bezierCurveTo(30, -70 - hgt, -30, -72 - hgt, -66 + sw * 0.3, -36 - hgt * 0.3); cr.lineTo(-56, -18); cr.bezierCurveTo(-24, -52, 20, -56, 40, -62); cr.closePath();
      fs(c, cr, vgrad(c, -70 - hgt, -40, plume, 0.3, -0.25), 3.6);
      fs(c, dome, hgrad(c, -60, 60, L, 0.35, -0.3));
      c.strokeStyle = md; c.lineWidth = 3; c.beginPath(); c.moveTo(58, -4); c.lineTo(-44, -2); c.stroke();
      if (t >= 1) { fs(c, poly([[-36, 0], [-6, 4], [-8, 44], [-30, 36]]), shade(L, -0.04)); }                  // protetor de bochecha
      if (t === 4) { c.fillStyle = INK; for (const x of [-26, -6, 14]) { c.beginPath(); c.moveTo(x - 7, -68); c.lineTo(x, -92); c.lineTo(x + 7, -68); c.fill(); } }
    },

    // ---------- tronco ----------
    /** Só o que se mexe: saiote de tiras que balança sobre as coxas e a faixa de campeão. Peitoral, cinto e correia já estão no atlas (ver bake). */
    _torsoGear(c, ctx) {
      const { S, T, J, mt, tint, kind } = ctx, sB = J.shB, sF = J.shF, nk = J.neck, pv = J.pelvis, hB = J.hipB, hF = J.hipF;
      frame(c, S, T, 'torso', () => {
        if (kind !== 'light') {
          const bx0 = hB[0] - 14, bx1 = hF[0] + 16, n = 6, wd = (bx1 - bx0) / n;
          c.save(); c.translate(0, pv[1] - 8); c.rotate(Math.sin(this.t * 3 + this.x * 0.03) * 0.03 - this.pose.lean * 0.4);
          for (let i = 0; i < n; i++) { const x = bx0 + i * wd, len = 50 + (i === 2 || i === 3 ? 10 : 0) - Math.abs(i - 2.5) * 4, sw = Math.sin(this.t * 3 + i) * 2; fs(c, poly([[x + 1, 0], [x + wd - 1, 0], [x + wd - 3 + sw, len], [x + 3 + sw, len]]), vgrad(c, 0, len, kind === 'heavy' ? mt : tint, 0.12, -0.36), 3.4); }
          c.restore();
        }
        if (this.champion) { c.strokeStyle = '#e6bf5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(sB[0] + 6, sB[1] + 10); c.quadraticCurveTo(nk[0], nk[1] + 4, sF[0] - 6, sF[1] + 6); c.stroke(); }
      });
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
    /** Ombreira: cúpula que passa um pouco do contorno do ombro (por isso é desenhada por código; o resto da roupa do braço está no atlas). */
    _armGear(c, ctx, side) {
      const { S, T, J, mt, mtd, kind, tb } = ctx, sh = J['sh' + side], far = side === 'B';
      if (kind === 'light' && tb < 3) return;
      frame(c, S, T, 'arm' + side + '_up', () => {
        const big = kind === 'heavy', rx = big ? 36 : 29, ry = big ? 29 : 23, m = far ? shade(mt, -0.2) : mt;
        c.save(); c.translate(sh[0] + (far ? -4 : 4), sh[1] + 4); c.rotate(far ? -0.18 : 0.14);
        const p = new Path2D(); p.moveTo(-rx, 18); p.lineTo(-rx, 0); p.ellipse(0, 0, rx, ry, 0, Math.PI, 0); p.lineTo(rx, 18); p.quadraticCurveTo(0, 26, -rx, 18); p.closePath();
        fs(c, p, vgrad(c, -ry, 20, m, 0.42, -0.32), 4.4);
        c.strokeStyle = mtd; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-rx * 0.42, -ry * 0.92); c.quadraticCurveTo(-rx * 0.5, 4, -rx * 0.38, 20); c.moveTo(rx * 0.42, -ry * 0.92); c.quadraticCurveTo(rx * 0.5, 4, rx * 0.38, 20); c.stroke();
        c.strokeStyle = shade(m, 0.55); c.lineWidth = 4; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(-rx * 0.8, -4); c.quadraticCurveTo(-rx * 0.6, -ry * 0.8, -rx * 0.2, -ry * 0.95); c.stroke(); c.globalAlpha = 1;
        if (tb >= 4) { c.fillStyle = INK; for (const dx of [-0.3, 0.3]) { c.beginPath(); c.moveTo(dx * rx - 7, -ry + 3); c.lineTo(dx * rx, -ry - 20); c.lineTo(dx * rx + 7, -ry + 3); c.fill(); } }
        c.restore();
      });
    },
    /** Joelheira da armadura pesada: redonda e um pouco à frente do joelho. O resto das pernas está no atlas. */
    _legGear(c, ctx, side) {
      const { S, T, J, mt, kind } = ctx, kn = J['kn' + side], m = side === 'B' ? shade(mt, -0.2) : mt;
      if (kind !== 'heavy') return;
      frame(c, S, T, 'leg' + side + '_lo', () => {
        c.fillStyle = INK; c.beginPath(); c.ellipse(kn[0] + 5, kn[1] - 2, 27, 28, 0, 0, 6.283); c.fill();
        c.fillStyle = vgrad(c, kn[1] - 28, kn[1] + 26, m, 0.36, -0.3); c.beginPath(); c.ellipse(kn[0] + 5, kn[1] - 2, 22.5, 23.5, 0, 0, 6.283); c.fill();
        c.fillStyle = shade(mt, 0.55); c.beginPath(); c.arc(kn[0] - 1, kn[1] - 10, 6.5, 0, 6.283); c.fill();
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
