# SDK Assumptions

## Implemented baseline

- `@evenrealities/even_hub_sdk@0.0.12`, aligned exactly with `min_sdk_version`.
- Manifest edition `202601`, package `com.dionmiroy.debrief`, permissions `network` and `location`.
- Startup through `createStartUpPageContainer`.
- One text container: ID `1`, name `main`, event capture enabled.
- One experimental image container: ID `2`, name `card-icon`, `64 x 64` at `(496, 216)`.
- G2 coordinate area `576 x 288`; centred text-safe width `488`.
- Eight lines and 34 characters per rendered line.
- Changed text only, upgraded with `textContainerUpgrade`, at most four times per second.
- Card-aware PNG image data is generated locally, cached by icon and frame, and serialized through `updateImageRawData`.
- The scene engine uses four cached content-aware frames. Reduced has no timer; Calm, Standard, and Expressive use 5000, 3000, and 2000 ms. The WebView pauses animation while hidden.
- Single press/swipe up next, swipe down previous, double press system exit.
- User-triggered location through `getAppLocation` with browser geolocation as a development fallback.

## Private-build checks

- Run `npm run pack:check` against the current CLI to validate permission names and package id.
- Confirm `location` prompts from the Even host and returns usable coordinates.
- Confirm the production WebView permits direct HTTPS requests to Open-Meteo, TfL, Guardian Open Platform, and Postcodes.io.
- Confirm the eight-line text page remains readable indoors and outdoors at the unchanged 21 px font size.
- Confirm the lower-right pixel icon appears, does not obscure row eight, and changes reliably between cards.
- Confirm refresh, gestures, exit, phone lock, relaunch, and stale state over a longer session.
