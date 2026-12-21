# Play Earthworks

For live play, use a desktop keyboard and pointer with a current WebGPU-capable browser such as Chrome. **Soil & Impact · 40s**, **Watch trailer** and **Sensor explorer** work without WebGPU.

On the menu, choose [Soil & Impact · 40s](https://sushilgr.github.io/earthworks/cinematic.html) under **Playground**. The silent film has English captions built into the picture. Choose **Landing** to follow the falling wall, **Bucket** to watch the cut or **Spill** for the ridges at the blade. Each button gives you a link you can copy from the address bar. Open **English transcript** below the player to read the captions or save the timed text. **Compare builds** opens the earlier split screen.

Choose [Bulldozer pass](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick) to start just as the blade reaches loose fill. The excavator prepares the ground while the site loads. Press **I** to see the force, rolling mass and cumulative spill from each end of the rolling layer. The last two numbers count material that has crossed a corner, including any dirt pushed twice.

For a hands-on test, [start paused](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick&paused=1), choose **Take control** and press **Space**. Use **W** to advance and **K** to lower the blade a little. Tap **J** to lower the left end or **L** to lower the right. Lift with **I** and back out with **S**. Compare the heights of the two ridges. Hold **Shift** while adjusting tilt for a smaller input.

The [18-second comparison](https://sushilgr.github.io/earthworks/soil.html#blade) shows the [rolling surface](https://sushilgr.github.io/earthworks/soil.html#roll), [side spill](https://sushilgr.github.io/earthworks/soil.html#corner) and [final pile](https://sushilgr.github.io/earthworks/soil.html#pile).

The [earthmoving demo](https://sushilgr.github.io/earthworks/?tour=soil&wall=brick) opens on the excavator and runs for 22 seconds. It starts muted and pauses at the first frame if you prefer reduced motion. Press **Space** to pause or resume, **I** for live readings and **T** to take control. The [before and after film](https://sushilgr.github.io/earthworks/soil.html) also works without WebGPU. Choose [Pour](https://sushilgr.github.io/earthworks/soil.html#spill) to see the soil leave the bucket or [Settle](https://sushilgr.github.io/earthworks/soil.html#settle) to follow the last grains down the pile.

Under **Playground**, choose **Guided tour** and **Start tour**. Watch a wall fail, then follow a bucketful of soil across a second site. Choose **Skip to terrain** to start at the excavator. Press **X** to slow the motion. Follow the dirt spilling from the bucket, then look at the edges of the blade as it pushes the mound forward. Choose **Take control** or **Play this site**, then press **Space** to resume.

Choose **Mixed**, **Brick** or **Concrete** before you start the tour. You can change that choice after the last scene, then select **Replay tour**. Press **I** during the tour for impact energy, incidence angle and the number of cluster splits. Switch to **Earthmoving** for readings from the bucket and blade. **X** toggles slow motion. **I** returns to tool control after handoff.

The [impact film](https://sushilgr.github.io/earthworks/update.html) uses matching crane inputs in the original and updated alpha. Choose [Compare](https://sushilgr.github.io/earthworks/update.html#compare) to go straight to the split screen or [Rigging](https://sushilgr.github.io/earthworks/update.html#rigging) to inspect the linkage. Choosing a chapter updates the address so you can share it. **Try the brick wall** starts the same scenario in the live tour.

The [one-minute trailer](https://sushilgr.github.io/earthworks/trailer.html) moves from [Playground](https://sushilgr.github.io/earthworks/trailer.html#playground) to [Physical AI Lab](https://sushilgr.github.io/earthworks/trailer.html#lab). Both the trailer and impact film play silently at 1080p and 60 FPS. Those two films have optional English descriptions and a **Save MP4** link. The separate 18-second comparison covers earlier soil changes.

## Check frame timing

Use the [full tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&timing=1), [earthmoving](https://sushilgr.github.io/earthworks/?tour=soil&wall=brick&timing=1) or the [blade pass](https://sushilgr.github.io/earthworks/?tour=blade&wall=brick&timing=1). Start the full tour with **Start tour**. Keep that tab visible at normal speed and let the run finish. If the run is interrupted, use **Replay** for a fresh measurement.

The timing panel counts distinct poses sent to the canvas. **Buffered canvas** uses a short queue during the guided tour. **Take control** switches immediately to the direct canvas. Use the [direct tour](https://sushilgr.github.io/earthworks/?tour=1&wall=brick&timing=1&buffer=0) to compare both paths.

Lower **P99** and **Max** values mean more even delivery. At 60 FPS, frames are about 16.7 ms apart. **Skipped** counts intermediate poses the display loop missed while the physics caught up. Compare the same wall, window size, quality and power mode. See [playback measurements](UPDATE.md#measure-playback) for the test conditions.

## Playground

Select the crane with **3**. Hold **F** to draw the ball back and release to strike. Compare a short pull with a long one. Drag to orbit and scroll to zoom.

| Action | Keys |
| --- | --- |
| Excavator, bulldozer, crane | **1**, **2**, **3** |
| Drive and steer excavator or dozer | **W/S**, **A/D** |
| Excavator boom, stick, bucket | **I/K**, **J/L**, **U/O** |
| Blade height, tilt | **I/K**, **J/L** |
| Crane travel, rotation, hoist | **Arrow keys**, **U/O**, **W/S** |
| Select truck or open Haul setup | **8** |
| Block designer, terrain brush | **C**, **B** |
| Pause, cycle views, sound, help | **Space**, **V**, **Y**, **?** |

**Rebuild** affects one lot. **Generate block** resets the site. A layout link preserves design settings only. Free play loses terrain edits and moving objects when you leave.

## Physical AI Lab

Choose **Crew contract** for a guided delivery and blade pass. For live dispatch, choose **Enter the Lab**, enable **Auto dispatch**, then press **T** to strike. **Show mask** highlights predicted rubble. During jobs, **T** switches between manual and crew control.

- **Save** stores shifts in this browser on the hosted site. Clearing site data removes them. **Resume saved shift** loads a current shift. **Resume earlier soil shift** and **Resume impact shift** each open their original solver if the browser holds a matching save. Start a new session to use the updated ground interaction.
- In **Sensors**, select **Start sensors**, run the simulation, then **Stop sensors** and **Save clip**.
- For recorded data, open **Sensor explorer**. Select **Survey 01**, enable **Predicted rubble** and choose **Mask errors**. Pin a pixel by clicking it. Drag the LiDAR view to orbit. [How to read the results](DESIGN.md)

## Troubleshooting

- **No GPU adapter** — Check graphics acceleration and restart the browser.
- **Low frame rate** — In **Light & sensors**, set **Render budget** to **Light** and apply. Use the [performance tests](UPDATE.md#measure-playback) in the foreground and check the longest interval.
- **A page stops loading after an update** — Refresh the tab with a fresh copy of the site. Keep browser site data if you have saved shifts.
- **Video does not start** — Press the native play button. On a basic local server the first chapter jump may load the entire movie. **Save MP4** opens the same silent clip offline.
- **Crew waiting** — Check the job card for blocked access or an unreachable pile. An empty mask can also mean missed rubble.
