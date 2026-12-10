# G2 Display Notes

Debrief uses the stable text-container path proven on the target glasses.

```text
G2 coordinate area: 576 x 288
Text container: x 44, y 0, width 488, height 288
Text budget: up to 8 lines, 34 characters per line
Container: ID 1, name main, isEventCapture 1
```

The app creates the container once, then sends changed content through `textContainerUpgrade`. Updates are throttled to 250 ms. The browser preview renders the exact same final string with proportional scaling; only the browser font rasterisation is approximate.

The SDK text container has no visual scroll-offset property. `TextContainerUpgrade.contentOffset` describes content replacement data; it is not a smooth viewport control. Debrief therefore keeps one Travel card selected and shifts its five-line data window by one row per swipe. The fixed header, card index, and scroll rail make the interaction read as scrolling rather than page turning.

The layout follows the public Even demo's 488-pixel text width and 21-pixel font guidance. Hardware tests showed usable vertical space below the original five-line layout, so Debrief now permits eight lines without reducing the font. The live-location provenance appears only on the overview; detail pages reserve the remaining seven lines for useful data. Debrief does not place browser DOM, CSS animation, or companion-only decoration into the lens contract.

Visual identity is text-native: bracketed section headers, `>` routine markers, `!` attention markers, `!!` urgent markers, `?` unavailable markers, aligned metric labels, fixed-width rain/AQI rails, and an ASCII Travel scroll rail. These elements are part of the exact SDK payload and therefore appear on both the browser preview and the glasses.

Standard density uses every useful row. Focused density retains fewer secondary rows without changing the SDK font. Reduced mode sends frame zero and has no timer; Calm uses five seconds, Standard three seconds, and Expressive two seconds. Hidden WebViews pause the timer while retaining the last meaningful frame.

The `64 x 64` scene is a four-frame, luminance-readable bitmap generated locally from the current card and stored visual context. Actual weather takes precedence over decorative seasonal accents. Text remains complete when animation is disabled or paused.

Hardware checks remain necessary for perceived placement, outdoor readability, update flicker, gesture delivery, and long-session lifecycle behavior.
