(() => {
  const Dor = (globalThis.Dor ||= {});
  const { esc } = Dor.util;

  const CHAT_KEY = 'dorChatId';
  const LISTENING = 'Ouvindo…';
  const THINKING = 'Pensando…';
  const HISTORY_LIMIT = 5;
  const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g;

  const $ = (id) => Dor.ui.$(id);
  let chatId = null;
  let busy = false;
  let generation = 0;
  let ready = Promise.resolve();
  let liveBubble = null;

  async function loadChatId() {
    try { chatId = (await chrome.storage.local.get(CHAT_KEY))[CHAT_KEY] || null; } catch { chatId = null; }
  }

  function saveChatId(id) {
    chatId = id || null;
    try {
      if (chatId) chrome.storage.local.set({ [CHAT_KEY]: chatId });
      else chrome.storage.local.remove(CHAT_KEY);
    } catch {}
  }

  function linkify(text) {
    return esc(text).replace(URL_PATTERN, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }

  const hasAnswer = () => !!$('thread').querySelector('.ans:not(.err):not([aria-busy])');

  function scrollToEnd() {
    const body = $('body');
    body.scrollTop = body.scrollHeight;
  }

  function showThread() {
    Dor.ui.setView('chat');
    $('welcome').hidden = true;
    $('conv').hidden = false;
  }

  function addQuestion(text) {
    const bubble = document.createElement('p');
    bubble.className = 'me';
    bubble.textContent = text;
    $('thread').appendChild(bubble);
    return bubble;
  }

  function showLive(text) {
    if (!liveBubble?.isConnected) {
      showThread();
      liveBubble = addQuestion('');
      liveBubble.classList.add('live');
      liveBubble.setAttribute('aria-live', 'off');
    }
    liveBubble.textContent = text || LISTENING;
    liveBubble.scrollIntoView({ block: 'end' });
  }

  function endLive() {
    if (!liveBubble) return;
    liveBubble.remove();
    liveBubble = null;
    leaveEmptyThread();
  }

  function leaveEmptyThread() {
    if ($('thread').children.length) return;
    $('conv').hidden = true;
    $('welcome').hidden = false;
  }

  function append(element) {
    generation++;
    showThread();
    $('thread').appendChild(element);
    element.scrollIntoView({ block: 'end' });
  }

  function submit(question, { byVoice = false } = {}) {
    const text = (question || '').trim();
    if (!text) return;
    if (busy || !Dor.prefs.values.confirm) { ask(text); return; }
    Dor.confirm.start(text, byVoice);
  }

  function select(bubble, autoplay) {
    $('thread').querySelectorAll('.ans.cur').forEach((el) => el.classList.remove('cur'));
    bubble.classList.add('cur');
    $('conv').classList.remove('wait');
    try { Dor.player.load(bubble.dataset.text, autoplay); } catch (error) { console.error('[Dør] player', error); }
  }

  function fillAnswer(bubble, text) {
    bubble.removeAttribute('aria-busy');
    bubble.classList.remove('err');
    bubble.dataset.text = text;
    bubble.innerHTML = `${linkify(text)}<button class="say">Ouvir esta resposta</button>`;
    bubble.querySelector('.say').onclick = () => select(bubble, true);
  }

  function addAnswer(text) {
    const bubble = document.createElement('div');
    bubble.className = 'ans';
    if (text === undefined) {
      bubble.setAttribute('aria-busy', 'true');
      bubble.textContent = THINKING;
    } else {
      fillAnswer(bubble, text);
    }
    $('thread').appendChild(bubble);
    return bubble;
  }

  function failAnswer(bubble, message) {
    bubble.removeAttribute('aria-busy');
    bubble.classList.add('err');
    bubble.textContent = message;
  }

  function clearThread() {
    Dor.player.stop();
    $('thread').innerHTML = '';
    $('conv').classList.add('wait');
  }

  function setBusy(on) {
    busy = on;
    $('send').disabled = on;
    $('follow').setAttribute('aria-busy', String(on));
  }

  async function send(question) {
    try {
      return await Dor.api.chat({ search: question, chatId });
    } catch (error) {
      if (error.status !== 404 || !chatId) throw error;
      saveChatId(null);
      return Dor.api.chat({ search: question });
    }
  }

  async function ask(question) {
    const text = (question || '').trim();
    if (!text) return;
    if (busy) { Dor.ui.toast('Aguarde a resposta anterior.'); return; }
    setBusy(true);
    generation++;
    await ready;
    Dor.player.stop();
    showThread();
    $('ask').value = '';
    $('follow').value = '';
    addQuestion(text);
    const bubble = addAnswer();
    $('conv').classList.add('wait');
    scrollToEnd();
    try {
      const reply = await send(text);
      saveChatId(reply.chat_id);
      fillAnswer(bubble, reply.response);
      select(bubble, true);
    } catch (error) {
      failAnswer(bubble, error.message);
      if (hasAnswer()) $('conv').classList.remove('wait');
    } finally {
      setBusy(false);
      scrollToEnd();
      $('follow').focus();
    }
  }

  function render(messages) {
    clearThread();
    let last = null;
    for (const message of messages) {
      if (message.role === 'user') addQuestion(message.content);
      else last = addAnswer(message.content || '');
    }
    if (last) select(last, false);
  }

  async function open(id, { quiet = false } = {}) {
    if (busy) return false;
    const current = ++generation;
    try {
      const { messages } = await Dor.api.getChat(id);
      if (current !== generation) return false;
      Dor.confirm.close();
      saveChatId(id);
      showThread();
      render(messages);
      scrollToEnd();
      if (!quiet) Dor.ui.toast('Conversa retomada. Pode continuar perguntando.');
      return true;
    } catch (error) {
      if (current !== generation) return false;
      if (!quiet) Dor.ui.toast(error.message);
      if (error.status === 404) { saveChatId(null); refreshHistory(); }
      return false;
    }
  }

  async function refreshHistory() {
    const list = $('history-list');
    let chats = [];
    try { chats = await Dor.api.listChats(); } catch { chats = []; }
    list.innerHTML = '';
    for (const item of chats.slice(0, HISTORY_LIMIT)) {
      const button = document.createElement('button');
      button.className = 'hist';
      button.textContent = item.last_question;
      if (item.chat_id === chatId) button.setAttribute('aria-current', 'true');
      button.onclick = () => open(item.chat_id);
      list.appendChild(button);
    }
    $('history').hidden = !list.children.length;
  }

  function startNew() {
    if (busy) return;
    Dor.confirm.close();
    saveChatId(null);
    clearThread();
    $('conv').hidden = true;
    $('welcome').hidden = false;
    $('ask').value = '';
    $('ask').focus();
    refreshHistory();
    Dor.ui.toast('Nova conversa.');
  }

  function input() {
    return $('conv').hidden ? $('ask') : $('follow');
  }

  function copy() {
    const done = () => Dor.ui.toast('Resposta copiada.');
    const failed = () => Dor.ui.toast('Não foi possível copiar.');
    try { navigator.clipboard.writeText(Dor.player.text()).then(done, failed); } catch { failed(); }
  }

  function submitOnEnter(field) {
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!e.repeat) submit(field.value); }
      e.stopPropagation();
    });
  }

  async function restore() {
    await ready;
    if (chatId && await open(chatId, { quiet: true })) return;
    refreshHistory();
  }

  function init() {
    $('copy').onclick = copy;
    $('new-chat').onclick = startNew;
    $('send').onclick = () => submit($('follow').value);
    $('fab').addEventListener('click', () => { if (!$('welcome').hidden) refreshHistory(); });
    submitOnEnter($('ask'));
    submitOnEnter($('follow'));
    $('conv').classList.add('wait');
    ready = loadChatId();
    restore();
  }

  Dor.chat = { init, ask, submit, append, leaveEmptyThread, startNew, input, showLive, endLive };
})();
