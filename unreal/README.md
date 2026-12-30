# Tic-Tac-Toe-Combat for iPhone (Unreal Engine 5.8)

This is the native iPhone rebuild of the web game in `simulator/`. The web game is
unchanged and stays the reference until the Unreal build matches it.

- `TTTCombat/` — the Unreal project (`TTTCombat.uproject`), set up for iPhone.
  - `Source/TTTCombat/TTTCCore/` — the game rules in plain C++ (no Unreal headers),
    ported line by line from the web game. `TTTCCrowd` is the web game's own fight
    engine (`simulator/crowd.ts`, which the live game runs for every match), and
    `TTTCJsMath` is the browser's own trigonometry, so matches replay bit for bit.
  - `Source/TTTCombat/Game/` — the Unreal side: the match runs `TTTCCrowd` every 1/30 s
    and draws its poses on the blocks and skin bodies, with the arena, cameras and
    touch controls (in progress). The match settings (opponents, behaviour, styles,
    arena, lives, teams, referee) are on `TTTCGameMode`.
  - `Content/Data/` — tuned numbers exported from the web game (JSON), the built skeleton
    (`rig-*.txt`) and the two skin bodies (`skin-*.bin`).
  - `Content/Python/init_unreal.py` — runs when the editor opens and makes the two skin materials.
- `tools/` — the scripts that export the data and record the web game's golden traces.
- `core-tests/` — builds `TTTCCore/` on any computer and runs the web game's tests on it.
- `PORT-MAP.md` — what carries over from the web game and where it lives now.
- `PLAYER-FEATURES-UNREAL.md` — the 63 player features and their Unreal status.

## Keeping the web game and the Unreal build in step

The web game stays the one to test on a phone, and every change goes into both. The
tuned numbers live in the web game and the scripts in `tools/` copy them over. After a
change to the web game's rules, rerun the golden scripts (each one says how at its
top); the tests below then show any part of the Unreal port that no longer matches.
Most scripts need the motion files, so run them with the hooks, from `simulator/`:
`node --import tsx --import ../unreal/tools/node-hooks.mjs ../unreal/tools/<script>.mts`.

Last brought in step on Dec 30, 2026 with web commit f50600d: ground strike damage (full
on top, 60% underneath), punches and hooking elbows in every ground position, grappler and
Muay Thai pace, the guard angle that follows the opponent and the camera, 90% back-up
speed, 5 o'clock circling, faster movement outside striking range, free-for-all and team
switching, ground reversals and getting up when left alone, the owner's ground placements
and joint limits, letting go from the back with a double-damage punch, the 5 minute clock,
the winner's celebration, watching on after you are out, and the match stats. Visual-only
pieces and screens (team colours and ring numbers, referee fade, painted looks, the knob
menu, the Fighters sheet and Customize, the opponent guide, the stats screen, the match
clock and 3-2-1 start, the clinch radar ring, the Skip to results button) wait until the
game can be played on a Mac.

## Check the rules on any computer

```
cmake -S unreal/core-tests -B /tmp/core-build -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/core-build -j
/tmp/core-build/core_tests
```

## What building onto an iPhone needs (owner's steps)

Versions are Epic's current recommendation for Unreal 5.8 (iOS development
requirements page, read 2026-12-28).

1. A Mac, ideally Apple silicon, on macOS 15 (Sequoia), with Xcode 26.1 or later from the App Store.
2. An Epic Games account, the Epic Games Launcher, and Unreal Engine 5.8 installed
   with the iOS target platform. Creating the account and accepting Epic's licence is the owner's step.
3. An Apple Account signed in to Xcode (Xcode > Settings > Accounts). A free account can
   install on your own iPhone for testing; TestFlight and the App Store need a paid
   Apple Developer Program membership. Joining and accepting Apple's terms is the owner's step.
4. An iPhone 11 or later on iOS 17 or later, with Developer Mode on, connected by cable.
5. A bundle identifier registered to your Apple team. The project uses
   `com.hadxianking.tttcombat` as a placeholder (Config/DefaultEngine.ini).
6. Open `TTTCombat.uproject`. Unreal offers to build the C++ module; say yes. The
   Unreal-side code has not been compiled yet (no Mac here), so send the build log
   if it stops, and the fixes go in this branch. On this first open the editor also
   makes the skin materials in Content/TTTC (Output Log lines start with "TTTC:").
7. In the editor: Platforms > iOS > Package or Launch to your connected iPhone.
