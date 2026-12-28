import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/space-grotesk';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { loadSaved, useStore } from '../state/store';
import { colors } from '../ui/theme';
import { toast, ToastHost } from '../ui/toast';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  const savedLoaded = useStore((s) => s.loaded);
  const saveFailed = useStore((s) => s.saveFailed);
  const loadFailed = useStore((s) => s.loadFailed);
  const importsFailed = useStore((s) => s.importsFailed);
  const ready = (fontsLoaded || !!fontError) && savedLoaded;

  useEffect(() => {
    void loadSaved();
  }, []);

  useEffect(() => {
    if (saveFailed) toast('Saving failed, so your best scores may be lost when you close the app.');
  }, [saveFailed]);

  useEffect(() => {
    if (loadFailed) toast("Your best scores couldn't be read, so new ones won't be saved. Restart the app to try again.");
  }, [loadFailed]);

  useEffect(() => {
    if (importsFailed) toast("Your imported decks couldn't be read. Restart the app to try again.");
  }, [importsFailed]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          title: 'Starfall',
          contentStyle: { backgroundColor: colors.bg },
          // Each step towards a game slides in, and out again on the way back. The game itself fades.
          animation: 'slide_from_right',
        }}
      >
        {/* Never two at once: a fast double tap on play would start a second game that runs unseen. */}
        <Stack.Screen
          name="play/[level]/[deck]"
          options={{ gestureEnabled: false, animation: 'fade' }}
          dangerouslySingular={() => 'play'}
        />
        <Stack.Screen name="results" options={{ animation: 'fade' }} />
        {/* It only ever replaces the results, which is a step back. */}
        <Stack.Screen name="level/[level]" options={{ animationTypeForReplace: 'pop' }} />
      </Stack>
      <ToastHost />
    </View>
  );
}
