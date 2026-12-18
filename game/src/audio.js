// Synthesised sound effects — no audio files, everything is WebAudio.
// A soft filtered noise bed suggests waves; short pitched blips mark actions.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function splash(dur = 0.25, gain = 0.05, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, t0);
  filter.frequency.exponentialRampToValueAtTime(300, t0 + dur);
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
  draw() { splash(0.12, 0.025); tone(660, 0.09, 'triangle', 0.03, 880); },
  play() { splash(0.3, 0.06); tone(392, 0.16, 'triangle', 0.06); tone(587, 0.2, 'triangle', 0.05, null, 0.07); },
  spell() { tone(880, 0.28, 'sine', 0.06, 1760); splash(0.2, 0.03, 0.05); },
  attack() { tone(180, 0.18, 'sawtooth', 0.05, 70); splash(0.22, 0.07, 0.04); },
  hurt() { tone(140, 0.22, 'square', 0.045, 90); },
  chain() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.055, null, i * 0.07)); },
  freeze() { tone(1568, 0.3, 'sine', 0.04, 2093); tone(1175, 0.34, 'sine', 0.03, 1568, 0.06); },
  heal() { tone(523, 0.3, 'sine', 0.05, 784); },
  death() { tone(330, 0.4, 'triangle', 0.05, 110); splash(0.4, 0.05, 0.05); },
  turn() { tone(440, 0.14, 'triangle', 0.045); tone(659, 0.18, 'triangle', 0.045, null, 0.09); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.07, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.06, null, i * 0.16)); },
};
