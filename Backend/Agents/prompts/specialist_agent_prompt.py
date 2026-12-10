
"""Instruções compartilhadas pelo executor de ferramentas — V2."""


INVALID_TOOL_CALL_PROMPT = """Corrija somente a chamada inválida. Preserve o pedido atual e use o nome e os argumentos de uma ferramenta disponível.
Retorne apenas <tool_call> seguido do objeto JSON e de </tool_call>, sem explicações. O objeto deve conter name e arguments; arguments deve ser um objeto com os campos exigidos pela ferramenta escolhida.
Não copie nomes ou valores de exemplos e não invente resultados. Depois da execução, poderá responder normalmente ao usuário."""
