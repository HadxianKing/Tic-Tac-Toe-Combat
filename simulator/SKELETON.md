# Full humanoid skeleton (V15)

An optional body rig: the fighter's anatomical body follows one hierarchical
humanoid skeleton instead of being glued to the 17 rigid physics blocks.
Choose it in Fighter settings > Body rig (or `?rig=skeleton`); the Build 61
block rig stays the default. Code: `skeleton/`.

## What the skeleton has

105 driven joints built from the avatar's own 163-bone bind pose
(`skeleton/model-a-rest.json`, MakeHuman CC0 layout, shared by Model A base and
Hadxian):

| Region | Joints |
|---|---|
| Root | hips (free: any position and rotation, so flips, handstands and floor work are possible) |
| Spine | 5 (2 lumbar, 3 thoracic) |
| Neck and head | 3 neck, head, jaw, 2 eyes |
| Each arm | collarbone, shoulder blade, upper arm, upper-arm twist, forearm, forearm twist, wrist |
| Each hand | 4 metacarpals, 3 joints on each finger, 3 on the thumb |
| Each leg | hip bone, thigh, thigh twist, shin, shin twist, ankle |
| Each foot | 2 big-toe joints, 3 joints on each other toe |

Names follow the VRM 1.0 humanoid where one exists, so standard humanoid clips
map by name. Every other native bone (face, breast helpers) rides on its
nearest joint.

Every joint has an anatomical frame (twist along the bone, flexion and
abduction axes) and a human range of motion (`skeleton/humanoid.ts`,
`JOINT_LIMITS`), enforced on every frame by swing-twist limits. Hinge ranges
are anatomical: an elbow straightens to 0 and bends to 150 degrees whatever its
bend in the bind pose.

## How it moves

1. **Combat (today's gameplay)** - `skeleton/drive.ts` steers the skeleton
   from the 17-part combat pose: torso rotation spread across the spine and
   neck, collarbone carries the shoulder, two-bone IK to the blocks' wrists and
   ankles with real hinge axes, rib cage turns for extra reach instead of
   pulling the arm off the body, elbows never fold across the midline, knees
   track over planted toes, forearm and thigh twist shared with the twist
   bones, fists for gloves, toes bend against the floor.
2. **Moves authored on the skeleton** - `skeleton/moves.ts`: backflip and
   kick-up to handstand, available as celebrations. The physics blocks are
   placed from the skeleton (`skeleton/hit-volumes.ts`) so contact follows the
   body.
3. **Any humanoid clip** - `skeleton/clip.ts` retargets VRMA, KayKit or
   Mixamo-style clips full-body (world-rotation deltas with rest-pose
   correction, then joint limits). Imported celebrations now play on the whole
   body, not just the arms.

`?rig=blocks` forces the Build 61 block glue; the choice is remembered in the
browser. Full-body playback of imported celebration clips applies only with the
skeleton chosen; backflip and handstand are new celebration options either way.

## Proportions

The `combat` profile stretches the limb segments to the physics rig lengths
(upper arm 0.35, forearm 0.31, thigh 0.42, shin 0.40) and keeps the Build 61
bulk, so reach, contact and every gameplay number are unchanged. The `native`
profile keeps the avatar's true bone lengths (upper arm about 0.26 m); moving
gameplay onto it means retuning reach and hit volumes, which is a separate
decision.

## Next steps

- Author strikes, defence and grappling as clips on the skeleton (video of the
  owner -> skeleton extraction -> clean-up), with IK correcting only the last
  few centimetres (fist to target, planted feet).
- Let the physics blocks follow the skeleton in every mode, not just during
  skeleton moves.
- Corrective shapes or painted weights at shoulders, elbows and knees for the
  new range of motion.

## Likeness body (preview)

`Body rig → Likeness body` (or `?rig=likeness`) runs the same skeleton with the
owner's proportions and colours:

- **Proportions** (`LIKENESS_LENGTH`, `LIKENESS_BULK` in `skeleton/humanoid.ts`):
  measured from the owner's Dec 26 turnaround sheet (front, both sides, back;
  about 7 heads tall). Factors on the Model A bones: upper arm x1.24, forearm
  x0.865, thigh x1.064, shin x0.88, limbs about 6-10% fuller. Estimates from
  one generated image, roughly +/-5%. Overall height stays the model's 1.82 m
  until the owner's real height is known.
- **Colours** (`public/models/hadxian-hero-reference/likeness-colors.bin`):
  one sRGB byte triple per body vertex (17062), projected from the four views
  onto the body posed standing with arms down, with a depth test, facing
  weights and neighbour fill for unseen spots. Loaded only when the likeness
  rig is chosen; painted onto a copy of the body, so the shared template is
  untouched. The source image is not stored in the repo.
- **Front shorts** (Hadxian model): the textured front panel uses
  `likeness-shorts.png`, a 512 px bake from the same sheet (the original panel
  texture is 96 px). The roster base model has no separate panel, so its
  shorts front stays at vertex resolution.
- **Limits**: a painted likeness at vertex resolution, not a photoreal scan
  (no skin texture, normal maps or hair cards; logos are soft). Gameplay keeps
  the physics lengths, so on a full straight punch the shorter likeness arm
  can end up to about 8 cm short of the hit glove. Aligning reach to the
  likeness arm is a gameplay change for later.
- **Photoreal next step**: a real 3D scan or photogrammetry capture of the
  owner (phone scan apps or a scan studio), retopologised onto this skeleton,
  with a texture atlas instead of vertex colours.

## Stance and shorts seams (owner review, Dec 26)

- **Fighting stance on the skin** (`stanceFeet` in `skeleton/drive.ts`): the
  combat pose turns both planted feet toward the lead side, which reads as a
  square, duck-footed stance and makes the knees (which track the toes) cave
  in. On planted feet the skeleton turns the lead toes about 15 degrees and
  the rear toes about 45 degrees toward the rear side, measured from the
  fighter's facing; feet in the air keep the block pose. Physics feet are
  unchanged. The game's stance is still a deep crouch (hips about 0.76 m,
  knees about 50-60 degrees), and the likeness legs, being longer, bend about
  10 degrees more; raising the stance is a gameplay change for later.
- **Shorts seams** (`skeleton/model-a-seams.json`): on Model A the shorts
  shell sits 6 mm off the skin with the skin cut away beneath, leaving
  see-through slits at the waistband and both leg hems (all rigs). The
  skeleton and likeness drives add 212 bridging triangles to a copy of the
  body, which closes the mesh. The block rig body is left as published.
