import { NativeModules, Platform, Vibration } from 'react-native';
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
 * Buzzes the device so a silent push is noticeable without reopening the
 * app. Reliable on Android in all app states (the background handler runs
 * via a headless JS task that still has access to native modules). On iOS
 * this is only expected to fire while foregrounded -- Apple restricts
 * haptics from background execution, and nothing runs at all when killed.
 *
 * On Android this calls a small native module (android/app/src/main/java/
 * com/nkstester/HapticsModule.kt) instead of RN's core Vibration API. RN's
 * core API tags every vibration as touch/haptic feedback, which Android
 * caps to a fraction of the motor's real amplitude -- too weak to notice as
 * an alert. The native module tags it as a notification event instead.
 */
function alertDevice() {
  if (Platform.OS === 'android' && NativeModules.Haptics?.alertVibrate) {
    NativeModules.Haptics.alertVibrate(1000);
  } else {
    Vibration.vibrate(1000);
  }
}

/**
 * Must be called from index.js, outside of the React tree, so Android can
 * deliver data-only (silent) messages while the app is backgrounded/killed.
 */
export function registerBackgroundHandler(): void {
  setBackgroundMessageHandler(messaging(), async remoteMessage => {
    alertDevice();
    await addLog(toLogEntry(remoteMessage, 'background'));
  });
}

/**
 * Call once from a top-level component effect. Covers messages that arrive
 * while the app is in the foreground, and token rotation. `onLogged` fires
 * after each message is persisted, so the screen can refetch -- writing to
 * storage doesn't by itself update anything already rendered.
 */
export function registerForegroundHandlers(
  onToken?: (token: string) => void,
  onLogged?: () => void,
): () => void {
  const unsubscribeMessage = onMessage(messaging(), async remoteMessage => {
    alertDevice();
    await addLog(toLogEntry(remoteMessage, 'foreground'));
    onLogged?.();
  });

  const unsubscribeTokenRefresh = onTokenRefresh(messaging(), token => {
    onToken?.(token);
  });

  return () => {
    unsubscribeMessage();
    unsubscribeTokenRefresh();
  };
}
