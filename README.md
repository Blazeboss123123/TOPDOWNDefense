# Blotfield

An original army auto-battler in the browser. Place ten kinds of troops in 2.5D, give them orders, press Fight and watch from straight above. Solo levels with upgrades, or play a friend with a code.

- **Play:** open `index.html`. No install needed. Playing a friend needs internet.
- **Render, Static Site (best, never sleeps):** build command empty, publish directory `.`.
- **Render, Web Service:** build command `yarn`, start command `yarn start`.
- **Change it:** edit `src/`, then run `python3 build.py` to rebuild `index.html`.
- **Test:** `node tests/sim.test.js` (battles, counters, water, maps), `node tests/shapes.test.js` (no overlapping shapes), `node tests/campaign.js` (level difficulty), `python tests/audio.py DIR` (renders the music and sounds, needs playwright).
- **Sound:** all made in code in `src/audio.js`, no audio files or licences.

## Friend matches
The host picks a map and a budget; every troop is unlocked and solo upgrades are off. The two browsers connect directly using PeerJS and its free public service, so there is no server to run. Both sides run the same battle and swap only armies and orders, so `src/sim.js` must give identical results in every browser (see the note at its top).

## Controls
Wheel zoom, right-drag or WASD move, F frame the armies or the whole map. B paint, R fill, Q select, E erase, Ctrl+Z undo. Double-click a circle to crown the King. With troops selected: T send to a place, H hold, G charge. 1 to 9 picks a group with orders. M mutes. Enter fight, Space pause.

PeerJS is MIT licensed, see `vendor/peerjs-LICENSE.txt`.
