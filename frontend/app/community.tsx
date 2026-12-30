import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { api } from '@/src/api/client';
import { Button, Card, IconButton, LoadFailed, Screen, SectionTitle, Skeletons, TopBar } from '@/src/components/ui';
import { useLoad } from '@/src/hooks/use-load';
import { photo } from '@/src/offline/media';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

const SOCIAL_ICON: Record<string, any> = {
  Instagram: 'logo-instagram', Facebook: 'logo-facebook', YouTube: 'logo-youtube', LinkedIn: 'logo-linkedin',
  WhatsApp: 'logo-whatsapp', Reddit: 'logo-reddit', Amazon: 'cart',
};

export default function Community() {
  const { width } = useWindowDimensions();
  const { data: info, failed, reload } = useLoad<any>(() => api.get('/community/info'));
  // Apple does not allow links to buy e-books or online courses outside the App Store's own payment
  const courses = Platform.OS === 'ios' ? [] : info?.courses || [];
  const socials = (info?.socials || []).filter((x: any) => Platform.OS !== 'ios' || x.platform !== 'Amazon');

  return (
    <Screen testID="community-screen">
      <TopBar title="Aathman" backID="community-back" right={info ? <IconButton icon="open-outline" label="Open the website" onPress={() => Linking.openURL(info.website)} testID="community-visit" /> : null} />
      {failed ? <LoadFailed onRetry={reload} /> : !info ? <Skeletons count={3} height={180} /> : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>
          <View style={styles.hero}>
            <Image source={photo(info.hero_image)} style={{ width: '100%', height: Math.max(190, Math.min(width * 0.45, 340)) }} contentFit="cover" transition={200} />
            <View style={{ padding: 20 }}>
              <Text style={styles.heroTitle}>{info.name}</Text>
              <Text style={styles.heroBody}>{info.tagline}</Text>
            </View>
          </View>

          <View style={styles.founder} testID="founder-quote">
            <Image source={photo(info.guru_image)} style={styles.portrait} contentFit="cover" contentPosition="top" />
            <View style={{ flex: 1 }}>
              <Text style={styles.quote}>“{info.quote}”</Text>
              <Text style={styles.by}>{info.quote_author}</Text>
            </View>
          </View>

          <SectionTitle title="Who we are" />
          <Text style={styles.para}>{info.about}</Text>

          {courses.length ? (
            <>
              <SectionTitle title="Courses" hint="Learn directly from Guruji" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
                {courses.map((c: any) => (
                  <Pressable key={c.id} testID={`course-${c.id}`} onPress={() => Linking.openURL(c.url)} accessibilityRole="link" style={({ pressed }) => [styles.course, pressed && { opacity: 0.85 }]}>
                    <Image source={{ uri: c.cover }} style={styles.courseImg} contentFit="cover" transition={200} />
                    <View style={{ padding: spacing.md, flex: 1 }}>
                      <Text style={styles.cardTitle} numberOfLines={2}>{c.title}</Text>
                      <Text style={styles.cardBody} numberOfLines={3}>{c.description}</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          ) : null}

          <SectionTitle title="Articles" />
          <View style={{ paddingHorizontal: spacing.lg, gap: 12 }}>
            {info.articles.map((a: any) => (
              <Pressable key={a.title} testID={`article-${a.title}`} onPress={() => Linking.openURL(a.url)} accessibilityRole="link" style={({ pressed }) => [styles.article, pressed && { opacity: 0.85 }]}>
                <Image source={{ uri: a.cover }} style={styles.articleImg} contentFit="cover" transition={200} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{a.title}</Text>
                  <Text style={styles.cardBody} numberOfLines={2}>{a.excerpt}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          <View style={styles.deep} testID="guru-deep-quote">
            <Text style={styles.deepText}>“{info.guru_quote}”</Text>
            <Text style={styles.deepBy}>HH Guruji Sundar</Text>
          </View>

          <SectionTitle title="Voices of seekers" />
          <View style={{ paddingHorizontal: spacing.lg, gap: 12 }}>
            {info.testimonials.map((t: any) => (
              <Card key={t.name}>
                <Text style={styles.voice}>{t.text}</Text>
                <Text style={styles.by}>{t.name}</Text>
              </Card>
            ))}
          </View>

          <SectionTitle title="Connect" />
          <View style={styles.socials}>
            {socials.map((x: any) => (
              <Button key={x.platform} title={x.platform} icon={SOCIAL_ICON[x.platform] || 'link'} variant="outline" small onPress={() => Linking.openURL(x.url)} testID={`social-${x.platform}`} />
            ))}
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { marginHorizontal: spacing.lg, marginTop: spacing.sm, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceInverse },
  heroTitle: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 28, lineHeight: 35, fontWeight: '700' },
  heroBody: { color: 'rgba(255,255,255,0.88)', fontSize: 15, lineHeight: 22, marginTop: 6 },
  founder: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: tints.brand, borderWidth: 1, borderColor: tints.brandBorder },
  portrait: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.surfaceTertiary },
  quote: { fontFamily: fonts.display, fontSize: 17, lineHeight: 25, fontStyle: 'italic', color: colors.onSurface },
  by: { fontSize: 14, fontWeight: '600', color: colors.muted, marginTop: 6 },
  para: { paddingHorizontal: spacing.lg, fontSize: 16, lineHeight: 26, color: colors.mutedStrong },
  course: { width: 220, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  courseImg: { width: '100%', height: 130, backgroundColor: colors.surfaceTertiary },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.onSurface },
  cardBody: { fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 4 },
  article: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  articleImg: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary },
  deep: { marginHorizontal: spacing.lg, marginTop: spacing.xl, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surfaceInverse },
  deepText: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 20, lineHeight: 30, fontStyle: 'italic' },
  deepBy: { color: colors.brand, fontSize: 14, fontWeight: '600', marginTop: 12 },
  voice: { fontSize: 15, lineHeight: 24, color: colors.onSurface },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: spacing.lg },
});
