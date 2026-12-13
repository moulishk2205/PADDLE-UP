/** Every sound is made in the browser, so there are no audio files to license or load. */
import type { Code } from "@/engine/types";
import { SAY } from "@/lib/teams";
import { quickSpoken, spoken } from "@/lib/format";
import { chain, cues, SHOW, STRIKE, type Kit } from "./synth";
const read = (k: string) => { try { return localStorage.getItem(`paddle-up:${k}`); } catch { return null; } };
const save = (k: string, v: string) => { try { localStorage.setItem(`paddle-up:${k}`, v); } catch { /* private mode */ } };
/** What is being said decides what may interrupt it. */
type Kind = "main" | "count" | "bid";
/** Output gain at volume 100. */
export const FULL = 1.1;
export class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private fx!: GainNode; private tension = 0; private lift = 0; private lastAt: Record<string, number> = {}; private spoke = false; private bed: GainNode | null = null; private bedTimer = 0; private chord = Math.floor(Math.random() * 64); private loaded = false; private soft!: GainNode; /** Skips the step back for the voice: for knocks and chimes that land just before a line. */ private front!: GainNode; private softFront!: GainNode; /** Celebrations step back for the voice only a little, so a sale still feels like one. */ private cheer!: GainNode; private seats: AudioNode[] = []; private timers = new Set<number>(); private turn = 0;
  on = true; voice = true; /** 0 to 1. */ level = .8; /** Leaves out the dramatic cues, for people who are sensitive to sound. */ calm = false; /** Very soft hall music. Off unless asked for. */ music = false;
  private v: SpeechSynthesisVoice | null = null; private now: { id: number; kind: Kind; at: number } | null = null; private wait: { text: string; rate: number; pitch: number; at: number } | null = null; private said = 0; private beat: GainNode | null = null;
  /** What this player chose last time. Read before the first sound, on every page. */
  prefs() { if (this.loaded || typeof window === "undefined") return; this.loaded = true; this.on = read("snd") !== "0"; this.voice = read("voice") !== "0"; this.calm = read("calm") === "1"; this.music = read("music") === "1"; const v = read("vol"); if (v !== null && Number(v) >= 0 && Number(v) <= 100) this.level = Number(v) / 100; }
  private get gain() { return this.on ? this.level * FULL : 0; }
  /** Builds the sound system. Done as the hall loads, so the first tap has nothing to wait for. */
  prepare() {
    this.prefs(); if (this.ctx || typeof window === "undefined") return; if (!this.voices) { this.voices = true; this.pickVoice(); if ("speechSynthesis" in window) speechSynthesis.addEventListener?.("voiceschanged", () => this.pickVoice()); }
    try { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; this.ctx = new C(); } catch { return; } const c = this.ctx!; this.out = c.createGain(); this.out.gain.value = this.gain; this.out.connect(c.destination); this.front = chain(c, this.out); this.fx = c.createGain(); this.fx.connect(this.front); const half = (to: GainNode) => { const g = c.createGain(); g.gain.value = .5; g.connect(to); return g; }; this.soft = half(this.fx); this.softFront = half(this.front); this.cheer = c.createGain(); this.cheer.connect(this.front); this.seats = [-.45, -.2, 0, .2, .45].map(x => { if (!c.createStereoPanner) return this.fx; const p = c.createStereoPanner(); p.pan.value = x; p.connect(this.fx); return p; });
    const back = () => { if (this.tapped && !document.hidden && this.ctx!.state !== "running") void this.ctx!.resume()?.catch(() => {}); }; c.addEventListener?.("statechange", () => { back(); this.hall(); this.flush(); }); document.addEventListener?.("visibilitychange", back); // after a phone call or an app switch
    this.hall();
  }
  private tapped = false; private voices = false;
  /** Call from a tap or a key press. Pass false when the player did not just touch the page. */
  unlock(tap = true) {
    this.prepare(); if (tap) this.tapped = true;
    if (this.ctx && this.ctx.state !== "running") void this.ctx.resume()?.then(() => this.flush()).catch(() => {}); this.hall();
    if (tap && !this.spoke && "speechSynthesis" in window && navigator.userActivation?.isActive !== false) { this.spoke = true; if (!speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } // iPhones only allow speech after one line is started by a tap
  }
  private pickVoice() { if (!("speechSynthesis" in window)) return; const vs = speechSynthesis.getVoices(); const want = [/rishi/i, /neerja|prabhat|ravi|heera/i]; this.v = want.map(r => vs.find(x => r.test(x.name) && /^en/i.test(x.lang))).find(Boolean) ?? vs.find(x => /^en[-_]IN/i.test(x.lang)) ?? vs.find(x => /^en[-_]GB/i.test(x.lang)) ?? vs.find(x => /^en/i.test(x.lang)) ?? null; }
  private apply() { if (this.ctx) this.out.gain.setTargetAtTime(this.gain, this.ctx.currentTime, .05); this.hall(); }
  setOn(v: boolean) { this.on = v; save("snd", v ? "1" : "0"); this.apply(); if (!v) { this.held = null; this.drop(); this.still(); this.hush(); } else if (!this.level) this.setLevel(.5); }
  setVoice(v: boolean) { this.voice = v; save("voice", v ? "1" : "0"); if (!v) this.hush(); }
  /** 0 to 1. The auctioneer follows it from the next line on. */
  setLevel(v: number) { this.level = Math.max(0, Math.min(1, v)); save("vol", String(Math.round(this.level * 100))); if (!this.level && this.on) this.setOn(false); else if (this.level && !this.on) this.setOn(true); else this.apply(); }
  setCalm(v: boolean) { this.calm = v; save("calm", v ? "1" : "0"); if (v) this.still(); this.fade(); this.hall(); }
  setMusic(v: boolean) { this.music = v; save("music", v ? "1" : "0"); this.hall(); }
  /** Starts or stops the hall music. Each chord is played once and fades into the next. Calm sounds turns it off. */
  private hall() {
    const want = this.inHall && this.music && this.on && !this.calm && this.ctx?.state === "running"; if (want === !!this.bed) return;
    if (!want) { clearInterval(this.bedTimer); const g = this.bed!; this.bed = null; g.gain.setTargetAtTime(0, this.t, .4); setTimeout(() => g.disconnect(), 2500); return; } if (this.bedTimer) clearInterval(this.bedTimer);
    const g = this.ctx!.createGain(); g.connect(this.fx); this.bed = g; const next = () => { if (this.ok() && !document.hidden) cues.pad({ c: this.ctx!, out: g }, this.t + .05, this.chord++); }; next(); this.bedTimer = window.setInterval(next, 5200);
  }
  private inHall = false;
  /** The hall music belongs to the hall: it starts when you take your seat and stops when you go. */
  enter() { this.inHall = true; this.hall(); }
  leave() { this.inHall = false; this.hall(); this.drop(); this.hush(); this.still(); this.heat(0); }
  hush() { this.wait = null; this.now = null; this.duck(false); if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  private get t() { return this.ctx!.currentTime; } /** While the browser has sound held back, cues are dropped, or they would all play at once when it returns. */
  private ok() { return !!this.ctx && this.on && this.ctx.state === "running"; }
  private play(f: (k: Kit, t: number) => void, out: AudioNode = this.fx) { if (this.ok()) f({ c: this.ctx!, out }, this.t + .005); else if (this.on && this.ctx) { this.held = { f, out, at: performance.now() }; if (this.tapped) void this.ctx.resume()?.then(() => this.flush()).catch(() => {}); } }
  /** The newest cue asked for while the browser was still waking up. Played if that takes under a second, forgotten after. Never more than one, so nothing piles up. */
  private held: { f: (k: Kit, t: number) => void; out: AudioNode; at: number } | null = null;
  private flush() { const h = this.held; if (!h || !this.ok()) return; this.held = null; if (performance.now() - h.at < 1000) this.play(h.f, h.out); }
  /** The usual way out, at half level when calm is on. `lead` is the same for sounds the voice must not push down. */
  private get side() { return this.calm ? this.soft : this.fx; }
  private get lead() { return this.calm ? this.softFront : this.front; }
  /** The dramatic cues and the celebrations share one outlet, so turning calm on silences the ones already ringing. */
  private big: GainNode | null = null;
  private drama(f: (k: Kit, t: number) => void) { if (!this.ok() || this.calm) return; this.stage(f); }
  /** A celebration: full size, or at half level when calm is on. */
  private stage(f: (k: Kit, t: number) => void) { if (!this.ok()) return; if (!this.big) { this.big = this.ctx!.createGain(); this.big.gain.value = this.calm ? .5 : 1; this.big.connect(this.cheer); } this.play(f, this.big); }
  private fade() { const g = this.big; if (!g || !this.ctx) return; this.big = null; g.gain.setTargetAtTime(0, this.t, .05); setTimeout(() => g.disconnect(), 500); }
  /** A cue for a moment from now. `drop` cancels it, and fades any celebration still ringing, if the player leaves, mutes or fast-forwards first. */
  later(f: () => void, ms: number) { const h = window.setTimeout(() => { this.timers.delete(h); f(); }, ms); this.timers.add(h); }
  drop() { for (const h of this.timers) clearTimeout(h); this.timers.clear(); this.fade(); }
  /** Seconds until the gavel lands on screen, less the delay of the speakers. */
  private get strike() { return Math.max(0, STRIKE - Math.min(STRIKE, this.ctx!.outputLatency || 0)); }
  gavel(big = false) { this.play((k, t) => cues.gavel(k, t + this.strike, big), this.lead); }
  unsold() { this.play((k, t) => cues.unsold(k, t + this.strike), this.lead); }
  nudge() { this.play(cues.nudge, this.side); }
  refuse() { if (this.rare("refuse", .4)) this.play(cues.refuse, this.side); }
  /** `seat` is where the team sits, 0 (left) to 1 (right). Bids that tumble in together share one knock, and yours never waits for a rival's. */
  paddle(mine: boolean, seat = .5) {
    if (mine) { if (this.rare("mine", .3)) this.play((k, t) => cues.paddle(k, t, true, this.tension, this.turn++), this.calm ? this.soft : this.fx); return; }
    if (!this.rare("rival", this.calm ? 1.2 : .3)) return; const out = this.calm ? this.soft : this.seats[Math.round(Math.max(0, Math.min(1, seat)) * 4)]; this.play((k, t) => cues.paddle(k, t, false, this.tension, this.turn++), out);
  }
  /** A bid once everyone at the table has left. They come too fast to call out, so each is one light touch. */
  flick() { if (this.rare("flick", .12)) this.play((k, t) => cues.flick(k, t, this.turn++), this.calm ? this.soft : this.fx); }
  /** After a change in the sound settings. */
  sample() { if (!this.ok() || this.rare("sample", .15)) this.play(cues.sample, this.side); }
  whoosh() { this.play(cues.whoosh, this.side); }
  tick(n: number) { this.play((k, t) => cues.tick(k, t, n), this.side); }
  /** True if this cue has not played for `gap` seconds, so the dramatic ones stay special. */
  private rare(k: string, gap: number) { if (!this.ok()) return false; const l = this.lastAt[k]; if (l !== undefined && this.t - l < gap) return false; this.lastAt[k] = this.t; return true; }
  gasp() { if (!this.calm && this.rare("gasp", 12)) this.drama(cues.gasp); }
  /** Always plays, calm or not: it asks for a decision. */
  rtm() { this.play(cues.rtm, this.lead); }
  clap(size: number) { this.stage((k, t) => cues.clap(k, t, size)); }
  open() { this.play(cues.open, this.lead); }
  /** You were outbid. False if one has only just played, so the caller can use an ordinary bid sound instead of silence. */
  lost() { if (!this.rare("lost", this.calm ? 1.2 : .5)) return false; this.play((k, t) => cues.lost(k, t, this.calm), this.side); return true; }
  set() { this.play(cues.set, this.lead); }
  /** How hot the bidding is, 0 to 1. It makes no sound of its own: it raises the pitch of the next bids. */
  heat(k: number) { this.tension = Math.max(0, Math.min(1, k)); }
  /** The room realises this is a fight. */
  swell() { if (!this.calm && this.rare("swell", 25)) this.drama(cues.swell); }
  /** Heartbeats while the gavel is up, only when it matters to you. */
  heart() { if (!this.ok() || this.calm) return; this.still(); const g = this.ctx!.createGain(); g.connect(this.fx); this.beat = g; cues.heart({ c: this.ctx!, out: g }, this.t + .005); }
  still() { if (this.beat && this.ctx) { const g = this.beat; g.gain.setTargetAtTime(0, this.t, .04); setTimeout(() => g.disconnect(), 400); this.beat = null; } }
  /** Press cameras going off. */
  shutters(n: number) { this.stage((k, t) => cues.shutters(k, t, n)); }
  /** Under a big-sale graphic, softly when calm is on, because the graphic still shows. `land` is when the graphic arrives, in seconds. */
  sting(land = SHOW.logo / 1000) { this.stage((k, t) => cues.sting(k, t, land)); }
  /** The biggest sale of the day. */
  record() { this.stage(cues.record); }
  /** Sounds step back while the auctioneer talks: at once for a sale or a name, more gently for a bid call, so your own knock is heard. The timer is for browsers that never report the end of speech. */
  private duck(on: boolean, kind: Kind = "main") { if (!this.ctx) return; clearTimeout(this.lift); this.fx.gain.setTargetAtTime(!on ? 1 : kind === "bid" ? .42 : .3, this.t, !on ? .3 : kind === "bid" ? .1 : .03); this.cheer.gain.setTargetAtTime(on ? .6 : 1, this.t, on ? .1 : .3); if (on) this.lift = window.setTimeout(() => this.duck(false), 15000); }
  /** "main" lines and gavel counts cut in. A new bid cuts off "going once", because the count is over, as a real auctioneer would. Otherwise a bid call waits for the name or the last bid call to finish, and only the newest one is kept. */
  say(text: string, o: { rate?: number; pitch?: number; kind?: Kind } = {}) {
    const kind = o.kind ?? "main";
    if (!this.on || !this.voice || !("speechSynthesis" in window)) return; const rate = o.rate ?? 1.06, pitch = o.pitch ?? .95, n = performance.now();
    if (this.now && (n - this.now.at > 15000 || (n - this.now.at > 400 && !speechSynthesis.speaking && !speechSynthesis.pending))) { this.now = null; this.duck(false); } // the same check as idle(), for a line that arrives first
    if (kind === "bid" && this.now && this.now.kind !== "count") { this.wait = { text, rate, pitch, at: n }; this.idle(); return; }
    this.wait = null; if (this.now || speechSynthesis.speaking) speechSynthesis.cancel(); this.speak(text, kind, rate, pitch);
  }
  private speak(text: string, kind: Kind, rate: number, pitch: number) {
    const u = new SpeechSynthesisUtterance(text); if (this.v) { u.voice = this.v; u.lang = this.v.lang; } else u.lang = "en-IN"; u.rate = rate; u.pitch = pitch; u.volume = Math.min(1, this.level * 1.19); const id = ++this.said; this.now = { id, kind, at: performance.now() };
    const end = () => { if (this.now?.id === id) this.next(); }; this.duck(true, kind); u.onend = end; u.onerror = end; speechSynthesis.speak(u);
  }
  /** The line is over: bring the sounds back and say the bid call that was waiting, if it is still fresh. */
  private next() { this.now = null; this.duck(false); const w = this.wait; this.wait = null; if (w && performance.now() - w.at < 6000 && this.on && this.voice) this.speak(w.text, "bid", w.rate, w.pitch); }
  /** Some browsers never report the end of a line. While a bid call waits, look for ourselves. */
  private watch = 0; private idle() { clearTimeout(this.watch); this.watch = window.setTimeout(() => { if (!this.wait || !this.now) return; if (performance.now() - this.now.at > 400 && !speechSynthesis.speaking && !speechSynthesis.pending) this.next(); else this.idle(); }, 250); }
  bidCall(code: Code, amt: number, n: number, war = false) {
    const who = SAY[code]; const m = n < 5 ? spoken(amt).replace(/ lakh$/, amt >= 100 ? "" : " lakh") : quickSpoken(amt); const k = n + (n >> 2);
    const forms = n === 1 ? [`${m}, with ${who}.`, `Opening bid, ${who}. ${m}.`] : war ? [`${who}, ${m}!`, `${m}, ${who}!`] : [`${who}, ${m}.`, `${m}, ${who}.`];
    this.say(forms[k % forms.length], { kind: "bid", rate: Math.min(1.15, 1.06 + n * .0008 + (war ? .03 : 0)), pitch: Math.min(1.02, .95 + n * .0006 + (war ? .02 : 0)) });
  }
}
export const sound = new Sound();
