# Debrief 0.3.0 Even Hub App

Standalone Vite/TypeScript application for Debrief. It fetches public data, builds G2 cards, renders the companion preview, and drives the official Even Hub SDK.

## Environment

Copy `.env.example` to `.env` only for development defaults such as fallback location, timezone, refresh, or animation diagnostics. The news URL override is development/test only; production always uses the whitelisted Guardian endpoint. User-facing choices are saved through Personalization.

## Commands

```powershell
npm install
npm run dev:local
npm run dev
npm run test
npm run build
npm run verify
npm run release:check
npm run pack
npm run pack:check
```

The manifest requests only `network` and `location`. Double press exits through `shutDownPageContainer(1)`. `verify` includes the release gate and must pass before packaging. The package path is `release/debrief-0.3.0.ehpk`.
