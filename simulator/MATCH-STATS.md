# Match clock, stats screen and tally (STAT-001..006)

Asked by King, 2026-12-30: every match gets a 5 minute clock (the longest a match can last) and ends sooner when the lives run out; then a stats screen pops up with each fighter by name, main stats up front and details a tap away; it has to work for big matches (21 fighters) and for running All skins matches back to back to see which fighter keeps winning and why.

## What the player sees

- **Clock** at the top of the stage counting down from 5:00 (yellow in the last 30 s). It runs on match time, so it stops while paused and speeds up with the 2x / 4x speed setting.
- **End of match**: the clock reaches 0:00, or every fighter but one (or one team) has lost all their lives, or the player taps Skip to results (Play mode, STAT-012, King 2026-12-30): once the player has lost every life the fight goes on for them to watch (opponents that only chased the player fight each other), with a Skip to results button at the bottom right of the stage. Skipping ends the match there, cuts the stats at that moment and goes straight to the results ("You skipped to the results at"); watching on lets the rest count until the clock or the normal end. (STAT-009's instant end, shipped earlier the same day, was replaced.) The game pauses and the stats screen opens.
- **3, 2, 1** (STAT-008, King 2026-12-30): after every reset, mode change or new match a big 3, 2, 1, Fight! counts in on the stage and the match then starts by itself, so Watch no longer waits for the player to move. The clock starts when the count ends. Moving, a fight button or Play during the count starts at once; Pause stops it. Diagnostics pages (tests) count only with `&countdown=1`.
- **Winner's celebration** (STAT-011, King 2026-12-30): when a match ends with a winner, everyone stops and the winner (or the winning team) celebrates for about 3.2 s; then the stats screen comes up. The stats keep the time the match ended. A draw goes straight to the stats.
- **Stats screen** (`stats-screen.ts`): title says who won (a fighter, a team, or a draw) and how the match ended. One row per fighter: name and style, time alive, lives remaining, knockouts (KOs) and revives. No Place column (STAT-010, King 2026-12-30): the default order (Survived) is the winner, then whoever lasted longest. Sort by Survived, Knockouts, Landed or Ground control. The whole list scrolls on a phone (rows no longer block touch scrolling). Tap a row for the details.
- **Teams** (STAT-007, King 2026-12-30: "The status should also support teams"): with Teams ticked, a card per team sits above the fighter list, winner first: fighters still in, lives left, knockouts, revives, strikes landed / thrown, damage dealt and taken, takedowns, ground control, defenses and the team's top fighter (most knockouts, then damage). A "By team" sort groups the fighters, and each row carries its team colour. The All matches tally counts a team win for every fighter on the winning team.
- **Close replays the match** (STAT-013, King 2027-01-01): Close on the results screen starts the same match again (the same fighters, looks and teams, the same settings) with the 3, 2, 1 count. Next match keeps drawing a new lineup. Series and online guests work as before.
- **Details**: knockouts, finishes (last lives taken), times knocked down, revives, survived; punches, kicks, knees and elbows landed / thrown; strikes blocked; accuracy; damage dealt and taken; takedowns; ground reversals; ground control (time on top), mount or back control time, time underneath, clinch time; defenses that worked / tried; referee hits; who took the last life.
- **All matches** tab: the tally of every finished match on this device by fighter style (looks change each match, the style does not): wins, win %, knockouts per match, average time alive, and what that style does more than the field average (by more than 12%): knockouts, strikes landed, accuracy, damage, takedowns, ground control, defense, taking less damage, staying alive. "Reset the tally" clears it.
- **Back to back**: "Run the next match by itself" starts a new match 10 s after each stats screen (the choice is remembered). With Watch mode, All skins (or 10 v 11) and 4x speed, the fighters keep fighting on their own and the tally builds up.

## Definitions

- Knockout: you dropped an opponent to zero health; it costs them a life (the existing `ArenaMatch.scored`). A referee shockwave credits the fighter who knocked the referee down, as before.
- Revive: a knocked-down fighter got back up (every knockdown that was not their last life).
- Survived: match time until the fighter lost their last life, or the whole match.
- Place: winner (or winning team) first, then fighters still in, then by time survived, lives left, knockouts and damage dealt.

## Code

- `match-stats.ts` (engine-free): `MatchStats` collects per-fighter numbers, `report()` builds the ranked rows, `addToTally` / `tallyRows` keep the tally and the edges. `MATCH_SECONDS = 300`.
- `crowd.ts`: hooks in `knockDown`, the get-up, `startGround` / mat return, the strike contact loop, `finishDefense` and once per tick (strikes started, ground top/bottom, clinch, eliminations). `matchStats()` returns the report.
- `main.ts`: `matchCountIn()` runs the 3, 2, 1 after each load; every match is created with `duration: 300` (diagnostics only: `?diagnostics&clock=N`); `matchEnd()` pauses and opens the stats screen once per match; Play after a finished match loads the next.
- Unreal port: `match-stats.ts` has no engine dependencies and maps one to one to a C++ struct per fighter plus the same ranking and tally functions.

## Checks

Lab STAT-001..005 and STAT-007; `stats-record.mjs` (workflow `stats-recording.yml`, evidence branch `evidence/stats-recording`) plays Watch / All skins at phone size and a 2 v 2 at desktop size on a short clock and saves the clock, the stats screen, a fighter's details, the tally and a back-to-back run.
