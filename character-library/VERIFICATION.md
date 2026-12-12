# Verification & Acceptance Testing

Date: 2026-12-12 · Source workspace commit: `be47639`

## 1. Export integrity (hash match: original → exported copy)

All 6 stored assets are **byte-identical** to the workspace originals (SHA-256):

| Asset | Result |
|---|---|
| characters/vanguard/models/fighter.glb | ✅ MATCH |
| experimental-skins/ai-skin-01/mesh.glb (idle.glb) | ✅ MATCH |
| experimental-skins/ai-skin-02/mesh.glb (jab.glb) | ✅ MATCH |
| experimental-skins/ai-skin-03/mesh.glb (cross.glb) | ✅ MATCH |
| experimental-skins/ai-skin-04/mesh.glb (low_kick.glb) | ✅ MATCH |
| shared/sources/Standing_Walk_Forward_*.fbx | ✅ MATCH |

## 2. Isolated model-loading test (three.js GLTFLoader.parse, headless)

Loaded independently of the game — no external files referenced:

| Asset | scenes | meshes | bones | clips | Result |
|---|---|---|---|---|---|
| fighter.glb | 1 | 2 | 49 | 4 (Idle/Run/Walk/TPose) | ✅ PASS |
| ai-skin-01 mesh.glb | 1 | 1 | 0 | 0 | ✅ PASS |
| ai-skin-02 mesh.glb | 1 | 1 | 0 | 0 | ✅ PASS |
| ai-skin-03 mesh.glb | 1 | 1 | 0 | 0 | ✅ PASS |
| ai-skin-04 mesh.glb | 1 | 1 | 0 | 0 | ✅ PASS |

**5 pass / 0 fail.** All textures are embedded (no missing external dependencies).
Headless "Couldn't load texture blob" messages are expected — Node has no GPU image
decoder — and do not indicate missing assets.

## 3. Dependency completeness

- Every GLB is **self-contained**: no external `.bin` buffers, no external texture URIs.
- Textures are embedded JPEGs (fighter: 2; each AI skin: 3).
- Skeleton for the playable character is embedded (not an external rig file).

## 4. Existing game preserved (non-destructive)

- The Replit workspace was **not modified**. `git status` shows no changes to game code
  or assets (only a harness-managed `.claude/settings.local.json`).
- `client/public/models/fighter.glb` hash unchanged (`dfb230fc…`).
- `client/src/data/characters.js` still references `/models/fighter.glb`.
- Originals (including the `walk.glb` duplicate) were left in place — nothing deleted.

## 5. Portability

- Assets load standalone from this library directory with no reference back to the
  Replit workspace.

## Outstanding (cannot verify here)

- **GitHub push** not yet performed — write authentication unavailable (see README / report).
- **Repository visibility** (public vs private) not confirmed — affects redistribution rights.
- **Licensing** inferred only (Mixamo/Tripo3D); owner must confirm before public distribution.
