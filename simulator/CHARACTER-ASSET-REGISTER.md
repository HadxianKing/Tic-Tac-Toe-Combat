# Character appearance and asset provenance

## Current implementation
- Ten original procedural presets on the existing Cannon human rig; Rapier uses the corresponding diagnostic rig colors.
- Custom appearance: skin tone, shorts, hair color, hair geometry preset, beard geometry preset; one saved custom appearance per corner in browser local storage.
- Visual changes must not alter colliders, joint dimensions, combat timing, health or physics state.
- These are not imported textured humanoid models. The combat simulator currently contains no verified external humanoid model assets.

## Historical model recovery (2026-12-09)
- Original Replit app located: https://replit.com/@hadxian/Tic-Tac-Toe-Combat
- Earlier design discussions proposed boxer.glb, muaythai.glb, kickboxer.glb, bjj.glb, wrestler.glb under public/models/. These filenames are proposed, not verified files.
- The archived Copilot prototype has client/public/models/README.md requesting Soldier.glb; the model itself was absent.
- Mixamo, Ready Player Me, and MakeHuman were discussed as possible sources; no individual original download, license or source URL was confirmed.
- The original Replit app's file tree has not been inspected. No Replit agent was invoked.
- Current imported Quaternius/Ekza VRMA assets are animations, not character meshes.

## Admission criteria for future models
Record original source URL, author, exact license text and redistribution restrictions; inspect model format, bone hierarchy, skin weights, rest pose, scale, textures and material ownership; keep a compatible canonical humanoid skeleton and retarget animation/physics before enabling as a playable skin. Verify the mesh follows collisions, all strikes, gait, clinch and ground recovery. Preserve originals and license notices. Do not publish an unverified asset.
