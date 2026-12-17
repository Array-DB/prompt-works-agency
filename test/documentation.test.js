// Documentation integrity regression. Run from any working directory:
// node --test test/documentation.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(resolve(root, path), 'utf8');

// These documents are consumed by runtime components, acceptance scripts,
// protocol loaders, packaging, agent knowledge, or example-vault setup.
const required = [
  'README.md', 'AGENTS.md', 'PromptWorks.md', 'ARCHITECTURE.md',
  'FOUNDATION.md', 'FEATURE-MATRIX.md', 'ROADMAP.md',
  'ALPHA19-APPLICATION-RUNTIME.md', 'docs/ACCEPTANCE-5.29.md',
  'docs/AGENCY.md', 'docs/GROUND-ZERRO.md', 'docs/DESKTOP-LAUNCHER.md',
  'docs/RELEASE-5.29.0-alpha.1.md',
  'src/protocols/agent-clean.md', 'src/protocols/maintain-order.md',
  'examples/obsidian-vault/Home.md',
  'examples/obsidian-vault/Prompt Works Journals.md',
  'examples/obsidian-vault/Templates/Project Entry.md',
  'examples/obsidian-vault/Templates/Daily Review.md',
  'examples/obsidian-vault/Reviews/Review Log.md'
];

test('documentation and packaging preserve required Markdown inputs', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const path of new Set([
    ...required,
    ...pkg.files.filter(path => path.endsWith('.md'))
  ])) {
    assert.ok(read(path).trim(), `Missing or empty Markdown input: ${path}`);
  }
});

const maintained = [
  'README.md', 'ARCHITECTURE.md', 'CHANGES.md', 'CONTRIBUTING.md',
  'FEATURE-MATRIX.md', 'ROADMAP.md', 'SECURITY.md', 'ALPHA19-APPLICATION-RUNTIME.md',
  'docs/GITHUB-BRAND-GUIDE.md', 'docs/HISTORY.md',
  'docs/RELEASE-5.29.0-alpha.1.md', 'ground-zerro/README.md',
  'assets/branding/README.md'
];

test('maintained documentation links and image paths resolve locally', () => {
  for (const path of maintained) {
    // Ignore fenced code, external URLs and same-page fragments. GitHub image
    // and Markdown paths are checked; remote archives are reviewed separately.
    const markdown = read(path).replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    const destinations = [
      ...Array.from(markdown.matchAll(/\]\(([^)\s]+)\)/g), match => match[1]),
      ...Array.from(markdown.matchAll(/\b(?:src|href)="([^"]+)"/g), match => match[1])
    ];
    for (const dest of destinations) {
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(dest)) continue;
      const link = decodeURIComponent(dest.split('#')[0]);
      const target = resolve(root, dirname(path), link);
      const fromRoot = relative(root, target);
      assert.ok(!isAbsolute(fromRoot) && fromRoot !== '..' &&
        !fromRoot.startsWith('..' + sep), `${path}: link escapes repository: ${dest}`);
      assert.ok(existsSync(target), `${path}: unresolved local link: ${dest}`);
    }
  }
});

test('pinned archive and new graphics are present', () => {
  const index = read('docs/HISTORY.md');
  assert.match(index, /github\.com\/Array-DB\/prompt-works-agency\/tree\/[a-f0-9]{40}/);
  for (const path of [
    'assets/branding/repository-architecture.svg',
    'assets/branding/repository-release-evidence.svg'
  ]) {
    assert.match(read(path), /<title[^>]*>[^<]+<\/title>/);
    assert.ok(read('README.md').includes(path), `README does not display ${path}`);
  }
});
