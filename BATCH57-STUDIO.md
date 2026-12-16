# Batch 57 — Agency Studio verification

The existing browser smoke test now requires the actual loopback root URL rather than assuming a port. It checks disconnected Journals controls, six inspection options, and clearing after an unauthenticated refresh, in addition to the existing desktop/mobile navigation checks. No production code or authorization changes.

Fresh G0 regression: 144 passed, zero failed. Browser script syntax passed. Startup with STUDIO_PORT=0 failed before listening because yaml is missing. Live browser checks were not run; authenticated populated views, filtering and session changes remain pending. No acceptance promotion.

On Manjaro, install with npm ci, then run STUDIO_PORT=0 npm run g0:studio. In another terminal in the project directory, enter the printed root URL when prompted:

```bash
read -r -p 'Studio URL: ' STUDIO_URL
STUDIO_URL="$STUDIO_URL" CHROMIUM_PATH=/usr/bin/chromium node examples/verify-studio-browser.mjs
```

No token is needed for this disconnected smoke test. Do not share session tokens.
