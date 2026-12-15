(() => {
  const Dor = (globalThis.Dor ||= {});

  const KEY = 'reiaPrefs';
  const ZOOM = { min: 85, max: 175, step: 15 };
  const DEFAULTS = {
    zoom: 100, dark: false, contrast: false, font: false, space: false,
    noise: false, highlight: false, speed: 1, confirm: false, remember: true,
  };

  const prefs = {
    DEFAULTS,
    ZOOM,
    values: { ...DEFAULTS },

    async load() {
      try {
        const stored = await chrome.storage.local.get(KEY);
        if (stored[KEY]) this.values = { ...DEFAULTS, ...stored[KEY] };
      } catch {}
      this.values.zoom = Dor.util.clamp(this.values.zoom, ZOOM.min, ZOOM.max);
    },

    save() {
      if (!this.values.remember) return;
      try { chrome.storage.local.set({ [KEY]: this.values }); } catch {}
    },

    replace(next) {
      this.values = { ...DEFAULTS, ...next };
    },

    forget() {
      try { chrome.storage.local.remove(KEY); } catch {}
      this.values.remember = false;
    },

    watch(onChange) {
      try {
        chrome.storage.onChanged.addListener((changes) => {
          const next = changes[KEY]?.newValue;
          if (!next) return;
          this.values = { ...DEFAULTS, ...next };
          onChange();
        });
      } catch {}
    },
  };

  Dor.prefs = prefs;
})();
