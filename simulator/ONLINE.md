# Online mode (NET-001..005)

Asked by King, 2026-12-31: make the game an online multiplayer combat game, as a new mode beside Play and
Watch, where several people open the link and fight each other live.

## What the players do

1. **Host**: pick **Mode → Online**, type a name, press **Host a fight**. The panel shows a 4-letter room
   code and a link (`…/?room=CODE`) with **Copy link** and **Share**.
2. **Friends**: open the link on their own phone or computer. It opens the Online panel and joins the room by
   itself. They can also pick Mode → Online and type the code. Up to 4 people in a room.
3. The host sees everyone's name and presses **Start fight**. Everyone gets the same fight between the
   people in the room (1 v 1 for two people, a free-for-all for three or four), on the host's arena size,
   lives and referee settings. Each person sees it from their own fighter: their camera, joystick, buttons,
   life bar, clock and the stats screen at the end, with the players' names.
4. A bar above the life bars shows the room, who is in and the lag in ms; **Room** reopens the panel.
5. If a friend leaves, the computer fights on for them. If the host leaves, friends are told and go back to
   Play. Play after the stats screen (host only) starts the next fight for everyone.

## How it works

- **No account, no server of ours.** Phones connect straight to each other (WebRTC) and find each other
  through the free public PeerJS service (`0.peerjs.com`), using the room code as the host's name there.
  When two networks cannot connect directly (some mobile networks), PeerJS's free relay servers carry the
  data. The game link stays a plain GitHub Pages site.
- **The host's game runs the fight** and is the only copy that decides anything. Guests send their stick
  (already turned into a direction in the arena, the same way the player's is) and their button presses;
  the host feeds them to that fighter exactly like the player's own input (`crowd.ts` `setRemoteInput`,
  `actionFor`), so every rule (range, clinch, ground, defense) works the same for them.
- About 20 times a second the host reads every moving part of the scene (each fighter's body parts, life bar
  and ring, the referee, the shockwave) and sends only the parts that changed (`net-codec.ts`); a full
  picture every 2 s. A guest's game builds the same fight with the same fighters, never runs it, and draws
  the host's picture 0.1 s behind the newest so motion stays smooth. Each device dresses the parts in its
  own skins (the avatar is never sent). The guest's own fighter is fighter 0 on their device, so their
  camera, controls and HUD work as in an ordinary match.
- Every 0.2 s the host also sends each guest what their HUD needs (their life and their opponent's, clock,
  clinch and ground state, the match result and the stats at the end).

### Why not have every phone run the fight?

Running the same fight on every phone from shared button presses ("lockstep") sends far less, but the fight
is chaotic physics with some randomness, and phones from different makers round the maths very slightly
differently; two copies drift apart within seconds and the players would see different fights. With one copy
deciding every hit, screens never disagree and a modified game on a guest's phone cannot cheat.

### Lag

The host plays with no lag. A guest's press travels to the host and the result comes back, so a guest sees
their own moves about one round trip late (shown in ms in the Online bar) plus 0.1 s of smoothing: about
0.15 s on good Wi-Fi in the same city, more on mobile data or far apart. That is fine for a casual fight
between friends; a later step could have the guest's game predict their own fighter's footwork to hide it.

### Limits of this first version

- The host's phone does all the work; very long or 4-person fights on an older phone may run slower.
- The fight runs only while the host's game is open and in front. If the host pauses, everyone's fight
  pauses.
- No reconnect: a friend who drops can rejoin with the code, and joins at the next fight.
- The free PeerJS service and relay are shared and run on donations, with no promise of uptime. If they go
  away or get crowded, the game can point at another signalling service or a relay of our own (accounts
  needed, King's call).
- No spectators-only mode yet, no chat, no matchmaking with strangers.

## Tests

- `lab.test.ts` NET-001 (wire format), NET-002 (a fighter played over the link waits for input and walks
  where the stick points), NET-003 (strikes sent over the link; the computer takes over when they leave;
  their HUD), NET-004 (the guest's copy draws the host's picture with the guest as fighter 0).
- `online-record.mjs` (NET-005): two phone-size windows in headless Chrome on the CI runner. One hosts, one
  opens the room link; the host starts the fight, the guest walks and jabs, and both screens are saved to
  the `evidence/online-recording` branch with the numbers in `facts.json`. It runs once over a link between
  the two windows (`?net=local`) and once over the real internet service.
