# Paddle Up

An IPL auction game. Play against bots, or make a room and play with friends.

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
