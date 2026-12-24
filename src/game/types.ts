import type { GameOptions, GameResult } from './engine';

export interface GameProps extends GameOptions {
  /** What to say for each card. */
  speech: { language: string; words: string[] };
  onGraded: (cardIndex: number, remembered: boolean) => void;
  onOver: (result: GameResult) => void;
}
