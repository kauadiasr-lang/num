/* Inicialização. O título aparece assim que o núcleo carrega; as regras, dados e cenas do jogo
 * carregam por trás (AoB.gameReady) enquanto o jogador lê o menu. */
(function (g) {
  'use strict';
  const AoB = g.AoB, doc = g.document;

  // Ordem importa: dados puros → regras puras (rodam também no Node) → desenho → cenas.
  AoB.GAME_SCRIPTS = [
    'src/data/items.js', 'src/data/skills.js', 'src/data/world.js', 'src/data/rivals.js', 'src/data/tips.js', 'src/data/arcana.js', 'src/data/runes.js', 'src/data/trials.js',
    'src/game/itemrules.js', 'src/game/enchant.js', 'src/game/runes.js', 'src/game/cultures.js', 'src/game/trials.js', 'src/game/renown.js', 'src/game/rules.js', 'src/game/combat.js', 'src/game/ai.js', 'src/game/mind.js', 'src/game/arsenal.js', 'src/game/progression.js', 'src/game/night.js', 'src/game/lineage.js', 'src/game/forest.js', 'src/game/road.js', 'src/game/encounters.js', 'src/game/prowl.js', 'src/game/cave.js', 'src/game/journey.js', 'src/game/unlocks.js', 'src/game/worldmap.js', 'src/game/vitals.js', 'src/game/bank.js', 'src/game/mount.js', 'src/game/side.js', 'src/game/arena.js', 'src/game/regions.js', 'src/game/regionverbs.js', 'src/game/alchemy.js', 'src/game/sublineages.js', 'src/game/king.js', 'src/game/vigil.js', 'src/game/order.js', 'src/game/regiontools.js', 'src/game/wrath.js', 'src/game/heaven.js', 'src/game/grace.js', 'src/game/juramento.js', 'src/game/coliseum.js', 'src/game/ltz.js', 'src/game/signatures.js', 'src/data/cityquests.js', 'src/game/cityquests.js', 'src/game/builds.js',
    'src/render/gladiator.js', 'assets/art/body-meta.js', 'src/render/body.js', 'src/render/regal.js', 'src/render/hair.js', 'src/render/weapons.js', 'src/render/lights.js', 'src/render/fx.js', 'src/render/potions.js', 'src/render/sky.js', 'src/render/arena.js', 'src/render/angelart.js', 'src/render/vigil.js', 'src/render/angels.js', 'src/render/heaven.js', 'src/render/skycity.js', 'src/render/ltzarena.js', 'src/render/skyarms.js', 'src/render/order.js',
    'src/ui/result.js', 'src/scenes/angelfight.js', 'src/scenes/ltzfight.js', 'src/scenes/combat.js',
    // praça e criação: sem estes o "Novo jogo" caía em "Cena inexistente: creation" (os arquivos existiam, mas não eram carregados)
    'src/ui/panels.js', 'src/ui/rest.js', 'src/ui/stable.js', 'src/ui/side.js', 'src/ui/unlocks.js', 'src/ui/runes.js', 'src/ui/inventory.js', 'src/ui/guide.js', 'src/ui/mind.js', 'src/ui/sheet.js', 'src/ui/lineage.js', 'src/ui/order.js', 'src/scenes/creation.js', 'src/render/plaza.js', 'src/scenes/ronda.js', 'src/scenes/plaza.js', 'src/render/forest.js', 'src/scenes/forest.js', 'src/render/fauna.js', 'src/render/road.js', 'src/render/mount.js', 'src/scenes/ride.js', 'src/render/encprops.js', 'src/scenes/encounters.js', 'src/scenes/prowl.js', 'src/scenes/journey.js', 'src/scenes/unlock.js', 'src/scenes/road.js', 'src/render/cave.js', 'src/render/cavekinds.js', 'src/render/seals.js', 'src/scenes/cave.js', 'src/render/worldmap.js', 'src/ui/worldmap.js',
    // subregiões (src/game/regions.js): o desenho, as janelas de cada lugar e a cena andável
    'src/ui/dawn.js', 'src/ui/skycity.js',
    'src/render/region.js', 'src/render/regionscape.js', 'src/render/mosteiro.js', 'src/render/mascaras.js', 'src/ui/regions.js', 'src/ui/juramento.js', 'src/ui/alchemy.js', 'src/ui/cityquests.js', 'src/scenes/region.js', 'src/scenes/heaven.js', 'src/scenes/skycity.js',
  ];

  /** Atalho de QA (só com ?qa=1): ?qa=1&go=combat&style=predador&level=4&foe=marcus[&time=22&weather=rain&weapon=w_sword_2&ench=fogo&alt=w_xbow_2] abre uma luta direto, sem passar pela criação. */
  function qaStart() {
    const q = new URLSearchParams(g.location.search), go = q.get('go'); if (!AoB.qa || !go) return;
    AoB.gameReady.then(() => {
      const G = AoB.Game, D = AoB.Data, style = q.get('style') || 'colosso', lvl = Math.max(1, Math.min(30, +q.get('level') || 1));
      const origin = { colosso: 'orc', danca: 'humano', muralha: 'anao', predador: 'elfo' }[style] || 'humano';
      const st = G.newHero({ name: q.get('name') || 'Teste', origin, styleId: style, alloc: { for: 2, agi: 2, int: 0, def: 2, pre: 1, sor: 1 }, seed: +q.get('seed') || 7 });
      if (q.get('time')) st.world.time = Math.max(0, Math.min(23.9, +q.get('time') || 0));            // &time=22&weather=rain: luta à noite na chuva
      if (q.get('weather')) st.world.weather = q.get('weather');
      if (lvl > 1) { st.hero.level = lvl; st.hero.attrs = G.statsFromProfile({ for: 3, agi: 3, int: 0, def: 3, pre: 3, sor: 1 }, lvl, origin); st.hero.stylePoints = lvl; }
      if (q.get('weapon') && D.item(q.get('weapon'))) st.hero.equipment.weapon = q.get('weapon');           // &weapon=w_sword_2
      if (q.get('ench') && D.enchants[q.get('ench')]) st.hero.enchants[st.hero.equipment.weapon] = q.get('ench');   // &ench=fogo
      if (q.get('alt') && D.altOk(D.item(q.get('alt')))) st.hero.equipment.alt = q.get('alt');                // &alt=w_xbow_2 (arma secundária)
      if (go === 'combat') {
        const foe = D.rivals[q.get('foe') || 'marcus'] || D.rivals[D.rivalOrder[0]];
        AoB.Engine.go('combat', { state: st, foe, slot: 1, assist: q.get('assist') === '1' }, { instant: true });
      }
    });
  }

  function start() {
    AoB.Settings.load(); AoB.Input.init(); AoB.UI.init(); AoB.Engine.init(); AoB.Settings.apply();
    const pb = doc.getElementById('btn-pause'); pb.innerHTML = AoB.Icons.svg('pause', 20); pb.onclick = () => AoB.bus.emit('pause-request');
    AoB.bus.on('audio-unlocked', () => { AoB.Audio.loadAll(); });
    AoB.gameReady = AoB.loadScripts(AoB.GAME_SCRIPTS).then(() => AoB.Render.Body.load()).then(() => { AoB.bus.emit('game-ready'); }).catch(e => { AoB.Engine.fail(e, 'carregamento do jogo'); throw e; });
    AoB.gameReady.catch(() => {}); qaStart();
    const fontsReady = doc.fonts && doc.fonts.ready ? Promise.race([doc.fonts.ready, new Promise(r => g.setTimeout(r, 1800))]) : Promise.resolve();
    fontsReady.then(() => AoB.Engine.go('title', {}, { instant: true })).then(() => {
      const b = doc.getElementById('boot'); b.classList.add('is-done'); g.setTimeout(() => b.remove(), 700);
      AoB.Audio.play('ui_loaded', { vol: 0.5 });
    });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
