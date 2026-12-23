// Synthesized sound only: short oscillator blips for pickups, boosts, hits
// and countdown beeps, plus a quiet engine hum whose pitch follows speed.
// No audio files, no network; starts on the first user gesture.

export class SynthEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 62 + Math.min(1.4, Math.abs(speedRatio)) * 150;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    const gain = this.muted || !racing ? 0 : 0.028 + Math.abs(speedRatio) * 0.02;
    this.engineGain.gain.setTargetAtTime(gain, t, 0.09);
  }

  blip(freqFrom, freqTo, seconds, type, volume) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume || 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    if (name === 'count') this.blip(440, 440, 0.16, 'square', 0.1);
    else if (name === 'go') this.blip(880, 1320, 0.42, 'square', 0.12);
    else if (name === 'pickup') { this.blip(660, 990, 0.12, 'triangle', 0.11); }
    else if (name === 'coin') this.blip(1180, 1560, 0.1, 'sine', 0.08);
    else if (name === 'itemUse') this.blip(520, 1040, 0.18, 'triangle', 0.1);
    else if (name === 'turbo') this.blip(300, 1200, 0.34, 'sawtooth', 0.07);
    else if (name === 'boostPad') this.blip(420, 1400, 0.3, 'sawtooth', 0.08);
    else if (name === 'spin') this.blip(900, 180, 0.5, 'square', 0.09);
    else if (name === 'shieldPop') this.blip(980, 520, 0.22, 'sine', 0.11);
    else if (name === 'bump') this.blip(150, 80, 0.14, 'triangle', 0.1);
    else if (name === 'lap') { this.blip(784, 784, 0.14, 'square', 0.09); }
    else if (name === 'finish') {
      this.blip(659, 659, 0.18, 'square', 0.1);
      this.blip(880, 880, 0.18, 'square', 0.1);
      this.blip(1175, 1568, 0.4, 'square', 0.11);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
