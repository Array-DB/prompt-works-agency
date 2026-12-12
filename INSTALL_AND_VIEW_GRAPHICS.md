# Install Prompt Works and View the Graphics

Install location used below:

```bash
/home/array/Documents
```

## 1. Extract the ZIP

```bash
cd /home/array/Documents
unzip -o ~/Downloads/prompt-works-v1_4_3-search-agents-aesthetic-claude-instructions.zip
cd /home/array/Documents/prompt-works-v1_4_3
```

If the ZIP is somewhere else, replace `~/Downloads/...zip` with the real file path.

## 2. Install dependencies

```bash
npm install
```

## 3. Relink the CLI safely

```bash
rm -f /home/array/.npm-global/bin/pw
rm -f /home/array/.npm-global/bin/prompt-works
npm link
```

## 4. Confirm the command works

```bash
prompt-works --help
```

## 5. See the graphics

Launch the interactive CLI:

```bash
prompt-works
```

The banner graphics appear at the top of the terminal. The `PROMPT` header has a layered look: the upper strokes flicker on load/reload, while the lower strokes stay darker for the shadow effect.

Inside the app, use:

```text
/clear
```

That reloads the banner so the top flicker plays again.

## 6. Test the search tool

```bash
prompt-works search "best local llm models for coding" --agent duckduckgo
prompt-works search "prompt engineering repo" --agent github
prompt-works search "transformers models" --agent huggingface
```

JSON mode:

```bash
prompt-works --json search "prompt engineering repo" --agent github
```

## Included files

- `PromptWorks.md` — Provider-neutral search tool instructions.
- `docs/CLAUDE_SEARCH_TOOL.md` — duplicate copy for docs.
- `assets/prompt-works-preview.png` — image preview of the aesthetic direction.
