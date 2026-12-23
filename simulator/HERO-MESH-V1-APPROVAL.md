# Hadxian Hero Mesh v1 — body-first acceptance protocol
Status: owner selected Models A and C only on 2026-12-16. On 2026-12-21 the owner approved both for actual gameplay exposure and playtesting (see MODEL-A-C-GAMEPLAY.md); individual visual/rig checklist items have not been independently verified. Model A is the MakeHuman CC0 anatomical mesh, with its unapproved reference-transfer 01 appearance derivative. Model C is the recovered Vanguard, a 49-joint legacy rig with four embedded native locomotion/rest clips. Owner explicitly directs Vanguard integration within the hosted game/interactive studio. Embed as a game resource, not a standalone GLB download; browser assets remain extractable and no additional Adobe clearance was obtained. Gameplay exposure approved; on 2026-12-21 the owner rejected Build 53 visual anatomy and guard deformation. Side profile, hands/forearms and fight stance are REVISE for both A and C; physical-mobile visual acceptance remains open. See MODEL-A-C-GAMEPLAY.md. Build 54 still looked stiff in the live comparison; Build 55 candidate revises measured guard flexion, knee bend, shoulder coupling and body depth. All aesthetic approvals remain open. Current playable procedural Hadxian remains a fallback, not a third active candidate.
## Retired Model B01
Owner rejected B01 as an active development direction. Preserve its historical generator, evidence and source history for traceability; do not generate, publish, select or invest further in B01. The owner-facing Character Studio opens with A and C only. Legacy reference mode is for comparison of the previous Hadxian and A appearance derivatives, not B01.
## Review sequence
1. Lock approved front/side/rear neutral references, face close-up and shorts photos; record owner height/wingspan and shoulder breadth if available. Unknown views stay unknown. Existing guard portrait is visual direction, not calibrated scan. No public personal reference images or paid service without authorization.
2. Compare A and C at same meter scale, angle, lighting and pose. Shape-only mode removes surface textures/colors, not garment/hair geometry. Inspect front/back/left/right/three-quarter; record joint-center measurements separately from mesh breadth. Use owner-supplied real measurements rather than invented ratios.
3. Approve geometry before investing in likeness textures. Any failed body item requires a revised version and new review. Do not replace geometry with the old procedural body.
4. Approve face/locs/beard, skin materials and tattoo placement, independent shorts garment topology and fit, correct rights-cleared logos/placement front and rear, gloves. Do not mistake low-resolution projected colors for a sculpt or PBR material.
5. Bind approved body to TTTC compatible visual rig; preserve original physical combat dimensions and controls until explicitly recalibrated. Validate weights, bind matrices, shoulder/elbow/knee/hip deformation and guard, movement, strikes, clinch/ground poses. Native rest-only models cannot pass movement acceptance.
6. Derive mobile LODs; compare same input traces, hit/guard/contact/foot planting/ground collision and full-body camera across 1v1, 1v2 and melee. Owner physical iPhone review remains required for final quality certification; explicit 2026-12-21 authorization allows gameplay exposure now, without silently changing prior default appearance. No self-service automation until the first body and likeness are accepted.
## Owner review items
### A · Body geometry (approve before surface work)
- [ ] **Shoulders** — Natural width, slope, clavicle and deltoid transition; no oversized caps.
- [ ] **Back width and contour** — Continuous shoulder blades, lats and spine; no paired bulges.
- [ ] **Chest** — Match pectoral shape, rib cage depth and upper torso profile.
- [ ] **Abs and waist** — Match abdominal contours and waist taper; no artificial six-pack blocks.
- [ ] **Arm thickness and length** — Check upper arm, forearm, elbow and wrist; compare reach using measured joint centers, not posed photo pixels.
- [ ] **Head, neck, hips and legs** — Head scale, neck length, hip width, thigh/calf proportions, hands and feet.

### B · Likeness and appearance
- [ ] **Face likeness** — Match facial structure, nose, brows, eyes, jaw and beard from approved views.
- [ ] **Hair likeness** — Match loc hairline, length, density, placement and silhouette.
- [ ] **Skin and tattoos** — Match skin tone and anatomically correct tattoo placement; no baked shadows or invented details.
- [ ] **Shorts fit** — Separate garment geometry, correct length, drape, waist, seams and side panels.
- [ ] **Logo placement** — Compare each approved graphic, scale, orientation and position; rear markings require rear reference.
- [ ] **Gloves and feet** — Match glove silhouette, fingers, wrist closure and bare feet.

### C · Rig and movement (not certified by a still)
- [ ] **Neutral pose** — Natural neutral alignment, no clipping or collapsed joints.
- [ ] **Fight stance** — Correct guard, foot spacing, shoulder posture and weight distribution. Native rest pose alone cannot pass.
- [ ] **Deformation readiness** — Inspect shoulder, elbow, wrist, spine, hip, knee and ankle through strike, clinch and ground poses; no stretching or bulges. Requires moving rig tests.
## Evidence
Each exported JSON identifies the active asset hashes, view/pose, reference filename, per-item Pass/Revise/Unreviewed and correction notes. Export before model changes; never infer pass from missing evidence. Shape-only screenshot, textured screenshot and actual movement recording are separate evidence. Review does not automatically activate a fighter. 

## Dec 21 — Build 56 anatomical movement gate
The second owner rejection covers both shared animation and skin deformation. Require reference pose checks for straight punches (connected spine, rotation, shoulder socket) and both high kicks (near-extended apex, hip-side counter arm, target gaze). Require full-trajectory standing strikes to pass canonical joint-continuity audit before publishing; this does not certify skinned visual appearance, locomotion, clinch or ground deformation. Keep rig and owner visual approval OPEN. See KEY-POSITIONS.md and MODEL-A-C-GAMEPLAY.md.

## Build 57 — head-kick owner correction
Build 56 numerical knee flex check was insufficient: owner identified nearly horizontal shin on displayed high kick and wrist across leg. Add KP-HK-001 native rendered joint and toe elevation checks across impact window, both sides, at range and on misses. Counter-hand target must be outside and slightly rearward/down of kicking hip, not camera-fixed. Both exact pinned models tested for native joint placement; full skin visual and physical-mobile sign-off remains OPEN.

## Build 58 — head-kick full sequence review
Pending owner visual approval, not a mesh redesign: see KP-HK-002. Both native models now follow the shared support step, shoulder/forearm counter-coil, hips-first opening, arm sweep and near-extended head-height apex. Added preparatory native wrist/toe measurements and mirrored live 1v1/1v2 tests; full 190-test local suite passes. Root-lunge, hitbox, damage and animation duration unchanged. Evaluate the whole clip at quarter speed; owner feedback on likeness and other motions remains open.

## Build 61 — body baseline owner-approved for universal roster
The Dec 22 owner approved the demo human body as sufficient for replacing the segmented generic fighters, with per-fighter hair/shorts/etc. and existing fight styles retained. Freeze the Model A body and weights as the standard human foundation; Hadxian remains personalized and Vanguard separate. Generic loc tubes are removed and existing appearance presets applied. This is explicit practical body-direction approval; do not mark every detailed likeness, native deformation, garment, or physical-device checkbox as passed without evidence. See MODEL-A-C-GAMEPLAY.md.
