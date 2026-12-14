const API_BASE_URL = 'http://172.16.225.55:8080';
const API_TIMEOUT_MS = 180000;
const API_MESSAGE_TYPE = 'dor-api';
const API_ROUTES = [
  { method: 'POST', pattern: /^\/llm\/chat$/ },
  { method: 'GET', pattern: /^\/llm\/chats$/ },
  { method: 'GET', pattern: /^\/llm\/chats\/[0-9a-f-]{36}$/i },
];

const allowed = ({ method, path }) => API_ROUTES.some((route) => route.method === method && route.pattern.test(path));

async function forward({ method, path, body }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(API_BASE_URL + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text }; }
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, data: { detail: error.name === 'AbortError' ? 'timeout' : 'offline' } };
  } finally {
    clearTimeout(timer);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== API_MESSAGE_TYPE) return false;
  if (!allowed(message)) {
    sendResponse({ ok: false, status: 400, data: { detail: 'Rota não permitida.' } });
    return false;
  }
  forward(message).then(sendResponse);
  return true;
});
