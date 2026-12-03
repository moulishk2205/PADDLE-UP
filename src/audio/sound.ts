/** Every sound is made in the browser, so there are no audio files to license or load. */
import type { Code } from "@/engine/types";
import { TEAMS } from "@/lib/teams";
import { spoken } from "@/lib/format";
class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private room: GainNode | null = null; on = true; voice = true; private v: SpeechSynthesisVoice | null = null; private lastSay = 0;
  unlock() {
    if (!this.ctx) { try { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; this.ctx = new C(); } catch { return; } const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? .9 : 0; const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination); const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b; this.murmur(); this.pickVoice(); if ("speechSynthesis" in window) speechSynthesis.addEventListener?.("voiceschanged", () => this.pickVoice()); }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  private pickVoice() { if (!("speechSynthesis" in window)) return; const vs = speechSynthesis.getVoices(); const want = [/rishi/i, /neerja|prabhat|ravi|heera/i]; this.v = want.map(r => vs.find(x => r.test(x.name) && /^en/i.test(x.lang))).find(Boolean) ?? vs.find(x => /^en[-_]IN/i.test(x.lang)) ?? vs.find(x => /^en[-_]GB/i.test(x.lang)) ?? vs.find(x => /^en/i.test(x.lang)) ?? null; }
  setOn(v: boolean) { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? .9 : 0, this.ctx.currentTime, .05); if (!v) this.hush(); }
  setVoice(v: boolean) { this.voice = v; if (!v) this.hush(); }
  hush() { if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  private src(loop = false) { const s = this.ctx!.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }
  private murmur() { const c = this.ctx!; const s = this.src(true); const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 420; f.Q.value = .5; const g = c.createGain(); g.gain.value = .011; this.room = g; const l = c.createOscillator(); l.frequency.value = .13; const lg = c.createGain(); lg.gain.value = .004; l.connect(lg); lg.connect(g.gain); l.start(); s.connect(f); f.connect(g); g.connect(this.out); s.start(); }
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
  /** Speaks like the rostrum: new calls replace old ones, so the voice never lags the bidding. */
  say(text: string, o: { cut?: boolean; rate?: number; pitch?: number; soft?: boolean } = {}) { if (!this.on || !this.voice || !this.ctx || !("speechSynthesis" in window)) return; const n = performance.now(); if (o.soft && (speechSynthesis.speaking || n - this.lastSay < 500)) return; if (o.cut !== false) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); if (this.v) { u.voice = this.v; u.lang = this.v.lang; } else u.lang = "en-IN"; u.rate = o.rate ?? 1.06; u.pitch = o.pitch ?? .95; u.volume = .95; this.lastSay = n; speechSynthesis.speak(u); }
  bidCall(code: Code, amt: number, n: number, prev: Code | null) { const city = TEAMS[code].city; const m = spoken(amt); const forms = n === 1 ? [`${m}, with ${city}.`, `Opening bid, ${city}, ${m}.`] : n < 6 ? [`${m}, ${city}.`, `${city}, ${m}.`, prev ? `Against you, ${TEAMS[prev].city}. ${m}.` : `${m}.`] : [`${m}.`, `${city}, ${m}.`, `${m} now.`]; this.say(forms[(amt / 5 + n) % forms.length | 0], { rate: n > 5 ? 1.22 : 1.1 }); }
}
export const sound = new Sound();
