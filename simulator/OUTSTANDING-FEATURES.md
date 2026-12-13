# Fighting / TTTC — outstanding feature views

Snapshot generated from the canonical FEATURE-REGISTER.json on 2026-12-13 (blob 21693f1bf7c408c42064582d0e4fed7f3821ee37). This is a derived reading aid, not a second source of truth. Update the canonical register, then regenerate this view. No source/runtime tests executed during reconciliation. O means no completed implementation verified in the scoped engines/workstream, not proof that no historical prototype exists. X is external; see its acceptance notes. Existing feature groups and more detailed subrequirements can overlap; count is not a completion percentage.

## Never built / no completed implementation verified — 51

| ID | Priority | Feature | Acceptance / next step |
|---|---|---|---|
| M07 | P2 | Arbitrary team sizes, team-wide presets, bot fill | 3 strikers vs 10 wrestlers, unequal teams; independent of mechanics. |
| M08 | P1 | Actual online multiplayer rooms and matchmaking | Server authoritative, private codes, public match, reconnect/latency/anti-cheat, identity, moderation. |
| M10 | P3 | Original TTTC conceptual board / push-pull philosophy | Historical owner concept above techniques; board/game variants exploratory, not mandatory redesign. |
| C05 | P1 | Forward-up diagonal independent flying attack slots | Lead flying knee, rear flying kick distinct from straight up; currently upForward maps to up. |
| C06 | P1 | Stance switch, anatomical vs lead/rear semantics | Shared mirrored role mapping, side controls and stance-independent HQ. |
| C11 | P2 | Preset categories, share/import/export, cloud sync | Standard, Mix, Customize, Clear/None, defensive fallback; no hidden stats. |
| C18 | P2 | Longer sequences and richer gesture matching | Beyond 3 by approved design; joystick incidental diagonals and conflict policy. |
| S06 | P1 | True flying knee, flying kick and held-up roundhouse | No fake alias; actual air phase, root travel, landing, physical hit. |
| S13 | P2 | Controller rumble and striking audiovisual feedback | Contact-only strength/zone cues; device support; no damage rule change. |
| K08 | P0 | Independent hand ownership, release/strike/regrip | Actual occupied limbs, opponent block lanes, pair geometry constraints; no overlap. |
| K09 | P1 | Distinct body lock, overtie, extended crossface, Russian tie, overhook crank | Use verified taxonomy, distinguish HQ and stance; no unverified effect or universal counter. |
| G13 | P1 | Full guard, side control, north-south, alternate escapes | Only enable after legal transition, geometry, control attributes and source research. |
| G18 | P1 | Adjustable shot/follow/sweep/escape/control timers | One validated rules config, defaults freeze in match, lab only; no scattered overrides. Dec 13: Editable per-position timers and progress meters, no hard-coded final times; candidate values not owner-approved. |
| A04 | P1 | Per-fighter allowed move pools, custom sequences, weights | Independent of appearance, user frequencies and defensive fallback; no hidden damage. |
| A07 | P2 | Batch seeded matchup statistics, player-style analytics | 100s repeats, sample counts, control/strikes, no real-fight prediction. Dec 13: See Q14: seeded round-robin manifest exists separately; actual runner unverified. |
| A08 | P2 | Fight-study evidence-driven profiles and sequence replay | Verified technique frequency and confidence, distinguish simulation from evidence. |
| V09 | P2 | Additional celebrations, backflip, bow, cage climb | Actual clips and contact, no compulsory celebration during attacks. |
| V10 | P2 | Photo-to-avatar creator, personalized consenting likeness | Multi-view mesh/textures, optimization, consent, not talking avatar only. |
| V11 | P2 | Video/mocap-to-motion, paired retarget, phone pose feedback | Capture, reconstruct, validate root/contacts, original motion rights; coaching. |
| U03 | P2 | Fighter first-person POV | Play/Watch POV, awareness and accessibility; not Ref Cam. |
| U06 | P2 | Recorded licensed cheers, claps, chants and arena lighting | Synthesized ambience only currently; mobile audio mix. |
| E03 | P1 | Progressive resisting lessons, failure explanations | Distance, guard, combos, grip, reversals, positional challenges, state-driven feedback. |
| E05 | P2 | Fight footage recreation, Watch/practice/experiment | Video-verified events, HQ and actual source times; simulated output separate. |
| T02 | P1 | Canonical shared technique IDs, HQ, per-hand event ontology | Integrate Fighting project taxonomy; raw narration, timestamp/source version, entry/exit and confidence. |
| T03 | P2 | Deception/reaction and apparent vs actual movement analysis | Record opponent response, timing/outcomes and uncertainty; not simulated evidence. |
| T04 | P2 | Community contribution, correction, synchronized lessons and analytics | Studio auth, storage, moderation; consent and footage rights. |
| Q05 | P0 | Approved good/bad Gameplay Reference Library and regression video | Versioned clips, frame-by-frame review, exact inputs/settings and expected outcomes; preserve reference. |
| Q07 | P0 | Mobile/iPhone physical controller, FPS and visual signoff | Real hardware; no claim from mocked Chromium tests. |
| Q09 | P0 | Single common runtime and no mode-specific mechanical forks | Preserve reference feel; separate match policy, rendering, AI targeting; incremental parity, no wholesale substitution. |
| P01 | P1 | iOS app packaging, TestFlight, review/privacy/age rating | Classic first, licenses, disclosures, moderation, device QA; not submitted. |
| P02 | P2 | Accounts, saved configuration sync and data portability | Private preferences, authenticated storage, export/import, privacy. |
| M14 | P1 | Title matchmaking, events, championship defenses and career history | Schedule legal ranked fixtures, preserve result provenance and title eligibility; audit simulations do not alter career records. |
| M15 | P1 | Three judges, round scorecards and decision results | Implement 10-point must and effective impact-based criteria; deterministic evidence, KO/TKO/submission/draw/no-contest lifecycle; no raw control-only scoring. |
| M16 | P1 | Tale of the tape, event details and per-round fight statistics | Show actual stored profile age/height/reach/weight/stance and event metadata; missing data stays unknown; no fabricated stats. |
| M17 | P1 | Damage visualization and position-striking dashboard | Avatar head/body/leg received-contact map separate from damage units, position striking and opponent/round splits; use authoritative events. |
| M18 | P2 | Pound-for-pound rankings and cross-division history | Versioned cross-division comparison and movement history; methodology remains design work. |
| L07 | P0 | Stationary passive opponent maintains independent heading | Verify 360-degree orbit without auto-facing, independent camera/target selection, active tracking as distinct behavior; current exact status requires runtime test. |
| K12 | P0 | Strike-induced grip and open/close-clinch transitions | Record released/retained limb, legal strike, resulting grip or separation, regrip and opponent response; no automatic exit on every elbow. |
| G23 | P1 | Wrestling fundamentals and technique alternatives per graph edge | Research and label USA Wrestling stand-up, switch, short sit, mat return, ride, sprawl/snap/go-behind; verify sport-to-MMA adaptation and licensed paired animation. |
| Q13 | P0 | Independent audit department findings and regression workflow | Separate design, implementation and acceptance; durable finding IDs, expected vs actual, severity, commit, seed, configuration, video/trace, resolution and independent retest. |
| Q15 | P0 | Synchronized event-to-video replay and statistical exports | Record clock offsets, event IDs, coverage, evidence clips, raw JSON and CSV summaries; distinguish periodic recorder samples from authoritative events. |
| Q16 | P0 | Explicit never-built, partial, blocked and superseded backlog views | Single canonical register; filter by missing, review only, partial, verification and priority; retain historical superseded rules; no duplicate IDs. |
| T15 | P1 | Deception/reaction dataset, false starts and ambiguous outcomes | Track apparent vs actual action, response and timing, before/after grip/position, failed cases and evidence; implementation not verified in accessible sources. |
| T16 | P1 | Searchable research/technique knowledge base with aliases and provenance | Unify handout, custom labels, external curriculum and video-verified references; canonical IDs, alternative names, source/license/confidence, search and correction. |
| T17 | P1 | Narrated annotated lesson and clip storyboard pipeline | Before/after position overlays, arrows, pauses, script and source intervals; media rights and evidence status required; no finished video inferred from storyboard. |
| T19 | P1 | Fighter scouting, tendencies, matchup and situational position reports | Reusable opponent study workflow; distinguish observed tendencies from inference, versioned fight evidence, unknown rate, multiple bouts, source-specific timestamps; private scouting data not public. |
| T20 | P1 | Ground/standing positional network of verified techniques and outcomes | Evidence links across striking, clinch, wrestling, ground and escape; real-world edge distinct from game simplification, track failed/alternative paths. |
| T21 | P1 | Verified film-study to simulation and educational transfer | Translate approved observation to animation/AI/lesson requirements; separate source evidence from simulated outcome, configurable recreation and practice. |
| E06 | P2 | Concept-first fighting thesis and cross-style drill curriculum | Historical concept-first project: push/pull, six directions, distance, timing, rhythm, angles, energy and adaptability; technique mapping and drills; thesis/chapter work separate from gameplay. |
| E07 | P1 | Position attributes and recommended learning/training pathways | Expose allowed strikes, relative control, escape/reversal timing, pros/cons and context; distinguish game values from real-world research. |
| T22 | P1 | Knowledge ingestion from narrated educational clips and source verification | Register source, transcript, time anchors and claimed technique; compare visual evidence, uncertainty and conflicting sources before promotion to knowledge library. |

## Review or policy only — 14

| ID | Priority | Feature | Acceptance / next step |
|---|---|---|---|
| G14 | P1 | Turtle cover/crawl/tripod/turn-in and wrestling switch | Review reversal candidate; position-relative input, no unsupported animations. |
| V13 | P1 | Legacy source/asset private archive and originals | Agent reports local verified archive, no remote legacy source; private backup/readback pending. |
| U07 | P2 | Original logo, preserved design versions, branding | Historical image drafts; final approved files/version and app integration not verified. |
| M11 | P0 | Competitive 180-second rounds and round lifecycle | All ranked divisions use 180 simulated seconds; configurable round count and rest; preserve arcade timers. Candidate clock only on review branch. |
| M12 | P1 | Weight divisions and eligible league membership | Configurable weight classes, distinct league/division membership, stable fighter IDs independent of skin; review policy only. |
| M13 | P1 | Persistent competitive records and division rankings | Champion and contenders, rank changes, career records, unique match IDs, opponent quality and versioned ranking rules; Elo candidate is not UFC formula. |
| S14 | P0 | Guard penetration, partial contact and actual guard redirection | Use actual ordered swept guard/target contact, redirection and damage; raised guard alone never grants immunity. Existing shared interception is partial, new resolver review-only. |
| G19 | P0 | Side control default; front/side and rear entry routing | Front/side entry via existing half-guard clip to side control; rear body lock to turtle; half/full guard remain transient initially; candidate policy only. |
| G20 | P0 | Preferred advanced destinations and contextual back-to-mount edge | Two ordered favorites proposed; hold default when no eligible favorite; opponent-forced mount independent of favorites; physical clip/eligibility checks. |
| G21 | P0 | Linked transition clips, one turn, explicit ownership event | Chain half-guard pass, full-guard opening and rise-turn as appropriate; no extra timer per intermediate clip; lock committed transition and credit actual control/transition time without overlap. |
| G22 | P0 | Position-specific escape and reversal attributes and player-driven standup | Escape threshold lower than reversal, bottom strike resets own reversal, configurable timing; ordinary ground referee reset superseded by positional escape. Preserve special arcade and KO official. |
| Q11 | P0 | Authoritative blow-by-blow strike and victim event ledger | Record attempts, outcome, target zone, actual victim, damage, block/through guard, unique strike/contact IDs; multi-opponent attribution; candidate ledger not runtime wired. |
| Q12 | P0 | Exact clinch/position/control/transition time and role attribution | Track simulated intervals, per-position and opponent, voluntary vs forced transitions, no duplicate clocks; clip/control times explicit. |
| Q14 | P0 | Seeded round-robin personality audits and anomaly detection | 10 fighters 45 pairings, 20 fighters 190; swap sides, multiple seeds and runtimes; manifest candidate only; compare intent/opportunity/rates and forced outcomes. |

## Partial / discrepancy in both engines — 63

| ID | Priority | Feature | Acceptance / next step |
|---|---|---|---|
| M09 | P1 | Classic, realistic, Fight Lab, Academy product tracks | Shared engine, no separate mechanical fork; adjustable lab rules and product navigation. |
| C09 | P0 | Input dead zone, proportional movement, screen alignment | settings uses clinchScreenMovement only in duel; crowd uses screenMovement; identical replay needed. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| C15 | P1 | Sequence Watch/Test, actual controls, repeat and return | Passive arena practice exists; add opponents and isolated practice snapshots outstanding. |
| C16 | P0 | Independent exact technique execution, pursue and miss | Target lock and exact strike independent of manual bindings; invalid target/cancel parity, no auto-hit. |
| C17 | P1 | Contextual grappling sequences advance on real events | Current timed intents not guaranteed actual transitions; validate entry, reclose, shot, stand. |
| L01 | P0 | Directional stepping vs spinning/sliding | Duel cannonGait/clampWalk vs crowd planReferencePose; compare displacement, steps, feet. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| L02 | P0 | Forward/back/lateral circling and angle exits | Actual opponent-relative directions in all views; preserve approved small-fight feel. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| L03 | P0 | Level change, down guard, diagonal slow movement | Compare pelvis, speed, guard stance, directional response. |
| L04 | P0 | Fence radius, no walk-through, wall rotation/pressure | Circle collision unchanged; fence contact, no pin or teleport. |
| L05 | P0 | Foot planting, COM/off-balance, limb/torso constraints | Procedural approximations only; actual physical balance, joint bounds and collision. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| L06 | P0 | Same simulated timing at all counts and frame rates | Cannon 60Hz, crowd 30Hz; equivalent seconds/contact tolerance, dropped-step checks. |
| S01 | P0 | Jab, cross, stiff jab/cross and long reach | Shared drive; compare reach/damage/timing, stiff cross >= jab, preserve long variants. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S02 | P0 | Lead/rear hooks, body hooks, gazelle, overhand | Restore approved long hooks and exact trajectory; both sides and ranges. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S03 | P0 | Uppercuts, leaping punches, downward body punches | All existing exact IDs and alternate binding access; compare movement/contact. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S04 | P0 | Lead/rear teep, low kick, rotational body/high kick | Lead teep jab reach, rear longer, support pivot/high hip and head/shin contact; same timing. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. |
| S05 | P0 | Contextual close elbows and knees; hook row retained | Shared knee trajectory now exists; exact range, both sides, support foot and hit verification. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. |
| S08 | P0 | Spatial swept contact and per-victim deduplication | Duel collider samples vs crowd pose proxies; same target zones and first contact, no invisible hits. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. |
| S10 | P0 | Geometric guard / forearm interception and leg checks | Duel interception and low check vs crowd facing/chip; same ordering and leg response. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; native duel straight punches, contact sample cadence, leg checks and measured physical parity remain open. Crowd uses the reference actual leg-check geometry and shin intersection, guarded standing only; not automatic damage reduction. Dec 13: Existing shared geometric interception candidate is not proof of guard-through contact or equal physics; see S14. |
| S11 | P0 | Stationary guard bonus, angle and rotation mitigation | Guard chip 2.5/5 candidate; no damage for miss; compare both adapters. |
| S12 | P0 | Directional hit reactions, clean/block/stumble/KO | Duel physical impulse vs crowd render recoil; common reaction state/strength, no intersection. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| K01 | P0 | Range-gated entry extended→close, frame and release | Manual crowd entry, frame and release now use shared Actions state; no immediate unlink on button press. Actual pressure/fence timing, AI and rear entry parity remain open. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K02 | P0 | Matched follow 2/3s, unilateral angle and mutual retreat | Shared contest, Rapier diagnostic exception; actual reclose/angle behavior. |
| K03 | P0 | Persistent DOWN, UP defense, committed 1s shot | Latched intent across drift; valid defense resets; both down standing stall. Dec 13: Latest owner preference resets unfinished shot on resistance, not pause/accumulation; existing committed window needs explicit reconciliation. |
| K04 | P0 | Counter shot, opponent vs self entry, fence restraint | Prior crouch entry and counter behavior; no free takedown on own entry. |
| K05 | P0 | Six grip preferences, targets, occupied hands, cooldown | Neutral, wrist, collar/biceps, double collar, crossface, underhooks; knees and hand restrictions. |
| K06 | P0 | Timing/advantages and holder exits; grip persistence | Crossface 1, underhooks .5, cancellation 2/3; provisional .5/.85 holder; persist preference, reset active timers. |
| K07 | P0 | Replace first-selection priority with matchup resolution | Selection-order priority removed for contested choices; single custom vs classic retains custom, unresolved/same dual custom choices neutral classic visual, crossface/underhooks separate timing cancellation. Conservative provisional gameplay fallback, not researched physical coexistence or dominance. Full matchup/limb solver remains open. |
| K10 | P1 | Grip visual gallery, pros/cons, per-side metadata | Text exists; paired previews, exact limb usage, research and conditional selection. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K11 | P0 | Rear entry / takeover / mat return | Third-party rear takeover specific crowd; legal angle and reach, staged return, no teleport. Dec 13: Rear entry already exists in crowd; direct turtle route and passive heading need runtime parity validation; see L07/G19. |
| G02 | P0 | One-knee, rear lock, turtle return, back control | Escape/advance graph and pair animation; preserve mount→turtle. |
| G03 | P0 | Ground strike eligibility, damage/hold tradeoff | Top attack interrupts holding; ground kick restrictions and bottom turtle; actual contact. |
| G04 | P0 | Passive paired no reset, resisting stalemate reset | Latest owner override; actual 10s opposing control, progress/damage resets, no passive referee. Dec 13: Latest owner override: no routine referee standup for ordinary resisted ground control; player-driven escapes, see G22. Retain existing KO and arcade referee modes. |
| G05 | P0 | Up escape, contested rise, wall assist, scoot and rotation | Compare wall direction and speed ratio, no impossible shortcuts. |
| G06 | P1 | Down-away cover / down-toward hold | Provisional reduced damage; side-relative, position-specific visual/physical block. |
| G07 | P0 | Universal 2s bottom DOWN reversal and role swap | Bottom DOWN pilot 2s reverses roles in half guard, turtle, knee-on-belly and back-control; top hits do not cancel, top UP cancels pending sweep only. Mount/full guard, solo release, actual technique-specific animation and per-mode verification remain open. Dec 13: Existing two-second reversal pilot is not final: configurable position-dependent reversal longer than escape, bottom strikes reset; see G22. |
| G08 | P0 | Legal reversal/advance graph; continue down preferred top | Pilot landing only in existing supported poses; blend and rotate pair on role swap; no fake mount-to-full-guard. Complete legal advance graph and animation commitment remain open. Dec 13: Replace linear chain with side control/mount/turtle/north-south/back-control graph; see G19–G21. |
| G09 | P0 | Independent supine/turtle and top UP release | Top UP releases paired control, bottom retains actual independent pose and voluntarily rises; separate health/KO state. Solo scoot, turtle roll, broader AI and visual validation remain open. |
| G10 | P0 | Passive 3s untouched auto rise and contact restart | Passive solo opponent waits 3 untouched simulated seconds then staged 3s rise, actual landed strike resets untouched time. No health refill or immunity from posture. Contact and mobile acceptance remain open. |
| G11 | P0 | Ground reentry and pending extended clinch during rise | Standing player can re-enter nearby solo half guard/turtle or queue clinch until target upright and range eligible. Multi-target queue reservation and exact extended entry acceptance remain open. Exact queued target retained through crowd entry; revalidate range, eligibility, free pair and upright state; cancel invalid target. |
| G12 | P1 | Standing low kicks to independent grounded fighter | Standing manual DOWN kick selects true low kick against detached grounded target, with actual existing collision rules. Range, vulnerability and reaction acceptance pending. |
| G15 | P1 | Back-control time limit and offense policy | 10s competitive cap separate from passive drills; owner suggested limited strikes; research. Dec 13: Prior fixed back-control limit is superseded by configurable player-driven escape and reversal; provisional values only, see G22. |
| G17 | P1 | Real-time local joystick progress and contest oscillation | Local ring shows actual pilot reversal progress alongside shot/rise. Unsupported positions not presented as working; cancellation/reentry and additional transitions remain open. Independent rise shows actual recovery fraction. |
| R01 | P0 | KO immunity, recovery and health replenishment | Duel phased getup vs crowd fall/reset; attacker can continue, no damage or re-clinch until eligible. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| R02 | P0 | Original technical stand-up and visible staged recovery | Duel ordinary KO stages; crowd referee break uses frames, ordinary KO not equivalent. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| R04 | P0 | Queued KO protection, low health, clearance, wall avoidance | Most recent vs distance priority, speed ratio, 4 steps, actual clearance after arrival. |
| R05 | P0 | Stalemate warning, temporary official, separation animation | Genuine resistance only, correct warning and state, no passive reset. Dec 13: Ordinary ground stalemate standup superseded by player-driven network, retain historical implementation until migration; KO and special modes separate. |
| R06 | P1 | Incidental official contact, visible 50 HP and target | Physical contact all relevant modes; normal referee distinct from chaos. |
| A01 | P1 | Ten generic style tendencies and equal abilities | Skin-linked profiles provisional; boxer defensive clinch, wrestler shot; compare decisions. |
| A02 | P0 | Passive, defensive, grappler, clinch attacker, G&P, MMA | Intent policies shared; AI algorithms differ; no forbidden actions, all counts. |
| A05 | P1 | Per-slot grip/ground/escape preference and style builder | Human preferences exist, AI actual selected repertoire/route pending. |
| V04 | P0 | Canonical 17-part physical rig and full-body preview | Common segment dimensions; preview only, continuous weighted skin/hierarchy pending. |
| V05 | P0 | Actual weighted humanoid, textures, twist, finger/toe joints | Original or cleared CC0, rest/bone map, physical pose adapter; same skeleton all avatars. Original 53-joint weighted procedural reconstruction available; render transforms only, independent finger/toe motion, textures and physical constraints pending. |
| V07 | P0 | Live full-body animation retarget, blend, locomotion | Most imported clips viewer only; procedural combat, arm-only celebration; foot lock. |
| V08 | P1 | Celebration selection max3, per-profile and paired parity | Crowd actual playback partial; duel not equivalent, safe root/no immunity. |
| V12 | P0 | Asset license gate and recovered asset exposure remediation | CC0 clip hashes present; full allowlist/raw rights gate missing; PR3 hold, owner remediation. |
| V14 | P0 | Mobile LOD, geometry/texture budget and 21-fighter FPS | Instancing/segmented budget, device profiling not established. |
| E04 | P1 | Interactive technique/position library and paired demos | Search exists, physical paired demo, metadata and source evidence linkage pending. |
| Q03 | P0 | Matched deterministic replay and metric comparison matrix | Initial common command fixture; same initial states, ticks, targets and all moves still to implement. Automated per-strike standing passive replay across duel, crowd 1/2 and sampled 20; report actual gaps, first contact time and target damage, preserve disagreements, no false parity certification. |
| Q06 | P1 | Automated crawler-style play, scripted scenarios, replay suite | Existing browser scripts; complete scenario recorder, actual event assertions and repeatable captures. Automated per-strike standing passive replay across duel, crowd 1/2 and sampled 20; report actual gaps, first contact time and target damage, preserve disagreements, no false parity certification. |
| Q08 | P0 | Release version pin and isolated asset review | Main workflow pin generic and Avatar001 separately; release gating and single build later. |
| Q10 | P1 | Type checking, strict adapter contract and build validation | Vite/tests exist; no full strict tsc gate, normalized metrics API pending. |
| V15 | P0 | High-fidelity articulated original avatar validation | 53-joint skin/adapter reported separately; validate hands, skin weights, contact alignment, damage visuals, materials, 21-fighter budget and shared animation; no unverified release promotion. |
| P04 | P0 | Private asset and legacy archive verification and rights remediation | Preserve originals, confirm local backup, permission and licensing per asset; public exposure review; no destructive history changes without authorization. |

## Mixed / mode-specific — 11

| ID | Priority | Feature | Acceptance / next step |
|---|---|---|---|
| M03 | P0 | 1v1, 1v2 through 1v20, teams and melee | All 2–21 total; preserve smaller player team and no friendly fire. |
| M04 | P1 | Watch, AI player and focus camera | No human combat inputs; selectable focus and ref camera; same combat rules. |
| M05 | P1 | MMA series / roster campaign | Sequential opponents; retain selection; later campaign progression. |
| M06 | P1 | 3 lives, elimination, standings, timed match | Correct final hitter, tie and team victory; no death wording. |
| C10 | P1 | Named fighter presets and skin/toughness/preferences | Human local profiles exist; per-slot AI assignments and full persistence not equivalent. |
| S07 | P0 | Striking into clinch / third-party hits | Multi-victim real contact, no auto-unlink, correct angles and team filters. |
| G16 | P0 | Third-party top-fighter clinch→bottom turtle/top control | Owner latest multiplayer directive; legal pair takeover, actual contact, role reservation. |
| R07 | P1 | Ref hunt/arcade chaos, blast and immunity | Current blastHealth .5 vs owner 70% reduction; near-KO rule clarify; no ordinary blast. |
| R08 | P1 | Ref down retarget, wake rush again until fighter KO | Avoid downed ref pursuit; repeat loop, random respawn targets; crawl/mat return. |
| A03 | P2 | Diagnostic seek, retreat, pressure, active and vendor AI | Explicit diagnostic exclusions, no silent substitution; supported setting visibility. |
| A06 | P1 | Post-KO roam, celebrate, retarget on hit, nearest fallback | 5s/5–7 steps, interrupt on contact, same two-fighter support when applicable. |

## External Fight Study / archive requirements — 13

| ID | Priority | Feature | Acceptance / next step |
|---|---|---|---|
| T01 | P1 | Fight Study Studio upload/review, labels, filters and frames | Main branch pilot separately; hosted real data not verified; source-clock anchors, capture, dictation, exports. Dec 13: External main Studio source pilot verified by README/app/server inspection; live private media and mobile acceptance remain open. See T05–T14, T18–T22. |
| P03 | P2 | Original React/R3F/Replit recovery vs current Three.js | Preserve legacy code, don't switch engine or Godot without approval; current GitHub is authoritative. |
| T05 | P0 | Hosted private source library, media authorization and version verification | Studio pilot exists on main; authorize private source manifest, Dropbox read-only access, HTTPS, verified IDs/revisions/size, range playback and rights; live acceptance outstanding. |
| T06 | P0 | Mobile synchronized video/frame review, exact matching and slow playback | Studio pilot contains photo navigation, capture, manual anchors/matches and filters; verify real iPhone, source clock sync, slow/frame review, actual video bytes and persistence. |
| T07 | P0 | Durable versioned study storage, correction history and exports | Studio local/revisioned JSON pilot; live save/reopen, backups/conflict recovery, future accounts/database/security; never overwrite raw observation. |
| T08 | P0 | Source-clock registry and raw voice narration ingestion | v2 workbook protocol and Studio pieces exist; integrate unique source version, absolute numeric elapsed time, optional round/audio clock, raw transcript, replay/edit discontinuity. |
| T09 | P0 | Event-driven exchange boundaries and stable position intervals | v2 protocol/template exists; Studio integration unverified. One ENTRY and terminal EXIT/GROUND_TRANSITION; partial/occluded exchange explicit, no fabricated boundaries. |
| T10 | P0 | Custom HQ anatomical taxonomy and independent hand roles | v2 dictionary/template exists; integrate Right/Left HQ underhook/overhook independent of stance; near/far target side, palm/grip, head/torso pressure, cage role; overhook crank preferred name. |
| T11 | P0 | Before-action-after and opponent reaction evidence | v2 schema exists; implement app event links for grip change, release, strike, response, recovery and exit; voluntary vs forced only when supported. |
| T12 | P0 | Missing-field and boundary QA, targeted rewatch tickets | v2 workbook has rules and review windows; app implementation unverified. Flag orphan/double boundaries and required HQ fields; ±5 seconds initial review, expandable; audit issue resolution. |
| T13 | P0 | Documentation coverage versus visual verification scoring | v2 preliminary coverage exists; evolve to applicable event denominators and severity; confidence separate from completeness; unknown/unclear/unobservable not guessed. |
| T14 | P1 | Cross-fight metrics, denominators and comparison dashboards | v2 metric definitions and basic counts exist; advanced analysis needs verified sample; HQ usage, grip-to-strike association, control duration, switches, exits and response; no causal claims from sequence alone. |
| T18 | P0 | Jones–Teixeira pilot and verified dataset acceptance | Protocol requires one authorized excerpt 15–60s, anchored clock, exchange/state/event, QA, resolution or unobservable, storyboard; photo pack exists but actual footage acceptance remains unverified. |

