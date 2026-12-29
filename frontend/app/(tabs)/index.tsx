import { useCallback, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, record } from '@/src/api/client';
import { useAuth } from '@/src/context/AuthContext';
import { Card, ListRow, LoadFailed, MoodPicker, PageHeader, PhotoCard, Screen, SectionTitle, Skeletons } from '@/src/components/ui';
import { PracticeIcon, type PracticeIconName } from '@/src/components/PracticeIcon';
import { useLoad } from '@/src/hooks/use-load';
import { useNews } from '@/src/offline/connection';
import { photo } from '@/src/offline/media';
import { colors, fonts, radius, spacing, tints, TOUCH } from '@/src/theme';

/** A morning, daytime or evening meditation, changing from day to day. */
function pickForNow(meditations: any[]) {
  const hour = new Date().getHours();
  const category = hour < 11 ? 'focus' : hour < 18 ? 'peace' : 'sleep';
  const fitting = meditations.filter((m) => m.category === category);
  const pool = fitting.length ? fitting : meditations;
  return pool[new Date().getDate() % pool.length];
}

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const [mood, setMood] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [live, setLive] = useState<any>(null);

  const { data, failed, refreshing, refresh, reload } = useLoad(async () => {
    const [meditations, messages, quote] = await Promise.all([
      api.get('/meditations'), api.get('/guru/messages').catch(() => null), api.get('/guru/quote-today').catch(() => null),
    ]);
    return { meditations, message: messages?.[0], quote };
  });

  // Extras that must not hold up the page; refreshed whenever the user comes back to it.
  const loadExtras = useCallback(() => {
    api.get('/stats/me').then(setStats).catch(() => {});
    api.get('/live/aathman-current').then((c) => setLive(c?.is_live_now ? c : null)).catch(() => setLive(null));
  }, []);
  useFocusEffect(loadExtras);
  useNews(loadExtras);

  const pickMood = (key: string) => {
    setMood(key);
    record('mood', { mood: key, kind: 'checkin' }).catch(() => {});
  };

  const first = (user?.name || 'Seeker').trim().split(' ')[0];
  const today = data?.meditations.length ? pickForNow(data.meditations) : null;

  return (
    <Screen testID="home-screen">
      <PageHeader
        eyebrow="Namaste,"
        title={first}
        right={(
          <Pressable testID="home-avatar" onPress={() => router.push('/(tabs)/profile')} accessibilityRole="button" accessibilityLabel="Your profile" style={styles.avatar}>
            <Text style={styles.avatarText} allowFontScaling={false}>{first[0].toUpperCase()}</Text>
          </Pressable>
        )}
      />

      {failed ? <LoadFailed onRetry={reload} /> : !data ? <Skeletons count={3} height={170} /> : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
        >
          {live ? (
            <Pressable testID="home-live" onPress={() => router.push('/(tabs)/satsang')} accessibilityRole="button" style={styles.live}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText} numberOfLines={1}>Guruji is live now</Text>
              <Text style={styles.liveJoin}>Join</Text>
            </Pressable>
          ) : null}

          {today ? (
            <Pressable
              testID="today-practice"
              accessibilityRole="button"
              accessibilityLabel={`Today’s practice: ${today.title}, ${today.duration_minutes} minutes`}
              onPress={() => router.push({ pathname: '/meditation-player', params: { id: today.id } })}
              style={({ pressed }) => [styles.hero, pressed && { opacity: 0.95 }]}
            >
              <Image source={photo(today.cover)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
              <LinearGradient colors={['rgba(16,24,40,0.05)', 'rgba(16,24,40,0.9)']} style={StyleSheet.absoluteFill} />
              <Text style={styles.heroTag}>Today’s practice</Text>
              <View style={styles.heroRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroTitle} numberOfLines={2}>{today.title}</Text>
                  <Text style={styles.heroMeta}>{today.duration_minutes} min</Text>
                </View>
                <View style={styles.heroPlay}><Ionicons name="play" size={24} color={colors.onBrand} style={{ marginLeft: 3 }} /></View>
              </View>
            </Pressable>
          ) : null}

          <View style={styles.actions}>
            <QuickAction icon="meditation" label="Timer" onPress={() => router.push('/meditation-player')} testID="qa-meditate" />
            <QuickAction icon="hand-front-left-outline" label="Mantra" onPress={() => router.push('/mantra')} testID="qa-mantra" />
            <QuickAction icon="weather-night" label="Sleep" onPress={() => router.push('/sleep')} testID="qa-sleep" />
            <QuickAction icon="comment-question-outline" label="Ask Guruji" onPress={() => router.push('/qa')} testID="qa-ask" />
          </View>

          <Card style={styles.block} testID="mood-checkin-card">
            <Text style={styles.cardTitle}>{mood ? 'Thank you for checking in' : 'How do you feel right now?'}</Text>
            <View style={{ marginTop: spacing.md }}><MoodPicker value={mood} onChange={pickMood} testPrefix="mood" /></View>
            {mood ? (
              <Pressable testID="mood-write" onPress={() => router.push({ pathname: '/journal-entry', params: { mood } })} accessibilityRole="button" style={styles.write}>
                <Ionicons name="create-outline" size={18} color={colors.brandSecondary} />
                <Text style={styles.writeText}>Write about it in your diary</Text>
              </Pressable>
            ) : null}
          </Card>

          {stats ? (
            <Pressable testID="home-progress" onPress={() => router.push('/stats')} accessibilityRole="button" style={({ pressed }) => [styles.progress, pressed && { opacity: 0.8 }]}>
              <Figure value={stats.streak} label={stats.streak === 1 ? 'day streak' : 'days streak'} />
              <Figure value={stats.total_minutes} label="minutes" />
              <Figure value={stats.mantra_count} label="chants" />
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ) : null}

          {data.message ? (
            <Pressable testID="guru-message-card" onPress={() => router.push('/guru-messages')} accessibilityRole="button" style={({ pressed }) => [styles.guru, pressed && { opacity: 0.95 }]}>
              <View style={styles.guruHead}>
                <Image source={photo(data.message.cover)} style={styles.guruImg} contentFit="cover" contentPosition="top" />
                <Text style={styles.guruTag}>Message from Guruji</Text>
                <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
              </View>
              <Text numberOfLines={2} style={styles.guruTitle}>{data.message.title}</Text>
              <Text numberOfLines={3} style={styles.guruBody}>{data.message.body}</Text>
            </Pressable>
          ) : null}

          <SectionTitle title="More to practise" action="See all" onAction={() => router.push('/(tabs)/meditation')} testID="see-all-meditations" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            {data.meditations.filter((m: any) => m.id !== today?.id).map((m: any) => (
              <PhotoCard
                key={m.id}
                testID={`meditation-card-${m.id}`}
                cover={m.cover}
                title={m.title}
                minutes={m.duration_minutes}
                onPress={() => router.push({ pathname: '/meditation-player', params: { id: m.id } })}
                style={{ width: 156, height: 180 }}
              />
            ))}
          </ScrollView>

          {data.quote ? (
            <View style={styles.quote} testID="quote-of-day">
              <Text style={styles.quoteText}>“{data.quote.text}”</Text>
              <Text style={styles.quoteBy}>{data.quote.author}</Text>
            </View>
          ) : null}

          <SectionTitle title="Explore" />
          <Card style={{ marginHorizontal: spacing.lg, paddingVertical: 4 }}>
            <ListRow icon="sparkles" tint={tints.violet} label="Aathman Awareness Centre" hint={Platform.OS === 'ios' ? 'Articles and community' : 'Courses, articles and community'} onPress={() => router.push('/community')} testID="explore-community" />
            <ListRow icon="library" tint={tints.brand} label="Books & Magazines" hint="Brahmatheerth by Guruji Sundar" onPress={() => router.push('/books')} testID="explore-books" last />
          </Card>
        </ScrollView>
      )}
    </Screen>
  );
}

function QuickAction({ icon, label, onPress, testID }: { icon: PracticeIconName; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <View style={styles.actionIcon}><PracticeIcon name={icon} size={26} color={colors.onSurface} /></View>
      <Text style={styles.actionLabel} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
    </Pressable>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.figure} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.figureLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.onBrand },
  live: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, marginHorizontal: spacing.lg, marginBottom: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: tints.rose },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.error },
  liveText: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.onSurface },
  liveJoin: { fontSize: 15, fontWeight: '700', color: colors.error },
  hero: { height: 230, marginHorizontal: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceInverse, padding: 20, justifyContent: 'space-between' },
  heroTag: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.92)', color: colors.onSurface, fontSize: 13, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  heroTitle: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '700' },
  heroMeta: { color: 'rgba(255,255,255,0.88)', fontSize: 15, marginTop: 4 },
  heroPlay: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', paddingHorizontal: spacing.md, marginTop: spacing.lg },
  action: { flex: 1, alignItems: 'center' },
  actionIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 13, fontWeight: '600', color: colors.mutedStrong, marginTop: spacing.sm },
  block: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.onSurface },
  write: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: TOUCH, marginTop: spacing.sm },
  writeText: { fontSize: 15, fontWeight: '700', color: colors.brandSecondary },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: tints.green },
  figure: { fontFamily: fonts.display, fontSize: 24, fontWeight: '700', color: colors.onSurface },
  figureLabel: { fontSize: 13, color: colors.mutedStrong },
  guru: { marginHorizontal: spacing.lg, marginTop: spacing.md, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surfaceInverse },
  guruHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  guruImg: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mutedStrong },
  guruTag: { flex: 1, color: colors.brand, fontSize: 14, fontWeight: '700' },
  guruTitle: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontWeight: '700', marginTop: spacing.md },
  guruBody: { color: 'rgba(255,255,255,0.8)', fontSize: 15, lineHeight: 23, marginTop: 6 },
  quote: { marginHorizontal: spacing.lg, marginTop: spacing.xl, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: tints.brand, borderWidth: 1, borderColor: tints.brandBorder },
  quoteText: { fontFamily: fonts.display, fontSize: 20, lineHeight: 30, fontStyle: 'italic', color: colors.onSurface, textAlign: 'center' },
  quoteBy: { fontSize: 14, fontWeight: '600', color: colors.mutedStrong, textAlign: 'center', marginTop: 12 },
});
