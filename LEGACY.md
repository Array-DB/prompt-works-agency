# LEGACY — PromptWorks Framework CLI

Based on the uploaded 2.4.5 CLI's Ink chat, responsive layout and desktop launcher, integrated into the 5.29 framework with existing Journal and Codex changes preserved.

Install: `npm ci`, then `npm link`. If an old executable causes EEXIST, inspect `command -v prompt-works` and `ls -l` on that path. Rename the old executable to a backup only if you recognize it and want to replace it, then repeat `npm link`. `npm start` bypasses the global link.

`prompt-works` opens a new GNOME Terminal or xterm at 42 columns × 45 rows (Konsole uses 420×950 geometry). Actual pixels depend on font, DPI and window manager. `prompt-works --in-terminal` stays in the current terminal. Commands with arguments remain normal CLI commands. Headless systems use the current terminal; non-TTY shows help.

`prompt-works login --execution` uses official Codex browser login; select promptworksdk. LEGACY starts with that isolated profile and fallback disabled. `/connect codex` authenticates the same profile. `/settings`, `/help`, `/status`, `/journal`, `/team` are available. Set `PROMPT_WORKS_VAULT` to your existing Obsidian vault path before starting to read the mission journal. Journal execution is not yet connected; no fabricated queue status or execution is shown. Existing explicit provider commands remain available.

Validation: syntax checks and launcher argument/layout unit tests. Full dependency install unavailable offline; desktop rendering and live OAuth not verified here.
