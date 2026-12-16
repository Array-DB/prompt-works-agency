# Batch 89
Restores the single cyan composer border, anchors the model picker to the full composer, and changes desktop sign-in fetch referrer policy to same-origin so the strict local Origin check can succeed. Handles signed launch fragments in an already-open tab. Credentials remain in memory; unsigned URLs and reloads still require authentication. Model discovery errors are shown in the picker. No chat persistence added.

Validation: JavaScript syntax, 3 chat tests and 7 desktop launcher tests passed. Browser navigation blocked by environment policy; offline npm install unavailable due to uncached dependency. Live GNOME/Ollama/voice not verified.
