(() => {
  const Dor = (globalThis.Dor ||= {});

  const MESSAGE_TYPE = 'dor-api';
  const PING_TYPE = 'dor-ping';
  const PING_MS = 20000;
  const OFFLINE = 'Não consegui falar com o servidor do assistente. Verifique se o backend está rodando.';
  const LOST = 'A extensão perdeu a conexão com o servidor. Recarregue a página e tente de novo.';
  const PERMISSION = 'A extensão não tem permissão para acessar 127.0.0.1:8080. Libere em about:addons → Dør → Permissões.';
  const TIMEOUT = 'O servidor demorou demais para responder. Tente de novo.';
  const STATUS_MESSAGES = {
    400: 'O servidor não entendeu o pedido.',
    404: 'Conversa não encontrada.',
    409: 'A conversa recebeu outra mensagem ao mesmo tempo. Envie novamente.',
    422: 'A pergunta não pode estar vazia.',
    503: 'A memória das conversas está indisponível no momento.',
  };

  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
    }
  }

  function messageFor({ status, data }) {
    if (status === 0) return { timeout: TIMEOUT, permission: PERMISSION }[data?.detail] || OFFLINE;
    if (typeof data?.detail === 'string' && status !== 422) return data.detail;
    return STATUS_MESSAGES[status] || `Erro ${status} no servidor do assistente.`;
  }

  function keepAlive() {
    const ping = () => { try { chrome.runtime.sendMessage({ type: PING_TYPE }, () => void chrome.runtime.lastError); } catch {} };
    const timer = setInterval(ping, PING_MS);
    return () => clearInterval(timer);
  }

  function request(method, path, body) {
    return new Promise((resolve, reject) => {
      const release = keepAlive();
      const fail = (error, detail) => {
        release();
        console.warn('[Dør] api', method, path, detail ?? error.status, error.message);
        reject(error);
      };
      try {
        chrome.runtime.sendMessage({ type: MESSAGE_TYPE, method, path, body }, (reply) => {
          const lost = chrome.runtime.lastError;
          if (lost || !reply) { fail(new ApiError(LOST, 0), lost?.message); return; }
          if (!reply.ok) { fail(new ApiError(messageFor(reply), reply.status), reply.data); return; }
          release();
          resolve(reply.data);
        });
      } catch (error) {
        fail(new ApiError(LOST, 0), error.message);
      }
    });
  }

  function pageUrl() {
    return /^https?:/i.test(window.location.href) ? window.location.href : undefined;
  }

  function chat({ search, chatId, url = pageUrl() }) {
    const body = { search };
    if (chatId) body.chat_id = chatId;
    if (url) body.url = url;
    return request('POST', '/llm/chat', body);
  }

  function listChats() {
    return request('GET', '/llm/chats');
  }

  function getChat(chatId) {
    return request('GET', `/llm/chats/${encodeURIComponent(chatId)}`);
  }

  Dor.api = { ApiError, chat, listChats, getChat };
})();
