import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { useNews } from '@/src/offline/connection';
import { Button, IconButton, LoadFailed, Notice, PageHeader, Screen, Skeletons } from '@/src/components/ui';
import { dayKey, friendlyDay, fromDayKey } from '@/src/dates';
import { moodFor } from '@/src/moods';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

const DAYS_SHOWN = 30;

export default function DiaryTab() {
  const router = useRouter();
  const strip = useRef<ScrollView>(null);
  const [entries, setEntries] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setEntries(await api.get('/diary'));
    } catch {
      setFailed(true); // entries already on screen stay there
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); setDay(null); }, [load]));
  useNews(load);

  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS_SHOWN - 1 - i));
    return dayKey(d);
  });
  const written = useMemo(() => new Set((entries || []).map((e) => e.date)), [entries]);
  const rows = (entries || []).filter((e) => !day || e.date === day);
  const write = () => router.push('/journal-entry');

  return (
    <Screen testID="diary-screen">
      <PageHeader title="Dear Diary" right={<IconButton icon="add" label="Write a new entry" filled onPress={write} testID="add-entry-btn" />} />

      {/* Today is on the right, so start there */}
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={() => strip.current?.scrollToEnd({ animated: false })}
        style={styles.strip}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
      >
        {days.map((d) => {
          const on = d === day;
          const date = fromDayKey(d);
          return (
            <Pressable
              key={d}
              testID={`cal-day-${d}`}
              onPress={() => setDay(on ? null : d)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${friendlyDay(d)}${written.has(d) ? ', has an entry' : ''}`}
              style={[styles.day, d === dayKey() && { borderColor: colors.brand }, on && styles.dayOn]}
            >
              <Text style={[styles.weekday, on && { color: 'rgba(255,255,255,0.75)' }]} allowFontScaling={false}>{date.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
              <Text style={[styles.dayNumber, on && { color: '#FFFFFF' }]} allowFontScaling={false}>{date.getDate()}</Text>
              <View style={[styles.dot, written.has(d) && { backgroundColor: colors.brand }]} />
            </Pressable>
          );
        })}
      </ScrollView>

      {!entries && failed ? <LoadFailed onRetry={load} /> : !entries ? <Skeletons count={3} /> : (
        <FlatList
          data={rows}
          keyExtractor={(e) => e.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
          ListHeaderComponent={day ? (
            <View style={styles.filter}>
              <Text style={styles.filterText}>{friendlyDay(day)}</Text>
              <Button title="Show all" variant="outline" small onPress={() => setDay(null)} testID="clear-date" />
            </View>
          ) : null}
          ListEmptyComponent={(
            <Notice
              icon="book-outline"
              title={day ? 'No entry on this day' : 'Your first page is waiting'}
              body={day ? undefined : 'A few honest words are enough. Only you can read your diary.'}
              action={day ? undefined : 'Write an entry'}
              onAction={write}
              testID="diary-empty"
              actionID="empty-add-btn"
            />
          )}
          renderItem={({ item }) => {
            const mood = moodFor(item.mood);
            return (
              <Pressable
                testID={`entry-${item.id}`}
                onPress={() => router.push({ pathname: '/diary-read', params: { id: item.id } })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.entry, pressed && { opacity: 0.8 }]}
              >
                <View style={[styles.entryMood, { backgroundColor: mood?.tint || tints.grey }]}><Text style={{ fontSize: 22 }}>{mood?.emoji || '📝'}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.entryDate}>{friendlyDay(item.date)}{item.waiting ? ' · only on this phone for now' : ''}</Text>
                  {item.title ? <Text style={styles.entryTitle} numberOfLines={1}>{item.title}</Text> : null}
                  <Text style={styles.entryBody} numberOfLines={item.title ? 2 : 3}>{item.content}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, flexShrink: 0, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  day: { width: 50, height: 70, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.onSurface, borderColor: colors.onSurface },
  weekday: { fontSize: 12, fontWeight: '600', color: colors.muted },
  dayNumber: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, fontWeight: '700', color: colors.onSurface },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  filter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filterText: { fontSize: 17, fontWeight: '700', color: colors.onSurface },
  entry: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  entryMood: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  entryDate: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  entryTitle: { fontSize: 17, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
  entryBody: { fontSize: 15, lineHeight: 22, color: colors.mutedStrong, marginTop: 2 },
});
