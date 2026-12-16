#!/bin/bash
# Inicio de sesión en Claude Code (nube). Esta app no tiene dependencias que instalar:
# es HTML, CSS y JavaScript sin compilar. El linter (scripts/lint.sh) y las pruebas
# (tests/e2e.cjs) usan Node, Python y el Playwright que ya trae el contenedor.
# Este hook solo comprueba que esas herramientas están y avisa si falta alguna.
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

faltan=()
command -v node >/dev/null || faltan+=("node")
command -v python3 >/dev/null || faltan+=("python3")
node -e "require.resolve('playwright')" >/dev/null 2>&1 || faltan+=("playwright (módulo de Node)")

if [ ${#faltan[@]} -gt 0 ]; then
  echo "Aviso: faltan herramientas para el linter o las pruebas: ${faltan[*]}" >&2
fi
exit 0
