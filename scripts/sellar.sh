#!/bin/bash
# sellar.sh — P.D. 3: el commit se inyecta por build, nunca a mano.
# Uso: scripts/sellar.sh [campaña.json]
set -euo pipefail
ESTADO="${1:-datos/estado/campana.json}"
if ! git diff --quiet; then
  echo "ABORTA: el árbol tiene cambios sin commitear; commitear antes de sellar." >&2
  exit 1
fi
COMMIT=$(git rev-parse HEAD)
python3 - "$ESTADO" "$COMMIT" <<'EOF'
import json, sys
estado, commit = sys.argv[1], sys.argv[2]
with open(estado, encoding='utf-8') as f:
    d = json.load(f)
d['meta']['commit_exportador'] = commit
d['meta']['visor_commit'] = commit
with open(estado, 'w', encoding='utf-8') as f:
    json.dump(d, f, ensure_ascii=False, indent=1)
print(f'sellado con {commit}')
EOF
