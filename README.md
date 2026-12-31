# Blotfield

An original army auto-battler in the browser. Place ten kinds of troops in 2.5D, give them orders, press Fight and watch from straight above. Solo levels with upgrades, or play a friend with a code.

- **Play:** open `index.html`. No install needed. Playing a friend needs internet.
- **Render, Web Service (needed for friend matches on phones):** build command `yarn`, start command `yarn start`. A Static Site only runs solo play and direct links.
- **Change it:** edit `src/`, then run `python3 build.py` to rebuild `index.html`.
- **Test:** `node tests/sim.test.js` (battles, counters, water, maps), `node tests/shapes.test.js` (no overlapping shapes), `node tests/campaign.js` (level difficulty), `python tests/audio.py DIR` (renders the music and sounds, needs playwright).
- **Sound:** all made in code in `src/audio.js`, no audio files or licences.

## Friend matches
The host picks a map and a budget; every troop is unlocked and solo upgrades are off. `server.js` passes the messages between the two players, so it works on mobile data, and a player who drops out has 90 seconds to come back. Opened as a file, the game falls back to a direct PeerJS link. Both sides run the same battle and swap only armies and orders, so `src/sim.js` must give identical results in every browser (see the note at its top).

## Controls
Wheel zoom, right-drag or WASD move, F frame the armies or the whole map. B paint, R fill, Q select, E erase, Ctrl+Z undo. Double-click a circle to crown the King. With troops selected: T send to a place, H hold, G charge. 1 to 9 picks a group with orders. M mutes. Enter fight, Space pause.

PeerJS and ws are MIT licensed, see `vendor/`.


## Solo campaign
25 named encounters, one on each map. A fresh save starts with five Circles and no gold.
The first opponent is stronger: lose the opening fight, collect relief gold, recruit,
then place your recruits by hand and retry. Troops and permanent upgrades survive every defeat.
Every level has a fixed budget (top right) that caps the value of the army you place, however
many troops you own. From level 5 the enemy is worth more than your budget.
The King becomes available after level 4; friend matches remain unrestricted.
Old saves retain recruits, gold, upgrades and unlocked levels.

Campaign checks: `node tests/campaign.test.js`; investment/difficulty playthrough:
`node tests/campaign.js 1 thinker` (also `random` and `circles`). Tune a level with
`node tests/balance.js LEVEL 80 --tune`.

Recruit prices rise with the number of that shape already owned (the first
reinforcements keep the original prices). This keeps late gold useful: compare
growing the army with buying a permanent capstone. Existing troops never incur
upkeep or debt, and existing upgrades stay purchased after migration.

Armies are built by hand with Paint, Fill, Select and Copy; there are no player
formation presets. During campaign play, Levels is beside Menu and Upgrades is
in the action group. Neither campaign control appears in friend matches or on
the home screen. Friend hosts use Rules to change the existing map/budget settings.

Hosts can copy an invite link alongside the join code. Opening `?join=ABCDE`
joins through the normal lobby path and removes that parameter from the address
bar. If clipboard access is blocked, the host gets a selectable link field.

## Endless and Draft
Rules for both are in `src/modes.js`, tests in `tests/modes.test.js` (`play 6` lets a bot play six Endless runs).
Endless: 3 lives, its own gold and tree per run, random maps; difficulty is `E_CAP`, `E_RATIO` and `waveMods`.
Draft (friend matches): each player picks 5 shapes, then 1 of 3 cards before every round. Cards are the `CARDS` list. There are 33: 12 common, 12 rare, 9 ultra rare.

Four-player matches (1v1v1v1, chosen when creating a room): rooms on `server.js` hold 4, maps are `MAPS4` in `src/sim.js` (ids from 100), test with `node tests/four.test.js`. They need the online version, not a file opened from disk.
