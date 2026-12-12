// Simple line-level diff based on Myers' algorithm (shortest edit script).
// Groups adjacent changes into hunks with 3 lines of context on each side.

export function diffLines(oldText, newText) {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const ops = myers(oldLines, newLines);
  return groupIntoHunks(ops, 3);
}

// Returns array of { op: 'eq'|'del'|'add', line, oldIdx?, newIdx? }
function myers(a, b) {
  const N = a.length, M = b.length, MAX = N + M;
  const v = new Map();
  v.set(1, 0);
  const trace = [];
  for (let d = 0; d <= MAX; d++) {
    const snap = new Map(v);
    trace.push(snap);
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))) {
        x = v.get(k + 1) ?? 0;
      } else {
        x = (v.get(k - 1) ?? 0) + 1;
      }
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) { x++; y++; }
      v.set(k, x);
      if (x >= N && y >= M) return backtrack(trace, a, b, d);
    }
  }
  return [];
}

function backtrack(trace, a, b, d) {
  const ops = [];
  let x = a.length, y = b.length;
  for (let D = d; D > 0; D--) {
    const v = trace[D];
    const k = x - y;
    let prevK;
    if (k === -D || (k !== D && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1))) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = v.get(prevK) ?? 0;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      ops.unshift({ op: 'eq', line: a[x - 1], oldIdx: x - 1, newIdx: y - 1 });
      x--; y--;
    }
    if (D > 0) {
      if (x === prevX)      { ops.unshift({ op: 'add', line: b[prevY],     newIdx: prevY    }); }
      else                  { ops.unshift({ op: 'del', line: a[prevX],     oldIdx: prevX    }); }
      x = prevX; y = prevY;
    }
  }
  while (x > 0 && y > 0) {
    ops.unshift({ op: 'eq', line: a[x - 1], oldIdx: x - 1, newIdx: y - 1 });
    x--; y--;
  }
  while (x > 0) { ops.unshift({ op: 'del', line: a[x - 1], oldIdx: x - 1 }); x--; }
  while (y > 0) { ops.unshift({ op: 'add', line: b[y - 1], newIdx: y - 1 }); y--; }
  return ops;
}

function groupIntoHunks(ops, context = 3) {
  const hunks = [];
  let i = 0;
  while (i < ops.length) {
    if (ops[i].op === 'eq') { i++; continue; }

    // Found a change. Walk back `context` eq-lines, forward until no more
    // changes within 2*context of the last one.
    const start = Math.max(0, i - context);
    let end = i;
    while (end < ops.length) {
      if (ops[end].op !== 'eq') { end++; continue; }
      // Look ahead: is there another change within `context*2` lines?
      let nextChange = -1;
      for (let j = end; j < Math.min(ops.length, end + context * 2); j++) {
        if (ops[j].op !== 'eq') { nextChange = j; break; }
      }
      if (nextChange === -1) break;
      end = nextChange + 1;
    }
    const tail = Math.min(ops.length, end + context);
    hunks.push({
      ops: ops.slice(start, tail),
      oldStart: ops[start].oldIdx ?? ops[start].newIdx ?? 0,
      newStart: ops[start].newIdx ?? ops[start].oldIdx ?? 0,
    });
    i = tail;
  }
  return hunks;
}
