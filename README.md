# Earthworks

**A physics-driven world where people can play, machines can learn, and both can reshape the environment.**

[![Watch the 60-second Earthworks trailer. A demolition crew works on a waterfront city block.](docs/cover.jpg)](https://sushilgr.github.io/earthworks/trailer.html)

**[Play Earthworks](https://sushilgr.github.io/earthworks/) · [Watch the 60-second trailer](https://sushilgr.github.io/earthworks/trailer.html) · [Explore the sensors](https://sushilgr.github.io/earthworks/sensor28.html)**

What happens after the wall comes down? Earthworks lets you make a mess, then put an autonomous crew to work clearing it. A bucket leaves a cut in the ground, the bulldozer can move that same soil and a fallen wall can change a truck’s route.

## Two ways in

| Experience | Try this first |
| --- | --- |
| [Playground](https://sushilgr.github.io/earthworks/?play=1) | Press **C** to design a block. Select the crane with **3**, hold **F** to draw back the wrecking ball and release to strike. |
| [Physical AI Lab](https://sushilgr.github.io/earthworks/?lab=1) | Turn on **Show mask** and compare what the crew detects with what you can see. Enable **Auto dispatch** and press **T** to begin. |

For a first visit, the [guided tour](https://sushilgr.github.io/earthworks/?tour=1) moves from a demolition site to a grading yard. Take control at any point. The [crew contract](https://sushilgr.github.io/earthworks/?showcase=1) follows a strike through loading, haulage and clearance.

**Live simulation** requires a desktop keyboard, a pointer and a browser with hardware-accelerated WebGPU. Desktop Chrome is the tested configuration. The first site load downloads about 110 MB of texture data. Performance depends on the GPU, scene and sensor workload.

**On a phone or without WebGPU**, start with the silent, captioned [trailer](https://sushilgr.github.io/earthworks/trailer.html) or inspect the [recorded sensor replay](https://sushilgr.github.io/earthworks/sensor28.html). Both work independently of the live 3D renderer.

## Inside the simulation

Houdini, KineFX and OpenUSD support procedural asset creation and rig review. The original Unreal Engine prototype uses custom C++ physics. This web edition runs the compiled solvers in WebAssembly and uses JavaScript and WebGPU for interaction, rendering and soil updates. The trailer combines Unreal cinematic shots, browser gameplay and simulated observations.

In the Lab, synchronized RGB, depth, segmentation and two virtual roof LiDARs let you compare perception with known scene labels. The dispatch system combines learned perception, geometry, planning rules and simulator state. These experiments support policy development and repeatable tests. Performance on real construction equipment remains unverified.

## Run locally

The repository contains the **public browser edition** with its compiled physics modules, assets, fitted models, replay and trailer. The native Unreal project, Houdini authoring scenes and training archives are outside this distribution.

```sh
git clone https://github.com/sushilgr/earthworks.git
cd earthworks
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local menu](http://127.0.0.1:8000/start.html). Use HTTP on loopback or HTTPS on a remote host so that modules, workers and WebGPU can load. There is no build step or account requirement.

Saved Lab shifts stay in the browser for this site. Downloads go to your device. The app contains no analytics or remote data collection service. The web host receives standard requests for site files.

## Guides

- [Controls, assignments and troubleshooting](guides/PLAY.md)
- [Physics, sensor channels, evaluation and limitations](guides/DESIGN.md)
- [Hosting and file layout](guides/HOSTING.md)
- [Asset credits, data sources and runtime notices](guides/CREDITS.md)
