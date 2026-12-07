<p align="center">
  <img src="docs/banner.svg" alt="Antik: the free graph editor for After Effects" width="100%">
</p>

<p align="center">
  <a href="https://bxldia.github.io/antik/"><b>Website &amp; live demo</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#how-to-use">How to use</a> ·
  <a href="#about-me">About me</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/Bxldia/antik/issues">Report a bug</a> ·
  <a href="antikit/README.md"><b>Antikit</b></a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.5.2-B6A6F0?style=flat-square&labelColor=18181B">
  <img alt="After Effects" src="https://img.shields.io/badge/After%20Effects-2024%2B-B6A6F0?style=flat-square&labelColor=18181B">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-tested-B6A6F0?style=flat-square&labelColor=18181B">
  <img alt="macOS" src="https://img.shields.io/badge/macOS-untested-8E8A83?style=flat-square&labelColor=18181B">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-B6A6F0?style=flat-square&labelColor=18181B">
  <img alt="Made with AI" src="https://img.shields.io/badge/made%20with-AI-B6A6F0?style=flat-square&labelColor=18181B">
</p>

---

## What is Antik?

**Antik is a free graph editor panel for Adobe After Effects, made for editors.** You shape an easing curve with two handles, save it to your own **Collection**, and put it on your keyframes with **one click**.

After Effects' own graph editor is slow for fast work: speed and influence are hard to read, and the same favorite curves get dragged by hand again and again. The good curve tools cost money; the free ones work but look plain. Antik is one tool, done really well: a pure graph editor whose main feature is that it looks and feels good.

<p align="center">
  <img src="docs/panel.png" alt="The Antik panel" width="300">
  <br><sub>The Antik panel</sub>
</p>

## Features

| | |
| --- | --- |
| **Shape and apply** | Drag two handles in a clean 0-to-1 graph and click **Apply**. Antik turns the curve into exact keyframe speed and influence. |
| **8 essentials** | Linear, Easy Ease, Ease In, Ease Out, Ease In-Out, Expo Out, Velocity, Back Out. Not eighty, just the ones you actually use. |
| **Your Collection** | Save any curve with ☆ or <kbd>Ctrl</kbd>+<kbd>S</kbd>. It survives updates; export and import it as a file. |
| **Read from AE** | Pull the curve of your selected keyframes into Antik, tweak it, put it back. |
| **Edge snap** | Handles lock onto 0 and 1, so you only overshoot on purpose. Hold <kbd>Alt</kbd> for free dragging. |
| **Previous curve** | The curve you had before stays as a faint dashed line: before and now at a glance. |
| **Right-click menu** | Undo, redo, reverse, copy as Bezier or CSS, paste, apply ease in or out only. |
| **Overshoot that behaves** | On properties with limits (opacity) Antik asks once: clamp or skip. |
| **Make it yours** | 10 themes, your own accent, background, text and curve colours, any font (installed or from a file), text size and corner roundness. Share a look as one line of text. Everything stays inside the panel, whatever you pick. |
| **Your background** | Pick a photo for the panel, set its visibility and blur. Still images only, calm by design. |
| **Responds to its panel** | Wide, stacked, compact or mini: Antik follows the panel size you give it in After Effects. No buttons for that. |
| **Feels premium** | Morphing curves, a preview dot that runs at the curve's pace, soft lavender glow. Or switch on *Reduce animations*. |

**Try it without installing:** the [live demo](https://bxldia.github.io/antik/#demo) runs the real panel in your browser.

## Install

You need **After Effects 2024 or newer**. No admin rights, no ZXP installer, no account. Paste one line, then restart After Effects and open **Window › Extensions › Antik**.

**Windows:** open **PowerShell** (press <kbd>Win</kbd>, type `PowerShell`, press <kbd>Enter</kbd>) and paste:

```powershell
irm https://raw.githubusercontent.com/Bxldia/antik/main/install.ps1 | iex
```

**macOS:** open **Terminal** and paste:

```bash
curl -fsSL https://raw.githubusercontent.com/Bxldia/antik/main/install.sh | bash
```

> [!WARNING]
> **macOS is not tested yet.** The code is written to be Mac-ready, but nobody has run it on a Mac so far. If you try it, please [report how it went](https://github.com/Bxldia/antik/issues/new?template=mac_test.md).

**Update:** paste the same line again. Your Collection and settings are kept.

<details>
<summary><b>What the installer does</b></summary>

1. Copies the `extension` folder to
   - Windows: `%APPDATA%\Adobe\CEP\extensions\antik`
   - macOS: `~/Library/Application Support/Adobe/CEP/extensions/antik`
2. Sets `PlayerDebugMode = 1` for CEP 9 to 16 (Windows: `HKCU\Software\Adobe\CSXS.<n>`, macOS: `com.adobe.CSXS.<n>`), for your user only.

Step 2 is needed because Antik isn't shipped as a signed ZXP yet; After Effects only loads unsigned panels with this setting. Many free panels use the same setting. A signed package is planned.

</details>

### Uninstall

Close After Effects and paste one line. It deletes the panel folder; your Collection stays in `%APPDATA%\Antik` / `~/Library/Application Support/Antik` (delete that folder too if you want it gone).

```powershell
Remove-Item -Recurse -Force "$env:APPDATA\Adobe\CEP\extensions\antik"
```

```bash
rm -rf ~/Library/Application\ Support/Adobe/CEP/extensions/antik
```

## How to use

1. Select **two or more keyframes** in After Effects.
2. Shape the curve, click an essential or a curve from your Collection, or click **Read** (↓) to load the curve from AE.
3. Click **Apply**. One <kbd>Ctrl</kbd>+<kbd>Z</kbd> in After Effects undoes it.

| Action | Windows | macOS |
| --- | --- | --- |
| Apply ease in only (arrival) | <kbd>Shift</kbd>+click Apply | <kbd>Shift</kbd>+click Apply |
| Apply ease out only (start) | <kbd>Alt</kbd>+click Apply | <kbd>Option</kbd>+click Apply |
| Save to Collection | <kbd>Ctrl</kbd>+<kbd>S</kbd> or ☆ | <kbd>Cmd</kbd>+<kbd>S</kbd> or ☆ |
| Undo / redo a curve edit | <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> | <kbd>Cmd</kbd>+<kbd>Z</kbd> / <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> |
| Paste a curve | <kbd>Ctrl</kbd>+<kbd>V</kbd> | <kbd>Cmd</kbd>+<kbd>V</kbd> |
| Drag past 0 or 1 freely | hold <kbd>Alt</kbd> | hold <kbd>Option</kbd> |
| Type exact values | click the numbers | click the numbers |
| Reset the curve | double-click the graph | double-click the graph |
| More (reverse, copy as CSS …) | right-click the graph | right-click / two-finger click |
| Rename, overwrite, delete a saved curve | right-click it | right-click it |

The **gear** opens the settings: edge snap, auto-apply (every change goes straight to AE), reduce animations, **Appearance** (themes, colours, font, text size, corners, grid, preview dot, wordmark, copy / paste a theme), background photo, and export / import of your Collection.

Pasting understands `0.42, 0, 0.58, 1`, `[0.42, 0, 0.58, 1]` and `cubic-bezier(0.42, 0, 0.58, 1)`.

## How it works

A curve is stored like CSS `cubic-bezier(x1, y1, x2, y2)`. For a move from keyframe A to B with average speed `avg = (value B − value A) / (time B − time A)`:

- **outgoing ease of A:** influence = `x1 · 100 %`, speed = `y1 / x1 · avg`
- **incoming ease of B:** influence = `(1 − x2) · 100 %`, speed = `(1 − y2) / (1 − x2) · avg`

Each dimension gets its own average speed; spatial properties use the length of the move, colours the RGBA distance in 0–255 steps, and mask or shape paths a speed of "one move per segment". Reading a curve back is the same calculation in reverse.

Works on: any numeric property (opacity, rotation, scale, position, 3D, separate dimensions, effect sliders, colours) and mask / shape layer paths. Skipped: things without a curve, such as Source Text. The edge cases are covered by [`tools/ae-edge-test.jsx`](tools/ae-edge-test.jsx).

**Tested in After Effects 2026 (26.2.1, Windows):** 8 curves on opacity, rotation and position, sampled at 9 points each. AE's real values matched the curve within **0.001 %** of the move, and every curve read back exactly. The test script is in [`tools/ae-test.jsx`](tools/ae-test.jsx), so you can run it yourself (File › Scripts › Run Script File).

## Project structure

```
extension/            the panel that gets installed
  CSXS/manifest.xml   CEP manifest (AE 2024+)
  client/             panel UI: index.html, css/antik.css, js/curve.js (maths), js/bridge.js, js/theme.js (appearance), js/app.js
  host/antik.jsx      ExtendScript: apply and read curves inside After Effects
  icons/              panel icons
antikit/              Antikit, the sibling toolkit panel (own README, installers and extension)
docs/                 website, live demo and the images of this README (docs/antikit: the Antikit page)
tools/                build-standalone.ps1 (live demo), build-icons.ps1 (icons), ae-test.jsx and ae-edge-test.jsx (tests in AE)
install.ps1 / .sh     installers for Windows and macOS
```

## Development

1. Clone the repo and run `powershell -ExecutionPolicy Bypass -File install.ps1` (it installs the files next to it).
2. After changing files: close and reopen the panel (UI) or restart AE (host script).
3. Rebuild the live demo: `powershell -ExecutionPolicy Bypass -File tools\build-standalone.ps1`.
4. To debug, add a `.debug` file to `extension/` with port 8098 for the extension `com.exyzua.antik.panel` ([Adobe's guide](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md#remote-debugging)), then open `http://localhost:8098`. It's ignored by git, so it never ships.

Antik is small on purpose: new things must fit on screen without making it busier, work with *Reduce animations*, and work on Mac too (Cmd / Option, paths with `/`). `host/antik.jsx` is ES3 (no `JSON`, no nested `?:`). Bug reports and pull requests are welcome.

## Roadmap

- [x] Graph editor, 8 essentials, Collection, edge snap, previous curve, right-click menu, settings, background photo
- [x] Formula tested in After Effects 2026
- [x] Make it yours: themes, colours, fonts, text size, corners (0.5.0)
- [ ] Test on macOS (help wanted)
- [ ] Signed ZXP package
- [ ] Bundled Inter typeface

## About me

<img src="docs/bel.jpg" alt="Bel" width="96" align="left" style="border-radius:50%; margin-right:16px">

**Hey, I'm Bel** (exyzua), an AMV editor. I've been editing for many years, and with every edit I try to get a little better. Along the way, different extensions have helped me simplify my workflow.

I always wanted to build something of my own. With the help of AI, I made that possible, and Antik is the result: my own extension, free for everyone. The idea, the references and every decision are mine; AI helped me turn them into code, design and docs. Everything is open to read here.

<br clear="left">

### Find me

<p>
  <a href="https://www.youtube.com/@exyzua"><img alt="YouTube @exyzua" src="https://img.shields.io/badge/YouTube-@exyzua-FF0033?style=for-the-badge&logo=youtube&logoColor=white&labelColor=18181B"></a>
  <a href="https://www.tiktok.com/@exyzua"><img alt="TikTok @exyzua" src="https://img.shields.io/badge/TikTok-@exyzua-FE2C55?style=for-the-badge&logo=tiktok&logoColor=white&labelColor=18181B"></a>
  <a href="https://www.instagram.com/exyzua/"><img alt="Instagram @exyzua" src="https://img.shields.io/badge/Instagram-@exyzua-DD2A7B?style=for-the-badge&logo=instagram&logoColor=white&labelColor=18181B"></a>
  <a href="https://payhip.com/exyzua"><img alt="Payhip exyzua" src="https://img.shields.io/badge/Payhip-exyzua-B6A6F0?style=for-the-badge&logo=shopify&logoColor=white&labelColor=18181B"></a>
  <a href="https://linktr.ee/exyzua"><img alt="Linktree exyzua" src="https://img.shields.io/badge/Linktree-exyzua-43E55E?style=for-the-badge&logo=linktree&logoColor=white&labelColor=18181B"></a>
  <img alt="Discord bxldia" src="https://img.shields.io/badge/Discord-bxldia-5865F2?style=for-the-badge&logo=discord&logoColor=white&labelColor=18181B">
</p>

**Gaming**, as **Beldia**:

<p>
  <a href="https://guns.lol/beldia"><img alt="guns.lol beldia" src="https://img.shields.io/badge/guns.lol-beldia-9B5CF6?style=for-the-badge&labelColor=18181B"></a>
  <a href="https://x.com/Bxldia"><img alt="X @Bxldia" src="https://img.shields.io/badge/X-@Bxldia-E7E9EA?style=for-the-badge&logo=x&logoColor=white&labelColor=18181B"></a>
</p>

## Also by me: Antikit

**[Antikit](antikit/README.md)** is Antik's sibling: a free toolkit panel for the jobs around your keyframes. Project folders, clean up, precomps, new layers, aligning, label colours and pixel-exact text splitting, one click each. Same look, same one-line install. [Website & live demo](https://bxldia.github.io/antik/antikit/)

## License

[MIT](LICENSE) © 2026 exyzua. Free to use, change and share.

<p align="center"><sub>© Created by exyzua</sub></p>
