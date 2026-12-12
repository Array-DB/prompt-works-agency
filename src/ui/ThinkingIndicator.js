// ThinkingIndicator — an Ink-native braille spinner with rotating label.
//
// Used in the chat input area when the assistant is busy. The frame ticks
// every 80ms via setInterval; we clear the timer on unmount so it doesn't
// linger after the turn finishes.
//
//   <ThinkingIndicator status="Running: npm test" />
//   →  ⠋ Running: npm test         (animates)

import React, { useEffect, useState } from 'react';
import { Text } from 'ink';
import htm from 'htm';

const html = htm.bind(React.createElement);

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const FRAME_MS = 80;

export function ThinkingIndicator({ status }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % FRAMES.length), FRAME_MS);
    return () => clearInterval(id);
  }, []);

  // The status string from the engine can be very specific ("running…",
  // "preparing tool…", etc). We default to "Thinking" when it's empty or
  // looks like a generic placeholder, so the user always sees *something*
  // animated rather than a static "working…".
  const label = (() => {
    const s = (status || '').trim();
    if (!s || s === 'working…' || s === 'thinking…') return 'Thinking';
    return s;
  })();

  return html`
    <${Text}>
      <${Text} color="cyanBright">${FRAMES[frame]}<//>
      <${Text} dimColor> ${label}<//>
    <//>
  `;
}
