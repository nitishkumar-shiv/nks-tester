# Scenario matrix — verified results (Android, Pixel 8 Pro)

![Scenario matrix showing all 5 cases received](./scenario-matrix-results.png)

All 5 real device-state combinations confirmed delivered, using
`scripts/send-silent-push.js` and physically watching/feeling the device
for each case (see the conversation this was tested in for exact steps):

| Scenario | Delivered via | Latency |
|---|---|---|
| Foreground | foreground | 2295ms |
| Background · screen on | background | 2401ms |
| Background · screen locked | background | 3149ms |
| Killed · screen on | background | 6336ms |
| Killed · screen locked | background | 7360ms |

Notes:

- "Killed" cases took noticeably longer (~6-7s vs ~2-3s) because Android
  has to cold-start a fresh headless JS engine when the process is fully
  dead, instead of reusing an already-running one.
- These numbers come from one device on one network; they're a sanity
  check that delivery works end-to-end in every real app state, not a
  performance benchmark.
- Killing the app via `Settings -> Force stop` (or `adb shell am
  force-stop`) is a different, stricter state than the "killed" rows
  above: Android blocks all broadcasts, including FCM, until the user
  manually reopens the app. None of these results apply to that case.
- iOS was not tested in this pass. Foreground and backgrounded delivery
  are expected to work the same way; a force-quit app is expected to
  never receive it at all, by OS policy, not as a bug.
