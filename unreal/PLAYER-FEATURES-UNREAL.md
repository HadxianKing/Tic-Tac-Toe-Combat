# Player features in the Unreal build

The same 88 features as simulator/PLAYER-FEATURES.md, with where each stands in the
Unreal build. "Rules ported" means the C++ in TTTCCore/ passes the web tests; the feature
still needs its Unreal side before a player can use it on the phone. "Ported in the
engine" means it is part of TTTCCrowd, the web game's own fight engine, which the Unreal
match now runs: twelve recorded web matches replay on it tick for tick (refreshed Dec 29
with the defense, fighter brains, ground brain, stance switching and looks).

| ID | Feature | Unreal status |
|---|---|---|
| PF-01 | Mode picker: Play, Watch, MMA series and the other game modes | to do |
| PF-02 | Fighters count, 1 v 1 up to 10 v 11 | engine ported (TTTCCrowd runs up to 21 fighters; Opponents setting); setup screen to do |
| PF-03 | Customize roster: pick, preview (front, side, back, zoom), mix and apply opponents | to do |
| PF-04 | Arena size, lives, teams, referee and referee chaos switches | engine ported (arena size, lives, teams, referee, arcade referee as settings); setup screen to do |
| PF-05 | Reset and Play / Pause buttons | Reset and Pause buttons scaffolded |
| PF-06 | Opponent behaviour picker (passive, pressure, grappler and the rest) | every web behaviour ported (Behaviour setting: nearest is Characters Default style, plus hunt, defensive, pressure, idle, grappler, clinch-attacker, ground-pound) and ten fighter styles; picker screen to do |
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
| PF-64 | The referee fades when he stands in the middle of the view, Fighter POV included | to do (visual, held) |
| PF-65 | A fighter knocked down at the fence falls, lies and gets up inside the cage | ported in the engine (KO-002) |
| PF-92 | Rear body lock: the stick walks the opponent around; letting go pushes off, and a punch from the back lets go and lands for double damage | ported in the engine (RBL-001..004) |
| PF-66 | Pulling back defends with blocks, parries, slips and rolls picked by the strike | ported in the engine (TTTCDefenseBrain), slips and rolls move the real pose; Unreal pull-back gesture wired |
| PF-67 | Timing matters: a read on time, a shell when the guard is held long | ported in the engine |
| PF-68 | Defense can fail, tires under combinations, chains into sequences; the status line names it | ported in the engine |
| PF-80 | Every opponent dressed for his style, with his own skin, hair, beard, eyes and face | look data ported (TTTCLooks, golden checks pass); painting it on the Unreal body to do (visual, held) |
| PF-81 | A new random lineup of styles and looks every match | ported (OpponentStyle "random", the default); Customize keeping picks to do |
| PF-82 | Fighters sheet with a Customize per size | to do (setup screen, held) |
| PF-95 | Teams at the top of the Fighters list | to do (setup screen, held); teams setting works |
| PF-96 | A match starts with 3 lives unless you pick Practice | ported (Lives defaults to 3) |
| PF-83 | AI fighters defend in every mode except Passive, by their style's guard number | ported in the engine |
| PF-84 | Modes that override styles set their own guard level | ported in the engine |
| PF-85 | Computer fighters mix ground choices, seeded, so fights reach every position | ported in the engine (TTTCGroundAI) |
| PF-86 | A fighter asking for the takedown pulls an arm's-length clinch in close | ported in the engine (CLN-005) |
| PF-87 | Every opponent choice works at every fighter count, Teams on or off | ported in the engine (MODE-001..003) |
| PF-88 | Defensive / evasive mixes pulling away with defending the takedown | ported in the engine (EVA-001) |
| PF-89 | Teams starts ticked; team numbers on foot rings, team 1 green and team 2 red bars | engine side ported; ring numbers and bar colours to do (visual, held) |
| PF-90 | An arrow beside Opponent explains every choice | to do (setup screen, held) |
| PF-91 | Boxers and counter strikers defend most often, wrestlers seldom | ported (guard numbers) |
| PF-97 | Clinch attacker drives round the cage in spells; the merged Opponent menu | ported in the engine (CLN-006/007); menu to do |
| PF-98 | Characters Default style: each opponent runs its own style's brain | ported in the engine (TTTCFighterBrain), replays the web game exactly |
| PF-99 | Everyone starts orthodox; the player switches stance from the knob menu | engine side ported (Crowd::setStance); knob menu to do |
| PF-100 | Computer fighters switch stance when it suits them | ported in the engine (TTTCStance) |
| PF-101 | One knob menu with Standing, Clinch and Ground tabs | to do (held); a grip picked on the ground is kept, as the web game |
| PF-24 | Guard follows the opponent and the camera: within 62 degrees of straight away guards | ported (standingGesture with the on-screen away direction; Fighter POV too) |
| PF-31 | Half guard: the bottom's same-side leg crosses over the top's trapped calf, knee up | ported (owner's Dec 29 placements in TTTCGrapplePoses) |
| PF-111 | Every ground position can be reversed from the bottom; a fighter left alone on the mat gets up | ported in the engine (REV-001, GU-001) |
| PF-112 | Ground positions follow the owner's placement rules (knee on belly, posted leg, two-glove guard) | ported (TTTCGrapplePoses); replays the web game exactly |
| PF-113 | No knee bends backward and no ankle twists or folds the wrong way on the ground | ported (limitJoints, JNT-001/002) |
| PF-127 | The fighter count picks the cage: 4 or fewer small, 5 to 10 medium, more than 10 large | ported (cageFor); the setup screen that uses it to do (held) |
| PF-130 | Every match runs on a 5 minute clock | ported (MATCH_SECONDS, on in the Unreal match); the clock on screen to do (visual, held) |
| PF-131 | A stats screen at the end of each match | the numbers are ported (TTTCMatchStats); the screen to do (held) |
| PF-133 | With Teams, the stats add up by team | ported (TTTCMatchStats); the screen to do (held) |
| PF-132 | All matches tally by fighter style | tally ported (TTTCMatchStats); saving it on the phone and the screen to do (held) |
| PF-134 | A big 3, 2, 1, Fight! starts every match | to do (visual, held) |
| PF-135 | Out of lives, the fight goes on to watch; Skip to results | engine side ported (playerOut, skipToResults); the button to do (held) |
| PF-136 | The stats list sorts by time alive, winner first | ported (report places); the screen to do (held) |
| PF-137 | The winner celebrates for about 3 seconds when a match ends | ported in the engine (STAT-011), on in the Unreal match, replays the web game |
| PF-138 | Every Opponent choice is a free-for-all unless Teams is ticked | ported in the engine (FFA-001) |
| PF-160 | Ground buttons: punches on the first row, elbows on the second, in every position; strikes from on top do full damage, from underneath 60% | ported in the engine (GND-DMG-001) |
| PF-171 | Grappling styles strike from on top every 1.5 to 1.9 s | ported (GAI-004/005) |
| PF-172 | Muay Thai throws more knees and elbows in the clinch | ported (BRAIN-002) |
| PF-150 | Every ground punch and elbow lands on the head or body at its peak, leaning in from the hips | ported (GRD-001..004) |
| PF-151 | Every ground strike button does damage in each position | ported (GRD-004) |
| PF-161 | From underneath, punches reach and elbows land with the elbow | ported (BOT-ELB-001) |
| PF-162 | Elbows are thrown like a hook, standing, in the clinch and on the ground | ported (ELB-HOOK-001/002) |
| PF-173 | Backing away runs at 90% of forward speed | ported (MOVE-010) |
| PF-174 | The lower diagonal toward the opponent steps around him | ported (MOVE-011) |
| PF-175 | Fighters move up to 35% faster outside striking range | ported (MOVE-012) |
| PF-176 | The follow cameras keep the heads clear of the top band | ported (CAM-006, TTTCCameraRig) |
| PF-110, PF-114, PF-120, PF-125, PF-126, PF-142, PF-143, PF-148, PF-149 | Customize team colours and Team switch, clinch radar ring, Fighters list scrolling and wording | to do (setup screens and visual, held); slot teams from Customize are ported in the engine |
