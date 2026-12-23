import type { GameOptions, GameResult } from './engine';

export interface GameProps extends GameOptions {
  onGraded: (cardIndex: number, remembered: boolean) => void;
  onOver: (result: GameResult) => void;
}
