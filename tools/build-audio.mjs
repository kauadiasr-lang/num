#!/usr/bin/env node
// Monta o áudio do jogo a partir de tools/audio-sources.mjs:
//   1) copia os sons Kenney e baixa os do Mixkit (via a ferramenta free_sfx.mjs da skill game-asset-pipeline)
//   2) processa tudo com process_sfx.py (aparar silêncio, fade, normalizar, mono 44,1 kHz, MP3)
//   3) escreve assets/audio/*.mp3, src/data/audio-manifest.js e AUDIO.md
//
// uso: node tools/build-audio.mjs --raw <pasta com kenney-* e _results> [--skill <pasta da skill>] [--skip-download]
//      [--only evento1,evento2]   monta só esses eventos; os outros ficam como estão (mp3 e linha do AUDIO.md), sem precisar
//                                 baixar de novo os pacotes Kenney e o resto do Mixkit
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sources from './audio-sources.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const RAW = resolve(opt('raw', ''));
const SKILL = opt('skill', '/root/.claude/plugins/synced/8121cc18-f1b4-44d6-8953-7515a005defb_c0c149aa-160f-421e-91d1-bc6125cb3d0a/game-skills/skills/game-asset-pipeline');
const OUT = join(root, 'assets', 'audio');
const PACKS = { rpg: 'kenney-rpg-audio', impact: 'kenney-impact-sounds', ui: 'kenney-interface-sounds' };
const skipDownload = args.includes('--skip-download');
const ONLY = (opt('only', '') || '').split(',').filter(Boolean);
const inOnly = key => !ONLY.length || ONLY.includes(key.replace(/_\d+$/, ''));
if (!RAW || !existsSync(RAW)) { console.error('use --raw <pasta>'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

// 1a) Kenney: cópia local
const kenneyMeta = {};
for (const [key, s] of Object.entries(sources)) {
  if (!s.src.startsWith('k:') || !inOnly(key)) continue;
  const [pack, file] = s.src.slice(2).split('/');
  const from = join(RAW, PACKS[pack], 'Audio', `${file}.ogg`);
  if (!existsSync(from)) { console.error('faltando', from); process.exit(1); }
  copyFileSync(from, join(RAW, `${key}.ogg`));
  kenneyMeta[key] = { site: 'Kenney', pack: PACKS[pack], file: `${file}.ogg`, licence: 'CC0 1.0 (public domain)', url: 'https://kenney.nl/assets' };
}

// 1b) Mixkit e Freesound (CC0): um download por id, copiado para as demais chaves que usam o mesmo som
const byId = new Map();
for (const [key, s] of Object.entries(sources)) {
  if (!/^(mk|fs):/.test(s.src) || !inOnly(key)) continue;
  if (!byId.has(s.src)) byId.set(s.src, []);
  byId.get(s.src).push(key);
}
const findRaw = (key) => ['.mp3', '.wav', '.ogg', '.m4a'].map(e => join(RAW, key + e)).find(existsSync);
if (!skipDownload) {
  const pending = [];
  for (const [id, keys] of byId) if (!findRaw(keys[0])) pending.push(`${keys[0]}=${id}`);
  console.log(`Mixkit/Freesound: ${byId.size} sons, ${pending.length} a baixar`);
  for (let i = 0; i < pending.length; i += 12) {
    const chunk = pending.slice(i, i + 12);
    const r = spawnSync('node', [join(SKILL, 'scripts', 'free_sfx.mjs'), 'get', RAW, ...chunk], { stdio: 'inherit', env: { ...process.env, PLAYWRIGHT_PATH: process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright' } });
    if (r.status !== 0) console.error('aviso: lote', i, 'terminou com status', r.status);
  }
}
for (const [id, keys] of byId) {
  const first = findRaw(keys[0]);
  if (!first) { console.error('SEM ARQUIVO para', id, keys[0]); continue; }
  const ext = first.slice(first.lastIndexOf('.'));
  for (const k of keys.slice(1)) {
    if (!findRaw(k)) copyFileSync(first, join(RAW, k + ext));
    const srcJson = join(RAW, `${keys[0]}-source.json`);
    if (existsSync(srcJson)) copyFileSync(srcJson, join(RAW, `${k}-source.json`));
  }
}

// 2) processamento
const spec = {};
for (const [key, s] of Object.entries(sources)) {
  if (!inOnly(key)) continue;
  const p = { max: s.max, fade: s.fade, peak: s.peak };
  for (const f of ['start', 'lowpass', 'highpass', 'loop', 'bitrate']) if (s[f] !== undefined) p[f] = s[f];
  spec[key] = p;
}
const specPath = join(RAW, '_spec.json');
writeFileSync(specPath, JSON.stringify(spec, null, 1));
const table = execFileSync('python3', [join(SKILL, 'scripts', 'process_sfx.py'), RAW, OUT, specPath], { encoding: 'utf8', maxBuffer: 1 << 26 });
console.log(table.split('\n').slice(-3).join('\n'));

// 3) manifesto e AUDIO.md
const events = {};
for (const [key, s] of Object.entries(sources)) {
  if (!existsSync(join(OUT, key + '.mp3'))) { console.error('sem saída para', key); continue; }
  const ev = key.replace(/_\d+$/, '');
  (events[ev] = events[ev] || { group: s.group, loop: !!s.loop, files: [] }).files.push(key);
}
const manifest = `/* GERADO por tools/build-audio.mjs — não edite à mão. */\n(function (g) { (g.AoB = g.AoB || {}).AudioManifest = ${JSON.stringify(events)}; })(typeof window !== 'undefined' ? window : globalThis);\n`;
writeFileSync(join(root, 'src', 'data', 'audio-manifest.js'), manifest);

let md = '# AUDIO.md — registro dos sons\n\nTodos os efeitos são **gravações reais** de bibliotecas gratuitas para uso comercial sem crédito obrigatório; ' +
  'cada evento do jogo usa 2 a 5 variações (sorteadas com leve variação de tom) e mais de uma biblioteca, para o jogo não soar igual a todos que usam uma só.\n\n' +
  '- **Mixkit** — Mixkit Sound Effects Free License (uso comercial, sem crédito).\n- **Freesound** — só sons CC0 1.0.\n- **Kenney** — CC0 1.0.\n\n' +
  '## Processamento\nAparar silêncio inicial abaixo de -50 dBFS, recorte por `max` com fade de saída, mono 44,1 kHz, normalizar o pico por som, MP3 64 kb/s (ambiências 48 kb/s, em laço com fade de 30 ms na emenda).\n\n' +
  '## Fontes\n\n| Arquivo de runtime | Biblioteca | Título / arquivo | Licença | Bytes originais | Bytes runtime |\n| --- | --- | --- | --- | ---: | ---: |\n';
let rawTotal = 0, outTotal = 0;
for (const [key, s] of Object.entries(sources)) {
  const o = join(OUT, key + '.mp3'); if (!existsSync(o)) continue;
  if (!inOnly(key)) continue;
  const raw = findRaw(key); const rb = raw ? statSync(raw).size : 0; const ob = statSync(o).size;
  rawTotal += rb; outTotal += ob;
  let site, title, lic;
  if (s.src.startsWith('k:')) { const m = kenneyMeta[key]; site = 'Kenney'; title = `${m.pack}/${m.file}`; lic = 'CC0'; }
  else {
    const jf = join(RAW, `${key}-source.json`); let j = {};
    if (existsSync(jf)) j = JSON.parse(readFileSync(jf, 'utf8'));
    const fsd = s.src.startsWith('fs:');
    const url = j.url || j.page, cut = [s.src, s.start ? `a partir de ${String(s.start).replace('.', ',')} s` : '', s.loop ? 'laço' : `até ${String(s.max).replace('.', ',')} s`, s.highpass ? `passa-alta ${s.highpass} Hz` : '', s.lowpass ? `passa-baixa ${String(s.lowpass / 1000).replace('.', ',')} kHz` : ''].filter(Boolean).join('; ');
    site = fsd ? 'Freesound' : 'Mixkit'; title = `${j.title || s.src}${j.author && fsd ? ` (${j.author})` : ''}${url ? ` — [página](${url})` : ''} (${cut})`; lic = fsd ? 'CC0' : 'Mixkit SFX Free';
  }
  md += `| \`${key}.mp3\` | ${site} | ${title} | ${lic} | ${rb.toLocaleString('en-US')} | ${ob.toLocaleString('en-US')} |\n`;
}
md += `\n**Total:** ${rawTotal.toLocaleString('en-US')} → ${outTotal.toLocaleString('en-US')} bytes (${(100 * (1 - outTotal / rawTotal)).toFixed(1)}% menor).\n`;
if (!ONLY.length) writeFileSync(join(root, 'AUDIO.md'), md);
else {
  // com --only: o AUDIO.md atual tem notas e seções escritas à mão; só entram (ou são trocadas) as linhas dos eventos montados,
  // antes da linha do total, e o total é refeito somando a tabela
  const rows = md.split('\n').filter(l => /^\| `[a-z0-9_]+\.mp3` \|/.test(l));
  const cur = readFileSync(join(root, 'AUDIO.md'), 'utf8').split('\n').filter(l => { const m = l.match(/^\| `([a-z0-9_]+)\.mp3` \|/); return !(m && inOnly(m[1])); });
  const ti = cur.findIndex(l => l.startsWith('**Total:**'));
  cur.splice(ti > 0 ? (cur[ti - 1] === '' ? ti - 1 : ti) : cur.length, 0, ...rows);
  let rt = 0, ot = 0; const fi = cur.indexOf('## Fontes'), te = cur.findIndex(l => l.startsWith('**Total:**'));
  for (const l of cur.slice(fi, te)) { const m = l.match(/^\| `[a-z0-9_]+\.mp3` \|/); if (!m) continue; const c = l.split('|').map(x => x.trim()); rt += +c[c.length - 3].replace(/,/g, '') || 0; ot += +c[c.length - 2].replace(/,/g, '') || 0; }
  if (te > 0) cur[te] = `**Total:** ${rt.toLocaleString('en-US')} → ${ot.toLocaleString('en-US')} bytes (${(100 * (1 - ot / rt)).toFixed(1)}% menor).`;
  writeFileSync(join(root, 'AUDIO.md'), cur.join('\n'));
}
console.log(`ok: ${Object.keys(events).length} eventos, ${Object.keys(sources).length} arquivos, ${(outTotal / 1024).toFixed(0)} KB`);
