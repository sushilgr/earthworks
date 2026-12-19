# Soil and impact update

[Watch the 30-second film](https://sushilgr.github.io/earthworks/update.html) · [Try the brick wall](https://sushilgr.github.io/earthworks/?tour=1&wall=brick) · [Try concrete](https://sushilgr.github.io/earthworks/?tour=1&wall=concrete)

## What to look for

| Film time | Detail |
| --- | --- |
| [00:00](https://sushilgr.github.io/earthworks/update.html#impact) | Look above the point of contact. Fine cracks spread into the brickwork and chips leave the surface. |
| [00:03](https://sushilgr.github.io/earthworks/update.html#compare) | Two builds run the same crane inputs against the same three-storey wall configuration. The counts track released rigid pieces. |
| [00:08](https://sushilgr.github.io/earthworks/update.html#collapse) | Loss of support lets upper sections fall. Some groups break apart on landing. |
| [00:13](https://sushilgr.github.io/earthworks/update.html#rigging) | Hoses follow the boom joint as the arm extends. |
| [00:16](https://sushilgr.github.io/earthworks/update.html#soil) | Clumps split beside the bucket teeth. At 00:18.8 the bucket tips and dirt spills out in separate streams. |
| [00:20](https://sushilgr.github.io/earthworks/update.html#materials) | Follow the smaller grains rolling down the mound and the wisp of dust along the blade. |
| [00:24](https://sushilgr.github.io/earthworks/update.html#light) | Low sunlight catches the dust stirred by the collapse. |

The silent film uses 1080p WebGPU captures. The impact, comparison and excavator close-ups play at half speed. The remaining shots run at simulation speed. The movie is encoded at 30 FPS. Use the live player for timing.

The split screen compares [the first public alpha](https://github.com/sushilgr/earthworks/tree/1ac3bd752485c2d43642875bf901f66adce36030) with this update. Camera, seed 1729, lot, wall dimensions, material selection, control sequence and simulation times match. At 6.6 simulated seconds the two counters read **58** and **131**. The fine chips are separate. Both the solver and the shape of the fragments changed. The counts show how the wall broke apart, but they cannot establish physical accuracy on their own.

## Granular soil

The [10.8-second comparison](https://sushilgr.github.io/earthworks/soil.html) pairs the previous soil release on the left with the new one on the right. The camera, tool motion and simulation times match throughout. Select [Scoop](https://sushilgr.github.io/earthworks/soil.html#scoop), [Spill](https://sushilgr.github.io/earthworks/soil.html#spill) or [Blade](https://sushilgr.github.io/earthworks/soil.html#blade) to replay a moment. [Try the live demo](https://sushilgr.github.io/earthworks/?tour=soil&wall=brick) to see all three at full speed.

Follow the edge of the bucket as it fills. Clumps peel away where the cutting edge displaces soil. Their initial speed depends on how the tool is moving. Some land intact and roll. Others break into smaller pieces when they strike the ground or the steel. At the dozer, the flow follows the width of the cut. Fine grains spill around the blade corners.

The C++ solver moves the clumps at 120 Hz. It tests contact against the moving tools and the same triangles used to draw the terrain. A split divides the parent’s volume and momentum between the pieces. Wetter soil holds together longer and raises less dust. Wind carries the fine dust a short distance before it fades.

These particles trace soil already accounted for in the ground, moving material and bucket. They add no extra payload or resistance. The renderer reuses a fixed number of slots and draws simpler shapes for smaller pieces. Dust opacity is an artistic approximation. This model has no calibration for airborne particulate concentration.

## Soil contact

In the [earlier impact build](https://github.com/sushilgr/earthworks/tree/9564a88977e6d45fe9eb51b0579365a9dd2dc9bc), a full bucket sent excess dirt to one spot on each side. New material could land on top of material that was still moving. This produced two pointed peaks near the steel.

The bucket now distributes overflow along the length of the cut. Loose soil spreads into available space beside the tool. As the dozer advances, the top layer rolls down the mound and out toward the corners of the blade. The ground can still form a steep face against the steel.

We repeated the same 22-second sequence on seven terrain configurations. Each run sampled the ground 60 times per second. To measure isolated spikes, we compared each interior grid point with the highest of its four immediate neighbors, 14 cm away. The table gives the largest positive difference across the demo site during each action.

| Action | Previous build | Current build |
| --- | ---: | ---: |
| Scoop | 20.8 cm | 2.2 cm |
| Empty the bucket | 5.9 cm | 2.4 cm |
| Push with the blade | 9.0 cm | 2.3 cm |

The bucket reached 1,500 kg in both demo runs. The updated demo recorded 5.44 m³ each of cut and fill. All seven sites showed smaller isolated peaks during scooping and pushing. This check measures local shape. It does not measure absolute pile height or validate soil properties against a real excavation.

Open the [live tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick) and select **Skip to terrain**. Use **X** for slow motion or **T** to take control. To replay a saved shift from the impact update, choose **Resume earlier shift** in the main menu. Those saves stay in separate slots and load the earlier solver.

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

## Granular soil measurements

We replayed 9,240 updates across seven sites. The height grids and primary particle streams matched the [previous soil release](https://github.com/sushilgr/earthworks/tree/72860396031b654d5afd0a40f82df80fab4db39d) byte for byte. The new detail left the bucket load, cut, fill and isolated peak heights unchanged. A separate 1,840-pose comparison of CPU, WebGPU and delayed WebGPU results found no differences in the ground, joints or particle data, including the new clumps, grains and dust. The native Unreal excavator and dozer passed headless tests with CPU soil.

We also tested the optical sensors at ten points through the scoop, spill and blade pass. Turning the new particles on brought 15,884 depth samples closer to the camera or filled previously empty pixels. All 23,362 visible soil-clod pixels had positive, finite depth. Toggling the new dust changed no depth values or class labels.

**Live playback.** We used Chrome in the foreground on a plugged-in Apple M3 Pro at 1800 × 933, Balanced quality and 4× MSAA. We measured distinct poses from the first through the last earthmoving frame, excluding loading and the site transition.

| Entry | Poses | Average FPS | 99th percentile | Longest interval |
| --- | ---: | ---: | ---: | ---: |
| Direct earthmoving link | 1,320 | 60.00 | 17.6 ms | 17.7 ms |
| Skip to terrain | 1,320 | 60.00 | 17.7 ms | 17.7 ms |
| After brick demolition | 1,320 | 60.00 | 17.7 ms | 17.8 ms |
| After concrete demolition | 1,320 | 60.00 | 17.7 ms | 17.8 ms |

Outside the tour, the 28-second Playground test averaged 59.96 FPS at 1859 × 904. The Lab averaged 60.01 FPS at 1800 × 933 and completed both jobs. It captured all 346 requested camera samples and 346 roof scans from each truck. Both tests recorded a longest animation interval of 33.4 ms. The longest CPU submission intervals were 35.2 ms in Playground and 38.3 ms in the Lab.

The same machine on low battery averaged **30.23 FPS** at 1800 × 933. The median animation interval was 33.3 ms and the longest was 34.4 ms. The simulation still completed the 22-second sequence in real time. Try the [lighter render setting](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&quality=light) on a slower GPU. It leaves the physics settings unchanged.

**Rendering workload on battery.** A separate test scheduled the same 1,320 poses at 60 Hz independently of browser animation callbacks. It allowed up to two frames in flight and timed WebGPU completion callbacks. These rates measure simulation and rendering throughput. The display can run at a different rate.

| Render size | Completed frames per second | Median interval | 99th percentile | Longest interval |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 810 | 59.94 | 16.6 ms | 26.6 ms | 32.2 ms |
| 1800 × 998 | 57.75 | 16.9 ms | 26.8 ms | 29.3 ms |

## Previous soil build measurements

The following results were recorded [before the granular update](https://github.com/sushilgr/earthworks/tree/72860396031b654d5afd0a40f82df80fab4db39d). Power and display conditions differed between tests.

We used a foreground Chrome tab on an Apple M3 Pro at 1800 × 933, Balanced quality and 4× MSAA. The guided tour row covers the 22 seconds of earthmoving after the brick and concrete demolitions. The clock starts at the first distinct pose and stops at the last, excluding the site change. Both tours used the same seed and controls.

| Test | Runs | Poses submitted | Average FPS | Worst p99 | Longest interval | Over 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tour, earthmoving | 2 | 2,640 | 60.00 | 17.7 ms | 17.8 ms | 0 |
| Playground | 1 | 1,680 | 60.02 | 17.7 ms | 25.8 ms | 0 |
| Three-building collapse | 1 | 900 | 60.04 | 17.6 ms | 25.6 ms | 0 |
| Physical AI Lab | 2 | 8,262 | 59.79 | 17.7 ms | 33.6 ms | 0 |

The Lab completed both jobs in each run. Individual averages ranged from 59.57 to 60.01 FPS. All 692 requested camera samples had paired LiDAR scans from both trucks. Across the three built-in benchmarks, CPU submission intervals exceeded 34 ms 11 times, with a maximum of 40.3 ms. An earlier development run also recorded a 150 ms animation interval. The longest animation interval in the release benchmarks was 33.6 ms. Results depend on the browser, GPU, display and other activity.

A separate Lab run on battery at 20% had a median browser callback interval of 33.3 ms. It averaged 30.00 FPS, and dynamic resolution dropped to 1555 × 806. Both jobs and all 346 camera and paired LiDAR captures completed. That run used different power and display conditions and appears separately from the table.

The CPU, GPU and deliberately delayed GPU tests produced matching soil, particle and joint values across 1,840 poses. We also checked 9,240 paired terrain updates on seven sites against the two browser binaries and verified the mass balance. The native Unreal test yard passed its excavator and dozer checks using CPU soil.

## Previous impact build measurements

The following benchmarks and integrity checks describe the [previous impact release](https://github.com/sushilgr/earthworks/tree/9564a88977e6d45fe9eb51b0579365a9dd2dc9bc).

We ran these tests in a foreground Chrome tab on an Apple M3 Pro with the Balanced setting and 4× MSAA. Playground and the collapse rendered at 1859 × 904. The Lab rendered at 1800 × 933. Each test ran from a fresh page load.

| Test | Runs | Poses submitted | Average FPS | Worst p99 | Longest interval | Over 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Playground | 3 | 5,040 | 60.01 | 17.7 ms | 25.1 ms | 0 |
| Three-building collapse | 3 | 2,700 | 60.03 | 17.7 ms | 26.0 ms | 0 |
| Physical AI Lab | 2 | 8,341 | 60.00 | 17.7 ms | 41.4 ms | 1 |

Average FPS divides total submitted poses by total elapsed time. Worst p99 is the largest per-run 99th percentile. Short tests can report just over 60 FPS because the first pose is submitted immediately. Each Lab run completed 348 camera frames and 348 scans on each truck, with no dropped exposures.

Occasional late frames remain. The CPU submission clock recorded 6 intervals above 34 ms, with a maximum of 58.8 ms. These tests describe this setup and workload. The 60 FPS target is not a guarantee on other devices or during longer sessions.

### Previous integrity checks

- The three-building case released 2,647 rigid bodies. Peak WebAssembly linear memory for the crane and buildings fell from 378.5 MiB in the previous development build to 134.2 MiB with the shared allocation. These figures exclude the GPU, terrain module, range workers and browser heap. Updating only changed regions reduced the transfer of crack geometry to the GPU from an estimated 1.87 GB to 108 MB for this sequence.
- Six fixed-input scenarios matched the pre-optimization physics across 4,680 poses. The checks covered dynamic bodies, chips, events, terrain and periodically sampled mesh data. This compares two versions of the revised solver, distinct from the film’s original-alpha comparison.
- The new range kernel matched 516,590 roof returns and 43,909 proximity returns over 96 paired scans, including XYZ positions, range, intensity and identifiers. Half the tests forced the comparison scanner to load without the compiled module. The benchmark JSON reports `nativeScans`, `meanMs` and `maxMs` for each truck.
- The optimized two-machine soil solver reproduced the reference state over 1,700 updates. The CPU, GPU and delayed-readback terrain paths agreed across a separate 1,840 poses. The reference camera checks and limitations are described in [Inside Earthworks](DESIGN.md).

In ten replays, the crew used the same two recorded surveys with different processing delays. All ten finished both jobs without operator intervention. The excavator loaded 166.52 kg and the dozer cleared 117.77 kg in each run. A separate replay matched the first 1,350 machine states from the live run. This checks repeatability on one site. It does not measure generalization to new sites.

The ground model, machine response and material strengths are approximations for interaction. The film and replay tests do not validate structural safety or real-world autonomous operation. See [asset and measurement references](CREDITS.md).

[Controls and troubleshooting](PLAY.md) · [Hosting](HOSTING.md) · [Project overview](../README.md)
