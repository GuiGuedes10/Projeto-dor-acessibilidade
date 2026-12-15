(() => {
  const Dor = globalThis.Dor;
  if (!Dor || Dor.started) return;
  Dor.started = true;

  const MODULES = ['ui', 'settings', 'reader', 'player', 'chat', 'voice'];

  function bindKeys() {
    Dor.ui.$('panel').addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      Dor.voice.cancel();
      Dor.confirm.reject();
      Dor.ui.open(false);
    });
    window.addEventListener('keydown', (e) => {
      if (!e.altKey || e.key.toLowerCase() !== 'v') return;
      e.preventDefault();
      Dor.ui.open(true);
      Dor.voice.talk();
    });
  }

  async function start() {
    await Dor.ui.mount();
    await Dor.prefs.load();
    MODULES.forEach((name) => {
      try { Dor[name].init(); } catch (error) { console.error(`[Dør] ${name}`, error); }
    });
    Dor.settings.refresh();
    Dor.prefs.watch(Dor.settings.refresh);
    bindKeys();
  }

  start().catch((error) => console.error('[Dør]', error));
})();
