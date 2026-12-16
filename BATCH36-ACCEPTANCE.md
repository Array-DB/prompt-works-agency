# Batch 36 — Formal engineering acceptance checkpoint

Version remains 5.29.0-alpha.1. No historical requirement was promoted. The 131-row register reconciles against FEATURE-MATRIX.md; 90 historical acceptances and 41 open requirements remain. See ground-zerro/verification/g036-register.json for every requirement, gap and source hash. The freshVerification flags refer to individual requirements, not the regression suite.

Fresh local Node 22.16.0 verification: 89/89 G0 tests passed (g036-tests.log). Stable gate exited 1, first open requirement 02.02 (g036-stable.log). The install verifier exited 1: G0 passed, full test, lint, typecheck and build blocked by missing direct dependencies; stable gate failed (g036-install.log). No dependency installation attempted. No live provider, browser, OS containment or independent security certification performed.

## Next acceptance work

1. On a clean Manjaro checkout run npm ci, then node ground-zerro/verify-install.mjs. Retain the output and resolve dependency or regression failures before crediting any full-framework verification.
2. Verify browser interaction and session isolation; test persistence recovery and platform-specific workflows in a disposable environment.
3. Resolve security and permission gaps in section 10 before stable release; require independent review where the register calls for it.
4. Verify external providers and billing only with authorized test accounts and explicit budgets.
5. Reassess each open requirement against its own acceptance criteria. Do not equate G0 suite success with release acceptance.

Batch 37 may begin as isolated, read-only Obsidian intake development on the alpha branch. It does not waive these gates or authorize automatic execution of journal instructions.
