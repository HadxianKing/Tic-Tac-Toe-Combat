# Sculpt tool (SCULPT-001)

Builds the owner's fighter from his photos with free tools only. Nothing here runs in the game; it
produces `public/models/king-sculpt/` (the model, its photo atlas and depth atlas).

Inputs (not in the repo): the owner's turnaround sheet and guard sheet (`SCULPT_REFS`), MakeHuman's
data folder from commit a8bc2d54 (`MAKEHUMAN_DATA`, CC0 1.0: base mesh, 1,280 targets, default
skeleton), Blender 4.x on the path (GPL; its output is ours). Python: numpy, scipy, Pillow.

1. `posefit.py` poses Model A like each photo view (arms, legs, centring) by matching outlines.
2. `mhfit.py` then `headfit.py`: the MakeHuman version. 45 body sliders and 23 face sliders are
   solved so the outline (front, both sides, back) and the face points (eyes, nose, mouth) match.
   Bones come from MakeHuman's own joint rule, so the skeleton follows the new proportions.
3. `bvfit.py`: the Blender version. Each round reads how far the outline is off in every view, smooths
   those moves over the skin and has Blender's Laplacian Deform (plus Corrective Smooth) carry them
   over the whole body (`bl_laplace.py`, run headless). The head stays put.
4. `combo.py`: the combined version, the Blender sculpt run on the MakeHuman result. `combo2.py`: the
   owner's pick, MakeHuman face above the nose, the Blender version from the nose down (placed on the
   mouth so the photo's lips still line up) with a slightly fuller chin, and the Blender version's braids.
5. `sheet.py` `dress()`: hair volume, beard volume (where the photos are dark under the nose) and
   33 braids rebuilt from Model A's hair tubes (`hair.py`), coloured brown with highlights (`haircolour.py`).
6. `bake.py`: projects the photos onto the posed sculpt (`paint.py`, guard-sheet face fitted from
   7 face points) and bakes 11 orthographic views of the rest pose into a 2048 atlas plus depth.
7. `export_glb.py`: writes the GLB with the sculpted shape, new bone heads, braid weights on the head.

`make_sheet.py` renders the side-by-side comparison; `atlas_check.py` checks the atlas with a numpy
copy of the game's shader.
