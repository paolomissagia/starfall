/**
 * Answer checking. An answer must be typed exactly: capitals, accents and
 * other punctuation count. Only these are optional:
 *
 * - Extra spaces.
 * - Commas. The cards have none, but players may type them.
 * - The full stop, question mark or exclamation mark at the end.
 * - Text in parentheses, which decks use for context ("bank (money)"). It can
 *   be left out, or typed with or without the parentheses.
 *
 * Characters that look the same but are encoded differently are the same:
 * composed and decomposed accents, full-width forms, curly quotes, the accent
 * keys often used as an apostrophe, and long dashes.
 *
 * With `ignoreCase`, a setting that is off by default, capitals don't count.
 */

function normalize(s: string): string {
  const text = s
    .replace(/[‘’ʼ´`]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[‐‑‒–—−]/g, '-')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  // An answer that is only a comma is kept.
  return text.replace(/[\s,、،]+/g, ' ').trim() || text;
}

/** An answer that is only marks is kept. */
function withoutEndMark(s: string): string {
  return s.replace(/\s*[.!?。]+$/, '') || s;
}

function acceptedAnswers(answer: string): string[] {
  const full = normalize(answer);
  let without = full;
  // Innermost first, so nested parentheses go too.
  for (let before = ''; before !== without; ) {
    before = without;
    without = without.replace(/\([^()]*\)/g, '');
  }
  without = normalize(without);
  // "ciao (Anna)! come va?" leaves a space before the exclamation mark.
  const closedUp = without.replace(/ ([:!?])/g, '$1');
  // "dove? (con movimento)" also accepts "dove (con movimento)" without the question mark.
  const noMarkBeforeParen = normalize(full.replace(/\s*[.!?。]+(?=\s*\()/g, ''));
  return [
    full,
    without,
    closedUp,
    normalize(full.replace(/[()]/g, '')),
    noMarkBeforeParen,
    normalize(noMarkBeforeParen.replace(/[()]/g, '')),
  ].filter(Boolean);
}

export function isCorrect(input: string, answer: string, ignoreCase = false): boolean {
  if (ignoreCase) return isCorrect(input.toLowerCase(), answer.toLowerCase());
  const given = normalize(input);
  return given !== '' && acceptedAnswers(answer).some((a) => withoutEndMark(a) === withoutEndMark(given));
}
