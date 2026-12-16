import asyncio
from contextvars import ContextVar
from threading import Event

from fastapi.concurrency import run_in_threadpool

POLL_SECONDS = 0.5

_cancelled: ContextVar[Event | None] = ContextVar('cancelled', default=None)


class RequestCancelled(BaseException):
    pass


def current_event() -> Event | None:
    return _cancelled.get()


def raise_if_cancelled():
    event = current_event()
    if event is not None and event.is_set():
        raise RequestCancelled()


async def run_cancellable(request, function, *args):
    event = Event()
    token = _cancelled.set(event)
    try:
        task = asyncio.create_task(run_in_threadpool(function, *args))
    finally:
        _cancelled.reset(token)
    while not task.done():
        if not event.is_set() and await request.is_disconnected():
            event.set()
        await asyncio.wait({task}, timeout=POLL_SECONDS)
    return task.result()
