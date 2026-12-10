# Deployment

## One-time tooling

```powershell
npm install -g @evenrealities/evenhub-cli @evenrealities/evenhub-simulator
```

## Configure

Optionally copy `app/.env.example` to `app/.env` and adjust first-run fallback city or refresh defaults. The app prefers live location and uses the configured coordinates only when location is denied or unavailable. Runtime personalization is saved from the phone UI and does not require editing `.env`.

## Start

```powershell
cd even-g2-day-projects\06-command-hud
.\scripts\start-debrief.ps1 -Install
```

After dependencies are installed, omit `-Install`. This launches only the Vite app.

Manual equivalent:

```powershell
cd app
npm install
npm run dev
```

## QR sideload

```powershell
npx evenhub qr --url "http://YOUR-LAN-IP:5173"
```

The phone and development machine must be on a reachable network and Windows Firewall must allow port `5173`. Client-isolated Wi-Fi can block sideloading; a phone hotspot is a useful fallback.

## Validate live data

Grant location permission and confirm:

- the location readout changes to `Live - <area>`;
- weather, TfL, air quality, and news report `ok` independently;
- the Data readout says `Direct public APIs`;
- the Data readout identifies direct public APIs.

If a provider is temporarily unavailable, its source status shows `error` while the other cards remain live. A total connectivity failure restores the last successful brief from local storage, including after an app restart. The display shows its age and discards it after 24 hours.

## Verify and package

```powershell
cd app
npm run verify
npm run pack
npm run pack:check
```

`verify` runs Vitest, TypeScript/Vite production build, and `scripts/check-release.mjs`. Do not package around a failed release check. It detects mismatched versions, package paths, SDK floor, permissions, missing assets, source maps, retired backend markers, insecure/local origins, and any deviation from the five approved public origins.

Upload `release/debrief-0.4.0.ehpk` as a private build through Even Hub. Remove an older private build from the phone if the companion app retains stale assets.

The production package ignores `VITE_DEBRIEF_NEWS_API_URL`. It requests only `network` and `location`; no private backend, account, subscription, or user API key is required.
