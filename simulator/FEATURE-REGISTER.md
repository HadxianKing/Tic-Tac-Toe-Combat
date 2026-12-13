# TTTC — canonical feature and parity register

Generated from FEATURE-REGISTER.json. Update JSON then run `node audit-register.mjs --refresh` after reviewing changes. Do not hand-edit this view.

Baseline `05e35f1d7e61c50f76562c0c5f2705feff63f7ec`; generic release `a6356414c57fb09c42063b17ff0d2acf23a4b26f`; Avatar test `a6356414c57fb09c42063b17ff0d2acf23a4b26f`. Active simulator + published generic and isolated Avatar branch + review policies + Studio/legacy boundary. Not exhaustive historical chat access; unknowns stay open. I is code presence, not proof of parity. Expanded review reconciles accessible historical conversations, supplied development transcript, v2 film study protocol and main Studio source. X denotes external workstream; its acceptance field distinguishes prototype/template from open integration. O denotes no completed implementation verified; review/uncertain remains open. No exhaustive inaccessible-history claim.

**179 feature groups** (not a count of individual tests). I: 27 · mixed: 11 · O: 51 · P: 63 · R: 14 · X: 13. No full parity signoff claimed.

- I = Implemented (candidate)
- P = Partial / discrepancy
- O = Not implemented
- R = Review branch / policy only
- N = Mode-specific / N/A
- X = External application / archive

## Modes

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| M01 | Unified match settings and backend routing | I | I | P0 | One resolver for count, watch, teams, lives, AI, backend; retain current routing until mechanics pass parity. |
| M02 | Play practice and unlimited recovery | I | I | P0 | Same player commands and health semantics; compare matched fixtures. |
| M03 | 1v1, 1v2 through 1v20, teams and melee | N | I | P0 | All 2–21 total; preserve smaller player team and no friendly fire. |
| M04 | Watch, AI player and focus camera | N | I | P1 | No human combat inputs; selectable focus and ref camera; same combat rules. |
| M05 | MMA series / roster campaign | I | N | P1 | Sequential opponents; retain selection; later campaign progression. |
| M06 | 3 lives, elimination, standings, timed match | N | I | P1 | Correct final hitter, tie and team victory; no death wording. |
| M07 | Arbitrary team sizes, team-wide presets, bot fill | O | O | P2 | 3 strikers vs 10 wrestlers, unequal teams; independent of mechanics. |
| M08 | Actual online multiplayer rooms and matchmaking | O | O | P1 | Server authoritative, private codes, public match, reconnect/latency/anti-cheat, identity, moderation. |
| M09 | Classic, realistic, Fight Lab, Academy product tracks | P | P | P1 | Shared engine, no separate mechanical fork; adjustable lab rules and product navigation. |
| M10 | Original TTTC conceptual board / push-pull philosophy | O | O | P3 | Historical owner concept above techniques; board/game variants exploratory, not mandatory redesign. |

## Controls

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| C01 | Six attack buttons and center clinch; single buffered slot | I | I | P0 | Same accepted/queued command IDs; new cross-adapter invariant test; timing comparison still needed. |
| C02 | 24 tap/hold/up/down primary assignments | I | I | P0 | Exact 24-slot matrix, contextual overrides, hold durations and input replay. |
| C03 | Keyboard, touch joystick and simultaneous attacks | I | I | P0 | Portrait and landscape touch; no control loss in crowd. |
| C04 | Xbox/PlayStation standard gamepad remap, disconnect | I | I | P1 | Browser mock evidence; physical iPhone controllers pending, Xbox360 not Bluetooth. |
| C05 | Forward-up diagonal independent flying attack slots | O | O | P1 | Lead flying knee, rear flying kick distinct from straight up; currently upForward maps to up. |
| C06 | Stance switch, anatomical vs lead/rear semantics | O | O | P1 | Shared mirrored role mapping, side controls and stance-independent HQ. |
| C07 | Unassigned commands, reset defaults, local persistence | I | I | P1 | None stays none in free context; contextual controls explicit. |
| C08 | Live menu labels, grip/ground hold menu and dismissal | I | I | P1 | Correct labels and contextual availability; no extra physical buttons. |
| C09 | Input dead zone, proportional movement, screen alignment | P | P | P0 | settings uses clinchScreenMovement only in duel; crowd uses screenMovement; identical replay needed. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| C10 | Named fighter presets and skin/toughness/preferences | I | P | P1 | Human local profiles exist; per-slot AI assignments and full persistence not equivalent. |
| C11 | Preset categories, share/import/export, cloud sync | O | O | P2 | Standard, Mix, Customize, Clear/None, defensive fallback; no hidden stats. |
| C12 | Global favorites and searchable technique selectors | I | I | P1 | Separate clip/position namespaces, searchable starred items; verify every selector, anatomical alias. |
| C13 | Custom named direction+button sequences | I | I | P1 | Two distinct directions minimum, final chord, 3s runtime; max three moves, default Back Down Forward+jab. |
| C14 | Record first, confirm repeat, direct save, local activation HUD | I | I | P1 | Compare traces; no other fighter HUD; exact input and cancel/retry. |
| C15 | Sequence Watch/Test, actual controls, repeat and return | P | P | P1 | Passive arena practice exists; add opponents and isolated practice snapshots outstanding. |
| C16 | Independent exact technique execution, pursue and miss | P | P | P0 | Target lock and exact strike independent of manual bindings; invalid target/cancel parity, no auto-hit. |
| C17 | Contextual grappling sequences advance on real events | P | P | P1 | Current timed intents not guaranteed actual transitions; validate entry, reclose, shot, stand. |
| C18 | Longer sequences and richer gesture matching | O | O | P2 | Beyond 3 by approved design; joystick incidental diagonals and conflict policy. |

## Movement

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| L01 | Directional stepping vs spinning/sliding | P | P | P0 | Duel cannonGait/clampWalk vs crowd planReferencePose; compare displacement, steps, feet. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| L02 | Forward/back/lateral circling and angle exits | P | P | P0 | Actual opponent-relative directions in all views; preserve approved small-fight feel. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| L03 | Level change, down guard, diagonal slow movement | P | P | P0 | Compare pelvis, speed, guard stance, directional response. |
| L04 | Fence radius, no walk-through, wall rotation/pressure | P | P | P0 | Circle collision unchanged; fence contact, no pin or teleport. |
| L05 | Foot planting, COM/off-balance, limb/torso constraints | P | P | P0 | Procedural approximations only; actual physical balance, joint bounds and collision. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| L06 | Same simulated timing at all counts and frame rates | P | P | P0 | Cannon 60Hz, crowd 30Hz; equivalent seconds/contact tolerance, dropped-step checks. |
| L07 | Stationary passive opponent maintains independent heading | O | O | P0 | Verify 360-degree orbit without auto-facing, independent camera/target selection, active tracking as distinct behavior; current exact status requires runtime test. |

## Strikes

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| S01 | Jab, cross, stiff jab/cross and long reach | P | P | P0 | Shared drive; compare reach/damage/timing, stiff cross >= jab, preserve long variants. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S02 | Lead/rear hooks, body hooks, gazelle, overhand | P | P | P0 | Restore approved long hooks and exact trajectory; both sides and ranges. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S03 | Uppercuts, leaping punches, downward body punches | P | P | P0 | All existing exact IDs and alternate binding access; compare movement/contact. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S04 | Lead/rear teep, low kick, rotational body/high kick | P | P | P0 | Lead teep jab reach, rear longer, support pivot/high hip and head/shin contact; same timing. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. |
| S05 | Contextual close elbows and knees; hook row retained | P | P | P0 | Shared knee trajectory now exists; exact range, both sides, support foot and hit verification. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S06 | True flying knee, flying kick and held-up roundhouse | O | O | P1 | No fake alias; actual air phase, root travel, landing, physical hit. |
| S07 | Striking into clinch / third-party hits | N | P | P0 | Multi-victim real contact, no auto-unlink, correct angles and team filters. |
| S08 | Spatial swept contact and per-victim deduplication | P | P | P0 | Duel collider samples vs crowd pose proxies; same target zones and first contact, no invisible hits. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. |
| S09 | Damage registry, toughness, contact vs miss | I | I | P0 | Common base damage, equal abilities, abs damage at 100–500% HP; compare clean/blocked. |
| S10 | Geometric guard / forearm interception and leg checks | P | P | P0 | Duel interception and low check vs crowd facing/chip; same ordering and leg response. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. Crowd uses the reference actual leg-check geometry and shin intersection, guarded standing only; not automatic damage reduction. Dec 13: Existing shared geometric interception candidate is not proof of guard-through contact or equal physics; see S14. |
| S11 | Stationary guard bonus, angle and rotation mitigation | P | P | P0 | Guard chip 2.5/5 candidate; no damage for miss; compare both adapters. |
| S12 | Directional hit reactions, clean/block/stumble/KO | P | P | P0 | Duel physical impulse vs crowd render recoil; common reaction state/strength, no intersection. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| S13 | Controller rumble and striking audiovisual feedback | O | O | P2 | Contact-only strength/zone cues; device support; no damage rule change. |

## Clinch

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| K01 | Range-gated entry extended→close, frame and release | P | P | P0 | Manual crowd entry, frame and release now use shared Actions state; no immediate unlink on button press. Actual pressure/fence timing, AI and rear entry parity remain open. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K02 | Matched follow 2/3s, unilateral angle and mutual retreat | P | P | P0 | Shared contest, Rapier diagnostic exception; actual reclose/angle behavior. |
| K03 | Persistent DOWN, UP defense, committed 1s shot | P | P | P0 | Latched intent across drift; valid defense resets; both down standing stall. Dec 13: Latest owner preference resets unfinished shot on resistance, not pause/accumulation; existing committed window needs explicit reconciliation. |
| K04 | Counter shot, opponent vs self entry, fence restraint | P | P | P0 | Prior crouch entry and counter behavior; no free takedown on own entry. |
| K05 | Six grip preferences, targets, occupied hands, cooldown | P | P | P0 | Neutral, wrist, collar/biceps, double collar, crossface, underhooks; knees and hand restrictions. |
| K06 | Timing/advantages and holder exits; grip persistence | P | P | P0 | Crossface 1, underhooks .5, cancellation 2/3; provisional .5/.85 holder; persist preference, reset active timers. |
| K07 | Replace first-selection priority with matchup resolution | P | P | P0 | Selection-order priority removed for contested choices; single custom vs classic retains custom, unresolved/same dual custom choices neutral classic visual, crossface/underhooks separate timing cancellation. Conservative provisional gameplay fallback, not researched physical coexistence or dominance. Full matchup/limb solver remains open. |
| K08 | Independent hand ownership, release/strike/regrip | O | O | P0 | Actual occupied limbs, opponent block lanes, pair geometry constraints; no overlap. |
| K09 | Distinct body lock, overtie, extended crossface, Russian tie, overhook crank | O | O | P1 | Use verified taxonomy, distinguish HQ and stance; no unverified effect or universal counter. |
| K10 | Grip visual gallery, pros/cons, per-side metadata | P | P | P1 | Text exists; paired previews, exact limb usage, research and conditional selection. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K11 | Rear entry / takeover / mat return | P | P | P0 | Third-party rear takeover specific crowd; legal angle and reach, staged return, no teleport. Dec 13: Rear entry already exists in crowd; direct turtle route and passive heading need runtime parity validation; see L07/G19. |
| K12 | Strike-induced grip and open/close-clinch transitions | O | O | P0 | Record released/retained limb, legal strike, resulting grip or separation, regrip and opponent response; no automatic exit on every elbow. |

## Ground

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| G01 | Half guard entry, mount or knee-on-belly, turtle | I | I | P0 | Supported position choices only; same state, duration and physical pose. Dec 13: Historical half-guard entry remains implemented. New owner direction: side-control base via linked transitional half guard; see G19. |
| G02 | One-knee, rear lock, turtle return, back control | P | P | P0 | Escape/advance graph and pair animation; preserve mount→turtle. |
| G03 | Ground strike eligibility, damage/hold tradeoff | P | P | P0 | Top attack interrupts holding; ground kick restrictions and bottom turtle; actual contact. |
| G04 | Passive paired no reset, resisting stalemate reset | P | P | P0 | Latest owner override; actual 10s opposing control, progress/damage resets, no passive referee. Dec 13: Latest owner override: no routine referee standup for ordinary resisted ground control; player-driven escapes, see G22. Retain existing KO and arcade referee modes. |
| G05 | Up escape, contested rise, wall assist, scoot and rotation | P | P | P0 | Compare wall direction and speed ratio, no impossible shortcuts. |
| G06 | Down-away cover / down-toward hold | P | P | P1 | Provisional reduced damage; side-relative, position-specific visual/physical block. |
| G07 | Universal 2s bottom DOWN reversal and role swap | P | P | P0 | Bottom DOWN pilot 2s reverses roles in half guard, turtle, knee-on-belly and back-control; top hits do not cancel, top UP cancels pending sweep only. Mount/full guard, solo release, actual technique-specific animation and per-mode verification remain open. Dec 13: Existing two-second reversal pilot is not final: configurable position-dependent reversal longer than escape, bottom strikes reset; see G22. |
| G08 | Legal reversal/advance graph; continue down preferred top | P | P | P0 | Pilot landing only in existing supported poses; blend and rotate pair on role swap; no fake mount-to-full-guard. Complete legal advance graph and animation commitment remain open. Dec 13: Replace linear chain with side control/mount/turtle/north-south/back-control graph; see G19–G21. |
| G09 | Independent supine/turtle and top UP release | P | P | P0 | Top UP releases paired control, bottom retains actual independent pose and voluntarily rises; separate health/KO state. Solo scoot, turtle roll, broader AI and visual validation remain open. |
| G10 | Passive 3s untouched auto rise and contact restart | P | P | P0 | Passive solo opponent waits 3 untouched simulated seconds then staged 3s rise, actual landed strike resets untouched time. No health refill or immunity from posture. Contact and mobile acceptance remain open. |
| G11 | Ground reentry and pending extended clinch during rise | P | P | P0 | Standing player can re-enter nearby solo half guard/turtle or queue clinch until target upright and range eligible. Multi-target queue reservation and exact extended entry acceptance remain open. Exact queued target retained through crowd entry; revalidate range, eligibility, free pair and upright state; cancel invalid target. |
| G12 | Standing low kicks to independent grounded fighter | P | P | P1 | Standing manual DOWN kick selects true low kick against detached grounded target, with actual existing collision rules. Range, vulnerability and reaction acceptance pending. |
| G13 | Full guard, side control, north-south, alternate escapes | O | O | P1 | Only enable after legal transition, geometry, control attributes and source research. |
| G14 | Turtle cover/crawl/tripod/turn-in and wrestling switch | R | R | P1 | Review reversal candidate; position-relative input, no unsupported animations. |
| G15 | Back-control time limit and offense policy | P | P | P1 | 10s competitive cap separate from passive drills; owner suggested limited strikes; research. Dec 13: Prior fixed back-control limit is superseded by configurable player-driven escape and reversal; provisional values only, see G22. |
| G16 | Third-party top-fighter clinch→bottom turtle/top control | N | O | P0 | Owner latest multiplayer directive; legal pair takeover, actual contact, role reservation. |
| G17 | Real-time local joystick progress and contest oscillation | P | P | P1 | Local ring shows actual pilot reversal progress alongside shot/rise. Unsupported positions not presented as working; cancellation/reentry and additional transitions remain open. Independent rise shows actual recovery fraction. |
| G18 | Adjustable shot/follow/sweep/escape/control timers | O | O | P1 | One validated rules config, defaults freeze in match, lab only; no scattered overrides. Dec 13: Editable per-position timers and progress meters, no hard-coded final times; candidate values not owner-approved. |
| G19 | Side control default; front/side and rear entry routing | R | R | P0 | Front/side entry via existing half-guard clip to side control; rear body lock to turtle; half/full guard remain transient initially; candidate policy only. |
| G20 | Preferred advanced destinations and contextual back-to-mount edge | R | R | P0 | Two ordered favorites proposed; hold default when no eligible favorite; opponent-forced mount independent of favorites; physical clip/eligibility checks. |
| G21 | Linked transition clips, one turn, explicit ownership event | R | R | P0 | Chain half-guard pass, full-guard opening and rise-turn as appropriate; no extra timer per intermediate clip; lock committed transition and credit actual control/transition time without overlap. |
| G22 | Position-specific escape and reversal attributes and player-driven standup | R | R | P0 | Escape threshold lower than reversal, bottom strike resets own reversal, configurable timing; ordinary ground referee reset superseded by positional escape. Preserve special arcade and KO official. |
| G23 | Wrestling fundamentals and technique alternatives per graph edge | O | O | P1 | Research and label USA Wrestling stand-up, switch, short sit, mat return, ride, sprawl/snap/go-behind; verify sport-to-MMA adaptation and licensed paired animation. |

## Recovery

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| R01 | KO immunity, recovery and health replenishment | P | P | P0 | Duel phased getup vs crowd fall/reset; attacker can continue, no damage or re-clinch until eligible. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| R02 | Original technical stand-up and visible staged recovery | P | P | P0 | Duel ordinary KO stages; crowd referee break uses frames, ordinary KO not equivalent. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |

## Referee

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| R03 | Live ordinary referee toggle and independent Ref Cam | I | I | P1 | No reset; actual viewpoint and exclusion, local movement. |
| R04 | Queued KO protection, low health, clearance, wall avoidance | P | P | P0 | Most recent vs distance priority, speed ratio, 4 steps, actual clearance after arrival. |
| R05 | Stalemate warning, temporary official, separation animation | P | P | P0 | Genuine resistance only, correct warning and state, no passive reset. Dec 13: Ordinary ground stalemate standup superseded by player-driven network, retain historical implementation until migration; KO and special modes separate. |
| R06 | Incidental official contact, visible 50 HP and target | P | P | P1 | Physical contact all relevant modes; normal referee distinct from chaos. |
| R07 | Ref hunt/arcade chaos, blast and immunity | N | P | P1 | Current blastHealth .5 vs owner 70% reduction; near-KO rule clarify; no ordinary blast. |
| R08 | Ref down retarget, wake rush again until fighter KO | N | P | P1 | Avoid downed ref pursuit; repeat loop, random respawn targets; crawl/mat return. |

## AI

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| A01 | Ten generic style tendencies and equal abilities | P | P | P1 | Skin-linked profiles provisional; boxer defensive clinch, wrestler shot; compare decisions. |
| A02 | Passive, defensive, grappler, clinch attacker, G&P, MMA | P | P | P0 | Intent policies shared; AI algorithms differ; no forbidden actions, all counts. |
| A03 | Diagnostic seek, retreat, pressure, active and vendor AI | I | P | P2 | Explicit diagnostic exclusions, no silent substitution; supported setting visibility. |
| A04 | Per-fighter allowed move pools, custom sequences, weights | O | O | P1 | Independent of appearance, user frequencies and defensive fallback; no hidden damage. |
| A05 | Per-slot grip/ground/escape preference and style builder | P | P | P1 | Human preferences exist, AI actual selected repertoire/route pending. |
| A06 | Post-KO roam, celebrate, retarget on hit, nearest fallback | N | P | P1 | 5s/5–7 steps, interrupt on contact, same two-fighter support when applicable. |
| A07 | Batch seeded matchup statistics, player-style analytics | O | O | P2 | 100s repeats, sample counts, control/strikes, no real-fight prediction. Dec 13: See Q14: seeded round-robin manifest exists separately; actual runner unverified. |
| A08 | Fight-study evidence-driven profiles and sequence replay | O | O | P2 | Verified technique frequency and confidence, distinguish simulation from evidence. |

## Characters

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| V01 | Ten skins, color/hair/beard customization | I | I | P1 | Preserve original art; no altered physical ability; live crowd skin swap currently rebuilds. |
| V02 | Original athletic smooth segmented prototype | I | I | P1 | 17 parts; automated swaps preserve state; visual and mobile signoff pending. |
| V03 | Avatar 001 playable original detailed skin | I | I | P0 | Avatar 001 default player on common build when generated package is available; off/player/all; detach before style/load; no combat writes. Visual contact, deformation and performance not accepted. |
| V04 | Canonical 17-part physical rig and full-body preview | P | P | P0 | Common segment dimensions; preview only, continuous weighted skin/hierarchy pending. |
| V05 | Actual weighted humanoid, textures, twist, finger/toe joints | P | P | P0 | Original or cleared CC0, rest/bone map, physical pose adapter; same skeleton all avatars. Original 53-joint weighted procedural reconstruction available; render transforms only, independent finger/toe motion, textures and physical constraints pending. |
| V06 | Licensed imported animation viewer, actual track audit | I | I | P1 | 17 manifest entries audited separately; no static mesh treated as animation. |
| V07 | Live full-body animation retarget, blend, locomotion | P | P | P0 | Most imported clips viewer only; procedural combat, arm-only celebration; foot lock. |
| V08 | Celebration selection max3, per-profile and paired parity | P | P | P1 | Crowd actual playback partial; duel not equivalent, safe root/no immunity. |
| V09 | Additional celebrations, backflip, bow, cage climb | O | O | P2 | Actual clips and contact, no compulsory celebration during attacks. |
| V10 | Photo-to-avatar creator, personalized consenting likeness | O | O | P2 | Multi-view mesh/textures, optimization, consent, not talking avatar only. |
| V11 | Video/mocap-to-motion, paired retarget, phone pose feedback | O | O | P2 | Capture, reconstruct, validate root/contacts, original motion rights; coaching. |
| V12 | Asset license gate and recovered asset exposure remediation | P | P | P0 | CC0 clip hashes present; full allowlist/raw rights gate missing; PR3 hold, owner remediation. |
| V13 | Legacy source/asset private archive and originals | R | R | P1 | Agent reports local verified archive, no remote legacy source; private backup/readback pending. |
| V14 | Mobile LOD, geometry/texture budget and 21-fighter FPS | P | P | P0 | Instancing/segmented budget, device profiling not established. |
| V15 | High-fidelity articulated original avatar validation | P | P | P0 | 53-joint skin/adapter reported separately; validate hands, skin weights, contact alignment, damage visuals, materials, 21-fighter budget and shared animation; no unverified release promotion. |

## Presentation

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| U01 | Full body/feet camera, portrait/landscape, lock sides | I | I | P0 | Framing and directional consistency; no camera effect on mechanics. |
| U02 | Arcade/cinematic/fixed/orbit and referee camera | I | I | P1 | All views common; fit distance and no clipping. |
| U03 | Fighter first-person POV | O | O | P2 | Play/Watch POV, awareness and accessibility; not Ref Cam. |
| U04 | MMA octagon, posts/top rail, diamond mesh and sizes | I | I | P1 | No changed physics boundary; fade camera side, physical visual approval pending. |
| U05 | Tiered stands, animated audience, takedown/KO/low HP | I | I | P1 | 480 instanced audience, event counters; audio gesture/volume/mute. |
| U06 | Recorded licensed cheers, claps, chants and arena lighting | O | O | P2 | Synthesized ambience only currently; mobile audio mix. |
| U07 | Original logo, preserved design versions, branding | R | R | P2 | Historical image drafts; final approved files/version and app integration not verified. |

## Academy

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| E01 | Audible dynamic 24-slot controls and sequence guide | I | I | P1 | Read actual mapping, grip/ground, previous/next/repeat/stop, text fallback. |
| E02 | Intro lessons strike→clinch→takedown actual events | I | I | P1 | Fighter contact not ref, clinch and top state; not timer-only. |
| E03 | Progressive resisting lessons, failure explanations | O | O | P1 | Distance, guard, combos, grip, reversals, positional challenges, state-driven feedback. |
| E04 | Interactive technique/position library and paired demos | P | P | P1 | Search exists, physical paired demo, metadata and source evidence linkage pending. |
| E05 | Fight footage recreation, Watch/practice/experiment | O | O | P2 | Video-verified events, HQ and actual source times; simulated output separate. |

## Study

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| T01 | Fight Study Studio upload/review, labels, filters and frames | X | X | P1 | Main branch pilot separately; hosted real data not verified; source-clock anchors, capture, dictation, exports. Dec 13: External main Studio source pilot verified by README/app/server inspection; live private media and mobile acceptance remain open. See T05–T14, T18–T22. |
| T02 | Canonical shared technique IDs, HQ, per-hand event ontology | O | O | P1 | Integrate Fighting project taxonomy; raw narration, timestamp/source version, entry/exit and confidence. |
| T03 | Deception/reaction and apparent vs actual movement analysis | O | O | P2 | Record opponent response, timing/outcomes and uncertainty; not simulated evidence. |
| T04 | Community contribution, correction, synchronized lessons and analytics | O | O | P2 | Studio auth, storage, moderation; consent and footage rights. |

## QA

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| Q01 | Existing automated simulation and browser test suites | I | I | P0 | Existing tests cover subsets, not full parity; require measured replay. |
| Q02 | Canonical inventory and audit gate | I | I | P0 | Unique IDs, source inventory hashes, generated view, review updates; no false parity promotion. |
| Q03 | Matched deterministic replay and metric comparison matrix | P | P | P0 | Initial common command fixture; same initial states, ticks, targets and all moves still to implement. Automated per-strike standing passive replay across duel, crowd 1/2 and sampled 20; report actual gaps, first contact time and target damage, preserve disagreements, no false parity certification. |
| Q04 | Gameplay recording with actions, telemetry and screenshots | I | I | P0 | Manual silent canvas recording max 120s plus sampled timestamped telemetry; browser runner captures full page and action trace in duel/crowd. No auto upload. Mobile MediaRecorder, exact event synchronization and more scenarios pending. |
| Q05 | Approved good/bad Gameplay Reference Library and regression video | O | O | P0 | Versioned clips, frame-by-frame review, exact inputs/settings and expected outcomes; preserve reference. |
| Q06 | Automated crawler-style play, scripted scenarios, replay suite | P | P | P1 | Existing browser scripts; complete scenario recorder, actual event assertions and repeatable captures. Automated per-strike standing passive replay across duel, crowd 1/2 and sampled 20; report actual gaps, first contact time and target damage, preserve disagreements, no false parity certification. |
| Q07 | Mobile/iPhone physical controller, FPS and visual signoff | O | O | P0 | Real hardware; no claim from mocked Chromium tests. |
| Q08 | Release version pin and isolated asset review | P | P | P0 | Main workflow pin generic and Avatar001 separately; release gating and single build later. |
| Q09 | Single common runtime and no mode-specific mechanical forks | O | O | P0 | Preserve reference feel; separate match policy, rendering, AI targeting; incremental parity, no wholesale substitution. |
| Q10 | Type checking, strict adapter contract and build validation | P | P | P1 | Vite/tests exist; no full strict tsc gate, normalized metrics API pending. |

## Release

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| P01 | iOS app packaging, TestFlight, review/privacy/age rating | O | O | P1 | Classic first, licenses, disclosures, moderation, device QA; not submitted. |
| P02 | Accounts, saved configuration sync and data portability | O | O | P2 | Private preferences, authenticated storage, export/import, privacy. |
| P03 | Original React/R3F/Replit recovery vs current Three.js | X | X | P2 | Preserve legacy code, don't switch engine or Godot without approval; current GitHub is authoritative. |
| P04 | Private asset and legacy archive verification and rights remediation | P | P | P0 | Preserve originals, confirm local backup, permission and licensing per asset; public exposure review; no destructive history changes without authorization. |

## Competition

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| M11 | Competitive 180-second rounds and round lifecycle | R | R | P0 | All ranked divisions use 180 simulated seconds; configurable round count and rest; preserve arcade timers. Candidate clock only on review branch. |
| M12 | Weight divisions and eligible league membership | R | R | P1 | Configurable weight classes, distinct league/division membership, stable fighter IDs independent of skin; review policy only. |
| M13 | Persistent competitive records and division rankings | R | R | P1 | Champion and contenders, rank changes, career records, unique match IDs, opponent quality and versioned ranking rules; Elo candidate is not UFC formula. |
| M14 | Title matchmaking, events, championship defenses and career history | O | O | P1 | Schedule legal ranked fixtures, preserve result provenance and title eligibility; audit simulations do not alter career records. |
| M15 | Three judges, round scorecards and decision results | O | O | P1 | Implement 10-point must and effective impact-based criteria; deterministic evidence, KO/TKO/submission/draw/no-contest lifecycle; no raw control-only scoring. |
| M16 | Tale of the tape, event details and per-round fight statistics | O | O | P1 | Show actual stored profile age/height/reach/weight/stance and event metadata; missing data stays unknown; no fabricated stats. |
| M17 | Damage visualization and position-striking dashboard | O | O | P1 | Avatar head/body/leg received-contact map separate from damage units, position striking and opponent/round splits; use authoritative events. |
| M18 | Pound-for-pound rankings and cross-division history | O | O | P2 | Versioned cross-division comparison and movement history; methodology remains design work. |

## Striking

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| S14 | Guard penetration, partial contact and actual guard redirection | R | R | P0 | Use actual ordered swept guard/target contact, redirection and damage; raised guard alone never grants immunity. Existing shared interception is partial, new resolver review-only. |

## Gameplay audit

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| Q11 | Authoritative blow-by-blow strike and victim event ledger | R | R | P0 | Record attempts, outcome, target zone, actual victim, damage, block/through guard, unique strike/contact IDs; multi-opponent attribution; candidate ledger not runtime wired. |
| Q12 | Exact clinch/position/control/transition time and role attribution | R | R | P0 | Track simulated intervals, per-position and opponent, voluntary vs forced transitions, no duplicate clocks; clip/control times explicit. |
| Q13 | Independent audit department findings and regression workflow | O | O | P0 | Separate design, implementation and acceptance; durable finding IDs, expected vs actual, severity, commit, seed, configuration, video/trace, resolution and independent retest. |
| Q14 | Seeded round-robin personality audits and anomaly detection | R | R | P0 | 10 fighters 45 pairings, 20 fighters 190; swap sides, multiple seeds and runtimes; manifest candidate only; compare intent/opportunity/rates and forced outcomes. |
| Q15 | Synchronized event-to-video replay and statistical exports | O | O | P0 | Record clock offsets, event IDs, coverage, evidence clips, raw JSON and CSV summaries; distinguish periodic recorder samples from authoritative events. |
| Q16 | Explicit never-built, partial, blocked and superseded backlog views | O | O | P0 | Single canonical register; filter by missing, review only, partial, verification and priority; retain historical superseded rules; no duplicate IDs. |

## Fight Study

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| T05 | Hosted private source library, media authorization and version verification | X | X | P0 | Studio pilot exists on main; authorize private source manifest, Dropbox read-only access, HTTPS, verified IDs/revisions/size, range playback and rights; live acceptance outstanding. |
| T06 | Mobile synchronized video/frame review, exact matching and slow playback | X | X | P0 | Studio pilot contains photo navigation, capture, manual anchors/matches and filters; verify real iPhone, source clock sync, slow/frame review, actual video bytes and persistence. |
| T07 | Durable versioned study storage, correction history and exports | X | X | P0 | Studio local/revisioned JSON pilot; live save/reopen, backups/conflict recovery, future accounts/database/security; never overwrite raw observation. |
| T08 | Source-clock registry and raw voice narration ingestion | X | X | P0 | v2 workbook protocol and Studio pieces exist; integrate unique source version, absolute numeric elapsed time, optional round/audio clock, raw transcript, replay/edit discontinuity. |
| T09 | Event-driven exchange boundaries and stable position intervals | X | X | P0 | v2 protocol/template exists; Studio integration unverified. One ENTRY and terminal EXIT/GROUND_TRANSITION; partial/occluded exchange explicit, no fabricated boundaries. |
| T10 | Custom HQ anatomical taxonomy and independent hand roles | X | X | P0 | v2 dictionary/template exists; integrate Right/Left HQ underhook/overhook independent of stance; near/far target side, palm/grip, head/torso pressure, cage role; overhook crank preferred name. |
| T11 | Before-action-after and opponent reaction evidence | X | X | P0 | v2 schema exists; implement app event links for grip change, release, strike, response, recovery and exit; voluntary vs forced only when supported. |
| T12 | Missing-field and boundary QA, targeted rewatch tickets | X | X | P0 | v2 workbook has rules and review windows; app implementation unverified. Flag orphan/double boundaries and required HQ fields; ±5 seconds initial review, expandable; audit issue resolution. |
| T13 | Documentation coverage versus visual verification scoring | X | X | P0 | v2 preliminary coverage exists; evolve to applicable event denominators and severity; confidence separate from completeness; unknown/unclear/unobservable not guessed. |
| T14 | Cross-fight metrics, denominators and comparison dashboards | X | X | P1 | v2 metric definitions and basic counts exist; advanced analysis needs verified sample; HQ usage, grip-to-strike association, control duration, switches, exits and response; no causal claims from sequence alone. |
| T15 | Deception/reaction dataset, false starts and ambiguous outcomes | O | O | P1 | Track apparent vs actual action, response and timing, before/after grip/position, failed cases and evidence; implementation not verified in accessible sources. |
| T16 | Searchable research/technique knowledge base with aliases and provenance | O | O | P1 | Unify handout, custom labels, external curriculum and video-verified references; canonical IDs, alternative names, source/license/confidence, search and correction. |
| T17 | Narrated annotated lesson and clip storyboard pipeline | O | O | P1 | Before/after position overlays, arrows, pauses, script and source intervals; media rights and evidence status required; no finished video inferred from storyboard. |
| T18 | Jones–Teixeira pilot and verified dataset acceptance | X | X | P0 | Protocol requires one authorized excerpt 15–60s, anchored clock, exchange/state/event, QA, resolution or unobservable, storyboard; photo pack exists but actual footage acceptance remains unverified. |
| T19 | Fighter scouting, tendencies, matchup and situational position reports | O | O | P1 | Reusable opponent study workflow; distinguish observed tendencies from inference, versioned fight evidence, unknown rate, multiple bouts, source-specific timestamps; private scouting data not public. |
| T20 | Ground/standing positional network of verified techniques and outcomes | O | O | P1 | Evidence links across striking, clinch, wrestling, ground and escape; real-world edge distinct from game simplification, track failed/alternative paths. |
| T21 | Verified film-study to simulation and educational transfer | O | O | P1 | Translate approved observation to animation/AI/lesson requirements; separate source evidence from simulated outcome, configurable recreation and practice. |
| T22 | Knowledge ingestion from narrated educational clips and source verification | O | O | P1 | Register source, transcript, time anchors and claimed technique; compare visual evidence, uncertainty and conflicting sources before promotion to knowledge library. |

## Education

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| E06 | Concept-first fighting thesis and cross-style drill curriculum | O | O | P2 | Historical concept-first project: push/pull, six directions, distance, timing, rhythm, angles, energy and adaptability; technique mapping and drills; thesis/chapter work separate from gameplay. |
| E07 | Position attributes and recommended learning/training pathways | O | O | P1 | Expose allowed strikes, relative control, escape/reversal timing, pros/cons and context; distinguish game values from real-world research. |

## Exact source inventory — subfeature checklist

These identifiers are present in source, not proof of actual contact, animation, or all-mode availability. All physical acceptance remains open unless the feature's mode evidence says otherwise.

### Strike identifiers (32)

| Exact technique ID | Duel command / pose / contact | Crowd command / pose / contact | Physical parity |
|---|---|---|---|
| `jab` | Registered; verify | Registered; verify | Open |
| `cross` | Registered; verify | Registered; verify | Open |
| `leadElbow` | Registered; verify | Registered; verify | Open |
| `rearElbow` | Registered; verify | Registered; verify | Open |
| `hook` | Registered; verify | Registered; verify | Open |
| `uppercut` | Registered; verify | Registered; verify | Open |
| `shortPunch` | Registered; verify | Registered; verify | Open |
| `knee` | Registered; verify | Registered; verify | Open |
| `leadKnee` | Registered; verify | Registered; verify | Open |
| `rearKnee` | Registered; verify | Registered; verify | Open |
| `leadKick` | Registered; verify | Registered; verify | Open |
| `rearKick` | Registered; verify | Registered; verify | Open |
| `leadUppercut` | Registered; verify | Registered; verify | Open |
| `rearUppercut` | Registered; verify | Registered; verify | Open |
| `leadBodyPunch` | Registered; verify | Registered; verify | Open |
| `rearBodyPunch` | Registered; verify | Registered; verify | Open |
| `leadHighKick` | Registered; verify | Registered; verify | Open |
| `rearHighKick` | Registered; verify | Registered; verify | Open |
| `leadBodyKick` | Registered; verify | Registered; verify | Open |
| `rearBodyKick` | Registered; verify | Registered; verify | Open |
| `leadLowKick` | Registered; verify | Registered; verify | Open |
| `rearLowKick` | Registered; verify | Registered; verify | Open |
| `leadHook` | Registered; verify | Registered; verify | Open |
| `rearHook` | Registered; verify | Registered; verify | Open |
| `leadBodyHook` | Registered; verify | Registered; verify | Open |
| `rearBodyHook` | Registered; verify | Registered; verify | Open |
| `leadExtended` | Registered; verify | Registered; verify | Open |
| `rearExtended` | Registered; verify | Registered; verify | Open |
| `leadLeap` | Registered; verify | Registered; verify | Open |
| `rearLeap` | Registered; verify | Registered; verify | Open |
| `leadGazelleHook` | Registered; verify | Registered; verify | Open |
| `rearOverhand` | Registered; verify | Registered; verify | Open |

**Attack/control IDs:** `jab`, `cross`, `clinch`, `leadHook`, `rearHook`, `leadKick`, `rearKick`.

**24 manual binding slots:** `jab:tap`, `jab:hold`, `jab:up`, `jab:down`, `cross:tap`, `cross:hold`, `cross:up`, `cross:down`, `leadHook:tap`, `leadHook:hold`, `leadHook:up`, `leadHook:down`, `rearHook:tap`, `rearHook:hold`, `rearHook:up`, `rearHook:down`, `leadKick:tap`, `leadKick:hold`, `leadKick:up`, `leadKick:down`, `rearKick:tap`, `rearKick:hold`, `rearKick:up`, `rearKick:down`.

**Grip IDs:** classic, double-wrist, lead-collar-biceps, double-collar, crossface, double-underhooks.

**Ground position IDs:** knee-on-belly, half-guard, turtle, one-knee, rear-body-lock, mount, back-control. **Selectable advanced branches:** knee-on-belly, mount.

**Appearance IDs:** classic, boxer, muay-thai, kickboxer, bjj, wrestler, topknot, undercut, chinstrap, mustache.

**Registered motion clips (17):** idle (CC0-1.0), walk (CC0-1.0), run (CC0-1.0), jog (CC0-1.0), punch (CC0-1.0), hit (CC0-1.0), death (CC0-1.0), jump-start (CC0-1.0), jump-loop (CC0-1.0), jump-land (CC0-1.0), dance (CC0-1.0), cheer (CC0-1.0), wave (CC0-1.0), lie-down (CC0-1.0), lie-stand (CC0-1.0), floor-sit (CC0-1.0), floor-rise (CC0-1.0). Viewer registration does not establish combat use.

### Actual settings inventory

| Setting ID | Static options (dynamic selectors marked separately) |
|---|---|
| `gameMode` | play, watch, mma |
| `engine` | cannon, rapier |
| `crowdCount` | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, all |
| `arenaSize` | small, medium, large |
| `matchLives` | 0, 3 |
| `ai` | idle, profile, defensive, grappler, clinch-attacker, ground-pound, retreat, pressure, hunt, nearest, refhunt, active, seek, vendor |
| `camera` | arcade, cinematic, fixed, orbit, referee |
| `toughness` | 1, 2, 3, 4, 5 |
| `fighterVisual` | arcade, athletic |
| `avatarScope` | off, player, all |
| `lessonSelect` | Generated at runtime |
| `fighterPreset` | Generated at runtime |
| `preGrip` | Generated at runtime |
| `preGround` | Generated at runtime |
| `comboList` | Generated at runtime |
| `comboButton` | Generated at runtime |
| `comboStep1` | Generated at runtime |
| `comboStep2` | Generated at runtime |
| `comboStep3` | Generated at runtime |
| `redSkin` | Generated at runtime |
| `blueSkin` | Generated at runtime |
| `customSide` | 0, 1 |
| `customStyle` | SLICK_FADE, SHAVED, SLICK_UNDERCUT, BLEACHED_BLONDE, SAMURAI_TOPKNOT |
| `customBeard` | CLEAN_SHAVEN, LEAN_GOATEE, TRIMMED_GOATEE, RUGGED_TRIMMED, FULL_GINGER_BEARD, DAGESTANI_CHINSTRAP, MUSTACHE_STUBBLE, SAMURAI_TUFT |
| `motionSelect` | Generated at runtime |
| `speed` | 1, .5, .25 |
| `pose` | ready, guard, reach |

### Code dependency and adapter inventory

- Shared local imports (21): `./actions`, `./arena-rules`, `./clinch-motion`, `./combat-shared`, `./combinations`, `./defense`, `./gait`, `./grapple`, `./grapple-policy`, `./grapple-poses`, `./grips`, `./impact`, `./melee-contact`, `./official`, `./official-contact`, `./profiles`, `./recovery`, `./skins`, `./vendor/rfc/src/fighter/RagdollFighter.js`, `./vendor/rfc/src/fighter/kinematics/LimbKinematics.js`, `./wrestling-intent`.
- Duel-only local imports: `./vendor/rfc/src/ai/FighterAI.js`, `./vendor/stick-steel/lib/rig/physics`.
- Crowd-only local imports: `./celebrations`, `./core`, `./referee-blast`, `./roster`.
- Duel named functions (48): boundedInput, relativeInput, seekInput, createLab, setSkin, setVisualStyle, rootRotation, rootPoint, initGait, gaitFeet, cannonGait, bodyPoints, footPositions, sync, handPositions, targetPair, attackState, sideIndex, toward, kickGoal, cannonClinch, cannonPush, rapierHands, bodyAt, strikeSample, fall, capturePose, applyRise, recover, advanceRise, checkPose, impact, sequenceTargetValid, sequenceStrike, action, beginGround, finishGround, detachGround, refereeGround, startRefBreak, stepRefBreak, groundStep, step, release, perturb, pose, metrics, dispose.
- Crowd named functions (28): crowdRoster, nearestTarget, bound, createCrowd, knockDown, unlink, link, direction, resetStrikeContacts, gripAllows, begin, startGround, rearEntry, sequenceTargetValid, beginSequence, endSequence, sequenceStrike, action, detachGround, poseStrike, step, sync, faceBars, metrics, setVisualStyle, setSkin, bodyPoints, dispose.

### Per-mode acceptance matrix

Every feature has an explicit modeEvidence object in the canonical JSON for duel-1v1, crowd-1v1, crowd-1v2, teams-3v3, teams-10v10, crowd-1v20, watch, lives/chaos, training, avatar001, rapier-diagnostic, physical-mobile. Absence of a verified scenario remains **not certified**, not a passing checkbox. Current evidence entries:

- C01: duel-1v1 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v1 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v2 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v20 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999.

### Existing named test definitions

Source-derived literal-name extraction (146 simulator literals, 1 asset literals); parameterized/dynamic names and browser assertions are additional, and test presence is not pass evidence.

- input bounded and invalid values rejected
- actual Yuka seek direction and stop radius
- opponent relative movement commands
- alternating foot targets keep the other foot planted and lift a swing foot
- approach is blocked at minimum gap, retreat is available
- portrait and landscape camera fit body-center points
- joystick dead zone, proportional input and radial clamp
- action sequence queue and clinch enter / exit
- screen movement and follow camera at cardinal angles
- close clinch buttons map to elbows, extended release restores punches
- Arcade responds faster than Cinematic, shortest arc and bounded rotation
- side lock preserves chosen ordering; unlocked arena view permits exchange without discontinuity
- practice hit deduplication, recovery delay and knockdown
- swept proxy checks contact and misses
- Cannon repeated recovery restores visual and physical feet and stays standing
- close camera zooms in with full-body margin at both screen orientations
- clinch context preserves both hook buttons before and after release
- Cannon clinch lead and rear elbows must register real contact and damage
- Cannon active clinch cycles opposing punches, knees and elbows and lands damage
- automatic range switches elbow and knee actions with hysteresis, without entering clinch
- Cannon close free range elbows land without clinch button
- Cannon mutual collar tie closes distance and both knees register contact
- Cannon lead and rear kicks miss at long distance and land at kick range
- joystick modifiers preserve hand and leg selection and close knees
- fence stops outward movement and prevents timer-only escape when pinned
- Cannon approach opponent initiates collar tie automatically and push off separates
- release is conditional: frame first, pressure can reclose, extended release succeeds only at separation
- Cannon fence frame maintains tie before second release and displaces opponent
- wide arena camera frame preserves both fighters at raised angle in portrait and landscape
- Cannon angular footwork can remove directional fence pin without dropping the tie
- clinch lateral differential rotates; matched input translates; inward pressure is reduced
- Cannon unilateral clinch turn changes pair angle while matched inputs translate
- Cannon lead and rear high kicks require head contact and halt travel
- held clinch down input remains tangent through full rotation
- both hook buttons select head or body by gesture; only jab and cross select elbows in clinch
- Cannon extended clinch elbow attempts miss at full reach
- Cannon lead and rear hooks register the intended head and body targets
- clinch axial commands distinguish opposing pressure, yielding drive and mutual retreat
- Cannon uncontested retreat automatically releases the extended tie
- Cannon close clinch hook buttons use head and body strike trajectories
- crowd roster sizes and independent nearest-target selection
- crowd 12 opponents spawn, choose nearest targets, attack each other and remain in bounds
- crowd hunt and clinch modes target player, exclusive pairs and active hits
- AUD-R01 crowd KO releases ties, excludes downed target and retains exclusive pair ownership
- held straight punches reuse long-extension types, tap and modifiers retain existing action
- Cannon held jab/cross preserve preexisting hook trajectory contact
- grapple contested takedown, interrupted hold, all four escape stages and inactivity
- profiles distinguish tactics without modifying damage stats
- straight up and down allow opposing circle movement on both duel engines; only diagonals guard
- body punch still changes level without activating stationary guard; diagonal guard retains off-hand
- crowd straight down moves in the opposite circle direction without guarding
- Cannon contested grapple enters and returns via staged rise, health not zeroed
- Cannon can move and strike while opponent recovers without damaging them
- Cannon wrestler and boxer behavior differs under the same standing controls
- Cannon head kick posture raises support foot and pelvis and leans rearward
- Cannon top ground punches make real contact without requiring a knockout
- upwards and forward diagonal select leaping attacks while neutral retains extensions
- three-life match, teams, enemy eligibility and positive standings
- referee travels before clearing fighters; queued downed fighter is next
- wall-assisted escape doubles progress without overriding a held-down top
- 20-fighter large arena keeps targets enemy-only and clears stale ties when mode changes
- crowd switching from nearest to hunt removes previous strike targets
- Cannon measures teep reach against jab and leaping attacks at controlled gaps
- style-aware crowd wrestler can take passive player down, bottom rise contested
- one-second shot, uninterrupted attempt, per-position ten-second inactivity
- stiff damage, stationary guard and defensive fence avoidance
- Cannon resisting stalemate referee warns, animates both standing and preserves health
- arcade official 50 health, five second down, blast and protection, score attribution
- post-KO roam chooses only eligible opponent, optional referee sentinel
- Cannon stiff cross preserves its 25 damage and tested contact range
- Cannon defensive mode avoids fence pressure and exposes guard
- mount and back control escape to turtle, rear lock can return to turtle
- referee toggle preserves duel state in both engines
- clearance at the fence chooses a legal lateral or inward path
- watch arena computer controls the central fighter without user button input
- landed ground strikes create escape openings only with bottom rise; mount is strongest
- grip targets are finite and distinct and live grip switch resets takedown
- new tap hold and directional attack bindings
- toughness expands health without reducing actual strike damage
- mixed rosters use unique skins before repeats and player is on smaller team
- AUD-K07 custom grip versus classic resolves; contested choices fall back to neutral independent of order
- clinch contest unopposed retreat, matched pressure, angled release
- far clinch press does not walk the player across the cage
- referee target has four weighted slots and five minute match expiry
- get referee mode initially targets official, has three lives and a match clock
- local shockwave drains its marked HP gradually and ignores fighters beyond radius
- player can explicitly target and land on the arcade referee; ordinary fighters are untouched
- controller edges, deadzone, no phantom press on reconnection
- crossface and opponent underhooks cancel independently of visual priority
- saved standing technique bindings do not override contextual clinch actions
- rear entry geometry requires reaching distance and behind the target
- knee on belly shares the advanced tier and returns to turtle; rear return starts at turtle timer
- multi-body contact checks actual limb locations, not locked opponent
- shared wrestling arbitration: open rotation, counter-shot stalemate, early defense and latched range drift
- official contact is geometric without needing target selection, spacing is local
- custom gesture requires button, matches longest valid direction sequence, expires, and rejects invalid steps
- contextual takedown combinations do not skip range or positional steps
- canonical rig mapping recognizes KayKit and assigns celebration to each existing skin
- shared reference strike drive preserves exact duel coefficients and context
- crowd 
- unassigned manual slots preserve independent universal sequence IDs
- crowd 
- duel sequence invokes exact universal strike and does not register a hit at issuance
- canonical full-body preview maps both limb chains, torso and root without stretching segments
- anatomical contact point uses elbow, knee, shin, foot and glove rather than one generic limb point
- favorites persist as stable IDs independent of fighter and search matches aliases
- sequence requires distinct directions and final held chord; mirrors default on opposite side
- relative and screen triggers cannot silently shadow each other
- slow capture is allowed but runtime-speed confirmation rejects an expired first edge
- passive paired ground never triggers referee; resisting neutral stalemate does
- ground cover and hold reduce top damage without triggering rise, turtle protection weaker
- occupied grip holder trades hand strikes for knees, voluntary exit modifiers distinct
- down intent preserves brief initial rotation, then recloses until released; feedback uses actual shot
- solo passive recovery policy waits three untouched seconds and resets on contact
- training behavior intent separates grappler, clinch striker and ground-and-pound
- control guide reflects all 24 assigned or unassigned slots and enabled exact sequences
- academy requires observed game events, not elapsed time or initial posture
- duel dedicated training mode 
- crowd dedicated training mode 
- fighter-only contact metric excludes referee and other actors for lesson completion
- MMA cage panels align with original collision plane for all sizes; diamond segments clipped
- audience reacts to completed takedown and knockout once; resets safely; low health stays lower than KO
- shared knee path preserves anatomical thigh and shin lengths for both lead and rear targets
- original athletic skin has all 17 parts, finite geometry, no external dependencies and bounded draw count
- appearance switch preserves authoritative duel physics and action state
- appearance switch shares same renderer and preserves crowd state with 
- AUD-M01 canonical match routing preserves duel, diagnostic and crowd configurations
- AUD-C01 exact common attack identifiers and buffering survive 1v1 and 1v2/1v20 adapters
- AUD-C09 maintained tie movement stays tangent at every camera heading
- AUD-S05 anatomical lead and rear side mapping mirrors stance
- AUD-S10 guard requires swept geometric interception before body contact
- AUD-K01 crowd manual clinch uses shared entry state and range-gated release
- AUD-G07 reversal pilot takes two uninterrupted seconds despite top strikes, cancels on top up, swaps roles once
- AUD-G08 reversal landings use existing positions; mount does not fake full guard
- AUD-G07 live duel reversal flips top and preserves health while transitioning
- AUD-G07 live crowd reversal from bottom reserves pair and swaps actual actor IDs
- AUD-S08 reference strike lanes are identical across pose and body adapters
- AUD-S02 shared arm paths keep original limb lengths and intended target lanes
- AUD-S10 shared guard goal moves to body only for body/straight kicks
- AUD-S10 reference leg check uses bounded shin geometry and no automatic hit flag
- AUD-K01 reference grip shifts from nape to shoulder frame with distance
- AUD-L01 common foot planner moves actual crowd steps 
- AUD-G10 independent recovery waits 3 untouched seconds, touch resets, then actual 3s rise
- AUD-G09 live duel top release leaves bottom separate, non-KO and passive rise
- AUD-G09 live crowd release keeps bottom separate and allows voluntary rise
- AUD-G09 crowd passive release and immediate ground re-entry preserve health and pair ownership
- all 17 registered CC0 clips match source manifest and contain humanoid animation
