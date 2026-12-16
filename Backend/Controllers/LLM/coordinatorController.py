import logging
from uuid import UUID

from fastapi import Request, HTTPException
from pydantic import BaseModel, Field, HttpUrl, field_validator
from redis.exceptions import RedisError

from Agents.coordinatorAgent import coordinator_agent
from Services.agents.cancellation import raise_if_cancelled
from Services.hash.hash import encrypted
from Services.redis.redis import ChatStore, ChatNotFoundError, ConcurrentChatError


logger = logging.getLogger(__name__)
MEMORY_ERRORS = (RedisError, ValueError)


class ChatRequest(BaseModel):
    search: str = Field(min_length=1)
    chat_id: UUID | None = None
    url: HttpUrl | None = None

    @field_validator('search')
    @classmethod
    def validate_search(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('A pergunta não pode estar vazia.')
        return value.strip()


def load_memory(body: ChatRequest, host: str):
    requested_id = str(body.chat_id) if body.chat_id else None
    try:
        user_id = encrypted(host)
        store = ChatStore()
        chat_id = requested_id or store.create_chat(user_id)
        history, version = store.snapshot(user_id, chat_id)
    except ChatNotFoundError:
        raise HTTPException(404, 'Conversa não encontrada.')
    except MEMORY_ERRORS:
        logger.exception('Memória indisponível: a pergunta será respondida sem histórico')
        return requested_id, [], None

    def save(query, response, **page_context):
        store.save_turn(user_id, chat_id, query, response, expected_version=version, **page_context)

    return chat_id, history, save


def save_memory(save, query: str, response: str, **page_context) -> bool:
    if save is None:
        return False
    try:
        save(query, response, **page_context)
        return True
    except ChatNotFoundError:
        raise HTTPException(404, 'Conversa não encontrada.')
    except ConcurrentChatError:
        raise HTTPException(409, 'A conversa recebeu outra mensagem. Envie novamente.')
    except MEMORY_ERRORS:
        logger.exception('Memória indisponível: a resposta não foi salva')
        return False


def chat(body: ChatRequest, request: Request):
    query = body.search.strip()
    if request.client is None:
        raise HTTPException(400, 'Não foi possível identificar o endereço do cliente.')
    chat_id, history, save = load_memory(body, request.client.host)
    page_context = {'current_url': str(body.url)} if body.url is not None else {}
    response = coordinator_agent(llm=request.app.state.llm, query=query, history=history, **page_context)
    raise_if_cancelled()
    saved = save_memory(save, query, response, **page_context)
    result = {'chat_id': chat_id, 'query': query, 'response': response}
    return result if saved else {**result, 'memory': False}
