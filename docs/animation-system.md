# Animation System

Debrief 0.3.0 generates local `64 x 64` monochrome-friendly pixel scenes on a `16 x 16` logical grid. Animation is decorative; every card remains understandable when only frame zero is shown.

## Scene context

Each successful brief stores a machine-readable visual context containing timezone, latitude, hemisphere, season, local time period, day/night, weather, wind, rain, pollen, and TfL travel state. Old cached briefs without this field receive a conservative context derived from their card text and configured location.

Local time uses `Intl.DateTimeFormat` with the configured timezone. Dawn is 05:00-08:59, day 09:00-16:59, evening 17:00-20:59, and night the remaining hours. Weather `is_day` is preferred for weather scenes.

Northern seasons are spring in March-May, summer in June-August, autumn in September-November, and winter in December-February. Southern latitude reverses that mapping; latitude zero uses northern mapping.

## Scene selection

- Overview combines time period, skyline lighting, and restrained seasonal accents.
- Weather maps Open-Meteo codes to clear, cloud, rain, storm, snow, or fog. Actual weather takes precedence over season.
- Environment uses numeric AQI severity plus the actual highest pollen type and level.
- Travel uses good, minor, major, or suspended status.
- News uses a calm page-turn scene.

All meaning comes from shape, movement, and brightness rather than colour. Spring blossoms, summer rays, autumn leaves, and winter frost remain secondary to live conditions.

## Four-frame policy

Every descriptor has exactly four deterministic frames cached by scene signature. A scene change resets to frame zero. The SDK client deduplicates signatures, queues only the newest pending frame, and serializes `updateImageRawData` calls so image transfers never overlap.

Animation modes:

- Reduced: frame zero only; no timer.
- Calm: 5000 ms.
- Standard: 3000 ms; default.
- Expressive: 2000 ms.

Production never permits a shorter interval. The timer pauses while the WebView is hidden, stops during shutdown, and resumes without accumulating timers. Text upgrades use their separate throttled queue and remain the priority.

## Scene Lab

Development builds expose a collapsible browser Scene Lab covering card, time, day/night, season, weather, wind, rain, pollen, travel, severity, and frame. It can play frames or reset to live data. It does not mutate fetched data or G2 production output.

## Real G2 limits

The companion canvas approximates geometry, not perceived lens brightness, image latency, battery use, or phone-background lifecycle. The complete matrix in `g2-hardware-test-plan.md` must be exercised on real glasses before public release.
