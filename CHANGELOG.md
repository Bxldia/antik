# Changelog

All notable changes to Antik. Newest first.

## 0.5.2 (2026-12-06): Collection first, clearer saving

**Changed**
- Your **Collection** is now at the top of the library, above the Essentials.
- Saving a curve: after ☆ the name field gets a highlighted **Save** button and a **Cancel** button, and Apply is hidden until you save or cancel, so it can't be pressed by mistake. Pressing ☆ again also closes the field.
- Clearer message when no keyframes are selected: "First select two keyframes in the timeline (click one, Shift+click the next)."

## 0.5.1 (2026-12-05): More room for presets

**Changed**
- In the stacked layout the graph gives up a little space, so the presets below get room for their heading and about 1.7 rows of tiles (never more than half of the free space). The scroll area of the library is bigger too; very tall panels are unchanged.

## 0.5.0 (2026-12-05): Make it yours

**Added**
- **Appearance** in the settings: decide yourself how Antik looks.
  - 10 themes in one click: Antik, Midnight, Mint, Rose, Amber, Ember, Mono, AE Blue, and the light themes Paper and Sky.
  - Your own colours for the accent (buttons, handles, highlights), the background (when there is no photo), the text and the curve. Each has swatches, a colour field, a hue bar and a hex field; Antik warns when a colour is hard to see on your background.
  - Any font: pick from the fonts installed on your computer (each shown in its own typeface), type the name of any installed font, or load a font file (.ttf, .otf, .woff).
  - Text size (85 to 130 %) and corner roundness (square to very round).
  - Switches for the grid, the preview dot and the "Antik" wordmark.
  - Share a look: *Copy theme* gives you one line of text (`antik-theme:…`); paste it into any Antik. *Reset* goes back to the default look, with Undo.

**Changed**
- Every colour in the panel now comes from your theme; light backgrounds switch the whole panel to a light look automatically.
- The layout measures itself: with a big or wide font, the graph gets exactly the space that is left, the numbers shrink to fit their row, long names are cut with "…", and the wordmark steps aside when the header gets crowded. Nothing goes past the edge of the panel, in any panel size.

## 0.4.2 (2026-12-05): Tidy up

**Removed**
- The debug port file (`.debug`) is no longer installed with the panel; it was only needed for development.
- Duplicate images and extra files in the repository (`assets/`, `CONTRIBUTING.md`, the idea template). README images now live in `docs/`.
- One way to install (paste one line) and one way to uninstall (paste one line that deletes the panel folder): `install.cmd`, `uninstall.cmd`, `uninstall.ps1` and `uninstall.sh` are gone, and so is the manual install guide.

**Changed**
- Sharp panel picture in the README (`docs/panel.png`, 3× resolution) instead of the small, blurry screenshot.

## 0.4.1 (2026-12-05): Reduce animations fix

**Fixed**
- *Reduce animations* seemed to do nothing: the preview dot kept running along the curve. It is now hidden while the switch is on (morphs, tile lifts, the Apply streak and the opening animation were already off).

## 0.4.0 (2026-12-05): 4-key mode removed

**Removed**
- The 4-key mode that 0.3.0 added (one curve across several keyframes). Antik stays one tool done well: a curve between two keyframes.

**Fixed**
- The background photo was not shown again after reopening the panel or restarting After Effects (the saved file was read back with line breaks).
- The knob of the settings sliders stuck out of its track at 100 % and was cut off.

## 0.3.0 (2026-12-05): 4-key mode

Added a 4-key mode, removed again in 0.4.0.

## 0.2.0 (2026-12-05): Logo, paths and colours, bug hunt

**Added**
- The Antik logo: an "A" drawn as an ease-in-out curve with a Bezier handle as its crossbar. Used in the panel header, the panel icons, the website (favicon, nav, footer, share image) and the README banner (`docs/logo.svg`, `tools/build-icons.ps1`).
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
