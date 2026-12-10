# UI Flow

## Startup

```text
Debrief
Loading brief...
Tap: next card
Swipe: pages
Double: exit
```

## Smart overview

```text
DEBRIEF EVENING // 21:00 1/5
LIVE > Edmonton Green, London
TFL ! 1/20 lines affected
WEA > 21C cloudy
AIR > Fair - European AQI 35
NEWS > 5 current headline(s)
TAP next | SWIPE scroll
```

The overview period is Morning (05:00-11:59), Afternoon (12:00-16:59), Evening (17:00-22:59), or Night (23:00-04:59) in the configured location timezone. Conditions can override the routine order: critical TfL disruption, very poor air, or high rain risk move upward. Configured fallback coordinates use `CITY > London`; cached data uses separate `OFFLINE | UPDATED <age>` and `AREA > <location>` rows.

## Navigation

- Single press: next card.
- Swipe up: move the Travel window down one line, then move to the next card at the end.
- Swipe down: move the Travel window up one line, then move to the previous card at the start.
- Double press: system exit confirmation.
- Phone UI: refresh, previous/next view, card selection, live-location retry, and persistent Personalization panel.
- Automatic refresh: 300 seconds by default; selectable as 2, 5, 10, or 15 minutes.

Live location is requested before the first brief; failure resets to the configured city. The location line is shown on the overview only. Detail views use up to eight lines: one header and as many as seven content lines. Weather uses aligned current, later, rain, daylight/UV, range, and wind rows. Travel keeps its summary and scroll rail visible while five affected rows move one line per swipe. News uses spare rows to wrap longer headlines. The browser preview receives the same string as `textContainerUpgrade`; it does not invent lens-only artwork or animation.

Personalization persists on the phone/WebView and applies to fresh and restored briefs. Overview cannot be hidden. Detail cards can be shown, hidden, and reordered; preferred affected TfL lines rise to the start of Travel without removing other affected services. Animation mode saves immediately and defaults to Standard after migration.

Each card selects one visual scene from the brief's machine-readable context. Changing cards or conditions resets the scene to frame zero. The development-only Scene Lab previews alternative combinations in the browser without changing live brief data or the image sent to G2.
