import type { Collection } from './collection';
import { GERMAN_A1_IT } from './german-a1-it';
import { SAMPLES_EN } from './samples-en';

export type { Collection, Topic } from './collection';

/** The decks that come with the app. */
export const LIBRARY: Collection[] = [SAMPLES_EN, GERMAN_A1_IT];
