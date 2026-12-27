/* Subregiões — o cenário em volta dos lugares (os lugares de usar e o céu moram em src/render/region.js).
 * A primeira versão de cada subregião era uma faixa só: céu, um morro, uma fileira repetida (as mesmas casinhas na Vila e na Feira),
 * chão liso e os lugares de usar soltos no meio. Lia como cenário de teatro vazio. Aqui entra o que dá lugar e profundidade, sem
 * encher a tela (o jogador já reclamou de fundo poluído na cripta: tudo o que é longe é chapado e lavado pelo ar, o que é perto é
 * pouco e baixo, e o meio da tela, onde as figuras andam, fica livre):
 *   névoa  — a terra mais longe de todas (parallax 0,1), uma silhueta lavada na cor do céu baixo, com o marco do lugar (farol na
 *            costa da Vila, ilhas no Recife, moinho nos campos, capelas em ruína na Necrópole, geleira no Posto, o mosteiro lá no alto
 *            do penhasco, a pirâmide do culto no Altar);
 *   meio   — a arquitetura própria de cada vila (a Vila das Máscaras caiada com telhas e janelas coloridas, a Feira de enxaimel e
 *            palha) e o que fica antes e depois do fundo de cada lugar (pinheiros atrás da paliçada, grade de ferro na Necrópole);
 *   chão   — a trilha de cada terreno (paralelepípedo, areia molhada, terra batida com sulco de roda, lajes, neve pisada, barro
 *            rachado, dunas), de traço fraco;
 *   enfeites — coisas pequenas entre os lugares, que contam quem mora ali (barris e redes no Recife, carrinho e placa de encruzilhada
 *            na Feira, lápides e urnas na Necrópole, couro esticado na Aldeia, lanternas de pedra no Mosteiro, gaiola na Vila sem lei…);
 *   frente — poucas silhuetas escuras na borda de baixo (parallax 1,3): moldura, nunca na frente de quem anda;
 *   vida   — o que se mexe: gaivotas e espuma na costa, confete sobre o palco, pombos que voam quando o herói chega perto, corvos e
 *            névoa rasteira na Necrópole, fumaça de chaminé, folhas, esporos, rajada de neve, incenso, urubus em roda, bola de mato,
 *            tremor de calor. Barato (dezenas de traços por quadro) e desligado com "reduzir movimento".
 * Tudo o que não se mexe é pintado uma vez por tamanho de tela e carimbado, como o resto do jogo. Sorteios de semente fixa: o mesmo
 * lugar é igual em todo jogo; a vida usa um sorteio à parte (cosmético). */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render, Region = R && R.Region; if (!Region) return;
  const { clamp } = AoB, { H0, BASE } = Region, K = Region.kit;
  const { poly, ink, strokes, box, roof, sh, mixc, rgb, INK } = K;
  const CA = () => (R.CaveArt && R.CaveArt.P) || null;
  const TAU = Math.PI * 2;
  const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };

  // ---------- névoa: a terra mais longe (chapada, sem contorno; a cor é a do longe lavada pelo céu baixo) ----------
  const hazeCol = (P, k = 0.58) => mixc(P.far, P.skyLow, k);
  function ridge(c, tw, y0, amp, freq, ph, r, jag = 6) { const pts = [0, BASE + 4]; for (let x = 0; x <= tw; x += 32) pts.push(x, y0 - Math.abs(Math.sin(x / tw * Math.PI * freq + ph)) * amp - r() * jag); pts.push(tw, BASE + 4); poly(c, pts); c.fill(); }
  const HAZE = {
    mascaras(c, tw, P, r) {   // o mar ao longe e um cabo com a cidade branca e o farol
      c.fillStyle = hazeCol(P, 0.7); ridge(c, tw, BASE - 130, 30, 2, 0.4, r, 3);
      c.fillStyle = hazeCol(P, 0.5);
      for (const cx of [260, 1100]) { poly(c, [cx - 240, BASE + 4, cx - 200, BASE - 150, cx - 120, BASE - 200, cx + 40, BASE - 214, cx + 160, BASE - 170, cx + 230, BASE + 4]); c.fill();
        for (let i = 0; i < 9; i++) { const x = cx - 150 + i * 30 + r() * 8, hh = 14 + r() * 16, y = BASE - 196 + Math.abs(i - 4) * 5; c.fillStyle = mixc('#f4ecdc', P.skyLow, 0.45); c.fillRect(x, y - hh, 20, hh); c.fillStyle = mixc('#c0603a', P.skyLow, 0.5); c.fillRect(x - 2, y - hh - 5, 24, 5); }
        c.fillStyle = hazeCol(P, 0.5); }
      // o farol na ponta do cabo
      c.fillStyle = mixc('#f4ecdc', P.skyLow, 0.4); poly(c, [1262, BASE - 168, 1270, BASE - 250, 1286, BASE - 250, 1294, BASE - 168]); c.fill();
      c.fillStyle = mixc('#c0603a', P.skyLow, 0.45); c.fillRect(1264, BASE - 214, 28, 9); poly(c, [1266, BASE - 250, 1278, BASE - 266, 1290, BASE - 250]); c.fill();
    },
    recife(c, tw, P, r) {     // ilhas com coqueiros e um navio parado no horizonte
      c.fillStyle = hazeCol(P, 0.62);
      for (const [x, w, h] of [[180, 260, 70], [760, 180, 46], [1280, 300, 90]]) { c.beginPath(); c.ellipse(x, BASE - 60, w / 2, h, 0, Math.PI, 0); c.fill();
        for (let i = 0; i < 3; i++) { const px = x - w * 0.2 + i * w * 0.18, py = BASE - 60 - h * 0.8; strokes(c, [px, py + 10, px + 6, py - 50], 4, 1, hazeCol(P, 0.62)); for (let j = 0; j < 5; j++) { const a = -Math.PI + j * 0.75; c.beginPath(); c.ellipse(px + 6 + Math.cos(a) * 16, py - 50 + Math.sin(a) * 6 + 6, 18, 4, a, 0, TAU); c.fill(); } } }
      c.fillStyle = hazeCol(P, 0.55); poly(c, [980, BASE - 70, 1100, BASE - 70, 1090, BASE - 56, 990, BASE - 56]); c.fill();
      for (const mx of [1015, 1060]) { c.fillRect(mx, BASE - 150, 3, 80); poly(c, [mx - 22, BASE - 140, mx + 24, BASE - 140, mx + 20, BASE - 86, mx - 18, BASE - 86]); c.fill(); }
    },
    feira(c, tw, P, r) {      // campos que rolam até longe, com um moinho e bosquezinhos
      c.fillStyle = hazeCol(P, 0.62); ridge(c, tw, BASE - 150, 50, 3, 1.1, r, 2);
      c.fillStyle = hazeCol(P, 0.55);
      for (let x = 60; x < tw; x += 140 + r() * 120) { const y = BASE - 150 - Math.abs(Math.sin(x / tw * Math.PI * 3 + 1.1)) * 50 + 10; c.beginPath(); c.ellipse(x, y, 14 + r() * 8, 10, 0, 0, TAU); c.fill(); }
      const mx = 980, my = BASE - 186; poly(c, [mx - 16, my + 60, mx - 9, my, mx + 9, my, mx + 16, my + 60]); c.fill(); poly(c, [mx - 12, my, mx, my - 14, mx + 12, my]); c.fill();
      c.strokeStyle = hazeCol(P, 0.5); c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; c.beginPath(); c.moveTo(mx, my + 2); c.lineTo(mx + Math.cos(a) * 44, my + 2 + Math.sin(a) * 44); c.stroke(); }
    },
    necropole(c, tw, P, r) {  // morros mortos com capelas em ruína e um campanário quebrado
      c.fillStyle = hazeCol(P, 0.5); ridge(c, tw, BASE - 140, 60, 2, 0.6, r, 10);
      c.fillStyle = hazeCol(P, 0.42);
      for (const x of [300, 820, 1330]) { const y = BASE - 160 - r() * 20; c.fillRect(x - 30, y - 60, 60, 70); poly(c, [x - 36, y - 60, x, y - 96, x + 36, y - 60]); c.fill(); c.fillRect(x - 6, y - 130, 12, 40); poly(c, [x - 8, y - 130, x, y - 150, x + 4, y - 136]); c.fill();
        c.fillStyle = hazeCol(P, 0.62); c.beginPath(); c.arc(x, y - 30, 9, Math.PI, 0); c.rect(x - 9, y - 30, 18, 24); c.fill(); c.fillStyle = hazeCol(P, 0.42); }
    },
    uivos(c, tw, P, r) {      // a mata fechada ao longe e um rochedo onde dizem que a matilha uiva
      c.fillStyle = hazeCol(P, 0.55);
      const pts = [0, BASE + 4]; for (let x = 0; x <= tw; x += 18) pts.push(x, BASE - 190 - (x % 36 ? 0 : 26) - Math.sin(x / tw * TAU * 2) * 24 - r() * 12); pts.push(tw, BASE + 4); poly(c, pts); c.fill();
      c.fillStyle = hazeCol(P, 0.45); poly(c, [520, BASE - 170, 560, BASE - 300, 600, BASE - 316, 650, BASE - 280, 690, BASE - 170]); c.fill();
    },
    cogumelos(c, tw, P, r) {  // cogumelos gigantes perdidos na névoa roxa
      c.fillStyle = hazeCol(P, 0.6); ridge(c, tw, BASE - 120, 40, 2, 0.2, r, 4);
      const list = []; for (let x = 90; x < tw; x += 200 + r() * 160) list.push([x, 220 + r() * 120, 70 + r() * 60, 0.5 + r() * 0.12]);
      for (const dx of [-tw, 0, tw]) for (const [x0, hh, rw, haze] of list) { const x = x0 + dx; if (x + rw < 0 || x - rw > tw) continue;   // o chapéu que passa da beira volta do outro lado
        c.fillStyle = hazeCol(P, haze); c.fillRect(x - 9, BASE - hh, 18, hh); c.beginPath(); c.ellipse(x, BASE - hh, rw, rw * 0.42, 0, Math.PI, 0); c.closePath(); c.fill(); }
    },
    gelo(c, tw, P, r) {       // geleiras: picos altos, brancos, com a face azul
      for (let x = -60; x < tw + 60; x += 260 + r() * 120) { const hh = 280 + r() * 90, w = 200 + r() * 80; c.fillStyle = hazeCol(P, 0.45); poly(c, [x - w, BASE + 4, x, BASE - hh, x + w, BASE + 4]); c.fill();
        c.fillStyle = mixc('#ffffff', P.skyLow, 0.3); poly(c, [x - w * 0.36, BASE - hh * 0.64, x, BASE - hh, x + w * 0.4, BASE - hh * 0.6, x + w * 0.16, BASE - hh * 0.66, x - w * 0.1, BASE - hh * 0.58]); c.fill(); }
    },
    mosteiro(c, tw, P, r) {   // o penhasco com o mosteiro de verdade lá no alto e a queda d'água
      c.fillStyle = hazeCol(P, 0.55); ridge(c, tw, BASE - 160, 70, 2, 1.4, r, 8);
      const x = 900; c.fillStyle = hazeCol(P, 0.44); poly(c, [x - 170, BASE + 4, x - 130, BASE - 260, x - 70, BASE - 330, x + 60, BASE - 336, x + 120, BASE - 280, x + 180, BASE + 4]); c.fill();
      c.fillStyle = mixc('#e8dcc8', P.skyLow, 0.45); for (let i = 0; i < 3; i++) { const w = 90 - i * 24, y = BASE - 336 - i * 22; c.fillRect(x - w / 2, y - 18, w, 18); c.fillStyle = mixc('#8a3a2a', P.skyLow, 0.5); poly(c, [x - w / 2 - 12, y - 18, x, y - 34 - (i === 2 ? 8 : 0), x + w / 2 + 12, y - 18]); c.fill(); c.fillStyle = mixc('#e8dcc8', P.skyLow, 0.45); }
      c.strokeStyle = mixc('#ffffff', P.skyLow, 0.25); c.lineWidth = 6; c.beginPath(); c.moveTo(x + 70, BASE - 300); c.quadraticCurveTo(x + 84, BASE - 200, x + 80, BASE - 60); c.stroke();
    },
    desterrados(c, tw, P, r) { // mesas chatas no fim do ermo
      c.fillStyle = hazeCol(P, 0.55);
      for (let x = 40; x < tw; x += 300 + r() * 200) { const w = 160 + r() * 140, hh = 120 + r() * 70; poly(c, [x - w / 2 - 30, BASE + 4, x - w / 2, BASE - hh, x + w / 2, BASE - hh, x + w / 2 + 34, BASE + 4]); c.fill(); }
    },
    sol(c, tw, P, r) {        // a pirâmide do culto no horizonte, entre mesas
      c.fillStyle = hazeCol(P, 0.6); ridge(c, tw, BASE - 110, 50, 3, 0.7, r, 2);
      const x = 1000; c.fillStyle = hazeCol(P, 0.46); for (let i = 0; i < 5; i++) { const w = 300 - i * 52, y = BASE - 100 - i * 38; c.fillRect(x - w / 2, y - 38, w, 40); }
      c.fillStyle = mixc('#e0503a', P.skyLow, 0.4); c.beginPath(); c.arc(x, BASE - 310, 14, 0, TAU); c.fill();
    },
  };

  // ---------- meio: arquitetura própria (substitui a fileira genérica) e o que fica antes/depois do fundo de cada lugar ----------
  const MID = {
    // Vila das Máscaras: casas caiadas de telhado de telha, janelas coloridas, algumas com máscara pintada na fachada; uma cúpula
    mascaras(c, tw, P, r) {
      for (let x = 30; x < tw; x += 120 + r() * 70) {
        const w = 80 + r() * 50, hh = 100 + r() * 70, wall = mixc('#efe4d2', P.mid, 0.28 + r() * 0.14), y = BASE;
        box(c, x - w / 2, y - hh, w, hh, wall, 2); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + w * 0.1, y - hh, w * 0.4, hh);
        const kind = r();
        if (kind < 0.18) { c.beginPath(); c.arc(x, y - hh, w * 0.32, Math.PI, 0); ink(c, mixc('#5a8ab8', P.mid, 0.3), 2); }
        else if (kind < 0.55) roof(c, x, y - hh, w, 30, mixc('#c0603a', P.mid, 0.3));
        else { box(c, x - w / 2 - 4, y - hh - 8, w + 8, 8, mixc('#d8c8b0', P.mid, 0.3), 2); }
        const sc = ['#3a7ab8', '#d0507a', '#4a9a6a', '#e0a83a'][Math.floor(r() * 4)], rows = hh > 140 ? 2 : 1;
        for (let j = 0; j < rows; j++) for (const s of [-1, 1]) { const wx = x + s * w * 0.24 - 8, wy = y - hh + 22 + j * 50; box(c, wx, wy, 16, 20, '#2a2430', 1.6); c.fillStyle = mixc(sc, P.mid, 0.25); c.fillRect(wx - 6, wy, 5, 20); c.fillRect(wx + 17, wy, 5, 20); }
        if (r() < 0.3) { const my = y - hh * 0.42; c.beginPath(); c.ellipse(x, my, 13, 12, 0, 0, TAU); ink(c, mixc(['#e07a3a', '#3a3a52', '#b03a2a', '#ece2c8'][Math.floor(r() * 4)], P.mid, 0.2), 1.6); c.fillStyle = '#120c0a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 5, my - 2, 3, 2.4, 0, 0, TAU); c.fill(); } }
        box(c, x - 9, y - 34, 18, 34, mixc('#5a3a22', P.mid, 0.2), 1.6);
      }
    },
    // Feira: casas de enxaimel (vigas cruzadas) e telhado de palha; um moinho e montes de feno entre elas
    feira(c, tw, P, r) {
      for (let x = 40; x < tw; x += 150 + r() * 80) {
        const w = 90 + r() * 40, hh = 80 + r() * 46, wall = mixc('#ead8b0', P.mid, 0.3), beam = mixc('#6a4a2e', P.mid, 0.2);
        box(c, x - w / 2, BASE - hh, w, hh, wall, 2); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x + w * 0.1, BASE - hh, w * 0.4, hh);
        strokes(c, [x - w / 2, BASE - hh * 0.5, x + w / 2, BASE - hh * 0.5, x - w / 2, BASE - hh, x - w * 0.1, BASE - hh * 0.5, x + w / 2, BASE - hh, x + w * 0.1, BASE - hh * 0.5, x - w * 0.1, BASE - hh * 0.5, x - w * 0.1, BASE, x + w * 0.24, BASE - hh * 0.5, x + w * 0.24, BASE], 3, 0.85, beam);
        poly(c, [x - w / 2 - 14, BASE - hh, x - 8, BASE - hh - 54, x + 8, BASE - hh - 54, x + w / 2 + 14, BASE - hh]); ink(c, mixc('#c8a050', P.mid, 0.25), 2);
        strokes(c, [x - w * 0.3, BASE - hh - 8, x + w * 0.3, BASE - hh - 8, x - w * 0.18, BASE - hh - 26, x + w * 0.18, BASE - hh - 26], 1.6, 0.35);
        box(c, x + w * 0.2 - 8, BASE - hh * 0.36 - 8, 16, 16, '#3a3026', 1.4);
        if (r() < 0.45) { const hx = x + w / 2 + 34; c.beginPath(); c.ellipse(hx, BASE - 4, 24, 26, 0, Math.PI, 0); c.closePath(); ink(c, mixc('#d8b860', P.mid, 0.2), 2); strokes(c, [hx - 14, BASE - 14, hx - 4, BASE - 22, hx + 6, BASE - 12, hx + 14, BASE - 20], 1.4, 0.4); }
      }
      // o moinho (um só, para não virar papel de parede)
      const mx = 640; box(c, mx - 30, BASE - 200, 60, 200, mixc('#d8c8a8', P.mid, 0.3), 2.4); poly(c, [mx - 38, BASE - 200, mx, BASE - 246, mx + 38, BASE - 200]); ink(c, mixc('#8a5a3a', P.mid, 0.25), 2.4);
      box(c, mx - 10, BASE - 40, 20, 40, '#5a3a22', 1.6);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; c.save(); c.translate(mx, BASE - 212); c.rotate(a); poly(c, [4, -5, 104, -14, 104, 14, 4, 5]); ink(c, mixc('#efe4d0', P.mid, 0.3), 1.8); strokes(c, [10, 0, 104, 0], 3, 1, '#6a4a2e'); c.restore(); }
      c.beginPath(); c.arc(mx, BASE - 212, 7, 0, TAU); ink(c, '#5a3a22', 2);
    },
  };
  // antes do fundo de sempre (fica atrás dele)
  const MID_BACK = {
    uivos(c, tw, P, r) {      // pinheiros escuros espiando por cima da paliçada
      for (let x = 10; x < tw; x += 46 + r() * 40) { const hh = 220 + r() * 60, w = 30 + r() * 12; c.fillStyle = sh(P.mid, -0.28); for (let j = 0; j < 3; j++) { const y = BASE - hh + j * 40; poly(c, [x - w + j * 3, y + 56, x, y, x + w - j * 3, y + 56]); c.fill(); } }
    },
    necropole(c, tw, P, r) {  // criptas e uma capela meio caída atrás dos ciprestes
      for (let x = 160; x < tw; x += 380 + r() * 160) { const w = 90 + r() * 40, hh = 110 + r() * 40, col = sh(P.mid, 0.08); box(c, x - w / 2, BASE - hh, w, hh, col, 2); poly(c, [x - w / 2 - 8, BASE - hh, x, BASE - hh - 40, x + w / 2 + 8, BASE - hh]); ink(c, sh(col, -0.1), 2);
        c.beginPath(); c.moveTo(x - 14, BASE); c.lineTo(x - 14, BASE - 44); c.quadraticCurveTo(x, BASE - 62, x + 14, BASE - 44); c.lineTo(x + 14, BASE); ink(c, '#14100c', 1.8); strokes(c, [x, BASE - hh - 40, x, BASE - hh - 70, x - 10, BASE - hh - 58, x + 10, BASE - hh - 58], 3, 0.9); }
    },
    mosteiro(c, tw, P, r) {   // terraços de pedra no morro, com telhadinhos de templo
      for (let x = 200; x < tw; x += 520 + r() * 160) { c.fillStyle = sh(P.far, 0.1); poly(c, [x - 200, BASE, x - 150, BASE - 160, x + 150, BASE - 180, x + 210, BASE]); c.fill();
        for (let j = 0; j < 3; j++) { const y = BASE - 50 - j * 46, w = 180 - j * 40; box(c, x - w / 2, y, w, 12, sh(P.mid, 0.12), 1.6); if (j === 2) { box(c, x - 30, y - 34, 60, 34, '#c8b898', 1.6); poly(c, [x - 46, y - 34, x, y - 60, x + 46, y - 34]); ink(c, '#8a3a2a', 1.6); } } }
    },
    recife(c, tw, P, r) {     // um farol de pedra num rochedo, longe da costa
      const x = 520; poly(c, [x - 90, BASE - 50, x - 60, BASE - 120, x + 50, BASE - 130, x + 90, BASE - 50]); ink(c, sh(P.mid, 0.1), 2);
      poly(c, [x - 16, BASE - 124, x - 10, BASE - 260, x + 10, BASE - 260, x + 16, BASE - 124]); ink(c, '#e8e0d0', 2); for (let i = 0; i < 3; i++) box(c, x - 13 + i, BASE - 150 - i * 36, 26 - i * 2, 10, '#b03a2a', 1.4);
      box(c, x - 14, BASE - 284, 28, 24, '#f2d872', 2); poly(c, [x - 18, BASE - 284, x, BASE - 302, x + 18, BASE - 284]); ink(c, '#3a3a3a', 2);
    },
  };
  // depois do fundo de sempre (fica na frente dele)
  const MID_FRONT = {
    uivos(c, tw, P, r) {      // torres de vigia na paliçada e caveiras de lobo nos postes
      for (let x = 300; x < tw; x += 640) { box(c, x - 34, BASE - 250, 68, 70, '#6a4a2e', 2.2); roof(c, x, BASE - 250, 68, 40, '#3a2a1a'); for (const s of [-1, 1]) box(c, x + s * 28 - 5, BASE - 180, 10, 180, '#5a3a22', 2); strokes(c, [x - 28, BASE - 120, x + 28, BASE - 60, x + 28, BASE - 120, x - 28, BASE - 60], 3, 0.7, '#4a3020'); }
      for (let x = 140; x < tw; x += 420 + r() * 120) { const y = BASE - 168; c.beginPath(); c.ellipse(x, y, 12, 9, 0, 0, TAU); ink(c, '#e8dcc0', 1.8); poly(c, [x - 6, y + 4, x, y + 18, x + 6, y + 4]); ink(c, '#e8dcc0', 1.6); c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 5, y - 1, 2.4, 0, TAU); c.fill(); } for (const s of [-1, 1]) { poly(c, [x + s * 8, y - 6, x + s * 14, y - 18, x + s * 12, y - 4]); ink(c, '#e8dcc0', 1.4); } }
    },
    necropole(c, tw, P, r) {  // trechos de grade de ferro (com falhas: ninguém conserta nada aqui)
      for (let x = 0; x < tw; x += 300 + r() * 140) { const n = 5 + Math.floor(r() * 5); strokes(c, [x, BASE - 50, x + n * 16, BASE - 52, x, BASE - 20, x + n * 16, BASE - 20], 3, 0.9, '#22201c'); for (let i = 0; i <= n; i++) { if (r() < 0.15) continue; const px = x + i * 16, hh = 58 + (i % 2) * 6; strokes(c, [px, BASE, px + (r() < 0.12 ? 8 : 0), BASE - hh], 2.6, 0.95, '#22201c'); poly(c, [px - 3, BASE - hh + 2, px, BASE - hh - 8, px + 3, BASE - hh + 2]); ink(c, '#22201c', 1); } }
    },
    cogumelos(c, tw, P, r) {  // cipós caindo dos chapéus gigantes e cogumelinhos na base
      for (let x = 30; x < tw; x += 90 + r() * 70) { const col = ['#e8c0f0', '#b0e0f0', '#f0c0d0'][Math.floor(r() * 3)]; for (let i = 0; i < 3; i++) { const sx = x + i * 10, hh = 6 + r() * 10; box(c, sx - 1.5, BASE - hh, 3, hh, '#efe6d0', 1); c.beginPath(); c.ellipse(sx, BASE - hh, 6, 4, 0, Math.PI, 0); c.closePath(); ink(c, col, 1.2); } }
    },
    gelo(c, tw, P, r) {       // montes de neve no pé das árvores
      for (let x = 0; x < tw; x += 70 + r() * 60) { c.beginPath(); c.ellipse(x, BASE + 2, 40 + r() * 40, 14 + r() * 8, 0, Math.PI, 0); c.closePath(); ink(c, '#f2f6f8', 1.6); }
    },
    mosteiro(c, tw, P, r) {   // muretas de pedra no caminho do morro
      for (let x = 0; x < tw; x += 260 + r() * 120) { const n = 3 + Math.floor(r() * 3); for (let i = 0; i < n; i++) box(c, x + i * 34, BASE - 22 - (i % 2) * 2, 32, 22, sh(P.mid, 0.18), 1.6); }
    },
    desterrados(c, tw, P, r) { // cerca torta e cactos
      for (let x = 60; x < tw; x += 260 + r() * 180) { if (r() < 0.5) { const n = 4 + Math.floor(r() * 3); for (let i = 0; i < n; i++) strokes(c, [x + i * 22, BASE, x + i * 22 + (r() - 0.5) * 6, BASE - 34 - r() * 8], 3.2, 0.9, '#5a3a22'); strokes(c, [x, BASE - 26, x + (n - 1) * 22, BASE - 22], 2.4, 0.9, '#5a3a22'); }
        else cactus(c, x, BASE, 0.5 + r() * 0.3, sh(P.mid, -0.05)); }
    },
    sol(c, tw, P, r) {        // um arco de rocha vermelha e ossos no chão do fundo
      const x = 760; c.save(); c.translate(x, BASE); c.scale(0.8, 0.8); c.translate(-x, -BASE); poly(c, [x - 160, BASE, x - 150, BASE - 150, x - 110, BASE - 200, x + 110, BASE - 206, x + 150, BASE - 150, x + 160, BASE, x + 110, BASE, x + 100, BASE - 120, x + 60, BASE - 150, x - 60, BASE - 150, x - 100, BASE - 120, x - 110, BASE]); ink(c, mixc(P.mid, P.far, 0.45), 2);
      c.fillStyle = 'rgba(0,0,0,.12)'; poly(c, [x + 20, BASE - 206, x + 110, BASE - 206, x + 150, BASE - 150, x + 160, BASE, x + 110, BASE, x + 100, BASE - 120, x + 60, BASE - 150, x + 20, BASE - 150]); c.fill(); c.restore();
    },
    recife(c, tw, P, r) {     // coqueiros nas pedras
      for (let x = 200; x < tw; x += 360 + r() * 200) palm(c, x, BASE - 30, 0.7 + r() * 0.2, r);
    },
  };
  function cactus(c, x, y, s, col) {
    const arm = (dx, h0, h1) => { c.beginPath(); c.moveTo(x + dx * 10 * s, y - h0 * s); c.lineTo(x + dx * 30 * s, y - h0 * s); c.lineTo(x + dx * 30 * s, y - h1 * s); c.lineWidth = 16 * s + 4; c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 16 * s; c.strokeStyle = col; c.stroke(); };
    arm(-1, 60, 100); arm(1, 80, 124);
    c.beginPath(); c.moveTo(x - 11 * s, y); c.lineTo(x - 11 * s, y - 140 * s); c.arc(x, y - 140 * s, 11 * s, Math.PI, 0); c.lineTo(x + 11 * s, y); c.closePath(); ink(c, col, 2.4);
    strokes(c, [x - 3 * s, y - 10, x - 3 * s, y - 140 * s, x + 4 * s, y - 10, x + 4 * s, y - 140 * s], 1.4, 0.3);
  }
  function palm(c, x, y, s, r) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-4, -120, 26, -230); c.lineTo(38, -228); c.quadraticCurveTo(10, -120, 8, 0); c.closePath(); ink(c, '#8a6a44', 2.6);
    for (let i = 0; i < 6; i++) strokes(c, [-6 + i * 3, -30 - i * 34, 8 + i * 3, -26 - i * 34], 1.6, 0.4);
    for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.95 + i * Math.PI * 0.38 + (r() - 0.5) * 0.2, L = 90 + r() * 20, ex = 32 + Math.cos(a) * L, ey = -230 + Math.sin(a) * L * 0.6 + 30;
      c.beginPath(); c.moveTo(32, -230); c.quadraticCurveTo(32 + Math.cos(a) * L * 0.5, -230 + Math.sin(a) * L * 0.5 - 24, ex, ey); c.quadraticCurveTo(32 + Math.cos(a) * L * 0.5, -230 + Math.sin(a) * L * 0.5 - 4, 32, -224); ink(c, '#4a7a3a', 2); }
    for (const dx of [-6, 8]) { c.beginPath(); c.arc(32 + dx, -222, 7, 0, TAU); ink(c, '#6a4a2e', 1.6); }
    c.restore();
  }

  // ---------- chão: a trilha de cada terreno (traço fraco, por cima da cor do chão) ----------
  const GROUND = {
    mascaras(c, tw, P, r) {   // paralelepípedos na faixa onde se anda
      const y0 = BASE + 36, y1 = BASE + 110; c.fillStyle = sh(P.ground, 0.06); c.fillRect(0, y0, tw, y1 - y0);
      for (let y = y0 + 6, row = 0; y < y1; y += 14, row++) for (let x = (row % 2) * 12; x < tw; x += 24 + r() * 4) { c.beginPath(); c.ellipse(x, y, 10, 5, 0, 0, TAU); c.fillStyle = sh(P.ground, r() < 0.5 ? -0.05 : 0.1); c.fill(); }
      strokes(c, [0, y0, tw, y0, 0, y1, tw, y1], 2, 0.25);
    },
    recife(c, tw, P, r) {     // areia molhada: marcas de onda, conchas, alga, poças
      c.strokeStyle = sh(P.ground, -0.14); c.lineWidth = 1.6; c.globalAlpha = 0.5; for (let i = 0; i < 9; i++) { const y = BASE + 20 + i * 12, ph = r() * 6; c.beginPath(); for (let x = 0; x <= tw; x += 20) c.lineTo(x, y + Math.sin(x / 40 + ph) * 3); c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { const x = r() * tw, y = BASE + 60 + r() * 50; c.beginPath(); c.ellipse(x, y, 30 + r() * 30, 6, 0, 0, TAU); c.fillStyle = 'rgba(80,150,190,.35)'; c.fill(); }
      for (let i = 0; i < 9; i++) { const x = r() * tw, y = BASE + 24 + r() * 90; c.beginPath(); c.arc(x, y, 3.5, Math.PI, 0); c.closePath(); ink(c, r() < 0.5 ? '#f2e0d0' : '#e8b0a0', 1.2); }
      for (let i = 0; i < 4; i++) { const x = r() * tw, y = BASE + 30 + r() * 80; strokes(c, [x, y, x + 8, y - 10, x + 14, y - 2, x + 20, y - 12], 2.4, 0.7, '#3a6a3a'); }
    },
    feira(c, tw, P, r) {      // estrada de terra batida com dois sulcos de roda e palha solta
      const y0 = BASE + 44, y1 = BASE + 104; c.fillStyle = sh(P.ground, -0.06); c.fillRect(0, y0, tw, y1 - y0);
      strokes(c, [0, y0 + 16, tw, y0 + 16, 0, y1 - 16, tw, y1 - 16], 3, 0.18);
      c.strokeStyle = '#e8c868'; c.lineWidth = 1.4; c.globalAlpha = 0.6; for (let i = 0; i < 30; i++) { const x = r() * tw, y = BASE + 20 + r() * 110, a = r() * Math.PI; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 3); c.stroke(); } c.globalAlpha = 1;
    },
    necropole(c, tw, P, r) {  // barro com lajes tortas e musgo
      for (let x = 10; x < tw; x += 48 + r() * 20) { const y = BASE + 60 + (r() - 0.5) * 14; poly(c, [x, y, x + 34, y - 3, x + 38, y + 14, x + 2, y + 16]); ink(c, sh(P.ground, 0.12), 1.4); if (r() < 0.4) { c.fillStyle = 'rgba(90,120,60,.4)'; c.beginPath(); c.ellipse(x + 10, y + 12, 8, 3, 0, 0, TAU); c.fill(); } }
    },
    uivos(c, tw, P, r) {      // trilha de terra com raízes e folhas caídas
      const y0 = BASE + 46, y1 = BASE + 100; c.fillStyle = sh(P.ground, -0.08); c.beginPath(); c.moveTo(0, y0); for (let x = 0; x <= tw; x += 30) c.lineTo(x, y0 + Math.sin(x / 70) * 4); for (let x = tw; x >= 0; x -= 30) c.lineTo(x, y1 + Math.sin(x / 50) * 4); c.fill();
      for (let i = 0; i < 6; i++) { const x = r() * tw, y = BASE + 30 + r() * 80; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 8, x + 46, y + 2); c.lineWidth = 4; c.strokeStyle = sh(P.ground, -0.3); c.stroke(); }
      for (let i = 0; i < 26; i++) { const x = r() * tw, y = BASE + 18 + r() * 110; c.beginPath(); c.ellipse(x, y, 4, 2, r() * Math.PI, 0, TAU); c.fillStyle = ['#b87a3a', '#c8a040', '#8a5a2a'][Math.floor(r() * 3)]; c.fill(); }
    },
    cogumelos(c, tw, P, r) {  // musgo com manchas de esporo e anéis de cogumelinho
      for (let i = 0; i < 14; i++) { const x = r() * tw, y = BASE + 20 + r() * 100; c.beginPath(); c.ellipse(x, y, 20 + r() * 30, 5, 0, 0, TAU); c.fillStyle = rgba(P.accent, 0.12); c.fill(); }
      for (let i = 0; i < 10; i++) { const x = r() * tw, y = BASE + 24 + r() * 96; c.beginPath(); c.ellipse(x, y - 2, 3.5, 2.4, 0, Math.PI, 0); c.closePath(); ink(c, ['#e8c0f0', '#f0e0c0', '#b0d8f0'][i % 3], 1); }
    },
    gelo(c, tw, P, r) {       // neve pisada: pegadas e sombras azuis nas ondulações
      for (let i = 0; i < 10; i++) { const x = r() * tw, y = BASE + 30 + r() * 90; c.beginPath(); c.ellipse(x, y, 40 + r() * 50, 5, 0, 0, TAU); c.fillStyle = 'rgba(140,175,205,.28)'; c.fill(); }
      let x = 20; const y = BASE + 72; while (x < tw - 20) { for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x, y + s * 6, 4, 2.4, 0, 0, TAU); c.fillStyle = 'rgba(120,150,180,.35)'; c.fill(); x += 22; } }
    },
    mosteiro(c, tw, P, r) {   // lajes retas, bem assentadas: aqui alguém varre o chão todo dia
      const y0 = BASE + 40, y1 = BASE + 104; c.fillStyle = sh(P.ground, 0.08); c.fillRect(0, y0, tw, y1 - y0);
      for (let y = y0, row = 0; y < y1; y += 21, row++) { strokes(c, [0, y, tw, y], 1.4, 0.25); for (let x = (row % 2) * 30; x < tw; x += 60) strokes(c, [x, y, x, y + 21], 1.4, 0.25); }
      strokes(c, [0, y1, tw, y1], 2, 0.3);
    },
    desterrados(c, tw, P, r) { // barro rachado e sulcos de carroça
      for (let i = 0; i < 18; i++) { const x = r() * tw, y = BASE + 24 + r() * 100; let px = x, py = y; c.beginPath(); c.moveTo(px, py); for (let j = 0; j < 4; j++) { px += 6 + r() * 10; py += (r() - 0.5) * 8; c.lineTo(px, py); } c.lineWidth = 1.4; c.strokeStyle = sh(P.ground, -0.25); c.stroke(); }
      strokes(c, [0, BASE + 62, tw, BASE + 64, 0, BASE + 90, tw, BASE + 88], 3, 0.15);
    },
    sol(c, tw, P, r) {        // dunas baixas e areia levada pelo vento
      c.strokeStyle = sh(P.ground, -0.14); c.lineWidth = 2; c.globalAlpha = 0.45; for (let i = 0; i < 7; i++) { const y = BASE + 24 + i * 16, ph = r() * 6; c.beginPath(); for (let x = 0; x <= tw; x += 24) c.lineTo(x, y + Math.sin(x / 90 + ph) * 5); c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 4; i++) { const x = r() * tw, y = BASE + 40 + r() * 70; c.beginPath(); c.ellipse(x, y, 50, 8, 0, 0, TAU); c.fillStyle = sh(P.ground, 0.12); c.fill(); }
    },
  };

  // ---------- enfeites entre os lugares (o pé de cada um em 0,0; contam quem mora ali) ----------
  // light: onde acende à noite (a escuridão abre um furo e um brilho por cima), relativo ao pé
  const DECO_ART = {
    lamp_post: { light: [0, -150], draw(c, r) { box(c, -4, -140, 8, 140, '#2a2a30', 2); strokes(c, [0, -140, 18, -150], 3, 1, '#2a2a30'); box(c, 12, -168, 14, 20, '#f2cf72', 2); poly(c, [10, -168, 19, -178, 28, -168]); ink(c, '#2a2a30', 1.6); } },
    mask_post: { draw(c, r) { box(c, -4, -228, 8, 228, '#6a4a2e', 2); box(c, -30, -228, 60, 8, '#6a4a2e', 2); const col = ['#e07a3a', '#3a3a52', '#b03a2a', '#ece2c8'][Math.floor(r() * 4)]; strokes(c, [-18, -220, -18, -206], 1.6, 0.9); c.beginPath(); c.ellipse(-18, -190, 15, 16, 0, 0, TAU); ink(c, col, 2); c.fillStyle = '#120c0a'; for (const s2 of [-1, 1]) { c.beginPath(); c.ellipse(-18 + s2 * 6, -192, 3.5, 3, 0, 0, TAU); c.fill(); } strokes(c, [18, -220, 18, -198], 1.6, 0.9); poly(c, [10, -198, 26, -198, 30, -174, 18, -166, 6, -174]); ink(c, '#d0507a', 1.6); } },
    flower_pots: { draw(c, r) { for (let i = 0; i < 3; i++) { const x = -40 + i * 40, hh = 22 + r() * 8; poly(c, [x - 14, -hh, x + 14, -hh, x + 10, 0, x - 10, 0]); ink(c, '#c0603a', 2); for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(x - 9 + j * 6, -hh - 8 - r() * 8, 4.5, 0, TAU); ink(c, ['#e05050', '#f2c14e', '#d0507a', '#f2f2e8'][(i + j) % 4], 1.2); } } } },
    poster: { draw(c, r) { for (const s of [-1, 1]) box(c, s * 34 - 4, -120, 8, 120, '#6a4a2e', 2); box(c, -44, -130, 88, 74, '#efe3c8', 2); c.beginPath(); c.ellipse(-14, -96, 14, 15, 0, 0, TAU); ink(c, '#ece2c8', 1.6); c.beginPath(); c.ellipse(14, -96, 14, 15, 0, 0, TAU); ink(c, '#3a3a52', 1.6); c.beginPath(); c.arc(-14, -90, 6, 0.1, Math.PI - 0.1); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(14, -84, 6, Math.PI + 0.1, -0.1); c.stroke(); strokes(c, [-32, -66, 32, -66], 3, 0.6, '#b03a2a'); } },
    barrels: { draw(c, r) { const P = CA(); if (!P) return; P.barrel(c, r, -26, 0, 0.8); P.barrel(c, r, 14, 0, 0.75); P.crate(c, r, 30, -46, 0.5); } },
    crates: { draw(c, r) { const P = CA(); if (!P) return; P.crate(c, r, -30, 0, 0.8); P.crate(c, r, 22, 0, 0.7); P.crate(c, r, -8, -42, 0.6); } },
    rowboat: { draw(c, r) { const P = CA(); if (P) { c.save(); c.scale(0.75, 0.75); P.boat(c, r, 0, 0); c.restore(); } strokes(c, [40, -20, 80, -70], 3, 1, '#6a4a2e'); } },
    anchor: { draw(c, r) { const P = CA(); if (P) { c.save(); c.scale(0.8, 0.8); P.anchor(c, r, 0, 0); c.restore(); } } },
    net_rack: { draw(c, r) { for (const s of [-1, 1]) box(c, s * 50 - 4, -130, 8, 130, '#6a4a2e', 2); box(c, -60, -136, 120, 8, '#6a4a2e', 2); c.save(); c.strokeStyle = '#a89070'; c.lineWidth = 1.4; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-46 + i * 11, -128); c.quadraticCurveTo(-46 + i * 11 + 6, -80, -46 + i * 11 - 2, -40 + Math.abs(i - 4) * 6); c.stroke(); } for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(-46, -112 + j * 20); c.quadraticCurveTo(0, -100 + j * 20, 46, -112 + j * 20); c.stroke(); } c.restore(); } },
    palm: { draw(c, r) { palm(c, 0, 0, 1, r); } },
    skull_post: { draw(c, r) { box(c, -4, -120, 8, 120, '#5a3a22', 2); poly(c, [4, -120, 50, -110, 4, -98]); ink(c, '#1a1a1a', 1.8); const P = CA(); if (P) P.skull(c, r, 0, -120, 0.9); } },
    hand_cart: { draw(c, r) { poly(c, [-56, -56, 50, -56, 44, -20, -50, -20]); ink(c, '#8a6238', 2.4); strokes(c, [-56, -38, 50, -38], 1.6, 0.35); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-36 + i * 18, -60, 9, Math.PI, 0); ink(c, ['#c84a3a', '#e8c04a', '#6a9a4a', '#e07a3a', '#a86ad0'][i], 1.6); } c.beginPath(); c.arc(-20, -16, 16, 0, TAU); ink(c, '#6a4a2e', 2.4); strokes(c, [-34, -16, -6, -16, -20, -30, -20, -2], 1.6, 0.8); strokes(c, [50, -40, 92, -24], 4, 1, '#6a4a2e'); } },
    hay: { draw(c, r) { c.beginPath(); c.ellipse(-20, 0, 40, 44, 0, Math.PI, 0); c.closePath(); ink(c, '#d8b860', 2.2); c.beginPath(); c.ellipse(30, 0, 30, 30, 0, Math.PI, 0); c.closePath(); ink(c, '#caa850', 2); strokes(c, [-40, -14, -26, -30, -10, -14, 2, -34, 18, -12, 34, -22], 1.4, 0.35); strokes(c, [-20, -44, -20, 0], 2, 0.3); } },
    signpost: { draw(c, r) { box(c, -5, -170, 10, 170, '#6a4a2e', 2); const arm = (y, dir, w, col) => { poly(c, [0, y, dir * w, y, dir * (w + 14), y + 10, dir * w, y + 20, 0, y + 20]); ink(c, col, 2); strokes(c, [dir * 8, y + 10, dir * (w - 10), y + 10], 2, 0.4); }; arm(-162, 1, 66, '#d8c098'); arm(-134, -1, 58, '#c8b088'); arm(-106, 1, 50, '#d8c098'); arm(-78, -1, 62, '#c8b088'); } },
    tomb: { draw(c, r) { const k = Math.floor(r() * 3); if (k === 0) { box(c, -6, -80, 12, 80, '#8a8a80', 2); box(c, -24, -64, 48, 12, '#8a8a80', 2); } else if (k === 1) { poly(c, [-14, 0, -10, -96, 0, -108, 10, -96, 14, 0]); ink(c, '#7a7a70', 2); } else { box(c, -30, -40, 60, 40, '#8a8a80', 2); c.beginPath(); c.arc(0, -40, 30, Math.PI, 0); ink(c, '#8a8a80', 2); strokes(c, [-12, -40, 12, -40, -12, -26, 8, -26], 2, 0.4); }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(2, -80, 12, 80); c.beginPath(); c.ellipse(-30, -2, 14, 5, 0, 0, TAU); c.fillStyle = 'rgba(90,120,60,.6)'; c.fill(); } },
    urns: { draw(c, r) { const P = CA(); if (!P) return; P.urn(c, r, -18, 0, 0.9); P.urn(c, r, 16, 0, 0.7); } },
    dead_tree: { draw(c, r) { strokes(c, [0, 0, -4, -160, -4, -110, -50, -150, -4, -80, 40, -126, 40, -126, 60, -130, -50, -150, -66, -150, -2, -150, 20, -190], 9, 1, INK); strokes(c, [0, 0, -4, -160, -4, -110, -50, -150, -4, -80, 40, -126, 40, -126, 60, -130, -50, -150, -66, -150, -2, -150, 20, -190], 5, 1, '#4a4038'); } },
    statue: { draw(c, r) { const P = CA(); if (P) P.statue(c, r, 0, 0, 0.7, true); } },
    coffin: { draw(c, r) { poly(c, [-30, 0, -40, -70, -26, -110, 26, -110, 40, -70, 30, 0]); ink(c, '#5a3a22', 2.4); strokes(c, [0, -96, 0, -40, -14, -76, 14, -76], 3, 0.6, '#d8c8a8'); } },
    woodpile: { draw(c, r) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { const x = -42 + i * 26 + j * 13, y = -12 - j * 22; c.beginPath(); c.arc(x, y, 12, 0, TAU); ink(c, '#8a6238', 2); c.beginPath(); c.arc(x, y, 5, 0, TAU); c.strokeStyle = '#5a3a22'; c.lineWidth = 1.2; c.stroke(); } const P = CA(); if (P) { c.save(); c.translate(56, 0); c.scale(0.5, 0.5); P.pick(c, r, 0, 0); c.restore(); } } },
    pelt_rack: { draw(c, r) { for (const s of [-1, 1]) box(c, s * 46 - 4, -150, 8, 150, '#5a3a22', 2); box(c, -56, -154, 112, 8, '#5a3a22', 2); box(c, -56, -40, 112, 6, '#5a3a22', 2); poly(c, [-34, -142, 34, -142, 30, -110, 40, -80, 26, -52, -26, -52, -40, -80, -30, -110]); ink(c, '#8a6a4a', 2); strokes(c, [-40, -146, -30, -132, 40, -146, 30, -132, -40, -46, -26, -56, 40, -46, 26, -56], 1.2, 0.8); } },
    totem: { draw(c, r) { const P = CA(); if (P) P.totem(c, r, 0, 0, 0.8); } },
    cauldron: { light: [0, -40], draw(c, r) { strokes(c, [-34, 0, 0, -70, 34, 0, 0, -70], 4, 1, '#4a3020'); c.beginPath(); c.arc(0, -30, 24, 0, Math.PI); c.lineTo(-24, -30); c.closePath(); ink(c, '#2a2a2a', 2.2); c.beginPath(); c.ellipse(0, -30, 24, 6, 0, 0, TAU); ink(c, '#6a8a4a', 1.6); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-12 + i * 8, 0, 8, 5, 0, Math.PI, 0); ink(c, '#e0703a', 1.2); } } },
    shroom_big: { light: [0, -70], draw(c, r) { const col = ['#b06ad0', '#4ab0c8', '#e07ab0'][Math.floor(r() * 3)]; c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(-16, -50, -6, -80); c.lineTo(8, -80); c.quadraticCurveTo(16, -50, 12, 0); c.closePath(); ink(c, '#efe6d0', 2); c.beginPath(); c.ellipse(1, -82, 46, 26, 0, Math.PI, 0); c.closePath(); ink(c, col, 2.4); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-30 + i * 15, -92 - Math.abs(i - 2) * -4 + (i % 2) * 6, 4, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); } } },
    log_moss: { draw(c, r) { c.beginPath(); c.ellipse(0, -18, 70, 18, 0, 0, TAU); ink(c, '#6a5038', 2.4); c.beginPath(); c.ellipse(64, -18, 10, 16, 0, 0, TAU); ink(c, '#a8845a', 2); c.beginPath(); c.ellipse(-10, -34, 50, 8, 0, Math.PI, 0); c.fillStyle = '#5a8a3a'; c.fill(); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-40 + i * 20, -38, 6, 4, 0, Math.PI, 0); c.closePath(); ink(c, '#f0c0d0', 1.2); } } },
    sled: { draw(c, r) { poly(c, [-50, -30, 40, -30, 44, -46, -50, -46]); ink(c, '#8a6238', 2); strokes(c, [-56, -6, 50, -6, 50, -6, 62, -20], 3, 1, '#4a4038'); strokes(c, [-40, -30, -40, -6, 30, -30, 30, -6], 2.4, 1, '#6a4a2e'); const P = CA(); if (P) { c.save(); c.translate(-4, -46); c.scale(0.5, 0.5); P.crate(c, r, 0, 0, 1); c.restore(); } } },
    snow_pile: { draw(c, r) { c.beginPath(); c.ellipse(0, 0, 60, 30, 0, Math.PI, 0); c.closePath(); ink(c, '#f2f6f8', 2); c.beginPath(); c.ellipse(30, 0, 34, 20, 0, Math.PI, 0); c.closePath(); ink(c, '#e4ecf2', 1.8); strokes(c, [-30, -14, -10, -22, 10, -18], 1.4, 0.25, '#7a90a8'); } },
    ice_crystals: { draw(c, r) { const P = CA(); if (P) P.crystals(c, r, 0, 0, 0.8, '#a8dcf2'); } },
    flag_pole: { draw(c, r) { box(c, -3, -200, 6, 200, '#5a5652', 2); poly(c, [3, -198, 60, -190, 52, -176, 60, -162, 3, -168]); ink(c, '#4a6a9a', 2); poly(c, [12, -186, 24, -192, 24, -172, 12, -176]); ink(c, '#e8eef2', 1.2); } },
    stone_lantern: { light: [0, -78], draw(c, r) { box(c, -10, -50, 20, 50, '#9a9488', 2); box(c, -22, -56, 44, 8, '#8a8478', 2); box(c, -16, -90, 32, 34, '#9a9488', 2); box(c, -8, -84, 16, 20, '#f2cf72', 1.6); poly(c, [-30, -90, 0, -112, 30, -90]); ink(c, '#8a8478', 2); box(c, -4, -122, 8, 10, '#8a8478', 1.6); } },
    prayer_wheel: { draw(c, r) { box(c, -36, -110, 72, 8, '#6a4a2e', 2); for (let i = 0; i < 3; i++) { const x = -22 + i * 22; box(c, x - 8, -100, 16, 60, ['#c8902a', '#b03a2a', '#c8902a'][i], 2); strokes(c, [x - 8, -84, x + 8, -84, x - 8, -56, x + 8, -56], 1.4, 0.5); strokes(c, [x, -40, x, 0], 2, 1, '#6a4a2e'); } box(c, -40, -6, 80, 6, '#6a4a2e', 2); } },
    incense: { draw(c, r) { poly(c, [-20, 0, -16, -26, 16, -26, 20, 0]); ink(c, '#8a6a3a', 2); c.beginPath(); c.ellipse(0, -26, 18, 5, 0, 0, TAU); ink(c, '#6a5030', 1.6); strokes(c, [-4, -26, -6, -46, 4, -26, 6, -48], 1.6, 1, '#5a3a22'); c.fillStyle = '#e0703a'; c.beginPath(); c.arc(-6, -47, 1.8, 0, TAU); c.arc(6, -49, 1.8, 0, TAU); c.fill(); } },
    bonsai: { draw(c, r) { poly(c, [-24, 0, -20, -18, 20, -18, 24, 0]); ink(c, '#4a6a8a', 2); strokes(c, [0, -18, -6, -40, 4, -60], 5, 1, '#5a3a22'); for (const [x, y, w] of [[-14, -48, 18], [12, -62, 20], [-2, -74, 14]]) { c.beginPath(); c.ellipse(x, y, w, 9, 0, 0, TAU); ink(c, '#4a7a4a', 1.6); } } },
    gong: { draw(c, r) { for (const s of [-1, 1]) box(c, s * 40 - 4, -150, 8, 150, '#5a3a22', 2); box(c, -50, -156, 100, 10, '#8a3a2a', 2); strokes(c, [-14, -146, -14, -126, 14, -146, 14, -126], 1.4, 0.9); c.beginPath(); c.arc(0, -96, 32, 0, TAU); ink(c, '#c8902a', 2.4); c.beginPath(); c.arc(0, -96, 12, 0, TAU); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.stroke(); } },
    cactus: { draw(c, r, P) { cactus(c, 0, 0, 0.7 + r() * 0.25, mixc('#5a8a4a', P.mid, 0.3)); } },
    wagon_wreck: { draw(c, r) { c.save(); c.rotate(-0.08); poly(c, [-70, -60, 60, -60, 50, -22, -60, -22]); ink(c, '#6a4a2e', 2.4); strokes(c, [-70, -42, 56, -42], 1.6, 0.35); c.restore(); c.beginPath(); c.arc(-40, -16, 16, 0, TAU); ink(c, '#5a3a22', 2.2); strokes(c, [-54, -16, -26, -16, -40, -30, -40, -2], 1.6, 0.8); c.beginPath(); c.ellipse(50, -6, 18, 6, 0.1, 0, TAU); ink(c, '#5a3a22', 2); } },
    cage: { draw(c, r) { box(c, -4, -200, 8, 200, '#5a3a22', 2); strokes(c, [0, -196, 46, -196, 46, -196, 46, -170], 3, 1, '#3a3430'); c.beginPath(); c.ellipse(46, -132, 22, 8, 0, 0, TAU); c.strokeStyle = '#3a3430'; c.lineWidth = 2.4; c.stroke(); for (let i = 0; i < 6; i++) strokes(c, [28 + i * 7, -166, 28 + i * 7, -128], 2, 0.9, '#3a3430'); c.beginPath(); c.arc(46, -166, 18, Math.PI, 0); c.stroke(); const P = CA(); if (P) P.skull(c, r, 46, -128, 0.6); } },
    cow_skull: { draw(c, r) { const P = CA(); if (P) { P.skull(c, r, 0, 0, 1.2); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 12, -20); c.quadraticCurveTo(s * 34, -24, s * 36, -44); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#efe3c8'; c.stroke(); } } } },
    torch_post: { light: [0, -132], draw(c, r) { box(c, -4, -120, 8, 120, '#5a3a22', 2); poly(c, [-9, -120, 9, -120, 6, -134, -6, -134]); ink(c, '#3a3430', 1.6); c.beginPath(); c.moveTo(-6, -134); c.quadraticCurveTo(-8, -150, 0, -162); c.quadraticCurveTo(8, -150, 6, -134); c.closePath(); ink(c, '#f2a03a', 1.4); } },
    sun_banner: { draw(c, r) { box(c, -4, -220, 8, 220, '#5a3a22', 2); poly(c, [4, -214, 64, -214, 64, -110, 34, -126, 4, -110]); ink(c, '#8a2a1a', 2.2); c.beginPath(); c.arc(34, -176, 16, 0, TAU); ink(c, '#e8a03a', 1.8); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; strokes(c, [34 + Math.cos(a) * 20, -176 + Math.sin(a) * 20, 34 + Math.cos(a) * 26, -176 + Math.sin(a) * 26], 2, 1, '#e8a03a'); } } },
    red_rock: { draw(c, r) { poly(c, [-60, 0, -50, -50, -20, -80, 20, -76, 50, -40, 64, 0]); ink(c, '#a85a38', 2.4); c.fillStyle = 'rgba(0,0,0,.16)'; poly(c, [10, -78, 20, -76, 50, -40, 64, 0, 14, 0]); c.fill(); strokes(c, [-36, -40, -10, -50, 20, -30], 1.6, 0.35); } },
    bones: { draw(c, r) { const P = CA(); if (!P) return; P.bones(c, r, 0, 0, 0.9); P.skull(c, r, 30, 0, 0.8); } },
  };
  // o que cada lugar espalha entre os lugares de usar (em ordem; repete se faltar)
  const DECO = {
    mascaras: ['lamp_post', 'mask_post', 'flower_pots', 'poster', 'lamp_post', 'barrels'],
    recife: ['barrels', 'net_rack', 'rowboat', 'palm', 'anchor', 'skull_post'],
    feira: ['signpost', 'hand_cart', 'hay', 'crates', 'hay', 'barrels'],
    necropole: ['tomb', 'dead_tree', 'urns', 'tomb', 'statue', 'coffin', 'tomb'],
    uivos: ['woodpile', 'pelt_rack', 'cauldron', 'totem', 'woodpile'],
    cogumelos: ['shroom_big', 'log_moss', 'shroom_big', 'shroom_big'],
    gelo: ['snow_pile', 'sled', 'ice_crystals', 'flag_pole', 'snow_pile'],
    mosteiro: ['stone_lantern', 'prayer_wheel', 'incense', 'bonsai', 'stone_lantern', 'gong'],
    desterrados: ['torch_post', 'cactus', 'wagon_wreck', 'cage', 'cow_skull', 'barrels'],
    sol: ['cactus', 'sun_banner', 'red_rock', 'bones', 'sun_banner', 'cactus'],
  };
  const DECO_SIZE = [220, 240];   // espaço de cada enfeite (largura, altura acima do chão)
  /** Onde ficam os enfeites: nos vãos entre os lugares (longe da porta de cada um), de 230 em 230 com um desvio fixo. */
  function decoSpots(id, Rg) {
    const list = DECO[id]; if (!list) return [];
    // largura de cada lugar: a medida do desenho quando existe; os pequenos (braseiro, cova) ocupam pouco, o resto uns 240
    const rr = AoB.makeRng((AoB.hashStr(id + '|deco') >>> 0) || 1), r = () => rr.next(), out = [];
    const half = p => ((Region.SIZE[p.art] || [p.kind === 'brazier' || p.kind === 'grave' ? 90 : 240])[0]) / 2;
    let k = 0;
    for (let x = 430; x < Rg.W - 180; x += 190 + r() * 80) {
      if (Rg.places.some(p => Math.abs(p.x - x) < half(p) + 70)) continue;
      const kind = list[k % list.length]; k++;
      out.push({ x: x + (r() - 0.5) * 30, kind, v: k % 2, y: BASE + 2 + Math.floor(r() * 3) * 4 });
    }
    return out;
  }

  // ---------- frente: poucas silhuetas escuras na borda de baixo (parallax 1,3) ----------
  const FRONT_H = 58;
  function paintFront(c, tw, P, id, r) {
    const col = sh(P.ground, id === 'gelo' || id === 'mosteiro' ? -0.32 : -0.55), y = H0;
    c.fillStyle = col;
    for (let x = 40; x < tw; x += 150 + r() * 200) {
      if (r() < 0.25) continue;
      const kind = r();
      if ((id === 'recife' || id === 'desterrados' || id === 'sol' || id === 'gelo' || id === 'mosteiro') && kind < 0.5) { const w = 40 + r() * 50, hh = 16 + r() * 20; poly(c, [x - w, y + 2, x - w * 0.6, y - hh, x, y - hh - 8, x + w * 0.7, y - hh * 0.7, x + w, y + 2]); c.fill(); continue; }
      if (id === 'necropole' && kind < 0.35) { c.beginPath(); c.moveTo(x - 14, y + 2); c.lineTo(x - 14, y - 34); c.quadraticCurveTo(x, y - 50, x + 14, y - 34); c.lineTo(x + 14, y + 2); c.fill(); continue; }
      if (id === 'cogumelos' && kind < 0.5) { for (let i = 0; i < 2; i++) { const sx = x + i * 26, hh = 20 + r() * 18; c.fillRect(sx - 3, y - hh, 6, hh + 2); c.beginPath(); c.ellipse(sx, y - hh, 16, 10, 0, Math.PI, 0); c.fill(); } continue; }
      // tufo de capim (o mesmo da estrada): leque de folhas finas
      const n = 4 + Math.floor(r() * 4), hh = 18 + r() * 26;
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.38, ex = x + Math.cos(a) * hh * 1.3, ey = y + Math.sin(a) * hh; c.beginPath(); c.moveTo(x - 4, y + 2); c.quadraticCurveTo((x + ex) / 2 - 7, (y + ey) / 2 - 5, ex, ey); c.quadraticCurveTo((x + ex) / 2 + 7, (y + ey) / 2 + 4, x + 4, y + 2); c.fill(); }
    }
  }

  // ---------- a vida: o que se mexe (sorteio cosmético à parte; nada disso muda regra) ----------
  const LIFE = {
    mascaras: { sky: 'gaivota', confetti: 16 },
    recife: { sky: 'gaivota', ground: 'gaivota', foam: true },
    feira: { sky: 'passaro', ground: 'pombo' },
    necropole: { sky: 'corvo', ground: 'corvo', fog: 3 },
    uivos: { leaves: 9, smoke: ['elder', 'shop'] },
    cogumelos: { spores: 22 },
    gelo: { gust: true, smoke: ['barter'] },
    mosteiro: { sky: 'garca', smoke: ['@incense'] },
    desterrados: { sky: 'urubu', tumble: true, dust: true, smoke: ['fence'] },
    sol: { sky: 'urubu', tumble: true, shimmer: true },
  };
  const BIRD = { gaivota: '#f2f2ee', pombo: '#8a8a96', corvo: '#1c1a1e', passaro: '#3a3a3a', garca: '#f2f2ee', urubu: '#2a2220' };
  // de onde sai a fumaça: lugar de usar (id) ou enfeite (@tipo); dy: altura da chaminé
  const SMOKE_AT = { elder: [40, -250], shop: [-90, -250], barter: [81, -250], fence: [50, -150], '@incense': [0, -50] };

  // ---------- sons do lugar (gravações em tools/audio-sources.mjs) ----------
  // Cada subregião soa como o que se vê nela: [evento, quando, intervalo mínimo e máximo (s), volume, eco, de onde].
  // quando: dia (6h–19h), noite (20h–6h, a mesma noite do jogo), manha (5h–9h) ou sempre.
  // de onde: 'ceu' (um dos pássaros desenhados: o som sai do lado da tela em que ele está), 'longe' (fora da tela, de um lado)
  // ou ids de lugar (o navio): o volume cai com a distância e o lado acompanha a posição. Espaçados (mais de 9 s entre um e
  // outro do mesmo tipo) para virar ambiente, não barulho; o eco (reverb) afasta o que é de longe.
  const CALLS = {
    mascaras: [['gull', 'dia', 14, 30, 0.22, 0, 'ceu']],
    recife: [['gull', 'dia', 9, 20, 0.28, 0, 'ceu'], ['creak', 'sempre', 12, 26, 0.34, 0.1, ['ship', 'wager']]],
    feira: [['rooster', 'manha', 16, 34, 0.26, 0.15, 'longe']],
    necropole: [['crow', 'sempre', 10, 22, 0.3, 0.15, 'ceu'], ['owl', 'noite', 16, 34, 0.26, 0.3, 'longe']],
    uivos: [['wolf_howl', 'noite', 24, 48, 0.28, 0.45, 'longe'], ['owl', 'noite', 15, 30, 0.22, 0.3, 'longe']],
    cogumelos: [['owl', 'noite', 14, 28, 0.26, 0.35, 'longe']],
    mosteiro: [['chimes', 'sempre', 14, 30, 0.2, 0.25, 'longe']],
    desterrados: [['hawk', 'dia', 16, 34, 0.22, 0.3, 'ceu']],
    sol: [['hawk', 'dia', 18, 36, 0.2, 0.35, 'ceu']],
  };
  // grito de quem levanta voo do chão perto do herói (as asas tocam sempre; o grito, às vezes)
  const CRY = { gaivota: 'gull', corvo: 'crow' };
  // o sino das horas do Mosteiro: 3 badaladas quando o relógio passa das 6h, do meio-dia e das 18h
  const BELL_HOURS = [6, 12, 18];
  const whenOk = (w, h) => w === 'sempre' || (w === 'dia' ? h >= 6 && h < 19 : w === 'noite' ? h >= 20 || h < 6 : h >= 5 && h < 9);

  class Life {
    constructor(id, Rg, deco) {
      this.id = id; this.Rg = Rg; this.W = Rg.W; this.cfg = LIFE[id] || {}; const cf = this.cfg;
      const rr = AoB.makeRng(((AoB.hashStr(id + '|vida') >>> 0) % 1e9) + 7); this.r = () => rr.next(); const r = this.r;
      this.birds = cf.sky ? Array.from({ length: cf.sky === 'urubu' ? 3 : 4 }, (_, i) => ({ x: r() * this.W, y: 70 + r() * 110, v: (r() < 0.5 ? -1 : 1) * (18 + r() * 16), ph: r() * TAU, cx: 400 + r() * (this.W - 800), cr: 90 + r() * 70 })) : [];
      this.gnd = [];
      if (cf.ground) { const spots = deco.length ? deco.map(d => d.x) : [600, 1400, 2200]; for (let i = 0; i < 5; i++) { const hx = spots[i % spots.length] + (r() - 0.5) * 120 + (i >= spots.length ? 60 : 0); this.gnd.push({ hx, x: hx, y: BASE + 26 + r() * 22, s: 0, t: r() * 5, vx: 0, vy: 0, off: 0, face: r() < 0.5 ? -1 : 1, away: 0 }); } }
      this.parts = [];
      const add = (n, mk) => { for (let i = 0; i < n; i++) this.parts.push(mk(i)); };
      if (cf.confetti) add(cf.confetti, () => ({ k: 'conf', x: r(), y: r(), sp: 14 + r() * 16, ph: r() * TAU, col: ['#e05050', '#e0a83a', '#d0507a', '#50a0e0', '#f2f2e8'][Math.floor(r() * 5)] }));
      if (cf.leaves) add(cf.leaves, () => ({ k: 'leaf', x: r(), y: r(), sp: 16 + r() * 14, ph: r() * TAU, col: ['#b87a3a', '#c8a040', '#8a5a2a'][Math.floor(r() * 3)] }));
      if (cf.spores) add(cf.spores, () => ({ k: 'spore', x: r(), y: r(), sp: 8 + r() * 10, ph: r() * TAU }));
      this.fog = cf.fog ? Array.from({ length: cf.fog }, (_, i) => ({ x: r() * this.W, y: BASE + 40 + i * 24, w: 360 + r() * 260, v: 6 + r() * 8 })) : [];
      this.smoke = [];
      for (const key of cf.smoke || []) {
        const at = SMOKE_AT[key]; if (!at) continue;
        if (key[0] === '@') { for (const d of deco) if (d.kind === key.slice(1)) this.smoke.push({ x: d.x + at[0], y: d.y + at[1], thin: true }); }
        else { const p = Rg.places.find(q => q.id === key); if (p) this.smoke.push({ x: p.x + at[0], y: BASE + at[1] }); }
      }
      this.tw = null; this.twWait = 3 + r() * 6;
      this.gust = 0; this.gustWait = 4 + r() * 5;
      // sons: a primeira espera é meio intervalo (ninguém grita no instante em que o herói chega)
      this.out = []; this.calls = (CALLS[id] || []).map(([ev, when, a, b, vol, wet, from]) => ({ ev, when, a, b, vol, wet, from, wait: a * 0.5 + r() * (b - a) * 0.5 }));
      this.lastH = null;
    }
    // som que sai de x (coordenada do mundo): lado e volume pela posição em relação à câmera
    _emit(ev, x, vol, o) {
      const half = Math.max(200, (this.viewW || 1280) / 2), dx = x - (this.camX || 0), far = Math.abs(dx) - half;
      const v = vol * (far > 0 ? clamp(1 - far / 1400, 0.15, 1) : 1);
      this.out.push({ ev, o: Object.assign({ vol: v, pan: clamp(dx / half, -1, 1) * 0.8, caption: false, minGap: 0.3 }, o) });
    }
    // relógio dos sons do lugar: roda até com "reduzir movimento" (som não é movimento); fica parado sem a hora
    tick(dt, camX, viewW, lit) {                                                       // lit: lua cheia na Aldeia (a matilha uiva mais)
      this.camX = camX; this.viewW = viewW; const h = this.time, r = this.r; if (h === undefined) return;
      for (const k of this.calls) {
        if (!whenOk(k.when, h)) continue;
        if ((k.wait -= dt * (lit && k.ev === 'wolf_howl' ? 2.2 : 1)) > 0) continue;
        k.wait = k.a + r() * (k.b - k.a);
        let x;
        if (Array.isArray(k.from)) { const p = this.Rg.places.find(q => q.id === k.from[Math.floor(r() * k.from.length)]); x = p ? p.x : camX; }
        else if (k.from === 'ceu' && this.birds.length) {
          // o pássaro mais perto do meio da tela (sorteado, um voava do outro lado do mapa e o grito sumia na distância)
          let best = Infinity;
          for (const b of this.birds) { const bx = (this.cfg.sky === 'urubu' ? b.cx + Math.cos(b.ph) * b.cr : b.x) + camX * 0.7; if (Math.abs(bx - camX) < Math.abs(best - camX)) best = bx; }
          x = Math.abs(best - camX) < viewW * 0.6 ? best : camX + Math.sign(best - camX || 1) * viewW * 0.6;
        } else x = camX + (r() < 0.5 ? -1 : 1) * (viewW * (0.55 + r() * 0.35));
        this._emit(k.ev, x, k.vol * (lit && k.ev === 'wolf_howl' ? 1.35 : 1), { wet: k.wet || undefined, caption: k.ev === 'wolf_howl' || k.ev === 'rooster' });
      }
      if (this.id === 'mosteiro') {
        const hh = Math.floor(h);
        if (this.lastH !== null && hh !== this.lastH && BELL_HOURS.includes(hh)) { const bell = this.Rg.places.find(q => q.id === 'bell'); for (let i = 0; i < 3; i++) this._emit('bell_toll', bell ? bell.x : camX, 0.34, { wet: 0.4, delay: i * 2.6, minGap: 0, caption: i === 0 }); }
        this.lastH = hh;
      }
    }
    // pombos e gaivotas dormem de noite (somem do chão e não levantam voo); o corvo da Necrópole fica
    sleeping() { return this.cfg.ground !== 'corvo' && this.time !== undefined && whenOk('noite', this.time); }
    // a vez da cena: devolve e esvazia a fila (a cena toca, o desenho não fala com o áudio)
    sounds() { const o = this.out; this.out = []; return o; }
    update(dt, heroX, camX, viewW) {
      const r = this.r; this.camX = camX; this.viewW = viewW;
      for (const b of this.birds) { if (b.x !== b.x) continue; if (this.cfg.sky === 'urubu') { b.ph += dt * 0.35; } else { b.x += b.v * dt; if (b.x < -200) b.x = this.W + 150; if (b.x > this.W + 200) b.x = -150; } }
      const asleep = this.sleeping();
      for (const p of this.gnd) {
        p.t += dt; if (asleep) continue;
        if (p.s === 0) { if (Math.abs(heroX - p.x) < 120) { p.s = 1; p.vx = (p.x >= heroX ? 1 : -1) * (120 + r() * 80); p.vy = -(110 + r() * 60); p.face = Math.sign(p.vx); p.away = 0;
          this._emit('wings', p.x, 0.42, { minGap: 0.25 }); const cry = CRY[this.cfg.ground]; if (cry && r() < 0.6) this._emit(cry, p.x, 0.3, { delay: 0.15 + r() * 0.2, minGap: 0.5 }); } }
        else if (p.s === 1) { p.x += p.vx * dt; p.off += p.vy * dt; p.vy -= 12 * dt; p.away += dt; if (p.away > 5) { p.s = 2; p.away = 0; } }
        else if (p.s === 2) { p.away += dt; if (p.away > 9 && Math.abs(heroX - p.hx) > 360) { p.s = 0; p.x = p.hx; p.off = 0; } }
      }
      if (this.cfg.tumble) {
        if (!this.tw) { this.twWait -= dt; if (this.twWait <= 0) { const dir = r() < 0.5 ? 1 : -1; this.tw = { x: camX - dir * (viewW / 2 + 80), dir, v: 90 + r() * 60, rot: 0, hop: 0, life: 0 }; } }
        else { const t = this.tw; t.x += t.dir * t.v * dt; t.rot += t.dir * t.v * dt / 22; t.hop += dt * 5; t.life += dt; if (t.life > 30 || Math.abs(t.x - camX) > viewW / 2 + 200) { this.tw = null; this.twWait = 8 + r() * 10; } }
      }
      // rajada do Gelo: o risco branco e o vento juntos (a cena sobe o laço do vento enquanto a rajada passa)
      if (this.cfg.gust) { if (this.gust > 0) this.gust -= dt; else { this.gustWait -= dt; if (this.gustWait <= 0) { this.gust = 2.4; this.gustWait = 6 + r() * 6; this.out.push({ ev: 'gust', o: { s: 2.4 } }); } } }
      for (const f of this.fog) { f.x += f.v * dt; if (f.x - f.w > this.W + 100) f.x = -f.w; }
    }
    // pássaros no céu (parallax 0,3 de quem está longe): desenhados antes do chão e dos lugares, que passam na frente deles
    sky(c, camX, vl, vr, L, t) {
      const day = L.day, cf = this.cfg;
      if (this.birds.length && (day > 0.25 || cf.sky === 'corvo')) {
        c.save(); c.lineCap = 'round'; const a = cf.sky === 'corvo' ? 1 : clamp((day - 0.25) * 2, 0, 1); c.globalAlpha = a;
        for (const b of this.birds) {
          let x, y, dir;
          if (cf.sky === 'urubu') { x = b.cx + Math.cos(b.ph) * b.cr; y = b.y + Math.sin(b.ph) * b.cr * 0.3; dir = -Math.sin(b.ph) > 0 ? 1 : -1; }
          else { x = b.x; y = b.y + Math.sin(t * 0.6 + b.ph) * 8; dir = Math.sign(b.v); }
          const px = x + camX * 0.7; if (px < vl - 60 || px > vr + 60) continue;
          const slow = cf.sky === 'urubu' || cf.sky === 'garca', fl = slow ? Math.sin(t * 2 + b.ph) * 2 : Math.sin(t * 9 + b.ph) * 6, wl = slow ? 16 : 10;
          c.strokeStyle = INK; c.lineWidth = slow ? 3 : 2.4; c.beginPath(); c.moveTo(px - wl, y - fl); c.quadraticCurveTo(px - wl * 0.4, y - 4, px, y); c.quadraticCurveTo(px + wl * 0.4, y - 4, px + wl, y - fl); c.stroke();
          if (BIRD[cf.sky] === '#f2f2ee') { c.strokeStyle = BIRD[cf.sky]; c.lineWidth = 1.2; c.stroke(); }
        }
        c.restore();
      }
    }
    // atrás das figuras, na frente dos lugares: pássaros no chão e fumaça
    back(c, camX, vl, vr, L, t) {
      const cf = this.cfg;
      // pássaros no chão: ciscam; voam quando o herói chega perto e voltam depois que ele vai embora
      if (!this.sleeping()) for (const p of this.gnd) { if (p.s === 2 || p.x < vl - 30 || p.x > vr + 30) continue; groundBird(c, p, t, BIRD[cf.ground]); }
      // fumaça: bolinhas que sobem, crescem e somem
      if (this.smoke.length) { c.save(); for (const s of this.smoke) { if (s.x < vl - 80 || s.x > vr + 80) continue; for (let i = 0; i < 6; i++) { const ph = (t * (s.thin ? 0.32 : 0.22) + i / 6) % 1, x = s.x + Math.sin(ph * 5 + i) * 8 + ph * 30, y = s.y - ph * (s.thin ? 90 : 140), rad = (s.thin ? 3 : 8) + ph * (s.thin ? 8 : 22); c.globalAlpha = (1 - ph) * (s.thin ? 0.35 : 0.42); c.fillStyle = s.thin ? '#d8d0c8' : '#b8b0a8'; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); } } c.restore(); }
    }
    // espuma no mar do Recife (o mar fica no fundo do meio, parallax 0,5): tela em coordenadas de tela
    foam(c, camX, k, w, t) {
      if (!this.cfg.foam) return;
      c.save(); c.strokeStyle = 'rgba(240,250,255,.7)'; c.lineWidth = 2 * k; c.lineCap = 'round';
      const off = camX * 0.5 * k;
      for (let i = 0; i < 14; i++) { const base = i * 160 * k, ph = (t * 0.25 + i * 0.37) % 1, x = ((base - off + t * 10 * k) % (14 * 160 * k) + 14 * 160 * k) % (14 * 160 * k) - 80 * k; if (x > w + 80 * k) continue;
        const y = (BASE - 52 + (i % 3) * 16) * k, len = (26 + (i % 4) * 10) * k * Math.sin(ph * Math.PI); c.globalAlpha = Math.sin(ph * Math.PI) * 0.8; c.beginPath(); c.moveTo(x - len, y); c.quadraticCurveTo(x, y - 4 * k, x + len, y); c.stroke(); }
      c.restore();
    }
    // na frente das figuras (e debaixo da escuridão): confete, folhas, esporos, névoa rasteira, bola de mato, poeira, rajada, calor
    front(c, camX, vl, vr, L, t) {
      const span = vr - vl, cf = this.cfg;
      for (const p of this.parts) {
        let x, y;
        if (p.k === 'spore') { y = BASE + 60 - ((p.y * 300 + t * p.sp) % 300); x = vl + ((p.x * span + Math.sin(t * 0.7 + p.ph) * 20 - camX * 0.1) % span + span) % span; c.globalAlpha = (0.25 + L.night * 0.4) * clamp((BASE + 60 - y) / 60, 0, 1); c.fillStyle = L.night > 0.4 ? '#e0c0ff' : '#f8f0ff'; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); continue; }
        y = -10 + ((p.y * 520 + t * p.sp) % 520); x = vl + ((p.x * span + Math.sin(t * 1.1 + p.ph) * 30 + (p.k === 'leaf' ? t * 12 : 0) - camX * 0.15) % span + span) % span;
        if (p.k === 'conf' && L.night > 0.6) continue;
        c.globalAlpha = 0.85; c.fillStyle = p.col; c.save(); c.translate(x, y); c.rotate(t * 2 + p.ph); if (p.k === 'leaf') { c.beginPath(); c.ellipse(0, 0, 5, 2.4, 0, 0, TAU); c.fill(); } else c.fillRect(-3, -1.5, 6, 3 * Math.abs(Math.sin(t * 3 + p.ph)) + 0.6); c.restore();
      }
      c.globalAlpha = 1;
      if (this.tw) { const tw = this.tw, y = BASE + 92 - Math.abs(Math.sin(tw.hop)) * 16; c.save(); c.translate(tw.x, y); c.rotate(tw.rot); c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.6; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(0, 0, 14, 9, i * 0.5, 0, TAU); c.stroke(); } c.restore(); }
      if (cf.dust || cf.shimmer) { c.save(); for (let i = 0; i < 4; i++) { const x = vl + (((i * 337 + t * 40) % (span + 400)) - 200), y = BASE + 70 + i * 12; c.globalAlpha = 0.12; c.fillStyle = cf.shimmer ? '#fff0c8' : '#e8c89a'; c.beginPath(); c.ellipse(x, y, 140, 6, 0, 0, TAU); c.fill(); } c.restore(); }
      if (cf.shimmer && L.day > 0.5) { const hot = clamp(1 - Math.abs((this.time || 12) - 13) / 6, 0, 1); if (hot > 0.05) { c.save(); c.strokeStyle = `rgba(255,240,210,${(0.18 * hot).toFixed(3)})`; c.lineWidth = 2; for (let j = 0; j < 4; j++) { const y = BASE - 6 + j * 6; c.beginPath(); for (let x = vl; x <= vr; x += 24) c.lineTo(x, y + Math.sin(x / 30 + t * 4 + j) * 2.2); c.stroke(); } c.restore(); } }
      if (cf.gust && this.gust > 0) { const g2 = this.gust / 2.4, a = Math.sin(g2 * Math.PI); c.save(); c.strokeStyle = `rgba(255,255,255,${(0.55 * a).toFixed(3)})`; c.lineWidth = 2; c.lineCap = 'round'; for (let i = 0; i < 14; i++) { const x = vl + ((i * 173 + (1 - g2) * 900) % (span + 200)) - 100, y = BASE + 10 + ((i * 47) % 120); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + (i % 3) * 16, y - 3); c.stroke(); } c.restore(); }
    }
  }
  // névoa rasteira (Necrópole): desenhada DEPOIS da escuridão — de noite a névoa é clara (a lua bate nela); debaixo do escuro sumia
  Life.prototype.mist = function (c, vl, vr, L) {
    for (const f of this.fog) { if (f.x + f.w < vl || f.x - f.w > vr) continue; const a = (0.16 + L.night * 0.1).toFixed(3), gr = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.w);
      gr.addColorStop(0, `rgba(200,214,200,${a})`); gr.addColorStop(1, 'rgba(200,214,200,0)'); c.fillStyle = gr; c.save(); c.translate(f.x, f.y); c.scale(1, 0.12); c.translate(-f.x, -f.y); c.beginPath(); c.arc(f.x, f.y, f.w, 0, TAU); c.fill(); c.restore(); }
  };
  function groundBird(c, p, t, col) {
    const fly = p.s === 1, x = p.x, y = p.y + p.off, peck = !fly && Math.sin(p.t * 2.6) > 0.7 ? 4 : 0;
    c.save(); c.translate(x, y); c.scale(p.face, 1);
    if (!fly) { c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 2, 9, 2.4, 0, 0, TAU); c.fill(); strokes(c, [-1, 0, -2, -6, 3, 0, 2, -6], 1.4, 0.9); }
    c.beginPath(); c.ellipse(0, -10, 9, 6, -0.1, 0, TAU); ink(c, col, 1.6);
    c.beginPath(); c.arc(7, -15 + peck, 4.4, 0, TAU); ink(c, col, 1.6);
    poly(c, [10.5, -15.5 + peck, 16, -14 + peck, 10.5, -13 + peck]); ink(c, '#e0a83a', 1);
    c.fillStyle = INK; c.beginPath(); c.arc(8.2, -16 + peck, 1, 0, TAU); c.fill();
    if (fly) { const fl = Math.sin(t * 22) * 9; strokes(c, [-2, -12, -10, -20 - fl, 2, -12, 6, -22 - fl], 2.6, 1, col === '#1c1a1e' ? '#3a3640' : INK); }
    else { poly(c, [-8, -11, -15, -9, -8, -7]); ink(c, sh(col, -0.2), 1.2); }
    c.restore();
  }

  // ---------- melhora de desenhos que ficaram pobres ----------
  const ART = Region.ART;
  // campanário: o sino de verdade no alto (antes era uma torre lisa sem sino — "Sino da Aurora" sem sino)
  ART.bell_tower = function (c, r) {
    box(c, -60, -330, 120, 330, '#b8a890'); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(8, -330, 52, 330);
    for (let i = 0; i < 5; i++) strokes(c, [-60, -40 - i * 44, 60, -40 - i * 44], 2, 0.25);
    c.beginPath(); c.moveTo(-40, -230); c.lineTo(-40, -292); c.quadraticCurveTo(0, -326, 40, -292); c.lineTo(40, -230); c.closePath(); ink(c, '#2a2220', 2.4);
    strokes(c, [-34, -300, 34, -300], 4, 1, '#5a3a22');
    c.beginPath(); c.moveTo(-6, -300); c.quadraticCurveTo(-8, -282, -22, -246); c.lineTo(22, -246); c.quadraticCurveTo(8, -282, 6, -300); c.closePath(); ink(c, '#c8902a', 2.4);
    c.fillStyle = 'rgba(255,240,190,.5)'; c.beginPath(); c.moveTo(-3, -296); c.quadraticCurveTo(-6, -280, -15, -252); c.lineTo(-8, -252); c.quadraticCurveTo(-2, -280, -1, -296); c.fill();
    c.beginPath(); c.arc(0, -244, 4, 0, TAU); ink(c, '#8a6a2a', 1.4);
    roof(c, 0, -330, 120, 70, '#8a3a2a');
    c.beginPath(); c.moveTo(-36, 0); c.lineTo(-36, -96); c.quadraticCurveTo(0, -132, 36, -96); c.lineTo(36, 0); c.closePath(); ink(c, '#4a3a2a', 2.4);
    strokes(c, [-26, -20, 26, -20, -26, -50, 26, -50, -26, -80, 26, -80], 1.4, 0.35, '#c8b898');
    strokes(c, [44, -230, 44, -90], 1.6, 0.6, '#c8b898');
  };
  // navio do Recife: casco com castelo de popa, portinholas e casco escorado em vigas (está em seco, para a limpeza do casco)
  ART.pirate_ship = function (c, r) {
    for (const x of [-170, -60, 60, 170]) strokes(c, [x - 30, 0, x, -60, x + 30, 0], 6, 1, '#5a3a22');
    c.beginPath(); c.moveTo(-250, -170); c.quadraticCurveTo(-210, -40, -20, -40); c.quadraticCurveTo(170, -40, 250, -186); c.lineTo(250, -232); c.lineTo(150, -232); c.lineTo(150, -180); c.lineTo(-206, -164); c.closePath(); ink(c, '#4a3020', 3);
    c.save(); c.clip(); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-260, -100, 520, 70); c.restore();
    strokes(c, [-232, -140, 236, -150, -214, -112, 222, -118, -184, -84, 200, -88], 2, 0.4);
    for (let i = 0; i < 6; i++) { const x = -150 + i * 52; box(c, x - 9, -132, 18, 14, '#1a120c', 1.6); }
    box(c, 160, -224, 80, 40, '#5a3a24', 2); for (let i = 0; i < 3; i++) box(c, 170 + i * 24, -214, 14, 16, '#f2cf72', 1.4);
    strokes(c, [-252, -172, -300, -200], 5, 1, '#5a3a22');
    for (const [mx, top, sw] of [[-70, -420, 90], [70, -440, 100]]) {
      box(c, mx - 6, top, 12, Math.abs(top) - 160, '#5a3a22', 2.4);
      c.beginPath(); c.moveTo(mx - sw, top + 30); c.quadraticCurveTo(mx, top + 70, mx + sw, top + 30); c.lineTo(mx + sw - 10, top + 190); c.quadraticCurveTo(mx, top + 210, mx - sw + 10, top + 190); c.closePath(); ink(c, '#e8dcc0', 2.6);
      strokes(c, [mx - sw * 0.5, top + 50, mx - sw * 0.45, top + 196, mx + sw * 0.5, top + 50, mx + sw * 0.45, top + 196], 1.4, 0.25);
      strokes(c, [mx, top, -250, -172, mx, top, 248, -226], 1.2, 0.5);
    }
    poly(c, [70, -440, 136, -430, 124, -416, 136, -402, 70, -406]); ink(c, '#1a1a1a', 2);
    c.fillStyle = '#e8e0d0'; c.beginPath(); c.arc(94, -424, 6, 0, TAU); c.fill(); strokes(c, [84, -412, 104, -404, 84, -404, 104, -412], 2, 1, '#e8e0d0');
  };
  // a mesa dos capitães: o casco de um barco virado em taverna, com bandeirinhas e lanterna
  const tavernShip0 = ART.tavern_ship;
  ART.tavern_ship = function (c, r, P) {
    tavernShip0(c, r, P);
    c.beginPath(); c.moveTo(-170, -170); c.quadraticCurveTo(-40, -130, 128, -200); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < 8; i++) { const t2 = i / 7, x = -170 + t2 * 298, y = -170 + Math.sin(t2 * Math.PI) * 30 - t2 * 30; poly(c, [x - 7, y, x + 7, y, x, y + 14]); ink(c, ['#e05050', '#e8c04a', '#3a8aa8', '#f2f2e8'][i % 4], 1); }
    box(c, -150, -120, 12, 16, '#f2cf72', 1.6); strokes(c, [-144, -120, -144, -134], 1.4, 0.8);
  };

  // ---------- a subregião vista da estrada, ao longe ----------
  // Antes, quem passava pela estrada só via o portãozinho e a placa quando já estava em cima deles. Agora o lugar aparece no meio do
  // caminho (o mesmo parallax dos morros da estrada) uns 2 mil passos antes: os prédios do próprio lugar, pequenos, quase da cor do
  // morro (a distância come o desenho e sobra um quarto dele), em cima de uma elevação da cor do meio da estrada, com uma bandeirola
  // na cor da placa. De noite, umas poucas luzes (janelas, lanternas, fogo-fátuo) marcam onde ele fica.
  // [arte, deslocamento x, escala, deslocamento y]: a primeira é a principal (leva a bandeirola) e é desenhada por último (na frente)
  const SKYLINE = {
    mascaras: { art: [['stage', 10, 0.4], ['tent_oracle', -175, 0.34], ['mask_rack', 175, 0.34]], lights: [[-60, -96], [70, -96], [-175, -50]] },
    recife: { art: [['pirate_ship', 40, 0.38, 6], ['tavern_ship', -170, 0.3, 6]], lights: [[-215, -80], [70, -110]] },
    feira: { art: [['tent_exchange', 0, 0.4], ['stall', -165, 0.34], ['stall', 160, 0.34]], lights: [[-165, -60], [160, -60], [0, -70]] },
    necropole: { art: [['mausoleum', 0, 0.4], ['crypt_queen', 175, 0.32], ['grave', -150, 0.42], ['grave', -105, 0.36]], lights: [[0, -60], [-130, -40], [175, -70]], wisp: true },
    uivos: { art: [['hut_lodge', -40, 0.4], ['stone_circle', 165, 0.3], ['palisade_gate', -200, 0.3]], lights: [[-60, -60], [-10, -60]] },
    // os cogumelos do lugar são miúdos (de colher): de longe, o que se vê são os gigantes do vale, desenhados aqui; névoa mais leve
    // porque o bosque é escuro e comia o desenho inteiro
    cogumelos: { draw: c => { for (const [x, h, w, col] of [[-120, 120, 112, '#b070d0'], [50, 160, 142, '#5aa8b8'], [185, 92, 84, '#d070a0']]) {
      c.beginPath(); c.moveTo(x - w * 0.1, 0); c.quadraticCurveTo(x - w * 0.04, -h * 0.5, x - w * 0.08, -h); c.lineTo(x + w * 0.08, -h); c.quadraticCurveTo(x + w * 0.04, -h * 0.5, x + w * 0.1, 0); c.closePath(); ink(c, '#e8e0d0', 3);
      c.beginPath(); c.ellipse(x, -h, w / 2, w * 0.34, 0, Math.PI, 0); c.closePath(); ink(c, col, 3);
      c.fillStyle = 'rgba(255,255,255,.55)'; for (const [sx, sy, sr] of [[-0.2, -0.16, 0.07], [0.12, -0.22, 0.05], [0.26, -0.08, 0.04]]) { c.beginPath(); c.arc(x + sx * w, -h + sy * w, sr * w, 0, TAU); c.fill(); } } },
      fog: 0.6, flag: false, lights: [[-120, -150], [50, -190], [185, -122]], wisp: true },
    gelo: { art: [['cabin_trapper', 10, 0.4], ['ice_gate', -175, 0.32], ['brazier', 165, 0.46]], lights: [[-20, -60], [165, -42]] },
    mosteiro: { art: [['bell_tower', -70, 0.4], ['hall', 95, 0.38]], lights: [[-70, -150], [60, -70], [130, -70]] },
    desterrados: { art: [['shack_fence', 40, 0.4], ['gallows_gate', -165, 0.36], ['board_wanted', 195, 0.34]], lights: [[20, -55], [-150, -40]] },
    sol: { art: [['obelisk', -30, 0.44], ['altar_sun', 125, 0.36], ['tent_cult', -185, 0.32]], lights: [[125, -72], [-185, -45]] },
  };
  const SKY_TOP = 40;                                      // altura da elevação onde o lugar fica (em unidades, acima da beira do meio)
  function skyline(c, id) {
    const Rg = AoB.Data.regions[id], S = SKYLINE[id], B = Rg && AoB.Data.biomes[Rg.land]; if (!S || !B) return;
    const rr = AoB.makeRng(AoB.hashStr(id + '|longe')), r = () => rr.next(), sil = mixc(sh(B.mid, -0.22), B.far, 0.3);
    c.save();
    if (S.draw) { c.save(); c.translate(0, -SKY_TOP + 2); S.draw(c, Rg); c.restore(); }
    else for (let i = S.art.length - 1; i >= 0; i--) { const [art, dx, sc, dy = 0] = S.art[i], fn = ART[art]; if (!fn) continue; c.save(); c.translate(dx, -SKY_TOP + 2 + dy); c.scale(sc, sc); fn(c, r, Rg.pal); c.restore(); }
    // a distância: tudo vira quase a cor do morro (fica um quarto do desenho, o bastante para reconhecer o lugar sem brigar com a estrada)
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = S.fog || 0.74; c.fillStyle = sil; c.fillRect(-320, -330, 640, 340);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    // a bandeirola na cor da placa do lugar, no alto do prédio principal
    if (S.flag !== false && S.art) {
      const [a0, dx0, sc0, dy0 = 0] = S.art[0], top = -SKY_TOP + 2 + dy0 - ((Region.SIZE[a0] || [240, 260])[1]) * sc0 * 0.92;
      c.strokeStyle = mixc(INK, sil, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(dx0, top + 6); c.lineTo(dx0, top - 22); c.stroke();
      c.fillStyle = mixc(Rg.color, sil, 0.25); c.beginPath(); c.moveTo(dx0 + 1, top - 22); c.quadraticCurveTo(dx0 + 12, top - 20, dx0 + 22, top - 15); c.quadraticCurveTo(dx0 + 12, top - 12, dx0 + 1, top - 10); c.fill();
    }
    // a elevação, por trás de tudo, da cor exata do meio da estrada (emenda sem contorno com os morros de lá)
    c.globalCompositeOperation = 'destination-over'; c.fillStyle = B.mid;
    c.beginPath(); c.moveTo(-300, 6); c.bezierCurveTo(-240, 6, -215, -SKY_TOP, -150, -SKY_TOP); c.lineTo(150, -SKY_TOP); c.bezierCurveTo(215, -SKY_TOP, 240, 6, 300, 6); c.closePath(); c.fill();
    c.restore();
  }

  // ---------- o que region.js chama ----------
  R.RegionScape = {
    HAZE, MID, MID_BACK, MID_FRONT, GROUND, DECO, DECO_ART, DECO_SIZE, FRONT_H, decoSpots, paintFront, Life,
    skyline, SKYLINE, SKY_TOP,
    has: id => !!(HAZE[id] || MID[id]),
  };
})(typeof window !== 'undefined' ? window : globalThis);
