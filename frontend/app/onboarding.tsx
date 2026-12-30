import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/src/components/ui';
import { colors, fonts, radius, spacing, TOUCH } from '@/src/theme';
import { photo } from '@/src/offline/media';
import { SLIDES } from '@/src/welcome';

/** Three sliding screens on what meditation gives you, shown before signing in. */
export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pages = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  // Pages of a sideways list do not stretch by themselves
  const [height, setHeight] = useState(0);
  const last = index === SLIDES.length - 1;

  const signIn = () => router.push('/(auth)/login');
  const goTo = (i: number) => {
    pages.current?.scrollTo({ x: i * width, animated: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }} testID="onboarding-screen">
      {/* The last photo is dark */}
      <StatusBar style={last ? 'light' : 'dark'} />
      <ScrollView
        ref={pages}
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => setIndex(Math.max(0, Math.min(SLIDES.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => (
          <View
            key={s.key}
            style={{ width, height }}
            testID={`slide-${s.key}`}
            accessibilityElementsHidden={i !== index}
            importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
          >
            <View style={styles.photo}>
              <Image source={photo(s.image)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={s.position} transition={250} />
              <LinearGradient colors={['rgba(247,246,242,0)', '#F7F6F2']} locations={[0.6, 0.98]} style={[StyleSheet.absoluteFill, { bottom: -1 }]} />
            </View>
            <View style={styles.words}>
              <Text style={styles.title} accessibilityRole="header">{s.title}</Text>
              <Text style={styles.body}>{s.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <Pressable key={s.key} testID={`dot-${i + 1}`} onPress={() => goTo(i)} hitSlop={{ top: 16, bottom: 16 }} style={styles.dotArea}
              accessibilityRole="button" accessibilityLabel={`Screen ${i + 1} of ${SLIDES.length}`} accessibilityState={{ selected: i === index }}>
              <View style={[styles.dot, i === index && styles.dotOn]} />
            </Pressable>
          ))}
        </View>
        <View style={styles.action}>
          {last ? <Button title="Continue" onPress={signIn} testID="onboarding-continue-btn" style={styles.continue} /> : null}
        </View>
      </View>

      <Pressable
        testID="onboarding-skip"
        onPress={signIn}
        accessibilityRole="button"
        accessibilityLabel="Skip to sign in"
        style={({ pressed }) => [styles.skip, { top: insets.top + spacing.md }, pressed && { opacity: 0.7 }]}
      >
        <Text style={styles.skipText}>Skip</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { flex: 1, minHeight: 160, overflow: 'hidden' },
  words: { minHeight: 176, paddingHorizontal: spacing.xl, paddingTop: spacing.sm, alignItems: 'center' },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 42, fontWeight: '700', color: colors.onSurface, textAlign: 'center' },
  body: { fontSize: 17, lineHeight: 26, color: colors.mutedStrong, textAlign: 'center', marginTop: spacing.md, maxWidth: 340 },
  footer: { alignItems: 'center', paddingTop: spacing.sm },
  dots: { flexDirection: 'row' },
  dotArea: { paddingHorizontal: 6, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D0CCC2' },
  dotOn: { width: 26, backgroundColor: colors.brand },
  action: { height: 56, marginTop: spacing.md, justifyContent: 'center' },
  continue: { minHeight: 56, minWidth: 220 },
  skip: { position: 'absolute', right: spacing.md, minWidth: 68, minHeight: TOUCH, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  skipText: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
});
