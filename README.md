# Earthworks

**A physics-driven world where people can play, machines can learn, and both can reshape the environment.**

[![Watch Soil & Impact, a 40-second film. A wrecking ball strikes a brick building as the upper wall breaks into falling sections.](docs/cinematic.jpg)](https://sushilgr.github.io/earthworks/cinematic.html)

**[Play Earthworks](https://sushilgr.github.io/earthworks/) · [Soil & Impact · 40s](https://sushilgr.github.io/earthworks/cinematic.html) · [Full trailer · 60s](https://sushilgr.github.io/earthworks/trailer.html) · [Explore the sensors](https://sushilgr.github.io/earthworks/sensor28.html)**

**Soil & Impact** follows one site from the wrecking ball’s first strike to the last pass of the dozer. Watch [falling sections split on landing](https://sushilgr.github.io/earthworks/cinematic.html#landing), the [bucket fill from the teeth](https://sushilgr.github.io/earthworks/cinematic.html#bucket) and the [blade reshape the same pile](https://sushilgr.github.io/earthworks/cinematic.html#blade). The silent film plays at **1080p, 60 FPS** with English captions in the picture. [Download the MP4](https://sushilgr.github.io/earthworks/cinematic.mp4) · [Film notes](guides/UPDATE.md#the-captioned-film)

For a closer comparison, see the [same strike in two builds](https://sushilgr.github.io/earthworks/update.html#compare) or [two versions of the soil simulation](https://sushilgr.github.io/earthworks/soil.html). The [one-minute trailer](https://sushilgr.github.io/earthworks/trailer.html) takes the story into the Physical AI Lab with [synchronized sensor views](https://sushilgr.github.io/earthworks/trailer.html#sensors).

What happens after the wall comes down? An excavator can load the fallen masonry into a truck. A dozer can push loose material off the road. The crew has to survey the site again because its own work changes the next route.

## Two ways to play

| Experience | Try this first |
| --- | --- |
| [Playground](https://sushilgr.github.io/earthworks/?play=1) | Press **C** to design a block. Select the crane with **3**, hold **F** to draw back the ball and release to strike. |
| [Physical AI Lab](https://sushilgr.github.io/earthworks/?lab=1) | Turn on **Show mask** and compare what the crew detects with what you can see. Enable **Auto dispatch** and press **T** to begin. |

The [guided tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick) moves from demolition to earthmoving. Press **I** to inspect the impact, **X** for slow motion or **T** to take control. The [crew contract](https://sushilgr.github.io/earthworks/?showcase=1) follows a strike through loading, haulage and clearance.

**Live simulation** needs a keyboard, a pointer and a desktop browser with hardware-accelerated WebGPU. Desktop Chrome is the tested configuration. A first visit to the simulation downloads about 121 MB of surface textures. The 60 FPS target depends on the device, scene and sensor workload.

[Measure the live tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&timing=1) to see the average FPS, longest frame interval and skipped poses for each machine. Let it finish at normal speed in a foreground tab. The results stay in your browser. [How to interpret them](guides/UPDATE.md#measure-playback)

**On a phone or without WebGPU**, the silent films and the [recorded sensor explorer](https://sushilgr.github.io/earthworks/sensor28.html) run independently of the simulation.

## At the blade

[Drive the bulldozer](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick) · [Compare the two blade passes](https://sushilgr.github.io/earthworks/soil.html#blade) · [Watch the full dig and push](https://sushilgr.github.io/earthworks/?tour=soil&wall=brick)

Watch soil climb the curved blade, fold over the crest and spill around the corners. As the machine backs away, the bank settles between two lower ridges. Press **I** to see the rolling mass and how much has escaped at each end. Try **X** for half speed.

To shape the pile yourself, press **T**, then **Space**. Drive forward with **W** and briefly hold **J** or **L**. The lower corner leaves a larger ridge. Lift with **I** and reverse with **S** to leave the pile in place.

The [excavator](https://sushilgr.github.io/earthworks/update.html#soil) delivers the soil for this pass. Dirt enters over the teeth, settles into the curved bucket and streams over the lip onto the same ground the dozer drives across.

The [30-second film](https://sushilgr.github.io/earthworks/update.html) puts two versions of the same strike side by side. Watch the crack above the ball, then follow the support under the next floor. Small chips separate from the face, larger sections hang together and a second break can happen on landing. Switch the live tour from **Brick** to **Concrete** to try the same crane inputs on a stronger wall.

The update also brings a working excavator linkage and flexible hoses, worn surfaces, reflections and dust that responds to moving debris. A shared WebAssembly memory reduces duplication across buildings. [See the changes, timing results and benchmarks](guides/UPDATE.md).

## How it works

Houdini and KineFX define the excavator parts and joint hierarchy. APEX solves the four-bar linkage and hose guides, and OpenUSD carries the motion for review. Custom C++ physics powers the Unreal Engine prototype. This browser edition runs compiled solvers in WebAssembly, with JavaScript managing the site and WebGPU handling rendering and part of the soil simulation.

In the Lab, synchronized RGB, depth, segmentation and two virtual roof LiDARs let you compare perception with simulator labels. Dispatch uses learned perception, geometric tests, planning rules and simulator state. The experiments support repeatable policy tests. Performance on real machinery remains unverified.

## Run locally

This repository contains the **public browser edition**, including compiled physics, assets, fitted models, the sensor replay and all four films. The Unreal project, Houdini authoring scenes and training archives are outside this distribution.

```sh
git clone https://github.com/sushilgr/earthworks.git
cd earthworks
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local menu](http://127.0.0.1:8000/start.html). Use HTTP on loopback or HTTPS on a remote host so modules, workers and WebGPU can load. No build step or account is required.

Saved shifts stay in this browser for this site. New shifts use separate slots. **Resume earlier soil shift** and **Resume impact shift** appear only for existing saves and load their original soil physics. Downloads go to your device. The app has no analytics or remote data collection service. The web host receives standard requests for site files.

## Guides

- [What's new, benchmarks and limitations](guides/UPDATE.md)
- [Controls, assignments and troubleshooting](guides/PLAY.md)
- [Physics, sensor channels and evaluation](guides/DESIGN.md)
- [Hosting and file layout](guides/HOSTING.md)
- [Asset credits, data sources and runtime notices](guides/CREDITS.md)
