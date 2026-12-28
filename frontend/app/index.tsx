import { useEffect, useState } from 'react';
import { Animated, Easing, Image as BuiltInImage, Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { BeadRing } from '@/src/components/BeadRing';
import { useAuth } from '@/src/context/AuthContext';
import { useSlow } from '@/src/hooks/use-slow';
import { spacing } from '@/src/theme';
import { SLIDES } from '@/src/welcome';

const BEADS = 54;
const DURATION = 2000;
// Same size as the phone's own launch picture, which Android draws larger than iPhone
const LOGO = Platform.OS === 'android' ? 284 : 200;

/** Lights up bead by bead. Kept on its own so that only the ring is redrawn with every bead. */
function Mala({ onDone }: { onDone: () => void }) {
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const beads = Math.min(BEADS, Math.round(((Date.now() - start) / DURATION) * BEADS));
      setLit(beads);
      if (beads < BEADS) return;
      clearInterval(timer);
      onDone();
    }, 50);
    return () => clearInterval(timer);
  }, [onDone]);
  return <BeadRing diameter={264} count={BEADS} lit={lit} />;
}

/** Continues the phone's own launch picture: a mala lights up around the logo, then the app opens. */
export default function Splash() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [appear] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);
  const [done] = useState(() => () => setShown(true));
  const slow = useSlow(loading);

  useEffect(() => {
    Animated.timing(appear, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [appear]);

  // Have the pictures of the next screens ready
  useEffect(() => {
    if (!loading && !user) Image.prefetch(SLIDES.map((s) => s.image)).catch(() => {});
  }, [loading, user]);

  useEffect(() => {
    if (loading || !shown) return;
    if (!user) router.replace('/onboarding');
    else if (!user.onboarded) router.replace('/(auth)/profile-setup');
    else router.replace('/(tabs)');
  }, [user, loading, shown, router]);

  return (
    <View style={styles.page} testID="splash-screen" accessible accessibilityLabel="I Tat Sat, You Are That">
      <StatusBar style="dark" />
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, { opacity: appear }]}>
        <Mala onDone={done} />
      </Animated.View>
      <BuiltInImage source={require('../assets/images/splash-image.png')} style={styles.logo} resizeMode="contain" fadeDuration={0} />
      {slow ? <Text style={styles.wait}>Connecting… this can take up to a minute.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#E47001', alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO, height: LOGO },
  wait: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: 72, textAlign: 'center', fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
});
