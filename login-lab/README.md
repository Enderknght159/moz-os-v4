# Login Lab

Five independent login pages for MOZ OS v4. Open `index.html` and compare.
Nothing here is wired to the app or to real auth.

| File | Direction | Medium |
|---|---|---|
| `01-letterpress.html` | The Letterpress Seal | paper, SVG, 2.5D |
| `02-thread.html` | The Spectral Thread | SVG/Canvas, spring |
| `03-light-table.html` | The Light Table | Three.js, light, graphite |
| `04-three-letters.html` | Three Letters | CSS 3D type |
| `05-paper-iris.html` | The Paper Iris | black screen, white disc, WebGL mark |

## Open

```powershell
cd "C:\Users\HADI\Work\MOZ\MOZ - OS\docs\prototype-v4\login-lab"
python -m http.server 4199
```

Then `http://127.0.0.1:4199/`.

Or open `index.html` directly. The samples also run from `file://`; the two
Three.js samples need a local server only if the browser blocks local script
loading.

## Rules

- Spectrum only on the arrow. Everything else is paper, ink, sand, graphite.
- Arabic RTL first; real labels, focus states and 44px targets.
- Each page works at 1440 and 390, and with `prefers-reduced-motion`.
- Submit is a demo: transition, then `تم الدخول — أعد المحاولة`.
- No network, no build, no backend.

See `BRIEF.md` for the shared contract.
