(() => {
  const Dor = (globalThis.Dor ||= {});
  const { tokens } = Dor.util;

  const TALK_LABEL = 'Toque para falar';
  const LISTENING_LABEL = 'Ouvindo… toque para parar';
  const UNSUPPORTED_LABEL = 'Voz disponível no Chrome e no Edge';
  const SILENCE_MS = 2000;
  const REPLY_SILENCE_MS = 900;
  const ERRORS = {
    'not-allowed': 'Permita o microfone para este site ou digite.',
    'service-not-allowed': 'O navegador bloqueou a voz neste site. Digite a pergunta.',
    'audio-capture': 'Nenhum microfone encontrado.',
    network: 'O reconhecimento de voz precisa de internet. Tente de novo ou digite.',
  };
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
    confirm: 'confirmacao|confirmar (?:a )?perguntas?|confirmar antes de enviar',
  };
  const ZOOM_IN = /^(?:aumenta|aumentar|aumente|amplia|ampliar|amplie)\b/;
  const ZOOM_OUT = /^(?:diminui|diminuir|diminua|reduz|reduzir|reduza)\b/;
  const READ = /^(?:ler|leia|le)(?: (?:a )?pagina)?$/;

  const $ = (id) => Dor.ui.$(id);
  const startsWithAny = (words, text) => new RegExp(`^(?:${words.join('|')})\\b`).test(text);
  const recognizer = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  let session = null;

  function setButton(on) {
    const label = on ? LISTENING_LABEL : TALK_LABEL;
    $('talk').classList.toggle('on', on);
    $('talk').setAttribute('aria-label', label);
    $('talk-l').textContent = label;
  }

  function showSpeech(text) {
    if (Dor.ui.view === 'chat') Dor.chat.showLive(text);
    else if (text) $('talk-l').textContent = text;
  }

  function transcript(results) {
    return [...results].map((result) => result[0].transcript.trim()).filter(Boolean).join(' ');
  }

  function finish() {
    clearTimeout(session?.timer);
    try { session?.recognition.stop(); } catch {}
  }

  function cancel() {
    if (!session) return;
    const { recognition, timer } = session;
    clearTimeout(timer);
    session = null;
    setButton(false);
    Dor.chat.endLive();
    try { recognition.abort(); } catch {}
  }

  function stop() {
    const { text, reply } = session;
    const inChat = Dor.ui.view === 'chat';
    cancel();
    if (reply || !text || !inChat) { Dor.ui.toast('Parei de ouvir.'); return; }
    const field = Dor.chat.input();
    field.value = text;
    field.focus();
    Dor.ui.toast('Parei de ouvir. O texto ficou no campo, sem enviar.');
  }

  function listen(onFinal, { reply = false } = {}) {
    const Recognition = recognizer();
    if (!Recognition) {
      Dor.ui.toast('Este navegador não reconhece fala. Use o Chrome ou o Edge, ou digite.');
      Dor.ui.focusView();
      return;
    }
    Dor.player.stop();
    if (Dor.reader.isReading()) Dor.reader.stop();

    const recognition = new Recognition();
    const active = { recognition, reply, text: '', error: '', timer: null };
    session = active;
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (e) => {
      if (session !== active) return;
      active.text = transcript(e.results);
      if (reply) $('talk-l').textContent = active.text || LISTENING_LABEL;
      else showSpeech(active.text);
      clearTimeout(active.timer);
      if (active.text) active.timer = setTimeout(finish, reply ? REPLY_SILENCE_MS : SILENCE_MS);
    };
    recognition.onerror = (e) => { active.error = e.error; };
    recognition.onend = () => {
      if (session !== active) return;
      clearTimeout(active.timer);
      session = null;
      setButton(false);
      Dor.chat.endLive();
      if (active.text) onFinal(active.text);
      else Dor.ui.toast(ERRORS[active.error] || 'Não ouvi. Tente de novo ou digite.');
    };

    setButton(true);
    if (!reply) showSpeech('');
    try { recognition.start(); } catch {
      cancel();
      Dor.ui.toast('Não foi possível ligar o microfone. Tente de novo.');
    }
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
    Dor.chat.submit(spoken, { byVoice: true });
  }

  function talk() {
    if (session) stop();
    else if (Dor.confirm.isActive() && Dor.ui.view === 'chat') Dor.confirm.listen();
    else listen(handleTalk);
  }

  function listenReply(onFinal) {
    if (!recognizer()) return;
    listen(onFinal, { reply: true });
  }

  function init() {
    $('talk').onclick = talk;
    $('close').addEventListener('click', () => {
      cancel();
      if (!Dor.ui.isOpen()) Dor.confirm.reject();
    });
    if (!recognizer()) $('talk-l').textContent = UNSUPPORTED_LABEL;
  }

  Dor.voice = { init, talk, cancel, listenReply };
})();
