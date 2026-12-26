import { describe, expect, it } from 'vitest';
import { isCorrect as ok } from './answer';

describe('isCorrect', () => {
  it('needs the exact answer: capitals, accents and punctuation count', () => {
    expect(ok('adiós', 'adiós')).toBe(true);
    expect(ok('adios', 'adiós')).toBe(false);
    expect(ok('Adiós', 'adiós')).toBe(false);
    expect(ok('hund', 'Hund')).toBe(false);
    expect(ok('ice cream', 'ice-cream')).toBe(false);
    expect(ok('como estas', '¿cómo estás?')).toBe(false);
    expect(ok('estrela', 'estrella')).toBe(false);
    expect(ok('еще', 'ещё')).toBe(false);
  });

  it('ignores commas', () => {
    for (const input of ['Gut, danke', 'Gut danke', 'Gut,danke', 'Gut , danke']) {
      expect(ok(input, 'Gut, danke.')).toBe(true);
      expect(ok(input, 'Gut danke')).toBe(true);
    }
    expect(ok('big large', 'big, large')).toBe(true);
    expect(ok('large, big', 'big, large')).toBe(false);
    expect(ok('Gutdanke', 'Gut, danke')).toBe(false);
    expect(ok('15', '1,5')).toBe(false);
    expect(ok('犬 猫', '犬、猫')).toBe(true);
    expect(ok(',', ',')).toBe(true);
    expect(ok(',', 'hola')).toBe(false);
  });

  it('ignores extra spaces', () => {
    expect(ok('  thank   you ', 'thank you')).toBe(true);
    expect(ok('thankyou', 'thank you')).toBe(false);
  });

  it('ignores the mark at the end of a sentence, but not inside it', () => {
    for (const input of ['Es regnet.', 'Es regnet', 'Es regnet!']) expect(ok(input, 'Es regnet.')).toBe(true);
    expect(ok("Wie geht's", "Wie geht's?")).toBe(true);
    expect(ok('Danke.', 'Danke')).toBe(true);
    expect(ok('Ça va', 'Ça va ?')).toBe(true);
    expect(ok('Wie geht es Ihnen', 'Wie geht es Ihnen? (cortesia)')).toBe(true);
    expect(ok('dove (con movimento)', 'dove? (con movimento)')).toBe(true);
    expect(ok('dove con movimento', 'dove? (con movimento)')).toBe(true);
    expect(ok('Gut, danke', 'Gut, danke.')).toBe(true);
    expect(ok('es regnet', 'Es regnet.')).toBe(false);
    expect(ok('?', '?')).toBe(true);
    expect(ok('?', '!')).toBe(false);
    expect(ok('?', 'hola')).toBe(false);
  });

  it('makes text in parentheses optional', () => {
    for (const input of ['eat', '(to) eat', 'to eat']) expect(ok(input, '(to) eat')).toBe(true);
    for (const input of ['bank', 'bank (money)', 'bank money']) expect(ok(input, 'bank (money)')).toBe(true);
    for (const input of ['color', 'colour']) expect(ok(input, 'colo(u)r')).toBe(true);
    expect(ok('go now', 'go (away) now')).toBe(true);
    expect(ok('bank, shore', 'bank (money), shore')).toBe(true);
    expect(ok('bonjour !', 'bonjour (madame) !')).toBe(true);
    expect(ok('ciao! come va', 'ciao (Anna)! come va?')).toBe(true);
    expect(ok('bank', 'bank (money (cash))')).toBe(true);
    expect(ok('銀行', '銀行（お金）')).toBe(true);
    expect(ok('+', '+ (plus)')).toBe(true);
  });

  it('still checks the rest, and the context if typed', () => {
    expect(ok('money', 'bank (money)')).toBe(false);
    expect(ok('Bank', 'bank (money)')).toBe(false);
    expect(ok('bank (river)', 'bank (money)')).toBe(false);
  });

  it('handles an answer that is all in parentheses', () => {
    expect(ok('to', '(to)')).toBe(true);
    expect(ok('', '(to)')).toBe(false);
    expect(ok('-', '(to)')).toBe(false);
  });

  it('treats the same character in another encoding as equal', () => {
    expect(ok('adiós', 'adiós')).toBe(true);
    expect(ok("don't", 'don’t')).toBe(true);
    for (const input of ['Wie geht´s', 'Wie geht`s', 'Wie geht’s']) expect(ok(input, "Wie geht's?")).toBe(true);
    expect(ok('"yes" - no', '“yes” – no')).toBe(true);
    expect(ok('ガ', 'ガ')).toBe(true);
    expect(ok('かみ', 'がみ')).toBe(false);
  });

  it('can ignore capitals, but nothing else', () => {
    expect(ok('der hund', 'der Hund', true)).toBe(true);
    expect(ok('DER HUND', 'der Hund', true)).toBe(true);
    expect(ok('ÜBUNG', 'die Übung', true)).toBe(false);
    expect(ok('die übung', 'die Übung', true)).toBe(true);
    expect(ok('die ubung', 'die Übung', true)).toBe(false);
    expect(ok('Bank', 'bank (Money)', true)).toBe(true);
    expect(ok('', 'Hund', true)).toBe(false);
  });

  it('rejects empty answers', () => {
    expect(ok('', 'hola')).toBe(false);
    expect(ok('   ', 'hola')).toBe(false);
  });
});
