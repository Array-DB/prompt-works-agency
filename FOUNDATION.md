# The Agency Foundation

Prompt Works Agency — Agentic AI Framework & Developer Toolkit.
Founded, owned and developed by Antonio. Copyright (c) PromptWorks.
PromptWorks Dual License v1.0.

The framework is the engineering backbone for future PromptWorks AGI-G0 (Ground Zerro) research. Its goal is autonomous agent creation, execution and evaluation, not a claim of achieved AGI.

## Alpha.2 runtime
The SDK exports AgentRuntime and TaskStore. The runtime requests structured actions through the existing provider manager, validates actions, invokes only explicitly registered and authorized host tools, records observations, and stops on completion, failure, cancellation or step exhaustion. No shell tools are registered by default.

## Boundaries
Task checkpoints are JSON records, not automatic recovery. Never replay a pending side effect without reconciliation. Cancellation is cooperative between operations; it cannot interrupt a running provider or tool. Step limits are not token, time or spending limits. Host tools are trusted code, not sandboxed. Model output and observations may contain untrusted instructions. Live providers have not been tested. Legacy CLI execution is unchanged.

## Next milestones
Agent blueprints and factory; lifecycle recovery; provider-native structured actions; resource budgets; evaluation; controlled delegation; persistent memory; versioned learning; Ground Zerro research benchmarks.
