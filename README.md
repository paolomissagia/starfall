# Starfall

A spaced repetition game for studying flashcards. Prompts fall toward a planet and you type the answer before they hit the ground; each card comes back about when you'd forget it.

Built with Expo (React Native), so one codebase runs on Android and in the browser. iOS works too.

## Run it

```sh
npm install
npm start          # Expo dev server: press a for Android, w for web
npm run web        # web only
npm test           # decks, answer checking, scheduling, review queue, storage and game engine tests
npm run typecheck
npm run lint
npm run build:web  # static site in dist/ (what Vercel deploys)
```

To try it on an Android phone during development, install **Expo Go** from the Play Store, run `npm start`, press `s` to switch to Expo Go, and scan the QR code. Every library used is included in Expo Go. A development build (`npm run android:release -- --profile development --no-upload`) works too.

## Shipping

Starfall isn't on Google Play. Android APKs are attached to GitHub Releases, and JavaScript changes reach installed apps over the air.

- **JavaScript-only fixes:** ship over the air with `npm run ota`. It passes `--platform android --channel production --environment production`, so orphan iOS bundles are never published (0 GitHub minutes, 0 EAS cloud builds). Use `npm run ota -- --channel preview` for preview APKs. It refuses to publish uncommitted changes and runs typecheck, tests and lint first (`--allow-dirty` and `--skip-checks` override this in an emergency).
- **Native or milestone APKs:** bump `expo.version` in `app.json`, commit, tag and push `v<version>`, then run `npm run android:release` on your machine. It checks that you're on the tagged commit with a clean tree, then builds a signed `arm64-v8a` production APK locally with `eas build --local` (0 GitHub minutes, 0 EAS cloud builds), saves it to `~/Builds/starfall/`, and attaches it to the `v<version>` GitHub Release (creating the release if needed).

Installed apps download updates in the background on launch. Players can also tap **Check for updates** at the bottom of the home screen, which downloads a waiting update and restarts the app on it.

The runtime version uses the `fingerprint` policy, so an update only reaches builds with the same native code. Any change to native code (a library with native code, a config plugin, most `app.json` changes) needs a new APK. Editing the `scripts` in `package.json` also changes the fingerprint, so leave them alone between APKs and run helper scripts with `node scripts/…` instead.

Never automate cloud `eas build`: the Free EAS plan allows 15 Android cloud builds a month. Always pass `--platform android` on `eas update`.

```sh
npm run ota                                       # OTA update to production
npm run android:release                           # local production APK + GitHub Release
npm run android:release -- --profile preview --no-upload   # local preview APK only
```

`eas build --local` still uses the app's EAS project: it signs with the keystore stored on Expo and loads the EAS environment. It needs JDK 17 and the Android SDK (`ANDROID_HOME`), and runs on Linux or macOS. `expo-build-properties` limits Android builds to `arm64-v8a`, which halves native compile time and keeps the APK small.

**Skia is pinned to 2.13.1 on purpose.** 2.14.0, the version Expo SDK 58 recommends, has an Android build regression: its native build peaks at about 8 GB, and the build gets killed on EAS's default worker with "Gradle build daemon disappeared unexpectedly" ([react-native-skia#4272](https://github.com/wcandillon/react-native-skia/issues/4272)). The fix ([#4284](https://github.com/wcandillon/react-native-skia/pull/4284)) is merged but not released yet. Upgrade once a 2.x release includes it, and remove the `expo.install.exclude` entry in `package.json`.

The profiles are in `eas.json`. The app id is `com.paolomissagia.starfall`, set in `app.json`. The privacy policy is served at `/privacy`.

## Decks

The decks come with the app. Players don't import, add or edit anything: every deck is there to play from the first launch, and everyone always has the current version. For now that's German A1 for Italian speakers (570 words and phrases in 16 topics).

The app opens on a homepage. **Start playing** goes one step a screen: the language, its level, then the deck (a level with only one deck leads straight to it). Steps with a single choice are skipped, so while German A1 is the only level it opens that level's decks. After a game, **← Decks** goes back to the last list, to pick another. The round play button on a level starts all of it. A level with several decks can be played whole or topic by topic. Both hold the same cards, so progress in one counts in the other. **View cards and stats** on a deck's page lists every card with its status (new, due, or when it comes back; in *Mixed*, new until both sides are reviewed), lets you search or filter by status, and shows how many reviews were correct or wrong, counted from the review log, so only the first try each day counts. The speaker button on a card says its word, even when the game is muted.

### Changing the decks

The decks are in `decks/`, which any text editor or spreadsheet can open:

- `decks/index.json` lists the levels and their decks, in the order the app shows them. The order of a level's decks is the suggested path through it, and the app numbers them from it, so names don't have a number. `language` is the one being learned and `speakers` the one the player knows. `learning` is the side of the cards in the language being learned (`front` or `back`).
- `decks/<level>/<deck>.csv` has one card a line: `id,front,back`.

To publish a change:

1. Edit the CSV. For a new card, leave the id empty: `,il gatto,die Katze`. To remove a card, delete its line. For a new deck, add its file (first line `id,front,back`) and list it in `index.json`.
2. Run `node scripts/decks.mjs`. It numbers new cards, reports mistakes with their line, and builds `src/core/library/decks.json`, the file the app reads.
3. If a German word is new or changed, run `node scripts/audio.mjs` to record it (see *Pronunciation*).
4. Commit everything it changed. Android gets it with the next `npm run ota`, the website when it's deployed.

Players keep their progress on every card that stays, even when its text changes. New cards show up as new, and removed ones disappear.

Never change an id, or reuse one for a different word: progress is saved under `<level>/<deck>/<id>`. That also means moving a card to another deck, or changing the id of a deck or level, starts it from zero. Names can change freely. `decks/last-ids.json` belongs to the script; it keeps a removed card's number from being given out again.

Capitals always count in answers. Start sentences, and greetings of several words in German, with a capital on both sides (`Piove`, `Es regnet`), so the prompt shows that the answer needs one. Write everything else as in a dictionary (`grazie`, `danke`), with a capital on German nouns.

Cards can't contain commas, semicolons, full stops, double quotes or `|`. Two cards of a level can't have the same front, as the level is also played as one deck. Add a tip in parentheses only where it's needed, such as when one Italian word has two answers: `ciao (quando arrivi)` and `ciao (quando vai via)`.

### What's saved on the device

Everything is in AsyncStorage (localStorage on the web): each reviewed card's schedules under `starfall.progress.<card id>`, the direction of each deck (`starfall.directions`) and the app-wide settings (`starfall.settings`). The decks themselves aren't saved. If stored data can't be read, a warning is shown and writes are paused until the app restarts, so nothing is overwritten. *Reset progress* in Settings deletes the reviews and keeps the settings and directions.

## How it plays

- Rocks fall in a centred lane, away from the edges: 86% of the width on phones, 60% (at most 720 px) on larger screens.
- Rocks fall one at a time, slowly and at the same speed for every card. Long answers get extra time.
- Type the answer and press Enter. A wrong answer counts the card as forgotten.
- If a rock hits the planet, the card counts as forgotten and you must retype the correct answer before play continues.
- Stuck? Tap or click the rock to see its answer for 2.5 seconds. You still have to type it, it scores half points, and the card counts as forgotten.
- A forgotten card returns after three others until you type it from memory, and again the next day. The review ends when every card is done; **End run** (in the pause menu) stops early and the rest stays due. If no card was graded yet, it goes back without showing results.
- Answers must be typed exactly: capitals, accents and most punctuation count. Extra spaces, commas, and a `.`, `?` or `!` at the end don't matter, and neither does how a character is encoded (curly or straight quotes, an accent key used as an apostrophe, long or short dashes, full-width forms). There is no setting to relax this: capitals are part of learning German.
- Text in parentheses is context and optional: `bank (money)` accepts `bank`, `bank (money)` and `bank money`. Any context typed must be right.
- Rocks show up to 5 lines. Text without spaces (Chinese, Japanese) wraps between characters, never splitting a character from its marks or an emoji; anything longer ends with "…".
- On phones: the play area shrinks when the keyboard opens and the rocks keep their place, the screen stays awake during a run, impacts and wrong answers vibrate, and the back button pauses.

## Pronunciation

Words in the language being learned are said aloud: German with recordings that come with the app (`expo-audio`), other languages with the voices of the phone or browser (`expo-speech`), whatever language the device is set to. A word is said only after the card is answered, peeked at or missed, whichever side falls, so it never gives the answer away. It's said once each time the card falls. The other language is never spoken, and neither is text in parentheses.

The language comes from `code` in `decks/index.json`, and the side from `learning`. The speaker button beside pause mutes the words, for all decks, and is remembered.

### Recordings

`decks/voices.json` has the Azure Speech voice of each recorded language. `scripts/audio.mjs` records every word with it into `assets/audio/` and lists the files in `src/audio/recordings.ts`:

```sh
node scripts/audio.mjs
```

It reads the key and region of the Speech resource from `.env.local`, which git ignores:

```sh
AZURE_SPEECH_KEY=…
AZURE_SPEECH_REGION=francecentral
```

It only records what's missing and deletes what no card uses, so run it after any change to the words or voices. `npm test` fails until every word is recorded. A free (F0) Speech resource is enough: it allows 20 requests a minute, so a whole language takes a while. Never commit the key; the app doesn't need it.

To fix a word that sounds wrong, add it to the language's `fixes` with what to say instead, as text or [SSML](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-synthesis-markup-pronunciation), and run the script again: `"fixes": { "die U-Bahn": "die Uh-Bahn" }`. To record another language, add its voice to `decks/voices.json`.

### Voices of the device

For languages without recordings. Without a voice for the language, nothing is said, the button is hidden and the deck's page says why. If the device can't say which voices it has, the button stays. Two traps on Android: without that check the word is read in the phone's own language with no error, and the same happens for a language code with a region (`de-DE` instead of `de`). A voice may work online, which the privacy policy mentions.

Known bug in `expo-speech` (58 and 59): it shuts Android's speech service down for good when the activity is destroyed, so an app reopened from memory can stay silent until it's force-stopped. We wait for Expo to fix it rather than patch it.

## Scheduling

Players can read a plain-language version of this under **How reviews work** (`src/app/reviews.tsx`), linked from Help and a deck's stats. Update it when these rules change.

Reviews are scheduled with [FSRS-7](https://github.com/open-spaced-repetition/ts-fsrs), aiming for 90% recall. Each result is graded remembered or forgotten; only a card's first result each day counts, the repeats are practice (`recordReview` in `store.ts` enforces it).

- **Order:** due cards first, longest overdue first and shuffled within a day, then new cards picked at random from the whole deck. The shuffle is fixed for the day, so stopping and continuing later gives the same words.
- **Daily limits**, set on the Settings page, apply to each level separately and are shared by its decks. *New cards a day* (20 by default) caps how many are introduced. *Total cards a day* (200) caps reviews and new cards together, so in each deck new cards wait while there's a backlog.
- If other cards in the deck have the same prompt, their answers aren't counted as mistakes: "Another word" appears and you try again.
- Seeing the front and seeing the back are scheduled separately. With *Mixed*, a card shows only one side per day, and the daily limits count sides.
- A study day starts at 4 am local time.
- Each card's schedules and review log are saved under its id, so they're shared by every deck that has it.

## Anki export

`node scripts/anki.mjs` packs each level with its recordings into a file such as `dist/german-a1-italian.apkg`, which every version of Anki can import. Nothing in it mentions Starfall. Each word is one card, of Anki's "Basic (type in the answer)" type plus the recording: the player types the language being learned, and the word is said once the answer is shown. Anki highlights the differences, but players grade themselves. Importing a newer package updates the words and keeps the progress made in Anki, but words we removed stay there. It needs the `zip` command. The app doesn't use it, and `dist/` is emptied by a web build.

## Daily reminder

Off until the player turns it on in Settings and saves (Android and iOS; hidden on the web), at 9:00 by default. They're local notifications, so there's no server or push token. `src/core/reminder.ts` plans one a day for the next 14 days for levels the player has started (falling back to all levels before the first review), skipping days with nothing due or new, and `src/reminders/` schedules them again whenever the app opens or closes, a run ends, a direction changes, or the settings change. Someone who stays away longer than that stops getting them. Android may deliver them a little late, as Starfall doesn't ask for the exact-alarm permission.

## Code

| Path | What it does |
| --- | --- |
| `src/app/` | Screens (Expo Router): home, languages, a language's levels, a level's decks, settings, deck setup, cards and stats, play, results, help, how reviews work, privacy |
| `src/core/` | Answer checking, review scheduling (`schedule.ts`) and queue (`review.ts`). Plain TypeScript |
| `decks/` | The decks, as CSV files. `scripts/decks.mjs` checks and builds them |
| `src/core/library/` | Loads the built decks (`decks.json`, never edited by hand) |
| `decks/voices.json`, `assets/audio/` | The voices and recordings. `scripts/audio.mjs` makes them |
| `src/core/speech.ts` | Which words are said, and when |
| `src/audio/speech.ts` | Plays the recording of a word, or finds a voice and speaks |
| `src/reminders/` | Schedules the daily reminder, and its part of the Settings page |
| `src/game/engine.ts` | Game rules and simulation. Plain TypeScript, no rendering |
| `src/game/effects.ts` | Particles, floating text, scars, shake and flash. Visual only |
| `src/game/palette.ts` | Colours used inside the game canvas |
| `src/game/renderer.ts` | Draws each frame with Skia |
| `src/game/GameView.tsx` | Game screen: canvas, game loop, layout measuring, pause handling |
| `src/game/Hud.tsx`, `AnswerBox.tsx`, `Overlays.tsx` | HUD, answer field (owns the typed text), impact and pause cards |
| `src/game/Game.web.tsx` | Web only: loads Skia's WebAssembly runtime before the game |
| `src/state/` | Decks with the player's progress (`store.ts`), what's saved and how it's validated (`persistence.ts`) |
| `src/ui/` | Shared UI components and theme |

On the web, Skia runs on CanvasKit (WebAssembly). `npm run build:web` copies `canvaskit.wasm` into `public/` first. That file is generated, so it isn't committed.
