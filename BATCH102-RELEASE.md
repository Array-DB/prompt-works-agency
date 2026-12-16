# Batch 102 — Local integration diagnostics

Run `npm run studio:doctor` as the desktop user. It checks local Ollama model discovery, voice Python imports and required files, Obsidian URI handler and journal readability, and systemd service registration. It performs no installation or agent execution. A passing check is not proof of live functionality.

Voice requests now identify missing files and distinguish Whisper and Piper failures. Inspect `journalctl --user -u promptworks-agency-studio.service -n 80 --no-pager` for worker diagnostics. Existing authorization and request limits remain unchanged.

Validation: 60 targeted tests passed; modified JavaScript syntax checked. Live services and voice models are unavailable in the build environment. No acceptance gaps promoted. Existing UI and persona unchanged.
