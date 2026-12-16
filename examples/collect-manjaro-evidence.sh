#!/usr/bin/env bash
# Read-only verification of installed dependencies and local checks.
# No installation, registry access, Studio launch or network configuration.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
CHECK_TIMEOUT=${G0_CHECK_TIMEOUT:-120}
if [[ ! "$CHECK_TIMEOUT" =~ ^[1-9][0-9]{0,3}$ ]]; then
    echo "G0_CHECK_TIMEOUT must be a positive integer (1–9999 seconds)." >&2
    exit 2
fi
OUT=$(mktemp -d "${TMPDIR:-/tmp}/g0-b73-evidence.XXXXXXXX")
chmod 700 "$OUT"
printf 'COMMAND\tEXIT_CODE\n' > "$OUT/summary.tsv"
{ node -v; npm -v; uname -sm; cat /etc/os-release; } > "$OUT/environment.txt"
sha256sum package-lock.json > "$OUT/lock-before.txt"
run_check() {
    local name=$1 result=0
    shift
    timeout --kill-after=5s "${CHECK_TIMEOUT}s" "$@" > "$OUT/$name.log" 2>&1 || result=$?
    printf '%s\t%s\n' "$name" "$result" >> "$OUT/summary.tsv"
    return "$result"
}
ready=0
run_check dependencies node ground-zerro/dependency-evidence.mjs || ready=$?
run_check g0-test npm run g0:test || :
run_check acceptance npm run acceptance || :
run_check release-check npm run release:check || :
for check in test lint typecheck build; do
    if (( ready == 0 )); then
        run_check "$check" npm run "$check" || :
    else
        printf '%s\tBLOCKED\n' "$check" >> "$OUT/summary.tsv"
    fi
done
sha256sum package-lock.json > "$OUT/lock-after.txt"
if cmp -s "$OUT/lock-before.txt" "$OUT/lock-after.txt"; then
    printf 'lock-unchanged\t0\n' >> "$OUT/summary.tsv"
else
    printf 'lock-unchanged\t1\n' >> "$OUT/summary.tsv"
fi
cat "$OUT/summary.tsv"
printf '\nEvidence directory: %s\nShare only summary.tsv; review logs locally for secrets.\n' "$OUT"
awk -F '\t' 'NR>1 && $2 != "0" {bad=1} END {exit bad+0}' "$OUT/summary.tsv"
