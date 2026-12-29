import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Button, Screen, TopBar } from '@/src/components/ui';
import { useAuth, User } from '@/src/context/AuthContext';
import { colors, fonts, radius, spacing } from '@/src/theme';

const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other',
];
const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

/** Shown once after the first sign-in, and again from Profile for editing. */
export default function ProfileSetup() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace('/onboarding'); }, [loading, user, router]);
  // The form starts from the saved details, so it must not open before they are here
  return user ? <ProfileForm key={user.id} user={user} /> : <Screen testID="profile-setup-screen">{null}</Screen>;
}

function ProfileForm({ user }: { user: User }) {
  const { updateProfile } = useAuth();
  const router = useRouter();
  const [editing] = useState(!!user.onboarded);
  const [name, setName] = useState(user.name || '');
  const [age, setAge] = useState(user.age ? String(user.age) : '');
  const [gender, setGender] = useState(user.gender || '');
  const [state, setState] = useState(user.state || '');
  const [nationality, setNationality] = useState(user.nationality || 'India');
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const leave = () => (editing && router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const save = async (values: Parameters<typeof updateProfile>[0]) => {
    setSaving(true);
    setFailed(false);
    try {
      await updateProfile(values);
      leave();
    } catch {
      setFailed(true);
    } finally { setSaving(false); }
  };
  const years = parseInt(age, 10);
  const submit = () => save({
    name: name.trim(), age: years > 0 ? years : null, gender, sex: gender, state, nationality: nationality.trim(),
  });

  return (
    <Screen testID="profile-setup-screen" bottom>
      {editing ? <TopBar title="Edit profile" backID="profile-back" onBack={leave} /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}>
          {editing ? null : (
            <View style={{ marginBottom: spacing.sm }}>
              <Text style={styles.title} accessibilityRole="header">Tell us about yourself</Text>
              <Text style={styles.subtitle}>All of this is optional. You can change it any time in Profile.</Text>
            </View>
          )}

          <Text style={[styles.label, editing && { marginTop: 0 }]}>Name</Text>
          <TextInput testID="profile-name-input" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.muted} style={styles.input} textContentType="name" autoComplete="name" maxLength={80} />

          <Text style={styles.label}>Age</Text>
          <TextInput testID="profile-age-input" value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ''))} placeholder="28" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={3} style={styles.input} />

          <Text style={styles.label}>Gender</Text>
          <View style={styles.wrap}>
            {GENDERS.map((g) => (
              <Pressable key={g} testID={`gender-${g}`} onPress={() => setGender(gender === g ? '' : g)} accessibilityRole="button" accessibilityState={{ selected: gender === g }} style={[styles.chip, gender === g && styles.chipOn]}>
                <Text style={[styles.chipText, gender === g && { fontWeight: '700' }]}>{g}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>State</Text>
          <Pressable testID="profile-state" onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`State, ${state || 'not chosen'}`} style={[styles.input, styles.select]}>
            <Text style={[styles.selectText, !state && { color: colors.muted }]}>{state || 'Choose your state'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>

          <Text style={styles.label}>Nationality</Text>
          <TextInput testID="profile-nationality-input" value={nationality} onChangeText={setNationality} style={styles.input} maxLength={60} />

          {failed ? <Text style={styles.error}>Your details were not saved. Please check your internet and try again.</Text> : null}
          <Button title={editing ? 'Save' : 'Continue'} onPress={submit} loading={saving} disabled={!name.trim()} testID="profile-submit-btn" style={{ minHeight: 56, marginTop: spacing.xl }} />
          {editing ? null : (
            <Pressable testID="profile-skip" onPress={() => save({ name: name.trim() || 'Seeker' })} disabled={saving} accessibilityRole="button" style={styles.skip}>
              <Text style={styles.skipText}>Skip for now</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={choosing} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChoosing(false)}>
        <Screen bottom>
          <TopBar title="Your state" backIcon="close" onBack={() => setChoosing(false)} backID="state-close" />
          <FlatList
            data={STATES}
            keyExtractor={(x) => x}
            contentContainerStyle={{ paddingHorizontal: spacing.lg }}
            renderItem={({ item }) => (
              <Pressable testID={`state-${item}`} onPress={() => { setState(item); setChoosing(false); }} accessibilityRole="button" style={styles.option}>
                <Text style={[styles.optionText, item === state && { fontWeight: '700' }]}>{item}</Text>
                {item === state ? <Ionicons name="checkmark" size={20} color={colors.onSurface} /> : null}
              </Pressable>
            )}
          />
        </Screen>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40, fontWeight: '700', color: colors.onSurface },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: spacing.sm },
  label: { marginTop: 20, marginBottom: spacing.sm, color: colors.mutedStrong, fontSize: 15, fontWeight: '600' },
  input: { minHeight: 54, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 17, color: colors.onSurface },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.onSurface, fontSize: 15 },
  select: { flexDirection: 'row', alignItems: 'center' },
  selectText: { flex: 1, fontSize: 17, color: colors.onSurface },
  error: { color: colors.error, fontSize: 15, lineHeight: 22, marginTop: spacing.md },
  skip: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  skipText: { fontSize: 16, fontWeight: '600', color: colors.mutedStrong },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.divider },
  optionText: { fontSize: 17, color: colors.onSurface },
});
