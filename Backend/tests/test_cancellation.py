import asyncio
import sys
import threading
import time
import unittest
from unittest.mock import patch

from test_rag import ROOT


class Client:
    def __init__(self, disconnected):
        self.disconnected = disconnected

    async def is_disconnected(self):
        return self.disconnected


class CancellationTests(unittest.TestCase):
    def setUp(self):
        patcher = patch.object(sys, 'path', [str(ROOT), *sys.path])
        patcher.start()
        self.addCleanup(patcher.stop)
        from Services.agents import cancellation
        self.module = cancellation

    def test_connected_client_receives_the_result(self):
        result = asyncio.run(self.module.run_cancellable(Client(False), lambda value: value * 2, 4))
        self.assertEqual(result, 8)

    def test_errors_are_preserved(self):
        def broken():
            raise ValueError('falha')
        with self.assertRaises(ValueError):
            asyncio.run(self.module.run_cancellable(Client(False), broken))

    def test_disconnection_stops_the_work(self):
        saved = threading.Event()

        def work():
            for _ in range(100):
                try:
                    self.module.raise_if_cancelled()
                except Exception:
                    self.fail('O cancelamento não pode ser tratado como erro comum.')
                time.sleep(0.02)
            saved.set()

        with self.assertRaises(self.module.RequestCancelled):
            asyncio.run(self.module.run_cancellable(Client(True), work))
        self.assertFalse(saved.is_set())

    def test_real_generation_stops_when_cancelled(self):
        import torch
        from transformers import LlamaConfig, LlamaForCausalLM
        from Services.agents import specialist_agent

        model = LlamaForCausalLM(LlamaConfig(vocab_size=32, hidden_size=16, intermediate_size=16,
                                             num_hidden_layers=1, num_attention_heads=2, eos_token_id=None,
                                             bos_token_id=None, pad_token_id=0, max_position_embeddings=512))

        def work():
            event = self.module.current_event()
            event.set()
            return model.generate(input_ids=torch.ones((1, 3), dtype=torch.long), max_new_tokens=200,
                                  do_sample=False, **specialist_agent.cancellation_options())

        output = asyncio.run(self.module.run_cancellable(Client(False), work))
        self.assertEqual(output.shape[-1], 4)


if __name__ == '__main__':
    unittest.main()
