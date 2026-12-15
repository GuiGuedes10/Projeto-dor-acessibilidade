(() => {
  const Dor = (globalThis.Dor ||= {});
  const { clamp } = Dor.util;

  const TOGGLES = [
    { key: 'dark', label: 'Escuro', css: 'dark' },
    { key: 'contrast', label: 'Contraste', css: 'hc' },
    { key: 'font', label: 'Fonte', css: 'font' },
    { key: 'space', label: 'Espaço', css: 'space' },
    { key: 'noise', label: 'Menos ruído', css: 'noise' },
    { key: 'highlight', label: 'Destacar', css: 'hl' },
    { key: 'confirm', label: 'Ouvir e confirmar antes de enviar', css: 'confirms', wide: true },
  ];
  const SPEEDS = [0.75, 1, 1.5];
  const PRESETS = {
    padrao: {},
    'baixa-visao': { zoom: 145, contrast: true, font: true, highlight: true },
    audio: { noise: true },
  };

  const $ = (id) => Dor.ui.$(id);
  const values = () => Dor.prefs.values;

  function applyToPanel() {
    const p = values();
    for (const { key, css } of TOGGLES) $('panel').classList.toggle(css, !!p[key]);
    const zoom = p.zoom === 100 ? '' : String(p.zoom / 100);
    ['hd', 'body', 'dock'].forEach((id) => { $(id).style.zoom = zoom; });
  }

  function reflect() {
    const p = values();
    $('z-val').textContent = `${p.zoom}%`;
    TOGGLES.forEach(({ key }) => $(`t-${key}`).setAttribute('aria-pressed', String(!!p[key])));
    $('speeds').querySelectorAll('.spd').forEach((b) => {
      b.setAttribute('aria-pressed', String(Math.abs(p.speed - Number(b.dataset.speed)) < 0.01));
    });
    $('persist').textContent = p.remember
      ? 'Preferências salvas neste navegador.'
      : 'Memória desligada — valem só nesta visita.';
    Dor.player.render();
  }

  function refresh() {
    applyToPanel();
    reflect();
  }

  function set(key, value) {
    Dor.prefs.values[key] = value;
    refresh();
    Dor.prefs.save();
  }

  function zoomBy(direction) {
    const { min, max, step } = Dor.prefs.ZOOM;
    set('zoom', clamp(values().zoom + direction * step, min, max));
  }

  function usePreset(name) {
    const { remember, confirm } = values();
    Dor.prefs.replace({ ...PRESETS[name], remember, ...(name === 'padrao' ? {} : { confirm }) });
    refresh();
    Dor.prefs.save();
  }

  function buildToggles() {
    const grid = $('grid');
    for (const { key, label, wide } of TOGGLES) {
      const button = document.createElement('button');
      button.className = wide ? 'tog wide' : 'tog';
      button.id = `t-${key}`;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', label);
      button.innerHTML = `<span class="g">${Dor.icons[key]}</span><span class="l">${label}</span>`;
      button.onclick = () => set(key, !values()[key]);
      grid.appendChild(button);
    }
  }

  function buildSpeeds() {
    const list = $('speeds');
    for (const speed of SPEEDS) {
      const button = document.createElement('button');
      button.className = 'spd';
      button.dataset.speed = String(speed);
      button.textContent = `${String(speed).replace('.', ',')}x`;
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => { set('speed', speed); Dor.player.restartIfPlaying(); };
      list.appendChild(button);
    }
  }

  function init() {
    buildToggles();
    buildSpeeds();
    $('z-').onclick = () => zoomBy(-1);
    $('z+').onclick = () => zoomBy(1);
    Dor.ui.$('panel').querySelectorAll('.chip').forEach((chip) => {
      chip.onclick = () => {
        usePreset(chip.dataset.preset);
        Dor.ui.toast(`Perfil: ${chip.querySelector('b').textContent}`);
        if (chip.dataset.preset === 'audio') setTimeout(Dor.reader.read, 250);
      };
    });
    $('reset').onclick = () => { usePreset('padrao'); Dor.ui.toast('Restaurado.'); };
    $('forget').onclick = () => { Dor.prefs.forget(); refresh(); Dor.ui.toast('Preferências esquecidas.'); };
  }

  Dor.settings = { TOGGLES, init, refresh, set, zoomBy };
})();
