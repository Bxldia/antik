# Contributing to Antik

Thanks for helping. Antik is small on purpose, so a few ground rules:

- **Clean first.** Antik is a pure graph tool. New features must fit on screen without making it busier; when in doubt, leave it out.
- **Premium feel.** Animations show something about the curve and only use `transform`, `opacity` or the four curve values. Everything must also work with *Reduce animations* on.
- **Windows and Mac.** Use `Cmd` / `Option` on Mac, build paths with `/`, never call Windows-only commands from ExtendScript.
- **ExtendScript is ES3.** No `JSON`, no `Array.prototype.indexOf`, no `let` in `host/antik.jsx`.
- **Maths stays pure.** Curve maths goes into `client/js/curve.js` without DOM or AE.

## Reporting bugs

Open an [issue](https://github.com/Bxldia/antik/issues/new/choose) with your After Effects version, operating system, the property you applied to, and what you expected.

## Pull requests

1. Fork, make your change, test it in After Effects (and with `tools/ae-test.jsx` if you touched the host script).
2. Rebuild the demo: `powershell -ExecutionPolicy Bypass -File tools\build-standalone.ps1`.
3. Describe what changed and how you tested it.
