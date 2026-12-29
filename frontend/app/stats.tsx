import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '@/src/api/client';
import { Card, Chips, LoadFailed, Notice, Screen, SectionTitle, Segmented, Skeletons, TopBar } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useLoad } from '@/src/hooks/use-load';
import { MOODS } from '@/src/moods';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

const LEVEL = 500;
const RANGES: { key: 'week' | 'month'; label: string }[] = [{ key: 'week', label: 'Week' }, { key: 'month', label: 'Month' }];
const SCOPES = [{ key: 'state', label: 'My state' }, { key: 'national', label: 'National' }, { key: 'international', label: 'Everyone' }];

const sum = (counts: Record<string, number>) => Object.values(counts || {}).reduce((a, b) => a + Number(b), 0);

export default function Stats() {
  const { user } = useAuth();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [scope, setScope] = useState('national');
  const main = useLoad(async () => {
    const [stats, weekly, monthly] = await Promise.all([api.get('/stats/me'), api.get('/mood/weekly-stats'), api.get('/mood/monthly-stats')]);
    return { stats, weekly, monthly };
  });
  const { stats, weekly, monthly } = main.data || {};
  const points = stats?.points || 0;
  const intoLevel = points % LEVEL;

  return (
    <Screen testID="stats-screen">
      <TopBar title="My progress" backID="stats-back" />
      {main.failed ? <LoadFailed onRetry={main.reload} /> : !main.data ? <Skeletons count={3} height={160} /> : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={main.refreshing} onRefresh={main.refresh} tintColor={colors.brand} colors={[colors.brand]} />}
        >
          <View style={styles.level} testID="points-card">
            <View style={styles.levelHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.levelLabel}>Level {Math.floor(points / LEVEL) + 1}</Text>
                <Text style={styles.points}>{points} <Text style={styles.pointsUnit}>points</Text></Text>
              </View>
              <View style={styles.streak}>
                <Ionicons name="flame" size={20} color={colors.brand} />
                <Text style={styles.streakText}>{stats.streak} {stats.streak === 1 ? 'day' : 'days'}</Text>
              </View>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: `${(intoLevel / LEVEL) * 100}%` }]} /></View>
            <Text style={styles.next}>{LEVEL - intoLevel} points to the next level</Text>
          </View>

          <SectionTitle title="Where your points come from" />
          <Card style={{ marginHorizontal: spacing.lg, paddingVertical: 4 }}>
            <Source icon="leaf" tint={tints.green} label="Meditation" detail={`${stats.total_minutes} min in ${stats.total_sessions} ${stats.total_sessions === 1 ? 'session' : 'sessions'}`} rule="50 points an hour" points={stats.breakdown?.meditation} />
            <Source icon="hand-left" tint={tints.violet} label="Mantra" detail={`${stats.mantra_count} chants`} rule="50 points for 108 malas" points={stats.breakdown?.mantra} />
            <Source icon="videocam" tint={tints.brand} label="Live satsang" detail={`${stats.live_attended || 0} attended`} rule="100 points each" points={stats.breakdown?.live} last />
          </Card>

          <SectionTitle title="My moods" />
          <View style={{ paddingHorizontal: spacing.lg }}>
            <Segmented options={RANGES} value={range} onChange={setRange} testPrefix="range" />
            <Card style={{ marginTop: spacing.md }}>
              {range === 'week' ? <WeekMoods counts={weekly?.counts || {}} /> : <MonthMoods series={monthly?.series || []} totals={monthly?.totals || {}} />}
            </Card>
          </View>

          <SectionTitle title="Fellow seekers" hint="Ranked by points" />
          <Chips options={SCOPES} value={scope} onChange={setScope} testPrefix="scope" />
          <Leaderboard key={scope} scope={scope} me={user?.id} />
        </ScrollView>
      )}
    </Screen>
  );
}

function Source({ icon, tint, label, detail, rule, points, last }: { icon: any; tint: string; label: string; detail: string; rule: string; points?: number; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.line]}>
      <View style={[styles.rowIcon, { backgroundColor: tint }]}><Ionicons name={icon} size={18} color={colors.onSurface} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
        <Text style={styles.rowDetail}>{rule}</Text>
      </View>
      <Text style={styles.rowPoints}>+{points || 0}</Text>
    </View>
  );
}

function WeekMoods({ counts }: { counts: Record<string, number> }) {
  if (!sum(counts)) return <Text style={styles.empty}>Check in on the Home page to see your week here.</Text>;
  const most = Math.max(...Object.values(counts).map(Number));
  return (
    <View style={{ gap: 12 }} testID="mood-week-chart">
      {MOODS.map((m) => {
        const n = Number(counts[m.key] || 0);
        return (
          <View key={m.key} style={styles.bar} accessible accessibilityLabel={`${m.label}, ${n}`}>
            <Text style={styles.barLabel} numberOfLines={1}>{m.emoji}  {m.label}</Text>
            <View style={styles.barTrack}><View style={[styles.barFill, { width: `${(n / most) * 100}%`, backgroundColor: m.color }]} /></View>
            <Text style={styles.barValue}>{n}</Text>
          </View>
        );
      })}
    </View>
  );
}

function MonthMoods({ series, totals }: { series: any[]; totals: Record<string, number> }) {
  if (!sum(totals)) return <Text style={styles.empty}>Check in on the Home page to see your month here.</Text>;
  const most = Math.max(1, ...series.map((d) => sum(d.counts)));
  return (
    <View testID="mood-month-chart">
      <View style={styles.month}>
        {series.map((d) => {
          const n = sum(d.counts);
          // The day takes the colour of its most frequent mood
          const main = MOODS.reduce((a, b) => (Number(d.counts[b.key] || 0) > Number(d.counts[a.key] || 0) ? b : a));
          return <View key={d.date} style={[styles.monthBar, { height: n ? Math.max(12, (n / most) * 90) : 4, backgroundColor: n ? main.color : colors.surfaceTertiary }]} />;
        })}
      </View>
      <View style={styles.monthEnds}><Text style={styles.small}>30 days ago</Text><Text style={styles.small}>Today</Text></View>
      <View style={styles.legend}>
        {MOODS.map((m) => (
          <View key={m.key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: m.color }]} />
            <Text style={styles.legendText}>{m.label} {totals[m.key] || 0}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Leaderboard({ scope, me }: { scope: string; me?: string }) {
  const { data, failed, reload } = useLoad<any>(() => api.get(`/rank?scope=${scope}`));
  if (failed) return <LoadFailed onRetry={reload} />;
  if (!data) return <Skeletons count={3} height={60} />;
  const rows: any[] = data.leaderboard || [];
  if (!rows.length) return <Notice icon="people-outline" title="No one here yet" body="Practise to be the first." />;
  return (
    <Card style={{ margin: spacing.lg, marginTop: spacing.md, padding: 0, overflow: 'hidden' }}>
      {rows.map((r, i) => {
        const mine = r.user_id === me;
        return (
          <View key={r.user_id} testID={`rank-${r.rank}`} style={[styles.person, i < rows.length - 1 && styles.line, mine && { backgroundColor: tints.brand }]}>
            <Text style={styles.rank}>{r.rank}</Text>
            <View style={styles.avatar}><Text style={styles.avatarText} allowFontScaling={false}>{(r.name || 'S')[0].toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel} numberOfLines={1}>{mine ? 'You' : r.name}</Text>
              {r.state ? <Text style={styles.rowDetail} numberOfLines={1}>{r.state}</Text> : null}
            </View>
            <Text style={styles.rowPoints}>{r.points}</Text>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  level: { marginHorizontal: spacing.lg, marginTop: spacing.sm, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surfaceInverse },
  levelHead: { flexDirection: 'row', alignItems: 'flex-start' },
  levelLabel: { color: colors.brand, fontSize: 15, fontWeight: '700' },
  points: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 40, fontWeight: '700', marginTop: 2 },
  pointsUnit: { fontSize: 17, fontWeight: '500', color: 'rgba(255,255,255,0.75)' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)' },
  streakText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden', marginTop: spacing.md },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.brand },
  next: { color: 'rgba(255,255,255,0.75)', fontSize: 14, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, fontWeight: '600', color: colors.onSurface },
  rowDetail: { fontSize: 14, color: colors.muted, marginTop: 1 },
  rowPoints: { fontFamily: fonts.display, fontSize: 18, fontWeight: '700', color: colors.onSurface },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barLabel: { width: 112, fontSize: 14, fontWeight: '500', color: colors.mutedStrong },
  barTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: colors.surfaceTertiary, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6 },
  barValue: { width: 22, textAlign: 'right', fontSize: 14, fontWeight: '700', color: colors.onSurface },
  month: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 92 },
  monthBar: { flex: 1, borderRadius: 3 },
  monthEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  small: { fontSize: 12, color: colors.muted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, color: colors.mutedStrong },
  empty: { fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', paddingVertical: spacing.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: spacing.md },
  rank: { minWidth: 24, textAlign: 'center', fontFamily: fonts.display, fontSize: 17, fontWeight: '700', color: colors.muted },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: tints.violet, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
});
