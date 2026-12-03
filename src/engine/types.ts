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
}
export interface Bought { id: string; price: number | null; how: "kept" | "bid" | "rtm" | "desk" }
export interface TeamState { code: Code; purse: number; squad: Bought[]; os: number; rtm: number; keptC: number; keptU: number }
export interface Bid { team: Code; amt: number; t: number }
export interface Lot {
  id: string; round: number; ask: number; price: number; leader: Code | null; bids: Bid[]; openedAt: number; lastAt: number; deadline: number;
  call: number; passed: Code[]; rush?: number; ceil: Partial<Record<Code, number>>; plan: { team: Code; at: number } | null;
}
export interface RtmState { team: Code; buyer: Code; price: number; stage: "ask" | "raise" | "match"; until: number; finalPrice: number; botAt: number | null; botSays: number | null }
export type Phase = "intro" | "setcard" | "lot" | "rtm" | "result" | "nominate" | "done";
export interface Result { s: "sold" | "unsold"; team?: Code; price?: number; how?: "bid" | "rtm" | "desk"; under?: Code; round: number; bids: number }
export interface GameEvent { id: number; t: number; k: "start" | "set" | "open" | "bid" | "sold" | "unsold" | "rtmAsk" | "rtmRaise" | "rtmMatch" | "rtmNo" | "rtmYes" | "nominate" | "round" | "pause" | "resume" | "seat" | "done" | "full"; team?: Code; amt?: number; pid?: string; text?: string; jump?: boolean }
export interface GameState {
  cfg: GameConfig; t: number; phase: Phase; until: number; paused: boolean; pausedAt: number; speed: number; rng: number;
  teams: Partial<Record<Code, TeamState>>; codes: Code[];
  queue: { id: string; set: number; label: string }[]; qi: number; round: number; maxRounds: number; setNow: number; setLabel: string;
  lot: Lot | null; rtm: RtmState | null; last: { id: string; res: Result } | null;
  results: Record<string, Result>; unsold: string[]; noms: Partial<Record<Code, string[]>>; nomDone: Code[];
  ev: GameEvent[]; evId: number; vLeft: number; vStart: number; purseStart: number;
}
export type Action =
  | { k: "bid"; team: Code; lot: string; amt: number }
  | { k: "pass"; team: Code; lot: string }
  | { k: "rtm"; team: Code; lot: string; yes: boolean; amt?: number }
  | { k: "nom"; team: Code; ids: string[]; done?: boolean }
  | { k: "pause" } | { k: "resume" } | { k: "speed"; v: number } | { k: "skipbreak" }
  | { k: "seat"; team: Code; seat: Seat };
