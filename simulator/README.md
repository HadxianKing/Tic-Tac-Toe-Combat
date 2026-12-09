# TTTC Physics Lab v0.1 — isolated evaluation
This folder is an experimental two-controller test bench, not a deployed simulator. Main Studio is unchanged. No private fight data, real fighter models, third-party assets or paid services are included.

## Run
From repository root, with Node 22.12+ (prefer current 22 LTS):
    cd simulator
    npm install
    npm test
    npm run build
    npm run dev
Open the preview URL. The Vite development server is for testing, not production. No Replit Agent needed. Direct dependency versions pinned; lockfile not yet generated because package registry DNS is unavailable in development environment. A network-enabled run must generate and audit the lockfile before release. Do not assume package install or headless/browser tests have passed until CI reports results.

## Imported systems
- RFC / Cannon-es: original 17-part hybrid kinematic/passive/active character controller, procedural mesh, limb kinematics, stamina, motion style and AI modules. See vendor/rfc/LICENSE and vendor-manifest.json. Upstream 96ac1ff9a57d86be0bd478719c7c9b96171e945e. No EA affiliation or proprietary EA technology implied by upstream comments. No full combat hit/scoring engine imported. Default generic Red/Blue characters.
- Stick & Steel / Rapier: original articulated RigSimulation with pose targets, joint constraints, assisted balance and hand/limb geometry. See vendor/stick-steel/LICENSE and vendor-manifest.json. Upstream 4c8e1d05a1ec47db93b687a81a82878727308b20. No weapons, networking, sounds, fonts, or other assets imported.
- Yuka: actual SeekBehavior for engine-independent local approach/stop objective. Not a learned or MMA-specific opponent. RFC's own AI is a separate optional mode on Cannon; no damage scoring.
- Three.js: common visualization and camera. Rapier WASM and Cannon-es JavaScript are alternative physics solvers, not simultaneous solvers for the same bodies.

## Controls and experiments
Select engine then load/reset; press Play or Single step. Hold arrows/WASD or touch D-pad, rotate camera, slow down, choose idle or local Yuka opponent, apply a synthetic perturbation, release controllers. Rapier pose presets and muscle setting are independent; RFC guard is available. Rapier target-origin movement uses assisted support; not yet validated gait. No grip acquisition or positional code reconstruction yet. Engine metrics report body count, finite transforms, pelvis height, collision starts, mean step cost, and Rapier joint-anchor error. Collision counts include floor and internal events and are not hit counts. Different rigs, control loops and timesteps mean this is a smoke test, not a fair performance ranking.

## License and next gates
Preserve original license notices; all vendor files copied verbatim at pinned commits. npm dependency notices: Three.js MIT https://github.com/mrdoob/three.js ; Cannon-es MIT https://github.com/pmndrs/cannon-es ; Rapier Apache-2.0 https://github.com/dimforge/rapier ; Yuka MIT https://github.com/Mugen87/yuka . Build artifacts require dependency notices and license audit before public distribution. No asset licenses inferred from code licenses.
Next: verify install/build/headless tests; actual browser and iPhone; common rig + common timestep controlled benchmark; contact-gated attachment/release; foot placement and balance; independent pose editor and approved motion imports; then numerical position metadata and gameplay. Do not infer observed fight outcomes from simulation. No merging to main until owner review and acceptance tests.

## v0.5 controls
Screen-directional movement uses the actual camera azimuth. Default follow camera keeps red left/blue right, with fixed and orbit alternatives. Independent pointer input for movement and attacks. Contextual elbows are experimental posed animations, not validated physical strikes. Clinch movement is cooperative shared displacement, not force-coupled resistance. No hit scoring.

## v0.6 camera modes
UFC-inspired Arcade and Cinematic tracking use independently tuned angular response and viewing elevation. Lock fighter sides preserves ordering at time of enable; unlocked tracking stays in a stable arena hemisphere and permits side exchange. Fixed and manual orbit remain available. These are original approximations, not EA's proprietary implementation. Direction mapping uses actual camera azimuth. Camera choice and side lock persist across orientation changes and engine resets within the session. See EA UFC5 accessibility resources and post-beta notes, plus Dexerto camera guide.

## v0.7 practice impact
Geometric swept contact proxies, arbitrary practice health. Regeneration, scripted ragdoll and recovery. Rapier recovery resets pose at landing position; Cannon uses vendor stand-up blend. Imported MIT FootTarget swingArc drives foot lift. Hook/uppercut experimental. No verified physical clinch grip.
