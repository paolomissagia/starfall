import { Canvas, createPicture, Picture, Skia, type SkFont, type SkPicture } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type HostInstance,
  type LayoutChangeEvent,
  type TextInputInstance,
} from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { prepareToSpeak, speak, stopSpeaking, useVoice } from '../audio/speech';
import { speaksAt, type SpeechMoment } from '../core/speech';
import { updateSettings, useStore } from '../state/store';
import { colors } from '../ui/theme';
import { useCompact } from '../ui/useCompact';
import { AnswerBox } from './AnswerBox';
import { Engine, TEXT_SIZE, type HudState } from './engine';
import { Hud } from './Hud';
import { BOLD_TTF_BASE64, SEMIBOLD_TTF_BASE64 } from './fontData';
import { CorrectionCard, PauseMenu } from './Overlays';
import { Renderer, type Fonts } from './renderer';
import type { GameProps } from './types';

export default function GameView(props: GameProps) {
  return <Playfield {...props} fonts={gameFonts()} />;
}

// Built from bytes bundled in the JS, not loaded from the .ttf assets: Skia's URI loader never
// settles when Android can't open the file, which left the game on a spinner forever after an OTA
// update. Created on first use (on web, CanvasKit has to be loaded first) and kept for the whole
// app, like the fonts the menus use.
let fonts: Fonts | null = null;
function gameFonts(): Fonts {
  if (fonts) return fonts;
  const typeface = (base64: string) =>
    Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBase64(base64)) ?? undefined;
  const semiBold = typeface(SEMIBOLD_TTF_BASE64);
  const bold = typeface(BOLD_TTF_BASE64);
  // An unreadable font falls back to Skia's default typeface rather than blocking the game.
  fonts = { text: Skia.Font(semiBold, TEXT_SIZE), small: Skia.Font(semiBold, 11), score: Skia.Font(bold, 18) };
  return fonts;
}

const isNative = Platform.OS !== 'web';
/** Skia objects can still be referenced by the last frame on screen; free them after it's gone. */
const DISPOSE_DELAY_MS = 500;

// Shown until the first frame is drawn. One for the whole app, created on first use (on web,
// CanvasKit has to be loaded first) and never freed, so no run can leak or free it early.
let emptyPicture: SkPicture | null = null;
function getEmptyPicture(): SkPicture {
  return (emptyPicture ??= createPicture(() => {}));
}

function Playfield({ cards, otherAnswers, ignoreCase, speech, onGraded, onOver, fonts }: GameProps & { fonts: Fonts }) {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const compact = useCompact();
  const inputRef = useRef<TextInputInstance>(null);
  const [correction, setCorrection] = useState<{ prompt: string; answer: string; cardIndex: number } | null>(null);
  const [paused, setPaused] = useState(false);

  // The engine lives for the whole run; handlers are (re)attached in an effect below.
  const [engine] = useState(
    () => new Engine({ cards, otherAnswers, ignoreCase }, (s) => measureWidth(fonts.text, s)),
  );
  const [hud, setHud] = useState<HudState>(() => engine.hud());

  const sound = useStore((s) => s.settings.sound);
  const voice = useVoice(speech.language);
  // Each time a card falls its word is said once, however often it's shown.
  const said = useRef(false);
  const say = useEffectEvent((moment: SpeechMoment, cardIndex: number) => {
    const word = speech.words[cardIndex];
    if (moment === 'appear') {
      said.current = false;
      if (sound) prepareToSpeak(word, speech.language);
    }
    if (said.current || !sound || !voice || !word || !speaksAt(moment)) return;
    speak(word, voice);
    said.current = true;
  });
  const toggleSound = useCallback(() => {
    if (sound) stopSpeaking();
    updateSettings({ sound: !sound });
    // On the web, the click took the focus from the answer box.
    inputRef.current?.focus();
  }, [sound]);

  const handleGraded = useEffectEvent(onGraded);
  const handleOver = useEffectEvent(onOver);

  useEffect(() => {
    engine.listen({
      hud: setHud,
      correction: (prompt, ans, cardIndex) => setCorrection({ prompt, answer: ans, cardIndex }),
      correctionDone: () => setCorrection(null),
      feedback: (kind, cardIndex) => {
        say(kind, cardIndex);
        if (!isNative) return;
        if (kind === 'impact') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        else if (kind === 'wrong') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else if (kind === 'correct') void Haptics.selectionAsync();
      },
      graded: handleGraded,
      over: handleOver,
    });
  }, [engine]);

  const picture = useSharedValue(getEmptyPicture());

  // Game loop: simulate, then record a new picture for the Skia canvas.
  useEffect(() => {
    const renderer = new Renderer(fonts);
    let raf = 0;
    let last = performance.now();
    let pausedLayout: string | null = null;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      engine.update(dt);
      // While paused nothing moves, so only redraw if the layout changed (e.g. a rotation).
      const layout = engine.paused ? `${engine.w}x${engine.h}@${engine.planet.top},${engine.ceiling}` : null;
      if (engine.w > 0 && (layout === null || layout !== pausedLayout)) picture.value = renderer.draw(engine);
      pausedLayout = layout;
      if (engine.state !== 'over') raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      setTimeout(() => renderer.dispose(), DISPOSE_DELAY_MS);
    };
  }, [engine, fonts, picture]);

  const pause = useCallback(() => {
    engine.pause();
    stopSpeaking();
    inputRef.current?.blur();
    setPaused(engine.paused);
  }, [engine]);
  const resume = () => {
    engine.resume();
    setPaused(false);
    inputRef.current?.focus();
  };
  const endRun = () => {
    setPaused(false);
    engine.quit();
  };
  const onBackground = useEffectEvent(pause);
  const onTogglePause = useEffectEvent(() => (engine.paused ? resume() : pause()));

  // Pause when the app goes to the background or the tab is hidden.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') onBackground();
    });
    return () => sub.remove();
  }, []);

  // Android back button pauses instead of leaving mid-run.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onTogglePause();
      return true;
    });
    return () => sub.remove();
  }, []);

  // Esc pauses on web/desktop.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onTogglePause();
      }
    };
    // Capture phase: the focused answer box stops keydown from bubbling up to window.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // The play area, the answer box and the HUD are measured separately: the planet sits just above
  // the answer box, and rocks spawn just below the HUD.
  const layout = useRef({ width: 0, height: 0, floor: 0, ceiling: 0 });
  const relayout = useCallback(() => {
    const { width, height, floor, ceiling } = layout.current;
    engine.resize(width, height, floor || height, ceiling);
  }, [engine]);
  const onLayout = (e: LayoutChangeEvent) => {
    layout.current.width = e.nativeEvent.layout.width;
    layout.current.height = e.nativeEvent.layout.height;
    relayout();
  };
  const onAnswerLayout = (e: LayoutChangeEvent) => {
    layout.current.floor = e.nativeEvent.layout.y;
    relayout();
  };
  const onHudLayout = useCallback(
    (e: LayoutChangeEvent) => {
      layout.current.ceiling = e.nativeEvent.layout.height;
      relayout();
    },
    [relayout],
  );

  const fieldRef = useRef<HostInstance>(null);
  // On the web, pressing the play area would take the focus from the answer box.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const field = fieldRef.current as unknown as HTMLElement | null;
    const keepFocus = (e: MouseEvent) => e.preventDefault();
    field?.addEventListener('mousedown', keepFocus);
    return () => field?.removeEventListener('mousedown', keepFocus);
  }, []);
  const onPressCanvas = (e: GestureResponderEvent) => {
    inputRef.current?.focus();
    if (Platform.OS !== 'web') {
      engine.peek(e.nativeEvent.locationX, e.nativeEvent.locationY);
      return;
    }
    // On web, touch events don't carry view-relative coordinates; derive them from page coordinates.
    const { pageX, pageY } = e.nativeEvent;
    fieldRef.current?.measureInWindow((x, y) => engine.peek(pageX - x, pageY - y));
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      {/* KeyboardAvoidingView pads itself, but absolute children ignore padding (they sit on the padding
          box). This in-flow view is what actually shrinks, so everything below is laid out inside it. */}
      <View style={styles.stage}>
        <View
          ref={fieldRef}
          style={StyleSheet.absoluteFill}
          onLayout={onLayout}
          onStartShouldSetResponder={() => true}
          onResponderGrant={onPressCanvas}
        >
          <Canvas style={styles.canvas}>
            <Picture picture={picture} />
          </Canvas>
        </View>

        <Hud
          hud={hud}
          compact={compact}
          topInset={insets.top}
          sound={voice === null ? undefined : sound}
          onToggleSound={toggleSound}
          onPause={pause}
          onLayout={onHudLayout}
        />
        {correction && !paused && (
          <CorrectionCard
            prompt={correction.prompt}
            answer={correction.answer}
            word={speech.words[correction.cardIndex]}
            onListen={
              voice && speech.words[correction.cardIndex]
                ? () => {
                    speak(speech.words[correction.cardIndex], voice);
                    inputRef.current?.focus();
                  }
                : undefined
            }
          />
        )}

        <AnswerBox
          inputRef={inputRef}
          correcting={!!correction}
          editable={!paused}
          bottom={Math.max(insets.bottom, 12) + 8}
          onSubmit={(text) => engine.submit(text)}
          onLayout={onAnswerLayout}
        />
        {paused && <PauseMenu onResume={resume} onEnd={endRun} />}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Advance width of a line of text (what layout needs, unlike glyph bounds). */
function measureWidth(font: SkFont, s: string): number {
  if (!s) return 0;
  const widths = font.getGlyphWidths(font.getGlyphIDs(s));
  let total = 0;
  for (const w of widths) total += w;
  return total;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  stage: { flex: 1 },
  // Skia's web Canvas needs a single style object (no arrays).
  canvas: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
});
