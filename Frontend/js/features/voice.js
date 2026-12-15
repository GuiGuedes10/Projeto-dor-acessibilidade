(() => {
  const Dor = (globalThis.Dor ||= {});
  const { tokens } = Dor.util;

  const TALK_LABEL = 'Toque para falar';
  const LISTENING_LABEL = 'Ouvindo…';
  const MAX_COMMAND_WORDS = 6;
  const ON_VERBS = ['liga', 'ligar', 'ligue', 'ativa', 'ativar', 'ative'];
  const OFF_VERBS = ['desliga', 'desligar', 'desligue', 'desativa', 'desativar', 'desative'];
  const LEADING = `(?:(?:${[...ON_VERBS, ...OFF_VERBS, 'usar', 'use', 'modo', 'o', 'a'].join('|')})\\s+)*`;
  const TOGGLE_WORDS = {
    dark: 'escuro',
    contrast: 'contraste',
    font: 'fonte(?: legivel)?',
    space: 'espaco|espacamento',
    noise: 'menos ruido',
    highlight: 'destacar|destaque',
  };
  const ZOOM_IN = /^(?:aumenta|aumentar|aumente|amplia|ampliar|amplie)\b/;
  const ZOOM_OUT = /^(?:diminui|diminuir|diminua|reduz|reduzir|reduza)\b/;
  const READ = /^(?:ler|leia|le)(?: (?:a )?pagina)?$/;

  const $ = (id) => Dor.ui.$(id);
  const startsWithAny = (words, text) => new RegExp(`^(?:${words.join('|')})\\b`).test(text);
  let recognition = null;
  let listening = false;

  function listen(onFinal) {
    const button = $('talk');
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      Dor.ui.toast('Voz indisponível neste navegador. Digite abaixo.');
      Dor.ui.focusView();
      return;
    }
    if (listening) { try { recognition.stop(); } catch {} return; }

    const field = Dor.ui.view === 'chat' ? Dor.chat.input() : null;
    const done = () => {
      listening = false;
      button.classList.remove('on');
      $('talk-l').textContent = TALK_LABEL;
    };

    recognition = new Recognition();
    recognition.lang = 'pt-BR';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e) => {
      const result = e.results[e.results.length - 1];
      const text = result[0].transcript;
      if (field) field.value = text;
      if (result.isFinal) onFinal(text);
    };
    recognition.onerror = (e) => Dor.ui.toast(e.error === 'not-allowed'
      ? 'Permita o microfone para este site ou digite.'
      : 'Não ouvi. Tente de novo ou digite.');
    recognition.onend = done;

    listening = true;
    button.classList.add('on');
    $('talk-l').textContent = LISTENING_LABEL;
    try { recognition.start(); } catch { done(); }
  }

  function toggleCommand(text) {
    for (const { key, label } of Dor.settings.TOGGLES) {
      if (!new RegExp(`^${LEADING}(?:${TOGGLE_WORDS[key]})$`).test(text)) continue;
      const value = startsWithAny(OFF_VERBS, text) ? false
        : startsWithAny(ON_VERBS, text) ? true
          : !Dor.prefs.values[key];
      Dor.settings.set(key, value);
      Dor.ui.toast(`${label}: ${value ? 'ligado' : 'desligado'}.`);
      return true;
    }
    return false;
  }

  function command(spoken) {
    const text = tokens(spoken).join(' ');
    if (!text || text.split(' ').length > MAX_COMMAND_WORDS) return false;
    if (toggleCommand(text)) return true;
    if (ZOOM_IN.test(text) || ZOOM_OUT.test(text)) {
      Dor.settings.zoomBy(ZOOM_IN.test(text) ? 1 : -1);
      Dor.ui.toast(`Texto em ${Dor.prefs.values.zoom}%.`);
      return true;
    }
    if (READ.test(text)) { Dor.reader.read(); return true; }
    return false;
  }

  function handleTalk(spoken) {
    if (command(spoken)) return;
    Dor.chat.input().value = spoken;
    Dor.chat.ask(spoken);
  }

  function talk() {
    listen(handleTalk);
  }

  function init() {
    $('talk').onclick = talk;
  }

  Dor.voice = { init, talk };
})();
