# Shared Skeleton: `mixamo-standard-49`

The playable character (`characters/vanguard/models/fighter.glb`) is rigged to a
**standard Mixamo humanoid skeleton**.

| Property | Value |
|---|---|
| Type | Mixamo humanoid |
| Bone naming prefix | `mixamorig:` |
| Bone count | 49 |
| Root bone | `mixamorig:Hips` |
| Skins in model | 2 |
| Export generator | blendergltf v1.2.0 |

First bones (hierarchy top): `mixamorig:Hips → Spine → Spine1 → Spine2 → Neck → Head`,
with `LeftShoulder/Arm/ForeArm/Hand (+fingers)` and the mirrored right side, plus
`Left/RightUpLeg → Leg → Foot → ToeBase` chains.

## Compatibility notes

- The skeleton is **not** stored as a standalone file — it is embedded inside
  `fighter.glb` along with its clips (`Idle`, `Run`, `Walk`, `TPose`).
- Any Mixamo-rigged character or animation (same `mixamorig:` bone names) is
  compatible and can share this skeleton / be retargeted onto it.
- The AI-generated meshes in `experimental-skins/` are **unrigged** (0 bones) and
  are therefore **not** compatible with this skeleton without manual rigging.

## How the running game uses it

`client/src/components/Fighter.jsx` loads `fighter.glb` via `useGLTF` and plays its
**embedded** clips through a THREE `AnimationMixer`. The separate per-move GLBs under
`client/public/animations/` are **not** functional animation sources (they contain no
animation tracks — they are the AI meshes recovered into `experimental-skins/`).
