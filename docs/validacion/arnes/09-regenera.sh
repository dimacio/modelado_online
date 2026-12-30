#!/bin/bash
# 09-regenera.sh — P.D. 1: regenerar campaña.json desde el repo limpio.
# Uso: bash 09-regenera.sh <carpeta_de_dlg> [manifest-c9.json]
set -euo pipefail
CARPETA="${1:?carpeta de .dlg}"
MANIFEST="${2:-$CARPETA/manifest-c9.json}"
REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
TMP="$(mktemp -d)"
python3 "$REPO/docs/validacion/arnes/09-exportador.py" \
  --carpeta "$CARPETA" --manifest "$MANIFEST" \
  --estado "$TMP/campana.json" --registro "$TMP/registro.jsonl" \
  --umbrales "$REPO/docs/validacion/datos/umbrales-c9.json"
echo "regenerado en $TMP/campana.json"
