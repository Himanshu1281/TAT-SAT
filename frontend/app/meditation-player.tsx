import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { api, record } from '@/src/api/client';
import { BeadRing } from '@/src/components/BeadRing';
import { Button, Chips, IconButton, LoadFailed, TopBar } from '@/src/components/ui';
import { confirm } from '@/src/confirm';
import { useLoad } from '@/src/hooks/use-load';
import { useConnection } from '@/src/offline/connection';
import { photo, SHORE, soundUri } from '@/src/offline/media';
import { colors, fonts, night, radius, spacing } from '@/src/theme';

const TIMES = [5, 10, 15, 20, 30, 45, 60, 120];
const BELLS = [0, 5, 15, 30, 60].map((min) => ({ key: min * 60, label: min ? `${min} min` : 'Off' }));
const SILENCE = 'silence';
const RING = 60;
const KEEP_AWAKE = 'meditation';

const clock = (secs: number) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

export default function MeditationPlayer() {
  const { id, track } = useLocalSearchParams<{ id?: string; track?: string }>();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [minutes, setMinutes] = useState(track ? 30 : 10);
  const [bell, setBell] = useState(300);
  const [sound, setSound] = useState<string | null>(track || null);
  const [state, setState] = useState<'ready' | 'running' | 'paused' | 'done'>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [saved, setSaved] = useState<'saving' | 'yes' | 'no' | null>(null);
  // The clock is measured, not counted, so it stays right if the phone pauses the app.
  const startedAt = useRef(0);
  const before = useRef(0);
  const bells = useRef(0);

  const { data, failed, reload } = useLoad(async () => {
    const [meditations, tracks] = await Promise.all([api.get('/meditations'), api.get('/music')]);
    return { med: meditations.find((m: any) => m.id === id) || null, tracks };
  });
  const med = data?.med;
  const tracks: any[] = useMemo(() => data?.tracks || [], [data]);
  const current = sound === SILENCE ? null : tracks.find((t) => t.id === sound) || tracks[0];

  useEffect(() => {
    if (!med) return;
    setMinutes(med.duration_minutes);
    if (typeof med.bell_default === 'number') setBell(med.bell_default);
  }, [med]);

  // ---- Sound ----
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const running = state === 'running';
  const { offline } = useConnection();
  const [playable, setPlayable] = useState<string | null>(null);

  useEffect(() => { setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {}); }, []);
  useEffect(() => {
    const url = current?.url;
    setPlayable(null);
    try { player.pause(); } catch {}
    if (!url) return;
    let wanted = true;
    soundUri(url).catch(() => url).then((uri) => {
      if (!wanted) return;
      try { player.replace({ uri }); setPlayable(uri); } catch {}
    });
    return () => { wanted = false; };
  }, [current?.url, player]);
  useEffect(() => {
    try { if (running && playable) player.play(); else player.pause(); } catch {}
  }, [running, playable, player]);
  useEffect(() => {
    if (!status?.didJustFinish || !running) return;
    try { player.seekTo(0); player.play(); } catch {}
  }, [status?.didJustFinish, running, player]);

  // ---- Clock ----
  const total = minutes * 60;
  const shown = Math.min(elapsed, total);

  const save = useCallback(async (secs: number) => {
    setSaved('saving');
    try {
      await record('meditation', { meditation_id: id || 'meditation', duration_minutes: Math.max(1, Math.round(secs / 60)) });
      setSaved('yes');
    } catch { setSaved('no'); }
  }, [id]);

  const finish = useCallback((secs: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setElapsed(secs);
    setState('done');
    save(secs);
  }, [save]);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const now = before.current + Math.floor((Date.now() - startedAt.current) / 1000);
      if (now >= total) { finish(total); return; }
      const rung = bell ? Math.floor(now / bell) : 0;
      if (rung > bells.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      bells.current = rung;
      setElapsed(now);
    };
    const timer = setInterval(tick, 500);
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    return () => { clearInterval(timer); deactivateKeepAwake(KEEP_AWAKE).catch(() => {}); };
  }, [running, total, bell, finish]);

  const start = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    startedAt.current = Date.now();
    setState('running');
  };
  const pause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    before.current += Math.floor((Date.now() - startedAt.current) / 1000);
    setState('paused');
  };
  const reset = () => {
    before.current = 0;
    bells.current = 0;
    setElapsed(0);
    setSaved(null);
    setState('ready');
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const close = async () => {
    const underway = state === 'running' || state === 'paused';
    if (!underway || elapsed < 60) { leave(); return; }
    if (running) pause();
    if (await confirm('Leave this session?', 'Tap “Finish” instead to keep the minutes you have practised.', 'Leave')) leave();
  };

  const times = useMemo(() => [...new Set([...TIMES, minutes])].sort((a, b) => a - b).map((m) => ({ key: m, label: `${m} min` })), [minutes]);
  const sounds = [{ key: SILENCE, label: 'Silence' }, ...tracks.map((t) => ({ key: t.id as string, label: t.title as string }))];
  const ring = Math.min(width - 72, height * 0.38, 320);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceInverse }} testID="meditation-player">
      <StatusBar style="light" />
      <Image source={photo(med?.cover || current?.cover || SHORE)} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
      <LinearGradient colors={['rgba(16,24,40,0.72)', 'rgba(16,24,40,0.96)']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <TopBar title={med?.title || 'Meditation timer'} dark backIcon="chevron-down" backID="close-player" onBack={close} />

        {failed ? <LoadFailed onRetry={reload} dark /> : state === 'done' ? (
          <View style={styles.done} testID="session-done">
            <View style={styles.doneIcon}><Ionicons name="checkmark" size={44} color={colors.onBrand} /></View>
            <Text style={styles.doneTitle}>May peace be with you</Text>
            <Text style={styles.doneBody}>You practised for {Math.max(1, Math.round(elapsed / 60))} min.</Text>
            {saved === 'no' ? (
              <>
                <Text style={[styles.doneBody, { color: colors.brand }]}>This session is not saved yet.</Text>
                <Button title="Save again" onPress={() => save(elapsed)} testID="save-again" style={styles.doneBtn} />
              </>
            ) : saved === 'yes' && offline ? <Text style={styles.doneBody} testID="saved-offline">Saved on this phone. It will join your progress when you are online.</Text> : null}
            {saved === 'no' ? null : <Button title="Done" onPress={leave} loading={saved === 'saving'} testID="done-btn" style={styles.doneBtn} />}
            <Button title="Practise again" variant="outline" onPress={reset} testID="again-btn" style={[styles.doneBtn, { marginTop: 12 }]} />
          </View>
        ) : (
          <>
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.md }} showsVerticalScrollIndicator={false}>
              <View style={{ alignItems: 'center' }}>
                <BeadRing diameter={ring} count={RING} lit={Math.floor((shown / total) * RING)}>
                  <View style={styles.center}>
                    <Text style={styles.clock} adjustsFontSizeToFit numberOfLines={1} allowFontScaling={false} testID="clock">{clock(total - shown)}</Text>
                    <Text style={styles.soft}>{state === 'ready' ? 'Ready when you are' : state === 'paused' ? 'Paused' : 'Breathe'}</Text>
                  </View>
                </BeadRing>
              </View>

              {state === 'ready' ? (
                <View style={{ marginTop: spacing.lg, gap: 20 }}>
                  <Setting label="Time"><Chips dark options={times} value={minutes} onChange={setMinutes} testPrefix="dur" /></Setting>
                  <Setting label="Sound"><Chips dark options={sounds} value={current ? current.id : SILENCE} onChange={setSound} testPrefix="track" /></Setting>
                  <Setting label="Gentle vibration every"><Chips dark options={BELLS.filter((b) => b.key < total)} value={bell < total ? bell : 0} onChange={setBell} testPrefix="bell" /></Setting>
                </View>
              ) : (
                <View style={styles.summary}>
                  <Ionicons name={current ? 'musical-notes' : 'volume-mute'} size={16} color={colors.brand} />
                  <Text style={styles.summaryText} numberOfLines={1}>{current?.title || 'Silence'}</Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.controls}>
              <View style={styles.side}>
                {state === 'paused' ? <><IconButton icon="refresh" label="Start over" dark onPress={reset} testID="reset-btn" /><Text style={styles.sideText}>Start over</Text></> : null}
              </View>
              <PlayButton running={running} onPress={running ? pause : start} />
              <View style={styles.side}>
                {state === 'paused' && elapsed >= 60 ? <><IconButton icon="checkmark" label="Finish" dark onPress={() => finish(elapsed)} testID="finish-btn" /><Text style={styles.sideText}>Finish</Text></> : null}
              </View>
            </View>
          </>
        )}
      </SafeAreaView>
    </View>
  );
}

function Setting({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function PlayButton({ running, onPress }: { running: boolean; onPress: () => void }) {
  return (
    <Button
      title={running ? 'Pause' : 'Begin'}
      icon={running ? 'pause' : 'play'}
      onPress={onPress}
      testID="play-btn"
      style={{ minWidth: 150, minHeight: 60 }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  clock: { fontFamily: fonts.display, fontSize: 60, fontWeight: '300', color: night.text, fontVariant: ['tabular-nums'] },
  soft: { color: night.textSoft, fontSize: 15, marginTop: 4 },
  label: { color: night.textSoft, fontWeight: '600', fontSize: 14, marginBottom: 10, paddingHorizontal: spacing.lg },
  summary: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: spacing.sm, marginTop: spacing.lg, paddingHorizontal: spacing.md, minHeight: 40, borderRadius: radius.pill, backgroundColor: night.card },
  summaryText: { color: night.text, fontSize: 15, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: spacing.sm, paddingBottom: spacing.lg, minHeight: 100 },
  side: { width: 90, alignItems: 'center' },
  sideText: { color: night.textSoft, fontSize: 13, marginTop: 4 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  doneIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontFamily: fonts.display, fontSize: 28, fontWeight: '700', color: night.text, textAlign: 'center', marginTop: spacing.lg },
  doneBody: { fontSize: 16, color: night.textSoft, marginTop: spacing.sm, textAlign: 'center' },
  doneBtn: { marginTop: spacing.lg, alignSelf: 'stretch' },
});
