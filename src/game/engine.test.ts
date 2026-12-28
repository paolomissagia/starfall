import { describe, expect, it, vi } from 'vitest';

import {
  Engine,
  fallbackClusters,
  fallSeconds,
  laneWidth,
  DIFFICULTIES,
  MAX_LINES,
  RULES,
  wrapText,
  type Difficulty,
  type GameEvents,
  type GameResult,
} from './engine';

const cards = [
  { front: 'hola', back: 'hello' },
  { front: 'gato', back: 'cat' },
  { front: 'perro', back: 'dog' },
];

function setup(count = 3, otherAnswers: string[][] = [], difficulty: Difficulty = 'medium') {
  const events = {
    hud: vi.fn(),
    correction: vi.fn(),
    correctionDone: vi.fn(),
    feedback: vi.fn(),
    over: vi.fn(),
  } satisfies GameEvents;
  const deck = Array.from({ length: count }, (_, i) => cards[i] ?? { front: `f${i}`, back: `b${i}` });
  // 9px per character is close enough to the real font for layout tests.
  const engine = new Engine({ cards: deck, otherAnswers, difficulty }, (s) => s.length * 9);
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
    step(engine, 0.45);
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

  it('says which card appeared, was answered or landed', () => {
    const { engine, events } = setup();
    step(engine, 1);
    engine.submit('hello');
    step(engine, 1);
    engine.submit('nope');
    while (engine.state === 'playing') engine.update(0.05);
    expect(events.feedback.mock.calls).toEqual([
      ['appear', 0],
      ['correct', 0],
      ['appear', 1],
      ['wrong', 1],
      ['appear', 2],
      ['impact', 1],
    ]);
  });
});

describe('Engine rules', () => {
  function start(count?: number, otherAnswers?: string[][]) {
    const run = setup(count, otherAnswers);
    step(run.engine, 0.5);
    return run;
  }
  /** Types every answer as soon as its card appears. */
  function playAll({ engine }: ReturnType<typeof setup>) {
    while (engine.state === 'playing') {
      if (engine.meteors[0]) engine.submit(engine.meteors[0].answer);
      engine.update(0.05);
    }
  }
  const tap = (engine: Engine) => {
    const [m] = engine.meteors;
    return engine.peek(m.x, engine.bottom(m) - m.face.h / 2);
  };
  /** Lets the next card land. */
  function land(engine: Engine) {
    const { lives } = engine.hud();
    while (engine.hud().lives === lives) engine.update(0.05);
  }

  it('shows each card once and in order, one at a time to a fast typist, then ends by itself', () => {
    const { engine, events, result } = start();
    expect(engine.hud()).toEqual({ score: 0, streak: 0, lives: 3, remaining: 3 });
    for (const { back } of cards) {
      expect(engine.meteors.map((m) => m.answer)).toEqual([back]);
      expect(engine.submit(` ${back} `)).toBe('correct');
      if (back !== 'dog') step(engine, 0.5);
    }
    expect(engine.hud().remaining).toBe(0);
    expect(events.over).not.toHaveBeenCalled();
    step(engine, 2);
    expect(events.over).toHaveBeenCalledOnce();
    expect(result()).toMatchObject({
      total: 3,
      played: 3,
      correct: 3,
      cleared: true,
      livesLeft: 3,
      bestStreak: 3,
      missed: [],
    });
  });

  it('keeps adding words while the first waits, and takes them in any order', () => {
    const { engine } = start(9);
    const { slowest } = RULES.fall.medium;
    step(engine, slowest * RULES.nextAfter);
    expect(engine.meteors.map((m) => m.cardIndex)).toEqual([0, 1]);
    expect(engine.submit('cat')).toBe('correct');
    expect(engine.meteors.map((m) => m.cardIndex)).toEqual([0]);
    expect(engine.hud()).toMatchObject({ streak: 1, lives: 3, remaining: 8 });
    // Ended now, only the typed card was played.
    tap(engine);
    engine.quit();
    expect(engine.state).toBe('over');
  });

  it('blames no word for a wrong answer when there are several', () => {
    const { engine, result } = start();
    step(engine, 12.5);
    expect(engine.meteors).toHaveLength(2);
    expect(engine.submit('zzz')).toBe('wrong');
    expect(engine.hud().score).toBe(0);
    engine.submit('cat');
    expect(engine.hud().score).toBeGreaterThan(RULES.wordPoints);
    tap(engine);
    engine.quit();
    expect(result()).toMatchObject({ played: 1, correct: 1, missed: [] });
  });

  it('takes points off for a wrong guess among several words', () => {
    const { engine } = start(9);
    engine.submit('hello');
    step(engine, 13);
    expect(engine.meteors).toHaveLength(2);
    const { score } = engine.hud();
    engine.submit('zzz');
    expect(engine.hud()).toMatchObject({ score: score - RULES.wrongGuessPoints, streak: 0 });
  });

  it('lets words land in the order they appeared, however long they are', () => {
    const engine = new Engine(
      { cards: [{ front: 'a', back: 'x'.repeat(60) }, ...cards], otherAnswers: [], difficulty: 'hard' },
      (s) => s.length * 9,
    );
    const landed: number[] = [];
    engine.listen({
      hud: () => {},
      correction: () => {},
      correctionDone: () => {},
      feedback: (kind, i) => void (kind === 'impact' && landed.push(i)),
      over: () => {},
    });
    engine.resize(400, 800);
    for (let i = 0; i < 3; i++) {
      land(engine);
      engine.submit(i === 0 ? 'x'.repeat(60) : cards[i - 1].back);
    }
    expect(landed).toEqual([0, 1, 2]);
  });

  it('gives more points for speed and for words in a row, and for lives at the end', () => {
    const early = start();
    early.engine.submit('hello');
    const late = start();
    step(late.engine, 8);
    late.engine.submit('hello');
    const { score } = early.engine.hud();
    expect(score).toBeGreaterThan(late.engine.hud().score);
    expect(score).toBeLessThanOrEqual(RULES.wordPoints + RULES.speedPoints);

    step(early.engine, 0.4);
    early.engine.submit('cat');
    expect(early.engine.hud().score - score).toBeGreaterThan(RULES.wordPoints + RULES.speedPoints);
    step(early.engine, 0.4);
    const before = early.engine.hud().score;
    early.engine.submit('dog');
    expect(early.engine.hud().score - before).toBeGreaterThan(3 * RULES.lifePoints);
  });

  it('counts a wrong answer as a miss worth few points, but takes no life', () => {
    const { engine, result } = start();
    engine.submit('hello');
    step(engine, 0.5);
    const { score } = engine.hud();
    expect(engine.submit('zzz')).toBe('wrong');
    expect(engine.submit('Cat')).toBe('wrong');
    expect(engine.submit('cat')).toBe('correct');
    expect(engine.hud()).toMatchObject({ score: score + RULES.secondTryPoints, streak: 0, lives: 3 });
    step(engine, 0.5);
    engine.submit('dog');
    step(engine, 2);
    expect(result()).toMatchObject({ correct: 2, cleared: true, missed: [{ cardIndex: 1, answer: 'cat' }] });
  });

  it('takes a life when a card lands, and goes on once its answer is typed', () => {
    const { engine, events } = start();
    land(engine);
    expect(events.correction).toHaveBeenCalledWith('hola', 'hello', 0);
    expect(engine.hud()).toMatchObject({ score: 0, lives: 2, remaining: 2 });
    expect(engine.submit('   ')).toBe('empty');
    expect(engine.submit('Hello')).toBe('wrong');
    expect(engine.submit('hello')).toBe('correct');
    expect(engine.hud()).toMatchObject({ score: 0, lives: 2 });
    step(engine, 0.5);
    expect(engine.meteors[0].answer).toBe('cat');
  });

  it('ends without a correction when the last life is lost', () => {
    const { engine, events, result } = start(5);
    for (let i = 0; i < 3; i++) {
      land(engine);
      if (i < 2) engine.submit(cards[i].back);
    }
    expect(engine.hud().lives).toBe(0);
    expect(engine.state).toBe('playing');
    expect(engine.meteors).toHaveLength(0);
    step(engine, 2);
    expect(events.correction).toHaveBeenCalledTimes(2);
    expect(events.feedback).toHaveBeenLastCalledWith('impact', 2);
    expect(result()).toMatchObject({ score: 0, cleared: false, livesLeft: 0, played: 3, correct: 0, total: 5 });
    expect(result().missed).toHaveLength(3);
  });

  it('clears the deck when its last card lands with a life to spare, but not without', () => {
    const spare = start(1);
    land(spare.engine);
    spare.engine.submit('hello');
    step(spare.engine, 2);
    expect(spare.result()).toMatchObject({ cleared: true, livesLeft: 2, score: 2 * RULES.lifePoints });

    const last = start(3);
    for (let i = 0; i < 3; i++) {
      land(last.engine);
      if (i < 2) last.engine.submit(cards[i].back);
    }
    step(last.engine, 2);
    expect(last.result()).toMatchObject({ cleared: false, score: 0 });
  });

  it('shows the answer of a tapped card for a moment, for half the points', () => {
    const { engine, events, result } = start(1);
    const plain = start(1);
    expect(engine.peek(0, 0)).toBe(false);
    expect(tap(engine)).toBe(true);
    expect(engine.meteors[0].face.lines).toEqual(['hello']);
    expect(events.feedback).toHaveBeenLastCalledWith('peek', 0);
    for (const run of [engine, plain.engine]) step(run, 3);
    expect(engine.meteors[0].face.lines).toEqual(['hola']);
    for (const run of [engine, plain.engine]) run.submit('hello');
    const bonus = 3 * RULES.lifePoints;
    expect(engine.hud()).toMatchObject({ streak: 0, lives: 3 });
    expect(engine.hud().score - bonus).toBeCloseTo((plain.engine.hud().score - bonus) / 2, -1);
    step(engine, 2);
    expect(result()).toMatchObject({ correct: 0, cleared: true, missed: [{ answer: 'hello' }] });
  });

  it('ends a peek early on a second tap, but keeps the penalty', () => {
    const { engine } = start();
    tap(engine);
    tap(engine);
    expect(engine.meteors[0]).toMatchObject({ revealLeft: 0, peeked: true });
    expect(engine.meteors[0].face.lines).toEqual(['hola']);
  });

  it('gives no more for a peeked word after a wrong answer than for any other', () => {
    const { engine } = start();
    tap(engine);
    engine.submit('zzz');
    engine.submit('hello');
    expect(engine.hud()).toMatchObject({ score: RULES.secondTryPoints, streak: 0 });
  });

  it('ends the streak on a peek, and never has more than three words up', () => {
    const { engine } = start(9);
    engine.submit('hello');
    step(engine, 0.5);
    expect(engine.hud().streak).toBe(1);
    tap(engine);
    expect(engine.hud().streak).toBe(0);
    engine.submit('cat');
    expect(engine.hud().streak).toBe(0);
    let most = 0;
    for (let i = 0; i < 2000 && engine.state === 'playing'; i++) {
      engine.update(0.05);
      most = Math.max(most, engine.meteors.length);
    }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(RULES.mostAtOnce);
  });

  it('gives no points for speed to words that hung still while another was retyped', () => {
    const { engine } = start(9);
    land(engine);
    engine.submit('hello');
    engine.submit('cat');
    expect(engine.hud().score).toBe(RULES.wordPoints);
  });

  it('gives no points for speed after a pause', () => {
    const { engine } = start();
    engine.pause();
    expect(engine.submit('hello')).toBe('ignored');
    engine.resume();
    engine.submit('hello');
    expect(engine.hud().score).toBe(RULES.wordPoints);
  });

  it("doesn't count another card's answer to the same prompt as wrong", () => {
    const { engine } = start(1, [['hi']]);
    expect(engine.submit('hi')).toBe('other');
    engine.submit('hello');
    step(engine, 2);
    expect(engine.hud().streak).toBe(1);
  });

  it('reports only played cards when ended early', () => {
    const { engine, result } = start();
    engine.submit('hello');
    step(engine, 0.5);
    engine.submit('zzz');
    engine.pause();
    engine.quit();
    expect(result()).toMatchObject({ played: 1, correct: 1, cleared: false, missed: [] });
  });

  it('gets faster through the deck, whatever its size, and never too fast to type', () => {
    for (const difficulty of DIFFICULTIES) {
      const { slowest, fastest } = RULES.fall[difficulty];
      for (const count of [11, 35, 58, 570]) {
        const falls: number[] = [];
        const run = setup(count, [], difficulty);
        run.events.feedback.mockImplementation((kind) => {
          if (kind === 'appear') falls.push(run.engine.meteors.at(-1)!.fallTime);
        });
        playAll(run);
        expect(falls).toHaveLength(count);
        expect(falls[0]).toBe(slowest);
        // The smallest decks end before the fastest step.
        if (count > 25) expect(falls.at(-1)).toBeCloseTo(fastest);
        else expect(falls.at(-1)).toBeLessThan(slowest * 0.9);
        expect(Math.min(...falls)).toBeGreaterThanOrEqual(fastest - 1e-9);
        falls.slice(1).forEach((fall, i) => expect(fall).toBeLessThanOrEqual(falls[i]));
      }
    }
    // "Schönes Wochenende" at full speed.
    expect(fallSeconds('medium', 99, 18)).toBeCloseTo(19.5);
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
