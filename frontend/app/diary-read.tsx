import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, record } from '@/src/api/client';
import { IconButton, LoadFailed, Screen, Skeletons, TopBar } from '@/src/components/ui';
import { confirm } from '@/src/confirm';
import { friendlyDay } from '@/src/dates';
import { useLoad } from '@/src/hooks/use-load';
import { moodFor } from '@/src/moods';
import { colors, fonts, radius, spacing } from '@/src/theme';

/** From the diary list, which is also on the phone when there is no internet. */
async function findEntry(id: string) {
  const entries: any[] = await api.get('/diary');
  return entries.find((e) => e.id === id) || api.get(`/diary/${id}`);
}

export default function DiaryRead() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: entry, failed, reload } = useLoad<any>(() => findEntry(id));
  const [deleting, setDeleting] = useState(false);
  const [notDeleted, setNotDeleted] = useState(false);
  const mood = moodFor(entry?.mood);

  const remove = async () => {
    if (!await confirm('Delete this entry?', 'This cannot be undone.', 'Delete')) return;
    setDeleting(true);
    setNotDeleted(false);
    try {
      await record('diary-delete', { id });
      if (router.canGoBack()) router.back(); else router.replace('/(tabs)/diary');
    } catch {
      setNotDeleted(true);
    } finally { setDeleting(false); }
  };

  return (
    <Screen testID="diary-read-screen">
      <TopBar
        title={entry ? friendlyDay(entry.date) : ''}
        backID="read-back"
        right={entry ? <IconButton icon="trash-outline" label="Delete entry" tone={colors.error} onPress={remove} disabled={deleting} testID="read-delete" /> : null}
      />
      {failed ? <LoadFailed onRetry={reload} /> : !entry ? <Skeletons count={1} height={240} /> : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
          {notDeleted ? <Text style={styles.error}>The entry was not deleted. Please try again.</Text> : null}
          <View style={styles.meta}>
            {mood ? <Text style={[styles.mood, { backgroundColor: mood.tint }]}>{mood.emoji}  {mood.label}</Text> : null}
            {entry.created_at ? <Text style={styles.time}>{new Date(entry.created_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text> : null}
          </View>
          {entry.title ? <Text style={styles.title}>{entry.title}</Text> : null}
          <Text style={styles.body} selectable>{entry.content}</Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.error, fontSize: 14, marginBottom: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mood: { overflow: 'hidden', fontSize: 15, fontWeight: '600', color: colors.onSurface, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  time: { color: colors.muted, fontSize: 14 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 36, fontWeight: '700', color: colors.onSurface, marginTop: spacing.lg },
  body: { color: colors.onSurface, fontSize: 17, lineHeight: 29, marginTop: spacing.md },
});
