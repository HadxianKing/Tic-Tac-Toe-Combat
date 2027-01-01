# Joystick defense (DEF-001..005)

Owner request 2026-12-28 (King): no block button. Pulling back on the joystick (the guard
gesture, the lower diagonals today) defends, and the game picks the defense from the strike
coming in. Every defense can meet every strike, but the strike changes the odds, and nothing
is automatic: "it should not feel like the Matrix".

## What the player sees

- **Block:** the guard. Against a hook or high kick the glove on that side covers the temple;
  against body shots and knees the elbow drops to the ribs. A blocked strike still chips (5).
- **Parry:** the hand nearest the punch meets it and pushes it off the line. A parried strike
  does no damage.
- **Slip:** the head moves about 30 cm to one side (usually the outside of the arm), knees and
  waist doing the work, feet planted.
- **Roll:** the knees bend and the head dips about 34 cm and comes up on the outside of the hook.
- **Combined sequences:** a second strike soon after (within 0.8 s) favours a follow-up:
  slip then roll, block then roll, roll then slip, parry then slip, slip then slip, block then
  slip, roll then block, parry then block. The status line names them ("Player slip then roll ·
  lead hook").

## How the choice is made (defense-brain.ts)

1. Strike family from the strike ID: straight, hook, overhand, uppercut, body shot, elbow, knee,
   high kick, body kick, low kick (low kicks keep the existing shin check).
2. Base weights per family (`DEFENSE_WEIGHTS`). Straights: slip .35, block .30, parry .25,
   roll .10. Hooks: roll .45, block .40, slip .10, parry .05. Body shots: block .80.
3. Timing: a **read** is a guard started at most 0.4 s before the strike starts (or during it):
   slips, rolls and parries weigh x1.6 and succeed x1.15, and need 0.07 s less reaction time.
   A **shell** is a guard held 1.2 s or more: active defenses weigh x0.45, blocks x1.3,
   success x0.9. AI defenders (defensive mode) read 30% of strikes.
4. Reaction: each defense needs time before contact (block .10 s, parry .17, slip .16,
   roll .19). Strikes can first reach the target at 30% of their duration, so a jab from the
   guard gives about 0.10 s: a jab can only really be slipped on a read.
5. Load: every defense adds 1, decaying 0.9 per second; success x(1 - 0.18 x load), never below
   x0.35. Combinations break through.
6. Success = base (block .90, parry .55, slip .62, roll .60) x load x timing x read/shell,
   capped at 0.92. Rolled from a seeded random source, so a fight replays the same.

## What failure means (crowd.ts, defense-pose.ts)

- Slips and rolls move the real pose target that strikes are tested against; the attacker aims
  where the head was when the strike started. Whether the strike lands is geometry.
- During a slip or roll the guard gloves travel with the head and are no shield. A failed slip
  or roll starts late, so the strike lands clean; slipping into a hook or rolling into a knee,
  uppercut or body kick costs x1.2.
- A failed parry leaves only the other hand guarding. A failed block leaves the plain guard (no
  cover on the hook side), so hooks can wrap around it.

## AI fighters (DEF-006)

Owner request 2026-12-28: AI fighters use the same defense in every mode except Passive. Each new
strike aimed at an AI fighter gets one seeded roll against its style's `guard` number in
profiles.ts (for example classic .35, wrestler .35, kickboxer .42, boxer .70, counter striker .75;
DEF-009, owner 2026-12-28: boxers and counter strikers raised, wrestlers lowered).
A yes raises its guard for that strike and calls the defense brain (AI read chance .30); a no means
it takes the strike with no defense. Defensive mode keeps the guard up for every strike, as before.
The player still defends only by pulling back.

DEF-007 (owner request 2026-12-28): when the opponent menu picks a mode that overrides the
fighters' own styles, the mode sets the guard level instead (`MODE_GUARD` in defense-brain.ts):

| Opponent menu | Crowd mode | Guard chance per strike |
|---|---|---|
| Passive | idle | 0 (never defends) |
| Defensive / evasive | defensive | 1 (guard up for every strike) |
| Grappler | grappler | .45 |
| Clinch attacker (took over Approach + clinch and Active clinch) | clinch-attacker | .35 |
| Pressure test | pressure | .30 |
| Ground & pound | ground-pound | .30 |
| MMA, Fight nearest, Get the referee | nearest | each style's own guard |
| Approach + strike, RFC AI + clinch | hunt | .40 (one striking style for everyone, MODE-003) |

## For the Unreal port (unreal/ios-port)

- `defense-brain.ts` is engine-free and can be copied line for line into TTTCCore
  (DefenseBrain, the tables, defenseRandom). Golden traces: feed the same Incoming list.
- In the crowd step, before the pose loop: for each guarding standing fighter, update the brain,
  then call `incoming` for each new strike aimed at it within 2.4 m. `armSide` is the sign of the
  striking limb (upper arm, or thigh for kicks) relative to the defender's head along the
  defender's right axis (-dir.z, 0, dir.x).
- After the pose loop and before contact: `applyDefense` (lean with planted feet, then glove
  covers/parry). Keep the per-part shift so attackers posed later aim at the unshifted target.
- Contact: filter guard proxies by `guardCovers`; a parried contact does no damage; a clean hit
  multiplies by `cleanHitScale`; set the plan outcome (landed, blocked, parried; avoided at expiry).
- AI: `reactGuardUntil[j]` and a once-per-strike decision (`defenseDecided`), rolled with
  `defenseRandom(seed ^ 0x9a, defender, attacker, serial)` against the profile guard; the guard
  gate everywhere is `defending(j)` = player guard gesture, defensive mode, or reactGuardUntil > now.
- New metrics: `defense.player` (last, load, counts, outcomes, active) and `defense.events`.

## Open

- Guard gesture (DEF-010, 2026-12-30, replaces the DEF-008 rule): while standing free, the guard is
  measured from `awayScreen()` in main.ts, the screen direction that moves the player straight away
  from the locked-on opponent given the camera. Anything within 62 degrees of it guards, straight away
  included (owner 2026-12-30); everything else keeps the screen stick, so the lower diagonals still
  guard. Unreal: compute away from the target's screen position.
- Speed (MOVE-010, 2026-12-30): the guard no longer slows the player (it was 45% speed). Backing away
  runs at 90% of walking forward (`retreatScale` in actions.ts, 1 - 0.1 x how far the stick points away
  from the opponent). Lock-on itself never slowed anyone: forward, back and sideways were all 1.33 m/s.
- Stepping around (MOVE-011, 2026-12-30): a lower diagonal toward the opponent (5 o'clock with him at
  3) no longer blocks; it moves like 2 o'clock, mirrored (both close about 0.9 m/s while circling).
- Stance range (MOVE-012, 2026-12-30): `rangeSpeed` in actions.ts. Inside 2.0 m of the target speeds
  are as above; from 2.0 to 2.8 m they blend up to 1.35x, for every free-standing fighter, not punching.
  Measured (crowd engine, 30 steps a second, full stick):
  | Move | Before | After |
  | Forward / sideways, inside 2 m | 1.33 m/s | 1.33 |
  | Forward / sideways, beyond 2.8 m | 1.33 | 1.79 |
  | Straight back | 1.33 | 1.20 (and it guards) |
  | Back at 45 degrees with the guard | 0.60 | 1.24 |
  | 5 o'clock (lower diagonal toward) | 0.60, guarding | 1.38, circling like 2 o'clock |
  | AI Hunt / Pressure walking in | 0.90 | 0.90 inside 2 m, up to 1.10 farther |
  | AI style brains walking in | 1.05 | 1.05 inside 2 m, up to 1.25 farther |
  Clinch: the stick is cut to 75% and shared with the partner; rear body lock walk 0.44.
  Unreal: same scales on stick velocity and the AI's free velocity.
- Camera (CAM-006, 2026-12-30): follow cameras fit the fighters between 90% below the middle and 62%
  above it (`frameAim` in camera.ts), so heads clear the timer and camera buttons.
- Camera (CAM-007/008, 2026-12-30): Fixed (close) is the default camera. With more than two fighters it
  holds its heading until the side-on goal moves more than 50 degrees, turns at no more than 0.5 rad/s
  (`calmYaw`), keeps the opponent it shows while he is within 3.2 m and no more than 0.9 m farther
  than the nearest (`cameraFocus(prefer)` in crowd.ts), and eases out (`calmZoom`) in a crowd and
  while the player is down. One on one it turns and zooms as before. Unreal: same rules on the close camera.
- Lock-on (LOCK-001, 2026-12-31): the player locks onto the nearest opponent only within twice the clinch
  range, 2.5 m hip to hip (`LOCK_RANGE` in clinch-motion.ts); once locked it holds to 2.75 m. Beyond it the
  player is free: faces where he walks, moves at 1.35x (the open-speed ramp now ends at 2.5 m), never
  guards, and the close camera shows only him. A clinch, the ground, a strike sequence or a strike begun
  while locked keeps the lock; a strike thrown while free turns him to the nearest opponent for that
  strike only. The close camera stays calm for 2 s after the lock drops or comes back. Computer fighters
  still go for their nearest opponent at any distance. Unreal: same rule on the player's target.
- Controls (2027-01-01): CTL-010 the joystick is shifted left by half its gap to the screen edge
  (`placeJoystick` in main.ts, on every resize). CTL-011 taps in the fight area can't double-tap zoom
  (touch-action manipulation on the page, touchend and gesture guards), and a zoomed page snaps back while
  playing. KICK-010 back and up on the stick (`upBack` in attackGesture) turns a kick into the head kick;
  punches and hooks treat it as neutral. Unreal: map back-up plus kick to the head kick.
- Earlier rule (DEF-008, 2026-12-28): the two lower diagonals and, while standing free, the upper
  diagonal away from the opponent (`standingGesture` in actions.ts, stick ratio .7 to 1.9 so near
  straight up stays 'up'). Pulling straight away only backs off. Unreal: same rule in the input map.
- No counter window after a parry yet. Duel engine (core.ts) is not wired, since matches run on
  the crowd engine.
