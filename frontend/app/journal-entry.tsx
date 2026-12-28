import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/src/api/client';
import { Button, MoodPicker, Screen, TopBar } from '@/src/components/ui';
import { confirm } from '@/src/confirm';
import { dayKey } from '@/src/dates';
import { colors, fonts, spacing } from '@/src/theme';

export default function JournalEntry() {
  const router = useRouter();
  const { mood: startMood } = useLocalSearchParams<{ mood?: string }>();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<string | null>(startMood || null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/diary'));

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      // The phone's own date: the server's day starts at 5:30 am in India
      await api.post('/diary', { title: title.trim(), content: content.trim(), mood, date: dayKey() });
      leave();
    } catch {
      setFailed(true);
    } finally { setSaving(false); }
  };

  const close = async () => {
    const unsaved = !!(title.trim() || content.trim());
    if (!unsaved || await confirm('Discard this entry?', 'What you have written will be lost.', 'Discard')) leave();
  };

  return (
    <Screen testID="journal-entry-screen" bottom>
      <TopBar
        title="New entry"
        backIcon="close"
        backID="journal-cancel"
        onBack={close}
        right={<Button title="Save" small onPress={save} loading={saving} disabled={!content.trim()} testID="journal-save" />}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}>
          {failed ? <Text style={styles.error} testID="journal-failed">Your entry was not saved. Please check your internet and try again.</Text> : null}
          <Text style={styles.label}>How do you feel?</Text>
          <MoodPicker value={mood} onChange={setMood} testPrefix="jmood" />
          <TextInput testID="journal-title" value={title} onChangeText={setTitle} placeholder="Title (optional)" placeholderTextColor={colors.muted} style={styles.title} maxLength={120} />
          <TextInput
            testID="journal-content"
            value={content}
            onChangeText={setContent}
            multiline
            scrollEnabled={false}
            placeholder="What is on your mind?"
            placeholderTextColor={colors.muted}
            style={styles.content}
            textAlignVertical="top"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.error, fontSize: 14, lineHeight: 20, marginBottom: spacing.md },
  label: { color: colors.mutedStrong, fontWeight: '600', fontSize: 15, marginBottom: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, fontWeight: '700', color: colors.onSurface, marginTop: spacing.lg, paddingVertical: spacing.sm },
  content: { flexGrow: 1, minHeight: 260, color: colors.onSurface, fontSize: 17, lineHeight: 27, marginTop: 4 },
});
