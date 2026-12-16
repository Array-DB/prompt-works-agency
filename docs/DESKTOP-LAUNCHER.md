# Agency Studio — GNOME desktop launcher

The Batch 81 launcher is a per-user **Manjaro GNOME / Ubuntu GNOME** application-menu entry for the existing browser-based Agency Studio. It does not open a terminal and is not an Electron or native desktop rewrite.

## Install

Requirements: a regular Linux desktop account, Node.js 22.5 or later, installed project dependencies, a working systemd user session, and xdg-utils (the `xdg-open` command). No sudo is needed to install the menu entry.

From the extracted PromptWorks project directory:

```bash
npm ci --no-audit --no-fund
npm run install:studio-launcher
```

Search the GNOME application grid for **PromptWorks Agency Studio**, identified by the original cyan PromptWorks logo. Right-click it and select **Add to Favorites** to pin it to the GNOME dock (where your desktop shell offers that action). Keep the project directory and its Node dependencies installed because the launcher points to them.

The old **PromptWorks** CLI menu entry remains separate and can still open a terminal. The legacy `install.sh` now also attempts to install the Studio menu entry when run as a regular user with a working systemd user session.

## Use

- Click the icon to start the per-user offline Studio service or reuse it if already running. A free loopback port is assigned by the operating system.
- The launcher opens the default browser and exchanges a one-time sign-in code. No manual token entry is required on a successful launch.
- Right-click the icon and choose **Open Journals** to go straight to the Journals view.
- Right-click and choose **Stop Agency Studio** to stop only this user service. Closing the browser alone doesn't stop the service.
- To disconnect the browser session without stopping Studio, use **Settings / Connection → Disconnect**. Reopen the icon to connect again. A full browser reload clears the in-memory credential; repeat the menu launch to reconnect.
- Repeated clicks reuse the service, but may open additional browser tabs.

The default mode is the same offline/mock-provider research mode as `npm run g0:studio`. No provider login, scheduler startup, automatic agent dispatch, background journal registration, or autostart is introduced. The local service is not exposed to the LAN.

## Your data

The default desktop state is `$XDG_STATE_HOME/promptworks-studio` (normally `~/.local/state/promptworks-studio`). Research records remain there across desktop restarts and launcher reinstallations. This is separate from the prior extracted project's relative `agency-data`; no automatic migration occurs.

The service detects the existing dedicated Batch 80 journal registry at `~/PromptWorks-G0/Journal Data/registry/projects.json` if present. It never searches arbitrary vaults or creates a journal automatically. Existing setup/registration/snapshot commands remain explicit CLI operations (see Batch 80).

To use a different existing registry or state directory, specify absolute paths at launcher installation:

```bash
G0_PROJECT_REGISTRY="$HOME/PromptWorks-G0/Journal Data/registry" \
G0_CONTINUITY_REGISTRY="$HOME/PromptWorks-G0/Journal Data/continuity" \
npm run install:studio-launcher
```

The installer saves the selected paths in the user-only desktop configuration and preserves them on subsequent installs unless explicitly changed. An optional `G0_STUDIO_STATE_DIR` can select an existing private (0700) state root; stop all Studio processes that use it before selecting it. Never use a shared or world-readable state directory. Journal contents, credentials and state files are not included in Git.

## Update and troubleshooting

Stop Agency Studio using its menu action before installing a newer batch. Extract the new batch to a permanent directory, install its dependencies, then run `npm run install:studio-launcher` again. The new menu entry replaces only its own managed files; state and the previous CLI entry are preserved. Unmanaged files and symlink targets are refused.

If it does not open, inspect only this service:

```bash
systemctl --user status promptworks-agency-studio.service
journalctl --user -u promptworks-agency-studio.service -n 50 --no-pager
```

To stop it directly:

```bash
systemctl --user stop promptworks-agency-studio.service
```

If `xdg-open` is missing, install xdg-utils using the distribution package manager (Manjaro: `sudo pacman -S --needed xdg-utils`; Ubuntu: `sudo apt install xdg-utils`). Optional desktop error notifications use notify-send or Zenity, when installed. If no notification tool exists, read the service logs.

If the menu entry was prepared without a running user manager, sign in to a GNOME desktop and rerun `npm run install:studio-launcher`. The `--prepare-only` switch is for staging/verification and does not reload the user manager.

## Security boundaries

The service binds numeric loopback only, with an OS-selected port. A socket inside a 0700 per-user runtime directory (socket mode 0600) is the private desktop control interface. A launch code expires after 60 seconds, is redeemed once through a same-origin POST, and is removed from the URL fragment before redemption. It is not a long-lived API bearer token. A transient launch code can still be visible to local same-user processes or browser infrastructure during launch. The bearer is kept only in the open page's memory, not persisted in URL, config, cookies, browser storage, or logs by the application. This is a trusted single-user local interface, not isolation against malicious code running as the same user.

A normal manually started Studio keeps its previous bearer-token authentication and does not enable the desktop handoff endpoint. The launcher adds no execution permissions. The desktop service's Stop action uses systemd ownership rather than guessing PIDs or killing port occupants.

## Technical references

- [FreeDesktop Desktop Entry Specification](https://specifications.freedesktop.org/desktop-entry/latest/recognized-keys.html)
- [systemd.exec — RuntimeDirectory](https://freedesktop.org/software/systemd/man/latest/systemd.exec.html)
- [xdg-open — default application launcher](https://portland.freedesktop.org/doc/xdg-open.html)
