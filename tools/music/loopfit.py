# Ponto de laço exato na amostra. Parte dos candidatos do find_loop.py (período e fim do laço em passos de 0,25 s) e refina o período
# por correlação cruzada da forma de onda a 44,1 kHz em volta da emenda: o que toca depois do salto (x[E-p+t]) tem que ser o que
# tocaria sem o salto (x[E+t]). Depois escolhe o fim do laço num vale de energia perto dali (o ouvido perdoa a emenda num vale).
# Saída: JSON com período, início e fim do laço (s), nota da emenda (correlação 0..1) e a nota de "arquivo inteiro" para faixas já em laço.
import json, subprocess, sys, re
import numpy as np
SR = 44100
def decode(p):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
def ncc(a, b): a = a - a.mean(); b = b - b.mean(); return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))
def refine(x, P, E):
    W = int(1.5 * SR); S = int(0.25 * SR); e = int(E * SR); p0 = int(P * SR)
    if e + W > len(x): e = len(x) - W - 1
    ref = x[e - W:e + W]; best = (-2, p0)
    lo = e - p0 - W - S; seg = x[max(0, lo):e - p0 + W + S]
    # correlação por FFT de ref contra seg
    n = 1 << int(np.ceil(np.log2(len(seg) + len(ref))))
    cc = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(ref, n)), n)[:len(seg) - len(ref) + 1]
    k = int(np.argmax(cc)); start = max(0, lo) + k; p = (e - W) - start
    # vale de energia (janela de 20 ms) a até 0,6 s antes do fim aproximado, para a emenda
    win = int(0.02 * SR); rms = np.sqrt(np.convolve(x[e - int(0.6 * SR):e] ** 2, np.ones(win) / win, 'valid'))
    e2 = e - int(0.6 * SR) + int(np.argmin(rms)) + win // 2
    after = ncc(x[e2:e2 + int(0.25 * SR)], x[e2 - p:e2 - p + int(0.25 * SR)]); wide = ncc(x[e2 - W:e2 + W], x[e2 - p - W:e2 - p + W])
    return {'period': round(p / SR, 5), 'start': round((e2 - p) / SR, 5), 'end': round(e2 / SR, 5), 'seam': round(after, 3), 'wide': round(wide, 3)}
def whole(x):
    # laço do arquivo inteiro: o fim tem que emendar no começo sem queda de volume (sem fade) e sem degrau
    a, b = x[-int(0.15 * SR):], x[:int(0.15 * SR)]
    ra, rb = np.sqrt(np.mean(a ** 2)) + 1e-9, np.sqrt(np.mean(b ** 2)) + 1e-9
    return {'end_db': round(20 * np.log10(ra), 1), 'start_db': round(20 * np.log10(rb), 1), 'jump': round(abs(float(x[-1] - x[0])), 4), 'dur': round(len(x) / SR, 4)}
path, fl = sys.argv[1], sys.argv[2]; mn = sys.argv[3] if len(sys.argv) > 3 else '30'; mx = sys.argv[4] if len(sys.argv) > 4 else '120'
x = decode(path)
out = subprocess.run(['python3', fl, path, '--min', mn, '--max', mx], capture_output=True, text=True).stdout
cands = [(float(a), float(b), float(c)) for a, b, c in re.findall(r'period ([\d.]+) s, similarity ([\d.]+):.*?-> ([\d.]+) s \(jump', out)]
res = {'whole': whole(x), 'cands': []}
for P, sim, E in cands:
    r = refine(x, P, E); r['chroma'] = sim; res['cands'].append(r)
print(json.dumps(res))
