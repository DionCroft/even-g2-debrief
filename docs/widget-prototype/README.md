# London weather widget prototype

This prototype maps the public Open-Meteo London response directly to a Dashboard card and expanded view. It uses temperature, precipitation over the preceding 15 minutes and the feed's valid time. It uses the plug-in's default London coordinates and needs no user settings or personal location. It uses the no-key Open-Meteo endpoint intended for non-commercial use.

On 10 December 2026 the endpoint returned HTTP success and all three fields in the expected JSON shape. Even Hub CLI 0.3.1 packaged a scratch copy with this widget for contract validation. Refresh is set to 900 seconds. Even App retains the most recent result when a poll fails or the app stops, so the source timestamp stays visible. The production Debrief build uses its existing plug-in views.

For a phone preview, copy the three JSON files into a disposable Debrief checkout under `app/public/widget/`. Run the dev server there and scan its URL from the Even App 2.5.0 Widget preview. Verify that the sample renders, both views replace it with live values, and the timestamp remains visible after a failed refresh.

A combined brief would need a single endpoint that joins the weather and TfL sources and formats the summary fields. The weather-only prototype uses the existing public feed directly.

[Even Hub Widget docs](https://hub.evenrealities.com/docs/build/widgets) · [Open-Meteo forecast API](https://open-meteo.com/en/docs)
