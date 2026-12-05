# Changelog

All notable changes to Antik. Newest first.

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
