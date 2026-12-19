# The impact update

[Watch the 30-second film](https://sushilgr.github.io/earthworks/update.html) · [Try the brick wall](https://sushilgr.github.io/earthworks/?tour=1&wall=brick) · [Try concrete](https://sushilgr.github.io/earthworks/?tour=1&wall=concrete)

## What to look for

| Film time | Detail |
| --- | --- |
| [00:00](https://sushilgr.github.io/earthworks/update.html#impact) | Look above the point of contact. Fine cracks spread into the brickwork and chips leave the surface. |
| [00:03](https://sushilgr.github.io/earthworks/update.html#compare) | Two builds run the same crane inputs against the same three-storey wall configuration. The counts track released rigid pieces. |
| [00:08](https://sushilgr.github.io/earthworks/update.html#collapse) | Loss of support lets upper sections fall. Some groups break apart on landing. |
| [00:13](https://sushilgr.github.io/earthworks/update.html#rigging) | Hoses follow the boom joint. The hydraulic ram turns the four-bar linkage as the bucket fills. |
| [00:20](https://sushilgr.github.io/earthworks/update.html#materials) | The blade pushes loose fill. A moving reflection separates polished steel from worn paint. |
| [00:24](https://sushilgr.github.io/earthworks/update.html#light) | Low sunlight catches the dust stirred by the collapse. |

The silent film uses 1080p WebGPU captures. The impact, comparison and excavator close-ups play at half speed. The remaining shots run at simulation speed. The movie is encoded at 30 FPS. Use the live player for timing.

The split screen compares [the first public alpha](https://github.com/sushilgr/earthworks/tree/1ac3bd752485c2d43642875bf901f66adce36030) with this update. Camera, seed 1729, lot, wall dimensions, material selection, control sequence and simulation times match. At 6.6 simulated seconds the two counters read **58** and **131**. The fine chips are separate. Both the solver and the shape of the fragments changed. The counts show how the wall broke apart, but they cannot establish physical accuracy on their own.

## What changed

- **Fracture.** Impacts weaken neighboring bonds. A support check can release a section after the ball has moved away. Short-lived ties keep some pieces together until the landing impulse separates them. Small chips inherit energy from the impact and can hit the ground and rubble. Their mass stays with the parent pieces.
- **Excavator.** KineFX carries the hierarchy. The Houdini APEX rig solves the linkage, ram endpoints and hose guides. The browser reproduces those relationships without a running Houdini session.
- **Materials and atmosphere.** Scanned surfaces, varying roughness, chipped edges, site reflections and localized dust help show which surfaces are exposed. Post-processing stays out of the camera labels and depth pass.
- **Playback.** Workers prepare building geometry before play. The crane and lots share one WebAssembly allocation. The truck scanners use a compiled C++ triangle test. Nearby soil particles can share a grid lookup. The renderer streams changed crack geometry, skips unrelated material calculations and staggers reflection work. Contact and sensor paths run once under the loading screen. The automated tour reuses the chosen wall material on the earthmoving site.

## Measure playback

Choose one test at a time. Use a foreground desktop tab, keep the window size fixed and leave the controls alone until the result appears. These are live tests. Press **Escape** to leave early.

| Test | Workload |
| --- | --- |
| [Playground](https://sushilgr.github.io/earthworks/?play=1&benchmark=1) | 28 seconds of machine and terrain interaction |
| [Three-building collapse](https://sushilgr.github.io/earthworks/?pile=1&seed=1729&benchmark=1) | 15 seconds of repeated, simultaneous test contacts on three lots in a 16-building block |
| [Physical AI Lab](https://sushilgr.github.io/earthworks/?showcase=1&benchmark=1) | A crew contract with two surveys, loading and a blade pass, about 70 seconds |

**Save measurements** downloads JSON. The FPS number counts distinct solved poses submitted per wall-clock second. The interval uses the browser animation timestamp of each such frame. The 99th percentile means 99% of intervals were at or below that duration. Check the **longest interval** and **gaps over 34 ms** as well. A steady 60 FPS leaves about 16.7 ms per frame.

The report also contains `submission_ms`, measured between CPU returns from WebGPU submission. Browser timestamps and CPU submission times can differ. Neither is a measurement of physical display scan-out. The benchmark excludes initial downloads and loading. Discard results with `hidden: true`. The browser, display refresh, power settings and other applications affect timing.

## Release measurements

We ran these tests in a foreground Chrome tab on an Apple M3 Pro with the Balanced setting and 4× MSAA. Playground and the collapse rendered at 1859 × 904. The Lab rendered at 1800 × 933. Each test ran from a fresh page load.

| Test | Runs | Poses submitted | Average FPS | Worst p99 | Longest interval | Over 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Playground | 3 | 5,040 | 60.01 | 17.7 ms | 25.1 ms | 0 |
| Three-building collapse | 3 | 2,700 | 60.03 | 17.7 ms | 26.0 ms | 0 |
| Physical AI Lab | 2 | 8,341 | 60.00 | 17.7 ms | 41.4 ms | 1 |

Average FPS divides total submitted poses by total elapsed time. Worst p99 is the largest per-run 99th percentile. Short tests can report just over 60 FPS because the first pose is submitted immediately. Each Lab run completed 348 camera frames and 348 scans on each truck, with no dropped exposures.

Occasional late frames remain. The CPU submission clock recorded 6 intervals above 34 ms, with a maximum of 58.8 ms. These tests describe this setup and workload. The 60 FPS target is not a guarantee on other devices or during longer sessions.

## Integrity checks

- The three-building case released 2,647 rigid bodies. Peak WebAssembly linear memory for the crane and buildings fell from 378.5 MiB in the previous development build to 134.2 MiB with the shared allocation. These figures exclude the GPU, terrain module, range workers and browser heap. Updating only changed regions reduced the transfer of crack geometry to the GPU from an estimated 1.87 GB to 108 MB for this sequence.
- Six fixed-input scenarios matched the pre-optimization physics across 4,680 poses. The checks covered dynamic bodies, chips, events, terrain and periodically sampled mesh data. This compares two versions of the revised solver, distinct from the film’s original-alpha comparison.
- The new range kernel matched 516,590 roof returns and 43,909 proximity returns over 96 paired scans, including XYZ positions, range, intensity and identifiers. Half the tests forced the comparison scanner to load without the compiled module. The benchmark JSON reports `nativeScans`, `meanMs` and `maxMs` for each truck.
- The optimized two-machine soil solver reproduced the reference state over 1,700 updates. The CPU, GPU and delayed-readback terrain paths agreed across a separate 1,840 poses. The reference camera checks and limitations are described in [Inside Earthworks](DESIGN.md).

In ten replays, the crew used the same two recorded surveys with different processing delays. All ten finished both jobs without operator intervention. The excavator loaded 166.52 kg and the dozer cleared 117.77 kg in each run. A separate replay matched the first 1,350 machine states from the live run. This checks repeatability on one site. It does not measure generalization to new sites.

The ground model, machine response and material strengths are approximations for interaction. The film and replay tests do not validate structural safety or real-world autonomous operation. See [asset and measurement references](CREDITS.md).

[Controls and troubleshooting](PLAY.md) · [Hosting](HOSTING.md) · [Project overview](../README.md)
