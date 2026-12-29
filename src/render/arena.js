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
    marble: { sand: ['#fff0d2', '#e8c9a6'], wall: ['#fbeee6', '#c0abca'], gold: true, sky: true },      // o Coliseu do Céu (place 'colis')
    gold:  { sand: ['#d9b46a', '#a8843e'], wall: ['#8a6a3a', '#4a3418'], braziers: true, gold: true },
  };
  const FALLBACK_PAL = { skyTop: '#27406b', skyMid: '#6d8fbf', skyLow: '#f4c58a', accent: '#d6483f', night: '#0f1a33', wall2: '#9c8662' };
  // altura do céu pintado por lugar (fração da tela): dali para baixo os planos do cenário tapam tudo. Fora da lista e com lugar: um plano só (cripta e covil)
  const SKY_H = { sky: 0.72, forest: 0.736, street: 0.52, road: 0.52, temple: 0.62 };
  const HOUSE_F = 0.86;                     // plano das casas da rua (as janelas acesas andam com ele)
  const DRAPES = [0.17, 0.39, 0.61, 0.83];
  const TORCH_X = [0.06, 0.28, 0.5, 0.72, 0.94];
  const CROWD_N = 18;                       // pessoas diferentes na folha da plateia
  const SKINS = ['#e8b48c', '#c98e62', '#8a5a3a', '#f0c9a4'];

  class Arena {
    constructor(o) {
      // Coliseu do Céu: é uma arena de verdade (plateia, muro, bandeiras), só que de mármore e com a aurora do Céu atrás. Por isso não é um 'place'
      const colis = o.place === 'colis' && !!R.HeavenArt; if (colis) o = Object.assign({}, o, { place: null, theme: 'marble', time: 10, weather: 'clear', crowd: 1, city: { palette: { accent: '#2f9a5f', night: '#1b2a58' } } });
      // o Trono do Primeiro (MARLENIOLTZ I): a pintura inteira é de src/render/ltzarena.js (Céu limpo, sem plateia), com três momentos (moodTo)
      this.art = o.place === 'trono' && R.ThroneArt ? R.ThroneArt : null; this.mood = 0; if (this.art) o = Object.assign({}, o, { place: null, theme: 'marble', time: 10, weather: 'clear', crowd: 1, city: { palette: { accent: '#2f9a5f', night: '#120a2a' } } });
      this.theme = THEMES[o.theme] || THEMES.sand; this.city = o.city || { palette: {} }; this.pal = Object.assign({}, FALLBACK_PAL, this.city.palette || {});
      // fora da arena (Floresta): clareira na mata com o céu da floresta; sem plateia, sem tochas (src/render/forest.js tem a paleta)
      this.place = o.place || null; this.corrupt = !!o.corrupt; if (this.place === 'forest' && R.Forest) this.pal = Object.assign({}, FALLBACK_PAL, R.Forest.PAL);
      // cripta do Ritual de Sangue: lugar coberto (sem chuva nem vento) e escuro de roxo; o templo da Vigília é a céu aberto
      if (this.place === 'crypt') this.pal = Object.assign({}, this.pal, { night: '#0d0610' });
      // beira da estrada (encontros da viagem): a terra onde a luta acontece pinta o chão, os morros e as árvores
      this.biome = this.place === 'road' ? (o.biome && AoB.Data.biomes && AoB.Data.biomes[o.biome] ? o.biome : 'campos') : null;
      // covil da estrada (src/render/cave.js): a sala de quem luta, com a pedra e os móveis daquele covil
      this.cave = this.place === 'cave' ? (AoB.Data.caves && AoB.Data.caves[o.biome] ? o.biome : 'campos') : null; this.caveRoom = o.room || 0;
      this.crowdK = o.crowd === undefined ? 0.6 : o.crowd; this.groundY = 0; this.w = 0; this.h = 0; this.t = 0; this.static_ = null; this.layers = []; this.skyH = 0;
      this.seed_ = o.seed || 7; this.rng = AoB.makeRng(this.seed_);
      this.time = this.place === 'sky' ? 11 : o.time === undefined ? 15 : o.time; this.weather = this.place === 'crypt' || this.place === 'cave' ? 'clear' : o.weather || 'clear'; this.L = R.Sky.light(this.time);
      this.audience = []; this.cheer = 0;
      this.dust = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2, v: 0.01 + Math.random() * 0.03, ph: Math.random() * 6.28 }));
      this.banner = o.banner || null;
      this.wx = new R.Weather({ weather: this.weather, time: this.time, seed: this.seed_ + 3, pal: this.pal,
        onThunder: (d, pw) => g.setTimeout(() => { if (AoB.Engine.sceneId === 'combat') AoB.Audio.play('thunder', { vol: 0.32 + pw * 0.45, rate: 0.9 + AoB.cosmetic.float(0, 0.18) }); }, d * 1000) });
      this.dark = new R.Darkness();
      if (AoB.Gfx) AoB.Gfx.track(this);                        // fundo guardado num canvas: repinta se o contexto gráfico cair
    }
    /** Tochas acesas do entardecer até o amanhecer, e sempre com chuva escura ou nas ligas de braseiros à noite. */
    get torchLit() { if (this.art || this.place === 'forest' || this.place === 'road' || this.place === 'temple' || this.place === 'crypt' || this.place === 'cave' || this.place === 'sky') return 0; const L = this.L; return Math.max(L.dusk, L.night, this.weather === 'rain' ? 0.35 : 0); }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr; this.groundY = h * 0.735; const c = this.static_ || AoB.canvas(1, 1); this.static_ = c;
      this._next = null; this._spare = this.layers.map(l => l.cv); this.layers = []; this.skyH = h * (this.art ? this.art.SKY_H : this.place in SKY_H ? SKY_H[this.place] : this.place ? 1 : 0.375); c.width = Math.round(w * dpr); c.height = Math.ceil(this.skyH * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); this.rng = AoB.makeRng(this.seed_); this._paint(x, w, h); if (this.grade) this._grade();
      if (AoB.Gfx) AoB.Gfx.probe('arena', c, 2, 2);            // o céu no canto é sempre opaco
    }
    // numa perda, tela NOVA: o contexto da antiga pode ter morrido, e repintar nela não faria nada (o fundo ficava escuro para sempre)
    gfxReset() { this.wx.gfxReset(); this.dark.gfxReset(); if (this.static_ && this.w) { this.static_ = null; this.layers = []; this._crowdCv = null; this.resize(this.w, this.h, this.dpr || 1); } }

    /** Plano do cenário: uma tela só do tamanho que ele ocupa, na frente do céu e das nuvens. f diz quanto ele acompanha a câmera: 1 = junto de quem
     *  luta, 0 = parado na tela (o horizonte). Quem pinta usa as mesmas coordenadas do mundo. Não precisa de margem: a câmera anda no máximo
     *  o que o zoom sobra, e um plano que anda menos do que ela nunca descobre a borda. */
    _layer(y0, y1, f, x0 = 0, x1 = this.w) {
      const d = this.dpr, a = Math.max(0, Math.floor(y0 * d)), b = Math.min(Math.round(this.h * d), Math.ceil(y1 * d)), l = Math.floor(x0 * d), cv = (this._spare && this._spare.pop()) || AoB.canvas(1, 1);
      cv.width = Math.max(1, Math.round((x1 - x0) * d)); cv.height = Math.max(1, b - a); const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, -l, -a);
      this.layers.push({ cv, x: l / d, y: a / d, w: cv.width / d, h: cv.height / d, f }); return x;
    }
    _planes(c, o, pan) {
      const wood = this.place === 'forest'; c.drawImage(o.sky, pan * (wood ? 0.72 : 0.92), 0, this.w, o.skyH);      // na mata o céu já vem com os morros e os pinheiros: a copa tapa quase tudo e nuvem não se vê
      if (this.art) this.art.back(c, this, o.mood, pan);                                                              // o Trono tem os raios girando atrás do cenário no lugar das nuvens que passam
      else if (o.layers.length && !wood && this.place !== 'sky') { c.translate(pan * 0.85, 0); this.wx.drawSky(c, this.w, this.h, this.h * 0.5, this.h / 540); c.translate(-pan * 0.85, 0); }        // as nuvens passam entre o céu e o cenário
      for (const l of o.layers) c.drawImage(l.cv, l.x + pan * (1 - l.f), l.y, l.w, l.h);
    }
    _paint(x, w, h) {
      if (this.art) { const M = this.art.MOODS[this.mood]; for (const f of this.art.STEPS) f(this, x, w, h, M); return; }
      const T = this.theme, hz = h * 0.5, gy = this.groundY, P = this.pal, L = this.L, r = this.rng, rain = this.weather === 'rain', cloudy = rain || this.weather === 'cloud';
      if (this.place === 'sky' && R.HeavenArt) { R.HeavenArt.arena(this, x, w, h, gy); return; }      // o Céu é sempre aurora, a qualquer hora (src/render/heaven.js)
      if (T.sky) this._heavens(x, w, h, hz);
      // céu da hora
      const sc = R.Sky.colors(P, this.time, this.weather);
      let gr = null; if (!T.sky) { gr = x.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, sc[0]); gr.addColorStop(0.6, sc[1]); gr.addColorStop(1, sc[2]); x.fillStyle = gr; x.fillRect(0, 0, w, Math.max(hz + 4, this.skyH)); }
      if (L.night > 0.45 && !cloudy) for (let i = 0; i < 110; i++) { x.fillStyle = `rgba(255,255,240,${((0.25 + r.next() * 0.65) * L.night).toFixed(3)})`; const s = r.next() < 0.1 ? 2.2 : 1.3; x.fillRect(r.next() * w, r.next() * hz * 0.72, s, s); }
      // sol ou lua andando pelo céu pela hora; nuvens fechadas escondem o sol, mas a lua ainda vaza
      const { day: isDay, f } = this.sun;
      const bx = w * (0.12 + f * 0.76), by = hz * (0.78 - Math.sin(f * Math.PI) * 0.6), br = h * 0.045;
      if ((!cloudy || !isDay) && !T.sky) {
        const halo = x.createRadialGradient(bx, by, br * 0.6, bx, by, br * (isDay ? 6 : 4.5));
        halo.addColorStop(0, isDay ? (L.dusk > 0.3 ? 'rgba(255,190,120,.6)' : 'rgba(255,244,200,.55)') : 'rgba(215,228,255,.32)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = halo; x.fillRect(bx - br * 7, by - br * 7, br * 14, br * 14);
        x.fillStyle = isDay ? (L.dusk > 0.3 ? '#ffd29a' : '#fff6d6') : '#eef2fa'; x.beginPath(); x.arc(bx, by, br, 0, 6.283); x.fill();
        if (!isDay) { x.fillStyle = sc[0]; x.globalAlpha = 0.9; x.beginPath(); x.arc(bx + br * 0.42, by - br * 0.22, br * 0.84, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      }
      if (this.place === 'forest') { this._clearing(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'street') { this._street(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'crypt') { this._crypt(x, w, h, gy, r); return; }
      if (this.place === 'cave' && R.CaveArt) { this._cave(x, w, h, gy, r); return; }
      if (this.place === 'temple') { this._temple(x, w, h, hz, gy, sc, r, rain); return; }
      if (this.place === 'road') { this._roadside(x, w, h, hz, gy, sc, r, rain); return; }
      if (T.gold && !cloudy && !T.sky) { const sg = x.createLinearGradient(0, hz * 0.55, 0, hz); sg.addColorStop(0, 'rgba(255,214,120,0)'); sg.addColorStop(1, 'rgba(255,200,110,.35)'); x.fillStyle = sg; x.fillRect(0, hz * 0.55, w, hz * 0.45); }
      // horizonte da cidade atrás das arquibancadas (silhueta de um tom só, mais azulada quanto mais longe)
      if (!T.sky) this._skyline(this._layer(h * 0.13, hz - h * 0.1, 0.3), w, h, hz, R.Sky.mix(P.wall2 || '#8a7a60', sc[1], 0.55 + L.night * 0.2));
      const wallTop = this._wallTop = hz - h * 0.13, wt = gy - h * 0.1; this._stands(w, h, wallTop, wt, sc, r, rain, cloudy);
      // muro da arena e areia
      x = this._layer(wt - h * 0.036, h, 1); this._wall(x, w, h, wt, gy, sc, r);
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
      for (const col of ['rgba(255,240,205,.3)', 'rgba(70,45,20,.2)']) { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 150; i++) { const yy = gy + 6 + r.next() * r.next() * 0.9 * (h - gy) + r.next() * (h - gy) * 0.1, q = (0.8 + r.next() * 1.4) * (0.6 + (yy - gy) / (h - gy)) * h / 540; x.rect(r.next() * w, yy, q * 1.8, q); } x.fill(); }      // grãos: maiores perto da câmera
      gr = x.createLinearGradient(0, gy - 4, 0, gy + h * 0.035); gr.addColorStop(0, 'rgba(30,16,8,.42)'); gr.addColorStop(1, 'rgba(30,16,8,0)'); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h * 0.035 + 4);        // sombra do muro na areia
      this._staticDone = true;
    }
    /** Arquibancada: galeria de arcos no alto e quatro degraus de gente, cortados por escadarias. Quanto mais alto, mais puxa para a cor do céu
     *  (é o que dá a distância). Quem está sentado é pintado na pedra; só um terço da plateia é vivo (this.audience) e se levanta. */
    _stands(w, h, top, bot, sc, r, rain, cloudy) {
      const T = this.theme, L = this.L, mix = R.Sky.mix, far = mix(sc[1], sc[2], 0.5), H = bot - top, gal = top + H * 0.33, rows = 4, st = (bot - gal) / rows, x = this._layer(top - h * 0.02, bot + 2, 0.78);
      const wall = (k, hz) => mix(mix(T.wall[0], T.wall[1], k), far, hz);
      // galeria
      let g2 = x.createLinearGradient(0, top, 0, gal); g2.addColorStop(0, wall(0, 0.34)); g2.addColorStop(1, wall(0.6, 0.3)); x.fillStyle = g2; x.fillRect(0, top, w, gal - top + 1);
      const n = Math.max(8, Math.round(w / (h * 0.082))), aw = w / n, ar = aw * 0.3, gh = gal - top, ay = top + gh * 0.24 + ar, dark = mix(mix(T.wall[1], '#140c0c', 0.62), far, 0.16);
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * aw, arch = dx => { x.beginPath(); x.moveTo(cx - ar + dx, gal); x.lineTo(cx - ar + dx, ay); x.arc(cx + dx, ay, ar, Math.PI, 0); x.lineTo(cx + ar + dx, gal); x.closePath(); };
        arch(0); x.fillStyle = wall(0.95, 0.24); x.fill(); x.save(); arch(0); x.clip(); arch(ar * 0.24); x.fillStyle = dark; x.fill();       // a grossura da pedra aparece no lado da luz
        if (r.next() < 0.55) { const px = cx + (r.next() - 0.3) * ar, py = gal - gh * 0.3, q = gh * 0.075; x.fillStyle = mix(dark, wall(0.4, 0.3), 0.42); x.beginPath(); x.arc(px, py, q, 0, 6.283); x.ellipse(px, py + q * 3.4, q * 2, q * 2.4, 0, 0, 6.283); x.fill(); }
        x.restore(); x.fillStyle = 'rgba(255,236,200,.13)'; x.fillRect(i * aw - aw * 0.05, top + gh * 0.2, aw * 0.04, gh * 0.8); x.fillStyle = 'rgba(0,0,0,.13)'; x.fillRect(i * aw + aw * 0.01, top + gh * 0.2, aw * 0.05, gh * 0.8);
      }
      x.fillStyle = 'rgba(255,238,205,.3)'; x.fillRect(0, top + gh * 0.13, w, h * 0.004); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, top + gh * 0.13 + h * 0.004, w, h * 0.004);
      // toldo (velário) com sol forte: pano listrado na cor da cidade e a sombra dele na galeria
      if (L.day > 0.6 && !cloudy) {
        const ac = mix(this.pal.accent, far, 0.16), m = Math.max(7, Math.round(w / (h * 0.19)) | 1), sw = w / m;
        g2 = x.createLinearGradient(0, top, 0, top + gh * 0.8); g2.addColorStop(0, 'rgba(20,14,20,.34)'); g2.addColorStop(1, 'rgba(20,14,20,0)'); x.fillStyle = g2; x.fillRect(0, top, w, gh * 0.8);
        for (let i = 0; i < m; i++) { const lx = i * sw; x.fillStyle = i % 2 ? ac : mix('#efe4cc', far, 0.12); x.beginPath(); x.moveTo(lx, top - h * 0.014); x.lineTo(lx + sw, top - h * 0.014); x.lineTo(lx + sw, top + h * 0.004); x.quadraticCurveTo(lx + sw / 2, top + h * 0.036, lx, top + h * 0.004); x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(lx + sw * 0.86, top - h * 0.014, sw * 0.14, h * 0.02); }
      }
      // degraus com gente
      const S0 = this._crowdS = st * 0.222, crowd = this.crowdK * (rain ? 0.7 : 1); this._crowdSheet(S0 * 1.14, rain, far); this.audience = [];
      const m = Math.max(3, Math.round(w / (h * 0.44))), sw2 = st * 0.92;
      for (let i = 0; i < rows; i++) {
        const y0 = gal + i * st, hz = 0.24 - i * 0.065, s = S0 * (0.93 + i * 0.07);
        g2 = x.createLinearGradient(0, y0, 0, y0 + st); g2.addColorStop(0, wall(0.2, hz)); g2.addColorStop(1, wall(0.8, hz)); x.fillStyle = g2; x.fillRect(0, y0, w, st + 2);
        for (let px = s * 2 + r.next() * s * 2; px < w; px += s * (3.5 + r.next() * 0.9)) {
          let clear = r.next() < 0.3 + crowd * 0.75; for (let k = 0; k < m; k++) if (Math.abs(px - (k + 0.5) * w / m) < sw2 * 0.5 + s * 1.7) clear = false;
          const a = { x: px, y: y0 + st, s, v: Math.floor(r.next() * CROWD_N), t: i < 2 ? 1 : 0, ph: r.next() * 6.283 }; if (!clear) continue;
          if (r.next() < 0.34) this.audience.push(a); else this._stampFan(x, a, r.next() * 0.25, 0);
        }
        x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, y0 + h * 0.004, w, h * 0.005); x.fillStyle = `rgba(255,238,205,${0.26 + i * 0.05})`; x.fillRect(0, y0, w, h * 0.004);          // quina do degrau: luz em cima, sombra embaixo
        for (let k = 0; k < m; k++) { const cx = (k + 0.5) * w / m - sw2 / 2; x.fillStyle = wall(0.35, hz); x.fillRect(cx, y0, sw2, st + 1); for (let j = 0; j < 3; j++) { x.fillStyle = 'rgba(255,238,205,.3)'; x.fillRect(cx, y0 + j * st / 3, sw2, st * 0.09); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(cx, y0 + j * st / 3 + st * 0.2, sw2, st * 0.13); } x.fillStyle = 'rgba(0,0,0,.26)'; x.fillRect(cx + sw2 * 0.94, y0, sw2 * 0.12, st + 1); }
      }
      if (this.torchLit > 0.22) for (const tx of TORCH_X) this._firePool(x, tx * w, bot - h * 0.04, h * 0.2, this.torchLit);
    }
    /** Folha da plateia: CROWD_N pessoas em duas poses (sentada, de braços para cima) e dois tons (perto, longe), pintadas uma vez por arena. */
    _crowdSheet(s, rain, far) {
      const d = this.dpr, cw = Math.ceil(s * 5.4 * d), ch = Math.ceil(s * 8.2 * d), cv = this._crowdCv || (this._crowdCv = AoB.canvas(1, 1)); cv.width = cw * CROWD_N; cv.height = ch * 4; this._cw = cw; this._ch = ch;
      const x = cv.getContext('2d'), r = AoB.makeRng(this.seed_ + 99), pick = a => a[Math.floor(r.next() * a.length)], el = (px, py, a, b, f0 = 0, f1 = 6.283) => { x.beginPath(); x.ellipse(px, py, a, b, 0, f0, f1); x.fill(); };
      const cloth = rain ? ['#4a4f5a', '#5a4e44', '#3e4a52', '#6a5a4a', '#5f5348', '#525a66'] : ['#c2574a', '#cfae5c', '#6fa886', '#6488bd', '#8f7ab5', '#e6dcc6', '#b98056', '#a99d84', '#d8cdb4'], hairs = ['#2a1c14', '#4a3020', '#7a5a34', '#8f887e', '#1a1412', '#6a3a20'];
      for (let v = 0; v < CROWD_N; v++) {
        const sk = pick(SKINS), hair = pick(hairs), shirt = pick(cloth), style = rain ? 6 : Math.floor(r.next() * 6), toga = r.next() < 0.45, beard = style !== 2 && style !== 4 && r.next() < 0.3;
        for (let pose = 0; pose < 2; pose++) {
          x.setTransform(s * d, 0, 0, s * d, (v + 0.5) * cw, pose * ch + 3.2 * s * d); x.lineCap = 'round';
          const cape = style === 4 ? '#e6dcc6' : style === 6 ? shirt : hair; x.fillStyle = cape;
          if (style === 2 || style === 4) el(0, 0.45, 1.22, 1.6); else if (style === 6) el(0, 0.2, 1.4, 1.62);
          if (pose) for (const q of [-1, 1]) { x.strokeStyle = sk; x.lineWidth = 0.62; x.beginPath(); x.moveTo(q * 1.5, 2.3); x.quadraticCurveTo(q * 2.15, 0.6, q * 1.8, -1.9); x.stroke(); x.fillStyle = sk; el(q * 1.8, -2.15, 0.46, 0.5); x.strokeStyle = shirt; x.lineWidth = 0.95; x.beginPath(); x.moveTo(q * 1.4, 2.3); x.lineTo(q * 1.78, 1.25); x.stroke(); }
          x.fillStyle = shirt; x.beginPath(); x.moveTo(-1.8, 4.9); x.lineTo(-1.74, 2.4); x.quadraticCurveTo(-1.6, 1.35, -0.5, 1.2); x.lineTo(0.5, 1.2); x.quadraticCurveTo(1.6, 1.35, 1.74, 2.4); x.lineTo(1.8, 4.9); x.closePath(); x.fill();
          if (toga) { x.fillStyle = 'rgba(255,250,235,.34)'; x.beginPath(); x.moveTo(-0.6, 1.2); x.lineTo(-1.55, 1.7); x.lineTo(0.3, 4.9); x.lineTo(1.7, 4.9); x.closePath(); x.fill(); }
          x.fillStyle = 'rgba(0,0,0,.17)'; x.beginPath(); x.moveTo(1.05, 1.33); x.quadraticCurveTo(1.7, 1.6, 1.74, 2.4); x.lineTo(1.8, 4.9); x.lineTo(1, 4.9); x.closePath(); x.fill();
          x.fillStyle = sk; x.fillRect(-0.36, 0.7, 0.72, 0.75); x.fillStyle = 'rgba(60,20,10,.22)'; x.fillRect(-0.36, 0.95, 0.72, 0.28); x.fillStyle = sk; el(0, 0, 0.92, 1.06);
          x.save(); x.beginPath(); x.ellipse(0, 0, 0.92, 1.06, 0, 0, 6.283); x.clip(); x.fillStyle = 'rgba(60,20,10,.16)'; x.fillRect(0.42, -1.2, 0.6, 2.4); if (beard) { x.fillStyle = hair; el(0, 0.72, 0.84, 0.52); } x.restore();
          x.fillStyle = '#1c120e'; el(-0.34, 0.06, 0.13, 0.16); el(0.34, 0.06, 0.13, 0.16); if (pose) el(0, 0.56, 0.24, 0.27);
          if (style !== 1) { x.fillStyle = cape; x.beginPath(); x.ellipse(0, -0.08, 1.02, 1.12, 0, Math.PI, 6.283); x.quadraticCurveTo(0.55, -0.62, 0, -0.5); x.quadraticCurveTo(-0.55, -0.62, -1.02, -0.08); x.fill(); if (style === 3) el(0, -1.28, 0.44, 0.4); }
        }
      }
      // névoa da distância: perto quase nada, longe bem mais (menos contraste que os lutadores, para a plateia não disputar com eles)
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(cv, 0, 0, cv.width, ch * 2, 0, ch * 2, cv.width, ch * 2); x.globalCompositeOperation = 'source-atop'; x.fillStyle = R.Sky.mix(this.theme.wall[1], far, 0.35);
      x.globalAlpha = 0.2; x.fillRect(0, 0, cv.width, ch * 2); x.globalAlpha = 0.4; x.fillRect(0, ch * 2, cv.width, ch * 2); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    /** up: quanto a pessoa se levanta (em cabeças, até 1,7). O corpo é cortado na linha do degrau, então ninguém flutua. */
    _stampFan(c, a, up, pose) { const s = a.s, v = 6.5 + up, o = this._old; c.drawImage(o && o.crowd && o.a > 0.5 ? o.crowd : this._crowdCv, a.v * this._cw, (a.t * 2 + pose) * this._ch, this._cw, v / 8.2 * this._ch, a.x - 2.7 * s, a.y - v * s, 5.4 * s, v * s); }
    /** Muro da arena: pedra em duas fiadas, beiral claro, panos na cor da cidade e a base mais escura onde encosta na areia. */
    _wall(x, w, h, wt, gy, sc, r) {
      const T = this.theme, mix = R.Sky.mix, H = gy - wt, wl = x.createLinearGradient(0, wt, 0, gy); wl.addColorStop(0, T.wall[0]); wl.addColorStop(1, T.wall[1]); x.fillStyle = wl; x.fillRect(0, wt, w, H);
      const bw = h * 0.105, n = Math.ceil(w / bw) + 1;
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const bx = (i - (k ? 0.5 : 0)) * bw, by = wt + H * (0.2 + k * 0.4); if (r.next() < 0.4) { x.fillStyle = `rgba(${r.next() < 0.5 ? '0,0,0' : '255,235,200'},.06)`; x.fillRect(bx, by, bw, H * 0.4); } x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(bx, by, h * 0.003, H * 0.4); }
      x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, wt + H * 0.6, w, h * 0.003); x.fillStyle = mix(T.wall[0], '#fff0d0', 0.22); x.fillRect(0, wt, w, H * 0.14); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, wt + H * 0.14, w, H * 0.07);
      const ac = T.sky ? '#2c8a5c' : mix(this.theme.gold ? '#c9992e' : this.pal.accent, T.wall[1], 0.22), dw = h * 0.045, dh = H * 0.66;
      for (const f of DRAPES) { const cx = f * w, y0 = wt + H * 0.05; x.fillStyle = 'rgba(0,0,0,.24)'; x.fillRect(cx - dw + h * 0.006, y0 + h * 0.006, dw * 2, dh * 0.86); x.fillStyle = ac; x.beginPath(); x.moveTo(cx - dw, y0); x.lineTo(cx + dw, y0); x.lineTo(cx + dw, y0 + dh * 0.78); x.lineTo(cx, y0 + dh); x.lineTo(cx - dw, y0 + dh * 0.78); x.closePath(); x.fill();
        x.fillStyle = 'rgba(0,0,0,.14)'; for (const q of [-0.62, 0.1, 0.66]) x.fillRect(cx + dw * q, y0, dw * 0.2, dh * 0.8); x.strokeStyle = 'rgba(240,206,128,.75)'; x.lineWidth = h * 0.004; x.beginPath(); x.moveTo(cx - dw, y0 + dh * 0.68); x.lineTo(cx, y0 + dh * 0.9); x.lineTo(cx + dw, y0 + dh * 0.68); x.stroke(); x.beginPath();
        if (T.sky) { x.fillStyle = '#ffe09a'; x.font = `700 ${Math.round(dh * 0.46)}px Cinzel, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['II', 'IV', 'V', 'G'][DRAPES.indexOf(f)], cx, y0 + dh * 0.38); continue; }      // o número de cada um dos quatro
        x.arc(cx, y0 + dh * 0.36, dw * 0.3, 0, 6.283); x.stroke(); }
      if (this.torchLit > 0.22) { x.save(); x.beginPath(); x.rect(0, wt, w, H); x.clip(); for (const tx of TORCH_X) this._firePool(x, tx * w, gy - h * 0.14, h * 0.2, this.torchLit); x.restore(); }
    }
    /** O fundo do Coliseu do Céu: a aurora e as nuvens da passagem, e o palácio da cidade por cima da arquibancada. */
    _heavens(x, w, h, hz) {
      const s = h / 540, HA = R.HeavenArt, SA = R.SkyCityArt; x.save(); x.scale(s, s);
      // manhã clara, como na rua lá fora: o céu da passagem começa no azul de estrelas, que atrás da arena parecia noite
      const g = x.createLinearGradient(0, 0, 0, 250); g.addColorStop(0, '#5f97e6'); g.addColorStop(0.42, '#a9c6f5'); g.addColorStop(0.7, '#f3cfe2'); g.addColorStop(1, '#ffe6c4'); x.fillStyle = g; x.fillRect(0, 0, w / s, 640);
      const W = w / s; for (const [cx, cy, cw, ch, sd] of [[0.1, 120, 260, 70, 3], [0.33, 74, 190, 44, 8], [0.7, 96, 230, 54, 5], [0.93, 134, 270, 76, 12]]) HA.cloud(x, cx * W, cy, cw, ch, '#fffaf2', '#e7d3ea', { seed: sd });
      x.restore();
      if (!SA) return; const ps = h / 540 * 0.62, x0 = Math.max(0, w / 2 - 660 * ps), x1 = Math.min(w, w / 2 + 660 * ps), y = this._layer(0, hz - h * 0.09, 0.25, x0, x1);
      y.save(); y.translate(w / 2, hz - h * 0.1); y.scale(ps, ps); SA.palace(y); y.restore();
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
      { const mg = x.createLinearGradient(0, hz, 0, gy); mg.addColorStop(0, sc[2] + '00'); mg.addColorStop(1, sc[2] + (corrupt ? '22' : '70')); x.fillStyle = mg; x.fillRect(0, hz, w, gy - hz); }      // bruma no pé da mata de trás: separa os dois planos
      const trunks = []; x = this._layer(0, gy, 0.64); x.fillStyle = mix(corrupt ? '#2e2434' : '#2a3626', sc[1], 0.22);
      for (let px = w * 0.03; px < w; px += w * (0.05 + r.next() * 0.06)) { const tw2 = h * (0.018 + r.next() * 0.02); trunks.push([px, tw2]); x.beginPath(); x.moveTo(px - tw2 * 1.8, gy); x.quadraticCurveTo(px - tw2, gy - h * 0.012, px - tw2 * 0.95, gy - h * 0.06); x.lineTo(px - tw2 * 0.6, 0); x.lineTo(px + tw2 * 0.6, 0); x.lineTo(px + tw2 * 0.95, gy - h * 0.06); x.quadraticCurveTo(px + tw2, gy - h * 0.012, px + tw2 * 1.8, gy); x.closePath(); x.fill(); }
      if (!corrupt) { x.globalCompositeOperation = 'source-atop'; for (const q of trunks) { x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(q[0] + q[1] * 0.12, 0, q[1] * 1.7, gy); x.fillStyle = 'rgba(255,244,200,.1)'; x.fillRect(q[0] - q[1] * 0.62, 0, q[1] * 0.26, gy); } x.globalCompositeOperation = 'source-over'; }
      // moitas baixas na borda da clareira, escondendo a risca reta onde a mata encontra o chão
      for (let px = 0; px < w;) { const rr = h * (0.012 + r.next() * 0.022); x.beginPath(); x.ellipse(px, gy - 3, rr * 1.5, rr, 0, Math.PI, 0); x.fill(); px += rr * (1.6 + r.next() * 3); }
      if (!corrupt && !rain && this.L.day > 0.45) {        // réstias de sol: pintadas antes da copa, que tapa o começo delas
        const lg = x.createLinearGradient(0, 0, 0, gy); lg.addColorStop(0, 'rgba(255,246,200,.24)'); lg.addColorStop(1, 'rgba(255,246,200,0)'); x.fillStyle = lg; x.beginPath();
        for (const [bx, bw] of [[0.2, 0.05], [0.33, 0.025], [0.56, 0.06], [0.74, 0.03]]) { x.moveTo(w * bx, 0); x.lineTo(w * (bx + bw), 0); x.lineTo(w * (bx + bw * 1.8 + 0.1), gy); x.lineTo(w * (bx + 0.1), gy); x.closePath(); } x.fill();
      }
      x.fillStyle = mix(corrupt ? '#2a1e30' : '#24402a', sc[1], 0.14); x.fillRect(0, 0, w, h * 0.06); for (let px = -w * 0.05; px < w * 1.05; px += w * (0.07 + r.next() * 0.05)) { x.beginPath(); x.ellipse(px, h * (0.06 + r.next() * 0.05), w * (0.06 + r.next() * 0.04), h * (0.06 + r.next() * 0.03), 0, 0, 6.283); x.fill(); }
      if (corrupt) {   // a árvore morta do Coração ao fundo, com o oco aceso
        const cx = w * 0.62, tw2 = h * 0.07; x.fillStyle = '#2e2232'; x.beginPath(); x.moveTo(cx - tw2 * 2.6, gy); x.quadraticCurveTo(cx - tw2 * 1.5, gy - h * 0.015, cx - tw2 * 1.5, gy - h * 0.09); x.lineTo(cx - tw2 * 0.7, h * 0.08); x.lineTo(cx + tw2 * 0.7, h * 0.08); x.lineTo(cx + tw2 * 1.5, gy - h * 0.09); x.quadraticCurveTo(cx + tw2 * 1.5, gy - h * 0.015, cx + tw2 * 2.6, gy); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2.5; x.stroke();
        x.strokeStyle = 'rgba(150,70,220,.7)'; x.lineWidth = 2.4; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(cx, hz - h * 0.05); let px = cx, py = hz - h * 0.05; for (let k = 0; k < 4; k++) { px += (i % 2 ? 1 : -1) * h * (0.02 + r.next() * 0.02); py += h * (r.next() - 0.35) * 0.06; x.lineTo(px, py); } x.stroke(); }
        x.fillStyle = '#120a14'; x.beginPath(); x.ellipse(cx, hz - h * 0.05, h * 0.03, h * 0.045, 0, 0, 6.283); x.fill();
      }
      // dois troncos grandes nas bordas emolduram a luta (luz da esquerda: sombra recortada à direita)
      for (const [tx, tw2] of [[w * 0.04, h * 0.09], [w * 0.95, h * 0.11]]) {
        x = this._layer(0, gy + h * 0.04, 1, tx - tw2 * 1.5, tx + tw2 * 1.5); const col = corrupt ? '#3a2a3c' : '#5d4330'; x.fillStyle = col; x.beginPath(); x.moveTo(tx - tw2 * 1.4, gy + h * 0.03); x.lineTo(tx - tw2 * 0.8, 0); x.lineTo(tx + tw2 * 0.8, 0); x.lineTo(tx + tw2 * 1.4, gy + h * 0.03); x.closePath(); x.fill();
        x.save(); x.clip(); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(tx + tw2 * 0.25, 0, tw2 * 2, gy + h * 0.05); x.restore();
        x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(tx - tw2 * 1.4, gy + h * 0.03); x.lineTo(tx - tw2 * 0.8, 0); x.moveTo(tx + tw2 * 0.8, 0); x.lineTo(tx + tw2 * 1.4, gy + h * 0.03); x.stroke();
        x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const yy = r.next() * gy, xx = tx + (r.next() - 0.5) * tw2; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, yy - h * 0.05); x.stroke(); }
      }
      // chão: capim nas bordas, terra batida no meio (onde se luta), pedrinhas e tufos
      x = this._layer(gy - 4, h, 1);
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
      x = this._layer(this.biome === 'serra' ? h * 0.22 : this.biome === 'ermo' ? h * 0.33 : h * 0.355, hz + h * 0.06, 0.25);
      hill(fade(B.far, 0.55), hz - h * 0.02, h * (this.biome === 'serra' ? 0.2 : 0.09), this.biome === 'serra' ? 7 : 5, this.biome === 'serra');
      if (this.biome === 'ermo') { x.fillStyle = fade(B.rock, 0.42); for (let i = 0; i < 3; i++) { const mx = w * (0.15 + i * 0.33 + r.next() * 0.08), mw = w * (0.08 + r.next() * 0.06), mh = h * (0.07 + r.next() * 0.06); x.beginPath(); x.moveTo(mx - mw, hz + h * 0.04); x.lineTo(mx - mw * 0.7, hz - mh); x.lineTo(mx + mw * 0.7, hz - mh); x.lineTo(mx + mw, hz + h * 0.04); x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,.1)'; for (let k = 1; k < 4; k++) x.fillRect(mx - mw * 0.75, hz - mh + k * mh / 4, mw * 1.5, 2 * s); x.fillStyle = fade(B.rock, 0.42); } }
      if (this.biome === 'costa') { const sy = hz + h * 0.01; x.fillStyle = fade('#6fa3cc', 0.3); x.fillRect(0, sy - h * 0.02, w, h * 0.03); x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 18; i++) x.fillRect(r.next() * w, sy - h * 0.018 + r.next() * h * 0.024, 12 + r.next() * 26, 1.6 * s); }
      x = this._layer(hz - h * 0.01, hz + h * 0.11, 0.5);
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
      x = this._layer(this.biome === 'serra' ? h * 0.24 : this.biome === 'ermo' ? h * 0.35 : h * 0.28, gy, 0.82);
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
      this._mark(x, w, h, ry1, s, fade('#d8cfb8', 0), ink); x = this._layer(gy - 4, h, 1); x.fillStyle = fade(B.grass, 0); x.fillRect(0, gy - 4, w, h - gy + 4);
      x.fillStyle = rain ? 'rgba(60,48,36,.35)' : 'rgba(120,96,60,.3)'; x.beginPath(); x.ellipse(w * 0.5, gy + (h - gy) * 0.42, w * 0.44, (h - gy) * 0.34, 0, 0, 6.283); x.fill();
      x.strokeStyle = mix(B.grass, '#1f2a14', 0.45); x.lineWidth = 1.6 * s; x.beginPath(); for (let i = 0; i < 90; i++) { const xx = r.next() * w, yy = gy + r.next() * (h - gy); x.moveTo(xx, yy); x.lineTo(xx - 2, yy - 7 * s); x.moveTo(xx, yy); x.lineTo(xx + 3, yy - 6 * s); } x.stroke();
      for (let i = 0; i < 10; i++) { x.fillStyle = fade(B.rock, 0); x.beginPath(); x.ellipse(r.next() * w, gy + 8 + r.next() * (h - gy - 12), 3 + r.next() * 5, 2 + r.next() * 3, 0, 0, 6.283); x.fill(); }
      if (rain) for (let i = 0; i < 7; i++) { const px = r.next() * w, py = gy + 14 + r.next() * (h - gy - 24); x.globalAlpha = 0.4; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(px, py, 30 + r.next() * 90, 3 + r.next() * 6, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, gy - 4, w, 5);
      this._staticDone = true;
    }

    /** Um marco de légua na beira (a estrada continua). */
    _mark(x, w, h, ry1, s, col, ink) { const mx = w * 0.88, my = ry1 + h * 0.01; x.fillStyle = col; x.beginPath(); x.moveTo(mx - 10 * s, my); x.lineTo(mx - 9 * s, my - 34 * s); x.quadraticCurveTo(mx, my - 42 * s, mx + 9 * s, my - 34 * s); x.lineTo(mx + 10 * s, my); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 2 * s; x.stroke(); }

    /** Rua da cidade (luta com vampiro na praça, à noite): o casario no traço da praça — parede chapada nas cores da cidade, contorno
     *  escuro, sombra recortada à direita, janelas de madeira e telhado de cada arquitetura —, calçada e chão de pedra. As janelas
     *  guardadas em this._wins acendem por cima da noite (drawFront), como na praça; os postes nas pontas são as luzes da rua. */
    _street(x, w, h, hz, gy, sc, r, rain) {
      const P = this.pal, mix = R.Sky.mix, ink = '#24180f', s = h / 540, arch = this.city.arch || 'marble', L = this.L, wins = this._wins = [];
      const fade = col => mix(col, sc[1], 0.12 + L.night * 0.1);
      this._skyline(this._layer(h * 0.13, hz - h * 0.1, 0.3), w, h, hz, mix(P.wall2 || '#8a7a60', sc[1], 0.6 + L.night * 0.2)); x = this._layer(h * 0.18, gy, HOUSE_F);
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
      // calçada
      x = this._layer(by, h, 1);
      x.fillStyle = fade(mix(P.wall2 || '#cbbd9d', '#5a5048', 0.45)); x.fillRect(0, by, w, gy - by); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, by, w, 3 * s);
      // chão de pedra: fiadas que crescem perto da câmera
      let gr = x.createLinearGradient(0, gy - 4, 0, h); gr.addColorStop(0, rain ? '#5e5a56' : '#8a8478'); gr.addColorStop(1, rain ? '#3a3734' : '#5a564e'); x.fillStyle = gr; x.fillRect(0, gy - 4, w, h - gy + 4);
      x.strokeStyle = 'rgba(30,22,16,.35)'; x.lineWidth = 1.4 * s;
      x.beginPath();          // todas as pedras num caminho só: um traço por chão, não um por pedra (a primeira pintura pesava no celular)
      for (let yy = gy + 6 * s, k = 0; yy < h; k++) { const rh = (8 + k * 3) * s, cw = rh * 2.2; for (let xx = (k % 2) * cw / 2 - cw; xx < w + cw; xx += cw) { x.moveTo(xx + cw * 0.44, yy + rh / 2); x.ellipse(xx, yy + rh / 2, cw * 0.44, rh * 0.42, 0, 0, 6.283); } yy += rh; }
      x.stroke();
      if (rain) for (let k = 0; k < 7; k++) { const qx = r.next() * w, qy = gy + 14 + r.next() * (h - gy - 24); x.globalAlpha = 0.4; x.fillStyle = sc[1]; x.beginPath(); x.ellipse(qx, qy, 30 + r.next() * 90, 3 + r.next() * 6, 0, 0, 6.283); x.fill(); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, gy - 4, w, 5);
      // postes nas pontas (a chama é viva, em draw) de pé na calçada
      this._lamps = [w * 0.07, w * 0.93];
      for (const lx of this._lamps) { x = this._layer(gy - h * 0.35, gy + 4, 1, lx - 14 * s, lx + 14 * s); x.fillStyle = '#2e2620'; x.fillRect(lx - 3 * s, gy - h * 0.3, 6 * s, h * 0.3); x.fillRect(lx - 10 * s, gy - 6 * s, 20 * s, 8 * s); x.beginPath(); x.rect(lx - 9 * s, gy - h * 0.34, 18 * s, h * 0.045); x.fillStyle = '#3a3028'; x.fill(); line(2); }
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
      x = this._layer(h * 0.4, by, 0.3);
      for (const [k, col, amp] of [[0, mix('#8aa07a', sc[1], 0.55), 0.06], [1, mix('#6f8a5e', sc[1], 0.35), 0.04]]) {
        x.beginPath(); x.moveTo(0, by); for (let xx = 0; xx <= w + 20; xx += 20) x.lineTo(xx, hz + h * (0.02 + k * 0.05) - Math.sin(xx / w * (5 + k * 3) + k) * h * amp - r.next() * 3 * s); x.lineTo(w, by); x.closePath(); x.fillStyle = col; x.fill();
      }
      // terraço de mármore
      x = this._layer(0, h, 1);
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
      if (this.art) return this.art.shade(this, x, out);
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
      const k = this.time + '|' + this.weather + '|' + this.mood; if (this._lit && this._lit.k0 === k) return this._lit;
      const o = this.shadeAt(this.w ? this.w * 0.5 : 0, {});
      return (this._lit = { k0: k, centre: !!this.art, side: this.place === 'cave' || this.place === 'crypt' ? -1 : this.sun.f < 0.5 ? -1 : 1, rgb: o.rgb, a: Math.round(Math.min(0.62, o.k * 1.25) * 20) / 20 });
    }

    update(dt) { this.t += dt; this.cheer = Math.max(0, this.cheer - dt * 0.6); this.wx.update(dt); if (this._next) this._brew(); if (this._old && (this._old.a -= dt / 2.2) <= 0) this._old = null; }
    /** O Amanhecer da Vigília: o dia nasce no meio da luta. O cenário é repintado na hora da manhã e a noite antiga se apaga por
     *  cima, em pouco mais de dois segundos. Debaixo da terra (cripta, covil) não há céu: fica só o clarão da cena. */
    dawnTo(time = 8) {
      if (!this.static_ || !this.w || this.place === 'crypt' || this.place === 'cave') return false;
      const L = this.L; if (L.night < 0.15 && L.dusk < 0.3) return false;               // já é dia claro
      const old = { sky: this.static_, skyH: this.skyH, layers: this.layers, L, a: 1 };        // as telas da noite só mudam de dono: o dia pinta em telas novas
      this.time = time; this.L = R.Sky.light(time); this.wx.set(time, this.weather, true);
      this.static_ = null; this.layers = []; this.resize(this.w, this.h, this.dpr); this._old = old; return true;
    }
    /** O lugar inteiro muda de cor (a fúria de Seraphiel tinge o templo). A cor é multiplicada UMA vez nas telas do cenário, e a troca usa a
     *  mesma passagem do amanhecer: uma camada por cima da tela a cada quadro custaria caro no celular. grade: [cor multiplicada, véu]. */
    gradeTo(grade) {
      if (!this.static_ || !this.w) return; const old = { sky: this.static_, skyH: this.skyH, layers: this.layers, L: this.L, a: 1 };
      if (this._crowdCv && this.crowdK) { const k = this._crowdCv, q = old.crowd = AoB.canvas(k.width, k.height); q.getContext('2d').drawImage(k, 0, 0); }      // a plateia que se mexe troca de cor no meio da passagem, junto do fundo
      this.grade = grade; this.static_ = null; this.layers = []; this.resize(this.w, this.h, this.dpr); this._old = old;
    }
    _grade() {
      const tint = cv => {
        const k = AoB.canvas(cv.width, cv.height); k.getContext('2d').drawImage(cv, 0, 0); const c = cv.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
        c.globalCompositeOperation = 'multiply'; c.fillStyle = this.grade[0]; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'source-over'; c.fillStyle = this.grade[1]; c.fillRect(0, 0, cv.width, cv.height);
        c.globalCompositeOperation = 'destination-in'; c.drawImage(k, 0, 0); c.restore(); k.width = k.height = 0;     // devolve a transparência: a cor não pode pintar o vazio entre as colunas
      };
      tint(this.static_); for (const l of this.layers) tint(l.cv); if (this._crowdCv && this.crowdK) tint(this._crowdCv);      // quem se mexe na plateia é carimbado à parte: sem isso ficava claro no meio dos outros
    }
    /** Outro momento do mesmo lugar (só onde há art). Pintar tudo de uma vez travava o quadro da virada: cada passo é pintado num quadro,
     *  em telas novas e fora da vista, e só com o último pronto a passagem começa. */
    moodTo(m) {
      if (!this.art || !this.static_ || !this.w || (this._next ? this._next.mood : this.mood) === m) return; if (this.mood === m) { this._next = null; return; }
      const sky = AoB.canvas(this.static_.width, this.static_.height); this._next = { mood: m, i: 0, sky, layers: [], crowd: null, audience: this.audience };
    }
    _brew() {
      const N = this._next, S = this.art.STEPS, keep = { static_: this.static_, layers: this.layers, _crowdCv: this._crowdCv, audience: this.audience, _spare: this._spare };
      this.static_ = N.sky; this.layers = N.layers; this._crowdCv = N.crowd; this.audience = N.audience; this._spare = null; const x = N.sky.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); S[N.i](this, x, this.w, this.h, this.art.MOODS[N.mood]); N.crowd = this._crowdCv; N.audience = this.audience;
      if (++N.i < S.length) { Object.assign(this, keep); return; }
      this._old = { sky: keep.static_, skyH: this.skyH, layers: keep.layers, crowd: keep._crowdCv, L: this.L, mood: this.mood, a: 1 }; this._spare = null; this.mood = N.mood; this._next = null;
    }
    /** Aplausos: a plateia salta mais por um tempo. */
    roar(k = 1) { this.cheer = Math.min(1.4, this.cheer + k); }
    /** pan: quanto a câmera está fora do centro (px do mundo). Os planos de trás andam menos que ela (paralaxe). */
    draw(c, torchScale = 1, pan = 0) {
      if (!this.static_) return;
      const t = this.t, w = this.w, h = this.h, gy = this.groundY, P = this.pal;
      // céu, depois as nuvens andando, depois os planos do cenário por cima delas, do mais longe ao mais perto
      const now = this._now || (this._now = {}); now.sky = this.static_; now.skyH = this.skyH; now.layers = this.layers; now.mood = this.mood; this._planes(c, now, pan);
      if (this._old) { c.globalAlpha = this._old.a; this._planes(c, this._old, pan); c.globalAlpha = 1; }
      if (this.place === 'crypt') {     // cripta: as velas (reacendendo na abertura) e brasas subindo devagar; sem céu nem clima
        if (this._candles) for (const cd of this._candles) this._candle(c, cd.x, cd.y, this._candleOn(cd.i));
        c.fillStyle = 'rgba(255,90,70,.35)'; for (const d of this.dust) { const x = d.x * w, y = gy - ((d.y + t * d.v * 0.4) % 1) * h * 0.55; c.fillRect(x, y, d.s * 0.8, d.s * 0.8); }
        return;
      }
      if (this.place === 'sky' && R.HeavenArt) { R.HeavenArt.live(c, this); return; }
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
        if (on > 0) { c.fillStyle = `rgba(255,196,112,${(on * 0.9).toFixed(3)})`; const hx = this._houseX = pan * (1 - HOUSE_F); for (const wv of this._wins) c.fillRect(wv.x + hx + 2, wv.y + 2, wv.w - 4, wv.h - 4); }
        this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540); return;
      }
      if (this.place) {    // clareira: sem plateia, bandeiras nem tochas; pólen de dia, vagalumes à noite
        const night = this.L.night > 0.5; c.fillStyle = night ? 'rgba(214,255,120,.75)' : 'rgba(255,240,190,.3)';
        if (this.weather !== 'rain') for (const d of this.dust) { const x = ((d.x + t * d.v * (this.weather === 'wind' ? 4 : 0.6)) % 1) * w, y = gy - h * 0.38 + d.y * h * 0.42 + Math.sin(t * 0.8 + d.ph) * 10, a = night ? 0.5 + Math.sin(t * 3 + d.ph * 3) * 0.5 : 1; c.globalAlpha = a; c.fillRect(x, y, d.s + (night ? 1 : 0), d.s + (night ? 1 : 0)); }
        c.globalAlpha = 1; this.wx.drawFog(c, w, h, gy + h * 0.02, h / 540); return;
      }
      // plateia viva: um ou outro se levanta de vez em quando; na hora do aplauso pulam de braços para cima. Vem tudo da mesma folha
      const sx = pan * 0.22, ch = Math.min(1, this.cheer), sp = 5 + ch * 4; c.translate(sx, 0);
      for (const a of this.audience) { const idle = Math.max(0, Math.sin(t * 0.7 + a.ph * 5) - 0.72) * 3, hop = Math.abs(Math.sin(t * sp + a.ph)) * ch; this._stampFan(c, a, Math.min(1.6, 0.12 + idle * 0.8 + hop * 1.5), ch > 0.12 && Math.sin(t * 2.4 + a.ph * 3) < ch * 1.6 - 0.5 || idle > 0.6 ? 1 : 0); }
      if (this.art) { this.art.live(c, this, pan); c.translate(-sx, 0); return; }
      // bandeiras da cidade: tremulam mais com vento (desenho vivo, não pintado)
      const wv = this.weather === 'wind' ? 2.2 : this.weather === 'rain' ? 0.6 : 1, ac = this.theme.gold ? '#e6b84a' : P.accent, wt = this._wallTop || h * 0.37;
      for (let i = 0; i < 4; i++) {
        const bx = w * (0.12 + i * 0.26), by = wt - h * 0.02; c.fillStyle = '#1a120d'; c.fillRect(bx - 1.5, by - h * 0.08, 3, h * 0.2);
        const top = by - h * 0.075, L0 = h * 0.07, H0 = h * 0.05; c.fillStyle = ac; c.beginPath(); c.moveTo(bx + 1.5, top);
        for (let j = 1; j <= 5; j++) c.lineTo(bx + 1.5 + j * L0 / 5, top + Math.sin(t * 4 * wv - j * 0.9 + i) * 2.4 * wv * (j / 5) + j * 0.6);
        for (let j = 5; j >= 0; j--) c.lineTo(bx + 1.5 + j * L0 / 5, top + H0 - j * H0 * 0.12 + Math.sin(t * 4 * wv - j * 0.9 + i) * 2.4 * wv * (j / 5));
        c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(bx + 1.5, top + H0 * 0.42, L0 * 0.9, 2);
      }
      c.translate(-sx, 0);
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
          if (strip) { const [, sy] = cam.toS(0, strip.y); D.band(sy, strip.h * z, 0.55); }
          // janelas acesas da rua (pintadas ATRÁS dos lutadores, em draw): a noite é recortada nelas para o brilho passar
          if (this._winsOn > 0) for (const wv of this._wins) { const [sx, sy] = cam.toS(wv.x + (this._houseX || 0), wv.y); D.rect(sx, sy, wv.w * z, wv.h * z, 0.85 * this._winsOn); }
          if (lights) for (const p of lights) { const [sx, sy] = cam.toS(p.x, p.y - h * 0.12); if (p.look && p.look.angel && !p.dead) { D.hole(sx, sy - (h * 0.17 + (p.lift || 0)) * z, h * 0.56 * z, 0.9); continue; } D.hole(sx, sy, h * 0.3 * z, 0.62); }      // as asas de um anjo são a própria luz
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
  R.Arena = Arena; Arena.DRAPES = DRAPES; R.ARENA_THEMES = THEMES;
})(typeof window !== 'undefined' ? window : globalThis);
