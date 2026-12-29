"""Rostos desenhados pelo usuário, usados como peças por cima da cabeça (chamado por build-body.py).

Por que assim: o cabelo, a barba e o capacete são desenhados por código a partir das medidas do crânio. Se cada expressão
fosse uma cabeça inteira nova, qualquer diferença no contorno faria o capacete "flutuar". Então:
  1. A cabeça do atlas fica SEM rosto: olhos, sobrancelhas e boca saem do desenho base, e o contorno é fechado onde o olho
     de longe saía para fora (faceless).
  2. Cada rosto é uma peça própria do atlas, com a mesma pintura do corpo (pele com sombreado, traço, branco dos olhos).
     Ela cobre só a zona do rosto e é desenhada logo depois da cabeça; cabelo e capacete vêm depois e servem em todos.

Fontes (art/src/rostos/*.png) são recortes das capturas de tela que o usuário mandou, só cabeça e ombros. O corpo é o mesmo
desenho do rascunho base, então cada recorte é encaixado no base por escala + deslocamento (busca por correlação e refino
pela distância entre os traços, fora da zona do rosto, que é o que mudou). Nada é redesenhado: o traço é o do usuário.

Rostos que o usuário não desenhou para o corpo feminino (medo, dor) são TRANSPLANTADOS do masculino: os olhos e a boca dele
vão para a cabeça feminina sem rosto, alinhados pelos dois olhos, com os cílios do rosto base feminino. Isso é um
substituto declarado em ART.md até existir o desenho feminino.

Unidades de crânio: 1 unidade = 1 px do atlas = 2 px do desenho; (0,0) = centro do crânio. As mesmas de body.js (SKR, SKULL).
"""
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage as ndi, optimize
from scipy.signal import fftconvolve

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'src' / 'rostos'
# centro do crânio em px do desenho (figura recortada por build-body.load_figure) — o mesmo ponto de body.js SKULL
SKULL = {'m': (290.0, 104.0), 'f': (264.0, 96.0)}
EYES = {'m': [(271, 138), (369, 147)], 'f': [(253, 133), (345, 137)]}   # um ponto dentro de cada olho do desenho base

# Cores fixas pintadas na camada de traço (não levam a cor da pele): branco do olho e dentes, marfim (sem uso hoje), boca aberta.
COL = {'w': (255, 255, 255), 'i': (240, 228, 196), 'b': (74, 28, 30)}
# Pontos (unidades de crânio) dentro das regiões fechadas que NÃO são pele, medidos em cada desenho.
# Corrigido (usuário: "o focinho de porco tem uma bochecha branca, os olhos tontos tem um olho branco"):
#  - a faixa entre o focinho e o contorno, nos dois orcs, é a bochecha do lado de longe, não uma presa: fica pele;
#  - no tonto feminino, o olho de longe é espiral sobre a pele, como o de perto e como os dois do tonto masculino.
SEEDS = {
    'bravo_m': [('w', -9.5, 17), ('w', 39.5, 21.5)],
    'bravo_f': [('w', -5.5, 18.5), ('w', 40.5, 20.5)],
    'm-orc':   [('w', -11.2, 18.9), ('w', 39.5, 18.1)],
    'm-medo':  [('w', -4.3, 15.3), ('w', 40.4, 18.2)],
    'm-dor':   [('w', -7.4, 19.2), ('w', 38.4, 18.6), ('w', 6.5, 47.1)],
    'm-tonto': [('b', 15.1, 52.0)],
    'f-orc':   [('w', -4.5, 15.6), ('w', 9.4, 15.9), ('w', 38.2, 19.5)],
    'f-tonto': [],
}
FACE_Z = [(-42, -34), (88, -34), (88, 98), (-42, 98)]          # zona do rosto (cortada depois pela região da cabeça no atlas)
EYE_Z = [(-42, -34), (88, -34), (88, 36), (-42, 36)]            # olhos e sobrancelhas: o que muda numa expressão do orc
MOUTH_Z = [(-24, 36), (32, 36), (32, 66), (-24, 66)]            # boca: redesenhada por cima da barba (só traço e cores)
# Focinho do orc (unidades de crânio, com folga). Fica na frente do olho de longe e por cima da barba.
SNOUT = {'m': [(4, 30), (8, 15), (20, 10), (34, 11), (43, 20), (44, 40), (49, 46), (49, 70), (36, 72), (20, 56), (6, 48)],
         'f': [(6, 24), (9, 10), (21, 6), (34, 8), (40, 18), (40, 30), (45, 34), (45, 62), (34, 64), (20, 46), (7, 40)]}
SNOUT_TOP = {'m': [(9, 38), (7, 27), (11.5, 22), (15.5, 18.8), (24, 17.3), (29.5, 18.5), (34.2, 22), (37, 26.5), (38, 29),
                   (47, 29.5), (47, 38)],
             'f': [(11, 38), (12.5, 26), (16.8, 17.5), (21.3, 11), (26, 8.7), (31, 11), (35, 14), (35.2, 30), (46, 30.5), (46, 38)]}
# Queixo do orc masculino: o usuário redesenhou a linha do queixo ~4 unidades para dentro da do base. Uma peça por cima não
# consegue apagar a linha de fora, então nessa faixa fica o queixo do desenho base (a diferença é invisível no tamanho do jogo).
JAW_KEEP_M = [(-52, 46), (-49, 56), (-41, 62), (-32, 66), (-23, 70), (-14, 74), (-5, 78), (0, 74), (0, 64), (-8, 61),
              (-17, 57), (-25, 53), (-33, 49), (-40, 44), (-44, 35), (-52, 36)]
FEATHER = 6          # px do desenho: a borda interna da peça do rosto some em degradê (o sombreado da pele não faz emenda)


def u2p(sx, ux, uy):
    cx, cy = SKULL[sx]; return cx + ux * 2, cy + uy * 2


def poly_mask(shape, sx, poly):
    im = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon([u2p(sx, x, y) for x, y in poly], fill=255)
    return np.array(im) > 0


def to_alpha(gray):
    """Mesma conversão de build-body.load_figure: preto = opaco."""
    return np.clip((235 - gray) / 235 * 255 * 1.15, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- encaixe
def register(fig_a, sx, crop_gray):
    """Escala s e deslocamento (tx, ty) que levam px do recorte para px da figura base: figura = s * recorte + t."""
    fig = fig_a > 110; H, W = fig.shape; cx, cy = SKULL[sx]
    yy, xx = np.mgrid[0:H, 0:W]
    face = (xx > cx - 70) & (xx < cx + 130) & (yy > cy - 60) & (yy < cy + 170)
    tgt = fig & ~face
    dt = ndi.distance_transform_edt(~tgt)
    ink = crop_gray < 128; ys, xs = np.where(ink)
    tb = ndi.gaussian_filter(tgt.astype(float), 3); best = None
    for s in np.arange(1.0, 1.6, 0.01):                         # busca grossa: correlação das tintas borradas
        h2, w2 = int(crop_gray.shape[0] * s), int(crop_gray.shape[1] * s)
        m = np.array(Image.fromarray((ink * 255).astype(np.uint8)).resize((w2, h2), Image.BILINEAR)).astype(float) / 255
        m = ndi.gaussian_filter(m, 3); m -= m.mean()
        cc = fftconvolve(tb, m[::-1, ::-1], mode='full')
        i = np.unravel_index(np.argmax(cc), cc.shape); v = cc[i] / np.sqrt((m * m).sum())
        if best is None or v > best[0]: best = (v, s, i[1] - (w2 - 1), i[0] - (h2 - 1))
    _, s, tx, ty = best
    sel = np.random.default_rng(1).choice(len(xs), min(len(xs), 30000), replace=False)
    px, py = xs[sel].astype(float), ys[sel].astype(float)

    def cost(p):                                                # refino: distância média (truncada) até o traço do base, fora do rosto
        s, tx, ty = p; X = px * s + tx; Y = py * s + ty
        ok = (X >= 0) & (X < W - 1) & (Y >= 0) & (Y < H - 1); X, Y = X[ok], Y[ok]
        fx = (X > cx - 70) & (X < cx + 130) & (Y > cy - 60) & (Y < cy + 170)
        return np.minimum(ndi.map_coordinates(dt, [Y[~fx], X[~fx]], order=1), 6).mean()
    r = optimize.minimize(cost, [s, tx, ty], method='Nelder-Mead', options=dict(xatol=1e-4, fatol=1e-5, maxiter=4000))
    return tuple(float(v) for v in r.x), float(r.fun)


def warp(shape, crop_gray, p):
    s, tx, ty = p; H, W = shape; yy, xx = np.mgrid[0:H, 0:W]
    return ndi.map_coordinates(crop_gray.astype(float), [(yy - ty) / s, (xx - tx) / s], order=1, cval=255)


# ---------------------------------------------------------------- cabeça sem rosto
def faceless(sx, a0):
    """Tira olhos, sobrancelhas e boca do desenho base e fecha o contorno onde o olho de longe saía para fora.
    O traço novo no vão do olho segue uma curva ajustada ao contorno logo acima e logo abaixo dele, com a espessura medida."""
    H, W = a0.shape; ink = a0 > 110; cx, cy = SKULL[sx]
    Z = poly_mask(a0.shape, sx, [(-40, -34), (85, -34), (85, 64), (-40, 64)])
    lab, n = ndi.label(~ndi.binary_dilation(ink, iterations=1))
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border.discard(0)
    sil = ~np.isin(lab, list(border))
    ex, ey = EYES[sx][1]; white = lab == lab[int(ey), int(ex)]
    ring = ndi.binary_dilation(white, iterations=9)
    ys, _ = np.where(ring); et, eb = ys.min(), ys.max()
    def edge(y):
        xs = np.where(sil[y, int(cx):])[0]; return int(cx) + xs.max() if len(xs) else None
    ws = ndi.distance_transform_edt(ink); lw = 2 * np.percentile(ws[ink], 97)
    pts = [(y, edge(y) - lw / 2) for y in list(range(et - 34, et - 6)) + list(range(eb + 6, eb + 34)) if edge(y) is not None]
    Y = np.array([p[0] for p in pts]); X = np.array([p[1] for p in pts])
    c = np.polyfit(Y, X, 3); r = X - np.polyval(c, Y); keep = np.abs(r) < 2.5 * np.std(r) + 0.5; c = np.polyfit(Y[keep], X[keep], 3)
    il, ni = ndi.label(ink); main = 1 + int(np.argmax(ndi.sum(ink, il, range(1, ni + 1))))
    feat = ink & Z & (il != main)                              # traços soltos dentro do rosto: olhos, sobrancelhas, boca
    cut = np.zeros_like(ink)
    for y in range(et - 14, eb + 15):
        cut[y, int(np.polyval(c, y) + lw / 2 + 1):int(cx + 200)] = True
    rm = feat | ((ring | white) & Z) | cut
    a1 = a0.copy(); a1[ndi.binary_dilation(rm, iterations=2) & ~(ink & (il == main) & ~ring & ~cut)] = 0
    for y in np.arange(et - 12, eb + 13, 0.25):
        xc = np.polyval(c, y); x0, x1 = int(xc - lw), int(xc + lw) + 1
        v = np.clip((lw / 2 + 0.6 - np.abs(np.arange(x0, x1) - xc)) / 1.2, 0, 1) * 255
        iy = int(round(y)); a1[iy, x0:x1] = np.maximum(a1[iy, x0:x1], v.astype(np.uint8))
    return a1


# ---------------------------------------------------------------- regiões fechadas de um desenho
def regions(a):
    ink = a > 110; lab, n = ndi.label(~ndi.binary_dilation(ink, iterations=1))
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border.discard(0)
    return ink, lab, border


def classify(sx, a, seeds):
    """Máscaras de cor fixa (branco/marfim/boca) a partir dos pontos medidos: a região que contém o ponto."""
    ink, lab, border = regions(a); out = {k: np.zeros_like(ink) for k in COL}
    for k, ux, uy in seeds:
        x, y = u2p(sx, ux, uy); L = lab[int(round(y)), int(round(x))]
        if L == 0 or L in border:                              # o ponto caiu no traço: pega a região mais perto
            d = ndi.distance_transform_edt(lab == 0, return_distances=False, return_indices=True)
            L = lab[d[0][int(round(y)), int(round(x))], d[1][int(round(y)), int(round(x))]]
        if L and L not in border: out[k] |= lab == L
    return out


# ---------------------------------------------------------------- composições no nível do desenho
def compose(sx, base, top, zone, keep, core=None):
    """Desenho = base fora da zona; topo dentro da zona, menos a máscara 'keep', que fica do base.
    Usado para o orc com outra expressão: olhos da expressão, focinho do orc por cima (ele fica na frente do olho de longe).
    As cores (branco do olho etc.) vêm de cada desenho de origem: o corte abre o anel do olho, e pintar a região no desenho
    já montado encheria o rosto inteiro de branco."""
    (ba, bc), (ta, tc) = base, top
    Zm = poly_mask(ba.shape, sx, zone) & ~keep
    col = {k: np.where(Zm, tc[k], bc[k]) for k in COL}
    # Dentro do pedaço do focinho que fica do orc, o branco do olho do orc só continua onde a expressão também tem olho:
    # senão o olho tonto (espiral sobre a pele) ganhava uma lasca branca ao lado do focinho.
    K = poly_mask(ba.shape, sx, zone) & keep
    col['w'] = np.where(K, bc['w'] & ndi.binary_dilation(tc['w'], iterations=3), col['w'])
    a = np.where(Zm, ta, ba)
    if core is not None:
        # O traço do olho da expressão continua dentro do recorte, fora do miolo do focinho: sem ele, entre o fim do traço do olho
        # e o traço do focinho sobrava pele sem contorno, e o branco do olho escapava por ali (orca com medo, olho de perto).
        band = K & ~ndi.binary_dilation(core, iterations=2) & ndi.binary_dilation(tc['w'], iterations=8)
        a = np.where(band, np.maximum(a, ta), a)
        # Branco sempre cercado de traço: a região branca começa 1 px dentro do traço, então a 2-3 px dela tem de haver traço.
        # Onde não há (o fim do traço do olho encostando no focinho), o branco tocava a pele direto e aparecia uma lasca cor de
        # pele no contorno. Fecha só ali, na mesma distância do resto do contorno, sem engrossar os outros traços.
        w = col['w']; d1, d2, d3, d4 = (ndi.binary_dilation(w, iterations=i) for i in (1, 2, 3, 4))
        leak = d3 & ~d2 & (a <= 110) & poly_mask(ba.shape, sx, zone)
        fix = ndi.binary_dilation(leak, iterations=2) & d4 & ~d1
        a = np.where(fix, np.maximum(a, 255), a)
    return a, col


SNOUT_IN = {'m': (27.2, 30.8), 'f': (22.9, 28.5)}           # um ponto no miolo do focinho (unidades de crânio)


def snout_keep(sx, oa):
    """Parte de cima do focinho do orc: na troca de expressão ela fica do orc, porque o focinho está na frente do olho de longe.
    O contorno do focinho não é fechado (abre para a boca e para a bochecha), então o polígono medido (SNOUT_TOP) só limita a
    busca; dentro dele fica do orc apenas o MIOLO do focinho e o traço em volta. As faixas de bochecha entre o traço do focinho
    e o polígono vêm da expressão: antes elas ficavam do orc (pele), e o branco de um olho grande (medo, dor) terminava na
    borda do polígono, sem contorno, como uma lasca branca ao lado do focinho."""
    K = poly_mask(oa.shape, sx, SNOUT_TOP[sx]); ink = oa > 110
    lab, n = ndi.label(~ndi.binary_dilation(ink, iterations=1) & K)
    x, y = u2p(sx, *SNOUT_IN[sx]); H, W = oa.shape; yy, xx = np.mgrid[0:H, 0:W]
    disk = (xx - x) ** 2 + (yy - y) ** 2 < 12 ** 2
    ids, cnt = np.unique(lab[disk & (lab > 0)], return_counts=True)
    core = lab == ids[np.argmax(cnt)]                         # a região com mais área perto do ponto: o miolo
    near = ndi.binary_dilation(core, iterations=16)
    stroke = (oa > 20) & near                                  # o traço do focinho (com a borda suavizada) e as narinas
    lab2, n2 = ndi.label(stroke | ndi.binary_dilation(core, iterations=2))
    keepc = np.isin(lab2, np.unique(lab2[core]))               # só o que está ligado ao miolo (não o traço de outra coisa)
    return K & keepc, core


def features(sx, a, col):
    """Só olhos/sobrancelhas/boca de um desenho (sem o contorno da cabeça)."""
    ink = a > 110; Z = poly_mask(a.shape, sx, FACE_Z)
    il, ni = ndi.label(ink); main = 1 + int(np.argmax(ndi.sum(ink, il, range(1, ni + 1))))
    anyc = col['w'] | col['i'] | col['b']
    keep = (ink & Z & (il != main)) | (ink & ndi.binary_dilation(anyc, iterations=7))
    keep = ndi.binary_dilation(keep, iterations=2) & (a > 0)
    return np.where(keep, a, 0).astype(np.uint8)


def transplant(sx_from, sx_to, src, blank_to, lashes_src=None):
    """Leva olhos e boca de um desenho masculino para a cabeça feminina sem rosto, alinhando os dois olhos (semelhança)."""
    a_from, col_from = src
    fa = features(sx_from, a_from, col_from)
    (m1, m2), (f1, f2) = EYES[sx_from], EYES[sx_to]
    vm, vf = np.subtract(m2, m1), np.subtract(f2, f1)
    s = np.hypot(*vf) / np.hypot(*vm); th = np.arctan2(vf[1], vf[0]) - np.arctan2(vm[1], vm[0])
    R = s * np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
    H, W = blank_to.shape; yy, xx = np.mgrid[0:H, 0:W]
    Ri = np.linalg.inv(R); dx, dy = xx - f1[0], yy - f1[1]
    sxp = Ri[0, 0] * dx + Ri[0, 1] * dy + m1[0]; syp = Ri[1, 0] * dx + Ri[1, 1] * dy + m1[1]
    ft = ndi.map_coordinates(fa.astype(float), [syp, sxp], order=1, cval=0)
    col = {k: ndi.map_coordinates(col_from[k].astype(float), [syp, sxp], order=1, cval=0) > 0.5 for k in COL}
    a = blank_to.astype(float)
    # dentro dos olhos transplantados não pode passar o contorno da cabeça (o olho de longe sai para fora dela)
    a[ndi.binary_dilation(col['w'] | col['i'] | col['b'], iterations=1)] = 0
    a = np.maximum(a, ft)
    if lashes_src is not None:                                 # cílios: os do rosto base feminino, presos à borda de fora de cada olho
        a = np.maximum(a, lash_fit(sx_to, lashes_src, col['w']))
    return np.clip(a, 0, 255).astype(np.uint8), col


def lash_fit(sx, src, white_t):
    """Cílios do rosto base feminino: traço numa caixa à esquerda do olho de perto e à direita do olho de longe que fica a mais
    de 7 px do branco do olho (o contorno do olho fica dentro disso; os cílios saem para fora). Cada grupo vai para a borda de
    fora do olho transplantado correspondente, na altura do centro dele."""
    la, col = src; H, W = la.shape; out = np.zeros((H, W)); cx, cy = SKULL[sx]
    ink = la > 110; wb = col['w']
    def eyes(m):
        l, n = ndi.label(m); e = [np.where(l == i) for i in range(1, n + 1)]
        e = [x for x in e if len(x[0]) > 150]; return sorted(e, key=lambda q: q[1].mean())
    eb, et = eyes(wb), eyes(white_t)
    if len(eb) < 2 or len(et) < 2: return out
    far_d = ndi.binary_dilation(wb, iterations=7)
    for side, box in (('near', (-40, -20, 4, 34)), ('far', (50, 68, 6, 36))):
        x0, y0 = u2p(sx, box[0], box[2]); x1, y1 = u2p(sx, box[1], box[3])
        B = np.zeros_like(ink); B[int(y0):int(y1), int(x0):int(x1)] = True
        grp = ink & B & ~far_d
        if not grp.any(): continue
        (by, bx), (ty, tx) = (eb[0], et[0]) if side == 'near' else (eb[-1], et[-1])
        dx = (tx.min() - bx.min()) if side == 'near' else (tx.max() - bx.max())
        dy = ty.mean() - by.mean()
        g = np.where(ndi.binary_dilation(grp, iterations=1), la, 0).astype(float)
        out = np.maximum(out, ndi.shift(g, (dy, dx), order=1, cval=0))
    return out


# ---------------------------------------------------------------- todos os desenhos de rosto de um corpo
CROPS = {'m': ['m-orc', 'm-medo', 'm-dor', 'm-tonto'], 'f': ['f-orc', 'f-tonto']}
EXPR = ('medo', 'dor', 'tonto')
_DRAW = {}


def drawings(sx, a0, a1, log):
    """{nome: (alfa do desenho em px da figura, pontos das regiões coloridas)} para: bravo (o rascunho base), medo, dor, tonto,
    orc e orc_<expressão>. O masculino precisa ser feito antes do feminino (o feminino toma emprestado medo e dor dele)."""
    D = {'bravo': (a0, classify(sx, a0, SEEDS['bravo_' + sx]))}
    for name in CROPS[sx]:
        g = np.array(Image.open(SRC / f'{name}.png').convert('L')).astype(float)
        p, err = register(a0, sx, g)
        log.append(f'{name}: escala {p[0]:.4f}, deslocamento ({p[1]:.1f}, {p[2]:.1f}) px, erro médio {err:.2f} px')
        a = to_alpha(warp(a0.shape, g, p)); D[name.split('-', 1)[1]] = (a, classify(sx, a, SEEDS[name]))
    if sx == 'f':
        M = _DRAW['m']
        for k in ('medo', 'dor'):
            D[k] = transplant('m', 'f', M[k], a1, D['bravo'])
            log.append(f'f-{k}: transplantado do masculino (olhos e boca), cílios do rosto base feminino')
    keep, core = snout_keep(sx, D['orc'][0])
    crop = D['orc']                                             # o rosto do usuário com focinho: daqui sai SÓ o focinho
    for k in EXPR:
        D['orc_' + k] = compose(sx, crop, D[k], EYE_Z, keep, core)
    # Os olhos são os do próprio rosto (usuário: "Remova esses olhos/rosto do jogo, é muito feio"): os do recorte, quadrados e com a
    # ruga na testa, saem; o focinho fica o mesmo (usuário: "o antigo tava bem melhor"). No 'm' o recorte fica inteiro: é a fonte
    # de onde racas.py corta o focinho das outras cabeças.
    if sx == 'f': D['orc'] = compose(sx, crop, D['bravo'], EYE_Z, keep, core)
    _DRAW[sx] = D
    return D


def layers(sx, a, col, Zm, fz, H, ink_grow):
    """Camadas da peça do rosto, com a MESMA receita das peças do corpo (build-body): traço engrossado e suavizado,
    cores fixas por baixo do traço, pele com sombreado perto do traço. Alfa multiplicado pela zona (com degradê)."""
    h, w = a.shape; ink = a > 110
    inkd = ndi.binary_dilation(ink, iterations=2); lab, n = ndi.label(~inkd)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border.discard(0)
    interior = (lab > 0) & ~np.isin(lab, list(border))
    sil = ndi.binary_fill_holes(interior | inkd)
    fill = (ndi.binary_closing(interior, iterations=3) | ndi.binary_dilation(interior, iterations=ink_grow + 3)) & ~ink
    near = {k: ndi.binary_dilation(col[k], iterations=ink_grow + 2) & sil & ~ink for k in COL}
    anyc = near['w'] | near['i'] | near['b']
    skin = fill & sil & ~anyc
    yy = np.mgrid[0:h, 0:w][0]
    shade = (1.0 - 0.26 * np.exp(-ndi.distance_transform_edt(~ink) / 15.0)) * (1.0 - 0.07 * (yy / H))
    k = (fz * Zm).astype(float)
    Ls = np.zeros((h, w, 4), np.uint8); g = np.clip(shade * 255, 0, 255).astype(np.uint8)
    Ls[..., 0] = Ls[..., 1] = Ls[..., 2] = g; Ls[..., 3] = (ndi.gaussian_filter(skin.astype(float), 0.7) * 255 * k).astype(np.uint8)
    C = np.zeros((h, w, 4), np.uint8)
    for kk, rgb in COL.items(): C[near[kk]] = rgb + (255,)
    ink_soft = ndi.gaussian_filter(np.maximum(a.astype(float), ndi.binary_dilation(ink, iterations=ink_grow) * 255.0), 0.8)
    Li = np.zeros((h, w, 4), np.uint8); Li[..., 3] = np.clip(ink_soft, 0, 255).astype(np.uint8)
    im = Image.fromarray(C, 'RGBA'); im.alpha_composite(Image.fromarray(Li, 'RGBA')); Li = np.array(im)
    Li[..., 3] = (Li[..., 3] * k).astype(np.uint8)
    return Li, Ls, ink


def build_faces(sx, a0, a1, head_region, sil, H, ink_grow, log):
    """Peças por rosto: 'face' (cobre a zona do rosto) e 'front' (o que volta por cima da barba: a boca; no orc, o focinho)."""
    D = drawings(sx, a0, a1, log); out = {}
    shape = a0.shape
    # região da cabeça no atlas + o fundo colado nela: o queixo do orc feminino é maior que o do base e passava do limite
    hr = ndi.binary_dilation(head_region, iterations=2) | (~sil & (ndi.distance_transform_edt(~head_region) < 24))
    for name, (a, col) in D.items():
        poly = poly_mask(shape, sx, FACE_Z)
        if sx == 'm' and name.startswith('orc'): poly &= ~poly_mask(shape, sx, JAW_KEEP_M)
        fz = np.clip(ndi.distance_transform_edt(poly) / FEATHER, 0, 1)
        # ...e o rosto do próprio desenho com o contorno (o queixo do orc feminino desce sobre o pescoço do tronco; a cabeça é
        # desenhada depois do tronco, então a peça pode passar por cima dele)
        lab, n = ndi.label(~ndi.binary_dilation(a > 110, iterations=1)); x, y = u2p(sx, -20, 44)   # bochecha: fora dos olhos e da boca em todos os rostos
        R = lab == lab[int(y), int(x)]
        own = ndi.binary_dilation(R, iterations=12) if lab[int(y), int(x)] and R.sum() < 2 * head_region.sum() else np.zeros_like(R)
        Zm = poly & (hr | own)
        Li, Ls, ink = layers(sx, a, col, Zm, fz, H, ink_grow)
        out['face:' + name] = (Li, Ls, Zm)
        if name.startswith('orc'):
            fm = poly_mask(shape, sx, SNOUT[sx]) & Zm
            out['front:' + name] = (np.where(fm[..., None], Li, 0).astype(np.uint8), np.where(fm[..., None], Ls, 0).astype(np.uint8), fm)
        else:
            il, ni = ndi.label(ink); main = 1 + int(np.argmax(ndi.sum(ink, il, range(1, ni + 1))))
            MZ = poly_mask(shape, sx, MOUTH_Z)
            c = (col['w'] | col['i'] | col['b']) & MZ
            fm = ndi.binary_dilation(((ink & (il != main)) & MZ) | c, iterations=4) & Zm
            Li2 = np.where(fm[..., None], Li, 0).astype(np.uint8)
            out['front:' + name] = (Li2, np.zeros_like(Ls), fm)
    return out
