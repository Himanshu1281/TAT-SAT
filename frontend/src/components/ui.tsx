import { ReactNode, useEffect, useRef } from 'react';
import {
  ActivityIndicator, Animated, Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { colors, fonts, night, radius, spacing, tints, TOUCH } from '@/src/theme';
import { MOODS } from '@/src/moods';
import { useConnection } from '@/src/offline/connection';
import { photo } from '@/src/offline/media';

type IconName = keyof typeof Ionicons.glyphMap;

/** Page background, safe area and a readable status bar. */
export function Screen({ children, dark, testID, bottom }: { children: ReactNode; dark?: boolean; testID?: string; bottom?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: dark ? colors.surfaceInverse : colors.surface }} testID={testID}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {dark ? <LinearGradient colors={night.gradient} style={StyleSheet.absoluteFill} /> : null}
      <SafeAreaView style={{ flex: 1 }} edges={bottom ? ['top', 'bottom'] : ['top']}>
        <OfflineNote dark={dark} />
        {children}
      </SafeAreaView>
    </View>
  );
}

/** Says that the phone is offline, and that nothing the user does is lost. */
export function OfflineNote({ dark }: { dark?: boolean }) {
  const { offline, waiting } = useConnection();
  if (!offline) return null;
  return (
    <View style={[s.offline, dark && { backgroundColor: night.card }]} testID="offline-note" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={16} color={dark ? night.text : colors.onSurface} />
      <Text style={[s.offlineText, dark && { color: night.text }]} maxFontSizeMultiplier={1.3}>
        {waiting ? 'You’re offline. Your practice is saved on this phone.' : 'You’re offline'}
      </Text>
    </View>
  );
}

export function IconButton({ icon, label, onPress, dark, tone, filled, testID, disabled }: {
  icon: IconName; label: string; onPress: () => void; dark?: boolean; tone?: string; filled?: boolean; testID?: string; disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.iconBtn,
        dark ? { backgroundColor: night.card, borderColor: 'transparent' } : null,
        filled ? { backgroundColor: colors.brand, borderColor: colors.brand } : null,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      <Ionicons name={icon} size={20} color={tone || (dark && !filled ? night.text : colors.onSurface)} />
    </Pressable>
  );
}

/** Top bar of an inner page: back on the left, title in the middle. */
export function TopBar({ title, right, dark, onBack, backIcon = 'chevron-back', backID }: {
  title?: string; right?: ReactNode; dark?: boolean; onBack?: () => void; backIcon?: IconName; backID?: string;
}) {
  const router = useRouter();
  // A page opened straight from a notification has nothing to go back to.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  return (
    <View style={s.topBar}>
      <IconButton icon={backIcon} label={backIcon === 'close' ? 'Close' : 'Go back'} onPress={onBack || goBack} dark={dark} testID={backID} />
      <Text style={[s.topTitle, dark && { color: night.text }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <View style={{ minWidth: TOUCH, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

/** Large heading of a main tab. */
export function PageHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <View style={s.pageHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
        <Text style={s.pageTitle} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({ title, hint, action, onAction, testID, dark }: {
  title: string; hint?: string; action?: string; onAction?: () => void; testID?: string; dark?: boolean;
}) {
  return (
    <View style={s.section}>
      <View style={{ flex: 1 }}>
        <Text style={[s.sectionTitle, dark && { color: night.text }]} accessibilityRole="header">{title}</Text>
        {hint ? <Text style={[s.sectionHint, dark && { color: night.textSoft }]}>{hint}</Text> : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} testID={testID} accessibilityRole="button" hitSlop={12} style={s.sectionAction}>
          <Text style={s.sectionActionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, small, testID, style }: {
  title: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'dark' | 'outline' | 'danger';
  loading?: boolean; disabled?: boolean; small?: boolean; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const look = {
    primary: { box: { backgroundColor: colors.brand, borderColor: colors.brand }, text: colors.onBrand },
    dark: { box: { backgroundColor: colors.onSurface, borderColor: colors.onSurface }, text: '#FFFFFF' },
    outline: { box: { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }, text: colors.onSurface },
    danger: { box: { backgroundColor: 'transparent', borderColor: colors.error }, text: colors.error },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, look.box, off && { opacity: 0.5 }, pressed && { opacity: 0.8 }, style]}
    >
      {loading ? <ActivityIndicator color={look.text} /> : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={look.text} /> : null}
          <Text style={[s.btnText, small && { fontSize: 14 }, { color: look.text }]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

type Option<K extends string | number> = { key: K; label: string };

/** A scrolling row of choices. */
export function Chips<K extends string | number>({ options, value, onChange, dark, testPrefix, disabled, inset = spacing.lg, children }: {
  options: Option<K>[]; value: K | null; onChange: (key: K) => void; dark?: boolean; testPrefix: string; disabled?: boolean; inset?: number; children?: ReactNode;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingHorizontal: inset, gap: spacing.sm }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={`${testPrefix}-${o.key}`}
            onPress={() => { Haptics.selectionAsync(); onChange(o.key); }}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.chip, dark && s.chipDark, on && (dark ? s.chipOnDark : s.chipOn)]}
          >
            <Text style={[s.chipText, dark && { color: night.text }, on && { color: dark ? colors.onBrand : '#FFFFFF' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
      {children}
    </ScrollView>
  );
}

/** Two or three choices that share one bar. */
export function Segmented<K extends string>({ options, value, onChange, testPrefix, dark }: {
  options: Option<K>[]; value: K; onChange: (key: K) => void; testPrefix: string; dark?: boolean;
}) {
  return (
    <View style={[s.segment, dark && { backgroundColor: night.card }]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={`${testPrefix}-${o.key}`}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.segBtn, on && { backgroundColor: dark ? colors.brand : colors.onSurface }]}
          >
            <Text style={[s.segText, dark && { color: night.text }, on && { color: dark ? colors.onBrand : '#FFFFFF' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View style={[s.card, style]} testID={testID}>{children}</View>;
}

/** One line of a menu inside a Card. */
export function ListRow({ icon, tint = tints.brand, label, hint, onPress, last, tone, testID, external }: {
  icon: IconName; tint?: string; label: string; hint?: string; onPress: () => void; last?: boolean; tone?: string; testID?: string; external?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, !last && s.rowLine, pressed && { opacity: 0.6 }]}
    >
      <View style={[s.rowIcon, { backgroundColor: tint }]}><Ionicons name={icon} size={18} color={tone || colors.onSurface} /></View>
      <View style={{ flex: 1 }}>
        <Text style={[s.rowLabel, tone ? { color: tone } : null]}>{label}</Text>
        {hint ? <Text style={s.rowHint}>{hint}</Text> : null}
      </View>
      <Ionicons name={external ? 'open-outline' : 'chevron-forward'} size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Photo card with its title on a dark fade. */
export function PhotoCard({ cover, title, minutes, onPress, style, testID }: {
  cover: string; title: string; minutes?: number; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={minutes ? `${title}, ${minutes} minutes` : title}
      style={({ pressed }) => [s.photo, pressed && { opacity: 0.9 }, style]}
    >
      <Image source={photo(cover)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      <LinearGradient colors={['rgba(16,24,40,0.05)', 'rgba(16,24,40,0.88)']} style={StyleSheet.absoluteFill} />
      <Text numberOfLines={2} style={s.photoTitle}>{title}</Text>
      {minutes ? <Text style={s.photoMeta}>{minutes} min</Text> : null}
    </Pressable>
  );
}

export function MoodPicker({ value, onChange, testPrefix }: { value: string | null; onChange: (key: string) => void; testPrefix: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {MOODS.map((m) => {
        const on = value === m.key;
        return (
          <Pressable
            key={m.key}
            testID={`${testPrefix}-${m.key}`}
            onPress={() => { Haptics.selectionAsync(); onChange(m.key); }}
            accessibilityRole="button"
            accessibilityLabel={m.label}
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [s.mood, { backgroundColor: m.tint }, on && { borderColor: colors.onSurface }, pressed && { opacity: 0.7 }]}
          >
            <Text style={{ fontSize: 26 }} maxFontSizeMultiplier={1.2}>{m.emoji}</Text>
            <Text style={s.moodLabel} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{m.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Centred message for an empty page or a failed load. */
export function Notice({ icon, title, body, action, onAction, dark, testID, actionID }: {
  icon: IconName; title: string; body?: string; action?: string; onAction?: () => void; dark?: boolean; testID?: string; actionID?: string;
}) {
  return (
    <View style={s.notice} testID={testID}>
      <View style={[s.noticeIcon, dark && { backgroundColor: night.card }]}>
        <Ionicons name={icon} size={30} color={dark ? colors.brand : colors.onSurface} />
      </View>
      <Text style={[s.noticeTitle, dark && { color: night.text }]}>{title}</Text>
      {body ? <Text style={[s.noticeBody, dark && { color: night.textSoft }]}>{body}</Text> : null}
      {action && onAction ? <Button title={action} onPress={onAction} testID={actionID} style={{ marginTop: spacing.md, alignSelf: 'center' }} /> : null}
    </View>
  );
}

export function LoadFailed({ onRetry, dark }: { onRetry: () => void; dark?: boolean }) {
  return (
    <Notice
      icon="cloud-offline-outline"
      title="We couldn’t connect"
      body="Take a deep breath, check your internet, and try again."
      action="Try again"
      onAction={onRetry}
      dark={dark}
      testID="load-failed"
      actionID="load-retry"
    />
  );
}

/** Pulsing blocks shown in place of cards while a page loads. */
export function Skeletons({ count = 3, height = 110, dark }: { count?: number; height?: number; dark?: boolean }) {
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.45, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={{ padding: spacing.lg, gap: spacing.md }} accessibilityLabel="Loading" testID="loading">
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={{ height, borderRadius: radius.lg, backgroundColor: dark ? night.card : colors.surfaceTertiary, opacity: pulse }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  offline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: 6, backgroundColor: colors.surfaceTertiary },
  offlineText: { fontSize: 13, fontWeight: '600', color: colors.onSurface, flexShrink: 1 },
  iconBtn: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  topTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.onSurface },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md },
  eyebrow: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  pageTitle: { fontFamily: fonts.display, fontSize: 30, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
  section: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.lg, marginTop: spacing.xl, marginBottom: spacing.md },
  sectionTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: '700', color: colors.onSurface },
  sectionHint: { color: colors.muted, fontSize: 13, marginTop: 2 },
  sectionAction: { paddingVertical: 4, paddingLeft: spacing.md },
  sectionActionText: { color: colors.brandSecondary, fontWeight: '700', fontSize: 14 },
  btn: { minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  btnSmall: { minHeight: TOUCH, paddingHorizontal: spacing.md },
  btnText: { fontSize: 16, fontWeight: '700' },
  chip: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  chipDark: { borderColor: night.border, backgroundColor: night.card },
  chipOn: { backgroundColor: colors.onSurface, borderColor: colors.onSurface },
  chipOnDark: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceTertiary, borderRadius: radius.pill, padding: 4 },
  segBtn: { flex: 1, minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: 10 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 15, fontWeight: '600', color: colors.onSurface },
  rowHint: { fontSize: 13, color: colors.muted, marginTop: 1 },
  photo: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceInverse, justifyContent: 'flex-end', padding: spacing.md },
  photoTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', lineHeight: 21 },
  photoMeta: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 4 },
  mood: { flex: 1, minHeight: 72, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  moodLabel: { fontSize: 11.5, letterSpacing: -0.2, fontWeight: '600', color: colors.mutedStrong, marginTop: 4 },
  notice: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl },
  noticeIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: tints.brand },
  noticeTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: '700', color: colors.onSurface, marginTop: spacing.md, textAlign: 'center' },
  noticeBody: { fontSize: 15, lineHeight: 22, color: colors.muted, marginTop: spacing.xs, textAlign: 'center' },
});
