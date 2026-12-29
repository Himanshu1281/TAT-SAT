import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { LoadFailed, PhotoCard, Screen, SectionTitle, Skeletons, TopBar } from '@/src/components/ui';
import { useLoad } from '@/src/hooks/use-load';
import { photo } from '@/src/offline/media';
import { colors, fonts, night, radius, spacing } from '@/src/theme';

export default function Sleep() {
  const router = useRouter();
  const { data, failed, reload } = useLoad(async () => {
    const [meditations, sounds] = await Promise.all([api.get('/meditations'), api.get('/music')]);
    return { meditations: meditations.filter((m: any) => m.category === 'sleep'), sounds };
  });

  return (
    <Screen dark testID="sleep-screen">
      <TopBar title="Sleep" dark backID="sleep-back" />
      {failed ? <LoadFailed onRetry={reload} dark /> : !data ? <Skeletons count={3} dark /> : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>
          <Text style={styles.lead}>Rest your mind.{'\n'}Let the day go.</Text>

          <SectionTitle title="Wind down" dark />
          <View style={styles.cards}>
            {data.meditations.map((m: any) => (
              <PhotoCard
                key={m.id}
                testID={`sleep-med-${m.id}`}
                cover={m.cover}
                title={m.title}
                minutes={m.duration_minutes}
                onPress={() => router.push({ pathname: '/meditation-player', params: { id: m.id } })}
                style={{ flex: 1, height: 170 }}
              />
            ))}
          </View>

          <SectionTitle title="Calming sounds" hint="Plays for 30 minutes, or as long as you choose" dark />
          <View style={{ paddingHorizontal: spacing.lg, gap: 12 }}>
            {data.sounds.map((t: any) => (
              <Pressable
                key={t.id}
                testID={`sleep-sound-${t.id}`}
                onPress={() => router.push({ pathname: '/meditation-player', params: { track: t.id } })}
                accessibilityRole="button"
                accessibilityLabel={`Play ${t.title}`}
                style={({ pressed }) => [styles.sound, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.thumb}>
                  <Ionicons name="musical-notes" size={22} color={colors.brand} />
                  <Image source={photo(t.cover)} style={StyleSheet.absoluteFill} contentFit="cover" />
                </View>
                <Text style={styles.soundTitle} numberOfLines={2}>{t.title}</Text>
                <View style={styles.play}><Ionicons name="play" size={18} color={colors.onBrand} style={{ marginLeft: 2 }} /></View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: fonts.display, color: night.text, fontSize: 28, lineHeight: 38, fontWeight: '600', paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  cards: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
  sound: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 12, borderRadius: radius.lg, backgroundColor: night.card, borderWidth: 1, borderColor: night.border },
  thumb: { width: 56, height: 56, borderRadius: radius.md, overflow: 'hidden', backgroundColor: 'rgba(255,186,61,0.15)', alignItems: 'center', justifyContent: 'center' },
  soundTitle: { flex: 1, color: night.text, fontSize: 16, fontWeight: '700' },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
});
