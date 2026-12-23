import { describe, expect, it, vi } from 'vitest';

import { Engine, fallbackClusters, laneWidth, MAX_LINES, wrapText, type GameEvents } from './engine';

const cards = [
  { front: 'hola', back: 'hello' },
  { front: 'gato', back: 'cat' },
  { front: 'perro', back: 'dog' },
];

function setup(withLives = true) {
  const events: GameEvents = {
    hud: vi.fn(),
    correction: vi.fn(),
    correctionDone: vi.fn(),
    levelUp: vi.fn(),
    feedback: vi.fn(),
    over: vi.fn(),
  };
  // 9px per character is close enough to the real font for layout tests.
  const engine = new Engine(
    { cards, answerWith: 'back', startLevel: 1, lenient: true, withLives },
    (s) => s.length * 9,
  );
  engine.listen(events);
  engine.resize(400, 800);
  return { engine, events };
}

function step(engine: Engine, seconds: number) {
  for (let t = 0; t < seconds; t += 0.05) engine.update(0.05);
}

function playToLevel(engine: Engine, level: number) {
  while (engine.hud().level < level) {
    step(engine, 1);
    engine.submit(engine.meteors[0].answer);
  }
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
    expect(engine.submit(m.answer.toUpperCase())).toBe('correct');
    expect(engine.meteors).toHaveLength(0);
    expect(engine.hud().score).toBeGreaterThan(0);
  });

  it('requires retyping after an impact, then continues', () => {
    const { engine, events } = setup();
    step(engine, 1);
    const answer = engine.meteors[0].answer;
    step(engine, 30);
    expect(events.correction).toHaveBeenCalledWith(expect.any(String), answer);
    expect(engine.state).toBe('correction');
    expect(engine.hud().lives).toBe(2);
    expect(engine.submit('nope')).toBe('wrong');
    expect(engine.submit(answer)).toBe('correct');
    expect(engine.state).toBe('playing');
  });

  it('peeking reveals the answer, halves the score and marks the card for review', () => {
    const { engine, events } = setup();
    step(engine, 3);
    const m = engine.meteors[0];
    const y = engine.bottom(m) - m.face.h / 2;
    expect(engine.peek(m.x, y)).toBe(true);
    expect(m.face).toBe(m.answerFace);
    step(engine, 3);
    expect(m.face).toBe(m.promptFace);
    engine.submit(m.answer);
    engine.quit();
    const result = vi.mocked(events.over).mock.calls[0][0];
    expect(result.missed.map((x) => x.answer)).toContain(m.answer);
  });

  it('tapping a peeked rock again hides the answer early but keeps the penalty', () => {
    const { engine, events } = setup();
    step(engine, 3);
    const m = engine.meteors[0];
    const y = engine.bottom(m) - m.face.h / 2;
    expect(engine.peek(m.x, y)).toBe(true);
    expect(m.face).toBe(m.answerFace);
    const y2 = engine.bottom(m) - m.face.h / 2;
    expect(engine.peek(m.x, y2)).toBe(true);
    expect(m.face).toBe(m.promptFace);
    expect(m.revealLeft).toBe(0);
    expect(m.peeked).toBe(true);
    engine.submit(m.answer);
    engine.quit();
    const result = vi.mocked(events.over).mock.calls[0][0];
    expect(result.missed.map((x) => x.answer)).toContain(m.answer);
  });

  it('ends the run after the last shield is lost and corrected', () => {
    const { engine, events } = setup();
    for (let i = 0; i < 3; i++) {
      step(engine, 35);
      engine.submit(vi.mocked(events.correction).mock.calls[i][1]);
    }
    expect(engine.state).toBe('over');
    expect(events.over).toHaveBeenCalledOnce();
    expect(vi.mocked(events.over).mock.calls[0][0].withLives).toBe(true);
  });

  it('gives back a lost shield at every third level', () => {
    const { engine, events } = setup();
    step(engine, 35);
    engine.submit(vi.mocked(events.correction).mock.calls[0][1]);
    expect(engine.hud()).toMatchObject({ lives: 2, maxLives: 3 });
    playToLevel(engine, 3);
    expect(engine.hud()).toMatchObject({ lives: 3, maxLives: 3 });
  });
});

describe('Engine without lives', () => {
  it('never ends the run on a landing, but still requires retyping and counts the miss', () => {
    const { engine, events } = setup(false);
    step(engine, 1);
    engine.submit(engine.meteors[0].answer);
    expect(engine.hud().streak).toBe(1);

    const landed = new Set<string>();
    for (let i = 0; i < 6; i++) {
      step(engine, 35);
      expect(engine.state).toBe('correction');
      expect(events.feedback).toHaveBeenLastCalledWith('impact');
      expect(engine.hud().streak).toBe(0);
      const answer = vi.mocked(events.correction).mock.calls[i][1];
      landed.add(answer);
      expect(engine.submit('nope')).toBe('wrong');
      expect(engine.state).toBe('correction');
      expect(engine.submit(answer)).toBe('correct');
      expect(engine.state).toBe('playing');
    }
    expect(events.over).not.toHaveBeenCalled();

    engine.pause();
    engine.quit();
    expect(events.over).toHaveBeenCalledOnce();
    const result = vi.mocked(events.over).mock.calls[0][0];
    expect(result.withLives).toBe(false);
    expect(new Set(result.missed.map((m) => m.answer))).toEqual(landed);
  });

  it('can be ended while a correction is pending', () => {
    const { engine, events } = setup(false);
    step(engine, 35);
    expect(engine.state).toBe('correction');
    engine.pause();
    engine.quit();
    expect(events.over).toHaveBeenCalledOnce();
  });

  it('shows no lives, and levelling up gives none', () => {
    const { engine } = setup(false);
    expect(engine.hud()).toMatchObject({ lives: 0, maxLives: 0 });
    playToLevel(engine, 3);
    expect(engine.hud()).toMatchObject({ level: 3, lives: 0, maxLives: 0 });
  });
});

describe('Engine answers', () => {
  it('forgives one wrong answer on a lone rock, then marks its card as missed', () => {
    const { engine, events } = setup();
    step(engine, 1);
    const m = engine.meteors[0];
    expect(engine.submit('zzz')).toBe('wrong');
    engine.submit(m.answer);
    engine.quit();
    expect(vi.mocked(events.over).mock.calls[0][0].missed).toHaveLength(0);

    const second = setup();
    step(second.engine, 1);
    const n = second.engine.meteors[0];
    second.engine.submit('zzz');
    second.engine.submit('zzz');
    second.engine.submit(n.answer);
    second.engine.quit();
    const missed = vi.mocked(second.events.over).mock.calls[0][0].missed;
    expect(missed.map((x) => x.answer)).toEqual([n.answer]);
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
