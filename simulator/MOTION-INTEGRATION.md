# Authorized integration register — initial v0.28 audit
Owner approval is independent from automated tests. No new motion is approved merely because imported. Maintain exact source, license, source clip, hash, rig mapping, mode coverage, tests, visual review, approval date/version and regression reference. Current owner likes stylized characters, stiff punch timing, straight teep and current camera scale; approval of those characteristics is not approval of all animations.
| Item | Stored | Viewer | Duel | Crowd/play/watch | User approval |
|---|---|---|---|---|---|
| Quaternius idle, walk, run, jog | 4 VRMA | yes | no | no | not reviewed |
| Quaternius punch, hit, fall | 3 VRMA | yes | no | no | not reviewed |
| Quaternius jump start, loop, land | 3 VRMA | yes | no | no | not reviewed |
| Procedural strikes and stance | code | combat | yes | partial parity | specific motions praised; full not approved |
| Paired clinch and grappling | code | combat | yes | partial parity | visual review ongoing |
| Procedural raised-arm celebration | code | no separate viewer | no | AI post-KO | unapproved |
| Flying knee/kick | no verified clips | no | no | no | requested |
| Paired wrestling motion capture | no verified clips | no | no | no | requested |
| Shared shot arbitration v0.28 | code | n/a | candidate | candidate | pending |
| Referee speed v0.28 | code | n/a | candidate | candidate | pending |
| Referee chaos | code | n/a | not ordinary duel | opt-in/hunt | ongoing |
| Online multiplayer | no | no | no | no | planned |
## Asset candidates (not downloaded)
Quaternius UAL https://quaternius.com/packs/universalanimationlibrary.html CC0, free standard and expanded sets differ; investigate dance, jump and flip source clips. Mixamo https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html royalty-free game use, do not redistribute raw source without permission. VRMA https://vrm.dev/en/vrma/ humanoid animation mapping. Existing exact manifests public/motions/manifest.json. Do not count discovered assets as acquired. 
## Retarget acceptance
Canonical anatomical names, bone length and axis metadata, world/rest orientation, pelvis translation, spine/twist, foot/toe IK, joint limits, contacts, collision proxies, paired anchors and timing, no root teleport; validate silhouette and high kick against existing accepted scale. Independent assets may be previewed but not advertised as playable until runtime adapter and contact tests pass. Maintain mode matrix: duel, 2–21 crowd, play/watch, practice, future online; normal vs chaos official policies explicit. Keep a user-approval ledger with clip id, version and scope; no inference of approval from test pass.

Normal official contact candidate: shared geometric head/body/leg hit detection and standing spacing for both backends, ordinary 50HP/5s knockdown and immunity; no shockwave outside opt-in. Existing deliberate referee targeting remains arcade-only. Temporary intervention contact in crowd candidate; full official physical collision, interruption and visual verification pending.

Custom combinations candidate: validated local library with 2–24 ordered joystick sectors within 3s and mandatory ending attack button, up to three actual procedural techniques/contextual steps, shared browser input path for touch/controller/keyboard, preset-enabled IDs and test-vs-idle. Runtime uses regular movement/strike/grapple commands, range/resistance preserved. Not AI slot integration yet, no guaranteed hits, no standalone replay animation; manual input after neutral cancels. Imported viewer clips remain unavailable as playable actions.

## v0.28 motion intake follow-up
Exact imported files: public/motions/dance.vrma blob 80432fb9357bcd8c8c5f5210469b3d0d425d3724 (Quaternius Dance_Loop, CC0, via Ekza; upstream SHA256 in manifest); public/motions/kaykit-simulation.glb blob 5b1de5d40a0854cb17b1823bed3b6fee781e5629 (Kay Lousberg, CC0 via NoLimitNexus/game-models, license stated in README and publisher page https://kaylousberg.com/game-assets/character-animations). GLB header inspected: 14 named tracks including Cheering, Waving, Lie_Down, Lie_StandUp, Sit_Floor_Down, Sit_Floor_StandUp. Six tracks exposed in viewer plus dance; other 8 KayKit tracks stored but not surfaced. All new assets owner-unapproved. Candidate three imported upper-body celebration adapters (dance, cheer, wave) and existing arms-up fallback, no full-body retarget or combat clip integration. Source direction map, fixed upper/lower segment lengths, same original meshes, no added joints; active in AI crowd post-KO roam if assets map/load, fallback otherwise. Default per each 10 skin profiles (not unique motion per profile), one slot selection for roster AI; up to 3 in saved fighter settings, only crowd AI/watch use. Duel post-KO celebration remains missing. Rig audit checks 15 core joint names, optional neck/shoulders/toes; not full skeletal compatibility certificate. Visual test and user approval outstanding. Backflip, flying strikes, paired grappling clip intake still pending. KinemIQ 35-clip CC0 pack and expanded 460-clip library (mixed CC0/CC BY) research links https://github.com/Kinemiq/free-game-animations and https://kinemiq.app/free-game-animations/; not downloaded.

## Release gates — latest owner request
v0.27 full CI 48648187369 succeeded and Pages publication 48658934135 succeeded. v0.28 shared wrestling and normal official contact CI 48659715281 succeeded (115 tests), gesture editor CI 48660216469 succeeded (117 tests), published Pages run 48660623740 success. New animation import candidate 357c2d0978c154432f72e3e082672f7eab87a3c7 first failed the old exact-ten asset assertion; expanded manifest test retains hash checks and verifies named GLB clips. Follow-up browser checks explicitly exercise the new combination UI and imported clip viewer; pending. Do not publish failed candidate. No owner visual approval of new features yet. 
