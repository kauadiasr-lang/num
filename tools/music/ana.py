# Mede cada faixa baixada: duração, canais, taxa, loudness integrado (LUFS) e LRA (faixa dinâmica: orquestra varia, loop chiptune é chapado),
# e gera espectrogramas (primeiros 90 s) em folhas de 6 para olhar a textura (orquestra = bandas largas e suaves; chip = linhas finas de harmônicos).
import json, os, subprocess, sys, re, zipfile
import numpy as np
from PIL import Image, ImageDraw
RAW, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
files = sorted(f for f in os.listdir(RAW) if f.rsplit('.', 1)[-1] in ('mp3', 'ogg', 'wav'))
res = {}
for f in files:
    p = os.path.join(RAW, f); key = f.rsplit('.', 1)[0]
    pr = json.loads(subprocess.run(['ffprobe', '-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', p], capture_output=True, text=True).stdout)
    st = pr['streams'][0]; dur = float(pr['format']['duration'])
    eb = subprocess.run(['ffmpeg', '-nostats', '-i', p, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', eb); LRA = re.findall(r'LRA:\s+([\d.]+) LU', eb); peak = None
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', p, '-t', '90', '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    n = 1024; hop = 512; frames = max(1, (len(x) - n) // hop); win = np.hanning(n)
    S = np.abs(np.fft.rfft(np.stack([x[i * hop:i * hop + n] * win for i in range(frames)]), axis=1)).T + 1e-7
    db = 20 * np.log10(S); db = np.clip((db - db.max() + 80) / 80, 0, 1)
    # nitidez dos picos: média da razão pico/mediana por quadro (harmônicos isolados e estáveis = mais "sintético")
    flat = float(np.mean(np.exp(np.mean(np.log(S), axis=0)) / np.mean(S, axis=0)))
    img = Image.fromarray((np.flipud(db[:400]) * 255).astype(np.uint8)).resize((900, 200))
    res[key] = {'file': f, 'dur': round(dur, 1), 'ch': st.get('channels'), 'sr': st.get('sample_rate'), 'codec': st.get('codec_name'), 'I': float(I[-1]) if I else None, 'LRA': float(LRA[-1]) if LRA else None, 'flat': round(flat, 4), 'img': img}
    print(key, res[key]['dur'], res[key]['ch'], res[key]['sr'], res[key]['I'], res[key]['LRA'], res[key]['flat'], flush=True)
keys = list(res)
for s in range(0, len(keys), 6):
    sheet = Image.new('L', (900, 6 * 222), 0); d = ImageDraw.Draw(sheet)
    for i, k in enumerate(keys[s:s + 6]):
        sheet.paste(res[k]['img'], (0, i * 222 + 20)); d.text((4, i * 222 + 4), f"{k}  {res[k]['dur']}s  I={res[k]['I']} LRA={res[k]['LRA']} flat={res[k]['flat']}", fill=255)
    sheet.save(os.path.join(OUT, f'spec_{s // 6}.png'))
json.dump({k: {kk: vv for kk, vv in v.items() if kk != 'img'} for k, v in res.items()}, open(os.path.join(OUT, 'ana.json'), 'w'), indent=1)
