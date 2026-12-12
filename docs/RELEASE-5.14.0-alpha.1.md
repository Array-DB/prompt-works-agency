# 5.14.0-alpha.1 — Protocol compatibility increment
Copyright (c) PromptWorks. PromptWorks Dual License v1.0 unchanged.

## Install
Node >=22.5. Extract archive, enter Prompt-Works-Agency, run `npm ci`, `npm test`, and `npm run studio -- --offline --research`. Clean installation remains unverified.

## Changes and decisions
AGENTS.md is the third fallback after PromptWorks.md and CLAUDE.md in the existing legacy context traversal. Automatically discovered AGENTS.md must be a regular file, not a symlink, and at most 32000 bytes. Existing legacy behavior is unchanged. This is not a filesystem sandbox; file replacement races and prompt injection remain possible. Instructions are not authorization policies. Foundation registry persistence, organization policy enforcement, agent operating procedures and full integration remain outstanding.

## Verification
Node 22.16.0: 2/2 targeted tests, 272/275 full regression tests. Three existing CLI tests fail due to missing commander. See protocol-tests-alpha.1.log and regression-tests-5.14-alpha.1.log. No formal acceptance changes; all 131 remain pending. Prior security and integration limitations remain open.
