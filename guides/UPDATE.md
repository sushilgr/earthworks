# Soil and impact update

[Watch Soil & Impact · 40s](https://sushilgr.github.io/earthworks/cinematic.html) · [Compare two builds · 30s](https://sushilgr.github.io/earthworks/update.html#compare) · [Try the brick wall](https://sushilgr.github.io/earthworks/?tour=1&wall=brick) · [Try concrete](https://sushilgr.github.io/earthworks/?tour=1&wall=concrete)

## The captioned film

[Soil & Impact](https://sushilgr.github.io/earthworks/cinematic.html) follows the crane, excavator and dozer on one site. The machines leave their changes behind. Look for the remains of the wall behind the excavator and follow the dirt from the bucket to the blade.

| Scene | What changed |
| --- | --- |
| [00:00 · Impact](https://sushilgr.github.io/earthworks/cinematic.html#impact) | Cracks branch from the point of contact. Houdini supplied 32 small chip shapes. The C++ solver determines which bonds break, how much energy is available and where chips can fly. |
| [00:04.3 · Collapse](https://sushilgr.github.io/earthworks/cinematic.html#collapse) | The load on the surviving supports changes after the ball swings away. The next failure can start above the original strike. |
| [00:09.5 · Landing](https://sushilgr.github.io/earthworks/cinematic.html#landing) | Some pieces stay connected through the fall. The impact on landing can separate them. Dust follows the moving debris. |
| [00:14 · Rigging](https://sushilgr.github.io/earthworks/cinematic.html#rigging) | KineFX defines the joint hierarchy. The Houdini APEX rig solves the four-bar linkage, cylinder endpoints and hose guides. Watch the four lines flex as light moves over the exposed steel. |
| [00:16.8 · Bucket](https://sushilgr.github.io/earthworks/cinematic.html#bucket) | Dirt enters at the cutting edge and moves deeper into the bowl as the bucket curls. The simulated load peaks at 1,500 kg in this take. |
| [00:23 · Pour](https://sushilgr.github.io/earthworks/cinematic.html#pour) | Clumps break into smaller streams. Grains scatter on landing and move down the new slope. |
| [00:27.3 · Blade](https://sushilgr.github.io/earthworks/cinematic.html#blade) | The dozer pushes the excavator’s pile. Soil climbs the curved blade, rolls forward and changes the resistance at the cutting edge. |
| [00:31.9 · Spill](https://sushilgr.github.io/earthworks/cinematic.html#spill) | Soil escapes around the ends of the blade. The central bank settles between two low ridges as the machine reverses. |

The film is a 40-second offline render of the WebGPU simulation. The camera follows the simulated machines. Multiple samples per frame soften reflections, shadows and focus. Selected shots use motion blur and slow motion, with the first contact at quarter speed. The closing shot changes the sun angle over the same site. The 4K camera frames were downsampled for a silent 1920 × 1080 film with 2,400 distinct frames. [Measure live playback](#measure-playback) to check interactive performance on your hardware.

English captions travel with the [MP4](https://sushilgr.github.io/earthworks/cinematic.mp4). The [player](https://sushilgr.github.io/earthworks/cinematic.html) also has a transcript and timed text in [SRT](https://sushilgr.github.io/earthworks/cinematic.en.srt) and [WebVTT](https://sushilgr.github.io/earthworks/cinematic.en.vtt). Select a chapter and copy the address to share that moment.

## The 30-second comparison

The [comparison film](https://sushilgr.github.io/earthworks/update.html) keeps the earlier split screen and its original chapter links.

### What to look for

| Film time | Detail |
| --- | --- |
| [00:00](https://sushilgr.github.io/earthworks/update.html#impact) | Look above the point of contact. Fine cracks spread into the brickwork and chips leave the surface. |
| [00:03](https://sushilgr.github.io/earthworks/update.html#compare) | Two builds run the same crane inputs against the same three-storey wall configuration. The counts track released rigid pieces. |
| [00:08](https://sushilgr.github.io/earthworks/update.html#collapse) | Loss of support lets upper sections fall. Some groups break apart on landing. |
| [00:13](https://sushilgr.github.io/earthworks/update.html#rigging) | Hoses follow the boom joint as the arm extends. |
| [00:16](https://sushilgr.github.io/earthworks/update.html#soil) | Dirt enters over the teeth and settles into the base as the bucket curls. At 00:18.6 the operator tips the bucket. |
| [00:20](https://sushilgr.github.io/earthworks/update.html#settle) | Follow the falling streams to the ground. Fine grains scatter and slide down the pile. |
| [00:22](https://sushilgr.github.io/earthworks/update.html#materials) | Soil rolls up the steel and spills at the near corner. At 00:25 the blade lifts and the pile settles. |
| [00:26.6](https://sushilgr.github.io/earthworks/update.html#light) | Low sunlight catches the dust stirred by the collapse. |

## How the comparison and trailer were captured

The [30-second film](https://sushilgr.github.io/earthworks/update.html) contains 1,800 frames. The [one-minute trailer](https://sushilgr.github.io/earthworks/trailer.html) contains 3,600. Both use the [public WebGPU build](https://github.com/sushilgr/earthworks/tree/79314a8bb9f0d5bb23e4a23d08f704e3d0e74d72) and play silently at 1920 × 1080, 60 FPS. Each frame comes from a separately rendered simulation state. At normal speed the simulation advances four 240 Hz ticks between pictures. Half-speed close-ups use two ticks per picture. The camera and encoder can take longer than the simulated action. [Measure the interactive tour](#measure-playback) to check live performance.

The split screen pairs [the first public alpha](https://github.com/sushilgr/earthworks/tree/1ac3bd752485c2d43642875bf901f66adce36030) with the current build. Both use seed 1729, the same lot, three-story brick wall, camera, crane inputs and simulation times. At 6.6 simulated seconds, the original has released **113 rigid pieces** and the update **130**. Both counts exclude small chips. The half-speed comparison evaluates contact every two ticks. This changes the result relative to the previous film and the four-tick live tour. Fragment shape and solver behavior also differ between builds. A piece count alone cannot establish physical accuracy.

In the trailer, the [site planner](https://sushilgr.github.io/earthworks/trailer.html#design) changes the quarry depth, neighborhood and facade. The [terrain brush](https://sushilgr.github.io/earthworks/trailer.html#terrain) is a separate demonstration. The bucket and blade shots replay the same earthmoving sequence. The dozer pushes the soil that left the bucket.

At [00:42.6](https://sushilgr.github.io/earthworks/trailer.html#sensors), the point cloud uses the camera’s RGB, optical depth and calibration. The four views that follow show the camera, depth, reference classes and an independent 360° roof scan from truck 01. The cyan overlay above left comes from the RGB-D rubble model. Compare it with the simulator’s labels below. All 384 sensor exposures were taken individually at matching camera and roof scan ticks. The film’s frame rate does not measure live sensor throughput.

## Granular soil

The [18-second comparison](https://sushilgr.github.io/earthworks/soil.html) pairs 540 frames by camera, controls and simulation tick. The left side shows the [earlier excavator](https://github.com/sushilgr/earthworks/tree/ca562979d5bd57e829448f78c41ef65078f4a407) for nine seconds and then the [previous bulldozer](https://github.com/sushilgr/earthworks/tree/ed720f59f49482e557c4a24ef2ead333b2804c46). The right side shows the current release. The scoop, pour and landing play at half speed.

| Blade chapter | What to watch |
| --- | --- |
| [00:09 · Push](https://sushilgr.github.io/earthworks/soil.html#blade) | The cutting edge meets the excavator’s pile at full speed. |
| [00:10.2 · Roll](https://sushilgr.github.io/earthworks/soil.html#roll) | At half speed, grains climb the curved steel and turn over the crest. |
| [00:12.6 · Side spill](https://sushilgr.github.io/earthworks/soil.html#corner) | A close-up follows the stream around the near edge. |
| [00:15.4 · Pile](https://sushilgr.github.io/earthworks/soil.html#pile) | At full speed, the blade lifts and backs away. A bank and two smaller side ridges remain. |

[Try this push](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick) or [take over at the start](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick&paused=1). The direct link replays the preceding dig and pour during loading. It enters the 22-second sequence at the first blade camera.

The old bucket filled by scaling a fixed mesh from the back. Now C++ tracks 17 strips across the cutting edge, with 25 samples along each strip. Each strip gets its share of the actual cut. The incoming wedge starts at the teeth, moves along the curved liner and settles under gravity as the bucket rolls back. Side plates slow the edges of the pour, so the middle can empty first.

The soil solver records discharged mass in parcels. The visible cascade follows that flow with fine grains and small clumps. Those clumps can split as they leave the lip or hit the ground. At 120 Hz, the secondary simulation tests contact with the moving tools and terrain triangles. Friction slows the grains as they slide. Wet soil stays together longer and raises less dust. Wind moves the dust away from the landing.

These details represent soil already in the mass balance. They add no extra payload or resistance. The browser draws up to nine small grains from each tracked sample and reduces that count as the grains settle. The model approximates granular flow. It has no calibration for real grain-size distributions, moisture response or airborne particulate concentrations.

## Blade measurements

The 22-second route moved 5.49 m³ of terrain, with cut and fill equal to four decimal places. The moving layer on the blade peaked at 554 kg. The whole wedge peaked at 4.52 tonnes and blade resistance reached 49.7 kN. These are separate peaks. The layer is part of the wedge.

In a separate test the dozer cut through a symmetric bank and backed clear. We measured the volume added outside the blade width on either side. Lowering one end by tilting the blade about 5.8° changed where the dirt settled.

| Blade setting | Left ridge | Right ridge |
| --- | ---: | ---: |
| Level | 1.18 m³ | 1.19 m³ |
| Left end down | 1.79 m³ | 0.61 m³ |
| Right end down | 0.61 m³ | 1.79 m³ |

The rested surface stayed unchanged through the final second. The test also covered wet and dry soil, a parked machine, a raised blade and a repeated level pass. The left and right indicators in the live tour record cumulative mass flowing off the rolling layer. A grain can cross the blade more than once. Use the final terrain for volume comparisons.

- Across seven sites, 9,240 paired updates matched between the instrumented and release solvers for terrain, particles, the blade surface and loose grains. The largest mass error was below one millionth of a kilogram. The native Unreal excavator and dozer checks passed with CPU soil.
- In the [blade release](https://github.com/sushilgr/earthworks/tree/613830b1af12c3578e9692165d9281efeda2a65e), the CPU, WebGPU and deliberately delayed GPU paths agreed across 1,840 poses, including 50 readback timeouts. Late results never replaced the accepted terrain.
- In that release, all 65,950 soil pixels in 13 camera checks had positive, finite depth. Hiding the moving blade surface changed 15,759 depth samples. Hiding dust changed no depths or labels. The JavaScript and compiled ray solvers agreed on 139,100 test rays from 20 camera positions. The ray test uses the camera location to check the contact region. The live truck scanners have separate roof origins.

These checks measure consistency in simulation. Real soil, blade loads and sensor accuracy still need field validation.

## Soil contact

The following contact measurements describe the [earlier terrain release](https://github.com/sushilgr/earthworks/tree/72860396031b654d5afd0a40f82df80fab4db39d).

In the [earlier impact build](https://github.com/sushilgr/earthworks/tree/9564a88977e6d45fe9eb51b0579365a9dd2dc9bc), a full bucket sent excess dirt to one spot on each side. New material could land on top of material that was still moving. This produced two pointed peaks near the steel.

The bucket now distributes overflow along the length of the cut. Loose soil spreads into available space beside the tool. As the dozer advances, the top layer rolls down the mound and out toward the corners of the blade. The ground can still form a steep face against the steel.

We repeated the same 22-second sequence on seven terrain configurations. Each run sampled the ground 60 times per second. To measure isolated spikes, we compared each interior grid point with the highest of its four immediate neighbors, 14 cm away. The table gives the largest positive difference across the demo site during each action.

| Action | Previous build | Earlier terrain release |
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

[Run the timed tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&timing=1) for all three machines. Choose **Start tour** and leave the tab visible at normal speed. You can also start at the [excavator](https://sushilgr.github.io/earthworks/?tour=soil&wall=brick&timing=1) or the [bulldozer](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick&timing=1). The optional panel appears after the last frame. It runs locally and sends no measurements to a server.

- **FPS** counts distinct simulated poses handed to the canvas per second. A repeated view earns no extra frame.
- **P99** and **Max** show the 99th percentile and longest intervals in milliseconds, using browser animation timestamps. A steady 60 FPS averages 16.67 ms between poses.
- **Skipped** counts intermediate poses omitted during catch-up. The four physics steps per normal pose still run. A delayed frame can be visible even if every pose was submitted.

With **Buffered canvas**, a worker presents the rendered poses in order. The table uses the worker’s animation timestamps. The **longest canvas transfer gap** measures the elapsed time between returns from consecutive bitmap transfers. A short queue adds about eight frames of delay to the guided camera. **Take control** clears it. You can [compare the direct canvas](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&timing=1&buffer=0) without the queue.

The **longest gap between submissions** uses a clock sampled when the drawing code returns. It measures real elapsed time between CPU submissions across all the machines in that run. A browser can dispatch an animation callback late, so this gap can be longer than the interval in the table.

Loading, the camera change between sites and the hidden excavator run that prepares the direct blade start are excluded. Pausing, switching tabs or entering slow motion interrupts the measurement. Choose **Replay** for a new run. These timings describe browser frame delivery. The display compositor and monitor can still affect what you see.

### Ten consecutive tours

We ran the brick tour ten times in one foreground Chrome tab on an Apple M3 Pro on AC power. Balanced quality rendered at 1800 × 933. A short frame queue fed the display canvas. The Web Audio graph ran with a silent output. The test covered 340 seconds of action and counted **20,420 of 20,420** possible poses, including the opening views.

| Machine | Active time | FPS | P99 | Longest interval | Longest transfer gap | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Crane | 120.0 s | 60.00 | 18.3 ms | 18.7 ms | 25.0 ms | 0 |
| Excavator | 127.0 s | 60.00 | 18.4 ms | 18.7 ms | 25.3 ms | 0 |
| Bulldozer | 93.0 s | 60.00 | 18.4 ms | 18.7 ms | 25.1 ms | 0 |

Across 20,400 intervals, the animation clock recorded 0 gaps over 33.3 ms and the transfer clock recorded 0. There were 2 transfer gaps over 25 ms. Within individual machine segments, the slowest 60 consecutive intervals averaged 59.87 FPS on the animation clock and 59.43 FPS on the transfer clock. These results measure browser delivery and exclude physical display scan-out.

The longest gap between main-thread submissions was 103.0 ms. The median time from sending a completed image to handing it to the display canvas was 131.1 ms. That delay gives the worker some reserve if the main thread stalls. Longer stalls and a busy display thread can still cause hitches.

Each pass released 858 main fragments, placed 1,480.57 kg of soil and recorded 5.494 m³ each of cut and fill. These measurements cover this machine, display and workload. Other power settings, display refresh rates, background activity and more demanding scenes can change the result.

To check whether the new deadlines changed the soil, we compared CPU, WebGPU and delayed GPU updates across 1,840 poses. The terrain, grains, blade, bucket load and joints matched even when 13 GPU readbacks missed their deadline. At 13 camera positions the counts of visible soil pixels and the depth checks matched the reference. Dust stayed out of the sensor data.

### Limits under load

To test consecutive delays, we blocked the main thread for 72 ms and 48 ms on successive updates in each machine’s segment. We added one more 48 ms pause during each blade pass. Across three stress tours the worker delivered 6,126 of 6,126 poses. The longest main-thread submission gap was 91.5 ms. The longest canvas transfer gap was 25.1 ms.

In a separate check, the [previous build](https://github.com/sushilgr/earthworks/tree/e7ba11c6838d398ccc032fbb2935a5626978beff) hit a 133.4 ms gap on the standalone earthmoving route during packaging and regression tests. An isolated public run also showed an 83.4 ms gap. These delays prompted us to increase the reserve and change how the tour catches up after consecutive stalls.

Four earthmoving passes on this build had a longest canvas interval of 18.7 ms, a longest transfer gap of 25.9 ms and 0 skipped poses. Three [blade-only passes](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick&timing=1) delivered all 1,581 poses at 60.00 FPS. Their longest transfer gap was 18.6 ms.

The buffer remains finite. Tests on a quiet machine cannot guarantee smooth delivery during unrelated heavy work.

### Additional benchmarks

Choose one test at a time. Use a foreground desktop tab, keep the window size fixed and leave the controls alone until the result appears. These are live tests. Press **Escape** to leave early.

| Test | Workload |
| --- | --- |
| [Playground](https://sushilgr.github.io/earthworks/?play=1&benchmark=1) | 28 seconds of machine and terrain interaction |
| [Three-building collapse](https://sushilgr.github.io/earthworks/?pile=1&seed=1729&benchmark=1) | 15 seconds of repeated, simultaneous test contacts on three lots in a 16-building block |
| [Physical AI Lab](https://sushilgr.github.io/earthworks/?showcase=1&benchmark=1) | A crew contract with two surveys, loading and a blade pass, about 70 seconds |

**Save measurements** downloads JSON. The FPS number counts distinct solved poses submitted per wall-clock second. The interval uses the browser animation timestamp of each such frame. The 99th percentile means 99% of intervals were at or below that duration. Check the **longest interval** and **gaps over 34 ms** as well. A steady 60 FPS leaves about 16.7 ms per frame.

The report also contains `submission_ms`, measured between CPU returns from WebGPU submission. Browser timestamps and CPU submission times can differ. Neither is a measurement of physical display scan-out. The benchmark excludes initial downloads and loading. Discard results with `hidden: true`. The browser, display refresh, power settings and other applications affect timing.

## Earlier bulldozer playback measurements

The following results describe the [previous bulldozer build](https://github.com/sushilgr/earthworks/tree/613830b1af12c3578e9692165d9281efeda2a65e).

We timed the 22-second earthmoving sequence on an Apple M3 Pro in Chrome on low battery. In a foreground tab, even a page with no simulation or rendering received 30.01 animation callbacks per second. The live tour averaged 30.00 distinct poses per second, with a 35.1 ms 99th percentile and a longest interval of 35.4 ms. The simulation continued at 240 fixed physics steps per second. The player changed render scale during the run and ended at 1555 × 806.

A separate test scheduled 1,320 poses at 60 Hz and tracked WebGPU queue completions, with up to two frames in flight. This measures how fast the browser can finish the work. The display can present fewer frames.

| Render size | Mean completions per second | 99th percentile interval | Longest interval |
| --- | ---: | ---: | ---: |
| 1800 × 940 | 59.97 | 40.2 ms | 49.2 ms |
| 1440 × 810 | 59.98 | 46.5 ms | 54.8 ms |

Completion callbacks sometimes arrived together after a long interval. Reducing resolution alone did little for those delays. Smooth 60 FPS remains a target. When checking playback, compare the same route at the same window size and power settings.

## Earlier excavator measurements

These bucket and sensor measurements describe the [previous excavator release](https://github.com/sushilgr/earthworks/tree/ed720f59f49482e557c4a24ef2ead333b2804c46).

With 300 kg held constant, curling the bucket moved the centre of the load about 34 cm back from the lip and 27 cm deeper into the bowl. We also tested the first bite at six starting angles. In each case at least 99% of the first 15 kg occupied the 21 cm closest to the edge. These distances describe the simulated bucket.

In the main pour, the largest clump diameter in the model fell from about 16.6 cm to 7 cm. The peak number of fine-grain groups rose from 1,532 to 6,537. We checked 9,240 updates on seven sites. The terrain heights and primary particle states matched the preceding soil build byte for byte, including the changes that keep soil from pinching around the tools. The CPU, WebGPU and deliberately delayed GPU paths agreed on the terrain, the bucket surface, grains and machine poses over 1,840 updates.

At 13 points in the tour, all 49,203 pixels labelled as loose soil had finite, positive depth. Removing the moving grains changed 22,932 depth samples. Removing the retained soil surface in a separate pass changed 22,810. Hiding dust changed no depth values or class labels. In another test, compiled and JavaScript ray traversal agreed on all 76,505 test rays. The roof scanner skips inactive machines and uses the bucket's solved surface. These checks establish internal consistency. Field measurements would be needed to establish real-world accuracy.

## Earlier excavator playback measurements

The test used foreground desktop Chrome on an Apple M3 Pro running on battery. Balanced quality rendered at 1800 × 933 with 4× MSAA. Timing covers distinct poses after loading. The 22-second earthmoving sequence reached a 1,500 kg peak load, placed 1,480.57 kg, and recorded 5.44 m³ each of cut and fill.

| Route | Poses | Average FPS | 99th percentile | Longest interval |
| --- | ---: | ---: | ---: | ---: |
| Direct earthmoving link, first test | 1,319 | 59.95 | 17.6 ms | 50.6 ms |
| Direct earthmoving link, isolated repeat | 1,320 | 60.00 | 17.6 ms | 17.7 ms |
| Skip to terrain | 1,320 | 60.00 | 17.7 ms | 25.4 ms |
| After brick demolition | 1,320 | 60.00 | 17.6 ms | 17.7 ms |
| After concrete demolition | 1,320 | 60.00 | 17.6 ms | 25.5 ms |

The brick and concrete strikes released 858 and 148 rigid pieces respectively by the end of the demolition sequence. Both runs averaged 60.00 FPS through the 720 demolition poses. The separate 28-second Playground test averaged 60.02 FPS and its longest interval was 25 ms.

The Lab crew completed both tasks. The first run averaged 59.98 FPS with a 66.6 ms interval during the strike. A repeat with frame tracing averaged 60.01 FPS and peaked at 25 ms. Each run recorded 346 camera samples and 346 scans per truck. The 99th percentile was 17.7 ms in both tests. The two isolated long frames did not repeat, but a sustained 60 FPS on every device remains a target.

## Earlier granular soil build

The [earlier build](https://github.com/sushilgr/earthworks/tree/ca562979d5bd57e829448f78c41ef65078f4a407) introduced clump breakup, wet soil and dust. Its original [measurement notes](https://github.com/sushilgr/earthworks/blob/ca562979d5bd57e829448f78c41ef65078f4a407/guides/UPDATE.md#granular-soil-measurements) include lower battery and rendering throughput tests.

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
