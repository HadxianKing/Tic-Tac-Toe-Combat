# Southpaw stance and the knob menu (STANCE-001..003, MENU-001)

Owner direction 2026-12-28 (King): everyone starts orthodox; computer fighters may switch stance
mid-fight as needed; the player switches from the knob menu. The triple-tap knob menu becomes one
menu with sections for Standing, Clinch and Ground. It opens on the section for where the fighter is
now, and tabs switch to the others so any setting can be changed from anywhere.

## Stance

- Everyone starts orthodox (`DEFAULT_STANCE`). The vendor ragdoll already supports southpaw
  (`stance`, `stanceTransition` blended at 7.5/s), and every strike picks its hand or leg with
  `strikeSideIndex(strike, southpaw)`, so a southpaw jab is the right hand.
- A stance change only takes effect while the fighter is standing free (not tied, not striking,
  not down or on the ground). Status line: "Opponent 2 switches to southpaw".
- Computer fighters (`stance-brain.ts`, engine-free): every 2 s, while standing free 0.95 to 3.2 m
  from their target and at least 4 s after the last switch, they may switch with chance
  0.45 x style tendency (counter striker .55, kickboxer .45, Muay Thai .35, mixed .30, classic .28,
  pressure boxer .22, boxer .18, BJJ .15, control grappler .12, wrestler .10), x1.25 when the
  stances are mismatched. Three clean hits taken within 4 s is a reason to change the angle
  (chance at least 0.9 x tendency). Passive opponents never switch. Rolls are seeded.
- In a 90 s five-fighter free-for-all: counter striker 7 switches, kickboxer 5, Muay Thai 4,
  boxer 2, wrestler 0.

## Knob menu

- Triple tap the knob (or hold an attack button) to open it. Standing opens **Standing** (Jab button:
  Orthodox, Cross: Southpaw; the current one is marked), in a clinch it opens **Clinch** (grips), on
  the ground it opens **Ground** (knee on belly or mount). The tabs above the buttons switch section.
- A grip picked on the ground is kept for the next clinch; a ground position picked standing is
  kept for the next time on top; the stance picked is applied as soon as the fighter is standing free
  and is kept for the next match.

## For the Unreal port

- Copy `stance-brain.ts` (StanceBrain, STANCE_SWITCH, constants). In the crowd step, before
  movement: for each computer fighter not on the ground or down, call `step` with free, gap to
  target, style tendency, recent clean-hit times and the target's stance, and apply the stance only
  while free. Record clean (unguarded) hits in the contact loop.
- `setStance` on the crowd API; `setGrip` now also succeeds on the ground (stores the choice).
- Menu: one state with three sections; default section = ground if grounded, clinch if tied,
  otherwise standing.

## Clinch radar ring (CLN-007, owner 2026-12-29)

- In clinch range (standing free, knob green) a green ring pulses from the joystick centre out to
  its edge, so it shows with a thumb on the knob. In a clinch (or entering one) the joystick shows a
  steady green edge.
- While either shows, a quick tap anywhere on the joystick (under 260 ms, moving less than 30% of
  the radius) counts as a knob tap: one tap enters or pushes off, two let go, three open the menu.
  Holds and slides still move the stick. On the ground, taps stay on the knob, so the rear body lock
  turn and the hold-down and push-up controls are unchanged.
- Unreal: same rule in the touch layer: wide tap zone when the clinch is available or active.
