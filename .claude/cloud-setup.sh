#!/bin/bash
# Prepares a Claude cloud session: dependencies and the browser the tests use.
# Does nothing on the owner's machine.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 1

[ -d node_modules ] || pnpm install --frozen-lockfile

# Cloud sessions come with Chromium in /opt/pw-browsers. Install it only where that is missing
# and Playwright is a dependency.
if [ ! -d /opt/pw-browsers ] && [ -x node_modules/.bin/playwright ]; then
  pnpm exec playwright install chromium || echo "Could not download the test browser."
fi
exit 0
