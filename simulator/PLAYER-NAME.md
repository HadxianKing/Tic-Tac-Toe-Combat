# Your fighter's name (NAME-001..004)

King asked on 2026-12-31: let people name their avatar with a first name, last name and fight name, so a
player who later plays online can set the details of their own ("you") fighter. King's own fighter is the
default: **Hadxian "The Almighty" King**.

- **Where to change it:** tap your name on the life bar (it has a ✎), or **Edit name** on your card in
  Customize. **Use default** puts Hadxian "The Almighty" King back.
- **Where it shows:** the life bar (fight name, or first name when there is no
  fight name), your card in Customize (fight name, full name on a long press or hover) and the stats screen (full name with "(you)"). In Watch mode
  nobody is "you", so fighter 1 keeps its skin name and the life bar says Red, as before.
- **Opponents (NAME-005, King 2027-01-01):** the other life bar names the fighter you face by who they are
  (Kickboxer, Counter striker…), the same names as the stats screen, numbered when two match; it follows your
  target. In Watch both bars are named. Online it shows the other player's own name.
- **Rules (player-profile.ts, `cleanProfile`):** first name required, last and fight name optional; 20, 20 and
  24 characters; letters and marks of any language, numbers, spaces, apostrophes, hyphens and full stops only.
  Quotes, angle brackets, emoji, control and invisible characters are dropped. Every page sets names with
  `textContent`, never as HTML.
- **Saved:** on the device in localStorage `tttc-player-profile-v1` as `{v:1,first,last,fight}`. A broken or
  invalid record falls back to the default.
- **Online later:** `onlinePayload(profile)` is the record to send for the "you" fighter, and the server can
  run the same pure `cleanProfile` to check it. A word filter and unique fight names would be server choices
  for online play; neither is in the game yet.
- **Checks:** lab NAME-001..003, browser test "Fighter name: default, rename", `names-record.mjs` phone stills
  (workflow names-recording.yml, evidence branch evidence/names-recording).
