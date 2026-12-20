# Inside Earthworks

## From rig to simulation

The asset workflow uses Houdini for procedural geometry, KineFX for the excavator hierarchy, APEX for the closed linkage and OpenUSD for motion review. Runtime transforms and a sampled hose guide reproduce the solved assembly. The browser does not require Houdini. Joint pivots connect visible parts to the simulated arm.

The native Unreal Engine prototype uses C++ for machinery and contact. The browser runs compiled C++ physics in WebAssembly. JavaScript coordinates the site and fleet. WebGPU renders the scene and redistributes loose soil.

- **Demolition.** The ball transfers momentum on impact. Broken bonds release rigid pieces. The fracture solver groups adjoining cells and weakens bedding joints. Cohesive ties can break on landing and support failure can continue after contact. Small chips follow a separate, bounded collision pass. The parent bodies carry their mass.
- **Earthmoving.** A material point method (MPM) model tracks moving soil near the tools. A persistent height grid stores cuts and fills. The blade can push soil the excavator dropped. The bucket sheds excess material along each side of the cut. A partly buried tool limits the space available for loose soil to spread. The blade moves the upper layer down the slope as it advances. The height grid represents one surface per location, so it cannot retain overhangs or resolve individual grains. [Soil checks](UPDATE.md#soil-contact)
- **Bulldozer.** A 28 × 8 grid carries part of each cut up the curved blade. Speed, contact depth and moisture affect how fast it climbs. The surface slope and blade tilt drive flow across the face. An open end releases material with lateral momentum. Lift or reverse to let the remaining mass fall back onto the bed. The work done raising that soil adds resistance. A 32 × 21 surface resolves the rolling layer inside the coarser terrain cells. Both surfaces share one mass balance.
- **Bucket load.** A 25 × 17 grid inside the rolled steel liner tracks the shape of the retained load. Each bite enters at the cutting edge. Adjacent strips exchange material under gravity as the bucket curls. During tipping, the centre can drain ahead of the shoulders. The grid represents the payload already counted by the solver.
- **Loose dirt.** The [secondary simulation](UPDATE.md#granular-soil) follows clumps and fine grains from the bucket and blade. The camera records their colour, depth and soil label (class 13). The roof LiDAR intersects the bucket surface, the rolling soil at the blade and the terrain. It omits the loose grains, fine texture relief and dust. Airborne dust appears only in the player view.
- **Timing.** Physics advances in 1/240-second steps, with secondary work at lower rates. Rendering targets 60 frames per second. Hardware, scene complexity and sensor load affect playback.

## Keeping the frame responsive

The crane and 16 lots share one WebAssembly allocation. Each lot keeps its own bodies, damage, contacts, site transform and render data. A swept spatial index narrows cross-building collisions before the solver tests the actual shard shapes. The GPU reuses unchanged fracture triangles and receives patches for new cracks.

Soil particles that occupy the same cell can reuse its 27 grid addresses for one substep. The solver still computes each particle’s weights, stress and momentum separately, in the original order. WebAssembly SIMD runs two vector components together. The color shaders for machinery, fracture surfaces and the street omit unrelated materials. The sensor pass retains the full material path.

The renderer submits each completed pose before advancing the next four 240 Hz physics ticks. On high-refresh screens, the clock combines short callback intervals before assigning time to a pose. This keeps small rounding errors from alternating between early and late frames. A moving average over pairs of callbacks smooths the transition as the refresh rate changes. On a fast display, spare refreshes can show intermediate poses after a late callback. The guided tour can spend up to 200 ms catching up after an unusually long delay. Taking control immediately returns to the shorter interactive schedule. Neither mode drops physics steps to improve the frame counter. In Balanced mode the renderer can reuse the shadow map for one additional step. Sensor exposures request fresh shadow depth.

During guided playback the renderer can hand completed frames to a dedicated worker. It starts with nine frames and displays one at a time on an OffscreenCanvas. Eight frames of reserve can absorb short consecutive delays in the main thread. The worker reports the displayed physics tick so the captions and instrument readings follow the image. The mix uses a matching audio delay and crossfades back to direct sound at handoff. Pausing, slowing down or taking control clears the queue. The Lab, manual operation and Light mode use the direct canvas. The player also falls back to direct rendering if the worker cannot start or falls too far behind. After a slowdown, the tour restores resolution in small increments under a scene fade.

Where available, a second WebGPU device handles the soil grid so that settling can run independently of the HDR render queue. Only integer grids cross that boundary. If that device is unavailable or lost, the renderer’s device can handle the next update. The live player allows up to 4 ms for a readback, up to 3 ms during a loaded push and less when the next frame is due. If the result is late, C++ applies the same integer update to the original input. The late result is discarded, and no second request reuses its buffer until it has been unmapped.

A replay starts from a private copy of the undeformed pad and rebuilds the bodies and contacts. The direct blade link solves the preceding excavator controls before revealing the first blade pose. Only the fixed grain shapes are cached. Local bed height, burial and exposure still change each frame.

[Playback measurements and limits](UPDATE.md#measure-playback)

## Following a sensor sample

Each truck has its own worker and sensor origin. A compact C++ ray kernel compiled to WebAssembly traverses the scene hierarchy and individual triangle meshes. The scanner retains the reference traversal as a fallback. Both use the same deformed ground, laser directions, material IDs and noise model. The camera runs a separate GPU pass.

The Lab pairs observations by simulation tick. The benchmark reports validated camera and dual-roof pairs in `lidar.matched` and the subset serialized for a clip in `lidar.recorded`. **Save clip** exports up to 75 samples at 5 Hz in a binary `.fleet` file. **Export roof scan** saves a single point cloud as PLY.

| Channel | Interpretation |
| --- | --- |
| RGB | Scene color before display effects and interface graphics |
| Depth | Distance along the camera axis in metres. Zero means no surface. |
| Segmentation | Class and instance IDs from the renderer. Class 5 denotes loose masonry. Class 14 labels visible chips separately. Only the larger fragments carry recoverable mass. |
| Roof LiDAR | Two independent truck scans, each with 360 directions and 16 elevation channels |

The [sensor replay](PLAY.md#physical-ai-lab) contains 72 selected samples from one simulated shift, with gaps in time. The ring projects a pinned pixel into the scene. A laser beam may miss that location.

## What the crew can infer

A trained classifier estimates rubble from RGB, depth and camera calibration. Dispatch combines predictions with geometry and available LiDAR evidence. It also uses simulator state to associate targets with fragments, check access and credit completed work.

In an earlier alpha evaluation across 344 frames from four held-out simulated sites, predicted rubble had **43.9% intersection over union** with the renderer’s labels when pooling pixels. Individual sites ranged from 10.2% to 48.9%.

The replay and perception scores predate the revised surfaces, fracture shapes and chip labels. The new build has separate geometry and synchronization checks. In seven simulated views, CPU rays agreed with rendered class and instance IDs for 82,539 of 82,650 selected pixels. Of those samples, 82,450 also agreed on depth within 5 mm. Sampling included every visible chip and loose masonry pixel, plus a subset of structure, crane and excavator pixels. Boundary disagreements remain. This measures internal consistency only. Perception on the new scenes still needs a new held-out evaluation.

The temporal curve for early brick-face damage uses a small-scale point-impact reference. Neither the curve nor the tour measurements establish real fracture forces or structural capacity. See [data credits](CREDITS.md).

Soil behavior, vehicle response and material strength are approximations. Roof scans omit motion skew and multipath. Field accuracy and safe operation of real equipment remain unverified.
