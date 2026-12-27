// The recorded voices, made with ElevenLabs. Every other sound in the game is made in synth.js.
// lines: [start, end, where the first word begins], in seconds, one for each caption in story.js
// If you change the words in story.js, the recording has to be made again.
import { again, get } from '../engine/assets.js';
export const VOICES = {
  'detective-call': { fx: 'phone', vol: .75, lines: [[0, 6.0, 1.04], [6.2, 9.8, .18]] },
  'wren-tape': { fx: 'tape', vol: 1.5, lines: [[0, 5.4, .16], [5.5, 8.76, .2], [8.85, 12.2, .2], [12.2, 15, .9], [15, 17.2, .28]] },
  'journal-oct3': { fx: 'page', vol: 1.4 }, 'journal-oct6': { fx: 'page', vol: 1.7 }, 'journal-oct9': { fx: 'page', vol: 1.4 }, 'journal-day41': { fx: 'page', vol: 1.35 },
};
// which recording goes with which page. A page that isn't here just stays quiet
export const PAGES = { journal0: 'journal-oct3', journal1: 'journal-oct9', journal2: 'journal-day41', journal3: 'journal-oct6' };
export const loadVoice = n => again(() => get(`assets/voice/${n}.mp3`).then(r => r.arrayBuffer()));

// What each voice is heard through. Returns [first box, last box], to be wired between the voice and the speakers
const warm = k => Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; return Math.tanh(x * k) / Math.tanh(k); });
export function through(C, fx) {
  const F = (type, hz, q = .7, gain = 0) => { const f = C.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.gain.value = gain; return f; }, W = k => { const w = C.createWaveShaper(); w.curve = warm(k); return w; }, V = v => { const g = C.createGain(); g.gain.value = v; return g; };
  const l = fx === 'phone' ? [F('highpass', 420), F('highpass', 420), F('peaking', 1700, .8, 5), W(3), F('lowpass', 3100), F('lowpass', 3100), V(.75)] // an old phone line: no low notes, no high ones
    : fx === 'tape' ? [F('highpass', 190), W(2), F('lowpass', 5200), V(.8)] : [V(1)]; // a cheap little recorder
  l.reduce((a, b) => (a.connect(b), b)); return [l[0], l.at(-1)];
}
