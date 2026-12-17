# Development and contributions

Antonio is the project owner and developer. Future contributions are governed by LICENSE, including its contribution terms. This document does not modify those terms.

For each change, identify requirement IDs, preserve compatibility, add tests, run npm test, update the feature matrix and changelog, and record limitations. Do not commit credentials or generated dependency directories. Stable release claims require evidence beyond offline mocks.


Keep the root documentation focused on current usage, architecture, requirements, security and release evidence. Link older snapshots via [the history index](docs/HISTORY.md) rather than copying them back into the root. When changing the README, run `node --test test/documentation.test.js` to verify local references and protected Markdown inputs. Keep visual evidence versioned and distinguish promotional artwork from screenshots.
