/* Carrega só os arquivos puros (dados + regras) no Node, na mesma ordem do jogo. Usado por verify.js e bots.js. */
'use strict';
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..');
global.window = undefined; delete global.window;
const FILES = ['src/core/util.js', 'src/data/items.js', 'src/data/skills.js', 'src/data/world.js', 'src/data/rivals.js', 'src/data/tips.js', 'src/data/arcana.js', 'src/data/runes.js', 'src/data/trials.js',
  'src/game/itemrules.js', 'src/game/enchant.js', 'src/game/runes.js', 'src/game/cultures.js', 'src/game/trials.js', 'src/game/renown.js', 'src/game/rules.js', 'src/game/combat.js', 'src/game/ai.js', 'src/game/mind.js', 'src/game/arsenal.js', 'src/game/progression.js', 'src/game/night.js', 'src/game/lineage.js', 'src/game/forest.js', 'src/game/road.js', 'src/game/encounters.js', 'src/game/prowl.js', 'src/game/cave.js', 'src/game/journey.js', 'src/game/unlocks.js', 'src/game/worldmap.js', 'src/game/vitals.js', 'src/game/bank.js', 'src/game/mount.js', 'src/game/side.js', 'src/game/arena.js', 'src/game/regions.js', 'src/game/regionverbs.js', 'src/game/alchemy.js', 'src/game/sublineages.js', 'src/game/king.js', 'src/game/vigil.js', 'src/game/order.js', 'src/game/regiontools.js', 'src/game/wrath.js', 'src/game/heaven.js', 'src/game/grace.js', 'src/game/juramento.js', 'src/game/coliseum.js', 'src/game/ltz.js', 'src/game/signatures.js', 'src/data/cityquests.js', 'src/game/cityquests.js', 'src/game/builds.js'];
for (const f of FILES) { const code = fs.readFileSync(path.join(root, f), 'utf8'); (0, eval)(code); }
module.exports = globalThis.AoB;
