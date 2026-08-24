import type { PushLogEntry } from './pushLogStore';

/**
 * "Foreground + locked" is not a real, distinct device state: locking the
 * screen always backgrounds the app first on both platforms, so it isn't
 * listed here. These are the combinations that actually exist.
 */
export const SCENARIOS = [
  {
    key: 'foreground',
    label: 'Foreground',
    setup: 'Keep the app open on screen, then send.',
  },
  {
    key: 'background-unlocked',
    label: 'Background · screen on',
    setup: 'Press home to background the app (leave the screen on), then send.',
  },
  {
    key: 'background-locked',
    label: 'Background · screen locked',
    setup: 'Background the app, then lock the screen, then send.',
  },
  {
    key: 'killed-unlocked',
    label: 'Killed · screen on',
    setup: 'Swipe the app away from recents (leave the screen on), then send.',
  },
  {
    key: 'killed-locked',
    label: 'Killed · screen locked',
    setup: 'Swipe the app away from recents, then lock the screen, then send.',
  },
] as const;

export type ScenarioKey = (typeof SCENARIOS)[number]['key'];

export function commandForScenario(token: string, key: ScenarioKey): string {
  return `yarn send-silent-push ${token} scenario=${key}`;
}

export function latencyMs(entry: PushLogEntry): number | null {
  const sentAt = entry.data?.sentAt;
  if (!sentAt) {
    return null;
  }
  const parsed = Number(sentAt);
  return Number.isFinite(parsed) ? entry.receivedAt - parsed : null;
}

export function latestByScenario(
  logs: PushLogEntry[],
): Partial<Record<ScenarioKey, PushLogEntry>> {
  const result: Partial<Record<ScenarioKey, PushLogEntry>> = {};
  for (const entry of logs) {
    const key = entry.data?.scenario as ScenarioKey | undefined;
    if (!key) {
      continue;
    }
    const existing = result[key];
    if (!existing || entry.receivedAt > existing.receivedAt) {
      result[key] = entry;
    }
  }
  return result;
}
