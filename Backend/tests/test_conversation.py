import unittest
from unittest.mock import MagicMock

from test_rag import dependency, load_module


def user(*questions):
    return [{'role': 'user', 'content': question} for question in questions]


class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.conversation = load_module('conversation_under_test', 'Agents/conversation.py', {})

    def complete(self, query, *previous):
        return self.conversation.complete_question(query, user(*previous))

    def test_follow_up_recovers_the_last_topic(self):
        topic = 'Onde vejo os cursos da puc?'
        for query in ['pode me dar o link?', 'E a taxa?', 'Não entendi sua resposta', 'onde fica isso?', 'Qual horário?']:
            with self.subTest(query=query):
                self.assertEqual(self.complete(query, topic), f'{topic} {query}')

    def test_consecutive_follow_ups_skip_to_the_topic(self):
        topic = 'Onde vejo os cursos da puc?'
        self.assertEqual(self.complete('e o telefone?', topic, 'pode me dar o link?', 'obrigado'),
                         f'{topic} e o telefone?')

    def test_complete_questions_are_not_changed(self):
        for query in ['Quais documentos preciso para matrícula?', 'É possível trancar a matrícula?',
                      'Onde acho o link da biblioteca?', 'O que tem nessa página?', 'Quem é você?']:
            with self.subTest(query=query):
                self.assertEqual(self.complete(query, 'Como funciona o ProUni?'), query)

    def test_follow_up_without_history_is_not_changed(self):
        self.assertEqual(self.complete('e a taxa?'), 'e a taxa?')

    def test_puc_and_courses_are_institutional(self):
        for query in ['Qual é a história da puc?', 'Quais cursos existem?', 'PUC-Campinas']:
            with self.subTest(query=query):
                self.assertTrue(self.conversation.is_institutional(query))
        self.assertFalse(self.conversation.is_institutional('Como faço um bolo?'))

    def test_coordinator_sends_the_completed_question(self):
        tool = MagicMock(return_value='Resposta')
        build = MagicMock(return_value=tool)
        coordinator = load_module('follow_up_coordinator', 'Agents/coordinatorAgent.py', {
            'Services.agents.specialist_agent': dependency('engine', generate_response=MagicMock()),
            'Services.tools.agent_tools': dependency('tools', build_rag_tool=build),
        })
        history = user('Onde vejo os cursos da puc?')
        self.assertEqual(coordinator.coordinator_agent({}, 'pode me dar o link?', history=history), 'Resposta')
        tool.assert_called_once_with(query='Onde vejo os cursos da puc? pode me dar o link?')

    def test_model_receives_only_recent_short_history(self):
        engine = load_module('history_engine', 'Services/agents/specialist_agent.py', {'torch': dependency('torch')})
        engine.generate_turn = MagicMock(return_value='Resposta')
        history = [{'role': 'user' if index % 2 == 0 else 'assistant', 'content': str(index) + 'x' * 900}
                   for index in range(20)]
        engine.generate_response({}, 'Pergunta', [], history=history)
        messages = engine.generate_turn.call_args.args[1]
        self.assertEqual([message['content'][:2] for message in messages[:-1]], ['16', '17', '18', '19'])
        self.assertTrue(all(len(message['content']) == 500 for message in messages[:-1]))


if __name__ == '__main__':
    unittest.main()
