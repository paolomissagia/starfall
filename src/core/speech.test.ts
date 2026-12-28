import { expect, it } from 'vitest';

import { speakable } from './speech';

it('leaves out text in parentheses', () => {
  expect(speakable('sie (singolare)')).toBe('sie');
  expect(speakable('(to) eat')).toBe('eat');
  expect(speakable('go (away (now)) please')).toBe('go please');
  expect(speakable('colo(u)r')).toBe('color');
  expect(speakable('Lehrer(in)')).toBe('Lehrer');
  expect(speakable('(all of it)')).toBe('');
});
