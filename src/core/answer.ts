/**
 * Answer checking.
 *
 * Strict mode only ignores surrounding/duplicate whitespace.
 * Lenient mode also ignores case, accents and punctuation, accepts any
 * alternative (split on ";", ",", " / "), accepts the answer without
 * parenthesised parts ("(to) run" -> "run"), and forgives one typo in
 * answers of 6+ characters.
 *
 * Combining marks are ignored only where they are accents, stress marks or
 * optional vowel points: Latin, Greek, Hebrew (niqqud) and Arabic (harakat;
 * hamza is part of the letter, so أ ؤ ئ stay distinct from ا و ي).
 * In Cyrillic only stress marks on vowels (acute accent) are ignored and ё
 * counts as е; й, ї, ў, ѓ, ќ and ѝ stay distinct letters. In other scripts marks change the letter (Japanese が vs
 * か, Hindi vowel signs), so they are kept.
 *
 * The typo allowance never applies to a Chinese, Japanese or Korean
 * character, where one character is a different word.
 */

/** A letter followed by marks that are safe to ignore. */
const ACCENTED = /([\p{Script=Latin}\p{Script=Greek}\p{Script=Hebrew}])\p{M}+/gu;
/** Arabic harakat (short vowels, tanween, shadda, sukun) and the superscript alef. */
const HARAKAT = /[\u064b-\u0652\u0670]/g;
/** A stress mark (combining acute) on a Cyrillic vowel, checked after ё has become е. */
const CYRILLIC_STRESS = /([аеиоуыэюяієѣ])\u0301/gu;

/** Characters where one change makes a different word, not a typo. */
// Script_Extensions also covers marks shared by these scripts, like the long-vowel mark ー.
const NO_TYPO = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}]/u;
const typoAllowed = (ch: string | undefined) => ch === undefined || !NO_TYPO.test(ch);

/** Alternatives separator. A comma between digits ("1,000") is part of a number, not a separator. */
const ALTERNATIVES = /\s*;\s*|\s+\/\s+|\s*(?:(?<!\d),|,(?!\d))\s*/;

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
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Answers made only of symbols (e.g. "+", "?") keep their symbols.
  return stripped || t;
}

function acceptedAnswers(answer: string, lenient: boolean): string[] {
  const out = new Set<string>([answer]);
  if (lenient) {
    for (const part of answer.split(ALTERNATIVES)) {
      if (part) out.add(part);
    }
    for (const a of [...out]) {
      const withoutParens = a.replace(/\([^)]*\)/g, ' ').trim();
      if (withoutParens) out.add(withoutParens);
      const parensKept = a.replace(/[()]/g, '');
      if (parensKept) out.add(parensKept);
    }
  }
  return [...out];
}

export function isCorrect(input: string, answer: string, lenient: boolean): boolean {
  const given = normalize(input, lenient);
  if (!given) return false;
  return acceptedAnswers(answer, lenient).some((candidate) => {
    const expected = normalize(candidate, lenient);
    if (!expected) return false;
    if (expected === given) return true;
    if (!lenient) return false;
    // Only characters that can have typos count towards the 6-character minimum.
    const typoable = [...expected].filter((ch) => typoAllowed(ch)).length;
    return typoable >= 6 && withinOneEdit(expected, given, typoAllowed);
  });
}

/**
 * True when a and b differ by at most one insertion, deletion or substitution
 * (counted in code points). `allowed` can veto an edit that would change a
 * given character (both sides of a substitution are checked).
 */
export function withinOneEdit(
  left: string,
  right: string,
  allowed: (ch: string | undefined) => boolean = () => true,
): boolean {
  const a = [...left];
  const b = [...right];
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) {
      if (!allowed(a[i])) return false;
      i++;
    } else if (b.length > a.length) {
      if (!allowed(b[j])) return false;
      j++;
    } else {
      if (!allowed(a[i]) || !allowed(b[j])) return false;
      i++;
      j++;
    }
  }
  // A leftover character at the end is the one edit.
  if (i < a.length && !allowed(a[i])) return false;
  if (j < b.length && !allowed(b[j])) return false;
  return edits + (a.length - i) + (b.length - j) <= 1;
}
