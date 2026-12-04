# Paddle Up

An IPL auction game. Play against bots, or make a room and play with friends.

## What is new in version 1.2

**IPL 2027 is ready to play.** The 2027 season now uses the official auction list from 3 December 2026: 282 players in 39 sets, with each player's base price, IPL matches and 2026 team. The real auction is on 16 December, so there are no real prices to compare with yet. The list lives in `data/season-2027-auction-list.json`.

The bots now think about the auction the way real teams do, and no two games go the same way.

- **A plan for the day.** At the start of each game, every bot picks a way to spend: big names with cheap fillers, good players in every role, saving money for later, or spending early. Each bot also makes a short list of players it wants most. These change every game.
- **Supply and demand.** A bot counts how many players like this one are still to come, and how many teams look short of them. It checks Indian and overseas players separately, and fast bowlers and spinners separately. When few are left, prices rise. When plenty are left, bots can walk away.
- **Saving for its main target.** A bot keeps money back for the players on its list. In a mini auction, that is where record prices come from.
- **Losing a fight changes things.** A bot that just lost a bidding war pays more for the next good player of the same kind. If a better one is still to come, it waits for that one. In 2024, Starc now usually goes for more than Cummins, as he did in real life.
- **Pushing a rival's price.** Now and then, a bot bids up a player a richer rival badly needs. It never pushes past what the player is fairly worth, so if it gets stuck with the player, it is not a disaster.
- **Right to Match.** A team holding a Right to Match card for a player lets the others set the price, then decides whether to match.
- **You can see their thinking.** Bots say what they are after when they bid, like "Missed Cummins. Not again." After each sale, a line explains why the buyer bought. The Market tab shows each bot's plan and who it is chasing.
- Games started before this update, and saved games, keep the old bots, so they replay exactly as they were played. From now on, if a friend's tab is running an older version, it asks them to refresh.

## What is new in version 1.1

- Each auction is held in a 3D copy of its real room: a hotel ballroom for 2021 to 2023, red beams in Dubai for 2024, gold arches in Jeddah for 2025 and a lit roof in Abu Dhabi for 2026. The site's colours change with the room.
- The stage has screens like the real one: the player, the current bid and how it climbed, team badges, every purse, a live camera picture and the player's name along the roof.
- The room is fuller: round tables with laptops, papers and water, round paddles with a gold rim, a trophy, an officials' desk, press photographers and camera crews.
- TV-style graphics: a Live sign, a strip of latest sales and top buys, a list of the players in each set, a team wipe for big buys, and a chart of how the price climbed next to the real price.
- A Market page shows which kinds of player are running short, average prices, the biggest buys and what each team has spent.
- The camera moves like a TV broadcast: a fly-in at the start, a sweep for each new set and a cut to the buying table. You can turn the moves off in the menu.

## Run it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:3210.

## Put it on Vercel

1. Deploy this folder as a Next.js project.
2. Add a Redis store from the Vercel Marketplace and connect it to the project. It must set `REDIS_URL` or `KV_URL`.
3. Deploy again.

Without Redis, playing against bots still works. Only rooms are switched off.

## Change the data

| To change | Edit | Then run |
| --- | --- | --- |
| Pools, purses, squads | `data/IPL_Auction_Game_Metadata_2021-2026.md` | `npm run data` |
| Player ratings | `data/players.txt` | `npm run data` |
| Spelling variants | `data/aliases.txt` | `npm run data` |
| Team logos | `data/logos/*.svg` | `npm run logos` |

## Check it

- `npm test` plays whole auctions and checks every rule.
- `npm run sim` shows prices and game length.
- `npm run difficulty` shows how hard each bot level is.

## Sources

Auction pools, purses and squads come from the Markdown file in `data/`. Real sale results come from Wikipedia's IPL auction lists (CC BY-SA 4.0). Player ratings are our own opinion.

This is a fan-made game. It is not connected to the IPL, the BCCI or any franchise. Team names and logos belong to their owners.
