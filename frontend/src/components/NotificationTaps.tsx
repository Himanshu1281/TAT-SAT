import { useEffect, useRef } from 'react';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { useRouter, useSegments } from 'expo-router';

/** Opens the page a tapped notification points to. Not for web. */
export function NotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();
  const [section] = useSegments() as string[];
  const openedId = useRef<string | null>(null);

  // The splash screen (no section) replaces the current page when it finishes, so a page
  // opened before that would be lost. Signed-out users finish signing in first.
  const ready = !!section && section !== 'onboarding' && section !== '(auth)';

  useEffect(() => {
    if (!ready || !response) return;
    const { identifier, content } = response.notification.request;
    if (openedId.current === identifier) return;
    openedId.current = identifier;

    const url = content.data?.deeplink || content.data?.action_url;
    if (typeof url !== 'string') return;
    if (url.startsWith('http')) Linking.openURL(url);
    else router.push(url as any);
  }, [ready, response, router]);

  return null;
}
