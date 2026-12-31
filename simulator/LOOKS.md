# Opponent looks and random lineups (LOOK-001 to LOOK-004)

Asked by King on 2026-12-28 after a 20 v 20 where every opponent looked the same.

## What was wrong
Fighting styles already existed (profiles.ts, ten styles keyed by skin id), but the
Opponent picker defaulted to Classic and a crowd match used that one skin for every
opponent. So twenty opponents were twenty Classic fighters with the same body,
colours and Balanced MMA behaviour.

## What it does now
- **Dressed by style (looks.ts, roster-anatomy.ts).** Each style has gear painted on the
  shared Model A body: MMA shorts or shorts over spats, boxing trunks with a high
  contrast waistband, wrist wraps and coloured gloves, Muay Thai shorts with a wide
  band, ankle wraps and arm bands, kickboxing pants with a side stripe and cuffs, a
  wrestling singlet with straps and wrestling shoes, a rash guard with sleeves.
- **Own look per fighter.** A generated id `look:<style>:<seed>` decodes, always the same
  way, to a skin tone (10), hair colour, haircut (shaved, buzz, fade, undercut, crew,
  mohawk, high top, bleached), beard, eye colour, glove, trim and wrap colours, and a
  face shape (jaw, chin, nose, cheek, brow), applied as smooth millimetre offsets on
  the head only (eyes and body untouched). Styles named after a look keep it (Topknot,
  Undercut, Chinstrap, Mustache) and vary the rest. All looks are original.
- **Behaviour follows the style.** `baseStyle(id)` maps a look id back to its style, so
  profiles and celebrations are the same as the preset style.
- **Random lineup (main.ts, `resolveLineup`).** Player 1 is always the player's own
  fighter. Every other slot set to Random gets a new style and look each match, every
  style once before any repeats. Random mix is the Opponent picker's default; picking
  one fighter there puts that exact fighter in every opponent slot.
- **Fighters sheet.** The Fighters button opens a list of sizes. Tapping a size plays it;
  `Customize ›` beside it picks that size and opens Customize. Fighters picked there
  are saved for that size only and stay every time it is played; Make all random
  then Apply puts that size back to random. Sizes never customized stay random.
  Saved lineups from before (tttc-rosters-v1) mostly were filled in automatically, so
  their opponents start as Random (tttc-rosters-v2).
- **Customize cards.** Tapping anywhere on a fighter's card selects it and shows it in
  the preview (before, only the View 3D button did).

## Unreal port notes (unreal/ios-port)
- Port `looks.ts` as data plus the mulberry32 generator: same tables, same seed
  decoding, so a lineup id means the same fighter in both games.
- Gear is vertex-colour painting by bone region (spine/breast/pelvis/clavicle/shoulder,
  upperarm, lowerarm01, lowerarm02, upperleg, lowerleg, foot/toe) and height bands in
  roster-anatomy.ts; a material with region masks can do the same.
- Face shape: five offsets by head-space position (see the LOOK-001 face pass), skipped
  for vertices weighted to the eye bones.
- UI: the Fighters sheet (size row plus Customize) and the per-size saved lineup rule.

## Teams and lives (LOOK-005, King 2026-12-28)
- The Teams checkbox moved from the main bar to the top of the Fighters list. Ticked:
  fighters only attack the other team. Unticked: free-for-all. The Fighters button
  shows "Teams" or "Free-for-all" after the size.
- A match starts with 3 lives; Practice is still in the Lives menu.
- Unreal port: same Teams placement in the size list, 3 lives as the default.

## Team colours in Customize (LOOK-006, King 2026-12-29)
- With Teams ticked, Customize shows two columns, "Team 1 · red" and "Team 2 · green",
  and each card has a stripe and tint in its team's life bar colour plus "· Team N" in
  its name, so the fighter picked on a card fights for that team. Unticked, cards stay
  neutral. Unreal port: same colours (team 1 #7bd7a3 green, team 2 #ff615a red; swapped by the owner 2026-12-30, LOOK-014).

## Same-looking crowd fix (LOOK-007, King 2026-12-29)
- Cause: Apply in Customize also set the Opponent menu to fighter 2's pick. Every size
  you had not customized then filled all its opponents with that one fighter, so a
  10 v 11 played after customizing any size could be twenty copies of one fighter.
- Apply no longer touches the Opponent menu. Leaving All skins for another size goes
  back to Random mix. All skins now draws every style once, each with its own look,
  and one style picked in the Opponent menu for a crowd gives that style with a
  different look per fighter (one opponent still gets the exact preset).

## Customize columns (LOOK-008, King 2026-12-30)
- Free-for-all: left column "Fighters 1, 3, 5…" (You are 1), right column "Fighters 2, 4, 6…".
  Cards keep their own height (the You card no longer stretches down the column).
- Teams ticked: left Team 1 red (odd numbers), right Team 2 green (even numbers). With an
  odd fighter count the last fighter joins Team 2, as the match already does.

## Fighters list freeze (LOOK-009, King 2026-12-30)
- While the Fighters list or Customize is open the game behind it is not stepped or drawn.
- A new lineup builds each fighter's look and attaches its body within about 12 ms per
  frame, instead of all at once, and the shared garment topology is worked out once
  instead of for every fighter. A 21 fighter match no longer blocks the page while it loads.

## Cage size by fighter count (CAGE-001, King 2026-12-30)
- Picking a fighter count (Fighters list, a size's Customize, or at page start) sets
  the cage: 4 fighters or fewer small, 5 to 10 medium, more than 10 large. A size
  picked in Arena afterwards stays for that match, including Reset, until another
  count is picked. Unreal port: same thresholds (roster.ts cageFor).

## Fighters list scroll on iPhone (LOOK-010, King 2026-12-30)
- Cause: every button in the game has touch-action:none so the fight controls never
  scroll the page. The Fighters list is almost all buttons, so a finger that landed on
  a size or Customize button could tap but not scroll; only the thin gaps scrolled.
- The Fighters list and Customize now allow vertical panning, their buttons use
  touch-action:manipulation, the page's touchmove blocker never acts inside an open
  dialog, and opening either list clears any joystick touch left behind.

## Teams wording (LOOK-011, King 2026-12-30)
- The fight mode comes from the Opponent menu, so the Fighters button, the Teams line in
  the Fighters list and the Customize subtitle only say whether Teams is ticked
  ("Teams" / "☑ Teams on" / "☐ Teams off") and never "free-for-all" or "solo".

## LOOK-012 Team switch in Customize (owner 2026-12-30)
With Teams on, every card but You has a pill switch at its top right, red for Team 1 and green for Team 2. Tapping it moves the fighter to the other column with a short slide; the fighter keeps their number and pick. You stay on Team 1 and the last fighter on a team can't be moved. The team is saved on the slot (`Slot.team`) for that size, `slotTeams(n,slots)` turns it into the match's team list and `ArenaMatch` uses it, so a 3 v 3 with fighters 3 and 5 moved plays as 1 v 5. The Fighters button and Customize show the real sizes.

Unreal port: carry `team` on each roster slot, build the team list with the same rule (You on team 0, unset slots follow the usual split, a one-team list falls back), and draw the switch on the card.

## LOOK-013 Teams starts ticked (owner 2026-12-30)
The Teams box in the Fighters list starts ticked. Unticked is still everyone for themselves.

The switch is a small pill (the white dot and the word Team) in the card's top right corner; it never stretches across the card or covers the card heading (owner 2026-12-30).

## LOOK-014 Team 1 green, Team 2 red (owner 2026-12-30)
The left column in Customize (your team, Team 1) is green and the right column (Team 2) is red. The life bars and Team switches follow, so each team has one colour everywhere. Without Teams, your bar stays red and the others green.

## LOOK-015 Outfits drawn per pixel (owner 2026-12-30)
Why it looked poor: gear was painted on the body's 13,630 corner points, so every edge followed the triangles, straps thinner than a triangle broke up, and skin showed through under the shorts shell. Now `outfit-shader.ts` holds one garment program (GARMENT) in a shared subset of GLSL and JavaScript. The shader runs it for every pixel from the rest-pose position (`aRest`), bone zones (`aZone`, `aZone2`) and kind (`aKind`: body, shorts); these are built once per source mesh and shared by every fighter. The CPU runs the same program to bake the corner colours, which tests read. Sleeves, spats, arm bands and wraps are cut by position along the limb (shoulder to elbow, elbow to wrist, hip to knee), not by bone weights. The body under the shorts takes the shorts colour so nothing shows through.

Unreal port: the same outfits should become their own meshes with texture maps; until then, reproduce GARMENT as a material function on the body using the rest position stored in a UV channel, with the same thresholds.

## LOOK-016 Muscle definition (owner 2026-12-30)
A shallow height field (`anatomyHeight`, 31 shapes, a few millimetres deep) on the rest-pose body bends the light for chest, abs, obliques, serratus, shoulders, spine, lats, shoulder blades, quads and calves. Grooves sit slightly in shadow. The silhouette never changes, so nobody gets bulky. Unreal port: bake a real normal map from a sculpt instead.

## LOOK-017 Materials and sharpness (owner 2026-12-30)
Fabric is rough with a fine weave that fades with distance, gloves are shinier leather, shoe soles rubber, and skin gets soft tone variation, pores and a warm rim at its edges in place of subsurface scattering. The screen's pixel density stays capped at 1.5, which keeps frames light for big crowds.

## LOOK-018 Held strikes decided after input (2026-12-30)
A strike button held for 220 ms throws the held strike. The hold timer now fires the strike on the next frame, so a lift or cancel that is still waiting to be handled wins over the hold. Unreal port: decide the hold in the game tick after input, not in a separate timer.

## LOOK-019 MMA gloves (owner 2026-12-30)
Gloves were paint on bare hands, and on the owner's fighter the projected sheet colours ran dark and red down the forearm. Now `gloves.ts` builds a padded shell from the body's own hand and wrist corners, pushed out along the surface: about 13 mm over the knuckles and back of the hand, 3.5 mm on the palm, open from the middle finger joints on, with a 6.5 mm wrist strap about 7 cm long. It reuses the body's skin weights, so it follows the hand as the rig closes the fist, and the hand's shape is unchanged. The owner's forearms and fingers take his upper-arm skin tone. Colours: owner black with a red strap; opponents their style's glove colour with a strap in their kit colour. Unreal port: model the glove as its own skinned mesh with a leather normal map and stitched seams.

## LOOK-020 Glove straps in team colours, no skin gap at the wrist (owner 2026-12-30)
- The glove shell and its strap are now one piece from the knuckles to the strap's end. Before, vertices just below the wrist, where the hand's skin weights hand over to the forearm's, fell into neither part, which left a band of skin.
- With Teams on, the strap is blue (#2f6fd8) for Team 1, the green team, and red (#c8281f) for Team 2, the red team. Your fighter follows the same rule. Without Teams your strap stays red and opponents' straps match their kit.
- The Customize preview shows the card's team strap. For the Unreal port: build the glove and cuff as one closed mesh, and drive the strap colour from the fighter's team.

## LOOK-021 Lifelike faces and skin from free CC0 sources (owner 2026-12-31)
- Why the faces looked blocky: Model A is MakeHuman's CC0 HM08 body, but its builder dropped MakeHuman's texture layout, so faces were flat colour per mesh point about 7 mm apart.
- tools/build-face-uv.py recovers MakeHuman's layout for every Model A vertex (exact match after the same three CC0 macro targets) into face-uv.bin, and keeps MakeHuman's CC0 brown eye texture (eye-brown.jpg).
- tools/build-skin-detail.py (run by skin-detail.yml in CI) turns the CC0 skin toigo_light_skin_male_bronze from the MakeHuman community Skins 02 pack into skin-detail.jpg: each texel's colour over the skin's median. The shader multiplies each fighter's own skin colour by it and bumps the normal from it. Texture seams fade to plain skin.
- Licences: MakeHuman base mesh, targets, eyes and the Skins 02 pack are CC0 1.0 (hashes in face-uv.json and skin-detail.json). Blender (GPL; its output is ours) installs headless for the next steps.
- Customize has a Face button for a close-up. ?noFaceDetail=1 shows the plain look for comparisons.
- For the Unreal port: import the MakeHuman layout (face-uv.bin) as UV0 and use skin-detail.jpg as a detail multiply with a matching normal; the eye texture maps by direction from each eye's centre.

## LOOK-022 Sculpted opponents, hair and beards (owner 2026-12-31)
- tools/build-morph-basis.py carries 35 of MakeHuman's CC0 shape targets onto Model A (head shapes, chin, jaw, nose, lips, cheeks, eyes, brows, ears, forehead, neck, muscle, weight, V-taper, chest, back, arms, belly) into morph-basis.bin (240 KB). Hands and forearms are left out so the gloves still fit.
- sculpt.ts: STYLE_SCULPT gives each style its build and face tendencies (boxer's flatter nose and lean V-taper, wrestler's thick neck, heavier build and flattened ears, and so on). Every fighter adds variation from its id, so faces never repeat. Normals are rebuilt after the sculpt.
- Hair and beards are drawn per pixel in the outfit shader from the same shapes as before: a broken hairline, strands, colour variation and a soft highlight, stubble dots and full beards, with beard volume on the mesh. Detail fades out at a distance so it never shimmers.
- ?noSculpt=1 shows the earlier look. For the Unreal port: import morph-basis as morph targets on the same topology and drive them with STYLE_SCULPT plus the seeded variation.

## LOOK-023 to LOOK-025 (owner 2026-12-31)
- LOOK-023: the glove shell includes the thumb's first two segments, so the web between the thumb and the hand is covered. Its only openings are the fingers, the thumb tip and the strap end.
- LOOK-024: the Mustache preset (id `mustache`) skips the sculpt and keeps its earlier head, moustache and hair paint.
- LOOK-025: a lip mask (rest-pose y 1.613 to 1.641 m, out to the mouth corners) keeps every beard and stubble off the lips, the moustache band runs from 1.638 to 1.657 m to meet the nose base, and the lips are tinted slightly pinker and darker.
- LOOK-026: the lip outline was traced from the CC0 skin texture on the rest-pose face (lipTop, lipBottom). The moustache band runs from just above the upper lip's edge up to the nose base (1.6575 m), about 10 mm tall in the middle and thinner toward the ends, and follows the lip line down toward the mouth corners. The lip tint is closer to the skin (c × 0.95, 0.88, 0.89 at up to 32%).
- LOOK-027 (owner 2026-12-31): the Mustache fighter keeps his unsculpted head (LOOK-024) but uses the LOOK-026 moustache, lip mask and lip tint like every other fighter.
