# Web game → Unreal: what carries over

Source: `simulator/` on `review/hero-body-approval` at 43d789b (the merged build the
live game moves to). The web game stays where it is; this folder only adds the
Unreal project. Status: **ported** = in C++ and checked by `core-tests`,
**scaffolded** = Unreal code written but not yet compiled (that needs a Mac with Unreal), **to do** = not started.

## 1. Carries over as data (numbers kept exactly)

| Web source | What | Unreal home | Status |
|---|---|---|---|
| grapple-poses.ts (HGP, KBP, MBP, OKP) | Tuned paired ground positions, feet, hands, knees | Content/Data/grapple-poses.json and TTTCCore/TTTCGrapplePoses.h | exported and ported |
| skeleton/humanoid.ts, model-a-rest.json, model-a-seams.json | ~105 driven joints, joint limits, rest pose, shorts seam fix | Content/Data/skeleton.json, model-a-rest.json, model-a-seams.json, rig-combat.txt, rig-likeness.txt | exported; the built skeleton is exported for both proportions (tools/export-rig.mts) |
| grapple-policy.ts, grapple.ts timings | Shot 1 s, escape .85 s, sweep 2 s, regress .6 s, idle reset 10 s | TTTCCore/TTTCGrapplePolicy.h | ported |
| arena-rules.ts | Arena radii 2.65 / 3.5 / 5.15 m, lives, teams | TTTCCore/TTTCArena.h | ported |
| profiles.ts | 10 opponent behaviours, guard numbers, MODE_STYLES | Content/Data/profiles.json, TTTCCore/TTTCProfiles | exported and ported |
| actions.ts, combinations.ts, grips.ts, loadouts.ts | Buttons, combos, grips, presets | TTTCCore + Content/Data | buttons ported; combos and grips exported |
| roster.ts, skins.ts, celebrations.ts, looks.ts | Fighters, looks, celebrations, random lineups | TTTCCore/TTTCLooks, TTTCCelebrations | looks and lineups ported (golden checks pass); painting looks on the body to do |
| public/models/*.glb, likeness-colors.bin, likeness-shorts.png | Fighter bodies, your likeness paint | Content/Data/skin-likeness.bin, skin-anatomy.bin (tools/export-skin.mts, with the shorts seam fill) | exported; skinned on the CPU, golden check against three.js passes |
| public/motions/*.vrma | Walk, run, idle, punch clips | retargeted in Unreal (IK Retargeter) | to do |
| FEATURE-REGISTER.json, PLAYER-FEATURES.md | Feature list (63 rows) | unreal/PLAYER-FEATURES-UNREAL.md | started (below) |
| lab.test.ts (189 tests) | The behaviour spec | core-tests (same test names) | 30 ported, plus golden traces |

## 2. Ported line by line to engine-free C++ (TTTCCore/)

TTTCCore/ uses only the C++ standard library and the web game's own coordinates
(metres, +Y up), so `core-tests` builds it on any computer and checks it against
the web tests. Unreal compiles the same files into the game.

| Web source | Size | Status |
|---|---|---|
| grapple-policy.ts, wrestling-intent.ts | 5 KB | ported, tests pass |
| grapple.ts (ground state machine) | 7 KB | ported, tests pass |
| arena-rules.ts (match, referee, arcade official) | 9 KB | ported, tests pass |
| camera.ts (six views, screen-relative stick, clinch side) | 7 KB | ported, tests pass |
| actions.ts | 7 KB | ported, golden checks pass |
| combinations.ts (gesture combos), grips.ts (clinch grips) | 14 KB | ported, golden checks pass; the default Jab Cross Hook combo and the opponent's grips run in the Unreal duel |
| gamepad.ts (controller) | 2 KB | to do |
| impact.ts (health, knockdowns, swept contact), strike damage | 3 KB | ported, tests pass |
| main.ts fitCamera (six camera views) | 3 KB | ported (TTTCCameraRig), framing test passes |
| defense.ts, official-contact.ts, melee-contact.ts, referee-blast.ts | ~10 KB | ported (TTTCDefense, TTTCContacts), golden checks pass |
| skeleton/rig.ts, drive.ts | 44 KB | ported (TTTCSkeleton, TTTCDrive, TTTCSkin); golden checks pass on 120 drive poses and 1,800 skinned vertices; UE layer: Game/TTTCSkinComponent (uncompiled) |
| skeleton/ (clip, moves, hit volumes), celebrations.ts | 23 KB | ported (TTTCMoves, TTTCCelebrations); the cheer, wave and dance clips are exported to Content/Data/celebration-clips.txt (tools/export-clips.mts); golden checks pass on 72 celebration poses and on whole matches where the winner celebrates; the Blocks view's arms-only mapping (rig-retarget.ts) to do |
| grapple-poses.ts with blendPose, two-bone IK, limb frames | 13 KB | ported, golden checks pass; the Unreal duel uses it for every ground position |
| joint-limits.ts (no backward knees or twisted ankles on the ground) | 2 KB | ported with grapple-poses, golden checks pass |
| match-stats.ts (each fighter's numbers, the end report, the all-matches tally) | 4 KB | ported (TTTCMatchStats); the winner celebration and player-out fights replay the web game; the stats screen is held |
| recovery.ts (get-up) | 4 KB | ported, golden checks pass; used after knockdowns and referee stand-ups |
| body-volumes.ts (skin volumes, overlap alarm, pair and cage resolvers) | 10 KB | ported, golden checks pass; used on every ground step |
| gait.ts (feet and stepping) | 9 KB | ported (TTTCGait), golden checks pass |
| vendor LimbKinematics.js (two-bone IK) | 5 KB, MIT | ported with grapple-poses |
| profiles.ts and the duel's profile opponent (core.ts) | ~6 KB | ported (TTTCProfiles), tactics tests pass; runs the Unreal opponent |
| vendor FighterAI.js | 16 KB, MIT | its decision model lives on in fighter-brain.ts, ported below |
| fighter-brain.ts, ground-ai.ts, stance-brain.ts (style brains, ground brain, stance switching) | 12 KB | ported (TTTCFighterBrain, TTTCGroundAI, TTTCStance); checked inside the whole-match replays |
| defense-brain.ts, defense-pose.ts (joystick defense, AI guard) | 11 KB | ported (TTTCDefenseBrain); checked inside the whole-match replays |
| combat-shared.ts, clinch-motion.ts | 33 KB | ported (TTTCCombatShared, TTTCClinchMotion), golden checks pass |
| crowd.ts (the fight engine the live game runs for every match, one on one included) | 61 KB | ported (TTTCCrowd); 14 recorded web matches (duels, clinch, takedowns, ground game, crowds, referee, arcade blast, teams) replay tick for tick, bit for bit, celebrations included |
| core.ts (the older duel, only with ?legacyDuel=1) | 62 KB | not ported: the live game never runs it |
| arena-audio.ts (crowd reaction and the synthesized crowd sound) | 3 KB | ported (TTTCArenaAudio, Game/TTTCArenaSound); the reaction replays the web game's on 6,000 steps |
| V8's Math.sin, cos, tan, atan, atan2, asin, acos | fdlibm | ported (TTTCJsMath) so every last bit matches the browser; checked on 21,000 values |

## 3. Rebuilt with Unreal's own tools

| Web piece | Unreal replacement | Status |
|---|---|---|
| cannon-es ragdoll (vendor RagdollFighter.js: 17 boxes, cone-twist joints) | Chaos bodies and constraints built from ragdoll.json (Game/TTTCFighter); kinematic while standing, a ragdoll when knocked down, as in the web game | built (uncompiled) |
| RagdollFighter.update, MMAStrikerStyle.js, StaminaSystem.js (vendor, MIT) | TTTCCore/TTTCVendorFighter, TTTCStrikerStyle: footwork, facing, jumps, slips, flinches, stamina, combos and the 17-block pose; the UE fighter follows it kinematically | ported, golden checks pass on 30 recorded fights; the web game's strike posing on top now runs in TTTCCrowd |
| Rapier rig | dropped (diagnostic only in the web game) | n/a |
| three.js scene, octagon, lights | Game/TTTCArenaActor (mat, eight fence panels at the web positions, sun and sky) | scaffolded |
| Six camera views | Game/TTTCCameraActor using TTTCCameraRig | scaffolded |
| index.html HUD, joystick, knob, buttons (main.ts 73 KB) | Game/STTTCTouchControls (native Slate: joystick, knob taps, six strike buttons with hold, camera/reset/pause, health bars, status line, knob hint) | scaffolded |
| Duel loop (core.ts) | Game/TTTCGameMode: 1/120 s rules step, grappling, health, referee, camera; stand-in opponent | scaffolded |
| Setup menus, roster customiser, character studio | Unreal menus | to do |
| arena-audio.ts | Unreal audio | to do |
| gameplay-recorder.ts (video) | iOS ReplayKit | to do |
| browser tests, Pages workflows | core-tests + a Mac build check | started |

## 4. Coordinates

Web: metres, +Y up, right-handed. Unreal: centimetres, +Z up, left-handed.
Unreal = (web.x, web.z, web.y) × 100. A rotation (x, y, z, w) becomes
(−x, −z, −y, w). TTTCCore/ stays in web units so the numbers match the tests.
