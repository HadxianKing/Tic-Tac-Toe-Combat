# MMA arena and duel/crowd parity register — Dec 11, 2026
Owner asks cage replacing digital fence, pads at corners and top, audience stands with cheering, low undertone rising for takedown/low health/KO, and systematic capture of all outstanding discussions. 
## Presentation candidate
Original procedural geometry, no external licensed assets needed. Eight dark diamond mesh panels, padded posts and rails, canvas markings, stepped seating and 480 instanced spectators, subset reacts. Same arena scale based on existing collision apothem; no changes to physics. Front panels fade for camera clarity. Synthesized noise/filter ambience, not actual recorded voices; opt-in browser audio, slider, mute/pause, Academy/sequence practice suppression. Actual match counters (not button intent) drive excitement. Low health positive <=20%, takedown .67, KO 1.0 provisional; rear entry counts on mat return. Crowd audience togglable. Future recorded licensed ambience, chants/clapping, richer gestures, entrance lighting, cage climb celebration, mobile GPU/audio performance and visual review. No claim of cage climb or human-recorded cheer yet.
## Source audit baseline 130db4989fe88d9d7ae2fa0fd3c7536b3c09dd32 (CI 262 green)
Both runtimes use shared Actions/contextualStrike, attackDrive/contact specs/radii, Grapple, wrestlingStep, grip traits, ClinchContest, defense policy, same UI/sequence library, Academy, timing feedback and training policies. Common imports are NOT parity proof. core.ts is separate Cannon duel runtime at 1/60 fixed step (DT constant 1/120 is not the Cannon runtime step), crowd.ts lightweight at 1/30; diagnostic Rapier separate. Main chooses crowd for >1 opponent, watch, teams, lives, chaos or hunt/nearest; even 1v1 may choose crowd.
| Area | Status | Required evidence/next action |
|---|---|---|
| Input mapping / buffer | Shared Actions; separate adapters | Replay identical 24 commands, held/diagonal and sequences at same target distance; compare accepted and queued counts, actual timing |
| Standing movement / gait | Separate | Duel cannonGait and clampWalk, crowd planReferencePose; preserve preferred 1v2 feel, test directions, feet, range and rotations |
| Clinch entry/exit | Partial | Crowd action links/unlinks immediately at range, duel enters/exits through Actions; unify state transitions without losing rear-entry/multi-target support |
| Strike range and contacts | Partial | Common attackDrive and contact specs, different IK and sampled body target paths; review knee trajectory selectively integrated Dec 12; contact parity still unverified; test every strike, head/body/leg targets, no auto-hit |
| Defensive collision | Partial | Duel forearm interception and leg checks, crowd simpler facing guard/chip; actual parity required |
| Grip selection | Shared old selection-order fallback | GripBook.pair chooses earlier order; no real two-grip physical coexistence yet; replace with researched matchup/occupied limbs and retain unknown fallback |
| Grip restrictions / timing | Shared policy, actual adapters | Full grip hand strikes limited; need release/regrip, validate knees; defense timing still based preferences (not all resolved mechanics); crossface/underhook cancellation |
| Clinch down/retreat | Shared latch and resolver | Actual prolonged down + escape angle/reclose tests across counts; same range behavior not proven |
| Paired ground | Shared Grapple | Same stage/timer policy, passive reset removed; independent posture, universal sweeps, legal graph not integrated; review branch exists |
| Recovery / hit reactions | Separate | Duel phased KO getup and crowd visual fall/reset; physical reactions and vulnerable solo rise outstanding |
| AI / modes | Shared intent policies partial | Distinct AI algorithms; personalized AI loadout/sequence weights not implemented |
| Referee / scoring / crowd | Different by design | Preserve crowd third-party hits, team/lives/chaos; 70% blast request and exact referee behavior outstanding |
| Animation / skeleton | Partial | Shared Cannon character base but different pose adapters; full retarget/physical constraints/celebration parity outstanding |
| POV / online | Not complete | First-person fighter view and network multiplayer remain future |
| Shared arena atmosphere | Candidate | Browser tests, phone actual sound/visibility/fps and 21 fighter load; no changes to fighter movement |
## Requirement lifecycle
Open → specified → candidate committed → automated pass → device/visual accepted → published verified. No silent deletion; latest owner override supersedes older text, keep history. Each audit finding becomes an open register item even if raised as a question. Consolidate master requirements + GRAPPLE-ACADEMY-ROADMAP.md + issue #2. P0 combat parity before large technique expansion. Do not use estimated percentages as measured progress. 

Dec 12: selectively integrated only the reviewed knee trajectory from 01e84a04039e786846536d8a995721105ef89916, retaining latest arena, AI default, and passive ground rules. No larger reach, radius, or damage change. Shared knee geometry and support leg pose; unit test length and finite outputs, actual contact/device verification still required. Correct earlier timing audit: Cannon duel 60Hz, crowd 30Hz, not 120Hz for Cannon duel.
