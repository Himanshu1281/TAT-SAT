import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { api } from '@/src/api/client';
import { LoadFailed, Notice, Screen, Skeletons, TopBar } from '@/src/components/ui';
import { GURUJI_IMAGE, photo } from '@/src/offline/media';
import { dayKey, friendlyDay } from '@/src/dates';
import { useLoad } from '@/src/hooks/use-load';
import { colors, fonts, radius, spacing } from '@/src/theme';

export default function GuruMessages() {
  const { data, failed, refreshing, refresh, reload } = useLoad<any[]>(() => api.get('/guru/messages'));
  return (
    <Screen testID="guru-messages-screen">
      <TopBar title="Messages from Guruji" backID="guru-back" />
      {failed ? <LoadFailed onRetry={reload} /> : !data ? <Skeletons count={3} height={180} /> : (
        <FlatList
          data={data}
          keyExtractor={(m) => m.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListEmptyComponent={<Notice icon="mail-open-outline" title="No messages yet" body="Guruji’s messages will appear here." />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`guru-${item.id}`}>
              {/* A picture of its own is shown large; otherwise the portrait by the name is enough */}
              {item.cover && item.cover !== GURUJI_IMAGE ? <Image source={photo(item.cover)} style={styles.cover} contentFit="cover" transition={200} /> : null}
              <View style={{ padding: 20 }}>
                <View style={styles.head}>
                  <Image source={photo(GURUJI_IMAGE)} style={styles.portrait} contentFit="cover" contentPosition="top" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.author}>{item.author}</Text>
                    {item.published_at ? <Text style={styles.date}>{friendlyDay(dayKey(new Date(item.published_at)))}</Text> : null}
                  </View>
                </View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.body}>{item.body}</Text>
              </View>
            </View>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceInverse, borderRadius: radius.lg, overflow: 'hidden' },
  cover: { width: '100%', height: 180 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  portrait: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mutedStrong },
  author: { color: colors.brand, fontSize: 15, fontWeight: '700' },
  date: { color: 'rgba(255,255,255,0.65)', fontSize: 13, marginTop: 1 },
  title: { fontFamily: fonts.display, color: '#FFFFFF', fontSize: 22, lineHeight: 29, fontWeight: '700', marginTop: spacing.md },
  body: { color: 'rgba(255,255,255,0.86)', fontSize: 16, lineHeight: 25, marginTop: spacing.sm },
});
