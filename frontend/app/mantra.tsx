import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useConnection } from '@/src/offline/connection';
import { record } from '@/src/api/client';
import { BeadRing } from '@/src/components/BeadRing';
import { Button, Chips, IconButton, Screen, TopBar } from '@/src/components/ui';
import { colors, fonts, night, radius, spacing } from '@/src/theme';

type Mantra = { key: string; label: string; text: string };

const MANTRAS: Mantra[] = [
  { key: 'shiva', label: 'Om Namah Shivaya', text: 'Om Namah Shivaya' },
  { key: 'ram', label: 'Sri Ram Naam', text: 'Om Sri Ram Jai Ram Jai Jai Ram' },
  { key: 'ganesh', label: 'Ganapati Mantra', text: 'Om Gam Ganapataye Namah' },
  { key: 'gayatri', label: 'Gayatri Mantra', text: 'Om Bhur Bhuvah Svah\nTat Savitur Varenyam\nBhargo Devasya Dhimahi\nDhiyo Yo Nah Prachodayat' },
  { key: 'maha', label: 'Maha Mantra', text: 'Hare Krishna Hare Krishna\nKrishna Krishna Hare Hare\nHare Rama Hare Rama\nRama Rama Hare Hare' },
];
const CUSTOM_KEY = 'aathman_custom_mantra_v1';
const MALA = 108;
const SAVE_AFTER_MS = 3000;

export default function MantraJaap() {
  const { width, height, fontScale } = useWindowDimensions();
  const short = height < 660;
  // Room for four lines at the reader's own text size; anything longer scrolls
  const line = short ? 21 : 26;
  const bigger = Math.min(fontScale, short ? 1.15 : 1.3);
  const [space, setSpace] = useState(0);
  const [count, setCount] = useState(0);
  const [selected, setSelected] = useState('shiva');
  const [custom, setCustom] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const { offline } = useConnection();
  const [status, setStatus] = useState<'saved' | 'waiting' | 'failed' | null>(null);

  const mantras = custom ? [...MANTRAS, { key: 'custom', label: 'My mantra', text: custom }] : MANTRAS;
  const mantra = mantras.find((m) => m.key === selected) || MANTRAS[0];

  // ---- Chants save themselves: a moment after the last tap, and when leaving the page ----
  const unsaved = useRef(0);
  const name = useRef(mantra.label);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const n = unsaved.current;
    if (!n) return;
    unsaved.current = 0;
    try {
      await record('mantra', { mantra: name.current, count: n });
      if (!unsaved.current) setStatus('saved');
    } catch {
      unsaved.current += n;
      setStatus('failed');
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(CUSTOM_KEY).then((v) => { if (v) setCustom(v); });
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') flush(); });
    return () => { sub.remove(); flush(); };
  }, [flush]);

  const inMala = count > 0 && count % MALA === 0 ? MALA : count % MALA;
  const malas = Math.floor(count / MALA);

  const tap = () => {
    const next = count + 1;
    setCount(next);
    unsaved.current += 1;
    setStatus('waiting');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_AFTER_MS);
    if (next % MALA === 0) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const choose = async (key: string) => {
    if (key === selected) return;
    await flush(); // earlier chants belong to the earlier mantra
    setSelected(key);
    name.current = mantras.find((m) => m.key === key)?.label || MANTRAS[0].label;
    setCount(0);
  };

  const restart = async () => {
    Haptics.selectionAsync();
    setCount(0);
    await flush();
  };

  const saveCustom = async () => {
    const text = draft.trim();
    await AsyncStorage.setItem(CUSTOM_KEY, text);
    await flush();
    setCustom(text);
    setSelected('custom');
    name.current = 'My mantra';
    setCount(0);
    setEditing(false);
  };

  // The beads take the room the rest of the page leaves, so small phones see all of it
  const ring = Math.min(width - 40, space, height * 0.44, 360);

  return (
    <Screen dark bottom testID="mantra-screen">
      <TopBar title="Mantra Jaap" dark backID="mantra-back" right={count ? <IconButton icon="refresh" label="Count from zero" dark onPress={restart} testID="mantra-reset" /> : null} />
      <Chips dark options={mantras} value={selected} onChange={choose} testPrefix="mantra-opt">
        <Pressable testID="mantra-custom-btn" onPress={() => { setDraft(custom); setEditing(true); }} accessibilityRole="button" style={styles.add}>
          <Ionicons name={custom ? 'create-outline' : 'add'} size={16} color={colors.brand} />
          <Text style={styles.addText}>{custom ? 'Edit mine' : 'Add mine'}</Text>
        </Pressable>
      </Chips>

      <ScrollView style={{ flexGrow: 0, flexShrink: 0, height: line * 4 * Math.max(1, bigger) + 8 }} contentContainerStyle={styles.words} showsVerticalScrollIndicator={false}>
        <Text style={[styles.wordsText, { fontSize: short ? 16 : 19, lineHeight: line }]} maxFontSizeMultiplier={short ? 1.15 : 1.3}>{mantra.text}</Text>
      </ScrollView>

      <View style={styles.beads} onLayout={(e) => setSpace(Math.floor(e.nativeEvent.layout.height))}>
        {ring > 0 ? <BeadRing diameter={ring} count={MALA} lit={inMala}>
          <Pressable
            testID="mantra-tap"
            onPress={tap}
            accessibilityRole="button"
            accessibilityLabel={`Chant. ${inMala} of ${MALA}`}
            style={({ pressed }) => [styles.tap, { borderRadius: ring / 2 }, pressed && { backgroundColor: 'rgba(255,186,61,0.18)' }]}
          >
            <Text style={[styles.count, ring < 260 && { fontSize: ring * 0.26, lineHeight: ring * 0.3 }]} allowFontScaling={false}>{inMala}</Text>
            <Text style={styles.of} maxFontSizeMultiplier={1.2}>of {MALA}</Text>
            <Text style={[styles.hint, ring < 260 && { marginTop: 2 }]} maxFontSizeMultiplier={1.2}>{inMala === MALA ? 'Mala complete 🌸' : 'Tap to chant'}</Text>
          </Pressable>
        </BeadRing> : null}
      </View>

      <View style={[styles.totals, short && { paddingVertical: 4 }]}>
        <Total value={count} label={count === 1 ? 'chant' : 'chants'} />
        <View style={styles.divider} />
        <Total value={malas} label={malas === 1 ? 'mala' : 'malas'} />
      </View>
      <Pressable testID="mantra-save" onPress={flush} disabled={status !== 'failed'} style={styles.status}>
        <Text style={[styles.statusText, status === 'failed' && { color: colors.brand, fontWeight: '700' }]}>
          {status === 'failed' ? 'Not saved yet. Tap to try again' : status === 'waiting' ? 'Saving…' : status === 'saved' ? (offline ? 'Saved on this phone' : 'Saved to your progress') : 'Your chants save by themselves'}
        </Text>
      </Pressable>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modal}>
          <View style={styles.sheet} testID="custom-mantra-modal">
            <Text style={styles.sheetTitle}>My mantra</Text>
            <Text style={styles.sheetHint}>It stays on this phone.</Text>
            <TextInput
              testID="custom-mantra-input"
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus
              placeholder="Om Namo Bhagavate Vasudevaya"
              placeholderTextColor={colors.muted}
              style={styles.input}
              textAlignVertical="top"
            />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: spacing.md }}>
              <Button title="Cancel" variant="outline" onPress={() => setEditing(false)} testID="custom-cancel" style={{ flex: 1 }} />
              <Button title="Save" onPress={saveCustom} disabled={!draft.trim()} testID="custom-save" style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

function Total({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.total}>{value}</Text>
      <Text style={styles.totalLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  add: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand },
  addText: { color: colors.brand, fontSize: 14, fontWeight: '600' },
  words: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  wordsText: { fontFamily: fonts.display, color: colors.brand, textAlign: 'center' },
  beads: { flex: 1, alignItems: 'center', paddingBottom: spacing.sm },
  tap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  count: { fontFamily: fonts.display, fontSize: 76, lineHeight: 84, fontWeight: '700', color: night.text },
  of: { fontSize: 16, color: night.textSoft },
  hint: { fontSize: 15, fontWeight: '600', color: colors.brand, marginTop: spacing.sm },
  totals: { flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.lg, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: night.card },
  divider: { width: 1, height: 32, backgroundColor: night.border },
  total: { fontFamily: fonts.display, fontSize: 24, fontWeight: '700', color: night.text },
  totalLabel: { fontSize: 14, color: night.textSoft },
  status: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  statusText: { fontSize: 14, color: night.textSoft },
  modal: { flex: 1, backgroundColor: 'rgba(16,24,40,0.7)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  sheet: { width: '100%', maxWidth: 400, backgroundColor: colors.surface, padding: spacing.lg, borderRadius: radius.lg },
  sheetTitle: { fontFamily: fonts.display, fontSize: 22, fontWeight: '700', color: colors.onSurface },
  sheetHint: { color: colors.muted, fontSize: 14, marginTop: 4 },
  input: { marginTop: spacing.md, minHeight: 120, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, fontSize: 16, lineHeight: 24, color: colors.onSurface },
});
