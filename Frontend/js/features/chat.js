(() => {
  const Dor = (globalThis.Dor ||= {});
  const { esc } = Dor.util;

  const CHAT_KEY = 'dorChatId';
  const THINKING = 'Pensando…';
  const HISTORY_LIMIT = 5;
  const URL_PATTERN = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g;

  const $ = (id) => Dor.ui.$(id);
  let chatId = null;
  let busy = false;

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

  function showConversation(question) {
    Dor.ui.setView('chat');
    $('q-me').textContent = question;
    $('welcome').hidden = true;
    $('conv').hidden = false;
  }

  function showAnswer(text) {
    $('conv').classList.remove('wait');
    $('ans').removeAttribute('aria-busy');
    $('ans').innerHTML = linkify(text);
    $('again').focus();
    try { Dor.player.load(text); } catch (error) { console.error('[Dør] player', error); }
  }

  function showError(message) {
    $('conv').classList.add('wait');
    $('ans').removeAttribute('aria-busy');
    $('ans').textContent = message;
    $('reask').focus();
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
    if (!text || busy) return;
    busy = true;
    Dor.player.stop();
    showConversation(text);
    $('conv').classList.add('wait');
    $('ans').setAttribute('aria-busy', 'true');
    $('ans').textContent = THINKING;
    try {
      const reply = await send(text);
      saveChatId(reply.chat_id);
      showAnswer(reply.response);
    } catch (error) {
      showError(error.message);
    } finally {
      busy = false;
    }
  }

  async function open(id) {
    if (busy) return;
    busy = true;
    try {
      const { messages } = await Dor.api.getChat(id);
      const lastAnswer = [...messages].reverse().find((m) => m.role === 'assistant');
      const lastQuestion = [...messages].reverse().find((m) => m.role === 'user');
      saveChatId(id);
      showConversation(lastQuestion?.content || '');
      showAnswer(lastAnswer?.content || 'Esta conversa ainda não tem resposta.');
      Dor.ui.toast('Conversa retomada. Pode continuar perguntando.');
    } catch (error) {
      Dor.ui.toast(error.message);
      if (error.status === 404) refreshHistory();
    } finally {
      busy = false;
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

  function restart() {
    Dor.player.stop();
    $('conv').classList.remove('wait');
    $('conv').hidden = true;
    $('welcome').hidden = false;
    $('ask').value = '';
    $('ask').focus();
    refreshHistory();
  }

  function startNew() {
    saveChatId(null);
    restart();
    Dor.ui.toast('Nova conversa.');
  }

  function copy() {
    const done = () => Dor.ui.toast('Resposta copiada.');
    const failed = () => Dor.ui.toast('Não foi possível copiar.');
    try { navigator.clipboard.writeText(Dor.player.text()).then(done, failed); } catch { failed(); }
  }

  function init() {
    $('copy').onclick = copy;
    $('reask').onclick = restart;
    $('new-chat').onclick = startNew;
    $('fab').addEventListener('click', () => { if (!$('welcome').hidden) refreshHistory(); });
    $('ask').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask($('ask').value); }
      e.stopPropagation();
    });
    loadChatId().then(refreshHistory);
  }

  Dor.chat = { init, ask, startNew };
})();
