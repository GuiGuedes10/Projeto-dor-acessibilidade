(() => {
  const Dor = (globalThis.Dor ||= {});

  const norm = (text) => (text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tokens = (text) => norm(text).match(/[a-z0-9]+/g) || [];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (text) => (text || '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

  Dor.util = { norm, tokens, clamp, esc };
})();
