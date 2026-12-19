# Key position library — combat movement profiles

## KP-HK-001 — Head/high kick: impact or maximum extension

**Owner reference:** Hadxian King vs. Sidney Blackwood, LFA 248, supplied by Hadxian King on December 19, 2026. Reference photograph: LFA Fighting Instagram carousel, slide 5/8, Library image `IMG_9448.webp`, ID `libfile_53c43796b5848191a356630c081bc8f5`. The photograph depicts the high kick against the opponent's raised guard. The user's description is the motion intent; a single still does not establish exact joint angles or motion timing.

**Position requirements**
- At impact or maximum extension, open the pelvis and rotate the torso nearly side-on to the targeted opponent; head stays oriented toward that opponent rather than the referee or body rotation.
- Maintain the support-foot pivot and elevated kicking hip; extend the kicking leg to head level without increasing bone lengths.
- Sweep the arm on the kicking side behind and downward to counterbalance; keep the opposite arm nearer the upper body.
- Align the foot with the kicking shin instead of retaining standing foot orientation.
- Actual opponent contact (including a guard interception) arrests additional axial rotation at the attained phase; a miss reaches the natural apex. Recovery retracts smoothly into stance. Do not create a hit merely because a key pose is reached.
- Mirror for anatomical left/right and preserve lead/rear selection in orthodox and southpaw; opponent-relative, not camera-relative.

**Implementation:** Shared Cannon leg-pose profile in `combat-shared.ts` (`HEAD_KICK_APEX`, `applyLegStrikePose`); existing `leadHighKick` and `rearHighKick` commands in standard scalable combat and legacy duel. Existing defensive contact resolution calls `Actions.noteHighKickContact()` only on accepted fighter contact. No new contact radii, hit lanes, damage, timing, or controls. Diagnostic Rapier adapter is unchanged. All numeric calibration values are first-pass visual estimates, not source motion-capture. Model-specific deformation and on-device appearance remain pending owner review, including Vanguard and the Hadxian avatar overlay.

**Acceptance:** Both sides open away from the opponent while the facial forward axis tracks the opponent, kicking-side wrist is behind and below the shoulder, bone reach remains bounded, contact caps additional turn, recovery and fresh strikes clear the cap, existing head/guard contact and mobility tests remain passing. Verify the visual pose at impact from side and three-quarter cameras before marking approved.

**Development evidence:** local test suite 179/179 passed, including KP-HK-001 direct pose and contact-cap checks, clean head contact and actual guard interceptions on both kick sides in standard 1v1 and 1v2. Vite build passed (without the pinned Vanguard binary in the local checkout). Hosted browser and owner visual approval pending.
