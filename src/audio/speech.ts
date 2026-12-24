import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/** Says words with the voices of the phone or browser. */

export interface Voice {
  language: string;
  /** Missing on Android, where the language alone picks the player's preferred voice for it. */
  identifier?: string;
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
  const [found, setFound] = useState<{ language: string; voice: Voice | null }>();
  useEffect(() => {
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
  }, [language]);
  return found?.language === language ? found.voice : undefined;
}

/** Says the text after whatever is being said now. */
export function speak(text: string, { language, identifier }: Voice): void {
  if (text) Speech.speak(text, { language, voice: identifier });
}

export function stopSpeaking(): void {
  void Speech.stop().catch(() => {});
}
