# Hosting Earthworks

The `docs/` directory is a self-contained static site. Publish it as a unit over HTTPS. GitHub Pages serves it from the `main` branch, using `/docs` as the source. The empty `.nojekyll` file keeps the site static.

## Entry points

| Path under the site root | What opens |
| --- | --- |
| `start.html` | Main menu and links to both experiences |
| `cinematic.html` | Soil & Impact, the 40-second captioned film at 1080p60. Includes a transcript, MP4 and timed text downloads. |
| `cinematic.html#landing` | Secondary breakup on landing. The other chapter links use `#impact`, `#collapse`, `#rigging`, `#bucket`, `#pour`, `#blade` and `#spill`. |
| `update.html` | 30-second impact film at 1080p60, chapter controls, English descriptions and MP4 download |
| `update.html#compare` | Split screen at 00:03. Other chapter links use `#impact`, `#collapse`, `#rigging`, `#settle`, `#materials` or `#light`. |
| `update.html#soil` | Earthmoving at 00:16. The scoop, pour, landing and blade pass share one continuous playback. |
| `soil.html` | Matched 18-second comparison with `#scoop`, `#spill`, `#settle`, `#blade`, `#roll`, `#corner` and `#pile` |
| `?tour=blade&wall=brick` | Direct bulldozer pass. Add `&paused=1` to start with the blade at the bank. |
| `?tour=soil&wall=brick` | Earthmoving only. Append `&paused=1` to start paused. |
| `?tour=1&wall=brick` | Brick collapse followed by the earthmoving tour |
| `?tour=1&wall=brick&timing=1` | Live per-machine timing on the end card. Append `&buffer=0` to test direct canvas delivery. |
| `trailer.html` | One-minute trailer at 1080p60 with English descriptions and MP4 download |
| `trailer.html#lab` | Physical AI Lab at 00:40. Other chapters use `#demolition`, `#playground`, `#design`, `#terrain`, `#blade`, `#sensors` or `#fleet`. |
| `?tour=1` | Interactive tour with a handoff to free play |
| `?play=1` | Sandbox and site design tools |
| `?lab=1` | Live survey, dispatch and sensor recording |
| `?showcase=1` | Guided crew contract |
| `sensor28.html` | Standalone sensor explorer with embedded synthetic samples |

## Serving the assets

All four film pages share `film37.css` and `film37.js`. Each page loads only its own movie. Keep `cinematic.css`, `cinematic.jpg`, `cinematic.mp4` and `cinematic.chapters.vtt` alongside the new page. Its English captions are part of the picture. The two files `cinematic.en.srt` and `cinematic.en.vtt` are downloads for editors and readers. Loading them over the video would duplicate the on-screen text.

Keep filenames and case intact. Serve JavaScript as `text/javascript` or `application/javascript`, WebAssembly as `application/wasm`, the films as `video/mp4` and their caption tracks as `text/vtt`. Support byte ranges for seeking. Each player falls back to a local video blob when a chapter jump needs the full file. The rendering code reads WGSL as text.

Serve the binary assets byte-for-byte. The surface banks are split into four numbered parts each. The browser streams each bank in order and uploads one mip chain at a time. Keep the rig files, `chips34.bin` and all eight bank parts alongside the application. The JavaScript modules and workers use relative paths. Keep `physics.wasm`, `earth.wasm`, `earth-flow.wasm`, `earth-impact.wasm` and `range35.wasm` beside them. Earlier saved shifts request `earth-flow.wasm` for the previous soil solver or `earth-impact.wasm` for the impact release. Each has separate manual, backup and automatic slots. New shifts only load the current soil solver. Up to two facade workers run only during mesh preparation. The LiDAR workers run independently during a shift.

Replace the entire directory in one change. Old scripts and new WebAssembly files have different layouts. The HTML import maps and asset URLs use a release query parameter for changed files. Keep those parameters in cache keys and serve the underlying filenames unchanged. Refresh any cached copies before testing.

The optional display worker uses `tourDisplay40.js`, `screen40.js` and `motionClock.js`. Serve all three from the page’s origin. If you use a content security policy, allow same-origin module workers. No worker endpoint or timing collection service is required. The direct canvas remains available if buffering is unsupported.

## Quick check after deployment

1. Open the base URL. Choose **Soil & Impact · 40s**, select **Pour** and reload the shared URL. Check that the pour opens near 00:23, the text appears once and the transcript and downloads work. Follow **Compare builds** to the earlier film. Its **Full trailer** link opens the one-minute cut with **Physical AI Lab** at 00:40.
2. Check **Bulldozer pass**, **Replay blade** and **Take control**. Open **Sensor explorer**, select a survey and switch between the roof scans.
3. On WebGPU hardware, start **Guided tour** and take control. In Playground, open the block planner with **C** and the terrain brush with **B**.
4. Open the Lab and test saving a shift in a disposable browser profile. Refresh and check for **Resume saved shift**.

For playback comparisons, let the [timed tour](UPDATE.md#measure-playback) finish in a foreground tab. Look for **Buffered canvas** or **Direct canvas** and the three machine rows. The separate Playground and Lab benchmarks also offer a JSON download. Neither the tour nor the benchmarks send timing data to the host.

If the host or project path changes, update the public links in the README and the social preview metadata in the HTML files. Browser saves are local to the origin and site path.
