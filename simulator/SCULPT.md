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

## Realistic hair versions (SCULPT-002, owner 2026-12-31)

The owner found the braids too thick, too even and too clean next to the photo skin. What the research
says makes textured hair (two-strand twists, locs, braids) read as real:

- Many thin twists, not a few thick ropes, each a little different in thickness, length and colour.
- No perfect lines: the strands' grooves come from the shape and shading, with a slight unevenness
  and an occasional kink or switchback; a smooth even spiral looks machine-made or like a doll
  (Kim and Darke's textured-hair research, reported by KQED).
- Frizz: fine fibres leave the twists and make a soft halo, most of all near the ends.
- Matte, dark brown rather than black, darker at the roots and drier and browner at the ends.

How each free tool gets there, and what the game uses:

- Blender: hair curves (Geometry Nodes, the Braid Hair Curves node, or add-ons like Braidify) for
  strand placement, rendered as strands in Cycles; games turn the curves into geometry or hair cards.
  Version **a** follows that path: a guide curve per twist, placed on the scalp, combed back and hung
  with gravity, turned into two sub-strands wound round each other, plus a halo of frizz cards.
- MakeHuman: hair is a proxy mesh of alpha-textured cards (its CC0 Hair 01 pack has braids but no
  twists or locs). Version **b** follows that path: each twist a pair of crossed cards textured with
  a drawn two-strand twist and frizzy edges (tools/sculpt/hairtex.py).
- Version **c** is a with thinner and more twists, more frizz and shorter ends, closest to the photo.

The owner's mix (12-31): rather than one kind, all three on one head, each twist drawn at random from
a, b and c so the texture varies from twist to twist, at about today's number of twists (`m1`, ~120),
double (`m2`, ~240) and triple (`m3`, ~360). Roots for the mix are spread over the scalp surface so any
density works; the denser heads use slightly lighter twists (4 sides, longer segments) for phones.

Owner's corrections (12-31, on all three mixes): more twists over the top, at the front and along the
hairline so no dark base shows; a mix of directions, some straight back and some back and to the sides;
top twists lie flatter and weave side to side across their neighbours as they run back, and back twists
sit closer to the head, so the back doesn't puff out. The hair versions use their own atlas
(king-atlas-colour-hair.jpg, tools/sculpt/rescalp.py): the scalp painted as dense dark-brown root hair
with a soft even hairline, and the old hairline's small triangles replaced with forehead skin.

Keeping the face (owner 01-01): the owner felt the face changed with the new hair. The hair atlas had
moved the hairline about 9 mm down and the mixes let twists hang over the temples and cheeks, which
narrowed the face. The hairline is back where the sculpt had it (soft, without the triangles) and the
mixes keep the temples and cheeks as open as the braids did.

Baked hairstyle (owner 12-31): the 3x look drew about a fifth slower, so `?hair=baked` bakes it into one
light hairstyle: three nested shells that follow the hair's own volume (outermost twists, the layer
under them, and the one under that, found by depth peeling), each carrying colour, cut-out and normal
maps baked from the twists themselves (tools/sculpt/bakehair.py). About 16,000 points instead of 78,000
and no see-through frizz to sort.

The owner picked the baked 3x hairstyle (`baked`) on 01-01; it is the fighter's hair. `?hair=` with `a`,
`b`, `c`, `m1`, `m2` or `m3` previews another version, and `?hair=braids` shows the earlier braids.
Built with tools/sculpt/hair2.py, hairtex.py and export_hair.py; bl_hair_preview.py renders a quick
Cycles check in Blender.
