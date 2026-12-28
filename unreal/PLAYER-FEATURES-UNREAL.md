# Player features in the Unreal build

The same 63 features as simulator/PLAYER-FEATURES.md, with where each stands in the
Unreal build. "Rules ported" means the C++ in TTTCCore/ passes the web tests; the feature
still needs its Unreal side before a player can use it on the phone. "Ported in the
engine" means it is part of TTTCCrowd, the web game's own fight engine, which the Unreal
match now runs: twelve recorded web matches replay on it tick for tick.

| ID | Feature | Unreal status |
|---|---|---|
| PF-01 | Mode picker: Play, Watch, MMA series and the other game modes | to do |
| PF-02 | Fighters count, 1 v 1 up to 10 v 11 | engine ported (TTTCCrowd runs up to 21 fighters; Opponents setting); setup screen to do |
| PF-03 | Customize roster: pick, preview (front, side, back, zoom), mix and apply opponents | to do |
| PF-04 | Arena size, lives, teams, referee and referee chaos switches | engine ported (arena size, lives, teams, referee, arcade referee as settings); setup screen to do |
| PF-05 | Reset and Play / Pause buttons | Reset and Pause buttons scaffolded |
| PF-06 | Opponent behaviour picker (passive, pressure, grappler and the rest) | every web behaviour ported (Behaviour setting: nearest is the web default, plus hunt, clinch, defensive, pressure, retreat, idle, grappler, clinch-attacker, ground-pound) and ten fighter styles; picker screen to do |
| PF-07 | Health bars for you and your target, practice status and hit messages | health bars and hit message scaffolded |
| PF-08 | Status line names the ground position and whether you are on top, and which leg is trapped in half guard | status line scaffolded (position, top or bottom, trapped leg) |
| PF-09 | Target referee button, referee health and drain, referee messages | engine ported (referee targeting, health, hits, blast); target button and referee bar to do |
| PF-10 | Six camera views: Arcade, Ref cam, Cinematic, Fixed (close), Manual orbit, Fighter POV | six views scaffolded (camera button cycles them) |
| PF-11 | Reset camera button | Reset scaffolded |
| PF-12 | Ref cam fits both fighters, feet to head, and stays inside the cage | to do |
| PF-13 | Fighter POV follows your head, looks at the opponent on the ground and never flips | POV maths ported; view to do |
| PF-14 | Referee keeps out of the camera's line and fades when he would block it | referee path ported; fade to do |
| PF-15 | Joystick moves your fighter, with dead zone and proportional speed | joystick with dead zone scaffolded |
| PF-16 | Clinch on the joystick knob: it turns green in clinch range; one tap clinches, then one tap does what the knob reads, two taps let go, three taps open the grip or ground menu | knob taps scaffolded (1 clinch, 2 let go, 3 ground choice) |
| PF-17 | Knob hint line under the joystick says what the knob does now | knob hint scaffolded |
| PF-18 | Green load ring round the joystick while you pull down for a takedown, and while escaping or reversing on the ground | load ring scaffolded |
| PF-19 | Jab, cross, lead hook and rear hook buttons, with head or body by joystick direction | buttons scaffolded; head or body by stick ported |
| PF-20 | Lead and rear kick buttons: low, body and head kicks by joystick direction; head kicks travel at jaw height | kick buttons scaffolded; low, body, head by stick ported |
| PF-21 | Hold a punch for the long-extension version (stiff jab, stiff cross); leaping attacks on the forward diagonal | hold for long versions scaffolded and ported |
| PF-22 | Range assist: a slightly long jab or cross steps in and lands | ported in the engine (attackDrive range assist) |
| PF-23 | Close range turns punches into elbows and kicks into knees, in and out of the clinch | elbow and knee switch ported |
| PF-24 | Guard on the diagonals, with real blocking | ported in the engine: the guard hands block strikes and low kicks are checked; guard on the stick diagonals to do on the phone |
| PF-25 | Game controller support with remappable buttons | to do |
| PF-26 | Clinch entry, push off, framing and release, with grips (collar tie, double collar, underhooks, crossface and more) | ported in the engine (entry, push off, framing, release, every grip for both fighters); player grip menu to do |
| PF-27 | Clinch knees and elbows land real damage; clinch turns and fence pressure | ported in the engine (clinch strikes, turns and fence leverage) |
| PF-28 | Rear body lock entry from behind | ported in the engine (rear body lock entry and mat return) |
| PF-29 | Long-range tie leans in so the elbows bend | ported in the engine (lean into reach) |
| PF-30 | Takedown from the clinch by holding down, contested by the opponent | takedown rules ported |
| PF-31 | Takedowns land on either side at random; half guard locks the same-side leg with a figure four | random side and half guard figure four ported (positions match the web game) |
| PF-32 | Holding down moves forward a position (half guard to knee on belly or mount, turtle to back control) | rules ported |
| PF-33 | Holding up steps back a position in every sequence; from half guard you stand up and leave the opponent down | rules ported |
| PF-34 | Pick mount or knee on belly as your favourite (ground menu, or the knob's label) | to do |
| PF-35 | Knee on belly: shin across the belly, near hand on the torso, other leg posted out in a T, mirrored | knee on belly position ported |
| PF-36 | Ground strikes from the top, mount elbows on the second button row, strikes land on the body's surface | ground strikes and mount elbows ported (pose, swept contact, damage scale) |
| PF-37 | Bottom fighter escapes, stands up, reverses, covers or holds | rules ported |
| PF-38 | No body part goes inside the other fighter, and the pair never goes through the cage | ported: pair resolver and cage keep-in run on every ground step |
| PF-39 | Wall assist on escapes and the referee's stand-up after inactivity | rules ported (wall assist, inactivity) |
| PF-40 | Knockdowns, getting back up, and recovery while the other fighter keeps moving | ported: the engine's knockdown fall and four-stage get-up, drawn as the web game draws them |
| PF-41 | Referee breaks stalemates, separates fighters and calls the next downed fighter | ported in the engine (stalemate break, separation, inactivity call); referee model is a stand-in column |
| PF-42 | Arcade referee with health, blast and five-second down | ported in the engine (health, blast and its drain, five-second down) |
| PF-43 | Crowd of up to 20 fighters picking their own targets | ported: the crowd engine itself (Opponents setting up to 20); roster screen to do |
| PF-44 | Celebrations after a win, chosen per fighter | ported: backflip, handstand, cheer, wave and dance play on the skeleton and the skin, as in the web game; choosing them per fighter (roster screen) to do |
| PF-45 | Your likeness fighter on a full humanoid skeleton, on by default; other fighters keep their own bodies | ported: your fighter wears the likeness body (proportions, colours, shorts), the opponent the anatomy body; the roster's own looks are still to do |
| PF-46 | Fighter visual choices: Model A, Vanguard, compare and swap, restore roster | to do |
| PF-47 | Fighter presets, saved moves and default moves | to do |
| PF-48 | Custom fighter: skin tone, shorts, hair, style and beard | to do |
| PF-49 | Toughness setting expands health without weakening strikes | ported in the engine (toughness per fighter); setup screen to do |
| PF-50 | Record, confirm, save, enable, watch and test gesture combos | combo matching ported; default Jab Cross Hook runs; record and save screens to do |
| PF-51 | Technique library with favourites | to do |
| PF-52 | Academy lessons and the read-aloud controls guide | to do |
| PF-53 | Spectator stands, crowd sound and volume; the crowd reacts to takedowns and knockouts | crowd reaction ported (matches the web game) and the synthesized crowd sound plays (TTTCArenaSound); stands and the volume control to do |
| PF-54 | Octagon cage with fence collision | octagon fence collision scaffolded |
| PF-55 | Record the game to a video | to do |
| PF-56 | Motion preview and full-body rig retarget | to do |
| PF-57 | Physics panel: speed, single step, push test and release | to do |
| PF-58 | Stock fighters have painted faces (brows, lids, lips, irises) | to do |
| PF-59 | On the ground no skin sinks into the mat, with you on top or underneath | ported: mat-depth check and the skeleton's foot, toe, knee and ankle floor rules |
| PF-60 | A third fighter steps back out of a pair on the ground instead of standing in them | ported in the engine (VOL-004) |
| PF-61 | In a clinch, left and right on the stick follow the screen as it is now; a mostly sideways push pulls straight away | ported |
| PF-62 | From mount the top row punches and the bottom row throws elbows, and all four land | ported in the engine (mounted hooks become elbows) |
| PF-63 | The bottom fighter's hands stay up in front: a shield in mount, framing in knee on belly | bottom hands shield and frame ported |
