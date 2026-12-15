(() => {
  const Dor = (globalThis.Dor ||= {});
  const { clamp } = Dor.util;

  const CHARS_PER_SECOND = 14;
  const WAVE_BARS = 40;
  const SKIP_SECONDS = 10;
  const TICK_MS = 200;

  const $ = (id) => Dor.ui.$(id);
  const state = { text: '', frac: 0, base: 0, startedAt: 0, playing: false, plays: 0, timer: null };

  const duration = () => Math.max(1, state.text.length / (CHARS_PER_SECOND * Dor.prefs.values.speed));
  const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  function buildWave() {
    let hash = 2166136261;
    for (const c of state.text) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
    let html = '';
    for (let i = 0; i < WAVE_BARS; i++) {
      hash = (Math.imul(hash, 1103515245) + 12345) >>> 0;
      html += `<i style="height:${30 + (hash % 70)}%"></i>`;
    }
    $('wave').innerHTML = html;
  }

  function render() {
    if (!state.text) return;
    const total = duration();
    const progress = clamp(state.frac, 0, 1);
    $('time').textContent = `${clock(progress * total)} / ${clock(total)}`;
    $('bar').style.width = `${(progress * 100).toFixed(1)}%`;
    const bars = $('wave').children;
    for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i < Math.round(progress * bars.length));
    $('play').innerHTML = state.playing ? Dor.icons.pause : Dor.icons.play;
    $('play').setAttribute('aria-label', state.playing ? 'Pausar resposta' : 'Ouvir resposta');
    $('plays').textContent = state.plays
      ? `Reproduzida ${state.plays} ${state.plays === 1 ? 'vez' : 'vezes'} nesta conversa.`
      : '';
  }

  function tick() {
    state.frac = Math.min(0.99, state.base + (performance.now() - state.startedAt) / 1000 / duration());
    render();
  }

  function finish(completed) {
    clearInterval(state.timer);
    state.playing = false;
    if (completed) state.frac = 1;
    render();
  }

  function stop() {
    clearInterval(state.timer);
    if (state.playing) Dor.speech.cancel();
    state.playing = false;
    render();
  }

  function startIndex(frac) {
    let i = Math.floor(clamp(frac, 0, 1) * state.text.length);
    if (i >= state.text.length) return 0;
    if (i > 0) {
      const space = state.text.lastIndexOf(' ', i);
      i = space > 0 ? space + 1 : 0;
    }
    return i;
  }

  function playFrom(frac, counted) {
    if (!Dor.speech.available()) { Dor.ui.toast('Leitura em voz indisponível neste navegador.'); return; }
    if (Dor.reader.isReading()) Dor.reader.stop();
    stop();
    const i = startIndex(frac);
    state.base = state.frac = i / state.text.length;
    if (counted) state.plays++;
    state.playing = true;
    Dor.speech.speak(state.text.slice(i), {
      rate: Dor.prefs.values.speed,
      onPart: (start) => {
        clearInterval(state.timer);
        state.base = (i + start) / state.text.length;
        state.startedAt = performance.now();
        state.timer = setInterval(tick, TICK_MS);
      },
      onEnd: () => finish(true),
      onError: () => {
        finish(false);
        Dor.ui.toast('O áudio não tocou. Toque em Ouvir novamente.');
      },
    });
    render();
  }

  function load(text, autoplay = true) {
    stop();
    Object.assign(state, { text, frac: 0, plays: 0 });
    buildWave();
    if (autoplay) playFrom(0, true);
    else render();
  }

  function toggle() {
    if (state.playing) { stop(); return; }
    const fromStart = state.frac <= 0 || state.frac >= 1;
    playFrom(state.frac >= 1 ? 0 : state.frac, fromStart);
  }

  function skip(seconds) {
    const next = state.frac + seconds / duration();
    if (next >= 1) { stop(); state.frac = 1; render(); return; }
    playFrom(Math.max(0, next), false);
  }

  function restartIfPlaying() {
    if (state.playing) playFrom(state.frac, false);
  }

  function init() {
    $('play').onclick = toggle;
    $('again').onclick = () => playFrom(0, true);
    $('back10').onclick = () => skip(-SKIP_SECONDS);
    $('fwd10').onclick = () => skip(SKIP_SECONDS);
  }

  Dor.player = { init, load, stop, render, restartIfPlaying, text: () => state.text };
})();
