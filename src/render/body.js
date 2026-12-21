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
  /** Atlas já pintado. lvl 0 = tamanho cheio; 1 e 2 = metade e um quarto (filtrados uma vez, para o desenho em tela pequena não cintilar). */
  Body.atlas = function (sx, skin, cloth, lvl) {
    const key = sx + skin + cloth; let e = cache.get(key);
    if (!e) {
      const S = Body.sets[sx], [w, h] = S.meta.atlas, cv = doc.createElement('canvas'); cv.width = w; cv.height = h; const t = cv.getContext('2d');
      t.drawImage(tinted(S, skin, S.skin, w, h), 0, 0); t.drawImage(tinted(S, cloth, S.cloth, w, h), 0, 0); t.drawImage(S.ink, 0, 0);
      e = [cv]; cache.set(key, e);
      if (cache.size > 14) cache.delete(cache.keys().next().value);              // no máximo ~14 corpos pintados na memória (≈1 MB cada)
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
    Body.atlas(sx, lk.skin || R.SKIN0[pup.origin] || '#d9a679', lk.tint || '#8a3b2e', 2);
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

  Object.assign(R.Puppet.prototype, {
    /** Corpo feito do desenho do usuário. Mesma assinatura do _body procedural: o resto do Puppet (poses, ataques, âncoras) não muda. */
    _bodyArt(c, P, B) {
      const eq = this.equip, lk = this.look, o = this.origin, sx = lk.sex === 'f' ? 'f' : 'm', S = Body.sets[sx], J = S.meta.joints;
      const skin = lk.skin || R.SKIN0[o] || '#d9a679', hair = lk.hair || '#2b1d12', tint = lk.tint || '#8a3b2e', plume = lk.plume || '#b3262c';
      const tb = clamp(eq.bodyTier, 0, 4), mt = METAL[tb], mtd = METAL_D[tb], wmt = METAL[clamp(eq.wTier, 0, 4)];
      const m = c.getTransform ? c.getTransform() : null, dev = m ? Math.hypot(m.a, m.b) * U : 1, lvl = dev >= 0.75 ? 0 : dev >= 0.38 ? 1 : 2;   // px de tela por px do atlas → qual versão filtrada usar
      const atlas = Body.atlas(sx, skin, tint, lvl), rig = Body.solve(this, P, sx), T = rig.T, wx = WX[o] || 1;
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
    _torsoGear(c, ctx) {
      const { S, T, J, mt, mtd, tint, kind, fe } = ctx, nk = J.neck, sB = J.shB, sF = J.shF, pv = J.pelvis, hB = J.hipB, hF = J.hipF, tb = ctx.tb;
      frame(c, S, T, 'torso', () => {
        const top = nk[1] + 12, midY = (nk[1] + pv[1]) / 2 + 6, hemY = pv[1] - 12;
        if (kind === 'light') {                                  // peito nu: uma correia de couro atravessando o peito
          const st = poly([[sB[0] + 6, sB[1] + 4], [sB[0] + 26, sB[1] - 4], [hF[0] + 4, pv[1] - 36], [hF[0] - 20, pv[1] - 30]]); fs(c, st, '#6a4a2e', 4);
          c.fillStyle = tb >= 2 ? mt : '#c9a24a'; c.beginPath(); c.arc(pv[0] + 8, (nk[1] + pv[1]) / 2 + 4, 8, 0, 6.283); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
        } else {
          const body = smooth([[nk[0] - 22, top], [nk[0] + 26, top + 2], [sF[0] - 4, sF[1] + 8], [sF[0] + 4, midY], [hF[0] + 6, hemY], [hB[0] - 8, hemY], [sB[0] + 18, midY], [sB[0] + 12, sB[1] + 10]]);
          if (kind === 'medium') {
            fs(c, body, hgrad(c, sB[0], sF[0], '#7b5436', 0.18, -0.32));
            c.strokeStyle = '#3a2615'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const y = top + 30 + i * 36; c.beginPath(); c.moveTo(sB[0] + 22, y); c.quadraticCurveTo(pv[0], y + 8, sF[0] - 2, y - 2); c.stroke(); }
            c.fillStyle = mt; for (const [x, y] of [[nk[0] - 6, top + 18], [nk[0] + 18, top + 20]]) { c.beginPath(); c.arc(x, y, 4.5, 0, 6.283); c.fill(); }
            fs(c, poly([[hB[0] - 6, hemY - 12], [hF[0] + 8, hemY - 12], [hF[0] + 8, hemY + 4], [hB[0] - 6, hemY + 4]]), mt, 3.6);
          } else {
            fs(c, body, hgrad(c, sB[0], sF[0], mt, 0.42, -0.34));
            c.strokeStyle = mtd; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const y = midY - 10 + i * 20; c.beginPath(); c.moveTo(sB[0] + 22, y); c.lineTo(sF[0] + 2, y - 3); c.stroke(); }
            c.beginPath(); c.moveTo(pv[0] + 4, top + 12); c.quadraticCurveTo(pv[0] + 16, midY, pv[0] + 8, hemY - 10); c.stroke();
            c.fillStyle = shade(mt, 0.55); for (const [x, y] of [[sB[0] + 36, top + 24], [sF[0] - 12, top + 26], [sB[0] + 32, top + 70], [sF[0] - 8, top + 72]]) { c.beginPath(); c.arc(x, y, 3.2, 0, 6.283); c.fill(); }
          }
          c.fillStyle = tint; c.fillRect(nk[0] - 22, top - 2, 48, 8); c.strokeStyle = INK; c.lineWidth = 2.6; c.strokeRect(nk[0] - 22, top - 2, 48, 8);
        }
        if (fe && kind === 'light') { const bb = smooth([[sB[0] + 18, sB[1] + 40], [sF[0] - 2, sF[1] + 40], [sF[0] + 4, sF[1] + 72], [sB[0] + 20, sB[1] + 74]]); fs(c, bb, hgrad(c, sB[0], sF[0], tint, 0.22, -0.3), 4); }   // faixa de busto na cor do herói
        // cinto e saiote de tiras na cor do herói (metal nas pesadas)
        const bx0 = hB[0] - 14, bx1 = hF[0] + 14, by = pv[1] - 20;
        const sk = this.t;
        c.save(); c.translate(0, by + 12); c.rotate(Math.sin(this.t * 3 + this.x * 0.03) * 0.03 - this.pose.lean * 0.4);
        if (kind !== 'light' || tb >= 1) { const n = 5, wd = (bx1 - bx0) / n; for (let i = 0; i < n; i++) { const x = bx0 + i * wd, len = 54 + (i === 2 ? 8 : 0) - Math.abs(i - 2) * 5, sw = Math.sin(this.t * 3 + i) * 2; fs(c, poly([[x + 1, 0], [x + wd - 1, 0], [x + wd - 4 + sw, len], [x + 4 + sw, len]]), vgrad(c, 0, len, kind === 'heavy' ? mt : tint, 0.12, -0.36), 3.4); } }
        c.restore();
        fs(c, poly([[bx0, by], [bx1, by - 4], [bx1, by + 14], [bx0, by + 18]]), '#5a3d24', 3.8);
        c.fillStyle = tb >= 1 || kind !== 'light' ? mt : '#c9a24a'; c.beginPath(); c.roundRect(pv[0] + 4, by - 3, 26, 22, 4); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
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
    _armGear(c, ctx, side) {
      const { S, T, J, mt, mtd, tint, kind, tb } = ctx, sh = J['sh' + side], el = J['el' + side], ha = J['ha' + side], far = side === 'B';
      if (kind !== 'light' || tb >= 2) frame(c, S, T, 'arm' + side + '_up', () => {            // ombreira
        const big = kind === 'heavy', rx = big ? 34 : 27, ry = big ? 26 : 20, m = far ? shade(mt, -0.2) : mt; c.save(); c.translate(sh[0], sh[1] - 4); c.rotate(-0.12);
        const p = new Path2D(); p.ellipse(0, 0, rx, ry, 0, Math.PI, 0); p.lineTo(rx, 10); p.lineTo(-rx, 10); p.closePath(); fs(c, p, vgrad(c, -ry, 8, m, 0.4, -0.3), 4);
        c.strokeStyle = mtd; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-rx * 0.4, -ry * 0.9); c.lineTo(-rx * 0.4, 8); c.moveTo(rx * 0.4, -ry * 0.9); c.lineTo(rx * 0.4, 8); c.stroke();
        if (tb >= 2 || big) { c.fillStyle = INK; for (const dx of [-0.35, 0.35]) { c.beginPath(); c.moveTo(dx * rx - 7, -ry + 2); c.lineTo(dx * rx, -ry - (big ? 24 : 16)); c.lineTo(dx * rx + 7, -ry + 2); c.fill(); } }
        c.restore();
      });
      frame(c, S, T, 'arm' + side + '_lo', () => {
        if (kind === 'light') { for (let i = 0; i < 3; i++) { const q = mix(el, ha, 0.26 + i * 0.13), a = Math.atan2(ha[1] - el[1], ha[0] - el[0]); c.save(); c.translate(q[0], q[1]); c.rotate(a); fs(c, poly([[-3, -17], [3, -17], [3, 17], [-3, 17]]), i % 2 ? shade(tint, 0.1) : tint, 2.8); c.restore(); } }
        else fs(c, poly(band(el, ha, 0.24, 0.8, 20, 17)), vgrad(c, el[1], ha[1], far ? shade(mt, -0.2) : mt, 0.34, -0.3), 4);
      });
    },
    _legGear(c, ctx, side) {
      const { S, T, J, mt, mtd, kind, tb } = ctx, hip = J['hip' + side], kn = J['kn' + side], an = J['an' + side], far = side === 'B', m = far ? shade(mt, -0.2) : mt;
      if (kind !== 'light') frame(c, S, T, 'leg' + side + '_up', () => {      // coxote: couro com cintas (médio) ou placa (pesado)
        fs(c, poly(band(hip, kn, 0.1, 0.9, 34, 26)), kind === 'heavy' ? vgrad(c, hip[1], kn[1], m, 0.3, -0.3) : vgrad(c, hip[1], kn[1], far ? '#5a3d28' : '#7b5436', 0.2, -0.3), 4);
        c.strokeStyle = kind === 'heavy' ? mtd : '#3a2615'; c.lineWidth = 3; c.lineCap = 'round';
        for (const q of [0.34, 0.64]) { const a = mix(hip, kn, q), w = 33 - q * 8; c.beginPath(); c.moveTo(a[0] - w, a[1]); c.lineTo(a[0] + w, a[1]); c.stroke(); }
      });
      frame(c, S, T, 'leg' + side + '_lo', () => {
        if (kind !== 'light' || tb >= 3) fs(c, poly(band(kn, an, 0.2, 0.86, 25, 19)), vgrad(c, kn[1], an[1], m, 0.34, -0.3), 4);
        if (kind === 'heavy') { c.fillStyle = INK; c.beginPath(); c.arc(kn[0] + 6, kn[1] - 2, 25, 0, 6.283); c.fill(); c.fillStyle = m; c.beginPath(); c.arc(kn[0] + 6, kn[1] - 2, 20, 0, 6.283); c.fill(); c.fillStyle = shade(mt, 0.5); c.beginPath(); c.arc(kn[0] + 2, kn[1] - 8, 7, 0, 6.283); c.fill(); }
        if (kind !== 'heavy') {                                  // tiras da sandália de gladiador
          c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = 'round'; const a = mix(kn, an, 0.78), b = mix(kn, an, 0.97); c.beginPath(); c.moveTo(a[0] - 18, a[1]); c.lineTo(b[0] + 18, b[1] + 4); c.moveTo(a[0] + 18, a[1]); c.lineTo(b[0] - 18, b[1] + 4); c.stroke();
          c.strokeStyle = far ? '#3b2a1a' : '#5a3d24'; c.lineWidth = 4.2; c.stroke();
        }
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
