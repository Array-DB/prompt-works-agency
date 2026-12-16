# v5.30.0-alpha.8
Install with `bash install.sh` from archive root. The standalone command remains `prompt-works`; LEGACY uses `promptworks-legacy`.

Optional Linux service: pause queue, stop detached daemon (`npm run mission:stop`), wait for exit, then `npm run mission:install-service` from project root. This enables startup at user login; boot before login requires administrator-approved `loginctl enable-linger USER`. Service defaults to read-only unless configured via a systemd override. Interrupted missions are marked interrupted, not automatically replayed. Stale PID locks are recovered only by the managed service; inspect orphaned processes before switching from detached mode.

Mission Control polls completed Codex agent-message events every five seconds; this is not token streaming. Output is bounded to 300 events per mission. Review logs before sharing.

Controlled merge: inspect workspace diff and test evidence, stop the queue, then `npm run mission:merge -- WORKSPACE SOURCE BASELINE --approve`. This requires clean source and unchanged HEAD in both repositories. It commits workspace changes and fast-forwards source; no push. Inspect untracked files and secrets first. If a merge fails after committing, inspect manually. No WebApp merge button yet.

Live Codex, systemd boot, GNOME and actual side-by-side installation require target-machine verification. Automatic resumption of partially completed writable work is not implemented.
