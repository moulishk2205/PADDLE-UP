# IPL auction game data · 2021–2026

Six historical auction starts and the upcoming IPL 2027 team snapshot. Choose the IPL **season** and a **team code**. The year identifies the playing season. For example, the December 2025 auction loads as `2026`. Every participating franchise draws from the same season pool.

## Season selector

| Season | Auction date | Venue | Teams | Opening squad players | Starting purses combined (₹ cr) | Numbered sets | Players in IPL catalogue | Players in opening pool |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 2021 | 18 Feb 2021 | Chennai | 8 | 139 | 196.60 | 39 | 292 | 291 |
| 2022 | 12–13 Feb 2022 | Bengaluru | 10 | 33 | 561.50 | 62 | 590 | 600 |
| 2023 | 23 Dec 2022 | Kochi | 10 | 163 | 206.50 | 43 | 405 | 405 |
| 2024 | 19 Dec 2023 | Dubai | 10 | 173 | 262.95 | 19 | 333 | 332 |
| 2025 | 24–25 Nov 2024 | Jeddah | 10 | 46 | 641.50 | 79 | 577 | 577 |
| 2026 | 16 Dec 2025 | Abu Dhabi | 10 | 173 | 237.55 | 42 | 369 | 369 |
| 2027 | 16 Dec 2026 (scheduled) | Goa | 10 | 184 | 295.60 | Pending | Pending | Pending |

The catalogue column counts rows in the cited edition of the IPL player book. The opening pool applies the documented withdrawals and late additions. Every published row remains searchable, including withdrawn entries.

## Starting purse by team

Figures in ₹ crore. GT and LSG joined in 2022. The 2027 column uses the 2 December 2026 snapshot.

| Team | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 | 2027 |
|---|---:|---:|---:|---:|---:|---:|---:|
| CSK · Chennai Super Kings | 19.90 | 48.00 | 20.45 | 31.40 | 55.00 | 43.40 | 28.05 |
| DC · Delhi Capitals | 13.40 | 47.50 | 19.45 | 28.95 | 73.00 | 21.80 | 39.50 |
| GT · Gujarat Titans | — | 52.00 | 19.25 | 38.15 | 69.00 | 12.90 | 8.75 |
| KKR · Kolkata Knight Riders | 10.75 | 48.00 | 7.05 | 32.70 | 51.00 | 64.30 | 41.65 |
| LSG · Lucknow Super Giants | — | 59.00 | 23.35 | 13.15 | 69.00 | 22.95 | 47.45 |
| MI · Mumbai Indians | 15.35 | 48.00 | 20.55 | 17.75 | 45.00 | 2.75 | 30.25 |
| PBKS · Punjab Kings | 53.20 | 72.00 | 32.20 | 29.10 | 110.50 | 11.50 | 18.60 |
| RR · Rajasthan Royals | 37.85 | 62.00 | 13.20 | 14.50 | 41.00 | 16.05 | 27.05 |
| RCB · Royal Challengers Bengaluru | 35.40 | 57.00 | 8.75 | 23.25 | 83.00 | 16.40 | 14.15 |
| SRH · Sunrisers Hyderabad | 10.75 | 68.00 | 42.25 | 34.00 | 45.00 | 25.50 | 40.15 |

## How to load a game

The **Data** section contains one fenced JSON object. The following JavaScript reads that block from the Markdown text. It builds an independent starting state for every team in the room. The selected team is a reference to its entry in that room.

~~~javascript
function loadAuction(markdown, season, teamCode) {
  const block = markdown.match(/^```json\r?\n([\s\S]*?)\r?\n```\s*$/m);
  if (!block) throw new Error("Missing IPL dataset");
  const data = JSON.parse(block[1]);
  const year = data.seasons[String(season)];
  if (!year || !Object.hasOwn(year.teams, teamCode)) {
    throw new Error("Team did not participate in this season");
  }
  const teams = structuredClone(year.teams);
  const room = { season: year.season, teams, selectedTeam: teams[teamCode],
                 poolStatus: year.pool_status, sets: null, supplementary: null };
  if (year.sets === null) return room;

  const sets = new Map(year.sets.map(set => [set.set_no, []]));
  const supplementary = year.supplemental_players.map(p => ({ ...p, set_no: null }));
  for (const set of year.sets) {
    for (const player of set.players) {
      if (player.withdrawn_before_auction) continue;
      const number = Object.hasOwn(player, "opening_set_no")
        ? player.opening_set_no : set.set_no;
      const code = Object.hasOwn(player, "opening_set_code")
        ? player.opening_set_code : player.set_code;
      const lot = { ...player, set_no: number, set_code: code };
      if (number === null) supplementary.push(lot);
      else sets.get(number).push(lot);
    }
  }
  room.sets = Array.from(sets, ([set_no, players]) => ({ set_no, players }));
  room.supplementary = supplementary;
  return room;
}

// The returned team has ₹43.40 crore, 16 players and 9 open slots.
const csk = loadAuction(markdownText, 2026, "CSK").selectedTeam;
~~~

For a catalogue-mode replay, load each printed set directly and use `printed_base_price_lakh ?? base_price_lakh`. For an opening-day replay, use the loader above. It places players with an unverified revised set into `supplementary`. Their prices are available for bidding. The app can choose when to introduce that group.

## Field guide

| Field | Meaning |
|---|---|
| `teams[code].purse_lakh` | Available balance before the first bid, in whole Indian lakhs. Divide by 100 to display ₹ crore. |
| `squad` | Players already on the selected team. Each record gives the name, overseas flag and entry route for that auction cycle. GT and LSG use `draft` for their initial 2022 picks. |
| `squad_count`, `overseas_count`, `open_slots`, `open_overseas_slots` | Counts when the auction opens, or at the snapshot date for 2027. Each team can finish with up to 25 players, including up to eight overseas players. |
| `sets[].set_no`, `players[].set_code` | Published batch number and the IPL’s code on that individual row. The array preserves the source order inside each numbered batch. An accelerated auction can call nominees in a different sequence. |
| `id`, `list_no` | Application ID and published list serial. Use the ID to track bids. The two Shashank Singh entries in 2024, for example, have different IDs and state associations. Supplemental IDs are locally assigned and have a null list serial. |
| `country`, `association`, `role`, `category` | Country as listed, Indian state association when published, auction role and capped, uncapped or associate status. Overseas eligibility can be read as `country !== "India"`. |
| `base_price_lakh` | Opening reserve for this edition. A value of 30 is ₹30 lakh. A value of 200 is ₹2 crore. |
| `printed_base_price_lakh`, `printed_category` | Original catalogue values when opening-day information changed them. |
| `opening_set_no`, `opening_set_code` | An amendment to the printed assignment. An absent field uses the printed set. An explicit null means the amended number or code could not be verified. |
| `withdrawn_before_auction` | Present and true for a documented pre-auction withdrawal. Exclude from the game’s available players. |
| `supplemental_players` | Verified late entries who lack a verified IPL set number. The 2022 and 2024 groups contain ten and two players respectively. |
| `rtm_cards`, `rtm_team` | For 2025, each franchise’s opening Right to Match allowance and the team named in the revised player book for eligible lots. |
| `sets: null` | The league has yet to release the shortlist. A team can be previewed, with bidding pending. |

Set codes use M for marquee, BA for batters, AL for all-rounders, WK for wicketkeepers, FA for fast bowlers and SP for spinners. U marks an uncapped set. Batch numbers and individual codes follow the IPL sheet even where the two are internally unusual, including Adil Rashid in 2021 set 5 and Abhimanyu Easwaran in 2026 set 31.

## Edition notes and sources

### IPL 2021

The 11 February purse table incorporates Robin Uthappa moving to CSK and Harshal Patel and Daniel Sams moving to RCB. Mark Wood withdrew after the catalogue was issued.

[IPL auction catalogue](https://www.iplt20.com/cms/files/jot2qw8s50z1/3tHHAvCyjV0LHf4ywUCMJL/17e9f79968f333cebca7e66af5761330/VIVO-IPL-2021-Player-Auction-List.pdf) · [IPL retention squads](https://www.iplt20.com/news/article/ipl-2021-player-retentions-list) · [IPL updated auction purses](https://www.iplt20.com/news/article/vivo-ipl-2021-player-auction-list-announced) · [January trades](https://en.wikipedia.org/wiki/List_of_2021_Indian_Premier_League_personnel_changes) · [Wood withdrawal and revised total](https://www.cricbuzz.com/cricket-news/116280/mark-wood-pulls-out-of-ipl-2021-auction-cricbuzzcom)

### IPL 2022

GT and LSG begin with three pre-auction draft picks each. The original 590-entry book was expanded by ten. Deepak Hooda moved from set 8 to set 3 and his opening price rose to ₹75 lakh after his India debut.

[IPL auction catalogue](https://www.iplt20.com/cms/files/jot2qw8s50z1/5a9Jjr2pOxoxPeqFeF4wZJ/d87c274a1e1e0b7b2c1f691bd1720342/IPL2022PlayerAuction_List_Sets.pdf) · [IPL opening purses and slots](https://www.iplt20.com/news/article/ipl-2022-player-auction-list-announced) · [IPL original eight squads](https://www.iplt20.com/news/article/vivo-ipl-2022-player-retention) · [GT and LSG draft picks](https://indianexpress.com/article/sports/cricket/new-ipl-teams-draft-picks-hardik-kl-rahul-7736026/) · [Ten late registrations](https://www.thedailystar.net/sports/cricket/news/ten-players-added-ipl-auction-register-2960121) · [Supplementary player roles and reserve prices](https://www.insidesport.in/?p=276019) · [Hooda set and price amendment](https://www.onmanorama.com/sports/cricket/2022/02/12/ipl-2022-auction-deepak-hooda-upgraded-to-capped-category.html)

### IPL 2023

Rehan Ahmed is printed as uncapped at ₹40 lakh. After his England debut, contemporaneous auction coverage records an opening price of ₹50 lakh. His published set is retained for reference.

[IPL auction catalogue](https://www.iplt20.com/cms/files/jot2qw8s50z1/i84JgHWTXB1sBKJnnYTJQ/ae2c10e65b6b601f4f065e0aed45deec/TATA_IPL_2023_Player_Auction_List.pdf) · [IPL squads and trades](https://www.iplt20.com/news/article/tata-ipl-2023-player-retentions-list) · [IPL opening purses](https://www.iplt20.com/news/article/tata-ipl-2023-player-auction-list-announced) · [Ahmed revised opening price](https://www.cricbuzz.com/cricket-news/124928/ipl-2023-auction-live-blog)

### IPL 2024

The December purse table includes Hardik Pandya at MI and Cameron Green at RCB. Three withdrawals and two additional entries changed the pool from 333 to 332. Nandre Burger became capped and his opening price rose to ₹50 lakh.

[IPL auction catalogue](https://www.iplt20.com/cms/files/jot2qw8s50z1/4uWL0ZpUcDe51UAfaVq45m/44a89146cc35057b6e4cd1349761a012/IPL_2024_Auction_List_Nov_12.pdf) · [IPL retention squads](https://www.iplt20.com/news/article/ipl-2024-player-retentions-list) · [IPL final purse and slot table](https://www.iplt20.com/news/article/ipl-2024-player-auction-list-announced) · [Pandya and Green transfers](https://www.iplt20.com/news/article/hardik-pandya-and-cameron-green-traded-to-mi-and-rcb) · [Auction-day pool changes](https://www.mykhel.com/cricket/ipl-2024-auction-shoriful-taskin-withdraw-their-names-two-indians-added-252415.html) · [Supplementary player prices](https://economictimes.indiatimes.com/news/sports/ipl-2024-auction-sold-unsold-players-complete-list/articleshow/106154715.cms)

### IPL 2025

The initial announcement listed 574 players. The revised 577-entry IPL book adds Jofra Archer, Saurabh Netravalkar and Hardik Tamore. Archer is printed inside set 6 as list number 575. RTM means Right to Match.

[IPL revised catalogue and RTM eligibility](https://www.iplt20.com/cms/files/jot2qw8s50z1/6E2lO7kLr5D84oVOWK5ObY/528abc7f4c308e5454e22988a2081107/IPL_2025_Auction_List_Nov_19.pdf) · [IPL squads, purses and RTM counts](https://www.iplt20.com/news/article/tata-ipl-2025-player-retentions-list-announced) · [IPL initial shortlist](https://www.iplt20.com/news/article/tata-ipl-2025-player-auction-list-announced) · [Three late catalogue additions](https://www.livemint.com/sports/cricket-news/ipl-2025mega-auction-complete-list-of-577-players-to-go-under-hammer-in-saudi-arabia-saurabh-netravalkar-jofra-archer-11732425097120.html)

### IPL 2026

The initial announcement listed 350 players. The revised IPL book includes 19 further entries with list numbers 351–369. They have been placed under their printed set numbers.

[IPL revised auction catalogue](https://www.iplt20.com/cms/files/jot2qw8s50z1/6I7aEzrceYYpeUVi2qZm3/ce1814c9d6d5b2a8e112f45202804884/TATA-IPL-2026-Auction-List-8.12.25.pdf) · [IPL retained squads, trades and purses](https://www.iplt20.com/news/article/tata-ipl-2026-player-retentions-announced) · [IPL initial shortlist](https://www.iplt20.com/news/article/tata-ipl-2026-player-auction-list-announced) · [Nineteen late entries](https://www.hindustantimes.com/cricket/bccis-last-minute-change-before-ipl-auction-2026-leaves-franchises-crying-unprecedented-19-new-players-added-101765851790273.html/)

### IPL 2027

Snapshot at 2 December 2026. The IPL has announced 1,220 registrations and scheduled the final shortlist and sets for 4 December. The auction dashboard shows MI at ₹30.25 crore. The 18 November retention release showed ₹32.60 crore. The dashboard figure is used here.

[IPL retained squads and initial purses](https://www.iplt20.com/news/article/tata-ipl-2027-player-retentions-announced) · [IPL live purse dashboard](https://www.iplt20.com/auction/2027) · [IPL registration and shortlist timetable](https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction)

## Data

```json
{
  "schema_version": "1.0",
  "as_of": "2026-12-02",
  "currency": "INR",
  "money_unit": "lakh",
  "seasons": {
    "2021": {
      "season": 2021,
      "auction_dates": ["2021-02-18"],
      "venue": "Chennai",
      "auction_type": "mini",
      "pool_status": "published",
      "initial_shortlist_count": 292,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 1990,
          "squad_count": 19,
          "overseas_count": 7,
          "open_slots": 6,
          "open_overseas_slots": 1,
          "squad": [
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"},
            {"name": "Suresh Raina", "overseas": false, "entry": "retained"},
            {"name": "Ambati Rayudu", "overseas": false, "entry": "retained"},
            {"name": "KM Asif", "overseas": false, "entry": "retained"},
            {"name": "Deepak Chahar", "overseas": false, "entry": "retained"},
            {"name": "Dwayne Bravo", "overseas": true, "entry": "retained"},
            {"name": "Faf du Plessis", "overseas": true, "entry": "retained"},
            {"name": "Imran Tahir", "overseas": true, "entry": "retained"},
            {"name": "N Jagadeesan", "overseas": false, "entry": "retained"},
            {"name": "Karn Sharma", "overseas": false, "entry": "retained"},
            {"name": "Lungi Ngidi", "overseas": true, "entry": "retained"},
            {"name": "Mitchell Santner", "overseas": true, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Shardul Thakur", "overseas": false, "entry": "retained"},
            {"name": "Sam Curran", "overseas": true, "entry": "retained"},
            {"name": "Josh Hazlewood", "overseas": true, "entry": "retained"},
            {"name": "R Sai Kishore", "overseas": false, "entry": "retained"},
            {"name": "Robin Uthappa", "overseas": false, "entry": "trade"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 1340,
          "squad_count": 17,
          "overseas_count": 5,
          "open_slots": 8,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Shreyas Iyer", "overseas": false, "entry": "retained"},
            {"name": "Ajinkya Rahane", "overseas": false, "entry": "retained"},
            {"name": "Amit Mishra", "overseas": false, "entry": "retained"},
            {"name": "Avesh Khan", "overseas": false, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "Ishant Sharma", "overseas": false, "entry": "retained"},
            {"name": "Kagiso Rabada", "overseas": true, "entry": "retained"},
            {"name": "Prithvi Shaw", "overseas": false, "entry": "retained"},
            {"name": "R Ashwin", "overseas": false, "entry": "retained"},
            {"name": "Rishabh Pant", "overseas": false, "entry": "retained"},
            {"name": "Shikhar Dhawan", "overseas": false, "entry": "retained"},
            {"name": "Shimron Hetmyer", "overseas": true, "entry": "retained"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "retained"},
            {"name": "Lalit Yadav", "overseas": false, "entry": "retained"},
            {"name": "Anrich Nortje", "overseas": true, "entry": "retained"},
            {"name": "Pravin Dubey", "overseas": false, "entry": "retained"},
            {"name": "Chris Woakes", "overseas": true, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 1075,
          "squad_count": 17,
          "overseas_count": 6,
          "open_slots": 8,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Eoin Morgan", "overseas": true, "entry": "retained"},
            {"name": "Andre Russell", "overseas": true, "entry": "retained"},
            {"name": "Dinesh Karthik", "overseas": false, "entry": "retained"},
            {"name": "Kamlesh Nagarkoti", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "retained"},
            {"name": "Lockie Ferguson", "overseas": true, "entry": "retained"},
            {"name": "Nitish Rana", "overseas": false, "entry": "retained"},
            {"name": "Prasidh Krishna", "overseas": false, "entry": "retained"},
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Sandeep Warrier", "overseas": false, "entry": "retained"},
            {"name": "Shivam Mavi", "overseas": false, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Pat Cummins", "overseas": true, "entry": "retained"},
            {"name": "Rahul Tripathi", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakravarthy", "overseas": false, "entry": "retained"},
            {"name": "Tim Seifert", "overseas": true, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 1535,
          "squad_count": 18,
          "overseas_count": 4,
          "open_slots": 7,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Aditya Tare", "overseas": false, "entry": "retained"},
            {"name": "Anmolpreet Singh", "overseas": false, "entry": "retained"},
            {"name": "Anukul Roy", "overseas": false, "entry": "retained"},
            {"name": "Dhawal Kulkarni", "overseas": false, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "retained"},
            {"name": "Ishan Kishan", "overseas": false, "entry": "retained"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Jayant Yadav", "overseas": false, "entry": "retained"},
            {"name": "Kieron Pollard", "overseas": true, "entry": "retained"},
            {"name": "Krunal Pandya", "overseas": false, "entry": "retained"},
            {"name": "Quinton de Kock", "overseas": true, "entry": "retained"},
            {"name": "Rahul Chahar", "overseas": false, "entry": "retained"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Trent Boult", "overseas": true, "entry": "retained"},
            {"name": "Chris Lynn", "overseas": true, "entry": "retained"},
            {"name": "Saurabh Tiwary", "overseas": false, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 5320,
          "squad_count": 16,
          "overseas_count": 3,
          "open_slots": 9,
          "open_overseas_slots": 5,
          "squad": [
            {"name": "KL Rahul", "overseas": false, "entry": "retained"},
            {"name": "Arshdeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Chris Gayle", "overseas": true, "entry": "retained"},
            {"name": "Darshan Nalkande", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Brar", "overseas": false, "entry": "retained"},
            {"name": "Mandeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Mayank Agarwal", "overseas": false, "entry": "retained"},
            {"name": "Mohd. Shami", "overseas": false, "entry": "retained"},
            {"name": "M Ashwin", "overseas": false, "entry": "retained"},
            {"name": "Nicholas Pooran", "overseas": true, "entry": "retained"},
            {"name": "Sarfaraz Khan", "overseas": false, "entry": "retained"},
            {"name": "Deepak Hooda", "overseas": false, "entry": "retained"},
            {"name": "Ishan Porel", "overseas": false, "entry": "retained"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "retained"},
            {"name": "Chris Jordan", "overseas": true, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 3785,
          "squad_count": 16,
          "overseas_count": 5,
          "open_slots": 9,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Ben Stokes", "overseas": true, "entry": "retained"},
            {"name": "Jofra Archer", "overseas": true, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "Mahipal Lomror", "overseas": false, "entry": "retained"},
            {"name": "Manan Vohra", "overseas": false, "entry": "retained"},
            {"name": "Mayank Markande", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Gopal", "overseas": false, "entry": "retained"},
            {"name": "Jaydev Unadkat", "overseas": false, "entry": "retained"},
            {"name": "Yashasvi Jaiswal", "overseas": false, "entry": "retained"},
            {"name": "Anuj Rawat", "overseas": false, "entry": "retained"},
            {"name": "Kartik Tyagi", "overseas": false, "entry": "retained"},
            {"name": "David Miller", "overseas": true, "entry": "retained"},
            {"name": "Andrew Tye", "overseas": true, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bangalore",
          "purse_lakh": 3540,
          "squad_count": 14,
          "overseas_count": 5,
          "open_slots": 11,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "AB de Villiers", "overseas": true, "entry": "retained"},
            {"name": "Devdutt Padikkal", "overseas": false, "entry": "retained"},
            {"name": "Md. Siraj", "overseas": false, "entry": "retained"},
            {"name": "Navdeep Saini", "overseas": false, "entry": "retained"},
            {"name": "Washington Sundar", "overseas": false, "entry": "retained"},
            {"name": "Yuzvendra Chahal", "overseas": false, "entry": "retained"},
            {"name": "Josh Philippe", "overseas": true, "entry": "retained"},
            {"name": "Pavan Deshpande", "overseas": false, "entry": "retained"},
            {"name": "Shahbaz Ahmed", "overseas": false, "entry": "retained"},
            {"name": "Adam Zampa", "overseas": true, "entry": "retained"},
            {"name": "Kane Richardson", "overseas": true, "entry": "retained"},
            {"name": "Harshal Patel", "overseas": false, "entry": "trade"},
            {"name": "Daniel Sams", "overseas": true, "entry": "trade"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 1075,
          "squad_count": 22,
          "overseas_count": 7,
          "open_slots": 3,
          "open_overseas_slots": 1,
          "squad": [
            {"name": "David Warner", "overseas": true, "entry": "retained"},
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Basil Thampi", "overseas": false, "entry": "retained"},
            {"name": "Bhuvneshwar Kumar", "overseas": false, "entry": "retained"},
            {"name": "Jonny Bairstow", "overseas": true, "entry": "retained"},
            {"name": "Kane Williamson", "overseas": true, "entry": "retained"},
            {"name": "Manish Pandey", "overseas": false, "entry": "retained"},
            {"name": "Mohammad Nabi", "overseas": true, "entry": "retained"},
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Sandeep Sharma", "overseas": false, "entry": "retained"},
            {"name": "Shahbaz Nadeem", "overseas": false, "entry": "retained"},
            {"name": "Shreevats Goswami", "overseas": false, "entry": "retained"},
            {"name": "Siddarth Kaul", "overseas": false, "entry": "retained"},
            {"name": "Khaleel Ahmed", "overseas": false, "entry": "retained"},
            {"name": "T Natarajan", "overseas": false, "entry": "retained"},
            {"name": "Vijay Shankar", "overseas": false, "entry": "retained"},
            {"name": "Wriddhiman Saha", "overseas": false, "entry": "retained"},
            {"name": "Virat Singh", "overseas": false, "entry": "retained"},
            {"name": "Priyam Garg", "overseas": false, "entry": "retained"},
            {"name": "Mitchell Marsh", "overseas": true, "entry": "retained"},
            {"name": "Jason Holder", "overseas": true, "entry": "retained"},
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 292,
      "opening_pool_count": 291,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2021-001", "list_no": 1, "set_code": "BA1", "name": "Aaron Finch", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-002", "list_no": 2, "set_code": "BA1", "name": "Alex Hales", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-003", "list_no": 3, "set_code": "BA1", "name": "Evin Lewis", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-004", "list_no": 4, "set_code": "BA1", "name": "Karun Nair", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-005", "list_no": 5, "set_code": "BA1", "name": "Jason Roy", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-006", "list_no": 6, "set_code": "BA1", "name": "Steve Smith", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-007", "list_no": 7, "set_code": "BA1", "name": "Hanuma Vihari", "country": "India", "association": "ACA", "role": "batter", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2021-008", "list_no": 8, "set_code": "AL1", "name": "Shakib Al Hasan", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-009", "list_no": 9, "set_code": "AL1", "name": "Moeen Ali", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-010", "list_no": 10, "set_code": "AL1", "name": "Shivam Dube", "country": "India", "association": "MCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-011", "list_no": 11, "set_code": "AL1", "name": "Kedar Jadhav", "country": "India", "association": "MACA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-012", "list_no": 12, "set_code": "AL1", "name": "Dawid Malan", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-013", "list_no": 13, "set_code": "AL1", "name": "Glenn Maxwell", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-014", "list_no": 14, "set_code": "AL1", "name": "Chris Morris", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2021-015", "list_no": 15, "set_code": "WK1", "name": "Sam Billings", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-016", "list_no": 16, "set_code": "WK1", "name": "Alex Carey", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-017", "list_no": 17, "set_code": "WK1", "name": "Kusal Perera", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-018", "list_no": 18, "set_code": "WK1", "name": "Glenn Phillips", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2021-019", "list_no": 19, "set_code": "FA1", "name": "Sheldon Cottrell", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-020", "list_no": 20, "set_code": "FA1", "name": "Nathan Coulter-Nile", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-021", "list_no": 21, "set_code": "FA1", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-022", "list_no": 22, "set_code": "FA1", "name": "Mustafizur Rahman", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-023", "list_no": 23, "set_code": "FA1", "name": "Jhye Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-024", "list_no": 24, "set_code": "FA1", "name": "Mark Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200, "withdrawn_before_auction": true},
            {"id": "2021-025", "list_no": 25, "set_code": "FA1", "name": "Umesh Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2021-026", "list_no": 26, "set_code": "SP1", "name": "Qais Ahmad", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-027", "list_no": 27, "set_code": "SP1", "name": "Piyush Chawla", "country": "India", "association": "GUCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-028", "list_no": 28, "set_code": "SP1", "name": "Mujeeb Ur Rahman", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-029", "list_no": 29, "set_code": "SP2", "name": "Adil Rashid", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-030", "list_no": 30, "set_code": "SP1", "name": "Rahul Sharma", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-031", "list_no": 31, "set_code": "SP1", "name": "Harbhajan Singh", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-032", "list_no": 32, "set_code": "SP1", "name": "Ish Sodhi", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2021-033", "list_no": 33, "set_code": "UBA1", "name": "Sachin Baby", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-034", "list_no": 34, "set_code": "UBA1", "name": "Rahul Gahlaut", "country": "India", "association": "SSCB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-035", "list_no": 35, "set_code": "UBA1", "name": "C.Hari Nishaanth", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-036", "list_no": 36, "set_code": "UBA1", "name": "Rajat Patidar", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-037", "list_no": 37, "set_code": "UBA1", "name": "Himanshu Rana", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-038", "list_no": 38, "set_code": "UBA1", "name": "Himmat Singh", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-039", "list_no": 39, "set_code": "UBA1", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2021-040", "list_no": 40, "set_code": "UAL1", "name": "Ayush Badoni", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-041", "list_no": 41, "set_code": "UAL1", "name": "K Gowtham", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-042", "list_no": 42, "set_code": "UAL1", "name": "Venkatesh Iyer", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-043", "list_no": 43, "set_code": "UAL1", "name": "Shahrukh Khan", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-044", "list_no": 44, "set_code": "UAL1", "name": "Ripal Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-045", "list_no": 45, "set_code": "UAL1", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-046", "list_no": 46, "set_code": "UAL1", "name": "Vivek Singh", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2021-047", "list_no": 47, "set_code": "UWK1", "name": "Mohammed Azharuddeen", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-048", "list_no": 48, "set_code": "UWK1", "name": "Avi Barot", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-049", "list_no": 49, "set_code": "UWK1", "name": "Kedar Devdhar", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-050", "list_no": 50, "set_code": "UWK1", "name": "Sheldon Jackson", "country": "India", "association": "CAP", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-051", "list_no": 51, "set_code": "UWK1", "name": "Vishnu Vinod", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2021-052", "list_no": 52, "set_code": "UFA1", "name": "Tushar Deshpande", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-053", "list_no": 53, "set_code": "UFA1", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2021-054", "list_no": 54, "set_code": "UFA1", "name": "Lukman Hussain Meriwala", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-055", "list_no": 55, "set_code": "UFA1", "name": "Ankit Singh Rajpoot", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2021-056", "list_no": 56, "set_code": "UFA1", "name": "Chetan Sakariya", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-057", "list_no": 57, "set_code": "UFA1", "name": "Kuldeep Sen", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-058", "list_no": 58, "set_code": "UFA1", "name": "Mujtaba Yousuf", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2021-059", "list_no": 59, "set_code": "USP1", "name": "Tejas Baroka", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-060", "list_no": 60, "set_code": "USP1", "name": "K.C Cariappa", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-061", "list_no": 61, "set_code": "USP1", "name": "Sandeep Lamichhane", "country": "Nepal", "role": "bowler", "category": "associate", "base_price_lakh": 40},
            {"id": "2021-062", "list_no": 62, "set_code": "USP1", "name": "M Siddharth", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-063", "list_no": 63, "set_code": "USP1", "name": "Karanveer Singh", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-064", "list_no": 64, "set_code": "USP1", "name": "Jagadeesha Suchith", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-065", "list_no": 65, "set_code": "USP1", "name": "Midhun Sudhesan", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2021-066", "list_no": 66, "set_code": "BA2", "name": "Corey Anderson", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-067", "list_no": 67, "set_code": "BA2", "name": "Darren Bravo", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-068", "list_no": 68, "set_code": "BA2", "name": "Devon Conway", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-069", "list_no": 69, "set_code": "BA2", "name": "Martin Guptill", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-070", "list_no": 70, "set_code": "BA2", "name": "Shaun Marsh", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-071", "list_no": 71, "set_code": "BA2", "name": "Rovman Powell", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-072", "list_no": 72, "set_code": "BA2", "name": "Cheteshwar Pujara", "country": "India", "association": "SCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-073", "list_no": 73, "set_code": "BA2", "name": "Rassie Van Der Dussen", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2021-074", "list_no": 74, "set_code": "AL2", "name": "Tom Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-075", "list_no": 75, "set_code": "AL2", "name": "Ben Cutting", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-076", "list_no": 76, "set_code": "AL2", "name": "Moises Henriques", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-077", "list_no": 77, "set_code": "AL2", "name": "Kyle Jamieson", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-078", "list_no": 78, "set_code": "AL2", "name": "Marnus Labuschagne", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-079", "list_no": 79, "set_code": "AL2", "name": "Pawan Negi", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-080", "list_no": 80, "set_code": "AL2", "name": "Gurkeerat Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2021-081", "list_no": 81, "set_code": "FA2", "name": "Varun Aaron", "country": "India", "association": "JSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-082", "list_no": 82, "set_code": "FA2", "name": "Jason Behrendorff", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-083", "list_no": 83, "set_code": "FA2", "name": "Mitchell McClenaghan", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-084", "list_no": 84, "set_code": "FA2", "name": "Naveen Ul Haq", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-085", "list_no": 85, "set_code": "FA2", "name": "Mohit Sharma", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-086", "list_no": 86, "set_code": "FA2", "name": "Billy Stanlake", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2021-087", "list_no": 87, "set_code": "FA2", "name": "Oshane Thomas", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2021-088", "list_no": 88, "set_code": "UBA2", "name": "Finn Allen", "country": "New Zealand", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-089", "list_no": 89, "set_code": "UBA2", "name": "Harpreet Bhatia", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-090", "list_no": 90, "set_code": "UBA2", "name": "Shivam Chauhan", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-091", "list_no": 91, "set_code": "UBA2", "name": "Naushad Shaikh", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-092", "list_no": 92, "set_code": "UBA2", "name": "Pratham Singh", "country": "India", "association": "RSPB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-093", "list_no": 93, "set_code": "UBA2", "name": "Apoorv Wankhade", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2021-094", "list_no": 94, "set_code": "UAL2", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-095", "list_no": 95, "set_code": "UAL2", "name": "Prayas Barman", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-096", "list_no": 96, "set_code": "UAL2", "name": "Rojith Ganesh", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-097", "list_no": 97, "set_code": "UAL2", "name": "Sumit Kumar", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-098", "list_no": 98, "set_code": "UAL2", "name": "Akshdeep Nath", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-099", "list_no": 99, "set_code": "UAL2", "name": "Pradeep Sangwan", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-100", "list_no": 100, "set_code": "UAL2", "name": "Jalaj Saxena", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2021-101", "list_no": 101, "set_code": "UAL2", "name": "Karan Sharma", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-102", "list_no": 102, "set_code": "UAL2", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-103", "list_no": 103, "set_code": "UAL2", "name": "R. Sonu Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2021-104", "list_no": 104, "set_code": "UWK2", "name": "Dhruv Jurel", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-105", "list_no": 105, "set_code": "UWK2", "name": "Arun Karthick", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-106", "list_no": 106, "set_code": "UWK2", "name": "Nikhil Naik", "country": "India", "association": "MACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-107", "list_no": 107, "set_code": "UWK2", "name": "Smit Patel", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-108", "list_no": 108, "set_code": "UWK2", "name": "K.L Shrijith", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2021-109", "list_no": 109, "set_code": "UFA2", "name": "Wesley Agar", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-110", "list_no": 110, "set_code": "UFA2", "name": "Vaibhav Arora", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-111", "list_no": 111, "set_code": "UFA2", "name": "Akash Deep", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-112", "list_no": 112, "set_code": "UFA2", "name": "Ben Dwarshuis", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2021-113", "list_no": 113, "set_code": "UFA2", "name": "Ali Khan", "country": "USA", "role": "bowler", "category": "associate", "base_price_lakh": 40},
            {"id": "2021-114", "list_no": 114, "set_code": "UFA2", "name": "Kulwant Khejroliya", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-115", "list_no": 115, "set_code": "UFA2", "name": "Arzan Nagwaswalla", "country": "India", "association": "GUCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-116", "list_no": 116, "set_code": "UFA2", "name": "G Periyasamy", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-117", "list_no": 117, "set_code": "UFA2", "name": "Akash Singh", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-118", "list_no": 118, "set_code": "UFA2", "name": "Prithviraj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2021-119", "list_no": 119, "set_code": "USP2", "name": "Noor Ahmad Lakanwal", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-120", "list_no": 120, "set_code": "USP2", "name": "Karthik Meiyappan", "country": "UAE", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2021-121", "list_no": 121, "set_code": "USP2", "name": "Prince Balwant Rai", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-122", "list_no": 122, "set_code": "USP2", "name": "Pardeep Sahu", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-123", "list_no": 123, "set_code": "USP2", "name": "Sagar Udeshi", "country": "India", "association": "CAP", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-124", "list_no": 124, "set_code": "USP2", "name": "Kushaal Wadhwani", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-125", "list_no": 125, "set_code": "USP2", "name": "Akshay Wakhare", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2021-126", "list_no": 126, "set_code": "AL3", "name": "Fabian Allen", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-127", "list_no": 127, "set_code": "AL3", "name": "Daniel Christian", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-128", "list_no": 128, "set_code": "AL3", "name": "Colin De Grandhomme", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-129", "list_no": 129, "set_code": "AL3", "name": "Liam Livingstone", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-130", "list_no": 130, "set_code": "AL3", "name": "Thisara Perera", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-131", "list_no": 131, "set_code": "AL3", "name": "Mohammad Shaifuddin", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-132", "list_no": 132, "set_code": "AL3", "name": "David Willey", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 20,
          "players": [
            {"id": "2021-133", "list_no": 133, "set_code": "WK2", "name": "Ben Duckett", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-134", "list_no": 134, "set_code": "WK2", "name": "Rahmanullah Gurbaz", "country": "Afghanistan", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-135", "list_no": 135, "set_code": "WK2", "name": "Ben Mcdermott", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-136", "list_no": 136, "set_code": "WK2", "name": "Matthew Wade", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 21,
          "players": [
            {"id": "2021-137", "list_no": 137, "set_code": "FA3", "name": "Sean Abbott", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-138", "list_no": 138, "set_code": "FA3", "name": "Matt Henry", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-139", "list_no": 139, "set_code": "FA3", "name": "Chemar Holder", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-140", "list_no": 140, "set_code": "FA3", "name": "Alzarri Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-141", "list_no": 141, "set_code": "FA3", "name": "Obed Mccoy", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-142", "list_no": 142, "set_code": "FA3", "name": "Liam Plunkett", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2021-143", "list_no": 143, "set_code": "FA3", "name": "Tim Southee", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 22,
          "players": [
            {"id": "2021-144", "list_no": 144, "set_code": "UBA3", "name": "Rajesh Bishnoi", "country": "India", "association": "RCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-145", "list_no": 145, "set_code": "UBA3", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-146", "list_no": 146, "set_code": "UBA3", "name": "Rohan Kadam", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-147", "list_no": 147, "set_code": "UBA3", "name": "Amandeep Khare", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-148", "list_no": 148, "set_code": "UBA3", "name": "Siddhesh Lad", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-149", "list_no": 149, "set_code": "UBA3", "name": "Mohammed Taha", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 23,
          "players": [
            {"id": "2021-150", "list_no": 150, "set_code": "UAL3", "name": "Tajinder Dhillon", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-151", "list_no": 151, "set_code": "UAL3", "name": "Pankaj Jaswal", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-152", "list_no": 152, "set_code": "UAL3", "name": "Khrievitso Kense", "country": "India", "association": "NCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-153", "list_no": 153, "set_code": "UAL3", "name": "Prerak Mankad", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-154", "list_no": 154, "set_code": "UAL3", "name": "Shams Mulani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-155", "list_no": 155, "set_code": "UAL3", "name": "Ansh Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-156", "list_no": 156, "set_code": "UAL3", "name": "Suyash Prabhudessai", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-157", "list_no": 157, "set_code": "UAL3", "name": "Parth Sahani", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-158", "list_no": 158, "set_code": "UAL3", "name": "Ankit Sharma", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-159", "list_no": 159, "set_code": "UAL3", "name": "Dhruv Shorey", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 24,
          "players": [
            {"id": "2021-160", "list_no": 160, "set_code": "UWK3", "name": "K.S Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-161", "list_no": 161, "set_code": "UWK3", "name": "Josh Inglis", "country": "Australia", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-162", "list_no": 162, "set_code": "UWK3", "name": "Aryan Juyal", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-163", "list_no": 163, "set_code": "UWK3", "name": "Sadiq Kirmani", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-164", "list_no": 164, "set_code": "UWK3", "name": "Rohit Sharma", "country": "India", "association": "HCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-165", "list_no": 165, "set_code": "UWK3", "name": "Sandeep Kumar Tomar", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 25,
          "players": [
            {"id": "2021-166", "list_no": 166, "set_code": "UFA3", "name": "Stephen Cheepurupalli", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-167", "list_no": 167, "set_code": "UFA3", "name": "Aniket Choudhary", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-168", "list_no": 168, "set_code": "UFA3", "name": "Mukesh Choudhary", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-169", "list_no": 169, "set_code": "UFA3", "name": "Nathan Ellis", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-170", "list_no": 170, "set_code": "UFA3", "name": "Sayan Ghosh", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-171", "list_no": 171, "set_code": "UFA3", "name": "Ronit More", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-172", "list_no": 172, "set_code": "UFA3", "name": "M Nidheesh", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-173", "list_no": 173, "set_code": "UFA3", "name": "M. Harisankar Reddy", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-174", "list_no": 174, "set_code": "UFA3", "name": "Simarjeet Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-175", "list_no": 175, "set_code": "UFA3", "name": "Kuldip Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 26,
          "players": [
            {"id": "2021-176", "list_no": 176, "set_code": "USP3", "name": "Zeeshan Ansari", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-177", "list_no": 177, "set_code": "USP3", "name": "Nayan Doshi", "country": "England", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-178", "list_no": 178, "set_code": "USP3", "name": "Jon Russ Jaggesar", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-179", "list_no": 179, "set_code": "USP3", "name": "Kevin Koththigoda", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-180", "list_no": 180, "set_code": "USP3", "name": "Tanveer Sangha", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-181", "list_no": 181, "set_code": "USP3", "name": "Maheesh Theekshan", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-182", "list_no": 182, "set_code": "USP3", "name": "Vijayakanth Viyaskanth", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 27,
          "players": [
            {"id": "2021-183", "list_no": 183, "set_code": "AL4", "name": "Lewis Gregory", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-184", "list_no": 184, "set_code": "AL4", "name": "Wanindu Hasaranga", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-185", "list_no": 185, "set_code": "AL4", "name": "Karim Janat", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-186", "list_no": 186, "set_code": "AL4", "name": "Scott Kuggeleijn", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-187", "list_no": 187, "set_code": "AL4", "name": "James Neesham", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-188", "list_no": 188, "set_code": "AL4", "name": "Wayne Parnell", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-189", "list_no": 189, "set_code": "AL4", "name": "Keemo Paul", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 28,
          "players": [
            {"id": "2021-190", "list_no": 190, "set_code": "FA4", "name": "Dushmanta Chameera", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-191", "list_no": 191, "set_code": "FA4", "name": "Fidel Edwards", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-192", "list_no": 192, "set_code": "FA4", "name": "Beuran Hendricks", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-193", "list_no": 193, "set_code": "FA4", "name": "Abhimanyu Mithun", "country": "India", "association": "KSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-194", "list_no": 194, "set_code": "FA4", "name": "Reece Topley", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-195", "list_no": 195, "set_code": "FA4", "name": "Hardus Viljoen", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-196", "list_no": 196, "set_code": "FA4", "name": "Neil Wagner", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 29,
          "players": [
            {"id": "2021-197", "list_no": 197, "set_code": "UBA4", "name": "Max Bryant", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-198", "list_no": 198, "set_code": "UBA4", "name": "Arman Jaffer", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-199", "list_no": 199, "set_code": "UBA4", "name": "Saahil Jain", "country": "India", "association": "ASCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-200", "list_no": 200, "set_code": "UBA4", "name": "Subhranshu Senapati", "country": "India", "association": "OCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-201", "list_no": 201, "set_code": "UBA4", "name": "Ravi Thakur", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-202", "list_no": 202, "set_code": "UBA4", "name": "Jake Weatherald", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 30,
          "players": [
            {"id": "2021-203", "list_no": 203, "set_code": "UAL4", "name": "Shubham Agrawal", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-204", "list_no": 204, "set_code": "UAL4", "name": "Rajjakuddin Ahmed", "country": "India", "association": "ASCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-205", "list_no": 205, "set_code": "UAL4", "name": "Baba Aparajith", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-206", "list_no": 206, "set_code": "UAL4", "name": "George Garton", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-207", "list_no": 207, "set_code": "UAL4", "name": "Chris Green", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2021-208", "list_no": 208, "set_code": "UAL4", "name": "Kartik Kakade", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-209", "list_no": 209, "set_code": "UAL4", "name": "Shoaib Khan", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-210", "list_no": 210, "set_code": "UAL4", "name": "Dhruv Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-211", "list_no": 211, "set_code": "UAL4", "name": "Latest Kumar Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-212", "list_no": 212, "set_code": "UAL4", "name": "Arjun Tendulkar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 31,
          "players": [
            {"id": "2021-213", "list_no": 213, "set_code": "UFA4", "name": "Varun Choudhary", "country": "India", "association": "SSCB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-214", "list_no": 214, "set_code": "UFA4", "name": "Prathamesh Dake", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-215", "list_no": 215, "set_code": "UFA4", "name": "Baltej Dhanda", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-216", "list_no": 216, "set_code": "UFA4", "name": "Brendan Doggett", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2021-217", "list_no": 217, "set_code": "UFA4", "name": "Saurabh Dubey", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-218", "list_no": 218, "set_code": "UFA4", "name": "Fazalhaq Farooqi", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2021-219", "list_no": 219, "set_code": "UFA4", "name": "Matt Kelly", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-220", "list_no": 220, "set_code": "UFA4", "name": "Chama Milind", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-221", "list_no": 221, "set_code": "UFA4", "name": "Jayden Seales", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-222", "list_no": 222, "set_code": "UFA4", "name": "Mark Steketee", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2021-223", "list_no": 223, "set_code": "UFA4", "name": "Tanveer Ul Haq", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 32,
          "players": [
            {"id": "2021-224", "list_no": 224, "set_code": "AL5", "name": "Carlos Brathwaite", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-225", "list_no": 225, "set_code": "AL5", "name": "Rishi Dhawan", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-226", "list_no": 226, "set_code": "AL5", "name": "Mohammad Mahmud Ullah", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-227", "list_no": 227, "set_code": "AL5", "name": "Andile Phehlukwayo", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-228", "list_no": 228, "set_code": "AL5", "name": "Sherfane Rutherford", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-229", "list_no": 229, "set_code": "AL5", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-230", "list_no": 230, "set_code": "AL5", "name": "Isuru Udana", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 33,
          "players": [
            {"id": "2021-231", "list_no": 231, "set_code": "FA5", "name": "Jacob Duffy", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-232", "list_no": 232, "set_code": "FA5", "name": "Daryn Dupavillon", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-233", "list_no": 233, "set_code": "FA5", "name": "Shannon Gabriel", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-234", "list_no": 234, "set_code": "FA5", "name": "Morne Morkel", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2021-235", "list_no": 235, "set_code": "FA5", "name": "Joel Paris", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-236", "list_no": 236, "set_code": "FA5", "name": "Blair Tickner", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 34,
          "players": [
            {"id": "2021-237", "list_no": 237, "set_code": "UAL5", "name": "Subodh Bhati", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-238", "list_no": 238, "set_code": "UAL5", "name": "Jay Bista", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-239", "list_no": 239, "set_code": "UAL5", "name": "Aamir Gani", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-240", "list_no": 240, "set_code": "UAL5", "name": "Karanveer Kaushal", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-241", "list_no": 241, "set_code": "UAL5", "name": "Anustup Majumdar", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-242", "list_no": 242, "set_code": "UAL5", "name": "Dikshanshu Negi", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-243", "list_no": 243, "set_code": "UAL5", "name": "Kshitiz Sharma", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-244", "list_no": 244, "set_code": "UAL5", "name": "Shubham Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-245", "list_no": 245, "set_code": "UAL5", "name": "Shashank Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-246", "list_no": 246, "set_code": "UAL5", "name": "Milind Tandon", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 35,
          "players": [
            {"id": "2021-247", "list_no": 247, "set_code": "AL6", "name": "Ravi Bopara", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-248", "list_no": 248, "set_code": "AL6", "name": "George Linde", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-249", "list_no": 249, "set_code": "AL6", "name": "Kyle Mayers", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-250", "list_no": 250, "set_code": "AL6", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-251", "list_no": 251, "set_code": "AL6", "name": "Colin Munro", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-252", "list_no": 252, "set_code": "AL6", "name": "Dwaine Pretorius", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-253", "list_no": 253, "set_code": "AL6", "name": "Romario Shepherd", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 36,
          "players": [
            {"id": "2021-254", "list_no": 254, "set_code": "UAL6", "name": "Sandeep Bavanaka", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-255", "list_no": 255, "set_code": "UAL6", "name": "Chaitanya Bishnoi", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-256", "list_no": 256, "set_code": "UAL6", "name": "Arun Chaprana", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-257", "list_no": 257, "set_code": "UAL6", "name": "Yudhvir Charak", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-258", "list_no": 258, "set_code": "UAL6", "name": "Ajay Dev Goud", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-259", "list_no": 259, "set_code": "UAL6", "name": "Umran Malik", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-260", "list_no": 260, "set_code": "UAL6", "name": "Ravi Teja Telukupalli", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-261", "list_no": 261, "set_code": "UAL6", "name": "Tanay Thyagarajan", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-262", "list_no": 262, "set_code": "UAL6", "name": "N.Tilak Varma", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-263", "list_no": 263, "set_code": "UAL6", "name": "K.Bhagath Varma", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 37,
          "players": [
            {"id": "2021-264", "list_no": 264, "set_code": "AL7", "name": "Stuart Binny", "country": "India", "association": "NCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-265", "list_no": 265, "set_code": "AL7", "name": "Hilton Cartwright", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-266", "list_no": 266, "set_code": "AL7", "name": "James Faulkner", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2021-267", "list_no": 267, "set_code": "AL7", "name": "Akeal Hosein", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-268", "list_no": 268, "set_code": "AL7", "name": "Parvez Rasool", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-269", "list_no": 269, "set_code": "AL7", "name": "David Wiese", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2021-270", "list_no": 270, "set_code": "AL7", "name": "Jack Wildermuth", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 38,
          "players": [
            {"id": "2021-271", "list_no": 271, "set_code": "UAL7", "name": "Arshdeep Brar", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-272", "list_no": 272, "set_code": "UAL7", "name": "Digvijay Deshmukh", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-273", "list_no": 273, "set_code": "UAL7", "name": "Aakarshit Gomel", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-274", "list_no": 274, "set_code": "UAL7", "name": "Arjit Gupta", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-275", "list_no": 275, "set_code": "UAL7", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-276", "list_no": 276, "set_code": "UAL7", "name": "Anirudha Joshi", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-277", "list_no": 277, "set_code": "UAL7", "name": "Azim Kazi", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-278", "list_no": 278, "set_code": "UAL7", "name": "Rahul Singh", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-279", "list_no": 279, "set_code": "UAL7", "name": "Ajay T", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-280", "list_no": 280, "set_code": "UAL7", "name": "Harsh Tyagi", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 39,
          "players": [
            {"id": "2021-281", "list_no": 281, "set_code": "UAL8", "name": "Nachiket Bhute", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-282", "list_no": 282, "set_code": "UAL8", "name": "Josh Clarkson", "country": "New Zealand", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-283", "list_no": 283, "set_code": "UAL8", "name": "Gerald Coetzee", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-284", "list_no": 284, "set_code": "UAL8", "name": "Tim David", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-285", "list_no": 285, "set_code": "UAL8", "name": "Deeparaj Gaonkar", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-286", "list_no": 286, "set_code": "UAL8", "name": "Aaron Hardie", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-287", "list_no": 287, "set_code": "UAL8", "name": "Marco Jansen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-288", "list_no": 288, "set_code": "UAL8", "name": "Nathan McAndrew", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-289", "list_no": 289, "set_code": "UAL8", "name": "M Mohammed", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-290", "list_no": 290, "set_code": "UAL8", "name": "Govinda Poddar", "country": "India", "association": "OCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-291", "list_no": 291, "set_code": "UAL8", "name": "Pratyush Singh", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2021-292", "list_no": 292, "set_code": "UAL8", "name": "Jacques Snyman", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        }
      ],
      "supplemental_players": [],
      "source_note": "The 11 February purse table incorporates Robin Uthappa moving to CSK and Harshal Patel and Daniel Sams moving to RCB. Mark Wood withdrew after the catalogue was issued.",
      "sources": [
        {"title": "IPL auction catalogue", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/3tHHAvCyjV0LHf4ywUCMJL/17e9f79968f333cebca7e66af5761330/VIVO-IPL-2021-Player-Auction-List.pdf"},
        {"title": "IPL retention squads", "url": "https://www.iplt20.com/news/article/ipl-2021-player-retentions-list"},
        {"title": "IPL updated auction purses", "url": "https://www.iplt20.com/news/article/vivo-ipl-2021-player-auction-list-announced"},
        {"title": "January trades", "url": "https://en.wikipedia.org/wiki/List_of_2021_Indian_Premier_League_personnel_changes"},
        {"title": "Wood withdrawal and revised total", "url": "https://www.cricbuzz.com/cricket-news/116280/mark-wood-pulls-out-of-ipl-2021-auction-cricbuzzcom"}
      ]
    },
    "2022": {
      "season": 2022,
      "auction_dates": ["2022-02-12", "2022-02-13"],
      "venue": "Bengaluru",
      "auction_type": "mega",
      "pool_status": "published",
      "initial_shortlist_count": 590,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 4800,
          "squad_count": 4,
          "overseas_count": 1,
          "open_slots": 21,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"},
            {"name": "Moeen Ali", "overseas": true, "entry": "retained"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 4750,
          "squad_count": 4,
          "overseas_count": 1,
          "open_slots": 21,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Rishabh Pant", "overseas": false, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "Prithvi Shaw", "overseas": false, "entry": "retained"},
            {"name": "Anrich Nortje", "overseas": true, "entry": "retained"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 5200,
          "squad_count": 3,
          "overseas_count": 1,
          "open_slots": 22,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Hardik Pandya", "overseas": false, "entry": "draft"},
            {"name": "Rashid Khan", "overseas": true, "entry": "draft"},
            {"name": "Shubman Gill", "overseas": false, "entry": "draft"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 4800,
          "squad_count": 4,
          "overseas_count": 2,
          "open_slots": 21,
          "open_overseas_slots": 6,
          "squad": [
            {"name": "Andre Russell", "overseas": true, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"},
            {"name": "Venkatesh Iyer", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 5900,
          "squad_count": 3,
          "overseas_count": 1,
          "open_slots": 22,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "KL Rahul", "overseas": false, "entry": "draft"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "draft"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "draft"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 4800,
          "squad_count": 4,
          "overseas_count": 1,
          "open_slots": 21,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Kieron Pollard", "overseas": true, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 7200,
          "squad_count": 2,
          "overseas_count": 0,
          "open_slots": 23,
          "open_overseas_slots": 8,
          "squad": [
            {"name": "Mayank Agarwal", "overseas": false, "entry": "retained"},
            {"name": "Arshdeep Singh", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 6200,
          "squad_count": 3,
          "overseas_count": 1,
          "open_slots": 22,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "Yashasvi Jaiswal", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bangalore",
          "purse_lakh": 5700,
          "squad_count": 3,
          "overseas_count": 1,
          "open_slots": 22,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Glenn Maxwell", "overseas": true, "entry": "retained"},
            {"name": "Mohammed Siraj", "overseas": false, "entry": "retained"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 6800,
          "squad_count": 3,
          "overseas_count": 1,
          "open_slots": 22,
          "open_overseas_slots": 7,
          "squad": [
            {"name": "Kane Williamson", "overseas": true, "entry": "retained"},
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"},
            {"name": "Umran Malik", "overseas": false, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 590,
      "opening_pool_count": 600,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2022-001", "list_no": 1, "set_code": "M", "name": "R. Ashwin", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-002", "list_no": 2, "set_code": "M", "name": "Trent Boult", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-003", "list_no": 3, "set_code": "M", "name": "Pat Cummins", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-004", "list_no": 4, "set_code": "M", "name": "Quinton De Kock", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-005", "list_no": 5, "set_code": "M", "name": "Shikhar Dhawan", "country": "India", "association": "DDCA", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-006", "list_no": 6, "set_code": "M", "name": "Faf Du Plessis", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-007", "list_no": 7, "set_code": "M", "name": "Shreyas Iyer", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-008", "list_no": 8, "set_code": "M", "name": "Kagiso Rabada", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-009", "list_no": 9, "set_code": "M", "name": "Mohammad Shami", "country": "India", "association": "CAB", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-010", "list_no": 10, "set_code": "M", "name": "David Warner", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2022-011", "list_no": 11, "set_code": "BA1", "name": "Shimron Hetmyer", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-012", "list_no": 12, "set_code": "BA1", "name": "David Miller", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-013", "list_no": 13, "set_code": "BA1", "name": "Devdutt Padikkal", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-014", "list_no": 14, "set_code": "BA1", "name": "Manish Pandey", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-015", "list_no": 15, "set_code": "BA1", "name": "Suresh Raina", "country": "India", "association": "UPCA", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-016", "list_no": 16, "set_code": "BA1", "name": "Jason Roy", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-017", "list_no": 17, "set_code": "BA1", "name": "Steve Smith", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-018", "list_no": 18, "set_code": "BA1", "name": "Robin Uthappa", "country": "India", "association": "KCA", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2022-019", "list_no": 19, "set_code": "AL1", "name": "Shakib Al Hasan", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-020", "list_no": 20, "set_code": "AL1", "name": "Dwayne Bravo", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-021", "list_no": 21, "set_code": "AL1", "name": "Wanindu Hasaranga", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-022", "list_no": 22, "set_code": "AL1", "name": "Jason Holder", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-023", "list_no": 23, "set_code": "AL1", "name": "Mitchell Marsh", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-024", "list_no": 24, "set_code": "AL1", "name": "Mohammad Nabi", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-025", "list_no": 25, "set_code": "AL1", "name": "Krunal Pandya", "country": "India", "association": "BCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-026", "list_no": 26, "set_code": "AL1", "name": "Harshal Patel", "country": "India", "association": "HCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-027", "list_no": 27, "set_code": "AL1", "name": "Nitish Rana", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-028", "list_no": 28, "set_code": "AL1", "name": "Washington Sundar", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2022-029", "list_no": 29, "set_code": "WK1", "name": "Jonny Bairstow", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-030", "list_no": 30, "set_code": "WK1", "name": "Sam Billings", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-031", "list_no": 31, "set_code": "WK1", "name": "Dinesh Karthik", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-032", "list_no": 32, "set_code": "WK1", "name": "Ishan Kishan", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-033", "list_no": 33, "set_code": "WK1", "name": "Nicholas Pooran", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-034", "list_no": 34, "set_code": "WK1", "name": "Ambati Rayudu", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-035", "list_no": 35, "set_code": "WK1", "name": "Wriddhiman Saha", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-036", "list_no": 36, "set_code": "WK1", "name": "Matthew Wade", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2022-037", "list_no": 37, "set_code": "FA1", "name": "Deepak Chahar", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-038", "list_no": 38, "set_code": "FA1", "name": "Lockie Ferguson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-039", "list_no": 39, "set_code": "FA1", "name": "Josh Hazlewood", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-040", "list_no": 40, "set_code": "FA1", "name": "Prasidh Krishna", "country": "India", "association": "KSCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-041", "list_no": 41, "set_code": "FA1", "name": "Bhuvneshwar Kumar", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-042", "list_no": 42, "set_code": "FA1", "name": "T. Natarajan", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-043", "list_no": 43, "set_code": "FA1", "name": "Mustafizur Rahman", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-044", "list_no": 44, "set_code": "FA1", "name": "Shardul Thakur", "country": "India", "association": "MCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-045", "list_no": 45, "set_code": "FA1", "name": "Mark Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-046", "list_no": 46, "set_code": "FA1", "name": "Umesh Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2022-047", "list_no": 47, "set_code": "SP1", "name": "Yuzvendra Chahal", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-048", "list_no": 48, "set_code": "SP1", "name": "Rahul Chahar", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-049", "list_no": 49, "set_code": "SP1", "name": "Amit Mishra", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-050", "list_no": 50, "set_code": "SP1", "name": "Adil Rashid", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-051", "list_no": 51, "set_code": "SP1", "name": "Imran Tahir", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-052", "list_no": 52, "set_code": "SP1", "name": "Kuldeep Yadav", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-053", "list_no": 53, "set_code": "SP1", "name": "Mujeeb Zadran", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-054", "list_no": 54, "set_code": "SP1", "name": "Adam Zampa", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2022-055", "list_no": 55, "set_code": "UBA1", "name": "Dewald Brevis", "country": "South Africa", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-056", "list_no": 56, "set_code": "UBA1", "name": "Priyam Garg", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-057", "list_no": 57, "set_code": "UBA1", "name": "Ashwin Hebbar", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-058", "list_no": 58, "set_code": "UBA1", "name": "C.Hari Nishaanth", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-059", "list_no": 59, "set_code": "UBA1", "name": "Rajat Patidar", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-060", "list_no": 60, "set_code": "UBA1", "name": "Abhinav Sadarangani", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-061", "list_no": 61, "set_code": "UBA1", "name": "Anmolpreet Singh", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-062", "list_no": 62, "set_code": "UBA1", "name": "Rahul Tripathi", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 40}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2022-063", "list_no": 63, "set_code": "UAL1", "name": "Shahbaz Ahamad", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-064", "list_no": 64, "set_code": "UAL1", "name": "Harpreet Brar", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-065", "list_no": 65, "set_code": "UAL1", "name": "Deepak Hooda", "country": "India", "association": "RCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75, "printed_base_price_lakh": 40, "printed_category": "uncapped", "opening_set_no": 3, "opening_set_code": "AL1"},
            {"id": "2022-066", "list_no": 66, "set_code": "UAL1", "name": "Sarfaraz Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-067", "list_no": 67, "set_code": "UAL1", "name": "Shahrukh Khan", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-068", "list_no": 68, "set_code": "UAL1", "name": "Shivam Mavi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-069", "list_no": 69, "set_code": "UAL1", "name": "Kamlesh Nagarkoti", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-070", "list_no": 70, "set_code": "UAL1", "name": "Riyan Parag", "country": "India", "association": "ASCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-071", "list_no": 71, "set_code": "UAL1", "name": "Abhishek Sharma", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-072", "list_no": 72, "set_code": "UAL1", "name": "Rahul Tewatia", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2022-073", "list_no": 73, "set_code": "UWK1", "name": "Mohammed Azharuddeen", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-074", "list_no": 74, "set_code": "UWK1", "name": "K.S. Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-075", "list_no": 75, "set_code": "UWK1", "name": "Sheldon Jackson", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-076", "list_no": 76, "set_code": "UWK1", "name": "N. Jagadeesan", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-077", "list_no": 77, "set_code": "UWK1", "name": "Anuj Rawat", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-078", "list_no": 78, "set_code": "UWK1", "name": "Jitesh Sharma", "country": "India", "association": "VCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-079", "list_no": 79, "set_code": "UWK1", "name": "Prabhsimran Singh", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-080", "list_no": 80, "set_code": "UWK1", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-081", "list_no": 81, "set_code": "UWK1", "name": "Vishnu Vinod", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2022-082", "list_no": 82, "set_code": "UFA1", "name": "K.M. Asif", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-083", "list_no": 83, "set_code": "UFA1", "name": "Akash Deep", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-084", "list_no": 84, "set_code": "UFA1", "name": "Tushar Deshpande", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-085", "list_no": 85, "set_code": "UFA1", "name": "Avesh Khan", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-086", "list_no": 86, "set_code": "UFA1", "name": "Ishan Porel", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-087", "list_no": 87, "set_code": "UFA1", "name": "Ankit Singh Rajpoot", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-088", "list_no": 88, "set_code": "UFA1", "name": "Basil Thampi", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-089", "list_no": 89, "set_code": "UFA1", "name": "Kartik Tyagi", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2022-090", "list_no": 90, "set_code": "USP1", "name": "Noor Ahmad", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-091", "list_no": 91, "set_code": "USP1", "name": "Murugan Ashwin", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-092", "list_no": 92, "set_code": "USP1", "name": "K.C Cariappa", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-093", "list_no": 93, "set_code": "USP1", "name": "Shreyas Gopal", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-094", "list_no": 94, "set_code": "USP1", "name": "Sandeep Lamichhane", "country": "Nepal", "role": "bowler", "category": "associate", "base_price_lakh": 40},
            {"id": "2022-095", "list_no": 95, "set_code": "USP1", "name": "R. Sai Kishore", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-096", "list_no": 96, "set_code": "USP1", "name": "M. Siddharth", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-097", "list_no": 97, "set_code": "USP1", "name": "Jagadeesha Suchith", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2022-098", "list_no": 98, "set_code": "BA2", "name": "Aaron Finch", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-099", "list_no": 99, "set_code": "BA2", "name": "Marnus Labuschagne", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-100", "list_no": 100, "set_code": "BA2", "name": "Dawid Malan", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-101", "list_no": 101, "set_code": "BA2", "name": "Aiden Markram", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-102", "list_no": 102, "set_code": "BA2", "name": "Eoin Morgan", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-103", "list_no": 103, "set_code": "BA2", "name": "Cheteshwar Pujara", "country": "India", "association": "SCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-104", "list_no": 104, "set_code": "BA2", "name": "Ajinkya Rahane", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-105", "list_no": 105, "set_code": "BA2", "name": "Mandeep Singh", "country": "India", "association": "PCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-106", "list_no": 106, "set_code": "BA2", "name": "Saurabh Tiwary", "country": "India", "association": "JSCA", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2022-107", "list_no": 107, "set_code": "AL2", "name": "Dominic Drakes", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-108", "list_no": 108, "set_code": "AL2", "name": "Shivam Dube", "country": "India", "association": "MCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-109", "list_no": 109, "set_code": "AL2", "name": "K. Gowtham", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-110", "list_no": 110, "set_code": "AL2", "name": "Marco Jansen", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-111", "list_no": 111, "set_code": "AL2", "name": "Chris Jordan", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-112", "list_no": 112, "set_code": "AL2", "name": "Liam Livingstone", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-113", "list_no": 113, "set_code": "AL2", "name": "James Neesham", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-114", "list_no": 114, "set_code": "AL2", "name": "Vijay Shankar", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-115", "list_no": 115, "set_code": "AL2", "name": "Odean Smith", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-116", "list_no": 116, "set_code": "AL2", "name": "Jayant Yadav", "country": "India", "association": "HCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2022-117", "list_no": 117, "set_code": "FA2", "name": "Syed Khaleel Ahmed", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-118", "list_no": 118, "set_code": "FA2", "name": "Dushmanta Chameera", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-119", "list_no": 119, "set_code": "FA2", "name": "Sheldon Cottrell", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-120", "list_no": 120, "set_code": "FA2", "name": "Nathan Coulter-Nile", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-121", "list_no": 121, "set_code": "FA2", "name": "Lungisani Ngidi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-122", "list_no": 122, "set_code": "FA2", "name": "Navdeep Saini", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-123", "list_no": 123, "set_code": "FA2", "name": "Chetan Sakariya", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-124", "list_no": 124, "set_code": "FA2", "name": "Ishant Sharma", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-125", "list_no": 125, "set_code": "FA2", "name": "Sandeep Sharma", "country": "India", "association": "UTCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-126", "list_no": 126, "set_code": "FA2", "name": "Jaydev Unadkat", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2022-127", "list_no": 127, "set_code": "SP2", "name": "Qais Ahmad", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-128", "list_no": 128, "set_code": "SP2", "name": "Piyush Chawla", "country": "India", "association": "GUCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-129", "list_no": 129, "set_code": "SP2", "name": "Mayank Markande", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-130", "list_no": 130, "set_code": "SP2", "name": "Shahbaz Nadeem", "country": "India", "association": "JSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-131", "list_no": 131, "set_code": "SP2", "name": "Tabraiz Shamsi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-132", "list_no": 132, "set_code": "SP2", "name": "Karn Sharma", "country": "India", "association": "RSPB", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-133", "list_no": 133, "set_code": "SP2", "name": "Ish Sodhi", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-134", "list_no": 134, "set_code": "SP2", "name": "Maheesh Theekshana", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2022-135", "list_no": 135, "set_code": "UBA2", "name": "Sachin Baby", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-136", "list_no": 136, "set_code": "UBA2", "name": "Ricky Bhui", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-137", "list_no": 137, "set_code": "UBA2", "name": "Himanshu Rana", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-138", "list_no": 138, "set_code": "UBA2", "name": "Harnoor Singh", "country": "India", "association": "UTCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-139", "list_no": 139, "set_code": "UBA2", "name": "Himmat Singh", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-140", "list_no": 140, "set_code": "UBA2", "name": "Rinku Singh", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-141", "list_no": 141, "set_code": "UBA2", "name": "Virat Singh", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-142", "list_no": 142, "set_code": "UBA2", "name": "Manan Vohra", "country": "India", "association": "UTCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2022-143", "list_no": 143, "set_code": "UAL2", "name": "Raj Angad Bawa", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-144", "list_no": 144, "set_code": "UAL2", "name": "Yash Dhull", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-145", "list_no": 145, "set_code": "UAL2", "name": "Rajvardhan Hangargekar", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-146", "list_no": 146, "set_code": "UAL2", "name": "Mahipal Lomror", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-147", "list_no": 147, "set_code": "UAL2", "name": "Darshan Nalkande", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-148", "list_no": 148, "set_code": "UAL2", "name": "Vicky Ostwal", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-149", "list_no": 149, "set_code": "UAL2", "name": "Ripal Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-150", "list_no": 150, "set_code": "UAL2", "name": "Anukul Roy", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-151", "list_no": 151, "set_code": "UAL2", "name": "N. Tilak Varma", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-152", "list_no": 152, "set_code": "UAL2", "name": "Lalit Yadav", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-153", "list_no": 153, "set_code": "UAL2", "name": "Sanjay Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2022-154", "list_no": 154, "set_code": "UFA2", "name": "Yash Dayal", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-155", "list_no": 155, "set_code": "UFA2", "name": "Arzan Nagwaswalla", "country": "India", "association": "GUCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-156", "list_no": 156, "set_code": "UFA2", "name": "Kuldeep Sen", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-157", "list_no": 157, "set_code": "UFA2", "name": "Akash Singh", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-158", "list_no": 158, "set_code": "UFA2", "name": "Simarjeet Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-159", "list_no": 159, "set_code": "UFA2", "name": "Yash Thakur", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-160", "list_no": 160, "set_code": "UFA2", "name": "Vasu Vats", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-161", "list_no": 161, "set_code": "UFA2", "name": "Mujtaba Yousuf", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2022-162", "list_no": 162, "set_code": "BA3", "name": "Finn Allen", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-163", "list_no": 163, "set_code": "BA3", "name": "Devon Conway", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-164", "list_no": 164, "set_code": "BA3", "name": "Alex Hales", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-165", "list_no": 165, "set_code": "BA3", "name": "Evin Lewis", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-166", "list_no": 166, "set_code": "BA3", "name": "Chris Lynn", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-167", "list_no": 167, "set_code": "BA3", "name": "Karun Nair", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-168", "list_no": 168, "set_code": "BA3", "name": "Rovman Powell", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-169", "list_no": 169, "set_code": "BA3", "name": "Rassie Van Der Dussen", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-170", "list_no": 170, "set_code": "BA3", "name": "Najibullah Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 20,
          "players": [
            {"id": "2022-171", "list_no": 171, "set_code": "AL3", "name": "Jofra Archer", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-172", "list_no": 172, "set_code": "AL3", "name": "Charith Asalanka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-173", "list_no": 173, "set_code": "AL3", "name": "Rishi Dhawan", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-174", "list_no": 174, "set_code": "AL3", "name": "George Garton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-175", "list_no": 175, "set_code": "AL3", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-176", "list_no": 176, "set_code": "AL3", "name": "Dwaine Pretorius", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-177", "list_no": 177, "set_code": "AL3", "name": "Sherfane Rutherford", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-178", "list_no": 178, "set_code": "AL3", "name": "Daniel Sams", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-179", "list_no": 179, "set_code": "AL3", "name": "Mitchell Santner", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-180", "list_no": 180, "set_code": "AL3", "name": "Romario Shepherd", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 21,
          "players": [
            {"id": "2022-181", "list_no": 181, "set_code": "WK2", "name": "Litton Das", "country": "Bangladesh", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-182", "list_no": 182, "set_code": "WK2", "name": "Niroshan Dickwella", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-183", "list_no": 183, "set_code": "WK2", "name": "Andre Fletcher", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-184", "list_no": 184, "set_code": "WK2", "name": "Rahmanullah Gurbaz", "country": "Afghanistan", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-185", "list_no": 185, "set_code": "WK2", "name": "Shai Hope", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-186", "list_no": 186, "set_code": "WK2", "name": "Heinrich Klaasen", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-187", "list_no": 187, "set_code": "WK2", "name": "Ben Mcdermott", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-188", "list_no": 188, "set_code": "WK2", "name": "Kusal Mendis", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-189", "list_no": 189, "set_code": "WK2", "name": "Kusal Perera", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-190", "list_no": 190, "set_code": "WK2", "name": "Joshua Philippe", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-191", "list_no": 191, "set_code": "WK2", "name": "Glenn Phillips", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-192", "list_no": 192, "set_code": "WK2", "name": "Tim Seifert", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 22,
          "players": [
            {"id": "2022-193", "list_no": 193, "set_code": "FA3", "name": "Jason Behrendorff", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-194", "list_no": 194, "set_code": "FA3", "name": "Nathan Ellis", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-195", "list_no": 195, "set_code": "FA3", "name": "Fazalhaq Farooqi", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-196", "list_no": 196, "set_code": "FA3", "name": "Siddharth Kaul", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-197", "list_no": 197, "set_code": "FA3", "name": "Obed Mccoy", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-198", "list_no": 198, "set_code": "FA3", "name": "Tymal Mills", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-199", "list_no": 199, "set_code": "FA3", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-200", "list_no": 200, "set_code": "FA3", "name": "Reece Topley", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-201", "list_no": 201, "set_code": "FA3", "name": "Andrew Tye", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-202", "list_no": 202, "set_code": "FA3", "name": "Sandeep Warrier", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 23,
          "players": [
            {"id": "2022-203", "list_no": 203, "set_code": "SP3", "name": "Todd Astle", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-204", "list_no": 204, "set_code": "SP3", "name": "Akila Dhananjaya", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-205", "list_no": 205, "set_code": "SP3", "name": "Zahir Khan", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-206", "list_no": 206, "set_code": "SP3", "name": "Keshav Maharaj", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-207", "list_no": 207, "set_code": "SP3", "name": "Waqar Salamkheil", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-208", "list_no": 208, "set_code": "SP3", "name": "Rahul Sharma", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-209", "list_no": 209, "set_code": "SP3", "name": "Hayden Walsh", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 24,
          "players": [
            {"id": "2022-210", "list_no": 210, "set_code": "UBA3", "name": "Tanmay Agarwal", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-211", "list_no": 211, "set_code": "UBA3", "name": "Shivam Chauhan", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-212", "list_no": 212, "set_code": "UBA3", "name": "Nikhil Gangta", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-213", "list_no": 213, "set_code": "UBA3", "name": "Rohan Kadam", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-214", "list_no": 214, "set_code": "UBA3", "name": "Tom Kohler-Cadmore", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-215", "list_no": 215, "set_code": "UBA3", "name": "Priyank Panchal", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-216", "list_no": 216, "set_code": "UBA3", "name": "Sameer Rizvi", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-217", "list_no": 217, "set_code": "UBA3", "name": "Ritwik Roy Chowdhury", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-218", "list_no": 218, "set_code": "UBA3", "name": "Subhranshu Senapati", "country": "India", "association": "OCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-219", "list_no": 219, "set_code": "UBA3", "name": "Apoorv Wankhade", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 25,
          "players": [
            {"id": "2022-220", "list_no": 220, "set_code": "UAL3", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-221", "list_no": 221, "set_code": "UAL3", "name": "Tim David", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-222", "list_no": 222, "set_code": "UAL3", "name": "Pravin Dubey", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-223", "list_no": 223, "set_code": "UAL3", "name": "Prerak Mankad", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-224", "list_no": 224, "set_code": "UAL3", "name": "Suyash Prabhudessai", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-225", "list_no": 225, "set_code": "UAL3", "name": "Ramandeep Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-226", "list_no": 226, "set_code": "UAL3", "name": "B. Sai Sudharsan", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-227", "list_no": 227, "set_code": "UAL3", "name": "Atharva Taide", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-228", "list_no": 228, "set_code": "UAL3", "name": "Tanay Thyagarajan", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 26,
          "players": [
            {"id": "2022-229", "list_no": 229, "set_code": "UWK2", "name": "Ankush Bains", "country": "India", "association": "HPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-230", "list_no": 230, "set_code": "UWK2", "name": "Prashant Chopra", "country": "India", "association": "HPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-231", "list_no": 231, "set_code": "UWK2", "name": "Kedar Devdhar", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-232", "list_no": 232, "set_code": "UWK2", "name": "Shreevats Goswami", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-233", "list_no": 233, "set_code": "UWK2", "name": "Dhruv Jurel", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-234", "list_no": 234, "set_code": "UWK2", "name": "Aryan Juyal", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-235", "list_no": 235, "set_code": "UWK2", "name": "Akshdeep Nath", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-236", "list_no": 236, "set_code": "UWK2", "name": "Luvnith Sisodia", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-237", "list_no": 237, "set_code": "UWK2", "name": "Aditya Tare", "country": "India", "association": "MCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-238", "list_no": 238, "set_code": "UWK2", "name": "Upendra Singh Yadav", "country": "India", "association": "RSPB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 27,
          "players": [
            {"id": "2022-239", "list_no": 239, "set_code": "UFA3", "name": "Vaibhav Arora", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-240", "list_no": 240, "set_code": "UFA3", "name": "Mukesh Choudhary", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-241", "list_no": 241, "set_code": "UFA3", "name": "Rasikh Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-242", "list_no": 242, "set_code": "UFA3", "name": "Ben Dwarshuis", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-243", "list_no": 243, "set_code": "UFA3", "name": "Pankaj Jaswal", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-244", "list_no": 244, "set_code": "UFA3", "name": "Mohsin Khan", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-245", "list_no": 245, "set_code": "UFA3", "name": "Lukman Hussain Meriwala", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-246", "list_no": 246, "set_code": "UFA3", "name": "Chama Milind", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-247", "list_no": 247, "set_code": "UFA3", "name": "Vyshak Vijay Kumar", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-248", "list_no": 248, "set_code": "UFA3", "name": "Mayank Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 28,
          "players": [
            {"id": "2022-249", "list_no": 249, "set_code": "USP2", "name": "Zeeshan Ansari", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-250", "list_no": 250, "set_code": "USP2", "name": "Tejas Baroka", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-251", "list_no": 251, "set_code": "USP2", "name": "Yuvraj Chudasama", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-252", "list_no": 252, "set_code": "USP2", "name": "Dharmendrasinh Jadeja", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-253", "list_no": 253, "set_code": "USP2", "name": "Khrievitso Kense", "country": "India", "association": "NCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-254", "list_no": 254, "set_code": "USP2", "name": "Prince Balwant Rai", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-255", "list_no": 255, "set_code": "USP2", "name": "Pardeep Sahu", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-256", "list_no": 256, "set_code": "USP2", "name": "Jalaj Saxena", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-257", "list_no": 257, "set_code": "USP2", "name": "Prashant Solanki", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-258", "list_no": 258, "set_code": "USP2", "name": "Midhun Sudhesan", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 29,
          "players": [
            {"id": "2022-259", "list_no": 259, "set_code": "BA4", "name": "Martin Guptill", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-260", "list_no": 260, "set_code": "BA4", "name": "Usman Khawaja", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-261", "list_no": 261, "set_code": "BA4", "name": "Brandon King", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-262", "list_no": 262, "set_code": "BA4", "name": "Janneman Malan", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-263", "list_no": 263, "set_code": "BA4", "name": "Bhanuka Rajapaksa", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-264", "list_no": 264, "set_code": "BA4", "name": "Rilee Rossouw", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-265", "list_no": 265, "set_code": "BA4", "name": "Paul Stirling", "country": "Ireland", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-266", "list_no": 266, "set_code": "BA4", "name": "Hanuma Vihari", "country": "India", "association": "HYCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-267", "list_no": 267, "set_code": "BA4", "name": "James Vince", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-268", "list_no": 268, "set_code": "BA4", "name": "Hazratullah Zazai", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 30,
          "players": [
            {"id": "2022-269", "list_no": 269, "set_code": "AL4", "name": "Fabian Allen", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-270", "list_no": 270, "set_code": "AL4", "name": "Roston Chase", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-271", "list_no": 271, "set_code": "AL4", "name": "Ben Cutting", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-272", "list_no": 272, "set_code": "AL4", "name": "Lewis Gregory", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-273", "list_no": 273, "set_code": "AL4", "name": "Moises Henriques", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-274", "list_no": 274, "set_code": "AL4", "name": "Akeal Hosein", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-275", "list_no": 275, "set_code": "AL4", "name": "Karim Janat", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-276", "list_no": 276, "set_code": "AL4", "name": "Scott Kuggeleijn", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-277", "list_no": 277, "set_code": "AL4", "name": "Pawan Negi", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-278", "list_no": 278, "set_code": "AL4", "name": "Gurkeerat Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 31,
          "players": [
            {"id": "2022-279", "list_no": 279, "set_code": "FA4", "name": "Sean Abbott", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-280", "list_no": 280, "set_code": "FA4", "name": "Taskin Ahmed", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-281", "list_no": 281, "set_code": "FA4", "name": "Marchant De Lange", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-282", "list_no": 282, "set_code": "FA4", "name": "Alzarri Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-283", "list_no": 283, "set_code": "FA4", "name": "Dhawal Kulkarni", "country": "India", "association": "MCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-284", "list_no": 284, "set_code": "FA4", "name": "Saqib Mahmood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-285", "list_no": 285, "set_code": "FA4", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-286", "list_no": 286, "set_code": "FA4", "name": "Kane Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-287", "list_no": 287, "set_code": "FA4", "name": "Tim Southee", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-288", "list_no": 288, "set_code": "FA4", "name": "Naveen Ul Haq", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 32,
          "players": [
            {"id": "2022-289", "list_no": 289, "set_code": "UBA4", "name": "Harpreet Bhatia", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-290", "list_no": 290, "set_code": "UBA4", "name": "Rahul Buddhi", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-291", "list_no": 291, "set_code": "UBA4", "name": "Sudip Chatterjee", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-292", "list_no": 292, "set_code": "UBA4", "name": "Hiten Dalal", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-293", "list_no": 293, "set_code": "UBA4", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-294", "list_no": 294, "set_code": "UBA4", "name": "Laurie Evans", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-295", "list_no": 295, "set_code": "UBA4", "name": "Rahul Gahlaut", "country": "India", "association": "SSCB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-296", "list_no": 296, "set_code": "UBA4", "name": "Amandeep Khare", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-297", "list_no": 297, "set_code": "UBA4", "name": "Mayank Rawat", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-298", "list_no": 298, "set_code": "UBA4", "name": "Dhruv Shorey", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 33,
          "players": [
            {"id": "2022-299", "list_no": 299, "set_code": "UAL4", "name": "Ayush Badoni", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-300", "list_no": 300, "set_code": "UAL4", "name": "Aneeshwar Gautam", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-301", "list_no": 301, "set_code": "UAL4", "name": "Benny Howell", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-302", "list_no": 302, "set_code": "UAL4", "name": "Hayden Kerr", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-303", "list_no": 303, "set_code": "UAL4", "name": "Saurabh Kumar", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-304", "list_no": 304, "set_code": "UAL4", "name": "Shams Mulani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-305", "list_no": 305, "set_code": "UAL4", "name": "Dhruv Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-306", "list_no": 306, "set_code": "UAL4", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-307", "list_no": 307, "set_code": "UAL4", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-308", "list_no": 308, "set_code": "UAL4", "name": "David Wiese", "country": "Namibia", "role": "all-rounder", "category": "associate", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 34,
          "players": [
            {"id": "2022-309", "list_no": 309, "set_code": "UWK3", "name": "Kaif Ahmad", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-310", "list_no": 310, "set_code": "UWK3", "name": "Shubhum Arora", "country": "India", "association": "HPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-311", "list_no": 311, "set_code": "UWK3", "name": "Baba Indrajith", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-312", "list_no": 312, "set_code": "UWK3", "name": "Arun Karthick", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-313", "list_no": 313, "set_code": "UWK3", "name": "Eknath Kerkar", "country": "India", "association": "GCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-314", "list_no": 314, "set_code": "UWK3", "name": "Kennar Lewis", "country": "West Indies", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-315", "list_no": 315, "set_code": "UWK3", "name": "Nikhil Naik", "country": "India", "association": "MACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-316", "list_no": 316, "set_code": "UWK3", "name": "Urvil Patel", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-317", "list_no": 317, "set_code": "UWK3", "name": "B.R. Sharath", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-318", "list_no": 318, "set_code": "UWK3", "name": "K.L. Shrijith", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 35,
          "players": [
            {"id": "2022-319", "list_no": 319, "set_code": "UFA4", "name": "Mohit Avasthi", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-320", "list_no": 320, "set_code": "UFA4", "name": "Sushant Mishra", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-321", "list_no": 321, "set_code": "UFA4", "name": "Matheesha Pathirana", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-322", "list_no": 322, "set_code": "UFA4", "name": "G Periyasamy", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-323", "list_no": 323, "set_code": "UFA4", "name": "M.Harishankar Reddy", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-324", "list_no": 324, "set_code": "UFA4", "name": "R. Silambarasan", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-325", "list_no": 325, "set_code": "UFA4", "name": "Aditya Thakare", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-326", "list_no": 326, "set_code": "UFA4", "name": "Tanveer Ul Haq", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-327", "list_no": 327, "set_code": "UFA4", "name": "Kuldip Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-328", "list_no": 328, "set_code": "UFA4", "name": "Prithviraj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 36,
          "players": [
            {"id": "2022-329", "list_no": 329, "set_code": "USP3", "name": "Satyajeet Bachhav", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-330", "list_no": 330, "set_code": "USP3", "name": "Chintal Gandhi", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-331", "list_no": 331, "set_code": "USP3", "name": "Jacob Lintott", "country": "England", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-332", "list_no": 332, "set_code": "USP3", "name": "Izharulhuq Naveed", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-333", "list_no": 333, "set_code": "USP3", "name": "Tanveer Sangha", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-334", "list_no": 334, "set_code": "USP3", "name": "Manav Suthar", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-335", "list_no": 335, "set_code": "USP3", "name": "Milind Tandon", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-336", "list_no": 336, "set_code": "USP3", "name": "Sagar Udeshi", "country": "India", "association": "CAP", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-337", "list_no": 337, "set_code": "USP3", "name": "Kushaal Wadhwani", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-338", "list_no": 338, "set_code": "USP3", "name": "Akshay Wakhare", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 37,
          "players": [
            {"id": "2022-339", "list_no": 339, "set_code": "BA5", "name": "Darren Bravo", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-340", "list_no": 340, "set_code": "BA5", "name": "Shamrah Brooks", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-341", "list_no": 341, "set_code": "BA5", "name": "Avishka Fernando", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-342", "list_no": 342, "set_code": "BA5", "name": "Zubayr Hamza", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-343", "list_no": 343, "set_code": "BA5", "name": "Pathum Nissaanka", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-344", "list_no": 344, "set_code": "BA5", "name": "Kurtis Patterson", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-345", "list_no": 345, "set_code": "BA5", "name": "Hashmatullah Shahidi", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-346", "list_no": 346, "set_code": "BA5", "name": "Manoj Tiwary", "country": "India", "association": "CAB", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 38,
          "players": [
            {"id": "2022-347", "list_no": 347, "set_code": "AL5", "name": "Ashton Agar", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-348", "list_no": 348, "set_code": "AL5", "name": "Carlos Brathwaite", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-349", "list_no": 349, "set_code": "AL5", "name": "Kedar Jadhav", "country": "India", "association": "MACA", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-350", "list_no": 350, "set_code": "AL5", "name": "Chamika Karunaratne", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-351", "list_no": 351, "set_code": "AL5", "name": "Colin Munro", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2022-352", "list_no": 352, "set_code": "AL5", "name": "Gulbadin Naib", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-353", "list_no": 353, "set_code": "AL5", "name": "Keemo Paul", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-354", "list_no": 354, "set_code": "AL5", "name": "Parvez Rasool", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-355", "list_no": 355, "set_code": "AL5", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-356", "list_no": 356, "set_code": "AL5", "name": "David Willey", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 39,
          "players": [
            {"id": "2022-357", "list_no": 357, "set_code": "FA5", "name": "Varun Aaron", "country": "India", "association": "JSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-358", "list_no": 358, "set_code": "FA5", "name": "Wesley Agar", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-359", "list_no": 359, "set_code": "FA5", "name": "Shoriful Islam", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-360", "list_no": 360, "set_code": "FA5", "name": "Josh Little", "country": "Ireland", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-361", "list_no": 361, "set_code": "FA5", "name": "Blessing Muzarabani", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-362", "list_no": 362, "set_code": "FA5", "name": "Jayden Seales", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-363", "list_no": 363, "set_code": "FA5", "name": "Mohit Sharma", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-364", "list_no": 364, "set_code": "FA5", "name": "Barinder Sran", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-365", "list_no": 365, "set_code": "FA5", "name": "Billy Stanlake", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2022-366", "list_no": 366, "set_code": "FA5", "name": "Neil Wagner", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 40,
          "players": [
            {"id": "2022-367", "list_no": 367, "set_code": "UBA5", "name": "Qamran Iqbal", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-368", "list_no": 368, "set_code": "UBA5", "name": "Ishank Jaggi", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-369", "list_no": 369, "set_code": "UBA5", "name": "Rohan Kunnummal", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-370", "list_no": 370, "set_code": "UBA5", "name": "Tanmay Mishra", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-371", "list_no": 371, "set_code": "UBA5", "name": "Yash Nahar", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-372", "list_no": 372, "set_code": "UBA5", "name": "Shubham Singh Rohilla", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-373", "list_no": 373, "set_code": "UBA5", "name": "Alex Ross", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-374", "list_no": 374, "set_code": "UBA5", "name": "R Samarth", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-375", "list_no": 375, "set_code": "UBA5", "name": "Naushad Shaikh", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-376", "list_no": 376, "set_code": "UBA5", "name": "Abhijeet Tomar", "country": "India", "association": "RCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 41,
          "players": [
            {"id": "2022-377", "list_no": 377, "set_code": "UAL5", "name": "Baba Aparajith", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-378", "list_no": 378, "set_code": "UAL5", "name": "Prayas Barman", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-379", "list_no": 379, "set_code": "UAL5", "name": "Yudhvir Charak", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-380", "list_no": 380, "set_code": "UAL5", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-381", "list_no": 381, "set_code": "UAL5", "name": "Roosh Kalaria", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-382", "list_no": 382, "set_code": "UAL5", "name": "Aman Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-383", "list_no": 383, "set_code": "UAL5", "name": "Tanush Kotian", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-384", "list_no": 384, "set_code": "UAL5", "name": "Pradeep Sangwan", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-385", "list_no": 385, "set_code": "UAL5", "name": "Kaushal Tambe", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-386", "list_no": 386, "set_code": "UAL5", "name": "Shivank Vashisth", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 42,
          "players": [
            {"id": "2022-387", "list_no": 387, "set_code": "UWK4", "name": "Rahul Chandrol", "country": "India", "association": "MPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-388", "list_no": 388, "set_code": "UWK4", "name": "Harvik Desai", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-389", "list_no": 389, "set_code": "UWK4", "name": "Cam Fletcher", "country": "New Zealand", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-390", "list_no": 390, "set_code": "UWK4", "name": "Tarang Gohel", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-391", "list_no": 391, "set_code": "UWK4", "name": "Fazil Makaya", "country": "India", "association": "JKCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-392", "list_no": 392, "set_code": "UWK4", "name": "Ryan Rickelton", "country": "South Africa", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-393", "list_no": 393, "set_code": "UWK4", "name": "Sandeep Kumar Tomar", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-394", "list_no": 394, "set_code": "UWK4", "name": "Siddhesh Wath", "country": "India", "association": "VCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 43,
          "players": [
            {"id": "2022-395", "list_no": 395, "set_code": "UFA5", "name": "Stephen Cheepurupalli", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-396", "list_no": 396, "set_code": "UFA5", "name": "Aniket Choudhary", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-397", "list_no": 397, "set_code": "UFA5", "name": "Kartikeya Kak", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-398", "list_no": 398, "set_code": "UFA5", "name": "Ali Khan", "country": "USA", "role": "bowler", "category": "associate", "base_price_lakh": 40},
            {"id": "2022-399", "list_no": 399, "set_code": "UFA5", "name": "Kulwant Khejroliya", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-400", "list_no": 400, "set_code": "UFA5", "name": "Ronit More", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-401", "list_no": 401, "set_code": "UFA5", "name": "M Nidheesh", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-402", "list_no": 402, "set_code": "UFA5", "name": "Babasafi Pathan", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-403", "list_no": 403, "set_code": "UFA5", "name": "Vidyadhar Patil", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-404", "list_no": 404, "set_code": "UFA5", "name": "Mukesh Kumar Singh", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 44,
          "players": [
            {"id": "2022-405", "list_no": 405, "set_code": "USP4", "name": "R. Alexandar", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-406", "list_no": 406, "set_code": "USP4", "name": "Adithya Ashok", "country": "New Zealand", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-407", "list_no": 407, "set_code": "USP4", "name": "Jasmer Dhankhar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-408", "list_no": 408, "set_code": "USP4", "name": "Prerit Dutta", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-409", "list_no": 409, "set_code": "USP4", "name": "Jon Russ Jaggesar", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-410", "list_no": 410, "set_code": "USP4", "name": "S. Kishan Kumar", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-411", "list_no": 411, "set_code": "USP4", "name": "Kevin Koththigoda", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-412", "list_no": 412, "set_code": "USP4", "name": "Swaraj Wabale", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 45,
          "players": [
            {"id": "2022-413", "list_no": 413, "set_code": "AL6", "name": "Curtis Campher", "country": "Ireland", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-414", "list_no": 414, "set_code": "AL6", "name": "Colin De Grandhomme", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-415", "list_no": 415, "set_code": "AL6", "name": "James Faulkner", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-416", "list_no": 416, "set_code": "AL6", "name": "Craig Overton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2022-417", "list_no": 417, "set_code": "AL6", "name": "Wayne Parnell", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-418", "list_no": 418, "set_code": "AL6", "name": "Samit Patel", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-419", "list_no": 419, "set_code": "AL6", "name": "Thisara Perera", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-420", "list_no": 420, "set_code": "AL6", "name": "Darcy Short", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2022-421", "list_no": 421, "set_code": "AL6", "name": "Murali Vijay", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-422", "list_no": 422, "set_code": "AL6", "name": "Jack Wildermuth", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 46,
          "players": [
            {"id": "2022-423", "list_no": 423, "set_code": "FA6", "name": "Hamish Bennett", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-424", "list_no": 424, "set_code": "FA6", "name": "Daryn Dupavillon", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-425", "list_no": 425, "set_code": "FA6", "name": "Fidel Edwards", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-426", "list_no": 426, "set_code": "FA6", "name": "Hamid Hassan", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-427", "list_no": 427, "set_code": "FA6", "name": "Lahiru Kumara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-428", "list_no": 428, "set_code": "FA6", "name": "Joel Paris", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-429", "list_no": 429, "set_code": "FA6", "name": "S. Sreesanth", "country": "India", "association": "KCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-430", "list_no": 430, "set_code": "FA6", "name": "Oshane Thomas", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-431", "list_no": 431, "set_code": "FA6", "name": "Blair Tickner", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-432", "list_no": 432, "set_code": "FA6", "name": "Isuru Udana", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 47,
          "players": [
            {"id": "2022-433", "list_no": 433, "set_code": "UBA6", "name": "Donavon Ferreira", "country": "South Africa", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-434", "list_no": 434, "set_code": "UBA6", "name": "Ramesh Kumar", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-435", "list_no": 435, "set_code": "UBA6", "name": "Bhupen Lalwani", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-436", "list_no": 436, "set_code": "UBA6", "name": "Henan Malik", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-437", "list_no": 437, "set_code": "UBA6", "name": "Pukhraj Mann", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-438", "list_no": 438, "set_code": "UBA6", "name": "Shashwat Rawat", "country": "India", "association": "BCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-439", "list_no": 439, "set_code": "UBA6", "name": "Pratham Singh", "country": "India", "association": "RSPB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-440", "list_no": 440, "set_code": "UBA6", "name": "Jake Weatherald", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 48,
          "players": [
            {"id": "2022-441", "list_no": 441, "set_code": "UAL6", "name": "Writtick Chatterjee", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-442", "list_no": 442, "set_code": "UAL6", "name": "Gerald Coetzee", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-443", "list_no": 443, "set_code": "UAL6", "name": "Akshay Karnewar", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-444", "list_no": 444, "set_code": "UAL6", "name": "Sumit Kumar", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-445", "list_no": 445, "set_code": "UAL6", "name": "Abid Mushtaq", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-446", "list_no": 446, "set_code": "UAL6", "name": "Lone Muzaffar", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-447", "list_no": 447, "set_code": "UAL6", "name": "Ninad Rathva", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-448", "list_no": 448, "set_code": "UAL6", "name": "Shoun Roger", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-449", "list_no": 449, "set_code": "UAL6", "name": "Hrithik Shokeen", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-450", "list_no": 450, "set_code": "UAL6", "name": "Shashank Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 49,
          "players": [
            {"id": "2022-451", "list_no": 451, "set_code": "UFA6", "name": "Jaideep Bhambhu", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-452", "list_no": 452, "set_code": "UFA6", "name": "Nandre Burger", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-453", "list_no": 453, "set_code": "UFA6", "name": "Matt Kelly", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2022-454", "list_no": 454, "set_code": "UFA6", "name": "V Koushik", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-455", "list_no": 455, "set_code": "UFA6", "name": "Akash Madhwal", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-456", "list_no": 456, "set_code": "UFA6", "name": "Amit Mishra", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-457", "list_no": 457, "set_code": "UFA6", "name": "Anuj Raj", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-458", "list_no": 458, "set_code": "UFA6", "name": "Abhijeet Saket", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-459", "list_no": 459, "set_code": "UFA6", "name": "Rahul Shukla", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-460", "list_no": 460, "set_code": "UFA6", "name": "Nuwan Thushara", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 50,
          "players": [
            {"id": "2022-461", "list_no": 461, "set_code": "AL7", "name": "Mark Adnair", "country": "Ireland", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-462", "list_no": 462, "set_code": "AL7", "name": "Hilton Cartwright", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-463", "list_no": 463, "set_code": "AL7", "name": "Gareth Delany", "country": "Ireland", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-464", "list_no": 464, "set_code": "AL7", "name": "Danushka Gunatilaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-465", "list_no": 465, "set_code": "AL7", "name": "Anaru Kitchen", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-466", "list_no": 466, "set_code": "AL7", "name": "Dhananjaya Lakshan", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-467", "list_no": 467, "set_code": "AL7", "name": "Sisanda Magala", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-468", "list_no": 468, "set_code": "AL7", "name": "Kyle Mayers", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-469", "list_no": 469, "set_code": "AL7", "name": "Andile Phehlukwayo", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-470", "list_no": 470, "set_code": "AL7", "name": "Seekkuge Prasanna", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2022-471", "list_no": 471, "set_code": "AL7", "name": "Raymon Reifer", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 51,
          "players": [
            {"id": "2022-472", "list_no": 472, "set_code": "UAL7", "name": "Amit Ali", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-473", "list_no": 473, "set_code": "UAL7", "name": "Chaitanya Bishnoi", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-474", "list_no": 474, "set_code": "UAL7", "name": "Mayank Dagar", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-475", "list_no": 475, "set_code": "UAL7", "name": "Migael Pretorius", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-476", "list_no": 476, "set_code": "UAL7", "name": "Karan Sharma", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-477", "list_no": 477, "set_code": "UAL7", "name": "Shivam Sharma", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-478", "list_no": 478, "set_code": "UAL7", "name": "Pratyush Singh", "country": "India", "association": "BICA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-479", "list_no": 479, "set_code": "UAL7", "name": "Sanvir Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-480", "list_no": 480, "set_code": "UAL7", "name": "Dhrushant Soni", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-481", "list_no": 481, "set_code": "UAL7", "name": "M Venkatesh", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 52,
          "players": [
            {"id": "2022-482", "list_no": 482, "set_code": "UFA7", "name": "Bandaru Ayyappa", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-483", "list_no": 483, "set_code": "UFA7", "name": "Gurnoor Singh Brar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-484", "list_no": 484, "set_code": "UFA7", "name": "Akash Choudhary", "country": "India", "association": "MECA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-485", "list_no": 485, "set_code": "UFA7", "name": "Baltej Dhanda", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-486", "list_no": 486, "set_code": "UFA7", "name": "Saurabh Dubey", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-487", "list_no": 487, "set_code": "UFA7", "name": "Mohit Jangra", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-488", "list_no": 488, "set_code": "UFA7", "name": "Aaqib Khan", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-489", "list_no": 489, "set_code": "UFA7", "name": "Ruben Trumpelmann", "country": "Namibia", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2022-490", "list_no": 490, "set_code": "UFA7", "name": "Brad Wheal", "country": "Scotland", "role": "bowler", "category": "associate", "base_price_lakh": 50},
            {"id": "2022-491", "list_no": 491, "set_code": "UFA7", "name": "Lalit Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 53,
          "players": [
            {"id": "2022-492", "list_no": 492, "set_code": "UAL8", "name": "Auqib Dar", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-493", "list_no": 493, "set_code": "UAL8", "name": "Chirag Gandhi", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-494", "list_no": 494, "set_code": "UAL8", "name": "Chris Green", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2022-495", "list_no": 495, "set_code": "UAL8", "name": "Sijomon Joseph", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-496", "list_no": 496, "set_code": "UAL8", "name": "Anirudha Joshi", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-497", "list_no": 497, "set_code": "UAL8", "name": "Mohd. Arshad Khan", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-498", "list_no": 498, "set_code": "UAL8", "name": "Ansh Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-499", "list_no": 499, "set_code": "UAL8", "name": "Shubham Sharma", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-500", "list_no": 500, "set_code": "UAL8", "name": "Shubham Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-501", "list_no": 501, "set_code": "UAL8", "name": "K.Bhagath Varma", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 54,
          "players": [
            {"id": "2022-502", "list_no": 502, "set_code": "UFA8", "name": "Arpit Guleria", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-503", "list_no": 503, "set_code": "UFA8", "name": "Vipul Krishna", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-504", "list_no": 504, "set_code": "UFA8", "name": "Safvan Patel", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-505", "list_no": 505, "set_code": "UFA8", "name": "Chinntla Readdi", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-506", "list_no": 506, "set_code": "UFA8", "name": "Manish Reddy", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-507", "list_no": 507, "set_code": "UFA8", "name": "Ashok Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-508", "list_no": 508, "set_code": "UFA8", "name": "Ravi Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-509", "list_no": 509, "set_code": "UFA8", "name": "Shubham Singh", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 55,
          "players": [
            {"id": "2022-510", "list_no": 510, "set_code": "UAL9", "name": "Corbin Bosch", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-511", "list_no": 511, "set_code": "UAL9", "name": "Nathan McAndrew", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-512", "list_no": 512, "set_code": "UAL9", "name": "Diwesh Pathania", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-513", "list_no": 513, "set_code": "UAL9", "name": "Shubham Ranjane", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-514", "list_no": 514, "set_code": "UAL9", "name": "Tom Rogers", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-515", "list_no": 515, "set_code": "UAL9", "name": "Johannes Smit", "country": "Namibia", "role": "all-rounder", "category": "associate", "base_price_lakh": 20},
            {"id": "2022-516", "list_no": 516, "set_code": "UAL9", "name": "Sagar Trivedi", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-517", "list_no": 517, "set_code": "UAL9", "name": "Harsh Tyagi", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-518", "list_no": 518, "set_code": "UAL9", "name": "R. Vivek", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-519", "list_no": 519, "set_code": "UAL9", "name": "R.Sonu Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 56,
          "players": [
            {"id": "2022-520", "list_no": 520, "set_code": "UFA9", "name": "V. Athisayaraj", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-521", "list_no": 521, "set_code": "UFA9", "name": "Ottneil Baartman", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-522", "list_no": 522, "set_code": "UFA9", "name": "M.B. Darshan", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-523", "list_no": 523, "set_code": "UFA9", "name": "V. Gowtham", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-524", "list_no": 524, "set_code": "UFA9", "name": "Khwezi Gumede", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-525", "list_no": 525, "set_code": "UFA9", "name": "Liam Guthrie", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-526", "list_no": 526, "set_code": "UFA9", "name": "Liam Hatcher", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 57,
          "players": [
            {"id": "2022-527", "list_no": 527, "set_code": "UAL10", "name": "Jay Bista", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-528", "list_no": 528, "set_code": "UAL10", "name": "Saurav Chuahan", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-529", "list_no": 529, "set_code": "UAL10", "name": "Tajinder Dhillon", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-530", "list_no": 530, "set_code": "UAL10", "name": "Dikshanshu Negi", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-531", "list_no": 531, "set_code": "UAL10", "name": "Abhishek Raut", "country": "India", "association": "OCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-532", "list_no": 532, "set_code": "UAL10", "name": "K.V. Sasikanth", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-533", "list_no": 533, "set_code": "UAL10", "name": "Bharat Sharma", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-534", "list_no": 534, "set_code": "UAL10", "name": "Shivam Sharma", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-535", "list_no": 535, "set_code": "UAL10", "name": "Arjun Tendulkar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-536", "list_no": 536, "set_code": "UAL10", "name": "Amit Yadav", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 58,
          "players": [
            {"id": "2022-537", "list_no": 537, "set_code": "UAL11", "name": "Manoj Bhandage", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-538", "list_no": 538, "set_code": "UAL11", "name": "Arun Chaprana", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-539", "list_no": 539, "set_code": "UAL11", "name": "Ajay Dev Goud", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-540", "list_no": 540, "set_code": "UAL11", "name": "Divyang Hinganekar", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-541", "list_no": 541, "set_code": "UAL11", "name": "Azim Kazi", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-542", "list_no": 542, "set_code": "UAL11", "name": "Sujit Nayak", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-543", "list_no": 543, "set_code": "UAL11", "name": "Parth Sahani", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-544", "list_no": 544, "set_code": "UAL11", "name": "Ashutosh Sharma", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-545", "list_no": 545, "set_code": "UAL11", "name": "Vivrant Sharma", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-546", "list_no": 546, "set_code": "UAL11", "name": "Kumar Kartikeya Singh", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 59,
          "players": [
            {"id": "2022-547", "list_no": 547, "set_code": "UAL12", "name": "Ravi Chauhan", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-548", "list_no": 548, "set_code": "UAL12", "name": "Shubham Garhwal", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-549", "list_no": 549, "set_code": "UAL12", "name": "Shafiqullah Ghafari", "country": "Afghanistan", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-550", "list_no": 550, "set_code": "UAL12", "name": "M. Mohammed", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-551", "list_no": 551, "set_code": "UAL12", "name": "Pulkit Narang", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-552", "list_no": 552, "set_code": "UAL12", "name": "Pradosh Paul", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-553", "list_no": 553, "set_code": "UAL12", "name": "Pushpendra Singh Rathore", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-554", "list_no": 554, "set_code": "UAL12", "name": "Jason Sangha", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-555", "list_no": 555, "set_code": "UAL12", "name": "Purnank Tyagi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-556", "list_no": 556, "set_code": "UAL12", "name": "Samarth Vyas", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 60,
          "players": [
            {"id": "2022-557", "list_no": 557, "set_code": "UAL13", "name": "Duan Jansen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-558", "list_no": 558, "set_code": "UAL13", "name": "Dev Lakra", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-559", "list_no": 559, "set_code": "UAL13", "name": "Ajay Mandal", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-560", "list_no": 560, "set_code": "UAL13", "name": "Lakhan Raja", "country": "India", "association": "BICA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-561", "list_no": 561, "set_code": "UAL13", "name": "Girinath Reddy", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-562", "list_no": 562, "set_code": "UAL13", "name": "Siddhant Sharma", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-563", "list_no": 563, "set_code": "UAL13", "name": "Matthew Short", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-564", "list_no": 564, "set_code": "UAL13", "name": "Anunay Singh", "country": "India", "association": "BICA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-565", "list_no": 565, "set_code": "UAL13", "name": "Saurin Thakar", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-566", "list_no": 566, "set_code": "UAL13", "name": "Nyeem Young", "country": "West Indies", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 61,
          "players": [
            {"id": "2022-567", "list_no": 567, "set_code": "UAL14", "name": "Yuvraj Chaudhary", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-568", "list_no": 568, "set_code": "UAL14", "name": "Khizar Dafedar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-569", "list_no": 569, "set_code": "UAL14", "name": "Sahil Dhiwan", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-570", "list_no": 570, "set_code": "UAL14", "name": "Arjit Gupta", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-571", "list_no": 571, "set_code": "UAL14", "name": "Mickil Jaiswal", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-572", "list_no": 572, "set_code": "UAL14", "name": "Ryan John", "country": "West Indies", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-573", "list_no": 573, "set_code": "UAL14", "name": "J. Kousik", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-574", "list_no": 574, "set_code": "UAL14", "name": "Jitender Pal", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-575", "list_no": 575, "set_code": "UAL14", "name": "Jonty Sidhu", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-576", "list_no": 576, "set_code": "UAL14", "name": "Yashovardhan Singh", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-577", "list_no": 577, "set_code": "UAL14", "name": "Beyers Swanepoel", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-578", "list_no": 578, "set_code": "UAL14", "name": "Pranshu Vijayran", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 62,
          "players": [
            {"id": "2022-579", "list_no": 579, "set_code": "UAL15", "name": "Ishan Afridi", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-580", "list_no": 580, "set_code": "UAL15", "name": "Mohammed Afridi", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-581", "list_no": 581, "set_code": "UAL15", "name": "Prerit Agrawal", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-582", "list_no": 582, "set_code": "UAL15", "name": "Aidan Cahill", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-583", "list_no": 583, "set_code": "UAL15", "name": "Mark Deyal", "country": "West Indies", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-584", "list_no": 584, "set_code": "UAL15", "name": "Nidhish Rajagopal", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-585", "list_no": 585, "set_code": "UAL15", "name": "Bavanaka Sandeep", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-586", "list_no": 586, "set_code": "UAL15", "name": "Safyaan Sharif", "country": "Scotland", "role": "all-rounder", "category": "associate", "base_price_lakh": 20},
            {"id": "2022-587", "list_no": 587, "set_code": "UAL15", "name": "Henry Shipley", "country": "New Zealand", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-588", "list_no": 588, "set_code": "UAL15", "name": "Maxwell Swaminathan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-589", "list_no": 589, "set_code": "UAL15", "name": "Johan Van Dyk", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2022-590", "list_no": 590, "set_code": "UAL15", "name": "Dunith Wellalage", "country": "Sri Lanka", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        }
      ],
      "supplemental_players": [
        {"id": "2022-supp-01", "list_no": null, "set_code": null, "name": "Agnivesh Ayachi", "country": "India", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-02", "list_no": null, "set_code": null, "name": "Aaron Hardie", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-03", "list_no": null, "set_code": null, "name": "Lance Morris", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-04", "list_no": null, "set_code": null, "name": "Nivethan Radhakrishnan", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-05", "list_no": null, "set_code": null, "name": "Rohan Rana", "country": "India", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-06", "list_no": null, "set_code": null, "name": "Nitish Kumar Reddy", "country": "India", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-07", "list_no": null, "set_code": null, "name": "Hardik Tamore", "country": "India", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-08", "list_no": null, "set_code": null, "name": "Mihir Hirwani", "country": "India", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-09", "list_no": null, "set_code": null, "name": "Sairaj Patil", "country": "India", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2022-supp-10", "list_no": null, "set_code": null, "name": "Monu Kumar", "country": "India", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
      ],
      "source_note": "GT and LSG begin with three pre-auction draft picks each. The original 590-entry book was expanded by ten. Deepak Hooda moved from set 8 to set 3 and his opening price rose to ₹75 lakh after his India debut.",
      "sources": [
        {"title": "IPL auction catalogue", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/5a9Jjr2pOxoxPeqFeF4wZJ/d87c274a1e1e0b7b2c1f691bd1720342/IPL2022PlayerAuction_List_Sets.pdf"},
        {"title": "IPL opening purses and slots", "url": "https://www.iplt20.com/news/article/ipl-2022-player-auction-list-announced"},
        {"title": "IPL original eight squads", "url": "https://www.iplt20.com/news/article/vivo-ipl-2022-player-retention"},
        {"title": "GT and LSG draft picks", "url": "https://indianexpress.com/article/sports/cricket/new-ipl-teams-draft-picks-hardik-kl-rahul-7736026/"},
        {"title": "Ten late registrations", "url": "https://www.thedailystar.net/sports/cricket/news/ten-players-added-ipl-auction-register-2960121"},
        {"title": "Supplementary player roles and reserve prices", "url": "https://www.insidesport.in/?p=276019"},
        {"title": "Hooda set and price amendment", "url": "https://www.onmanorama.com/sports/cricket/2022/02/12/ipl-2022-auction-deepak-hooda-upgraded-to-capped-category.html"}
      ]
    },
    "2023": {
      "season": 2023,
      "auction_dates": ["2022-12-23"],
      "venue": "Kochi",
      "auction_type": "mini",
      "pool_status": "published",
      "initial_shortlist_count": 405,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 2045,
          "squad_count": 18,
          "overseas_count": 6,
          "open_slots": 7,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Ambati Rayudu", "overseas": false, "entry": "retained"},
            {"name": "Deepak Chahar", "overseas": false, "entry": "retained"},
            {"name": "Devon Conway", "overseas": true, "entry": "retained"},
            {"name": "Dwaine Pretorius", "overseas": true, "entry": "retained"},
            {"name": "Maheesh Theekshana", "overseas": true, "entry": "retained"},
            {"name": "Matheesha Pathirana", "overseas": true, "entry": "retained"},
            {"name": "Mitchell Santner", "overseas": true, "entry": "retained"},
            {"name": "Moeen Ali", "overseas": true, "entry": "retained"},
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"},
            {"name": "Mukesh Choudhary", "overseas": false, "entry": "retained"},
            {"name": "Prashant Solanki", "overseas": false, "entry": "retained"},
            {"name": "Rajvardhan Hangargekar", "overseas": false, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Shivam Dube", "overseas": false, "entry": "retained"},
            {"name": "Simarjeet Singh", "overseas": false, "entry": "retained"},
            {"name": "Subhranshu Senapati", "overseas": false, "entry": "retained"},
            {"name": "Tushar Deshpande", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 1945,
          "squad_count": 20,
          "overseas_count": 6,
          "open_slots": 5,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Aman Khan", "overseas": false, "entry": "trade"},
            {"name": "Anrich Nortje", "overseas": true, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "Chetan Sakariya", "overseas": false, "entry": "retained"},
            {"name": "David Warner", "overseas": true, "entry": "retained"},
            {"name": "Kamlesh Nagarkoti", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "retained"},
            {"name": "Lalit Yadav", "overseas": false, "entry": "retained"},
            {"name": "Lungisani Ngidi", "overseas": true, "entry": "retained"},
            {"name": "Mitchell Marsh", "overseas": true, "entry": "retained"},
            {"name": "Mustafizur Rahman", "overseas": true, "entry": "retained"},
            {"name": "Pravin Dubey", "overseas": false, "entry": "retained"},
            {"name": "Prithvi Shaw", "overseas": false, "entry": "retained"},
            {"name": "Ripal Patel", "overseas": false, "entry": "retained"},
            {"name": "Rishabh Pant", "overseas": false, "entry": "retained"},
            {"name": "Rovman Powell", "overseas": true, "entry": "retained"},
            {"name": "Sarfaraz Khan", "overseas": false, "entry": "retained"},
            {"name": "Syed Khaleel Ahmed", "overseas": false, "entry": "retained"},
            {"name": "Vicky Ostwal", "overseas": false, "entry": "retained"},
            {"name": "Yash Dhull", "overseas": false, "entry": "retained"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 1925,
          "squad_count": 18,
          "overseas_count": 5,
          "open_slots": 7,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Abhinav Sadarangani", "overseas": false, "entry": "retained"},
            {"name": "Alzarri Joseph", "overseas": true, "entry": "retained"},
            {"name": "B. Sai Sudharsan", "overseas": false, "entry": "retained"},
            {"name": "Darshan Nalkande", "overseas": false, "entry": "retained"},
            {"name": "David Miller", "overseas": true, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "retained"},
            {"name": "Jayant Yadav", "overseas": false, "entry": "retained"},
            {"name": "Matthew Wade", "overseas": true, "entry": "retained"},
            {"name": "Mohammad Shami", "overseas": false, "entry": "retained"},
            {"name": "Noor Ahmad", "overseas": true, "entry": "retained"},
            {"name": "Pradeep Sangwan", "overseas": false, "entry": "retained"},
            {"name": "R. Sai Kishore", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Vijay Shankar", "overseas": false, "entry": "retained"},
            {"name": "Wriddhiman Saha", "overseas": false, "entry": "retained"},
            {"name": "Yash Dayal", "overseas": false, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 705,
          "squad_count": 14,
          "overseas_count": 5,
          "open_slots": 11,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Andre Russell", "overseas": true, "entry": "retained"},
            {"name": "Anukul Roy", "overseas": false, "entry": "retained"},
            {"name": "Harshit Rana", "overseas": false, "entry": "retained"},
            {"name": "Lockie Ferguson", "overseas": true, "entry": "trade"},
            {"name": "Nitish Rana", "overseas": false, "entry": "retained"},
            {"name": "Rahmanullah Gurbaz", "overseas": true, "entry": "trade"},
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Shardul Thakur", "overseas": false, "entry": "trade"},
            {"name": "Shreyas Iyer", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Tim Southee", "overseas": true, "entry": "retained"},
            {"name": "Umesh Yadav", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"},
            {"name": "Venkatesh Iyer", "overseas": false, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 2335,
          "squad_count": 15,
          "overseas_count": 4,
          "open_slots": 10,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Avesh Khan", "overseas": false, "entry": "retained"},
            {"name": "Ayush Badoni", "overseas": false, "entry": "retained"},
            {"name": "Deepak Hooda", "overseas": false, "entry": "retained"},
            {"name": "K. Gowtham", "overseas": false, "entry": "retained"},
            {"name": "Karan Sharma", "overseas": false, "entry": "retained"},
            {"name": "KL Rahul", "overseas": false, "entry": "retained"},
            {"name": "Krunal Pandya", "overseas": false, "entry": "retained"},
            {"name": "Kyle Mayers", "overseas": true, "entry": "retained"},
            {"name": "Manan Vohra", "overseas": false, "entry": "retained"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "retained"},
            {"name": "Mark Wood", "overseas": true, "entry": "retained"},
            {"name": "Mayank Yadav", "overseas": false, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"},
            {"name": "Quinton De Kock", "overseas": true, "entry": "retained"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 2055,
          "squad_count": 16,
          "overseas_count": 5,
          "open_slots": 9,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Akash Madhwal", "overseas": false, "entry": "retained"},
            {"name": "Arjun Tendulkar", "overseas": false, "entry": "retained"},
            {"name": "Dewald Brevis", "overseas": true, "entry": "retained"},
            {"name": "Hrithik Shokeen", "overseas": false, "entry": "retained"},
            {"name": "Ishan Kishan", "overseas": false, "entry": "retained"},
            {"name": "Jason Behrendorff", "overseas": true, "entry": "trade"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Jofra Archer", "overseas": true, "entry": "retained"},
            {"name": "Kumar Kartikeya Singh", "overseas": false, "entry": "retained"},
            {"name": "Mohd. Arshad Khan", "overseas": false, "entry": "retained"},
            {"name": "N. Tilak Varma", "overseas": false, "entry": "retained"},
            {"name": "Ramandeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Tim David", "overseas": true, "entry": "retained"},
            {"name": "Tristan Stubbs", "overseas": true, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 3220,
          "squad_count": 16,
          "overseas_count": 5,
          "open_slots": 9,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Shikhar Dhawan", "overseas": false, "entry": "retained"},
            {"name": "Shahrukh Khan", "overseas": false, "entry": "retained"},
            {"name": "Rahul Chahar", "overseas": false, "entry": "retained"},
            {"name": "Arshdeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Brar", "overseas": false, "entry": "retained"},
            {"name": "Raj Angad Bawa", "overseas": false, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"},
            {"name": "Rishi Dhawan", "overseas": false, "entry": "retained"},
            {"name": "Jitesh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Baltej Singh Dhanda", "overseas": false, "entry": "retained"},
            {"name": "Atharva Taide", "overseas": false, "entry": "retained"},
            {"name": "Liam Livingstone", "overseas": true, "entry": "retained"},
            {"name": "Kagiso Rabada", "overseas": true, "entry": "retained"},
            {"name": "Jonny Bairstow", "overseas": true, "entry": "retained"},
            {"name": "Nathan Ellis", "overseas": true, "entry": "retained"},
            {"name": "Bhanuka Rajapakse", "overseas": true, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 1320,
          "squad_count": 16,
          "overseas_count": 4,
          "open_slots": 9,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Devdutt Padikkal", "overseas": false, "entry": "retained"},
            {"name": "Dhruv Jurel", "overseas": false, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "K.C Cariappa", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Sen", "overseas": false, "entry": "retained"},
            {"name": "Kuldip Yadav", "overseas": false, "entry": "retained"},
            {"name": "Navdeep Saini", "overseas": false, "entry": "retained"},
            {"name": "Obed Mccoy", "overseas": true, "entry": "retained"},
            {"name": "Prasidh Krishna", "overseas": false, "entry": "retained"},
            {"name": "R. Ashwin", "overseas": false, "entry": "retained"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Shimron Hetmyer", "overseas": true, "entry": "retained"},
            {"name": "Trent Boult", "overseas": true, "entry": "retained"},
            {"name": "Yashasvi Jaiswal", "overseas": false, "entry": "retained"},
            {"name": "Yuzvendra Chahal", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bangalore",
          "purse_lakh": 875,
          "squad_count": 18,
          "overseas_count": 6,
          "open_slots": 7,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Akash Deep", "overseas": false, "entry": "retained"},
            {"name": "Anuj Rawat", "overseas": false, "entry": "retained"},
            {"name": "David Willey", "overseas": true, "entry": "retained"},
            {"name": "Dinesh Karthik", "overseas": false, "entry": "retained"},
            {"name": "Faf Du Plessis", "overseas": true, "entry": "retained"},
            {"name": "Finn Allen", "overseas": true, "entry": "retained"},
            {"name": "Glenn Maxwell", "overseas": true, "entry": "retained"},
            {"name": "Harshal Patel", "overseas": false, "entry": "retained"},
            {"name": "Josh Hazlewood", "overseas": true, "entry": "retained"},
            {"name": "Karn Sharma", "overseas": false, "entry": "retained"},
            {"name": "Mahipal Lomror", "overseas": false, "entry": "retained"},
            {"name": "Mohammed Siraj", "overseas": false, "entry": "retained"},
            {"name": "Rajat Patidar", "overseas": false, "entry": "retained"},
            {"name": "Shahbaz Ahamad", "overseas": false, "entry": "retained"},
            {"name": "Siddharth Kaul", "overseas": false, "entry": "retained"},
            {"name": "Suyash Prabhudessai", "overseas": false, "entry": "retained"},
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Wanindu Hasaranga", "overseas": true, "entry": "retained"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 4225,
          "squad_count": 12,
          "overseas_count": 4,
          "open_slots": 13,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"},
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Aiden Markram", "overseas": true, "entry": "retained"},
            {"name": "Bhuvneshwar Kumar", "overseas": false, "entry": "retained"},
            {"name": "Fazalhaq Farooqi", "overseas": true, "entry": "retained"},
            {"name": "Glenn Phillips", "overseas": true, "entry": "retained"},
            {"name": "Kartik Tyagi", "overseas": false, "entry": "retained"},
            {"name": "Marco Jansen", "overseas": true, "entry": "retained"},
            {"name": "Rahul Tripathi", "overseas": false, "entry": "retained"},
            {"name": "T. Natarajan", "overseas": false, "entry": "retained"},
            {"name": "Umran Malik", "overseas": false, "entry": "retained"},
            {"name": "Washington Sundar", "overseas": false, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 405,
      "opening_pool_count": 405,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2023-001", "list_no": 1, "set_code": "BA1", "name": "Mayank Agarwal", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-002", "list_no": 2, "set_code": "BA1", "name": "Harry Brook", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-003", "list_no": 3, "set_code": "BA1", "name": "Ajinkya Rahane", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-004", "list_no": 4, "set_code": "BA1", "name": "Joe Root", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-005", "list_no": 5, "set_code": "BA1", "name": "Rilee Rossouw", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-006", "list_no": 6, "set_code": "BA1", "name": "Kane Williamson", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2023-007", "list_no": 7, "set_code": "AL1", "name": "Sam Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-008", "list_no": 8, "set_code": "AL1", "name": "Cameron Green", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-009", "list_no": 9, "set_code": "AL1", "name": "Shakib Al Hasan", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-010", "list_no": 10, "set_code": "AL1", "name": "Jason Holder", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-011", "list_no": 11, "set_code": "AL1", "name": "Sikandar Raza", "country": "Zimbabwe", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-012", "list_no": 12, "set_code": "AL1", "name": "Odean Smith", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-013", "list_no": 13, "set_code": "AL1", "name": "Ben Stokes", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2023-014", "list_no": 14, "set_code": "WK1", "name": "Tom Banton", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-015", "list_no": 15, "set_code": "WK1", "name": "Litton Das", "country": "Bangladesh", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-016", "list_no": 16, "set_code": "WK1", "name": "Heinrich Klaasen", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-017", "list_no": 17, "set_code": "WK1", "name": "Kusal Mendis", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-018", "list_no": 18, "set_code": "WK1", "name": "Nicholas Pooran", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-019", "list_no": 19, "set_code": "WK1", "name": "Phil Salt", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2023-020", "list_no": 20, "set_code": "FA1", "name": "Chris Jordan", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-021", "list_no": 21, "set_code": "FA1", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-022", "list_no": 22, "set_code": "FA1", "name": "Jhye Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-023", "list_no": 23, "set_code": "FA1", "name": "Ishant Sharma", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-024", "list_no": 24, "set_code": "FA1", "name": "Reece Topley", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-025", "list_no": 25, "set_code": "FA1", "name": "Jaydev Unadkat", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2023-026", "list_no": 26, "set_code": "SP1", "name": "Akeal Hosein", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-027", "list_no": 27, "set_code": "SP1", "name": "Mayank Markande", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-028", "list_no": 28, "set_code": "SP1", "name": "Mujeeb Rahman", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-029", "list_no": 29, "set_code": "SP1", "name": "Adil Rashid", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-030", "list_no": 30, "set_code": "SP1", "name": "Tabraiz Shamsi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-031", "list_no": 31, "set_code": "SP1", "name": "Adam Zampa", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2023-032", "list_no": 32, "set_code": "UBA1", "name": "Shubham Khajuria", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-033", "list_no": 33, "set_code": "UBA1", "name": "Rohan Kunnummal", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-034", "list_no": 34, "set_code": "UBA1", "name": "Chethan L.R.", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-035", "list_no": 35, "set_code": "UBA1", "name": "Shaik Rasheed", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-036", "list_no": 36, "set_code": "UBA1", "name": "Anmolpreet Singh", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-037", "list_no": 37, "set_code": "UBA1", "name": "Himmat Singh", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2023-038", "list_no": 38, "set_code": "UAL1", "name": "Corbin Bosch", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-039", "list_no": 39, "set_code": "UAL1", "name": "Priyam Garg", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-040", "list_no": 40, "set_code": "UAL1", "name": "Saurabh Kumar", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-041", "list_no": 41, "set_code": "UAL1", "name": "Vivrant Sharma", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-042", "list_no": 42, "set_code": "UAL1", "name": "Nishant Sindhu", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-043", "list_no": 43, "set_code": "UAL1", "name": "Sanvir Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-044", "list_no": 44, "set_code": "UAL1", "name": "Shashank Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-045", "list_no": 45, "set_code": "UAL1", "name": "Samarth Vyas", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2023-046", "list_no": 46, "set_code": "UWK1", "name": "K.S. Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-047", "list_no": 47, "set_code": "UWK1", "name": "Mohammed Azharuddeen", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-048", "list_no": 48, "set_code": "UWK1", "name": "Dinesh Bana", "country": "India", "association": "HCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-049", "list_no": 49, "set_code": "UWK1", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-050", "list_no": 50, "set_code": "UWK1", "name": "N. Jagadeesan", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-051", "list_no": 51, "set_code": "UWK1", "name": "Sumit Kumar", "country": "India", "association": "HCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-052", "list_no": 52, "set_code": "UWK1", "name": "Upendra Singh Yadav", "country": "India", "association": "RSPB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2023-053", "list_no": 53, "set_code": "UFA1", "name": "Vaibhav Arora", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-054", "list_no": 54, "set_code": "UFA1", "name": "K.M. Asif", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2023-055", "list_no": 55, "set_code": "UFA1", "name": "Mukesh Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-056", "list_no": 56, "set_code": "UFA1", "name": "Shivam Mavi", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-057", "list_no": 57, "set_code": "UFA1", "name": "Lance Morris", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2023-058", "list_no": 58, "set_code": "UFA1", "name": "Yash Thakur", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-059", "list_no": 59, "set_code": "UFA1", "name": "Mujtaba Yousuf", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2023-060", "list_no": 60, "set_code": "USP1", "name": "Murugan Ashwin", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-061", "list_no": 61, "set_code": "USP1", "name": "Chintal Gandhi", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-062", "list_no": 62, "set_code": "USP1", "name": "Shreyas Gopal", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-063", "list_no": 63, "set_code": "USP1", "name": "S Midhun", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-064", "list_no": 64, "set_code": "USP1", "name": "Izharulhuq Naveed", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-065", "list_no": 65, "set_code": "USP1", "name": "Himanshu Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2023-066", "list_no": 66, "set_code": "BA2", "name": "Travis Head", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-067", "list_no": 67, "set_code": "BA2", "name": "Will Jacks", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-068", "list_no": 68, "set_code": "BA2", "name": "Dawid Malan", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-069", "list_no": 69, "set_code": "BA2", "name": "Manish Pandey", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-070", "list_no": 70, "set_code": "BA2", "name": "Sherfane Rutherford", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-071", "list_no": 71, "set_code": "BA2", "name": "Mandeep Singh", "country": "India", "association": "PCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-072", "list_no": 72, "set_code": "BA2", "name": "Paul Stirling", "country": "Ireland", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-073", "list_no": 73, "set_code": "BA2", "name": "Rassie Van Der Dussen", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2023-074", "list_no": 74, "set_code": "AL2", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-075", "list_no": 75, "set_code": "AL2", "name": "Mohammad Nabi", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-076", "list_no": 76, "set_code": "AL2", "name": "Jimmy Neesham", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-077", "list_no": 77, "set_code": "AL2", "name": "Wayne Parnell", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-078", "list_no": 78, "set_code": "AL2", "name": "Daniel Sams", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-079", "list_no": 79, "set_code": "AL2", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-080", "list_no": 80, "set_code": "AL2", "name": "Romario Shepherd", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2023-081", "list_no": 81, "set_code": "FA2", "name": "Taskin Ahmed", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-082", "list_no": 82, "set_code": "FA2", "name": "Dushmanta Chameera", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-083", "list_no": 83, "set_code": "FA2", "name": "Kyle Jamieson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-084", "list_no": 84, "set_code": "FA2", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-085", "list_no": 85, "set_code": "FA2", "name": "Blessing Muzarabani", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-086", "list_no": 86, "set_code": "FA2", "name": "Sandeep Sharma", "country": "India", "association": "UTCA", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2023-087", "list_no": 87, "set_code": "WK2", "name": "Johnson Charles", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-088", "list_no": 88, "set_code": "WK2", "name": "Andre Fletcher", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-089", "list_no": 89, "set_code": "WK2", "name": "Shai Hope", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-090", "list_no": 90, "set_code": "WK2", "name": "Tom Latham", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-091", "list_no": 91, "set_code": "WK2", "name": "Ben Mcdermott", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-092", "list_no": 92, "set_code": "WK2", "name": "Joshua Philippe", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-093", "list_no": 93, "set_code": "WK2", "name": "Lorcan Tucker", "country": "Ireland", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2023-094", "list_no": 94, "set_code": "SP2", "name": "Piyush Chawla", "country": "India", "association": "GUCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-095", "list_no": 95, "set_code": "SP2", "name": "Amit Mishra", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-096", "list_no": 96, "set_code": "SP2", "name": "Shahbaz Nadeem", "country": "India", "association": "JSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-097", "list_no": 97, "set_code": "SP2", "name": "Ish Sodhi", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2023-098", "list_no": 98, "set_code": "UBA2", "name": "Sachin Baby", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-099", "list_no": 99, "set_code": "UBA2", "name": "Harpreet Bhatia", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-100", "list_no": 100, "set_code": "UBA2", "name": "Ashwin Hebbar", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-101", "list_no": 101, "set_code": "UBA2", "name": "Pukhraj Mann", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-102", "list_no": 102, "set_code": "UBA2", "name": "Akshat Raghuwanshi", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-103", "list_no": 103, "set_code": "UBA2", "name": "Himanshu Rana", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-104", "list_no": 104, "set_code": "UBA2", "name": "Shoun Roger", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-105", "list_no": 105, "set_code": "UBA2", "name": "Virat Singh", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-106", "list_no": 106, "set_code": "UBA2", "name": "Will Smeed", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-107", "list_no": 107, "set_code": "UBA2", "name": "Apoorv Wankhade", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2023-108", "list_no": 108, "set_code": "UAL2", "name": "Manoj Bhandage", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-109", "list_no": 109, "set_code": "UAL2", "name": "Gerald Coetzee", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-110", "list_no": 110, "set_code": "UAL2", "name": "Mayank Dagar", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-111", "list_no": 111, "set_code": "UAL2", "name": "Duan Jansen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-112", "list_no": 112, "set_code": "UAL2", "name": "Evan Jones", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-113", "list_no": 113, "set_code": "UAL2", "name": "Prerak Mankad", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-114", "list_no": 114, "set_code": "UAL2", "name": "Abid Mushtaq", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-115", "list_no": 115, "set_code": "UAL2", "name": "Suryansh Shedge", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-116", "list_no": 116, "set_code": "UAL2", "name": "Jagadeesha Suchith", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-117", "list_no": 117, "set_code": "UAL2", "name": "Akash Vashisht", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2023-118", "list_no": 118, "set_code": "UWK2", "name": "Ricky Bhui", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-119", "list_no": 119, "set_code": "UWK2", "name": "Donovan Ferreira", "country": "South Africa", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-120", "list_no": 120, "set_code": "UWK2", "name": "Baba Indrajith", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-121", "list_no": 121, "set_code": "UWK2", "name": "Sheldon Jackson", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-122", "list_no": 122, "set_code": "UWK2", "name": "Aryan Juyal", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-123", "list_no": 123, "set_code": "UWK2", "name": "Urvil Patel", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-124", "list_no": 124, "set_code": "UWK2", "name": "Kirant Shinde", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-125", "list_no": 125, "set_code": "UWK2", "name": "Luvnith Sisodia", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-126", "list_no": 126, "set_code": "UWK2", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-127", "list_no": 127, "set_code": "UWK2", "name": "Vishnu Vinod", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2023-128", "list_no": 128, "set_code": "UFA2", "name": "Aniket Choudhary", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2023-129", "list_no": 129, "set_code": "UFA2", "name": "Vidwath Kaverappa", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-130", "list_no": 130, "set_code": "UFA2", "name": "Rajan Kumar", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-131", "list_no": 131, "set_code": "UFA2", "name": "Ravi Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-132", "list_no": 132, "set_code": "UFA2", "name": "Sushant Mishra", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-133", "list_no": 133, "set_code": "UFA2", "name": "Arzan Nagwaswalla", "country": "India", "association": "GUCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-134", "list_no": 134, "set_code": "UFA2", "name": "Ishan Porel", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-135", "list_no": 135, "set_code": "UFA2", "name": "Akash Singh", "country": "India", "association": "NCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-136", "list_no": 136, "set_code": "UFA2", "name": "Basil Thampi", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-137", "list_no": 137, "set_code": "UFA2", "name": "Paul Van Meekeren", "country": "Netherlands", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2023-138", "list_no": 138, "set_code": "UFA2", "name": "Vyshak Vijay Kumar", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 20,
          "players": [
            {"id": "2023-139", "list_no": 139, "set_code": "USP2", "name": "S.Ajith Ram", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-140", "list_no": 140, "set_code": "USP2", "name": "Satyajeet Bachhav", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-141", "list_no": 141, "set_code": "USP2", "name": "Tejas Baroka", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-142", "list_no": 142, "set_code": "USP2", "name": "Yuvraj Chudasama", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-143", "list_no": 143, "set_code": "USP2", "name": "Peter Hatzoglou", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-144", "list_no": 144, "set_code": "USP2", "name": "Karthik Meiyappan", "country": "UAE", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2023-145", "list_no": 145, "set_code": "USP2", "name": "Suyash Sharma", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-146", "list_no": 146, "set_code": "USP2", "name": "Shivam Sharma", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 21,
          "players": [
            {"id": "2023-147", "list_no": 147, "set_code": "BA3", "name": "Reeza Hendricks", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-148", "list_no": 148, "set_code": "BA3", "name": "Christiaan Jonker", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-149", "list_no": 149, "set_code": "BA3", "name": "Brandon King", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-150", "list_no": 150, "set_code": "BA3", "name": "Chris Lynn", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-151", "list_no": 151, "set_code": "BA3", "name": "Karun Nair", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-152", "list_no": 152, "set_code": "BA3", "name": "Pathum Nissaanka", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-153", "list_no": 153, "set_code": "BA3", "name": "Jason Roy", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-154", "list_no": 154, "set_code": "BA3", "name": "Gurkeerat Singh", "country": "India", "association": "PCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-155", "list_no": 155, "set_code": "BA3", "name": "Harry Tector", "country": "Ireland", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-156", "list_no": 156, "set_code": "BA3", "name": "Najibullah Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 22,
          "players": [
            {"id": "2023-157", "list_no": 157, "set_code": "AL3", "name": "Sean Abbott", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-158", "list_no": 158, "set_code": "AL3", "name": "Qais Ahmad", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-159", "list_no": 159, "set_code": "AL3", "name": "Charith Asalanka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-160", "list_no": 160, "set_code": "AL3", "name": "Michael Bracewell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-161", "list_no": 161, "set_code": "AL3", "name": "Dominic Drakes", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-162", "list_no": 162, "set_code": "AL3", "name": "George Garton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-163", "list_no": 163, "set_code": "AL3", "name": "Chamika Karunaratne", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-164", "list_no": 164, "set_code": "AL3", "name": "Jamie Overton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-165", "list_no": 165, "set_code": "AL3", "name": "Sandeep Warrier", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 23,
          "players": [
            {"id": "2023-166", "list_no": 166, "set_code": "FA3", "name": "Ben Dwarshuis", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-167", "list_no": 167, "set_code": "FA3", "name": "Richard Gleeson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-168", "list_no": 168, "set_code": "FA3", "name": "Naveen Ul Haq", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-169", "list_no": 169, "set_code": "FA3", "name": "Lahiru Kumara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-170", "list_no": 170, "set_code": "FA3", "name": "Joshua Little", "country": "Ireland", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-171", "list_no": 171, "set_code": "FA3", "name": "Dilshan Madushanka", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-172", "list_no": 172, "set_code": "FA3", "name": "Mohit Sharma", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-173", "list_no": 173, "set_code": "FA3", "name": "Billy Stanlake", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-174", "list_no": 174, "set_code": "FA3", "name": "Andrew Tye", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-175", "list_no": 175, "set_code": "FA3", "name": "Luke Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 24,
          "players": [
            {"id": "2023-176", "list_no": 176, "set_code": "UBA3", "name": "Priyansh Arya", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-177", "list_no": 177, "set_code": "UBA3", "name": "Matthew Breetzke", "country": "South Africa", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-178", "list_no": 178, "set_code": "UBA3", "name": "Shivam Chauhan", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-179", "list_no": 179, "set_code": "UBA3", "name": "Rahul Gahlaut", "country": "India", "association": "SSCB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-180", "list_no": 180, "set_code": "UBA3", "name": "Sudip Gharami", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-181", "list_no": 181, "set_code": "UBA3", "name": "C. Hari Nishaanth", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-182", "list_no": 182, "set_code": "UBA3", "name": "Amandeep Khare", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-183", "list_no": 183, "set_code": "UBA3", "name": "Bhanu Pania", "country": "India", "association": "BCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-184", "list_no": 184, "set_code": "UBA3", "name": "Ekant Sen", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-185", "list_no": 185, "set_code": "UBA3", "name": "Akash Singh", "country": "India", "association": "ARCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 25,
          "players": [
            {"id": "2023-186", "list_no": 186, "set_code": "UAL3", "name": "Himanshu Bisht", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-187", "list_no": 187, "set_code": "UAL3", "name": "Yudhvir Charak", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-188", "list_no": 188, "set_code": "UAL3", "name": "Mickil Jaiswal", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-189", "list_no": 189, "set_code": "UAL3", "name": "Shams Mulani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-190", "list_no": 190, "set_code": "UAL3", "name": "G.Aniketh Reddy", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-191", "list_no": 191, "set_code": "UAL3", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-192", "list_no": 192, "set_code": "UAL3", "name": "M. Siddharth", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-193", "list_no": 193, "set_code": "UAL3", "name": "Swapnil Singh", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-194", "list_no": 194, "set_code": "UAL3", "name": "Tanay Thyagarajann", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-195", "list_no": 195, "set_code": "UAL3", "name": "Sumeet Verma", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-196", "list_no": 196, "set_code": "UAL3", "name": "David Wiese", "country": "Namibia", "role": "all-rounder", "category": "associate", "base_price_lakh": 100},
            {"id": "2023-197", "list_no": 197, "set_code": "UAL3", "name": "Sanjay Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 26,
          "players": [
            {"id": "2023-198", "list_no": 198, "set_code": "UWK3", "name": "Ajitesh Guruswamy", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-199", "list_no": 199, "set_code": "UWK3", "name": "Yash Kothari", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-200", "list_no": 200, "set_code": "UWK3", "name": "Suresh Kumar", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-201", "list_no": 201, "set_code": "UWK3", "name": "Kumar Kushagra", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-202", "list_no": 202, "set_code": "UWK3", "name": "Anmol Malhotra", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-203", "list_no": 203, "set_code": "UWK3", "name": "Robin Minz", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-204", "list_no": 204, "set_code": "UWK3", "name": "Agniv Pan", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-205", "list_no": 205, "set_code": "UWK3", "name": "Priyesh Patel", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-206", "list_no": 206, "set_code": "UWK3", "name": "Mitesh Patel", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-207", "list_no": 207, "set_code": "UWK3", "name": "Abishek Porel", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-208", "list_no": 208, "set_code": "UWK3", "name": "Nitish Kumar Reddy", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-209", "list_no": 209, "set_code": "UWK3", "name": "Bharat Sharma", "country": "India", "association": "CAP", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-210", "list_no": 210, "set_code": "UWK3", "name": "Vivek Singh", "country": "India", "association": "RSPB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-211", "list_no": 211, "set_code": "UWK3", "name": "Abhijeet Tomar", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 27,
          "players": [
            {"id": "2023-212", "list_no": 212, "set_code": "UFA3", "name": "Basit Bashir", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-213", "list_no": 213, "set_code": "UFA3", "name": "Nandre Burger", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-214", "list_no": 214, "set_code": "UFA3", "name": "Rasikh Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-215", "list_no": 215, "set_code": "UFA3", "name": "Sakib Hussain", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-216", "list_no": 216, "set_code": "UFA3", "name": "Waseem Khanday", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-217", "list_no": 217, "set_code": "UFA3", "name": "Ravi Kiran Majeti", "country": "India", "association": "CSCSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-218", "list_no": 218, "set_code": "UFA3", "name": "Lukman Hussain Meriwala", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-219", "list_no": 219, "set_code": "UFA3", "name": "Anuj Raj", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-220", "list_no": 220, "set_code": "UFA3", "name": "Ankit Singh Rajpoot", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-221", "list_no": 221, "set_code": "UFA3", "name": "Avinash Singh", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-222", "list_no": 222, "set_code": "UFA3", "name": "Prince Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-223", "list_no": 223, "set_code": "UFA3", "name": "Prithviraj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 28,
          "players": [
            {"id": "2023-224", "list_no": 224, "set_code": "USP3", "name": "Mushtaq Beg", "country": "India", "association": "OCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-225", "list_no": 225, "set_code": "USP3", "name": "Rocky Bhasker", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-226", "list_no": 226, "set_code": "USP3", "name": "Sanjith Devaraj", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-227", "list_no": 227, "set_code": "USP3", "name": "Raghav Goyal", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-228", "list_no": 228, "set_code": "USP3", "name": "Allah Mohammad", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-229", "list_no": 229, "set_code": "USP3", "name": "Lalit Mohan", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-230", "list_no": 230, "set_code": "USP3", "name": "Bhuwan Rohilla", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-231", "list_no": 231, "set_code": "USP3", "name": "Aman Sharma", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-232", "list_no": 232, "set_code": "USP3", "name": "Manav Suthar", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 29,
          "players": [
            {"id": "2023-233", "list_no": 233, "set_code": "AL4", "name": "Tom Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-234", "list_no": 234, "set_code": "AL4", "name": "Moises Henriques", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-235", "list_no": 235, "set_code": "AL4", "name": "Afif Hossain", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-236", "list_no": 236, "set_code": "AL4", "name": "Scott Kuggeleijn", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-237", "list_no": 237, "set_code": "AL4", "name": "Sisanda Magala", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-238", "list_no": 238, "set_code": "AL4", "name": "Craig Overton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-239", "list_no": 239, "set_code": "AL4", "name": "Darcy Short", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-240", "list_no": 240, "set_code": "AL4", "name": "Dhananjaya Silva", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-241", "list_no": 241, "set_code": "AL4", "name": "Dunith Wellalage", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 30,
          "players": [
            {"id": "2023-242", "list_no": 242, "set_code": "FA4", "name": "Varun Aaron", "country": "India", "association": "BCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-243", "list_no": 243, "set_code": "FA4", "name": "Sheldon Cottrel", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-244", "list_no": 244, "set_code": "FA4", "name": "Nathan Coulter-Nile", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2023-245", "list_no": 245, "set_code": "FA4", "name": "Daryn Dupavillon", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-246", "list_no": 246, "set_code": "FA4", "name": "Matt Henry", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-247", "list_no": 247, "set_code": "FA4", "name": "Dhawal Kulkarni", "country": "India", "association": "MCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-248", "list_no": 248, "set_code": "FA4", "name": "Tymal Mills", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2023-249", "list_no": 249, "set_code": "FA4", "name": "David Payne", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-250", "list_no": 250, "set_code": "FA4", "name": "Barinder Sran", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-251", "list_no": 251, "set_code": "FA4", "name": "Glenton Stuurman", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 31,
          "players": [
            {"id": "2023-252", "list_no": 252, "set_code": "UBA4", "name": "Anirudh Balachander", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-253", "list_no": 253, "set_code": "UBA4", "name": "Gourav Choudhary", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-254", "list_no": 254, "set_code": "UBA4", "name": "Saurav Chuahan", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-255", "list_no": 255, "set_code": "UBA4", "name": "Kumar Deobrat", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-256", "list_no": 256, "set_code": "UBA4", "name": "Chirag Gandhi", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-257", "list_no": 257, "set_code": "UBA4", "name": "Arman Jaffer", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-258", "list_no": 258, "set_code": "UBA4", "name": "Madhav Kaushik", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-259", "list_no": 259, "set_code": "UBA4", "name": "Priyank Panchal", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-260", "list_no": 260, "set_code": "UBA4", "name": "Ayush Pandey", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-261", "list_no": 261, "set_code": "UBA4", "name": "Rohan Patil", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-262", "list_no": 262, "set_code": "UBA4", "name": "Sanjay Ramaswamy", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-263", "list_no": 263, "set_code": "UBA4", "name": "Siddharth Yadav", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 32,
          "players": [
            {"id": "2023-264", "list_no": 264, "set_code": "UAL4", "name": "Rehan Ahmed", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50, "printed_base_price_lakh": 40, "printed_category": "uncapped", "opening_set_no": null, "opening_set_code": null},
            {"id": "2023-265", "list_no": 265, "set_code": "UAL4", "name": "Prayas Barman", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-266", "list_no": 266, "set_code": "UAL4", "name": "Rahul Buddhi", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-267", "list_no": 267, "set_code": "UAL4", "name": "Vaisakh Chandran", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-268", "list_no": 268, "set_code": "UAL4", "name": "Writtick Chatterjee", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-269", "list_no": 269, "set_code": "UAL4", "name": "Prashant Chopra", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-270", "list_no": 270, "set_code": "UAL4", "name": "Harsh Dubey", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-271", "list_no": 271, "set_code": "UAL4", "name": "Tanush Kotian", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-272", "list_no": 272, "set_code": "UAL4", "name": "Ninad Rathva", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-273", "list_no": 273, "set_code": "UAL4", "name": "B. Surya", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-274", "list_no": 274, "set_code": "UAL4", "name": "Jordan Thompson", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-275", "list_no": 275, "set_code": "UAL4", "name": "Shivank Vashisth", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 33,
          "players": [
            {"id": "2023-276", "list_no": 276, "set_code": "UWK4", "name": "Ankush Bains", "country": "India", "association": "HPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-277", "list_no": 277, "set_code": "UWK4", "name": "Christopher Benjamin", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-278", "list_no": 278, "set_code": "UWK4", "name": "Connor Esterhuizen", "country": "South Africa", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-279", "list_no": 279, "set_code": "UWK4", "name": "Mohd Arslan Khan", "country": "India", "association": "UTCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-280", "list_no": 280, "set_code": "UWK4", "name": "Mamidi Krishna", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-281", "list_no": 281, "set_code": "UWK4", "name": "Fazil Makaya", "country": "India", "association": "JKCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-282", "list_no": 282, "set_code": "UWK4", "name": "Akshdeep Nath", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-283", "list_no": 283, "set_code": "UWK4", "name": "Deepak Punia", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-284", "list_no": 284, "set_code": "UWK4", "name": "Kunal Rathore", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-285", "list_no": 285, "set_code": "UWK4", "name": "Ateev Saini", "country": "India", "association": "JKCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-286", "list_no": 286, "set_code": "UWK4", "name": "Bipin Saurabh", "country": "India", "association": "BICA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-287", "list_no": 287, "set_code": "UWK4", "name": "B.R. Sharath", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-288", "list_no": 288, "set_code": "UWK4", "name": "Yashovardhan Singh", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-289", "list_no": 289, "set_code": "UWK4", "name": "Lakshay Thareja", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 34,
          "players": [
            {"id": "2023-290", "list_no": 290, "set_code": "UFA4", "name": "Mohit Avasthi", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-291", "list_no": 291, "set_code": "UFA4", "name": "Ottneil Baartman", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-292", "list_no": 292, "set_code": "UFA4", "name": "Gurnoor Singh Brar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-293", "list_no": 293, "set_code": "UFA4", "name": "Shahrukh Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-294", "list_no": 294, "set_code": "UFA4", "name": "Thomas Helm", "country": "England", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-295", "list_no": 295, "set_code": "UFA4", "name": "Pankaj Jaswal", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-296", "list_no": 296, "set_code": "UFA4", "name": "Venkatesh Muralidhara", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-297", "list_no": 297, "set_code": "UFA4", "name": "Geet Puri", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-298", "list_no": 298, "set_code": "UFA4", "name": "E. Sanketh", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-299", "list_no": 299, "set_code": "UFA4", "name": "Ajay Sarkar", "country": "India", "association": "TCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-300", "list_no": 300, "set_code": "UFA4", "name": "Ashok Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-301", "list_no": 301, "set_code": "UFA4", "name": "Kanwar Singh", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 35,
          "players": [
            {"id": "2023-302", "list_no": 302, "set_code": "AL5", "name": "Fabian Allen", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-303", "list_no": 303, "set_code": "AL5", "name": "Carlos Brathwaite", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2023-304", "list_no": 304, "set_code": "AL5", "name": "Roston Chase", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-305", "list_no": 305, "set_code": "AL5", "name": "Rahkeem Cornwall", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2023-306", "list_no": 306, "set_code": "AL5", "name": "Karim Janat", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-307", "list_no": 307, "set_code": "AL5", "name": "Keshav Maharaj", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-308", "list_no": 308, "set_code": "AL5", "name": "Pawan Negi", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2023-309", "list_no": 309, "set_code": "AL5", "name": "Keemo Paul", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 36,
          "players": [
            {"id": "2023-310", "list_no": 310, "set_code": "UAL5", "name": "Shivam Chaudhary", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-311", "list_no": 311, "set_code": "UAL5", "name": "Ashwin Das", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-312", "list_no": 312, "set_code": "UAL5", "name": "James Fuller", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-313", "list_no": 313, "set_code": "UAL5", "name": "Chirag Jani", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-314", "list_no": 314, "set_code": "UAL5", "name": "Akshay Karnewar", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-315", "list_no": 315, "set_code": "UAL5", "name": "Bhagmender Lather", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-316", "list_no": 316, "set_code": "UAL5", "name": "Lone Muzaffar", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-317", "list_no": 317, "set_code": "UAL5", "name": "Pulkit Narang", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-318", "list_no": 318, "set_code": "UAL5", "name": "Rohit Rayudu", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-319", "list_no": 319, "set_code": "UAL5", "name": "Sameer Rizvi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-320", "list_no": 320, "set_code": "UAL5", "name": "Tunish Sawkar", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-321", "list_no": 321, "set_code": "UAL5", "name": "Sonu Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 37,
          "players": [
            {"id": "2023-322", "list_no": 322, "set_code": "UFA5", "name": "Auqib Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-323", "list_no": 323, "set_code": "UFA5", "name": "Mukhtar Hussain", "country": "India", "association": "ASCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-324", "list_no": 324, "set_code": "UFA5", "name": "Kulwant Khejroliya", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-325", "list_no": 325, "set_code": "UFA5", "name": "Ashwani Kumar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-326", "list_no": 326, "set_code": "UFA5", "name": "Hemant Kumar", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-327", "list_no": 327, "set_code": "UFA5", "name": "Nathan McAndrew", "country": "Australia", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-328", "list_no": 328, "set_code": "UFA5", "name": "Rajesh Mohanty", "country": "India", "association": "OCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-329", "list_no": 329, "set_code": "UFA5", "name": "Ravi Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-330", "list_no": 330, "set_code": "UFA5", "name": "Vikash Singh", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-331", "list_no": 331, "set_code": "UFA5", "name": "Ruben Trumpelmann", "country": "Namibia", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2023-332", "list_no": 332, "set_code": "UFA5", "name": "Koushik Vasuki", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-333", "list_no": 333, "set_code": "UFA5", "name": "Vasu Vats", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 38,
          "players": [
            {"id": "2023-334", "list_no": 334, "set_code": "UAL6", "name": "Shubham Agrawal", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-335", "list_no": 335, "set_code": "UAL6", "name": "Baba Aparajith", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-336", "list_no": 336, "set_code": "UAL6", "name": "Anshul Kamboj", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-337", "list_no": 337, "set_code": "UAL6", "name": "Azim Kazi", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-338", "list_no": 338, "set_code": "UAL6", "name": "Dev Lakra", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-339", "list_no": 339, "set_code": "UAL6", "name": "Ajay Mandal", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-340", "list_no": 340, "set_code": "UAL6", "name": "Abdul P A", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-341", "list_no": 341, "set_code": "UAL6", "name": "Jitender Pal", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-342", "list_no": 342, "set_code": "UAL6", "name": "Ritwik Roy Chowdhury", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-343", "list_no": 343, "set_code": "UAL6", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-344", "list_no": 344, "set_code": "UAL6", "name": "Shubham Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-345", "list_no": 345, "set_code": "UAL6", "name": "Avneesh Sudha", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 39,
          "players": [
            {"id": "2023-346", "list_no": 346, "set_code": "UFA6", "name": "Asad Jamil Ahmed", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-347", "list_no": 347, "set_code": "UFA6", "name": "Bandaru Ayyappa", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-348", "list_no": 348, "set_code": "UFA6", "name": "Aashish Bhatt", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-349", "list_no": 349, "set_code": "UFA6", "name": "McKenny Clarke", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-350", "list_no": 350, "set_code": "UFA6", "name": "Shubham Kapse", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-351", "list_no": 351, "set_code": "UFA6", "name": "Gourav Koul", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-352", "list_no": 352, "set_code": "UFA6", "name": "Raunak Kumar", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-353", "list_no": 353, "set_code": "UFA6", "name": "Trilok Nag", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-354", "list_no": 354, "set_code": "UFA6", "name": "Atal Bihari Rai", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-355", "list_no": 355, "set_code": "UFA6", "name": "Ramon Simmonds", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-356", "list_no": 356, "set_code": "UFA6", "name": "Rajeev Singh", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-357", "list_no": 357, "set_code": "UFA6", "name": "Mohd. Wasim", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 40,
          "players": [
            {"id": "2023-358", "list_no": 358, "set_code": "UAL7", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-359", "list_no": 359, "set_code": "UAL7", "name": "Khizar Dafedar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-360", "list_no": 360, "set_code": "UAL7", "name": "Naman Dhir", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-361", "list_no": 361, "set_code": "UAL7", "name": "Sahil Dhiwan", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-362", "list_no": 362, "set_code": "UAL7", "name": "Sampark Gupta", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-363", "list_no": 363, "set_code": "UAL7", "name": "Jordan Hermann", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-364", "list_no": 364, "set_code": "UAL7", "name": "Hayden Kerr", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-365", "list_no": 365, "set_code": "UAL7", "name": "Salman Khan", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-366", "list_no": 366, "set_code": "UAL7", "name": "Sairaj Patil", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-367", "list_no": 367, "set_code": "UAL7", "name": "Divyaansh Saxena", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-368", "list_no": 368, "set_code": "UAL7", "name": "Purnank Tyagi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-369", "list_no": 369, "set_code": "UAL7", "name": "Prince Yadav", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 41,
          "players": [
            {"id": "2023-370", "list_no": 370, "set_code": "UAL8", "name": "Deepraj Gaonkar", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-371", "list_no": 371, "set_code": "UAL8", "name": "Shubham Garhwal", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-372", "list_no": 372, "set_code": "UAL8", "name": "Benny Howell", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2023-373", "list_no": 373, "set_code": "UAL8", "name": "Deepesh Nailwal", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-374", "list_no": 374, "set_code": "UAL8", "name": "Arjun Rapria", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-375", "list_no": 375, "set_code": "UAL8", "name": "Shashwat Rawat", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-376", "list_no": 376, "set_code": "UAL8", "name": "Sumit Ruikar", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-377", "list_no": 377, "set_code": "UAL8", "name": "Shivam Sharma", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-378", "list_no": 378, "set_code": "UAL8", "name": "Rajandeep Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-379", "list_no": 379, "set_code": "UAL8", "name": "Anunay Singh", "country": "India", "association": "BICA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-380", "list_no": 380, "set_code": "UAL8", "name": "Digvesh Singh", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-381", "list_no": 381, "set_code": "UAL8", "name": "Pranshu Vijayran", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 42,
          "players": [
            {"id": "2023-382", "list_no": 382, "set_code": "UAL9", "name": "Prerit Dutta", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-383", "list_no": 383, "set_code": "UAL9", "name": "Ramakrishna Ghosh", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-384", "list_no": 384, "set_code": "UAL9", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-385", "list_no": 385, "set_code": "UAL9", "name": "Shamshuzama Kazi", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-386", "list_no": 386, "set_code": "UAL9", "name": "Ayaz Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-387", "list_no": 387, "set_code": "UAL9", "name": "Amit Pachhara", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-388", "list_no": 388, "set_code": "UAL9", "name": "Akul Pandove", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-389", "list_no": 389, "set_code": "UAL9", "name": "Mohit Rathee", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-390", "list_no": 390, "set_code": "UAL9", "name": "Garv Sangwan", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-391", "list_no": 391, "set_code": "UAL9", "name": "Shubham Sharma", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-392", "list_no": 392, "set_code": "UAL9", "name": "Nehal Wadhera", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-393", "list_no": 393, "set_code": "UAL9", "name": "Amit Yadav", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 43,
          "players": [
            {"id": "2023-394", "list_no": 394, "set_code": "UAL10", "name": "Amit Ali", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-395", "list_no": 395, "set_code": "UAL10", "name": "Rishabh Chauhan", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-396", "list_no": 396, "set_code": "UAL10", "name": "Matthew Forde", "country": "West Indies", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-397", "list_no": 397, "set_code": "UAL10", "name": "Sammar Gajjar", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-398", "list_no": 398, "set_code": "UAL10", "name": "Rajneesh Gurbani", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-399", "list_no": 399, "set_code": "UAL10", "name": "Divyansh Joshi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-400", "list_no": 400, "set_code": "UAL10", "name": "Dhruv Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-401", "list_no": 401, "set_code": "UAL10", "name": "Jack Prestwidge", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-402", "list_no": 402, "set_code": "UAL10", "name": "Aditya Sarvate", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-403", "list_no": 403, "set_code": "UAL10", "name": "Sagar Solanki", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-404", "list_no": 404, "set_code": "UAL10", "name": "Prenelan Subrayen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2023-405", "list_no": 405, "set_code": "UAL10", "name": "Bhagath Varma", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        }
      ],
      "supplemental_players": [],
      "source_note": "Rehan Ahmed is printed as uncapped at ₹40 lakh. After his England debut, contemporaneous auction coverage records an opening price of ₹50 lakh. His published set is retained for reference.",
      "sources": [
        {"title": "IPL auction catalogue", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/i84JgHWTXB1sBKJnnYTJQ/ae2c10e65b6b601f4f065e0aed45deec/TATA_IPL_2023_Player_Auction_List.pdf"},
        {"title": "IPL squads and trades", "url": "https://www.iplt20.com/news/article/tata-ipl-2023-player-retentions-list"},
        {"title": "IPL opening purses", "url": "https://www.iplt20.com/news/article/tata-ipl-2023-player-auction-list-announced"},
        {"title": "Ahmed revised opening price", "url": "https://www.cricbuzz.com/cricket-news/124928/ipl-2023-auction-live-blog"}
      ]
    },
    "2024": {
      "season": 2024,
      "auction_dates": ["2023-12-19"],
      "venue": "Dubai",
      "auction_type": "mini",
      "pool_status": "published",
      "initial_shortlist_count": 333,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 3140,
          "squad_count": 19,
          "overseas_count": 5,
          "open_slots": 6,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Ajay Mandal", "overseas": false, "entry": "retained"},
            {"name": "Ajinkya Rahane", "overseas": false, "entry": "retained"},
            {"name": "Deepak Chahar", "overseas": false, "entry": "retained"},
            {"name": "Devon Conway", "overseas": true, "entry": "retained"},
            {"name": "Maheesh Theekshana", "overseas": true, "entry": "retained"},
            {"name": "Matheesha Pathirana", "overseas": true, "entry": "retained"},
            {"name": "Mitchell Santner", "overseas": true, "entry": "retained"},
            {"name": "Moeen Ali", "overseas": true, "entry": "retained"},
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"},
            {"name": "Mukesh Choudhary", "overseas": false, "entry": "retained"},
            {"name": "Nishant Sindhu", "overseas": false, "entry": "retained"},
            {"name": "Prashant Solanki", "overseas": false, "entry": "retained"},
            {"name": "Rajvardhan Hangargekar", "overseas": false, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Shaik Rasheed", "overseas": false, "entry": "retained"},
            {"name": "Shivam Dube", "overseas": false, "entry": "retained"},
            {"name": "Simarjeet Singh", "overseas": false, "entry": "retained"},
            {"name": "Tushar Deshpande", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 2895,
          "squad_count": 16,
          "overseas_count": 4,
          "open_slots": 9,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Abhishek Porel", "overseas": false, "entry": "retained"},
            {"name": "Anrich Nortje", "overseas": true, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "David Warner", "overseas": true, "entry": "retained"},
            {"name": "Ishant Sharma", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "retained"},
            {"name": "Lalit Yadav", "overseas": false, "entry": "retained"},
            {"name": "Lungisani Ngidi", "overseas": true, "entry": "retained"},
            {"name": "Mitchell Marsh", "overseas": true, "entry": "retained"},
            {"name": "Mukesh Kumar", "overseas": false, "entry": "retained"},
            {"name": "Pravin Dubey", "overseas": false, "entry": "retained"},
            {"name": "Prithvi Shaw", "overseas": false, "entry": "retained"},
            {"name": "Rishabh Pant", "overseas": false, "entry": "retained"},
            {"name": "Syed Khaleel Ahmed", "overseas": false, "entry": "retained"},
            {"name": "Vicky Ostwal", "overseas": false, "entry": "retained"},
            {"name": "Yash Dhull", "overseas": false, "entry": "retained"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 3815,
          "squad_count": 17,
          "overseas_count": 6,
          "open_slots": 8,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Abhinav Sadarangani", "overseas": false, "entry": "retained"},
            {"name": "B. Sai Sudharsan", "overseas": false, "entry": "retained"},
            {"name": "Darshan Nalkande", "overseas": false, "entry": "retained"},
            {"name": "David Miller", "overseas": true, "entry": "retained"},
            {"name": "Jayant Yadav", "overseas": false, "entry": "retained"},
            {"name": "Joshua Little", "overseas": true, "entry": "retained"},
            {"name": "Kane Williamson", "overseas": true, "entry": "retained"},
            {"name": "Matthew Wade", "overseas": true, "entry": "retained"},
            {"name": "Mohammad Shami", "overseas": false, "entry": "retained"},
            {"name": "Mohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Noor Ahmad", "overseas": true, "entry": "retained"},
            {"name": "R. Sai Kishore", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Vijay Shankar", "overseas": false, "entry": "retained"},
            {"name": "Wriddhiman Saha", "overseas": false, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 3270,
          "squad_count": 13,
          "overseas_count": 4,
          "open_slots": 12,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Andre Russell", "overseas": true, "entry": "retained"},
            {"name": "Anukul Roy", "overseas": false, "entry": "retained"},
            {"name": "Harshit Rana", "overseas": false, "entry": "retained"},
            {"name": "Jason Roy", "overseas": true, "entry": "retained"},
            {"name": "Nitish Rana", "overseas": false, "entry": "retained"},
            {"name": "Rahmanullah Gurbaz", "overseas": true, "entry": "retained"},
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Iyer", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Suyash Sharma", "overseas": false, "entry": "retained"},
            {"name": "Vaibhav Arora", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"},
            {"name": "Venkatesh Iyer", "overseas": false, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 1315,
          "squad_count": 19,
          "overseas_count": 6,
          "open_slots": 6,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Amit Mishra", "overseas": false, "entry": "retained"},
            {"name": "Ayush Badoni", "overseas": false, "entry": "retained"},
            {"name": "Deepak Hooda", "overseas": false, "entry": "retained"},
            {"name": "Devdutt Padikkal", "overseas": false, "entry": "trade"},
            {"name": "K. Gowtham", "overseas": false, "entry": "retained"},
            {"name": "KL Rahul", "overseas": false, "entry": "retained"},
            {"name": "Krunal Pandya", "overseas": false, "entry": "retained"},
            {"name": "Kyle Mayers", "overseas": true, "entry": "retained"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "retained"},
            {"name": "Mark Wood", "overseas": true, "entry": "retained"},
            {"name": "Mayank Yadav", "overseas": false, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"},
            {"name": "Naveen Ul Haq", "overseas": true, "entry": "retained"},
            {"name": "Nicholas Pooran", "overseas": true, "entry": "retained"},
            {"name": "Prerak Mankad", "overseas": false, "entry": "retained"},
            {"name": "Quinton De Kock", "overseas": true, "entry": "retained"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "retained"},
            {"name": "Yash Thakur", "overseas": false, "entry": "retained"},
            {"name": "Yudhvir Charak", "overseas": false, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 1775,
          "squad_count": 17,
          "overseas_count": 4,
          "open_slots": 8,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Akash Madhwal", "overseas": false, "entry": "retained"},
            {"name": "Arjun Tendulkar", "overseas": false, "entry": "retained"},
            {"name": "Dewald Brevis", "overseas": true, "entry": "retained"},
            {"name": "Ishan Kishan", "overseas": false, "entry": "retained"},
            {"name": "Jason Behrendorff", "overseas": true, "entry": "retained"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Kumar Kartikeya Singh", "overseas": false, "entry": "retained"},
            {"name": "N. Tilak Varma", "overseas": false, "entry": "retained"},
            {"name": "Nehal Wadhera", "overseas": false, "entry": "retained"},
            {"name": "Piyush Chawla", "overseas": false, "entry": "retained"},
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Romario Shepherd", "overseas": true, "entry": "trade"},
            {"name": "Shams Mulani", "overseas": false, "entry": "retained"},
            {"name": "Surya Kumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Tim David", "overseas": true, "entry": "retained"},
            {"name": "Vishnu Vinod", "overseas": false, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "trade"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 2910,
          "squad_count": 17,
          "overseas_count": 6,
          "open_slots": 8,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Arshdeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Atharva Taide", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Brar", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Bhatia", "overseas": false, "entry": "retained"},
            {"name": "Jitesh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Jonny Bairstow", "overseas": true, "entry": "retained"},
            {"name": "Kagiso Rabada", "overseas": true, "entry": "retained"},
            {"name": "Liam Livingstone", "overseas": true, "entry": "retained"},
            {"name": "Nathan Ellis", "overseas": true, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"},
            {"name": "Rahul Chahar", "overseas": false, "entry": "retained"},
            {"name": "Rishi Dhawan", "overseas": false, "entry": "retained"},
            {"name": "Sam Curran", "overseas": true, "entry": "retained"},
            {"name": "Shikhar Dhawan", "overseas": false, "entry": "retained"},
            {"name": "Shivam Singh", "overseas": false, "entry": "retained"},
            {"name": "Sikandar Raza", "overseas": true, "entry": "retained"},
            {"name": "Vidwath Kaverappa", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 1450,
          "squad_count": 17,
          "overseas_count": 5,
          "open_slots": 8,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Adam Zampa", "overseas": true, "entry": "retained"},
            {"name": "Avesh Khan", "overseas": false, "entry": "trade"},
            {"name": "Dhruv Jurel", "overseas": false, "entry": "retained"},
            {"name": "Donovan Ferreira", "overseas": true, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "Kuldeep Sen", "overseas": false, "entry": "retained"},
            {"name": "Kunal Rathore", "overseas": false, "entry": "retained"},
            {"name": "Navdeep Saini", "overseas": false, "entry": "retained"},
            {"name": "Prasidh Krishna", "overseas": false, "entry": "retained"},
            {"name": "R. Ashwin", "overseas": false, "entry": "retained"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Sandeep Sharma", "overseas": false, "entry": "retained"},
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Shimron Hetmyer", "overseas": true, "entry": "retained"},
            {"name": "Trent Boult", "overseas": true, "entry": "retained"},
            {"name": "Yashaswi Jaiswal", "overseas": false, "entry": "retained"},
            {"name": "Yuzvendra Chahal", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bangalore",
          "purse_lakh": 2325,
          "squad_count": 19,
          "overseas_count": 5,
          "open_slots": 6,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Akash Deep", "overseas": false, "entry": "retained"},
            {"name": "Anuj Rawat", "overseas": false, "entry": "retained"},
            {"name": "Dinesh Karthik", "overseas": false, "entry": "retained"},
            {"name": "Faf Du Plessis", "overseas": true, "entry": "retained"},
            {"name": "Glenn Maxwell", "overseas": true, "entry": "retained"},
            {"name": "Himanshu Sharma", "overseas": false, "entry": "retained"},
            {"name": "Karn Sharma", "overseas": false, "entry": "retained"},
            {"name": "Mahipal Lomror", "overseas": false, "entry": "retained"},
            {"name": "Manoj Bhandage", "overseas": false, "entry": "retained"},
            {"name": "Mayank Dagar", "overseas": false, "entry": "trade"},
            {"name": "Mohammed Siraj", "overseas": false, "entry": "retained"},
            {"name": "Rajan Kumar", "overseas": false, "entry": "retained"},
            {"name": "Rajat Patidar", "overseas": false, "entry": "retained"},
            {"name": "Reece Topley", "overseas": true, "entry": "retained"},
            {"name": "Suyash Prabhudessai", "overseas": false, "entry": "retained"},
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Vyshak Vijay Kumar", "overseas": false, "entry": "retained"},
            {"name": "Will Jacks", "overseas": true, "entry": "retained"},
            {"name": "Cameron Green", "overseas": true, "entry": "trade"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 3400,
          "squad_count": 19,
          "overseas_count": 5,
          "open_slots": 6,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"},
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Aiden Markram", "overseas": true, "entry": "retained"},
            {"name": "Anmolpreet Singh", "overseas": false, "entry": "retained"},
            {"name": "Bhuvneshwar Kumar", "overseas": false, "entry": "retained"},
            {"name": "Fazalhaq Farooqi", "overseas": true, "entry": "retained"},
            {"name": "Glenn Phillips", "overseas": true, "entry": "retained"},
            {"name": "Heinrich Klaasen", "overseas": true, "entry": "retained"},
            {"name": "Marco Jansen", "overseas": true, "entry": "retained"},
            {"name": "Mayank Agarwal", "overseas": false, "entry": "retained"},
            {"name": "Mayank Markande", "overseas": false, "entry": "retained"},
            {"name": "Nitish Kumar Reddy", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tripathi", "overseas": false, "entry": "retained"},
            {"name": "Sanvir Singh", "overseas": false, "entry": "retained"},
            {"name": "Shahbaz Ahamad", "overseas": false, "entry": "trade"},
            {"name": "T. Natarajan", "overseas": false, "entry": "retained"},
            {"name": "Umran Malik", "overseas": false, "entry": "retained"},
            {"name": "Upendra Singh Yadav", "overseas": false, "entry": "retained"},
            {"name": "Washington Sundar", "overseas": false, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 333,
      "opening_pool_count": 332,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2024-001", "list_no": 1, "set_code": "BA1", "name": "Harry Brook", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-002", "list_no": 2, "set_code": "BA1", "name": "Travis Head", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-003", "list_no": 3, "set_code": "BA1", "name": "Karun Nair", "country": "India", "association": "VCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-004", "list_no": 4, "set_code": "BA1", "name": "Manish Pandey", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-005", "list_no": 5, "set_code": "BA1", "name": "Rovman Powell", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-006", "list_no": 6, "set_code": "BA1", "name": "Rilee Rossouw", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-007", "list_no": 7, "set_code": "BA1", "name": "Steve Smith", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2024-008", "list_no": 8, "set_code": "AL1", "name": "Gerald Coetzee", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-009", "list_no": 9, "set_code": "AL1", "name": "Pat Cummins", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-010", "list_no": 10, "set_code": "AL1", "name": "Wanindu Hasaranga", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-011", "list_no": 11, "set_code": "AL1", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-012", "list_no": 12, "set_code": "AL1", "name": "Azmatullah Omarzai", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-013", "list_no": 13, "set_code": "AL1", "name": "Harshal Patel", "country": "India", "association": "HCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-014", "list_no": 14, "set_code": "AL1", "name": "Rachin Ravindra", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-015", "list_no": 15, "set_code": "AL1", "name": "Shardul Thakur", "country": "India", "association": "MCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-016", "list_no": 16, "set_code": "AL1", "name": "Chris Woakes", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2024-017", "list_no": 17, "set_code": "WK1", "name": "K.S. Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-018", "list_no": 18, "set_code": "WK1", "name": "Josh Inglis", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-019", "list_no": 19, "set_code": "WK1", "name": "Kusal Mendis", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-020", "list_no": 20, "set_code": "WK1", "name": "Philip Salt", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-021", "list_no": 21, "set_code": "WK1", "name": "Tristan Stubbs", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2024-022", "list_no": 22, "set_code": "FA1", "name": "Lockie Ferguson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-023", "list_no": 23, "set_code": "FA1", "name": "Josh Hazlewood", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-024", "list_no": 24, "set_code": "FA1", "name": "Alzarri Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-025", "list_no": 25, "set_code": "FA1", "name": "Dilshan Madushanka", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-026", "list_no": 26, "set_code": "FA1", "name": "Shivam Mavi", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-027", "list_no": 27, "set_code": "FA1", "name": "Chetan Sakariya", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-028", "list_no": 28, "set_code": "FA1", "name": "Mitchell Starc", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-029", "list_no": 29, "set_code": "FA1", "name": "Jaydev Unadkat", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-030", "list_no": 30, "set_code": "FA1", "name": "Umesh Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2024-031", "list_no": 31, "set_code": "SP1", "name": "Akeal Hosein", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-032", "list_no": 32, "set_code": "SP1", "name": "Mujeeb Rahman", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-033", "list_no": 33, "set_code": "SP1", "name": "Adil Rashid", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-034", "list_no": 34, "set_code": "SP1", "name": "Mohammad Waqar Salamkheil", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-035", "list_no": 35, "set_code": "SP1", "name": "Tabraiz Shamsi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-036", "list_no": 36, "set_code": "SP1", "name": "Ish Sodhi", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2024-037", "list_no": 37, "set_code": "UBA1", "name": "Priyansh Arya", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-038", "list_no": 38, "set_code": "UBA1", "name": "Saurav Chuahan", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-039", "list_no": 39, "set_code": "UBA1", "name": "Shubham Dubey", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-040", "list_no": 40, "set_code": "UBA1", "name": "Rohan Kunnummal", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-041", "list_no": 41, "set_code": "UBA1", "name": "Angkrish Raghuvanshi", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-042", "list_no": 42, "set_code": "UBA1", "name": "Sameer Rizvi", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-043", "list_no": 43, "set_code": "UBA1", "name": "Manan Vohra", "country": "India", "association": "UTCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2024-044", "list_no": 44, "set_code": "UAL1", "name": "Raj Angad Bawa", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-045", "list_no": 45, "set_code": "UAL1", "name": "Shahrukh Khan", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2024-046", "list_no": 46, "set_code": "UAL1", "name": "Mohd. Arshad Khan", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-047", "list_no": 47, "set_code": "UAL1", "name": "Sarfaraz Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-048", "list_no": 48, "set_code": "UAL1", "name": "Arshin Kulkarni", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-049", "list_no": 49, "set_code": "UAL1", "name": "Vivrant Sharma", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-050", "list_no": 50, "set_code": "UAL1", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-051", "list_no": 51, "set_code": "UAL1", "name": "Hrithik Shokeen", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-052", "list_no": 52, "set_code": "UAL1", "name": "Ramandeep Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2024-053", "list_no": 53, "set_code": "UWK1", "name": "Ricky Bhui", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-054", "list_no": 54, "set_code": "UWK1", "name": "Tom Kohler-Cadmore", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2024-055", "list_no": 55, "set_code": "UWK1", "name": "Kumar Kushagra", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-056", "list_no": 56, "set_code": "UWK1", "name": "Urvil Patel", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-057", "list_no": 57, "set_code": "UWK1", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2024-058", "list_no": 58, "set_code": "UFA1", "name": "Rasikh Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-059", "list_no": 59, "set_code": "UFA1", "name": "Yash Dayal", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-060", "list_no": 60, "set_code": "UFA1", "name": "Sushant Mishra", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-061", "list_no": 61, "set_code": "UFA1", "name": "Ishan Porel", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-062", "list_no": 62, "set_code": "UFA1", "name": "Akash Singh", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-063", "list_no": 63, "set_code": "UFA1", "name": "Kartik Tyagi", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-064", "list_no": 64, "set_code": "UFA1", "name": "Kuldip Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2024-065", "list_no": 65, "set_code": "USP1", "name": "Murgan Ashwin", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-066", "list_no": 66, "set_code": "USP1", "name": "Shreyas Gopal", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-067", "list_no": 67, "set_code": "USP1", "name": "Pulkit Narang", "country": "India", "association": "SSCB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-068", "list_no": 68, "set_code": "USP1", "name": "M. Siddharth", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-069", "list_no": 69, "set_code": "USP1", "name": "Shiva Singh", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-070", "list_no": 70, "set_code": "USP1", "name": "Manav Suthar", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2024-071", "list_no": 71, "set_code": "BA2", "name": "Finn Allen", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-072", "list_no": 72, "set_code": "BA2", "name": "Alick Athanaze", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-073", "list_no": 73, "set_code": "BA2", "name": "Mark Chapman", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-074", "list_no": 74, "set_code": "BA2", "name": "Samuel Hain", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-075", "list_no": 75, "set_code": "BA2", "name": "Reeza Hendricks", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-076", "list_no": 76, "set_code": "BA2", "name": "Brandon King", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-077", "list_no": 77, "set_code": "BA2", "name": "Colin Munro", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-078", "list_no": 78, "set_code": "BA2", "name": "Sherfane Rutherford", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-079", "list_no": 79, "set_code": "BA2", "name": "Ashton Turner", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-080", "list_no": 80, "set_code": "BA2", "name": "Rassie Van Der Dussen", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-081", "list_no": 81, "set_code": "BA2", "name": "James Vince", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-082", "list_no": 82, "set_code": "BA2", "name": "Ibrahim Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-083", "list_no": 83, "set_code": "BA2", "name": "Najibullah Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2024-084", "list_no": 84, "set_code": "AL2", "name": "Sean Abbott", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-085", "list_no": 85, "set_code": "AL2", "name": "Ashton Agar", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-086", "list_no": 86, "set_code": "AL2", "name": "Wesley Agar", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-087", "list_no": 87, "set_code": "AL2", "name": "Qais Ahamad", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-088", "list_no": 88, "set_code": "AL2", "name": "Rehan Ahmed", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50, "withdrawn_before_auction": true},
            {"id": "2024-089", "list_no": 89, "set_code": "AL2", "name": "Fabian Allen", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-090", "list_no": 90, "set_code": "AL2", "name": "Charith Asalanka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-091", "list_no": 91, "set_code": "AL2", "name": "Michael Bracewell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-092", "list_no": 92, "set_code": "AL2", "name": "Brydon Carse", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-093", "list_no": 93, "set_code": "AL2", "name": "Tom Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-094", "list_no": 94, "set_code": "AL2", "name": "Ben Cutting", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-095", "list_no": 95, "set_code": "AL2", "name": "Matthew Forde", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-096", "list_no": 96, "set_code": "AL2", "name": "George Garton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-097", "list_no": 97, "set_code": "AL2", "name": "Jason Holder", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-098", "list_no": 98, "set_code": "AL2", "name": "George Linde", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-099", "list_no": 99, "set_code": "AL2", "name": "Keshav Maharaj", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-100", "list_no": 100, "set_code": "AL2", "name": "Wiaan Mulder", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-101", "list_no": 101, "set_code": "AL2", "name": "Mohammad Nabi", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-102", "list_no": 102, "set_code": "AL2", "name": "James Neesham", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-103", "list_no": 103, "set_code": "AL2", "name": "Jamie Overton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-104", "list_no": 104, "set_code": "AL2", "name": "Keemo Paul", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-105", "list_no": 105, "set_code": "AL2", "name": "Dwaine Pretorius", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-106", "list_no": 106, "set_code": "AL2", "name": "Daniel Sams", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-107", "list_no": 107, "set_code": "AL2", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-108", "list_no": 108, "set_code": "AL2", "name": "Matthew Short", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-109", "list_no": 109, "set_code": "AL2", "name": "Odean Smith", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-110", "list_no": 110, "set_code": "AL2", "name": "Hanuma Vihari", "country": "India", "association": "ACA", "role": "all-rounder", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-111", "list_no": 111, "set_code": "AL2", "name": "David Willey", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2024-112", "list_no": 112, "set_code": "WK2", "name": "Sam Billings", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-113", "list_no": 113, "set_code": "WK2", "name": "Johnson Charles", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-114", "list_no": 114, "set_code": "WK2", "name": "Ben Duckett", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-115", "list_no": 115, "set_code": "WK2", "name": "Shai Hope", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2024-116", "list_no": 116, "set_code": "FA2", "name": "Varun Aaron", "country": "India", "association": "JSCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-117", "list_no": 117, "set_code": "FA2", "name": "Fareed Ahmad", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-118", "list_no": 118, "set_code": "FA2", "name": "Taskin Ahmed", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75, "withdrawn_before_auction": true},
            {"id": "2024-119", "list_no": 119, "set_code": "FA2", "name": "Gus Atkinson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-120", "list_no": 120, "set_code": "FA2", "name": "Dushmanta Chameera", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-121", "list_no": 121, "set_code": "FA2", "name": "Ben Dwarshuis", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-122", "list_no": 122, "set_code": "FA2", "name": "Richard Gleeson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-123", "list_no": 123, "set_code": "FA2", "name": "Matt Henry", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-124", "list_no": 124, "set_code": "FA2", "name": "Md Shoriful Islam", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 50, "withdrawn_before_auction": true},
            {"id": "2024-125", "list_no": 125, "set_code": "FA2", "name": "Kyle Jamieson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-126", "list_no": 126, "set_code": "FA2", "name": "Spencer Johnson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-127", "list_no": 127, "set_code": "FA2", "name": "Chris Jordan", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-128", "list_no": 128, "set_code": "FA2", "name": "Siddharth Kaul", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-129", "list_no": 129, "set_code": "FA2", "name": "Lahiru Kumara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-130", "list_no": 130, "set_code": "FA2", "name": "Obed Mccoy", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-131", "list_no": 131, "set_code": "FA2", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-132", "list_no": 132, "set_code": "FA2", "name": "Tymal Mills", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-133", "list_no": 133, "set_code": "FA2", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-134", "list_no": 134, "set_code": "FA2", "name": "Lance Morris", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-135", "list_no": 135, "set_code": "FA2", "name": "Blessing Muzarabani", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-136", "list_no": 136, "set_code": "FA2", "name": "Richard Ngarava", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-137", "list_no": 137, "set_code": "FA2", "name": "Wayne Parnell", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2024-138", "list_no": 138, "set_code": "FA2", "name": "Mustafizur Rahman", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2024-139", "list_no": 139, "set_code": "FA2", "name": "Jhye Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-140", "list_no": 140, "set_code": "FA2", "name": "Ollie Robinson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-141", "list_no": 141, "set_code": "FA2", "name": "George Scrimshaw", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-142", "list_no": 142, "set_code": "FA2", "name": "Tim Southee", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2024-143", "list_no": 143, "set_code": "FA2", "name": "Barinder Sran", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-144", "list_no": 144, "set_code": "FA2", "name": "Billy Stanlake", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-145", "list_no": 145, "set_code": "FA2", "name": "Olly Stone", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2024-146", "list_no": 146, "set_code": "FA2", "name": "Oshane Thomas", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-147", "list_no": 147, "set_code": "FA2", "name": "Nuwan Thushara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-148", "list_no": 148, "set_code": "FA2", "name": "Sandeep Warrier", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-149", "list_no": 149, "set_code": "FA2", "name": "Lizaad Williams", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50},
            {"id": "2024-150", "list_no": 150, "set_code": "FA2", "name": "Luke Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 50}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2024-151", "list_no": 151, "set_code": "UBA2", "name": "Dinesh Bana", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-152", "list_no": 152, "set_code": "UBA2", "name": "Swastik Chhikara", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-153", "list_no": 153, "set_code": "UBA2", "name": "Rajat Dey", "country": "India", "association": "TCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-154", "list_no": 154, "set_code": "UBA2", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-155", "list_no": 155, "set_code": "UBA2", "name": "Rithik Easwaran", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-156", "list_no": 156, "set_code": "UBA2", "name": "Chirag Gandhi", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-157", "list_no": 157, "set_code": "UBA2", "name": "Nikhil Gangta", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-158", "list_no": 158, "set_code": "UBA2", "name": "Sudip Gharami", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-159", "list_no": 159, "set_code": "UBA2", "name": "Ansh Gosai", "country": "India", "association": "SCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-160", "list_no": 160, "set_code": "UBA2", "name": "Azim Kazi", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-161", "list_no": 161, "set_code": "UBA2", "name": "Amandeep Khare", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-162", "list_no": 162, "set_code": "UBA2", "name": "Ankit Kumar", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-163", "list_no": 163, "set_code": "UBA2", "name": "Bhupen Lalwani", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-164", "list_no": 164, "set_code": "UBA2", "name": "Pukhraj Mann", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-165", "list_no": 165, "set_code": "UBA2", "name": "Tanmay Mishra", "country": "India", "association": "MECA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-166", "list_no": 166, "set_code": "UBA2", "name": "Salman Nizar", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-167", "list_no": 167, "set_code": "UBA2", "name": "Priyank Panchal", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-168", "list_no": 168, "set_code": "UBA2", "name": "Akshat Raghuwanshi", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-169", "list_no": 169, "set_code": "UBA2", "name": "Ekant Sen", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-170", "list_no": 170, "set_code": "UBA2", "name": "Subhranshu Senapati", "country": "India", "association": "OCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-171", "list_no": 171, "set_code": "UBA2", "name": "Naushad Shaikh", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-172", "list_no": 172, "set_code": "UBA2", "name": "Dhruv Shorey", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-173", "list_no": 173, "set_code": "UBA2", "name": "Himmat Singh", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-174", "list_no": 174, "set_code": "UBA2", "name": "Virat Singh", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-175", "list_no": 175, "set_code": "UBA2", "name": "Shashank Singh", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-176", "list_no": 176, "set_code": "UBA2", "name": "Sumeet Verma", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2024-177", "list_no": 177, "set_code": "UAL2", "name": "P.A. Abdul", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-178", "list_no": 178, "set_code": "UAL2", "name": "Murugan Abhishek", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-179", "list_no": 179, "set_code": "UAL2", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-180", "list_no": 180, "set_code": "UAL2", "name": "Baba Aparajith", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-181", "list_no": 181, "set_code": "UAL2", "name": "Jass Inder Baidwan", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-182", "list_no": 182, "set_code": "UAL2", "name": "Corbin Bosch", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-183", "list_no": 183, "set_code": "UAL2", "name": "Rahul Buddhi", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-184", "list_no": 184, "set_code": "UAL2", "name": "Vaisakh Chandran", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-185", "list_no": 185, "set_code": "UAL2", "name": "Writtick Chatterjee", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-186", "list_no": 186, "set_code": "UAL2", "name": "Raj Chaudhary", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-187", "list_no": 187, "set_code": "UAL2", "name": "Ravi Chauhan", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-188", "list_no": 188, "set_code": "UAL2", "name": "Ashwin Das", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-189", "list_no": 189, "set_code": "UAL2", "name": "Aarya Desai", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-190", "list_no": 190, "set_code": "UAL2", "name": "Vineet Dhankhar", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-191", "list_no": 191, "set_code": "UAL2", "name": "Naman Dhir", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-192", "list_no": 192, "set_code": "UAL2", "name": "Harsh Dubey", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-193", "list_no": 193, "set_code": "UAL2", "name": "Prerit Dutta", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-194", "list_no": 194, "set_code": "UAL2", "name": "Jake Fraser-Mcgurk", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-195", "list_no": 195, "set_code": "UAL2", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-196", "list_no": 196, "set_code": "UAL2", "name": "Benny Howell", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2024-197", "list_no": 197, "set_code": "UAL2", "name": "Saransh Jain", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-198", "list_no": 198, "set_code": "UAL2", "name": "Duan Jansen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-199", "list_no": 199, "set_code": "UAL2", "name": "Mohammad Kaif", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-200", "list_no": 200, "set_code": "UAL2", "name": "Anshul Kamboj", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-201", "list_no": 201, "set_code": "UAL2", "name": "Aman Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-202", "list_no": 202, "set_code": "UAL2", "name": "Mohd Arslan Khan", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-203", "list_no": 203, "set_code": "UAL2", "name": "Musheer Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-204", "list_no": 204, "set_code": "UAL2", "name": "Tanush Kotian", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-205", "list_no": 205, "set_code": "UAL2", "name": "Sumit Kumar", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-206", "list_no": 206, "set_code": "UAL2", "name": "Manvanth Kumar", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-207", "list_no": 207, "set_code": "UAL2", "name": "Saurabh Kumar", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-208", "list_no": 208, "set_code": "UAL2", "name": "Dev Lakra", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-209", "list_no": 209, "set_code": "UAL2", "name": "Nasir Lone", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-210", "list_no": 210, "set_code": "UAL2", "name": "Kaushik Maity", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-211", "list_no": 211, "set_code": "UAL2", "name": "Divij Mehra", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-212", "list_no": 212, "set_code": "UAL2", "name": "Mani Sankar Mura Singh", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-213", "list_no": 213, "set_code": "UAL2", "name": "Abid Mushtaq", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-214", "list_no": 214, "set_code": "UAL2", "name": "Kamlesh Nagarkoti", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-215", "list_no": 215, "set_code": "UAL2", "name": "Sanjay Pahal", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-216", "list_no": 216, "set_code": "UAL2", "name": "Jitender Pal", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-217", "list_no": 217, "set_code": "UAL2", "name": "Saumy Pandey", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-218", "list_no": 218, "set_code": "UAL2", "name": "Ansh Patel", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-219", "list_no": 219, "set_code": "UAL2", "name": "Sairaj Patil", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-220", "list_no": 220, "set_code": "UAL2", "name": "Pradosh Paul", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-221", "list_no": 221, "set_code": "UAL2", "name": "Shubham Singh Pundir", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-222", "list_no": 222, "set_code": "UAL2", "name": "Atal Rai", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-223", "list_no": 223, "set_code": "UAL2", "name": "Abhimanyusingh Rajput", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-224", "list_no": 224, "set_code": "UAL2", "name": "Mohit Rathee", "country": "India", "association": "SSCB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-225", "list_no": 225, "set_code": "UAL2", "name": "Ninad Rathva", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-226", "list_no": 226, "set_code": "UAL2", "name": "Rohit Rayudu", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-227", "list_no": 227, "set_code": "UAL2", "name": "Aniketh Reddy", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-228", "list_no": 228, "set_code": "UAL2", "name": "Mohit Redkar", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-229", "list_no": 229, "set_code": "UAL2", "name": "Jalaj Saxena", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2024-230", "list_no": 230, "set_code": "UAL2", "name": "Akash Sengupta", "country": "India", "association": "ASCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-231", "list_no": 231, "set_code": "UAL2", "name": "Ashutosh Sharma", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-232", "list_no": 232, "set_code": "UAL2", "name": "Shivalik Sharma", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-233", "list_no": 233, "set_code": "UAL2", "name": "Suryansh Shedge", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-234", "list_no": 234, "set_code": "UAL2", "name": "Aradhya Shukla", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-235", "list_no": 235, "set_code": "UAL2", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-236", "list_no": 236, "set_code": "UAL2", "name": "Vishwanath Pratap Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-237", "list_no": 237, "set_code": "UAL2", "name": "Shashank Singh", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-238", "list_no": 238, "set_code": "UAL2", "name": "Swapnil Singh", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-239", "list_no": 239, "set_code": "UAL2", "name": "Prenelan Subrayen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-240", "list_no": 240, "set_code": "UAL2", "name": "Ravi Teja", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-241", "list_no": 241, "set_code": "UAL2", "name": "Tanay Thyagarajann", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-242", "list_no": 242, "set_code": "UAL2", "name": "Akash Vashisht", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-243", "list_no": 243, "set_code": "UAL2", "name": "David Wiese", "country": "Namibia", "role": "all-rounder", "category": "associate", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2024-244", "list_no": 244, "set_code": "UWK2", "name": "Mohit Ahlawat", "country": "India", "association": "SSCB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-245", "list_no": 245, "set_code": "UWK2", "name": "G. Ajitesh", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-246", "list_no": 246, "set_code": "UWK2", "name": "Avanish Rao Aravelly", "country": "India", "association": "HYCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-247", "list_no": 247, "set_code": "UWK2", "name": "L.R. Chethan", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-248", "list_no": 248, "set_code": "UWK2", "name": "Gourav Choudhary", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-249", "list_no": 249, "set_code": "UWK2", "name": "Harvik Desai", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-250", "list_no": 250, "set_code": "UWK2", "name": "Shakir Gandhi", "country": "India", "association": "CAB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-251", "list_no": 251, "set_code": "UWK2", "name": "Sumit Ghadigaonkar", "country": "India", "association": "ASCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-252", "list_no": 252, "set_code": "UWK2", "name": "Baba Indrajith", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-253", "list_no": 253, "set_code": "UWK2", "name": "Bhagmender Lather", "country": "India", "association": "UTCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-254", "list_no": 254, "set_code": "UWK2", "name": "Anmol Malhotra", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-255", "list_no": 255, "set_code": "UWK2", "name": "Robin Minz", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-256", "list_no": 256, "set_code": "UWK2", "name": "Darshan Misal", "country": "India", "association": "GCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-257", "list_no": 257, "set_code": "UWK2", "name": "Nikhil Naik", "country": "India", "association": "MACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-258", "list_no": 258, "set_code": "UWK2", "name": "Prasad Pawar", "country": "India", "association": "MCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-259", "list_no": 259, "set_code": "UWK2", "name": "Mahesh Pithiya", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-260", "list_no": 260, "set_code": "UWK2", "name": "William Salzmann", "country": "Australia", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-261", "list_no": 261, "set_code": "UWK2", "name": "Bipin Saurabh", "country": "India", "association": "BICA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-262", "list_no": 262, "set_code": "UWK2", "name": "B.R. Sharath", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-263", "list_no": 263, "set_code": "UWK2", "name": "K.L. Shrijith", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-264", "list_no": 264, "set_code": "UWK2", "name": "Avneesh Sudha", "country": "India", "association": "CAU", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-265", "list_no": 265, "set_code": "UWK2", "name": "Aditya Tare", "country": "India", "association": "CAU", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-266", "list_no": 266, "set_code": "UWK2", "name": "Nihal Ullal", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2024-267", "list_no": 267, "set_code": "UFA2", "name": "K.M Asif", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-268", "list_no": 268, "set_code": "UFA2", "name": "Mohit Avasthi", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-269", "list_no": 269, "set_code": "UFA2", "name": "Ottneil Baartman", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-270", "list_no": 270, "set_code": "UFA2", "name": "Basit Bashir", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-271", "list_no": 271, "set_code": "UFA2", "name": "Waseem Bashir", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-272", "list_no": 272, "set_code": "UFA2", "name": "Sachin Bhosale", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-273", "list_no": 273, "set_code": "UFA2", "name": "Devendra Singh Bora", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-274", "list_no": 274, "set_code": "UFA2", "name": "Gurnoor Singh Brar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-275", "list_no": 275, "set_code": "UFA2", "name": "Nandre Burger", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 50, "printed_base_price_lakh": 20, "printed_category": "uncapped", "opening_set_no": null, "opening_set_code": null},
            {"id": "2024-276", "list_no": 276, "set_code": "UFA2", "name": "Saurabh Dubey", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-277", "list_no": 277, "set_code": "UFA2", "name": "Mrinmoy Dutta", "country": "India", "association": "ASCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-278", "list_no": 278, "set_code": "UFA2", "name": "Vishal Godara", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-279", "list_no": 279, "set_code": "UFA2", "name": "Money Grewal", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-280", "list_no": 280, "set_code": "UFA2", "name": "Arpit Guleria", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-281", "list_no": 281, "set_code": "UFA2", "name": "Mukhtar Hussain", "country": "India", "association": "ASCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-282", "list_no": 282, "set_code": "UFA2", "name": "Sakib Hussain", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-283", "list_no": 283, "set_code": "UFA2", "name": "Shamar Joseph", "country": "West Indies", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-284", "list_no": 284, "set_code": "UFA2", "name": "Mohammed Kaif", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-285", "list_no": 285, "set_code": "UFA2", "name": "Shubham Kapse", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-286", "list_no": 286, "set_code": "UFA2", "name": "Devang Karamta", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-287", "list_no": 287, "set_code": "UFA2", "name": "Kulwant Khejroliya", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-288", "list_no": 288, "set_code": "UFA2", "name": "Ravi Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-289", "list_no": 289, "set_code": "UFA2", "name": "Ashwani Kumar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-290", "list_no": 290, "set_code": "UFA2", "name": "Raj Limbani", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-291", "list_no": 291, "set_code": "UFA2", "name": "Kwena Maphaka", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-292", "list_no": 292, "set_code": "UFA2", "name": "Lukman Hussain Meriwala", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-293", "list_no": 293, "set_code": "UFA2", "name": "Venkatesh Muralidhara", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-294", "list_no": 294, "set_code": "UFA2", "name": "William O'Rourke", "country": "New Zealand", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-295", "list_no": 295, "set_code": "UFA2", "name": "Rakshan Readdi", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-296", "list_no": 296, "set_code": "UFA2", "name": "Manish Reddy", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-297", "list_no": 297, "set_code": "UFA2", "name": "Monish Reddy", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-298", "list_no": 298, "set_code": "UFA2", "name": "Akhin Sathar", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-299", "list_no": 299, "set_code": "UFA2", "name": "Divesh Sharma", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-300", "list_no": 300, "set_code": "UFA2", "name": "Ashok Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-301", "list_no": 301, "set_code": "UFA2", "name": "Abhilash Shetty", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-302", "list_no": 302, "set_code": "UFA2", "name": "Rahul Shukla", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-303", "list_no": 303, "set_code": "UFA2", "name": "Manit Singh", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-304", "list_no": 304, "set_code": "UFA2", "name": "Gurjapneet Singh", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-305", "list_no": 305, "set_code": "UFA2", "name": "Basil Thampi", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-306", "list_no": 306, "set_code": "UFA2", "name": "Paul Van Meekeren", "country": "Netherlands", "role": "bowler", "category": "associate", "base_price_lakh": 20},
            {"id": "2024-307", "list_no": 307, "set_code": "UFA2", "name": "Nitin Verma", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-308", "list_no": 308, "set_code": "UFA2", "name": "Chris Wood", "country": "England", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-309", "list_no": 309, "set_code": "UFA2", "name": "Gourav Yadav", "country": "India", "association": "CAP", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-310", "list_no": 310, "set_code": "UFA2", "name": "Lalit Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-311", "list_no": 311, "set_code": "UFA2", "name": "Prithvi Raj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-312", "list_no": 312, "set_code": "UFA2", "name": "Mujtaba Yousuf", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2024-313", "list_no": 313, "set_code": "USP2", "name": "Shubham Agrawal", "country": "India", "association": "CSCSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-314", "list_no": 314, "set_code": "USP2", "name": "Mustaq Beg", "country": "India", "association": "OCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-315", "list_no": 315, "set_code": "USP2", "name": "K.C Cariappa", "country": "India", "association": "CAM", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-316", "list_no": 316, "set_code": "USP2", "name": "Ganesh Chaudhary", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-317", "list_no": 317, "set_code": "USP2", "name": "Prince Choudhary", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-318", "list_no": 318, "set_code": "USP2", "name": "Yuvraj Chudasama", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-319", "list_no": 319, "set_code": "USP2", "name": "Jasmer Dhankhar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-320", "list_no": 320, "set_code": "USP2", "name": "Chintal Gandhi", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-321", "list_no": 321, "set_code": "USP2", "name": "Allah Ghazanfar", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-322", "list_no": 322, "set_code": "USP2", "name": "Raghav Goyal", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-323", "list_no": 323, "set_code": "USP2", "name": "Shreyas Gurav", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-324", "list_no": 324, "set_code": "USP2", "name": "Vishu Kashyap", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-325", "list_no": 325, "set_code": "USP2", "name": "S Midhun", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-326", "list_no": 326, "set_code": "USP2", "name": "Izharulhuq Naveed", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2024-327", "list_no": 327, "set_code": "USP2", "name": "Bhuwan Rohilla", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-328", "list_no": 328, "set_code": "USP2", "name": "Shivam Sharma", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-329", "list_no": 329, "set_code": "USP2", "name": "Digvesh Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-330", "list_no": 330, "set_code": "USP2", "name": "Jhathavedh Subramanyan", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-331", "list_no": 331, "set_code": "USP2", "name": "Jagadeesha Suchith", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-332", "list_no": 332, "set_code": "USP2", "name": "B. Surya", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20},
            {"id": "2024-333", "list_no": 333, "set_code": "USP2", "name": "Pankaj Yadav", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 20}
          ]
        }
      ],
      "supplemental_players": [
        {"id": "2024-supp-01", "list_no": null, "set_code": null, "name": "Sahil Dhiwan", "country": "India", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20},
        {"id": "2024-supp-02", "list_no": null, "set_code": null, "name": "Kaushal Tambe", "country": "India", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 20}
      ],
      "source_note": "The December purse table includes Hardik Pandya at MI and Cameron Green at RCB. Three withdrawals and two additional entries changed the pool from 333 to 332. Nandre Burger became capped and his opening price rose to ₹50 lakh.",
      "sources": [
        {"title": "IPL auction catalogue", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/4uWL0ZpUcDe51UAfaVq45m/44a89146cc35057b6e4cd1349761a012/IPL_2024_Auction_List_Nov_12.pdf"},
        {"title": "IPL retention squads", "url": "https://www.iplt20.com/news/article/ipl-2024-player-retentions-list"},
        {"title": "IPL final purse and slot table", "url": "https://www.iplt20.com/news/article/ipl-2024-player-auction-list-announced"},
        {"title": "Pandya and Green transfers", "url": "https://www.iplt20.com/news/article/hardik-pandya-and-cameron-green-traded-to-mi-and-rcb"},
        {"title": "Auction-day pool changes", "url": "https://www.mykhel.com/cricket/ipl-2024-auction-shoriful-taskin-withdraw-their-names-two-indians-added-252415.html"},
        {"title": "Supplementary player prices", "url": "https://economictimes.indiatimes.com/news/sports/ipl-2024-auction-sold-unsold-players-complete-list/articleshow/106154715.cms"}
      ]
    },
    "2025": {
      "season": 2025,
      "auction_dates": ["2024-11-24", "2024-11-25"],
      "venue": "Jeddah",
      "auction_type": "mega",
      "pool_status": "published",
      "initial_shortlist_count": 574,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 5500,
          "squad_count": 5,
          "overseas_count": 1,
          "open_slots": 20,
          "open_overseas_slots": 7,
          "rtm_cards": 1,
          "squad": [
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Matheesha Pathirana", "overseas": true, "entry": "retained"},
            {"name": "Shivam Dube", "overseas": false, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 7300,
          "squad_count": 4,
          "overseas_count": 1,
          "open_slots": 21,
          "open_overseas_slots": 7,
          "rtm_cards": 2,
          "squad": [
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "retained"},
            {"name": "Tristan Stubbs", "overseas": true, "entry": "retained"},
            {"name": "Abhishek Porel", "overseas": false, "entry": "retained"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 6900,
          "squad_count": 5,
          "overseas_count": 1,
          "open_slots": 20,
          "open_overseas_slots": 7,
          "rtm_cards": 1,
          "squad": [
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Sai Sudharsan", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Shahrukh Khan", "overseas": false, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 5100,
          "squad_count": 6,
          "overseas_count": 2,
          "open_slots": 19,
          "open_overseas_slots": 6,
          "rtm_cards": 0,
          "squad": [
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Andre Russell", "overseas": true, "entry": "retained"},
            {"name": "Harshit Rana", "overseas": false, "entry": "retained"},
            {"name": "Ramandeep Singh", "overseas": false, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 6900,
          "squad_count": 5,
          "overseas_count": 1,
          "open_slots": 20,
          "open_overseas_slots": 7,
          "rtm_cards": 1,
          "squad": [
            {"name": "Nicholas Pooran", "overseas": true, "entry": "retained"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "retained"},
            {"name": "Mayank Yadav", "overseas": false, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"},
            {"name": "Ayush Badoni", "overseas": false, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 4500,
          "squad_count": 5,
          "overseas_count": 0,
          "open_slots": 20,
          "open_overseas_slots": 8,
          "rtm_cards": 1,
          "squad": [
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "retained"},
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Tilak Varma", "overseas": false, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 11050,
          "squad_count": 2,
          "overseas_count": 0,
          "open_slots": 23,
          "open_overseas_slots": 8,
          "rtm_cards": 4,
          "squad": [
            {"name": "Shashank Singh", "overseas": false, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 4100,
          "squad_count": 6,
          "overseas_count": 1,
          "open_slots": 19,
          "open_overseas_slots": 7,
          "rtm_cards": 0,
          "squad": [
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Yashasvi Jaiswal", "overseas": false, "entry": "retained"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Dhruv Jurel", "overseas": false, "entry": "retained"},
            {"name": "Shimron Hetmyer", "overseas": true, "entry": "retained"},
            {"name": "Sandeep Sharma", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bengaluru",
          "purse_lakh": 8300,
          "squad_count": 3,
          "overseas_count": 0,
          "open_slots": 22,
          "open_overseas_slots": 8,
          "rtm_cards": 3,
          "squad": [
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Rajat Patidar", "overseas": false, "entry": "retained"},
            {"name": "Yash Dayal", "overseas": false, "entry": "retained"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 4500,
          "squad_count": 5,
          "overseas_count": 3,
          "open_slots": 20,
          "open_overseas_slots": 5,
          "rtm_cards": 1,
          "squad": [
            {"name": "Pat Cummins", "overseas": true, "entry": "retained"},
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Nitish Kumar Reddy", "overseas": false, "entry": "retained"},
            {"name": "Heinrich Klaasen", "overseas": true, "entry": "retained"},
            {"name": "Travis Head", "overseas": true, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 577,
      "opening_pool_count": 577,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2025-001", "list_no": 1, "set_code": "M1", "name": "Jos Buttler", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-002", "list_no": 2, "set_code": "M1", "name": "Shreyas Iyer", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-003", "list_no": 3, "set_code": "M1", "name": "Rishabh Pant", "country": "India", "association": "DDCA", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"},
            {"id": "2025-004", "list_no": 4, "set_code": "M1", "name": "Kagiso Rabada", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-005", "list_no": 5, "set_code": "M1", "name": "Arshdeep Singh", "country": "India", "association": "PCA", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-006", "list_no": 6, "set_code": "M1", "name": "Mitchell Starc", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2025-007", "list_no": 7, "set_code": "M2", "name": "Yuzvendra Chahal", "country": "India", "association": "HCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-008", "list_no": 8, "set_code": "M2", "name": "Liam Livingstone", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-009", "list_no": 9, "set_code": "M2", "name": "David Miller", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 150, "rtm_team": "GT"},
            {"id": "2025-010", "list_no": 10, "set_code": "M2", "name": "KL Rahul", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-011", "list_no": 11, "set_code": "M2", "name": "Mohammad Shami", "country": "India", "association": "CAB", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "GT"},
            {"id": "2025-012", "list_no": 12, "set_code": "M2", "name": "Mohammad Siraj", "country": "India", "association": "HYCA", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2025-013", "list_no": 13, "set_code": "BA1", "name": "Harry Brook", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"},
            {"id": "2025-014", "list_no": 14, "set_code": "BA1", "name": "Devon Conway", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-015", "list_no": 15, "set_code": "BA1", "name": "Jake Fraser-Mcgurk", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"},
            {"id": "2025-016", "list_no": 16, "set_code": "BA1", "name": "Aiden Markram", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-017", "list_no": 17, "set_code": "BA1", "name": "Devdutt Padikkal", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-018", "list_no": 18, "set_code": "BA1", "name": "Rahul Tripathi", "country": "India", "association": "MACA", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-019", "list_no": 19, "set_code": "BA1", "name": "David Warner", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2025-020", "list_no": 20, "set_code": "AL1", "name": "Ravichandaran Ashwin", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-021", "list_no": 21, "set_code": "AL1", "name": "Venkatesh Iyer", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-022", "list_no": 22, "set_code": "AL1", "name": "Mitchell Marsh", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"},
            {"id": "2025-023", "list_no": 23, "set_code": "AL1", "name": "Glenn Maxwell", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-024", "list_no": 24, "set_code": "AL1", "name": "Harshal Patel", "country": "India", "association": "HCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-025", "list_no": 25, "set_code": "AL1", "name": "Rachin Ravindra", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150, "rtm_team": "CSK"},
            {"id": "2025-026", "list_no": 26, "set_code": "AL1", "name": "Marcus Stoinis", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2025-027", "list_no": 27, "set_code": "WK1", "name": "Jonny Bairstow", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-028", "list_no": 28, "set_code": "WK1", "name": "Quinton De Kock", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-029", "list_no": 29, "set_code": "WK1", "name": "Rahmanullah Gurbaz", "country": "Afghanistan", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-030", "list_no": 30, "set_code": "WK1", "name": "Ishan Kishan", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-031", "list_no": 31, "set_code": "WK1", "name": "Phil Salt", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-032", "list_no": 32, "set_code": "WK1", "name": "Jitesh Sharma", "country": "India", "association": "VCA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100, "rtm_team": "PBKS"}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2025-033", "list_no": 33, "set_code": "FA1", "name": "Syed Khaleel Ahmed", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"},
            {"id": "2025-575", "list_no": 575, "set_code": "FA1", "name": "Jofra Archer", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-034", "list_no": 34, "set_code": "FA1", "name": "Trent Boult", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-035", "list_no": 35, "set_code": "FA1", "name": "Josh Hazlewood", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-036", "list_no": 36, "set_code": "FA1", "name": "Avesh Khan", "country": "India", "association": "MPCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-037", "list_no": 37, "set_code": "FA1", "name": "Prasidh Krishna", "country": "India", "association": "KSCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-038", "list_no": 38, "set_code": "FA1", "name": "T. Natarajan", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-039", "list_no": 39, "set_code": "FA1", "name": "Anrich Nortje", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2025-040", "list_no": 40, "set_code": "SP1", "name": "Noor Ahmad", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "GT"},
            {"id": "2025-041", "list_no": 41, "set_code": "SP1", "name": "Rahul Chahar", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 100, "rtm_team": "PBKS"},
            {"id": "2025-042", "list_no": 42, "set_code": "SP1", "name": "Wanindu Hasaranga", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-043", "list_no": 43, "set_code": "SP1", "name": "Waqar Salamkheil", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-044", "list_no": 44, "set_code": "SP1", "name": "Maheesh Theekshana", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-045", "list_no": 45, "set_code": "SP1", "name": "Adam Zampa", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2025-046", "list_no": 46, "set_code": "UBA1", "name": "Yash Dhull", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-047", "list_no": 47, "set_code": "UBA1", "name": "Abhinav Manohar", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-048", "list_no": 48, "set_code": "UBA1", "name": "Karun Nair", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-049", "list_no": 49, "set_code": "UBA1", "name": "Angkrish Raghuvanshi", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-050", "list_no": 50, "set_code": "UBA1", "name": "Anmolpreet Singh", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"},
            {"id": "2025-051", "list_no": 51, "set_code": "UBA1", "name": "Atharva Taide", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-052", "list_no": 52, "set_code": "UBA1", "name": "Nehal Wadhera", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2025-053", "list_no": 53, "set_code": "UAL1", "name": "Harpreet Brar", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-054", "list_no": 54, "set_code": "UAL1", "name": "Naman Dhir", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-055", "list_no": 55, "set_code": "UAL1", "name": "Mahipal Lomror", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 50, "rtm_team": "RCB"},
            {"id": "2025-056", "list_no": 56, "set_code": "UAL1", "name": "Sameer Rizvi", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-057", "list_no": 57, "set_code": "UAL1", "name": "Abdul Samad", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"},
            {"id": "2025-058", "list_no": 58, "set_code": "UAL1", "name": "Vijay Shankar", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-059", "list_no": 59, "set_code": "UAL1", "name": "Ashutosh Sharma", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-060", "list_no": 60, "set_code": "UAL1", "name": "Nishant Sindhu", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-061", "list_no": 61, "set_code": "UAL1", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2025-062", "list_no": 62, "set_code": "UWK1", "name": "Aryan Juyal", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-063", "list_no": 63, "set_code": "UWK1", "name": "Kumar Kushagra", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-064", "list_no": 64, "set_code": "UWK1", "name": "Robin Minz", "country": "India", "association": "JSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-065", "list_no": 65, "set_code": "UWK1", "name": "Anuj Rawat", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-066", "list_no": 66, "set_code": "UWK1", "name": "Luvnith Sisodia", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-067", "list_no": 67, "set_code": "UWK1", "name": "Vishnu Vinod", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-068", "list_no": 68, "set_code": "UWK1", "name": "Upendra Singh Yadav", "country": "India", "association": "RSPB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2025-069", "list_no": 69, "set_code": "UFA1", "name": "Vaibhav Arora", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-070", "list_no": 70, "set_code": "UFA1", "name": "Rasikh Dar", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-071", "list_no": 71, "set_code": "UFA1", "name": "Akash Madhwal", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-072", "list_no": 72, "set_code": "UFA1", "name": "Mohit Sharma", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2025-073", "list_no": 73, "set_code": "UFA1", "name": "Simarjeet Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-074", "list_no": 74, "set_code": "UFA1", "name": "Yash Thakur", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-075", "list_no": 75, "set_code": "UFA1", "name": "Kartik Tyagi", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2025-076", "list_no": 76, "set_code": "UFA1", "name": "Vyshak Vijaykumar", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2025-077", "list_no": 77, "set_code": "USP1", "name": "Piyush Chawla", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 50, "rtm_team": "MI"},
            {"id": "2025-078", "list_no": 78, "set_code": "USP1", "name": "Shreyas Gopal", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-079", "list_no": 79, "set_code": "USP1", "name": "Mayank Markande", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"},
            {"id": "2025-080", "list_no": 80, "set_code": "USP1", "name": "Suyash Sharma", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-081", "list_no": 81, "set_code": "USP1", "name": "Karn Sharma", "country": "India", "association": "RSPB", "role": "bowler", "category": "uncapped", "base_price_lakh": 50, "rtm_team": "RCB"},
            {"id": "2025-082", "list_no": 82, "set_code": "USP1", "name": "Kumar Kartikeya Singh", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-083", "list_no": 83, "set_code": "USP1", "name": "Manav Suthar", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2025-084", "list_no": 84, "set_code": "BA2", "name": "Mayank Agarawal", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-085", "list_no": 85, "set_code": "BA2", "name": "Faf Du Plessis", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-086", "list_no": 86, "set_code": "BA2", "name": "Glenn Phillips", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-087", "list_no": 87, "set_code": "BA2", "name": "Rovman Powell", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-088", "list_no": 88, "set_code": "BA2", "name": "Ajinkya Rahane", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 150, "rtm_team": "CSK"},
            {"id": "2025-089", "list_no": 89, "set_code": "BA2", "name": "Prithvi Shaw", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 75, "rtm_team": "DC"},
            {"id": "2025-090", "list_no": 90, "set_code": "BA2", "name": "Kane Williamson", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "GT"}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2025-091", "list_no": 91, "set_code": "AL2", "name": "Sam Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-092", "list_no": 92, "set_code": "AL2", "name": "Marco Jansen", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-093", "list_no": 93, "set_code": "AL2", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-094", "list_no": 94, "set_code": "AL2", "name": "Krunal Pandya", "country": "India", "association": "BCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-095", "list_no": 95, "set_code": "AL2", "name": "Nitish Rana", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-096", "list_no": 96, "set_code": "AL2", "name": "Washington Sundar", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-097", "list_no": 97, "set_code": "AL2", "name": "Shardul Thakur", "country": "India", "association": "MCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2025-098", "list_no": 98, "set_code": "WK2", "name": "K.S Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-099", "list_no": 99, "set_code": "WK2", "name": "Alex Carey", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-100", "list_no": 100, "set_code": "WK2", "name": "Donovan Ferreira", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-101", "list_no": 101, "set_code": "WK2", "name": "Shai Hope", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 125, "rtm_team": "DC"},
            {"id": "2025-102", "list_no": 102, "set_code": "WK2", "name": "Josh Inglis", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-103", "list_no": 103, "set_code": "WK2", "name": "Ryan Rickelton", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2025-104", "list_no": 104, "set_code": "FA2", "name": "Deepak Chahar", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-105", "list_no": 105, "set_code": "FA2", "name": "Gerald Coetzee", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-106", "list_no": 106, "set_code": "FA2", "name": "Akash Deep", "country": "India", "association": "CAB", "role": "bowler", "category": "capped", "base_price_lakh": 100, "rtm_team": "RCB"},
            {"id": "2025-107", "list_no": 107, "set_code": "FA2", "name": "Tushar Deshpande", "country": "India", "association": "MCA", "role": "bowler", "category": "capped", "base_price_lakh": 100, "rtm_team": "CSK"},
            {"id": "2025-108", "list_no": 108, "set_code": "FA2", "name": "Lockie Ferguson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-109", "list_no": 109, "set_code": "FA2", "name": "Bhuvneshwar Kumar", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-110", "list_no": 110, "set_code": "FA2", "name": "Mukesh Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "DC"}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2025-111", "list_no": 111, "set_code": "SP2", "name": "Allah Ghazanfar", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-112", "list_no": 112, "set_code": "SP2", "name": "Akeal Hosein", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-113", "list_no": 113, "set_code": "SP2", "name": "Keshav Maharaj", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-114", "list_no": 114, "set_code": "SP2", "name": "Mujeeb Ur Rahman", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-115", "list_no": 115, "set_code": "SP2", "name": "Adil Rashid", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-116", "list_no": 116, "set_code": "SP2", "name": "Vijayakanth Viyaskanth", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2025-117", "list_no": 117, "set_code": "UBA2", "name": "Ricky Bhui", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-118", "list_no": 118, "set_code": "UBA2", "name": "Swastik Chhikara", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-119", "list_no": 119, "set_code": "UBA2", "name": "Aarya Desai", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-120", "list_no": 120, "set_code": "UBA2", "name": "Shubham Dubey", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-121", "list_no": 121, "set_code": "UBA2", "name": "Madhav Kaushik", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-122", "list_no": 122, "set_code": "UBA2", "name": "Pukhraj Mann", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-123", "list_no": 123, "set_code": "UBA2", "name": "Shaik Rasheed", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-124", "list_no": 124, "set_code": "UBA2", "name": "Himmat Singh", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2025-125", "list_no": 125, "set_code": "UAL2", "name": "Mayank Dagar", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-126", "list_no": 126, "set_code": "UAL2", "name": "Anshul Kamboj", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-127", "list_no": 127, "set_code": "UAL2", "name": "Mohd. Arshad Khan", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-128", "list_no": 128, "set_code": "UAL2", "name": "Darshan Nalkande", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-129", "list_no": 129, "set_code": "UAL2", "name": "Suyash Prabhudessai", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-130", "list_no": 130, "set_code": "UAL2", "name": "Anukul Roy", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-131", "list_no": 131, "set_code": "UAL2", "name": "Swapnil Singh", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-132", "list_no": 132, "set_code": "UAL2", "name": "Sanvir Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"}
          ]
        },
        {
          "set_no": 20,
          "players": [
            {"id": "2025-133", "list_no": 133, "set_code": "UWK2", "name": "Avanish Aravelly", "country": "India", "association": "HYCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-134", "list_no": 134, "set_code": "UWK2", "name": "Vansh Bedi", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-135", "list_no": 135, "set_code": "UWK2", "name": "Saurav Chauhan", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-136", "list_no": 136, "set_code": "UWK2", "name": "Harvik Desai", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-137", "list_no": 137, "set_code": "UWK2", "name": "Tom Kohler-Cadmore", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2025-138", "list_no": 138, "set_code": "UWK2", "name": "Kunal Rathore", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-139", "list_no": 139, "set_code": "UWK2", "name": "B.R Sharath", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 21,
          "players": [
            {"id": "2025-140", "list_no": 140, "set_code": "UFA2", "name": "Gurnoor Singh Brar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-141", "list_no": 141, "set_code": "UFA2", "name": "Mukesh Choudhary", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-142", "list_no": 142, "set_code": "UFA2", "name": "Sakib Hussain", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-143", "list_no": 143, "set_code": "UFA2", "name": "Vidwath Kaverappa", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-144", "list_no": 144, "set_code": "UFA2", "name": "Rajan Kumar", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-145", "list_no": 145, "set_code": "UFA2", "name": "Sushant Mishra", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-146", "list_no": 146, "set_code": "UFA2", "name": "Arjun Tendulkar", "country": "India", "association": "GCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"}
          ]
        },
        {
          "set_no": 22,
          "players": [
            {"id": "2025-147", "list_no": 147, "set_code": "USP2", "name": "Zeeshan Ansari", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-148", "list_no": 148, "set_code": "USP2", "name": "Prince Choudhary", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-149", "list_no": 149, "set_code": "USP2", "name": "Himanshu Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-150", "list_no": 150, "set_code": "USP2", "name": "M. Siddharth", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-151", "list_no": 151, "set_code": "USP2", "name": "Digvesh Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-152", "list_no": 152, "set_code": "USP2", "name": "Prashant Solanki", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-153", "list_no": 153, "set_code": "USP2", "name": "Jhathavedh Subramanyan", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"}
          ]
        },
        {
          "set_no": 23,
          "players": [
            {"id": "2025-154", "list_no": 154, "set_code": "BA3", "name": "Finn Allen", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-155", "list_no": 155, "set_code": "BA3", "name": "Dewald Brevis", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-156", "list_no": 156, "set_code": "BA3", "name": "Ben Duckett", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-157", "list_no": 157, "set_code": "BA3", "name": "Manish Pandey", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-158", "list_no": 158, "set_code": "BA3", "name": "Rilee Rossouw", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200, "rtm_team": "PBKS"},
            {"id": "2025-159", "list_no": 159, "set_code": "BA3", "name": "Sherfane Rutherford", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-160", "list_no": 160, "set_code": "BA3", "name": "Ashton Turner", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 100, "rtm_team": "LSG"},
            {"id": "2025-161", "list_no": 161, "set_code": "BA3", "name": "James Vince", "country": "England", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 24,
          "players": [
            {"id": "2025-162", "list_no": 162, "set_code": "AL3", "name": "Shahbaz Ahamad", "country": "India", "association": "CAB", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-163", "list_no": 163, "set_code": "AL3", "name": "Moeen Ali", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-164", "list_no": 164, "set_code": "AL3", "name": "Tim David", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-165", "list_no": 165, "set_code": "AL3", "name": "Deepak Hooda", "country": "India", "association": "RCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75, "rtm_team": "LSG"},
            {"id": "2025-166", "list_no": 166, "set_code": "AL3", "name": "Will Jacks", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-167", "list_no": 167, "set_code": "AL3", "name": "Azmatullah Omarzai", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 150, "rtm_team": "GT"},
            {"id": "2025-168", "list_no": 168, "set_code": "AL3", "name": "R. Sai Kishore", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75, "rtm_team": "GT"},
            {"id": "2025-169", "list_no": 169, "set_code": "AL3", "name": "Romario Shepherd", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 25,
          "players": [
            {"id": "2025-170", "list_no": 170, "set_code": "WK3", "name": "Tom Banton", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-171", "list_no": 171, "set_code": "WK3", "name": "Sam Billings", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-172", "list_no": 172, "set_code": "WK3", "name": "Jordan Cox", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-173", "list_no": 173, "set_code": "WK3", "name": "Ben McDermott", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-174", "list_no": 174, "set_code": "WK3", "name": "Kusal Mendis", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-175", "list_no": 175, "set_code": "WK3", "name": "Kusal Perera", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-176", "list_no": 176, "set_code": "WK3", "name": "Josh Philippe", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-177", "list_no": 177, "set_code": "WK3", "name": "Tim Seifert", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 125}
          ]
        },
        {
          "set_no": 26,
          "players": [
            {"id": "2025-178", "list_no": 178, "set_code": "FA3", "name": "Nandre Burger", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-179", "list_no": 179, "set_code": "FA3", "name": "Spencer Johnson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "GT"},
            {"id": "2025-180", "list_no": 180, "set_code": "FA3", "name": "Umran Malik", "country": "India", "association": "JKCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-181", "list_no": 181, "set_code": "FA3", "name": "Mustafizur Rahman", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-182", "list_no": 182, "set_code": "FA3", "name": "Ishant Sharma", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "DC"},
            {"id": "2025-183", "list_no": 183, "set_code": "FA3", "name": "Nuwan Thushara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-184", "list_no": 184, "set_code": "FA3", "name": "Naveen Ul Haq", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-185", "list_no": 185, "set_code": "FA3", "name": "Jaydev Unadkat", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-186", "list_no": 186, "set_code": "FA3", "name": "Umesh Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "GT"}
          ]
        },
        {
          "set_no": 27,
          "players": [
            {"id": "2025-187", "list_no": 187, "set_code": "SP3", "name": "Rishad Hossain", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-188", "list_no": 188, "set_code": "SP3", "name": "Zahir Khan Pakten", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-189", "list_no": 189, "set_code": "SP3", "name": "Nqabayomzi Peter", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-190", "list_no": 190, "set_code": "SP3", "name": "Tanveer Sangha", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-191", "list_no": 191, "set_code": "SP3", "name": "Tabraiz Shamsi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-192", "list_no": 192, "set_code": "SP3", "name": "Jeffery Vandersay", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 28,
          "players": [
            {"id": "2025-193", "list_no": 193, "set_code": "UBA3", "name": "Sachin Baby", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-194", "list_no": 194, "set_code": "UBA3", "name": "Priyam Garg", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-195", "list_no": 195, "set_code": "UBA3", "name": "Harnoor Pannu", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-196", "list_no": 196, "set_code": "UBA3", "name": "Smaran Ravichandran", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-197", "list_no": 197, "set_code": "UBA3", "name": "Shashwat Rawat", "country": "India", "association": "BCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-198", "list_no": 198, "set_code": "UBA3", "name": "Andre Siddarth", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-199", "list_no": 199, "set_code": "UBA3", "name": "Avneesh Sudha", "country": "India", "association": "CAU", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-200", "list_no": 200, "set_code": "UBA3", "name": "Apoorv Wankhade", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 29,
          "players": [
            {"id": "2025-201", "list_no": 201, "set_code": "UAL3", "name": "Yudhvir Charak", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-202", "list_no": 202, "set_code": "UAL3", "name": "Rishi Dhawan", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-203", "list_no": 203, "set_code": "UAL3", "name": "Rajvardhan Hangargekar", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-204", "list_no": 204, "set_code": "UAL3", "name": "Tanush Kotian", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-205", "list_no": 205, "set_code": "UAL3", "name": "Arshin Kulkarni", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-206", "list_no": 206, "set_code": "UAL3", "name": "Shams Mulani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"},
            {"id": "2025-207", "list_no": 207, "set_code": "UAL3", "name": "Shivam Singh", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-208", "list_no": 208, "set_code": "UAL3", "name": "Lalit Yadav", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"}
          ]
        },
        {
          "set_no": 30,
          "players": [
            {"id": "2025-209", "list_no": 209, "set_code": "UWK3", "name": "Mohammed Azharuddeen", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-210", "list_no": 210, "set_code": "UWK3", "name": "L.R Chethan", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-211", "list_no": 211, "set_code": "UWK3", "name": "Aryaman Singh Dhaliwal", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-212", "list_no": 212, "set_code": "UWK3", "name": "Urvil Patel", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-213", "list_no": 213, "set_code": "UWK3", "name": "Sanskar Rawat", "country": "India", "association": "CAU", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-214", "list_no": 214, "set_code": "UWK3", "name": "Bipin Saurabh", "country": "India", "association": "BICA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-215", "list_no": 215, "set_code": "UWK3", "name": "Tanay Thyagarajann", "country": "India", "association": "HYCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 31,
          "players": [
            {"id": "2025-216", "list_no": 216, "set_code": "UFA3", "name": "Money Grewal", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-217", "list_no": 217, "set_code": "UFA3", "name": "Ashwani Kumar", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-218", "list_no": 218, "set_code": "UFA3", "name": "Ishan Porel", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-219", "list_no": 219, "set_code": "UFA3", "name": "Abhilash Shetty", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-220", "list_no": 220, "set_code": "UFA3", "name": "Akash Singh", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "SRH"},
            {"id": "2025-221", "list_no": 221, "set_code": "UFA3", "name": "Gurjapneet Singh", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-222", "list_no": 222, "set_code": "UFA3", "name": "Basil Thampi", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 32,
          "players": [
            {"id": "2025-223", "list_no": 223, "set_code": "USP3", "name": "Murugan Ashwin", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-224", "list_no": 224, "set_code": "USP3", "name": "Shreyas Chavan", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-225", "list_no": 225, "set_code": "USP3", "name": "Chintal Gandhi", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-226", "list_no": 226, "set_code": "USP3", "name": "Raghav Goyal", "country": "India", "association": "HCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-227", "list_no": 227, "set_code": "USP3", "name": "Jagadeesha Suchith", "country": "India", "association": "NCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-228", "list_no": 228, "set_code": "USP3", "name": "Roshan Waghsare", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-229", "list_no": 229, "set_code": "USP3", "name": "Bailapudi Yeswanth", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 33,
          "players": [
            {"id": "2025-230", "list_no": 230, "set_code": "BA4", "name": "Sediqullah Atal", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-231", "list_no": 231, "set_code": "BA4", "name": "Matthew Breetzke", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-232", "list_no": 232, "set_code": "BA4", "name": "Mark Chapman", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-233", "list_no": 233, "set_code": "BA4", "name": "Brandon King", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-234", "list_no": 234, "set_code": "BA4", "name": "Evin Lewis", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-235", "list_no": 235, "set_code": "BA4", "name": "Pathum Nissanka", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-236", "list_no": 236, "set_code": "BA4", "name": "Bhanuka Rajapaksa", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-237", "list_no": 237, "set_code": "BA4", "name": "Steve Smith", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 34,
          "players": [
            {"id": "2025-238", "list_no": 238, "set_code": "AL4", "name": "Gus Atkinson", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-239", "list_no": 239, "set_code": "AL4", "name": "Tom Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-240", "list_no": 240, "set_code": "AL4", "name": "Krishnappa Gowtham", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 100, "rtm_team": "LSG"},
            {"id": "2025-241", "list_no": 241, "set_code": "AL4", "name": "Mohammad Nabi", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-242", "list_no": 242, "set_code": "AL4", "name": "Gulbadin Naib", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 100, "rtm_team": "DC"},
            {"id": "2025-243", "list_no": 243, "set_code": "AL4", "name": "Sikandar Raza", "country": "Zimbabwe", "role": "all-rounder", "category": "capped", "base_price_lakh": 125, "rtm_team": "PBKS"},
            {"id": "2025-244", "list_no": 244, "set_code": "AL4", "name": "Mitchell Santner", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200, "rtm_team": "CSK"},
            {"id": "2025-245", "list_no": 245, "set_code": "AL4", "name": "Jayant Yadav", "country": "India", "association": "HCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75, "rtm_team": "GT"}
          ]
        },
        {
          "set_no": 35,
          "players": [
            {"id": "2025-246", "list_no": 246, "set_code": "WK4", "name": "Johnson Charles", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-247", "list_no": 247, "set_code": "WK4", "name": "Litton Das", "country": "Bangladesh", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-248", "list_no": 248, "set_code": "WK4", "name": "Andre Fletcher", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-249", "list_no": 249, "set_code": "WK4", "name": "Tom Latham", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-250", "list_no": 250, "set_code": "WK4", "name": "Ollie Pope", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-251", "list_no": 251, "set_code": "WK4", "name": "Kyle Verreynne", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 36,
          "players": [
            {"id": "2025-252", "list_no": 252, "set_code": "FA4", "name": "Fazalhaq Farooqi", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-253", "list_no": 253, "set_code": "FA4", "name": "Richard Gleeson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "CSK"},
            {"id": "2025-254", "list_no": 254, "set_code": "FA4", "name": "Matt Henry", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "LSG"},
            {"id": "2025-255", "list_no": 255, "set_code": "FA4", "name": "Alzarri Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 200, "rtm_team": "RCB"},
            {"id": "2025-256", "list_no": 256, "set_code": "FA4", "name": "Kwena Maphaka", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-257", "list_no": 257, "set_code": "FA4", "name": "Kuldeep Sen", "country": "India", "association": "MPCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-258", "list_no": 258, "set_code": "FA4", "name": "Reece Topley", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "RCB"},
            {"id": "2025-259", "list_no": 259, "set_code": "FA4", "name": "Lizaad Williams", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "DC"},
            {"id": "2025-260", "list_no": 260, "set_code": "FA4", "name": "Luke Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 37,
          "players": [
            {"id": "2025-261", "list_no": 261, "set_code": "UBA4", "name": "Sachin Dhas", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-262", "list_no": 262, "set_code": "UBA4", "name": "Leus Du Plooy", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2025-263", "list_no": 263, "set_code": "UBA4", "name": "Ashwin Hebbar", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-264", "list_no": 264, "set_code": "UBA4", "name": "Rohan Kunnummal", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-265", "list_no": 265, "set_code": "UBA4", "name": "Ayush Pandey", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-266", "list_no": 266, "set_code": "UBA4", "name": "Akshat Raghuwanshi", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-267", "list_no": 267, "set_code": "UBA4", "name": "Shoun Roger", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2025-268", "list_no": 268, "set_code": "UBA4", "name": "Virat Singh", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 38,
          "players": [
            {"id": "2025-269", "list_no": 269, "set_code": "UAL4", "name": "Priyansh Arya", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-270", "list_no": 270, "set_code": "UAL4", "name": "Manoj Bhandage", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "RCB"},
            {"id": "2025-271", "list_no": 271, "set_code": "UAL4", "name": "Pravin Dubey", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-272", "list_no": 272, "set_code": "UAL4", "name": "Ajay Mandal", "country": "India", "association": "CSCSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "CSK"},
            {"id": "2025-273", "list_no": 273, "set_code": "UAL4", "name": "Prerak Mankad", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-274", "list_no": 274, "set_code": "UAL4", "name": "Vipraj Nigam", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-275", "list_no": 275, "set_code": "UAL4", "name": "Vicky Ostwal", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-276", "list_no": 276, "set_code": "UAL4", "name": "Shivalik Sharma", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "MI"}
          ]
        },
        {
          "set_no": 39,
          "players": [
            {"id": "2025-277", "list_no": 277, "set_code": "UWK4", "name": "Salil Arora", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-278", "list_no": 278, "set_code": "UWK4", "name": "Dinesh Bana", "country": "India", "association": "HCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-279", "list_no": 279, "set_code": "UWK4", "name": "Ajitesh Guruswamy", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-280", "list_no": 280, "set_code": "UWK4", "name": "Narayan Jagadeesan", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-281", "list_no": 281, "set_code": "UWK4", "name": "Shrijith Krishnan", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-282", "list_no": 282, "set_code": "UWK4", "name": "Michael Pepper", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2025-283", "list_no": 283, "set_code": "UWK4", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 40,
          "players": [
            {"id": "2025-284", "list_no": 284, "set_code": "UFA4", "name": "K.M Asif", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-285", "list_no": 285, "set_code": "UFA4", "name": "Akhil Chaudhary", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-286", "list_no": 286, "set_code": "UFA4", "name": "Himanshu Chauhan", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-287", "list_no": 287, "set_code": "UFA4", "name": "Arpit Guleria", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-288", "list_no": 288, "set_code": "UFA4", "name": "Nishanth Saranu", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-289", "list_no": 289, "set_code": "UFA4", "name": "Kuldip Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-290", "list_no": 290, "set_code": "UFA4", "name": "Prithviraj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 41,
          "players": [
            {"id": "2025-291", "list_no": 291, "set_code": "USP4", "name": "Shubham Agrawal", "country": "India", "association": "CSCSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-292", "list_no": 292, "set_code": "USP4", "name": "Jass Inder Baidwan", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-293", "list_no": 293, "set_code": "USP4", "name": "Jasmer Dhankhar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-294", "list_no": 294, "set_code": "USP4", "name": "Pulkit Narang", "country": "India", "association": "SSCB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-295", "list_no": 295, "set_code": "USP4", "name": "Saumy Pandey", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-296", "list_no": 296, "set_code": "USP4", "name": "Mohit Rathee", "country": "India", "association": "SSCB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-297", "list_no": 297, "set_code": "USP4", "name": "Himanshu Singh", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 42,
          "players": [
            {"id": "2025-298", "list_no": 298, "set_code": "BA5", "name": "Towhid Hridoy", "country": "Bangladesh", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-299", "list_no": 299, "set_code": "BA5", "name": "Mikyle Louis", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-300", "list_no": 300, "set_code": "BA5", "name": "Harry Tector", "country": "Ireland", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-301", "list_no": 301, "set_code": "BA5", "name": "Rassie Van Der Dussen", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-302", "list_no": 302, "set_code": "BA5", "name": "Will Young", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-303", "list_no": 303, "set_code": "BA5", "name": "Najibullah Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-304", "list_no": 304, "set_code": "BA5", "name": "Ibrahim Zadran", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 43,
          "players": [
            {"id": "2025-305", "list_no": 305, "set_code": "AL5", "name": "Sean Abbott", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-306", "list_no": 306, "set_code": "AL5", "name": "Jacob Bethell", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-307", "list_no": 307, "set_code": "AL5", "name": "Brydon Carse", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-308", "list_no": 308, "set_code": "AL5", "name": "Aaron Hardie", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-309", "list_no": 309, "set_code": "AL5", "name": "Sarfaraz Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-310", "list_no": 310, "set_code": "AL5", "name": "Kyle Mayers", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 150, "rtm_team": "LSG"},
            {"id": "2025-311", "list_no": 311, "set_code": "AL5", "name": "Kamindu Mendis", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-312", "list_no": 312, "set_code": "AL5", "name": "Matthew Short", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 44,
          "players": [
            {"id": "2025-313", "list_no": 313, "set_code": "FA5", "name": "Jason Behrendorff", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-314", "list_no": 314, "set_code": "FA5", "name": "Dushmantha Chameera", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-315", "list_no": 315, "set_code": "FA5", "name": "Nathan Ellis", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 125, "rtm_team": "PBKS"},
            {"id": "2025-316", "list_no": 316, "set_code": "FA5", "name": "Shamar Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "LSG"},
            {"id": "2025-317", "list_no": 317, "set_code": "FA5", "name": "Josh Little", "country": "Ireland", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "GT"},
            {"id": "2025-318", "list_no": 318, "set_code": "FA5", "name": "Shivam Mavi", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "LSG"},
            {"id": "2025-319", "list_no": 319, "set_code": "FA5", "name": "Jhye Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150, "rtm_team": "DC"},
            {"id": "2025-320", "list_no": 320, "set_code": "FA5", "name": "Navdeep Saini", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 45,
          "players": [
            {"id": "2025-321", "list_no": 321, "set_code": "UBA5", "name": "Tanmay Agarwal", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-322", "list_no": 322, "set_code": "UBA5", "name": "Amandeep Khare", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-323", "list_no": 323, "set_code": "UBA5", "name": "Ayush Mhatre", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-324", "list_no": 324, "set_code": "UBA5", "name": "Salman Nizar", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-325", "list_no": 325, "set_code": "UBA5", "name": "Aniket Verma", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-326", "list_no": 326, "set_code": "UBA5", "name": "Sumeet Verma", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-327", "list_no": 327, "set_code": "UBA5", "name": "Manan Vohra", "country": "India", "association": "UTCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-328", "list_no": 328, "set_code": "UBA5", "name": "Samarth Vyas", "country": "India", "association": "SCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 46,
          "players": [
            {"id": "2025-329", "list_no": 329, "set_code": "UAL5", "name": "Raj Angad Bawa", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-330", "list_no": 330, "set_code": "UAL5", "name": "Emanjot Chahal", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-331", "list_no": 331, "set_code": "UAL5", "name": "Musheer Khan", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-332", "list_no": 332, "set_code": "UAL5", "name": "Manvanth Kumar L", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-333", "list_no": 333, "set_code": "UAL5", "name": "Mayank Rawat", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-334", "list_no": 334, "set_code": "UAL5", "name": "Suryansh Shedge", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-335", "list_no": 335, "set_code": "UAL5", "name": "Hritik Shokeen", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-336", "list_no": 336, "set_code": "UAL5", "name": "Sonu Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 47,
          "players": [
            {"id": "2025-337", "list_no": 337, "set_code": "UWK5", "name": "S. Rithik Easwaran", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-338", "list_no": 338, "set_code": "UWK5", "name": "Anmol Malhotra", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-339", "list_no": 339, "set_code": "UWK5", "name": "Pradosh Paul", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-340", "list_no": 340, "set_code": "UWK5", "name": "Karteek Sharma", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-341", "list_no": 341, "set_code": "UWK5", "name": "Akash Singh", "country": "India", "association": "ARCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-342", "list_no": 342, "set_code": "UWK5", "name": "Tejasvi Singh", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-343", "list_no": 343, "set_code": "UWK5", "name": "Siddharth Yadav", "country": "India", "association": "UPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 48,
          "players": [
            {"id": "2025-344", "list_no": 344, "set_code": "UFA5", "name": "Saurabh Dubey", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-345", "list_no": 345, "set_code": "UFA5", "name": "Aaqib Khan", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-346", "list_no": 346, "set_code": "UFA5", "name": "Kulwant Khejroliya", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-347", "list_no": 347, "set_code": "UFA5", "name": "Ankit Singh Rajpoot", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-348", "list_no": 348, "set_code": "UFA5", "name": "Divesh Sharma", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-349", "list_no": 349, "set_code": "UFA5", "name": "Naman Tiwari", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-350", "list_no": 350, "set_code": "UFA5", "name": "Prince Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 49,
          "players": [
            {"id": "2025-351", "list_no": 351, "set_code": "USP5", "name": "Kunal Singh Chibb", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-352", "list_no": 352, "set_code": "USP5", "name": "Yuvraj Chudasama", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-353", "list_no": 353, "set_code": "USP5", "name": "Deepak Devadiga", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-354", "list_no": 354, "set_code": "USP5", "name": "Ramesh Prasad", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-355", "list_no": 355, "set_code": "USP5", "name": "Shivam Shukla", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-356", "list_no": 356, "set_code": "USP5", "name": "Himanshu Singh", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-357", "list_no": 357, "set_code": "USP5", "name": "Tejpreet Singh", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 50,
          "players": [
            {"id": "2025-358", "list_no": 358, "set_code": "AL6", "name": "Qais Ahmad", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-359", "list_no": 359, "set_code": "AL6", "name": "Charith Asalanka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-360", "list_no": 360, "set_code": "AL6", "name": "Michael Bracewell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-361", "list_no": 361, "set_code": "AL6", "name": "Gudakesh Motie", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-362", "list_no": 362, "set_code": "AL6", "name": "Daniel Mousley", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-363", "list_no": 363, "set_code": "AL6", "name": "Jamie Overton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-364", "list_no": 364, "set_code": "AL6", "name": "Dunith Wellalage", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 51,
          "players": [
            {"id": "2025-365", "list_no": 365, "set_code": "FA6", "name": "Ottneil Baartman", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-366", "list_no": 366, "set_code": "FA6", "name": "Xavier Bartlett", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-367", "list_no": 367, "set_code": "FA6", "name": "Dilshan Madushanka", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-368", "list_no": 368, "set_code": "FA6", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-369", "list_no": 369, "set_code": "FA6", "name": "Lungisani Ngidi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 100, "rtm_team": "DC"},
            {"id": "2025-370", "list_no": 370, "set_code": "FA6", "name": "William O'Rourke", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-371", "list_no": 371, "set_code": "FA6", "name": "Chetan Sakariya", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-372", "list_no": 372, "set_code": "FA6", "name": "Sandeep Warrier", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 75, "rtm_team": "GT"}
          ]
        },
        {
          "set_no": 52,
          "players": [
            {"id": "2025-373", "list_no": 373, "set_code": "UBA6", "name": "Musaif Ajaz", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-374", "list_no": 374, "set_code": "UBA6", "name": "Agni Chopra", "country": "India", "association": "CAM", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-375", "list_no": 375, "set_code": "UBA6", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-376", "list_no": 376, "set_code": "UBA6", "name": "Sudip Gharami", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-377", "list_no": 377, "set_code": "UBA6", "name": "Shubham Khajuria", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-378", "list_no": 378, "set_code": "UBA6", "name": "Akhil Rawat", "country": "India", "association": "CAU", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-379", "list_no": 379, "set_code": "UBA6", "name": "Prateek Yadav", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 53,
          "players": [
            {"id": "2025-380", "list_no": 380, "set_code": "UAL6", "name": "Abdul Bazith", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-381", "list_no": 381, "set_code": "UAL6", "name": "K.C Cariappa", "country": "India", "association": "CAM", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-382", "list_no": 382, "set_code": "UAL6", "name": "Yuvraj Chaudhary", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-383", "list_no": 383, "set_code": "UAL6", "name": "Aman Khan", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-384", "list_no": 384, "set_code": "UAL6", "name": "Sumit Kumar", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30, "rtm_team": "DC"},
            {"id": "2025-385", "list_no": 385, "set_code": "UAL6", "name": "Kamlesh Nagarkoti", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-386", "list_no": 386, "set_code": "UAL6", "name": "Hardik Raj", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-387", "list_no": 387, "set_code": "UAL6", "name": "Harsh Tyagi", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 54,
          "players": [
            {"id": "2025-388", "list_no": 388, "set_code": "UWK6", "name": "M. Ajnas", "country": "India", "association": "KCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-389", "list_no": 389, "set_code": "UWK6", "name": "Unmukt Chand", "country": "USA", "role": "wicketkeeper", "category": "associate", "base_price_lakh": 30},
            {"id": "2025-390", "list_no": 390, "set_code": "UWK6", "name": "Tejasvi Dahiya", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-391", "list_no": 391, "set_code": "UWK6", "name": "Sumit Ghadigaonkar", "country": "India", "association": "ASCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-392", "list_no": 392, "set_code": "UWK6", "name": "Baba Indrajith", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-393", "list_no": 393, "set_code": "UWK6", "name": "Muhammed Khan", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-394", "list_no": 394, "set_code": "UWK6", "name": "Bhagmender Lather", "country": "India", "association": "UTCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-577", "list_no": 577, "set_code": "UWK6", "name": "Hardik Tamore", "country": "India", "association": "MCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 55,
          "players": [
            {"id": "2025-395", "list_no": 395, "set_code": "UFA6", "name": "Baltej Dhanda", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-396", "list_no": 396, "set_code": "UFA6", "name": "Ali Khan", "country": "USA", "role": "bowler", "category": "associate", "base_price_lakh": 30},
            {"id": "2025-397", "list_no": 397, "set_code": "UFA6", "name": "Ravi Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-398", "list_no": 398, "set_code": "UFA6", "name": "Vineet Panwar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-399", "list_no": 399, "set_code": "UFA6", "name": "Vidyadhar Patil", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-400", "list_no": 400, "set_code": "UFA6", "name": "Aradhya Shukla", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-401", "list_no": 401, "set_code": "UFA6", "name": "Abhinandan Singh", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 56,
          "players": [
            {"id": "2025-402", "list_no": 402, "set_code": "AL7", "name": "Cooper Connolly", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-403", "list_no": 403, "set_code": "AL7", "name": "Dushan Hemantha", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-404", "list_no": 404, "set_code": "AL7", "name": "Jason Holder", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-405", "list_no": 405, "set_code": "AL7", "name": "Karim Janat", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-406", "list_no": 406, "set_code": "AL7", "name": "Jimmy Neesham", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-407", "list_no": 407, "set_code": "AL7", "name": "Daniel Sams", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-408", "list_no": 408, "set_code": "AL7", "name": "William Sutherland", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 57,
          "players": [
            {"id": "2025-409", "list_no": 409, "set_code": "FA7", "name": "Taskin Ahmed", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-410", "list_no": 410, "set_code": "FA7", "name": "Ben Dwarshuis", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-411", "list_no": 411, "set_code": "FA7", "name": "Obed McCoy", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-412", "list_no": 412, "set_code": "FA7", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-413", "list_no": 413, "set_code": "FA7", "name": "Lance Morris", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-414", "list_no": 414, "set_code": "FA7", "name": "Olly Stone", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-415", "list_no": 415, "set_code": "FA7", "name": "Daniel Worrall", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 58,
          "players": [
            {"id": "2025-416", "list_no": 416, "set_code": "UBA7", "name": "Pyla Avinash", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-417", "list_no": 417, "set_code": "UBA7", "name": "Kiran Chormale", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-418", "list_no": 418, "set_code": "UBA7", "name": "Ashish Dahariya", "country": "India", "association": "CSCSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-419", "list_no": 419, "set_code": "UBA7", "name": "Tushar Raheja", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-420", "list_no": 420, "set_code": "UBA7", "name": "Sarthak Ranjan", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-421", "list_no": 421, "set_code": "UBA7", "name": "Abhijeet Tomar", "country": "India", "association": "RCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 59,
          "players": [
            {"id": "2025-422", "list_no": 422, "set_code": "UAL7", "name": "Krish Bhagat", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-423", "list_no": 423, "set_code": "UAL7", "name": "Sohraab Dhaliwal", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-424", "list_no": 424, "set_code": "UAL7", "name": "Harsh Dubey", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-425", "list_no": 425, "set_code": "UAL7", "name": "Ramakrishna Ghosh", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-426", "list_no": 426, "set_code": "UAL7", "name": "Raj Limbani", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-427", "list_no": 427, "set_code": "UAL7", "name": "Ninad Rathva", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-428", "list_no": 428, "set_code": "UAL7", "name": "Vivrant Sharma", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-429", "list_no": 429, "set_code": "UAL7", "name": "Shiva Singh", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 60,
          "players": [
            {"id": "2025-430", "list_no": 430, "set_code": "UFA7", "name": "Sayed Irfan Aftab", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-431", "list_no": 431, "set_code": "UFA7", "name": "Anirudh Chowdhary", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-432", "list_no": 432, "set_code": "UFA7", "name": "Anshuman Hooda", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-433", "list_no": 433, "set_code": "UFA7", "name": "Siddharth Kaul", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2025-434", "list_no": 434, "set_code": "UFA7", "name": "Prashant Sai Painkra", "country": "India", "association": "CSCSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-435", "list_no": 435, "set_code": "UFA7", "name": "Venkata Satyanarayana Penmetsa", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-436", "list_no": 436, "set_code": "UFA7", "name": "Yeddala Reddy", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 61,
          "players": [
            {"id": "2025-437", "list_no": 437, "set_code": "AL8", "name": "Zak Foulkes", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-438", "list_no": 438, "set_code": "AL8", "name": "Chris Green", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-439", "list_no": 439, "set_code": "AL8", "name": "Shakib Al Hasan", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-440", "list_no": 440, "set_code": "AL8", "name": "Mehidy Hasan Miraz", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-441", "list_no": 441, "set_code": "AL8", "name": "Wiaan Mulder", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-442", "list_no": 442, "set_code": "AL8", "name": "Dwaine Pretorius", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-443", "list_no": 443, "set_code": "AL8", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 62,
          "players": [
            {"id": "2025-444", "list_no": 444, "set_code": "FA8", "name": "Shoriful Islam", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-445", "list_no": 445, "set_code": "FA8", "name": "Blessing Muzarabani", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-446", "list_no": 446, "set_code": "FA8", "name": "Matthew Potts", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-447", "list_no": 447, "set_code": "FA8", "name": "Tanzim Hasan Sakib", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-448", "list_no": 448, "set_code": "FA8", "name": "Benjamin Sears", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-449", "list_no": 449, "set_code": "FA8", "name": "Tim Southee", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-450", "list_no": 450, "set_code": "FA8", "name": "John Turner", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 63,
          "players": [
            {"id": "2025-451", "list_no": 451, "set_code": "UBA8", "name": "Joshua Brown", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-452", "list_no": 452, "set_code": "UBA8", "name": "Oliver Davies", "country": "Australia", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-453", "list_no": 453, "set_code": "UBA8", "name": "Bevan John Jacobs", "country": "New Zealand", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-454", "list_no": 454, "set_code": "UBA8", "name": "Atharva Kale", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-455", "list_no": 455, "set_code": "UBA8", "name": "Abhishek Nair", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-456", "list_no": 456, "set_code": "UBA8", "name": "Vishwanath Pratap Singh", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 64,
          "players": [
            {"id": "2025-457", "list_no": 457, "set_code": "UAL8", "name": "Nasir Lone", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-458", "list_no": 458, "set_code": "UAL8", "name": "Brandon McMullen", "country": "Scotland", "role": "all-rounder", "category": "associate", "base_price_lakh": 30},
            {"id": "2025-459", "list_no": 459, "set_code": "UAL8", "name": "S. Midhun", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-460", "list_no": 460, "set_code": "UAL8", "name": "Abid Mushtaq", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-461", "list_no": 461, "set_code": "UAL8", "name": "Mahesh Pithiya", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-462", "list_no": 462, "set_code": "UAL8", "name": "Maramreddy Reddy", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-463", "list_no": 463, "set_code": "UAL8", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-464", "list_no": 464, "set_code": "UAL8", "name": "Jonty Sidhu", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 65,
          "players": [
            {"id": "2025-465", "list_no": 465, "set_code": "UFA8", "name": "Mohit Avasthi", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-466", "list_no": 466, "set_code": "UFA8", "name": "Faridoon Dawoodzai", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-467", "list_no": 467, "set_code": "UFA8", "name": "Praful Hinge", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-468", "list_no": 468, "set_code": "UFA8", "name": "Pankaj Jaswal", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-469", "list_no": 469, "set_code": "UFA8", "name": "Vijay Kumar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-470", "list_no": 470, "set_code": "UFA8", "name": "Ashok Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-471", "list_no": 471, "set_code": "UFA8", "name": "Mujtaba Yousuf", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 66,
          "players": [
            {"id": "2025-472", "list_no": 472, "set_code": "AL9", "name": "Ashton Agar", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-473", "list_no": 473, "set_code": "AL9", "name": "Roston Chase", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-474", "list_no": 474, "set_code": "AL9", "name": "Junior Dala", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-475", "list_no": 475, "set_code": "AL9", "name": "Mahedi Hasan", "country": "Bangladesh", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-476", "list_no": 476, "set_code": "AL9", "name": "Nangeyalia Kharote", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-477", "list_no": 477, "set_code": "AL9", "name": "Dan Lawrence", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-478", "list_no": 478, "set_code": "AL9", "name": "Nathan Smith", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 100}
          ]
        },
        {
          "set_no": 67,
          "players": [
            {"id": "2025-479", "list_no": 479, "set_code": "FA9", "name": "James Anderson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-480", "list_no": 480, "set_code": "FA9", "name": "Kyle Jamieson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2025-481", "list_no": 481, "set_code": "FA9", "name": "Chris Jordan", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-482", "list_no": 482, "set_code": "FA9", "name": "Hasan Mahmud", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-483", "list_no": 483, "set_code": "FA9", "name": "Tymal Mills", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2025-484", "list_no": 484, "set_code": "FA9", "name": "David Payne", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-485", "list_no": 485, "set_code": "FA9", "name": "Nahid Rana", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 68,
          "players": [
            {"id": "2025-486", "list_no": 486, "set_code": "UBA9", "name": "Prayas Ray Barman", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-487", "list_no": 487, "set_code": "UBA9", "name": "Jafar Jamal", "country": "India", "association": "TNCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-488", "list_no": 488, "set_code": "UBA9", "name": "Ayaz Khan", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-489", "list_no": 489, "set_code": "UBA9", "name": "Kaushik Maity", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-490", "list_no": 490, "set_code": "UBA9", "name": "Rituraj Sharma", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-491", "list_no": 491, "set_code": "UBA9", "name": "Vaibhav Suryavanshi", "country": "India", "association": "BICA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 69,
          "players": [
            {"id": "2025-492", "list_no": 492, "set_code": "UAL9", "name": "Kartik Chadha", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-493", "list_no": 493, "set_code": "UAL9", "name": "Writtick Chatterjee", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-494", "list_no": 494, "set_code": "UAL9", "name": "Prerit Dutta", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-495", "list_no": 495, "set_code": "UAL9", "name": "Rajneesh Gurbani", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-496", "list_no": 496, "set_code": "UAL9", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-497", "list_no": 497, "set_code": "UAL9", "name": "Saransh Jain", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-498", "list_no": 498, "set_code": "UAL9", "name": "Ripal Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-499", "list_no": 499, "set_code": "UAL9", "name": "Akash Vashisht", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 70,
          "players": [
            {"id": "2025-500", "list_no": 500, "set_code": "UFA9", "name": "Anirudh Kanwar", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-501", "list_no": 501, "set_code": "UFA9", "name": "Shubham Kapse", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-502", "list_no": 502, "set_code": "UFA9", "name": "Atif Mushtaq", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-503", "list_no": 503, "set_code": "UFA9", "name": "Dipesh Parwani", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-504", "list_no": 504, "set_code": "UFA9", "name": "Manish Reddy", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-505", "list_no": 505, "set_code": "UFA9", "name": "Chetan Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-506", "list_no": 506, "set_code": "UFA9", "name": "Avinash Singh", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 71,
          "players": [
            {"id": "2025-507", "list_no": 507, "set_code": "AL10", "name": "Alick Athanaze", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-508", "list_no": 508, "set_code": "AL10", "name": "Hilton Cartwright", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-509", "list_no": 509, "set_code": "AL10", "name": "Dominic Drakes", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-511", "list_no": 511, "set_code": "AL10", "name": "Matthew Forde", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-512", "list_no": 512, "set_code": "AL10", "name": "Patrick Kruger", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-514", "list_no": 514, "set_code": "AL10", "name": "Michael Neser", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-517", "list_no": 517, "set_code": "AL10", "name": "Keemo Paul", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2025-518", "list_no": 518, "set_code": "AL10", "name": "Odean Smith", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 72,
          "players": [
            {"id": "2025-510", "list_no": 510, "set_code": "FA10", "name": "Daryn Dupavillon", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-513", "list_no": 513, "set_code": "FA10", "name": "Lahiru Kumara", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-515", "list_no": 515, "set_code": "FA10", "name": "Richard Ngarava", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2025-516", "list_no": 516, "set_code": "FA10", "name": "Wayne Parnell", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2025-519", "list_no": 519, "set_code": "FA10", "name": "Andrew Tye", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 73,
          "players": [
            {"id": "2025-520", "list_no": 520, "set_code": "UAL10", "name": "Ajay Ahlawat", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2025-521", "list_no": 521, "set_code": "UAL10", "name": "Corbin Bosch", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-522", "list_no": 522, "set_code": "UAL10", "name": "Mayank Gusain", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-523", "list_no": 523, "set_code": "UAL10", "name": "Mukhtar Hussain", "country": "India", "association": "ASCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-524", "list_no": 524, "set_code": "UAL10", "name": "Girinath Reddy", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-525", "list_no": 525, "set_code": "UAL10", "name": "Jalaj Saxena", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2025-526", "list_no": 526, "set_code": "UAL10", "name": "Yajas Sharma", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-527", "list_no": 527, "set_code": "UAL10", "name": "Sanjay Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 74,
          "players": [
            {"id": "2025-528", "list_no": 528, "set_code": "UFA10", "name": "Vishal Godara", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-529", "list_no": 529, "set_code": "UFA10", "name": "Eshan Malinga", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-530", "list_no": 530, "set_code": "UFA10", "name": "Samarth Nagraj", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-531", "list_no": 531, "set_code": "UFA10", "name": "Abhishek Saini", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-532", "list_no": 532, "set_code": "UFA10", "name": "Dumindu Sewmina", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-533", "list_no": 533, "set_code": "UFA10", "name": "Pradyuman Kumar Singh", "country": "India", "association": "UTCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-534", "list_no": 534, "set_code": "UFA10", "name": "Vasu Vats", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 75,
          "players": [
            {"id": "2025-535", "list_no": 535, "set_code": "UAL11", "name": "Umang Kumar", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-536", "list_no": 536, "set_code": "UAL11", "name": "Mohamed Ali", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-537", "list_no": 537, "set_code": "UAL11", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-538", "list_no": 538, "set_code": "UAL11", "name": "Vaisakh Chandran", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-539", "list_no": 539, "set_code": "UAL11", "name": "Auqib Dar", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-540", "list_no": 540, "set_code": "UAL11", "name": "Rohit Rayudu", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-541", "list_no": 541, "set_code": "UAL11", "name": "Uday Saharan", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-542", "list_no": 542, "set_code": "UAL11", "name": "Ayush Vartak", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 76,
          "players": [
            {"id": "2025-543", "list_no": 543, "set_code": "UAL12", "name": "Baba Aparajith", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-544", "list_no": 544, "set_code": "UAL12", "name": "Sumit Kumar Beniwal", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-545", "list_no": 545, "set_code": "UAL12", "name": "Nishunk Birla", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-546", "list_no": 546, "set_code": "UAL12", "name": "Digvijay Deshmukh", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-547", "list_no": 547, "set_code": "UAL12", "name": "Lakshay Jain", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-548", "list_no": 548, "set_code": "UAL12", "name": "Duan Jansen", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-549", "list_no": 549, "set_code": "UAL12", "name": "Kritagya Singh", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-550", "list_no": 550, "set_code": "UAL12", "name": "P. Vignesh", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 77,
          "players": [
            {"id": "2025-551", "list_no": 551, "set_code": "UAL13", "name": "Sabhay Chadha", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-552", "list_no": 552, "set_code": "UAL13", "name": "Ben Howell", "country": "England", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2025-553", "list_no": 553, "set_code": "UAL13", "name": "Hemanth Kumar", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-554", "list_no": 554, "set_code": "UAL13", "name": "Rohan Rana", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-555", "list_no": 555, "set_code": "UAL13", "name": "Bharat Sharma", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-556", "list_no": 556, "set_code": "UAL13", "name": "Pratham Singh", "country": "India", "association": "RSPB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-557", "list_no": 557, "set_code": "UAL13", "name": "Tripurana Vijay", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-558", "list_no": 558, "set_code": "UAL13", "name": "Ravi Yadav", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 78,
          "players": [
            {"id": "2025-559", "list_no": 559, "set_code": "UAL14", "name": "Arjun Azad", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-560", "list_no": 560, "set_code": "UAL14", "name": "Abhay Choudhary", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-561", "list_no": 561, "set_code": "UAL14", "name": "Gaurav Gambhir", "country": "India", "association": "UTCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-562", "list_no": 562, "set_code": "UAL14", "name": "Shubham Garhwal", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-563", "list_no": 563, "set_code": "UAL14", "name": "Tejasvi Jaiswal", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-564", "list_no": 564, "set_code": "UAL14", "name": "Sairaj Patil", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-565", "list_no": 565, "set_code": "UAL14", "name": "Madhav Tiwari", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-566", "list_no": 566, "set_code": "UAL14", "name": "Kamal Tripathi", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 79,
          "players": [
            {"id": "2025-567", "list_no": 567, "set_code": "UAL15", "name": "Prashant Chauhan", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-568", "list_no": 568, "set_code": "UAL15", "name": "Yash Dabas", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-569", "list_no": 569, "set_code": "UAL15", "name": "Dhruv Kaushik", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-570", "list_no": 570, "set_code": "UAL15", "name": "Khrievitso Kense", "country": "India", "association": "NCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-571", "list_no": 571, "set_code": "UAL15", "name": "Akash Parkar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-572", "list_no": 572, "set_code": "UAL15", "name": "Vignesh Puthur", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-573", "list_no": 573, "set_code": "UAL15", "name": "Tripuresh Singh", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-574", "list_no": 574, "set_code": "UAL15", "name": "Vijay Yadav", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2025-576", "list_no": 576, "set_code": "UAL15", "name": "Saurabh Netravalkar", "country": "USA", "role": "bowler", "category": "associate", "base_price_lakh": 30}
          ]
        }
      ],
      "supplemental_players": [],
      "source_note": "The initial announcement listed 574 players. The revised 577-entry IPL book adds Jofra Archer, Saurabh Netravalkar and Hardik Tamore. Archer is printed inside set 6 as list number 575. RTM means Right to Match.",
      "sources": [
        {"title": "IPL revised catalogue and RTM eligibility", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/6E2lO7kLr5D84oVOWK5ObY/528abc7f4c308e5454e22988a2081107/IPL_2025_Auction_List_Nov_19.pdf"},
        {"title": "IPL squads, purses and RTM counts", "url": "https://www.iplt20.com/news/article/tata-ipl-2025-player-retentions-list-announced"},
        {"title": "IPL initial shortlist", "url": "https://www.iplt20.com/news/article/tata-ipl-2025-player-auction-list-announced"},
        {"title": "Three late catalogue additions", "url": "https://www.livemint.com/sports/cricket-news/ipl-2025mega-auction-complete-list-of-577-players-to-go-under-hammer-in-saudi-arabia-saurabh-netravalkar-jofra-archer-11732425097120.html"}
      ]
    },
    "2026": {
      "season": 2026,
      "auction_dates": ["2025-12-16"],
      "venue": "Abu Dhabi",
      "auction_type": "mini",
      "pool_status": "published",
      "initial_shortlist_count": 350,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 4340,
          "squad_count": 16,
          "overseas_count": 4,
          "open_slots": 9,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Anshul Kamboj", "overseas": false, "entry": "retained"},
            {"name": "Gurjapneet Singh", "overseas": false, "entry": "retained"},
            {"name": "Jamie Overton", "overseas": true, "entry": "retained"},
            {"name": "MS Dhoni", "overseas": false, "entry": "retained"},
            {"name": "Mukesh Choudhary", "overseas": false, "entry": "retained"},
            {"name": "Nathan Ellis", "overseas": true, "entry": "retained"},
            {"name": "Noor Ahmad", "overseas": true, "entry": "retained"},
            {"name": "Ramakrishna Ghosh", "overseas": false, "entry": "retained"},
            {"name": "Sanju Samson", "overseas": false, "entry": "trade"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Shivam Dube", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Gopal", "overseas": false, "entry": "retained"},
            {"name": "Syed Khaleel Ahmed", "overseas": false, "entry": "retained"},
            {"name": "Ayush Mhatre", "overseas": false, "entry": "retained"},
            {"name": "Dewald Brevis", "overseas": true, "entry": "retained"},
            {"name": "Urvil Patel", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 2180,
          "squad_count": 17,
          "overseas_count": 3,
          "open_slots": 8,
          "open_overseas_slots": 5,
          "squad": [
            {"name": "Abhishek Porel", "overseas": false, "entry": "retained"},
            {"name": "Ajay Mandal", "overseas": false, "entry": "retained"},
            {"name": "Ashutosh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "Dushmantha Chameera", "overseas": true, "entry": "retained"},
            {"name": "Karun Nair", "overseas": false, "entry": "retained"},
            {"name": "KL Rahul", "overseas": false, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "retained"},
            {"name": "Madhav Tiwari", "overseas": false, "entry": "retained"},
            {"name": "Mitchell Starc", "overseas": true, "entry": "retained"},
            {"name": "Mukesh Kumar", "overseas": false, "entry": "retained"},
            {"name": "Nitish Rana", "overseas": false, "entry": "trade"},
            {"name": "Sameer Rizvi", "overseas": false, "entry": "retained"},
            {"name": "T. Natarajan", "overseas": false, "entry": "retained"},
            {"name": "Tripurana Vijay", "overseas": false, "entry": "retained"},
            {"name": "Tristan Stubbs", "overseas": true, "entry": "retained"},
            {"name": "Vipraj Nigam", "overseas": false, "entry": "retained"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 1290,
          "squad_count": 20,
          "overseas_count": 4,
          "open_slots": 5,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Anuj Rawat", "overseas": false, "entry": "retained"},
            {"name": "Glenn Phillips", "overseas": true, "entry": "retained"},
            {"name": "Gurnoor Singh Brar", "overseas": false, "entry": "retained"},
            {"name": "Ishant Sharma", "overseas": false, "entry": "retained"},
            {"name": "Jayant Yadav", "overseas": false, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "Kagiso Rabada", "overseas": true, "entry": "retained"},
            {"name": "Kumar Kushagra", "overseas": false, "entry": "retained"},
            {"name": "Manav Suthar", "overseas": false, "entry": "retained"},
            {"name": "Mohammad Siraj", "overseas": false, "entry": "retained"},
            {"name": "Mohd. Arshad Khan", "overseas": false, "entry": "retained"},
            {"name": "Nishant Sindhu", "overseas": false, "entry": "retained"},
            {"name": "Prasidh Krishna", "overseas": false, "entry": "retained"},
            {"name": "R. Sai Kishore", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Sai Sudharsan", "overseas": false, "entry": "retained"},
            {"name": "Shahrukh Khan", "overseas": false, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Washington Sundar", "overseas": false, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 6430,
          "squad_count": 12,
          "overseas_count": 2,
          "open_slots": 13,
          "open_overseas_slots": 6,
          "squad": [
            {"name": "Ajinkya Rahane", "overseas": false, "entry": "retained"},
            {"name": "Angkrish Raghuvanshi", "overseas": false, "entry": "retained"},
            {"name": "Anukul Roy", "overseas": false, "entry": "retained"},
            {"name": "Harshit Rana", "overseas": false, "entry": "retained"},
            {"name": "Manish Pandey", "overseas": false, "entry": "retained"},
            {"name": "Ramandeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Rovman Powell", "overseas": true, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Umran Malik", "overseas": false, "entry": "retained"},
            {"name": "Vaibhav Arora", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 2295,
          "squad_count": 19,
          "overseas_count": 4,
          "open_slots": 6,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"},
            {"name": "Aiden Markram", "overseas": true, "entry": "retained"},
            {"name": "Akash Singh", "overseas": false, "entry": "retained"},
            {"name": "Arjun Tendulkar", "overseas": false, "entry": "trade"},
            {"name": "Arshin Kulkarni", "overseas": false, "entry": "retained"},
            {"name": "Avesh Khan", "overseas": false, "entry": "retained"},
            {"name": "Ayush Badoni", "overseas": false, "entry": "retained"},
            {"name": "Digvesh Rathi", "overseas": false, "entry": "retained"},
            {"name": "Himmat Singh", "overseas": false, "entry": "retained"},
            {"name": "Manimaran Siddharth", "overseas": false, "entry": "retained"},
            {"name": "Matthew Breetzke", "overseas": true, "entry": "retained"},
            {"name": "Mayank Yadav", "overseas": false, "entry": "retained"},
            {"name": "Md Shami", "overseas": false, "entry": "trade"},
            {"name": "Mitchell Marsh", "overseas": true, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"},
            {"name": "Nicholas Pooran", "overseas": true, "entry": "retained"},
            {"name": "Prince Yadav", "overseas": false, "entry": "retained"},
            {"name": "Rishabh Pant", "overseas": false, "entry": "retained"},
            {"name": "Shahbaz Ahmed", "overseas": false, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 275,
          "squad_count": 20,
          "overseas_count": 7,
          "open_slots": 5,
          "open_overseas_slots": 1,
          "squad": [
            {"name": "Allah Ghazanfar", "overseas": true, "entry": "retained"},
            {"name": "Ashwani Kumar", "overseas": false, "entry": "retained"},
            {"name": "Corbin Bosch", "overseas": true, "entry": "retained"},
            {"name": "Deepak Chahar", "overseas": false, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "retained"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Mayank Markande", "overseas": false, "entry": "trade"},
            {"name": "Mitchell Santner", "overseas": true, "entry": "retained"},
            {"name": "Naman Dhir", "overseas": false, "entry": "retained"},
            {"name": "Raghu Sharma", "overseas": false, "entry": "retained"},
            {"name": "Raj Angad Bawa", "overseas": false, "entry": "retained"},
            {"name": "Robin Minz", "overseas": false, "entry": "retained"},
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Ryan Rickelton", "overseas": true, "entry": "retained"},
            {"name": "Shardul Thakur", "overseas": false, "entry": "trade"},
            {"name": "Sherfane Rutherford", "overseas": true, "entry": "trade"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Tilak Verma", "overseas": false, "entry": "retained"},
            {"name": "Trent Boult", "overseas": true, "entry": "retained"},
            {"name": "Will Jacks", "overseas": true, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 1150,
          "squad_count": 21,
          "overseas_count": 6,
          "open_slots": 4,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Arshdeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Azmatullah Omarzai", "overseas": true, "entry": "retained"},
            {"name": "Harnoor Pannu", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Brar", "overseas": false, "entry": "retained"},
            {"name": "Lockie Ferguson", "overseas": true, "entry": "retained"},
            {"name": "Marco Jansen", "overseas": true, "entry": "retained"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "retained"},
            {"name": "Mitch Owen", "overseas": true, "entry": "retained"},
            {"name": "Musheer Khan", "overseas": false, "entry": "retained"},
            {"name": "Nehal Wadhera", "overseas": false, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"},
            {"name": "Priyansh Arya", "overseas": false, "entry": "retained"},
            {"name": "Pyla Avinash", "overseas": false, "entry": "retained"},
            {"name": "Shashank Singh", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Iyer", "overseas": false, "entry": "retained"},
            {"name": "Suryansh Shedge", "overseas": false, "entry": "retained"},
            {"name": "Vishnu Vinod", "overseas": false, "entry": "retained"},
            {"name": "Vyshak Vijaykumar", "overseas": false, "entry": "retained"},
            {"name": "Xavier Bartlett", "overseas": true, "entry": "retained"},
            {"name": "Yash Thakur", "overseas": false, "entry": "retained"},
            {"name": "Yuzvendra Chahal", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 1605,
          "squad_count": 16,
          "overseas_count": 7,
          "open_slots": 9,
          "open_overseas_slots": 1,
          "squad": [
            {"name": "Dhruv Jurel", "overseas": false, "entry": "retained"},
            {"name": "Donovan Ferreira", "overseas": true, "entry": "trade"},
            {"name": "Jofra Archer", "overseas": true, "entry": "retained"},
            {"name": "Kwena Maphaka", "overseas": true, "entry": "retained"},
            {"name": "Lhuan-Dre Pretorious", "overseas": true, "entry": "retained"},
            {"name": "Nandre Burger", "overseas": true, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "trade"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Sam Curran", "overseas": true, "entry": "trade"},
            {"name": "Sandeep Sharma", "overseas": false, "entry": "retained"},
            {"name": "Shimron Hetmyer", "overseas": true, "entry": "retained"},
            {"name": "Shubham Dubey", "overseas": false, "entry": "retained"},
            {"name": "Tushar Deshpande", "overseas": false, "entry": "retained"},
            {"name": "Vaibhav Suryavanshi", "overseas": false, "entry": "retained"},
            {"name": "Yashaswi Jaiswal", "overseas": false, "entry": "retained"},
            {"name": "Yudhvir Charak", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bengaluru",
          "purse_lakh": 1640,
          "squad_count": 17,
          "overseas_count": 6,
          "open_slots": 8,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Abhinandan Singh", "overseas": false, "entry": "retained"},
            {"name": "Bhuvneshwar Kumar", "overseas": false, "entry": "retained"},
            {"name": "Devdutt Padikkal", "overseas": false, "entry": "retained"},
            {"name": "Jacob Bethell", "overseas": true, "entry": "retained"},
            {"name": "Jitesh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Josh Hazlewood", "overseas": true, "entry": "retained"},
            {"name": "Krunal Pandya", "overseas": false, "entry": "retained"},
            {"name": "Nuwan Thushara", "overseas": true, "entry": "retained"},
            {"name": "Phil Salt", "overseas": true, "entry": "retained"},
            {"name": "Rajat Patidar", "overseas": false, "entry": "retained"},
            {"name": "Rasikh Dar", "overseas": false, "entry": "retained"},
            {"name": "Romario Shepherd", "overseas": true, "entry": "retained"},
            {"name": "Suyash Sharma", "overseas": false, "entry": "retained"},
            {"name": "Swapnil Singh", "overseas": false, "entry": "retained"},
            {"name": "Tim David", "overseas": true, "entry": "retained"},
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Yash Dayal", "overseas": false, "entry": "retained"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 2550,
          "squad_count": 15,
          "overseas_count": 6,
          "open_slots": 10,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Aniket Verma", "overseas": false, "entry": "retained"},
            {"name": "Brydon Carse", "overseas": true, "entry": "retained"},
            {"name": "Eshan Malinga", "overseas": true, "entry": "retained"},
            {"name": "Harsh Dubey", "overseas": false, "entry": "retained"},
            {"name": "Harshal Patel", "overseas": false, "entry": "retained"},
            {"name": "Heinrich Klaasen", "overseas": true, "entry": "retained"},
            {"name": "Ishan Kishan", "overseas": false, "entry": "retained"},
            {"name": "Jaydev Unadkat", "overseas": false, "entry": "retained"},
            {"name": "Kamindu Mendis", "overseas": true, "entry": "retained"},
            {"name": "Nitish Kumar Reddy", "overseas": false, "entry": "retained"},
            {"name": "Pat Cummins", "overseas": true, "entry": "retained"},
            {"name": "Smaran Ravichandaran", "overseas": false, "entry": "retained"},
            {"name": "Travis Head", "overseas": true, "entry": "retained"},
            {"name": "Zeeshan Ansari", "overseas": false, "entry": "retained"}
          ]
        }
      },
      "catalogue_count": 369,
      "opening_pool_count": 369,
      "sets": [
        {
          "set_no": 1,
          "players": [
            {"id": "2026-001", "list_no": 1, "set_code": "BA1", "name": "Devon Conway", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-002", "list_no": 2, "set_code": "BA1", "name": "Jake Fraser-McGurk", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-003", "list_no": 3, "set_code": "BA1", "name": "Cameron Green", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-004", "list_no": 4, "set_code": "BA1", "name": "Sarfaraz Khan", "country": "India", "association": "MCA", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-005", "list_no": 5, "set_code": "BA1", "name": "David Miller", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-006", "list_no": 6, "set_code": "BA1", "name": "Prithvi Shaw", "country": "India", "association": "MACA", "role": "batter", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 2,
          "players": [
            {"id": "2026-007", "list_no": 7, "set_code": "AL1", "name": "Gus Atkinson", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-008", "list_no": 8, "set_code": "AL1", "name": "Wanindu Hasaranga", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-009", "list_no": 9, "set_code": "AL1", "name": "Deepak Hooda", "country": "India", "association": "RCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-010", "list_no": 10, "set_code": "AL1", "name": "Venkatesh Iyer", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-011", "list_no": 11, "set_code": "AL1", "name": "Liam Livingstone", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-012", "list_no": 12, "set_code": "AL1", "name": "Wiaan Mulder", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-013", "list_no": 13, "set_code": "AL1", "name": "Rachin Ravindra", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 3,
          "players": [
            {"id": "2026-014", "list_no": 14, "set_code": "WK1", "name": "Finn Allen", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-015", "list_no": 15, "set_code": "WK1", "name": "Jonny Bairstow", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-016", "list_no": 16, "set_code": "WK1", "name": "K.S. Bharat", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-017", "list_no": 17, "set_code": "WK1", "name": "Quinton De Kock", "country": "South Africa", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-018", "list_no": 18, "set_code": "WK1", "name": "Ben Duckett", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-019", "list_no": 19, "set_code": "WK1", "name": "Rahmanullah Gurbaz", "country": "Afghanistan", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-020", "list_no": 20, "set_code": "WK1", "name": "Jamie Smith", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 4,
          "players": [
            {"id": "2026-021", "list_no": 21, "set_code": "FA1", "name": "Gerald Coetzee", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-022", "list_no": 22, "set_code": "FA1", "name": "Akash Deep", "country": "India", "association": "CAB", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-023", "list_no": 23, "set_code": "FA1", "name": "Jacob Duffy", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-024", "list_no": 24, "set_code": "FA1", "name": "Fazalhaq Farooqi", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-025", "list_no": 25, "set_code": "FA1", "name": "Matt Henry", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-026", "list_no": 26, "set_code": "FA1", "name": "Spencer Johnson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-027", "list_no": 27, "set_code": "FA1", "name": "Shivam Mavi", "country": "India", "association": "UPCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-028", "list_no": 28, "set_code": "FA1", "name": "Anrich Nortje", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-029", "list_no": 29, "set_code": "FA1", "name": "Matheesha Pathirana", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 5,
          "players": [
            {"id": "2026-030", "list_no": 30, "set_code": "SP1", "name": "Ravi Bishnoi", "country": "India", "association": "GUCA", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-031", "list_no": 31, "set_code": "SP1", "name": "Rahul Chahar", "country": "India", "association": "RCA", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-032", "list_no": 32, "set_code": "SP1", "name": "Akeal Hosein", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-033", "list_no": 33, "set_code": "SP1", "name": "Mujeeb Rahman", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-034", "list_no": 34, "set_code": "SP1", "name": "Maheesh Theekshana", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 200}
          ]
        },
        {
          "set_no": 6,
          "players": [
            {"id": "2026-035", "list_no": 35, "set_code": "UBA1", "name": "Aarya Desai", "country": "India", "association": "GUCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-036", "list_no": 36, "set_code": "UBA1", "name": "Yash Dhull", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-037", "list_no": 37, "set_code": "UBA1", "name": "Abhinav Manohar", "country": "India", "association": "KSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-038", "list_no": 38, "set_code": "UBA1", "name": "Anmolpreet Singh", "country": "India", "association": "PCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-039", "list_no": 39, "set_code": "UBA1", "name": "Atharva Taide", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-040", "list_no": 40, "set_code": "UBA1", "name": "Abhinav Tejrana", "country": "India", "association": "GCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 7,
          "players": [
            {"id": "2026-041", "list_no": 41, "set_code": "UAL1", "name": "Auqib Dar", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-042", "list_no": 42, "set_code": "UAL1", "name": "Rajvardhan Hangargekar", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-043", "list_no": 43, "set_code": "UAL1", "name": "Tanush Kotian", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-044", "list_no": 44, "set_code": "UAL1", "name": "Shivang Kumar", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-045", "list_no": 45, "set_code": "UAL1", "name": "Mahipal Lomror", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2026-046", "list_no": 46, "set_code": "UAL1", "name": "Kamlesh Nagarkoti", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-047", "list_no": 47, "set_code": "UAL1", "name": "Vijay Shankar", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-048", "list_no": 48, "set_code": "UAL1", "name": "Sanvir Singh", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-049", "list_no": 49, "set_code": "UAL1", "name": "Edhen Tom", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-050", "list_no": 50, "set_code": "UAL1", "name": "Prashant Veer", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 8,
          "players": [
            {"id": "2026-051", "list_no": 51, "set_code": "UWK1", "name": "Ruchit Ahir", "country": "India", "association": "SCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-052", "list_no": 52, "set_code": "UWK1", "name": "Vansh Bedi", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-053", "list_no": 53, "set_code": "UWK1", "name": "Mukul Choudhary", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-054", "list_no": 54, "set_code": "UWK1", "name": "Tushar Raheja", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-055", "list_no": 55, "set_code": "UWK1", "name": "Kartik Sharma", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-056", "list_no": 56, "set_code": "UWK1", "name": "Tejasvi Singh", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 9,
          "players": [
            {"id": "2026-057", "list_no": 57, "set_code": "UFA1", "name": "Raj Limbani", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-058", "list_no": 58, "set_code": "UFA1", "name": "Akash Madhwal", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-059", "list_no": 59, "set_code": "UFA1", "name": "Sushant Mishra", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-060", "list_no": 60, "set_code": "UFA1", "name": "Ashok Sharma", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-061", "list_no": 61, "set_code": "UFA1", "name": "Simarjeet Singh", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-062", "list_no": 62, "set_code": "UFA1", "name": "Naman Tiwari", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-063", "list_no": 63, "set_code": "UFA1", "name": "Kartik Tyagi", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 10,
          "players": [
            {"id": "2026-064", "list_no": 64, "set_code": "USP1", "name": "Yash Raj Punja", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-065", "list_no": 65, "set_code": "USP1", "name": "Vignesh Puthur", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-066", "list_no": 66, "set_code": "USP1", "name": "Karn Sharma", "country": "India", "association": "RSPB", "role": "bowler", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2026-067", "list_no": 67, "set_code": "USP1", "name": "Shivam Shukla", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-068", "list_no": 68, "set_code": "USP1", "name": "Kumar Kartikeya Singh", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-069", "list_no": 69, "set_code": "USP1", "name": "Prashant Solanki", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-070", "list_no": 70, "set_code": "USP1", "name": "Wahidullah Zadran", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 11,
          "players": [
            {"id": "2026-071", "list_no": 71, "set_code": "BA2", "name": "Mayank Agarawal", "country": "India", "association": "KSCA", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-072", "list_no": 72, "set_code": "BA2", "name": "Sediqullah Atal", "country": "Afghanistan", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-073", "list_no": 73, "set_code": "BA2", "name": "Ackeem Auguste", "country": "West Indies", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-074", "list_no": 74, "set_code": "BA2", "name": "Reeza Hendricks", "country": "South Africa", "role": "batter", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-075", "list_no": 75, "set_code": "BA2", "name": "Pathum Nissanka", "country": "Sri Lanka", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-076", "list_no": 76, "set_code": "BA2", "name": "Tim Robinson", "country": "New Zealand", "role": "batter", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-077", "list_no": 77, "set_code": "BA2", "name": "Steve Smith", "country": "Australia", "role": "batter", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-078", "list_no": 78, "set_code": "BA2", "name": "Rahul Tripathi", "country": "India", "association": "MACA", "role": "batter", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 12,
          "players": [
            {"id": "2026-079", "list_no": 79, "set_code": "AL2", "name": "Sean Abbott", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-080", "list_no": 80, "set_code": "AL2", "name": "Michael Bracewell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-081", "list_no": 81, "set_code": "AL2", "name": "Ben Dwarshuis", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-082", "list_no": 82, "set_code": "AL2", "name": "Zak Foulkes", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-083", "list_no": 83, "set_code": "AL2", "name": "Jason Holder", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-084", "list_no": 84, "set_code": "AL2", "name": "Daryl Mitchell", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-085", "list_no": 85, "set_code": "AL2", "name": "Daniel Sams", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-086", "list_no": 86, "set_code": "AL2", "name": "Dasun Shanaka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-087", "list_no": 87, "set_code": "AL2", "name": "Matthew Short", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 13,
          "players": [
            {"id": "2026-088", "list_no": 88, "set_code": "WK2", "name": "Tom Banton", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-089", "list_no": 89, "set_code": "WK2", "name": "Jordan Cox", "country": "England", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-090", "list_no": 90, "set_code": "WK2", "name": "Shai Hope", "country": "West Indies", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-091", "list_no": 91, "set_code": "WK2", "name": "Josh Inglis", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-092", "list_no": 92, "set_code": "WK2", "name": "Benjamin McDermott", "country": "Australia", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-093", "list_no": 93, "set_code": "WK2", "name": "Kusal Mendis", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-094", "list_no": 94, "set_code": "WK2", "name": "Kusal Perera", "country": "Sri Lanka", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-095", "list_no": 95, "set_code": "WK2", "name": "Tim Seifert", "country": "New Zealand", "role": "wicketkeeper", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-362", "list_no": 362, "set_code": "WK2", "name": "Kyle Verreynne", "country": "South Africa", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 125}
          ]
        },
        {
          "set_no": 14,
          "players": [
            {"id": "2026-096", "list_no": 96, "set_code": "FA2", "name": "Kyle Jamieson", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-097", "list_no": 97, "set_code": "FA2", "name": "Saqib Mahmood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-098", "list_no": 98, "set_code": "FA2", "name": "Adam Milne", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-099", "list_no": 99, "set_code": "FA2", "name": "Lungisani Ngidi", "country": "South Africa", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-100", "list_no": 100, "set_code": "FA2", "name": "William Orourke", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-101", "list_no": 101, "set_code": "FA2", "name": "Mustafizur Rahman", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-102", "list_no": 102, "set_code": "FA2", "name": "Chetan Sakariya", "country": "India", "association": "SCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-103", "list_no": 103, "set_code": "FA2", "name": "Kuldeep Sen", "country": "India", "association": "MPCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-104", "list_no": 104, "set_code": "FA2", "name": "Umesh Yadav", "country": "India", "association": "VCA", "role": "bowler", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 15,
          "players": [
            {"id": "2026-105", "list_no": 105, "set_code": "SP2", "name": "Qais Ahmad", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-106", "list_no": 106, "set_code": "SP2", "name": "Rishad Hossain", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-107", "list_no": 107, "set_code": "SP2", "name": "Mohammad Waqar Salamkheil", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-108", "list_no": 108, "set_code": "SP2", "name": "Viyaskanth Vijayakanth", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 16,
          "players": [
            {"id": "2026-109", "list_no": 109, "set_code": "UBA2", "name": "Ankit Kumar", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-110", "list_no": 110, "set_code": "UBA2", "name": "Rohan Kunnummal", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-111", "list_no": 111, "set_code": "UBA2", "name": "Danish Malewar", "country": "India", "association": "VCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-112", "list_no": 112, "set_code": "UBA2", "name": "Pukhraj Mann", "country": "India", "association": "HPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-113", "list_no": 113, "set_code": "UBA2", "name": "Salman Nizar", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-114", "list_no": 114, "set_code": "UBA2", "name": "Aman Rao Perala", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-115", "list_no": 115, "set_code": "UBA2", "name": "Akshat Raghuwanshi", "country": "India", "association": "MPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-116", "list_no": 116, "set_code": "UBA2", "name": "Manan Vohra", "country": "India", "association": "UTCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 17,
          "players": [
            {"id": "2026-117", "list_no": 117, "set_code": "UAL2", "name": "Yuvraj Chaudhary", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-118", "list_no": 118, "set_code": "UAL2", "name": "Satvik Deswal", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-119", "list_no": 119, "set_code": "UAL2", "name": "Aman Khan", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-120", "list_no": 120, "set_code": "UAL2", "name": "Darshan Nalkande", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-121", "list_no": 121, "set_code": "UAL2", "name": "Vicky Ostwal", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-122", "list_no": 122, "set_code": "UAL2", "name": "Sairaj Patil", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-123", "list_no": 123, "set_code": "UAL2", "name": "Suyash Prabhudessai", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-124", "list_no": 124, "set_code": "UAL2", "name": "Mayank Rawat", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-125", "list_no": 125, "set_code": "UAL2", "name": "Harsh Tyagi", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-126", "list_no": 126, "set_code": "UAL2", "name": "Mangesh Yadav", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 18,
          "players": [
            {"id": "2026-127", "list_no": 127, "set_code": "UWK2", "name": "Salil Arora", "country": "India", "association": "PCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-128", "list_no": 128, "set_code": "UWK2", "name": "Ricky Bhui", "country": "India", "association": "ACA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-129", "list_no": 129, "set_code": "UWK2", "name": "Rahul Buddhi", "country": "India", "association": "HYCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-130", "list_no": 130, "set_code": "UWK2", "name": "Saurav Chuahan", "country": "India", "association": "GUCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-131", "list_no": 131, "set_code": "UWK2", "name": "Yashvardhan Dalal", "country": "India", "association": "HCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-132", "list_no": 132, "set_code": "UWK2", "name": "Abhishek Pathak", "country": "India", "association": "MPCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-133", "list_no": 133, "set_code": "UWK2", "name": "Kunal Rathore", "country": "India", "association": "RCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-134", "list_no": 134, "set_code": "UWK2", "name": "Ravi Singh", "country": "India", "association": "RSPB", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 19,
          "players": [
            {"id": "2026-135", "list_no": 135, "set_code": "UFA2", "name": "K.M Asif", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-136", "list_no": 136, "set_code": "UFA2", "name": "Sakib Hussain", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-137", "list_no": 137, "set_code": "UFA2", "name": "Mohammad Izhar", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-138", "list_no": 138, "set_code": "UFA2", "name": "Vidwath Kaverappa", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-139", "list_no": 139, "set_code": "UFA2", "name": "Vijay Kumar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-140", "list_no": 140, "set_code": "UFA2", "name": "Vidyadhar Patil", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-141", "list_no": 141, "set_code": "UFA2", "name": "PV.Satyanarayana Raju", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-142", "list_no": 142, "set_code": "UFA2", "name": "Onkar Tarmale", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-143", "list_no": 143, "set_code": "UFA2", "name": "Prithviraj Yarra", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 20,
          "players": [
            {"id": "2026-144", "list_no": 144, "set_code": "USP2", "name": "Shubham Agrawal", "country": "India", "association": "CSCSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-145", "list_no": 145, "set_code": "USP2", "name": "Murugan Ashwin", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-146", "list_no": 146, "set_code": "USP2", "name": "Tejas Baroka", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-147", "list_no": 147, "set_code": "USP2", "name": "K.C. Cariappa", "country": "India", "association": "CAM", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-148", "list_no": 148, "set_code": "USP2", "name": "Kartik Chadha", "country": "India", "association": "PCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-149", "list_no": 149, "set_code": "USP2", "name": "Pravin Dubey", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-150", "list_no": 150, "set_code": "USP2", "name": "Mohit Rathee", "country": "India", "association": "SSCB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-151", "list_no": 151, "set_code": "USP2", "name": "Himanshu Sharma", "country": "India", "association": "CAP", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-152", "list_no": 152, "set_code": "USP2", "name": "Bailapudi Yeswanth", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 21,
          "players": [
            {"id": "2026-153", "list_no": 153, "set_code": "AL3", "name": "Rehan Ahmed", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-154", "list_no": 154, "set_code": "AL3", "name": "Cooper Connolly", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-155", "list_no": 155, "set_code": "AL3", "name": "Tom Curran", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-156", "list_no": 156, "set_code": "AL3", "name": "Bevon-John Jacobs", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-157", "list_no": 157, "set_code": "AL3", "name": "Daniel Lawrence", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-158", "list_no": 158, "set_code": "AL3", "name": "George Linde", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-159", "list_no": 159, "set_code": "AL3", "name": "Gulbadin Naib", "country": "Afghanistan", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-160", "list_no": 160, "set_code": "AL3", "name": "William Sutherland", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-161", "list_no": 161, "set_code": "AL3", "name": "Beau Webster", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 125}
          ]
        },
        {
          "set_no": 22,
          "players": [
            {"id": "2026-162", "list_no": 162, "set_code": "FA3", "name": "Taskin Ahmed", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-163", "list_no": 163, "set_code": "FA3", "name": "Richard Gleeson", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-164", "list_no": 164, "set_code": "FA3", "name": "Alzarri Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-165", "list_no": 165, "set_code": "FA3", "name": "Shamar Joseph", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-166", "list_no": 166, "set_code": "FA3", "name": "Riley Meredith", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-167", "list_no": 167, "set_code": "FA3", "name": "Jhye Richardson", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-168", "list_no": 168, "set_code": "FA3", "name": "Navdeep Saini", "country": "India", "association": "DDCA", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-169", "list_no": 169, "set_code": "FA3", "name": "Naveen Ul Haq", "country": "Afghanistan", "role": "bowler", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-170", "list_no": 170, "set_code": "FA3", "name": "Luke Wood", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 23,
          "players": [
            {"id": "2026-171", "list_no": 171, "set_code": "UBA3", "name": "Kunal Chandela", "country": "India", "association": "CAU", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-172", "list_no": 172, "set_code": "UBA3", "name": "Ayush Doseja", "country": "India", "association": "DDCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-173", "list_no": 173, "set_code": "UBA3", "name": "Qamran Iqbal", "country": "India", "association": "JKCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-174", "list_no": 174, "set_code": "UBA3", "name": "M.Dheeraj Kumar", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-175", "list_no": 175, "set_code": "UBA3", "name": "Bhanu Pania", "country": "India", "association": "BCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-176", "list_no": 176, "set_code": "UBA3", "name": "Sahil Parakh", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-177", "list_no": 177, "set_code": "UBA3", "name": "Arsh Kabir Ranga", "country": "India", "association": "HCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-178", "list_no": 178, "set_code": "UBA3", "name": "Adarsh Singh", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 24,
          "players": [
            {"id": "2026-179", "list_no": 179, "set_code": "UAL3", "name": "Manoj Bhandage", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-180", "list_no": 180, "set_code": "UAL3", "name": "Mayank Dagar", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-181", "list_no": 181, "set_code": "UAL3", "name": "Raghav Goyal", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-182", "list_no": 182, "set_code": "UAL3", "name": "Manvanth Kumar", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-183", "list_no": 183, "set_code": "UAL3", "name": "Abid Mushtaq", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-184", "list_no": 184, "set_code": "UAL3", "name": "Jalaj Saxena", "country": "India", "association": "MACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-185", "list_no": 185, "set_code": "UAL3", "name": "Atit Sheth", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-186", "list_no": 186, "set_code": "UAL3", "name": "Hritik Shokeen", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-187", "list_no": 187, "set_code": "UAL3", "name": "Jagadeesha Suchith", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-188", "list_no": 188, "set_code": "UAL3", "name": "Tanay Thyagarajann", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 25,
          "players": [
            {"id": "2026-189", "list_no": 189, "set_code": "UWK3", "name": "Joe Clarke", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2026-190", "list_no": 190, "set_code": "UWK3", "name": "Connor Esterhuizen", "country": "South Africa", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-191", "list_no": 191, "set_code": "UWK3", "name": "Ajitesh Guruswamy", "country": "India", "association": "TNCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-192", "list_no": 192, "set_code": "UWK3", "name": "Siddharth Joon", "country": "India", "association": "DDCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-193", "list_no": 193, "set_code": "UWK3", "name": "Tom Moores", "country": "England", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-194", "list_no": 194, "set_code": "UWK3", "name": "Bipin Saurabh", "country": "India", "association": "BICA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-195", "list_no": 195, "set_code": "UWK3", "name": "Vishnu Solanki", "country": "India", "association": "BCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-196", "list_no": 196, "set_code": "UWK3", "name": "Hardik Tamore", "country": "India", "association": "MCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-354", "list_no": 354, "set_code": "UWK3", "name": "K.L. Shrijith", "country": "India", "association": "KSCA", "role": "wicketkeeper", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 26,
          "players": [
            {"id": "2026-197", "list_no": 197, "set_code": "UFA3", "name": "Sayan Ghosh", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-198", "list_no": 198, "set_code": "UFA3", "name": "Money Grewal", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-199", "list_no": 199, "set_code": "UFA3", "name": "Arpit Guleria", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-200", "list_no": 200, "set_code": "UFA3", "name": "Sunil Kumar", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-201", "list_no": 201, "set_code": "UFA3", "name": "Tristan Luus", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-202", "list_no": 202, "set_code": "UFA3", "name": "Divesh Sharma", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-203", "list_no": 203, "set_code": "UFA3", "name": "Abhilash Shetty", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-204", "list_no": 204, "set_code": "UFA3", "name": "Irfan Umair", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-205", "list_no": 205, "set_code": "UFA3", "name": "Kuldip Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 27,
          "players": [
            {"id": "2026-206", "list_no": 206, "set_code": "USP3", "name": "Manan Bhardwaj", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-207", "list_no": 207, "set_code": "USP3", "name": "Shreyas Chavan", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-208", "list_no": 208, "set_code": "USP3", "name": "Parikshit Dhanak", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-209", "list_no": 209, "set_code": "USP3", "name": "Chintal Gandhi", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-210", "list_no": 210, "set_code": "USP3", "name": "Dharmendrasinh Jadeja", "country": "India", "association": "SCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-211", "list_no": 211, "set_code": "USP3", "name": "Amit Kumar", "country": "India", "association": "JSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-212", "list_no": 212, "set_code": "USP3", "name": "Vishal Nishad", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-213", "list_no": 213, "set_code": "USP3", "name": "Saumy Pandey", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-214", "list_no": 214, "set_code": "USP3", "name": "Jhathavedh Subramanyan", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 28,
          "players": [
            {"id": "2026-215", "list_no": 215, "set_code": "AL4", "name": "Muhammad Abbas", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-216", "list_no": 216, "set_code": "AL4", "name": "Charith Asalanka", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-217", "list_no": 217, "set_code": "AL4", "name": "Roston Chase", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2026-218", "list_no": 218, "set_code": "AL4", "name": "Liam Dawson", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 200},
            {"id": "2026-219", "list_no": 219, "set_code": "AL4", "name": "George Garton", "country": "England", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-220", "list_no": 220, "set_code": "AL4", "name": "Kyle Mayers", "country": "West Indies", "role": "all-rounder", "category": "capped", "base_price_lakh": 125},
            {"id": "2026-221", "list_no": 221, "set_code": "AL4", "name": "Dwaine Pretorius", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-222", "list_no": 222, "set_code": "AL4", "name": "Nathan Smith", "country": "New Zealand", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-223", "list_no": 223, "set_code": "AL4", "name": "Dunith Wellalage", "country": "Sri Lanka", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-355", "list_no": 355, "set_code": "AL4", "name": "Eathan Bosch", "country": "South Africa", "role": "all-rounder", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-356", "list_no": 356, "set_code": "AL4", "name": "Chris Green", "country": "Australia", "role": "all-rounder", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 29,
          "players": [
            {"id": "2026-224", "list_no": 224, "set_code": "FA4", "name": "Jason Behrendorff", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 150},
            {"id": "2026-225", "list_no": 225, "set_code": "FA4", "name": "Tanzim Hasan Sakib", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-226", "list_no": 226, "set_code": "FA4", "name": "Matthew Potts", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-227", "list_no": 227, "set_code": "FA4", "name": "Nahid Rana", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-228", "list_no": 228, "set_code": "FA4", "name": "Olly Stone", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 125},
            {"id": "2026-229", "list_no": 229, "set_code": "FA4", "name": "Joshua Tongue", "country": "England", "role": "bowler", "category": "capped", "base_price_lakh": 100},
            {"id": "2026-230", "list_no": 230, "set_code": "FA4", "name": "Sandeep Warrier", "country": "India", "association": "TNCA", "role": "bowler", "category": "capped", "base_price_lakh": 75}
          ]
        },
        {
          "set_no": 30,
          "players": [
            {"id": "2026-231", "list_no": 231, "set_code": "UBA4", "name": "Sachin Dhas", "country": "India", "association": "MACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-232", "list_no": 232, "set_code": "UBA4", "name": "Miles Hammond", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-233", "list_no": 233, "set_code": "UBA4", "name": "Ahammed Imran", "country": "India", "association": "KCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-234", "list_no": 234, "set_code": "UBA4", "name": "Vishvarajsinh Jadeja", "country": "India", "association": "SCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-235", "list_no": 235, "set_code": "UBA4", "name": "Ayaz Khan", "country": "India", "association": "MCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-236", "list_no": 236, "set_code": "UBA4", "name": "Daniel Lategan", "country": "England", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-237", "list_no": 237, "set_code": "UBA4", "name": "Siddhant Rana", "country": "India", "association": "SCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-238", "list_no": 238, "set_code": "UBA4", "name": "Aaron Varghese", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-357", "list_no": 357, "set_code": "UBA4", "name": "Swastik Chikara", "country": "India", "association": "UPCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-358", "list_no": 358, "set_code": "UBA4", "name": "Rahul Raj Namala", "country": "India", "association": "CAU", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-359", "list_no": 359, "set_code": "UBA4", "name": "Virat Singh", "country": "India", "association": "JSCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-366", "list_no": 366, "set_code": "UBA4", "name": "Swastik Samal", "country": "India", "association": "OCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-368", "list_no": 368, "set_code": "UBA4", "name": "Sooraj Sangaraju", "country": "India", "association": "ACA", "role": "batter", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-369", "list_no": 369, "set_code": "UBA4", "name": "Tanmay Agarwal", "country": "India", "association": "HYCA", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 31,
          "players": [
            {"id": "2026-239", "list_no": 239, "set_code": "UAL4", "name": "Atharva Ankolekar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-240", "list_no": 240, "set_code": "UAL4", "name": "Abdul Bazith", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-241", "list_no": 241, "set_code": "UAL4", "name": "Karan Lal", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-242", "list_no": 242, "set_code": "UAL4", "name": "Shams Mulani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-243", "list_no": 243, "set_code": "UAL4", "name": "Ripal Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-244", "list_no": 244, "set_code": "UAL4", "name": "Prince Rai", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-245", "list_no": 245, "set_code": "UAL4", "name": "Vivrant Sharma", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-246", "list_no": 246, "set_code": "UAL4", "name": "Utkarsh Singh", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-247", "list_no": 247, "set_code": "UAL4", "name": "Ayush Vartak", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-248", "list_no": 248, "set_code": "UAL4", "name": "Sanjay Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-360", "list_no": 360, "set_code": "UBA4", "name": "Abhimanyu Easwaran", "country": "India", "association": "CAB", "role": "batter", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 32,
          "players": [
            {"id": "2026-249", "list_no": 249, "set_code": "UFA4", "name": "Sayed Irfan Aftab", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-250", "list_no": 250, "set_code": "UFA4", "name": "Esakkimuthu Ayyakutti", "country": "India", "association": "TNCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-251", "list_no": 251, "set_code": "UFA4", "name": "Praful Hinge", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-252", "list_no": 252, "set_code": "UFA4", "name": "Pankaj Jaswal", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-253", "list_no": 253, "set_code": "UFA4", "name": "Kulwant Khejroliya", "country": "India", "association": "MPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-254", "list_no": 254, "set_code": "UFA4", "name": "Ravi Kumar", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-255", "list_no": 255, "set_code": "UFA4", "name": "Rajan Kumar", "country": "India", "association": "CAU", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-256", "list_no": 256, "set_code": "UFA4", "name": "Safvan Patel", "country": "India", "association": "BCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-257", "list_no": 257, "set_code": "UFA4", "name": "Ishan Porel", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 33,
          "players": [
            {"id": "2026-258", "list_no": 258, "set_code": "USP4", "name": "Purav Agarwal", "country": "India", "association": "MECA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-259", "list_no": 259, "set_code": "USP4", "name": "Jikku Bright", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-260", "list_no": 260, "set_code": "USP4", "name": "Yash Dicholkar", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-261", "list_no": 261, "set_code": "USP4", "name": "Arab Gul", "country": "Afghanistan", "role": "bowler", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-262", "list_no": 262, "set_code": "USP4", "name": "Rakibul Hasan", "country": "Bangladesh", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-263", "list_no": 263, "set_code": "USP4", "name": "Traveen Mathew", "country": "Sri Lanka", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-264", "list_no": 264, "set_code": "USP4", "name": "Naman Pushpak", "country": "India", "association": "MCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-265", "list_no": 265, "set_code": "USP4", "name": "Izaz Sawariya", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-266", "list_no": 266, "set_code": "USP4", "name": "Roshan Wagshare", "country": "India", "association": "MACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 34,
          "players": [
            {"id": "2026-267", "list_no": 267, "set_code": "FA5", "name": "Wesley Agar", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-268", "list_no": 268, "set_code": "FA5", "name": "Binura Fernando", "country": "Sri Lanka", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-269", "list_no": 269, "set_code": "FA5", "name": "Md Shoriful Islam", "country": "Bangladesh", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-270", "list_no": 270, "set_code": "FA5", "name": "Joshua Little", "country": "Ireland", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-271", "list_no": 271, "set_code": "FA5", "name": "Obed McCoy", "country": "West Indies", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-272", "list_no": 272, "set_code": "FA5", "name": "Billy Stanlake", "country": "Australia", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-363", "list_no": 363, "set_code": "FA5", "name": "Blessing Muzarabani", "country": "Zimbabwe", "role": "bowler", "category": "capped", "base_price_lakh": 75},
            {"id": "2026-364", "list_no": 364, "set_code": "FA5", "name": "Ben Sears", "country": "New Zealand", "role": "bowler", "category": "capped", "base_price_lakh": 150}
          ]
        },
        {
          "set_no": 35,
          "players": [
            {"id": "2026-273", "list_no": 273, "set_code": "UAL5", "name": "R.S Ambrish", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-274", "list_no": 274, "set_code": "UAL5", "name": "Nikhil Chaudhary", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 40},
            {"id": "2026-275", "list_no": 275, "set_code": "UAL5", "name": "Krains Fuletra", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-276", "list_no": 276, "set_code": "UAL5", "name": "Macneil Noronha", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-277", "list_no": 277, "set_code": "UAL5", "name": "R Rajkumar", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-278", "list_no": 278, "set_code": "UAL5", "name": "Ninad Rathva", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-279", "list_no": 279, "set_code": "UAL5", "name": "Sunny Sandhu", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-280", "list_no": 280, "set_code": "UAL5", "name": "Shivalik Sharma", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-281", "list_no": 281, "set_code": "UAL5", "name": "Siddharth Yadav", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-282", "list_no": 282, "set_code": "UAL5", "name": "R.Sonu Yadav", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 36,
          "players": [
            {"id": "2026-283", "list_no": 283, "set_code": "UFA5", "name": "Waseem Khanday", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-284", "list_no": 284, "set_code": "UFA5", "name": "Atif Mushtaq", "country": "India", "association": "JKCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-285", "list_no": 285, "set_code": "UFA5", "name": "Atal Rai", "country": "India", "association": "RSPB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-286", "list_no": 286, "set_code": "UFA5", "name": "C.Rakshann Readdi", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-287", "list_no": 287, "set_code": "UFA5", "name": "Manish Reddy", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-288", "list_no": 288, "set_code": "UFA5", "name": "Nishanth Saranu", "country": "India", "association": "HYCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-289", "list_no": 289, "set_code": "UFA5", "name": "Deependra Singh", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-290", "list_no": 290, "set_code": "UFA5", "name": "Rajat Verma", "country": "India", "association": "HPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-291", "list_no": 291, "set_code": "UFA5", "name": "Rohit Yadav", "country": "India", "association": "DDCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 37,
          "players": [
            {"id": "2026-292", "list_no": 292, "set_code": "UAL6", "name": "Emanjot Chahal", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-293", "list_no": 293, "set_code": "UAL6", "name": "Shubhang Hegde", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-294", "list_no": 294, "set_code": "UAL6", "name": "Bal Krishna", "country": "India", "association": "JSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-295", "list_no": 295, "set_code": "UAL6", "name": "Vihaan Malhotra", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-296", "list_no": 296, "set_code": "UAL6", "name": "Khilan Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-297", "list_no": 297, "set_code": "UAL6", "name": "Delano Potgieter", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-298", "list_no": 298, "set_code": "UAL6", "name": "Hardik Raj", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-299", "list_no": 299, "set_code": "UAL6", "name": "Sarthak Ranjan", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-300", "list_no": 300, "set_code": "UAL6", "name": "Parth Rekhade", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-301", "list_no": 301, "set_code": "UAL6", "name": "Tiaan Van Vuuren", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 38,
          "players": [
            {"id": "2026-302", "list_no": 302, "set_code": "UFA6", "name": "Shreevatsha Acharya", "country": "India", "association": "KSCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-303", "list_no": 303, "set_code": "UFA6", "name": "Sadek Hussain", "country": "India", "association": "ACA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-304", "list_no": 304, "set_code": "UFA6", "name": "Shubham Kapse", "country": "India", "association": "VCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-305", "list_no": 305, "set_code": "UFA6", "name": "Aaqib Khan", "country": "India", "association": "UPCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-306", "list_no": 306, "set_code": "UFA6", "name": "Sabir Khan", "country": "India", "association": "BICA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-307", "list_no": 307, "set_code": "UFA6", "name": "Bayanda Majola", "country": "South Africa", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-308", "list_no": 308, "set_code": "UFA6", "name": "Srihari Nair", "country": "India", "association": "KCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-309", "list_no": 309, "set_code": "UFA6", "name": "Brijesh Sharma", "country": "India", "association": "CAB", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-310", "list_no": 310, "set_code": "UFA6", "name": "Aman Shekhawat", "country": "India", "association": "RCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-365", "list_no": 365, "set_code": "UFA6", "name": "Rajesh Mohanty", "country": "India", "association": "OCA", "role": "bowler", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 39,
          "players": [
            {"id": "2026-311", "list_no": 311, "set_code": "UAL7", "name": "Himanshu Bisht", "country": "India", "association": "CAU", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-312", "list_no": 312, "set_code": "UAL7", "name": "Shreyan Chakraborty", "country": "India", "association": "CAB", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-313", "list_no": 313, "set_code": "UAL7", "name": "Kanishk Chouhan", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-314", "list_no": 314, "set_code": "UAL7", "name": "Mayank Gusain", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-315", "list_no": 315, "set_code": "UAL7", "name": "Akash Pugazhanthi", "country": "India", "association": "CAP", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-316", "list_no": 316, "set_code": "UAL7", "name": "Abhimanyusingh Rajput", "country": "India", "association": "BCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-317", "list_no": 317, "set_code": "UAL7", "name": "Shubham Rana", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-318", "list_no": 318, "set_code": "UAL7", "name": "Arpit Rana", "country": "India", "association": "DDCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-319", "list_no": 319, "set_code": "UAL7", "name": "Maramreddy Reddy", "country": "India", "association": "ACA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-320", "list_no": 320, "set_code": "UAL7", "name": "Sagar Solanki", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 40,
          "players": [
            {"id": "2026-321", "list_no": 321, "set_code": "UAL8", "name": "Aryaman Singh Dhaliwal", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-322", "list_no": 322, "set_code": "UAL8", "name": "Daksh Kamra", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-323", "list_no": 323, "set_code": "UAL8", "name": "Vishal Mandwal", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-324", "list_no": 324, "set_code": "UAL8", "name": "Arfaz Mohammad", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-325", "list_no": 325, "set_code": "UAL8", "name": "Hemang Patel", "country": "India", "association": "GUCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-326", "list_no": 326, "set_code": "UAL8", "name": "Mridul Surroch", "country": "India", "association": "HPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-327", "list_no": 327, "set_code": "UAL8", "name": "Anuj Thakral", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-328", "list_no": 328, "set_code": "UAL8", "name": "Parth Vats", "country": "India", "association": "HCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-329", "list_no": 329, "set_code": "UAL8", "name": "Lalit Yadav", "country": "India", "association": "GCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-330", "list_no": 330, "set_code": "UAL8", "name": "Nitin Sai Yadav", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 41,
          "players": [
            {"id": "2026-331", "list_no": 331, "set_code": "UAL9", "name": "Krish Bhagat", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-332", "list_no": 332, "set_code": "UAL9", "name": "Prerit Dutta", "country": "India", "association": "PCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-333", "list_no": 333, "set_code": "UAL9", "name": "Sammar Gajjar", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-334", "list_no": 334, "set_code": "UAL9", "name": "Nasir Lone", "country": "India", "association": "JKCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-335", "list_no": 335, "set_code": "UAL9", "name": "Ishan Mulchandani", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-336", "list_no": 336, "set_code": "UAL9", "name": "Akhil Scaria", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-337", "list_no": 337, "set_code": "UAL9", "name": "Muhammed Sharafuddeen", "country": "India", "association": "KCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-338", "list_no": 338, "set_code": "UAL9", "name": "K.Ajay Singh", "country": "India", "association": "RCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-339", "list_no": 339, "set_code": "UAL9", "name": "Ritik Tada", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-340", "list_no": 340, "set_code": "UAL9", "name": "Luckyrajsinh Vaghela", "country": "India", "association": "SCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        },
        {
          "set_no": 42,
          "players": [
            {"id": "2026-341", "list_no": 341, "set_code": "UAL10", "name": "Mohamed Ali", "country": "India", "association": "TNCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-342", "list_no": 342, "set_code": "UAL10", "name": "Madhav Bajaj", "country": "India", "association": "KSCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-343", "list_no": 343, "set_code": "UAL10", "name": "Akshu Bajwa", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-344", "list_no": 344, "set_code": "UAL10", "name": "Varun Raj Singh Bisht", "country": "India", "association": "VCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-345", "list_no": 345, "set_code": "UAL10", "name": "Rishabh Chauhan", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-346", "list_no": 346, "set_code": "UAL10", "name": "Jack Edwards", "country": "Australia", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 50},
            {"id": "2026-347", "list_no": 347, "set_code": "UAL10", "name": "Dian Forrester", "country": "South Africa", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-348", "list_no": 348, "set_code": "UAL10", "name": "Dhurmil Matkar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-349", "list_no": 349, "set_code": "UAL10", "name": "Shiva Singh", "country": "India", "association": "UPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-350", "list_no": 350, "set_code": "UAL10", "name": "Parikshit Valsangkar", "country": "India", "association": "MCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-351", "list_no": 351, "set_code": "UAL10", "name": "Mani Sankar Mura Singh", "country": "India", "association": "TCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-352", "list_no": 352, "set_code": "UAL10", "name": "Virandeep Singh", "country": "Malaysia", "role": "all-rounder", "category": "associate", "base_price_lakh": 30},
            {"id": "2026-353", "list_no": 353, "set_code": "UAL10", "name": "Chama Milind", "country": "India", "association": "HYCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-361", "list_no": 361, "set_code": "UAL10", "name": "Tripuresh Singh", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30},
            {"id": "2026-367", "list_no": 367, "set_code": "UAL10", "name": "Saransh Jain", "country": "India", "association": "MPCA", "role": "all-rounder", "category": "uncapped", "base_price_lakh": 30}
          ]
        }
      ],
      "supplemental_players": [],
      "source_note": "The initial announcement listed 350 players. The revised IPL book includes 19 further entries with list numbers 351–369. They have been placed under their printed set numbers.",
      "sources": [
        {"title": "IPL revised auction catalogue", "url": "https://www.iplt20.com/cms/files/jot2qw8s50z1/6I7aEzrceYYpeUVi2qZm3/ce1814c9d6d5b2a8e112f45202804884/TATA-IPL-2026-Auction-List-8.12.25.pdf"},
        {"title": "IPL retained squads, trades and purses", "url": "https://www.iplt20.com/news/article/tata-ipl-2026-player-retentions-announced"},
        {"title": "IPL initial shortlist", "url": "https://www.iplt20.com/news/article/tata-ipl-2026-player-auction-list-announced"},
        {"title": "Nineteen late entries", "url": "https://www.hindustantimes.com/cricket/bccis-last-minute-change-before-ipl-auction-2026-leaves-franchises-crying-unprecedented-19-new-players-added-101765851790273.html/"}
      ]
    },
    "2027": {
      "season": 2027,
      "auction_dates": ["2026-12-16"],
      "venue": "Goa",
      "auction_type": "mini",
      "pool_status": "awaiting_official_shortlist",
      "initial_shortlist_count": null,
      "teams": {
        "CSK": {
          "name": "Chennai Super Kings",
          "purse_lakh": 2805,
          "squad_count": 19,
          "overseas_count": 6,
          "open_slots": 6,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Akeal Hosein", "overseas": true, "entry": "retained"},
            {"name": "Anshul Kamboj", "overseas": false, "entry": "retained"},
            {"name": "Ayush Mhatre", "overseas": false, "entry": "retained"},
            {"name": "Dewald Brevis", "overseas": true, "entry": "retained"},
            {"name": "Gurjapneet Singh", "overseas": false, "entry": "retained"},
            {"name": "Jack Edwards", "overseas": true, "entry": "trade"},
            {"name": "Jamie Overton", "overseas": true, "entry": "retained"},
            {"name": "Kartik Sharma", "overseas": false, "entry": "retained"},
            {"name": "Liam Livingstone", "overseas": true, "entry": "trade"},
            {"name": "Mukesh Choudhary", "overseas": false, "entry": "retained"},
            {"name": "Noor Ahmad", "overseas": true, "entry": "retained"},
            {"name": "Rahul Chahar", "overseas": false, "entry": "retained"},
            {"name": "Ramakrishna Ghosh", "overseas": false, "entry": "retained"},
            {"name": "Ruturaj Gaikwad", "overseas": false, "entry": "retained"},
            {"name": "Sanju Samson", "overseas": false, "entry": "retained"},
            {"name": "Sarfaraz Khan", "overseas": false, "entry": "retained"},
            {"name": "Shivam Dube", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Gopal", "overseas": false, "entry": "retained"},
            {"name": "Urvil Patel", "overseas": false, "entry": "retained"}
          ]
        },
        "DC": {
          "name": "Delhi Capitals",
          "purse_lakh": 3950,
          "squad_count": 16,
          "overseas_count": 4,
          "open_slots": 9,
          "open_overseas_slots": 4,
          "squad": [
            {"name": "Ashutosh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Auqib Dar", "overseas": false, "entry": "retained"},
            {"name": "Axar Patel", "overseas": false, "entry": "retained"},
            {"name": "David Miller", "overseas": true, "entry": "retained"},
            {"name": "KL Rahul", "overseas": false, "entry": "retained"},
            {"name": "Kyle Jamieson", "overseas": true, "entry": "retained"},
            {"name": "Lungisani Ngidi", "overseas": true, "entry": "retained"},
            {"name": "Madhav Tiwari", "overseas": false, "entry": "retained"},
            {"name": "Mukesh Kumar", "overseas": false, "entry": "retained"},
            {"name": "Prithvi Shaw", "overseas": false, "entry": "retained"},
            {"name": "Rishabh Pant", "overseas": false, "entry": "trade"},
            {"name": "Sameer Rizvi", "overseas": false, "entry": "retained"},
            {"name": "Tripurana Vijay", "overseas": false, "entry": "retained"},
            {"name": "Tristan Stubbs", "overseas": true, "entry": "retained"},
            {"name": "Vipraj Nigam", "overseas": false, "entry": "retained"},
            {"name": "Zeeshan Ansari", "overseas": false, "entry": "trade"}
          ]
        },
        "GT": {
          "name": "Gujarat Titans",
          "purse_lakh": 875,
          "squad_count": 22,
          "overseas_count": 6,
          "open_slots": 3,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Anuj Rawat", "overseas": false, "entry": "retained"},
            {"name": "Ashok Sharma", "overseas": false, "entry": "retained"},
            {"name": "Glenn Phillips", "overseas": true, "entry": "retained"},
            {"name": "Gurnoor Singh Brar", "overseas": false, "entry": "retained"},
            {"name": "Harshal Patel", "overseas": false, "entry": "trade"},
            {"name": "Jason Holder", "overseas": true, "entry": "retained"},
            {"name": "Jayant Yadav", "overseas": false, "entry": "retained"},
            {"name": "Jos Buttler", "overseas": true, "entry": "retained"},
            {"name": "Kagiso Rabada", "overseas": true, "entry": "retained"},
            {"name": "Kumar Kushagra", "overseas": false, "entry": "retained"},
            {"name": "Manav Suthar", "overseas": false, "entry": "retained"},
            {"name": "Mohammad Siraj", "overseas": false, "entry": "retained"},
            {"name": "Mohd. Arshad Khan", "overseas": false, "entry": "retained"},
            {"name": "Nishant Sindhu", "overseas": false, "entry": "retained"},
            {"name": "Prasidh Krishna", "overseas": false, "entry": "retained"},
            {"name": "R. Sai Kishore", "overseas": false, "entry": "retained"},
            {"name": "Rahul Tewatia", "overseas": false, "entry": "retained"},
            {"name": "Rashid Khan", "overseas": true, "entry": "retained"},
            {"name": "Sai Sudharsan", "overseas": false, "entry": "retained"},
            {"name": "Shubman Gill", "overseas": false, "entry": "retained"},
            {"name": "Tom Banton", "overseas": true, "entry": "retained"},
            {"name": "Washington Sundar", "overseas": false, "entry": "retained"}
          ]
        },
        "KKR": {
          "name": "Kolkata Knight Riders",
          "purse_lakh": 4165,
          "squad_count": 17,
          "overseas_count": 5,
          "open_slots": 8,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Angkrish Raghuvanshi", "overseas": false, "entry": "retained"},
            {"name": "Anukul Roy", "overseas": false, "entry": "retained"},
            {"name": "Cameron Green", "overseas": true, "entry": "retained"},
            {"name": "Finn Allen", "overseas": true, "entry": "retained"},
            {"name": "Harshit Rana", "overseas": false, "entry": "retained"},
            {"name": "Kartik Tyagi", "overseas": false, "entry": "retained"},
            {"name": "Manish Pandey", "overseas": false, "entry": "retained"},
            {"name": "Prashant Solanki", "overseas": false, "entry": "retained"},
            {"name": "Ramandeep Singh", "overseas": false, "entry": "retained"},
            {"name": "Rinku Singh", "overseas": false, "entry": "retained"},
            {"name": "Rovman Powell", "overseas": true, "entry": "retained"},
            {"name": "Sarthak Ranjan", "overseas": false, "entry": "retained"},
            {"name": "Saurabh Dubey", "overseas": false, "entry": "retained"},
            {"name": "Sunil Narine", "overseas": true, "entry": "retained"},
            {"name": "Tim Seifert", "overseas": true, "entry": "retained"},
            {"name": "Vaibhav Arora", "overseas": false, "entry": "retained"},
            {"name": "Varun Chakaravarthy", "overseas": false, "entry": "retained"}
          ]
        },
        "LSG": {
          "name": "Lucknow Super Giants",
          "purse_lakh": 4745,
          "squad_count": 18,
          "overseas_count": 5,
          "open_slots": 7,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Abdul Samad", "overseas": false, "entry": "retained"},
            {"name": "Aiden Markram", "overseas": true, "entry": "retained"},
            {"name": "Akash Singh", "overseas": false, "entry": "retained"},
            {"name": "Akshat Raghuwanshi", "overseas": false, "entry": "retained"},
            {"name": "Arjun Tendulkar", "overseas": false, "entry": "retained"},
            {"name": "Arshin Kulkarni", "overseas": false, "entry": "retained"},
            {"name": "Ayush Badoni", "overseas": false, "entry": "retained"},
            {"name": "Digvesh Rathi", "overseas": false, "entry": "retained"},
            {"name": "Josh Inglis", "overseas": true, "entry": "retained"},
            {"name": "Kuldeep Yadav", "overseas": false, "entry": "trade"},
            {"name": "Mayank Yadav", "overseas": false, "entry": "retained"},
            {"name": "Mitchell Marsh", "overseas": true, "entry": "retained"},
            {"name": "Mohsin Khan", "overseas": false, "entry": "retained"},
            {"name": "Mukul Choudhary", "overseas": false, "entry": "retained"},
            {"name": "Nicholas Pooran", "overseas": true, "entry": "retained"},
            {"name": "Prince Yadav", "overseas": false, "entry": "retained"},
            {"name": "Sam Curran", "overseas": true, "entry": "trade"},
            {"name": "Shahbaz Ahmed", "overseas": false, "entry": "retained"}
          ]
        },
        "MI": {
          "name": "Mumbai Indians",
          "purse_lakh": 3025,
          "squad_count": 16,
          "overseas_count": 6,
          "open_slots": 9,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Arshdeep Singh", "overseas": false, "entry": "trade"},
            {"name": "Ashwani Kumar", "overseas": false, "entry": "retained"},
            {"name": "Corbin Bosch", "overseas": true, "entry": "retained"},
            {"name": "Jasprit Bumrah", "overseas": false, "entry": "retained"},
            {"name": "Mitchell Santner", "overseas": true, "entry": "retained"},
            {"name": "Naman Dhir", "overseas": false, "entry": "retained"},
            {"name": "Quinton de Kock", "overseas": true, "entry": "retained"},
            {"name": "Raghu Sharma", "overseas": false, "entry": "retained"},
            {"name": "Raj Angad Bawa", "overseas": false, "entry": "retained"},
            {"name": "Rohit Sharma", "overseas": false, "entry": "retained"},
            {"name": "Ryan Rickelton", "overseas": true, "entry": "retained"},
            {"name": "Shardul Thakur", "overseas": false, "entry": "retained"},
            {"name": "Sherfane Rutherford", "overseas": true, "entry": "retained"},
            {"name": "Suryakumar Yadav", "overseas": false, "entry": "retained"},
            {"name": "Tilak Varma", "overseas": false, "entry": "retained"},
            {"name": "Will Jacks", "overseas": true, "entry": "retained"}
          ]
        },
        "PBKS": {
          "name": "Punjab Kings",
          "purse_lakh": 1860,
          "squad_count": 19,
          "overseas_count": 6,
          "open_slots": 6,
          "open_overseas_slots": 2,
          "squad": [
            {"name": "Azmatullah Omarzai", "overseas": true, "entry": "retained"},
            {"name": "Ben Dwarshuis", "overseas": true, "entry": "retained"},
            {"name": "Cooper Connolly", "overseas": true, "entry": "retained"},
            {"name": "Hardik Pandya", "overseas": false, "entry": "trade"},
            {"name": "Harnoor Pannu", "overseas": false, "entry": "retained"},
            {"name": "Harpreet Brar", "overseas": false, "entry": "retained"},
            {"name": "Marco Jansen", "overseas": true, "entry": "retained"},
            {"name": "Marcus Stoinis", "overseas": true, "entry": "retained"},
            {"name": "Musheer Khan", "overseas": false, "entry": "retained"},
            {"name": "Prabhsimran Singh", "overseas": false, "entry": "retained"},
            {"name": "Priyansh Arya", "overseas": false, "entry": "retained"},
            {"name": "Shashank Singh", "overseas": false, "entry": "retained"},
            {"name": "Shreyas Iyer", "overseas": false, "entry": "retained"},
            {"name": "Suryansh Shedge", "overseas": false, "entry": "retained"},
            {"name": "Vishnu Vinod", "overseas": false, "entry": "retained"},
            {"name": "Vyshak Vijaykumar", "overseas": false, "entry": "retained"},
            {"name": "Xavier Bartlett", "overseas": true, "entry": "retained"},
            {"name": "Yash Thakur", "overseas": false, "entry": "retained"},
            {"name": "Yuzvendra Chahal", "overseas": false, "entry": "retained"}
          ]
        },
        "RR": {
          "name": "Rajasthan Royals",
          "purse_lakh": 2705,
          "squad_count": 19,
          "overseas_count": 5,
          "open_slots": 6,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Aman Rao Perala", "overseas": false, "entry": "retained"},
            {"name": "Brijesh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Dasun Shanaka", "overseas": true, "entry": "retained"},
            {"name": "Dhruv Jurel", "overseas": false, "entry": "retained"},
            {"name": "Donovan Ferreira", "overseas": true, "entry": "retained"},
            {"name": "Jofra Archer", "overseas": true, "entry": "retained"},
            {"name": "Lhuan-dre Pretorius", "overseas": true, "entry": "retained"},
            {"name": "Manimaran Siddharth", "overseas": false, "entry": "trade"},
            {"name": "Mohammed Shami", "overseas": false, "entry": "trade"},
            {"name": "Nandre Burger", "overseas": true, "entry": "retained"},
            {"name": "Ravi Bishnoi", "overseas": false, "entry": "retained"},
            {"name": "Ravindra Jadeja", "overseas": false, "entry": "retained"},
            {"name": "Riyan Parag", "overseas": false, "entry": "retained"},
            {"name": "Sandeep Sharma", "overseas": false, "entry": "retained"},
            {"name": "Shubham Dubey", "overseas": false, "entry": "retained"},
            {"name": "Sushant Mishra", "overseas": false, "entry": "retained"},
            {"name": "Vaibhav Sooryavanshi", "overseas": false, "entry": "retained"},
            {"name": "Yash Raj Punja", "overseas": false, "entry": "retained"},
            {"name": "Yashasvi Jaiswal", "overseas": false, "entry": "retained"}
          ]
        },
        "RCB": {
          "name": "Royal Challengers Bengaluru",
          "purse_lakh": 1415,
          "squad_count": 20,
          "overseas_count": 7,
          "open_slots": 5,
          "open_overseas_slots": 1,
          "squad": [
            {"name": "Abhinandan Singh", "overseas": false, "entry": "retained"},
            {"name": "Bhuvneshwar Kumar", "overseas": false, "entry": "retained"},
            {"name": "Devdutt Padikkal", "overseas": false, "entry": "retained"},
            {"name": "Jacob Duffy", "overseas": true, "entry": "retained"},
            {"name": "Jitesh Sharma", "overseas": false, "entry": "retained"},
            {"name": "Jordan Cox", "overseas": true, "entry": "retained"},
            {"name": "Josh Hazlewood", "overseas": true, "entry": "retained"},
            {"name": "Kanishk Chouhan", "overseas": false, "entry": "retained"},
            {"name": "Krunal Pandya", "overseas": false, "entry": "retained"},
            {"name": "Nuwan Thushara", "overseas": true, "entry": "retained"},
            {"name": "Phil Salt", "overseas": true, "entry": "retained"},
            {"name": "Rajat Patidar", "overseas": false, "entry": "retained"},
            {"name": "Rasikh Dar", "overseas": false, "entry": "retained"},
            {"name": "Romario Shepherd", "overseas": true, "entry": "retained"},
            {"name": "Suyash Sharma", "overseas": false, "entry": "retained"},
            {"name": "Tim David", "overseas": true, "entry": "retained"},
            {"name": "Venkatesh Iyer", "overseas": false, "entry": "retained"},
            {"name": "Vicky Ostwal", "overseas": false, "entry": "retained"},
            {"name": "Virat Kohli", "overseas": false, "entry": "retained"},
            {"name": "Yash Dayal", "overseas": false, "entry": "retained"}
          ]
        },
        "SRH": {
          "name": "Sunrisers Hyderabad",
          "purse_lakh": 4015,
          "squad_count": 18,
          "overseas_count": 5,
          "open_slots": 7,
          "open_overseas_slots": 3,
          "squad": [
            {"name": "Abhishek Sharma", "overseas": false, "entry": "retained"},
            {"name": "Aniket Verma", "overseas": false, "entry": "retained"},
            {"name": "Brydon Carse", "overseas": true, "entry": "retained"},
            {"name": "Eshan Malinga", "overseas": true, "entry": "retained"},
            {"name": "Harsh Dubey", "overseas": false, "entry": "retained"},
            {"name": "Heinrich Klaasen", "overseas": true, "entry": "retained"},
            {"name": "Ishan Kishan", "overseas": false, "entry": "retained"},
            {"name": "Khaleel Ahmed", "overseas": false, "entry": "trade"},
            {"name": "Krains Fuletra", "overseas": false, "entry": "retained"},
            {"name": "Nathan Ellis", "overseas": true, "entry": "trade"},
            {"name": "Nitish Kumar Reddy", "overseas": false, "entry": "retained"},
            {"name": "Pat Cummins", "overseas": true, "entry": "retained"},
            {"name": "Praful Hinge", "overseas": false, "entry": "retained"},
            {"name": "Sakib Hussain", "overseas": false, "entry": "retained"},
            {"name": "Salil Arora", "overseas": false, "entry": "retained"},
            {"name": "Shivang Kumar", "overseas": false, "entry": "retained"},
            {"name": "Smaran Ravichandran", "overseas": false, "entry": "retained"},
            {"name": "T. Natarajan", "overseas": false, "entry": "trade"}
          ]
        }
      },
      "catalogue_count": null,
      "opening_pool_count": null,
      "registration_count": 1220,
      "expected_shortlist_date": "2026-12-04",
      "sets": null,
      "supplemental_players": null,
      "source_note": "Snapshot at 2 December 2026. The IPL has announced 1,220 registrations and scheduled the final shortlist and sets for 4 December. The auction dashboard shows MI at ₹30.25 crore. The 18 November retention release showed ₹32.60 crore. The dashboard figure is used here.",
      "sources": [
        {"title": "IPL retained squads and initial purses", "url": "https://www.iplt20.com/news/article/tata-ipl-2027-player-retentions-announced"},
        {"title": "IPL live purse dashboard", "url": "https://www.iplt20.com/auction/2027"},
        {"title": "IPL registration and shortlist timetable", "url": "https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction"}
      ]
    }
  }
}
```
