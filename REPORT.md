# Blotfield: what's built and what to add next

As of 28 December 2026. The game is playable, live and pushed to GitHub, with nothing half-finished. First thing to do next: put it on Render and play one real match with a friend.

- [Play Blotfield](https://pratim-s-team.viktor.page/blotfield) (stays private to your workspace; friends use your Render link)
- [Code on GitHub](https://github.com/Blazeboss123123/TOPDOWNDefense)

## What's built

| Part | What it does |
| --- | --- |
| Troops | Circle, Square, Triangle, Diamond, Heptagon, Crescent, Ring, Needle, Octagon, Nonagon |
| King | Double-click a circle to crown him. One per army. Troops near him are 30% faster and stronger |
| Counters | Each shape beats one shape and loses to one. Hover over a shape to see both, plus its cost |
| Placing | Paint, fill, select, move, erase, copy and paste, undo, four ready-made formations, 2.5D view |
| Orders | Before Fight: wait, send to a place along a curved path, hide there, then attack. During a fight: hold, send, charge |
| Battle | Top-down, scroll to zoom, pause, 1×, 2× and 4× speed. Troops walk around water |
| Shots | Arrows, needle bolts, ring pulses, and shells with smoke |
| Solo | 20 levels, gold, recruiting, and an upgrade tree with 36 upgrades |
| Maps | 25, each the same from both sides so it is fair: rivers, swamps, mountains, woods, and 5 sea maps with islands and bridges |
| Shooter limit | Over 25% of army cost, Triangle, Needle and Nonagon all fire slower, so spamming them loses |
| Play a friend | One player makes a code and picks the map and budget. All shapes are unlocked |
| Home screen | Live battles on different maps play behind the menu |
| Sound | Calm music while you build, battle music that grows with the fight, and a sound for each kind of shot and hit |
| Settings | Music and sound volume, second colour set, larger menu, controls list |

## What to add next, in order

| # | Add | How and why |
| --- | --- | --- |
| 1 | Two real homes | The game runs on Render as a Web Service (build `yarn`, start `yarn start`). It must not be a Static Site, because the server also carries friend matches. Play one real match from two homes or two phones. |
| 2 | Fix what that match shows | If some networks block it, add a small game server on Render so friends can always connect, and let a dropped player rejoin. |
| 3 | Balance from real play | Note which shapes feel too strong or useless after 10 or so matches, then adjust them. |
| 4 | Better friend matches | Best of 3 or 5, ready timer, quick rematch, 2 against 2. |
| 5 | Special solo levels | Puzzle levels with a fixed army, boss levels with an enemy King, and enemies that ambush you. Today enemy cavalry can only wait before it charges. |
| 6 | Sandbox | Draw your own map, place both armies, save it and share it with a code. |
| 7 | More upgrades that change how a shape plays | For example fire arrows, or squares that lock into a wall. Today's upgrades only raise numbers. |
| 8 | More sound and feel | A slow-motion ending, extra music tracks, a different tune for the last levels. |
| 9 | Phone version | Small two-part menu, Move map, drag outside your side to move, hold a shape for its card. Tested on simulated phones. Next: check on real ones. |
| 10 | Bigger battles | Above about 5,000 troops, move the battle to its own processor thread so the screen stays smooth. |

## Not tested yet

- A friend match between two different homes.
- A friend match through the live link.
- Smoothness on a real graphics card. The tests ran without one.
- A real phone. Pinch zoom and a friend match were tested on simulated iPhones only.
- Hosting on Render.

## Picking it up after a top-up

Message this same chat with a number from the list, for example "do 1 and 2". The notes, code and tests are saved, so nothing has to be explained again.

If someone else works on it: edit `src/`, run `python3 build.py`, then run `node tests/sim.test.js` and `node tests/shapes.test.js`. `README.md` explains the rest.

## Details

### The counters

Circle beats Nonagon, which beats Octagon, which beats Heptagon, which beats Ring, which beats Needle, which beats Square, which beats Diamond, which beats Triangle, which beats Crescent, which beats Circle. Triangles also beat the King.

A troop does double damage to the shape it beats, and takes half damage back.

### What was tested

- Every counter wins when both sides spend the same gold, in small and medium fights.
- Full friend matches between two browsers on one computer. Both sides saw the same battle and the same winner.
- No troop entered water in a test battle on each map.
- A battle of 4,694 troops needs about 5.5 ms of computer time per step. The game has 33 ms per step at normal speed.
- A simple test player beat all 20 levels, needing one to three tries each.

### Known limits

- Friend matches go through the Render server. A redeploy or restart ends any match being played. PeerJS is only a fallback when the game runs without that server.
- If a friend disconnects during a match, the match ends. There's no rejoining.
- If a player switches to another tab, the battle waits for them.
- Solo progress is saved in one browser on one computer.
- In a very tight crowd, a few troops still overlap a little for a moment.
