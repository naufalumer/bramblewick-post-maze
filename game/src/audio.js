// All sound is synthesised with WebAudio: a soft music-box loop, garden
// ambience (wind and birdsong) and small round sound effects. No files.

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.step = 0;
    this.timer = null;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.32;
    this.musicGain.connect(this.master);
    this.ambGain = this.ctx.createGain();
    this.ambGain.gain.value = 0.1;
    this.ambGain.connect(this.master);
    this.startWind();
    this.scheduleMusic();
    this.scheduleBirds();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.2, when = 0, dest = null, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest || this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // A gentle pentatonic music-box melody over a warm pad chord.
  scheduleMusic() {
    const melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25];
    const bass = [130.81, 174.61, 196, 130.81];
    const tick = () => {
      if (!this.ctx) return;
      const i = this.step % melody.length;
      this.tone(melody[i], 0.55, 'triangle', 0.16, 0, this.musicGain);
      this.tone(melody[i] * 2, 0.3, 'sine', 0.045, 0, this.musicGain);
      if (i % 4 === 0) {
        const root = bass[(this.step >> 2) % bass.length];
        this.tone(root, 1.9, 'sine', 0.14, 0, this.musicGain);
        this.tone(root * 1.5, 1.9, 'sine', 0.07, 0, this.musicGain);
      }
      this.step++;
      this.timer = setTimeout(tick, 460);
    };
    tick();
  }

  startWind() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.98 + white * 0.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(filter.frequency);
    src.connect(filter).connect(this.ambGain);
    src.start();
    lfo.start();
  }

  scheduleBirds() {
    const chirp = () => {
      if (this.ctx && !this.muted) {
        const base = 2400 + Math.random() * 1400;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          this.tone(base + Math.random() * 500, 0.11, 'sine', 0.035, i * 0.16, this.ambGain, base * 1.25);
        }
      }
      setTimeout(chirp, 2600 + Math.random() * 5200);
    };
    setTimeout(chirp, 1200);
  }

  stepSound() { this.tone(190 + Math.random() * 40, 0.07, 'sine', 0.05, 0, null, 130); }
  bump() { this.tone(110, 0.14, 'triangle', 0.16, 0, null, 70); }
  splash() {
    this.tone(700, 0.22, 'sine', 0.1, 0, null, 240);
    this.tone(1050, 0.16, 'sine', 0.06, 0.06, null, 420);
  }
  thorn() { this.tone(1500, 0.12, 'square', 0.05, 0, null, 900); }
  letter() {
    [880, 1174.66, 1567.98].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.14, i * 0.09));
  }
  key() {
    [1318.5, 1760].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.15, i * 0.1));
  }
  door() {
    this.tone(196, 0.5, 'triangle', 0.18, 0, null, 147);
    this.tone(587.33, 0.4, 'sine', 0.1, 0.18);
  }
  beetleBump() {
    this.tone(320, 0.2, 'square', 0.07, 0, null, 160);
    this.tone(210, 0.26, 'triangle', 0.14, 0.05, null, 110);
  }
  win() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, i * 0.14));
  }
  click() { this.tone(660, 0.08, 'triangle', 0.1); }
}
