import { describe, expect, it } from 'vitest';
import { isCorrect } from './answer';

describe('isCorrect (lenient)', () => {
  const ok = (input: string, answer: string) => isCorrect(input, answer, true);

  it('ignores case, accents, punctuation and spacing', () => {
    expect(ok('  Adios ', 'adiós')).toBe(true);
    expect(ok('thank you!', 'Thank you')).toBe(true);
    expect(ok('pequeno', 'pequeño')).toBe(true);
  });

  it('treats parenthesised parts as optional', () => {
    expect(ok('eat', '(to) eat')).toBe(true);
    expect(ok('to eat', '(to) eat')).toBe(true);
    expect(ok('color', 'colo(u)r')).toBe(true);
    expect(ok('colour', 'colo(u)r')).toBe(true);
    expect(ok('-', '(to)')).toBe(false);
    expect(ok('+', '+ (plus)')).toBe(true);
  });

  it('requires every word of an answer that lists several', () => {
    expect(ok('big', 'big, large')).toBe(false);
    expect(ok('morning', 'tomorrow; morning')).toBe(false);
    expect(ok('he', 'he / she')).toBe(false);
    expect(ok('big large', 'big, large')).toBe(true);
    expect(ok('big large', 'big,large')).toBe(true);
    expect(ok('he she', 'he / she')).toBe(true);
  });

  it('accepts punctuation inside a word as is, as a space or left out', () => {
    for (const input of ['ice-cream', 'ice cream', 'icecream']) expect(ok(input, 'ice-cream')).toBe(true);
    expect(ok('ice-cream', 'ice cream')).toBe(true);
    expect(ok('email', 'e-mail')).toBe(true);
    expect(ok('dont eat ice cream', "don't eat ice-cream")).toBe(true);
    expect(ok('icecream', 'ice cream')).toBe(false);
  });

  it('does not forgive typos', () => {
    expect(ok('estrela', 'estrella')).toBe(false);
    expect(ok('cansado', 'cansada')).toBe(false);
    expect(ok('おはようございま', 'おはようございます')).toBe(false);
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

  it('treats a comma between digits as part of a number', () => {
    expect(ok('1', '1,000')).toBe(false);
    expect(ok('000', '1,000')).toBe(false);
    expect(ok('1000', '1,000')).toBe(true);
    expect(ok('1,000', '1,000')).toBe(true);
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
