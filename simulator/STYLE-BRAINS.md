# Style brains (BRAIN-001)

Every computer fighter in **Characters Default style** runs one fighter brain (`fighter-brain.ts`),
built from the decision model of the vendored RFC FighterAI (`vendor/rfc/src/ai/FighterAI.js`, MIT
licence): strikes picked by distance, distance kept per style, counters on the opponent's strikes, an
angle out after striking, swarming a hurt opponent, and backing off to circle when hurt. The game has
no stamina, so the brain backs off when its own life is low (owner, 2026-12-28).

Each style tunes that one brain. The table below is what a real fighter of that background tends to do
at each distance, written from the sources at the end, and what the brain's weights in `STYLE_BRAINS`
were set from. Distances in the game: **outside** over 1.65 m between hips, **kicking** 1.30 to 1.65,
**boxing** 1.02 to 1.30, **pocket** under 1.02, **clinch** once tied up. The ground game (sweeps, getting
up, strikes and pins) comes from each style's profile through the ground brain (`ground-ai.ts`).

| Style | Wants the fight | Outside / kicking | Boxing range | Pocket | Clinch | When forced out of range |
|---|---|---|---|---|---|---|
| Balanced MMA | Even mix (owner) | Low and body kicks, leaping strikes | Jab, cross, hooks, body | Hooks, uppercuts | Knees, elbows, punches, driving, takedowns and breaks about evenly | Uses whatever fits the range |
| Boxing / punch first | Boxing range | Steps or leaps in behind the jab, never kicks | Jab to set range, straight shots, body | Hooks, uppercuts, body punches | Short body punches, then breaks; never shoots | Pivots out and resets to the jab |
| Pressure boxer | Pocket | Closes behind jab and overhand | Jab, cross, hooks, body hooks | Punches in bunches, body work | Smothers, short punches, drives | Keeps walking forward |
| Muay Thai | Clinch | Teep and round kicks | Punches finished with a kick, knees | Elbows, knees | Plum clinch: knees, elbows, off-balancing | Kicks to the body to stop entries |
| Kickboxing / outside striker | Kicking range | Low, body and head kicks, jab-cross-kick | Jab, cross, hooks, then kicks | Hooks, uppercuts and knees | Knees, then breaks | Angles out back to kicking range |
| Counter striker | Edge of range | Waits, low output | Check hook, pull counter | Short counters | Breaks quickly | Pivots and answers strikes |
| BJJ / positional grappler | Clinch and ground | Jab to enter | Enters to clinch or takedown | Ties up | Takedowns, body lock | Happy on the ground, sweeps from bottom |
| Wrestling | Clinch and ground | Punches to hide the level change | Shoots double and single | Shoots | Body lock, cage pin, takedowns | Chains shots, holds down on top and strikes |
| Control grappler | Clinch | Closes to tie up | Ties up | Ties up | Cage control, takedowns from the body lock | Re-grips |
| Mixed counter grappler | Boxing range | Counters | Counters, shoots under committed strikes | Counters | Takedowns and knees | Shoots when the opponent overcommits |

What the brain is measured on (lab test BRAIN-001): boxers never kick, kickboxers spend more time at
kicking range than boxers, kickboxers throw knees in the clinch, grapplers clinch and take people down
more than strikers, every fighter backs off when its life is low, and the same seed gives the same fight.

## Sources

- Wikipedia, [Boxing styles and technique](https://en.wikipedia.org/wiki/Boxing_styles_and_technique): out-boxer, swarmer, counterpuncher and boxer-puncher habits.
- Evolve MMA, [5 Different Fighting Styles In Boxing](https://evolve-mma.com/blog/5-different-fighting-styles-in-boxing/) and [What Is The Swarmer Boxing Style?](https://evolve-mma.com/blog/what-is-the-swarmer-boxing-style/).
- Evolve MMA, [Most Effective Techniques Inside The Muay Thai Clinch](https://evolve-mma.com/blog/most-effective-techniques-inside-the-muay-thai-clinch/) and [How To Use Elbows To Improve Your Clinch Game For MMA](https://evolve-mma.com/blog/how-to-use-elbows-to-improve-your-clinch-game-for-mma/).
- Evolve MMA, [5 Tips To Gauging Range And Managing Distance In Muay Thai](https://evolve-mma.com/blog/5-tips-to-gauging-range-and-managing-distance-in-muay-thai/) and Muay Thai Guy, [Distance Management Strategies](https://www.muay-thai-guy.com/blog/distance-management-muay-thai-fight).
- Evolve MMA, [Explosive Takedown Transitions](https://evolve-mma.com/blog/explosive-takedown-transitions-when-and-how-to-mix-wrestling-into-mma-striking/) and [4 Wrestling Takedowns All MMA Fighters Need To Know](https://evolve-mma.com/blog/4-wrestling-takedowns-all-mma-fighters-need-to-know/).
- FloGrappling, [The Art and Science of Pulling Guard](https://www.flograppling.com/articles/5049225-the-art-science-of-pulling-guard-in-jiu-jitsu-a-complete-guide): how guard players get the fight to the ground.
