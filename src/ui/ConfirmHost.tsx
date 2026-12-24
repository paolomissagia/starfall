import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { setConfirmHandler, type ConfirmRequest } from './confirm';
import { Dialog } from './Dialog';
import { Button, Muted, T } from './kit';

/** Shows the questions asked with `confirm`. Mount once at the root. */
export function ConfirmHost() {
  // Kept after an answer, so the text stays while the dialog fades out.
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setConfirmHandler((next) => {
      setRequest(next);
      setOpen(true);
    });
    return () => setConfirmHandler(null);
  }, []);
  if (!request) return null;

  const close = (confirmed: boolean) => {
    setOpen(false);
    request.answer(confirmed);
  };
  return (
    <Dialog visible={open} onClose={() => close(false)}>
      <T weight="semibold" style={styles.title}>
        {request.title}
      </T>
      <Muted style={styles.message}>{request.message}</Muted>
      <View style={styles.actions}>
        <Button label="Cancel" onPress={() => close(false)} style={styles.action} />
        <Button variant="danger" label={request.confirmLabel} onPress={() => close(true)} style={styles.action} />
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, lineHeight: 26 },
  message: { fontSize: 15, lineHeight: 21, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  action: { flex: 1 },
});
