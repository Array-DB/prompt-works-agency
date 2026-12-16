# Batch 107 — HTTP integration smoke verification

Run `npm run release:targeted` (73 passed on Node 22.16.0). The new smoke tests use a real loopback HTTP fixture, not the actual Agency server. The existing desktop server test was blocked by missing yaml.

For live checks, start Studio, then in Bash supply its actual loopback root and bearer token privately:

```bash
read -rp 'Studio root URL: ' STUDIO_URL
read -rsp 'Studio bearer token: ' STUDIO_TOKEN; echo
export STUDIO_URL STUDIO_TOKEN
npm run studio:smoke
unset STUDIO_URL STUDIO_TOKEN
```

Eight read-only checks cover HTML/CSP, JavaScript, CSS, anonymous and invalid credentials, cross-origin rejection, journal overview authorization and default Ollama model discovery. No inference, journal import, voice or task execution is triggered. Output omits credentials and response bodies. Nonzero exit means at least one check failed. This does not certify browser rendering, microphone, audio, Obsidian or real inference. Use Studio Doctor and manual checks for those. No acceptance promotions or runtime permission changes.
