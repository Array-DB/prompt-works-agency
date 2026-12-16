# Batch 104 — Local HTTP and deployment safeguards

Based on Batch 103. Alpha version unchanged.

- Reject non-loopback peers, unexpected Host headers, foreign/opaque Origin headers and cross-site/same-site Fetch Metadata before routing, including public assets. Local SDK requests without Origin remain supported. Canonical browser URL is http://127.0.0.1:<port>/.
- Deployment excludes common environment files, .npmrc and named benchmark/acceptance exports in addition to existing exclusions. This is not a comprehensive secret scanner; deploy only clean release archives.
- Resolve the managed releases directory before comparing canonical rollback targets.
- Four policy regression tests added; targeted suite: 67 passed, zero failed. Syntax checks passed for modified integration and deployment modules.

Not verified: live HTTP integration, GNOME deployment/rollback, voice, Obsidian, hardware performance, full dependency audit, execution containment. No acceptance requirements promoted. Do not treat this as production certification. The Host restriction intentionally excludes localhost aliases and reverse proxies.
