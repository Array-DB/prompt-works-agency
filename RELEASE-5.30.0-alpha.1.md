# 5.30.0-alpha.1 — Journal UX and desktop update

Install with `npm ci` as your regular desktop user. The local postinstall updates LEGACY and attempts the GNOME Studio launcher using the existing guarded installer. If Studio is running, stop it using the GNOME menu action, then run `npm run install:studio-launcher`. No user data migration or deletion is performed. Keep the extracted directory.

Journal Mission Control now shows queue totals, status filtering, report paths, responsive intake fields, and refreshes visible status every five seconds. Existing authorization and execution boundaries remain unchanged. The version is updated in package metadata and Studio branding; historical batch records are retained.

Closing the browser does not stop an already running GNOME Studio service. A separate autonomous daemon, crash recovery and live specialist event streaming are not included in this release.
