import type { Sound } from '../audio/sounds';
import type { GameOptions, GameResult } from './engine';

export interface GameProps extends GameOptions {
  /** The recording of a card's word, if it has one. */
  soundOf: (cardIndex: number) => Sound | undefined;
  onOver: (result: GameResult) => void;
}
