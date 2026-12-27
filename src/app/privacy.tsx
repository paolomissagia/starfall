import { Article } from '../ui/Article';

const UPDATED = '27 December 2026';

const SECTIONS: [string, string][] = [
  [
    'The short version',
    'Starfall has no accounts, no ads and no analytics, and never sells data. Your progress is kept on your device, and on Android also in your own Google backup if you use it. The Android app contacts Expo to look for updates, and in languages without recordings of our own the speech service of your device may process words online to say them aloud.',
  ],
  [
    'Your progress stays on your device',
    'Your settings and your review history (which cards you remembered, and when) are stored only on your device (app storage on Android and iOS, browser storage on the web). Starfall never sends them to its developer. If backup is turned on in your Android settings, Android may include them in the backup of your Google account, so they can return when you reinstall the app or change phones. Reset progress in Settings deletes your review history from the device. Uninstalling the app or clearing your browser data deletes your settings too.',
  ],
  [
    'Spoken words',
    'German and Italian words are recordings that come with the app, so they aren’t sent to any speech service. To say words in other languages, Starfall passes the text of the word to the speech service of your phone or browser. Depending on the service and the voice, it may send that text to its provider (for example Google) to create the audio, under that provider’s privacy policy. Starfall sends nothing else with it. To avoid this, mute the sound during a game.',
  ],
  [
    'Updates',
    'The Android app asks Expo (expo.dev), the service that delivers its updates, for a newer version when it starts and when you tap Check for updates. The request includes the version you have and a random ID created for this installation, and Expo sees your IP address, as with any request. If the app crashed while starting, it also includes the error message. It doesn’t include your progress. The web version doesn’t do this.',
  ],
  [
    'Permissions',
    'The app asks permission to send notifications only if you turn on the daily reminder. Reminders are created on your phone, without any server. It asks for no other special permissions. It uses vibration for game feedback and keeps the screen awake while you play.',
  ],
  [
    'Website hosting',
    'The web version is hosted on Vercel. Like any web host, Vercel may process standard technical data such as IP addresses in server logs to deliver and protect the site. Starfall itself does not use this data.',
  ],
  [
    'Children',
    'Starfall does not knowingly collect personal information from children, and works the same way for everyone.',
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
