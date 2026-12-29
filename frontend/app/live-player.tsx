import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/src/api/client';
import { IconButton, Segmented, TopBar } from '@/src/components/ui';
import { colors, spacing } from '@/src/theme';

type Mode = 'both' | 'video' | 'chat';
const MODES: { key: Mode; label: string }[] = [{ key: 'both', label: 'Both' }, { key: 'video', label: 'Video' }, { key: 'chat', label: 'Chat' }];
// YouTube refuses to play inside an app that does not say who it is (error 153)
const YOUTUBE_HEADERS = { Referer: 'https://itatsat.com/' };

export default function LivePlayer() {
  const { ytid, channel, title, live } = useLocalSearchParams<{ ytid?: string; channel?: string; title?: string; live?: string }>();
  const [mode, setMode] = useState<Mode>('both');
  const [videoId, setVideoId] = useState<string | null>(ytid ? String(ytid) : null);
  const [isLiveNow, setIsLiveNow] = useState<boolean | null>(live === '1' ? true : live === '0' ? false : null);
  const [resolving, setResolving] = useState(!!channel && (!ytid || live == null));

  // Resolve live status / current video when the caller didn't supply them.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!channel || (videoId && isLiveNow !== null)) return;
      try {
        const data = await api.get('/live/aathman-current');
        if (cancelled) return;
        if (!videoId && data?.video_id) setVideoId(data.video_id);
        setIsLiveNow(!!data?.is_live_now);
      } catch { if (!cancelled) setIsLiveNow(false); }
      finally { if (!cancelled) setResolving(false); }
    })();
    return () => { cancelled = true; };
  }, [channel, videoId, isLiveNow]);

  // Live: the channel's live_stream embed. Otherwise: play the latest stream directly,
  // since live_stream shows an "offline" screen when nothing is broadcasting.
  const videoSrc = isLiveNow && channel
    ? `https://www.youtube.com/embed/live_stream?channel=${channel}&autoplay=1&mute=1&playsinline=1&rel=0`
    : videoId
      ? `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0`
      : null;

  // YouTube's live chat popout — only meaningful while the stream is live.
  const chatSrc = isLiveNow && videoId ? `https://www.youtube.com/live_chat?v=${videoId}&is_popout=1` : null;

  const openOnYouTube = () => {
    const url = videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : channel
        ? `https://www.youtube.com/channel/${channel}/live`
        : 'https://www.youtube.com/';
    Linking.openURL(url);
  };

  // Layout math for `both` mode: video keeps 16:9, chat takes the rest.
  const { width, height: screenH } = useWindowDimensions();
  const videoH = Math.min(Math.round((width * 9) / 16), Math.round(screenH * 0.45));

  const showVideo = mode !== 'chat' && !!videoSrc;
  const showChat = mode !== 'video' && !!chatSrc;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} testID="live-player">
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <TopBar
          title={String(title || 'Live')}
          dark
          backIcon="chevron-down"
          backID="live-close"
          right={<IconButton icon="logo-youtube" label="Open in YouTube" dark onPress={openOnYouTube} testID="live-open-youtube" />}
        />
        {isLiveNow ? <Text style={styles.live}>Live now</Text> : null}

        {/* Chat only exists while the stream is live */}
        {chatSrc ? (
          <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
            <Segmented dark options={MODES} value={mode} onChange={setMode} testPrefix="mode" />
          </View>
        ) : null}

        {/* Video */}
        {showVideo && videoSrc ? (
          <View style={[styles.videoBox, mode === 'both' && showChat ? { height: videoH } : { flex: 1 }]}>
            {Platform.OS === 'web' ? (
              // @ts-ignore
              <iframe src={videoSrc} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
            ) : (
              <WebView
                source={{ uri: videoSrc, headers: YOUTUBE_HEADERS }}
                allowsFullscreenVideo
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
                javaScriptEnabled
                domStorageEnabled
                startInLoadingState
                renderLoading={() => <ActivityIndicator color={colors.brand} style={{ flex: 1 }} />}
                style={{ flex: 1, backgroundColor: '#000' }}
              />
            )}
          </View>
        ) : null}

        {/* Chat */}
        {showChat && chatSrc ? (
          <View style={[styles.chatBox, { flex: 1 }]}>
            <View style={styles.chatHead}>
              <Ionicons name="chatbubbles" size={14} color={colors.brand} />
              <Text style={styles.chatHeadText}>Live Chat</Text>
            </View>
            {Platform.OS === 'web' ? (
              // @ts-ignore
              <iframe src={chatSrc} style={{ width: '100%', flex: 1, border: 0 }} />
            ) : (
              <WebView
                source={{ uri: chatSrc, headers: YOUTUBE_HEADERS }}
                javaScriptEnabled
                domStorageEnabled
                startInLoadingState
                thirdPartyCookiesEnabled
                sharedCookiesEnabled
                originWhitelist={['*']}
                renderLoading={() => <ActivityIndicator color={colors.brand} style={{ flex: 1 }} />}
                style={{ flex: 1, backgroundColor: '#0F0F0F' }}
              />
            )}
          </View>
        ) : null}

        {!showVideo && !showChat ? (
          <View style={styles.emptyChat}>
            {resolving ? <ActivityIndicator color={colors.brand} /> : <Text style={styles.emptyText}>{videoSrc ? 'Chat opens when Guruji is live.' : 'No stream is available right now.'}</Text>}
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  live: { alignSelf: 'center', overflow: 'hidden', backgroundColor: colors.error, color: '#fff', fontSize: 13, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 13, marginBottom: 12 },
  videoBox: { backgroundColor: '#000' },
  chatBox: { backgroundColor: '#0F0F0F', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  chatHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6, backgroundColor: '#101010' },
  chatHeadText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  emptyChat: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  emptyText: { color: 'rgba(255,255,255,0.75)', fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
