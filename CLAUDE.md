# سرب الدرون: working rules

2D browser game (Lebanese Arabic UI, RTL). Plain files, no build step: `index.html` (page, menus, CSS), `game.js` (core game), one file per later feature (see Architecture), `main.js` (starts it, always last), `planck.min.js` (Planck.js physics). Read `README.md` for the controls and where each number lives.

## Rules from the owner

1. **Test everything, always, without being asked.** Every small detail counts: a button label, a tap, a timer, a number on screen.
2. **No regressions.** What worked before a change works after it. Never delete, skip or loosen a test to get a pass. If a rule of the game really changed, change the test and say why in the commit message.
3. **One agent per feature.** When several features are asked for, give each its own agent on its own branch or worktree, then merge and run the full suite on the merged code. Do not put all features in one agent.
4. **Clean context.** One agent per issue or feature. A different agent reviews. A different agent tests afterwards. A different agent answers issue comments.
5. **CI is a hard gate for `main`.** `.github/workflows/test.yml` must be green before a merge. Work on a branch, never straight on `main`. It runs on pushes to `next` and `main`, on pull requests to `main`, and by hand. The repository is public, so runners are free; check that it still is (`visibility` in the GitHub API) before using them for anything heavy, because a private one eats the owner's minutes.
6. `release/1.0.0` is frozen. Do not commit to it.

## Definition of done

- Each feature adds checks to `tests/test_game.py`: that it works, that it does nothing when it should not, and its edges (dead target, empty ammo, stage end, restart).
- `python3 tests/test_game.py quick` passes while working. `python3 tests/test_game.py` (40 stages x 3 difficulties, slow) passes before every push.
- Look at a screenshot of anything drawn, at desktop size and at 390x780.
- A bug that was found gets a check that would have caught it.

## Game rules that must stay true

- Stages 1 to 20: the enemy hits our drones about 30% of the time (`roll()`). Difficulty changes numbers and strength, never aim. From stage 21 soldiers keep 30%, and each vehicle or gun has its own accuracy and damage.
- Controls stay simple: tap a target, or hold to steer. One finger is enough for everything.
- The card «ذكي» (`smart.js`, `smOn`, key 0) is on by default: a tap sends the drone that suits the target best among those ready. An aircraft held in automatic picks by the same code (`smSend`); keep it one path. `sel` stays an index of `DR`, the last card taken by hand; never give it another meaning.
- With «ذكي» and no aircraft, a drone whose target died waits in hand (`act`) for the next tap, but the view does not follow it: on a phone an enemy could shell the base out of sight.
- The dialog at the end of a stage takes no tap for its first 0.4 s (`dlgAt`): it comes up under a finger that is still fighting.
- A tap may slip 14 px and last 270 ms (`SM`). It counts where the finger came down, with the camera of that moment.
- After a tap on an enemy the view stands still for 5 s (`smStay`). On a phone it lets go earlier (`smFree`): when the closest enemy leaves it on the base's side or walks behind the buttons, or when nobody is left in it. A view the player moved stays.
- A tip on a phone comes in parts (`smLines`), and each must make sense alone. Write it as short sentences.
- The field stays calm: one view cone (`smLead`), at most 3 short-lived links (`smLinks`; give the thing a `lkT`), at most 4 texts. An order is shown with `smCall`, a small picture over the target, never with a sentence.
- Every drone can fly into houses by the door or the window. Houses need two or more hammers to open a wall.
- Bee is for soldiers, hammer for armour, falcon fires rockets from above and then dives.
- Aircraft lead: the player steers one, it picks the drone for each target in its zone and sends it. Everything the heron does as a leader and as the guard of the base every kind must do: there may be no heron at all, so never count on `her`.
- Any drone the player is not flying is led by the nearest aircraft, whoever launched it (`adopt`). It is the player's while selected or on its way to a target they gave it, and for 2.5 s of hovering (`GRACE`). Never in manual mode, never while it is being steered. A tap on it takes it back.
- Left over the base, the aircraft that keeps the base (`flFirst`: a heron, else the first one) defends it by itself while the player fights at the front. Its orders are slower then (`guardBeat`): on medium, a player who does nothing must not win the war.
- The heron carries four heavy missiles, for self defence only. It reloads over the base, one every 10 s.
- Gold (`build.js`) comes from stage 1 on: a quarter of the points of a kill and 50 a star up to stage 20, half and 100 from 21. One purse for the base and the shop. All that lasts (base, upgrades) and two reapers cost together about what 38 stages pay: keep it so when a price or a new item is added (`tests/feature_shop.py` checks). Lost aircraft are a running cost on top.
- The bar has tabs on every stage and opens on the drones. Up to stage 20 the card of the first place of the fleet stays with the drones, and on a wide screen the tabs stand beside the cards, so that the field keeps its size. Upgrades are sold only in the tab «تطوير», aircraft only on the page that stops the game: a tap made while fighting must never buy.
- The fleet (`fleet.js`) has two places and never more than two aircraft in the field, landing and take-off included. Any unlocked kind, twins allowed. The group `planes` shows the two places and nothing else: a card for a full one, a dashed «اشتري طيارة» for an empty one. A tap on it opens the chooser (`flShow`), one more buys; for 0.3 s after it opens no tap buys. Selling and changing are in the shop (the gold, on every screen), with one question.
- No aircraft comes back for free. Stages 1 to 10 give none (a heron is sold from stage 2), from 11 on a stage that starts with an empty fleet gives a heron. Jumping ahead lends none, a heron (11), heron and reaper (21), reaper and bayraktar (31).
- A stage that is not won gives back the fleet of its start, what was bought into empty places, and the gold that replacements cost (`flRun`). A sale is final and pays half of what was paid. No deal, loss or restart may create gold: `tests/feature_fleet.py` tries 3000 at random.
- Phones (`phone()`: up to 560 px wide or 480 high) have their own controls (`phone.js`); larger screens keep the bar, pixel for pixel. During the fight only a dock of round buttons: drones, aircraft, guns, each opening a tray over the field, and blast, mode and landing only while there is something to do. The dock never covers the ground or a soldier, a tray never moves the ground line, and the tap that closes a tray still acts on the field. Portrait: the field is 18 to 20 m wide and controls take at most 16% of the screen. Landscape: no button in the middle 70%, the choices at the left edge over the base, blast, mode and landing at the right one, never over the lowest 6 m there: the enemy comes from the right.
- On a phone buying is not part of the fight: the gold opens the shop, which stops the game (`phOpen`, `tick()` returns) and uses `bdBuy` and `shBuy`. The cards of the aircraft are in their own tray on every stage there. A tip that names a tab needs a text for phones too: `phone() ? ... : ...`.
- Aircraft keep 7 m apart (`smPlace` sets `o.smX`, never `o.tx`); the one in hand goes exactly where it is sent. When two pass, `smDy` moves the drawing only. Draw anything at an aircraft at `evOY(o)`, not at `o.y`.
- With two aircraft one is the master (`shMaster`: the one the player leads, else the heron, else the first) and the other serves. No two go for the same target, except a boss (`taken`). Servants share the slow beat (`pace`), so more aircraft never mean more orders. The other one flies along with a led one (`f.esc`) until the player steers it; a heron keeps the base instead.
- A stage picked ahead runs on lent gold, base, levels and aircraft (`bdLent`). A loan never touches what is saved.
- Arms of the base (`arms.js`) are bought, none comes free: mortar from stage 10, rocket launcher 16, jammer 22, cannon 25, laser 28, long gun 31, each with levels 1 to 3 (`arLv(key)`, 0 = not there) that show in the drawing. Mortar and launcher fire where an aircraft, a drone of ours or the base itself (25 m) sees (`sight`, `arEye`); cannon and long gun need an aircraft or the radar. Nobody may be forced to buy one.
- The rocket launcher is for crowds and weak on armour; the command calls it for crowds only. A salvo shows one ring on the ground, not eight.
- The laser burns what flies at the base (drones, missiles, rockets, shells), one thing at a time, never the enemy heron or anything on the ground. The jammer makes drones fall away from the base and half of the rockets miss; it never touches ours. Both get hot and must cool. The jammer switches itself on for drones only; what the player switched off stays off until those drones are gone.
- The tray of the guns shows only what the player owns. Locked arms are grey with their stage: all of them in the shop of a phone, only the next one in the bar.
- The base wall (`build.js`) stops ground enemies until they break it. Our drones and shells never touch it. Enemy code that hurts the base from the ground must ask `siege` first. A base alone, however strong, must not win a stage.
- Where anything of the base stands is read from `bdAt(key)` (`place.js`), its height from `bdY(key)`; never write a position of a gun or the wall into other code. A player who moves nothing must play exactly the game with everything at home: same seed, same result in `tests/sim.js`.
- Arranging the base (`plEnter`) stops the game like the shop (`plOpen`, `tick()` returns). Limits: up to a quarter of the field and 30 m; the wall never so far that the enemy would stand at it inside the first house. Nothing is put where the enemy already is.
- A gun in front of the wall (without a wall: beyond 14.5 m) can be shot at and broken (`plOff(key)`: it must do nothing then), behind it never. Enemies shoot at it in passing and never stop for it. No loss lasts longer than the stage.
- Guided missiles (`missiles.js`) turn at a limited rate and reach a soldier in a house by an open door or window, or through one clean hole in the roof and at most one floor. The house stays up: holes (`h.hole`, `o.gap`) still carry load in `settle()`.
- The heron, the reaper and the bayraktar land on the strip behind the base (`landing.js`): by themselves only when nobody leads them, by the player with one tap at any time. On the ground nothing hurts them, and they see, command, spot and fire nothing (`ldDown(o)`). They take off when full, when called, or, unless the player holds them, with an enemy within 35 m. No win, loss or restart waits for a landing.
- Falcon rockets are never guided: they leave along the nose and burst on the first thing they meet. Artillery shells stay plain arcs.
- The heron, the reaper and the bayraktar climb out of reach by themselves (`evade.js`), weave when shot at and carry 4 flares each, against rockets only. Weaving is for show: it never changes who hits. A rocket fooled by a flare counts as a shot that missed. The player's steering always comes first.
- The most dangerous target first (`evRank`): a bazooka before a rifle, a tank before a soldier; on guard the closest first, but the worst of those within 8 m. A target the player taps comes before all.
- Balance: one number a stage, `k` in `ST`, and one a difficulty, `DIFF.k` (`PUSH` in `game.js` says what they do). Change those first, measure with `node tests/sim.js`, and keep the table in `README.md` true. A normal soldier must fall to two bees on easy and medium.
- A blast hurts the closest two soldiers fully and each further one less (`CROWD`), and what is made for armour is weaker on soldiers. Hits on our drones grow with the stage (`FIRE`). An enemy that stands at the base sends every other shot at it even with a drone overhead: a stream of drones is no shield.
- The enemy has a base (`ebase.js`) from stage 2 on. Whoever brings down the other's base first wins: all its parts down = won at once, with enemies still on the field. Killing every squad only starts the last stand (`ebLast`); it wins by itself only on stage 1. In the very same tick the enemy shoots first (lost); from `ebFall` on our base cannot fall.
- Rushing their base must stay harder than a normal game (`EB.hold`, the player `rush` of the bots), a player who owns only drones must be able to finish it on every stage, the defenders of the last stand pay nothing (no gold farming), and a player who does nothing in it must lose in the end.
- No stage may stall: every enemy must end up within reach (see 'No stalemates' in the tests).
- All 40 stages stay open (`OPEN = true`) until the owner says otherwise.
- Old saves in `localStorage` (`drone-swarm`) must keep loading: new fields need a default.

## Architecture

All scripts are classic scripts that share one global scope, in this order: `planck.min.js`, `game.js`, feature files, `smart.js` (last feature file), `main.js`. A top-level `const`, `let` or `function` name can exist only once across all of them, so start the names in a feature file with its own short prefix.

A feature file adds data (`DR.push`, `Object.assign(EN, ...)`, `DEF.x = ...`, `UP.push`) and hangs on the plug-in points with `plug(name, fn)`:

| point | called with | when |
|---|---|---|
| `build` | L | a stage was set up |
| `leave` | | a stage ends without a win, or another one is about to be built |
| `down` | o | one of our aircraft was hit for the last time |
| `wave` | M, add, q, squads, L | each squad is queued; `add(kind, gap)` |
| `step` | dt | every physics tick of play, after the base defences |
| `foe` | e, dt | first in each enemy's tick; return true to take it over |
| `drone` | d, dt | first in each live drone's tick; return true to take it over |
| `suits` | e | return a list of drones for this target, best first, or null for the usual ones |
| `die`, `wreck` | e / e, x, y | an enemy died; `wreck` returns true to replace the default remains |
| `aim` | e | an enemy shoots at one of ours: return [hit, damage]; nothing = the 30% bag |
| `armor` | e, x, y | share of the damage from that point that gets through (1 = all) |
| `siege` | e, damage | a ground enemy is about to hurt the base; return true if something else took the hit |
| `win`, `lose` | L, stars / L | a stage ended, before the save (add to the text in `#dp`) |
| `spotters` | | return a list of live aircraft {x, y, r, name, o} |
| `sights` | vis | push [x0, x1] stretches that are visible |
| `drawFoe` | e | return true if you drew it |
| `drawBase`, `drawBack`, `drawFront`, `map` | / / / X, h | with the base (behind the enemies), before the fog, after the fog, on the mini map |
| `cards`, `cardsReady`, `tab`, `hud` | group / / k / | bottom bar: groups `air`, `planes`, `guns`, `base` |
| `click`, `key` | button / code | return true if handled |
| `tap`, `mapTap` | X, Y, enemy under the finger or null / x | a tap on the field or the mini map, in metres; return true if handled |
| `flyers` | | return a list of live aircraft objects shaped like the heron (`flyers()` gives all of them) |
| `strike` | L | a target was tapped while leading an aircraft; return true if its own weapon took it |
| `line` | e | metres: how close to the base this gun or anti-air truck may drive (0 = no limit) |
| `taken` | e, aircraft, own | return true if another aircraft already deals with e; own = with its own missile, not a drone |
| `taken` | e, h, own | return true if aircraft h must leave target e to another; own = with its own missile |
| `coming`, `boost` | e | return the damage already on its way to e, a damage factor for e (1 = none) |
| `save`, `load` | / sv | return fields to store / read them back with defaults |

The parts of the enemy base are entries of `ens` with `eb: 1` (`veh`, never move): what works on a vehicle works on them. Code that asks 'is anybody left?' must use `ens.some(e => !e.eb)`. `ebParts` keeps the fallen ones too, for the drawing. They rank after every soldier (`RANK` -60); `ebSpare(e)` says that orders by themselves should hold back while squads still come. An enemy with `e.give` has surrendered: it does nothing and cannot be hurt. `ebase.js` loads after `build.js` and before `smart.js`; its `foe` hook runs first of all.
An aircraft that is landing has `o.ld` (states at the top of `landing.js`). New code that lets an aircraft see, shoot or command must ask `ldDown(o)`; `spotters()` leaves those on the ground out already. The field starts at x = -1 for the camera, except while it looks at the strip (`ldEdge`).
A twin is an entry of `PN` with its own key (`her2`, `reaper2`, `tb22`) and the `kind` of the first: compare `PN[o.pn].kind`, never `o.pn`, when you mean the type. Use `BOOST.lv(i)` and `BOOST.air(kind)` for bought levels, `mslN()` and `pnMs(k)` for full missiles. `shop.js` loads before `build.js`, whose `build` hook must run first. `arms.js` loads after `place.js`: an arm is an entry of `AR` (it lands in `BDI`, `bdKeys`, the shop, the save and the loan by itself) and of `PLACE`; a gun also of `guTYPES`. `bdApply()` calls `arSync()`, which puts bought arms on the field. `phone.js` loads after every other feature file: it takes over what they put in the bar.
On a phone `#tabs` is the dock, `#row` the tray, `#boom` and `#ldB` sit in the dock; a card added with `plug('cards')` to `air`, `planes` or `guns` lands in its tray, and the dock button shows the card with class `on` (`arm` for guns). The groups `base` and `up` do not exist there: `phGoods()` lists what the shop sells.

A new weapon of the base: `PLACE.push({k, n, c, x, y, a, b, on, reach, icon})` in its own file, with x = its default place, a and b = metres of ground to its left and right. Optional: `gy` (height away from home), `onBase: 1` (home on the bunker, takes no ground), `lo` and `hi` (functions, if the strip is special), `foot(c)` (its stand away from home), `safe: 1` (cannot be hit), `box`. The comment at the top of `place.js` explains each. Then use `bdAt(k)` for its x in all its code and skip its work while `plOff(k)`; if it is an entry of `guns` or `DEF`, `game.js` does both. Defaults must not overlap each other, the workshop (`plKeep`) or the wall. Keys must stay the same: they are saved. A purchase in the middle of a stage calls `plFit()`.

Stages 21 to 40 are in `ST`: `len` is the field length in metres, `WORLD` holds the current one. `spotted(x)` tells if one of our aircraft sees that place.

A drone with its own look has `draw` in its `DR` entry; `lim` and `nt` there set how far and how fast the enemy notices it.

## Test helpers

`T.field(L)` puts a heron into the fleet of stages 1 to 10, which have none of their own. `T.fleet('her', 'reaper')` sets the two places, `T.need('reaper2')` makes sure one is there, `T.again(0, 'her')` buys a new one.

`T.field` starts without any arms: `T.arms('mortar', ...)` buys them, `T.arms()` buys the three guns of that stage. Feature checks live in `tests/feature_<name>.py` with `async def test(pg, page, E, ok)`; run one with `only=<name>`. At phone sizes reach a card with `reach(q, selector)` (opens its tray, or the shop for `data-bd` and `data-sh`) and check a screen with `PHFIT`, both in `tests/test_game.py`. In page code never define short globals: the game owns names such as `H`, `W`, `s`, `up`. Use `window.<prefix>Something`.


`self.__game` exposes the state and functions to the tests. In `tests/test_game.py`, `T.field(stage, difficulty, auto)` starts a stage with no enemies, `T.bare()` removes the houses, the enemy base is gone in `T.field` as well (all enemies are; `eb.go` in `tests/feature_ebase.py` starts a stage with it), `T.foe(kind, x, props)` puts one enemy, `T.run(ticks, until)` advances the game. `pin = 1` on an aircraft holds it at its normal height, for tests of other rules.
