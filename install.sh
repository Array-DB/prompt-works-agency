#!/usr/bin/env bash
# prompt-works installer
# Self-healing installer: installs missing system prerequisites, nvm + Node 22.5+,
# then runs `npm install && npm link` so `prompt-works` is on your PATH.
#
# Usage:
#   bash install.sh
#
# Re-running is safe — every step checks whether the work is already done.

set -euo pipefail

# --- pretty output -----------------------------------------------------------
if [ -t 1 ]; then
  C_RESET=$'\033[0m'; C_DIM=$'\033[2m'
  C_BLUE=$'\033[34m'; C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'; C_RED=$'\033[31m'
else
  C_RESET=""; C_DIM=""; C_BLUE=""; C_GREEN=""; C_YELLOW=""; C_RED=""
fi
say()  { printf "%s==>%s %s\n" "$C_BLUE"   "$C_RESET" "$*"; }
ok()   { printf "%s ✓%s %s\n" "$C_GREEN"  "$C_RESET" "$*"; }
warn() { printf "%s ! %s %s\n" "$C_YELLOW" "$C_RESET" "$*" >&2; }
die()  { printf "%s ✗%s %s\n" "$C_RED"    "$C_RESET" "$*" >&2; exit 1; }

# --- locate this script's folder --------------------------------------------
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

[ -f package.json ] || die "package.json not found in $SCRIPT_DIR — run this script from the prompt-works folder."

# --- privilege + system dependency helpers ----------------------------------
is_root() { [ "$(id -u)" -eq 0 ]; }

as_root() {
  if is_root; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    die "Administrator privileges are required to install missing system packages, but sudo is not installed. Run this installer as root once, or install sudo."
  fi
}

os_id() {
  [ -r /etc/os-release ] || return 1
  # shellcheck disable=SC1091
  . /etc/os-release
  printf '%s %s\n' "${ID:-}" "${ID_LIKE:-}"
}

install_arch_packages() {
  [ "$#" -gt 0 ] || return 0
  say "Installing missing system dependencies: $*"
  as_root pacman -S --needed --noconfirm "$@"
}

ensure_system_dependencies() {
  local os missing=()
  os="$(os_id 2>/dev/null || true)"

  if command -v pacman >/dev/null 2>&1 && [[ "$os" =~ (arch|manjaro) ]]; then
    command -v curl >/dev/null 2>&1 || missing+=(curl)
    command -v git >/dev/null 2>&1 || missing+=(git)
    command -v python >/dev/null 2>&1 || missing+=(python)
    command -v make >/dev/null 2>&1 || missing+=(base-devel)
    command -v gcc >/dev/null 2>&1 || missing+=(base-devel)
    # Needed for HTTPS downloads used by nvm/npm and many providers.
    pacman -Q ca-certificates >/dev/null 2>&1 || missing+=(ca-certificates)

    if [ "${#missing[@]}" -gt 0 ]; then
      # Deduplicate package names while preserving order.
      local unique=() pkg seen
      for pkg in "${missing[@]}"; do
        seen=0
        for existing in "${unique[@]:-}"; do
          [ "$existing" = "$pkg" ] && seen=1 && break
        done
        [ "$seen" -eq 0 ] && unique+=("$pkg")
      done
      install_arch_packages "${unique[@]}"
    else
      ok "System dependencies already installed"
    fi
    return 0
  fi

  # Non-Arch systems are not modified automatically; report exactly what is
  # missing so the installer fails early rather than halfway through.
  local required=(curl git)
  local cmd
  for cmd in "${required[@]}"; do
    command -v "$cmd" >/dev/null 2>&1 || missing+=("$cmd")
  done
  if [ "${#missing[@]}" -gt 0 ]; then
    die "Missing system dependencies: ${missing[*]}. Automatic OS package installation is currently supported on Manjaro/Arch Linux."
  fi
  ok "System dependencies already installed"
}

say "Checking system dependencies ..."
ensure_system_dependencies

# --- Preserve cross-session state -------------------------------------------
# Application upgrades must never remove operator state. Prompt Works stores
# OAuth credentials, memory, sessions, history, network knowledge and undo
# snapshots under ~/.prompt-works; SSH private keys remain under ~/.ssh and are
# never read, copied, changed or deleted by this installer.
PW_STATE_DIR="$HOME/.prompt-works"
if [ -d "$PW_STATE_DIR" ]; then
  BACKUP_ROOT="$PW_STATE_DIR/backups"
  BACKUP_DIR="$BACKUP_ROOT/preinstall-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP_DIR"
  for item in credentials.json config.json memory.json prompt-works.db prompt-works.db-wal prompt-works.db-shm history network.json journal.md exec.log sessions undo PromptWorks.md CLAUDE.md; do
    [ -e "$PW_STATE_DIR/$item" ] || continue
    cp -a "$PW_STATE_DIR/$item" "$BACKUP_DIR/"
  done
  ok "Preserved existing memory and credentials in $BACKUP_DIR"
else
  mkdir -p "$PW_STATE_DIR"
  chmod 700 "$PW_STATE_DIR" 2>/dev/null || true
fi

# --- Node version helpers ----------------------------------------------------
REQUIRED_MAJOR=22
REQUIRED_MINOR=5
NVM_VERSION="v0.40.1"
NODE_TARGET="22"

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  local v major minor
  v="$(node -v 2>/dev/null | sed 's/^v//')" || return 1
  major="${v%%.*}"
  minor="$(printf '%s' "$v" | cut -d. -f2)"
  [ -n "$major" ] && [ -n "$minor" ] || return 1
  if [ "$major" -gt "$REQUIRED_MAJOR" ]; then return 0; fi
  if [ "$major" -eq "$REQUIRED_MAJOR" ] && [ "$minor" -ge "$REQUIRED_MINOR" ]; then return 0; fi
  return 1
}

load_nvm_if_present() {
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
    return 0
  fi
  return 1
}

install_nvm() {
  command -v curl >/dev/null 2>&1 || die "curl is required but could not be installed automatically."
  say "Installing nvm $NVM_VERSION ..."
  curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash
  load_nvm_if_present || die "nvm installed but nvm.sh wasn't found at \$NVM_DIR/nvm.sh"
  ok "nvm ready"
}

# --- 1. Make sure Node ≥ 22.5 is available ----------------------------------
say "Checking Node.js (need >= ${REQUIRED_MAJOR}.${REQUIRED_MINOR}) ..."
if node_ok; then
  ok "Node $(node -v) detected"
else
  warn "Suitable Node not found. Installing via nvm."
  if ! load_nvm_if_present; then
    install_nvm
  else
    ok "nvm already installed at $NVM_DIR"
  fi
  say "Installing Node $NODE_TARGET via nvm ..."
  nvm install "$NODE_TARGET" >/dev/null
  nvm use "$NODE_TARGET" >/dev/null
  nvm alias default "$NODE_TARGET" >/dev/null
  node_ok || die "Node still not available after nvm install — check the output above."
  ok "Node $(node -v) ready"
fi

command -v npm >/dev/null 2>&1 || die "npm not found even though Node is installed — something's off."

# --- 2. Restore executable permissions ---------------------------------------
say "Restoring CLI executable permissions ..."
chmod +x bin/prompt-works.js install.sh 2>/dev/null || true
[ -f scripts/fix-permissions.js ] && chmod +x scripts/fix-permissions.js 2>/dev/null || true
ok "Executable permissions ready"

# --- 3. Install dependencies ------------------------------------------------
# Releases may be installed long after they were packaged. Before asking npm to
# resolve the tree, verify every direct dependency range from package.json against
# the configured registry. This catches typos/nonexistent versions with a clear
# package name instead of failing later on an unrelated transitive tarball.
validate_direct_dependencies() {
  say "Validating direct npm dependency ranges ..."

  local dep_lines dep spec
  if ! npm ping >/dev/null 2>&1; then
    die "The configured npm registry is unreachable: $(npm config get registry). Check your network/DNS/proxy and retry."
  fi

  dep_lines="$(node --input-type=module -e '
    import fs from "node:fs";
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
    for (const [name, spec] of Object.entries(pkg.dependencies ?? {})) {
      process.stdout.write(`${name}\t${spec}\n`);
    }
  ')"

  while IFS=$'\t' read -r dep spec; do
    [ -n "$dep" ] || continue
    if ! npm view "${dep}@${spec}" version >/dev/null 2>&1; then
      die "Dependency range '${dep}@${spec}' does not resolve in $(npm config get registry). This is a package manifest error, not a missing Manjaro package."
    fi
  done <<< "$dep_lines"

  ok "Direct npm dependencies are available"
}

install_node_dependencies() {
  local log backup
  log="$(mktemp -t prompt-works-npm.XXXXXX.log)"

  validate_direct_dependencies

  # v2.3.3 deliberately does not ship the previously corrupted lockfile. npm
  # will create a fresh package-lock.json from the verified manifest here.
  if [ ! -f package-lock.json ]; then
    say "Generating a fresh package-lock.json from package.json ..."
    rm -rf node_modules
    if ! npm install --package-lock-only --ignore-scripts --no-fund --no-audit 2>&1 | tee "$log"; then
      printf '\n%sUnable to generate npm lockfile.%s Diagnostic log: %s\n' "$C_RED" "$C_RESET" "$log" >&2
      return 1
    fi
  fi

  say "Running npm install ..."
  if npm install --no-fund --no-audit 2>&1 | tee "$log"; then
    rm -f "$log"
    ok "Dependencies installed"
    return 0
  fi

  warn "Initial npm install failed."

  if grep -Eqi '(E404|404 Not Found|ETARGET|No matching version found|integrity checksum failed|EINTEGRITY|lockfile|tarball.*not found)' "$log"; then
    warn "The generated lockfile or cached registry metadata appears stale/corrupt; rebuilding once from the verified manifest."

    if [ -f package-lock.json ]; then
      backup="package-lock.json.failed-$(date +%Y%m%d-%H%M%S)"
      cp -a package-lock.json "$backup"
      ok "Preserved failing lockfile as $backup"
      rm -f package-lock.json
    fi

    rm -rf node_modules
    npm cache verify >/dev/null 2>&1 || true
    validate_direct_dependencies

    say "Regenerating package-lock.json and retrying ..."
    if npm install --no-fund --no-audit; then
      rm -f "$log"
      ok "Dependencies installed after automatic recovery"
      return 0
    fi
  fi

  printf '\n%sDependency installation failed.%s npm diagnostic log: %s\n' "$C_RED" "$C_RESET" "$log" >&2
  printf 'Registry: %s\n' "$(npm config get registry)" >&2
  printf 'Try: npm ping\n' >&2
  return 1
}

install_node_dependencies || die "Unable to install Node.js dependencies automatically."

# --- 4. Link the CLI globally -----------------------------------------------
say "Linking prompt-works globally (npm link) ..."
if npm link >/dev/null 2>&1; then
  ok "Linked"
else
  warn "npm link failed without sudo — retrying with sudo (you may be prompted for your password)"
  as_root npm link
  ok "Linked (with sudo)"
fi

# Register the per-user app entry using the Node selected by this installer.
say "Installing the PromptWorks desktop launcher ..."
node scripts/install-launcher.js || die "Unable to install the PromptWorks desktop launcher."

# Batch 81: keep the original Terminal=true CLI menu entry, and add the
# Terminal=false Agency Studio entry when a regular desktop session is present.
# Never enable or start the user service during installation.
if ! is_root && command -v systemctl >/dev/null 2>&1 && systemctl --user show-environment >/dev/null 2>&1; then
  say "Installing the Agency Studio graphical launcher ..."
  if node scripts/install-studio-launcher.mjs; then
    ok "Agency Studio is available in the application menu"
  else
    warn "Agency Studio launcher was not updated. Stop any running Studio service and run npm run install:studio-launcher from your desktop session."
  fi
else
  warn "Agency Studio launcher requires a regular Linux desktop session; run npm run install:studio-launcher after signing in."
fi


# v1.5.3: the short `pw` alias was removed. Older installs (≤ 1.5.2)
# left an `npm link`'d symlink behind that npm will not clean up just by
# re-linking, so we sweep it ourselves. Both the npm-global bin dir and
# any common fallback locations get checked.
say "Removing legacy pw shortcut (replaced by prompt-works) ..."
NPM_BIN_DIR="$(npm bin -g 2>/dev/null || true)"
[ -z "$NPM_BIN_DIR" ] && NPM_BIN_DIR="$(npm config get prefix 2>/dev/null)/bin"
for d in "$NPM_BIN_DIR" "$HOME/.npm-global/bin" "$HOME/.local/bin" "/usr/local/bin"; do
  [ -n "$d" ] || continue
  if [ -L "$d/pw" ] || [ -f "$d/pw" ]; then
    rm -f "$d/pw" && ok "removed $d/pw"
  fi
done

# --- 5. Smoke test ----------------------------------------------------------
NEED_ACTIVATE=0
if command -v prompt-works >/dev/null 2>&1; then
  ok "prompt-works command is on your PATH"
else
  NEED_ACTIVATE=1
  warn "prompt-works isn't on your *parent* shell's PATH yet."
  warn "A script can't modify the shell that launched it — you need to load nvm into your current shell once."
fi

# --- 6. Bootstrap .env ------------------------------------------------------
if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  ok "Created .env from .env.example — edit it before you launch chat if needed"
fi

# --- 7. Clear legacy sidecar install if present; run first-time ingest ------
# Earlier (pre-1.5) versions of this stack installed a separate sidecar at
# ~/.prompt-works/upgrade/ with its own pwsh / pw-network / pw-journal-watch
# daemons. Those features are now baked into the CLI itself, so the sidecar
# is redundant. We stop the systemd units (if present), remove the shims,
# and delete the upgrade dir. The operator's data — sessions, journal,
# network.json — stays put.
SIDECAR_DIR="$HOME/.prompt-works/upgrade"
SIDECAR_BINS="$HOME/.local/bin"
SYSTEMD_DIR="$HOME/.config/systemd/user"
if [ -d "$SIDECAR_DIR" ] || [ -f "$SIDECAR_BINS/pwsh" ]; then
  say "Cleaning up previous sidecar install (features are now built-in) ..."
  if command -v systemctl >/dev/null 2>&1; then
    for unit in pwsh pw-journal-watch; do
      if [ -f "$SYSTEMD_DIR/$unit.service" ]; then
        systemctl --user disable --now "$unit.service" 2>/dev/null || true
        rm -f "$SYSTEMD_DIR/$unit.service"
      fi
    done
    systemctl --user daemon-reload 2>/dev/null || true
  fi
  for tool in pwsh pw-network pw-journal-watch pw-status; do
    if [ -L "$SIDECAR_BINS/$tool" ] || [ -f "$SIDECAR_BINS/$tool" ]; then
      rm -f "$SIDECAR_BINS/$tool"
    fi
  done
  rm -rf "$SIDECAR_DIR"
  ok "Sidecar removed — those features now live inside prompt-works itself"
fi

# Run a one-pass ingest of existing history + sessions so the network store
# is populated from prior activity. This is safe on every install — ingest
# is idempotent (already-stored hosts are upserted, not duplicated).
say "Seeding network state from ~/.prompt-works/history + sessions/ ..."
if node -e "
  import('./src/engine/network.js').then((m) => {
    const r = m.ingest();
    console.log('  ingested ' + r.ingested + ' network records');
  }).catch(() => { console.log('  (no prior state to ingest)'); });
" 2>/dev/null; then
  ok "Network state seeded"
else
  warn "Network state ingest skipped (no prior data, or first install)"
fi

# Initial journal scan — stamp any sessions that ended without a graceful exit.
say "Scanning sessions for journal stamps ..."
if node -e "
  import('./src/engine/journalWatch.js').then((m) => {
    const r = m.scanAll();
    console.log('  scanned ' + r.scanned + ' session(s), stamped ' + r.stamped + ' new entry(ies)');
  }).catch(() => { console.log('  (no sessions to scan yet)'); });
" 2>/dev/null; then
  ok "Journal scanned"
fi

cat <<EOF

${C_GREEN}Done.${C_RESET}

EOF

if [ "$NEED_ACTIVATE" = "1" ]; then
  # Detect the user's login shell so we suggest the right rc file
  USER_SHELL="$(basename "${SHELL:-/bin/bash}")"
  case "$USER_SHELL" in
    zsh)  RC_FILE="$HOME/.zshrc" ;;
    bash) RC_FILE="$HOME/.bashrc" ;;
    *)    RC_FILE="$HOME/.${USER_SHELL}rc" ;;
  esac
  cat <<EOF
${C_YELLOW}One more step — paste this into your current terminal:${C_RESET}

  source "$RC_FILE"

(or just open a fresh terminal — both work). Then:

  prompt-works local install  ${C_DIM}# Docker + Ollama + Qwen3-4B (recommended local mode)${C_RESET}
  prompt-works --provider ollama --model qwen3:4b-instruct-2507-q4_K_M chat

Or for Claude:
  prompt-works login    ${C_DIM}# Pro/Max OAuth${C_RESET}
  prompt-works chat

EOF
else
  cat <<EOF
Next steps (local Qwen):
  prompt-works local install  ${C_DIM}# Docker + Ollama + Qwen3-4B${C_RESET}
  prompt-works --provider ollama --model qwen3:4b-instruct-2507-q4_K_M chat

Or for Claude:
  prompt-works login    ${C_DIM}# Pro/Max OAuth, or put ANTHROPIC_API_KEY in .env${C_RESET}
  prompt-works chat

EOF
fi
