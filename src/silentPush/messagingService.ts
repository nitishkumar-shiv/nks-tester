import { getApp } from '@react-native-firebase/app';
import {
  getMessaging,
  requestPermission,
  getToken,
  onMessage,
  onTokenRefresh,
  setBackgroundMessageHandler,
  AuthorizationStatus,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { addLog } from './pushLogStore';

const messaging = () => getMessaging(getApp());

function toLogEntry(
  message: RemoteMessage,
  source: 'background' | 'foreground' | 'quit',
) {
  return {
    source,
    messageId: message.messageId,
    data: message.data as Record<string, string> | undefined,
    notification: message.notification
      ? {
          title: message.notification.title,
          body: message.notification.body,
        }
      : undefined,
  };
}

export async function requestNotificationPermission(): Promise<boolean> {
  const status = await requestPermission(messaging());
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
}

export async function getFcmToken(): Promise<string> {
  return getToken(messaging());
}

/**
 * Must be called from index.js, outside of the React tree, so Android can
 * deliver data-only (silent) messages while the app is backgrounded/killed.
 */
export function registerBackgroundHandler(): void {
  setBackgroundMessageHandler(messaging(), async remoteMessage => {
    await addLog(toLogEntry(remoteMessage, 'background'));
  });
}

/**
 * Call once from a top-level component effect. Covers messages that arrive
 * while the app is in the foreground, and token rotation.
 */
export function registerForegroundHandlers(
  onToken?: (token: string) => void,
): () => void {
  const unsubscribeMessage = onMessage(messaging(), async remoteMessage => {
    await addLog(toLogEntry(remoteMessage, 'foreground'));
  });

  const unsubscribeTokenRefresh = onTokenRefresh(messaging(), token => {
    onToken?.(token);
  });

  return () => {
    unsubscribeMessage();
    unsubscribeTokenRefresh();
  };
}
