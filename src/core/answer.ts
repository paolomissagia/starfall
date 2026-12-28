/**
 * Answer checking. An answer must be typed exactly: capitals, accents and all
 * punctuation count, also at the end. Only these are forgiven:
 *
 * - Extra spaces, also before a punctuation mark ("Ça va ?").
 * - Characters that look the same but are encoded differently: composed and
 *   decomposed accents, full-width forms, curly quotes, the accent keys often
 *   used as an apostrophe, and long dashes.
 * - Invisible characters, which imported cards may have and nobody can type.
 *
 * Every answer accepts itself, so a card can always be answered.
 */

function normalize(s: string): string {
  return s
    .replace(/[­​‎‏⁠﻿]/g, '')
    .replace(/[‘’ʼ´`]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[‐‑‒–—−]/g, '-')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(/ (?=[.,:;!?])/g, '')
    .trim();
}

export function isCorrect(input: string, answer: string): boolean {
  const given = normalize(input);
  return given !== '' && given === normalize(answer);
}

/** Whether there is anything to type. */
export function isTypeable(answer: string): boolean {
  return normalize(answer) !== '';
}
