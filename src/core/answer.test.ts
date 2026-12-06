import { describe, expect, it } from 'vitest';
import { isCorrect, withinOneEdit } from './answer';

describe('isCorrect (lenient)', () => {
  const ok = (input: string, answer: string) => isCorrect(input, answer, true);

  it('ignores case, accents, punctuation and spacing', () => {
    expect(ok('  Adios ', 'adiós')).toBe(true);
    expect(ok('thank you!', 'Thank you')).toBe(true);
    expect(ok('pequeno', 'pequeño')).toBe(true);
  });

  it('accepts alternatives and optional parentheses', () => {
    expect(ok('morning', 'tomorrow; morning')).toBe(true);
    expect(ok('tomorrow', 'tomorrow; morning')).toBe(true);
    expect(ok('big', 'big, large')).toBe(true);
    expect(ok('eat', '(to) eat')).toBe(true);
    expect(ok('to eat', '(to) eat')).toBe(true);
  });

  it('forgives one typo only on longer answers', () => {
    expect(ok('estrela', 'estrella')).toBe(true);
    expect(ok('gat', 'gato')).toBe(false);
    expect(ok('estrrela', 'estrella')).toBe(false);
  });

  it('rejects empty and wrong answers', () => {
    expect(ok('', 'hola')).toBe(false);
    expect(ok('   ', 'hola')).toBe(false);
    expect(ok('adios', 'hola')).toBe(false);
  });

  it('keeps marks that change the letter outside Latin and Greek', () => {
    expect(ok('かみ', 'がみ')).toBe(false);
    expect(ok('がみ', 'がみ')).toBe(true);
    expect(ok('ガ', 'ガ')).toBe(true);
    expect(ok('का', 'कि')).toBe(false);
    expect(ok('कि', 'कि')).toBe(true);
  });

  it('ignores optional Hebrew and Arabic vowel points', () => {
    expect(ok('שלום', 'שָׁלוֹם')).toBe(true);
    expect(ok('كتب', 'كَتَبَ')).toBe(true);
  });

  it('keeps Arabic hamza letters distinct', () => {
    expect(ok('سوال', 'سؤال')).toBe(false);
    expect(ok('ي', 'ئ')).toBe(false);
    expect(ok('سؤال', 'سُؤَال')).toBe(true);
  });

  it('still ignores Greek accents', () => {
    expect(ok('καλημερα', 'καλημέρα')).toBe(true);
  });

  it('ignores Russian stress marks and ё', () => {
    expect(ok('молоко', 'молоко́')).toBe(true);
    expect(ok('еще', 'ещё')).toBe(true);
    expect(ok('еще', 'ещё́')).toBe(true);
  });

  it('keeps й, ї and ў distinct from и, і and у', () => {
    expect(ok('мои', 'мой')).toBe(false);
    expect(ok('мой', 'мой')).toBe(true);
    expect(ok('і', 'ї')).toBe(false);
    expect(ok('гавол', 'ѓавол')).toBe(false);
    expect(ok('и', 'ѝ')).toBe(false);
  });

  it('does not forgive a typo in Chinese, Japanese or Korean', () => {
    expect(ok('おはようござる', 'おはようございます')).toBe(false);
    expect(ok('ありがとうござい', 'ありがとうございます')).toBe(false);
    expect(ok('图书馆管理员', '图书馆管理处')).toBe(false);
    expect(ok('おはようございま', 'おはようございます')).toBe(false);
    expect(ok('コーヒ and milk', 'コーヒー and milk')).toBe(false);
  });

  it('keeps the typo allowance for the Latin part of a mixed answer', () => {
    expect(ok('tokyo staton 東京', 'tokyo station 東京')).toBe(true);
    expect(ok('tokyo station 東亰', 'tokyo station 東京')).toBe(false);
    expect(ok('tokyo station 東', 'tokyo station 東京')).toBe(false);
  });

  it('treats a comma between digits as part of a number', () => {
    expect(ok('1', '1,000')).toBe(false);
    expect(ok('000', '1,000')).toBe(false);
    expect(ok('1000', '1,000')).toBe(true);
    expect(ok('1,000', '1,000')).toBe(true);
    expect(ok('apples', 'apples,2 pears')).toBe(true);
  });

  it('handles symbol-only answers', () => {
    expect(ok('+', '+')).toBe(true);
    expect(ok('-', '+')).toBe(false);
  });
});

describe('isCorrect (strict)', () => {
  it('requires exact text apart from whitespace', () => {
    expect(isCorrect(' adiós ', 'adiós', false)).toBe(true);
    expect(isCorrect('adios', 'adiós', false)).toBe(false);
    expect(isCorrect('Adiós', 'adiós', false)).toBe(false);
  });
});

describe('withinOneEdit', () => {
  it('detects single edits', () => {
    expect(withinOneEdit('abc', 'abc')).toBe(true);
    expect(withinOneEdit('abc', 'abd')).toBe(true);
    expect(withinOneEdit('abc', 'ab')).toBe(true);
    expect(withinOneEdit('abc', 'xabc')).toBe(true);
    expect(withinOneEdit('abc', 'acb')).toBe(false);
    expect(withinOneEdit('abc', 'a')).toBe(false);
  });

  it('counts characters outside the BMP as one edit', () => {
    expect(withinOneEdit('a😀b', 'a😃b')).toBe(true);
    expect(withinOneEdit('a😀b', 'ab')).toBe(true);
  });
});
