// Adds Google sign-in for iPhone once it has a client ID of its own; everything else is in app.json.
// Without it the iPhone app offers Sign in with Apple only.
module.exports = ({ config }) => {
  // .env stays on this computer, so a cloud build gets its settings from eas.json and from Expo
  if (process.env.EAS_BUILD === 'true') {
    const missing = ['EXPO_PUBLIC_BACKEND_URL', 'EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_PROJECT_ID'].filter((k) => !process.env[k]);
    if (missing.length) throw new Error(`Add these to the Expo project's production environment: ${missing.join(', ')}`);
  }
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) return config;
  // 123-abc.apps.googleusercontent.com -> com.googleusercontent.apps.123-abc
  const iosUrlScheme = iosClientId.split('.').reverse().join('.');
  return { ...config, plugins: [...config.plugins, ['@react-native-google-signin/google-signin', { iosUrlScheme }]] };
};
