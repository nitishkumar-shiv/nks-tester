import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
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
import {
  commandForScenario,
  latencyMs,
  latestByScenario,
  SCENARIOS,
  type ScenarioKey,
} from './scenarios';

function ScenarioMatrix({
  token,
  logs,
}: {
  token: string;
  logs: PushLogEntry[];
}) {
  const latest = latestByScenario(logs);

  const showCommand = (key: ScenarioKey, label: string) => {
    if (!token) {
      Alert.alert('No token yet', 'Grant notification permission first.');
      return;
    }
    Alert.alert(label, commandForScenario(token, key));
  };

  return (
    <View style={styles.section}>
      <Text style={styles.label}>Scenario matrix</Text>
      <Text style={styles.hint}>
        Tap a row for the exact command to run for that case. Set up the
        device state described, run the command from your machine, then
        check back here.
      </Text>
      {SCENARIOS.map(scenario => {
        const result = latest[scenario.key];
        const latency = result ? latencyMs(result) : null;
        return (
          <Pressable
            key={scenario.key}
            style={styles.scenarioRow}
            onPress={() => showCommand(scenario.key, scenario.label)}
          >
            <View style={styles.scenarioText}>
              <Text style={styles.scenarioLabel}>{scenario.label}</Text>
              <Text style={styles.scenarioSetup}>{scenario.setup}</Text>
            </View>
            <Text
              style={[
                styles.scenarioResult,
                result ? styles.scenarioReceived : styles.scenarioPending,
              ]}
            >
              {result
                ? `received via ${result.source}${
                    latency !== null ? ` · ${latency}ms` : ''
                  }`
                : 'not tested yet'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function LogItem({ item }: { item: PushLogEntry }) {
  const latency = latencyMs(item);
  const scenario = item.data?.scenario;
  return (
    <View style={styles.logItem}>
      <Text style={styles.logMeta}>
        {new Date(item.receivedAt).toLocaleTimeString()} · {item.source}
        {scenario ? ` · ${scenario}` : ''}
        {latency !== null ? ` · ${latency}ms` : ''}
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

  const requestAndFetchToken = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setPermissionGranted(granted);
    if (granted) {
      const fcmToken = await getFcmToken();
      setToken(fcmToken);
      // Printed so it can be copied straight out of the Metro logs for use
      // with scripts/send-silent-push.js.
      console.log('[SilentPush] FCM token:', fcmToken);
    }
  }, []);

  useEffect(() => {
    refreshLogs();
    requestAndFetchToken();
    // Messages logged while this screen is already mounted (foreground
    // arrival, or a background/killed one written before you switched back)
    // don't otherwise touch this component's state -- writing to storage
    // doesn't re-render anything by itself.
    const unsubscribeMessages = registerForegroundHandlers(
      setToken,
      refreshLogs,
    );
    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState === 'active') {
          refreshLogs();
        }
      },
    );
    return () => {
      unsubscribeMessages();
      appStateSubscription.remove();
    };
  }, [refreshLogs, requestAndFetchToken]);

  const handleClearLogs = async () => {
    await clearLogs();
    refreshLogs();
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Silent Push Tester</Text>

      <View style={styles.section}>
        <Text style={styles.status}>
          Permission:{' '}
          {permissionGranted === null
            ? 'requesting…'
            : permissionGranted
              ? 'granted'
              : 'denied'}
        </Text>
        {permissionGranted === false ? (
          <Pressable onPress={requestAndFetchToken}>
            <Text style={styles.retry}>Retry</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>FCM token</Text>
        <Pressable onPress={() => token && Alert.alert('FCM token', token)}>
          <Text style={styles.token} numberOfLines={2}>
            {token || '(waiting on permission)'}
          </Text>
        </Pressable>
      </View>

      <ScenarioMatrix token={token} logs={logs} />

      <View style={styles.logsHeader}>
        <Text style={styles.label}>Full log ({logs.length})</Text>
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
            No messages yet. Tap a scenario above to get the command, set up
            the device state, then run it.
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
  hint: { fontSize: 12, color: '#888', marginBottom: 8 },
  status: { color: '#555' },
  retry: { color: '#1a73e8', fontWeight: '600', marginTop: 4 },
  token: { fontSize: 12, color: '#555' },
  logsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clear: { color: '#d93025', fontWeight: '600' },
  listContent: { paddingBottom: 24 },
  scenarioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
    gap: 8,
  },
  scenarioText: { flex: 1 },
  scenarioLabel: { fontSize: 13, fontWeight: '600' },
  scenarioSetup: { fontSize: 11, color: '#888', marginTop: 2 },
  scenarioResult: { fontSize: 11, fontWeight: '600', textAlign: 'right' },
  scenarioReceived: { color: '#188038' },
  scenarioPending: { color: '#999' },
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
