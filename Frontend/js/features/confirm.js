(() => {
  const Dor = (globalThis.Dor ||= {});
  const { tokens } = Dor.util;

  const YES = /^(?:sim|envia|enviar|envie|pode|manda|mandar|mande|isso|confirma|confirmo|confirmar|ok|certo|claro|quero)\b/;
  const NO = /^(?:nao|cancela|cancelar|cancele|corrigir|corrige|errado|errada|apaga|apagar)\b/;
  const MAX_TRIES = 2;

  let pending = null;

  const isActive = () => !!pending;

  function say(text, then) {
    const current = pending;
    const done = () => { if (pending === current) then?.(); };
    if (Dor.speech.available()) Dor.speech.speak(text, { rate: Dor.prefs.values.speed, onEnd: done, onError: done });
    else done();
  }

  function close() {
    if (!pending) return null;
    const { text, box } = pending;
    pending = null;
    Dor.speech.cancel();
    Dor.voice.cancel();
    box.remove();
    Dor.chat.leaveEmptyThread();
    return text;
  }

  function accept() {
    const text = close();
    if (text) Dor.chat.ask(text);
  }

  function reject() {
    const text = close();
    if (!text) return;
    const field = Dor.chat.input();
    field.value = text;
    if (Dor.ui.isOpen()) field.focus();
    Dor.ui.toast('Não enviei. A pergunta está no campo para corrigir.');
  }

  function answer(spoken) {
    const reply = tokens(spoken).join(' ');
    if (NO.test(reply)) { reject(); return; }
    if (YES.test(reply)) { accept(); return; }
    pending.tries++;
    if (pending.tries < MAX_TRIES) say('Não entendi. Diga sim ou não.', listen);
    else say('Não entendi. Use os botões Enviar ou Corrigir.');
  }

  function listen() {
    Dor.speech.cancel();
    Dor.voice.listenReply(answer);
  }

  function addButton(parent, label, className, onClick) {
    const button = document.createElement('button');
    button.textContent = label;
    button.className = className;
    button.onclick = onClick;
    parent.appendChild(button);
    return button;
  }

  function build(text) {
    const box = document.createElement('div');
    box.className = 'confirm';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Confirmar pergunta');
    box.setAttribute('aria-live', 'off');
    const question = document.createElement('p');
    question.className = 'confirm-q';
    question.textContent = text;
    const prompt = document.createElement('p');
    prompt.textContent = 'Deseja enviar?';
    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    const yes = addButton(actions, 'Enviar', 'yes', accept);
    addButton(actions, 'Corrigir', 'no', reject);
    box.append(question, prompt, actions);
    box.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); });
    return { box, yes };
  }

  function start(text, byVoice) {
    close();
    Dor.player.stop();
    if (Dor.reader.isReading()) Dor.reader.stop();
    const { box, yes } = build(text);
    pending = { text, box, tries: 0 };
    Dor.chat.input().value = '';
    Dor.chat.append(box);
    yes.focus();
    say(`Sua pergunta é: ${text}. Deseja enviar?`, byVoice ? listen : undefined);
  }

  Dor.confirm = { start, listen, close, reject, isActive };
})();
