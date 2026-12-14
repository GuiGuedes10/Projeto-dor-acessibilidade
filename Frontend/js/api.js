(() => {
  const Dor = (globalThis.Dor ||= {});

  const MESSAGE_TYPE = 'dor-api';
  const OFFLINE = 'Não consegui falar com o servidor do assistente. Verifique se o backend está rodando.';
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
    if (status === 0) return data?.detail === 'timeout' ? TIMEOUT : OFFLINE;
    if (typeof data?.detail === 'string' && status !== 422) return data.detail;
    return STATUS_MESSAGES[status] || `Erro ${status} no servidor do assistente.`;
  }

  function request(method, path, body) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({ type: MESSAGE_TYPE, method, path, body }, (reply) => {
          if (chrome.runtime.lastError || !reply) { reject(new ApiError(OFFLINE, 0)); return; }
          if (!reply.ok) { reject(new ApiError(messageFor(reply), reply.status)); return; }
          resolve(reply.data);
        });
      } catch {
        reject(new ApiError(OFFLINE, 0));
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
