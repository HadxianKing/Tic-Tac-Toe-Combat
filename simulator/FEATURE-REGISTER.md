# TTTC — canonical feature and parity register

Generated from FEATURE-REGISTER.json. Update JSON then run `node audit-register.mjs --refresh` after reviewing changes. Do not hand-edit this view.

Baseline `05e35f1d7e61c50f76562c0c5f2705feff63f7ec`; generic release `a6356414c57fb09c42063b17ff0d2acf23a4b26f`; Avatar test `a6356414c57fb09c42063b17ff0d2acf23a4b26f`. Active simulator + published generic and isolated Avatar branch + review policies + Studio/legacy boundary. Not exhaustive historical chat access; unknowns stay open. I is code presence, not proof of parity.

**148 feature groups** (not a count of individual tests). I: 31 · mixed: 20 · O: 31 · P: 58 · R: 6 · X: 2. No full parity signoff claimed.

- I = Implemented (candidate)
- P = Partial / discrepancy
- O = Not implemented
- R = Review branch / policy only
- N = Mode-specific / N/A
- X = External application / archive

## Modes

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| M01 | Unified match settings and backend routing | I | I | P0 | All normal Cannon modes route to scalable runtime in review candidate; original duel retained via explicit legacy comparison URL, Rapier remains solo diagnostic. Camera based on fighter count. Actual feel/parity acceptance pending. |
| M02 | Play practice and unlimited recovery | I | I | P0 | Same player commands and health semantics; compare matched fixtures. |
| M03 | 1v1, 1v2 through 1v20, teams and melee | N | I | P0 | All 2–21 total; preserve smaller player team and no friendly fire. Tested compact roster editor and actual 360-degree preview merged. |
| M04 | Watch, AI player and focus camera | N | I | P1 | No human combat inputs; selectable focus and ref camera; same combat rules. |
| M05 | MMA series / roster campaign | I | N | P1 | Sequential opponents; retain selection; later campaign progression. Build 61: original opponent tactical IDs unchanged; individual anatomy across all matches. |
| M06 | 3 lives, elimination, standings, timed match | N | I | P1 | Correct final hitter, tie and team victory; no death wording. |
| M07 | Arbitrary team sizes, team-wide presets, bot fill | O | O | P2 | 3 strikers vs 10 wrestlers, unequal teams; independent of mechanics. |
| M08 | Actual online multiplayer rooms and matchmaking | O | O | P1 | Server authoritative, private codes, public match, reconnect/latency/anti-cheat, identity, moderation. |
| M09 | Classic, realistic, Fight Lab, Academy product tracks | P | P | P1 | Shared engine, no separate mechanical fork; adjustable lab rules and product navigation. |
| M10 | Original TTTC conceptual board / push-pull philosophy | O | O | P3 | Historical owner concept above techniques; board/game variants exploratory, not mandatory redesign. |
| M11 | 3, 2, 1 match start, 5 minute match clock, end-of-match stats screen and the tally across matches | N | I | P1 | Every match ends at 5:00 of match time, or sooner when one fighter or one team is left; the stats screen then shows every fighter by name with place, lives remaining, knockouts, revives and time survived, sortable, with details a tap away (strikes thrown and landed by kind, accuracy, damage, takedowns, reversals, ground control, clinch, defenses); the All matches tally adds every finished match by style with wins, win rate and what each style does better; the next match can run by itself after each one. With Teams ticked the screen also totals each team (still in, lives, knockouts, damage, takedowns, ground control, defenses, top fighter) and can sort fighters by team. Every match starts with a 3, 2, 1 count and runs by itself (Watch included); the clock starts when the count ends. In Play mode, after the player has lost every life the fight goes on to watch with a Skip to results button that ends the match there and cuts the stats. No Place column: time alive comes first and the whole list scrolls on a phone. A winner celebrates for about 3 seconds before the stats screen. Close on the results replays the same lineup with 3, 2, 1; Next match draws a new one. |
| M12 | Online mode: people on their own phones fight each other live through the game link | N | I | P1 | Mode Online opens the Online panel: Host a fight gives a 4-letter room code and a share link (?room=CODE); a friend who opens the link joins that room, or types the code; up to 4 people; no account. The host presses Start fight and everyone gets a fight between the people in the room, each on their own device seeing it from their own fighter (camera, controls, life bar, clock, stats screen with names). The host's game runs the fight; guests send their stick and buttons and get the moving parts back about 20 times a second, drawn 0.1 s behind for smooth motion. A friend who leaves is replaced by the computer; if the host leaves, guests are told and go back to Play. Connection: WebRTC through the free PeerJS service with its free relay, no account. |

## Controls

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| C01 | Six attack buttons and center clinch; single buffered slot | I | I | P0 | Same accepted/queued command IDs; new cross-adapter invariant test; timing comparison still needed. |
| C02 | 24 tap/hold/up/down primary assignments | I | I | P0 | Exact 24-slot matrix, contextual overrides, hold durations and input replay. |
| C03 | Keyboard, touch joystick and simultaneous attacks | I | I | P0 | Portrait and landscape touch; no control loss in crowd. |
| C04 | Xbox/PlayStation standard gamepad remap, disconnect | I | I | P1 | Browser mock evidence; physical iPhone controllers pending, Xbox360 not Bluetooth. |
| C05 | Forward-up diagonal independent flying attack slots | O | O | P1 | Lead flying knee, rear flying kick distinct from straight up; currently upForward maps to up. |
| C06 | Stance switch, anatomical vs lead/rear semantics | O | O | P1 | Shared mirrored role mapping, side controls and stance-independent HQ. KP-GUARD-001: matched foot/hip/shoulder/glove lead projection with settled orthodox/southpaw stance, shared Cannon baseline. Live switch UI remains open. |
| C07 | Unassigned commands, reset defaults, local persistence | I | I | P1 | None stays none in free context; contextual controls explicit. |
| C08 | Live menu labels, grip/ground hold menu and dismissal | I | I | P1 | Correct labels and contextual availability; no extra physical buttons. |
| C09 | Input dead zone, proportional movement, screen alignment | P | P | P0 | Shared standing/clinch/ground input and role-specific ground motion policy; 0.30s scoot cooldown. Prior directional candidate passed CI; combined build pending. |
| C10 | Named fighter presets and skin/toughness/preferences | I | P | P1 | Human local profiles exist; per-slot AI assignments and full persistence not equivalent. Build 61: select personalized Hadxian or any existing independently styled human preset; preserve saved roster selection, health and existing tactics. |
| C11 | Preset categories, share/import/export, cloud sync | O | O | P2 | Standard, Mix, Customize, Clear/None, defensive fallback; no hidden stats. |
| C12 | Global favorites and searchable technique selectors | I | I | P1 | Separate clip/position namespaces, searchable starred items; verify every selector, anatomical alias. |
| C13 | Custom named direction+button sequences | I | I | P1 | Two distinct directions minimum, final chord, 3s runtime; max three moves, default Back Down Forward+jab. |
| C14 | Record first, confirm repeat, direct save, local activation HUD | I | I | P1 | Compare traces; no other fighter HUD; exact input and cancel/retry. |
| C15 | Sequence Watch/Test, actual controls, repeat and return | P | P | P1 | Passive arena practice exists; add opponents and isolated practice snapshots outstanding. |
| C16 | Independent exact technique execution, pursue and miss | P | P | P0 | Target lock and exact strike independent of manual bindings; invalid target/cancel parity, no auto-hit. |
| C17 | Contextual grappling sequences advance on real events | P | P | P1 | Current timed intents not guaranteed actual transitions; validate entry, reclose, shot, stand. |
| C18 | Longer sequences and richer gesture matching | O | O | P2 | Beyond 3 by approved design; joystick incidental diagonals and conflict policy. |
| C19 | Knob menu with Standing, Clinch and Ground sections | N | I | P1 | Owner 2026-12-28: triple tap opens one menu on the section for the current situation (ground, clinch, standing); tabs switch sections; standing holds stance, clinch grips (kept if picked on the ground), ground positions. CLN-007 (owner 2026-12-29): radar ring on the joystick in clinch range, steady ring in a clinch; while it shows, a quick tap anywhere on the joystick counts as a knob tap (enter, push off, let go, triple-tap menu). Ground taps stay on the knob. |

## Movement

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| L01 | Directional stepping vs spinning/sliding | P | P | P0 | Duel cannonGait/clampWalk vs crowd planReferencePose; compare displacement, steps, feet. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| L02 | Forward/back/lateral circling and angle exits | P | P | P0 | Actual opponent-relative directions in all views; preserve approved small-fight feel. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| L03 | Level change, down guard, diagonal slow movement | P | P | P0 | Compare pelvis, speed, guard stance, directional response. |
| L04 | Fence radius, no walk-through, wall rotation/pressure | P | P | P0 | Circle collision unchanged; fence contact, no pin or teleport. |
| L05 | Foot planting, COM/off-balance, limb/torso constraints | P | P | P0 | Shared pose-based grounded obstacle sweep in duel/Cannon, scalable runtime and diagnostic Rapier; no precise individual foot collision or physical balance certification. Source-catalog blocker repaired; behavior tests pending. |
| L06 | Same simulated timing at all counts and frame rates | P | P | P0 | Cannon 60Hz, crowd 30Hz; equivalent seconds/contact tolerance, dropped-step checks. |

## Strikes

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| S01 | Jab, cross, stiff jab/cross and long reach | P | P | P0 | Shared drive; compare reach/damage/timing, stiff cross >= jab, preserve long variants. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; shared Cannon straight punches (Build 60); contact sample cadence, leg checks and measured physical parity remain open. KP-JAB-001: preserve trunk link lengths, rotate ribcage, bounded shoulder protraction. KP-GUARD-001: align baseline pelvis/ribcage with lead foot; shared connected straight-punch path. No stretched limbs or expanded contact radius. |
| S02 | Lead/rear hooks, body hooks, gazelle, overhand | P | P | P0 | Restore approved long hooks and exact trajectory; both sides and ranges. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; shared Cannon straight punches (Build 60); contact sample cadence, leg checks and measured physical parity remain open. |
| S03 | Uppercuts, leaping punches, downward body punches | P | P | P0 | All existing exact IDs and alternate binding access; compare movement/contact. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; shared Cannon straight punches (Build 60); contact sample cadence, leg checks and measured physical parity remain open. |
| S04 | Lead/rear teep, low kick, rotational body/high kick | P | P | P0 | Lead teep jab reach, rear longer, support pivot/high hip and head/shin contact; same timing. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. KP-HK-001: at head-kick apex, mirrored side-on chest, counter-swing of kicking-side arm, target-facing head, articulated kicking foot, and contact-capped rotation; verify visual deformation. Dec 21 owner amendment: nearly straight apex knee, counter arm beside hip in rotated torso frame; connected spine. Lead-teep automatic advance recalibrated 0.53→0.20 to maintain earlier jab/teep effective-range requirement after removing artificial jab reach. Build 57: preserve upward hip-knee-shin-toe line in true head-kick impact window even out of range; same-side wrist outside and slightly behind/below hip. Build 58 KP-HK-002: step and coil before lift, hips lead chest/arm release, same-side hand crosses face then arcs to low hip, return kicking foot before support-step recovery. Build 60: head-kick clean damage 40 and blocked 10; previous step, coil and apex tested. |
| S05 | Contextual close elbows and knees; hook row retained | P | P | P0 | Shared knee trajectory now exists; exact range, both sides, support foot and hit verification. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; shared Cannon straight punches (Build 60); contact sample cadence, leg checks and measured physical parity remain open. |
| S06 | True flying knee, flying kick and held-up roundhouse | O | O | P1 | No fake alias; actual air phase, root travel, landing, physical hit. |
| S07 | Striking into clinch / third-party hits | N | P | P0 | Multi-victim real contact, no auto-unlink, correct angles and team filters. |
| S08 | Spatial swept contact and per-victim deduplication | P | P | P0 | Duel collider samples vs crowd pose proxies; same target zones and first contact, no invisible hits. Shared full reference Cannon leg trajectory, support foot and hip rotation, nearest low-kick target, target eligibility and radii; sampling frequency/physical pose and measured effective range remain open. |
| S09 | Damage registry, toughness, contact vs miss | I | I | P0 | Common base damage, equal abilities, abs damage at 100–500% HP; compare clean/blocked. Build 60: both high kicks 40 clean and 10 active guard chip, prior clean/chip ratio retained; all other values unchanged. |
| S10 | Geometric guard / forearm interception and leg checks | P | P | P0 | Duel interception and low check vs crowd facing/chip; same ordering and leg response. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. Shared elbow/hook/extended/uppercut geometry and reference guard destinations; shared Cannon straight punches (Build 60); contact sample cadence, leg checks and measured physical parity remain open. Crowd uses the reference actual leg-check geometry and shin intersection, guarded standing only; not automatic damage reduction. |
| S11 | Stationary guard bonus, angle and rotation mitigation | P | P | P0 | Guard chip 2.5/5 candidate; no damage for miss; compare both adapters. |
| S12 | Directional hit reactions, clean/block/stumble/KO | P | P | P0 | Duel physical impulse vs crowd render recoil; common reaction state/strength, no intersection. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| S13 | Controller rumble and striking audiovisual feedback | O | O | P2 | Contact-only strength/zone cues; device support; no damage rule change. |
| S14 | Joystick defense: block, parry, slip, roll and combined sequences | N | I | P0 | Guard gesture (pulling back) picks a defense per incoming strike, weighted by strike family (straights slip/parry, hooks roll, body shots and kicks block); every defense possible against every strike. Read (guard started up to 0.4 s before the strike) raises active-defense odds; a shell (guard held 1.2 s or more) mostly blocks. Defense load from strikes in quick succession lowers success; back-to-back defenses chain (slip then roll, block then roll, roll then slip, parry then slip). Slips and rolls move the real pose target with feet planted; attackers aim where the head was. Failed slip/roll = clean hit with guard off the line; failed parry = one hand left; successful parry = no damage. Seeded so a fight replays the same. DEF-006 (owner request 2026-12-28): AI fighters in every mode except Passive roll each new strike at them once against their style profile guard value; a yes raises the guard for that strike and runs the same defense. Defensive mode keeps the guard up for every strike. DEF-007 (owner request 2026-12-28): opponent modes that override the style use MODE_GUARD levels (idle 0, defensive 1, retreat .60, grappler .45, clinch .40, clinch-attacker .35, pressure .30, ground-pound .30); nearest and hunt keep the style guard. DEF-008 (owner request 2026-12-28): while standing free, the upper diagonal away from the opponent is also the guard gesture (standingGesture); straight up stays up and the upper diagonal toward stays upward attacks. DEF-009 (owner 2026-12-28): style guard values boxer .70, counter striker .75, wrestler .35. DEF-010 (owner 2026-12-30): standing guard is measured from the screen direction away from the locked-on opponent (opponent position plus camera): straight away and up to 62 degrees either side guards, other directions keep the screen stick. MOVE-010 (owner 2026-12-30): no guard slowdown; backing away runs at 90% of forward. MOVE-011: a lower diagonal toward the opponent steps around him like the upper one, mirrored. MOVE-012: an invisible stance range at 2.0 m; beyond it free fighters move up to 1.35x faster by 2.8 m. CAM-006: follow cameras keep heads below the top 38% band edge. LOCK-001: the player locks on only within 2.5 m (twice the clinch range) and moves freely at open speed beyond it. CAM-007/008: Fixed (close) is the default; in a crowd it holds its heading, turns slowly, keeps its shown opponent while close and eases out. |
| S15 | Orthodox and southpaw stance; computer fighters switch stance | N | I | P1 | Owner 2026-12-28: everyone starts orthodox; player switches from the knob menu; computer fighters switch mid-fight by style tendency (STANCE_SWITCH), only while standing free outside punching range, more after three clean hits in 4 s. Strikes take the hand or leg from strikeSideIndex with the stance. |

## Clinch

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| K01 | Range-gated entry extended→close, frame and release | P | P | P0 | Manual crowd entry, frame and release now use shared Actions state; no immediate unlink on button press. Actual pressure/fence timing, AI and rear entry parity remain open. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K02 | Matched follow 2/3s, unilateral angle and mutual retreat | P | P | P0 | Shared contest, Rapier diagnostic exception; actual reclose/angle behavior. |
| K03 | Persistent DOWN, UP defense, committed 1s shot | P | P | P0 | Latched intent across drift; valid defense resets; both down standing stall. |
| K04 | Counter shot, opponent vs self entry, fence restraint | P | P | P0 | Prior crouch entry and counter behavior; no free takedown on own entry. |
| K05 | Six grip preferences, targets, occupied hands, cooldown | P | P | P0 | Neutral, wrist, collar/biceps, double collar, crossface, underhooks; knees and hand restrictions. |
| K06 | Timing/advantages and holder exits; grip persistence | P | P | P0 | Crossface 1, underhooks .5, cancellation 2/3; provisional .5/.85 holder; persist preference, reset active timers. |
| K07 | Replace first-selection priority with matchup resolution | P | P | P0 | Selection-order priority removed for contested choices; single custom vs classic retains custom, unresolved/same dual custom choices neutral classic visual, crossface/underhooks separate timing cancellation. Conservative provisional gameplay fallback, not researched physical coexistence or dominance. Full matchup/limb solver remains open. |
| K08 | Independent hand ownership, release/strike/regrip | O | O | P0 | Actual occupied limbs, opponent block lanes, pair geometry constraints; no overlap. |
| K09 | Distinct body lock, overtie, extended crossface, Russian tie, overhook crank | O | O | P1 | Use verified taxonomy, distinguish HQ and stance; no unverified effect or universal counter. |
| K10 | Grip visual gallery, pros/cons, per-side metadata | P | P | P1 | Text exists; paired previews, exact limb usage, research and conditional selection. Common Cannon foot planner/leg IK or range-dependent grip targets as applicable; root movement, physical constraints and actual visual parity remain open. |
| K11 | Rear entry / takeover / mat return | P | P | P0 | Third-party rear takeover specific crowd; legal angle and reach, staged return, no teleport. |

## Ground

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| G01 | Half guard entry, mount or knee-on-belly, turtle | I | I | P0 | Supported position choices only; same state, duration and physical pose. |
| G02 | One-knee, rear lock, turtle return, back control | P | P | P0 | Escape/advance graph and pair animation; preserve mount→turtle. |
| G03 | Ground strike eligibility, damage/hold tradeoff | P | P | P0 | Top attack interrupts holding; ground kick restrictions and bottom turtle; actual contact. GND-DMG-001 (owner 2026-12-30): ground punches do 60% of standing damage on top or underneath (mount and knee on belly keep 85%), ground elbows full standing damage; the second row of buttons throws lead and rear elbows in every ground position (was mount only, so it repeated the punches); with GRD-001's lean-in, the elbow pose in every position, a short crunch up for bottom elbows and a slightly wider ground elbow contact (.13), elbows land in every position except pinned under knee on belly, which keeps punches on both rows; computer fighters mix punches and elbows the same way. GND-DMG-002 (owner 2026-12-30): strikes from on top on the ground do their full standing damage (punches and elbows, every position; the bottom fighter covering up still softens them), strikes from underneath 60% (punches and elbows). |
| G04 | Passive paired no reset, resisting stalemate reset | P | P | P0 | Latest owner override; actual 10s opposing control, progress/damage resets, no passive referee. |
| G05 | Up escape, contested rise, wall assist, scoot and rotation | P | P | P0 | Compare wall direction and speed ratio, no impossible shortcuts. |
| G06 | Down-away cover / down-toward hold | P | P | P1 | Provisional reduced damage; side-relative, position-specific visual/physical block. |
| G07 | Universal 2s bottom DOWN reversal and role swap | P | P | P0 | Bottom DOWN pilot 2s reverses roles in half guard, turtle, knee-on-belly and back-control; top hits do not cancel, top UP cancels pending sweep only. Mount/full guard, solo release, actual technique-specific animation and per-mode verification remain open. |
| G08 | Legal reversal/advance graph; continue down preferred top | P | P | P0 | Pilot landing only in existing supported poses; blend and rotate pair on role swap; no fake mount-to-full-guard. Complete legal advance graph and animation commitment remain open. |
| G09 | Independent supine/turtle and top UP release | R | R | P0 | Keep bottom grounded, voluntary UP vulnerable rise, solo scoot and turtle roll; review policy only. |
| G10 | Passive 3s untouched auto rise and contact restart | R | R | P0 | Policy only, no KO immunity or refill; actual standing/ground transitions. |
| G11 | Ground reentry and pending extended clinch during rise | R | R | P0 | Reentry top half/turtle, queued extended tie only after upright animation and range recheck. |
| G12 | Standing low kicks to independent grounded fighter | O | O | P1 | Actual contact during prone/rising; no damage to genuine KO. |
| G13 | Full guard, side control, north-south, alternate escapes | O | O | P1 | Only enable after legal transition, geometry, control attributes and source research. |
| G14 | Turtle cover/crawl/tripod/turn-in and wrestling switch | R | R | P1 | Review reversal candidate; position-relative input, no unsupported animations. |
| G15 | Back-control time limit and offense policy | P | P | P1 | 10s competitive cap separate from passive drills; owner suggested limited strikes; research. |
| G16 | Third-party top-fighter clinch→bottom turtle/top control | N | O | P0 | Owner latest multiplayer directive; legal pair takeover, actual contact, role reservation. |
| G17 | Real-time local joystick progress and contest oscillation | P | P | P1 | Local ring shows actual pilot reversal progress alongside shot/rise. Unsupported positions not presented as working; cancellation/reentry and additional transitions remain open. |
| G18 | Adjustable shot/follow/sweep/escape/control timers | O | O | P1 | One validated rules config, defaults freeze in match, lab only; no scattered overrides. |

## Recovery

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| R01 | KO immunity, recovery and health replenishment | P | P | P0 | Duel phased getup vs crowd fall/reset; attacker can continue, no damage or re-clinch until eligible. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |
| R02 | Original technical stand-up and visible staged recovery | P | P | P0 | Duel ordinary KO stages; crowd referee break uses frames, ordinary KO not equivalent. Dec 12: common directional transform, anatomical strike side, swept guard helper/reaction duration and staged crowd KO render path as applicable; still partial. |

## Referee

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| R03 | Live ordinary referee toggle and independent Ref Cam | I | I | P1 | No reset; actual viewpoint and exclusion, local movement. REF-002 (owner 2026-12-31): at a knockdown the referee moves the other fighters back to 1.5 m from the downed fighter (was 3 m); the chaos shockwave keeps its 6 m reach. REF-003 (owner 2026-12-31): while the referee moves the player back, the joystick still steers sideways and strikes still go out, but nothing carries the player toward the downed fighter. |
| R04 | Queued KO protection, low health, clearance, wall avoidance | P | P | P0 | Most recent vs distance priority, speed ratio, 4 steps, actual clearance after arrival. |
| R05 | Stalemate warning, temporary official, separation animation | P | P | P0 | Genuine resistance only, correct warning and state, no passive reset. |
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
| A07 | Batch seeded matchup statistics, player-style analytics | O | O | P2 | 100s repeats, sample counts, control/strikes, no real-fight prediction. |
| A08 | Fight-study evidence-driven profiles and sequence replay | O | O | P2 | Verified technique frequency and confidence, distinguish simulation from evidence. |
| A09 | Varied ground decisions and every opponent mode at every fighter count | N | P | P0 | Owner direction 2026-12-28. GAI-001: computer fighters on top and underneath pick seeded plans of one to three tactics (rise, sweep, stall, cover, hold, strike, pin, ride, stand up), weighted by style and position, so crowd and 1 v 1 fights reach half guard, turtle, one knee, rear body lock, mount, knee on belly and back control, with sweeps. Cause found: the AI always pinned on top and always rose underneath, so mount, back control and sweeps could never trigger. CLN-005: a fighter asking for the takedown pulls an extended tie to close range (the both-lean-in stalemate held 1.04 m forever, so 1 v 1 computer fights never reached a takedown). MAT-004/VOL-005: blends between ground positions lift bodies above the mat and standing fighters step back off a ground pair. Retreat / spacing opponent removed (owner). EVA-001: defensive opponent mixes pulling away and takedown defence in the clinch. MODE-001/002/003: clinch modes retarget a free opponent when theirs is busy; computer grapplers mix shoot / defend / neither against each other; only Fight nearest (and MMA) use each skin's style profile, every other mode applies the same way to all. TEAM-001/002/003: Teams starts unticked; team numbers in the foot rings and red / green bars per team. GUIDE-001: arrow beside Opponent opens a description of every choice. CAM-005: on the ground Fighter POV keeps the eye out of the opponent's hips, belly, chest, head and thighs. CAM-006: the eye moves in front of the fighter's own head along the view, so his own hair never fills the picture. MODE_STYLES: Approach + strike gives every opponent one striking style (no clinch or shots), the clinch modes one clinching style; DEF-005 now uses Fight nearest for its boxer. GUIDE-002 (owner): the Opponent menu starts Passive, Defensive / evasive, Grappler, Ground and pound. DEF-007 hunt guard .40 to match MODE-003; retreat guard level removed. FFA-001 (owner 2026-12-30): every Opponent mode is a free-for-all unless Teams is ticked; each computer fighter goes after the nearest opponent instead of only the player (nearestTarget no longer sends non-Default modes at fighter 0). With Teams ticked the computer fighters only go after the other team, so a player who wants everyone on them ticks Teams. The Opponent guide says so for every choice. GAI-004 (owner 2026-12-30): grappling styles (poundOnTop: wrestler, BJJ, control grappler, mixed counter grappler) strike while they pin on top in mount, knee on belly, back control and one knee (not while working up from half guard, turtle or the rear body lock), every 1.5 to 1.9 s (GAI-005: their strike plans on top use the same pace), so the bottom fighter's 2 s life refill never starts but one takedown from full life costs about half the life bar (46% on average in 1 v 1 study fights). |
| A10 | Style fighter brains and Characters Default style | N | P | P0 | Owner direction 2026-12-28. BRAIN-001: every character fights with one full fighter brain built from the vendored RFC FighterAI decision model (MIT): strikes picked by distance (outside, kicking, boxing, pocket, clinch), distance kept per style, counters, an angle out after striking, swarming a hurt opponent and backing off to circle when its own life is low (the game has no stamina). Each of the 10 styles is tuned from STYLE-BRAINS.md: boxers never kick, kickboxers hold kicking range and knee in the clinch, grapplers tie up and shoot, Balanced MMA mixes striking, clinching and wrestling evenly. MODE-004: MMA, Fight nearest and the RFC demo opponent are one choice, Characters Default style; Teams decides who fights whom. CLN-006: Approach + clinch and Active clinch folded into Clinch attacker, which drives the opponent in spells. GUIDE-002: Opponent menu in the owner's order. MAT-005: a skin knee pushed under the mat mid-move turns up. CLN-007: two computer fighters in a clinch no longer freeze pushing into each other or into the fence: one drives, the other moves with it, and a pair at the fence travels along it. BRAIN-002 (owner 2026-12-30): Muay Thai clinch knee 7 / elbow 4 / drive 1 / break .5 with clinch strike chance .95; kickboxer knee 5 / break 4 (.85); control grappler knee 3 (.75). BRAIN-003 (owner 2026-12-30): wrestler, BJJ and control grappler output .50 with a cross and hooks on their feet, still below boxer, pressure boxer, kickboxer, Muay Thai and balanced MMA. |
| A11 | Reversals from every ground position and getting up when left alone | N | P | P0 | Owner direction 2026-12-29. REV-001: the bottom fighter can reverse every ground position: half guard and knee on belly sweeps land on top in half guard; the mount upa lands in the guard and passes to half guard (no full guard pose yet, so the pass is immediate); turning in from back control lands on top in half guard; the turtle switch ends on top of a turtle; the switch from one knee and the standing switch take the back in the rear body lock. GU-001: a fighter left alone on the mat (the top fighter neither holds down nor strikes) gets up on his own after the usual 10 s stall window, in every mode (owner moved it from 3 s). GAI-002: BJJ sweeps hardest from the guard positions, wrestlers and the control grappler switch and stand up from turtle, one knee and the rear body lock, and both still get up. |

## Characters

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| V01 | Ten skins, color/hair/beard customization | I | I | P1 | Preserve original art; no altered physical ability; live crowd skin swap currently rebuilds. Build 61: owner approved Model A as ordinary human body. Ten independent appearance palettes, no locs except personal Hadxian, existing profile IDs and physics retained; actual roster preview and all canonical gameplay slots use the same weighted source. Fine individuality, visual deformation and physical-mobile acceptance remain open. |
| V02 | Original athletic smooth segmented prototype | I | I | P1 | 17 parts; automated swaps preserve state; visual and mobile signoff pending. |
| V03 | Avatar 001 playable original detailed skin | I | I | P0 | Avatar 001 default player on common build when generated package is available; off/player/all; detach before style/load; no combat writes. Visual contact, deformation and performance not accepted. Personal v1 model stored and validated on prior branch; unified candidate must verify exact model hash and active skin. Likeness, mobile and full combat acceptance remain open. Character Studio exact-mesh inspection, local candidate comparison and review export implemented; browser review pending. Tested active-avatar preview and separate unapproved anatomical mesh comparison merged. Body-first two-slot comparison, shape-only view, 15-item owner review with corrections and asset identity; legacy local import subject to rights, no gameplay approval. Owner selected A and C only; B01 retired from active generation, publishing and selection, historical source retained. Synchronized A/C inspection with automatic Vanguard game-asset loading, native clips and one-click experimental gameplay; optional exact local override. Owner directed hosted game integration on 2026-12-16. No standalone original GLB download; browser game asset remains extractable, Adobe-specific browser delivery clarification not obtained. No approved combat deformation. On 2026-12-21 owner authorized Model A and C gameplay exposure; exact anatomical source and appearance derivative share 163-to-17 mapping, direct distinct matchup/swap, original fallback, no physics changes. Independent deformation and physical-mobile checks remain open; reusable body components are not separated yet. Build 53 owner visual rejection: side-profile volume, wrists and guard require revision. Candidate adds anatomical hand frames, relaxed curled fingers, wrist/forearm continuity, modest sagittal volume and a tucked default stance while retaining sources and collision shapes. Owner visual reapproval required. Build 55 candidate corrects over-flexed default elbows and squat, improves chest/limb side volume and shoulder girdle coupling, and provides optional clear 1v1 real-game review; visual approval remains open. Build 55 owner rejects lumbar extension, kick apex and clavicle folding. Build 56 shared motion correction and bounded shoulder helper; no final rig sign-off. Build 60: native Hadxian/Vanguard arm/foot lead ordering and shared Cannon stance correction; owner visual evaluation still required. Build 61: owner approved Model A as ordinary human body. Ten independent appearance palettes, no locs except personal Hadxian, existing profile IDs and physics retained; actual roster preview and all canonical gameplay slots use the same weighted source. Fine individuality, visual deformation and physical-mobile acceptance remain open. |
| V04 | Canonical 17-part physical rig and full-body preview | P | P | P0 | Common segment dimensions; preview only, continuous weighted skin/hierarchy pending. |
| V05 | Actual weighted humanoid, textures, twist, finger/toe joints | P | P | P0 | Original or cleared CC0, rest/bone map, physical pose adapter; same skeleton all avatars. Original 53-joint weighted procedural reconstruction available; render transforms only, independent finger/toe motion, textures and physical constraints pending. Personal v1 model stored and validated on prior branch; unified candidate must verify exact model hash and active skin. Likeness, mobile and full combat acceptance remain open. Hero v2 requires new sculpt, surface materials and deformation review; v1 remains rejected visual baseline. Reference transfer 01 committed with front shorts UV and approximate face colors; not a finished likeness or gameplay skin. Body-first two-slot comparison, shape-only view, 15-item owner review with corrections and asset identity; legacy local import subject to rights, no gameplay approval. |
| V06 | Licensed imported animation viewer, actual track audit | I | I | P1 | 17 manifest entries audited separately; no static mesh treated as animation. |
| V07 | Live full-body animation retarget, blend, locomotion | P | P | P0 | Most imported clips viewer only; procedural combat, arm-only celebration; foot lock. |
| V08 | Celebration selection max3, per-profile and paired parity | P | P | P1 | Crowd actual playback partial; duel not equivalent, safe root/no immunity. |
| V09 | Additional celebrations, backflip, bow, cage climb | O | O | P2 | Actual clips and contact, no compulsory celebration during attacks. |
| V10 | Photo-to-avatar creator, personalized consenting likeness | O | O | P2 | Multi-view mesh/textures, optimization, consent, not talking avatar only. Local reference and replacement GLB comparison implemented; photo-to-mesh reconstruction still open. Private multi-view intake and explicit local job export added; automatic generation, retarget and activation still open. The owner's own fighter is sculpted from his photos with free tools (MakeHuman CC0 sliders, then a Blender outline sculpt), painted from his photos, plays on the skeleton at his proportions and is the default player fighter. |
| V11 | Video/mocap-to-motion, paired retarget, phone pose feedback | O | O | P2 | Capture, reconstruct, validate root/contacts, original motion rights; coaching. |
| V12 | Asset license gate and recovered asset exposure remediation | P | P | P0 | CC0 clip hashes present; full allowlist/raw rights gate missing; PR3 hold, owner remediation. |
| V13 | Legacy source/asset private archive and originals | R | R | P1 | Agent reports local verified archive, no remote legacy source; private backup/readback pending. |
| V14 | Mobile LOD, geometry/texture budget and 21-fighter FPS | P | P | P0 | Instancing/segmented budget, device profiling not established. |
| V15 | Optional full hierarchical humanoid skeleton for the anatomical skin | P | P | P0 | Owner direction 2026-12-26: replace the 17 glued rigid blocks with a detailed humanoid skeleton that can take any human motion. 105 joints from the 163-bone Model A bind pose (clavicle, scapula, 5 spine, 3 neck, jaw, eyes, upper/lower arm and leg twist, 4 metacarpals and 15 finger joints per hand, 14 toe joints per foot) with anatomical swing/twist joint limits; hips are a free root. The combat 17-part pose steers the skeleton (spine distribution, clavicle carry, two-bone IK with hinge axes, thorax turn for reach, twist sharing, outward elbows, knees over planted toes, hand shapes, toe floor contact); skin bones are placed hierarchically from it. Combat proportions keep physics lengths, reach and contact unchanged. Physics blocks are placed from the skeleton (hit volumes) for moves authored on the skeleton: backflip and handstand celebrations, and imported VRMA/KayKit clips retargeted full-body. Opt-in: the Build 61 block glue stays the default; the skeleton is chosen in Fighter settings > Body rig (saved in the browser) or with ?rig=skeleton. Full-body playback of imported celebration clips applies only with the skeleton chosen; backflip and handstand are new celebration options in both rigs. Owner visual approval, browser/mobile performance and gameplay authored on the skeleton (strikes from motion capture) remain open. Owner request 2026-12-26: a likeness body option (Body rig: Likeness body) uses proportions measured from the owner turnaround sheet (upper arm x1.24, forearm x0.865, thigh x1.064, shin x0.88 of the Model A bones, slightly fuller limbs) and vertex colours projected from its front, side and back views (public/models/hadxian-hero-reference/likeness-colors.bin, sRGB). Gameplay keeps the physics lengths, so the likeness fist can stop up to about 8 cm short of the hit glove on a full straight punch. It is a painted likeness, not a photoreal scan. Owner review 2026-12-26 fixes: planted feet turn into a fighting stance on the skin (lead toes ~15 degrees, rear toes ~45 degrees toward the rear side, from the fighter facing) so knees track over the toes instead of caving in; skeleton drives bridge the 6 mm see-through slits between the Model A shorts shell and the skin at the waistband and both leg hems (skeleton/model-a-seams.json, 212 triangles, mesh closed); the likeness front shorts panel uses a 512 px texture rebaked from the sheet instead of the 96 px original. Owner review 2026-12-26 (robotic stance): a living layer on the skin (RIG-LIFE-001: breathing, trunk sway and head micro-motion on unrelated frequencies, a 5.5 degree hip hinge with the gaze kept level, rear heel raised 14 degrees onto the ball of the foot). skeleton-record.mjs plays the built game in headless Chrome and saves stills and videos from front, side, three-quarter and rear-side views for review. RIG-STANCE-002: with a skeleton body chosen (skeleton or likeness), fighters guard 7 cm taller through MMAStrikerStyle tttcStanceLift (knees about 25-45 degrees instead of 50-60); the block rig keeps the published stance. Game modes: the likeness applies to the owner fighter (Model A · Hadxian) only; other skeleton-capable bodies run on the full skeleton with their own look and Vanguard stays on its block glue. Stance and living layer fade out when the fighter is not upright (clinch drops, ground, knockdowns). |
| V20 | Opponents dressed by style with their own looks, random lineup and the Fighters sheet | I | I | P1 | Each style wears its own gear (trunks, Muay Thai shorts and wraps, singlet and shoes, rash guard, kickboxing pants, spats) and every opponent has its own skin tone, hair, beard, eyes and face shape; player 1 stays the player; Random slots get a new style and look each match; Customize picks stay for their size until made random; the Fighters sheet offers Customize beside each size; tapping a Customize card previews that fighter. Teams sits at the top of the Fighters list (unticked = no teams); a match starts with 3 lives. With Teams ticked, Customize cards take the team colour (team 1 red, team 2 green). Customize picks for one size never copy into other sizes; All skins draws every style with its own look. Customize lists odd-numbered fighters left and even right, cards at normal size. The Fighters list and Customize scroll right away; big lineups load without freezing the page. The cage size follows the fighter count (4 or fewer small, 5 to 10 medium, more than 10 large) and a later Arena pick stays. The Fighters list and Customize scroll with a finger on any button. The Fighters button and Customize only say whether Teams is ticked. With Teams on, the Team switch on a Customize card moves that fighter to the other team, keeping number and pick, and the match uses the new team sizes; Teams starts ticked. Team 1 is green and Team 2 red in Customize, the Team switches and the life bars. Outfits are drawn per pixel with clean edges and no skin under the shorts, bodies show lean muscle definition, and fabric, leather and skin read differently. Every fighter wears open-finger MMA gloves with a wrist strap that ends at the wrist. |
| V21 | Customize any fighter's look from every part in the game (Hadxian default, Random, Default) | I | I | P1 | Hadxian King stays the default fighter. Customize beside every fighter picker (and in Your fighter) opens a step-by-step builder: face and build (his sculpt or any style), skin (his photo skin or ten tones), haircut (his braids or nine cuts), hair colour, beard and moustache (his own or nine), eyes, outfit (his shorts or seven outfits), colours, gloves, wraps and shoes, with Back/Next, a live 3D preview, Random from every part and Default back to that fighter's own look. Edited looks are saved on the device per fighter and used wherever that fighter is picked, computer opponents included; random opponents keep their own variety. A look never changes how a fighter fights. Built looks travel in the fighter id, so Online guests show their own look. Your card reads You and its name box shows your fight name. The card preview plays the card's celebration now and then, and the celebration picker names it. Offensive names are refused (NAME-004); the same name twice is fine. |

## Presentation

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| U01 | Full body/feet camera, portrait/landscape, lock sides | I | I | P0 | Framing and directional consistency; no camera effect on mechanics. |
| U02 | Arcade/cinematic/fixed-close/orbit and referee camera | I | I | P1 | All views common; Fixed (close) tracks player plus current combat/ground/sequence target, excludes other fighters from fit but leaves them active and visible. Retain full-body fit on portrait/landscape and arena-wide Arcade/Cinematic; Ref Cam unchanged. |
| U03 | Fighter first-person POV | I | I | P1 | Fighter POV from player native head position/facial direction, stable horizon and wider lens, live forward movement and unchanged combat gestures. Keep external Ref Cam independent. Rapier diagnostic uses physical head and opponent-facing approximation. |
| U04 | MMA octagon, posts/top rail, diamond mesh and sizes | I | I | P1 | No changed physics boundary; fade camera side, physical visual approval pending. |
| U05 | Tiered stands, animated audience, takedown/KO/low HP | I | I | P1 | 480 instanced audience, event counters; audio gesture/volume/mute. |
| U06 | Recorded licensed cheers, claps, chants and arena lighting | O | O | P2 | Synthesized ambience only currently; mobile audio mix. |
| U07 | Original logo, preserved design versions, branding | R | R | P2 | Historical image drafts; final approved files/version and app integration not verified. |
| U08 | Your fighter's own first, last and fight name (default Hadxian "The Almighty" King), saved on the device and ready for online play | I | I | P2 | Tapping your name on the life bar or Edit name on the Customize card opens a form with first, last and fight name; Save keeps it on the device and it comes back after a reload; Use default restores Hadxian "The Almighty" King; an empty first name is refused; names are cut to 20/20/24 characters and only letters, numbers, spaces, apostrophes, hyphens and full stops are kept; the name shows on the life bar (fight name), the Customize card and the stats screen (full name with (you)); Watch mode keeps skin names. |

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
| T01 | Fight Study Studio upload/review, labels, filters and frames | X | X | P1 | Main branch pilot separately; hosted real data not verified; source-clock anchors, capture, dictation, exports. |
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
| Q06 | Automated crawler-style play, scripted scenarios, replay suite | P | P | P1 | Added browser routing and avatar actions at 2/3/6/20/21 fighters, retained legacy browser regression explicitly; common-runtime tests do not establish exact contact or visual equivalence. Tested roster editor and photo intake plus hero inspection incorporated into combined regression. |
| Q07 | Mobile/iPhone physical controller, FPS and visual signoff | O | O | P0 | Real hardware; no claim from mocked Chromium tests. |
| Q08 | Release version pin and isolated asset review | P | P | P0 | Main workflow pin generic and Avatar001 separately; release gating and single build later. |
| Q09 | Single common runtime and no mode-specific mechanical forks | O | O | P0 | Preserve reference feel; separate match policy, rendering, AI targeting; incremental parity, no wholesale substitution. |
| Q10 | Type checking, strict adapter contract and build validation | P | P | P1 | Vite/tests exist; no full strict tsc gate, normalized metrics API pending. |
| Q20 | Speed: lighter far opponents, sharpness that follows the phone, and a speed check that fails slower fights | N | I | P1 | Opponents farther than 5.5 m draw a half body and farther than 9 m a quarter body (same points, skin, bones), wearing their look baked into point colours with a plain material; the player's own fighter always keeps the full body and shader. Hair and beard noise is skipped below the jaw. Sharpness steps 1.5, 1.25, 1.0 pixels per point only while frames stay slow, and back up. ?perf measures each part of a frame; speed-test.mjs fails when the 21-fighter frame passes its budgets (draw calls, triangles, shaders, body, hair and glove size, fighter drawing cost against the empty arena). |

## Release

| ID | Feature | Duel | Crowd | Priority | Acceptance / next action |
|---|---|---|---|---|---|
| P01 | iOS app packaging, TestFlight, review/privacy/age rating | O | O | P1 | Classic first, licenses, disclosures, moderation, device QA; not submitted. |
| P02 | Accounts, saved configuration sync and data portability | O | O | P2 | Private preferences, authenticated storage, export/import, privacy. |
| P03 | Original React/R3F/Replit recovery vs current Three.js | X | X | P2 | Preserve legacy code, don't switch engine or Godot without approval; current GitHub is authoritative. |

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

**Appearance IDs:** classic, boxer, muay-thai, kickboxer, bjj, wrestler, topknot, undercut, chinstrap, mustache, hadxian.

**Registered motion clips (17):** idle (CC0-1.0), walk (CC0-1.0), run (CC0-1.0), jog (CC0-1.0), punch (CC0-1.0), hit (CC0-1.0), death (CC0-1.0), jump-start (CC0-1.0), jump-loop (CC0-1.0), jump-land (CC0-1.0), dance (CC0-1.0), cheer (CC0-1.0), wave (CC0-1.0), lie-down (CC0-1.0), lie-stand (CC0-1.0), floor-sit (CC0-1.0), floor-rise (CC0-1.0). Viewer registration does not establish combat use.

### Actual settings inventory

| Setting ID | Static options (dynamic selectors marked separately) |
|---|---|
| `gameMode` | play, watch, online, mma |
| `engine` | cannon, rapier |
| `crowdCount` | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, all |
| `arenaSize` | small, medium, large |
| `matchLives` | 0, 3 |
| `ai` | idle, defensive, grappler, ground-pound, clinch-attacker, hunt, pressure, nearest, refhunt |
| `camera` | arcade, cinematic, fixed, orbit, referee, firstperson |
| `toughness` | 1, 2, 3, 4, 5 |
| `fighterVisual` | arcade, athletic |
| `modelAVariant` | personal, base |
| `avatarScope` | roster, off, player, all, compare |
| `avatarRig` | blocks, skeleton, likeness |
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
| `speed` | 1, 2, 4, .5, .25 |

### Code dependency and adapter inventory

- Shared local imports (22): `./actions`, `./arena-rules`, `./body-volumes`, `./clinch-motion`, `./combat-shared`, `./combinations`, `./defense`, `./gait`, `./grapple`, `./grapple-policy`, `./grapple-poses`, `./grips`, `./impact`, `./melee-contact`, `./official`, `./official-contact`, `./profiles`, `./recovery`, `./skins`, `./vendor/rfc/src/fighter/RagdollFighter.js`, `./vendor/rfc/src/fighter/kinematics/LimbKinematics.js`, `./wrestling-intent`.
- Duel-only local imports: `./vendor/rfc/src/ai/FighterAI.js`, `./vendor/stick-steel/lib/rig/physics`.
- Crowd-only local imports: `./celebrations`, `./core`, `./defense-brain`, `./defense-pose`, `./fighter-brain`, `./ground-ai`, `./looks`, `./match-stats`, `./referee-blast`, `./roster`, `./skeleton/humanoid`, `./stance-brain`.
- Duel named functions (50): boundedInput, relativeInput, seekInput, createLab, setSkin, setVisualStyle, rootRotation, rootPoint, initGait, gaitFeet, cannonGait, cameraBodyPoints, bodyPoints, cameraFocus, fighterEye, footPositions, sync, handPositions, targetPair, attackState, sideIndex, toward, kickGoal, cannonClinch, cannonPush, rapierHands, bodyAt, strikeSample, fall, capturePose, applyRise, recover, advanceRise, checkPose, impact, sequenceTargetValid, sequenceStrike, action, beginGround, finishGround, refereeGround, startRefBreak, stepRefBreak, groundStep, step, release, perturb, pose, metrics, dispose.
- Crowd named functions (39): crowdRoster, nearestTarget, bound, lifeBarColor, createCrowd, finishDefense, startVictory, knockDown, unlink, link, direction, resetStrikeContacts, gripAllows, begin, startGround, rearEntry, sequenceTargetValid, beginSequence, endSequence, sequenceStrike, action, actionFor, groundStrikeArm, poseStrike, step, knockdownPose, sync, faceBars, metrics, setVisualStyle, setSkin, cameraBodyPoints, bodyPoints, cameraFocus, fighterEye, dispose, fadeOfficial, metricsFor, netMeta.

### Per-mode acceptance matrix

Every feature has an explicit modeEvidence object in the canonical JSON for duel-1v1, crowd-1v1, crowd-1v2, teams-3v3, teams-10v10, crowd-1v20, watch, lives/chaos, training, avatar001, rapier-diagnostic, physical-mobile. Absence of a verified scenario remains **not certified**, not a passing checkbox. Current evidence entries:

- C01: duel-1v1 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v1 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v2 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999; crowd-1v20 — AUD-C01 command/queue invariant: simulation step passed CI 49069405999.
- V15: crowd-1v1 — Local only 2026-12-26: backflip and handstand celebrations run on the skeleton in headless tests; browser and owner review pending..
- S14: crowd-1v1 — lab DEF-005 (75 s scripted fight against a boxer AI, guard held vs not); crowd-1v20 — lab DEF-006 (1v5 free-for-all, AI defense rate tracks style guard).
- A09: crowd-1v1 — Local only 2026-12-28: computer 1 v 1 reaches takedowns and ground positions headless.; crowd-1v2 — Local only: mode check 1 v 1 to 1 v 10, Teams on and off.; crowd-1v20 — Local only: 20-fighter tally reaches every ground position..
- A10: crowd-1v1 — Local only 2026-12-28: computer 1 v 1 reaches takedowns and ground positions headless.; crowd-1v2 — Local only: mode check 1 v 1 to 1 v 10, Teams on and off.; crowd-1v20 — Local only: 20-fighter tally reaches every ground position..
- S15: crowd-1v20 — lab STANCE-002 (1v5 free-for-all).
- C19: physical-mobile — browser-test MENU-001 step (phone viewport).
- A11: crowd-1v1 — Local only 2026-12-28: computer 1 v 1 reaches takedowns and ground positions headless.; crowd-1v2 — Local only: mode check 1 v 1 to 1 v 10, Teams on and off.; crowd-1v20 — Local only: 20-fighter tally reaches every ground position..

### Existing named test definitions

Source-derived literal-name extraction (288 simulator literals, 1 asset literals); parameterized/dynamic names and browser assertions are additional, and test presence is not pass evidence.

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
- fighter POV follows native head position and gaze with stable floor clearance
- close fixed focus in 1v1 through 1v20 follows the live pair rather than the arena
- legacy Cannon and Rapier camera adapters retain pair and eye data without stepping the simulation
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
- crowd clinch attacker with Teams sends both opponents at the player, exclusive pairs and active hits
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
- crowd switching from nearest to hunt keeps every target an opponent
- FFA-001 Approach + strike in Watch with All skins: opponents knock each other down, not just the player
- FFA-001 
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
- landed ground strikes create escape openings only with bottom rise; top strikes do full damage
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
- shared strike drive preserves calibrated lead teep parity and original remaining coefficients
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
- GND-DMG-002 ground strikes do full damage from on top and 60% from underneath, and the second row throws elbows that land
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
- AUD-G08 reversal landings use existing positions; the mount upa passes the guard to half guard
- AUD-G07 live duel reversal flips top and preserves health while transitioning
- AUD-G07 live crowd reversal from bottom reserves pair and swaps actual actor IDs
- AUD-S08 reference strike lanes are identical across pose and body adapters
- AUD-S02 shared arm paths keep original limb lengths and intended target lanes
- AUD-S10 shared guard goal moves to body only for body/straight kicks
- AUD-S10 reference leg check uses bounded shin geometry and no automatic hit flag
- AUD-K01 reference grip shifts from nape to shoulder frame with distance
- AUD-L01 common foot planner moves actual crowd steps 
- Vanguard local importer rejects unrelated and forged same-size GLBs
- Vanguard calibration maps independent synthetic rig to all 17 physical parts
- KP-HK-001 revised mirrored high-kick apex extends leg, lowers same-side arm and keeps gaze on target
- KP-HK-002 live mirrored head kick steps, counter-coils, releases hips before chest, then settles before support-step return
- KP-HK-001 confirmed contact limits head-kick axial turn until recovery and resets for next strike
- KP-HK-001 unified game lead/rear kicks preserve head hits and real guard interceptions
- Model A exact source maps 163 native joints to 17 physical parts and follows live head-kick geometry
- visual guard derives a straight wrist from the forearm even when the combat glove is rotated sideways
- Model A native wrist anchors meet the visual forearm endpoints and the source rest skeleton is preserved
- natural default fight guard bounds elbow flexion and feet stay planted over idle oscillation
- shoulder girdle follows displaced arm and anatomical upper arm twist preserves both endpoints
- motion audit detects the previous stretched waist or detached elbow rather than relying on finite numbers
- standing jab and cross use connected ribcage rotation instead of stretching the lower torso
- full standing motion audit samples every registered strike in actual 1v1 and 1v2 game loops
- KP-HK-001 real rendered high kicks retain an upward aligned leg and outside-hip arm throughout impact window
- KP-HK-001 pinned Hadxian and Vanguard native joint and toe alignment in live gameplay
- GUARD-001 stance guard covers the face down the middle, each hand on its own side
- KP-GUARD-001 standing lead foot, hip, shoulder and glove project forward together, and jab extends from the lead side
- head-kick balance doubles clean and intercepted damage only
- approved anatomical roster derives ten independent appearances without locs or changing body rig and strategy
- RIG-SKEL skeleton covers all 163 avatar bones with a detailed humanoid
- RIG-SKEL joint limits hold every joint inside its human range
- RIG-SKEL combat poses steer the skeleton with attached shoulders, outward elbows and knees over toes
- RIG-SKEL backflip and handstand play on the full skeleton
- RIG-SKEL humanoid clips retarget onto the skeleton within joint limits
- RIG-SKEL Model A skin follows the skeleton: wrists reach the blocks and every bone stays finite
- RIG-SKEL backflip celebration drives hit volumes and the skin pose
- RIG-SKEL likeness body uses the owner proportions and colours on the same skeleton
- RIG-SKEL Model A seam fill closes the shorts slits without touching the block rig body
- RIG-SKEL skeleton bodies guard taller while the block rig keeps the published stance
- RIG-SKEL only the owner fighter takes the likeness; other bodies stay themselves on the skeleton
- RIG-SKEL skeleton body holds through clinch, grappling and a knockdown with stance and life faded on the ground
- AIM-001 range assist steps in only for a slightly long hand strike
- AIM-002 head kicks reach forward at head height and still miss when clearly out of range
- GRP-001/002/005 ground and get-up legs stay in their hip sockets on the right side and bend
- GRP-003 kneeling or a body turned away from the fighter\
- REF-001 referee watches from outside the camera line and from the far side
- GRP-011/013 half guard on either side: the bottom leg on that side crosses over the top fighter trapped calf with its knee up
- CLN-002 long-range clinch keeps a bent elbow on the tie hand
- GRP-016 ground positions keep limbs out of the other body and above the mat
- CAM-004 ground Fighter POV looks down at the opponent
- CAM-004 ground Fighter POV never looks straight down
- VOL-001 a hand pushed into the chest raises the overlap alarm; resting on it does not
- VOL-002 every ground position on both sides, with strikes from either fighter, ends with nothing inside the other body
- VOL-002 live arena: holding half guard and switching mount to knee on belly keeps limbs out of the other body
- CAGE-001 ground pairs stay inside the cage while turning at the fence
- GRP-018 joystick up steps back through every ground sequence
- MAT-001/VOL-004 grappling skin stays above the mat and a third fighter stays out of the pair
- CLN-004 clinch stick side follows the live camera with a small dead band
- CLN-004 a mostly sideways stick in a clinch pulls straight away instead of circling
- GRD-001 every ground strike lands on the target at its peak, top and bottom, punches and elbows
- GRD-004 every ground strike button does damage in every position where the striker may strike
- FIST-001 closed fists with the thumb tucked across the index and middle fingers, both hands
- JNT-001 no knee bends backward and no ankle twists the wrong way in any ground position
- GRP-024 placement rules from the owner review: knee on belly, mount high guard and the half guard leg cross, both sides, you on top and underneath
- RBL-001..004 rear body lock: the stick walks him around, letting go pushes off with no clinch, a punch from the back lets go and lands for double damage, up from the back pushes off too, his escape turns into the clinch
- KO-002 a knockdown at the fence lands, lies and gets up inside the cage, at every fighter count, with no jump when he stands
- REF-003 the referee fades when he fills the view, as in Fighter POV from under mount, and stays solid off to the side
- GRP-021 mount punches and elbows land, and the bottom fighter keeps his hands up in front
- DEF-001 every defense can meet every strike, weighted by the strike: straights slip and parry, hooks roll, body shots block
- DEF-002 pulling back just before the strike is a read; a guard held for seconds is a shell that blocks and rarely slips
- DEF-003 strikes in quick succession tire the defense and chain combined sequences
- DEF-004 a slip or roll moves the head off the line while the feet stay planted; misses beat the guard, a failed parry leaves one hand
- DEF-005 crowd: pulling back defends with real geometry, strikes still land, parries take no damage, and a fight replays the same
- LOOK-001 each opponent is dressed for his style with his own skin, hair, beard, eyes and face
- LOOK-002 a random lineup each match keeps you as player 1 and any fighter picked by hand
- DEF-006 AI fighters defend in every mode, as often as their style guard says, and the defense can still fail
- DEF-007 opponent modes that override the style set their own guard level; style modes keep each fighter\
- DEF-008 the upper diagonal away from the opponent defends while standing; straight up and the upper diagonal toward keep their jobs
- DEF-010 the guard follows the opponent and the camera: straight away and 45 degrees either side defend, wherever away points
- MOVE-010 backing away runs at 90% of forward speed, guarding or not; sideways and forward are full speed
- MOVE-011 the lower diagonal toward the opponent moves like the upper one, mirrored, at full speed and with no block
- MOVE-012 fighters move up to 35% faster outside the stance range and carefully inside it
- CAM-006 the follow camera keeps the heads below the top band and the feet inside the bottom edge
- CAM-007 the close camera in a crowd holds its heading through small changes, turns slowly and eases out
- CAM-008 Fixed (close) is the default camera
- LOCK-001 the player locks on only within 2.5 m, twice the clinch range, and moves freely and fast beyond it
- LOOK-005 three lives is the default and Teams sits at the top of the Fighters list
- GAI-001 ground brain: seeded, both roles get a real mix of tactics
- GAI-001/CLN-005 computer fights reach every ground position; the old fixed AI never reached mount, knee on belly or back control
- MODE-001/002 every mode at every fighter count: no teammate targets, clinch modes spread, grapplers take each other down
- EVA-001 evasive opponent in the clinch picks pull, defend and both
- TEAM-001/002 Teams ticked by default and team numbers follow the team assignment
- GUIDE-001 every Opponent choice explains itself; MODE-003 only free-for-all uses skin styles
- CAM-005 ground Fighter POV eye stays outside the opponent torso and head
- CAM-006 ground Fighter POV eye sits in front of the own head along the view
- GUIDE-002 Opponent menu follows the owner order; Approach + clinch and Active clinch are gone
- CLN-006 Clinch attacker drives the pair in spells and still never shoots
- BRAIN-001 style brains keep their ranges, pick their own strikes and back off when hurt
- CLN-007 computer clinch pairs travel instead of freezing, in big team fights
- DEF-009 boxers and counter strikers defend more often than wrestlers
- STANCE-001 everyone starts orthodox; the player can switch to southpaw and the lead hand changes
- STANCE-002 computer fighters switch stance when it suits them, switch hitters more than grapplers, never mid-exchange
- MENU-001 a grip picked from the knob menu on the ground is kept for the next clinch
- REV-001 every ground position has a reversal; GU-001 a fighter left alone on the mat gets up after the usual 10 s
- GAI-002 grapplers mix reversals with getting up from the bottom
- CAGE-001 the cage size follows the fighter count
- STAT-001 every match lasts at most 5 minutes and ends sooner when the lives run out
- STAT-002 stats count strikes thrown and landed by kind, damage, revives, takedowns, ground control, reversals, clinch and defenses
- STAT-003 crowd match on a short clock ends by time and reports every fighter
- STAT-004 tally across matches by style shows who keeps winning and what they do better
- STAT-005 team match: the winning team is marked and ranked first
- STAT-007 team match stats add up by team: still in, lives, knockouts, damage and the top fighter
- STAT-012 in Play mode the fight goes on after the player runs out of lives; Skip to results ends it there and cuts the stats
- STAT-011 a match with a winner lets the winner celebrate before it freezes; the stats keep the time the match ended
- LOOK-012 moved fighters change the team sizes; You and an empty team are guarded
- GAI-004 grapplers strike while they pin on top; strikers only in a strike plan
- BRAIN-002 Muay Thai throws knees and elbows in the clinch more than any other style
- LOOK-015 garments cover cleanly: straps reach the shoulder, nothing shows skin under the shorts, sleeves end round the arm
- BRAIN-003 pure grapplers throw a cross and a hook on their feet and strike less often than every striker
- LOOK-019 gloves pad the knuckles and back of the hand, leave the fingertips open and end in a wrist strap
- LOOK-020 the glove runs into its strap with no skin gap at the wrist, and straps show the team
- NET-001 Online wire format: room codes, only changed parts are sent, the guest rebuilds the picture
- NET-002 a fighter played over the link stands still without input and walks where the stick points
- NET-003 the person over the link throws their own strikes; once they leave the computer fights for them
- NET-004 the guest\
- LOOK-021 every Model A skin and eye vertex has a texture coordinate, and the detail shader chains onto the outfit
- LOOK-021 the face shader snippets carry no line comments, which would swallow the code after them
- SETUP-002 without Teams your life bar is green and every other fighter red; with Teams team 1 green, team 2 red
- REF-002 the referee moves fighters back half as far from a downed fighter (1.5 m, was 3 m); the chaos blast keeps its 6 m reach
- REF-003 while the referee moves the player back from a downed fighter, the player steers sideways and can still strike, but never closes in
- NAME-001 your fighter is Hadxian 
- NAME-002 first, last and fight name are saved on the device and come back
- NAME-003 names are cut to length and stripped of anything unsafe to show
- SCULPT-002 each realistic hair version sits on the head, stays light enough for phones and replaces the old braids; the baked 3x hairstyle is the default
- SCULPT-001 the sculpted owner model keeps the Model A layout, carries its own proportions and paints from its photo atlas
- LOOK-022 the sculpt basis carries MakeHuman sliders onto Model A, leaves the hands alone and gives every fighter its own face
- LOOK-023 the glove covers the thumb web: its only openings are the fingers, the thumb tip and the strap end
- LOOK-024 only the Mustache fighter skips the sculpt
- LOOK-025 no beard or moustache covers the lips, and the moustache meets the nose base
- LOOK-026 the moustache touches the nose, clears the upper lip and never turns up at the ends
- BUILD-001 a built look lives in its fighter id, keeps the fighter it came from, parts that only go together stay together and Random draws every part
- BUILD-001 edited looks are saved on this device per fighter, play wherever that fighter is picked and Default puts the fighter back
- BUILD-002 a built fighter takes its body from the sculpt or a style and its hair, beard and outfit masks from Model A
- NAME-004 offensive names are refused, also spaced out, joined, stretched or with look-alike symbols, while real names pass
- NAMES-001 every fighter in the picker is named by its fighting style, with no look words
- PERF-003 lighter bodies are shorter triangle lists over the same body points, with every open edge kept
- PERF-003 a fighter changes body only past a distance, with slack so it never flickers on the line
- PERF-002 hair and beard noise is skipped below the jaw, after the pixel-size measure
- PERF-006 sharpness steps down only after frames stay slow, and back up once there is room
- all 17 registered CC0 clips match source manifest and contain humanoid animation
