# Speed (Q20, PERF-001..006)

King asked (2027-01-01) for the game to run faster on phones and for a check that stops it getting slower again.

## What costs the time
Measured in headless Chrome with software drawing at phone size (perf-record.mjs, `.github/workflows/speed-check.yml`,
evidence on `evidence/speed-check`). Software drawing is far slower than a phone, so only the shares matter.

- Drawing is nearly the whole frame. The fight itself (AI, moves, physics, skeleton) is under 1% of the processor.
- In a 21-fighter fight the fighters are about 92% of the drawing; their per-pixel skin and outfit shader alone is
  over half of it, the body points and bones most of the rest.
- Smaller shares: the owner's hair (about 13%), gloves (about 13%), the audience (about 11%), face and skin detail
  (about 10%), per-pixel hair and beards (about 5%), the referee (about 5%).

## What changed
- PERF-002: hair and beard noise is skipped below the jaw (no look change).
- PERF-003: opponents past 5.5 m draw a half body and past 9 m a quarter body (tools/perf/lod.py; same points,
  the head and face keep far more detail). The player's own fighter always keeps the full body. `?lod=0` turns it off,
  `?lod=near` uses 3.2 m and 6 m.
- PERF-004: those lighter bodies wear their look baked into point colours with a plain material. `?lod=shader` keeps the shader.
- PERF-006: sharpness steps 1.5, 1.25, 1.0 pixels per point only while frames stay slow, and back up. `?res=fixed` keeps it.
  Test pages (`?diagnostics`) keep full sharpness unless they ask for `?res=auto`.

## The speed check
`speed-test.mjs` (PERF-005) runs in the pull request checks. It opens a 21-fighter Watch fight, pauses it and fails
when a budget is passed: draw calls, triangles drawn, shaders compiled, one body's, the owner's hair's and one glove's
triangles, and the fighter drawing cost as a ratio to the same frame with the fighters hidden (so the test computer's
speed cancels out). Raise a budget only on purpose, with the reason in the commit.

`?perf` on the page adds `__TTTC_PERF__`: per-part frame times, draw counts, a census of drawn meshes by kind, hiding a
kind, plain fighter materials, a paused drawing bench and forced body levels.
