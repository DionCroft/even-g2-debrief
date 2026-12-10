# Research Notes

## Confirmed on hardware

- A single official SDK text container launches and updates correctly.
- The 488-pixel safe-width baseline is readable. Hardware feedback shows that up to eight lines can use the available height without reducing the 21 px font.
- Keep live-location provenance on the overview only; repeated labels reduce useful detail-card space.
- The TfL mode endpoint returns the complete configured network and is preferable to a hard-coded two-line list.
- The browser companion must mirror the final SDK text string, not browser-only presentation.
- Single-page text updates are the stable display contract for Debrief.

## Still to record

- Indoor/outdoor readability at different G2 brightness settings.
- Long-session refresh and phone-lock behavior.
- Private/beta package lifecycle results.
- Preferred locality naming for live coordinates near ward boundaries.
