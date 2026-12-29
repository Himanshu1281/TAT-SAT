import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { AppleButton } from '@/src/components/AppleButton';
import { Screen, TopBar } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { googleAvailable } from '@/src/googleAuth';
import { useSlow } from '@/src/hooks/use-slow';
import { colors, fonts, radius, spacing } from '@/src/theme';

const PRIVACY_URL = 'https://itatsat.com/#privacy';

export default function Login() {
  const router = useRouter();
  const { user, signInWithGoogle, signInWithApple } = useAuth();
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slow = useSlow(connecting);

  // Leave this screen once a user is set, whichever way the sign-in came back.
  useEffect(() => {
    if (user) router.replace(user.onboarded ? '/(tabs)' : '/(auth)/profile-setup');
  }, [user, router]);

  const signIn = async (method: typeof signInWithGoogle) => {
    setError(null);
    setLoading(true);
    try {
      await method(() => setConnecting(true));
    } catch (e: any) {
      setError(e?.code === 'auth/account-exists-with-different-credential'
        ? 'You already have an account with this email. Please sign in the way you did before.'
        : e?.message || 'Sign-in failed. Please try again.');
    } finally {
      setConnecting(false);
      setLoading(false);
    }
  };

  return (
    <Screen testID="login-screen" bottom>
      <TopBar backID="login-back-btn" onBack={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.welcome}>
          <Image source={require('../../assets/images/logo.webp')} style={styles.logo} accessibilityLabel="I Tat Sat" />
          <Text style={styles.title} accessibilityRole="header">Namaste</Text>
          <Text style={styles.subtitle}>Sign in to keep your diary, progress and questions safe.</Text>
        </View>

        <View style={{ gap: 12 }}>
          <AppleButton onPress={() => signIn(signInWithApple)} disabled={loading} />
          {googleAvailable ? (
            <Pressable
              testID="google-signin-btn"
              disabled={loading}
              onPress={() => signIn(signInWithGoogle)}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              style={({ pressed }) => [styles.google, (pressed || loading) && { opacity: 0.8 }]}
            >
              {loading ? <ActivityIndicator color={colors.onBrand} /> : (
                <>
                  <View style={styles.googleMark}><Ionicons name="logo-google" size={17} color={colors.onSurface} /></View>
                  <Text style={styles.googleText}>Continue with Google</Text>
                </>
              )}
            </Pressable>
          ) : null}
        </View>

        {slow ? <Text style={styles.wait} testID="login-wait">Connecting… this can take up to a minute.</Text> : null}
        {error ? <Text style={styles.error} testID="login-error">{error}</Text> : null}
        <Text style={styles.terms}>
          By continuing, you agree to our{' '}
          <Text testID="privacy-link" style={{ textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>privacy policy</Text>.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  welcome: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 112, height: 112, borderRadius: 26 },
  title: { fontFamily: fonts.display, fontSize: 38, fontWeight: '700', color: colors.onSurface, marginTop: spacing.lg },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: spacing.sm, maxWidth: 290 },
  google: { minHeight: 56, flexDirection: 'row', gap: 12, borderRadius: radius.pill, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  googleMark: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  googleText: { color: colors.onBrand, fontWeight: '700', fontSize: 17 },
  wait: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: spacing.md },
  error: { color: colors.error, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: spacing.md },
  terms: { textAlign: 'center', color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: spacing.lg },
});
