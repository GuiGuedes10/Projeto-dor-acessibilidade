from fastapi import APIRouter, Request, Response
from uuid import UUID

from Controllers.LLM.ragController import RagRequest, test_rag
from Controllers.LLM.coordinatorController import ChatRequest, chat
from Controllers.LLM.chatHistoryController import ChatSummary, ChatConversation, list_user_chats, get_user_chat
from Services.agents.cancellation import RequestCancelled, run_cancellable

CLIENT_CLOSED = 499

router = APIRouter()


@router.get("/chats", response_model=list[ChatSummary])
def user_chats(request: Request):
    return list_user_chats(request)


@router.get("/chats/{chat_id}", response_model=ChatConversation, response_model_exclude_none=True)
def user_chat(chat_id: UUID, request: Request):
    return get_user_chat(chat_id, request)


@router.post("/chat")
async def coordinator_chat(body: ChatRequest, request: Request):
    try:
        return await run_cancellable(request, chat, body, request)
    except RequestCancelled:
        return Response(status_code=CLIENT_CLOSED)


@router.post("/rag")
def rag_test(body: RagRequest, request: Request):
    return test_rag(body, request)
