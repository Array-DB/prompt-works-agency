# Batch 85
Built from dedicated-chat Batch 84, not the discarded mascot branch.
Stop the old manual Studio and run `systemctl --user stop promptworks-agency-studio.service` before reinstalling the launcher from this directory. Run `npm ci`, then `npm run install:studio-launcher`. Open the GNOME entry or use `npm run studio` (not both). Verify Batch 85 in the header.
Enter sends; Shift+Enter inserts a newline. Existing dedicated route retained. Local model selectors use authenticated GET /g0/models and POST /g0/chat with installed-model validation. Default qwen2.5:3b. No persistent chat history. Local bundled SVGs preferred exclusively. Drawer artwork uses contain and 3:4 tiles.
Focused mocked tests and syntax checks only; live browser, GNOME and Ollama tests outstanding. Model selection does not guarantee every installed model supports chat or fits RAM. No streaming added.
