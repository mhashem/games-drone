# سرب الدرون: working rules

2D browser game (Lebanese Arabic UI, RTL). Plain files, no build step: `index.html` (page, menus, CSS), `game.js` (all game code), `planck.min.js` (Planck.js physics). Read `README.md` for the controls and where each number lives.

## Rules from the owner

1. **Test everything, always, without being asked.** Every small detail counts: a button label, a tap, a timer, a number on screen.
2. **No regressions.** What worked before a change works after it. Never delete, skip or loosen a test to get a pass. If a rule of the game really changed, change the test and say why in the commit message.
3. **One agent per feature.** When several features are asked for, give each its own agent on its own branch or worktree, then merge and run the full suite on the merged code. Do not put all features in one agent.
4. **All code goes to this repo**, `main`, once the full suite passes.

## Definition of done

- Each feature adds checks to `tests/test_game.py`: that it works, that it does nothing when it should not, and its edges (dead target, empty ammo, stage end, restart).
- `python3 tests/test_game.py quick` passes while working. `python3 tests/test_game.py` (20 stages x 3 difficulties, about 8 minutes) passes before every push.
- Look at a screenshot of anything drawn, at desktop size and at 390x780.
- A bug that was found gets a check that would have caught it.

## Game rules that must stay true

- Enemy soldiers hit our drones about 30% of the time, on every difficulty (`roll()`). Difficulty changes numbers and strength, never aim.
- Controls stay simple: tap a target, or hold to steer. One finger is enough for everything.
- Every drone can fly into houses by the door or the window. Houses need two or more hammers to open a wall.
- Bee is for soldiers, hammer for armour, falcon fires rockets from above and then dives.
- The heron leads: the player steers it, it picks the drone for each target in its zone and sends it.
- Left over the base, the heron defends it by itself while the player fights at the front. Its orders are slower then (`guardBeat`): on medium, a player who does nothing must not win the war.
- The heron carries four heavy missiles, for self defence only. It reloads over the base, one every 10 s.
- No stage may stall: every enemy must end up within reach (see 'No stalemates' in the tests).
- All 20 stages stay open (`OPEN = true`) until the owner says otherwise.
- Old saves in `localStorage` (`drone-swarm`) must keep loading: new fields need a default.

## Test helpers

`self.__game` exposes the state and functions to the tests. In `tests/test_game.py`, `T.field(stage, difficulty, auto)` starts a stage with no enemies, `T.bare()` removes the houses, `T.foe(kind, x, props)` puts one enemy, `T.run(ticks, until)` advances the game.
