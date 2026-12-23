import { isCorrect } from '../core/answer';
import type { Card } from '../core/parser';
import { Picker } from '../core/picker';
import { ReviewQueue } from '../core/review';
import type { AnswerWith } from '../state/types';
import { Effects } from './effects';
import { palette } from './palette';

/**
 * Platform-independent game rules and simulation. Rendering lives in
 * renderer.ts; this file only moves things around and keeps score.
 *
 * Rocks are positioned by their *bottom* edge and a 0..1 fall `progress`, so
 * resizing the play area (e.g. when the on-screen keyboard opens) keeps every
 * rock at the same relative height and the same remaining fall time.
 */

export interface GameOptions {
  cards: Card[];
  answerWith: AnswerWith;
  startLevel: number;
  lenient: boolean;
  /** When false, landings never end the run; only quit() does. */
  withLives: boolean;
  /**
   * Review run: each card once, in order, one at a time at a fixed gentle
   * speed. Missed cards return until typed from memory, then the run ends.
   */
  review?: ReviewOptions;
}

export interface ReviewOptions {
  /** For each card, answers of other cards in the deck with the same prompt. They aren't mistakes. */
  otherAnswers: string[][];
}

export interface HudState {
  score: number;
  level: number;
  lives: number;
  /** 0 when playing without lives. */
  maxLives: number;
  streak: number;
  levelProgress: number;
  /** Cards left in a review run, or null in other runs. */
  remaining: number | null;
}

export interface MissedCard {
  prompt: string;
  answer: string;
  card: Card;
}

export interface GameResult {
  score: number;
  level: number;
  correct: number;
  attempts: number;
  bestStreak: number;
  durationSec: number;
  withLives: boolean;
  missed: MissedCard[];
  /** Review runs only: cards graded, and how many of them were remembered. */
  review?: { graded: number; remembered: number };
}

export interface GameEvents {
  hud(state: HudState): void;
  correction(prompt: string, answer: string): void;
  correctionDone(): void;
  levelUp(level: number): void;
  feedback(kind: 'correct' | 'wrong' | 'impact' | 'peek'): void;
  /** Review runs only, once per card, as soon as it's clear whether the player remembered it. */
  graded(cardIndex: number, remembered: boolean): void;
  over(result: GameResult): void;
}

/** 'other': a right answer for this prompt, but on another card of the deck. */
export type SubmitResult = 'correct' | 'wrong' | 'other' | 'empty' | 'ignored';
export type State = 'playing' | 'correction' | 'paused' | 'over';

/** Measures the rendered width of a single line of rock text. */
type MeasureText = (text: string) => number;

export interface Face {
  lines: string[];
  w: number;
  h: number;
}

export interface Meteor {
  id: number;
  cardIndex: number;
  prompt: string;
  answer: string;
  promptFace: Face;
  answerFace: Face;
  face: Face;
  x: number;
  progress: number;
  fallTime: number;
  revealLeft: number;
  peeked: boolean;
  /** Wrong answers typed while this was the only rock on screen. */
  wrongs: number;
  /** Peeked, or answered wrong too often: typing it now doesn't count as remembering. */
  missed: boolean;
  seed: number;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  depth: number;
  phase: number;
}

export interface Planet {
  cx: number;
  cy: number;
  r: number;
  top: number;
}

const MAX_LIVES = 3;
const PER_LEVEL = 8;
export const REVEAL_SECONDS = 2.5;
export const TEXT_SIZE = 17;
export const LINE_HEIGHT = 22;
const PAD_X = 16;
/** Most lines of text a rock shows; longer text ends with an ellipsis. */
export const MAX_LINES = 5;
/** Wrong answers on a lone rock before its card counts as missed (one slip is forgiven). */
const WRONGS_FOR_MISS = 2;
export const PAD_Y = 11;
/** Gap between the bottom of the HUD and the top of a newly spawned rock. */
const SPAWN_GAP = 6;
/** Seconds a new rock takes to fade in below the HUD. */
export const FADE_IN_SECONDS = 0.35;
/** Pause after the last review card, so its explosion is seen before the results. */
const REVIEW_END_SECONDS = 0.9;

function fallSeconds(level: number, answerLength: number): number {
  const base = Math.max(8, 28 * Math.pow(0.92, level - 1));
  return base + Math.min(4, extraSeconds(answerLength));
}

/** Reviews test memory, not typing speed, so long answers get all the time they need. */
function reviewFallSeconds(answerLength: number): number {
  return fallSeconds(1, 0) + extraSeconds(answerLength);
}

function extraSeconds(answerLength: number): number {
  return Math.max(0, answerLength - 10) * 0.15;
}

function maxOnScreen(level: number): number {
  if (level < 3) return 1;
  if (level < 5) return 2;
  if (level < 8) return 3;
  return 4;
}

/** Share of the width rocks may use: wide on phones, narrower on big screens. */
export function laneWidth(width: number): number {
  const share = width < 600 ? 0.86 : 0.6;
  return Math.min(width * share, 720);
}

const NO_EVENTS: GameEvents = {
  hud: () => {},
  correction: () => {},
  correctionDone: () => {},
  levelUp: () => {},
  graded: () => {},
  feedback: () => {},
  over: () => {},
};

export class Engine {
  w = 0;
  h = 0;
  /** y of the bottom of whatever covers the top of the screen (the HUD). */
  ceiling = 0;
  planet: Planet = { cx: 0, cy: 0, r: 0, top: 0 };
  stars: Star[] = [];
  meteors: Meteor[] = [];
  readonly effects = new Effects();
  time = 0;
  state: State = 'playing';

  private stateBeforePause: State = 'playing';
  private level: number;
  private score = 0;
  private readonly maxLives: number;
  private lives: number;
  private streak = 0;
  private bestStreak = 0;
  private correct = 0;
  private attempts = 0;
  private levelCount = 0;
  private spawnTimer = 0.6;
  private elapsed = 0;
  private correctionAnswer = '';
  private missed = new Map<string, MissedCard>();
  private picker: Picker;
  /** Set in review runs, where it decides what falls instead of the picker. */
  private readonly queue: ReviewQueue | null;
  private readonly grades = new Map<number, boolean>();
  private endTimer = REVIEW_END_SECONDS;
  private nextId = 1;

  private events: GameEvents = NO_EVENTS;

  constructor(
    private readonly options: GameOptions,
    private readonly measure: MeasureText,
  ) {
    this.level = options.review ? 1 : Math.max(1, options.startLevel);
    this.maxLives = options.withLives && !options.review ? MAX_LIVES : 0;
    this.lives = this.maxLives;
    this.picker = new Picker(options.cards.length);
    this.queue = options.review ? new ReviewQueue(options.cards.length) : null;
  }

  // ---------------------------------------------------------------- control

  /** Replaces the event handlers (UI layers re-subscribe as their props change). */
  listen(events: GameEvents): void {
    this.events = events;
  }

  get paused(): boolean {
    return this.state === 'paused';
  }

  hud(): HudState {
    return {
      score: this.score,
      level: this.level,
      lives: this.lives,
      maxLives: this.maxLives,
      streak: this.streak,
      levelProgress: this.levelCount / PER_LEVEL,
      remaining: this.queue ? this.queue.length + this.meteors.length : null,
    };
  }

  pause(): void {
    if (this.state === 'playing' || this.state === 'correction') {
      this.stateBeforePause = this.state;
      this.state = 'paused';
    }
  }

  resume(): void {
    if (this.state === 'paused') this.state = this.stateBeforePause;
  }

  submit(text: string): SubmitResult {
    if (this.state === 'correction') {
      if (!isCorrect(text, this.correctionAnswer, this.options.lenient)) return 'wrong';
      this.events.correctionDone();
      if (this.maxLives > 0 && this.lives <= 0) this.quit();
      else this.state = 'playing';
      return 'correct';
    }
    if (this.state !== 'playing') return 'ignored';
    if (!text.trim()) return 'empty';
    // Between review cards there is nothing to answer, so an early Enter isn't a mistake.
    if (this.queue && this.meteors.length === 0) return 'ignored';

    const target = this.meteors
      .filter((m) => isCorrect(text, m.answer, this.options.lenient))
      .sort((a, b) => this.bottom(b) - this.bottom(a))[0];
    if (!target && this.isOtherAnswer(text)) {
      const [m] = this.meteors;
      this.effects.text(m.x, this.bottom(m) - m.face.h - 8, 'Another word', palette.points);
      return 'other';
    }
    this.attempts++;

    if (target) {
      this.destroyMeteor(target);
      this.events.feedback('correct');
      return 'correct';
    }

    this.streak = 0;
    // With a single rock on screen the wrong answer clearly belongs to it. One slip is forgiven;
    // a second wrong answer marks the card as missed.
    if (this.meteors.length === 1) {
      const only = this.meteors[0];
      only.wrongs++;
      if (only.wrongs === WRONGS_FOR_MISS) this.recordMiss(only);
    }
    this.emitHud();
    this.events.feedback('wrong');
    return 'wrong';
  }

  /**
   * Shows the answer on the rock under (x, y) for a few seconds. A peeked rock
   * still has to be typed, scores half points and goes on the review list.
   * Tapping a rock that is already showing its answer flips it back early.
   */
  peek(x: number, y: number): boolean {
    if (this.state !== 'playing') return false;
    const m = this.meteorAt(x, y);
    if (!m) return false;
    if (m.revealLeft > 0) {
      m.revealLeft = 0;
      this.setFace(m, m.promptFace);
      return true;
    }
    this.setFace(m, m.answerFace);
    m.revealLeft = REVEAL_SECONDS;
    if (!m.peeked) {
      m.peeked = true;
      this.recordMiss(m);
    }
    this.events.feedback('peek');
    return true;
  }

  // ---------------------------------------------------------------- geometry

  /**
   * @param floor y of the top of whatever covers the bottom of the screen (the
   *   answer box). The planet's surface is kept above it so rocks never land
   *   out of sight.
   * @param ceiling y of the bottom of whatever covers the top of the screen
   *   (the HUD). Rocks appear just below it, so no word is ever read through it.
   */
  resize(w: number, h: number, floor = h, ceiling = 0): void {
    if (w <= 0 || h <= 0) return;
    const firstLayout = this.w === 0;
    const sizeChanged = Math.abs(w - this.w) > 0.5;
    this.w = w;
    this.h = h;
    this.ceiling = ceiling;

    // A wide, gently curved horizon: the arc drops `sag` px from centre to edges.
    const visible = clamp(h * 0.12, 56, 110);
    const top = Math.min(h - visible, floor - 12);
    const sag = Math.min(60, visible * 0.6);
    const half = w / 2 + 40;
    const r = (half * half) / (2 * sag) + sag / 2;
    this.planet = { cx: w / 2, cy: top + r, r, top };

    if (firstLayout || sizeChanged) {
      const count = Math.round((w * h) / 2600);
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.3 + 0.3,
        depth: Math.random(),
        phase: Math.random() * Math.PI * 2,
      }));
    }
    if (sizeChanged && !firstLayout) {
      // Re-wrap text for the new lane width and keep rocks inside it.
      for (const m of this.meteors) {
        m.promptFace = this.makeFace(m.prompt);
        m.answerFace = this.makeFace(m.answer);
        m.face = m.revealLeft > 0 ? m.answerFace : m.promptFace;
        const [minX, maxX] = this.xRange(m.face.w);
        m.x = clamp(m.x, minX, maxX);
      }
    }
  }

  surfaceY(x: number): number {
    const { cx, cy, r } = this.planet;
    const dx = Math.min(Math.abs(x - cx), r);
    return cy - Math.sqrt(r * r - dx * dx);
  }

  /** Bottom edge of a rock when it spawns: fully visible just below the HUD. */
  private startBottom(m: Meteor): number {
    return this.ceiling + SPAWN_GAP + m.promptFace.h;
  }

  /** Current bottom edge of a rock, in px. */
  bottom(m: Meteor): number {
    const start = this.startBottom(m);
    return start + m.progress * (this.surfaceY(m.x) - start);
  }

  /** Current fall speed of a rock, in px/s. */
  speed(m: Meteor): number {
    return (this.surfaceY(m.x) - this.startBottom(m)) / m.fallTime;
  }

  /** 0..1 opacity while a new rock fades in. */
  fadeIn(m: Meteor): number {
    return clamp((m.progress * m.fallTime) / FADE_IN_SECONDS, 0, 1);
  }

  private lane(): [number, number] {
    const width = laneWidth(this.w);
    return [(this.w - width) / 2, (this.w + width) / 2];
  }

  private xRange(w: number): [number, number] {
    const [left, right] = this.lane();
    const min = left + w / 2;
    const max = right - w / 2;
    return min <= max ? [min, max] : [this.w / 2, this.w / 2];
  }

  private makeFace(text: string): Face {
    const [left, right] = this.lane();
    const maxText = Math.max(80, Math.min(280, right - left - PAD_X * 2));
    const lines = wrapText(this.measure, text, maxText, MAX_LINES);
    const textW = Math.max(...lines.map((l) => this.measure(l)));
    return { lines, w: Math.max(70, textW + PAD_X * 2), h: lines.length * LINE_HEIGHT + PAD_Y * 2 };
  }

  private setFace(m: Meteor, face: Face): void {
    m.face = face;
    const [minX, maxX] = this.xRange(face.w);
    m.x = clamp(m.x, minX, maxX);
  }

  private meteorAt(x: number, y: number): Meteor | undefined {
    // Generous padding: fingers are less precise than mouse pointers.
    const pad = 16;
    return [...this.meteors].reverse().find((m) => {
      const bottom = this.bottom(m);
      return (
        x >= m.x - m.face.w / 2 - pad &&
        x <= m.x + m.face.w / 2 + pad &&
        y >= bottom - m.face.h - pad &&
        y <= bottom + pad
      );
    });
  }

  // ---------------------------------------------------------------- loop

  update(dt: number): void {
    if (this.state === 'paused' || this.state === 'over' || this.w === 0) return;
    this.time += dt;
    // Effects keep animating during correction; rocks and spawning freeze.
    this.effects.update(dt);
    if (this.state !== 'playing') return;
    this.elapsed += dt;

    if (this.queue && this.queue.length === 0 && this.meteors.length === 0) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.quit();
      return;
    }

    const limit = Math.min(maxOnScreen(this.level), this.options.cards.length);
    this.spawnTimer -= dt;
    if (this.meteors.length === 0) this.spawnTimer = Math.min(this.spawnTimer, 0.6);
    if (this.meteors.length < limit && this.spawnTimer <= 0) {
      this.spawn();
      this.spawnTimer = Math.max(2.4, 5.2 - this.level * 0.2);
    }

    for (const m of this.meteors) {
      m.progress += dt / m.fallTime;
      if (m.revealLeft > 0) {
        m.revealLeft -= dt;
        if (m.revealLeft <= 0) this.setFace(m, m.promptFace);
      }
      this.effects.trail(m.x, this.bottom(m) - m.face.h, m.face.w, dt, palette.trail);
    }

    const hit = this.meteors.find((m) => m.progress >= 1);
    if (hit) this.impact(hit);
  }

  // ---------------------------------------------------------------- rules

  private spawn(): void {
    const onScreen = new Set(this.meteors.map((m) => m.cardIndex));
    const cardIndex = this.queue ? this.queue.next() : this.picker.next(onScreen);
    if (cardIndex === undefined) return;
    const card = this.options.cards[cardIndex];
    const reverse =
      this.options.answerWith === 'front' || (this.options.answerWith === 'mixed' && Math.random() < 0.5);
    const prompt = reverse ? card.back : card.front;
    const answer = reverse ? card.front : card.back;
    const promptFace = this.makeFace(prompt);
    const w = promptFace.w;

    const [minX, maxX] = this.xRange(w);
    let x = minX + Math.random() * (maxX - minX);
    for (let attempt = 0; attempt < 10; attempt++) {
      const clear = this.meteors.every(
        (m) =>
          Math.abs(m.x - x) > (m.face.w + w) / 2 + 12 ||
          this.bottom(m) - m.face.h - this.ceiling > promptFace.h * 2.5,
      );
      if (clear) break;
      x = minX + Math.random() * (maxX - minX);
    }

    this.meteors.push({
      id: this.nextId++,
      cardIndex,
      prompt,
      answer,
      promptFace,
      answerFace: this.makeFace(answer),
      face: promptFace,
      x,
      progress: 0,
      fallTime: this.queue ? reviewFallSeconds(answer.length) : fallSeconds(this.level, answer.length),
      revealLeft: 0,
      peeked: false,
      wrongs: 0,
      missed: false,
      seed: Math.random() * 1000,
    });
  }

  private destroyMeteor(m: Meteor): void {
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.correct++;
    const full = (100 + 150 * (1 - m.progress)) * this.level * (1 + Math.min(this.streak - 1, 10) * 0.1);
    const points = Math.round(m.peeked ? full / 2 : full);
    this.score += points;
    if (!this.queue) this.picker.hit(m.cardIndex);
    // Typing an answer that was just shown isn't remembering it: the card comes back.
    else if (m.missed) this.queue.retry(m.cardIndex);
    else this.grade(m.cardIndex, true);
    this.meteors = this.meteors.filter((other) => other !== m);

    const bottom = this.bottom(m);
    const cx = m.x;
    const cy = bottom - m.face.h / 2;
    this.effects.burst(cx, cy, 34, palette.hit, 380);
    this.effects.ring(cx, cy, 0.5, palette.hitRing);
    this.effects.text(cx, bottom - m.face.h - 8, `+${points}`, palette.points);

    if (!this.queue) this.levelCount++;
    if (this.levelCount >= PER_LEVEL) {
      this.level++;
      this.levelCount = 0;
      if (this.level % 3 === 0 && this.lives < this.maxLives) this.lives++;
      this.events.levelUp(this.level);
    }
    this.emitHud();
  }

  private impact(m: Meteor): void {
    this.meteors = this.meteors.filter((other) => other !== m);
    if (this.maxLives > 0) this.lives--;
    this.streak = 0;
    this.recordMiss(m);
    this.queue?.retry(m.cardIndex);

    const y = this.surfaceY(m.x);
    this.effects.burst(m.x, y - 6, 46, palette.impact, 460, -1);
    this.effects.ring(m.x, y, 0.7, palette.impactRing);
    this.effects.impact(m.x);

    this.state = 'correction';
    this.correctionAnswer = m.answer;
    this.events.feedback('impact');
    this.events.correction(m.prompt, m.answer);
    this.emitHud();
  }

  /** Review runs: whether `text` answers this prompt on another card of the deck (a synonym, say). */
  private isOtherAnswer(text: string): boolean {
    if (!this.options.review || this.meteors.length === 0) return false;
    const others = this.options.review.otherAnswers[this.meteors[0].cardIndex] ?? [];
    return others.some((answer) => isCorrect(text, answer, this.options.lenient));
  }

  /** Only the first outcome of a card counts; its repeats later in the run are practice. */
  private grade(cardIndex: number, remembered: boolean): void {
    if (this.grades.has(cardIndex)) return;
    this.grades.set(cardIndex, remembered);
    this.events.graded(cardIndex, remembered);
  }

  private recordMiss(m: Meteor): void {
    m.missed = true;
    if (this.queue) this.grade(m.cardIndex, false);
    else this.picker.miss(m.cardIndex);
    const key = `${m.prompt}\u0000${m.answer}`;
    if (!this.missed.has(key)) {
      this.missed.set(key, { prompt: m.prompt, answer: m.answer, card: this.options.cards[m.cardIndex] });
    }
  }

  /** Ends the run and reports the result (also used when the last shield is lost). */
  quit(): void {
    if (this.state === 'over') return;
    this.state = 'over';
    this.events.over({
      score: this.score,
      level: this.level,
      correct: this.correct,
      attempts: this.attempts,
      bestStreak: this.bestStreak,
      durationSec: Math.round(this.elapsed),
      withLives: this.maxLives > 0,
      missed: [...this.missed.values()],
      ...(this.queue && {
        review: { graded: this.grades.size, remembered: [...this.grades.values()].filter(Boolean).length },
      }),
    });
  }

  private emitHud(): void {
    this.events.hud(this.hud());
  }
}

// ------------------------------------------------------------------ helpers

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Viramas that link conjuncts in Unicode's grapheme rules (Devanagari, Bengali,
 * Gujarati, Oriya, Telugu, Malayalam): a following letter joins the cluster.
 */
const LINKING_VIRAMA = /[\u094d\u09cd\u0acd\u0b4d\u0c4d\u0d4d]/u;

const graphemes =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/**
 * Splits text into units that are safe to break between (grapheme clusters),
 * so a Thai vowel, a Hindi vowel sign, an emoji skin tone or half a flag never
 * starts a line on its own.
 */
function clusters(text: string): string[] {
  return graphemes ? Array.from(graphemes.segment(text), (s) => s.segment) : fallbackClusters(text);
}

/** Approximate grapheme clusters, for engines without Intl.Segmenter. Exported for tests. */
export function fallbackClusters(text: string): string[] {
  // Fallback where Intl.Segmenter is missing (Hermes): attach marks, joiners, variation
  // selectors, skin tones, the second half of a flag, Thai/Lao SARA AM, and a letter after a
  // linking virama (a conjunct) to the character before them.
  const out: string[] = [];
  let flagHalf = false;
  let afterZwj = false;
  let afterVirama = false;
  for (const ch of text) {
    const regional = /\p{Regional_Indicator}/u.test(ch);
    const attach =
      afterZwj ||
      (afterVirama && /\p{L}/u.test(ch)) ||
      /[\p{M}\u200d\ufe0f\p{Emoji_Modifier}\u0e33\u0eb3]/u.test(ch) ||
      (regional && flagHalf);
    if (out.length > 0 && attach) out[out.length - 1] += ch;
    else out.push(ch);
    afterZwj = ch === '\u200d';
    afterVirama = LINKING_VIRAMA.test(ch);
    flagHalf = regional && !flagHalf;
  }
  return out;
}

/**
 * Breaks text into lines no wider than maxWidth. Words wrap at spaces; a word
 * (or unspaced text such as Chinese or Japanese) that is wider than a line is
 * broken between characters. Past maxLines the last line ends with "…".
 */
export function wrapText(measure: MeasureText, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    if (measure(word) <= maxWidth) {
      line = word;
      continue;
    }
    for (const ch of clusters(word)) {
      if (!line || measure(line + ch) <= maxWidth) line += ch;
      else {
        lines.push(line);
        line = ch;
      }
    }
  }
  if (line) lines.push(line);
  if (lines.length === 0) return [''];
  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  let last = clusters(kept[maxLines - 1]);
  while (last.length > 1 && measure(`${last.join('').trimEnd()}…`) > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.join('').trimEnd()}…`;
  return kept;
}
