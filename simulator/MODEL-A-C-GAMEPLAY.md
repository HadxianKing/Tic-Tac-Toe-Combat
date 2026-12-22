# Model A/C gameplay authorization — 2026-12-21

**Owner decision:** "Let’s call it approved so I can see these mesh and vanguard models in the game." This authorizes moving Model A and Model C into the actual shared combat game for active playtesting. It is not evidence that every deformation, likeness or mobile-performance acceptance item passed. Model B remains retired. Original playable Hadxian remains available as fallback.

## Runtime
- Model A: exact committed 163-joint MakeHuman anatomical base, and its already-existing Hadxian reference-appearance derivative. Source weights are preserved; the render adapter anchors all native joints to 17 existing physical segments, preserving the combat engine's authoritative hit/contact rules. Both variants are selectable.
- Model C: exact pinned original Vanguard; 49 native joints, existing validated combat overlay. Game resource only, no standalone GLB download; browser resource is extractable.
- Same real normal combat arena, not a separate simulator: choose Model A vs Vanguard or Vanguard vs Model A. The first two slots use distinct native skins; additional opponents retain their normal skins. Existing player/all/off selection and original restoration remain.
- Direct comparison query: `?models=compare` loads Model A (Hadxian reference appearance) for the player and Vanguard for the first opponent. Standard game default remains the prior playable personal skin to avoid silently replacing saved appearances.
- The user approved the two models for gameplay exposure; no independent physical iPhone review or exact deformation signoff yet.

## Reusable body
Model A's anatomical mesh and its appearance derivative share one native skeleton and the new shared rig calibration. This is the foundational body profile for future fighters. Locs, garments and appearance are still present in the committed source mesh; separation into interchangeable hair/garments/materials and additional body morphs is a follow-up, not claimed as completed. Preserve the exact source and make future components non-destructive.

## Acceptance evidence
The existing KP-HK-001 head-kick profile is unchanged. Local rig test loads the exact source GLB, maps all 163 joints across 17 physical parts, shows the real skinned mesh moving at both high-kick apexes and restores the procedural fallback. Browser integration tests verify both exact model hashes simultaneously, assignment reversal, source/appearance variant selection and mobile viewport startup. Full visual and deformation acceptance is still pending the owner's playtest.

Local full suite: 180/180 passed; Vite build with pinned Vanguard included passed. The browser regression is defined but must pass hosted CI before publication. No independent eye/face motion, interchangeable hair or mobile frame-rate certification is claimed.

## 2026-12-21 — Build 53 owner visual rejection and correction candidate
The owner's iPhone recording showed a thin/flattened profile and visibly awkward guard/hand posture. At 66 s Model A is seen in side view; at 31 s Vanguard's folded guard is visible. Gameplay exposure approval remains, but both fighters' visual anatomy, guard and deformation acceptance are **REVISE**, not approved. The referee also occludes the fighters in these sample frames; camera readability remains a separate open review item.

Correction candidate: preserve both existing source GLBs and skin weights; add moderate sagittal torso volume through render calibration (A +13% pelvis, +20% abdomen, +22% chest; C +10% pelvis and +14% spine); use source anatomical hand planes rather than a body-forward axis; capture partially curled native fingers without modifying source rest transforms; anchor visual wrists to the actual forearm endpoints and maintain glove twist. Shared default stance tucks the elbows and raises/centers the guard slightly. No collider size, damage, round length, control, source model or KP-HK-001 definition changes. The default guard targets move slightly, so hit/guard gameplay requires regression. These are conservative provisional artistic proportions, not measured likeness. Re-evaluate front/side/rear/three-quarter and dynamic poses before final rig approval; fingers remain a static closed-hand bias, not individualized clinch gripping animations.
