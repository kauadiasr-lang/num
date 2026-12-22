/* Músicas gravadas por cena (todas CC0, OpenGameArt — autores, páginas e cortes em AUDIO.md). Gerado por tools/music/build.py.
 * Cada cena tem uma ou mais variantes (rodízio, uma por vez). loop: [início, fim] do laço em segundos dentro do arquivo — os arquivos têm
 * 0,5 s de folga dos dois lados (cópia do fim antes, do começo depois) para a emenda nunca cair no atraso do codificador MP3. once: vinheta. */
(function (g) {
  'use strict';
  g.AoB.MusicManifest = {
    base: 'assets/audio/music/',
    tracks: {
      title: [{ f: 'title_legend.mp3', loop: [0.5, 69.95703] }],  // título: A Legend Will Rise (orquestra)
      combat: [{ f: 'battle_cynic.mp3', loop: [0.5, 53.11227] }, { f: 'battle_pursuit.mp3', loop: [0.5, 108.46] }, { f: 'battle_qazi.mp3', loop: [0.5, 69.83331] }],  // arena: rodízio de três temas de batalha orquestrais
      boss: [{ f: 'boss_junkala.mp3', loop: [0.5, 123.88859] }],  // campeão: Epic Boss Battle
      boss_heart: [{ f: 'boss_heart_evil.mp3', loop: [0.5, 68.35048] }],  // Coração corrompido da floresta
      combat_street: [{ f: 'street_nightmares.mp3', loop: [0.5, 41.29] }],  // vampiro na rua, à noite (coro e orquestra)
      combat_crypt: [{ f: 'crypt_dramatic.mp3', loop: [0.5, 39.87469] }],  // cripta do Ritual de Sangue (tambores e violino)
      combat_temple: [{ f: 'temple_endgame.mp3', loop: [0.5, 91.70785] }],  // templo da Vigília (vozes femininas e trompas)
      combat_forest: [{ f: 'wild_swordfight.mp3', loop: [0.5, 57.07143] }, { f: 'wild_war.mp3', loop: [0.5, 57.25] }],  // luta na mata
      hub_porto: [{ f: 'porto_market.mp3', loop: [0.5, 65.37429] }, { f: 'porto_minstrel.mp3', loop: [0.5, 56.76771] }],  // Porto Helênico de dia: feira e dança de menestrel
      hub_gorkhal: [{ f: 'gorkhal_orcs.mp3', loop: [0.5, 60.8471] }, { f: 'gorkhal_tribal.mp3', loop: [0.5, 48.5] }],  // Gorkhal de dia: marcha órquica e tambores tribais
      hub_sylvaneth: [{ f: 'sylvaneth_whisper.mp3', loop: [0.5, 82.74571] }, { f: 'sylvaneth_forest.mp3', loop: [0.5, 70.18587] }],  // Sylvaneth de dia: sussurro da floresta e orquestra suave
      hub_kharzum: [{ f: 'kharzum_feast.mp3', loop: [0.5, 81.20966] }, { f: 'kharzum_shore.mp3', loop: [0.5, 49.84884] }],  // Kharzum de dia: banquete do rei e salão nórdico
      hub_day: [{ f: 'porto_market.mp3', loop: [0.5, 65.37429] }],  // praça de dia (reserva)
      hub_night: [{ f: 'night_bard.mp3', loop: [0.5, 58.18986] }, { f: 'night_inn.mp3', loop: [0.5, 50.41138] }],  // praça à noite: conto do bardo e a velha taverna
      forest_day: [{ f: 'forest_peace.mp3', loop: [0.5, 63.56937] }, { f: 'forest_explore.mp3', loop: [0.5, 79.04] }],  // Floresta Ancestral de dia
      forest_night: [{ f: 'forest_dark.mp3', loop: [0.5, 93.52186] }],  // Floresta Ancestral à noite
      // estrada a pé: cada terra toca uma das músicas da cidade dela (troca na divisa, com o cruzamento de ~1,6 s do tocador); os Campos
      // do Meio tocam a mata calma; à noite, a música tensa da floresta em toda estrada. São as mesmas faixas CC0 acima, reaproveitadas
      // com os mesmos pontos de laço: nenhum arquivo novo (a estrada ainda não tem trilha própria).
      road_costa: [{ f: 'porto_minstrel.mp3', loop: [0.5, 56.76771] }],
      road_campos: [{ f: 'forest_peace.mp3', loop: [0.5, 63.56937] }, { f: 'forest_explore.mp3', loop: [0.5, 79.04] }],
      road_ermo: [{ f: 'gorkhal_tribal.mp3', loop: [0.5, 48.5] }],
      road_bosque: [{ f: 'sylvaneth_whisper.mp3', loop: [0.5, 82.74571] }],
      road_serra: [{ f: 'kharzum_shore.mp3', loop: [0.5, 49.84884] }],
      road_night: [{ f: 'forest_dark.mp3', loop: [0.5, 93.52186] }],
      victory: [{ f: 'sting_victory.mp3', once: true }],  // vinheta de vitória (uma vez)
      defeat: [{ f: 'sting_defeat.mp3', once: true }],  // vinheta de derrota (uma vez)
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
