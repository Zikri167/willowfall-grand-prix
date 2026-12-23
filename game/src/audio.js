// Procedural WebAudio: engine hum that follows speed, countdown beeps,
// pickup/boost/spin jingles, a fanfare and a cheerful bass-and-arp loop.
// No audio files; the context starts on the first user gesture.
export const AudioFX = {
  ctx: null, engine: null, engineGain: null, musicT: 0, note: 0, muted: false,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.engine = this.ctx.createOscillator(); this.engine.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      this.engine.connect(lp); lp.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engine.start();
    } catch (e) { /* audio is decoration; never break the game */ }
  },
  tone(freq, dur, type = 'square', vol = 0.16, when = 0, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.2, freq = 1200) {
    if (!this.ctx || this.muted) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
  },
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.2); },
  pickup() { this.tone(660, 0.09, 'square', 0.14); this.tone(990, 0.12, 'square', 0.14, 0.07); },
  roulette() { this.tone(520 + Math.random() * 500, 0.05, 'square', 0.05); },
  boost() { this.noise(0.5, 0.22, 900); this.tone(300, 0.45, 'sawtooth', 0.1, 0, 700); },
  shoot() { this.tone(900, 0.16, 'square', 0.12, 0, -600); },
  splat() { this.noise(0.25, 0.25, 500); this.tone(200, 0.3, 'triangle', 0.16, 0, -120); },
  spin() { for (let i = 0; i < 5; i++) this.tone(700 - i * 110, 0.1, 'square', 0.12, i * 0.08); },
  crown() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.18, i * 0.09)); },
  lap() { this.tone(784, 0.14, 'square', 0.15); this.tone(1046, 0.2, 'square', 0.15, 0.11); },
  fanfare() { [523, 523, 523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.2, i * 0.16)); },
  click() { this.tone(700, 0.06, 'square', 0.1); },
  update(dt, speedRatio, racing) {
    if (!this.ctx) return;
    const target = racing && !this.muted ? 0.035 + speedRatio * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engine.frequency.setTargetAtTime(70 + speedRatio * 210, this.ctx.currentTime, 0.06);
    if (racing && !this.muted) {
      this.musicT -= dt;
      if (this.musicT <= 0) {
        this.musicT = 0.24;
        const bass = [131, 131, 175, 196, 147, 147, 196, 220];
        const arp = [523, 659, 784, 659, 587, 740, 880, 740];
        const i = this.note++ % 8;
        this.tone(bass[i], 0.22, 'triangle', 0.07);
        if (i % 2 === 0) this.tone(arp[i], 0.18, 'square', 0.028);
      }
    }
  },
};
