# Uso: python3 -I tools/music/build.py <pasta dos originais> <saída> <raw_manifest.json> [ids,separados,por,vírgula]  (seamcheck.py <saída> confere as emendas)
# Monta as faixas do jogo a partir dos arquivos baixados (CC0, OpenGameArt). Para cada uma:
#  - 'xf': corpo do laço [S, E) com crossfade de igual potência de F s na emenda (o começo do corpo funde o que viria depois de E
#          com o que vem depois de S: a volta do fim ao começo é contínua na amostra e musical no período);
#  - 'whole': o arquivo inteiro já feito para laço (ou uma peça que recomeça, com o silêncio das pontas aparado);
#  - 'once': vinheta tocada uma vez (vitória/derrota).
# Laços ganham 0,5 s de folga dos dois lados (cópia do fim antes e do começo depois): o atraso do codificador MP3 nunca cai na emenda;
# o jogo usa loopStart/loopEnd dentro do arquivo. Loudness por cena (ebur128 medido no corpo), limitador a -1 dBFS, MP3 estéreo 96 kb/s.
import json, os, subprocess, sys, re, hashlib
import numpy as np
SR = 44100; PAD = 0.5
RAW, OUT, MAN = sys.argv[1], sys.argv[2], sys.argv[3]; os.makedirs(OUT, exist_ok=True)
man = json.load(open(MAN))
def dec(p): raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']); return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
def lufs(x):
    p = subprocess.run(['ffmpeg', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr.decode())[-1])
def trim(x, db=-60):
    e = np.max(np.abs(x), axis=1); th = 10 ** (db / 20); idx = np.where(e > th)[0]
    return x[max(0, idx[0] - int(0.02 * SR)):min(len(x), idx[-1] + int(0.6 * SR))] if len(idx) else x
# id do arquivo, chave do bruto, modo, parâmetros, alvo LUFS
SPEC = [
  ('title_legend', 'legend', 'whole', {'trim': 1}, -16),
  ('battle_cynic', 'battle_a', 'xf', {'S': 36.04968, 'E': 88.66195}, -14),
  ('battle_pursuit', 'pursuit', 'whole', {}, -14),
  ('battle_qazi', 'qazi', 'xf', {'S': 90.38889, 'E': 159.72222}, -14),
  ('boss_junkala', 'boss_jj', 'whole', {}, -13.5),
  ('boss_heart_evil', 'evil', 'whole', {'trim': 1}, -14),
  ('street_nightmares', 'nightmares', 'xf', {'S': 24.7, 'E': 65.49}, -14.5),
  ('crypt_dramatic', 'boss_dram', 'whole', {'trim': 1}, -15),
  ('temple_endgame', 'endgame', 'whole', {'trim': 1}, -15),
  ('wild_swordfight', 'swordfight', 'whole', {'trim': 1}, -14.5),
  ('wild_war', 'war_ss', 'xf', {'S': 203.2, 'E': 259.95}, -14.5),
  ('porto_market', 'market', 'whole', {}, -17),
  ('porto_minstrel', 'minstrel', 'whole', {}, -17),
  ('gorkhal_orcs', 'orcs', 'whole', {}, -16.5),
  ('gorkhal_tribal', 'tribal', 'xf', {'S': 142.2, 'E': 190.2, 'F': 0.08}, -17),
  ('sylvaneth_whisper', 'forest_wh', 'whole', {}, -18),
  ('sylvaneth_forest', 'forest_bf', 'whole', {'trim': 1}, -18),
  ('kharzum_feast', 'feast', 'whole', {}, -17),
  ('kharzum_shore', 'vik_shore', 'whole', {}, -17),
  ('night_bard', 'bard', 'whole', {}, -18),
  ('night_inn', 'inn', 'whole', {}, -18),
  ('forest_peace', 'forest_pf', 'whole', {}, -19),
  ('forest_explore', 'explore', 'xf', {'S': 97.9, 'E': 176.44}, -19),
  ('forest_dark', 'forest_dk', 'whole', {}, -19),
  ('sting_victory', 'victory', 'once', {'trim': 1}, -14),
  ('sting_defeat', 'defeat', 'once', {'trim': 1}, -15),
]
only = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None
res = json.load(open(os.path.join(OUT, 'build.json'))) if os.path.exists(os.path.join(OUT, 'build.json')) else {}
for fid, key, mode, o, target in SPEC:
    if only and fid not in only: continue
    m = man[key]; x = dec(m['local'] if not key == 'forest_wh' else os.path.join(RAW, 'forest_wh.ogg'))
    if mode == 'xf':
        S, E, F = int(o['S'] * SR), int(o['E'] * SR), int(o.get('F', 1.2) * SR)
        assert E + F <= len(x), (fid, E + F, len(x))
        body = x[S:E].copy(); t = np.linspace(0, np.pi / 2, F)[:, None]
        body[:F] = x[S:S + F] * np.sin(t) + x[E:E + F] * np.cos(t)
    else:
        body = trim(x) if o.get('trim') else x
        if o.get('trim'):                                    # peça que recomeça: 8 ms de entrada e 0,3 s de saída nas pontas aparadas
            body = body.copy(); fi, fo = int(0.008 * SR), int(0.3 * SR); body[:fi] *= np.linspace(0, 1, fi)[:, None]; body[-fo:] *= np.linspace(1, 0, fo)[:, None]
        if mode == 'whole' and not o.get('trim'):
            # laço do arquivo inteiro: 40 ms de sobreposição na emenda (o fim funde no começo) tiram o estalo de arquivos cujo
            # última amostra não casa com a primeira (o inn tinha um degrau 12x maior que a variação normal)
            F = int(0.04 * SR); t = np.linspace(0, np.pi / 2, F)[:, None]; nb = body[F:].copy(); nb[-F:] = body[-F:] * np.cos(t) + body[:F] * np.sin(t); body = nb
    L = len(body)
    if mode == 'once': pad_a = 0; full = body
    else: pad_a = int(PAD * SR); full = np.concatenate([body[-pad_a:], body, body[:pad_a]])
    I = lufs(body); g = target - I
    tmp = os.path.join(OUT, fid + '.f32')
    (full * 10 ** (g / 20)).astype(np.float32).tofile(tmp)
    dst = os.path.join(OUT, fid + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', tmp, '-af', 'alimiter=limit=0.891:level=false', '-c:a', 'libmp3lame', '-b:a', '96k', dst], check=True)
    os.remove(tmp)
    data = open(dst, 'rb').read()
    res[fid] = {'src': key, 'page': m['page'], 'title_file': m['file'], 'author': m['author'], 'license': m['license'], 'src_bytes': m['bytes'], 'mode': mode,
                'cut': [o.get('S'), o.get('E')] if mode == 'xf' else None, 'xfade': o.get('F', 1.2) if mode == 'xf' else None,
                'loop': None if mode == 'once' else [round(pad_a / SR, 5), round((pad_a + L) / SR, 5)], 'len': round(len(full) / SR, 3),
                'lufs_in': I, 'gain_db': round(g, 2), 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()[:16]}
    print(fid, res[fid]['loop'], res[fid]['len'], round(I, 1), '→', target, len(data), flush=True)
json.dump(res, open(os.path.join(OUT, 'build.json'), 'w'), indent=1)
