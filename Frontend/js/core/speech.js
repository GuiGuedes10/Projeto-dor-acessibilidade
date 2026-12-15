(() => {
  const Dor = (globalThis.Dor ||= {});

  const MAX_CHARS = 180;
  const MIN_CHARS = 60;
  const RESTART_MS = 80;
  const START_TIMEOUT_MS = 6000;
  const SENTENCE_END = /[.!?;:…]\s|\n/g;

  let run = 0;
  let timer = null;
  let current = null;

  const available = () => !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function';

  function cutAt(text) {
    let cut = 0;
    for (const match of text.matchAll(SENTENCE_END)) cut = match.index + match[0].length;
    if (cut >= MIN_CHARS) return cut;
    const space = text.lastIndexOf(' ');
    return space > 0 ? space + 1 : text.length;
  }

  function split(text) {
    const parts = [];
    let start = 0;
    while (start < text.length) {
      const slice = text.slice(start, start + MAX_CHARS);
      const size = start + slice.length < text.length ? cutAt(slice) : slice.length;
      const piece = text.slice(start, start + size);
      if (piece.trim()) parts.push({ start, text: piece });
      start += size;
    }
    return parts;
  }

  function pickVoice() {
    const lang = (voice) => voice.lang.replace('_', '-').toLowerCase();
    const voices = window.speechSynthesis.getVoices().filter((voice) => lang(voice).startsWith('pt'));
    const brazilian = voices.filter((voice) => lang(voice) === 'pt-br');
    return brazilian.find((voice) => voice.localService) || brazilian[0] || voices[0] || null;
  }

  function cancel() {
    run++;
    clearTimeout(timer);
    current = null;
    try { window.speechSynthesis.cancel(); } catch {}
  }

  function speak(text, { rate = 1, onPart = () => {}, onEnd = () => {}, onError = () => {} } = {}) {
    const synth = window.speechSynthesis;
    const wasBusy = synth.speaking || synth.pending;
    cancel();
    const id = run;
    const parts = split(text);

    const fail = () => {
      if (id !== run) return;
      cancel();
      onError();
    };

    const next = (index) => {
      if (id !== run) return;
      if (index >= parts.length) { current = null; onEnd(); return; }
      const part = parts[index];
      const utterance = new window.SpeechSynthesisUtterance(part.text);
      const voice = pickVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = 'pt-BR';
      utterance.rate = rate;
      utterance.onstart = () => {
        if (id !== run) return;
        clearTimeout(timer);
        onPart(part.start);
      };
      utterance.onend = () => {
        if (id !== run) return;
        clearTimeout(timer);
        next(index + 1);
      };
      utterance.onerror = fail;
      current = utterance;
      timer = setTimeout(fail, START_TIMEOUT_MS);
      try { synth.speak(utterance); } catch { fail(); }
    };

    if (wasBusy) timer = setTimeout(() => next(0), RESTART_MS);
    else next(0);
  }

  Dor.speech = { available, speak, cancel, split };
})();
