# Inside Earthworks

## From rig to simulation

The asset workflow uses Houdini for procedural geometry, KineFX for the excavator rig and OpenUSD for assembly and motion review. Joint pivots connect visible parts to the simulated arm.

The native Unreal Engine prototype uses C++ for machinery and contact. The browser runs compiled C++ physics in WebAssembly. JavaScript coordinates the site and fleet. WebGPU renders the scene and redistributes loose soil.

- **Demolition.** The ball transfers momentum on impact. Broken bonds release rigid pieces. Weakened supports can give way after the initial strike.
- **Earthmoving.** A material point method (MPM) model tracks moving soil near the tools. A persistent height grid stores cuts and fills. The blade can push soil the excavator dropped.
- **Timing.** Physics advances in 1/240-second steps. Rendering targets 60 frames per second. Hardware, scene complexity and sensor load affect playback.

## Following a sensor sample

The Lab pairs observations by simulation tick. **Save clip** exports up to 75 samples at 5 Hz in a binary `.fleet` file. **Export roof scan** saves a single point cloud as PLY.

| Channel | Interpretation |
| --- | --- |
| RGB | Scene color before display effects and interface graphics |
| Depth | Distance along the camera axis in metres. Zero means no surface. |
| Segmentation | Class and instance IDs from the renderer. Class 5 denotes loose masonry. |
| Roof LiDAR | Two independent truck scans, each with 360 directions and 16 elevation channels |

The [sensor replay](PLAY.md#physical-ai-lab) contains 72 selected samples from one simulated shift, with gaps in time. The ring projects a pinned pixel into the scene. A laser beam may miss that location.

## What the crew can infer

A trained classifier estimates rubble from RGB, depth and camera calibration. Dispatch combines predictions with geometry and available LiDAR evidence. It also uses simulator state to associate targets with fragments, check access and credit completed work.

Across 344 frames from four held-out simulated sites, predicted rubble had **43.9% intersection over union** with the renderer’s labels when pooling pixels. Individual sites ranged from 10.2% to 48.9%.

Soil behavior, vehicle response and material strength are approximations. Roof scans omit motion skew and multipath. Field accuracy and safe operation of real equipment remain unverified.
