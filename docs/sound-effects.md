# Sound effects

Sound is off by default. The header speaker toggle stores its preference in
`localStorage` under `xchange-sound-enabled`. Playback requires a user gesture,
uses lazily decoded WAV buffers and one audio source at a time. Higher-priority
feedback can replace a click. Missing files and browser audio failures are
silently ignored.

| Cue | Trigger |
| --- | --- |
| `uiClick` | Primary/dark shared buttons and enabling sound |
| `menuOpen`, `menuClose` | Glide Select opening and closing |
| `tabSelect` | Tabs, filters and calendar selections |
| `chestOpen`, `chestClose` | Dialogs; opening profiles also uses `chestOpen` |
| `success` | Request sent, saved preferences and point redemption |
| `achievement` | Session confirmed or completed, logged buddy session |
| `xp` | Points credited, bounty solved or bonus earned |
| `levelUp` | Joining a pod or unlocking a buddy streak |
| `error` | Booking failures and selected failed session/reward actions |
| `notification` | Newly announced notification IDs, once per batch |

The existing notifications page uses static sample data. A future live source
can call `announceNotifications(ids)` from `src/audio/soundManager.ts` when
new notifications arrive. Existing samples do not trigger sounds on page load.
Community challenge completion and leaving a pod have no implemented action in
the current UI, so no completion or leave sound is attached to those actions.

Run `npm run test:sounds` to check assets and the playback manager using a
mock audio context. Browser autoplay policies and actual speaker output still
require testing on the target browser and device.
