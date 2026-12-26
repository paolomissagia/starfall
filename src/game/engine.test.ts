import { describe, expect, it, vi } from 'vitest';

import {
  Engine,
  fallbackClusters,
  laneWidth,
  MAX_LINES,
  wrapText,
  type GameEvents,
  type GameResult,
} from './engine';

const cards = [
  { front: 'hola', back: 'hello' },
  { front: 'gato', back: 'cat' },
  { front: 'perro', back: 'dog' },
];

function setup(count = 3, otherAnswers: string[][] = [], ignoreCase = false) {
  const events = {
    hud: vi.fn(),
    correction: vi.fn(),
    correctionDone: vi.fn(),
    feedback: vi.fn(),
    graded: vi.fn(),
    over: vi.fn(),
  } satisfies GameEvents;
  // 9px per character is close enough to the real font for layout tests.
  const engine = new Engine({ cards: cards.slice(0, count), otherAnswers, ignoreCase }, (s) => s.length * 9);
  engine.listen(events);
  engine.resize(400, 800);
  return { engine, events, result: (): GameResult => events.over.mock.calls[0][0] };
}

function step(engine: Engine, seconds: number) {
  for (let t = 0; t < seconds; t += 0.05) engine.update(0.05);
}

describe('Engine', () => {
  it('spawns rocks inside the centred lane', () => {
    const { engine } = setup();
    step(engine, 1);
    const [m] = engine.meteors;
    const lane = laneWidth(400);
    expect(m.x - m.face.w / 2).toBeGreaterThanOrEqual((400 - lane) / 2 - 0.01);
    expect(m.x + m.face.w / 2).toBeLessThanOrEqual((400 + lane) / 2 + 0.01);
  });

  it('spawns rocks fully below the HUD and fades them in', () => {
    const { engine } = setup();
    engine.resize(400, 800, 740, 70);
    step(engine, 0.7);
    const [m] = engine.meteors;
    expect(engine.bottom(m) - m.face.h).toBeGreaterThanOrEqual(70);
    expect(engine.fadeIn(m)).toBeLessThan(1);
    step(engine, 1);
    expect(engine.fadeIn(m)).toBe(1);
  });

  it('keeps relative height when the play area shrinks (keyboard opens)', () => {
    const { engine } = setup();
    step(engine, 4);
    const m = engine.meteors[0];
    const before = m.progress;
    engine.resize(400, 450);
    expect(m.progress).toBe(before);
    expect(engine.bottom(m)).toBeLessThan(engine.surfaceY(m.x));
  });

  it('destroys the matching rock and scores', () => {
    const { engine } = setup();
    step(engine, 1);
    const m = engine.meteors[0];
    expect(engine.submit(` ${m.answer} `)).toBe('correct');
    expect(engine.meteors).toHaveLength(0);
    expect(engine.hud().score).toBeGreaterThan(0);
  });

  it('says which card appeared, was answered, peeked at or missed', () => {
    const { engine, events } = setup();
    step(engine, 1);
    engine.submit('hello');
    step(engine, 1);
    const m = engine.meteors[0];
    engine.peek(m.x, engine.bottom(m) - m.face.h / 2);
    engine.submit('nope');
    step(engine, 60);
    expect(events.feedback.mock.calls).toEqual([
      ['appear', 0],
      ['correct', 0],
      ['appear', 1],
      ['peek', 1],
      ['wrong', 1],
      ['impact', 1],
    ]);
  });

  it('ignores capitals only when asked to, also when retyping', () => {
    const strict = setup(1).engine;
    step(strict, 1);
    expect(strict.submit('HELLO')).toBe('wrong');

    const { engine } = setup(1, [['Hi']], true);
    step(engine, 1);
    expect(engine.submit('hI')).toBe('other');
    step(engine, 60);
    expect(engine.state).toBe('correction');
    expect(engine.submit('HELLO')).toBe('correct');
    step(engine, 1);
    expect(engine.submit('Hello')).toBe('correct');
  });

  it('requires retyping after an impact, then continues', () => {
    const { engine, events } = setup();
    step(engine, 1);
    const answer = engine.meteors[0].answer;
    step(engine, 30);
    expect(events.correction).toHaveBeenCalledWith(expect.any(String), answer, 0);
    expect(engine.state).toBe('correction');
    expect(engine.submit('   ')).toBe('empty');
    expect(engine.submit('nope')).toBe('wrong');
    expect(engine.submit(answer)).toBe('correct');
    expect(engine.state).toBe('playing');
  });

  it('peeking reveals the answer for a moment and halves the score', () => {
    const { engine } = setup();
    step(engine, 3);
    const m = engine.meteors[0];
    expect(engine.peek(m.x, engine.bottom(m) - m.face.h / 2)).toBe(true);
    expect(m.face).toBe(m.answerFace);
    step(engine, 3);
    expect(m.face).toBe(m.promptFace);
    engine.submit(m.answer);
    expect(engine.hud().score).toBeLessThan(125);
  });

  it('tapping a peeked rock again hides the answer early but keeps the penalty', () => {
    const { engine } = setup();
    step(engine, 3);
    const m = engine.meteors[0];
    engine.peek(m.x, engine.bottom(m) - m.face.h / 2);
    expect(engine.peek(m.x, engine.bottom(m) - m.face.h / 2)).toBe(true);
    expect(m.face).toBe(m.promptFace);
    expect(m.revealLeft).toBe(0);
    expect(m.peeked).toBe(true);
  });
});

describe('Engine review runs', () => {
  function review(count: number, otherAnswers?: string[][]) {
    const run = setup(count, otherAnswers);
    step(run.engine, 1);
    return run;
  }
  const tap = (engine: Engine) => {
    const [m] = engine.meteors;
    engine.peek(m.x, engine.bottom(m) - m.face.h / 2);
  };

  it('shows each card once, in order and one at a time, then ends by itself', () => {
    const { engine, events, result } = review(3);
    expect(engine.hud()).toEqual({ score: 0, streak: 0, remaining: 3 });
    for (const card of cards) {
      expect(engine.meteors.map((m) => m.answer)).toEqual([card.back]);
      engine.submit(card.back);
      if (card !== cards[2]) step(engine, 1);
    }
    expect(events.over).not.toHaveBeenCalled();
    expect(engine.hud().remaining).toBe(0);
    step(engine, 2);
    expect(events.over).toHaveBeenCalledOnce();
    expect(events.graded.mock.calls).toEqual([[0, true], [1, true], [2, true]]);
    expect(result()).toMatchObject({ missed: [], graded: 3, remembered: 3, bestStreak: 3 });
  });

  it('grades a peeked card as forgotten and repeats it until typed from memory', () => {
    const { engine, events, result } = review(1);
    tap(engine);
    expect(events.graded.mock.calls).toEqual([[0, false]]);
    engine.submit('hello');
    expect(engine.hud().remaining).toBe(1);
    step(engine, 1);
    engine.submit('hello');
    step(engine, 2);
    expect(events.graded).toHaveBeenCalledOnce();
    expect(result()).toMatchObject({ graded: 1, remembered: 0 });
    expect(result().missed).toHaveLength(1);
  });

  it('grades a wrong answer as forgotten and repeats the card', () => {
    const { engine, events, result } = review(1);
    engine.submit('zzz');
    expect(events.graded.mock.calls).toEqual([[0, false]]);
    engine.submit('hello');
    expect(engine.hud().remaining).toBe(1);
    step(engine, 1);
    engine.submit('hello');
    step(engine, 2);
    expect(events.graded).toHaveBeenCalledOnce();
    expect(result()).toMatchObject({ graded: 1, remembered: 0 });
    expect(result().missed).toHaveLength(1);
  });

  it('repeats a landed card once, even if it was peeked first', () => {
    const { engine, events } = review(1);
    tap(engine);
    step(engine, 40);
    expect(engine.state).toBe('correction');
    engine.submit('hello');
    expect(engine.state).toBe('playing');
    expect(engine.hud().remaining).toBe(1);
    expect(events.graded).toHaveBeenCalledOnce();
  });

  it('keeps the grade but not the unanswered card when ended during a correction', () => {
    const { engine, events, result } = review(2);
    step(engine, 40);
    expect(engine.state).toBe('correction');
    engine.pause();
    engine.quit();
    expect(events.graded.mock.calls).toEqual([[0, false]]);
    expect(result()).toMatchObject({ graded: 1, remembered: 0 });
  });

  it("doesn't count another card's answer to the same prompt as wrong", () => {
    const { engine, events } = review(1, [['hi']]);
    for (let i = 0; i < 3; i++) expect(engine.submit('hi')).toBe('other');
    engine.submit('hello');
    expect(events.graded.mock.calls).toEqual([[0, true]]);
  });

  it('gives long answers more time', () => {
    const answer = 'x'.repeat(120);
    const engine = new Engine(
      { cards: [{ front: 'a', back: answer }], otherAnswers: [], ignoreCase: false },
      (s) => s.length,
    );
    engine.resize(400, 800);
    step(engine, 1);
    expect(engine.meteors[0].fallTime).toBeGreaterThan(40);
  });
});

describe('Engine geometry', () => {
  it('keeps the planet surface above the answer box and below the HUD', () => {
    const { engine } = setup();
    engine.resize(400, 800, 700, 80);
    expect(engine.planet.top).toBeLessThanOrEqual(700 - 12);
    expect(engine.planet.top).toBeGreaterThan(80);
    expect(engine.surfaceY(200)).toBeCloseTo(engine.planet.top, 5);
    expect(engine.surfaceY(0)).toBeGreaterThan(engine.surfaceY(200));
  });

  it('re-wraps rocks and keeps them inside the lane when the width changes', () => {
    const { engine } = setup();
    step(engine, 1);
    const m = engine.meteors[0];
    engine.resize(1200, 800);
    const lane = laneWidth(1200);
    expect(m.x - m.face.w / 2).toBeGreaterThanOrEqual((1200 - lane) / 2 - 0.01);
    expect(m.x + m.face.w / 2).toBeLessThanOrEqual((1200 + lane) / 2 + 0.01);
  });

  it('ignores zero-sized layouts', () => {
    const { engine } = setup();
    engine.resize(0, 0);
    expect(engine.w).toBe(400);
  });
});

describe('wrapText', () => {
  const measure = (s: string) => [...s].length * 10;

  it('wraps words at spaces', () => {
    expect(wrapText(measure, 'the quick brown fox', 100, 5)).toEqual(['the quick', 'brown fox']);
  });

  it('breaks text without spaces (Chinese, Japanese) between characters', () => {
    const lines = wrapText(measure, 'わたしはがくせいです', 40, 5);
    expect(lines).toEqual(['わたしは', 'がくせい', 'です']);
  });

  it('never starts a line with a combining mark (Thai, Hindi)', () => {
    const lines = wrapText(measure, 'สวัสดีครับ', 30, 10);
    for (const l of lines) expect(/^\p{M}/u.test(l)).toBe(false);
    expect(lines.join('')).toBe('สวัสดีครับ');
    // Trimming for the ellipsis removes whole clusters: न + मस्ते keeps its marks attached.
    const [cut] = wrapText(measure, 'नमस्ते दुनिया नमस्ते', 40, 1);
    expect(cut.endsWith('…')).toBe(true);
    expect(/\p{M}…$/u.test(cut) || !/[\u094d]…$/u.test(cut)).toBe(true);
    expect('नमस्ते दुनिया नमस्ते'.startsWith(cut.slice(0, -1))).toBe(true);
  });

  it('keeps emoji with skin tones and flags whole', () => {
    const lines = wrapText(measure, '👍🏽👍🏽👍🏽🇯🇵🇰🇷', 30, 10);
    expect(lines.join('')).toBe('👍🏽👍🏽👍🏽🇯🇵🇰🇷');
    for (const l of lines) {
      expect(/^\p{Emoji_Modifier}/u.test(l)).toBe(false);
      expect([...l].filter((c) => /\p{Regional_Indicator}/u.test(c)).length % 2).toBe(0);
    }
  });

  it('has a fallback (for Hermes) that keeps clusters whole too', () => {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    for (const text of ['สวัสดีครับ', 'น้ำ', 'नमस्ते क्षत्रिय', 'க்ஷத்திரியர்', 'क्.', '👍🏽🇯🇵👨‍👩‍👧', 'héllo']) {
      expect(fallbackClusters(text)).toEqual(Array.from(seg.segment(text), (s) => s.segment));
    }
  });

  it('breaks a single word that is wider than a line', () => {
    expect(wrapText(measure, 'supercalifragilistic', 100, 5)).toEqual(['supercalif', 'ragilistic']);
  });

  it('ends with an ellipsis past the line limit, staying within the width', () => {
    const lines = wrapText(measure, 'aa bb cc dd ee ff gg', 20, 3);
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith('…')).toBe(true);
    for (const l of lines) expect(measure(l)).toBeLessThanOrEqual(20);
  });

  it('caps a rock at MAX_LINES lines', () => {
    expect(wrapText(measure, 'x '.repeat(200), 50, MAX_LINES)).toHaveLength(MAX_LINES);
  });

  it('handles empty text', () => {
    expect(wrapText(measure, '', 100, 3)).toEqual(['']);
  });
});
