import type { SpokenWord } from '../core/speech';
import type { GameOptions, GameResult } from './engine';

export interface GameProps extends GameOptions {
  /** What to say for each card. Missing when the deck's language isn't known. */
  speech?: { language: string; words: SpokenWord[] };
  onGraded: (cardIndex: number, remembered: boolean) => void;
  onOver: (result: GameResult) => void;
}
