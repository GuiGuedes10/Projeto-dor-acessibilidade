(() => {
  const Dor = (globalThis.Dor ||= {});

  const PANEL_WIDTH = 380;
  const TITLES = { chat: 'Assistente de voz', set: 'Configurações' };
  let root = null;
  let pageStyle = null;
  let toastTimer = null;

  const $ = (id) => root.getElementById(id);

  async function mount() {
    const load = (path) => fetch(chrome.runtime.getURL(path)).then((r) => r.text());
    const [html, css] = await Promise.all([load('ui/panel.html'), load('ui/panel.css')]);
    const host = document.createElement('div');
    host.setAttribute('data-reia', '');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset:0;pointer-events:none';
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${css}</style>${html}`;
    root.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = Dor.icons[el.dataset.icon]; });
    document.documentElement.appendChild(host);
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  function setView(view) {
    ui.view = view;
    $('v-chat').hidden = view !== 'chat';
    $('v-set').hidden = view !== 'set';
    $('title').textContent = TITLES[view];
    $('settings-btn').hidden = view === 'set';
    $('settings-btn').setAttribute('aria-expanded', String(view === 'set'));
    $('close').setAttribute('aria-label', view === 'set' ? 'Fechar configurações' : 'Fechar o assistente');
    $('dock-hint').hidden = view !== 'set';
  }

  function focusView() {
    if (ui.view === 'set') $('z-').focus();
    else if ($('conv').hidden) $('ask').focus();
    else $('follow').focus();
  }

  function squeezePage(on) {
    if (!pageStyle) {
      pageStyle = document.createElement('style');
      pageStyle.id = 'reia-squeeze';
      (document.head || document.documentElement).appendChild(pageStyle);
    }
    const fits = on && window.innerWidth >= PANEL_WIDTH * 2;
    pageStyle.textContent = 'html{transition:margin-right .26s ease !important}'
      + (fits ? `html{margin-right:${PANEL_WIDTH}px !important;width:auto !important;min-width:0 !important}` : '');
  }

  const isOpen = () => $('panel').classList.contains('open');

  function open(state) {
    const next = state ?? !isOpen();
    $('panel').classList.toggle('open', next);
    $('panel').setAttribute('aria-hidden', String(!next));
    $('fab').setAttribute('aria-expanded', String(next));
    $('fab').hidden = next;
    squeezePage(next);
    if (next) setTimeout(focusView, 170);
    else $('fab').focus();
  }

  function init() {
    $('fab').onclick = () => open();
    $('settings-btn').onclick = () => { setView('set'); setTimeout(focusView, 30); };
    $('close').onclick = () => {
      if (ui.view === 'set') { setView('chat'); setTimeout(focusView, 30); }
      else open(false);
    };
    window.addEventListener('resize', () => { if (isOpen()) squeezePage(true); });
    setView('chat');
  }

  const ui = { view: 'chat', $, mount, init, toast, setView, focusView, open, isOpen };
  Dor.ui = ui;
})();
