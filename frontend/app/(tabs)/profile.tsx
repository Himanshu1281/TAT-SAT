import { useCallback, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, finishSync } from '@/src/api/client';
import { useNews } from '@/src/offline/connection';
import { useAuth } from '@/src/context/AuthContext';
import { Card, IconButton, ListRow, PageHeader, Screen, SectionTitle } from '@/src/components/ui';
import { confirm } from '@/src/confirm';
import { showPhone } from '@/src/phone';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';
import { APP_VERSION } from '@/src/version';

const PRIVACY_URL = 'https://itatsat.com/#privacy';

export default function ProfileTab() {
  const { user, logout, deleteMyAccount, updateProfile } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<any>({ total_sessions: 0, total_minutes: 0, mantra_count: 0, streak: 0 });

  const load = useCallback(async () => {
    try { setStats(await api.get('/stats/me')); } catch {}
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useNews(load);

  // Leave the tabs after signing out so their screens stop calling authenticated APIs
  const signOut = async () => {
    const waiting = await finishSync();
    if (waiting && !await confirm(
      'Some practice is not saved online yet',
      'What you did while offline is only on this phone and will be lost if you sign out now. Connect to the internet first to keep it.',
      'Sign out anyway',
    )) return;
    await logout();
    // Explicit path: '/' is ambiguous here and resolves to the Home tab, not the splash screen
    router.replace('/(auth)/login');
  };

  const deleteAccount = async () => {
    const sure = await confirm(
      'Delete account?',
      'This permanently deletes your account, profile, diary, mood check-ins, practice history, questions and orders. This cannot be undone.',
      'Delete',
    );
    if (!sure) return;
    try {
      if (await deleteMyAccount()) router.replace('/(auth)/login');
    } catch (e: any) {
      const message = e?.message || 'Please check your internet and try again.';
      if (Platform.OS === 'web') window.alert(message); else Alert.alert('Your account was not deleted', message);
    }
  };

  const name = user?.name || 'Seeker';
  const initials = name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  // Moves at once, and goes back if it could not be saved
  const [hiding, setHiding] = useState<boolean | null>(null);
  const hideName = async (hide: boolean) => {
    setHiding(hide);
    try {
      await updateProfile({ hide_name: hide });
    } catch {
      const message = 'Please check your internet and try again.';
      if (Platform.OS === 'web') window.alert(message); else Alert.alert('This was not saved', message);
    } finally { setHiding(null); }
  };

  const edit = () => router.push('/(auth)/profile-setup');

  return (
    <Screen testID="profile-screen">
      <PageHeader title="Profile" right={<IconButton icon="pencil" label="Edit profile" onPress={edit} testID="edit-profile" />} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        <View style={styles.person}>
          <View style={styles.avatar}><Text style={styles.avatarText} allowFontScaling={false}>{initials || 'S'}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={2}>{name}</Text>
            <Text style={styles.detail} numberOfLines={1}>{user?.identifier}</Text>
          </View>
        </View>

        <Pressable testID="menu-stats" onPress={() => router.push('/stats')} accessibilityRole="button" style={({ pressed }) => [styles.stats, pressed && { opacity: 0.85 }]}>
          <View style={styles.grid}>
            <Stat icon="flame" label="Day streak" value={stats.streak} tint={tints.rose} testID="stat-streak" />
            <Stat icon="time" label="Minutes" value={stats.total_minutes} tint={tints.brand} testID="stat-minutes" />
          </View>
          <View style={styles.grid}>
            <Stat icon="leaf" label="Sessions" value={stats.total_sessions} tint={tints.green} testID="stat-sessions" />
            <Stat icon="hand-left" label="Chants" value={stats.mantra_count} tint={tints.violet} testID="stat-mantras" />
          </View>
          <View style={styles.more}>
            <Text style={styles.moreText}>See my progress and rank</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.brandSecondary} />
          </View>
        </Pressable>

        <SectionTitle title="Your details" />
        <Card style={styles.menu}>
          <Detail label="Phone number" value={user?.phone ? showPhone(user.phone) : null} onPress={edit} />
          <Detail label="Age" value={user?.age} onPress={edit} />
          <Detail label="Gender" value={user?.gender} onPress={edit} />
          <Detail label="State" value={user?.state} onPress={edit} />
          <Detail label="Nationality" value={user?.nationality} onPress={edit} />
          <View style={styles.row}>
            <View style={{ flex: 1, paddingVertical: spacing.sm }}>
              <Text style={styles.rowLabel}>Hide my name on the leaderboard</Text>
              <Text style={styles.detail}>Others will see “Seeker”, without your state.</Text>
            </View>
            <Switch
              testID="hide-name"
              value={hiding ?? !!user?.hide_name}
              onValueChange={hideName}
              disabled={hiding !== null}
              accessibilityLabel="Hide my name on the leaderboard"
              trackColor={{ false: colors.border, true: colors.brand }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.border}
            />
          </View>
        </Card>

        <SectionTitle title="Guidance" />
        <Card style={styles.menu}>
          <ListRow icon="mail-open-outline" tint={tints.brand} label="Messages from Guruji" onPress={() => router.push('/guru-messages')} testID="menu-guru" />
          <ListRow icon="chatbubble-ellipses-outline" tint={tints.violet} label="Ask Guruji" onPress={() => router.push('/qa')} testID="menu-qa" />
          <ListRow icon="library-outline" tint={tints.green} label="Books & Magazines" onPress={() => router.push('/books')} testID="menu-books" />
          <ListRow icon="sparkles-outline" tint={tints.rose} label="Aathman Awareness Centre" onPress={() => router.push('/community')} testID="menu-community" last />
        </Card>

        <SectionTitle title="Account" />
        <Card style={styles.menu}>
          <ListRow icon="shield-checkmark-outline" tint={tints.grey} label="Privacy policy" onPress={() => Linking.openURL(PRIVACY_URL)} testID="menu-privacy" external />
          <ListRow icon="log-out-outline" tint={tints.grey} label="Sign out" onPress={signOut} testID="logout-btn" />
          <ListRow icon="trash-outline" tint={tints.rose} tone={colors.error} label="Delete account" hint="Removes your account and all your data" onPress={deleteAccount} testID="delete-account-btn" last />
        </Card>
        <Text style={styles.version} testID="app-version">I Tat Sat · Version {APP_VERSION}</Text>
      </ScrollView>
    </Screen>
  );
}

function Detail({ label, value, onPress }: { label: string; value?: string | number | null; onPress: () => void }) {
  return (
    <Pressable testID={`detail-${label}`} onPress={onPress} accessibilityRole="button" accessibilityHint="Opens Edit profile" style={({ pressed }) => [styles.row, styles.rowLine, pressed && { opacity: 0.6 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, !value && { color: colors.brandSecondary }]} numberOfLines={2}>{value || 'Add'}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

function Stat({ icon, label, value, tint, testID }: { icon: any; label: string; value: number; tint: string; testID: string }) {
  return (
    <View testID={testID} style={[styles.stat, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={18} color={colors.onSurface} />
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  version: { textAlign: 'center', fontSize: 13, color: colors.muted, marginTop: spacing.lg },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.onBrand, fontWeight: '700', fontSize: 24 },
  name: { fontSize: 20, fontWeight: '700', color: colors.onSurface },
  detail: { fontSize: 14, color: colors.muted, marginTop: 2 },
  stats: { marginHorizontal: spacing.lg, marginTop: spacing.lg, gap: 12 },
  grid: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, padding: spacing.md, borderRadius: radius.lg },
  statValue: { fontFamily: fonts.display, fontSize: 28, fontWeight: '700', color: colors.onSurface, marginTop: 6 },
  statLabel: { fontSize: 14, fontWeight: '500', color: colors.mutedStrong },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 36 },
  moreText: { fontSize: 15, fontWeight: '700', color: colors.brandSecondary },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowLabel: { fontSize: 15, color: colors.mutedStrong },
  rowValue: { flex: 1, textAlign: 'right', fontSize: 16, fontWeight: '600', color: colors.onSurface },
  menu: { marginHorizontal: spacing.lg, paddingVertical: 4 },
});
