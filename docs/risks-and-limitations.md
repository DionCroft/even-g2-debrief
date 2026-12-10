# Risks and Limitations

- Debrief is a plugin, not a native Even Dashboard widget.
- Public-provider availability and the phone's internet connection determine whether cards refresh.
- Browser geolocation often requires permission and may require HTTPS outside localhost.
- UK locality labels depend on the nearest Postcodes.io postcode and may name a ward rather than the user's preferred neighbourhood.
- TfL cards cover Tube, Overground, DLR, Elizabeth line, and Tram, but do not provide route planning or nearest-stop departures.
- Pollen availability is seasonal and geographically limited.
- The Guardian public test key is intended for development-scale access and may require replacement with an approved access arrangement before wider distribution.
- G2 text containers cannot scroll smoothly. Debrief simulates scrolling by moving a five-line Travel window one row per swipe; routine Good Service rows are intentionally omitted.
- News retains up to 160 characters per headline, but the G2 view can display only seven wrapped content rows at once.
- The last successful brief is stored locally for up to 24 hours. It is marked offline with its age because cached weather and travel information may no longer be current.
- Local storage availability and persistence still need confirmation across private-build updates and phone restarts.
- Overview priority is a transparent heuristic, not a safety alert system; users should open the relevant detail card before acting on disruption, weather, or air-quality information.
- Manifest permissions and long-session lifecycle behavior still require private-build G2 validation.
- Pixel scenes are decorative and deliberately slow because image updates cross the G2 device link. They must never be interpreted as a warning system.
- Season is derived from local month and hemisphere; unusual local climates may not match the visual accent.
- Browser Scene Lab rendering approximates the bitmap geometry but cannot reproduce perceived lens brightness or BLE timing.
