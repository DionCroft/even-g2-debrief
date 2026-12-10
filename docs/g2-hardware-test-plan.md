# G2 Hardware Test Plan

## Launch and loading

- App launches on G2.
- Startup page appears.
- Companion UI reports `G2 bridge` or a G2-ready startup message, not `Bridge Browser`.
- Brief loads directly from all public sources.
- Live location resolves to a recognisable locality label.
- Configured and live locations are visibly distinguishable.
- No black screen.
- App exits cleanly and relaunches.

## Offline and stale states

- Stale/offline state appears if internet access or all public sources are unreachable.
- After one successful refresh, exit the app, disconnect the phone, relaunch, and confirm the saved brief appears immediately with an accurate age.
- Confirm a live refresh replaces the restored brief when connectivity returns.
- Confirm the cache survives a normal phone restart and private-app relaunch.
- Last successful cards remain visible where possible.
- Development fallback never presents fabricated source values.

## Input

- Single press moves to next card.
- Swipe up moves the Travel window down exactly one affected line and then moves to the next card at the end.
- Swipe down moves the Travel window up exactly one affected line and then moves to the previous card at the start.
- Double press opens the system exit confirmation.

## Refresh

- Auto-refresh follows each 2/5/10/15-minute personalization choice.
- Manual refresh works from the phone companion UI.
- Startup requests live location before fetching the brief.
- Denied or unavailable location falls back to the configured city.
- `Refresh live location` retries location and refreshes weather/air quality.
- Failed refresh keeps the app usable.
- No developer machine, private service, or external configuration is required after installation.

## Display

- Display is readable indoors.
- Display is readable outdoors.
- Text startup and lower-right pixel icon appear.
- The 488-wide safe text area is visible and readable.
- Eight-line pages remain large enough to read through the lenses.
- The location label appears on the overview and is not repeated on detail cards.
- Every affected TfL service is reachable while the header remains `TRAVEL` and the card index remains fixed.
- The scroll rail changes position and never exceeds the 34-character width.
- Bracketed headers, aligned metrics, and disruption markers render on the physical display.
- Browser preview matches the text visible on the glasses.
- Pixel icons change between overview, weather, travel, environment, and news without obscuring text.
- Weather icons distinguish clear, cloud, rain, and fog conditions.
- Weather shows a credible three-hour outlook, next-rain time or dry-six-hour message, and the correct next sunrise/sunset.
- Celsius/Fahrenheit changes refresh the source values and survive relaunch.
- Standard/focused density, animation mode, card order, card visibility, news focus, and preferred TfL lines survive relaunch.
- Repeated card navigation does not queue stale or flickering image updates.
- Four-frame overview, weather, environment, travel, and news scenes complete cleanly at the selected interval without delaying text navigation.
- The lungs icon is recognisable and pollution/pollen particles remain distinct at lens brightness.
- Locking or backgrounding the phone pauses image updates.
- Longer news headlines wrap cleanly across available rows.
- Source status text is understandable.
- Cards fit without overlap or clipped important text.

## Release candidate

- `npm run verify` passes from a clean production build.
- `npm run pack` creates `release/debrief-0.3.0.ehpk`.
- Installed app reports the expected `0.3.0` private build in the developer portal/phone flow.

## Lifecycle

- Lock the phone while app is running.
- Leave app idle for 2 minutes.
- Exit and relaunch.
- Uninstall and reinstall private build.

## Scene matrix

- Overview: dawn, day, evening, and night.
- Seasons: spring, summer, autumn, and winter in frame zero and one moving frame.
- Weather: clear, cloud, rain, storm, snow, and fog; repeat rain/cloud at night.
- Environment: clean, moderate, and poor air; grass, birch, mugwort, and ragweed pollen.
- Travel: good, minor, major, and suspended.
- Animation: Reduced, Calm, Standard, and Expressive.

## Image and lifecycle checks

- No flicker, strobing, duplicate frames, or image bursts faster than two seconds.
- Text and card swipes remain responsive while an image transfer is active.
- Scene changes display frame zero immediately.
- Reduced mode remains static with no animation timer.
- Lock the phone for five minutes in a beta build; a meaningful frame remains visible.
- Unlock or relaunch without a black screen.
- Root double press opens the Even Hub system exit flow.
- A first-party app launches normally after Debrief exits.
