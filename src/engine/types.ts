export type Code = "CSK" | "DC" | "GT" | "KKR" | "LSG" | "MI" | "PBKS" | "RR" | "RCB" | "SRH";
export type Role = "BAT" | "WK" | "AR" | "BOWL";

/** Money is always whole lakh. 100 lakh = 1 crore. */
export interface Player {
  id: string; n: string; c: string; os: 0 | 1; role: Role; st?: "P" | "S"; sl?: "O" | "M" | "F"; r: number;
  cat?: "C" | "U" | "A"; b?: number; set?: number; sc?: string; no?: number; as?: string;
  rtm?: Code; pt?: Code; rt?: Code; rp?: number; rr?: 1; m?: number; entry?: string;
}
export interface SeasonData {
  season: number; venue: string; dates: string[]; type: "mini" | "mega"; open: boolean;
  /** The player list is out but the real auction has not happened, so there are no real prices yet. */
  upcoming?: true;
  steps: [number, number][]; minBase: number; accelAfter: number; minSquad: number; maxSquad: number; maxOverseas: number;
  teams: Partial<Record<Code, { name: string; purse: number; squad: string[]; rtm?: number }>>;
  players: Record<string, Player>;
  sets: { no: number; code: string; ids: string[] }[] | null; extras: string[] | null;
}
export interface SeasonSummary {
  season: number; dates: string[]; venue: string; type: string; open: boolean; shortlist?: string | null;
  pool?: number; spent?: number; sold?: number; top?: { n: string; t: string; p: number };
  teams: Partial<Record<string, { purse: number; squad: number; overseas: number; stars: string[]; rtm?: number }>>;
}
export type Format = "blitz" | "highlights" | "full";
export type Pace = "real" | "brisk" | "quick";
export type BotLevel = "easy" | "sharp" | "shark";
export interface Seat { kind: "human" | "bot"; pid?: string; name?: string }
export interface GameConfig {
  season: number; seed: number; format: Format; pace: Pace; bots: BotLevel; online: boolean;
  seats: Partial<Record<Code, Seat>>;
  /** How long a person gets for each Right to Match choice. Games started before this existed have none and keep the short timer, so a room in play never goes out of step. */
  rtmMs?: number;
  /** Which bot brain the game uses. Missing means the first one, so older rooms and saves replay exactly as they were played. */
  brain?: number;
  /** Length of the opening cinematic before the first set, in ms. Missing means the old 5.2 seconds. */
  introMs?: number;
  /** Opens the trading window after the auction. Missing in games started before it existed, which go straight to the season. */
  trade?: number;
}
export interface Bought { id: string; price: number | null; how: "kept" | "bid" | "rtm" | "desk" | "trade"; /** The table a traded player came from. */ from?: Code }
export interface TeamState { code: Code; purse: number; squad: Bought[]; os: number; rtm: number; keptC: number; keptU: number }
export interface Bid { team: Code; amt: number; t: number }
export interface Lot {
  id: string; round: number; ask: number; price: number; leader: Code | null; bids: Bid[]; openedAt: number; lastAt: number; deadline: number;
  call: number; passed: Code[]; rush?: number; ceil: Partial<Record<Code, number>>; plan: { team: Code; at: number } | null;
  /** Brain 2 only: each bot's main reason and its special aim for this player, fixed when the lot opens. */
  why?: Partial<Record<Code, string>>; aim?: Partial<Record<Code, Aim>>;
}
/** What a bot is really after on one player. `ref` is a player id or a team code; `own` is what the player is worth to the bot itself. */
export interface Aim { k: "target" | "panic" | "last" | "rich" | "drain" | "wait" | "hold"; ref?: string; own?: number }
export type Style = "stars" | "depth" | "patient" | "early";
/** A bot table's plan for one game: how it spends, how bold it feels, and the players it wants most. */
export interface Plan { style: Style; bold: number; targets: string[] }
/** A bidding fight a table lost: who beat it, for whom, how close it got (top bid over price), and when (lots opened so far). */
export interface Loss { team: Code; by: Code; id: string; g: string; n: number; near: number; hot: boolean }
export interface Mind { plan: Partial<Record<Code, Plan>>; lost: Loss[]; n: number }
export interface RtmState { team: Code; buyer: Code; price: number; stage: "ask" | "raise" | "match"; until: number; finalPrice: number; botAt: number | null; botSays: number | null }
export type Phase = "intro" | "setcard" | "lot" | "rtm" | "result" | "nominate" | "done";
export interface Result { s: "sold" | "unsold"; team?: Code; price?: number; how?: "bid" | "rtm" | "desk"; under?: Code; round: number; bids: number; why?: string }
export interface GameEvent { id: number; t: number; k: "start" | "set" | "open" | "bid" | "sold" | "unsold" | "rtmAsk" | "rtmRaise" | "rtmMatch" | "rtmNo" | "rtmYes" | "nominate" | "round" | "pause" | "resume" | "seat" | "done" | "full" | "skipSet"; team?: Code; amt?: number; pid?: string; text?: string; jump?: boolean }
export interface GameState {
  cfg: GameConfig; t: number; phase: Phase; until: number; paused: boolean; pausedAt: number; speed: number; rng: number;
  teams: Partial<Record<Code, TeamState>>; codes: Code[];
  queue: { id: string; set: number; label: string }[]; qi: number; round: number; maxRounds: number; setNow: number; setLabel: string;
  lot: Lot | null; rtm: RtmState | null; last: { id: string; res: Result } | null;
  results: Record<string, Result>; unsold: string[]; noms: Partial<Record<Code, string[]>>; nomDone: Code[];
  ev: GameEvent[]; evId: number; vLeft: number; vStart: number; purseStart: number;
  /** Brain 2 only: each table's plan and the fights it has lost. */
  mind?: Mind;
  /** Tables that chose to skip the rest of a set: the set number they are skipping. */
  skipSet?: Partial<Record<Code, number>>;
  /** The speed to go back to once a set skipped by every person is over. */
  skipFrom?: number;
  /** Everything after the last hammer: trades, chosen elevens and the season. */
  post?: PostState;
}
/** An eleven somebody chose: batting order, Impact Player and captain. */
export interface XiPick { xi: string[]; sub: string | null; cap: string | null }
/** Where a trade has got to. `ask` is the 48-hour veto window. The last five are how it can end. */
export type Step = "ask" | "consent" | "medical" | "council" | "done" | "no" | "late" | "off" | "refused" | "void";
export interface Offer {
  n: number; from: Code; to: Code; /** Players the asking table sends and wants. */ give: string[]; get: string[];
  /** New yearly fee in lakh for each player whose pay changes. */ fee: Record<string, number>;
  /** Transfer fee paid outside the purse by the asking table. Below zero when the asking table wants to be paid. */ cash: number; /** The players' cut of any extra money, 0 to 50 percent. */ share: number;
  step: Step; at: number; until: number; /** The offer this one answers. */ re?: number; why?: string; /** Games a player misses after the medical. */ hurt?: Record<string, number>;
  /** Runs a match each side gained, filled in when the trade is complete. */ gain?: [number, number];
}
export type Change = { t: number; run: number; team: Code } & ({ k: "xi"; was: XiPick | null; now: XiPick | null; /** Players traded away, which broke the chosen eleven. */ left?: string[] } | { k: "run" });
export interface PostState {
  v: number; open: boolean; openedAt: number; offers: Offer[]; n: number; /** Tables that have finished trading. */ done: Code[];
  /** Money outside the purse, in lakh. */ cash: Partial<Record<Code, number>>; /** Games missed at the start of the season, by player. */ hurt: Record<string, number>;
  next: number; thinks: number; talks: number;
  picks: Partial<Record<Code, XiPick>>; /** How many times the season has been played. */ run: number; feed: Change[];
  /** Teams as the auction left them, so the day's awards never move. */ sold: Partial<Record<Code, TeamState>>; people: Code[];
}
export type Action =
  | { k: "bid"; team: Code; lot: string; amt: number }
  | { k: "pass"; team: Code; lot: string }
  | { k: "rtm"; team: Code; lot: string; yes: boolean; amt?: number }
  | { k: "nom"; team: Code; ids: string[]; done?: boolean }
  | { k: "pause" } | { k: "resume" } | { k: "speed"; v: number } | { k: "skipbreak" }
  | { k: "passSet"; team: Code; on: boolean }
  | { k: "offer"; team: Code; to: Code; give: string[]; get: string[]; fee?: Record<string, number>; cash?: number; share?: number }
  | { k: "answer"; team: Code; n: number; yes: boolean } | { k: "withdraw"; team: Code; n: number }
  | { k: "traded"; team: Code; on: boolean } | { k: "closeWindow"; /** Start the season straight away, for this table. */ play?: Code }
  | { k: "xi"; team: Code; pick: XiPick | null } | { k: "season"; team: Code; run: number }
  | { k: "seat"; team: Code; seat: Seat };
