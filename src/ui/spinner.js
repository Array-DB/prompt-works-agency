// Minimal braille spinner; writes to stderr so it never pollutes piped stdout.
import pc from 'picocolors';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export function spinner(label = 'working…') {
  if (!process.stderr.isTTY) {
    return { stop: () => {}, update: () => {} };
  }
  let i = 0;
  let text = label;
  process.stderr.write('\x1b[?25l'); // hide cursor
  const render = () => {
    process.stderr.write(`\r${pc.blueBright(FRAMES[i])} ${pc.dim(text)}   \r`);
    i = (i + 1) % FRAMES.length;
  };
  render();
  const id = setInterval(render, 80);
  return {
    update(newText) { text = newText; },
    stop(mark = '') {
      clearInterval(id);
      process.stderr.write('\r\x1b[2K'); // clear line
      process.stderr.write('\x1b[?25h'); // show cursor
      if (mark) process.stderr.write(mark + '\n');
    },
  };
}
