# Starfall

A typing game for learning words. They fall toward a planet and you type the translation before they land, as fast as you can, for points. It's a fun extra next to a tool like Anki: the studying happens there, so Starfall schedules nothing.

Built with Expo (React Native), so one codebase runs on Android and in the browser. iOS works too.

## Run it

```sh
npm install
npm start          # Expo dev server: press a for Android, w for web
npm run web        # web only
npm test           # decks, answer checking, storage and game engine tests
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

The app comes with decks, there to play from the first launch and always up to date. For now that's German A1 for Italian speakers (595 words and phrases in 16 topics).

Players can also import their own (see *Importing decks*), but not edit cards.

The app opens on a homepage. **Start playing** lists the languages and the player's own decks. A language leads to its levels, or straight to the decks of its only one. After a game, **← Decks** goes back to the last list, to pick another. The round play button on a level starts all of it. A level with several decks can be played whole or topic by topic. Both hold the same cards, but each deck has its own best score at each difficulty. **View words** on a deck's page lists every word, with a search and a button to hear it, even when the game is muted.

### Changing the decks

The decks are in `decks/`, which any text editor or spreadsheet can open:

- `decks/index.json` lists the levels and their decks, in the order the app shows them. The order of a level's decks is the suggested path through it, and the app numbers them from it, so names don't have a number. `language` is the one being learned and `speakers` the one the player knows. `learning` is the side of the cards in the language being learned (`front` or `back`), which is the one that's typed.
- `decks/<level>/<deck>.csv` has one card a line: `id,front,back`.

To publish a change:

1. Edit the CSV. For a new card, leave the id empty: `,il gatto,die Katze`. To remove a card, delete its line. For a new deck, add its file (first line `id,front,back`) and list it in `index.json`.
2. Run `node scripts/decks.mjs`. It numbers new cards, reports mistakes with their line, and builds `src/core/library/decks.json`, the file the app reads.
3. If a German word is new or changed, run `node scripts/audio.mjs` to record it (see *Pronunciation*).
4. Before publishing, bump the patch version in `app.json`, `package.json` and `package-lock.json` (once for all the changes published together), and run `node scripts/changes.mjs`. It prints what was added, moved, changed and removed since the last version's tag, for the release notes.
5. Commit everything it changed. Android gets it with the next `npm run ota`, the website and the Anki package when it's deployed. Deploy first, so the app never announces a package that isn't there yet.
6. Tag the commit `v<version>` and push the tag, as the next list starts from it. Put the printed list in the notes of the GitHub release, which the app links to. Make it with `gh release create v<version> --latest=false`, as without an APK, it can't be the latest one.

To move a word to another deck, add it there without an id and delete it from the old one. Then add its new and first ids to `decks/moved.json` (`"de-a1-it/verbi-frequenti/58": "de-a1-it/cibo-e-bevande/33"`). Anki keeps recognising it, so players keep their progress and don't get it twice.

Never change an id, or reuse one for a different word: the Anki export recognises words by `<level>/<deck>/<id>`, and best scores are saved under `<level>/<deck>`. Names can change freely. `decks/last-ids.json` belongs to the script; it keeps a removed card's number from being given out again.

Capitals and punctuation always count in answers, so both sides must end with the same `?` or `!`, and the learned side can't have a tip in parentheses (the script checks). Start sentences, and greetings of several words in German, with a capital on both sides (`Piove`, `Es regnet`), so the prompt shows that the answer needs one. Write everything else as in a dictionary (`grazie`, `danke`), with a capital on German nouns.

Cards can contain commas, in double quotes: `16,"Bene, grazie","Gut, danke"`. They count in answers, so if the German side has one, the Italian side must too. Cards can't contain semicolons, full stops, double quotes or `|`. Two cards of a level can't have the same front, as the level is also played as one deck, unless the back is the same too (`il pesce` is in two topics). A card asks for the main translation, so don't try to rule out every other one. Add a tip in parentheses only where the card can't be answered without it. The usual meaning needs none, only the other one: `andare` and `andare (con un mezzo)`. Better still, use another word: `ciao ciao` for `tschüss`.

### Importing decks

**Import a deck** takes Anki packages (`.apkg`, from any version of Anki, also the one `scripts/anki.mjs` makes) and text files with a card on each line (`.csv`, `.txt`, or Anki's *Notes in Plain Text*). A preview shows the cards before they're saved, and can swap the sides.

- Subdecks become topics. A note is one card, whatever its note type makes of it: its first two fields that mostly hold words. Its sound can be in any field.
- Tips in parentheses are taken off the side that's typed. Pictures and formatting are ignored. Cards without text on both sides, cloze cards and answers over 60 characters are left out, and the preview says how many.
- Importing the same Anki deck again replaces it and forgets its best scores. Anki's *Default* deck, several decks in one file and text files can't be recognised, so they're always added.
- Limits: 40 MB a file, 5,000 cards.

`src/core/import/` reads the files, without native code. `unpack.ts` stops unpacking at a limit, and `sqlite.ts` reads Anki's collection. The two packages in `fixtures/` were made with Anki 26.11.

### What's saved on the device

In AsyncStorage (localStorage on the web): the best run of each deck at each difficulty (`starfall.bests`) and the settings, sound and difficulty (`starfall.settings`). If they can't be read, a warning is shown and nothing is written until the app restarts, so nothing is overwritten. *Reset best scores* in Settings keeps the settings.

Imported decks are files in the app's documents folder, or in IndexedDB on the web (`src/state/importFiles.ts` and `.web.ts`). With more than 25 MB of them, Android leaves the app out of the player's Google backup.

## How it plays

- Rocks fall in a centred lane, away from the edges: 86% of the width on phones, 60% (at most 720 px) on larger screens.
- A run is every card of the deck once, shuffled anew each time. The next card appears after half of a rock's fall, whether or not the one before was answered, with at most three at once. When the sky is empty it comes right away, so a fast typist never waits. Words can be typed in any order, but they land in the order they appeared: a short one is slowed down rather than overtake a long one. The front falls and the back is typed.
- You have 3 lives. A rock that lands costs one, and you must type its answer to go on. The run ends after the last card or without lives; **End run** in the pause menu stops early. If no card was played yet, it goes back without showing results.
- The difficulty, chosen on a deck's page and remembered for all decks, sets how fast rocks fall. From the first to the fastest, a rock takes 30 to 20 seconds to land on Easy, 24 to 15 on Medium and 17 to 10 on Hard. The speed goes up in about nine steps over a run. Decks under about 25 cards have fewer steps and don't reach the fastest. Long answers get extra time.
- Points: 100 a word and up to 150 for speed, times a streak bonus of up to 2, and 500 for each life left when the deck is finished.
- A wrong answer takes no life, but it ends the streak, and the word counts as missed and is worth 50 points. With several words on screen it ends the streak and takes 25 points off the score instead, as there's no telling which one was meant.
- Don't know a word? Tap the rock to see its answer for 2.5 seconds, or until you tap again. You still have to type it, for half the points, it ends the streak, and it counts as missed.
- Pausing hides the rocks and takes their points for speed, as it's time to think. So does retyping a word that landed, for the other rocks on screen, but they stay visible.
- If another card of the deck has the same prompt, with or without a tip, its answer isn't a mistake: "Another word" appears and you try again.
- Answers must be typed exactly: capitals, accents and all punctuation count. Only extra spaces and how a character is encoded don't matter (curly or straight quotes, an accent key used as an apostrophe, long or short dashes, full-width forms). There is no setting to relax this: capitals are part of learning German.
- Text in parentheses on the front is a tip, never typed.

All these numbers are in `RULES` in `src/game/engine.ts`, and the **How to play** page reads them from there.

- Rocks show up to 5 lines. Text without spaces (Chinese, Japanese) wraps between characters, never splitting a character from its marks or an emoji; anything longer ends with "…".
- On phones: the play area shrinks when the keyboard opens and the rocks keep their place, the screen stays awake during a run, impacts and wrong answers vibrate, and the back button pauses.

## Pronunciation

Words are said aloud with recordings that come with the app or an imported deck (`expo-audio`), once the answer is typed or shown, or the rock lands, so they never give the answer away. The front is never spoken, and neither is text in parentheses. The speaker button beside pause mutes the words, for all decks, and is remembered.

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

## Anki export

`node scripts/anki.mjs` packs each level with its recordings into a file such as `dist/german-a1-italian.apkg`, which every version of Anki can import. Nothing in it mentions Starfall. Each word is one card, of Anki's "Basic (type in the answer)" type plus the recording: the player types the language being learned, and the word is said once the answer is shown. Tips are shown but aren't part of the text, so players who turn the cards around don't have to type them. Anki highlights the differences, but players grade themselves. Importing a newer package updates the words and keeps the progress made in Anki, but words we removed stay there, and moved ones stay in their old subdeck, with the tag of the new one.

Vercel runs it after the web build (`vercel.json`, as editing the `scripts` in `package.json` would block over-the-air updates), so the website serves the packages at its root. **Get for Anki** on a level's page links to them. `dist/` is emptied by a web build, so run the script after it.

## Code

| Path | What it does |
| --- | --- |
| `src/app/` | Screens (Expo Router): home, languages, a language's levels, a level's decks, a deck, its words, import, play, results, settings, help, how to play, privacy |
| `src/core/` | Answer checking (`answer.ts`) and what a run is made of (`run.ts`). Plain TypeScript |
| `decks/` | The decks, as CSV files. `scripts/decks.mjs` checks and builds them |
| `src/core/import/` | Reads Anki packages and text files |
| `src/core/library/` | Loads the built decks (`decks.json`, never edited by hand) |
| `decks/voices.json`, `assets/audio/` | The voices and recordings. `scripts/audio.mjs` makes them |
| `src/core/speech.ts` | Takes the tips out of a text |
| `src/audio/sounds.ts` | Finds and plays the recording of a word |
| `src/game/engine.ts` | Game rules and simulation. Plain TypeScript, no rendering |
| `src/game/effects.ts` | Particles, floating text, scars, shake and flash. Visual only |
| `src/game/palette.ts` | Colours used inside the game canvas |
| `src/game/renderer.ts` | Draws each frame with Skia |
| `src/game/GameView.tsx` | Game screen: canvas, game loop, layout measuring, pause handling |
| `src/game/Hud.tsx`, `AnswerBox.tsx`, `Overlays.tsx` | HUD, answer field (owns the typed text), impact and pause cards |
| `src/game/Game.web.tsx` | Web only: loads Skia's WebAssembly runtime before the game |
| `src/state/` | The decks, best scores and settings (`store.ts`), where imported decks are kept (`importFiles.ts`), and how what's saved is validated (`persistence.ts`) |
| `src/ui/` | Shared UI components and theme |

On the web, Skia runs on CanvasKit (WebAssembly). `npm run build:web` copies `canvaskit.wasm` into `public/` first. That file is generated, so it isn't committed.
