import re
import unicodedata


GREETING = re.compile(
    r"(?:(?:oi|ola|bom dia|boa tarde|boa noite|obrigad[oa]|tudo bem|"
    r"quem e voce|o que voce faz|"
    r"(?:como|em que|no que) voce pode (?:me )?ajudar)[!?.,\s]*)+"
)

INSTITUTIONAL_TERMS = re.compile(
    r"\b(?:puc|sbi|vestibular(?:es)?|"
    r"matriculas?|rematriculas?|bibliotecas?|"
    r"cursos?|estagios?|graduacao|pos[\s-]?graduacao|secretaria|"
    r"prouni|bolsas? de estudos?|area logada|portal do aluno)\b"
)

CURRENT_PAGE = re.compile(r"\b(?:ess|dess|ness|est|dest|nest)a (?:pagina|tela)\b")
SITE_TERMS = re.compile(r"\b(?:site|portal|links?|paginas?|endereco|url|menu)\b")
REFERENCE = re.compile(r"\b(?:isso|disso|nisso|dele|dela|deles|delas)\b|^nao entendi\b")
WEAK_REFERENCE = re.compile(
    r"^(?:certo|ok|entendi|sim)\b|\b(?:ele|ela|eles|elas|link|endereco)\b"
)
SHORT_QUESTION = re.compile(r"^(?:qual|quais|quando|onde|quanto|quantos|quantas|que)\b")

TOPIC_CHARS = 200


def normalize(text: str) -> str:
    decomposed = unicodedata.normalize('NFKD', text.casefold())
    return ''.join(c for c in decomposed if not unicodedata.combining(c)).strip()


def is_greeting(text: str) -> bool:
    return bool(GREETING.fullmatch(normalize(text)))


def mentions_current_page(query: str) -> bool:
    return bool(CURRENT_PAGE.search(normalize(query)))


def asks_for_site(query: str) -> bool:
    return bool(SITE_TERMS.search(normalize(query)))


def is_institutional(query: str) -> bool:
    return bool(INSTITUTIONAL_TERMS.search(normalize(query)))


def is_follow_up(query: str) -> bool:
    text = normalize(query)
    if CURRENT_PAGE.search(text):
        return False
    if REFERENCE.search(text):
        return True
    words = text.split()
    if query.strip().casefold().startswith(('e ', 'mas ')) and len(words) <= 8:
        return True
    if is_institutional(query):
        return False
    return bool(
        WEAK_REFERENCE.search(text)
        or (len(words) <= 3 and SHORT_QUESTION.search(text))
    )


def previous_topic(history: list | None) -> str | None:
    for message in reversed(history or []):
        content = message.get('content')
        if message.get('role') != 'user' or not isinstance(content, str):
            continue
        if content.strip() and not is_greeting(content) and not is_follow_up(content):
            return content.strip()[:TOPIC_CHARS]
    return None


def complete_question(query: str, history: list | None = None) -> str:
    if not is_follow_up(query):
        return query
    topic = previous_topic(history)
    return f'{topic} {query}' if topic else query
