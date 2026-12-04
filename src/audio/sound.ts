/** Every sound is made in the browser, so there are no audio files to license or load. */
import type { Code } from "@/engine/types";
import { SAY } from "@/lib/teams";
import { quickSpoken, spoken } from "@/lib/format";
/** What is being said decides what may interrupt it. */
type Kind = "main" | "count" | "bid";
class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private room: GainNode | null = null; on = true; voice = true; private v: SpeechSynthesisVoice | null = null; private now: { id: number; kind: Kind; at: number } | null = null; private wait: { text: string; rate: number; pitch: number; at: number } | null = null; private said = 0; private roomTone: BiquadFilterNode | null = null; private beat: GainNode | null = null;
  unlock() {
    if (!this.ctx) { try { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; this.ctx = new C(); } catch { return; } const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0; const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination); const len = Math.floor(c.sampleRate * 1.5), imp = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const x = imp.getChannelData(ch); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } const echo = c.createConvolver(); echo.buffer = imp; const wet = c.createGain(); wet.gain.value = .13; this.out.connect(echo); echo.connect(wet); wet.connect(comp); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b; this.murmur(); this.pickVoice(); if ("speechSynthesis" in window) speechSynthesis.addEventListener?.("voiceschanged", () => this.pickVoice()); }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  private pickVoice() { if (!("speechSynthesis" in window)) return; const vs = speechSynthesis.getVoices(); const want = [/rishi/i, /neerja|prabhat|ravi|heera/i]; this.v = want.map(r => vs.find(x => r.test(x.name) && /^en/i.test(x.lang))).find(Boolean) ?? vs.find(x => /^en[-_]IN/i.test(x.lang)) ?? vs.find(x => /^en[-_]GB/i.test(x.lang)) ?? vs.find(x => /^en/i.test(x.lang)) ?? null; }
  setOn(v: boolean) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .9 : 0, this.ctx.currentTime, .05); if (!v) this.hush(); }
  setVoice(v: boolean) { this.voice = v; if (!v) this.hush(); }
  hush() { this.wait = null; this.now = null; if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  private src(loop = false) { const s = this.ctx!.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }
  private murmur() { const c = this.ctx!; const s = this.src(true); const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 420; f.Q.value = .5; this.roomTone = f; const g = c.createGain(); g.gain.value = .011; this.room = g; const l = c.createOscillator(); l.frequency.value = .13; const lg = c.createGain(); lg.gain.value = .004; l.connect(lg); lg.connect(g.gain); l.start(); s.connect(f); f.connect(g); g.connect(this.out); s.start(); }
  private hit(freq: number, t: number, len: number, vol: number, type: OscillatorType = "sine") { const c = this.ctx!; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .72, t + len); const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + .02); }
  private puff(t: number, len: number, vol: number, f0: number, f1: number, q = .8, attack = .004) { const c = this.ctx!; const s = this.src(); const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len + .05); }
  private get t() { return this.ctx!.currentTime; } private ok() { return !!this.ctx && this.on; }
  gavel(big = false) { if (!this.ok()) return; const t = this.t; this.puff(t, .05, .8, 2400, 900, 1.2, .001); for (const [f, v] of [[190, .7], [318, .42], [508, .25], [843, .13]]) this.hit(f, t, .16 + 60 / f, v as number); this.puff(t + .01, .4, .06, 900, 300, .5); if (big) { this.puff(t + .28, .05, .55, 2400, 900, 1.2, .001); this.hit(190, t + .28, .3, .5); this.hit(318, t + .28, .2, .3); } }
  paddle(mine: boolean) { if (!this.ok()) return; const t = this.t; this.puff(t, .16, .09, 500, 2600, .9, .03); this.hit(mine ? 880 : 620, t + .02, .12, mine ? .13 : .06, "triangle"); if (mine) this.hit(1320, t + .08, .16, .09, "triangle"); }
  flick() { if (!this.ok()) return; this.puff(this.t, .05, .07, 1400, 2600, 1.4, .004); }
  whoosh() { if (!this.ok()) return; this.puff(this.t, 1.1, .09, 260, 3200, .7, .5); }
  tick(n: number) { if (!this.ok()) return; this.hit(n === 2 ? 520 : 420, this.t, .07, .12, "square"); }
  gasp() { if (!this.ok()) return; this.puff(this.t, .9, .1, 500, 1500, .6, .25); }
  clap(k: number) { if (!this.ok()) return; const t = this.t; const n = Math.round(50 + k * 170); const len = 1.3 + k * 2.2; for (let i = 0; i < n; i++) { const x = Math.random(); this.puff(t + x * len, .035, (.035 + k * .03) * (1 - x * .75) * Math.random(), 900 + Math.random() * 1500, 700, 1.6, .001); } if (k > .5) this.puff(t, 2.4, .07, 600, 1100, .5, .35); }
  open() { if (!this.ok()) return; const t = this.t; this.hit(523, t, .35, .07, "triangle"); this.hit(784, t + .1, .5, .07, "triangle"); }
  lost() { if (!this.ok()) return; const t = this.t; this.hit(330, t, .22, .09, "triangle"); this.hit(262, t + .14, .34, .09, "triangle"); }
  set() { if (!this.ok()) return; const t = this.t;[392, 523, 659, 784].forEach((f, i) => this.hit(f, t + i * .09, .6, .06, "triangle")); }
  /** The crowd gets louder and brighter as a fight heats up. 0 is calm, 1 is a roar. */
  heat(k: number) { if (!this.ctx || !this.room || !this.roomTone) return; const t = this.t; this.room.gain.setTargetAtTime(.011 + k * .05, t, k > 0 ? .5 : 1.2); this.roomTone.frequency.setTargetAtTime(420 + k * 520, t, .6); }
  /** The room realises this is a fight. */
  swell() { if (!this.ok()) return; const t = this.t; this.puff(t, 1.7, .13, 380, 1250, .5, .7); for (let i = 0; i < 26; i++) this.puff(t + .5 + Math.random() * .9, .03, .035 * Math.random(), 1000 + Math.random() * 1200, 700, 1.6, .001); }
  /** Two heartbeats while the gavel is up, only when it matters to you. */
  heart() { if (!this.ok()) return; const c = this.ctx!, t = this.t; this.still(); const g = c.createGain(); g.gain.value = 1; g.connect(this.out); this.beat = g; for (let i = 0; i < 4; i++) for (const [d, v] of [[0, .5], [.17, .34]]) { const o = c.createOscillator(); o.frequency.setValueAtTime(64, t + i * .78 + d); o.frequency.exponentialRampToValueAtTime(38, t + i * .78 + d + .14); const e = c.createGain(); e.gain.setValueAtTime(.0001, t + i * .78 + d); e.gain.exponentialRampToValueAtTime(v, t + i * .78 + d + .015); e.gain.exponentialRampToValueAtTime(.0001, t + i * .78 + d + .2); o.connect(e); e.connect(g); o.start(t + i * .78 + d); o.stop(t + i * .78 + d + .22); } }
  still() { if (this.beat && this.ctx) { this.beat.gain.setTargetAtTime(0, this.t, .04); this.beat = null; } }
  /** Press cameras going off. */
  shutters(n: number) { if (!this.ok()) return; const t = this.t; for (let i = 0; i < n; i++) { const x = t + .25 + Math.random() * 1.9, v = .03 + Math.random() * .05; this.puff(x, .014, v, 5200, 3400, 2, .001); this.puff(x + .055, .02, v * .8, 4200, 2600, 2, .001); } }
  /** The whoosh and thump under a full-screen graphic. */
  sting() { if (!this.ok()) return; const t = this.t; this.puff(t + .1, .75, .2, 240, 3600, .8, .5); this.hit(92, t + .78, .7, .4); this.hit(138, t + .78, .5, .18, "triangle"); this.puff(t + .78, .5, .1, 2600, 300, .6, .01); }
  /** A bright rising call for the biggest sale of the day. */
  record() { if (!this.ok()) return; const t = this.t; [523, 659, 784, 1047].forEach((f, i) => { this.hit(f, t + i * .1, .9, .09, "triangle"); this.hit(f * 2, t + i * .1, .5, .025); }); this.puff(t, 2.2, .09, 500, 1400, .5, .4); }
  /** "main" lines and gavel counts cut in. A bid call waits for the name or the last call to finish, and only the newest one is kept, so nothing is chopped in half. */
  say(text: string, o: { rate?: number; pitch?: number; kind?: Kind } = {}) {
    if (!this.on || !this.voice || !this.ctx || !("speechSynthesis" in window)) return; const kind = o.kind ?? "main", rate = o.rate ?? 1.06, pitch = o.pitch ?? .95, n = performance.now();
    if (this.now && (n - this.now.at > 7000 || (n - this.now.at > 400 && !speechSynthesis.speaking && !speechSynthesis.pending))) this.now = null; // some browsers never report the end
    if (kind === "bid" && this.now && this.now.kind !== "count") { this.wait = { text, rate, pitch, at: n }; return; }
    this.wait = null; if (this.now || speechSynthesis.speaking) speechSynthesis.cancel(); this.speak(text, kind, rate, pitch);
  }
  private speak(text: string, kind: Kind, rate: number, pitch: number) {
    const u = new SpeechSynthesisUtterance(text); if (this.v) { u.voice = this.v; u.lang = this.v.lang; } else u.lang = "en-IN"; u.rate = rate; u.pitch = pitch; u.volume = .95; const id = ++this.said; this.now = { id, kind, at: performance.now() };
    const end = () => { if (this.now?.id !== id) return; this.now = null; const w = this.wait; this.wait = null; if (w && performance.now() - w.at < 1800 && this.on && this.voice) this.speak(w.text, "bid", w.rate, w.pitch); };
    u.onend = end; u.onerror = end; speechSynthesis.speak(u);
  }
  bidCall(code: Code, amt: number, n: number, war = false) {
    const who = SAY[code]; const m = n < 5 ? spoken(amt).replace(/ lakh$/, amt >= 100 ? "" : " lakh") : quickSpoken(amt); const k = n + (n >> 2);
    const forms = n === 1 ? [`${m}, with ${who}.`, `Opening bid, ${who}. ${m}.`] : war ? [`${who}, ${m}!`, `${m}, ${who}!`] : [`${who}, ${m}.`, `${m}, ${who}.`];
    this.say(forms[k % forms.length], { kind: "bid", rate: Math.min(1.36, 1.1 + n * .012 + (war ? .05 : 0)), pitch: Math.min(1.16, .95 + n * .008 + (war ? .04 : 0)) });
  }
}
export const sound = new Sound();
