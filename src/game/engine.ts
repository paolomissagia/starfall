import { isCorrect } from '../core/answer';
import type { Card } from '../core/card';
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
  /** The run's cards in the order they fall. The back is typed. */
  cards: Card[];
  /** For each card, answers of other cards in the deck with the same prompt. They aren't mistakes. */
  otherAnswers: string[][];
  difficulty: Difficulty;
}

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
/** How fast the words fall. Nothing else depends on it. */
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Everything that decides how hard a run is and what it's worth. */
export const RULES = {
  lives: 3,
  /** Seconds a rock takes to land in the first and in the fastest part of a run. */
  fall: {
    easy: { slowest: 30, fastest: 20 },
    medium: { slowest: 24, fastest: 15 },
    hard: { slowest: 17, fastest: 10 },
  },
  /** The next rock appears after this share of a rock's fall, typed or not. */
  nextAfter: 0.5,
  /** No more appear while this many are falling. */
  mostAtOnce: 3,
  /** A run has about this many steps from slowest to fastest. Small decks have fewer, and stay slower. */
  steps: 9,
  fewestCardsPerStep: 3,
  /** Long answers get more time: these seconds for each character over `freeCharacters`. */
  secondsPerCharacter: 0.45,
  freeCharacters: 8,
  /** Points for a word, plus up to `speedPoints` for how early it's typed. */
  wordPoints: 100,
  speedPoints: 150,
  /** Added to the multiplier for each word in a row, up to `streakSteps` times. */
  streakBonus: 0.1,
  streakSteps: 10,
  /** Points for a word typed right only after a wrong answer. No bonuses. */
  secondTryPoints: 50,
  /** Taken off for a wrong answer with several words on screen, so guessing isn't free. */
  wrongGuessPoints: 25,
  /** A word whose answer was looked at is worth this share of its points. */
  peekShare: 0.5,
  /** Points for each life left when the deck is finished. */
  lifePoints: 500,
} as const;

export interface HudState {
  score: number;
  streak: number;
  lives: number;
  /** Cards left in the run, including those on screen. */
  remaining: number;
}

export interface MissedCard {
  cardIndex: number;
  prompt: string;
  answer: string;
}

export interface GameResult {
  score: number;
  bestStreak: number;
  durationSec: number;
  /** Cards in the run, and how many were typed right on the first try. */
  total: number;
  correct: number;
  /** Cards that were typed or landed before the run ended. */
  played: number;
  /** Every card was played with a life to spare. */
  cleared: boolean;
  livesLeft: number;
  /** Cards that landed, got a wrong answer or had their answer looked at. */
  missed: MissedCard[];
}

export interface GameEvents {
  hud(state: HudState): void;
  correction(prompt: string, answer: string, cardIndex: number): void;
  correctionDone(): void;
  feedback(kind: 'appear' | 'correct' | 'wrong' | 'impact' | 'peek', cardIndex: number): void;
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
  /** The one on show. */
  face: Face;
  x: number;
  progress: number;
  fallTime: number;
  /** Seconds the answer stays on show. */
  revealLeft: number;
  /** Tapped to see the answer. */
  peeked: boolean;
  /** Got a wrong answer. */
  wrong: boolean;
  /** It hung still during a pause or a correction, which is time to think: no points for speed. */
  frozen: boolean;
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

/** How long a tapped rock shows its answer. */
export const REVEAL_SECONDS = 2.5;
export const TEXT_SIZE = 17;
export const LINE_HEIGHT = 22;
const PAD_X = 16;
/** Most lines of text a rock shows; longer text ends with an ellipsis. */
export const MAX_LINES = 5;
export const PAD_Y = 11;
/** Gap between the bottom of the HUD and the top of a newly spawned rock. */
const SPAWN_GAP = 6;
/** Seconds a new rock takes to fade in below the HUD. */
const FADE_IN_SECONDS = 0.35;
/** Pause before the next card when the sky is empty. Short, so a fast typist never waits. */
const SPAWN_DELAY_SECONDS = 0.3;
/** A rock lands at least this long after the ones before it, so a short word never catches up with a long one. */
const LANDING_GAP_SECONDS = 1.5;
/** Pause after the last card, so its explosion is seen before the results. */
const END_SECONDS = 1.1;

/** How many cards into the run the speed goes up, again and again. */
export function cardsPerStep(cards: number): number {
  return Math.max(RULES.fewestCardsPerStep, Math.round(cards / RULES.steps));
}

/** Seconds a rock takes to land, by how far into the run it is and how much there is to type. */
export function fallSeconds(difficulty: Difficulty, step: number, answerLength: number): number {
  const { slowest, fastest } = RULES.fall[difficulty];
  const base = slowest * (fastest / slowest) ** Math.min(1, step / (RULES.steps - 1));
  return base + Math.max(0, answerLength - RULES.freeCharacters) * RULES.secondsPerCharacter;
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
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private spawnTimer = SPAWN_DELAY_SECONDS;
  private elapsed = 0;
  private correctionAnswer = '';
  private readonly missed: MissedCard[] = [];
  private lives: number = RULES.lives;
  /** How many cards have appeared so far. */
  private spawned = 0;
  /** The cards typed or landed. Not always the first ones: any word on screen can be typed. */
  private readonly played = new Set<number>();
  private cleared = false;
  private endTimer = END_SECONDS;
  private nextId = 1;

  private events: GameEvents = NO_EVENTS;

  constructor(
    private readonly options: GameOptions,
    private readonly measure: MeasureText,
  ) {}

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
      streak: this.streak,
      lives: this.lives,
      remaining: this.options.cards.length - this.played.size,
    };
  }

  pause(): void {
    if (this.state === 'playing' || this.state === 'correction') {
      this.stateBeforePause = this.state;
      for (const m of this.meteors) m.frozen = true;
      this.state = 'paused';
    }
  }

  resume(): void {
    if (this.state === 'paused') this.state = this.stateBeforePause;
  }

  submit(text: string): SubmitResult {
    if (this.state === 'correction') {
      if (!text.trim()) return 'empty';
      if (!isCorrect(text, this.correctionAnswer)) return 'wrong';
      this.events.correctionDone();
      this.state = 'playing';
      return 'correct';
    }
    if (this.state !== 'playing') return 'ignored';
    if (!text.trim()) return 'empty';
    // Between cards there is nothing to answer, so an early Enter isn't a mistake.
    if (this.meteors.length === 0) return 'ignored';

    // Rocks land in the order they appear, so the first match is the most urgent one.
    const hit = this.meteors.find((m) => isCorrect(text, m.answer));
    if (hit) {
      this.destroyMeteor(hit);
      this.events.feedback('correct', hit.cardIndex);
      return 'correct';
    }
    const other = this.meteors.find((m) => this.isOtherAnswer(text, m));
    if (other) {
      this.effects.text(other.x, this.bottom(other) - other.face.h - 8, 'Another word', palette.points);
      return 'other';
    }

    this.streak = 0;
    const [first] = this.meteors;
    // With several words on screen there's no telling which one was meant.
    if (this.meteors.length === 1) {
      first.wrong = true;
      this.recordMiss(first);
    } else if (this.score > 0) {
      const lost = Math.min(this.score, RULES.wrongGuessPoints);
      this.score -= lost;
      this.effects.text(first.x, this.bottom(first) - first.face.h - 8, `−${lost}`, palette.points);
    }
    this.emitHud();
    this.events.feedback('wrong', first.cardIndex);
    return 'wrong';
  }

  /**
   * Shows the answer on the rock under (x, y) for a moment. It ends the streak, and the word
   * still has to be typed, for fewer points, and counts as missed. Tapping it while the answer is on show hides it early.
   */
  peek(x: number, y: number): boolean {
    if (this.state !== 'playing') return false;
    const m = this.meteorAt(x, y);
    if (!m) return false;
    if (m.revealLeft > 0) {
      this.showPrompt(m);
      return true;
    }
    this.setFace(m, m.answerFace);
    m.revealLeft = REVEAL_SECONDS;
    m.peeked = true;
    this.streak = 0;
    this.recordMiss(m);
    this.emitHud();
    this.events.feedback('peek', m.cardIndex);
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
        this.setFace(m, m.revealLeft > 0 ? m.answerFace : m.promptFace);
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

  private showPrompt(m: Meteor): void {
    m.revealLeft = 0;
    this.setFace(m, m.promptFace);
  }

  private meteorAt(x: number, y: number): Meteor | undefined {
    // Generous padding: fingers are less precise than mouse pointers.
    const pad = 16;
    // The oldest is drawn on top.
    return this.meteors.find((m) => {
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

    const allSpawned = this.spawned === this.options.cards.length;
    if (this.meteors.length === 0) {
      if (this.lives === 0 || allSpawned) {
        this.endTimer -= dt;
        if (this.endTimer <= 0) this.quit();
        return;
      }
      this.spawnTimer = Math.min(this.spawnTimer, SPAWN_DELAY_SECONDS);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && !allSpawned && this.meteors.length < RULES.mostAtOnce) this.spawn();

    for (const m of this.meteors) {
      m.progress += dt / m.fallTime;
      if (m.revealLeft > 0) {
        m.revealLeft -= dt;
        if (m.revealLeft <= 0) this.showPrompt(m);
      }
      this.effects.trail(m.x, this.bottom(m) - m.face.h, m.face.w, dt, palette.trail);
    }

    const hit = this.meteors.find((m) => m.progress >= 1);
    if (hit) this.impact(hit);
  }

  // ---------------------------------------------------------------- rules

  private spawn(): void {
    const cardIndex = this.spawned++;
    const { front: prompt, back: answer } = this.options.cards[cardIndex];
    const promptFace = this.makeFace(prompt);
    const [minX, maxX] = this.xRange(promptFace.w);
    const perStep = cardsPerStep(this.options.cards.length);
    const step = Math.floor(cardIndex / perStep);
    const { difficulty } = this.options;
    const lastLanding = Math.max(0, ...this.meteors.map((m) => (1 - m.progress) * m.fallTime));
    const fallTime = Math.max(
      fallSeconds(difficulty, step, answer.length),
      lastLanding > 0 ? lastLanding + LANDING_GAP_SECONDS : 0,
    );
    this.spawnTimer = fallTime * RULES.nextAfter;
    const faster = cardIndex % perStep === 0 && fallSeconds(difficulty, step, 0) < fallSeconds(difficulty, step - 1, 0);
    if (step > 0 && faster) this.effects.text(this.w / 2, this.ceiling + (this.h - this.ceiling) * 0.35, 'Faster!', palette.points);

    this.meteors.push({
      id: this.nextId++,
      cardIndex,
      prompt,
      answer,
      promptFace,
      answerFace: this.makeFace(answer),
      face: promptFace,
      x: minX + Math.random() * (maxX - minX),
      progress: 0,
      fallTime,
      revealLeft: 0,
      peeked: false,
      wrong: false,
      frozen: false,
      seed: Math.random() * 1000,
    });
    this.events.feedback('appear', cardIndex);
  }

  private points(m: Meteor): number {
    if (m.wrong) return RULES.secondTryPoints;
    const speed = m.frozen ? 0 : RULES.speedPoints * (1 - m.progress);
    const multiplier = 1 + clamp(this.streak - 1, 0, RULES.streakSteps) * RULES.streakBonus;
    return Math.round((RULES.wordPoints + speed) * multiplier * (m.peeked ? RULES.peekShare : 1));
  }

  private destroyMeteor(m: Meteor): void {
    if (!m.wrong && !m.peeked) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
    }
    const points = this.points(m);
    this.score += points;
    this.played.add(m.cardIndex);
    this.meteors = this.meteors.filter((other) => other !== m);

    const bottom = this.bottom(m);
    const cx = m.x;
    const cy = bottom - m.face.h / 2;
    this.effects.burst(cx, cy, 34, palette.hit, 380);
    this.effects.ring(cx, cy, 0.5, palette.hitRing);
    this.effects.text(cx, bottom - m.face.h - 8, `+${points}`, palette.points);

    this.finishDeck();
    this.emitHud();
  }

  private impact(m: Meteor): void {
    this.meteors = this.meteors.filter((other) => other !== m);
    this.streak = 0;
    this.lives--;
    this.played.add(m.cardIndex);
    this.recordMiss(m);

    const y = this.surfaceY(m.x);
    this.effects.burst(m.x, y - 6, 46, palette.impact, 460, -1);
    this.effects.ring(m.x, y, 0.7, palette.impactRing);
    this.effects.impact(m.x);

    this.events.feedback('impact', m.cardIndex);
    // Without lives the run is over, also for the other words on screen. This one is in the results.
    if (this.lives === 0) {
      this.meteors = [];
    } else {
      for (const other of this.meteors) other.frozen = true;
      this.state = 'correction';
      this.correctionAnswer = m.answer;
      this.events.correction(m.prompt, m.answer, m.cardIndex);
      this.finishDeck();
    }
    this.emitHud();
  }

  /** After the last card, turns the lives left into points. */
  private finishDeck(): void {
    if (this.played.size < this.options.cards.length) return;
    this.cleared = true;
    this.score += this.lives * RULES.lifePoints;
  }

  /** Whether `text` answers this prompt on another card of the deck (a synonym, say). */
  private isOtherAnswer(text: string, m: Meteor): boolean {
    const others = this.options.otherAnswers[m.cardIndex] ?? [];
    return others.some((answer) => isCorrect(text, answer));
  }

  private recordMiss(m: Meteor): void {
    if (!this.missed.some((other) => other.cardIndex === m.cardIndex)) {
      this.missed.push({ cardIndex: m.cardIndex, prompt: m.prompt, answer: m.answer });
    }
  }

  /** Ends the run and reports the result. */
  quit(): void {
    if (this.state === 'over') return;
    this.state = 'over';
    // A card still falling after a wrong answer or a peek isn't played, so it isn't missed either.
    const missed = this.missed.filter((m) => this.played.has(m.cardIndex));
    this.events.over({
      score: this.score,
      bestStreak: this.bestStreak,
      durationSec: Math.round(this.elapsed),
      total: this.options.cards.length,
      correct: this.played.size - missed.length,
      played: this.played.size,
      cleared: this.cleared,
      livesLeft: this.lives,
      missed,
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
