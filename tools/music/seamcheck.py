# Confere cada laço no MP3 já codificado (decodificado como o navegador faz): em volta do fim do laço o som tem que ser igual ao
# em volta do começo (periodicidade). Nota = correlação de ±0,25 s nas duas pontas, e o degrau na amostra da emenda vs a variação normal.
import json, subprocess, sys, os
import numpy as np
SR = 44100; OUT = sys.argv[1]; b = json.load(open(os.path.join(OUT, 'build.json')))
for fid, r in b.items():
    if not r['loop']: continue
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(OUT, fid + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64); ls, le = int(r['loop'][0] * SR), int(r['loop'][1] * SR); w = int(0.25 * SR)
    a, c = x[le - w:le + w], x[ls - w:ls + w]; corr = float(np.dot(a - a.mean(), c - c.mean()) / (np.linalg.norm(a - a.mean()) * np.linalg.norm(c - c.mean()) + 1e-12))
    # estalo = pico de energia de alta frequência (diferença entre amostras) numa janela de 5 ms na emenda vs a mediana do segundo em volta
    d2 = np.diff(x) ** 2; k = int(0.005 * SR); e = np.convolve(d2, np.ones(k) / k, 'same'); ref = float(np.median(e[le - SR // 2:le + SR // 2])) + 1e-12
    click = float(np.max(e[le - k:le + k]) / ref)
    # degrau x ataque: um degrau é um pico de 1 ms exatamente na emenda, maior que os 10 ms logo depois (um ataque de tambor continua forte depois)
    k1 = int(0.001 * SR); e1 = np.convolve(d2, np.ones(k1) / k1, 'same'); at = float(np.max(e1[le - k1:le + k1])); after = float(np.max(e1[le + 2 * k1:le + 12 * k1])) + 1e-12
    if click >= 6: click = -round(at / after, 2)   # negativo = razão emenda/depois (perto de 1 ou menos = ataque musical, não estalo)
    print(fid.ljust(18), 'len', round(len(x) / SR, 3), 'periodic', round(corr, 4), 'click', round(click, 2), 'OK' if corr > 0.97 and (click < 6 and click > -2.5) else 'CHECK')
