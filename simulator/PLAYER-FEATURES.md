# Player features: the permanent list

Every feature a player can see or use in the game is listed here, with what checks it.
`node check-player-features.mjs` reads this table before every test run (`npm test`)
and fails the build if a check it names has gone missing: a test was deleted, a
browser step was removed, or a control vanished from the page.

**Rules for anyone changing the game (people and Claude alike)**

1. Before a change ships, run `npm test` and the phone browser test (`npm run test:browser`).
   Both read this list; a missing feature stops the build.
2. When you add a feature a player can see or use, add a row here in the same change,
   with at least one check. When you change how a feature is used, update its row.
3. Never delete a row to make the build pass. If a feature is retired on purpose,
   move its row to "Retired on purpose" at the bottom with the date and who asked.

Check kinds: `lab:` a phrase from a test name in lab.test.ts, `browser:` a phrase in the
phone browser test (browser-test.mjs), `ui:` a control id that must exist on the page
(index.html). `manual` marks something only a person can judge; keep those few.

| ID | Area | Feature (what the player sees or does) | Checked by |
|---|---|---|---|
| PF-01 | Setup | Mode picker: Play, Watch, MMA series and the other game modes | ui:gameMode; lab:AUD-M01 canonical match routing |
| PF-02 | Setup | Fighters count, 1 v 1 up to 10 v 11 | ui:crowdCount; lab:crowd roster sizes |
| PF-03 | Setup | Customize roster: pick, preview (front, side, back, zoom), make all random and apply opponents; tap any fighter's card to see it in the preview | ui:countRows; ui:rosterRows; ui:applyRoster; ui:mixRoster |
| PF-04 | Setup | Arena size, lives, teams, referee and referee chaos switches | ui:arenaSize; ui:matchLives; ui:matchTeams; ui:referee; ui:arcadeReferee; lab:three-life match, teams |
| PF-05 | Setup | Reset and Play / Pause buttons | ui:load; ui:play; ui:stop |
| PF-06 | Setup | Opponent behaviour picker (passive, pressure, grappler and the rest) | ui:ai; lab:profiles distinguish tactics |
| PF-07 | HUD | Health bars for you and your target, practice status and hit messages | ui:hp0; ui:hp1; ui:hitmsg |
| PF-08 | HUD | Status line names the ground position and whether you are on top, and which leg is trapped in half guard | lab:GRP-011/013; browser:Half guard |
| PF-09 | HUD | Target referee button, referee health and drain, referee messages | ui:targetRef; ui:refHP; ui:refMessage; lab:player can explicitly target and land on the arcade referee |
| PF-10 | Camera | Six camera views: Arcade, Ref cam, Cinematic, Fixed (close), Manual orbit, Fighter POV | ui:camera; lab:screen movement and follow camera |
| PF-11 | Camera | Reset camera button | ui:fit |
| PF-12 | Camera | Ref cam fits both fighters, feet to head, and stays inside the cage | lab:wide arena camera frame |
| PF-13 | Camera | Fighter POV follows your head, looks at the opponent on the ground and never flips | lab:fighter POV follows native head; lab:CAM-004 |
| PF-14 | Camera | Referee keeps out of the camera's line and fades when he would block it | lab:REF-001 |
| PF-15 | Controls | Joystick moves your fighter, with dead zone and proportional speed | ui:joystick; lab:joystick dead zone |
| PF-16 | Controls | Clinch on the joystick knob: it turns green in clinch range; one tap clinches, then one tap does what the knob reads, two taps let go, three taps open the grip or ground menu | ui:knob; ui:clinch; browser:knob(2); browser:knob(3); browser:clinch sits on the joystick knob |
| PF-17 | Controls | Knob hint line under the joystick says what the knob does now | ui:knobHint |
| PF-18 | Controls | Green load ring round the joystick while you pull down for a takedown, and while escaping or reversing on the ground | ui:grappleRing; browser:green takedown load ring |
| PF-19 | Controls | Jab, cross, lead hook and rear hook buttons, with head or body by joystick direction | ui:jab; ui:cross; ui:leadHook; ui:rearHook; lab:Cannon lead and rear hooks register the intended head and body targets |
| PF-20 | Controls | Lead and rear kick buttons: low, body and head kicks by joystick direction; head kicks travel at jaw height | ui:leadKick; ui:rearKick; lab:AIM-002 |
| PF-21 | Controls | Hold a punch for the long-extension version (stiff jab, stiff cross); leaping attacks on the forward diagonal | lab:held straight punches reuse long-extension types; lab:upwards and forward diagonal select leaping attacks |
| PF-22 | Controls | Range assist: a slightly long jab or cross steps in and lands | lab:AIM-001 |
| PF-23 | Controls | Close range turns punches into elbows and kicks into knees, in and out of the clinch | lab:automatic range switches elbow and knee actions; lab:close clinch buttons map to elbows |
| PF-24 | Controls | Guard follows the opponent and the camera: pushing straight away from the locked-on opponent, or 45 degrees either side of it, guards, and the lower diagonals still guard, with real blocking | lab:straight up and down allow opposing circle movement; lab:AUD-S10 guard requires swept geometric interception; lab:DEF-008 the upper diagonal away from the opponent defends; lab:DEF-010 the guard follows the opponent and the camera; browser:DEF-010 |
| PF-25 | Controls | Game controller support with remappable buttons | ui:padPanel; ui:padReset; lab:controller edges, deadzone |
| PF-26 | Clinch | Clinch entry, push off, framing and release, with grips (collar tie, double collar, underhooks, crossface and more) | lab:action sequence queue and clinch enter / exit; lab:release is conditional; lab:grip targets are finite |
| PF-27 | Clinch | Clinch knees and elbows land real damage; clinch turns and fence pressure | lab:Cannon active clinch cycles opposing punches; lab:Cannon unilateral clinch turn |
| PF-28 | Clinch | Rear body lock entry from behind | lab:rear entry geometry |
| PF-29 | Clinch | Long-range tie leans in so the elbows bend | lab:CLN-002 |
| PF-30 | Ground | Takedown from the clinch by holding down, contested by the opponent | lab:grapple contested takedown; lab:one-second shot |
| PF-31 | Ground | Takedowns land on either side at random; in half guard the bottom's same-side leg crosses over the top's trapped calf, knee up | lab:GRP-011/013 |
| PF-32 | Ground | Holding down moves forward a position (half guard to knee on belly or mount, turtle to back control) | lab:knee on belly shares the advanced tier; lab:grapple contested takedown |
| PF-33 | Ground | Holding up steps back a position in every sequence; from half guard you stand up and leave the opponent down | lab:GRP-018 |
| PF-34 | Ground | Pick mount or knee on belly as your favourite (ground menu, or the knob's label) | ui:preGround; browser:Ground mode |
| PF-35 | Ground | Knee on belly: shin across the belly, near hand on the torso, other leg posted out in a T, mirrored | lab:GRP-001/002/005 ground and get-up legs |
| PF-36 | Ground | Ground strikes from the top, mount elbows on the second button row, strikes land on the body's surface | lab:Cannon top ground punches make real contact; lab:GRP-016 |
| PF-37 | Ground | Bottom fighter escapes, stands up, reverses, covers or holds | lab:mount and back control escape to turtle; lab:AUD-G07 reversal pilot; lab:ground cover and hold |
| PF-38 | Ground | No body part goes inside the other fighter, and the pair never goes through the cage | lab:VOL-002 every ground position; lab:VOL-002 live arena; lab:CAGE-001 |
| PF-39 | Ground | Wall assist on escapes and the referee's stand-up after inactivity | lab:wall-assisted escape; lab:passive paired ground never triggers referee |
| PF-40 | Fight | Knockdowns, getting back up, and recovery while the other fighter keeps moving | lab:practice hit deduplication, recovery delay and knockdown; lab:Cannon repeated recovery |
| PF-41 | Fight | Referee breaks stalemates, separates fighters and calls the next downed fighter; at a knockdown he moves the others back to 1.5 m from the downed fighter (halved from 3 m, owner 2026-12-31), while the chaos shockwave keeps its 6 m reach; while he moves the player back, the joystick still steers sideways and strikes still go out at anyone in reach, but the player can't move toward the downed fighter | lab:referee travels before clearing fighters; lab:Cannon resisting stalemate referee; lab:REF-002 the referee moves fighters back half as far; lab:REF-003 while the referee moves the player back |
| PF-42 | Fight | Arcade referee with health, blast and five-second down | lab:arcade official 50 health |
| PF-43 | Fight | Crowd of up to 20 fighters picking their own targets | lab:crowd 12 opponents spawn; lab:20-fighter large arena |
| PF-44 | Fight | Celebrations after a win, chosen per fighter | ui:celebrationChoices; lab:RIG-SKEL backflip celebration |
| PF-45 | Fighter | Your likeness fighter on a full humanoid skeleton, on by default; other fighters keep their own bodies | ui:avatarRig; lab:RIG-SKEL only the owner fighter takes the likeness |
| PF-46 | Fighter | Fighter visual choices: Model A, Vanguard, compare and swap, restore roster | ui:fighterVisual; ui:selectModelA; ui:selectVanguard; ui:compareModels |
| PF-47 | Fighter | Fighter presets, saved moves and default moves | ui:fighterPreset; ui:savePreset; ui:resetMoves; lab:new tap hold and directional attack bindings |
| PF-48 | Fighter | Custom fighter: skin tone, shorts, hair, style and beard | ui:customTone; ui:customShorts; ui:customHair; ui:applyCustom |
| PF-49 | Fighter | Toughness setting expands health without weakening strikes | ui:toughness; lab:toughness expands health |
| PF-50 | Combos | Record, confirm, save, enable, watch and test gesture combos | ui:recordCombo; ui:saveCombo; ui:tryCombo; ui:testCombo; lab:custom gesture requires button |
| PF-51 | Combos | Technique library with favourites | ui:techniqueLibrary; lab:favorites persist as stable IDs |
| PF-52 | Learning | Academy lessons and the read-aloud controls guide | ui:lessonSelect; ui:lessonStart; ui:guideStart; lab:academy requires observed game events |
| PF-53 | Arena | Spectator stands, crowd sound and volume; the crowd reacts to takedowns and knockouts | ui:arenaAudience; ui:arenaSound; lab:audience reacts to completed takedown |
| PF-54 | Arena | Octagon cage with fence collision | lab:MMA cage panels align; lab:fence stops outward movement |
| PF-55 | Extras | Record the game to a video | ui:recordGame; ui:stopRecording |
| PF-56 | Extras | Motion preview and full-body rig retarget | ui:motionSelect; ui:motionRetarget |
| PF-57 | Extras | Physics panel: speed and single step | ui:speed; ui:step |
| PF-58 | Look | Stock fighters have painted faces (brows, lids, lips, irises) | manual: faces read in the review stills |
| PF-59 | Grappling | On the ground no skin sinks into the mat, with you on top or underneath | lab:MAT-001/VOL-004 grappling skin stays above the mat |
| PF-60 | Grappling | A third fighter steps back out of a pair on the ground instead of standing in them | lab:MAT-001/VOL-004 grappling skin stays above the mat and a third fighter stays out of the pair |
| PF-61 | Clinch | In a clinch, left and right on the stick follow the screen as it is now; a mostly sideways push pulls straight away | lab:CLN-004 clinch stick side follows the live camera; lab:CLN-004 a mostly sideways stick in a clinch pulls straight away |
| PF-62 | Grappling | From mount the top row punches and the bottom row throws elbows, and all four land | lab:GRP-021 mount punches and elbows land |
| PF-63 | Grappling | The bottom fighter's hands stay up in front: a shield in mount, framing in knee on belly | lab:GRP-021 mount punches and elbows land, and the bottom fighter keeps his hands up in front |
| PF-64 | Cameras | The referee fades to a ghost when he stands in the middle of the view, Fighter POV included | lab:REF-003 the referee fades when he fills the view, as in Fighter POV from under mount, and stays solid off to the side |
| PF-65 | Knockdowns | A fighter knocked down at the fence falls, lies and gets up inside the cage, at every fighter count | lab:KO-002 a knockdown at the fence lands, lies and gets up inside the cage, at every fighter count, with no jump when he stands |
| PF-92 | Grappling | In the rear body lock the stick walks the opponent around while you hold his back; letting go or stepping back pushes off, his defense turns into the clinch, a punch from the back lets go and lands for double damage | lab:RBL-001..004 rear body lock: the stick walks him around, letting go pushes off with no clinch, a punch from the back lets go and lands for double damage, up from the back pushes off too, his escape turns into the clinch |
| PF-66 | Defense | Pulling back defends with a mix of blocks, parries, slips and rolls picked by the strike coming in (straights slip and parry, hooks roll, body shots and kicks block); any defense can meet any strike | lab:DEF-001 every defense can meet every strike; lab:DEF-004 a slip or roll moves the head off the line |
| PF-67 | Defense | Timing matters: pulling back just as a strike starts reads it (more slips, rolls and parries that work); holding the guard for seconds shells up and mostly blocks | lab:DEF-002 pulling back just before the strike is a read |
| PF-68 | Defense | Defense can fail: combinations tire it out and chain into sequences (slip then roll, block then roll), a failed slip or roll gets hit clean, a parry takes no damage; the status line names the defense | lab:DEF-003 strikes in quick succession tire the defense; lab:DEF-005 crowd: pulling back defends with real geometry |
| PF-80 | Setup | Every opponent is dressed for his style (boxing trunks, Muay Thai shorts and ankle wraps, wrestling singlet and shoes, rash guard, kickboxing pants, spats) and has his own skin tone, hair, beard, eye colour and face shape | lab:LOOK-001 each opponent is dressed for his style |
| PF-81 | Setup | A new random lineup of styles and looks every match; you stay player 1; fighters picked in Customize for a size stay for that size until you make them random again | lab:LOOK-002 a random lineup each match keeps you as player 1 |
| PF-82 | Setup | The Fighters button opens a list of sizes, each with its own Customize: tap a size to play it, or Customize to pick the fighters for that size | ui:countPicker; ui:countPanel; ui:countRows; browser:Fighters sheet |
| PF-95 | Setup | Teams sits at the top of the Fighters list: ticked, fighters only attack the other team; unticked, no teams. The Fighters button shows "Teams" when it is ticked | ui:matchTeams; browser:LOOK-005 Teams sits at the top of the Fighters list |
| PF-96 | Setup | A match starts with 3 lives unless you pick Practice | ui:matchLives; lab:LOOK-005 three lives is the default |
| PF-83 | Defense | AI fighters defend in every mode except Passive: each strike at them gets a random roll against their style's guard number, and a yes runs the same blocks, parries, slips and rolls, which can still fail | lab:DEF-006 AI fighters defend in every mode |
| PF-84 | Defense | Opponent modes that override the fighters' styles set their own guard level (Passive never, Defensive always, Retreat often, Grappler and Clinch sometimes, Pressure and Ground and pound less); Fight nearest and Approach + strike keep each style's own guard | lab:DEF-007 opponent modes that override the style set their own guard level |
| PF-85 | Ground | Computer fighters on top and underneath mix their choices (get up, sweep, stall, strike, pin, stand up), seeded, so fights reach every ground position | lab:GAI-001 ground brain; lab:GAI-001/CLN-005 computer fights reach every ground position |
| PF-86 | Clinch | A fighter who keeps asking for the takedown pulls an arm's-length clinch in close, so 1 v 1 computer fights reach the ground | lab:GAI-001/CLN-005 |
| PF-87 | Fight | Every opponent choice works for every computer fighter at every fighter count, Teams on or off; only Fight nearest and MMA use each skin's own style | lab:MODE-001/002 every mode at every fighter count; lab:GUIDE-001 |
| PF-88 | Fight | The Defensive / evasive opponent mixes pulling away with defending the takedown in the clinch | lab:EVA-001 |
| PF-89 | Setup | Teams starts ticked; with Teams on each fighter's foot ring shows the team number, and team 1 bars are green, team 2 red | ui:matchTeams; lab:TEAM-001/002 |
| PF-90 | Setup | An arrow beside Opponent opens every choice, each with its own arrow that explains what that opponent will try | ui:aiInfo; ui:aiGuide; lab:GUIDE-001 every Opponent choice explains itself |
| PF-91 | Defense | Boxers and counter strikers defend most often, wrestlers seldom (they take a shot instead) | lab:DEF-009 boxers and counter strikers defend more often than wrestlers |
| PF-97 | Fight | Clinch attacker drives the opponent around the cage in spells and strikes in between; the Opponent menu runs Passive, Defensive / evasive, Grappler, Ground and pound, Clinch attacker, Approach + strike, Pressure test, Characters Default style, Get the referee | lab:CLN-006; lab:GUIDE-002 |
| PF-98 | Fight | Characters Default style: every opponent fights with its own style's brain, picking strikes, clinches and takedowns by distance and backing off when hurt; Teams decides who fights whom | lab:BRAIN-001 style brains keep their ranges; lab:GUIDE-002 |
| PF-99 | Stance | Everyone starts orthodox; the player switches to southpaw or back from the knob menu, and the lead hand and leg change with it | lab:STANCE-001 everyone starts orthodox; browser:STANCE-001: standing, the knob menu opens on Standing |
| PF-100 | Stance | Computer fighters switch stance mid-fight when it suits them, switch hitters more than grapplers, never mid-exchange | lab:STANCE-002 computer fighters switch stance when it suits them |
| PF-101 | Controls | One knob menu with Standing, Clinch and Ground tabs; it opens on the section for where you are and you can change the others from there | ui:menuStand; ui:menuClinch; ui:menuGround; browser:MENU-001; lab:MENU-001 a grip picked from the knob menu on the ground is kept |
| PF-110 | Setup | With Teams ticked, Customize colours each fighter's card by team (team 1 green, team 2 red, like the life bars) so you can pick the fighters for each team | browser:LOOK-006 team colours in Customize |
| PF-111 | Grappling | Every ground position can be reversed from the bottom (mount upa, knee on belly, half guard, back control, turtle switch, one knee and standing switch), and a fighter left alone on the mat gets up after the usual 10 seconds; BJJ fighters and wrestlers go for reversals from the bottom as well as getting up | lab:REV-001 every ground position has a reversal; lab:GAI-002 grapplers mix reversals with getting up |
| PF-112 | Grappling | Ground positions follow the owner's placement rules: knee on belly knee on the belly with the shin folded back, the other leg posted up with the foot flat and the knee high, and the bottom fighter in a two-glove high guard; mount high guard over the face; half guard inside knees crossed; half guard top kneels laces down with the hips off to one side and the inside leg bent about 105 degrees | lab:GRP-024 placement rules from the owner review: knee on belly, mount high guard and the half guard leg cross, both sides, you on top and underneath |
| PF-113 | Grappling | Limbs move like a human body: no knee bends backward and no ankle twists off its shin or folds its laces against the calf in any ground position, either side, either fighter | lab:JNT-001 no knee bends backward and no ankle twists the wrong way in any ground position |
| PF-120 | Setup | Fighters picked in Customize for one size never copy into other sizes; All skins puts every style in, each fighter with its own look | browser:LOOK-007 every fighter looked the same in a 10 v 11 |
| PF-114 | Clinch | In clinch range a green radar ring spreads from the joystick centre to its edge, and a steady ring shows in a clinch; while it shows, a quick tap anywhere on the joystick works like a tap on the knob | ui:clinchRadar; browser:CLN-007 |
| PF-125 | Setup | Customize lists odd-numbered fighters on the left (You are 1) and even-numbered on the right, each card its normal size; with Teams ticked the columns are Team 1 red and Team 2 green | browser:LOOK-008 Customize columns |
| PF-126 | Setup | The Fighters list and Customize scroll right away: the game behind them pauses while they are open, and a big lineup builds a few fighters per frame instead of freezing the page | browser:LOOK-009 the Fighters list scrolls right away |
| PF-127 | Setup | Picking a fighter count picks the cage: 4 or fewer small, 5 to 10 medium, more than 10 large; a size you pick in Arena afterwards stays for that match | lab:CAGE-001 the cage size follows the fighter count; ui:arenaSize |
| PF-130 | Match | Every match runs on a 5 minute clock shown at the top of the stage; the match ends when the clock runs out, or sooner when the lives run out (one fighter or one team left) | lab:STAT-001 every match lasts at most 5 minutes; lab:STAT-003 crowd match on a short clock ends by time |
| PF-131 | Match | When a match ends a stats screen comes up: every fighter by name with place, lives remaining, knockouts, revives and how long they lasted; sort by knockouts, survival, strikes landed or ground control; tap a fighter for the details (punches, kicks, knees and elbows thrown and landed, accuracy, damage, takedowns, reversals, ground control, mount or back time, clinch time, defenses, who took their last life) | lab:STAT-002 stats count strikes thrown and landed; lab:STAT-005 team match; manual:stats-record.mjs stills |
| PF-133 | Match | With Teams ticked the stats screen also adds the numbers up by team: a card per team (winner first) with fighters still in, lives left, knockouts, revives, strikes landed, damage dealt and taken, takedowns, ground control, defenses and the team's top fighter; fighters can be sorted by team | lab:STAT-007 team match stats add up by team; manual:stats-record.mjs 2 v 2 Teams stills |
| PF-134 | Match | Every match starts with a big 3, 2, 1, Fight! on the stage and then runs by itself, so Watch (and any mode change or reset) starts without a move; the 5 minute clock starts when the count ends; moving, a button or Play during the count starts at once and Pause stops it | manual:stats-record.mjs countdown still and Watch starting by itself |
| PF-135 | Match | In Play mode, after the player has lost every life the fight goes on to watch (opponents that only chased the player turn on each other) and a Skip to results button sits at the bottom right of the stage, like a video's skip button; tapping it ends the match there and the stats stop at that moment, while watching on lets the rest of the fight count until the clock or the normal end | lab:STAT-012 in Play mode the fight goes on after the player runs out of lives |
| PF-136 | Match | The stats list has no Place column: time alive comes first (winner first, then whoever lasted longest), and the whole list scrolls on a phone, 21 fighters included | lab:STAT-001 every match lasts at most 5 minutes; manual:stats-record.mjs bottom-of-list still |
| PF-137 | Match | When a match ends with a winner, everyone stops and the winner (or the winning team) celebrates for about 3 seconds before the stats screen comes up; the stats keep the time the match ended | lab:STAT-011 a match with a winner lets the winner celebrate |
| PF-138 | Fight | Every Opponent choice (Approach + strike, Grappler, Ground and pound, Clinch attacker, Defensive, Pressure and Characters Default style) is a free-for-all unless Teams is ticked: each computer fighter goes after the nearest opponent, not only the player. To have them all come after the player, tick Teams | lab:FFA-001 Approach + strike in Watch with All skins; lab:crowd roster sizes and independent nearest-target selection; lab:GUIDE-001 every Opponent choice explains itself |
| PF-160 | Ground | On the ground the first row of strike buttons throws lead and rear punches and the second row lead and rear elbows, in every position but pinned under knee on belly; strikes from on top do their full standing damage and strikes from underneath 60% | lab:GND-DMG-002 ground strikes do full damage from on top and 60% from underneath |
| PF-171 | Ground | Grappling styles (Wrestler, BJJ, Control grappler, Mixed counter grappler) strike from on top at one steady pace, every 1.5 to 1.9 s, and keep it up while they pin once they reach mount, knee on belly, back control or one knee, so one takedown on a full-life fighter who fights to get up costs about half the life bar, so the fighter underneath never goes the 2 s that starts life coming back | lab:GAI-004 grapplers strike while they pin on top |
| PF-172 | Clinch | Muay Thai throws more knees and elbows in the clinch; kickboxers and the control grappler knee a little more | lab:BRAIN-002 Muay Thai throws knees and elbows in the clinch |
| PF-132 | Match | All matches tally: every finished match on the device adds up by fighter style (wins, win rate, knockouts per match, how long it lasts) and names what each style does better than the field; a box runs the next match by itself 10 s after each one, and Play after a finished match starts the next; 2x and 4x speed | lab:STAT-004 tally across matches by style; manual:stats-record.mjs back-to-back run |
| PF-142 | Setup | The Fighters list and Customize scroll with a finger on any button, right away | browser:LOOK-010 a finger on a button in the Fighters list can scroll it |
| PF-143 | Setup | The Fighters button and Customize only say whether Teams is ticked; the fight mode comes from the Opponent menu | browser:LOOK-011 Customize says only whether Teams is ticked |
| PF-148 | Setup | With Teams on, each Customize card has a red or green Team switch at its top right; tapping it slides the fighter to the other team with their number and fighter kept, and the match uses the new sizes (a 3 v 3 can become 1 v 5) | lab:LOOK-012; browser:Team switch |
| PF-149 | Setup | Teams starts ticked | ui:matchTeams; lab:TEAM-001/002 |
| PF-150 | Grappling | Every ground punch and elbow lands on the head or body at its peak, top and bottom, leaning in from the hips where the striker can't reach and travelling a hooking arc | lab:GRD-001 every ground strike lands on the target at its peak, top and bottom, punches and elbows |
| PF-151 | Grappling | Every ground strike button does damage in each position where the striker may strike, including the knee on belly lead from the bottom | lab:GRD-004 every ground strike button does damage in every position where the striker may strike |
| PF-161 | Grappling | From underneath, punches reach fully when the top fighter is in range and elbows land with the elbow itself in half guard and on one knee | lab:GRD-001 every ground strike lands on the target at its peak, top and bottom, punches and elbows |
| PF-162 | Striking | Elbows are thrown like a hook on the ground, standing and in the clinch: the elbow lifts out, turns in with the shoulders and lands point first with the arm folded and the forearm across the chest | lab:GRD-001 every ground strike lands on the target at its peak, top and bottom, punches and elbows |
| PF-173 | Controls | Backing away runs at 90% of walking forward, guarding or not, so you can back off and cut angles; sideways and forward are full speed | lab:MOVE-010 backing away runs at 90% of forward speed |
| PF-174 | Controls | The lower diagonal toward the opponent (5 o'clock with him at 3) steps around him the way the upper diagonal does, mirrored, with no block | lab:MOVE-011 the lower diagonal toward the opponent moves like the upper one |
| PF-175 | Controls | Outside striking range fighters move up to 35% faster; inside the invisible stance range they move carefully in their stance | lab:MOVE-012 fighters move up to 35% faster outside the stance range |
| PF-176 | Camera | The follow cameras keep the tops of the fighters' heads clear of the timer and camera buttons, with less mat under the feet | lab:CAM-006 the follow camera keeps the heads below the top band |
| PF-181 | Fighter brains | Wrestler, BJJ and Control grappler strike on their feet about half the time they could (was 35 to 40%) and add a cross and hooks, still less often than the Boxer, Pressure boxer, Kickboxer, Muay Thai and Balanced MMA | lab:BRAIN-003 pure grapplers throw a cross and a hook on their feet |
| PF-186 | Characters | Outfits are drawn per pixel: clean edges, straps over the shoulder, sleeves, spats and wraps cut round the limb, and no skin showing under the shorts | lab:LOOK-015 |
| PF-187 | Characters | Fighters show lean muscle definition (chest, abs, obliques, shoulders, back, quads, calves) and fabric, leather and skin each catch the light differently | lab:LOOK-015 |
| PF-177 | Fighters | In stance and when striking the hands are closed square fists with the thumb folded across the index and middle fingers, on both hands, with finger and thumb lengths matched to adult hand proportions | lab:FIST-001 closed fists with the thumb tucked across the index and middle fingers, both hands |
| PF-190 | Camera | Fixed (close) is the default camera | ui:camera; lab:CAM-008 Fixed (close) is the default camera |
| PF-191 | Camera | In a crowd the close camera holds its heading through lock-on switches, turns slowly, keeps the opponent it shows while he is close, and eases out after a knockdown | lab:CAM-007 the close camera in a crowd holds its heading |
| PF-210 | Controls | You lock onto an opponent only within 2.5 m, twice the clinch range; farther out you move freely and fast, facing where you walk, and the label reads No lock (free) | lab:LOCK-001 the player locks on only within 2.5 m |
| PF-245 | Controls | The joystick sits halfway closer to the left edge of the screen, under the left thumb | lab:CTL-010/011 the joystick moves halfway to the left edge; browser:CTL-010 |
| PF-246 | Controls | Quick taps on the fight area never zoom the page, even on buttons that are off while you're down, and a zoomed page snaps back while playing | lab:CTL-010/011 the joystick moves halfway to the left edge; browser:CTL-011 |
| PF-247 | Striking | Back and up on the joystick plus a kick button throws the head kick, like straight up does | lab:KICK-010 back and up plus a kick throws the head kick |
| PF-196 | Characters | Every fighter wears open-finger MMA gloves: padded over the knuckles and back of the hand, fingers free, and a wrist strap that ends at the wrist. Your gloves are black with a red strap | lab:LOOK-019 |
| PF-192 | Fighters | In stance the guard covers the face down the middle seen from the opponent, lead glove just inside the lead side and rear glove at the rear jaw, both inside the shoulders, in both stances | lab:GUARD-001 stance guard covers the face down the middle, each hand on its own side |
| PF-197 | Characters | Each glove runs into its wrist strap with no skin showing at the wrist; with Teams on the strap is blue on Team 1 (green) and red on Team 2 (red), your fighter included; without Teams the straps keep their colours | lab:LOOK-020 |
| PF-198 | Setup | The opponent menu is called Opponent's Style and starts on Characters Default style; Opponent skin starts on All skins, which draws opponents from every style at any size (a 1 v 1 gets one random opponent) | ui:ai; ui:blueSkin; browser:Setup defaults |
| PF-199 | Fighters | Without Teams your life bar is green and every other fighter's is red; with Teams, Team 1 is green and Team 2 red | lab:SETUP-002 |
| PF-200 | Setup | Your fighter has your own name: first name, last name and fight name, Hadxian "The Almighty" King by default. Tap your name on the life bar (or Edit name on your card in Customize) to change it; it is saved on the device and comes back next time; Use default puts Hadxian "The Almighty" King back | lab:NAME-001 your fighter is Hadxian; lab:NAME-002 first, last and fight name are saved; ui:playerNameButton; ui:namePanel; browser:Fighter name: default, rename |
| PF-201 | Setup | Your name shows wherever your fighter is named: the life bar and your card in Customize (fight name) and the stats screen (full name, with "(you)"); names keep to 20, 20 and 24 characters and only letters, numbers, spaces, apostrophes, hyphens and full stops, so they are always safe to show and ready to carry over to online play | lab:NAME-003 names are cut to length; ui:hudPlayerName; manual:names-record.mjs stills |
| PF-202 | Characters | Faces and skin are drawn per pixel from free CC0 MakeHuman art: pores, lips, eyelids and creases on every fighter's own skin tone, real eyes with an iris and pupil; Customize has a Face button for a close-up | lab:LOOK-021; ui:rosterFace |
| PF-230 | Online | Online mode beside Play and Watch: host a fight to get a 4-letter room code and a link to share, or join with a code; up to 4 people; no account or sign-in | ui:gameMode; lab:NET-001 Online wire format |
| PF-231 | Online | A friend on their own phone plays their fighter with their own stick and buttons, with the same rules as yours; their fighter waits for them and never moves by itself | lab:NET-002 a fighter played over the link; lab:NET-003 the person over the link throws their own strikes |
| PF-232 | Online | Each person sees the fight from their own fighter: their camera, controls, life bar and stats screen show them as "you", with the players' names | lab:NET-004 the guest's copy of the fight draws the host's picture |
| PF-233 | Online | If a friend leaves mid-fight the computer fights on for them; if the host leaves, friends are told and go back to Play | lab:once they leave the computer fights for them; manual |
| PF-220 | Characters | Your fighter is sculpted from your own photos with free tools (MakeHuman proportions and face, then a Blender sculpt to your outline): your face, beard, natural brown braids, AR tattoo and sponsor shorts painted from your photos, on the skeleton at your proportions | lab:SCULPT-001 |
| PF-234 | Characters | Every opponent is sculpted from free CC0 MakeHuman shape sliders: each style has its own build and face, and every fighter its own variation; hair has strands, colour variation and highlights, beards and stubble are drawn per pixel with beard volume | lab:LOOK-022 |
| PF-235 | Characters | The glove covers the web between the thumb and the hand, so no skin shows on the side of the glove | lab:LOOK-023 |
| PF-236 | Characters | The Mustache fighter keeps its earlier, unsculpted head and moustache while every other style stays sculpted | lab:LOOK-024 |
| PF-237 | Characters | Lips show on bearded fighters: moustaches run up to the nose base, beards stop below the lower lip, and the lips are slightly pinker than the skin | lab:LOOK-025 |
| PF-238 | Characters | Moustaches are thin, touch the nose base, run flat or slightly down at the ends, and leave the whole upper lip showing in a colour close to the skin | lab:LOOK-026 |
| PF-239 | Characters | The Mustache fighter keeps his earlier, smoother head but has the new thin moustache, with his whole upper lip showing | lab:LOOK-025 |
| PF-240 | Characters | Customize beside every fighter picker (and Customize look in Your fighter) builds that fighter's look step by step from every part in the game, his sculpt and photo parts included, with Back and Next, a live 3D preview, Random and Default; Hadxian King stays the default fighter | lab:BUILD-001 a built look; ui:lookPanel; ui:lookRandom; ui:lookDefault |
| PF-241 | Characters | An edited look is saved on this device for that fighter and plays wherever that fighter is picked, computer opponents included, until Default; random opponents keep their own variety and a look never changes how a fighter fights | lab:BUILD-001 edited looks; lab:BUILD-002 |
| PF-242 | Characters | Your Customize card reads ★ You, and its name box shows your fight name | manual |
| PF-243 | Online | Offensive first, last and fight names are refused (also spaced out, joined, stretched or with look-alike symbols) with a short message to pick another; online guests with one show as Friend N; the same name twice is fine | lab:NAME-004 |
| PF-244 | Characters | Every fighter in the picker is named by how it fights (MMA all-rounder, Muay Thai clinch striker, Counter striker, Pressure boxer, Control grappler, Counter grappler...), with no look words | lab:NAMES-001 |

## Retired on purpose

| ID | Feature | Retired on | Asked by |
|---|---|---|---|
| — | Separate Clinch button above the joystick (replaced by the joystick knob, PF-16) | 2026-12-27 | King |
| — | Hold the Clinch button for the grip menu (replaced by a triple tap on the knob, PF-16) | 2026-12-27 | King |
| — | Retreat / spacing test opponent (its pulling away now lives in Defensive / evasive, PF-88) | 2026-12-28 | King |
| — | Approach + clinch and Active clinch opponents (folded into Clinch attacker) | 2026-12-28 | King |
| — | MMA and RFC AI + clinch opponents (folded into Characters Default style, PF-98; MMA's fighters use the RFC-based brain as Balanced MMA) | 2026-12-28 | King |
