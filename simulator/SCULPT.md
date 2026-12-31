# SCULPT-001 Your fighter sculpted from your photos (owner 2026-12-31)

- Ask: sculpt the owner's fighter from his photos with free tools, compare a version per tool, combine
  the best parts, and make it the player's default fighter.
- Versions: MakeHuman (only its CC0 sliders, fitted to the outline and face points), Blender (Laplacian
  Deform sculpt to the outline, including the loose shorts) and Combined (MakeHuman proportions and face,
  then the Blender sculpt). Combined is the one in the game, mixed as the owner picked: the MakeHuman face above the nose, the
  Blender version from the nose down with a fuller chin (MakeHuman chin targets at 1.2), and the Blender
  version's skull and braids, scaled and placed on the brow so the braids sit on the scalp as they do there. MetaHuman needs an Epic account and Unreal
  Engine 5.6+ on a PC with a graphics card, so it was not built here.
- Model: `public/models/king-sculpt/king-sculpt.glb`, same 17,062-point layout and 163 joints as Model A,
  bones at his proportions, 33 braids weighted to the head, coloured as twisted two-strand braids in warm browns from his photos (dark grooves, lighter strands and ends, each braid a slightly different shade; `haircolour.py`), with brown cornrows on the scalp. The rig uses the 'sculpt' profile (torso and
  limbs at the model's own lengths, the hand fix kept) in place of the 'likeness' stretch.
- Look: the turnaround views and the guard-sheet face projected onto the sculpt, baked into an atlas of
  11 rest-pose views (6 body, 5 head) with a depth atlas. `king-sculpt.ts` looks each pixel up by its
  rest position and normal and blends the views that see it. Gloves stay the game's own.
- `?noKing=1` shows the earlier likeness body for comparisons. If the sculpt fails to load, the owner
  falls back to that body.
- For the Unreal port: import king-sculpt.glb as a skeletal mesh; bake the atlas lookup into a normal UV
  texture (or port the shader as a material function).
