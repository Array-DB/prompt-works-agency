// Shared terminal geometry. Leave a gutter to avoid terminal auto-wrap.
export function frameWidth(columns = process.stdout.columns || 80) {
  return Math.max(1, Math.min(100, columns - 2));
}
export function bannerLayout(width, compactWidth) {
  return width >= 88 ? 'wide' : width >= compactWidth + 2 ? 'compact' : 'tiny';
}
export function inputWidth(width) { return Math.max(1, width - 6); }
export function hotkeyText(width) {
  return width >= 60 ? '[ Ctrl+C Exit ]   ·   [ Ctrl+R Collapse all ]'
    : width >= 28 ? '[Ctrl+C] · [Ctrl+R]' : 'Ctrl+C · Ctrl+R';
}
