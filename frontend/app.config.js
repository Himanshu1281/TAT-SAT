// Adds Google sign-in for iPhone once it has a client ID of its own; everything else is in app.json.
// Without it the iPhone app offers Sign in with Apple only.
module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) return config;
  // 123-abc.apps.googleusercontent.com -> com.googleusercontent.apps.123-abc
  const iosUrlScheme = iosClientId.split('.').reverse().join('.');
  return { ...config, plugins: [...config.plugins, ['@react-native-google-signin/google-signin', { iosUrlScheme }]] };
};
