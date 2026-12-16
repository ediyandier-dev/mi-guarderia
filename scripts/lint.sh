#!/bin/bash
# Comprueba la sintaxis de todo el JavaScript de la app (sin instalar nada).
# Uso: scripts/lint.sh [archivo ...]   (sin argumentos revisa todos)
set -euo pipefail
cd "$(dirname "$0")/.."
archivos=("$@")
if [ ${#archivos[@]} -eq 0 ]; then mapfile -t archivos < <(find js -name '*.js'; echo sw.js; echo config.js); fi
fallos=0
for f in "${archivos[@]}"; do
  if ! node --check --input-type=module < "$f" 2>/tmp/lint-err.$$; then
    echo "✗ $f"; sed 's/^/   /' /tmp/lint-err.$$; fallos=1
  fi
done
rm -f /tmp/lint-err.$$
[ $fallos -eq 0 ] && echo "✓ Sintaxis correcta (${#archivos[@]} archivos)"
exit $fallos
