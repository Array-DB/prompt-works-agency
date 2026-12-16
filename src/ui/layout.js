// Shared terminal geometry. Leave a gutter to avoid terminal auto-wrap.
const dimension = (value, fallback = 1) => Number.isFinite(value) ? Math.max(1, Math.floor(value)) : fallback;
export function frameWidth(columns = process.stdout.columns || 80) {
  return Math.max(1, Math.min(100, dimension(columns, 80) - 4));
}
export function bannerLayout(width, compactWidth) {
  width = dimension(width);
  compactWidth = dimension(compactWidth, 36);
  return width >= 88 ? 'wide' : width >= compactWidth + 2 ? 'compact' : 'tiny';
}
export function inputWidth(width) { return Math.max(1, dimension(width) - 6); }
export function hotkeyText(width) {
  width = dimension(width);
  return width >= 60 ? '[ Ctrl+C Exit ]   ·   [ Ctrl+R Collapse all ]'
    : width >= 28 ? '[Ctrl+C] · [Ctrl+R]' : 'Ctrl+C · Ctrl+R';
}
