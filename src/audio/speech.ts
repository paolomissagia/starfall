import { createAudioPlayer, preload, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { RECORDINGS } from './recordings';

/**
 * Says words: with the app's own recordings in the languages that have them (decks/voices.json),
 * and with the voices of the phone or browser in the others.
 */

export interface Voice {
  language: string;
  /** Missing on Android, where the language alone picks the player's preferred voice for it. */
  identifier?: string;
}

function hasRecordings(language: string): boolean {
  return Object.hasOwn(RECORDINGS, language);
}

function recordingFor(language: string, text: string): number | undefined {
  if (!hasRecordings(language)) return undefined;
  const dict = RECORDINGS[language];
  return Object.hasOwn(dict, text) ? dict[text] : undefined;
}

/** Browsers without voices never answer; Android answers once its speech service has started. */
const VOICES_TIMEOUT_MS = 5000;

/** The device's voices, or undefined if it couldn't say, e.g. because Android's speech service isn't connected. */
type Voices = Speech.Voice[] | undefined;

// Shared while it's running: on the web, a second request would cancel the first.
let request: Promise<Voices> | null = null;
function getVoices(): Promise<Voices> {
  request ??= Promise.race([
    Speech.getAvailableVoicesAsync().catch(() => undefined),
    new Promise<Voices>((resolve) =>
      setTimeout(() => resolve(Platform.OS === 'web' ? [] : undefined), VOICES_TIMEOUT_MS),
    ),
  ]).finally(() => {
    request = null;
  });
  return request;
}

/**
 * A voice for the language, null if there is none, or undefined if that's unknown. Always check
 * first: without one, Android reads the word in the phone's own language and reports no error.
 */
async function findVoice(language: string): Promise<Voice | null | undefined> {
  if (hasRecordings(language)) return { language };
  const voices = await getVoices();
  if (!voices) return undefined;
  const matches = voices.filter((v) => v.language.split(/[-_]/)[0].toLowerCase() === language);
  if (matches.length === 0) return null;
  if (Platform.OS === 'android') return { language };
  // On the web, prefer a voice that works on the device over one that sends the word to a server.
  const best = matches.find((v) => 'localService' in v && v.localService) ?? matches[0];
  return { language: best.language, identifier: best.identifier };
}

/**
 * The voice for a language: null if there is none, undefined while looking or if the device couldn't
 * say. Looks again when the app returns, and keeps the last answer if that fails.
 */
export function useVoice(language: string): Voice | null | undefined {
  const recorded = hasRecordings(language);
  const [found, setFound] = useState<{ language: string; voice: Voice | null }>();
  useEffect(() => {
    if (recorded) return;
    let active = true;
    const look = () =>
      void findVoice(language).then((voice) => {
        if (active && voice !== undefined) setFound({ language, voice });
      });
    look();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') look();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [language, recorded]);
  if (recorded) return { language };
  return found?.language === language ? found.voice : undefined;
}

// One for the whole app, created on first use.
let player: AudioPlayer | null = null;
let audioModeSet = false;

/** Gets a word ready to be said without a delay. Only the web has to download it. */
export function prepareToSpeak(text: string, language: string): void {
  const recording = recordingFor(language, text);
  if (recording && Platform.OS === 'web') void preload(recording);
}

/** Says the text, instead of whatever is being said now. */
export function speak(text: string, { language, identifier }: Voice): void {
  stopSpeaking();
  if (!text) return;
  const recording = recordingFor(language, text);
  if (!recording) return Speech.speak(text, { language, voice: identifier });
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
  player.replace(recording);
  player.play();
}

export function stopSpeaking(): void {
  player?.pause();
  void Speech.stop().catch(() => {});
}
