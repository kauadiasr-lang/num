// Lista de sons do jogo: cada EVENTO tem 2–5 variações reais (de mais de uma biblioteca), com recorte e nível próprios.
// Fontes: mk:<id> = Mixkit (licença Mixkit Sound Effects, uso comercial sem crédito);
//         k:rpg|impact|ui/<arquivo> = Kenney (CC0).
//         fs:<id> = Freesound, só os marcados CC0 (o baixador recusa os outros).
// `build-audio.mjs` baixa/copia, processa (aparar, fade, normalizar, mono 44,1 kHz, MP3) e gera o manifesto.
const out = {};
/** v(evento, [fontes...], params) → evento_1, evento_2, ... */
function v(name, sources, p = {}) {
  sources.forEach((s, i) => {
    const src = typeof s === 'string' ? s : s.src;
    const extra = typeof s === 'string' ? {} : s;
    delete extra.src;
    out[`${name}_${i + 1}`] = { src, group: p.group || 'combat', max: 1, fade: 0.15, peak: -3, ...p, ...extra };
  });
}
const UI = { group: 'ui' }, W = { group: 'world' }, C = { group: 'combat' };

// ---------- interface ----------
v('ui_hover', ['k:impact/impactWood_light_000', 'k:impact/impactWood_light_001', 'k:impact/impactWood_light_002'], { ...UI, max: 0.25, fade: 0.08, peak: -17 });
v('ui_click', ['k:rpg/metalClick', 'k:rpg/beltHandle1', 'k:rpg/handleSmallLeather'], { ...UI, max: 0.35, fade: 0.1, peak: -9 });
v('ui_back', ['k:rpg/bookFlip2', 'k:rpg/cloth3'], { ...UI, max: 0.35, fade: 0.1, peak: -10 });
v('ui_deny', ['k:impact/impactPlank_medium_001', 'k:impact/impactWood_medium_002'], { ...UI, max: 0.4, fade: 0.1, peak: -8, lowpass: 1700 });
v('ui_open', ['k:rpg/bookOpen', 'k:rpg/creak1', 'mk:1530'], { ...UI, max: 0.9, fade: 0.25, peak: -9 });
v('ui_close', ['k:rpg/bookClose', 'k:rpg/creak2'], { ...UI, max: 0.6, fade: 0.2, peak: -10 });
v('ui_tab', ['k:rpg/bookFlip1', 'k:rpg/bookFlip3', 'mk:1104'], { ...UI, max: 0.45, fade: 0.12, peak: -11 });
v('ui_tick', ['k:ui/tick_001', 'k:ui/tick_002', 'k:ui/tick_004'], { ...UI, max: 0.14, fade: 0.05, peak: -13 });
v('ui_toggle', ['k:ui/toggle_001', 'k:ui/toggle_003'], { ...UI, max: 0.3, fade: 0.08, peak: -11 });
v('ui_toast', ['k:ui/pluck_001', 'k:ui/pluck_002'], { ...UI, max: 0.6, fade: 0.2, peak: -11 });
v('ui_loaded', ['k:ui/confirmation_002'], { ...UI, max: 0.7, fade: 0.2, peak: -10 });
v('coin', ['k:rpg/handleCoins', 'k:rpg/handleCoins2', 'mk:1993'], { ...UI, max: 0.8, fade: 0.2, peak: -8 });
v('coin_big', ['mk:1999', 'mk:1989'], { ...UI, max: 1.1, fade: 0.3, peak: -6 });
v('buy', ['mk:1939', 'k:rpg/metalLatch'], { ...UI, max: 1.1, fade: 0.3, peak: -8 });
v('equip', ['k:rpg/cloth1', 'k:rpg/clothBelt', 'k:impact/impactPlate_light_001'], { ...UI, max: 0.6, fade: 0.15, peak: -9 });
v('pickup', ['k:rpg/handleSmallLeather2', 'k:rpg/dropLeather'], { ...UI, max: 0.6, fade: 0.15, peak: -10 });
v('star', ['mk:3109', 'mk:600'], { ...UI, max: 1.2, fade: 0.5, peak: -8 });
v('levelup', ['mk:2062'], { ...UI, max: 2.6, fade: 0.7, peak: -4 });
v('fanfare_win', ['mk:631'], { ...UI, max: 4.4, fade: 1.0, peak: -4 });
v('fanfare_boss', ['mk:226'], { ...UI, max: 3.8, fade: 1.0, peak: -4 });
v('record', ['mk:2061'], { ...UI, max: 1.9, fade: 0.5, peak: -6 });
v('unlock', ['mk:254'], { ...UI, max: 1.7, fade: 0.4, peak: -7 });
v('reveal_uncommon', ['mk:873'], { ...UI, max: 1.7, fade: 0.5, peak: -7 });
v('reveal_rare', ['mk:2350'], { ...UI, max: 2.2, fade: 0.6, peak: -6 });
v('reveal_legend', [{ src: 'mk:2345', max: 3.4, fade: 1.0 }], { ...UI, peak: -4 });
v('title_hit', ['mk:1066'], { ...UI, max: 3.6, fade: 1.6, peak: -4 });
v('drum_deep', ['mk:563'], { ...UI, max: 2.4, fade: 0.8, peak: -2 });
v('defeat', ['mk:2023', 'mk:565'], { ...UI, max: 2.6, fade: 0.7, peak: -4 });

// ---------- mundo ----------
v('door_open', ['k:rpg/doorOpen_1', 'k:rpg/doorOpen_2'], { ...W, max: 1.0, fade: 0.25, peak: -7 });
v('door_close', ['k:rpg/doorClose_1', 'k:rpg/doorClose_3'], { ...W, max: 0.8, fade: 0.2, peak: -7 });
v('latch', ['mk:1924'], { ...W, max: 0.45, fade: 0.1, peak: -6 });
v('forge', ['mk:836', 'k:impact/impactMetal_medium_001', 'k:impact/impactMining_001'], { ...W, max: 1.0, fade: 0.3, peak: -5 });
v('potion', ['mk:2828'], { ...W, max: 1.3, fade: 0.3, peak: -6 });
// Destilaria do Vale: o caldo borbulhando no alambique
v('brew', ['mk:1321', 'mk:3000'], { ...W, max: 1.8, fade: 0.45, peak: -5 });
v('step_stone', [0, 1, 2, 3, 4].map(i => `k:impact/footstep_concrete_00${i}`), { ...W, max: 0.4, fade: 0.1, peak: -12 });
v('step_grass', [0, 1, 2, 3, 4].map(i => `k:impact/footstep_grass_00${i}`), { ...W, max: 0.4, fade: 0.1, peak: -13 });
v('step_wood', [0, 1, 2].map(i => `k:impact/footstep_wood_00${i}`), { ...W, max: 0.4, fade: 0.1, peak: -12 });
v('step_dirt', [0, 1, 2, 3].map(i => `k:rpg/footstep0${i}`), { ...W, max: 0.4, fade: 0.1, peak: -12 });
v('shuffle', ['k:rpg/cloth2', 'k:rpg/cloth4', 'k:rpg/clothBelt2'], { ...W, max: 0.5, fade: 0.15, peak: -11 });
v('thunder', [{ src: 'mk:1279', max: 3.6, fade: 1.2 }, { src: 'mk:1296', max: 6, fade: 2 }, { src: 'mk:1278', max: 5, fade: 2 }], { ...W, peak: -4 });

// ---------- combate ----------
v('swing_light', ['mk:1487', 'mk:2792', 'mk:1506'], { ...C, max: 0.8, fade: 0.2, peak: -5 });
v('swing_heavy', ['mk:1476', 'mk:1489', 'mk:2158'], { ...C, max: 1.2, fade: 0.3, peak: -4 });
v('swing_punch', ['mk:2141', 'mk:2161'], { ...C, max: 0.9, fade: 0.2, peak: -5 });
v('hit_blade', ['mk:2776', 'mk:2761', 'k:rpg/knifeSlice', 'k:rpg/knifeSlice2'], { ...C, max: 0.9, fade: 0.25, peak: -2 });
v('hit_heavy', ['mk:2795', 'mk:2765', 'mk:2789'], { ...C, max: 1.1, fade: 0.3, peak: -1.5 });
v('hit_axe', ['k:rpg/chop', 'k:impact/impactWood_heavy_002'], { ...C, max: 0.8, fade: 0.2, peak: -2 });
v('hit_blunt', ['k:impact/impactMining_000', 'k:impact/impactMining_002', 'k:impact/impactPunch_heavy_001'], { ...C, max: 0.85, fade: 0.25, peak: -2 });
v('hit_punch', ['mk:2155', 'mk:2153', 'mk:2151', 'k:impact/impactPunch_medium_001', 'k:impact/impactPunch_medium_003'], { ...C, max: 0.9, fade: 0.2, peak: -2.5 });
v('hit_arrow', ['mk:2769', 'mk:2770'], { ...C, max: 0.9, fade: 0.2, peak: -3 });
v('hit_flesh', ['mk:2361', 'mk:2363'], { ...C, max: 1.1, fade: 0.3, peak: -6 });
v('crit_accent', ['k:impact/impactMetal_heavy_001', 'mk:2299'], { ...C, max: 1.2, fade: 0.5, peak: -3 });
v('block', ['k:impact/impactPlate_heavy_000', 'k:impact/impactPlate_heavy_002', 'k:impact/impactPlate_medium_001', 'mk:2775'], { ...C, max: 0.95, fade: 0.25, peak: -2 });
v('clash', ['mk:2160', 'k:impact/impactMetal_medium_001'], { ...C, max: 0.9, fade: 0.25, peak: -2.5 });
v('guard', ['k:impact/impactPlate_light_003', 'k:rpg/beltHandle2'], { ...C, max: 0.5, fade: 0.15, peak: -7 });
v('arrow_shot', ['mk:2771', 'mk:1491'], { ...C, max: 0.9, fade: 0.2, peak: -4 });
v('arrow_whizz', ['mk:2767'], { ...C, max: 0.9, fade: 0.2, peak: -6 });
v('whiff', ['mk:1461', 'mk:1471'], { ...C, max: 0.8, fade: 0.25, peak: -8 });
v('dodge', ['mk:1490', 'mk:1471'], { ...C, max: 0.7, fade: 0.2, peak: -7 });
v('slam', ['k:impact/impactMining_004', { src: 'mk:788', max: 2.2, fade: 0.9 }, 'k:impact/impactPunch_heavy_004'], { ...C, max: 1.0, fade: 0.3, peak: -1 });
v('cast', ['mk:883', 'mk:873'], { ...C, max: 1.6, fade: 0.4, peak: -6 });
v('fire', ['mk:1345', 'mk:1328'], { ...C, max: 1.6, fade: 0.4, peak: -5 });
v('fire_hit', ['mk:1343'], { ...C, max: 1.9, fade: 0.7, peak: -3 });
v('ice', ['k:impact/impactGlass_heavy_001', 'k:impact/impactGlass_medium_002', 'k:ui/glass_003'], { ...C, max: 1.0, fade: 0.3, peak: -4 });
v('heal', [{ src: 'mk:878', max: 2.0, fade: 0.6 }, { src: 'mk:661', max: 2.8, fade: 1.0 }], { ...C, peak: -6 });
v('barrier', ['mk:2350', 'k:ui/glass_001'], { ...C, max: 1.8, fade: 0.5, peak: -7 });
v('stun', ['k:impact/impactBell_heavy_001', 'mk:879'], { ...C, max: 1.6, fade: 0.6, peak: -5 });
v('buff', ['mk:2349'], { ...C, max: 1.6, fade: 0.4, peak: -7 });
v('debuff', ['mk:1528'], { ...C, max: 1.3, fade: 0.4, peak: -8 });
v('bleed', ['mk:263', 'mk:2199'], { ...C, max: 1.0, fade: 0.3, peak: -6 });
v('burn', ['mk:1346'], { ...C, max: 1.0, fade: 0.3, peak: -9 });
v('trap_set', ['k:rpg/metalLatch', 'k:rpg/metalClick'], { ...C, max: 0.5, fade: 0.12, peak: -6 });
v('trap_trigger', ['k:impact/impactMetal_heavy_003', 'mk:1924'], { ...C, max: 0.9, fade: 0.2, peak: -2 });
v('knock', ['k:impact/impactSoft_heavy_001', 'k:impact/impactSoft_heavy_003'], { ...C, max: 0.7, fade: 0.2, peak: -4 });
v('telegraph', [{ src: 'mk:2289', max: 1.9, fade: 0.6 }, { src: 'mk:565', max: 1.4, fade: 0.5 }], { ...C, peak: -3 });
v('death', ['mk:2498', 'mk:753'], { ...C, max: 1.2, fade: 0.4, peak: -2 });
v('gasp', ['mk:966', 'mk:964'], { ...C, max: 0.9, fade: 0.2, peak: -9 });
v('cheer', [{ src: 'mk:462', max: 6.5, fade: 2 }, { src: 'mk:3022', max: 6.5, fade: 2 }, { src: 'mk:518', max: 5, fade: 1.5 }], { ...C, peak: -6 });
v('applause', ['mk:362'], { ...C, max: 7, fade: 2.2, peak: -8 });
v('whistle', ['mk:610'], { ...C, max: 5, fade: 1.5, peak: -9 });
v('boo', ['mk:463'], { ...C, max: 4.5, fade: 1.5, peak: -8 });
v('heartbeat', ['mk:490'], { ...C, max: 1.0, fade: 0.3, peak: -4 });
// covis da estrada (parte D): gota d'água na pedra (o ambiente da caverna: uma gota a cada poucos segundos, com tom sorteado),
// o baú do fundo (rangido de madeira velha) e as pedras que caem quando o chefe do covil cai
v('cave_drip', ['mk:3179'], { ...W, max: 1.1, fade: 0.4, peak: -6 });
// morcegos do teto do covil soltando quando o herói chega perto: asas de couro batendo rápido (3 variações, tom sorteado na cena)
v('bat_flap', [{ src: 'fs:546823', start: 6.2, max: 2.4, fade: 0.7, peak: -4 }, { src: 'mk:2694', max: 1.6, peak: -4 }, { src: 'fs:561009', max: 1.4, peak: -5 }], { ...W, fade: 0.5, highpass: 280 });
v('chest_open', [{ src: 'mk:190', start: 0.05 }], { ...W, max: 1.7, fade: 0.5, peak: -5 });
v('rubble', [{ src: 'mk:403', start: 1.6 }], { ...C, max: 2.6, fade: 0.9, peak: -4, lowpass: 5000 });
// barbeiro da taverna (aba Barbeiro): dois cortes de tesoura de verdade, "tic-tic", de duas gravações diferentes
v('barber_snip', [{ src: 'fs:390167', start: 0.05, max: 0.75 }, { src: 'fs:445965', start: 0.2, max: 0.8 }], { ...UI, fade: 0.15, peak: -8, highpass: 200 });
// montaria (src/scenes/ride.js): o grito de cada bicho ao montar e ao chamar, o bufo do cavalo parado e o casco (laço de trote e de
// galope, com volume e tom acompanhando a velocidade). O cervo não tem gravação de cervo nas bibliotecas livres: usa o bufo, mais
// agudo e baixinho (fica marcado como reaproveitado no AUDIO.md)
v('neigh', [{ src: 'mk:76', start: 0.15 }, { src: 'mk:1762', start: 0.1 }], { ...W, max: 2.4, fade: 0.6, peak: -6 });
v('snort', ['mk:80'], { ...W, max: 1.3, fade: 0.3, peak: -7 });
v('growl', ['mk:3014'], { ...W, max: 2.2, fade: 0.5, peak: -6, lowpass: 6000 });
v('bleat', ['mk:1741', 'mk:319'], { ...W, max: 1.2, fade: 0.3, peak: -7 });
v('hoof_trot', [{ src: 'mk:78', start: 0.4, max: 12 }], { ...W, loop: true, fade: 0, bitrate: '48k', peak: -8 });
v('hoof_gallop', [{ src: 'mk:77', start: 0.4, max: 12 }], { ...W, loop: true, fade: 0, bitrate: '48k', peak: -7 });

// subregiões (src/render/regionscape.js, vida do lugar): o grito de cada bicho que se vê na tela, e os sons das coisas do lugar.
// Um de cada vez, espaçados (de 6 a 20 s), com volume e lado (pan) pela posição na tela: gaivota no Recife e na Máscaras, corvo na
// Necrópole, falcão no ermo, galo na Feira de manhã, coruja à noite no bosque, lobo uivando de noite na Aldeia, sino e sinos de
// vento no Mosteiro, o casco do navio rangendo no Recife e as asas de quem levanta voo quando o herói chega perto
v('gull', ['fs:263786', { src: 'fs:798340', start: 7.8, max: 1.4 }, { src: 'fs:798340', start: 3.3, max: 1.0 }], { ...W, max: 1.2, fade: 0.3, peak: -8, highpass: 300 });
v('crow', ['fs:813115', 'fs:361470', 'mk:316'], { ...W, max: 1.0, fade: 0.2, peak: -8 });
v('hawk', ['mk:1277', 'mk:1268'], { ...W, max: 2.4, fade: 0.8, peak: -9 });
v('rooster', [{ src: 'mk:2462', start: 0.3, max: 3.6 }, 'fs:435508'], { ...W, max: 2.4, fade: 0.6, peak: -8 });
v('owl', ['fs:465697', { src: 'fs:558397', start: 1.0, max: 3.2 }], { ...W, max: 4.4, fade: 1.0, peak: -8, highpass: 120 });
v('wolf_howl', ['mk:1729', 'fs:472402'], { ...W, max: 5.5, fade: 1.6, peak: -7 });
v('bell_toll', ['mk:619', { src: 'fs:554655', start: 0.2 }], { ...W, max: 6, fade: 2.4, peak: -7 });
v('chimes', ['fs:398496', 'mk:2014'], { ...W, max: 3, fade: 1.0, peak: -10 });
// Rei da Cova (#122): osso que estala quando o súdito é atingido e quando a cabeça do Rei se solta; ossos que caem no chão;
// a cabeça que para no chão (baque surdo, sem o estalo). A terra que se abre usa o 'rubble' que já existe.
v('bone_crack', ['mk:2937', 'fs:872378', 'fs:641074'], { ...C, max: 0.9, fade: 0.1, peak: -3, highpass: 180 });
v('bone_fall', [{ src: 'fs:234235', start: 0.2, max: 1.8 }, { src: 'fs:234235', start: 1.5, max: 1.6 }], { ...C, max: 1.8, fade: 0.3, peak: -6 });
// a risada do Zumberlênio quando a arma de osso chega à mão dele (só ele usa)
v('king_laugh', ['mk:421', 'mk:409'], { ...C, max: 2.6, fade: 0.3, peak: -3 });
v('head_thud', ['k:impact/impactSoft_heavy_000', 'k:impact/impactSoft_heavy_001', 'k:impact/impactSoft_heavy_002'], { ...C, max: 0.9, fade: 0.12, peak: -3, lowpass: 2600 });
v('creak', [{ src: 'mk:3076', start: 0.4, max: 3 }, 'fs:113361'], { ...W, max: 2.6, fade: 0.8, peak: -9, lowpass: 5000 });
v('wings', ['fs:153277', { src: 'fs:701283', start: 2.3, max: 1.2 }], { ...W, max: 1.2, fade: 0.3, peak: -8 });

// os 10 itens das subregiões (src/game/regiontools.js): o tiro de mosquete de verdade (pólvora negra, não pistola moderna), o estalo da
// pederneira quando a pólvora molha, o vidro do espelho, o pano da mortalha, a areia da ampulheta voltando, a página do pergaminho e
// do calendário, o tique da balança e a bolsa revirada no portão
v('pistol_shot', [{ src: 'fs:234869', max: 1.6 }, { src: 'fs:538795', max: 1.6 }], { ...C, max: 1.6, fade: 0.6, peak: -3 });
v('pistol_click', ['fs:539973', 'fs:725402'], { ...C, max: 0.6, fade: 0.12, peak: -8 });
v('mirror_chime', ['fs:745014', 'mk:2936'], { ...C, max: 1.4, fade: 0.5, peak: -9 });
v('cloth_tear', ['fs:565970', { src: 'fs:591527', max: 1.3 }], { ...W, max: 1.3, fade: 0.25, peak: -7 });
v('hourglass', [{ src: 'fs:825859', start: 4, max: 2.6 }, { src: 'fs:825859', start: 16, max: 2.6 }, { src: 'mk:1494', max: 1.2 }], { ...W, max: 2.6, fade: 0.9, peak: -9 });
v('page_turn', ['fs:397551', { src: 'mk:1101', max: 1.0 }, 'fs:726518'], { ...UI, max: 1.0, fade: 0.2, peak: -9 });
v('scale_tick', ['mk:2857', 'mk:2858'], { ...UI, max: 0.5, fade: 0.12, peak: -11 });
v('bag_rummage', [{ src: 'fs:574457', start: 0.4, max: 1.8 }, { src: 'fs:367232', start: 1, max: 1.8 }], { ...W, max: 1.8, fade: 0.4, peak: -8 });

// ---------- ambiências (laços) ----------
const A = { group: 'amb', loop: true, fade: 0, bitrate: '48k' };
v('amb_crowd', [{ src: 'mk:364', max: 30 }], { ...A, peak: -12 });
v('amb_wind', [{ src: 'mk:2658', max: 30 }], { ...A, peak: -14 });
v('amb_birds', [{ src: 'mk:2472', max: 36, start: 12 }], { ...A, peak: -14 });
v('amb_crickets', [{ src: 'mk:1789', max: 32 }], { ...A, peak: -14 });
v('amb_rain', [{ src: 'mk:1253', max: 30 }], { ...A, peak: -12 });
v('amb_fire', [{ src: 'mk:1330', max: 20 }], { ...A, peak: -12 });
v('amb_sea', [{ src: 'mk:1185', max: 30 }], { ...A, peak: -14 });

export default out;
