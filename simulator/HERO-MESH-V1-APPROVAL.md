# Hadxian Hero Mesh v1 — body-first acceptance protocol
Status: no final body approved. Maintain the current playable procedural Hadxian as rejected visual baseline. Candidate A is the anatomical base (MakeHuman CC0) refined to owner proportions, with current reference-transfer 01 as an unapproved appearance derivative. Candidate B is a separately built, rights-cleared human body guided by the older Vanguard humanoid's proportions and movement. Candidate B01 is now an independently generated continuous implicit-surface mesh, with approximate matching rest pose and 1.81539 m height; static, unrigged and unapproved. It uses no Vanguard geometry. Vanguard is a legacy distinct 49-joint rig with embedded locomotion clips; source asset rights are not confirmed, do not redistribute or bundle it. If owner has an authorized local copy, import it in either studio slot for private inspection. Neither a generic armored character nor a single posed portrait establishes exact anatomy.
## B01 build and inspection
From simulator: `python -m pip install numpy scikit-image trimesh`, then `python build-hero-athletic-b.py public/models/hero-athletic-b/hero-athletic-b01.glb`. The CI workflow generates the GLB and report before Vite build. In Character Studio use Compare body A vs B or open character-studio.html?compare=ab. The loader checks the generated SHA-256 and triangle count; A/B camera is synchronized. Local B01 generation measured 42,594 vertices, 85,184 triangles, one watertight component and 1.81539 m height; exact counts/hashes may vary with library versions. B01 is a procedural proportion study, not a detailed anatomical sculpt: simplified head, mitten hands, painted shorts, approximate pose, no rig or original Vanguard asset. Proportions are design assumptions, not measurements of the owner. No approval or gameplay activation is implied.
## Review sequence
1. Lock approved front/side/rear neutral references, face close-up and shorts photos; record owner height/wingspan and shoulder breadth if available. Unknown views stay unknown. Existing guard portrait is visual direction, not calibrated scan. No public personal reference images or paid service without authorization.
2. Compare A and B at same meter scale, angle, lighting and pose. Shape-only mode removes surface textures/colors, not garment/hair geometry. Inspect front/back/left/right/three-quarter; record joint-center measurements separately from mesh breadth. Use owner-supplied real measurements rather than invented ratios.
3. Approve geometry before investing in likeness textures. Any failed body item requires a revised version and new review. Do not replace geometry with the old procedural body.
4. Approve face/locs/beard, skin materials and tattoo placement, independent shorts garment topology and fit, correct rights-cleared logos/placement front and rear, gloves. Do not mistake low-resolution projected colors for a sculpt or PBR material.
5. Bind approved body to TTTC compatible visual rig; preserve original physical combat dimensions and controls until explicitly recalibrated. Validate weights, bind matrices, shoulder/elbow/knee/hip deformation and guard, movement, strikes, clinch/ground poses. Native rest-only models cannot pass movement acceptance.
6. Derive mobile LODs; compare same input traces, hit/guard/contact/foot planting/ground collision and full-body camera across 1v1, 1v2 and melee. Owner physical iPhone approval required before default activation. No self-service automation until the first body and likeness are accepted.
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
Each exported JSON identifies both asset hashes, view/pose, reference filename, per-item Pass/Revise/Unreviewed and correction notes. Export before model changes; never infer pass from missing evidence. Shape-only screenshot, textured screenshot and actual movement recording are separate evidence. Review does not automatically activate a fighter. 
