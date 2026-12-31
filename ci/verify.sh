#!/usr/bin/env bash
# Fast, credential-free validation. Never deploys, signs or touches production databases.
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if (+process.versions.node.split(".")[0] < 24) process.exit(1)'
python3 -c 'import sys; assert sys.version_info >= (3,12)'
command -v openssl >/dev/null
for file in web/client/*.mjs; do node --check "$file"; done
node --test web/tests/atlas-analysis.test.mjs
python3 web/repack.py
node --check web/deployment/_worker.js
python3 desktop/tests/test_model_parity.py
python3 desktop/tests/test_desktop.py
if [[ "${RUN_UI_TESTS:-0}" == 1 ]]; then
  : "${CHROMIUM_PATH:?Set CHROMIUM_PATH to an installed Chromium executable}"
  python3 web/tests/atlas-panels.browser.py
  python3 web/tests/atlas-theme.browser.py
  python3 android/tests/atlas_browser.py
fi
printf '\nVerified. No production deployment or credential access.\n'
