# Real rooms: how they are made (23 Dec 2026)

Every scene of Paddle Up is modelled on the real auctions, year by year, with models made in Blender 5.3 through the MCP. The models change nothing in how an auction plays.

## The files here
- `sdf.py`, `head.py`, `cast.py`, `body.py`: sculpt the people, chairs and tablecloths from shapes and noise. `cast.py` has ten made-up people: A-H at the tables, M and W at the podium.
- `work.py`, `bake.py`: run one sculpt each in a background Blender, make a light mesh, and bake colour, shade and surface detail onto it. `assemble.py` packs them into `public/3d/people.glb` and its picture sheets.
- `props.py`: bottles, glasses, laptops, papers, plates, gavels, the gold centrepiece, trophy, microphones. Exports `public/3d/props.glb`.
- `rooms.py`: the seven halls. Each is written in the game's own coordinates (x right, y up, z towards the player), lit with real lamps, and its light is baked. Run one with `Blender -b --factory-startup -P rooms.py -- 2027 1024x48` (size of the light sheet x samples).
- `paddle-up-assets.blend`: every finished model in one scene. `halls/hall-<year>.blend`: each hall with its lamps. `paddle-up-people.blend`: the first heavy sculpts. None of the .blend files are in git.

## In the game
- `src/three/assets.ts` loads the models. If anything fails to load, the hall uses the old plain shapes.
- `src/three/plan.ts` says who sits where each year. `PLAN` in `rooms.py` must match it, because the tables' shade is baked into the floor.
- `src/three/tables.ts` sets the team tables, `room.ts` the hall and stage, `people.ts` and `stage.ts` the people and the auctioneer.
- Halls carry baked light, so they cost almost nothing to draw. People, tables and chairs are lit live.
- You are a person in the crowd (`Hall.you`), the paddle holder at your own table. The camera follows that person from behind (`camera()` in `hall.ts`) and orbits them when the view turns. Every paddle arm copies its holder's body each frame (`crowd.frame(i)`), so it can never float. Never hang an arm from the camera again: it looked like a hand coming out of nowhere.
- On a phone the hall is framed above the bid card: `GameScreen` measures what covers the canvas and passes it as `insets`.
- `window.__hall.dbg = [x,y,z, lookX,lookY,lookZ, fov]` puts the camera anywhere, for checking.

## What the real rooms look like
- 2021 Chennai: hotel ballroom, eight teams, round tables with coloured cloths and fabric chair covers, white and blue stage towers.
- 2022 Bengaluru: ornate ballroom with arches, round tables in full coloured cloths, purple-blue screens.
- 2023 Kochi: blue room, curved half-round tables with coloured fronts, round light ring over the stage.
- 2024 Dubai: red and black, big angled red beams, curved tables with white tops, arena seats.
- 2025 Jeddah: dark green and black with gold arches, round white tables on lit team-colour floor patches, black railings, tall chair covers.
- 2026 Abu Dhabi: gabled LED roof, white lines, amber lamps, half-ring tables with a curved team-colour front, two tiers, yellow star lights on purple carpet.
- 2027 Goa: flat pale ceiling with downlights, cream panels, blue patterned carpet, ten tables in three lit-edge tiers seen from the stage as 3-4-3. Oval tables draped in team colour with a lit front panel, octagon centrepiece ringed with gold gavels and paddles, swing-top bottles, wine glasses, maroon plates, target mats. Stage in maroon, magenta and teal with a huge round disc; red-topped podium with a slanted teal front; woman auctioneer.
- 2027 seats: front SRH, GT, RCB; middle RR, CSK, MI, KKR; back PBKS, LSG, DC. Which red table is which, and the back row, are partly guesses. Your own team always takes the middle of the back row, so you can see the room.
- Photos are for reference only: never put them, or IPL/TATA marks, in the game. People must stay made up.
