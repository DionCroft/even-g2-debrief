# Debrief

Debrief 0.4.0 is a zero-setup, text-first daily briefing plugin for Even Realities G2. It fetches weather, TfL status, air quality, pollen, news, and place names from fixed public services without an account, user API key, subscription, or private backend.

## Architecture

```text
Open-Meteo | TfL | Guardian Open Platform | Postcodes.io
                         |
              standalone TypeScript adapters
                         |
               compact local card builder
                         |
               Even Hub WebView + G2
```

Each source is isolated. If one fails, the remaining live cards still load. The last successful brief is stored locally and restored across app restarts when connectivity is unavailable. Cached data is visibly marked with its age and expires after 24 hours.

The overview adapts to local time and current conditions. Morning and evening views normally prioritize TfL, afternoon and night views normally prioritize weather, and serious disruption, high rain risk, or poor air quality can move ahead of the routine order. All four source summaries remain present.

The phone companion includes a persistent Personalization panel. Temperature units, news focus, refresh cadence, display density, animation mode, visible card order, and preferred TfL lines can be changed without rebuilding. Animation modes are Reduced, Calm, Standard, and Expressive; Standard is the default. Version-1 reduced-motion preferences migrate without losing unrelated settings.

## Quick Start

From `06-command-hud` in PowerShell:

```powershell
.\scripts\start-debrief.ps1
```

On the first run:

```powershell
.\scripts\start-debrief.ps1 -Install
```

The script starts Vite on port `5173`, prints the LAN and QR commands, and stops when you press `Ctrl+C`.

Port `5173` is strict. If it is already occupied, stop the older Vite process and run the script again; Debrief will not silently move to another port while the QR URL still points at `5173`.

## Live Data

| Card | Direct source | Location behavior |
|---|---|---|
| Overview | Combined source summary | Live label shown here only |
| Weather | Open-Meteo Forecast API | Current conditions, three-hour outlook, next rain within six hours, daylight/UV, and live coordinates first |
| Travel | TfL Unified API | All affected Tube, Overground, DLR, Elizabeth line, and Tram services |
| Environment | Open-Meteo Air Quality API / CAMS | Live coordinates first; configured London fallback |
| News | Guardian Open Platform | Latest UK/world headlines |

Debrief requests live location at startup. On G2 it prefers the Even SDK app-location API; ordinary browser development uses browser geolocation after permission is granted. Postcodes.io resolves a compact UK locality label such as `LIVE > Edmonton Green, London`. TfL remains a London-wide network view.

The configured-city brief starts loading immediately, so location permission and reverse geocoding cannot hold the app on `Loading brief...`. Once live location resolves, Debrief automatically replaces the initial city data with a live-location refresh.

## G2 Display

The browser companion renders the exact text payload sent to the glasses. Debrief uses a centred `488 x 288` text area within the G2 `576 x 288` coordinate space and a separate `64 x 64` lower-right image container. Context-aware scenes combine card type, local time, day/night, season, weather, wind, rain, pollen, travel state, and severity. Four deterministic frames are cached; G2 image uploads remain serialized and never run faster than every two seconds.

The development companion includes a Scene Lab for previewing every scene combination without changing live data or production G2 behaviour. See [animation-system.md](docs/animation-system.md).

Visual grammar is device-native: `!` and `!!` mark attention and urgent items, `?` marks unavailable sources, fixed-width rain/AQI rails support quick comparison, and aligned `NOW`, `NEXT`, `RAIN`, `SUN`, and `WIND` labels make Weather scannable. No CSS-only decoration is presented as glasses output.

The Travel card keeps every affected line in one card. Swipe up/down moves its five-line window one row at a time, then navigation continues to the adjacent card. News uses the remaining line budget to retain more headline wording.

Controls:

- Single press: next card or next Travel row.
- Swipe up: next view.
- Swipe down: previous view.
- Double press: system exit flow.
- Tap then long press: open the contextual menu for Weather, TfL, and Refresh. Card shortcuts follow the visible-card preferences.
- On Even App 2.5.0, select the installed plug-in as a custom long-press action in the glasses or R1 gesture settings.

When a non-expired saved brief is available, the first glasses page includes its age. Live refresh starts after the page is ready.

## Environment

Copy `app/.env.example` to `app/.env` only when you want to change defaults.

```text
VITE_DEBRIEF_REFRESH_SECONDS=300
VITE_DEBRIEF_DEFAULT_LATITUDE=51.5072
VITE_DEBRIEF_DEFAULT_LONGITUDE=-0.1276
VITE_DEBRIEF_DEFAULT_LOCATION_LABEL=London
VITE_DEBRIEF_TIMEZONE=Europe/London
```

No service URL, bearer token, or private API key is needed.

## Verify and Package

```powershell
cd app
npm install
npm run verify
npm run pack
```

`npm run verify` runs tests, creates a fresh production build, and executes the release-integrity gate. The gate checks version synchronization, SDK floor, permissions, output filename, built assets, source maps, and retired backend markers.

The package is written to `app/release/debrief-0.4.0.ehpk`. Run `npm run pack:check` to include the Even Hub package-id check. The release gate validates the exact five-origin HTTPS whitelist and rejects local/private origins, source maps, retired backend markers, arbitrary production news endpoints, and version drift.

## Privacy

Live coordinates are sent directly to Open-Meteo for weather and air quality and to Postcodes.io for a locality label. Coordinates remain in app memory for the session and are not stored by Debrief. The app does not use microphone, camera, album, contacts, or an account system.

See [deployment.md](docs/deployment.md), [data-sources.md](docs/data-sources.md), and [privacy-policy.md](docs/privacy-policy.md).
