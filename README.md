# Starfall

A spaced repetition game for studying flashcards. Prompts fall toward a planet and you type the answer before they hit the ground; each card comes back about when you'd forget it.

Built with Expo (React Native), so one codebase runs on Android and in the browser. iOS works too.

## Run it

```sh
npm install
npm start          # Expo dev server: press a for Android, w for web
npm run web        # web only
npm test           # parser, answer checking, scheduling, review queue, storage and game engine tests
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

**APKs from before per-deck storage (v0.1.0) have only the old storage code built in.** If one of them falls back to its built-in code (a rollback to embedded, or an update that crashes on launch), it still shows decks from the old value, but without changes made since the migration. Decks it adds are copied over when the update applies again; its changes to decks that were already copied are not. Ship a new APK after the per-deck storage update so the built-in code knows the new storage.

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

Import a deck from the home screen. On Android you choose a file; on the web you drop or choose one.

- **Anki**: File → Export → *Notes in Plain Text (.txt)*. Starfall reads Anki's `#separator`, `#html`, `#deck column`, `#notetype column`, `#tags column` and `#guid column` headers, strips HTML, media and cloze markup, and takes the deck name from the file.
- **CSV / TSV / semicolon / pipe**: one card per line, with the separator detected automatically. Quoted fields are supported. Lines at the top that start with `#` are read as Anki headers or comments, so a card starting with `#` can't be the first line.

The first remaining column is the front and the second is the back. You can swap them on the preview screen. `public/samples/anki-spanish-space.txt` is an example Anki export.

The app-wide settings (daily limits, capitals, sound) are saved in one AsyncStorage value (`starfall.settings`). Decks and review progress are saved on the device, one record per deck: a JSON file in the app's document folder on Android, a localStorage entry on the web. Each record has a schema version. A deck that can't be read is left untouched (never overwritten) and the home screen says so. Decks saved by older versions in a single AsyncStorage value (`starfall.decks.v1`) are copied to per-deck records on launch. `starfall.decks.migration` remembers which decks are done (copied or deleted), so a deleted deck never comes back; a deck that fails to copy is retried next launch. Once everything is copied the old value is ignored. On Android it is never changed, so code built into an older APK still finds its decks if expo-updates falls back to it. On the web it shrinks as decks are copied, to stay within localStorage's ~5 MB. On Android a save writes a temporary file and then moves it into place; if the app is killed mid-save, the next launch recovers the deck from the temporary file.

## Built-in decks

**Browse decks** lists the decks that come with the app: small Spanish, Italian and French samples for English speakers, and German A1 for Italian speakers (532 words and phrases in 14 topics). You choose a language, then a level, then a deck; a level with a single deck opens it directly. A level with several can also be added whole, as one deck (`fullLevel`). A topic and its full level are separate decks: adding one copies the progress made in the other, and after that they are reviewed separately. **View** shows every card of a topic, with a button to add it; adding copies it into a normal saved deck.

Each level is a collection in its own file in `src/core/library/`, listed under its language in `index.ts`. A collection has one card a line (`number|front|back`), so decks ship with over-the-air updates. Topic and card numbers are permanent, because saved decks store them (`source` on the deck, `id` on the card). Editing a card changes it for people who add the deck later; decks already added keep the old text.

## Managing decks

Long-press a deck on the home screen to see its cards, rename it or delete it. **View cards and stats** lists every card with its status (new, due, or when it comes back) and how many reviews were correct or wrong, counted from the review log, so only the first try each day counts. Tap a card to edit or delete it; editing keeps its progress.

The arrows button above the decks lets you drag them into your own order. Until you move one, the newest deck comes first; after that, new decks go at the end. The order is one AsyncStorage value (`starfall.decks.order`, a list of deck ids).

## How it plays

- Rocks fall in a centred lane, away from the edges: 86% of the width on phones, 60% (at most 720 px) on larger screens.
- Rocks fall one at a time, slowly and at the same speed for every card. Long answers get extra time.
- Type the answer and press Enter. One wrong answer is forgiven; a second one counts the card as forgotten.
- If a rock hits the planet, the card counts as forgotten and you must retype the correct answer before play continues.
- Stuck? Tap or click the rock to see its answer for 2.5 seconds. You still have to type it, it scores half points, and the card counts as forgotten.
- A forgotten card returns after three others until you type it from memory, and again the next day. The review ends when every card is done; **End run** (in the pause menu) stops early and the rest stays due.
- Answers must be typed exactly: capitals, accents and most punctuation count, and an answer that lists several words (`big, large`) must be typed in full. Extra spaces, commas, and a `.`, `?` or `!` at the end don't matter, and neither does how a character is encoded (curly or straight quotes, long or short dashes, full-width forms). *Capital letters in answers* on the Settings page can be set to *Ignore*, for all decks; accents and umlauts always count.
- Text in parentheses is context and optional: `bank (money)` accepts `bank`, `bank (money)` and `bank money`. Any context typed must be right.
- Rocks show up to 5 lines. Text without spaces (Chinese, Japanese) wraps between characters, never splitting a character from its marks or an emoji; anything longer ends with "…".
- On phones: the play area shrinks when the keyboard opens and the rocks keep their place, the screen stays awake during a run, impacts and wrong answers vibrate, and the back button pauses.

## Pronunciation

Words in the language being learned are said aloud with the voices of the phone or browser (`expo-speech`), whatever language the device is set to. A word that falls is said as it appears. A word the player has to type is said only after it's typed, peeked at or missed, so it never gives the answer away. Either way it's said once each time the card falls. In a *Mixed* game each card follows its own direction. The other language is never spoken, and neither is text in parentheses.

Built-in decks know their language. For an imported deck, the player picks it under *Pronunciation* on the deck's page, with the side it's on. The speaker button beside pause mutes the words, for all decks, and is remembered.

Without a voice for the language, nothing is said, the button is hidden and the deck's page says why. Two traps on Android: without that check the word is read in the phone's own language with no error, and the same happens for a language code with a region (`de-DE` instead of `de`). A voice may work online, which the privacy policy mentions.

## Scheduling

Players can read a plain-language version of this under **How reviews work** (`src/app/help.tsx`), linked from the home screen and a deck's stats. Update it when these rules change.

Reviews are scheduled with [FSRS-7](https://github.com/open-spaced-repetition/ts-fsrs), aiming for 90% recall. Each result is graded remembered or forgotten; only a card's first result each day counts, the repeats are practice.

- **Order:** due cards first, longest overdue first and shuffled within a day, then new cards picked at random from the whole deck. The shuffle is fixed for the day, so stopping and continuing later gives the same words.
- **Daily limits**, set on the Settings page and shared by all decks, work like Anki's. *New cards a day* (10 by default) caps how many are introduced. *Total cards a day* (200) caps reviews and new cards together, so in each deck new cards wait while there's a backlog.
- If other cards in the deck have the same prompt, their answers aren't counted as mistakes: "Another word" appears and you try again.
- Seeing the front and seeing the back are scheduled separately. With *Mixed*, a card shows only one side per day, and the daily limits count sides.
- A study day starts at 4 am local time.
- Schedules and the review log are stored on the card in the deck's record (`srs`). They don't change the schema version, so older app code keeps them. On the web, a save keeps the longer log if another tab has reviewed since. Importing a deck again creates a new deck without progress.

## Code

| Path | What it does |
| --- | --- |
| `src/app/` | Screens (Expo Router): home, built-in decks, settings, import preview, deck setup, cards and stats, play, results, help, privacy |
| `src/core/` | Deck parser, answer checking, review scheduling (`schedule.ts`) and queue (`review.ts`). Plain TypeScript |
| `src/core/library/` | The built-in decks |
| `src/core/speech.ts` | Which words are said, and when |
| `src/audio/speech.ts` | Finds a voice and speaks |
| `src/game/engine.ts` | Game rules and simulation. Plain TypeScript, no rendering |
| `src/game/effects.ts` | Particles, floating text, scars, shake and flash. Visual only |
| `src/game/palette.ts` | Colours used inside the game canvas |
| `src/game/renderer.ts` | Draws each frame with Skia |
| `src/game/GameView.tsx` | Game screen: canvas, game loop, layout measuring, pause handling |
| `src/game/Hud.tsx`, `AnswerBox.tsx`, `Overlays.tsx` | HUD, answer field (owns the typed text), impact and pause cards |
| `src/game/Game.web.tsx` | Web only: loads Skia's WebAssembly runtime before the game |
| `src/state/` | Decks store (`store.ts`), record format and validation (`persistence.ts`), per-platform storage (`deckStorage.ts` / `.web.ts`) |
| `src/files/` | Picking and reading deck files (native and web versions) |
| `src/ui/` | Shared UI components and theme |

On the web, Skia runs on CanvasKit (WebAssembly). `npm run build:web` copies `canvaskit.wasm` into `public/` first. That file is generated, so it isn't committed.
