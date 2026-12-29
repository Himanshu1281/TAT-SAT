import { StyleSheet, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UpdatePrompt } from '@/src/components/UpdatePrompt';
import { useAuth } from '@/src/context/AuthContext';
import { colors, tints } from '@/src/theme';

const TABS = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'meditation', title: 'Meditate', icon: 'leaf' },
  { name: 'diary', title: 'Diary', icon: 'book' },
  { name: 'satsang', title: 'Satsang', icon: 'videocam' },
  { name: 'profile', title: 'Profile', icon: 'person' },
] as const;

export default function TabsLayout() {
  // Clears the iPhone home indicator and the Android navigation bar.
  const bottom = Math.max(useSafeAreaInsets().bottom, 8);
  const { user, loading } = useAuth();
  // The server ended the session while the app was open
  if (!loading && !user) return <Redirect href="/(auth)/login" />;
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.onSurface,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.surfaceSecondary,
            borderTopColor: colors.border,
            height: 66 + bottom,
            paddingBottom: bottom,
            paddingTop: 8,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
          tabBarAllowFontScaling: false,
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.icon, focused && styles.iconOn]}>
                  <Ionicons name={focused ? t.icon : `${t.icon}-outline`} size={21} color={color} />
                </View>
              ),
            }}
          />
        ))}
      </Tabs>
      <UpdatePrompt />
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: tints.brandBorder },
});
