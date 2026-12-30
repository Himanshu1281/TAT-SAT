import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { Chips, LoadFailed, Notice, PageHeader, PhotoCard, Screen, Skeletons } from '@/src/components/ui';
import { useLoad } from '@/src/hooks/use-load';
import { colors, radius, spacing } from '@/src/theme';

const CATEGORIES = [
  { key: 'All', label: 'All' },
  { key: 'Focus', label: 'Focus' },
  { key: 'Peace', label: 'Peace' },
  { key: 'Sleep', label: 'Sleep' },
];

export default function MeditationTab() {
  const router = useRouter();
  // Half the row, so the cards line up with the edges on every screen and a lone last card stays half wide
  const half = (useWindowDimensions().width - spacing.lg * 2 - spacing.md) / 2;
  const [category, setCategory] = useState('All');
  const { data, failed, refreshing, refresh, reload } = useLoad<any[]>(() => api.get('/meditations'));
  const rows = (data || []).filter((m) => category === 'All' || m.category === category.toLowerCase());

  return (
    <Screen testID="meditation-screen">
      <PageHeader title="Meditate" />
      <Chips options={CATEGORIES} value={category} onChange={setCategory} testPrefix="cat" />
      {failed ? <LoadFailed onRetry={reload} /> : !data ? <Skeletons count={3} height={180} /> : (
        <FlatList
          data={rows}
          keyExtractor={(m) => m.id}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={{ gap: spacing.md, padding: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListHeaderComponent={(
            <Pressable testID="open-timer" onPress={() => router.push('/meditation-player')} accessibilityRole="button" style={({ pressed }) => [styles.timer, pressed && { opacity: 0.85 }]}>
              <View style={styles.timerIcon}><Ionicons name="timer-outline" size={24} color={colors.onBrand} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.timerTitle}>Meditation timer</Text>
                <Text style={styles.timerHint}>Choose your own time, sound and bell</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
            </Pressable>
          )}
          ListEmptyComponent={<Notice icon="leaf-outline" title="Nothing here yet" body="Try another category." />}
          renderItem={({ item }) => (
            <PhotoCard
              testID={`med-${item.id}`}
              cover={item.cover}
              title={item.title}
              minutes={item.duration_minutes}
              onPress={() => router.push({ pathname: '/meditation-player', params: { id: item.id } })}
              style={{ width: half, height: 190 }}
            />
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  timer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceInverse },
  timerIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  timerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  timerHint: { color: 'rgba(255,255,255,0.75)', fontSize: 14, marginTop: 2 },
});
