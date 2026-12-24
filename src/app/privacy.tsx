import { Article } from '../ui/Article';

const UPDATED = '24 December 2026';

const SECTIONS: [string, string][] = [
  [
    'The short version',
    'Starfall does not collect or sell any personal data. Your decks are not uploaded, but the speech service of your device may process words online to say them aloud. Starfall has no accounts, no ads, no analytics and no tracking.',
  ],
  [
    'Your decks stay on your device',
    'Decks you import, your settings and your review history (which cards you remembered, and when) are stored only on your device (app storage on Android and iOS, browser storage on the web). Starfall never uploads them to a server. Uninstalling the app or clearing your browser data deletes them.',
  ],
  [
    'Spoken words',
    'To say words aloud, Starfall passes the text of the word to the speech service of your phone or browser. Depending on the service and the voice, it may send that text to its provider (for example Google) to create the audio, under that provider’s privacy policy. Starfall sends nothing else with it. To avoid this, mute the sound during a game.',
  ],
  [
    'Files you import',
    'When you choose a deck file, Starfall reads it on your device to create the deck. The file is not uploaded or shared.',
  ],
  [
    'Permissions',
    'The Android app asks for no special permissions. It uses vibration for game feedback and keeps the screen awake while you play.',
  ],
  [
    'Website hosting',
    'The web version is hosted on Vercel. Like any web host, Vercel may process standard technical data such as IP addresses in server logs to deliver and protect the site. Starfall itself does not use this data.',
  ],
  [
    'Children',
    'Starfall does not knowingly collect information from anyone, including children.',
  ],
  [
    'Changes',
    'If this policy changes, the new version will be posted on this page with a new date.',
  ],
  [
    'Contact',
    'Questions about this policy can be raised at github.com/paolomissagia/starfall/issues.',
  ],
];

export default function Privacy() {
  return <Article title="Privacy policy" note={`Last updated ${UPDATED}`} sections={SECTIONS} />;
}
