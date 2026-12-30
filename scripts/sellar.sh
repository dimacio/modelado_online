#!/bin/bash
# sellar.sh — P.D. 3: el commit se inyecta por build, nunca a mano.
# Uso: scripts/sellar.sh <campaña.json> [registro-exportaciones.jsonl]
set -euo pipefail
ESTADO="${1:?campaña.json}"
REGISTRO="${2:-}"
# el árbol tiene que estar limpio SALVO el estado que se está sellando: el
# exportador lo acaba de regenerar (fecha nueva) y ese es el artefacto a sellar
if ! git diff --quiet -- . ":(exclude)$ESTADO"; then
  echo "ABORTA: hay cambios sin commitear fuera de $ESTADO; commitear antes de sellar." >&2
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
# el sellado es parte del pipeline: queda anotado en el registro (P.D. 4)
if [ -n "$REGISTRO" ]; then
  python3 - "$REGISTRO" "$COMMIT" <<'EOF'
import datetime as dt, json, sys
registro, commit = sys.argv[1], sys.argv[2]
with open(registro, 'a', encoding='utf-8') as f:
    f.write(json.dumps({'fecha': dt.datetime.now(dt.timezone.utc).isoformat(),
                        'evento': 'sellado', 'commit': commit}, ensure_ascii=False) + '\n')
EOF
fi
