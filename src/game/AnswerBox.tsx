import { useState, type RefObject } from 'react';
import { Animated, Platform, StyleSheet, TextInput, type LayoutChangeEvent, type TextInputInstance } from 'react-native';

import { colors, fonts } from '../ui/theme';
import type { SubmitResult } from './engine';

const isNative = Platform.OS !== 'web';

interface Props {
  inputRef: RefObject<TextInputInstance | null>;
  correcting: boolean;
  editable?: boolean;
  bottom: number;
  /** Checks the typed text; the box clears on 'correct' and 'other', and shakes on 'wrong'. */
  onSubmit: (text: string) => SubmitResult;
  onLayout: (e: LayoutChangeEvent) => void;
}

/**
 * The answer field. It owns the typed text, so a keystroke re-renders only
 * this box, not the whole game screen.
 */
export function AnswerBox({ inputRef, correcting, editable = true, bottom, onSubmit, onLayout }: Props) {
  const [answer, setAnswer] = useState('');
  const [shake] = useState(() => new Animated.Value(0));

  // A half-typed answer to another word would be in the way of the one to retype.
  const [wasCorrecting, setWasCorrecting] = useState(correcting);
  if (correcting !== wasCorrecting) {
    setWasCorrecting(correcting);
    if (correcting) setAnswer('');
  }

  const submit = () => {
    const result = onSubmit(answer);
    if (result === 'correct' || result === 'other') {
      setAnswer('');
    } else if (result === 'wrong') {
      shake.setValue(0);
      Animated.sequence(
        [8, -8, 6, -6, 0].map((toValue) =>
          Animated.timing(shake, { toValue, duration: 55, useNativeDriver: isNative }),
        ),
      ).start();
    }
    // Keep the keyboard up for the next answer.
    inputRef.current?.focus();
  };

  return (
    <Animated.View onLayout={onLayout} style={[styles.wrap, { bottom, transform: [{ translateX: shake }] }]}>
      <TextInput
        ref={inputRef}
        value={answer}
        onChangeText={setAnswer}
        onSubmitEditing={submit}
        editable={editable}
        submitBehavior="submit"
        // react-native-web doesn't read submitBehavior yet and defaults blurOnSubmit to true.
        blurOnSubmit={false}
        autoFocus
        placeholder={correcting ? 'Type it to continue' : 'Type the answer'}
        placeholderTextColor="rgba(154,160,200,0.8)"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        importantForAutofill="no"
        returnKeyType="send"
        enterKeyHint="send"
        accessibilityLabel="Your answer"
        style={[styles.input, correcting && styles.correcting]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  input: {
    width: '100%',
    maxWidth: 560,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 19,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(170,245,255,0.45)',
    backgroundColor: 'rgba(5,10,25,0.88)',
  },
  correcting: { borderColor: colors.accent },
});
