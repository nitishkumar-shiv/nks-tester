import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getFcmToken,
  registerForegroundHandlers,
  requestNotificationPermission,
} from './messagingService';
import { clearLogs, getLogs, type PushLogEntry } from './pushLogStore';

function Button({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function LogItem({ item }: { item: PushLogEntry }) {
  return (
    <View style={styles.logItem}>
      <Text style={styles.logMeta}>
        {new Date(item.receivedAt).toLocaleTimeString()} · {item.source}
      </Text>
      {item.notification ? (
        <Text style={styles.logNotification}>
          {item.notification.title} — {item.notification.body}
        </Text>
      ) : null}
      <Text style={styles.logData}>
        {item.data ? JSON.stringify(item.data, null, 2) : '(no data payload)'}
      </Text>
    </View>
  );
}

export default function SilentPushScreen() {
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(
    null,
  );
  const [token, setToken] = useState<string>('');
  const [logs, setLogs] = useState<PushLogEntry[]>([]);

  const refreshLogs = useCallback(() => {
    getLogs().then(setLogs);
  }, []);

  useEffect(() => {
    refreshLogs();
    const unsubscribe = registerForegroundHandlers(setToken);
    return unsubscribe;
  }, [refreshLogs]);

  const handleRequestPermission = async () => {
    const granted = await requestNotificationPermission();
    setPermissionGranted(granted);
    if (granted) {
      const fcmToken = await getFcmToken();
      setToken(fcmToken);
      // Printed so it can be copied straight out of the Metro logs for use
      // with scripts/send-silent-push.js.
      console.log('[SilentPush] FCM token:', fcmToken);
    }
  };

  const handleClearLogs = async () => {
    await clearLogs();
    refreshLogs();
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Silent Push Tester</Text>

      <View style={styles.section}>
        <Button
          label="Request notification permission"
          onPress={handleRequestPermission}
        />
        <Text style={styles.status}>
          Permission:{' '}
          {permissionGranted === null ? 'unknown' : permissionGranted ? 'granted' : 'denied'}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>FCM token</Text>
        <Pressable
          onPress={() => token && Alert.alert('FCM token', token)}
        >
          <Text style={styles.token} numberOfLines={2}>
            {token || '(request permission to fetch token)'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.logsHeader}>
        <Text style={styles.label}>Received messages ({logs.length})</Text>
        <Pressable onPress={handleClearLogs}>
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      </View>

      <FlatList
        data={logs}
        keyExtractor={item => item.id}
        renderItem={LogItem}
        onRefresh={refreshLogs}
        refreshing={false}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No messages yet. Send a data-only push to this device's FCM
            token to see it logged here.
          </Text>
        }
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  heading: { fontSize: 20, fontWeight: '600', marginBottom: 12 },
  section: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  status: { marginTop: 6, color: '#555' },
  token: { fontSize: 12, color: '#555' },
  button: {
    backgroundColor: '#1a73e8',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  buttonText: { color: '#fff', fontWeight: '600' },
  logsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clear: { color: '#d93025', fontWeight: '600' },
  listContent: { paddingBottom: 24 },
  logItem: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  logMeta: { fontSize: 12, color: '#888', marginBottom: 4 },
  logNotification: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  logData: { fontSize: 12, fontFamily: 'monospace' },
  empty: { color: '#888', marginTop: 24, textAlign: 'center' },
});
