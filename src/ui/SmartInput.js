// SmartInput: text input with history navigation (↑/↓) and ghost-text
// autosuggest from history (Tab or → to accept).
//
// Drop-in replacement for ink-text-input — same value/onChange/onSubmit API
// plus optional `history` array prop and `onHistoryAppend` callback.

import React, { useState, useEffect, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import htm from 'htm';
import { suggestFromHistory } from '../history/store.js';

const html = htm.bind(React.createElement);

export function SmartInput({
  value, onChange, onSubmit,
  placeholder = '',
  history = [],
  focus = true,
  width = 0,        // available render width in cols; 0 = unlimited (no scroll)
}) {
  // Cursor position in the value string.
  const [cursor, setCursor] = useState(value.length);
  // History navigation index. null = not navigating; 0..N points to history[].
  const [histIdx, setHistIdx] = useState(null);
  // Snapshot of in-progress text when user starts navigating, so ↓ all the
  // way back returns the original draft.
  const draft = useRef('');

  // Keep cursor pinned to end on every value change (typical CLI behavior).
  useEffect(() => {
    if (cursor > value.length) setCursor(value.length);
  }, [value]);

  // Derive ghost suggestion from current value + history.
  const suggestion = (focus && value && histIdx === null)
    ? suggestFromHistory(value, history)
    : null;

  useInput((input, key) => {
    if (!focus) return;

    // ── submit ─────────────────────────────────────────────────────────────
    if (key.return) {
      const v = value;
      setCursor(0);
      setHistIdx(null);
      draft.current = '';
      onSubmit?.(v);
      return;
    }

    // ── history navigation ─────────────────────────────────────────────────
    if (key.upArrow) {
      if (history.length === 0) return;
      if (histIdx === null) {
        draft.current = value;
        const newIdx = history.length - 1;
        setHistIdx(newIdx);
        const v = history[newIdx];
        onChange(v);
        setCursor(v.length);
      } else if (histIdx > 0) {
        const newIdx = histIdx - 1;
        setHistIdx(newIdx);
        const v = history[newIdx];
        onChange(v);
        setCursor(v.length);
      }
      return;
    }
    if (key.downArrow) {
      if (histIdx === null) return;
      if (histIdx < history.length - 1) {
        const newIdx = histIdx + 1;
        setHistIdx(newIdx);
        const v = history[newIdx];
        onChange(v);
        setCursor(v.length);
      } else {
        // Walk past end → restore draft
        setHistIdx(null);
        const v = draft.current;
        onChange(v);
        setCursor(v.length);
      }
      return;
    }

    // ── accept ghost suggestion ────────────────────────────────────────────
    if ((key.tab || key.rightArrow) && suggestion && cursor === value.length) {
      const v = suggestion.match;
      onChange(v);
      setCursor(v.length);
      setHistIdx(null);
      return;
    }

    // ── cursor movement ────────────────────────────────────────────────────
    if (key.leftArrow)  { setCursor(Math.max(0, cursor - 1)); return; }
    if (key.rightArrow) { setCursor(Math.min(value.length, cursor + 1)); return; }
    if (key.ctrl && input === 'a') { setCursor(0);            return; }
    if (key.ctrl && input === 'e') { setCursor(value.length); return; }

    // ── delete ─────────────────────────────────────────────────────────────
    if (key.backspace || key.delete) {
      if (cursor === 0) return;
      const v = value.slice(0, cursor - 1) + value.slice(cursor);
      onChange(v);
      setCursor(cursor - 1);
      setHistIdx(null);
      return;
    }

    // ── kill line (Ctrl-U) ─────────────────────────────────────────────────
    if (key.ctrl && input === 'u') {
      onChange('');
      setCursor(0);
      setHistIdx(null);
      return;
    }

    // ── plain insert ───────────────────────────────────────────────────────
    if (input && !key.ctrl && !key.meta) {
      const v = value.slice(0, cursor) + input + value.slice(cursor);
      onChange(v);
      setCursor(cursor + input.length);
      setHistIdx(null);
    }
  }, { isActive: focus });

  // ── render ─────────────────────────────────────────────────────────────
  // For long values that exceed the available width, slide a window over the
  // string so the cursor stays visible (typical readline behaviour). The
  // window is the visible portion; `windowStart` is the offset into the full
  // string. We also include the ghost suggestion in the layout, dimmed.
  const ghost = (suggestion && cursor === value.length) ? suggestion.suffix : '';
  const fullText = value + ghost;
  const showWidth = width > 0 ? Math.max(1, width - 1) : fullText.length + 1;

  // Compute a window that keeps `cursor` visible. Bias the window to put the
  // cursor near the right side when there's text to scroll past.
  let windowStart = 0;
  if (fullText.length + 1 > showWidth) {
    // We need to scroll. Aim to keep the cursor at column showWidth - margin.
    const margin = 4;
    if (cursor >= showWidth - margin) {
      windowStart = Math.max(0, cursor - (showWidth - margin));
    }
    // Don't scroll past the end.
    windowStart = Math.min(windowStart, fullText.length + 1 - showWidth);
  }

  const visStart = windowStart;
  const visEnd   = windowStart + showWidth;
  const cursorVis = cursor - visStart;

  // Slice into pre-cursor / cursor-char / post-cursor sections within window.
  const visBefore = value.slice(visStart, Math.min(cursor, visEnd));
  const visAt     = (cursor >= visStart && cursor < visEnd)
    ? (value.slice(cursor, cursor + 1) || ' ')
    : '';
  const visAfterValue = value.slice(Math.max(cursor + 1, visStart), visEnd);
  // Ghost suggestion fits whatever space is left after the value within the window.
  const ghostStart = Math.max(value.length, visStart);
  const ghostEnd   = visEnd;
  const visGhost   = ghost.slice(Math.max(0, ghostStart - value.length), Math.max(0, ghostEnd - value.length));

  if (!value) {
    // Empty: show placeholder with cursor at start, but truncate the
    // placeholder to fit the window so it doesn't wrap.
    const ph = (width > 0 && placeholder.length > showWidth)
      ? placeholder.slice(0, Math.max(0, showWidth - 1)) + '…'
      : placeholder;
    return html`
      <${Box}>
        <${Text} inverse> <//>
        <${Text} dimColor>${ph}<//>
      <//>
    `;
  }

  return html`
    <${Box}>
      <${Text}>${visBefore}<//>
      ${visAt && html`<${Text} inverse>${visAt}<//>`}
      <${Text}>${visAfterValue}<//>
      ${visGhost && html`<${Text} dimColor>${visGhost}<//>`}
    <//>
  `;
}
