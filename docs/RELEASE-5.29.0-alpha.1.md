# Prompt Works Agency 5.29.0-alpha.1

Development prerelease · 90 of 131 requirements accepted · 41 open.
[Engineering register](ACCEPTANCE-5.29.md) · Test logs referenced by the original release archive (not checked into this GitHub tree) ·
[Prior operator and migration guide](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/RELEASE-5.28.0-alpha.1.md)

## Install and start

Extract into a new directory. Use Node 24, npm 11, Git and GNU sed.
From Prompt-Works-Agency run

```sh
npm ci
npm test
npm run acceptance
npm run studio -- --offline --research --documents --schedules
```

Open http://127.0.0.1:8765 and enter the printed session token. Stop with
Ctrl+C. No live credentials are needed in offline mode. For an update, stop
all services, back up the entire state directory including SQLite sidecars,
and keep the previous version with its backup. This batch changes no database
schema. A new embedding identity gets a separate cache. To roll back, restore
the previous installation and state together.

## Operator guide

Use `node bin/prompt-works.js search bert --agent github huggingface --limit 3`
for public search. Search results are untrusted. DuckDuckGo challenges are
reported as errors. Never submit private information in a search query.

For headless inference with a local llama.cpp server, set OPENAI_BASE_URL to
the server's loopback /v1 endpoint, OPENAI_API_KEY to its private key through
the host secret store, and LOCAL_MODEL to the exact model alias. Run

```sh
node bin/prompt-works.js --provider openai --model "$LOCAL_MODEL" agents task assistant "Explain a Git commit in one sentence" --local-json --store ./tasks
```

This opt-in mode accepts only a final answer. It never grants tools. A model
that cannot follow the response contract can fail a task. Review results
before relying on them. See [the security boundaries](../SECURITY.md).

## Developer guide

- Call ToolEngine.registerSearch with a tool ID and explicit agents and limit.
  The caller also needs the normal agent and host grants. Only query is a
  model input. See scripts/live-search.mjs for the complete invocation.
- DeveloperToolkit.githubSnapshot accepts an owner/repository string and
  returns a public branch, commit SHA, subject and URL. No private repository
  or write authorization is used.
- In the source tree, ProviderManager.registerLocal takes id, model, baseUrl
  and apiKey. Use a unique ID and an authenticated 127.0.0.1 endpoint.
  Pass the manager and explicit routing to createFoundation. Examples in
  scripts/local-inference.mjs and scripts/live-providers.mjs exercise pins,
  monitoring, outage recovery and deletion of test credentials.
- Configure miniLMEmbeddings with a trusted host runtime, Tokenizer class
  and the pinned model and tokenizer paths. Use it as embeddingProvider or
  as the embedding option on document retrieval. Await provider.close()
  after closing consumers. See scripts/live-embeddings.mjs.
- Set requireCitations on runWithKnowledge to require tool-free inference
  with current evidence. A valid citation proves the referenced passage
  exists, not that every generated claim follows from it. The live example
  in scripts/live-rag.mjs uses SDK ingestion and a Studio-backed agent.

## Evidence and limits

409 regression tests passed, zero skipped. Build, lint, typecheck, smoke,
pack inspection, Chromium 158, both terminal checks and browser-tool checks
passed. npm audit reported zero known vulnerabilities for the core package.
No production dependency version changed. Optional validation runtimes and
model files are separate from that audit and are not redistributed.

The 15 decisions added since 5.28 cover 01.07, 02.01, 03.10, 04.03, 04.06,
04.07, 04.09, 04.11, 05.04, 06.07, 08.05, 08.06, 08.07, 08.11 and 11.10.

- Search (historical archive log: `checks-5.29/live-search.log`; not present in this GitHub tree) records three GitHub and three Hub
  results plus the public nodejs/node branch and observed commit.
- Provider run (historical archive log: `checks-5.29/live-providers.log`; not present in this GitHub tree) records real Qwen and SmolLM
  inference, 401 denial, model pins and actual server stop/restart. These are
  local compatible servers. No hosted account, cost or billing proof follows.
- Planning (historical archive log: `checks-5.29/live-planning.log`; not present in this GitHub tree) records the generated graph.
  Review confirmed one schema prerequisite, two independent implementation
  and malformed-input testing branches, and a release decision joining both
  within eight steps. The graph did not execute. Earlier malformed, cyclic
  and duplicate-ID attempts remain recorded. One benchmark does not establish
  general model reliability.
- Embeddings (historical archive log: `checks-5.29/live-embeddings.log`; not present in this GitHub tree) reports 12/12 top-ranked
  matches for both memory and documents before and after reopening. This
  is a small authored English sample. RAG (historical archive log: `checks-5.29/live-rag.log`; not present in this GitHub tree)
  returned the correct locker and citation from two records, then denied the
  deleted citation. Earlier failed attempts are included alongside the logs.
- The initial manager regression came from private fields on prototype-based
  adapters. Adapter identity now uses a WeakSet. The first free-form CLI
  model tried an unauthorized tool. The CLI blocked it. Local JSON mode
  constrains tool-free replies. No test assertions were weakened.

## Reproduce the optional live checks

Use a separate trusted directory named live beside the extracted project.
Tools were run on Linux x64. Reserve local ports 18329 and 18330. Place the
verified llama.cpp b13171 Ubuntu x64 distribution under live/llama with
llama-server and its libraries together. Download models separately in
accordance with their licenses. The scripts use the following files.

| File under live | Source | SHA-256 |
|---|---|---|
| llama archive | [b13171](https://github.com/ggml-org/llama.cpp/releases/download/b13171/llama-b13171-bin-ubuntu-x64.tar.gz) | 9dfd06783e12d2d03db426fa77497f380acea847b8b3ce1c24b9d6b11b401e9b |
| qwen.gguf | [Qwen 0.5B](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf) | 74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db |
| larger.gguf | [Qwen 1.5B](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf) | 6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e |
| smol.gguf | [SmolLM2 135M](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf) | 2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d |

```sh
npm install --prefix ../live --ignore-scripts --save-exact onnxruntime-node@1.21.0 @huggingface/tokenizers@0.2.0 @xcidos/genesis-memory-model@0.1.0-alpha.1
node scripts/live-search.mjs
node scripts/live-embeddings.mjs ../live
node scripts/live-providers.mjs ../live
node scripts/live-planning.mjs ../live larger.gguf
node scripts/live-rag.mjs ../live
```

## Next unfinished requirement

Run `npm run release:check`. Expected exit 1 at 02.02, Agent Clean.
Run `node --test test/clean-batch.test.js test/maintain-order.test.js`,
then `python scripts/maintenance-check.py`. Inspect src/protocols/clean-batch.js
and src/ui/App.js. On a disposable Manjaro account exercise the real inventory,
review, approval, collision, interruption and rollback paths. Verify references
before changes. Do not apply to a personal home during testing. The initial
systemd user verification lacked a working directory. Direct ExecStart and
calendar checks passed. Actual timer activation remains unverified.

Reddit returned 403 and DuckDuckGo did not return usable search results.
Hosted model credentials, billing evidence, workstation-specific execution,
independent security review and the remaining register items are outstanding.
Preserve the release block until every required check has evidence.
