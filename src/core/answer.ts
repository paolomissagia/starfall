/**
 * Answer checking.
 *
 * Strict mode only ignores surrounding/duplicate whitespace.
 * Lenient mode also ignores case, accents and punctuation, and accepts the
 * answer without parenthesised parts ("(to) run" -> "run"). Punctuation inside
 * a word can be typed as is, as a space or left out ("ice-cream", "ice cream",
 * "icecream"). Typos are wrong, and an answer listing several words has to be
 * typed in full.
 *
 * Combining marks are ignored only where they are accents, stress marks or
 * optional vowel points: Latin, Greek, Hebrew (niqqud) and Arabic (harakat;
 * hamza is part of the letter, so أ ؤ ئ stay distinct from ا و ي).
 * In Cyrillic only stress marks on vowels (acute accent) are ignored and ё
 * counts as е; й, ї, ў, ѓ, ќ and ѝ stay distinct letters. In other scripts marks change the letter (Japanese が vs
 * か, Hindi vowel signs), so they are kept.
 */

/** A letter followed by marks that are safe to ignore. */
const ACCENTED = /([\p{Script=Latin}\p{Script=Greek}\p{Script=Hebrew}])\p{M}+/gu;
/** Arabic harakat (short vowels, tanween, shadda, sukun) and the superscript alef. */
const HARAKAT = /[\u064b-\u0652\u0670]/g;
/** A stress mark (combining acute) on a Cyrillic vowel, checked after ё has become е. */
const CYRILLIC_STRESS = /([аеиоуыэюяієѣ])\u0301/gu;

/** Stands for punctuation between two characters with no space around it. */
const JOINER = '\0';

function normalize(s: string, lenient: boolean): string {
  let t = s.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!lenient) return t;
  t = t
    .toLowerCase()
    .normalize('NFD')
    .replace(ACCENTED, '$1')
    .replace(HARAKAT, '')
    .replace(/е\u0308/g, 'е')
    .replace(CYRILLIC_STRESS, '$1')
    .normalize('NFC');
  const stripped = t
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, (run) => (/\s/.test(run) ? ' ' : JOINER))
    .replace(/^[ \0]|[ \0]$/g, '');
  // Answers made only of symbols (e.g. "+", "?") keep their symbols.
  return stripped || t;
}

function acceptedAnswers(answer: string, lenient: boolean): string[] {
  if (!lenient) return [answer];
  // The "-" keeps "colo(u)r" one word: it reads as punctuation inside it.
  const withoutParens = answer
    .replace(/(?<=[^\s)])\([^)]*\)(?=[^\s(])/g, '-')
    .replace(/\([^)]*\)/g, ' ')
    .trim();
  return withoutParens ? [answer, withoutParens] : [answer];
}

/** Compares normalized texts; a joiner on either side also matches a space or nothing. */
function sameText(a: string, b: string): boolean {
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else if (a[i] === JOINER) {
      i++;
      if (b[j] === ' ') j++;
    } else if (b[j] === JOINER) {
      j++;
      if (a[i] === ' ') i++;
    } else {
      return false;
    }
  }
  return true;
}

export function isCorrect(input: string, answer: string, lenient: boolean): boolean {
  const given = normalize(input, lenient);
  if (!given) return false;
  return acceptedAnswers(answer, lenient).some((candidate) => sameText(given, normalize(candidate, lenient)));
}
