# Hosting Earthworks

The `docs/` directory is a self-contained static site. Publish it as a unit over HTTPS. GitHub Pages serves it from the `main` branch, using `/docs` as the source. The empty `.nojekyll` file keeps the site static.

## Entry points

| Path under the site root | What opens |
| --- | --- |
| `start.html` | Main menu and links to both experiences |
| `trailer.html` | One-minute film, chapter controls and optional text track |
| `?tour=1` | Interactive tour with a handoff to free play |
| `?play=1` | Sandbox and site design tools |
| `?lab=1` | Live survey, dispatch and sensor recording |
| `?showcase=1` | Guided crew contract |
| `sensor28.html` | Standalone sensor explorer with embedded synthetic samples |

## Serving the assets

Keep filenames and case intact. Serve JavaScript as `text/javascript` or `application/javascript`, WebAssembly as `application/wasm`, the trailer as `video/mp4` and its caption track as `text/vtt`. Support byte ranges for seeking in the film. The rendering code reads WGSL as text.

Serve the binary assets byte-for-byte. The surface banks are split into four numbered parts each. The browser joins the parts in order and inflates each bank once. Keep the rig files and all eight bank parts alongside the application. The JavaScript modules and workers use relative paths.

## Quick check after deployment

1. Open the base URL in a fresh browser profile. Confirm the menu loads, then seek the film to **Physical AI Lab** at 00:40.
2. Open **Sensor explorer**, select a survey and switch between the roof scans.
3. On WebGPU hardware, start **Guided tour** and take control. In Playground, open the block planner with **C** and the terrain brush with **B**.
4. Open the Lab and test saving a shift in a disposable browser profile. Refresh and check for **Resume saved shift**.

If the host or project path changes, update the public links in the README and the social preview metadata in the HTML files. Browser saves are local to the origin and site path.
