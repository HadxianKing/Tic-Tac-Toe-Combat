# TTTC v0.19 — combat rules and acceptance register

Owner directive: December 9, 2026. Preserve existing v0.18 tap/hold attacks, stance-independent control, clinch pressure, arena controls, and crowd mode.

## Control precedence
- Standing/free: straight down lowers pelvis (0.22m target) and requests stationary guard; downward diagonals keep slow guarded forward/back movement. A striking arm overrides guard; opposite hand remains raised. Body punches/hooks retain their target. Down + kick retains low-kick modifier at free kicking range.
- Guard contact is geometric against hand/forearm proxies, not blanket damage reduction. Provisional chip damage 5, other damage retains existing strike-specific values. Do not count a complete miss.
- Close collar tie: straight down requests a 3s takedown; straight up defends. The close-tie vertical directions now supersede the previous circling gesture. Extended tie retains circling. Horizontal retreat, pressure, frame and release remain.
- Ground: top holds down; bottom holds up. Top attack interrupts control for attack duration; bottom attack interrupts its own rise. Equal opposing control stalls the rise; no skill/skin stat advantage.
- Positions: half-guard-inspired top control -> turtle -> one knee -> standing rear body lock -> turn into close collar tie. Each uncontested escape stage requires 0.85s. Transition blend 0.42s. Turtle bottom cannot attack; ground leg attacks disabled for now. Ground strikes use contact; top normal damage and bottom 22% (provisional). Five seconds of no registered damage triggers practice reset to free standing, without zeroing or filling health.
- Recovery: knockout and ground grappling are distinct. Opponent KO cannot disable standing fighter's hand or movement controls; recovering fighter cannot take damage, flinch or be clinched. Health resumes through get-up. Knockout immunity is not ground immunity.
- Head kick: increase supporting ankle rise, heel pitch, hip rotation and rearward torso inclination. This is a procedural approximation; visible toe contact, balance, and pose matching remain acceptance requirements.

## AI profile design
Select Fight by character style in duel mode. Presets are behavioral tendencies, not strength, skill, speed or damage ratings. All share the same grappling state machine.
- Classic: balanced striking/clinch, mixed takedown.
- Boxer: punches/body shots, disengage from tie, no takedown intent; occasional defensive clinch, especially below 30 health.
- Muay Thai: strikes, clinch elbows/knees, infrequent takedowns.
- Kickboxer: range and kicks, low grappling urgency, disengage.
- BJJ: positional grappling, high entry and takedown urgency, lower strike rate.
- Wrestler: range feints, rare strikes, high clinch/takedown urgency, no ground strike intent.
- Topknot: provisional counter-striker.
- Undercut: provisional pressure boxer.
- Chinstrap: provisional control grappler.
- Mustache: provisional mixed counter grappler.
- Custom: balanced default.
Appearance-only names are not real-world style evidence; the last four assignments are editable fiction.

## Acceptance checklist
1. Stationary straight-down guard; body shots change actual level, off-hand stays raised; no attack queue penalty from blocking.
2. Guard chip only for geometrically intercepted strikes, full damage for unblocked contact, no damage on miss.
3. Close clinch down 3s initiates a takedown, up prevents it; simultaneous down stalls. Interrupt shot with an attack.
4. Top and bottom roles work for either fighter; bottom AI attempts rise; held-down top prevents escape; attack/release opens escape progress. Staged poses must remain finite and anatomically credible. No five-second reset if damage continues.
5. Top normal damage vs bottom 22%; turtle restriction; ground KO returns to separate recovery state. No health zero merely from takedown.
6. Re-enter close tie after rise; up defends a repeat takedown. Existing two-stage clinch exit remains available.
7. Boxer vs wrestler behavior must differ while base capability and controls remain equal. Record actual behavior, not only parameter assertions.
8. Attacker controls remain available during KO recovery; no damage until recovery ends.
9. Both lead and rear head-kick head contact, heel rise, pelvis rise and torso counterbalance; visually review on phone.
10. Existing 1v1 and crowd regression tests; mobile touch, camera framing, tap vs hold, roster switch.
## Scope / limitations
This is an experimental paired-pose and intent model, not physically validated grips, submissions, leg entanglements, weight-transfer balance, or a motion-captured takedown. Crowd mode retains lightweight combat; staged grappling and tactical profiles are duel-only in this milestone. Rapier diagnostic pose fidelity may differ from Cannon. Future: actual joint/grip constraints, guard ordering and anatomical coverage, position-specific top/bottom strikes, transitions at fence, additional rear-body-lock movement, stand-up defense and detailed profile refinement, separate multiplayer inputs. Keep test and visual verification distinct.
