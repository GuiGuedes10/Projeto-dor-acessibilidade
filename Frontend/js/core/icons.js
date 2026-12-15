(() => {
  const Dor = (globalThis.Dor ||= {});

  const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;

  Dor.icons = {
    mic: svg('<rect x="8.4" y="2.5" width="7.2" height="12.5" rx="3.6" fill="currentColor"/><path d="M12 15.5v4.6M7.6 20.4h8.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
    play: svg('<path d="M8.5 5.5v13l10-6.5z" fill="currentColor"/>'),
    pause: svg('<rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/>'),
    dark: svg('<circle cx="12" cy="12" r="9.5" fill="currentColor"/>'),
    contrast: svg('<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="4.6"/>'),
    font: '<span class="aa">Aa</span>',
    space: svg('<rect x="3.5" y="3.5" width="17" height="4" fill="currentColor"/><rect x="3.5" y="10" width="17" height="4" fill="currentColor"/><rect x="3.5" y="16.5" width="17" height="4" fill="currentColor"/>'),
    noise: svg('<rect x="3" y="3" width="18" height="18" rx="3.5" fill="currentColor"/><path d="M7.5 16.5 16.5 7.5" style="stroke:var(--cut)" stroke-width="2.4" stroke-linecap="round" fill="none"/>'),
    confirm: svg('<path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    highlight: svg('<rect x="3.5" y="3" width="17" height="12.5" rx="3" fill="currentColor"/><rect x="5.5" y="17.5" width="13" height="3.5" fill="currentColor"/>'),
  };
})();
