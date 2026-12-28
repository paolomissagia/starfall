/** Leaves out text in parentheses: it's a tip, not part of the word. Used for what is said and what is typed. */
export function speakable(text: string): string {
  let out = text;
  // Innermost first, so nested parentheses go too.
  for (let before = ''; before !== out; ) {
    before = out;
    // In the middle of a word nothing takes its place: "colo(u)r" is "color".
    out = out.replace(/(?<=\p{L})\([^()]*\)(?=\p{L})/gu, '').replace(/\([^()]*\)/g, ' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}
