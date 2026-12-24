#!/usr/bin/env python3
"""Corta o rascunho do usuário (base masculina e feminina) em peças de um boneco articulado.

Entrada : art/src/rascunho-base.png  (as duas figuras lado a lado, traço preto sobre branco)
          art/src/racas/{anao,elfo,orc}.*  (um corpo masculino por origem, no mesmo traço e na mesma pose)
Saída   : assets/art/body_{m,f,anao,elfo,orc}_{ink,skin,cloth}.png  (mesmo desenho de atlas nas três camadas)
          assets/art/body-meta.js                     (retângulos das peças + juntas, em pixels do atlas)

Como funciona (resumo, para quem for mexer):
 1. O traço vira opacidade (preto = opaco, branco = transparente). Nada é redesenhado: é o desenho do usuário.
 2. As regiões internas do desenho (o que o traço fecha) são rotuladas. Muitas peças já se separam sozinhas
    (cabeça, pernas, sunga, braços da base feminina). As que não se separam recebem uma "parede" virtual
    (cotovelos, joelhos, ombros da base masculina): linhas que só existem durante o rótulo, nunca na imagem final.
 3. Cada região vira uma peça pelas sementes (pontos dentro dela). Pixels do traço e da parede vão para a peça
    cujo preenchimento está mais perto.
 4. Três camadas por peça: ink (traço, mais o branco dos olhos), skin (máscara da pele com sombra suave nas
    bordas, para o jogo pintar com a cor escolhida) e cloth (máscara da roupa de baixo: sunga/top).
 5. Cada peça filha leva uma "extensão" por baixo da peça-mãe (cotovelo sob o ombro etc.), escondida em repouso,
    para a emenda não abrir quando a peça gira.
"""
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True                   # nada de __pycache__ dentro de tools/
sys.path.insert(0, str(Path(__file__).resolve().parent))   # com python3 -I a pasta do script não entra no caminho sozinha
import rostos
import racas
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'src' / 'rascunho-base.png'
OUT = ROOT / 'assets' / 'art'
S = 0.5            # escala do atlas em relação ao desenho original (o jogo desenha a ~0.4x, então sobra nitidez)
# Escala por corpo. Os rascunhos das origens têm o traço da mesma grossura do humano (mediana 4 px), então ficam na mesma escala e a
# altura sai do próprio desenho: anão 0,78 do humano, elfo 1,03. O orc vai 6% maior (1,10): o desenho é quase da altura do elfo, e o
# jogo sempre tratou o orc como o mais pesado.
SC = {'m': S, 'f': S, 'anao': S, 'elfo': S, 'orc': S * 1.06}
SRCS = {'m': SRC, 'f': SRC, 'anao': ROOT / 'art' / 'src' / 'racas' / 'anao.jpg', 'elfo': ROOT / 'art' / 'src' / 'racas' / 'elfo.png',
        'orc': ROOT / 'art' / 'src' / 'racas' / 'orc.png'}
INK_GROW = 2       # engrossa o traço (px do original) para ele continuar legível quando a figura fica pequena
EXT = 26           # px do original: quanto a peça filha entra por baixo da mãe

# Recorte de cada figura na imagem original (x0, x1, y0, y1); sem recorte = a imagem inteira (uma figura só)
CROP = {'m': (540, 1140, 200, 1496), 'f': (1560, 2125, 270, 1482)}

PARTS = ['legB_up', 'legB_lo', 'legF_up', 'legF_lo', 'armB_up', 'armB_lo', 'torso', 'head', 'armF_up', 'armF_lo']
PARENT = {'head': 'torso', 'armB_up': 'torso', 'armF_up': 'torso', 'legB_up': 'torso', 'legF_up': 'torso',
          'armB_lo': 'armB_up', 'armF_lo': 'armF_up', 'legB_lo': 'legB_up', 'legF_lo': 'legF_up'}

# Alvos: cada região interna do desenho vai para a peça do alvo mais próximo do seu CENTRÓIDE (medido no desenho, não chutado).
# B = lado de trás (esquerda de quem olha); F = lado da frente (direita de quem olha, para onde a cabeça olha).
# Paredes virtuais: só existem durante o rótulo (cotovelo, joelho, ombro). Juntas: calculadas depois, a partir das peças.
CFG = {
    'm': dict(
        targets=[('head', 282, 119, ''), ('torso', 314, 431, ''), ('torso', 313, 586, 'cloth'), ('torso', 185, 479, ''),
                 ('armB_up', 141, 410, ''), ('armB_lo', 101, 612, ''), ('armF_up', 385, 430, ''), ('armF_lo', 430, 620, ''),
                 ('legB_up', 211, 709, ''), ('legF_up', 366, 734, ''), ('legB_lo', 122, 1071, ''), ('legF_lo', 402, 1072, '')],
        eyes=[(271, 138), (369, 147)],
        walls={'shF': [(376, 284), (346, 404)], 'elF': [(352, 510), (470, 522)]},
        # paredes que já funcionavam (separam peças que o desenho não separa sozinho)
        walls_old={'shB': [(168, 262), (214, 366)], 'elB': [(60, 530), (212, 516)], 'knB': [(90, 884), (230, 872)], 'knF': [(312, 906), (452, 896)]},
    ),
    'f': dict(
        targets=[('head', 265, 109, ''), ('torso', 262, 284, ''), ('torso', 270, 361, 'cloth'), ('torso', 277, 461, ''), ('torso', 283, 543, 'cloth'),
                 ('armB_up', 145, 362, ''), ('armB_lo', 97, 561, ''), ('armF_up', 365, 427, ''), ('armF_up', 348, 302, ''), ('armF_lo', 401, 554, ''),
                 ('legB_up', 191, 681, ''), ('legF_up', 343, 693, ''), ('legB_lo', 110, 1020, ''), ('legF_lo', 377, 1008, '')],
        eyes=[(253, 133), (345, 137)],
        walls={},
        walls_old={'elB': [(40, 470), (160, 470)], 'elF': [(350, 470), (480, 470)], 'knB': [(60, 850), (230, 850)], 'knF': [(290, 850), (440, 850)]},
    ),
    # Origens (rascunhos do usuário: anão, elfo, orc). Coordenadas em px do desenho recortado na caixa do traço. Nos três, tronco e braços
    # são uma região só: ombros, cotovelos e joelhos levam paredes (ponto + ângulo, ver snap_walls: no ombro, do contorno de cima até o
    # traço do deltoide; no cotovelo e no joelho, de um lado ao outro da dobra). eye_r: raio do olho menor que o do humano, porque a orelha pontuda de longe fica colada no olho.
    'anao': dict(
        targets=[('head', 233, 116, ''), ('torso', 230, 400, ''), ('torso', 262, 529, 'cloth'), ('armB_up', 75, 340, ''), ('armB_lo', 60, 500, ''),
                 ('armF_up', 350, 340, ''), ('armF_lo', 395, 480, ''), ('legB_up', 175, 620, ''), ('legB_lo', 100, 820, ''),
                 ('legF_up', 300, 620, ''), ('legF_lo', 320, 820, '')],
        eyes=[(222, 139), (316, 148)], eye_r=14,
        # o vão entre o antebraço de perto e a barriga fecha (o braço encosta na sunga): é fundo, não pele
        void=[(120, 477)],
        walls={'shB': (155, 275, 94), 'shF': (320, 285, 92), 'elB': (68, 428, 0), 'elF': (348, 391, -5), 'knB': (127, 720, -2), 'knF': (315, 722, 0)},
        walls_old={},
    ),
    'elfo': dict(
        targets=[('head', 293, 109, ''), ('torso', 290, 400, ''), ('torso', 321, 592, 'cloth'), ('armB_up', 130, 380, ''), ('armB_lo', 100, 600, ''),
                 ('armF_up', 410, 380, ''), ('armF_lo', 460, 600, ''), ('legB_up', 225, 720, ''), ('legB_lo', 120, 1050, ''),
                 ('legF_up', 345, 720, ''), ('legF_lo', 400, 1050, '')],
        eyes=[(285, 134), (382, 143)], eye_r=14,
        walls={'shB': (211, 295, 92), 'shF': (381, 300, 90), 'elB': (112, 490, 0), 'elF': (405, 478, -4), 'knB': (150, 870, -5), 'knF': (389, 880, -2)},
        walls_old={},
    ),
    'orc': dict(
        targets=[('head', 302, 115, ''), ('torso', 290, 420, ''), ('torso', 337, 605, 'cloth'), ('armB_up', 140, 390, ''), ('armB_lo', 105, 620, ''),
                 ('armF_up', 425, 390, ''), ('armF_lo', 480, 620, ''), ('legB_up', 235, 740, ''), ('legB_lo', 130, 1060, ''),
                 ('legF_up', 365, 740, ''), ('legF_lo', 420, 1060, '')],
        eyes=[(297, 135), (397, 143)], eye_r=14,
        walls={'shB': (224, 300, 92), 'shF': (398, 305, 90), 'elB': (120, 491, 0), 'elF': (420, 480, -3), 'knB': (180, 888, -3), 'knF': (410, 884, -2)},
        walls_old={},
    ),
}
RACES = ('anao', 'elfo', 'orc')


def load_figure(sex):
    im = Image.open(SRCS[sex]).convert('RGB')
    a = np.array(im).astype(float).mean(axis=2)
    alpha = np.clip((235 - a) / 235 * 255 * 1.15, 0, 255).astype(np.uint8)
    x0, x1, y0, y1 = CROP.get(sex, (0, alpha.shape[1], 0, alpha.shape[0]))
    sub = alpha[y0:y1, x0:x1]
    ys, xs = np.where(sub > 20)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return sub[by0:by1, bx0:bx1]


META = {}


def snap_walls(a0, walls):
    """Paredes dadas por (x, y, ângulo°): um ponto no meio do membro e a direção de um lado ao outro. A parede cresce para os dois
    lados até bater num traço LONGO do desenho (contorno); os traços curtos soltos (vincos de músculo, do joelho) são atravessados.
    Assim ninguém precisa acertar no pixel onde o contorno passa (as primeiras paredes medidas a olho paravam antes dele)."""
    ink = a0 > 110; lab, n = ndi.label(ink, structure=np.ones((3, 3)))
    big = np.r_[False, ndi.sum(ink, lab, range(1, n + 1)) > 1500]
    H, Wd = ink.shape; out = {}
    for k, v in walls.items():
        if len(v) != 3: out[k] = v; continue
        x, y, deg = v; dx, dy = np.cos(np.radians(deg)), np.sin(np.radians(deg)); ends = []
        for sg in (-1, 1):
            t = 0.0
            while t < 160:
                px, py = int(round(x + sg * dx * t)), int(round(y + sg * dy * t))
                if not (0 <= px < Wd and 0 <= py < H): break
                if big[lab[py, px]]: t += 3; break                  # entra 3 px no traço: a parede encosta nele de verdade
                t += 0.5
            ends.append((x + sg * dx * t, y + sg * dy * t))
        out[k] = ends
    return out


def draw_walls(shape, walls):
    h, w = shape
    wall = np.zeros((h, w), bool)
    dist_by = {}
    for name, ((ax, ay), (bx, by)) in walls.items():
        m = np.zeros((h, w), bool)
        n = int(max(abs(bx - ax), abs(by - ay)) * 2) + 2
        for t in np.linspace(0, 1, n):
            x = int(round(ax + (bx - ax) * t)); y = int(round(ay + (by - ay) * t))
            m[max(0, y - 2):y + 3, max(0, x - 2):x + 3] = True
        wall |= m; dist_by[name] = m
    return wall, dist_by


def build(sex, dbg_dir=None):
    cfg = CFG[sex]; race = sex in RACES; S = SC[sex]
    a0 = load_figure(sex)                                      # 0..255, o rascunho como está
    if race: racas.setup(sex, a0)                              # olhos, boca, orelhas e a deformação humano -> origem (racas.py)
    ink_a = racas.faceless(sex, a0) if race else rostos.faceless(sex, a0)   # a cabeça do atlas fica sem rosto: os rostos são peças por cima
    h, w = ink_a.shape
    ink = ink_a > 110
    inkd = ndi.binary_dilation(ink, iterations=2)
    yy, xx = np.mgrid[0:h, 0:w]
    walls = snap_walls(a0, {k: v for k, v in list(cfg['walls_old'].items()) + list(cfg['walls'].items())})
    wall, wall_by = draw_walls((h, w), {k: tuple(v) for k, v in walls.items()})
    free = ~(inkd | wall)
    lab, n = ndi.label(free)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])); border.discard(0)
    # Fundo de verdade = tudo que encosta na borda SEM contar os muros virtuais. Os muros atravessam o vão entre braço e tronco (sovaco)
    # e fechavam um bolsão de fundo que virava "pele" fora do contorno; os pedaços de muro dentro do fundo também viravam risco pintado.
    lab0, _ = ndi.label(~inkd)
    border0 = set(np.unique(np.r_[lab0[0], lab0[-1], lab0[:, 0], lab0[:, -1]])); border0.discard(0)
    ext = np.isin(lab0, list(border0))
    for vx, vy in cfg.get('void', []):                         # vão fechado entre membro e corpo: conta como fundo (nada de pele ali)
        if lab0[vy, vx]: ext |= lab0 == lab0[vy, vx]
    wall = wall & ~ext
    pid = {p: i + 1 for i, p in enumerate(PARTS)}
    # cada região interna (não-fundo) -> alvo mais próximo do centróide
    part_img = np.zeros((h, w), np.int32); cloth_mask = np.zeros((h, w), bool); eye_mask = np.zeros((h, w), bool)
    info = []
    for c in range(1, n + 1):
        if c in border: continue
        m = lab == c; area = int(m.sum())
        if (m & ext).sum() > 0.5 * area: continue                # bolsão de fundo cortado por um muro: não é corpo
        if area < 40: continue
        ys, xs = np.where(m); cx, cy = xs.mean(), ys.mean()
        if any(np.hypot(cx - ex, cy - ey) < cfg.get('eye_r', 40) for ex, ey in cfg['eyes']) and area < 9000:
            eye_mask |= m; info.append((c, area, 'olho')); continue
        if area < 300: continue                                  # pontinhos: herdam da vizinha mais próxima
        best = min(cfg['targets'], key=lambda t: np.hypot(cx - t[1], cy - t[2]))
        part_img[m] = pid[best[0]]
        if best[3] == 'cloth': cloth_mask |= m
        info.append((c, area, best[0] + (' (roupa)' if best[3] else '')))
    seeded = part_img > 0
    idx = ndi.distance_transform_edt(~seeded, return_distances=False, return_indices=True)
    part_full = part_img[idx[0], idx[1]]                       # todo pixel -> peça mais próxima
    interior = (lab > 0) & ~np.isin(lab, list(border)) & ~ext
    sil = ndi.binary_fill_holes(interior | inkd | wall) & ~ndi.binary_erosion(ext, iterations=INK_GROW + 3)
    fill = (ndi.binary_closing(interior | wall, iterations=3) | ndi.binary_dilation(interior, iterations=INK_GROW + 3)) & ~ink
    cloth_near = ndi.binary_dilation(cloth_mask, iterations=INK_GROW + 3)
    eye_near = ndi.binary_dilation(eye_mask, iterations=INK_GROW + 2)
    skin = fill & sil & ~cloth_near & ~eye_near
    cloth = cloth_near & sil & ~ink
    eyew = eye_near & sil & ~ink
    dist = ndi.distance_transform_edt(~ink)
    shade = (1.0 - 0.26 * np.exp(-dist / 15.0)) * (1.0 - 0.07 * (yy / h))
    ink_thick = ndi.binary_dilation(ink, iterations=INK_GROW)
    ink_soft = ndi.gaussian_filter(np.maximum(ink_a.astype(float), ink_thick * 255.0), 0.8)
    L_ink = np.zeros((h, w, 4), np.uint8); L_ink[..., 3] = np.clip(ink_soft, 0, 255).astype(np.uint8)
    eye_rgba = np.zeros((h, w, 4), np.uint8); eye_rgba[eyew] = (255, 255, 255, 255)
    def mask_layer(m):
        L = np.zeros((h, w, 4), np.uint8); g = np.clip(shade * 255, 0, 255).astype(np.uint8)
        L[..., 0] = L[..., 1] = L[..., 2] = g; L[..., 3] = (ndi.gaussian_filter(m.astype(float), 0.7) * 255).astype(np.uint8); return L
    L_skin, L_cloth = mask_layer(skin), mask_layer(cloth)
    ink_img = Image.fromarray(eye_rgba, 'RGBA'); ink_img.alpha_composite(Image.fromarray(L_ink, 'RGBA')); L_ink = np.array(ink_img)

    # ---- juntas calculadas das peças ----
    def pts(p): return np.where((part_full == pid[p]) & sil)              # só o que é figura (o fundo também recebe rótulo por vizinhança)
    def cen(ys, xs): return [float(xs.mean()), float(ys.mean())]
    def near_wall(name, ps, r=7):
        d = ndi.distance_transform_edt(~wall_by[name]); mm = np.zeros((h, w), bool)
        for q in ps: mm |= ((part_full == pid[q]) & sil)
        mm &= d < r; ys, xs = np.where(mm); return cen(ys, xs)
    J = {}
    ys, xs = pts('head'); yb = ys.max()
    ty, tx = pts('torso'); sel = (ty > yb - 6) & (ty < yb + 22); J['neck'] = [float(tx[sel].mean()), float(yb)]
    for side in 'BF':
        ys, xs = pts(f'arm{side}_up'); sel = ys < ys.min() + 46; J['sh' + side] = cen(ys[sel], xs[sel])
        J['el' + side] = near_wall('el' + side, [f'arm{side}_up', f'arm{side}_lo'])
        ys, xs = pts(f'arm{side}_lo'); sel = ys > ys.max() - 60; J['ha' + side] = cen(ys[sel], xs[sel])
        ys, xs = pts(f'leg{side}_up'); sel = ys < ys.min() + 46; J['hip' + side] = cen(ys[sel], xs[sel])
        J['kn' + side] = near_wall('kn' + side, [f'leg{side}_up', f'leg{side}_lo'])
        ys, xs = pts(f'leg{side}_lo'); y0, y1 = ys.min(), ys.max(); r = int(y0 + 0.80 * (y1 - y0)); sel = (ys > r - 6) & (ys < r + 6); J['an' + side] = cen(ys[sel], xs[sel])
    J['pelvis'] = [(J['hipB'][0] + J['hipF'][0]) / 2, (J['hipB'][1] + J['hipF'][1]) / 2 - 20]

    # ---- rostos: peças que cobrem a zona do rosto, uma por expressão (rostos.py) ----
    log = []
    faces = (racas.build_faces if race else rostos.build_faces)(sex, a0, ink_a, part_full == pid['head'], sil, h, INK_GROW, log)
    for ln in log: print('  [' + sex + '] ' + ln)

    # ---- recorte, extensão por baixo da mãe, atlas ----
    cells = {}
    layers = {'ink': L_ink, 'skin': L_skin, 'cloth': L_cloth}; zero = np.zeros_like(L_cloth)
    for p in PARTS:
        m = part_full == pid[p]
        par = PARENT.get(p)
        if par:
            near = ndi.distance_transform_edt(~m) < EXT
            m = m | ((part_full == pid[par]) & near)
        ys, xs = np.where(m & ((L_ink[..., 3] > 4) | (L_skin[..., 3] > 4) | (L_cloth[..., 3] > 4)))
        if len(xs) == 0: print('  peça vazia', p); continue
        x0, x1, y0, y1 = max(0, xs.min() - 2), min(w, xs.max() + 3), max(0, ys.min() - 2), min(h, ys.max() + 3)
        cells[p] = (m[y0:y1, x0:x1], (x0, y0, x1, y1), layers)
    # Pernas gêmeas (body.js twinLegs): no jogo a coxa e a canela de longe ("F") são copiadas para o lugar das de perto ("B"). A cópia
    # só cabe se as células "B" forem pelo menos do tamanho das "F" (+ a folga de 5 px entre elas); nas origens a perna de longe é a mais
    # larga, então as células "B" crescem para a direita e para baixo (área transparente, recortada pela máscara).
    if race:
        for b, f_ in (('legB_up', 'legF_up'), ('legB_lo', 'legF_lo')):
            m, (x0, y0, x1, y1), L = cells[b]; fw, fh = cells[f_][1][2] - cells[f_][1][0], cells[f_][1][3] - cells[f_][1][1]
            nx1, ny1 = x0 + max(x1 - x0, fw + 12), y0 + max(y1 - y0, fh + 4)
            if nx1 > w or ny1 > h: print('  [' + sex + '] sem espaço para a perna gêmea em', b); continue
            m2 = np.zeros((ny1 - y0, nx1 - x0), bool); m2[:m.shape[0], :m.shape[1]] = m
            cells[b] = (m2, (x0, y0, nx1, ny1), L)
    for p, (Li, Ls, m) in faces.items():
        ys, xs = np.where(m & ((Li[..., 3] > 4) | (Ls[..., 3] > 4)))
        if len(xs) == 0: print('  [' + sex + '] rosto vazio', p); continue
        x0, x1, y0, y1 = max(0, xs.min() - 2), min(w, xs.max() + 3), max(0, ys.min() - 2), min(h, ys.max() + 3)
        cells[p] = (m[y0:y1, x0:x1], (x0, y0, x1, y1), {'ink': Li, 'skin': Ls, 'cloth': zero})
    PADX = 2; shelf_w, x, y, rowh, place = 1024, 0, 0, 0, {}
    for p, (m, (x0, y0, x1, y1), _) in cells.items():
        pw, ph = int(np.ceil((x1 - x0) * S)) + PADX * 2, int(np.ceil((y1 - y0) * S)) + PADX * 2
        if x + pw > shelf_w: x, y, rowh = 0, y + rowh, 0
        place[p] = (x, y, pw, ph); x += pw; rowh = max(rowh, ph)
    AH = y + rowh
    atlas = {k: Image.new('RGBA', (shelf_w, AH), (0, 0, 0, 0)) for k in ('ink', 'skin', 'cloth')}
    meta, fmeta = {}, {'face': {}, 'front': {}}
    for p, (m, (x0, y0, x1, y1), layers) in cells.items():
        ax, ay, pw, ph = place[p]
        for k, L in layers.items():
            crop = L[y0:y1, x0:x1].copy(); crop[~m] = 0
            # Redução por média (BOX) com a cor estendida para baixo da transparência: o Lanczos fazia "ringing" nas bordas duras das peças
            # (um fio branco nas emendas dos joelhos/cotovelos) e a cor 0 sob o alfa 0 escurecia as bordas.
            al = crop[..., 3]
            if (al > 0).any() and (al == 0).any():
                ii = ndi.distance_transform_edt(al == 0, return_distances=False, return_indices=True); crop[..., :3] = crop[..., :3][ii[0], ii[1]]
            im = Image.fromarray(crop, 'RGBA').resize((max(1, int(round((x1 - x0) * S))), max(1, int(round((y1 - y0) * S)))), Image.BOX)
            atlas[k].paste(im, (ax + PADX, ay + PADX))
        cell = dict(x=ax + PADX, y=ay + PADX, w=int(round((x1 - x0) * S)), h=int(round((y1 - y0) * S)), ox=round(x0 * S, 2), oy=round(y0 * S, 2))
        if ':' in p: kind, nm = p.split(':'); fmeta[kind][nm] = cell
        else: meta[p] = cell
    OUT.mkdir(parents=True, exist_ok=True)
    for k, im in atlas.items(): im.save(OUT / f'body_{sex}_{k}.png', optimize=True)
    joints = {k: [round(v[0] * S, 2), round(v[1] * S, 2)] for k, v in J.items()}
    META[sex] = dict(sex='m' if race else sex, scale=S, w=round(w * S, 2), h=round(h * S, 2), atlas=[shelf_w, AH], parts=meta, faces=fmeta['face'],
                     fronts=fmeta['front'], joints=joints, parent=PARENT, order=PARTS)
    if race: META[sex].update(racas.meta(sex, S, meta, joints, META['m'], fmeta))   # crânio, contorno, cinto, presas e olhos medidos no desenho
    if dbg_dir:
        from PIL import ImageDraw
        dbg = np.full((h, w, 3), 255, np.uint8); rng = np.random.default_rng(5)
        for p in PARTS: dbg[(part_full == pid[p]) & sil] = rng.integers(70, 230, 3)
        dbg[ink] = 0; dimg = Image.fromarray(dbg); d = ImageDraw.Draw(dimg)
        for nm, ((ax, ay), (bx, by)) in walls.items(): d.line([(ax, ay), (bx, by)], fill=(255, 0, 0), width=3)
        for k, (jx, jy) in J.items(): d.ellipse([jx - 7, jy - 7, jx + 7, jy + 7], outline=(0, 0, 255), width=3); d.text((jx + 9, jy - 6), k, fill=(0, 0, 255))
        dimg.save(Path(dbg_dir) / f'dbg_{sex}.png')
        # rostos montados por cima da cabeça sem rosto, como o jogo desenha (pele de exemplo), ao lado do desenho de origem
        cx, cy = rostos.SKULL[sex]; X0, X1, Y0, Y1 = int(cx - 150), int(cx + 190), 0, int(cy + 200)
        def over(dst, L):
            a = L[..., 3:4] / 255.0; dst[:] = dst * (1 - a) + L[..., :3] * a
        def paint(Ls):
            o = np.zeros(Ls.shape[:2] + (4,), np.uint8); o[..., :3] = (np.array([217, 166, 121]) * (Ls[..., :1] / 255.0)).astype(np.uint8); o[..., 3] = Ls[..., 3]; return o
        tiles = []
        for nm in sorted(fmeta['face']):
            Li, Ls, _ = faces['face:' + nm]; im = np.full((h, w, 3), 255.0)
            for L in (paint(L_skin), L_ink, paint(Ls), Li): over(im, L)
            src = rostos._DRAW[sex][nm][0]
            tiles.append(np.concatenate([im[Y0:Y1, X0:X1], np.stack([255 - src[Y0:Y1, X0:X1]] * 3, -1)], 1).astype(np.uint8))
        Image.fromarray(np.concatenate(tiles, 0)).save(Path(dbg_dir) / f'rostos_{sex}.png')
    print(f'  [{sex}] figura {w}x{h}px -> atlas {shelf_w}x{AH}; regiões:', [(a, b, c) for a, b, c in info])


if __name__ == '__main__':
    if not SRC.exists():
        print('falta', SRC); sys.exit(1)
    dbg = sys.argv[1] if len(sys.argv) > 1 else None
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None   # QA: montar só alguns corpos (o humano masculino entra sempre: as origens usam os rostos dele)
    for sx in ('m', 'f') + RACES:
        if only and sx not in only and sx != 'm': continue
        build(sx, dbg)
    # os metadados vão num .js (e não .json) para o jogo carregar igual por http e por file://
    (OUT / 'body-meta.js').write_text('/* gerado por tools/build-body.py — não editar */\nwindow.AoB = window.AoB || {}; window.AoB.BodyMeta = ' + json.dumps(META, separators=(',', ':')) + ';\n')
    print('meta:', (OUT / 'body-meta.js').stat().st_size, 'bytes')
