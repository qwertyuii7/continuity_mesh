import asyncio
import json
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any


@dataclass
class SSEMessage:
    id: int
    event: str
    data: dict[str, Any]

    def format(self) -> str:
        payload = json.dumps(self.data, default=str)
        return f"id: {self.id}\nevent: {self.event}\ndata: {payload}\n\n"


class WorkflowEventBus:
    """In-process pub/sub for workflow SSE streams."""

    def __init__(self) -> None:
        self._subscribers: dict[str, set[asyncio.Queue[SSEMessage]]] = defaultdict(set)
        self._history: dict[str, list[SSEMessage]] = defaultdict(list)
        self._seq: dict[str, int] = defaultdict(int)

    def subscribe(self, workflow_run_id: str) -> tuple[asyncio.Queue[SSEMessage], list[SSEMessage]]:
        q: asyncio.Queue[SSEMessage] = asyncio.Queue(maxsize=200)
        self._subscribers[workflow_run_id].add(q)
        history = list(self._history.get(workflow_run_id, []))
        return q, history

    def unsubscribe(self, workflow_run_id: str, q: asyncio.Queue[SSEMessage]) -> None:
        subs = self._subscribers.get(workflow_run_id)
        if subs and q in subs:
            subs.remove(q)
            if not subs:
                self._subscribers.pop(workflow_run_id, None)

    async def publish(
        self,
        workflow_run_id: str,
        event: str,
        data: dict[str, Any],
    ) -> SSEMessage:
        self._seq[workflow_run_id] += 1
        seq_id = self._seq[workflow_run_id]
        enriched = {
            "version": 1,
            "seq": seq_id,
            "timestamp": datetime.now(UTC).isoformat(),
            **data,
        }
        msg = SSEMessage(id=seq_id, event=event, data=enriched)
        hist = self._history[workflow_run_id]
        hist.append(msg)
        if len(hist) > 100:
            del hist[0 : len(hist) - 100]

        for q in list(self._subscribers.get(workflow_run_id, set())):
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                pass
        return msg


event_bus = WorkflowEventBus()
