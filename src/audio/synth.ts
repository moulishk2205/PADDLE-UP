/** The sounds themselves. Every one is built from soft, pitched notes: no recorded files and no noise source, so nothing can hiss or crackle.
 *  Every note as written sits in C major pentatonic, so sounds that land together (gavel, graphic, celebration) still agree with each other.
 *  The overtones of the mallets and the wood are between notes on purpose: that is what makes them sound like wood and not like an organ. */
export interface Kit { c: BaseAudioContext; out: AudioNode; /** Told about every note as written, without its overtones: start pitch and end pitch. The tests use it to check the key. */ onNote?: (from: number, to: number) => void }
/** Overtones of a voice: [multiple of the note, loudness, how long it rings compared with the note]. Any overtone above 6.5 kHz is left out, so nothing pierces. */
type Tone = [number, number, number][];
const FELT: Tone = [[1, 1, 1], [2, .12, .5]], MALLET: Tone = [[1, 1, 1], [3.98, .14, .22], [9.2, .12, .1]], SOFT: Tone = [[1, 1, 1], [2, .2, .4], [3.98, .05, .15]], REED: Tone = [[1, 1, 1], [2, .07, .5], [3.98, .2, .16]], BELL: Tone = [[1, 1, 1], [2, .28, .7], [3, .08, .4]], WOOD: Tone = [[1, 1, 1], [1.682, .55, .7], [2.67, .75, .45], [4.4, .5, .25], [9.2, .15, .12]];
const C2 = 65.41, G2 = 98, C3 = 130.81, G3 = 196, C4 = 261.63, D4 = 293.66, E4 = 329.63, G4 = 392, A4 = 440, C5 = 523.25, D5 = 587.33, E5 = 659.26, G5 = 783.99, A5 = 880, C6 = 1046.5, D6 = 1174.66;
/** Bids climb this ladder as a fight heats up. A rival plays one step of it; you play two notes, three and five steps above that, and never past G5, so your own bid does not turn shrill in a long fight. */
const LADDER = [C4, D4, E4, G4, A4, C5, D5, E5, G5, A5, C6, D6], TOP = 6; /* at the top of the climb, rival bids keep moving between three steps, out of step with the mallets: nine knocks before a pattern returns */
/** Bids rotate through three mallets, so the same knock is never heard twice running. */
const HANDS = [MALLET, SOFT, REED];
/** Bends end on a note of the same scale: down a minor third, a fourth or a fifth, or up a fourth. */
const THIRD = .8409, FOURTH = .7492, FIFTH = .6674, UP = 1.3348;
/** When the parts of the big-sale graphic land, in ms: the team logo, then the name and price. `still` is for both when camera moves are off. The graphic itself reads these numbers too (Tv.tsx). */
export const SHOW = { logo: 840, strap: 1350, still: 240 };
/** The gavel on screen lands this many seconds after the sale is called. */
export const STRIKE = .09;

/** The hall: output gain, echo level, echo feedback, and the two echo times with their sides. The headroom test uses the same numbers. */
export const HALL = { /** What browsers add after the limiter, worked out from the limiter settings below. */ makeup: 10 ** (1.8 / 20), trim: .66, wet: .16, back: .38, echoes: [[.083, -.5], [.127, .5]] };
/** Speakers, a limiter and a small warm hall. `fx` is where sounds go in. */
export function chain(c: BaseAudioContext, dest: AudioNode) {
  const fx = c.createGain(), lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 4; lim.knee.value = 8; lim.attack.value = .01; lim.release.value = .25; const trim = c.createGain(); trim.gain.value = HALL.trim; /* browsers add their own make-up gain after a limiter */ fx.connect(lim); lim.connect(trim); trim.connect(dest);
  const wet = c.createGain(); wet.gain.value = HALL.wet; wet.connect(lim);
  for (const [time, pan] of HALL.echoes) { const d = c.createDelay(.5); d.delayTime.value = time; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1700; const fb = c.createGain(); fb.gain.value = HALL.back; const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) p.pan.value = pan; fx.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); if (p) { lp.connect(p); p.connect(wet); } else lp.connect(wet); }
  return fx;
}
/** One note. It always fades in and always fades to silence, so it cannot click. */
function note(k: Kit, f: number, t: number, len: number, vol: number, tone: Tone = FELT, attack = .006, bend = 1) {
  k.onNote?.(f, f * bend);
  for (const [m, v, l] of tone) { if (f * m > 6500) continue; const o = k.c.createOscillator(), g = k.c.createGain(), end = t + attack + len * l; g.gain.value = 0; o.frequency.setValueAtTime(f * m, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * m * bend, end); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, end); g.gain.linearRampToValueAtTime(0, end + .01); o.connect(g); g.connect(k.out); o.start(t); o.stop(end + .02); o.onended = () => g.disconnect(); }
}
const run = (k: Kit, fs: number[], t: number, gap: number, len: number, vol: number, tone: Tone = BELL, attack = .008) => fs.forEach((f, i) => note(k, f, t + i * gap, len, vol, tone, attack));

export const cues = {
  /** A wooden knock. A big sale gets a harder one, then a second. */
  gavel(k: Kit, t: number, big = false) { const knock = (x: number, v: number) => { note(k, G3, x, .2, .24 * v, WOOD, .005, THIRD); note(k, G2, x, .24, .14 * v, FELT, .006, THIRD); }; knock(t, big ? 1.3 : 1); if (big) knock(t + .28, .75); },
  /** No sale: one muffled knock, then a small step down. Never mistaken for a sale. */
  unsold(k: Kit, t: number) { note(k, G3, t, .16, .2, FELT, .008, THIRD); run(k, [G4, E4], t + .2, .16, .34, .07, FELT); },
  /** Someone in the room wants you: two quick taps on one note, unlike any bid or count. */
  nudge(k: Kit, t: number) { run(k, [A5, A5], t, .15, .16, .075, FELT); },
  /** A bid. `heat` (0 to 1) moves it up the ladder. Yours is a brighter two-note lift. Both change mallet from bid to bid. */
  paddle(k: Kit, t: number, mine: boolean, heat = 0, turn = 0) { const i = Math.round(Math.max(0, Math.min(1, heat)) * TOP); if (mine) { const j = Math.min(i, 3); note(k, LADDER[j + 3], t, .16 - (turn % 3) * .015, .15, HANDS[turn % 3]); note(k, LADDER[j + 5], t + .075, .26 - (turn % 3) * .03, .17, HANDS[turn % 3]); } else note(k, LADDER[i === TOP ? i + (turn + Math.floor(turn / 3)) % 3 : i], t, .17 - (turn % 3) * .02, .12, HANDS[turn % 3]); },
  /** That bid cannot go in: two short, dull taps. */
  refuse(k: Kit, t: number) { run(k, [D4, D4], t, .09, .07, .1, SOFT, .005); },
  /** One bid in the fast round. Neighbours differ, so a burst ripples instead of buzzing. */
  flick(k: Kit, t: number, turn = 0) { note(k, [G4, A4, E4][turn % 3], t, .07, .05, FELT, .005); },
  /** Lets you hear a new volume or setting. It means nothing in the game. */
  sample(k: Kit, t: number) { note(k, E5, t, .22, .12, SOFT); },
  /** One slow chord of the optional hall music. Eight chords, taken in a new order each time round: the order takes 64 chords, over five minutes, to come back, and no chord ever follows itself. */
  pad(k: Kit, t: number, i: number) { const ch = [[C3, G3, E4], [G2, D4, G4], [A4 / 4, C4, E4], [C3, G3, D4], [G2, G3, D4], [A4 / 4, G3, C4], [C3, E4, A4], [E4 / 2, G3, C4]][(i * [1, 3, 5, 3][Math.floor(i / 8) % 4] + (Math.floor(i / 8) % 8)) % 8]; ch.forEach((f, j) => note(k, f, t + j * .5, 5, .03, BELL, 1.8)); },
  /** Fast-forward: a light run up. */
  whoosh(k: Kit, t: number) { run(k, [C4, E4, G4, C5, E5], t, .06, .3, .06, FELT); },
  /** Going once, going twice. */
  tick(k: Kit, t: number, n: number) { note(k, n === 2 ? C5 : G4, t, .11, .14, WOOD, .004); },
  /** A surprise: two notes held open, like a question. */
  gasp(k: Kit, t: number) { note(k, D4, t, .7, .07, BELL, .09); note(k, A4, t + .05, .7, .06, BELL, .09); },
  /** Right to Match: a clear two-note call, because a team must decide. */
  rtm(k: Kit, t: number) { run(k, [A4, D5], t, .16, .6, .1); },
  /** The celebration after a sale, fuller for a bigger price. */
  clap(k: Kit, t: number, size: number) { const fs = [C4, E4, G4, C5, E5, G5].slice(0, 3 + Math.round(size * 3)); run(k, fs, t, .07, .5 + size * .7, .055 + size * .015); if (size > .5) { note(k, C3, t, 1.6, .1, BELL, .06); note(k, G3, t, 1.6, .07, BELL, .06); } },
  open(k: Kit, t: number) { run(k, [C5, G5], t, .1, .45, .075); },
  lost(k: Kit, t: number, short = false) { run(k, short ? [E4] : [E4, C4], t, .13, .3, .11, SOFT); },
  set(k: Kit, t: number) { run(k, [G4, C5, E5, G5], t, .09, .4, .07, MALLET); },
  /** Two teams lock horns: a low chord that rises under the bidding. */
  swell(k: Kit, t: number) { note(k, C3, t, 1.1, .13, BELL, .35); note(k, G3, t + .12, 1.1, .1, BELL, .35); note(k, D4, t + .3, 1, .07, BELL, .35); },
  /** Four pairs of heartbeats. The upper note is there so phone speakers can play it. */
  heart(k: Kit, t: number) { for (let i = 0; i < 4; i++) for (const [d, v] of [[0, .2], [.17, .135]]) { note(k, C2, t + i * .78 + d, .18, v, FELT, .015, FOURTH); note(k, C4, t + i * .78 + d, .11, v * .45, FELT, .015, FOURTH); } },
  /** Press photographers: a few tiny high pings, not shutter clatter. */
  shutters(k: Kit, t: number, n: number) { const m = Math.min(6, Math.ceil(n / 3)), fs = [C6, G5, A5]; for (let i = 0; i < m; i++) note(k, fs[i % 3], t + .35 + i * .24, .09, .05, FELT, .005); },
  /** The lift and landing under a full-screen graphic. `land` is when the graphic arrives, and the lift is at its loudest just then. */
  sting(k: Kit, t: number, land = SHOW.logo / 1000) { note(k, G3, t + .1, .15, .07, FELT, land - .1, UP); const x = t + land; note(k, G2, x, .6, .07, BELL, .03, FIFTH); note(k, C3, x, .9, .17, BELL, .03); note(k, G3, x, .9, .1, BELL, .03); note(k, G4, x, .7, .12, BELL, .03); note(k, C5, x + .04, .6, .08, BELL, .03); },
  /** The biggest sale of the day. */
  record(k: Kit, t: number) { run(k, [C5, E5, G5, C6], t, .1, .9, .12); note(k, C4, t + .3, 1.3, .07, BELL, .05); note(k, G4, t + .3, 1.3, .05, BELL, .05); },
};
