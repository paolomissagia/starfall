import { describe, expect, it } from 'vitest';

import { isCorrect as ok, isTypeable } from './answer';

describe('isCorrect', () => {
  it('accepts the exact answer only', () => {
    expect(ok('der Hund', 'der Hund')).toBe(true);
    expect(ok('hund', 'Hund')).toBe(false);
    expect(ok('schon', 'schön')).toBe(false);
    expect(ok('ice cream', 'ice-cream')).toBe(false);
    expect(ok('estrela', 'estrella')).toBe(false);
  });

  it('counts every punctuation mark, also at the end', () => {
    expect(ok('wer?', 'wer?')).toBe(true);
    expect(ok('wer', 'wer?')).toBe(false);
    expect(ok('wer!', 'wer?')).toBe(false);
    expect(ok('Danke.', 'Danke')).toBe(false);
    expect(ok('Es regnet', 'Es regnet.')).toBe(false);
    expect(ok('Gut danke', 'Gut, danke')).toBe(false);
    expect(ok('como estas', '¿cómo estás?')).toBe(false);
    expect(ok("Wie geht's", "Wie geht's?")).toBe(false);
  });

  it('ignores extra spaces, but not missing ones', () => {
    expect(ok('  thank   you ', 'thank you')).toBe(true);
    expect(ok('thankyou', 'thank you')).toBe(false);
    expect(ok('Ça va ?', 'Ça va?')).toBe(true);
    expect(ok('Ça va?', 'Ça va ?')).toBe(true);
  });

  it('treats the same character in another encoding as equal', () => {
    expect(ok('adiós', 'adiós')).toBe(true);
    for (const input of ["Wie geht's?", 'Wie geht´s?', 'Wie geht`s?', 'Wie geht’s?']) {
      expect(ok(input, "Wie geht's?")).toBe(true);
      expect(ok("Wie geht's?", input)).toBe(true);
    }
    expect(ok('"yes" - no', '“yes” – no')).toBe(true);
    expect(ok('was？', 'was?')).toBe(true);
    expect(ok('かみ', 'がみ')).toBe(false);
  });

  it('ignores invisible characters', () => {
    expect(ok('Fahrkarte', 'Fahr­karte​')).toBe(true);
    expect(isTypeable('​ ­')).toBe(false);
    expect(isTypeable('?')).toBe(true);
  });

  it('lets every answer be typed as it is shown', () => {
    for (const s of ['(to)', 'bank (money)', ',', '?', '…', 'ciao (Anna) !', '1,5', '犬、猫']) expect(ok(s, s)).toBe(true);
  });

  it('rejects empty answers', () => {
    expect(ok('', 'hola')).toBe(false);
    expect(ok('   ', 'hola')).toBe(false);
  });
});
