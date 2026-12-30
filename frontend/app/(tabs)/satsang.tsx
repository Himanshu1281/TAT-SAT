import { useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { Button, Card, LoadFailed, Notice, PageHeader, Screen, SectionTitle, Segmented, Skeletons } from '@/src/components/ui';
import { GURUJI_IMAGE, photo } from '@/src/offline/media';
import { useLoad } from '@/src/hooks/use-load';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

type Kind = 'satsang' | 'yoga';
const KINDS: { key: Kind; label: string }[] = [{ key: 'satsang', label: 'Satsang' }, { key: 'yoga', label: 'Yoga' }];
const STREAMS_URL = 'https://www.youtube.com/@Aathmanawarenesscentre/streams';

export default function SatsangTab() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [kind, setKind] = useState<Kind>('satsang');
  const { data, failed, refreshing, refresh, reload } = useLoad(async () => {
    const [sessions, channel, current] = await Promise.all([
      api.get('/live/sessions'),
      api.get('/live/aathman-channel'),
      api.get('/live/aathman-current').catch(() => null),
    ]);
    return { sessions, channel, current };
  });

  const live = !!data?.current?.is_live_now;
  const sessions = (data?.sessions || []).filter((x: any) => x.kind === kind);

  const watch = (session?: any) => {
    if (live && session) api.post('/live/attend', { session_id: session.id }).catch(() => {});
    router.push({
      pathname: '/live-player',
      params: {
        title: (live && session?.title) || data?.current?.title || 'Aathman satsang',
        channel: data?.channel?.channel_id,
        ytid: data?.current?.video_id || '',
        live: live ? '1' : '0',
      },
    });
  };

  return (
    <Screen testID="satsang-screen">
      <PageHeader title="Satsang" />
      {failed ? <LoadFailed onRetry={reload} /> : !data ? <Skeletons count={2} height={220} /> : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
        >
          <View style={styles.hero} testID="aathman-channel-card">
            <Image source={photo(GURUJI_IMAGE)} style={[styles.heroImg, { height: Math.max(230, Math.min(width * 0.55, 380)) }]} contentFit="cover" contentPosition={{ top: '30%', left: '50%' }} transition={200} />
            {live ? <Text style={styles.live}>Live now</Text> : null}
            <View style={{ padding: 20 }}>
              <Text style={styles.heroTitle} numberOfLines={2}>{live ? data.current.title || 'Guruji is live' : 'Sit with Guruji'}</Text>
              <Text style={styles.heroBody}>{live ? 'Watch and chat with other seekers.' : 'Watch the newest video from the Aathman channel.'}</Text>
              <Button title={live ? 'Join live' : 'Watch latest'} icon="play" onPress={() => watch(data.sessions[0])} testID="watch-live-btn" style={{ marginTop: spacing.md }} />
            </View>
          </View>

          <SectionTitle title="Upcoming" hint="Streamed on the Aathman YouTube channel" />
          <View style={{ paddingHorizontal: spacing.lg }}>
            <Segmented options={KINDS} value={kind} onChange={setKind} testPrefix="kind" />
            {sessions.length === 0 ? <Notice icon="calendar-outline" title="Nothing scheduled" body="New gatherings will appear here." /> : (
              <Card style={{ marginTop: spacing.md, paddingVertical: 4 }}>
                {sessions.map((x: any, i: number) => {
                  const start = new Date(x.start_at);
                  return (
                    <View key={x.id} style={[styles.session, i < sessions.length - 1 && styles.line]} testID={`live-${x.id}`}>
                      <View style={styles.date}>
                        <Text style={styles.dateMonth} allowFontScaling={false}>{start.toLocaleDateString(undefined, { month: 'short' })}</Text>
                        <Text style={styles.dateDay} allowFontScaling={false}>{start.getDate()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sessionTitle} numberOfLines={2}>{x.title}</Text>
                        <Text style={styles.sessionMeta}>{start.toLocaleDateString(undefined, { weekday: 'long' })}, {start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
                        <Text style={styles.sessionMeta}>with {x.host}</Text>
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}
            <Button title="All past streams" icon="logo-youtube" variant="outline" onPress={() => Linking.openURL(STREAMS_URL)} testID="all-streams-btn" style={{ marginTop: spacing.md }} />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { marginHorizontal: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceInverse },
  heroImg: { width: '100%' },
  live: { position: 'absolute', top: 20, left: 20, overflow: 'hidden', backgroundColor: colors.error, color: '#FFFFFF', fontSize: 13, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  heroTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, fontWeight: '700', color: '#FFFFFF' },
  heroBody: { fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  session: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  date: { width: 54, height: 60, borderRadius: radius.md, backgroundColor: tints.brand, alignItems: 'center', justifyContent: 'center' },
  dateMonth: { fontSize: 13, fontWeight: '600', color: colors.mutedStrong },
  dateDay: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, fontWeight: '700', color: colors.onSurface },
  sessionTitle: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
  sessionMeta: { fontSize: 14, color: colors.muted, marginTop: 2 },
});
