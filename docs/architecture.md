# Architecture

```text
G2/phone location
       |
Open-Meteo | TfL | Guardian Open Platform | Postcodes.io
       |
standalone source adapters (parallel, isolated failures)
       |
local compact-card builder + last-good in-memory brief
       |
companion UI + official Even Hub SDK
       |
G2 text and image containers
```

## Frontend boundaries

- `api/public-sources.ts`: direct public API adapters and response parsing.
- `api/standalone-client.ts`: active location and source-refresh boundary.
- `brief/card-builder.ts`: source data to five compact cards.
- `brief`: card navigation, Travel scrolling, smart overview ranking, weather/air visual grammar, refresh behavior, and a validated 24-hour persistent brief cache.
- `preferences`: validated local preferences plus card visibility/order and preferred-TfL application.
- `visual`: timezone-aware season/context derivation, scene selection, signatures, and animation policy.
- `even`: official SDK bridge, input mapping, display limits, text, and cached four-frame pixel scenes.
- `ui`: phone/browser controls and exact G2 payload preview.
- `state`: minimal session state.
- `app/scripts/check-release.mjs`: post-build release integrity gate.

There is no project-owned runtime service between the WebView and the public providers.

Each successful brief stores a machine-readable `visualContext` beside its formatted cards. Restored version-1 cache data receives a safe context derived from card text until the next live refresh. Scene assets are generated locally on a 16 x 16 logical grid, cached by descriptor and frame, and uploaded through one serialized image queue.
