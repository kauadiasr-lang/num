/* Inicialização. O título aparece assim que o núcleo carrega; as regras, dados e cenas do jogo
 * carregam por trás (AoB.gameReady) enquanto o jogador lê o menu. */
(function (g) {
  'use strict';
  const AoB = g.AoB, doc = g.document;

  // Ordem importa: dados puros → regras puras (rodam também no Node) → desenho → cenas.
  AoB.GAME_SCRIPTS = [
  ];

  function start() {
    AoB.Settings.load(); AoB.Input.init(); AoB.UI.init(); AoB.Engine.init(); AoB.Settings.apply();
    const pb = doc.getElementById('btn-pause'); pb.innerHTML = AoB.Icons.svg('pause', 20); pb.onclick = () => AoB.bus.emit('pause-request');
    AoB.bus.on('audio-unlocked', () => { AoB.Audio.loadAll(); });
    AoB.gameReady = AoB.loadScripts(AoB.GAME_SCRIPTS).then(() => { AoB.bus.emit('game-ready'); }).catch(e => { AoB.Engine.fail(e, 'carregamento do jogo'); throw e; });
    AoB.gameReady.catch(() => {});
    const fontsReady = doc.fonts && doc.fonts.ready ? Promise.race([doc.fonts.ready, new Promise(r => g.setTimeout(r, 1800))]) : Promise.resolve();
    fontsReady.then(() => AoB.Engine.go('title', {}, { instant: true })).then(() => {
      const b = doc.getElementById('boot'); b.classList.add('is-done'); g.setTimeout(() => b.remove(), 700);
      AoB.Audio.play('ui_loaded', { vol: 0.5 });
    });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
