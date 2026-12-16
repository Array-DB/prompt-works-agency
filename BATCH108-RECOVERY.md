# Batch 108 — Recovery inspection

`npm run studio:deployment-status` now reports JSON with current and previous canonical release paths, lock presence, release inventory and issues. It can inspect while a lock exists and returns nonzero for detected issues. The existing command still requires a regular Linux user and creates missing deployment directories. Inspection itself does not mutate pointers, locks or releases.

`ready` is a shallow presence check (integer batch metadata, service entrypoint, node_modules directory), not a checksum or proof of a successful installation. Unreferenced releases are retained. A lock may indicate an active operation; never remove it without confirming no deployment is running. Interrupted launcher registration is not automatically repaired. Existing rollback is unchanged; live systemd recovery remains unverified.

Tests: targeted suite 75 passed, zero failed, including two new disposable-directory recovery tests. No acceptance promotions. No live GNOME, Ollama or journal recovery tests performed.
