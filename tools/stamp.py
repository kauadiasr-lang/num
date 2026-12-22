#!/usr/bin/env python3
"""Carimba a versão dos arquivos do jogo em index.html (rode antes de cada envio: python3 tools/stamp.py).

Por quê: o site é servido pelo GitHub Pages, que deixa navegadores e proxies guardarem cada arquivo por ~10 minutos. Sem um carimbo
na URL, logo depois de um envio o jogador pode receber o index.html novo com um script ou uma arte da versão anterior, e as partes
deixam de se encaixar. O carimbo é um resumo (hash) do conteúdo: só muda quando algum arquivo do jogo muda, então rodar duas vezes
sem mudança nenhuma não gera diferença no git.

O que ele grava:
  - window.AOB_V='<carimbo>' num <script> antes do primeiro script do jogo (AoB.v() em src/core/util.js usa isso nos scripts
    carregados depois, nas artes do corpo e nos sons);
  - ?v=<carimbo> em cada <script src="src/..."> e <link href="css/..."> do próprio index.html.
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTS = ['src', 'css', 'assets/art', 'assets/audio']


def digest():
    h = hashlib.sha1()
    for part in PARTS:
        for f in sorted((ROOT / part).rglob('*')):
            if f.is_file() and '__pycache__' not in f.parts:
                h.update(str(f.relative_to(ROOT)).encode())
                h.update(f.read_bytes())
    return h.hexdigest()[:10]


def main():
    ver = digest()
    page = ROOT / 'index.html'
    s = page.read_text(encoding='utf-8')
    s2 = re.sub(r'((?:src|href)="(?:src|css)/[^"?]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"', lambda m: f'{m.group(1)}?v={ver}"', s)
    tag = f"<script>window.AOB_V='{ver}';</script>"
    if 'window.AOB_V=' in s2:
        s2 = re.sub(r"<script>window\.AOB_V='[0-9a-f]*';</script>", tag, s2)
    else:
        i = s2.index('<script src="src/')
        s2 = s2[:i] + tag + '\n' + s2[i:]
    if s2 != s:
        page.write_text(s2, encoding='utf-8')
        print('carimbo', ver, '(index.html atualizado)')
    else:
        print('carimbo', ver, '(sem mudança)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
