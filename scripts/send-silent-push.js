#!/usr/bin/env node
/**
 * Sends a genuine silent (data-only) push via FCM HTTP v1, using a Firebase
 * service-account credential. Unlike the Firebase console composer, this
 * sends NO `notification` block, so it triggers no tray/alert on either
 * platform -- only the app's background/foreground message handlers run.
 *
 * Usage:
 *   node scripts/send-silent-push.js <deviceToken> [key1=value1 key2=value2 ...]
 *
 * Pass scenario=<key> to tag which test-matrix cell this run covers -- the
 * app's Scenario Matrix reads this to show latency per case. Canonical keys
 * (see src/silentPush/scenarios.ts): foreground, background-unlocked,
 * background-locked, killed-unlocked, killed-locked.
 *
 * Env vars:
 *   FIREBASE_SERVICE_ACCOUNT  path to the service-account JSON
 *                             (default: ./firebase-service-account.json)
 */
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');

const serviceAccountPath = path.resolve(
  process.env.FIREBASE_SERVICE_ACCOUNT ||
    path.join(__dirname, '..', 'firebase-service-account.json'),
);

const [token, ...pairs] = process.argv.slice(2);

if (!token) {
  console.error('Usage: node scripts/send-silent-push.js <deviceToken> [key=value ...]');
  process.exit(1);
}

const data = { type: 'silent-push-test', sentAt: String(Date.now()) };
for (const pair of pairs) {
  const eq = pair.indexOf('=');
  if (eq === -1) {
    console.error(`Ignoring malformed pair (expected key=value): ${pair}`);
    continue;
  }
  data[pair.slice(0, eq)] = pair.slice(eq + 1);
}

initializeApp({
  credential: cert(require(serviceAccountPath)),
});

const message = {
  token,
  data,
  // No `notification` key -- that's what keeps this silent.
  android: {
    priority: 'high',
  },
  apns: {
    headers: {
      'apns-priority': '5',
      'apns-push-type': 'background',
    },
    payload: {
      aps: {
        'content-available': 1,
      },
    },
  },
};

getMessaging()
  .send(message)
  .then(id => {
    console.log('Sent silent push:', id);
    console.log('Payload:', JSON.stringify(data, null, 2));
  })
  .catch(err => {
    console.error('Failed to send:', err.message);
    process.exit(1);
  });
