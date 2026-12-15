# DØR | MLOps com MLflow

## Objetivo

Centralizar o registro de métricas, parâmetros, artefatos
e rastros de execução das análises do projeto DØR.

## Tecnologias

- Python 3.12
- MLflow 3.18.1
- SQLite
- GitHub API

## Rastreabilidade

O experimento `dor-main` contempla seis análises:

- Inventário do repositório
- Backend
- Frontend
- ChromaDB raiz
- ChromaDB backend
- Documentos institucionais

## Execução

No terminal, dentro da pasta mlflow:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python dor_mlflow.py
```

Abra o link apresentado no terminal e selecione o experimento dor-main.

## Visualizações

- Runs — execuções, parâmetros, métricas e artefatos.
- Traces — rastreamento das operações de análise.

## Versionamento

- Branch de referência: main
- Commit analisado: 5a93a9e
- Experimento: dor-main
