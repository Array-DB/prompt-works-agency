# Prompt Works — Agent Search Tool Instructions

These instructions tell the agent how to use the Prompt Works search tool from this repository.

## Purpose

Use the `search` command when fresh, domain-related, source-specific, or public research information is needed.

The search tool runs one search agent at a time, digests the results, and returns structured output with:

- `data_points`
- `paired_sets`
- `matched`
- `predicted`

Use the tool to gather evidence before comparing, summarizing, recommending, debugging, or making claims about current information.

## Basic Command

```bash
prompt-works search "<query>" --agent <agent>
```

Example:

```bash
prompt-works search "best local llm models for coding" --agent duckduckgo
```

## Available Agents

Use one agent per command unless the user explicitly asks to run several agents.

- `duckduckgo`
- `brave`
- `google`
- `reddit`
- `github`
- `huggingface`

Recommended usage:

| Agent | Best For |
|---|---|
| `duckduckgo` | General web discovery without setup |
| `brave` | API-backed general web search |
| `google` | Google Custom Search results |
| `reddit` | Real-user opinions, troubleshooting, discussions, community sentiment |
| `github` | Repositories, source code, issues, tools, libraries, examples |
| `huggingface` | AI models, datasets, Spaces, inference demos, ML resources |

## JSON Mode

Prefer JSON mode when the agent needs to parse, rank, compare, or cite results.

```bash
prompt-works --json search "<query>" --agent <agent>
```

Example:

```bash
prompt-works --json search "prompt engineering repo" --agent github
```

## Research Workflow

For broad research, run targeted searches across multiple agents separately.

Example:

```bash
prompt-works --json search "best local llm models for coding 2026" --agent duckduckgo
prompt-works --json search "best local llm models for coding 2026 reddit" --agent reddit
prompt-works --json search "local llm coding assistant repository" --agent github
prompt-works --json search "code generation model" --agent huggingface
```

Then the agent should:

1. Extract the strongest `data_points`.
2. Pair similar claims across agents.
3. Prefer items that appear in `matched`.
4. Treat `predicted` as hypotheses, not confirmed facts.
5. Produce the final answer with confidence levels and clear caveats.

## Output Interpretation

### `data_points`

Individual result facts or useful search items. Treat these as raw evidence.

### `paired_sets`

Related results grouped together. Use these to find overlap, agreement, repeated domains, or duplicated claims.

### `matched`

Items that strongly match the user query or domain intent. Prefer these over weaker hits.

### `predicted`

Likely related items inferred from the result set. Use carefully. Do not present predictions as facts unless verified.

## Agent Selection Rules

Use `duckduckgo` first for broad discovery.

Use `brave` when `BRAVE_SEARCH_API_KEY` is configured and stronger web search is needed.

Use `google` when `GOOGLE_API_KEY` and `GOOGLE_CSE_ID` are configured, or when precise indexed search is preferred.

Use `reddit` when the user asks for opinions, pain points, comparisons, bugs, workarounds, real-world experience, or community sentiment.

Use `github` when the user asks for code, repositories, libraries, examples, issues, stars, open-source tools, or implementation details.

Use `huggingface` when the user asks about AI models, datasets, Spaces, embeddings, fine-tuning, inference demos, or ML benchmarks.

## Domain-Related Strategy

Add domain hints directly into the query when the user is focused on a specific area.

Examples:

```bash
prompt-works --json search "site:github.com retrieval augmented generation agent framework" --agent duckduckgo
prompt-works --json search "RAG agent framework typescript" --agent github
prompt-works --json search "embedding reranker model dataset" --agent huggingface
prompt-works --json search "best RAG framework production reddit" --agent reddit
```

When results from multiple agents agree, confidence is higher.

## Safety and Accuracy Rules

the agent must not assume search results are automatically true.

Before answering:

1. Prefer `matched` results over weak or unrelated results.
2. Verify important claims across at least two agents when possible.
3. Treat Reddit as opinion/community signal, not authoritative proof.
4. Treat GitHub as implementation evidence, not official product documentation unless the repository is official.
5. Treat Hugging Face model pages as model/resource evidence, not universal benchmark proof.
6. Clearly say when evidence is weak, mixed, stale, or incomplete.
7. Never present `predicted` entries as confirmed facts without verification.

## Optional API Keys

Some agents work better with keys.

```bash
export BRAVE_SEARCH_API_KEY="your_key_here"
export GOOGLE_API_KEY="your_key_here"
export GOOGLE_CSE_ID="your_cse_id_here"
export GITHUB_TOKEN="your_github_token_here"
export HF_TOKEN="your_huggingface_token_here"
```

After editing shell config:

```bash
source ~/.zshrc
```

## Good Agent Behavior

the agent should:

- Use one search agent per command.
- Prefer `prompt-works --json search` for structured parsing.
- Run targeted queries instead of vague queries.
- Compare results across agents when confidence matters.
- Separate facts from predictions.
- Explain what was searched when useful.
- Make final recommendations only after digesting search output.

## Example Session

User asks:

> Find the best open-source local coding assistant setup.

the agent should run:

```bash
prompt-works --json search "best open source local coding assistant" --agent duckduckgo
prompt-works --json search "open source local coding assistant repo" --agent github
prompt-works --json search "best local coding assistant reddit" --agent reddit
prompt-works --json search "code generation local model" --agent huggingface
```

Then answer with:

- Best candidates
- Evidence from search results
- Pros and cons
- Confidence level
- Recommended next step

Golden rule: one agent per search, JSON mode for analysis, cross-check before claiming victory.
