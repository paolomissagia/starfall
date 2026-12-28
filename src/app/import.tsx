import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildImport, type DeckFile } from '../core/import';
import { getPendingImport, setPendingImport } from '../state/pendingImport';
import { addImport, useStore } from '../state/store';
import { Button, goBack, H2, Muted, Panel, T } from '../ui/kit';
import { Screen } from '../ui/Screen';
import { colors } from '../ui/theme';
import { toast } from '../ui/toast';

const PREVIEW_CARDS = 8;

/** /import shows what's in the file that was picked, before it's saved. */
export default function ImportPreview() {
  const [file] = useState(getPendingImport);
  useEffect(() => () => setPendingImport(null), []);
  if (!file) return <Redirect href="/decks" />;
  return <Preview file={file} />;
}

function Preview({ file }: { file: DeckFile }) {
  const [id] = useState(() => file.key ?? `file-${Date.now()}`);
  const [swapped, setSwapped] = useState(false);
  const [saving, setSaving] = useState(false);
  const built = useMemo(() => buildImport(file, { id, swapped }), [file, id, swapped]);
  const replaces = useStore((s) => s.imports.some((l) => l.id === id));
  const { deck, skipped, sounds } = built;
  const cards = deck.topics.flatMap((t) => t.cards);
  const shown = cards.slice(0, PREVIEW_CARDS);

  const save = async () => {
    setSaving(true);
    // Saving many sounds keeps the app busy, so the button changes first.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await addImport(built, file);
      router.replace(deck.topics.length > 1 ? `/level/${id}` : `/deck/${id}/all`);
      toast(`${deck.name} is ready to play.`);
    } catch {
      setSaving(false);
      toast('Couldn’t save this deck. Is there enough space on your device?');
    }
  };

  const summary = [
    count(cards.length, 'word'),
    deck.topics.length > 1 && count(deck.topics.length, 'topic'),
    sounds.size > 0 ? count(sounds.size, 'recording') : 'no recordings',
  ];

  return (
    <Screen>
      <Panel>
        <H2>{deck.name}</H2>
        <Muted>{summary.filter(Boolean).join(' · ')}</Muted>
        {skipped > 0 && (
          <Muted style={styles.note}>
            {count(skipped, 'card')} left out: no text on both sides, gaps to fill in, or too long to type.
          </Muted>
        )}
        {replaces && <T style={styles.replaces}>You already have this deck. This replaces it, and its best scores.</T>}

        <View style={styles.table}>
          <View style={[styles.row, styles.head]}>
            <Muted style={styles.cell}>Falls</Muted>
            <Muted style={styles.cell}>You type</Muted>
          </View>
          {shown.map((c, i) => (
            <View key={i} style={[styles.row, i === shown.length - 1 && { borderBottomWidth: 0 }]}>
              <T style={styles.cell}>{c.front}</T>
              <T style={[styles.cell, styles.typed]}>{c.back}</T>
            </View>
          ))}
        </View>
        {cards.length > shown.length && <Muted style={styles.note}>and {cards.length - shown.length} more</Muted>}

        <Button label="⇄ Swap sides" disabled={saving} onPress={() => setSwapped(!swapped)} style={styles.swap} />
        <View style={styles.actions}>
          <Button label="Cancel" disabled={saving} onPress={goBack} style={styles.action} />
          <Button
            variant="primary"
            label={saving ? 'Saving…' : 'Save deck'}
            disabled={saving || cards.length === 0}
            onPress={() => void save()}
            style={styles.action}
          />
        </View>
      </Panel>
    </Screen>
  );
}

function count(n: number, noun: string): string {
  return `${n.toLocaleString()} ${noun}${n === 1 ? '' : 's'}`;
}

const styles = StyleSheet.create({
  note: { fontSize: 13, marginTop: 8 },
  replaces: { fontSize: 14, color: colors.accent, marginTop: 10 },
  table: { borderColor: colors.panelBorder, borderWidth: 1, borderRadius: 10, overflow: 'hidden', marginTop: 16 },
  row: { flexDirection: 'row', borderBottomColor: colors.panelBorder, borderBottomWidth: 1 },
  head: { backgroundColor: 'rgba(255,255,255,0.03)' },
  cell: { flex: 1, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15 },
  typed: { color: colors.accent },
  swap: { marginTop: 16 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  action: { flex: 1 },
});
