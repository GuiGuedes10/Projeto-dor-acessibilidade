# DØR | MLOps e rastreabilidade com MLflow

import os
import sys
import socket
import fnmatch
import subprocess
import time
import mlflow
import requests

from pathlib import Path
from uuid import uuid4


# Configuração do projeto

REPO = "GuiGuedes10/Projeto-dor-acessibilidade"
COMMIT = "5a93a9e23ceb6622046c50bb072b3859fc1a068f"
URI = "sqlite:///dor.db"

COMPONENTES = [
    ("Inventario", "Projeto", "*"),
    ("Backend", "Integracao", "Backend/*.py"),
    ("Frontend", "Integracao", "Frontend/*.js"),
    ("Chroma-raiz", "Chroma", "chroma_db/*"),
    ("Chroma-Backend", "Chroma", "Backend/chroma_db/*"),
    ("PDFs", "Documentos", "*.pdf"),
]


# Registro das execuções e rastros

def analisar():

    url = f"https://api.github.com/repos/{REPO}/git/trees/{COMMIT}?recursive=1"

    resposta = requests.get(url, timeout=30)
    resposta.raise_for_status()
    arvore = resposta.json()

    arquivos = [
        a["path"] for a in arvore["tree"]
        if a["type"] == "blob"
    ]

    if arvore["truncated"] or len(arquivos) != 128:
        raise ValueError("Inventário diferente do relatório.")

    mlflow.set_tracking_uri(URI)
    mlflow.set_experiment("dor-main")

    lote = uuid4().hex[:8]

    for nome, grupo, padrao in COMPONENTES:

        with mlflow.start_run(run_name=nome, tags={"lote": lote}) as run:

            mlflow.log_params({
                "commit": COMMIT[:7],
                "grupo": grupo
            })

            with mlflow.start_span(name=nome, run_id=run.info.run_id) as span:

                mlflow.update_current_trace(tags={"lote": lote})

                span.set_inputs({
                    "componente": nome,
                    "filtro": padrao
                })

                itens = fnmatch.filter(arquivos, padrao)

                if nome == "Backend":
                    testes = ("Backend/tests/", "Backend/Project-dor-api-test/")
                    itens = [p for p in itens if not p.startswith(testes)]

                span.set_outputs({"arquivos": len(itens)})

            mlflow.log_metric("arquivos", len(itens))
            mlflow.log_dict({"arquivos": itens}, "inventario.json")

    filtro = f"tags.lote = '{lote}'"

    runs = mlflow.search_runs(filter_string=filtro)
    traces = mlflow.search_traces(filter_string=filtro, flush=True)

    print(f"dor-main • {len(runs)} Runs • {len(traces)} Traces")


# Interface do MLflow

def abrir_painel():

    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        porta = str(s.getsockname()[1])

    url = f"http://127.0.0.1:{porta}/"

    comando = [
        sys.executable, "-m", "mlflow", "server",
        "--backend-store-uri", URI,
        "--host", "127.0.0.1",
        "--port", porta,
        "--workers", "1"
    ]

    print("Iniciando o MLflow...")

    with open("painel.log", "w") as log:

        servidor = subprocess.Popen(
            comando,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True
        )

        try:
            for _ in range(120):
                if servidor.poll() is not None:
                    break

                try:
                    if requests.get(url + "version", timeout=1).text.strip() == mlflow.__version__:
                        print(f"\nABRIR MLFLOW: {url}\n")
                        servidor.wait()
                        return
                except requests.RequestException:
                    pass

                time.sleep(0.5)

            raise SystemExit("Falha ao iniciar o painel.")

        except KeyboardInterrupt:
            print("Encerrando o MLflow.")

        finally:
            if servidor.poll() is None:
                servidor.terminate()
                servidor.wait()


# Execução principal

if __name__ == "__main__":

    dados = Path(__file__).resolve().parent / ".mlflow-local"
    dados.mkdir(exist_ok=True)
    os.chdir(dados)

    if "--painel" not in sys.argv:
        analisar()

    abrir_painel()
