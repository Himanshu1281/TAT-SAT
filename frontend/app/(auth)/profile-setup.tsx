import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Button, Screen, TopBar } from '@/src/components/ui';
import { Clearable, useAuth, User } from '@/src/context/AuthContext';
import { phoneNumber, showPhone } from '@/src/phone';
import { colors, fonts, radius, spacing } from '@/src/theme';

const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other',
];
const NO_STATE = 'Prefer not to say';
const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

// Apple does not allow asking for personal details the app can work without
const OPTIONAL = Platform.OS === 'ios';
const MIN_AGE = 13; // as the privacy policy says

/** Shown once after the first sign-in, and again from Profile for editing. On iPhone only the name has to be filled in. */
export default function ProfileSetup() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.replace('/onboarding'); }, [loading, user, router]);
  // The form starts from the saved details, so it must not open before they are here
  return user ? <ProfileForm key={user.id} user={user} /> : <Screen testID="profile-setup-screen">{null}</Screen>;
}

function ProfileForm({ user }: { user: User }) {
  const { updateProfile, logout } = useAuth();
  const router = useRouter();
  const [editing] = useState(!!user.onboarded);
  const [name, setName] = useState(user.name || '');
  const [phone, setPhone] = useState(showPhone(user.phone || ''));
  const [age, setAge] = useState(user.age ? String(user.age) : '');
  const [gender, setGender] = useState(user.gender || '');
  const [state, setState] = useState(user.state || '');
  const [nationality, setNationality] = useState(OPTIONAL ? (user.onboarded && user.nationality) || '' : user.nationality || 'India');
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [checked, setChecked] = useState(false); // problems show only after the first press

  const leave = () => (editing && router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const years = parseInt(age, 10);
  const number = phoneNumber(phone);
  const problems = {
    name: name.trim() ? '' : 'Please enter your name.',
    phone: number || (OPTIONAL && !phone.trim()) ? '' : phone.trim() ? 'Enter a 10-digit mobile number, or start with + and your country code.' : 'Please enter your phone number.',
    age: years < MIN_AGE ? `You must be ${MIN_AGE} or older to use I Tat Sat.` : years <= 120 || (OPTIONAL && !age) ? '' : 'Please enter your age.',
    gender: gender || OPTIONAL ? '' : 'Please choose one.',
    state: state || OPTIONAL ? '' : 'Please choose your state.',
    nationality: nationality.trim() || OPTIONAL ? '' : 'Please enter your nationality.',
  };
  const incomplete = Object.values(problems).some(Boolean);
  const problem = (field: keyof typeof problems) => (checked && problems[field]
    ? <Text style={styles.problem} testID={`problem-${field}`} accessibilityLiveRegion="polite">{problems[field]}</Text> : null);

  const submit = async () => {
    setChecked(true);
    setFailed(false);
    if (incomplete) return;
    setSaving(true);
    try {
      const details = { phone: number, age: years || null, gender, sex: gender, state, nationality: nationality.trim() };
      const blank = (Object.keys(details) as Clearable[]).filter((k) => !details[k]);
      const filled = Object.fromEntries(Object.entries(details).filter(([, v]) => v));
      await updateProfile({ name: name.trim(), ...filled, ...(blank.length ? { clear: blank } : {}) });
      leave();
    } catch {
      setFailed(true);
    } finally { setSaving(false); }
  };
  const optional = OPTIONAL ? ' (optional)' : '';
  // For someone who signed in with the wrong account, as this page cannot be skipped
  const signOut = async () => { await logout(); router.replace('/(auth)/login'); };

  return (
    <Screen testID="profile-setup-screen" bottom>
      {editing ? <TopBar title="Edit profile" backID="profile-back" onBack={leave} /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}>
          {editing ? null : (
            <View style={{ marginBottom: spacing.sm }}>
              <Text style={styles.title} accessibilityRole="header">Tell us about yourself</Text>
              <Text style={styles.subtitle}>{OPTIONAL ? 'Only your name is needed. You can add or change the rest any time in Profile.' : 'Please fill in every detail. You can change them any time in Profile.'}</Text>
            </View>
          )}

          <Text style={[styles.label, editing && { marginTop: 0 }]}>Name</Text>
          <TextInput testID="profile-name-input" value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.muted} style={styles.input} textContentType="name" autoComplete="name" maxLength={80} />
          {problem('name')}

          <Text style={styles.label}>Phone number{optional}</Text>
          <TextInput testID="profile-phone-input" value={phone} onChangeText={setPhone} placeholder="e.g. 98765 43210" placeholderTextColor={colors.muted} keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={20} style={styles.input} />
          {problem('phone')}

          <Text style={styles.label}>Age{optional}</Text>
          <TextInput testID="profile-age-input" value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ''))} placeholder="e.g. 28" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={3} style={styles.input} />
          {problem('age')}

          <Text style={styles.label}>Gender{optional}</Text>
          <View style={styles.wrap}>
            {GENDERS.map((g) => (
              <Pressable key={g} testID={`gender-${g}`} onPress={() => setGender(gender === g ? '' : g)} accessibilityRole="button" accessibilityState={{ selected: gender === g }} style={[styles.chip, gender === g && styles.chipOn]}>
                <Text style={[styles.chipText, gender === g && { fontWeight: '700' }]}>{g}</Text>
              </Pressable>
            ))}
          </View>
          {problem('gender')}

          <Text style={styles.label}>State{optional}</Text>
          <Pressable testID="profile-state" onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`State, ${state || 'not chosen'}`} style={[styles.input, styles.select]}>
            <Text style={[styles.selectText, !state && { color: colors.muted }]}>{state || 'Choose your state'}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
          {problem('state')}

          <Text style={styles.label}>Nationality{optional}</Text>
          <TextInput testID="profile-nationality-input" value={nationality} onChangeText={setNationality} style={styles.input} maxLength={60} />
          {problem('nationality')}

          {checked && incomplete ? <Text style={styles.error}>Please check the details marked above.</Text> : null}
          {failed ? <Text style={styles.error}>Your details were not saved. Please check your internet and try again.</Text> : null}
          <Button title={editing ? 'Save' : 'Continue'} onPress={submit} loading={saving} testID="profile-submit-btn" style={{ minHeight: 56, marginTop: spacing.xl }} />
          {editing ? null : (
            <Pressable testID="profile-sign-out" onPress={signOut} disabled={saving} accessibilityRole="button" style={styles.signOut}>
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={choosing} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChoosing(false)}>
        <Screen bottom>
          <TopBar title="Your state" backIcon="close" onBack={() => setChoosing(false)} backID="state-close" />
          <FlatList
            data={OPTIONAL ? [NO_STATE, ...STATES] : STATES}
            keyExtractor={(x) => x}
            contentContainerStyle={{ paddingHorizontal: spacing.lg }}
            renderItem={({ item }) => (
              <Pressable testID={`state-${item}`} onPress={() => { setState(item === NO_STATE ? '' : item); setChoosing(false); }} accessibilityRole="button" style={styles.option}>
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
  problem: { color: colors.error, fontSize: 14, lineHeight: 20, marginTop: 6 },
  signOut: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  signOutText: { fontSize: 16, fontWeight: '600', color: colors.mutedStrong },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.divider },
  optionText: { fontSize: 17, color: colors.onSurface },
});
