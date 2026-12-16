#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PROMPTWORKS_EXPLICIT_INSTALL=1 npm ci
npm run install:legacy
npm run install:studio-launcher -- --restart
npm run mission:install-service
printf '\nInstalled PromptWorks %s. Open Agency Studio from GNOME, not an old browser tab.\n' "$(node -p 'require("./package.json").version')"
