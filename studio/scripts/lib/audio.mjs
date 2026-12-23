// Original score synthesis for the studio videos.
// Every sound is generated here from sine/triangle waves and simple envelopes.
// No samples, no third-party audio, no copyrighted material.
import fs from "node:fs";
import path from "node:path";
import { ensureDir } from "./studio.mjs";

const SR = 48000;

function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function softclip(x) { return Math.tanh(x * 1.15) / Math.tanh(1.15); }

export function synthScore({ duration, mood = "velith", file }) {
  const n = Math.ceil(duration * SR);
  const L = new Float64Array(n), R = new Float64Array(n);
  // Chord progressions (MIDI note numbers) change every bar. Pads are pure
  // detuned sines plus a quiet triangle sub; plucks use a fast-decay triangle.
  const bars = mood === "tools"
    ? [
        [38, 45, 53, 57, 60], // Dm9 color, low and wide
        [34, 41, 50, 53, 57], // Bbmaj7
        [41, 48, 57, 60, 64], // Fmaj7
        [36, 43, 52, 55, 62], // Cadd9
      ]
    : [
        [50, 57, 62, 65, 69], // Dm add9
        [46, 53, 58, 62, 65], // Bbmaj7
        [41, 48, 57, 60, 65], // Fmaj7-ish
        [48, 55, 60, 64, 67], // Cadd9
      ];
  const barLen = mood === "tools" ? 6.0 : 4.0;
  const plucks = mood === "tools"
    ? [62, 65, 69, 72, 69, 65, 62, 60, 65, 67, 70, 74, 72, 67, 65, 62]
    : [69, 72, 74, 77, 74, 72, 69, 65, 67, 72, 74, 79, 77, 74, 72, 69];
  const pluckStep = mood === "tools" ? 0.75 : 0.5;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const bar = Math.floor(t / barLen) % bars.length;
    const chord = bars[bar];
    const barT = t - Math.floor(t / barLen) * barLen;
    const barFade = Math.min(1, barT / 0.9) * Math.min(1, (barLen - barT) / 0.9);
    const fadeIn = Math.min(1, t / 2.2);
    const fadeOut = Math.min(1, (duration - t) / 3.2);
    const master = Math.max(0, Math.min(1, fadeIn, fadeOut));
    let l = 0, r = 0;

    // Pad: two slightly detuned sines per chord note, panned across the stereo field.
    for (let c = 0; c < chord.length; c++) {
      const f = midi(chord[c]);
      const amp = (c === 0 ? 0.085 : 0.048) * (mood === "tools" && c === 0 ? 1.3 : 1);
      const vib = 1 + 0.0018 * Math.sin(2 * Math.PI * (0.11 + c * 0.017) * t);
      const hl = Math.sin(2 * Math.PI * f * 0.9985 * vib * t + c * 0.7);
      const hr = Math.sin(2 * Math.PI * f * 1.0015 * vib * t + c * 1.3);
      const pan = c / (chord.length - 1); // 0 left .. 1 right
      l += amp * hl * (1.15 - pan * 0.45) * barFade + (c === 0 ? 0.05 * Math.sin(2 * Math.PI * f * 0.5 * t) * barFade : 0);
      r += amp * hr * (0.70 + pan * 0.45) * barFade + (c === 0 ? 0.05 * Math.sin(2 * Math.PI * f * 0.5 * t + 0.3) * barFade : 0);
    }

    // Slow breathing swell (LFO) keeps the bed alive without any sample.
    const swell = 0.86 + 0.14 * Math.sin(2 * Math.PI * 0.07 * t);
    l *= swell; r *= swell;

    // Sub pulse / soft kick on each beat.
    const beat = mood === "tools" ? 1.0 : 0.8;
    const beatT = t - Math.floor(t / beat) * beat;
    const kickEnv = Math.exp(-beatT * 11) * Math.min(1, beatT * 180);
    const kickF = 52 + 28 * Math.exp(-beatT * 28);
    const kick = Math.sin(2 * Math.PI * kickF * beatT) * kickEnv * (mood === "tools" ? 0.20 : 0.14);
    l += kick; r += kick;

    // Plucked triangle arpeggio, with a dotted-eighth feel and gentle stereo delay.
    const stepIdx = Math.floor(t / pluckStep);
    const stepT = t - stepIdx * pluckStep;
    const note = plucks[((stepIdx % plucks.length) + plucks.length) % plucks.length];
    const f = midi(note + (mood === "tools" ? -12 : 0));
    const pEnv = Math.exp(-stepT * 7.5) * Math.min(1, stepT * 260);
    const tri = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * f * t));
    const snd = tri * pEnv * 0.075 * (stepIdx % 4 === 0 ? 1 : 0.72);
    const pan = 0.5 + 0.32 * Math.sin(stepIdx * 1.7);
    l += snd * (1 - pan) * 1.25;
    r += snd * pan * 1.25;
    // quiet delayed copy for space
    const dT = stepT - pluckStep * 1.5;
    if (dT > 0) {
      const dEnv = Math.exp(-dT * 6.0) * 0.024;
      const dTri = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * f * 1.01 * (t - pluckStep * 1.5)));
      l += dTri * dEnv * pan * 1.25;
      r += dTri * dEnv * (1 - pan) * 1.25;
    }

    // A high, very quiet shimmer on the bar boundary marks sections.
    const barEdge = Math.min(barT, barLen - barT);
    if (barEdge < 1.2) {
      const sh = Math.sin(2 * Math.PI * midi(chord[chord.length - 1] + 12) * t) * Math.exp(-barEdge * 4.2) * 0.022 * Math.min(1, barEdge * 80);
      l += sh * 0.8; r += sh * 1.0;
    }

    L[i] = softclip(l * master * 0.82);
    R[i] = softclip(r * master * 0.82);
  }

  // Write 16-bit PCM stereo WAV.
  const data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), i * 4);
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), i * 4 + 2);
  }
  const hdr = Buffer.alloc(44);
  hdr.write("RIFF", 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write("WAVE", 8);
  hdr.write("fmt ", 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
  hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34);
  hdr.write("data", 36); hdr.writeUInt32LE(data.length, 40);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, Buffer.concat([hdr, data]));
  return { file, duration, sampleRate: SR, channels: 2, bits: 16, bytes: 44 + data.length, mood };
}
