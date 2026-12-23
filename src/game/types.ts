import type { Card } from '../core/parser';
import type { DeckSettings } from '../state/types';
import type { GameResult, ReviewOptions } from './engine';

export interface GameProps {
  cards: Card[];
  settings: DeckSettings;
  /** Makes this a review run (see GameOptions). */
  review?: ReviewOptions;
  onGraded?: (cardIndex: number, remembered: boolean) => void;
  onOver: (result: GameResult) => void;
}
