import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSegments } from 'expo-router';
import { api } from '@/src/api/client';
import { Button } from '@/src/components/ui';
import { colors, fonts, radius, spacing } from '@/src/theme';
import { APP_VERSION, isNewer } from '@/src/version';

const CANCELLED_KEY = 'update:cancelled-at';
const ASK_AGAIN_MS = 24 * 60 * 60 * 1000;

/** Offers the version in the store when it is newer than this one, at most once a day after "Cancel". */
export function UpdatePrompt() {
  // Only over the main tabs: never in the middle of a meditation or a diary entry
  const onTabs = useSegments()[0] === '(tabs)';
  const [update, setUpdate] = useState<{ latest: string; url: string } | null>(null);

  const check = useCallback(async () => {
    try {
      const cancelledAt = Number(await AsyncStorage.getItem(CANCELLED_KEY)) || 0;
      if (Date.now() - cancelledAt < ASK_AGAIN_MS) return;
      const { latest, url } = await api.get(`/app-version?platform=${Platform.OS}`);
      if (latest && url && APP_VERSION && isNewer(latest, APP_VERSION)) setUpdate({ latest, url });
    } catch { /* offline, or the store did not answer: ask another time */ }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, [check]);

  const cancel = () => {
    setUpdate(null);
    AsyncStorage.setItem(CANCELLED_KEY, String(Date.now())).catch(() => {});
  };

  const open = () => {
    if (!update) return;
    setUpdate(null);
    Linking.openURL(update.url).catch(() => {});
  };

  return (
    <Modal visible={!!update && onTabs} transparent animationType="fade" onRequestClose={cancel} statusBarTranslucent>
      <View style={styles.page}>
        <View style={styles.box} testID="update-prompt" accessibilityViewIsModal>
          <View style={styles.icon}><Ionicons name="arrow-down" size={28} color={colors.onBrand} /></View>
          <Text style={styles.title} accessibilityRole="header">Update available</Text>
          <Text style={styles.body}>Version {update?.latest} of I Tat Sat is ready. You have version {APP_VERSION}.</Text>
          <View style={styles.buttons}>
            <Button title="Cancel" variant="outline" onPress={cancel} testID="update-cancel" style={{ flex: 1 }} />
            <Button title="Update" onPress={open} testID="update-now" style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'rgba(16,24,40,0.7)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  box: { width: '100%', maxWidth: 400, alignItems: 'center', backgroundColor: colors.surface, padding: spacing.lg, borderRadius: radius.lg },
  icon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.display, fontSize: 24, fontWeight: '700', color: colors.onSurface, marginTop: spacing.md },
  body: { fontSize: 15, lineHeight: 22, color: colors.mutedStrong, textAlign: 'center', marginTop: spacing.sm },
  buttons: { flexDirection: 'row', gap: 12, marginTop: spacing.lg, alignSelf: 'stretch' },
});
