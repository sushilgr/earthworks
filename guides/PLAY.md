# Play Earthworks

For live play, use a desktop keyboard and pointer with a current WebGPU-capable browser such as Chrome. **Watch trailer** and **Sensor explorer** work without WebGPU.

Under **Playground**, choose **Guided tour** and **Start tour**. Watch a wall fail, then follow a bucketful of soil across a second site. Choose **Take control** or **Play this site**, then press **Space** to resume.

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

- **Save** stores shifts in this browser on the hosted site. Clearing site data removes them.
- In **Sensors**, select **Start sensors**, run the simulation, then **Stop sensors** and **Save clip**.
- For recorded data, open **Sensor explorer**. Select **Survey 01**, enable **Predicted rubble** and choose **Mask errors**. Pin a pixel by clicking it. Drag the LiDAR view to orbit. [How to read the results](DESIGN.md)

## Troubleshooting

- **No GPU adapter** — Check graphics acceleration and restart the browser.
- **Low frame rate** — In **Light & sensors**, set **Render budget** to **Light** and apply.
- **Crew waiting** — Check the job card for blocked access or an unreachable pile. An empty mask can also mean missed rubble.
