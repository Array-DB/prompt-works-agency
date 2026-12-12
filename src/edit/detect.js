// Bash-pattern → edit-intent detector.
//
// Looks at a bash command Claude wants to run, and returns either:
//   { kind: 'plain' }                              — just run it normally
//   { kind: 'create', path, content }              — wants to create a new file
//   { kind: 'overwrite', path, content }           — wants to fully rewrite a file
//   { kind: 'sed', path, original, args }          — wants in-place sed (compute diff after dry-run)
//   { kind: 'unknown_write', path, summary }       — looks like a write but we can't extract content
//
// The diff approval UI uses these to show the user what's about to change.

import fs from 'node:fs';

// Heredoc: cat > file <<'EOF' ... EOF  or  cat > file << EOF ... EOF
const HEREDOC_RE = /^\s*cat\s*(>{1,2})\s*([^\s<]+)\s*<<-?\s*['"]?(\w+)['"]?\s*\n([\s\S]*?)\n\3\s*$/;

// Simple echo redirect:  echo "..." > file
const ECHO_RE   = /^\s*(echo|printf)\s+(?:-[neE]+\s+)*('[^']*'|"[^"]*"|\S+)\s*(>{1,2})\s*(\S+)\s*$/;

// sed -i 's/foo/bar/' file   (we'll dry-run sed and diff)
const SED_INPLACE_RE = /^\s*sed\s+(-[a-zE]*i[a-zE]*\b\S*\s*)+(.+?)\s+(\S+)\s*$/;

// tee / dd writes
const TEE_RE = /^\s*tee\s+(?:-a\s+)?(\S+)\b/;

export function detectEdit(cmd) {
  const trimmed = cmd.trim();

  // Heredoc — most common pattern Claude will use.
  const m1 = trimmed.match(HEREDOC_RE);
  if (m1 && /<<\s*['"]\w+['"]/.test(trimmed) && /^[\w./-]+$/.test(m1[2])) {
    const [, redirect, path, , content] = m1;
    const append = redirect === '>>';
    return classifyWrite(path, content + '\n', append);
  }

  // echo / printf redirect.
  const m2 = trimmed.match(ECHO_RE);
  if (m2 && /^echo\s+'[^']*'\s*>{1,2}\s*[\w./-]+$/.test(trimmed)) {
    const [, , quoted, redirect, path] = m2;
    const append = redirect === '>>';
    let content = quoted;
    // Strip wrapping quotes for display only — bash will interpret them at runtime.
    if ((quoted.startsWith('"') && quoted.endsWith('"')) ||
        (quoted.startsWith("'") && quoted.endsWith("'"))) {
      content = quoted.slice(1, -1);
    }
    return classifyWrite(path, content + '\n', append);
  }

  // sed -i — defer; we'll handle this via dry-run elsewhere.
  const m3 = trimmed.match(SED_INPLACE_RE);
  if (m3 && /^'s\/[^\n;]*\/[^\n;]*\/[gip]*'$/.test(m3[2]) && /^[\w./-]+$/.test(m3[3])) {
    const [, , expr, path] = m3;
    if (fs.existsSync(path)) {
      try {
        const original = fs.readFileSync(path, 'utf8');
        return { kind: 'sed', path, original, expr: expr.trim().slice(1, -1) };
      } catch {}
    }
  }

  // Tee — append/overwrite mode.
  const m4 = trimmed.match(TEE_RE);
  if (m4) {
    return { kind: 'unknown_write', path: m4[1], summary: 'tee invocation' };
  }

  // Pipeline-into-file:  something | cat > file   /   something > file
  // Very common when Claude isn't sure how to build content. We can't predict
  // the content statically, so flag as unknown_write.
  if (/[^|]\|\s*(cat|tee)\s*>+\s*\S+/.test(trimmed) || /\s>+\s*[^&|]+\.[a-z0-9]+\s*$/i.test(trimmed)) {
    const guessed = trimmed.match(/\s>+\s*(\S+)\s*$/)?.[1];
    if (guessed) return { kind: 'unknown_write', path: guessed, summary: 'redirected output to file' };
  }

  return { kind: 'plain' };
}

function classifyWrite(path, content, append) {
  if (!fs.existsSync(path)) {
    return { kind: 'create', path, content };
  }
  if (append) {
    return { kind: 'append', path, content };
  }
  return { kind: 'overwrite', path, content };
}
