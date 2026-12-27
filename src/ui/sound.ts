export class Sound {
  ctx?: AudioContext;
  gain?: GainNode;
  wind?: BiquadFilterNode;
  enabled = false;
  toggle(volume: number) {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()),
        buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        a = buf.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * i * 374.14) * 0.14;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      this.wind = c.createBiquadFilter();
      this.gain = c.createGain();
      src.connect(this.wind).connect(this.gain).connect(c.destination);
      src.start();
    }
    this.enabled = !this.enabled;
    this.volume(volume);
    void this.ctx.resume();
  }
  volume(v: number) {
    if (this.gain) this.gain.gain.value = this.enabled ? v / 100 : 0;
  }
  ambient(m: number, z: number, fire: boolean, battle: boolean) {
    if (!this.wind || !this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    this.wind.frequency.setTargetAtTime(
      (m < 3 ? 780 : m === 5 ? 410 : 180) + z * 10,
      t,
      0.2,
    );
    if (fire || battle) {
      const src = this.ctx.createBufferSource(),
        buf = this.ctx.createBuffer(
          1,
          Math.floor(this.ctx.sampleRate * 0.45),
          this.ctx.sampleRate,
        ),
        data = buf.getChannelData(0);
      for (let j = 0; j < data.length; j++)
        data[j] =
          Math.sin(j * j * 0.91) *
          (fire && j % 1800 < 35 ? 0.36 : 0.08) *
          (1 - j / data.length);
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.frequency.value = battle ? 140 : 3200;
      src.connect(filter).connect(this.gain!);
      src.start();
    }
  }
  hit(hz: number) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx,
      o = c.createOscillator(),
      gain = c.createGain();
    o.frequency.value = hz;
    gain.gain.value = 0.12;
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.18);
    o.connect(gain).connect(this.gain!);
    o.start();
    o.stop(c.currentTime + 0.2);
  }
}
