"""Rostos e medidas dos corpos das origens (anão, elfo, orc), a partir dos rascunhos do usuário (chamado por build-body.py).

O usuário desenhou um corpo masculino por origem, no mesmo traço e na mesma pose do rascunho humano, cada um com o rosto "bravo".
As outras expressões (medo, dor, tonto) e o focinho de porco só existem desenhados na cabeça humana (art/src/rostos). Pedido do
usuário: "ajustar as expressões, e formas de rosto como o focinho de porco" a cada cabeça nova. Então:

  1. Ajuste humano -> origem (W). Os olhos dos quatro desenhos têm o mesmo tamanho e o mesmo espaço entre eles; o que muda é onde
     ficam a boca e o queixo (o elfo e o orc têm o queixo bem mais curto que o humano). W é a semelhança que leva os dois olhos
     humanos aos dois olhos da origem, mais um deslocamento que cresce do olho até a boca e da boca até o queixo (por faixa de altura).
     Assim a boca humana cai na boca da origem e o focinho, que vai do olho à boca, encolhe junto com o rosto.
  2. Cabeça sem rosto: olhos, sobrancelhas e boca saem (só o traço de dentro; o contorno fica). O olho de longe sai para fora do
     contorno: ali o contorno é refeito por uma curva ajustada ao contorno acima e abaixo dele (como em rostos.faceless). A orelha
     de longe do elfo e do orc, colada no olho, volta depois.
  3. Expressões: os olhos e a boca de cada expressão humana (rostos.features) passam por W e vão para a cabeça sem rosto.
     As presas do orc (desenho dele) voltam por cima em todas as expressões.
  4. Focinho: os olhos bravos da própria origem + o focinho do desenho humano (só o que fica dentro do polígono do focinho), por W.
     "Focinho com outra expressão" sai de rostos.compose, como no humano.

Tudo é o traço do usuário: nada é redesenhado, só recortado, deslocado e recomposto. Substituto declarado (ART.md): as expressões
das origens são as do humano encaixadas; quando houver desenho próprio de cada origem, ele entra no lugar.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
import rostos

# Medidas no desenho de cada origem (px do desenho recortado por build-body.load_figure).
#  eyes: um ponto dentro de cada olho (perto, longe); eye_zone / mouth_zone: onde ficam os traços do rosto que saem;
#  ear_far: a orelha de longe (volta depois de refazer o contorno); ear_near: a orelha de perto (fica fora da medida do crânio);
#  tusks: presas do orc (traço dentro do polígono + marfim a partir dos pontos).
RACE = {
    'anao': dict(eyes=[(222, 139), (316, 148)], eye_zone=[(178, 92), (348, 92), (348, 174), (178, 174)],
                 mouth_zone=[(198, 184), (288, 184), (288, 218), (198, 218)], ear_far=None,
                 ear_near=[(50, 92), (112, 92), (116, 180), (50, 180)], tusks=None),
    'elfo': dict(eyes=[(285, 134), (382, 143)], eye_zone=[(238, 92), (408, 92), (408, 174), (238, 174)],
                 mouth_zone=[(288, 184), (342, 184), (342, 208), (288, 208)], ear_far=[(396, 108), (428, 90), (438, 98), (414, 142), (404, 164), (396, 164)],
                 ear_near=[(95, 50), (210, 75), (246, 108), (246, 182), (186, 182)], tusks=None),
    'orc': dict(eyes=[(297, 135), (397, 143)], eye_zone=[(248, 92), (416, 92), (416, 174), (248, 174)],
                mouth_zone=[(284, 170), (406, 170), (406, 222), (284, 222)], mouth=(339, 208, 105), ear_far=[(408, 82), (442, 74), (446, 90), (426, 142), (416, 164), (404, 164), (404, 100)],
                ear_near=[(100, 15), (220, 60), (256, 110), (256, 184), (190, 184)],
                tusks=dict(poly=[[(292, 172), (326, 172), (332, 213), (288, 213)], [(374, 184), (401, 184), (401, 218), (372, 218)]], seeds=[(311, 199), (391, 207)])),
    # lw: o traço do maxilar deste desenho é bem mais grosso que o da frente do rosto (o contorno refeito ao lado do olho saía um borrão).
    # mx: a boca brava dele é um risco curto; medindo por ela, a boca das outras expressões encolhia demais.
    'humano': dict(lw=8.5, mx=0.85, eyes=[(278, 138), (365, 144)], eye_zone=[(240, 92), (408, 92), (408, 172), (240, 172)],
                   mouth_zone=[(284, 186), (336, 186), (336, 212), (284, 212)], ear_far=None,
                   ear_near=[(165, 104), (228, 104), (232, 192), (165, 192)], tusks=None),
}
HUM_MOUTH_BOX = (240, 176, 354, 226)      # boca do rascunho humano masculino (px da figura; a linha do maxilar fica abaixo, em y≈244)
G = {}                                    # por origem: semelhança, âncoras e deslocamentos de W, e o que a montagem precisa guardar
HUM = {}                                  # cabeça humana masculina sem rosto (calculada uma vez)


def _poly(shape, pts):
    im = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.array(im) > 0


def _ext(a):
    """Fundo de verdade: o que está fora do traço e encosta na borda da imagem."""
    lab, _ = ndi.label(~ndi.binary_dilation(a > 110, iterations=1))
    b = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); b.discard(0)
    return np.isin(lab, list(b))


def _white(a, pt):
    lab, _ = ndi.label(~ndi.binary_dilation(a > 110, iterations=1)); return lab == lab[pt[1], pt[0]]


def _cen(m):
    ys, xs = np.where(m); return np.array([xs.mean(), ys.mean()])


def _mouth(a, box, at=None):
    """Centro do traço da boca e o queixo logo abaixo dele. A boca = os traços SOLTOS que cabem inteiros na caixa (o maxilar e o contorno
    são um traço só com a cabeça inteira e ficam de fora; a primeira versão pegava o maxilar junto e a boca encaixada subia 26 px).
    at = (x, y, largura) medidos à mão, para a boca que encosta em outro traço (a do orc liga nas presas e no contorno).
    Devolve também a largura da boca (a boca humana encaixada ganha a largura da boca da origem).
    Queixo: descendo pela coluna do centro da boca, o primeiro traço depois do da própria boca."""
    x0, y0, x1, y1 = box; ink = a > 110
    if at is None:
        lab, n = ndi.label(ink, structure=np.ones((3, 3))); m = np.zeros_like(ink)
        for sl, i in zip(ndi.find_objects(lab), range(1, n + 1)):
            if sl[0].start >= y0 and sl[0].stop <= y1 and sl[1].start >= x0 and sl[1].stop <= x1 and (lab[sl] == i).sum() > 30: m |= lab == i
        c = _cen(m)
        xs = np.where(m.any(0))[0]; wd = float(xs.max() - xs.min() + 1)
    else: c, wd = np.array(at[:2], float), float(at[2])
    x = int(round(c[0])); col = ink[:, x]; y = int(round(c[1]))
    while y < len(col) and not col[y]: y += 1          # chega no traço da boca (se o centro caiu ao lado dele)
    while y < len(col) and col[y]: y += 1              # e passa por ele
    y0c = y + int(np.argmax(col[y:])); y1c = y0c
    while y1c + 1 < len(col) and col[y1c + 1]: y1c += 1
    return c, np.array([c[0], (y0c + y1c) / 2]), wd


def _sim(p1, p2, q1, q2):
    """Semelhança (escala, giro, translação) que leva p1->q1 e p2->q2, como matriz 2x3."""
    vp, vq = np.subtract(p2, p1), np.subtract(q2, q1)
    s = np.hypot(*vq) / np.hypot(*vp); th = np.arctan2(vq[1], vq[0]) - np.arctan2(vp[1], vp[0])
    A = s * np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
    return np.c_[A, np.asarray(q1) - A @ np.asarray(p1)]


def setup(key, a0):
    """Mede o desenho da origem e monta W (humano -> origem). Precisa do humano masculino já montado (rostos._DRAW['m'])."""
    R = RACE[key]; ah = rostos._DRAW['m']['bravo'][0]
    he = [_cen(_white(ah, p)) for p in rostos.EYES['m']]; re = [_cen(_white(a0, p)) for p in R['eyes']]
    hm, hc, hw = _mouth(ah, HUM_MOUTH_BOX)
    mb = np.array(R['mouth_zone']); rm, rc, rw = _mouth(a0, (mb[:, 0].min(), mb[:, 1].min(), mb[:, 0].max(), mb[:, 1].max()), R.get('mouth'))
    if 'a1' not in HUM: HUM['a1'] = rostos.faceless('m', ah)        # a cabeça humana sem rosto: o que a expressão tem A MAIS que ela é o rosto
    T = _sim(he[0], he[1], re[0], re[1])
    f = lambda p: T[:, :2] @ p + T[:, 2]
    ye, ym, yc = (he[0][1] + he[1][1]) / 2 + 14, hm[1], hc[1]        # faixas: olhos (fixos) | até a boca | até o queixo
    om = rm - f(hm); oc = np.array([om[0], (rc - f(hc))[1]])
    # Largura da boca: a boca humana (de qualquer expressão) ganha a largura da boca da origem, crescendo dos olhos até a boca.
    # O orc tem a boca de presa a presa (quase o dobro da humana); a do elfo é curta (as bocas humanas batiam no maxilar dele).
    mx = R.get('mx') or float(np.clip(rw / hw, 0.65, 1.9))
    G[key] = dict(T=T, Ti=np.linalg.inv(np.r_[T, [[0, 0, 1]]])[:2], ys=(ye, ym, yc), off=(np.zeros(2), om, oc),
                  eyes=re, eyes_h=he, mouth=rm, chin=rc, a0=a0, mx=mx, hmouth=hm)
    if key not in rostos.SKULL:                                     # tabelas do rostos.py para a origem (pelas mesmas unidades do humano)
        rostos.SKULL[key] = tuple(W(key, *rostos.SKULL['m']))
        for D in (rostos.SNOUT, rostos.SNOUT_TOP, rostos.SNOUT_IN): D[key] = D['m']
    return G[key]


def _off(key, y):
    (ye, ym, yc), (o0, om, oc) = G[key]['ys'], G[key]['off']
    y = np.asarray(y, float)[..., None]
    t1 = np.clip((y - ye) / (ym - ye), 0, 1); t2 = np.clip((y - ym) / (yc - ym), 0, 1)
    return o0 + (om - o0) * t1 + (oc - om) * t2


def W(key, x, y):
    T = G[key]['T']; return T[:, :2] @ np.array([x, y], float) + T[:, 2] + _off(key, y)[0]


def Wm(key, x, y, cx):
    """W com a boca da expressão (centro cx, px humanos) posta no centro da boca da origem e com a largura dela (ver warp)."""
    g = G[key]; p = W(key, x, y); c0 = W(key, cx, g['hmouth'][1])[0]
    return np.array([g['mouth'][0] + (p[0] - c0) * g['mx'], p[1]])


def warp(key, img, shape, order=1, cval=0.0, mouth=None):
    """Leva uma imagem em px da figura humana para px da origem (inverso de W, por iteração: o deslocamento depende da altura).
    mouth = x do centro da boca da expressão (px humanos): a imagem (só a boca) é levada por W e depois esticada em x para a largura
    da boca da origem, com o centro dela no centro da boca da origem. Só a boca: esticar o rosto inteiro entortava a espiral do tonto."""
    H, Wd = shape; yy, xx = np.mgrid[0:H, 0:Wd].astype(float); Ti = G[key]['Ti']; g = G[key]
    if mouth is not None:
        c0 = W(key, mouth, g['hmouth'][1])[0]
        xx = c0 + (xx - g['mouth'][0]) / g['mx']
    hx = Ti[0, 0] * xx + Ti[0, 1] * yy + Ti[0, 2]; hy = Ti[1, 0] * xx + Ti[1, 1] * yy + Ti[1, 2]
    for _ in range(6):
        o = _off(key, hy); qx, qy = xx - o[..., 0], yy - o[..., 1]
        hx = Ti[0, 0] * qx + Ti[0, 1] * qy + Ti[0, 2]; hy = Ti[1, 0] * qx + Ti[1, 1] * qy + Ti[1, 2]
    return ndi.map_coordinates(np.asarray(img, float), [hy, hx], order=order, cval=cval)


# rostos.poly_mask/classify/compose/snout_keep passam a entender as origens: unidades do crânio humano levadas por W
_u2p0 = rostos.u2p
def _u2p(sx, ux, uy):
    if sx in G: return tuple(W(sx, *_u2p0('m', ux, uy)))
    return _u2p0(sx, ux, uy)
rostos.u2p = _u2p


# ---------------------------------------------------------------- cabeça sem rosto
def faceless(key, a0):
    R = RACE[key]; H, Wd = a0.shape; ink = a0 > 110
    ext = _ext(a0)
    ws = ndi.distance_transform_edt(ink); lw = R.get('lw') or 2 * np.percentile(ws[ink], 97)
    contour = ink & ndi.binary_dilation(ext, iterations=int(lw) + 2)      # o traço que encosta no fundo: contorno da cabeça
    EZ, MZ = _poly(a0.shape, R['eye_zone']), _poly(a0.shape, R['mouth_zone'])
    rm_e, rm_m = (a0 > 0) & EZ & ~contour, (a0 > 0) & MZ & ~contour
    # olho de longe: o contorno é refeito numa curva ajustada a ele acima e abaixo do olho (sem a orelha de longe no caminho)
    white = _white(a0, R['eyes'][1]); ring = ndi.binary_dilation(white, iterations=9)
    ys, _ = np.where(ring); et, eb = ys.min(), ys.max()
    sil = ~ext; ear = _poly(a0.shape, R['ear_far']) if R['ear_far'] else np.zeros_like(ink)
    cx = int(W(key, *rostos.SKULL['m'])[0])
    def edge(y):
        if ear[y].any(): return None
        xs = np.where(sil[y, cx:])[0]; return cx + xs.max() if len(xs) else None
    rows = list(range(et - 60, et - 4)) + list(range(eb + 4, eb + 40))
    pts = [(y, edge(y) - lw / 2) for y in rows if 0 <= y < H and edge(y) is not None]
    Y = np.array([p[0] for p in pts]); X = np.array([p[1] for p in pts])
    c = np.polyfit(Y, X, 2); r = X - np.polyval(c, Y); keep = np.abs(r) < 2.5 * np.std(r) + 0.5; c = np.polyfit(Y[keep], X[keep], 2)
    cut = np.zeros_like(ink)
    for y in range(et - 10, eb + 11): cut[y, int(np.polyval(c, y) + lw / 2 + 1):] = True
    rm = rm_e | rm_m | ((ring | white) & EZ) | (cut & EZ)
    a1 = a0.copy(); a1[ndi.binary_dilation(rm, iterations=2) & ~(contour & ~ring & ~cut)] = 0
    for y in np.arange(et - 8, eb + 9, 0.25):
        xc = np.polyval(c, y); x0, x1 = int(xc - lw), int(xc + lw) + 1
        v = np.clip((lw / 2 + 0.6 - np.abs(np.arange(x0, x1) - xc)) / 1.2, 0, 1) * 255
        iy = int(round(y)); a1[iy, x0:x1] = np.maximum(a1[iy, x0:x1], v.astype(np.uint8))
    if R['ear_far']:
        # A orelha de longe volta. Corrigido (usuário: "a orelha tá branca"): ela voltava com o anel do olho de longe junto (o anel é
        # mais grosso que a folga de 4 px usada), e o miolo dela virava um borrão de traço. Agora sai o anel do lado de DENTRO do
        # contorno refeito; o pedaço do anel do lado de fora fica e fecha a base da orelha contra o contorno (no desenho, a orelha
        # nasce do olho), e o miolo fechado vira pele.
        yy, xx = np.mgrid[0:H, 0:Wd]
        ringL = ndi.binary_dilation(white, iterations=int(lw) + 3) & (xx < np.polyval(c, yy) + lw / 2 + 1)
        back = ear & ~ringL & ~white
        a1 = np.where(back, np.maximum(a1, a0), a1)
    # o bravo da origem sem a boca (base do focinho: os olhos são os dele) e a máscara do que saiu da boca
    am = a0.copy(); am[ndi.binary_dilation(rm_m, iterations=2) & ~contour] = 0
    G[key].update(a1=a1, a_nomouth=am, lw=lw, fit=c, eyeband=(et, eb), mouth_ink=(a0 > 110) & ndi.binary_dilation(rm_m, iterations=2) & ~contour)
    return a1


# ---------------------------------------------------------------- expressões
MOUTH_ZB = [(-32, 34), (42, 34), (42, 72), (-32, 72)]          # boca das expressões humanas, com folga (unidades de crânio)
# Focinho do desenho humano (px da figura humana): o disco com as narinas, a ponte até a sobrancelha e os lábios. Fora dele: o olho
# de perto, o contorno da frente do rosto, a linha do queixo redesenhada e a bochecha do lado de longe (ver rostos.JAW_KEEP_M).
SNOUT_H = [(305, 148.3), (313.3, 140), (330, 135), (350, 123.3), (365, 120.7), (367.3, 126.7), (367.3, 200), (358.7, 207.3),
           (356.7, 232.7), (310.7, 232.7), (310.7, 220), (300, 215), (293.3, 200), (296.7, 186.7)]
SNOUT_TOP_H, SNOUT_LIP_H = (333.0, 143.0), 226.7     # topo do disco e fundo do lábio de baixo (px humanos); o queixo humano fica em 243,5


def _hpoly(shape, poly):
    """Polígono em unidades do crânio humano, em px da figura humana."""
    return rostos.poly_mask(shape, 'm', poly)


def _feat(a, col, zone):
    """O rosto de um desenho humano: o traço que ele tem A MAIS que a cabeça humana sem rosto, dentro da zona.
    Corrigido: a primeira versão usava rostos.features (traços soltos do contorno), como no transplante para o corpo feminino. Nas
    cabeças das origens isso perdia tudo o que encosta no contorno: a espiral do olho de longe (tonto), o olho grande de longe (medo)
    e o focinho, que sai do contorno do rosto. Os rostos foram encaixados no desenho base, então o contorno deles coincide com o da
    cabeça sem rosto e sai na subtração; o que sobra é o que muda: olhos, sobrancelhas, boca, focinho, com a parte que passa do contorno."""
    ink = a > 110; base = ndi.binary_dilation(HUM['a1'] > 110, iterations=2)
    anyc = col['w'] | col['i'] | col['b']
    keep = ((ink & ~base) | (ink & ndi.binary_dilation(anyc, iterations=7))) & zone
    keep = ndi.binary_dilation(keep, iterations=2) & (a > 0)
    return np.where(keep, a, 0).astype(np.uint8)


def _eyes_col(key, a):
    R = RACE[key]; out = {k: np.zeros(a.shape, bool) for k in rostos.COL}
    for p in R['eyes']: out['w'] |= _white(a, p)
    return out


def _tusks(key, a0):
    """Presas do orc: traço (perto do marfim) e marfim, uma por polígono, com o ponto do lábio de baixo onde cada uma nasce."""
    R = RACE[key]
    if not R['tusks']: return []
    ink = a0 > 110; out = []
    for pts, seed in zip(R['tusks']['poly'], R['tusks']['seeds']):
        iv = _white(a0, seed); m = _poly(a0.shape, pts)
        line = (a0 > 0) & m & ndi.binary_dilation(iv, iterations=int(G[key]['lw']) + 3)
        ys, xs = np.where(iv); bx = int(round(xs.mean())); y = ys.max() + 1
        while y < a0.shape[0] and ink[y, bx]: y += 1                # desce pelo traço de baixo da presa até o fim do lábio
        out.append(dict(ink=np.where(line, a0, 0).astype(float), iv=iv, bx=bx, by=y - 1))
    return out


def _put_tusks(key, a, col, mouth, log=None, name=''):
    """As presas acompanham a boca de cada rosto: cada uma desce/sobe até o lábio de baixo da boca nova (o ponto mais baixo do traço
    da boca na coluna dela) e, se a boca for mais estreita, chega para dentro até a ponta da boca. Sem isso elas ficavam onde a boca
    brava do orc estava e flutuavam no meio do rosto nas outras expressões."""
    T = G[key]['tusks']
    if not T or not mouth.any(): return a, col
    xs = np.where(mouth.any(0))[0]; x0, x1 = xs.min(), xs.max()
    a = a.astype(float); col = dict(col)
    for t in T:
        bx = int(np.clip(t['bx'], x0 + 8, x1 - 8)); cs = np.where(mouth[:, bx])[0]
        if not len(cs): continue
        dx, dy = bx - t['bx'], cs.max() - t['by']
        ti = ndi.shift(t['ink'], (dy, dx), order=1, cval=0); iv = ndi.shift(t['iv'].astype(float), (dy, dx), order=0, cval=0) > 0.5
        a[iv] = 0; a = np.maximum(a, ti)
        col['i'] = col['i'] | iv; col['w'] = col['w'] & ~iv; col['b'] = col['b'] & ~ndi.binary_dilation(iv, iterations=1)
        if log is not None: log.append(f'{key}-{name}: presa movida ({dx}, {dy}) px até o lábio')
    return np.clip(a, 0, 255).astype(np.uint8), col


def drawings(key, a0, a1, log):
    M = rostos._DRAW['m']; shape = a0.shape; g = G[key]; hs = M['bravo'][0].shape
    g['tusks'] = _tusks(key, a0)
    own, mouth = {}, {}
    grow = lambda m: ndi.binary_dilation(ndi.binary_fill_holes(m), iterations=7)
    tk_ink = lambda a, col: (a > 110) & ndi.binary_dilation(col['i'], iterations=int(g['lw']) + 4)      # traço das presas onde elas estão
    # bravo: o próprio desenho da origem
    bc = _eyes_col(key, a0)
    for t in g['tusks']: bc['i'] |= t['iv']
    D = {'bravo': (a0, bc)}
    mouth['bravo'] = g['mouth_ink']; own['bravo'] = grow(bc['w'] | bc['i'])
    # medo, dor, tonto: o rosto humano (olhos, sobrancelhas, boca) levado por W, a boca com a largura da boca da origem
    zone = _hpoly(hs, rostos.EYE_Z) | _hpoly(hs, MOUTH_ZB)
    mz_h = _hpoly(hs, MOUTH_ZB) & ~_hpoly(hs, rostos.EYE_Z)
    # dentro do rosto, longe do contorno: a boca nunca passa dele (a boca larga do orc saía pela frente do rosto)
    inside = ndi.binary_erosion(~_ext(a0), iterations=int(g['lw']) + 3)
    for k in rostos.EXPR:
        ah, ch = M[k]; fa = _feat(ah, ch, zone)
        # A boca = pedaços grandes de traço que ficam mais na zona da boca que fora (um fiapo da espiral do tonto caía nela e puxava o
        # centro 19 px para trás; com a boca 1,9x mais larga do orc, ela ia parar na borda do rosto). Ela vai sozinha, com a largura
        # e o centro da boca da origem; o resto (olhos, sobrancelhas) vai só por W.
        fb = fa > 110; lab, n = ndi.label(ndi.binary_dilation(fb, iterations=1)); idx = range(1, n + 1)
        sz = np.array(ndi.sum(fb, lab, idx)); inm = np.array(ndi.sum(fb & mz_h, lab, idx)) > 0.5 * sz
        ids = 1 + np.where(inm & (sz >= 0.25 * sz[inm].max()))[0]
        Mh = ndi.binary_dilation(ndi.binary_fill_holes(np.isin(lab, ids)), iterations=3)
        xs = np.where(Mh.any(0))[0]; cx = (xs.min() + xs.max()) / 2; g.setdefault('mcx', {})[k] = float(cx)
        two = lambda img: np.maximum(warp(key, np.where(Mh, 0, img), shape), warp(key, np.where(Mh, img, 0), shape, mouth=cx))
        ft = two(fa); col = {c: two(ch[c].astype(float)) > 0.5 for c in rostos.COL}
        kill = (warp(key, Mh.astype(float), shape, mouth=cx) > 0.5) & ~inside       # a boca nunca passa do contorno
        ft[kill] = 0
        for c in col: col[c] &= ~kill
        a = a1.astype(float); a[ndi.binary_dilation(col['w'] | col['i'] | col['b'], iterations=1)] = 0
        a = np.clip(np.maximum(a, ft), 0, 255).astype(np.uint8)
        mo = (warp(key, np.where(Mh, fa, 0), shape, mouth=cx) > 110) & ~kill
        a, col = _put_tusks(key, a, col, mo, log, k)
        D[k] = (a, col); mouth[k] = mo | tk_ink(a, col); own[k] = grow((ft > 110) | col['w'] | col['i'] | col['b'])
        log.append(f'{key}-{k}: olhos e boca do humano encaixados (boca centrada na da origem, largura x{g["mx"]:.2f})')
    # Focinho: olhos bravos da origem + o focinho humano inteiro (disco, narinas, ponte, lábios) como uma peça RÍGIDA: escala única e
    # deslocamento, com o topo do disco no mesmo lugar em relação aos olhos e o lábio de baixo logo acima do queixo da origem.
    # Corrigido (usuário: "os rostos com focinho de porco estão bugados"): ele passava pela mesma deformação dos olhos e da boca
    # (W), que estica a parte de baixo do rosto até o queixo de cada origem; o focinho saía torto, os lábios ficavam pendurados fora
    # do queixo, e o polígono antigo (rostos.SNOUT, feito para a peça de cima da barba) cortava os lábios e trazia pedaços do
    # contorno e do queixo redesenhado do desenho humano.
    ah, ch = M['orc']
    im = Image.new('L', (hs[1], hs[0]), 0); ImageDraw.Draw(im).polygon(SNOUT_H, fill=255); SP = np.array(im) > 0
    fo = _feat(ah, ch, SP)
    lab, n = ndi.label(~ndi.binary_dilation(ah > 110, iterations=1)); reg = np.zeros(hs, bool)
    for sl, i in zip(ndi.find_objects(lab), range(1, n + 1)):
        r = lab[sl] == i
        if (r & SP[sl]).sum() > 0.8 * r.sum() and r.sum() < 6000: reg[sl] |= r
    solid_h = ndi.binary_fill_holes(ndi.binary_dilation(reg | (fo > 110), iterations=2)) & ndi.binary_dilation(SP, iterations=2)
    keep_h, core_h = rostos.snout_keep('m', ah)
    top_r = W(key, *SNOUT_TOP_H); bot_y = g['chin'][1] - 14
    k_sn = (bot_y - top_r[1]) / (SNOUT_LIP_H - SNOUT_TOP_H[1])
    def sw(img, order=1):
        H_, W_ = shape; yy, xx = np.mgrid[0:H_, 0:W_].astype(float)
        return ndi.map_coordinates(np.asarray(img, float), [SNOUT_TOP_H[1] + (yy - top_r[1]) / k_sn, SNOUT_TOP_H[0] + (xx - top_r[0]) / k_sn], order=order, cval=0)
    solid = sw(solid_h) > 0.5; core = sw(core_h & SP) > 0.5
    fo_r = sw(fo); scol = {c: sw(ch[c] & SP) > 0.5 for c in rostos.COL}
    base = g['a_nomouth'].astype(float); base[solid] = 0
    a = np.clip(np.maximum(base, fo_r), 0, 255).astype(np.uint8)
    ec = _eyes_col(key, a0)
    col = {c: np.where(solid, scol[c], ec[c]) for c in rostos.COL}
    lips = (fo_r > 110) & solid & (np.mgrid[0:shape[0], 0:shape[1]][0] > top_r[1] + (200 - SNOUT_TOP_H[1]) * k_sn)
    a, col = _put_tusks(key, a, col, lips, log, 'orc')
    g['k_snout'] = k_sn
    D['orc'] = (a, col); mouth['orc'] = solid; own['orc'] = grow(solid | col['w'] | col['i'])
    log.append(f'{key}-orc: olhos bravos da origem + focinho humano inteiro, escala {k_sn:.2f}, lábio 14 px acima do queixo')
    for k in rostos.EXPR:
        # a boca e as presas da expressão ficam de fora (a ponta de cima da presa entrava na zona dos olhos e virava um ponto solto
        # na bochecha): no rosto de focinho a boca é a do focinho
        mk = solid | ndi.binary_dilation(mouth[k] | D[k][1]['i'], iterations=4)
        D['orc_' + k] = rostos.compose(key, D['orc'], D[k], rostos.EYE_Z, mk, core)
        own['orc_' + k] = own['orc'] | own[k]; mouth['orc_' + k] = solid
    rostos._DRAW[key] = D
    g.update(own=own, mouth_m=mouth, snout=solid)
    return D


def build_faces(key, a0, a1, head_region, sil, H, ink_grow, log):
    """Como rostos.build_faces, com o que cada rosto da origem tem de seu: a peça cobre a zona do rosto mais TUDO o que é do rosto
    (olho de longe que passa do contorno, focinho, presas), e a peça de cima da barba ('front') é a boca medida de cada rosto (no
    rosto bravo do orc, boca e presas; nos de focinho, o focinho inteiro)."""
    D = drawings(key, a0, a1, log); g = G[key]; out = {}; shape = a0.shape
    hr = ndi.binary_dilation(head_region, iterations=2) | (~sil & (ndi.distance_transform_edt(~head_region) < 24))
    poly = rostos.poly_mask(shape, key, rostos.FACE_Z)
    fz = np.clip(ndi.distance_transform_edt(poly) / rostos.FEATHER, 0, 1)
    for name, (a, col) in D.items():
        lab, n = ndi.label(~ndi.binary_dilation(a > 110, iterations=1)); x, y = rostos.u2p(key, -20, 44)
        R = lab == lab[int(y), int(x)]
        cheek = ndi.binary_dilation(R, iterations=12) if lab[int(y), int(x)] and R.sum() < 2 * head_region.sum() else np.zeros_like(R)
        Zm = (poly & (hr | cheek)) | (g['own'][name] & ndi.binary_dilation(poly, iterations=30))
        Li, Ls, ink = rostos.layers(key, a, col, Zm, np.maximum(fz, g['own'][name]), H, ink_grow)
        out['face:' + name] = (Li, Ls, Zm)
        if name.startswith('orc'):
            fm = ndi.binary_dilation(g['mouth_m'][name], iterations=4) & Zm
            out['front:' + name] = (np.where(fm[..., None], Li, 0).astype(np.uint8), np.where(fm[..., None], Ls, 0).astype(np.uint8), fm)
        else:
            fm = ndi.binary_dilation(g['mouth_m'][name] | ((col['w'] | col['i'] | col['b']) & ndi.binary_dilation(g['mouth_m'][name], iterations=10)), iterations=4) & Zm
            out['front:' + name] = (np.where(fm[..., None], Li, 0).astype(np.uint8), np.zeros_like(Ls), fm)
    return out


# ---------------------------------------------------------------- medidas para o jogo (body.js)
SKR_DEG = list(range(-180, 1, 10))


def meta(key, S, parts, joints, meta_m, fmeta):
    """Crânio (centro, escala e contorno a cada 10°), cinto e tanga, presas de vampiro e a faixa dos olhos, em px do atlas da origem.
    O cabelo, a barba e o capacete são desenhados em unidades do crânio humano: o jogo escala por k = raio da origem / raio humano."""
    g = G[key]; R = RACE[key]; a0 = g['a0']; H, Wd = a0.shape
    sil = ~_ext(a0)
    ears = np.zeros_like(sil)
    for k in ('ear_near', 'ear_far'):
        if R[k]: ears |= _poly(a0.shape, R[k])
    # centro do crânio: círculo ajustado ao contorno de cima (de -170° a -10°), fora das orelhas
    cx0, cy0 = W(key, *rostos.SKULL['m'])
    def ray(cx, cy, deg):
        """Raio até a borda de fora do contorno; 'hit' = saiu do desenho pela orelha (aí o raio não é do crânio)."""
        a = np.radians(deg); r = 5.0; last = (int(cy), int(cx))
        while r < 400:
            x, y = cx + np.cos(a) * r, cy + np.sin(a) * r
            if not (0 <= x < Wd and 0 <= y < H) or not sil[int(y), int(x)]: return r, bool(ears[last])
            last = (int(y), int(x)); r += 0.5
        return r, False
    for _ in range(6):                                             # ajuste do círculo (Kasa) aos pontos do contorno, refinado algumas vezes
        P = []
        for d in range(-170, -9, 5):
            r, hit = ray(cx0, cy0, d)
            if not hit: P.append((cx0 + np.cos(np.radians(d)) * r, cy0 + np.sin(np.radians(d)) * r))
        P = np.array(P); A = np.c_[2 * P[:, 0], 2 * P[:, 1], np.ones(len(P))]; b = (P ** 2).sum(1)
        sol = np.linalg.lstsq(A, b, rcond=None)[0]; cx0, cy0 = sol[0], sol[1]; rad = np.sqrt(sol[2] + cx0 ** 2 + cy0 ** 2)
    hs = rostos.SKULL['m']
    # raios a cada 10° (borda de FORA do traço), em px do atlas; onde o raio bate numa orelha, interpola entre os vizinhos
    rs = []
    for d in SKR_DEG:
        r, hit = ray(cx0, cy0, d); rs.append(np.nan if hit else r)
    rs = np.array(rs); ok = ~np.isnan(rs); rs[~ok] = np.interp(np.flatnonzero(~ok), np.flatnonzero(ok), rs[ok])
    skr_m = np.array([53.5, 53.8, 55.2, 56.5, 57.2, 56, 55.2, 54.2, 53.8, 52.8, 53.8, 52.5, 51.8, 52, 51.2, 50.8, 50, 51.8, 52.8])
    k = float(np.median(rs * S / skr_m))
    hp = parts['head']
    skull = [round(cx0 * S - hp['ox'], 2), round(cy0 * S - hp['oy'], 2)]
    skr = [round(float(v * S / k), 1) for v in rs]
    # cinto e tanga: os do humano levados pelo tronco (pescoço e quadris) do humano para os da origem
    Jh, Jr = meta_m['joints'], joints
    P = np.array([Jh['neck'], Jh['hipB'], Jh['hipF']], float); Q = np.array([Jr['neck'], Jr['hipB'], Jr['hipF']], float)
    A = np.linalg.lstsq(np.c_[P, np.ones(3)], Q, rcond=None)[0].T
    tf = lambda p: [round(float(v), 1) for v in A[:, :2] @ np.array(p, float) + A[:, 2]]
    WM = {'belt': [[100, 239], [185, 232], [196, 268], [94, 277]], 'cx': 156, 'panel': [[118, 272], [187, 265], [176, 352], [131, 356]], 'hem': 0.27}
    waist = {'belt': [tf(p) for p in WM['belt']], 'panel': [tf(p) for p in WM['panel']], 'cx': tf([WM['cx'], 250])[0], 'hem': WM['hem']}
    # presas de vampiro: as do humano (px da célula "fronts" humana) levadas por W para a célula da origem
    FH = {'bravo': [[11, 6.5], [22, 8.8]], 'medo': [[9, 4.5], [17, 5]], 'dor': [[12, 4.5], [23, 5.5]], 'tonto': [[28, 18.5], [34, 14]]}
    # (a boca de cada expressão foi para o centro da boca da origem e ganhou a largura dela: as presas vão junto, por Wm)
    fangs = {}
    for e, pts in FH.items():
        fh, fr = meta_m['fronts'].get(e), fmeta['front'].get(e)
        if not fh or not fr: continue
        L = []
        for x, y in pts:
            hx, hy = (fh['ox'] + x) / meta_m['scale'], (fh['oy'] + y) / meta_m['scale']
            q = Wm(key, hx, hy, g['mcx'].get(e, g['hmouth'][0])) * S; L.append([round(float(q[0] - fr['ox']), 1), round(float(q[1] - fr['oy']), 1)])
        fangs[e] = L
    # faixa dos olhos (até onde a pupila é procurada): 34 unidades abaixo do centro do crânio humano, por W
    eb = W(key, hs[0], hs[1] + 34 * 2)[1] * S
    # Barba: desenhada em unidades do crânio humano (body.js _beardArt e hair.js); na origem ela vai por uma afim que leva pontos do
    # maxilar, do queixo, da frente do rosto e da boca do humano aos mesmos lugares da origem (W; a boca por Wm), em px do atlas a
    # partir do centro do crânio. Só a escala do crânio não bastava: o queixo do anão é mais baixo e a boca do orc é quase o dobro.
    jaw = [(-46, -1), (-35, -1), (-33, 18), (-46, 45), (-20, 60), (0, 68), (20, 71), (36, 62), (44, 43), (44, 15)]
    mth = [(-14, 44), (14, 53), (0, 48)]
    U = [rostos.u2p('m', *u) for u in jaw + mth]
    Q = [W(key, *q) for q in U[:len(jaw)]] + [Wm(key, *q, g['hmouth'][0]) for q in U[len(jaw):]]
    Uu = np.array(jaw + mth, float); Qr = (np.array(Q) - [cx0, cy0]) * S
    B = np.linalg.lstsq(np.c_[Uu, np.ones(len(Uu))], Qr, rcond=None)[0]          # 3x2: [u, v, 1] -> [x, y]
    res = np.sqrt(((np.c_[Uu, np.ones(len(Uu))] @ B - Qr) ** 2).sum(1))
    beard = [round(float(v), 4) for v in (B[0, 0], B[0, 1], B[1, 0], B[1, 1], B[2, 0], B[2, 1])]   # ordem do canvas: a b c d e f
    print(f'  [{key}] barba: afim {beard}, erro médio {res.mean():.1f} px, máximo {res.max():.1f} px')
    return dict(race=key, skull=skull, skullK=round(k, 3), skr=skr, waist=waist, fangs=fangs, eyeBand=round(float(eb), 1), beard=beard)
