# Alpha.12 — Mission integration

Recognized direct chat commands create a real Journal entry and registry record. The receipt offers a review and authorization button. The button fetches the exact current brief, confirms scope, submits the digest-bound approval, and starts the queue. No model response can authorize writes. If start fails after approval, retrying the button checks existing jobs first. Mission records remain in the Journal and worker store; general chat remains ephemeral.

New Journal entries no longer prepend blank lines when the existing file ends in a newline, preserving the previous entry digest. Existing manually edited entries without a final newline may still change digest on append and require review.

## Engineering permissions
The daemon defaults to read-only. To opt in to workspace-write, pause the queue and wait for active work, then use `systemctl --user edit promptworks-legacy-mission.service` and add:

```
[Service]
Environment=PROMPT_WORKS_WORKSPACE_WRITE=1
```

Run `systemctl --user daemon-reload` and `systemctl --user restart promptworks-legacy-mission.service`. The chat review button reflects the daemon's permission. Configure an operator-approved test argv separately if required; absent configuration is not a passing test.

## Verification
16 targeted Node tests passed, including a temporary-vault flow that creates two missions, preserves the first approved digest, and executes a test callback producing a physical artifact. The callback is not live Codex. Browser interaction, real systemd startup and live Codex are not verified here. General chat persistence, unrestricted natural-language tools, checkpoint resumption and WebApp merge approval remain outstanding. A running worker can reject new approvals as busy; retry when idle. No production readiness claim.
