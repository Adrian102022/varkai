"""Measure a fresh CPU Router with the local checkpoint cache."""
import importlib.metadata
import json
import time

start = time.perf_counter()
from laya import Router

import_ms = (time.perf_counter() - start) * 1000
router = Router(device="cpu", default="multilingual", preload=False, max_loaded=1, vega=False,
                revisions={"multilingual": "ad9acb9735027bc4eabc1dfb2a15d58bfec0c772"})
state = {"instruccion": "Aurelia me abonó 75 en efectivo."}
questions = {"op": {"type": "choice", "instructions": "¿Qué pidió el operador?",
                    "criteria": {"payment": "anota dinero ya recibido", "debt": "crea adeudo", "balance": "consulta saldo"}}}

runs = []
for _ in range(4):
    begin = time.perf_counter()
    value = router.predict(state=state, questions=questions, model="multilingual", lang="es")
    runs.append({"ms": (time.perf_counter() - begin) * 1000, "label": value["answers"]["op"]["choice"]})

print(json.dumps({"layaVersion": importlib.metadata.version("laya"), "importMs": import_ms,
                  "freshFirstMs": runs[0]["ms"], "runs": runs}))
