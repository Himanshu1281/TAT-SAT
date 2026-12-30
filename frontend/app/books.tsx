import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { api } from '@/src/api/client';
import { IconButton, LoadFailed, Notice, Screen, Skeletons, TopBar } from '@/src/components/ui';
import { useLoad } from '@/src/hooks/use-load';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

const SHOP_URL = 'https://gurujisundar.com/shop/';

export default function Books() {
  // Half the row, so the cards line up with the edges on every screen and a lone last card stays half wide
  const half = (useWindowDimensions().width - spacing.lg * 2 - spacing.md) / 2;
  const { data, failed, refreshing, refresh, reload } = useLoad<any[]>(() => api.get('/books'));
  return (
    <Screen testID="books-screen">
      <TopBar title="Books & Magazines" backID="books-back" right={<IconButton icon="open-outline" label="Open the shop website" onPress={() => Linking.openURL(SHOP_URL)} testID="open-shop" />} />
      {failed ? <LoadFailed onRetry={reload} /> : !data ? <Skeletons count={4} height={130} /> : (
        <FlatList
          data={data}
          keyExtractor={(b) => b.id}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListHeaderComponent={(
            <View style={styles.hero}>
              <Text style={styles.heroTitle}>Brahmatheerth</Text>
              <Text style={styles.heroBody}>Wisdom from Guruji Sundar, published by Aathman Awareness Centre. Orders are placed on gurujisundar.com.</Text>
            </View>
          )}
          ListEmptyComponent={<Notice icon="library-outline" title="Nothing here yet" body="New issues will appear here." />}
          renderItem={({ item }) => (
            <Pressable
              testID={`book-${item.id}`}
              onPress={() => Linking.openURL(item.external_url || SHOP_URL)}
              accessibilityRole="link"
              accessibilityLabel={`${item.title}, ₹${item.price}. Opens the website`}
              style={({ pressed }) => [{ width: half }, pressed && { opacity: 0.8 }]}
            >
              <Image source={{ uri: item.cover }} style={styles.cover} contentFit="cover" transition={200} />
              <Text style={styles.title} numberOfLines={3}>{item.title}</Text>
              <Text style={styles.price}>₹{item.price}</Text>
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, borderRadius: radius.lg, backgroundColor: tints.brand, borderWidth: 1, borderColor: tints.brandBorder },
  heroTitle: { fontFamily: fonts.display, fontSize: 24, fontWeight: '700', color: colors.onSurface },
  heroBody: { fontSize: 15, lineHeight: 22, color: colors.mutedStrong, marginTop: 6 },
  cover: { width: '100%', aspectRatio: 0.72, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.onSurface, marginTop: 10 },
  price: { fontSize: 15, fontWeight: '700', color: colors.mutedStrong, marginTop: 4 },
});
