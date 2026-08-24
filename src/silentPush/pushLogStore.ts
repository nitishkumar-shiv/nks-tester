import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'silentPush.logs';
const MAX_LOGS = 50;

export type PushLogSource = 'background' | 'foreground' | 'quit';

export type PushLogEntry = {
  id: string;
  receivedAt: number;
  source: PushLogSource;
  messageId?: string;
  data?: Record<string, string>;
  notification?: { title?: string; body?: string };
};

export async function getLogs(): Promise<PushLogEntry[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function addLog(
  entry: Omit<PushLogEntry, 'id' | 'receivedAt'>,
): Promise<PushLogEntry[]> {
  const logs = await getLogs();
  const next: PushLogEntry[] = [
    { ...entry, id: `${Date.now()}-${Math.random()}`, receivedAt: Date.now() },
    ...logs,
  ].slice(0, MAX_LOGS);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function clearLogs(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
