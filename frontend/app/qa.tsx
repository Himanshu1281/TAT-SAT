import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '@/src/api/client';
import { Button, Card, LoadFailed, Notice, Screen, Skeletons, TopBar } from '@/src/components/ui';
import { useLoad } from '@/src/hooks/use-load';
import { colors, fonts, radius, spacing, tints } from '@/src/theme';

export default function QA() {
  const { data, failed, refreshing, refresh, reload } = useLoad<any[]>(() => api.get('/qa'));
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');

  const send = async () => {
    setState('sending');
    try {
      await api.post('/qa', { question: question.trim() });
      setQuestion('');
      setState('sent');
    } catch {
      setState('failed');
    }
  };

  return (
    <Screen testID="qa-screen">
      <TopBar title="Ask Guruji" backID="qa-back" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <FlatList
          data={data || []}
          keyExtractor={(q) => q.id}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} />}
          ListHeaderComponent={(
            <View>
              {state === 'sent' ? (
                <View style={styles.sent} testID="qa-posted">
                  <Text style={styles.sentTitle}>Your question is with Guruji 🙏</Text>
                  <Text style={styles.sentBody}>Answers are shared here, without your name. We’ll notify you if notifications are on.</Text>
                  <Button title="Ask another" variant="outline" small onPress={() => setState('idle')} testID="qa-again" style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
                </View>
              ) : (
                <Card>
                  <TextInput
                    testID="qa-input"
                    value={question}
                    onChangeText={(t) => { setQuestion(t); if (state === 'failed') setState('idle'); }}
                    placeholder="What would you like to ask about your practice?"
                    placeholderTextColor={colors.muted}
                    accessibilityLabel="Your question"
                    multiline
                    maxLength={1000}
                    style={styles.input}
                    textAlignVertical="top"
                  />
                  {state === 'failed' ? <Text style={styles.error} testID="qa-failed">Your question was not sent. Please check your internet and try again.</Text> : null}
                  <Button title="Send question" onPress={send} loading={state === 'sending'} disabled={!question.trim()} testID="qa-submit" />
                  <Text style={styles.note}>Answered questions are public. Your name is never shown.</Text>
                </Card>
              )}
              <Text style={styles.heading} accessibilityRole="header">Answers from Guruji</Text>
            </View>
          )}
          ListEmptyComponent={failed ? <LoadFailed onRetry={reload} /> : !data ? <View style={{ marginHorizontal: -spacing.lg }}><Skeletons count={2} /></View> : <Notice icon="chatbubbles-outline" title="No answers yet" body="Be the first to ask." />}
          renderItem={({ item }) => (
            <Card testID={`qa-${item.id}`}>
              <Text style={styles.question}>{item.question}</Text>
              {item.answer ? <View style={styles.answer}><Text style={styles.answerText}>{item.answer}</Text></View> : null}
            </Card>
          )}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 96, fontSize: 16, lineHeight: 24, color: colors.onSurface, padding: 0, marginBottom: 12 },
  error: { color: colors.error, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  note: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: 12 },
  sent: { padding: 20, borderRadius: radius.lg, backgroundColor: tints.green },
  sentTitle: { fontSize: 18, fontWeight: '700', color: colors.onSurface },
  sentBody: { fontSize: 15, lineHeight: 22, color: colors.mutedStrong, marginTop: 4 },
  heading: { fontFamily: fonts.display, fontSize: 22, fontWeight: '700', color: colors.onSurface, marginTop: spacing.xl },
  question: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: colors.onSurface },
  answer: { marginTop: 12, padding: spacing.md, borderRadius: radius.md, backgroundColor: tints.brand },
  answerText: { fontSize: 16, lineHeight: 25, color: colors.mutedStrong },
});
