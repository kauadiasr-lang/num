/* Arena — fundo da luta. A HORA e o TEMPO são os do mundo (state.world): uma luta às 22h numa noite de chuva acontece no escuro,
 * com tochas acesas, areia molhada e trovão. A liga muda a plateia e os enfeites (a Lendária ganha braseiros e bandeiras de ouro);
 * a cidade muda pedra, bandeiras, cores e o que aparece atrás das arquibancadas (templos, paliçada, árvores, montanhas).
 * A camada estática (céu, horizonte, arquibancada, muro, areia) é pintada uma vez numa tela fora da vista; só tochas, plateia,
 * bandeiras, poeira e clima se mexem. Céu, clima e escuridão vêm de src/render/sky.js — os mesmos da praça. */
(function (g) {
  'use strict';
  const AoB = g.AoB, R = AoB.Render = AoB.Render || {}, { clamp } = AoB, doc = g.document;

  // por liga: areia, muro, quanto de plateia e enfeites; a cor do céu vem da hora (Sky.colors), não da liga
  const THEMES = {
    sand:  { sand: ['#d9bf8c', '#b89a66'], wall: ['#9c8662', '#6d5b40'] },
    dusk:  { sand: ['#c9a574', '#9d7c52'], wall: ['#8a6a56', '#4e3a32'] },
    torch: { sand: ['#c29a66', '#8f6e44'], wall: ['#6e524a', '#3a2a26'], braziers: true },
    moon:  { sand: ['#b7ae92', '#857e66'], wall: ['#5c6274', '#30364a'], braziers: true },
    gold:  { sand: ['#d9b46a', '#a8843e'], wall: ['#8a6a3a', '#4a3418'], braziers: true, gold: true },
  };
  const FALLBACK_PAL = { skyTop: '#27406b', skyMid: '#6d8fbf', skyLow: '#f4c58a', accent: '#d6483f', night: '#0f1a33', wall2: '#9c8662' };
  const TORCH_X = [0.06, 0.28, 0.5, 0.72, 0.94];
  const SKINS = ['#e8b48c', '#c98e62', '#8a5a3a', '#f0c9a4'];

  class Arena {
    constructor(o) {
      this.theme = THEMES[o.theme] || THEMES.sand; this.city = o.city || { palette: {} }; this.pal = Object.assign({}, FALLBACK_PAL, this.city.palette || {});
      // fora da arena (Floresta): clareira na mata com o céu da floresta; sem plateia, sem tochas (src/render/forest.js tem a paleta)
      this.place = o.place || null; this.corrupt = !!o.corrupt; if (this.place === 'forest' && R.Forest) this.pal = Object.assign({}, FALLBACK_PAL, R.Forest.PAL);
      // cripta do Ritual de Sangue: lugar coberto (sem chuva nem vento) e escuro de roxo; o templo da Vigília é a céu aberto
      if (this.place === 'crypt') this.pal = Object.assign({}, this.pal, { night: '#0d0610' });
      // beira da estrada (encontros da viagem): a terra onde a luta acontece pinta o chão, os morros e as árvores
      this.biome = this.place === 'road' ? (o.biome && AoB.Data.biomes && AoB.Data.biomes[o.biome] ? o.biome : 'campos') : null;
      // covil da estrada (src/render/cave.js): a sala de quem luta, com a pedra e os móveis daquele covil
      this.cave = this.place === 'cave' ? (AoB.Data.caves && AoB.Data.caves[o.biome] ? o.biome : 'campos') : null; this.caveRoom = o.room || 0;
      this.crowdK = o.crowd === undefined ? 0.6 : o.crowd; this.groundY = 0; this.w = 0; this.h = 0; this.t = 0; this.static_ = null; this.fore_ = null;
      this.seed_ = o.seed || 7; this.rng = AoB.makeRng(this.seed_);
      this.time = o.time === undefined ? 15 : o.time; this.weather = this.place === 'crypt' || this.place === 'cave' ? 'clear' : o.weather || 'clear'; this.L = R.Sky.light(this.time);
      this.audience = []; this.cheer = 0;
      this.dust = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2, v: 0.01 + Math.random() * 0.03, ph: Math.random() * 6.28 }));
      this.banner = o.banner || null;
      this.wx = new R.Weather({ weather: this.weather, time: this.time, seed: this.seed_ + 3, pal: this.pal,
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') AoB.Audio.play('thunder', { vol: 0.32 + pw * 0.45, rate: 0.9 + AoB.cosmetic.float(0, 0.18) }); }, d * 1000) });
      this.dark = new R.Darkness();
      if (AoB.Gfx) AoB.Gfx.track(this);                        // fundo guardado num canvas: repinta se o contexto gráfico cair
    }
    /** Tochas acesas do entardecer até o amanhecer, e sempre com chuva escura ou nas ligas de braseiros à noite. */
    get torchLit() { if (this.place === 'forest' || this.place === 'temple' || this.place === 'crypt' || this.place === 'cave') return 0; const L = this.L; return Math.max(L.dusk, L.night, this.weather === 'rain' ? 0.35 : 0); }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr; this.groundY = h * 0.735; const c = this.static_ || AoB.canvas(1, 1); this.static_ = c; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); this.rng = AoB.makeRng(this.seed_); this._paint(x, w, h);
      if (AoB.Gfx) AoB.Gfx.probe('arena', c, 2, 2);            // o céu no canto é sempre opaco
    }
    // numa perda, tela NOVA: o contexto da antiga pode ter morrido, e repintar nela não faria nada (o fundo ficava escuro para sempre)
    gfxReset() { this.wx.gfxReset(); this.dark.gfxReset(); if (this.static_ && this.w) { this.static_ = null; this.fore_ = null; this.resize(this.w, this.h, this.dpr || 1); } }

    /** Camada do cenário na frente do céu (transparente em cima). Só na arena e na rua, onde há nuvens andando: elas passam
     *  entre as duas telas. Numa tela só, as nuvens iam por cima e precisavam de um recorte reto, que aparecia como um corte. */
    _foreground(w, h) {
      const c = this.fore_ || AoB.canvas(1, 1); this.fore_ = c; c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr);
      const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); return x;
    }
    _paint(x, w, h) {
      const T = this.theme, hz = h * 0.5, gy = this.groundY, P = this.pal, L = this.L, r = this.rng, rain = this.weather === 'rain', cloudy = rain || this.weather === 'cloud';
      // céu da hora
      const sc = R.Sky.colors(P, this.time, this.weather);
      let gr = x.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, sc[0]); gr.addColorStop(0.6, sc[1]); gr.addColorStop(1, sc[2]); x.fillStyle = gr; x.fillRect(0, 0, w, hz + 4);
      if (L.night > 0.45 && !cloudy) for (let i = 0; i < 110; i++) { x.fillStyle = `rgba(255,255,240,${((0.25 + r.next() * 0.65) * L.night).toFixed(3)})`; const s = r.next() < 0.1 ? 2.2 : 1.3; x.fillRect(r.next() * w, r.next() * hz * 0.72, s, s); }
      // sol ou lua andando pelo céu pela hora; nuvens fechadas escondem o sol, mas a lua ainda vaza
      const { day: isDay, f } = this.sun;
      const bx = w * (0.12 + f * 0.76), by = hz * (0.78 - Math.sin(f * Math.PI) * 0.6), br = h * 0.045;
      if (!cloudy || !isDay) {
        const halo = x.createRadialGradient(bx, by, br * 0.6, bx, by, br * (isDay ? 6 : 4.5));
        halo.addColorStop(0, isDay ? (L.dusk > 0.3 ? 'rgba(255,190,120,.6)' : 'rgba(255,244,200,.55)') : 'rgba(215,228,255,.32)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = halo; x.fillRect(bx - br * 7, by - br * 7, br * 14, br * 14);
        x.fillStyle = isDay ? (L.dusk > 0.3 ? '#ffd29a' : '#fff6d6') : '#eef2fa'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill();
        if (!isDay) { x.fillStyle = sc[0]; x.globalAlpha = 0.9; x.beginPath(); x.arc(bx + br * 0.42, by - br * 0.22, br * 0.84, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      }
      if (!this.place || this.place === 'street') x = this._foreground(w, h); else this.fore_ = null;
      if (this.place === 'forest') { this._clearing(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'street') { this._street(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'crypt') { this._crypt(x, w, h, gy, r); return; }
      if (this.place === 'cave' && R.CaveArt) { this._cave(x, w, h, gy, r); return; }
      if (this.place === 'temple') { this._temple(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'road') { this._roadside(x, w, h, hz, gy, sc, r, rain); return; }
      if (T.gold && !cloudy) { const sg = x.createLinearGradient(0, hz * 0.55, 0, hz); sg.addColorStop(0, 'rgba(255,214,120,0)'); sg.addColorStop(1, 'rgba(255,200,110,.35)'); x.fillStyle = sg; x.fillRect(0, hz * 0.55, w, hz * 0.45); }
      // horizonte da cidade atrás das arquibancadas (silhueta de um tom só, mais azulada quanto mais longe)
      this._skyline(x, w, h, hz, R.Sky.mix(P.wall2 || '#8a7a60', sc[1], 0.55 + L.night * 0.2));
      // arquibancadas: três degraus de pedra com arcos escuros
      const wallTop = hz - h * 0.13, tiers = 3;
      for (let t = 0; t < tiers; t++) {
        const y0 = wallTop + t * (gy - h * 0.1 - wallTop) / tiers, hh = (gy - h * 0.1 - wallTop) / tiers + 2, tg = x.createLinearGradient(0, y0, 0, y0 + hh);
        tg.addColorStop(0, T.wall[0]); tg.addColorStop(1, T.wall[1]); x.fillStyle = tg; x.fillRect(0, y0, w, hh);
        x.fillStyle = 'rgba(0,0,0,.35)'; const n = 14 + t * 2, aw = w / n; for (let i = 0; i < n; i++) { const ax = i * aw + aw * 0.2, bw = aw * 0.6; x.beginPath(); x.moveTo(ax, y0 + hh); x.lineTo(ax, y0 + hh * 0.5); x.arc(ax + bw / 2, y0 + hh * 0.5, bw / 2, Math.PI, 0); x.lineTo(ax + bw, y0 + hh); x.fill(); }
        x.fillStyle = 'rgba(255,230,180,.16)'; x.fillRect(0, y0, w, 2);
      }
      // toldo (velário) no alto das arquibancadas com sol forte: faixas de pano na cor da cidade, sombra embaixo
      if (L.day > 0.6 && !cloudy) {
        const ac = P.accent, n = 9, sw = w / n;
        for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? ac : '#efe4cc'; x.beginPath(); x.moveTo(i * sw, wallTop - h * 0.012); x.lineTo((i + 1) * sw, wallTop - h * 0.012); x.quadraticCurveTo((i + 0.5) * sw, wallTop + h * 0.03, i * sw, wallTop - h * 0.012); x.fill(); }
        x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, wallTop + h * 0.02, w, h * 0.05);
      }
      // plateia: posições fixas por semente (cada cabeça balança sozinha no desenho dinâmico); com chuva, menos gente e capuzes escuros
      this.audience = []; const rows = 5, crowd = this.crowdK * (rain ? 0.7 : 1), per = Math.round(34 * crowd + 6), y0 = wallTop + 6, y1 = gy - h * 0.13;
      const cols = rain ? ['#4a4f5a', '#5a4e44', '#3e4a52', '#6a5a4a', '#7a6a5a', '#525a66'] : ['#d6483f', '#e6bf5a', '#6dbb8a', '#5b8fd6', '#9a7bd0', '#f1e8d6', '#c98a5a', '#b9ab91'];
      for (let rI = 0; rI < rows; rI++) for (let i = 0; i < per; i++) { if (r.next() > crowd + 0.25) continue; this.audience.push({ x: (i + r.next() * 0.8) / per * w, y: y0 + (rI + r.next() * 0.4) / rows * (y1 - y0), c: cols[Math.floor(r.next() * cols.length)], sk: Math.floor(r.next() * SKINS.length), s: 3.4 + rI * 0.55, ph: r.next() * 6.28 }); }
      this._wallTop = wallTop;
      // muro da arena e areia
      const wl = x.createLinearGradient(0, gy - h * 0.1, 0, gy); wl.addColorStop(0, T.wall[0]); wl.addColorStop(1, T.wall[1]); x.fillStyle = wl; x.fillRect(0, gy - h * 0.1, w, h * 0.1);
      x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, gy - h * 0.1, w, 3); x.fillStyle = 'rgba(255,230,180,.22)'; x.fillRect(0, gy - h * 0.1 + 3, w, 2);
      const bw = w / 18; for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i * bw, gy - h * 0.1 + 6, 1.5, h * 0.1 - 6); }
      if (this.torchLit > 0.22) for (const tx of TORCH_X) this._firePool(x, tx * w, gy - h * 0.14, h * 0.2, this.torchLit);
      // suportes das tochas no muro (o fogo é desenhado vivo)
      for (const tx of TORCH_X) {   // arandela de ferro: haste curva saindo do muro e uma cuia (o fogo é desenhado vivo)
        const ax = tx * w, ay = gy - h * 0.125; x.strokeStyle = '#1a120d'; x.lineWidth = 3; x.beginPath(); x.moveTo(ax, ay + h * 0.05); x.quadraticCurveTo(ax, ay + h * 0.012, ax, ay + 4); x.stroke(); x.lineWidth = 1;
        x.fillStyle = '#2a1c12'; x.beginPath(); x.moveTo(ax - 8, ay); x.lineTo(ax + 8, ay); x.lineTo(ax + 5, ay + 7); x.lineTo(ax - 5, ay + 7); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,220,160,.25)'; x.fillRect(ax - 7, ay, 14, 1.5); x.fillStyle = '#1a120d'; x.fillRect(ax - 4, ay + h * 0.05, 8, 3);
      }
      const sand = rain ? [R.Sky.mix(T.sand[0], '#4a4438', 0.35), R.Sky.mix(T.sand[1], '#3a342a', 0.4)] : T.sand;
      gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, sand[0]); gr.addColorStop(1, sand[1]); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.strokeStyle = 'rgba(80,55,30,.22)'; x.lineWidth = 1; for (let i = 0; i < 46; i++) { const yy = gy + 6 + r.next() * (h - gy - 8), xx = r.next() * w, ll = 20 + r.next() * 80; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + ll, yy + (r.next() - 0.5) * 3); x.stroke(); }
      if (rain) {   // poças: o céu se espelha na areia molhada
        for (let i = 0; i < 9; i++) { const px = r.next() * w, py = gy + 14 + r.next() * (h - gy - 24), pw = 40 + r.next() * 110, ph = 4 + r.next() * 7;
          const pg = x.createLinearGradient(0, py - ph, 0, py + ph); pg.addColorStop(0, sc[2]); pg.addColorStop(1, sc[1]); x.globalAlpha = 0.45; x.fillStyle = pg; x.beginPath(); x.ellipse(px, py, pw, ph, 0, 0, 6.283); x.fill();
          x.globalAlpha = 0.5; x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.ellipse(px, py, pw, ph, 0, Math.PI * 1.05, Math.PI * 1.6); x.stroke(); x.globalAlpha = 1; }
      }
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, gy - 4, w, 5);                    // sombra do muro na areia
      this._staticDone = true;
    }
    /** Silhueta distante por cidade: templos (mármore), paliçada e fumaça (rocha), copas (madeira), montanhas (pedra). */
    _skyline(x, w, h, hz, col) {
      const r = AoB.makeRng(this.seed_ * 13 + 5), arch = this.city.arch || 'marble', base = hz - h * 0.11;
      x.fillStyle = col; x.beginPath(); x.moveTo(0, base + 4);
      if (arch === 'stone') { let px = 0; while (px < w) { const pw = w * (0.08 + r.next() * 0.12), ph = h * (0.1 + r.next() * 0.14); x.lineTo(px + pw * 0.5, base - ph); x.lineTo(px + pw, base - ph * 0.3); px += pw; } }
      else if (arch === 'wood') { let px = 0; while (px < w) { const rr = h * (0.03 + r.next() * 0.035); x.arc(px + rr, base - h * 0.03 - r.next() * h * 0.03, rr, Math.PI, 0); px += rr * 1.6; } }
      else if (arch === 'rock') { for (let px = 0; px < w; px += w / 46) { const ph = h * (0.035 + (r.next() < 0.15 ? 0.04 : 0)); x.lineTo(px, base - ph); x.lineTo(px + w / 92, base - ph - h * 0.012); x.lineTo(px + w / 46, base - ph); } }
      else { let px = 0; while (px < w) { const bw = w * (0.04 + r.next() * 0.06), bh = h * (0.04 + r.next() * 0.06); x.lineTo(px, base - bh); if (r.next() < 0.35) { x.lineTo(px + bw / 2, base - bh - h * 0.025); } x.lineTo(px + bw, base - bh); px += bw + w * 0.01; x.lineTo(px, base - h * 0.02); } }
      x.lineTo(w, base + 4); x.closePath(); x.fill();
      if (arch === 'rock') { x.fillStyle = 'rgba(80,70,70,.35)'; for (let i = 0; i < 3; i++) { const sx = w * (0.15 + i * 0.33 + r.next() * 0.1); x.beginPath(); x.ellipse(sx, base - h * 0.12, w * 0.02, h * 0.05, 0.2, 0, 6.283); x.fill(); } }
    }

    /** Clareira da Floresta: morros enevoados, troncos do meio da mata, a copa fechando o alto, dois troncos grandes emoldurando
     *  a luta e chão de capim com a terra batida no meio. No Coração (corrupt), a árvore morta ao fundo, raízes roxas e o chão escuro. */
    _clearing(x, w, h, hz, gy, sc, r, rain) {
      const P = this.pal, mix = R.Sky.mix, ink = '#1f170f', haze = mix('#3e5a3c', sc[1], 0.6), corrupt = this.corrupt;
      // morros e pinheiros enevoados
      x.fillStyle = mix('#3e5a3c', sc[1], 0.74); x.beginPath(); x.moveTo(0, hz + 10); for (let i = 0; i <= 8; i++) x.quadraticCurveTo(w * (i - 0.5) / 8, hz - h * (0.12 + 0.08 * Math.abs(Math.sin(i * 1.7))), w * i / 8, hz - h * 0.05 * (i % 2)); x.lineTo(w, gy); x.lineTo(0, gy); x.closePath(); x.fill();
      x.fillStyle = haze; for (let px = 0; px < w; px += w * (0.02 + r.next() * 0.03)) { const th = h * (0.1 + r.next() * 0.12), by = hz + h * 0.06; for (let k = 0; k < 3; k++) { const ww = (h * 0.03 - k * h * 0.007) * (th / (h * 0.16)); x.beginPath(); x.moveTo(px - ww, by - k * th * 0.28); x.lineTo(px + ww, by - k * th * 0.28); x.lineTo(px, by - (k + 1) * th * 0.34 - h * 0.01); x.closePath(); x.fill(); } x.fillRect(px - 1.5, by, 3, gy - by); }
      // troncos do meio da mata e a copa. O pé vai até o chão, alargando na raiz: parando antes, o fundo parecia cortado no ar
      x.fillStyle = mix(corrupt ? '#2e2434' : '#2a3626', sc[1], 0.22);
      for (let px = w * 0.03; px < w; px += w * (0.05 + r.next() * 0.06)) { const tw2 = h * (0.018 + r.next() * 0.02); x.beginPath(); x.moveTo(px - tw2 * 1.8, gy); x.quadraticCurveTo(px - tw2, gy - h * 0.012, px - tw2 * 0.95, gy - h * 0.06); x.lineTo(px - tw2 * 0.6, 0); x.lineTo(px + tw2 * 0.6, 0); x.lineTo(px + tw2 * 0.95, gy - h * 0.06); x.quadraticCurveTo(px + tw2, gy - h * 0.012, px + tw2 * 1.8, gy); x.closePath(); x.fill(); }
      // moitas baixas na borda da clareira, escondendo a risca reta onde a mata encontra o chão
      for (let px = 0; px < w;) { const rr = h * (0.012 + r.next() * 0.022); x.beginPath(); x.ellipse(px, gy - 3, rr * 1.5, rr, 0, Math.PI, 0); x.fill(); px += rr * (1.6 + r.next() * 3); }
      x.fillStyle = mix(corrupt ? '#2a1e30' : '#24402a', sc[1], 0.14); x.fillRect(0, 0, w, h * 0.06); for (let px = -w * 0.05; px < w * 1.05; px += w * (0.07 + r.next() * 0.05)) { x.beginPath(); x.ellipse(px, h * (0.06 + r.next() * 0.05), w * (0.06 + r.next() * 0.04), h * (0.06 + r.next() * 0.03), 0, 0, 6.283); x.fill(); }
      if (corrupt) {   // a árvore morta do Coração ao fundo, com o oco aceso
        const cx = w * 0.62, tw2 = h * 0.07; x.fillStyle = '#2e2232'; x.beginPath(); x.moveTo(cx - tw2 * 2.6, gy); x.quadraticCurveTo(cx - tw2 * 1.5, gy - h * 0.015, cx - tw2 * 1.5, gy - h * 0.09); x.lineTo(cx - tw2 * 0.7, h * 0.08); x.lineTo(cx + tw2 * 0.7, h * 0.08); x.lineTo(cx + tw2 * 1.5, gy - h * 0.09); x.quadraticCurveTo(cx + tw2 * 1.5, gy - h * 0.015, cx + tw2 * 2.6, gy); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.5; x.stroke();
        x.strokeStyle = 'rgba(150,70,220,.7)'; x.lineWidth = 2.4; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(cx, hz - h * 0.05); let px = cx, py = hz - h * 0.05; for (let k = 0; k < 4; k++) { px += (i % 2 ? 1 : -1) * h * (0.02 + r.next() * 0.02); py += h * (r.next() - 0.35) * 0.06; x.lineTo(px, py); } x.stroke(); }
        x.fillStyle = '#120a14'; x.beginPath(); x.ellipse(cx, hz - h * 0.05, h * 0.03, h * 0.045, 0, 0, 6.283); x.fill();
      }
      // dois troncos grandes nas bordas emolduram a luta (luz da esquerda: sombra recortada à direita)
      for (const [tx, tw2] of [[w * 0.04, h * 0.09], [w * 0.95, h * 0.11]]) {
        const col = corrupt ? '#3a2a3c' : '#5d4330'; x.fillStyle = col; x.beginPath(); x.moveTo(tx - tw2 * 1.4, gy + h * 0.03); x.lineTo(tx - tw2 * 0.8, 0); x.lineTo(tx + tw2 * 0.8, 0); x.lineTo(tx + tw2 * 1.4, gy + h * 0.03); x.closePath(); x.fill();
        x.save(); x.clip(); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(tx + tw2 * 0.25, 0, tw2 * 2, gy + h * 0.05); x.restore();
        x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(tx - tw2 * 1.4, gy + h * 0.03); x.lineTo(tx - tw2 * 0.8, 0); x.moveTo(tx + tw2 * 0.8, 0); x.lineTo(tx + tw2 * 1.4, gy + h * 0.03); x.stroke();
        x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const yy = r.next() * gy, xx = tx + (r.next() - 0.5) * tw2; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy - h * 0.05); x.stroke(); }
      }
      // chão: capim nas bordas, terra batida no meio (onde se luta), pedrinhas e tufos
      let gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, corrupt ? '#3a3040' : '#4a6a34'); gr.addColorStop(1, corrupt ? '#241c2a' : '#2e4422'); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.fillStyle = rain ? (corrupt ? '#3a2e36' : '#5a4a32') : (corrupt ? '#4a3a44' : '#7a6444'); x.beginPath(); x.ellipse(w * 0.5, gy + (h - gy) * 0.42, w * 0.46, (h - gy) * 0.36, 0, 0, 6.283); x.fill();
      x.strokeStyle = corrupt ? '#1a1220' : '#24361c'; x.lineWidth = 1.6; for (let i = 0; i < 80; i++) { const xx = r.next() * w, yy = gy + r.next() * (h - gy); x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx - 2, yy - 7); x.moveTo(xx, yy); x.lineTo(xx + 3, yy - 8); x.stroke(); }
      for (let i = 0; i < 10; i++) { x.fillStyle = '#8a8070'; x.beginPath(); x.ellipse(r.next() * w, gy + 8 + r.next() * (h - gy - 12), 3 + r.next() * 5, 2 + r.next() * 3, 0, 0, 6.283); x.fill(); }
      if (corrupt) { x.strokeStyle = 'rgba(140,60,210,.55)'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { const sx = w * (0.1 + r.next() * 0.8), sy = gy + r.next() * (h - gy) * 0.8; x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + w * 0.05, sy + h * 0.02, sx + w * (0.08 + r.next() * 0.06), sy + h * (r.next() - 0.5) * 0.04); x.stroke(); } }
      if (rain) for (let i = 0; i < 7; i++) { const px = r.next() * w, py = gy + 14 + r.next() * (h - gy - 24), pw = 30 + r.next() * 90, ph = 3 + r.next() * 6; x.globalAlpha = 0.4; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(px, py, pw, ph, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, gy - 4, w, 5);
      this._staticDone = true;
    }

    /** Beira da estrada: a luta de um encontro de viagem acontece na própria terra (costa, campos, ermo, serra; o bosque usa a clareira).
     *  Morros ao longe na cor da terra, árvores ou pedras dela (oliveiras, carvalhos, pedras-dente, pinheiros), a estrada de terra
     *  atravessando o fundo e o chão de capim onde se luta. */
    _roadside(x, w, h, hz, gy, sc, r, rain) {
      const B = AoB.Data.biomes[this.biome], mix = R.Sky.mix, ink = '#1f170f', L = this.L, s = h / 540, fade = (col, k = 0) => mix(col, sc[1], k + L.night * 0.12);
      // dois planos de morros (o de trás quase céu); serra com picos, ermo com mesas de pedra
      const hill = (col, base, amp, n, peaks) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, gy); x.lineTo(0, base);
        for (let i = 0; i <= n; i++) { const px = w * i / n, py = base - amp * (peaks ? (i % 2 ? 1 : 0.35) * (0.6 + r.next() * 0.5) : 0.4 + r.next() * 0.6); if (peaks) x.lineTo(px, py); else x.quadraticCurveTo(px - w / n / 2, py - amp * 0.3, px, py); }
        x.lineTo(w, gy); x.closePath(); x.fill(); };
      hill(fade(B.far, 0.55), hz - h * 0.02, h * (this.biome === 'serra' ? 0.2 : 0.09), this.biome === 'serra' ? 7 : 5, this.biome === 'serra');
      if (this.biome === 'ermo') { x.fillStyle = fade(B.rock, 0.42); for (let i = 0; i < 3; i++) { const mx = w * (0.15 + i * 0.33 + r.next() * 0.08), mw = w * (0.08 + r.next() * 0.06), mh = h * (0.07 + r.next() * 0.06); x.beginPath(); x.moveTo(mx - mw, hz + h * 0.04); x.lineTo(mx - mw * 0.7, hz - mh); x.lineTo(mx + mw * 0.7, hz - mh); x.lineTo(mx + mw, hz + h * 0.04); x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,.1)'; for (let k = 1; k < 4; k++) x.fillRect(mx - mw * 0.75, hz - mh + k * mh / 4, mw * 1.5, 2 * s); x.fillStyle = fade(B.rock, 0.42); } }
      if (this.biome === 'costa') { const sy = hz + h * 0.01; x.fillStyle = fade('#6fa3cc', 0.3); x.fillRect(0, sy - h * 0.02, w, h * 0.03); x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 18; i++) x.fillRect(r.next() * w, sy - h * 0.018 + r.next() * h * 0.024, 12 + r.next() * 26, 1.6 * s); }
      hill(fade(B.mid, 0.2), hz + h * 0.07, h * 0.06, 6, false);
      // árvores (ou pedras) da terra no plano do meio, contorno escuro e sombra recortada à direita
      const tree = (tx, ty, sz) => {
        if (this.biome === 'ermo') { x.fillStyle = fade(B.rock, 0.08); x.beginPath(); x.moveTo(tx - sz * 0.5, ty); x.lineTo(tx - sz * 0.2, ty - sz * 1.3); x.lineTo(tx + sz * 0.15, ty - sz * 1.1); x.lineTo(tx + sz * 0.5, ty); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.4 * s; x.stroke(); x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + sz * 0.15, ty - sz * 1.1); x.lineTo(tx + sz * 0.5, ty); x.closePath(); x.fill(); return; }
        x.fillStyle = fade(B.bark, 0.05); x.fillRect(tx - sz * 0.07, ty - sz * 0.9, sz * 0.14, sz * 0.9); x.strokeStyle = ink; x.lineWidth = 2 * s; x.strokeRect(tx - sz * 0.07, ty - sz * 0.9, sz * 0.14, sz * 0.9);
        if (this.biome === 'serra') { for (let k = 0; k < 3; k++) { const ww = sz * (0.62 - k * 0.15), yy = ty - sz * (0.5 + k * 0.42); x.beginPath(); x.moveTo(tx - ww, yy); x.lineTo(tx, yy - sz * 0.62); x.lineTo(tx + ww, yy); x.closePath(); x.fillStyle = fade(B.leaf, 0.06); x.fill(); x.stroke(); } return; }
        const blobs = this.biome === 'costa' ? [[-0.34, -1.02, 0.36], [0.26, -1.08, 0.34], [0, -1.28, 0.3]] : [[-0.4, -1.0, 0.42], [0.36, -1.04, 0.4], [0, -1.36, 0.46]];
        for (const [bx, by, br] of blobs) { x.beginPath(); x.ellipse(tx + bx * sz, ty + by * sz, br * sz, br * sz * 0.86, 0, 0, 6.283); x.fillStyle = fade(B.leaf, 0.06); x.fill(); x.stroke(); }
        x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(tx + sz * 0.3, ty - sz * 1.06, sz * 0.32, sz * 0.3, 0, 0, 6.283); x.fill();
      };
      // capim da terra ANTES das árvores: pintado depois, ele cobria o pé delas e os troncos saíam cortados
      let gr = x.createLinearGradient(0, hz + h * 0.1, 0, h); gr.addColorStop(0, fade(B.ground, 0.05)); gr.addColorStop(1, fade(B.ground2 || B.ground, 0)); x.fillStyle = gr; x.fillRect(0, hz + h * 0.1, w, h - hz - h * 0.1);
      const ry0 = gy - h * 0.12, ry1 = gy - h * 0.035;
      // árvores plantadas na beira de lá da estrada: o pé encosta na curva dela, com sombra
      const edge = tx => { const t = clamp(tx / w, 0, 1); return (1 - t) * (1 - t) * ry0 + 2 * t * (1 - t) * (ry0 - h * 0.02) + t * t * (ry0 + h * 0.01); };
      for (let i = 0; i < 5; i++) { const tx = w * (0.06 + i * 0.22 + r.next() * 0.08); if (tx > w * 0.36 && tx < w * 0.64 && r.next() < 0.6) continue; const ty = edge(tx) - h * 0.004 - r.next() * h * 0.012, sz = h * (0.12 + r.next() * 0.06);
        x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.ellipse(tx, ty, sz * 0.46, sz * 0.07, 0, 0, 6.283); x.fill(); tree(tx, ty, sz); }
      x.fillStyle = fade(rain ? mix(B.road, '#4a4038', 0.35) : B.road, 0); x.beginPath(); x.moveTo(0, ry0); x.quadraticCurveTo(w * 0.5, ry0 - h * 0.02, w, ry0 + h * 0.01); x.lineTo(w, ry1); x.quadraticCurveTo(w * 0.5, ry1 + h * 0.015, 0, ry1); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 2.2 * s; for (const f of [0.32, 0.7]) { x.beginPath(); x.moveTo(0, ry0 + (ry1 - ry0) * f); x.quadraticCurveTo(w * 0.5, ry0 + (ry1 - ry0) * f - h * 0.008, w, ry0 + (ry1 - ry0) * f + h * 0.006); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, ry1, w, 3 * s);
      x.fillStyle = fade(B.grass, 0); x.fillRect(0, gy - 4, w, h - gy + 4);
      x.fillStyle = rain ? 'rgba(60,48,36,.35)' : 'rgba(120,96,60,.3)'; x.beginPath(); x.ellipse(w * 0.5, gy + (h - gy) * 0.42, w * 0.44, (h - gy) * 0.34, 0, 0, 6.283); x.fill();
      x.strokeStyle = mix(B.grass, '#1f2a14', 0.45); x.lineWidth = 1.6 * s; x.beginPath(); for (let i = 0; i < 90; i++) { const xx = r.next() * w, yy = gy + r.next() * (h - gy); x.moveTo(xx, yy); x.lineTo(xx - 2, yy - 7 * s); x.moveTo(xx, yy); x.lineTo(xx + 3, yy - 6 * s); } x.stroke();
      for (let i = 0; i < 10; i++) { x.fillStyle = fade(B.rock, 0); x.beginPath(); x.ellipse(r.next() * w, gy + 8 + r.next() * (h - gy - 12), 3 + r.next() * 5, 2 + r.next() * 3, 0, 0, 6.283); x.fill(); }
      // um marco de légua na beira (a estrada continua)
      const mx = w * 0.88, my = ry1 + h * 0.01; x.fillStyle = fade('#d8cfb8', 0); x.beginPath(); x.moveTo(mx - 10 * s, my); x.lineTo(mx - 9 * s, my - 34 * s); x.quadraticCurveTo(mx, my - 42 * s, mx + 9 * s, my - 34 * s); x.lineTo(mx + 10 * s, my); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2 * s; x.stroke();
      if (rain) for (let i = 0; i < 7; i++) { const px = r.next() * w, py = gy + 14 + r.next() * (h - gy - 24); x.globalAlpha = 0.4; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(px, py, 30 + r.next() * 90, 3 + r.next() * 6, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, gy - 4, w, 5);
      this._staticDone = true;
    }

    /** Rua da cidade (luta com vampiro na praça, à noite): o casario no traço da praça — parede chapada nas cores da cidade, contorno
     *  escuro, sombra recortada à direita, janelas de madeira e telhado de cada arquitetura —, calçada e chão de pedra. As janelas
     *  guardadas em this._wins acendem por cima da noite (drawFront), como na praça; os postes nas pontas são as luzes da rua. */
    _street(x, w, h, hz, gy, sc, r, rain) {
      const P = this.pal, mix = R.Sky.mix, ink = '#24180f', s = h / 540, arch = this.city.arch || 'marble', L = this.L, wins = this._wins = [];
      const fade = col => mix(col, sc[1], 0.12 + L.night * 0.1);
      this._skyline(x, w, h, hz, mix(P.wall2 || '#8a7a60', sc[1], 0.6 + L.night * 0.2));
      const by = gy - h * 0.03, line = (lw = 3) => { x.lineWidth = lw * s; x.strokeStyle = ink; x.stroke(); };
      // casas lado a lado, cada uma com a sua altura e cor (parede da cidade alternando os dois tons)
      let px = -w * 0.04, i = 0;
      while (px < w * 1.04) {
        const bw = w * (0.17 + r.next() * 0.07), bh = h * (0.27 + r.next() * 0.14), wall = fade(i % 2 ? (P.wall2 || '#cbbd9d') : (P.wall || '#eadfc6')), top = by - bh;
        x.beginPath(); x.rect(px, top, bw, bh); x.fillStyle = wall; x.fill(); line();
        // telhado: duas águas em madeira e pedra, platibanda em mármore, laje grossa na rocha
        if (arch === 'wood' || arch === 'stone') { x.beginPath(); x.moveTo(px - 8 * s, top + 2); x.lineTo(px + bw / 2, top - h * 0.09); x.lineTo(px + bw + 8 * s, top + 2); x.closePath(); x.fillStyle = fade(P.roof || '#b4553a'); x.fill(); line(); }
        else if (arch === 'marble') { x.beginPath(); x.rect(px - 5 * s, top - 14 * s, bw + 10 * s, 14 * s); x.fillStyle = fade(P.wall || '#eadfc6'); x.fill(); line(); x.beginPath(); x.rect(px + 6 * s, top - 22 * s, bw - 12 * s, 8 * s); x.fillStyle = fade(P.roof || '#b4553a'); x.fill(); line(2.4); }
        else { x.beginPath(); x.rect(px - 6 * s, top - 18 * s, bw + 12 * s, 18 * s); x.fillStyle = fade('#6a5a50'); x.fill(); line(); }
        // madeira aparente nas casas de madeira, blocos nas de pedra
        x.save(); x.beginPath(); x.rect(px, top, bw, bh); x.clip();
        if (arch === 'wood') { x.strokeStyle = '#5a3a22'; x.lineWidth = 6 * s; x.beginPath(); for (const fy of [0.33, 0.66]) { x.moveTo(px, top + bh * fy); x.lineTo(px + bw, top + bh * fy); } x.moveTo(px + bw * 0.5, top); x.lineTo(px + bw * 0.5, top + bh * 0.33); x.stroke(); }
        if (arch === 'stone' || arch === 'rock') { x.strokeStyle = 'rgba(0,0,0,.14)'; x.lineWidth = 1.4 * s; for (let yy = top + 16 * s; yy < by; yy += 18 * s) { x.beginPath(); x.moveTo(px, yy); x.lineTo(px + bw, yy); x.stroke(); } }
        x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(px + bw * 0.86, top, bw * 0.14, bh);          // sombra recortada (luz da esquerda)
        x.restore();
        // porta numa casa sim, outra não; janelas em dois andares com venezianas na cor de destaque da cidade
        const door = i % 2 === 0, dw = bw * 0.2, dh = Math.min(bh * 0.42, h * 0.13), dx = px + bw * (door ? 0.5 : 0.5) - dw / 2;
        if (door) { x.beginPath(); x.moveTo(dx, by); x.lineTo(dx, by - dh + dw / 2); x.arc(dx + dw / 2, by - dh + dw / 2, dw / 2, Math.PI, 0); x.lineTo(dx + dw, by); x.closePath(); x.fillStyle = '#4a3020'; x.fill(); line(); x.fillStyle = '#c9a24a'; x.fillRect(dx + dw * 0.72, by - dh * 0.45, 3 * s, 3 * s); }
        const ww = bw * 0.16, wh = h * 0.05, rows = bh > h * 0.33 ? 2 : 1;
        for (let k = 0; k < rows; k++) for (const fx of door && k === 0 ? [0.2, 0.8] : [0.28, 0.72]) {
          const wx = px + bw * fx - ww / 2, wy = top + bh * (rows === 2 ? 0.16 + k * 0.36 : 0.22);
          x.beginPath(); x.rect(wx, wy, ww, wh); x.fillStyle = '#2a2230'; x.fill(); line(2.4);
          x.fillStyle = fade(P.accent || '#2f6fb0'); x.fillRect(wx - ww * 0.32, wy, ww * 0.28, wh); x.fillRect(wx + ww * 1.04, wy, ww * 0.28, wh);
          x.strokeStyle = ink; x.lineWidth = 1.6 * s; x.strokeRect(wx - ww * 0.32, wy, ww * 0.28, wh); x.strokeRect(wx + ww * 1.04, wy, ww * 0.28, wh);
          x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
          if (r.next() < 0.7) wins.push({ x: wx, y: wy, w: ww, h: wh });
        }
        // uma placa pendurada no meio da rua (a taverna da esquina)
        if (i === 2) { const sx = px + bw * 0.06, sy = top + bh * 0.42; x.strokeStyle = '#2e2620'; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - 30 * s, sy); x.stroke(); x.beginPath(); x.rect(sx - 34 * s, sy + 4 * s, 26 * s, 20 * s); x.fillStyle = fade(P.accent || '#2f6fb0'); x.fill(); line(2.2); }
        px += bw; i++;
      }
      // postes nas pontas (a chama é viva, em draw) e calçada
      this._lamps = [w * 0.07, w * 0.93];
      for (const lx of this._lamps) { x.fillStyle = '#2e2620'; x.fillRect(lx - 3 * s, gy - h * 0.3, 6 * s, h * 0.3); x.fillRect(lx - 10 * s, gy - 6 * s, 20 * s, 8 * s); x.beginPath(); x.rect(lx - 9 * s, gy - h * 0.34, 18 * s, h * 0.045); x.fillStyle = '#3a3028'; x.fill(); line(2); }
      x.fillStyle = fade(mix(P.wall2 || '#cbbd9d', '#5a5048', 0.45)); x.fillRect(0, by, w, gy - by); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, by, w, 3 * s);
      // chão de pedra: fiadas que crescem perto da câmera
      let gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, rain ? '#5e5a56' : '#8a8478'); gr.addColorStop(1, rain ? '#3a3734' : '#5a564e'); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.strokeStyle = 'rgba(30,22,16,.35)'; x.lineWidth = 1.4 * s;
      x.beginPath();          // todas as pedras num caminho só: um traço por chão, não um por pedra (a primeira pintura pesava no celular)
      for (let yy = gy + 6 * s, k = 0; yy < h; k++) { const rh = (8 + k * 3) * s, cw = rh * 2.2; for (let xx = (k % 2) * cw / 2 - cw; xx < w + cw; xx += cw) { x.moveTo(xx + cw * 0.44, yy + rh / 2); x.ellipse(xx, yy + rh / 2, cw * 0.44, rh * 0.42, 0, 0, 6.283); } yy += rh; }
      x.stroke();
      if (rain) for (let k = 0; k < 7; k++) { const qx = r.next() * w, qy = gy + 14 + r.next() * (h - gy - 24); x.globalAlpha = 0.4; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(qx, qy, 30 + r.next() * 90, 3 + r.next() * 6, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, gy - 4, w, 5);
    }

    /** Cripta do Ritual de Sangue: parede de pedra escura, três arcos góticos (no do meio a rosácea com a lua vermelha; nos dos lados,
     *  cortinas vinho), o altar com o cálice e o círculo do rito no chão. As oito velas negras (this._candles) são vivas: começam
     *  apagadas e reacendem vermelhas uma a uma quando a luta abre — é o "as oito velas se apagam" do Conde acontecendo na tela. */
    _crypt(x, w, h, gy, r) {
      const s = h / 540, ink = '#0c070b', by = gy - h * 0.03, line = (lw = 3) => { x.lineWidth = lw * s; x.strokeStyle = ink; x.stroke(); };
      let gr = x.createLinearGradient(0, 0, 0, by); gr.addColorStop(0, '#140e14'); gr.addColorStop(1, '#2e242b'); x.fillStyle = gr; x.fillRect(0, 0, w, by);
      x.strokeStyle = 'rgba(0,0,0,.38)'; x.lineWidth = 1.5 * s; x.beginPath();          // blocos: um traço só
      for (let yy = 10 * s, k = 0; yy < by; yy += 26 * s, k++) { x.moveTo(0, yy); x.lineTo(w, yy); for (let xx = (k % 2) * 31 * s; xx < w; xx += 62 * s) { x.moveTo(xx, yy); x.lineTo(xx, Math.min(by, yy + 26 * s)); } }
      x.stroke();
      const arch = (cx, aw, top) => { const sy = top + aw * 0.62; x.beginPath(); x.moveTo(cx - aw / 2, by); x.lineTo(cx - aw / 2, sy); x.quadraticCurveTo(cx - aw / 2, top + aw * 0.12, cx, top); x.quadraticCurveTo(cx + aw / 2, top + aw * 0.12, cx + aw / 2, sy); x.lineTo(cx + aw / 2, by); x.closePath(); };
      // arcos laterais: fundo escuro e cortinas vinho abertas para os lados, com dobras
      for (const cx of [w * 0.19, w * 0.81]) {
        const aw = w * 0.19, top = h * 0.17; arch(cx, aw, top); x.fillStyle = '#0d080c'; x.fill(); line(4);
        x.save(); arch(cx, aw, top); x.clip();
        for (const sd of [-1, 1]) {
          const ex = cx + sd * aw / 2, inX = cx + sd * aw * 0.08; x.beginPath(); x.moveTo(ex, top); x.lineTo(inX, top); x.quadraticCurveTo(cx + sd * aw * 0.22, by - h * 0.18, ex - sd * aw * 0.06, by); x.lineTo(ex, by); x.closePath();
          x.fillStyle = '#6a0f1e'; x.fill(); x.lineWidth = 2 * s; x.strokeStyle = ink; x.stroke();
          x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3 * s; x.beginPath(); for (const f of [0.35, 0.65]) { x.moveTo(ex + (inX - ex) * f, top + 4 * s); x.quadraticCurveTo(ex + (inX - ex) * f * 0.8, by - h * 0.2, ex - sd * aw * 0.03, by); } x.stroke();
        }
        x.restore();
      }
      // arco do meio com a rosácea: vidro vermelho, a lua no miolo e o chumbo dos raios
      const cw = w * 0.27, ctop = h * 0.05; arch(w / 2, cw, ctop); x.fillStyle = '#0b070a'; x.fill(); line(4);
      const rx = w / 2, ry = h * 0.25, R0 = Math.min(cw * 0.32, h * 0.12); this._rose = { x: rx, y: ry, r: R0 };
      gr = x.createRadialGradient(rx, ry, R0 * 0.1, rx, ry, R0); gr.addColorStop(0, '#ff5a4a'); gr.addColorStop(0.5, '#b0182a'); gr.addColorStop(1, '#4a0814');
      x.beginPath(); x.arc(rx, ry, R0, 0, 6.283); x.fillStyle = gr; x.fill(); line(4);
      x.beginPath(); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; x.moveTo(rx + Math.cos(a) * R0 * 0.34, ry + Math.sin(a) * R0 * 0.34); x.lineTo(rx + Math.cos(a) * R0, ry + Math.sin(a) * R0); } x.moveTo(rx + R0 * 0.68, ry); x.arc(rx, ry, R0 * 0.68, 0, 6.283); line(2.2);
      x.beginPath(); x.arc(rx, ry, R0 * 0.32, 0, 6.283); x.fillStyle = '#ffb0a0'; x.fill(); line(2.4);
      x.beginPath(); x.arc(rx + R0 * 0.12, ry - R0 * 0.06, R0 * 0.26, 0, 6.283); x.fillStyle = '#c0283a'; x.fill();            // a lua minguante vermelha
      // colunas entre os arcos
      for (const px of [w * 0.035, w * 0.315, w * 0.685, w * 0.965]) {
        const pw = w * 0.04; x.beginPath(); x.rect(px - pw / 2, h * 0.02, pw, by - h * 0.02); x.fillStyle = '#3a3036'; x.fill(); line(3);
        x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(px + pw * 0.18, h * 0.02, pw * 0.32, by - h * 0.02);
        for (const yy of [h * 0.02, by - 16 * s]) { x.beginPath(); x.rect(px - pw * 0.7, yy, pw * 1.4, 16 * s); x.fillStyle = '#4a4046'; x.fill(); line(2.4); }
      }
      // altar com pano vinho e cálice de ouro
      const aw2 = w * 0.17, ah = h * 0.075, ax = w / 2 - aw2 / 2, ay = by - ah;
      x.beginPath(); x.rect(ax, ay, aw2, ah); x.fillStyle = '#4a4046'; x.fill(); line(3);
      x.beginPath(); x.moveTo(w / 2 - aw2 * 0.16, ay); x.lineTo(w / 2 + aw2 * 0.16, ay); x.lineTo(w / 2 + aw2 * 0.12, by); x.lineTo(w / 2 - aw2 * 0.12, by); x.closePath(); x.fillStyle = '#7a0f20'; x.fill(); line(2);
      x.beginPath(); x.moveTo(w / 2 - 9 * s, ay - 22 * s); x.quadraticCurveTo(w / 2, ay - 6 * s, w / 2 + 9 * s, ay - 22 * s); x.closePath(); x.moveTo(w / 2 - 2 * s, ay - 11 * s); x.rect(w / 2 - 2 * s, ay - 11 * s, 4 * s, 9 * s); x.moveTo(w / 2 - 7 * s, ay); x.rect(w / 2 - 7 * s, ay - 3 * s, 14 * s, 3 * s);
      x.fillStyle = '#d4a63a'; x.fill(); line(1.8);
      // chão de lajes escuras com o círculo do rito gravado em vermelho
      x.fillStyle = '#231b20'; x.fillRect(0, by, w, gy - by); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, by, w, 3 * s);
      gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, '#2c2228'); gr.addColorStop(1, '#140e12'); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.6 * s; x.beginPath();
      for (let yy = gy + 4 * s, k = 0; yy < h; k++) { const rh = (12 + k * 5) * s, cw2 = rh * 3; x.moveTo(0, yy); x.lineTo(w, yy); for (let xx = (k % 2) * cw2 / 2; xx < w; xx += cw2) { x.moveTo(xx, yy); x.lineTo(xx, yy + rh); } yy += rh; }
      x.stroke();
      const ccx = w / 2, ccy = gy + (h - gy) * 0.42, crx = w * 0.36, cry = (h - gy) * 0.3; this._circle = { x: ccx, y: ccy, rx: crx, ry: cry };
      x.strokeStyle = '#7a1222'; x.lineWidth = 3 * s; x.beginPath(); x.ellipse(ccx, ccy, crx, cry, 0, 0, 6.283); x.moveTo(ccx + crx * 0.84, ccy); x.ellipse(ccx, ccy, crx * 0.84, cry * 0.84, 0, 0, 6.283); x.stroke();
      x.lineWidth = 2 * s; x.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, mx = ccx + Math.cos(a) * crx * 0.92, my = ccy + Math.sin(a) * cry * 0.92; x.moveTo(mx - 4 * s, my - 2 * s); x.lineTo(mx + (k % 2 ? 4 : -2) * s, my + 3 * s); } x.stroke();
      // oito velas negras em arco atrás de quem luta (as de fora em castiçais de ferro); a chama é viva, em draw()
      this._candles = [];
      const cxs = [0.07, 0.15, 0.24, 0.33, 0.67, 0.76, 0.85, 0.93];
      cxs.forEach((f, i) => {
        const cx = w * f, tall = i === 0 || i === 7 || i === 3 || i === 4, base = by + (gy - by) * 0.55, stand = tall ? h * 0.09 : 0, ch = h * (0.035 + r.next() * 0.03), cwd = 8 * s;
        if (stand) { x.strokeStyle = '#120c10'; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(cx, base); x.lineTo(cx, base - stand); x.moveTo(cx - 10 * s, base); x.lineTo(cx, base - 8 * s); x.lineTo(cx + 10 * s, base); x.moveTo(cx - 9 * s, base - stand); x.lineTo(cx + 9 * s, base - stand); x.stroke(); }
        const top = base - stand - ch; x.beginPath(); x.rect(cx - cwd / 2, top, cwd, ch); x.fillStyle = '#1c1418'; x.fill(); line(1.6);
        x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(cx - cwd / 2 + 1.5 * s, top + 2 * s, 2 * s, ch - 4 * s);
        x.fillStyle = '#2a1e24'; x.fillRect(cx + cwd * 0.1, top, 3 * s, ch * 0.35);          // pingo de cera
        this._candles.push({ x: cx, y: top, i });
      });
    }

    /** Covil da estrada: a sala de quem luta, vista de frente — teto baixo com bicos de pedra, a parede bruta do fundo, os móveis
     *  daquele covil no meio (os mesmos da cena andável, R.CaveArt), duas tochas na parede e o chão de pedra. Sempre escuro. */
    _cave(x, w, h, gy, r) {
      const A = R.CaveArt, C = AoB.Data.caves[this.cave], T = C.tone, s = h / 540, by = gy - h * 0.03, rr = () => r.next();
      let gr = x.createLinearGradient(0, 0, 0, by); gr.addColorStop(0, A.mixc(T.wall2, '#000000', 0.6)); gr.addColorStop(1, T.wall2); x.fillStyle = gr; x.fillRect(0, 0, w, by + 2);
      x.save(); x.scale(s, s); x.lineJoin = 'round'; x.lineCap = 'round';
      const W = w / s, BY = by / s, K = R.CaveKinds && R.CaveKinds[C.kind];
      if (K) {
        // o fundo da luta é o mesmo covil por dentro: a parede, a sala e o teto de cada um (src/render/cavekinds.js)
        K.far(x, W, BY + 4, T, rr); x.save(); x.translate(W / 2, BY + 8); A.paintRoom(x, C.kind, this.caveRoom, rr); x.restore(); K.near(x, W, BY + 2, T, rr);
        for (const tx of [W * 0.15, W * 0.85]) A.sconce(x, tx, BY - 150, false);
        K.ground(x, W, BY, h / s + 2, T, rr); x.restore();
        this._caveTorch = [w * 0.15, w * 0.85].map(tx => ({ x: tx, y: by - 150 * s }));
        this._caveAcc = ((A.ACCENT[C.kind] || [])[this.caveRoom] || []).filter(a => a[2]).map(a => ({ x: w / 2 + a[0] * s, y: by + 8 * s - a[1] * s, r: a[2] * s, fire: a[3] === 'fire' }));
        return;
      }
      for (let i = 0; i < 8; i++) A.rock(x, rr, (i + rr() * 0.6) * W / 7, BY + 4, 170 + rr() * 200, 170 + rr() * 190, A.sh(T.wall2, -0.1 + rr() * 0.12), 2.4);
      x.save(); x.translate(W / 2, BY + 8); A.paintRoom(x, C.kind, this.caveRoom, rr); x.restore();
      x.fillStyle = A.sh(T.wall, -0.35); x.beginPath(); x.moveTo(0, 0); for (let xx = 0; xx <= W + 30; xx += 30) x.lineTo(xx, 34 + Math.sin(xx * 0.02) * 10 + rr() * 14); x.lineTo(W + 30, 0); x.closePath(); x.fill();
      for (let i = 0; i < 16; i++) A.stalactite(x, (i + rr() * 0.6) * W / 15, 30, 14 + rr() * 20, 30 + rr() * 60, A.sh(T.wall, -0.15 + rr() * 0.1));
      A.rock(x, rr, 20, BY + 12, 190, BY * 0.9, A.sh(T.wall, -0.12)); A.rock(x, rr, W - 20, BY + 12, 190, BY * 0.86, A.sh(T.wall, -0.16));
      for (const tx of [W * 0.15, W * 0.85]) A.sconce(x, tx, BY - 150, false);       // tocha chumbada na pedra (antes: um pau solto no ar)
      x.restore();
      gr = x.createLinearGradient(0, by, 0, h); gr.addColorStop(0, A.sh(T.floor, -0.25)); gr.addColorStop(0.35, T.floor); gr.addColorStop(1, A.sh(T.floor, -0.5)); x.fillStyle = gr; x.fillRect(0, by, w, h - by);
      x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(0, by, w, 5 * s);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,0,0,${(0.1 + rr() * 0.14).toFixed(3)})`; x.beginPath(); x.ellipse(rr() * w, by + 10 * s + rr() * (h - by - 14 * s), (3 + rr() * 8) * s, (1.5 + rr() * 3) * s, 0, 0, 6.283); x.fill(); }
      if (T.water) { x.fillStyle = 'rgba(70,130,170,.5)'; x.beginPath(); x.ellipse(w * 0.5, gy + (h - gy) * 0.55, w * 0.34, (h - gy) * 0.22, 0, 0, 6.283); x.fill(); }
      this._caveTorch = [w * 0.15, w * 0.85].map(tx => ({ x: tx, y: by - 150 * s }));
      this._caveAcc = ((A.ACCENT[C.kind] || [])[this.caveRoom] || []).filter(a => a[2]).map(a => ({ x: w / 2 + a[0] * s, y: by + 8 * s - a[1] * s, r: a[2] * s, fire: a[3] === 'fire' }));
    }

    /** Templo da Vigília (de dia, a céu aberto): colunata de mármore com a arquitrave por cima, morros ao longe entre as colunas,
     *  estandartes brancos e dourados, raios de sol na diagonal, a bacia de prata no pedestal (a luz dela é viva, em draw) e o
     *  piso de mármore em perspectiva com o sol de ouro gravado no meio. */
    _temple(x, w, h, hz, gy, sc, r, rain) {
      const s = h / 540, ink = '#2a2218', by = gy - h * 0.03, mix = R.Sky.mix, L = this.L, line = (lw = 3) => { x.lineWidth = lw * s; x.strokeStyle = ink; x.stroke(); };
      const fade = col => mix(col, sc[1], 0.08 + L.night * 0.2);
      // morros ao longe (dois planos)
      for (const [k, col, amp] of [[0, mix('#8aa07a', sc[1], 0.55), 0.06], [1, mix('#6f8a5e', sc[1], 0.35), 0.04]]) {
        x.beginPath(); x.moveTo(0, by); for (let xx = 0; xx <= w + 20; xx += 20) x.lineTo(xx, hz + h * (0.02 + k * 0.05) - Math.sin(xx / w * (5 + k * 3) + k) * h * amp - r.next() * 3 * s); x.lineTo(w, by); x.closePath(); x.fillStyle = col; x.fill();
      }
      // terraço de mármore
      x.beginPath(); x.rect(0, by - h * 0.025, w, h * 0.025); x.fillStyle = fade('#e4ddcc'); x.fill(); line(2.4);
      // raios de sol na diagonal (pintados por baixo das colunas: a coluna corta o raio)
      if (!rain && L.day > 0.4) {
        const g2 = x.createLinearGradient(0, 0, 0, by); g2.addColorStop(0, 'rgba(255,248,220,.34)'); g2.addColorStop(1, 'rgba(255,248,220,0)'); x.fillStyle = g2; x.beginPath();
        for (const [bx, bw] of [[0.18, 0.07], [0.44, 0.1], [0.7, 0.06]]) { x.moveTo(w * bx, 0); x.lineTo(w * (bx + bw), 0); x.lineTo(w * (bx + bw + 0.16), by); x.lineTo(w * (bx + 0.16), by); x.closePath(); }
        x.fill();
      }
      // colunas caneladas com base e capitel
      const top = h * 0.125, colW = Math.min(w * 0.05, 40 * s);
      for (const f of [0.05, 0.21, 0.37, 0.63, 0.79, 0.95]) {
        const cx = w * f; x.beginPath(); x.rect(cx - colW / 2, top, colW, by - h * 0.025 - top); x.fillStyle = fade('#f1ebde'); x.fill(); line(3);
        x.fillStyle = 'rgba(80,60,30,.12)'; x.fillRect(cx + colW * 0.18, top, colW * 0.32, by - h * 0.025 - top);
        x.strokeStyle = 'rgba(80,60,30,.22)'; x.lineWidth = 1.2 * s; x.beginPath(); for (const k of [-0.25, 0, 0.25]) { x.moveTo(cx + colW * k, top + 14 * s); x.lineTo(cx + colW * k, by - h * 0.025 - 12 * s); } x.stroke();
        x.beginPath(); x.rect(cx - colW * 0.75, top, colW * 1.5, 12 * s); x.fillStyle = fade('#e8e1d2'); x.fill(); line(2.4);
        x.beginPath(); x.rect(cx - colW * 0.7, by - h * 0.025 - 12 * s, colW * 1.4, 12 * s); x.fill(); line(2.4);
      }
      // arquitrave com friso dourado e dentículos
      x.beginPath(); x.rect(-4, h * 0.055, w + 8, top - h * 0.055); x.fillStyle = fade('#ece5d6'); x.fill(); line(3);
      x.fillStyle = fade('#d9b25a'); x.fillRect(0, h * 0.085, w, 5 * s);
      x.fillStyle = 'rgba(60,45,25,.28)'; for (let xx = 4 * s; xx < w; xx += 16 * s) x.fillRect(xx, top - 7 * s, 8 * s, 6 * s);
      // estandartes brancos com borda e sol de ouro
      for (const f of [0.29, 0.71]) {
        const bx = w * f, bw = w * 0.045, bl = h * 0.26; x.beginPath(); x.moveTo(bx - bw / 2, top); x.lineTo(bx + bw / 2, top); x.lineTo(bx + bw / 2, top + bl); x.lineTo(bx, top + bl - bw * 0.4); x.lineTo(bx - bw / 2, top + bl); x.closePath();
        x.fillStyle = fade('#f6f1e4'); x.fill(); line(2.2); x.strokeStyle = fade('#d9b25a'); x.lineWidth = 2.5 * s; x.strokeRect(bx - bw / 2 + 4 * s, top + 4 * s, bw - 8 * s, bl * 0.72);
        x.beginPath(); x.arc(bx, top + bl * 0.36, bw * 0.22, 0, 6.283); x.fillStyle = fade('#e6b84a'); x.fill(); line(1.6);
      }
      // a bacia de prata no pedestal
      const px = w / 2, pTop = by - h * 0.13; this._basin = { x: px, y: pTop - h * 0.012 };
      x.beginPath(); x.moveTo(px - w * 0.03, by - h * 0.025); x.lineTo(px - w * 0.018, pTop + h * 0.02); x.lineTo(px + w * 0.018, pTop + h * 0.02); x.lineTo(px + w * 0.03, by - h * 0.025); x.closePath(); x.fillStyle = fade('#ebe4d4'); x.fill(); line(2.6);
      const bw2 = w * 0.07, bd = h * 0.04; let gr = x.createLinearGradient(0, pTop - bd, 0, pTop + bd); gr.addColorStop(0, '#f2f6fa'); gr.addColorStop(1, '#7c8896');
      x.beginPath(); x.moveTo(px - bw2, pTop - h * 0.012); x.quadraticCurveTo(px, pTop + bd * 1.6, px + bw2, pTop - h * 0.012); x.closePath(); x.fillStyle = gr; x.fill(); line(2.6);
      x.beginPath(); x.ellipse(px, pTop - h * 0.012, bw2, h * 0.012, 0, 0, 6.283); x.fillStyle = '#cdeeff'; x.fill(); line(2);
      // piso de mármore em perspectiva, com o sol de ouro no meio
      gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, rain ? '#c6c0b4' : '#ebe4d4'); gr.addColorStop(1, rain ? '#8e887c' : '#bfb6a2'); x.fillStyle = gr; x.fillRect(0, by, w, h - by);
      x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(0, by, w, 3 * s);
      x.strokeStyle = 'rgba(80,64,40,.28)'; x.lineWidth = 1.4 * s; x.beginPath();
      for (let yy = gy + 6 * s, k = 0; yy < h; k++) { x.moveTo(0, yy); x.lineTo(w, yy); yy += (10 + k * 5) * s; }
      for (let k = -14; k <= 14; k++) { const x0 = w / 2 + k * w * 0.07; x.moveTo(x0, by); x.lineTo(w / 2 + (x0 - w / 2) * (h - hz) / (by - hz), h); }
      x.stroke();
      const scy = gy + (h - gy) * 0.42; x.strokeStyle = 'rgba(200,150,50,.75)'; x.lineWidth = 3 * s; x.beginPath(); x.ellipse(w / 2, scy, w * 0.3, (h - gy) * 0.26, 0, 0, 6.283); x.stroke();
      x.lineWidth = 2 * s; x.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; x.moveTo(w / 2 + Math.cos(a) * w * 0.3, scy + Math.sin(a) * (h - gy) * 0.26); x.lineTo(w / 2 + Math.cos(a) * w * 0.35, scy + Math.sin(a) * (h - gy) * 0.31); } x.stroke();
      if (rain) for (let k = 0; k < 6; k++) { const qx = r.next() * w, qy = gy + 14 + r.next() * (h - gy - 24); x.globalAlpha = 0.35; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(qx, qy, 30 + r.next() * 80, 3 + r.next() * 5, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      // brilho da bacia, guardado uma vez (pulsa em draw: só um drawImage por quadro)
      const gc = this._glow || (this._glow = AoB.canvas(128, 128)), gx = gc.getContext('2d'); gx.clearRect(0, 0, 128, 128);
      const rg = gx.createRadialGradient(64, 64, 4, 64, 64, 64); rg.addColorStop(0, 'rgba(255,252,230,.95)'); rg.addColorStop(0.35, 'rgba(255,236,170,.45)'); rg.addColorStop(1, 'rgba(255,236,170,0)'); gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
    }
    /** Chama de vela: viva, pequena; na cripta arde vermelha (o fogo do Conde). k = 0..1 acesa. */
    _candle(c, x, y, k) {
      if (k <= 0) return; const f = 0.85 + Math.sin(this.t * 11 + x) * 0.12 + Math.sin(this.t * 5.7 + x * 0.2) * 0.06, s = this.h / 540 * (0.6 + k * 0.4);
      c.fillStyle = '#e0283a'; c.beginPath(); c.moveTo(x - 4 * s, y); c.quadraticCurveTo(x - 4.5 * s, y - 8 * s * f, x, y - 15 * s * f); c.quadraticCurveTo(x + 4.5 * s, y - 8 * s * f, x + 4 * s, y); c.fill();
      c.fillStyle = '#ffc0a0'; c.beginPath(); c.moveTo(x - 1.8 * s, y); c.quadraticCurveTo(x - 2 * s, y - 4 * s * f, x, y - 8 * s * f); c.quadraticCurveTo(x + 2 * s, y - 4 * s * f, x + 1.8 * s, y); c.fill();
    }
    /** Quanto a vela i está acesa: apagadas na abertura, reacendem uma a uma (de fora para dentro) em ~1,6 s. */
    _candleOn(i) { const order = [0, 7, 1, 6, 2, 5, 3, 4].indexOf(i); return clamp((this.t - 0.5 - order * 0.14) / 0.25, 0, 1); }

    /** Sol ou lua agora: f = 0 (nascendo, à esquerda) a 1 (se pondo, à direita), x na tela (0..1), low = quão baixo, k = quanto passa pelas
     *  nuvens. O desenho do céu, a sombra e o contorno dos corpos leem daqui, então nunca discordam. */
    get sun() {
      const key = this.time + '|' + this.weather; if (this._sun && this._sun.key === key) return this._sun; const day = this.L.day > 0.5;
      const f = day ? clamp((this.time - 6) / 13, 0, 1) : clamp(((this.time + 24 - 19) % 24) / 11, 0, 1);
      return (this._sun = { key, day, f, x: 0.12 + f * 0.76, low: 1 - Math.sin(f * Math.PI), k: this.weather === 'rain' || this.weather === 'cloud' ? 0.35 : 1 });
    }
    /** De onde vem a luz em x (px da arena): out = { dx: para que lado cai a sombra (−1..1, com o comprimento), a: força da sombra,
     *  rx, ry: direção DA luz para o contorno do corpo, k: força do contorno, rgb: cor }. Sol ou lua ao ar livre; tochas, postes, velas
     *  e a bacia do templo onde elas mandam. Só conta posições já conhecidas: não cria nada. */
    shadeAt(x, out) {
      const w = this.w, L = this.L, S = this.sun, lit = this.torchLit, P = this.place; let sx = 0, sw = 0;
      const lamp = (lx, k, reach) => { const d = x - lx, f = k / (1 + (d / reach) * (d / reach)); sx += clamp(d / (w * 0.12), -1, 1) * f; sw += f; };
      out.ry = -0.45;
      if (P === 'crypt') { if (this._candles) for (const cd of this._candles) lamp(cd.x, this._candleOn(cd.i), w * 0.12); out.rgb = '255,120,96'; out.k = 0.42; }
      else if (P === 'cave') { if (this._caveTorch) for (const tc of this._caveTorch) lamp(tc.x, 1, w * 0.18); out.rgb = '255,164,84'; out.k = 0.46; }
      else if (P === 'temple' && L.night > 0.3) { if (this._basin) lamp(this._basin.x, 1, w * 0.3); out.rgb = '255,232,170'; out.k = 0.4; }
      else if (lit > 0.22 && P === 'street' && this._lamps) { for (const lx of this._lamps) lamp(lx, 1, w * 0.14); out.rgb = '255,178,96'; out.k = 0.46 * lit; }
      else if (lit > 0.22 && !P) { for (const tx of TORCH_X) lamp(tx * w, 1, w * 0.09); out.rgb = '255,170,88'; out.k = 0.46 * lit; }
      if (sw > 0) { const v = clamp(sx / sw * 1.5, -1, 1); out.dx = v * 0.62; out.a = 0.55; out.rx = -(v || 0.4); return out; }
      // sol e lua: longe demais para mudar com o passo, então a sombra dos dois cai para o mesmo lado; baixa no céu, sombra comprida
      const side = clamp((0.5 - S.x) * 2.2, -1, 1); out.dx = side * (0.3 + 0.6 * S.low); out.a = 0.5 * S.k * (0.55 + 0.45 * L.day); out.rx = -(Math.abs(side) < 0.25 ? Math.sign(side || 1) * 0.25 : side);
      out.rgb = L.night > 0.5 ? '176,200,255' : L.dusk > 0.3 ? '255,190,124' : '255,244,212'; out.k = (L.night > 0.5 ? 0.34 : 0.46) * S.k; return out;
    }
    /** A luz de um fogo no muro e no chão, pintada junto com o cenário: ela não sai do lugar, então não custa nada por quadro. */
    _firePool(x, fx, fy, r, k) {
      const d = R.lightDisc('255,158,72'), gy = this.groundY; x.save(); x.globalAlpha = 0.5 * k; x.drawImage(d, fx - r * 1.25, fy - r, r * 2.5, r * 2); x.globalAlpha = 0.34 * k; x.drawImage(d, fx - r * 0.5, fy - r * 0.5, r, r); x.restore();
    }
    /** Luz constante sobre os corpos (contorno pintado, src/render/body.js): lado de onde ela vem na tela, cor e força. Muda só quando a
     *  hora muda (amanhecer da Vigília). À noite a cor é a do fogo mais perto do meio; o lado segue a lua, para os dois lutadores
     *  terem a mesma luz. */
    get lit() {
      const k = this.time + '|' + this.weather; if (this._lit && this._lit.k0 === k) return this._lit;
      const o = this.shadeAt(this.w ? this.w * 0.5 : 0, {});
      return (this._lit = { k0: k, side: this.place === 'cave' || this.place === 'crypt' ? -1 : this.sun.f < 0.5 ? -1 : 1, rgb: o.rgb, a: Math.round(Math.min(0.62, o.k * 1.25) * 20) / 20 });
    }

    update(dt) { this.t += dt; this.cheer = Math.max(0, this.cheer - dt * 0.6); this.wx.update(dt); if (this._old && (this._old.a -= dt / 2.2) <= 0) this._old = null; }
    /** O Amanhecer da Vigília: o dia nasce no meio da luta. O cenário é repintado na hora da manhã e a noite antiga se apaga por
     *  cima, em pouco mais de dois segundos. Debaixo da terra (cripta, covil) não há céu: fica só o clarão da cena. */
    dawnTo(time = 8) {
      if (!this.static_ || !this.w || this.place === 'crypt' || this.place === 'cave') return false;
      const L = this.L; if (L.night < 0.15 && L.dusk < 0.3) return false;               // já é dia claro
      const copy = src => { if (!src) return null; const cv = AoB.canvas(src.width, src.height); cv.getContext('2d').drawImage(src, 0, 0); return cv; };
      const old = { bg: copy(this.static_), fore: copy(this.fore_), L, a: 1 };
      this.time = time; this.L = R.Sky.light(time); this.wx.set(time, this.weather, true);
      this.static_ = null; this.fore_ = null; this.resize(this.w, this.h, this.dpr); this._old = old; return true;
    }
    /** Aplausos: a plateia salta mais por um tempo. */
    roar(k = 1) { this.cheer = Math.min(1.4, this.cheer + k); }
    draw(c, torchScale = 1) {
      if (!this.static_) return; c.drawImage(this.static_, 0, 0, this.w, this.h);
      const t = this.t, w = this.w, h = this.h, gy = this.groundY, P = this.pal;
      // arena e rua: céu, depois as nuvens andando, depois o cenário por cima delas
      if (this.fore_) { this.wx.drawSky(c, w, h, h * 0.5, h / 540); c.drawImage(this.fore_, 0, 0, w, h); }
      if (this._old) { c.globalAlpha = this._old.a; c.drawImage(this._old.bg, 0, 0, w, h); if (this._old.fore) c.drawImage(this._old.fore, 0, 0, w, h); c.globalAlpha = 1; }
      if (this.place === 'crypt') {     // cripta: as velas (reacendendo na abertura) e brasas subindo devagar; sem céu nem clima
        if (this._candles) for (const cd of this._candles) this._candle(c, cd.x, cd.y, this._candleOn(cd.i));
        c.fillStyle = 'rgba(255,90,70,.35)'; for (const d of this.dust) { const x = d.x * w, y = gy - ((d.y + t * d.v * 0.4) % 1) * h * 0.55; c.fillRect(x, y, d.s * 0.8, d.s * 0.8); }
        return;
      }
      if (this.place === 'cave') {      // covil: as duas tochas vivas e o pó (ou brasa, no covil quente) no ar
        if (this._caveTorch && R.CaveArt) for (const tc of this._caveTorch) R.CaveArt.flame(c, tc.x, tc.y, t);
        const hot = this.cave && AoB.Data.caves[this.cave].tone.heat; c.fillStyle = hot ? 'rgba(255,120,60,.55)' : 'rgba(220,220,200,.18)';
        for (const d of this.dust) { const x = d.x * w, y = hot ? gy - ((d.y + t * d.v * 0.5) % 1) * h * 0.6 : gy - h * 0.5 + d.y * h * 0.45 + Math.sin(t * 0.6 + d.ph) * 6; c.fillRect(x, y, d.s * 0.8, d.s * 0.8); }
        return;
      }
      if (this.place === 'temple') {    // templo: a luz da bacia pulsa e solta faíscas douradas que sobem
        const b = this._basin; if (b && this._glow) { const k = 0.75 + Math.sin(t * 2.2) * 0.15, R0 = h * 0.2 * k; c.globalAlpha = 0.55 + Math.sin(t * 2.2) * 0.12; c.drawImage(this._glow, b.x - R0, b.y - R0, R0 * 2, R0 * 2); c.globalAlpha = 1; }
        if (b && this.weather !== 'rain') { c.fillStyle = 'rgba(255,230,150,.8)'; for (const d of this.dust) { const up = (d.y + t * d.v * 1.6) % 1, x = b.x + Math.sin(t * 1.3 + d.ph) * w * 0.03 * (0.3 + up) + (d.x - 0.5) * w * 0.05; c.globalAlpha = 1 - up; c.fillRect(x, b.y - up * h * 0.4, d.s, d.s); } c.globalAlpha = 1; }
        this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540); return;
      }
      if (this.place === 'street') {    // rua: sem plateia; chama dos postes e poeira (sem vagalume)
        const lit = this.torchLit; if (lit > 0.22 && this._lamps) for (const lx of this._lamps) this._torch(c, lx, gy - h * 0.305, torchScale * 0.8, lit);
        // janelas acesas: atrás de quem luta (o corpo cobre a janela, nunca o contrário); a hora não muda na luta, então a força é fixa
        const on = this._winsOn = this._wins ? clamp((Math.max(this.L.night, this.L.dusk) - 0.3) / 0.5, 0, 1) : 0;
        if (on > 0) { c.fillStyle = `rgba(255,196,112,${(on * 0.9).toFixed(3)})`; for (const wv of this._wins) c.fillRect(wv.x + 2, wv.y + 2, wv.w - 4, wv.h - 4); }
        this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540); return;
      }
      if (this.place) {    // clareira: sem plateia, bandeiras nem tochas; pólen de dia, vagalumes à noite
        const night = this.L.night > 0.5; c.fillStyle = night ? 'rgba(214,255,120,.75)' : 'rgba(255,240,190,.3)';
        if (this.weather !== 'rain') for (const d of this.dust) { const x = ((d.x + t * d.v * (this.weather === 'wind' ? 4 : 0.6)) % 1) * w, y = gy - h * 0.38 + d.y * h * 0.42 + Math.sin(t * 0.8 + d.ph) * 10, a = night ? 0.5 + Math.sin(t * 3 + d.ph * 3) * 0.5 : 1; c.globalAlpha = a; c.fillRect(x, y, d.s + (night ? 1 : 0), d.s + (night ? 1 : 0)); }
        c.globalAlpha = 1; this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540); return;
      }
      // plateia: ombros na cor da roupa e cabeça em tom de pele (gente, não confete); agrupada por cor para poucos fillStyle
      const amp = 0.8 + this.cheer * 3.2, sp = 2.4 + this.cheer * 2, byColor = this._byColor || (this._byColor = {}), bySkin = this._bySkin || (this._bySkin = SKINS.map(() => []));
      for (const k in byColor) byColor[k].length = 0; for (const l of bySkin) l.length = 0;
      for (const a of this.audience) { a.yy = a.y - Math.abs(Math.sin(t * sp + a.ph)) * amp * (a.s / 4); (byColor[a.c] = byColor[a.c] || []).push(a); bySkin[a.sk].push(a); }
      for (const col in byColor) { const L2 = byColor[col]; if (!L2.length) continue; c.fillStyle = col; c.beginPath(); for (const a of L2) { const sy = a.yy + a.s * 2.1; c.moveTo(a.x - a.s * 1.7, sy + a.s * 0.9); c.ellipse(a.x, sy + a.s * 0.9, a.s * 1.7, a.s * 1.5, 0, Math.PI, 0); } c.fill(); }
      for (let i = 0; i < SKINS.length; i++) { const L2 = bySkin[i]; if (!L2.length) continue; c.fillStyle = SKINS[i]; c.beginPath(); for (const a of L2) { c.moveTo(a.x + a.s, a.yy); c.arc(a.x, a.yy, a.s, 0, 6.283); } c.fill(); }
      c.fillStyle = 'rgba(8,5,4,.38)'; c.fillRect(0, gy - h * 0.205, w, h * 0.012);
      // bandeiras da cidade: tremulam mais com vento (desenho vivo, não pintado)
      const wv = this.weather === 'wind' ? 2.2 : this.weather === 'rain' ? 0.6 : 1, ac = this.theme.gold ? '#e6b84a' : P.accent, wt = this._wallTop || h * 0.37;
      for (let i = 0; i < 4; i++) {
        const bx = w * (0.12 + i * 0.26), by = wt - h * 0.02; c.fillStyle = '#1a120d'; c.fillRect(bx - 1.5, by - h * 0.08, 3, h * 0.2);
        const top = by - h * 0.075, L0 = h * 0.07, H0 = h * 0.05; c.fillStyle = ac; c.beginPath(); c.moveTo(bx + 1.5, top);
        for (let j = 1; j <= 5; j++) c.lineTo(bx + 1.5 + j * L0 / 5, top + Math.sin(t * 4 * wv - j * 0.9 + i) * 2.4 * wv * (j / 5) + j * 0.6);
        for (let j = 5; j >= 0; j--) c.lineTo(bx + 1.5 + j * L0 / 5, top + H0 - j * H0 * 0.12 + Math.sin(t * 4 * wv - j * 0.9 + i) * 2.4 * wv * (j / 5));
        c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(bx + 1.5, top + H0 * 0.42, L0 * 0.9, 2);
      }
      // tochas (e braseiros nas ligas altas) acesas quando escurece
      const lit = this.torchLit;
      if (lit > 0.22) { for (const tx of TORCH_X) this._torch(c, tx * w, gy - h * 0.125, torchScale, lit); }
      if (this.theme.braziers && lit > 0.22) for (const bx of [w * 0.17, w * 0.83]) this._brazier(c, bx, gy - h * 0.012, lit);
      // poeira dourada no ar (só com tempo seco)
      if (this.weather !== 'rain') { c.fillStyle = this.L.night > 0.5 ? 'rgba(200,210,255,.14)' : 'rgba(255,240,210,.22)'; for (const d of this.dust) { const x = ((d.x + t * d.v * (this.weather === 'wind' ? 4 : 1)) % 1) * w, y = gy - h * 0.4 + d.y * h * 0.4 + Math.sin(t * 0.8 + d.ph) * 6; c.fillRect(x, y, d.s, d.s); } }
      this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540);
    }
    /** Depois dos lutadores, em espaço de TELA: a noite com buracos de luz (tochas, braseiros, quem luta), o tom quente do fogo e a
     *  vinheta das bordas — tudo numa camada só. cam = { toS(x,y)→[sx,sy], z } converte da arena para a tela; lights = [{x,y}];
     *  strip = faixa da pista { y, h } (informação de jogo: nunca some no escuro). */
    drawFront(c, cam, lights, strip, vignette = 0.45, FL = null) {
      const o = this._old, mix = (a, b) => a + (b - a) * o.a;          // no amanhecer a luz também troca aos poucos
      const L = o ? { night: mix(this.L.night, o.L.night), day: mix(this.L.day, o.L.day), dusk: mix(this.L.dusk, o.L.dusk), dawn: mix(this.L.dawn, o.L.dawn) } : this.L;
      const w = this.w, h = this.h, gy = this.groundY, D = this.dark, lit = this.torchLit, z = cam.z || 1;
      const alpha = ((this.place === 'crypt' || this.place === 'cave' ? 0.6 : this.place === 'forest' ? 0.1 + L.night * 0.62 : L.night * 0.6) + (this.weather === 'rain' ? 0.08 + L.day * 0.06 : 0)) * (1 - this.wx.flash * 0.85);   // a mata é mais escura que a arena
      if (D.begin(w, h, this.pal.night, alpha, vignette)) {
        if (alpha > 0.01) {
          const f = 1;   // o raio da luz fica fixo (a chama desenhada é que tremula): assim a camada da noite não precisa ser refeita todo quadro
          if (this.place === 'crypt') {     // cada vela abre a sua luz quando reacende; a rosácea deixa passar um pouco do luar
            if (this._candles) for (const cd of this._candles) { const on = this._candleOn(cd.i); if (on > 0) { const [sx, sy] = cam.toS(cd.x, cd.y - h * 0.02); D.hole(sx, sy, h * 0.2 * z, 0.9 * on, 0.7); } }
            if (this._rose) { const [sx, sy] = cam.toS(this._rose.x, this._rose.y); D.hole(sx, sy, this._rose.r * 2.2 * z, 0.55); }
          }
          if (this.place === 'cave') {      // covil: as tochas e o brilho próprio do lugar (cristais, braseiro, velas, musgo)
            if (this._caveTorch) for (const tc of this._caveTorch) { const [sx, sy] = cam.toS(tc.x, tc.y - h * 0.02); D.hole(sx, sy, h * 0.3 * z, 0.95, 0.6); }
            if (this._caveAcc) for (const a of this._caveAcc) { const [sx, sy] = cam.toS(a.x, a.y); D.hole(sx, sy, a.r * 1.3 * z, a.fire ? 0.95 : 0.7, a.fire ? 0.6 : 0); }
          }
          if (lit > 0.22 && this.place === 'street' && this._lamps) for (const lx of this._lamps) { const [sx, sy] = cam.toS(lx, gy - h * 0.32); D.hole(sx, sy, h * 0.34 * z, lit, lit * 0.55); }
          else if (lit > 0.22) { for (const tx of TORCH_X) { const [sx, sy] = cam.toS(tx * w, gy - h * 0.14); D.hole(sx, sy, h * 0.36 * z * f, lit, lit * 0.55); } if (this.theme.braziers) for (const bx of [w * 0.17, w * 0.83]) { const [sx, sy] = cam.toS(bx, gy - h * 0.05); D.hole(sx, sy, h * 0.3 * z * f, lit, lit * 0.6); } }
          if (strip) { const [, sy] = cam.toS(0, strip.y); D.rect(0, sy, w, strip.h * z, 0.55); }
          // janelas acesas da rua (pintadas ATRÁS dos lutadores, em draw): a noite é recortada nelas para o brilho passar
          if (this._winsOn > 0) for (const wv of this._wins) { const [sx, sy] = cam.toS(wv.x, wv.y); D.rect(sx, sy, wv.w * z, wv.h * z, 0.85 * this._winsOn); }
          if (lights) for (const p of lights) { const [sx, sy] = cam.toS(p.x, p.y - h * 0.12); D.hole(sx, sy, h * 0.3 * z, 0.62); }
          D.hole(w * 0.5, h * 0.05, h * 0.5, L.night * 0.25 * (this.weather === 'clear' ? 1 : 0.3));   // luar de cima
        }
        // clarão de golpe ou feitiço: a noite inteira cede um pouco enquanto ele dura (só a transparência do carimbo muda). Abrir um buraco por
        // clarão obrigava a repintar a camada da noite e dobrava o trabalho do quadro numa luta cheia de feitiços (docs/GRAFICOS.md)
        const ga = c.globalAlpha; if (FL) c.globalAlpha = ga * (1 - 0.42 * Math.min(1, FL.peak())); D.draw(c); c.globalAlpha = ga;
      }
      if (L.dusk > 0.05) { c.fillStyle = `rgba(255,${L.dawn > L.dusk * 0.9 ? 150 : 118},70,${(L.dusk * 0.12).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      if (this.corrupt) { c.fillStyle = 'rgba(60,18,84,.14)'; c.fillRect(0, 0, w, h); }
      if (this.place === 'crypt') { c.fillStyle = 'rgba(110,8,28,.09)'; c.fillRect(0, 0, w, h); }

    }
    /** Chuva, respingos, areia no vento e relâmpago — em espaço de tela, por cima de tudo (antes da vinheta). */
    drawWeather(c, W, H) { this.wx.drawFront(c, W, H, this.groundY, H / 540); }
    _torch(c, x, y, k, lit) {
      const f = 0.85 + Math.sin(this.t * 13 + x) * 0.1 + Math.sin(this.t * 7.3 + x * 0.3) * 0.08, wind = this.weather === 'wind' ? Math.sin(this.t * 3 + x) * 5 : 0;
      c.globalAlpha = clamp(lit * 1.4, 0, 1);
      c.fillStyle = '#ff9a3a'; c.beginPath(); c.moveTo(x - 6 * k, y + 2); c.quadraticCurveTo(x - 7 * k, y - 12 * f, x + wind, y - 22 * f); c.quadraticCurveTo(x + 7 * k, y - 12 * f, x + 6 * k, y + 2); c.fill();
      c.fillStyle = '#ffe08a'; c.beginPath(); c.moveTo(x - 3 * k, y + 1); c.quadraticCurveTo(x - 3.5 * k, y - 6 * f, x + wind * 0.6, y - 11 * f); c.quadraticCurveTo(x + 3.5 * k, y - 6 * f, x + 3 * k, y + 1); c.fill();
      c.globalAlpha = 1;
    }
    _brazier(c, x, y, lit) {
      const h = this.h, f = 0.85 + Math.sin(this.t * 9 + x) * 0.12;
      c.fillStyle = '#2a1c12'; c.beginPath(); c.moveTo(x - h * 0.035, y - h * 0.06); c.lineTo(x + h * 0.035, y - h * 0.06); c.lineTo(x + h * 0.02, y - h * 0.03); c.lineTo(x - h * 0.02, y - h * 0.03); c.fill(); c.fillRect(x - 3, y - h * 0.03, 6, h * 0.03);
      c.globalAlpha = clamp(lit * 1.4, 0, 1); c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(x - h * 0.03, y - h * 0.06); c.quadraticCurveTo(x - h * 0.02, y - h * (0.1 + 0.03 * f), x, y - h * (0.13 * f)); c.quadraticCurveTo(x + h * 0.02, y - h * (0.1 + 0.03 * f), x + h * 0.03, y - h * 0.06); c.fill();
      c.fillStyle = '#ffd77a'; c.beginPath(); c.moveTo(x - h * 0.014, y - h * 0.06); c.quadraticCurveTo(x, y - h * 0.1 * f, x + h * 0.014, y - h * 0.06); c.fill(); c.globalAlpha = 1;
    }
  }
  R.Arena = Arena; R.ARENA_THEMES = THEMES;
})(typeof window !== 'undefined' ? window : globalThis);
