export function compactText(text: string, maxLength = 34): string {
  // Preserve deliberate monospace spacing used by the G2 metric layout.
  const clean = text.replace(/\t/g, " ").trim();
  if (clean.length <= maxLength) {
    return clean;
  }
  return `${clean.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}
