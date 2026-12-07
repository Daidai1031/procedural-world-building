# Tiny Dent — Seeing the Star Poacher in the Game Window

| | |
| --- | --- |
| **Purpose** | Reproduce the Star Poacher's scenes (D-113) in a browser: his digging, his card, calling a Sentinel, the cart, and the scene framing. |
| **Last checked** | 2026-11-29, on the dev server, with the steps below (the warehouse steps added the same day, D-114). |
| **Related** | [poacher-brief.md](poacher-brief.md), [tuning.md](../tuning.md) PT-008, `src/systems/poacher.ts`, `src/views/stageFraming.ts` |

Without the debug handles he appears by a seeded roll, about once in six world days, so waiting for him is slow. The steps below make him appear at once.

## 1. Start the game with debug on

From `tiny-dent/`:

```sh
npx vite --port 5191
```

Open one of these. `debug=1` turns on the handles below and the debug panel.

| Seed | What it shows |
| --- | --- |
| `http://localhost:5191/game/?seed=1380&debug=1` | Home planet, Facet Pebbles, **no Nut Sentinel**: calling one brings the cart with a Sentinel riding on it. |
| `http://localhost:5191/game/?seed=a/signal-7&debug=1` | Metal planet, 9 Nut Sentinels: the nearest one walks over and holds him. |
| `http://localhost:5191/game/?seed=f/signal-8&debug=1` | Sentinel planet where a patrol recognises him quickly once he digs. |
| `http://localhost:5191/game/?seed=1380/signal-1&debug=1` | Ice planet, 8 Sentinels. |

## 2. Get to the planet

1. Press and hold **Ready to go** for more than a second (a click does nothing).
2. Click **Skip**, then **Take a look around**, then **Skip guide**.
3. Switch the left panel to **Manual** to watch him dig in the ground. Skipping the guide leaves the run in **Autopilot**; there the robots dig the ground first, and since D-114 he then steals from the warehouse instead (section 7). Note that in Manual the robots do not run at all.

## 3. Make him appear

Open the browser console (F12) and type:

```js
__poacher()          // on the planet you are on
__poacher('1380')    // or on a planet by its seed
```

He lands at once, at the planet's spaceport spot, and starts looking for an undug site.

## 4. Land beside him

- In orbit, click the **!** above him. When he is on the far side of the planet the **!** is hidden on the globe and shows only on the small map at the top right; turn the planet, or type `document.querySelector('.poacher-mark').click()`.
- The first landing on a planet opens the residents plate; close it with its ×.
- After landing by his **!**, the camera frames the scene: the Drifter shrinks and turns to watch, and he is in view. Any walking key hands the camera back.

To watch him dig, wait in orbit until he is digging (the console line below shows `digging`), then land:

```js
__run.getState().poachers[0]?.phase
```

## 5. Call a Sentinel

- Click him: his card opens (where he came from, what he took, what he carries).
- Press **Call a Sentinel**. It is enabled within 1.2 of him. The hint says which case applies:
  - *A Nut Sentinel lives here*: the nearest one that can walk to him comes, holds him, waits for the cart, and walks home.
  - *No Sentinel lives here*: the cart brings one, riding on top; it steps down to hold him while he is loaded.
- Or type `__callSentinel()` in the console.
- Do not press walking keys during the scene if you want to see the framing: walking hands the camera back.

## 6. A patrol catch

On a Sentinel planet, stay in orbit after `__poacher()`. Once he has dug something, a Sentinel that keeps him in sight recognises him; the orbit marker then reads **Caught · land to watch** and the planet board says so. Land by the marker to watch the cart take him.

## 7. Stealing from the warehouse (D-114)

In Auto the Rigger first builds the station, then the warehouse, at the spaceport spot; after that each Miner flies back to it after every site, and ore waits there for the company's freight. He steals from it once the ground has nothing left.

1. Stay in **Autopilot** (do not switch to Manual).
2. Wait for the warehouse, or build it at once: `__buildDepot()`.
3. Empty the ground so he goes to the warehouse: `__run.setState(s => ({ collectedIds: s.resourceClusters.map(c => c.id) }))`, and put something in it: `__run.setState(s => ({ economy: { ...s.economy, mineralStock: 5 } }))`.
4. `__poacher()`, then watch `__run.getState().poachers[0]?.phase`: `walking` (to the warehouse), `lurking` (a robot at work is near it: he plays a rock; one parked there idle does not count), `stealing`, `leaving`.
5. The station and the warehouse are marked on the small map (amber bar, small house). What it holds: `__run.getState().economy.mineralStock` (ore) and `__run.getState().inventory` (materials). `__run.getState().depot` shows whether the station and warehouse stand and when the freight last called.

## 8. What to read in the console

| Handle | Shows |
| --- | --- |
| `__run.getState().poachers[0]` | His body: `phase` (seeking, walking, digging, leaving, seized), `taken`, `pending`, `seizedBy`, `captorId`. |
| `__run.getState().deputy` | A called Sentinel: `phase` (coming, holding, going-home). |
| `__run.getState().carts[0]` | The cart: `phase` (driving, loading, returning), `sentinel` (true when it brings one). |
| `__registryFor(__run).poachers.getState()` | His record (the ledger): visits, goods taken, arrests, where he is now. |
| `__poacherStage` | The scene being framed, or why none is. |
| `__stageCamera` | Whether the camera is framing, dismissed, how many rules the shot breaks (`misses`), the Drifter's size. |
| `__run.getState().depot` | Station and warehouse: where, whether built, the freight's last call. |
| `__buildDepot()` | Stand the station and the warehouse at once. |
| `__returnToOrbit()` | Back to orbit without the keyboard. |

## 9. Known traps

- **Autopilot** before the warehouse stands: the robots dig the ground first, and with no warehouse yet he finds nothing and leaves. Use `__buildDepot()`.
- **Escape** on the surface returns to orbit; do not use it to close cards.
- The click that opens his card is a ray: if the Drifter stands in front of him, it opens the ground's pit card instead.
- On some planets he leaves at once (no reachable undug site); `phase` goes straight to `leaving`. Use another seed.
