import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors } from './theme';

/** Full-screen spinner on the app background. */
export function Loading() {
  return (
    <View style={styles.root}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
