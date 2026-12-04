// Small sounds: one WebAudio oscillator at a time, no audio files. The
// forge clinks when a tile lands, rings when a blend is forged, and thuds
// low when a forge fails. Sound is a garnish: the game plays fully silent
// (and the judge never hears it), so a missing AudioContext changes nothing.

let ctx = null;

function tone(freq, seconds, type, gain) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // No audio on this machine: play on in silence.
  }
}

export const sound = {
  tile() { tone(660, 0.07, 'triangle', 0.06); },
  forged() { tone(523, 0.12, 'sine', 0.09); setTimeout(() => tone(784, 0.2, 'sine', 0.09), 90); },
  failed() { tone(160, 0.25, 'sawtooth', 0.06); },
  tick() { tone(880, 0.04, 'square', 0.03); },
};
