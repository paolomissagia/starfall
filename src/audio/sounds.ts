import { createAudioPlayer, preload, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

import type { DeckCard } from '../core/card';
import type { LibraryDeck } from '../core/library';
import { speakable } from '../core/speech';
import { RECORDINGS } from './recordings';

/** Plays the recordings of words. A card without one is silent. */

export type Sound = number | string;

/** Finds the recording of a card, or undefined if it has none. */
export type FindSound = (card: DeckCard) => Sound | undefined;

/** The recordings of a deck. */
export function useSounds(deck: LibraryDeck): FindSound {
  return (card) => bundledSound(deck, card);
}

function bundledSound(deck: LibraryDeck, card: DeckCard): number | undefined {
  const words = Object.hasOwn(RECORDINGS, deck.code) ? RECORDINGS[deck.code] : {};
  const word = speakable(card.back);
  return Object.hasOwn(words, word) ? words[word] : undefined;
}

// One for the whole app, created on first use.
let player: AudioPlayer | null = null;
let audioModeSet = false;

/** Gets a sound ready to play without a delay. Only the web has to download it. */
export function prepareSound(sound: Sound | undefined): void {
  if (typeof sound === 'number' && Platform.OS === 'web') void preload(sound);
}

/** Plays the sound, instead of the one playing now. */
export function playSound(sound: Sound | undefined): void {
  stopSound();
  if (sound === undefined) return;
  if (!audioModeSet && Platform.OS !== 'web') {
    audioModeSet = true;
    // Duck background music/podcasts instead of pausing them for a short spoken word.
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    }).catch(() => {
      audioModeSet = false;
    });
  }
  player ??= createAudioPlayer();
  player.replace(sound);
  player.play();
}

export function stopSound(): void {
  player?.pause();
}
