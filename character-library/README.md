# TTTC Character Asset Library

Portable, versioned character-asset library recovered from the Replit **TTTC / Fight Master**
3D combat game (React Three Fiber). Intended to be shared by both the combat game and the
separate **Fight Study / Review Studio** application so they reference one source of truth.

> Recovered 2026-12-12 from workspace commit `be47639`. This is an **additive** library —
> it does not modify either application's code.

## What's here

```
character-library/
├── character-registry.json     # master index of characters, skins, sources
├── asset-manifest.json         # SHA-256 hashes, sizes, geometry, duplicates
├── asset-licenses.json         # inferred licensing + redistribution status
├── VERIFICATION.md             # hash + load-test + preservation results
├── characters/
│   └── vanguard/               # the ONE complete, playable, rigged character
│       ├── models/fighter.glb  # "Soldier" in-game — Mixamo Vanguard, 49-bone rig
│       └── manifest.json
├── experimental-skins/         # AI-generated, UNRIGGED, not game-ready
│   ├── ai-skin-01/mesh.glb     # Tripo3D sculpt (orig: animations/idle.glb, ==walk.glb)
│   ├── ai-skin-02/mesh.glb     # Tripo3D sculpt (orig: animations/jab.glb)
│   ├── ai-skin-03/mesh.glb     # Tripo3D sculpt (orig: animations/cross.glb)
│   └── ai-skin-04/mesh.glb     # Tripo3D sculpt (orig: animations/low_kick.glb)
└── shared/
    ├── skeletons/SKELETON.md   # mixamo-standard-49 documentation
    └── sources/                # Mixamo source FBX (Standing Walk Forward)
```

## Key facts (read before reuse)

- **Only one playable character exists**: `vanguard` (`fighter.glb`), a Mixamo-rigged
  model with embedded clips `Idle / Run / Walk / TPose`. In the game it is the
  `soldier` entry in `client/src/data/characters.js`.
- The files that *looked* like move animations (`idle/walk/jab/cross/low_kick.glb` under
  `client/public/animations/`) are **not animations**. They are **AI-generated Tripo3D
  character meshes** — high-poly (217k–268k verts), **unrigged, no skeleton, no clips**.
  They are preserved here as `experimental-skins/` and are **not game-ready** without
  retopology + rigging to `mixamo-standard-49`.
- `idle.glb` and `walk.glb` were **byte-identical** (one Tripo mesh stored twice). Stored
  once here (`ai-skin-01`); both originals left intact in the workspace.
- The running game only uses `fighter.glb`'s **embedded** animations. `clipLoader.js`
  reads `animations[0]` from each `/animations/*.glb`, but those contain none — so the
  separate move clips effectively do nothing.

## Licensing (must review before PUBLIC use)

Inferred: `fighter.glb` + the FBX are **Mixamo/Adobe**; the AI skins are **Tripo3D**.
See `asset-licenses.json`. Raw Mixamo/Tripo3D assets have **standalone-redistribution
restrictions** — confirm repository visibility and account license terms before any public
distribution.

## Integrity

See `VERIFICATION.md`: all copies hash-match originals; all GLBs pass an isolated
three.js load test; no external dependencies; the source game was not modified.
