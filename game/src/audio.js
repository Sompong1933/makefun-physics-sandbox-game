// Timberfall Yard — sound: every effect is synthesized with the Web Audio API,
// no audio files. A thud is a low sine burst plus filtered noise; a win is a
// little rising arpeggio. Audio starts only after the player's first gesture.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
  };

  function ensureContext() {
    if (audio.ctx) return audio.ctx;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.25;
    audio.master.connect(audio.ctx.destination);
    return audio.ctx;
  }

  audio.unlock = function unlockAudio() {
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };

  audio.thud = function playThud(strength) {
    if (audio.muted) return;
    const ctx = ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const volume = Math.min(1, strength / 900);
    const now = ctx.currentTime;
    // Low sine body of the thud.
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
    oscGain.gain.setValueAtTime(0.5 * volume, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(oscGain).connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.18);
    // Noise click for the impact's edge.
    const buffer = ctx.createBuffer(1, 2205, 44100);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35 * volume, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    noise.connect(noiseGain).connect(audio.master);
    noise.start(now);
  };

  audio.pop = function playPop() {
    if (audio.muted) return;
    const ctx = ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(audio.master);
    osc.start(now);
    osc.stop(now + 0.1);
  };

  audio.win = function playWin() {
    if (audio.muted) return;
    const ctx = ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(gain).connect(audio.master);
      osc.start(start);
      osc.stop(start + 0.32);
    });
  };

  return audio;
}
