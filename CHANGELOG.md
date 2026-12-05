# Changelog

All notable changes to Antik. Newest first.

## 0.4.1 (2026-12-05): Reduce animations fix

**Fixed**
- *Reduce animations* seemed to do nothing: the preview dot kept running along the curve. It is now hidden while the switch is on (morphs, tile lifts, the Apply streak and the opening animation were already off).

## 0.4.0 (2026-12-05): 4-key mode removed

**Removed**
- The 4-key mode from 0.3.0 (the **2 | 4** switch, `client/js/four.js`, the host functions `layout4` / `apply4` / `read4` and `tools/ae-four-test.jsx`). Antik is back to one curve between two keyframes.

**Kept from 0.3.0**
- The background photo shows again after reopening the panel or restarting After Effects.
- The settings slider knob stays inside its track at 100 %.

## 0.3.0 (2026-12-05): 4-key mode

**Added**
- **4-key mode** (the **2 | 4** switch next to the curve name): one curve across 3 to 8 keyframes in a row, for an "in, hold, out" move or a speed ramp. Your real keys are the points; you shape the handles in between. Middle keys stay smooth (one slope on both sides); hold <kbd>Alt</kbd> / <kbd>Option</kbd> while dragging to break a key, double-click it to make it smooth again. Handles snap flat near zero slope.
- 5 shapes for it: Smooth, Easy Ease, Speed Ramp, Soft Ends, Linear. They adapt to the timing and values of your keys.
- Apply writes all segments in one undo step; Read loads the curve of the selected keys back (and recognises the shape). The panel follows your key selection when you come back to it.
- `tools/ae-four-test.jsx`: 9 tests (rotation, broken handles, scale hold, position, opacity limits, 5 keys, wrong selections, mask path, one undo). All match within 0.001 %.

**Fixed**
- The background photo was not shown again after reopening the panel or restarting After Effects (the saved file was read back with line breaks).
- The **4** switch showed "3" when 3 keys were selected; it now always says 4 (the key count is in the number row).
- The knob of the settings sliders stuck out of its track at 100 % and was cut off.

**Not yet**
- 4-key curves can't be saved to the Collection yet.

## 0.2.0 (2026-12-05): Logo, paths and colours, bug hunt

**Added**
- The Antik logo: an "A" drawn as an ease-in-out curve with a Bezier handle as its crossbar. Used in the panel header, the panel icons, the website (favicon, nav, footer, share image) and the README banner (`assets/logo.svg`, `tools/build-icons.ps1`).
- Curves on **mask paths and shape layer paths** (apply and read). Before, they were skipped.
- Compact panels show a curve's name in the header while you hover its tile.
- `tools/ae-edge-test.jsx`: 18 edge cases (colours, paths, sliders, 3D position, separate dimensions, hold keys, two layers, undo ...).

**Fixed**
- Colour properties got the wrong curve (up to 44 % off): AE measures colour speed as the RGBA distance in 0-255 steps. Now exact.
- Sliders and other properties with huge limits asked "clamp or skip" on every overshoot. Antik now only asks when the curve really leaves the limits (opacity 20 → 60 with Back Out no longer asks).
- Clicking a preset and then Apply (or Auto-apply) within the morph animation applied a half-morphed curve; undo could also restore one. Antik now always uses the curve you chose.
- Auto-apply asked "clamp or skip" again on every change; it now reuses your answer for the session.
- Toasts wrapped into two lines in narrow panels.
- Narrow but tall panels hid the whole library; they now keep it (compact). Very narrow panels put the numbers on their own line instead of overlapping the buttons.
- Importing a file that isn't a Collection could stop the import with a script error.
- The graph no longer rebuilds its grid 60 times a second while idle.

## 0.1.0 (2026-12-05): First preview

**Added**
- Graph editor with two handles, edge snap (Alt / Option to drag freely), previous curve as a dashed line, preview dot and morphing presets.
- Apply to the selected keyframes in one undo step; ease in only (Shift+click) and ease out only (Alt / Option+click).
- Read the curve of the selected keyframes from After Effects.
- 8 essentials: Linear, Easy Ease, Ease In, Ease Out, Ease In-Out, Expo Out, Velocity, Back Out.
- Collection: save with ☆ or Ctrl/Cmd+S, rename, overwrite, delete with undo, export and import as JSON. Stored outside the extension so updates keep it.
- Right-click menu: undo, redo, reverse, copy as Bezier, copy as CSS, paste, apply ease in / out only.
- Type exact values by clicking the number row; paste `cubic-bezier(...)`.
- Overshoot prompt (clamp / skip) for properties with fixed limits such as opacity.
- Settings: edge snap, auto-apply, reduce animations, background photo with visibility and blur, Collection export / import, credit.
- The panel responds to its size in After Effects (wide, stacked, compact, mini).
- Installers for Windows (`install.cmd`, PowerShell one-liner) and macOS (`install.sh`), uninstallers.
- Website with live demo (`docs/`), formula test script (`tools/ae-test.jsx`).

**Tested**
- Windows 11, After Effects 2026 (26.2.1): panel loads; the curve formula matches AE's real values within 0.001 % on opacity, rotation and position.

**Not tested yet**
- macOS.
- After Effects 2024 and 2025.
